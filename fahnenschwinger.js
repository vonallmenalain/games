/*
 * fahnenschwinger.js – Fahnenschwinger.
 * ---------------------------------------------------------------------------
 * Ein Plakat der Schweizer Moderne, das lebt: wenige ruhige Flächen – Himmel,
 * Alpenkamm, Wiese –, und davor eine riesige Fahne aus Seide, durch die das
 * Licht scheint. Darunter, klein und elegant, der Schwinger in Tracht.
 *
 * Finger unten: Die Hand hält den Stock und folgt dem Finger, der Stock
 * schwingt träge mit. Loslassen im Schwung: Die Fahne fliegt, mit genau dem
 * Tempo und dem Drall, die sie eben hatte (kern.abwurf). Wieder aufsetzen: Die
 * Hand greift dort zu, wo der Finger ist – gefangen ist die Fahne nur am
 * freien Griff, nicht am Tuch. Mit den Tasten: Pfeile für die Hand,
 * Leertaste halten und loslassen.
 *
 * Jeder Wurf muss über das Band; mit jedem gelungenen steigt es. Wer darunter
 * bleibt, bekommt eine Verwarnung, ebenso, wer länger schwingt, als der
 * Alphornbläser den Ton hält; die zweite im selben Akt beendet die Runde.
 * Berührt die Fahne den Boden, ist sofort Schluss. Punkte: 1 für den Wurf, 1
 * für jede halbe Drehung in der Luft, 2 für den Knauf (das äusserste Ende des
 * Griffs) – gutgeschrieben erst, wenn sie gefangen ist.
 *
 * Der Ablauf ist fest (PLAN), gewürfelt sind nur Richtungen, Stärken und Orte:
 * ruhige Luft, Wind (Rauch, Gras und Wimpel zeigen ihn), Böen, zwei Bänder mit
 * einem Fenster dazwischen, die grosse schwere Fahne, Dohlen auf dem Band, der
 * Zuwurf eines zweiten Schwingers. Alle fünf Würfe ein neuer Akt mit neuer
 * Fahne und neuem Licht: Morgen, Mittag, Föhn, Abendglühen, Fackelnacht, Schnee.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten und
 * Wurzeln: Dieselbe Saat (zufall.js) und derselbe Finger geben auf jedem Gerät
 * denselben Lauf. Für die Regeln zählt nur der Stock, ein starrer Körper; das
 * Tuch bremst und dreht ihn über eine feste Formel (kern.fliegen). Die Seide im
 * Bild ist ein Gitter aus 285 Punkten in drei Dimensionen (tuchTakt), das dem
 * Stock folgt und nichts entscheidet.
 *
 * Aufgezeichnet (geist.js) wird alle drei Schritte: a und b, wo der Finger ist
 * (cm), c, ob er in jedem der drei Schritte aufliegt (Bits 1, 2, 4), dazu 64,
 * wenn hier Schluss war. Wer einen Lauf anschaut, sieht ihn daraus neu
 * entstehen.
 *
 * Das Bild (WebGL 2): Alles Flache sind Dreiecke mit einer Farbe je Ecke in
 * einem einzigen Puffer, die Farben kommen aus dem Licht des Akts und gehen
 * weich ineinander über; die Seide hat ihr eigenes kleines Programm. Ohne WebGL
 * zeichnet dieselbe Welt in die 2D-Leinwand.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "fahnenschwinger") return;

  const host = document.querySelector("#fah-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur, was die Aufgabe ausmacht – Wind, Böen, Dohlen, Zuwürfe.
  // Funken, Blüten und Schnee nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("flagThrow") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };


  // --- Kern: Anfang ---
  // Der Kern: die Hand, der Stock, der Wind und die Bänder – ohne Bild und
  // ohne Ton. Längen in Metern, Zeiten in Sekunden; y wächst nach oben, der
  // Boden ist y = 0, x = 0 die Mitte des Platzes.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms. Wo der Finger ist, zählt alle EIN Schritte
      // (33 ms, eine Probe der Aufzeichnung); losgelassen wird auf den
      // Schritt genau.
      TAKT_MS: 11, EIN: 3, ENDE: 64,
      // Der Stock: Länge, Griff (so weit ist er frei, danach kommt das Tuch),
      // wo der Schwerpunkt liegt (vom Griffende) und wie schwer er dreht.
      L: 2.9, GRIFF: 0.95, S: 1.32, KK: 0.62, TM: 1.95,
      // Die Hand: so weit reicht der Schwinger, so rasch folgt sie dem Finger
      // (1/s), schneller wird sie nicht (m/s).
      HX: 4.2, HY0: 0.7, HY1: 3.4, FOLGT: 65, HV: 21, HALT: 0.1,
      // Gehalten: So stark richtet das Handgelenk den Stock auf, so sehr
      // bremst die Luft (linear, im Quadrat, am Tuch), schneller dreht nichts.
      // MIT: Wer im Kreis rührt, dem folgt der Stock im selben Takt.
      RICHT: 9, LEHN: 0.3, HD: 0.7, HDR: 1.9, HQ: 0.01, HT: 0.011, WMAX: 21, MIT: 9,
      // Der Wurf: Die Hand zählt mit dem besten der letzten SPUR Schritte,
      // vom Drall der Teil, der nach oben zeigt; das Handgelenk schnalzt dazu.
      SPUR: 9, HEB: 0.7, SENK: 0.2, SCHNALZ: 0.3,
      // Der Flug: Fallen, die Luft am Tuch beim Steigen und beim Sinken, der
      // Drall, der nachlässt, und wie stark das Tuch die Fahne nach hinten
      // zieht (so sinkt sie mit dem Griff voraus).
      G: 9, D0: 0.028, D1: 0.125, DL: 0.12, WD: 0.1, WQ: 0.011, WF: 0.12,
      QUER: 0.15, WIND: 0.6,
      // Zugreifen: So nah muss der Griff der Hand sein (am Anfang, geübt, am
      // Schluss), so nah stört das Tuch, so lange ist die Hand offen (erst OFFEN0, bald OFFEN), so
      // lange braucht sie nach einem Fehlgriff. ENDE_R: So genau trifft, wer
      // den Knauf fängt.
      R0: 0.82, R1: 0.56, R2: 0.34, RT: 0.16, OFFEN0: 0.3, OFFEN: 0.2, ZU: 0.17, ENDE_R: 0.27, BONUS: 2,
      // Das Band: Höhe beim ersten Wurf, je Wurf dazu, ab BN0 weniger.
      B0: 3.95, B1: 0.3, BN0: 20, B2: 0.13,
      // Der Ton des Alphorns (s): am Anfang und nach 5, 15, 30, 50 Würfen.
      T: [[0, 7.5], [5, 5.6], [15, 3.7], [30, 2.5], [50, 1.7], [90, 1.2]],
      // Der Zuwurf und der goldene Knauf
      ZUWURF: 5, WURF0: 3.2, ZX: 3.3, ZT0: 0.25, ZT: 0.95,
      // Eingerollt: nach so viel Drehung am Stück (rad), so viel schneller,
      // so viel weniger Luft.
      ROLL: 4 * Math.PI, RV: 1.36, RD: 0.4,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000, PI = Math.PI;
    const wurzel = Math.sqrt;
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;
    // Sinus nur mit Grundrechenarten: auf jedem Gerät dieselbe Zahl.
    function sinus(x) {
      while (x > PI) x -= 2 * PI;
      while (x < -PI) x += 2 * PI;
      if (x > PI / 2) x = PI - x;
      if (x < -PI / 2) x = -PI - x;
      const y = x * x;
      return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156))))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    const kurve = (P, n) => {
      if (n <= P[0][0]) return P[0][1];
      for (let i = 1; i < P.length; i += 1) if (n <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (n - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
      return P[P.length - 1][1];
    };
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

    // -------------------------------------------------------------------------
    // Die Welt: ein Wurf nach dem anderen, der Ablauf fest (PLAN), gewürfelt
    // nur, woher der Wind kommt und wo die Dohlen sitzen.
    // -------------------------------------------------------------------------
    // Je Wurf, was mitspielt. Fünf Würfe sind ein Akt: neue Fahne, neues Licht.
    const PLAN = [
      "", "", "", "wind", "wind",
      "boee", "boee", "wind", "fenster", "fenster",
      "gross", "gross boee", "gross dohlen", "gross dohlen", "gross wind",
      "zuwurf", "wind fenster", "dohlen wind", "zuwurf", "boee fenster",
      "wind", "zuwurf dohlen", "gross boee", "fenster dohlen", "zuwurf wind",
    ];
    // Danach mischt die Saat aus diesen – nie zweimal hintereinander dasselbe.
    const SPAETER = ["boee fenster", "gross dohlen wind", "zuwurf boee", "gross fenster wind", "dohlen boee", "zuwurf dohlen wind", "gross boee dohlen"];
    const hoehe = (n) => K.B0 + K.B1 * Math.min(n, K.BN0) + K.B2 * Math.max(0, n - K.BN0);
    const ton = (n) => kurve(K.T, n);
    const radius = (n) => kurve([[0, K.R0], [18, K.R1], [55, K.R2]], n);
    const spalt = (n) => kurve([[8, 3.9], [16, 3.0], [30, 2.3], [60, 1.6]], n);
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0, W: [] }; }
    // Der n-te Wurf dieser Welt.
    function wurf(welt, n) {
      if (welt.W[n]) return welt.W[n];
      const r = wuerfel(welt.saat + Math.imul(n + 1, 0x9e3779b1));
      let art = PLAN[n];
      if (art === undefined) {
        const vor = wurf(welt, n - 1).art;
        do art = SPAETER[Math.floor(r() * SPAETER.length)]; while (art === vor);
      }
      const mit = new Set(art ? art.split(" ") : []);
      const seite = r() < 0.5 ? -1 : 1;
      const W = { n, art, akt: Math.floor(n / 5), h: hoehe(n), oben: 0, wind: 0, boeen: [], dohlen: [], zuwurf: 0, gross: mit.has("gross"), ton: ton(n), r: radius(n) };
      if (mit.has("fenster")) W.oben = W.h + spalt(n);
      // Hoch oben geht der Blick zurück, der Griff im Bild wird kleiner: Dann
      // greift die Hand entsprechend weiter.
      W.fern = klemm(((W.oben || W.h) + (W.oben ? 1.1 : 1.9)) / 8.1, 1, 1.7);
      W.r *= W.fern;
      const spaet = klemm((n - 3) / 27, 0, 1.6);
      if (mit.has("wind")) W.wind = seite * lerp(1.5, 3.6, spaet) * lerp(0.85, 1.15, r());
      if (mit.has("boee")) {
        // Die Böen laufen im Takt über den Platz, die erste nach gut einer
        // Sekunde; zu sehen ist jede 1,2 s vorher.
        let t = 1.5 + r() * 0.6;
        const abstand = lerp(3.2, 2.2, klemm(spaet, 0, 1)), stark = lerp(4.6, 7.6, klemm(spaet, 0, 1.3));
        let s = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < 14; i += 1) {
          W.boeen.push({ t, d: 1.0, v: s * stark * lerp(0.9, 1.1, r()) });
          t += abstand * lerp(0.9, 1.15, r());
          if (r() < (n < 7 ? 0 : 0.5)) s = -s;
        }
      }
      if (mit.has("dohlen")) {
        // Sie sitzen auf dem Band und fliegen auf, sobald geworfen wird: quer
        // über die Mitte des Platzes.
        const viele = n < 14 ? 1 : n < 24 ? 2 : 3;
        let s = seite;
        for (let i = 0; i < viele; i += 1) {
          W.dohlen.push({ x: s * lerp(1.7, 2.7, r()), v: lerp(2.7, 3.5, r()) + klemm(spaet, 0, 1) * 0.6, hoch: lerp(0.5, 1.2, r()), ph: r() * 6 });
          s = -s;
        }
      }
      if (mit.has("zuwurf")) W.zuwurf = r() < 0.5 ? -1 : 1;
      welt.W[n] = W;
      return W;
    }

    // -------------------------------------------------------------------------
    // Ein Lauf
    // -------------------------------------------------------------------------
    function neueFahne() {
      // x, y: der Schwerpunkt; w: wohin der Stock vom Griff aus zeigt; om: der
      // Drall; s: wo die Hand ihn hält; roll: wie weit das Tuch eingerollt ist.
      return { x: 0, y: 0, vx: 0, vy: 0, w: PI / 2 + K.LEHN, om: 0, s: K.HALT, roll: 0, gross: 1, art: "eigen", da: true };
    }
    function neuerLauf(welt) {
      const S = {
        welt, tick: 0, ms: 0, aus: false, grund: "",
        n: 0,                 // so viele gültige Würfe
        W: wurf(welt, 0), WV: null,
        seit: 0,              // seit wann (Schritt) dieser Wurf dran ist – für Böen und Wind
        F: neueFahne(),       // die eigene Fahne
        Q: null,              // die zugeworfene, solange sie unterwegs ist
        haelt: "eigen",       // eigen | gast | "" (die Hand ist leer)
        hx: 0, hy: 1.9, hvx: 0, hvy: 0, zx: 0, zy: 1.9, vx: 0, vy: 1.9, nx: 0, ny: 1.9,
        an: true, begonnen: false,   // begonnen: der Finger lag schon einmal auf – bis dahin hält er sie von selbst
        griffT: 9,            // so lange (s) hält er sie schon
        spur: new Float64Array(K.SPUR), kehr: 0,   // die letzten Geschwindigkeiten nach oben; wie rasch die Hand im Kreis fährt (rad/s)
        offen: 0,             // so lange (s) greift die Hand noch zu
        zu: 0,                // so lange (s) braucht sie nach einem Fehlgriff
        faust: false,         // schon zugegriffen: erst wieder nach dem Absetzen
        ton: 0,               // so lange (s) hält der Bläser den Ton schon
        tonAn: false,         // er bläst (ab dem ersten Aufsetzen, wenn die Fahne in der Hand ist)
        kreis: 0,             // die Drehung am Stück, solange sie gehalten wird
        flug: null,           // { t, dreh, halbe, max, ueber, H, oben, gast }
        gelb: 0,              // Verwarnungen in diesem Akt
        punkte: 0, wuerfe: 0, drehungen: 0, knauf: 0, gaeste: 0, hoechste: 0, meiste: 0,
        dohlen: [],
        ereignis: [],
      };
      setzen(S, S.F);
      dohlenSetzen(S);
      return S;
    }
    const melde = (S, art, o = {}) => { S.ereignis.push({ art, ...o }); };
    function dohlenSetzen(S) {
      S.dohlen = S.W.dohlen.map((d) => ({ ...d, y: S.W.h, x0: d.x, dir: d.x > 0 ? -1 : 1, t: -1, traf: false, da: true }));
    }

    // Wo eine Dohle t Sekunden nach dem Auffliegen ist: hoch vom Band und quer
    // über den Platz davon.
    const DO = { x: 0, y: 0 };
    function dohleBei(d, h, t) {
      const k = klemm(t / 0.9, 0, 1);
      DO.x = d.x0 + d.dir * d.v * (t < 0.35 ? t * t / 0.7 : t - 0.175);
      DO.y = h + d.hoch * k * (2 - k) + 0.16 * t;
      return DO;
    }

    // Fliegt sie durchs Tuch, nimmt sie der Fahne den Drall und reisst sie mit.
    function trifftDohle(F, x, y) {
      if (F.roll > 0.5) return false;
      const tx = F.x + cosinus(F.w) * 0.62 * F.gross - x, ty = F.y + sinus(F.w) * 0.62 * F.gross - y;
      return tx * tx + ty * ty < 0.85;
    }
    function zerzaust(F, dir) {
      F.om = klemm(F.om + (F.om > 0 ? -1 : 1) * 7.5, -K.WMAX, K.WMAX);
      F.vx += dir * 1.8;
      F.vy = F.vy > 0 ? F.vy * 0.8 : F.vy - 0.5;
    }

    // Der Wind auf dem Platz (m/s, nach rechts): der stete und die Böen.
    function boeeBei(W, t) {
      let v = 0;
      for (const b of W.boeen) if (t > b.t && t < b.t + b.d) { const s = sinus(PI * (t - b.t) / b.d); v += b.v * s * s; }
      return v;
    }
    const seitSek = (S) => (S.tick - S.seit) * DT;
    function windBei(S) {
      const t = seitSek(S), k = klemm(t / 0.8, 0, 1);
      return lerp(S.WV ? S.WV.wind : 0, S.W.wind, k) + boeeBei(S.W, t);
    }

    // Wo der Stock ist, wenn die Hand ihn bei s hält.
    function setzen(S, F) {
      const c = cosinus(F.w), si = sinus(F.w), r = K.S * F.gross - F.s;
      F.x = S.hx + c * r; F.y = S.hy + si * r;
      F.vx = S.hvx - F.om * r * si; F.vy = S.hvy + F.om * r * c;
    }

    // Die Hand folgt dem Finger (kritisch gedämpft).
    function handSchritt(S) {
      const f = K.FOLGT, wx = S.hvx, wy = S.hvy;
      S.hvx += (f * f * (S.zx - S.hx) - 2 * f * S.hvx) * DT;
      S.hvy += (f * f * (S.zy - S.hy) - 2 * f * S.hvy) * DT;
      const v = wurzel(S.hvx * S.hvx + S.hvy * S.hvy);
      if (v > K.HV) { S.hvx *= K.HV / v; S.hvy *= K.HV / v; }
      S.hx += S.hvx * DT; S.hy += S.hvy * DT;
      S.spur[S.tick % K.SPUR] = S.hvy;
      const q = S.hvx * S.hvx + S.hvy * S.hvy;
      S.kehr += (klemm((wx * S.hvy - wy * S.hvx) / (q + 2.5) / DT, -160, 160) - S.kehr) * 0.14;
    }

    // Gehalten: Der Stock hängt träge an der Hand.
    function halten(S, F, ax, ay, wind) {
      const c = cosinus(F.w), si = sinus(F.w);
      F.s += klemm(K.HALT - F.s, -5 * DT, 5 * DT);
      const m = F.gross, r = K.S * m - F.s, rt = K.TM * m - F.s, i = (K.KK * m * m + r * r) * (m > 1 ? 1.18 : 1);
      // Die Trägheit, das Handgelenk (es will leicht geneigt nach oben) und
      // die Luft am Tuch.
      let dreh = r * (-c * ay + si * ax);
      const l = F.w - (PI / 2 + K.LEHN * (F.w > PI / 2 ? 1 : -1));
      dreh -= K.RICHT * r * sinus(l);
      const vx = S.hvx - F.om * rt * si - wind, vy = S.hvy + F.om * rt * c, v = wurzel(vx * vx + vy * vy) * K.HT * m * (1 - 0.75 * F.roll);
      dreh -= rt * (c * vy - si * vx) * v;
      const ruhe = klemm(1 - wurzel(F.om * F.om) / 6, 0, 1);
      const ke = S.kehr;
      if (ke * ke > 9 && (ke * F.om < 0 || ke * ke > F.om * F.om)) dreh += i * K.MIT * (ke - F.om);
      F.om += (dreh / i - F.om * (K.HD + K.HDR * ruhe) - K.HQ * F.om * wurzel(F.om * F.om)) * DT;
      F.om = klemm(F.om, -K.WMAX, K.WMAX);
      F.w += F.om * DT;
      if (F.w > PI * 1.5) F.w -= 2 * PI; else if (F.w < -PI / 2) F.w += 2 * PI;
      setzen(S, F);
      // Am Stück im Kreis: Das Tuch rollt sich ein.
      if (F.om * S.kreis < 0 || wurzel(F.om * F.om) < 4.5) S.kreis *= 0.9;
      S.kreis += F.om * DT;
      const voll = wurzel(S.kreis * S.kreis) / K.ROLL;
      const z = voll >= 1 ? 1 : 0;
      if (z && F.roll < 0.05) melde(S, "rollt");
      F.roll = klemm(F.roll + (z ? 1 / 0.22 : -1 / 0.4) * DT, 0, 1);
    }

    // Frei in der Luft.
    function fliegen(F, wind) {
      const c = cosinus(F.w), si = sinus(F.w), rl = 1 - (1 - K.RD) * F.roll, m = F.gross;
      const ux = F.vx - wind, uy = F.vy, u = wurzel(ux * ux + uy * uy);
      const sinkt = klemm(0.5 - F.vy / 5, 0, 1);
      const d = lerp(K.D0, K.D1 * (m > 1 ? 0.8 : 1), sinkt) * rl;
      F.vx += (-ux * K.WIND * rl - F.vx * 0.05) * DT;
      F.vy += (-K.G - F.vy * u * d - F.vy * K.DL * rl) * DT;
      // Das Tuch zieht nach hinten – eingerollt fliegt sie wie ein Speer, die
      // Spitze voraus.
      const frei = F.auf ? 0.08 : 1, f = K.WF * u * (F.roll > 0.5 ? -2.4 : (0.35 + sinkt) * frei);   // eben entfaltet wirbelt sie fast ungebremst
      F.om += (f * (c * -uy - si * -ux) - F.om * K.WD * frei - F.om * wurzel(F.om * F.om) * K.WQ * frei - (F.roll > 0.5 ? F.om * 5 : 0)) * DT;
      F.om = klemm(F.om, -K.WMAX, K.WMAX);
      F.w += F.om * DT;
      if (F.w > PI * 1.5) F.w -= 2 * PI; else if (F.w < -PI / 2) F.w += 2 * PI;
      F.x += F.vx * DT; F.y += F.vy * DT;
    }
    // Griffende und Spitze.
    const endeX = (F) => F.x - cosinus(F.w) * K.S * F.gross, endeY = (F) => F.y - sinus(F.w) * K.S * F.gross;
    const spitzeX = (F) => F.x + cosinus(F.w) * (K.L - K.S) * F.gross, spitzeY = (F) => F.y + sinus(F.w) * (K.L - K.S) * F.gross;
    // Wie nah ist die Hand dem Griff, wie nah dem Tuch? NAH.s: wo am Stock.
    const NAH = { griff: 9, tuch: 9, s: 0, knauf: 9 };
    function nahe(F, x, y) {
      const c = cosinus(F.w), si = sinus(F.w), ex = endeX(F), ey = endeY(F);
      const s = (x - ex) * c + (y - ey) * si, q = (y - ey) * c - (x - ex) * si;
      const g = klemm(s, 0, K.GRIFF), t = klemm(s, K.GRIFF + 0.05, K.L * F.gross);
      NAH.s = g;
      NAH.griff = wurzel((s - g) * (s - g) + q * q);
      NAH.tuch = wurzel((s - t) * (s - t) + q * q);
      NAH.knauf = wurzel(s * s + q * q);
      return NAH;
    }

    // Mit welchem Schwung die Fahne flöge, liesse man sie jetzt los.
    const AB = { vx: 0, vy: 0, om: 0 };
    function abwurf(S, F) {
      const c = cosinus(F.w), v = (K.S * F.gross - F.s) * F.om, b = wurzel(F.om * F.om);
      // Die Hand zählt mit dem besten der letzten Schritte: Wer beim Loslassen
      // schon bremst, verliert nichts.
      let hub = S.hvy;
      for (let i = 0; i < K.SPUR; i += 1) if (S.spur[i] > hub) hub = S.spur[i];
      AB.vy = hub + v * c * (v * c > 0 ? K.HEB : K.SENK);
      AB.vx = F.vx * K.QUER;
      AB.om = F.om;
      // Das Handgelenk schnalzt: Jeder Wurf bekommt einen Drall mit.
      if (AB.vy > 0 && hub > 0) AB.om += (b > 1 ? (F.om > 0 ? 1 : -1) : F.w > PI / 2 ? 1 : -1) * K.SCHNALZ * hub * klemm(1.5 - b / 10, 0, 1);
      if (F.roll > 0.5) { AB.vx *= K.RV; if (AB.vy > 0) AB.vy *= K.RV; }
      // Über gut 14 m/s hinaus bringt mehr Schwung immer weniger.
      const deckel = F.roll > 0.5 ? 21 : 14;
      if (AB.vy > deckel) AB.vy = deckel + (AB.vy - deckel) * 0.35;
      return AB;
    }

    function loslassen(S) {
      const gast = S.haelt === "gast", F = gast ? S.Q : S.F, A = gast ? null : abwurf(S, F);
      // Ohne Schwung nach oben fliegt nichts: Er behält sie in der Hand. Auch
      // wer eben erst tippend zugriff, hält sie.
      if (!gast && (A.vy < K.WURF0 || S.griffT < 0.1)) return;
      S.haelt = "";
      S.faust = true;
      if (gast) {
        // Die fremde Fahne geht von selbst zurück an den Rand.
        const t = 0.9;
        F.zurueck = t; F.vx = (S.W.zuwurf * K.ZX - F.x) / t; F.vy = (2 - F.y) / t + 0.5 * K.G * t; F.om = -S.W.zuwurf * 7;
        melde(S, "zurueck", { x: F.x, y: F.y });
        return;
      }
      F.vx = A.vx; F.vy = A.vy; F.om = A.om;
      if (F.roll > 0.5) { F.dreh = F.om > 0 ? 1 : -1; F.roll = 1; } else F.roll = 0;
      const W = S.W;
      S.flug = { t: 0, dreh: 0, halbe: 0, max: F.y, ueber: false, zuHoch: false, tief: false, sinkt: false, H: W.h, oben: W.oben, speer: F.roll > 0, v: F.vy, x0: F.x };
      S.tonAn = false;
      S.wuerfe += 1;
      for (const d of S.dohlen) d.t = 0;
      if (W.zuwurf) { S.Q = { ...neueFahne(), art: "gast", x: W.zuwurf * K.ZX, y: 2.2, w: PI / 2, warte: K.ZT0 }; }
      melde(S, "wurf", { v: F.vy, om: F.om, speer: F.roll > 0, x: F.x, y: F.y });
    }

    // Die Hand schliesst sich um den Stock. d: wie weit er weg war.
    function fangen(S, F, n) {
      const knauf = n.knauf < K.ENDE_R, s = n.s;
      const gast = F.art === "gast";
      F.s = s;
      // Der Schwung geht mit: Der Stock dreht jetzt um die Hand.
      const c = cosinus(F.w), si = sinus(F.w), r = K.S * F.gross - s, m = F.gross, kk = K.KK * m * m;
      F.om = klemm((kk * F.om + r * (c * F.vy - si * F.vx)) / (kk + r * r) * 0.9, -K.WMAX, K.WMAX);
      const vor = { x: F.x, y: F.y };
      setzen(S, F);
      S.haelt = gast ? "gast" : "eigen";
      S.offen = 0; S.kreis = 0; F.roll = 0; F.auf = false; S.griffT = 0;
      melde(S, "fang", { x: S.hx, y: S.hy, dx: vor.x - F.x, dy: vor.y - F.y, knauf, gast });
      if (gast) {
        S.punkte += K.ZUWURF; S.gaeste += 1; F.gefangen = true;
        melde(S, "punkte", { wert: K.ZUWURF, x: S.hx, y: S.hy, was: "gast" });
        return;
      }
      const U = S.flug;
      S.flug = null;
      if (!U.sinkt && U.t < 0.3 && !U.ueber) { S.tonAn = true; return; }   // gleich wieder gegriffen: kein Wurf
      S.ton = 0; S.tonAn = true;
      if (U.ueber && !U.zuHoch) {
        const plus = 1 + U.halbe + (knauf ? K.BONUS : 0);
        S.punkte += plus; S.drehungen += U.halbe; if (knauf) S.knauf += 1;
        if (U.halbe > S.meiste) S.meiste = U.halbe;
        if (U.max > S.hoechste) S.hoechste = U.max;
        melde(S, "punkte", { wert: 1 + U.halbe, x: S.hx, y: S.hy, was: "drehung" });
        if (knauf) melde(S, "punkte", { wert: K.BONUS, x: S.hx, y: S.hy, was: "knauf" });
        S.n += 1;
        weiter(S);
      } else if (!U.gelb && !U.ueber) { U.gelb = true; verwarnen(S, "tief"); }
    }
    // Der nächste Wurf: neues Band, vielleicht ein neuer Akt.
    function weiter(S) {
      S.WV = { wind: S.W.wind };
      const vor = S.W;
      S.W = wurf(S.welt, S.n);
      S.seit = S.tick;
      S.Q = null;
      S.F.gross = S.W.gross ? 1.22 : 1;
      dohlenSetzen(S);
      if (S.W.akt !== vor.akt) S.gelb = 0;
      melde(S, "weiter", { akt: S.W.akt !== vor.akt });
    }
    function verwarnen(S, warum) {
      S.gelb += 1;
      melde(S, "gelb", { warum, viele: S.gelb, y: warum === "hoch" ? S.W.oben : S.W.h });
      if (S.gelb >= 2) ende(S, warum);
    }
    function ende(S, grund) {
      if (S.aus) return;
      S.aus = true; S.grund = grund;
      melde(S, "aus", { grund });
    }

    // Ein Schritt. ein: { x, y (cm), an } – der Finger auf dem Platz.
    function schritt(S, ein) {
      if (S.aus) return;
      S.ereignis.length = 0;
      const probe = S.tick % K.EIN === 0;
      // Aufsetzen und Ort zählen am Anfang einer Probe, Loslassen sofort.
      if (probe) { S.vx = S.nx; S.vy = S.ny; S.nx = klemm(ein.x / 100, -K.HX, K.HX); S.ny = klemm(ein.y / 100, K.HY0, K.HY1); }
      const vorAn = S.an;
      if (!S.begonnen) { if (ein.an && probe) S.begonnen = true; } else if (ein.an ? probe : true) S.an = ein.an;
      if (S.an && !vorAn) { S.vx = S.nx; S.vy = S.ny; }
      // Zwischen zwei Proben geht der Weg gerade weiter – sonst ruckte die Hand.
      const teil = (S.tick % K.EIN + 1) / K.EIN;
      S.zx = S.vx + (S.nx - S.vx) * teil; S.zy = S.vy + (S.ny - S.vy) * teil;
      if (S.an && !vorAn && !S.haelt) {
        // Aufgesetzt: Die Hand ist sofort dort und greift zu.
        S.hx = S.zx; S.hy = S.zy; S.hvx = 0; S.hvy = 0;
        S.faust = false; S.offen = lerp(K.OFFEN0, K.OFFEN, klemm(S.n / 12, 0, 1));
        melde(S, "greift", { x: S.hx, y: S.hy });
      }
      const vx = S.hvx, vy = S.hvy;
      handSchritt(S);
      const ax = (S.hvx - vx) / DT, ay = (S.hvy - vy) / DT, wind = windBei(S);
      if (S.haelt && !S.an && (vorAn || S.haelt === "gast")) loslassen(S);
      // Die eigene Fahne.
      const F = S.F;
      if (S.haelt === "eigen") {
        halten(S, F, ax, ay, wind);
        S.griffT += DT;
        if (S.tonAn || S.begonnen || S.ms > 4000) {
          S.tonAn = true;
          S.ton += DT;
          if (S.ton >= S.W.ton) { S.ton = 0; verwarnen(S, "ton"); if (S.aus) return; }
        }
      } else {
        const U = S.flug, vor = F.w;
        fliegen(F, wind);
        U.t += DT;
        let dw = F.w - vor;
        if (dw > PI) dw -= 2 * PI; else if (dw < -PI) dw += 2 * PI;
        U.dreh += dw;
        const h = Math.floor(wurzel(U.dreh * U.dreh) / PI + 1e-9);
        if (h > U.halbe) { U.halbe = h; melde(S, "halbe", { viele: h, x: F.x, y: F.y }); }
        if (F.y > U.max) U.max = F.y;
        if (!U.ueber && F.y > U.H) { U.ueber = true; melde(S, "ueber", { x: F.x, y: U.H }); }
        if (U.oben && !U.zuHoch && F.y > U.oben) { U.zuHoch = true; U.gelb = true; verwarnen(S, "hoch"); if (S.aus) return; }
        if (!U.sinkt && F.vy <= 0) {
          U.sinkt = true;
          melde(S, "scheitel", { y: F.y, x: F.x });
          if (!U.ueber) { U.gelb = true; verwarnen(S, "tief"); if (S.aus) return; }
          if (F.roll > 0) { F.auf = true; F.om = F.dreh * 20; melde(S, "entfaltet", { x: F.x, y: F.y }); }
        }
        if (F.roll > 0 && U.sinkt) F.roll = Math.max(0, F.roll - DT / 0.25);
        // Dohlen schiessen durchs Tuch.
        for (const d of S.dohlen) {
          if (d.t < 0) continue;
          if (!d.traf && trifftDohle(F, d.x, d.y)) {
            d.traf = true;
            zerzaust(F, d.dir);
            melde(S, "dohle", { x: d.x, y: d.y, dir: d.dir });
          }
        }
        if (U.t > 0.2 && F.vy < 0 && (endeY(F) <= 0.03 || spitzeY(F) <= 0.03)) {
          melde(S, "boden", { x: F.x, y: 0 });
          if (S.wuerfe > 1 || S.n) { ende(S, U.gelb && !U.ueber ? "tief-boden" : "boden"); return; }
          // Der allererste Wurf darf danebengehen: Er hebt sie auf – mit einer
          // Verwarnung, wenn er nicht schon eine hat.
          const x = F.x, y = F.y;
          S.flug = null; S.haelt = "eigen"; S.ton = 0; S.tonAn = true; S.offen = 0; S.kreis = 0; S.griffT = 0;
          Object.assign(F, { s: K.HALT, roll: 0, auf: false, om: 0, w: PI / 2 + K.LEHN });
          setzen(S, F);
          melde(S, "aufgehoben", { dx: x - F.x, dy: y - F.y });
          if (!U.gelb) verwarnen(S, "boden");
        }
      }
      for (const d of S.dohlen) {
        if (d.t < 0) continue;
        d.t += DT;
        dohleBei(d, S.W.h, d.t);
        d.x = DO.x; d.y = DO.y;
        if (d.x * d.dir > 9) d.da = false;
      }
      // Die Fahne vom Nachbarn.
      const Q = S.Q;
      if (Q && S.haelt === "gast") {
        S.kreis = 0; halten(S, Q, ax, ay, wind); S.kreis = 0; Q.roll = 0;
      } else if (Q && Q.da) {
        if (Q.warte > 0) {
          Q.warte -= DT;
          if (Q.warte <= 0) {
            // Im Bogen, so dass der Griff nach ZT Sekunden vor der Mitte ist.
            const t = K.ZT, zielX = -S.W.zuwurf * 0.3, zielY = 2.9;
            Q.vx = (zielX - Q.x) / t; Q.vy = (zielY - Q.y) / t + 0.5 * K.G * t; Q.om = 0;
            melde(S, "zuwurf", { x: Q.x, y: Q.y });
          }
        } else {
          Q.vy -= K.G * DT; Q.x += Q.vx * DT; Q.y += Q.vy * DT;
          if (Q.zurueck !== undefined) { Q.w += Q.om * DT; Q.zurueck -= DT; if (Q.zurueck <= 0) { Q.da = false; melde(S, "daheim", { x: Q.x, y: Q.y }); } }
          else if (endeY(Q) <= 0.03) { Q.da = false; melde(S, "gastboden", { x: Q.x }); }
        }
      }
      // Zugreifen.
      if (S.zu > 0) S.zu -= DT;
      if (S.an && !S.haelt && !S.faust && S.offen > 0 && S.zu <= 0) {
        const r = S.W.r;
        let n = S.flug && S.flug.t > 0.12 ? nahe(F, S.hx, S.hy) : null;
        if (n && n.griff < r) fangen(S, F, n);
        else {
          const amTuch = n && n.tuch < K.RT && F.roll < 0.5;
          if (Q && Q.da && !(Q.warte > 0) && Q.zurueck === undefined && (n = nahe(Q, S.hx, S.hy)).griff < r + 0.12) fangen(S, Q, n);
          else if (amTuch) { S.offen = 0; S.zu = K.ZU; S.faust = true; melde(S, "tuch", { x: S.hx, y: S.hy }); }
        }
        if (!S.haelt && S.offen > 0) { S.offen -= DT; if (S.offen <= 0) { S.faust = true; melde(S, "leer", { x: S.hx, y: S.hy }); } }
      }
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
    }
    // Die Aufzeichnung: 1, 2, 4 = der Finger liegt im ersten, zweiten, dritten Schritt auf.
    return { K, DT, PI, sinus, cosinus, wurzel, klemm, lerp, kurve, wuerfel, neueWelt, wurf, neuerLauf, schritt, windBei, boeeBei, seitSek, fliegen, dohleBei, trifftDohle, zerzaust, neueFahne, abwurf, endeX, endeY, spitzeX, spitzeY, nahe, hoehe, ton, spalt, radius, ende, PLAN, SPAETER };
  }
  // Der Pilot: schwingt, wirft und fängt wie ein Mensch – er sieht die Fahne
  // P.sicht Sekunden zu spät, rechnet im Kopf voraus und streut (P.zeit in
  // Sekunden, P.ort in Metern). Für die Vorführung, die Prüfungen und das
  // Abstimmen; ohne Streuung spielt er fehlerfrei.
  function pilotBauen(kern) {
    const { K, DT, PI, sinus, cosinus, klemm, lerp } = kern;
    const N = 48;
    function pilotNeu(o = {}) {
      const r = kern.wuerfel((o.saat ?? 1) * 7919);
      return {
        sicht: o.sicht ?? 0, zeit: o.zeit ?? 0, ort: o.ort ?? 0, blick: o.blick ?? 0,   // blick: wie falsch er Tempo und Drall schätzt (Anteil)
        art: o.art ?? "kreis", takt: o.takt ?? 2.1, runden: o.runden ?? 1.2, pause: o.pause ?? 0.35, mut: o.mut ?? 1.0, knauf: o.knauf ?? 0, speer: o.speer ?? 0,
        liest: o.liest ?? 0, kraft: o.kraft ?? 0, gast: o.gast ?? 1, r,
        bild: Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0, w: 0, om: 0, roll: 0, gross: 1, da: false })),
        haelt: null, seit: 0, x: 0, y: 1.6, x0: 0, los: 0, greif: null, an: true, mx: 0, my: 0, gesehen: new Set(), gestellt: "",
      };
    }
    const gauss = (P) => { let s = 0; for (let i = 0; i < 6; i += 1) s += P.r(); return (s - 3) * 1.414; };
    const H = { x: 0, y: 190, an: true };
    const V = kern.neueFahne();
    // Wohin ginge es, wenn er jetzt losliesse: Scheitel und Ort im Scheitel.
    const FLUG = { hoch: 0, x: 0, xe: 0, dauer: 0, dohle: false };
    function voraus(S, A, F) {
      const t0 = kern.seitSek(S);
      V.x = F.x; V.y = F.y; V.vx = A.vx; V.vy = A.vy; V.w = F.w; V.om = A.om; V.roll = F.roll > 0.5 ? 1 : 0; V.gross = F.gross;
      let t = 0, hoch = V.y, sinkt = false;
      FLUG.dohle = false;
      while (t < 6 && !(sinkt && V.y < 2.6)) {
        kern.fliegen(V, S.W.wind + kern.boeeBei(S.W, t0 + t)); t += DT;
        for (const d of S.dohlen) { if (d.vt === t0) continue; const o = kern.dohleBei(d, S.W.h, t); if (kern.trifftDohle(V, o.x, o.y)) { kern.zerzaust(V, d.dir); d.vt = t0; FLUG.dohle = true; } }
        if (V.y > hoch) { hoch = V.y; FLUG.x = V.x; }
        if (!sinkt && V.vy <= 0) { sinkt = true; V.roll = 0; }
      }
      for (const d of S.dohlen) d.vt = -1;
      FLUG.hoch = hoch; FLUG.xe = V.x; FLUG.dauer = t;
      return FLUG;
    }

    function hand(S, P) {
      const t = S.tick * DT, B = P.bild[S.tick % N], F = S.F;
      B.x = F.x; B.y = F.y; B.vx = F.vx; B.vy = F.vy; B.w = F.w; B.om = F.om; B.roll = F.roll; B.gross = F.gross;
      if (P.haelt !== S.haelt) {
        P.haelt = S.haelt; P.seit = t; P.greif = null; P.los = 0; P.plan = null;
        P.x0 = S.hx; P.y0 = S.hy; P.x = S.hx; P.y = S.hy;
      }
      if (S.haelt === "gast") {
        // Nur kurz halten und zurückgeben.
        P.an = t - P.seit < 0.16 + P.sicht * 0.4;
      } else if (S.haelt) schwingen(S, P, t);
      else fangen(S, P, t);
      H.x = Math.round(P.x * 100); H.y = Math.round(P.y * 100); H.an = P.an;
      return H;
    }

    function schwingen(S, P, t) {
      const F = S.F, W = S.W, u = t - P.seit;
      if (!P.plan) {
        // Neues beim ersten Mal: erst schauen.
        let schau = 0;
        for (const a of W.art.split(" ")) if (a && !P.gesehen.has(a)) { P.gesehen.add(a); schau = P.liest; }
        const speer = !W.oben && P.r() < P.speer;
        const eng = W.ton - 0.9;
        P.plan = {
          pause: Math.min(P.pause * lerp(0.7, 1.4, P.r()) + schau, eng * 0.45), art: W.oben ? "ruck" : P.art, dir: F.om > 1 ? 1 : F.om < -1 ? -1 : P.r() < 0.5 ? -1 : 1,
          runden: speer ? 2.5 : P.runden * lerp(0.85, 1.15, P.r()), takt: P.takt * lerp(0.92, 1.08, P.r()), kraft: 1 + gauss(P) * P.kraft, speer, verz: 0, a: 0, mitte: 0,
          gefuehl: 1 + gauss(P) * P.kraft * 1.5,
        };
      }
      const L = P.plan;
      P.an = true;
      const mx = klemm(P.x0 * 0.6 - (W.wind + 0) * 0.25, -1.6, 1.6);
      if (P.los) { P.an = t < P.los; }
      if (u < L.pause && !(L.a > 0)) {
        P.x = lerp(P.x0, mx, klemm(u / L.pause, 0, 1)); P.y = lerp(P.y0, 1.7, klemm(u / L.pause, 0, 1));
        L.mitte = P.x; return;
      }
      if (L.art === "ruck") {
        // Tief holen, dann hinauf: je höher das Band, desto rascher.
        const v = t - P.seit - L.pause, auf = 0.28;
        // Aus Erfahrung: So rasch muss die Hand hinauf, damit es so hoch geht.
        const soll = W.oben ? (W.h + W.oben) / 2 : W.h + P.mut, T = klemm(1.85 / (soll - 2) / L.kraft, 0.15, 0.6) * (P.art === "ruck" ? 1 : P.zeit > 0 ? 0.85 : 0.68);
        if (v < auf) { P.y = lerp(1.7, 1.25, v / auf); return; }
        const q = klemm((v - auf) / T, 0, 1), m = q * q * q * (10 - 15 * q + 6 * q * q);
        if (L.schief === undefined) L.schief = gauss(P) * P.ort * 0.8;
        P.y = 1.25 + 1.75 * m; P.x = L.mitte + L.schief * m;
        if (P.art === "ruck" && P.zeit > 0) { if (!P.los && q > 0.45) P.los = t + T * 0.25 + Math.abs(gauss(P)) * P.zeit; }
        else if (!P.los && q > 0.2) {
          // Er spürt, wie hoch es ginge – ungefähr.
          const h = voraus(S, kern.abwurf(S, F), F).hoch;
          if (h * L.gefuehl > (W.oben ? soll - 0.3 : W.h + 0.6) || q >= 0.8) { if (P.zeit > 0) P.los = t + Math.abs(gauss(P)) * P.zeit; else { P.an = false; P.los = t; } }
        }
        return;
      }
      // Im Kreis rühren, rascher und rascher, und loslassen, wenn die Spitze
      // steigt und die Höhe stimmt.
      const w = 2 * PI * L.takt * klemm(0.5 + (u - L.pause) * 1.3, 0.5, 1) * Math.sqrt(klemm(W.h / 7, 0.72, 1.12)) * L.kraft;
      L.a += w * DT;
      const r = 0.4;
      P.x = L.mitte + L.dir * r * sinus(L.a); P.y = 1.55 + r * (1 - cosinus(L.a));
      if (!P.los && L.a > L.runden * 2 * PI) {
        // Er kündigt sich das Loslassen selbst an: Vorlauf, dann Streuung.
        const vor = 0.1, wv = F.w + F.om * (P.zeit > 0 ? vor : 0), c = cosinus(wv);
        const recht = F.om * c > 0 && c * c > 0.64;
        if (recht) {
          const A = kern.abwurf(S, F), soll = W.h + 0.55, bis = W.oben ? W.oben - 0.35 : 99;
          if (P.zeit > 0) { if (sinus(wv) > -0.12 && sinus(wv) < 0.35) P.los = t + vor + gauss(P) * P.zeit; }
          else {
            const V2 = voraus(S, A, F);
            const drin = V2.hoch > soll && V2.hoch < bis && Math.abs(V2.xe) < 2.6 && (!V2.dohle || S.ton > W.ton - 0.9);
            if (drin) { P.an = false; P.los = t; } else if (V2.hoch < soll) L.kraft = Math.min(1.6, L.kraft + 0.02); else if (V2.hoch > bis) L.kraft = Math.max(0.5, L.kraft - 0.02);
          }
        }
      }
      // Passt es nie, dann doch.
      if (!P.los && S.ton > W.ton - 0.25) P.los = t;
    }

    // Er schaut (verspätet), rechnet voraus, setzt dort auf, wo der Griff
    // sein wird – und noch einmal, wenn er danebengriff.
    function fangen(S, P, t) {
      const G = P.greif;
      if (G) {
        if (t >= G.t) { P.an = true; P.x = G.x; P.y = G.y; if (t > G.t + K.OFFEN + 0.12 + P.sicht) { P.greif = null; P.an = false; P.wieder = t + P.sicht; } }
        else P.an = false;
        return;
      }
      P.an = false;
      const U = S.flug;
      const Q = S.Q;
      if (Q && Q.da && !(Q.warte > 0) && Q.zurueck === undefined && Q.vy < 0 && P.gast > 0 && !Q.gesehen) {
        Q.gesehen = true;
        if (P.r() < P.gast) {
          // Der Zuwurf kommt immer gleich: Griff gegen 1,9 m.
          let x = Q.x, y = Q.y, vy = Q.vy, n = 0;
          while (y - K.S > 1.6 && n < 90) { vy -= K.G * DT; y += vy * DT; x += Q.vx * DT; n += 1; }
          P.greif = { t: Math.max(t + 0.02, t + n * DT - 0.05 + gauss(P) * P.zeit), x: x + gauss(P) * P.ort * S.W.fern, y: 2 + gauss(P) * P.ort * S.W.fern };
          return;
        }
      }
      const n = Math.max(0, Math.round(P.sicht / DT));
      if (U.t < P.sicht + 0.2 || (S.tick & 1)) return;
      const B = P.bild[((S.tick - Math.min(n, N - 1)) % N + N) % N];
      if (B.vy > -0.5) return;
      if (P.fehlT !== S.flug) { P.fehlT = S.flug; P.f1 = 1 + gauss(P) * P.blick; P.f2 = 1 + gauss(P) * P.blick; P.f3 = gauss(P) * P.blick; }
      V.x = B.x; V.y = B.y; V.vx = B.vx * P.f1 + P.f3; V.vy = B.vy * P.f2; V.w = B.w; V.om = B.om * P.f1; V.roll = 0; V.gross = B.gross;
      const jetzt = kern.windBei(S);
      let best = null, wert = -9;
      for (let i = 0; i < 130; i += 1) {
        kern.fliegen(V, P.sicht ? jetzt : S.W.wind + kern.boeeBei(S.W, kern.seitSek(S) + i * DT));
        const tt = t - n * DT + i * DT;
        const ex = kern.endeX(V), ey = kern.endeY(V);
        if (Math.min(ey, kern.spitzeY(V)) < 0.05) break;
        if (tt < t + 0.02) continue;
        // Wo griffe er hin? In die Mitte des Griffs – oder genau an den Knauf.
        const s = P.knauf ? 0.02 : 0.4, x = ex + cosinus(V.w) * s, y = ey + sinus(V.w) * s;
        if (y > K.HY1 + S.W.r * 0.6 || y < K.HY0 + 0.05 || x > K.HX || x < -K.HX) continue;
        // Am liebsten auf Brusthöhe, und der Griff unten.
        const q = -Math.abs(y - 1.9) * 0.5 - (y > K.HY1 ? 1 : 0) - sinus(V.w) * 1.1 - Math.abs(V.om) * 0.02;
        if (q > wert) { wert = q; best = best || {}; best.t = tt; best.x = x; best.y = y; }
      }
      // Erst kurz vorher legt er sich fest.
      if (best && best.t < t + 0.16 + (P.zeit > 0 ? 0.06 : 0)) P.greif = { t: Math.max(t + 0.01, best.t - (P.knauf ? 0.012 : 0.07) + gauss(P) * P.zeit), x: best.x + gauss(P) * P.ort * S.W.fern, y: best.y + gauss(P) * P.ort * S.W.fern };
    }
    return { pilotNeu, hand, voraus };
  }
  // --- Kern: Ende ---
  const kern = kernBauen();
  const pilot = pilotBauen(kern);
  const { K, klemm: clamp, lerp } = kern;
  const TAU = Math.PI * 2;
  const TOP_COUNT = 5;
  const ENDE_MS = 1050;           // so lange sieht man den Schluss, bevor die Tafel kommt
  const NEULING = 3;              // so viele Runden lang gibt es Hinweise im Bild

  // Die Ansagen: Was neu kommt, steht kurz oben – einmal je Runde.
  const ANSAGEN = {
    wind: "Wind – Rauch und Wimpel zeigen ihn",
    boee: "Böen! Sie laufen übers Gras heran",
    fenster: "Zwei Bänder: genau dazwischen",
    gross: "Die grosse Fahne ist schwer",
    dohlen: "Dohlen fliegen auf, sobald du wirfst",
    zuwurf: "Zuwurf! Fang auch seine Fahne: +5",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.fahnenschwinger", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    demo: null,             // vor dem Start: ein Lauf, der sich selbst vorführt
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,
    zeit: 0,                // die Bildzeit (s) – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    halt: 0,                // so lange (s) steht das Bild nach einem Fang noch still
    probe: 0,               // welche Schritte dieser Probe der Finger auflag (Bits)
    ort: { a: 0, b: 190, c: 0 },
    ein: { x: 0, y: 190, an: false },   // was der Kern bekommt (cm)
    ziel: { x: 0, y: 1.9 },               // wo die Hand hin soll (m), ungerundet
    hochVoraus: 0,                        // so hoch wird der Wurf steigen
    vor: { x: 0, y: 0, w: 0, hx: 0, hy: 0, qx: 0, qy: 0, qw: 0 },   // vor dem letzten Schritt – das Bild liegt dazwischen
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
    stoss: 0,
    jubel: 0,               // wie sehr die Leute jubeln (0 … 1)
    ansage: null, angesagt: new Set(),
    drehZahl: { n: 0, t0: -9, fertig: false },   // die grosse Zahl am Himmel
  };

  let shell = null;
  let feld = null;
  let canvas = null, flach = null;    // die Leinwand mit WebGL und die einfache
  let gl = null, g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }
  const lauf = () => state.demo?.S || state.S;
  const laeuft = () => (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.demo || state.phase === "bereit") return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Die Seide rauscht und knattert nach dem Tempo des Tuchs, das Alphorn hält
  // seinen Ton (er steigt mit dem Band), der Wind weht.
  let klSeide = null, klHorn = null, klWind = null, hornLaut = 0;
  function kulisseAn() {
    kulisseAus();
    klSeide = klang()?.kulisse?.("fahnenschwinger.seide", { laut: 0 }) || null;
    klHorn = klang()?.kulisse?.("fahnenschwinger.alphorn", { laut: 0 }) || null;
    klWind = klang()?.kulisse?.("fahnenschwinger.wind", { laut: 0 }) || null;
    hornLaut = 0;
  }
  function kulisseAus() {
    klSeide?.stop(); klHorn?.stop(); klWind?.stop();
    klSeide = null; klHorn = null; klWind = null;
  }
  // Die Naturtöne des Alphorns, von Akt zu Akt und Wurf zu Wurf höher (0 … 1
  // ist für die Kulisse: die Stufe im Ton, dazu wie knapp der Atem wird).
  const stufeVon = (n) => (n % 5) + Math.floor(n / 5) % 3;
  function klangTakt() {
    if (!klSeide && !klHorn && !klWind) return;
    const S = state.S, an = laeuft();
    const v = clamp(tuchTempo / 16, 0, 1);
    klSeide?.laut?.(an ? 0.12 + 0.88 * v : 0);
    klSeide?.setze?.(v);
    // Der Bläser: Er setzt an, sobald die Fahne in der Hand ist, und gegen Ende
    // geht ihm der Atem aus.
    const blaest = an && S.haelt === "eigen" && S.tonAn;
    const rest = blaest ? 1 - S.ton / S.W.ton : 1;
    hornLaut += ((blaest ? (rest < 0.25 ? 0.62 + 0.38 * Math.sin(state.zeit * 26) : 0.8) : 0) - hornLaut) * 0.2;
    klHorn?.laut?.(hornLaut);
    klHorn?.setze?.(clamp((stufeVon(S.n) + 0.5) / 8, 0, 1));
    const w = Math.abs(windBild);
    klWind?.laut?.(an ? clamp(0.08 + w * 0.12 + boeeKommt * 0.5, 0, 0.9) : 0);
    klWind?.setze?.(clamp(0.2 + w * 0.09 + boeeKommt * 0.3, 0, 1));
  }

  // ---------------------------------------------------------------------------
  // Farben: das Licht der sechs Akte
  // ---------------------------------------------------------------------------
  const rgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  // hO, hU Himmel oben und unten · so Sonne · f ferne Kette, b Berg, s Schnee,
  // w Wald, m Wiese (je Licht und Schatten) · v vorn · ti Tinte (Figuren) · he
  // helle Schrift · ba Band · la Licht auf dem Tuch · du Licht durch das Tuch ·
  // gl wie stark die Sonne blendet · st Sterne · fa Fackeln · sn Schnee.
  const AKTE = [
    { name: "Morgen", hO: "#F6EFE3", hU: "#FBD9BF", so: "#FF6A45", fL: "#C9D6DF", fD: "#A9BCCB", bL: "#8FA9BF", bD: "#4C6A87", sL: "#FFFFFF", sD: "#B9CDDD", wL: "#40705F", wD: "#2C5349", mL: "#A5C685", mD: "#84AE6E", v: "#5C8C58", ti: "#1C2430", he: "#FFFFFF", ba: "#1C2430", la: "#FFF3E2", du: "#FFC9A0", gl: 0.55, st: 0, fa: 0, sn: 0, sx: -0.3, sy: 0.56, sr: 0.115 },
    { name: "Mittag", hO: "#1E7FD6", hU: "#A7DBF7", so: "#FFF6D0", fL: "#9FC6E3", fD: "#7DAFD5", bL: "#6E93B7", bD: "#2F5583", sL: "#FFFFFF", sD: "#BFD9F0", wL: "#1F7A57", wD: "#155E45", mL: "#86CF62", mD: "#5DB352", v: "#2E8A48", ti: "#0F1D33", he: "#FFFFFF", ba: "#E3001B", la: "#FFFFFF", du: "#FFF0C0", gl: 0.4, st: 0, fa: 0, sn: 0, sx: 0.34, sy: 0.86, sr: 0.075 },
    { name: "Föhn", hO: "#7FD0CB", hU: "#FBF0C4", so: "#FFFFFF", fL: "#6F86B8", fD: "#56699F", bL: "#3C4C8C", bD: "#232C62", sL: "#F4F1E4", sD: "#9AA6D0", wL: "#1E3A56", wD: "#152A42", mL: "#D6C152", mD: "#BFA63E", v: "#7E7A2C", ti: "#141A38", he: "#FFFFFF", ba: "#141A38", la: "#FFFBEA", du: "#FFE3A0", gl: 0.35, st: 0, fa: 0, sn: 0, sx: -0.36, sy: 0.78, sr: 0.08 },
    { name: "Abendglühen", hO: "#C63C5C", hU: "#FFC062", so: "#FFF3C2", fL: "#B65A7E", fD: "#96497A", bL: "#F07A62", bD: "#542A5E", sL: "#FFC9A0", sD: "#8C4A7C", wL: "#3E1F48", wD: "#2E1638", mL: "#6B3350", mD: "#552742", v: "#34162C", ti: "#210D22", he: "#FFF4DC", ba: "#FFF4DC", la: "#FFD9A6", du: "#FFD68A", gl: 1, st: 0, fa: 0, sn: 0, sx: 0.1, sy: 0.5, sr: 0.17 },
    { name: "Fackelnacht", hO: "#0A0F2E", hU: "#2A2F66", so: "#F3EFD8", fL: "#28336B", fD: "#212A5A", bL: "#34447F", bD: "#161D47", sL: "#AFC0EA", sD: "#4A5C9A", wL: "#10183A", wD: "#0B112B", mL: "#263A4A", mD: "#1B2B3B", v: "#0E1830", ti: "#090D22", he: "#FFF0C8", ba: "#FFD25A", la: "#FFC67A", du: "#FF9A3C", gl: 0.35, st: 1, fa: 1, sn: 0, sx: 0.36, sy: 0.84, sr: 0.055 },
    { name: "Schnee", hO: "#BFD3EA", hU: "#F7E6EA", so: "#FFFFFF", fL: "#D3DFEE", fD: "#B4C6DF", bL: "#93A9CC", bD: "#566C9C", sL: "#FFFFFF", sD: "#CAD8EC", wL: "#476488", wD: "#33496B", mL: "#FFFFFF", mD: "#E1EAF5", v: "#C3D2E6", ti: "#1A2340", he: "#FFFFFF", ba: "#1A2340", la: "#FFFFFF", du: "#FFE0EA", gl: 0.45, st: 0, fa: 0, sn: 1, sx: -0.3, sy: 0.66, sr: 0.09 },
  ].map((a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === "string" && v[0] === "#" ? rgb(v) : v])));
  const FARBEN = Object.keys(AKTE[0]).filter((k) => Array.isArray(AKTE[0][k])), ZAHLEN = Object.keys(AKTE[0]).filter((k) => typeof AKTE[0][k] === "number");
  const aktNr = (akt) => (akt < 6 ? akt : 1 + (akt - 1) % 5);
  // P: das Licht, das gerade gilt; beim Aktwechsel geht es weich hinüber.
  const P = {};
  FARBEN.forEach((k) => { P[k] = [...AKTE[0][k]]; }); ZAHLEN.forEach((k) => { P[k] = AKTE[0][k]; });
  const licht = { von: 0, nach: 0, k: 1 };
  function lichtTakt(dt, akt) {
    const nr = aktNr(akt);
    if (nr !== licht.nach) { licht.von = licht.k > 0.5 ? licht.nach : licht.von; licht.nach = nr; licht.k = 0; }
    if (licht.k >= 1) return;
    licht.k = Math.min(1, licht.k + dt / 1.5);
    lichtSetzen();
  }
  function lichtSetzen() {
    const a = AKTE[licht.von], b = AKTE[licht.nach], k = licht.k * licht.k * (3 - 2 * licht.k);
    for (const f of FARBEN) for (let i = 0; i < 3; i += 1) P[f][i] = a[f][i] + (b[f][i] - a[f][i]) * k;
    for (const f of ZAHLEN) P[f] = a[f] + (b[f] - a[f]) * k;
  }
  function lichtSofort(akt) { licht.von = licht.nach = aktNr(akt); licht.k = 1; lichtSetzen(); }

  // ---------------------------------------------------------------------------
  // Die Fläche und der Blick
  // ---------------------------------------------------------------------------
  const view = { cssW: 0, cssH: 0, dpr: 1, pw: 0, ph: 0, frei: 0, sicher: 0, hoch: false, guete: 1, langsam: 0, schnell: 0, fest: false };
  // Der Blick: s Bildpunkte je Meter, cx was in der Mitte steht, oy der Boden.
  const V = { s: 60, cx: 0, oy: 700, s0: 60, soll: 8.4 };
  const X = (x) => view.cssW / 2 + (x - V.cx) * V.s + wackelX;
  const Y = (y) => V.oy - y * V.s + wackelY;
  let wackelX = 0, wackelY = 0;
  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(probe);
    sicherPx = probe.offsetHeight || 0;
    probe.remove();
    return sicherPx;
  }
  const halbBreit = () => view.cssW / 2 / V.s;

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    let dpr = Math.min(shellApi.bildpunkte(cssW, cssH, 2.5), Math.sqrt(4.2e6 / (cssW * cssH)));
    dpr = Math.round(Math.max(1, dpr * (bild.ok ? view.guete : Math.min(view.guete, 0.8))) * 100) / 100;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0), sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    const erst = view.cssW !== cssW || view.cssH !== cssH;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher, pw: Math.round(cssW * dpr), ph: Math.round(cssH * dpr) });
    view.hoch = cssH > cssW * 1.1;
    const c = bild.ok ? canvas : flach;
    if (c.width !== view.pw || c.height !== view.ph) { c.width = view.pw; c.height = view.ph; }
    V.oy = cssH - sicher - (view.hoch ? Math.max(84, cssH * 0.15) : Math.max(44, cssH * 0.11));
    if (erst) { blickTakt(0, true); landschaftLegen(); }
  }

  // Der Blick geht zurück, je höher das Band steht und je höher sie fliegt –
  // schon beim Wurf, bevor sie oben ist.
  function blickTakt(dt, sofort = false) {
    const S = lauf(), platz = V.oy - view.frei - 14;
    const band = S ? (S.W.oben || S.W.h) : 4;
    let oben = Math.max(8.1, band + (S?.W.oben ? 1.1 : 1.9));
    if (S?.flug) oben = Math.max(oben, Math.min(24, state.hochVoraus + 1.8), S.F.y + 1.6);
    V.soll = oben;
    let s = platz / oben;
    if (!view.hoch) s = Math.min(s, view.cssW / 8.8);
    V.s0 = platz / 8.1;
    const f = S?.flug ? F(S) : null, breit = view.cssW / 2 / s;
    // Schmal: Der Blick geht mit der Fahne zur Seite.
    const rand = Math.max(0, breit - 1.0), x = f ? f.x : S ? S.hx * 0.8 : 0;
    const cx = clamp(x > rand ? x - rand : x < -rand ? x + rand : 0, -3.4, 3.4);
    if (sofort) { V.s = s; V.cx = cx; return; }
    V.s += (s - V.s) * Math.min(1, dt * (s < V.s ? 5 : 2.6));
    V.cx += (cx - V.cx) * Math.min(1, dt * 5);
  }
  const F = (S) => S.F;

  // ---------------------------------------------------------------------------
  // Zeichnen: flache Flächen
  // ---------------------------------------------------------------------------
  // Alles Flache landet als Dreiecke in einem Puffer (x, y in CSS-Pixeln, eine
  // Farbe je Ecke) und geht in wenigen Stücken hinaus (abschicken). Ohne WebGL
  // malen dieselben Funktionen in die 2D-Leinwand.
  const bild = { ok: false, prog: {}, feld: {}, tuchTex: [], worte: new Map(), vao: null, puffer: null };
  const MAXV = 42000;
  const roh = new ArrayBuffer(MAXV * 12), F32 = new Float32Array(roh), U32 = new Uint32Array(roh);
  let nV = 0;

  const VS_FLACH = `#version 300 es
    in vec2 aP; in vec4 aF; uniform vec2 uB; out vec4 vF;
    void main() { vF = aF; gl_Position = vec4(aP.x * uB.x - 1.0, 1.0 - aP.y * uB.y, 0.0, 1.0); }`;
  const FS_FLACH = `#version 300 es
    precision mediump float; in vec4 vF; out vec4 aus; void main() { aus = vF; }`;
  const VS_WORT = `#version 300 es
    in vec4 aP; uniform vec2 uB; out vec2 vU;
    void main() { vU = aP.zw; gl_Position = vec4(aP.x * uB.x - 1.0, 1.0 - aP.y * uB.y, 0.0, 1.0); }`;
  const FS_WORT = `#version 300 es
    precision mediump float; in vec2 vU; uniform sampler2D uT; uniform vec4 uF; out vec4 aus;
    void main() { aus = uF * texture(uT, vU).a; }`;
  // Die Seide. Licht von vorn (uLa) und Licht, das von hinten durchs Gewebe
  // scheint (uDu): Die Farbe wird dabei satter. Dazu ein Glanz quer zum Faden,
  // Schatten in den Falten (vK), der Saum, die Sonne hinter dem Tuch (uSo: Ort
  // und Halbmesser in Bildpunkten, uGl: wie hell sie durchscheint) und die
  // Fackeln von unten (uFa). uWe: So weit ist die neue Fahne schon eingefärbt.
  const VS_TUCH = `#version 300 es
    in vec3 aP; in vec3 aN; in vec3 aT; in vec3 aU; uniform vec4 uV; uniform vec2 uB;
    out vec3 vN; out vec3 vT; out vec2 vU; out float vK; out vec2 vP;
    void main() {
      vN = aN; vT = aT; vU = aU.xy; vK = aU.z;
      vec2 p = vec2(uV.x + aP.x * uV.z, uV.y - aP.y * uV.z);
      vP = p; gl_Position = vec4(p.x * uB.x - 1.0, 1.0 - p.y * uB.y, -aP.z * 0.15, 1.0);
    }`;
  const FS_TUCH = `#version 300 es
    precision highp float;
    in vec3 vN; in vec3 vT; in vec2 vU; in float vK; in vec2 vP;
    uniform sampler2D uA; uniform sampler2D uN; uniform vec3 uL; uniform vec3 uLa; uniform vec3 uDu; uniform vec3 uUm; uniform vec3 uSo; uniform vec4 uGl; uniform float uWe; uniform float uFa; uniform float uBlass; uniform vec2 uT;
    out vec4 aus;
    void main() {
      float welle = vU.y + 0.05 * sin(vU.x * 14.0);
      float neu = smoothstep(uWe, uWe - 0.03, welle);
      vec3 f = mix(texture(uA, vec2(vU.y, 1.0 - vU.x)).rgb, texture(uN, vec2(vU.y, 1.0 - vU.x)).rgb, neu);
      f *= f;
      // Feine Wellen laufen vom Stock zum Saum, rascher und flacher, je
      // schneller das Tuch fährt (uT: Zeit, Tempo).
      vec3 t = normalize(vT);
      float ph = vU.y * 17.0 + 2.2 * sin(vU.x * 4.2 + uT.x * 1.3) + 1.2 * sin(vU.x * 9.0 - vU.y * 5.0) - uT.x * 6.0;
      vec3 n = normalize(normalize(vN) + t * (0.46 - 0.2 * uT.y) * smoothstep(0.0, 0.5, vU.y) * (cos(ph) + 0.4 * cos(ph * 2.3 + vU.x * 7.0)));
      float d = dot(n, uL), vorn = max(d, 0.0), hinten = max(-d, 0.0);
      if (n.z < 0.0) { vorn = max(-d, 0.0); hinten = max(d, 0.0); }
      float gegen = 1.0 - abs(n.z);
      vec3 satt = f * f * 0.55 + f * 0.62;
      vec3 c = f * (uUm + uLa * (0.28 + 0.92 * vorn)) + satt * uDu * (0.3 + 1.05 * hinten);
      // Falten: Wo das Tuch sich krümmt und wegdreht, liegt mehr Seide übereinander.
      c *= mix(1.0, 0.52, clamp(vK, 0.0, 1.0)) * (1.0 - 0.34 * gegen * gegen);
      // Glanz quer zum Faden.
      vec3 h = normalize(uL + vec3(0.0, 0.0, 1.0));
      float q = dot(normalize(t - n * dot(t, n)), h), s = sqrt(max(0.0, 1.0 - q * q));
      c += (uLa * 0.5 + 0.2) * (0.3 * pow(s, 42.0) * vorn + (f * 0.3 + 0.012) * pow(s, 9.0) * vorn);
      // Die Sonne hinter der Seide.
      float r = length(vP - uSo.xy) / uSo.z;
      float schein = exp(-r * r * 0.55) + 0.55 * smoothstep(1.06, 0.94, r);
      c += (satt * 1.7 + 0.012) * uGl.rgb * schein * uGl.a;
      // Fackeln von unten.
      c += f * vec3(1.0, 0.45, 0.12) * uFa * (0.55 + 0.45 * max(0.0, -n.y));
      // Der Saum, das Gewebe, die Kante der neuen Farbe.
      vec2 e = min(vU, 1.0 - vU);
      c *= 1.0 - 0.3 * smoothstep(0.026, 0.02, min(e.x, 1.0 - vU.y));
      c += vec3(1.0) * smoothstep(0.045, 0.0, abs(welle - uWe)) * step(0.001, uWe) * step(uWe, 1.0) * 0.9;
      c = sqrt(c / (1.0 + 0.16 * c));
      aus = vec4(c, 1.0) * uBlass;
    }`;

  function programm(name, vs, fs, felder) {
    const baue = (art, quelle) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, quelle); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Fahnenschwinger, Programm «${name}»: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, baue(gl.VERTEX_SHADER, vs)); gl.attachShader(p, baue(gl.FRAGMENT_SHADER, fs));
    felder.forEach((f, i) => gl.bindAttribLocation(p, i, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Fahnenschwinger, Programm «${name}»: ${gl.getProgramInfoLog(p)}`);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  function grafikBauen() {
    bild.prog = { flach: programm("flach", VS_FLACH, FS_FLACH, ["aP", "aF"]), wort: programm("wort", VS_WORT, FS_WORT, ["aP"]), tuch: programm("tuch", VS_TUCH, FS_TUCH, ["aP", "aN", "aT", "aU"]) };
    // Der Puffer für das Flache.
    bild.vaoF = gl.createVertexArray(); gl.bindVertexArray(bild.vaoF);
    bild.pufF = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bild.pufF); gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 12, 8);
    // Worte: ein Rechteck.
    bild.vaoW = gl.createVertexArray(); gl.bindVertexArray(bild.vaoW);
    bild.pufW = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bild.pufW); gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    // Das Tuch.
    bild.vaoT = gl.createVertexArray(); gl.bindVertexArray(bild.vaoT);
    bild.pufT = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bild.pufT); gl.bufferData(gl.ARRAY_BUFFER, netzV.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i += 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); }
    bild.pufI = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bild.pufI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, netzI, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    bild.tuchTex = []; bild.worte.clear();
    bild.ok = true;
  }

  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "fah-canvas"; canvas.setAttribute("aria-hidden", "true");
    flach = document.createElement("canvas"); flach.className = "fah-canvas"; flach.setAttribute("aria-hidden", "true");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); bild.ok = false; }
    if (!bild.ok) g = flach.getContext("2d", { alpha: false });
    canvas.hidden = !bild.ok; flach.hidden = bild.ok;
    const umschalten = () => { g ||= flach.getContext("2d", { alpha: false }); canvas.hidden = !bild.ok; flach.hidden = bild.ok; view.cssW = 0; };
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; umschalten(); });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); umschalten(); } catch (fehler) { console.warn(fehler); } });
  }

  // Farbe und Deckung, fertig für den Puffer (vormultipliziert) oder als Text.
  function fa(c, a = 1) {
    if (!bild.ok) return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a < 0 ? 0 : a > 1 ? 1 : a})`;
    const k = (a < 0 ? 0 : a > 1 ? 1 : a) * 255;
    return ((k << 24) | ((c[2] * k) << 16) | ((c[1] * k) << 8) | (c[0] * k)) >>> 0;
  }
  const MI = [0, 0, 0];
  const mix = (a, b, k) => { MI[0] = a[0] + (b[0] - a[0]) * k; MI[1] = a[1] + (b[1] - a[1]) * k; MI[2] = a[2] + (b[2] - a[2]) * k; return MI; };
  const WEISS = [1, 1, 1], SCHWARZ = [0.03, 0.04, 0.07], ROT = rgb("#E3001B"), GOLD = rgb("#FFC72E");

  function eck(x, y, u) { const i = nV * 3; F32[i] = x; F32[i + 1] = y; U32[i + 2] = u; nV += 1; }
  function abschicken() {
    if (!nV) return;
    const p = bild.prog.flach;
    gl.useProgram(p.p); gl.bindVertexArray(bild.vaoF); gl.uniform2f(p.u.uB, 2 / view.cssW, 2 / view.cssH);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.pufF);
    gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, F32, 0, nV * 3);
    gl.drawArrays(gl.TRIANGLES, 0, nV);
    nV = 0;
  }
  const voll = (n) => { if (nV + n > MAXV) abschicken(); };

  // Eine gewölbte Fläche: [x, y, x, y …] in Bildpunkten.
  function flaeche(p, u) {
    if (!bild.ok) { g.fillStyle = u; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); return; }
    voll(p.length * 2);
    for (let i = 4; i < p.length; i += 2) { eck(p[0], p[1], u); eck(p[i - 2], p[i - 1], u); eck(p[i], p[i + 1], u); }
  }
  // Eine beliebige Fläche, vorher in Dreiecke zerlegt (zerlegen).
  function form(f, ox, oy, sx, sy, u) {
    const p = f.p;
    if (!bild.ok) { g.fillStyle = u; g.beginPath(); g.moveTo(ox + p[0] * sx, oy - p[1] * sy); for (let i = 2; i < p.length; i += 2) g.lineTo(ox + p[i] * sx, oy - p[i + 1] * sy); g.closePath(); g.fill(); return; }
    const d = f.i; voll(d.length);
    for (let k = 0; k < d.length; k += 1) eck(ox + p[d[k] * 2] * sx, oy - p[d[k] * 2 + 1] * sy, u);
  }
  function zerlegen(p) {
    const n = p.length / 2, v = [], d = [];
    let a = 0; for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
    for (let i = 0; i < n; i += 1) v.push(a > 0 ? i : n - 1 - i);
    const quer = (i, j, k) => (p[j * 2] - p[i * 2]) * (p[k * 2 + 1] - p[i * 2 + 1]) - (p[j * 2 + 1] - p[i * 2 + 1]) * (p[k * 2] - p[i * 2]);
    let schutz = 4000;
    while (v.length > 3 && schutz > 0) {
      let fand = false;
      for (let i = 0; i < v.length; i += 1) {
        schutz -= 1;
        const x = v[(i + v.length - 1) % v.length], y = v[i], z = v[(i + 1) % v.length];
        if (quer(x, y, z) <= 1e-12) continue;
        let frei = true;
        for (const w of v) if (w !== x && w !== y && w !== z && quer(x, y, w) >= 0 && quer(y, z, w) >= 0 && quer(z, x, w) >= 0) { frei = false; break; }
        if (!frei) continue;
        d.push(x, y, z); v.splice(i, 1); fand = true; break;
      }
      if (!fand) { d.push(v[0], v[1], v[2]); v.splice(1, 1); }
    }
    d.push(v[0], v[1], v[2]);
    return { p, i: d };
  }
  function verlauf(x0, y0, x1, y1, u0, u1) {
    if (!bild.ok) { const l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, u0); l.addColorStop(1, u1); g.fillStyle = l; g.fillRect(x0, y0, x1 - x0, y1 - y0); return; }
    voll(6); eck(x0, y0, u0); eck(x1, y0, u0); eck(x1, y1, u1); eck(x0, y0, u0); eck(x1, y1, u1); eck(x0, y1, u1);
  }
  function rund(x, y, rx, ry, u, w = 0) {
    if (!bild.ok) { g.fillStyle = u; g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), w, 0, TAU); g.fill(); return; }
    const n = Math.max(8, Math.min(56, Math.round(7 + Math.max(rx, ry) * 0.5)));
    voll(n * 3);
    const cw = Math.cos(w), sw = Math.sin(w); let ax = x + rx * cw, ay = y + rx * sw;
    for (let i = 1; i <= n; i += 1) { const a = i / n * TAU, c = Math.cos(a) * rx, s = Math.sin(a) * ry, bx = x + c * cw - s * sw, by = y + c * sw + s * cw; eck(x, y, u); eck(ax, ay, u); eck(bx, by, u); ax = bx; ay = by; }
  }
  // Ein weicher Schein.
  function glut(x, y, r, c, a) {
    if (a <= 0.004) return;
    if (!bild.ok) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, fa(c, a)); l.addColorStop(0.4, fa(c, a * 0.38)); l.addColorStop(1, fa(c, 0)); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); return; }
    const n = 36, S = [0, 0.18, 0.4, 0.68, 1], D = [1, 0.74, 0.38, 0.12, 0]; voll(n * 27);
    for (let k = 0; k < 4; k += 1) {
      const u0 = fa(c, a * D[k]), u1 = fa(c, a * D[k + 1]), r0 = r * S[k], r1 = r * S[k + 1];
      for (let i = 0; i < n; i += 1) {
        const c0 = COS36[i], s0 = SIN36[i], c1 = COS36[i + 1], s1 = SIN36[i + 1];
        eck(x + c0 * r1, y + s0 * r1, u1); eck(x + c1 * r1, y + s1 * r1, u1); eck(x + c0 * r0, y + s0 * r0, u0);
        if (k) { eck(x + c0 * r0, y + s0 * r0, u0); eck(x + c1 * r1, y + s1 * r1, u1); eck(x + c1 * r0, y + s1 * r0, u0); }
      }
    }
  }
  const COS36 = Array.from({ length: 37 }, (_, i) => Math.cos(i / 36 * TAU)), SIN36 = Array.from({ length: 37 }, (_, i) => Math.sin(i / 36 * TAU));
  // Ein Strich, vorn und hinten verschieden dick, mit runden Enden.
  function strich(x1, y1, x2, y2, b1, b2, u, kappe = true) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l / 2, ny = dx / l / 2;
    if (!bild.ok) { g.fillStyle = u; g.beginPath(); if (kappe) { const w = Math.atan2(dy, dx); g.arc(x1, y1, b1 / 2, w + Math.PI / 2, w - Math.PI / 2); g.arc(x2, y2, b2 / 2, w - Math.PI / 2, w + Math.PI / 2); } else { g.moveTo(x1 + nx * b1, y1 + ny * b1); g.lineTo(x2 + nx * b2, y2 + ny * b2); g.lineTo(x2 - nx * b2, y2 - ny * b2); g.lineTo(x1 - nx * b1, y1 - ny * b1); } g.closePath(); g.fill(); return; }
    voll(6);
    eck(x1 + nx * b1, y1 + ny * b1, u); eck(x2 + nx * b2, y2 + ny * b2, u); eck(x2 - nx * b2, y2 - ny * b2, u);
    eck(x1 + nx * b1, y1 + ny * b1, u); eck(x2 - nx * b2, y2 - ny * b2, u); eck(x1 - nx * b1, y1 - ny * b1, u);
    if (kappe) { halb(x1, y1, b1 / 2, -dx / l, -dy / l, u); halb(x2, y2, b2 / 2, dx / l, dy / l, u); }
  }
  function halb(x, y, r, dx, dy, u) {
    if (r < 0.7) return;
    const n = r < 3 ? 3 : r < 9 ? 6 : 10; voll(n * 3);
    let ax = x + dy * r, ay = y - dx * r;
    for (let i = 1; i <= n; i += 1) { const a = i / n * Math.PI, c = Math.cos(a), s = Math.sin(a), bx = x + (dy * c + dx * s) * r, by = y + (-dx * c + dy * s) * r; eck(x, y, u); eck(ax, ay, u); eck(bx, by, u); ax = bx; ay = by; }
  }
  function linie(p, b, u) { for (let i = 2; i < p.length; i += 2) strich(p[i - 2], p[i - 1], p[i], p[i + 1], b, b, u, b > 1.6); }
  function ring(x, y, r, b, u, w0 = 0, w1 = TAU) {
    if (!bild.ok) { g.strokeStyle = u; g.lineWidth = b; g.beginPath(); g.arc(x, y, r, w0, w1); g.stroke(); return; }
    const n = Math.max(6, Math.round((10 + r * 0.5) * Math.abs(w1 - w0) / TAU)); voll(n * 6);
    const a = r - b / 2, c = r + b / 2; let k0 = Math.cos(w0), s0 = Math.sin(w0);
    for (let i = 1; i <= n; i += 1) { const w = w0 + (w1 - w0) * i / n, k1 = Math.cos(w), s1 = Math.sin(w); eck(x + k0 * a, y + s0 * a, u); eck(x + k0 * c, y + s0 * c, u); eck(x + k1 * c, y + s1 * c, u); eck(x + k0 * a, y + s0 * a, u); eck(x + k1 * c, y + s1 * c, u); eck(x + k1 * a, y + s1 * a, u); k0 = k1; s0 = s1; }
  }

  // Schrift: jedes Wort einmal in ein eigenes Bild gemalt, dann nur noch
  // eingefärbt hingelegt. an: 0 links, 0.5 Mitte, 1 rechts; y ist die Mitte.
  const SCHRIFT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  const messBild = document.createElement("canvas").getContext("2d");
  function wort(text, x, y, gross, c, a, an = 0.5, drueck = 1) {
    if (a <= 0.01) return;
    if (!bild.ok) { g.save(); g.translate(x, y); g.scale(drueck, 1); g.font = `800 ${gross}px ${SCHRIFT}`; g.textAlign = an === 0 ? "left" : an === 1 ? "right" : "center"; g.textBaseline = "middle"; g.fillStyle = fa(c, a); g.fillText(text, 0, gross * 0.04); g.restore(); return; }
    const px = gross > 90 ? 224 : gross > 34 ? 96 : 48, s = `${px}|${text}`;
    let w = bild.worte.get(s);
    if (!w) {
      if (bild.worte.size > 60) { const [k, alt] = bild.worte.entries().next().value; gl.deleteTexture(alt.tex); bild.worte.delete(k); }
      messBild.font = `800 ${px}px ${SCHRIFT}`;
      const b = Math.ceil(messBild.measureText(text).width) + 8, h = Math.ceil(px * 1.24), q = document.createElement("canvas");
      q.width = b; q.height = h; const z = q.getContext("2d");
      z.font = messBild.font; z.textBaseline = "middle"; z.textAlign = "center"; z.fillStyle = "#fff"; z.fillText(text, b / 2, h / 2 + px * 0.04);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      w = { tex, b: b / px, h: h / px }; bild.worte.set(s, w);
    }
    abschicken();
    const b = w.b * gross * drueck, h = w.h * gross, x0 = x - b * an, y0 = y - h / 2, p = bild.prog.wort;
    WR.set([x0, y0, 0, 0, x0 + b, y0, 1, 0, x0, y0 + h, 0, 1, x0 + b, y0 + h, 1, 1]);
    gl.useProgram(p.p); gl.bindVertexArray(bild.vaoW); gl.bindBuffer(gl.ARRAY_BUFFER, bild.pufW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, WR);
    gl.uniform2f(p.u.uB, 2 / view.cssW, 2 / view.cssH); gl.uniform4f(p.u.uF, c[0] * a, c[1] * a, c[2] * a, a);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.uniform1i(p.u.uT, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const WR = new Float32Array(16);

  // ---------------------------------------------------------------------------
  // Die Landschaft
  // ---------------------------------------------------------------------------
  // Eigene Berge, gefaltet wie Papier: eine Lichtseite, eine Schattenseite,
  // dazwischen der Grat; oben der Schnee. Einmal gebaut (Einheit: die Höhe des
  // grossen Gipfels), dann nur noch eingefärbt.
  const LAND = { fern: [], berge: [], wald: null, wald2: null, hU: 0, leute: [], gras: [], tannen: [] };
  function gebirge() {
    const r = kern.wuerfel(4711), z = (a, b) => a + (b - a) * r();
    const spitz = (x, h, bl, br, o = {}) => {
      const n = o.n ?? 6, ks = [], li = [], re = [];
      let k = 0;
      for (let i = 0; i <= n; i += 1) {
        const t = i / n, y = h * (1 - t);
        k += i ? z(0.2, 1) * (i % 2 ? 1 : -0.72) * (o.zack ?? 0.12) * h * (0.4 + t) : 0;
        ks.push([x + k + (o.neig ?? 0.1) * t * h, y]);
        const j = i && i < n ? z(-0.028, 0.028) * h : 0;
        li.push([x - bl * Math.pow(t, o.fl ?? 0.92) + j, y + (i && i < n ? z(-0.02, 0.02) * h : 0)]);
        re.push([x + br * Math.pow(t, o.fr ?? 0.9) - j, y + (i && i < n ? z(-0.02, 0.02) * h : 0)]);
      }
      const p = (...l) => zerlegen(l.flat(2));
      const bei = (q, t) => { const a = t * n, i = Math.min(n - 1, Math.floor(a)), f = a - i; return [q[i][0] + (q[i + 1][0] - q[i][0]) * f, q[i][1] + (q[i + 1][1] - q[i][1]) * f]; };
      const B = { hell: p([...ks, ...[...li].reverse().slice(0, -1)]), dunkel: p([...ks, ...[...re].reverse().slice(0, -1)]), schneeH: null, schneeD: null, grate: [] };
      if (o.schnee) {
        // Der Schnee endet in Zungen.
        const rand = (q, t0, zungen) => { const l = [], a = bei(ks, t0), b = bei(q, t0 * z(0.8, 1.1)); for (let i = 0; i <= zungen * 2; i += 1) { const f = i / (zungen * 2); l.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - (i % 2 ? z(0.07, 0.17) * h : 0)]); } return l; };
        const bis = (q, t0) => q.filter((_, i) => i / n < t0);
        const l = rand(li, o.schnee, 3), d = rand(re, o.schnee * z(0.75, 1), 3);
        B.schneeH = p([...bis(ks, o.schnee), ...l, ...bis(li, o.schnee).reverse().slice(0, -1)]);
        B.schneeD = p([...bis(ks, o.schnee), ...d, ...bis(re, o.schnee).reverse().slice(0, -1)]);
      }
      // Rippen: schmale Keile vom Grat hinab, im Licht dunkel, im Schatten hell.
      for (let i = 0; i < (o.rippen ?? 0); i += 1) {
        const seite = i % 2 ? re : li, t0 = z(0.12, 0.62), t1 = Math.min(1, t0 + z(0.22, 0.42)), a = bei(ks, t0), b = bei(ks, Math.min(1, t0 + z(0.06, 0.12))), q = bei(seite, t1), m = bei(ks, t1), f = z(0.3, 0.75);
        B.grate.push({ hell: i % 2 === 1, f: zerlegen([a[0], a[1], b[0], b[1], m[0] + (q[0] - m[0]) * f, m[1] + (q[1] - m[1]) * f]) });
      }
      return B;
    };
    LAND.fern = [[-2.9, 0.3, 0.5, 0.45], [-2.2, 0.42, 0.55, 0.5], [-1.55, 0.36, 0.5, 0.4], [-0.95, 0.5, 0.55, 0.45], [-0.42, 0.4, 0.4, 0.4], [0.05, 0.36, 0.4, 0.5], [0.95, 0.44, 0.5, 0.5], [1.6, 0.52, 0.6, 0.5], [2.3, 0.4, 0.5, 0.5], [2.95, 0.46, 0.55, 0.4]].map(([x, h, a, b]) => spitz(x, h, a, b, { n: 5, zack: 0.1 }));
    LAND.berge = [
      spitz(-1.95, 0.6, 0.75, 0.62, { schnee: 0.5, rippen: 4 }), spitz(1.95, 0.66, 0.7, 0.8, { schnee: 0.55, rippen: 4 }),
      spitz(-0.62, 0.55, 0.62, 0.5, { schnee: 0.5, rippen: 3 }), spitz(1.12, 0.58, 0.5, 0.62, { schnee: 0.42, rippen: 4 }),
      spitz(0.22, 1, 0.72, 0.62, { schnee: 0.46, rippen: 7, n: 9, neig: 0.16, zack: 0.09, fl: 1.12, fr: 0.86 }),
    ];
    // Zwei Hügel mit Wald davor.
    const huegel = (f, a, b) => { const p = [a, -0.2]; for (let i = 0; i <= 60; i += 1) { const x = a + (b - a) * i / 60; p.push(x, f(x)); } p.push(b, -0.2); return zerlegen(p); };
    const h1 = (x) => 0.125 + 0.07 * Math.sin(x * 1.7 + 0.6) + 0.03 * Math.sin(x * 4.1), h2 = (x) => 0.055 + 0.05 * Math.sin(x * 1.25 + 2.4) + 0.012 * Math.sin(x * 5.3);
    LAND.wald = huegel(h1, -3.4, 3.4); LAND.wald2 = huegel(h2, -3.4, 3.4);
    for (let i = 0; i < 150; i += 1) { const x = -3.3 + 6.6 * (i + r() * 0.9) / 150; LAND.tannen.push({ x, y: h1(x) - 0.012, h: z(0.03, 0.075) * (0.55 + 0.45 * Math.sin(i * 0.7) ** 2), v: false }); }
    for (let i = 0; i < 46; i += 1) { const x = -3.3 + 6.6 * (i + r() * 0.9) / 46; if (Math.sin(x * 3) > -0.2) LAND.tannen.push({ x, y: h2(x) - 0.01, h: z(0.06, 0.12), v: true }); }
    for (let i = 0; i < 30; i += 1) LAND.leute.push({ x: 0.02 + i / 29 * 0.96 + z(-0.012, 0.012), f: Math.floor(r() * 5), h: z(0.85, 1.12), ph: r() * TAU });
    for (let i = 0; i < 150; i += 1) LAND.gras.push({ x: r(), y: r(), h: z(0.5, 1), ph: r() * TAU, w: z(-0.35, 0.35) });
  }
  gebirge();
  function landschaftLegen() { LAND.M = Math.min(view.cssH * 0.6, view.cssW * (view.hoch ? 1.12 : 0.62)); }
  // ---------------------------------------------------------------------------
  // Die Seide
  // ---------------------------------------------------------------------------
  // Ein Gitter aus NU × NW Punkten in drei Dimensionen (Verlet): NU entlang dem
  // Stock, NW vom Stock weg. Luft drückt quer aufs Tuch, Fäden halten die
  // Abstände, und kein Punkt entfernt sich weiter vom Stock, als das Tuch lang
  // ist. Fürs Bild wird das Gitter doppelt so fein gerechnet (netzV).
  const NU = 15, NW = 19, NP = NU * NW, FU = NU * 2 - 1, FW = NW * 2 - 1;
  const TUCH_U = K.L - K.GRIFF, TUCH_W = 2.5;
  const netzV = new Float32Array(FU * FW * 12);
  const netzI = new Uint16Array((FU - 1) * (FW - 1) * 6);
  { let k = 0; for (let j = 0; j < FW - 1; j += 1) for (let i = 0; i < FU - 1; i += 1) { const a = j * FU + i; netzI[k++] = a; netzI[k++] = a + 1; netzI[k++] = a + FU; netzI[k++] = a + 1; netzI[k++] = a + FU + 1; netzI[k++] = a + FU; } }
  let tuchTempo = 0;

  function tuchNeu() {
    return { p: new Float32Array(NP * 3), q: new Float32Array(NP * 3), n: new Float32Array(NP * 3), t: new Float32Array(NP * 3), k: new Float32Array(NP), pose: { x: 0, y: 0, w: 0, g: 1 }, da: false, motiv: 0, neu: 0, welle: 1.2, seite: 1 };
  }
  // Frisch aufgehängt: glatt neben dem Stock.
  function tuchLegen(T, pose, seite = 1) {
    const c = Math.cos(pose.w), s = Math.sin(pose.w);
    for (let j = 0; j < NW; j += 1) for (let i = 0; i < NU; i += 1) {
      const k = (j * NU + i) * 3, l = K.GRIFF + (K.L * pose.g - K.GRIFF) * i / (NU - 1), v = TUCH_W * pose.g * j / (NW - 1) * seite;
      T.p[k] = T.q[k] = pose.x + c * l + s * v; T.p[k + 1] = T.q[k + 1] = pose.y + s * l - c * v; T.p[k + 2] = T.q[k + 2] = Math.sin(j * 0.6 + i * 0.3) * 0.05 * j / NW;
    }
    Object.assign(T.pose, pose); T.da = true;
  }
  function tuchTakt(T, dt, x, y, w, gr, roll, wind) {
    if (!(dt > 1e-4)) return;
    const alt = T.pose, p = T.p, q = T.q, n = T.n;
    let dw = w - alt.w; dw -= Math.round(dw / TAU) * TAU;
    if (!T.da || Math.hypot(x - alt.x, y - alt.y) > 6) { tuchLegen(T, { x, y, w, g: gr }, T.seite); dw = 0; }
    const teile = Math.max(1, Math.min(5, Math.ceil(dt * 120 - 0.2))), h = dt / teile;
    const x0 = alt.x, y0 = alt.y, w0 = alt.w, g0 = alt.g;
    const hw = TUCH_W * gr / (NW - 1), hu = (K.L * gr - K.GRIFF) / (NU - 1);
    const ka = 1 / (1 + 17 * h), kt = 1 / (1 + 0.9 * h), tz = state.zeit;
    const stark = 0.55 + Math.abs(wind) * 0.3;
    for (let s = 1; s <= teile; s += 1) {
      const f = s / teile, px = x0 + (x - x0) * f, py = y0 + (y - y0) * f, pw = w0 + dw * f, pg = g0 + (gr - g0) * f, c = Math.cos(pw), si = Math.sin(pw), tt = tz + s * h;
      // Der Saum am Stock.
      for (let i = 0; i < NU; i += 1) { const l = K.GRIFF + (K.L * pg - K.GRIFF) * i / (NU - 1), k = i * 3; q[k] = p[k]; q[k + 1] = p[k + 1]; p[k] = px + c * l; p[k + 1] = py + si * l; p[k + 2] = q[k + 2] = 0; }
      normalen(T);
      const hv = T.h || h; T.h = h;
      for (let i = NU; i < NP; i += 1) {
        const k = i * 3, X0 = p[k], Y0 = p[k + 1], Z0 = p[k + 2];
        const bx = wind + 0.5 * Math.sin(tt * 1.3 + Y0 * 0.8), by = 0.45 * Math.sin(tt * 1.7 + X0 * 1.1), bz = stark * (1.5 * Math.sin(tt * 2.6 + X0 * 1.9 + Y0 * 1.4) + 0.9 * Math.sin(tt * 5.3 - Y0 * 2.6 + X0 * 0.7));
        let vx = (X0 - q[k]) / hv - bx, vy = (Y0 - q[k + 1]) / hv - by, vz = (Z0 - q[k + 2]) / hv - bz;
        const nx = n[k], ny = n[k + 1], nz = n[k + 2], vn = vx * nx + vy * ny + vz * nz;
        vx = (vx - vn * nx) * kt + vn * ka * nx + bx; vy = (vy - vn * ny) * kt + vn * ka * ny + by; vz = (vz - vn * nz) * kt + vn * ka * nz + bz;
        vy -= 2.2 * h; vz -= Z0 * 5 * h;
        q[k] = X0; q[k + 1] = Y0; q[k + 2] = Z0;
        p[k] = X0 + vx * h; p[k + 1] = Y0 + vy * h; p[k + 2] = Z0 + vz * h;
      }
      for (let r = 0; r < 4; r += 1) {
        for (let j = 1; j < NW; j += 1) for (let i = 0; i < NU; i += 1) { const a = j * NU + i; faden(p, a - NU, a, hw, j === 1 ? 0 : 0.5, 1); if (i) faden(p, a - 1, a, hu, 0.5, 0.9); }
        if (r === 1) for (let j = 1; j < NW; j += 1) for (let i = 1; i < NU; i += 1) { const a = j * NU + i; faden(p, a - NU - 1, a, Math.hypot(hw, hu), j === 1 ? 0 : 0.5, 0.25); if (j > 1) knick(p, a - 2 * NU, a, hw * 1.35, j === 2 ? 0 : 0.5); if (i > 1) knick(p, a - 2, a, hu * 1.35, 0.5); }
      }
      // Seide steht in der Luft: Sie fällt nie ganz zusammen, sondern bleibt auf
      // ihrer Seite des Stocks ein Stück weit offen.
      let mitte = 0; for (let i = 0; i < NU; i += 1) { const k = (NP - NU + i) * 3, b = i * 3; mitte += (p[k] - p[b]) * si - (p[k + 1] - p[b + 1]) * c; }
      mitte /= NU; if (mitte * T.seite < -0.25) T.seite = -T.seite;
      if (roll < 0.5) for (let j = 1; j < NW; j += 1) for (let i = 0; i < NU; i += 1) {
        const k = (j * NU + i) * 3, b = i * 3, m = hw * j * (0.8 - 0.12 * j / NW), a = ((p[k] - p[b]) * si - (p[k + 1] - p[b + 1]) * c) * T.seite;
        if (a < m) { const z = (m - a) * 0.09 * T.seite, u = ((p[k] - p[b]) * c + (p[k + 1] - p[b + 1]) * si) * 0.05; p[k] += si * z - c * u; q[k] += si * z - c * u; p[k + 1] -= c * z + si * u; q[k + 1] -= c * z + si * u; }
      }
      // Nie weiter vom Stock, als das Tuch lang ist.
      for (let j = 1; j < NW; j += 1) for (let i = 0; i < NU; i += 1) {
        const k = (j * NU + i) * 3, b = i * 3, m = hw * j * 1.02; const ex = p[k] - p[b], ey = p[k + 1] - p[b + 1], ez = p[k + 2], l = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (l > m) { const z = m / l; p[k] = p[b] + ex * z; p[k + 1] = p[b + 1] + ey * z; p[k + 2] = ez * z; }
        if (roll > 0.01) {
          // Um den Stock gewickelt.
          const a = j * 1.15 + tt * 3, rr = 0.045 + 0.004 * j, z = roll * roll * 0.85, sx = -si * Math.cos(a) * rr, sy = c * Math.cos(a) * rr;
          p[k] += (p[b] + sx - p[k]) * z; p[k + 1] += (p[b + 1] + sy - p[k + 1]) * z; p[k + 2] += (Math.sin(a) * rr - p[k + 2]) * z;
        }
      }
    }
    alt.x = x; alt.y = y; alt.w = w; alt.g = gr;
    let v = 0; for (let i = NP - NU; i < NP; i += 1) { const k = i * 3; v += Math.hypot(p[k] - q[k], p[k + 1] - q[k + 1], p[k + 2] - q[k + 2]); }
    T.tempo = v / NU / h;
  }
  function faden(p, a, b, l, ga, stark) {
    const i = a * 3, k = b * 3, dx = p[k] - p[i], dy = p[k + 1] - p[i + 1], dz = p[k + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, z = (d - l) / d * stark, za = z * ga, zb = z * (1 - ga);
    p[i] += dx * za; p[i + 1] += dy * za; p[i + 2] += dz * za; p[k] -= dx * zb; p[k + 1] -= dy * zb; p[k + 2] -= dz * zb;
  }
  function knick(p, a, b, l, ga) {
    const i = a * 3, k = b * 3, dx = p[k] - p[i], dy = p[k + 1] - p[i + 1], dz = p[k + 2] - p[i + 2], d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < l * l) faden(p, a, b, l, ga, 0.3);
  }
  function normalen(T) {
    const p = T.p, n = T.n;
    for (let j = 0; j < NW; j += 1) for (let i = 0; i < NU; i += 1) {
      const a = ((j > 0 ? j - 1 : j) * NU + i) * 3, b = ((j < NW - 1 ? j + 1 : j) * NU + i) * 3, c = (j * NU + (i > 0 ? i - 1 : i)) * 3, d = (j * NU + (i < NU - 1 ? i + 1 : i)) * 3, k = (j * NU + i) * 3;
      const ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2], bx = p[d] - p[c], by = p[d + 1] - p[c + 1], bz = p[d + 2] - p[c + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9);
      n[k] = nx * l; n[k + 1] = ny * l; n[k + 2] = nz * l; T.t[k] = ax; T.t[k + 1] = ay; T.t[k + 2] = az;
    }
  }
  // Das feine Netz: Punkte auf der Kurve durch ihre Nachbarn, Richtungen gemittelt.
  function netzFein(T) {
    normalen(T);
    const p = T.p, n = T.n, t = T.t, V12 = netzV, hw = TUCH_W * T.pose.g / (NW - 1);
    for (let j = 0; j < NW; j += 1) for (let i = 0; i < NU; i += 1) {
      const a = j * NU + i, k = a * 3, l = j > 0 ? k - NU * 3 : k, r = j < NW - 1 ? k + NU * 3 : k, u = i > 0 ? k - 3 : k, o = i < NU - 1 ? k + 3 : k;
      const lx = (p[l] + p[r] + p[u] + p[o]) / 4 - p[k], ly = (p[l + 1] + p[r + 1] + p[u + 1] + p[o + 1]) / 4 - p[k + 1], lz = (p[l + 2] + p[r + 2] + p[u + 2] + p[o + 2]) / 4 - p[k + 2];
      const z = (lx * n[k] + ly * n[k + 1] + lz * n[k + 2]) * (n[k + 2] < 0 ? -1 : 1);
      T.k[a] = j && j < NW - 1 && i && i < NU - 1 ? Math.max(0, Math.min(1, 0.1 + z / hw * 3.4)) : 0.1;
    }
    for (let j = 0; j < FW; j += 1) for (let i = 0; i < FU; i += 1) {
      const o = (j * FU + i) * 12, gi = i >> 1, gj = j >> 1, hi = i & 1, hj = j & 1;
      const a = gj * NU + gi, b = a + hi, c = a + hj * NU, d = c + hi;
      for (let m = 0; m < 3; m += 1) {
        let v;
        if (!hi && !hj) v = p[a * 3 + m];
        else if (hi && !hj) v = mitte(p, a, 1, gi, NU, m);
        else if (hj && !hi) v = mitte(p, a, NU, gj, NW, m);
        else v = (mitte(p, a, 1, gi, NU, m) + mitte(p, c, 1, gi, NU, m) + mitte(p, a, NU, gj, NW, m) + mitte(p, b, NU, gj, NW, m)) / 4;
        V12[o + m] = v;
        V12[o + 3 + m] = (n[a * 3 + m] + n[b * 3 + m] + n[c * 3 + m] + n[d * 3 + m]) / 4;
        V12[o + 6 + m] = (t[a * 3 + m] + t[b * 3 + m] + t[c * 3 + m] + t[d * 3 + m]) / 4;
      }
      V12[o + 9] = i / (FU - 1); V12[o + 10] = j / (FW - 1); V12[o + 11] = (T.k[a] + T.k[b] + T.k[c] + T.k[d]) / 4;
    }
  }
  function mitte(p, a, w, i, n, m) {
    const p1 = p[a * 3 + m], p2 = p[(a + w) * 3 + m], p0 = i > 0 ? p[(a - w) * 3 + m] : 2 * p1 - p2, p3 = i < n - 2 ? p[(a + 2 * w) * 3 + m] : 2 * p2 - p1;
    return (9 * (p1 + p2) - p0 - p3) / 16;
  }

  const LICHT3 = [0, 0, 1];
  function zeichneTuch(T, blass = 1) {
    netzFein(T);
    // Woher das Licht kommt: von der Sonne im Bild, halb von hinten.
    const so = sonneOrt(), mx = X(T.pose.x), my = Y(T.pose.y), dx = so.x - mx, dy = my - so.y, l = Math.hypot(dx, dy) + 200;
    LICHT3[0] = dx / l * 0.85; LICHT3[1] = dy / l * 0.6 + 0.25; LICHT3[2] = 0.62; const n = Math.hypot(LICHT3[0], LICHT3[1], LICHT3[2]);
    if (!bild.ok) { tuchFlach(T, blass); return; }
    abschicken();
    const p = bild.prog.tuch, u = p.u;
    gl.useProgram(p.p); gl.bindVertexArray(bild.vaoT); gl.bindBuffer(gl.ARRAY_BUFFER, bild.pufT); gl.bufferData(gl.ARRAY_BUFFER, netzV.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, netzV);
    gl.uniform2f(u.uB, 2 / view.cssW, 2 / view.cssH); gl.uniform4f(u.uV, X(0), Y(0), V.s, 0);
    gl.uniform3f(u.uL, LICHT3[0] / n, LICHT3[1] / n, LICHT3[2] / n);
    const nacht = P.fa, hell = 1 - 0.45 * nacht;
    gl.uniform3f(u.uLa, P.la[0] * hell, P.la[1] * hell, P.la[2] * hell); gl.uniform3f(u.uDu, P.du[0] * hell, P.du[1] * hell, P.du[2] * hell);
    gl.uniform3f(u.uUm, 0.2 + P.hU[0] * 0.2 * hell, 0.2 + P.hU[1] * 0.2 * hell, 0.2 + P.hU[2] * 0.2 * hell);
    gl.uniform3f(u.uSo, so.x, so.y, so.r); gl.uniform4f(u.uGl, P.so[0], P.so[1], P.so[2], P.gl);
    gl.uniform1f(u.uWe, T.welle); gl.uniform2f(u.uT, state.zeit % 600, clamp((T.tempo || 0) / 14, 0, 1)); gl.uniform1f(u.uFa, nacht * (0.62 + 0.14 * Math.sin(state.zeit * 9) + 0.08 * Math.sin(state.zeit * 23)) * clamp(1.25 - T.pose.y / 11, 0.25, 1)); gl.uniform1f(u.uBlass, blass);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, motivTex(T.neu)); gl.uniform1i(u.uN, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, motivTex(T.motiv)); gl.uniform1i(u.uA, 0);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, netzI.length, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
  }
  // Ohne WebGL: jede Zelle eine Fläche in der Farbe des Motivs an dieser Stelle.
  function tuchFlach(T, blass) {
    const A = motivRaster(T.motiv), B = motivRaster(T.neu), d = netzV;
    g.globalAlpha = blass;
    for (let j = 0; j < FW - 1; j += 1) {
      const M = (j + 0.5) / (FW - 1) < T.welle ? B : A;
      for (let i = 0; i < FU - 1; i += 1) {
        const a = (j * FU + i) * 12, b = a + 12, c = a + FU * 12, e = c + 12, m = ((FU - 2 - i) * (FW - 1) + j) * 4;
        const f = Math.abs(d[a + 5]), hell = (0.72 + 0.34 * f + 0.2 * Math.max(0, d[a + 3] * LICHT3[0] + d[a + 4] * LICHT3[1])) * (1 - 0.4 * d[a + 11]) * (1 - 0.25 * P.fa);
        g.fillStyle = `rgb(${Math.min(255, M[m] * hell) | 0},${Math.min(255, M[m + 1] * hell) | 0},${Math.min(255, M[m + 2] * hell) | 0})`;
        g.beginPath(); g.moveTo(X(d[a]), Y(d[a + 1])); g.lineTo(X(d[b]), Y(d[b + 1])); g.lineTo(X(d[e]), Y(d[e + 1])); g.lineTo(X(d[c]), Y(d[c + 1])); g.closePath(); g.fill();
        g.strokeStyle = g.fillStyle; g.lineWidth = 0.7; g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Die sechs Fahnen: geflammt, wie es sich gehört, in der Mitte ein Zeichen
  // ---------------------------------------------------------------------------
  const MOTIV = [];
  function motivMalen(nr) {
    if (MOTIV[nr]) return MOTIV[nr];
    const G = 512, c = document.createElement("canvas"); c.width = G; c.height = G; const x = c.getContext("2d");
    const M = G / 2;
    // Flammen: gewellte Keile aus der Mitte.
    const flammen = (farben, n, wellen = 1, r0 = 0) => {
      x.fillStyle = farben[0]; x.fillRect(0, 0, G, G);
      for (let i = 0; i < n; i += 1) {
        x.fillStyle = farben[i % farben.length]; x.beginPath();
        const rand = (w, um) => { for (let k = 0; k <= 26; k += 1) { const q = um ? 26 - k : k, r = r0 + (390 - r0) * q / 26, a = w + 0.2 * wellen * Math.sin(r / 390 * TAU * 1.35) * (0.35 + r / 390); x.lineTo(M + Math.cos(a) * r, M + Math.sin(a) * r); } };
        x.moveTo(M, M); rand(i / n * TAU, false); rand((i + 1.02) / n * TAU, true); x.closePath(); x.fill();
      }
    };
    const kreis = (f, a, b, r, r2 = r) => { x.fillStyle = f; x.beginPath(); x.ellipse(a, b, r, r2, 0, 0, TAU); x.fill(); };
    const viel = (f, p) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); };
    if (nr === 0) {
      flammen(["#F2001E", "#BE0018"], 32);
      x.fillStyle = "#FFFFFF"; const a = 52, b = 172; x.fillRect(M - a, M - b, a * 2, b * 2); x.fillRect(M - b, M - a, b * 2, a * 2);
    } else if (nr === 1) {
      flammen(["#FFC400", "#FF8A00"], 32);
      for (let i = 0; i < 24; i += 1) { const w = i / 24 * TAU, r = i % 2 ? 158 : 208, q = 0.115; viel("#D8102A", [M + Math.cos(w - q) * 96, M + Math.sin(w - q) * 96, M + Math.cos(w) * r, M + Math.sin(w) * r, M + Math.cos(w + q) * 96, M + Math.sin(w + q) * 96]); }
      kreis("#D8102A", M, M, 104); kreis("#FFF1B8", M, M, 86); kreis("#FFC400", M, M, 60); kreis("#FFF1B8", M, M, 34);
    } else if (nr === 2) {
      flammen(["#FF6A1A", "#FFFFFF", "#FF6A1A", "#E4400A"], 32);
      kreis("#FFFFFF", M, M + 4, 176);
      const S = "#15193A";
      // Der Steinbock von vorn: Hörner, die sich in grossem Bogen öffnen.
      for (const s of [-1, 1]) {
        x.fillStyle = S; x.beginPath();
        const bogen = (d, um) => { for (let k = 0; k <= 30; k += 1) { const t = (um ? 30 - k : k) / 30, b = (1 - t) * 26 + 3, w = -1.05 + t * 3.35, r = 78 + 26 * t, a = M + s * (30 + 62 + Math.cos(Math.PI + w * 0.86) * r * 0.9), h = 208 - Math.sin(w * 0.86 + 0.18) * r * 1.35 + t * 6; const nx = Math.cos(Math.PI + w * 0.86) * s, ny = -Math.sin(w * 0.86 + 0.18); x.lineTo(a + nx * b * d, h + ny * b * d); } };
        bogen(1, false); bogen(-1, true); x.closePath(); x.fill();
        x.strokeStyle = "#FFFFFF"; x.lineWidth = 5;
        for (let k = 3; k < 22; k += 2.6) { const t = k / 30, b = (1 - t) * 26 + 3, w = -1.05 + t * 3.35, r = 78 + 26 * t, a = M + s * (92 + Math.cos(Math.PI + w * 0.86) * r * 0.9), h = 208 - Math.sin(w * 0.86 + 0.18) * r * 1.35 + t * 6, nx = Math.cos(Math.PI + w * 0.86) * s, ny = -Math.sin(w * 0.86 + 0.18); x.beginPath(); x.moveTo(a + nx * b, h + ny * b); x.lineTo(a + nx * b * 0.2, h + ny * b * 0.2); x.stroke(); }
        viel(S, [M + s * 44, 262, M + s * 108, 246, M + s * 62, 292]);
      }
      viel(S, [M - 50, 232, M + 50, 232, M + 56, 276, M + 34, 352, M + 20, 384, M - 20, 384, M - 34, 352, M - 56, 276]);
      viel(S, [M - 15, 378, M + 15, 378, M, 428]);
      viel("#FF6A1A", [M - 40, 284, M - 16, 294, M - 32, 302]); viel("#FF6A1A", [M + 40, 284, M + 16, 294, M + 32, 302]);
      viel("#FFFFFF", [M - 14, 358, M + 14, 358, M, 372]);
    } else if (nr === 3) {
      flammen(["#1B4FE0", "#0B2FA8"], 32);
      const blatt = (w, l, b, f) => { x.save(); x.translate(M, M); x.rotate(w); x.fillStyle = f; x.beginPath(); x.moveTo(20, 0); x.quadraticCurveTo(l * 0.42, -b, l, 0); x.quadraticCurveTo(l * 0.42, b, 20, 0); x.fill(); x.restore(); };
      for (let i = 0; i < 9; i += 1) { const w = (i + 0.5) / 9 * TAU; blatt(w, 206, 56, "#D9E4F5"); blatt(w + 0.05, 200, 36, "#FFFFFF"); }
      for (let i = 0; i < 8; i += 1) { const w = i / 8 * TAU + 0.2; blatt(w, 132, 44, "#C4D3EC"); blatt(w + 0.05, 128, 28, "#FFFFFF"); }
      for (let i = 0; i < 7; i += 1) { const w = i / 7 * TAU; kreis("#B98A00", M + Math.cos(w) * 34, M + Math.sin(w) * 34, 19); kreis("#FFD23C", M + Math.cos(w) * 34, M + Math.sin(w) * 34 - 2, 15); }
      kreis("#B98A00", M, M, 20); kreis("#FFD23C", M, M - 2, 16);
    } else if (nr === 4) {
      flammen(["#FFF4D6", "#FFCF4A", "#FFF4D6", "#F2A81E"], 32);
      kreis("#C8102E", M, M, 184); kreis("#FFF4D6", M, M, 170);
      const B = "#1A1214";
      // Der Bär: ein Kreis, zwei Ohren, eine Schnauze.
      for (const s of [-1, 1]) { kreis(B, M + s * 88, 168, 42); kreis("#C8102E", M + s * 88, 170, 21); }
      kreis(B, M, 262, 132, 122); kreis("#FFF4D6", M, 306, 64, 52); kreis(B, M, 284, 28, 19); x.fillStyle = B; x.fillRect(M - 4, 296, 8, 26);
      x.strokeStyle = B; x.lineWidth = 8; x.lineCap = "round"; x.beginPath(); x.arc(M - 19, 318, 19, 0.1, 2.6); x.stroke(); x.beginPath(); x.arc(M + 19, 318, 19, 0.54, 3.04); x.stroke();
      for (const s of [-1, 1]) { kreis("#FFF4D6", M + s * 52, 236, 15); kreis(B, M + s * 50, 238, 8); }
    } else {
      flammen(["#D0104C", "#8E0B4E"], 32);
      for (let i = 0; i < 16; i += 1) { const w = i / 16 * TAU - Math.PI / 2, a = i % 2 ? 0.2 : 0.4, r = i % 4 === 0 ? 214 : i % 2 ? 92 : 156, i2 = 74; if (i % 2) continue; viel("#FFFFFF", [M, M, M + Math.cos(w - a) * i2, M + Math.sin(w - a) * i2, M + Math.cos(w) * r, M + Math.sin(w) * r]); viel("#F4B7CF", [M, M, M + Math.cos(w + a) * i2, M + Math.sin(w + a) * i2, M + Math.cos(w) * r, M + Math.sin(w) * r]); }
      kreis("#D0104C", M, M, 26); kreis("#FFFFFF", M, M, 15);
    }
    // Ein schmaler Rand.
    x.strokeStyle = ["#FFFFFF", "#D8102A", "#15193A", "#FFFFFF", "#C8102E", "#FFFFFF"][nr]; x.lineWidth = 16; x.strokeRect(8, 8, G - 16, G - 16);
    MOTIV[nr] = { c, raster: null };
    return MOTIV[nr];
  }
  function motivTex(nr) {
    if (bild.tuchTex[nr]) return bild.tuchTex[nr];
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, motivMalen(nr).c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const a = gl.getExtension("EXT_texture_filter_anisotropic"); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    bild.tuchTex[nr] = t;
    return t;
  }
  function motivRaster(nr) {
    const M = motivMalen(nr);
    if (!M.raster) { const c = document.createElement("canvas"); c.width = FW - 1; c.height = FU - 1; const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(M.c, 0, 0, FW - 1, FU - 1); M.raster = x.getImageData(0, 0, FW - 1, FU - 1).data; }
    return M.raster;
  }
  // Die nächste Fahne ist gemalt und auf der Karte, bevor sie gebraucht wird –
  // je Bild höchstens eine.
  function motivTakt() {
    const S = lauf(); if (!S) return;
    for (const nr of [aktNr(S.W.akt), aktNr(S.W.akt + 1), 4]) if (!MOTIV[nr] || (bild.ok && !bild.tuchTex[nr])) { if (bild.ok) { gl.activeTexture(gl.TEXTURE0); motivTex(nr); } else motivRaster(nr); return; }
  }

  // ---------------------------------------------------------------------------
  // Das Bild: Himmel, Berge, Wiese
  // ---------------------------------------------------------------------------
  let windBild = 0, boeeKommt = 0, wolkenWeg = 0;
  const SO = { x: 0, y: 0, r: 0 };
  const horizont = () => V.oy - Math.max(26, view.cssH * 0.04);
  const bergZoom = () => 1 - 0.3 * clamp(1 - V.s / V.s0, 0, 1);
  function sonneOrt() {
    const h = horizont(), hoch = h - view.frei * 0.6;
    SO.x = view.cssW * (0.5 + P.sx * (view.hoch ? 1 : 0.72)) - V.cx * V.s * 0.06; SO.y = h - hoch * P.sy; SO.r = P.sr * Math.min(view.cssW * 1.45, view.cssH * 0.95);
    return SO;
  }
  const STERNE = Array.from({ length: 90 }, (_, i) => { const r = kern.wuerfel(77 + i); return { x: r(), y: r() * r() * 0.95, g: 0.5 + r() * 1.1, p: r() * TAU }; });
  const WOLKEN = [[0.12, 0.8, 1], [0.62, 0.66, 0.75], [0.86, 0.9, 1.2], [0.36, 0.95, 0.65], [1.18, 0.74, 0.9]];
  const hellAuf = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

  function zeichneHimmel(S) {
    const W = view.cssW, h = horizont(), t = state.zeit;
    // In drei Stufen, damit das Licht unten sitzt.
    verlauf(0, 0, W, h * 0.55, fa(P.hO), fa(mix(P.hO, P.hU, 0.42)));
    verlauf(0, h * 0.55, W, h + 2, fa(mix(P.hO, P.hU, 0.42)), fa(P.hU));
    if (P.st > 0.02) for (const s of STERNE) rund(s.x * W, s.y * h, s.g, s.g, fa(WEISS, P.st * (0.55 + 0.4 * Math.sin(t * 1.7 + s.p))));
    const so = sonneOrt();
    glut(so.x, so.y, so.r * (3.1 + P.gl), P.so, 0.34 + 0.3 * P.gl);
    rund(so.x, so.y, so.r, so.r, fa(P.so));
    if (P.st > 0.02) rund(so.x + so.r * 0.38, so.y - so.r * 0.2, so.r * 0.86, so.r * 0.86, fa(mix(P.hO, P.so, 0.1), P.st));
    zeichneZahl(S);
    const wo = clamp(1 - P.st, 0, 1) * 0.92;
    if (wo > 0.02) {
      const e = Math.min(W, view.cssH) * 0.13;
      for (const [x, y, k] of WOLKEN) {
        const b = W + e * 5, px = (((x * W + wolkenWeg * k * 14) % b) + b) % b - e * 2.5, py = h - (h - view.frei) * y * 0.86, u = fa(mix(P.hU, WEISS, 0.7), wo > 0.8 ? 1 : wo), q = e * k;
        rund(px - q * 0.95, py, q * 0.42, q * 0.21, u); rund(px, py - q * 0.12, q * 0.6, q * 0.34, u); rund(px + q * 0.85, py - q * 0.01, q * 0.5, q * 0.22, u);
        flaeche([px - q * 1.15, py - q * 0.04, px + q * 1.15, py - q * 0.04, px + q * 1.05, py + q * 0.21, px - q * 1.0, py + q * 0.21], u);
      }
    }
  }
  function berg(B, ox, oy, m, hell, dunkel, sh, sd) {
    form(B.dunkel, ox, oy, m, m, fa(dunkel)); form(B.hell, ox, oy, m, m, fa(hell));
    if (B.schneeH) { form(B.schneeD, ox, oy, m, m, fa(sd)); form(B.schneeH, ox, oy, m, m, fa(sh)); }
    for (const r of B.grate) form(r.f, ox, oy, m, m, r.hell ? fa(mix(dunkel, hell, 0.62)) : fa(mix(hell, dunkel, 0.62)));
  }
  function zeichneLand() {
    const W = view.cssW, H = view.cssH, h = horizont(), m = LAND.M * bergZoom(), t = state.zeit;
    // Die Lichtseite liegt der Sonne zu.
    const ox = W / 2 + (view.hoch ? 0.02 : 0.1) * m - V.cx * V.s * 0.1;
    for (const B of LAND.fern) berg(B, ox - V.cx * V.s * -0.03, h + 2, m, P.fL, P.fD);
    // Dunst zwischen den Ketten.
    verlauf(0, h - m * 0.42, W, h + 2, fa(P.hU, 0), fa(P.hU, 0.62));
    for (const B of LAND.berge) berg(B, ox, h + 2, m, P.bL, P.bD, P.sL, P.sD);
    verlauf(0, h - m * 0.3, W, h + 2, fa(P.hU, 0), fa(P.hU, 0.34));
    const wx = W / 2 - V.cx * V.s * 0.2, M = Math.max(m, W * 0.34);
    form(LAND.wald, wx, h + 3, M, M, fa(P.wL));
    const u1 = fa(P.wL), u2 = fa(P.wD);
    for (const b of LAND.tannen) if (!b.v) { const x = wx + b.x * M; if (x < -20 || x > W + 20) continue; const y = h + 3 - b.y * M, q = b.h * M; flaeche([x - q * 0.24, y, x, y - q, x + q * 0.24, y], u1); }
    haus(wx + (view.hoch ? 0.52 : 0.72) * M, h + 3 - 0.052 * M, M * 0.062, t);
    form(LAND.wald2, wx, h + 3, M, M, u2);
    for (const b of LAND.tannen) if (b.v) { const x = wx + b.x * M; if (x < -20 || x > W + 20) continue; const y = h + 4 - b.y * M, q = b.h * M; flaeche([x - q * 0.26, y, x, y - q, x + q * 0.26, y], u2); }
    // Die Wiese: zwei ruhige Flächen und vorn eine dunklere.
    verlauf(0, h, W, H, fa(P.mL), fa(mix(P.mL, P.mD, 0.5)));
    flaeche([0, V.oy + (H - V.oy) * 0.12, W, V.oy - (V.oy - h) * 0.55, W, H, 0, H], fa(P.mD));
    flaeche([0, H - (H - V.oy) * 0.36, W * 0.45, H - (H - V.oy) * 0.18, W, H - (H - V.oy) * 0.5, W, H, 0, H], fa(P.v));
  }
  // Das Haus mit dem Rauch, der den Wind zeigt.
  function haus(x, y, q, t) {
    const L = P.st > 0.3 ? P.st : 0;
    const rx = x + q * 0.6, ry = y - q * 1.75; let ax = rx, ay = ry;
    for (let i = 1; i <= 15; i += 1) {
      const k = i / 15, bx = rx + windBild * k * k * q * 1.05 + Math.sin(t * 1.6 - i * 0.55) * q * 0.13 * k, by = ry - k * q * (3.6 - Math.min(2.4, Math.abs(windBild) * 0.5));
      strich(ax, ay, bx, by, q * (0.12 + 0.42 * (i - 1) / 15), q * (0.12 + 0.42 * k), fa(mix(P.hU, WEISS, 0.8), 0.85 * (1 - k * 0.75))); ax = bx; ay = by;
    }
    const holz = mix(P.wD, [0.36, 0.18, 0.1], 0.7).slice(), dach = mix(P.ti, P.wD, 0.4).slice();
    flaeche([x + q * 0.45, y - q * 1.8, x + q * 0.75, y - q * 1.8, x + q * 0.75, y - q, x + q * 0.45, y - q], fa(mix(P.sD, P.ti, 0.3)));
    flaeche([x - q, y, x - q, y - q * 0.8, x, y - q * 1.5, x + q, y - q * 0.8, x + q, y], fa(holz));
    flaeche([x - q * 1.3, y - q * 0.62, x, y - q * 1.72, x, y - q * 1.45, x - q * 1.22, y - q * 0.48], fa(dach)); flaeche([x + q * 1.3, y - q * 0.62, x, y - q * 1.72, x, y - q * 1.45, x + q * 1.22, y - q * 0.48], fa(dach));
    const fe = fa(L ? mix(P.sD, [1, 0.78, 0.35], L) : P.sL);
    for (const d of [-0.5, 0, 0.5]) flaeche([x + (d - 0.14) * q, y - q * 0.62, x + (d + 0.14) * q, y - q * 0.62, x + (d + 0.14) * q, y - q * 0.3, x + (d - 0.14) * q, y - q * 0.3], fe);
    if (L) glut(x, y - q * 0.45, q * 3, [1, 0.7, 0.3], 0.35 * L);
  }
  // Die Leute am Rand: Farbtupfer, die aufspringen, wenn es etwas zu staunen gibt.
  const VOLK = ["#E3001B", "#FFC72E", "#FFFFFF", "#1E63C8", "#1C2430"].map(rgb);
  function zeichneVolk() {
    const h = horizont(), q = clamp(V.s * 0.34, 11, 26), t = state.zeit;
    const viele = view.hoch ? 22 : 30;
    for (let i = 0; i < viele; i += 1) {
      const l = LAND.leute[Math.floor(i * LAND.leute.length / viele)], x = l.x * view.cssW, sp = Math.max(0, Math.sin(t * 9 + l.ph)) * state.jubel, y = h + 5 + (i % 3) * 2 - sp * q * 0.4, g1 = q * l.h;
      const f = mix(VOLK[l.f], P.ti, 0.12 + 0.5 * P.st + 0.4 * clamp((P.gl - 0.55) * 2, 0, 1)), u = fa(f);
      strich(x, y, x, y - g1 * 0.5, g1 * 0.44, g1 * 0.32, u);
      if (state.jubel > 0.25 && i % 2) { const u2 = u; strich(x - g1 * 0.12, y - g1 * 0.5, x - g1 * 0.34, y - g1 * (0.8 + 0.2 * sp), g1 * 0.1, g1 * 0.08, u2); strich(x + g1 * 0.12, y - g1 * 0.5, x + g1 * 0.34, y - g1 * (0.8 + 0.2 * sp), g1 * 0.1, g1 * 0.08, u2); }
      rund(x, y - g1 * 0.78, g1 * 0.15, g1 * 0.16, fa(mix([0.93, 0.74, 0.6], P.ti, 0.1 + 0.55 * P.st)));
    }
  }

  // ---------------------------------------------------------------------------
  // Die grosse Zahl am Himmel: die halben Drehungen dieses Wurfs
  // ---------------------------------------------------------------------------
  function zeichneZahl() {
    const z = state.drehZahl; if (!z.n || state.demo) return;
    const alt = state.zeit - z.t0, weg = z.fertig ? clamp((state.zeit - z.fertig) / 0.45, 0, 1) : 0;
    if (weg >= 1) { z.n = 0; return; }
    const gross = Math.min(view.cssW * (view.hoch ? 0.72 : 0.34), view.cssH * 0.46), puls = 1 + 0.16 * Math.exp(-alt * 11);
    const c = hellAuf(P.hO) > 0.6 ? mix(P.hO, P.so, 0.5) : mix(P.hO, WEISS, 0.42);
    const S = lauf(), y = view.frei + (horizont() - view.frei) * (view.hoch ? 0.3 : 0.33);
    wort(String(z.n), view.cssW * (view.hoch ? 0.5 : 0.5) , y, gross * puls * (z.n > 9 ? 0.86 : 1), c, 0.95 * (1 - weg) * (S.aus ? 0.5 : 1));
  }

  // ---------------------------------------------------------------------------
  // Das Band
  // ---------------------------------------------------------------------------
  const BN = 33;
  const bandNeu = () => ({ h: 4, da: 0, y: new Float32Array(BN), v: new Float32Array(BN), riss: 0, rx: 0, glanz: 0 });
  const BAND = { unten: bandNeu(), oben: bandNeu() };
  const bandHalb = () => Math.min(5.5, halbBreit() - 9 / V.s);
  function bandTakt(dt, S) {
    const W = S.W;
    for (const [B, ziel] of [[BAND.unten, W.h], [BAND.oben, W.oben]]) {
      if (B.riss) { B.riss += dt; if (B.riss > 1.25) { B.riss = 0; B.da = 0; B.y.fill(0); B.v.fill(0); } }
      else if (ziel) { if (!B.da) B.h = ziel + 0.8; B.da = Math.min(1, B.da + dt * 3.2); B.h += (ziel - B.h) * Math.min(1, dt * 7); }
      else B.da = Math.max(0, B.da - dt * 4);
      B.glanz = Math.max(0, B.glanz - dt * 1.8);
      const n = Math.min(3, Math.ceil(dt / 0.009)), h = Math.min(dt, 0.03) / n;
      for (let s = 0; s < n; s += 1) {
        for (let i = 1; i < BN - 1; i += 1) B.v[i] += ((B.y[i - 1] + B.y[i + 1] - 2 * B.y[i]) * 900 - B.y[i] * 26 - B.v[i] * 2.6 + windBild * 0.9 * Math.sin(state.zeit * 7 + i * 0.7)) * h;
        for (let i = 1; i < BN - 1; i += 1) B.y[i] += B.v[i] * h;
      }
    }
  }
  function bandStoss(B, x, v) { const b = bandHalb(), i = Math.round((x - V.cx + b) / (2 * b) * (BN - 1)); for (let k = -4; k <= 4; k += 1) if (i + k > 0 && i + k < BN - 1) B.v[i + k] += v * Math.exp(-k * k / 5); B.glanz = 1; }
  function zeichneBand(B, oben) {
    if (B.da <= 0.01) return;
    const b = bandHalb(), s = V.s, d = Math.max(5, 0.115 * s), h0 = B.h, r = B.riss, i0 = r ? clamp(Math.round((B.rx - V.cx + b) / (2 * b) * (BN - 1)), 3, BN - 4) : -1;
    const f1 = oben ? P.he : P.ba, f2 = hellAuf(f1) > 0.6 ? P.ti : P.he;
    let ax = 0, ay = 0;
    for (let i = 0; i < BN; i += 1) {
      const q = i / (BN - 1), w = q * 2 - 1; let x = X(V.cx - b + 2 * b * q), y = Y(h0 - 0.16 * (1 - w * w) + B.y[i]);
      if (r) {
        // Gerissen: Beide Hälften fallen und schwingen an ihren Pfosten aus.
        const seite = i <= i0 ? -1 : 1, l = seite < 0 ? i / i0 : (BN - 1 - i) / (BN - 1 - i0), a = Math.min(1.45, r * r * 5.5) * (0.5 + l * 0.5), lang = Math.abs(seite < 0 ? i : BN - 1 - i) / (BN - 1) * 2 * b * s;
        x = X(V.cx + seite * b) - seite * Math.cos(a) * lang; y = Y(h0) + Math.sin(a) * lang + Math.sin(r * 13 + i * 0.6) * 5 * l;
      }
      if (i && i !== i0 + 1) {
        const u = fa((i >> 1) % 2 ? f1 : f2, B.da * (r ? clamp(2.6 - r * 2, 0, 1) : 1));
        flaeche([ax, ay - d / 2, x, y - d / 2, x, y + d / 2, ax, ay + d / 2], u);
        if (B.glanz > 0.02) flaeche([ax, ay - d * 0.9, x, y - d * 0.9, x, y + d * 0.9, ax, ay + d * 0.9], fa(P.so, B.glanz * 0.5));
      }
      ax = x; ay = y;
    }
  }
  function zeichnePfosten(S) {
    const b = bandHalb(), h = Math.max(BAND.unten.h, S.W.oben ? BAND.oben.h : 0) + 0.45, s = V.s, br = Math.max(4, 0.085 * s);
    for (const e of [-1, 1]) {
      const x = X(V.cx + e * b), y0 = Y(-0.1), y1 = Y(h), n = Math.ceil(h / 0.6);
      for (let i = 0; i < n; i += 1) { const a = lerp(y0, y1, i / n), c = lerp(y0, y1, (i + 1) / n); flaeche([x - br / 2, a, x + br / 2, a, x + br / 2, c, x - br / 2, c], fa(i % 2 ? P.he : ROT)); }
      rund(x, y1 - br * 0.6, br * 0.85, br * 0.85, fa(GOLD));
      // Der Wimpel am Pfosten zeigt den Wind.
      const w = windBild, l = 0.95 * s, st = clamp(Math.abs(w) / 3.2, 0, 1), dir = w >= 0 ? 1 : -1; let ax = x, ay = y1 + 0.16 * s;
      for (let i = 1; i <= 7; i += 1) { const k = i / 7, bx = x + dir * l * k * (0.32 + 0.68 * st), by = y1 + 0.16 * s + l * k * (1 - st) * 0.8 + Math.sin(state.zeit * (5 + 4 * st) - i * 0.95) * 0.07 * s * k, d0 = 0.17 * s * (1 - (i - 1) / 7), d1 = 0.17 * s * (1 - k); flaeche([ax, ay - d0, bx, by - d1, bx, by + d1, ax, ay + d0], fa(ROT)); ax = bx; ay = by; }
    }
    // Wie hoch das Band steht, klein daran.
    const f = P.ti, y = BAND.unten.riss ? -99 : Y(BAND.unten.h - 0.16 * (1 - 0.7 * 0.7));
    const hell = hellAuf(mix(P.hO, P.hU, 0.5)) > 0.5;
    wort(`${S.W.h.toFixed(1).replace(".", ",")} m`, X(V.cx - b) + br + 7, y + Math.max(5, 0.115 * s) + 8, 14, hell ? f : P.he, 0.92, 0);
  }

  // ---------------------------------------------------------------------------
  // Die Figuren
  // ---------------------------------------------------------------------------
  const figurNeu = (x = 0) => ({ x, y: 0, vx: 0, fuss: [x - 0.16, x + 0.16], von: [0, 0], zu: [0, 0], k: [1, 1], blick: 1, hx: x, hy: 1.9, laeuft: 0 });
  function figurTakt(f, dt, hx, hy) {
    f.hx = hx; f.hy = hy;
    const soll = hx - 0.08 * f.blick;
    f.vx += ((soll - f.x) * 130 - f.vx * 20) * dt; f.x += f.vx * dt;
    if (Math.abs(hx - f.x) > 0.25) f.blick += (Math.sign(hx - f.x) - f.blick) * Math.min(1, dt * 8);
    // Reicht der Arm nicht hinauf, springt er.
    const muss = Math.max(0, hy - 2.42); f.y += (muss - f.y) * Math.min(1, dt * (muss > f.y ? 30 : 9));
    f.beuge = (f.beuge || 0) + (clamp((1.5 - hy) * 0.42, 0, 0.42) - (f.beuge || 0)) * Math.min(1, dt * 14);
    // Die Füsse stehen, bis der Körper zu weit weg ist; dann macht er Schritte.
    for (let i = 0; i < 2; i += 1) {
      const e = i ? 0.17 : -0.17;
      if (f.k[i] < 1) { f.k[i] = Math.min(1, f.k[i] + dt / 0.13); f.fuss[i] = lerp(f.von[i], f.zu[i], f.k[i]); }
      else if (Math.abs(f.x + e - f.fuss[i]) > 0.24 && f.k[1 - i] > 0.6) { f.von[i] = f.fuss[i]; f.zu[i] = f.x + e + clamp(f.vx * 0.1, -0.5, 0.5); f.k[i] = 0; }
    }
  }
  function glied(ax, ay, bx, by, l1, l2, um, b1, b2, b3, u, u2 = u) {
    // Zwei Knochen von a nach b, das Gelenk knickt zur Seite um.
    let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-3; const m = (l1 + l2) * 0.998; if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    const a = (d * d + l1 * l1 - l2 * l2) / (2 * d), q = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * um, kx = ax + dx / d * a - dy / d * q, ky = ay + dy / d * a + dx / d * q;
    const s = V.s; strich(X(ax), Y(ay), X(kx), Y(ky), b1 * s, b2 * s, u); strich(X(kx), Y(ky), X(ax + dx), Y(ay + dy), b2 * s, b3 * s, u2);
  }
  const HAUT = rgb("#EBB48C"), HEMD = rgb("#FFFFFF"), KW = { eigen: rgb("#E3001B"), gast: rgb("#1E63C8") };
  const KF = {};
  function figurFarben(f, wer) {
    const k = 0.62 * clamp((P.gl - 0.55) * 2, 0, 1) + 0.3 * P.st;
    KF.haut = fa(mix(HAUT, P.ti, k * 0.8)); KF.hemd = fa(mix(HEMD, mix(P.ti, P.hU, 0.35).slice(), k * 0.75)); KF.hemd2 = fa(mix(mix(HEMD, P.hD || P.sD, 0.5).slice(), P.ti, k * 0.8)); KF.weste = fa(mix(KW[wer], P.ti, k * 0.75)); KF.hose = fa(P.ti); KF.gold = fa(mix(GOLD, P.ti, k * 0.5)); KF.strumpf = fa(mix(HEMD, P.ti, 0.1 + k * 0.8));
  }
  // Der Körper – der Arm mit der Hand kommt erst über der Fahne (zeichneArm).
  function zeichneFigur(f, wer) {
    figurFarben(f, wer);
    const s = V.s, x = f.x, y = f.y - (f.beuge || 0), b = f.blick, hue = 1.0 + y, sch = 1.62 + y, nx = x + clamp(f.vx * 0.03, -0.16, 0.16);
    for (let i = 0; i < 2; i += 1) {
      const hub = f.k[i] < 1 ? Math.sin(f.k[i] * Math.PI) * 0.16 : 0, fx = f.y > 0.05 ? x + (i ? 0.2 : -0.24) * (1 - 0.3 * i) : f.fuss[i], fy = 0.05 + hub + f.y * (i ? 1 : 0.86);
      const hx = x + (i ? 0.09 : -0.09);
      // Kniehose, weisser Strumpf, schwarzer Schuh.
      let dx = fx - hx, dy = fy - hue, d = Math.hypot(dx, dy); const m = 0.98; if (d > m) { dx *= m / d; dy *= m / d; d = m; }
      const a = d / 2, q = Math.sqrt(Math.max(0, 0.245 - a * a)) * (b > 0 ? 1 : -1), kx = hx + dx / d * a - dy / d * q, ky = hue + dy / d * a + dx / d * q;
      strich(X(kx), Y(ky), X(hx + dx), Y(hue + dy), 0.115 * s, 0.08 * s, KF.strumpf);
      strich(X(hx), Y(hue), X(kx), Y(ky), 0.21 * s, 0.155 * s, KF.hose);
      strich(X(fx - 0.03 * b), Y(fy - 0.01), X(fx + 0.13 * b), Y(fy - 0.025), 0.095 * s, 0.065 * s, KF.hose);
    }
    // Der freie Arm stützt sich in die Hüfte.
    const frei = -b;
    glied(nx + frei * 0.17, sch - 0.04, x + frei * 0.17, hue + 0.1, 0.33, 0.3, frei, 0.2, 0.12, 0.085, KF.hemd2);
    rund(X(x + frei * 0.17), Y(hue + 0.1), 0.05 * s, 0.05 * s, KF.haut);
    // Rumpf: Hemd, rote Weste, der bestickte Träger.
    flaeche([X(x - 0.15), Y(hue - 0.04), X(nx - 0.225), Y(sch), X(nx - 0.12), Y(sch + 0.075), X(nx + 0.12), Y(sch + 0.075), X(nx + 0.225), Y(sch), X(x + 0.15), Y(hue - 0.04)], KF.weste);
    flaeche([X(nx - 0.055), Y(sch + 0.075), X(nx + 0.055), Y(sch + 0.075), X(nx + 0.02), Y(sch - 0.24), X(nx - 0.02), Y(sch - 0.24)], KF.hemd);
    strich(X(nx - 0.13), Y(sch + 0.05), X(x - 0.09), Y(hue + 0.02), 0.035 * s, 0.035 * s, KF.gold); strich(X(nx + 0.13), Y(sch + 0.05), X(x + 0.09), Y(hue + 0.02), 0.035 * s, 0.035 * s, KF.gold);
    strich(X(x - 0.15), Y(hue), X(x + 0.15), Y(hue), 0.07 * s, 0.07 * s, KF.hose);
    // Kopf: schaut der Fahne nach.
    const kx = nx + 0.02 * b, ky = sch + 0.235, wk = clamp((f.hy - 2) * 0.16, -0.12, 0.3);
    strich(X(nx), Y(sch + 0.04), X(kx), Y(ky - 0.04), 0.1 * s, 0.1 * s, KF.haut);
    rund(X(kx), Y(ky), 0.115 * s, 0.13 * s, KF.haut);
    flaeche([X(kx + 0.1 * b), Y(ky + 0.03), X(kx + 0.155 * b), Y(ky - 0.015 + wk * 0.2), X(kx + 0.1 * b), Y(ky - 0.045)], KF.haut);
    // Das runde Käppchen und das Haar.
    halbKappe(X(kx - 0.012 * b), Y(ky + 0.03), 0.128 * s, -b * wk, KF.hose, KF.gold);
    rund(X(kx - 0.085 * b), Y(ky - 0.005), 0.045 * s, 0.075 * s, KF.hose);
  }
  function halbKappe(x, y, r, w, u, u2) {
    const p = []; for (let i = 0; i <= 10; i += 1) { const a = Math.PI + i / 10 * Math.PI, c = Math.cos(a) * r, z = Math.sin(a) * r * 1.05; p.push(x + c * Math.cos(w) - z * Math.sin(w), y + c * Math.sin(w) + z * Math.cos(w)); }
    flaeche(p, u); strich(p[0], p[1], p[20], p[21], r * 0.24, r * 0.24, u2);
  }
  function zeichneArm(f, wer, haelt, faust) {
    figurFarben(f, wer);
    const s = V.s, y = f.y - (f.beuge || 0), b = f.blick, sch = 1.62 + y, nx = f.x + clamp(f.vx * 0.03, -0.16, 0.16), ax = nx + 0.17 * b, ay = sch - 0.03;
    glied(ax, ay, f.hx, f.hy, 0.42, 0.42, -b, 0.15, 0.115, 0.075, KF.hemd, KF.haut);
    // Der Puffärmel.
    const w = Math.atan2(f.hy - ay, f.hx - ax); rund(X(ax + Math.cos(w) * 0.13), Y(ay + Math.sin(w) * 0.13), 0.19 * s, 0.14 * s, KF.hemd, -w);
    hand(X(f.hx), Y(f.hy), Math.max(9, 0.15 * s), haelt, faust);
  }
  // Die Hand: gross genug zum Zielen, mit einem hellen Rand.
  function hand(x, y, r, haelt, faust) {
    const tinte = fa(P.ti, 0.9);
    if (haelt === null && !faust) {
      // Offen, bereit zum Zugreifen: vier Finger und der Daumen.
      for (const [u, d] of [[tinte, 0.2], [KF.haut, 0]]) {
        rund(x, y, r * (0.8 + d), r * (0.8 + d), u);
        for (let i = 0; i < 5; i += 1) { const w = i === 4 ? -0.1 : -2.35 + i * 0.42, l = i === 4 ? 1.25 : i === 1 || i === 2 ? 1.85 : 1.6, b = r * (0.36 + d * 1.8); strich(x + Math.cos(w) * r * 0.5, y + Math.sin(w) * r * 0.5, x + Math.cos(w) * r * l, y + Math.sin(w) * r * l, b, b * 0.9, u); }
      }
      return;
    }
    // Die Faust: vier Finger quer um den Stock.
    const w = haelt === null ? Math.PI / 2 : -haelt, c = Math.cos(w), s = Math.sin(w);
    for (const [u, d] of [[tinte, 0.2], [KF.haut, 0]]) for (let i = 0; i < 4; i += 1) { const a = (i - 1.5) * r * 0.5, b = r * (0.42 + d * 2), l = r * (i === 0 || i === 3 ? 0.56 : 0.68), px = x + c * a, py = y + s * a; strich(px + s * l, py - c * l, px - s * l, py + c * l, b, b, u); }
    for (let i = 0; i < 3; i += 1) { const a = (i - 1) * r * 0.5, l = r * 0.6, px = x + c * a, py = y + s * a; strich(px + s * l, py - c * l, px - s * l, py + c * l, r * 0.09, r * 0.09, fa(P.ti, 0.45)); }
    if (faust) ring(x, y, r * 1.6, 2, fa(ROT, 0.8));
  }

  // Der Alphornbläser am linken Rand. Solange er den Ton hält, laufen Bögen
  // aus dem Trichter; je knapper der Atem, desto rascher und röter.
  function zeichneBlaeser(S) {
    const s = V.s * 0.92, links = view.hoch ? 0.62 : 1.2, x0 = Math.max(X(-5.2), links * s * 0.8), y0 = V.oy - (V.oy - horizont()) * 0.35;
    const f = (x, y) => [x0 + x * s, y0 - y * s];
    figurFarben(null, "gast");
    const an = laeuft() && S.haelt === "eigen" && S.tonAn, rest = an ? 1 - S.ton / S.W.ton : 1, atem = an ? 0.012 * Math.sin(state.zeit * 20) : 0;
    const st = (a, b, c, d, w1, w2, u) => { const p = f(a, b), q = f(c, d); strich(p[0], p[1], q[0], q[1], w1 * s, w2 * s, u); };
    st(-0.1, 0.05, -0.08, 0.62, 0.13, 0.18, KF.hose); st(0.12, 0.05, 0.02, 0.62, 0.13, 0.18, KF.hose);
    st(-0.04, 0.66, 0, 1.08, 0.3 + atem, 0.32 + atem * 2, fa(mix(P.ti, KW.gast, 0.35)));
    st(0.02, 1.08, 0.3, 0.92, 0.12, 0.09, KF.hemd); st(0.3, 0.92, 0.42, 1.12, 0.09, 0.07, KF.hemd);
    const k = f(0.06, 1.36); rund(k[0], k[1], 0.125 * s, 0.135 * s, KF.haut); const hu = f(0.03, 1.44); strich(hu[0] - 0.17 * s, hu[1], hu[0] + 0.19 * s, hu[1], 0.05 * s, 0.05 * s, KF.hose); strich(hu[0] - 0.02 * s, hu[1], hu[0] - 0.02 * s, hu[1] - 0.09 * s, 0.2 * s, 0.16 * s, KF.hose);
    // Das Horn.
    const h = fa(mix(rgb0, P.ti, 0.5 * P.st + 0.5 * clamp((P.gl - 0.55) * 2, 0, 1)));
    st(0.2, 1.3, 1.35, 0.3, 0.05, 0.1, h); st(1.35, 0.3, 1.62, 0.14, 0.1, 0.14, h); st(1.62, 0.14, 1.86, 0.16, 0.14, 0.2, h); st(1.86, 0.16, 2.02, 0.3, 0.2, 0.3, h);
    const m = f(2.06, 0.34);
    if (an) {
      const tempo = lerp(4.2, 1.5, rest), c = rest < 0.3 ? mix(ROT, GOLD, rest / 0.3 * 0.4) : P.he;
      for (let i = 0; i < 4; i += 1) { const q = ((state.zeit * tempo * 0.5 + i / 4) % 1); ring(m[0], m[1], (0.12 + q * 1.15) * s, Math.max(2, 0.05 * s * (1 - q * 0.5)), fa(c, (1 - q) * 0.95), -1.35, -0.05); }
    }
  }
  const rgb0 = rgb("#C98A4B");

  // ---------------------------------------------------------------------------
  // Fahne, Stock, Dohlen, Böen
  // ---------------------------------------------------------------------------
  const tuchE = tuchNeu(), tuchG = tuchNeu();
  const POSE = { x: 0, y: 0, w: 0, g: 1, hx: 0, hy: 0, qx: 0, qy: 0, qw: 0, q: false };
  const versatz = { x: 0, y: 0, fx: 0, fy: 0, k: 22, frei: 0, gx: 0 };       // Hand zum Finger, Fahne nach dem Fang: Das Bild holt weich auf
  const schweif = { x: new Float32Array(22), y: new Float32Array(22), n: 0, t: 0 };
  const figur = figurNeu(0), partner = figurNeu(6);
  const naeher = (v, ziel, k) => v + (ziel - v) * Math.min(1, k);
  const dreh = (a, b, k) => { let d = b - a; d -= Math.round(d / TAU) * TAU; return a + d * k; };

  // Wo Stock und Hand in diesem Bild sind: zwischen den letzten zwei Schritten,
  // und solange der Finger hält, genau unter ihm.
  function posenTakt(dt) {
    const S = lauf(), v = state.vor, k = laeuft() || state.demo ? clamp((state.demo ? state.demo.rest : state.rest) / K.TAKT_MS, 0, 1) : 1, f = S.F;
    const hx = lerp(v.hx, S.hx, k), hy = lerp(v.hy, S.hy, k);
    const selbst = state.phase === "spiel" && !state.autopilot && !state.endet;
    let zx = 0, zy = 0;
    if (selbst && (S.haelt || !state.beruehrung)) { zx = clamp(state.ziel.x, -K.HX, K.HX) - hx; zy = clamp(state.ziel.y, K.HY0, K.HY1) - hy; }
    const rasch = selbst && S.haelt ? 40 : 16;
    versatz.x = naeher(versatz.x, zx, dt * rasch); versatz.y = naeher(versatz.y, zy, dt * rasch);
    versatz.k = naeher(versatz.k, 22, dt * 3); versatz.fx = naeher(versatz.fx, 0, dt * versatz.k); versatz.fy = naeher(versatz.fy, 0, dt * versatz.k);
    if (Math.abs(S.hx - v.hx) > 0.7 || Math.abs(S.hy - v.hy) > 0.7) { POSE.hx = S.hx; POSE.hy = S.hy; } else { POSE.hx = hx + versatz.x; POSE.hy = hy + versatz.y; }
    // Die leere Hand: Solange kein Finger aufliegt, läuft er unter der Fahne
    // mit und streckt den Arm. (Greifen tut nur der Finger.)
    const frei = !S.haelt && !S.aus && !(selbst && !state.beruehrung) && S.offen <= 0 && S.zu <= 0;
    versatz.frei = naeher(versatz.frei, frei ? 1 : 0, dt * (frei ? 7 : 60));
    if (versatz.frei > 0.01) { const nx = clamp(f.x + f.vx * 0.15, -K.HX, K.HX), ny = 2.35 + clamp(f.y - 3, 0, 2) * 0.08; versatz.gx = naeher(versatz.gx, nx, dt * 6); POSE.hx = lerp(POSE.hx, versatz.gx, versatz.frei); POSE.hy = lerp(POSE.hy, ny, versatz.frei); } else versatz.gx = POSE.hx;
    const mit = S.haelt === "eigen" ? 1 : 0;
    POSE.x = lerp(v.x, f.x, k) + versatz.fx + versatz.x * mit; POSE.y = lerp(v.y, f.y, k) + versatz.fy + versatz.y * mit; POSE.w = dreh(v.w, f.w, k); POSE.g = naeher(POSE.g, f.gross, dt * 4);
    const Q = S.Q; POSE.q = Boolean(Q && Q.da);
    if (POSE.q) { const m = S.haelt === "gast" ? 1 : 0; POSE.qx = lerp(v.qx, Q.x, k) + versatz.x * m; POSE.qy = lerp(v.qy, Q.y, k) + versatz.y * m; POSE.qw = dreh(v.qw, Q.w, k); }
  }
  function vorMerken(S) {
    const v = state.vor, Q = S.Q;
    v.x = S.F.x; v.y = S.F.y; v.w = S.F.w; v.hx = S.hx; v.hy = S.hy; if (Q) { v.qx = Q.x; v.qy = Q.y; v.qw = Q.w; }
  }
  const griffX = (x, w, g) => x - Math.cos(w) * K.S * g, griffY = (y, w, g) => y - Math.sin(w) * K.S * g;

  function tuecherTakt(dt) {
    const S = lauf(), wind = windBild + 0.55;
    tuchTakt(tuchE, dt, griffX(POSE.x, POSE.w, POSE.g), griffY(POSE.y, POSE.w, POSE.g), POSE.w, POSE.g, S.F.roll, wind);
    tuchTempo = naeher(tuchTempo, tuchE.tempo || 0, dt * 14);
    if (tuchE.welle < 1.15) { tuchE.welle += dt / 0.55; if (tuchE.welle >= 1.15) { tuchE.motiv = tuchE.neu; tuchE.welle = 1.2; } }
    const nr = aktNr(S.W.akt);
    if (tuchE.neu !== nr) { tuchE.motiv = tuchE.welle < 1.15 ? tuchE.neu : tuchE.motiv; tuchE.neu = nr; tuchE.welle = 0.001; }
    if (POSE.q) { tuchG.motiv = tuchG.neu = nr === 4 ? 3 : 4; tuchTakt(tuchG, dt, griffX(POSE.qx, POSE.qw, 1), griffY(POSE.qy, POSE.qw, 1), POSE.qw, 1, 0, wind); } else tuchG.da = false;
    // Die Spitze zieht einen feinen Bogen, wenn sie dreht.
    schweif.t += dt;
    if (schweif.t > 0.014) { schweif.t = 0; for (let i = 21; i > 0; i -= 1) { schweif.x[i] = schweif.x[i - 1]; schweif.y[i] = schweif.y[i - 1]; } schweif.x[0] = POSE.x + Math.cos(POSE.w) * (K.L - K.S) * POSE.g; schweif.y[0] = POSE.y + Math.sin(POSE.w) * (K.L - K.S) * POSE.g; schweif.n = Math.min(22, schweif.n + 1); }
  }
  function zeichneSchweif(S) {
    const st = clamp((Math.abs(S.F.om) - 4) / 10, 0, 1); if (st <= 0) return;
    for (let i = 1; i < schweif.n; i += 1) { const a = X(schweif.x[i - 1]), b = Y(schweif.y[i - 1]), c = X(schweif.x[i]), d = Y(schweif.y[i]); if (Math.abs(a - c) + Math.abs(b - d) < 160) strich(a, b, c, d, 3.2 * (1 - i / 22), 3.2 * (1 - (i + 1) / 22), fa(P.he, st * 0.8 * (1 - i / 22)), false); }
  }
  // Der Stock: Der freie Griff ist hell und breit – nur dort ist sie zu fangen.
  function zeichneStock(x, y, w, g0, blass = 1) {
    const s = V.s, c = Math.cos(w), si = Math.sin(w), ex = x - c * K.S * g0, ey = y - si * K.S * g0, an = (l) => [X(ex + c * l), Y(ey + si * l)];
    const a = an(0), b = an(K.GRIFF), d = an(K.L * g0 + 0.06), br = Math.max(5, 0.088 * s);
    strich(b[0], b[1], d[0], d[1], br * 0.62, br * 0.45, fa(P.ti, 0.92 * blass)); strich(b[0], b[1], d[0], d[1], br * 0.3, br * 0.2, fa(GOLD, blass));
    strich(a[0], a[1], b[0], b[1], br + 4, br + 3, fa(P.ti, blass)); strich(a[0], a[1], b[0], b[1], br, br * 0.92, fa([1, 0.95, 0.82], blass));
    for (const l of [0.32, 0.62]) { const q = an(l), r = an(l + 0.09); strich(q[0], q[1], r[0], r[1], br, br, fa(ROT, blass), false); }
    rund(a[0], a[1], br * 1.18 + 2, br * 1.18 + 2, fa(P.ti, blass)); rund(a[0], a[1], br * 1.18, br * 1.18, fa(GOLD, blass)); rund(a[0] - br * 0.3, a[1] - br * 0.35, br * 0.36, br * 0.36, fa(WEISS, 0.9 * blass));
    rund(d[0], d[1], br * 0.7, br * 0.7, fa(GOLD, blass));
  }
  function zeichneSchatten(x, y, w, g0) {
    // Ein harter Schatten auf der Wiese: Er zeigt, wo sie herunterkommt.
    const s = V.s, k = clamp(1 - y / 16, 0.3, 1), b = (0.55 + 0.75 * Math.abs(Math.cos(w))) * g0 * k * s, yy = V.oy + 0.12 * s;
    rund(X(x) + 0.0 * s, yy, b, 0.13 * s * k + 1.5, fa(P.v, 0.75)); rund(X(x), yy, b * 0.72, 0.085 * s * k + 1, fa(P.ti, 0.42));
  }

  // Eine Dohle: schwarz, mit grauem Nacken; nachts heller.
  function zeichneDohlen(S) {
    const u = fa(mix(P.ti, [0.62, 0.68, 0.9], 0.85 * P.st)), u2 = fa(mix(P.ti, [0.7, 0.76, 0.86], 0.55 + 0.3 * P.st)), gelb = fa(GOLD), t = state.zeit;
    for (const d of S.dohlen) {
      if (!d.da) continue;
      const sitzt = d.t < 0, s = Math.max(V.s, 44) * 1.15, dir = d.dir, x = X(d.x), y = Y(d.y) + (sitzt ? -0.02 * s - (BAND.unten.h - d.y) * V.s + 0.1 * V.s : 0);
      if (sitzt && BAND.unten.da < 0.5) continue;
      if (sitzt) {
        const n = Math.sin(t * 3 + d.ph) > 0.6 ? 0.05 : 0;
        flaeche([x - dir * 0.05 * s, y, x - dir * 0.16 * s, y - 0.2 * s, x - dir * 0.02 * s, y - 0.34 * s, x + dir * 0.1 * s, y - 0.28 * s, x + dir * 0.09 * s, y - 0.08 * s], u);
        flaeche([x - dir * 0.08 * s, y - 0.12 * s, x - dir * 0.3 * s, y + 0.1 * s, x - dir * 0.18 * s, y + 0.12 * s], u);
        rund(x + dir * (0.06 + n) * s, y - 0.37 * s, 0.085 * s, 0.08 * s, u); rund(x + dir * (0.0 + n) * s, y - 0.33 * s, 0.05 * s, 0.05 * s, u2);
        flaeche([x + dir * (0.13 + n) * s, y - 0.4 * s, x + dir * (0.24 + n) * s, y - 0.36 * s, x + dir * (0.13 + n) * s, y - 0.335 * s], gelb);
      } else {
        const fl = Math.sin(t * 24 + d.ph), h = -fl * 0.42 * s;
        flaeche([x - dir * 0.34 * s, y - 0.05 * s, x - dir * 0.1 * s, y - 0.09 * s, x + dir * 0.16 * s, y - 0.06 * s, x + dir * 0.2 * s, y + 0.02 * s, x - dir * 0.05 * s, y + 0.08 * s, x - dir * 0.36 * s, y + 0.05 * s], u);
        flaeche([x + dir * 0.08 * s, y - 0.03 * s, x - dir * 0.02 * s, y + h, x - dir * 0.3 * s, y + h * 1.25, x - dir * 0.14 * s, y], u);
        flaeche([x + dir * 0.1 * s, y - 0.02 * s, x + dir * 0.1 * s, y + h * 0.8, x - dir * 0.1 * s, y + h, x - dir * 0.06 * s, y], u2);
        rund(x + dir * 0.23 * s, y - 0.03 * s, 0.08 * s, 0.075 * s, u); flaeche([x + dir * 0.29 * s, y - 0.06 * s, x + dir * 0.4 * s, y - 0.02 * s, x + dir * 0.29 * s, y + 0.01 * s], gelb);
      }
    }
  }

  // Die Böe: Bögen laufen von der Seite heran und legen das Gras um – 1,2 s,
  // bevor sie drückt; so lange blinken am Rand drei Winkel in ihre Richtung.
  const BOE = 1.2;
  const STRICHE = Array.from({ length: 18 }, (_, i) => { const r = kern.wuerfel(900 + i); return { y: 0.04 + i / 18 * 0.92 + r() * 0.03, v: r() * 1.6, l: 1.1 + r() * 1.6, p: r() * TAU, d: 0.6 + r() * 0.6 }; });
  const bo = { an: false, dir: 1, q: 0, vor: 0, front: 0, b: null };
  function boeeTakt(S) {
    const t = kern.seitSek(S); bo.an = false; bo.vor = 0;
    if (!S.aus) for (const b of S.W.boeen) if (t > b.t - BOE && t < b.t + b.d + 0.25) { bo.an = true; bo.dir = Math.sign(b.v); bo.b = b; bo.vor = clamp(1 - (b.t - t) / BOE, 0, 1); bo.q = (t - b.t + BOE) / (BOE + b.d + 0.25); break; }
    const w = halbBreit() + 1.5; bo.front = bo.an ? V.cx + bo.dir * (-w + bo.q * (2 * w + 3)) : 99;
  }
  function zeichneBoee() {
    if (!bo.an) return;
    const oben = Math.max(3, V.soll - 1), c = P.he, dunkelHell = hellAuf(P.hO) > 0.78;
    for (const z of STRICHE) {
      const x1 = bo.front - bo.dir * z.v * 1.4, y1 = z.y * oben + 0.2; let ax = X(x1), ay = Y(y1 + Math.sin(z.p + x1 * 1.4) * 0.16);
      for (let i = 1; i <= 7; i += 1) { const q = i / 7, x = x1 - bo.dir * z.l * q, bx = X(x), by = Y(y1 + Math.sin(z.p + x * 1.4) * 0.16), b = 4.4 * z.d * (1 - q * 0.8) ; if (dunkelHell) strich(ax, ay + 1.6, bx, by + 1.6, b, b, fa(P.ti, 0.2 * (1 - q)), false); strich(ax, ay, bx, by, b, b, fa(c, 0.95 * (1 - q * 0.85)), false); ax = bx; ay = by; }
    }
    const t = kern.seitSek(lauf());
    if (t < bo.b.t) {
      const x0 = bo.dir > 0 ? 24 : view.cssW - 24, y = Y(Math.min(2.9, oben * 0.4)), e = Math.min(26, view.cssW * 0.055);
      for (let i = 0; i < 3; i += 1) { const a = 0.35 + 0.65 * Math.max(0, Math.sin(state.zeit * 14 - i * 1.1)), x = x0 + bo.dir * i * e * 0.85; for (const [br, u] of [[e * 0.52, fa(P.ti, a * 0.85)], [e * 0.3, fa(GOLD, a)]]) { strich(x - bo.dir * e * 0.3, y - e * 0.75, x + bo.dir * e * 0.3, y, br, br, u); strich(x + bo.dir * e * 0.3, y, x - bo.dir * e * 0.3, y + e * 0.75, br, br, u); } }
    }
  }
  function zeichneGras() {
    const W = view.cssW, h0 = V.oy + 6, h1 = view.cssH + 8, t = state.zeit, n = Math.min(150, Math.round(60 + W * 0.08));
    for (let i = 0; i < n; i += 1) {
      const q = LAND.gras[i], tief = q.y, y = lerp(h0 + 10, h1, Math.sqrt(tief)), l = (11 + 22 * tief) * q.h * clamp(view.cssH / 760, 0.7, 1.25), x = ((q.x * (W + 60) - V.cx * V.s * (0.9 + tief * 0.3)) % (W + 60) + W + 60) % (W + 60) - 30;
      const wx = (x - W / 2) / V.s + V.cx, b = bo.an ? Math.exp(-((wx - bo.front) ** 2) / 1.6) * bo.dir * 1.5 : 0;
      const k = q.w * 0.5 + windBild * 0.17 + b + Math.sin(t * (2 + Math.abs(windBild) * 0.7) + q.ph + x * 0.012) * 0.13, sx = Math.sin(clamp(k, -1.35, 1.35)) * l, cy = Math.cos(clamp(k, -1.35, 1.35)) * l;
      flaeche([x - 1.9, y, x + sx * 0.4 - 1.1, y - cy * 0.6, x + sx, y - cy, x + sx * 0.4 + 1.1, y - cy * 0.6, x + 1.9, y], fa(mix(P.v, i % 3 ? P.mD : P.ti, i % 3 ? 0.35 : 0.3)));
      if (i % 13 === 0 && P.sn < 0.5) { rund(x + sx, y - cy, 2.6 + tief * 1.6, 2.6 + tief * 1.6, fa(mix(WEISS, P.v, 0.5 * P.st))); rund(x + sx, y - cy, 1.2, 1.2, fa(GOLD)); }
    }
  }
  // Fackeln in der Nacht: Schein und züngelnde Flamme.
  function zeichneFackeln() {
    if (P.fa < 0.02) return;
    const W = view.cssW, n = view.hoch ? 5 : 8, t = state.zeit, s = clamp(V.s * 0.9, 34, 70);
    for (let i = 0; i < n; i += 1) {
      const x = (i + 0.5) / n * W + (i % 2 ? 8 : -8), y = V.oy - (V.oy - horizont()) * (i % 2 ? 0.2 : 0.75), g1 = s * (i % 2 ? 1 : 0.8), h = y - g1 * 1.15, fl = 0.85 + 0.15 * Math.sin(t * 13 + i * 2) + 0.1 * Math.sin(t * 29 + i);
      glut(x, h - g1 * 0.15, g1 * 2.3 * fl, [1, 0.55, 0.16], 0.55 * P.fa); strich(x, y, x, h, g1 * 0.07, g1 * 0.12, fa(P.ti, P.fa));
      for (const [k, c] of [[1, "#FF6A00"], [0.66, "#FFB300"], [0.34, "#FFF3C0"]]) { const b = g1 * 0.17 * k, l = g1 * 0.55 * k * fl, sx = windBild * 0.05 * g1 * k + Math.sin(t * 9 + i) * g1 * 0.05; flaeche([x - b * 0.55, h, x - b, h - l * 0.3, x - b * 0.55 + sx * 0.5, h - l * 0.65, x + sx, h - l, x + b * 0.55 + sx * 0.5, h - l * 0.6, x + b, h - l * 0.28, x + b * 0.55, h], fa(FLAMME[c] ||= rgb(c), P.fa)); }
    }
  }
  const FLAMME = {};

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen
  // ---------------------------------------------------------------------------
  const TEILE = Array.from({ length: 170 }, () => ({ art: "", x: 0, y: 0, vx: 0, vy: 0, w: 0, vw: 0, leben: 0, voll: 1, r: 0, c: WEISS }));
  let teilNr = 0;
  function teil(art, x, y, vx, vy, leben, r, c) { const p = TEILE[teilNr = (teilNr + 1) % TEILE.length]; p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = p.voll = leben; p.r = r; p.c = c; p.w = Math.random() * TAU; p.vw = (Math.random() - 0.5) * 12; }
  const POPS = [];
  function pop(text, x, y, gross, c, dauer = 0.95) { POPS.push({ text, x, y, gross, c, t0: state.zeit, dauer }); if (POPS.length > 8) POPS.shift(); }
  function effekteLeeren() { TEILE.forEach((p) => { p.leben = 0; }); POPS.length = 0; state.drehZahl.n = 0; }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) {
      p.leben -= dt; const fest = p.art === "funke";
      p.vy -= (fest ? 5 : 3) * dt; const d = fest ? 1.1 : 2.6; p.vx += (windBild * (fest ? 0.4 : 1) - p.vx) * Math.min(1, d * dt); p.vy -= p.vy * Math.min(1, d * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt;
    }
  }
  function zeichneTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const k = clamp(p.leben / p.voll * 2, 0, 1), x = X(p.x), y = Y(p.y), r = p.r * V.s;
      if (p.art === "funke") { glut(x, y, r * 3.4, p.c, 0.5 * k); rund(x, y, r * k, r * k, fa(p.c, k)); }
      else if (p.art === "ring") ring(x, y, r * (1 + (1 - p.leben / p.voll) * 3.2), Math.max(1.5, r * 0.36 * k), fa(p.c, k));
      else { const c = Math.cos(p.w), s = Math.sin(p.w), f = Math.abs(Math.cos(p.w * 1.7)) * 0.7 + 0.3; flaeche([x + c * r, y + s * r, x - s * r * 0.5 * f, y + c * r * 0.5 * f, x - c * r, y - s * r, x + s * r * 0.5 * f, y - c * r * 0.5 * f], fa(p.c, k)); }
    }
  }
  function feuerwerk(x, y, c) { for (let i = 0; i < 22; i += 1) { const w = i / 22 * TAU, v = 5 + Math.random() * 1.6; teil("funke", x, y, Math.cos(w) * v, Math.sin(w) * v, 0.7 + Math.random() * 0.4, 0.05, c); } }
  function zeichnePops() {
    for (let i = POPS.length - 1; i >= 0; i -= 1) {
      const p = POPS[i], k = (state.zeit - p.t0) / p.dauer; if (k >= 1) { POPS.splice(i, 1); continue; }
      const auf = k < 0.14 ? 0.6 + 0.4 * Math.sin(k / 0.14 * Math.PI / 2) * 1.12 : 1, a = clamp((1 - k) * 2.6, 0, 1), y = Y(p.y) - 46 * (1 - (1 - k) * (1 - k)), x = clamp(X(p.x), 40, view.cssW - 40);
      wort(p.text, x + 1.5, y + 2, p.gross * auf, P.ti, a * 0.55); wort(p.text, x, y, p.gross * auf, p.c, a);
    }
  }
  const SCHNEE = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.5 + Math.random(), r: 1.2 + Math.random() * 2.2, p: Math.random() * TAU }));
  function zeichneSchnee(dt) {
    if (P.sn < 0.02) return;
    for (const f of SCHNEE) { f.y += f.v * dt * 0.09; f.x += (windBild * 0.05 * f.v + Math.sin(state.zeit + f.p) * 0.012) * dt; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); } f.x -= Math.floor(f.x); rund(f.x * view.cssW, f.y * view.cssH, f.r, f.r, fa(WEISS, 0.9 * P.sn)); }
  }

  // ---------------------------------------------------------------------------
  // Was im Bild steht: Ansage, Verwarnung, Ton-Ring, Hinweise
  // ---------------------------------------------------------------------------
  function ansagen(text, dauer = 2.1, farbe = null) { if (state.demo) return; state.ansage = { text, t0: state.zeit, dauer, farbe }; }
  function schild(text, x, y, gross, u, c, a) {
    const b = textBreit(text, gross), h = gross * 1.75; if (a <= 0.01) return;
    strich(x - b / 2 - gross * 0.1, y, x + b / 2 + gross * 0.1, y, h, h, fa(u, a)); wort(text, x, y, gross, c, a);
  }
  const breiten = new Map();
  function textBreit(text, gross) { let b = breiten.get(text); if (b === undefined) { messBild.font = `800 100px ${SCHRIFT}`; b = messBild.measureText(text).width / 100; breiten.set(text, b); } return b * gross; }
  function passend(text, gross, platz) { const b = textBreit(text, 100) / 100; return Math.min(gross, platz / (b + 1.4)); }
  function zeichneAnsage() {
    const A = state.ansage; if (!A) return;
    const t = state.zeit - A.t0; if (t > A.dauer) { state.ansage = null; return; }
    const a = clamp(Math.min(t / 0.14, (A.dauer - t) / 0.3), 0, 1), gross = passend(A.text, view.hoch ? 18 : 20, view.cssW - 24), y = view.frei + 32 + (1 - clamp(t / 0.18, 0, 1)) * -14;
    if (A.farbe) { rund(0, 0, 0, 0, 0); }
    schild(A.text, view.cssW / 2, y, gross, A.farbe || P.ti, A.farbe ? SCHWARZ : WEISS, a);
  }
  // Die Verwarnung: eine gelbe Karte, sie bleibt oben rechts stehen.
  let karteT = -9;
  function zeichneKarte(S) {
    if (!S.gelb || state.demo) return;
    const k = clamp((state.zeit - karteT) / 0.55, 0, 1), e = 1 - (1 - k) * (1 - k) * (1 - k), zx = view.cssW - 30, zy = view.frei + (view.hoch ? 74 : 40), x = lerp(view.cssW - 74, zx, e), y = lerp(zy + 40, zy, e), h = lerp(104, 32, e), b = h * 0.7, w = lerp(-0.4, 0.14, e), c = Math.cos(w), s = Math.sin(w), q = [];
    for (const m of [1.12, 1]) { q.length = 0; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = i * b / 2 * m, v = j * h / 2 * (m > 1 ? 1.09 : 1); q.push(x + u * c - v * s, y + u * s + v * c); } flaeche(q, fa(m > 1 ? P.ti : GOLD)); }
  }
  function zeichneTonRing(S) {
    if (S.haelt !== "eigen" || !S.tonAn || state.endet || state.phase === "bereit") return;
    const rest = clamp(1 - S.ton / S.W.ton, 0, 1), eng = S.W.ton - S.ton < 1.4 || rest < 0.26, r = (state.beruehrung ? 50 : 36) * (eng ? 1 + 0.07 * Math.sin(state.zeit * 22) : 1), x = X(POSE.hx), y = Y(POSE.hy);
    ring(x, y, r, 8, fa(P.ti, 0.3)); ring(x, y, r, eng ? 6.5 : 4.6, fa(eng ? ROT : P.he, 0.97), -Math.PI / 2, -Math.PI / 2 + TAU * rest);
  }
  // Für Neue: der Schwung hinauf, und wo der Griff herunterkommt.
  const VORAUS = kern.neueFahne();
  function griffVoraus(S) {
    const f = S.F, v = VORAUS; v.x = f.x; v.y = f.y; v.vx = f.vx; v.vy = f.vy; v.w = f.w; v.om = f.om; v.roll = 0; v.gross = f.gross;
    for (let i = 0; i < 240; i += 1) { const ex = kern.endeX(v) + Math.cos(v.w) * 0.35, ey = kern.endeY(v) + Math.sin(v.w) * 0.35; if (v.vy < 0 && ey < 2.35) return { x: ex, y: ey, t: i * kern.DT }; kern.fliegen(v, S.W.wind); }
    return null;
  }
  function zeichneHinweis(S) {
    if (!state.neuling || state.demo || S.n > 2 || state.endet || state.phase !== "spiel") return;
    const t = state.zeit;
    if (S.haelt === "eigen") {
      if (S.ton < 0.35 && S.n) return;
      const x = clamp(X(POSE.hx) + 78, 60, view.cssW - 46), y0 = Y(1.3), y1 = Y(3.5), k = (t * 0.9) % 1, e = k < 0.25 ? 0 : (k - 0.25) / 0.75, y = lerp(y0, y1, e * e * (3 - 2 * e)), a = k > 0.88 ? (1 - k) / 0.12 : clamp(k * 6, 0, 1);
      strich(x, y0, x, y, 9, 9, fa(P.ti, 0.35 * a)); strich(x, y0, x, y, 5, 5, fa(WEISS, 0.95 * a)); flaeche([x - 13, y + 3, x, y - 17, x + 13, y + 3], fa(P.ti, 0.4 * a)); flaeche([x - 10, y + 1, x, y - 13, x + 10, y + 1], fa(WEISS, a));
      schild("Hinaufschwingen und loslassen", view.cssW / 2, view.cssH - view.sicher - 30, passend("Hinaufschwingen und loslassen", 17, view.cssW - 24), P.ti, WEISS, 0.94);
    } else if (S.haelt === "" && S.flug?.sinkt) {
      const z = griffVoraus(S); if (!z) return;
      const x = X(z.x), y = Y(z.y), r = 30 + 60 * clamp(z.t / 0.9, 0, 1);
      ring(x, y, 30, 5, fa(P.ti, 0.5)); ring(x, y, 30, 3, fa(WEISS)); ring(x, y, r, 4, fa(GOLD));
      schild("Hier am Griff zupacken", view.cssW / 2, view.cssH - view.sicher - 30, 17, P.ti, WEISS, 0.94);
    }
  }
  // Ist sie aus dem Bild, zeigt ein Pfeil am Rand, wo.
  function zeichneRandPfeil(S) {
    if (!S.flug) return;
    const x = X(POSE.x), y = Y(POSE.y); if (x > -10 && x < view.cssW + 10) return;
    const r = x < 0 ? 1 : -1, px = x < 0 ? 16 : view.cssW - 16, py = clamp(y, view.frei + 30, V.oy); flaeche([px - r * 12, py, px + r * 8, py - 14, px + r * 8, py + 14], fa(P.ti)); flaeche([px - r * 8, py, px + r * 6, py - 10, px + r * 6, py + 10], fa(ROT));
  }
  // Die Gegner stehen als blasse Schwinger auf der Wiese, die Hand dort, wo sie sie haben.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit" || state.demo) return;
    const orte = window.LernappGeist?.orte?.(gegner) || []; if (!orte.length) return;
    let i = 0;
    orte.forEach((o) => {
      if (o.ziel) return;
      if (i >= 6) return;
      i += 1;
      const c = (GEISTF[o.farbe || "#d9c7ff"] ||= rgb(o.farbe || "#d9c7ff")), a = 0.6 * (o.blass ?? 1), s = V.s * 0.66, h = V.oy - (V.oy - horizont()) * (i % 2 ? 0.45 : 0.75);
      // Jeder hat seinen Platz hinten auf der Wiese; die Hand zeigt, was sein Finger tat.
      const px = X((i % 2 ? 1 : -1) * (view.hoch ? 0.75 + i * 0.22 : 1 + i * 0.75)), hx = px + clamp(o.a / 100, -1.6, 1.6) * s * 0.4, hy = h - clamp(o.b / 100, 0.7, 3.4) * s * 0.72;
      strich(px, h, px, h - 0.95 * s, 0.34 * s, 0.4 * s, fa(c, a)); rund(px, h - 1.36 * s, 0.14 * s, 0.15 * s, fa(c, a)); strich(px + 0.1 * s, h - 1.05 * s, hx, hy, 0.12 * s, 0.08 * s, fa(c, a)); rund(hx, hy, 0.09 * s, 0.09 * s, fa(c, a)); strich(hx, hy, hx + 0.5 * s, hy - 1.1 * s, 2, 2, fa(c, a * 0.8)); flaeche([hx + 0.25 * s, hy - 0.55 * s, hx + 0.5 * s, hy - 1.1 * s, hx + 1.05 * s, hy - 0.95 * s, hx + 0.8 * s, hy - 0.4 * s], fa(c, a * 0.8));
      if (o.name) wort(String(o.name), px, h + 12, 12, c, a + 0.2);
    });
  }
  const GEISTF = {};

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  let letzteDt = 0;
  function zeichnen() {
    const S = lauf(); if (!S || !view.cssW) return;
    if (bild.ok) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.pw, view.ph); nV = 0; } else g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const st = ruhig() ? 0 : state.stoss * state.stoss * 9; wackelX = st ? (Math.random() - 0.5) * st : 0; wackelY = st ? (Math.random() - 0.5) * st : 0;
    zeichneHimmel(S); zeichneLand(); zeichneFackeln(); zeichneVolk(); zeichneBlaeser(S);
    if (S.W.oben && BAND.oben.da > 0.02 && !BAND.unten.riss) { const y0 = Y(BAND.oben.h - 0.12), y1 = Y(BAND.unten.h - 0.12), b = bandHalb(); flaeche([X(V.cx - b), y0, X(V.cx + b), y0, X(V.cx + b), y1, X(V.cx - b), y1], fa(hellAuf(P.hO) > 0.72 ? P.so : WEISS, 0.2 * BAND.oben.da)); }
    zeichnePfosten(S); zeichneBand(BAND.unten, false); zeichneBand(BAND.oben, true);
    zeichneGeister();
    zeichneSchatten(POSE.x, POSE.y, POSE.w, POSE.g); if (POSE.q) zeichneSchatten(POSE.qx, POSE.qy, POSE.qw, 1);
    const mitPartner = Math.abs(partner.x - V.cx) < halbBreit() + 1.5 && Math.abs(partner.x) < 6.5;
    if (mitPartner) { zeichneFigur(partner, "gast"); }
    if (POSE.q) { zeichneTuch(tuchG); zeichneStock(POSE.qx, POSE.qy, POSE.qw, 1); }
    if (mitPartner) zeichneArm(partner, "gast", S.Q && S.Q.da && S.Q.warte > 0 ? POSE.qw : null, false);
    zeichneFigur(figur, "eigen");
    zeichneSchweif(S);
    zeichneTuch(tuchE); zeichneStock(POSE.x, POSE.y, POSE.w, POSE.g);
    zeichneArm(figur, "eigen", S.haelt === "eigen" ? POSE.w : S.haelt ? POSE.qw : null, !S.haelt && S.zu > 0);
    zeichneTonRing(S);
    zeichneDohlen(S); zeichneBoee(); zeichneTeile(); zeichneGras(); zeichneSchnee(letzteDt);
    zeichneRandPfeil(S); zeichnePops(); zeichneHinweis(S); zeichneKarte(S); zeichneAnsage();
    if (bild.ok) { abschicken(); gl.bindVertexArray(null); }
  }

  // ---------------------------------------------------------------------------
  // Was geschah
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    const still = Boolean(state.demo);
    for (const e of S.ereignis) {
      if (e.art === "wurf") {
        const k = clamp(e.v / 15, 0.2, 1.25);
        ton("fahnenschwinger.schnalz", { hoehe: e.speer ? 1.5 : 0.8 + 0.35 * k, laut: 0.35 + 0.6 * k }, 0);
        // Wie hoch wird sie steigen? Der Blick geht gleich mit.
        const F1 = pilot.voraus(S, S.F, S.F); state.hochVoraus = F1.hoch;
        state.drehZahl.n = 0; state.drehZahl.fertig = false;
        if (state.phase === "spiel") kids()?.vibrate?.(6);
        if (S.dohlen.length) ton("fahnenschwinger.dohle", { laut: 0.75 }, 0);
        if (e.speer) for (let i = 0; i < 14; i += 1) teil("blatt", e.x, e.y, (Math.random() - 0.5) * 3, 5 + Math.random() * 9, 0.6, 0.09, WEISS);
        for (let i = 0; i < 5; i += 1) teil("blatt", S.hx, S.hy, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, 0.5, 0.06, WEISS);
      } else if (e.art === "halbe") {
        state.drehZahl.n = e.viele; state.drehZahl.t0 = state.zeit;
        ton("fahnenschwinger.dreh", { hoehe: Math.pow(2, Math.min(24, e.viele * 1.0) / 12) * 0.8, laut: 0.4 + Math.min(0.4, e.viele * 0.04) }, 30);
      } else if (e.art === "ueber") {
        bandStoss(BAND.unten, e.x, Math.min(9, 4 + S.F.vy * 0.4)); state.jubel = Math.max(state.jubel, 0.5);
        ton("fahnenschwinger.band", { hoehe: Math.pow(2, stufeVon(S.n) * 2 / 12), laut: 0.6 }, 0);
        for (let i = 0; i < 9; i += 1) teil("blatt", e.x + (Math.random() - 0.5) * 1.6, e.y, (Math.random() - 0.5) * 4, 1.5 + Math.random() * 4, 0.9, 0.08, i % 2 ? P.ba : P.he);
      } else if (e.art === "scheitel") {
        if (S.flug?.ueber) {
          state.jubel = 1; const k = clamp((e.y - S.W.h) / 5, 0, 1);
          ton("fahnenschwinger.ahh", { laut: 0.4 + 0.5 * k, hoehe: 0.94 + 0.14 * k }, 0);
          if (P.fa > 0.5 && !still) { feuerwerk(e.x + (Math.random() - 0.5) * 5, e.y + 1.5, [ROT, GOLD, [0.5, 0.8, 1], WEISS][S.n % 4]); }
        }
      } else if (e.art === "entfaltet") {
        ton("fahnenschwinger.schnalz", { hoehe: 0.62, laut: 1 }, 0); state.stoss = Math.max(state.stoss, 0.35); teil("ring", e.x, e.y, 0, 0, 0.5, 0.6, P.he);
      } else if (e.art === "fang") {
        versatz.fx = e.dx; versatz.fy = e.dy; versatz.k = 22;
        ton("fahnenschwinger.griff", { hoehe: 0.92 + Math.random() * 0.16, laut: 0.9 }, 0);
        if (state.phase === "spiel") kids()?.vibrate?.(e.knauf ? 18 : 10);
        state.halt = e.knauf && !ruhig() ? 0.05 : 0;
        teil("ring", e.x, e.y, 0, 0, 0.28, 0.16, e.knauf ? GOLD : P.he);
        for (let i = 0; i < (e.knauf ? 14 : 6); i += 1) { const w = Math.random() * TAU, v = 2 + Math.random() * 3; teil(e.knauf ? "funke" : "blatt", e.x, e.y, Math.cos(w) * v, Math.sin(w) * v, 0.45, e.knauf ? 0.035 : 0.05, e.knauf ? GOLD : WEISS); }
        if (e.knauf && !e.gast) ton("fahnenschwinger.knauf", { laut: 0.7 }, 0);
      } else if (e.art === "punkte") {
        if (e.was === "drehung") { pop(`+${e.wert}`, e.x + (e.x > 0 ? -0.95 : 0.95), e.y + 0.5, 30 + Math.min(16, e.wert * 1.4), WEISS); if (state.drehZahl.n && !state.drehZahl.fertig) state.drehZahl.fertig = state.zeit; }
        else pop(`+${e.wert}`, e.x + (e.was === "knauf" ? 0.75 : 0), e.y + 0.5, 28, GOLD);
      } else if (e.art === "weiter") {
        if (e.akt) { ton("fahnenschwinger.akt", { laut: 0.8 }, 0); state.jubel = 1; if (!still) for (let i = 0; i < 26; i += 1) teil("blatt", S.hx + (Math.random() - 0.5) * 5, S.hy + 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, 1.5, 0.1, i % 3 ? WEISS : GOLD); }
        ansageNeu(S);
      } else if (e.art === "gelb") {
        karteT = state.zeit; state.stoss = Math.max(state.stoss, 0.55);
        const B = e.warum === "hoch" ? BAND.oben : BAND.unten;
        if (e.warum === "tief" || e.warum === "hoch") { B.riss = 0.001; B.rx = S.F.x; ton("fahnenschwinger.riss", { laut: 0.9 }, 0); } else if (e.warum === "ton") ton("fahnenschwinger.riss", { laut: 0.6, hoehe: 0.6 }, 0);
        if (e.viele < 2) ansagen({ tief: "Verwarnung: unter dem Band", hoch: "Verwarnung: zu hoch", ton: "Verwarnung: Der Ton ist aus", boden: "Verwarnung: am Boden" }[e.warum], 2, GOLD);
      } else if (e.art === "dohle") {
        ton("fahnenschwinger.dohle", { hoehe: 1.25, laut: 1 }, 0); state.stoss = Math.max(state.stoss, 0.3);
        for (let i = 0; i < 9; i += 1) teil("blatt", e.x, e.y, (Math.random() - 0.5) * 4 + e.dir * 2, Math.random() * 3, 1, 0.07, SCHWARZ);
      } else if (e.art === "tuch") { ton("fahnenschwinger.schnalz", { hoehe: 0.55, laut: 0.35 }, 0); for (let i = 0; i < 4; i += 1) teil("blatt", e.x, e.y, (Math.random() - 0.5) * 3, Math.random() * 2, 0.35, 0.05, ROT); }
      else if (e.art === "zuwurf") ton("fahnenschwinger.ruf", { laut: 0.9 }, 0);
      else if (e.art === "zurueck") ton("fahnenschwinger.schnalz", { hoehe: 1.1, laut: 0.6 }, 0);
      else if (e.art === "daheim") ton("fahnenschwinger.griff", { hoehe: 1.2, laut: 0.35 }, 0);
      else if (e.art === "gastboden") ton("fahnenschwinger.boden", { hoehe: 1.3, laut: 0.35 }, 0);
      else if (e.art === "boden") {
        ton("fahnenschwinger.boden", { laut: 1 }, 0); state.stoss = 1;
        for (let i = 0; i < 26; i += 1) teil("blatt", e.x + (Math.random() - 0.5) * 2, 0.05, (Math.random() - 0.5) * 7, 2 + Math.random() * 5, 0.8, 0.09, i % 2 ? P.v : P.mL);
        teil("ring", e.x, 0.1, 0, 0, 0.5, 0.5, P.he);
      } else if (e.art === "aufgehoben") {
        // Er hebt sie auf: Das Bild holt sie weich in die Hand.
        versatz.fx = e.dx; versatz.fy = e.dy; versatz.k = 6; state.drehZahl.n = 0;
      } else if (e.art === "aus") schlussBild(S, e.grund);
    }
  }
  function ansageNeu(S) {
    for (const a of S.W.art.split(" ")) if (a && ANSAGEN[a] && !state.angesagt.has(a)) { state.angesagt.add(a); ansagen(ANSAGEN[a]); return; }
  }

  // ---------------------------------------------------------------------------
  // Der Schluss
  // ---------------------------------------------------------------------------
  // Alles hält inne: Das Band ist gerissen oder die Seide liegt im Gras.
  function schlussBild(S, grund, nurBild = false) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return;
    // In der Aufzeichnung steht, dass hier Schluss war (c, 64).
    if (state.phase === "spiel") { state.ort = { ...state.ort, c: state.probe | K.ENDE }; gegner?.takt(state.punkte, state.ort); }
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms; state.grund = grund; state.ansage = null; state.halt = 0;
    state.drehZahl.fertig = state.drehZahl.fertig || state.zeit;
    const text = { tief: "Zweite Verwarnung", "tief-boden": "Zu tief – und am Boden", hoch: "Zweite Verwarnung", ton: "Zweite Verwarnung" }[grund];
    if (text) ansagen(text, 1.6, GOLD);
    if (nurBild || state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]);
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // finger: der Zeiger, der hält. neu: aufgesetzt, der Kern weiss es noch nicht.
  const finger = { id: null, an: false, neu: false, rest: 0, x: 0, y: 0 };
  const tasten = { links: false, rechts: false, hoch: false, tief: false, leer: false, a: 0, mx: 0, my: 0, da: false };

  // Die Eingabe für einen Schritt. Der Ort gilt für eine ganze Probe (drei
  // Schritte), Loslassen sofort; ein kurzer Tipper zählt eine Probe lang.
  function eingabe(S) {
    const E = state.ein;
    if (state.autopilot) { const h = pilot.hand(S, state.autopilot); if (S.tick % K.EIN === 0) { E.x = h.x; E.y = h.y; } E.an = h.an; state.ziel.x = h.x / 100; state.ziel.y = h.y / 100; return E; }
    const anfang = S.tick % K.EIN === 0;
    if (anfang) { E.x = Math.round(clamp(state.ziel.x, -K.HX, K.HX) * 100); E.y = Math.round(clamp(state.ziel.y, K.HY0, K.HY1) * 100); }
    let an = finger.an;
    if (finger.neu) {
      if (S.haelt && S.an && S.begonnen) finger.neu = false;
      else if (anfang && (!S.an || !S.begonnen)) { finger.neu = false; finger.rest = K.EIN; an = true; } else an = false;
    }
    if (finger.rest > 0) { finger.rest -= 1; an = true; }
    E.an = an;
    return E;
  }

  function schrittTun(S, ein) {
    vorMerken(S);
    kern.schritt(S, ein);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }

  function spielTakt(dt) {
    const S = state.S;
    if (state.halt > 0) { state.halt -= dt; return; }
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const E = eingabe(S), i = S.tick % K.EIN;
      if (i === 0) state.probe = 0;
      if (E.an) state.probe |= 1 << i;
      state.ort = { a: E.x, b: E.y, c: state.probe };
      schrittTun(S, E);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) gegner?.takt(state.punkte, state.ort);
    }
    if (S.aus) state.rest = 0;
  }

  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist er erst im Abendglühen.
  const DEMO_SAATEN = [9, 18, 26, 27], DEMO_S = 34, demoDa = (S) => S.n >= 15 && S.haelt;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { const h = pilot.hand(D.S, D.p); D.S.kreis = clamp(D.S.kreis, -7, 7); return h; }   // gezeigt wird nur, was der Satz erklärt
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length;
    const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919)));
    const D = state.demo = { S, p: pilot.pilotNeu({ zeit: 0, pause: 0.25, runden: 1, takt: 2.2, mut: 1.4, saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) kern.schritt(S, demoSchritt(D));
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; lichtSofort(S.W.akt);
    vorMerken(S); BAND.unten.riss = 0; BAND.oben.riss = 0; tuchE.da = false; schweif.n = 0;
  }
  function demoTakt(dt) {
    const D = state.demo;
    if (!D) { demoNeu(); return; }
    D.rest = Math.min(D.rest + dt * 1000, 200);
    while (D.rest >= K.TAKT_MS) {
      D.rest -= K.TAKT_MS;
      const h = demoSchritt(D);
      vorMerken(D.S);
      kern.schritt(D.S, h);
      ereignisse(D.S);
      if (!state.demo || D.S.tick > D.bis) { demoNeu(); return; }
    }
  }

  // Die Tasten bewegen die Hand; mit der Leertaste schwingt er im Kreis und
  // wirft beim Loslassen. Fliegt sie, greift die Leertaste zu.
  function tastenTakt(dt) {
    if (!tasten.da || state.phase !== "spiel" || state.endet) return;
    const S = state.S, v = S.haelt ? 3.4 : 5.6;
    const x = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0), y = (tasten.hoch ? 1 : 0) - (tasten.tief ? 1 : 0);
    if (S.haelt && tasten.leer && finger.an) {
      if (!tasten.a) { tasten.mx = state.ziel.x; tasten.my = clamp(state.ziel.y, 1.5, 1.9); tasten.seit = 0; }
      tasten.seit += dt; tasten.a += dt * TAU * 2.05 * clamp(0.45 + tasten.seit * 1.1, 0, 1);
      tasten.mx = clamp(tasten.mx + x * dt * 1.6, -3, 3);
      state.ziel.x = tasten.mx + 0.4 * Math.sin(tasten.a); state.ziel.y = tasten.my + 0.4 * (1 - Math.cos(tasten.a));
      return;
    }
    tasten.a = 0;
    state.ziel.x = clamp(state.ziel.x + x * v * dt, -K.HX, K.HX); state.ziel.y = clamp(state.ziel.y + y * v * dt, K.HY0, K.HY1);
  }

  function nebenbei(dt) {
    const S = lauf(); if (!S) return;
    state.stoss = Math.max(0, state.stoss - dt * 2.8);
    state.jubel = Math.max(0, state.jubel - dt * 0.75);
    lichtTakt(dt, S.W.akt);
    // Wind und Böen, wie sie im Bild wehen.
    const w = S.aus ? S.W.wind : kern.windBei(S); windBild = naeher(windBild, w, dt * 4); wolkenWeg += (0.35 + windBild) * dt;
    boeeTakt(S); boeeKommt = naeher(boeeKommt, bo.an ? 1 : 0, dt * 6);
    blickTakt(dt);
    posenTakt(dt);
    tuecherTakt(state.halt > 0 ? 0.002 : dt);
    bandTakt(dt, S);
    figurTakt(figur, dt, POSE.hx, POSE.hy);
    // Der zweite Schwinger wartet am Rand und geht wieder.
    const z = S.W.zuwurf, da = z && !S.aus, px = da ? z * K.ZX : (partner.x >= 0 ? 1 : -1) * 7.5;
    if (da && Math.abs(partner.x) > 6.4) { partner.x = z * 6.4; partner.fuss[0] = partner.x - 0.16; partner.fuss[1] = partner.x + 0.16; }
    const Q = S.Q, haelt = Q && Q.da && Q.warte > 0;
    partner.hx = haelt ? POSE.qx - Math.cos(POSE.qw) * (K.S - 0.5) : partner.x - z * 0.4; partner.hy = haelt ? POSE.qy - Math.sin(POSE.qw) * (K.S - 0.5) : 1.9;
    { const hx = partner.hx, hy = partner.hy; figurTakt(partner, dt, px - z * 0.3, 1.7); partner.hx = hx; partner.hy = hy; partner.blick = -z || 1; }
    teileTakt(dt);
    motivTakt();
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { tastenTakt(dt); spielTakt(dt); }
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, state.ort); }
    nebenbei(dt);
    klangTakt();
    letzteDt = dt;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const roh = (now - last) / 1000, dt = clamp(roh, 0, 0.05);
    last = now;
    gueteTakt(roh);
    messen();
    takt(dt);
    zeichnen();
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird mit weniger
  // Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sek) {
    if (view.fest || sek > 0.2) return;
    if (sek > 0.027) view.langsam += sek; else view.langsam = Math.max(0, view.langsam - sek * 0.5);
    if (sek < 0.0185) view.schnell += sek; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) neu = Math.max(0.5, view.guete - 0.15); else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und Schritt für Schritt entsteht derselbe Lauf neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.demo = null; effekteLeeren(); vorMerken(state.S); tuchE.da = false; lichtSofort(0);
    state.phase = "zuschauen"; state.neuling = false; state.probe = -1;
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const L = zuschauer?.lauf, S = state.S;
    if (!L?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), L.dauer), breit = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      // Die Probe am Ende dieser drei Schritte sagt, wo der Finger in ihnen war.
      const i = S.tick % K.EIN;
      if (i === 0 || state.probe < 0) {
        const o = L.ort(Math.min(((S.tick - i) / K.EIN + 1) * breit, L.dauer));
        state.probe = o ? Math.round(o.c) || 0 : 0;
        if (o) { state.ein.x = Math.round(o.a); state.ein.y = Math.round(o.b); }
      }
      state.ein.an = Boolean(state.probe >> i & 1);
      schrittTun(S, state.ein);
      n += 1;
      if (!S.aus && i === K.EIN - 1 && state.probe & K.ENDE) { S.ereignis.length = 0; kern.ende(S, "aus"); ereignisse(S); }
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald man aufsetzt – die Hand hält die Fahne schon –,
  // oder im Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.demo = null; state.rest = 0; state.probe = 0; state.halt = 0; lichtSofort(0);
    effekteLeeren();
    state.ziel.x = state.S.hx; state.ziel.y = state.S.hy;
    vorMerken(state.S);
    versatz.x = versatz.y = versatz.fx = versatz.fy = 0;
    BAND.unten.riss = 0; BAND.oben.riss = 0; BAND.oben.da = 0;
    schweif.n = 0; state.jubel = 0.6;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, halt: 0, probe: 0, hochVoraus: 0,
      ort: { a: 0, b: 190, c: 0 }, stoss: 0, jubel: 0, ansage: null, angesagt: new Set(),
    });
    Object.assign(state.ein, { x: 0, y: 190, an: false }); Object.assign(state.ziel, { x: 0, y: 1.9 });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    Object.assign(finger, { id: null, an: false, neu: false, rest: 0 });
    Object.assign(tasten, { links: false, rechts: false, hoch: false, tief: false, leer: false, a: 0, da: false });
    effekteLeeren(); karteT = -9;
    Object.assign(BAND.unten, bandNeu()); Object.assign(BAND.oben, bandNeu());
    Object.assign(figur, figurNeu(0)); partner.x = 7.5; windBild = 0;
    lichtSofort(0); tuchE.motiv = tuchE.neu = 0; tuchE.welle = 1.2; tuchE.da = false;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt fah-prompt", "");
    if (!canvas) grafikStarten();
    const platz = shell.el("div", "fah-platz");
    feld = shell.el("div", "fah-feld");
    feld.append(canvas, flach);
    platz.append(feld);
    shell.play.append(promptEl, platz);
    view.cssW = 0; view.cssH = 0; sicherPx = null;
    messen();
    promptSetzen();
    demoNeu();
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Halten, hinaufschwingen, loslassen – über das Band. Dann am Griff wieder fangen!"
      : "Mit der Maus halten, hinaufschwingen, loslassen – über das Band. Dann am Griff wieder fangen!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const el = host.querySelector(".cm-result-score");
    if (!el) return;
    if (ruhig() || ziel <= 1) { el.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now();
    el.textContent = "0";
    const weiter = (now) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      el.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(weiter);
    };
    window.requestAnimationFrame(weiter);
  }

  const GRUND_TEXT = {
    boden: "Die Fahne lag am Boden",
    "tief-boden": "Zu tief geworfen, und am Boden",
    tief: "Zweimal unter dem Band",
    hoch: "Zu hoch geworfen",
    ton: "Der Ton war zu Ende",
    aus: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    Object.assign(finger, { id: null, an: false, neu: false, rest: 0 });
    const punkte = state.punkte, S = state.S;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + ENDE_MS); gegner?.takt(punkte, state.ort); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam.
    const komma = (v) => v.toFixed(1).replace(".", ",");
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: S.n ? [
        { was: S.n === 1 ? "1 Wurf" : `${S.n} Würfe`, punkte: S.n },
        S.drehungen ? { was: S.drehungen === 1 ? "1 halbe Drehung" : `${S.drehungen} halbe Drehungen`, punkte: S.drehungen } : null,
        S.knauf ? { was: S.knauf === 1 ? "1-mal am Knauf" : `${S.knauf}-mal am Knauf`, mal: `× ${K.BONUS}`, punkte: S.knauf * K.BONUS } : null,
        S.gaeste ? { was: S.gaeste === 1 ? "1 Zuwurf" : `${S.gaeste} Zuwürfe`, mal: `× ${K.ZUWURF}`, punkte: S.gaeste * K.ZUWURF } : null,
      ].filter(Boolean) : null,
      detail: [GRUND_TEXT[state.grund] || "", S.hoechste > 0 ? `${komma(S.hoechste)} m hoch` : "", `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Fahnenschwinger",
    area: "geschwindigkeit",
    accent: "#E3001B",
    accentDark: "#8f0a18",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "flagThrow", fassung: "f1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "flagThrow", host, art: "tempo", fassung: "f1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Hält die Hand die Fahne, folgt sie jeder Bewegung des Fingers – egal, wo er
  // aufliegt. Ist sie leer, ist sie dort, wo der Finger (oder die Maus) ist.
  function weltOrt(event) {
    const r = (bild.ok ? canvas : flach).getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top;
    return { x: (x - view.cssW / 2) / V.s + V.cx, y: (V.oy - y) / V.s };
  }
  function zielFrei(event) { const o = weltOrt(event); state.ziel.x = clamp(o.x, -K.HX, K.HX); state.ziel.y = clamp(o.y, K.HY0, K.HY1); }
  const spielbar = () => state.phase === "spiel" && !state.endet && !state.autopilot;

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (state.phase === "bereit") { if (shell.live) return; losGehts(); }
    const S = state.S;
    // Ein zweiter Finger zählt nur, wenn die Hand leer ist: Dann greift er zu.
    if (finger.an && S.haelt) return;
    finger.id = event.pointerId; finger.an = true; finger.neu = true; finger.x = event.clientX; finger.y = event.clientY; finger.maus = event.pointerType === "mouse";
    tasten.da = false;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    if (!S.haelt && spielbar()) zielFrei(event);
  });
  host.addEventListener("pointermove", (event) => {
    if (!spielbar()) return;
    const S = state.S;
    if (finger.id !== event.pointerId) {
      // Die Maus ohne Taste: Die leere Hand geht mit, damit man sieht, wo sie greift.
      if (event.pointerType === "mouse" && !finger.an && !S.haelt) { tasten.da = false; zielFrei(event); }
      return;
    }
    if (!S.haelt) zielFrei(event);
    else {
      state.ziel.x = clamp(state.ziel.x + (event.clientX - finger.x) / V.s, -K.HX, K.HX);
      state.ziel.y = clamp(state.ziel.y - (event.clientY - finger.y) / V.s, K.HY0, K.HY1);
    }
    finger.x = event.clientX; finger.y = event.clientY;
  });
  const abgesetzt = (event) => { if (event.pointerId !== finger.id) return; finger.id = null; finger.an = false; };
  window.addEventListener("pointerup", abgesetzt);
  window.addEventListener("pointercancel", abgesetzt);
  window.addEventListener("blur", () => { finger.id = null; if (!tasten.leer) finger.an = false; tasten.links = tasten.rechts = tasten.hoch = tasten.tief = false; });

  const TASTE = { ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts", ArrowUp: "hoch", w: "hoch", W: "hoch", ArrowDown: "tief", s: "tief", S: "tief", " ": "leer" };
  document.addEventListener("keydown", (event) => {
    const t = TASTE[event.key];
    if (!t && event.key !== "Enter") return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (!t) return;
    tasten.da = true; tasten[t] = true;
    if (t === "leer" && finger.id === null) { finger.an = true; finger.neu = true; tasten.a = 0; }
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTE[event.key]; if (!t) return;
    tasten[t] = false;
    if (t === "leer" && finger.id === null) finger.an = false;
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Würfe – für die Prüfung «dieselbe Welt».
  function kursText(n = 30) {
    const z = (v) => Math.round(v * 100) / 100, raus = [];
    for (let k = 0; k <= n; k += 1) {
      const W = kern.wurf(state.S.welt, k);
      raus.push([k, W.art || "ruhig", z(W.h), z(W.oben), z(W.wind), W.zuwurf, W.boeen.map((b) => `${z(b.t)}/${z(b.d)}/${z(b.v)}`).join(","), W.dohlen.map((d) => `${z(d.x)}/${z(d.v)}`).join(",")].join(" "));
    }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFahnenschwinger = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, blick: V, bild, akte: AKTE, pose: POSE, tuch: tuchE,
    // Wo ein Punkt des Platzes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x), y: Y(y) }),
    // Der eingebaute Pilot spielt (true, oder { zeit, ort, … saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
