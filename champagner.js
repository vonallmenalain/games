/*
 * champagner.js – Champagner.
 * ---------------------------------------------------------------------------
 * Ein Ballsaal der Zwanzigerjahre in echtem 3D, ganz aus Gold, Smaragd,
 * Lack und Elfenbein: Man trägt ein Silbertablett voller Champagnerschalen
 * mitten hindurch. Vorwärts geht es von selbst, immer schneller; der Finger
 * führt nach links und rechts (relativ, überall).
 *
 * Auf dem Tablett ist jede Schale ein eigener Körper (Scheiben mit Haftung,
 * Gleitreibung und Stössen): Jede seitliche Beschleunigung – K.KOPPEL davon –
 * spürt auch das Glas. Ruhig geführt haften sie (K.HAFT); wer scharf
 * ausweicht, dem rutschen sie an den Rand, und dort kippen sie über die Lippe
 * (kippen()), wenn sie zu schnell ankommen oder zu lange hinausgedrückt
 * werden. Wer in die Richtung nachfährt, in die sie rutschen, fängt sie ein.
 *
 * Gäste mit erhobener Hand nehmen im Vorbeigehen ein Glas (näher als
 * K.REICH), an der Bar kommen neue dazu. Punkte: das erste Glas in Serie
 * eines, das nächste zwei, bis K.SERIE_BIS; fällt eines herunter, beginnt die
 * Serie von vorn. Schluss ist beim Zusammenstoss – oder wenn das letzte Glas
 * gefallen ist.
 *
 * Alles hat eine Ankunftszeit T (Sekunden seit dem Start). Weil das Tempo nur
 * an der Zeit hängt (tempo()), ist damit auch der Ort fest: Der Saal ist für
 * alle derselbe, egal wie jemand lenkt. Neues kommt einzeln an fester Stelle
 * (FEST); dazwischen mischt die Saat, und reihe() hält immer eine Gasse frei,
 * die man von der letzten aus erreicht.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten
 * und Wurzeln: Dieselbe Saat (zufall.js) und dieselbe Hand geben auf jedem
 * Gerät denselben Lauf. Je drei Schritte (33 ms) lesen eine Probe der Hand:
 * wohin sie will, in Millimetern (a). Genau diese Zahl steht in der
 * Aufzeichnung (geist.js); b ist, wo der Kellner geht (Zentimeter), c = 1
 * heisst, hier war Schluss. Wer zuschaut, sieht den Lauf daraus Schritt für
 * Schritt neu entstehen.
 *
 * Das Bild (WebGL 2): Alle Figuren sind gedrehte und gezogene Körper wie
 * Statuetten, beleuchtet aus gemalten Kugeln (KUGELN); der Boden spiegelt,
 * weil der Saal darunter noch einmal auf dem Kopf steht. Für die Gläser wird
 * der Saal klein ein zweites Mal gemalt (maleWelt): Sie brechen ihn, und das
 * Tablett spiegelt die Leuchter. Ohne WebGL zeichnet maleFlach ein
 * einfacheres Bild derselben Welt.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "champagner") return;

  const host = document.querySelector("#cha-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Saal – wer wo steht und was wann kommt. Funken,
  // Scherben und Konfetti nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("champagneTray") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: der Saal, der Kellner, das Tablett und die Gläser darauf – ohne
  // Bild und ohne Ton. Der Saal in Metern (x nach rechts, z voraus), das
  // Tablett in seinen eigenen Metern (x nach rechts, y vom Kellner weg).
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; je EIN Schritte (33 ms) liest er die Hand.
      TAKT_MS: 11, EIN: 3,
      // Der Kellner: so weit kommt er zur Seite; wie rasch er der Hand folgt.
      BREIT: 2.05, FOLGE: 13, ZUG: 30, VMAX: 6, AMAX: 28,
      // Halb so breit ist er für Zusammenstösse (knapper als im Bild), und so
      // weit vor den Augen trägt er das Tablett.
      KOERPER: 0.2, VOR: 1.15,
      // Das Tablett (Halbmesser) und die Schale: Kelch, Fuss.
      R: 0.3, KELCH: 0.046, FUSS: 0.034,
      // Wie viel der seitlichen Beschleunigung ein Glas spürt; ab wann es
      // rutscht (m/s²), was es beim Rutschen bremst – jedes ein wenig anders
      // (± SORTE), darum stossen sie an –, wie hart Glas an Glas ist.
      KOPPEL: 0.24, HAFT: 1.8, GLEIT: 1.4, SORTE: 0.35, PRALL: 0.6,
      // Steht das Gewicht auf einer Seite, neigt sich das Tablett dorthin.
      NEIG: 1.5, NEIG_BIS: 1.5,
      // Kippen an der Lippe, je Art [Rückstellung, Hebel, Winkel]: 0 Schale,
      // 1 Eisbecher (hoch, schmaler Fuss).
      KIPP: [[32, 5.2, 0.4], [18, 4.8, 0.3]],
      LIPPE: 0.25, SCHWER: [1, 1.7],
      // Die Gäste: So nah genügt; die Serie zählt bis SERIE_BIS.
      REICH: 1.0, SERIE_BIS: 5,
      // Die Bar: ab hier (|x|) reicht der Barmann herüber; so viele Gläser
      // fasst das Tablett.
      BAR_X: 1.0, BAR_T: 1.1, BAR_ALLE: [10, 8], VOLL: 14, NACH_T: 0.11, NACH_V: 0.7,
      // Radien der Hindernisse.
      RAD: { paar: 0.42, walzer: 0.44, saeule: 0.27, kellner: 0.3, dackel: 0.24 },
      // Stufen: so lange (s) schweben die Gläser; Charleston: Schlag, Dauer, Tempo.
      HUPF_T: 0.13, HUPF_V: 0.16, STUFE_DT: 0.3,
      CH_T: 6.6, CH_SCHLAG: 0.48, CH_TEMPO: 1.22, CH_HAFT: 0.45, CH_V: 0.09,
      // Drehbühne: zwei Wogen, erst zur Seite s, dann zurück.
      DR_T: 3.6, DR_A: 2.1,
      // Konfettikanone: Ansage, Stoss.
      KA_AN: 1.6, KA_V: 0.58,
      // Das Schiff: Schlag und Stärke des Schwankens.
      SCHIFF_AB: 64, SCH_T: 6.2, SCH_A0: 0.6, SCH_A1: 1.9,
      // Der Akkord: Stossen alle Gläser in dieser Zeit aneinander, stösst der
      // Saal mit an – so viele Gäste nehmen dann von überall ein Glas.
      AKK_T: 0.14, AKK_N: 5, AKK_V: 0.18, AKK_GAESTE: 4, AKK_RUHE: 9,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    // Eine Sinuswelle aus Parabeln (u in Umläufen) – auf jedem Gerät dieselbe.
    function welle(u) {
      u -= Math.floor(u);
      const h = u < 0.5 ? u : u - 0.5;
      const y = 16 * h * (0.5 - h);
      const w = y * (0.775 + 0.225 * y);
      return u < 0.5 ? w : -w;
    }
    // Ein Würfel, der nur an zwei ganzen Zahlen hängt (−1 … 1).
    function streu(a, b) {
      let h = Math.imul(a + 1013, 374761393) ^ Math.imul(b + 77, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
    }
    function ausTafel(T, x) {
      for (let i = 1; i < T.length; i += 1) if (x < T[i][0]) return lerp(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
      return T[T.length - 1][1];
    }

    // -------------------------------------------------------------------------
    // Schwierigkeit
    // -------------------------------------------------------------------------
    const schwere = (t) => clamp((t - 6) / 90, 0, 1);
    // Wie schnell es vorwärts geht (m/s).
    const TEMPO = Z.TEMPO || [[0, 4.3], [12, 5.3], [30, 6.8], [60, 8.8], [100, 11.8], [160, 16.5], [240, 23]];
    const tempo = (t) => ausTafel(TEMPO, t);
    // Der Abstand von Reihe zu Reihe (s).
    const ABSTAND = Z.ABSTAND || [[0, 1.75], [20, 1.5], [45, 1.22], [75, 1.0], [110, 0.82], [150, 0.68], [220, 0.54]];
    const abstand = (t) => ausTafel(ABSTAND, t);
    // Wie voll die Bar das Tablett macht.
    const FUELL = Z.FUELL || [[0, 6], [10, 8], [30, 10], [60, 12], [100, 13], [200, 14]];

    // Die Säle: ab wann, welcher.
    const SAELE = [[0, "foyer"], [19, "spiegel"], [41, "winter"], [K.SCHIFF_AB, "schiff"]];
    const saalBei = (t) => { let i = 0; while (i + 1 < SAELE.length && t >= SAELE[i + 1][0]) i += 1; return i; };

    // Was an fester Stelle kommt: Zeit, was, und ob es zum ersten Mal ist.
    const FEST = [
      [2.5, "gast"], [4.4, "gast"], [6.3, "paar"], [7.6, "gast"], [9.2, "bar"], [11.2, "paar"], [12.4, "gast"],
      [14.0, "walzer"], [15.3, "gast"], [16.8, "walzer"],
      [21.6, "saeulen"], [25.5, "dackel"], [30.5, "stufen"], [35.5, "becher"], [43.0, "charleston"],
      [51.5, "bar"], [54.0, "buehne"], [60.5, "kanone"], [68.5, "pyramide"],
    ];
    // Ab wann das Hindernis in den gemischten Reihen steht, und wie gern.
    const AB = { paar: [0, 1], walzer: [16, 1.3], saeule: [21, 0.8], dackel: [27, 0.55], kellner: [33, 0.8] };
    const SONDER = ["stufen", "charleston", "buehne", "kanone"];

    // -------------------------------------------------------------------------
    // Der Saal
    // -------------------------------------------------------------------------
    function neueWelt(rnd) {
      const W = { rnd, dinge: [], z: [0], t: 0.6, p: 0, i: 0, bar: 9.2, sonder: 66, frei: 0, nr: 0, schnell: [], lang: new Float64Array(9), gast: 0 };
      weltBis(W, 14);
      return W;
    }
    // Wo man zur Zeit t ist (m): aufsummiert in Zehntelsekunden.
    function zBei(W, t) {
      if (t <= 0) return t * tempo(0);
      const i = Math.floor(t * 10);
      while (W.z.length <= i + 1) {
        const n = W.z.length - 1, u = n / 10;
        let v = tempo(u);
        for (const [a, b] of W.schnell) if (u >= a && u < b) v *= lerp(1, K.CH_TEMPO, Math.min(1, (u - a) / 0.8, (b - u) / 0.8));
        W.z.push(W.z[n] + v * 0.1);
      }
      return W.z[i] + (W.z[i + 1] - W.z[i]) * (t * 10 - i);
    }
    function ding(W, art, T, x, mehr) {
      const D = { nr: W.nr, art, T, x, r: K.RAD[art] || 0, s: 0, A: 0, f: 0, ph: 0, u: 0, zu: 0, von: 0, bis: 0, saat: Math.floor(W.rnd() * 1e6), neu: false, ...mehr };
      W.nr += 1;
      W.dinge.push(D);
      return D;
    }
    // Wo ein Ding zur Zeit t steht: quer …
    function xVon(D, t) {
      if (D.art === "walzer") return D.x + D.A * (welle(D.f * (t - D.T) + D.ph) - welle(D.ph));
      if (D.art === "dackel") return clamp(D.s * D.x + D.u * (t - D.T), -2.6, 3.4) * D.s;
      if (D.art === "kellner") return D.x + D.A * (welle(D.f * (t - D.T) + D.ph) - welle(D.ph));
      return D.x;
    }
    // … und wie weit voraus (m, vom Kellner aus; 0 heisst: neben dem Tablett).
    const zVon = (W, D, t, z) => zBei(W, D.T) - z + D.zu * (D.T - t);

    // Die freien Gassen zwischen den gesperrten Stücken [von, bis].
    function gassen(sperre) {
      const l = sperre.slice().sort((a, b) => a[0] - b[0]);
      const aus = [];
      let a = -K.BREIT;
      for (const [von, bis] of l) { if (von > a) aus.push([a, von]); a = Math.max(a, bis); }
      if (K.BREIT > a) aus.push([a, K.BREIT]);
      return aus;
    }
    // Von p aus die nächste Gasse, die mindestens so breit ist: [Ziel, Strecke, Breite].
    function wegDurch(p, sperre, breite) {
      let best = null;
      for (const [a, b] of gassen(sperre)) {
        if (b - a < breite) continue;
        const rand = Math.min((b - a) / 2, breite * 0.55);
        const z = clamp(p, a + rand, b - rand), d = Math.abs(z - p);
        if (!best || d < best[1]) best = [z, d, b - a];
      }
      return best;
    }
    // Wo Hindernisse stehen dürfen.
    const PLAETZE = [-1.85, -1.4, -0.95, -0.5, 0, 0.5, 0.95, 1.4, 1.85];

    // Eine Reihe Hindernisse zur Zeit T: aus einem Dutzend Würfen der beste –
    // er sperrt, wo man gerade geht, lässt aber eine Gasse, die man erreicht.
    function reihe(W, T, seit, nur, wie = {}) {
      const z = W.rnd, d = schwere(T);
      const breite = lerp(0.95, 0.42, d) * (wie.weit || 1);
      const reich = Math.min(3.6, 0.25 * lerp(5.2, 13, d) * seit * seit);
      const luft = K.KOERPER + 0.06;
      const arten = nur ? [nur] : Object.keys(AB).filter((a) => T >= AB[a][0]);
      const summe = arten.reduce((s, a) => s + (nur ? 1 : AB[a][1]), 0);
      let best = null;
      for (let v = 0; v < 12; v += 1) {
        const n = nur && !wie.n ? 1 : wie.n || (z() < lerp(0.8, 0.1, d) ? 1 : z() < lerp(1, 0.45, d) ? 2 : 3);
        // Eine Reihe ist von einer Art – oder später gemischt.
        let w = z() * summe, art = arten[arten.length - 1];
        for (const a of arten) { w -= nur ? 1 : AB[a][1]; if (w <= 0) { art = a; break; } }
        const liste = [];
        for (let i = 0; i < n; i += 1) {
          const a = i && z() < 0.5 * d && !nur && T > 40 ? "paar" : art;
          if (a === "dackel" && i) break;
          let x = PLAETZE[Math.floor(z() * PLAETZE.length)] + (z() - 0.5) * 0.24;
          if (v < 5 && i === 0) x = clamp(W.p + (z() - 0.5) * 0.5, -1.85, 1.85);
          if (liste.some((l) => Math.abs(l.x - x) < l.r + K.RAD[a] + 0.12)) continue;
          liste.push({ art: a, x, r: K.RAD[a] });
        }
        const sperre = liste.map((l) => [l.x - l.r - luft, l.x + l.r + luft]);
        const weg = wegDurch(W.p, sperre, breite);
        if (!weg || weg[1] > reich) continue;
        // Wie gut: Es soll zwingen, und lange freie Stellen sollen drankommen.
        let alt = 0;
        PLAETZE.forEach((x, j) => { if (sperre.some(([a, b]) => x > a && x < b)) alt += Math.min(6, Math.max(0, W.lang[j] - 2)); });
        const gut = (weg[1] > 0.15 ? 2.2 : 0) + 0.45 * alt + liste.length * 0.5 * d + z() * 1.6;
        if (!best || gut > best.gut) best = { gut, liste, sperre, weg };
      }
      if (!best) { PLAETZE.forEach((x, j) => { W.lang[j] += 1; }); return false; }
      const f = lerp(0.12, 0.24, d) * (z() < 0.5 ? -1 : 1), ph = z(), A = lerp(0.45, 1.1, d), sp = z() < 0.5 ? -1 : 1;
      for (const l of best.liste) {
        const D = ding(W, l.art, T, l.x, { neu: Boolean(wie.neu) });
        if (l.art === "walzer") { D.A = wie.neu ? 0.5 : A; D.f = wie.neu ? 0.13 : Math.abs(f); D.ph = ph; D.s = sp; }
        else if (l.art === "dackel") { D.s = l.x > 0 ? 1 : l.x < 0 ? -1 : sp; if (Math.abs(l.x) > 1) D.s = -D.s; D.u = wie.neu ? 1.5 : lerp(1.7, 2.7, d); }
        else if (l.art === "kellner") { D.zu = lerp(2, 3.4, d); D.A = 0.25; D.f = 0.3; D.ph = ph; }
      }
      PLAETZE.forEach((x, j) => { W.lang[j] = best.sperre.some(([a, b]) => x > a && x < b) ? 0 : W.lang[j] + 1; });
      W.p = best.weg[0];
      return true;
    }
    // Ein Gast: neben dem Weg, nicht immer auf derselben Seite. weit: wie
    // weit man für ihn vom Weg abmuss.
    function gast(W, T, weit = 0) {
      const z = W.rnd;
      let s = W.gast ? (z() < 0.65 ? -W.gast : W.gast) : z() < 0.5 ? -1 : 1;
      let x = W.p + s * (K.REICH - 0.25 + weit);
      if (Math.abs(x) > 2.35) { const y = W.p - s * (K.REICH - 0.25 + weit); if (Math.abs(y) < Math.abs(x)) { x = y; s = -s; } }
      x = clamp(x, -2.35, 2.35);
      W.gast = s;
      return ding(W, "gast", T, x, { s: x > W.p ? 1 : -1, wer: Math.floor(z() * 5) });
    }
    function bar(W, T, wie) {
      const s = W.p > 0.3 ? 1 : W.p < -0.3 ? -1 : W.rnd() < 0.5 ? -1 : 1;
      ding(W, "bar", T, s * 2.55, { s, bis: T + K.BAR_T, wie, neu: wie !== "schalen" || T < 12 });
      W.p = s * 1.3; W.bar = T; W.gast = s;
      return K.BAR_T;
    }
    // Was als Nächstes kommt. Eines nach dem anderen, immer mit Abstand.
    function weiter(W) {
      const z = W.rnd, ab = abstand(W.t), T = W.t + ab, d = schwere(T);
      if (W.i < FEST.length && FEST[W.i][0] <= T + 0.35) {
        const [zeit, was] = FEST[W.i];
        const T1 = Math.max(zeit, W.t + Math.min(ab, 1.15));
        W.i += 1;
        W.t = T1;
        if (was === "gast") gast(W, T1, T1 < 8 ? 0.45 : 0.3);
        else if (was === "paar") reihe(W, T1, 2, "paar", { neu: T1 < 8, weit: 1.2 });
        else if (was === "walzer") reihe(W, T1, 2, "walzer", { neu: T1 < 15, weit: 1.2 });
        else if (was === "saeulen") { reihe(W, T1, 2, "saeule", { neu: true, n: 2, weit: 1.2 }); }
        else if (was === "dackel") reihe(W, T1, 2, "dackel", { neu: true, weit: 1.2 });
        else if (was === "bar") W.t += bar(W, T1, "schalen");
        else if (was === "becher" || was === "pyramide") W.t += bar(W, T1, was);
        else sonder(W, T1, was, true);
        return;
      }
      // Alle paar Sekunden rüttelt später etwas am Tablett.
      if (T > W.sonder && W.i >= FEST.length) {
        let was = SONDER[Math.floor(z() * SONDER.length)];
        if (was === W.zuletzt) was = SONDER[(SONDER.indexOf(was) + 1) % SONDER.length];
        W.t = T;
        sonder(W, T, was, false);
        W.sonder = W.t + lerp(9, 5, d) * (0.8 + 0.5 * z());
        return;
      }
      if (T - W.bar > lerp(K.BAR_ALLE[0], K.BAR_ALLE[1], d) && !(W.i < FEST.length && /becher|pyramide/.test(FEST[W.i][1]) && FEST[W.i][0] - T < 6)) {
        W.t = T;
        W.t += bar(W, T, T > 70 && z() < 0.35 ? "pyramide" : T > 37 && z() < 0.6 ? "becher" : "schalen");
        return;
      }
      const da = reihe(W, T, ab, null);
      W.t = T;
      // Dahinter fast immer ein Gast – meist am Weg, manchmal etwas abseits.
      if (da && z() < 0.86) gast(W, T + abstand(T) * 0.5, z() * lerp(0.5, 0.35, d));
      else if (!da) gast(W, T, 0.2);
    }
    function sonder(W, T, was, neu) {
      const z = W.rnd, s = z() < 0.5 ? -1 : 1;
      W.zuletzt = was;
      if (was === "stufen") {
        ding(W, "stufen", T, 0, { neu });
        gast(W, T + 1.25, 0.2);
        W.t = T + 1.0;
      } else if (was === "charleston") {
        ding(W, "charleston", T, 0, { neu, bis: T + K.CH_T });
        W.schnell.push([T, T + K.CH_T]);
        W.t = T + 0.4;
      } else if (was === "buehne") {
        ding(W, "buehne", T, 0, { s, neu, bis: T + K.DR_T });
        gast(W, T + K.DR_T * 0.27, 0.1).x = s * 1.5;
        gast(W, T + K.DR_T * 0.77, 0.1).x = -s * 1.5;
        W.p = 0; W.t = T + K.DR_T - 0.3;
      } else {
        ding(W, "kanone", T, s * 2.5, { s, neu });
        W.t = T + 0.35;
      }
    }
    function weltBis(W, t) {
      while (W.t < t + 3) weiter(W);
      // Der Reihe nach, wie es ankommt.
      W.dinge.sort((a, b) => a.T - b.T || a.nr - b.nr);
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function glasNeu(S, art, x, y) {
      const G = { id: S.gid, art, mu: 1 + K.SORTE * streu(S.gid, 11), x, y, vx: 0, vy: 0, k: 0, w: 0, nx: 0, ny: 0, auf: null, rand: false, tipp: 0 };
      S.gid += 1;
      S.G.push(G);
      return G;
    }
    function neuerLauf(W) {
      const S = {
        W, tick: 0, ms: 0, t: 0, z: 0, aus: false, grund: "", ding: null, ereignis: [], kopie: false,
        x: 0, v: 0, a: 0, ziel: 0, ziel0: 0, ziel1: 0,
        G: [], gid: 0, neig: 0, luft: 0, weich: 0, zug: 0, schwank: 0, schlag: 0, buehne: 0,
        nach: [], nachT: 0, vorn: 0, stufe: 0,
        punkte: 0, serie: 0, serviert: 0, verloren: 0, bonus: 0,
        paare: [], knapp: 9, bar: -1, prosit: 0, prositT: -99, akkorde: 0,
      };
      const q = 0.125;
      glasNeu(S, 0, 0, 0.01); glasNeu(S, 0, -q, q * 0.62); glasNeu(S, 0, q, q * 0.62); glasNeu(S, 0, -q * 0.72, -q); glasNeu(S, 0, q * 0.72, -q);
      return S;
    }
    // Eine Kopie zum Vorausrechnen (für den Piloten); knapp merkt sich, wie
    // dicht es an etwas vorbeiging.
    function kopie(S) {
      const C = { ...S, kopie: true, knapp: 9, ereignis: [], G: new Array(S.G.length), nach: S.nach.slice(), paare: [] };
      for (let i = 0; i < S.G.length; i += 1) C.G[i] = { ...S.G[i] };
      return C;
    }
    const meld = (S, art, mehr) => { if (!S.kopie) S.ereignis.push({ art, ...mehr }); };
    // Was in der Aufzeichnung steht: die Hand, auf den Millimeter.
    const eingabe = (x) => Math.round(clamp(x, -K.BREIT, K.BREIT) * 1000);

    function schluss(S, grund, D = null) {
      if (S.aus) return;
      S.aus = true; S.grund = grund; S.ding = D;
      meld(S, "schluss", { grund, D });
    }
    function verlieren(S, G, i) {
      S.G.splice(i, 1);
      S.verloren += 1;
      meld(S, "faellt", { G, serie: S.serie });
      S.serie = 0;
      if (!S.G.length && !S.nach.length) schluss(S, "leer");
    }

    function schritt(S, ein) {
      if (S.ereignis.length) S.ereignis = [];
      if (S.aus) return;
      if (S.tick % K.EIN === 0) { S.ziel0 = S.ziel1; S.ziel1 = ein / 1000; }
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      S.t = S.ms / 1000;
      const W = S.W, t = S.t;
      if (!S.kopie) weltBis(W, t + 9);
      S.z = zBei(W, t);

      // --- Der Kellner: der Hand nach ---
      S.ziel = S.ziel0 + (S.ziel1 - S.ziel0) * (((S.tick - 1) % K.EIN) + 1) / K.EIN;
      const vs = clamp(K.FOLGE * (S.ziel - S.x), -K.VMAX, K.VMAX);
      const a = clamp(K.ZUG * (vs - S.v), -K.AMAX, K.AMAX);
      S.v += a * DT; S.x += S.v * DT; S.a = a;

      // --- Was am Tablett rüttelt ---
      let zug = 0, haft = 1;
      const D0 = W.dinge;
      while (S.vorn < D0.length && Math.max(D0[S.vorn].T, D0[S.vorn].bis) < t - 1) S.vorn += 1;
      S.schlag = Math.max(0, S.schlag - DT); S.buehne = 0;
      for (let i = S.vorn; i < D0.length; i += 1) {
        const D = D0[i];
        if (D.T > t + 0.6) break;
        if (D.art === "stufen") {
          for (let k = 0; k < 3; k += 1) { const u = D.T + k * K.STUFE_DT; if (t >= u && t - DT < u) hupfen(S, K.HUPF_T, K.HUPF_V, "stufe", k); }
        } else if (D.art === "charleston") {
          if (t >= D.T && t < D.bis) {
            const u = (t - D.T) / K.CH_SCHLAG, vor = (t - DT - D.T) / K.CH_SCHLAG;
            if (Math.floor(u) !== Math.floor(vor) || vor < 0) { S.schlag = 0.17; ruettle(S, K.CH_V); meld(S, "schlag", { n: Math.floor(u) }); }
          }
        } else if (D.art === "buehne") {
          if (t >= D.T && t < D.bis) { const f = welle((t - D.T) / K.DR_T) * D.s; zug += K.DR_A * f; S.buehne = f; }
        } else if (D.art === "kanone") {
          if (t >= D.T && t - DT < D.T) {
            for (const G of S.G) if (!G.auf) { G.vx -= D.s * K.KA_V * (0.9 + 0.2 * streu(S.tick, G.id)); G.vy += 0.12 * streu(G.id, S.tick); }
            meld(S, "knall", { D });
          }
        } else if (D.art === "gast") {
          if (t >= D.T && t - DT < D.T) bedienen(S, D);
        } else if (D.art === "bar") {
          if (t >= D.T && t < D.bis && S.x * D.s > K.BAR_X && S.bar !== D.nr) { S.bar = D.nr; einschenken(S, D); }
        } else if (D.r) {
          // Zusammenstoss: eine Ellipse um Tablett und Kellner.
          const dz = zVon(W, D, t, S.z) / (D.r + 0.26);
          if (dz < 1 && dz > -1) {
            const dx = (xVon(D, t) + (S.kopie ? D.dneb || 0 : 0) - S.x) / (D.r + K.KOERPER), q = dx * dx + dz * dz;
            if (q < 1) { schluss(S, D.art, D); return; }
            if (q < S.knapp) S.knapp = q;
          }
        }
      }
      // Das Schiff: Der ganze Saal schwankt.
      if (t > K.SCHIFF_AB) {
        const u = t - K.SCHIFF_AB;
        S.schwank = welle(u / K.SCH_T) * lerp(K.SCH_A0, K.SCH_A1, clamp(u / 75, 0, 1)) * Math.min(1, u / 3);
        zug += S.schwank;
      }
      if (S.schlag > 0) haft = K.CH_HAFT;
      S.luft = Math.max(0, S.luft - DT);
      if (S.luft > 0) haft = 0;
      S.zug = zug;

      // --- Nachschub von der Bar: einer nach dem anderen schlittert herein ---
      if (S.nach.length) {
        S.nachT -= DT;
        if (S.nachT <= 0) { S.nachT = K.NACH_T; const n = S.nach.shift(); aufsTablett(S, n.art, n.s); }
      }
      // Ganz am Anfang verzeiht das Tablett noch mehr.
      glaeser(S, -K.KOPPEL * lerp(0.86, 1, clamp((t - 5) / 12, 0, 1)) * S.a + zug, haft);
      if (!S.aus && S.prosit > 0 && t - S.prositT > 9) S.prosit = 0;
    }

    function ruettle(S, v) { for (const G of S.G) if (!G.auf) { G.vx += v * streu(S.tick, G.id); G.vy += v * streu(G.id, S.tick + 5); } }
    function hupfen(S, zeit, v, art, k) { S.luft = zeit; ruettle(S, v); meld(S, art, { k }); }

    // Ein Gast nimmt das Glas, das ihm am nächsten steht – von einer Pyramide
    // zuerst das oberste.
    function bedienen(S, D) {
      const nah = Math.abs(S.x - D.x) < K.REICH || S.prosit > 0;
      if (!nah || !S.G.length) { meld(S, "vorbei", { D }); return; }
      const s = D.x > S.x ? 1 : -1;
      let n = 0, w = -9;
      S.G.forEach((G, i) => { const q = G.x * s + (G.auf ? 5 : 0); if (q > w) { w = q; n = i; } });
      const G = S.G[n];
      S.G.splice(n, 1);
      if (S.prosit > 0) S.prosit -= 1;
      S.serie += 1;
      const plus = Math.min(S.serie, K.SERIE_BIS);
      S.serviert += 1; S.bonus += plus - 1; S.punkte += plus;
      meld(S, "serviert", { D, G, plus, s });
    }
    function einschenken(S, D) {
      const soll = Math.min(K.VOLL, Math.round(ausTafel(FUELL, S.t)));
      const n = clamp(soll - S.G.length, 2, 6);
      if (D.wie === "pyramide" && S.G.length + 4 <= K.VOLL) {
        // Drei Schalen dicht beisammen, eine darauf.
        const cx = D.s * 0.17, q = K.KELCH * 1.02;
        const a = glasNeu(S, 0, cx - q, -q * 0.58), b = glasNeu(S, 0, cx + q, -q * 0.58), c = glasNeu(S, 0, cx, q * 1.16);
        for (const G of [a, b, c]) { const l = Math.sqrt(G.x * G.x + G.y * G.y), m = K.R - K.FUSS - 0.005; if (l > m) { G.x *= m / l; G.y *= m / l; } }
        glasNeu(S, 0, cx, 0).auf = [a.id, b.id, c.id];
        for (let i = 4; i < n; i += 1) S.nach.push({ art: 0, s: D.s });
      } else for (let i = 0; i < n; i += 1) S.nach.push({ art: D.wie === "becher" && i === 0 ? 1 : 0, s: D.s });
      S.nachT = 0;
      meld(S, "bar", { D, n });
    }
    function aufsTablett(S, art, s) {
      if (S.G.length >= K.VOLL) return;
      const m = K.R - K.FUSS - 0.008;
      let best = 0, weit = -1;
      for (let j = -3; j <= 3; j += 1) {
        const y = j * 0.055, x = s * Math.sqrt(m * m - y * y);
        let d = 9;
        for (const G of S.G) { const q = (G.x - x) * (G.x - x) + (G.y - y) * (G.y - y); if (q < d) d = q; }
        d -= Math.abs(y) * 0.002;
        if (d > weit) { weit = d; best = y; }
      }
      const G = glasNeu(S, art, s * Math.sqrt(m * m - best * best), best);
      G.vx = -s * K.NACH_V; G.vy = -best * 1.2;
      meld(S, "drauf", { G });
    }

    // Ein Schritt aller Gläser. ax: was sie zur Seite zieht (m/s², im Tablett).
    function glaeser(S, ax0, haft) {
      const L = S.G, n = L.length;
      // Das Gewicht neigt das Tablett.
      let m = 0;
      for (let i = 0; i < n; i += 1) m += L[i].x * K.SCHWER[L[i].art];
      const neig = clamp((m / (K.R * 6)) * K.NEIG, -K.NEIG_BIS, K.NEIG_BIS);
      S.neig += (neig - S.neig) * Math.min(1, DT * 9);
      const ax = ax0 + S.neig;
      S.ax = ax;
      const mu = K.HAFT * haft, mk = K.GLEIT * haft, rand = K.R - K.FUSS;
      for (let i = 0; i < n; i += 1) {
        const G = L[i];
        if (G.auf) continue;
        const v2 = G.vx * G.vx + G.vy * G.vy;
        if (v2 < 1e-6 && (ax < 0 ? -ax : ax) <= mu * G.mu) { G.vx = 0; G.vy = 0; } else {
          G.vx += ax * DT;
          const v = Math.sqrt(G.vx * G.vx + G.vy * G.vy), b = mk * G.mu * DT;
          if (v <= b) { G.vx = 0; G.vy = 0; } else { const f = 1 - b / v; G.vx *= f; G.vy *= f; }
        }
        G.x += G.vx * DT; G.y += G.vy * DT;
        // Die Lippe.
        const r2 = G.x * G.x + G.y * G.y;
        const [zurueck, hebel, weit] = K.KIPP[G.art];
        if (r2 > rand * rand) {
          const r = Math.sqrt(r2), nx = G.x / r, ny = G.y / r, vn = G.vx * nx + G.vy * ny;
          G.x = nx * rand; G.y = ny * rand; G.nx = nx; G.ny = ny;
          if (vn > 0) {
            if (vn > 0.05) { G.w += vn * hebel; meld(S, "lippe", { G, v: vn }); }
            const q = vn * (1 + K.LIPPE);
            G.vx -= q * nx; G.vy -= q * ny;
          }
          const an = ax * nx;
          if (G.k > 0 || G.w > 0 || an * hebel > zurueck) G.w += (Math.max(0, an) * hebel - zurueck * (1 - G.k / weit)) * DT;
          G.rand = true;
        } else {
          G.rand = false;
          if (G.k > 0 || G.w > 0) G.w -= zurueck * 1.4 * DT;
        }
        if (G.k > 0 || G.w !== 0) {
          G.k += G.w * DT;
          if (G.k <= 0) { G.k = 0; G.w = G.w < -0.9 ? -G.w * 0.35 : 0; if (G.w) meld(S, "kippelt", { G, v: G.w }); }
        }
      }
      // Glas an Glas.
      for (let runde = 0; runde < 2; runde += 1) {
        for (let i = 0; i < n; i += 1) {
          const A = L[i];
          if (A.auf) continue;
          for (let j = i + 1; j < n; j += 1) {
            const B = L[j];
            if (B.auf) continue;
            const dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy, ab = K.KELCH * 2;
            if (d2 >= ab * ab) continue;
            const d = Math.sqrt(d2) || 1e-6, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0, zu = ab - d;
            const ma = K.SCHWER[A.art], mb = K.SCHWER[B.art], sm = ma + mb;
            A.x -= nx * zu * mb / sm; A.y -= ny * zu * mb / sm; B.x += nx * zu * ma / sm; B.y += ny * zu * ma / sm;
            const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
            if (vn >= 0) continue;
            const p = (-(1 + (vn < -0.06 ? K.PRALL : 0)) * vn) / sm;
            A.vx -= p * mb * nx; A.vy -= p * mb * ny; B.vx += p * ma * nx; B.vy += p * ma * ny;
            if (vn < -0.03) { meld(S, "klirr", { A, B, v: -vn }); if (vn < -K.AKK_V) akkord(S, A.id, B.id); }
          }
        }
      }
      // Was obenauf steht, geht mit den dreien darunter – bis sie auseinandergehen.
      for (let i = L.length - 1; i >= 0; i -= 1) {
        const G = L[i];
        if (!G.auf) continue;
        let x = 0, y = 0, da = 0, weit = 0;
        for (const id of G.auf) for (const B of L) if (B.id === id) { x += B.x; y += B.y; da += 1; }
        if (da === 3) { x /= 3; y /= 3; for (const id of G.auf) for (const B of L) if (B.id === id) weit = Math.max(weit, (B.x - x) * (B.x - x) + (B.y - y) * (B.y - y)); }
        if (da < 3 || weit > 0.0052) { G.nx = G.x < 0 ? -1 : 1; G.ny = 0; verlieren(S, G, i); if (S.aus) return; continue; }
        G.vx = (x - G.x) / DT; G.vy = (y - G.y) / DT; G.x = x; G.y = y;
      }
      for (let i = L.length - 1; i >= 0; i -= 1) if (L[i].k > K.KIPP[L[i].art][2]) { verlieren(S, L[i], i); if (S.aus) return; }
    }

    // Der Akkord: Sind in einem Augenblick alle Gläser miteinander
    // verbunden – jedes stösst an eines, das an eines stösst …?
    function akkord(S, a, b) {
      if (S.kopie || S.G.length < K.AKK_N || S.t - S.prositT < K.AKK_RUHE) return;
      const t = S.t;
      S.paare = S.paare.filter((p) => t - p[2] < K.AKK_T);
      S.paare.push([a, b, t]);
      if (S.paare.length < S.G.length - 1) return;
      const da = new Set([a]);
      for (let mehr = true; mehr;) { mehr = false; for (const [p, q] of S.paare) if (da.has(p) !== da.has(q)) { da.add(p); da.add(q); mehr = true; } }
      if (S.G.some((G) => !G.auf && !da.has(G.id))) return;
      S.prosit = K.AKK_GAESTE; S.prositT = t; S.akkorde += 1; S.paare = [];
      meld(S, "prosit", { n: S.G.length });
    }

    return { K, DT, clamp, lerp, welle, streu, schwere, tempo, abstand, SAELE, FEST, saalBei, neueWelt, weltBis, zBei, xVon, zVon, neuerLauf, kopie, eingabe, schritt, schluss };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfungen, Schwierigkeit): Er rechnet
  // ein paar Wege der Hand eine gute Sekunde voraus und nimmt den besten.
  // Mit Verzug, Streuung und kürzerer Sicht spielt er wie ein Mensch.
  function pilotBauen(kern) {
    const { K, DT, clamp } = kern;
    const ZIELE = [-1.95, -1.55, -1.15, -0.75, -0.35, 0, 0.35, 0.75, 1.15, 1.55, 1.95];
    function pilotNeu(art = {}) {
      const { saat = 1, ...rest } = art === true ? {} : art;
      let a = saat >>> 0;
      return {
        r: () => { a = (a + 0x6d2b79f5) >>> 0; let q = a; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; },
        naechste: 0, hand: 0, ziel: 0, rate: 3, plan: null, kennt: new Set(), schlange: [], lesen: 0, fehl: 0,
        // takt: so oft entscheidet er (s); sicht: so weit rechnet er voraus (s);
        // verzug: so spät folgt die Hand (s); streu: wie ungenau sie zielt (m);
        // glas: wie sehr er auf die Gläser achtet; neu: so lange (s) liest er
        // Unbekanntes; dneb: wie falsch er schätzt, wo etwas steht (m);
        // auge: ebenso bei den Gläsern.
        takt: 0.1, sicht: 1.5, verzug: 0, streu: 0, glas: 1, neu: 0, dneb: 0, auge: 0, raten: [2.2, 4.5, 8], grob: 1,
        ...rest,
      };
    }
    const gauss = (P) => { let s = 0; for (let i = 0; i < 6; i += 1) s += P.r(); return (s - 3) / 0.7071; };

    // Wie gut ist es, die Hand mit rate (m/s) nach ziel zu führen?
    function wert(S, P, hand, ziel, rate) {
      const C = kern.kopie(S);
      const n = Math.round(P.sicht / DT);
      let h = hand, w = 0;
      const g0 = C.G.length + C.nach.length, p0 = C.serviert, W = C.W;
      for (let i = 0; i < n; i += 1) {
        if (C.tick % K.EIN === 0) { const s = rate * DT * K.EIN; h += clamp(ziel - h, -s, s); }
        kern.schritt(C, kern.eingabe(h));
        if (C.aus) { w -= 900 * (1.3 - i / n); break; }
      }
      // Dicht vorbei ist ihm zu dicht.
      w -= 40 * Math.max(0, 1.8 - C.knapp);
      // Danach: Was gleich dahinter kommt, sieht er auch schon.
      if (!C.aus) for (let i = C.vorn; i < W.dinge.length; i += 1) {
        const D = W.dinge[i], u = D.T - C.t;
        if (u < -0.02) continue;
        if (u > 1.1) break;
        if (D.r) { const nah = D.r + K.KOERPER + 0.15 - Math.abs(kern.xVon(D, D.T) + (D.dneb || 0) - C.x); if (nah > 0) w -= (22 * nah) / (0.25 + u); } else if (D.art === "gast") w -= 2.2 * Math.max(0, Math.abs(D.x - C.x) - K.REICH) / (0.4 + u);
        else if (D.art === "bar") w -= 3 * Math.max(0, K.BAR_X + 0.15 - C.x * D.s) / (0.4 + u);
      }
      const verlust = g0 - (C.G.length + C.nach.length) - (C.serviert - p0);
      w += 10 * (C.serviert - p0) - 34 * P.glas * Math.max(0, verlust) + 6 * (C.bar !== S.bar ? 1 : 0);
      let m = 0;
      for (const G of C.G) { const r = Math.abs(G.x) / K.R; m += r * r; if (r > 0.7) m += 3 * (r - 0.7); m += Math.abs(G.vx) * 0.6; }
      w -= P.glas * 5 * m / Math.max(3, C.G.length);
      w -= Math.abs(C.x) * 0.5 + Math.abs(ziel - hand) * 0.15;
      return w;
    }

    // Wohin die Hand in dieser Probe zeigt (m) – einmal je Probe gefragt.
    function ziel(S, P) {
      const t = S.t;
      while (P.schlange.length && P.schlange[0].ab <= t) { const q = P.schlange.shift(); P.ziel = q.ziel; P.rate = q.rate; }
      if (t >= P.naechste) {
        P.naechste = t + P.takt * (0.75 + 0.5 * (P.takt > 0.05 && P.streu ? P.r() : 0.5));
        // Neues liest er zuerst.
        for (let i = S.vorn; i < S.W.dinge.length; i += 1) {
          const D = S.W.dinge[i];
          if (D.T > t + 2.6) break;
          if (P.neu && !P.kennt.has(D.art) && D.art !== "gast") { P.kennt.add(D.art); P.lesen = t + P.neu; }
          if (P.dneb && D.dneb === undefined) D.dneb = gauss(P) * P.dneb;
        }
        if (t >= P.lesen) {
          // Was die Hand schon tut, läuft noch so lange weiter, wie er
          // braucht, um zu reagieren – von dort aus rechnet er.
          let C = S, h = P.hand, zi = P.ziel, ra = P.rate;
          if (P.verzug) {
            C = kern.kopie(S);
            let q = 0;
            for (let i = Math.round(P.verzug / DT); i > 0 && !C.aus; i -= 1) {
              while (q < P.schlange.length && P.schlange[q].ab <= C.t) { zi = P.schlange[q].ziel; ra = P.schlange[q].rate; q += 1; }
              if (C.tick % K.EIN === 0) { const s = ra * DT * K.EIN; h += clamp(zi - h, -s, s); }
              kern.schritt(C, kern.eingabe(h));
            }
            // Und die Gläser sieht er nur ungefähr.
            for (const G of C.G) { G.x += gauss(P) * P.auge; G.vx += gauss(P) * P.auge * 2; }
          }
          let best = null;
          const probiere = (z, r) => { const w = wert(C, P, h, z, r) + (P.streu ? gauss(P) * P.streu * 10 : 0) + (Math.abs(z - zi) < 0.12 ? 0.6 : 0); if (!best || w > best.w) best = { w, z, r }; };
          for (let i = 0; i < ZIELE.length; i += P.grob) for (const r of P.raten) { if (Math.abs(ZIELE[i] - h) < 0.3 && r !== P.raten[0]) continue; probiere(ZIELE[i], r); }
          // Und die kleinen Bewegungen, mit denen man die Gläser fängt.
          for (const q of [-0.22, -0.1, 0, 0.1, 0.22]) probiere(clamp(h + q, -K.BREIT, K.BREIT), P.raten[1]);
          const z = clamp(best.z + gauss(P) * P.streu, -K.BREIT, K.BREIT), r = Math.max(0.5, best.r * (P.streu ? 1 + 0.2 * gauss(P) : 1));
          if (P.verzug) P.schlange.push({ ab: t + P.verzug, ziel: z, rate: r }); else { P.ziel = z; P.rate = r; }
        }
      }
      const s = P.rate * DT * K.EIN;
      P.hand += clamp(P.ziel - P.hand, -s, s);
      return P.hand;
    }
    return { pilotNeu, ziel, wert };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const { clamp, lerp } = kern;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1150;          // so lange sieht man das Ende, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.champagner", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    hand: 0,                // wohin die Hand will (m)
    ein: 0,                 // die laufende Probe (mm)
    vorX: 0, vorZ: 0,       // einen Schritt zuvor – fürs Bild dazwischen
    bx: 0, bz: 0,           // wo das Bild den Kellner zeigt
    neig: 0, neigV: 0,      // wie das Tablett im Bild liegt
    wank: 0,                // wie der Blick sich in die Kurve legt
    tabX: 0, tabY: 0, gang: 0, nick: 0, // wohin das Tablett der Hand vorauseilt; der Schritt; das Nicken
    stoss: 0, hub: 0, hubV: 0,
    sway: 0,                // das Schwanken des Schiffs im Bild
    blitz: 0, blitzF: [1, 0.85, 0.5],
    serieBild: 0,
    prost: 0,               // der ganze Saal hebt das Glas
    beat: 0,
    schilder: [],
    faellt: [], losgelassen: false, // Gläser in der Luft; das Tablett ist weg
    schau: new Map(),       // je Glas, was nur das Auge betrifft: Schwappen, Zittern
    geister: [],
    neuling: true, beruehrung: false,
    aufbau: 0,              // beim ersten Laden: Das Licht geht an (s)
    autopilot: null, autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let gl = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klBand = null;
  let klPerlen = null;
  let ersteRunde = true;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }
  const streu = (a) => (Math.random() - 0.5) * 2 * a;
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, hoch: true, f: 400, hor: 0.36, tx: 0, ty: 0, tr: 160, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0 };
  const AUGE = 1.66;              // wie hoch das Auge über dem Boden ist
  const ZURUECK = 1.5;            // so weit steht es hinter dem, was eben vorbeigeht
  const TAB_W = 0.66, TAB_D = 1.25; // Blick aufs Tablett: Winkel, Abstand

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    view.hoch = cssH > cssW * 1.05;
    // Hochkant füllt das Tablett die Breite, quer steht es unten in der Mitte.
    view.tr = view.hoch ? Math.min(cssW * 0.435, cssH * 0.225) : Math.min(cssH * 0.33, cssW * 0.3);
    view.f = view.hoch ? Math.max(cssW * 1.02, cssH * 0.5) : cssH * 0.86;
    view.hor = view.hoch ? 0.37 : 0.35;
    view.tx = cssW / 2;
    view.ty = cssH - view.tr * (view.hoch ? 0.62 : 0.6) - (view.hoch ? cssH * 0.095 : cssH * 0.05);
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete)); view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(cssW * dpr), hh = Math.round(cssH * dpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudLeer = false;
  }
  let hudLeer = false;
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
      // Half kleiner nichts, hält etwas anderes die Bilder auf (Stromsparmodus):
      // dann lieber scharf.
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) { neu = view.vorher.guete; view.fest = true; } else {
        view.vorher = { guete: view.guete, mittel: view.mittel };
        neu = Math.max(0.42, view.guete - (view.mittel > 0.045 ? 0.25 : 0.15));
        view.decke = Math.min(view.decke, view.guete - 0.05);
      }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }

  // ---------------------------------------------------------------------------
  // Das Bild: Baukasten für Körper (WebGL 2)
  // ---------------------------------------------------------------------------
  // Eine Ecke: Ort, Normale (Kommazahlen), Farbe (dazu: wie sehr sie selbst
  // leuchtet) und vier kleine Zahlen: welche gemalte Kugel sie beleuchtet,
  // wie sehr sie weht (Säume), wie sehr sie winkt (Arme), Perlenstickerei.
  const M = { gold: 0, silber: 1, lack: 2, haut: 3, rubin: 4, smaragd: 5, creme: 6, matt: 7, glanz: 8, marmor: 9, blatt: 10, licht: 11, kristall: 12, holz: 13, tuch: 14, nacht: 15 };
  const bild = { ok: false, prog: {}, netz: {}, tex: {}, env: null };
  const hexe = new Map();
  function farbe(h) {
    if (typeof h !== "string") return h;
    let c = hexe.get(h);
    if (!c) { c = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; hexe.set(h, c); }
    return c;
  }
  const ECKE = 32;
  function netzNeu() {
    const f = [], b = [], idx = [];
    const N = {
      n: 0, idx, c: [1, 1, 1], e: 0, m: 0, weh: 0, wink: 0, perl: 0, T: null,
      stil(m, c = "#ffffff", e = 0, perl = 0) { N.m = m; N.c = farbe(c); N.e = e; N.perl = perl; return N; },
      // Alles Folgende steht dort und dreht sich so.
      ort(x = 0, y = 0, z = 0, ry = 0, s = 1) { N.T = { x, y, z, s, c: Math.cos(ry), i: Math.sin(ry) }; return N; },
      ecke(x, y, z, nx, ny, nz, weh = N.weh) {
        const T = N.T;
        if (T) {
          const X = (x * T.c + z * T.i) * T.s + T.x, Q = (-x * T.i + z * T.c) * T.s + T.z;
          y = y * T.s + T.y; x = X; z = Q;
          const nX = nx * T.c + nz * T.i; nz = -nx * T.i + nz * T.c; nx = nX;
        }
        f.push(x, y, z, nx, ny, nz);
        b.push(N.c[0] * 255, N.c[1] * 255, N.c[2] * 255, N.e * 255, N.m, weh * 255, N.wink * 255, N.perl * 255);
        N.n += 1;
        return N.n - 1;
      },
      // Ein gedrehter Körper: Umriss [r, y, weht?] von unten nach oben. sx, sz:
      // oval; falten: so viele, so tief (nach oben hin glatter).
      dreh(P, { x = 0, z = 0, sx = 1, sz = 1, ecken = 16, falten = 0, tief = 0, flach = false } = {}) {
        const k = P.length, a0 = N.n;
        for (let i = 0; i < k; i += 1) {
          const p = P[Math.max(0, i - 1)], q = P[Math.min(k - 1, i + 1)];
          let ny = p[0] - q[0], nr = q[1] - p[1];
          const l = Math.hypot(ny, nr) || 1; ny /= l; nr /= l;
          const u = i / (k - 1);
          for (let j = 0; j <= ecken; j += 1) {
            const w = (j / ecken) * TAU, c = Math.cos(w), s = Math.sin(w);
            const fal = falten ? tief * (1 - u) * Math.cos(w * falten) : 0;
            const r = P[i][0] * (1 + fal);
            const v = falten ? tief * falten * (1 - u) * Math.sin(w * falten) * 0.55 : 0;
            N.ecke(x + c * r * sx, P[i][1], z + s * r * sz, (c * nr + s * v) / sx, ny, (s * nr - c * v) / sz, P[i][2] === undefined ? N.weh : P[i][2]);
          }
        }
        const e1 = ecken + 1;
        for (let i = 0; i + 1 < k; i += 1) for (let j = 0; j < ecken; j += 1) { const a = a0 + i * e1 + j; idx.push(a, a + e1, a + 1, a + 1, a + e1, a + e1 + 1); }
        if (flach) { /* Deckel obenauf */ const t = P[k - 1], m = N.ecke(x, t[1], z, 0, 1, 0); const r0 = N.n; for (let j = 0; j <= ecken; j += 1) { const w = (j / ecken) * TAU; N.ecke(x + Math.cos(w) * t[0] * sx, t[1], z + Math.sin(w) * t[0] * sz, 0, 1, 0); } for (let j = 0; j < ecken; j += 1) idx.push(m, r0 + j, r0 + j + 1); }
        return N;
      },
      kugel(x, y, z, rx, ry = rx, rz = rx, n = 8) {
        const a0 = N.n, m = n * 2;
        for (let i = 0; i <= n; i += 1) { const v = (i / n) * Math.PI, s = Math.sin(v), c = Math.cos(v); for (let j = 0; j <= m; j += 1) { const w = (j / m) * TAU, a = Math.cos(w) * s, q = Math.sin(w) * s; const l = Math.hypot(a / rx, c / ry, q / rz) || 1; N.ecke(x + a * rx, y + c * ry, z + q * rz, a / rx / l, c / ry / l, q / rz / l); } }
        for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { const a = a0 + i * (m + 1) + j; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
        return N;
      },
      // Ein Stab von A nach B, der sich verjüngt – Arme, Beine, Stangen.
      stab(ax, ay, az, bx, by, bz, r0, r1 = r0, n = 7, w0 = N.wink, w1 = w0) {
        let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        let ux = dy, uy = -dx, uz = 0; if (Math.abs(dz) > 0.9) { ux = 0; uy = dz; uz = -dy; }
        const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, a0 = N.n, alt = N.wink;
        for (let i = 0; i < 2; i += 1) { const r = i ? r1 : r0; N.wink = i ? w1 : w0; for (let j = 0; j <= n; j += 1) { const w = (j / n) * TAU, c = Math.cos(w), s = Math.sin(w), nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; N.ecke((i ? bx : ax) + nx * r, (i ? by : ay) + ny * r, (i ? bz : az) + nz * r, nx, ny, nz); } }
        N.wink = alt;
        for (let j = 0; j < n; j += 1) idx.push(a0 + j, a0 + j + n + 1, a0 + j + 1, a0 + j + 1, a0 + j + n + 1, a0 + j + n + 2);
        return N;
      },
      vier(a, bb, c, d) {
        let nx = (bb[1] - a[1]) * (d[2] - a[2]) - (bb[2] - a[2]) * (d[1] - a[1]), ny = (bb[2] - a[2]) * (d[0] - a[0]) - (bb[0] - a[0]) * (d[2] - a[2]), nz = (bb[0] - a[0]) * (d[1] - a[1]) - (bb[1] - a[1]) * (d[0] - a[0]);
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const p = N.ecke(a[0], a[1], a[2], nx, ny, nz); N.ecke(bb[0], bb[1], bb[2], nx, ny, nz); N.ecke(c[0], c[1], c[2], nx, ny, nz); N.ecke(d[0], d[1], d[2], nx, ny, nz);
        idx.push(p, p + 1, p + 2, p, p + 2, p + 3);
        return N;
      },
      kasten(x0, y0, z0, x1, y1, z1) {
        N.vier([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); N.vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
        N.vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); N.vier([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
        N.vier([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
        return N;
      },
      daten() {
        const buf = new ArrayBuffer(N.n * ECKE), F = new Float32Array(buf), B = new Uint8Array(buf);
        for (let i = 0; i < N.n; i += 1) { for (let j = 0; j < 6; j += 1) F[i * 8 + j] = f[i * 6 + j]; for (let j = 0; j < 8; j += 1) B[i * ECKE + 24 + j] = Math.max(0, Math.min(255, b[i * 8 + j])); }
        return buf;
      },
    };
    return N;
  }

  // ---------------------------------------------------------------------------
  // Die Figuren: schlanke Statuetten aus Elfenbein, Lack und Seide
  // ---------------------------------------------------------------------------
  // e: Feinheit (1 nah, 0.6 für die am Rand).
  function kopf(N, x, y, z, frau, haar, e, blick = 1) {
    const n = Math.max(5, Math.round(9 * e));
    N.stil(M.haut, "#ffffff").stab(x, y - 0.17, z, x, y - 0.05, z, 0.042, 0.038, 7);
    N.kugel(x, y + 0.02, z, 0.082, 0.112, 0.092, n);
    if (e > 0.8) {
      // Geschlossene Lider, ein Hauch Rouge, die Lippen.
      N.stil(M.lack, "#5a3a2c"); for (const s of [-1, 1]) N.kugel(x + s * 0.033, y + 0.028, z + blick * 0.084, 0.019, 0.006, 0.008, 4);
      N.stil(M.haut, "#ffffff").kugel(x, y + 0.004, z + blick * 0.094, 0.011, 0.024, 0.012, 4);
      N.stil(M.rubin, "#ffb0a8").kugel(x, y - 0.036, z + blick * 0.086, frau ? 0.021 : 0.018, 0.008, 0.008, 4);
    }
    N.stil(M.lack, haar);
    if (frau) {
      // Der Bubikopf mit Stirnband und Feder.
      N.kugel(x, y + 0.05, z - blick * 0.02, 0.105, 0.1, 0.105, n);
      N.kugel(x - 0.082, y - 0.01, z - blick * 0.01, 0.034, 0.07, 0.066, 5); N.kugel(x + 0.082, y - 0.01, z - blick * 0.01, 0.034, 0.07, 0.066, 5); N.kugel(x, y, z - blick * 0.066, 0.09, 0.09, 0.06, 6);
      N.stil(M.gold).dreh([[0.107, y + 0.055], [0.111, y + 0.07], [0.107, y + 0.085]], { x, z: z - blick * 0.01, ecken: 12 });
    } else {
      N.kugel(x, y + 0.055, z - blick * 0.014, 0.09, 0.088, 0.098, n);
    }
  }
  function feder(N, x, y, z, c) { N.stil(M.creme, c, 0.1); for (let i = 0; i < 4; i += 1) N.kugel(x + 0.02 + i * 0.012, y + 0.11 + i * 0.045, z, 0.024 + i * 0.004, 0.045, 0.012, 4); }
  // Die Frau: Kleid [Kugel, Farbe], Arme als Punkte [Ellbogen, Hand].
  function frau(N, o) {
    const e = o.e || 1, n = Math.round((o.weit ? 26 : 20) * e), w = o.weit ? 1.28 : 1;
    N.stil(o.kleid[0], o.kleid[1], 0.05, 1);
    N.dreh([[0.33 * w, 0.05, 1], [0.3 * w, 0.14, 0.82], [0.235 * w, 0.34, 0.5], [0.175, 0.6, 0.2], [0.15, 0.8, 0.05], [0.158, 0.92, 0], [0.125, 1.06, 0], [0.135, 1.2, 0], [0.13, 1.28, 0], [0.09, 1.345, 0]], { ecken: n, falten: 9, tief: 0.13, sz: 0.86 });
    // Der Saum: goldene Fransen.
    N.stil(M.gold, "#ffffff", 0.12).dreh([[0.34 * w, 0.03, 1], [0.335 * w, 0.075, 0.95]], { ecken: n, falten: 9, tief: 0.13, sz: 0.86 });
    N.stil(M.gold).dreh([[0.162, 0.86], [0.166, 0.9], [0.158, 0.94]], { ecken: 12, sz: 0.86 });
    N.stil(M.haut).kugel(0, 1.325, 0, 0.125, 0.05, 0.085, 6);
    arme(N, o, 0.128, 1.3, 0.03, M.haut, "#ffffff");
    kopf(N, 0, 1.56, 0, true, o.haar || "#2a1a14", e, o.blick || 1);
    if (o.feder) feder(N, 0.07, 1.57, 0, o.feder);
  }
  function mann(N, o) {
    const e = o.e || 1, rock = o.rock || [M.tuch, "#ffffff"];
    // Hosen, Lackschuhe, Frack.
    N.stil(M.tuch); for (const s of [-1, 1]) { N.stab(s * 0.075, 0.06, 0.01, s * 0.07, 0.86, 0, 0.06, 0.088, 8); }
    N.stil(M.lack); for (const s of [-1, 1]) N.kugel(s * 0.08, 0.045, 0.045, 0.05, 0.045, 0.11, 5);
    N.stil(rock[0], rock[1]).dreh([[0.15, 0.8], [0.155, 0.92], [0.135, 1.05], [0.165, 1.25], [0.19, 1.4], [0.15, 1.47], [0.05, 1.5]], { ecken: Math.round(16 * e), sz: 0.66 });
    const b = o.blick || 1;
    N.stil(M.creme).kugel(0, 1.3, b * 0.075, 0.062, 0.16, 0.052, 6);
    N.stil(o.fliege || M.lack, "#ffffff").kugel(0, 1.455, b * 0.092, 0.05, 0.018, 0.02, 5);
    if (!o.kurz) { N.stil(rock[0], rock[1]); for (const s of [-1, 1]) N.stab(s * 0.07, 0.86, -b * 0.09, s * 0.05, 0.42, -b * 0.13, 0.055, 0.025, 6); }
    arme(N, o, 0.185, 1.41, 0.042, rock[0], rock[1]);
    kopf(N, 0, 1.68, 0, false, o.haar || "#1b1411", e, b);
  }
  // Die Arme: von der Schulter über den Ellbogen zur Hand. Winkt einer (o.winkt),
  // schwingt er im Schattierer mit.
  function arme(N, o, bx, by, r, m, c) {
    for (const [s, A] of [[-1, o.links], [1, o.rechts]]) {
      if (!A) continue;
      const [ex, ey, ez, hx, hy, hz] = A, w = A[6] || 0;
      N.stil(m, c).kugel(s * bx, by, 0, r * 1.25, r * 1.25, r * 1.25, 5);
      N.stab(s * bx, by, 0, ex, ey, ez, r * 1.12, r * 0.95, 7, 0, w * 0.35); N.wink = w * 0.35; N.kugel(ex, ey, ez, r * 0.95, r * 0.95, r * 0.95, 4);
      N.stab(ex, ey, ez, hx, hy, hz, r * 0.92, r * 0.72, 7, w * 0.35, w);
      N.wink = w; N.stil(M.haut).kugel(hx, hy, hz, 0.036, 0.05, 0.03, 5); N.wink = 0;
    }
  }
  // Ein Tanzpaar, eng, die Hände zur Seite ausgestreckt.
  function paarBauen(N, i, e = 1) {
    const rot = ["#ffffff", "#ffd2c8", "#ff9f9f"][i % 3];
    N.ort(0, 0, -0.13, 0);
    mann(N, { e, blick: 1, links: [-0.36, 1.33, 0.06, -0.52, 1.5, 0.14], rechts: [0.27, 1.2, 0.12, 0.1, 1.16, 0.26] });
    N.ort(0, 0, 0.17, 0, 1.0);
    frau(N, { e, weit: true, blick: -1, kleid: [M.rubin, rot], haar: ["#2a1a14", "#d8a04a", "#7a2a18"][i % 3], feder: "#ffd9d0", links: [-0.34, 1.32, -0.1, -0.52, 1.47, -0.14], rechts: [0.2, 1.42, -0.12, 0.1, 1.42, -0.27] });
    N.ort();
  }
  // Ein Gast: hell gekleidet, ein Arm hoch erhoben. Er schaut dem Kellner entgegen.
  function gastBauen(N, i, e = 1) {
    const hoch = [0.24, 1.6, -0.06, 0.2, 1.95, -0.08, 1];
    if (i % 2) mann(N, { e, blick: -1, rock: [M.creme, "#ffffff"], haar: ["#1b1411", "#8a5a2a"][i >> 1 & 1], rechts: hoch, links: [-0.27, 1.18, -0.02, -0.16, 1.0, -0.15] });
    else { frau(N, { e, blick: -1, kleid: i === 2 ? [M.smaragd, "#ffffff"] : [M.gold, "#fff2cf"], haar: ["#2a1a14", "#1b1411", "#d8a04a"][i >> 1], feder: "#fff6dc", rechts: [0.2, 1.5, -0.05, 0.17, 1.83, -0.08, 1], links: [-0.24, 1.12, -0.03, -0.17, 0.95, -0.12] }); }
  }
  // Der Page: rote Jacke, runde Kappe, auf der Hand eine Silberglocke.
  function kellnerBauen(N, e = 1) {
    mann(N, { e, blick: -1, kurz: true, rock: [M.rubin, "#ffffff"], fliege: M.gold, rechts: [0.31, 1.22, -0.12, 0.27, 1.42, -0.27], links: [-0.29, 1.14, 0.02, -0.24, 0.92, -0.1] });
    N.stil(M.gold); for (let i = 0; i < 4; i += 1) for (const s of [-1, 1]) N.kugel(s * 0.05, 1.02 + i * 0.1, -0.118, 0.012, 0.012, 0.01, 4);
    N.stil(M.rubin).dreh([[0.088, 1.78], [0.094, 1.84], [0.06, 1.87], [0.001, 1.875]], { ecken: 12 });
    N.stil(M.gold).dreh([[0.092, 1.775], [0.095, 1.795]], { ecken: 12 });
    N.stil(M.silber).dreh([[0.001, 1.475], [0.2, 1.475], [0.21, 1.49], [0.19, 1.495], [0.17, 1.5], [0.16, 1.58], [0.1, 1.65], [0.02, 1.68], [0.022, 1.71], [0.001, 1.72]], { x: 0.27, z: -0.3, ecken: 16 });
  }
  function saeuleBauen(N) {
    N.stil(M.gold).dreh([[0.27, 0], [0.27, 0.06], [0.24, 0.08], [0.24, 0.13], [0.21, 0.15]], { ecken: 20 });
    N.stil(M.marmor, "#ffffff").dreh([[0.19, 0.15], [0.185, 2], [0.175, 4.6]], { ecken: 32, falten: 14, tief: 0.05 });
    for (const y of [0.62, 1.0]) N.stil(M.rubin, "#ffffff", 0.12).dreh([[0.215, y], [0.24, y + 0.05], [0.24, y + 0.13], [0.215, y + 0.18]], { ecken: 20 });
    N.stil(M.gold).dreh([[0.222, 0.86], [0.23, 0.9], [0.222, 0.94]], { ecken: 20 });
    kapitell(N, 4.6, 0.18);
  }
  // Das Kapitell: ein aufgehender Fächer in Stufen.
  function kapitell(N, y, r) {
    N.stil(M.gold).dreh([[r * 1.1, y], [r * 1.25, y + 0.06], [r * 1.05, y + 0.1], [r * 1.3, y + 0.3], [r * 1.9, y + 0.62], [r * 2.8, y + 0.86]], { ecken: 32, falten: 10, tief: -0.1 });
    N.stil(M.licht, "#ffe9b8", 0.55).dreh([[r * 2.6, y + 0.88], [r * 2.7, y + 0.95], [r * 2.4, y + 1]], { ecken: 20 });
    N.stil(M.gold).dreh([[r * 2.9, y + 1], [r * 3.1, y + 1.08], [r * 3.1, y + 1.2]], { ecken: 24 });
  }
  // Die Pfeiler links und rechts, je Saal andere.
  const PFEILER = [
    (N) => {
      N.stil(M.gold).kasten(-0.42, 0, -0.42, 0.42, 0.12, 0.42).kasten(-0.36, 0.12, -0.36, 0.36, 0.22, 0.36);
      N.stil(M.lack).dreh([[0.29, 0.22], [0.27, 3], [0.25, 5.2]], { ecken: 36, falten: 12, tief: 0.07 });
      for (const y of [1.5, 1.62, 3.6, 3.72]) N.stil(M.gold).dreh([[0.3, y], [0.31, y + 0.03], [0.3, y + 0.06]], { ecken: 20 });
      kapitell(N, 5.2, 0.28);
    },
    (N) => {
      N.stil(M.silber).kasten(-0.4, 0, -0.4, 0.4, 0.14, 0.4);
      N.stil(M.smaragd).dreh([[0.3, 0.14], [0.3, 0.6], [0.24, 0.72], [0.24, 5.0]], { ecken: 8 });
      for (let i = 0; i < 8; i += 1) { const w = ((i + 0.5) / 8) * TAU; N.stil(M.silber).stab(Math.cos(w) * 0.245, 0.75, Math.sin(w) * 0.245, Math.cos(w) * 0.245, 5, Math.sin(w) * 0.245, 0.02, 0.02, 5); }
      for (const y of [0.66, 2.4, 2.55, 5]) N.stil(M.gold).dreh([[0.27, y], [0.29, y + 0.05], [0.27, y + 0.1]], { ecken: 16 });
      N.stil(M.licht, "#e8fff4", 0.5).dreh([[0.25, 2.66], [0.33, 2.9], [0.4, 3.3], [0.36, 3.32], [0.25, 3.0]], { ecken: 16, falten: 8, tief: 0.08 });
      kapitell(N, 5.1, 0.26);
    },
    (N) => {
      // Wintergarten: ein Kübel mit einer Palme vor schlanken Eisenstäben.
      N.stil(M.gold, "#cfe8c8").stab(0.35, 0, 0, 0.35, 6.6, 0, 0.05, 0.05, 6);
      N.stil(M.lack, "#cfe9d6").dreh([[0.24, 0], [0.36, 0.35], [0.4, 0.62], [0.36, 0.66]], { ecken: 18 });
      N.stil(M.gold).dreh([[0.385, 0.46], [0.4, 0.5], [0.4, 0.54]], { ecken: 18 });
      N.stil(M.holz, "#c9b08a"); let px = 0, py = 0.6; for (let i = 0; i < 6; i += 1) { const x = Math.sin(i * 0.5) * 0.12, y = 0.6 + (i + 1) * 0.42; N.stab(px, py, 0, x, y, 0, 0.085 - i * 0.006, 0.075 - i * 0.006, 7); px = x; py = y; }
      for (let i = 0; i < 11; i += 1) { const w = (i / 11) * TAU + 0.3, l = 1.25 + (i % 3) * 0.2; wedel(N, px, py, Math.cos(w), Math.sin(w), l, i % 2 ? 0.75 : 0.35); }
    },
    (N) => {
      // Das Deck: ein weisser Mast mit goldenen Ringen, die Reling.
      N.stil(M.creme, "#f4efe6").stab(0.55, 0, 0, 0.55, 6.2, 0, 0.09, 0.06, 10);
      for (const y of [0.1, 1.4, 1.5, 4.6]) N.stil(M.gold).dreh([[0.1, y], [0.115, y + 0.03], [0.1, y + 0.06]], { x: 0.55, ecken: 12 });
      N.stil(M.licht, "#ffe2a0", 0.8).kugel(0.55, 6.32, 0, 0.13, 0.13, 0.13, 7);
    },
  ];
  function wedel(N, x, y, cx, cz, l, hoch) {
    N.stil(M.blatt, "#ffffff");
    let a = null;
    for (let i = 0; i <= 7; i += 1) {
      const u = i / 7, r = u * l, h = y + hoch * u * 1.3 - u * u * (0.9 + hoch * 0.5), b = 0.15 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12)), zack = i % 2 ? 0.7 : 1.15;
      const px = x + cx * r, pz = cz * r, q = [N.ecke(px - cz * b * zack, h - b * 0.35, pz + cx * b * zack, -cz * 0.5, 0.85, cx * 0.5, u * 0.3), N.ecke(px, h, pz, 0, 1, 0, u * 0.3), N.ecke(px + cz * b * zack, h - b * 0.35, pz - cx * b * zack, cz * 0.5, 0.85, -cx * 0.5, u * 0.3)];
      if (a) N.idx.push(a[0], a[1], q[0], q[0], a[1], q[1], a[1], a[2], q[1], q[1], a[2], q[2]);
      a = q;
    }
  }
  // Der Kronleuchter: ein umgekehrter Springbrunnen aus Kristall in Stufen.
  function leuchterBauen(N, i) {
    const c = ["#fff1cf", "#eafff6", "#fff0dc"][i] || "#fff1cf";
    N.stil(M.gold).stab(0, 0.9, 0, 0, 3.2, 0, 0.025, 0.025, 5);
    N.stil(M.gold).dreh([[0.05, 0.9], [0.2, 0.86], [0.22, 0.8], [0.08, 0.76]], { ecken: 16 });
    const st = [[1.05, 0.42, 26], [0.78, 0.12, 20], [0.52, -0.16, 16], [0.27, -0.42, 10]];
    for (const [r, y, n] of st) {
      N.stil(M.gold).dreh([[r, y + 0.2], [r + 0.05, y + 0.24], [r + 0.05, y + 0.3], [r, y + 0.34]], { ecken: 28 });
      N.stil(M.kristall, c, 0.5); for (let j = 0; j < n; j += 1) { const w = (j / n) * TAU, x = Math.cos(w) * r, z = Math.sin(w) * r; N.stab(x, y + 0.22, z, x * 0.94, y - 0.16, z * 0.94, 0.036, 0.012, 4); }
    }
    N.stil(M.licht, c, 1).kugel(0, 0.5, 0, 0.5, 0.2, 0.5, 6).kugel(0, 0.1, 0, 0.32, 0.16, 0.32, 6);
    N.stil(M.kristall, c, 0.7).kugel(0, -0.62, 0, 0.1, 0.16, 0.1, 6);
  }
  // Auf Deck: eine Lichterkette quer über den Weg.
  function ketteBauen(N) {
    let vx = -3.1, vy = 1.0;
    for (let i = 0; i <= 14; i += 1) {
      const u = i / 14, x = -3.1 + 6.2 * u, y = 1.0 - 4 * u * (1 - u) * 0.75;
      if (i) N.stil(M.tuch).stab(vx, vy, 0, x, y, 0, 0.012, 0.012, 4);
      N.stil(M.licht, ["#ffd98a", "#ffb0a0", "#bfffe0"][i % 3], 1).kugel(x, y - 0.07, 0, 0.06, 0.075, 0.06, 5);
      vx = x; vy = y;
    }
  }
  // Das Tor zum nächsten Saal: ein gestufter Bogen, gross wie die Wand.
  function torBauen(N) {
    const b = 2.75, h = 4.3, W = 5.4, H = 7.6;
    N.stil(M.lack, "#ffffff");
    N.vier([-W, 0, 0], [-b, 0, 0], [-b, H, 0], [-W, H, 0]); N.vier([b, 0, 0], [W, 0, 0], [W, H, 0], [b, H, 0]); N.vier([-b, h + 1.15, 0], [b, h + 1.15, 0], [b, H, 0], [-b, H, 0]);
    // Stufen im Bogen, jede mit goldener Kante.
    for (const [x, y] of [[2.75, 4.3], [2.3, 4.7], [1.8, 5.05], [1.2, 5.3]]) for (const s of [-1, 1]) {
      N.stil(M.lack).vier([s > 0 ? x : -b, y, 0], [s > 0 ? b : -x, y, 0], [s > 0 ? b : -x, h + 1.2, 0], [s > 0 ? x : -b, h + 1.2, 0]);
      N.stil(M.gold).kasten(s * x - 0.05, y - 0.05, -0.1, s * x + 0.05, 5.45, 0.02);
      N.kasten(Math.min(s * x, s * (x - 0.6)), y + 0.32, -0.1, Math.max(s * x, s * (x - 0.6)), y + 0.42, 0.02);
    }
    N.stil(M.gold); for (const s of [-1, 1]) { N.kasten(s * b - 0.09, 0, -0.14, s * b + 0.09, 4.35, 0.04); N.kasten(s * (b + 0.35) - 0.04, 0, -0.06, s * (b + 0.35) + 0.04, 5.2, 0.02); N.kasten(s * (b + 0.6) - 0.025, 0, -0.06, s * (b + 0.6) + 0.025, 5.7, 0.02); }
    // Daneben eine Stadt aus Smaragd und Gold, von der Tür weg immer niedriger.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i += 1) {
        const x0 = b + 0.72 + i * 0.36, x1 = x0 + 0.3, y = 5.9 - i * 0.62, u = Math.min(s * x0, s * x1), o = Math.max(s * x0, s * x1);
        N.stil(M.smaragd, "#ffffff", 0.05).vier([u, 1.12, -0.012], [o, 1.12, -0.012], [o, y, -0.012], [u, y, -0.012]);
        N.stil(M.gold).kasten(u, y, -0.03, o, y + 0.05, 0.02); N.kasten((u + o) / 2 - 0.016, 1.12, -0.03, (u + o) / 2 + 0.016, y + 0.42, 0.02);
      }
      N.kasten(Math.min(s * (b + 0.62), s * W), 1.02, -0.07, Math.max(s * (b + 0.62), s * W), 1.12, 0.02); N.kasten(Math.min(s * (b + 0.62), s * W), 0, -0.05, Math.max(s * (b + 0.62), s * W), 0.16, 0.02);
    }
    // Darüber die aufgehende Sonne.
    for (let i = 0; i <= 14; i += 1) { const w = Math.PI * (i / 14), l = i % 2 ? 1.5 : 2.0; N.stil(M.gold, "#ffffff", i % 2 ? 0.1 : 0.3).stab(Math.cos(w) * 0.55, 5.5 + Math.sin(w) * 0.55, -0.06, Math.cos(w) * l, 5.5 + Math.sin(w) * l, -0.06, 0.02, 0.07, 5); }
    N.stil(M.licht, "#ffe3a0", 0.9).kugel(0, 5.5, -0.04, 0.45, 0.45, 0.1, 8);
  }
  // Die Bar: 1 m lang, wird in die Länge gezogen.
  function barBauen(N) {
    N.stil(M.lack).kasten(-0.42, 0, -0.5, 0.42, 1.02, 0.5);
    N.stil(M.gold, "#ffffff", 0.05).kasten(-0.5, 1.02, -0.5, 0.5, 1.09, 0.5);
    for (const y of [0.12, 0.2, 0.86]) N.kasten(-0.44, y, -0.5, 0.44, y + 0.03, 0.5);
    N.stil(M.licht, "#8affc8", 0.75).kasten(-0.435, 0.92, -0.5, 0.435, 0.96, 0.5);
  }
  function barDing(N) {
    // Was darauf steht: Schalen, ein Kübel mit Flaschen – und der Barmann dahinter.
    N.stil(M.silber).dreh([[0.13, 1.09], [0.18, 1.36], [0.19, 1.38]], { x: 0.1, z: 0.9, ecken: 16 });
    for (const [x, z, k] of [[0.06, 0.88, 0.05], [0.15, 0.93, -0.04]]) { N.stil(M.smaragd, "#bfffd0").stab(x, 1.3, z, x + k, 1.6, z, 0.045, 0.04, 8).stab(x + k, 1.6, z, x + k * 1.5, 1.74, z, 0.03, 0.016, 7); N.stil(M.gold).stab(x + k * 1.4, 1.71, z, x + k * 1.7, 1.8, z, 0.022, 0.022, 7); }
    for (let i = 0; i < 9; i += 1) { const x = -0.2 + (i % 2) * 0.2, z = -1.4 + i * 0.22; N.stil(M.kristall, "#fff2c8", 0.1).dreh([[0.032, 1.09], [0.005, 1.1], [0.005, 1.16], [0.045, 1.19], [0.048, 1.21]], { x, z, ecken: 10 }); N.stil(M.licht, "#ffcf5e", 0.45).kugel(x, 1.2, z, 0.041, 0.008, 0.041, 4); }
    N.ort(0.72, 0, 0.1, Math.PI / 2);
    mann(N, { blick: -1, kurz: true, rock: [M.creme, "#ffffff"], links: [-0.25, 1.18, -0.2, -0.12, 1.2, -0.42], rechts: [0.27, 1.2, -0.18, 0.2, 1.3, -0.42] });
    N.ort();
  }
  function kanoneBauen(N) {
    // Sie zielt nach −x, zur Mitte.

    N.stil(M.gold); for (const z of [-0.26, 0.26]) { N.stab(0, 0.32, z - 0.03, 0, 0.32, z + 0.03, 0.32, 0.32, 18); for (let i = 0; i < 6; i += 1) { const w = (i / 6) * TAU; N.stab(0, 0.32, z, Math.cos(w) * 0.3, 0.32 + Math.sin(w) * 0.3, z, 0.025, 0.025, 5); } }
    N.stil(M.rubin, "#ffffff", 0.1).stab(0.35, 0.42, 0, -0.55, 0.86, 0, 0.2, 0.17, 14);
    N.stil(M.gold, "#ffffff", 0.1); for (const u of [0.1, 0.5, 0.92]) { const x = 0.35 - 0.9 * u, y = 0.42 + 0.44 * u; N.stab(x, y, 0, x - 0.07, y + 0.034, 0, 0.215 - 0.02 * u, 0.215 - 0.02 * u, 14); }
    N.kugel(0.4, 0.4, 0, 0.13, 0.13, 0.13, 6); N.stil(M.lack).stab(-0.55, 0.86, 0, -0.56, 0.865, 0, 0.13, 0.13, 12); N.stil(M.creme).stab(0.33, 0.55, 0, 0.36, 0.76, 0, 0.015, 0.012, 5);

  }
  function stufeBauen(N) {
    N.stil(M.rubin, "#ffffff", 0.06).kasten(-2.9, 0, 0, 2.9, 0.075, 0.42);
    N.stil(M.gold, "#ffffff", 0.18).kasten(-2.92, 0.05, -0.04, 2.92, 0.1, 0.04);
  }
  function relingBauen(N) {
    // Sechs Meter Reling (z 0 … 6) bei x = 0.
    N.stil(M.gold).stab(0, 1.05, 0, 0, 1.05, 6, 0.045, 0.045, 8); N.stil(M.creme); for (const y of [0.35, 0.7]) N.stab(0, y, 0, 0, y, 6, 0.02, 0.02, 5);
    for (let i = 0; i < 6; i += 1) N.stil(M.creme).stab(0, 0, i + 0.5, 0, 1.05, i + 0.5, 0.03, 0.03, 6);
    // Ein Rettungsring.
    const n = 14, c = [];
    for (let i = 0; i <= n; i += 1) { const w = (i / n) * TAU; c.push([Math.cos(w) * 0.3, Math.sin(w) * 0.3]); }
    for (let i = 0; i < n; i += 1) { N.stil(i % 4 < 2 ? M.creme : M.smaragd).stab(-0.06, 0.62 + c[i][1], 3 + c[i][0], -0.06, 0.62 + c[i + 1][1], 3 + c[i + 1][0], 0.075, 0.075, 7); }
  }
  // Der Dackel: läuft nach +x, mit rotem Mantel.
  function hundBauen(N) {
    N.stil(M.holz); N.kugel(0, 0.25, 0, 0.36, 0.105, 0.1, 9); N.kugel(0.27, 0.27, 0, 0.13, 0.12, 0.1, 7);
    N.stil(M.rubin, "#ffffff", 0.2).kugel(-0.01, 0.265, 0, 0.23, 0.112, 0.112, 9); N.stil(M.gold).stab(0.2, 0.17, 0, 0.23, 0.36, 0, 0.108, 0.108, 10);
    N.stil(M.holz).stab(0.3, 0.3, 0, 0.42, 0.44, 0, 0.075, 0.06, 8).kugel(0.45, 0.47, 0, 0.09, 0.08, 0.075, 7).stab(0.48, 0.46, 0, 0.64, 0.42, 0, 0.055, 0.032, 8);
    N.stil(M.lack).kugel(0.655, 0.43, 0, 0.026, 0.024, 0.028, 5); for (const s of [-1, 1]) N.kugel(0.51, 0.505, s * 0.055, 0.016, 0.018, 0.012, 4);
    N.stil(M.holz, "#b98a6a"); N.wink = 0.35; for (const s of [-1, 1]) N.kugel(0.42, 0.42, s * 0.09, 0.05, 0.12, 0.022, 6); N.wink = 0;
    N.stil(M.holz).stab(-0.33, 0.28, 0, -0.52, 0.42, 0, 0.032, 0.012, 6, 0, 0.8);
  }
  function hundBeinBauen(N) { N.stil(M.holz).stab(0, 0, 0, 0.01, -0.16, 0, 0.042, 0.032, 6).kugel(0.03, -0.17, 0, 0.05, 0.028, 0.035, 5); }

  // --- Auf dem Tablett ---
  // Die Schale: Umriss von aussen; der Kelch innen fasst den Champagner.
  const SCHALE = [[0.034, 0], [0.0335, 0.003], [0.02, 0.006], [0.0062, 0.012], [0.0044, 0.02], [0.0042, 0.05], [0.0062, 0.057], [0.02, 0.063], [0.034, 0.0725], [0.0425, 0.086], [0.0455, 0.1], [0.0462, 0.108]];
  const FUELLUNG = [[0.002, 0.0605], [0.019, 0.0655], [0.0325, 0.0748], [0.0408, 0.087], [0.0438, 0.099], [0.0447, 0.106]];
  const PEGEL = 0.0955, PEGEL_R = 0.0428;
  const BECHER = [[0.031, 0], [0.031, 0.004], [0.012, 0.01], [0.006, 0.02], [0.009, 0.034], [0.02, 0.046], [0.03, 0.075], [0.037, 0.115], [0.042, 0.135]];
  function becherEis(N) {
    N.stil(M.matt, "#ffb3c2", 0.12).kugel(-0.012, 0.13, 0.004, 0.028, 0.026, 0.028, 7); N.stil(M.matt, "#cdeeb0", 0.12).kugel(0.016, 0.135, 0.006, 0.026, 0.025, 0.026, 7); N.stil(M.matt, "#fff4d8", 0.14).kugel(0.002, 0.152, -0.004, 0.027, 0.026, 0.027, 7);
    N.stil(M.rubin, "#ffffff", 0.25).kugel(0.003, 0.184, -0.004, 0.0115, 0.0115, 0.0115, 6); N.stil(M.blatt).stab(0.003, 0.192, -0.004, 0.012, 0.212, -0.004, 0.0015, 0.0012, 4);
    N.stil(M.holz, "#ffe0a8").stab(0.018, 0.13, -0.008, 0.045, 0.21, -0.02, 0.007, 0.007, 6);
    N.stil(M.matt, "#ff9db0", 0.1).dreh([[0.009, 0.036], [0.019, 0.049], [0.028, 0.075], [0.034, 0.108], [0.036, 0.122]], { ecken: 16 });
  }
  function tablettBauen(N) {
    const R = K.R + 0.012;
    N.stil(M.silber).dreh([[R * 0.86, -0.022], [R * 0.97, -0.012], [R + 0.012, 0.008], [R + 0.016, 0.0135], [R + 0.01, 0.016], [R + 0.001, 0.011], [R - 0.006, 0.0008]], { ecken: 72 });
    // Perlen rundum.
    for (let i = 0; i < 48; i += 1) { const w = (i / 48) * TAU; N.stil(i % 4 ? M.silber : M.gold).kugel(Math.cos(w) * (R + 0.013), 0.0145, Math.sin(w) * (R + 0.013), 0.0068, 0.0055, 0.0068, 4); }
  }
  // Zwei Hände in weissen Handschuhen halten es von unten, die Daumen auf dem Rand.
  function handBauen(N, s) {
    const x = s * 0.24, z = -0.205;
    // Der Ärmel des Fracks, die Manschette mit goldenem Knopf.
    N.stil(M.tuch, "#ffffff", 0.06).stab(s * 0.47, -0.4, -0.62, s * 0.345, -0.155, -0.4, 0.085, 0.056, 16);
    N.stil(M.creme, "#ffffff", 0.22).stab(s * 0.35, -0.163, -0.408, s * 0.33, -0.128, -0.374, 0.06, 0.056, 16);
    N.stil(M.gold, "#ffffff", 0.2).kugel(s * 0.3, -0.105, -0.41, 0.012, 0.012, 0.012, 6);
    // Der Handrücken: vom Gelenk breiter werdend unter den Rand.
    N.stil(M.creme, "#f6f1e6", 0.1).stab(s * 0.335, -0.135, -0.38, s * 0.292, -0.066, -0.298, 0.034, 0.043, 14).kugel(s * 0.285, -0.057, -0.285, 0.046, 0.04, 0.046, 9).kugel(s * 0.262, -0.047, -0.25, 0.045, 0.032, 0.05, 9);
    // Die drei Nähte auf dem Handschuh.
    N.stil(M.matt, "#b9ab94"); for (const q of [-0.016, 0, 0.016]) N.stab(s * (0.318 + q * 0.7), -0.066 + Math.abs(q) * -0.2, -0.352 + q * 0.5, s * (0.284 + q * 0.8), -0.018 - Math.abs(q) * 0.25, -0.293 + q * 0.6, 0.0026, 0.0026, 5);
    // Der Daumen, zwei Glieder, liegt auf dem Rand; vier Finger greifen darunter.
    N.stil(M.creme, "#f6f1e6", 0.12).stab(x + s * 0.034, -0.04, z - 0.062, x + s * 0.014, 0.012, z - 0.024, 0.023, 0.0175, 10).kugel(x + s * 0.014, 0.012, z - 0.024, 0.0178, 0.0178, 0.0178, 7).stab(x + s * 0.014, 0.012, z - 0.024, x - s * 0.02, 0.022, z + 0.016, 0.0172, 0.0142, 10).kugel(x - s * 0.02, 0.022, z + 0.016, 0.0145, 0.0132, 0.0145, 7);
    for (let i = 0; i < 4; i += 1) N.stab(x + s * (0.05 + i * 0.006), -0.045, z - 0.03 + i * 0.024, x + s * (0.03 + i * 0.014), -0.022, z + 0.03 + i * 0.026, 0.0155, 0.0135, 8).kugel(x + s * (0.03 + i * 0.014), -0.022, z + 0.03 + i * 0.026, 0.0138, 0.0138, 0.0138, 5);
  }

  // ---------------------------------------------------------------------------
  // Gemaltes: die Kugeln, die alles beleuchten, die Säle, die Funken
  // ---------------------------------------------------------------------------
  function blattNeu(b, h = b) { const c = document.createElement("canvas"); c.width = b; c.height = h; return c.getContext("2d"); }
  // Eine Kugel, gemalt, wie das Material im Saal aussähe: [Schatten, Mitte,
  // Licht, Glanz, Gegenlicht, wie hart der Glanz, Metall].
  const KUGELN = [
    ["#3a1d06", "#c98a2b", "#ffe08a", "#fffbe6", "#ffb35a", 0.9, 1], ["#23262c", "#8f979f", "#eef3f6", "#ffffff", "#ffd9a0", 0.95, 1],
    ["#030304", "#14131a", "#3d3a46", "#ffffff", "#e0a050", 1, 0], ["#8a5638", "#e3b58e", "#ffeedb", "#fff8ee", "#ffb27a", 0.25, 0],
    ["#3a0009", "#c50f26", "#ff5a4c", "#ffe2d6", "#ff8a5a", 0.62, 0], ["#01221a", "#0b7a58", "#4fd8a4", "#e6fff2", "#ffd48a", 0.62, 0],
    ["#8e7a62", "#eadfca", "#fffaf0", "#ffffff", "#ffd9a0", 0.3, 0], ["#77706a", "#d6d0c8", "#ffffff", "#ffffff", "#ffe6c0", 0.1, 0],
    ["#55504a", "#c8c2ba", "#ffffff", "#ffffff", "#ffe6c0", 0.8, 0], ["#04130f", "#154034", "#3f8a6c", "#eafff4", "#e8b45a", 0.9, 0],
    ["#04200f", "#1f6a35", "#86c95e", "#f2ffd8", "#ffc27a", 0.35, 0], ["#ffdf9a", "#fff0c4", "#fffdf2", "#ffffff", "#ffffff", 0.2, 0],
    ["#8a6a3a", "#efd9a6", "#ffffff", "#ffffff", "#fff0c8", 1, 1], ["#2c1206", "#8a4a20", "#d99a5a", "#ffe6c0", "#ffb060", 0.4, 0],
    ["#08080c", "#1c1c24", "#454552", "#9a98a8", "#c89048", 0.12, 0], ["#050a1e", "#142a5c", "#4a74c0", "#eaf2ff", "#ffce8a", 0.5, 0],
  ];
  function kugelnMalen() {
    const q = blattNeu(512), s = 128;
    KUGELN.forEach(([d, m, h, gl2, r, hart, metall], i) => {
      const x = (i % 4) * s, y = Math.floor(i / 4) * s;
      q.save(); q.beginPath(); q.rect(x, y, s, s); q.clip();
      let v = q.createRadialGradient(x + s * 0.4, y + s * 0.3, s * 0.03, x + s * 0.5, y + s * 0.5, s * 0.52);
      v.addColorStop(0, h); v.addColorStop(0.42, m); v.addColorStop(1, d);
      q.fillStyle = v; q.fillRect(x, y, s, s);
      if (metall) {
        // Metall spiegelt den Saal: oben hell, ein harter dunkler Streif, unten der Boden.
        v = q.createLinearGradient(0, y, 0, y + s);
        v.addColorStop(0, m); v.addColorStop(0.2, h); v.addColorStop(0.4, gl2); v.addColorStop(0.5, m); v.addColorStop(0.56, d); v.addColorStop(0.72, m); v.addColorStop(0.86, h); v.addColorStop(1, d);
        q.globalAlpha = 0.78; q.fillStyle = v; q.fillRect(x, y, s, s); q.globalAlpha = 1;
      }
      // Gegenlicht unten rechts.
      v = q.createRadialGradient(x + s * 0.44, y + s * 0.42, s * 0.36, x + s * 0.44, y + s * 0.42, s * 0.54);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(0.8, r); v.addColorStop(1, r);
      q.globalAlpha = metall ? 0.35 : 0.55; q.globalCompositeOperation = "lighter"; q.fillStyle = v; q.beginPath(); q.moveTo(x + s, y + s * 0.3); q.lineTo(x + s, y + s); q.lineTo(x + s * 0.3, y + s); q.closePath(); q.fill(); q.globalCompositeOperation = "source-over";
      // Der Glanz: ein Fenster und ein Lämpchen.
      q.globalAlpha = 0.25 + 0.75 * hart; v = q.createRadialGradient(x + s * 0.36, y + s * 0.25, 0, x + s * 0.36, y + s * 0.25, s * (0.26 - 0.13 * hart));
      v.addColorStop(0, gl2); v.addColorStop(0.45, gl2); v.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = v; q.fillRect(x, y, s, s);
      if (hart > 0.7) { q.globalAlpha = 0.85; q.fillStyle = gl2; q.beginPath(); q.ellipse(x + s * 0.68, y + s * 0.34, s * 0.028, s * 0.075, 0.5, 0, TAU); q.fill(); }
      q.restore(); q.globalAlpha = 1;
    });
    return q.canvas;
  }

  const GOLDV = (q, x0, y0, x1, y1) => { const v = q.createLinearGradient(x0, y0, x1, y1); v.addColorStop(0, "#8a5a18"); v.addColorStop(0.25, "#f6cf74"); v.addColorStop(0.5, "#fff3c0"); v.addColorStop(0.72, "#d9a03c"); v.addColorStop(1, "#7a4c12"); return v; };
  const SILBERV = (q, x0, y0, x1, y1) => { const v = q.createLinearGradient(x0, y0, x1, y1); v.addColorStop(0, "#5a666c"); v.addColorStop(0.3, "#dfeaee"); v.addColorStop(0.5, "#ffffff"); v.addColorStop(0.75, "#9fb0b6"); v.addColorStop(1, "#48545a"); return v; };
  // Ein Strahlenfächer von w0 bis w1.
  function strahlen(q, x, y, r0, r1, n, w0, w1, breit = 0.5) {
    for (let i = 0; i < n; i += 1) { const a = w0 + ((w1 - w0) * (i + 0.5 - breit / 2)) / n, b = w0 + ((w1 - w0) * (i + 0.5 + breit / 2)) / n, r = i % 2 ? r1 * 0.88 : r1; q.beginPath(); q.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); q.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); q.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); q.lineTo(x + Math.cos(b) * r0, y + Math.sin(b) * r0); q.fill(); }
  }
  // Fächerschuppen über die ganze Fläche.
  function schuppen(q, b, h, r, fuell, linie, dick) {
    for (let z = Math.ceil(h / (r * 0.5)) + 2; z >= -1; z -= 1) for (let i = -1; i <= b / (2 * r) + 1; i += 1) {
      const x = i * 2 * r + (z & 1 ? r : 0), y = z * r * 0.5;
      q.beginPath(); q.arc(x, y, r, 0, TAU); q.fillStyle = fuell[(z + 40) % fuell.length]; q.fill();
      q.strokeStyle = linie; q.lineWidth = dick; for (const k of [0.98, 0.72, 0.46]) { q.beginPath(); q.arc(x, y, r * k, Math.PI, TAU); q.stroke(); }
      q.lineWidth = dick * 0.6; for (let j = 1; j < 8; j += 1) { const w = Math.PI + (j / 8) * Math.PI; q.beginPath(); q.moveTo(x + Math.cos(w) * r * 0.46, y + Math.sin(w) * r * 0.46); q.lineTo(x + Math.cos(w) * r * 0.98, y + Math.sin(w) * r * 0.98); q.stroke(); }
    }
  }
  function leuchten(q, x, y, r, c, a = 1) { const v = q.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, c); v.addColorStop(1, "rgba(0,0,0,0)"); q.save(); q.globalAlpha = a; q.globalCompositeOperation = "lighter"; q.fillStyle = v; q.fillRect(x - r, y - r, 2 * r, 2 * r); q.restore(); }

  // Die Wände: 6 m lang, 7,5 m hoch.
  function wandMalen(i) {
    const S = 1024, q = blattNeu(S), rahmen = (x, y, b, h, l, f) => { q.strokeStyle = f; q.lineWidth = l; q.strokeRect(x, y, b, h); };
    let v;
    if (i === 0) {
      // Foyer: schwarzer Lack, Marmor in Smaragd, eine Sonne aus Gold.
      v = q.createLinearGradient(0, 0, 0, S); v.addColorStop(0, "#1a0f0a"); v.addColorStop(0.5, "#2b1710"); v.addColorStop(1, "#120a08"); q.fillStyle = v; q.fillRect(0, 0, S, S);
      v = q.createLinearGradient(200, 150, 820, 800); v.addColorStop(0, "#0a5a44"); v.addColorStop(0.5, "#0f7a5a"); v.addColorStop(1, "#053327"); q.fillStyle = v; q.fillRect(190, 170, 644, 610);
      q.strokeStyle = "rgba(160,240,200,0.13)"; q.lineWidth = 3; for (let n = 0; n < 26; n += 1) { let x = 190 + Math.random() * 640, y = 170 + Math.random() * 600; q.beginPath(); q.moveTo(x, y); for (let j = 0; j < 5; j += 1) { x += streu(60); y += 20 + Math.random() * 50; q.lineTo(clamp(x, 192, 832), clamp(y, 172, 778)); } q.stroke(); }
      q.fillStyle = GOLDV(q, 190, 300, 830, 780); strahlen(q, 512, 780, 120, 560, 21, Math.PI, TAU, 0.42);
      q.save(); q.beginPath(); q.rect(0, 780, S, 300); q.clip(); q.restore();
      leuchten(q, 512, 770, 330, "#ffcf70", 0.8); q.fillStyle = "#fff1c0"; q.beginPath(); q.arc(512, 780, 96, Math.PI, TAU); q.fill();
      for (let k = 0; k < 4; k += 1) rahmen(150 - k * 18 + 40, 130 - k * 16 + 40, 644 + k * 36, 610 + k * 32 + 0, k === 1 ? 10 : 4, GOLDV(q, 100, 100, 900, 900));
      q.fillStyle = "#140b08"; q.fillRect(0, 806, S, 218); q.fillStyle = GOLDV(q, 0, 800, 0, 830); q.fillRect(0, 806, S, 12); q.fillRect(0, 1000, S, 10);
      q.fillStyle = GOLDV(q, 0, 830, 300, 1000); for (let x = 16; x < S; x += 32) q.fillRect(x, 834, 7, 150);
      q.fillStyle = GOLDV(q, 0, 20, 0, 110); for (let x = 0; x < S; x += 64) { q.beginPath(); q.moveTo(x, 100); q.lineTo(x + 32, 34); q.lineTo(x + 64, 100); q.lineTo(x + 52, 100); q.lineTo(x + 32, 58); q.lineTo(x + 12, 100); q.fill(); }
      for (const x of [70, 954]) { q.fillStyle = GOLDV(q, x - 60, 400, x + 60, 600); strahlen(q, x, 560, 14, 118, 9, Math.PI * 1.12, Math.PI * 1.88, 0.72); leuchten(q, x, 470, 210, "#ffb64a", 0.95); leuchten(q, x, 520, 80, "#fff3c8", 1); }
    } else if (i === 1) {
      // Spiegelsaal: Spiegel in Bögen, darin hundert Lichter.
      v = q.createLinearGradient(0, 0, 0, S); v.addColorStop(0, "#04352a"); v.addColorStop(1, "#02201a"); q.fillStyle = v; q.fillRect(0, 0, S, S);
      for (const x0 of [40, 552]) {
        q.save(); q.beginPath(); q.moveTo(x0 + 20, 860); q.lineTo(x0 + 20, 330); q.lineTo(x0 + 70, 330); q.lineTo(x0 + 70, 240); q.lineTo(x0 + 130, 240); q.lineTo(x0 + 130, 160); q.lineTo(x0 + 302, 160); q.lineTo(x0 + 302, 240); q.lineTo(x0 + 362, 240); q.lineTo(x0 + 362, 330); q.lineTo(x0 + 412, 330); q.lineTo(x0 + 412, 860); q.closePath();
        v = q.createLinearGradient(x0, 160, x0 + 420, 860); v.addColorStop(0, "#bfe6da"); v.addColorStop(0.35, "#3d8f7c"); v.addColorStop(0.7, "#c9a45a"); v.addColorStop(1, "#5a3a1c"); q.fillStyle = v; q.fill(); q.clip();
        for (let n = 0; n < 34; n += 1) leuchten(q, x0 + Math.random() * 420, 200 + Math.random() * 560, 14 + Math.random() * 52, ["#ffdf9a", "#ffffff", "#ffb766", "#bfffe6"][n % 4], 0.55);
        q.fillStyle = "rgba(255,255,255,0.13)"; q.beginPath(); q.moveTo(x0 + 60, 860); q.lineTo(x0 + 250, 160); q.lineTo(x0 + 320, 160); q.lineTo(x0 + 130, 860); q.fill();
        q.restore(); q.strokeStyle = SILBERV(q, x0, 160, x0 + 420, 860); q.lineWidth = 15; q.stroke(); q.strokeStyle = GOLDV(q, x0, 160, x0 + 420, 860); q.lineWidth = 4; q.stroke();
      }
      q.fillStyle = SILBERV(q, 0, 880, 0, 900); q.fillRect(0, 884, S, 12); q.fillRect(0, 1004, S, 10); q.fillStyle = GOLDV(q, 0, 900, S, 1000); for (let x = 0; x < S; x += 128) strahlen(q, x + 64, 1000, 12, 98, 9, Math.PI, TAU, 0.4);
      q.fillStyle = SILBERV(q, 0, 20, 0, 130); for (let x = 0; x < S; x += 128) { for (let k = 0; k < 4; k += 1) q.fillRect(x + 10 + k * 14, 26 + k * 24, 108 - k * 28, 10); }
      for (const x of [512, 0, 1024]) { leuchten(q, x, 480, 190, "#d8fff0", 0.9); q.fillStyle = "#f4fffa"; q.fillRect(x - 13, 380, 26, 190); q.fillStyle = GOLDV(q, x - 30, 0, x + 30, 0); q.fillRect(x - 26, 566, 52, 18); q.fillRect(x - 26, 366, 52, 18); }
    } else if (i === 2) {
      // Wintergarten: hohe Fenster, dahinter Abendrot und Palmen.
      v = q.createLinearGradient(0, 0, 0, S); v.addColorStop(0, "#241a4e"); v.addColorStop(0.35, "#7a3a78"); v.addColorStop(0.6, "#e8794e"); v.addColorStop(0.76, "#ffd07a"); v.addColorStop(0.8, "#3a6a4a"); v.addColorStop(1, "#0f2c1e"); q.fillStyle = v; q.fillRect(0, 0, S, S);
      leuchten(q, 520, 700, 420, "#ffcf7a", 0.75); q.fillStyle = "#fff1c4"; q.beginPath(); q.arc(520, 720, 74, 0, TAU); q.fill();
      for (const [x, h, k] of [[130, 420, 1], [330, 300, 0.8], [760, 380, 0.95], [930, 280, 0.75]]) { q.strokeStyle = "#1a1436"; q.lineWidth = 16 * k; q.beginPath(); q.moveTo(x, 860); q.quadraticCurveTo(x + 26, 860 - h / 2, x + 10, 860 - h); q.stroke(); for (let j = 0; j < 9; j += 1) { const w = Math.PI + (j / 8) * Math.PI, l = 150 * k; q.lineWidth = 15 * k; q.beginPath(); q.moveTo(x + 10, 860 - h); q.quadraticCurveTo(x + 10 + Math.cos(w) * l * 0.6, 860 - h + Math.sin(w) * l * 0.8, x + 10 + Math.cos(w) * l, 860 - h + Math.sin(w) * l * 0.45 + 60 * k); q.stroke(); } }
      q.fillStyle = "#0d2a1c"; for (let n = 0; n < 60; n += 1) { q.beginPath(); q.ellipse(Math.random() * S, 850 + Math.random() * 150, 40 + Math.random() * 50, 16, streu(1), 0, TAU); q.fill(); }
      q.fillStyle = "#0e4a34"; for (const x of [0, 341, 682, 1008]) q.fillRect(x, 0, 18, S); for (const y of [0, 250, 500, 808]) q.fillRect(0, y, S, 14); q.fillStyle = "#e0b04a"; for (const x of [6, 347, 688, 1014]) q.fillRect(x, 0, 5, S);
      q.strokeStyle = "#0e4a34"; q.lineWidth = 10; for (const x of [9, 350, 691]) { q.beginPath(); q.arc(x + 170, 250, 165, Math.PI, TAU); q.stroke(); for (let j = 1; j < 6; j += 1) { const w = Math.PI + (j / 6) * Math.PI; q.beginPath(); q.moveTo(x + 170 + Math.cos(w) * 50, 250 + Math.sin(w) * 50); q.lineTo(x + 170 + Math.cos(w) * 165, 250 + Math.sin(w) * 165); q.stroke(); } }
      q.fillStyle = "#0a3626"; q.fillRect(0, 940, S, 84); q.fillStyle = GOLDV(q, 0, 936, 0, 954); q.fillRect(0, 938, S, 9);
    }
    return q.canvas;
  }
  // Die Böden: 10,4 m breit, 10,4 m lang (vier Bahnen zusammen ein Muster).
  function bodenMalen(i) {
    const S = 1024, q = blattNeu(S); let v;
    if (i === 0) {
      schuppen(q, S, S, 64, ["#2a1711", "#45271a", "#331c14"], "#e8b45a", 4.6);
      q.fillStyle = "#e9dcc0"; q.fillRect(150, 0, 34, S); q.fillRect(840, 0, 34, S); q.fillStyle = GOLDV(q, 0, 0, S, 0); for (const x of [138, 190, 828, 880]) q.fillRect(x, 0, 7, S);
      q.fillStyle = "#0f6b4e"; for (let y = 0; y < S; y += 64) for (const x of [167, 857]) { q.beginPath(); q.moveTo(x, y + 10); q.lineTo(x + 13, y + 32); q.lineTo(x, y + 54); q.lineTo(x - 13, y + 32); q.fill(); }
    } else if (i === 1) {
      for (let y = -1; y < 17; y += 1) for (let x = -1; x < 17; x += 1) for (let k = 0; k < 4; k += 1) { q.save(); q.translate(x * 64 + 32, y * 64 + 32); q.rotate((x + y) & 1 ? Math.PI / 2 : 0); q.fillStyle = ["#a9662c", "#8e5120", "#bd7836", "#9b5a26"][(k * 7 + x * 3 + y * 5 + 40) % 4]; q.fillRect(-32, -32 + k * 16, 64, 15); q.restore(); }
      q.fillStyle = "#083c2e"; q.fillRect(120, 0, 60, S); q.fillRect(844, 0, 60, S); q.fillStyle = GOLDV(q, 0, 0, S, 0); for (const x of [112, 182, 836, 906]) q.fillRect(x, 0, 6, S);
      q.fillStyle = "#1a0f0a"; q.beginPath(); q.arc(512, 512, 236, 0, TAU); q.fill(); q.fillStyle = "#f0dfb8"; strahlen(q, 512, 512, 40, 224, 32, 0, TAU, 0.5); q.fillStyle = "#0c6a4e"; strahlen(q, 512, 512, 40, 150, 16, 0.1, TAU + 0.1, 0.42); q.strokeStyle = GOLDV(q, 280, 280, 740, 740); q.lineWidth = 10; for (const r of [236, 40]) { q.beginPath(); q.arc(512, 512, r, 0, TAU); q.stroke(); }
    } else if (i === 2) {
      q.fillStyle = "#e6dcc2"; q.fillRect(0, 0, S, S);
      for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) { const X = x * 128 + 64, Y = y * 128 + 64; q.fillStyle = (x + y) & 1 ? "#0e5a44" : "#d9cba8"; q.beginPath(); for (let k = 0; k < 8; k += 1) { const w = (k + 0.5) * (TAU / 8); q.lineTo(X + Math.cos(w) * 62, Y + Math.sin(w) * 62); } q.fill(); q.fillStyle = (x + y) & 1 ? "#e8c06a" : "#a8482f"; strahlen(q, X, Y, 6, 44, 8, 0, TAU, 0.5); q.fillStyle = "#16241c"; q.beginPath(); q.moveTo(X + 64, Y + 46); q.lineTo(X + 82, Y + 64); q.lineTo(X + 64, Y + 82); q.lineTo(X + 46, Y + 64); q.fill(); }
    } else {
      // Teakplanken, darin ein goldener Stern.
      for (let x = 0; x < 32; x += 1) { let y = -Math.random() * 300; while (y < S) { const l = 300 + Math.random() * 300; q.fillStyle = ["#8a5a34", "#7a4c2a", "#96653c", "#6f4526"][Math.floor(Math.random() * 4)]; q.fillRect(x * 32, y, 30, l - 3); y += l; } }
      q.fillStyle = "#241208"; for (let x = 0; x < 32; x += 1) q.fillRect(x * 32 + 30, 0, 2.5, S); q.strokeStyle = "rgba(40,18,6,0.35)"; q.lineWidth = 1.4; for (let n = 0; n < 160; n += 1) { const x = Math.random() * S, y = Math.random() * S; q.beginPath(); q.moveTo(x, y); q.lineTo(x + streu(4), y + 70); q.stroke(); }
      q.fillStyle = "#10204a"; q.beginPath(); q.arc(512, 512, 190, 0, TAU); q.fill(); q.fillStyle = GOLDV(q, 330, 330, 700, 700); strahlen(q, 512, 512, 0, 178, 16, 0, TAU, 0.45); q.strokeStyle = GOLDV(q, 300, 300, 720, 720); q.lineWidth = 9; for (const r of [190, 150]) { q.beginPath(); q.arc(512, 512, r, 0, TAU); q.stroke(); }
      q.fillStyle = "#f0e6d2"; q.fillRect(128, 0, 10, S); q.fillRect(886, 0, 10, S);
    }
    v = q.createLinearGradient(0, 0, S, 0); v.addColorStop(0, "rgba(0,0,0,0.55)"); v.addColorStop(0.2, "rgba(0,0,0,0)"); v.addColorStop(0.8, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.55)"); q.fillStyle = v; q.fillRect(0, 0, S, S);
    return q.canvas;
  }
  function deckeMalen(i) {
    const S = 512, q = blattNeu(S);
    if (i === 0) { q.fillStyle = "#1c110c"; q.fillRect(0, 0, S, S); for (let k = 0; k < 6; k += 1) { q.strokeStyle = GOLDV(q, 0, 0, S, S); q.lineWidth = k % 2 ? 3 : 8; q.strokeRect(18 + k * 24, 18 + k * 24, S - 36 - k * 48, S - 36 - k * 48); } q.fillStyle = GOLDV(q, 100, 100, 400, 400); strahlen(q, 256, 256, 26, 108, 24, 0, TAU, 0.45); leuchten(q, 256, 256, 200, "#ffc060", 0.8); } else if (i === 1) { q.fillStyle = "#04261e"; q.fillRect(0, 0, S, S); q.fillStyle = SILBERV(q, 0, 0, S, S); strahlen(q, 256, 256, 60, 350, 36, 0, TAU, 0.16); q.fillStyle = GOLDV(q, 100, 100, 400, 400); strahlen(q, 256, 256, 60, 180, 18, 0, TAU, 0.3); leuchten(q, 256, 256, 210, "#d8fff0", 0.7); } else {
      const v = q.createLinearGradient(0, 0, S, S); v.addColorStop(0, "#1a1a52"); v.addColorStop(0.5, "#43306e"); v.addColorStop(1, "#1a2050"); q.fillStyle = v; q.fillRect(0, 0, S, S); for (let n = 0; n < 70; n += 1) { q.fillStyle = `rgba(255,250,230,${0.3 + Math.random() * 0.6})`; const s = 1 + Math.random() * 2; q.fillRect(Math.random() * S, Math.random() * S, s, s); }
      q.fillStyle = "#0f5a3e"; for (let k = 0; k < 4; k += 1) { q.fillRect(k * 128, 0, 10, S); q.fillRect(0, k * 128, S, 10); } q.fillStyle = "#d8a840"; for (let k = 0; k < 4; k += 1) q.fillRect(k * 128 + 3, 0, 3, S);
    }
    return q.canvas;
  }
  // Der Himmel über dem Deck: Sterne, Mond, das Meer mit seiner Glitzerstrasse.
  function himmelMalen() {
    const q = blattNeu(2048, 1024), S = 1024; q.scale(2, 2); let v = q.createLinearGradient(0, 0, 0, 330); v.addColorStop(0, "#050a26"); v.addColorStop(0.55, "#12245c"); v.addColorStop(0.86, "#3a4a8c"); v.addColorStop(1, "#b08aa0"); q.fillStyle = v; q.fillRect(0, 0, S, 331);
    for (let n = 0; n < 900; n += 1) { const y = Math.random() ** 1.1 * 312, s = Math.random() < 0.06 ? 1.9 : 0.6 + Math.random() * 0.9; q.fillStyle = `rgba(255,${240 + Math.random() * 15 | 0},${215 + Math.random() * 40 | 0},${(0.35 + Math.random() * 0.65) * (1 - y / 380)})`; q.beginPath(); q.arc(Math.random() * S, y, s * 0.7, 0, TAU); q.fill(); }
    q.save(); q.translate(300, 120); q.rotate(-0.5); for (let n = 0; n < 26; n += 1) leuchten(q, streu(420), streu(34), 40 + Math.random() * 60, "#5a6ab8", 0.16); q.restore();
    leuchten(q, 610, 222, 120, "#ffe9b8", 0.6); q.fillStyle = "#fff6da"; q.beginPath(); q.arc(610, 222, 24, 0, TAU); q.fill(); q.fillStyle = "rgba(214,190,140,0.5)"; for (const [x, y, r] of [[602, 217, 5], [617, 230, 4], [614, 212, 3]]) { q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); }
    v = q.createLinearGradient(0, 330, 0, 512); v.addColorStop(0, "#5a5a88"); v.addColorStop(0.12, "#1c2c5e"); v.addColorStop(1, "#060c24"); q.fillStyle = v; q.fillRect(0, 330, S, 182);
    for (let n = 0; n < 420; n += 1) { const u = Math.random() ** 1.6, y = 332 + u * 178, b = 14 + u * 90; q.fillStyle = `rgba(255,232,180,${0.75 * (1 - u) + 0.12})`; q.fillRect(610 + streu(b * 0.6) - 5, y, 4 + u * 16, 0.7 + u * 1.5); }
    for (let n = 0; n < 260; n += 1) { const u = Math.random(), y = 334 + u * 176; q.fillStyle = "rgba(130,160,230,0.22)"; q.fillRect(Math.random() * S, y, 10 + u * 50, 1 + u * 1.6); }
    return q.canvas;
  }
  // Das Ende des Saals: eine Lichtsonne über einer Treppe.
  function endeMalen() {
    const S = 512, q = blattNeu(S); const v = q.createRadialGradient(256, 300, 10, 256, 300, 330); v.addColorStop(0, "#fff6d8"); v.addColorStop(0.25, "#ffd98a"); v.addColorStop(0.6, "#b06a24"); v.addColorStop(1, "#1a0d08"); q.fillStyle = v; q.fillRect(0, 0, S, S);
    q.fillStyle = "rgba(255,240,190,0.75)"; strahlen(q, 256, 330, 60, 330, 25, Math.PI, TAU, 0.4); q.fillStyle = "#2a140a"; for (let k = 0; k < 7; k += 1) { q.globalAlpha = 0.35 + k * 0.09; q.fillRect(70 - k * 10, 340 + k * 25, 372 + k * 20, 9); } return q.canvas;
  }
  function buehneMalen() {
    const S = 1024, q = blattNeu(S), m = 512; q.beginPath(); q.arc(m, m, 510, 0, TAU); q.clip(); q.fillStyle = "#20100c"; q.fillRect(0, 0, S, S);
    q.fillStyle = "#e8c98a"; strahlen(q, m, m, 50, 560, 48, 0, TAU, 0.42); q.fillStyle = "#0d6a4e"; strahlen(q, m, m, 50, 300, 24, 0.06, TAU + 0.06, 0.42);
    for (const [r, l] of [[506, 14], [420, 8], [300, 10], [180, 8], [60, 12]]) { q.strokeStyle = GOLDV(q, 0, 0, S, S); q.lineWidth = l; q.beginPath(); q.arc(m, m, r, 0, TAU); q.stroke(); } for (let j = 0; j < 60; j += 1) { const w = (j / 60) * TAU; leuchten(q, m + Math.cos(w) * 484, m + Math.sin(w) * 484, 24, "#fff0b0", 1); q.fillStyle = "#fffbe6"; q.beginPath(); q.arc(m + Math.cos(w) * 484, m + Math.sin(w) * 484, 6, 0, TAU); q.fill(); } return q.canvas;
  }
  function tablettMalen() {
    // Getriebenes Silber: Strahlen, Schuppen am Rand, in der Mitte ein Stern aus Gold.
    const S = 512, q = blattNeu(S), m = 256; const v = q.createRadialGradient(200, 170, 10, m, m, 262); v.addColorStop(0, "#f4f7f8"); v.addColorStop(0.5, "#aeb8be"); v.addColorStop(1, "#6d7880"); q.fillStyle = v; q.fillRect(0, 0, S, S);
    q.fillStyle = "rgba(60,72,82,0.4)"; strahlen(q, m, m, 60, 212, 40, 0, TAU, 0.42); q.fillStyle = "rgba(255,255,255,0.4)"; strahlen(q, m, m, 60, 212, 40, 0.04, TAU + 0.04, 0.14);
    for (const [r, l, c] of [[250, 6, "#5c676f"], [244, 3, "#ffffff"], [214, 4, "#58636b"], [210, 2, "#ffffff"], [60, 4, "#58636b"]]) { q.strokeStyle = c; q.lineWidth = l; q.beginPath(); q.arc(m, m, r, 0, TAU); q.stroke(); }
    for (let j = 0; j < 36; j += 1) { const w = (j / 36) * TAU; q.save(); q.translate(m + Math.cos(w) * 229, m + Math.sin(w) * 229); q.rotate(w + Math.PI / 2); q.strokeStyle = "rgba(50,60,70,0.75)"; q.lineWidth = 2.5; for (const r of [17, 11, 5]) { q.beginPath(); q.arc(0, 12, r, Math.PI, TAU); q.stroke(); } q.restore(); }
    q.fillStyle = GOLDV(q, 200, 200, 310, 310); strahlen(q, m, m, 0, 56, 16, 0, TAU, 0.6); return q.canvas;
  }
  // Das Blatt mit allem, was flach im Raum schwebt: Schein, Sterne, Schatten,
  // Ziffern, Konfetti, Scherben. Lage in Feldern zu 128 Punkten [x, y, b, h].
  const F = { glut: [0, 0, 2, 2], stern: [2, 0, 1, 1], schatten: [3, 0, 1, 1], glas: [2, 1, 1, 1], ring: [3, 1, 1, 1], faecher: [4, 0, 2, 2], kaustik: [6, 0, 2, 2], konfetti: [3, 3, 0.5, 0.5], scherbe: [4, 3, 1, 1], tropfen: [5, 3, 1, 1], pfeil: [6, 3, 1, 1], perle: [7, 3, 1, 1], strahl: [0, 4, 1, 4], plus: [2, 3, 1, 1], spur: [1, 4, 2, 1], rauch: [4, 4, 2, 2] };
  for (let i = 0; i < 10; i += 1) F[i] = [i % 8, 2 + Math.floor(i / 8), 1, 1];
  function funkenMalen() {
    const q = blattNeu(1024), z = 128, wo = (n) => [F[n][0] * z, F[n][1] * z, F[n][2] * z, F[n][3] * z];
    const rund = (n, stufen) => { const [x, y, b, h] = wo(n), v = q.createRadialGradient(x + b / 2, y + h / 2, 0, x + b / 2, y + h / 2, b * 0.49); stufen.forEach(([u, c]) => v.addColorStop(u, c)); q.fillStyle = v; q.fillRect(x, y, b, h); };
    rund("glut", [[0, "rgba(255,255,255,1)"], [0.12, "rgba(255,255,255,0.62)"], [0.4, "rgba(255,255,255,0.17)"], [1, "rgba(255,255,255,0)"]]);
    rund("schatten", [[0, "rgba(0,0,0,0.85)"], [0.45, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]]); rund("rauch", [[0, "rgba(255,255,255,0.6)"], [0.5, "rgba(255,255,255,0.25)"], [1, "rgba(255,255,255,0)"]]);
    { const [x, y] = wo("stern"); q.save(); q.translate(x + 64, y + 64); for (const [r, l] of [[60, 5], [34, 4]]) { for (let k = 0; k < 4; k += 1) { q.rotate(Math.PI / 2); const v = q.createLinearGradient(0, 0, r, 0); v.addColorStop(0, "#fff"); v.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = v; q.beginPath(); q.moveTo(0, -l); q.lineTo(r, 0); q.lineTo(0, l); q.fill(); } q.rotate(Math.PI / 4); } q.restore(); q.globalAlpha = 0.9; leuchten(q, x + 64, y + 64, 26, "#ffffff", 1); q.globalAlpha = 1; }
    { const [x, y] = wo("ring"); q.strokeStyle = "#fff"; q.lineWidth = 7; q.beginPath(); q.arc(x + 64, y + 64, 54, 0, TAU); q.stroke(); }
    // Wo man für einen Gast durchmuss: ein Fächerring am Boden.
    { const [x, y] = wo("faecher"), v = q.createRadialGradient(x + 128, y + 128, 10, x + 128, y + 128, 126); v.addColorStop(0, "rgba(255,226,150,0.5)"); v.addColorStop(0.75, "rgba(255,210,120,0.2)"); v.addColorStop(1, "rgba(255,210,120,0)"); q.fillStyle = v; q.fillRect(x, y, 256, 256); q.fillStyle = "rgba(255,236,180,0.6)"; strahlen(q, x + 128, y + 128, 40, 108, 24, 0, TAU, 0.34); q.strokeStyle = "#fff0c0"; q.lineWidth = 6; q.beginPath(); q.arc(x + 128, y + 128, 119, 0, TAU); q.stroke(); q.lineWidth = 2; q.beginPath(); q.arc(x + 128, y + 128, 110, 0, TAU); q.stroke(); }
    // Der Regenbogen, den ein Kelch aufs Silber wirft.
    { const [x, y] = wo("kaustik"); q.save(); q.beginPath(); q.rect(x, y, 256, 256); q.clip(); q.globalCompositeOperation = "lighter"; [["rgba(255,70,50,0.34)", 0], ["rgba(255,190,40,0.36)", 6], ["rgba(90,255,140,0.3)", 12], ["rgba(70,150,255,0.34)", 18], ["rgba(190,90,255,0.24)", 24]].forEach(([c, d]) => { q.strokeStyle = c; q.lineWidth = 9; q.beginPath(); q.ellipse(x + 118, y + 120, 66 + d, 50 + d, 0.6, -0.9, 1.5); q.stroke(); }); q.strokeStyle = "rgba(255,240,200,0.55)"; q.lineWidth = 5; q.beginPath(); q.ellipse(x + 118, y + 122, 60, 45, 0.6, -0.7, 1.3); q.stroke(); leuchten(q, x + 120, y + 124, 70, "#ffdc8a", 0.5); q.restore(); }
    // Ein Glas, wie es durch die Luft geht.
    { const [x, y] = wo("glas"); q.save(); q.translate(x + 64, y + 10); q.fillStyle = "rgba(255,250,235,0.28)"; q.strokeStyle = "#fffaf0"; q.lineWidth = 4; q.beginPath(); q.moveTo(-46, 6); q.quadraticCurveTo(-42, 50, 0, 54); q.quadraticCurveTo(42, 50, 46, 6); q.closePath(); q.fill(); q.fillStyle = "#ffd05a"; q.beginPath(); q.moveTo(-43, 20); q.quadraticCurveTo(-36, 49, 0, 51); q.quadraticCurveTo(36, 49, 43, 20); q.fill(); q.fillStyle = "#fff0b0"; q.beginPath(); q.ellipse(0, 20, 43, 7, 0, 0, TAU); q.fill(); q.beginPath(); q.ellipse(0, 6, 46, 7, 0, 0, TAU); q.stroke(); q.beginPath(); q.moveTo(0, 54); q.lineTo(0, 98); q.moveTo(-24, 101); q.lineTo(24, 101); q.stroke(); q.restore(); }
    { const [x, y] = wo("konfetti"); q.fillStyle = "#fff"; q.fillRect(x + 6, y + 12, 52, 40); }
    { const [x, y] = wo("scherbe"); const v = q.createLinearGradient(x, y, x + 128, y + 128); v.addColorStop(0, "#ffffff"); v.addColorStop(0.5, "rgba(210,240,255,0.5)"); v.addColorStop(1, "#ffffff"); q.fillStyle = v; q.beginPath(); q.moveTo(x + 20, y + 16); q.lineTo(x + 108, y + 48); q.lineTo(x + 54, y + 112); q.fill(); }
    rund("tropfen", [[0, "#fffbe0"], [0.45, "#ffd766"], [0.8, "rgba(240,170,40,0.85)"], [1, "rgba(240,170,40,0)"]]);
    { const [x, y] = wo("pfeil"); q.strokeStyle = "#fff"; q.lineWidth = 16; q.lineJoin = "miter"; q.beginPath(); q.moveTo(x + 20, y + 84); q.lineTo(x + 64, y + 40); q.lineTo(x + 108, y + 84); q.stroke(); }
    { const [x, y] = wo("perle"); q.strokeStyle = "rgba(255,255,255,0.9)"; q.lineWidth = 9; q.beginPath(); q.arc(x + 64, y + 64, 44, 0, TAU); q.stroke(); q.fillStyle = "#fff"; q.beginPath(); q.arc(x + 48, y + 46, 12, 0, TAU); q.fill(); }
    { const [x, y] = wo("strahl"); const v = q.createLinearGradient(x, 0, x + 128, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.5, "rgba(255,255,255,0.5)"); v.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = v; for (let j = 0; j < 128; j += 1) { q.globalAlpha = (1 - j / 128) ** 1.4; q.fillRect(x, y + j * 4, 128, 4); } q.globalAlpha = 1; }
    { const [x, y] = wo("spur"); const v = q.createLinearGradient(x, 0, x + 256, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(1, "#fff"); q.fillStyle = v; q.beginPath(); q.moveTo(x, y + 64); q.lineTo(x + 250, y + 44); q.lineTo(x + 250, y + 84); q.fill(); }
    // Ziffern wie auf einem Theaterplakat.
    q.textAlign = "center"; q.textBaseline = "middle"; q.font = "900 104px 'Futura', 'Avenir Next', 'Century Gothic', 'Trebuchet MS', system-ui, sans-serif";
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, "plus"]) { const [x, y] = wo(n), t = n === "plus" ? "+" : String(n); q.lineJoin = "round"; q.strokeStyle = "#2a0f06"; q.lineWidth = 20; q.strokeText(t, x + 64, y + 68); q.fillStyle = "#ffffff"; q.fillText(t, x + 64, y + 68); }
    return q.canvas;
  }

  // ---------------------------------------------------------------------------
  // Die Schattierer
  // ---------------------------------------------------------------------------
  const KOPF_VS = "#version 300 es\nprecision highp float;", KOPF_FS = "#version 300 es\nprecision mediump float;";
  const SCHATTIERER = {
    // Körper: Farbe aus der gemalten Kugel, dazu Saum und Winken.
    koerper: [`${KOPF_VS}
      layout(location=0) in vec3 a_ort; layout(location=1) in vec3 a_nor; layout(location=2) in vec4 a_farbe; layout(location=3) in vec4 a_art;
      uniform mat4 u_vp; uniform mat4 u_m; uniform vec4 u_weh; uniform vec4 u_nebel; uniform float u_zeit;
      out vec3 v_n; out vec4 v_farbe; out vec2 v_zelle; out float v_nebel; out vec3 v_perl;
      void main() {
        vec3 p = a_ort; float w = a_art.y / 255.0, h = a_art.z / 255.0;
        float tw = u_weh.z * w, c = cos(tw), s = sin(tw);
        p.xz = mat2(c, s, -s, c) * p.xz * (1.0 + u_weh.w * w);
        p.xz += u_weh.xy * w; p.y += u_weh.w * w * 0.12 + 0.02 * w * sin(u_zeit * 5.0 + a_ort.x * 9.0);
        p.x += h * 0.11 * sin(u_zeit * 8.0 + u_m[3].x * 3.0); p.y += h * 0.035 * cos(u_zeit * 16.0 + u_m[3].x * 3.0);
        vec4 o = u_m * vec4(p, 1.0);
        gl_Position = u_vp * o;
        v_n = mat3(u_m) * a_nor; v_farbe = a_farbe;
        v_zelle = vec2(mod(a_art.x, 4.0), floor(a_art.x * 0.25 + 0.001)) * 0.25;
        float d = gl_Position.w * u_nebel.w; v_nebel = 1.0 - exp(-d * d);
        v_perl = vec3(a_ort.y * 13.0, atan(a_ort.z, a_ort.x) * 2.865, a_art.w / 255.0 * clamp(1.6 - gl_Position.w * 0.12, 0.0, 1.0));
      }`, `${KOPF_FS}
      in vec3 v_n; in vec4 v_farbe; in vec2 v_zelle; in float v_nebel; in vec3 v_perl;
      uniform sampler2D u_bild; uniform highp vec4 u_nebel; uniform vec4 u_licht; uniform vec3 u_dazu;
      out vec4 o_farbe;
      void main() {
        vec3 n = normalize(v_n);
        vec3 c = texture(u_bild, v_zelle + (vec2(n.x, -n.y) * 0.455 + 0.5) * 0.25).rgb * v_farbe.rgb;
        float z = v_perl.x + abs(fract(v_perl.y) - 0.5) * 1.5;
        float perl = v_perl.z * smoothstep(0.80, 0.90, fract(z)) * step(0.35, fract(v_perl.y * 9.0));
        c = mix(c, vec3(1.0, 0.86, 0.5) * (0.55 + 0.6 * max(0.0, n.y + 0.5)), perl * 0.8);
        c = c * u_licht.rgb + v_farbe.rgb * v_farbe.a * u_licht.a + u_dazu;
        o_farbe = vec4(mix(c, u_nebel.rgb, v_nebel), 1.0);
      }`],
    // Flächen: Wände, Böden, Himmel – ein Viereck aus Ecke und zwei Kanten.
    flaeche: [`${KOPF_VS}
      layout(location=0) in vec2 a_e;
      uniform mat4 u_vp; uniform vec3 u_o; uniform vec3 u_b; uniform vec3 u_c; uniform vec4 u_uv; uniform vec4 u_nebel;
      out vec2 v_uv; out float v_w; out float v_z; out float v_x;
      void main() { vec3 p = u_o + u_b * a_e.x + u_c * a_e.y; gl_Position = u_vp * vec4(p, 1.0); v_uv = u_uv.xy + a_e * u_uv.zw; v_w = gl_Position.w; v_z = p.z; v_x = p.x; }`, `${KOPF_FS}
      in highp vec2 v_uv; in float v_w; in highp float v_z; in float v_x;
      uniform sampler2D u_bild; uniform highp vec4 u_nebel; uniform vec4 u_licht; uniform vec4 u_teich; uniform vec2 u_deck;
      out vec4 o_farbe;
      void main() {
        vec4 t = texture(u_bild, v_uv);
        float l = 0.5 + 0.5 * cos((v_z - u_teich.x) * u_teich.y);
        float x = v_x * 0.22;
        vec3 c = t.rgb * (u_licht.rgb + u_teich.z * l * l * max(0.0, 1.0 - x * x));
        float d = v_w * u_nebel.w; float f = 1.0 - exp(-d * d);
        float a = mix(u_deck.x, u_deck.y, clamp(v_w * 0.055, 0.0, 1.0)) * t.a;
        a = mix(a, max(a, 0.9), f * f);
        if (u_teich.w > 0.0) a *= clamp((u_teich.w - abs(v_x)) * 16.0, 0.0, 1.0);
        o_farbe = vec4(mix(c, u_nebel.rgb, f) * a, a);
      }`],
    // Glas: bricht das kleine Bild des Saals, glänzt am Rand und unter den Leuchtern.
    glas: [`${KOPF_VS}
      layout(location=0) in vec3 a_ort; layout(location=1) in vec3 a_nor;
      uniform mat4 u_vp; uniform mat4 u_m; out vec3 v_n; out vec3 v_p; out float v_h;
      void main() { vec4 o = u_m * vec4(a_ort, 1.0); gl_Position = u_vp * o; v_n = mat3(u_m) * a_nor; v_p = o.xyz; v_h = a_ort.y; }`, `${KOPF_FS}
      in vec3 v_n; in vec3 v_p; in float v_h;
      uniform sampler2D u_bild; uniform vec3 u_auge; uniform vec4 u_lampe; uniform vec4 u_lampe2; uniform float u_a;
      out vec4 o_farbe;
      void main() {
        vec3 n = normalize(v_n), v = normalize(u_auge - v_p);
        float s = dot(n, v); if (s < 0.0) { n = -n; s = -s; }
        float f = 1.0 - s, r = f * f * (0.35 + 0.65 * f), fuss = smoothstep(0.066, 0.052, v_h);
        vec3 saal = texture(u_bild, vec2(0.5) + vec2(-n.x, -n.y + 0.25) * vec2(0.44, 0.4)).rgb;
        float g1 = pow(max(0.0, dot(n, normalize(v + u_lampe.xyz))), 70.0) * u_lampe.w;
        float g2 = pow(max(0.0, dot(n, normalize(v + u_lampe2.xyz))), 40.0) * u_lampe2.w;
        vec3 glanz = vec3(1.0, 0.97, 0.88) * (g1 * 1.5 + g2 * 0.9);
        float rand = smoothstep(0.1045, 0.1072, v_h);
        float a = clamp(0.12 + 0.86 * r + 0.26 * fuss + 0.6 * rand, 0.0, 0.95) * u_a;
        vec3 c = saal * (0.7 + 0.9 * f) + vec3(1.0, 0.96, 0.86) * (r * 0.7 + rand * 0.55 + fuss * 0.16);
        o_farbe = vec4(c * a + glanz * u_a, a);
      }`],
    // Der Champagner: innen am Kelch bis zum schwappenden Pegel, darin Perlen.
    sekt: [`${KOPF_VS}
      layout(location=0) in vec3 a_ort; layout(location=1) in vec3 a_nor;
      uniform mat4 u_vp; uniform mat4 u_m; uniform vec4 u_pegel; out vec3 v_n; out vec3 v_l; out vec3 v_p;
      void main() { vec3 q = a_ort; if (u_pegel.w > 0.5) q.y = u_pegel.z + dot(u_pegel.xy, q.xz); vec4 o = u_m * vec4(q, 1.0); gl_Position = u_vp * o; v_n = mat3(u_m) * a_nor; v_l = q; v_p = o.xyz; }`, `${KOPF_FS}
      in vec3 v_n; in highp vec3 v_l; in vec3 v_p;
      uniform sampler2D u_bild; uniform highp vec4 u_pegel; uniform vec3 u_auge; uniform highp float u_zeit; uniform float u_saat; uniform vec4 u_lampe;
      out vec4 o_farbe;
      void main() {
        vec3 v = normalize(u_auge - v_p); vec3 c;
        if (u_pegel.w > 0.5) {
          float r = length(v_l.xz) * 23.4;
          vec3 n = normalize(vec3(-u_pegel.x, 1.0, -u_pegel.y));
          vec3 saal = texture(u_bild, vec2(0.5 + v_l.x * 5.0 - u_pegel.x * 0.5, 0.78 + v_l.z * 3.0 - u_pegel.y * 0.4)).rgb;
          c = mix(vec3(1.0, 0.80, 0.34), vec3(0.98, 0.66, 0.16), smoothstep(0.0, 0.8, 1.0 - r)) * 0.86 + saal * 0.34;
          c = mix(c, vec3(1.0, 0.97, 0.84), smoothstep(0.80, 0.99, r) * 0.85);
          vec2 q = v_l.xz * 190.0; float h = fract(sin(dot(floor(q), vec2(12.9, 78.2)) + u_saat) * 437.5);
          c += vec3(1.0, 0.95, 0.8) * step(0.86, h) * smoothstep(0.4, 0.1, length(fract(q) - 0.5)) * fract(h * 17.0 + u_zeit * 1.7) * 0.7;
          c += pow(max(0.0, dot(n, normalize(v + u_lampe.xyz))), 60.0) * u_lampe.w * vec3(0.5, 0.46, 0.36);
        } else {
          if (v_l.y > u_pegel.z + dot(u_pegel.xy, v_l.xz)) discard;
          float u = clamp((v_l.y - 0.06) * 26.0, 0.0, 1.0);
          vec3 n = normalize(v_n);
          vec3 saal = texture(u_bild, vec2(0.5) + vec2(-n.x, -n.y + 0.2) * 0.4).rgb;
          c = mix(vec3(0.86, 0.47, 0.08), vec3(1.0, 0.78, 0.30), u) * (0.62 + 0.55 * abs(dot(n, v))) + saal * vec3(0.5, 0.36, 0.14);
          highp float a = atan(v_l.z, v_l.x) * 3.2 + u_saat; highp float k = floor(a), h = fract(sin(k * 12.98) * 437.5);
          highp float y = fract(v_l.y * 38.0 - u_zeit * (0.7 + h) + h * 7.0);
          c += vec3(1.0, 0.93, 0.7) * smoothstep(0.24, 0.05, length(vec2(fract(a) - 0.5, (y - 0.5) * 0.7))) * 0.75;
        }
        o_farbe = vec4(c, 1.0);
      }`],
    // Das Tablett: getriebenes Silber, darin die Decke mit den Leuchtern.
    tablett: [`${KOPF_VS}
      layout(location=0) in vec2 a_e; uniform mat4 u_vp; uniform mat4 u_m; out vec2 v_e;
      void main() { v_e = a_e * 2.0 - 1.0; gl_Position = u_vp * u_m * vec4(v_e.x * 0.31, 0.0, v_e.y * 0.31, 1.0); }`, `${KOPF_FS}
      in highp vec2 v_e; uniform sampler2D u_bild; uniform sampler2D u_saal; uniform vec4 u_licht; uniform vec4 u_lage;
      out vec4 o_farbe;
      void main() {
        float r = dot(v_e, v_e); if (r > 1.0) discard;
        vec3 t = texture(u_bild, vec2(v_e.x, -v_e.y) * 0.5 + 0.5).rgb; float h = dot(t, vec3(0.33));
        vec2 q = vec2(0.5 + v_e.x * 0.36 + u_lage.x + (h - 0.6) * 0.07, 0.8 - v_e.y * 0.24 + (h - 0.6) * 0.06);
        vec3 s = texture(u_saal, q).rgb;
        s = mix(s, vec3(dot(s, vec3(0.34))) * vec3(1.02, 1.0, 0.96), 0.42);
        vec3 c = t * (0.36 + 0.34 * u_licht.rgb) + s * (0.5 + 0.7 * h);
        c *= 1.18 / (1.0 + 0.34 * dot(c, vec3(0.34))); c *= 1.0 - 0.28 * smoothstep(0.75, 1.0, r);
        o_farbe = vec4(c, 1.0);
      }`],
    // Alles Flache in einem Rutsch; Deckung 0 heisst: nur Licht dazu.
    funken: [`${KOPF_VS}
      layout(location=0) in vec3 a_ort; layout(location=1) in vec2 a_uv; layout(location=2) in vec4 a_farbe;
      uniform mat4 u_vp; out vec2 v_uv; out vec4 v_farbe;
      void main() { gl_Position = u_vp * vec4(a_ort, 1.0); v_uv = a_uv; v_farbe = a_farbe; }`, `${KOPF_FS}
      in highp vec2 v_uv; in vec4 v_farbe; uniform sampler2D u_bild; out vec4 o_farbe;
      void main() { vec4 t = texture(u_bild, v_uv); o_farbe = vec4(t.rgb * v_farbe.rgb, t.a * v_farbe.a); }`],
  };
  function programm(vs, fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, q.replace(/^\s+/gm, "")); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Champagner, Schattierer: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Champagner, Programm: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function hoch(N) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, N.daten(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); const gross = N.n > 65535;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gross ? new Uint32Array(N.idx) : new Uint16Array(N.idx), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ECKE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, ECKE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ECKE, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, ECKE, 28);
    gl.bindVertexArray(null);
    return { vao, n: N.idx.length, typ: gross ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }
  function textur(bildC, { rep = false, mip = true, premul = true } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bildC);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    const ani = gl.getExtension("EXT_texture_filter_anisotropic");
    if (ani && mip) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }
  const ENV = 160;                // so klein ist der Saal im Glas
  const FUNKEN_MAX = 900;
  const fk = { d: new Float32Array(FUNKEN_MAX * 4 * 9), n: 0, vao: null, vbo: null };
  // Gemalt wird nur einmal je Seite (malerei), auch wenn die Grafikkarte neu beginnt.
  let malerei = null;
  function grafikBauen() {
    malerei ||= { kugeln: kugelnMalen(), wand: [0, 1, 2].map(wandMalen), boden: [0, 1, 2, 3].map(bodenMalen), decke: [0, 1, 2].map(deckeMalen), himmel: himmelMalen(), ende: endeMalen(), buehne: buehneMalen(), tablett: tablettMalen(), funken: funkenMalen() };
    for (const n in SCHATTIERER) bild.prog[n] = programm(...SCHATTIERER[n]);
    const T = bild.tex; T.kugeln = textur(malerei.kugeln, { mip: false }); T.wand = malerei.wand.map((c) => textur(c, { rep: true })); T.boden = malerei.boden.map((c) => textur(c, { rep: true })); T.decke = malerei.decke.map((c) => textur(c, { rep: true }));
    for (const n of ["himmel", "ende", "buehne", "tablett", "funken"]) T[n] = textur(malerei[n], { rep: n === "himmel" });
    const bau = (n, f) => { const N = netzNeu(); f(N); bild.netz[n] = hoch(N); };
    for (let i = 0; i < 3; i += 1) { bau(`paar${i}`, (N) => paarBauen(N, i)); bau(`leuchter${i}`, (N) => leuchterBauen(N, i)); }
    for (let i = 0; i < 5; i += 1) { bau(`gast${i}`, (N) => gastBauen(N, i)); bau(`rand${i}`, (N) => gastBauen(N, i, 0.55)); }
    for (let i = 0; i < 4; i += 1) bau(`pfeiler${i}`, PFEILER[i]);
    for (const [n, f] of [["kellner", kellnerBauen], ["saeule", saeuleBauen], ["hund", hundBauen], ["bein", hundBeinBauen], ["kette", ketteBauen], ["tor", torBauen], ["bar", barBauen], ["barDing", barDing], ["kanone", kanoneBauen], ["stufe", stufeBauen], ["reling", relingBauen], ["tablett", tablettBauen], ["eis", becherEis]]) bau(n, f);
    bau("handL", (N) => handBauen(N, -1)); bau("handR", (N) => handBauen(N, 1));
    bau("schale", (N) => N.dreh(SCHALE, { ecken: 30 })); bau("fuellung", (N) => N.dreh(FUELLUNG, { ecken: 26 })); bau("becher", (N) => N.dreh(BECHER, { ecken: 24 }));
    bau("spiegel", (N) => N.dreh([[0.0005, 0], [PEGEL_R * 0.5, 0], [PEGEL_R, 0]], { ecken: 26 }));
    // Das Einheitsviereck.
    bild.vier = gl.createVertexArray(); gl.bindVertexArray(bild.vier); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Die Funken.
    fk.vao = gl.createVertexArray(); gl.bindVertexArray(fk.vao); fk.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fk.vbo); gl.bufferData(gl.ARRAY_BUFFER, fk.d.byteLength, gl.DYNAMIC_DRAW);
    for (const [i, n, o] of [[0, 3, 0], [1, 2, 12], [2, 4, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); }
    const ix = new Uint16Array(FUNKEN_MAX * 6); for (let i = 0; i < FUNKEN_MAX; i += 1) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
    // Der Saal im Kleinen, für die Gläser.
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ENV, ENV, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [a, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, w);
    const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, ENV, ENV); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    bild.env = { t, fb }; bild.n = 0;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bild.ok = true;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "cha-canvas"; canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas"); hud.className = "cha-hud"; hud.setAttribute("aria-hidden", "true"); g = hud.getContext("2d");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); bild.ok = false; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => { bild.prog = {}; bild.netz = {}; bild.tex = {}; try { grafikBauen(); } catch (fehler) { console.warn(fehler); } });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const SAAL = [
    { nebel: [0.34, 0.17, 0.065], dicht: 0.036, licht: [1.0, 0.94, 0.84], teich: 0.75 }, { nebel: [0.13, 0.27, 0.22], dicht: 0.036, licht: [0.95, 1.0, 0.97], teich: 0.7 },
    { nebel: [0.52, 0.27, 0.24], dicht: 0.036, licht: [1.02, 0.9, 0.84], teich: 0.5 }, { nebel: [0.10, 0.13, 0.31], dicht: 0.032, licht: [0.86, 0.9, 1.04], teich: 0.55 },
  ];
  const VP = new Float32Array(16), VPM = new Float32Array(16), VPE = new Float32Array(16), VPT = new Float32Array(16), VPS = new Float32Array(16), mm = new Float32Array(16);
  const auge = [0, 0, 0];         // von wo aus man aufs Tablett schaut (in seinen Metern)
  // Der Blick in den Saal: f die Brennweite in Bildpunkten, x0 und y0 die
  // Mitte und der Horizont (0 … 1), dreh das Schwanken, um: auf dem Kopf (Spiegelung).
  function blickSaal(o, f, b, h, x0, y0, camX, camY, dreh, um) {
    const c = Math.cos(dreh), s = Math.sin(dreh), n = 0.12, w = 70, ax = (2 * f) / b, ay = (2 * f) / h, ox = 2 * x0 - 1, oy = 1 - 2 * y0, q = um ? -1 : 1;
    // Spalten: x, y, z, 1
    o[0] = ax * c; o[1] = ay * s; o[2] = 0; o[3] = 0;
    o[4] = -ax * s * q; o[5] = ay * c * q; o[6] = 0; o[7] = 0;
    o[8] = ox; o[9] = oy; o[10] = (w + n) / (w - n); o[11] = 1;
    o[12] = ax * (-c * camX + s * camY); o[13] = ay * (-s * camX - c * camY); o[14] = (-2 * w * n) / (w - n); o[15] = 0;
  }
  function blickTablett(o, sx, sy) {
    const W = view.cssW, H = view.cssH, s = Math.sin(TAB_W), c = Math.cos(TAB_W), D = TAB_D, f = (view.tr / (K.R + 0.02)) * D, n = 0.3, w = 3;
    // Rechts (1,0,0); hinauf (0, cos, sin); voraus (0, −sin, cos); das Auge D davor.
    const ax = (2 * f) / W, ay = (2 * f) / H, ox = (2 * (view.tx + sx)) / W - 1, oy = 1 - (2 * (view.ty + sy)) / H, za = (w + n) / (w - n), zb = (-2 * w * n) / (w - n);
    o[0] = ax; o[1] = 0; o[2] = 0; o[3] = 0;
    o[4] = ox * -s; o[5] = ay * c + oy * -s; o[6] = za * -s; o[7] = -s;
    o[8] = ox * c; o[9] = ay * s + oy * c; o[10] = za * c; o[11] = c;
    o[12] = ox * D; o[13] = oy * D; o[14] = za * D + zb; o[15] = D;
    auge[0] = 0; auge[1] = D * s; auge[2] = -D * c;
  }
  const saalPunkt = (x, y, z) => { const w = VP[11] * z + VP[15] + VP[3] * x + VP[7] * y; return { x: ((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * 0.5 + 0.5) * view.cssW, y: (0.5 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * 0.5) * view.cssH, s: view.f / w }; };
  const tablettPunkt = (x, y, z) => { const c = Math.cos(state.neig), s = Math.sin(state.neig), X = c * x - s * y, Y = s * x + c * y, w = VPT[7] * Y + VPT[11] * z + VPT[15]; return { x: ((VPT[0] * X + VPT[4] * Y + VPT[8] * z + VPT[12]) / w * 0.5 + 0.5) * view.cssW, y: (0.5 - (VPT[5] * Y + VPT[9] * z + VPT[13]) / w * 0.5) * view.cssH, s: view.tr / (K.R + 0.02) * TAB_D / w }; };
  // Eine Lage: Ort, um die Hochachse gedreht, je Achse gestreckt.
  function lage(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) { const c = Math.cos(ry), s = Math.sin(ry); mm[0] = c * sx; mm[1] = 0; mm[2] = -s * sx; mm[3] = 0; mm[4] = 0; mm[5] = sy; mm[6] = 0; mm[7] = 0; mm[8] = s * sz; mm[9] = 0; mm[10] = c * sz; mm[11] = 0; mm[12] = x; mm[13] = y; mm[14] = z; mm[15] = 1; return mm; }
  let prog = null;
  function nimm(n) { const p = bild.prog[n]; if (prog !== p) { gl.useProgram(p.p); prog = p; } return p.u; }
  function tex(t, k = 0) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); }
  function netzMalen(n) { const B = bild.netz[n]; gl.bindVertexArray(B.vao); gl.drawElements(gl.TRIANGLES, B.n, B.typ, 0); }
  // Ein Körper im Saal. saal: in welchem er steht; hell: wie viel Licht er bekommt.
  const lichtJetzt = [1, 1, 1];
  function koerper(n, saal, hell = 1, glut = 1, wx = 0, wz = 0, dreh = 0, flare = 0, dazu = 0) {
    const u = bild.prog.koerper.u, L = SAAL[saal];
    if (koerper.saal !== saal) { koerper.saal = saal; gl.uniform4f(u.u_nebel, L.nebel[0] * lichtJetzt[0], L.nebel[1] * lichtJetzt[0], L.nebel[2] * lichtJetzt[0], L.dicht); }
    gl.uniformMatrix4fv(u.u_m, false, mm); gl.uniform4f(u.u_licht, L.licht[0] * hell, L.licht[1] * hell, L.licht[2] * hell, glut); gl.uniform4f(u.u_weh, wx, wz, dreh, flare); gl.uniform3f(u.u_dazu, dazu, dazu * 0.75, dazu * 0.35);
    netzMalen(n);
  }
  function flaeche(t, saal, ox, oy, oz, bx, by, bz, cx, cy, cz, u0, v0, us, vs, hell, a0 = 1, a1 = 1, teich = 0, rand = 0) {
    const u = bild.prog.flaeche.u, L = SAAL[saal]; tex(t);
    gl.uniform3f(u.u_o, ox, oy, oz); gl.uniform3f(u.u_b, bx, by, bz); gl.uniform3f(u.u_c, cx, cy, cz); gl.uniform4f(u.u_uv, u0, v0, us, vs);
    gl.uniform4f(u.u_nebel, L.nebel[0] * lichtJetzt[0], L.nebel[1] * lichtJetzt[0], L.nebel[2] * lichtJetzt[0], L.dicht); gl.uniform4f(u.u_licht, L.licht[0] * hell, L.licht[1] * hell, L.licht[2] * hell, 1); gl.uniform4f(u.u_teich, blick.leuchte, TAU / LEUCHTER, teich, rand); gl.uniform2f(u.u_deck, a0, a1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const LEUCHTER = 9, PFEILER_D = 6, WEIT = 46, WAND = 5.2;
  const blick = { z: 0, leuchte: 0, grenzen: [-20.8, 0, 0, 0, 1e9] };
  const saalAn = (z) => { let i = 0; while (i < 3 && z >= blick.grenzen[i + 1]) i += 1; return i; };
  // Wie hell es unter dem nächsten Leuchter ist (z in der Welt).
  const unterLicht = (z) => { const c = Math.cos(((z - LEUCHTER / 2) / LEUCHTER) * TAU); return 0.8 + 0.3 * c; };
  const hash = (a, b) => (kern.streu(a, b) + 1) / 2;

  // Die Hülle: Wände, Decke, Himmel. teil: 0 Bild, 1 Spiegelung, 2 klein im Glas.
  function huelle(vp, teil) {
    const u = nimm("flaeche"), z0 = blick.z; gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform1i(u.u_bild, 0); gl.bindVertexArray(bild.vier);
    const T = bild.tex, G = blick.grenzen, L = lichtJetzt[0];
    if (teil !== 1 && G[3] < z0 + WEIT + 12) {
      // Der Nachthimmel füllt alles; Tor und Wände stehen davor.
      gl.depthMask(false); const x = state.bx * 0.985, b = 68, h = 94;
      const ab = Math.max(0, 1 - Math.max(0, G[3] - z0 - 14) / 30);
      if (ab > 0.02) { const n = SAAL[3].dicht; SAAL[3].dicht = 0; flaeche(T.himmel, 3, x - b, AUGE + h * 0.646, 58, 2 * b, 0, 0, 0, -h, 0, 0.14, 0, 0.72, 1, 1.1 * L, ab, ab); if (teil === 0) flaeche(T.himmel, 3, x - b, AUGE - h * 0.354, 58, 2 * b, 0, 0, 0, -120, 0, 0.14, 0.985, 0.72, 0.01, 1.1 * L, ab, ab); SAAL[3].dicht = n; }
      gl.depthMask(true);
    }
    for (let i = 0; i < 3; i += 1) {
      const a = Math.max(G[i], G[i] + Math.floor((z0 - G[i]) / 6) * 6), e = Math.min(G[i + 1], z0 + WEIT);
      for (let z = a; z < e - 0.01; z += 6) {
        const l = Math.min(6, G[i + 1] - z), r = z - z0;
        for (const s of [-1, 1]) flaeche(T.wand[i], i, s * WAND, 7.5, r, 0, 0, l, 0, -7.5, 0, 0, 0, l / 6, 1, 0.92 * L);
        if (teil !== 1) flaeche(T.decke[i], i, -WAND, 7.5, r, 0, 0, l, 2 * WAND, 0, 0, 0, 0, l / 5.2, 2, 0.8 * L);
      }
    }
    const i = saalAn(z0 + WEIT - 1); if (i < 3) flaeche(T.ende, i, -WAND, 7.5, WEIT - 0.5, 2 * WAND, 0, 0, 0, -7.5, 0, 0, 0, 1, 1, 1.2 * L);
  }
  function boden(vp, a0, a1) {
    const u = nimm("flaeche"), z0 = blick.z, G = blick.grenzen, L = lichtJetzt[0]; gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform1i(u.u_bild, 0); gl.bindVertexArray(bild.vier);
    for (let i = 0; i < 4; i += 1) {
      const n = 10.4, a = Math.max(G[i], G[i] + Math.floor((z0 - G[i]) / n) * n), e = Math.min(G[i + 1], z0 + WEIT + 8), b = i === 3 ? 3.4 : WAND;
      for (let z = a; z < e - 0.01; z += n) { const l = Math.min(n, G[i + 1] - z); flaeche(bild.tex.boden[i], i, -b, 0, z - z0, 2 * b, 0, 0, 0, 0, l, 0.5 - b / 10.4, 0, (2 * b) / 10.4, l / n, [0.95, 0.85, 0.62, 0.75][i] * L, a0, a1, SAAL[i].teich * L); }
    }
    // Die Drehbühne liegt darauf und dreht sich.
    const S = state.S, W = S.W;
    for (let k = S.vorn; k < W.dinge.length; k += 1) { const D = W.dinge[k]; if (D.art !== "buehne") continue; const A = kern.zBei(W, D.T) - z0, B = kern.zBei(W, D.bis) - z0; if (B < 0 || A > WEIT) continue; const r = (B - A) / 2, m = (A + B) / 2, w = -state.zeit * 0.55 * D.s, c = Math.cos(w) * r, s = Math.sin(w) * r; flaeche(bild.tex.buehne, saalAn(z0 + m), -c + s, 0.012, m - s - c, 2 * c, 0, 2 * s, -2 * s, 0, 2 * c, 0, 0, 1, 1, 0.85 * L, 0.92, 0.85, 0.5 * L, saalAn(z0 + m) === 3 ? 3.2 : 0); }
  }

  // Alle Körper im Saal: Pfeiler, Leuchter, Gäste, Hindernisse.
  function koerperMalen(vp, teil) {
    const u = nimm("koerper"), z0 = blick.z, S = state.S, W = S.W, t = blick.t, L = lichtJetzt[0], Z = state.zeit;
    gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform1i(u.u_bild, 0); gl.uniform1f(u.u_zeit, Z); tex(bild.tex.kugeln); koerper.saal = -1;
    const weit = [WEIT, 32, 26][teil], dazu = state.prost * 0.35;
    for (let k = Math.floor(z0 / PFEILER_D); k * PFEILER_D < z0 + weit; k += 1) {
      const z = k * PFEILER_D + 3, r = z - z0, i = saalAn(z); if (r < -0.6) continue;
      if (Math.abs(z - blick.grenzen[i + 1]) < 1 || Math.abs(z - blick.grenzen[i]) < 1) continue;
      for (const s of [-1, 1]) { lage(s * (i === 3 ? 3.0 : 3.55), 0, r, s > 0 ? 0 : Math.PI); koerper(`pfeiler${i}`, i, 0.95 * L * unterLicht(z), L, 0.05 * Math.sin(Z + k), 0); if (i === 3) { lage(s * 3.35, 0, r - 3, s > 0 ? 0 : 0); mm[0] = s > 0 ? 1 : -1; koerper("reling", i, L, 1); } }
      // Wer am Rand steht und zuschaut.
      if (teil === 0 && i < 3) for (const s of [-1, 1]) { const h = hash(k * 2 + (s > 0 ? 1 : 0), 5); if (h > 0.75) continue; const n = Math.floor(h * 6.6) % 5; lage(s * (4.05 + 0.5 * hash(k, 9)), 0.02 * Math.abs(Math.sin(Z * 2.4 + k)), r - 3 + 2 * (h - 0.4), -s * (0.9 + 0.4 * h), 0.98); koerper(`rand${n}`, i, 0.6 * L * unterLicht(z), 0.6, 0, 0, 0, 0, dazu); }
    }
    for (let k = Math.floor(z0 / LEUCHTER); k * LEUCHTER < z0 + weit; k += 1) {
      const z = (k + 0.5) * LEUCHTER, r = z - z0, i = saalAn(z); if (r < -0.5) continue;
      const an = clamp((state.aufbau - 0.12 * Math.max(0, r / LEUCHTER)) * 5, 0, 1), sw = state.sway * 0.4 + 0.03 * Math.sin(Z * 0.9 + k);
      lage(0, i === 3 ? 4.6 : 5.0, r, Z * 0.12 + k, i === 3 ? 1 : 1.15); if (i === 3) lage(0, 4.3, r); else { mm[4] = -sw; }
      koerper(i === 3 ? "kette" : `leuchter${i}`, i, (0.5 + 0.6 * an) * L, an * (1 + 0.1 * Math.sin(Z * 9 + k * 3)));
    }
    for (let i = 1; i < 4; i += 1) { const r = blick.grenzen[i] - z0; if (r > -0.3 && r < weit) { lage(0, 0, r); koerper("tor", i - 1, 1.05 * L, 1); } }
    for (let k = S.vorn; k < W.dinge.length; k += 1) {
      const D = W.dinge[k], art = D.art; let r = kern.zVon(W, D, t, blick.bz) + ZURUECK;
      if (art === "bar") { const B = kern.zBei(W, D.bis) - z0; if (B < -0.5 || r > weit) continue; const i = saalAn(z0 + r), h = L * unterLicht(z0 + r); lage(D.x, 0, (r + B) / 2, D.s > 0 ? 0 : Math.PI, 1, 1, B - r); koerper("bar", i, h, 1, 0, 0, 0, 0, 0.02); lage(D.x, 0, (r + B) / 2, D.s > 0 ? 0 : Math.PI); koerper("barDing", i, h * 1.1, 1); continue; }
      if (r < (D.art === "gast" ? 1.05 : 0.35) || r > weit) { if (r > weit + 30) break; continue; }
      const i = saalAn(z0 + r), h = L * unterLicht(z0 + r);
      let x = kern.xVon(D, t);
      if (art === "paar") { lage(x, 0, r, 0.5 + 0.35 * Math.sin(Z * 1.3 + D.saat) + (D.saat % 7), 1.04); koerper(`paar${D.saat % 3}`, i, h * 1.05, 1, 0.03 * Math.sin(Z * 1.3 + D.saat + 1), 0, 0, 0, dazu); } else if (art === "walzer") {
        const dr = D.saat & 1 ? 1 : -1, w = Z * 2.7 * dr + D.saat; lage(x, 0.025 * Math.abs(Math.sin(Z * 2.7 * 1.5)), r, w, 1.04); koerper(`paar${D.saat % 3}`, i, h * 1.05, 1, 0, 0, -0.42 * dr, 0.24, dazu);
      } else if (art === "gast") {
        const G = gastBild(D); x = gastX(D, x, r);
        lage(x, 0.05 * Math.abs(Math.sin(Z * 4 + D.saat)) * (G.hat ? 0 : 1), r, x > state.bx ? 0.35 : -0.35, 1.03); koerper(`gast${D.wer}`, i, h * 1.12, 1.15, 0, 0, 0, 0, 0.05 + dazu);
      } else if (art === "saeule") { lage(x, 0, r); koerper("saeule", i, h, 1); } else if (art === "kellner") { const g1 = Math.sin(Z * 9); lage(x, 0.03 * Math.abs(g1), r, 0.07 * g1, 1.03); koerper("kellner", i, h * 1.05, 1); } else if (art === "dackel") {
        const rennt = x * D.s > -2.58, g1 = rennt ? Z * 26 : 0, ry = D.s > 0 ? 0 : Math.PI, hz = rennt ? 0.05 * Math.abs(Math.sin(g1 * 0.5)) : 0; lage(x, hz, r, ry, 1.45); koerper("hund", i, h * 1.15, 1.2);
        for (let b = 0; b < 4; b += 1) { const bx = b < 2 ? 0.24 : -0.24, bz = b & 1 ? 0.06 : -0.06, sw = rennt ? 0.9 * Math.sin(g1 * 0.5 + (b === 0 || b === 3 ? 0 : 2.6)) : 0; lage(x + D.s * bx * 1.45, hz + 0.29, r + bz * 1.45, ry, 1.45); mm[4] = Math.sin(sw) * 1.45 * D.s; mm[5] = Math.cos(sw) * 1.45; koerper("bein", i, h, 1); }
      } else if (art === "kanone") { const z = clamp((t - D.T + K.KA_AN) / K.KA_AN, 0, 1), rueck = t > D.T ? Math.max(0, 0.4 - (t - D.T) * 0.8) : 0.02 * z * Math.sin(Z * 50); lage(D.x + D.s * rueck, 0, r, D.s > 0 ? 0 : Math.PI, 1.5); koerper("kanone", i, h * 1.1, 1, 0, 0, 0, 0, 0.12 * z); } else if (art === "stufen") { for (let q = 0; q < 3; q += 1) { const zz = kern.zBei(W, D.T + q * K.STUFE_DT) - z0; if (zz > -0.5) { lage(0, 0, zz); koerper("stufe", i, h, 1); } } }
    }
  }
  const gastBild = (D) => (D.bild ||= { hat: false, t: 0 });

  // ---------------------------------------------------------------------------
  // Alles Flache: Funken, Schein, Schatten, Ziffern – in einem Rutsch
  // ---------------------------------------------------------------------------
  function fkEcke(o, x, y, z, u, v, r, gr, b, a) { const d = fk.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = u; d[o + 4] = v; d[o + 5] = r; d[o + 6] = gr; d[o + 7] = b; d[o + 8] = a; }
  // Ein Viereck um (x, y, z) mit den halben Kanten (ax…) und (bx…); licht:
  // 1 gibt nur Licht dazu, 0 deckt, dazwischen beides (hält auch auf hellem Boden).
  function fkVier(was, x, y, z, ax, ay, az, bx, by, bz, c, a, licht) {
    if (fk.n >= FUNKEN_MAX || a <= 0.004) return;
    const [fx, fy, fb, fh] = F[was], u0 = (fx + 0.012) / 8, v0 = (fy + 0.012) / 8, u1 = (fx + fb - 0.012) / 8, v1 = (fy + fh - 0.012) / 8, o = fk.n * 36, r = c[0] * a, gr = c[1] * a, b = c[2] * a, A = a * (1 - licht);
    fkEcke(o, x - ax + bx, y - ay + by, z - az + bz, u0, v0, r, gr, b, A); fkEcke(o + 9, x + ax + bx, y + ay + by, z + az + bz, u1, v0, r, gr, b, A);
    fkEcke(o + 18, x + ax - bx, y + ay - by, z + az - bz, u1, v1, r, gr, b, A); fkEcke(o + 27, x - ax - bx, y - ay - by, z - az - bz, u0, v1, r, gr, b, A);
    fk.n += 1;
  }
  // Aufrecht zum Auge: im Saal (feld 0) oder über dem Tablett (feld 1).
  function fkBild(was, x, y, z, s, dreh, c, a, licht, tab, sy = s) {
    const co = Math.cos(dreh), si = Math.sin(dreh), uy = tab ? Math.cos(TAB_W) : 1, uz = tab ? Math.sin(TAB_W) : 0;
    fkVier(was, x, y, z, co * s, si * s * uy, si * s * uz, -si * sy, co * sy * uy, co * sy * uz, c, a, licht);
  }
  function fkBoden(was, x, y, z, s, c, a, licht, dreh = 0, sz = s) { const co = Math.cos(dreh), si = Math.sin(dreh); fkVier(was, x, y, z, co * s, 0, si * s, -si * sz, 0, co * sz, c, a, licht); }
  function fkSenden(vp) {
    if (!fk.n) return;
    const u = nimm("funken"); gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform1i(u.u_bild, 0); tex(bild.tex.funken);
    gl.bindVertexArray(fk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, fk.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fk.d, 0, fk.n * 36);
    gl.drawElements(gl.TRIANGLES, fk.n * 6, gl.UNSIGNED_SHORT, 0); fk.n = 0;
  }
  const WEISS = [1, 1, 1], GOLD = [1, 0.84, 0.42], WARM = [1, 0.72, 0.34], SCHWARZ = [0, 0, 0], ROT = [1, 0.2, 0.16];

  // Teilchen: tab 0 im Saal (z in der Welt), 1 über dem Tablett.
  const TEILE = 340, teile = [];
  for (let i = 0; i < TEILE; i += 1) teile.push({ da: false, tab: 0, was: "glut", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, l: 1, s: 0.1, c: WEISS, a: 1, licht: false, fall: 0, luft: 0, w: 0, vw: 0, flach: 0, boden: false });
  let teilN = 0;
  function teil(tab, was, x, y, z, vx, vy, vz, l, s, c, a = 1, licht = false, fall = 0, luft = 0, vw = 0, boden = false) {
    const t = teile[teilN]; teilN = (teilN + 1) % TEILE;
    t.da = true; t.tab = tab; t.was = was; t.x = x; t.y = y; t.z = z; t.vx = vx; t.vy = vy; t.vz = vz; t.t = 0; t.l = l; t.s = s; t.c = c; t.a = a; t.licht = licht; t.fall = fall; t.luft = luft; t.w = vw ? Math.random() * TAU : 0; t.vw = vw; t.boden = boden;
  }
  function teileTakt(dt) {
    for (const p of teile) {
      if (!p.da) continue;
      p.t += dt; if (p.t >= p.l) { p.da = false; continue; }
      p.vy -= p.fall * dt; if (p.luft) { const k = Math.max(0, 1 - p.luft * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.w += p.vw * dt;
      if (p.boden && p.y < 0.01 && p.vy < 0) { p.y = 0.01; p.vy *= -0.38; p.vx *= 0.6; p.vz *= 0.6; p.vw *= 0.5; }
    }
  }
  function teileMalen(tab, z0) {
    for (const p of teile) {
      if (!p.da || p.tab !== tab) continue;
      const u = p.t / p.l, a = p.a * (u < 0.7 ? 1 : (1 - u) / 0.3), z = tab ? p.z : p.z - z0;
      if (!tab && z < 0.3) continue;
      fkBild(p.was, p.x, p.y, z, p.s, p.w, p.c, a, p.licht, tab, p.was === "konfetti" ? p.s * Math.cos(p.w * 1.7) : p.s);
    }
  }

  // ---------------------------------------------------------------------------
  // Das Tablett und seine Gläser
  // ---------------------------------------------------------------------------
  // Was nur das Auge sieht: Ein angestossenes Glas zittert (kx, kz), der
  // Champagner darin schwappt (sx, sz).
  function schauVon(G) {
    let V = state.schau.get(G.id);
    if (!V) { V = { kx: 0, kz: 0, ux: 0, uz: 0, sx: 0, sz: 0, wx: 0, wz: 0, neu: 0, hub: 0, blitz: 0 }; state.schau.set(G.id, V); }
    return V;
  }
  function schauTakt(dt) {
    const S = state.S; if (dt <= 0) return;
    const n = Math.ceil(dt / 0.012), h = dt / n, ax = clamp(-(S.a || 0) * 0.055 + (S.zug || 0) * 0.13, -0.62, 0.62);
    for (const G of S.G) {
      const V = schauVon(G); V.neu += dt; V.blitz = Math.max(0, V.blitz - dt * 5);
      const zx = ax - G.vx * 0.12, zz = -G.vy * 0.12;
      for (let i = 0; i < n; i += 1) {
        V.ux += (-V.kx * 900 - V.ux * 11) * h; V.uz += (-V.kz * 900 - V.uz * 11) * h; V.kx += V.ux * h; V.kz += V.uz * h;
        V.wx += ((zx - V.sx) * 330 - V.wx * 3.4) * h; V.wz += ((zz - V.sz) * 330 - V.wz * 3.4) * h; V.sx = clamp(V.sx + V.wx * h, -0.75, 0.75); V.sz = clamp(V.sz + V.wz * h, -0.75, 0.75);
      }
      // Schwappt es stark, perlt es über den Rand.
      if (Math.abs(V.sx) > 0.66 && Math.random() < dt * 12) teil(1, "tropfen", G.x + Math.sign(V.sx) * 0.04, 0.11, G.y, Math.sign(V.sx) * (0.15 + Math.random() * 0.25), 0.35 + Math.random() * 0.3, streu(0.1), 0.4, 0.007 + Math.random() * 0.005, WEISS, 0.95, false, 3.2);
    }
    if (state.schau.size > S.G.length + 24) for (const id of state.schau.keys()) if (!S.G.some((G) => G.id === id)) state.schau.delete(id);
  }
  const tr = { c: 1, s: 0, y: 0 };     // die Lage des Tabletts: Neigung, Hub
  const mGlas = new Float32Array(16);
  // Die Lage eines Glases: Fuss bei (x, y, z), um k zu (nx, nz) hin gekippt,
  // über die Kante seines Fusses; dann mit dem Tablett geneigt.
  function glasLage(x, y, z, nx, nz, k, dreh = 0, s = 1) {
    const c = Math.cos(k), q = Math.sin(k), f = K.FUSS * s, cd = Math.cos(dreh), sd = Math.sin(dreh);
    const xx = nx * nx * c + nz * nz, xy = -nx * q, xz = nx * nz * (c - 1), yx = nx * q, yy = c, yz = nz * q, zy = -nz * q, zz = nz * nz * c + nx * nx;
    // Erst um die eigene Achse, dann kippen.
    const ax = xx * cd - xz * sd, ay = xy * cd - zy * sd, az = xz * cd - zz * sd, cx = xx * sd + xz * cd, cy = xy * sd + zy * cd, cz = xz * sd + zz * cd;
    const px = x + f * (1 - c) * nx, py = y + f * q, pz = z + f * (1 - c) * nz, C = tr.c * s, D = tr.s * s;
    mGlas[0] = C * ax - D * ay; mGlas[1] = D * ax + C * ay; mGlas[2] = az * s; mGlas[4] = C * yx - D * yy; mGlas[5] = D * yx + C * yy; mGlas[6] = yz * s; mGlas[8] = C * cx - D * cy; mGlas[9] = D * cx + C * cy; mGlas[10] = cz * s;
    mGlas[12] = tr.c * px - tr.s * py; mGlas[13] = tr.s * px + tr.c * py + tr.y; mGlas[14] = pz; mGlas[15] = 1; mGlas[3] = mGlas[7] = mGlas[11] = 0;
    return mGlas;
  }
  const HOCH = 0.107;             // so hoch steht, was auf drei Schalen steht
  const liste = [];               // die Gläser von hinten nach vorn
  function glasOrt(G, f) {
    const V = schauVon(G), S = state.S; G.bx = G.x - (1 - f) * kern.DT * G.vx; G.by = G.y - (1 - f) * kern.DT * G.vy;
    let nx = G.nx * G.k + V.kx, nz = G.ny * G.k + V.kz; const k = Math.hypot(nx, nz); if (k > 1e-4) { nx /= k; nz /= k; } else { nx = 1; nz = 0; }
    G.kx = nx; G.kz = nz; G.kk = k;
    const lu = S.luft > 0 ? S.luft / K.HUPF_T : 0; G.bh = (G.auf ? HOCH : 0) + 4 * lu * (1 - lu) * (0.03 + 0.016 * ((G.id * 7) % 5) / 5) + 0.004 * Math.max(0, S.schlag) * 6;
  }
  function lampen(u) {
    // Der Leuchter, unter dem man gerade durchgeht, und der nächste.
    const z = blick.bz, k = Math.round((z - LEUCHTER / 2) / LEUCHTER), r0 = (k + 0.5) * LEUCHTER - z, r1 = r0 + LEUCHTER, q = (r, loc) => { const x = -state.bx, y = 3.6, l = Math.hypot(x, y, r); gl.uniform4f(loc, x / l, y / l, r / l, Math.exp(-r * r / 26) * lichtJetzt[0]); };
    if (u.u_lampe) q(r0, u.u_lampe); if (u.u_lampe2) q(r1, u.u_lampe2);
  }
  function sektMalen(G, V, matrix) {
    const u = bild.prog.sekt.u; gl.uniformMatrix4fv(u.u_m, false, matrix); gl.uniform1f(u.u_saat, (G.id * 1.7) % 6.1);
    // Der Pegel bleibt waagrecht, auch wenn das Glas sich neigt.
    const sx = clamp(V.sx + G.kx * Math.tan(Math.min(0.9, G.kk)) * 0.9, -0.85, 0.85), sz = clamp(V.sz + G.kz * Math.tan(Math.min(0.9, G.kk)) * 0.9, -0.85, 0.85), h = PEGEL - 0.006 * Math.min(1, Math.hypot(sx, sz));
    gl.uniform4f(u.u_pegel, sx * 0.32, sz * 0.32, h, 0); netzMalen("fuellung"); gl.uniform4f(u.u_pegel, sx * 0.32, sz * 0.32, h, 1); netzMalen("spiegel");
  }
  // Zuerst das Undurchsichtige – Silber, Rand, Hände: Was dahinter liegt, muss
  // dann gar nicht erst gemalt werden.
  function tablettFest(f) {
    const S = state.S, T = bild.tex;
    // Beim Zusammenstoss entgleitet es: Es kippt weg und fällt aus dem Bild.
    const weg = state.sturz || 0, w = state.neig + state.sturzS * weg * 2.6; tr.c = Math.cos(w); tr.s = Math.sin(w); tr.y = state.hub - 2.1 * weg * weg;
    liste.length = 0; for (const G of S.G) { glasOrt(G, f); liste.push(G); }
    for (const L of state.faellt) if (L.tab) { L.bx = L.x; L.by = L.z; liste.push(L); }
    liste.sort((a, b) => (b.auf ? b.by - 0.09 : b.by) - (a.auf ? a.by - 0.09 : a.by));
    // Silber, Rand, Hände.
    let u = nimm("tablett"); gl.uniformMatrix4fv(u.u_vp, false, VPT); lage(0, tr.y, 0); mm[0] = tr.c; mm[1] = tr.s; mm[4] = -tr.s; mm[5] = tr.c; gl.uniformMatrix4fv(u.u_m, false, mm);
    gl.uniform1i(u.u_bild, 0); gl.uniform1i(u.u_saal, 1); tex(bild.env.t, 1); tex(T.tablett, 0); const L = SAAL[blick.saal].licht, h = lichtJetzt[0] * unterLicht(blick.bz); gl.uniform4f(u.u_licht, L[0] * h, L[1] * h, L[2] * h, 1); gl.uniform4f(u.u_lage, state.neig * 0.5 - state.bx * 0.03, 0, 0, 0);
    gl.bindVertexArray(bild.vier); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = nimm("koerper"); gl.uniformMatrix4fv(u.u_vp, false, VPT); gl.uniform1i(u.u_bild, 0); gl.uniform1f(u.u_zeit, 0); tex(T.kugeln); koerper.saal = blick.saal; gl.uniform4f(u.u_nebel, 0, 0, 0, 0);
    imTablett(); koerper("tablett", blick.saal, 0.55 + 0.5 * h, 1);
    if (!state.losgelassen) { koerper("handL", blick.saal, 0.95 * h, 1); koerper("handR", blick.saal, 0.95 * h, 1); }
  }
  const imTablett = (x = 0, y = 0, z = 0) => { lage(tr.c * x - tr.s * y, tr.s * x + tr.c * y + tr.y, z); mm[0] = tr.c; mm[1] = tr.s; mm[4] = -tr.s; mm[5] = tr.c; };
  function tablettGlas() {
    const T = bild.tex, Z = state.zeit, L = SAAL[blick.saal].licht, h = lichtJetzt[0] * unterLicht(blick.bz); let u;
    // Schatten und Regenbogen auf dem Silber.
    const auf = (x, z) => [tr.c * x, tr.s * x + tr.y + 0.0015, z];
    const hell = Math.max(0.25, Math.cos(((blick.bz - LEUCHTER / 2) / LEUCHTER) * TAU)), wand = ((blick.bz / LEUCHTER) % 1) - 0.5;
    for (const G of liste) {
      if (G.tab) continue;
      const [x, y, z] = auf(G.bx, G.by), hoch2 = G.bh > 0.05 ? 0 : 1 - Math.min(1, G.bh * 16);
      if (!hoch2) continue;
      fkBoden("schatten", x + state.neig * 0.1, y, z - 0.006, 0.062, SCHWARZ, 0.62 * hoch2, false);
      fkBoden("kaustik", x - 0.05 - wand * 0.05, y + 0.0005, z - 0.03, 0.098, WEISS, (0.5 + 0.42 * hell) * hoch2, true, 0.5 + wand * 1.5);
      if (G.rand) { const a = 0.5 + 0.5 * Math.sin(Z * 26); fkBoden("ring", x, y + 0.001, z, 0.05, ROT, 0.55 + 0.45 * a, true); }
    }
    gl.enable(gl.BLEND); gl.depthMask(false); fkSenden(VPT); gl.depthMask(true); gl.disable(gl.BLEND);
    // Erst der Champagner, dann das Glas darüber, von hinten nach vorn.
    for (const G of liste) {
      const V = schauVon(G), m = G.tab ? glasLage(G.x, G.y, G.z, G.kx, G.kz, G.kk, G.dreh || 0) : glasLage(G.bx, G.bh, G.by, G.kx, G.kz, G.kk, G.id);
      if (G.art === 1) {
        u = nimm("koerper"); gl.uniformMatrix4fv(u.u_vp, false, VPT); gl.uniform1i(u.u_bild, 0); tex(T.kugeln); koerper.saal = blick.saal; gl.uniform4f(u.u_nebel, 0, 0, 0, 0); mm.set(m); koerper("eis", blick.saal, 0.6 + 0.5 * h, 1);
      } else {
        u = nimm("sekt"); gl.uniformMatrix4fv(u.u_vp, false, VPT); gl.uniform1i(u.u_bild, 0); tex(bild.env.t); gl.uniform3f(u.u_auge, auge[0], auge[1], auge[2]); gl.uniform1f(u.u_zeit, Z % 60); lampen(u); sektMalen(G, V, m);
      }
      gl.enable(gl.BLEND); gl.depthMask(false); u = nimm("glas"); gl.uniformMatrix4fv(u.u_vp, false, VPT); gl.uniform1i(u.u_bild, 0); tex(bild.env.t); gl.uniform3f(u.u_auge, auge[0], auge[1], auge[2]); lampen(u); gl.uniform1f(u.u_a, 1); gl.uniformMatrix4fv(u.u_m, false, m); netzMalen(G.art === 1 ? "becher" : "schale"); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // Lichter auf dem Glas: Unter jedem Leuchter blitzt es über das ganze Tablett.
    for (const G of liste) {
      const V = schauVon(G), m = G.tab ? glasLage(G.x, G.y, G.z, G.kx, G.kz, G.kk) : glasLage(G.bx, G.bh, G.by, G.kx, G.kz, G.kk), w = Z * 0.8 + G.id * 2.4, y = 0.106, q = K.KELCH;
      const gx = -0.55 * q, gz = 0.7 * q, x = m[0] * gx + m[4] * y + m[8] * gz + m[12], yy = m[1] * gx + m[5] * y + m[9] * gz + m[13], z = m[2] * gx + m[6] * y + m[10] * gz + m[14];
      const fl = Math.max(0, hell) ** 3 * (0.6 + 0.4 * Math.sin(w * 3)) + V.blitz; fkBild("stern", x, yy, z, 0.012 + 0.03 * Math.min(1.4, fl), 0.3, [1, 0.96, 0.84], Math.min(1, 0.35 + 0.65 * fl), true, 1);
    }
    teileMalen(1, 0);
    for (const s of state.schilder) if (s.tab) { const u2 = 1 - s.l / s.l0, a = u2 > 0.7 ? (1 - u2) / 0.3 : 1, k = s.s * (u2 < 0.12 ? 0.5 + u2 * 5 : 1.1); zahlBild(s.zahl, s.x, s.y + 0.16 * u2 + 0.05, s.z, k, s.c, a, 1); }
    gl.enable(gl.BLEND); gl.depthMask(false); fkSenden(VPT); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  // «+3» aus Ziffern, im Saal oder über dem Tablett.
  function zahlBild(n, x, y, z, s, c, a, tab) { const t = String(n), b = 1.12 * s; let p = x - (t.length * b) / 2; fkBild("plus", p, y, z, s * 0.86, 0, c, a, false, tab); for (const q of t) { p += b; fkBild(Number(q), p, y, z, s, 0, c, a, false, tab); } }

  // ---------------------------------------------------------------------------
  // Der ganze Saal
  // ---------------------------------------------------------------------------
  const ansage = [];
  function flachesImSaal() {
    const S = state.S, W = S.W, z0 = blick.z, t = blick.t, Z = state.zeit;
    let vor = 0;                  // wie viele Gäste noch davor stehen
    for (let k = S.vorn; k < W.dinge.length; k += 1) {
      const D = W.dinge[k], art = D.art, r = kern.zVon(W, D, t, blick.bz) + ZURUECK;
      if (r > WEIT) break; if (r < 0.25) continue;
      const x = kern.xVon(D, t), fern = clamp((WEIT - r) / 12, 0, 1);
      if (D.r) {
        fkBoden("schatten", x, 0.02, r, D.r * 1.75, SCHWARZ, 0.8 * fern, false);
        // Rot heisst: nicht hier durch. Wer walzt, dem läuft sein Weg voraus.
        const puls = 0.55 + 0.45 * Math.sin(Z * 7 + D.saat), nah = clamp(1.4 - r / 20, 0, 1);
        fkBoden("ring", x, 0.026, r, (D.r + 0.08) * 1.12, ROT, (0.6 + 0.4 * puls) * nah, 0.2);
        if (art === "walzer" || art === "dackel") for (let q = 1; q < 7; q += 1) { const u = t + q * 0.16, xx = kern.xVon(D, u); fkBoden("glut", xx, 0.022, r, 0.24 - q * 0.014, ROT, (0.95 - q * 0.1) * nah, 0.3); }
        if (art === "kellner") for (let q = 1; q < 4; q += 1) if (r - q * 0.7 > 0.4) fkBoden("pfeil", kern.xVon(D, t + q * 0.2), 0.03, r - 0.25 - q * 0.62, 0.26, ROT, (1 - q * 0.2) * (0.7 + 0.3 * Math.sin(Z * 12 - q)) * nah, 0.2, Math.PI);
      } else if (art === "gast") {
        const G = gastBild(D), nah = clamp(1.6 - r / 17, 0, 1), s = 1 + 0.06 * Math.sin(Z * 6 + D.saat);
        fkBoden("schatten", x, 0.02, r, 0.62, SCHWARZ, 0.7 * fern, false);
        if (!G.hat && !G.weg) {
          const da = S.prosit > 0 || Math.abs(state.bx - D.x) < K.REICH;
          fkBoden("faecher", D.x, 0.03, r, K.REICH * 0.86 * s, da ? [0.75, 1, 0.6] : GOLD, (da ? 1 : 0.8) * nah, 0.45, Z * 0.35, 0.9 * s);
          const plus = Math.min(S.serie + 1 + vor, K.SERIE_BIS), ax = gastX(D, x, r); if (r > 1.6) { fkBild("glut", ax, 2.42, r, 0.7, 0, GOLD, 0.34 * nah, true, 0); zahlBild(plus, ax, 2.42 + 0.05 * Math.sin(Z * 6 + D.saat), r, 0.15 + 0.012 * plus, plus >= 4 ? [1, 0.93, 0.6] : GOLD, nah, 0); vor += 1; }
        }
      } else if (art === "kanone") {
        const u = D.T - t; if (u < K.KA_AN && u > 0) { const a = 1 - u / K.KA_AN; fkBild("glut", D.x - D.s * 0.95, 1.45, r - 0.1, 0.25 + 0.7 * a, 0, ROT, 0.5 + 0.5 * a, true, 0); for (let q = 0; q < 5; q += 1) fkBoden("pfeil", D.x - D.s * (0.9 + q * 0.62), 0.04, r, 0.34, ROT, (0.45 + 0.55 * a) * (0.55 + 0.45 * Math.sin(Z * 14 - q)), 0.2, D.s * Math.PI / 2); }
      } else if (art === "stufen") {
        for (let q = 0; q < 3; q += 1) if (r - q * 0.8 > 0.5) for (const s of [-1.3, 0, 1.3]) fkBoden("pfeil", s, 0.03, r - 0.6 - q * 0.8, 0.34, GOLD, (1 - q * 0.22) * (0.6 + 0.4 * Math.sin(Z * 10 - q)) * clamp(1.5 - r / 18, 0, 1), 0.4, 0);
      }
      if (art === "bar") { const B = kern.zBei(W, D.bis) - z0; for (let q = 0; q < 8; q += 1) { const zz = r + ((B - r) * (q + 0.5)) / 8; if (zz < 0.5) continue; const da = S.x * D.s > K.BAR_X; fkBoden("pfeil", D.s * (K.BAR_X + 0.42), 0.03, zz, 0.42, [0.5, 1, 0.75], (0.35 + 0.5 * Math.max(0, Math.sin(Z * 9 - q * 0.9))) * (da ? 1.2 : 1), 0.45, -D.s * Math.PI / 2); } fkBoden("glut", D.s * 1.7, 0.02, (Math.max(0.6, r) + B) / 2, 1.2, [0.3, 1, 0.65], 0.4, true, 0, Math.max(0.5, (B - r) / 2)); }
      if (art === "buehne") { const B = kern.zBei(W, D.bis) - z0; for (let q = 0; q < 6; q += 1) { const w = q / 6 * TAU - Z * 0.55 * D.s; const zz = (r + B) / 2 + Math.sin(w) * (B - r) * 0.34; if (zz > 0.6) fkBoden("pfeil", Math.cos(w) * 1.9, 0.03, zz, 0.4, GOLD, 0.85, 0.4, w + (D.s > 0 ? Math.PI : 0)); } }
    }
    // Lichtkegel und Schein unter den Leuchtern.
    for (let k = Math.floor(z0 / LEUCHTER); k * LEUCHTER < z0 + WEIT; k += 1) {
      const z = (k + 0.5) * LEUCHTER, r = z - z0, i = saalAn(z); if (r < 0.8) continue;
      const an = clamp((state.aufbau - 0.12 * Math.max(0, r / LEUCHTER)) * 5, 0, 1) * clamp(1.15 - r / 46, 0, 1) * lichtJetzt[0], c = i === 1 ? [0.86, 1, 0.94] : WARM;
      if (i === 3) { for (let q = -2; q <= 2; q += 1) fkBild("glut", q * 1.3, 3.75 + q * q * 0.17, r, 0.55, 0, WARM, 0.4 * an, true, 0); continue; }
      fkBild("glut", 0, 5.3, r - 0.2, 3.1, 0, c, 0.62 * an, true, 0); fkBild("strahl", 0, 2.5, r, 1.9, 0, c, 0.34 * an, true, 0, 2.7);
      for (let q = 0; q < 3; q += 1) { const w = Z * 0.5 + q * 2.1 + k; fkBild("stern", Math.cos(w) * 1.05, 5.05 + 0.3 * Math.sin(w * 1.7), r - 0.3, 0.28 + 0.12 * Math.sin(Z * 7 + q * 2), 0.2, WEISS, 0.8 * an, true, 0); }
    }
    // Die anderen Läufe: ein goldener Schein am Boden, darüber ihr Glas.
    for (const o of state.geister) { const x = o.b / 100, r = 4.4; fkBoden("faecher", x, 0.05, r, 0.4, [0.7, 0.85, 1], 0.5, true, Z); fkBild("glas", x, 1.0, r, 0.17, 0.1 * Math.sin(Z * 3 + x), [0.8, 0.9, 1], 0.6, false, 0); }
    teileMalen(0, z0);
    for (const s of state.schilder) if (!s.tab) { const u = 1 - s.l / s.l0; zahlBild(s.zahl, s.x, s.y + 0.5 * u, Math.max(1.2, s.z - z0), s.s, s.c, u > 0.6 ? (1 - u) / 0.4 : 1, 0); }
  }
  // Die Gäste stehen im Bild etwas neben dem Weg, damit niemand durch sie hindurchgeht.
  function gastX(D, x, r) { const nahe = clamp((9 - r) / 6, 0, 1), dx = x - state.bx; const weg = 0.78 + 0.5 * clamp((2.9 - r) / 1.3, 0, 1); return Math.abs(dx) < weg ? x + (state.bx + (dx < 0 || (dx === 0 && D.s < 0) ? -weg : weg) - x) * nahe : x; }

  function maleWelt() {
    const S = state.S, W = view.cssW, H = view.cssH, st = ruhig() ? 0 : state.stoss * state.stoss;
    const f = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    blick.bz = state.bz; blick.z = state.bz - ZURUECK; blick.t = S.t - (1 - f) * kern.DT; blick.saal = saalAn(blick.bz);
    for (let i = 1; i < 4; i += 1) { const T = kern.SAELE[i][0]; blick.grenzen[i] = T < S.t + 9 ? kern.zBei(S.W, T) : 1e9; }
    blick.leuchte = (Math.floor(blick.z / LEUCHTER) + 0.5) * LEUCHTER - blick.z;
    lichtJetzt[0] = 1; prog = null; koerper.saal = -1;
    const roll = state.wank - state.sway * 0.16 + st * 0.03 * Math.sin(state.zeit * 70), camX = state.bx, camY = AUGE + 0.022 * Math.sin(state.gang * 2) * (state.phase === "bereit" ? 0 : 1) - st * 0.05 * Math.sin(state.zeit * 55), y0 = view.hor + state.nick;
    // 1. Der Saal im Kleinen (jedes zweite Bild).
    bild.n += 1;
    if (bild.n % 2 || bild.n < 3) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bild.env.fb); gl.viewport(0, 0, ENV, ENV); gl.clearColor(0.1, 0.06, 0.03, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      blickSaal(VPE, ENV * 0.42, ENV, ENV, 0.5, 0.62, camX, 1.3, roll, false); huelle(VPE, 2); boden(VPE, 1, 1); koerperMalen(VPE, 2);
      for (let k = Math.floor(blick.z / LEUCHTER); k * LEUCHTER < blick.z + 24; k += 1) { const r = (k + 0.5) * LEUCHTER - blick.z; if (r > 0.4) fkBild("glut", 0, 5.1, r, 2.6, 0, blick.saal === 1 ? [0.9, 1, 0.95] : [1, 0.86, 0.6], 1, true, 0); }
      gl.enable(gl.BLEND); gl.depthMask(false); fkSenden(VPE); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // 2. Von vorn nach hinten: das Tablett (es liegt in der Tiefe ganz vorn),
    //    der Saal, dann derselbe Saal kopfüber und das Parkett halb darüber.
    const N = SAAL[blick.saal].nebel; gl.viewport(0, 0, view.pw, view.ph); gl.clearColor(N[0], N[1], N[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    blickSaal(VP, view.f, W, H, 0.5, y0, camX, camY, roll, false); blickSaal(VPM, view.f, W, H, 0.5, y0, camX, camY, roll, true);
    blickTablett(VPT, state.tabX, state.tabY); gl.depthRange(0, 0.05); tablettFest(f); gl.depthRange(0.05, 1);
    koerperMalen(VP, 0); huelle(VP, 0);
    koerperMalen(VPM, 1); huelle(VPM, 1);
    gl.enable(gl.BLEND); boden(VP, 0.9, 0.7); gl.disable(gl.BLEND);
    flachesImSaal(); gl.enable(gl.BLEND); gl.depthMask(false); fkSenden(VP); gl.depthMask(true); gl.disable(gl.BLEND);
    // 3. Die Gläser.
    gl.depthRange(0, 0.05); tablettGlas(); gl.depthRange(0, 1);
    // 4. Ein Lichtblitz über allem.
    if (state.blitz > 0.01) { VPS.fill(0); VPS[0] = VPS[5] = VPS[10] = VPS[15] = 1; gl.disable(gl.DEPTH_TEST); fkVier("rauch", 0, 0.1, 0, 3.2, 0, 0, 0, 3.2, 0, state.blitzF, state.blitz * (ruhig() ? 0.3 : 0.85), true); gl.enable(gl.BLEND); fkSenden(VPS); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: derselbe Saal, flach gemalt
  // ---------------------------------------------------------------------------
  const FLACH = [["#2b1710", "#1a0f0a", "#c9973f", "#241712"], ["#0a4a3a", "#04261e", "#cfe6de", "#7a4720"], ["#7a4a52", "#2c1e44", "#e8c06a", "#b8ab86"], ["#12245c", "#050a26", "#f0e6d2", "#7a4c2a"]];
  function flachFigur(x, y, s, art, c, arm) {
    // y: der Boden, s: Bildpunkte je Meter.
    const K1 = (cx, cy, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x + cx * s, y - cy * s, rx * s, ry * s, 0, 0, TAU); g.fill(); };
    const dreieck = (cx, b, o, u, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x + (cx - 0.09) * s, y - o * s); g.lineTo(x + (cx + 0.09) * s, y - o * s); g.lineTo(x + (cx + b) * s, y - u * s); g.lineTo(x + (cx - b) * s, y - u * s); g.fill(); };
    g.lineCap = "round";
    if (art === "paar" || art === "walzer") { dreieck(-0.12, 0.13, 1.5, 0, "#1c1c24"); K1(-0.12, 1.68, 0.09, 0.11, "#e3b58e"); K1(-0.12, 1.74, 0.09, 0.07, "#1b1411"); dreieck(0.12, 0.36, 1.4, 0.04, c); K1(0.12, 1.55, 0.085, 0.11, "#ffeedb"); K1(0.13, 1.6, 0.1, 0.09, "#7a2a18"); g.strokeStyle = "#ffeedb"; g.lineWidth = 0.07 * s; g.beginPath(); g.moveTo(x + 0.1 * s, y - 1.3 * s); g.lineTo(x + 0.5 * s, y - 1.48 * s); g.stroke(); } else if (art === "gast") { dreieck(0, 0.3, 1.36, 0.03, c); K1(0, 1.56, 0.09, 0.12, "#ffeedb"); K1(0, 1.62, 0.1, 0.08, "#2a1a14"); g.strokeStyle = "#ffeedb"; g.lineWidth = 0.075 * s; g.beginPath(); g.moveTo(x + 0.12 * s, y - 1.3 * s); g.lineTo(x + (0.2 + arm) * s, y - 1.85 * s); g.stroke(); } else if (art === "kellner") { dreieck(0, 0.14, 0.9, 0, "#1c1c24"); dreieck(0, 0.18, 1.45, 0.8, "#c50f26"); K1(0, 1.65, 0.09, 0.12, "#ffeedb"); K1(0, 1.78, 0.1, 0.05, "#c50f26"); K1(0.28, 1.5, 0.2, 0.09, "#dfe6ea"); } else if (art === "saeule") { g.fillStyle = "#1c4a3a"; g.fillRect(x - 0.2 * s, y - 5.4 * s, 0.4 * s, 5.4 * s); g.fillStyle = "#c50f26"; for (const h of [0.62, 1.0]) g.fillRect(x - 0.24 * s, y - (h + 0.18) * s, 0.48 * s, 0.18 * s); g.fillStyle = "#e0b04a"; g.fillRect(x - 0.27 * s, y - 0.13 * s, 0.54 * s, 0.13 * s); } else if (art === "dackel") { K1(0, 0.36, 0.46, 0.15, "#8a4a20"); K1(0, 0.38, 0.3, 0.16, "#c50f26"); K1(0.5 * c, 0.58, 0.15, 0.13, "#8a4a20"); K1(0.7 * c, 0.54, 0.1, 0.05, "#8a4a20"); }
  }
  function maleFlach() {
    const S = state.S, W = S.W, b = view.cssW, h = view.cssH, z = state.bz, t = S.t, i = saalAnFlach(), Fa = FLACH[i], y0 = h * (view.hor + state.nick), f = view.f, Z = state.zeit;
    blick.bz = z; blick.z = z - ZURUECK; blick.saal = i; g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const wo = (x, y, r) => [b / 2 + ((x - state.bx) / r) * f, y0 + ((AUGE - y) / r) * f];
    g.fillStyle = Fa[1]; g.fillRect(0, 0, b, h); g.save(); g.translate(b / 2, y0); g.rotate(-(state.wank - state.sway * 0.16)); g.translate(-b / 2, -y0);
    // Boden: Bahnen, die auf einen zulaufen; Wände und Pfeiler.
    g.fillStyle = Fa[3]; g.fillRect(-b, y0, 3 * b, h); g.fillStyle = Fa[2]; g.globalAlpha = 0.25; for (let k = Math.ceil(blick.z / 2); k * 2 < blick.z + 40; k += 1) { const r = k * 2 - blick.z; if (r < 0.9) continue; const p = wo(0, 0, r)[1], q = wo(0, 0, r + 0.5)[1]; g.fillRect(-b, q, 3 * b, p - q); } g.globalAlpha = 1;
    for (const s of [-1, 1]) { const p = wo(s * WAND, 0, 1), q = wo(s * WAND, 7.5, 1); g.fillStyle = i === 3 ? Fa[1] : Fa[0]; g.beginPath(); g.moveTo(b / 2, y0); g.lineTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.fill(); }
    for (let k = Math.ceil((blick.z + 40) / PFEILER_D); k * PFEILER_D > blick.z; k -= 1) { const r = k * PFEILER_D - blick.z; if (r < 0.7) continue; for (const s of [-1, 1]) { const p = wo(s * 3.55, 0, r), q = wo(s * 3.55, 6, r), l = (0.5 / r) * f; g.fillStyle = Fa[2]; g.fillRect(p[0] - l / 2, q[1], l, p[1] - q[1]); g.fillStyle = Fa[1]; g.fillRect(p[0] - l * 0.32, q[1], l * 0.64, p[1] - q[1]); } if (k % 2) { const p = wo(0, 5, r), l = (1.1 / r) * f; g.fillStyle = "#ffe9b8"; g.beginPath(); g.ellipse(p[0], p[1], l, l * 0.4, 0, 0, TAU); g.fill(); } }
    ansage.length = 0; for (let k = S.vorn; k < W.dinge.length; k += 1) { const r = kern.zVon(W, W.dinge[k], t, z) + ZURUECK; if (r > 40) break; if (r > 0.45 || W.dinge[k].bis) ansage.push([r, W.dinge[k]]); } ansage.sort((p, q) => q[0] - p[0]);
    for (const [r, D] of ansage) {
      if (D.art === "bar" || D.art === "buehne") { const B = kern.zBei(W, D.bis) - blick.z; if (B < 0.6) continue; const r1 = Math.max(0.6, r); const q = D.art === "bar" ? [[D.s * K.BAR_X, r1], [D.s * 3, r1], [D.s * 3, B], [D.s * K.BAR_X, B]] : [[-2.6, r1], [2.6, r1], [2.6, B], [-2.6, B]]; g.fillStyle = D.art === "bar" ? "rgba(70,230,150,0.55)" : "rgba(240,190,90,0.5)"; g.beginPath(); for (const [x, rr] of q) { const p = wo(x, 0, rr); g.lineTo(p[0], p[1]); } g.fill(); if (D.art === "bar") { g.fillStyle = "#e0b04a"; g.beginPath(); for (const [y, rr] of [[0, r1], [1.05, r1], [1.05, B], [0, B]]) { const p = wo(D.x - D.s * 0.4, y, rr); g.lineTo(p[0], p[1]); } g.fill(); } continue; }
      if (r < 0.45) continue; const x = kern.xVon(D, t), p = wo(x, 0, r), s = f / r;
      if (D.art === "gast") { const G = gastBild(D); if (G.hat || G.weg) continue; const q = wo(D.x, 0, r); g.strokeStyle = Math.abs(state.bx - D.x) < K.REICH ? "#d6ffb0" : "#ffd873"; g.lineWidth = 3; g.beginPath(); g.ellipse(q[0], q[1], K.REICH * 0.8 * s, K.REICH * 0.2 * s, 0, 0, TAU); g.stroke(); const xx = wo(gastX(D, x, r), 0, r); flachFigur(xx[0], xx[1], s, "gast", ["#f2dca0", "#bfe8d2", "#fff3dc"][D.wer % 3], 0.1 * Math.sin(Z * 8)); g.fillStyle = "#ffe08a"; g.font = `900 ${Math.max(11, 0.34 * s)}px system-ui, sans-serif`; g.textAlign = "center"; g.fillText(`+${Math.min(S.serie + 1, K.SERIE_BIS)}`, xx[0], xx[1] - 2.2 * s); continue; }
      if (D.art === "stufen") { for (let q = 0; q < 3; q += 1) { const rr = kern.zBei(W, D.T + q * K.STUFE_DT) - blick.z; if (rr > 0.6) { const a = wo(-2.9, 0.08, rr), c = wo(2.9, 0, rr); g.fillStyle = "#e0b04a"; g.fillRect(a[0], a[1], c[0] - a[0], Math.max(3, c[1] - a[1])); } } continue; }
      if (D.art === "kanone") { g.fillStyle = "#c50f26"; g.beginPath(); g.arc(p[0], p[1] - 0.6 * s, 0.35 * s, 0, TAU); g.fill(); continue; } if (D.art === "charleston") continue;
      g.strokeStyle = "rgba(255,60,40,0.8)"; g.lineWidth = 3; g.beginPath(); g.ellipse(p[0], p[1], (D.r + 0.1) * s, (D.r + 0.1) * 0.25 * s, 0, 0, TAU); g.stroke(); flachFigur(p[0], p[1], s, D.art, D.art === "dackel" ? D.s : "#c50f26");
    }
    g.restore();
    // Das Tablett mit den Gläsern.
    const R = view.tr, X = view.tx + state.tabX, Y = view.ty + state.tabY, q = Math.sin(TAB_W); g.save(); g.translate(X, Y); g.rotate(-state.neig);
    g.fillStyle = "#59646c"; g.beginPath(); g.ellipse(0, 6, R + 3, (R + 3) * q, 0, 0, TAU); g.fill(); g.fillStyle = "#dfe6ea"; g.beginPath(); g.ellipse(0, 0, R, R * q, 0, 0, TAU); g.fill(); g.fillStyle = "#b4bec4"; g.beginPath(); g.ellipse(0, 0, R * 0.9, R * 0.9 * q, 0, 0, TAU); g.fill();
    liste.length = 0; for (const G of S.G) { glasOrt(G, 1); liste.push(G); } liste.sort((a, c) => c.by - a.by); const s = R / 0.312;
    for (const G of liste) glasFlach(G.bx * s, -G.by * s * q - G.bh * s * 0.8, s, G.kx * G.kk, G.art, G.rand);
    g.restore(); for (const L of state.faellt) if (L.tab) glasFlach(X + L.x * s, Y - L.z * s * q - L.y * s * 0.8, s, L.kx * L.kk, L.art, false);
    for (const p of teile) if (p.da && p.tab) { g.fillStyle = "#ffe9a8"; g.globalAlpha = 1 - p.t / p.l; g.beginPath(); g.arc(X + p.x * s, Y - p.z * s * q - p.y * s * 0.8, Math.max(1.2, p.s * s * 0.4), 0, TAU); g.fill(); } g.globalAlpha = 1;
    for (const p of state.schilder) if (p.tab) { g.fillStyle = "#ffe08a"; g.strokeStyle = "#2a0f06"; g.lineWidth = 5; g.lineJoin = "round"; g.font = "900 30px system-ui, sans-serif"; g.textAlign = "center"; const y = Y - p.z * s * q - (p.y + 0.16 * (1 - p.l / p.l0)) * s; g.strokeText(`+${p.zahl}`, X + p.x * s, y); g.fillText(`+${p.zahl}`, X + p.x * s, y); }
    if (state.blitz > 0.02) { g.globalAlpha = state.blitz * 0.4; g.fillStyle = "#fff0c8"; g.fillRect(0, 0, b, h); g.globalAlpha = 1; }
  }
  function glasFlach(x, y, s, k, art, rand) { const r = K.KELCH * s; g.save(); g.translate(x, y); g.rotate(k); g.strokeStyle = rand ? "#ff5040" : "#ffffff"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.stroke(); g.fillStyle = art ? "#ffb3c2" : "#f5b93a"; g.beginPath(); g.moveTo(-r * 0.94, -r * 1.9); g.quadraticCurveTo(-r * 0.8, -r * 1.1, 0, -r); g.quadraticCurveTo(r * 0.8, -r * 1.1, r * 0.94, -r * 1.9); g.fill(); g.fillStyle = art ? "#fff4d8" : "#ffe08a"; g.beginPath(); g.ellipse(0, -r * 1.9, r * 0.94, r * 0.5, 0, 0, TAU); g.fill(); if (art) { g.fillStyle = "#cdeeb0"; g.beginPath(); g.arc(0, -r * 2.3, r * 0.6, 0, TAU); g.fill(); } g.beginPath(); g.ellipse(0, -r * 2.05, r, r * 0.55, 0, 0, TAU); g.stroke(); g.restore(); }
  function saalAnFlach() { let i = 0; while (i < 3 && state.S.t >= kern.SAELE[i + 1][0]) i += 1; return i; }

  // ---------------------------------------------------------------------------
  // Der Ton
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Jedes Glas hat seinen Ton, alle zusammen einen Akkord (C6/9) – wie sie
  // auch aneinanderstossen, es klingt.
  const STIMMUNG = [84, 91, 88, 96, 93, 86, 100, 98, 103, 79, 105, 108];
  const noteVon = (G) => STIMMUNG[G.id % STIMMUNG.length] - (G.art === 1 ? 12 : 0);
  function klingen(G, laut) { ton("champagner.glas", { laut: clamp(laut, 0.06, 1), note: noteVon(G) }, 24); }
  function kulisseAn() {
    kulisseAus();
    klBand = klang()?.kulisse?.("champagner.kapelle", { laut: 0.55 }) || null;
  }
  function kulisseAus() { klBand?.stop(); klBand = null; }
  function klangTakt() {
    if (!klBand) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    // Die Kapelle zieht mit dem Tempo an; beim Charleston legt sie los.
    klBand.setze?.(laeuft ? clamp((kern.tempo(S.t) - 4) / 11 + (S.schlag > 0 || state.charleston ? 0.35 : 0), 0, 1) : 0);
    klBand.laut?.(laeuft ? (state.charleston ? 0.8 : 0.55) : 0);
  }

  // ---------------------------------------------------------------------------
  // Was es zu sehen gibt, wenn etwas geschieht
  // ---------------------------------------------------------------------------
  const BUNT = [[0.9, 0.14, 0.2], [1, 0.82, 0.32], [0.1, 0.72, 0.5], [1, 0.95, 0.85], [0.95, 0.6, 0.7]];
  function schild(zahl, x, y, z, s, c, tab, l = 0.95) { if (state.schilder.length > 10) state.schilder.shift(); state.schilder.push({ zahl, x, y, z, s, c, tab, l, l0: l }); }
  function funkeln(tab, x, y, z, n, kraft, c = WEISS) { for (let i = 0; i < wenige(n); i += 1) teil(tab, "stern", x, y, z, streu(kraft), Math.random() * kraft, streu(kraft), 0.22 + Math.random() * 0.35, (tab ? 0.012 : 0.14) * (0.6 + Math.random()), c, 1, true, 0, 1.6, streu(4)); }
  function konfetti(x, y, z, n, vx, kraft) { for (let i = 0; i < wenige(n); i += 1) teil(0, "konfetti", x, y, z, vx * (0.35 + Math.random()) + streu(kraft), 1.2 + Math.random() * 3.2, streu(1.6) + kern.tempo(state.S.t) * 0.9, 1.6 + Math.random() * 1.4, 0.05 + Math.random() * 0.045, BUNT[i % 5], 1, false, 3.4, 0.7, 6 + Math.random() * 8); }
  function spritzer(x, y, z, n, k = 1) { for (let i = 0; i < wenige(n); i += 1) teil(1, "tropfen", x, y, z, streu(0.5 * k), 0.2 + Math.random() * 0.75 * k, streu(0.35 * k), 0.5 + Math.random() * 0.35, 0.005 + Math.random() * 0.009, WEISS, 1, false, 3.4); }
  function scherben(x, y, z, n, k = 1) { for (let i = 0; i < wenige(n); i += 1) teil(1, "scherbe", x, y, z, streu(0.8 * k), 0.15 + Math.random() * 0.9 * k, streu(0.5 * k), 0.55 + Math.random() * 0.45, 0.008 + Math.random() * 0.016, WEISS, 0.95, false, 3.6, 0, streu(16)); }
  function hinaus(G, vx, vy, vz, vk, art = "faellt") { state.faellt.push({ tab: true, id: G.id, art: G.art, x: G.x, y: G.auf ? HOCH : 0, z: G.y, bx: 0, by: 0, vx, vy, vz, kx: Math.hypot(vx, vz) > 0.01 ? vx / Math.hypot(vx, vz) : 1, kz: Math.hypot(vx, vz) > 0.01 ? vz / Math.hypot(vx, vz) : 0, kk: G.k || 0, vk, dreh: 0, vd: art === "faellt" ? streu(5) : 0, was: art, t: 0, tief: -0.42 - Math.random() * 0.15 }); }
  function luftTakt(dt) {
    for (let i = state.faellt.length - 1; i >= 0; i -= 1) {
      const L = state.faellt[i]; L.t += dt;
      if (L.was === "serviert") {
        // Zum Gast hinauf, in einem Bogen aus dem Bild.
        L.vy += 2.2 * dt; L.vx *= 1 + 2.4 * dt; L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt; L.kk = Math.max(-0.5, L.kk - dt);
        if (Math.random() < dt * 60) teil(1, "stern", L.x, L.y + 0.09, L.z, 0, 0, 0, 0.35, 0.014, GOLD, 0.9, true, 0, 0, 3);
        if (L.t > 0.6) state.faellt.splice(i, 1);
        continue;
      }
      L.vy -= 3.3 * dt; L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt; L.kk += L.vk * dt; L.dreh += L.vd * dt;
      if (Math.random() < dt * 40) spritzer(L.x, L.y + 0.06, L.z, 1, 0.3);
      if (L.y < L.tief) { scherben(L.x, L.y, L.z, 9); spritzer(L.x, L.y, L.z, 7); if (!L.still) ton("champagner.scherben", { laut: 0.75, hoehe: 0.92 + Math.random() * 0.2 }, 70); state.faellt.splice(i, 1); }
    }
  }
  function stossen(G, nx, nz, v) { const V = schauVon(G), k = Math.min(9, 13 * v); V.ux += nx * k; V.uz += nz * k; V.wx += nx * k * 0.7; V.wz += nz * k * 0.7; V.blitz = Math.max(V.blitz, Math.min(1.2, v * 2.4)); }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      const G = e.G;
      if (e.art === "klirr") {
        const { A, B, v } = e; let nx = B.x - A.x, nz = B.y - A.y; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        stossen(A, -nx, -nz, v); stossen(B, nx, nz, v); klingen(v > 0.25 || A.id % 2 ? A : B, 0.1 + v * 1.25);
        if (v > 0.12) { funkeln(1, (A.x + B.x) / 2, 0.1, (A.y + B.y) / 2, v > 0.35 ? 4 : 2, 0.25, [1, 0.96, 0.8]); if (v > 0.4) spritzer((A.x + B.x) / 2, 0.11, (A.y + B.y) / 2, 3, 0.6); }
      } else if (e.art === "lippe") {
        stossen(G, G.nx, G.ny, e.v * 0.6); klingen(G, 0.08 + e.v * 0.7); if (e.v > 0.25) spritzer(G.x, 0.11, G.y, 3, 0.6);
      } else if (e.art === "kippelt") klingen(G, 0.1 + e.v * 0.06);
      else if (e.art === "serviert") {
        const { D, plus, s } = e; gastBild(D).hat = true;
        hinaus(G, s * 0.75, 0.55, 0.05, 0, "serviert"); schild(plus, clamp(G.x + s * 0.05, -0.2, 0.2), 0.16, G.y, 0.034 + plus * 0.005, plus >= K.SERIE_BIS ? [1, 0.95, 0.65] : GOLD, 1);
        funkeln(1, G.x, 0.1, G.y, 5 + plus, 0.35, GOLD); ton("champagner.serviert", { laut: 0.6 + plus * 0.06, note: 72 + [0, 4, 7, 9, 12][plus - 1] }, 40); kids()?.vibrate?.(8);
        state.serieBild = 1;
      } else if (e.art === "vorbei") gastBild(e.D).weg = true;
      else if (e.art === "faellt") {
        const w = Math.hypot(G.nx, G.ny) || 1; hinaus(G, (G.nx / w) * 0.34 + G.vx * 0.4, 0.28, (G.ny / w) * 0.34 + G.vy * 0.4, 5.5);
        state.stoss = Math.max(state.stoss, 0.42); if (state.blitz < 0.2) { state.blitz = 0.24; state.blitzF = ROT; } klingen(G, 0.7); kids()?.vibrate?.(22);
      } else if (e.art === "drauf") { stossen(G, G.vx < 0 ? -1 : 1, 0, 0.2); klingen(G, 0.32); } else if (e.art === "bar") {
        ton("champagner.nachschub", { laut: 0.8 }); state.blitz = Math.max(state.blitz, 0.16); state.blitzF = [0.5, 1, 0.75]; funkeln(1, e.D.s * 0.25, 0.1, 0, 10, 0.4, [0.8, 1, 0.9]);
      } else if (e.art === "stufe") {
        ton("champagner.stufe", { laut: 0.7 + e.k * 0.1, hoehe: 1 + e.k * 0.09 }, 0); state.hubV += 0.55; state.nickV -= 0.42; state.stoss = Math.max(state.stoss, 0.4); for (const q of S.G) { stossen(q, streu(1), streu(1), 0.3); if (Math.random() < 0.6) klingen(q, 0.35); } kids()?.vibrate?.(12);
      } else if (e.art === "schlag") {
        ton("champagner.schlag", { laut: e.n % 2 ? 0.75 : 0.55, hoehe: e.n % 2 ? 1.25 : 1 }, 0); state.beat = 1; state.hubV += 0.2; for (const q of S.G) stossen(q, streu(1), streu(1), 0.12);
      } else if (e.art === "knall") {
        const D = e.D, z = state.S.z; ton("champagner.knall", { laut: 0.95 }, 0); state.stoss = 0.85; state.blitz = 0.7; state.blitzF = [1, 0.85, 0.55]; konfetti(D.s * 1.6, 1.4, z + 0.9, 80, -D.s * 3.4, 1.3); for (const q of S.G) stossen(q, -D.s, 0, 0.5); kids()?.vibrate?.(35);
      } else if (e.art === "prosit") {
        state.prost = 1; state.blitz = 0.55; state.blitzF = [1, 0.88, 0.5]; ton("champagner.prosit", { laut: 0.95 }, 0); for (const q of S.G) { funkeln(1, q.x, 0.11, q.y, 4, 0.4, GOLD); schauVon(q).blitz = 1.4; } for (let i = 0; i < 5; i += 1) konfetti(streu(3), 3 + Math.random() * 2, S.z + 3 + i * 3, 12, 0, 1.4); kids()?.vibrate?.([12, 40, 12]);
      } else if (e.art === "schluss") rundeAus(e);
    }
  }

  // Das Ende: Kracht es, fliegt das Tablett – sonst ist es leer.
  function rundeAus(e) {
    if (state.endet) return;
    const S = state.S; state.endet = state.zeit || 0.001; state.dauer = S.ms; state.grund = e.grund;
    if (e.grund !== "leer") {
      state.stoss = 1; state.blitz = 0.9; state.blitzF = [1, 0.9, 0.7]; state.losgelassen = true; state.hubV = 1.6; state.nickV = 1.1; state.sturz = 0.001;
      ton("champagner.krach", { laut: 1 }, 0); ton("champagner.scherben", { laut: 0.9 }, 0);
      const zu = e.D ? clamp(kern.xVon(e.D, S.t) - S.x, -1, 1) : 0; state.sturzS = zu > 0 ? -1 : 1;
      S.G.forEach((G, i) => { hinaus(G, streu(0.55) - zu * 0.5, 1.0 + Math.random() * 0.7, 0.1 + Math.random() * 0.5, 4 + Math.random() * 7); const L = state.faellt[state.faellt.length - 1]; L.still = i % 3 > 0; L.tief = -0.3 - Math.random() * 0.3; });
      S.G.length = 0; spritzer(0, 0.1, 0, 34, 1.7); funkeln(1, 0, 0.1, 0, 14, 0.9);
      kids()?.vibrate?.([50, 40, 70]);
    } else { state.stoss = Math.max(state.stoss, 0.5); kids()?.vibrate?.([30, 50, 30]); }
    window.setTimeout(() => { if (state.endet) ton("champagner.schluss", { laut: 0.7 }, 0); }, e.grund === "leer" ? 380 : 520);
    klBand?.laut?.(0);
    if (state.phase === "spiel") { clearStep(); stepTimer = window.setTimeout(finish, STURZ_MS); }
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const ENDE = 1;
  const probe = { a: 0, b: 0, c: 0 };
  function schrittTun(S) {
    state.vorX = S.x; state.vorZ = S.z;
    kern.schritt(S, state.ein);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  // Wohin die Hand will: Finger und Maus haben es schon gesagt; Tasten schieben.
  function tastenTakt(dt) {
    if (!tasten.size) { tastenV = 0; return; }
    const r = (tasten.has("r") ? 1 : 0) - (tasten.has("l") ? 1 : 0);
    if (!r) { tastenV = 0; return; }
    if (tastenV * r <= 0) tastenV = r * 2.4;
    tastenV = clamp(tastenV + r * 7 * dt, -4.4, 4.4);
    // Nie weit vor dem Kellner her: So bleibt er stehen, wo man loslässt.
    state.hand = clamp(state.hand + tastenV * dt, Math.max(-K.BREIT, state.S.x - 0.75), Math.min(K.BREIT, state.S.x + 0.75));
  }
  function spielTakt(dt) {
    const S = state.S;
    if (!state.autopilot) tastenTakt(dt);
    state.rest = Math.min(state.rest + dt * 1000, 300);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (S.tick % K.EIN === 0) {
        if (state.autopilot) state.hand = pilot.ziel(S, state.autopilot);
        state.ein = kern.eingabe(state.hand);
        // Die Probe k der Aufzeichnung ist die Eingabe der nächsten 33 ms.
        probe.a = state.ein; probe.b = Math.round(S.x * 100); probe.c = 0;
        gegner?.takt(S.punkte, probe);
      }
      schrittTun(S);
    }
    if (S.aus) state.rest = 0;
  }

  // Was gleich kommt, kündigt sich an – jedes einmal.
  function ansagen() {
    const S = state.S, W = S.W, t = S.t; state.charleston = false;
    for (let k = S.vorn; k < W.dinge.length; k += 1) {
      const D = W.dinge[k], u = D.T - t; if (u > 2.4) break;
      if (D.art === "charleston" && u < 0 && t < D.bis) state.charleston = true;
      if (D.gesagt) continue;
      if (D.art === "dackel" && u < 1.3) { D.gesagt = true; ton("champagner.dackel", { laut: 0.8 }, 0); } else if (D.art === "kanone" && u < K.KA_AN) { D.gesagt = true; ton("champagner.trommel", { laut: 0.7 }, 0); } else if ((D.art === "charleston" || D.art === "buehne") && u < 1.1) { D.gesagt = true; ton("champagner.tusch", { laut: 0.7, hoehe: D.art === "buehne" ? 0.84 : 1 }, 0); } else if (u < 0 && D.art !== "charleston") D.gesagt = true;
    }
    const s = kern.saalBei(t);
    if (s !== state.saal) { if (s > state.saal) { ton(s === 3 ? "champagner.horn" : "champagner.tusch", { laut: 0.75, hoehe: 1.12 }, 0); state.blitz = Math.max(state.blitz, 0.4); state.blitzF = [1, 0.9, 0.62]; } state.saal = s; }
  }

  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet, v = laeuft ? kern.tempo(S.t) : 0;
    state.aufbau += dt * (state.phase === "bereit" ? 1 : 3);
    state.stoss = Math.max(0, state.stoss - dt * 2.6); state.blitz = Math.max(0, state.blitz - dt * 2.6); state.prost = Math.max(0, state.prost - dt * 0.55); state.beat = Math.max(0, state.beat - dt * 4); state.serieBild = Math.max(0, state.serieBild - dt * 3);
    state.gang += dt * v * 1.05;
    // Das Tablett: neigt sich mit der Last und mit jedem Ruck, federt nach.
    const nz = clamp(-S.neig * 0.075 + (laeuft ? S.a : 0) * 0.0065 - S.zug * 0.042, -0.3, 0.3);
    for (let i = 0; i < 3; i += 1) { const h = dt / 3; state.neigV += ((nz - state.neig) * 420 - state.neigV * 24) * h; state.neig += state.neigV * h; state.hubV += (-state.hub * 330 - state.hubV * 14) * h; state.hub += state.hubV * h; state.nickV += (-state.nick * 260 - state.nickV * 15) * h; state.nick += state.nickV * h; }
    const a = 1 - Math.exp(-dt * 7); state.wank += ((laeuft ? S.v * 0.013 : 0) - state.wank) * a; state.sway += ((ruhig() ? 0.4 : 1) * S.schwank * 0.45 - state.sway) * a;
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) { state.schilder[i].l -= dt; if (state.schilder[i].l <= 0) state.schilder.splice(i, 1); }
    if (state.sturz) state.sturz += dt;
    if (laeuft) ansagen();
    // Goldstaub in der Luft, auf Deck Funken der Lichterketten.
    if (bild.ok && Math.random() < dt * (ruhig() ? 4 : 16)) teil(0, "glut", state.bx + streu(3.4), 0.4 + Math.random() * 3.6, S.z + 3 + Math.random() * 14, streu(0.15), 0.12 + Math.random() * 0.15, 0, 2.4, 0.03 + Math.random() * 0.04, kern.saalBei(S.t) === 1 ? [0.85, 1, 0.92] : GOLD, 0.8, true);
    schauTakt(dt); teileTakt(dt); luftTakt(dt);
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Aufzeichnung noch bis zur Tafel weiter: So sieht
    // man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; probe.c = ENDE; gegner?.takt(state.punkte, probe); }
    nebenbei(dt);
    klangTakt();
  }
  // Wo der Kellner im Bild ist: zwischen den beiden letzten Schritten; das
  // Tablett eilt der Hand sofort voraus, der Körper kommt nach.
  function orteSetzen() {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus, f = laeuft ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    state.bx = state.vorX + (S.x - state.vorX) * f; state.bz = state.vorZ + (S.z - state.vorZ) * f;
    const vor = laeuft ? clamp(state.hand - state.bx, -0.9, 0.9) : 0;
    state.tabX = vor * view.tr * 0.42 + (state.phase === "bereit" ? Math.sin(state.zeit * 0.9) * 5 : 0);
    state.tabY = Math.abs(Math.sin(state.gang)) * -view.tr * 0.022 - state.hub * 40;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }

  // Für Neue: ein Wort an Ort und Stelle, beim ersten Mal.
  const WORT = { gast: "Nah vorbei!", paar: "Ausweichen!", bar: "Neue Gläser", dackel: "Dackel!", saeule: "Ausweichen!", walzer: "Sie tanzen quer!", stufen: "Stufen: ruhig halten", becher: "Eisbecher kippt leicht", charleston: "Charleston: ruhig halten", buehne: "Drehbühne: gegenlenken", kanone: "Konfettikanone!" };
  function worteMalen() {
    const S = state.S, W = S.W, da = new Set(); let gemalt = false, vorX = -999, vorY = 0;
    for (let k = S.vorn; k < W.dinge.length; k += 1) {
      const D = W.dinge[k], u = D.T - S.t; if (u > 2.6) break; const was = D.wie === "becher" ? "becher" : D.art;
      if (u < 0.12 || da.has(was) || !WORT[was] || (state.gelesen[was] ?? D.nr) !== D.nr) continue; da.add(was); state.gelesen[was] = D.nr;
      const r = kern.zVon(W, D, S.t, state.bz) + ZURUECK, p = saalPunkt(D.art === "bar" ? D.s * 1.7 : kern.xVon(D, S.t), was === "gast" ? 2.95 : D.art === "dackel" ? 1.0 : D.r ? 2.1 : 1.2, Math.max(1.6, r)), a = clamp((2.6 - u) * 4, 0, 1) * clamp((u - 0.12) * 6, 0, 1);
      g.globalAlpha = a; const px = Math.round(clamp(view.cssW * 0.042, 15, 21)); g.font = `800 ${px}px 'Avenir Next', 'Futura', system-ui, sans-serif`; const b = g.measureText(WORT[was]).width + px * 1.3, x = clamp(p.x, b / 2 + 8, view.cssW - b / 2 - 8); let y = clamp(p.y, 70, view.cssH * 0.5);
      if (Math.abs(x - vorX) < view.cssW * 0.5 && Math.abs(y - vorY) < px * 2.2) y = vorY + (y > vorY && vorY + px * 2.3 < view.cssH * 0.5 ? 2.2 : -2.2) * px; vorX = x; vorY = y;
      g.fillStyle = D.r || D.art === "kanone" ? "rgba(150,12,26,0.94)" : "rgba(14,52,40,0.94)"; g.strokeStyle = "#f3cf78"; g.lineWidth = 2; g.beginPath(); g.rect(x - b / 2, y - px * 0.95, b, px * 1.9); g.fill(); g.stroke(); g.fillStyle = "#fff6dc"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(WORT[was], x, y + 1); g.globalAlpha = 1; gemalt = true;
    }
    return gemalt;
  }

  function zeichnen() {
    if (!state.S || !view.pw) return;
    orteSetzen();
    // Die anderen Läufe. Wem gerade zugeschaut wird, der ist kein Geist.
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((geist) => { if (geist.ziel) return; state.geister.push(geist); });
    if (bild.ok && gl && !gl.isContextLost()) maleWelt();
    if (!bild.ok) { blickSaal(VP, view.f, view.cssW, view.cssH, 0.5, view.hor, state.bx, AUGE, 0, false); maleFlach(); hudLeer = false; } else if (!hudLeer) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); hudLeer = true; }
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (state.neuling && state.phase === "spiel" && !state.endet && worteMalen()) hudLeer = false;
    if (state.geister.length) { window.LernappGeist.namen(g, state.geister.map((o) => { const p = saalPunkt(o.b / 100, 1.35, 4.4); return { ...o, sx: p.x, sy: p.y, weit: "" }; }), { breit: view.cssW, hoch: view.cssH }); hudLeer = false; }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seinem eigenen Saal: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit denselben Saal, und jeder
  // Schritt entsteht neu – mit genau den Bewegungen von damals.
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
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 300) {
      if (S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        if (o) {
          // Damals war hier Schluss – auch wenn dieser Lauf hier noch ginge
          // (eine sehr lange Aufzeichnung ist dünner).
          if (Math.round(o.c) & ENDE) { S.aus = true; rundeAus({ grund: "leer" }); break; }
          state.ein = Math.round(o.a);
        }
      }
      schrittTun(S);
      n += 1;
    }
    state.hand = S.ziel1;
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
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
    gegner?.los();
    kulisseAn();
    // Der erste Griff: Alle Gläser klingen kurz an.
    state.S.G.forEach((G, i) => { stossen(G, streu(1), streu(1), 0.22); window.setTimeout(() => klingen(G, 0.35), i * 45); });
    state.hubV += 0.25;
    kids()?.vibrate?.(8);
  }

  let promptEl = null;
  function buildPlatz() {
    const platz = shell.el("div", "cha-platz");
    feld = shell.el("div", "cha-feld");
    if (!canvas) grafikStarten();
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      S, phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, rest: 0, hand: 0, ein: 0, vorX: 0, vorZ: 0, bx: 0, bz: 0,
      neig: 0, neigV: 0, wank: 0, stoss: 0, hub: 0, hubV: 0, nick: 0, nickV: 0, tabX: 0, tabY: 0, gang: 0, sway: 0, blitz: 0, prost: 0, beat: 0, serieBild: 0,
      saal: 0, charleston: false, sturz: 0, sturzS: 1, losgelassen: false, gelesen: {}, geister: [],
      aufbau: ersteRunde && !ruhig() && !zuschauer?.lauf ? 0 : 3,
      neuling: !((Number(store.read()?.runs) || 0) >= 3),
    });
    ersteRunde = false;
    state.schilder.length = 0; state.faellt.length = 0; state.schau.clear();
    for (const t of teile) t.da = false;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    tasten.clear(); tastenV = 0; zeiger.id = null;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt cha-prompt", `${state.beruehrung ? "Wisch" : "Lenk mit Maus oder ← →"} nach links und rechts: Wer die Hand hebt, nimmt sich ein Glas. Lass keins fallen und remple niemanden an!`);
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    messen();
    orteSetzen();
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
  const GRUND = { leer: "Das letzte Glas ist gefallen", paar: "Mit einem Tanzpaar zusammengestossen", walzer: "Mit einem Walzerpaar zusammengestossen", saeule: "In eine Säule gelaufen", kellner: "Mit einem Pagen zusammengestossen", dackel: "Über den Dackel gestolpert" };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const S = state.S, punkte = state.punkte;
    // Die Aufzeichnung reicht bis zur Tafel – auch wenn das Gerät am Schluss
    // kaum Bilder malte: Beim Zuschauen sieht man das Tablett gleich lange fallen.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + STURZ_MS); probe.c = ENDE; gegner?.takt(punkte, probe); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam: die Gläser und was die
    // Serie dazugab. Darunter, woran es endete, und wie lange es ging.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.serviert} ${S.serviert === 1 ? "Glas" : "Gläser"} serviert`, punkte: S.serviert },
        { was: "Serien ohne Scherben", punkte: S.bonus },
      ],
      detail: [GRUND[state.grund], `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const zeiger = { id: null, x: 0, maus: false, versatz: 0 };
  const tasten = new Set();
  let tastenV = 0;
  // Meter je Bildpunkt: Der ganze Saal liegt in gut der halben Schirmbreite.
  const proPunkt = () => (2 * K.BREIT) / (0.62 * Math.min(view.cssW, 520));
  const ausMaus = (x) => ((x - view.cssW / 2) / Math.min(view.cssW * 0.42, view.cssH * 0.5)) * K.BREIT;
  const handSetzen = (x) => { state.hand = clamp(x, -K.BREIT, K.BREIT); };
  const imFeld = (event) => event.clientX - (feld ? feld.getBoundingClientRect().left : 0);

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Champagner",
    area: "geschwindigkeit",
    accent: "#D9A441",
    accentDark: "#6b4712",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "champagneTray", fassung: "c1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "champagneTray", host, art: "tempo", fassung: "c1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }
  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    const x = imFeld(event);
    zeiger.id = event.pointerId; zeiger.x = x; zeiger.maus = event.pointerType === "mouse";
    tasten.clear();
    // Die Maus führt das Tablett dahin, wo sie ist – ohne Sprung am Anfang.
    if (zeiger.maus) zeiger.versatz = state.hand - ausMaus(x);
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  window.addEventListener("pointermove", (event) => {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !canvas) return;
    const x = imFeld(event);
    if (event.pointerType === "mouse") {
      if (!zeiger.maus || tasten.size) { zeiger.maus = true; tasten.clear(); zeiger.versatz = state.hand - ausMaus(x); }
      zeiger.versatz *= Math.max(0, 1 - Math.abs(x - zeiger.x) / 160);
      zeiger.x = x; handSetzen(ausMaus(x) + zeiger.versatz);
      return;
    }
    if (event.pointerId !== zeiger.id) return;
    // Alle Zwischenlagen zusammen: Kein Weg des Fingers geht verloren.
    handSetzen(state.hand + (x - zeiger.x) * proPunkt()); zeiger.x = x;
  });
  const fingerWeg = (event) => { if (event.pointerId === zeiger.id && event.pointerType !== "mouse") zeiger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.id = null; tasten.clear(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const TASTE = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r" };
  document.addEventListener("keydown", (event) => {
    const t = TASTE[event.key];
    if (!t && event.key !== " ") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    zeiger.maus = false;
    if (t) tasten.add(t);
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => { const t = TASTE[event.key]; if (t) tasten.delete(t); });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Saal als Text: was in den ersten Sekunden kommt – für die Prüfung
  // «derselbe Saal».
  function kursText(sek = 60) {
    const W = state.S.W;
    kern.weltBis(W, sek);
    return W.dinge.filter((D) => D.T < sek).map((D) => `${D.T.toFixed(2)} ${D.art} ${D.x.toFixed(2)}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappChampagner = {
    K, kern, state, view, bild, takt, zeichnen, losGehts, kursText, pilot,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; view.cssW = 0; messen(); },
  };
})();
