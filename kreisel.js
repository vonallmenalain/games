/*
 * kreisel.js – Kreisel
 * ---------------------------------------------------------------------------
 * Ein Tipp, und das vorderste Fahrzeug fährt in den Kreisverkehr. Wer drin ist,
 * hat Vortritt: Kommt einer nicht mehr durch, kracht es. Jedes Fahrzeug zählt so
 * viel, wie gerade kreisen (es selbst dazu); mit jedem brennt eine Laterne mehr
 * rund um die Insel. Brennen alle, ist der Kreisel voll: Das gibt fünfmal so viel
 * wie Fahrzeuge drin sind, alle fahren hinaus, und die Gemeinde stellt ein neues
 * Kunstwerk auf. Warten hilft nicht: Steht die Schlange gut vier Sekunden auf dem
 * Fussgängerstreifen, ist auch Schluss.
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
  const STIMMUNG = {
    morgen: { licht: [1, 0.985, 0.94], schatten: 0.24, lampen: 0, wiese: "#93c05c", wiese2: "#84b350", feld: "#d9c26a" },
    regen: { licht: [0.72, 0.8, 0.86], schatten: 0.1, lampen: 0.25, nass: 1, wiese: "#82ad59", wiese2: "#74a04f", feld: "#b9a65f" },
    abend: { licht: [1.06, 0.84, 0.66], schatten: 0.3, lampen: 0.45, wiese: "#9fb556", wiese2: "#8fa64c", feld: "#e0b95a" },
    nacht: { licht: [0.3, 0.37, 0.6], schatten: 0.12, lampen: 1, wiese: "#7fa95a", wiese2: "#709a50", feld: "#a89a66" },
    schnee: { licht: [0.9, 0.95, 1.03], schatten: 0.16, lampen: 0.15, schnee: 1, wiese: "#eef3f7", wiese2: "#e2eaf1", feld: "#e6ecf1" },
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
  // Das Dorf: einmal gemalt, in kleinen Stücken, damit unterwegs nichts stockt
  // ---------------------------------------------------------------------------
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // jetzt liegt auf, bald wird vorbereitet, blende: 0 bis 1 von jetzt zu bald
  const grund = { jetzt: null, jetztArt: "", bald: null, baldArt: "", bau: null, blende: 0 };
  // Einmal quer durch: m malt mit g auf einer anderen Fläche.
  function aufFlaeche(c, art, m) { const g0 = g, a0 = stNr; g = c.getContext("2d"); stimme(art); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); const r = m(); g = g0; stimme(a0); return r; }
  function grundFertig(art) { const c = leinwand(canvas.width, canvas.height), bau = dorf(); while (!aufFlaeche(c, art, () => bau.next()).done); return c; }
  function vormalen() { const S = lauf(), art = S ? S.wetter : "morgen"; FARBE.clear(); SPRITE.clear(); spritePunkte = 0; LAGEN.clear(); KUNST.clear(); grund.jetzt = grundFertig(art); grund.jetztArt = art; grund.bald = null; grund.baldArt = ""; grund.bau = null; grund.blende = 0; }
  function grundTakt(S, dt) {
    if (S.wetter !== grund.jetztArt) {
      if (grund.baldArt !== S.wetter) { grund.bald = leinwand(canvas.width, canvas.height); grund.baldArt = S.wetter; grund.bau = dorf(); grund.blende = 0; }
      if (grund.bau) { while (!aufFlaeche(grund.bald, grund.baldArt, () => grund.bau.next()).done); grund.bau = null; }
      grund.blende += dt / 2.4; if (grund.blende >= 1) { grund.jetzt = grund.bald; grund.jetztArt = grund.baldArt; grund.bald = null; grund.baldArt = ""; grund.blende = 0; } return;
    }
    // Das nächste Wetter in Ruhe vorbereiten, ein Stück je Bild
    const n = kern.WETTER[S.wetterNr + 1]; if (!n || grund.blende > 0 || n[0] - S.tick / HZ > 20) return;
    if (grund.baldArt !== n[1]) { grund.bald = leinwand(canvas.width, canvas.height); grund.baldArt = n[1]; grund.bau = dorf(); }
    if (grund.bau && aufFlaeche(grund.bald, grund.baldArt, () => grund.bau.next()).done) grund.bau = null;
  }

  // ---- Malen in der Welt ----
  function vieleck(P, farbe) { g.fillStyle = farbe; g.beginPath(); for (let i = 0; i < P.length; i += 1) { const q = P[i]; if (i) g.lineTo(px(q[0]), py(q[1], q[2] || 0)); else g.moveTo(px(q[0]), py(q[1], q[2] || 0)); } g.closePath(); g.fill(); }
  // Flach am Boden malen, in Einheiten der Welt (y nach oben)
  function boden(m) { g.save(); const d = view.dpr, s = view.s; g.setTransform(d * s, 0, 0, -d * s * KIPP, d * view.ox, d * view.oy); m(); g.restore(); }
  const kreis = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  // Licht von links vorne: Der Schatten fällt nach rechts hinten.
  const SX = 0.62, SY = 0.2;
  const schattig = (a = 1) => `rgba(18,22,44,${(st.schatten * a).toFixed(3)})`;
  // Eine ebene Fläche im Raum heller oder dunkler, je nachdem, wie sie zum Licht steht
  const LX = -0.6, LY = -0.42, LZ = 0.68;
  const imLicht = (nx, ny, nz) => 0.66 + 0.46 * Math.max(0, nx * LX + ny * LY + nz * LZ);

  // Ein Haus: a halbe Länge (entlang dem First), b halbe Tiefe, h Wand, d First darüber
  function haus({ x, y, w = 0, a = 1, b = 0.8, h: h0 = 0.9, d = 0.7, wand = "#f2e6cf", sockel = "#b9a98f", dach = "#a8553a", o = 0.16, fenster = 3, laden = "#4d7a4a", tuer = true, balkon = false, holz = 0, kamin = true, stock = 2, schild = "" }) {
    const h = h0 * 1.34, c = Math.cos(w), s = Math.sin(w), P = (u, v, z) => [x + u * c - v * s, y + u * s + v * c, z], N = (u, v) => [u * c - v * s, u * s + v * c];
    if (gang !== 2) { const H = h + d * 0.7; g.fillStyle = schattig(); g.beginPath(); const E = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => P(u, v, 0)), l = [...E, ...E.map((q) => [q[0] + H * SX, q[1] + H * SY, 0])], hue = huelle(l); hue.forEach((q, i) => (i ? g.lineTo(px(q[0]), py(q[1])) : g.moveTo(px(q[0]), py(q[1])))); g.closePath(); g.fill(); }
    if (gang === 1) return;
    const seiten = [[-a, -b, a, -b, 0, -1], [a, -b, a, b, 1, 0], [a, b, -a, b, 0, 1], [-a, b, -a, -b, -1, 0]];
    for (const [u0, v0, u1, v1, nu, nv] of seiten) {
      const n = N(nu, nv); if (n[1] > -0.02) continue; const l = imLicht(n[0], n[1], 0), giebel = nu !== 0, lang = Math.abs(u1 - u0) + Math.abs(v1 - v0), M = (t, z) => P(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, z), R = (t0, t1, z0, z1, f) => vieleck([M(t0, z0), M(t1, z0), M(t1, z1), M(t0, z1)], f);
      vieleck(giebel ? [M(0, 0), M(1, 0), M(1, h), M(0.5, h + d), M(0, h)] : [M(0, 0), M(1, 0), M(1, h), M(0, h)], fb(wand, l));
      if (holz) { vieleck(giebel ? [M(0, h * (1 - holz)), M(1, h * (1 - holz)), M(1, h), M(0.5, h + d), M(0, h)] : [M(0, h * (1 - holz)), M(1, h * (1 - holz)), M(1, h), M(0, h)], fb("#8a5a36", l)); g.strokeStyle = fb("#6d4427", l, 0.55); g.lineWidth = Math.max(0.5, view.s * 0.012); for (let i = 1; i < 6; i += 1) { const z = h * (1 - holz) + h * holz * i / 6, p = M(0, z), q = M(1, z); g.beginPath(); g.moveTo(px(p[0]), py(p[1], p[2])); g.lineTo(px(q[0]), py(q[1], q[2])); g.stroke(); } }
      R(0, 1, 0, 0.07, fb(sockel, l));
      const reihen = stock, zahl = Math.max(1, Math.round(fenster * lang / (2 * a))), fh = h / reihen;
      for (let r = 0; r < reihen; r += 1) for (let i = 0; i < zahl; i += 1) {
        const t = (i + 0.5) / zahl, fb2 = 0.1 / lang * (reihen > 1 ? 1 : 1.3), z0 = r * fh + fh * 0.32, z1 = z0 + fh * 0.44; if (r === 0 && tuer && i === Math.floor(zahl / 2) && !giebel) { R(t - 0.11 / lang, t + 0.11 / lang, 0, fh * 0.74, fb("#6b4528", l)); R(t - 0.08 / lang, t + 0.08 / lang, fh * 0.38, fh * 0.66, fb("#3d2a1c", l)); continue; }
        const an = st.lampen > 0.3 && streu(x * 7 + i * 3 + r, y * 5 + nu * 2 + nv) < 0.35 + st.lampen * 0.35; if (laden) { R(t - fb2 * 2.1, t - fb2 * 1.05, z0, z1, fb(laden, l)); R(t + fb2 * 1.05, t + fb2 * 2.1, z0, z1, fb(laden, l)); } R(t - fb2 * 1.05, t + fb2 * 1.05, z0 - 0.02, z1 + 0.02, fb("#ffffff", l * 0.95)); R(t - fb2 * 0.85, t + fb2 * 0.85, z0, z1, an ? "#ffd98a" : fb("#49586b", l));
        if (r > 0 && !giebel) { R(t - fb2 * 1.6, t + fb2 * 1.6, z0 - 0.07, z0 - 0.01, fb("#7a4b2e", l)); for (let k = 0; k < 4; k += 1) { const q = M(t + fb2 * (k - 1.5) * 0.8, z0 + 0.01); g.fillStyle = fb(k % 2 ? "#d8404f" : "#e86a5a", l); g.beginPath(); g.arc(px(q[0]), py(q[1], q[2]), view.s * 0.032, 0, TAU); g.fill(); } }
      }
      if (giebel) { const r0 = h + d * 0.28; R(0.5 - 0.08 / lang, 0.5 + 0.08 / lang, r0, r0 + 0.16, st.lampen > 0.3 ? "#ffd98a" : fb("#49586b", l)); }
      if (schild && !giebel) R(0.5 - 0.5 / lang, 0.5 + 0.5 / lang, fh * 0.84, fh * 1.14, fb(schild, l));
    }
    // Das Dach: die hintere Hälfte zuerst
    const ueb = h - o * d / b, H = h + d, al = a + o * 0.8, halb = [[1, N(0, 1)], [-1, N(0, -1)]].sort((p, q) => q[1][1] - p[1][1]), lg = Math.sqrt(d * d + b * b);
    for (const [vz, n] of halb) {
      const nx = n[0] * d / lg, ny = n[1] * d / lg, nz = b / lg; if (ny * -HOCH + nz * KIPP <= 0.02) continue; const l = imLicht(nx, ny, nz), q = (u, t, z = 0) => P(u, vz * (b + o) * t, H + (ueb - H) * t + z), ton = st.schnee ? "#f4f8fc" : dach;
      vieleck([q(-al, 1, -0.06), q(al, 1, -0.06), q(al, 1), q(-al, 1)], fb("#6b4a35", l)); vieleck([q(-al, 0), q(al, 0), q(al, 1), q(-al, 1)], fb(ton, l));
      g.lineWidth = Math.max(0.5, view.s * 0.014); g.strokeStyle = st.schnee ? fb("#c6d6e6", l, 0.6) : fb(dach, l * 0.78, 0.7); for (let i = 1; i < 7; i += 1) { const p = q(-al, i / 7), r = q(al, i / 7); g.beginPath(); g.moveTo(px(p[0]), py(p[1], p[2])); g.lineTo(px(r[0]), py(r[1], r[2])); g.stroke(); }
    }
    { const p = P(-al, 0, H), q = P(al, 0, H); g.strokeStyle = fb(st.schnee ? "#ffffff" : dach, 0.72 + (st.schnee ? 0.3 : 0)); g.lineWidth = Math.max(1, view.s * 0.05); g.lineCap = "round"; g.beginPath(); g.moveTo(px(p[0]), py(p[1], p[2])); g.lineTo(px(q[0]), py(q[1], q[2])); g.stroke(); }
    if (kamin) kasten(...P(a * 0.45, b * 0.35, 0).slice(0, 2), w, 0.09, 0.09, h + d * 0.42, H + 0.14, "#9a7a68");
    if (balkon) for (const [u0, v0, u1, v1, nu, nv] of seiten) { const n = N(nu, nv); if (n[1] > -0.5) continue; const M = (t, k, z) => P(u0 + (u1 - u0) * t + nu * k, v0 + (v1 - v0) * t + nv * k, z), l = imLicht(n[0], n[1], 0); vieleck([M(0.06, 0.16, h * 0.5), M(0.94, 0.16, h * 0.5), M(0.94, 0.16, h * 0.68), M(0.06, 0.16, h * 0.68)], fb("#7a4b2e", l)); for (let i = 0; i < 16; i += 1) { const q = M(0.09 + 0.055 * i, 0.17, h * 0.69 + 0.02 * streu(i, x)); g.fillStyle = fb(i % 3 ? "#e0434f" : "#f08a86", l); g.beginPath(); g.arc(px(q[0]), py(q[1], q[2]), view.s * 0.036, 0, TAU); g.fill(); } }
  }
  // Zuerst fallen alle Schatten (1), dann stehen die Dinge darauf (2).
  let gang = 0;
  // Die konvexe Hülle einiger Punkte (für Schatten)
  function huelle(l) { const p = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]), k = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), halb = (r) => { const h = []; for (const q of r) { while (h.length > 1 && k(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }; return [...halb(p), ...halb([...p].reverse())]; }
  // Ein Quader von z0 bis z1
  function kasten(x, y, w, a, b, z0, z1, farbe, oben = farbe, schatten = false) {
    const c = Math.cos(w), s = Math.sin(w), P = (u, v, z) => [x + u * c - v * s, y + u * s + v * c, z];
    if (schatten && gang !== 2) { const E = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => P(u, v, 0)), hue = huelle([...E, ...E.map((q) => [q[0] + z1 * SX, q[1] + z1 * SY, 0])]); g.fillStyle = schattig(); g.beginPath(); hue.forEach((q, i) => (i ? g.lineTo(px(q[0]), py(q[1])) : g.moveTo(px(q[0]), py(q[1])))); g.closePath(); g.fill(); }
    if (gang === 1) return;
    for (const [u0, v0, u1, v1, nu, nv] of [[-a, -b, a, -b, 0, -1], [a, -b, a, b, 1, 0], [a, b, -a, b, 0, 1], [-a, b, -a, -b, -1, 0]]) { const nx = nu * c - nv * s, ny = nu * s + nv * c; if (ny > -0.02) continue; vieleck([P(u0, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v0, z1)], fb(farbe, imLicht(nx, ny, 0))); }
    vieleck([P(-a, -b, z1), P(a, -b, z1), P(a, b, z1), P(-a, b, z1)], fb(st.schnee ? "#f2f7fb" : oben, 1.02));
  }
  function kirche(x, y) {
    haus({ x: x + 0.95, y, a: 1.15, b: 0.72, h: 1.05, d: 0.85, wand: "#f6f0e2", dach: "#8c4a35", fenster: 4, laden: "", tuer: false, kamin: false, stock: 1 });
    kasten(x - 0.55, y - 0.05, 0, 0.42, 0.42, 0, 2.15, "#f8f3e6", "#8c4a35", true);
    if (gang === 1) return;
    // Uhr und Schallfenster, dann der spitze Helm
    const u = px(x - 0.55), v = py(y - 0.47, 1.72), r = view.s * 0.24; g.fillStyle = fb("#2b3a55"); g.beginPath(); g.arc(u, v, r, 0, TAU); g.fill(); g.strokeStyle = fb("#e9c35c"); g.lineWidth = Math.max(1, r * 0.13); g.stroke(); g.beginPath(); g.moveTo(u, v); g.lineTo(u, v - r * 0.72); g.moveTo(u, v); g.lineTo(u + r * 0.5, v + r * 0.2); g.stroke();
    for (const k of [-0.16, 0.16]) vieleck([[x - 0.55 + k - 0.07, y - 0.47, 1.05], [x - 0.55 + k + 0.07, y - 0.47, 1.05], [x - 0.55 + k + 0.07, y - 0.47, 1.36], [x - 0.55 + k - 0.07, y - 0.47, 1.36]], fb("#4a4038"));
    const T = [x - 0.55, y - 0.05, 3.75], q = 0.5, E = [[-q, -q], [q, -q], [q, q], [-q, q]].map(([a, b]) => [T[0] + a, T[1] + b, 2.12]); for (const [i, l] of [[2, 0.72], [3, 0.95], [1, 0.74], [0, 0.98]]) vieleck([E[i], E[(i + 1) % 4], T], fb(st.schnee ? "#eef4fa" : "#9c4f38", l));
    g.strokeStyle = fb("#e9c35c"); g.lineWidth = Math.max(1, view.s * 0.045); g.beginPath(); g.moveTo(px(T[0]), py(T[1], 3.7)); g.lineTo(px(T[0]), py(T[1], 4.15)); g.moveTo(px(T[0]) - view.s * 0.09, py(T[1], 3.98)); g.lineTo(px(T[0]) + view.s * 0.09, py(T[1], 3.98)); g.stroke();
  }
  // Bäume: ein Haufen Laub, unten dunkel, oben links im Licht – oder eine Tanne
  function baum(x, y, r = 0.45, farbe = "#5f9a3f") {
    const X = px(x), Y = py(y), s = view.s * r; if (gang !== 2) { g.fillStyle = schattig(); g.beginPath(); g.ellipse(X + s * 0.9, Y - s * 0.25, s * 1.15, s * 0.72, -0.15, 0, TAU); g.fill(); } if (gang === 1) return;
    g.fillStyle = fb("#6b4a30"); g.fillRect(X - s * 0.12, Y - s * 0.7, s * 0.24, s * 0.75); const K2 = [[0, -0.95, 1], [-0.55, -0.85, 0.62], [0.55, -0.9, 0.6], [-0.1, -1.55, 0.72], [0.28, -1.3, 0.62], [-0.42, -1.3, 0.55]];
    for (const [f, dx, dy, k] of [[0.72, 0.08, 0.1, 1], [0.95, -0.04, -0.04, 0.86], [1.16, -0.16, -0.18, 0.5]]) { g.fillStyle = st.schnee ? fb(f < 0.8 ? "#7c8f7a" : "#eef4f8", f < 0.8 ? 1 : f * 0.95) : fb(farbe, f); g.beginPath(); for (const [a, b, c] of K2) { const u = X + (a + dx) * s, v = Y + (b + dy) * s; g.moveTo(u + c * k * s, v); g.arc(u, v, c * k * s, 0, TAU); } g.fill(); }
  }
  function tanne(x, y, r = 0.42) {
    const X = px(x), Y = py(y), s = view.s * r; if (gang !== 2) { g.fillStyle = schattig(); g.beginPath(); g.ellipse(X + s * 1, Y - s * 0.3, s * 1.3, s * 0.55, -0.25, 0, TAU); g.fill(); } if (gang === 1) return; g.fillStyle = fb("#5b3f2a"); g.fillRect(X - s * 0.1, Y - s * 0.4, s * 0.2, s * 0.45);
    for (let i = 0; i < 4; i += 1) { const w = s * (1 - i * 0.21), v = Y - s * (0.3 + i * 0.62); for (const [f, k] of [[0.72, 1], [1, 0.72]]) { g.fillStyle = fb(st.schnee && f === 1 ? "#f2f7fb" : "#3f7048", f); g.beginPath(); g.moveTo(X - w, v); g.quadraticCurveTo(X, v + s * 0.28, X + w * (f === 1 ? 0.25 : 1), v); g.lineTo(X - (f === 1 ? w * 0.1 : 0), v - s * 1.05 * (0.4 + 0.6 * k)); g.closePath(); g.fill(); } }
  }
  function busch(x, y, r = 0.2, farbe = "#6aa048", blumen = "") { const X = px(x), Y = py(y), s = view.s * r; if (gang !== 2) { g.fillStyle = schattig(0.9); g.beginPath(); g.ellipse(X + s * 0.6, Y - s * 0.1, s * 1.2, s * 0.7, 0, 0, TAU); g.fill(); } if (gang === 1) return; g.fillStyle = fb(st.schnee ? "#dfe9f1" : farbe, 0.8); g.beginPath(); g.ellipse(X, Y - s * 0.35, s * 1.1, s * 0.85, 0, 0, TAU); g.fill(); g.fillStyle = fb(st.schnee ? "#f6fafd" : farbe, 1.12); g.beginPath(); g.ellipse(X - s * 0.2, Y - s * 0.6, s * 0.75, s * 0.52, 0, 0, TAU); g.fill(); if (blumen && !st.schnee) for (let i = 0; i < 7; i += 1) { g.fillStyle = fb(blumen, 1); g.beginPath(); g.arc(X + (streu(i, x) - 0.5) * s * 1.7, Y - s * (0.2 + 0.7 * streu(x, i)), s * 0.16, 0, TAU); g.fill(); } }
  function laterne(x, y) { if (gang === 1) return; const X = px(x), Y = py(y), s = view.s; g.strokeStyle = fb("#3b4250"); g.lineWidth = Math.max(1, s * 0.05); g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - s * 0.62); g.stroke(); g.fillStyle = st.lampen > 0.3 ? "#ffe9ad" : fb("#e8ecf0"); g.beginPath(); g.arc(X, Y - s * 0.66, s * 0.085, 0, TAU); g.fill(); if (st.lampen > 0.4) { const v = g.createRadialGradient(X, Y - s * 0.3, 0, X, Y - s * 0.3, s * 1.9); v.addColorStop(0, `rgba(255,214,130,${0.42 * st.lampen})`); v.addColorStop(1, "rgba(255,200,110,0)"); g.globalCompositeOperation = "lighter"; g.fillStyle = v; g.fillRect(X - s * 2, Y - s * 2.3, s * 4, s * 4); g.globalCompositeOperation = "source-over"; } }
  function brunnen(x, y) { const X = px(x), Y = py(y), s = view.s; if (gang !== 2) { g.fillStyle = schattig(); g.beginPath(); g.ellipse(X + s * 0.22, Y - s * 0.05, s * 0.62, s * 0.44, 0, 0, TAU); g.fill(); } if (gang === 1) return; g.fillStyle = fb("#a8a59c", 0.8); g.beginPath(); g.ellipse(X, Y, s * 0.55, s * 0.44, 0, 0, TAU); g.fill(); g.fillStyle = fb("#c9c6bc"); g.beginPath(); g.ellipse(X, Y - s * 0.14, s * 0.55, s * 0.44, 0, 0, TAU); g.fill(); g.fillStyle = fb(st.schnee ? "#cfe3ee" : "#6fb4cf"); g.beginPath(); g.ellipse(X, Y - s * 0.14, s * 0.44, s * 0.34, 0, 0, TAU); g.fill(); g.fillStyle = fb("#8f8b80"); g.fillRect(X - s * 0.07, Y - s * 0.85, s * 0.14, s * 0.72); g.fillStyle = fb("#c8483e"); g.beginPath(); g.moveTo(X, Y - s * 1.12); g.lineTo(X + s * 0.3, Y - s * 1.02); g.lineTo(X, Y - s * 0.9); g.closePath(); g.fill(); g.strokeStyle = fb("#dff2f8", 1, 0.8); g.lineWidth = Math.max(1, s * 0.03); for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X + k * s * 0.07, Y - s * 0.55); g.quadraticCurveTo(X + k * s * 0.28, Y - s * 0.55, X + k * s * 0.3, Y - s * 0.16); g.stroke(); } }
  function zaun(x0, y0, x1, y1) { if (gang === 1) return; const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.32)), s = view.s; g.strokeStyle = fb(st.schnee ? "#c3b19c" : "#b08a5c"); g.lineWidth = Math.max(1, s * 0.045); g.lineCap = "round"; for (const z of [0.1, 0.2]) { g.beginPath(); g.moveTo(px(x0), py(y0, z)); g.lineTo(px(x1), py(y1, z)); g.stroke(); } for (let i = 0; i <= n; i += 1) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); g.beginPath(); g.moveTo(px(x), py(y)); g.lineTo(px(x), py(y, 0.28)); g.stroke(); } }
  function kuh(x, y, r, dreh = 1, farbe = "#9a6238") { const X = px(x), Y = py(y), s = view.s * r; if (gang !== 2) { g.fillStyle = schattig(); g.beginPath(); g.ellipse(X + s * 0.3, Y - s * 0.03, s * 0.75, s * 0.24, 0, 0, TAU); g.fill(); } if (gang === 1) return; g.save(); g.translate(X, Y); g.scale(dreh, 1); g.fillStyle = fb(farbe, 0.7); for (const k of [-0.42, -0.26, 0.24, 0.4]) g.fillRect(k * s, -s * 0.34, s * 0.1, s * 0.34); g.fillStyle = fb(farbe); g.beginPath(); g.ellipse(0, -s * 0.5, s * 0.6, s * 0.3, 0, 0, TAU); g.fill(); g.fillStyle = fb("#f3eadb"); g.beginPath(); g.ellipse(0.12 * s, -s * 0.5, s * 0.16, s * 0.2, 0.3, 0, TAU); g.fill(); g.fillStyle = fb(farbe, 1.06); g.beginPath(); g.ellipse(s * 0.68, -s * 0.4, s * 0.2, s * 0.15, 0.7, 0, TAU); g.fill(); g.fillStyle = fb("#f0d9c0"); g.beginPath(); g.ellipse(s * 0.8, -s * 0.28, s * 0.1, s * 0.08, 0.7, 0, TAU); g.fill(); g.restore(); }

  // Ist hier Platz neben Strassen, Kreisel und Häusern?
  let wegPunkte = [];
  function freiHier(x, y, r) { if (Math.hypot(x, y) < 4.05 + r) return false; for (const q of wegPunkte) if (Math.hypot(x - q[0], y - q[1]) < 1.72 + r) return false; return true; }
  function* dorf() {
    const s = view.s, quer = view.quer, rx = view.cssW / 2 / s + 1, ry0 = -(view.cssH - view.oy) / s / KIPP - 1, ry1 = view.oy / s / KIPP + 1;
    wegPunkte = []; for (let e = 0; e < 4; e += 1) for (let t = -0.8; t < 16; t += 0.7) wegPunkte.push(strasse(e, 0, t));
    // Wiese mit Streifen, wie frisch gemäht
    g.fillStyle = fb(st.wiese); g.fillRect(0, 0, view.cssW, view.cssH); yield;
    boden(() => {
      g.save(); g.rotate(0.32); g.fillStyle = fb(st.wiese2); for (let x = -26; x < 26; x += 1.5) g.fillRect(x, -26, 0.75, 52); g.restore();
      for (let i = 0; i < 26; i += 1) { const x = (streu(i, 1) - 0.5) * 2 * rx, y = lerp(ry0, ry1, streu(i, 2)); g.fillStyle = fb(st.wiese, 0.94 + 0.12 * streu(i, 3), 0.5); kreis(x, y, 0.5 + 1.3 * streu(i, 4)); g.fill(); }
      // Blumen
      if (!st.schnee) for (let i = 0; i < 260; i += 1) { const x = (streu(i, 11) - 0.5) * 2 * rx, y = lerp(ry0, ry1, streu(i, 12)); g.fillStyle = fb(["#fff6d8", "#ffd94f", "#f08aa0", "#ffffff"][i % 4], 1, 0.9); kreis(x, y, 0.035 + 0.02 * streu(i, 13)); g.fill(); }
    }); yield;
    // Felder und der Dorfplatz
    boden(() => {
      const platz = quer ? [4.3, -2.1, 7.4, 4.2] : [-2.1, -9.6, 4.2, 5.6]; g.fillStyle = fb(st.schnee ? "#dfe6ec" : "#dccfb4"); g.beginPath(); g.roundRect(...platz, 0.7); g.fill();
      g.strokeStyle = fb(st.schnee ? "#cfd9e2" : "#c7b797", 1, 0.6); g.lineWidth = 0.03; for (let i = 0.5; i < platz[2]; i += 0.5) { g.beginPath(); g.moveTo(platz[0] + i, platz[1] + 0.1); g.lineTo(platz[0] + i, platz[1] + platz[3] - 0.1); g.stroke(); } for (let i = 0.5; i < platz[3]; i += 0.5) { g.beginPath(); g.moveTo(platz[0] + 0.1, platz[1] + i); g.lineTo(platz[0] + platz[2] - 0.1, platz[1] + i); g.stroke(); }
      const acker = quer ? [[-11.6, 6.1, 7, 3], [3, -9.4, 9, 3.2]] : [[-2, 9.9, 4, 3], [6.2, -3, 4, 6], [-10.2, -2.4, 4, 5]]; for (const [x, y, w, h] of acker) { g.fillStyle = fb(st.feld); g.beginPath(); g.roundRect(x, y, w, h, 0.3); g.fill(); g.strokeStyle = fb(st.feld, 0.86); g.lineWidth = 0.09; for (let i = 0.3; i < w; i += 0.36) { g.beginPath(); g.moveTo(x + i, y + 0.15); g.lineTo(x + i, y + h - 0.15); g.stroke(); } }
    }); yield;
    boden(strassenMalen); yield;
    boden(linienMalen); yield;
    // Alles, was steht, von hinten nach vorne
    const D = []; const dazu = (x, y, r, m) => D.push({ x, y, r, m });
    const H = quer ? HAEUSER_QUER : HAEUSER_HOCH; for (const h of H) dazu(h.x, h.y, 1.5, () => (h.kirche ? kirche(h.x, h.y) : h.kasten ? kiosk(h.x, h.y) : haus(h)));
    for (const [art, x, y, r, f, b] of quer ? DINGE_QUER : DINGE_HOCH) dazu(x, y, 0.3, () => ({ baum: () => baum(x, y, r, f), tanne: () => tanne(x, y, r), busch: () => busch(x, y, r, f, b), laterne: () => laterne(x, y), brunnen: () => brunnen(x, y), zaun: () => zaun(x, y, r, f), kuh: () => kuh(x, y, r, f, b), bank: () => bank(x, y) }[art]()));
    // Der Rest füllt sich von selbst: Bäume und Häuser, wo nichts anderes ist.
    const weit = Math.ceil(rx), n0 = Math.floor(ry0 - 1.5), n1 = Math.ceil(ry1);
    for (let i = -weit; i <= weit; i += 1) for (let j = n0; j <= n1; j += 1) {
      const x = i + (streu(i, j) - 0.5) * 0.7, y = j + (streu(j, i) - 0.5) * 0.7, w = streu(i + 50, j + 90), innen = quer ? Math.abs(y) < 2.3 : Math.abs(x) < 2.3; if (innen && Math.hypot(x, y) > 4.5) continue;
      if (w > 0.55 || !freiHier(x, y, 0.35)) continue; if (D.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + 0.45)) continue;
      if (w < 0.05 && freiHier(x, y, 1.2) && !D.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + 1.3)) { const q = streu(i, j + 7); dazu(x, y, 1.4, () => haus({ x, y, w: (q - 0.5) * 0.9, a: 0.95, b: 0.7, h: 0.8, d: 0.6, wand: ["#f4ead4", "#e8d3b0", "#f1d9c6", "#dfe3dc"][Math.floor(q * 4)], dach: ["#a5563c", "#8f4b3a", "#7a5a48"][Math.floor(q * 3)], holz: q > 0.6 ? 0.5 : 0, laden: ["#4d7a4a", "#8c3d35", "#3f6a86"][Math.floor(q * 2.9)] })); continue; }
      dazu(x, y, 0.3, () => (w < 0.3 ? baum(x, y, 0.34 + w * 0.5, ["#5f9a3f", "#6fa745", "#54893d", "#83a84a"][Math.floor(streu(j, i + 3) * 4)]) : w < 0.42 ? tanne(x, y, 0.3 + w * 0.3) : busch(x, y, 0.14 + w * 0.14, "#6aa048", w > 0.5 ? "#f3e27a" : "")));
    }
    D.sort((a, b) => b.y - a.y); let n = 0; gang = 1; for (const d of D) d.m(); gang = 0; yield; for (const d of D) { gang = 2; d.m(); gang = 0; n += 1; if (n % 3 === 0) yield; }
    // Abends und nachts: Lichthöfe liegen schon auf dem Bild. Ein Hauch Dunkel am Rand.
    const v = g.createRadialGradient(view.ox, view.oy, Math.min(view.cssW, view.cssH) * 0.45, view.ox, view.oy, Math.hypot(view.cssW, view.cssH) * 0.62); v.addColorStop(0, "rgba(12,16,34,0)"); v.addColorStop(1, `rgba(12,16,34,${st.lampen > 0.8 ? 0.5 : 0.22})`); g.fillStyle = v; g.fillRect(0, 0, view.cssW, view.cssH);
  }
  // ---- Strassen ----
  const BREIT = 1.27; // halbe Breite einer Dorfstrasse
  function strasseWeg(e) { g.beginPath(); const a = kern.achse(e); g.moveTo(Math.cos(a) * K.R, Math.sin(a) * K.R); for (let t = 0; t < 26; t += t < 3.4 ? 0.2 : 2) { const p = strasse(e, 0, t); g.lineTo(p[0], p[1]); } }
  function bogenWeg(e, seite) { g.beginPath(); const v = { e, m: 0, weg: 0 }; for (let i = 0; i <= 16; i += 1) { const t = kern.BOGEN_L * i / 16, r = kern.ort(v, t - kern.T_LINIE), a = kern.achse(e) * 2; let x = r[0], y = r[1]; if (seite < 0) { const c = Math.cos(a), s = Math.sin(a), X = x * c + y * s, Y = x * s - y * c; x = X; y = Y; } if (i) g.lineTo(x, y); else { const p = strasse(e, seite, 0.6); g.moveTo(p[0], p[1]); g.lineTo(x, y); } } }
  function strassenMalen() {
    const asphalt = st.nass ? "#6d7684" : st.schnee ? "#a9b2bd" : "#7d828b"; g.lineCap = "butt"; g.lineJoin = "round";
    const alles = (mehr, farbe) => { g.strokeStyle = farbe; g.lineWidth = 2 * (BREIT + mehr); for (let e = 0; e < 4; e += 1) { strasseWeg(e); g.stroke(); } g.lineWidth = K.SPUR + 0.06 + 2 * mehr; for (let e = 0; e < 4; e += 1) for (const q of [1, -1]) { bogenWeg(e, q); g.stroke(); } g.beginPath(); g.arc(0, 0, K.R, 0, TAU); g.lineWidth = K.SPUR + 0.12 + 2 * mehr; g.stroke(); };
    alles(0.52, schattig(0.5)); alles(0.44, fb(st.schnee ? "#e6edf3" : "#cfc6b6")); alles(0.1, fb(st.schnee ? "#c4cfda" : "#a79f92")); alles(0.04, fb("#efeae0")); alles(0, fb(asphalt));
    // Flicken und Spuren im Belag
    for (let i = 0; i < 26; i += 1) { const e = i % 4, p = strasse(e, streu(i) < 0.5 ? 1 : -1, streu(i, 5) * 9); g.fillStyle = fb(asphalt, 0.9 + 0.16 * streu(i, 6), 0.55); g.beginPath(); g.ellipse(p[0], p[1], 0.25 + 0.3 * streu(i, 7), 0.16, streu(i, 8) * 3, 0, TAU); g.fill(); }
    g.strokeStyle = fb(asphalt, st.schnee ? 0.84 : 0.88, 0.6); g.lineWidth = 0.13; for (const q of [-0.17, 0.17]) { g.beginPath(); g.arc(0, 0, K.R + q, 0, TAU); g.stroke(); }
    if (st.nass) { g.fillStyle = "rgba(190,215,235,.16)"; for (let i = 0; i < 16; i += 1) { const w = streu(i, 21) * TAU, p = i < 8 ? [Math.cos(w) * (K.R + 0.4 * (streu(i, 22) - 0.5)), Math.sin(w) * K.R] : strasse(i % 4, 0, 1 + streu(i, 23) * 9); g.beginPath(); g.ellipse(p[0], p[1], 0.5, 0.22, w, 0, TAU); g.fill(); } }
  }
  function linienMalen() {
    const weiss = fb("#f5f3ec", 1, 0.92); g.lineCap = "butt";
    for (let e = 0; e < 4; e += 1) {
      // Mittellinie, Haltelinie aus Zähnen, Fussgängerstreifen (gelb, wie es sich gehört)
      g.strokeStyle = weiss; g.lineWidth = 0.06; g.setLineDash([0.5, 0.35]); g.beginPath(); for (let t = 0.3; t < 25; t += t < 3.4 ? 0.2 : 2) { const p = strasse(e, 0, t); if (t === 0.3) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); } g.stroke(); g.setLineDash([]);
      const v = { e, m: 0, weg: 9 }, p0 = [...kern.ort(v, 0.1)], p1 = [...kern.ort(v, 0.16)], w = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); g.save(); g.translate(p0[0], p0[1]); g.rotate(w); g.fillStyle = weiss; for (let i = -2; i <= 2; i += 1) { g.beginPath(); g.moveTo(-0.16, i * 0.21 - 0.085); g.lineTo(-0.16, i * 0.21 + 0.085); g.lineTo(0.07, i * 0.21); g.closePath(); g.fill(); } g.restore();
      const a = zebraOrt(e, 1, 0), b = zebraOrt(e, 1, 1), c = zebraOrt(e, 0, 0); g.fillStyle = fb("#f2c230", 1, st.schnee ? 0.8 : 0.96); const lx = b[0] - a[0], ly = b[1] - a[1], qx = c[0] - a[0], qy = c[1] - a[1];
      for (let i = 0; i < 7; i += 1) { const u = (i + 0.24) / 7, r = (i + 0.78) / 7; g.beginPath(); g.moveTo(a[0] + qx * u, a[1] + qy * u); g.lineTo(a[0] + qx * r, a[1] + qy * r); g.lineTo(a[0] + qx * r + lx, a[1] + qy * r + ly); g.lineTo(a[0] + qx * u + lx, a[1] + qy * u + ly); g.closePath(); g.fill(); }
      // Die kleine Insel zwischen Einfahrt und Ausfahrt
      const A = kern.achse(e), c1 = Math.cos(A), s1 = Math.sin(A), I = (u, q) => [c1 * u - s1 * q, s1 * u + c1 * q]; g.fillStyle = fb("#efeae0"); g.beginPath(); [I(3.64, 0.3), I(3.72, 0), I(3.64, -0.3), I(4.5, -0.05), I(4.5, 0.05)].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill(); g.fillStyle = fb(st.schnee ? "#f4f8fb" : "#8fbf5a", 0.95); g.beginPath(); [I(3.7, 0.22), I(3.77, 0), I(3.7, -0.22), I(4.3, 0)].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill();
    }
    g.strokeStyle = weiss; g.lineWidth = 0.07; g.setLineDash([0.2, 0.17]); for (let e = 0; e < 4; e += 1) { const a = kern.achse(e); g.beginPath(); g.arc(0, 0, K.R + K.SPUR / 2 + 0.05, a - 0.62, a + 0.1); g.stroke(); } g.setLineDash([]);
    // Der gepflästerte Innenring und die Insel
    const r0 = K.R - K.SPUR / 2 - 0.06; g.fillStyle = fb("#efeae0"); kreis(0, 0, r0); g.fill(); g.fillStyle = fb(st.schnee ? "#cfa79a" : "#b9705a"); kreis(0, 0, r0 - 0.05); g.fill(); g.strokeStyle = fb("#8f5443", 1, 0.5); g.lineWidth = 0.025; for (let i = 0; i < 72; i += 1) { const w = i * TAU / 72, c = Math.cos(w), s = Math.sin(w); g.beginPath(); g.moveTo(c * (r0 - 0.34), s * (r0 - 0.34)); g.lineTo(c * (r0 - 0.06), s * (r0 - 0.06)); g.stroke(); } kreis(0, 0, r0 - 0.2); g.stroke();
    g.fillStyle = fb("#efeae0"); kreis(0, 0, r0 - 0.34); g.fill(); g.fillStyle = fb(st.wiese, 0.98); kreis(0, 0, r0 - 0.41); g.fill(); g.fillStyle = fb(st.wiese2, 0.96); for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r0 - 0.41, i * TAU / 4, (i + 0.5) * TAU / 4); g.closePath(); g.fill(); }
    g.fillStyle = fb(st.schnee ? "#e4e9ee" : "#d8cdb8"); kreis(0, 0, 1.06); g.fill(); g.strokeStyle = fb("#b3a68d", 1, 0.7); g.lineWidth = 0.04; kreis(0, 0, 1.06); g.stroke();
    if (!st.schnee) for (let i = 0; i < 40; i += 1) { const w = i * TAU / 40, r = 1.24 + 0.05 * (i % 2); g.fillStyle = fb(["#d8404f", "#f6d04d", "#ffffff", "#c05aa0"][i % 4]); kreis(Math.cos(w) * r, Math.sin(w) * r, 0.05); g.fill(); }
  }
  // Der Fussgängerstreifen von Arm e: q quer 1 (am Rand der Einfahrt) bis 0 (am anderen Rand), l längs 0 bis 1
  function zebraOrt(e, q, l) { const t = K.ZEBRA - kern.T_LINIE, p = strasse(e, 1, t), n = strasse(e, 1, t + 0.1), ux = (n[0] - p[0]) * 10, uy = (n[1] - p[1]) * 10, z = lerp(-kern.XE - BREIT + 0.04, BREIT - kern.XE - 0.04, q); return [p[0] + ux * l * K.ZEBRA_B - uy * z, p[1] + uy * l * K.ZEBRA_B + ux * z]; }

  // Wo was steht. Hoch und quer je ein eigener Plan.
  const HAEUSER_HOCH = [
    { kirche: true, x: -0.35, y: 6.15 }, { x: 0.3, y: 8.9, w: 0.12, a: 1.25, b: 0.8, h: 0.95, wand: "#f3e3c4", dach: "#94503a", holz: 0.45, balkon: true },
    { x: -0.85, y: -7.15, w: 0, a: 1.12, b: 0.72, h: 1.05, d: 0.72, wand: "#f6ecd8", dach: "#a8553a", laden: "#8c3d35", balkon: true, holz: 0.5, schild: "#c89b3c" }, { x: 1.25, y: -8.2, w: 0.1, a: 0.72, b: 0.7, h: 0.95, d: 0.62, wand: "#e9c9a4", dach: "#8b4a38", laden: "#3f6a86", fenster: 2, schild: "#3f6a86" },
    { x: -0.6, y: -9.3, w: -0.06, a: 1, b: 0.7, h: 0.9, d: 0.65, wand: "#e4ded0", dach: "#7a5a48", laden: "#4d7a4a" }, { kasten: true, x: -4.85, y: 0.15 },
  ];
  const DINGE_HOCH = [
    ["brunnen", 0.95, -5.9], ["baum", -1.75, -5.35, 0.42, "#6fa745"], ["baum", 1.9, -6.7, 0.36, "#5f9a3f"], ["bank", -0.1, -4.5], ["laterne", -0.95, -4.75], ["laterne", 1.25, -4.85], ["laterne", 4.75, 1.6], ["laterne", -4.75, -1.7],
    ["baum", -0.9, 4.95, 0.34, "#83a84a"], ["busch", 0.2, 4.55, 0.2, "#6aa048", "#f3e27a"], ["busch", 0.8, 4.75, 0.17, "#6aa048", "#f08aa0"], ["tanne", 1.65, 5.35, 0.4], ["laterne", -0.25, 4.5], ["baum", 4.95, 0.35, 0.42, "#5f9a3f"], ["busch", 4.75, -0.75, 0.22, "#6aa048", "#f08aa0"], ["busch", -4.7, 1.25, 0.2, "#6aa048", "#f3e27a"], ["tanne", -5.2, 1.9, 0.34],
    ["kuh", -1.35, 10.6, 0.5, 1, "#9a6238"], ["kuh", 0.6, 11.4, 0.5, -1, "#6f4a33"], ["zaun", -2, 10, 2, 10],
  ];
  const HAEUSER_QUER = [
    { kirche: true, x: 6.9, y: -0.75 }, { x: 10, y: -0.9, w: 0.06, a: 1, b: 0.75, h: 0.95, d: 0.65, wand: "#e9c9a4", dach: "#8b4a38", laden: "#3f6a86", schild: "#3f6a86" }, { x: 11.6, y: 0.9, a: 0.9, b: 0.7, h: 0.9, d: 0.6, wand: "#f4ead4", dach: "#a5563c" },
    { x: -6.5, y: -0.95, a: 1.25, b: 0.75, h: 1.05, d: 0.75, wand: "#f6ecd8", dach: "#a8553a", laden: "#8c3d35", balkon: true, holz: 0.5, schild: "#c89b3c" }, { x: -9.1, y: -0.7, w: -0.05, a: 0.95, b: 0.72, h: 0.95, d: 0.68, wand: "#f3e3c4", dach: "#94503a", holz: 0.45 }, { x: -11.2, y: -0.2, a: 0.8, b: 0.7, h: 0.9, d: 0.6, wand: "#e4ded0", dach: "#7a5a48" },
    { kasten: true, x: -4.75, y: 0.95 }, { x: -7.4, y: 6.9, a: 1.2, b: 0.75, h: 0.95, wand: "#f3e3c4", dach: "#94503a", holz: 0.5 }, { x: 4.6, y: 7, a: 1.1, b: 0.75, h: 0.95, wand: "#f6ecd8", dach: "#a5563c", balkon: true }, { x: 8.4, y: 6.8, w: 0.1, a: 1, b: 0.7, h: 0.9, wand: "#e9d6b6", dach: "#7a5a48" },
    { x: -3.4, y: -7.6, a: 1.1, b: 0.75, h: 0.9, wand: "#f4ead4", dach: "#a5563c" }, { x: 4.2, y: -7.5, w: -0.1, a: 1.15, b: 0.8, h: 0.95, wand: "#e9d6b6", dach: "#8f4b3a" },
  ];
  const DINGE_QUER = [
    ["brunnen", 5.2, 0.55], ["bank", 4.75, -0.95], ["laterne", 4.55, 1.35], ["laterne", 8.9, 1.3], ["baum", 8.7, -1.45, 0.38, "#6fa745"], ["baum", 9.1, 0.95, 0.4, "#5f9a3f"], ["busch", 6.1, 1.5, 0.2, "#6aa048", "#f08aa0"], ["laterne", -4.6, -1.2], ["baum", -5.1, -1.55, 0.36, "#83a84a"], ["busch", -4.75, -0.3, 0.2, "#6aa048", "#f3e27a"], ["tanne", -7.9, 1.3, 0.4], ["baum", -5.9, 1.45, 0.4, "#5f9a3f"], ["baum", -10.1, 1.3, 0.42, "#6fa745"],
    ["busch", -0.8, 4.3, 0.2, "#6aa048", "#f3e27a"], ["busch", 0.6, 4.35, 0.22, "#6aa048", "#f08aa0"], ["laterne", 0, 4.3], ["tanne", -1.7, 4.75, 0.4], ["baum", 1.7, 4.75, 0.4, "#83a84a"], ["baum", -1.2, -4.9, 0.36, "#6fa745"], ["busch", 0.2, -4.6, 0.2, "#6aa048", "#f3e27a"], ["tanne", 1.4, -4.95, 0.34], ["laterne", -0.4, -4.55],
  ];
  function kiosk(x, y) { kasten(x, y, 0, 0.42, 0.34, 0, 0.62, "#3f8a8c", "#4fa3a4", true); if (gang === 1) return; vieleck([[x - 0.34, y - 0.35, 0.24], [x + 0.34, y - 0.35, 0.24], [x + 0.34, y - 0.35, 0.5], [x - 0.34, y - 0.35, 0.5]], st.lampen > 0.3 ? "#ffdf9a" : fb("#33424d")); for (let i = 0; i < 6; i += 1) vieleck([[x - 0.48 + i * 0.16, y - 0.35, 0.6], [x - 0.32 + i * 0.16, y - 0.35, 0.6], [x - 0.32 + i * 0.16, y - 0.62, 0.5], [x - 0.48 + i * 0.16, y - 0.62, 0.5]], fb(i % 2 ? "#f6f0e2" : "#d8554a")); }
  function bank(x, y) { const s = view.s; if (gang !== 2) { g.fillStyle = schattig(); g.fillRect(px(x) - s * 0.5, py(y) - s * 0.12, s * 1.3, s * 0.16); } if (gang === 1) return; g.fillStyle = fb("#8a5a36"); g.fillRect(px(x) - s * 0.62, py(y) - s * 0.34, s * 1.24, s * 0.08); g.fillStyle = fb("#a9713f"); g.fillRect(px(x) - s * 0.62, py(y) - s * 0.22, s * 1.24, s * 0.1); g.fillStyle = fb("#4b3a2c"); g.fillRect(px(x) - s * 0.55, py(y) - s * 0.12, s * 0.07, s * 0.14); g.fillRect(px(x) + s * 0.48, py(y) - s * 0.12, s * 0.07, s * 0.14); }

  // ---------------------------------------------------------------------------
  // Fahrzeuge: aus Scheiben geschichtet, dann für jede Richtung einmal gemalt
  // ---------------------------------------------------------------------------
  // Ein Modell ist { l, b, h, s: [[von, bis, malen(q)], …] }: von der Höhe von
  // bis bis wird dieselbe Scheibe gestapelt. Gemalt wird in Einheiten, Nase nach
  // rechts (+x), die linke Seite nach +y.
  const RICHTUNGEN = 40, SPRITE = new Map(), LAGEN = new Map(); let spritePunkte = 0;
  const ro = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect(x, y, w, h, r); };
  const recht = (q, f, x, y, w, h, r = 0) => { q.fillStyle = f; if (r) { ro(q, x, y, w, h, r); q.fill(); } else q.fillRect(x, y, w, h); };
  const rund = (q, f, x, y, r) => { q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); };
  const beide = (b, f) => { f(1, b); f(-1, b); };
  const SCHEIBE = "#2c3847", GUMMI = "#22242a";
  const LACK = ["#d9473f", "#3c7fc0", "#f0ede4", "#4f9a63", "#e8a23a", "#7a5aa6", "#39424f", "#58b0b5"];
  function radscheibe(l, b, r = 0.1) { return (q) => { for (const x of [-l * 0.3, l * 0.31]) for (const k of [-1, 1]) recht(q, fb(GUMMI), x - r, k * (b / 2 - 0.03) - 0.05, 2 * r, 0.1, 0.03); recht(q, fb("#1b1d22"), -l * 0.42, -b * 0.36, l * 0.84, b * 0.72); }; }
  function rumpf(l, b, farbe, f, licht) { return (q) => { recht(q, fb(farbe, f), -l / 2, -b / 2, l, b, 0.13); if (licht) { for (const k of [-1, 1]) { recht(q, st.lampen > 0.2 ? "#fff6cf" : "#fbf3d8", l / 2 - 0.07, k * (b / 2 - 0.1) - 0.06, 0.07, 0.12, 0.02); recht(q, fb("#c62b2b"), -l / 2, k * (b / 2 - 0.09) - 0.05, 0.05, 0.1, 0.01); } } else recht(q, fb("#3a3f48", 1, 0.55), -l / 2, -b * 0.3, 0.03, b * 0.6); }; }
  function wagen(stil, farbe) {
    const l = 1, b = 0.5, h1 = 0.2, V = [[-0.36, 0.2], [-0.27, 0.18], [-0.45, 0.2], [-0.47, 0.36]][stil], kx = V[0], kw = V[1] - V[0], bus = stil === 3, hh = bus ? 0.5 : 0.34;
    const kabine = (rand) => (q) => { recht(q, fb(SCHEIBE, 1.05), kx + rand, -b / 2 + 0.05 + rand * 0.6, kw - rand * 2, b - 0.1 - rand * 1.2, 0.08); q.strokeStyle = fb(farbe, 0.9); q.lineWidth = 0.035; q.beginPath(); q.moveTo(kx + kw * 0.48, -b / 2 + 0.04 + rand * 0.6); q.lineTo(kx + kw * 0.48, b / 2 - 0.04 - rand * 0.6); q.stroke(); };
    return { l, b, h: bus ? 0.58 : 0.44, s: [
      [0, 0.07, radscheibe(l, b)], [0.05, 0.1, rumpf(l * 0.98, b * 0.96, farbe, 0.62)], [0.1, 0.15, rumpf(l, b, farbe, 0.78, true)], [0.15, h1, rumpf(l, b, farbe, 0.9)],
      [h1, h1 + 0.015, (q) => { recht(q, fb(farbe, 1.02), -l / 2 + 0.01, -b / 2 + 0.01, l - 0.02, b - 0.02, 0.12); recht(q, fb("#ffffff", 1, 0.2), l * 0.24, -b * 0.32, l * 0.18, b * 0.2, 0.05); q.strokeStyle = fb(farbe, 0.75); q.lineWidth = 0.02; q.beginPath(); q.moveTo(l * 0.23, -b * 0.38); q.lineTo(l * 0.45, -b * 0.3); q.moveTo(l * 0.23, b * 0.38); q.lineTo(l * 0.45, b * 0.3); q.stroke(); }],
      [h1, hh, kabine(0.01)], ...(bus ? [[0.3, 0.36, (q) => recht(q, fb("#f4efe2"), -0.48, -0.24, 0.9, 0.48, 0.09)]] : []),
      [hh, hh + 0.03, (q) => { const f = bus ? "#f4efe2" : farbe; recht(q, fb(f, 1.1), kx + 0.05, -b / 2 + 0.08, kw - 0.13, b - 0.16, 0.07); recht(q, fb("#ffffff", 1, 0.25), kx + 0.08, -b / 2 + 0.1, kw - 0.22, 0.08, 0.03); }],
      ...(stil === 2 ? [[hh + 0.03, hh + 0.1, (q) => { recht(q, fb("#8a5a36"), -0.36, -0.13, 0.24, 0.26, 0.02); recht(q, fb("#c8483e"), -0.1, -0.12, 0.17, 0.1, 0.02); recht(q, fb("#4d7a8a"), -0.1, 0.01, 0.2, 0.12, 0.02); }]] : stil === 3 ? [[hh + 0.03, hh + 0.06, (q) => { recht(q, fb("#e8d24a"), -0.3, -0.07, 0.56, 0.14, 0.07); q.strokeStyle = fb("#c8483e"); q.lineWidth = 0.03; q.beginPath(); q.moveTo(-0.28, 0); q.lineTo(0.24, 0); q.stroke(); }]] : []),
    ] };
  }
  const kopfOben = (q, x, y, haar, r = 0.07) => { rund(q, fb(haar), x, y, r); };
  function offen(farbe, leute, schmuck) {
    const l = 1, b = 0.5; return { l, b, h: 0.44, s: [[0, 0.07, radscheibe(l, b)], [0.05, 0.1, rumpf(l * 0.98, b * 0.95, farbe, 0.62)], [0.1, 0.15, rumpf(l, b, farbe, 0.78, true)], [0.15, 0.2, (q) => { rumpf(l, b, farbe, 0.92)(q); }],
      [0.2, 0.215, (q) => { recht(q, fb(farbe, 1.04), -l / 2 + 0.01, -b / 2 + 0.01, l - 0.02, b - 0.02, 0.12); recht(q, fb("#3a2a22"), -0.3, -0.18, 0.44, 0.36, 0.06); recht(q, fb("#a8643c"), -0.28, -0.16, 0.12, 0.32, 0.05); recht(q, fb("#ffffff", 1, 0.22), 0.24, -0.16, 0.18, 0.1, 0.04); }], [0.2, 0.29, (q) => recht(q, fb("#bcd6e4", 1, 0.9), 0.14, -0.19, 0.03, 0.38)],
      [0.2, 0.32, (q) => leute.forEach((p, i) => recht(q, fb(p[1]), -0.14, (i ? 0.1 : -0.1) - 0.075, 0.12, 0.15, 0.05))], [0.32, 0.37, (q) => leute.forEach((p, i) => rund(q, fb("#f0c8a4"), -0.07, i ? 0.1 : -0.1, 0.06))], [0.37, 0.42, (q) => leute.forEach((p, i) => kopfOben(q, -0.09, i ? 0.1 : -0.1, p[0], 0.065))], ...(schmuck || [])] };
  }
  const MODELL = {
    auto: (f) => wagen([0, 1, 0, 2, 1, 0, 1, 3, 0, 1, 2, 0][f % 12], LACK[Math.floor(f * 2.7) % 8]),
    cabrio: (f) => offen(["#c8342f", "#e8c23a", "#3f8f9c"][f % 3], [["#5a3a26", "#f0ede4"], ["#e6c063", "#d86a8a"]]),
    gast: (f) => { const m = wagen(f % 2, ["#39424f", "#6d7f92", "#8b2f3a"][f % 3]); m.s.push([0.2, 0.24, (q) => { q.strokeStyle = fb("#ffffff"); q.lineWidth = 0.045; q.beginPath(); q.moveTo(0.48, 0); q.lineTo(0.22, -0.2); q.moveTo(0.48, 0); q.lineTo(0.22, 0.2); q.stroke(); rund(q, fb("#ffffff"), 0.42, 0, 0.06); rund(q, fb("#f4a9bd"), 0.42, 0, 0.03); }]); return m; },
    braut: () => offen("#f6f3ec", [["#2c2622", "#23262e"], ["#f8f5ef", "#ffffff"]], [[0.2, 0.26, (q) => { for (const [x, y, f] of [[0.38, 0, "#f4a9bd"], [0.34, -0.07, "#ffffff"], [0.34, 0.07, "#e86a7f"], [-0.42, -0.1, "#f4a9bd"], [-0.42, 0.1, "#ffffff"]]) rund(q, fb(f), x, y, 0.055); }]]),
    toeffli: (f) => ({ l: 0.66, b: 0.3, h: 0.56, s: [[0, 0.14, (q) => { recht(q, fb(GUMMI), 0.15, -0.03, 0.18, 0.06, 0.03); recht(q, fb(GUMMI), -0.33, -0.035, 0.19, 0.07, 0.03); }], [0.08, 0.2, (q) => { recht(q, fb(["#d9473f", "#3c7fc0", "#e8a23a"][f % 3]), -0.2, -0.055, 0.42, 0.11, 0.05); recht(q, fb("#fbf3d8"), 0.25, -0.04, 0.05, 0.08, 0.02); }], [0.2, 0.25, (q) => { recht(q, fb("#2b2b30"), -0.24, -0.06, 0.26, 0.12, 0.05); recht(q, fb("#c9ccd2"), 0.14, -0.14, 0.03, 0.28); }], [0.2, 0.4, (q) => { recht(q, fb(["#3b5b8c", "#6a4a3a", "#41684a"][f % 3]), -0.17, -0.11, 0.17, 0.22, 0.07); q.strokeStyle = fb(["#3b5b8c", "#6a4a3a", "#41684a"][f % 3], 1.1); q.lineWidth = 0.055; for (const k of [-1, 1]) { q.beginPath(); q.moveTo(-0.07, k * 0.1); q.lineTo(0.13, k * 0.12); q.stroke(); } }], [0.4, 0.46, (q) => rund(q, fb(["#f0ede4", "#d9473f", "#f2c230"][f % 3], 0.8), -0.05, 0, 0.095)], [0.46, 0.53, (q) => { rund(q, fb(["#f0ede4", "#d9473f", "#f2c230"][f % 3]), -0.05, 0, 0.085); recht(q, fb("#2b3340"), 0.005, -0.05, 0.035, 0.1, 0.02); }]] }),
    traktor0: (f) => { const c = ["#3f8f45", "#c8402f", "#3a72b0"][f % 3]; return { l: 0.85, b: 0.58, h: 0.72, s: [[0, 0.26, (q) => { for (const k of [-1, 1]) { recht(q, fb(GUMMI), -0.42, k * 0.235 - 0.07, 0.4, 0.14, 0.05); recht(q, fb("#e6c23a"), -0.27, k * 0.3 - 0.01, 0.1, 0.02); } }], [0, 0.16, (q) => { for (const k of [-1, 1]) recht(q, fb(GUMMI), 0.18, k * 0.19 - 0.05, 0.22, 0.1, 0.04); }], [0.12, 0.27, (q) => { recht(q, fb(c, 0.8), -0.3, -0.13, 0.72, 0.26, 0.05); recht(q, fb("#fbf3d8"), 0.39, -0.1, 0.04, 0.06); recht(q, fb("#fbf3d8"), 0.39, 0.04, 0.04, 0.06); }], [0.26, 0.31, (q) => { recht(q, fb(c, 1.05), 0.02, -0.13, 0.4, 0.26, 0.06); for (const k of [-1, 1]) recht(q, fb(c, 0.95), -0.4, k * 0.23 - 0.08, 0.34, 0.16, 0.06); }], [0.3, 0.6, (q) => { recht(q, fb("#31404d"), -0.34, -0.17, 0.34, 0.34, 0.03); recht(q, fb("#cfe0e6", 1, 0.55), -0.02, -0.14, 0.02, 0.28); }], [0.31, 0.5, (q) => recht(q, fb("#444a52"), 0.24, -0.1, 0.05, 0.05, 0.02)], [0.6, 0.65, (q) => { recht(q, fb("#f0ede4"), -0.38, -0.2, 0.42, 0.4, 0.05); recht(q, fb("#e8a23a"), -0.34, 0.09, 0.06, 0.06, 0.02); }]] }; },
    traktor1: () => ({ l: 1.1, b: 0.6, h: 0.72, s: [[0, 0.14, (q) => { for (const k of [-1, 1]) recht(q, fb(GUMMI), -0.16, k * 0.22 - 0.05, 0.3, 0.1, 0.04); recht(q, fb("#5a4632"), 0.3, -0.03, 0.3, 0.06); }], [0.14, 0.2, (q) => recht(q, fb("#9a6b3c"), -0.55, -0.28, 1.08, 0.56, 0.03)], [0.2, 0.62, (q) => { const y = 0.56; recht(q, fb("#d9b64a", 0.85), -0.52, -y / 2, 1.02, y, 0.14); }], [0.62, 0.66, (q) => { recht(q, fb("#eccb5e"), -0.48, -0.25, 0.94, 0.5, 0.14); q.strokeStyle = fb("#c79c33"); q.lineWidth = 0.02; for (let i = 0; i < 16; i += 1) { const x = -0.42 + 0.83 * streu(i, 1), z = -0.2 + 0.4 * streu(i, 2); q.beginPath(); q.moveTo(x, z); q.lineTo(x + 0.1 * (streu(i, 3) - 0.3), z + 0.08 * (streu(i, 4) - 0.5)); q.stroke(); } q.strokeStyle = fb("#7a5a30"); q.lineWidth = 0.025; for (const x of [-0.2, 0.18]) { q.beginPath(); q.moveTo(x, -0.26); q.lineTo(x, 0.26); q.stroke(); } }]] }),
    laster0: (f) => { const c = ["#3c7fc0", "#c8402f", "#4f8a5a"][f % 3]; return { l: 1.2, b: 0.58, h: 0.84, s: [[0, 0.12, (q) => { for (const x of [-0.42, -0.2, 0.36]) for (const k of [-1, 1]) recht(q, fb(GUMMI), x - 0.1, k * 0.25 - 0.05, 0.2, 0.1, 0.03); recht(q, fb("#2b2e35"), -0.56, -0.2, 1.12, 0.4); }], [0.1, 0.46, (q) => { recht(q, fb(c, 0.85), 0.24, -0.27, 0.36, 0.54, 0.06); }], [0.14, 0.2, (q) => { for (const k of [-1, 1]) recht(q, "#fbf3d8", 0.56, k * 0.2 - 0.05, 0.045, 0.1, 0.02); recht(q, fb("#c62b2b"), -0.6, -0.24, 0.03, 0.08); recht(q, fb("#c62b2b"), -0.6, 0.16, 0.03, 0.08); }], [0.32, 0.5, (q) => recht(q, fb(SCHEIBE), 0.3, -0.265, 0.3, 0.53, 0.05)], [0.5, 0.56, (q) => { recht(q, fb(c, 1.08), 0.25, -0.26, 0.32, 0.52, 0.06); recht(q, fb("#ffffff", 1, 0.22), 0.3, -0.2, 0.2, 0.1, 0.03); }], [0.16, 0.72, (q) => { recht(q, fb("#e9e4d8", 0.9), -0.6, -0.29, 0.8, 0.58, 0.02); }], [0.36, 0.48, (q) => recht(q, fb(c), -0.602, -0.292, 0.804, 0.584, 0.02)], [0.72, 0.76, (q) => { recht(q, fb("#f6f2e8"), -0.59, -0.28, 0.78, 0.56, 0.02); q.strokeStyle = fb("#d6d0c2"); q.lineWidth = 0.02; for (let i = 1; i < 6; i += 1) { q.beginPath(); q.moveTo(-0.59 + i * 0.13, -0.28); q.lineTo(-0.59 + i * 0.13, 0.28); q.stroke(); } }]] }; },
    laster1: (f) => { const c = ["#3c7fc0", "#c8402f", "#4f8a5a"][f % 3]; return { l: 1.14, b: 0.58, h: 0.8, s: [[0, 0.12, (q) => { for (const x of [-0.34, 0.3]) for (const k of [-1, 1]) recht(q, fb(GUMMI), x - 0.1, k * 0.25 - 0.05, 0.2, 0.1, 0.03); recht(q, fb("#2b2e35"), -0.5, -0.04, 1.22, 0.08); }], [0.14, 0.72, (q) => recht(q, fb("#e9e4d8", 0.9), -0.57, -0.29, 1.14, 0.58, 0.02)], [0.2, 0.26, (q) => { recht(q, fb("#c62b2b"), -0.575, -0.24, 0.03, 0.08); recht(q, fb("#c62b2b"), -0.575, 0.16, 0.03, 0.08); }], [0.36, 0.48, (q) => recht(q, fb(c), -0.572, -0.292, 1.144, 0.584, 0.02)], [0.72, 0.76, (q) => { recht(q, fb("#f6f2e8"), -0.56, -0.28, 1.12, 0.56, 0.02); q.strokeStyle = fb("#d6d0c2"); q.lineWidth = 0.02; for (let i = 1; i < 8; i += 1) { q.beginPath(); q.moveTo(-0.56 + i * 0.14, -0.28); q.lineTo(-0.56 + i * 0.14, 0.28); q.stroke(); } }]] }; },
    post: () => ({ l: 1.9, b: 0.58, h: 0.76, s: [[0, 0.1, (q) => { for (const x of [-0.58, 0.58]) for (const k of [-1, 1]) recht(q, fb(GUMMI), x - 0.12, k * 0.25 - 0.05, 0.24, 0.1, 0.03); }], [0.06, 0.34, (q) => recht(q, fb("#f2c018", 0.86), -0.95, -0.29, 1.9, 0.58, 0.07)], [0.12, 0.18, (q) => { for (const k of [-1, 1]) { recht(q, "#fff6cf", 0.91, k * 0.19 - 0.05, 0.05, 0.1, 0.02); recht(q, fb("#c62b2b"), -0.955, k * 0.19 - 0.05, 0.04, 0.1); } }], [0.34, 0.56, (q) => { recht(q, fb(SCHEIBE), -0.94, -0.285, 1.88, 0.57, 0.06); q.strokeStyle = fb("#f2c018", 0.8); q.lineWidth = 0.035; for (let i = 0; i < 6; i += 1) { q.beginPath(); q.moveTo(-0.7 + i * 0.27, -0.29); q.lineTo(-0.7 + i * 0.27, 0.29); q.stroke(); } }], [0.56, 0.62, (q) => recht(q, fb("#f2c018", 0.95), -0.95, -0.29, 1.9, 0.58, 0.07)], [0.62, 0.65, (q) => { recht(q, fb("#ffd23a", 1.05), -0.93, -0.27, 1.86, 0.54, 0.07); recht(q, fb("#fff3c0", 1, 0.5), -0.85, -0.22, 1.6, 0.09, 0.04); }], [0.65, 0.69, (q) => { recht(q, fb("#e9e4d8"), -0.55, -0.15, 0.42, 0.3, 0.04); recht(q, fb("#e9e4d8"), 0.15, -0.15, 0.42, 0.3, 0.04); }]] }),
    rettung: () => ({ l: 1.3, b: 0.54, h: 0.66, s: [[0, 0.08, radscheibe(1.3, 0.54)], [0.05, 0.22, (q) => { recht(q, fb("#f4f4f0", 0.85), -0.65, -0.27, 1.3, 0.54, 0.09); }], [0.1, 0.16, (q) => { for (const k of [-1, 1]) { recht(q, "#fff6cf", 0.61, k * 0.17 - 0.05, 0.05, 0.1, 0.02); recht(q, fb("#c62b2b"), -0.655, k * 0.19 - 0.05, 0.04, 0.1); } }], [0.18, 0.25, (q) => recht(q, fb("#e0432f"), -0.652, -0.272, 1.25, 0.544, 0.07)], [0.25, 0.28, (q) => recht(q, fb("#f4f4f0"), -0.64, -0.26, 1.28, 0.52, 0.09)], [0.28, 0.5, (q) => { recht(q, fb(SCHEIBE), 0.1, -0.24, 0.32, 0.48, 0.06); recht(q, fb("#f4f4f0", 0.92), -0.64, -0.265, 0.82, 0.53, 0.04); }], [0.5, 0.54, (q) => { recht(q, fb("#fbfbf8"), -0.63, -0.25, 0.9, 0.5, 0.05); recht(q, fb("#e0432f"), -0.34, -0.045, 0.3, 0.09); recht(q, fb("#e0432f"), -0.235, -0.15, 0.09, 0.3); }], [0.54, 0.6, (q) => { recht(q, fb("#2f6fd8"), 0.13, -0.2, 0.09, 0.12, 0.02); recht(q, fb("#2f6fd8"), 0.13, 0.08, 0.09, 0.12, 0.02); }]] }),
    velos: (f) => ({ l: 0.5, b: 0.46, h: 0.52, s: [[0, 0.12, (q) => { for (const k of f % 3 === 1 ? [0] : [-0.13, 0.13]) { recht(q, fb(GUMMI), -0.24, k - 0.014, 0.18, 0.028, 0.01); recht(q, fb(GUMMI), 0.07, k - 0.014, 0.18, 0.028, 0.01); } }], [0.1, 0.17, (q) => { for (const k of f % 3 === 1 ? [0] : [-0.13, 0.13]) { recht(q, fb("#d8dade"), -0.14, k - 0.015, 0.3, 0.03); recht(q, fb("#33363d"), 0.13, k - 0.075, 0.025, 0.15); } }], [0.17, 0.36, (q) => { for (const k of f % 3 === 1 ? [0] : [-0.13, 0.13]) { const c = ["#e8554a", "#3aa0a8", "#f2c230", "#7a5aa6"][(f + (k > 0 ? 2 : 0)) % 4]; q.strokeStyle = fb(c); q.lineWidth = 0.05; q.beginPath(); q.moveTo(-0.06, k - 0.05); q.lineTo(0.13, k - 0.06); q.moveTo(-0.06, k + 0.05); q.lineTo(0.13, k + 0.06); q.stroke(); recht(q, fb(c), -0.17, k - 0.075, 0.19, 0.15, 0.06); } }], [0.36, 0.44, (q) => { for (const k of f % 3 === 1 ? [0] : [-0.13, 0.13]) { rund(q, fb("#f0c8a4"), 0.03, k, 0.055); } }], [0.42, 0.49, (q) => { for (const k of f % 3 === 1 ? [0] : [-0.13, 0.13]) { q.fillStyle = fb(["#f4f4f0", "#2f6fa8", "#e8554a"][(f + (k > 0 ? 1 : 0)) % 3]); q.beginPath(); q.ellipse(0.02, k, 0.08, 0.06, 0, 0, TAU); q.fill(); } }]] }),
    kuehe: (f) => { const c = ["#9a6238", "#f1ebe0", "#6f4a33", "#b98a5a"][f % 4], d = ["#f1ebe0", "#2c2622", "#f1ebe0", "#f1ebe0"][f % 4]; return { l: 0.6, b: 0.44, h: 0.56, s: [[0, 0.16, (q) => { for (const x of [-0.17, 0.1]) for (const k of [-1, 1]) recht(q, fb(c, 0.65), x - 0.03, k * 0.09 - 0.03, 0.065, 0.06); }], [0.14, 0.36, (q) => { recht(q, fb(c, 0.9), -0.25, -0.13, 0.44, 0.26, 0.1); }], [0.34, 0.38, (q) => { recht(q, fb(c, 1.05), -0.24, -0.12, 0.42, 0.24, 0.1); q.fillStyle = fb(d); q.beginPath(); q.ellipse(-0.1, 0.03, 0.09, 0.07, 0.4, 0, TAU); q.ellipse(0.08, -0.04, 0.05, 0.05, 0, 0, TAU); q.fill(); }], [0.24, 0.42, (q) => { recht(q, fb(c), 0.14, -0.06, 0.18, 0.12, 0.05); recht(q, fb("#f0d9c0"), 0.27, -0.05, 0.05, 0.1, 0.03); }], [0.18, 0.26, (q) => recht(q, fb("#d8a53a"), 0.14, -0.05, 0.07, 0.1, 0.03)], [0.42, 0.46, (q) => { q.strokeStyle = fb("#efe6d0"); q.lineWidth = 0.03; q.beginPath(); q.moveTo(0.18, -0.11); q.lineTo(0.18, 0.11); q.stroke(); }], ...(f % 4 === 0 ? [[0.44, 0.54, (q) => { for (const [x, y, k] of [[0.18, 0, "#e0434f"], [0.13, 0.05, "#f6d04d"], [0.13, -0.05, "#ffffff"], [0.22, 0.05, "#f08aa0"], [0.22, -0.05, "#f6d04d"]]) rund(q, fb(k), x, y, 0.045); }]] : [])] }; },
  };
  const WAS_TEIL = { traktor: ["traktor0", "traktor1"], laster: ["laster0", "laster1"] };
  // Ein Modell in einer Richtung (w in Bogenmass, im Gegenuhrzeigersinn), gemalt auf Vorrat
  // Je Bild höchstens drei neue malen: Fehlt eines, hilft die Richtung daneben
  // aus, oder das Bild von vorhin, wenn gerade das Wetter umschlägt.
  let spriteRest = 3, stAlt = "morgen", stZuletzt = "morgen";
  function aushilfe(name, k, w) { for (const s of [stNr, stAlt]) for (const d of [0, 1, -1, 2, -2, 3, -3]) { const j = (k + d + RICHTUNGEN) % RICHTUNGEN, q = SPRITE.get(`${name}|${j}|${s}`); if (q) { let u = (w - j * TAU / RICHTUNGEN) % TAU; if (u > Math.PI) u -= TAU; else if (u < -Math.PI) u += TAU; q.rest = u; return q; } } return null; }
  function sprite(was, f, w) {
    const arten = was === "auto" ? 16 : 12; f %= arten; const nr = Math.round(w / TAU * RICHTUNGEN), k = ((nr % RICHTUNGEN) + RICHTUNGEN) % RICHTUNGEN, id = `${was}${f}|${k}|${stNr}`; let q = SPRITE.get(id); if (q) { q.rest = w - nr * TAU / RICHTUNGEN; return q; }
    if (stNr !== stZuletzt) { stAlt = stZuletzt; stZuletzt = stNr; } if (spriteRest <= 0) { const h = aushilfe(`${was}${f}`, k, w); if (h) return h; } spriteRest -= 1;
    const p = Math.min(view.s * view.dpr, 96), mass = view.s / p, lid = `${was}${f}|${stNr}`; let L = LAGEN.get(lid);
    if (!L) { const M = MODELL[was](f); L = { M, b: M.s.map(([, , m]) => { const c = leinwand((M.l + 0.24) * p, (M.b + 0.24) * p), x = c.getContext("2d"); x.setTransform(p, 0, 0, p, c.width / 2, c.height / 2); m(x); return c; }) }; LAGEN.set(lid, L); if (LAGEN.size > 90) LAGEN.delete(LAGEN.keys().next().value); }
    const { M } = L, d = Math.hypot(M.l + 0.1, M.b + 0.1), W = Math.ceil(d * p) + 2, H = Math.ceil((d * KIPP + M.h * HOCH) * p) + 2, c = leinwand(W, H), x = c.getContext("2d"), cy = H - 1 - d * KIPP * p / 2, a = k * TAU / RICHTUNGEN, co = Math.cos(a), si = Math.sin(a), n = Math.ceil(M.h * HOCH * p / 1.5);
    for (let i = 0; i <= n; i += 1) { const z = i / n * M.h; for (let j = 0; j < L.b.length; j += 1) { const e = M.s[j]; if (z < e[0] - 1e-9 || z >= e[1]) continue; const b = L.b[j]; x.setTransform(co, -KIPP * si, -si, -KIPP * co, W / 2, cy - z * HOCH * p); x.drawImage(b, -b.width / 2, -b.height / 2); } }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-atop"; const v = x.createLinearGradient(W * 0.2, H * 0.75, W * 0.85, H * 0.2); v.addColorStop(0, "rgba(255,250,230,.16)"); v.addColorStop(0.5, "rgba(255,250,230,0)"); v.addColorStop(1, "rgba(14,18,44,.2)"); x.fillStyle = v; x.fillRect(0, 0, W, H);
    q = { c, w: W * mass, h: H * mass, x: W / 2 * mass, y: cy * mass, rest: w - nr * TAU / RICHTUNGEN, M }; SPRITE.set(id, q); spritePunkte += W * H; while (spritePunkte > 9e6 && SPRITE.size > 60) { const alt = SPRITE.keys().next().value, u = SPRITE.get(alt); spritePunkte -= u.c.width * u.c.height; SPRITE.delete(alt); }
    return q;
  }
  function teilMalen(was, f, x, y, w, z = 0) { const q = sprite(was, f, w), X = px(x), Y = py(y, z); if (q.rest > 0.004 || q.rest < -0.004) { g.save(); g.translate(X, Y); g.rotate(-q.rest); g.drawImage(q.c, -q.x, -q.y, q.w, q.h); g.restore(); } else g.drawImage(q.c, X - q.x, Y - q.y, q.w, q.h); }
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
  function zahl(text, x, y, farbe = "#fff", gr = 0.7) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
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
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y - weich(q.t * 1.6) * 0.9), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Leute
  // ---------------------------------------------------------------------------
  // o: jacke, hose, haut, haar, hut, rock, geh (0/1), arme (haengt, hoch, fuchtel, huefte, stock, winkt), t Zeit, gr Grösse, dreh ±1
  function mensch(x, y, o) {
    const X = px(x), Y = py(y) - (o.z || 0) * view.s, s = view.s * (o.gr || 0.66), t = o.t || 0, w = o.geh ? Math.sin(t * 11) * 0.16 : 0, d = o.dreh || 1, hopp = o.hopp ? Math.abs(Math.sin(t * 7)) * 0.14 : 0;
    g.fillStyle = schattig(0.9); g.beginPath(); g.ellipse(X + s * 0.14, Y - s * 0.02, s * 0.3, s * 0.11, 0, 0, TAU); g.fill(); g.save(); g.translate(X, Y - hopp * s); g.scale(d, 1); g.lineCap = "round"; g.lineJoin = "round";
    g.strokeStyle = fb(o.hose || "#3c4658"); g.lineWidth = s * 0.11; g.beginPath(); g.moveTo(-0.05 * s, -0.42 * s); g.lineTo((-0.07 - w) * s, -0.03 * s); g.moveTo(0.05 * s, -0.42 * s); g.lineTo((0.07 + w) * s, -0.03 * s); g.stroke();
    const arm = (ax, ay, ex, ey, hx, hy) => { g.strokeStyle = fb(o.jacke, 0.86); g.lineWidth = s * 0.095; g.beginPath(); g.moveTo(ax * s, ay * s); g.lineTo(ex * s, ey * s); g.lineTo(hx * s, hy * s); g.stroke(); g.fillStyle = fb(o.haut || "#efc3a0"); g.beginPath(); g.arc(hx * s, hy * s, s * 0.055, 0, TAU); g.fill(); }, a = o.arme || "haengt", q = Math.sin(t * 13), r = Math.sin(t * 13 + 1.8);
    if (a === "haengt") arm(-0.13, -0.74, -0.2, -0.58, -0.18 - w * 0.6, -0.42); else if (a === "huefte") arm(-0.13, -0.74, -0.29, -0.62, -0.14, -0.5); else if (a === "hoch") arm(-0.13, -0.74, -0.28, -0.92, -0.26 + 0.05 * q, -1.14); else if (a === "fuchtel") arm(-0.13, -0.74, -0.3, -0.78 - 0.1 * q, -0.36 + 0.08 * r, -0.98 - 0.16 * q); else arm(-0.13, -0.74, -0.2, -0.58, -0.16, -0.44);
    g.fillStyle = fb(o.jacke); g.beginPath(); if (o.rock) { g.moveTo(-0.13 * s, -0.82 * s); g.lineTo(0.13 * s, -0.82 * s); g.lineTo(0.22 * s, -0.24 * s); g.lineTo(-0.22 * s, -0.24 * s); g.closePath(); } else g.roundRect(-0.155 * s, -0.84 * s, 0.31 * s, 0.46 * s, 0.09 * s); g.fill(); g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(-0.13 * s, -0.8 * s, 0.08 * s, 0.36 * s);
    g.fillStyle = fb(o.haut || "#efc3a0"); g.beginPath(); g.arc(0.01 * s, -0.96 * s, 0.135 * s, 0, TAU); g.fill(); g.fillStyle = fb(o.haar || "#5a3a26"); g.beginPath(); g.arc(-0.01 * s, -0.99 * s, 0.14 * s, Math.PI * 0.86, TAU * 0.99); g.fill(); if (o.dutt) { g.beginPath(); g.arc(-0.1 * s, -1.1 * s, 0.07 * s, 0, TAU); g.fill(); }
    if (o.hut) { g.fillStyle = fb(o.hut); g.beginPath(); g.ellipse(0.02 * s, -1.03 * s, 0.19 * s, 0.05 * s, 0, 0, TAU); g.arc(0, -1.05 * s, 0.12 * s, Math.PI, TAU); g.fill(); }
    g.fillStyle = fb("#2a2228"); g.beginPath(); g.arc(0.06 * s, -0.96 * s, 0.018 * s, 0, TAU); g.fill(); if (a === "fuchtel" || o.mund) { g.beginPath(); g.ellipse(0.06 * s, -0.885 * s, 0.035 * s, 0.03 * s + 0.012 * s * q, 0, 0, TAU); g.fill(); }
    if (a === "haengt") arm(0.13, -0.74, 0.2, -0.58, 0.18 + w * 0.6, -0.42); else if (a === "huefte") arm(0.13, -0.74, 0.29, -0.62, 0.14, -0.5); else if (a === "hoch") arm(0.13, -0.74, 0.28, -0.92, 0.26 - 0.05 * q, -1.14); else if (a === "winkt") arm(0.13, -0.74, 0.28, -0.88, 0.3 + 0.08 * q, -1.12); else if (a === "fuchtel") arm(0.13, -0.74, 0.3, -0.76 + 0.1 * r, 0.4 + 0.06 * q, -0.94 + 0.16 * r);
    else if (a === "stock") { const k = o.hieb || 0; arm(0.13, -0.74, 0.28, -0.78 - 0.1 * k, 0.34, -0.72 - 0.34 * k); g.strokeStyle = fb("#7a4b2e"); g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(0.34 * s, (-0.72 - 0.34 * k) * s); g.lineTo((0.78 - 0.3 * k) * s, (-0.42 - 0.95 * k) * s); g.stroke(); }
    if (o.schirm && st.nass) { g.strokeStyle = fb("#333842"); g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(0.18 * s, -0.5 * s); g.lineTo(0.1 * s, -1.3 * s); g.stroke(); g.fillStyle = fb(o.schirm); g.beginPath(); g.arc(0.08 * s, -1.18 * s, 0.4 * s, Math.PI, TAU); g.closePath(); g.fill(); g.fillStyle = "rgba(0,0,0,.14)"; g.beginPath(); g.arc(0.08 * s, -1.18 * s, 0.4 * s, Math.PI * 1.55, TAU); g.lineTo(0.08 * s, -1.18 * s); g.closePath(); g.fill(); }
    g.restore();
  }
  const LEUTE = [{ jacke: "#c8483e", hose: "#3c4658", haar: "#5a3a26", schirm: "#e0533f" }, { jacke: "#3f7fa6", hose: "#4a4038", haar: "#e0bd66", schirm: "#3aa0a8" }, { jacke: "#e8a23a", hose: "#39495f", haar: "#2c2622", haut: "#b98258", schirm: "#f2c230" }, { jacke: "#6a9a52", hose: "#5b4a3a", haar: "#8a8a8a", hut: "#4a4038", schirm: "#39424f" }, { jacke: "#8a5aa6", hose: "#33363d", haar: "#a8643c", rock: true, schirm: "#8a5aa6" }, { jacke: "#f0ede4", hose: "#3c7fc0", haar: "#3a2a22", schirm: "#c8483e" }];
  const GROSI = { jacke: "#7a5aa6", hose: "#4a4038", haar: "#e6e4ea", dutt: true, rock: true, arme: "stock" };

  // ---------------------------------------------------------------------------
  // Kreiselkunst: Mit jedem vollen Kreisel stellt die Gemeinde ein neues Werk auf
  // ---------------------------------------------------------------------------
  // Jedes Werk malt sich um seinen Fuss (0, 0), x nach rechts, y nach unten, in Einheiten.
  const sockel = (q, b = 0.62) => { q.fillStyle = fb("#9a958a"); q.beginPath(); q.ellipse(0, 0.02, b, b * 0.5, 0, 0, TAU); q.fill(); q.fillRect(-b, -0.16, b * 2, 0.18); q.fillStyle = fb("#cbc6ba"); q.beginPath(); q.ellipse(0, -0.16, b, b * 0.5, 0, 0, TAU); q.fill(); };
  const pfad = (q, P) => { q.beginPath(); P.forEach((p, i) => (p.length > 2 ? q.quadraticCurveTo(...p) : i ? q.lineTo(...p) : q.moveTo(...p))); };
  const KUNSTWERKE = [
    // Noch verhüllt
    (q) => { sockel(q); q.fillStyle = fb("#e9e3d4", 0.82); pfad(q, [[-0.5, -0.12], [-0.42, -0.9, -0.16, -1.42], [0.05, -1.62, 0.2, -1.36], [0.5, -0.8, 0.52, -0.1], [0.3, 0.06, 0, 0.02], [-0.3, 0.08, -0.5, -0.12]]); q.fill(); q.fillStyle = fb("#f8f4e9"); pfad(q, [[-0.42, -0.14], [-0.36, -0.9, -0.12, -1.38], [0, -1.5, 0.06, -1.4], [-0.1, -0.8, -0.06, 0], [-0.3, 0.04, -0.42, -0.14]]); q.fill(); q.strokeStyle = fb("#b9ad94"); q.lineWidth = 0.025; for (const x of [0.14, 0.28, 0.4]) { pfad(q, [[x * 0.55, -1.28], [x * 1.1, -0.8, x * 1.15, -0.06]]); q.stroke(); } q.strokeStyle = fb("#a8643c"); q.lineWidth = 0.05; pfad(q, [[-0.4, -0.62], [0, -0.46, 0.46, -0.66]]); q.stroke(); q.beginPath(); q.ellipse(0.1, -0.62, 0.1, 0.06, -0.5, 0, TAU); q.stroke(); },
    // Kuh aus rostigem Stahl
    (q) => { sockel(q, 0.7); const kuhForm = () => { pfad(q, [[-0.82, -1.28], [-0.86, -0.9, -0.74, -0.6], [-0.72, -0.16], [-0.56, -0.16], [-0.52, -0.62], [0, -0.52, 0.3, -0.64], [0.34, -0.16], [0.5, -0.16], [0.52, -0.72], [0.62, -0.84, 0.66, -1.02], [0.86, -0.92, 1.02, -1.0], [1.12, -1.1, 1.0, -1.22], [0.9, -1.42, 0.82, -1.46], [0.9, -1.6], [0.78, -1.52], [0.66, -1.5], [0.56, -1.62], [0.58, -1.46], [0.3, -1.42, -0.2, -1.4], [-0.6, -1.44, -0.82, -1.28]]); q.closePath(); }; q.save(); q.translate(0.06, -0.05); q.fillStyle = fb("#6a3018"); kuhForm(); q.fill(); q.restore(); q.fillStyle = fb("#b4562a"); kuhForm(); q.fill(); q.fillStyle = fb("#d27a42", 1, 0.75); for (let i = 0; i < 22; i += 1) { q.beginPath(); q.arc(-0.7 + 1.5 * streu(i, 31), -1.3 + 0.6 * streu(i, 32), 0.03 + 0.06 * streu(i, 33), 0, TAU); q.fill(); } q.fillStyle = fb("#7a3a1e", 1, 0.6); for (let i = 0; i < 12; i += 1) { q.beginPath(); q.arc(-0.7 + 1.4 * streu(i, 34), -1.3 + 0.55 * streu(i, 35), 0.03 + 0.03 * streu(i, 36), 0, TAU); q.fill(); } q.globalCompositeOperation = "destination-out"; q.beginPath(); q.arc(0.86, -1.24, 0.045, 0, TAU); q.ellipse(-0.25, -1.05, 0.16, 0.1, 0.3, 0, TAU); q.ellipse(0.2, -1.12, 0.09, 0.07, 0, 0, TAU); q.fill(); q.globalCompositeOperation = "source-over"; q.strokeStyle = fb("#8f4422"); q.lineWidth = 0.05; pfad(q, [[-0.82, -1.24], [-1, -0.98, -0.94, -0.62]]); q.stroke(); },
    // Die grosse Giesskanne
    (q) => { q.fillStyle = fb("#2f8f8c", 0.72); q.fillRect(-0.55, -1.05, 1.0, 1.0); q.beginPath(); q.ellipse(-0.05, -0.05, 0.5, 0.2, 0, 0, TAU); q.fill(); const v = q.createLinearGradient(-0.55, 0, 0.45, 0); v.addColorStop(0, fb("#5cc7c0")); v.addColorStop(0.35, fb("#46b0aa")); v.addColorStop(1, fb("#256f70")); q.fillStyle = v; q.beginPath(); q.moveTo(-0.55, -1.05); q.lineTo(-0.55, -0.05); q.ellipse(-0.05, -0.05, 0.5, 0.2, 0, Math.PI, 0, true); q.lineTo(0.45, -1.05); q.closePath(); q.fill(); q.fillStyle = fb("#1f5a5c"); q.beginPath(); q.ellipse(-0.05, -1.05, 0.5, 0.2, 0, 0, TAU); q.fill(); q.strokeStyle = fb("#5cc7c0"); q.lineWidth = 0.05; q.stroke(); q.strokeStyle = fb("#256f70"); q.lineWidth = 0.1; pfad(q, [[-0.52, -0.95], [-1.05, -0.9, -0.5, -0.25]]); q.stroke(); q.strokeStyle = fb("#3a9c97"); q.lineWidth = 0.1; pfad(q, [[-0.4, -1.1], [-0.05, -1.75, 0.32, -1.1]]); q.stroke(); q.strokeStyle = fb("#358f8b"); q.lineWidth = 0.17; pfad(q, [[0.4, -0.35], [0.72, -0.5, 0.98, -1.2]]); q.stroke(); q.save(); q.translate(1.02, -1.3); q.rotate(0.95); q.fillStyle = fb("#c9a23c"); q.beginPath(); q.ellipse(0, 0, 0.1, 0.21, 0, 0, TAU); q.fill(); q.restore(); q.fillStyle = fb("#f4ead0"); for (const [x, y] of [[-0.3, -0.55], [-0.05, -0.42], [0.2, -0.6]]) { for (let i = 0; i < 5; i += 1) { q.beginPath(); q.arc(x + 0.075 * Math.cos(i * 1.257), y + 0.075 * Math.sin(i * 1.257), 0.055, 0, TAU); q.fill(); } } q.fillStyle = fb("#e8a23a"); for (const [x, y] of [[-0.3, -0.55], [-0.05, -0.42], [0.2, -0.6]]) { q.beginPath(); q.arc(x, y, 0.045, 0, TAU); q.fill(); } },
    // Der Gartenzwerg
    (q) => { sockel(q, 0.56); q.fillStyle = fb("#4a3222"); q.beginPath(); q.ellipse(-0.2, -0.2, 0.2, 0.1, 0, 0, TAU); q.ellipse(0.22, -0.2, 0.2, 0.1, 0, 0, TAU); q.fill(); q.fillStyle = fb("#3b6aa6"); q.beginPath(); q.roundRect(-0.36, -0.95, 0.72, 0.75, 0.24); q.fill(); q.fillStyle = fb("#2d5488"); q.beginPath(); q.roundRect(0.1, -0.95, 0.26, 0.75, 0.2); q.fill(); q.fillStyle = fb("#4a3222"); q.fillRect(-0.36, -0.55, 0.72, 0.09); q.fillStyle = fb("#e6c23a"); q.fillRect(-0.07, -0.57, 0.14, 0.13); q.strokeStyle = fb("#4478b6"); q.lineWidth = 0.17; q.lineCap = "round"; pfad(q, [[0.3, -0.8], [0.56, -0.74, 0.56, -1.0]]); q.stroke(); pfad(q, [[-0.3, -0.8], [-0.56, -0.68, -0.42, -0.52]]); q.stroke(); q.fillStyle = fb("#efb994"); q.beginPath(); q.arc(0.56, -1.1, 0.095, 0, TAU); q.arc(-0.38, -0.5, 0.09, 0, TAU); q.fill(); q.fillRect(0.53, -1.28, 0.06, 0.14); q.fillStyle = fb("#f2c3a0"); q.beginPath(); q.arc(0, -1.14, 0.27, 0, TAU); q.fill(); q.fillStyle = fb("#f8f6f0"); pfad(q, [[-0.29, -1.14], [-0.36, -0.82, 0, -0.64], [0.36, -0.82, 0.29, -1.14], [0.14, -0.98, 0, -1.02], [-0.14, -0.98, -0.29, -1.14]]); q.fill(); q.fillStyle = fb("#e89a86"); q.beginPath(); q.arc(0.02, -1.08, 0.075, 0, TAU); q.fill(); q.fillStyle = fb("#2a2228"); q.beginPath(); q.arc(-0.1, -1.2, 0.032, 0, TAU); q.arc(0.12, -1.2, 0.032, 0, TAU); q.fill(); q.fillStyle = fb("#d23a34"); pfad(q, [[-0.32, -1.22], [-0.2, -1.7, 0.12, -1.98], [0.22, -1.6, 0.32, -1.22], [0, -1.36, -0.32, -1.22]]); q.fill(); q.fillStyle = fb("#a82a2c"); pfad(q, [[0.05, -1.3], [0.14, -1.7, 0.12, -1.98], [0.22, -1.6, 0.32, -1.22], [0.18, -1.3, 0.05, -1.3]]); q.fill(); },
    // Der Zirkel (für den perfekten Kreis)
    (q) => { q.strokeStyle = fb("#c8402f"); q.lineWidth = 0.05; q.beginPath(); q.ellipse(-0.3, -0.05, 0.84, 0.44, 0, -0.1, TAU * 0.86); q.stroke(); const bein = (x0, y0, x1, y1, f) => { q.strokeStyle = fb("#5d6672"); q.lineWidth = 0.17; q.lineCap = "round"; pfad(q, [[x0 + 0.03, y0], [x1 + 0.03, y1]]); q.stroke(); q.strokeStyle = fb(f); q.lineWidth = 0.1; pfad(q, [[x0, y0], [x1, y1]]); q.stroke(); }; bein(0.02, -1.75, -0.3, -0.35, "#c3cbd4"); q.strokeStyle = fb("#8f99a5"); q.lineWidth = 0.04; pfad(q, [[-0.3, -0.35], [-0.32, -0.04]]); q.stroke(); bein(0.1, -1.75, 0.5, -0.5, "#dfe5ea"); q.strokeStyle = fb("#e8a23a"); q.lineWidth = 0.13; pfad(q, [[0.5, -0.5], [0.56, -0.3]]); q.stroke(); q.fillStyle = fb("#33363d"); pfad(q, [[0.5, -0.32], [0.62, -0.28], [0.57, -0.06]]); q.fill(); q.fillStyle = fb("#8f99a5"); q.beginPath(); q.arc(0.06, -1.78, 0.19, 0, TAU); q.fill(); q.fillStyle = fb("#e9eef2"); q.beginPath(); q.arc(0.03, -1.81, 0.12, 0, TAU); q.fill(); q.fillStyle = fb("#5d6672"); q.fillRect(0.01, -2.16, 0.1, 0.24); q.strokeStyle = fb("#8f99a5"); q.lineWidth = 0.05; pfad(q, [[-0.1, -1.15], [0.12, -1.24, 0.3, -1.15]]); q.stroke(); },
    // Ohne Titel (Stahl, rot lackiert)
    (q) => { sockel(q, 0.66); q.lineCap = "butt"; q.lineJoin = "round"; const zug = (d, f, w) => { q.strokeStyle = fb(f); q.lineWidth = w; q.beginPath(); q.moveTo(-0.5 + d, -0.16 + d * 0.5); q.bezierCurveTo(-0.9 + d, -1.6, 0.3 + d, -2.2, 0.35 + d, -1.25); q.bezierCurveTo(0.38 + d, -0.55, -0.5 + d, -0.75, -0.2 + d, -1.3); q.bezierCurveTo(0.05 + d, -1.75, 0.95 + d, -1.5, 0.52 + d, -0.16 + d * 0.5); q.stroke(); }; zug(0.07, "#7a1f22", 0.24); zug(0, "#d8362f", 0.2); zug(-0.04, "#f0685a", 0.05); },
    // Das Caquelon
    (q) => { q.fillStyle = fb("#3a3f48"); q.fillRect(-0.5, -0.14, 1, 0.14); q.beginPath(); q.ellipse(0, 0, 0.5, 0.2, 0, 0, TAU); q.fill(); q.fillStyle = "#f4a63a"; pfad(q, [[-0.14, -0.14], [-0.16, -0.34, 0, -0.44], [0.16, -0.34, 0.14, -0.14]]); q.fill(); q.fillStyle = "#ffe08a"; pfad(q, [[-0.06, -0.14], [-0.07, -0.26, 0, -0.34], [0.07, -0.26, 0.06, -0.14]]); q.fill(); const v = q.createLinearGradient(-0.72, 0, 0.72, 0); v.addColorStop(0, fb("#e06a4a")); v.addColorStop(0.4, fb("#c8483a")); v.addColorStop(1, fb("#7c2822")); q.strokeStyle = fb("#a83a30"); q.lineWidth = 0.16; q.lineCap = "round"; pfad(q, [[0.66, -0.9], [1.08, -0.98]]); q.stroke(); q.fillStyle = v; pfad(q, [[-0.72, -1.06], [-0.76, -0.44, -0.4, -0.42], [0.4, -0.42], [0.76, -0.44, 0.72, -1.06]]); q.fill(); q.fillStyle = fb("#8f2f28"); q.beginPath(); q.ellipse(0, -1.06, 0.72, 0.28, 0, 0, TAU); q.fill(); q.fillStyle = fb("#f6cf5a"); q.beginPath(); q.ellipse(0, -1.05, 0.62, 0.22, 0, 0, TAU); q.fill(); q.beginPath(); q.roundRect(-0.52, -1.02, 0.14, 0.42, 0.07); q.roundRect(-0.3, -0.92, 0.11, 0.26, 0.05); q.fill(); q.fillStyle = fb("#fbe49a"); q.beginPath(); q.ellipse(-0.18, -1.1, 0.16, 0.05, 0, 0, TAU); q.ellipse(0.2, -1.0, 0.1, 0.035, 0, 0, TAU); q.fill(); q.strokeStyle = fb("#c9ced6"); q.lineWidth = 0.045; pfad(q, [[0.16, -1.08], [0.52, -1.95]]); q.stroke(); q.strokeStyle = fb("#5a3a26"); q.lineWidth = 0.09; pfad(q, [[0.45, -1.78], [0.58, -2.1]]); q.stroke(); q.fillStyle = fb("#e0ad62"); q.beginPath(); q.roundRect(0.05, -1.24, 0.22, 0.2, 0.05); q.fill(); },
    // Die Badeente
    (q) => { q.fillStyle = fb("#57aacb"); q.beginPath(); q.ellipse(0, -0.02, 0.98, 0.42, 0, 0, TAU); q.fill(); q.fillStyle = fb("#8fd0e4"); q.beginPath(); q.ellipse(-0.1, -0.06, 0.78, 0.28, 0, 0, TAU); q.fill(); const v = q.createRadialGradient(-0.25, -0.75, 0.05, 0, -0.5, 0.9); v.addColorStop(0, fb("#fff0a0")); v.addColorStop(0.45, fb("#ffd23a")); v.addColorStop(1, fb("#d89a1c")); q.fillStyle = v; pfad(q, [[-0.72, -0.72], [-0.98, -0.92, -0.9, -0.5], [-0.7, 0.02, 0, 0.02], [0.78, 0.02, 0.74, -0.5], [0.66, -0.86, 0.1, -0.78], [-0.3, -0.52, -0.72, -0.72]]); q.fill(); q.beginPath(); q.arc(0.34, -1.08, 0.4, 0, TAU); q.fill(); q.fillStyle = fb("#e8ac28"); pfad(q, [[-0.42, -0.56], [0, -0.66, 0.24, -0.44], [0, -0.14, -0.3, -0.28], [-0.46, -0.4, -0.42, -0.56]]); q.fill(); q.fillStyle = fb("#ee7a2c"); pfad(q, [[0.66, -1.16], [0.96, -1.18, 0.98, -1.06], [0.9, -0.92, 0.66, -0.96]]); q.fill(); q.fillStyle = fb("#c85a1c"); pfad(q, [[0.68, -1.05], [0.9, -1.04, 0.97, -1.05], [0.88, -0.93, 0.66, -0.96]]); q.fill(); q.fillStyle = fb("#22242a"); q.beginPath(); q.arc(0.46, -1.2, 0.065, 0, TAU); q.fill(); q.fillStyle = fb("#ffffff"); q.beginPath(); q.arc(0.48, -1.22, 0.022, 0, TAU); q.fill(); },
    // Die Glocke
    (q) => { sockel(q, 0.68); q.strokeStyle = fb("#5a3a26"); q.lineWidth = 0.26; pfad(q, [[-0.34, -1.3], [0, -2.05, 0.34, -1.3]]); q.stroke(); q.strokeStyle = fb("#c8402f"); q.lineWidth = 0.13; pfad(q, [[-0.34, -1.3], [0, -2.05, 0.34, -1.3]]); q.stroke(); q.setLineDash([0.06, 0.06]); q.strokeStyle = fb("#f6e6b8"); q.lineWidth = 0.045; pfad(q, [[-0.34, -1.3], [0, -2.05, 0.34, -1.3]]); q.stroke(); q.setLineDash([]); const v = q.createLinearGradient(-0.62, 0, 0.62, 0); v.addColorStop(0, fb("#f0cf7a")); v.addColorStop(0.3, fb("#d8a53a")); v.addColorStop(1, fb("#8a5f1c")); q.fillStyle = v; pfad(q, [[-0.32, -1.34], [-0.34, -0.7, -0.62, -0.28], [0, -0.1, 0.62, -0.28], [0.34, -0.7, 0.32, -1.34], [0, -1.46, -0.32, -1.34]]); q.fill(); q.strokeStyle = fb("#a8761f"); q.lineWidth = 0.04; pfad(q, [[-0.54, -0.42], [0, -0.26, 0.54, -0.42]]); q.stroke(); q.fillStyle = fb("#fff2c0", 1, 0.45); pfad(q, [[-0.2, -1.28], [-0.22, -0.8, -0.38, -0.44], [-0.28, -0.42], [-0.12, -0.8, -0.1, -1.3]]); q.fill(); },
  ];
  const KUNST = new Map(), KB = 2.5, KH = 2.5;
  const kunstBild = (nr) => { const id = `${nr}|${stNr}`; let c = KUNST.get(id); if (!c) { const p = view.s * view.dpr * 1.0; c = leinwand(KB * p, KH * p); const q = c.getContext("2d"); q.setTransform(p, 0, 0, p, c.width / 2, c.height - 0.28 * p); q.lineCap = "round"; q.lineJoin = "round"; KUNSTWERKE[nr](q); KUNST.set(id, c); } return c; };
  const kunstNr = (voll) => (voll === 0 ? 0 : 1 + (voll - 1) % (KUNSTWERKE.length - 1));
  function kunstMalen(nr, hoch, a = 1) { const c = kunstBild(nr), s = view.s, X = px(0), Y = py(-0.42); g.globalAlpha = a; g.fillStyle = schattig(1.1 / (1 + hoch * 0.6)); g.beginPath(); g.ellipse(X + s * (0.45 + hoch * 0.25), Y - s * 0.12, s * 0.95, s * 0.3, -0.1, 0, TAU); g.fill(); g.drawImage(c, X - KB * s / 2, Y - (KH - 0.28) * s - hoch * s, KB * s, KH * s); g.globalAlpha = 1; if (hoch > 0.02) { g.strokeStyle = fb("#4a4f58"); g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.moveTo(X, Y - (KH - 0.7) * s - hoch * s); g.lineTo(X, -20); g.stroke(); } }
  // Ein Licht, weich
  let scheinBild = null, kegelBild = null;
  function lichter() { scheinBild = leinwand(64, 64); { const q = scheinBild.getContext("2d"), v = q.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, "rgba(255,250,235,1)"); v.addColorStop(0.25, "rgba(255,206,128,.55)"); v.addColorStop(0.6, "rgba(255,160,80,.16)"); v.addColorStop(1, "rgba(255,150,80,0)"); q.fillStyle = v; q.fillRect(0, 0, 64, 64); } kegelBild = leinwand(128, 96); { const q = kegelBild.getContext("2d"); for (let i = 0; i < 6; i += 1) { const v = q.createLinearGradient(0, 0, 128, 0); v.addColorStop(0, "rgba(255,240,200,.17)"); v.addColorStop(1, "rgba(255,230,170,0)"); q.fillStyle = v; q.beginPath(); q.moveTo(0, 48 - 8 - i); q.lineTo(128, 48 - 20 - i * 5); q.lineTo(128, 48 + 20 + i * 5); q.lineTo(0, 48 + 8 + i); q.closePath(); q.fill(); } } }
  const FLECK = {};
  function schein(X, Y, r, farbe, a) { let b = scheinBild; if (farbe) { b = FLECK[farbe]; if (!b) { b = FLECK[farbe] = leinwand(48, 48); const q = b.getContext("2d"), v = q.createRadialGradient(24, 24, 0, 24, 24, 24); v.addColorStop(0, "rgba(255,255,255,.95)"); v.addColorStop(0.22, farbe); v.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = v; q.fillRect(0, 0, 48, 48); } } g.globalAlpha = a; g.globalCompositeOperation = "lighter"; g.drawImage(b, X - r, Y - r, 2 * r, 2 * r); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
  // Die Laternen rund um die Insel: So viele brennen, wie Fahrzeuge kreisen. Brennen alle, ist der Kreisel voll.
  function laternenRund(S, vorne) {
    const n = S.soll, s = view.s, feier = bild.voll;
    for (let i = 0; i < n; i += 1) {
      const w = -Math.PI / 2 + (i + 0.5) * TAU / n, x = Math.cos(w) * 1.74, y = Math.sin(w) * 1.74; if ((y < -0.42) !== vorne) continue; const hell = bild.lampe[i] || 0, X = px(x), Y = py(y), h = s * 0.42;
      g.strokeStyle = fb("#39404c"); g.lineWidth = Math.max(1.2, s * 0.06); g.lineCap = "round"; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - h); g.stroke(); g.fillStyle = hell > 0.5 ? "#fff0b8" : fb("#8d97a5"); g.beginPath(); g.arc(X, Y - h - s * 0.06, s * 0.115, 0, TAU); g.fill(); g.lineWidth = Math.max(1, s * 0.035); g.strokeStyle = fb("#39404c"); g.stroke();
      if (hell > 0.02) schein(X, Y - h - s * 0.06, s * (0.34 + 0.16 * hell + 0.3 * feier * (0.5 + 0.5 * Math.sin(state.zeit * 16 + i * 2))), "", Math.min(1, hell * (st.lampen > 0.5 ? 1 : 0.7)));
    }
  }

  // ---------------------------------------------------------------------------
  // Was nur im Bild lebt: Leute am Streifen, Bauarbeiter, Kunst, Trümmer
  // ---------------------------------------------------------------------------
  const bild = { voll: 0, jubel: 0, kunst: 0, kunstT: -1, lampe: [], anzahl: -1, am: [[], [], [], []], auf: [1, 0, 0, 0], grosi: [0, 0, 0, 0], unfall: null, truemmer: [], spuren: [], hinweis: 0, blitz: [] };
  function bildNeu(S) {
    Object.assign(bild, { voll: 0, jubel: 0, kunst: S ? S.voll : 0, kunstT: -1, anzahl: -1, unfall: null, truemmer: [], spuren: [], hinweis: 0, patient: null }); bild.grosi = [0, 0, 0, 0]; bild.auf = [0, 1, 2, 3].map((e) => (S && S.offen[e] ? 1 : 0)); bild.lampe = []; for (let i = 0; i < 12; i += 1) bild.lampe.push(S && i < S.drin ? 1 : 0);
    bild.am = [0, 1, 2, 3].map((e) => [0, 1].map((i) => ({ q: (e + i) % 2 ? 1.2 : -0.2, nach: (e + i) % 2 ? 1.2 : -0.2, l: 0.25 + 0.5 * i, wer: LEUTE[(e * 2 + i * 3) % LEUTE.length], warte: 1 + 3 * Math.random(), t: Math.random() * 9 })));
  }
  // Ist der Streifen jetzt frei?
  function streifenFrei(S, e) { for (const v of S.f) { if (v.e === e && v.ph === 0 && v.s > -K.ZEBRA - 6.5 && v.s - v.l < -K.ZEBRA + 0.2) return false; if (v.ph === 3 && (v.e + v.m) % 4 === e) { const u = v.s - kern.EIN - v.weg; if (u > 0.5 && u - v.l < 8) return false; } if (v.ph === 2 && (v.e + v.m) % 4 === e && kern.EIN + v.weg - v.s < 2) return false; } return true; }
  function bildTakt(S, dt) {
    bild.voll = Math.max(0, bild.voll - dt / 1.8); bild.jubel = Math.max(0, bild.jubel - dt); bild.hinweis = Math.max(0, bild.hinweis - dt); if (bild.kunstT >= 0) { bild.kunstT += dt; if (bild.kunstT > 1.5) bild.kunstT = -1; }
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
    spriteRest = 3; const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); stimme(grund.blende > 0.5 ? grund.baldArt : grund.jetztArt);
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
    for (const p of bild.am[e]) { const o = zebraOrt(e, p.q, p.l); L.push({ y: o[1], m: () => mensch(o[0], o[1], { ...p.wer, t: p.t, geh: p.geht, dreh: (p.geht ? p.dreh : 0.5 - p.q) * (zebraOrt(e, 1, 0)[0] > zebraOrt(e, 0, 0)[0] ? 1 : -1) > 0 ? 1 : -1, arme: zorn ? "fuchtel" : bild.jubel > 0 ? "hoch" : "haengt", hopp: bild.jubel > 0 }) }); }
    if (zorn) { const k = weich(bild.grosi[e]), o = zebraOrt(e, lerp(1.3, 0.94, k), 0.5), ziel = zebraOrt(e, 0.5, 0.5), hieb = Math.max(0, Math.sin(state.zeit * 9)); L.push({ y: o[1] - 0.02, m: () => mensch(o[0], o[1], { ...GROSI, t: state.zeit, geh: k < 0.95, dreh: ziel[0] >= o[0] ? 1 : -1, hieb: k > 0.9 ? hieb : 0, mund: true }) }); }
  }
  // Abschrankung und Bauarbeiter vor einer Einfahrt, die noch zu ist
  function baustelle(S, e, L) {
    const k = bild.auf[e]; if (k >= 1) return; const weg = weich(clamp((k - 0.5) * 2, 0, 1)), v = { e, m: 0, weg: 9, ph: 0 }, a = fahrOrt(v, -0.5), b = fahrOrt(v, -0.9), w = Math.atan2(a[1] - b[1], a[0] - b[0]), nx = -Math.sin(w), ny = Math.cos(w), mx = a[0] - nx * weg * 1.7, my = a[1] - ny * weg * 1.7, da = k > 0.02;
    L.push({ y: my, m: () => { g.globalAlpha = 1 - weich((weg - 0.7) * 3.3); const P = (q, z) => [px(mx + nx * q), py(my + ny * q, z)], d = 0.56, hub = weg > 0 ? 0.12 : 0; for (const q of [-d * 0.8, d * 0.8]) { const [X, Y] = P(q, 0); g.strokeStyle = fb("#5b6068"); g.lineWidth = Math.max(1.5, view.s * 0.06); g.beginPath(); g.moveTo(X - view.s * 0.1, Y - hub * view.s); g.lineTo(...P(q, 0.5 + hub)); g.lineTo(X + view.s * 0.1, Y - hub * view.s); g.stroke(); } for (let i = 0; i < 6; i += 1) { const q0 = lerp(-d, d, i / 6), q1 = lerp(-d, d, (i + 1) / 6); g.fillStyle = fb(i % 2 ? "#f6f3ec" : "#d8362f"); g.beginPath(); for (const [q, z] of [[q0, 0.34], [q1, 0.34], [q1, 0.58], [q0, 0.58]]) g.lineTo(...P(q, z + hub)); g.closePath(); g.fill(); } if (st.lampen > 0.3 || (state.zeit * 1.4) % 1 < 0.5) for (const q of [-d, d]) schein(...P(q, 0.66 + hub), view.s * 0.2, "rgba(255,150,30,.9)", 0.9); g.globalAlpha = 1; } });
    // Kegel dahinter; einer schaufelt, einer schaut zu. Kurz vor dem Öffnen packen beide an.
    if (weg < 0.6) for (const s of [-1.5, -2.5, -3.5]) { const q = fahrOrt(v, s); L.push({ y: q[1], m: () => { const X = px(q[0]), Y = py(q[1]), u = view.s; g.globalAlpha = 1 - weg * 1.6; g.fillStyle = fb("#e0632a"); g.fillRect(X - u * 0.13, Y - u * 0.05, u * 0.26, u * 0.06); g.beginPath(); g.moveTo(X - u * 0.1, Y - u * 0.04); g.lineTo(X, Y - u * 0.42); g.lineTo(X + u * 0.1, Y - u * 0.04); g.fill(); g.fillStyle = fb("#f6f3ec"); g.beginPath(); g.moveTo(X - u * 0.065, Y - u * 0.17); g.lineTo(X - u * 0.035, Y - u * 0.28); g.lineTo(X + u * 0.035, Y - u * 0.28); g.lineTo(X + u * 0.065, Y - u * 0.17); g.fill(); g.globalAlpha = 1; } }); }
    for (const q of [-1, 1]) { const r = da ? 0.62 : 0.3, o = da ? [mx + nx * q * r, my + ny * q * r] : ((p) => [p[0] + nx * q * r, p[1] + ny * q * r])(fahrOrt(v, q > 0 ? -2 : -3)); L.push({ y: o[1] - 0.05, m: () => { g.globalAlpha = 1 - weich((weg - 0.7) * 3.3); mensch(o[0], o[1], { jacke: "#f08a2a", hose: "#39495f", haar: "#4a3222", hut: "#f2c230", t: state.zeit + q, geh: weg > 0 && weg < 1, arme: da ? "haengt" : q > 0 ? "stock" : "huefte", hieb: da ? 0 : Math.max(0, Math.sin(state.zeit * 4)), dreh: q }); g.globalAlpha = 1; } }); }
  }
  const tasten = window.matchMedia?.("(hover: hover) and (pointer: fine)"), BUCHSTABE = ["S", "W", "Q", "A"];
  function schildchen(S, e, L) { if (!tasten?.matches || state.phase === "bereit" || !S.offen[e] || S.offen.filter(Boolean).length < 2) return; const v = { e, m: 0, weg: 9, ph: 0 }, a = fahrOrt(v, -0.9), b = fahrOrt(v, -1.1), w = Math.atan2(a[1] - b[1], a[0] - b[0]), x = a[0] + Math.sin(w) * 1.02, y = a[1] - Math.cos(w) * 1.02; L.push({ y, m: () => { const X = px(x), Y = py(y), u = view.s; g.strokeStyle = fb("#8d97a5"); g.lineWidth = Math.max(1.5, u * 0.05); g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - u * 0.5); g.stroke(); g.fillStyle = fb("#2f6fb8"); g.beginPath(); g.arc(X, Y - u * 0.68, u * 0.24, 0, TAU); g.fill(); g.strokeStyle = fb("#ffffff"); g.lineWidth = Math.max(1, u * 0.035); g.stroke(); g.fillStyle = fb("#ffffff"); g.font = `800 ${Math.round(u * 0.3)}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(BUCHSTABE[e], X, Y - u * 0.67); } }); }
  const RENTNER = [{ jacke: "#6a7a52", hose: "#4a4038", haar: "#e6e4ea", hut: "#5b4a3a" }, { jacke: "#8a4a4a", hose: "#39424f", haar: "#e6e4ea", dutt: true }, { jacke: "#3f5f86", hose: "#4a4038", haar: "#cfcfd6", hut: "#39424f" }];
  function maleWelt(S, f) {
    const u = view.s, zeit = state.zeit, L = [];
    // Bremsspuren
    if (bild.spuren.length) { g.lineCap = "round"; g.lineWidth = u * 0.08; for (const p of bild.spuren) { g.strokeStyle = `rgba(20,22,28,${(0.4 * (1 - p.t / 6)).toFixed(3)})`; g.beginPath(); g.moveTo(px(p.a[0]), py(p.a[1])); g.lineTo(px(p.b[0]), py(p.b[1])); g.stroke(); } }
    laternenRund(S, false);
    // Das alte Werk fährt am Kran hinauf, das neue kommt herunter und setzt auf.
    if (bild.kunstT >= 0) { const t = bild.kunstT; if (t < 0.55) kunstMalen(kunstNr(Math.max(0, bild.kunst - 1)), 26 * (t / 0.55) * (t / 0.55)); else { const k = clamp((t - 0.55) / 0.55, 0, 1); kunstMalen(kunstNr(bild.kunst), 15 * (1 - k) * (1 - k * k)); } } else kunstMalen(kunstNr(bild.kunst), 0);
    if (bild.kunstT < 0 && kunstNr(bild.kunst) === 2) { g.strokeStyle = fb("#cdeaf4", 1, 0.85); g.lineWidth = Math.max(1, u * 0.03); const X = px(0), Y = py(-0.42); for (let i = 0; i < 4; i += 1) { const q = (zeit * 1.4 + i * 0.25) % 1; g.beginPath(); g.moveTo(X + u * (1.08 + 0.05 * i), Y - u * 1.3); g.quadraticCurveTo(X + u * (1.3 + 0.07 * i), Y - u * 1.25, X + u * (1.34 + 0.08 * i), Y - u * 0.25); g.setLineDash([u * 0.12, u * 0.08]); g.lineDashOffset = -q * u * 0.8; g.stroke(); } g.setLineDash([]); }
    laternenRund(S, true);
    // Fahrzeuge
    const T = []; for (const v of S.f) { const s = lerp(v.ps, v.s, f); for (const t of teileVon(S, v, s)) { const X = px(t.x), Y = py(t.y); if (X < -u * 2 || X > view.cssW + u * 2 || Y < -u * 2 || Y > view.cssH + u * 2) continue; T.push(t); } }
    if (st.lampen > 0.4) for (const t of T) if (t.i === 0 && t.v.art !== "kuehe" && (t.v.ph || t.v.v > 0.6 || t.v.s > -0.5)) kegelMalen(t);
    if (st.schatten > 0.05) { g.fillStyle = schattig(1.15); g.beginPath(); for (const t of T) { const B = kern.ARTEN[t.v.art].b / 2 * 0.96, h = t.l / 2 * 0.97, c = Math.cos(t.w), s = Math.sin(t.w), H = MODELLHOEHE[t.was] || 0.42, x = t.x + H * SX * 0.5, y = t.y + H * SY * 0.5; const E = [[h, B], [-h, B], [-h, -B], [h, -B]]; E.forEach(([a, b], i) => { const X = px(x + a * c - b * s), Y = py(y + a * s + b * c); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); } g.fill(); }
    for (const t of T) L.push({ y: t.y, m: () => fahrzeugTeil(S, t, zeit) });
    for (let e = 0; e < 4; e += 1) { zebraLeute(S, e, L); baustelle(S, e, L); schildchen(S, e, L); }
    // Auf dem Bänkli sitzen drei und schauen zu.
    { const [bx, by] = view.quer ? [4.75, -0.95] : [-0.1, -4.5]; RENTNER.forEach((p, i) => L.push({ y: by - 0.01, m: () => mensch(bx + (i - 1) * 0.36, by, { ...p, z: 0.1, gr: 0.6, t: zeit + i * 1.3, arme: S.aus && bild.unfall ? (i === 1 ? "hoch" : "huefte") : bild.jubel > 0 ? "hoch" : i === 2 && Math.sin(zeit * 0.7) > 0.6 ? "winkt" : "haengt", hopp: bild.jubel > 0, dreh: i === 2 ? -1 : 1 }) })); }
    for (const t of bild.truemmer) L.push({ y: t.y, m: () => truemmerMalen(t) });
    if (bild.patient) { const p = bild.patient, k = Math.min(3.4, 0.3 + p.t * 0.75), x = p.x + p.dx * k, y = p.y + p.dy * k; L.push({ y, m: () => { g.globalAlpha = clamp(p.t * 5, 0, 1) * clamp((4.5 - p.t) * 2, 0, 1); mensch(x, y, { jacke: "#dfe9f2", hose: "#dfe9f2", haar: "#f6f3ec", hut: "#f6f3ec", rock: true, t: p.t * 0.8, geh: true, arme: p.t < 1.4 ? "fuchtel" : "haengt", dreh: p.dx >= 0 ? 1 : -1 }); g.globalAlpha = 1; } }); }
    if (bild.unfall) unfallLeute(S, L);
    L.sort((a, b) => b.y - a.y); for (const q of L) q.m();
    wetterMalen(zeit);
  }
  const MODELLHOEHE = { auto: 0.44, toeffli: 0.5, traktor0: 0.62, traktor1: 0.66, laster0: 0.76, laster1: 0.76, post: 0.69, rettung: 0.56, velos: 0.45, kuehe: 0.4 };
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
    if (S.grund === "schlange") { const v = U.wagen; if (v && t > 0.5) { const T = teileVon(S, v, v.s)[0], k = weich((t - 0.5) * 3); L.push({ y: T.y - 0.4, m: () => { g.globalAlpha = k; mensch(T.x + (view.quer ? 0.1 : -0.62), T.y - (view.quer ? 0.5 : 0.1), { jacke: "#3f7fa6", hose: "#39424f", haar: "#5a3a26", t: t + 1, arme: "fuchtel" }); g.globalAlpha = 1; } }); } return; }
    if (t < 0.55) return; const ta = teileVon(S, U.a, U.a.s)[0], tb = teileVon(S, U.b, U.b.s)[0], fuer = (v, wer, j) => { const links = j ? tb.x < ta.x : ta.x <= tb.x; const T = teileVon(S, v, v.s)[0], r = Math.hypot(T.x, T.y) || 1, aus = v.ph === 1 ? 0.62 : -0.62, x = T.x + T.x / r * aus * (j ? 1 : 1), y = T.y + T.y / r * aus, k = weich((t - 0.55 - j * 0.2) * 4); if (k <= 0) return; L.push({ y: y - 0.05, m: () => { g.globalAlpha = k; mensch(x, y, { ...wer, t: t + j * 0.7, arme: "fuchtel", dreh: (U.x - x) >= 0 ? 1 : -1, hopp: j === 1 && t > 1 }); if (t > 0.95 + j * 0.35) blase(x, y, links ? 0 : 1, t, j); g.globalAlpha = 1; } }); };
    fuer(U.a, U.a.art === "traktor" ? { jacke: "#4d7a4a", hose: "#3b5b8c", haar: "#8a8a8a", hut: "#c9a86a" } : LEUTE[0], 0); fuer(U.b, U.b.art === "traktor" || U.b.art === "kuehe" ? { jacke: "#4d7a4a", hose: "#3b5b8c", haar: "#8a8a8a", hut: "#c9a86a" } : U.b.art === "post" ? { jacke: "#39424f", hose: "#39424f", haar: "#3a2a22", hut: "#f2c018" } : LEUTE[5], 1);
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
        bild.voll = 1; bild.jubel = 2.4; bild.kunst = e.nr; bild.kunstT = 0; zahl(`Voll! +${e.punkte}`, 0, hoehe(0, 1.9), "#ffd23a", 1.05); ton("kreisel.voll", {}, 200); ton("kreisel.jubel", {}, 200); ruck(0.35); zittern([20, 30, 20]);
        for (let i = 0; i < 46; i += 1) { const w = Math.random() * TAU, t = zufallig(1.5, 5); teil(0, hoehe(0, 1.2), Math.cos(w) * t, Math.sin(w) * t - 2.4, zufallig(0.9, 1.7), zufallig(0.05, 0.09), ["#e0434f", "#f6d04d", "#3f8fc8", "#6fb04a", "#ffffff"][i % 5], { eckig: true, fall: 3.6, w: w, wd: zufallig(-9, 9), bremse: 1.1 }); }
        stepKunst(S);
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
  function stepKunst() { if (!state.demo && !state.stumm) { const ab = state.zeit + 1.05; bild.dumpf = ab; } }
  // Bremsen, Hupen, Ungeduld: aus dem Zustand gelesen, damit es beim Zuschauen gleich klingt
  const quietsch = new Map();
  function horchen(S) {
    if (bild.dumpf && state.zeit >= bild.dumpf) { bild.dumpf = 0; ton("kreisel.aufsetzen", {}, 100); ruck(0.3); for (let i = 0; i < 12; i += 1) teil(zufallig(-0.8, 0.8), hoehe(-0.6), zufallig(-1.2, 1.2), zufallig(-0.5, 0.1), 0.6, 0.12, "rgba(222,212,190,.7)"); }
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
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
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
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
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
    promptEl = shell.el("p", "cm-prompt ksl-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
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
        S.teile.voll ? { was: S.voll === 1 ? "Kreisel voll" : `${S.voll}-mal voll`, punkte: S.teile.voll } : null,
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
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = S.f.map((v) => `${v.art} ${v.m} ${v.farbe}`); for (let i = l.length; i < n; i += 1) { const v = kern.neu(S, 0, "auto"); l.push(`${v.art} ${v.m} ${v.farbe}`); } return l.join(" · "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKreisel = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, fahrOrt, ort2: (x, y) => [px(x), py(y)], anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
