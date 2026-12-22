/*
 * drachenkampf.js – Drachenkampf.
 * ---------------------------------------------------------------------------
 * Uttarayan, das Drachenfest: Auf den Dächern steht die ganze Stadt, und am
 * Himmel kämpfen Hunderte Drachen – mit ihren Schnüren. Man steht unten auf
 * einer Terrasse und hält die Spule. Es gibt nur eine Eingabe:
 *
 *   halten      Die Schnur ist straff: Der Drachen schiesst dorthin, wohin
 *               seine Nase gerade zeigt, je länger, desto schneller.
 *   loslassen   Die Schnur ist locker: Er dreht sich um sich selbst und sinkt.
 *
 * Fliegt der straffe Drachen durch eine fremde Schnur, ist sie gekappt: ein
 * Punkt, jede weitere im selben Zug einer mehr. Fährt ein roter Drachen durch
 * die eigene Schnur, ist sie ab, und die Runde ist aus; ebenso auf den Dächern
 * und an einem Vogel. Man bewacht also beides: die Nase oben und die Schnur
 * darunter. Aus dem Bild fliegen geht nicht, dort ist die Schnur zu Ende und
 * zieht ihn herum. Wer einen Gekappten im Trudeln einfängt, bekommt zwei
 * Punkte dazu.
 *
 * Was kommt, hängt nur an Saat und Spielzeit (kernBauen, PROGRAMM): stehende
 * Drachen, Kreiser, der Jäger (er zittert und zeigt mit einer roten Linie,
 * wohin er stösst), Böen, Zwillinge an einer Schnur, Tauben, der rote Kreiser,
 * Laternenketten (nur zwischen den Lampions zu kappen), der Meisterdrachen mit
 * drei Schnüren und der Milan. Jedes Neue kommt zuerst allein.
 *
 * Gerechnet wird in festen Schritten von 11 ms; drei Schritte sind eine Probe
 * der Aufzeichnung (geist.js): a, b, wo der Drachen ist, c, in welchen der drei
 * Schritte gezogen wurde (Bits 1, 2, 4), dazu 8, wenn hier Schluss war. Wer
 * einen Lauf anschaut, sieht ihn aus Saat und Eingabe Schritt für Schritt neu
 * entstehen.
 *
 * Das Bild ist ein Blockdruck, der lebt. Gemalt wird jede Druckform nur einmal
 * und nur in fünf reinen Farben: Rot, Grün, Blau, Weiss, Schwarz. Sie stehen
 * für fünf Druckfarben, und welche das gerade sind, sagt die Tageszeit: Ein
 * kurzer Shader mischt sie je Bildpunkt (FARBE_FRAG). So wandert der ganze
 * Himmel mit der Stadt von Safran über Magenta bis Indigo, ohne dass etwas neu
 * gemalt würde. Ohne WebGL zeichnet dieselbe Szene, einfacher, auf eine
 * gewöhnliche Leinwand.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "drachenkampf") return;

  const host = document.querySelector("#dra-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: eine einzige Zahl je Runde, daraus entsteht der ganze Himmel.
  // Funken, Papierfetzen und Flackern nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("kiteFight") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: der eigene Drachen, seine Schnur, die fremden und was sonst am
  // Himmel ist – ohne Bild und ohne Ton. x nach rechts, y nach oben, in
  // Einheiten; die Hand mit der Spule ist bei (0, HAND_Y). Gerechnet wird in
  // festen Schritten von 11 ms, drei davon sind eine Probe der Aufzeichnung.
  // Die einzige Eingabe je Schritt: gezogen oder nicht.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 11, EIN: 3,
      HAND_Y: 190,                // die Hand mit der Spule
      START_Y: 700,               // hier steht der Drachen zu Beginn
      MITTE_Y: 690, HALB_X: 455, HALB_Y: 540, ECKE: 300,   // so weit reicht die Schnur
      DREH: 4.3,                  // so schnell dreht er sich an lockerer Schnur (Bogenmass je s)
      V0: 430, V_MAX: 1120, V_ZEIT: 0.5,   // straff: Tempo zu Beginn, höchstens, wie rasch
      KETTE: 0.6,                 // so lange nach dem letzten Schnitt zählt der nächste noch dazu
      SCHARF: 0.12,               // so lange muss sie straff sein, bis sie schneidet
      POLSTER: 0.8,                // so viel davon bleibt nach dem Anfang
      BRISE: 50,
      SINK: 66,                   // an lockerer Schnur sinkt er so schnell
      R_KAPP: 22,                 // so nah an der fremden Schnur ist gekappt
      R_RAMM: 46,                 // … und so nah am fremden Drachen auch
      R_FANG: 74,                 // so nah an einem trudelnden: eingefangen
      R_LEIB: 24,                 // der eigene Drachen, für Dächer und Vögel
      R_JAEGER: 30, R_MEISTER: 74, R_TAUBE: 12, R_MILAN: 30, R_LAMPE: 21,
      WERT: { steh: 1, kreis: 1, zwilling: 1, tukkal: 5, jaeger: 3, saeger: 3, meister: 1 },
      MEISTER_PLUS: 10, FANG: 2,
      VORSPRUNG: 6,               // so viele Sekunden steht die Welt voraus
      ...Z,
    };
    const TAU = Math.PI * 2;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const weich = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
    const fein = (v) => Math.round(v * 1024) / 1024;     // damit jedes Gerät gleich rechnet
    const dreh = (a) => a - TAU * Math.round(a / TAU);
    const DT = K.TAKT_MS / 1000;

    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Die Stadt: immer dieselbe. Flache Dächer als [x0, x1, Höhe], dazu eine
    // Baumkrone und eine Kuppel – so hoch, wie sie gemalt sind.
    const DAECHER = [
      [-9000, -408, 214], [-408, -318, 168], [-318, -216, 146], [-216, -138, 206], [-138, 128, 78],
      [128, 214, 168], [214, 340, 128], [340, 392, 312], [392, 9000, 196],
    ];
    const RUND = [[-362, 206, 66], [-177, 214, 42]];     // Baum, Kuppel: x, y, Halbmesser
    function boden(x) {
      let h = 0;
      for (const d of DAECHER) if (x >= d[0] && x < d[1]) { h = d[2]; break; }
      for (const r of RUND) { const d = x - r[0]; if (Math.abs(d) < r[2]) h = Math.max(h, r[1] + Math.sqrt(r[2] * r[2] - d * d)); }
      return h;
    }

    // -----------------------------------------------------------------------
    // Was wann kommt. Alles hängt an Saat und Spielzeit, nie daran, wie
    // jemand spielt. Neues kommt zuerst allein, an fester Stelle.
    // -----------------------------------------------------------------------
    const schwere = (t) => 1 - Math.exp(-t / 48);
    const warnung = (t) => 1.5 + 1.1 * Math.exp(-Math.max(0, t - 13) / 40);   // so lange zielt ein Jäger
    const stossTempo = (t) => lerp(800, 1600, 1 - Math.exp(-Math.max(0, t - 13) / 70));

    function neueWelt(saat) {
      const s = saat >>> 0;
      return {
        saat: s, bis: 0, nr: 0, beute: [], jaeger: [], boeen: [], tauben: [], milane: [], meister: [],
        spiegel: wuerfel(s ^ 0x51ED27)() < 0.5 ? -1 : 1,
        rB: wuerfel(s ^ 0x1B873593), rG: wuerfel(s ^ 0x2545F491), tB: 0, nB: 0, tG: 13.5, nG: 0, war: {}, zuletzt: "", meisterAb: 0,
      };
    }
    const meisterDa = (W, t) => W.meister.some((m) => t > m.t0 - 1 && t < m.t1);

    // Ein fremder Drachen, der nur Beute ist. ax, ay: wo seine Schnur endet.
    function beute(W, art, t0, dauer, x, y, ax, o = {}) {
      const r = W.rB;
      const f = { id: (W.nr += 1), art, t0, t1: t0 + dauer, x, y, ax, ay: Math.abs(ax) > 470 ? 200 : boden(ax) + 40, saat: r(), farbe: Math.floor(r() * 7), muster: Math.floor(r() * 6), r: 0, w: 0, ...o };
      W.beute.push(f);
      return f;
    }
    function platz(W, t0, dauer, unten = 560, oben = 1090) {
      const r = W.rB;
      let best = null, wert = -1e9;
      for (let i = 0; i < 7; i += 1) {
        const x = (r() * 2 - 1) * 385, y = lerp(unten, oben, r());
        let nah = 420;
        for (const f of W.beute) if (f.t1 > t0 && f.t0 < t0 + dauer) nah = Math.min(nah, Math.hypot((f.x - x) * 1.35, f.y - y));
        if (nah > wert) { wert = nah; best = { x, y }; }
      }
      return best;
    }
    const anker = (r, x) => { const q = r(); const seite = r() < 0.5 ? -1 : 1; return q < 0.45 ? clamp(x + seite * (60 + 170 * r()), -640, 640) : q < 0.8 ? clamp(x + seite * (260 + 200 * r()), -760, 760) : Math.sign(x || seite) * (640 + 240 * r()); };

    function naechsteBeute(W) {
      const t = W.tB, n = W.nB, r = W.rB, sp = W.spiegel;
      W.nB += 1;
      const k = schwere(t);
      if (n < 3) {
        // Die ersten drei stehen schon da: links, rechts und oben – wohin
        // die Nase auch zeigt, ist fast immer eine Schnur.
        const S0 = [[-300, 800, -420], [290, 900, 470], [40, 1080, 250]][n];
        beute(W, "steh", -2, 15 + n * 2, sp * S0[0], S0[1], sp * S0[2], { farbe: [0, 2, 4][n], muster: n });
        W.tB = n < 2 ? 0 : 3.2;
        return;
      }
      const dauer = lerp(12, 8.5, k);
      let art = "steh";
      const q = r();
      if (n === 5) art = "kreis";
      else if (t > 28 && !W.zwilling) { art = "zwilling"; W.zwilling = true; }
      else if (t > 44 && !W.tukkal) { art = "tukkal"; W.tukkal = true; }
      else if (n > 5) {
        if (t > 46 && q < 0.17) art = "tukkal";
        else if (t > 29 && q < 0.36) art = "zwilling";
        else if (q < 0.66) art = "kreis";
      }
      const p = platz(W, t, dauer, art === "zwilling" ? 700 : art === "tukkal" ? 840 : 540, art === "kreis" ? 980 : 1090);
      const o = {};
      let ax = anker(r, p.x);
      if (art === "kreis") { o.r = lerp(80, 125, r()); o.w = (r() < 0.5 ? -1 : 1) * lerp(1.1, 2.2, k) * (0.85 + 0.3 * r()); p.x = clamp(p.x, -300, 300); }
      if (art === "tukkal") { ax = clamp(p.x + (r() * 2 - 1) * 200, -420, 420); o.lampen = 3 + (t > 80 ? 1 : 0); }
      if (art === "zwilling") ax = clamp(p.x + (r() * 2 - 1) * 260, -520, 520);
      beute(W, art, t, art === "tukkal" ? dauer + 3 : dauer, p.x, p.y, ax, o);
      let pause = lerp(2.0, 0.92, k) * (0.8 + 0.4 * r());
      if (meisterDa(W, t)) pause *= 1.5;
      W.tB = t + pause;
    }

    // Was gefährlich ist, kommt der Reihe nach: zuerst dieses Programm – jedes
    // Neue allein, das erste Mal langsam –, danach gemischt und immer dichter.
    const PROGRAMM = [
      [13.5, "jaeger"], [20.5, "jaeger"], [28.5, "boee"], [34, "tauben"], [40.5, "saeger"], [50.5, "jaeger"], [56, "boee"],
      [62, "meister"], [83, "milan"], [89, "jaeger"], [95, "tauben"], [99.5, "paar"],
    ];
    const pauseBei = (t) => lerp(5, 1.7, 1 - Math.exp(-Math.max(0, t - 100) / 45));
    function gefahrNeu(W, t, was) {
      const r = W.rG, k = schwere(t), erste = !W.war[was];
      W.war[was] = (W.war[was] || 0) + 1;
      const seite = r() < 0.5 ? -1 : 1;
      const jaeger = (s, spaeter, stoesse) => W.jaeger.push({ id: (W.nr += 1), art: "jaeger", t0: t + spaeter, x: s * lerp(340, 425, r()), y: lerp(800, 1070, r()), ax: s * lerp(600, 800, r()), ay: 200, stoesse, ziel: [r(), r(), r(), r()], saat: r(), extra: erste ? 0.45 : 0 });
      if (was === "jaeger") jaeger(erste ? W.spiegel : seite, 0, erste ? 1 : t < 110 ? 2 : 3);
      else if (was === "paar") { jaeger(seite, 0, 2); jaeger(-seite, 0.7, 2); }
      else if (was === "saeger") {
        // Der rote Kreiser: Er zieht seinen Kreis, und der Kreis schneidet.
        W.jaeger.push({ id: (W.nr += 1), art: "saeger", t0: t, t1: t + (erste ? 9 : 10.5), x: seite * lerp(170, 270, r()), y: lerp(720, 900, r()), r: lerp(105, 145, r()), w: (r() < 0.5 ? -1 : 1) * lerp(1.7, 3.0, k), ax: seite * lerp(620, 780, r()), ay: 200, saat: r() });
      } else if (was === "boee") {
        const warn = erste ? 1.9 : 1.35;
        W.boeen.push({ t0: t, tA: t + warn, tE: t + warn + lerp(2.4, 3.6, r()), dir: seite, kraft: lerp(230, 430, k) });
      } else if (was === "tauben") {
        W.tauben.push({ id: (W.nr += 1), t0: t, tA: t + (erste ? 2.1 : 1.4), dir: seite, y: lerp(520, 900, r()), hub: (erste ? 0.4 : 1) * lerp(30, 85, r()), v: erste ? 290 : lerp(330, 510, k), n: (erste ? 3 : 4) + Math.floor(r() * 2) + (t > 90 ? 2 : 0), saat: r() * TAU });
      } else if (was === "milan") {
        W.milane.push({ id: (W.nr += 1), t0: t, t1: t + 12, x: seite * lerp(40, 190, r()), y: lerp(720, 930, r()), a: lerp(150, 220, r()), b: lerp(70, 120, r()), w: seite * lerp(0.75, 1.15, k), saat: r() * TAU });
      } else if (was === "meister") {
        W.meister.push({ id: (W.nr += 1), art: "meister", t0: t, t1: t + 19, x: seite * 270, y: 1060, ziel: Array.from({ length: 8 }, () => r()), nr: W.war.meister, saat: r() });
        W.meisterAb = t + 19;
      }
    }
    function naechsteGefahr(W) {
      const t = W.tG, n = W.nG, r = W.rG;
      W.nG += 1;
      if (n < PROGRAMM.length) {
        gefahrNeu(W, t, PROGRAMM[n][1]);
        W.tG = n + 1 < PROGRAMM.length ? PROGRAMM[n + 1][0] : t + 5.5;
        return;
      }
      // Danach: alles, was man nun kennt, nie zweimal dasselbe hintereinander –
      // und alle fünfzig Sekunden der Meister, dazwischen immer dichter.
      if (t > W.meisterAb + 31) { gefahrNeu(W, t, "meister"); W.zuletzt = "meister"; W.tG = t + lerp(9, 5, clamp((t - 110) / 90, 0, 1)); return; }
      const q = r(), paar = clamp((t - 90) / 100, 0.1, 0.5);
      let was = q < 0.42 ? (r() < paar ? "paar" : "jaeger") : q < 0.6 ? "tauben" : q < 0.76 ? "saeger" : q < 0.9 ? "boee" : "milan";
      if (was === W.zuletzt) was = was === "jaeger" ? "saeger" : "jaeger";
      W.zuletzt = was;
      gefahrNeu(W, t, was);
      W.tG = t + pauseBei(t) * (0.85 + 0.3 * r());
    }

    function weltBis(W, t) {
      while (W.bis < t) {
        W.bis += 1;
        while (W.tG < W.bis) naechsteGefahr(W);
        while (W.tB < W.bis) naechsteBeute(W);
      }
      // Was längst vorbei ist, kann weg.
      const alt = W.bis - K.VORSPRUNG - 24;
      if (alt > 0) for (const n of ["beute", "jaeger", "boeen", "tauben", "milane", "meister"]) while (W[n].length && (W[n][0].t1 || W[n][0].tE || W[n][0].t0 + 18) < alt) W[n].shift();
    }

    // Der Wind zur Zeit t (Einheiten je Sekunde, quer) und wie stark (0 … 1).
    // Eine leichte Brise weht immer, mal so, mal so – die Fähnchen zeigen sie.
    function windBei(W, t) {
      let v = K.BRISE * weich((t - 5) / 6) * Math.sin(t * 0.52 + (W.saat % 628) / 100) * (0.75 + 0.25 * Math.sin(t * 0.31 + W.saat % 7));
      for (const b of W.boeen) if (t > b.tA && t < b.tE) v += b.dir * b.kraft * weich((t - b.tA) / 0.35) * weich((b.tE - t) / 0.5);
      return v;
    }

    // Wo ein Beutedrachen zur Zeit t ist: Er steigt von seinem Anker auf,
    // steht im Wind oder kreist und wird am Schluss eingeholt.
    function beuteOrt(W, f, t, aus) {
      const s = f.saat * TAU, wind = windBei(W, t);
      let x = f.x + Math.sin(t * 1.1 + s) * 13 + Math.sin(t * 2.7 + s * 2) * 4 + wind * 0.16;
      let y = f.y + Math.sin(t * 1.7 + s * 3) * 9 - Math.abs(wind) * 0.05;
      if (f.r) { x += Math.cos(f.w * t + s) * f.r; y += Math.sin(f.w * t + s) * f.r * 0.8; }
      const an = f.t0 < 0 ? 1 : weich((t - f.t0) / 1.1), ab = weich((f.t1 - t) / 1.0), k = Math.min(an, ab);
      aus.x = lerp(f.ax, x, k); aus.y = lerp(f.ay, y, k); aus.k = k;
      return aus;
    }
    function taubeOrt(v, i, t, aus) {
      const weg = -640 + v.v * (t - v.tA) - i * 62 - (i % 2) * 22;
      aus.x = v.dir * weg;
      aus.y = v.y + v.hub * Math.sin(weg * 0.0062 + v.saat) + ((i % 3) - 1) * 40 + 10 * Math.sin(t * 3 + i * 2.1);
      return aus;
    }
    function milanOrt(m, t, aus) {
      const k = Math.min(weich((t - m.t0) / 2.2), weich((m.t1 - t) / 2.2)), w = m.w * (t - m.t0) + m.saat;
      aus.x = m.x + Math.cos(w) * m.a; aus.y = lerp(1420, m.y + Math.sin(w) * m.b, k); aus.w = w;
      return aus;
    }

    // Eine Schnur von (ax, ay) nach (bx, by): eine Kurve mit Durchhang. d ist
    // der Durchhang (Anteil der Länge). Ort bei u = 0 … 1.
    function schnurOrt(ax, ay, bx, by, d, u, aus) {
      const l = Math.hypot(bx - ax, by - ay), cx = (ax + bx) / 2, cy = (ay + by) / 2 - l * d * 2, v = 1 - u;
      aus.x = v * v * ax + 2 * v * u * cx + u * u * bx;
      aus.y = v * v * ay + 2 * v * u * cy + u * u * by;
      return aus;
    }
    // Kürzester Abstand² zweier Strecken; TREFF.s ist die Lage auf der zweiten.
    const TREFF = { s: 0, x: 0, y: 0 };
    function strecken(ax, ay, bx, by, cx, cy, dx, dy) {
      const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
      const nn = rx * sy - ry * sx;
      if (Math.abs(nn) > 1e-9) {
        const u = ((cx - ax) * sy - (cy - ay) * sx) / nn, v = ((cx - ax) * ry - (cy - ay) * rx) / nn;
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) { TREFF.s = v; TREFF.x = ax + rx * u; TREFF.y = ay + ry * u; return 0; }
      }
      let best = 1e18;
      const probe = (px, py, qx, qy, wx, wy, auf) => {
        const l = wx * wx + wy * wy, k = l > 0 ? clamp(((px - qx) * wx + (py - qy) * wy) / l, 0, 1) : 0;
        const d = (qx + wx * k - px) ** 2 + (qy + wy * k - py) ** 2;
        if (d < best) { best = d; TREFF.s = auf < 0 ? k : auf; TREFF.x = auf < 0 ? qx + wx * k : px; TREFF.y = auf < 0 ? qy + wy * k : py; }
      };
      probe(ax, ay, cx, cy, sx, sy, -1); probe(bx, by, cx, cy, sx, sy, -1);
      probe(cx, cy, ax, ay, rx, ry, 0); probe(dx, dy, ax, ay, rx, ry, 1);
      return best;
    }
    // Wie nah eine Bewegung an eine Schnur kommt (Anker → Drachen); u0 … u1:
    // welcher Teil davon zählt. TREFF.s: die Lage auf der Schnur.
    const PA = { x: 0, y: 0 }, PB = { x: 0, y: 0 };
    function schnurNah(x0, y0, x1, y1, ax, ay, bx, by, d, u0 = 0, u1 = 1) {
      let best = 1e18, bs = 0, bX = 0, bY = 0;
      const N = 10;
      schnurOrt(ax, ay, bx, by, d, u0, PA);
      for (let i = 1; i <= N; i += 1) {
        const u = lerp(u0, u1, i / N);
        schnurOrt(ax, ay, bx, by, d, u, PB);
        const q = strecken(x0, y0, x1, y1, PA.x, PA.y, PB.x, PB.y);
        if (q < best) { best = q; bs = lerp(u0, u1, (i - 1 + TREFF.s) / N); bX = TREFF.x; bY = TREFF.y; if (!q) break; }
        PA.x = PB.x; PA.y = PB.y;
      }
      TREFF.s = bs; TREFF.x = bX; TREFF.y = bY;
      return best;
    }

    // Die eigene Schnur hängt durch, wenn sie locker ist.
    const eigenDurch = (S) => 0.012 + 0.085 * S.locker;
    const FREMD_DURCH = 0.045;

    function neuerLauf(W) {
      weltBis(W, K.VORSPRUNG + 1);
      const S = {
        W, tick: 0, ms: 0, punkte: 0, aus: false, grund: "",
        x: 0, y: K.START_Y, vx: 0, vy: 0, h: Math.PI / 2, w: K.DREH, x0: 0, y0: K.START_Y,
        straff: false, zugT: 0, losT: 9, kette: 0, kappT: -9, locker: 0.6, spann: 0, schub: 0, kniffe: 0,
        fremde: [], trudler: [], iB: 0, iJ: 0, iM: 0,
        schnuere: 0, jaeger: 0, laternen: 0, meister: 0, fang: 0, bonus: 0, zuege: 0, laengste: 0,
        gemeldet: 0, wind: 0, ereignis: [],
      };
      nachziehen(S);
      return S;
    }
    // Was jetzt am Himmel steht, aus der Welt in den Lauf holen.
    function nachziehen(S) {
      const W = S.W, t = S.ms / 1000;
      weltBis(W, t + K.VORSPRUNG);
      while (S.iB < W.nr) {
        // Beute, Jäger und Meister in einem Zug: der Reihe nach, wenn ihre Zeit kommt.
        let f = null;
        for (const n of ["beute", "jaeger", "meister"]) for (const q of W[n]) if (!q.geholt && q.t0 <= t && (!f || q.t0 < f.t0)) f = q;
        if (!f) break;
        f.geholt = true;
        const e = { id: f.id, art: f.art, f, x: f.ax ?? f.x, y: f.ay ?? f.y, vx: 0, vy: 0, zust: "da", seit: t, stoss: 0, neu: true };
        if (f.art === "zwilling") e.unten = true;
        if (f.art === "tukkal") e.lampen = f.lampen;
        if (f.art === "jaeger") { e.zust = "kommt"; S.ereignis.push({ art: "jaeger", x: f.x, y: f.y }); }
        if (f.art === "saeger") S.ereignis.push({ art: "saeger", x: f.x, y: f.y });
        if (f.art === "meister") { e.zust = "kommt"; e.y = 1500; e.x = f.x; e.schnur = [true, true, true]; S.ereignis.push({ art: "meister" }); }
        if (f.art === "beute" || f.r) beuteOrt(W, f, t, e);
        S.fremde.push(e);
      }
    }

    // Die drei Schnüre des Meisterdrachens enden hier.
    const MEISTER_ANKER = [-560, 60, 600];
    const meisterFuss = (e, i) => e.x + (i - 1) * 74;

    // Ein Jäger zielt: von seinem Ort durch einen Punkt der eigenen Schnur
    // quer über den Himmel. Die Linie steht fest, solange er zittert.
    function zielen(S, e, z, dauer) {
      schnurOrt(0, K.HAND_Y, S.x, S.y, eigenDurch(S), 0.5 + 0.3 * z, PA);
      let dx = PA.x - e.x, dy = Math.min(-20, PA.y - e.y);
      if (Math.abs(dx) < 90) dx = e.x > 0 ? -90 : 90;
      const l = Math.hypot(dx, dy), nach = lerp(130, 420, schwere(S.ms / 1000)); dx /= l; dy /= l;
      const quer = ((dx > 0 ? 430 : -430) - e.x) / dx, tief = (330 - e.y) / dy;
      const weit = Math.max(260, Math.min(quer, tief, l + nach));   // so weit stösst er: durch die Schnur und etwas darüber hinaus
      e.sx = e.x; e.sy = e.y; e.ex = e.x + dx * weit; e.ey = e.y + dy * weit; e.weit = weit;
      e.zust = "zielt"; e.seit = S.ms / 1000; e.dauer = dauer; e.v = stossTempo(S.ms / 1000);
      S.ereignis.push({ art: "zielt", id: e.id, x: e.x, y: e.y, gross: e.art === "meister" });
    }

    function ende(S, grund, x = S.x, y = S.y) {
      if (S.aus) return;
      S.aus = true; S.grund = grund;
      S.ereignis.push({ art: "aus", grund, x, y });
    }

    // Eine fremde Schnur ist ab. s: wo auf der Schnur (0 Anker, 1 Drachen).
    function kappen(S, e, x, y, i = 0) {
      const t = S.ms / 1000;
      // Mehrere kurz hintereinander im selben Zug: jede zählt eine mehr.
      if (t - S.kappT > K.KETTE) S.kette = 0;
      S.kette += 1; S.kappT = t;
      S.laengste = Math.max(S.laengste, S.kette);
      const wert = K.WERT[e.art] + (S.kette - 1);
      S.punkte += wert;
      S.bonus += S.kette - 1;
      if (e.art === "jaeger" || e.art === "saeger") S.jaeger += 1;
      else if (e.art === "tukkal") S.laternen += 1;
      else S.schnuere += 1;
      const los = (kx, ky, o) => S.trudler.push({ id: e.id + (o.q || 0) / 10, art: e.art, f: e.f, x: kx, y: ky, vx: e.vx * 0.25 + S.vx * 0.10, vy: 70, t0: t, w: (e.f.saat - 0.5) * 5, h: 0, faengt: true, sx: x, sy: y, ...o });
      S.ereignis.push({ art: "kapp", wer: e.art, x, y, wert, kette: S.kette, kx: e.x, ky: e.y, ax: e.f.ax, ay: e.f.ay, fremd: e, i });
      if (e.art === "meister") {
        e.schnur[i] = false;
        if (!e.schnur.some(Boolean)) {
          S.meister += 1; S.punkte += K.MEISTER_PLUS;
          e.zust = "weg";
          los(e.x, e.y, { faengt: false });
          S.ereignis.push({ art: "meisterfall", x: e.x, y: e.y, wert: K.MEISTER_PLUS });
        }
        return;
      }
      e.zust = "weg";
      los(e.x, e.y, {});
      if (e.art === "zwilling" && e.unten) {
        // Unter dem unteren gekappt: Beide sind los, der zweite zählt weiter in der Kette.
        S.kette += 1; S.laengste = Math.max(S.laengste, S.kette);
        S.punkte += S.kette; S.schnuere += 1; S.bonus += S.kette - 1;
        los(e.x2, e.y2, { q: 1 });
        S.ereignis.push({ art: "kapp", wer: "zwilling", x: e.x2, y: e.y2, wert: S.kette, kette: S.kette, zweit: true });
      }
    }

    function fremdeTakt(S, t, x0, y0) {
      const W = S.W;
      const d2 = eigenDurch(S);
      for (let i = S.fremde.length - 1; i >= 0; i -= 1) {
        const e = S.fremde[i], f = e.f;
        const xv = e.x, yv = e.y;
        let schneidet = 0;
        if (e.art === "jaeger" || e.art === "meister") {
          const gross = e.art === "meister";
          if (e.zust === "kommt") {
            const k = weich((t - f.t0) / (gross ? 2.2 : 1.0));
            if (gross) { e.x = f.x; e.y = lerp(1500, f.y, k); } else { e.x = lerp(f.ax, f.x, k); e.y = lerp(f.ay, f.y, k); }
            if (k >= 1) zielen(S, e, f.ziel[0], warnung(t) + (gross ? 0.5 : f.extra));
          } else if (e.zust === "zielt") {
            // Er zittert am Ort und holt am Schluss etwas aus.
            const k = clamp((t - e.seit) / e.dauer, 0, 1), aus = -26 * weich((k - 0.55) / 0.45);
            e.x = e.sx + (e.ex - e.sx) / e.weit * aus; e.y = e.sy + (e.ey - e.sy) / e.weit * aus;
            if (k >= 1) { e.zust = "stoss"; e.seit = t; e.weg = -26; e.stoss += 1; S.ereignis.push({ art: "stoss", id: e.id, x: e.x, y: e.y, gross }); }
          } else if (e.zust === "stoss") {
            e.weg = Math.min(e.weit, e.weg + e.v * DT * clamp(0.35 + (t - e.seit) * 5, 0, 1));
            e.x = e.sx + (e.ex - e.sx) * e.weg / e.weit; e.y = e.sy + (e.ey - e.sy) * e.weg / e.weit;
            schneidet = gross ? K.R_MEISTER : K.R_JAEGER;
            if (e.weg >= e.weit) { e.zust = "ruht"; e.seit = t; S.ereignis.push({ art: "vorbei", id: e.id, x: e.x, y: e.y, gross }); }
          } else if (e.zust === "ruht") {
            // Er steigt wieder auf – jetzt hängt seine Schnur quer im Himmel.
            const lang = gross ? 1.5 : lerp(1.7, 0.9, schwere(t)), k = weich((t - e.seit) / lang);
            const seite = e.ex > 0 ? 1 : -1, hx = seite * (gross ? 270 : 330 + 80 * f.saat), hy = gross ? 1060 : 820 + 220 * f.ziel[(e.stoss + 1) % f.ziel.length];
            e.x = lerp(e.ex, hx, k); e.y = lerp(e.ey, hy, k);
            if (k >= 1) {
              if (gross ? t < f.t1 - 2.4 : e.stoss < f.stoesse) zielen(S, e, f.ziel[e.stoss % f.ziel.length], warnung(t) + (gross ? 0.25 : 0));
              else { e.zust = "geht"; e.seit = t; e.gx = e.x; e.gy = e.y; if (gross) S.ereignis.push({ art: "meisterweg" }); }
            }
          } else if (e.zust === "geht") {
            const k = weich((t - e.seit) / 1.2);
            e.x = lerp(e.gx, gross ? e.gx : f.ax, k); e.y = lerp(e.gy, gross ? 1560 : f.ay, k);
            if (k >= 1) { S.fremde.splice(i, 1); continue; }
          }
        } else {
          beuteOrt(W, f, t, PA);
          e.x = PA.x; e.y = PA.y;
          if (t >= f.t1) { S.fremde.splice(i, 1); continue; }
          if (e.art === "zwilling") { schnurOrt(f.ax, f.ay, e.x, e.y, FREMD_DURCH, 0.76, PA); e.x2 = PA.x; e.y2 = PA.y; }
          if (e.art === "saeger" && t > f.t0 + 1.9 && t < f.t1 - 0.6) { if (!e.scharf) { e.scharf = true; S.ereignis.push({ art: "scharf", x: e.x, y: e.y }); } schneidet = K.R_JAEGER; }
          else if (e.art === "saeger") e.scharf = false;
        }
        e.vx = (e.x - xv) / DT; e.vy = (e.y - yv) / DT;

        // Zuerst der eigene Schnitt: Nur wer zieht, schneidet.
        if (S.straff && S.zugT >= K.SCHARF && !S.aus) {
          let ab = false;
          if (e.art === "meister") {
            for (let j = 0; j < 3 && !ab; j += 1) if (e.schnur[j] && schnurNah(x0, y0, S.x, S.y, MEISTER_ANKER[j], 190, meisterFuss(e, j), e.y - 60, 0.03, 0.12, 1) < K.R_KAPP ** 2) { kappen(S, e, TREFF.x, TREFF.y, j); if (e.zust === "weg") ab = true; }
          } else if (t - f.t0 > 0.35) {
            const nah = schnurNah(x0, y0, S.x, S.y, f.ax, f.ay, e.x, e.y, FREMD_DURCH);
            const ramm = (S.x - e.x) ** 2 + (S.y - e.y) ** 2 < K.R_RAMM ** 2;
            if (e.art === "tukkal") {
              // Lampen: abprallen. Dazwischen: gekappt.
              let lampe = -1;
              for (let j = 0; j < e.lampen; j += 1) { schnurOrt(f.ax, f.ay, e.x, e.y, FREMD_DURCH, lampeBei(j), PA); if (Math.hypot(PA.x - S.x, PA.y - S.y) < K.R_LAMPE + 20) lampe = j; }
              if (lampe >= 0) {
                if (t - (e.prall || -9) > 0.35) { e.prall = t; e.lampe = lampe; const l = Math.hypot(S.vx, S.vy) || 1; S.schub = 0; S.vx *= -0.55; S.vy *= -0.55; S.zugT = 0; S.bremst = 0.22; S.ereignis.push({ art: "prall", x: S.x, y: S.y, kraft: l }); }
              } else if (nah < K.R_KAPP ** 2 || ramm) { kappen(S, e, TREFF.x, TREFF.y); ab = true; }
            } else if (e.art === "zwilling" && e.unten && nah < K.R_KAPP ** 2 && TREFF.s > 0.78) {
              // Zwischen den beiden: Nur der obere ist los.
              e.unten = false;
              kappen(S, e, TREFF.x, TREFF.y);
              e.zust = "da"; e.art = "steh"; e.rest = 0.76;
              e.f = { ...f, art: "steh", x: lerp(f.ax, f.x, 0.76), y: lerp(f.ay, f.y, 0.76) - Math.hypot(f.x - f.ax, f.y - f.ay) * FREMD_DURCH * 2 * 0.36, id: f.id };
            } else if (nah < K.R_KAPP ** 2 || ramm) { if (ramm && nah >= K.R_KAPP ** 2) { TREFF.x = e.x; TREFF.y = e.y - 20; } kappen(S, e, TREFF.x, TREFF.y); ab = true; }
          }
          if (ab) { S.fremde.splice(i, 1); continue; }
        }
        // Dann der fremde: Ein roter Drachen fährt durch die eigene Schnur.
        if (schneidet && !S.aus && !S.schau) {
          const q = schnurNah(xv, yv, e.x, e.y, 0, K.HAND_Y, S.x, S.y, d2, 0.04, 0.965);
          if (q < schneidet ** 2) ende(S, e.art, TREFF.x, TREFF.y);
        }
      }
      // Die gekappten trudeln davon; wer sie holt, bekommt Punkte.
      for (let i = S.trudler.length - 1; i >= 0; i -= 1) {
        const e = S.trudler[i], a = t - e.t0;
        const wind = S.wind;
        e.vy += (-190 - e.vy) * (1 - Math.exp(-DT * 1.7));
        e.vx += (wind * 0.5 + Math.sin(a * 3.1 + e.f.saat * 9) * 120 - e.vx) * (1 - Math.exp(-DT * 2.4));
        e.x += e.vx * DT; e.y += e.vy * DT; e.h += e.w * DT;
        if (e.faengt && a > 0.22 && !S.aus && strecken(x0, y0, S.x, S.y, e.x, e.y, e.x, e.y + 1) < K.R_FANG ** 2) {
          S.fang += 1; S.punkte += K.FANG;
          S.ereignis.push({ art: "fang", x: e.x, y: e.y, wert: K.FANG, trudler: e });
          S.trudler.splice(i, 1);
        } else if (e.y < boden(e.x) + 10) { S.ereignis.push({ art: "gelandet", x: e.x, y: e.y }); S.trudler.splice(i, 1); }
      }
    }
    const lampeBei = (j) => 0.86 - j * 0.14;

    function vogelTakt(S, t) {
      if (S.schau) return;
      for (const v of S.W.tauben) {
        if (t < v.tA || t > v.tA + 6) continue;
        for (let i = 0; i < v.n; i += 1) { taubeOrt(v, i, t, PA); if (Math.abs(PA.x) < 560 && (PA.x - S.x) ** 2 + (PA.y - S.y) ** 2 < (K.R_TAUBE + K.R_LEIB) ** 2) { ende(S, "taube", PA.x, PA.y); return; } }
      }
      for (const m of S.W.milane) {
        if (t < m.t0 + 1.4 || t > m.t1 - 1.4) continue;
        milanOrt(m, t, PA);
        if ((PA.x - S.x) ** 2 + (PA.y - S.y) ** 2 < (K.R_MILAN + K.R_LEIB) ** 2) { ende(S, "milan", PA.x, PA.y); return; }
      }
    }

    // Wie weit (x, y) über das Ende der Schnur hinaus ist (kleiner als 0:
    // noch Luft), und in welche Richtung es hinausginge.
    const RAND = { d: 0, x: 0, y: 0 };
    function randBei(x, y) {
      const px = Math.abs(x), py = Math.max(0, y - K.MITTE_Y);
      const qx = px - (K.HALB_X - K.ECKE), qy = py - (K.HALB_Y - K.ECKE);
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), l = Math.hypot(mx, my);
      RAND.d = l + Math.min(Math.max(qx, qy), 0) - K.ECKE;
      if (l > 0) { RAND.x = mx / l; RAND.y = my / l; } else if (qx > qy) { RAND.x = 1; RAND.y = 0; } else { RAND.x = 0; RAND.y = 1; }
      if (x < 0) RAND.x = -RAND.x;
      return RAND;
    }

    // Der eigene Drachen, ein Schritt: straff schiesst er der Nase nach, locker
    // dreht er sich. Der Pilot rechnet damit auch voraus.
    function bewegen(S, zieht) {
      // Straff oder locker?
      if (zieht && !S.straff) {
        S.straff = true; S.zugT = 0; S.kette = 0; S.zuege += 1;
        // Der gespeicherte Zug: aus dem Sturzflug kurz locker und gleich wieder straff.
        if (S.spann > 0.35 && S.losT < 0.3) { S.schub = S.spann; S.kniffe += 1; S.ereignis?.push({ art: "schub", x: S.x, y: S.y, k: S.spann }); }
        S.spann = 0;
        S.ereignis?.push({ art: "zug" });
      } else if (!zieht && S.straff) { S.straff = false; S.losT = 0; S.w = K.DREH * 0.35; S.ereignis?.push({ art: "los" }); }
      const c = Math.cos(S.h), s = Math.sin(S.h);
      if (S.straff) {
        S.zugT += DT;
        S.schub *= Math.exp(-DT / 0.42);
        const ziel = (K.V0 + (K.V_MAX - K.V0) * (1 - Math.exp(-S.zugT / K.V_ZEIT))) * (1 + 1.15 * S.schub);
        S.bremst = Math.max(0, (S.bremst || 0) - DT);
        const an = 1 - Math.exp(-DT / (S.bremst > 0 ? 0.35 : S.schub > 0.3 ? 0.03 : 0.075)), q = Math.exp(-DT / 0.055);
        let l = S.vx * c + S.vy * s, r = -S.vx * s + S.vy * c;
        l += (ziel - l) * an; r *= q;
        S.vx = l * c - r * s; S.vy = l * s + r * c;
        if (s < -0.45 && S.zugT > 0.3) S.spann = Math.min(1, S.spann + DT * 2.6); else S.spann = Math.max(0, S.spann - DT * 3);
      } else {
        S.losT += DT;
        S.schub = 0;
        if (S.losT > 0.3) S.spann = 0;
        S.w += (K.DREH - S.w) * (1 - Math.exp(-DT / 0.05));
        S.h -= S.w * DT;
        const b = Math.exp(-DT / 0.26);
        S.vx *= b;
        S.vy = -K.SINK + (S.vy + K.SINK) * b;
      }
      S.locker += ((S.straff ? 0 : 1) - S.locker) * (1 - Math.exp(-DT / (S.straff ? 0.05 : 0.22)));
      // Über den Dächern steigt warme Luft auf: Sie bremst einen Sturzflug, zu
      // Beginn kräftig, damit man die Schnur kennenlernen kann, später kaum noch.
      const spaet = weich((S.ms / 1000 - 8) / 6), polster = lerp(1, K.POLSTER * Math.exp(-Math.max(0, S.ms / 1000 - 14) / 70), spaet) * weich((330 - (S.y - boden(S.x))) / 200), grenze = lerp(-200, -330, spaet);
      if (polster > 0 && S.vy < grenze) S.vy = lerp(S.vy, grenze, Math.min(1, polster * DT * 26));
      // Wer am Anfang einfach hält, stürzt nicht gleich ab: In den ersten
      // Sekunden zieht die warme Luft auch die Nase wieder nach oben.
      const hilfe = S.straff ? (1 - weich((S.ms / 1000 - 6) / 3)) * weich((400 - (S.y - boden(S.x))) / 220) : 0;
      if (hilfe > 0 && Math.sin(S.h) < 0.25) S.h += (Math.cos(S.h) >= 0 ? 1 : -1) * 6.5 * hilfe * DT;
      S.x += (S.vx + S.wind * (S.straff ? 0.5 : 1)) * DT;
      S.y += S.vy * DT;

      // Am Ende der Schnur: Sie zieht ihn herum.
      randBei(S.x, S.y);
      if (RAND.d > -120) {
        const hinaus = Math.cos(S.h) * RAND.x + Math.sin(S.h) * RAND.y;
        if (S.straff && hinaus > -0.03) {
          const quer = Math.cos(S.h) * -RAND.y + Math.sin(S.h) * RAND.x;       // > 0: links herum
          const k = clamp((RAND.d + 120) / 120, 0, 1.5);
          S.h += (quer > 0 ? 1 : -1) * Math.min(7.5 * k * (0.25 + hinaus), Math.asin(clamp(hinaus, 0, 1)) / DT + 0.6) * DT;
        }
        const v = S.vx * RAND.x + S.vy * RAND.y;
        if (RAND.d > -30 && v > 0) { const b = clamp((RAND.d + 30) / 60, 0, 1) * v; S.vx -= b * RAND.x; S.vy -= b * RAND.y; }
        if (RAND.d > 0) { S.x -= RAND.d * RAND.x; S.y -= RAND.d * RAND.y; }
      }
      S.x = fein(S.x); S.y = fein(S.y); S.vx = fein(S.vx); S.vy = fein(S.vy); S.h = Math.round(dreh(S.h) * 65536) / 65536; S.w = fein(S.w); S.locker = Math.round(S.locker * 65536) / 65536;
    }

    // Ein Schritt. zieht: ist die Schnur straff? schau: beim Zuschauen endet
    // der Lauf nur, wo er damals endete.
    function schritt(S, zieht) {
      if (S.ereignis.length) S.ereignis = [];
      if (S.aus) return;
      S.tick += 1; S.ms = S.tick * K.TAKT_MS;
      const t = S.ms / 1000;
      if (S.tick % 9 === 0) nachziehen(S);
      const x0 = S.x, y0 = S.y;
      S.x0 = x0; S.y0 = y0;
      S.wind = windBei(S.W, t);
      for (const b of S.W.boeen) { if (!b.rief && t >= b.t0) { b.rief = true; S.ereignis.push({ art: "boeewarn", dir: b.dir }); } if (!b.weht && t >= b.tA) { b.weht = true; S.ereignis.push({ art: "boee", dir: b.dir }); } }
      for (const v of S.W.tauben) if (!v.rief && t >= v.t0) { v.rief = true; S.ereignis.push({ art: "tauben", dir: v.dir, y: v.y }); }
      for (const m of S.W.milane) if (!m.rief && t >= m.t0) { m.rief = true; S.ereignis.push({ art: "milan", x: m.x }); }

      bewegen(S, zieht);

      fremdeTakt(S, t, x0, y0);
      if (!S.aus) vogelTakt(S, t);
      if (!S.aus && !S.schau && S.y - K.R_LEIB < boden(S.x)) ende(S, "dach", S.x, boden(S.x));
    }

    const GRUENDE = ["", "dach", "jaeger", "saeger", "meister", "taube", "milan"];

    return {
      K, TAU, GRUENDE, PROGRAMM, DAECHER, RUND, MEISTER_ANKER, FREMD_DURCH, wuerfel, boden, neueWelt, weltBis, neuerLauf, schritt, schwere, warnung, stossTempo,
      bewegen, windBei, beuteOrt, taubeOrt, milanOrt, schnurOrt, schnurNah, strecken, randBei, RAND, TREFF, eigenDurch, meisterFuss, lampeBei, ende, dreh, weich,
    };
  }
  // --- Kern: Ende ---
  // --- Pilot: Anfang ---
  // Der eingebaute Pilot – für die Vorführung und die Prüfskripte. Er sieht
  // nur, was auch im Bild ist. Lässt er locker, denkt er die nächste Drehung
  // durch: Wann zeigt die Nase wohin, was liegt auf diesem Weg, wo käme der
  // Drachen danach zum Stehen, und wäre die eigene Schnur dort sicher? Mit
  // streu (ms, wie genau die Hand ist), lese (ms, bis er Neues begreift),
  // blind (wie oft er eine Gefahr übersieht), wahl (wie schlecht er schätzt),
  // eile (s, frühestens so lange nach dem Loslassen zieht er wieder), rand
  // (wie viel Abstand er zu den Dächern hält) und kette (ob er Ketten sieht)
  // spielt er wie ein Mensch.
  function pilotBauen(kern) {
    const { K, TAU, TREFF } = kern;
    const DT = K.TAKT_MS / 1000;
    const Q = { x: 0, y: 0 };
    const M = {};
    const N = 13, JE = 9;                  // Punkte je Weg, Schritte dazwischen
    const wx = new Float64Array(N + 1), wy = new Float64Array(N + 1), ex = new Float64Array(N + 1), ey = new Float64Array(N + 1);
    function pilotNeu(o = {}) {
      const r = kern.wuerfel(o.saat || 77);
      const glocke = () => { let s = 0; for (let i = 0; i < 6; i += 1) s += r(); return (s - 3) / 0.7071; };
      return { streu: 0, lese: 120, blind: 0, wahl: 0, eile: 0.1, rand: 70, kette: 1, mut: 1, ...o, r, glocke, plan: null, neuAb: 0, gemerkt: new Map() };
    }
    const kopie = (S) => { for (const n of ["x", "y", "vx", "vy", "h", "w", "straff", "zugT", "losT", "locker", "spann", "schub", "bremst", "wind", "ms"]) M[n] = S[n]; M.zuege = 0; M.kette = 0; return M; };
    // Bemerkt er diese Gefahr (nach lese ms, und manchmal gar nicht)?
    function sieht(P, S, schluessel, seit) {
      if (S.ms / 1000 - seit < P.lese / 1000) return false;
      if (!P.gemerkt.has(schluessel)) P.gemerkt.set(schluessel, P.r() >= P.blind);
      return P.gemerkt.get(schluessel);
    }
    const kreuzt = (px, py, ax, ay, bx, by, r) => kern.strecken(0, K.HAND_Y, px, py, ax, ay, bx, by) < r * r;
    // Wie gefährlich ist es, zur Zeit t (s, ab jetzt) bei (x, y) zu sein?
    // bleibt: Er hängt danach dort und muss erst wieder weg.
    function gefahr(P, S, x, y, t, bleibt = false) {
      let g = 0;
      const jetzt = S.ms / 1000;
      for (const e of S.fremde) {
        const gross = e.art === "meister";
        if (e.art === "jaeger" || gross) {
          if (e.zust === "zielt" || e.zust === "stoss") {
            if (!sieht(P, S, `${e.id}/${e.stoss + (e.zust === "zielt" ? 1 : 0)}`, e.zust === "zielt" ? e.seit : e.seit - 1)) continue;
            const ab = e.zust === "zielt" ? e.seit + e.dauer - jetzt : 0, bis = ab + e.weit / e.v + 0.1;
            if (t > ab - 0.12 && t < bis + 0.05 && kreuzt(x, y, e.zust === "stoss" ? e.x : e.sx, e.zust === "stoss" ? e.y : e.sy, e.ex, e.ey, gross ? 95 : 48)) g += 40;
            else if (bleibt && t <= ab - 0.12 && ab - t < 1.5 && kreuzt(x, y, e.sx, e.sy, e.ex, e.ey, gross ? 95 : 48)) g += 34 * Math.min(1, 1.35 - (ab - t) / 1.5);
          }
        } else if (e.art === "saeger") {
          if (!sieht(P, S, `${e.id}`, e.f.t0)) continue;
          const mx = e.f.x, my = e.f.y, l = Math.hypot(x, y - K.HAND_Y) || 1;
          const u = Math.max(0, Math.min(1, (mx * x + (my - K.HAND_Y) * (y - K.HAND_Y)) / (l * l)));
          const d = Math.hypot(mx - x * u, my - K.HAND_Y - (y - K.HAND_Y) * u);
          if (jetzt + t > e.f.t0 + 1.7 && jetzt + t < e.f.t1 && d < e.f.r + 45) g += 16;
        }
      }
      return g;
    }
    function vogel(P, S, x, y, t) {
      const z = S.ms / 1000 + t;
      for (const v of S.W.tauben) {
        if (z < v.tA || z > v.tA + 5 || !sieht(P, S, `v${v.id}`, v.t0)) continue;
        for (let i = 0; i < v.n; i += 1) { kern.taubeOrt(v, i, z, Q); if ((Q.x - x) ** 2 + (Q.y - y) ** 2 < 74 * 74) return true; }
      }
      for (const m of S.W.milane) {
        if (S.ms / 1000 < m.t0 + 0.4 || z > m.t1 || !sieht(P, S, `m${m.id}`, m.t0)) continue;
        kern.milanOrt(m, z, Q);
        if ((Q.x - x) ** 2 + (Q.y - y) ** 2 < 92 * 92) return true;
      }
      return false;
    }
    // Den Weg ab M mit straffer Schnur durchgehen: beste Länge und ihr Wert.
    const BEST = { wert: 0, d: 0 };
    function ziehen(P, S, tau) {
      wx[0] = M.x; wy[0] = M.y;
      let bis = N;
      const boden = (x) => kern.boden(x) + K.R_LEIB + 14;
      for (let i = 1; i <= N; i += 1) {
        for (let j = 0; j < JE; j += 1) kern.bewegen(M, true);
        wx[i] = M.x; wy[i] = M.y; ex[i] = M.x + M.vx * 0.26; ey[i] = M.y + M.vy * 0.26 - 40;
        const t = tau + i * JE * DT;
        if (M.y < Math.max(boden(M.x), boden((wx[i - 1] + M.x) / 2)) + P.rand * 0.3 || vogel(P, S, M.x, M.y, t)) { bis = i - 1; break; }
      }
      BEST.wert = -1e9; BEST.d = 0;
      // Was liegt wo auf dem Weg?
      let punkte = 0, kette = 0;
      const offen = P.offen || (P.offen = []);
      offen.length = 0;
      for (const e of S.fremde) if (S.ms / 1000 - e.f.t0 > P.lese / 1000 + 0.35 && e.zust !== "geht") offen.push(e);
      for (let i = 1; i <= bis; i += 1) {
        const t = tau + i * JE * DT;
        for (let j = offen.length - 1; j >= 0; j -= 1) {
          const e = offen[j];
          if (i * JE * DT < K.SCHARF + 0.05) continue;
          let da = false;
          if (e.art === "meister") { for (let q = 0; q < 3 && !da; q += 1) if (e.schnur[q] && kern.schnurNah(wx[i - 1], wy[i - 1], wx[i], wy[i], kern.MEISTER_ANKER[q], 190, kern.meisterFuss(e, q), e.y - 60, 0.03, 0.12, 1) < 200) da = true; } else {
            let zx = e.x, zy = e.y;
            if (e.f.r || e.f.t1) { kern.beuteOrt(S.W, e.f, S.ms / 1000 + t, Q); zx = Q.x; zy = Q.y; }
            da = kern.schnurNah(wx[i - 1], wy[i - 1], wx[i], wy[i], e.f.ax, e.f.ay, zx, zy, kern.FREMD_DURCH, 0, 0.97) < 200;
            if (da && e.art === "tukkal") { const u = TREFF.s; for (let q = 0; q < e.lampen; q += 1) if (Math.abs(u - kern.lampeBei(q)) < 0.05) { da = false; offen.splice(j, 1); punkte -= 1; break; } if (!da) continue; }
          }
          if (da) { kette += 1; punkte += (K.WERT[e.art] + (e.art === "meister" ? 2 : 0)) + (P.kette ? kette - 1 : 0); offen.splice(j, 1); if (e.art === "zwilling") { kette += 1; punkte += kette; } }
        }
        for (const e of S.trudler) if (e.faengt && !(e.zaehlt === tau * 1000 + i)) { const zx = e.x + e.vx * 0.3, zy = e.y - 185 * t; if ((zx - wx[i]) ** 2 + (zy - wy[i]) ** 2 < 55 * 55 && !P.schon?.has(e)) { punkte += 2; (P.schon ||= new Set()).add(e); } }
        // Dort loslassen: Ist es ein guter Ort?
        const hx = ex[i], hy = ey[i];
        if (hy < kern.boden(Math.max(-440, Math.min(440, hx))) + K.R_LEIB + P.rand) continue;
        let w = punkte * P.mut - 1.5 * t;
        const l = Math.hypot(hx / 1.0, (hy - 720) / 1.25);
        w -= l * 0.0035;
        w -= Math.max(0, 420 - hy) * 0.012;
        if (vogel(P, S, hx, hy, t + 0.3) || vogel(P, S, hx, hy - 20, t + 0.6) || vogel(P, S, hx, hy - 40, t + 0.95)) w -= 14;
        w -= gefahr(P, S, wx[i], wy[i], t) + gefahr(P, S, hx, hy, t + 0.35, true) + 0.6 * gefahr(P, S, hx, hy - 30, t + 0.8);
        if (P.wahl) w += P.glocke() * P.wahl * 0.35;
        if (w > BEST.wert) { BEST.wert = w; BEST.d = i * JE * DT; }
      }
      P.schon?.clear();
      return BEST;
    }
    function planen(P, S) {
      kopie(S);
      const H = { ...M };
      let wert = -1e9, plan = { tau: 0.5, d: 0.2 };
      const n = 18, je = 8;
      let vogelfrei = 1;
      const los = S.straff ? 0 : S.losT;
      for (let i = 0; i < n; i += 1) {
        const tau = i * je * DT;
        if (los + tau >= P.eile) {
          Object.assign(M, H);
          const b = ziehen(P, S, tau);
          // Bis es so weit ist, hängt er hier in der Luft.
          let w = b.wert - 0.6 * gefahr(P, S, H.x, H.y, tau * 0.6) - (tau > 0.2 ? 0.6 * gefahr(P, S, H.x, H.y, tau) : 0);
          if (vogelfrei < 0) w -= 25;
          if (P.wahl) w += P.glocke() * P.wahl;
          if (w > wert && b.d > 0) { wert = w; plan = { tau, d: b.d }; }
        }
        for (let j = 0; j < je; j += 1) kern.bewegen(H, false);
        if (i % 2 && vogel(P, S, H.x, H.y, tau + je * DT)) vogelfrei = -1;
      }
      const t = S.ms / 1000;
      return { an: t + plan.tau + P.glocke() * P.streu / 1000, d: Math.max(0.05, plan.d * (1 + P.glocke() * P.streu / 420) + P.glocke() * P.streu / 1000), wert };
    }
    // Zieht er in diesem Schritt?
    function druck(P, S) {
      const t = S.ms / 1000;
      if (S.straff) {
        if (P.plan?.bis === undefined) return false;
        if (t >= P.plan.bis) { P.plan = null; return false; }
        return true;
      }
      if (!P.plan || (P.plan.bis !== undefined)) { P.plan = planen(P, S); P.neuAb = t + 0.19; } else if (t > P.neuAb && P.plan.an - t > 0.16) { P.plan = planen(P, S); P.neuAb = t + 0.19; }
      if (t >= P.plan.an && S.losT >= P.eile * 0.6) { P.plan.bis = t + P.plan.d; return true; }
      return false;
    }
    return { pilotNeu, druck, planen };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const { K, TAU } = kern;
  const pilot = pilotBauen(kern);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const weich = kern.weich;

  const TOP_COUNT = 5;
  const ENDE_MS = 1200;           // so lange sieht man das Ende, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.drachenkampf", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const TEILE = 240;              // Goldstaub, Papierfetzen, Federn – wiederverwendet
  const SCHWANZ = 11;             // Glieder am Schwanz des eigenen Drachens
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    halt: 0,                // das Bild steht einen Augenblick (s)
    maske: 0,               // was in den Schritten dieser Probe gezogen war
    zieht: false,           // ist die Schnur gerade gezogen?
    wechsel: [],            // wann gezogen und losgelassen wurde, für den genauen Schritt
    x: 0, y: K.START_Y, h: Math.PI / 2, tempo: 0,   // der eigene Drachen im Bild
    streck: 0, streckV: 0,  // strecken und stauchen, federnd
    flatter: 0,
    stufe: 0,               // die Tageszeit (0 Safran … 5)
    ruck: 0, zoom: 0,
    jubel: 0,               // wie sehr die Dächer gerade jubeln
    hand: 0,                // wie sehr sich die Figur gerade ins Zeug legt
    blitz: 0,
    seile: [],              // gekappte Schnüre, die fallen
    schnitte: [],           // Lichtblitze am Ort des Schnitts
    zettel: [],             // «+2» am Ort
    raketen: [],
    hinweis: null,
    gezeigt: new Set(),
    neuling: true,
    beruehrung: false,
    autopilot: null,
    sturz: null,            // was am Ende vom Drachen übrig ist
    schwanz: { x: new Float32Array(SCHWANZ), y: new Float32Array(SCHWANZ) },
    teile: { n: 0, x: new Float32Array(TEILE), y: new Float32Array(TEILE), vx: new Float32Array(TEILE), vy: new Float32Array(TEILE), t: new Float32Array(TEILE), l: new Float32Array(TEILE), g: new Float32Array(TEILE), w: new Float32Array(TEILE), art: new Uint8Array(TEILE), f: new Uint8Array(TEILE) },
  };

  let shell = null, feld = null, canvas = null, hud = null, g = null;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, zuschauer = null;
  let klSirren = null, klFest = null, klWind = null, klFlattern = null, klGlocke = null;
  const finger = new Set();       // was gerade drückt: Finger, Maus, Tasten

  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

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
    klFest = klang()?.kulisse?.("drachenkampf.fest", { laut: 0.3 }) || null;
    klSirren = klang()?.kulisse?.("drachenkampf.sirren", { laut: 0 }) || null;
    klFlattern = klang()?.kulisse?.("drachenkampf.flattern", { laut: 0 }) || null;
    klGlocke = klang()?.kulisse?.("drachenkampf.gloeckchen", { laut: 0 }) || null;
    klFest?.setze?.(0.3);
  }
  function kulisseAus() {
    for (const k of [klSirren, klFest, klWind, klFlattern, klGlocke]) k?.stop();
    klSirren = null; klFest = null; klWind = null; klFlattern = null; klGlocke = null;
  }
  // Die straffe Schnur singt, je schneller, desto höher; locker knattert das
  // Papier. Zittert ein Roter, klingeln seine Glöckchen.
  function klangTakt() {
    if (!klSirren) return;
    const S = state.S, tot = Boolean(state.endet);
    const v = clamp(Math.hypot(S.vx, S.vy) / 1500, 0, 1);
    klSirren.setze?.(clamp(0.08 + v * 0.92, 0, 1));
    klSirren.laut(tot ? 0 : S.straff ? 0.35 + 0.5 * v : 0);
    klFlattern?.setze?.(tot ? 0.3 : 0.55 + 0.35 * v);
    klFlattern?.laut(tot ? 0 : S.straff ? 0.05 : 0.5);
    klFest?.setze?.(clamp(0.25 + 0.6 * state.jubel + 0.05 * state.stufe, 0, 1));
    klFest?.laut(tot ? 0.2 : 0.3 + 0.25 * state.jubel);
    let zittert = 0;
    const t = S.ms / 1000;
    for (const e of S.fremde) {
      if (e.zust === "zielt") zittert = Math.max(zittert, 0.45 + 0.55 * clamp((t - e.seit) / e.dauer, 0, 1));
      else if (e.zust === "stoss" || e.scharf) zittert = Math.max(zittert, e.scharf ? 0.3 : 0.8);
    }
    klGlocke?.setze?.(zittert);
    klGlocke?.laut(tot ? 0 : zittert * 0.75);
    // Die leichte Brise ist stumm; hören soll man die Böe, auch schon, wenn sie erst kommt.
    let wind = clamp((Math.abs(S.wind) - K.BRISE) / 260, 0, 1);
    for (const b of S.W.boeen) if (t >= b.t0 && t < b.tA) wind = Math.max(wind, 0.4 * clamp((t - b.t0) * 2, 0, 1));
    if (wind > 0.02 && !klWind) klWind = klang()?.kulisse?.("drachenkampf.wind", { laut: 0 }) || null;
    klWind?.setze?.(0.35 + 0.6 * wind);
    klWind?.laut(tot ? 0 : wind * 0.8);
    if (wind <= 0.02 && klWind) { klWind.stop(); klWind = null; }
  }

  // ---------------------------------------------------------------------------
  // Zierde. Nach Math.random, nie gefährlich.
  // Arten: 0 Goldstaub, 1 Papierfetzen, 2 Feder, 3 Rauch und Staub, 4 Funke
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, gross, f = 0) {
    const T = state.teile;
    let i = T.n;
    if (i >= TEILE) i = (Math.random() * TEILE) | 0; else T.n += 1;
    T.x[i] = x; T.y[i] = y; T.vx[i] = vx; T.vy[i] = vy; T.t[i] = 0; T.l[i] = leben; T.g[i] = gross; T.w[i] = Math.random() * TAU; T.art[i] = art; T.f[i] = f;
  }
  function streue(art, x, y, n, kraft, leben, gross, f = 0, dx = 0, dy = 0) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (0.2 + 0.8 * Math.random()) * kraft;
      teil(art, x, y, Math.cos(w) * v + dx, Math.sin(w) * v + dy, leben * (0.6 + 0.7 * Math.random()), gross * (0.6 + 0.8 * Math.random()), f);
    }
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.n - 1; i >= 0; i -= 1) {
      T.t[i] += dt;
      if (T.t[i] >= T.l[i]) {
        const j = T.n - 1;
        T.n = j;
        for (const f of ["x", "y", "vx", "vy", "t", "l", "g", "w", "art", "f"]) T[f][i] = T[f][j];
        continue;
      }
      const a = T.art[i], b = Math.exp(-dt * (a === 1 || a === 2 ? 2.6 : a === 3 ? 1.5 : 2.2));
      T.vx[i] *= b; T.vy[i] = T.vy[i] * b - dt * (a === 1 ? 190 : a === 2 ? 120 : a === 3 ? -30 : 260);
      if (a === 1 || a === 2) { T.w[i] += dt * 7; T.vx[i] += Math.sin(T.w[i]) * dt * 420; }
      T.x[i] += (T.vx[i] + (state.S?.wind || 0) * 0.6) * dt; T.y[i] += T.vy[i] * dt;
    }
    for (const l of [state.zettel, state.schnitte]) for (let i = l.length - 1; i >= 0; i -= 1) { l[i].t += dt; if (l[i].t > l[i].lang) l.splice(i, 1); }
    const R = state.raketen;
    for (let i = R.length - 1; i >= 0; i -= 1) {
      const r = R[i]; r.t += dt;
      if (r.t > r.lang) { R.splice(i, 1); continue; }
    }
  }

  // Eine gekappte Schnur: ein Faden aus Punkten, der peitscht und fällt. Das
  // obere Stück hängt noch am Drachen, das untere sinkt auf die Dächer.
  const GLIEDER = 12;
  function seil(ax, ay, bx, by, d, u0, u1, farbe, breit, an = null, stoss = 0) {
    if (state.seile.length > 9) state.seile.shift();
    const s = { x: new Float32Array(GLIEDER), y: new Float32Array(GLIEDER), px: new Float32Array(GLIEDER), py: new Float32Array(GLIEDER), l: 0, t: 0, lang: an ? 2.4 : 1.5, farbe, breit, an };
    const p = { x: 0, y: 0 };
    for (let i = 0; i < GLIEDER; i += 1) {
      kern.schnurOrt(ax, ay, bx, by, d, lerp(u0, u1, i / (GLIEDER - 1)), p);
      s.x[i] = p.x; s.y[i] = p.y;
      const nah = an ? 1 - i / (GLIEDER - 1) : i / (GLIEDER - 1);
      s.px[i] = p.x - nah * nah * (stoss + (Math.random() - 0.5) * 6); s.py[i] = p.y - nah * nah * (an ? -5 : 6);
      if (i) s.l += Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]);
    }
    s.l /= GLIEDER - 1;
    state.seile.push(s);
  }
  function seileTakt(dt) {
    const h = Math.min(dt, 0.034), G = 620 * h * h, w = (state.S?.wind || 0) * h * 0.02;
    for (let q = state.seile.length - 1; q >= 0; q -= 1) {
      const s = state.seile[q];
      s.t += dt;
      if (s.t > s.lang) { state.seile.splice(q, 1); continue; }
      for (let i = 0; i < GLIEDER; i += 1) {
        const vx = (s.x[i] - s.px[i]) * 0.975, vy = (s.y[i] - s.py[i]) * 0.975;
        s.px[i] = s.x[i]; s.py[i] = s.y[i];
        s.x[i] += vx + w; s.y[i] += vy - G;
      }
      for (let k = 0; k < 3; k += 1) {
        if (s.an) { s.x[GLIEDER - 1] = s.an.x; s.y[GLIEDER - 1] = s.an.y; }
        for (let i = 1; i < GLIEDER; i += 1) {
          const dx = s.x[i] - s.x[i - 1], dy = s.y[i] - s.y[i - 1], l = Math.hypot(dx, dy) || 1, f = ((l - s.l) / l) * 0.5;
          s.x[i] -= dx * f; s.y[i] -= dy * f; s.x[i - 1] += dx * f; s.y[i - 1] += dy * f;
        }
      }
    }
  }

  // Ein Satz für Neulinge, beim ersten Mal.
  function hinweis(id, text, sek = 2.8) {
    if (!state.neuling || state.gezeigt.has(id)) return;
    state.gezeigt.add(id);
    state.hinweis = { text, von: state.zeit, bis: state.zeit + sek };
  }
  function ruetteln(k) { if (!ruhig()) { state.ruck = Math.max(state.ruck, k); state.zoom = Math.max(state.zoom, k); } }
  // Fast zugleich am selben Ort: eine Zahl statt dreier übereinander.
  function zettel(x, y, wert, gross = 1) {
    for (const z of state.zettel) if (z.t < 0.3 && Math.hypot(z.x - x, z.y - y) < 200) { z.wert += wert; z.text = `+${z.wert}`; z.gross = Math.max(z.gross, gross) + 0.08; return; }
    if (state.zettel.length > 10) state.zettel.shift();
    state.zettel.push({ x, y, t: 0, lang: 1.15, wert, text: `+${wert}`, gross });
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  // Die Tabla: jede weitere Schnur im selben Zug ein höherer Schlag.
  const TABLA = [1, 1.12, 1.26, 1.33, 1.5, 1.68, 1.89, 2];
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "zug") {
        state.streckV += 9;
        ton("drachenkampf.zug", { laut: 0.5, hoehe: 0.94 + Math.random() * 0.12 }, 40);
      } else if (e.art === "los") {
        state.streckV -= 7;
      } else if (e.art === "schub") {
        ton("drachenkampf.zug", { laut: 0.95, hoehe: 1.5 }, 0);
        ruetteln(0.3);
        streue(0, e.x, e.y, 16, 380, 0.5, 7);
      } else if (e.art === "kapp") gekappt(S, e);
      else if (e.art === "meisterfall") {
        ton("drachenkampf.jubel", { laut: 1 }, 0);
        ton("drachenkampf.feuerwerk", { laut: 0.8 }, 0);
        zettel(e.x, e.y, e.wert, 1.7);
        state.jubel = 1.6;
        ruetteln(1);
        streue(1, e.x, e.y, 34, 620, 1.5, 15, 1);
        streue(0, e.x, e.y, 30, 700, 0.9, 9);
        for (let i = 0; i < 7; i += 1) state.raketen.push({ t: -0.18 * i, lang: 1.5, x: (Math.random() * 2 - 1) * 430, y: 760 + Math.random() * 420, f: i % 4, r: 90 + Math.random() * 90 });
      } else if (e.art === "fang") {
        ton("drachenkampf.tabla", { laut: 0.5, hoehe: 1.5 }, 30);
        ton("drachenkampf.jubel", { laut: 0.4, hoehe: 1.2 }, 500);
        zettel(e.x, e.y, e.wert);
        state.jubel = Math.min(1.4, state.jubel + 0.4);
        streue(1, e.x, e.y, 9, 260, 0.8, 11, e.trudler.f.farbe);
      } else if (e.art === "prall") {
        ton("drachenkampf.riss", { laut: 0.45, hoehe: 1.5 }, 60);
        streue(4, e.x, e.y, 12, 330, 0.5, 7);
        ruetteln(0.35);
        hinweis("lampion", "Zwischen den Lampions durch!");
      } else if (e.art === "jaeger") {
        hinweis("jaeger", "Rot schneidet! Tauch unter die rote Linie – oder kapp seine Schnur.", 4);
      } else if (e.art === "zielt") {
        ton("drachenkampf.zielt", { laut: 0.6, hoehe: e.gross ? 0.6 : 1 }, 0);
      } else if (e.art === "stoss") {
        ton("drachenkampf.stoss", { laut: e.gross ? 1 : 0.8, hoehe: e.gross ? 0.6 : 1 }, 0);
        if (e.gross) ruetteln(0.5);
      } else if (e.art === "saeger") {
        ton("drachenkampf.zielt", { laut: 0.5, hoehe: 1.25 }, 0);
        hinweis("saeger", "Der rote Kreiser sägt: Halt deine Schnur aus seinem Kreis!", 3.4);
      } else if (e.art === "boeewarn") {
        hinweis("boee", "Böe! Der Wind schiebt gleich alle Drachen zur Seite.", 3);
        ton("drachenkampf.stoss", { laut: 0.4, hoehe: 0.5 }, 0);
      } else if (e.art === "tauben") {
        ton("drachenkampf.tauben", { laut: 0.8 }, 0);
        hinweis("tauben", "Tauben! Halt den Drachen von ihnen fern.", 3);
      } else if (e.art === "milan") {
        ton("drachenkampf.tauben", { laut: 0.6, hoehe: 0.62 }, 0);
        hinweis("milan", "Der Milan kreist – nicht berühren!", 3);
      } else if (e.art === "meister") {
        ton("drachenkampf.tabla", { laut: 1, hoehe: 0.5 }, 0);
        ton("drachenkampf.zielt", { laut: 0.7, hoehe: 0.55 }, 0);
        hinweis("meister", "Der Meister hängt an drei Schnüren. Kapp alle!", 3.6);
        state.jubel = 0.9;
      } else if (e.art === "gelandet") {
        streue(3, e.x, e.y, 4, 70, 0.7, 26);
      } else if (e.art === "aus") schluss(e, state.phase === "zuschauen");
    }
  }

  function gekappt(S, e) {
    const k = Math.min(e.kette, 8);
    zettel(e.x, e.y + 10, e.wert, 1 + 0.1 * (k - 1) + (e.wert >= 3 ? 0.2 : 0));
    state.schnitte.push({ x: e.x, y: e.y, t: 0, lang: 0.34, w: Math.atan2(S.vy, S.vx), gross: 1 + 0.12 * (k - 1) });
    streue(0, e.x, e.y, 9 + k * 2, 330, 0.55, 6.5, 0, S.vx * 0.16, S.vy * 0.16);
    if (!e.zweit) {
      ton("drachenkampf.schnitt", { laut: 0.8, hoehe: 0.94 + 0.05 * k }, 0);
      const rot = e.wer === "jaeger" || e.wer === "saeger" || e.wer === "meister";
      const F = rot ? ROT_SCHNUR : SCHNUR, tr = S.trudler[S.trudler.length - 1];
      const q = e.fremd, stoss = clamp(S.vx * 0.011, -12, 12);
      if (e.wer === "meister") {
        const ax = kern.MEISTER_ANKER[e.i], bx = kern.meisterFuss(q, e.i), by = q.y - 60, u = clamp((e.y - 190) / (by - 190), 0.1, 0.95);
        seil(ax, 190, bx, by, 0.03, 0, u, F, 7.4, null, stoss);
      } else {
        const u = clamp(Math.hypot(e.x - e.ax, e.y - e.ay) / (Math.hypot(e.kx - e.ax, e.ky - e.ay) || 1), 0.06, 0.97);
        seil(e.ax, e.ay, e.kx, e.ky, kern.FREMD_DURCH, 0, u, F, 5, null, stoss);
        if (tr) seil(e.ax, e.ay, e.kx, e.ky, kern.FREMD_DURCH, u, 1, F, 5, tr, stoss);
      }
      if (rot || e.wer === "tukkal") { ton("drachenkampf.jubel", { laut: 0.7, hoehe: 1.05 }, 400); streue(1, e.x, e.y, 10, 300, 0.9, 11, 0); ruetteln(0.35); }
      if (state.phase === "spiel" && !ruhig()) state.halt = rot || k >= 3 ? 0.055 : 0.028;
    }
    ton("drachenkampf.tabla", { laut: 0.5 + 0.06 * k, hoehe: TABLA[k - 1] }, 0);
    if (k === 3) ton("drachenkampf.jubel", { laut: 0.55 }, 500);
    state.jubel = Math.min(1.5, state.jubel + 0.28 + 0.12 * k);
    if (k > 1) ruetteln(0.1 + 0.05 * k);
    if (!e.zweit) kids()?.vibrate?.(k > 1 ? 14 : 8);
    if (!state.hinweis && S.ms > 5000) hinweis("trudelt", "Fang ihn im Trudeln: +2!", 2.2);
  }

  // Die Runde ist aus: Die Schnur ist ab, der Drachen am Dach – oder an einem Vogel.
  function schluss(e, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.hinweis = null;
    state.halt = 0;
    const schnitt = e.grund === "jaeger" || e.grund === "saeger" || e.grund === "meister";
    state.sturz = { x: S.x, y: S.y, vx: S.vx * 0.4, vy: schnitt ? 120 : S.vy * -0.25 + 60, h: S.h, w: schnitt ? 5 : (Math.random() < 0.5 ? -9 : 9), t: 0, schnitt, dach: e.grund === "dach" };
    state.schnitte.push({ x: e.x, y: e.y, t: 0, lang: 0.6, w: 0.6, gross: 2.1, rot: true });
    if (schnitt) {
      ton("drachenkampf.schnitt", { laut: 1, hoehe: 0.62 }, 0);
      const u = clamp(Math.hypot(e.x, e.y - K.HAND_Y) / (Math.hypot(S.x, S.y - K.HAND_Y) || 1), 0.05, 0.95), d = kern.eigenDurch(S);
      seil(0, K.HAND_Y, S.x, S.y, d, 0, u, EIGEN_SCHNUR, 8.2, null, 8);
      seil(0, K.HAND_Y, S.x, S.y, d, u, 1, EIGEN_SCHNUR, 8.2, state.sturz, -8);
    } else {
      ton("drachenkampf.riss", { laut: 0.95 }, 0);
      seil(0, K.HAND_Y, S.x, S.y, kern.eigenDurch(S), 0, 1, EIGEN_SCHNUR, 8.2, state.sturz, 0);
      if (e.grund === "taube" || e.grund === "milan") { streue(2, e.x, e.y, 18, 330, 1.4, 13); ton("drachenkampf.tauben", { laut: 0.8, hoehe: 1.2 }, 0); }
      else streue(3, S.x, e.y, 12, 210, 0.9, 44);
    }
    streue(1, S.x, S.y, 16, 420, 1.2, 14, 7);
    ton("drachenkampf.tabla", { laut: 0.8, hoehe: 0.6, verzoegerung: 0.22 }, 0);
    ruetteln(1);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    // Wer am Anfang nur festhält, erfährt, wozu das Loslassen gut ist.
    if (S.straff && S.zugT > 1.5 && S.ms < 9000) hinweis("lass", "Lass kurz los: Dann dreht er die Nase!", 2.6);
    ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  const probeOrt = (dazu = 0) => ({ a: Math.round(state.S.x), b: Math.round(state.S.y), c: state.maske + dazu });

  // Wann gezogen und losgelassen wurde, steht in wechsel (Zeit des Fingers,
  // performance.now): So gilt es in dem Schritt, in dem es geschah, auch wenn
  // das Bild später kommt.
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 250);
    let bis = performance.now() - state.rest;
    while (state.rest >= K.TAKT_MS && !S.aus && state.halt <= 0) {
      state.rest -= K.TAKT_MS;
      bis += K.TAKT_MS;
      if (state.autopilot) state.zieht = pilot.druck(state.autopilot, S);
      else while (state.wechsel.length && (state.wechsel[0].ms <= bis || state.wechsel.length > 6)) state.zieht = state.wechsel.shift().zieht;
      const k = S.tick % K.EIN;
      if (k === 0) state.maske = 0;
      if (state.zieht) state.maske |= 1 << k;
      kern.schritt(S, state.zieht);
      if (S.tick % K.EIN === 0) gegner?.takt(S.punkte, probeOrt(S.aus ? 8 : 0));
      nachSchritt(S);
      if (S.aus) {
        // Die angebrochene Probe noch ganz hinschreiben; danach läuft nur noch die Uhr.
        const fertig = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS;
        if (fertig > S.ms) { S.ms = fertig; gegner?.takt(S.punkte, probeOrt(8)); }
        state.rest = 0;
      }
    }
    // Was noch in der Schlange steht, gilt spätestens im nächsten Bild.
    if (!state.autopilot && state.wechsel.length && state.halt <= 0) for (const w of state.wechsel) w.ms = 0;
  }

  // Der Drachen im Bild, sein Schwanz, das Drumherum.
  function nebenbei(dt) {
    const S = state.S, tot = Boolean(state.endet);
    teileTakt(dt);
    seileTakt(dt);
    const r = tot || state.halt > 0 ? 0 : state.rest / 1000;
    if (state.phase === "bereit") {
      state.x = Math.sin(state.zeit * 0.9) * 26; state.y = K.START_Y + Math.sin(state.zeit * 1.6) * 12;
      state.h = S.h; state.tempo = 0;
    } else if (!tot) {
      state.x = S.x + S.vx * r; state.y = S.y + S.vy * r;
      state.h = S.h - (S.straff ? 0 : S.w * r);
      state.tempo += (clamp(Math.hypot(S.vx, S.vy) / 1100, 0, 1.8) - state.tempo) * (1 - Math.exp(-dt * 18));
    }
    if (state.sturz) {
      const q = state.sturz;
      q.t += dt;
      if (q.dach && q.y < kern.boden(q.x) + 26 && q.vy < 0) { q.vy = -q.vy * 0.3; q.vx *= 0.6; q.w *= 0.4; }
      q.vy += (-250 - q.vy) * (1 - Math.exp(-dt * 1.9));
      q.vx += (Math.sin(q.t * 4) * 90 - q.vx) * (1 - Math.exp(-dt * 1.7));
      q.x += q.vx * dt; q.y = Math.max(kern.boden(q.x) + 20, q.y + q.vy * dt); q.h += q.w * dt;
      state.x = q.x; state.y = q.y; state.h = q.h; state.tempo *= Math.exp(-dt * 5);
    }
    // Strecken und Stauchen: eine Feder.
    const ziel = S.straff && !tot ? 0.5 + 0.5 * state.tempo : 0;
    state.streckV += (ziel - state.streck) * 420 * dt - state.streckV * 17 * dt;
    state.streck = clamp(state.streck + state.streckV * dt, -0.8, 1.7);
    state.flatter += dt * (S.straff ? 26 : 13);
    // Der Schwanz: Glied um Glied hinterher.
    const Z = state.schwanz, hx = Math.cos(state.h), hy = Math.sin(state.h);
    Z.x[0] = state.x - hx * 58; Z.y[0] = state.y - hy * 58;
    const wind = S.wind * 0.12;
    for (let i = 1; i < SCHWANZ; i += 1) {
      Z.y[i] -= dt * 150; Z.x[i] += dt * (wind + Math.sin(state.zeit * 9 + i * 0.8) * 70);
      const dx = Z.x[i] - Z.x[i - 1], dy = Z.y[i] - Z.y[i - 1], l = Math.hypot(dx, dy) || 1, weit = 19;
      if (l > weit || i === 1) { Z.x[i] = Z.x[i - 1] + (dx / l) * weit; Z.y[i] = Z.y[i - 1] + (dy / l) * weit; }
    }
    if (!tot && S.straff && state.tempo > 0.55 && state.phase !== "bereit" && Math.random() < dt * 60) teil(0, state.x - hx * 40 + (Math.random() - 0.5) * 50, state.y - hy * 40 + (Math.random() - 0.5) * 50, S.vx * 0.1, S.vy * 0.1, 0.45, 4.5);
    state.jubel *= Math.exp(-dt * 0.9);
    state.hand += ((S.straff && !tot ? 1 : 0) - state.hand) * (1 - Math.exp(-dt * 16));
    state.ruck *= Math.exp(-dt * 7.5);
    state.zoom *= Math.exp(-dt * 5);
    state.stufe = stufeBei(S.ms / 1000);
    if (state.stufe > 3.2 && !tot && Math.random() < dt * 0.55 && state.raketen.length < 6) state.raketen.push({ t: 0, lang: 1.6, x: (Math.random() * 2 - 1) * (view.breitW || 500) * 0.9, y: 620 + Math.random() * 560, f: (Math.random() * 4) | 0, r: 50 + Math.random() * 60, fern: true });
    if (state.hinweis && state.zeit > state.hinweis.bis) state.hinweis = null;
  }

  function takt(dt) {
    if (state.halt > 0) { state.halt -= dt; state.zeit += dt * 0.2; seileTakt(dt * 0.2); klangTakt(); return; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    else if (state.phase === "spiel") {
      // Ist die Runde aus, läuft nur die Uhr weiter: So sieht man das Ende
      // beim Zuschauen so lange wie damals, bevor die Tafel kommt.
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, probeOrt(8));
    } else if (state.phase === "bereit") bereitTakt(dt);
    nebenbei(dt);
    klangTakt();
  }
  // Vor dem Start dreht er sich gemächlich an der Schnur.
  function bereitTakt() {
    const S = state.S;
    // Die Nase zeigt nach oben und wiegt sich: Der erste Zug geht in den Himmel.
    S.h = Math.PI / 2 + 0.16 * Math.sin(state.zeit * 1.7);
    for (const e of S.fremde) kern.beuteOrt(S.W, e.f, Math.sin(state.zeit * 0.5) * 0.5, e);
  }

  // Wird es zäh, malt die Szene mit weniger Bildpunkten – flüssig geht vor.
  function gueteTakt(sekunden) {
    if (view.fest || state.phase === "bereit" || sekunden > 0.2 || document.hidden) { view.langsam = 0; return; }
    view.schnitt += (sekunden - view.schnitt) * 0.06;
    // Hat weniger Auflösung nichts gebracht und kommt genau jedes zweite Bild,
    // spart das Gerät Strom (30 Bilder je Sekunde): zurück zur vollen Schärfe.
    if (view.vorher) {
      view.seit += sekunden;
      if (view.seit > 1.3) {
        if (view.schnitt > 0.0315 && view.schnitt < 0.0352 && view.schnitt > view.vorher * 0.93) { view.guete = 1; view.fest = true; view.cssW = 0; }
        view.vorher = 0;
      }
      return;
    }
    if (sekunden > 0.0215) view.langsam += sekunden; else view.langsam = Math.max(0, view.langsam - sekunden * 0.6);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (gl && view.guete < 0.5 && sekunden > 0.036) view.zaeh = (view.zaeh || 0) + sekunden;
    if (view.langsam > 0.9) { neu = Math.max(0.45, view.guete * 0.82); if (neu < view.guete) { view.vorher = view.schnitt; view.seit = 0; } }
    else if (view.schnell > 12 && view.guete < 0.99 && view.hoch < 1) { neu = Math.min(1, view.guete / 0.82); view.hoch += 1; }
    if (neu === view.guete) return;
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    gueteTakt((now - last) / 1000);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // y zeigt in der Welt nach oben. cx, cy: wo der Punkt (0, 0) steht
  // (CSS-Pixel); s: CSS-Pixel je Einheit. Hoch und quer zeigen denselben
  // Himmel ganz; was übrig bleibt, ist Stadt, Ferne und Fest.
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 0.39, cx: 0, cy: 0, breitW: 500, unten: -300, oben: 1300,
    guete: 1, langsam: 0, schnell: 0, hoch: 0, fest: false, schnitt: 0.016, vorher: 0, seit: 0, ox: 0, oy: 0, z: 1,
  };
  const HALB = 507;                // so weit reicht das Bild auf jeder Seite mindestens
  const bildX = (x) => view.cx + (x + view.ox) * view.s * view.z;
  const bildY = (y) => view.cy - (y + view.oy) * view.s * view.z;

  function buildPlatz() {
    const platz = shell.el("div", "dra-platz");
    feld = shell.el("div", "dra-feld");
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const grenze = gl ? 3.0e6 : 0.75e6;
    const dpr = clamp(Math.min(shellApi.geraetDpr(), Math.sqrt(grenze / (cssW * cssH))), 0.7, 2.5);
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && cssW === view.mW && cssH === view.mH;
    const frei = laeuft ? view.frei : Math.min(cssH * 0.3, shell?.frei?.(feld) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    const andere = cssW !== view.mW || cssH !== view.mH || frei !== view.frei || !stadt.ok;
    Object.assign(view, { cssW, cssH, dpr, frei, mW: cssW, mH: cssH });
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    // Von den Dächern (y = 40) bis über den höchsten Drachen (y = 1290).
    const hoch = cssH - frei, unten = clamp(hoch * 0.045, 14, 60);
    view.s = Math.min(cssW / (2 * HALB), (hoch - unten) / 1250);
    const uebrig = hoch - 1250 * view.s;
    view.cx = cssW / 2;
    view.cy = cssH - Math.max(unten, uebrig * 0.68) + 40 * view.s;
    view.breitW = cssW / 2 / view.s;
    view.gr = clamp(0.34 / view.s, 1, 1.4);           // und Drachen auf ganz kleinen etwas grösser
    view.fein = clamp(0.42 / view.s, 0.8, 1.35);      // Schnüre bleiben auf jedem Bildschirm etwa gleich fein
    view.unten = -(cssH - view.cy) / view.s; view.oben = view.cy / view.s;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    view.hd = Math.min(2, Math.max(1, shellApi.geraetDpr()));
    const hw = Math.round(cssW * view.hd), hh = Math.round(cssH * view.hd);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudVoll = true;
    if (andere) { stadtMalen(); ferneStreuen(); }
  }

  // ---------------------------------------------------------------------------
  // Die Druckfarben. Eine Druckform besteht nur aus reinem Rot, Grün, Blau,
  // Weiss und Schwarz; hier steht, welche Farben das gerade sind.
  // ---------------------------------------------------------------------------
  const F = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  // Je Tageszeit: der Himmel (oben, Mitte, unten, Muster, Strahlen), die Sonne
  // (drei Farben), die ferne Stadt (drei), die nahe (Wand, Akzent, Tiefe,
  // Kontur, Fenster).
  const ZEITEN = [
    { bei: 0, o: "#F7A81B", m: "#FCC44A", u: "#FFE6A6", mu: "#E8821A", st: "#FFD977", s1: "#E5352B", s2: "#FFF0C2", s3: "#F58220", f1: "#F2A65A", f2: "#E07B3E", f3: "#C95C32", w1: "#C93A32", w2: "#1E5F8C", w3: "#F6D9A0", k: "#1C1440", w: "#FFF3D2" },
    { bei: 22, o: "#EE5B3A", m: "#FA8F4B", u: "#FFCF86", mu: "#C93A3E", st: "#FFB063", s1: "#C81D4E", s2: "#FFE9AE", s3: "#FF7A2F", f1: "#EB7A55", f2: "#C94F4B", f3: "#A83350", w1: "#A92A44", w2: "#17567F", w3: "#F5C98A", k: "#1A1240", w: "#FFEFC4" },
    { bei: 46, o: "#A31D6B", m: "#E03C73", u: "#FF9A66", mu: "#7D1160", st: "#F0588A", s1: "#FFC93C", s2: "#FFF1BF", s3: "#FF5A5F", f1: "#B93A77", f2: "#8E2468", f3: "#6E1B5C", w1: "#7A1F5C", w2: "#1F4A86", w3: "#F2A07A", k: "#170D38", w: "#FFD977" },
    { bei: 70, o: "#3A1E70", m: "#7B2A8F", u: "#D8508A", mu: "#26124F", st: "#9A3FA0", s1: "#FFD15C", s2: "#FFF6D8", s3: "#E85FA0", f1: "#5E2C86", f2: "#46206F", f3: "#34185A", w1: "#4A2474", w2: "#1C3F86", w3: "#C56B94", k: "#120A2E", w: "#FFC744" },
    { bei: 98, o: "#101749", m: "#213084", u: "#5A3C9E", mu: "#35489F", st: "#31429A", s1: "#F4F0DA", s2: "#FFFFFF", s3: "#8FB4EE", f1: "#2B2F7C", f2: "#222566", f3: "#191B52", w1: "#2C2A73", w2: "#14407A", w3: "#6F6BC0", k: "#090A26", w: "#FFC23A" },
    { bei: 150, o: "#062E3E", m: "#0C5A63", u: "#E9A23B", mu: "#0A4451", st: "#13707A", s1: "#FFE08A", s2: "#FFFFFF", s3: "#F47C48", f1: "#0F5560", f2: "#0B4450", f3: "#083542", w1: "#0D4A5C", w2: "#7A2447", w3: "#D9A05A", k: "#04161F", w: "#FFD76A" },
  ].map((z) => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, typeof v === "string" ? F(v) : v])));
  const JETZT = Object.fromEntries(Object.keys(ZEITEN[0]).filter((k) => k !== "bei").map((k) => [k, [0, 0, 0]]));
  // Die Tageszeit 0 … 5: Jede hält eine Weile, dann geht sie in die nächste über.
  function stufeBei(t) {
    for (let i = ZEITEN.length - 1; i > 0; i -= 1) if (t >= ZEITEN[i].bei - 9) return i - 1 + weich((t - ZEITEN[i].bei + 9) / 12);
    return 0;
  }
  function stimmungStellen(stufe) {
    const i = Math.min(ZEITEN.length - 2, Math.floor(stufe)), k = clamp(stufe - i, 0, 1), A = ZEITEN[i], B = ZEITEN[i + 1];
    for (const n in JETZT) for (let j = 0; j < 3; j += 1) JETZT[n][j] = lerp(A[n][j], B[n][j], k);
  }
  const KONTUR = F("#17103A"), CREME = F("#FFF4DC");
  // Die Papiere der fremden Drachen: je drei Farben. Kein Rot – Rot schneidet.
  const PAPIERE = [
    ["#12A5A0", "#FFD23F", "#0B5F73"], ["#2F6FDE", "#FFF0C9", "#F28C28"], ["#7CB518", "#FFF0C9", "#245C2E"], ["#8E4FD0", "#FFD23F", "#3B1F78"],
    ["#F2A516", "#1E4FA3", "#FFF0C9"], ["#19B5D8", "#F25CA2", "#FFF0C9"], ["#F28CB8", "#5B2C9B", "#FFF0C9"], ["#FFF7E6", "#1746B8", "#FFC21A"],
  ].map((l) => l.map(F));
  const EIGEN = PAPIERE[7];
  const ROT = [F("#E4102F"), F("#FFC21A"), F("#7A0420")];
  const SCHNUR = F("#FFF2D0"), ROT_SCHNUR = F("#FF3B4E"), EIGEN_SCHNUR = F("#FFFFFF");

  // ---------------------------------------------------------------------------
  // Die Druckformen (2D, einmal gemalt). R, G, B: erste, zweite, dritte Farbe;
  // KK: Kontur; WW: Creme oder Fensterlicht. Die Flächen sitzen immer etwas
  // neben der Kontur – wie bei einem Stoff, der von Hand bedruckt ist.
  // ---------------------------------------------------------------------------
  const R1 = "#f00", G2 = "#0f0", B3 = "#00f", KK = "#000", WW = "#fff";
  const wuerfel = kern.wuerfel;
  function neueLeinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  const BOGEN_W = 2048, BOGEN_H = 1024, DZ = 216;
  // Wo jede Form auf dem Bogen liegt: x, y, breit, hoch.
  const Q = {
    d0: [0, 0, DZ, DZ], d1: [216, 0, DZ, DZ], d2: [432, 0, DZ, DZ], d3: [648, 0, DZ, DZ], d4: [864, 0, DZ, DZ], d5: [1080, 0, DZ, DZ],
    eigen: [1296, 0, 240, 240], jaeger: [1536, 0, 240, 240], saeger: [1776, 0, 240, 240],
    meister: [0, 224, 440, 440], rosette: [448, 224, 440, 440],
    halo: [896, 248, 128, 128], punkt: [1032, 248, 64, 64], ring: [1104, 248, 128, 128], stern: [1240, 248, 128, 128], rauch: [1376, 248, 128, 128],
    strich: [1512, 248, 16, 8], strichhart: [1536, 248, 16, 16], pfeil: [1560, 248, 64, 64], fetzen: [1632, 248, 48, 48], feder: [1688, 248, 48, 48], klein: [1744, 248, 64, 64], voll: [1816, 256, 16, 16], schleife: [1840, 248, 64, 48], wimpel: [1912, 248, 64, 32], strahl: [1980, 248, 60, 128],
    lampe: [896, 384, 96, 128], wolke0: [1000, 384, 340, 150], wolke1: [1348, 384, 280, 130], wolke2: [1636, 384, 240, 110],
    taube0: [896, 544, 128, 110], taube1: [1032, 544, 128, 110], taube2: [1168, 544, 128, 110], milan: [1304, 540, 300, 170], ziel: [1610, 520, 128, 128],
    m0: [0, 672, 110, 170], m1: [112, 672, 110, 170], m2: [224, 672, 110, 170], m3: [336, 672, 110, 170], m4: [448, 672, 110, 170], m5: [560, 672, 110, 170],
    ich0: [680, 672, 210, 250], ich1: [896, 720, 210, 250], tuch: [1320, 720, 200, 90], blume: [1530, 720, 96, 96],
  };

  // Der Leib eines Kampfdrachens: eine Raute mit geschwungenen Kanten, die
  // Nase oben. r ist die halbe Höhe.
  function rautenWeg(c, r) {
    c.beginPath(); c.moveTo(0, -r);
    c.quadraticCurveTo(r * 0.46, -r * 0.62, r * 0.96, -r * 0.10);
    c.quadraticCurveTo(r * 0.5, r * 0.20, 0, r * 0.74);
    c.quadraticCurveTo(-r * 0.5, r * 0.20, -r * 0.96, -r * 0.10);
    c.quadraticCurveTo(-r * 0.46, -r * 0.62, 0, -r);
    c.closePath();
  }
  function buta(c, x, y, gr, w, f1, f2) {   // das Paisley, Grundform des Blockdrucks
    c.save(); c.translate(x, y); c.rotate(w); c.scale(gr, gr);
    c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(-0.95, 0.9, -0.9, -0.35, -0.1, -0.55); c.bezierCurveTo(0.35, -0.7, 0.5, -1.05, 0.2, -1.25); c.bezierCurveTo(1.0, -1.1, 0.95, -0.3, 0.8, 0.2); c.bezierCurveTo(0.65, 0.75, 0.4, 0.95, 0, 1); c.closePath();
    c.fillStyle = f1; c.fill();
    if (f2) { c.beginPath(); c.arc(0.02, 0.28, 0.32, 0, TAU); c.fillStyle = f2; c.fill(); }
    c.restore();
  }
  function blume(c, x, y, r, n, f1, f2, w = 0) {
    c.fillStyle = f1;
    for (let i = 0; i < n; i += 1) { const a = w + (i / n) * TAU; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.4, r * (1.25 / n + 0.06), a, 0, TAU); c.fill(); }
    c.fillStyle = f2; c.beginPath(); c.arc(x, y, r * 0.28, 0, TAU); c.fill();
  }

  function drachenMalen(c, q, art) {
    const r = q[2] * 0.44, sonst = typeof art === "string";
    c.save(); c.translate(q[0] + q[2] / 2, q[1] + q[3] * 0.53);
    // Papierrand (creme), dann die Farbe etwas daneben gedruckt.
    if (art === "eigen") { rautenWeg(c, r * 1.1); c.fillStyle = WW; c.fill(); }
    c.save(); c.translate(r * 0.022, r * 0.022);
    rautenWeg(c, r); c.fillStyle = R1; c.fill(); c.clip();
    if (art === 0) { c.fillStyle = G2; c.beginPath(); c.moveTo(0, -r); c.lineTo(r, -r); c.lineTo(r, r); c.lineTo(0, r); c.fill(); c.fillStyle = B3; c.beginPath(); c.arc(0, -r * 0.14, r * 0.3, 0, TAU); c.fill(); c.fillStyle = WW; c.beginPath(); c.arc(0, -r * 0.14, r * 0.14, 0, TAU); c.fill(); }
    if (art === 1) { c.fillStyle = G2; for (let i = -2; i < 4; i += 2) { c.beginPath(); c.moveTo(-r, i * r * 0.24 + r * 0.24); c.lineTo(0, i * r * 0.24 - r * 0.12); c.lineTo(r, i * r * 0.24 + r * 0.24); c.lineTo(r, i * r * 0.24 + r * 0.46); c.lineTo(0, i * r * 0.24 + r * 0.1); c.lineTo(-r, i * r * 0.24 + r * 0.46); c.fill(); } c.fillStyle = B3; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.42, -r * 0.6); c.lineTo(-r * 0.42, -r * 0.6); c.fill(); }
    if (art === 2) { c.fillStyle = B3; c.beginPath(); c.moveTo(-r, -r * 0.1); c.lineTo(0, -r * 0.1); c.lineTo(0, r); c.lineTo(-r, r); c.fill(); c.beginPath(); c.moveTo(r, -r * 0.1); c.lineTo(0, -r * 0.1); c.lineTo(0, -r); c.lineTo(r, -r); c.fill(); blume(c, 0, -r * 0.12, r * 0.4, 8, G2, R1); }
    if (art === 3) { c.fillStyle = G2; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.42, -r * 0.16, r * 0.22, 0, TAU); c.fill(); } c.fillStyle = B3; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.42, -r * 0.16, r * 0.1, 0, TAU); c.fill(); } c.beginPath(); c.moveTo(-r * 0.3, r * 0.5); c.lineTo(0, r * 0.12); c.lineTo(r * 0.3, r * 0.5); c.lineTo(0, r); c.fill(); }
    if (art === 4) { c.fillStyle = G2; c.beginPath(); c.arc(0, -r * 0.1, r * 0.52, 0, TAU); c.fill(); c.fillStyle = R1; for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(0, -r * 0.1); c.lineTo(Math.cos(a) * r * 0.55, -r * 0.1 + Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a + 0.26) * r * 0.55, -r * 0.1 + Math.sin(a + 0.26) * r * 0.55); c.fill(); } c.fillStyle = B3; c.beginPath(); c.arc(0, -r * 0.1, r * 0.2, 0, TAU); c.fill(); }
    if (art === 5) { c.fillStyle = G2; c.fillRect(-r, -r * 0.34, 2 * r, r * 0.16); c.fillRect(-r, r * 0.02, 2 * r, r * 0.16); c.fillStyle = B3; c.fillRect(-r, -r * 0.16, 2 * r, r * 0.16); buta(c, 0, -r * 0.5, r * 0.16, 0.2, WW, R1); }
    if (art === "eigen") {
      c.fillStyle = G2; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.55, -r * 0.52); c.lineTo(0, -r * 0.28); c.lineTo(-r * 0.55, -r * 0.52); c.fill();
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r, -r * 0.12); c.lineTo(s * r * 0.42, -r * 0.02); c.lineTo(s * r * 0.5, r * 0.4); c.fill(); }
      blume(c, 0, r * 0.05, r * 0.32, 10, B3, G2, 0.3);
      c.fillStyle = B3; c.beginPath(); c.moveTo(0, -r * 1.02); c.lineTo(r * 0.24, -r * 0.76); c.lineTo(0, -r * 0.62); c.lineTo(-r * 0.24, -r * 0.76); c.fill();
    }
    if (art === "jaeger") {
      c.fillStyle = B3; c.beginPath(); c.moveTo(0, -r * 0.7); c.lineTo(r * 0.5, r * 0.05); c.lineTo(0, r * 0.35); c.lineTo(-r * 0.5, r * 0.05); c.fill();
      c.fillStyle = G2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * 0.08, -r * 0.16); c.lineTo(s * r * 0.42, -r * 0.34); c.lineTo(s * r * 0.36, -r * 0.04); c.fill(); }
      c.fillStyle = WW; for (let i = -2; i <= 2; i += 1) { c.beginPath(); c.moveTo(i * r * 0.13 - r * 0.06, r * 0.08); c.lineTo(i * r * 0.13 + r * 0.06, r * 0.08); c.lineTo(i * r * 0.13, r * 0.25); c.fill(); }
    }
    c.restore();
    if (art === "jaeger") { c.fillStyle = G2; for (const s of [-1, 1]) for (let i = 0; i < 6; i += 1) { const k = i / 6, x = s * lerp(0.1, 0.92, k) * r, y = lerp(-0.94, -0.18, k ** 1.25) * r; c.beginPath(); c.moveTo(x, y - r * 0.03); c.lineTo(x + s * r * 0.17, y + r * 0.02); c.lineTo(x + s * r * 0.13, y + r * 0.13); c.fill(); } }
    // Das kleine Heck, die zwei Stäbe, die Kontur.
    c.fillStyle = sonst ? B3 : G2; c.beginPath(); c.moveTo(0, r * 0.62); c.lineTo(r * 0.24, r * 0.98); c.lineTo(-r * 0.24, r * 0.98); c.closePath(); c.fill();
    c.strokeStyle = KK; c.lineJoin = "round"; c.lineCap = "round";
    c.lineWidth = r * 0.05; c.stroke();
    rautenWeg(c, r); c.lineWidth = r * (sonst ? 0.075 : 0.06); c.stroke();
    c.lineWidth = r * 0.035; c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r * 0.74); c.moveTo(-r * 0.96, -r * 0.1); c.quadraticCurveTo(0, -r * 0.72, r * 0.96, -r * 0.1); c.stroke();
    c.restore();
  }

  function menschMalen(c, q, p) {
    // Sechs Leute auf den Dächern: Rücken oder Seite, die Arme zum Himmel.
    const x = q[0] + q[2] / 2, y = q[1] + q[3] - 4, r = (dx, dy, w, h, f, rr = 6) => { c.fillStyle = f; c.beginPath(); c.roundRect(x + dx, y + dy, w, h, rr); c.fill(); };
    const [kleid, hose, haar] = [[R1, B3, KK], [G2, KK, KK], [B3, R1, KK], [R1, G2, KK], [G2, B3, WW], [B3, G2, KK]][p];
    const arm = (sx, hx, hy) => { c.strokeStyle = KK; c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = 15; c.beginPath(); c.moveTo(x + sx, y - 92); c.quadraticCurveTo(x + sx + (hx - sx) * 0.9, y - 98, x + hx, y + hy); c.stroke(); c.strokeStyle = kleid; c.lineWidth = 9; c.stroke(); c.fillStyle = WW; c.beginPath(); c.arc(x + hx, y + hy, 6, 0, TAU); c.fill(); };
    const rock = p % 2 === 1;
    if (rock) { c.fillStyle = KK; c.beginPath(); c.moveTo(x - 16, y - 74); c.lineTo(x + 16, y - 74); c.lineTo(x + 30, y); c.lineTo(x - 30, y); c.fill(); c.fillStyle = hose === KK ? R1 : hose; c.beginPath(); c.moveTo(x - 11, y - 70); c.lineTo(x + 14, y - 70); c.lineTo(x + 26, y - 5); c.lineTo(x - 23, y - 5); c.fill(); c.fillStyle = WW; c.fillRect(x - 22, y - 16, 46, 4); } else { r(-15, -56, 13, 56, KK, 4); r(3, -56, 13, 56, KK, 4); r(-12, -54, 8, 48, hose, 3); r(6, -54, 8, 48, hose, 3); }
    r(-19, -104, 38, 54, KK, 11); r(-14, -101, 31, 47, kleid, 9);
    if (p === 1 || p === 4) { c.strokeStyle = WW; c.lineWidth = 6; c.beginPath(); c.moveTo(x - 14, y - 98); c.lineTo(x + 14, y - 60); c.stroke(); }
    arm(-13, [-34, -26, -40, -22, -36, -18][p], [-140, -150, -122, -156, -138, -150][p]); arm(13, [30, 38, 22, 36, 26, 40][p], [-150, -126, -154, -142, -156, -128][p]);
    c.fillStyle = KK; c.beginPath(); c.arc(x, y - 120, 17, 0, TAU); c.fill();
    if (haar === WW) { c.fillStyle = WW; c.beginPath(); c.ellipse(x, y - 127, 18, 12, 0, 0, TAU); c.fill(); c.fillStyle = R1; c.fillRect(x - 17, y - 125, 34, 5); }
    if (p === 3) { c.fillStyle = KK; c.beginPath(); c.arc(x + 4, y - 137, 8, 0, TAU); c.fill(); c.fillStyle = WW; c.beginPath(); c.arc(x + 9, y - 141, 4, 0, TAU); c.fill(); }
    if (p === 5) { c.strokeStyle = KK; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 4, y - 112); c.quadraticCurveTo(x - 10, y - 84, x - 2, y - 66); c.stroke(); }
  }

  // Die eigene Figur von hinten: Turban, wehendes Tuch, die Spule in der Hand.
  // zug 0: locker und aufrecht; 1: Sie stemmt sich gegen die Schnur.
  function ichMalen(c, q, zug) {
    c.save(); c.translate(q[0] + q[2] / 2, q[1] + q[3] - 6); c.lineCap = "round"; c.lineJoin = "round";
    const n = zug ? 10 : 0, dick = (w, f, weg) => { c.beginPath(); weg(); c.strokeStyle = KK; c.lineWidth = w + 9; c.stroke(); c.strokeStyle = f; c.lineWidth = w; c.stroke(); };
    // Beine
    dick(19, B3, () => { c.moveTo(-9, -78); c.lineTo(zug ? -34 : -17, -4); }); dick(19, B3, () => { c.moveTo(9, -78); c.lineTo(zug ? 27 : 17, -4); });
    c.fillStyle = KK; for (const s of zug ? [-38, 31] : [-20, 20]) { c.beginPath(); c.ellipse(s, -3, 16, 8, 0, 0, TAU); c.fill(); }
    // Rumpf: das lange Hemd mit bedrucktem Saum
    c.fillStyle = KK; c.beginPath(); c.moveTo(-31, -150 + n); c.quadraticCurveTo(0, -166 + n, 31, -150 + n); c.lineTo(36, -54); c.quadraticCurveTo(0, -42, -36, -54); c.closePath(); c.fill();
    c.fillStyle = WW; c.beginPath(); c.moveTo(-24, -146 + n); c.quadraticCurveTo(2, -158 + n, 28, -146 + n); c.lineTo(32, -59); c.quadraticCurveTo(2, -49, -30, -59); c.closePath(); c.fill();
    c.fillStyle = R1; c.beginPath(); c.moveTo(-29, -73); c.quadraticCurveTo(2, -63, 31, -73); c.lineTo(32, -59); c.quadraticCurveTo(2, -49, -30, -59); c.fill();
    for (let i = -2; i <= 2; i += 1) buta(c, i * 11 + 1, -88 + Math.abs(i) * -1, 5, 0.3, G2, null);
    c.fillStyle = R1; for (const [a, b] of [[-10, -126], [12, -128], [1, -108]]) { c.beginPath(); c.arc(a, b + n * 0.7, 3.4, 0, TAU); c.fill(); }
    // Das Tuch, das im Wind steht
    dick(13, R1, () => { c.moveTo(-14, -146 + n); c.quadraticCurveTo(-52, -140 + n, -64, -112 + n - zug * 18); c.quadraticCurveTo(-74, -92, -92, -98 - zug * 16); });
    // Kopf mit Turban
    c.fillStyle = KK; c.beginPath(); c.arc(1, -176 + n, 21, 0, TAU); c.fill();
    c.fillStyle = KK; c.beginPath(); c.ellipse(1, -188 + n, 29, 21, -0.12, 0, TAU); c.fill();
    c.fillStyle = G2; c.beginPath(); c.ellipse(3, -188 + n, 24, 16, -0.12, 0, TAU); c.fill();
    c.strokeStyle = R1; c.lineWidth = 4; for (const d of [-7, 1, 9]) { c.beginPath(); c.moveTo(-19, -186 + n + d * 0.6); c.quadraticCurveTo(4, -200 + n + d, 25, -190 + n + d * 0.5); c.stroke(); }
    dick(8, G2, () => { c.moveTo(-14, -176 + n); c.quadraticCurveTo(-24, -160 + n, -20, -146 + n); });
    // Die Arme: locker weit auseinander, im Zug beide vor der Brust hochgerissen.
    if (zug) { dick(13, WW, () => { c.moveTo(-25, -140 + n); c.quadraticCurveTo(-48, -166, -16, -206); }); dick(13, WW, () => { c.moveTo(27, -140 + n); c.quadraticCurveTo(52, -176, 16, -218); }); } else { dick(13, WW, () => { c.moveTo(-25, -140); c.quadraticCurveTo(-60, -138, -58, -184); }); dick(13, WW, () => { c.moveTo(27, -140); c.quadraticCurveTo(52, -166, 14, -214); }); }
    c.fillStyle = KK; for (const [a, b] of zug ? [[-14, -210], [14, -222]] : [[-58, -188], [12, -218]]) { c.beginPath(); c.arc(a, b, 9, 0, TAU); c.fill(); }
    // Die Spule
    c.save(); c.translate(zug ? 0 : -58, zug ? -206 : -198); c.rotate(zug ? 0.3 : -0.35); c.fillStyle = KK; c.fillRect(-32, -5, 64, 10); c.beginPath(); c.roundRect(-20, -15, 40, 30, 7); c.fill(); c.fillStyle = B3; c.beginPath(); c.roundRect(-15, -11, 32, 23, 5); c.fill(); c.strokeStyle = WW; c.lineWidth = 2.4; for (let i = -10; i < 16; i += 6) { c.beginPath(); c.moveTo(i, -10); c.lineTo(i + 3, 11); c.stroke(); } c.restore();
    c.restore();
  }

  function vogelMalen(c, q, p) {
    c.save(); c.translate(q[0] + q[2] / 2, q[1] + q[3] / 2); c.lineJoin = "round";
    const hub = [-34, 2, 32][p];
    const weg = (g) => { c.beginPath(); c.moveTo(48 + g, 0); c.quadraticCurveTo(38, -13 - g, 16, -12 - g); c.quadraticCurveTo(6, -10 + hub * 0.7 - g, -16, hub * 1.25 - g); c.quadraticCurveTo(-26 - g, hub * 0.9, -20, 0); c.lineTo(-52 - g, -9 - g); c.lineTo(-56 - g, 9 + g); c.lineTo(-18, 9 + g); c.quadraticCurveTo(22, 16 + g, 48 + g, 0); c.closePath(); };
    weg(5); c.fillStyle = KK; c.fill(); weg(0); c.fillStyle = WW; c.fill();
    c.fillStyle = B3; c.beginPath(); c.moveTo(6, -6 + hub * 0.3); c.quadraticCurveTo(-2, hub * 0.8, -15, hub * 1.1); c.quadraticCurveTo(-16, hub * 0.5, -10, 0); c.fill();
    c.fillStyle = G2; c.beginPath(); c.arc(30, -2, 6, 0, TAU); c.fill(); c.fillStyle = KK; c.beginPath(); c.arc(38, -4, 2.8, 0, TAU); c.fill();
    c.fillStyle = R1; c.beginPath(); c.moveTo(47, -2); c.lineTo(58, 2); c.lineTo(46, 4); c.fill();
    c.restore();
  }
  function milanMalen(c, q) {
    c.save(); c.translate(q[0] + q[2] / 2, q[1] + q[3] / 2 + 8);
    const weg = (g) => { c.beginPath(); c.moveTo(0, -46 - g); c.quadraticCurveTo(12 + g, -40, 13 + g, -24); c.quadraticCurveTo(60, -50 - g, 100, -36 - g); c.lineTo(140 + g, -8 - g); for (let i = 0; i < 5; i += 1) c.lineTo(132 - i * 13 + g * 0.4, 8 + g + (i % 2 ? -8 : 6) - i * 1.5); c.quadraticCurveTo(38, 4 + g, 14 + g, 14); c.lineTo(24 + g, 56 + g); c.lineTo(0, 44 + g); c.lineTo(-24 - g, 56 + g); c.lineTo(-14 - g, 14); c.quadraticCurveTo(-38, 4 + g, -80, 8 + g); for (let i = 4; i >= 0; i -= 1) c.lineTo(-132 + i * 13 - g * 0.4, 8 + g + (i % 2 ? -8 : 6) - i * 1.5); c.lineTo(-140 - g, -8 - g); c.lineTo(-100, -36 - g); c.quadraticCurveTo(-60, -50 - g, -13 - g, -24); c.quadraticCurveTo(-12 - g, -40, 0, -46 - g); c.closePath(); };
    weg(6); c.fillStyle = WW; c.fill(); weg(0); c.fillStyle = KK; c.fill();
    c.fillStyle = R1; for (const s of [-1, 1]) { for (let i = 0; i < 5; i += 1) { c.beginPath(); c.ellipse(s * (34 + i * 18), -20 + i * 1.5, 6.5, 12, s * 0.25, 0, TAU); c.fill(); } }
    c.fillStyle = G2; c.beginPath(); c.moveTo(-5, -40); c.lineTo(5, -40); c.lineTo(0, -56); c.fill();
    c.restore();
  }

  function mandalaMalen(c, x, y, R, aussen) {
    // Die Sonne: Kränze aus Blättern, Punkten und Paisleys.
    c.save(); c.translate(x, y);
    const kranz = (n, r0, l, b, f) => { c.fillStyle = f; for (let i = 0; i < n; i += 1) { c.save(); c.rotate((i / n) * TAU); c.beginPath(); c.moveTo(0, -r0); c.quadraticCurveTo(b, -r0 - l * 0.45, 0, -r0 - l); c.quadraticCurveTo(-b, -r0 - l * 0.45, 0, -r0); c.fill(); c.restore(); } };
    const punkte = (n, r0, p, f) => { c.fillStyle = f; for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU; c.beginPath(); c.arc(Math.cos(a) * r0, Math.sin(a) * r0, p, 0, TAU); c.fill(); } };
    const scheibe = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); };
    if (aussen) {
      kranz(32, R * 0.74, R * 0.25, R * 0.085, B3); kranz(32, R * 0.76, R * 0.15, R * 0.04, WW);
      scheibe(R * 0.77, R1); c.fillStyle = WW; for (let i = 0; i < 32; i += 1) { c.save(); c.rotate(((i + 0.5) / 32) * TAU); buta(c, 0, -R * 0.68, R * 0.045, 0, i % 2 ? WW : B3, R1); c.restore(); }
      scheibe(R * 0.6, WW); scheibe(R * 0.585, R1); punkte(48, R * 0.555, R * 0.012, WW);
    } else {
      scheibe(R * 0.98, B3); kranz(24, R * 0.52, R * 0.42, R * 0.17, R1); kranz(24, R * 0.56, R * 0.27, R * 0.08, WW);
      scheibe(R * 0.56, R1); punkte(24, R * 0.49, R * 0.028, WW); kranz(12, R * 0.14, R * 0.3, R * 0.16, B3); kranz(12, R * 0.16, R * 0.2, R * 0.08, WW); scheibe(R * 0.15, WW); scheibe(R * 0.09, R1);
    }
    c.restore();
  }

  let bogen = null;
  function bogenMalen() {
    if (bogen) return bogen;
    bogen = neueLeinwand(BOGEN_W, BOGEN_H);
    const c = bogen.getContext("2d"), z = wuerfel(17);
    for (let i = 0; i < 6; i += 1) drachenMalen(c, Q[`d${i}`], i);
    drachenMalen(c, Q.eigen, "eigen"); drachenMalen(c, Q.jaeger, "jaeger");
    { // der rote Kreiser: ein Sägeblatt aus Papier
      const q = Q.saeger, x = q[0] + 120, y = q[1] + 120;
      c.save(); c.translate(x, y); c.lineJoin = "round";
      const blatt = (g) => { c.beginPath(); for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; c.lineTo(Math.cos(a) * (76 + g), Math.sin(a) * (76 + g)); c.lineTo(Math.cos(a + 0.42) * (108 + g), Math.sin(a + 0.42) * (108 + g)); } c.closePath(); };
      blatt(4); c.fillStyle = KK; c.fill(); blatt(-4); c.fillStyle = G2; c.fill();
      c.fillStyle = KK; c.beginPath(); c.arc(0, 0, 78, 0, TAU); c.fill(); c.fillStyle = R1; c.beginPath(); c.arc(1, 1, 72, 0, TAU); c.fill();
      blume(c, 0, 0, 58, 6, B3, G2); c.fillStyle = KK; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.restore();
    }
    { // der Meisterdrachen: ein Gesicht mit Augen, Zähnen und Flammen
      const q = Q.meister; drachenMalen(c, q, "meister");
      const r = q[2] * 0.44; c.save(); c.translate(q[0] + q[2] / 2, q[1] + q[3] * 0.53);
      c.save(); rautenWeg(c, r * 0.94); c.clip();
      for (let i = 0; i < 9; i += 1) { c.save(); c.rotate((i - 4) * 0.33); c.fillStyle = i % 2 ? G2 : B3; c.beginPath(); c.moveTo(-r * 0.1, -r * 0.42); c.quadraticCurveTo(-r * 0.06, -r * 0.8, 0, -r * 1.05); c.quadraticCurveTo(r * 0.06, -r * 0.8, r * 0.1, -r * 0.42); c.fill(); c.restore(); }
      c.fillStyle = B3; c.beginPath(); c.ellipse(0, -r * 0.08, r * 0.56, r * 0.4, 0, 0, TAU); c.fill();
      for (const s of [-1, 1]) { c.fillStyle = KK; c.beginPath(); c.ellipse(s * r * 0.27, -r * 0.18, r * 0.22, r * 0.16, s * 0.3, 0, TAU); c.fill(); c.fillStyle = WW; c.beginPath(); c.ellipse(s * r * 0.27, -r * 0.18, r * 0.18, r * 0.12, s * 0.3, 0, TAU); c.fill(); c.fillStyle = R1; c.beginPath(); c.arc(s * r * 0.24, -r * 0.16, r * 0.09, 0, TAU); c.fill(); c.fillStyle = KK; c.beginPath(); c.arc(s * r * 0.24, -r * 0.16, r * 0.045, 0, TAU); c.fill(); c.strokeStyle = G2; c.lineWidth = r * 0.05; c.lineCap = "round"; c.beginPath(); c.moveTo(s * r * 0.08, -r * 0.32); c.quadraticCurveTo(s * r * 0.3, -r * 0.48, s * r * 0.56, -r * 0.3); c.stroke(); }
      c.fillStyle = KK; c.beginPath(); c.moveTo(-r * 0.34, r * 0.1); c.quadraticCurveTo(0, r * 0.02, r * 0.34, r * 0.1); c.quadraticCurveTo(0, r * 0.56, -r * 0.34, r * 0.1); c.fill();
      c.fillStyle = WW; for (let i = -2; i <= 2; i += 1) { c.beginPath(); c.moveTo(i * r * 0.12 - r * 0.055, r * 0.07); c.lineTo(i * r * 0.12 + r * 0.055, r * 0.07); c.lineTo(i * r * 0.12, r * 0.19); c.fill(); }
      c.restore(); c.strokeStyle = KK; c.lineWidth = r * 0.04; rautenWeg(c, r); c.stroke(); c.restore();
    }
    mandalaMalen(c, Q.rosette[0] + 220, Q.rosette[1] + 220, 216, false);
    // Licht und Linien (weiss, werden beim Zeichnen gefärbt: erste Farbe = Rot).
    const licht = (q, stufen) => { const x = q[0] + q[2] / 2, y = q[1] + q[3] / 2, v = c.createRadialGradient(x, y, 0, x, y, q[2] / 2); stufen.forEach(([k, a]) => v.addColorStop(k, `rgba(255, 0, 0, ${a})`)); c.fillStyle = v; c.fillRect(...q); };
    licht(Q.halo, [[0, 1], [0.18, 0.66], [0.42, 0.26], [0.72, 0.07], [1, 0]]);
    licht(Q.punkt, [[0, 1], [0.72, 1], [0.9, 0], [1, 0]]);
    licht(Q.rauch, [[0, 0.75], [0.5, 0.6], [0.78, 0.22], [1, 0]]);
    licht(Q.ring, [[0, 0], [0.8, 0], [0.86, 1], [0.92, 1], [0.98, 0], [1, 0]]);
    { const q = Q.stern, x = q[0] + 64, y = q[1] + 64; c.fillStyle = R1; for (let i = 0; i < 2; i += 1) { c.save(); c.translate(x, y); c.rotate((i * TAU) / 8); c.scale(i ? 0.5 : 1, i ? 0.5 : 1); c.beginPath(); for (let j = 0; j < 4; j += 1) { const a = (j / 4) * TAU; c.lineTo(Math.cos(a) * 62, Math.sin(a) * 62); c.lineTo(Math.cos(a + TAU / 8) * 8, Math.sin(a + TAU / 8) * 8); } c.fill(); c.restore(); } }
    // Schnüre werden winzig gezeichnet: Darum ist ihre Druckform auch klein und seitlich etwas länger.
    for (const [q, h, w] of [[Q.strich, 8, 0.22], [Q.strichhart, 16, 0.12]]) { const v = c.createLinearGradient(0, q[1], 0, q[1] + h); v.addColorStop(0, "rgba(255,0,0,0)"); v.addColorStop(w, "rgba(255,0,0,1)"); v.addColorStop(1 - w, "rgba(255,0,0,1)"); v.addColorStop(1, "rgba(255,0,0,0)"); c.fillStyle = v; c.fillRect(q[0] - 3, q[1], 22, h); }
    { const q = Q.pfeil; c.fillStyle = R1; c.beginPath(); c.moveTo(q[0] + 10, q[1] + 6); c.lineTo(q[0] + 58, q[1] + 32); c.lineTo(q[0] + 10, q[1] + 58); c.lineTo(q[0] + 24, q[1] + 32); c.fill(); }
    { const q = Q.fetzen; c.fillStyle = KK; c.beginPath(); c.moveTo(q[0] + 4, q[1] + 10); c.lineTo(q[0] + 40, q[1] + 3); c.lineTo(q[0] + 45, q[1] + 34); c.lineTo(q[0] + 14, q[1] + 44); c.fill(); c.fillStyle = R1; c.beginPath(); c.moveTo(q[0] + 8, q[1] + 12); c.lineTo(q[0] + 37, q[1] + 7); c.lineTo(q[0] + 41, q[1] + 31); c.lineTo(q[0] + 16, q[1] + 39); c.fill(); c.fillStyle = G2; c.fillRect(q[0] + 18, q[1] + 16, 14, 8); }
    { const q = Q.feder; c.fillStyle = KK; c.beginPath(); c.ellipse(q[0] + 24, q[1] + 24, 21, 8.5, 0.6, 0, TAU); c.fill(); c.fillStyle = WW; c.beginPath(); c.ellipse(q[0] + 24, q[1] + 24, 18, 6, 0.6, 0, TAU); c.fill(); }
    { const q = Q.klein; c.save(); c.translate(q[0] + 32, q[1] + 34); rautenWeg(c, 29); c.fillStyle = R1; c.fill(); c.clip(); c.fillStyle = G2; c.fillRect(0, -40, 40, 80); c.restore(); c.save(); c.translate(q[0] + 32, q[1] + 34); rautenWeg(c, 29); c.strokeStyle = KK; c.lineWidth = 3; c.stroke(); c.restore(); }
    { const q = Q.voll; c.fillStyle = R1; c.fillRect(...q); }
    { const q = Q.schleife; c.save(); c.translate(q[0] + 32, q[1] + 24); for (const s of [-1, 1]) { c.fillStyle = KK; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 29, -19); c.lineTo(s * 29, 19); c.fill(); c.fillStyle = s < 0 ? R1 : G2; c.beginPath(); c.moveTo(s * 5, 0); c.lineTo(s * 25, -13); c.lineTo(s * 25, 13); c.fill(); } c.restore(); }
    { const q = Q.wimpel; c.fillStyle = KK; c.beginPath(); c.moveTo(q[0], q[1] + 1); c.lineTo(q[0] + 62, q[1] + 16); c.lineTo(q[0], q[1] + 31); c.fill(); c.fillStyle = R1; c.beginPath(); c.moveTo(q[0] + 2, q[1] + 5); c.lineTo(q[0] + 50, q[1] + 16); c.lineTo(q[0] + 2, q[1] + 27); c.fill(); }
    { const q = Q.strahl, v = c.createLinearGradient(0, q[1], 0, q[1] + 128); v.addColorStop(0, "rgba(255,0,0,0)"); v.addColorStop(1, "rgba(255,0,0,1)"); c.fillStyle = v; c.beginPath(); c.moveTo(q[0] + 30, q[1]); c.lineTo(q[0] + 56, q[1] + 128); c.lineTo(q[0] + 4, q[1] + 128); c.fill(); }
    { const q = Q.lampe; c.save(); c.translate(q[0] + 48, q[1] + 64); c.fillStyle = KK; c.beginPath(); c.roundRect(-40, -48, 80, 96, 26); c.fill(); c.fillStyle = R1; c.beginPath(); c.roundRect(-34, -42, 70, 86, 22); c.fill(); c.fillStyle = G2; c.beginPath(); c.ellipse(1, 2, 22, 34, 0, 0, TAU); c.fill(); c.fillStyle = WW; c.beginPath(); c.ellipse(1, 6, 10, 18, 0, 0, TAU); c.fill(); c.strokeStyle = KK; c.lineWidth = 3; for (const y of [-22, 0, 22]) { c.beginPath(); c.moveTo(-36, y); c.quadraticCurveTo(0, y + 7, 36, y); c.stroke(); } c.fillStyle = KK; c.fillRect(-18, -56, 36, 10); c.fillRect(-18, 46, 36, 10); c.restore(); }
    for (let i = 0; i < 3; i += 1) { // Wolken: Schnörkel in Lagen
      const q = Q[`wolke${i}`], n = [7, 6, 5][i], x0 = q[0] + q[2] / 2, y0 = q[1] + q[3] - 26;
      const lage = (f, g, dy) => { c.fillStyle = f; for (let j = 0; j < n; j += 1) { const k = (j + 0.5) / n * 2 - 1; const r = q[3] * (0.40 - 0.24 * k * k) * (0.86 + 0.28 * ((j * 7 + i) % 3) / 2) + g; c.beginPath(); c.arc(x0 + k * (q[2] / 2 - 34), y0 - r * 0.62 + dy, Math.max(4, r), 0, TAU); c.fill(); } c.beginPath(); c.roundRect(x0 - q[2] / 2 + 14 - g, y0 - 14 - g + dy, q[2] - 28 + 2 * g, 28 + 2 * g, 14 + g); c.fill(); };
      lage(B3, 5, 0); lage(R1, 0, 0);
      c.strokeStyle = B3; c.lineWidth = 4; c.lineCap = "round";
      for (let j = 0; j < n; j += 1) { const k = (j + 0.5) / n * 2 - 1, r = q[3] * (0.40 - 0.24 * k * k) * 0.62, x = x0 + k * (q[2] / 2 - 34), y = y0 - r * 0.8; c.beginPath(); for (let w = 0; w < 5.2; w += 0.2) c.lineTo(x + Math.cos(w * 1.35 + 2.6) * r * (1 - w / 6), y + Math.sin(w * 1.35 + 2.6) * r * (1 - w / 6)); c.stroke(); }
    }
    for (let i = 0; i < 3; i += 1) vogelMalen(c, Q[`taube${i}`], i);
    milanMalen(c, Q.milan);
    { const q = Q.ziel; c.save(); c.translate(q[0] + 64, q[1] + 64); c.strokeStyle = R1; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 42, 0, TAU); c.stroke(); c.fillStyle = R1; for (let i = 0; i < 4; i += 1) { c.save(); c.rotate((i / 4) * TAU); c.beginPath(); c.moveTo(0, -30); c.lineTo(-11, -60); c.lineTo(11, -60); c.fill(); c.restore(); } c.restore(); }
    for (let i = 0; i < 6; i += 1) menschMalen(c, Q[`m${i}`], i);
    ichMalen(c, Q.ich0, 0); ichMalen(c, Q.ich1, 1);
    { const q = Q.blume; blume(c, q[0] + 48, q[1] + 48, 44, 10, R1, G2); }
    { const q = Q.tuch; c.fillStyle = KK; c.fillRect(q[0] + 2, q[1] + 2, 196, 86); c.fillStyle = R1; c.fillRect(q[0] + 7, q[1] + 6, 188, 79); c.fillStyle = G2; c.fillRect(q[0] + 7, q[1] + 68, 188, 9); for (let i = 0; i < 6; i += 1) buta(c, q[0] + 26 + i * 31, q[1] + 38, 13, z() * 0.6, WW, B3); }
    return bogen;
  }

  // Die Sonne, gross, auf eigenem Bogen.
  let sonnenBogen = null;
  function sonneMalen() { if (!sonnenBogen) { sonnenBogen = neueLeinwand(1024, 1024); mandalaMalen(sonnenBogen.getContext("2d"), 512, 512, 508, true); } return sonnenBogen; }

  // Der Musterstoff: R grosse Paisleys und Blüten, G feine Punkte und Sterne,
  // B das Gewebe, A Körnung (alles deckend, ohne Vormultiplizieren).
  function musterMalen() {
    const N = 512, a = neueLeinwand(N, N), b = neueLeinwand(N, N), z = wuerfel(5);
    const ca = a.getContext("2d"), cb = b.getContext("2d");
    const ueberall = (c, x, y, f) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { c.save(); c.translate(x + dx, y + dy); f(c); c.restore(); } };
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
      const x = i * 128 + 64 + (j % 2) * 64, y = j * 128 + 64;
      if ((i + j) % 2) ueberall(ca, x, y, (c) => { buta(c, 0, 4, 34, 0.25 * (i % 2 ? 1 : -1), "#fff", "#000"); c.fillStyle = "#fff"; for (let k = 0; k < 9; k += 1) { const w = 2.2 + k * 0.52; c.beginPath(); c.arc(Math.cos(w) * 45 + 2, Math.sin(w) * 45 + 6, 3.4, 0, TAU); c.fill(); } });
      else ueberall(ca, x, y, (c) => { blume(c, 0, 0, 36, 8, "#fff", "#fff"); c.fillStyle = "#000"; c.beginPath(); c.arc(0, 0, 6, 0, TAU); c.fill(); });
    }
    for (let i = 0; i < 70; i += 1) ueberall(cb, z() * N, z() * N, (c) => { const r = 1.6 + 3 * z() ** 3; c.fillStyle = "#fff"; c.beginPath(); for (let k = 0; k < 8; k += 1) { const w = (k / 8) * TAU, q = k % 2 ? r * 0.42 : r * 1.7; c.lineTo(Math.cos(w) * q, Math.sin(w) * q); } c.fill(); });
    const da = ca.getImageData(0, 0, N, N).data, db = cb.getImageData(0, 0, N, N).data, aus = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
      const i = (y * N + x) * 4;
      aus[i] = da[i] * (da[i + 3] / 255); aus[i + 1] = db[i] * (db[i + 3] / 255);
      aus[i + 2] = 128 + 60 * (((x >> 1) + (y >> 1)) % 2 ? 1 : -1) * (0.5 + 0.5 * z()) + 40 * Math.sin(x * 1.57) * Math.sin(y * 0.785);
      aus[i + 3] = 255 * z();
    }
    return { N, aus };
  }

  // ---------------------------------------------------------------------------
  // Die Stadt: zwei Druckformen in der Grösse des Bildes. Die nahe folgt genau
  // den Dächern des Kerns, die ferne ist nur Silhouette.
  // ---------------------------------------------------------------------------
  const stadt = { ok: false, nah: null, fern: null, x0: 0, y1: 0, w: 1, h: 1, fx0: 0, fy1: 0, fw: 1, fh: 1, fahnen: [], leute: [], tuecher: [] };
  const NAH_OBEN = 372, FERN_OBEN = 520;
  function stadtMalen() {
    const B = Math.max(HALB, view.breitW) + 46, unten = Math.min(-60, view.unten) - 30;
    const maxT = gl ? Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)) : 2600;
    const w = 2 * B, h = NAH_OBEN - unten;
    const m = Math.min(view.s * Math.min(2, view.pw / view.cssW / Math.max(0.01, view.guete)), maxT / w, maxT / h);
    Object.assign(stadt, { ok: true, x0: -B, y1: NAH_OBEN, w, h, m });
    stadt.fahnen.length = 0; stadt.leute.length = 0; stadt.tuecher.length = 0;
    const cv = neueLeinwand(w * m, h * m), c = cv.getContext("2d"), z = wuerfel(2024);
    // Ab hier in Einheiten, y nach unten (py = −y).
    c.setTransform(m, 0, 0, m, B * m, NAH_OBEN * m);
    c.lineJoin = "round";
    const VER = 2.6;               // so weit sitzt die Farbe neben der Kontur
    const kasten = (x0, x1, y, tief, f) => { c.fillStyle = f; c.fillRect(x0 + VER, -y + VER, x1 - x0, tief); };
    const rahmen = (x0, x1, y, tief, d = 4) => { c.strokeStyle = KK; c.lineWidth = d; c.strokeRect(x0, -y, x1 - x0, tief); };
    const bogenFenster = (x, y, b, hh, hell) => {   // Kielbogen
      const weg = (g) => { c.beginPath(); c.moveTo(x - b / 2 - g, -y + g); c.lineTo(x - b / 2 - g, -y - hh * 0.55); c.quadraticCurveTo(x - b / 2 - g, -y - hh * 0.85, x, -y - hh - g * 1.6); c.quadraticCurveTo(x + b / 2 + g, -y - hh * 0.85, x + b / 2 + g, -y - hh * 0.55); c.lineTo(x + b / 2 + g, -y + g); c.closePath(); };
      weg(4.2); c.fillStyle = KK; c.fill(); weg(2); c.fillStyle = B3; c.fill(); weg(-1.6); c.fillStyle = hell ? WW : KK; c.fill();
      if (hell) { c.strokeStyle = KK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, -y); c.lineTo(x, -y - hh * 0.86); c.moveTo(x - b / 2 + 1, -y - hh * 0.5); c.lineTo(x + b / 2 - 1, -y - hh * 0.5); c.stroke(); }
    };
    const borte = (x0, x1, y, hh, f1, f2) => {      // ein bedruckter Streifen
      c.fillStyle = KK; c.fillRect(x0, -y, x1 - x0, hh); c.fillStyle = f1; c.fillRect(x0, -y + 2.5, x1 - x0, hh - 5);
      const n = Math.max(1, Math.round((x1 - x0) / (hh * 1.05))), b = (x1 - x0) / n; c.fillStyle = f2;
      for (let i = 0; i < n; i += 1) { const x = x0 + (i + 0.5) * b; c.beginPath(); c.moveTo(x, -y + 4); c.lineTo(x + b * 0.36, -y + hh / 2); c.lineTo(x, -y + hh - 4); c.lineTo(x - b * 0.36, -y + hh / 2); c.fill(); }
    };
    const haus = (x0, x1, y, art, tief) => {
      const wand = [R1, G2, B3, R1, G2][art % 5], zier = wand === R1 ? B3 : wand === G2 ? B3 : R1, bis = tief;
      c.fillStyle = KK; c.fillRect(x0, -y, x1 - x0, y - bis);
      kasten(x0 + 1, x1 - 3, y, y - bis, wand);
      // Muster auf der Wand: kleine Blüten im Versatz.
      c.save(); c.beginPath(); c.rect(x0 + 2, -y, x1 - x0 - 4, y - bis); c.clip(); c.globalAlpha = 0.28;
      for (let r = 0; r < (y - bis) / 26; r += 1) for (let q = 0; q < (x1 - x0) / 26 + 1; q += 1) { c.fillStyle = KK; c.beginPath(); c.arc(x0 + q * 26 + (r % 2) * 13, -y + 40 + r * 26, 2.6, 0, TAU); c.fill(); }
      c.globalAlpha = 1; c.restore();
      const n = Math.max(1, Math.floor((x1 - x0) / 46)), b = (x1 - x0) / n;
      for (let e = 0; y - 78 - e * 92 > bis - 60; e += 1) {
        const yy = y - 84 - e * 92;
        if (e % 2 === 0) borte(x0 + 2, x1 - 2, yy + 62, 11, e % 4 ? zier : WW, e % 4 ? WW : zier);
        for (let i = 0; i < n; i += 1) { const q = z(); bogenFenster(x0 + (i + 0.5) * b, yy, q < 0.3 ? 22 : 18, 42, z() < 0.6); if (q < 0.34) { c.fillStyle = KK; c.fillRect(x0 + (i + 0.5) * b - 18, -yy, 36, 13); c.fillStyle = zier; c.fillRect(x0 + (i + 0.5) * b - 15, -yy + 3, 31, 8); } }
      }
      // Die Brüstung: Zinnen und die helle Kante, an der ein Drachen zerreisst.
      borte(x0, x1, y, 15, WW, zier);
      c.fillStyle = KK; c.fillRect(x0 - 3, -y - 3, x1 - x0 + 6, 6); c.fillStyle = WW; c.fillRect(x0 - 2, -y - 2, x1 - x0 + 4, 2.6);
      rahmen(x0, x1, y, y - bis, 4);
    };
    const kuppel = (x, y, r, f, f2) => {
      c.fillStyle = KK; c.beginPath(); c.arc(x, -y, r, Math.PI, 0); c.closePath(); c.fill();
      c.save(); c.beginPath(); c.arc(x + 1.5, -y + 1, r - 3.5, Math.PI, 0); c.closePath(); c.fillStyle = f; c.fill(); c.clip(); c.fillStyle = f2; for (let i = -2; i <= 2; i += 1) { c.beginPath(); c.ellipse(x + i * r * 0.42, -y, r * 0.09, r * (0.9 - Math.abs(i) * 0.16), i * 0.16, 0, TAU); c.fill(); } c.restore();
    };
    // Aussen, wo kein Drachen mehr hinkommt, stehen höhere Häuser.
    for (const s of [-1, 1]) { let x = 500; while (x < B) { const b = 90 + z() * 110, y = 170 + z() * 120; const x0 = s > 0 ? x : -x - b; haus(x0, x0 + b, y, Math.floor(z() * 5), unten); if (z() < 0.45) kuppel(x0 + b / 2, y, Math.min(38, b * 0.32), z() < 0.5 ? B3 : G2, WW); if (z() < 0.7) stadt.leute.push([x0 + b * (0.2 + 0.6 * z()), y, Math.floor(z() * 6)]); if (z() < 0.4) stadt.fahnen.push([x0 + (s > 0 ? 8 : b - 8), y, Math.floor(z() * 3)]); x += b; } }
    // Der Baum hinter der Gartenmauer.
    { const [x, y, r] = kern.RUND[0]; c.strokeStyle = KK; c.lineWidth = 17; c.beginPath(); c.moveTo(x + 4, -60); c.quadraticCurveTo(x - 8, -130, x, -y); c.stroke(); c.fillStyle = KK; c.beginPath(); c.arc(x, -y, r, 0, TAU); c.fill();
      for (let i = 0; i < 90; i += 1) { const q = Math.sqrt((i + 0.5) / 90) * (r - 7), w = i * 2.39996; c.save(); c.translate(x + Math.cos(w) * q, -y + Math.sin(w) * q); c.rotate(w); c.fillStyle = i % 7 === 0 ? R1 : i % 3 ? G2 : B3; c.beginPath(); c.ellipse(0, 0, 7.5, 3.6, 0, 0, TAU); c.fill(); c.restore(); } }
    // Die Häuser unter dem Himmel, genau nach den Dächern des Kerns.
    const D = kern.DAECHER.map((d) => [Math.max(-502, d[0]), Math.min(502, d[1]), d[2]]);
    const ART = [1, 2, 0, 4, 3, 1, 2, 0, 4];
    D.forEach((d, i) => { if (i !== 7) haus(d[0], d[1], d[2], ART[i], unten); });
    { const [x, y, r] = kern.RUND[1]; c.fillStyle = KK; c.fillRect(x - 36, -y - 4, 72, 12); kuppel(x, y, r, B3, WW); c.fillStyle = KK; c.fillRect(x - 1.8, -y - r - 1, 3.6, 5); }
    { // das Minarett: schlank, mit Balkon und kleiner Kuppel
      const d = D[7], x = (d[0] + d[1]) / 2; haus(d[0] + 8, d[1] - 8, d[2] - 44, 0, unten);
      c.fillStyle = KK; c.fillRect(d[0], -d[2] + 40, d[1] - d[0], 13); c.fillStyle = WW; c.fillRect(d[0] + 3, -d[2] + 43, d[1] - d[0] - 6, 6);
      for (const q of [-15, 0, 15]) { c.fillStyle = KK; c.fillRect(x + q - 2, -d[2] + 20, 4, 22); }
      kuppel(x, d[2] - 22, 22, G2, WW); c.fillStyle = KK; c.fillRect(d[0] + 1, -d[2] + 20, d[1] - d[0] - 2, 5); }
    // Vor den Häusern eine zweite, tiefere Reihe: die Gasse.
    let x = -B, k = 0;
    while (x < B && unten < -170) { const b = 130 + z() * 120, y = -110 - z() * 90; c.save(); haus(x, x + b, y, (k += 1) + 1, unten); c.restore(); if (z() < 0.6) stadt.leute.push([x + b * (0.25 + 0.5 * z()), y, Math.floor(z() * 6), true]); if (z() < 0.5) stadt.tuecher.push([x + b * 0.5, y + 74]); x += b; }
    // Und ganz unten der gewebte Saum.
    const sy = view.unten + 46;
    if (unten < -170) { borte(-B, B, sy + 6, 60, R1, WW); c.fillStyle = B3; const n = Math.round(2 * B / 52); for (let i = 0; i < n; i += 1) buta(c, -B + (i + 0.5) * (2 * B / n), -sy + 28, 13, 0.2, B3, WW); }
    stadt.nah = cv;
    stadt.leute.push([-262, 146, 0], [-236, 146, 3], [-86, 78, 1], [88, 78, 5], [170, 168, 2], [236, 128, 4], [306, 128, 3], [440, 196, 0], [-446, 214, 2]);
    stadt.fahnen.push([-312, 146, 0], [132, 168, 1], [398, 196, 2], [-133, 206, 1]);
    stadt.tuecher.push([274, 172], [-52, 118]);

    // Die ferne Stadt.
    const fu = 30, fm = Math.min(m, 1.4), fc = neueLeinwand(w * fm, (FERN_OBEN - fu) * fm), f = fc.getContext("2d");
    Object.assign(stadt, { fx0: -B, fy1: FERN_OBEN, fw: w, fh: FERN_OBEN - fu });
    f.setTransform(fm, 0, 0, fm, B * fm, FERN_OBEN * fm);
    const reihe = (grund, streu, farbe, licht, schritt) => {
      let q = -B - 40;
      while (q < B + 40) {
        const b = schritt * (0.7 + z() * 0.9), y = grund + z() * streu, was = z();
        f.fillStyle = farbe; f.fillRect(q, -y, b + 1.5, y - fu);
        if (was < 0.24) { const r = b * 0.44; f.beginPath(); f.moveTo(q + b / 2 - r, -y); f.bezierCurveTo(q + b / 2 - r * 1.2, -y - r * 0.9, q + b / 2 - r * 0.2, -y - r * 1.1, q + b / 2, -y - r * 1.7); f.bezierCurveTo(q + b / 2 + r * 0.2, -y - r * 1.1, q + b / 2 + r * 1.2, -y - r * 0.9, q + b / 2 + r, -y); f.fill(); f.fillRect(q + b / 2 - 1.5, -y - r * 2.1, 3, r * 0.6); }
        else if (was < 0.38) { f.fillRect(q + b * 0.4, -y - 74, 12, 76); f.fillRect(q + b * 0.4 - 4, -y - 58, 20, 5); f.beginPath(); f.arc(q + b * 0.4 + 6, -y - 74, 8, Math.PI, 0); f.fill(); } else if (was < 0.6) for (let i = 0; i < 4; i += 1) f.fillRect(q + (i + 0.15) * b / 4, -y - 7, b / 7, 8);
        f.fillStyle = licht; for (let j = 0; j < 9; j += 1) if (z() < 0.62) f.fillRect(q + 6 + z() * (b - 14), -y + 14 + z() * 110, 4, 7);
        q += b;
      }
    };
    reihe(265, 60, R1, G2, 62); reihe(200, 56, G2, B3, 74); reihe(140, 40, B3, WW, 88);
    stadt.fern = fc;
    if (gl) { if (bild.ok && !gl.isContextLost()) stadtHochladen(); } else { himmel2d.length = 0; stadt2d.clear(); }
  }

  // Die ganz kleinen Drachen in der Tiefe: Hunderte, jeder an seinem Platz.
  let ferne = [];
  function ferneStreuen() {
    const z = wuerfel(909), n = clamp(Math.round((2 * view.breitW * (view.oben - 300)) / 9500), 70, 230);
    ferne = Array.from({ length: n }, () => { const q = z() ** 2.2; return { x: (z() * 2 - 1) * (view.breitW + 30), y: lerp(330, view.oben + 20, z()), gr: 11 + 30 * q, tief: q, ph: z() * TAU, v: 0.6 + z(), f: Math.floor(z() * 7), w: (z() - 0.5) * 1.6 }; }).sort((a, b) => a.gr - b.gr);
  }

  // ---------------------------------------------------------------------------
  // Die Grafikkarte: zwei kurze Programme (GLSL 100, läuft mit WebGL 1 und 2)
  // ---------------------------------------------------------------------------
  let gl = null, zweiD = null;
  const bild = { ok: false, prog: {}, tex: {}, puffer: null, nr: null, voll: null };
  const PREZ = `#ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
`;
  const HIMMEL_VERT = "attribute vec2 ort; void main() { gl_Position = vec4(ort, 0.0, 1.0); }";
  // Der Himmel: Bahnen aus Stoff mit gebogtem Rand, jede in einer Farbe, mit
  // eingedrucktem Muster; dahinter drehen sich die Strahlen der Sonne.
  const HIMMEL_FRAG = `${PREZ}
  uniform sampler2D uMuster;
  uniform vec4 uKam;      // Weltort des Bildpunkts unten links · Einheiten je Bildpunkt · Zeit
  uniform vec4 uSonne;    // Ort, Drehung, Nacht (0 … 1)
  uniform vec3 uO, uM, uU, uMu, uSt;
  void main() {
    vec2 p = uKam.xy + gl_FragCoord.xy * uKam.z;
    float q = (p.y - 120.0) / 124.0;
    float b = floor(q), f = q - b;
    float rand = 0.60 + 0.36 * abs(sin(p.x * 0.02618 + b * 1.5708));
    float oben = step(rand, f);
    b += oben;
    float k = clamp(b / 9.0, 0.0, 1.0);
    vec3 c = mix(mix(uU, uM, clamp(k * 2.0, 0.0, 1.0)), uO, clamp(k * 2.0 - 1.0, 0.0, 1.0));
    c *= 1.0 + 0.035 * (mod(b, 2.0) * 2.0 - 1.0);
    // Die Strahlen: flache Keile, die sich langsam drehen.
    vec2 d = p - uSonne.xy;
    float r = length(d), keil = sin(atan(d.y, d.x) * 18.0 + uSonne.z);
    c = mix(c, uSt, smoothstep(-0.06, 0.06, keil) * (0.42 - 0.30 * uSonne.w) * smoothstep(1500.0, 250.0, r));
    // Das Muster, je Bahn versetzt; die Farbe sitzt etwas neben dem Rand.
    vec4 t = texture2D(uMuster, vec2(p.x + b * 171.0, p.y + b * 37.0) / 460.0);
    c = mix(c, uMu, t.r * (0.20 + 0.10 * uSonne.w));
    float saum = 1.0 - smoothstep(0.012, 0.030, abs(f - rand));
    float saum2 = 1.0 - smoothstep(0.006, 0.020, abs(f - rand + 0.085));
    c = mix(c, uMu, 0.62 * saum + 0.34 * saum2);
    // Nachts funkeln Sterne, bei Tag ist es Goldstaub.
    float funkel = 0.55 + 0.45 * sin(uKam.w * 2.0 + t.a * 9.0 + p.x * 0.05);
    c += t.g * mix(vec3(0.16, 0.13, 0.05), vec3(0.85, 0.80, 0.62), uSonne.w) * funkel * smoothstep(300.0, 800.0, p.y);
    // Das Gewebe.
    c *= 0.955 + 0.09 * texture2D(uMuster, gl_FragCoord.xy / 512.0).b;
    gl_FragColor = vec4(c, 1.0);
  }`;
  // Alles andere: Vierecke aus einer Druckform. Aus ihren reinen Farben werden
  // fünf Anteile, und jeder bekommt die Druckfarbe von jetzt.
  const FARBE_VERT = `
  attribute vec2 ort; attribute vec2 uv; attribute vec4 c1; attribute vec4 c2; attribute vec4 c3;
  uniform vec4 uKam; uniform vec2 uGr;
  varying vec2 u; varying vec4 f1; varying vec4 f2; varying vec4 f3;
  void main() {
    vec2 b = (ort - uKam.xy) / uKam.z;
    gl_Position = vec4(b / uGr * 2.0 - 1.0, 0.0, 1.0);
    u = uv; f1 = c1; f2 = c2; f3 = c3;
  }`;
  const FARBE_FRAG = `${PREZ}
  uniform sampler2D uForm; uniform vec3 uK, uW;
  varying vec2 u; varying vec4 f1; varying vec4 f2; varying vec4 f3;
  void main() {
    vec4 t = texture2D(uForm, u);
    float w = min(t.r, min(t.g, t.b));
    vec3 a = t.rgb - w;
    vec3 c = a.r * f1.rgb + a.g * f2.rgb + a.b * f3.rgb + w * uW + max(0.0, t.a - a.r - a.g - a.b - w) * uK;
    c = mix(c, vec3(t.a), f3.a);
    gl_FragColor = vec4(c * f1.a, t.a * f1.a * (1.0 - f2.a));
  }`;

  function programm(vert, frag, attribute, namen) {
    const p = gl.createProgram();
    for (const [art, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader");
      gl.attachShader(p, s);
    }
    attribute.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    const u = { p };
    for (const n of namen) u[n] = gl.getUniformLocation(p, n);
    return u;
  }
  const ECKEN = 4 * 3600, JE = 6;       // je Ecke: Ort (2 × f32), uv (2 × u16), drei Farben (je 4 × u8)
  const roh = new ArrayBuffer(ECKEN * JE * 4);
  const F32 = new Float32Array(roh), U32 = new Uint32Array(roh);
  let ecken = 0;

  function textur(name, fuellen, { wieder = false, mip = false, vormal = true } = {}) {
    bild.tex[name] ||= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, bild.tex[name]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, vormal);
    fuellen();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const rand = wieder ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rand);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rand);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }
  const auf = (cv) => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  function stadtHochladen() { textur("nah", auf(stadt.nah)); textur("fern", auf(stadt.fern)); }
  let musterBild = null;
  function grafikBauen() {
    bild.tex = {};
    bild.prog.himmel = programm(HIMMEL_VERT, HIMMEL_FRAG, ["ort"], ["uMuster", "uKam", "uSonne", "uO", "uM", "uU", "uMu", "uSt"]);
    bild.prog.farbe = programm(FARBE_VERT, FARBE_FRAG, ["ort", "uv", "c1", "c2", "c3"], ["uForm", "uKam", "uGr", "uK", "uW"]);
    musterBild ||= musterMalen();
    textur("muster", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, musterBild.N, musterBild.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, musterBild.aus), { wieder: true, mip: true, vormal: false });
    textur("bogen", auf(bogenMalen()), { mip: true });
    textur("sonne", auf(sonneMalen()), { mip: true });
    bild.voll = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.voll);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    bild.puffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    const nr = new Uint16Array((ECKEN / 4) * 6);
    for (let i = 0; i < ECKEN / 4; i += 1) { const e = i * 4; nr[i * 6] = e; nr[i * 6 + 1] = e + 1; nr[i * 6 + 2] = e + 2; nr[i * 6 + 3] = e; nr[i * 6 + 4] = e + 2; nr[i * 6 + 5] = e + 3; }
    bild.nr = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bild.nr);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nr, gl.STATIC_DRAW);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bild.ok = true;
    if (stadt.nah) stadtHochladen();
  }
  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "dra-canvas"; canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas"); hud.className = "dra-hud"; hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    // ?ohne-webgl=1 zeigt das einfachere Bild (für die Prüfung).
    const ohne = new URLSearchParams(window.location.search).get("ohne-webgl") === "1";
    const o = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" };
    try {
      gl = ohne ? null : canvas.getContext("webgl2", o) || canvas.getContext("webgl", o);
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); gl = null; bild.ok = false; canvas = canvas.cloneNode(false); }
    if (!gl) { zweiD = canvas.getContext("2d", { alpha: false }); return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); } catch (fehler) { console.warn(fehler); } });
  }
  // Malt ein Rechner WebGL ohne Grafikkarte, bleibt es auch mit wenig
  // Bildpunkten zäh: Dann nimmt die nächste Runde die 2D-Leinwand.
  function auf2d() {
    const neu = canvas.cloneNode(false);
    canvas.replaceWith(neu); canvas = neu; gl = null; bild.ok = false; stadt.ok = false;
    zweiD = canvas.getContext("2d", { alpha: false });
    Object.assign(view, { zaeh: 0, guete: 1, langsam: 0, schnell: 0, vorher: 0, cssW: 0, mW: 0, schnitt: 0.016 });
  }

  // ---------------------------------------------------------------------------
  // Der Pinsel: ein Viereck aus einer Druckform mit drei Farben, Deckung a,
  // Licht zu (1 = addieren) und weiss (0 … 1, aufblitzen).
  // ---------------------------------------------------------------------------
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  const TON = { c1: CREME, c2: CREME, c3: CREME, a: 1, zu: 0, weiss: 0, u1: 0, u2: 0, u3: 0 };
  function farben(c1, c2 = c1, c3 = c1, a = 1, zu = 0, weiss = 0) {
    if (gl) {
      TON.u1 = ((b8(a) << 24) | (b8(c1[2]) << 16) | (b8(c1[1]) << 8) | b8(c1[0])) >>> 0;
      TON.u2 = ((b8(zu) << 24) | (b8(c2[2]) << 16) | (b8(c2[1]) << 8) | b8(c2[0])) >>> 0;
      TON.u3 = ((b8(weiss) << 24) | (b8(c3[2]) << 16) | (b8(c3[1]) << 8) | b8(c3[0])) >>> 0;
      return;
    }
    TON.c1 = c1; TON.c2 = c2; TON.c3 = c3; TON.a = clamp(a, 0, 1); TON.zu = zu; TON.weiss = weiss;
  }
  const FORM = { name: "bogen", w: BOGEN_W, h: BOGEN_H, k: KONTUR, wf: CREME };
  function form(name, w, h, k = KONTUR, wf = CREME) {
    if (gl && (FORM.name !== name || FORM.k !== k || FORM.wf !== wf)) stapelZeigen();
    FORM.name = name; FORM.w = w; FORM.h = h; FORM.k = k; FORM.wf = wf;
  }
  const aufBogen = (k = KONTUR, wf = CREME) => form("bogen", BOGEN_W, BOGEN_H, k, wf);
  // Die Ecke oben links (x, y), die Kanten nach rechts (ax, ay) und nach unten (bx, by).
  function viereck(q, x, y, ax, ay, bx, by) {
    if (!gl) { viereck2d(q, x, y, ax, ay, bx, by); return; }
    if (ecken + 4 > ECKEN) stapelZeigen();
    const su = 65535 / FORM.w, sv = 65535 / FORM.h;
    const u0 = ((q[0] + 0.5) * su) | 0, u1 = ((q[0] + q[2] - 0.5) * su) | 0, v0 = ((q[1] + 0.5) * sv) | 0, v1 = ((q[1] + q[3] - 0.5) * sv) | 0;
    let i = ecken * JE;
    F32[i] = x; F32[i + 1] = y; U32[i + 2] = ((v0 << 16) | u0) >>> 0; U32[i + 3] = TON.u1; U32[i + 4] = TON.u2; U32[i + 5] = TON.u3; i += JE;
    F32[i] = x + ax; F32[i + 1] = y + ay; U32[i + 2] = ((v0 << 16) | u1) >>> 0; U32[i + 3] = TON.u1; U32[i + 4] = TON.u2; U32[i + 5] = TON.u3; i += JE;
    F32[i] = x + ax + bx; F32[i + 1] = y + ay + by; U32[i + 2] = ((v1 << 16) | u1) >>> 0; U32[i + 3] = TON.u1; U32[i + 4] = TON.u2; U32[i + 5] = TON.u3; i += JE;
    F32[i] = x + bx; F32[i + 1] = y + by; U32[i + 2] = ((v1 << 16) | u0) >>> 0; U32[i + 3] = TON.u1; U32[i + 4] = TON.u2; U32[i + 5] = TON.u3;
    ecken += 4;
  }
  // Um die Mitte gedreht (w = 0: aufrecht); w und h dürfen verschieden gestreckt sein.
  function stempel(q, x, y, b, h, w = 0) {
    const c = Math.cos(w), s = Math.sin(w);
    viereck(q, x - (c * b) / 2 - (s * h) / 2, y - (s * b) / 2 + (c * h) / 2, c * b, s * b, s * h, -c * h);
  }
  const punkt = (q, x, y, r) => viereck(q, x - r, y + r, 2 * r, 0, 0, -2 * r);
  function band(q, x0, y0, x1, y1, b) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = (dy / l) * b, ny = (-dx / l) * b;
    viereck(q, x0 - nx / 2, y0 - ny / 2, dx, dy, nx, ny);
  }
  function stapelZeigen() {
    if (!gl || !ecken) { ecken = 0; return; }
    const P = bild.prog.farbe;
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex[FORM.name]);
    gl.uniform1i(P.uForm, 0);
    gl.uniform4f(P.uKam, KAM.x, KAM.y, KAM.m, 0); gl.uniform2f(P.uGr, view.pw, view.ph);
    gl.uniform3fv(P.uK, FORM.k); gl.uniform3fv(P.uW, FORM.wf);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, U32.subarray(0, ecken * JE));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bild.nr);
    for (let i = 0; i < 5; i += 1) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 24, 8);
    for (let i = 0; i < 3; i += 1) gl.vertexAttribPointer(2 + i, 4, gl.UNSIGNED_BYTE, true, 24, 12 + i * 4);
    gl.enable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES, (ecken / 4) * 6, gl.UNSIGNED_SHORT, 0);
    ecken = 0;
  }
  // Der Weltort des Bildpunkts unten links und Einheiten je Bildpunkt.
  const KAM = { x: 0, y: 0, m: 1 };
  function kameraStellen() {
    const s = view.s * view.z;
    KAM.m = view.cssW / view.pw / s;
    KAM.x = -view.cx / s - view.ox;
    KAM.y = -(view.cssH - view.cy) / s - view.oy;
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselben Vierecke auf eine gewöhnliche Leinwand. Jede
  // Druckform wird je Farbwahl einmal eingefärbt und aufgehoben.
  // ---------------------------------------------------------------------------
  const gefaerbt = new Map();
  function einfaerben(quelle, q, c1, c2, c3, k, w, mass = 1) {
    const c = neueLeinwand(q[2] * mass, q[3] * mass), x = c.getContext("2d");
    x.drawImage(quelle, q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, ww = Math.min(r, gg, b), a = r - ww, e = gg - ww, f = b - ww, s = Math.max(0, 1 - a - e - f - ww);
      for (let j = 0; j < 3; j += 1) p[i + j] = 255 * (a * c1[j] + e * c2[j] + f * c3[j] + ww * w[j] + s * k[j]);
    }
    x.putImageData(d, 0, 0);
    return c;
  }
  const rund = (c) => ((Math.round(c[0] * 15) << 8) | (Math.round(c[1] * 15) << 4) | Math.round(c[2] * 15));
  function viereck2d(q, x, y, ax, ay, bx, by) {
    if (TON.a <= 0.004) return;
    const c = zweiD, m = 1 / KAM.m, ex = (x - KAM.x) * m, ey = view.ph - (y - KAM.y) * m;
    const key = `${q[0]},${q[1]},${rund(TON.c1)},${rund(TON.c2)},${rund(TON.c3)}`;
    let t = gefaerbt.get(key);
    if (!t) { if (gefaerbt.size > 420) gefaerbt.clear(); t = einfaerben(bogenMalen(), q, TON.c1, TON.c2, TON.c3, KONTUR, CREME, Math.min(1, 150 / Math.max(q[2], q[3]))); gefaerbt.set(key, t); }
    c.globalAlpha = TON.a; c.globalCompositeOperation = TON.zu > 0.5 ? "lighter" : "source-over";
    c.setTransform((ax * m) / t.width, (-ay * m) / t.width, (bx * m) / t.height, (-by * m) / t.height, ex, ey);
    c.drawImage(t, 0, 0);
  }
  const himmel2d = [], stadt2d = new Map();
  function himmelMalen2d(i) {
    const Z = ZEITEN[i], c0 = neueLeinwand(view.pw, view.ph), c = c0.getContext("2d"), m = view.s * view.pw / view.cssW, css = (f, a = 1) => `rgba(${f.map((v) => Math.round(v * 255)).join()},${a})`;
    c.setTransform(m, 0, 0, -m, view.cx * view.pw / view.cssW, view.cy * view.ph / view.cssH);
    for (let b = Math.ceil((view.oben - 120) / 124) + 1; b >= -1; b -= 1) {
      const k = clamp(b / 9, 0, 1), k1 = clamp(k * 2, 0, 1), k2 = clamp(k * 2 - 1, 0, 1), f = [0, 1, 2].map((j) => lerp(lerp(Z.u[j], Z.m[j], k1), Z.o[j], k2) * (1 + 0.035 * ((Math.abs(b) % 2) * 2 - 1)));
      c.fillStyle = css(f); c.strokeStyle = css(Z.mu, 0.6); c.lineWidth = 4;
      c.beginPath(); c.moveTo(-view.breitW - 20, -9999);
      for (let x = -view.breitW - 20; x <= view.breitW + 20; x += 6) c.lineTo(x, 120 + 124 * (b + 0.60 + 0.36 * Math.abs(Math.sin(x * 0.02618 + b * 1.5708))));
      c.lineTo(view.breitW + 20, -9999); c.fill(); c.stroke();
    }
    return c0;
  }
  function zeichneGrund2d(rest) {
    const c = zweiD, i = Math.min(ZEITEN.length - 2, Math.floor(state.stufe)), k = clamp(state.stufe - i, 0, 1), f = view.pw / view.cssW, s = view.s * f;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over";
    const eine = (n) => {
      himmel2d[n] ||= himmelMalen2d(n);
      let q = stadt2d.get(n);
      if (!q) { const Z = ZEITEN[n], hm = Math.min(1, 900 / stadt.nah.width), voll = (cv) => [0, 0, cv.width, cv.height]; q = { fern: einfaerben(stadt.fern, voll(stadt.fern), Z.f1, Z.f2, Z.f3, Z.k, Z.w, hm), nah: einfaerben(stadt.nah, voll(stadt.nah), Z.w1, Z.w2, Z.w3, Z.k, Z.w, Math.min(1, 1400 / stadt.nah.width)) }; stadt2d.set(n, q); }
      return [himmel2d[n], q];
    };
    const beide = k > 0.01 ? [[eine(i), 1], [eine(i + 1), k]] : [[eine(i), 1]];
    for (const [[h], a] of beide) { c.globalAlpha = a; c.drawImage(h, 0, 0); }
    zeichneSonne();
    zeichneFerne();
    const X = (x) => (view.cx + x * view.s) * f, Y = (y) => (view.cy - y * view.s) * f;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over";
    for (const [[, q], a] of beide) { c.globalAlpha = a; c.drawImage(q.fern, X(stadt.fx0), Y(stadt.fy1), stadt.fw * s, stadt.fh * s); }
    schnurFuesse(rest);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over";
    for (const [[, q], a] of beide) { c.globalAlpha = a; c.drawImage(q.nah, X(stadt.x0), Y(stadt.y1), stadt.w * s, stadt.h * s); }
  }

  // ---------------------------------------------------------------------------
  // Die Szene
  // ---------------------------------------------------------------------------
  const P0 = { x: 0, y: 0 }, P1 = { x: 0, y: 0 };
  const WEISS3 = [1, 1, 1], SCHWARZ = F("#120C30"), GOLD = F("#FFC83A"), GLUT = F("#FF8A2A"), KOBALT = F("#1746B8");
  const FEUER = [F("#FFD23F"), F("#FF5DA2"), F("#5CE0E6"), F("#B6F05A")];
  const misch = (a, b, k, aus) => { aus[0] = lerp(a[0], b[0], k); aus[1] = lerp(a[1], b[1], k); aus[2] = lerp(a[2], b[2], k); return aus; };
  const T1 = [0, 0, 0], T2 = [0, 0, 0], T3 = [0, 0, 0];

  // Eine Schnur als feine Kurve; dunkel hinterlegt, damit man sie vor jedem Himmel sieht.
  function schnurMalen(ax, ay, bx, by, d, f, breit, a = 1, zitter = 0, n = 12, saum = SCHWARZ, dicke = 5.5) {
    for (let lage = 0; lage < 2; lage += 1) {
      if (lage) farben(f, f, f, a); else farben(saum, saum, saum, (saum === SCHWARZ ? 0.72 : 0.95) * a);
      const b = (lage ? breit : breit + dicke) * view.fein;
      kern.schnurOrt(ax, ay, bx, by, d, 0, P0);
      let x = P0.x, y = P0.y;
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      for (let i = 1; i <= n; i += 1) {
        const u = i / n;
        kern.schnurOrt(ax, ay, bx, by, d, u, P0);
        if (zitter) { const q = zitter * Math.sin(u * 9.42 + state.zeit * 55) * Math.sin(u * Math.PI); P0.x += nx * q; P0.y += ny * q; }
        band(Q.strich, x, y, P0.x, P0.y, b);
        x = P0.x; y = P0.y;
      }
    }
  }
  function seileMalen() {
    for (const s of state.seile) {
      const a = Math.min(1, (s.lang - s.t) * 2.2);
      for (let lage = 0; lage < 2; lage += 1) {
        if (lage) farben(s.farbe, s.farbe, s.farbe, a); else farben(SCHWARZ, SCHWARZ, SCHWARZ, 0.62 * a);
        for (let i = 1; i < GLIEDER; i += 1) band(Q.strich, s.x[i - 1], s.y[i - 1], s.x[i], s.y[i], (lage ? s.breit : s.breit + 5.5) * view.fein);
      }
    }
  }

  function zeichneSonne() {
    // Die Sonne sinkt mit der Zeit, nachts steigt der Mond an ihrer Stelle auf.
    const st = state.stufe, nacht = weich((st - 2.6) / 0.8), h = sonneOrt();
    form("sonne", 1024, 1024, JETZT.k, JETZT.s2);
    const gr = lerp(690, 520, nacht), t = state.zeit;
    farben(JETZT.s1, JETZT.s2, JETZT.s3, 0.93);
    if (gl) stempel([0, 0, 1024, 1024], h.x, h.y, gr, gr, t * 0.045);
    aufBogen(JETZT.k, JETZT.s2);
    if (!gl) { farben(JETZT.s1, JETZT.s2, JETZT.s3, 0.9); punkt(Q.punkt, h.x, h.y, gr * 0.42); }
    farben(JETZT.s1, JETZT.s2, JETZT.s3, 0.97);
    stempel(Q.rosette, h.x, h.y, gr * 0.6, gr * 0.6, -t * 0.09);
    farben(JETZT.s3, JETZT.s3, JETZT.s3, 0.35, 1); punkt(Q.halo, h.x, h.y, gr * 0.78);
  }
  const SONNE = { x: 0, y: 0 };
  function sonneOrt() {
    const st = state.stufe, k = weich(st / 2.9), nacht = weich((st - 2.7) / 0.9);
    SONNE.x = lerp(lerp(-90, 60, k), 170, nacht); SONNE.y = lerp(lerp(830, 330, k), 930, nacht);
    if (view.breitW > 700) SONNE.x = lerp(lerp(-430, -300, k), 520, nacht);
    return SONNE;
  }

  function zeichneFerne() {
    aufBogen(JETZT.k, JETZT.w);
    const t = state.zeit, wind = (state.S?.wind || 0) * 0.05;
    // Wolken, flach gedruckt, sie ziehen langsam.
    for (let i = 0; i < 7; i += 1) {
      const q = Q[`wolke${i % 3}`], W = view.breitW + 260, y = [1180, 640, 930, 470, 1060, 760, 1250][i], v = 7 + (i % 3) * 4;
      const x = ((((i * 397 + t * v) % (2 * W)) + 2 * W) % (2 * W)) - W;
      misch(JETZT.u, JETZT.m, 0.25, T1); misch(JETZT.mu, JETZT.m, 0.3, T2);
      farben(T1, T1, T2, 0.62); stempel(q, x, y, q[2] * 0.82, q[3] * 0.82);
    }
    for (const f of ferne) {
      const p = PAPIERE[f.f], k = 0.62 - 0.42 * f.tief;
      misch(p[0], JETZT.m, k, T1); misch(p[1], JETZT.m, k, T2);
      farben(T1, T2, T2, 0.9);
      const x = f.x + Math.sin(t * f.v * 0.7 + f.ph) * f.gr * 0.9 + wind * f.gr * 0.4, y = f.y + Math.sin(t * f.v + f.ph * 2) * f.gr * 0.5;
      if (f.gr > 15) { const w = Math.sin(t * f.v * 1.3 + f.ph) * 0.5; band(Q.strich, x, y - f.gr * 0.4, x + Math.sin(w + f.w * 0.4) * f.gr * 1.5, y - f.gr * (0.4 + 1.5 * Math.cos(w)), 3.2); }
      stempel(Q.klein, x, y, f.gr, f.gr * 1.12, f.w * 0.5 + Math.sin(t * f.v * 1.3 + f.ph) * 0.35);
    }
    if (state.raketen.length) for (const r of state.raketen) {
      if (r.t < 0) continue;
      const k = r.t / r.lang, a = (1 - k) * (1 - k), weit = r.r * (1 - (1 - k) ** 3), f = FEUER[r.f % 4], n = r.fern ? 12 : 18;
      farben(f, f, f, a * 0.8, 1); punkt(Q.halo, r.x, r.y, r.r * (0.5 + 0.7 * (1 - k)));
      for (let i = 0; i < n; i += 1) { const w = (i / n) * TAU + r.x, c = Math.cos(w), s = Math.sin(w), l = r.r * 0.34 * (1 - k); farben(f, f, f, a, 0.5); stempel(Q.strahl, r.x + c * weit, r.y + s * weit - k * k * 30, 7, l + 6, w - Math.PI / 2); }
    }
  }

  // Fremde Schnüre kommen von irgendwo hinter den Häusern: Das Stück unter dem
  // Anker wird vor der nahen Stadt gemalt und verschwindet hinter ihr – und wer
  // aussen steht, wo die Häuser höher sind, dessen ganze Schnur.
  const aussen = (e) => Math.abs(e.f.ax) > 500;
  function schnurFuesse(r) {
    aufBogen();
    for (const e of state.S.fremde) {
      if (e.art === "meister") {
        for (let i = 0; i < 3; i += 1) if (e.schnur[i]) {
          const ax = kern.MEISTER_ANKER[i], fx = kern.meisterFuss(e, i) + e.vx * r, fy = e.y + e.vy * r - 60, k = 150 / Math.max(60, fy - 190);
          farben(CREME, CREME, CREME, 0.95); band(Q.strich, ax - (fx - ax) * k, 40, ax, 190, 13 * view.fein);
          farben(ROT_SCHNUR, ROT_SCHNUR, ROT_SCHNUR, 1); band(Q.strich, ax - (fx - ax) * k, 40, ax, 190, 7 * view.fein);
        }
        continue;
      }
      const rot = e.art === "jaeger" || e.art === "saeger", x = e.x + e.vx * r, y = e.y + e.vy * r;
      kern.schnurOrt(e.f.ax, e.f.ay, x, y, kern.FREMD_DURCH, 0.1, P0);
      const dy = Math.max(20, P0.y - e.f.ay), k = Math.min(4, Math.max(0, e.f.ay - 40) / dy), ux = e.f.ax - (P0.x - e.f.ax) * k, uy = e.f.ay - (P0.y - e.f.ay) * k;
      farben(rot ? CREME : SCHWARZ, CREME, CREME, rot ? 0.95 : 0.72); band(Q.strich, ux, uy, e.f.ax, e.f.ay, (rot ? 11.1 : 10.7) * view.fein);
      const f = rot ? ROT_SCHNUR : SCHNUR; farben(f, f, f, 1); band(Q.strich, ux, uy, e.f.ax, e.f.ay, (rot ? 5.6 : 5.2) * view.fein);
      if (aussen(e)) schnurMalen(e.f.ax, e.f.ay, x, y, kern.FREMD_DURCH, f, rot ? 5.6 : 5.2, 1, 0, 10, rot ? CREME : SCHWARZ);
    }
  }
  function zeichneStadt(r) {
    const px = view.ox * 0.5;      // die Ferne geht nur halb mit
    form("fern", stadt.fern.width, stadt.fern.height, JETZT.f3, JETZT.w);
    farben(JETZT.f1, JETZT.f2, JETZT.f3, 1);
    viereck([0, 0, stadt.fern.width, stadt.fern.height], stadt.fx0 - px, stadt.fy1, stadt.fw, 0, 0, -stadt.fh);
    schnurFuesse(r);
    form("nah", stadt.nah.width, stadt.nah.height, JETZT.k, JETZT.w);
    farben(JETZT.w1, JETZT.w2, JETZT.w3, 1);
    viereck([0, 0, stadt.nah.width, stadt.nah.height], stadt.x0, stadt.y1, stadt.w, 0, 0, -stadt.h);
  }

  const boeeWarn = (t) => { for (const b of state.S.W.boeen) if (t >= b.t0 && t < b.tE) return b; return null; };
  function zeichneDaecher(t) {
    aufBogen();
    const wind = state.S.wind / 330, warn = boeeWarn(t), vor = warn && t < warn.tA ? warn.dir * 0.75 : 0, w = clamp(wind + vor, -1.2, 1.2), z = state.zeit;
    for (const [x, y, f] of stadt.fahnen) {
      farben(SCHWARZ, SCHWARZ, SCHWARZ, 1); band(Q.strichhart, x, y, x, y + 62, 4.5);
      // Der Wimpel zeigt, woher der Wind kommt – schon bevor die Böe da ist.
      const r = Math.abs(w) < 0.08 ? 0.2 : w, lahm = 1 - Math.min(1, Math.abs(r)), a = (r < 0 ? Math.PI : 0) + (r < 0 ? 1 : -1) * lahm * 1.05 + Math.sin(z * (5 + 14 * Math.abs(w)) + x) * 0.13;
      farben([ROT[1], KOBALT, FEUER[1]][f], CREME, CREME, 1);
      stempel(Q.wimpel, x + Math.cos(a) * 25, y + 54 + Math.sin(a) * 25, 52, 25, a);
    }
    for (const [x, y] of stadt.tuecher) for (let i = -1; i <= 1; i += 1) { const p = PAPIERE[(i + 5 + Math.round(x)) % 7 < 0 ? 0 : Math.abs(i + 5 + Math.round(x)) % 7]; farben(p[0], p[1], p[2], 1); stempel(Q.tuch, x + i * 41, y - 8 + Math.sin(z * 2.2 + i + x) * 1.5, 37, 25, Math.sin(z * (2 + 6 * Math.abs(w)) + i * 1.3) * 0.09 + w * 0.35); }
    // Die Leute auf den Dächern: Sie wippen, und wenn etwas gelingt, springen sie.
    for (let i = 0; i < stadt.leute.length; i += 1) {
      const [x, y, p, vorn] = stadt.leute[i], f = PAPIERE[(i * 3 + p) % 7], huepf = Math.max(0, Math.sin(z * (6.5 + (i % 4)) + i * 1.9)) * (3 + 17 * Math.min(1, state.jubel)), gr = vorn ? 0.52 : 0.42;
      farben(f[0], f[1], f[2], 1);
      stempel(Q[`m${p}`], x, y + 85 * gr + huepf, 110 * gr * (i % 2 ? 1 : -1), 170 * gr * (1 + 0.04 * Math.sin(z * 3 + i)), 0);
    }
  }

  // Die eigene Figur auf der Terrasse, die Hände am Faden.
  const HAND = { x: 0, y: 0 };
  function zeichneIch() {
    const zug = state.hand > 0.5, q = zug ? Q.ich1 : Q.ich0, gr = 0.55, ruck = zug ? Math.sin(state.zeit * 47) * 0.012 * state.tempo : 0;
    const neig = clamp(-state.x / 2600, -0.2, 0.2) + ruck;
    farben(FEUER[1], GOLD, KOBALT, 1);
    aufBogen(KONTUR, CREME);
    stempel(q, zug ? 0 : 6, 78 + 125 * gr - 3, 210 * gr, 250 * gr * (1 + 0.012 * Math.sin(state.zeit * 3)), neig);
    HAND.x = zug ? 0 : -58 * gr + 6; HAND.y = zug ? K.HAND_Y : K.HAND_Y - 3;
  }

  // Ein fremder Drachen.
  function drachenZeigen(e, x, y, gr = 1, dreh0 = 0, a = 1) {
    const p = PAPIERE[e.f.farbe ?? 0], t = state.zeit + e.f.saat * 9;
    const w = dreh0 + Math.sin(t * 1.9) * 0.16 + clamp(-(e.vx || 0) / 900, -0.6, 0.6) + clamp(-(x - e.f.ax) / 2600, -0.25, 0.25);
    const b = 112 * gr * view.gr, gx = 1 - 0.09 * Math.abs(Math.sin(t * 3.3));
    farben(p[0], p[1], p[2], a);
    stempel(Q[`d${e.f.muster ?? 0}`], x, y, b * gx, b, w);
    // Ein kleiner Schweif aus Schleifen.
    const c = Math.cos(w), s = Math.sin(w);
    for (let i = 0; i < 3; i += 1) { const l = b * (0.62 + i * 0.2), sw = Math.sin(t * 5 - i * 0.9) * (6 + i * 5); farben(i % 2 ? p[1] : p[0], p[2], p[1], a); stempel(Q.schleife, x + s * l + c * sw, y - c * l + s * sw, 22, 16, w + sw * 0.03); }
  }

  function zeichneFremdeSchnuere(t, r) {
    for (const e of state.S.fremde) {
      const x = e.x + e.vx * r, y = e.y + e.vy * r;
      if (e.art === "meister") {
        for (let i = 0; i < 3; i += 1) if (e.schnur[i]) schnurMalen(kern.MEISTER_ANKER[i], 190, kern.meisterFuss(e, i) + e.vx * r, y - 60, 0.03, ROT_SCHNUR, 7, 1, 0, 12, CREME, 6);
        continue;
      }
      if (aussen(e)) continue;
      const rot = e.art === "jaeger" || e.art === "saeger";
      schnurMalen(e.f.ax, e.f.ay, x, y, kern.FREMD_DURCH, rot ? ROT_SCHNUR : SCHNUR, rot ? 5.6 : 5.2, 1, 0, 10, rot ? CREME : SCHWARZ);
    }
  }

  // Wohin der Rote stösst: eine Bahn quer über den Himmel, schon bevor er
  // losfliegt. Kreuzt sie die eigene Schnur, pulst dort ein Zielkreuz.
  function zeichneWarnung(t) {
    const S = state.S;
    for (const e of S.fremde) {
      if (e.zust === "zielt" || e.zust === "stoss") {
        const gross = e.art === "meister", k = e.zust === "zielt" ? clamp((t - e.seit) / e.dauer, 0, 1) : 1, dx = (e.ex - e.sx) / e.weit, dy = (e.ey - e.sy) / e.weit;
        const an = clamp(k * 7, 0, 1), aus = e.zust === "stoss" ? clamp(1 - (e.weg / e.weit) * 1.1, 0, 1) : 1, puls = 0.5 + 0.5 * Math.sin(state.zeit * (9 + 16 * k));
        const ab = e.zust === "stoss" ? Math.max(0, e.weg) : 0, bis = lerp(120, e.weit, weich(k * 4));
        const x0 = e.sx + dx * ab, y0 = e.sy + dy * ab, x1 = e.sx + dx * bis, y1 = e.sy + dy * bis;
        farben(ROT[0], ROT[0], ROT[0], (0.16 + 0.12 * puls + 0.12 * k) * aus * an); band(Q.strichhart, x0, y0, x1, y1, gross ? 176 : 66);
        const lauf = (state.zeit * 190) % 46;
        for (let l = ab + lauf; l < bis - 16; l += 46) {
          const X = e.sx + dx * l, Y = e.sy + dy * l;
          farben(CREME, CREME, CREME, 0.95 * aus * an); band(Q.strichhart, X - dx * 3, Y - dy * 3, X + dx * 27, Y + dy * 27, gross ? 19 : 14);
          farben(ROT[0], ROT[0], ROT[0], aus * an); band(Q.strichhart, X, Y, X + dx * 24, Y + dy * 24, gross ? 12 : 8.5);
        }
        if (!state.endet && kern.schnurNah(e.sx, e.sy, e.ex, e.ey, 0, K.HAND_Y, state.x, state.y, kern.eigenDurch(S), 0.04, 0.965) < (gross ? K.R_MEISTER : K.R_JAEGER) ** 2) {
          const zx = kern.TREFF.x, zy = kern.TREFF.y, gr = (gross ? 96 : 74) * (1.25 - 0.3 * k + 0.14 * puls);
          farben(CREME, CREME, CREME, 0.9 * aus * an); stempel(Q.ziel, zx, zy, gr * 1.16, gr * 1.16, state.zeit * 1.6);
          farben(ROT[0], ROT[0], ROT[0], aus * an); stempel(Q.ziel, zx, zy, gr, gr, state.zeit * 1.6);
        }
      } else if (e.art === "saeger") {
        // Der Kreis des roten Kreisers, erst blinkend, dann scharf.
        const f = e.f, an = weich((t - f.t0) / 0.9) * weich((f.t1 - t) / 0.7), puls = e.scharf ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(state.zeit * 7)), n = 26;
        const mx = f.x + S.wind * 0.16, my = f.y;
        farben(ROT[0], ROT[0], ROT[0], (e.scharf ? 0.3 : 0.12) * an); stempel(Q.punkt, mx, my, 2.15 * f.r, 1.75 * f.r, 0);
        for (let i = 0; i < n; i += 1) { const w = (i / n) * TAU + state.zeit * f.w * 0.3, c = Math.cos(w), s = Math.sin(w), X = mx + c * f.r, Y = my + s * f.r * 0.8, l = 15, tx = -s * l, ty = c * l * 0.8; farben(CREME, CREME, CREME, 0.95 * an * puls); band(Q.strichhart, X - tx * 0.62, Y - ty * 0.62, X + tx * 0.62, Y + ty * 0.62, 19); farben(ROT[0], ROT[0], ROT[0], an * puls); band(Q.strichhart, X - tx * 0.5, Y - ty * 0.5, X + tx * 0.5, Y + ty * 0.5, 11.5); }
      }
    }
  }

  function zeichneFremde(t, r) {
    const S = state.S;
    for (const e of S.fremde) {
      const x = e.x + e.vx * r, y = e.y + e.vy * r;
      if (e.art === "jaeger") {
        const zittert = e.zust === "zielt", k = zittert ? clamp((t - e.seit) / e.dauer, 0, 1) : 0, zit = zittert ? (2 + 7 * k) : 0;
        const X = x + (Math.random() - 0.5) * zit, Y = y + (Math.random() - 0.5) * zit;
        const w = e.zust === "zielt" || e.zust === "stoss" ? Math.atan2(e.ey - e.sy, e.ex - e.sx) - Math.PI / 2 : clamp(-e.vx / 700, -0.8, 0.8);
        farben(ROT[0], ROT[0], ROT[0], 0.55 + 0.3 * k, 1); punkt(Q.halo, X, Y, 105 + 25 * Math.sin(state.zeit * 11));
        if (e.zust === "stoss") { farben(ROT[0], GOLD, GOLD, 0.8, 0.4); stempel(Q.strahl, X - Math.cos(w + Math.PI / 2) * 92, Y - Math.sin(w + Math.PI / 2) * 92, 86, -170, w); }
        farben(ROT[0], ROT[1], ROT[2], 1, 0, zittert && k > 0.72 && Math.sin(state.zeit * 40) > 0 ? 0.55 : 0);
        const st = e.zust === "stoss" ? 1.14 : 1;
        stempel(Q.jaeger, X, Y, (126 / st) * view.gr, 126 * st * view.gr, w);
        for (const s of [-1, 1]) { const c = Math.cos(w), sn = Math.sin(w), bx = X + (c * s * 46 + sn * 8) * view.gr, by = Y + (sn * s * 46 - c * 8) * view.gr; farben(GOLD, GOLD, GOLD, 1); punkt(Q.punkt, bx, by - 10 + Math.sin(state.zeit * 30 + s) * zit * 0.5, 7); }
      } else if (e.art === "saeger") {
        const an = weich((t - e.f.t0) / 0.6);
        farben(ROT[0], ROT[0], ROT[0], 0.55 * an, 1); punkt(Q.halo, x, y, 98);
        farben(ROT[0], ROT[1], ROT[2], an); stempel(Q.saeger, x, y, 128 * view.gr, 128 * view.gr, state.zeit * (e.scharf ? 13 : 4) * Math.sign(e.f.w));
      } else if (e.art === "meister") {
        const zit = e.zust === "zielt" ? 2 + 5 * clamp((t - e.seit) / e.dauer, 0, 1) : 0, ab = e.schnur.filter((q) => !q).length;
        const X = x + (Math.random() - 0.5) * zit, Y = y + (Math.random() - 0.5) * zit, w = (e.schnur[0] ? 0 : -0.16) + (e.schnur[2] ? 0 : 0.16) + Math.sin(state.zeit * (1.4 + ab * 1.5)) * (0.06 + 0.07 * ab) + clamp(-e.vx / 2600, -0.4, 0.4);
        farben(ROT[0], ROT[0], ROT[0], 0.6, 1); punkt(Q.halo, X, Y, 330);
        for (const s of [-1, 1]) for (let i = 0; i < 7; i += 1) { const l = 120 + i * 24; farben(i % 2 ? GOLD : ROT[0], GOLD, GOLD, 1); stempel(Q.schleife, X + s * (58 + i * 4) + Math.sin(state.zeit * 5 - i * 0.7 + s) * (6 + i * 4), Y - l, 34, 25, Math.sin(state.zeit * 5 - i * 0.7) * 0.5); }
        farben(ROT[0], ROT[1], ROT[2], 1); stempel(Q.meister, X, Y, 340, 340, w);
      } else {
        if (e.art === "zwilling" && e.unten) drachenZeigen(e, e.x2 + e.vx * r, e.y2 + e.vy * r, 0.92, 0.1);
        const jung = clamp((t - e.f.t0) / 0.5, 0, 1);
        drachenZeigen(e, x, y, (0.5 + 0.5 * jung) * (e.art === "tukkal" ? 1.12 : 1));
        if (e.art === "tukkal") for (let j = 0; j < e.lampen; j += 1) {
          kern.schnurOrt(e.f.ax, e.f.ay, x, y, kern.FREMD_DURCH, kern.lampeBei(j), P1);
          const hell = e.lampe === j && t - (e.prall || -9) < 0.4 ? 1 : 0, sw = Math.sin(state.zeit * 2.3 + j + e.f.saat * 7) * 0.12;
          farben(GLUT, GLUT, GLUT, 0.62 + 0.12 * Math.sin(state.zeit * 9 + j * 2) + 0.3 * hell, 1); punkt(Q.halo, P1.x, P1.y - 6, 80 + 50 * hell);
          farben(F_LAMPE, F_LAMPE2, ROT[2], 1, 0, hell * 0.6); stempel(Q.lampe, P1.x, P1.y - 8, 50, 66, sw);
        }
      }
    }
    for (const e of S.trudler) {
      const x = e.x + e.vx * r, y = e.y + e.vy * r;
      if (e.art === "meister") { farben(ROT[0], ROT[1], ROT[2], 1); stempel(Q.meister, x, y, 340, 340 * Math.cos(e.h * 0.7), e.h * 0.8); continue; }
      const klapp = 0.35 + 0.65 * Math.abs(Math.cos((t - e.t0) * 5.2 + e.f.saat * 6));
      if (e.faengt) { farben(CREME, CREME, CREME, 0.42 + 0.2 * Math.sin(state.zeit * 9), 1); punkt(Q.halo, x, y, 78); farben(CREME, CREME, CREME, 0.8); punkt(Q.ring, x, y, 66 + 5 * Math.sin(state.zeit * 9)); }
      if (e.art === "jaeger" || e.art === "saeger") { farben(ROT[0], ROT[1], ROT[2], 1); stempel(Q[e.art], x, y, 116 * klapp * view.gr, 116 * view.gr, e.h); } else { const p = PAPIERE[e.f.farbe ?? 0]; farben(p[0], p[1], p[2], 1); stempel(Q[`d${e.f.muster ?? 0}`], x, y, 110 * klapp * view.gr, 110 * view.gr, e.h); }
    }
  }
  const F_LAMPE = F("#FF6A2B"), F_LAMPE2 = F("#FFB52E");

  function zeichneVoegel(t) {
    for (const v of state.S.W.tauben) {
      if (t < v.t0 || t > v.tA + 6) continue;
      if (t < v.tA + 0.5) {
        // Von welcher Seite und auf welcher Höhe: drei Winkel am Rand.
        const a = weich((t - v.t0) / 0.25) * weich((v.tA + 0.5 - t) / 0.3), puls = state.zeit * 5;
        for (let i = 0; i < 3; i += 1) { const x = -v.dir * (452 - i * 40), k = 0.5 + 0.5 * Math.sin(puls - i * 1.1); farben(SCHWARZ, SCHWARZ, SCHWARZ, a * (0.35 + 0.6 * k)); stempel(Q.pfeil, x, v.y, 62 * v.dir, 78, 0); farben(CREME, CREME, CREME, a * (0.35 + 0.65 * k)); stempel(Q.pfeil, x, v.y, 46 * v.dir, 60, 0); }
      }
      for (let i = 0; i < v.n; i += 1) {
        kern.taubeOrt(v, i, t, P0);
        if (Math.abs(P0.x) > view.breitW + 90) continue;
        kern.taubeOrt(v, i, t + 0.03, P1);
        const w = Math.atan2(P1.y - P0.y, Math.abs(P1.x - P0.x)), s = Math.sin(state.zeit * 17 + i * 1.7), q = Q[s > 0.35 ? "taube0" : s < -0.35 ? "taube2" : "taube1"];
        farben(ROT[0], F("#5FA8A0"), F("#DCE4F2"), 1);
        stempel(q, P0.x, P0.y, 104 * v.dir * view.gr, 89 * view.gr, w * v.dir);
      }
    }
    for (const m of state.S.W.milane) {
      if (t < m.t0 || t > m.t1) continue;
      kern.milanOrt(m, t, P0);
      const w = P0.w + (m.w > 0 ? 0 : Math.PI);
      farben(F("#B5651D"), F("#FFC21A"), F("#7A4A1A"), 1);
      const fern = weich((P0.y - 1240) / 200);
      stempel(Q.milan, P0.x, P0.y, 190 * (1 - 0.3 * fern), 108 * (1 - 0.3 * fern), w + 0.1 * Math.sin(state.zeit * 2));
    }
  }

  function zeichneWind(t) {
    const S = state.S, b = boeeWarn(t);
    if (!b) return;
    const vor = t < b.tA, k = vor ? 0.55 * weich((t - b.t0) / 0.4) : clamp(Math.abs(S.wind) / 330, 0, 1);
    // Streifen aus Staub, in der Richtung des Windes; vorher nur am Rand, woher er kommt.
    for (let i = 0; i < 26; i += 1) {
      const v = 760 + 520 * ((i * 37) % 11) / 11, W = view.breitW + 200, x = ((((i * 211 + state.zeit * v * b.dir) % (2 * W)) + 2 * W) % (2 * W)) - W, y = 230 + ((i * 367) % 1040), l = 110 + 90 * ((i * 53) % 7) / 7;
      const nah = vor ? clamp(1 - (b.dir > 0 ? x + 480 : 480 - x) / 430, 0, 1) : 1;
      if (nah <= 0.02) continue;
      farben(CREME, CREME, CREME, 0.5 * k * nah); band(Q.strich, x, y + Math.sin(x * 0.008 + i) * 16, x + l * b.dir, y + Math.sin((x + l) * 0.008 + i) * 16, 7 + (i % 3) * 2);
    }
    if (vor) for (let i = 0; i < 3; i += 1) { const kk = 0.5 + 0.5 * Math.sin(state.zeit * 7 - i * 1.2); farben(CREME, CREME, CREME, 0.8 * k * kk); for (const y of [430, 760, 1090]) stempel(Q.pfeil, -b.dir * (440 - i * 34), y, 40 * b.dir, 46, 0); }
  }

  // Der eigene Drachen: Schwanz, Leuchten, Leib – und wohin die Nase zeigt.
  function zeichneNase() {
    const S = state.S;
    if (state.endet || (S.straff && state.phase !== "bereit")) return;
    const c = Math.cos(state.h), s = Math.sin(state.h);
    // Punkte und ein Pfeil: Dorthin schiesst er, wenn man jetzt zieht.
    const ab = 84 * view.gr, je = 34, n = 6, lauf = (state.zeit * 70) % je;
    for (let i = 0; i < n; i += 1) {
      const l = ab + i * je + lauf, a = Math.min(1, (n - i) / 3) * (i ? 1 : lauf / je);
      farben(SCHWARZ, SCHWARZ, SCHWARZ, 0.7 * a); punkt(Q.punkt, state.x + c * l, state.y + s * l, 11.5);
      farben(CREME, CREME, CREME, a); punkt(Q.punkt, state.x + c * l, state.y + s * l, 7.4);
    }
    const l = ab + n * je + 26;
    farben(SCHWARZ, SCHWARZ, SCHWARZ, 0.8); stempel(Q.pfeil, state.x + c * l, state.y + s * l, 66, 78, state.h);
    farben(CREME, CREME, CREME, 1); stempel(Q.pfeil, state.x + c * l, state.y + s * l, 48, 58, state.h);
  }
  function zeichneEigen() {
    const S = state.S, Z = state.schwanz, tot = Boolean(state.endet), nacht = clamp(state.stufe / 4, 0, 1);
    for (let i = SCHWANZ - 1; i > 0; i -= 1) {
      const b = 15 * (1 - i / (SCHWANZ + 3)) + 3;
      farben(SCHWARZ, SCHWARZ, SCHWARZ, 0.85); band(Q.strichhart, Z.x[i], Z.y[i], Z.x[i - 1], Z.y[i - 1], b + 6);
    }
    for (let i = SCHWANZ - 1; i > 0; i -= 1) {
      const b = 15 * (1 - i / (SCHWANZ + 3)) + 3;
      farben(i % 2 ? CREME : KOBALT, CREME, CREME, 1); band(Q.strichhart, Z.x[i], Z.y[i], Z.x[i - 1], Z.y[i - 1], b);
    }
    farben(CREME, CREME, CREME, 0.3 + 0.28 * nacht, 1); punkt(Q.halo, state.x, state.y, 128 + 26 * state.tempo);
    const w = state.h - Math.PI / 2, klapp = tot ? 0.35 + 0.65 * Math.abs(Math.cos(state.zeit * 6)) : S.straff && state.phase !== "bereit" ? 1 : 0.86 + 0.14 * Math.cos(state.flatter), st = state.streck;
    if (!tot && S.straff && state.tempo > 0.4) { farben(CREME, CREME, CREME, 0.34 * Math.min(1, state.tempo), 0.7); stempel(Q.strahl, state.x - Math.cos(state.h) * 100, state.y - Math.sin(state.h) * 100, 92, -(120 + 90 * state.tempo), w); }
    farben(EIGEN[0], EIGEN[1], EIGEN[2], 1, 0, clamp(state.blitz, 0, 1));
    aufBogen(KONTUR, WEISS3);
    stempel(Q.eigen, state.x, state.y, 148 * view.gr * klapp * (1 - 0.11 * st), 148 * view.gr * (1 + 0.13 * st), w);
    aufBogen();
  }
  function zeichneEigeneSchnur() {
    if (state.endet) return;
    const S = state.S, c = Math.cos(state.h), s = Math.sin(state.h), locker = state.phase === "bereit" ? 0.7 : S.locker;
    schnurMalen(HAND.x, HAND.y, state.x - c * 8, state.y - s * 8, 0.012 + 0.085 * locker, EIGEN_SCHNUR, 8.4, 1, S.straff && state.phase !== "bereit" ? 3.4 * Math.min(1, state.tempo + 0.3) : 0, 16, KOBALT, 8.5);
  }

  function zeichneTeile() {
    const T = state.teile;
    for (let i = 0; i < T.n; i += 1) {
      const k = T.t[i] / T.l[i], a = T.art[i], x = T.x[i], y = T.y[i], gr = T.g[i];
      if (a === 0) { farben(GOLD, GOLD, GOLD, 1 - k, 0.6); stempel(Q.stern, x, y, gr * 3.4 * (1 - 0.5 * k), gr * 3.4 * (1 - 0.5 * k), T.w[i] + k * 3); }
      else if (a === 1) { const p = PAPIERE[T.f[i] % 8]; farben(p[0], p[1], p[2], Math.min(1, (1 - k) * 3)); stempel(Q.fetzen, x, y, gr * 2.2 * Math.cos(T.w[i]), gr * 2.2, T.w[i] * 0.7); }
      else if (a === 2) { farben(CREME, CREME, CREME, Math.min(1, (1 - k) * 3)); stempel(Q.feder, x, y, gr * 2.4, gr * 2.4 * Math.cos(T.w[i] * 0.6), T.w[i] * 0.5); }
      else if (a === 3) { farben(JETZT.u, JETZT.u, JETZT.u, 0.55 * (1 - k)); punkt(Q.rauch, x, y, gr * (0.6 + k)); }
      else { farben(GLUT, GLUT, GLUT, 1 - k, 0.8); punkt(Q.punkt, x, y, gr * (1 - 0.6 * k)); }
    }
    for (const s of state.schnitte) {
      const k = s.t / s.lang, a = 1 - k, l = 210 * s.gross * (0.35 + 0.65 * (1 - (1 - k) ** 3)), f = s.rot ? ROT[0] : CREME;
      farben(f, f, f, a * 0.8, 1); punkt(Q.halo, s.x, s.y, 120 * s.gross * (0.6 + 0.4 * k));
      farben(WEISS3, WEISS3, WEISS3, a, 0.6); stempel(Q.stern, s.x, s.y, l, l * 0.55, s.w);
      farben(f, f, f, a); punkt(Q.ring, s.x, s.y, 30 + 96 * s.gross * (1 - (1 - k) ** 2));
    }
  }

  let geisterOrte = [];
  function zeichneGeister() {
    geisterOrte.length = 0;
    if (!gegner || state.phase === "bereit") return;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o) => {
      if (o.ziel) return;          // wem gerade zugeschaut wird, der ist der Drachen selbst
      geisterOrte.push(o);
      const c = F(o.farbe);
      farben(c, c, c, 0.5, 0.6); punkt(Q.halo, o.a, o.b, 60);
      farben(c, WEISS3, c, 0.6); stempel(Q.klein, o.a, o.b, 74, 74, Math.sin(state.zeit * 2 + o.a) * 0.4);
    });
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    const S = state.S;
    if (!S || !view.pw || !stadt.ok) return;
    if (gl && !bild.ok) return;
    const t = (state.endet ? state.dauer : S.ms) / 1000 + (state.endet ? state.zeit - state.endet : state.phase === "bereit" ? 0 : state.rest / 1000), r = state.endet || state.phase === "bereit" ? 0 : state.rest / 1000;
    const rk = state.ruck * 13;
    view.ox = -state.x * 0.012 + rk * Math.sin(state.zeit * 71); view.oy = -(state.y - 700) * 0.008 + rk * Math.sin(state.zeit * 83 + 1); view.z = 1 + 0.022 * state.zoom;
    kameraStellen();
    stimmungStellen(state.stufe);
    ecken = 0;
    if (gl) {
      const P = bild.prog.himmel, h = sonneOrt();
      gl.viewport(0, 0, view.pw, view.ph);
      gl.disable(gl.BLEND);
      gl.useProgram(P.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.muster);
      gl.uniform1i(P.uMuster, 0);
      gl.uniform4f(P.uKam, KAM.x + view.ox * 0.6, KAM.y + view.oy * 0.6, KAM.m, state.zeit % 3000);
      gl.uniform4f(P.uSonne, h.x, h.y, (state.zeit * 0.22) % TAU, weich((state.stufe - 2.4) / 1.4));
      gl.uniform3fv(P.uO, JETZT.o); gl.uniform3fv(P.uM, JETZT.m); gl.uniform3fv(P.uU, JETZT.u); gl.uniform3fv(P.uMu, JETZT.mu); gl.uniform3fv(P.uSt, JETZT.st);
      gl.bindBuffer(gl.ARRAY_BUFFER, bild.voll);
      for (let i = 1; i < 5; i += 1) gl.disableVertexAttribArray(i);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      // Unter y = 130 steht überall die Stadt davor: Dort braucht es keinen Himmel.
      const ab = clamp(Math.floor((130 - KAM.y) / KAM.m), 0, view.ph);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, ab, view.pw, view.ph - ab);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      zeichneSonne();
      zeichneFerne();
      zeichneStadt(r);
    } else zeichneGrund2d(r);
    aufBogen();
    zeichneDaecher(t);
    zeichneWind(t);
    zeichneWarnung(t);
    zeichneFremdeSchnuere(t, r);
    zeichneIch();
    aufBogen();
    zeichneEigeneSchnur();
    seileMalen();
    zeichneGeister();
    zeichneFremde(t, r);
    zeichneVoegel(t);
    zeichneNase();
    zeichneEigen();
    zeichneTeile();
    stapelZeigen();
    if (!gl) { zweiD.setTransform(1, 0, 0, 1, 0, 0); zweiD.globalAlpha = 1; zweiD.globalCompositeOperation = "source-over"; }
    zeichneHud();
  }

  // ---------------------------------------------------------------------------
  // Schrift: Namen der Gegner, Hinweise für Neulinge, «+2»
  // ---------------------------------------------------------------------------
  let hudVoll = false;
  function schriftzug(text, x, y, gross, farbig, a) {
    g.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.globalAlpha = a; g.lineJoin = "round"; g.lineWidth = gross * 0.3; g.strokeStyle = "rgba(23, 16, 58, 0.92)";
    g.strokeText(text, x, y); g.fillStyle = farbig; g.fillText(text, x, y);
  }
  function zeichneHud() {
    const etwas = Boolean(state.hinweis) || state.zettel.length > 0 || geisterOrte.length > 0;
    if (!etwas && !hudVoll) return;
    g.setTransform(view.hd, 0, 0, view.hd, 0, 0);
    g.globalAlpha = 1; g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = etwas;
    if (!etwas) return;
    if (geisterOrte.length) window.LernappGeist.namen(g, geisterOrte.map((o) => ({ ...o, sx: bildX(o.a), sy: bildY(o.b + 48) })), { breit: view.cssW, hoch: view.cssH });
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const q of state.zettel) {
      const k = q.t / q.lang, auf0 = Math.min(1, q.t * 9), gross = clamp(62 * view.s * 1.05, 23, 42) * q.gross * (auf0 < 1 ? 0.6 + 0.6 * auf0 : 1.2 - 0.2 * Math.min(1, (q.t - 0.11) * 7));
      schriftzug(q.text, clamp(bildX(q.x), 30, view.cssW - 30), Math.max(view.frei + 26, bildY(q.y) - 20 - 44 * (1 - (1 - k) ** 2)), gross, "#FFD23F", Math.min(1, (1 - k) * 3));
    }
    const h = state.hinweis;
    if (h) {
      const a = Math.min(1, (state.zeit - h.von) * 6, (h.bis - state.zeit) * 4), gross = clamp(view.cssW * 0.042, 15, 21);
      g.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      const teilen = (breit) => { const l = []; let z = ""; for (const wort of h.text.split(" ")) { const neu = z ? `${z} ${wort}` : wort; if (z && g.measureText(neu).width > breit) { l.push(z); z = wort; } else z = neu; } l.push(z); return l; };
      // So schmal, dass gerade keine Zeile dazukommt: Dann sind alle etwa gleich lang.
      if (h.breit !== view.cssW) { h.breit = view.cssW; let b = Math.min(view.cssW - 36, 460); h.zeilen = teilen(b); while (b > 90) { b -= 12; const l = teilen(b); if (l.length > h.zeilen.length) break; h.zeilen = l; } }
      const zeilen = h.zeilen;
      // Hinweise stehen unten vor der Stadt, wo kein Drachen fliegt.
      const y0 = Math.min(view.cssH - gross * (zeilen.length * 1.25 + 0.4), Math.max(bildY(-40), view.cssH * 0.5));
      zeilen.forEach((z, i) => schriftzug(z, view.cssW / 2, y0 + i * gross * 1.25, gross, "#FFF4DC", Math.max(0, a)));
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seinem eigenen Himmel: Der Zufall hält die Saat,
  // und aus dem, was in jedem Schritt gezogen war (c), rechnet der Kern alles neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S, JE_PROBE = K.EIN * K.TAKT_MS;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    S.schau = true;
    let n = 0;
    while (!state.endet && !S.aus && n < 240) {
      const k = S.tick % K.EIN;
      if (k === 0) {
        // Was in diesen drei Schritten gezogen war, steht in der nächsten Probe.
        if (S.ms + JE_PROBE > t + 1e-6) break;
        const o = lauf.ort(S.ms + JE_PROBE);
        state.zuschauC = o ? Math.round(o.c) || 0 : 0;
        // In der letzten Probe endet der Lauf dort, wo er damals endete.
        S.schau = !(state.zuschauC & 8);
      }
      kern.schritt(S, Boolean(state.zuschauC & (1 << k)));
      nachSchritt(S);
      n += 1;
      if (!S.aus && k === K.EIN - 1 && (state.zuschauC & 8)) { kern.ende(S, "aus"); ereignisse(S); }
    }
    if (!S.aus) state.rest = clamp(t - S.ms, 0, K.TAKT_MS * K.EIN);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Der erste Druck startet und zieht gleich; im Live-Modus der gemeinsame
  // Start (game-shell.js, live.los). Jeder Lauf beginnt genau mit der Nase
  // nach oben – darum lässt er sich aus Saat und Zügen neu rechnen.
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    S.h = Math.PI / 2;
    state.phase = "spiel";
    state.rest = 0;
    state.maske = 0;
    state.wechsel.length = 0;
    state.zieht = finger.size > 0;
    shell.setPhase("play");
    gegner?.los();
    gegner?.takt(0, probeOrt());
    kulisseAn();
    ton("drachenkampf.tabla", { laut: 0.6 }, 0);
    hinweis("los", "Loslassen: Er dreht. Halten: Er schiesst der Nase nach – durch die Schnüre!", 4.2);
    kids()?.vibrate?.(8);
  }

  let promptEl = null;
  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    if (gl && view.zaeh > 3) auf2d();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(Math.floor(zufall.zahl() * 4294967296)));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, halt: 0, maske: 0, zieht: false,
      x: 0, y: K.START_Y, h: Math.PI / 2, tempo: 0, streck: 0, streckV: 0, flatter: 0, stufe: 0, ruck: 0, zoom: 0, jubel: 0.5, hand: 0, blitz: 0,
      hinweis: null, sturz: null, zuschauC: 0,
    });
    for (const l of [state.wechsel, state.seile, state.schnitte, state.zettel, state.raketen]) l.length = 0;
    state.teile.n = 0;
    state.gezeigt.clear();
    for (let i = 0; i < SCHWANZ; i += 1) { state.schwanz.x[i] = 0; state.schwanz.y[i] = K.START_Y - 60 - i * 19; }
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3) && !zuschauer;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    finger.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt dra-prompt", "");
    promptEl.textContent = `${state.beruehrung ? "Halten" : "Maus oder Leertaste halten"}: Der Drachen schiesst der Nase nach und kappt Schnüre. Loslassen: Er dreht. Rot darf deine Schnur nie berühren!`;
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.cssH = 0;
    messen();
    nebenbei(0);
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

  const GRUNDTEXT = {
    dach: "Auf den Dächern zerrissen", jaeger: "Von einem Jäger gekappt", saeger: "Vom roten Kreiser zersägt",
    meister: "Vom Meisterdrachen gekappt", taube: "In die Tauben geflogen", milan: "In den Milan geflogen", aus: "",
  };
  // Woraus die Punkte bestehen; die Zeilen ergeben zusammen genau die Zahl.
  function rechnungVon(S) {
    const n = (z, eins, viele) => `${z} ${z === 1 ? eins : viele}`;
    return [
      { was: n(S.schnuere, "Schnur gekappt", "Schnüre gekappt"), punkte: S.schnuere },
      { was: "mehrere in einem Zug", punkte: S.bonus },
      { was: `${n(S.jaeger, "Roter", "Rote")} × ${K.WERT.jaeger}`, punkte: S.jaeger * K.WERT.jaeger },
      { was: `${n(S.laternen, "Laternenkette", "Laternenketten")} × ${K.WERT.tukkal}`, punkte: S.laternen * K.WERT.tukkal },
      { was: `${n(S.meister, "Meisterdrachen", "Meisterdrachen")} × ${K.MEISTER_PLUS}`, punkte: S.meister * K.MEISTER_PLUS },
      { was: `${S.fang} eingefangen × ${K.FANG}`, punkte: S.fang * K.FANG },
    ].filter((z) => z.punkte > 0);
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    finger.clear();
    const S = state.S, punkte = S.punkte;
    state.punkte = punkte;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + ENDE_MS); gegner?.takt(punkte, probeOrt(8)); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    const sek = (state.endet ? state.dauer : S.ms) / 1000;
    shell.showResult({
      label: "Deine Punkte", points: punkte, rechnung: rechnungVon(S),
      detail: [GRUNDTEXT[state.grund] || "", `${sek.toFixed(1).replace(".", ",")} s`].filter(Boolean).join(" · "), geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  grafikStarten();
  shell = shellApi.mount({
    host, title: "Drachenkampf", area: "geschwindigkeit", accent: "#E5352B", accentDark: "#7A1020", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "kiteFight", fassung: "d1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "kiteFight", host, art: "tempo", fassung: "d1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Eingabe: Finger, Maus und Tasten sind dasselbe – gezogen ist, solange
  // irgendetwas drückt.
  // ---------------------------------------------------------------------------
  const gesperrt = () => state.phase === "zuschauen" || state.phase === "ende";
  function druecke(id, an, ms) {
    const vor = finger.size > 0;
    if (an) finger.add(id); else finger.delete(id);
    const jetzt = finger.size > 0;
    if (state.phase === "bereit") { if (an && !shell.live) losGehts(); return; }
    if (vor !== jetzt) state.wechsel.push({ ms: Math.min(ms || performance.now(), performance.now()), zieht: jetzt });
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || gesperrt() || !feld) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    druecke(`z${event.pointerId}`, true, event.timeStamp);
  });
  const weg = (event) => { if (finger.has(`z${event.pointerId}`)) druecke(`z${event.pointerId}`, false, event.timeStamp); };
  window.addEventListener("pointerup", weg);
  window.addEventListener("pointercancel", weg);
  const allesLos = () => { for (const id of [...finger]) druecke(id, false, 0); };
  window.addEventListener("blur", allesLos);
  document.addEventListener("visibilitychange", () => { if (document.hidden) allesLos(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTEN = new Set([" ", "Spacebar", "ArrowUp", "Enter", "w", "W"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key) || gesperrt()) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") { if (state.phase !== "spiel") return; document.activeElement.blur?.(); }
    event.preventDefault();
    if (!event.repeat) druecke(`t${event.key}`, true, event.timeStamp);
  });
  document.addEventListener("keyup", (event) => { if (finger.has(`t${event.key}`)) druecke(`t${event.key}`, false, event.timeStamp); });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: was in den ersten n Sekunden kommt – für die Prüfung «dieselbe Welt».
  function kursText(n = 24) {
    const W = kern.neueWelt(state.S.W.saat);
    kern.weltBis(W, n * 3);
    return [...W.beute, ...W.jaeger, ...W.boeen, ...W.tauben, ...W.milane, ...W.meister].map((f) => `${f.art || "luft"} ${f.t0.toFixed(2)} ${Math.round(f.x || f.y || 0)} ${Math.round(f.y || f.kraft || 0)} ${Math.round(f.ax || 0)}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappDrachenkampf = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, bild, auf2d, finger,
    get mitWebgl() { return Boolean(gl); },
    bildVon: (x, y) => ({ x: bildX(x), y: bildY(y) }),
    // Der eingebaute Pilot fliegt (true, oder { streu, lese, blind … }) oder die Hand (false).
    autopilot(an) { state.autopilotArt = an && typeof an === "object" ? an : {}; state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null; if (!an) state.zieht = false; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
