/*
 * goliath.js – Goliath.
 *
 * Ein Koloss, höher als die Berge, und davor ein einzelner Kletterer mit einem
 * Enterhaken. Ein Druck auf einen Griff: Das Seil reisst ihn dorthin, und er
 * hält sich fest. Unterwegs kann er umlenken oder schon den übernächsten Griff
 * antippen. Von oben fallen Brocken, der Koloss schiesst, schlägt nach ihm und
 * schüttelt sich. Ein Treffer, und es ist aus. Ein Schlag ins Auge stürzt den
 * Koloss, dann steht der nächste auf. Nach dreien kommen sie wieder, wilder und
 * bei Nacht. Punkte gibt es fürs schnelle Klettern und für jeden zerstörten Kern.
 *
 *   Kern      rechnet in festen Schritten (120 je Sekunde), kennt nur Saat und
 *             Eingaben; daraus entstehen Wiedergabe, Turnier und Prüfung.
 *   Pose      Federn und Gelenke des Kolosses, Knochen, Umhang und Seil des
 *             Kletterers, nur fürs Auge.
 *   Zeichnen  WebGL2: Himmel, Koloss (heil und kaputt deckungsgleich, mit
 *             Tiefe und Normalen, also echt beleuchtet), Wolken oder Wasser,
 *             Kletterer, Lichter, Schlussbild mit Leuchten und Stosswelle.
 *             Die Kamera steht erst weit weg und zeigt den ganzen Koloss;
 *             beim ersten Haken fährt sie an den Kletterer heran.
 */
(() => {
  "use strict";
  const host = document.getElementById("gol-stage");
  const shellApi = window.LernappGameShell;
  if (!host || !shellApi || document.body.dataset.page !== "goliath") return;

  const ORT = "bilder/goliath/", STAND = "?v=1"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  const TOP_COUNT = 10;

  // KERN-ANFANG (bis KERN-ENDE ohne Browser: scripts/check-spiele.mjs und die Messskripte rechnen damit)
  const kern = (() => {
    const HZ = 120, DT = 1 / HZ, S_ = (s) => Math.round(s * HZ), TAU = 6.283185307179586;
    // Was der Spieler tut: auf einen Griff drücken (GRIFF + seine Nummer), nur links oder rechts, sich
    // festhalten, loslassen.
    const TU = { START: 0, LINKS: 1, RECHTS: 2, LOS: 3, SCHLUSS: 4, HALT: 5, GRIFF: 8 };
    // Alles in Weltpunkten. Der Ursprung ist der Fuss des Kolosses, y zeigt nach
    // unten: Oben ist also negativ. Der Held ist 132 Punkte gross.
    const K = {
      TAKT_MS: 1000 / HZ,
      REIHE: 158, HALB: 122,               // so weit liegen die Griffe übereinander und nebeneinander
      REICH: 360, DA: 42,                  // so weit reicht das Seil; so nah am Griff packt er zu
      ZUG: 3200, VMAX: 684, WURF: S_(0.05), LAHM: S_(1.4), // der Zug am Seil; länger als LAHM hält es nicht
      SCHWER: 1050, HANG: 38,
      STURZ: 1150, GRUND: -40,             // schneller als STURZ fällt er nie; unter GRUND verschwindet er in den Wolken
      ANFLUG: S_(1.1),                     // vom Fels an den Fuss des Kolosses
      FALL: S_(3.5), AUF: S_(1.75), BEREIT: S_(1), // er bricht zusammen, der nächste steht auf; ab BEREIT geht es weiter
      OBEN: 900, UNTEN: 620,               // so weit über ihm kommen Brocken ins Spiel, so weit unter ihm verschwinden sie
      BEBEN: S_(1.15),
      METER: 45, AUGE: 10, KERN: 30,       // Punkte: je 45 Höhe einer, das Auge, jeder zerstörte Kern
      // Das Tempo: Jede neue Höhe treibt es an, jede Sekunde nimmt etwas weg. Höhe und Auge zählen mal so viel, 1 bis 5, an
      // jedem Koloss von vorn. Ein Kern zählt immer gleich viel, und solange er sich danach schüttelt, bleibt das Tempo stehen: So
      // bringt es etwa gleich viel, hinaufzurasen oder langsam alles zu zerstören.
      ANTRIEB: 0.004, MATT: 0.75, NACH: 6, MAL: 5,
    };
    // Die Kolosse. Kerne in Bildpunkten der Vorlage (657 × 880, Mitte 328.5, oben = Scheitel);
    // mass: Weltpunkte je Bildpunkt. Der letzte Kern ist das Auge. von, bis: wo Griffe
    // sitzen; rumpf: Höhe, dann von wo bis wo dort Körper ist (bei zwei Beinen zweimal);
    // spreiz: Die zweite Reihe rückt nach aussen, auf die Kristalle statt in die Lücken.
    const KOLOSSE = [
      { name: "titan", oben: 33, mass: 4.296, kerne: [[142, 207.5], [516, 207.5], [328.5, 281.5], [328.5, 423.5], [328.5, 92]], von: 801.8, bis: 146.7,
        rumpf: [[831.1, 160.3, 279.6, 379.8, 499.1], [749, 167.2, 274.2, 385.7, 492.3], [666.8, 172.6, 286.9, 372.5, 486.9], [584.7, 170.1, 304.1, 355.4, 488.4], [545, 174, 297, 363, 486], [523.1, 176, 481.5], [461.5, 184.8, 473.2], [420.4, 237.6, 420.9], [379.4, 248.8, 409.6], [338.3, 212.2, 445.8], [297.2, 196.5, 461], [256.2, 185.3, 470.8], [215.1, 146.7, 510.8], [174, 146.7, 510.8], [133, 207.3, 451.2], [91.9, 266.9, 390.6]] },
      { name: "leviathan", oben: 17, mass: 4.91, kerne: [[153, 405.5], [504, 405.5], [327, 549], [327, 762], [328.5, 247]], von: 811.6, bis: 288.4,
        rumpf: [[831.1, 223.9, 432.6], [625.8, 219, 437.5], [543.6, 198.5, 458], [461.5, 183.8, 471.7], [420.4, 161.3, 493.7], [338.3, 129.5, 527.5], [256.2, 83.1, 573.4], [215.1, 70.9, 585.6]] },
      { name: "koenigin", oben: 12, mass: 4.705, spreiz: 9, kerne: [[225, 299.5], [433, 299.5], [328.5, 406], [328.5, 518], [328.5, 175.5]], von: 787.1, bis: 215.1,
        rumpf: [[790, 308, 348.1], [749, 271.3, 386.2], [707.9, 221, 435.6], [666.8, 212.2, 443.9], [584.7, 202.4, 454.1], [543.6, 213.6, 446.3], [502.6, 235.6, 421.4], [461.5, 237.6, 418.9], [420.4, 267.9, 389.1], [379.4, 222.9, 432.6], [338.3, 219.5, 436], [297.2, 185.8, 469.3], [256.2, 199.4, 456.1], [215.1, 215.1, 440], [174, 274.2, 381.8]] },
    ];
    const kl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t;
    const laenge = (a, b) => Math.sqrt(a * a + b * b);
    // Winkel nur aus Plus und Mal: So rechnet jedes Gerät auf den letzten Bit dasselbe.
    const si = (x) => { x -= TAU * Math.floor(x / TAU + 0.5); const y = 1.2732395447 * x - 0.4052847346 * x * Math.abs(x); return 0.225 * (y * Math.abs(y) - y) + y; }, co = (x) => si(x + 1.5707963268);
    const winkelZu = (dx, dy) => { const a = Math.abs(dx), b = Math.abs(dy), g = a > b, r = (g ? b : a) / Math.max(a, b, 1e-6), q = r * (0.9998660 - r * r * (0.3302995 - r * r * (0.1801410 - r * r * (0.0851330 - r * r * 0.0208351)))); let w = g ? 1.5707963268 - q : q; if (dy < 0) w = 3.1415926536 - w; return dx < 0 ? -w : w; }; // von unten aus, nach rechts positiv
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const von = (S, a, b) => a + (b - a) * S.z(), eines = (S, l) => l[Math.floor(S.z() * l.length)];
    const ort = (k, px, py) => [(px - 328.5) * KOLOSSE[k].mass, (py - 880) * KOLOSSE[k].mass];
    const kernOrt = (S, i) => ort(S.koloss, ...KOLOSSE[S.koloss].kerne[i]);
    const runde = (S) => 1 + Math.floor(S.nr / 3);
    // Wie wild es ist: die Höhe, die er insgesamt schon geklettert ist, in Tausend.
    const wild = (S) => S.weg / 1000, steil = (w, halb) => w / (w + halb);
    // Jede neue Runde legt noch einen drauf: Alles fällt schneller und dichter.
    const drauf = (S) => 1 + 0.26 * Math.min(5, runde(S) - 1);

    // -----------------------------------------------------------------------
    // Der Koloss und seine Griffe: ein versetztes Raster auf dem Rumpf, die
    // Kerne sitzen mitten darin
    // -----------------------------------------------------------------------
    function griffeLegen(S) {
      const F = KOLOSSE[S.koloss], dy = K.REIHE / F.mass, dx = K.HALB / F.mass, R = F.rumpf; S.griffe = [];
      const breite = (py) => { for (let i = 1; i < R.length; i += 1) if (py >= R[i][0]) { const a = R[i - 1], b = R[i]; if (a.length !== b.length) return (py > (a[0] + b[0]) / 2 ? a : b).slice(1); const t = (a[0] - py) / (a[0] - b[0]); return a.slice(1).map((v, j) => misch(v, b[j + 1], t)); } return R[R.length - 1].slice(1); };
      const dazu = (px, py, reihe, k) => { const [x, y] = ort(S.koloss, px, py); S.griffe.push({ px, py, x, y, reihe, kern: k }); };
      let r = 0; for (let py = F.von; py > F.bis; py -= dy, r += 1) {
        const l = breite(py); for (let j = -6; j <= 6; j += 1) {
          const px = 328.5 + (j * 2 + r % 2) * dx; let innen = false; for (let i = 0; i < l.length; i += 2) if (px > l[i] + 10 && px < l[i + 1] - 10) innen = true;
          if (innen && !F.kerne.some((q) => laenge(q[0] - px, q[1] - py) < 48)) dazu(px + (r === 1 && F.spreiz ? Math.sign(j + 0.5) * F.spreiz : 0) + von(S, -2.5, 2.5), py + von(S, -3, 3), r, -1);
        }
      }
      F.kerne.forEach((q, i) => dazu(q[0], q[1], 99, i));
    }
    function kolossHin(S) {
      S.koloss = S.nr % 3; S.kerne = [true, true, true, true, true]; griffeLegen(S);
      const g = eines(S, S.griffe.filter((q) => q.reihe === 0));
      Object.assign(S, { am: g, ziel: null, danach: null, zust: "griff", phi: 0, vphi: 0, lang: K.HANG, packt: 1, x: g.x, y: g.y + K.HANG, vx: 0, vy: 0, druck: 0, wunsch: false, los: false, zugZeit: 0, meter: 0, schwung: 0, hoechst: g.y + K.HANG,
        steine: [], baelle: [], hieb: null, beben: null, bebenIn: -1, abgeschuettelt: 0, ruhe: 0, hiebIn: S.nr ? 1.7 : 2.4, steinIn: 0.9, ballIn: Math.min(S.ballIn, 2.2) });
    }
    const neueWelt = (zahl) => Math.floor(zahl() * 4294967296) >>> 0;
    function neuerLauf(saat) {
      const S = { W: saat >>> 0, z: wuerfel((saat ^ 0x2f6e2b1) >>> 0), tick: 0, nr: 0, koloss: 0, phase: "steht", seit: 0, aus: false, grund: "", punkte: 0, weg: 0, gestuerzt: 0, zaehler: 0, letzterHieb: "", ballIn: 3, schwung: 0, konto: { hoehe: 0, kern: 0, auge: 0, tempo: 0 }, zahlKern: 0, ereignis: [] };
      kolossHin(S); return S;
    }
    const melde = (S, was, o) => { S.ereignis.push({ was, ...o }); };
    const mal = (S) => 1 + Math.floor(S.schwung);
    function gutschrift(S, wofuer, n, m = mal(S)) { const p = n * runde(S); S.punkte += p * m; S.konto[wofuer] += p; S.konto.tempo += p * (m - 1); return p * m; }

    // -----------------------------------------------------------------------
    // Klettern
    // -----------------------------------------------------------------------
    // Seine Hand: am Griff, oder über ihm in der Luft
    const hand = (S) => (S.zust === "griff" && S.am ? [S.am.x, S.am.y] : [S.x, S.y - K.HANG]);
    // Alle Griffe, die das Seil von hier aus erreicht, auch neben und unter ihm. Liegt keiner höher, reicht es
    // weiter: Eine Sackgasse gibt es nicht.
    function reichbar(S) {
      if (S.phase !== "klettern") return []; const [hx, hy] = hand(S), l = S.griffe.filter((g) => g !== S.am && laenge(g.x - hx, g.y - hy) <= K.REICH);
      if (!l.some((g) => g.y < hy - 42)) for (const s of [-1, 1]) { const g = griffFuer(S, s); if (g && !l.includes(g)) l.push(g); } return l;
    }
    // Wohin, wenn der Finger bei (x, y) liegt? Zum Griff darunter oder gleich daneben; während des Zugs auch zu einem,
    // den er erst vom nächsten Griff aus erreicht. Liegt er weiter weg, dann nach oben zu dem, der in dieser Richtung
    // liegt, und neben oder unter ihm einfach schräg hinauf nach links oder rechts. ort: wo ein Griff zu sehen ist.
    function griffBei(S, x, y, ort = (g) => [g.x, g.y], genau = false) {
      const [hx, hy] = hand(S), l = reichbar(S), z = S.zust === "seil" ? S.ziel : null; let b = null, w = 1e9, o = null, v = 1e9;
      const pruef = (g, nah) => { const [gx, gy] = ort(g), d = laenge(gx - x, gy - y) - (g.kern >= 0 && S.kerne[g.kern] ? 30 : 0), t = g.y - hy, q = t > 210 ? 1e9 : t > 60 ? d * 3.2 : d; if (q < w) { w = q; b = g; } if (nah && t < -42 && d < v) { v = d; o = g; } };
      for (const g of l) pruef(g, true); if (z) for (const g of S.griffe) if (g !== z && laenge(g.x - z.x, g.y - z.y) <= K.REICH && !l.includes(g)) pruef(g, false);
      if (b && w < (genau ? 66 : 108)) return b; if (genau) return null; if (o && y < hy - 70) return o; return griffFuer(S, x < hx ? -1 : 1);
    }
    // Nur links oder rechts gedrückt: der Griff, der am besten auf dem nächsten Platz schräg darüber liegt
    function griffFuer(S, seite) { return griffIn(S, seite, K.REICH) || griffIn(S, seite, K.REICH * 1.8) || griffIn(S, seite, K.REICH * 3); }
    function griffIn(S, s, reich) {
      const haengt = S.zust === "griff" && S.am, [ax, ay] = hand(S), hx = haengt ? ax : ax + S.vx * 0.12, hy = haengt ? ay : ay + kl(S.vy, -500, 200) * 0.1; let b = null, w = 1e9;
      for (const g of S.griffe) {
        if (g === S.am || g.y > hy - 42 || laenge(g.x - ax, g.y - ay) > reich) continue; const dx = g.x - hx, dy = g.y - hy;
        let q = laenge((dx - s * K.HALB) * 1.15, dy + K.REIHE); if (dx * s < -8) q += 900; else if (dx * s < 24) q += 190; if (g.kern >= 0) q -= 30; if (q < w) { w = q; b = g; }
      }
      return b;
    }
    function schiessen(S, s, wahl) {
      if (S.beben?.an) { melde(S, "leer"); return; }
      const g = wahl ? (reichbar(S).includes(wahl) ? wahl : null) : griffFuer(S, s); if (S.zust === "seil" && S.ziel === (g || wahl)) { S.danach = null; return; }
      if (!g) { if (wahl && S.zust === "seil" && laenge(wahl.x - S.ziel.x, wahl.y - S.ziel.y) <= K.REICH) S.danach = wahl; else melde(S, "leer"); return; }
      S.danach = null; S.los = true; S.ziel = g; S.zust = "seil"; S.zugZeit = 0; S.am = null; melde(S, "haken", { seite: s, griff: g });
    }
    function packen(S, g) {
      const ux = g.x - S.x, uy = g.y - S.y; S.lang = kl(laenge(ux, uy), 24, 52); S.phi = kl(winkelZu(S.x - g.x, S.y - g.y), -1.05, 1.05); S.vphi = kl((S.vx * co(S.phi) - S.vy * si(S.phi)) / S.lang, -5.5, 5.5); S.zust = "griff"; S.packt = 0.1; S.am = g; S.ziel = null; S.abgeschuettelt = 0; melde(S, "griff", { griff: g });
      if (g.kern < 0 || !S.kerne[g.kern]) { weiter(S); return; } S.kerne[g.kern] = false;
      if (g.kern === 4) { sieg(S); return; } S.zahlKern += 1; melde(S, "kern", { kern: g.kern, punkte: gutschrift(S, "kern", K.KERN, 1) }); if (S.weg > 900) S.bebenIn = 0.55; weiter(S);
    }
    // Hat er unterwegs schon den nächsten vorgemerkt, geht es mit vollem Schwung weiter.
    function weiter(S) { const g = S.danach; S.danach = null; if (!g || S.beben || !reichbar(S).includes(g)) return; melde(S, "schwung", { griff: S.am }); schiessen(S, g.x < S.x ? -1 : 1, g); }
    // Das Auge: Er stürzt.
    function sieg(S) {
      const punkte = gutschrift(S, "auge", K.AUGE); S.gestuerzt += 1; S.phase = "fall"; S.seit = 0; S.zust = "flug"; S.vx = (S.x > 0 ? 1 : -1) * 190; S.vy = -620; S.am = S.ziel = S.danach = null; S.steine = []; S.baelle = []; S.hieb = null; S.beben = null; S.bebenIn = -1; S.druck = 0; melde(S, "auge", { kern: 4, punkte });
    }
    function aus(S, grund, o) { if (S.aus) return; S.aus = true; S.grund = grund; melde(S, "ende", { grund, ...o }); }

    // -----------------------------------------------------------------------
    // Gefahren
    // -----------------------------------------------------------------------
    const gasse = (S, s) => Math.round((S.x + s * K.HALB) / K.HALB) * K.HALB + von(S, -12, 12);
    const amAuge = (S) => S.y - S.griffe[S.griffe.length - 1].y < 470; // der letzte Zug zum Auge bleibt frei
    const steinTempo = (S) => (270 + 330 * steil(wild(S), 6)) * (0.5 + 0.5 * drauf(S));
    function stein(S, x, r) { S.zaehler += 1; S.steine.push({ nr: S.zaehler, x, y: S.y - K.OBEN, v: steinTempo(S), r, fort: 0, t: 0, art: Math.floor(S.z() * 9), dreht: von(S, -3.5, 3.5) }); }
    const aussen = (S) => stein(S, amAuge(S) ? eines(S, [-1, 1]) * von(S, 2.6, 3.6) * K.HALB : gasse(S, eines(S, [-3, -2, 2, 3])), von(S, 36, 52));
    function steinPlanen(S) { // höchstens zwei der drei nächsten Gassen auf einmal: Eine bleibt immer frei
      if (S.hieb || S.hiebIn <= 0 || S.ballIn <= 0 || S.baelle.length || amAuge(S)) { aussen(S); return; } const jung = S.steine.filter((q) => q.y < S.y - 480), zu = [-1, 0, 1].filter((s) => jung.some((q) => Math.abs(q.x - (S.x + s * K.HALB)) < 78)); if (zu.length >= 2) return;
      const frei = [-2, -1, 0, 1, 2].filter((s) => !zu.includes(s)), g = S.z() < 0.62 && frei.includes(0) ? 0 : eines(S, frei); stein(S, gasse(S, g), von(S, 38, 50));
    }
    function ballPlanen(S) {
      const l = [0, 1, 2, 3, 4].filter((i) => { if (!S.kerne[i]) return false; const y = kernOrt(S, i)[1]; return y < S.y - 340 && y > S.y - 1150; }); if (!l.length) return; const i = eines(S, l.length > 1 ? l.filter((q) => q !== 4) : l);
      S.zaehler += 1; S.baelle.push({ nr: S.zaehler, kern: i, t: 0, warn: misch(0.85, 0.5, kl(wild(S) / 9)), an: false, r: 19, x: 0, y: 0, vx: 0, vy: 0 }); melde(S, "laden", { kern: i });
    }
    function hiebPlanen(S) { // schlag: seine Hand fährt auf dich nieder · wisch: sie fegt über die Wand · blitz: in deine Gasse · beben: er schüttelt sich
      const w = wild(S), l = ["schlag"]; if (w > 2.2) l.push("wisch"); if (w > 3.4 && S.koloss === 1) l.push("blitz", "blitz"); if (w > 3) l.push("beben"); let a = eines(S, l); if (a === S.letzterHieb && l.length > 1) a = eines(S, l); S.letzterHieb = a;
      const e = kl(w / 9), seite = S.x < 0 ? -1 : 1; if (a === "beben") { S.bebenIn = 0; S.hiebIn = 2; return; }
      if (a === "schlag") S.hieb = { a, t: 0, warn: misch(1, 0.62, e), d: 0.5, x: S.x, y: S.y, seite, da: false }; else if (a === "wisch") S.hieb = { a, t: 0, warn: misch(1, 0.7, e), d: misch(1.05, 0.8, e), x: S.x, y: S.y - 118, seite: S.z() < 0.5 ? -1 : 1, da: false }; else S.hieb = { a, t: 0, warn: misch(0.95, 0.65, e), d: 0.5, x: gasse(S, 0), y: S.y, seite, da: false };
      melde(S, "holtaus", { hieb: S.hieb });
    }
    function wischOrt(H, t = H.t) { const u = kl((t - H.warn) / H.d), w = misch(0.95, -0.95, u * u * (3 - 2 * u)) * H.seite; return [H.x + si(w) * 620, H.y - 620 + co(w) * 620, w]; }
    // Trifft etwas den Punkt (a, b) in t Sekunden? Der Pilot schaut damit voraus, aber nur so weit, wie man sieht.
    function treffer(S, a, b, t = 0, rand = 0, sicht = 1e9) {
      for (const q of S.steine) { if (q.fort || q.y < S.y - sicht) continue; if (laenge(q.x - a, q.y + q.v * t - b - 16) < q.r + 20 + rand) return "stein"; }
      for (const q of S.baelle) if (q.an && laenge(q.x + q.vx * t - a, q.y + q.vy * t - b - 14) < q.r + 18 + rand) return "ball";
      const H = S.hieb; if (!H) return ""; const u = H.t + t;
      if (H.a === "schlag" && u > H.warn - 0.02 && u < H.warn + 0.24 && laenge(H.x - a, H.y - b) < 92 + rand) return "hand"; if (H.a === "blitz" && u > H.warn && u < H.warn + 0.16 && Math.abs(H.x - a) < 46 + rand) return "blitz";
      if (H.a === "wisch" && u > H.warn && u < H.warn + H.d) { const [hx, hy] = wischOrt(H, u); if (Math.abs(hx - a) < 74 + rand && b < hy + 26 + rand) return "hand"; } return "";
    }
    const nah = (S) => (q) => Math.abs(q.x - S.x) < K.HALB * 1.6 && q.y < S.y + 40 && !q.fort;
    function gefahrTakt(S) {
      const w = wild(S); S.ruhe = Math.max(0, S.ruhe - 1);
      if (S.los && !S.beben && S.bebenIn < 0 && !S.ruhe) {
        if (w > 0.25) { S.steinIn -= DT * drauf(S); if (S.steinIn <= 0) { steinPlanen(S); if (S.z() < 0.5) aussen(S); S.steinIn = misch(2.15, 0.45, steil(w, 4)) * von(S, 0.75, 1.25); } }
        if (w > 2.2 && !S.hieb && !amAuge(S)) { S.ballIn -= DT * drauf(S); if (S.ballIn <= 0 && S.hiebIn > 0 && !S.steine.some(nah(S))) { ballPlanen(S); S.ballIn = misch(5, 1.7, steil(w - 2.2, 6)) * von(S, 0.8, 1.2); } }
        if (w > 0.85 && !S.hieb) { S.hiebIn -= DT * drauf(S); if (S.hiebIn <= 0 && !S.steine.some(nah(S)) && !S.baelle.length) hiebPlanen(S); }
      }
      for (const q of S.steine) { q.t += DT; q.y += q.v * DT; if (q.fort) { q.x += q.fort * DT; q.v += 900 * DT; } } S.steine = S.steine.filter((q) => q.y < S.y + K.UNTEN && q.y < 0);
      const neue = []; for (const q of S.baelle) {
        q.t += DT; if (q.an) { q.x += q.vx * DT; q.y += q.vy * DT; if (Math.abs(q.x - S.x) > 1400 || q.y > S.y + K.UNTEN || q.t > 6) q.weg = true; continue; }
        if (!S.kerne[q.kern]) q.weg = true; else if (q.t >= q.warn) { const [a, b] = kernOrt(S, q.kern), v = misch(290, 540, kl(w / 16)), zx = S.x + S.vx * 0.2 - a, zy = S.y + kl(S.vy, -300, 300) * 0.2 - b, l = laenge(zx, zy) || 1; q.weg = true; for (const d of S.koloss === 2 && w > 5 ? [-0.2, 0.2] : [0]) { const s = si(d), c = co(d); S.zaehler += 1; neue.push({ nr: S.zaehler, kern: q.kern, an: true, t: 0, r: 19, x: a, y: b, vx: (zx * c - zy * s) / l * v, vy: (zx * s + zy * c) / l * v }); } melde(S, "schuss", { kern: q.kern }); }
      } S.baelle = S.baelle.filter((q) => !q.weg).concat(neue);
      const H = S.hieb; if (H) {
        H.t += DT; if (H.a === "wisch" && H.t < H.warn * 0.55) H.y += ((S.zust === "seil" && S.ziel ? S.ziel.y + 38 : S.y) - 118 - H.y) * 0.1; if (!H.da && H.t >= H.warn) { H.da = true; melde(S, "hieb", { hieb: H }); }
        if (H.t > H.warn + H.d + (H.a === "wisch" ? 0.15 : 0)) { S.hieb = null; S.hiebIn = misch(3.5, 1.2, steil(w, 5)) * von(S, 0.85, 1.2); }
      }
      // Er schüttelt sich: erst ein Zittern, dann heftig. Dran bleibt, wer am Griff hängt und den Finger drückt.
      if (S.bebenIn >= 0 && !S.beben && !S.hieb) { S.bebenIn -= DT; if (S.bebenIn <= 0) { S.bebenIn = -1; S.beben = { t: 0, warn: misch(1, 0.75, kl(w / 9)), an: false }; for (const q of S.steine) q.fort = (q.x < S.x ? -1 : 1) * 700; S.baelle = S.baelle.filter((q) => q.an); melde(S, "zittern"); } }
      const B = S.beben; if (B) {
        B.t += DT; const an = B.t > B.warn; if (an && !B.an) { B.an = true; melde(S, "beben"); if (S.zust === "seil") { S.zust = "flug"; S.ziel = S.danach = null; S.vy *= 0.4; } } if (an && S.zust === "griff" && !S.druck && B.t > B.warn + 0.12) { S.zust = "flug"; S.am = null; S.vx = von(S, -160, 160); S.vy = -140; melde(S, "geschuettelt"); } if (an && S.zust !== "griff") S.abgeschuettelt = S_(4);
        if (B.t > B.warn + K.BEBEN / HZ) { S.beben = null; S.ruhe = S_(0.25); S.hiebIn = Math.max(S.hiebIn, 1.5); S.steinIn = 1; S.ballIn = Math.max(S.ballIn, 1.9); melde(S, "bebenAus"); }
      } S.abgeschuettelt = Math.max(0, S.abgeschuettelt - 1);
      const t = treffer(S, S.x, S.y); if (t) aus(S, t, { x: S.x, y: S.y });
    }

    // -----------------------------------------------------------------------
    // Eingabe und Schritt
    // -----------------------------------------------------------------------
    function tu(S, art) {
      if (S.aus) return false; if (art === TU.START) return true; if (art === TU.SCHLUSS) { aus(S, "zeit", {}); return true; }
      if (art === TU.LOS) { if (!S.druck) return false; S.druck = 0; return true; } // am Griff hängt er weiter, und am Seil geht es weiter
      const g = art >= TU.GRIFF ? S.griffe[art - TU.GRIFF] : null, s = art === TU.LINKS ? -1 : art === TU.RECHTS ? 1 : g && g.x < S.x ? -1 : 1; if (art >= TU.GRIFF && !g) return false;
      if (S.phase === "steht") { S.druck = s; S.phase = "anflug"; S.seit = 0; melde(S, "anflug"); return true; } if (S.phase === "auf") { S.druck = s; S.wunsch = true; return true; }
      if (S.phase !== "klettern") return false; S.druck = s; if (art !== TU.HALT && !(S.beben && S.zust === "griff")) schiessen(S, s, g); return true;
    }
    function bewegen(S) {
      if (S.zust === "griff" && S.am) { S.vphi += (-K.SCHWER / S.lang * 0.62 * si(S.phi) - S.vphi * 2.6 + (S.beben?.an ? 95 * si(S.beben.t * 17) : 0)) * DT; S.phi += S.vphi * DT; S.lang += (K.HANG - S.lang) * 9 * DT; const x = S.am.x + si(S.phi) * S.lang, y = S.am.y + co(S.phi) * S.lang; S.vx = co(S.phi) * S.vphi * S.lang; S.vy = -si(S.phi) * S.vphi * S.lang; S.packt = Math.min(1, S.packt + 0.05); S.x += (x - S.x) * S.packt; S.y += (y - S.y) * S.packt; return; }
      if (S.zust === "seil" && S.ziel) {
        S.zugZeit += 1; const dx = S.ziel.x - S.x, dy = S.ziel.y - S.y, d = laenge(dx, dy) || 1, ux = dx / d, uy = dy / d;
        if (S.zugZeit > K.WURF) { S.vx += ux * K.ZUG * DT; S.vy += uy * K.ZUG * DT; const q = (S.vy * ux - S.vx * uy) * 6 * DT; S.vx += uy * q; S.vy -= ux * q; const v = laenge(S.vx, S.vy); if (v > K.VMAX) { const f = 1 - (1 - K.VMAX / v) * 0.05; S.vx *= f; S.vy *= f; } } else S.vy += K.SCHWER * 0.5 * DT;
        S.x += S.vx * DT; S.y += S.vy * DT; if (d < K.DA) packen(S, S.ziel); else if (S.zugZeit > K.LAHM) { S.zust = "flug"; S.ziel = S.danach = null; } return;
      }
      S.vy = Math.min(K.STURZ, S.vy + K.SCHWER * DT); S.vx *= 1 - 0.5 * DT; S.x += S.vx * DT; S.y += S.vy * DT;
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1; S.seit += 1;
      if (S.phase === "steht") return;
      if (S.phase === "anflug") { if (S.seit >= K.ANFLUG) { S.phase = "klettern"; S.seit = 0; melde(S, "dran"); } return; }
      if (S.phase === "fall") { S.vy = Math.min(130, S.vy + 520 * DT); S.vx *= 1 - 0.4 * DT; S.x += S.vx * DT; S.y += S.vy * DT; if (S.seit >= K.FALL) { S.nr += 1; kolossHin(S); S.phase = "auf"; S.seit = 0; melde(S, "auf"); } return; }
      if (S.phase === "auf") { if (S.wunsch && S.seit >= K.BEREIT) { S.wunsch = false; S.phase = "anflug"; S.seit = 0; melde(S, "anflug"); } else if (S.seit >= K.AUF) { S.phase = "steht"; S.seit = 0; } return; }
      if (S.los && !S.beben) S.schwung = Math.max(0, S.schwung - (K.MATT + S.schwung / K.NACH) * DT); bewegen(S); if (S.phase !== "klettern") return;
      if (S.y < S.hoechst) { const d = S.hoechst - S.y; S.hoechst = S.y; S.weg += d; S.meter += d; S.schwung = Math.min(K.MAL - 0.4, S.schwung + d * K.ANTRIEB); while (S.meter > K.METER) { S.meter -= K.METER; gutschrift(S, "hoehe", 1); } }
      gefahrTakt(S); if (S.aus) return;
      if (S.y > K.GRUND) aus(S, S.abgeschuettelt ? "abgeschuettelt" : "abgestuerzt", { x: S.x, y: S.y });
    }

    // -----------------------------------------------------------------------
    // Der Pilot: spielt vor und misst, wie schwer es ist. Er sieht nur, was im
    // Bild ist (sicht), und seine Hand kommt um hand ± streu zu spät. weit: so viele Sekunden denkt er voraus;
    // mut: wie oft er auch weite Züge erwägt; kette: wie oft er schon unterwegs den nächsten antippt; irrt: wie oft er eine Gefahr übersieht; rand: so viel Abstand hält er; sicher, halt: So lange muss es gut gehen, damit er loszieht oder weiterfliegt.
    // -----------------------------------------------------------------------
    const GUETE = {
      fehlerlos: { hand: 0, streu: 0, falsch: 0, kette: 0.6, mut: 1, rand: 10, halt: 0.95, wieder: 0.06 },
      koenner: { hand: 0.05, streu: 0.04, falsch: 0.002, kette: 0.35, mut: 0.75, irrt: 0.035, rand: 10, halt: 0.8, wieder: 0.12 },
      geuebt: { hand: 0.1, streu: 0.07, falsch: 0.006, kette: 0.1, mut: 0.35, irrt: 0.05, sicht: 560, wieder: 0.22 },
      neu: { hand: 0.14, streu: 0.1, falsch: 0.015, kette: 0, mut: 0.05, irrt: 0.04, sicht: 520, wieder: 0.3 },
    };
    const pilotNeu = (o = {}) => ({ sicht: 640, weit: 1.05, rand: 7, sicher: 1, halt: 0.6, wieder: 0.18, irrt: 0, ...GUETE[o.guete || "fehlerlos"], ...o, z: wuerfel(((o.saat || 1) * 2654435761) >>> 0), warte: 0, kettet: false, folge: [] });
    function pilot(S, P) { // gibt zurück, was in diesem Schritt zu tun ist
      const l = []; denken(S, P, (art) => { const g = P.streu ? P.z() + P.z() + P.z() + P.z() + P.z() + P.z() - 3 : 0, t = S.tick + Math.max(0, Math.round((P.hand + P.streu * g / 0.707) * HZ)), vor = P.folge[P.folge.length - 1]; P.folge.push({ t: vor ? Math.max(t, vor.t + 4) : t, art }); });
      while (P.folge.length && P.folge[0].t <= S.tick) l.push({ art: P.folge.shift().art }); return l;
    }
    function denken(S, P, tue) {
      P.warte -= DT; if (S.aus || P.warte > 0) return; if (S.phase === "steht") { P.warte = 0.6; tue(TU.RECHTS); return; } if (S.phase !== "klettern") return;
      const [hx, hy] = hand(S), zu = (g) => tue(TU.GRIFF + S.griffe.indexOf(g)), H = S.hieb, fegt = H && H.a !== "blitz", weit = fegt ? Math.max(P.weit, H.warn + H.d - H.t + 0.1) : P.weit, sicher = fegt ? weit : P.sicher; // unter einer Hand wartet man, bis sie vorbei ist
      if (S.beben || (S.bebenIn >= 0 && S.bebenIn < 0.35)) { if (S.zust === "flug" && !S.beben?.an) { P.warte = 0.25; tue(P.z() < 0.5 ? TU.LINKS : TU.RECHTS); } else if (S.zust === "griff" && S.beben && !S.druck) { P.warte = 0.3; tue(TU.HALT); } return; }
      // Wie lange geht es gut, wenn das Seil ihn zu diesem Griff zieht? Gerechnet mit dem Schwung, den er schon hat.
      const bisher = (g, spaet) => {
        let x = S.x, y = S.y, vx = S.vx, vy = S.vy, da = false; const h = 0.025, wurf = spaet + (S.ziel === g ? Math.max(0, K.WURF - S.zugZeit) : K.WURF) * DT;
        for (let t = h; t < weit; t += h) {
          if (!da) {
            const dx = g.x - x, dy = g.y - y, d = laenge(dx, dy) || 1; if (d < K.DA) { da = true; y = g.y + K.HANG; x = misch(x, g.x, 0.6); }
            else if (t > wurf) { const ux = dx / d, uy = dy / d; vx += ux * K.ZUG * h; vy += uy * K.ZUG * h; const q = (vy * ux - vx * uy) * 6 * h; vx += uy * q; vy -= ux * q; const v = laenge(vx, vy); if (v > K.VMAX) { const f = 1 - (1 - K.VMAX / v) * 0.18; vx *= f; vy *= f; } } else vy += K.SCHWER * 0.5 * h;
            if (!da) { x += vx * h; y += vy * h; }
          } else x += (g.x - x) * 0.12;
          if (treffer(S, x, y, t, P.rand, P.sicht)) return t;
        } return weit + 0.05;
      };
      let jetzt = 0; if (S.zust === "griff") { jetzt = weit + 0.05; for (let t = 0.04; t < weit; t += 0.04) if (treffer(S, S.x, S.y, t, P.rand, P.sicht)) { jetzt = t; break; } } else if (S.zust === "seil" && S.ziel) jetzt = bisher(S.ziel, 0);
      if (S.zust === "seil" && S.ziel && jetzt > P.halt) { // unterwegs schon den nächsten antippen
        if (!P.kettet || S.danach || H || jetzt <= sicher || S.ziel.y > hy - 20 || laenge(S.ziel.x - S.x, S.ziel.y - S.y) > 190) return; P.kettet = false;
        const l = S.griffe.filter((g) => g.y < S.ziel.y - 60 && laenge(g.x - S.ziel.x, g.y - S.ziel.y) <= K.REICH && laenge(g.x - hx, g.y - hy) > K.REICH && Math.abs(g.x - S.ziel.x) < 200 && bisher(g, 0) > sicher && bisher(g, 0.2) > sicher); if (l.length) zu(eines(P, l)); return;
      }
      // Von allen, die er sich zutraut (mut: auch die weiten Züge, daneben und zurück), der sichere mit dem meisten Tempo;
      // ist keiner sicher, der, bei dem es am längsten gut geht.
      const l = P.z() < P.mut ? reichbar(S) : [griffFuer(S, -1), griffFuer(S, 1)].filter(Boolean); if (P.z() < P.falsch && l.length > 1) { P.warte = 0.2; zu(l[Math.floor(P.z() * l.length)]); return; }
      const offen = P.plan === "alles" ? S.griffe.filter((g) => g.kern >= 0 && g.kern < 4 && S.kerne[g.kern]).sort((a, b) => b.y - a.y + (Math.abs(b.y - a.y) < 60 ? laenge(a.x - hx, a.y - hy) - laenge(b.x - hx, b.y - hy) : 0))[0] : null, nahe = (x, y) => laenge(offen.x - x, offen.y - y);
      let b = null, gut = -1e9, zeit = 0; for (const g of l) {
        if (P.plan === "tempo" && g.kern >= 0 && g.kern < 4 && S.kerne[g.kern]) continue; if (offen && g.kern === 4) continue;
        const t = P.z() < P.irrt ? weit + 0.05 : Math.min(bisher(g, 0), bisher(g, 0.13)), hoch = hy - g.y, flott = hoch / (0.16 + laenge(g.x - hx, hoch) / 560), wert = t > sicher ? offen ? (nahe(hx, hy) - nahe(g.x, g.y) > 30 || jetzt <= sicher ? 1000 + (nahe(hx, hy) - nahe(g.x, g.y)) / (0.16 + laenge(g.x - hx, hoch) / 560) + (g === offen ? 400 : 0) + P.z() * 60 : -1) : (hoch > 20 || jetzt <= sicher ? 1000 + flott + (g.kern >= 0 && S.kerne[g.kern] ? 80 : 0) - Math.abs(g.x) / 9 + P.z() * 60 : -1) : t * 100; if (wert > gut) { gut = wert; b = g; zeit = t; }
      }
      if (!b || gut < 0) return; if (S.zust === "seil" ? zeit > jetzt + 0.15 : S.zust === "flug" || (jetzt > sicher ? zeit > sicher : zeit > jetzt + 0.05)) { P.warte = S.zust === "griff" ? 0.12 : P.wieder; P.kettet = P.z() < P.kette; zu(b); }
    }
    // Woran man erkennt, ob zwei Läufe dieselben sind
    const abdruck = (S) => [S.tick, S.punkte, S.nr, S.phase, Math.round(S.x), Math.round(S.y), Math.round(S.vx), S.zaehler];
    return { HZ, DT, K, TU, KOLOSSE, GUETE, neueWelt, abdruck, neuerLauf, schritt, tu, ort, kernOrt, runde, wild, mal, hand, reichbar, griffBei, griffFuer, treffer, wischOrt, wuerfel, pilot, pilotNeu, si, co };
  })();
  // KERN-ENDE

  const { HZ, K, TU } = kern;
  const zufall = window.LernappZufall?.fuer?.("goliath") || { neu() {}, zahl: Math.random, saat: () => null };
  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.goliath", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const kl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const misch = (a, b, t) => a + (b - a) * t;
  const sanft = (a, b, x) => { const t = kl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const weich = (t) => sanft(0, 1, t);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const zufaellig = Math.random; // nur fürs Bild, nie für den Kern
  const wirr = (a) => (zufaellig() - 0.5) * 2 * a;
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start führt sich das Spiel selbst vor
    punkte: 0, grund: "", endet: 0, zeit: 0, rest: 0, halt: 0,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: [], stumm: false,
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, gl = null, promptEl = null, ladeEl = null, nameEl = null, bereit = false, grafikWeg = false;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Die Kamera: weit weg der ganze Koloss, nah der Kletterer. weit läuft von 1
  // (alles zu sehen) bis 0. Der Kern weiss davon nichts: Was fällt, fällt auf
  // jedem Bildschirm gleich.
  // ---------------------------------------------------------------------------
  // x0/y0 oben links in Weltpunkten, w/h die sichtbare Welt, p Bildschirmpunkte (CSS) je Weltpunkt.
  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, x0: 0, y0: 0, w: 1920, h: 1080, p: 1, hoch: false };
  const blick = { x: 0, y: 0, weit: 1 };
  const NAH_H = 790, NAH_B = 500; // nah: So viel Welt ist mindestens zu sehen – über ihm auf jedem Schirm ungefähr gleich viel
  function fernBild(k) { // Massstab und Fusslinie für den ganzen Koloss
    const F = kern.KOLOSSE[k], W = view.cssW, H = view.cssH, oben = view.frei + H * 0.008, hoch = (880 - F.oben) * F.mass, p = Math.min((H * 0.975 - oben) / hoch, W * 1.13 / (657 * F.mass));
    return { p, fuss: oben + hoch * p + Math.max(0, H * 0.975 - oben - hoch * p) * 0.45 };
  }
  function ausschnittBei(k, x, y, weit) {
    const W = view.cssW, H = view.cssH, pn = Math.min(H / NAH_H, W / NAH_B), N = fernBild(k), e = weich(weit), p = Math.exp(misch(Math.log(pn), Math.log(N.p), e)), hx = misch(W / 2 + x * (W > H * 1.2 ? 0.18 : 0.06) * pn, W / 2 + x * N.p, e), hy = misch(H * (W > H ? 0.74 : 0.72), N.fuss + y * N.p, e);
    return { p, x0: x - hx / p, y0: y - hy / p, w: W / p, h: H / p };
  }
  function ausschnittSetzen(S) { Object.assign(view, ausschnittBei(S.koloss, blick.x, blick.y, blick.weit)); view.hoch = view.cssW / view.cssH < 0.9; }
  // Wo die Kamera hinwill: vor dem Haken und wenn er fällt weit weg, beim Beben ein Stück zurück.
  function blickSoll(S) {
    if (S.phase === "anflug") return 1 - sanft(0.13, 0.96, S.seit / K.ANFLUG); if (S.phase !== "klettern") return 1; return S.beben && !state.endet ? 0.84 : 0;
  }
  function blickTakt(dt, S) {
    const s = blickSoll(S); if (S.phase === "anflug") blick.weit = s; else blick.weit += (s - blick.weit) * (1 - Math.exp(-dt * (S.phase === "fall" ? 3 : s > blick.weit ? 5 : 6)));
    let x = S.x, y = S.y; if (state.endet) { x = sturz.x; y = Math.min(sturz.y, S.hoechst + 700, -220); } const e = 1 - Math.exp(-dt * (state.endet ? 2.4 : 8)); blick.x += (x - blick.x) * e; blick.y += (y - blick.y) * e; if (S.phase === "steht" || S.phase === "auf" || S.phase === "anflug") { blick.x = x; blick.y = y; }
  }
  function blickNeu(S) { blick.x = S.x; blick.y = S.y; blick.weit = blickSoll(S); }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  const wo = (x) => kl((x - view.x0 - view.w / 2) / view.w * 1.7, -0.8, 0.8); // Ort im Stereobild
  let klWelt = null, klWeltNr = -1, klTrommel = null, trommelLaut = 0;
  const WELTTON = ["goliath.wind", "goliath.meer", "goliath.stille"];
  function kulissenAus() { klWelt?.stop?.(); klTrommel?.stop?.(); klWelt = klTrommel = null; klWeltNr = -1; trommelLaut = 0; }
  function kulissenTakt(S) {
    if (state.demo || state.phase === "bereit" || state.stumm) return;
    if (S.koloss !== klWeltNr && state.phase !== "ende") { klWelt?.stop?.(); klWeltNr = S.koloss; klWelt = klang()?.kulisse?.(WELTTON[S.koloss], { laut: 0.5 }) || null; }
    // Die Trommeln: fern, solange er steht, mit jeder Höhe und jedem Kern näher, still beim Zusammenbruch
    if (!klTrommel) klTrommel = klang()?.kulisse?.("goliath.trommel", { laut: 0 }) || null;
    const soll = S.aus || state.phase === "ende" || S.phase === "fall" ? 0 : S.phase !== "klettern" ? 0.25 : 0.45 + 0.5 * kl(-S.hoechst / 2700) + 0.1 * Math.min(3, S.nr) + (S.beben ? 0.2 : 0);
    if (Math.abs(soll - trommelLaut) > 0.02) { trommelLaut = soll; klTrommel?.laut?.(soll); }
  }

  // ---------------------------------------------------------------------------
  // Die Gelenke: aus einem Punkt der Vorlage wird ein Ort in der Welt. Dieselbe
  // Rechnung steht im Schattierer (KNOCHEN) – sie müssen gleich bleiben.
  // Die Haltung rechnet in Schritten der Vorlage; RUCK macht daraus Weltpunkte.
  // ---------------------------------------------------------------------------
  const RUCK = 1 / 1.55, TIEFE = 118, FLUCHT = 1500, OBEN = kern.KOLOSSE.map((q) => q.oben), KERNTIEFE = [[0.55, 0.56, 0.85, 0.78, 0.94], [0.64, 0.64, 0.86, 0.75, 0.97], [0.66, 0.67, 0.79, 0.86, 0.82]];
  const drehe = (x, y, w) => { const c = Math.cos(w), s = Math.sin(w); return [c * x - s * y, s * x + c * y]; };
  // P: [x, y, roll, mass], [gier, nick, atem, kopfgier], [kopfroll, kopfnick, armL, armR], [unterarmL, unterarmR, fallL, fallR], [schwanken, puls, nah, zeit]
  function knochen(art, lx, ly, d, P, teil = 0) {
    let x = lx, y = ly, z = (d - 0.5) * TIEFE;
    if (art === 0) {
      const oben = sanft(430, 60, ly); x *= 1 + 0.011 * P[6] * oben; y -= 5 * P[6] * oben;
      const k = sanft(1.55, 0.72, Math.hypot(lx / 66, (ly - 62) / 88));
      if (k > 0) { let hx = x, hy = y - 130, hz = z; [hx, hz] = drehe(hx, hz, P[7]); [hy, hz] = drehe(hy, hz, P[9]); [hx, hy] = drehe(hx, hy, P[8]); x = misch(x, hx, k); y = misch(y, hy + 130, k); z = misch(z, hz, k); }
      const s = lx < 0 ? -1 : 1, gr = misch(128, 143, sanft(225, 262, ly)), a = teil ? 1 : sanft(gr - misch(22, 8, sanft(225, 262, ly)), gr + misch(20, 8, sanft(225, 262, ly)), Math.abs(lx)) * misch(0.3, 1, sanft(70, 235, ly)) * sanft(400, 362, ly), w = s < 0 ? P[10] : P[11];
      if (teil) { const f = s < 0 ? P[12] : P[13], fall = s < 0 ? P[14] : P[15]; const [fx, fy] = drehe(x - s * 220.5, y - 322, f); x = s * 220.5 + fx; y = 322 + fy; z += 60 * Math.min(1, Math.abs(f)); y += fall; }
      const [ax, ay] = drehe(x - s * 187, y - 175, w); x = misch(x, s * 187 + ax, a); y = misch(y, 175 + ay, a);
    } else if (art === 1) {
      const u = kl(1 - ly / 900), pu = P[17] * sanft(250, 80, ly); x *= 1 + 0.03 * pu; y += (ly - 230) * 0.045 * pu; x += Math.sin(ly * 0.0062 - P[19] * 0.9) * 13 * u * P[16];
      const k = sanft(520, 300, ly); if (k > 0) { let hx = x, hz = z, hy = y - 430; [hx, hz] = drehe(hx, hz, P[7] * k); [hy, hz] = drehe(hy, hz, P[9] * k); [hx, hy] = drehe(hx, hy, P[8] * k); x = hx; y = hy + 430; z = hz; }
      const s = lx < 0 ? -1 : 1, a = sanft(140, 225, Math.abs(lx)) * sanft(350, 470, ly); if (a > 0) { const [ax, ay] = drehe(x - s * 175, y - 400, (s < 0 ? P[10] : P[11]) * a); x = s * 175 + ax; y = 400 + ay; }
    } else {
      const s = lx < 0 ? -1 : 1, b = Math.abs(lx);
      // Zwei Armpaare. Das Gewicht wächst mit dem Abstand vom Gelenk: So dreht sich der Arm ein, ohne sich zu falten; die Kristalle der Schulter bleiben stehen.
      const tief = sanft(-16, 26, ly - 345 - (b - 120) * 0.62), oa = sanft(14, 92, Math.hypot(b - 112, ly - 322)) * sanft(108, 136, b) * Math.max(sanft(270, 338, ly), sanft(190, 226, b)) * (1 - tief);
      const ua = sanft(10, 100, Math.hypot(b - 108, ly - 352)) * sanft(-10, 24, b - 112 - Math.max(0, ly - 430) * 0.3) * sanft(690, 660, ly) * tief, a = oa + ua;
      if (oa > 0) { const [ax, ay] = drehe(x - s * 112, y - 322, (s < 0 ? P[10] : P[11]) * oa); x = s * 112 + ax; y = 322 + ay; } if (ua > 0) { const [ax, ay] = drehe(x - s * 108, y - 352, (s < 0 ? P[12] : P[13]) * ua); x = s * 108 + ax; y = 352 + ay; }
      const rock = sanft(500, 860, ly) * (1 - a); x *= 1 + 0.05 * P[6] * rock; x += Math.sin(P[19] * 1.1 + ly * 0.006) * 11 * rock * P[16];
      const k = sanft(1.35, 0.7, Math.hypot(lx / 62, (ly - 180) / 82)); if (k > 0) { let hx = x, hz = z, hy = y - 250; [hx, hz] = drehe(hx, hz, P[7] * k); [hx, hy] = drehe(hx, hy, P[8] * k); x = hx; y = hy + 250; z = hz; }
    }
    // Der ganze Koloss um seine Hüfte
    y -= 420; [x, z] = drehe(x, z, P[4]); [y, z] = drehe(y, z, P[5]); [x, y] = drehe(x, y, P[2]);
    const q = P[3] * FLUCHT / (FLUCHT - z - P[18]); return [x * q, 420 + y * q, z];
  }
  const platz = (k) => PLATZ[k], PLATZ = kern.KOLOSSE.map((q) => ({ m: q.mass, y0: -(880 - q.oben) * q.mass }));
  function ortSicht(k, px, py, tief, P = pose.P) { // ein Punkt der Vorlage, dort wo er gerade wirklich zu sehen ist
    const L = platz(k), [x, y] = knochen(k, px - 328.5, py - OBEN[k], tief, P); return [(P[0] * RUCK + x) * L.m, L.y0 + (P[1] * RUCK + y) * L.m];
  }
  const kernSicht = (S, i, P = pose.P) => ortSicht(S.koloss, ...kern.KOLOSSE[S.koloss].kerne[i], KERNTIEFE[S.koloss][i], P);
  const AUGEN = [[306.3, 108.3, 352, 107.7], [265.5, 333, 391.7, 333], [282.3, 202.7, 374.7, 202.7]]; // in der Vorlage
  // Wie gereizt er gerade aussieht, 0 bis 1: weich nachgezogen, je höher der Kletterer kommt
  let grimm = 0, atemzug = 0;

  // --- Die Haltung: Federn, die auf das reagieren, was geschieht --------------
  const GELENKE = ["x", "y", "roll", "mass", "gier", "nick", "atem", "kgier", "kroll", "knick", "armL", "armR", "uaL", "uaR", "faL", "faR", "schwank", "puls", "nah"];
  const pose = { P: new Float32Array(20), ist: {}, v: {}, soll: {}, blick: 0, blickY: 0 };
  const FEDER = { x: [70, 9], y: [60, 9], roll: [46, 5.5], mass: [90, 14], gier: [40, 6.5], nick: [44, 6.5], kgier: [26, 8], kroll: [34, 7], knick: [34, 8], armL: [40, 8], armR: [40, 8], uaL: [46, 10], uaR: [46, 10], nah: [80, 13] };
  function poseNeu() { for (const g of GELENKE) { pose.ist[g] = g === "mass" ? 1 : 0; pose.v[g] = 0; pose.soll[g] = pose.ist[g]; } GELENKE.forEach((g, i) => { pose.P[i] = pose.ist[g]; }); }
  poseNeu();
  function stoss(g, v) { pose.v[g] += v * (ruhig() ? 0.35 : 1); }
  // Damit der Körper unter den Händen stillhält, wird die ganze Figur so verschoben,
  // dass genau die Stelle beim Kletterer ruht. Weiter weg wiegt und atmet er.
  function stillhalten(S) {
    const a = 1 - weich(blick.weit); if (a <= 0) return; const k = S.koloss, L = platz(k), px = S.x / L.m + 328.5, py = S.y / L.m + 880, [x, y] = ortSicht(k, px, py, 0.72); pose.P[0] -= (x - S.x) / L.m / RUCK * a; pose.P[1] -= (y - S.y) / L.m / RUCK * a;
  }
  function poseTakt(dt, S) {
    const t = state.zeit, s = pose.soll, k = S.koloss, still = ruhig() ? 0.4 : 1, n = 1 - weich(blick.weit); for (const g of GELENKE) s[g] = g === "mass" ? 1 : 0;
    const zornig = S.phase === "klettern" ? kl(kern.wild(S) / 9 + (S.beben ? 0.35 : 0)) : 0; grimm += (zornig - grimm) * Math.min(1, dt * (zornig > grimm ? 2.2 : 3)); atemzug += dt * (1.25 + 2.6 * grimm); const at = Math.sin(atemzug); pose.ist.atem = at; pose.ist.schwank = still; pose.ist.puls = Math.sin(t * 1.7) * 0.8 + (Math.sin(t * 1.7 + 1.2) > 0.6 ? 0.4 : 0);
    // Er schaut zum Kletterer: hinunter, solange der unten hängt
    const seite = kl(S.x / 500, -1, 1), tief = kl(-S.y / 2800); pose.blick += (seite - pose.blick) * Math.min(1, dt * 2.4); pose.blickY += ((1 - tief) - pose.blickY) * Math.min(1, dt * 2); const q = 1 - 0.72 * n; s.kgier = (pose.blick * -0.3 + 0.05 * Math.sin(t * 0.37)) * q; s.knick = (-0.05 - 0.13 * pose.blickY) * q; s.kroll = (pose.blick * 0.05 + 0.02 * Math.sin(t * 0.7)) * q;
    s.gier = (-0.05 * pose.blick + 0.035 * Math.sin(t * 0.43)) * (1 - 0.6 * n); s.roll = 0.012 * Math.sin(t * 0.51) * (1 - 0.7 * n); s.y = (k === 2 ? 15 : k === 1 ? 7 : 3) * Math.sin(t * (k === 2 ? 0.95 : 0.8)); s.x = (k === 1 ? 14 : 5) * Math.sin(t * 0.33);
    if (k === 0) { s.armL = 0.035 * Math.sin(t * 0.9) + 0.02; s.armR = -0.035 * Math.sin(t * 0.9 + 0.6) - 0.02; s.uaL = -0.05 * Math.sin(t * 0.8 + 0.4); s.uaR = 0.05 * Math.sin(t * 0.8 + 1.1); }
    else if (k === 1) { const f = Math.sin(t * 1.15); s.armL = 0.16 + 0.17 * f; s.armR = -0.16 - 0.17 * f; }
    else { s.armL = 0.07 * Math.sin(t * 1.05); s.armR = -0.07 * Math.sin(t * 1.05 + 0.5); s.uaL = 0.09 * Math.sin(t * 0.85 + 1); s.uaR = -0.09 * Math.sin(t * 0.85 + 1.6); }
    if (grimm > 0.01) { s.knick -= 0.12 * grimm * q; s.armL += 0.12 * grimm; s.armR -= 0.12 * grimm; }
    // Er holt aus: Der Arm auf der Seite, von der die Hand kommt, fährt hoch
    const H = S.hieb; if (H && H.a !== "blitz") { const a = sanft(0, 0.7, H.t / H.warn) * (1 - sanft(0.3, 1, (H.t - H.warn) / H.d)); if (H.seite < 0) { s.armL += (k === 1 ? 0.5 : 0.75) * a; s.uaL += (k === 2 ? 0.6 : 0.5) * a; } else { s.armR -= (k === 1 ? 0.5 : 0.75) * a; s.uaR -= (k === 2 ? 0.6 : 0.5) * a; } s.kroll += H.seite * -0.05 * a; }
    // Er schüttelt sich: erst ein Zittern, dann wirft er sich hin und her
    const B = S.beben; if (B && !state.endet) { const u = kl(B.t / B.warn), z = still * (B.an ? 1 : 0.35 * u); s.x += wirr(16) * z; s.y += wirr(8) * z; if (B.an) { s.roll += 0.04 * Math.sin(B.t * 15) * still; s.gier += 0.16 * Math.sin(B.t * 13) * still; s.armL += 0.5 * Math.sin(B.t * 11) + 0.35; s.armR += 0.5 * Math.sin(B.t * 12 + 1) - 0.35; s.kroll += 0.14 * Math.sin(B.t * 16); } else s.nick -= 0.05 * u; }
    if (S.phase === "auf") aufPose(S, s); else if (S.phase === "fall") fallPose(S, s);
    const hart = B?.an ? 6 : 1; for (const g in FEDER) { const [f, d] = FEDER[g]; const m = Math.min(4, Math.ceil(dt / 0.012)); for (let i = 0; i < m; i += 1) { const h = dt / m; pose.v[g] += ((s[g] - pose.ist[g]) * f * hart - pose.v[g] * d * Math.sqrt(hart)) * h; pose.ist[g] += pose.v[g] * h; } }
    pose.ist.faL = s.faL; pose.ist.faR = s.faR; GELENKE.forEach((g, i) => { pose.P[i] = pose.ist[g]; }); pose.P[19] = t; stillhalten(S);
  }
  // Der nächste steht schon auf, während der letzte noch im Staub versinkt: zuerst
  // als Schatten im Dunst (ahnen), dann selbst. t zählt ab da, wo er sich zu heben beginnt.
  const VORHER = 60;
  const nochUnten = (k, t) => (k === 2 ? 0 : (k === 1 ? 1340 : 1300) * (1 - kl(t / (VORHER + 78))) ** 2.3);
  function aufPose(S, s) {
    if (!S.nr) return; const u = S.seit / K.AUF, seit = S.seit / 2; if (S.koloss === 2) { s.y -= 60 * (1 - sanft(0, 1, u)); return; }
    pose.ist.y = nochUnten(S.koloss, VORHER + seit); pose.v.y = 0; s.y = pose.ist.y; s.nick += -0.16 * (1 - u); s.armL -= 0.2 * (1 - u); s.armR += 0.2 * (1 - u);
  }
  function fallPose(S, s) {
    const t = S.seit / 2, k = S.koloss, r = ruhig() ? 0.3 : 1; if (k === 2) { s.x += (zufaellig() - 0.5) * 26 * sanft(0, 64, t) * r; s.armL += 0.5 * sanft(0, 50, t); s.armR -= 0.5 * sanft(0, 50, t); s.uaL += 0.5 * sanft(0, 50, t); s.uaR -= 0.5 * sanft(0, 50, t); return; }
    const u = sanft(0, 60, t), z = Math.max(0, t - 74) / 84; s.x += (zufaellig() - 0.5) * 24 * (1 - z) * r; s.knick -= 0.25 * u; s.nick += 0.1 * u;
    if (k === 0) { s.faL = 5.2 * Math.max(0, t - 40) ** 1.5 / 9; s.faR = 5.2 * Math.max(0, t - 66) ** 1.5 / 9; s.uaL += t > 40 ? 0.9 : 0; s.uaR -= t > 66 ? 0.9 : 0; s.armL += 0.35 * u; s.armR -= 0.5 * u; s.roll += 0.24 * z * z; s.x += 130 * z * z; }
    else { s.roll -= 0.6 * z * z; s.x -= 240 * z * z; s.armL += 0.5 * u; s.armR -= 0.5 * u; }
    const sinkt = 1000 * z * z; pose.ist.y = Math.max(pose.ist.y, sinkt); s.y = sinkt;
  }

  // ---------------------------------------------------------------------------
  // Schattierer
  // ---------------------------------------------------------------------------
  const KOPF = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n";
  const RAUSCH = "float nz(vec2 p){ return texture(uNo,p).r; } float fb(vec2 p){ return texture(uNo,p).r*.55+texture(uNo,p*2.13+.31).g*.3+texture(uNo,p*4.37+.7).b*.15; }\n";
  const VS_VOLL = "out vec2 vU; void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vU=e; gl_Position=vec4(e*2.-1.,0,1); }";

  // Himmel, und noch einmal davor: Wolken, in denen der Koloss steht, oder das Wasser
  const FS_HIMMEL = `in vec2 vU; out vec4 aus; uniform sampler2D uT,uNo; uniform vec4 uA,uB; /* Ausschnitt x0 y0 w h · Bild x y w h */ uniform vec4 uC; /* Horizont v, Linie (Welt), Art, vorn */ uniform vec4 uD; /* Zeit, Blitz, Runde, Welle */ uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform vec4 uTa; /* Taille des Kolosses x, Breite, Gischt, Rand der Wolken */
${RAUSCH}
vec3 fluss(vec2 u,vec2 r,float t){ float a=fract(t),b=fract(t+.5); vec3 p=texture(uT,u+r*(a-.5)).rgb,q=texture(uT,u+r*(b-.5)).rgb; return mix(p,q,abs(a*2.-1.)); }
void main(){ vec2 w=uA.xy+vec2(vU.x,1.-vU.y)*uA.zw; vec2 u=(w-uB.xy)/uB.zw; float art=uC.z,t=uD.x; bool vorn=uC.w>.5; float unten=(u.y-uC.x)/(1.-uC.x); float deckt=1.;
  if(vorn){ float n=fb(vec2(w.x*.0011+t*.006,w.y*.0021-t*.002)),n2=fb(vec2(w.x*.0032-t*.011,w.y*.005+2.)); 
    if(art<.5){ float z=(w.y-uC.y)*uTa.w; deckt=max(smoothstep(-10.,84.,z+(n-.5)*340.+(n2-.5)*180.),smoothstep(30.,118.,z+(n2-.5)*190.)); if(deckt<.004) discard; u.y+=.012*n; }
    else { float h=sin(w.x*.012+t*1.3)*5.+sin(w.x*.031-t*2.1)*3.+(n2-.5)*20.; deckt=smoothstep(0.,16.,w.y-uC.y+h); if(deckt<.004) discard; }
  }
  vec3 c; vec2 stau=vec2(nz(u*1.7+t*.004)-.5,nz(u*1.9+.4-t*.003)-.5);
  if(unten<0.){ float s=art<.5?.010:art<1.5?.022:.007; c=fluss(u,vec2(s,s*.25)+stau*s*1.6,t*(art<1.5&&art>.5?.045:.028)); if(uD.z>.5&&art<.5){ float a=smoothstep(.05,.3,c.g-c.r*.8); u.x+=(nz(vec2(u.x*1.4+t*.02,.3))-.5)*.02*a; c=mix(c,texture(uT,u).rgb*(1.+.35*sin(u.x*40.+t*1.3+stau.x*30.)*a),a); } c+=c*uD.y*(1.2+1.5*smoothstep(.45,.9,c.b)); }
  else if(art<.5){ float k=.010+.035*unten; c=fluss(u,vec2(k,.12*k)+stau*k*.45,t*.05); }
  else if(art<1.5){ float d=1./(.12+unten); vec2 p=vec2((u.x-.5)*d*uB.z/uB.w,d); float w1=fb(vec2(p.x*.35+t*.02,p.y*.5+t*.06)),w2=fb(vec2(p.x*.7-t*.03,p.y*.9+t*.09)); float s1=nz(vec2(p.x*.045+t*.006,p.y*.09+t*.017)),s2=nz(vec2(p.x*.06-t*.008+.5,p.y*.12+t*.021)); vec2 v=u+vec2((s1-.5)*.030,(s2-.5)*.026)*(.12+unten); c=fluss(v,vec2(.020,.006)*(.25+unten),t*.13).rgb; float g=smoothstep(.58,.9,w1*.6+w2*.5); c+=c*g*.7+c*uD.y; if(vorn){ float b=abs(w.x-uTa.x)/uTa.y,y=w.y-uC.y; float s=smoothstep(1.25,.8,b)*smoothstep(70.,0.,y)*smoothstep(.42,.7,w2+uTa.z*.5); c+=vec3(.75,.88,.95)*s*(.4+uTa.z); } }
  else { float d=1./(.05+unten); vec2 v=u+vec2(nz(vec2((u.x-.5)*d*1.3,d*.8+t*.09))-.5,0.)*.012*(1.-unten)+vec2(0.,(nz(vec2((u.x-.5)*d*.8+t*.05,d))-.5)*.014); c=texture(uT,v).rgb; if(uD.w>0.) c+=uD.w*.12*sin(length((w-vec2(uTa.x,uC.y))*vec2(1.,3.))*.05-t*9.); }
  float m=dot(c,vec3(.3,.5,.2)); for(int i=0;i<6;i++){ float nah=smoothstep(-.06,.16,unten); vec2 q=(w-uL[i].xy)*vec2(1.,1.+.7*nah); float r=length(q)/uL[i].z; float a=uL[i].w*exp(-r*r*2.2)*(.3+.7*nah); c+=uLf[i]*a*(.08+m*.85)*max(vec3(0.),1.-c*(art>.5&&art<1.5?.3:.82)); if(art>.5&&unten>0.){ float sx=(w.x-uL[i].x+(nz(vec2(w.y*.013,t*.3+float(i)))-.5)*60.)/(uL[i].z*.16); c+=uLf[i]*uL[i].w*exp(-sx*sx)*.35*smoothstep(1.,.1,unten)*step(uL[i].y,uC.y+400.); } }
  aus=vec4(c*deckt,deckt); }`;

  const KNOCHEN = `uniform vec4 uP[5]; uniform int uArt,uTeil; const float TIEFE=${TIEFE.toFixed(1)},FLUCHT=${FLUCHT.toFixed(1)};
vec2 dr(vec2 a,float w){ float c=cos(w),s=sin(w); return vec2(c*a.x-s*a.y,s*a.x+c*a.y); }
vec3 gelenke(vec2 l,float d){ vec3 q=vec3(l,(d-.5)*TIEFE); float s=l.x<0.?-1.:1.,b=abs(l.x);
 if(uArt==0){ float oben=smoothstep(430.,60.,l.y); q.x*=1.+.011*uP[1].z*oben; q.y-=5.*uP[1].z*oben;
  float k=smoothstep(1.55,.72,length(vec2(l.x/66.,(l.y-62.)/88.))); vec3 h=q-vec3(0.,130.,0.); h.xz=dr(h.xz,uP[1].w); h.yz=dr(h.yz,uP[2].y); h.xy=dr(h.xy,uP[2].x); q=mix(q,h+vec3(0.,130.,0.),k);
  float un=smoothstep(225.,262.,l.y),gr=mix(128.,143.,un),a=uTeil>0?1.:smoothstep(gr-mix(22.,8.,un),gr+mix(20.,8.,un),b)*mix(.3,1.,smoothstep(70.,235.,l.y))*smoothstep(400.,362.,l.y),w=s<0.?uP[2].z:uP[2].w;
  if(uTeil>0){ float f=s<0.?uP[3].x:uP[3].y; q.xy=vec2(s*220.5,322.)+dr(q.xy-vec2(s*220.5,322.),f); q.z+=60.*min(1.,abs(f)); q.y+=s<0.?uP[3].z:uP[3].w; }
  q.xy=mix(q.xy,vec2(s*187.,175.)+dr(q.xy-vec2(s*187.,175.),w),a); }
 else if(uArt==1){ float u=clamp(1.-l.y/900.,0.,1.),pu=uP[4].y*smoothstep(250.,80.,l.y); q.x*=1.+.03*pu; q.y+=(l.y-230.)*.045*pu; q.x+=sin(l.y*.0062-uP[4].w*.9)*13.*u*uP[4].x;
  float k=smoothstep(520.,300.,l.y); vec3 h=q-vec3(0.,430.,0.); h.xz=dr(h.xz,uP[1].w*k); h.yz=dr(h.yz,uP[2].y*k); h.xy=dr(h.xy,uP[2].x*k); q=h+vec3(0.,430.,0.);
  float a=smoothstep(140.,225.,b)*smoothstep(350.,470.,l.y); q.xy=vec2(s*175.,400.)+dr(q.xy-vec2(s*175.,400.),(s<0.?uP[2].z:uP[2].w)*a); }
 else { float tief=smoothstep(-16.,26.,l.y-345.-(b-120.)*.62),oa=smoothstep(14.,92.,length(vec2(b-112.,l.y-322.)))*smoothstep(108.,136.,b)*max(smoothstep(270.,338.,l.y),smoothstep(190.,226.,b))*(1.-tief);
  float ua=smoothstep(10.,100.,length(vec2(b-108.,l.y-352.)))*smoothstep(-10.,24.,b-112.-max(0.,l.y-430.)*.3)*smoothstep(690.,660.,l.y)*tief,a=oa+ua; vec2 g1=vec2(s*112.,322.),g2=vec2(s*108.,352.); q.xy=g1+dr(q.xy-g1,(s<0.?uP[2].z:uP[2].w)*oa); q.xy=g2+dr(q.xy-g2,(s<0.?uP[3].x:uP[3].y)*ua); float rock=smoothstep(500.,860.,l.y)*(1.-a); q.x*=1.+.05*uP[1].z*rock; q.x+=sin(uP[4].w*1.1+l.y*.006)*11.*rock*uP[4].x;
  float k=smoothstep(1.35,.7,length(vec2(l.x/62.,(l.y-180.)/82.))); vec3 h=q-vec3(0.,250.,0.); h.xz=dr(h.xz,uP[1].w*k); h.xy=dr(h.xy,uP[2].x*k); q=h+vec3(0.,250.,0.); }
 return q; }
vec3 ganz(vec3 q){ q.y-=420.; q.xz=dr(q.xz,uP[1].x); q.yz=dr(q.yz,uP[1].y); q.xy=dr(q.xy,uP[0].z); float f=uP[0].w*FLUCHT/(FLUCHT-q.z-uP[4].z); return vec3(q.x*f,420.+q.y*f,q.z); }
`;
  const VS_FIGUR = `layout(location=0) in vec2 aU; uniform sampler2D uN; uniform vec4 uK,uF; /* Kamera · Mass, y0, Scheitel, Spiegellinie */ ${KNOCHEN}
out vec2 vU,vL; out vec3 vW; void main(){ vU=aU; vL=vec2(aU.x*657.-328.5,aU.y*880.-uF.z); float d=textureLod(uN,aU,0.).b; vec3 q=ganz(gelenke(vL,d)); vW=vec3((uP[0].x*${RUCK.toFixed(6)}+q.x)*uF.x,uF.y+(uP[0].y*${RUCK.toFixed(6)}+q.y)*uF.x,q.z*uF.x); vec2 w=vW.xy; if(uF.w>0.){ w.y=2.*uF.w-w.y; float q0=uF.x/1.55,tf=(w.y-uF.w)/q0; w.x+=(sin(tf*.075-uP[4].w*2.6)*7.+sin(tf*.19+uP[4].w*3.4)*3.)*q0*clamp(tf/90.,0.,1.)*(uArt==1?1.6:.35); } gl_Position=vec4((w.x-uK.x)*uK.z-1.,1.-(w.y-uK.y)*uK.w,0.,1.); }`;
  const FS_FIGUR = `in vec2 vU,vL; in vec3 vW; out vec4 aus; uniform sampler2D uH,uX,uN,uNo; uniform vec4 uF; uniform int uArt,uTeil; uniform vec4 uKe[5]; /* Ort, Bruchweite, Hitze */ uniform vec4 uKg[5]; /* Scheibe, Glut, –, – */ uniform vec4 uS; /* Schaden, Zeit, Dunst, Blitz */ uniform vec3 uDf,uGl,uTon; uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform float uLinie,uNah;
${RAUSCH}
float rund2(float a,float b){ float h=max(16.-abs(a-b),0.)/16.; return min(a,b)-h*h*4.; } // zwei Flächen mit gerundeter Kehle
void main(){ float deck=1.; if(uArt==0){ float x=328.5-abs(vL.x),y=vL.y+uF.z; bool arm=x<166.&&y<694.; float g=x<62.?336.:x<66.?mix(336.,358.,(x-62.)/4.):x<100.?mix(358.,388.,(x-66.)/34.):390.; float sch=length(vec2(x-108.,y-355.)); if(uTeil==0){ if(arm) deck=smoothstep(4.,-2.,rund2(y-g,sch-37.)); } else { if(!arm||(uTeil==1)!=(vL.x<0.)) discard; deck=smoothstep(3.,-3.,rund2(g-9.-y,sch-37.)); } if(deck<.004) discard; }
  vec4 h=texture(uH,vU); if(h.a<.004&&uF.w<=0.) discard; vec4 x=texture(uX,vU); float n=nz(vL*.006),n2=nz(vL*.021+.4),m=0.,rand=0.,glut=0.;
  for(int i=0;i<5;i++){ float d=length(vL-uKe[i].xy); if(uKe[i].z>0.){ float e=d+(n-.5)*70.+(n2-.5)*34.; float q=smoothstep(uKe[i].z,uKe[i].z-7.,e); m=max(m,q); rand=max(rand,uKe[i].w*smoothstep(26.,0.,abs(e-uKe[i].z))); } float r=d/uKg[i].x; glut+=(uKg[i].y-1.)*smoothstep(1.35,.55,r)*(1.-m); }
  m=max(m,smoothstep(1.-uS.x,1.03-uS.x,n*.62+n2*.38+.06)*step(.001,uS.x));
  vec4 c=mix(h,x,m); c.rgb*=c.a; if(uNah>0.) c.rgb*=1.+uNah*((nz(vL*.043)-.5)*.30+(nz(vL*.117+.3)-.5)*.26+(nz(vL*vec2(.31,.23))-.5)*.16); c.rgb*=max(.12,1.+glut); c.rgb+=c.a*uGl*max(0.,glut)*.22;
  vec3 N=texture(uN,vU).rgb; vec3 no=vec3(N.r*2.-1.,1.-N.g*2.,0.); no.z=sqrt(max(.05,1.-dot(no.xy,no.xy)));
  vec3 li=vec3(0.); for(int i=0;i<6;i++){ vec3 d=vec3(uL[i].xy-vW.xy,uL[i].z*.42-vW.z); float r=length(d)/uL[i].z; float a=uL[i].w/(1.+7.*r*r)*smoothstep(1.7,.5,r); float k=max(0.,dot(no,normalize(d))); li+=uLf[i]*a*(k*1.5+pow(k,14.)*1.6); }
  c.rgb=c.rgb*uTon+c.rgb*li*1.5+c.a*li*.05; c.rgb+=c.a*uGl*rand*1.9;
  float dun=uS.z*(.55+.45*smoothstep(uLinie-270.*uF.x,uLinie,vW.y))+.38*smoothstep(uLinie-130.*uF.x,uLinie+40.*uF.x,vW.y)*step(uF.w,0.)*step(float(uArt),.5); c.rgb=mix(c.rgb,uDf*c.a,clamp(dun,0.,1.)); c.rgb=mix(c.rgb,vec3(1.,.96,.9)*c.a,uS.w);
  if(uF.w>0.){ if(vW.y>uLinie+6.) discard; float f=(vW.y-uLinie)/(360.*uF.x)+1.; c*=clamp(f*f,0.,1.)*(uArt==1?.34:.40)*(uArt==1?.55+.6*smoothstep(.35,.65,nz(vec2(vW.x*.003/uF.x+uS.y*.03,vW.y*.03/uF.x-uS.y*.12))):1.); } aus=c*deck; }`;

  // Scherben: Stücke des Bildes, die wegfliegen (beim Treffer) oder zu denen die Königin wird
  const VS_SCHERBE = `uniform vec4 uK,uF; uniform vec4 uQ; /* Mitte des Knalls (Vorlage), Zeit, Zelle */ uniform vec4 uR; /* Spalten, Art, Wucht, Saat */ uniform sampler2D uN; ${KNOCHEN}
flat out vec2 vZ; out vec2 vL; out float vH; float r1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uR.w)*43758.5453); }
void main(){ int sp=int(uR.x); vec2 z=vec2(float(gl_InstanceID%sp),float(gl_InstanceID/sp)); if(uR.y<.5) z-=floor(uR.x*.5); vec2 grund=uR.y<.5?floor(uQ.xy/uQ.w):vec2(floor(-328./uQ.w),0.); z+=grund; vZ=z; vec2 e=(vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.)*uQ.w*1.15; vec2 m=(z+.5)*uQ.w; vL=m+e;
 float a=r1(z),b=r1(z+7.1),c=r1(z+3.7),t=uQ.z; vec2 weg=m-uQ.xy; float w=length(weg)+1.; vec3 v; float fall=0.; vec3 dreh=vec3(a-.5,b-.5,c-.5)*9.;
 if(uR.y<.5){ v=vec3(weg/w*(190.+260.*a)*uR.z,500.+900.*b*b); fall=230.; } else { v=vec3(weg/w*(60.+190.*a)*uR.z,-120.+520.*b*b); fall=40.; dreh*=.45; }
 float d=textureLod(uN,vec2((m.x+328.5)/657.,(m.y+uF.z)/880.),0.).b; vec3 p=gelenke(m,d); vec2 q=dr(e,dreh.z*t); float ca=cos(dreh.x*t),cb=cos(dreh.y*t); q*=vec2(ca,cb); vH=.55+.45*ca*cb; p.xy+=q; p.z+=e.x*sin(dreh.x*t)+e.y*sin(dreh.y*t); p=ganz(p); p+=v*t; p.y+=fall*t*t; float s=1200./max(90.,1200.-p.z); if(p.z>1130.) s=0.;
 vec2 o=vec2((uP[0].x*${RUCK.toFixed(6)}+p.x)*uF.x,uF.y+(uP[0].y*${RUCK.toFixed(6)}+p.y)*uF.x); vec2 mi=vec2(uK.x+1./uK.z,uK.y+1./uK.w); o=mi+(o-mi)*s; gl_Position=vec4((o.x-uK.x)*uK.z-1.,1.-(o.y-uK.y)*uK.w,0.,1.); if(s==0.) gl_Position=vec4(2.,2.,0.,1.); }`;
  const FS_SCHERBE = `flat in vec2 vZ; in vec2 vL; in float vH; out vec4 aus; uniform sampler2D uH; uniform vec4 uF,uQ,uR; uniform vec3 uGl; uniform vec4 uS;
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
void main(){ vec2 p=vL/uQ.w,i=floor(p); float d1=9.,d2=9.; vec2 best=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y); float d=length(g+.15+.7*h2(g)-p); if(d<d1){ d2=d1; d1=d; best=g; } else if(d<d2) d2=d; } if(length(best-vZ)>.5) discard; if(uR.y<.5&&length((best+.5)*uQ.w-uQ.xy)>uR.x*.5*uQ.w*.92) discard;
 vec4 c=texture(uH,vec2((vL.x+328.5)/657.,(vL.y+uF.z)/880.)); if(c.a<.02) discard; c.rgb*=c.a; float k=smoothstep(.09,0.,d2-d1); c.rgb=c.rgb*(.35+1.1*vH)+c.a*uGl*k*uS.x+c.a*uS.y*k; c.rgb*=1.; aus=c*uS.w; }`;

  // Alles Kleine: Lichter, Kugeln, Linien, Strahl, Rauch, Filme, Brocken
  const VS_DING = `layout(location=0) in vec4 aA,aB,aC,aD; uniform vec4 uK; out vec2 vE; flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vE=e; vB=aB; vC=aC; vD=aD; vec2 w=aA.xy+e.x*aA.zw+e.y*aB.xy; gl_Position=vec4((w.x-uK.x)*uK.z-1.,1.-(w.y-uK.y)*uK.w,0.,1.); }`.replace("in vec4 aA,aB,aC,aD;", "in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD;");
  const FS_DING = `in vec2 vE; flat in vec4 vB,vC,vD; out vec4 aus; uniform sampler2D uNo,uFe,uSt,uSo,uTe,uGr,uFa,uFs,uSe; uniform float uZ;
${RAUSCH}
vec2 zelle(float i,float n){ return (vec2(mod(i,n),floor(i/n))+clamp(vE*.5+.5,.004,.996))/n; }
vec3 rampe(float h){ return vec3(smoothstep(.0,.42,h)*1.15,smoothstep(.22,.8,h)*.95,smoothstep(.55,1.05,h)*.9); }
void main(){ int a=int(vB.z+.5); float r=length(vE); vec4 c=vec4(0.);
 if(a==0){ if(r>1.) discard; float g=1.-r; c=vec4(vC.rgb*(g*g*(.35+.65*g)),vD.x*g*g); }
 else if(a==1){ float y=1.-abs(vE.y),x=1.-abs(vE.x); float g=y*y*x*smoothstep(-1.,.8,vE.x); c=vec4(mix(vC.rgb,vec3(1.,.95,.85),g*.5)*g*1.7,0.); }
 else if(a==2){ if(r>1.) discard; vec2 p=vE*.17+vec2(vB.w*.37,vB.w*.71); float n=fb(p+uZ*.004*vD.y),n2=fb(p+vec2(.018,.026)); float d=smoothstep(1.,.15,r+(n-.5)*1.5)*smoothstep(1.,.72,r); float l=clamp(.62+(n-n2)*7.,.2,1.5); c=vec4(vC.rgb*l*d,d*mix(1.,.15,vD.x)); }
 else if(a==3){ float R=r/.46,t=vD.y; vec3 w1=vC.rgb; if(R<1.){ float z=sqrt(1.-R*R); vec2 p=vE/.46/(1.+z); p=vec2(p.x*cos(vB.w)-p.y*sin(vB.w),p.x*sin(vB.w)+p.y*cos(vB.w)); float n=fb(p*.27+vec2(t*.11,vB.w)),n2=fb(p*.55-vec2(t*.09,.2)); float h; 
     if(vD.x<.5){ float ri=1.-abs(n*2.-1.)*2.2; h=.30+.75*clamp(ri,0.,1.)+.5*(n2-.4); h*=.72+.5*z; c.rgb=rampe(h)*1.25; c.rgb=mix(c.rgb,vec3(.16,.035,.02),smoothstep(.62,.38,n2)*.55*smoothstep(.0,.6,1.-ri)); }
     else if(vD.x<1.5){ float bl=smoothstep(.035,0.,abs(n-.5))+smoothstep(.03,0.,abs(n2-.52)); c.rgb=mix(vec3(.55,.28,.02),vec3(1.,.78,.25),z)*(.55+.7*n)+vec3(1.,.95,.8)*bl; }
     else { float f=floor(atan(p.y,p.x)*1.6+n*3.)+floor(n2*5.); f=fract(sin(f*37.7)*91.3); c.rgb=mix(vec3(.05,.45,.65),vec3(.65,1.,1.),f*.8+.2*z)+vec3(1.)*pow(z,6.)*.6; c.rgb+=.35*vec3(sin(f*20.),sin(f*20.+2.),sin(f*20.+4.))*(1.-z); }
     c.rgb+=w1*pow(1.-z,2.)*1.2; c.a=1.; } 
   float k=max(0.,R-.9); float n=fb(vE*.4+vec2(-t*.05,t*.33)+vB.w); float g=exp(-k*(3.4+n*2.2))*smoothstep(1.,.6,r); if(R>=1.){ c.rgb=w1*g*(1.05+.5*n); c.a=0.; } c*=vC.a; }
 else if(a==6){ if(r>1.) discard; float q=smoothstep(1.-vD.x,1.-vD.x*.35,r)*smoothstep(1.,1.-vD.x*.25,r); c=vec4(vC.rgb*q,q*vD.y); }
 else if(a==7){ float b=floor(vB.w); vec3 p=mix(texture(uFe,zelle(min(b,24.),5.)).rgb,texture(uFe,zelle(min(b+1.,24.),5.)).rgb,fract(vB.w)); float m=max(p.r,max(p.g,p.b)); float g=dot(p,vec3(.35,.52,.13)); vec3 ton=mix(p*1.32,vC.rgb*g*1.45+vec3(g*g*g*g*.3),vD.x); c=vec4(ton,smoothstep(.03,.26,m)*(1.-.3*vD.x))*vC.a; }
 else if(a==8){ float i=mod(vB.w,26.); i=i<13.?i:26.-i; float b=floor(i); vec4 p=mix(texture(uSt,zelle(b,4.)),texture(uSt,zelle(min(b+1.,13.),4.)),i-b); float g=dot(p.rgb,vec3(.33)); p.a*=smoothstep(1.,.58,length((vE-vec2(0.,.06))*vec2(1.02,1.16))); c=vec4(vC.rgb*(.35+1.05*g)*p.a,p.a)*vC.a; }
 else if(a==9){ float b=floor(vB.w); vec2 k=vec2(.5,1.); float m=mix(texture(uSo,zelle(min(b,15.),4.)*k).r,texture(uSo,zelle(min(b+1.,15.),4.)*k).r,fract(vB.w)); c=vec4(vC.rgb*smoothstep(0.,.8,m),smoothstep(0.,.7,m)*vD.x)*vC.a; }
 else if(a==10){ vec4 p=texture(uTe,(vec2(mod(vB.w,6.),floor(vB.w/6.))+clamp(vE*.5+.5,.01,.99))/6.); c=vec4(p.rgb*p.a*vC.rgb,p.a)*vC.a; }
 else if(a==16){ vec4 p=texture(uGr,mix(vD.xy,vD.zw,vE*.5+.5)); c=vec4(p.rgb*p.a*vC.rgb,p.a)*vC.a; }
 else if(a==19){ vec2 u=vE*.5+.5; u.y=mix(.564,.9965,u.y); vec4 p=texture(uFs,u); p.rgb*=vC.rgb; p.rgb+=p.rgb*vD.yzw*.8; c=vec4(p.rgb*p.a,p.a)*vC.a; }
 else if(a==14){ vec2 u=vE*.5+.5; float k=smoothstep(.72,1.,u.x)*smoothstep(.4,.2,u.y); u.y+=sin(u.x*30.-uZ*9.)*.012*k; vec4 p=texture(uFa,u); c=vec4(p.rgb*p.a*vC.rgb,p.a)*vC.a; }
 else if(a==21){ vec4 p=texture(uSe,vec2((vE.x*.5+.5)*vD.x+vD.y,vE.y*.5+.5)); c=vec4(p.rgb*vC.rgb,1.)*p.a*vC.a; }
 else if(a==22){ c=vec4(texture(uGr,mix(vD.xy,vD.zw,vE*.5+.5)).rgb*vC.rgb*vC.a,0.); }
 else if(a==15){ float b=floor(vB.w); vec2 k=vec2(.5,1.); vec3 p=mix(texture(uSo,zelle(min(b,15.),4.)*k+vec2(.5,0.)).rgb,texture(uSo,zelle(min(b+1.,15.),4.)*k+vec2(.5,0.)).rgb,fract(vB.w)); float m=max(p.r,p.g); c=vec4(vC.rgb*smoothstep(0.,.75,m),smoothstep(.05,.6,m)*vD.x)*vC.a*smoothstep(1.,.8,vE.y); }
 else if(a==17){ vec2 q=abs(vE); float g=max(0.,1.-r); float s=max(0.,1.-q.y*26.)*pow(max(0.,1.-q.x),2.)+max(0.,1.-q.x*30.)*pow(max(0.,1.-q.y*1.5),2.)*.6; c=vec4(vC.rgb*(g*g*g*.7+s)+vec3(1.)*s*.5,0.)*vC.a; }
 else if(a==18){ float x=vE.x*.5+.5,s=vB.w; float o=(nz(vec2(x*.23+s,.1+s))-.5)*1.5+(nz(vec2(x*.9+s,.6))-.5)*.6; o*=smoothstep(0.,.12,x)*mix(1.,smoothstep(1.,.88,x),vD.x); float y=abs(vE.y-o); c=vec4(vec3(1.)*exp(-y*90.)*1.6+vC.rgb*exp(-y*13.)*.8,0.)*vC.a; }
 aus=c; }`;

  const VS_ARM = "layout(location=0) in vec4 aA; uniform vec4 uK; out vec2 vU; out vec2 vN; out vec2 vW; layout(location=1) in vec2 aB; void main(){ vU=aA.zw; vN=aB; vW=aA.xy; gl_Position=vec4((aA.x-uK.x)*uK.z-1.,1.-(aA.y-uK.y)*uK.w,0.,1.); }";
  const FS_ARM = `in vec2 vU,vN,vW; out vec4 aus; uniform sampler2D uT; uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform vec4 uS; /* Helle, Glut, Dunst, Wasser */ uniform vec3 uDf;
void main(){ vec4 c=texture(uT,vU); if(c.a<.01) discard; vec3 li=vec3(0.); float h=(vU.y-.5)*2.; vec3 no=normalize(vec3(vN*h,.75)); for(int i=0;i<6;i++){ vec3 d=vec3(uL[i].xy-vW,uL[i].z*.35); float r=length(d)/uL[i].z; li+=uLf[i]*uL[i].w/(1.+7.*r*r)*smoothstep(1.7,.5,r)*max(0.,dot(no,normalize(d)))*1.6; }
 float leucht=smoothstep(.25,.6,c.g-c.r); vec3 q=c.rgb*uS.x*(.55+.45*no.z)+c.rgb*li*1.4+c.rgb*leucht*uS.y; q=mix(q,uDf,uS.z); aus=vec4(q*c.a,c.a)*smoothstep(uS.w+34.,uS.w-6.,vW.y); }`;

  const VS_NETZ = "layout(location=0) in vec4 aA; layout(location=1) in vec2 aB; uniform vec4 uK; out vec2 vU,vB,vW; void main(){ vU=aA.zw; vB=aB; vW=aA.xy; gl_Position=vec4((aA.x-uK.x)*uK.z-1.,1.-(aA.y-uK.y)*uK.w,0.,1.); }";
  const FS_NETZ = `in vec2 vU,vB,vW; out vec4 aus; uniform sampler2D uT; uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform vec3 uTon; uniform vec4 uS; /* Grundlicht, Deckung, –, – */
void main(){ vec4 c=texture(uT,vU); float a=c.a*vB.y*uS.y; if(a<.004) discard; vec3 li=vec3(0.); for(int i=0;i<6;i++){ float r=length(uL[i].xy-vW)/uL[i].z; li+=uLf[i]*uL[i].w/(1.+7.*r*r)*smoothstep(1.7,.4,r); } vec3 q=c.rgb*uTon*vB.x*uS.x+c.rgb*li*.9+li*.03; aus=vec4(q*a,a); }`;
  const FS_HELL = "in vec2 vU; out vec4 aus; uniform sampler2D uT; uniform vec2 uE; uniform float uS; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 c=texture(uT,vU+uE*(vec2(i&1,i>>1)*2.-1.)).rgb; float m=max(c.r,max(c.g,c.b)); s+=c*smoothstep(uS,uS+.45,m)*m; } aus=vec4(s*.25,1.); }";
  const FS_WEICH = "in vec2 vU; out vec4 aus; uniform sampler2D uT; uniform vec2 uE; void main(){ vec3 s=texture(uT,vU).rgb*.204; s+=(texture(uT,vU+uE*1.407).rgb+texture(uT,vU-uE*1.407).rgb)*.304; s+=(texture(uT,vU+uE*3.294).rgb+texture(uT,vU-uE*3.294).rgb)*.094; aus=vec4(s,1.); }";
  const FS_SCHLUSS = `in vec2 vU; out vec4 aus; uniform sampler2D uT,uW1,uW2,uNo; uniform vec4 uA; /* Seitenverhältnis, Zeit, Nebel, Regen */ uniform vec4 uB; /* Blitz, Farbsaum, Grau, Leuchten */ uniform vec4 uQ[3]; /* Stosswellen */ uniform vec3 uNf; uniform vec4 uC; /* Tropfen, – */ uniform sampler2D uSi; uniform vec4 uSo,uSw,uSp,uAu; /* der nächste im Dunst: Ort, Ausschnitt, Stärke · Augen · Blitz · Linie, Augenorte */ uniform vec3 uAf;
${RAUSCH}
void main(){ vec2 u=vU,v=vec2(u.x*uA.x,u.y); for(int i=0;i<3;i++){ if(uQ[i].w==0.) continue; vec2 d=v-uQ[i].xy; float l=length(d),k=(l-uQ[i].z)/.07; u-=vec2(d.x/uA.x,d.y)/max(l,.001)*min(uQ[i].w,1.6)*exp(-k*k)*.021*smoothstep(.04,.2,uQ[i].z)*smoothstep(.02,.12,l); }
 if(uC.x>0.){ vec2 g=vec2(vU.x*uA.x,vU.y)*7.; vec2 i=floor(g); float n=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5); vec2 q=fract(g)-.5-(vec2(n,fract(n*17.))-.5)*.5; q.y*=.8; float t=smoothstep(.02+.2*n*uC.x,0.,length(q))*step(.45,n); u+=q*t*.35; }
 vec3 c=texture(uT,u).rgb; if(uB.y>0.){ vec2 e=(vU-.5)*uB.y; c.r=texture(uT,u+e).r; c.b=texture(uT,u-e).b; }
 vec3 l=texture(uW1,vU).rgb*.6+texture(uW2,vU).rgb*.75; c+=l*uB.w*(1.-min(c,1.)*.45); 
 if(uA.w>0.){ vec2 p=vec2(vU.x*uA.x+vU.y*.13,vU.y); float s=0.; for(int i=0;i<2;i++){ float z=1.+float(i)*.9; float w=nz(vec2(p.x*8.5*z+float(i)*.37,p.y*.16*z+uA.y*(1.5+.4*float(i)))); s+=smoothstep(.62,.9,w)*(.8-.3*float(i)); } c+=vec3(.55,.66,.78)*s*uA.w*(.12+.5*dot(c,vec3(.33))); }
 if(uA.z>0.){ float n=fb(vec2(vU.x*uA.x*.33+uA.y*.02,vU.y*.4-uA.y*.035)); float f=clamp(uA.z*2.1-(1.-n)*1.15+ (1.-vU.y)*.25*uA.z,0.,1.); f=mix(f,1.,smoothstep(.86,1.,uA.z)); vec3 nb=uNf*(.72+.48*n);
  if(uSp.x>0.){ vec2 w=uSw.xy+vec2(vU.x,1.-vU.y)*uSw.zw,p=vec2((w.x-uSo.x)/uSo.z+328.5,(w.y-uSo.y)/uSo.z+uSo.w),q=p/vec2(657.,880.); float da=0.,su=0.; for(int i=0;i<19;i++){ float r=sqrt(float(i)/19.),a=float(i)*2.4; vec2 o=q+vec2(cos(a),sin(a))*r*vec2(26./657.,26./880.),in2=smoothstep(vec2(0.),vec2(.02),o)*smoothstep(vec2(0.),vec2(.02),1.-o); float g=1.-.7*r; da+=textureLod(uSi,o,3.4).a*in2.x*in2.y*g; su+=g; } da=smoothstep(.04,.96,da/su); da*=1.-smoothstep(-90.,110.,(w.y-uSp.w)/uSo.z*1.55+(n-.5)*160.); vec2 z=(p-vec2(328.5,300.))/vec2(420.,380.); nb+=uNf*uSp.z*exp(-dot(z,z))*(1.25-dot(uNf,vec3(.3,.55,.15))); nb=mix(nb,uNf*(.24+.26*n),da*uSp.x*(.5+.62*n)); vec2 a=p-uAu.xy,b=p-uAu.zw; float e=min(dot(a,a),dot(b,b)); nb+=uAf*uSp.y*(exp(-e/34.)*1.6+exp(-e/420.)*.55); }
  c=mix(c,nb,f); }
 float vi=length((vU-.5)*vec2(.95,1.)); c*=1.-.34*smoothstep(.42,.86,vi); c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.94,.97,1.05),uB.z); c+=uB.x*vec3(1.,.97,.9); c=c/(1.+max(vec3(0.),c-.82)*.62); aus=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.); }`;

  // ---------------------------------------------------------------------------
  // Grafikkarte: Programme, Bilder, Zwischenbilder
  // ---------------------------------------------------------------------------
  const PROG = {}, TX = new Map();
  const PLAN = { himmel: [VS_VOLL, FS_HIMMEL], figur: [VS_FIGUR, FS_FIGUR], scherbe: [VS_SCHERBE, FS_SCHERBE], ding: [VS_DING, FS_DING], arm: [VS_ARM, FS_ARM], netz: [VS_NETZ, FS_NETZ], hell: [VS_VOLL, FS_HELL], weich: [VS_VOLL, FS_WEICH], schluss: [VS_VOLL, FS_SCHLUSS] };
  function programm(vs, fs, name) {
    const p = gl.createProgram(); for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(art); gl.shaderSource(s, KOPF + q); gl.compileShader(s); gl.attachShader(p, s); p.teile = [...(p.teile || []), s]; }
    gl.linkProgram(p); return { p, name, u: {} };
  }
  function fertig(P) { // erst nach allen Übersetzungen fragen – so übersetzt der Browser nebeneinander
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error(`${P.name}: ${P.p.teile.map((s) => gl.getShaderInfoLog(s)).join("\n")} ${gl.getProgramInfoLog(P.p)}`);
    const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i += 1) { const e = gl.getActiveUniform(P.p, i), name = e.name.replace("[0]", ""); P.u[name] = gl.getUniformLocation(P.p, e.name); }
    for (const s of P.p.teile) gl.deleteShader(s);
  }
  let P = null; function nimm(name) { P = PROG[name]; gl.useProgram(P.p); return P; }
  const u4 = (n, a, b, c, d) => { if (P.u[n]) gl.uniform4f(P.u[n], a, b, c, d); }, u3 = (n, f) => { if (P.u[n]) gl.uniform3f(P.u[n], f[0], f[1], f[2]); }, u2 = (n, a, b) => { if (P.u[n]) gl.uniform2f(P.u[n], a, b); }, u1 = (n, a) => { if (P.u[n]) gl.uniform1f(P.u[n], a); }, ui = (n, a) => { if (P.u[n]) gl.uniform1i(P.u[n], a); };
  function bild(n, platzNr, t) { if (!P.u[n]) return; gl.activeTexture(gl.TEXTURE0 + platzNr); gl.bindTexture(gl.TEXTURE_2D, t || TX.get("leer")); gl.uniform1i(P.u[n], platzNr); }
  function textur(quelle, { w = 0, h = 0, stufen = true, um = false, art = "lin" } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (quelle && quelle.length !== undefined) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, quelle); else if (quelle) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (stufen) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, art === "lin" ? gl.LINEAR : gl.NEAREST);
    const r = um ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r); return t;
  }
  function rauschBild(n = 256) { // vier Kanäle Wertrauschen, nahtlos
    const d = new Uint8Array(n * n * 4); let s = 7; const r = () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
    for (let k = 0; k < 4; k += 1) { const f = new Float32Array(n * n); let amp = 1, sum = 0; for (let g = 8; g <= 128; g *= 2) { const q = Float32Array.from({ length: g * g }, r); for (let y = 0; y < n; y += 1) { const fy = y / n * g, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * g, b = ((y0 + 1) % g) * g; for (let x = 0; x < n; x += 1) { const fx = x / n * g, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % g; f[y * n + x] += amp * ((q[a + x0] * (1 - sx) + q[a + x1] * sx) * (1 - sy) + (q[b + x0] * (1 - sx) + q[b + x1] * sx) * sy); } } sum += amp; amp *= 0.55; } let lo = 9, hi = -9; for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < n * n; i += 1) d[i * 4 + k] = 255 * (f[i] - lo) / (hi - lo); }
    return textur(d, { w: n, h: n, um: true });
  }
  // Beim Klettern füllt ein kleines Stück des Kolosses das ganze Bild: Dafür braucht es ihn immer in der grossen Fassung.
  let grossErlaubt = false, nahErlaubt = false; const FIGUREN = ["titan", "leviathan", "koenigin"];
  const GROSS = new Set(["titan", "titan-k", "leviathan", "leviathan-k", "koenigin", "koenigin-k", ...["titan", "leviathan", "koenigin", "titan2", "leviathan2", "koenigin2"].flatMap((n) => [`himmel-${n}-quer`, `himmel-${n}-hoch`])]);
  const laufend = new Map();
  function lade(name) {
    if (TX.has(name)) return Promise.resolve(); if (laufend.has(name)) return laufend.get(name);
    const g = GROSS.has(name) && (grossErlaubt || nahErlaubt && FIGUREN.includes(name)); // fertige Bilder kommen einzeln auf die Karte, damit im Spiel nichts stockt
    const p = (async () => { for (const datei of g ? [`${name}-g`, name] : [name, name]) { try { const a = await fetch(`${ORT}${datei}.webp${STAND}`); if (!a.ok) continue; const b = await createImageBitmap(await a.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); await new Promise((r) => { warteschlange.push(() => { if (!gl.isContextLost()) TX.set(name, textur(b, { stufen: !name.startsWith("fx-"), um: name === "seil" })); b.close?.(); r(); }); if (state.phase !== "spiel" || !frame) { while (warteschlange.length) warteschlange.shift()(); } }); return; } catch { /* zweiter Versuch */ } } })();
    laufend.set(name, p); p.then(() => laufend.delete(name)); return p;
  }
  const warteschlange = [];
  const welt = (nr) => FIGUREN[nr % 3], himmelName = (nr, hoch = view.hoch) => `himmel-${welt(nr)}${Math.floor(nr / 3) % 2 ? 2 : ""}-${hoch ? "hoch" : "quer"}`;
  const figurBilder = (k) => [welt(k), `${welt(k)}-k`, `${welt(k)}-n`], handBilder = (k) => (k % 3 === 1 ? ["tentakel"] : [`hand-${welt(k)}-l`, `hand-${welt(k)}-r`]);
  const NETZ_B = 84, NETZ_H = 112; let netz = null, netzLeer = null, dingVao = null, dingBuf = null, armVao = null, armBuf = null, nVao = null, nBuf = null;
  function bauen() {
    TX.set("leer", textur(new Uint8Array([0, 0, 0, 0]), { w: 1, h: 1, stufen: false })); TX.set("rausch", rauschBild());
    const p = [], ix = []; for (let y = 0; y <= NETZ_H; y += 1) for (let x = 0; x <= NETZ_B; x += 1) p.push(x / NETZ_B, y / NETZ_H); for (let y = 0; y < NETZ_H; y += 1) for (let x = 0; x < NETZ_B; x += 1) { const a = y * (NETZ_B + 1) + x; ix.push(a, a + 1, a + NETZ_B + 1, a + 1, a + NETZ_B + 2, a + NETZ_B + 1); }
    netz = { vao: gl.createVertexArray(), n: ix.length }; gl.bindVertexArray(netz.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    netzLeer = gl.createVertexArray();
    dingVao = gl.createVertexArray(); dingBuf = gl.createBuffer(); gl.bindVertexArray(dingVao); gl.bindBuffer(gl.ARRAY_BUFFER, dingBuf); gl.bufferData(gl.ARRAY_BUFFER, DING_MAX * 64, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i += 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); }
    armVao = gl.createVertexArray(); armBuf = gl.createBuffer(); gl.bindVertexArray(armVao); gl.bindBuffer(gl.ARRAY_BUFFER, armBuf); gl.bufferData(gl.ARRAY_BUFFER, ARM_N * 2 * 24, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    nVao = gl.createVertexArray(); nBuf = gl.createBuffer(); gl.bindVertexArray(nVao); gl.bindBuffer(gl.ARRAY_BUFFER, nBuf); gl.bufferData(gl.ARRAY_BUFFER, NETZ_MAX * 24, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); gl.bindVertexArray(null);
  }
  function flaeche(w, h) { const t = textur(null, { w, h, stufen: false }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h }; }
  const wegF = (F) => { if (F) { gl.deleteTexture(F.t); gl.deleteFramebuffer(F.f); } };
  let FF = null; // Zwischenbilder in Bildschirmgrösse
  function flaechen(w, h) { if (FF && FF.w === w && FF.h === h) return; if (FF) for (const k of ["bild", "a1", "b1", "a2", "b2"]) wegF(FF[k]); const q = (n) => [Math.max(2, Math.round(w / n)), Math.max(2, Math.round(h / n))]; FF = { w, h, bild: flaeche(w, h), a1: flaeche(...q(4)), b1: flaeche(...q(4)), a2: flaeche(...q(12)), b2: flaeche(...q(12)) }; }
  const auf = (F) => { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, F ? F.w : canvas.width, F ? F.h : canvas.height); };
  const voll = () => { gl.bindVertexArray(netzLeer); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  // Griffe und Haken liegen in einem Bogen (griffe.webp), im Licht des jeweiligen Himmels gerechnet. Oben je Koloss der
  // Griff, darunter nur sein Leuchten, rechts der Teil, der vor dem Haken liegt; unten je Koloss der Haken in acht
  // Ansichten, zusammen eine Vierteldrehung um den Schaft (mehr braucht es nicht: Er hat vier Krallen).
  const UV = {}; { const z = (n, x, y, b, h) => { UV[n] = [(x + 1) / 1024, (y + 1) / 1024, (x + b - 1) / 1024, (y + h - 1) / 1024]; }; for (let k = 0; k < 3; k += 1) { z(`griff${k}`, k * 256, 0, 256, 256); z(`glut${k}`, k * 256, 256, 256, 256); z(`vorn${k}`, 768, k * 128, 256, 128); for (let i = 0; i < 8; i += 1) z(`haken${k}${i}`, i * 128, 512 + k * 168, 128, 168); } }

  // ---------------------------------------------------------------------------
  // Was fliegt, brennt und leuchtet (nur fürs Bild; der Kern weiss nichts davon)
  // ---------------------------------------------------------------------------
  const DING_MAX = 640, ARM_N = 40;
  const liste = (max) => ({ f: new Float32Array(16 * max), n: 0, max });
  const listen = { hinten: liste(120), kern: liste(200), mitte: liste(460), held: liste(240), vorn: liste(DING_MAX) };
  // Ein Ding: Mitte, halbe Achse nach rechts (ax, ay) und nach unten (bx, by), Art, Kennzahl, Farbe, Zusatz
  function setz(l, x, y, ax, ay, bx, by, art, zahl, f, a = 1, p = 0, q = 0, r = 0, s = 0) { const L = listen[l]; if (L.n >= L.max) return; const o = L.n * 16, d = L.f; L.n += 1; d[o] = x; d[o + 1] = y; d[o + 2] = ax; d[o + 3] = ay; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = art; d[o + 7] = zahl; d[o + 8] = f[0]; d[o + 9] = f[1]; d[o + 10] = f[2]; d[o + 11] = a; d[o + 12] = p; d[o + 13] = q; d[o + 14] = r; d[o + 15] = s; }
  const rund = (l, x, y, r, art, zahl, f, a, p, q, w = 0) => { const c = Math.cos(w) * r, s = Math.sin(w) * r; setz(l, x, y, c, s, -s, c, art, zahl, f, a, p, q); };
  const A = { GLOW: 0, FUNKE: 1, RAUCH: 2, KUGEL: 3, RING: 6, FEUER: 7, STAUB: 8, STOSS: 9, TEIL: 10, FAHNE: 14, SAEULE: 15, GLIED: 16, STERN: 17, BLITZ: 18, FELS: 19, SEIL: 21, SCHEIN: 22 };

  // Farben je Koloss: Kern, Glut in Rissen, Geschoss, Dunst je Runde
  const FARBE = [
    { kern: [1, 0.3, 0.16], glut: [1, 0.42, 0.12], kugel: [1, 0.36, 0.1], dunst: [[0.78, 0.72, 0.66], [0.13, 0.19, 0.33]], ton: [[1, 1, 1], [0.62, 0.74, 1.0]], staub: [[0.98, 0.83, 0.72], [0.3, 0.37, 0.54]], nebel: [[0.97, 0.86, 0.76], [0.2, 0.27, 0.45]] },
    { kern: [1, 0.72, 0.24], glut: [0.45, 0.75, 1], kugel: [1, 0.66, 0.2], dunst: [[0.16, 0.21, 0.3], [0.32, 0.07, 0.05]], ton: [[1.05, 1.08, 1.15], [1.12, 0.78, 0.74]], staub: [[0.7, 0.82, 0.92], [0.75, 0.4, 0.34]], nebel: [[0.42, 0.52, 0.62], [0.36, 0.08, 0.06]] },
    { kern: [0.3, 0.92, 1], glut: [0.75, 0.97, 1], kugel: [0.3, 0.88, 1], dunst: [[0.83, 0.84, 0.95], [0.1, 0.09, 0.2]], ton: [[1, 1, 1], [0.72, 0.7, 0.95]], staub: [[1, 0.92, 0.98], [0.6, 0.45, 0.8]], nebel: [[1, 0.98, 1], [0.32, 0.24, 0.5]] },
  ];
  const GOLD = [1, 0.76, 0.3], WARM = [1, 0.86, 0.62];
  const runde2 = (S) => Math.floor(S.nr / 3) % 2;
  const farbe = (S) => FARBE[S.koloss];
  const RADIUS = [[27, 27, 31, 27, 18], [24, 24, 25, 22, 23], [17, 17, 17, 17, 17]]; // Kernscheiben in der Vorlage
  // Zwei Masse: gr() ist ein Tausendachtzigstel des Bildes, wie weit die Kamera auch weg ist; am(k) gehört zum Koloss.
  const gr = () => view.h / 1080, am = (k) => RUCK * platz(k).m;

  const kamera = { x: 0, y: 0, zoom: 1, beben: 0, saum: 0, blitz: 0, grau: 0, nebel: 0, tropfen: 0, wetter: 0, wellen: 0 };
  const teilchen = [], filme = [], brocken = [], lichter = [], wellen = [], scherben = [], blitze = [];
  function alleWeg() { for (const l of [teilchen, filme, brocken, lichter, wellen, scherben, blitze]) l.length = 0; }
  const beben = (s) => { if (!ruhig()) kamera.beben = Math.min(34, Math.max(kamera.beben, s)); };
  function teil(o) { if (state.stumm) return; if (teilchen.length > 330) teilchen.shift(); teilchen.push({ t: 0, d: 1, vx: 0, vy: 0, g: 0, brems: 0, r: 10, r2: null, w: 0, vw: 0, a: 1, f: [1, 1, 1], l: "vorn", art: A.GLOW, ...o }); }
  function film(o) { if (!state.stumm) filme.push({ t: 0, d: 0.9, n: 25, b0: 0, w: 0, f: [1, 1, 1], a: 1, l: "mitte", farbig: 0, ...o }); }
  function licht(x, y, r, f, i, d) { if (!state.stumm) lichter.push({ x, y, r, f, i, d, t: 0 }); }
  function welle(x, y, st, v = 1.1) { if (!state.stumm && !ruhig()) { wellen.push({ x, y, r: 0.02, st, v }); if (wellen.length > 3) wellen.shift(); } }
  // v, g und r in Tausendachtzigsteln des Bildes
  function funken(x, y, n, v, f, o = {}) { const m = o.m || gr(); for (let i = 0; i < n; i += 1) { const w = o.w === undefined ? zufaellig() * TAU : o.w + wirr(o.breit ?? 0.6), s = v * m * (0.3 + zufaellig()); teil({ art: A.FUNKE, x, y, vx: Math.cos(w) * s, vy: Math.sin(w) * s, g: (o.g ?? 420) * m, brems: 1.4, d: 0.35 + zufaellig() * (o.d ?? 0.7), r: (o.r ?? 3) * m * (0.6 + zufaellig()), f, l: o.l || "vorn", m }); } }
  function rauch(x, y, n, r, f, o = {}) { const m = o.m || gr(); for (let i = 0; i < n; i += 1) teil({ art: A.RAUCH, x: x + wirr(r * 0.7), y: y + wirr(r * 0.5), vx: (wirr(o.v ?? 40) + (o.vx ?? 0)) * m, vy: ((o.vy ?? -30) + wirr(20)) * m, brems: 0.8, d: (o.d ?? 1.6) * (0.7 + zufaellig() * 0.6), r: r * (0.5 + zufaellig() * 0.5), r2: r * (1.6 + zufaellig()), w: zufaellig() * 6, vw: wirr(0.5), a: o.a ?? 0.6, f, l: o.l || "mitte" }); }
  function wegbrechen(x, y, k, n, wucht = 1, m = gr()) { // grosse Brocken fliegen auf dich zu
    for (let i = 0; i < n; i += 1) { const w = zufaellig() * TAU, v = (150 + 330 * zufaellig()) * wucht * m; brocken.push({ x: x + Math.cos(w) * 30 * m, y: y + Math.sin(w) * 30 * m, z: 0, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 170 * m, vz: (330 + 900 * zufaellig()) * wucht, g: 520 * m, w: zufaellig() * 6, vw: wirr(5), kipp: zufaellig() * 6, vk: 2 + zufaellig() * 6, r: (26 + 34 * zufaellig()) * m, zelle: ZELLEN[k] + Math.floor(zufaellig() * 3) + 6 * Math.floor(zufaellig() * 3), t: 0 }); } while (brocken.length > 46) brocken.shift();
  }
  const ZELLEN = [0, 3, 18]; // wo im Bogen teile.webp die Brocken eines Kolosses anfangen: je 3 × 3
  function kernBruch(S, i, stark = 1) { const F = kern.KOLOSSE[S.koloss], [px, py] = F.kerne[i]; if (state.stumm) return; scherben.push({ k: S.koloss, x: px - 328.5, y: py - F.oben, t: 0, d: 1.5, wucht: stark, P: Float32Array.from(pose.P), saat: zufaellig() * 99 }); }
  function knall(x, y, r, S, o = {}) {
    const k = S.koloss, f = farbe(S), m = r / 110; film({ art: A.FEUER, x, y, r, b0: 3, n: 22, w: zufaellig() * TAU, d: o.d ?? 0.95, farbig: k === 0 ? 0 : k === 1 ? 0.65 : 0.92, f: k === 1 ? [0.3, 0.52, 0.8] : k === 2 ? [0.9, 0.45, 0.75] : [1, 1, 1], l: o.l || "mitte", a: 1 }); licht(x, y, r * 2.8, f.glut, 2.2, 0.5);
    teil({ art: A.STERN, x, y, r: r * 2.4, r2: r * 0.6, d: 0.22, f: f.kern, a: 1.2 }); funken(x, y, o.n ?? 26, 550, k === 0 ? [1, 0.62, 0.25] : f.glut, { l: "vorn", d: 0.9, m });
    if (k !== 2) rauch(x, y, 5, r * 0.5, k ? [0.16, 0.17, 0.24] : [0.2, 0.17, 0.16], { a: 0.7, d: 2.2, vy: -55, m });
  }

  // --- Zahlen, Namen und Hinweise: Schrift aus der Seite, damit sie überall gleich scharf ist ---
  // Jede Zahl steigt beim Vergehen um gut eine Zeile. Ihr ganzer Weg muss frei sein, sonst rückt sie zur nächsten freien Stelle.
  const zahlen = [];
  function zahl(text, x, y, gross, gold = false, art = "") {
    if (state.stumm || state.demo || !feld) return; const e = shell.el("div", `gol-zahl${gross ? " gol-gross" : ""}${gold ? " gol-gold" : ""}${art}`, text); feld.append(e);
    const b = e.offsetWidth * 0.56 + 6, h = e.offsetHeight, x0 = kl((x - view.x0) * view.p, Math.min(b, view.cssW / 2), Math.max(view.cssW / 2, view.cssW - b)), oben = view.frei + h * 1.6, unten = view.cssH - h, y0 = kl((y - view.y0) * view.p, oben, unten);
    for (let i = zahlen.length - 1; i >= 0; i -= 1) if (!zahlen[i].e.isConnected) zahlen.splice(i, 1);
    const frei = (Y) => Y >= oben && Y <= unten && !zahlen.some((z) => Math.abs(z.x - x0) < z.b + b && Y - h * 1.75 < z.y + z.h * 0.65 && Y + h * 0.65 > z.y - z.h * 1.75);
    let Y = y0; for (let i = 1; i < 60 && !frei(Y); i += 1) Y = y0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * h * 0.4; if (!frei(Y)) { e.remove(); return; }
    zahlen.push({ e, x: x0, y: Y, b, h }); e.style.left = `${x0}px`; e.style.top = `${Y}px`; e.addEventListener("animationend", () => e.remove()); window.setTimeout(() => e.remove(), 2600);
  }
  const NAMEN = ["Titan", "Leviathan", "Kristallkönigin"], MAL = ["", "", "doppelt", "dreifach", "vierfach", "fünffach", "sechsfach"];
  function nameZeigen(S) {
    if (!nameEl || state.stumm || state.demo) return; const r = kern.runde(S); nameEl.replaceChildren(NAMEN[S.koloss]); if (r > 1 && S.koloss === 0) nameEl.append(shell.el("small", "", `Runde ${r}: Alles zählt ${MAL[r] || `${r}-fach`}`));
    nameEl.style.setProperty("--n", String(NAMEN[S.koloss].length)); nameEl.classList.remove("gol-an"); void nameEl.offsetWidth; nameEl.classList.add("gol-an");
  }
  // Der Satz unten: solange er steht, was zu tun ist; wenn der Koloss bebt, dass man hält. Danach weiss man es.
  let ratEl = null, ratText = "", wegEl = null, tempoEl = null, wegStand = "", bebenMal = 0, zuege = 0, malStand = 0, balken = -1;
  function anzeigeTakt(S) {
    const da = state.phase === "spiel" && !state.endet && !state.autopilot, spielt = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet, klettert = spielt && S.phase === "klettern"; if (!ratEl) return;
    const rat = !da ? "" : S.phase === "steht" && S.seit > 270 ? "Drück auf den Koloss" : S.beben && bebenMal <= 3 ? "Gedrückt halten!" : S.phase === "klettern" && S.nr === 0 && zuege < 2 ? "Drück auf einen Griff" : ""; if (rat !== ratText) { ratText = rat; if (rat) ratEl.textContent = rat; ratEl.classList.toggle("gol-an", Boolean(rat)); ratEl.classList.toggle("gol-jetzt", rat === "Gedrückt halten!"); }
    // Am Rand: wie weit bis zum Auge, wo die Kerne sitzen, und wie viel das Tempo gerade alles zählen lässt
    wegEl.classList.toggle("gol-an", klettert); tempoEl.classList.toggle("gol-an", klettert); if (!klettert) return;
    const F = kern.KOLOSSE[S.koloss], auge = kern.kernOrt(S, 4)[1], hoch = kl(S.y / auge), stand = `${S.koloss}${S.kerne.map(Number).join("")}`; if (stand !== wegStand) { wegStand = stand; F.kerne.forEach((q, i) => { const e = wegEl.children[i]; e.style.bottom = `${(kern.kernOrt(S, i)[1] / auge * 100).toFixed(1)}%`; e.classList.toggle("gol-weg-aus", !S.kerne[i]); }); }
    wegEl.lastChild.style.bottom = `${(hoch * 100).toFixed(1)}%`; const m = kern.mal(S), t = `×${m}`; if (malStand !== m) { tempoEl.children[0].textContent = t; if (m > malStand && malStand) { tempoEl.classList.remove("gol-mehr"); void tempoEl.offsetWidth; tempoEl.classList.add("gol-mehr"); if (m === K.MAL) ton("goliath.doppel", { laut: 0.4 }, 4000); } malStand = m; }
    const b = Math.round(kl(S.schwung / (K.MAL - 1)) * 100); if (b !== balken) { balken = b; tempoEl.style.setProperty("--t", String(b / 100)); }
  }

  // Sitzt neben dem Bild noch ein ganzer Kern, zeigt am Rand ein Pfeil hin, mit den Punkten, die er bringt.
  let dortEl = [];
  function dortTakt(S) {
    const da = state.phase === "spiel" && !state.endet && !state.demo && S.phase === "klettern";
    dortEl.forEach((e, n) => {
      const s = n ? 1 : -1; let y = 0, nah = 1e9; if (da) for (let i = 0; i < 4; i += 1) { if (!S.kerne[i]) continue; const [a, b] = kernSicht(S, i), weg = Math.abs(b - S.y); if ((s < 0 ? view.x0 - a : a - view.x0 - view.w) > 120 && b > view.y0 - 160 && b < view.y0 + view.h && weg < nah) { nah = weg; y = b; } }
      const an = nah < 1e9; if (an) { const t = `+${K.KERN * kern.runde(S)}`; if (e.textContent !== t) e.textContent = t; e.style.transform = `translateY(${kl((y - view.y0) * view.p, Math.max(view.cssH * 0.3, view.frei + 84) + 14, view.cssH * 0.8).toFixed(1)}px)`; } if (e.classList.contains("gol-an") !== an) e.classList.toggle("gol-an", an);
    });
  }

  // --- Aus Ereignissen des Kerns werden Bilder und Töne ------------------------
  const bruch = [0, 0, 0, 0, 0], hitze = [0, 0, 0, 0, 0], glut = [1, 1, 1, 1, 1]; let schaden = 0, zielSchaden = 0, handAlt = null;
  const TREFFER = ["goliath.treffertitan", "goliath.trefferlevi", "goliath.trefferkristall"];
  function ereignisse(S) {
    for (const e of S.ereignis) {
      const f = farbe(S), k = S.koloss, g = e.griff, M = am(k);
      if (e.was === "anflug") { ton("goliath.leer", { laut: 0.55, hoehe: 1.1 }); ton("goliath.stoss", { laut: 0.4 }); kids()?.vibrate?.(10); nameEl?.classList.remove("gol-an"); }
      else if (e.was === "dran") { ton("goliath.prall", { laut: 0.4, hoehe: 1.1 }); kids()?.vibrate?.(8); }
      else if (e.was === "haken") { zuege += 1; seite.zuletzt = e.seite; puppe.phase = e.seite < 0 ? 0 : 0.5; ton("goliath.leer", { laut: 0.42, hoehe: 1.2 + 0.12 * zufaellig(), wo: 0.4 * e.seite }, 0); }
      else if (e.was === "leer") ton("goliath.leer", { laut: 0.28, hoehe: 0.75 });
      else if (e.was === "griff") { ton("goliath.prall", { laut: 0.34, hoehe: 1.18 + 0.06 * S.schwung + 0.08 * zufaellig(), wo: wo(g.x) }, 0); kids()?.vibrate?.(6); funken(g.x, g.y, 7, 380, WARM, { d: 0.4, r: 2.4 }); if (k === 0) rauch(g.x, g.y + 8, 1, 16, [0.5, 0.43, 0.37], { a: 0.35, d: 0.7, l: "held" }); }
      else if (e.was === "schwung") { ton("goliath.perfekt", { laut: 0.42, hoehe: 1.05 + 0.08 * zufaellig(), wo: wo(g.x) }, 0); teil({ art: A.RING, x: g.x, y: g.y, r: 14, r2: 92, d: 0.32, f: [1, 1, 1], a: 0.8 }); funken(S.x, S.y, 9, 520, WARM, { w: 1.57, breit: 0.7, d: 0.4 }); }
      else if (e.was === "geschuettelt") { ton("goliath.stoss", { laut: 0.5, hoehe: 1.2 }); kids()?.vibrate?.(40); }
      else if (e.was === "kern") {
        const [x, y] = kernSicht(S, e.kern), s = e.kern === 0 ? -1 : e.kern === 1 ? 1 : wirr(0.5); ton(TREFFER[k], { laut: 0.85, hoehe: 1.06 - 0.03 * e.kern, wo: wo(x) }); ton("goliath.bruellen", { laut: 0.4, hoehe: [1.1, 0.95, 1.6][k] }, 900); kids()?.vibrate?.([18, 30, 40]); beben(16); welle(x, y, 1, 0.95); if (!ruhig()) { kamera.blitz = Math.max(kamera.blitz, 0.1); kamera.saum = 0.006; } kamera.zoom = 1.018;
        kernBruch(S, e.kern, 0.7); knall(x, y, 34 * M, S, { n: 22 }); wegbrechen(x, y, k, 5, 0.8); hitze[e.kern] = 1; stoss("gier", -s * 1.5); stoss("roll", s * 0.5); stoss("nick", 0.8); stoss("knick", -1.6); if (e.kern === 0) stoss("armL", 4); if (e.kern === 1) stoss("armR", -4); zahl(`+${e.punkte}`, S.x, S.y - 190, true, true, " gol-lohn");
      }
      else if (e.was === "auge") {
        const [x, y] = kernSicht(S, 4); fallNr = 0; ton("goliath.ausgebrannt", { laut: 1 }); ton(TREFFER[k], { laut: 0.9 }); kids()?.vibrate?.([30, 40, 90]); beben(30); welle(x, y, 1.7, 0.8); if (!ruhig()) { kamera.blitz = 0.28; kamera.saum = 0.015; } kamera.zoom = 1.03; kernBruch(S, 4, 1.3); knall(x, y, 66 * M, S, { n: 46 }); wegbrechen(x, y, k, 12, 1.1); hitze[4] = 1; stoss("nick", 1.6); stoss("knick", -3);
        zahl(`+${e.punkte}`, x, y - 40, true, true, " gol-lohn");
      }
      else if (e.was === "laden") ton("goliath.laden", { laut: 0.55, hoehe: 0.95 + 0.1 * e.kern, wo: wo(kern.kernOrt(S, e.kern)[0]) }, 60);
      else if (e.was === "schuss") { const [x, y] = kernSicht(S, e.kern), zart = [1, 0.25, 0.6][k]; ton("goliath.wurf", { laut: 0.7, hoehe: [1, 1.12, 1.3][k] * (0.95 + zufaellig() * 0.1), wo: wo(x) }); teil({ art: A.STERN, x, y, r: 190, r2: 60, d: 0.2, f: f.kern, l: "mitte", a: zart }); teil({ art: A.RING, x, y, r: 16, r2: 130, d: 0.35, f: f.kern, a: 0.7, l: "mitte" }); funken(x, y, 9, 300, f.glut, { l: "mitte" }); licht(x, y, 380, f.kern, 1.4 * zart, 0.35); beben(3); }
      else if (e.was === "holtaus") { const H = e.hieb; if (H.a === "blitz") ton("goliath.donner", { laut: 0.32, hoehe: 1.6 }); else if (k === 1) ton("goliath.tentakel", { laut: 0.8, wo: H.seite * 0.4 }); else ton("goliath.arm", { laut: 0.75, hoehe: H.a === "wisch" ? 0.85 : 1, wo: H.seite * 0.4 }); }
      else if (e.was === "hieb") hiebBild(S, e.hieb);
      else if (e.was === "zittern") { bebenMal += 1; ton("goliath.aufstehen", { laut: 0.6, hoehe: 1.2 }); }
      else if (e.was === "beben") { ton("goliath.bruellen", { laut: 1, hoehe: [0.8, 0.68, 1.25][k] }, 900); kids()?.vibrate?.([60, 30, 60, 30, 60]); beben(18); for (let i = 0; i < 12; i += 1) broesel(view.x0 + view.w * zufaellig(), k); }
      else if (e.was === "auf") kolossDa(S);
      else if (e.was === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  function hiebBild(S, H) {
    const k = S.koloss, f = farbe(S); if (H.a === "wisch") { ton("goliath.stoss", { laut: 0.8, hoehe: 0.55 }); return; }
    if (H.a === "blitz") { ton("goliath.donner", { laut: 0.9 }); blitze.push({ x0: H.x + wirr(120), y0: view.y0 - 60, x1: H.x, y1: view.y0 + view.h + 80, t: 0, d: 0.26, s: zufaellig() * 9, dick: 0.13 }, { x0: H.x + wirr(60), y0: view.y0 - 60, x1: H.x + wirr(20), y1: view.y0 + view.h + 80, t: 0, d: 0.2, s: zufaellig() * 9, dick: 0.1 }); if (!ruhig()) kamera.wetter = 0.6; licht(H.x, H.y, 520, [0.7, 0.85, 1], 2, 0.35); beben(12); return; }
    ton("goliath.schlag", { laut: 1, hoehe: 0.8, wo: wo(H.x) }); ton(k === 1 ? "goliath.platsch" : k === 2 ? "goliath.riss" : "goliath.fern", { laut: 0.6 }); kids()?.vibrate?.([20, 20, 40]); beben(22); welle(H.x, H.y, 0.7, 1.2);
    film({ art: A.STAUB, x: H.x, y: H.y + 10, r: 150, r2: 250, n: 13, d: 0.8, l: "vorn", f: f.staub[runde2(S)], a: 0.6 }); funken(H.x, H.y, 22, 620, k === 2 ? [0.85, 0.97, 1] : WARM, { d: 0.6 }); wegbrechen(H.x, H.y, k, 3, 0.7); licht(H.x, H.y, 320, WARM, 0.8, 0.25);
  }
  // Bevor ein Brocken ins Bild kommt, rieselt es an der Stelle vom oberen Rand
  function broesel(x, k) { const c = [[0.42, 0.33, 0.27], [0.24, 0.34, 0.42], [0.72, 0.62, 0.86]][k], h = 0.7 + 0.6 * zufaellig(); teil({ art: A.TEIL, x: x + wirr(26), y: view.y0 - 12, vx: wirr(26), vy: 190 + 190 * zufaellig(), g: 620, d: 0.9, r: 4 + 6 * zufaellig(), w: zufaellig() * 6, vw: wirr(8), f: c.map((v) => v * h * 2), a: 1, zelle: ZELLEN[k] + Math.floor(zufaellig() * 3) + 6 * Math.floor(zufaellig() * 3), voll: true }); }

  // Wo der Koloss aus Wolken, Meer oder Salzsee ragt, in der Vorlage
  const LINIE = [834, 846, 878], linie = (S) => platz(S.koloss).y0 + (LINIE[S.koloss] - OBEN[S.koloss]) * platz(S.koloss).m;
  let meer = 0; // im Bild steigt das Meer mit dem Verfolger und fällt danach wieder

  // Ein Koloss tritt auf: alles Alte weg, Bilder der übernächsten Welt holen
  function kolossDa(S) {
    for (let i = 0; i < 5; i += 1) { bruch[i] = 0; hitze[i] = 0; glut[i] = 1; } schaden = zielSchaden = 0; for (const l of [scherben, teilchen, filme, brocken, wellen]) l.length = 0; blickNeu(S); meer = linie(S); puppe = neuerHeld(); wegStand = "";
    if (S.nr) { poseNeu(); if (S.koloss === 2) scherben.push({ k: 2, x: 0, y: 420, t: 1.55, d: 1.55, wucht: 0.8, P: Float32Array.from(pose.P), saat: 5, ganz: true, zurueck: true }); }
    if (!state.demo && !state.stumm) { nameZeigen(S); if (S.nr) ton("goliath.aufstehen", { laut: 0.8, hoehe: [1, 0.9, 1.3][S.koloss] }); welche(S.nr); }
  }
  function welche(nr) { // nachladen, was als Nächstes kommt; was länger nicht mehr kommt, geht von der Karte
    if (!gl) return; const n = (i) => [...figurBilder(i % 3), ...handBilder(i), himmelName(i)]; for (let i = 0; i <= 1; i += 1) for (const q of n(nr + i)) lade(q); lade("teile");
    const bleibt = new Set([...n(nr), ...n(nr + 1), ...(nr ? n(nr - 1) : [])]); for (const [q, t] of TX) if ((q.startsWith("himmel-") || FIGUREN.some((w) => q === w || q === `${w}-k`)) && !bleibt.has(q)) { gl.deleteTexture(t); TX.delete(q); }
  }
  function abgleichen(S) { // nach einem Sprung (Zuschauen): die Bilder auf den Stand bringen
    if (!S) return; alleWeg(); for (let i = 0; i < 5; i += 1) { bruch[i] = wunde(S, i); hitze[i] = 0; } schaden = zielSchaden = 0.075 * heilZahl(S); poseNeu(); blickNeu(S); meer = linie(S); puppe = neuerHeld(S.x, S.y); wegStand = ""; welche(S.nr);
  }
  const heilZahl = (S) => 5 - S.kerne.reduce((a, b) => a + b, 0), wunde = (S, i) => (S.kerne[i] ? 0 : 76); // wie viele Kerne tot sind; wie weit einer aufgebrochen ist

  // --- Tentakel: ein Strang aus 40 Gliedern, jedes hängt dem vorigen nach ------
  const armF = new Float32Array(ARM_N * 2 * 6), armP = Array.from({ length: ARM_N }, () => [0, 0]);
  function strang(x0, y0, x1, y1, bauch, dicke, zeit, locke, m) { // Kurve von der Wurzel zur Spitze
    const n = ARM_N; for (let i = 0; i < n; i += 1) { const u = i / (n - 1), q = 1 - u, cx = x0 + bauch, cy = y0 + (y1 - y0) * 0.62, dx = x1 + bauch * 0.75, dy = y1 + (y0 - y1) * 0.18; let x = q * q * q * x0 + 3 * q * q * u * cx + 3 * q * u * u * dx + u * u * u * x1, y = q * q * q * y0 + 3 * q * q * u * cy + 3 * q * u * u * dy + u * u * u * y1; const w = Math.sin(zeit * 2.1 - u * 7) * 17 * m * u * (1.2 - u) * 2; x += w; const l = u * u * locke; x += Math.cos(u * 9 + zeit) * l; y += Math.sin(u * 9 + zeit) * l * 0.6; armP[i][0] = x; armP[i][1] = y; }
    for (let i = 0; i < n; i += 1) { const u = i / (n - 1), a = armP[Math.max(0, i - 1)], b = armP[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, h = dicke * (1 - 0.1 * u), o = i * 12; for (let k = 0; k < 2; k += 1) { const s = k ? 1 : -1, p = o + k * 6; armF[p] = armP[i][0] + nx * h * s; armF[p + 1] = armP[i][1] + ny * h * s; armF[p + 2] = 0.2 + 0.79 * u; armF[p + 3] = k ? 1 : 0; armF[p + 4] = nx; armF[p + 5] = ny; } }
  }
  function zeichneStrang(hell, dunst, S, wasser) {
    nimm("arm"); u4("uK", ...KK); bild("uT", 0, TX.get("tentakel")); lichterSetzen(); u4("uS", hell, 0.55 + 0.25 * Math.sin(state.zeit * 2.4), dunst, wasser); u3("uDf", farbe(S).dunst[runde2(S)]); gl.bindVertexArray(armVao); gl.bindBuffer(gl.ARRAY_BUFFER, armBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, armF); gl.drawArrays(gl.TRIANGLE_STRIP, 0, ARM_N * 2);
  }
  function tentakelHinten(S) { // vier wiegen sich hinter dem Leviathan im Meer, zu sehen, solange die Kamera weit weg ist
    if (S.koloss !== 1 || !TX.has("tentakel") || blick.weit < 0.12) return; const m = am(1) * 0.95, y0 = linie(S) + 40 * m, t = state.zeit, steht = S.phase === "auf" ? sanft(0.35, 1, S.seit / K.AUF) : S.phase === "fall" ? 1 - sanft(40, 180, S.seit) : 1; if (!steht) return;
    for (let i = 0; i < 4; i += 1) { const s = i % 2 ? 1 : -1, x = s * (260 + 120 * (i >> 1)) * m; strang(x, y0, x + s * (40 + 60 * Math.sin(t * 0.6 + i * 2)) * m, y0 - (250 + 70 * (i >> 1) + 34 * Math.sin(t * 0.8 + i)) * m * steht, s * -60 * Math.sin(t * 0.5 + i * 1.7) * m, (34 - 7 * (i >> 1)) * m, t * 0.8 + i * 3, 40 * m, m); zeichneStrang(0.8, 0.34 + 0.12 * (i >> 1), S, linie(S) + 14 * m); }
  }

  // --- Seine Hand, wenn sie nach dir schlägt: Titan und Königin mit dem Arm aus ihrem Bild, der Leviathan mit einem Tentakel ---
  const HANDMASS = 657 / 1344 * 0.92;
  function handMalen(S) {
    const H = S.hieb; if (!H || H.a === "blitz") return; const k = S.koloss, m = platz(k).m * HANDMASS, s = H.seite;
    if (k === 1) {
      if (!TX.has("tentakel")) return; const t = state.zeit; let x, y, x0, y0, bauch;
      if (H.a === "schlag") { const u = kl((H.t - H.warn * 0.35) / (H.warn * 0.65)), e = u * u * u, zur = weich((H.t - H.warn - 0.2) / 0.3), q = 1 - e + zur; if (u <= 0) return; x0 = H.x + s * (view.w * 0.5 + 330); y0 = H.y - 120 - 260 * q; x = H.x + s * (20 + 330 * q); y = H.y + 6 - 430 * q; bauch = -s * 90 * q; }
      else { const [hx, hy] = kern.wischOrt(H), vor = weich(H.t / (H.warn * 0.7)), zur = weich((H.t - H.warn - H.d) / 0.15); x = hx; y = hy + 20 - (1 - vor) * 520 - zur * 420; x0 = H.x - (hx - H.x) * 0.25; y0 = Math.min(view.y0, hy - 700) - 260; bauch = -(hx - H.x) * 0.5; }
      strang(x0, y0, x, y, bauch, 74, t * 1.4, 30, 1.6); zeichneStrang(1.12, 0.02, S, 1e7); return;
    }
    const name = `hand-${welt(k)}-${s < 0 ? "l" : "r"}`; if (!TX.has(name)) return; const [b, h] = [[[357, 873], [362, 873]], 0, [[243, 590], [245, 590]]][k][s < 0 ? 0 : 1].map((v) => v * m), F = farbe(S); let x, y, w, a, unten;
    if (H.a === "schlag") { const u = kl((H.t - H.warn * 0.5) / (H.warn * 0.5)), e = u * u, zur = kl((H.t - H.warn - 0.2) / 0.28), q = 1 - e + zur * 0.7; a = Math.min(1, u * 3) * (1 - zur); x = H.x + s * q * 460; y = H.y - q * 420; w = s * (0.95 - 0.25 * (1 - e)); unten = 0.86; }
    else { const [hx, hy, hw] = kern.wischOrt(H), vor = weich(H.t / (H.warn * 0.7)), zur = kl((H.t - H.warn - H.d) / 0.15); a = vor * (1 - zur); x = hx; y = hy - (1 - vor) * 340; w = -hw * 0.9; unten = 0.97; }
    if (a < 0.01) return; const [c, d] = [Math.cos(w), Math.sin(w)], e = [[-0.5, -unten, 0, 0], [0.5, -unten, 1, 0], [-0.5, 1 - unten, 0, 1], [0.5, 1 - unten, 1, 1]].map(([u, v, p, q]) => [x + u * b * c - v * h * d, y + u * b * d + v * h * c, p, q]); nN = 0; for (const i of [0, 1, 2, 1, 3, 2]) ecke(...e[i], 1.04); netzMalen(name, 1, a, F.ton[runde2(S)]);
  }

  // --- Der Zusammenbruch -------------------------------------------------------
  let fallNr = 0, fahne = null, knallSeit = 0;
  function fallTakt(S) {
    if (S.phase !== "fall") return; const t = S.seit / 2, k = S.koloss, f = farbe(S), r2 = runde2(S), L = platz(k), M = am(k), hauch = () => { const h = (r2 ? 0.5 : 0.8) + (r2 ? 0.75 : 0.28) * zufaellig(); return f.staub[r2].map((v) => v * h); }, einmal = (n, wann, tu) => { if (fallNr === n && t >= wann) { fallNr += 1; tu(); } };
    const stelle = () => { const l = k === 2 ? [wirr(120), 150 + zufaellig() * 500] : k ? [wirr(200) * 0.8, 60 + zufaellig() * 680] : [wirr(150), 60 + zufaellig() * 700], q = knochen(k, l[0], l[1], 0.8, pose.P); return [(pose.P[0] * RUCK + q[0]) * L.m, L.y0 + (pose.P[1] * RUCK + q[1]) * L.m]; };
    if (t > 20 && t < 150 && state.zeit - knallSeit > (k === 2 ? 0.16 : 0.13) && (k !== 2 || t < 66)) { knallSeit = state.zeit; const [x, y] = stelle(); if (k === 2) { teil({ art: A.STERN, x, y, r: 150 * M, r2: 40 * M, d: 0.3, f: [0.8, 0.95, 1] }); funken(x, y, 10, 380, [1, 0.8, 0.95], { m: M }); licht(x, y, 320 * M, [0.8, 0.95, 1], 1.6, 0.3); ton("goliath.riss", { laut: 0.5, hoehe: 0.8 + zufaellig() * 0.5 }); } else { knall(x, y, (60 + 60 * zufaellig()) * M, S, { n: 10 }); if (zufaellig() < 0.5) wegbrechen(x, y, k, 2, 0.9, M); ton("goliath.explosion", { laut: 0.45 + 0.3 * zufaellig(), hoehe: 0.8 + zufaellig() * 0.4, wo: wo(x) }, 90); } beben(10); }
    const unten = linie(S), breit = Math.max(1, view.w / (1920 * M)); if (k === 0) {
      einmal(0, 2, () => ton("goliath.sterben", { laut: 1 })); einmal(1, 44, () => { ton("goliath.kreischen", { laut: 0.7, wo: -0.5 }); beben(14); }); einmal(2, 70, () => { ton("goliath.kreischen", { laut: 0.7, wo: 0.5, hoehe: 0.9 }); beben(14); });
      einmal(3, 104, () => { ton("goliath.einsturz", { laut: 1 }); beben(34); kids()?.vibrate?.([60, 40, 120]); for (let i = 0; i < 9; i += 1) film({ art: A.STAUB, x: ((i - 4) * 130 + wirr(50)) * M, y: unten + (-40 + 30 * Math.abs(i - 4) + wirr(40)) * M, r: (190 + 70 * zufaellig()) * M, r2: (400 + 200 * zufaellig()) * M, n: 13, b0: 26 * Math.floor(zufaellig() * 2) + 2 * zufaellig(), w: wirr(0.45), d: 1.9 + 0.5 * zufaellig(), l: "vorn", f: hauch(), a: 0.95 }); });
      einmal(4, 128, () => { for (let i = 0; i < 5; i += 1) film({ art: A.STAUB, x: ((i - 2) * 300 * breit + wirr(90)) * M, y: unten + (20 + wirr(60)) * M, r: 320 * M, r2: (700 + 220 * zufaellig()) * M, n: 13, b0: 3 * zufaellig(), w: wirr(0.5), d: 1.8 + 0.3 * zufaellig(), l: "vorn", f: hauch(), a: 0.95 }); if (S.nr === 3) fahne = { t: 0 }; });
    } else if (k === 1) {
      einmal(0, 2, () => ton("goliath.sterben", { laut: 1, hoehe: 0.72 })); for (const [i, w] of [[1, 18], [2, 40], [3, 60]]) einmal(i, w, () => { const [x, y] = stelle(); ton("goliath.donner", { laut: 0.9, hoehe: 0.9 + 0.1 * i }); blitze.push({ x0: x + wirr(300) * M, y0: view.y0 - 40, x1: x, y1: y, t: 0, d: 0.34, s: zufaellig() * 9 }); kamera.wetter = 0.5; knall(x, y, 120 * M, S); beben(18); });
      einmal(4, 108, () => { ton("goliath.einsturz", { laut: 1, hoehe: 0.8 }); ton("goliath.platsch", { laut: 1, hoehe: 0.6 }); beben(34); kids()?.vibrate?.([60, 40, 120]); for (let i = 0; i < 9; i += 1) { film({ art: A.SAEULE, x: (-60 + (i - 4) * 110) * M, y: unten - 130 * M, r: (230 + 50 * zufaellig()) * M, n: 16, d: 1.6, l: "vorn", f: r2 ? [0.9, 0.5, 0.42] : [0.72, 0.86, 0.98], a: 0.95 }); film({ art: A.STAUB, x: (i - 4) * 160 * M, y: unten + 50 * M, r: 200 * M, r2: 500 * M, n: 13, d: 1.9, l: "vorn", f: f.staub[r2], a: 0.85 }); } });
      einmal(5, 160, () => { if (!ruhig()) kamera.tropfen = 1; ton("goliath.welle", { laut: 0.9 }); });
    } else {
      einmal(0, 2, () => ton("goliath.sterben", { laut: 0.9, hoehe: 1.6 })); einmal(1, 68, () => { ton("goliath.zersplittern", { laut: 1 }); kids()?.vibrate?.([50, 30, 120]); beben(30); welle(0, L.y0 + 420 * L.m, 2, 0.6); if (!ruhig()) { kamera.blitz = 0.4; kamera.saum = 0.015; } scherben.push({ k: 2, x: 0, y: 330, t: 0, d: 2.6, wucht: 1.25, P: Float32Array.from(pose.P), saat: 5, ganz: true }); wegbrechen(0, L.y0 + 330 * L.m, 2, 26, 0.9, M); for (let i = 0; i < 5; i += 1) funken(wirr(110) * L.m, L.y0 + zufaellig() * 800 * L.m, 16, 700, [1, 0.7, 0.95], { d: 1.4, m: M }); });
    }
  }

  // --- Das Ende: Er verliert den Halt und stürzt aus dem Bild ------------------
  function schluss(S, e) {
    if (state.demo) return; state.endet = state.zeit || 1e-3; state.grund = e.grund; const x = S.x, y = S.y, k = S.koloss, f = farbe(S), art = e.grund === "abgeschuettelt" ? "abgestuerzt" : e.grund;
    Object.assign(sturz, { x, y, art, t: 0, vx: S.vx * 0.3, vy: art === "abgestuerzt" ? S.vy : 160, dreht: (zufaellig() < 0.5 ? -1 : 1) * (4 + 2.5 * zufaellig()) });
    if (art === "stein") for (const q of S.steine) if (Math.hypot(q.x - x, q.y - y) < 130) { q.fort = (q.x < x || (q.x === x && zufaellig() < 0.5) ? -1 : 1) * (210 + 120 * zufaellig()); q.v = -260; q.dreht *= 3; sturz.vx = -q.fort * 0.45; }
    if (art === "ball") for (const q of S.baelle) if (q.an && Math.hypot(q.x - x, q.y - y) < 90) { sturz.vx = q.vx * 0.5; q.weg = true; } if (art === "hand") sturz.vx = S.hieb ? -S.hieb.seite * 320 : 0;
    if (state.stumm) return; if (state.phase === "spiel") { clearStep(); stepTimer = window.setTimeout(finish, ENDE_MS); }
    ton("goliath.ende", { laut: 0.9 }); ton("goliath.abriss", { laut: 0.6 }); kids()?.vibrate?.([80, 60, 160]); beben(26); welle(x, y, 1, 0.9); if (!ruhig()) { kamera.blitz = 0.22; kamera.saum = 0.012; }
    if (art === "stein") { film({ art: A.STAUB, x, y, r: 90, r2: 200, n: 13, d: 0.9, l: "vorn", f: f.staub[runde2(S)], a: 0.8 }); wegbrechen(x, y, k, 5, 0.7); funken(x, y, 26, 620, WARM); }
    else if (art === "ball") { S.baelle = S.baelle.filter((q) => !q.weg); knall(x, y, 120, S, { l: "vorn", n: 34 }); }
    else if (art === "abgestuerzt") { const yl = linie(S); if (k === 1) { ton("goliath.platsch", { laut: 0.9 }); film({ art: A.SAEULE, x, y: yl - 70, r: 170, n: 16, d: 1.1, l: "vorn", f: [0.72, 0.86, 0.98], a: 0.9 }); funken(x, yl, 26, 620, [0.8, 0.92, 1]); } else film({ art: A.STAUB, x, y: yl - 30, r: 150, r2: 300, n: 13, d: 1.1, l: "vorn", f: f.staub[runde2(S)], a: 0.7 }); }
    else funken(x, y, 34, 760, art === "blitz" ? [0.7, 0.85, 1] : WARM);
  }

  const ahnen = { k: 0, nr: 0, t: 0, da: 0, augen: 0, blitz: 0, laut: -1 };
  // --- Ein Bild lang alles weiterbewegen ---------------------------------------
  function bilderTakt(d, S) {
    const t = state.zeit, k = S.koloss, M = am(k), n = 1 - weich(blick.weit); kamera.beben *= Math.exp(-d * 5.2); if (kamera.beben < 0.1) kamera.beben = 0; kamera.zoom += (1 - kamera.zoom) * Math.min(1, d * 6); kamera.blitz = Math.max(0, kamera.blitz - d * 1.7); kamera.saum = Math.max(0, kamera.saum - d * 0.06); kamera.tropfen = Math.max(0, kamera.tropfen - d * 0.45); kamera.wetter = Math.max(0, kamera.wetter - d * 2.2); kamera.wellen = Math.max(0, kamera.wellen - d * 0.7);
    kamera.x = (ruhig() ? 4 : 15) * Math.sin(t * 0.23) + 8 * pose.blick; kamera.y = (ruhig() ? 2 : 8) * Math.sin(t * 0.31 + 1); kamera.grau += ((state.endet ? 0.5 : 0) - kamera.grau) * Math.min(1, d * 1.6); if (S.beben?.an && !state.endet) beben(9);
    if (state.endet) { heldSturz(d); for (const q of S.steine) { q.t += d; q.y += q.v * d; if (q.fort) { q.x += q.fort * d; q.v += 900 * d; } } for (const q of S.baelle) if (q.an) { q.x += q.vx * d; q.y += q.vy * d; } }
    const rest = (K.FALL - S.seit) / 2, seit = S.seit / 2, soll = S.phase === "fall" ? 1 - sanft(5, 54, rest) : S.phase === "auf" ? 1 - sanft(3, k === 2 ? 44 : 60, seit) : 0; kamera.nebel = bilderDa(S) ? soll : Math.max(soll, 0.8);
    // Im Dunst ahnt man schon den nächsten: ein Grollen, ein Wetterleuchten hinter seinem Umriss, die Augen
    const N = ahnen; N.da = 0; if (S.phase === "fall" && rest < 58) { N.k = (k + 1) % 3; N.nr = S.nr + 1; N.t = VORHER - rest; N.da = sanft(56, 26, rest); N.augen = sanft(34, 14, rest); if (rest < 46 && N.laut !== S.nr) { N.laut = S.nr; ton("goliath.bruellen", { laut: 0.5, hoehe: [0.7, 0.55, 1.15][N.k] }); } } else if (S.phase === "auf" && seit < 62) { N.k = k; N.nr = S.nr; N.t = VORHER + seit; N.da = k === 2 ? 1 - sanft(4, 40, seit) : 1; N.augen = 1 - sanft(20, 58, seit); }
    N.blitz = ruhig() || !N.da ? 0 : N.t < VORHER - 24 ? 0 : 0.95 * Math.exp(-(N.t - VORHER + 24) / 13);
    if (k === 1 && !state.demo && S.phase !== "fall" && zufaellig() < d * 0.12 && !kamera.wetter && !ruhig()) { kamera.wetter = 0.34; const x = view.x0 + view.w * zufaellig(); if (n < 0.5) blitze.push({ x0: x, y0: view.y0 - 40, x1: x + wirr(200) * gr(), y1: linie(S) - 300 * M, t: 0, d: 0.3, s: zufaellig() * 9, fern: true }); ton("goliath.donner", { laut: 0.25 + 0.2 * zufaellig(), hoehe: 0.8 + 0.3 * zufaellig() }, 900); }
    for (let i = teilchen.length - 1; i >= 0; i -= 1) { const p = teilchen[i]; p.t += d; if (p.t >= p.d) { teilchen.splice(i, 1); continue; } p.vy += p.g * d; const b = Math.exp(-p.brems * d); p.vx *= b; p.vy *= b; p.x += p.vx * d; p.y += p.vy * d; p.w += p.vw * d; }
    for (let i = filme.length - 1; i >= 0; i -= 1) { const p = filme[i]; p.t += d; if (p.t >= p.d) filme.splice(i, 1); }
    for (let i = brocken.length - 1; i >= 0; i -= 1) { const p = brocken[i]; p.t += d; p.vy += p.g * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.w += p.vw * d; p.kipp += p.vk * d; if (p.z > 1120 || p.y > view.y0 + view.h * 1.5 || p.t > 3) brocken.splice(i, 1); }
    for (let i = lichter.length - 1; i >= 0; i -= 1) { lichter[i].t += d; if (lichter[i].t >= lichter[i].d) lichter.splice(i, 1); }
    for (let i = wellen.length - 1; i >= 0; i -= 1) { const w = wellen[i]; w.r += w.v * d; w.st *= Math.exp(-d * 3.4); if (w.st < 0.02) wellen.splice(i, 1); }
    for (let i = scherben.length - 1; i >= 0; i -= 1) { const q = scherben[i]; if (q.zurueck) { q.t -= d * 1.05; if (q.t <= 0) scherben.splice(i, 1); } else { q.t += d; if (q.t >= q.d) scherben.splice(i, 1); } }
    for (let i = blitze.length - 1; i >= 0; i -= 1) { blitze[i].t += d; if (blitze[i].t > blitze[i].d) blitze.splice(i, 1); }
    // Kerne: glühend, geladen, aufgebrochen
    zielSchaden = S.phase === "fall" ? 0.5 + 0.5 * sanft(0, 80, seit) : 0.075 * heilZahl(S); schaden += (zielSchaden - schaden) * Math.min(1, d * 5);
    for (let i = 0; i < 5; i += 1) {
      const q = S.baelle.find((b) => !b.an && b.kern === i); let g = 0.94 + 0.12 * Math.sin(t * 2.3 + i * 1.7); if (q) { const u = kl(q.t / q.warn); g = 1 + 1.9 * u * u + 0.25 * Math.sin(t * (14 + 22 * u)) * u; } g += grimm * (0.35 + 0.2 * Math.sin(t * (5 + 6 * grimm))); if (i === 4) g += 0.35 + 0.25 * Math.sin(t * 3.4); if (S.phase === "auf") g *= sanft(0.55, 0.95, S.seit / K.AUF);
      glut[i] += (g - glut[i]) * Math.min(1, d * 16); hitze[i] = Math.max(0, hitze[i] - d * 0.42); bruch[i] += (wunde(S, i) - bruch[i]) * Math.min(1, d * 26);
    }
    fallTakt(S); if (fahne) { fahne.t += d; if (fahne.t > 3.1) fahne = null; } const m0 = linie(S); meer = S.phase === "klettern" ? m0 : meer + (m0 - meer) * Math.min(1, d * 1.6);
    // Es rieselt, wo gleich ein Brocken kommt; die Brocken ziehen Staub
    if (S.phase === "klettern" && !state.endet) for (const q of S.steine) { if (q.y + q.r < view.y0 && zufaellig() < d * 17) broesel(q.x, k); else if (q.y > view.y0 && zufaellig() < d * 9) rauch(q.x, q.y - q.r * 0.6, 1, q.r * 0.5, k === 2 ? [0.8, 0.7, 0.9] : [0.4, 0.35, 0.32], { a: 0.22, d: 0.6, vy: 60, v: 14 }); }
    // Geschosse ziehen einen Schweif
    for (const q of S.baelle) if (q.an) { const f = farbe(S).kugel; if (zufaellig() < d * 60) teil({ x: q.x + wirr(6), y: q.y + wirr(6), vx: wirr(14), vy: wirr(14), d: 0.3 + 0.18 * zufaellig(), r: q.r * 1.5, r2: q.r * 0.2, a: 0.5, f }); if (zufaellig() < d * 20) funken(q.x, q.y, 1, 120, f, { g: 160, r: 2.4 }); }
    // Gereizt raucht und knistert er; aus den Wunden kommt Rauch, in der Luft treibt Glut
    if (grimm > 0.35 && zufaellig() < d * 10 * grimm) { const l = zufaellig() < 0.5 ? -1 : 1, [x, y] = ortSicht(k, 328.5 + l * [66, 118, 84][k], [168, 300, 250][k], 0.5); if (k === 0) rauch(x, y, 1, 26 * M, [0.62, 0.55, 0.52], { a: 0.35, d: 1.3, vx: l * 120, vy: -170, v: 30, m: M * 0.7 }); else funken(x, y, 3, 180, farbe(S).glut, { l: "mitte", d: 0.5, m: M * 0.7 }); }
    if (S.phase === "klettern" || S.phase === "fall") for (let i = 0; i < 5; i += 1) if (!S.kerne[i] && zufaellig() < d * 5) { const [x, y] = kernSicht(S, i), m = M * 0.6; if (k === 0) rauch(x + wirr(20) * M, y, 1, 24 * M, [0.17, 0.15, 0.15], { a: 0.5, d: 2.4, vy: -80, vx: 18, v: 14, m }); else if (k === 1) funken(x + wirr(20) * M, y, 2, 160, [0.4, 0.9, 1], { l: "mitte", d: 0.4, m }); else teil({ art: A.FUNKE, x: x + wirr(24) * M, y, vx: wirr(30) * m, vy: 60 * m, g: 160 * m, d: 0.9, r: 3 * m, f: [0.8, 0.95, 1], l: "mitte", m }); }
    const s = gr(); if (k === 0 && zufaellig() < d * 7) teil({ x: view.x0 + view.w * zufaellig(), y: view.y0 + view.h * (0.3 + 0.7 * zufaellig()), vx: (40 + wirr(20)) * s, vy: (-26 + wirr(14)) * s, d: 3, r: (5 + 5 * zufaellig()) * s, a: 0.5, f: runde2(S) ? [0.4, 0.8, 0.7] : [1, 0.75, 0.45], l: "vorn" });
    if (k === 2 && zufaellig() < d * 6) teil({ art: A.STERN, x: view.x0 + view.w * zufaellig(), y: view.y0 + view.h * zufaellig(), d: 0.9, r: (26 + 40 * zufaellig()) * s, a: 0.6, f: [0.9, 0.95, 1], l: "vorn", puls: true });
  }
  function bilderDa(S) { return figurBilder(S.koloss).every((n) => TX.has(n)) && (TX.has(himmelName(S.nr)) || himmelErsatz(S)); }
  const himmelErsatz = (S) => { for (const n of [himmelName(S.nr, !view.hoch), himmelName(S.koloss), himmelName(S.koloss, !view.hoch)]) if (TX.has(n)) return n; return ""; };

  // ---------------------------------------------------------------------------
  // Der Kletterer: ein Skelett mit Beugung in Ellbogen und Knien, der Umhang als
  // Tuch, das lose Seilende. Masse in Weltpunkten; Bezugspunkt ist die Mitte
  // zwischen den Schultern. GP rechnet Bildpunkte des Bogens (glieder.webp) um.
  // ---------------------------------------------------------------------------
  const HELDHOCH = 132, GP = HELDHOCH / 924, ARM1 = 108 * GP, ARM2 = 192 * GP, BEIN1 = 191 * GP, BEIN2 = 246 * GP, GLIED_B = 1024, GLIED_H = 698;
  const GLIED = { umhang: [4, 4, 300, 440], wade: [310, 4, 150, 340], rumpf: [622, 4, 240, 330], schenkel: [868, 4, 150, 250], kapuze: [4, 450, 214, 138], kopf: [224, 450, 123, 132], hand_r: [353, 450, 270, 110], faust_r: [629, 450, 270, 110], hand_l: [4, 594, 271, 100], faust_l: [281, 594, 271, 100], ober_l: [558, 594, 186, 97], ober_r: [750, 594, 176, 92] };
  const SCHULTER = [[-108 * GP, 10 * GP], [108 * GP, 10 * GP]], HUEFTE = [[-46 * GP, 272 * GP], [46 * GP, 272 * GP]];
  const TUCHX = 6, TUCHY = 9, TUCHLANG = 470 * GP;
  // Das Seil geht vom Haken zur Hand (leine) und hängt dahinter lose weiter (seil). HAKENM: Weltpunkte je Mass des Hakens;
  // von der Öse bis dorthin, wo er greift, sind es 1.54 Masse. LOSE: so viel Leine hat er, wenn der Haken mitfällt.
  const SEILN = 8, LEINEN = 12, HAKENM = 21.7, STIEL = 1.54 * HAKENM, LOSE = 88, GRIFFR = 38;
  function neuerHeld(x = 0, y = 0) {
    const P = { x, y, vx: 0, vy: 0, ax: 0, ay: 0, w: 0, vw: 0, kopf: 0, phase: 0, t: zufaellig() * 9, hand: [[-22, 34], [22, 34]], fuss: [[-14, 95], [14, 95]], vfuss: [[0, 0], [0, 0]], faust: [0, 0], tuch: [], seil: [], leine: [], lang: 20, rest: 40, ende: [22, 34], haken: { fest: false, halt: 0, w: 1.57, rolle: 0.3, vr: 0, von: null } };
    for (let j = 0; j < TUCHY; j += 1) for (let i = 0; i < TUCHX; i += 1) { const px = x + (i / (TUCHX - 1) - 0.5) * 32, py = y + j / (TUCHY - 1) * TUCHLANG; P.tuch.push([px, py, px, py]); }
    for (const [l, n, d] of [[P.seil, SEILN, 6], [P.leine, LEINEN, 2], [P.leine, 1, STIEL + 22]]) for (let i = 0; i < n; i += 1) { const px = x + 22, py = y + 34 + (l.length === LEINEN && n === 1 ? d : i * d); l.push([px, py, px, py]); } return P;
  }
  let puppe = neuerHeld(); const sturz = { x: 0, y: 0, vx: 0, vy: 0, art: "", dreht: 5, t: 0 };
  // Zwei Knochen zu einem Ziel: gibt Gelenk und Ende zurück. bieg: auf welche Seite es knickt
  function beuge(x0, y0, x1, y1, l1, l2, bieg) { let dx = x1 - x0, dy = y1 - y0; const l = Math.hypot(dx, dy) || 1, d = kl(l, Math.abs(l1 - l2) + 2, l1 + l2 - 0.2); dx *= d / l; dy *= d / l; const b = Math.acos(kl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), a = Math.atan2(dy, dx) + b * bieg; return [x0 + Math.cos(a) * l1, y0 + Math.sin(a) * l1, x0 + dx, y0 + dy]; }
  // Ein Takt. o: x, y Ort · w Neigung · hand, fuss Ziele neben dem Ort · faust · zieh wie fest die Hände folgen · seilHand an welcher Hand das lose Ende hängt
  function puppeTakt(P, dt, o) {
    const nvx = (o.x - P.x) / dt, nvy = (o.y - P.y) / dt; if (Math.hypot(nvx, nvy) > 4000) { const dx = o.x - P.x, dy = o.y - P.y; for (const q of [...P.tuch, ...P.seil, ...P.leine]) { q[0] += dx; q[1] += dy; q[2] += dx; q[3] += dy; } }
    else { P.ax += ((nvx - P.vx) / dt - P.ax) * Math.min(1, dt * 30); P.ay += ((nvy - P.vy) / dt - P.ay) * Math.min(1, dt * 30); P.vx = nvx; P.vy = nvy; } P.x = o.x; P.y = o.y; P.t += dt;
    if (o.frei) { P.vw = o.frei; P.w += P.vw * dt; } else { while (P.w > Math.PI) P.w -= TAU; while (P.w < -Math.PI) P.w += TAU; P.vw += ((o.w - P.w) * 130 - P.vw * 15) * dt; P.w += P.vw * dt; }
    P.kopf += ((o.kopf ?? -P.w * 0.5) - P.kopf) * Math.min(1, dt * 10);
    for (let i = 0; i < 2; i += 1) {
      const k = Math.min(1, dt * (o.zieh?.[i] ?? 24)); P.hand[i][0] += (o.hand[i][0] - P.hand[i][0]) * k; P.hand[i][1] += (o.hand[i][1] - P.hand[i][1]) * k; P.faust[i] += ((o.faust?.[i] ?? 1) - P.faust[i]) * Math.min(1, dt * 25);
      const f = P.fuss[i], v = P.vfuss[i], hart = o.beinHart || 210, tr = o.beinTraeg ?? 0.16; v[0] += ((o.fuss[i][0] - f[0]) * hart - v[0] * 17 - kl(P.ax, -5000, 5000) * tr) * dt; v[1] += ((o.fuss[i][1] - f[1]) * hart - v[1] * 17 - kl(P.ay, -5000, 5000) * tr * 0.5) * dt; f[0] += v[0] * dt; f[1] += v[1] * dt;
    }
    // Umhang: Die oberste Reihe sitzt auf den Schultern, der Rest ist Stoff im Wind
    const s = Math.sin(P.w), q = Math.cos(P.w), t = P.t, wind = ruhig() ? 0.4 : 1, wx = (o.wind ?? 70) * wind + 80 * wind * Math.sin(t * 1.7) + 46 * wind * Math.sin(t * 4.3), wy = -26 * wind + 34 * wind * Math.sin(t * 3.1), T = P.tuch, luft = Math.min(1, dt * 5.5);
    for (let j = 0; j < TUCHY; j += 1) for (let i = 0; i < TUCHX; i += 1) {
      const p = T[j * TUCHX + i], u = i / (TUCHX - 1) - 0.5; if (!j) { const a = u * 226 * GP, b = (-34 + 60 * u * u) * GP; p[0] = P.x + a * q - b * s; p[1] = P.y + a * s + b * q; p[2] = p[0]; p[3] = p[1]; continue; }
      let vx = (p[0] - p[2]) / dt, vy = (p[1] - p[3]) / dt; const bz = 60 * Math.sin(t * 7 - j * 0.9 + i * 1.3) * wind * (j / TUCHY); vx += (wx + bz - vx) * luft; vy += (wy + bz * 0.3 - vy) * luft + 900 * dt; const n = Math.hypot(vx, vy); if (n > 1500) { vx *= 1500 / n; vy *= 1500 / n; } p[2] = p[0]; p[3] = p[1]; p[0] += vx * dt; p[1] += vy * dt;
    }
    const ly = TUCHLANG / (TUCHY - 1), quer = (a, b, l, nur, fa) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; if (nur && d > l) return; const e = (d - l) / d * fa; a[0] += dx * e; a[1] += dy * e; b[0] -= dx * e; b[1] -= dy * e; };
    for (let n = 0; n < 4; n += 1) for (let j = 1; j < TUCHY; j += 1) for (let i = 0; i < TUCHX; i += 1) { const p = T[j * TUCHX + i], lx = (226 + 90 * j / (TUCHY - 1)) * GP / (TUCHX - 1), v = T[(j - 1) * TUCHX + i], dx = p[0] - v[0], dy = p[1] - v[1], d = Math.hypot(dx, dy) || 1, e = (d - ly) / d; if (j === 1) { p[0] -= dx * e; p[1] -= dy * e; } else { p[0] -= dx * e * 0.5; p[1] -= dy * e * 0.5; v[0] += dx * e * 0.5; v[1] += dy * e * 0.5; } if (i) quer(T[j * TUCHX + i - 1], p, lx, false, 0.28); if (i > 1) quer(T[j * TUCHX + i - 2], p, lx * 1.1, true, 0.3); }
    seilTakt(P, dt, o, wx);
  }
  // Eine Kette aus Punkten [x, y, vorher x, vorher y]: der erste sitzt an der Hand, der Rest hat Gewicht und Luftwiderstand.
  // haken: Die letzten zwei sind Öse und Krallen – starr verbunden, schwer, und die Luft hält sie kaum auf.
  function ketteTakt(P, Q, lang, dt, wx, haken) {
    const n = Q.length, oese = haken ? n - 2 : n, l = lang / ((haken ? n - 1 : n) - 1), m = (i) => (!i ? 0 : i < oese ? 1 : i === oese ? 0.4 : 0.07);
    for (let i = 1; i < n; i += 1) {
      const p = Q[i], z = Math.exp(-dt * (i < oese ? 2.6 : 0.5)); let vx = (p[0] - p[2]) / dt, vy = (p[1] - p[3]) / dt; const v = Math.hypot(vx, vy); if (v > 2400) { vx *= 2400 / v; vy *= 2400 / v; } const fl = i < oese ? Math.min(v, 900) * 2.4 * Math.sin(P.t * 16 - i * 1.2) / (v || 1) : 0; // im Fahrtwind schlägt das Seil Wellen
      vx = vx * z + (wx * (i < oese ? 2.2 : 0.3) - vy * fl) * dt; vy = vy * z + (K.SCHWER + vx * fl) * dt; p[2] = p[0]; p[3] = p[1]; p[0] += vx * dt; p[1] += vy * dt;
    }
    for (let r = 0; r < 10; r += 1) for (let i = 1; i < n; i += 1) { const a = Q[i - 1], b = Q[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ma = m(i - 1), mb = m(i), f = (d - (i > oese ? STIEL : l)) / d / (ma + mb); a[0] += dx * f * ma; a[1] += dy * f * ma; b[0] -= dx * f * mb; b[1] -= dy * f * mb; }
  }
  // o.ende: wo das Seil durch die Hand läuft · o.haken: [x, y, Wurf 0 bis 1] der Griff neben der Figur; ohne ist der Haken frei
  // o.straff: Schritte seit dem Wurf, dann steht die Leine zwischen Hand und Haken · o.lang, o.rest: Leine und loses Ende
  function seilTakt(P, dt, o, wx) {
    const H = P.haken, L = P.leine, e = L[LEINEN - 1], k = L[LEINEN], z = o.ende || P.hand[o.seilHand ?? 1], q = Math.min(1, dt * 40); P.ende[0] += (z[0] - P.ende[0]) * q; P.ende[1] += (z[1] - P.ende[1]) * q; const ax = P.x + P.ende[0], ay = P.y + P.ende[1];
    P.seil[0][0] = L[0][0] = ax; P.seil[0][1] = L[0][1] = ay; P.rest += ((o.rest ?? (o.haken ? 84 : 22)) - P.rest) * Math.min(1, dt * 5); ketteTakt(P, P.seil, P.rest, dt, wx, false);
    if (o.haken) { // geworfen oder verhakt
      const [gx, gy, u] = o.haken; let x = P.x + gx, y = P.y + gy; if (u < 1) { H.von ??= [k[0] - ax, k[1] - ay]; const f = (1 - u) * (1 - u); x = ax + H.von[0] * f + (x - ax) * u * u; y = ay + H.von[1] * f + (y - ay) * u * u; H.rolle += dt * 14; } else H.von = null;
      let d = Math.hypot(gx, gy) > 6 ? Math.atan2(gy, gx) - H.w : 0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; H.w += d * Math.min(1, dt * (o.straff === undefined ? 14 : 48)); H.fest = u >= 1; H.halt = o.haken[3] ?? 0.8; k[2] = k[0]; k[3] = k[1]; e[2] = e[0]; e[3] = e[1]; k[0] = x; k[1] = y; e[0] = x - Math.cos(H.w) * STIEL; e[1] = y - Math.sin(H.w) * STIEL;
      const dx = e[0] - ax, dy = e[1] - ay, l = Math.hypot(dx, dy) || 1;
      if (o.straff !== undefined) { const wackel = 17 * Math.exp(-o.straff * 0.1), zug = u < 1 ? 0.4 : 0.7; P.lang = l; for (let i = 1; i < LEINEN - 1; i += 1) { const t = i / (LEINEN - 1), s = Math.sin(t * Math.PI) * Math.sin(t * 11 - P.t * 50) * wackel, p = L[i]; p[2] = p[0]; p[3] = p[1]; p[0] += (ax + dx * t - dy / l * s - p[0]) * zug; p[1] += (ay + dy * t + dx / l * s - p[1]) * zug; } return; }
      P.lang += (Math.max(l * 1.03, 58) - P.lang) * Math.min(1, dt * 7); ketteTakt(P, L, P.lang, dt, wx, true); k[0] = x; k[1] = y; e[0] = x - Math.cos(H.w) * STIEL; e[1] = y - Math.sin(H.w) * STIEL; return;
    }
    H.von = null; const weg = Math.hypot(e[0] - ax, e[1] - ay); // Er fällt, und noch sitzt der Haken: Das Seil läuft durch die Hand, bis es sich spannt
    if (H.fest && (H.halt -= dt) > 0 && weg < Math.max(P.lang, LOSE) + 4) { P.lang = Math.max(P.lang, Math.min(weg * 1.02, LOSE)); const f = [k[0], k[1], e[0], e[1]]; ketteTakt(P, L, P.lang, dt, wx, true); [k[0], k[1], e[0], e[1]] = f; return; }
    if (H.fest) { H.fest = false; H.vr = (zufaellig() < 0.5 ? -1 : 1) * (2.5 + 3 * zufaellig()); for (const p of [k, e]) { p[2] = p[0]; p[3] = p[1]; } if (!state.stumm) funken(k[0], k[1], 7, 260, WARM); } // er reisst aus
    P.lang += ((o.lang ?? LOSE) - P.lang) * Math.min(1, dt * 5); ketteTakt(P, L, P.lang, dt, wx, true); H.vr *= Math.exp(-dt * 0.5); H.rolle += H.vr * dt; H.w = Math.atan2(k[1] - e[1], k[0] - e[0]);
  }
  // Haltungen: Ziele für Hände und Füsse, neben dem Ort und schon in Weltrichtung
  const HALTUNG = {
    stehen: (P) => ({ w: 0, hand: [[-20, 47 + Math.sin(P.t * 2) * 0.6], [20, 47 + Math.sin(P.t * 2) * 0.6]], fuss: [[-13, 100], [13, 100]], faust: [0, 0], beinTraeg: 0, wind: 170 }),
    // am Griff: gx, gy ist der Griff neben dem Ort. rutscht: 0 bis 1, eine Hand verliert den Halt
    griff: (P, gx, gy, rutscht = 0) => { const a = Math.sin(P.t * 2.1) * 1.4, los = rutscht > 0.3, z = los ? [26 + 12 * Math.sin(P.t * 21), -6 + 16 * Math.sin(P.t * 17)] : [gx + 5, gy + 2], w = Math.atan2(gx, -gy) * 0.8; return { w, hand: [[gx - 5, gy + 1], z], fuss: [drehe(-21 - 5 * rutscht * Math.sin(P.t * 19), 74 + a, w * 0.6), drehe(17 + 9 * rutscht * Math.sin(P.t * 23), 86 - a + 6 * rutscht * Math.sin(P.t * 15), w * 0.6)], faust: [1, los ? 0 : 1], zieh: [90, los ? 18 : 60], seilHand: 0, wind: 60 }; },
    // am Seil hinauf: Hand über Hand, die Füsse laufen an der Wand mit
    seil: (P, ux, uy) => { const w = Math.atan2(ux, -uy), k = [0, 1].map((i) => { const f = (P.phase + i * 0.5) % 1, seite = i ? 1 : -1; if (f < 0.6) { const d = misch(40, 13, f / 0.6); return [ux * d, uy * d, 1]; } const s = weich((f - 0.6) / 0.4), d = misch(13, 41, s), q = Math.sin(s * Math.PI) * 9 * seite; return [ux * d - uy * q, uy * d + ux * q, s > 0.15 && s < 0.85 ? 0 : 1]; }), b = (i) => { const f = (P.phase + 0.25 + i * 0.5) * TAU, seite = i ? 1 : -1; return drehe(seite * (13 + 9 * Math.max(0, Math.sin(f))), 78 - 19 * Math.sin(f), w * 0.8); }; return { w: w * 0.85, hand: [[k[0][0], k[0][1]], [k[1][0], k[1][1]]], fuss: [b(0), b(1)], faust: [k[0][2], k[1][2]], zieh: [70, 70], seilHand: P.phase % 1 < 0.5 ? 0 : 1, beinHart: 330, beinTraeg: 0.05, wind: 40 }; },
    // im Flug: hinauf gestreckt, ein Knie angezogen; abwärts rudern Arme und Beine
    flug: (P, vx, vy, seite) => { const ab = weich((vy + 60) / 420), w = kl(vx / 900, -0.55, 0.55) * (1 - 0.5 * ab), r = P.t * 11, l = seite < 0 ? 0 : 1, v = l ? 1 : -1, hoch = drehe(9 * v, -40, w), hinten = drehe(-27 * v, 14, w), h1 = [misch(hoch[0], v * (26 + 8 * Math.sin(r)), ab), misch(hoch[1], -24 + 10 * Math.cos(r), ab)], h2 = [misch(hinten[0], -v * (28 + 8 * Math.sin(r + 2)), ab), misch(hinten[1], -18 + 12 * Math.cos(r + 2), ab)], knie = drehe(12 * v, 62, w), lang = drehe(-10 * v, 97, w), f1 = [misch(knie[0], v * 17 + 6 * Math.sin(r * 0.8), ab), misch(knie[1], 80 + 12 * Math.sin(r * 0.8), ab)], f2 = [misch(lang[0], -v * 15, ab), misch(lang[1], 84 - 12 * Math.sin(r * 0.8), ab)]; return { w, hand: l ? [h2, h1] : [h1, h2], fuss: l ? [f2, f1] : [f1, f2], faust: [ab < 0.5 ? 1 : 0, ab < 0.5 ? 1 : 0], zieh: [26, 26], seilHand: l, wind: 20 }; },
    // der Fall von ganz oben: Arme weit, der Umhang bläht sich
    segeln: (P) => { const a = Math.sin(P.t * 2.2); return { w: 0.12 * a, hand: [[-38, -14 + 3 * a], [38, -14 - 3 * a]], fuss: [[-19, 82 + 4 * a], [15, 90 - 4 * a]], faust: [0, 0], zieh: [9, 9], wind: 60 }; },
    sturz: (P, dreht) => { const r = P.t * 13; return { w: 0, frei: dreht, hand: [drehe(-30 + 6 * Math.sin(r), -14 + 20 * Math.sin(r * 0.9), P.w), drehe(30 + 6 * Math.cos(r), -10 + 20 * Math.cos(r * 0.8), P.w)], fuss: [drehe(-19 + 9 * Math.sin(r * 0.7), 76 + 12 * Math.cos(r), P.w), drehe(19 + 9 * Math.cos(r * 0.6), 80 + 12 * Math.sin(r), P.w)], faust: [0, 0], zieh: [16, 16], wind: 1e-3 }; },
  };
  const seite = { zuletzt: 1 };
  const neben = (S, g) => { const O = heldOrt(S), [x, y] = griffSicht(S, g); return [(x - O.x) / O.m, (y - O.y) / O.m]; }; // ein Griff, von der Figur aus und in ihrem Mass
  // Ein Schritt lang bewegen, was zum Kletterer gehört: die Haltung kommt aus dem Zustand des Kerns.
  function heldSchritt(S, dt = kern.DT) {
    const P = puppe; if (S.phase === "steht" || S.phase === "auf") { puppeTakt(P, dt, { x: 0, y: 0, ...HALTUNG.stehen(P), lang: 14, rest: 34 }); return; }
    if (S.phase === "anflug") { // er holt aus, wirft, und das Seil reisst ihn ins Bild hinein
      const u = S.seit / K.ANFLUG, vor = kl(u / 0.13); let o; if (vor < 1) { o = HALTUNG.stehen(P); o.lang = 26; o.rest = 40; o.hand[1] = [misch(20, 8, vor), misch(47, -40, vor)]; o.fuss = [[-14, 100 - 12 * vor], [14, 100 - 12 * vor]]; o.zieh = [40, 40]; } else { const O = heldOrt(S), dx = S.am.x - O.x, dy = S.am.y - O.y, l = Math.hypot(dx, dy) || 1; o = HALTUNG.flug(P, 0, -200, 1); o.hand[1] = [dx / l * 42, dy / l * 42 - 6]; o.w = kl(dx / l, -1, 1) * 0.35; o.zieh = [26, 60]; o.rest = 26; o.haken = [...neben(S, S.am), kl((u - 0.13) / 0.1)]; o.straff = Math.max(0, u - 0.13) * K.ANFLUG * HZ; } puppeTakt(P, dt, { x: 0, y: 12 * vor - 260 * kl((u - 0.13) / 0.6), ...o }); return;
    }
    if (S.phase === "fall") { puppeTakt(P, dt, { x: S.x, y: S.y, ...(S.vy < -40 ? HALTUNG.flug(P, S.vx, S.vy, seite.zuletzt) : HALTUNG.segeln(P)) }); return; }
    let o; if (S.zust === "seil" && S.ziel) {
      const dx = S.ziel.x - S.x, dy = S.ziel.y - S.y, l = Math.hypot(dx, dy) || 1; if (S.zugZeit < K.WURF + 1) { o = HALTUNG.flug(P, S.vx, Math.min(S.vy, -100), seite.zuletzt); o.hand[seite.zuletzt < 0 ? 0 : 1] = [dx / l * 42, dy / l * 42]; o.zieh = [70, 70]; } else { P.phase += dt * 3.3; o = HALTUNG.seil(P, dx / l, dy / l); } o.haken = [...neben(S, S.ziel), kl(S.zugZeit / (K.WURF + 1))]; o.straff = S.zugZeit;
    } else if (S.zust === "griff" && S.am) { const an = S.beben?.an; o = HALTUNG.griff(P, S.am.x - S.x, S.am.y - S.y, an ? kl(Math.sin((S.beben.t - S.beben.warn) * 5.2) * 2) : 0); o.haken = [...neben(S, S.am), 1, S.am.kern >= 0 ? 0.05 : 0.8]; if (an) { o.beinTraeg = 0.5; o.wind = 260 * Math.sin(S.beben.t * 9); } }
    else o = HALTUNG.flug(P, S.vx, S.vy, seite.zuletzt); puppeTakt(P, dt, { x: S.x, y: S.y, ...o });
  }
  function heldSturz(dt) { // getroffen: Er stürzt aus dem Bild
    const Q = sturz, n = Math.max(1, Math.round(dt / kern.DT)), h = dt / n; for (let i = 0; i < n; i += 1) { Q.t += h; Q.vy += K.SCHWER * 0.9 * h; Q.x += Q.vx * h; Q.y += Q.vy * h; puppeTakt(puppe, h, { x: Q.x, y: Q.y, ...HALTUNG.sturz(puppe, Q.dreht) }); }
  }
  // Wo er steht und wie gross: vor dem Haken vorn auf seinem Fels, dann drüben am Koloss. m: Weltpunkte je Punkt der Figur
  function heldOrt(S) {
    if (state.endet) return { x: sturz.x, y: sturz.y, m: 1, fels: 0 }; if (S.phase === "klettern") return { x: S.x, y: S.y, m: 1 + 0.75 * weich(blick.weit), fels: 0 }; if (S.phase === "fall") return { x: S.x, y: S.y, m: 1 + 0.9 * weich(blick.weit), fels: 0 };
    const gr = Math.min(view.cssH * 0.2, view.cssW * 0.36) / HELDHOCH, u = S.phase === "anflug" ? kl((S.seit / K.ANFLUG - 0.13) / 0.6) : 0, e = weich(u), fx = view.cssW / 2, fy = view.cssH * (view.hoch ? 0.86 : 0.905), zx = (S.x - view.x0) * view.p, zy = (S.y - view.y0) * view.p, g = misch(gr, view.p, e), sx = misch(fx, zx, e), sy = misch(fy - 100 * gr, zy, e) - Math.sin(u * Math.PI) * view.cssH * 0.045;
    return { x: view.x0 + sx / view.p, y: view.y0 + sy / view.p, m: g / view.p, fels: S.phase === "anflug" ? 1 - kl((S.seit / K.ANFLUG - 0.13) / 0.45) : 1, fx: view.x0 + fx / view.p, fy: view.y0 + (fy + view.cssH * 0.16 * (S.phase === "anflug" ? sanft(0.13, 0.6, S.seit / K.ANFLUG) : 0)) / view.p, fm: gr / view.p, u };
  }

  // --- Aus Knochen und Tuch werden Dreiecke: x, y, u, v, Helligkeit, Deckung ---
  const NETZ_MAX = 420, nF = new Float32Array(NETZ_MAX * 6); let nN = 0;
  function ecke(x, y, u, v, hell = 1, a = 1) { if (nN >= NETZ_MAX) return; const o = nN * 6; nN += 1; nF[o] = x; nF[o + 1] = y; nF[o + 2] = u; nF[o + 3] = v; nF[o + 4] = hell; nF[o + 5] = a; }
  function netzMalen(bildName, hell, deckt, ton0) {
    if (!nN || !TX.has(bildName)) { nN = 0; return; } nimm("netz"); u4("uK", ...KK); bild("uT", 0, TX.get(bildName)); lichterSetzen(); u3("uTon", ton0); u4("uS", hell, deckt, 0, 0); gl.bindVertexArray(nVao); gl.bindBuffer(gl.ARRAY_BUFFER, nBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nF, 0, nN * 6); gl.drawArrays(gl.TRIANGLES, 0, nN); nN = 0;
  }
  function heldBauen(ort) { // o: Weltort und Grösse; die Puppe selbst rechnet in ihren eigenen Punkten
    const P = puppe, w = P.w, m = ort.m, X = (x) => ort.x + x * m, Y = (y) => ort.y + y * m; nN = 0;
    const stueck = (name, um, hell = 1) => { const [sx, sy, sb, sh] = GLIED[name], e = [[0, 0], [sb, 0], [0, sh], [sb, sh]].map(([a, b]) => { const [x, y] = um(a, b); return [X(x), Y(y), (sx + a) / GLIED_B, (sy + b) / GLIED_H]; }); for (const i of [0, 1, 2, 1, 3, 2]) ecke(...e[i], hell); };
    const knochenBild = (name, ax, ay, bx, by, x0, y0, x1, y1, kehr = 1, dick = 1, hell = 1) => { const lb = Math.hypot(bx - ax, by - ay), l = Math.hypot(x1 - x0, y1 - y0) || 1, e0 = (bx - ax) / lb, e1 = (by - ay) / lb, E0 = (x1 - x0) / l, E1 = (y1 - y0) / l, s1 = l / lb, s2 = GP * dick * kehr; stueck(name, (a, b) => { const px = a - ax, py = b - ay, u = (px * e0 + py * e1) * s1, v = (py * e0 - px * e1) * s2; return [x0 + u * E0 - v * E1, y0 + u * E1 + v * E0]; }, hell); };
    const starr = (name, ax, ay, x0, y0, wi, gr = 1) => { const c = Math.cos(wi) * GP * gr, s = Math.sin(wi) * GP * gr; stueck(name, (a, b) => [x0 + (a - ax) * c - (b - ay) * s, y0 + (a - ax) * s + (b - ay) * c]); };
    for (let i = 0; i < 2; i += 1) { const [x0, y0] = drehe(...SCHULTER[i], w), [zx, zy] = P.hand[i], [ex, ey, hx, hy] = beuge(x0, y0, zx, zy, ARM1, ARM2, (i ? 1 : -1) * (zy < y0 + 12 ? 1 : -1)); knochenBild(i ? "ober_r" : "ober_l", ...(i ? [45, 46, 144, 55] : [139, 48, 32, 60]), x0, y0, ex, ey); knochenBild((P.faust[i] > 0.5 ? "faust_" : "hand_") + (i ? "r" : "l"), ...(i ? [31, 66, 222, 47] : [240, 60, 48, 46]), ex, ey, hx, hy); }
    for (let i = 0; i < 2; i += 1) { const [x0, y0] = drehe(...HUEFTE[i], w), [zx, zy] = P.fuss[i], [kx, ky, fx, fy] = beuge(x0, y0, zx, zy, BEIN1, BEIN2, i ? -1 : 1); knochenBild("wade", 93, 45, 70, 290, kx, ky, fx, fy, i ? -1 : 1); knochenBild("schenkel", 72, 30, 55, 220, x0, y0, kx, ky, i ? -1 : 1, 0.94); }
    starr("rumpf", 120, 34, 0, 0, w); { const [a, b] = drehe(0, -50 * GP, w); starr("kopf", 62, 118, a, b, w + P.kopf); }
    // Umhang: ein Netz; wo sich der Stoff staucht oder dreht, liegen Falten im Schatten
    const T = P.tuch, [ux, uy, ub, uh] = GLIED.umhang, lx = 270 * GP / (TUCHX - 1), hell = [];
    for (let j = 0; j < TUCHY; j += 1) for (let i = 0; i < TUCHX; i += 1) { const q = T[j * TUCHX + i], l = T[j * TUCHX + Math.max(0, i - 1)], r = T[j * TUCHX + Math.min(TUCHX - 1, i + 1)], n = i && i < TUCHX - 1 ? 2 : 1, u = T[Math.min(TUCHY - 1, j + 1) * TUCHX + i], dehn = Math.hypot(r[0] - l[0], r[1] - l[1]) / n / lx, nei = kl((u[0] - q[0]) / 7, -1, 1); hell.push(1 + kl((dehn - 0.95) * 0.8 - nei * 0.18, -0.42, 0.26) * (j ? 1 : 0.3)); }
    for (let j = 0; j < TUCHY - 1; j += 1) for (let i = 0; i < TUCHX - 1; i += 1) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const n = (j + b) * TUCHX + i + a, q = T[n]; ecke(X(q[0] - P.x), Y(q[1] - P.y), (ux + (i + a) / (TUCHX - 1) * ub) / GLIED_B, (uy + (j + b) / (TUCHY - 1) * uh) / GLIED_H, hell[n]); }
    starr("kapuze", 110, 58, 0, 0, w, 1.02);
  }
  const rundung = (p, n = 3) => { const r = [p[0]]; for (let i = 0; i < p.length - 1; i += 1) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 1; k <= n; k += 1) { const t = k / n; r.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } return r; };
  // Ein Seil als Kette kurzer Stücke aus dem Bild seil.webp (ein Bild ist 4.12 halbe Dicken lang). Es trägt sein Muster vom ersten Punkt aus mit.
  function seilMalen(l, punkte, dick, f, a = 1) { const mehr = a < 1 ? 0 : 0.3; let lang = 0; for (let i = 1; i < punkte.length; i += 1) { const p = punkte[i - 1], b = punkte[i], dx = b[0] - p[0], dy = b[1] - p[1], n = Math.hypot(dx, dy); if (n < 0.2) continue; const q = 0.5 + dick * mehr / n, s = dx > dy ? 1 : -1; setz(l, (p[0] + b[0]) / 2, (p[1] + b[1]) / 2, dx * q, dy * q, -dy / n * dick * s, dx / n * dick * s, A.SEIL, 0, f, a, (n / dick + mehr * 2) / 4.12, lang - mehr / 4.12); lang += n / dick / 4.12; } }
  const stempel = (l, zelle, x, y, r, w = 0, f = [1, 1, 1], a = 1, hoch = 1) => { const c = Math.cos(w) * r, s = Math.sin(w) * r; setz(l, x, y, c, s, -s * hoch, c * hoch, A.GLIED, 0, f, a, ...UV[zelle]); };
  const schatten = (l, x, y, r, a) => rund(l, x, y, r, A.GLOW, 0, [0, 0, 0], 1, a * 1.7, 0);

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const KK = [0, 0, 0, 0], sicht = { x0: 0, y0: 0, w: 1, h: 1 };
  const LF = new Float32Array(24), LC = new Float32Array(18), liKand = [];
  let lichtMass = 1; // über dem weissen Salzsee blendet dasselbe Licht viel stärker
  function lichtDazu(x, y, r, i, f) { if (i > 0.02) liKand.push([x, y, r, i * lichtMass, f]); }
  function lichterSammeln(S) {
    liKand.length = 0; const k = S.koloss, M = am(k); lichtMass = k === 2 && !runde2(S) ? 0.5 : 1; const f = farbe(S); for (const l of lichter) { const u = 1 - l.t / l.d; lichtDazu(l.x, l.y, l.r, l.i * u * u, l.f); }
    for (const q of S.baelle) if (q.an) lichtDazu(q.x, q.y, 270, 1.1, f.kugel);
    if (kamera.wetter > 0) lichtDazu(500 * M * Math.sin(state.zeit * 3), view.y0 + 60, view.h * 1.4, kamera.wetter * 2.4, [0.7, 0.85, 1]);
    if (runde2(S) || k === 1) { const o = heldOrt(S); lichtDazu(o.x, o.y, 230 * o.m, 0.4, WARM); } // im Dunkeln hat er etwas Licht bei sich
    for (let i = 0; i < 5; i += 1) if (glut[i] > 1.35 && S.kerne[i]) { const [x, y] = kernSicht(S, i); lichtDazu(x, y, 200 * M, (glut[i] - 1) * (k === 1 ? 0.3 : 0.6), f.kern); }
    liKand.sort((a, b) => b[3] * b[2] - a[3] * a[2]); LF.fill(0); LC.fill(0); for (let i = 0; i < 6; i += 1) { const l = liKand[i]; if (!l) { LF[i * 4 + 2] = 1; continue; } LF[i * 4] = l[0]; LF[i * 4 + 1] = l[1]; LF[i * 4 + 2] = l[2]; LF[i * 4 + 3] = l[3]; LC[i * 3] = l[4][0]; LC[i * 3 + 1] = l[4][1]; LC[i * 3 + 2] = l[4][2]; }
  }
  const LV = new Float32Array(24);
  function lichterSetzen(v = 1) { if (P.u.uL) { if (v === 1) gl.uniform4fv(P.u.uL, LF); else { LV.set(LF); for (let i = 0; i < 24; i += 4) for (let j = 0; j < 3; j += 1) LV[i + j] *= v; gl.uniform4fv(P.u.uL, LV); } } if (P.u.uLf) gl.uniform3fv(P.u.uLf, LC); }

  // Himmel, Wolken und Meer rechnen in einem Bild von 1080 Punkten Höhe, egal wie weit die Kamera
  // weg ist: himmelMass macht aus Weltpunkten solche. Hinter dem Kletterer rückt der Himmel etwas
  // näher und sinkt mit der Höhe; am Anfang liegt der Horizont, wo er im Bild hingehört.
  const HORIZONT = { "titan-quer": 0.7, "titan-hoch": 0.58, "leviathan-quer": 0.68, "leviathan-hoch": 0.52, "koenigin-quer": 0.495, "koenigin-hoch": 0.61, "titan2-quer": 0.7, "titan2-hoch": 0.58, "leviathan2-quer": 0.68, "leviathan2-hoch": 0.52, "koenigin2-quer": 0.5, "koenigin2-hoch": 0.62 };
  const hOrt = { name: "", x: 0, y: 0, w: 1, h: 1, v: 0.6 }, himmelMass = () => 1080 / sicht.h;
  function himmelOrt(S) {
    const name = TX.has(himmelName(S.nr)) ? himmelName(S.nr) : himmelErsatz(S); hOrt.name = name; if (!name) return; const s = himmelMass(), x0 = view.x0 * s, y0 = view.y0 * s, vw = view.w * s, n = 1 - weich(blick.weit), hoch = name.endsWith("hoch"), v = hoch ? 0.5583 : 2.357, luft = 56, h = Math.max(1080 + luft, (vw + luft) / v) * misch(hoch ? 1 : S.koloss === 2 ? 1.22 : 1.02, 1.42, n), w = h * v, H = HORIZONT[name.slice(7)] || 0.6;
    const auf0 = view.hoch ? 0.6 : S.koloss === 2 ? 0.593 : 0.68, soll = y0 + 1080 * misch(auf0, misch(0.72, 1.02, kl(-blick.y / 2400)), n);
    hOrt.v = H; hOrt.w = w; hOrt.h = h; hOrt.x = x0 + vw / 2 - w / 2 + kamera.x * 0.35 - blick.x * 0.12 * n; hOrt.x = kl(hOrt.x, x0 + vw - w, x0); hOrt.y = kl(soll - H * h, y0 + 1080 - h + luft / 2, y0 - luft / 2) + kamera.y * 0.35;
  }
  function maleHimmel(S, vorn) {
    const O = hOrt; if (!O.name) return; const s = himmelMass(), k = S.koloss, L = k === 1 ? meer : linie(S), n = 1 - weich(blick.weit); if (vorn && (L - 300 / s > sicht.y0 + sicht.h)) return; let { x, y, w, h } = O;
    if (vorn && k === 1) { // das Meer trägt seinen Horizont mit: knapp über der Linie, und unten reicht das Bild bis zum Rand
      const unten = (sicht.y0 + sicht.h) * s, noetig = (unten - L * s + 60) / (1 - O.v); if (n > 0.01) { h = misch(h, Math.max(h * 0.8, noetig), n); w = h * O.w / O.h; x = (sicht.x0 + sicht.w / 2) * s - w / 2; y = misch(y, L * s - 40 - O.v * h, n); }
    }
    nimm("himmel"); bild("uT", 0, TX.get(O.name)); bild("uNo", 1, TX.get("rausch")); u4("uA", sicht.x0 * s, sicht.y0 * s, sicht.w * s, sicht.h * s); u4("uB", x, y, w, h); u4("uC", O.v, L * s, k, vorn ? 1 : 0); u4("uD", state.zeit, kamera.wetter * 0.55, O.name.includes("2-") ? 1 : 0, kamera.wellen);
    const gischt = S.phase === "auf" ? 1 - S.seit / K.AUF : S.phase === "fall" ? 1 : 0.25; u4("uTa", pose.P[0] * am(k) * s, 110 * am(k) * s, gischt, 213 / (42 * platz(k).m * s)); lichterSetzen(s); voll();
  }
  const ke = new Float32Array(20), kg = new Float32Array(20);
  function maleFigur(S, teilNr, spiegel) {
    const k = S.koloss, F = kern.KOLOSSE[k], L = platz(k), f = farbe(S), r2 = runde2(S), [h, x, n] = figurBilder(k); if (!TX.has(h) || !TX.has(n)) return;
    nimm("figur"); ui("uArt", k); ui("uTeil", teilNr); u4("uK", ...KK); u4("uF", L.m, L.y0, F.oben, spiegel || 0); gl.uniform4fv(P.u.uP, pose.P); bild("uH", 0, TX.get(h)); bild("uX", 1, TX.get(x) || TX.get(h)); bild("uN", 2, TX.get(n)); bild("uNo", 3, TX.get("rausch"));
    F.kerne.forEach(([px, py], i) => { ke[i * 4] = px - 328.5; ke[i * 4 + 1] = py - F.oben; ke[i * 4 + 2] = bruch[i] * [1, 0.86, 0.78][k]; ke[i * 4 + 3] = hitze[i]; kg[i * 4] = RADIUS[k][i]; kg[i * 4 + 1] = glut[i]; }); gl.uniform4fv(P.u.uKe, ke); gl.uniform4fv(P.u.uKg, kg);
    const da = S.phase === "auf" ? 1 - sanft(0.2, 1, S.seit / K.AUF) : 0; u4("uS", schaden, state.zeit, [0.1, 0.05, 0.04][k] * weich(blick.weit) + 0.5 * da, 0); u3("uDf", f.dunst[r2]); u3("uGl", f.glut); u3("uTon", f.ton[r2]); u1("uLinie", k === 1 ? meer : linie(S)); u1("uNah", 0.8 * sanft(0.7, 0.1, blick.weit)); lichterSetzen();
    gl.bindVertexArray(netz.vao); gl.drawElements(gl.TRIANGLES, netz.n, gl.UNSIGNED_SHORT, 0);
  }
  function maleScherben(S) {
    for (const q of scherben) {
      const [h, x, n] = figurBilder(q.k), L = platz(q.k), F = kern.KOLOSSE[q.k], u = q.t / q.d; if (!TX.has(h)) continue; nimm("scherbe"); u4("uK", ...KK); u4("uF", L.m, L.y0, F.oben, 0); ui("uArt", q.k); ui("uTeil", 0); gl.uniform4fv(P.u.uP, q.P); bild("uH", 0, TX.get(q.ganz && !q.zurueck ? x : h) || TX.get(h)); bild("uN", 1, TX.get(n));
      const z = q.ganz ? 46 : 23, sp = q.ganz ? Math.ceil(670 / z) : 7, n2 = q.ganz ? sp * Math.ceil(880 / z) : sp * sp; u4("uQ", q.x, q.y, q.zurueck ? q.t * q.t * 0.6 : q.t, z); u4("uR", sp, q.ganz ? 1 : 0, q.wucht, q.saat); u4("uS", 1.5 * (1 - u * 0.6), 0.35 * (1 - u), 0, q.zurueck ? 1 : 1 - sanft(0.72, 1, u)); u3("uGl", farbe(S).glut); gl.bindVertexArray(netzLeer); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n2);
    }
  }
  const verborgen = (S) => scherben.some((q) => q.ganz) || (S.koloss === 2 && S.phase === "fall" && S.seit >= 136);
  function maleDinge(name) {
    const L = listen[name]; if (!L.n) return; nimm("ding"); u4("uK", ...KK); u1("uZ", state.zeit); ["rausch", "fx-feuer", "fx-staub", "fx-stoss", "teile", "griffe", "fahne", "fels", "seil"].forEach((n, i) => bild(["uNo", "uFe", "uSt", "uSo", "uTe", "uGr", "uFa", "uFs", "uSe"][i], i, TX.get(n)));
    gl.bindVertexArray(dingVao); gl.bindBuffer(gl.ARRAY_BUFFER, dingBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.f, 0, L.n * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.n);
  }

  // --- Alles Kleine in die Listen ------------------------------------------------
  const streu = (a) => { const q = Math.sin(a * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
  // Wo ein Griff zu sehen ist: Der Koloss lebt, und seine Griffe gehen mit
  const griffSicht = (S, g) => ortSicht(S.koloss, g.px, g.py, g.kern < 0 ? 0.72 : KERNTIEFE[S.koloss][g.kern]);
  // Was das Seil erreicht, glimmt auf; der Griff, zu dem es geht, leuchtet stark. Kein Zeichen liegt darüber: Das Licht
  // kommt aus dem Griff selbst – beim Titanen Glut, beim Leviathan Meeresleuchten, bei der Königin Licht im Kristall.
  const SCHEIN = [[1, 0.5, 0.16], [0.22, 0.9, 0.86], [0.42, 0.86, 1]], schein = new WeakMap(); let scheinZeit = 0;
  function griffeSetzen(S) {
    const a = kl((0.75 - blick.weit) * 2), t = state.zeit, dt = kl(t - scheinZeit, 0, 0.1); scheinZeit = t; if (a <= 0 || S.phase !== "klettern") return;
    const k = S.koloss, x0 = view.x0 - 60, x1 = view.x0 + view.w + 60, y0 = view.y0 - 60, y1 = view.y0 + view.h + 60, c = farbe(S).ton[runde2(S)], f = SCHEIN[k], frei = !state.endet && !S.beben?.an, nah = new Set(frei ? kern.reichbar(S) : []), zeigt = frei && zeiger ? kern.griffBei(S, ...zeiger(), (g) => griffSicht(S, g)) : null;
    for (const g of S.griffe) {
      if (g.x < x0 || g.x > x1 || g.y < y0 || g.y > y1) continue; const soll = frei && (g === zeigt || g === S.ziel || g === S.danach) ? 2 : nah.has(g) || g === S.am ? 1 : 0; let v = schein.get(g) ?? 0; v += (soll - v) * Math.min(1, dt * (soll > v ? 16 : 7)); schein.set(g, v);
      const [x, y] = griffSicht(S, g), wach = Math.min(1, v), voll2 = Math.max(0, v - 1), puls = ruhig() ? 1 : 1 + 0.08 * Math.sin(t * 2.3 + g.px) * wach + 0.16 * Math.sin(t * 7.5) * voll2, licht2 = (0.2 * wach + 0.42 * voll2) * puls * a, schimmer = (r, s) => rund("kern", x, y, r, A.GLOW, 0, f.map((q) => q * licht2 * s), 1, 0, 0);
      if (g.kern >= 0 && S.kerne[g.kern]) { if (v > 0.02) { const h = farbe(S).kern; rund("kern", x, y, 130 + 40 * voll2, A.GLOW, 0, h.map((q) => q * licht2 * 1.7), 1, 0, 0); if (voll2 > 0.02) rund("kern", x, y, 190, A.STERN, 0, h, 0.75 * voll2 * puls * a, 0, 0); } continue; }
      schatten("kern", x + 3, y + 5, 47, 0.5 * a); if (v > 0.02) schimmer(74 + 26 * voll2, 1); const h = 0.72 + 0.28 * wach + 0.1 * voll2; stempel("kern", `griff${k}`, x, y, GRIFFR, 0, c.map((q) => q * h), a);
      const s = (0.1 + 0.8 * wach + 0.75 * voll2) * puls * [1, 0.78, 0.42][k]; setz("kern", x, y, GRIFFR, 0, 0, GRIFFR, A.SCHEIN, 0, [s, s, s], a, ...UV[`glut${k}`]); if (voll2 > 0.02) { schimmer(46, 1.3); rund("kern", x, y, 88, A.STERN, 0, f, 0.55 * voll2 * puls * a, 0, 0); }
    }
  }
  function hakenSetzen(S, O) { // Seil und Haken, wie die Puppe sie führt (seilTakt)
    const Q = puppe, k = S.koloss, m = O.m, um = (q) => [O.x + (q[0] - Q.x) * m, O.y + (q[1] - Q.y) * m], dick = Math.max(2.5 * m, 1.1 / view.p), wand = S.phase === "klettern" ? 1 : 0, c = farbe(S).ton[runde2(S)].map((v) => misch(v, 1, 0.5)), hanf = c.map((v, i) => v * [[0.86, 0.76, 0.62], [0.66, 0.66, 0.68], [0.8, 0.68, 0.62]][k][i]), e = um(Q.leine[LEINEN - 1]), h = um(Q.leine[LEINEN]), w = Math.atan2(h[1] - e[1], h[0] - e[0]), r = Math.max(HAKENM * m, 7 / view.p), cx = h[0] - Math.cos(w) * 0.66 * r, cy = h[1] - Math.sin(w) * 0.66 * r, b = 0.823 * r, l = 1.08 * r, s = Math.sin(w), q = Math.cos(w), zelle = UV[`haken${k}${Math.floor((Q.haken.rolle % 1 + 1) % 1 * 8) % 8}`];
    const ende = rundung(Q.seil.map(um)), leine = rundung(Q.leine.slice(0, LEINEN).map(um).reverse()); for (const z of [ende, leine]) seilMalen("held", wand ? z.map(([x, y]) => [x + 5, y + 9]) : z, dick * 1.35, [0, 0, 0], wand ? 0.3 : 0.45);
    const haken = (x, y, f, a) => setz("held", x, y, -s * b, q * b, -q * l, -s * l, A.GLIED, 0, f, a, ...zelle); if (wand) haken(cx + 5, cy + 9, [0, 0, 0], 0.34); seilMalen("held", ende, dick, hanf); haken(cx, cy, c.map((v) => v * 1.05), 1);
    const g = Q.haken.fest && (S.am || S.ziel); if (wand && g && !(g.kern >= 0 && S.kerne[g.kern])) { const [x, y] = griffSicht(S, g); setz("held", x, y, GRIFFR, 0, 0, GRIFFR / 2, A.GLIED, 0, c, 1, ...UV[`vorn${k}`]); } seilMalen("held", leine, dick, hanf);
  }
  function heldSetzen(S, O) { // Fels, Schatten, Seil und Haken
    const dunkel = S.koloss === 1 || runde2(S) === 1, ton1 = farbe(S).ton[runde2(S)];
    if (O.fels > 0) { const b = 430 * O.fm; setz("held", O.fx + 4 * O.fm, O.fy + b * 0.17 + 6 * O.fm, b / 2, 0, 0, b * 0.203, A.FELS, 0, ton1.map((v) => v * 0.94), O.fels, 0, 0.1, 0.1, 0.12); schatten("held", O.fx, O.fy, 42 * O.fm, 0.5 * O.fels * (1 - (O.u || 0) * 4 > 0 ? 1 : 0)); }
    if (state.endet) { if (S.phase === "klettern") hakenSetzen(S, O); return; } const m = O.m; if (dunkel || S.phase === "fall" || S.phase === "anflug" && O.u > 0) rund("held", O.x, O.y + 26 * m, 125 * m, A.GLOW, 0, [1, 0.96, 0.88].map((v) => v * (S.phase === "fall" ? 0.4 : 0.2)), 1, 0, 0); else if (S.phase === "klettern") { schatten("held", O.x + 13, O.y + 46, 82, 0.62); schatten("held", O.x + 9, O.y + 4, 44, 0.4); }
    hakenSetzen(S, O);
  }
  function fuellen(S, O) {
    for (const k in listen) listen[k].n = 0; const t = state.zeit, k = S.koloss, f = farbe(S), m = platz(k).m, sichtbar = !verborgen(S), z = ZELLEN[k]; griffeSetzen(S); heldSetzen(S, O);
    // Die Kerne glühen, und wenn einer lädt, strömt Licht hinein
    if (sichtbar) for (let i = 0; i < 5; i += 1) { if (!S.kerne[i]) continue; const [x, y] = kernSicht(S, i), R = RADIUS[k][i] * m, g = glut[i], o = kl(0.35 + Math.max(0, g - 0.9)) * (k === 1 ? misch(0.2, 0.5, blick.weit) : 0.5); if (g > 0.6) rund("mitte", x, y, R * (2.2 + 1.5 * Math.max(0, g - 1)), A.GLOW, 0, f.kern.map((v) => v * o), 1, 0, 0); if (i === 4 && S.phase === "klettern") rund("mitte", x, y, R * 3.4, A.STERN, 0, f.kern, 0.35 + 0.15 * Math.sin(t * 3.4), 0, 0); }
    if (sichtbar) for (const q of S.baelle) if (!q.an) { const u = kl(q.t / q.warn), [x, y] = kernSicht(S, q.kern); for (let i = 0; i < 12; i += 1) { const p = (i * 0.618 + q.t * 1.3 * (1 + u)) % 1, w = i * 2.399 + p * 1.2, d = (1 - p) * (110 + 60 * u) * 1.5 + 14, a = p * u * 1.3; setz("mitte", x + Math.cos(w) * d, y + Math.sin(w) * d, Math.cos(w) * 22, Math.sin(w) * 22, -Math.sin(w) * 5, Math.cos(w) * 5, A.FUNKE, 0, [f.kugel[0] * a, f.kugel[1] * a, f.kugel[2] * a]); } rund("mitte", x, y, 50 + 130 * u * u, A.GLOW, 0, f.kugel.map((v) => v * 0.9 * u), 1, 0, 0); rund("mitte", x, y, 30 + 46 * u, A.GLOW, 0, [u, u, u], 1, 0, 0); rund("mitte", x, y, 190 * u, A.STERN, 0, f.kern, u, 0, 0); }
    // Die Augen brennen, wenn er gereizt ist
    if (sichtbar && grimm > 0.02) for (let l = 0; l < 4; l += 2) { const [x, y] = ortSicht(k, AUGEN[k][l], AUGEN[k][l + 1], 0.9), a = grimm * (0.85 + 0.15 * Math.sin(t * 17 + l)), c = k === 0 ? f.kern : f.glut; rund("mitte", x, y, (13 + 9 * grimm) * m, A.GLOW, 0, c.map((v) => v * 1.3 * a), 1, 0, 0); rund("mitte", x, y, 34 * grimm * m, A.STERN, 0, c, 0.6 * a, 0, 0); }
    // Wo seine Hand hinfährt, liegt ihr Schatten zuerst; vor dem Blitz knistert die Gasse
    const H = S.hieb; if (H && !state.endet) { if (H.a === "schlag" && H.t < H.warn + 0.3) { const u = kl(H.t / H.warn), r = misch(190, 104, u), aus = 1 - sanft(0.05, 0.3, H.t - H.warn); schatten("mitte", H.x, H.y + 6, r * 1.35, (0.35 + 0.55 * u) * aus); if (u > 0.5) schatten("mitte", H.x, H.y + 6, r * 0.9, (u - 0.5) * 1.1 * aus); } else if (H.a === "blitz" && H.t < H.warn) { const u = H.t / H.warn; for (let i = 0; i < (ruhig() ? 1 : 4); i += 1) { const y = view.y0 + view.h * zufaellig(), l = 60 + 90 * zufaellig(), x = H.x + wirr(24); setz("mitte", x, y, wirr(10), l / 2, l * 0.3, 0, A.BLITZ, zufaellig() * 9, [0.6, 0.8, 1], 0.5 + 0.7 * u, 1); } setz("mitte", H.x, view.y0 + view.h / 2, 80, 0, 0, view.h * 0.7, A.GLOW, 0, [0.16 * u, 0.24 * u, 0.34 * u], 1); } }
    // Teilchen, Filme, Brocken
    for (const p of teilchen) {
      const u = p.t / p.d, r = p.r2 === null ? p.r : misch(p.r, p.r2, 1 - (1 - u) * (1 - u)), a = p.a * (p.puls ? Math.sin(u * 3.14) : p.voll ? kl((1 - u) * 5) : p.art === A.RAUCH ? Math.min(1, u * u * 14) * (1 - u) : 1 - u);
      if (p.art === A.FUNKE) { const v = Math.hypot(p.vx, p.vy) || 1, l = r * 2 + v * 0.035, s = 1.2 * a; setz(p.l, p.x, p.y, p.vx / v * l, p.vy / v * l, -p.vy / v * r, p.vx / v * r, A.FUNKE, 0, [p.f[0] * s, p.f[1] * s, p.f[2] * s]); }
      else if (p.art === A.RAUCH) rund(p.l, p.x, p.y, r, A.RAUCH, p.w, [p.f[0] * a, p.f[1] * a, p.f[2] * a], a, 1 - a, 1, p.w);
      else if (p.art === A.GLOW) rund(p.l, p.x, p.y, r, A.GLOW, 0, [p.f[0] * a, p.f[1] * a, p.f[2] * a], 1, 0, 0);
      else if (p.art === A.RING) rund(p.l, p.x, p.y, r, A.RING, 0, [p.f[0] * a, p.f[1] * a, p.f[2] * a], 1, 0.3 * (1 - u) + 0.06, 0);
      else rund(p.l, p.x, p.y, r, p.art, p.zelle ?? p.w, p.f, a, 0, 0, p.w);
    }
    for (const q of filme) { const u = q.t / q.d, r = q.r2 ? misch(q.r, q.r2, u) : q.r; rund(q.l, q.x, q.y, r, q.art, q.b0 + u * (q.n - 0.01), q.f, q.a * (q.art === A.STAUB ? 1 - sanft(0.6, 1, u) : 1 - sanft(0.85, 1, u)), q.art === A.FEUER ? q.farbig : 0.5, 0, q.w); }
    // Was von oben kommt: der Brocken, sein Schatten an der Wand
    for (const q of S.steine) { if (q.y + q.r * 1.4 < view.y0) continue; const r = q.r * 1.24, c = f.ton[runde2(S)]; schatten("held", q.x + 12, q.y + 18, r * 1.3, 0.62); rund("vorn", q.x, q.y, r, A.TEIL, z + q.art % 3 + 6 * Math.floor(q.art / 3), c.map((v) => v * 1.12), 1, 0, 0, q.nr * 1.7 + q.dreht * q.t); }
    for (const q of S.baelle) if (q.an) { rund("vorn", q.x, q.y, q.r * 3.4, A.GLOW, 0, f.kugel.map((v) => v * 0.6), 1, 0, 0); rund("vorn", q.x, q.y, q.r * 1.1 / 0.46, A.KUGEL, q.nr * 1.7 + q.t * 3, f.kugel, 1, k, t + q.nr); }
    const mx = view.x0 + view.w / 2, my = view.y0 + view.h / 2; for (const q of brocken) { const s = 1200 / Math.max(60, 1200 - q.z), r = q.r * s * 1.25, c = Math.cos(q.w), n = Math.sin(q.w), ki = 0.45 + 0.55 * Math.abs(Math.cos(q.kipp)), h = kl(0.55 + 0.5 * Math.cos(q.kipp * 1.3) + 0.2 * s, 0.4, 1.35); setz("vorn", mx + (q.x - mx) * s, my + (q.y - my) * s, c * r, n * r, -n * r * ki, c * r * ki, A.TEIL, q.zelle, [h, h, h], Math.min(1, q.t * 14) * (1 - sanft(820, 1090, q.z))); }
    if (fahne) { const M = am(k), u = fahne.t, h = 260 * M, w = 0.07 * Math.sin(u * 5.2) * sanft(0.6, 1, u), c = Math.cos(w) * h, s = Math.sin(w) * h; setz("mitte", (view.hoch ? 120 : 260) * M, linie(S) + (150 - 330 * sanft(0.05, 0.75, u) + 420 * sanft(2.3, 3.1, u)) * M, c * 0.606, s * 0.606, -s, c, A.FAHNE, 0, f.ton[runde2(S)], 1); }
    for (const b of blitze) { const u = b.t / b.d, a = (1 - u) * (0.6 + 0.4 * Math.sin(b.t * 90)) * (ruhig() ? 0.3 : 1), dx = b.x1 - b.x0, dy = b.y1 - b.y0, n = Math.hypot(dx, dy), br = n * (b.dick || 0.22), l = b.fern ? "hinten" : b.dick ? "vorn" : "mitte"; setz(l, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, dx / 2, dy / 2, -dy / n * br, dx / n * br, A.BLITZ, b.s, [0.55, 0.7, 1], a * (b.fern ? 0.7 : b.dick ? 1.9 : 1.3), 1); if (b.dick) continue; const x = misch(b.x0, b.x1, 0.5), y = misch(b.y0, b.y1, 0.5); setz(l, x + dy * 0.1, y + dy * 0.2, dy * 0.12, dy * 0.2, -n * 0.05, n * 0.03, A.BLITZ, b.s + 3, [0.5, 0.65, 1], a * 0.5, 0); }
  }

  const uq = new Float32Array(12);
  function zeichnen() {
    if (!gl || grafikWeg || !view.cssW) return; const S = lauf();
    if (!bereit || !S || (state.phase === "bereit" && !demoDa)) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.05, 0.047, 0.07, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const w = Math.max(2, Math.round(canvas.width * guete.stufe)), h = Math.max(2, Math.round(canvas.height * guete.stufe)); flaechen(w, h); ausschnittSetzen(S);
    const b = kamera.beben * gr(), t = state.zeit, z = kamera.zoom, bx = b ? b * (0.6 * Math.sin(t * 71) + 0.4 * Math.sin(t * 113 + 1)) : 0, by = b ? b * (0.6 * Math.cos(t * 83) + 0.4 * Math.sin(t * 97 + 2)) : 0; sicht.w = view.w / z; sicht.h = view.h / z; sicht.x0 = view.x0 + (view.w - sicht.w) / 2 + bx; sicht.y0 = view.y0 + (view.h - sicht.h) / 2 + by; KK[0] = sicht.x0; KK[1] = sicht.y0; KK[2] = 2 / sicht.w; KK[3] = 2 / sicht.h;
    const O = heldOrt(S), k = S.koloss, zu = verborgen(S), klettert = S.phase === "klettern", held = () => { maleDinge("held"); heldBauen(O); netzMalen("glieder", klettert ? 1.1 : 1.04, S.phase === "fall" ? 1 - sanft(0.75, 0.86, S.seit / K.FALL) : 1, farbe(S).ton[runde2(S)].map((v) => misch(v, 1, 0.35))); };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); lichterSammeln(S); fuellen(S, O);
    auf(FF.bild); gl.disable(gl.BLEND); gl.clearColor(0.05, 0.05, 0.07, 1); gl.clear(gl.COLOR_BUFFER_BIT); himmelOrt(S); maleHimmel(S, false); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    maleDinge("hinten"); tentakelHinten(S); const arm = k === 0 && S.hieb && S.hieb.a !== "blitz" && S.hieb.t > S.hieb.warn * 0.5 ? S.hieb.seite : 0;
    if (k === 2 && !zu) maleFigur(S, 0, linie(S) + 6); if (!zu) maleFigur(S, 0, 0); if (k === 0) { if (arm >= 0) maleFigur(S, 1, 0); if (arm <= 0) maleFigur(S, 2, 0); } maleDinge("kern");
    maleScherben(S); maleDinge("mitte"); if (klettert) held(); if (k < 2) maleHimmel(S, true); if (k === 1 && blick.weit > 0.3) maleFigur(S, 0, meer + 8); if (!klettert) held(); handMalen(S); maleDinge("vorn");
    // Leuchten: nur was heller ist als der Himmel, zweimal weich gezogen
    gl.disable(gl.BLEND); auf(FF.a1); nimm("hell"); bild("uT", 0, FF.bild.t); u2("uE", 1 / FF.w, 1 / FF.h); u1("uS", [0.9, misch(0.92, 0.62, blick.weit), 0.92][k]); voll();
    const ziehen = (a, b2) => { nimm("weich"); auf(b2); bild("uT", 0, a.t); u2("uE", 1 / a.w, 0); voll(); auf(a); bild("uT", 0, b2.t); u2("uE", 0, 1 / a.h); voll(); }; ziehen(FF.a1, FF.b1); auf(FF.a2); nimm("weich"); bild("uT", 0, FF.a1.t); u2("uE", 1 / FF.a1.w, 1 / FF.a1.h); voll(); ziehen(FF.a2, FF.b2); ziehen(FF.a2, FF.b2);
    auf(null); nimm("schluss"); bild("uT", 0, FF.bild.t); bild("uW1", 1, FF.a1.t); bild("uW2", 2, FF.a2.t); bild("uNo", 3, TX.get("rausch")); const a = view.w / view.h; u4("uA", a, t, kamera.nebel, k === 1 && !runde2(S) ? 0.6 : 0); u4("uB", kamera.blitz * 0.55, kamera.saum, kamera.grau, 0.9); u4("uC", kamera.tropfen, 0, 0, 0);
    const N = ahnen, nf = farbe(S).nebel[runde2(S)], nT = N.da ? TX.get(welt(N.k)) : null; bild("uSi", 4, nT || TX.get("rausch")); if (N.da) { // der Dunst nimmt schon die Farbe der nächsten Welt an
      const andere = S.phase === "fall", vor = (k + 2) % 3, q = farbe({ koloss: andere ? N.k : vor }).nebel[runde2({ nr: andere ? S.nr + 1 : S.nr - 1 })], u = 0.5 * (andere ? sanft(VORHER - 30, VORHER, N.t) : 1 - sanft(VORHER, VORHER + 22, N.t)), L = platz(N.k), M = am(N.k), im = andere ? [0, nochUnten(N.k, N.t)] : [pose.P[0], pose.P[1]];
      u3("uNf", nf.map((v, i) => misch(v, q[i], u))); u4("uSo", im[0] * M, L.y0 + im[1] * M, L.m, kern.KOLOSSE[N.k].oben); u4("uSw", sicht.x0, sicht.y0, sicht.w, sicht.h); u4("uSp", nT ? N.da : 0, N.augen, N.blitz, L.y0 + (LINIE[N.k] - OBEN[N.k]) * L.m); u4("uAu", ...AUGEN[N.k]); const F2 = farbe({ koloss: N.k }); u3("uAf", N.k === 0 ? F2.kern : F2.glut);
    } else { u3("uNf", nf); u4("uSp", 0, 0, 0, 0); }
    for (let i = 0; i < 3; i += 1) { const q = wellen[i]; if (q) { uq[i * 4] = (q.x - sicht.x0) / sicht.w * a; uq[i * 4 + 1] = 1 - (q.y - sicht.y0) / sicht.h; uq[i * 4 + 2] = q.r; uq[i * 4 + 3] = q.st; } else uq[i * 4 + 3] = 0; } gl.uniform4fv(P.u.uQ, uq); voll();
  }

  // --- Auflösung: wird es zäh, wird das Bild etwas gröber statt langsamer --------
  const guete = { stufe: 1, ms: 16, uhr: 0, fest: false };
  function gueteMessen(ms) {
    if (guete.fest || ms > 250 || !bereit) return; guete.ms += (ms - guete.ms) * 0.05; guete.uhr += ms; if (guete.uhr < 1500) return;
    if (guete.ms > 22 && guete.stufe > 0.5) { guete.stufe = Math.max(0.5, guete.stufe * (guete.ms > 34 ? 0.72 : 0.86)); guete.uhr = 0; guete.ms = 17; }
  }
  function messen() {
    if (!canvas || !feld) return; const cssW = Math.max(120, feld.clientWidth), cssH = Math.max(120, feld.clientHeight), dpr = guete.fest ? guete.fest : shellApi.bildpunkte(cssW, cssH, 2.5), frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return; const hoch = view.hoch; Object.assign(view, { cssW, cssH, dpr, frei }); view.hoch = cssW / cssH < 0.9;
    const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    // Beim Klettern sind je Vorlagenpunkt gut vier Weltpunkte zu sehen: Da reicht das kleine Bild nur auf ganz kleinen Schirmen.
    grossErlaubt = Math.max(pw, ph) > 1700; nahErlaubt = Math.min(ph / NAH_H, pw / NAH_B) * 4.5 > 2.6; host.style.setProperty("--gol-frei", `${frei}px`);
    const S = lauf(); if (bereit && hoch !== view.hoch && S) welche(S.nr); if (S) ausschnittSetzen(S);
  }

  // ---------------------------------------------------------------------------
  // Züge: je Eingabe einer. a: der Schritt, in dem sie geschah; b: was es war,
  // und wie lange die beiden davor her sind; c: die laufende Nummer, dazu was
  // die beiden davor waren. So reisst ein verlorener Zug kein Loch.
  // ---------------------------------------------------------------------------
  let liveMs = -9;
  function meldeZug(art) {
    if (state.phase !== "spiel" || state.stumm) return;
    const T = state.S.tick, nr = Math.min(4095, state.zugNr), [v1, v2] = state.zugVor; state.zugNr += 1; state.zugVor = [{ T, art }, v1];
    aufnahme?.zug(state.S.punkte, { a: T, b: art, c: nr });
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const her = (v, von) => (v ? Math.min(65535, von - v.T + 1) : 0), ort = { a: T, b: art + 128 * (her(v1, T) + 65536 * (v2 ? her(v2, v1.T) : 0)), c: nr + 4096 * ((v1?.art || 0) + 128 * (v2?.art || 0)) }, ms = performance.now(), punkte = state.S.punkte;
    if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, ort), 3); else { liveMs = ms; live.zug(punkte, ort); }
  }
  function nachTat(S) { ereignisse(S); if (S.punkte !== state.punkte && !state.demo) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art); if (ok) meldeZug(art); nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Der Finger zeigt, zu welchem Griff es geht (kern.griffBei). Wer ihn liegen lässt und zum nächsten
  // Griff schiebt, zieht sich dorthin. Tasten: Pfeile oder A, W, D für schräg und gerade hinauf, die
  // Leertaste zum Festhalten.
  // ---------------------------------------------------------------------------
  // Es zählt, was zuletzt gedrückt hat: Wer mit zwei Daumen abwechselt, muss
  // den ersten nicht vorher heben.
  let haelt = null, zielte = null, zeiger = null;
  const weltOrt = (cx, cy) => { const r = canvas.getBoundingClientRect(); return [view.x0 + (cx - r.left) / view.p, view.y0 + (cy - r.top) / view.p]; };
  const sicher = (g) => (g ? TU.GRIFF + state.S.griffe.indexOf(g) : -1), bei = (x, y, genau) => sicher(kern.griffBei(state.S, x, y, (g) => griffSicht(state.S, g), genau));
  function druck(wer, art) { haelt = wer; return handle(art); }
  function zielen(wer, cx, cy) { const S = state.S; zielte = [cx, cy]; if (S.phase !== "klettern" || (S.beben && S.zust === "griff")) return druck(wer, TU.HALT); const art = bei(...weltOrt(cx, cy)); return druck(wer, art < 0 ? TU.HALT : art); }
  function los(wer = haelt) { if (haelt === null || wer !== haelt) return; haelt = null; handle(TU.LOS); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch { /* der Finger ist schon weg */ }
    zielen(event.pointerId, event.clientX, event.clientY);
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") { const x = event.clientX, y = event.clientY; zeiger = state.phase === "spiel" && !event.target.closest("button, a, input") ? () => weltOrt(x, y) : null; }
    if (state.phase !== "spiel" || state.endet || event.pointerId !== haelt || !zielte || state.S.phase !== "klettern" || state.S.beben) return;
    // Erst wenn sich der Finger selbst bewegt hat: Fährt nur das Bild unter ihm durch, will er nichts Neues.
    if (Math.hypot(event.clientX - zielte[0], event.clientY - zielte[1]) < 26) return; const art = bei(...weltOrt(event.clientX, event.clientY), true); if (art < 0) return;
    zielte = [event.clientX, event.clientY]; if (state.S.griffe[art - TU.GRIFF] !== state.S.ziel) handle(art);
  });
  host.addEventListener("pointerleave", () => { zeiger = null; });
  window.addEventListener("pointerup", (event) => los(event.pointerId));
  window.addEventListener("pointercancel", (event) => los(event.pointerId));
  window.addEventListener("blur", () => los());
  document.addEventListener("visibilitychange", () => { if (document.hidden) los(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTEN = { ArrowLeft: () => TU.LINKS, KeyA: () => TU.LINKS, ArrowRight: () => TU.RECHTS, KeyD: () => TU.RECHTS, Space: () => TU.HALT, ArrowUp: hinauf, KeyW: hinauf };
  function hinauf() { const S = state.S, [x, y] = kern.hand(S); return S.phase === "klettern" ? sicher(kern.griffBei(S, x, y - 2 * K.REIHE)) : TU.HALT; }
  document.addEventListener("keydown", (event) => {
    const s = TASTEN[event.code], start = event.code === "Space" || event.code === "Enter"; if ((!s && !start) || event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA" || tag === "A") return;
    if (state.phase === "spiel" && !state.endet) { event.preventDefault(); if (s && !event.repeat) { zeiger = null; const art = s(); druck(event.code, art < 0 ? TU.HALT : art); } return; }
    if (!event.repeat && state.phase === "bereit" && !shell.live && bereit) { event.preventDefault(); losGehts(); }
  });
  document.addEventListener("keyup", (event) => los(event.code));

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function schritte(S, Q) { if (Q) for (const e of kern.pilot(S, Q)) { if (kern.tu(S, e.art) && !state.demo) meldeZug(e.art); nachTat(S); } kern.schritt(S); if (S.ereignis.length || S.punkte !== state.punkte) nachTat(S); if (!state.stumm && !S.aus) heldSchritt(S); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 16);
    while (state.rest >= 1 && !S.aus) { state.rest -= 1; schritte(S, state.autopilot); }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist er erst mitten im Aufstieg am zweiten Koloss.
  const DEMO_SAATEN = [107, 193, 376], DEMO_S = 30, DEMO_AB = 420; let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length), demoDa = false;
  const demoLauf = (saat) => { const S = kern.neuerLauf(saat * 7919), Q = kern.pilotNeu({ guete: "fehlerlos", saat }); for (let n = 0; n < 9000 && !S.aus && (S.nr < 1 || S.phase !== "klettern" || S.y > -DEMO_AB); n += 1) { for (const e of kern.pilot(S, Q)) kern.tu(S, e.art); kern.schritt(S); S.ereignis.length = 0; } return { S, Q }; };
  function demoNeu() {
    let D; for (let mal = 0; mal < DEMO_SAATEN.length; mal += 1) { demoNr = (demoNr + 1) % DEMO_SAATEN.length; D = demoLauf(DEMO_SAATEN[demoNr]); if (!D.S.aus) break; }
    state.demo = { ...D, rest: 0, bis: D.S.tick + DEMO_S * HZ }; kolossDa(D.S); puppe = neuerHeld(D.S.x, D.S.y); blickNeu(D.S); for (let i = 0; i < 5; i += 1) bruch[i] = wunde(D.S, i); kamera.nebel = 0; scherben.length = 0;
  }
  function demoTakt(dt) {
    if (!demoDa) return; if (!state.demo || state.demo.S.aus || state.demo.S.nr > 1 || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 16);
    while (D.rest >= 1 && !D.S.aus) { D.rest -= 1; schritte(D.S, D.Q); }
  }
  function takt(dt) {
    state.zeit += dt; if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt); else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    const S = lauf(); if (!S || !bereit) return; if (state.endet) dt *= misch(0.3, 1, sanft(0.05, 0.6, state.zeit - state.endet)); blickTakt(dt, S); ausschnittSetzen(S); poseTakt(dt, S); bilderTakt(dt, S); kulissenTakt(S); anzeigeTakt(S); dortTakt(S);
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop); const ms = now - last, dt = kl(ms / 1000, 0, 0.1); last = now; gueteMessen(ms); messen(); if (warteschlange.length) warteschlange.shift()(); takt(dt); zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen: derselbe Lauf aus Saat und Zügen
  // ---------------------------------------------------------------------------
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const b = Math.max(0, Math.round(z.b || 0)), c = Math.max(0, Math.round(z.c || 0)), nr = c % 4096, alt = Math.floor(c / 4096), her = Math.floor(b / 128), d1 = her % 65536, d2 = Math.floor(her / 65536), l = [];
    if (d1 && d2 && nr > zugErwartet + 1) l.push({ nr: nr - 2, art: Math.floor(alt / 128), a: z.a - d1 - d2 + 2, t: z.t });
    if (d1 && nr > zugErwartet) l.push({ nr: nr - 1, art: alt % 128, a: z.a - d1 + 1, t: z.t });
    if (nr >= zugErwartet) { l.push({ nr, art: b % 128, a: z.a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; kern.tu(S, e.art); nachTat(S); } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) schritte(state.S); }
  function gerechnet() { state.stumm = false; abgleichen(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function neuAufbauen() { const bis = state.S.tick; state.stumm = true; state.S = kern.neuerLauf(state.saat); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); gerechnet(); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? HZ * 1.1 : 3, ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : 0) - verzug;
    // Vorgespult: Bis kurz davor wird ohne Bild und Ton gerechnet.
    if (ziel - state.S.tick > HZ * 3) { state.stumm = true; for (let n = 0; n < 90000 && state.S.tick < ziel - HZ && !state.S.aus; n += 1) zuschauSchritt(); gerechnet(); }
    for (let n = 0; n < HZ * 3 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden(); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return; if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); state.demo = null; state.phase = "zuschauen"; shell.setPhase("play"); alleWeg(); kolossDa(state.S); poseNeu(); state.S.ereignis.length = 0;
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  const ENDE_MS = 1750;
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; ladeEl?.remove(); ladeEl = null; haelt = null; alleWeg(); fahne = null; kamera.nebel = 0; shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kids()?.vibrate?.(8); poseNeu(); kolossDa(state.S); ton("goliath.start", { laut: 0.8 });
  }
  function startRun() {
    if (grafikWeg && gl) { if (!shell.live) { location.reload(); return; } gl = null; } // die Grafik ist während der Runde ausgestiegen
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.saat = kern.neueWelt(() => zufall.zahl());
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, rest: 0, zugNr: 0, zugVor: [], stumm: false }); if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    haelt = zeiger = null; fahne = null; bebenMal = zuege = 0; alleWeg(); Object.assign(kamera, { beben: 0, zoom: 1, saum: 0, blitz: 0, grau: 0, nebel: 0, tropfen: 0, wetter: 0, wellen: 0 });
    shell.setCount(0); gegner?.runde(); shell.clear(); promptEl = shell.el("p", "cm-prompt gol-prompt", "Drück auf einen Griff, und das Seil zieht dich hin. Schnell klettern gibt Punkte, jeder zerstörte Kern auch."); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    state.S = kern.neuerLauf(state.saat); messen(); ausschnittSetzen(state.S);
    if (!gl) { promptEl.hidden = true; feld.append(shell.el("p", "gol-fehler", grafikWeg ? "Die Grafik ist ausgestiegen – bitte die Seite neu öffnen." : "Dieses Gerät kann die Grafik nicht zeigen (WebGL 2 fehlt).")); return; }
    if (!demoDa) { ladeEl = shell.el("div", "gol-laden"); ladeEl.append(shell.el("div", "gol-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = !bereit; } else { welche(0); demoNeu(); }
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  // Eine Leinwand für den ganzen Besuch: Ihr Grafikspeicher bleibt über die Runden.
  function buildPlatz() {
    const platz1 = shell.el("div", "gol-platz"); feld = shell.el("div", "gol-feld"); if (!canvas) { canvas = shell.el("canvas", "gol-bild"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Ein Kletterer hängt am Seil an einem riesigen Koloss"); grafikStarten(); }
    nameEl = shell.el("div", "gol-name"); ratEl = shell.el("div", "gol-rat"); ratText = ""; tempoEl = shell.el("div", "gol-tempo"); tempoEl.append(shell.el("b", "", ""), shell.el("i", ""), shell.el("span", "", "Tempo")); malStand = 0; balken = -1; wegEl = shell.el("div", "gol-weg"); wegStand = ""; for (let i = 0; i < 5; i += 1) wegEl.append(shell.el("i", i === 4 ? "gol-auge" : "")); wegEl.append(shell.el("b", ""));
    dortEl = ["gol-links", "gol-rechts"].map((q) => shell.el("div", `gol-dort ${q}`)); feld.append(canvas, nameEl, ...dortEl, wegEl, tempoEl, ratEl); platz1.append(feld); return platz1;
  }
  function grafikStarten() {
    try { gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false }); } catch { gl = null; } if (!gl) return;
    for (const k in PLAN) PROG[k] = programm(...PLAN[k], k);
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault(); grafikWeg = true; if (state.phase === "spiel") { finish(); return; } stopLoop(); if (state.phase === "ende" || shell.live) return; let vorhin = 0; try { vorhin = +sessionStorage.getItem("goliath.neu") || 0; sessionStorage.setItem("goliath.neu", String(Date.now())); } catch { /* privat */ }
      if (Date.now() - vorhin > 60000) { const neu = () => { if (!document.hidden) location.reload(); }; neu(); document.addEventListener("visibilitychange", neu); } else { gl = null; startRun(); }
    });
  }
  let ladeAnteil = 0, ersteBilder = null;
  function ladeStand(k) { ladeAnteil = k; ladeEl?.firstChild?.style.setProperty("--k", String(k)); }
  // Ab jetzt startet ein Tipp die Runde; die Vorführung wartet noch auf ihren Koloss.
  async function demoLaden() { await Promise.all([...figurBilder(1), himmelName(1), ...handBilder(1)].map(lade)); demoDa = true; ladeEl?.remove(); ladeEl = null; if (state.phase === "bereit") demoNeu(); }
  async function laden() {
    if (!gl) return; bauen(); messen(); const erst = [...figurBilder(0), himmelName(0), "glieder", "griffe", "seil", "fels", "teile", "fx-feuer", "fx-staub"]; let n = 0; await Promise.all(erst.map((q) => lade(q).then(() => { n += 1; ladeStand(n / erst.length); })));
    try { for (const k in PROG) fertig(PROG[k]); } catch (e) { console.error(e); gl = null; startRun(); return; }
    bereit = true; if (promptEl) promptEl.hidden = false; await demoLaden();
    // Alles Weitere im Hintergrund, der Reihe nach
    for (const q of [...handBilder(0), "fx-stoss", ...figurBilder(2), himmelName(2), ...handBilder(2), "fahne"]) await lade(q);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 2), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
    window.setTimeout(() => { zahlEl.textContent = String(ziel); }, dauer + 150); // auch wenn gerade nichts gezeichnet wird
  }
  const GRUND = { stein: ["Ein Brocken hat dich getroffen"], ball: ["Ein Geschoss hat dich getroffen"], hand: ["Seine Hand hat dich erwischt", "Ein Tentakel hat dich erwischt", "Ihre Hand hat dich erwischt"], blitz: ["Der Blitz hat dich getroffen"], abgestuerzt: ["Abgestürzt", "Ins Meer gestürzt", "Abgestürzt"], abgeschuettelt: ["Abgeschüttelt. Halt gedrückt, wenn er bebt"] };
  function rechnung(S) {
    const Q = S.konto, zeile = (was, punkte) => (punkte ? { was, punkte } : null); if (!Q.kern && !Q.auge) return null;
    return [zeile("Höhe", Q.hoehe), zeile(S.zahlKern === 1 ? "1 Kern zerstört" : `${S.zahlKern} Kerne zerstört`, Q.kern), zeile(S.gestuerzt === 1 ? "1 Goliath gestürzt" : `${S.gestuerzt} Goliaths gestürzt`, Q.auge), zeile("Tempo", Q.tempo)].filter(Boolean);
  }
  function finish() {
    if (state.phase === "zuschauen") return; clearStep(); stopLoop(); kulissenAus(); if (state.phase === "ende") return;
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS)) meldeZug(TU.SCHLUSS); state.grund = "zeit"; }
    haelt = null; const S = state.S, punkte = S.punkte, worte = GRUND[state.grund] || []; state.phase = "ende"; state.punkte = punkte; state.dauer = S.tick / HZ; gegner?.takt(punkte); const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null; for (const e of [wegEl, tempoEl, ratEl, ...dortEl]) e?.classList.remove("gol-an");
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({ label: "Punkte", points: punkte, rechnung: rechnung(S), detail: [worte[S.koloss] || worte[0], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    }); zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Goliath", area: "geschwindigkeit", accent: "#C8562B", accentDark: "#6d2a12", clock: false, onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "goliath", fassung: "z6", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "goliath", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z6", zufall }) || null; }
  startRun(); ersteBilder = laden(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); }); window.addEventListener("pageshow", (e) => { if (e.persisted && !frame && state.phase !== "ende" && gl) { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: die ersten n Griffe – für die Prüfung «dieselbe Welt».
  const kursText = (n = 20) => kern.neuerLauf(state.saat).griffe.slice(0, n).map((g) => `${g.x.toFixed(2)}/${g.y.toFixed(2)}`).join("\n");
  // Für die Prüfskripte und die Vorführung.
  window.LernappGoliath = {
    K, kern, state, view, blick, takt, zeichnen, losGehts, neu: startRun, stopLoop, kursText, messen, druck, zielen, los, griffSicht, kamera, pose, sturz, guete, zahl, finish, grimm: () => grimm, ahnen, heldOrt: () => heldOrt(lauf()), puppe: () => puppe, kernSicht: (i) => kernSicht(lauf(), i), zurSeite: (x, y) => [(x - view.x0) * view.p, (y - view.y0) * view.p], bereit: () => bereit, alles: () => !laufend.size && TX.has("fahne"), lade, TX,
    // Für Bilder: volle Schärfe, ohne Rücksicht aufs Tempo
    scharf(dpr = 1) { guete.fest = dpr; guete.stufe = 1; view.cssW = 0; messen(); }, halt() { stopLoop(); }, weiter() { if (!frame && gl) { last = performance.now(); frame = window.requestAnimationFrame(loop); } }, fertigMalen() { const p = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; },
    springe(nr) { const S = state.S; S.nr = nr - 1; S.phase = "fall"; S.seit = 99999; kern.schritt(S); ereignisse(S); poseNeu(); alleWeg(); }, nachTat,
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; }, halte: (saat) => zufall.halte?.(saat),
  };
})();
