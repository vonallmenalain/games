/*
 * kreisel.js – Kreisel
 * ---------------------------------------------------------------------------
 * Ein Tipp, und das vorderste Fahrzeug fährt in den Kreisverkehr. Wer drin ist,
 * hat Vortritt: Kommt einer nicht mehr durch, kracht es. Jedes Fahrzeug zählt so
 * viel, wie gerade kreisen (es selbst dazu). Die Tafel auf der Insel zählt mit,
 * «6/8», und mit jedem brennt eine Laterne mehr. Sind alle da, ist der Kreisel
 * voll: Jedes darin zählt noch einmal fünffach, und alle fahren hinaus. Warten
 * hilft nicht: Steht die Schlange gut vier Sekunden auf dem Fussgängerstreifen,
 * ist auch Schluss.
 *
 * Nach 24, 50 und 76 Sekunden räumen die Bauarbeiter eine weitere Einfahrt frei;
 * dann zählt, auf welche Strasse man tippt. Unterwegs kommen Töffli, Traktor,
 * Cabrio, Lastwagen, Velogruppe, Postauto, Krankenwagen (rasch hinein: +20), eine
 * Hochzeit und eine Kuhherde dazu, jedes mit eigenem Tempo und eigener Länge,
 * und dazu Regen und Schnee (längere Bremswege), Abend und Nacht.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 */
(() => {
  "use strict";

  // KERN-ANFANG (die Prüfungen lesen den Kern von hier bis KERN-ENDE und
  // rechnen damit ohne Browser)
  const kern = (() => {
    const TAKT_MS = 1000 / 60, HZ = 60, DT = 1 / HZ;
    const PI = 3.141592653589793, TAU = 2 * PI;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const wurzel = Math.sqrt;
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Der Winkel eines Pfeils (wie atan2), auf etwa 0,0001 genau, überall gleich.
    function winkel(y, x) {
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; if (ax + ay === 0) return 0;
      const q = ax > ay ? ay / ax : ax / ay, s = q * q;
      let w = q * (0.99997726 + s * (-0.33262347 + s * (0.19354346 + s * (-0.11643287 + s * (0.05265332 - 0.01172120 * s)))));
      if (ay > ax) w = PI / 2 - w; if (x < 0) w = PI - w; return y < 0 ? -w : w;
    }
    // Der Unterschied zweier Winkel, −PI bis PI
    const dreh = (a, b) => { const d = a - b; return d - TAU * Math.floor(d / TAU + 0.5); };
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Die Handlungen (0 bis 7). START und SCHLUSS gehören dem Gerüst.
    const TU = { START: 0, LOS: 1, SCHLUSS: 7 };

    // -----------------------------------------------------------------------
    // Der Kreisel. Eine Einheit ist ein Kleinwagen. Winkel zählen im
    // Gegenuhrzeigersinn, y zeigt nach oben. Vier Arme zeigen in die Ecken:
    //   0 unten rechts · 1 oben rechts · 2 oben links · 3 unten links
    // Jeder Arm hat rechts seine Einfahrt und links davon seine Ausfahrt. Wo
    // ein Fahrzeug ist, sagt eine einzige Zahl, s: der Weg seiner Nase.
    //   s < 0        es wartet oder rollt heran (0: Nase an der Linie)
    //   0 bis EIN    der Bogen hinein; ab KREUZ ist die Nase in der Bahn
    //   danach       der Kreis, so weit wie weg sagt, dann die Ausfahrt
    // -----------------------------------------------------------------------
    const GRAD = PI / 180, ALPHA = 35 * GRAD, BETA = PI / 2 - ALPHA;
    const K = {
      TAKT_MS,
      R: 2.95,               // Mitte der Fahrbahn
      SPUR: 1.2,             // Breite der Fahrbahn
      LINIE: 3.78,           // so weit von der Mitte liegt die Haltelinie
      BOGEN: 2.4,            // Halbmesser der Ein- und Ausfahrten
      ZEBRA: 5.7, ZEBRA_B: 0.95, // wo hinter der Linie der Fussgängerstreifen anfängt, und wie breit er ist
      GEDULD: 270,           // so lange (Schritte) darf jemand darauf stehen
      HER: 13,               // so weit hinter der Linie tauchen Fahrzeuge auf
      LUFT: 0.2,             // Abstand in der Schlange
      SCHLANGE: 3.3,         // ist sie kürzer, kommt gleich jemand nach
      BONUS: 5,              // voller Kreisel: so viel je Fahrzeug
      RETTUNG: 20, RETTUNG_S: 600, // Krankenwagen: Punkte, und so lange wartet der Patient
      ZIEL: [8, 9, 10, 11, 12], // so viele machen ihn voll, beim ersten, zweiten … Mal
      FOLGE: [0, 2, 3, 1],   // in dieser Reihenfolge gehen die Einfahrten auf
      AUF: [0, 24, 50, 76],  // Sekunden
      BAU: 4,                // so lange vorher sind die Bauarbeiter da
    };
    const sa = sinus(ALPHA), ca = cosinus(ALPHA), U0 = K.R * ca + K.BOGEN * sinus(BETA), XE = K.R * sa - K.BOGEN * (1 - cosinus(BETA)), BOGEN_L = K.BOGEN * BETA, UMFANG = TAU * K.R;
    // Der Bogen hinein, t ab seinem Anfang: [nach aussen entlang dem Arm, quer dazu]
    const bogenU = (t) => (t < 0 ? U0 - t : U0 - K.BOGEN * sinus(t / K.BOGEN)), bogenW = (t) => (t < 0 ? XE : XE + K.BOGEN * (1 - cosinus(t / K.BOGEN)));
    function wo(radius) { let a = 0, b = BOGEN_L; for (let i = 0; i < 40; i += 1) { const m = (a + b) / 2; if (laenge(bogenU(m), bogenW(m)) > radius) a = m; else b = m; } return a; }
    const T_LINIE = wo(K.LINIE), EIN = BOGEN_L - T_LINIE, KREUZ = wo(3.42) - T_LINIE;
    const achse = (e) => (e * 90 - 45) * GRAD;
    const modU = (q) => q - UMFANG * Math.floor(q / UMFANG);
    // Wo auf dem Kreis (als Weg auf seiner Mittellinie) jemand auf dem Bogen ist
    const bogenQ = (e, s) => { const t = s + T_LINIE; return (achse(e) + winkel(bogenW(t), bogenU(t))) * K.R; };
    const QK = [0, 1, 2, 3].map((e) => bogenQ(e, KREUZ)), QEIN = [0, 1, 2, 3].map((e) => (achse(e) + ALPHA) * K.R);
    // So weit ist es im Kreis bis zur Ausfahrt m Viertel weiter
    const wegZu = (m) => (m * PI / 2 - 2 * ALPHA) * K.R;
    const RAUS = 11;         // danach ist es aus der Welt

    // l Länge, b Breite, v Tempo, a Beschleunigung, k der Ruck beim Anfahren,
    // teile: [vorn, hinten] je Wagenteil. Mehr unterscheidet sie nicht.
    const ARTEN = {
      auto: { l: 1, b: 0.5, v: 3.1, a: 7, k: 1.1 }, cabrio: { l: 1, b: 0.5, v: 3.7, a: 10, k: 1.5 },
      toeffli: { l: 0.66, b: 0.3, v: 2.6, a: 11, k: 1.5 },
      traktor: { l: 2.05, b: 0.58, v: 1.75, a: 2.8, k: 0.7, teile: [[0, 0.85], [0.95, 2.05]] },
      laster: { l: 2.5, b: 0.58, v: 2.7, a: 2.3, k: 0.6, teile: [[0, 1.2], [1.36, 2.5]] },
      post: { l: 1.9, b: 0.58, v: 2.9, a: 3.6, k: 0.8 },
      velos: { l: 1.7, b: 0.46, v: 1.95, a: 5, k: 1, teile: [[0, 0.5], [0.58, 1.1], [1.2, 1.7]] },
      rettung: { l: 1.3, b: 0.54, v: 3.5, a: 6, k: 1.1 },
      braut: { l: 1.05, b: 0.5, v: 2.7, a: 6, k: 1.1 }, gast: { l: 1, b: 0.5, v: 2.7, a: 6.5, k: 1.1 },
      kuehe: { l: 2.7, b: 0.56, v: 1.05, a: 3, k: 0.5, teile: [[0, 0.6], [0.7, 1.3], [1.4, 2], [2.1, 2.7]] },
    };
    // Kreise, mit denen der Zusammenstoss gerechnet wird: etwas schmaler als gemalt
    for (const a of Object.values(ARTEN)) {
      const r = a.b * 0.4, l = []; for (const [von, bis] of a.teile || [[0, a.l]]) { const n = Math.max(1, Math.ceil((bis - von - 2 * r) / (r * 1.25))); for (let i = 0; i <= n; i += 1) l.push(von + r + (bis - von - 2 * r) * i / n); }
      a.kreise = l; a.r = r;
    }
    const linie = (P, t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i += 1) if (t <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return P[P.length - 1][1]; };
    // Über die Zeit (Sekunden)
    const KURVE = {
      // Der Feierabendverkehr wird schneller
      tempo: [[0, 1.08], [15, 1.12], [40, 1.28], [70, 1.52], [110, 1.74], [170, 1.98], [260, 2.3]],
      // Alle so viele Sekunden kommt je Einfahrt jemand dazu, ob Platz ist oder nicht
      dazu: [[0, 4.1], [15, 3], [24, 2.3], [26, 3.3], [50, 2.6], [54, 3.5], [76, 3], [80, 3.8], [120, 2.9], [180, 2.3], [260, 1.7]],
    };
    // Wetter: ab wann, wie, wie gut die Reifen greifen (Bremsen, Einheiten je s²)
    // und wie schnell alle fahren
    const WETTER = [[0, "morgen", 7.6, 1], [33, "regen", 5.4, 0.96], [58, "abend", 7.6, 1], [86, "nacht", 7.6, 1], [112, "schnee", 4.3, 0.84], [142, "morgen", 7.6, 1], [166, "regen", 5.4, 0.96], [188, "nacht", 7.6, 1], [212, "schnee", 4.3, 0.84], [240, "abend", 7.6, 1]];
    // Wer wann zum ersten Mal kommt, und wie oft danach
    const PREMIERE = [[8, "toeffli"], [15, "traktor"], [21, "cabrio"], [31, "laster"], [41, "velos"], [58, "post"], [66, "rettung"], [84, "braut"], [97, "kuehe"]];
    const HAEUFIG = { auto: 11, toeffli: 2.6, cabrio: 1.5, traktor: 1.7, laster: 1.8, velos: 1.1, post: 1.4, rettung: 0.45, braut: 0.5, kuehe: 0.6 };
    const LAHM = { traktor: 1, kuehe: 1, velos: 1 };

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        f: [], nr: 0, offen: [true, false, false, false], dazu: [0, 0, 0, 0], zebra: [0, 0, 0, 0], z: [0, 1, 2, 3].map((e) => wuerfel(W.saat + e * 7727 + 1)),
        tempo: 1.08, bremse: WETTER[0][2], rutsch: 1, wetter: "morgen", wetterNr: 0, premiere: 0,
        drin: 0, leer: true, soll: K.ZIEL[0], voll: 0, rein: 0, hoechst: 0, gerettet: 0,
        teile: { fahrt: 0, voll: 0, rettung: 0 }, unfall: null, probe: false,
      };
      S.dazu[0] = Math.round(HZ * linie(KURVE.dazu, 0));
      for (let i = 0; i < 3; i += 1) { const v = neu(S, 0, "auto"); v.s = v.ps = -i * (1 + K.LUFT); v.v = 0; }
      return S;
    }
    // Ein Fahrzeug taucht am Ende der Strasse auf.
    function neu(S, e, art) {
      const A = ARTEN[art], z = S.z[e], q = z(); let m = LAHM[art] ? 2 + Math.floor(q * 2.6) : q < 0.2 ? 4 : q < 0.48 ? 5 : q < 0.8 ? 6 : 7;
      const v = { nr: S.nr, art, e, m, weg: wegZu(m), farbe: Math.floor(z() * 840), eile: 0.93 + 0.14 * z(), s: -K.HER, ps: -K.HER, v: 4, ph: 0, l: A.l, frei: 0, wart: 0, ab: 0, brems: 0, zug: 0, hq: 0, nq: 0, ue: 0, da: S.tick };
      S.nr += 1; S.f.push(v); return v;
    }
    // Wer wartet hier (vorderster zuerst)?
    const wartende = (S, e) => S.f.filter((v) => v.e === e && v.ph === 0);
    const schlangeL = (S, e) => { let l = 0; for (const v of S.f) if (v.e === e && v.ph === 0) l += v.l + K.LUFT; return l; };
    function wer(S, e, l) {
      const t = S.tick / HZ, z = S.z[e], platz = (a) => l + ARTEN[a].l * (a === "braut" ? 3 : 1) < K.ZEBRA - 0.3;
      if (S.premiere < PREMIERE.length && t >= PREMIERE[S.premiere][0]) { const a = PREMIERE[S.premiere][1]; if (platz(a)) { S.premiere += 1; return a; } }
      let summe = HAEUFIG.auto, w = z(); for (let i = 0; i < S.premiere; i += 1) summe += HAEUFIG[PREMIERE[i][1]];
      w *= summe; for (let i = 0; i < S.premiere; i += 1) { const a = PREMIERE[i][1]; w -= HAEUFIG[a]; if (w < 0) return platz(a) ? a : "auto"; } return "auto";
    }
    function nachschub(S, e) {
      S.dazu[e] -= 1; const l = schlangeL(S, e); if (S.dazu[e] > 0 && l >= K.SCHLANGE) return;
      for (const v of S.f) if (v.e === e && v.s < 1 && v.s - v.l < -K.HER + 0.3) return;
      if (S.dazu[e] <= 0) S.dazu[e] = Math.round(HZ * linie(KURVE.dazu, S.tick / HZ) * (0.85 + 0.3 * S.z[e]()));
      const art = wer(S, e, l), v = neu(S, e, art); S.ereignis.push({ art: "kommt", was: art, e, nr: v.nr });
      // Die Hochzeit: drei Wagen, ein Tipp
      if (art === "braut") { v.zug = v.nr; for (let i = 1; i < 3; i += 1) { const u = neu(S, e, "gast"); u.s = u.ps = v.s - i * 1.25; u.m = v.m; u.eile = v.eile; u.weg = v.weg; u.zug = v.nr; } }
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    // LOS, p die Einfahrt: Wer dort zuvorderst steht, fährt. Noch ein Tipp, und
    // der nächste rollt gleich hinterher, ohne anzuhalten.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.LOS) {
        if (!(p >= 0 && p < 4) || !S.offen[p]) return false;
        let v = null; for (const u of S.f) if (u.e === p && u.ph === 0 && (!v || u.s > v.s)) v = u; if (!v || v.s < -3) return false;
        for (const u of S.f) if (u === v || (v.zug && u.zug === v.zug)) { u.ph = 1; u.ab = S.tick; } const A = ARTEN[v.art]; v.v = Math.max(v.v, A.k * S.tempo);
        S.ereignis.push({ art: "los", nr: v.nr, was: v.art, e: p }); return true;
      }
      return false;
    }

    // So schnell darf man sein, wenn in der Entfernung g jemand mit Tempo w fährt
    const sicher = (g, w, b) => { const d = g - K.LUFT, t = 0.1 * b; return d <= 0 ? Math.max(0, w + d * 3) : wurzel(t * t + w * w + 2 * b * d) - t; };
    function bewegen(S) {
      const F = S.f, n = F.length, br = S.bremse, be = br * 0.8;
      for (const v of F) {
        v.ps = v.s; const h = v.s - v.l, aus = EIN + v.weg;
        v.ue = h - aus; v.hq = modU(h < KREUZ ? QK[v.e] : h < EIN ? bogenQ(v.e, h) : QEIN[v.e] + Math.min(h, aus) - EIN);
        v.nq = modU(v.s < KREUZ ? QK[v.e] : v.s < EIN ? bogenQ(v.e, v.s) : QEIN[v.e] + v.s - EIN);
      }
      for (let i = 0; i < n; i += 1) {
        const v = F[i], A = ARTEN[v.art]; let hoch = v.ph === 0 ? 5.2 : A.v * v.eile * S.tempo * (v.ph === 3 ? 1.2 : 1), halt = 1e9; const rest = EIN + v.weg - v.s;
        // Die Haltelinie, und wer in der eigenen Einfahrt voraus ist
        if (v.ph === 0) hoch = Math.min(hoch, sicher(K.LUFT - v.s, 0, 7));
        for (let j = 0; j < n; j += 1) {
          if (j === i) continue; const u = F[j]; let g = 1e9, hart = true, steht = false;
          if (v.ph <= 1 && u.e === v.e && u.ph <= 1) { if (u.ps <= v.ps) continue; g = u.ps - u.l - v.ps; }
          else if (v.ph === 0 || u.ph === 0 || (u.ph === 1 && u.ps < KREUZ) || (v.ph === 1 && v.ps < KREUZ - 1.2)) continue;
          else if (v.ph === 3) { if (u.ph !== 3 || (u.e + u.m - v.e - v.m) % 4 !== 0 || u.ps - EIN - u.weg <= -rest) continue; g = u.ue + rest; }
          else if (v.ph === 1 && v.ps < KREUZ) { if (u.ue > 0.35) continue; const d = modU(u.hq - QK[v.e]); if (d > 3) continue; g = d + KREUZ - v.ps; }
          else {
            let d = modU(u.hq - v.nq); if (d > UMFANG - 0.5) d -= UMFANG;
            if (u.ue > 0) { if (rest < UMFANG * 0.95 && rest - d < 0.01 && d - rest < 0.01) g = rest + u.ue; else if (u.ue < 0.35 && d < rest) g = d; else continue; }
            else if (d > rest + 0.3) continue; else g = d;
            // Wer erst hineinfährt, dem kann man nur noch davor bremsen.
            if (u.ph === 1 && v.ph === 2) { hart = false; steht = u.ps - u.l < KREUZ; }
          }
          if (g > 8) continue; const w = sicher(g, steht ? 0 : u.v, v.ph === 0 ? 7 : be); if (w < hoch) hoch = w; if (hart && g - 0.04 < halt) halt = Math.max(0, g - 0.04);
        }
        const vor = v.v; v.soll = hoch; v.halt = halt;
        v.neu = hoch > vor ? Math.min(hoch, vor + (v.ph === 0 ? 9 : A.a * S.tempo) * DT) : Math.max(hoch, vor - (v.ph === 0 ? 14 : br) * DT);
      }
      for (const v of F) { const weg = Math.min(v.neu * DT, v.halt); v.brems = v.neu < v.v - 3 * DT ? v.brems + 1 : 0; v.v = weg < v.neu * DT - 1e-9 ? weg / DT : v.neu; v.s = v.ps + weg; }
    }
    // Ein Punkt eines Fahrzeugs, s sein Weg: [x, y]
    const ORT = [0, 0];
    function ort(v, s) {
      const aus = EIN + v.weg; let w, u, q;
      if (s < EIN) { w = achse(v.e); u = bogenU(s + T_LINIE); q = bogenW(s + T_LINIE); }
      else if (s <= aus) { w = (QEIN[v.e] + s - EIN) / K.R; u = K.R; q = 0; }
      else { w = achse(v.e + v.m); const t = BOGEN_L - (s - aus); u = bogenU(t); q = -bogenW(t); }
      const c = cosinus(w), n = sinus(w); ORT[0] = u * c - q * n; ORT[1] = u * n + q * c; return ORT;
    }
    // Nur wer eben hineinfährt, kann jemanden treffen.
    const PX = [], PY = [];
    function zusammenstoss(S) {
      for (const v of S.f) {
        if (v.ph !== 1 || v.s < KREUZ - 0.3) continue; const A = ARTEN[v.art], n = A.kreise.length; for (let i = 0; i < n; i += 1) { const p = ort(v, v.s - A.kreise[i]); PX[i] = p[0]; PY[i] = p[1]; }
        for (const u of S.f) {
          if (u === v || u.ph === 0 || (u.ph === 1 && (u.e === v.e || u.s < KREUZ))) continue; const B = ARTEN[u.art], r = A.r + B.r;
          for (let j = 0; j < B.kreise.length; j += 1) {
            const p = ort(u, u.s - B.kreise[j]), x = p[0], y = p[1];
            for (let i = 0; i < n; i += 1) { const dx = x - PX[i], dy = y - PY[i]; if (dx * dx + dy * dy < r * r) { S.unfall = { wer: v.nr, mit: u.nr, was: v.art, womit: u.art, art: j === 0 && i > 0 ? "auf" : "rein", x: (x + PX[i]) / 2, y: (y + PY[i]) / 2 }; ende(S, S.unfall.art); return; } }
          }
        }
      }
    }
    // Wer jetzt im Kreis ist
    const imKreis = (S) => { let n = 0; for (const v of S.f) if (v.ph === 2) n += 1; return n; };
    function schritt(S) {
      if (S.aus) return; S.tick += 1; const t = S.tick / HZ;
            if (S.wetterNr + 1 < WETTER.length && t >= WETTER[S.wetterNr + 1][0]) { S.wetterNr += 1; S.wetter = WETTER[S.wetterNr][1]; S.ereignis.push({ art: "wetter", was: S.wetter }); }
      const ziel = WETTER[S.wetterNr]; S.bremse += clamp(ziel[2] - S.bremse, -2 * DT, 2 * DT); S.rutsch += clamp(ziel[3] - S.rutsch, -0.1 * DT, 0.1 * DT); S.tempo = linie(KURVE.tempo, t) * S.rutsch;
      if (!S.probe) for (let i = 0; i < 4; i += 1) {
        const e = K.FOLGE[i]; if (S.offen[e]) { nachschub(S, e); continue; }
        if (S.tick === (K.AUF[i] - K.BAU) * HZ) S.ereignis.push({ art: "bau", e });
        if (S.tick === K.AUF[i] * HZ) { S.offen[e] = true; S.dazu[e] = Math.round(HZ * linie(KURVE.dazu, t)); S.ereignis.push({ art: "offen", e, nr: i }); }
      }
      bewegen(S);
      for (const v of S.f) {
        if (v.ph === 0) { if (v.v < 0.3) v.wart += 1; if (v.art === "rettung" && v.s > -K.ZEBRA) { v.da2 = (v.da2 || 0) + 1; if (v.da2 === K.RETTUNG_S) S.ereignis.push({ art: "patient", nr: v.nr }); } }
        // Ganz drin: Jetzt zählt es, so viel wie jetzt Fahrzeuge kreisen.
        else if (v.ph === 1 && v.s - v.l > KREUZ + 0.3) {
          v.ph = 2; const n = imKreis(S); S.rein += 1; S.punkte += n; S.teile.fahrt += n; if (n > S.hoechst) S.hoechst = n; S.ereignis.push({ art: "drin", nr: v.nr, was: v.art, n });
          if (v.art === "rettung" && (v.da2 || 0) < K.RETTUNG_S) { S.gerettet += 1; S.punkte += K.RETTUNG; S.teile.rettung += K.RETTUNG; S.ereignis.push({ art: "gerettet", nr: v.nr, punkte: K.RETTUNG }); }
          // Erst wenn er sich nach dem letzten Mal geleert hat, kann er wieder voll werden.
          if (n >= S.soll && S.leer) { S.leer = false;
            const p = K.BONUS * n; S.voll += 1; S.punkte += p; S.teile.voll += p; S.ereignis.push({ art: "voll", nr: S.voll, n, punkte: p, x: v.nr }); S.soll = K.ZIEL[Math.min(S.voll, K.ZIEL.length - 1)];
            // Alle fahren bei der nächsten Ausfahrt hinaus: Platz für die nächsten.
            for (const u of S.f) if (u.ph === 2) { const g = u.s - EIN; let m = u.m; while (m > 1 && wegZu(m - 1) > g + 0.6) m -= 1; u.m = m; u.weg = wegZu(m); }
          }
        } else if (v.ph === 2 && v.s >= EIN + v.weg) { v.ph = 3; S.ereignis.push({ art: "raus", nr: v.nr }); }
      }
      S.drin = imKreis(S); if (S.drin <= 4) S.leer = true;
      if (S.f.length && S.f[0].s > 0 || S.tick % 8 === 0) { let weg = false; for (const v of S.f) if (v.ph === 3 && v.s > EIN + v.weg + RAUS + v.l) weg = true; if (weg) S.f = S.f.filter((v) => !(v.ph === 3 && v.s > EIN + v.weg + RAUS + v.l)); }
      zusammenstoss(S); if (S.aus || S.probe) return;
      // Steht jemand auf dem Fussgängerstreifen?
      for (let e = 0; e < 4; e += 1) {
        let auf = false; for (const v of S.f) if (v.e === e && v.ph === 0 && v.v < 0.4 && v.s > -K.ZEBRA - K.ZEBRA_B && v.s - v.l < -K.ZEBRA - 0.15) auf = true;
        if (auf) { S.zebra[e] += 1; if (S.zebra[e] === 1) S.ereignis.push({ art: "zebra", e }); if (S.zebra[e] >= K.GEDULD) { S.unfall = { e }; ende(S, "schlange"); return; } } else if (S.zebra[e] > 0) S.zebra[e] = Math.max(0, S.zebra[e] - 2);
      }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let q = 17; const mix = (z) => { q = Math.imul(q ^ Math.round(z), 16777619) >>> 0; };
      for (const v of S.f) { mix(v.nr * 8 + v.ph); mix(v.s * 1e6); mix(v.v * 1e6); mix(v.m * 1000 + v.farbe); mix(v.eile * 1e6); }
      return [S.tick, S.punkte, S.f.length, q, S.drin, S.soll, S.rein, S.nr, S.zebra[0] + S.zebra[1] * 300 + S.zebra[2] * 90000, S.zebra[3], S.premiere, Math.round(S.bremse * 1000)];
    }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. Er schaut, wer wann an der
    // Einfahrt vorbeikommt, und sucht eine Lücke, die erst in voraus Schritten
    // da ist. Was er falsch macht:
    //   streut     so weit liegt sein Tipp zeitlich daneben (Schritte)
    //   schaetzt   so weit verschätzt er sich, wann jemand da ist (Schritte)
    //   luft       so viel Platz will er davor und danach haben (Schritte)
    //   mut        so viel davon gibt er auf, wenn die Schlange lang wird (Anteil)
    //   pause      so lange braucht er bis zum nächsten Blick
    //   blind      so oft übersieht er jemanden ganz
    //   stur       rechnet jedes Fahrzeug wie einen Kleinwagen (Anteil)
    const GUETE = {
      neuling: { voraus: 22, streut: 9, schaetzt: 16, luft: 6, mut: 1, pause: 34, blind: 0.03, stur: 0.6 },
      geuebt: { voraus: 18, streut: 6, schaetzt: 9, luft: 5.5, mut: 1, pause: 22, blind: 0.006, stur: 0.15 },
      koenner: { voraus: 14, streut: 3.4, schaetzt: 5, luft: 5, mut: 0.8, pause: 14, blind: 0.001, stur: 0 },
      perfekt: { voraus: 1, streut: 0, schaetzt: 0, luft: 1.5, mut: 0, pause: 7, blind: 0, stur: 0, probe: true },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), saat: Number(o.saat) || 1, warte: 20, plan: null, e: 0, H: { a: 0, b: 0, c: 0 } }; }
    // Wie viele Schritte bis die Nase in der Bahn ist, und bis er ganz drin ist
    function anfahrt(art, tempo, s0) { const A = ARTEN[art]; let s = s0, v = A.k * tempo, n = 0, kreuz = 0; while (s < KREUZ + A.l + 0.3 && n < 400) { n += 1; v = Math.min(A.v * tempo, v + A.a * tempo * DT); s += v * DT; if (!kreuz && s >= KREUZ) kreuz = n; } return [kreuz, n]; }
    // Fester Fehler je Fahrzeug, −1 bis 1: Zweimal hinschauen macht ihn nicht kleiner.
    const irrtum = (P, nr) => { const z = wuerfel(nr * 977 + P.saat * 131 + 7); return z() + z() - 1; };
    function luecke(S, P, e, v) {
      const [kreuz] = anfahrt(irrtum(P, v.nr + 5000) * 0.5 + 0.5 < P.stur ? "auto" : v.art, S.tempo, v.s), an = P.voraus + kreuz, luft = P.luft * (1 - P.mut * clamp((schlangeL(S, e) - 4.2) / 2 + S.zebra[e] / 90, 0, 1.6)); let eng = 1e9;
      for (const u of S.f) {
        if (u === v || u.ph === 0 || u.ph === 3 || (u.ph === 1 && u.e === e)) continue; if (P.blind && irrtum(P, u.nr * 3 + v.nr) * 0.5 + 0.5 < P.blind) continue;
        const tempo = Math.max(u.v, u.ph === 1 ? ARTEN[u.art].v * S.tempo * 0.8 : 0.5), d = modU(QK[e] - (u.s < KREUZ ? QK[u.e] : u.s < EIN ? bogenQ(u.e, u.s) : QEIN[u.e] + u.s - EIN)) + (u.s < KREUZ ? KREUZ - u.s : 0), rest = EIN + u.weg - u.s;
        const nase = d / Math.max(tempo, (tempo + ARTEN[u.art].v * S.tempo) / 2) * HZ, heck = (d + u.l) / tempo * HZ, f = irrtum(P, u.nr) * P.schaetzt;
        // Steht oder fährt er gerade davor?
        const dahinter = UMFANG - d; if (dahinter < u.l + 0.1 && an < (u.l - dahinter) / tempo * HZ + luft + f) return -1;
        if (rest < d) continue;
        const halte = (tempo / (2 * S.bremse) + 0.3 / tempo) * HZ; if (an > nase - halte - luft + f && an < heck + luft + f) return -1; eng = Math.min(eng, Math.abs(nase - an), Math.abs(heck - an));
      }
      return eng;
    }
    function kopie(S) { return { ...S, f: S.f.map((v) => ({ ...v })), offen: [...S.offen], dazu: [...S.dazu], zebra: [...S.zebra], teile: { ...S.teile }, ereignis: [], probe: true }; }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      if (P.plan && S.tick >= P.plan.t) { const e = P.plan.e; P.plan = null; return [{ art: TU.LOS, p: e }]; }
      if (P.plan) return [];
      if (P.warte > 0) { P.warte -= 1; return []; }
      // Die längste Schlange zuerst, die anderen danach
      const l = []; for (let e = 0; e < 4; e += 1) if (S.offen[e]) { let v = null; for (const u of S.f) if (u.e === e && u.ph === 0 && (!v || u.s > v.s)) v = u; if (v && v.s > -0.5) l.push({ e, v, not: schlangeL(S, e) + S.zebra[e] * 0.05 }); }
      l.sort((a, b) => b.not - a.not || a.e - b.e);
      for (const { e, v } of l) {
        if (luecke(S, P, e, v) < 0) continue;
        if (P.probe) { const T = kopie(S); schritt(T); tu(T, TU.LOS, e); for (let n = 0; n < 130 && !T.aus; n += 1) schritt(T); if (T.aus) continue; }
        P.plan = { e, t: S.tick + Math.max(1, Math.round(P.voraus + (P.z() + P.z() + P.z() - 1.5) * P.streut * 1.5)) }; P.warte = Math.round(P.pause * (0.7 + 0.6 * P.z())); return [];
      }
      P.warte = P.probe ? 1 : 3; return [];
    }

    return { K, DT, HZ, TU, GUETE, ARTEN, KURVE, WETTER, PREMIERE, UMFANG, EIN, KREUZ, T_LINIE, BOGEN_L, U0, XE, ALPHA, RAUS, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, linie, neueWelt, neuerLauf, neu, tu, schritt, ende, abdruck, pilotNeu, pilot, ort, achse, wartende, schlangeL, imKreis, anfahrt, kopie, wegZu };
  })();
  // KERN-ENDE

  const host = document.getElementById("ksl-stage");
  if (document.body.dataset.page !== "kreisel" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("roundabout");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kreisel", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit in s; angesparte Schritte (0 bis 1: wie weit zum nächsten)
    ms: 0,                  // Spielzeit in ms (Uhr der Aufzeichnung)
    halt: 0, ruck: 0, blitz: 0, neuling: false,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let kulissen = [];
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Vögel am Tag, Regen, Grillen in der Nacht – alles leise
  const laut = [0, 0, 0], gesetzt = [0, 0, 0];
  function kulissenAn() { kulissenAus(); kulissen = ["kreisel.dorf", "kreisel.regen", "kreisel.nacht"].map((n) => klang()?.kulisse?.(n, { laut: 0 }) || null); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  function kulissenTakt(S) { if (!kulissen.length || !S) return; const w = S.wetter; [w === "nacht" || w === "regen" ? 0 : w === "schnee" ? 0.05 : 0.28, w === "regen" ? 0.5 : 0, w === "nacht" ? 0.25 : 0].forEach((z, i) => { const k = kulissen[i]; if (!k) return; laut[i] += (z - laut[i]) * 0.03; if (Math.abs(laut[i] - gesetzt[i]) > 0.01) { gesetzt[i] = laut[i]; k.laut?.(laut[i]); } }); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // Der Blick von oben, leicht schräg: Eine Einheit nach Norden ist KIPP lang,
  // eine in die Höhe HOCH. s: Bildpunkte (CSS) je Einheit; ox, oy: die Mitte
  // des Kreisels. Hoch wie quer ist es derselbe Kreisel, nur die Strassen biegen
  // anders ab: im Hochformat nach oben und unten, im Querformat zur Seite.
  const KIPP = 0.84, HOCH = 0.54;
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "ksl-platz"); feld = shell.el("div", "ksl-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "ksl-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Der Ausschnitt der Welt: überall gleich viel vom Spiel, egal wie das Gerät steht.
  function planen() {
    const W = view.cssW, H = view.cssH - view.oben;
    // Im Hochformat etwas tiefer: Auch der obere Fussgängerstreifen liegt frei unter der Leiste.
    const luft = view.quer ? 0 : 14; view.s = view.quer ? Math.min(H / (11 * KIPP), W / 20.4) : Math.min(W / 11, (H - luft) / (19.6 * KIPP));
    view.ox = W / 2; view.oy = view.oben + luft + (H - luft) / 2;
  }
  // Bildeinheiten: von der Mitte aus, y nach unten. Darin rechnen Teilchen und Zahlen.
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const hoehe = (y, z = 0) => -y * KIPP - z * HOCH;
  const px = (x) => view.ox + x * view.s, py = (y, z = 0) => view.oy - (y * KIPP + z * HOCH) * view.s;
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (view.oy - y) / (view.s * KIPP)];

  // ---------------------------------------------------------------------------
  // Strassen: der Weg jedes Fahrzeugs, auch dort, wo der Kern nur noch zählt
  // ---------------------------------------------------------------------------
  const WENDE = 2.6, VIERTEL = Math.PI / 4, ecken = () => (view.quer ? [1, -1, 1, -1] : [-1, 1, -1, 1]);
  // Ein Punkt der Strasse: Arm e, seite 1 Einfahrt, −1 Ausfahrt, 0 Mitte, t der Weg nach aussen
  function strasse(e, seite, t) {
    const a = kern.achse(e), tr = ecken()[e], dx = Math.cos(a), dy = Math.sin(a), lx = -dy, ly = dx, o = seite * kern.XE, rL = WENDE - tr * o, phi = Math.min(VIERTEL, Math.max(0, t) / rL) * tr;
    const cx = kern.U0 * dx + tr * WENDE * lx, cy = kern.U0 * dy + tr * WENDE * ly, x = kern.U0 * dx + o * lx - cx, y = kern.U0 * dy + o * ly - cy, c = Math.cos(phi), s = Math.sin(phi), r = Math.max(0, t - rL * VIERTEL), z = a + tr * VIERTEL;
    return [cx + x * c - y * s + r * Math.cos(z), cy + x * s + y * c + r * Math.sin(z)];
  }
  const RAUS_T = kern.BOGEN_L; // so lang ist der Bogen hinaus, bevor die Strasse beginnt
  // Wo ein Fahrzeug mit der Nase bei s ist (Welt); schwenk: so weit hängt es schon hinaus
  function fahrOrt(v, s) {
    if (s < -kern.T_LINIE) return strasse(v.e, 1, -s - kern.T_LINIE);
    const ueber = s - kern.EIN - v.weg; if (ueber > RAUS_T) return strasse((v.e + v.m) % 4, -1, ueber - RAUS_T);
    const p = kern.ort(v, s), x = p[0], y = p[1]; if (ueber > -1.1 && ueber <= 0 && v.ph >= 2) { const k = 1 + 0.045 * weich((ueber + 1.1) / 1.1); return [x * k, y * k]; } if (ueber > 0 && ueber < 0.9) { const k = 1 + 0.045 * (1 - weich(ueber / 0.9)); return [x * k, y * k]; } return [x, y];
  }

  // ---------------------------------------------------------------------------
  // Farben im Licht der Tageszeit
  // ---------------------------------------------------------------------------
  // licht färbt Fahrzeuge und Leute so, wie das Dorf auf seinem Bild leuchtet.
  const STIMMUNG = {
    morgen: { licht: [1, 1, 1], schatten: 0.9, lampen: 0 },
    regen: { licht: [0.84, 0.88, 0.92], schatten: 0.5, lampen: 0.25, nass: 1 },
    abend: { licht: [1, 0.91, 0.8], schatten: 0.9, lampen: 0.45 },
    nacht: { licht: [0.56, 0.66, 0.84], schatten: 0.7, lampen: 1 },
    schnee: { licht: [0.95, 0.98, 1], schatten: 0.7, lampen: 0.15, schnee: 1 },
  };
  let st = STIMMUNG.morgen, stNr = "morgen"; const FARBE = new Map();
  function stimme(name) { st = STIMMUNG[name]; stNr = name; }
  // Eine Farbe im Licht der Stimmung: f heller oder dunkler, a Deckkraft; roh: leuchtet selbst
  function fb(hex, f = 1, a = 1) {
    const k = `${hex}${f}|${a}${stNr}`; let v = FARBE.get(k); if (v) return v;
    const n = parseInt(hex.slice(1), 16), l = st.licht, t = (i) => Math.round(clamp(((n >> (16 - 8 * i)) & 255) * l[i] * f, 0, 255)); v = a < 1 ? `rgba(${t(0)},${t(1)},${t(2)},${a})` : `rgb(${t(0)},${t(1)},${t(2)})`; if (FARBE.size > 4000) FARBE.clear(); FARBE.set(k, v); return v;
  }
  const streu = (i, j = 0) => { const a = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return a - Math.floor(a); };

  // ---------------------------------------------------------------------------
  // Die Bilder
  // ---------------------------------------------------------------------------
  // Ein Dorf im Massstab 1:87. Je Stimmung ein Bild, hoch und quer, genau auf den
  // Strassen des Spiels; dazu Bogen mit allem, was fährt und steht: Fahrzeuge aus
  // 40 Richtungen, Leute aus vier. Wer ein Bild ändert, erhöht den STAND.
  const ORT = "bilder/kreisel/", STAND = "?v=1";
  // Je Bild sechs Zahlen: x, y, Breite, Höhe im Bogen und der Anker (Mitte am Boden).
  // Bogen mit -l: derselbe Wagen, nur der Lack, weiss. Er wird im Spiel eingefärbt.
  const ATLAS = {
    autos: {
      auto0: [1303,908,124,75,62,49,261,908,129,82,65,51,529,816,132,87,66,52,1442,716,131,92,66,53,1565,609,127,99,64,57,1828,497,121,106,61,61,1323,381,111,112,56,64,1283,261,100,115,50,65,1384,261,89,115,44,65,430,381,77,114,39,64,310,497,68,110,34,63,508,381,77,114,39,64,754,261,89,116,44,65,1474,261,101,115,50,65,1435,381,112,112,56,63,1084,497,121,107,60,61,1693,609,127,99,63,57,1574,716,131,92,65,53,662,816,131,87,65,52,391,908,129,82,64,51,1428,908,124,75,62,49,0,908,129,83,64,52,916,716,132,93,66,57,1173,609,131,100,65,61,1206,497,127,107,63,64,933,381,120,113,60,67,129,261,111,118,55,69,1059,135,100,120,50,70,900,135,89,121,44,70,1351,135,78,119,39,69,1576,261,68,115,34,68,1430,135,77,119,38,69,1160,135,89,120,44,70,1250,135,100,120,51,70,241,261,111,117,55,69,586,381,121,114,61,68,1334,497,127,107,64,65,1305,609,131,100,66,61,1049,716,131,93,66,57,130,908,130,83,65,52],
      auto1: [0,992,124,74,62,47,781,908,129,80,65,49,794,816,132,87,66,51,0,816,131,91,66,52,1821,609,127,99,64,57,1462,497,121,107,61,61,1548,381,111,112,56,63,1645,261,101,115,51,65,1747,261,89,115,44,65,1054,381,77,113,39,64,379,497,68,110,34,63,1132,381,77,113,39,64,1837,261,89,115,44,65,1927,261,101,115,50,65,0,497,112,111,56,63,1584,497,121,107,60,61,0,716,127,99,63,57,132,816,131,91,65,52,1193,816,132,86,65,51,911,908,130,80,65,49,1553,908,124,75,62,48,1042,908,129,78,64,47,1326,816,132,86,66,50,256,716,131,96,65,56,651,609,127,102,63,60,448,497,121,110,60,64,0,381,111,115,55,67,1508,135,101,119,50,69,1610,135,89,119,44,69,353,261,78,117,39,68,708,381,68,114,34,67,432,261,77,117,38,68,1700,135,89,119,44,69,1790,135,100,119,51,69,112,381,112,115,56,67,698,497,121,109,61,64,779,609,127,102,64,60,388,716,131,95,66,56,927,816,132,87,67,51,1172,908,130,78,65,47],
      auto2: [1678,908,124,75,62,48,651,908,129,81,65,50,396,816,132,88,66,52,264,816,131,91,66,52,128,716,127,99,64,57,1706,497,121,107,61,61,1210,381,112,113,57,64,225,381,101,115,51,65,844,261,90,116,45,66,777,381,77,114,39,65,113,497,68,111,34,64,855,381,77,114,39,65,935,261,90,116,44,66,327,381,102,115,50,65,1660,381,113,112,56,64,0,609,121,106,60,61,1437,609,127,100,63,58,1706,716,131,92,65,52,1060,816,132,87,65,52,521,908,129,82,64,50,1803,908,124,75,62,48,1459,816,129,84,64,52,520,716,132,94,66,58,387,609,131,103,65,64,570,497,127,110,63,67,510,261,121,117,60,71,361,135,112,122,55,73,102,135,101,124,50,74,1739,0,90,126,44,75,204,135,78,124,39,74,990,135,68,121,34,73,283,135,77,124,38,74,1952,0,90,125,45,75,0,135,101,125,52,75,474,135,112,122,56,73,632,261,121,117,61,71,182,497,127,111,64,68,519,609,131,103,66,63,653,716,132,94,67,58,1589,816,130,84,65,52],
      auto3: [1720,816,125,84,62,57,1181,716,129,93,65,61,907,609,132,102,66,66,820,497,131,109,66,70,1026,261,128,116,64,74,587,135,121,122,61,76,1231,0,113,127,57,78,774,0,102,129,51,79,877,0,90,129,45,78,1345,0,79,127,39,77,709,135,68,122,34,75,1425,0,78,127,40,77,968,0,90,129,44,78,1059,0,102,129,50,79,1504,0,112,127,56,78,778,135,121,122,60,76,1155,261,127,116,63,74,952,497,131,109,65,70,1040,609,132,102,65,66,1838,716,129,92,64,61,1846,816,125,84,62,57,786,716,129,94,64,62,122,609,132,104,66,68,1774,381,131,112,65,73,1891,135,127,119,63,77,1830,0,121,126,60,80,468,0,113,132,56,83,0,0,102,134,50,84,103,0,90,134,44,84,388,0,79,133,40,83,1162,0,68,128,34,81,582,0,78,132,38,83,194,0,90,134,45,84,285,0,102,134,52,84,661,0,112,132,56,83,1617,0,121,127,61,81,0,261,128,119,64,77,1906,381,131,112,66,73,255,609,131,104,66,68,1311,716,130,93,65,62],
    },
    fest: {
      cabrio: [1673,858,124,73,62,46,1586,771,129,80,65,48,798,771,132,85,66,49,396,677,131,91,66,51,0,577,127,99,64,56,372,469,121,106,61,60,743,356,111,111,56,62,733,240,100,114,50,64,654,122,89,115,44,65,1463,240,77,113,39,64,968,356,68,110,34,63,1541,240,77,113,39,64,744,122,89,115,44,65,834,122,100,115,50,65,855,356,112,111,56,63,494,469,121,106,60,61,128,577,127,99,63,57,528,677,131,91,65,52,1717,677,132,86,65,50,1716,771,129,80,64,49,1798,858,124,73,62,47,1043,858,129,77,64,46,1850,677,132,86,66,50,1289,577,131,94,65,55,982,469,127,103,63,60,1037,356,121,110,60,64,935,122,111,115,55,66,1170,0,100,118,50,68,1271,0,89,118,44,68,338,122,78,116,39,67,1619,240,68,113,34,66,417,122,77,116,38,67,1361,0,89,118,44,68,1451,0,99,118,50,68,1047,122,111,115,55,66,1524,356,121,109,61,63,1110,469,127,102,64,59,1421,577,131,94,66,54,0,771,132,86,67,50,521,858,130,78,65,46],
      gast0: [1173,858,124,75,62,49,1325,771,129,82,65,51,1188,677,132,88,66,53,132,677,131,92,66,53,256,577,127,99,64,57,616,469,121,106,61,61,0,356,111,112,56,64,1159,122,100,115,50,65,1260,122,89,115,44,65,1350,122,77,115,39,65,1688,240,68,113,34,66,834,240,78,114,39,65,495,122,89,116,44,65,1428,122,101,115,50,65,112,356,112,112,56,63,1767,356,121,107,60,61,384,577,127,99,63,57,264,677,131,92,65,53,1321,677,131,87,65,52,1455,771,130,82,65,51,1298,858,124,75,62,49,1064,771,129,83,64,52,1817,577,132,93,66,57,1750,469,131,100,65,61,1889,356,127,107,63,64,1757,240,121,113,60,67,1551,0,111,118,55,69,90,0,101,120,50,70,0,0,89,121,44,70,383,0,78,119,39,69,585,122,68,116,34,68,462,0,77,119,38,69,192,0,89,120,44,70,282,0,100,120,51,70,0,122,112,117,56,69,913,240,121,114,61,68,0,469,127,107,64,65,1882,469,131,100,66,61,0,677,131,93,66,57,1194,771,130,83,65,52],
      gast1: [1548,858,124,74,62,47,1846,771,129,80,65,49,133,771,132,86,66,50,660,677,131,91,66,52,512,577,128,99,64,57,128,469,121,107,61,61,225,356,111,112,56,63,1530,122,100,115,50,65,1631,122,89,115,44,65,1721,122,77,115,39,66,1879,240,67,113,33,66,1799,122,77,115,39,66,1877,122,89,115,44,65,0,240,101,115,50,65,337,356,112,112,56,63,250,469,121,107,60,61,641,577,127,99,63,57,792,677,131,91,65,52,266,771,132,86,65,51,0,858,129,80,64,49,1423,858,124,75,62,48,652,858,129,78,64,47,399,771,132,86,66,50,1025,577,131,96,65,56,1238,469,127,102,63,60,1159,356,120,110,60,64,102,240,112,115,55,67,540,0,101,119,50,69,642,0,89,119,44,69,113,122,77,117,38,68,1035,240,68,114,34,67,191,122,77,117,38,68,732,0,89,119,44,69,822,0,100,119,51,69,215,240,112,115,56,67,1280,356,121,110,61,64,1366,469,127,102,64,60,1157,577,131,95,66,56,1453,677,131,87,66,51,782,858,130,78,65,47],
      braut: [1923,858,124,73,62,46,130,858,129,80,65,48,532,771,132,86,66,50,924,677,131,91,66,51,769,577,127,99,64,56,738,469,121,106,61,60,450,356,111,112,56,63,1104,240,100,114,50,64,328,240,89,115,44,64,1205,240,77,114,39,64,562,356,67,112,33,64,1283,240,78,114,39,64,418,240,89,115,44,64,1362,240,100,114,50,64,630,356,112,112,56,64,860,469,121,106,60,60,897,577,127,99,63,57,1056,677,131,91,65,52,931,771,132,85,65,50,260,858,129,80,64,49,0,939,124,73,62,47,913,858,129,78,64,47,665,771,132,86,66,51,1553,577,131,94,65,55,1494,469,127,102,63,60,1646,356,120,109,60,64,508,240,111,115,55,67,1663,0,100,118,50,68,923,0,89,119,44,69,1013,0,78,119,39,70,269,122,68,117,34,70,1092,0,77,119,38,70,1764,0,89,118,44,68,1854,0,99,118,50,68,620,240,112,115,56,67,1402,356,121,110,61,64,1622,469,127,102,64,60,1685,577,131,94,66,55,1585,677,131,87,66,51,390,858,130,79,65,48],
    },
    schwer: {
      laster0: [243,931,150,110,74,80,1703,804,157,119,78,82,1614,667,161,127,81,84,0,667,162,136,82,88,716,513,159,146,80,93,1839,351,154,153,77,97,884,351,144,157,72,99,310,351,132,159,66,100,634,351,116,158,57,100,1175,351,97,155,47,98,311,513,80,150,40,96,1273,351,97,155,50,98,443,351,115,159,58,100,751,351,132,158,66,100,1029,351,145,157,73,98,0,513,154,153,77,96,876,513,160,146,79,93,163,667,162,136,80,88,1776,667,161,127,80,84,1861,804,157,118,79,82,394,931,150,110,75,80,238,804,157,125,78,89,1681,513,161,138,80,97,392,513,161,149,80,104,1644,180,160,161,79,109,354,180,154,169,77,113,991,0,145,176,73,116,0,0,132,179,67,117,549,0,116,178,58,116,1539,0,98,174,50,114,650,180,80,168,40,111,1638,0,98,174,48,114,666,0,116,178,57,117,783,0,132,178,65,117,1265,0,144,175,72,116,1866,0,154,170,78,114,150,351,159,160,80,109,554,513,161,149,81,104,1843,513,161,138,81,97,562,804,157,124,79,89],
      laster1: [545,931,162,110,71,80,720,804,165,124,75,89,326,667,164,136,78,96,1037,513,160,146,79,102,1371,351,155,155,77,108,1344,180,149,164,74,112,731,180,140,168,70,114,1737,0,128,171,64,115,0,180,112,170,56,114,1154,180,94,165,47,111,559,351,74,159,37,108,1249,180,94,165,47,111,113,180,112,170,56,114,226,180,127,170,64,114,872,180,140,168,70,113,1494,180,149,163,75,111,1527,351,155,155,77,108,1198,513,160,146,81,102,491,667,164,136,87,96,886,804,165,123,90,88,708,931,161,110,90,80,1052,804,164,123,90,89,656,667,164,134,87,96,1359,513,160,144,82,102,155,513,155,153,77,107,1805,180,149,161,74,111,1013,180,140,168,70,113,1410,0,128,175,64,114,133,0,112,179,56,114,246,0,94,179,48,111,916,0,74,177,37,108,341,0,94,179,47,111,436,0,112,179,56,114,1137,0,127,176,63,115,509,180,140,169,70,114,0,351,149,161,75,112,1683,351,155,154,77,108,1520,513,160,144,78,102,821,667,164,134,78,96,1217,804,164,123,75,89],
      traktor0: [1388,1048,111,97,56,65,923,1048,115,100,60,65,605,1048,119,103,62,64,242,1048,121,105,64,63,0,1048,120,106,63,62,364,1048,118,105,62,60,1273,931,113,109,60,63,870,931,104,110,56,65,975,931,95,110,51,68,1859,931,82,107,44,68,725,1048,77,103,38,68,1942,931,82,107,38,68,1071,931,95,110,44,68,1167,931,105,110,49,66,1387,931,113,109,53,64,1620,931,118,108,56,63,121,1048,120,106,57,62,483,1048,121,105,57,63,803,1048,119,102,56,64,1039,1048,115,100,55,65,1500,1048,111,97,55,65,1155,1048,115,100,55,70,1739,931,119,108,56,74,0,931,121,116,58,78,1382,804,120,122,57,82,0,804,118,126,55,84,1092,667,112,129,52,86,986,667,105,130,49,87,1424,667,94,128,44,86,396,804,82,125,38,85,1625,804,77,120,38,83,479,804,82,125,44,85,1519,667,94,128,50,86,1205,667,105,129,56,86,1311,667,112,129,60,86,119,804,118,126,63,84,1503,804,121,122,64,82,122,931,120,116,63,79,1501,931,118,109,62,75,1271,1048,116,100,60,70],
    },
    lang: {
      post: [1474,1385,237,104,116,73,1199,1124,245,128,119,88,0,828,247,150,120,102,700,463,242,174,116,114,1660,237,232,195,111,125,1007,237,216,211,103,133,0,237,197,225,93,140,1205,0,172,232,81,143,0,0,143,236,67,144,289,0,112,235,53,143,1378,0,83,230,42,139,402,0,112,235,59,143,144,0,144,236,76,144,1032,0,172,233,91,143,198,237,196,224,103,139,790,237,216,212,113,133,0,463,232,194,121,124,943,463,243,174,126,114,248,828,246,150,127,102,1445,1124,245,128,125,88,1712,1385,237,104,121,73,660,1261,245,121,126,81,0,979,247,144,127,94,243,658,242,168,125,106,233,463,233,190,121,117,1442,237,217,207,114,125,395,237,197,221,104,132,1462,0,172,230,90,137,515,0,144,235,76,139,660,0,112,234,60,139,1635,0,83,230,41,137,773,0,113,234,53,139,887,0,144,234,68,138,1719,0,173,230,82,136,593,237,196,220,93,131,1224,237,217,208,103,125,467,463,232,190,111,116,0,658,242,169,117,106,248,979,247,144,119,94,906,1261,245,121,119,81],
      rettung: [1129,1498,161,94,81,65,480,1498,166,100,83,65,974,1385,169,106,86,65,1617,1261,167,112,85,66,340,1261,163,122,83,70,449,1124,153,132,79,74,1213,979,141,140,73,78,496,979,126,144,66,80,1135,828,106,147,56,81,1612,828,88,145,45,80,1008,979,73,142,36,79,1701,828,89,145,43,80,1242,828,107,147,50,81,1791,828,125,145,60,80,1355,979,141,139,68,77,603,1124,154,132,75,74,1838,1124,163,123,80,70,1785,1261,167,112,82,66,1144,1385,169,106,84,66,647,1498,166,100,83,66,1291,1498,160,93,79,64,480,1385,166,109,83,74,0,1261,169,123,83,82,280,1124,168,135,83,90,600,828,163,148,80,96,844,658,153,160,74,102,486,658,141,167,68,105,1402,463,125,171,60,107,1187,463,107,172,50,107,1654,463,88,170,43,106,770,658,73,165,36,103,1743,463,89,170,46,106,1295,463,106,172,56,107,1528,463,125,171,65,107,628,658,141,167,74,105,1086,658,154,159,79,101,764,828,163,148,83,96,1637,979,167,136,85,90,170,1261,169,123,85,82,647,1385,166,109,84,74],
      traktor1: [814,1498,157,97,68,68,0,1498,159,104,72,73,0,1385,159,112,75,79,504,1261,155,122,76,84,758,1124,146,131,74,88,1805,979,139,136,71,90,1082,979,130,141,67,92,623,979,118,144,60,93,742,979,104,143,52,92,847,979,87,143,44,94,935,979,72,143,36,97,928,828,87,148,44,99,495,828,104,150,51,99,1016,828,118,148,58,98,1917,828,130,145,64,96,1497,979,139,138,68,92,905,1124,146,129,72,87,1152,1261,154,120,79,83,814,1385,159,109,85,77,160,1498,159,103,88,72,972,1498,156,95,88,66,320,1498,159,102,87,72,320,1385,159,110,85,78,1462,1261,154,119,79,84,1691,1124,146,128,72,88,0,1124,139,136,68,92,1350,828,130,146,64,95,1611,658,119,153,58,96,1401,658,104,157,51,96,1313,658,87,158,43,94,1241,658,71,159,36,95,998,658,87,160,44,96,1506,658,104,157,52,96,1731,658,118,152,60,96,1481,828,130,146,67,95,140,1124,139,136,72,93,1052,1124,146,129,74,89,1307,1261,154,120,75,84,160,1385,159,112,75,80,1314,1385,159,105,72,74],
    },
    rudel: {
      toeffli0: [1499,851,81,49,40,42,732,851,80,50,40,41,895,795,77,54,38,41,1806,673,74,59,37,42,236,607,68,64,35,43,529,467,61,68,31,44,974,395,53,70,27,44,1617,322,48,71,22,43,0,322,41,72,17,44,345,246,40,74,18,44,386,246,39,74,20,44,426,246,39,74,22,44,42,322,45,72,24,44,1028,395,52,70,26,44,591,467,57,68,27,44,1639,538,64,65,30,44,1909,607,70,62,33,44,492,735,76,58,37,43,246,851,79,52,40,41,1802,851,80,48,40,41,1883,851,81,48,41,42,539,851,80,51,40,43,1350,735,77,55,39,44,1077,673,74,60,37,45,305,607,68,64,34,45,649,467,60,68,30,46,88,322,53,72,26,47,466,246,48,74,26,47,1759,86,41,77,24,48,965,86,40,78,22,48,1006,86,39,78,20,48,1046,86,39,78,17,48,64,168,45,76,21,48,1084,168,52,75,26,48,1666,322,57,71,30,47,710,467,64,68,34,47,374,607,70,64,37,46,1881,673,76,59,39,45,1428,735,79,55,40,44,813,851,80,50,39,43],
      toeffli1: [1581,851,81,49,40,42,894,851,80,50,40,41,973,795,78,54,38,41,1958,673,74,59,37,42,445,607,68,64,35,43,775,467,61,68,31,44,1081,395,53,70,27,44,1724,322,47,71,21,43,142,322,41,72,17,44,515,246,40,74,18,44,556,246,39,74,20,44,596,246,39,74,22,44,184,322,45,72,24,44,1135,395,52,70,26,44,837,467,57,68,27,44,1704,538,64,65,30,44,0,673,70,61,33,43,569,735,76,58,37,43,326,851,79,52,40,41,1965,851,80,48,40,41,0,905,81,48,41,42,975,851,81,50,41,43,1508,735,77,55,39,44,1152,673,74,60,37,45,514,607,68,64,34,45,895,467,60,68,30,46,230,322,53,72,26,47,636,246,48,74,26,47,1801,86,41,77,24,48,1086,86,40,78,22,48,1127,86,39,78,20,48,1167,86,39,78,17,48,110,168,45,76,21,48,1137,168,52,75,26,48,1772,322,57,71,30,47,956,467,64,68,34,47,583,607,70,64,37,46,0,735,75,59,38,45,1052,795,79,54,40,44,1057,851,80,50,39,43],
      toeffli2: [1663,851,81,49,40,42,1138,851,80,50,40,41,1132,795,78,54,38,41,76,735,74,59,37,42,654,607,68,64,35,43,1021,467,61,68,31,44,1188,395,53,70,27,44,1830,322,47,71,21,43,284,322,41,72,17,44,685,246,40,74,18,44,726,246,39,74,20,44,766,246,39,74,22,44,326,322,45,72,24,44,1242,395,52,70,26,44,1083,467,57,68,27,44,1769,538,64,65,30,44,71,673,70,61,33,43,646,735,76,58,37,43,406,851,79,52,40,41,82,905,80,48,40,41,163,905,81,48,41,42,1219,851,81,50,41,43,1586,735,77,55,39,44,1227,673,74,60,37,45,723,607,68,64,34,45,1141,467,60,68,30,46,372,322,53,72,26,47,806,246,48,74,26,47,1843,86,41,77,24,48,1207,86,40,78,22,48,1248,86,39,78,20,48,1288,86,39,78,17,48,156,168,45,76,21,48,1190,168,52,75,26,48,1878,322,57,71,30,47,1202,467,64,68,34,47,792,607,70,64,37,46,151,735,75,59,38,45,1211,795,79,54,40,44,1301,851,80,50,39,43],
      velos0: [426,322,68,72,34,54,855,246,63,74,31,56,1885,86,63,77,31,56,286,86,65,80,32,57,851,0,65,82,32,57,199,0,64,83,31,57,264,0,60,83,29,56,325,0,58,83,27,55,352,86,57,80,26,54,1328,86,59,78,28,52,919,246,60,74,30,50,1295,395,61,70,32,48,495,322,61,72,33,50,1641,246,65,73,34,50,202,168,68,76,34,52,271,168,72,76,36,54,344,168,74,76,38,54,419,168,76,76,39,55,980,246,74,74,38,55,557,322,72,72,37,55,630,322,68,72,35,54,699,322,63,72,32,54,1707,246,63,73,32,52,1243,168,65,75,33,51,1309,168,65,75,34,49,1375,168,64,75,33,47,1055,246,61,74,31,45,763,322,59,72,31,43,1357,395,57,70,31,41,74,538,59,67,31,39,965,607,61,63,30,37,227,735,62,59,29,35,142,673,61,61,28,37,1027,607,64,63,31,39,1366,538,67,66,33,42,1267,467,73,68,36,44,1415,395,74,70,36,47,1490,395,76,70,37,49,1936,322,74,71,36,51,0,395,72,71,35,53],
      velos1: [492,905,63,46,31,42,306,905,62,47,31,43,1382,851,59,50,29,43,1291,795,56,54,28,44,723,735,51,58,25,45,204,673,45,61,22,46,1092,607,38,63,19,46,1434,538,33,66,15,47,134,538,29,67,12,46,77,467,30,69,14,48,108,467,30,69,15,48,139,467,29,69,16,48,164,538,29,67,17,46,1468,538,34,66,18,46,863,607,39,64,20,46,250,673,46,61,23,46,1075,735,52,57,26,44,1664,735,56,55,29,44,620,851,59,51,30,43,369,905,62,47,32,42,556,905,62,46,31,41,619,905,62,46,31,40,432,905,59,47,30,39,1745,851,56,49,28,38,486,851,52,52,26,38,1510,795,45,53,23,37,1348,795,38,54,19,36,1280,735,34,56,18,36,1128,735,29,57,17,36,1158,735,30,57,16,35,1189,735,30,57,15,35,1220,735,29,57,13,35,1250,735,29,57,12,36,1315,735,34,56,16,36,1387,795,39,54,19,36,1556,795,45,53,22,37,680,851,51,51,25,38,1442,851,56,50,27,39,245,905,60,48,30,40,682,905,61,45,30,40],
      velos2: [823,322,68,72,34,54,1117,246,63,74,31,56,1949,86,63,77,31,56,410,86,65,80,32,57,917,0,65,82,32,57,384,0,64,83,31,57,449,0,60,83,29,56,510,0,58,83,27,55,476,86,57,80,26,54,1388,86,59,78,28,52,1181,246,60,74,30,50,1567,395,61,70,32,48,892,322,61,72,33,50,1771,246,65,73,34,50,496,168,68,76,34,52,565,168,72,76,36,54,638,168,74,76,38,54,713,168,76,76,39,55,1242,246,74,74,38,55,954,322,72,72,37,55,1027,322,68,72,35,54,1096,322,63,72,32,54,1837,246,63,73,32,52,1440,168,65,75,33,51,1506,168,65,75,34,49,1572,168,64,75,33,47,1317,246,61,74,31,45,1160,322,59,72,31,43,1629,395,57,70,31,41,194,538,59,67,31,39,1131,607,61,63,30,37,290,735,62,59,29,35,297,673,61,61,28,37,1193,607,64,63,31,39,1503,538,67,66,33,42,1341,467,73,68,36,44,1687,395,74,70,36,47,1762,395,76,70,37,49,73,395,74,71,36,51,148,395,72,71,35,53],
      velos3: [1220,322,68,72,34,54,1379,246,63,74,31,56,0,168,63,77,31,56,534,86,65,80,32,57,983,0,65,82,32,57,569,0,64,83,31,57,634,0,60,83,29,56,695,0,58,83,27,55,600,86,57,80,26,54,1448,86,59,78,28,52,1443,246,60,74,30,50,1839,395,61,70,32,48,1289,322,61,72,33,50,1901,246,65,73,34,50,790,168,68,76,34,52,859,168,72,76,36,54,932,168,74,76,38,54,1007,168,76,76,39,55,1504,246,74,74,38,55,1351,322,72,72,37,55,1424,322,68,72,35,54,1493,322,63,72,32,54,1967,246,63,73,32,52,1637,168,65,75,33,51,1703,168,65,75,34,49,1769,168,64,75,33,47,1579,246,61,74,31,45,1557,322,59,72,31,43,1901,395,57,70,31,41,254,538,59,67,31,39,1258,607,61,63,30,37,353,735,62,59,29,35,359,673,61,61,28,37,1320,607,64,63,31,39,1571,538,67,66,33,42,1415,467,73,68,36,44,1959,395,74,70,36,47,0,467,76,70,37,49,221,395,74,71,36,51,296,395,72,71,35,53],
      kuehe0: [1427,795,82,54,40,42,421,673,81,61,39,46,314,538,78,67,38,50,369,395,75,71,36,52,1834,168,68,75,32,54,713,86,62,79,30,56,1049,0,55,82,27,58,754,0,48,83,24,58,0,0,43,85,22,60,44,0,38,84,20,60,83,0,35,84,18,60,119,0,36,84,18,60,156,0,42,84,21,59,803,0,47,83,24,58,658,86,54,80,28,56,1508,86,61,78,32,55,1903,168,68,75,36,54,445,395,75,71,39,52,393,538,78,67,40,50,503,673,81,61,42,46,1721,735,82,55,42,44,1602,795,81,53,42,40,1804,735,78,55,41,40,416,735,75,59,40,44,1385,607,68,63,36,46,903,607,61,64,32,47,472,538,55,67,28,49,1489,467,48,68,24,50,1538,467,43,68,21,51,169,467,38,69,19,53,1582,467,35,68,17,53,208,467,37,69,18,53,246,467,42,69,21,51,528,538,48,67,24,49,1834,538,55,65,26,47,1454,607,61,63,29,45,1302,673,68,60,32,43,775,735,74,58,36,42,1883,735,79,55,38,40,1684,795,81,53,40,39],
      kuehe1: [1963,735,82,55,40,44,585,673,81,61,39,46,577,538,78,67,38,50,521,395,75,71,36,52,1972,168,68,75,32,54,776,86,62,79,30,56,1738,0,55,81,27,56,1794,0,47,81,24,56,1105,0,43,82,22,57,1149,0,38,82,20,58,1842,0,35,81,18,58,1188,0,36,82,18,58,1225,0,42,82,21,57,1268,0,47,82,24,57,1878,0,54,81,28,57,1570,86,62,78,32,55,0,246,68,75,36,54,597,395,74,71,39,52,656,538,78,67,40,50,667,673,81,61,42,47,0,795,82,55,42,44,1766,795,81,53,42,40,83,795,79,55,41,41,1371,673,75,60,40,44,1516,607,68,63,36,46,1890,538,61,65,32,47,735,538,55,67,28,49,1618,467,48,68,24,50,1667,467,43,68,21,51,1711,467,38,68,19,52,1750,467,34,68,17,53,289,467,36,69,18,53,326,467,42,69,21,52,791,538,48,67,24,50,1952,538,55,65,26,48,1585,607,61,63,29,46,1447,673,68,60,32,44,850,735,74,58,36,43,163,795,79,55,38,41,1848,795,81,53,40,40],
      kuehe2: [243,795,82,55,40,44,749,673,81,61,39,46,840,538,78,67,38,50,672,395,75,71,36,52,69,246,68,75,32,54,839,86,62,79,30,56,1933,0,55,81,27,56,1989,0,47,81,24,56,1316,0,43,82,22,57,1360,0,38,82,20,58,0,86,35,81,18,58,1399,0,36,82,18,58,1436,0,42,82,21,57,1479,0,47,82,24,57,36,86,54,81,28,57,1633,86,62,78,32,55,138,246,68,75,36,54,748,395,74,71,39,52,919,538,78,67,40,50,831,673,81,61,42,47,326,795,82,55,42,44,1930,795,81,53,42,40,409,795,79,55,41,41,1516,673,75,60,40,44,1647,607,68,63,36,46,0,607,61,65,32,47,998,538,55,67,28,49,1785,467,48,68,24,50,1834,467,43,68,21,51,1878,467,38,68,19,52,1917,467,34,68,17,53,369,467,36,69,18,53,406,467,42,69,21,52,1054,538,48,67,24,50,62,607,55,65,26,48,1716,607,61,63,29,46,1592,673,68,60,32,44,925,735,74,58,36,43,489,795,79,55,38,41,0,851,81,53,40,40],
      kuehe3: [569,795,82,55,40,44,913,673,81,61,39,46,1103,538,78,67,38,50,823,395,75,71,36,52,207,246,68,75,32,54,902,86,62,79,30,56,91,86,55,81,27,56,147,86,47,81,24,56,1527,0,43,82,22,57,1571,0,38,82,20,58,195,86,35,81,18,58,1610,0,36,82,18,58,1647,0,42,82,21,57,1690,0,47,82,24,57,231,86,54,81,28,57,1696,86,62,78,32,55,276,246,68,75,36,54,899,395,74,71,39,52,1182,538,78,67,40,50,995,673,81,61,42,47,652,795,82,55,42,44,82,851,81,53,42,40,735,795,79,55,41,41,1661,673,75,60,40,44,1778,607,68,63,36,46,118,607,61,65,32,47,1261,538,55,67,28,49,1952,467,48,68,24,50,2001,467,43,68,21,51,0,538,38,68,19,52,39,538,34,68,17,53,449,467,36,69,18,53,486,467,42,69,21,52,1317,538,48,67,24,50,180,607,55,65,26,48,1847,607,61,63,29,46,1737,673,68,60,32,44,1000,735,74,58,36,43,815,795,79,55,38,41,164,851,81,53,40,40],
    },
    klein: {
      schranke: [490,0,43,149,22,100,247,0,60,150,30,99,806,0,76,148,38,97,883,0,89,145,44,94,1242,0,100,139,50,90,1759,0,109,130,55,84,111,164,118,120,59,78,1146,164,128,107,64,70,1528,295,137,94,69,63,1890,669,141,80,71,55,675,754,142,64,71,46,0,754,141,80,70,55,1666,295,137,94,68,63,757,164,129,108,65,71,230,164,118,120,59,78,1648,0,110,131,55,85,1445,0,101,138,51,89,973,0,89,145,45,94,534,0,75,149,38,97,308,0,60,150,30,99,610,0,43,149,21,100,369,0,59,150,30,99,654,0,75,149,38,97,1063,0,88,145,44,94,1343,0,101,139,51,90,1869,0,110,130,55,84,349,164,118,120,59,78,887,164,128,108,64,71,1804,295,137,94,68,63,451,754,141,79,71,54,818,754,142,64,71,46,142,754,142,80,71,55,0,398,137,94,69,62,1016,164,129,108,65,70,468,164,118,119,59,77,0,164,110,130,55,84,1547,0,100,138,50,89,1152,0,89,145,45,94,730,0,75,149,38,97,429,0,60,150,30,99],
      "l0-steh-0": [660,582,23,84,11,78],
      "l0-steh-1": [593,754,40,79,20,77],
      "l0-steh-2": [684,582,23,84,12,78],
      "l0-steh-3": [708,582,40,84,20,78],
      "l0-geh1-0": [1320,669,46,82,21,78],
      "l0-geh1-1": [196,493,39,87,20,77],
      "l0-geh1-2": [749,582,46,84,25,78],
      "l0-geh1-3": [373,398,38,92,19,78],
      "l0-geh2-0": [796,582,47,84,22,78],
      "l0-geh2-1": [236,493,38,87,19,77],
      "l0-geh2-2": [1367,669,46,82,25,78],
      "l0-geh2-3": [412,398,38,92,19,78],
      "l0-hoch-0": [1321,164,23,102,11,96],
      "l0-hoch-1": [275,493,52,87,26,85],
      "l0-hoch-2": [1345,164,23,102,12,96],
      "l0-hoch-3": [328,493,51,87,26,81],
      "l0-fuchtel1-0": [1369,164,39,102,11,96],
      "l0-fuchtel1-1": [724,398,49,90,29,88],
      "l0-fuchtel1-2": [844,582,40,84,29,78],
      "l0-fuchtel1-3": [885,582,49,84,20,79],
      "l0-fuchtel2-0": [935,582,38,84,10,78],
      "l0-fuchtel2-1": [974,582,57,84,24,82],
      "l0-fuchtel2-2": [696,295,38,99,28,93],
      "l0-fuchtel2-3": [1032,582,58,84,34,79],
      "l3-steh-0": [1334,398,29,89,14,83],
      "l3-steh-1": [97,582,40,85,20,83],
      "l3-steh-2": [1364,398,30,89,16,83],
      "l3-steh-3": [380,493,41,87,21,82],
      "l3-geh1-0": [1405,493,47,86,22,83],
      "l3-geh1-1": [451,398,38,92,19,83],
      "l3-geh1-2": [1395,398,47,89,25,83],
      "l3-geh1-3": [1204,295,39,96,20,82],
      "l3-geh2-0": [1634,398,46,88,22,82],
      "l3-geh2-1": [177,398,38,93,19,83],
      "l3-geh2-2": [1453,493,47,86,25,82],
      "l3-geh2-3": [1244,295,38,96,19,82],
      "l3-hoch-0": [1409,164,30,102,14,96],
      "l3-hoch-1": [422,493,51,87,26,85],
      "l3-hoch-2": [1440,164,30,102,16,96],
      "l3-hoch-3": [474,493,52,87,26,82],
      "l3-fuchtel1-0": [1471,164,43,102,14,96],
      "l3-fuchtel1-1": [774,398,50,90,29,88],
      "l3-fuchtel1-2": [1681,398,43,88,29,82],
      "l3-fuchtel1-3": [527,493,49,87,21,82],
      "l3-fuchtel2-0": [1725,398,41,88,14,82],
      "l3-fuchtel2-1": [1515,164,57,102,24,83],
      "l3-fuchtel2-2": [587,164,59,112,45,93],
      "l3-fuchtel2-3": [577,493,57,87,34,82],
      "grosi-geh1-0": [646,669,46,83,22,79],
      "grosi-geh1-1": [635,493,41,87,22,77],
      "grosi-geh1-2": [138,582,47,85,25,79],
      "grosi-geh1-3": [1283,295,41,96,19,82],
      "grosi-geh2-0": [186,582,46,85,21,79],
      "grosi-geh2-1": [677,493,41,87,22,77],
      "grosi-geh2-2": [693,669,46,83,25,79],
      "grosi-geh2-3": [1325,295,41,96,19,82],
      "grosi-stock0-0": [1443,398,42,89,15,79],
      "grosi-stock0-1": [285,754,42,80,22,77],
      "grosi-stock0-2": [233,582,42,85,27,79],
      "grosi-stock0-3": [735,295,43,99,21,82],
      "grosi-stock1-0": [1367,295,61,96,16,90],
      "grosi-stock1-1": [1275,164,45,106,22,103],
      "grosi-stock1-2": [647,164,59,109,43,103],
      "grosi-stock1-3": [1767,398,45,88,24,82],
      "chauffeur-steh-0": [1486,398,30,89,15,83],
      "chauffeur-steh-1": [276,582,40,85,20,83],
      "chauffeur-steh-2": [1517,398,29,89,15,83],
      "chauffeur-steh-3": [719,493,40,87,20,82],
      "chauffeur-fuchtel1-0": [1573,164,43,102,14,96],
      "chauffeur-fuchtel1-1": [825,398,49,90,29,88],
      "chauffeur-fuchtel1-2": [1547,398,43,89,29,83],
      "chauffeur-fuchtel1-3": [760,493,49,87,20,82],
      "chauffeur-fuchtel2-0": [1591,398,42,89,14,83],
      "chauffeur-fuchtel2-1": [317,582,58,85,24,83],
      "chauffeur-fuchtel2-2": [779,295,42,99,28,93],
      "chauffeur-fuchtel2-3": [810,493,58,87,34,82],
      "l1-steh-0": [1091,582,24,84,12,78],
      "l1-steh-1": [328,754,40,80,20,77],
      "l1-steh-2": [1116,582,23,84,12,78],
      "l1-steh-3": [1140,582,40,84,20,78],
      "l1-geh1-0": [1414,669,46,82,21,78],
      "l1-geh1-1": [869,493,39,87,20,77],
      "l1-geh1-2": [1181,582,46,84,25,78],
      "l1-geh1-3": [490,398,38,92,19,78],
      "l1-geh2-0": [1228,582,47,84,22,78],
      "l1-geh2-1": [909,493,38,87,19,77],
      "l1-geh2-2": [1461,669,46,82,25,78],
      "l1-geh2-3": [529,398,38,92,19,78],
      "l1-hoch-0": [1617,164,23,102,11,96],
      "l1-hoch-1": [1813,398,52,88,26,85],
      "l1-hoch-2": [1641,164,24,102,12,96],
      "l1-hoch-3": [948,493,51,87,26,81],
      "l1-fuchtel1-0": [1666,164,40,102,12,96],
      "l1-fuchtel1-1": [875,398,49,90,29,88],
      "l1-fuchtel1-2": [1276,582,40,84,29,78],
      "l1-fuchtel1-3": [1317,582,49,84,20,79],
      "l1-fuchtel2-0": [1367,582,39,84,11,78],
      "l1-fuchtel2-1": [1407,582,57,84,24,82],
      "l1-fuchtel2-2": [822,295,39,99,28,93],
      "l1-fuchtel2-3": [1465,582,58,84,34,79],
      "l4-steh-0": [1524,582,31,84,15,78],
      "l4-steh-1": [369,754,40,80,20,78],
      "l4-steh-2": [1556,582,31,84,16,78],
      "l4-steh-3": [1588,582,40,84,20,79],
      "l4-geh1-0": [1794,669,47,81,22,78],
      "l4-geh1-1": [1000,493,38,87,19,78],
      "l4-geh1-2": [1629,582,47,84,25,78],
      "l4-geh1-3": [216,398,39,93,20,79],
      "l4-geh2-0": [1677,582,46,84,22,78],
      "l4-geh2-1": [1039,493,38,87,19,77],
      "l4-geh2-2": [1508,669,47,82,25,78],
      "l4-geh2-3": [568,398,38,92,19,78],
      "l4-hoch-0": [1707,164,31,102,15,96],
      "l4-hoch-1": [1078,493,51,87,26,85],
      "l4-hoch-2": [1739,164,31,102,16,96],
      "l4-hoch-3": [1501,493,52,86,26,81],
      "l4-fuchtel1-0": [1771,164,44,102,15,96],
      "l4-fuchtel1-1": [925,398,50,90,29,88],
      "l4-fuchtel1-2": [1724,582,44,84,29,78],
      "l4-fuchtel1-3": [740,669,50,83,21,78],
      "l4-fuchtel2-0": [1769,582,43,84,16,78],
      "l4-fuchtel2-1": [791,669,58,83,24,81],
      "l4-fuchtel2-2": [862,295,43,99,27,93],
      "l4-fuchtel2-3": [850,669,57,83,34,78],
      "bau-steh-0": [1554,493,28,86,13,80],
      "bau-steh-1": [908,669,40,83,20,80],
      "bau-steh-2": [1583,493,28,86,15,80],
      "bau-steh-3": [1612,493,40,86,20,80],
      "bau-geh1-0": [1813,582,46,84,21,80],
      "bau-geh1-1": [976,398,39,90,20,80],
      "bau-geh1-2": [1653,493,46,86,25,80],
      "bau-geh1-3": [1429,295,38,95,19,80],
      "bau-geh2-0": [1700,493,47,86,22,80],
      "bau-geh2-1": [1016,398,38,90,19,80],
      "bau-geh2-2": [1860,582,46,84,25,80],
      "bau-geh2-3": [138,398,38,94,19,80],
      "bau-huefte-0": [1748,493,28,86,13,80],
      "bau-huefte-1": [949,669,54,83,27,80],
      "bau-huefte-2": [1777,493,28,86,15,80],
      "bau-huefte-3": [1806,493,55,86,28,80],
      "bau-schaufel0-0": [1862,493,58,86,13,80],
      "bau-schaufel0-1": [1112,295,91,98,46,81],
      "bau-schaufel0-2": [1468,295,59,95,46,80],
      "bau-schaufel0-3": [906,295,40,99,21,81],
      "bau-schaufel1-0": [1921,493,59,86,13,80],
      "bau-schaufel1-1": [1004,669,91,83,46,81],
      "bau-schaufel1-2": [1981,493,59,86,46,80],
      "bau-schaufel1-3": [0,582,43,86,20,81],
      "patient-geh1-0": [1556,669,47,82,22,79],
      "patient-geh1-1": [1055,398,38,90,19,80],
      "patient-geh1-2": [376,582,46,85,25,79],
      "patient-geh1-3": [256,398,38,93,19,79],
      "patient-geh2-0": [423,582,47,85,22,79],
      "patient-geh2-1": [1094,398,38,90,19,80],
      "patient-geh2-2": [1604,669,47,82,25,79],
      "patient-geh2-3": [295,398,38,93,20,79],
      "patient-fuchtel1-0": [1816,164,44,102,16,96],
      "patient-fuchtel1-1": [1133,398,49,90,29,88],
      "patient-fuchtel1-2": [471,582,44,85,29,79],
      "patient-fuchtel1-3": [707,164,49,109,20,103],
      "patient-fuchtel2-0": [516,582,43,85,15,79],
      "patient-fuchtel2-1": [1096,669,57,83,24,81],
      "patient-fuchtel2-2": [947,295,43,99,28,93],
      "patient-fuchtel2-3": [1907,582,58,84,34,78],
      "l2-steh-0": [1966,582,23,84,11,78],
      "l2-steh-1": [634,754,40,79,20,77],
      "l2-steh-2": [1990,582,23,84,12,78],
      "l2-steh-3": [0,669,40,84,20,78],
      "l2-geh1-0": [1652,669,46,82,21,78],
      "l2-geh1-1": [1130,493,39,87,20,77],
      "l2-geh1-2": [41,669,46,84,25,78],
      "l2-geh1-3": [607,398,38,92,19,78],
      "l2-geh2-0": [88,669,47,84,22,78],
      "l2-geh2-1": [1170,493,38,87,19,77],
      "l2-geh2-2": [1699,669,46,82,25,78],
      "l2-geh2-3": [646,398,38,92,19,78],
      "l2-hoch-0": [1861,164,23,102,11,96],
      "l2-hoch-1": [1209,493,52,87,26,85],
      "l2-hoch-2": [1885,164,23,102,12,96],
      "l2-hoch-3": [1262,493,51,87,26,81],
      "l2-fuchtel1-0": [1909,164,39,102,11,96],
      "l2-fuchtel1-1": [1183,398,49,90,29,88],
      "l2-fuchtel1-2": [136,669,40,84,29,78],
      "l2-fuchtel1-3": [177,669,49,84,20,79],
      "l2-fuchtel2-0": [227,669,38,84,10,78],
      "l2-fuchtel2-1": [266,669,57,84,24,82],
      "l2-fuchtel2-2": [991,295,38,99,28,93],
      "l2-fuchtel2-3": [324,669,58,84,34,79],
      "l5-steh-0": [383,669,23,84,11,78],
      "l5-steh-1": [410,754,40,80,20,78],
      "l5-steh-2": [407,669,23,84,13,78],
      "l5-steh-3": [431,669,40,84,20,79],
      "l5-geh1-0": [1842,669,47,81,22,78],
      "l5-geh1-1": [1314,493,38,87,19,78],
      "l5-geh1-2": [472,669,47,84,25,78],
      "l5-geh1-3": [334,398,38,93,20,79],
      "l5-geh2-0": [520,669,46,84,22,78],
      "l5-geh2-1": [1866,398,38,88,19,78],
      "l5-geh2-2": [1746,669,47,82,25,78],
      "l5-geh2-3": [685,398,38,92,19,78],
      "l5-hoch-0": [1949,164,23,102,10,96],
      "l5-hoch-1": [1353,493,51,87,26,85],
      "l5-hoch-2": [1973,164,23,102,13,96],
      "l5-hoch-3": [44,582,52,86,26,81],
      "l5-fuchtel1-0": [1997,164,39,102,10,96],
      "l5-fuchtel1-1": [1233,398,50,90,29,88],
      "l5-fuchtel1-2": [567,669,39,84,29,78],
      "l5-fuchtel1-3": [1154,669,49,83,21,78],
      "l5-fuchtel2-0": [607,669,38,84,11,78],
      "l5-fuchtel2-1": [1204,669,57,83,24,81],
      "l5-fuchtel2-2": [1030,295,38,99,27,93],
      "l5-fuchtel2-3": [1262,669,57,83,34,78],
      "bauer-steh-0": [1905,398,30,88,15,82],
      "bauer-steh-1": [560,582,40,85,20,82],
      "bauer-steh-2": [1936,398,29,88,15,82],
      "bauer-steh-3": [1966,398,40,88,20,82],
      "bauer-fuchtel1-0": [652,295,43,101,14,95],
      "bauer-fuchtel1-1": [1284,398,49,90,29,87],
      "bauer-fuchtel1-2": [0,493,43,88,29,82],
      "bauer-fuchtel1-3": [44,493,49,88,20,82],
      "bauer-fuchtel2-0": [94,493,42,88,14,82],
      "bauer-fuchtel2-1": [601,582,58,85,24,82],
      "bauer-fuchtel2-2": [1069,295,42,99,28,93],
      "bauer-fuchtel2-3": [137,493,58,88,34,82],
      bank0: [0,295,162,102,81,67],
      bank1: [163,295,162,102,81,67],
      bank2: [326,295,162,102,81,67],
      bank3: [489,295,162,102,81,67],
      kegel: [1437,754,30,41,15,29],
      laterne0: [961,754,24,64,12,57],
      laterne1: [986,754,24,64,12,57],
      schirm0: [1011,754,70,60,35,30],
      schirm1: [1082,754,70,60,35,30],
      schirm2: [1153,754,70,60,35,30],
      schirm3: [1224,754,70,60,35,30],
      schirm4: [1295,754,70,60,35,30],
      schirm5: [1366,754,70,60,35,30],
      kuh: [0,0,246,163,109,139],
    },
    schatten: {
      "s-auto": [551,691,39,23,19,11,591,691,39,23,19,11,0,691,40,25,20,12,379,662,39,27,19,13,293,631,38,29,18,14,737,599,37,30,18,14,816,532,35,32,17,15,852,532,32,32,16,15,461,497,30,33,14,16,258,461,29,34,13,16,288,461,27,34,12,16,316,461,29,34,14,16,492,497,30,33,14,16,523,497,33,33,15,16,885,532,36,32,17,15,0,599,38,31,18,15,332,631,38,29,17,14,419,662,39,27,18,13,41,691,40,25,19,12,418,691,40,24,19,11,631,691,39,23,18,11,671,691,40,23,19,11,82,691,40,25,19,12,459,662,40,27,19,13,371,631,38,29,17,14,39,599,37,31,17,15,922,532,36,32,17,16,557,497,33,33,16,16,591,497,30,33,14,16,622,497,28,33,13,16,651,497,28,33,13,16,680,497,29,33,14,16,710,497,30,33,14,16,741,497,33,33,16,16,77,599,35,31,17,16,775,599,37,30,18,14,410,631,38,29,18,14,500,662,39,27,19,14,123,691,39,25,19,12,712,691,40,23,20,12],
      "s-bus": [900,662,43,26,19,12,540,662,43,27,19,12,784,631,44,28,20,13,813,599,43,30,19,14,113,599,43,31,19,14,775,497,41,33,17,15,346,461,40,34,17,15,452,424,38,35,16,16,491,424,36,35,15,16,972,385,34,36,14,16,0,424,32,36,14,16,528,424,34,35,15,16,33,424,37,36,16,16,563,424,40,35,17,16,387,461,41,34,17,16,429,461,42,34,18,16,817,497,44,33,18,16,959,532,44,32,18,16,857,599,44,30,18,15,829,631,44,28,19,13,604,424,43,35,18,13,648,424,45,35,19,13,449,631,45,29,19,13,71,424,44,36,18,14,157,599,44,31,18,15,862,497,42,33,17,16,472,461,41,34,18,17,514,461,38,34,16,17,553,461,36,34,15,17,694,424,34,35,14,17,590,461,32,34,13,17,623,461,34,34,14,17,658,461,36,34,15,17,695,461,38,34,16,17,734,461,40,34,18,17,905,497,42,33,19,17,948,497,43,33,19,17,202,599,43,31,19,16,495,631,44,29,19,15,874,631,43,28,18,14],
      "s-cabrio": [238,717,39,21,19,10,753,691,39,23,19,11,163,691,40,25,20,12,584,662,39,27,19,13,540,631,38,29,19,14,902,599,36,30,17,14,246,599,34,31,16,15,0,566,32,32,16,15,992,497,30,33,14,16,0,532,28,33,13,16,29,532,26,33,12,16,56,532,28,33,13,16,85,532,30,33,14,16,116,532,33,33,15,16,281,599,35,31,16,15,939,599,36,30,17,15,918,631,38,28,17,13,624,662,39,27,18,13,204,691,40,25,19,12,793,691,40,23,19,11,124,717,39,22,19,10,834,691,39,23,18,11,245,691,40,25,19,12,664,662,40,27,19,13,579,631,38,29,17,15,976,599,37,30,17,15,33,566,35,32,17,16,69,566,32,32,15,16,102,566,30,32,14,16,133,566,27,32,12,16,161,566,27,32,12,16,189,566,28,32,13,16,150,532,30,33,14,17,181,532,31,33,15,17,317,599,34,31,17,16,0,631,36,30,17,15,618,631,37,29,18,15,705,662,39,27,18,14,286,691,39,25,19,13,874,691,39,23,19,12],
      "s-mensch": [545,800,22,12,5,8],
      "s-bank": [914,691,50,23,23,15],
      "s-kegel": [568,800,14,9,5,4],
      "s-laterne": [253,800,21,13,3,3],
      "s-kuehe": [794,762,30,17,12,8,825,762,30,17,12,8,856,762,30,17,12,8,136,762,29,18,11,8,166,762,28,18,11,8,928,717,28,20,11,9,571,741,27,19,11,8,278,717,26,21,10,9,305,717,24,21,10,10,164,717,24,22,10,10,965,691,23,23,10,10,330,717,22,21,10,10,353,717,23,21,10,10,377,717,24,21,10,10,957,717,24,20,10,10,982,717,25,20,10,10,195,762,26,18,10,9,222,762,26,18,11,9,249,762,27,18,11,9,887,762,27,17,11,8,915,762,27,17,11,8,277,762,27,18,11,9,599,741,27,19,11,9,627,741,26,19,10,9,0,741,25,20,10,9,26,741,25,20,11,9,189,717,24,22,10,10,214,717,23,22,10,10,989,691,23,23,10,10,0,717,23,23,10,10,24,717,23,23,10,10,48,717,23,23,9,10,72,717,25,23,10,10,98,717,25,23,10,10,402,717,27,21,11,9,52,741,28,20,11,9,81,741,29,20,11,9,654,741,29,19,11,9,305,762,29,18,11,8,943,762,31,17,12,8],
      "s-laster0": [43,301,53,41,23,15,97,301,55,41,24,15,0,258,55,42,24,16,0,214,55,43,25,17,403,168,54,44,24,18,777,121,52,45,23,19,0,121,50,46,21,20,51,121,47,46,20,20,99,121,43,46,17,20,143,121,41,46,15,20,185,121,42,46,16,20,228,121,45,46,18,20,830,121,48,45,19,20,879,121,52,45,20,20,932,121,55,45,21,20,458,168,57,44,23,20,56,258,58,42,23,20,153,301,59,41,23,20,274,121,60,46,24,20,0,168,60,45,25,19,56,214,59,43,25,17,115,258,60,42,25,16,176,258,61,42,25,16,116,214,60,43,25,17,516,168,58,44,23,18,238,258,57,42,22,20,335,121,54,46,20,20,390,121,51,46,20,20,442,121,49,46,19,20,492,121,45,46,17,20,538,121,42,46,16,20,61,168,42,45,17,20,296,258,44,42,18,20,341,258,47,42,20,20,389,258,50,42,22,20,213,301,52,41,23,20,448,301,53,40,23,20,235,344,54,39,23,20,491,344,54,38,23,20,729,424,54,35,24,18],
      "s-laster1": [218,566,56,32,22,14,213,532,57,33,23,14,775,461,57,34,23,14,225,385,58,37,23,16,502,301,56,40,22,18,440,258,54,42,21,18,177,214,53,43,20,20,958,63,49,47,18,22,581,121,46,46,16,22,104,168,43,45,16,22,575,168,40,44,15,21,148,168,43,45,16,21,616,168,46,44,17,20,231,214,50,43,19,19,282,214,52,43,20,19,335,214,55,43,21,20,495,258,56,42,22,19,559,301,57,40,22,19,116,424,57,36,23,17,271,532,57,33,23,15,275,566,57,32,24,14,329,532,58,33,24,14,784,424,58,35,23,15,284,385,58,37,23,16,617,301,57,40,22,17,552,258,55,42,21,18,391,214,52,43,20,19,663,168,49,44,18,20,192,168,46,45,17,21,239,168,42,45,15,21,713,168,40,44,15,20,282,168,43,45,16,21,754,168,47,44,18,20,444,214,51,43,20,19,496,214,53,43,21,19,550,214,55,43,22,20,608,258,57,42,23,20,675,301,57,40,22,19,343,385,57,37,22,18,388,532,56,33,22,16],
      "s-post": [833,461,76,34,33,15,651,63,77,50,34,16,282,63,77,52,34,18,326,168,76,45,33,20,807,63,73,48,31,22,360,63,69,52,29,24,836,0,64,58,26,28,590,0,58,59,24,28,446,0,52,60,21,29,53,0,45,61,18,29,99,0,39,61,16,29,139,0,44,61,19,29,499,0,51,60,22,29,649,0,57,59,25,29,901,0,63,57,28,28,71,63,68,56,30,28,430,63,71,52,31,26,628,121,73,46,32,23,666,258,75,42,33,21,401,385,76,37,34,17,910,461,76,34,34,15,729,63,77,50,35,16,502,63,76,52,34,18,702,121,74,46,33,20,579,63,71,51,31,22,140,63,67,56,29,25,707,0,61,59,26,27,184,0,57,61,24,28,242,0,50,61,21,28,293,0,44,61,19,28,551,0,38,60,16,28,338,0,47,61,20,28,0,0,52,62,21,29,386,0,59,61,25,29,769,0,66,59,28,28,0,63,70,57,30,27,208,63,73,54,31,26,881,63,76,48,33,23,742,258,76,42,33,20,478,385,77,37,34,18],
      "s-rettung": [944,662,47,26,23,12,957,631,48,28,23,12,352,599,47,31,22,13,0,497,48,34,23,14,556,385,46,37,22,16,733,301,43,40,21,17,266,301,42,41,20,18,606,214,38,43,18,19,802,168,36,44,16,20,819,258,34,42,14,19,645,214,33,43,12,20,839,168,37,44,14,20,679,214,41,43,15,19,721,214,45,43,18,19,854,258,48,42,19,19,290,344,51,39,20,17,546,344,53,38,21,17,843,424,55,35,22,16,333,566,55,32,22,15,0,662,55,28,23,13,745,662,54,27,22,12,800,662,55,27,23,13,56,662,55,28,22,14,400,599,54,31,22,16,445,532,53,33,21,16,600,344,51,38,20,19,342,344,48,39,18,19,777,301,44,40,17,20,822,301,41,40,15,20,864,301,37,40,14,20,902,301,34,40,13,20,937,301,35,40,14,20,973,301,37,40,17,20,0,344,39,40,18,20,652,344,42,38,20,19,603,385,45,37,22,19,899,424,46,35,22,18,499,532,47,33,23,17,37,631,48,30,23,15,112,662,48,28,24,14],
      "s-schranke": [946,424,21,35,6,14,174,424,25,36,8,15,968,424,30,35,10,15,49,497,34,34,12,15,389,566,37,32,14,14,86,631,41,30,16,13,856,662,43,27,16,12,326,691,45,25,16,11,430,717,46,21,16,9,975,762,48,17,18,7,0,800,47,14,16,6,0,782,48,17,18,7,477,717,46,21,16,9,459,691,45,24,16,10,161,662,43,28,16,12,455,599,41,31,16,13,547,532,37,33,14,14,84,497,34,34,12,14,200,424,30,36,10,15,231,424,26,36,8,15,258,424,21,36,6,15,280,424,26,36,8,15,119,497,30,34,10,14,150,497,34,34,12,14,427,566,38,32,14,13,497,599,41,31,16,13,205,662,43,28,16,12,505,691,45,24,16,10,524,717,46,21,16,9,49,782,47,17,16,7,275,800,47,13,16,5,335,762,47,18,16,7,571,717,46,21,16,9,372,691,45,25,16,11,249,662,43,28,16,12,128,631,40,30,14,13,585,532,38,33,14,14,185,497,34,34,12,14,0,461,30,35,10,14,31,461,26,35,8,14],
      "s-toeffli": [374,782,26,16,12,8,401,782,26,16,12,8,428,782,25,16,11,8,454,782,25,16,11,8,383,762,25,18,11,9,409,762,25,18,10,9,111,741,23,20,9,10,135,741,23,20,9,10,618,717,22,21,9,10,641,717,22,21,9,10,664,717,22,21,8,10,687,717,23,21,9,10,711,717,23,21,9,10,159,741,24,20,10,10,684,741,24,19,9,9,435,762,25,18,10,9,97,782,26,17,11,8,480,782,26,16,11,8,507,782,27,16,11,8,535,782,26,16,11,8,562,782,27,16,12,8,590,782,27,16,12,8,124,782,27,17,11,8,461,762,26,18,11,8,709,741,26,19,11,9,736,741,25,19,10,9,762,741,24,19,9,9,184,741,24,20,9,10,735,717,23,21,9,10,759,717,23,21,8,10,783,717,22,21,8,10,806,717,22,21,9,10,209,741,22,20,9,10,232,741,23,20,10,10,787,741,24,19,10,10,488,762,25,18,11,8,514,762,25,18,11,8,152,782,25,17,12,8,178,782,25,17,11,8,618,782,26,16,12,8],
      "s-traktor0": [293,662,42,28,21,14,336,662,42,28,20,13,656,631,42,29,21,13,169,631,41,30,20,14,539,599,40,31,20,14,580,599,39,31,20,14,624,532,38,33,19,15,220,497,37,34,17,15,58,461,37,35,17,15,649,385,37,37,16,16,695,344,37,38,16,16,687,385,38,37,16,16,307,424,39,36,15,15,726,385,40,37,16,16,258,497,41,34,16,15,663,532,43,33,17,15,466,566,44,32,17,15,733,344,44,38,18,16,778,344,45,38,18,16,824,344,45,38,18,16,870,344,44,38,18,16,915,344,45,38,19,16,961,344,45,38,18,16,0,385,44,38,17,16,45,385,44,38,17,16,90,385,42,38,16,16,133,385,41,38,16,16,511,566,40,32,15,16,552,566,39,32,15,16,592,566,38,32,16,16,631,566,37,32,16,16,669,566,38,32,17,16,708,566,37,32,17,16,620,599,38,31,18,16,659,599,38,31,19,16,698,599,38,31,19,16,211,631,39,30,19,16,251,631,41,30,21,16,699,631,41,29,20,15,741,631,42,29,21,15],
      "s-traktor1": [746,566,52,32,24,15,799,566,53,32,25,15,707,532,54,33,25,15,300,497,52,34,24,16,347,424,51,36,23,17,767,385,49,37,22,17,40,344,47,40,20,19,309,301,45,41,20,20,903,258,42,42,18,21,767,214,40,43,18,21,877,168,38,44,17,22,808,214,39,43,17,21,848,214,42,43,18,21,355,301,46,41,20,20,88,344,48,40,20,20,391,344,49,39,21,19,817,385,50,37,21,18,96,461,52,35,23,17,149,461,54,35,24,17,762,532,53,33,24,15,853,566,53,32,24,15,907,566,54,32,25,15,353,497,53,34,23,16,204,461,53,35,24,16,868,385,51,37,22,18,175,385,49,38,21,19,137,344,48,40,20,20,946,258,45,42,19,21,891,214,43,43,18,21,916,168,40,44,17,22,957,168,37,44,16,22,935,214,40,43,18,22,0,301,42,42,18,21,402,301,45,41,20,21,186,344,48,40,21,20,441,344,49,39,22,20,920,385,51,37,23,19,399,424,52,36,24,19,407,497,53,34,24,18,962,566,53,32,25,16],
      "s-velos0": [812,741,25,19,9,8,256,741,23,20,8,9,838,741,25,19,9,8,864,741,26,19,9,9,891,741,26,19,10,9,918,741,27,19,11,9,946,741,27,19,10,9,974,741,27,19,10,9,0,762,27,19,10,9,28,762,28,19,10,9,540,762,27,18,10,9,204,782,27,17,10,8,568,762,28,18,12,9,597,762,27,18,11,9,625,762,27,18,11,9,653,762,26,18,11,9,680,762,26,18,11,9,57,762,25,19,11,9,83,762,24,19,10,9,280,741,23,20,10,9,304,741,23,20,10,9,328,741,21,20,10,9,829,717,22,21,10,9,852,717,23,21,10,9,350,741,24,20,10,9,876,717,24,21,10,9,375,741,25,20,10,9,401,741,26,20,10,9,428,741,27,20,10,9,108,762,27,19,11,9,707,762,28,18,11,8,232,782,27,17,10,8,260,782,28,17,10,8,736,762,28,18,10,8,765,762,28,18,10,8,456,741,28,20,10,9,485,741,28,20,10,9,514,741,27,20,10,9,542,741,28,20,11,9,901,717,26,21,10,10],
      "s-velos1": [48,800,23,14,8,6,323,800,23,13,8,6,347,800,23,13,8,6,371,800,22,13,7,6,394,800,22,13,7,6,72,800,22,14,7,7,837,782,21,15,7,7,859,782,21,15,7,7,289,782,20,17,6,8,645,782,20,16,6,7,666,782,21,16,7,7,688,782,19,16,6,7,708,782,20,16,7,7,881,782,20,15,7,7,902,782,19,15,7,7,417,800,20,13,8,6,438,800,20,13,8,6,459,800,20,13,8,6,95,800,20,14,8,6,116,800,21,14,9,6,480,800,21,13,9,6,502,800,21,13,9,6,524,800,20,13,8,6,922,782,20,15,8,6,138,800,19,14,8,6,943,782,19,15,7,7,963,782,20,15,7,7,729,782,20,16,7,8,750,782,20,16,7,7,310,782,20,17,7,8,331,782,20,17,7,8,352,782,21,17,7,8,771,782,21,16,8,7,793,782,20,16,6,7,814,782,22,16,7,7,984,782,22,15,7,7,158,800,22,14,7,6,181,800,23,14,8,6,205,800,23,14,8,6,229,800,23,14,8,6],
    },
  };
  const PUNKTE = 120, PUNKTE_S = 30; // Bildpunkte je Einheit: in den Bogen, im Bogen der Schatten
  const RAND = 0.2, PLATTE = { quer: [25.5, 17], hoch: [15.18, 27] }; // so viel Welt zeigt das Dorf (Einheiten des Bildschirms)
  const BILD = new Map(), fehlt = new Set(); // was geladen ist, was nicht kam
  let bereit = false;
  function ladeListe(liste, zugleich, melde) {
    let i = 0, fertig = 0; const neu = liste.filter((n) => !BILD.has(n)); melde?.(0);
    const einer = () => {
      if (i >= neu.length) return Promise.resolve(); const name = neu[i]; i += 1;
      return new Promise((ja) => {
        const b = new Image(); let mal = 0; b.decoding = "async";
        b.onload = () => { const da = () => { BILD.set(name, b); fehlt.delete(name); ja(); }; if (b.decode) b.decode().then(da, da); else da(); };
        // Bei schlechtem Netz noch dreimal, mit längeren Pausen; dann geht es ohne.
        b.onerror = () => { mal += 1; if (mal < 4) window.setTimeout(() => { b.src = `${ORT}${name}.webp${STAND}`; }, 500 * mal * mal); else { fehlt.add(name); ja(); } };
        b.src = `${ORT}${name}.webp${STAND}`;
      }).then(() => { fertig += 1; melde?.(fertig / neu.length); return einer(); });
    };
    return Promise.all(Array.from({ length: zugleich }, einer));
  }
  const lageJetzt = () => (view.quer ? "quer" : "hoch"), platteVon = (art) => `dorf-${lageJetzt()}-${art}`;
  const ARTEN_L = ["morgen", "regen", "abend", "nacht", "schnee"];

  // ---------------------------------------------------------------------------
  // Das Dorf: einmal aufgelegt, das nächste im Voraus
  // ---------------------------------------------------------------------------
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // jetzt liegt auf, bald wird vorbereitet, blende: 0 bis 1 von jetzt zu bald
  const grund = { jetzt: null, jetztArt: "", bald: null, baldArt: "", bau: null, blende: 0, ersatz: false };
  // Einmal quer durch: m malt mit g auf einer anderen Fläche.
  function aufFlaeche(c, art, m) { const g0 = g, a0 = stNr; g = c.getContext("2d"); stimme(art); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); const r = m(); g = g0; stimme(a0); return r; }
  function grundFertig(art) { const c = leinwand(canvas.width, canvas.height), bau = dorf(art); while (!aufFlaeche(c, art, () => bau.next()).done); return c; }
  function vormalen() { const S = lauf(), art = S ? S.wetter : "morgen"; FARBE.clear(); SPRITE.clear(); spritePunkte = 0; grund.ersatz = !BILD.has(platteVon(art)); grund.jetzt = grundFertig(art); grund.jetztArt = art; if (bereit) dorfHolen(); grund.bald = null; grund.baldArt = ""; grund.bau = null; grund.blende = 0; }
  function grundTakt(S, dt) {
    // Ist das nächste Bild noch unterwegs, bleibt das alte liegen.
    const da = (art) => BILD.has(platteVon(art)) || fehlt.has(platteVon(art));
    if (grund.ersatz && BILD.has(platteVon(grund.jetztArt))) { grund.ersatz = false; grund.jetzt = grundFertig(grund.jetztArt); }
    if (S.wetter !== grund.jetztArt) {
      if (!da(S.wetter)) return;
      if (grund.baldArt !== S.wetter) { grund.bald = leinwand(canvas.width, canvas.height); grund.baldArt = S.wetter; grund.bau = dorf(S.wetter, true); grund.blende = 0; }
      if (grund.bau) { if (aufFlaeche(grund.bald, grund.baldArt, () => grund.bau.next()).done) grund.bau = null; return; }
      grund.blende += dt / 2.4; if (grund.blende >= 1) { grund.jetzt = grund.bald; grund.jetztArt = grund.baldArt; grund.bald = null; grund.baldArt = ""; grund.blende = 0; } return;
    }
    // Das nächste Wetter in Ruhe vorbereiten, ein Stück je Bild
    const n = kern.WETTER[S.wetterNr + 1]; if (!n || grund.blende > 0 || n[0] - S.tick / HZ > 20 || !da(n[1])) return;
    if (grund.baldArt !== n[1]) { grund.bald = leinwand(canvas.width, canvas.height); grund.baldArt = n[1]; grund.bau = dorf(n[1], true); }
    if (grund.bau && aufFlaeche(grund.bald, grund.baldArt, () => grund.bau.next()).done) grund.bau = null;
  }

  // Die Bilder des Dorfs für dieses Gerät: zuerst, was im Lauf zuerst kommt
  const dorfHolen = () => ladeListe(ARTEN_L.map(platteVon), 1);
  // Flach am Boden malen, in Einheiten der Welt (y nach oben)
  function boden(m) { g.save(); const d = view.dpr, s = view.s; g.setTransform(d * s, 0, 0, -d * s * KIPP, d * view.ox, d * view.oy); m(); g.restore(); }
  const schattig = (a = 1) => `rgba(14,16,30,${(st.schatten * 0.3 * a).toFixed(3)})`;
  const BREIT = 1.27; // halbe Breite der Strasse
  // Das Bild schon in der richtigen Grösse. Aus der Datei statt aus dem Bild: Nur dann entpackt
  // und rechnet der Browser neben dem Spiel, und beim Auflegen stockt nichts.
  function* verkleinert(b, w, h) {
    let q = null, da = !window.createImageBitmap; if (!da) window.fetch(b.src).then((a) => a.blob()).then((a) => window.createImageBitmap(a, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" })).then((x) => { q = x; da = true; }, () => { da = true; });
    for (let i = 0; i < 300 && !da; i += 1) yield; return q;
  }
  // Das Bild des Dorfs; wo das Fenster breiter ist, geht es gespiegelt weiter.
  function* dorf(art, nebenbei) {
    let b = BILD.get(platteVon(art)); const s = view.s, [B, H] = PLATTE[lageJetzt()], faerben = !b; let w = B * s, h = H * s, x = view.ox - w / 2, y = view.oy - h / 2; b ||= BILD.get(platteVon("morgen"));
    if (!b) { notDorf(); return; } g.imageSmoothingQuality = "high";
    const d = view.dpr, klein = nebenbei ? yield* verkleinert(b, Math.round(w * d), Math.round(h * d)) : null;
    if (klein) { b = klein; x = Math.round(x * d) / d; y = Math.round(y * d) / d; w = b.width / d; h = b.height / d; } g.drawImage(b, x, y, w, h); yield;
    // Gefaltet wird ein wenig innerhalb des Rands (RAND): Ganz aussen ist das Bild dunkel ausgefranst.
    const R = RAND * s, W = view.cssW, V = view.cssH, l = x + R, r = x + w - R, o = y + R, u = y + h - R;
    for (const [fx, fy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { if (fx < 0 ? l <= 0 : fx > 0 ? r >= W : fy < 0 ? o <= 0 : u >= V) continue; g.save(); g.beginPath(); g.rect(fx > 0 ? r : 0, fy > 0 ? u : 0, fx < 0 ? l : W, fy < 0 ? o : V); g.clip(); g.translate(fx < 0 ? 2 * l : fx > 0 ? 2 * r : 0, fy < 0 ? 2 * o : fy > 0 ? 2 * u : 0); g.scale(fx ? -1 : 1, fy ? -1 : 1); g.drawImage(b, x, y, w, h); g.restore(); yield; }
    // Ist nur das Bild vom Morgen da, hilft es aus, im Licht der Stimmung.
    klein?.close(); if (faerben) { g.globalCompositeOperation = "multiply"; g.fillStyle = `rgb(${st.licht.map((l) => Math.round(l * 255)).join(",")})`; g.fillRect(0, 0, view.cssW, view.cssH); g.globalCompositeOperation = "source-over"; }
  }
  // Ganz ohne Bild: Wiese, Strassen und die Insel, mehr nicht
  function notDorf() {
    g.fillStyle = fb("#7f9a4a"); g.fillRect(0, 0, view.cssW, view.cssH);
    boden(() => {
      g.lineJoin = "round"; for (const [mehr, farbe] of [[0.4, "#b9b6ae"], [0, "#74777d"]]) { g.strokeStyle = fb(farbe); g.lineWidth = 2 * (BREIT + mehr); for (let e = 0; e < 4; e += 1) { g.beginPath(); const a = kern.achse(e); g.moveTo(Math.cos(a) * K.R, Math.sin(a) * K.R); for (let t = 0; t < 26; t += t < 3.4 ? 0.2 : 2) { const p = strasse(e, 0, t); g.lineTo(p[0], p[1]); } g.stroke(); } g.lineWidth = K.SPUR + 0.12 + 2 * mehr; g.beginPath(); g.arc(0, 0, K.R, 0, TAU); g.stroke(); }
      for (const [r0, f] of [[K.R - K.SPUR / 2 - 0.06, "#a8624f"], [1.9, "#7f9a4a"], [1.06, "#b8b3a6"]]) { g.fillStyle = fb(f); g.beginPath(); g.arc(0, 0, r0, 0, TAU); g.fill(); }
      g.fillStyle = fb("#f2c230"); for (let e = 0; e < 4; e += 1) { const a = zebraOrt(e, 1, 0), b = zebraOrt(e, 1, 1), c = zebraOrt(e, 0, 0); for (let i = 0; i < 7; i += 1) { const u = (i + 0.24) / 7, r = (i + 0.78) / 7, P = (k, l) => [a[0] + (c[0] - a[0]) * k + (b[0] - a[0]) * l, a[1] + (c[1] - a[1]) * k + (b[1] - a[1]) * l]; g.beginPath(); for (const q of [P(u, 0), P(r, 0), P(r, 1), P(u, 1)]) g.lineTo(q[0], q[1]); g.closePath(); g.fill(); } }
    });
  }
  // Der Fussgängerstreifen von Arm e: q quer 1 (am Rand der Einfahrt) bis 0 (am anderen Rand), l längs 0 bis 1
  function zebraOrt(e, q, l) { const t = K.ZEBRA - kern.T_LINIE, p = strasse(e, 1, t), n = strasse(e, 1, t + 0.1), ux = (n[0] - p[0]) * 10, uy = (n[1] - p[1]) * 10, z = lerp(-kern.XE - BREIT + 0.04, BREIT - kern.XE - 0.04, q); return [p[0] + ux * l * K.ZEBRA_B - uy * z, p[1] + uy * l * K.ZEBRA_B + ux * z]; }

  // ---------------------------------------------------------------------------
  // Modelle: aus den Bogen, gefärbt und im Licht der Stimmung, auf Vorrat
  // ---------------------------------------------------------------------------
  const RICHTUNGEN = 40, SPRITE = new Map(); let spritePunkte = 0;
  const LACK = ["#cc2a22", "#2763ad", "#f0ede4", "#2f8548", "#e39a1a", "#6a429e", "#2f3844", "#2f9aa2"];
  const AUTOS = [0, 1, 0, 2, 1, 0, 1, 3, 0, 1, 2, 0], FARBEN = { cabrio: ["#c9281f", "#e8bd1e", "#23848f"], gast: ["#2f3844", "#5f7590", "#86222e"], traktor0: ["#2f7f3a", "#c22c20", "#2763ad"], laster: ["#2763ad", "#c22c20", "#35784a"] };
  const WAS_TEIL = { traktor: ["traktor0", "traktor1"], laster: ["laster0", "laster1"] };
  // Was eine Art mit der Farbe f ist: [Modell, Lack]
  function modell(was, f) {
    if (was === "auto") return [`auto${AUTOS[f % 12]}`, LACK[Math.floor(f * 2.7) % 8]]; if (was === "gast") return [`gast${f % 2}`, FARBEN.gast[f % 3]]; if (was === "cabrio" || was === "traktor0") return [was, FARBEN[was][f % 3]]; if (was.startsWith("laster")) return [was, FARBEN.laster[f % 3]];
    return [was === "toeffli" ? `toeffli${f % 3}` : was === "velos" || was === "kuehe" ? `${was}${f % 4}` : was, ""];
  }
  const bogenVon = (name) => { for (const b in ATLAS) if (ATLAS[b][name]) return b; return ""; }, BOGEN = new Map();
  function teilBild(name, nr) { let b = BOGEN.get(name); if (b === undefined) { b = bogenVon(name); BOGEN.set(name, b); } const bild = BILD.get(b); if (!bild) return null; const z = ATLAS[b][name], i = nr * 6; return { b, bild, x: z[i], y: z[i + 1], w: z[i + 2], h: z[i + 3], ax: z[i + 4], ay: z[i + 5] }; }
  // Ein Bild aus dem Bogen in der Grösse des Bildschirms: schwarz, darauf der Lack in seiner Farbe, dann
  // Scheiben, Glanz und Schatten dazu, das Licht darüber und zuletzt ausgeschnitten.
  function faerben(T, lack) {
    const k = Math.min(1, view.s * view.dpr / PUNKTE), w = T.w * k, h = T.h * k, c = leinwand(Math.ceil(w) + 2, Math.ceil(h) + 2), q = c.getContext("2d"), L = lack && BILD.get(`${T.b}-l`), auf = (b) => q.drawImage(b, T.x, T.y, T.w, T.h, 1, 1, w, h), voll = (f) => { q.fillStyle = f; q.fillRect(0, 0, c.width, c.height); };
    q.imageSmoothingQuality = "high"; voll("#000"); if (L) { auf(L); q.globalCompositeOperation = "multiply"; voll(lack); } q.globalCompositeOperation = "lighter"; auf(T.bild);
    if (stNr !== "morgen") { q.globalCompositeOperation = "multiply"; voll(`rgb(${st.licht.map((l) => Math.round(l * 255)).join(",")})`); } q.globalCompositeOperation = "destination-in"; auf(T.bild);
    const m = 1 / (k * PUNKTE) * view.s; return { c, w: c.width * m, h: c.height * m, x: (T.ax * k + 1) * m, y: (T.ay * k + 1) * m, rest: 0 };
  }
  // Je Bild nur wenige neue malen: Fehlt eines, hilft die Richtung daneben aus,
  // oder das Bild von vorhin, wenn gerade das Wetter umschlägt.
  let spriteRest = 6, stAlt = "morgen", stZuletzt = "morgen";
  function merken(id, q) { SPRITE.set(id, q); spritePunkte += q.c.width * q.c.height; while (spritePunkte > 9e6 && SPRITE.size > 60) { const alt = SPRITE.keys().next().value, u = SPRITE.get(alt); spritePunkte -= u.c.width * u.c.height; SPRITE.delete(alt); } return q; }
  const drehRest = (w, k) => { let u = (w - k * TAU / RICHTUNGEN) % TAU; if (u > Math.PI) u -= TAU; else if (u < -Math.PI) u += TAU; return u; }, richtung = (w) => ((Math.round(w / TAU * RICHTUNGEN) % RICHTUNGEN) + RICHTUNGEN) % RICHTUNGEN;
  function aushilfe(name, k, w) { for (const s of [stNr, stAlt]) for (const d of [0, 1, -1, 2, -2, 3, -3]) { const j = (k + d + RICHTUNGEN) % RICHTUNGEN, q = SPRITE.get(`${name}|${j}|${s}`); if (q) { q.rest = drehRest(w, j); return q; } } return null; }
  function sprite(was, f, w) {
    let [name, lack] = modell(was, f); const k = richtung(w); let id = `${name}${lack}|${k}|${stNr}`, q = SPRITE.get(id); if (q) { q.rest = drehRest(w, k); return q; }
    if (stNr !== stZuletzt) { stAlt = stZuletzt; stZuletzt = stNr; } if (spriteRest <= 0) { const h = aushilfe(`${name}${lack}`, k, w); if (h) return h; }
    let T = teilBild(name, k); if (T && lack && !BILD.has(`${T.b}-l`)) T = null;
    // Noch unterwegs: So lange fährt ein gewöhnliches Auto.
    if (!T) { name = "auto1"; lack ||= LACK[2]; id = `${name}${lack}|${k}|${stNr}`; q = SPRITE.get(id); if (q) { q.rest = drehRest(w, k); return q; } T = teilBild(name, k); if (!T) return null; }
    spriteRest -= 1; q = merken(id, faerben(T, lack)); q.rest = drehRest(w, k); return q;
  }
  function teilMalen(was, f, x, y, w, z = 0) { const q = sprite(was, f, w), X = px(x), Y = py(y, z); if (!q) { g.fillStyle = fb(LACK[f % 8]); g.save(); g.translate(X, Y); g.rotate(-w); g.fillRect(-view.s * 0.5, -view.s * 0.25, view.s, view.s * 0.5); g.restore(); } else if (q.rest > 0.004 || q.rest < -0.004) { g.save(); g.translate(X, Y); g.rotate(-q.rest); g.drawImage(q.c, -q.x, -q.y, q.w, q.h); g.restore(); } else g.drawImage(q.c, X - q.x, Y - q.y, q.w, q.h); }
  // Was nur eine Richtung hat: Leute, Kegel, Laternen, Bänkli, die Kuh. X, Y: Ort am Boden auf dem Bildschirm
  function ding(name, X, Y, gr = 1) { const id = `${name}|${stNr}`; let q = SPRITE.get(id); if (!q) { const T = teilBild(name, 0); if (!T) return; q = merken(id, faerben(T, "")); } g.drawImage(q.c, X - q.x * gr, Y - q.y * gr, q.w * gr, q.h * gr); }
  // Der Schatten eines Modells, weich und gerechnet: Licht von links hinten, er fällt nach rechts vorne.
  const SCHATTEN = { auto: "auto", gast: "auto", cabrio: "cabrio", braut: "cabrio", kuehe: "kuehe", toeffli: "toeffli" };
  function schatten(name, w, X, Y, gr = 1, a = 1) { const k = richtung(w), T = teilBild(`s-${name}`, k); if (!T) return; const m = view.s / PUNKTE_S * gr, rest = drehRest(w, k); g.globalAlpha = Math.min(1, st.schatten * a); if (rest > 0.004 || rest < -0.004) { g.save(); g.translate(X, Y); g.rotate(-rest); g.drawImage(T.bild, T.x, T.y, T.w, T.h, -T.ax * m, -T.ay * m, T.w * m, T.h * m); g.restore(); } else g.drawImage(T.bild, T.x, T.y, T.w, T.h, X - T.ax * m, Y - T.ay * m, T.w * m, T.h * m); g.globalAlpha = 1; }
  function schattenVon(t) { const n = t.was === "auto" && AUTOS[t.f % 12] === 3 ? "bus" : t.was === "velos" ? (t.f % 4 === 1 ? "velos1" : "velos0") : SCHATTEN[t.was] || t.was; schatten(n, t.w, px(t.x), py(t.y)); }
  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7, lang = 0.9, hinauf = 0.9) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, lang, hinauf, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > ZAHLEN[i].lang) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y - weich(q.t * 1.6) * q.hinauf), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((q.lang - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.fillStyle = q.farbe; q.text.split("\n").forEach((z, i) => { const Y = y + i * q.gr * view.s * 1.06; g.strokeText(z, x, Y); g.fillText(z, x, Y); }); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Leute
  // ---------------------------------------------------------------------------
  // Bemalte Figuren: l0 bis l5 das Dorf, dazu grosi, bau, bauer, chauffeur und patient.
  // o: wer, blick (0 rechts, 1 hinten, 2 links, 3 vorne), geh, arme (hoch, fuchtel, huefte, stock, schaufel), t Zeit, hopp, hieb
  const LEUTE = ["l0", "l1", "l2", "l3", "l4", "l5"];
  const wohin = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3);
  function mensch(x, y, o) {
    const t = o.t || 0, zwei = (n) => 1 + (Math.floor(t * n) & 1); let h = o.arme === "fuchtel" ? `fuchtel${zwei(5)}` : o.arme === "hoch" ? "hoch" : o.geh ? `geh${zwei(5)}` : o.arme === "stock" || o.arme === "schaufel" ? `${o.arme}${o.hieb > 0.5 ? 1 : 0}` : o.arme || "steh";
    if (!bogenVon(`${o.wer}-${h}-0`)) h = o.wer === "grosi" ? "stock0" : "steh";
    const X = px(x), Y = py(y) - (o.hopp ? Math.abs(Math.sin(t * 7)) * 0.1 : o.geh && zwei(5) === 1 ? 0.02 : 0) * view.s; ding(`${o.wer}-${h}-${o.blick ?? 3}`, X, Y); if (st.nass && o.wer[0] === "l") ding(`schirm${o.wer[1]}`, X + view.s * 0.02, Y - view.s * 0.57);
  }

  // ---------------------------------------------------------------------------
  // Die Mitte: die Kuh auf ihrem Sockel, und davor die Tafel, die mitzählt
  // ---------------------------------------------------------------------------
  const sockelHoch = () => (view.quer ? 0.12 : 0.02); // im Querformat steht der Sockel auf dem Bild etwas höher
  function kuhMalen() { const X = px(0), Y = py(0.02) - sockelHoch() * view.s; schatten("kuehe", 0, X + view.s * 0.1, Y, 3.1, 0.8); ding("kuh", X, Y); }
  // So viele kreisen, so viele braucht es: «6/8». Ist er voll, leuchtet sie gelb: «8/8».
  function tafelMalen(S) {
    const s = view.s, n = S.aus ? bild.anzahl : Math.min(S.drin, S.leer ? 99 : S.soll - 1), voll = bild.voll > 0.1, gr = Math.max(s * 0.36, 11.5), X = px(0), Y = py(-0.98), h = gr * 1.3, b = gr * 2.75, o = Y - s * 0.1 - h;
    g.fillStyle = schattig(1.1); g.beginPath(); g.ellipse(X + s * 0.1, Y + s * 0.01, b * 0.52, s * 0.07, 0, 0, TAU); g.fill(); g.strokeStyle = fb("#4b5058"); g.lineWidth = Math.max(1.2, s * 0.05); g.lineCap = "butt"; g.beginPath(); for (const k of [-0.32, 0.32]) { g.moveTo(X + b * k, Y); g.lineTo(X + b * k, o + h * 0.5); } g.stroke();
    g.fillStyle = voll ? "#f6c62f" : fb("#1f4f93"); g.beginPath(); g.roundRect(X - b / 2, o, b, h, gr * 0.2); g.fill(); g.strokeStyle = voll ? "#3a2c08" : fb("#f4f1e8"); g.lineWidth = Math.max(1, gr * 0.085); g.beginPath(); g.roundRect(X - b / 2 + gr * 0.1, o + gr * 0.1, b - gr * 0.2, h - gr * 0.2, gr * 0.13); g.stroke();
    g.fillStyle = voll ? "#2a2008" : st.lampen > 0.8 ? "#eef3ff" : fb("#ffffff"); g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(voll ? `${bild.vollN}/${bild.vollN}` : `${Math.max(0, n)}/${S.soll}`, X, o + h * 0.54);
  }
  // Ein Licht, weich
  let scheinBild = null, kegelBild = null;
  function lichter() { scheinBild = leinwand(64, 64); { const q = scheinBild.getContext("2d"), v = q.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, "rgba(255,250,235,1)"); v.addColorStop(0.25, "rgba(255,206,128,.55)"); v.addColorStop(0.6, "rgba(255,160,80,.16)"); v.addColorStop(1, "rgba(255,150,80,0)"); q.fillStyle = v; q.fillRect(0, 0, 64, 64); } kegelBild = leinwand(128, 96); { const q = kegelBild.getContext("2d"); for (let i = 0; i < 6; i += 1) { const v = q.createLinearGradient(0, 0, 128, 0); v.addColorStop(0, "rgba(255,240,200,.17)"); v.addColorStop(1, "rgba(255,230,170,0)"); q.fillStyle = v; q.beginPath(); q.moveTo(0, 48 - 8 - i); q.lineTo(128, 48 - 20 - i * 5); q.lineTo(128, 48 + 20 + i * 5); q.lineTo(0, 48 + 8 + i); q.closePath(); q.fill(); } } }
  const FLECK = {};
  function schein(X, Y, r, farbe, a) { let b = scheinBild; if (farbe) { b = FLECK[farbe]; if (!b) { b = FLECK[farbe] = leinwand(48, 48); const q = b.getContext("2d"), v = q.createRadialGradient(24, 24, 0, 24, 24, 24); v.addColorStop(0, "rgba(255,255,255,.95)"); v.addColorStop(0.22, farbe); v.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = v; q.fillRect(0, 0, 48, 48); } } g.globalAlpha = a; g.globalCompositeOperation = "lighter"; g.drawImage(b, X - r, Y - r, 2 * r, 2 * r); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
  // Die Laternen rund um die Insel: So viele brennen, wie Fahrzeuge kreisen. Brennen alle, ist der Kreisel voll.
  function laternenRund(S, vorne) {
    const n = S.soll, s = view.s, feier = bild.voll;
    for (let i = 0; i < n; i += 1) {
      const w = -Math.PI / 2 + (i + 0.5) * TAU / n, x = Math.cos(w) * 1.74, y = Math.sin(w) * 1.74; if ((y < -0.42) !== vorne) continue; const hell = bild.lampe[i] || 0, X = px(x), Y = py(y), h = s * 0.372;
      schatten("laterne", 0, X, Y, 1, 0.8); ding(hell > 0.5 ? "laterne1" : "laterne0", X, Y);
      if (hell > 0.02) schein(X, Y - h, s * (0.3 + 0.14 * hell + 0.3 * feier * (0.5 + 0.5 * Math.sin(state.zeit * 16 + i * 2))), "", Math.min(1, hell * (st.lampen > 0.5 ? 1 : 0.7)));
    }
  }

  // ---------------------------------------------------------------------------
  // Was nur im Bild lebt: Leute am Streifen, Bauarbeiter, Kunst, Trümmer
  // ---------------------------------------------------------------------------
  const bild = { voll: 0, vollN: 8, jubel: 0, lampe: [], anzahl: -1, am: [[], [], [], []], auf: [1, 0, 0, 0], grosi: [0, 0, 0, 0], unfall: null, truemmer: [], spuren: [], hinweis: 0, blitz: [] };
  function bildNeu(S) {
    Object.assign(bild, { voll: 0, jubel: 0, anzahl: -1, unfall: null, truemmer: [], spuren: [], hinweis: 0, patient: null }); bild.grosi = [0, 0, 0, 0]; bild.auf = [0, 1, 2, 3].map((e) => (S && S.offen[e] ? 1 : 0)); bild.lampe = []; for (let i = 0; i < 12; i += 1) bild.lampe.push(S && i < S.drin ? 1 : 0);
    bild.am = [0, 1, 2, 3].map((e) => [0, 1].map((i) => ({ q: (e + i) % 2 ? 1.2 : -0.2, nach: (e + i) % 2 ? 1.2 : -0.2, l: 0.25 + 0.5 * i, wer: LEUTE[(e * 2 + i * 3) % LEUTE.length], warte: 1 + 3 * Math.random(), t: Math.random() * 9 })));
  }
  // Ist der Streifen jetzt frei?
  function streifenFrei(S, e) { for (const v of S.f) { if (v.e === e && v.ph === 0 && v.s > -K.ZEBRA - 6.5 && v.s - v.l < -K.ZEBRA + 0.2) return false; if (v.ph === 3 && (v.e + v.m) % 4 === e) { const u = v.s - kern.EIN - v.weg; if (u > 0.5 && u - v.l < 8) return false; } if (v.ph === 2 && (v.e + v.m) % 4 === e && kern.EIN + v.weg - v.s < 2) return false; } return true; }
  function bildTakt(S, dt) {
    bild.voll = Math.max(0, bild.voll - dt / 1.8); bild.jubel = Math.max(0, bild.jubel - dt); bild.hinweis = Math.max(0, bild.hinweis - dt);
    const an = S.aus ? bild.anzahl : S.leer ? S.drin : Math.min(S.drin, S.soll - 1); for (let i = 0; i < 12; i += 1) { const z = i < an || bild.voll > 0.15 ? 1 : 0; bild.lampe[i] += clamp(z - bild.lampe[i], -dt * 5, dt * 9); }
    for (let e = 0; e < 4; e += 1) {
      const auf = S.offen[e] ? 1 : S.tick >= (K.AUF[K.FOLGE.indexOf(e)] - K.BAU) * HZ ? 0.5 : 0; if (bild.auf[e] < auf) bild.auf[e] = Math.min(auf, bild.auf[e] + dt / (auf < 1 ? 5 : 1.4));
      const zorn = S.zebra[e] > 0 && S.zebra[e] > 20; bild.grosi[e] = clamp(bild.grosi[e] + (zorn || (S.aus && S.grund === "schlange" && S.unfall?.e === e) ? dt * 1.5 : -dt * 1.2), 0, 1);
      if (S.aus) { for (const p of bild.am[e]) p.t += dt; continue; } const frei = streifenFrei(S, e);
      for (const p of bild.am[e]) { p.t += dt; p.geht = false; if (p.q !== p.nach) { const d = p.nach - p.q; p.q += clamp(d, -dt * 1.05, dt * 1.05); p.geht = true; p.dreh = d; if (p.q === p.nach) { p.warte = 1.5 + 5 * Math.random(); if (Math.random() < 0.5) { const wer = LEUTE[Math.floor(Math.random() * LEUTE.length)]; if (!bild.am[e].some((q) => q.wer === wer)) p.wer = wer; } } } else { p.warte -= dt; if (p.warte <= 0 && frei && !zorn) p.nach = p.q > 0.5 ? -0.2 : 1.2; } }
    }
    if (bild.patient && !S.aus && (bild.patient.t += dt) > 4.5) bild.patient = null;
    for (const t of bild.truemmer) { t.vz -= 9 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.w += t.wd * dt; if (t.z < 0) { t.z = 0; if (t.vz < -0.8) { ton("kreisel.blech", { hoehe: t.hoehe * zufallig(0.9, 1.1), laut: clamp(-t.vz * 0.22, 0.15, 1) }, 30); t.vz *= -0.5; t.vx *= 0.62; t.vy *= 0.62; t.wd *= 0.7; } else { t.vz = 0; t.vx *= 1 - 5 * dt; t.vy *= 1 - 5 * dt; t.wd *= 1 - 5 * dt; } } }
    for (let i = bild.spuren.length - 1; i >= 0; i -= 1) { bild.spuren[i].t += dt; if (bild.spuren[i].t > 6) bild.spuren.splice(i, 1); }
    if (bild.unfall) unfallTakt(S, dt);
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S || !grund.jetzt) return;
    spriteRest = 6; const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); stimme(grund.blende > 0.5 ? grund.baldArt : grund.jetztArt);
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0, wx = Math.sin(state.zeit * 71) * wackel * view.dpr, wy = Math.cos(state.zeit * 57) * wackel * view.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(grund.jetzt, wx, wy); if (grund.blende > 0 && grund.bald) { g.globalAlpha = weich(grund.blende); g.drawImage(grund.bald, wx, wy); g.globalAlpha = 1; }
    g.setTransform(view.dpr, 0, 0, view.dpr, wx, wy); maleWelt(S, f); maleTeile(); maleZahlen(); if (bild.hinweis > 0) hinweisMalen();
  }
  const winkelVon = (a, b) => Math.atan2(a[1] - b[1], a[0] - b[0]);
  // Alle Teile eines Fahrzeugs: wo, wohin gedreht, und was
  function teileVon(S, v, s) {
    const A = kern.ARTEN[v.art], l = [], U = bild.unfall; let i = 0;
    for (const [von, bis] of A.teile || [[0, A.l]]) { const d = (bis - von) * 0.2, p = fahrOrt(v, s - von - d), q = fahrOrt(v, s - bis + d); let x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, w = winkelVon(p, q); const was = WAS_TEIL[v.art] ? WAS_TEIL[v.art][i] : v.art; if (U && U.schub[v.nr]) { const u = U.schub[v.nr], k = weich(U.t * 6) * (i ? 0.4 : 1); x += u.x * k; y += u.y * k; w += u.w * k; } l.push({ was, x, y, w, l: bis - von, i, v, f: v.art === "kuehe" || v.art === "velos" ? v.farbe + i : v.farbe }); i += 1; } return l;
  }
  function fahrzeugTeil(S, T, zeit) {
    const { v, x, y, w } = T, c = Math.cos(w), s = Math.sin(w), B = kern.ARTEN[v.art].b, h = T.l / 2, P = (a, b, z = 0) => [px(x + a * c - b * s), py(y + a * s + b * c, z)], u = view.s;
    let z = 0; if (v.art === "kuehe") z = Math.abs(Math.sin(zeit * 5 + T.i * 1.7)) * 0.03 * Math.min(1, v.v); else if (v.ph === 0 && v.v < 0.2 && !S.aus) z = Math.sin(zeit * 46 + v.nr) * 0.006;
    teilMalen(T.was, T.f, x, y, w, z); if (v.art === "velos" || v.art === "kuehe") return;
    const letztes = T.i === (kern.ARTEN[v.art].teile?.length || 1) - 1, blink = v.ph >= 2 && v.ph < 4 && kern.EIN + v.weg - v.s < 4.5 && kern.EIN + v.weg - v.s > -2.2 && (zeit * 2.6 + v.nr * 0.13) % 1 < 0.58, fl = (a, b, zz, r, farbe, al) => { const [X, Y] = P(a, b, zz); schein(X, Y, r * u, farbe, al); };
    // Blinker rechts: Der will hinaus. Bremslichter hinten.
    if (blink) { if (T.i === 0) { const [X, Y] = P(h - 0.06, -B / 2 + 0.02, 0.15); g.fillStyle = "#ffb02e"; g.beginPath(); g.arc(X, Y, u * 0.065, 0, TAU); g.fill(); fl(h - 0.06, -B / 2, 0.15, 0.26, "rgba(255,160,30,.85)", 1); } if (letztes) { const [X, Y] = P(-h + 0.04, -B / 2 + 0.02, 0.15); g.fillStyle = "#ffb02e"; g.beginPath(); g.arc(X, Y, u * 0.06, 0, TAU); g.fill(); fl(-h + 0.04, -B / 2, 0.15, 0.24, "rgba(255,160,30,.85)", 1); } }
    if (letztes && (v.brems > 1 || (v.ph === 0 && v.v < 0.5) || (S.aus && v.ph < 3))) for (const k of v.art === "toeffli" ? [0] : [-1, 1]) fl(-h + 0.02, k * (B / 2 - 0.09), 0.14, v.brems > 5 ? 0.2 : 0.13, "rgba(255,40,30,.9)", st.lampen > 0.4 ? 1 : 0.75);
    if (v.art === "rettung" && (v.da2 || 0) < K.RETTUNG_S) { const an = (zeit * 3.4) % 1 < 0.5; fl(0.17, an ? 0.14 : -0.14, 0.6, 0.55, "rgba(50,120,255,.9)", 1); }
    if (v.ab && v.ph === 1 && T.i === 0) { const k = clamp(1 - (S.tick - v.ab) / 18, 0, 1); if (k > 0) for (const q of [-1, 1]) fl(h, q * (B / 2 - 0.1), 0.14, 0.24 * k + 0.05, "rgba(255,240,190,.9)", k); }
  }
  // Scheinwerfer: Das Licht liegt auf der Strasse, unter allen Fahrzeugen.
  function kegelMalen(T) { const h = T.l / 2, c = Math.cos(T.w), s = Math.sin(T.w), u = view.s; g.save(); g.transform(c * u * 2.2 / 128, -KIPP * s * u * 2.2 / 128, -s * u * 1.25 / 96, -KIPP * c * u * 1.25 / 96, px(T.x + h * c), py(T.y + h * s, 0.05)); g.globalCompositeOperation = "lighter"; g.globalAlpha = st.lampen > 0.8 ? 0.72 : 0.34; g.drawImage(kegelBild, 0, -48); g.restore(); }
  function zebraLeute(S, e, L) {
    const zorn = bild.grosi[e] > 0.05;
    for (const p of bild.am[e]) { const o = zebraOrt(e, p.q, p.l), z = zebraOrt(e, p.geht ? p.nach : 0.5, p.l), b = wohin(z[0] - o[0], z[1] - o[1]), steht = { wer: p.wer, t: p.t, geh: p.geht, blick: !p.geht && b === 1 && (zorn || bild.jubel > 0) ? 3 : b, arme: zorn ? "fuchtel" : bild.jubel > 0 ? "hoch" : "", hopp: bild.jubel > 0 }; L.push({ y: o[1], s: () => schatten("mensch", 0, px(o[0]), py(o[1])), m: () => mensch(o[0], o[1], steht) }); }
    if (zorn) { const k = weich(bild.grosi[e]), o = zebraOrt(e, lerp(1.3, 0.94, k), 0.5), z = zebraOrt(e, 0.5, 0.5), b = wohin(z[0] - o[0], z[1] - o[1]); L.push({ y: o[1] - 0.02, s: () => schatten("mensch", 0, px(o[0]), py(o[1])), m: () => mensch(o[0], o[1], { wer: "grosi", t: state.zeit, geh: k < 0.95, blick: b === 1 ? 2 : b, arme: "stock", hieb: k > 0.9 ? Math.max(0, Math.sin(state.zeit * 9)) : 0 }) }); }
  }
  // Abschrankung und Bauarbeiter vor einer Einfahrt, die noch zu ist
  function baustelle(S, e, L) {
    const k = bild.auf[e]; if (k >= 1) return; const weg = weich(clamp((k - 0.5) * 2, 0, 1)), v = { e, m: 0, weg: 9, ph: 0 }, a = fahrOrt(v, -0.5), b = fahrOrt(v, -0.9), w = Math.atan2(a[1] - b[1], a[0] - b[0]), nx = -Math.sin(w), ny = Math.cos(w), mx = a[0] - nx * weg * 1.7, my = a[1] - ny * weg * 1.7, da = k > 0.02;
    const sicht = 1 - weich((weg - 0.7) * 3.3), hub = weg > 0 ? 0.12 : 0, P = (q, z) => [px(mx + nx * q), py(my + ny * q, z)];
    L.push({ y: my, s: () => schatten("schranke", w, px(mx), py(my), 1, sicht), m: () => { g.globalAlpha = sicht; teilMalen("schranke", 0, mx, my, w, hub); if (st.lampen > 0.3 || (state.zeit * 1.4) % 1 < 0.5) for (const q of [-0.53, 0.53]) schein(...P(q, 0.6 + hub), view.s * 0.2, "rgba(255,150,30,.9)", 0.9 * sicht); g.globalAlpha = 1; } });
    // Kegel dahinter; einer schaufelt, einer schaut zu. Kurz vor dem Öffnen packen beide an.
    if (weg < 0.6) for (const s of [-1.5, -2.5, -3.5]) { const q = fahrOrt(v, s), X = px(q[0]), Y = py(q[1]), a1 = 1 - weg * 1.6; L.push({ y: q[1], s: () => schatten("kegel", 0, X, Y, 1, a1), m: () => { g.globalAlpha = a1; ding("kegel", X, Y); g.globalAlpha = 1; } }); }
    for (const q of [-1, 1]) { const r = da ? 0.62 : 0.3, o = da ? [mx + nx * q * r, my + ny * q * r] : ((p) => [p[0] + nx * q * r, p[1] + ny * q * r])(fahrOrt(v, q > 0 ? -2 : -3)); L.push({ y: o[1] - 0.05, s: () => schatten("mensch", 0, px(o[0]), py(o[1]), 1, sicht), m: () => { g.globalAlpha = sicht; mensch(o[0], o[1], { wer: "bau", t: state.zeit + q, geh: weg > 0 && weg < 1, arme: da ? "" : q > 0 ? "schaufel" : "huefte", hieb: da ? 0 : Math.max(0, Math.sin(state.zeit * 4)), blick: weg > 0 && weg < 1 ? wohin(-nx, -ny) : 3 }); g.globalAlpha = 1; } }); }
  }
  const tasten = window.matchMedia?.("(hover: hover) and (pointer: fine)"), BUCHSTABE = ["S", "W", "Q", "A"];
  function schildchen(S, e, L) { if (!tasten?.matches || state.phase === "bereit" || !S.offen[e] || S.offen.filter(Boolean).length < 2) return; const v = { e, m: 0, weg: 9, ph: 0 }, a = fahrOrt(v, -0.9), b = fahrOrt(v, -1.1), w = Math.atan2(a[1] - b[1], a[0] - b[0]), x = a[0] + Math.sin(w) * 1.02, y = a[1] - Math.cos(w) * 1.02; L.push({ y, m: () => { const X = px(x), Y = py(y), u = view.s; g.strokeStyle = fb("#8d97a5"); g.lineWidth = Math.max(1.5, u * 0.05); g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - u * 0.5); g.stroke(); g.fillStyle = fb("#2f6fb8"); g.beginPath(); g.arc(X, Y - u * 0.68, u * 0.24, 0, TAU); g.fill(); g.strokeStyle = fb("#ffffff"); g.lineWidth = Math.max(1, u * 0.035); g.stroke(); g.fillStyle = fb("#ffffff"); g.font = `800 ${Math.round(u * 0.3)}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(BUCHSTABE[e], X, Y - u * 0.67); } }); }
  function maleWelt(S, f) {
    const u = view.s, zeit = state.zeit, L = [];
    // Bremsspuren
    if (bild.spuren.length) { g.lineCap = "round"; g.lineWidth = u * 0.08; for (const p of bild.spuren) { g.strokeStyle = `rgba(20,22,28,${(0.4 * (1 - p.t / 6)).toFixed(3)})`; g.beginPath(); g.moveTo(px(p.a[0]), py(p.a[1])); g.lineTo(px(p.b[0]), py(p.b[1])); g.stroke(); } }
    laternenRund(S, false);
    kuhMalen();
    laternenRund(S, true); tafelMalen(S);
    // Fahrzeuge
    const T = []; for (const v of S.f) { const s = lerp(v.ps, v.s, f); for (const t of teileVon(S, v, s)) { const X = px(t.x), Y = py(t.y); if (X < -u * 2 || X > view.cssW + u * 2 || Y < -u * 2 || Y > view.cssH + u * 2) continue; T.push(t); } }
    for (const t of T) L.push({ y: t.y, s: () => schattenVon(t), m: () => fahrzeugTeil(S, t, zeit) });
    for (let e = 0; e < 4; e += 1) { zebraLeute(S, e, L); baustelle(S, e, L); schildchen(S, e, L); }
    // Auf dem Bänkli sitzen drei und schauen zu.
    { const [bx, by] = view.quer ? [5.45, -1.62] : [-0.1, -4.5], X = px(bx), Y = py(by), b = S.aus && bild.unfall ? 3 : bild.jubel > 0 ? 2 : Math.sin(zeit * 0.7) > 0.6 ? 1 : 0; L.push({ y: by, s: () => schatten("bank", 0, X, Y), m: () => ding(`bank${b}`, X, Y) }); }
    for (const t of bild.truemmer) L.push({ y: t.y, m: () => truemmerMalen(t) });
    if (bild.patient) { const p = bild.patient, k = Math.min(3.4, 0.3 + p.t * 0.75), x = p.x + p.dx * k, y = p.y + p.dy * k; L.push({ y, m: () => { g.globalAlpha = clamp(p.t * 5, 0, 1) * clamp((4.5 - p.t) * 2, 0, 1); mensch(x, y, { wer: "patient", t: p.t, geh: true, arme: p.t < 1.4 ? "fuchtel" : "", blick: wohin(p.dx, p.dy) }); g.globalAlpha = 1; } }); }
    if (bild.unfall) unfallLeute(S, L);
    // Zuerst alle Schatten, dann das Licht der Scheinwerfer, dann stehen die Dinge darauf.
    for (const q of L) q.s?.(); if (st.lampen > 0.4) for (const t of T) if (t.i === 0 && t.v.art !== "kuehe" && (t.v.ph || t.v.v > 0.6 || t.v.s > -0.5)) kegelMalen(t);
    L.sort((a, b) => b.y - a.y); for (const q of L) q.m();
    wetterMalen(zeit);
  }
  // Regen und Schnee, ausgeblendet im Takt des Himmels
  function wetterMalen(zeit) {
    const k = grund.blende > 0 ? Math.abs(grund.blende - 0.5) * 2 : 1, W = view.cssW, H = view.cssH, n = Math.round(clamp(W * H / 4200, 50, 200) * (ruhig() ? 0.5 : 1));
    if (st.nass) { g.strokeStyle = `rgba(214,230,244,${0.42 * k})`; g.lineWidth = 1.1; g.lineCap = "butt"; g.beginPath(); for (let i = 0; i < n; i += 1) { const v = 620 + 260 * streu(i, 41), x = (streu(i, 42) * (W + 120) - zeit * 60 % (W + 120) + W + 120) % (W + 120), y = (streu(i, 43) * (H + 40) + zeit * v) % (H + 40) - 20; g.moveTo(x, y); g.lineTo(x - 2.6, y + 15); } g.stroke(); g.strokeStyle = `rgba(214,230,244,${0.3 * k})`; g.beginPath(); for (let i = 0; i < n / 4; i += 1) { const p = (zeit * 2.2 + streu(i, 44)) % 1, m = Math.floor(zeit * 2.2 + streu(i, 44)), x = streu(i, m) * W, y = streu(m, i) * H; g.moveTo(x + p * 7, y); g.ellipse(x, y, p * 7, p * 4, 0, 0, TAU); } g.stroke(); }
    if (st.schnee) { g.fillStyle = `rgba(255,255,255,${0.9 * k})`; g.beginPath(); for (let i = 0; i < n; i += 1) { const v = 34 + 46 * streu(i, 51), r = 1 + 1.7 * streu(i, 52), x = (streu(i, 53) * (W + 30) + Math.sin(zeit * 0.8 + i) * 14 + zeit * 9) % (W + 30) - 10, y = (streu(i, 54) * (H + 20) + zeit * v) % (H + 20) - 10; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); }
  }
  function hinweisMalen() { const t = bild.hinweis, a = clamp(t * 3, 0, 1) * clamp((3.6 - t) * 4, 0, 1), gr = Math.round(clamp(view.s * 0.46, 15, 24)), text = "Jetzt zählt, auf welche Strasse du tippst"; g.globalAlpha = a; g.font = `700 ${gr}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; const w = g.measureText(text).width + gr * 1.6, x = view.ox, y = py(view.quer ? -4.75 : -5.1); g.fillStyle = "rgba(20,24,38,.82)"; g.beginPath(); g.roundRect(x - w / 2, y - gr * 0.95, w, gr * 1.9, gr * 0.6); g.fill(); g.fillStyle = "#fff"; g.fillText(text, x, y + 1); g.globalAlpha = 1; }

  // ---- Der Unfall ----
  function unfallNeu(S) {
    const U = { t: 0, schub: {}, rauch: 0, hupe: 0 }; bild.unfall = U; bild.anzahl = S.drin; bild.truemmer = [];
    if (S.grund === "schlange") { const e = S.unfall.e; U.e = e; U.wagen = S.f.find((v) => v.e === e && v.ph === 0 && v.s > -K.ZEBRA - K.ZEBRA_B && v.s - v.l < -K.ZEBRA - 0.15); return; }
    const a = S.f.find((v) => v.nr === S.unfall.wer), b = S.f.find((v) => v.nr === S.unfall.mit), x = S.unfall.x, y = S.unfall.y; Object.assign(U, { a, b, x, y });
    const weg = (v, k) => { const t = teileVon(S, v, v.s)[0], dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy) || 1, c = Math.cos(t.w), s = Math.sin(t.w), seite = dx * -s + dy * c; U.schub[v.nr] = { x: dx / d * 0.13 * k, y: dy / d * 0.13 * k, w: (seite > 0 ? 1 : -1) * 0.17 * k }; }; weg(a, 1); weg(b, b.art === "traktor" || b.art === "laster" || b.art === "post" ? 0.5 : 1);
    const raus = Math.hypot(x, y) || 1, rx = x / raus, ry = y / raus;
    bild.truemmer.push({ was: "stoss", x, y, z: 0.25, vx: -rx * 0.9 - ry * 0.8, vy: -ry * 0.9 + rx * 0.8, vz: 3.9, w: 0.3, wd: 9, hoehe: 1, farbe: "#c9ced6" }, { was: "rad", x, y, z: 0.2, vx: rx * 1.3 + ry * 1.1, vy: ry * 1.3 - rx * 1.1, vz: 2.9, w: 0, wd: 12, hoehe: 1.5 }, { was: "licht", x, y, z: 0.2, vx: ry * 1.6, vy: -rx * 1.6, vz: 2.4, w: 0, wd: -14, hoehe: 1.9 });
    const X = x, Y = hoehe(y, 0.2); funken(X, Y, 20, 3.6, "#ffe09a", { leben: 0.4, r: 0.045, fall: 5 }); funken(X, Y, 16, 2.2, "#d8ecf6", { leben: 0.7, r: 0.045, fall: 7, eckig: true }); funken(X, Y, 10, 1, "rgba(235,235,240,.8)", { leben: 0.9, r: 0.2 });
  }
  function unfallTakt(S, dt) {
    const U = bild.unfall; U.t += dt; if (S.grund === "schlange") return;
    U.rauch -= dt; if (U.rauch <= 0 && U.t > 0.15) { U.rauch = 0.07; teil(U.x + zufallig(-0.1, 0.1), hoehe(U.y, 0.35), zufallig(-0.15, 0.35), -0.9, 1.3, 0.17, "rgba(225,228,234,.55)", { bremse: 0.5 }); }
  }
  function unfallLeute(S, L) {
    const U = bild.unfall, t = U.t;
    if (S.grund === "schlange") { const v = U.wagen; if (v && t > 0.5) { const T = teileVon(S, v, v.s)[0], k = weich((t - 0.5) * 3); L.push({ y: T.y - 0.4, m: () => { g.globalAlpha = k; mensch(T.x + (view.quer ? 0.1 : -0.62), T.y - (view.quer ? 0.5 : 0.1), { wer: "l1", t: t + 1, arme: "fuchtel" }); g.globalAlpha = 1; } }); } return; }
    if (t < 0.55) return; const ta = teileVon(S, U.a, U.a.s)[0], tb = teileVon(S, U.b, U.b.s)[0], fuer = (v, wer, j) => { const links = j ? tb.x < ta.x : ta.x <= tb.x; const T = teileVon(S, v, v.s)[0], r = Math.hypot(T.x, T.y) || 1, aus = v.ph === 1 ? 0.62 : -0.62, x = T.x + T.x / r * aus * (j ? 1 : 1), y = T.y + T.y / r * aus, k = weich((t - 0.55 - j * 0.2) * 4); if (k <= 0) return; L.push({ y: y - 0.05, m: () => { g.globalAlpha = k; mensch(x, y, { wer, t: t + j * 0.7, arme: "fuchtel", hopp: j === 1 && t > 1 }); if (t > 0.95 + j * 0.35) blase(x, y, links ? 0 : 1, t, j); g.globalAlpha = 1; } }); };
    fuer(U.a, U.a.art === "traktor" ? "bauer" : "l0", 0); fuer(U.b, U.b.art === "traktor" || U.b.art === "kuehe" ? "bauer" : U.b.art === "post" ? "chauffeur" : "l5", 1);
  }
  // Was die beiden sagen, schreibt man besser nicht hin.
  function blase(x, y, j, t, rot) { const s = view.s, X = px(x) + (j ? 1 : -1) * s * 0.7, Y = py(y) - s * (j ? 1.3 : 1.1) - Math.sin(t * 9 + j) * s * 0.03; g.fillStyle = "#fffdf6"; g.strokeStyle = "#2c2a33"; g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.ellipse(X, Y, s * 0.56, s * 0.31, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(X - (j ? 0.3 : -0.3) * s, Y + s * 0.2); g.lineTo(X - (j ? 0.42 : -0.42) * s, Y + s * 0.46); g.lineTo(X - (j ? 0.12 : -0.12) * s, Y + s * 0.27); g.fill(); g.lineCap = "round"; g.lineWidth = Math.max(1.2, s * 0.045); g.strokeStyle = rot ? "#c8402f" : "#3b4a7a"; g.beginPath(); for (let i = 0; i < 22; i += 1) { const w = i * 0.95, r = s * 0.1 * (1 - i / 34); g.lineTo(X - s * 0.27 + Math.cos(w) * r, Y + Math.sin(w) * r); } g.stroke(); g.beginPath(); g.moveTo(X - s * 0.04, Y - s * 0.13); g.lineTo(X + s * 0.1, Y); g.lineTo(X - s * 0.02, Y + s * 0.01); g.lineTo(X + s * 0.12, Y + s * 0.15); g.moveTo(X + s * 0.26, Y - s * 0.14); g.lineTo(X + s * 0.26, Y + s * 0.04); g.moveTo(X + s * 0.26, Y + s * 0.13); g.lineTo(X + s * 0.26, Y + s * 0.135); g.moveTo(X + s * 0.38, Y - s * 0.14); g.lineTo(X + s * 0.38, Y + s * 0.04); g.moveTo(X + s * 0.38, Y + s * 0.13); g.lineTo(X + s * 0.38, Y + s * 0.135); g.stroke(); }
  function truemmerMalen(t) { const X = px(t.x), Y = py(t.y, 0), h = t.z * view.s * HOCH * 1.5, s = view.s; g.fillStyle = schattig(1.2); g.beginPath(); g.ellipse(X + t.z * s * 0.3, Y, s * 0.24, s * 0.09, 0, 0, TAU); g.fill(); g.save(); g.translate(X, Y - h - s * 0.05); g.rotate(t.w); if (t.was === "stoss") { g.scale(1.3, 1.3); g.fillStyle = fb("#8f97a2"); g.beginPath(); g.roundRect(-s * 0.3, -s * 0.05, s * 0.6, s * 0.13, s * 0.05); g.fill(); g.fillStyle = fb("#eef1f4"); g.beginPath(); g.roundRect(-s * 0.3, -s * 0.06, s * 0.6, s * 0.07, s * 0.035); g.fill(); g.fillStyle = fb("#f6f3ec"); g.fillRect(-s * 0.1, -s * 0.035, s * 0.2, s * 0.09); g.fillStyle = fb("#33363d"); g.fillRect(-s * 0.07, -s * 0.01, s * 0.14, s * 0.035); } else if (t.was === "rad") { g.fillStyle = fb("#9aa2ad"); g.beginPath(); g.ellipse(0, 0, s * 0.13, s * 0.1, 0, 0, TAU); g.fill(); g.strokeStyle = fb("#e6eaee"); g.lineWidth = s * 0.03; for (let i = 0; i < 3; i += 1) { g.beginPath(); g.moveTo(Math.cos(i * 1.05) * s * 0.11, Math.sin(i * 1.05) * s * 0.08); g.lineTo(-Math.cos(i * 1.05) * s * 0.11, -Math.sin(i * 1.05) * s * 0.08); g.stroke(); } } else { g.fillStyle = fb("#fff3c0"); g.fillRect(-s * 0.06, -s * 0.04, s * 0.12, s * 0.08); } g.restore(); }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Fünf Töne je Oktave: Mit jedem Fahrzeug im Kreisel klingt es eine Stufe höher.
  const LEITER = [-5, -3, 0, 2, 4, 7, 9, 12, 14, 16, 19, 21].map((n) => Math.pow(2, n / 12));
  const LOSTON = { auto: "kreisel.los", cabrio: "kreisel.los", gast: "kreisel.los", braut: "kreisel.los", rettung: "kreisel.los", toeffli: "kreisel.toeffli", traktor: "kreisel.traktor", laster: "kreisel.laster", post: "kreisel.laster", velos: "kreisel.klingel", kuehe: "kreisel.glocken" };
  const mitte = (S, nr) => { const v = S.f.find((u) => u.nr === nr); if (!v) return [0, 0]; return fahrOrt(v, v.s - v.l / 2); };
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "los") { const A = kern.ARTEN[e.was], v = S.f.find((u) => u.nr === e.nr), p = fahrOrt(v, v.s - v.l); ton(LOSTON[e.was], { hoehe: e.was === "cabrio" ? 1.25 : e.was === "post" ? 1.2 : 0.94 + (v.farbe % 7) * 0.02 }, 30); if (e.was !== "kuehe" && e.was !== "velos") for (let i = 0; i < 5; i += 1) teil(p[0], hoehe(p[1], 0.1), zufallig(-0.5, 0.5), zufallig(-0.3, 0.3), zufallig(0.35, 0.7), 0.07 + 0.05 * A.b, st.schnee ? "rgba(255,255,255,.8)" : "rgba(210,206,198,.6)", { bremse: 2 }); zittern(7); }
      else if (e.art === "drin") { const [x, y] = mitte(S, e.nr); zahl(`+${e.n}`, x, hoehe(y, 0.9), e.n >= 9 ? "#ffc23a" : e.n >= 6 ? "#ffe27a" : "#ffffff", 0.56 + 0.045 * e.n); ton("kreisel.punkt", { hoehe: LEITER[Math.min(LEITER.length - 1, e.n - 1)] }, 30); }
      else if (e.art === "voll") {
        bild.voll = 1; bild.jubel = 2.4; bild.vollN = e.n; zahl(`Voll!\n${e.n} × ${K.BONUS} = +${e.punkte}`, 0, hoehe(0, 1.35), "#ffd23a", 0.74, 1.9, 0.2); ton("kreisel.voll", {}, 200); ton("kreisel.jubel", {}, 200); ruck(0.35); zittern([20, 30, 20]);
        for (let i = 0; i < 46; i += 1) { const w = Math.random() * TAU, t = zufallig(1.5, 5); teil(0, hoehe(0, 1.2), Math.cos(w) * t, Math.sin(w) * t - 2.4, zufallig(0.9, 1.7), zufallig(0.05, 0.09), ["#e0434f", "#f6d04d", "#3f8fc8", "#6fb04a", "#ffffff"][i % 5], { eckig: true, fall: 3.6, w: w, wd: zufallig(-9, 9), bremse: 1.1 }); }
      } else if (e.art === "gerettet") { const [x, y] = mitte(S, e.nr); zahl(`+${e.punkte}`, x, hoehe(y, 1.7), "#8fd0ff", 0.95); ton("kreisel.gerettet", {}, 100); }
      else if (e.art === "kommt") { if (e.was === "rettung") ton("kreisel.sirene", {}, 900); else if (e.was === "post") ton("kreisel.posthorn", {}, 900); else if (e.was === "kuehe") ton("kreisel.glocken", { laut: 0.5 }, 900); else if (e.was === "braut") ton("kreisel.hochzeit", {}, 900); }
      else if (e.art === "bau") ton("kreisel.bau", {}, 300); else if (e.art === "offen") { ton("kreisel.bau", { hoehe: 1.15 }, 300); if (e.nr === 1 && state.neuling && state.phase === "spiel") bild.hinweis = 3.6; }
      // Zu lange gewartet: Der Patient steigt aus und geht das letzte Stück zu Fuss.
      else if (e.art === "patient") { const [x, y] = mitte(S, e.nr), v = S.f.find((u) => u.nr === e.nr), p = fahrOrt(v, v.s), q = fahrOrt(v, v.s - 0.5), d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; bild.patient = { x, y, dx: (p[1] - q[1]) / d, dy: -(p[0] - q[0]) / d, t: 0 }; }
      else if (e.art === "zebra") ton("kreisel.stock", {}, 200);
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Bremsen, Hupen, Ungeduld: aus dem Zustand gelesen, damit es beim Zuschauen gleich klingt
  const quietsch = new Map();
  function horchen(S) {
    for (const v of S.f) {
      if (v.ph === 2 && v.brems > 4 && v.v > 0.4) { const p = fahrOrt(v, v.s - v.l + 0.1), q = fahrOrt(v, v.ps - v.l + 0.1); if (bild.spuren.length < 90) bild.spuren.push({ a: q, b: p, t: 0 }); if (v.brems === 6 && quietsch.get(v.nr) !== S.tick) { quietsch.set(v.nr, S.tick); if (quietsch.size > 60) quietsch.clear(); ton("kreisel.bremse", { hoehe: zufallig(0.9, 1.1) }, 160); if (Math.random() < 0.4) ton("kreisel.hupe", { hoehe: [0.84, 1, 1.12][v.farbe % 3] }, 1200); } }
      if (v.ph === 0 && v.wart > 0 && v.wart % 300 === 0 && v.v < 0.2) ton("kreisel.hupe", { hoehe: [0.84, 1, 1.12][v.farbe % 3], laut: 0.6 }, 500);
    }
    for (let e = 0; e < 4; e += 1) if (S.zebra[e] > 50 && S.zebra[e] % 21 === 0) ton("kreisel.stock", { hoehe: 1 + S.zebra[e] / 900 }, 120);
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.5;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos(); bild.hinweis = 0; if (e.grund !== "zeit") unfallNeu(S);
    if (state.stumm) return;
    if (e.grund === "schlange") { ton("kreisel.stock", { hoehe: 0.8 }, 0); ton("kreisel.hupe", { hoehe: 0.84 }, 0); ruck(0.3); } else if (e.grund !== "zeit") { ton("kreisel.crash", {}, 0); ruck(1); window.setTimeout(() => { if (state.endet) ton("kreisel.schimpfen", {}, 0); }, 1000); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  // ---------------------------------------------------------------------------
  // Die Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Ein Zug ist
   *   a   der Schritt, in dem er wirkt; im Multiplayer dazu 131072 × (Art + 8 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   p, eine ganze Zahl; im Multiplayer dazu 2^24 × das p des vorigen
   *   c   laufende Nummer × 8 + Art (kern.TU)
   */
  const STELLE = 131072, P24 = 16777216; let liveMs = -9;
  function meldeZug(art, p = 0) {
    if (state.phase !== "spiel" || state.stumm) return; const T = state.S.tick, nr = state.zugNr, V = state.zugVor; state.zugNr += 1;
    const ort = { a: T, b: p, c: nr * 8 + art }; aufnahme?.zug(state.S.punkte, ort); state.zugVor = { a: T, art, p };
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = V && T - V.a <= 63, punkte = state.S.punkte, zug = { a: T + (mit ? STELLE * (V.art + 8 * (T - V.a)) : 0), b: p + (mit ? P24 * V.p : 0), c: ort.c };
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, zug), 3); else { liveMs = ms; live.zug(punkte, zug); }
  }
  // Was die Hand tut: hier hinein, nie direkt in den Kern.
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) meldeZug(art, p); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  const finger = { id: null, x: 0, y: 0 };
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Welche Einfahrt ist gemeint? Das Viertel des Bildschirms zählt. Ist die
  // Einfahrt dort noch zu, gilt die andere in derselben Hälfte – im Hochformat
  // oben oder unten, im Querformat links oder rechts.
  function einfahrt(x, y) {
    const auf = lauf().offen, rechts = x >= view.ox, unten = y >= view.oy, e = unten ? (rechts ? 0 : 3) : rechts ? 1 : 2; if (auf[e]) return e;
    const neben = view.quer ? (rechts ? 1 - e : 5 - e) : unten ? 3 - e : 3 - e; if (auf[neben]) return neben; return [0, 2, 3, 1].find((i) => auf[i]) ?? 0;
  }
  function fingerAn(id, x, y) { finger.id = id; finger.x = x; finger.y = y; handle(TU.LOS, einfahrt(x, y)); }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => fingerZug(event.pointerId, ...ortIm(event)));
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  // Am Computer: Q W A S liegen wie die vier Strassen. Solange nur eine offen
  // ist, geht jede dieser Tasten; bei zweien genügen auch die Pfeile.
  const TASTE = { KeyS: 0, KeyW: 1, KeyQ: 2, KeyA: 3, Numpad3: 0, Numpad9: 1, Numpad7: 2, Numpad1: 3, Space: -1, Enter: -1, ArrowDown: -1, ArrowRight: -1, ArrowUp: -1, ArrowLeft: -1 }, PFEIL = { ArrowDown: 0, ArrowRight: 0, ArrowUp: 2, ArrowLeft: 2 };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    const e = TASTE[event.code]; if (e === undefined) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); if (bereit) losGehts(); }
    if (state.phase === "spiel") { event.preventDefault(); const auf = state.S.offen, nur = auf.filter(Boolean).length; if (nur === 1) handle(TU.LOS, 0); else if (e >= 0) { if (auf[e]) handle(TU.LOS, e); } else if (nur === 2 && PFEIL[event.code] !== undefined) handle(TU.LOS, PFEIL[event.code]); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); }
      if (!S.aus) kern.schritt(S); nachSchritt(S); if (!state.stumm) horchen(S); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  const DEMO_SAATEN = [9, 16, 4], DEMO_S = 26, demoDa = (S) => S.tick >= 27 * HZ && S.drin >= 5;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; bildNeu(S || lauf()); if (!scheinBild) lichter();
    const W = (S || lauf())?.wetter; if (W && canvas && view.cssW && (grund.jetztArt !== W || !grund.jetzt)) { grund.jetzt = grund.baldArt === W && grund.bald && !grund.bau ? grund.bald : grundFertig(W); grund.jetztArt = W; grund.bald = null; grund.baldArt = ""; grund.bau = null; } grund.blende = 0;
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    { const S = lauf(); if (S && !state.stumm) { bildTakt(S, dt); if (grund.jetzt) grundTakt(S, dt); } } teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Aus derselben Saat und denselben Handlungen entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8), art = z.c - nr * 8, a = z.a % STELLE, va = Math.floor(z.a / STELLE), l = [];
    if (nr > zugErwartet && va) l.push({ nr: nr - 1, art: va % 8, a: a - Math.floor(va / 8), p: Math.floor(z.b / P24), t: z.t }); if (nr >= zugErwartet) { l.push({ nr, art, a, p: z.b % P24, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art, e.p); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachSchritt(state.S); if (!state.stumm && !state.S.aus) horchen(state.S); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Ging ein Zug verloren, bringt ihn erst der nächste mit.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!bereit) { erste.then(zuschauenStarten); return; } // zuerst die Bilder
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt ksl-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    if (!bereit) { ladeEl = shell.el("div", "ksl-laden"); ladeEl.append(shell.el("div", "ksl-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; }
    messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeEl = null, ladeAnteil = 0, allesDa = false, erste = Promise.resolve();
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  // Das Dorf und die Autos sind da: Es kann losgehen. Was später fährt, kommt nach.
  function geladen() {
    bereit = true; view.cssW = 0; messen(); ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false;
    ladeListe(["rudel", "fest", "fest-l", "schwer", "schwer-l", "lang"], 2).then(dorfHolen).then(() => { allesDa = true; });
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Ein Tipp, und das vorderste Auto fährt los. Je mehr gleichzeitig kreisen, desto mehr zählt jedes. Ohne Blechschaden, ohne lange Schlange!";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const WER = { auto: "Ein Auto", cabrio: "Ein Cabrio", toeffli: "Ein Töffli", traktor: "Ein Traktor", laster: "Ein Lastwagen", post: "Ein Postauto", velos: "Eine Velogruppe", rettung: "Ein Krankenwagen", braut: "Das Brautpaar", gast: "Die Hochzeit", kuehe: "Eine Kuhherde" };
  const grundSatz = (S) => (S.grund === "schlange" ? "Die Schlange stand auf dem Fussgängerstreifen" : S.grund === "rein" ? `${WER[S.unfall.womit]} hatte Vortritt` : S.grund === "auf" ? `${WER[S.unfall.womit]} konnte nicht mehr bremsen` : "");
  // Voll ist er beim ersten Mal mit 8, dann mit 9 … Jedes Fahrzeug darin zählt fünffach.
  const vollSatz = (n) => { const l = Array.from({ length: n }, (_, i) => K.ZIEL[Math.min(i, K.ZIEL.length - 1)]); return n === 1 ? `${l[0]} × ${K.BONUS}` : n <= 3 ? `(${l.join(" + ")}) × ${K.BONUS}` : `${l.reduce((a, b) => a + b, 0)} × ${K.BONUS}`; };
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: S.teile.voll || S.teile.rettung ? [
        { was: S.rein === 1 ? "1 Fahrzeug" : `${S.rein} Fahrzeuge`, punkte: S.teile.fahrt },
        S.teile.voll ? { was: S.voll === 1 ? "Kreisel voll" : `${S.voll}-mal voll`, mal: vollSatz(S.voll), punkte: S.teile.voll } : null,
        S.teile.rettung ? { was: S.gerettet === 1 ? "Krankenwagen" : `${S.gerettet} Krankenwagen`, punkte: S.teile.rettung } : null,
      ].filter(Boolean) : null,
      detail: [grundSatz(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Kreisel", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "roundabout", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "roundabout", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); erste = ladeListe(["klein", "autos", "autos-l", "schatten", `dorf-${window.innerWidth > window.innerHeight ? "quer" : "hoch"}-morgen`], 5, ladeStand).then(geladen);
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = S.f.map((v) => `${v.art} ${v.m} ${v.farbe}`); for (let i = l.length; i < n; i += 1) { const v = kern.neu(S, 0, "auto"); l.push(`${v.art} ${v.m} ${v.farbe}`); } return l.join(" · "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKreisel = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, fahrOrt, ort2: (x, y) => [px(x), py(y)], anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0 && bereit && allesDa && BILD.has(platteVon("schnee"))),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
    bogen: { ATLAS, BILD, modell, vollSatz, RICHTUNGEN },
  };
})();
