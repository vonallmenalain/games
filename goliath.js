/*
 * goliath.js – Goliath.
 *
 * Ein Koloss, höher als die Berge, schleudert glühende Kugeln auf einen
 * einzelnen Wächter. Der hat nur eine Linie aus Licht: Mit dem Finger
 * gezogen, wirft sie die Kugel nach dem Spiegelgesetz zurück – die Neigung
 * entscheidet, welchen Kern sie trifft. Sind alle Kerne tot, feuert das Auge
 * seinen Dauerstrahl, und den muss man ihm ins Gesicht zurücklenken.
 *
 *   Kern      rechnet in festen Schritten (60 je Sekunde), kennt nur Saat und
 *             Eingaben; daraus entstehen Wiedergabe, Turnier und Prüfung.
 *   Pose      Feder und Gelenke der Figur, nur fürs Auge.
 *   Zeichnen  WebGL2: Himmel, Figur (heil und kaputt deckungsgleich, mit
 *             Tiefe und Normalen, also echt beleuchtet), Wolken oder Wasser
 *             davor, Wächter, Lichter, Schlussbild mit Leuchten und Stosswelle.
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
    const HZ = 60, GRAD = Math.PI / 180, MITTE = 960;
    // Was der Spieler tut. Eine Linie zählt, wenn der Finger sie loslässt oder
    // die Kugel sie erreicht; unter dem Strahl gilt sie laufend (HALTEN).
    const TU = { START: 0, LINIE: 1, HALTEN: 2, LOS: 3, SCHLUSS: 4 };
    const K = {
      LEBEN: 78,            // so lange steht eine losgelassene Linie
      LANG: 260, KURZ: 44,  // längste und kürzeste Linie
      LINIEN: 3,            // so viele stehen höchstens zugleich
      RUECK: 36,            // Flug zurück zum Koloss
      HALT: 5,              // Bildstillstand beim Treffer
      AUF: 104, AUF1: 70,   // ein Koloss steht auf
      FALL: 216,            // und bricht zusammen
      SAMMELN: 104, ZIELEN: 34, BRENNEN: 430, LUFT: 84, // der Strahl
      GLUT: 84, BRAND: 54,  // so lange muss er den Kern treffen, so lange hältst du ihn aus
      PUNKT: 20, DOPPEL: 80, KOLOSS: 50,
      SEHWEITE: 26,         // bis zu diesem Wurf zeigt das Licht, wohin die Kugel prallt
    };
    // Die Kolosse. Kerne in Bildpunkten der Vorlage (Mitte 328.5, oben = Scheitel);
    // mass und y0 stehen für quer (wy 940) und ganz hoch (wy 1440), dazwischen
    // gemischt. Der letzte Kern ist das Auge, aus dem am Schluss der Strahl kommt.
    const KOLOSSE = [
      { name: "titan", oben: 33, mass: [1.587, 1.62], y0: [24, 24], kerne: [[142, 207.5], [516, 207.5], [328.5, 281.5], [328.5, 423.5], [328.5, 92]], arme: [2, 3] },
      { name: "leviathan", oben: 17, mass: [1.04, 1.5], y0: [-58, 10], kerne: [[153, 405.5], [504, 405.5], [327, 549], [327, 762], [328.5, 247]], arme: [] },
      { name: "koenigin", oben: 12, mass: [1.02, 1.5], y0: [0, 0], kerne: [[225, 299.5], [433, 299.5], [328.5, 406], [328.5, 518], [328.5, 175.5]], arme: [] },
    ];
    // Wo der Koloss bei diesem Wächterstand steht: Mass, Scheitel, Kernorte.
    function stellung(k, wy) {
      const F = KOLOSSE[k], h = Math.max(0, Math.min(1, (wy - 940) / 500)), m = F.mass[0] + (F.mass[1] - F.mass[0]) * h, y0 = F.y0[0] + (F.y0[1] - F.y0[0]) * h;
      return { m, y0, kerne: F.kerne.map(([x, y]) => [Math.round(MITTE + (x - 328.5) * m), Math.round(y0 + (y - F.oben) * m)]) };
    }

    const kl = (x, a, b) => (x < a ? a : x > b ? b : x);
    function streu(...teile) { // eine Zahl von 0 bis 1 aus Saat und Platz – ohne Reihenfolge
      let h = 0x9e3779b9;
      for (const t of teile) { h = Math.imul(h ^ (t | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
      return (h >>> 0) / 4294967296;
    }
    // Eine Linie als ganze Zahl: vier Koordinaten auf 2 Weltpunkte genau.
    const X0 = 448, OBEN = 340, UNTEN = 168;
    function einpacken(S, l) {
      const q = (v, von, n) => kl(Math.round((v - von) / 2), 0, n);
      return ((q(l.x1, X0, 511) * 256 + q(l.y1, S.wy - OBEN, 255)) * 512 + q(l.x2, X0, 511)) * 256 + q(l.y2, S.wy - OBEN, 255);
    }
    function auspacken(S, p) {
      const y2 = p % 256; p = Math.floor(p / 256); const x2 = p % 512; p = Math.floor(p / 512); const y1 = p % 256, x1 = Math.floor(p / 256);
      return { x1: X0 + x1 * 2, y1: S.wy - OBEN + y1 * 2, x2: X0 + x2 * 2, y2: S.wy - OBEN + y2 * 2 };
    }
    // Wo der Finger im Feld gilt: vor dem Wächter, nicht auf dem Koloss.
    const imFeld = (S, x, y) => [kl(x, X0, X0 + 1022), kl(y, S.wy - OBEN + 8, S.wy + UNTEN)];

    // Wie schwer der wievielte Wurf ist. Auch ein Fehlschuss bringt den
    // nächsten Wurf und macht ihn schneller: Zögern hilft nicht.
    const flug = (w) => Math.max(20, Math.round(30 + 130 * Math.exp(-w / 31) - 0.35 * Math.max(0, w - 85)));
    const laden = (w) => Math.round(30 + 32 * Math.exp(-w / 24));
    const breit = (w) => 40 + 175 * (1 - Math.exp(-w / 13));
    // Wer nur abwehrt, macht ihn wütend: Ab der vierten Kugel ohne Treffer lädt und
    // fliegt es Stufe um Stufe rascher, weiter gestreut, dann mehrere versetzt.
    // Ein Treffer beruhigt ihn fast ganz.
    const zorn = (S) => Math.min(9, Math.max(0, S.wut - 3));
    const zielWinkel = (w) => 5.4 + 5.2 * Math.exp(-w / 22);

    function neuerLauf(saat, wy = 940) {
      const S = { saat: saat >>> 0, wy: Math.round(wy), wx: MITTE, orte: [0, 1, 2].map((k) => stellung(k, Math.round(wy)).kerne), tick: 0, zeit: 0, halt: 0, aus: false, grund: "", punkte: 0,
        nr: 0, koloss: 0, phase: "auf", seit: 0, kerne: [], heil: 0, wurf: 0, schwer: 0, serie: 0, quelle: -1, naechste: 0, lader: [], kugeln: [], kugelNr: 0,
        linien: [], linieNr: 0, halte: null, schild: null, tentakel: [], strahl: null, ereignis: [],
        wut: 0, treffer: 0, doppel: 0, kolosse: 0, daneben: 0, prall: 0, ballwechsel: 0 };
      kolossHin(S); return S;
    }
    const fallDauer = (S) => K.FALL + (S.nr === 3 ? 90 : 0); // beim zweiten Titanen gibt es danach noch etwas zu sehen
    const melde = (S, was, o) => { S.ereignis.push({ was, ...o }); };
    const kolossVon = (S) => KOLOSSE[S.koloss];
    const kernOrt = (S, i) => S.orte[S.koloss][i];
    // Was dieser Auftritt kann. Neues kommt einzeln: Titan – zwei Kugeln und der
    // Arm, Leviathan – die Tentakel, Königin – das Prisma; ab der zweiten Runde
    // schliessen sich die Kerne und öffnen sich nur noch beim Ausholen.
    function art(S) {
      // Beim zweiten Leviathan schlägt zuerst nur ein Arm zurück, und gemächlicher: Dort kommen Rückschlag und nächster Wurf zum ersten Mal zusammen.
      const r = Math.floor(S.nr / 3);
      return { runde: r, zu: r >= 1, paar: S.koloss === 1 ? false : r >= 1 || S.koloss === 0, tentakel: S.koloss === 1 ? (r > 1 || (r && S.heil <= 2) ? 2 : 1) : 0, schlaege: S.koloss === 1 ? Math.max(1, Math.min(3, r)) : 0, hieb: r === 1 ? 1.3 : 0.92, prisma: S.koloss === 2, schild: S.koloss === 0, dreier: r >= 2 };
    }
    function kolossHin(S) {
      S.koloss = S.nr % 3; S.phase = "auf"; S.seit = 0; S.kerne = kolossVon(S).kerne.map(() => ({ heil: true, offen: 0, seit: -999 })); S.heil = 4;
      S.lader = []; S.kugeln = []; S.schild = null; S.tentakel = []; S.strahl = null; S.serie = 0; S.wut = 0; S.quelle = -1; S.paarDa = false; S.tentDa = 0; S.schildDa = false;
      melde(S, "auf", { nr: S.nr });
    }

    // --- Werfen --------------------------------------------------------------
    const heile = (S) => [0, 1, 2, 3].filter((i) => S.kerne[i].heil);
    function ausholen(S) {
      const A = art(S), l = heile(S), w = S.schwer, Z = zorn(S); let frei = l.filter((i) => i !== S.quelle && !S.lader.some((q) => q.kern === i)); if (!frei.length) frei = l;
      const erst = S.serie === 0 && S.koloss === 0 ? 2 : -1; // der erste Wurf kommt mitten aus der Brust
      const k = erst >= 0 && S.kerne[erst].heil ? erst : frei[Math.floor(streu(S.saat, S.nr, S.serie, 1) * frei.length)];
      let zahl = 1; if (A.paar && l.length >= 2 && (S.nr === 0 ? l.length === 2 && w > 4 && !S.paarDa : streu(S.saat, S.nr, S.serie, 2) < 0.12 + 0.1 * A.runde + 0.004 * w)) zahl = 2;
      if (zahl === 2 && S.nr === 0) S.paarDa = true; if (Z >= 2) zahl = Math.max(zahl, Z >= 4 ? 3 : 2);
      if (zahl === 2 && A.dreier && l.length >= 3 && streu(S.saat, S.nr, S.serie, 3) < 0.35) zahl = 3;
      const l2 = [k, ...frei.filter((i) => i !== k), ...l.filter((i) => i !== k && !frei.includes(i))].slice(0, zahl); while (l2.length < zahl) l2.push(l2[l2.length % l.length]); const abstand = Math.round((20 + 24 * Math.exp(-w / 40)) * 0.88 ** Z);
      l2.forEach((i, n) => {
        const T = Math.max(22, Math.round(flug(w) * (zahl > 1 ? 1.14 : 1) * 0.8 ** Z)), b = Math.max(breit(w), Math.min(290, breit(w) + 34 * Z)), seite = streu(S.saat, S.nr, S.serie, 5 + n) * 2 - 1;
        // Zwei zugleich kommen nie auf denselben Fleck: der eine links, der andere rechts.
        const x = zahl > 1 ? S.wx + (n % 2 ? -1 : 1) * (streu(S.saat, S.nr, S.serie, 4) < 0.5 ? 1 : -1) * (40 + (b - 40) * Math.abs(seite)) : S.wx + seite * b * (w < 2 ? 0.4 : 1);
        S.lader.push({ kern: i, ab: 0, dauer: Math.max(16, Math.round(laden(w) * 0.8 ** Z)) + n * abstand, T, ziel: Math.round(x), nr: S.serie, teil: n, zahl, prisma: A.prisma ? prismaOrt(S, i, x, n) : null });
      });
      // Beim ersten Titanen bleibt es freundlich, beim Leviathan und der Königin zieht es doppelt so rasch an.
      S.quelle = l2[l2.length - 1]; S.serie += 1; S.wurf += 1; S.schwer += S.nr === 0 ? 1 : S.nr < 3 ? 2 : 1; melde(S, "ausholen", { kerne: l2, zahl });
    }
    // Das Prisma schwebt neben der Bahn: Die Kugel fliegt hinein und kommt schräg heraus.
    function prismaOrt(S, i, x, n) {
      const [kx, ky] = kernOrt(S, i), w = streu(S.saat, S.nr, S.serie, 8 + n), seite = kx < S.wx - 60 ? 1 : kx > S.wx + 60 ? -1 : w < 0.5 ? -1 : 1, weit = 170 + 150 * Math.min(1, S.serie / 8 + 0.35 * Math.floor(S.nr / 3));
      return { x: Math.round(S.wx + seite * weit * (0.8 + 0.4 * streu(S.saat, S.nr, S.serie, 11 + n))), y: Math.round(Math.max(ky, 420) * 0.42 + S.wy * 0.58 - 60) };
    }
    // Gereizt wirft er nicht mehr auf eine Linie, die schon dasteht, sondern daneben.
    function daneben(S, x) {
      const trifft = (v) => S.linien.some((l) => v > Math.min(l.x1, l.x2) - 30 && v < Math.max(l.x1, l.x2) + 30); if (S.wut < 2 || !trifft(x)) return x;
      const l = S.linien.flatMap((q) => [Math.min(q.x1, q.x2) - 70, Math.max(q.x1, q.x2) + 70]).filter((v) => Math.abs(v - S.wx) <= 290 && !trifft(v)).sort((a, b) => Math.abs(a - x) - Math.abs(b - x)); return l.length ? Math.round(l[0]) : x;
    }
    function werfen(S, L) {
      const [x, y] = kernOrt(S, L.kern); L.ziel = daneben(S, L.ziel);
      const kugel = { id: S.kugelNr++, von: L.kern, art: "hin", t: 0, T: L.T, x0: x, y0: y, xz: L.ziel, yz: S.wy, knick: L.prisma, x, y, px: x, py: y, r: 14, g: 0, schlag: 0 };
      S.kugeln.push(kugel); S.kerne[L.kern].seit = S.zeit; melde(S, "wurf", { kugel, kern: L.kern });
    }
    const g = (u) => u * (0.58 + 0.42 * u);        // sie kommt auf dich zu: erst langsam, dann rasch
    const radius = (q) => 15 + 34 * q * q;
    function bahn(k, u) { // Ort auf dem Weg zu dir, u von 0 bis 1
      const q = g(u); if (!k.knick) return [k.x0 + (k.xz - k.x0) * q, k.y0 + (k.yz - k.y0) * q, q];
      const m = 0.46; if (q < m) { const v = q / m; return [k.x0 + (k.knick.x - k.x0) * v, k.y0 + (k.knick.y - k.y0) * v, q]; }
      const v = (q - m) / (1 - m); return [k.knick.x + (k.xz - k.knick.x) * v, k.knick.y + (k.yz - k.knick.y) * v, q];
    }

    // --- Spiegeln ------------------------------------------------------------
    function spiegeln(dx, dy, l) { const lx = l.x2 - l.x1, ly = l.y2 - l.y1, n = Math.hypot(lx, ly) || 1, nx = -ly / n, ny = lx / n, p = dx * nx + dy * ny; return [dx - 2 * p * nx, dy - 2 * p * ny]; }
    const zwischen = (ax, ay, bx, by) => Math.acos(kl((ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1)), -1, 1)) / GRAD;
    const offen = (S, i) => S.kerne[i].heil && i < 4 && (!art(S).zu || S.lader.some((q) => q.kern === i) || S.zeit - S.kerne[i].seit < 26 || S.kugeln.some((k) => k.art === "rueck" && k.kern === i));
    // Wohin eine Kugel an (x, y) mit Richtung (dx, dy) von dieser Linie prallt.
    function ziel(S, x, y, dx, dy, l, tol) {
      const [rx, ry] = spiegeln(dx, dy, l); let best = null;
      for (const i of heile(S)) { const [kx, ky] = kernOrt(S, i), w = zwischen(rx, ry, kx - x, ky - y); if (w < tol && (!best || w < best.w)) best = { kern: i, w }; }
      return { rx, ry, best };
    }
    function abstand(l, x, y) { const lx = l.x2 - l.x1, ly = l.y2 - l.y1, q = lx * lx + ly * ly || 1, t = kl(((x - l.x1) * lx + (y - l.y1) * ly) / q, 0, 1); return Math.hypot(x - l.x1 - lx * t, y - l.y1 - ly * t); }
    const fasst = (k, l) => k.art === "hin" && k.g > 0.24 && abstand(l, k.x, k.y) < k.r * 0.5 + 7;
    function prallen(S, k, l) {
      const dx = k.x - k.px, dy = k.y - k.py, tol = zielWinkel(S.schwer), Z = ziel(S, k.x, k.y, dx, dy, l, tol), n = Math.hypot(Z.rx, Z.ry) || 1;
      k.art = "rueck"; k.t = 0; k.x0 = k.x; k.y0 = k.y; k.r0 = k.r; k.ab = [Z.rx / n, Z.ry / n]; k.kern = -1; k.genau = false; k.zweit = -1; S.prall += 1; k.doppel = 0;
      if (Z.best) {
        k.kern = Z.best.kern; k.genau = Z.best.w < tol * 0.42; [k.xz, k.yz] = kernOrt(S, k.kern); k.T = K.RUECK;
        // Genau getroffen fliegt sie hindurch – liegt dahinter noch ein Kern, nimmt sie ihn mit.
        if (k.genau) { const e = Math.hypot(k.xz - k.x, k.yz - k.y); let w0 = tol * 0.62; for (const i of heile(S)) { if (i === k.kern || !offen(S, i)) continue; const [kx, ky] = kernOrt(S, i), w = zwischen(Z.rx, Z.ry, kx - k.x, ky - k.y); if (w < w0 && Math.hypot(kx - k.x, ky - k.y) > e + 40) { w0 = w; k.zweit = i; } } }
        k.zu = !offen(S, k.kern);
      } else {
        // Daneben: weiter bis in die Landschaft
        const hoch = k.ab[1] < -0.12, weg = hoch ? 900 + 260 * streu(S.saat, k.id, 71) : 620; k.xz = k.x + k.ab[0] * weg; k.yz = k.y + k.ab[1] * weg; k.T = 44; k.hoch = hoch; S.daneben += 1; S.wut += 1;
      }
      melde(S, "prall", { kugel: k, linie: l, winkel: Z.best ? Z.best.w / tol : 9 });
    }
    function linieBrechen(S, l, kugel) { S.linien = S.linien.filter((q) => q !== l); if (S.halte === l) S.halte = null; melde(S, "bruch", { linie: l, kugel }); }

    function ankommen(S, k) {
      if (k.kern < 0) { melde(S, "einschlag", { kugel: k, x: k.xz, y: k.yz, hoch: k.hoch }); return false; }
      const T1 = S.tentakel.find((t) => t.kern === k.kern && t.leben > 0 && t.da >= 30), C = S.kerne[k.kern];
      if (!C.heil) { melde(S, "einschlag", { kugel: k, x: k.xz, y: k.yz, hoch: true, leer: true }); return false; }
      if (T1) { // Der Tentakel schlägt sie zurück – jeder Schlag kommt schneller
        T1.leben -= 1; T1.seit = S.zeit; const b = breit(S.schwer); k.art = "hin"; k.t = 0; k.schlag += 1; k.T = Math.max(30, Math.round(flug(S.schwer) * art(S).hieb * 0.95 ** Math.min(5, k.schlag))); k.x0 = k.x; k.y0 = k.y; k.px = k.x; k.py = k.y; k.knick = null;
        k.xz = Math.round(S.wx + (streu(S.saat, S.nr, S.serie, 31, k.schlag) * 2 - 1) * b); k.yz = S.wy; k.g = 0; S.ballwechsel += 1; melde(S, "schlag", { kugel: k, tentakel: T1, ab: T1.leben <= 0 }); return true;
      }
      if (S.schild && S.schild.kern === k.kern && S.schild.t >= 34 && S.schild.t < S.schild.bis) { S.schild.seit = S.zeit; S.wut += 0.5; melde(S, "abprall", { kugel: k, kern: k.kern, was2: "arm" }); return false; }
      if (k.zu) { S.wut += 0.5; melde(S, "abprall", { kugel: k, kern: k.kern, was2: "zu" }); return false; }
      C.heil = false; C.seit = S.zeit; S.wut *= 0.25; S.heil -= 1; S.treffer += 1; S.lader = S.lader.filter((q) => q.kern !== k.kern); S.halt = K.HALT + 2 * k.doppel;
      k.doppel += 1; const p = k.doppel > 1 ? K.DOPPEL * 2 - K.PUNKT : K.PUNKT; if (k.doppel > 1) S.doppel += 1; S.punkte += p;
      if (S.schild?.kern === k.kern) S.schild.bis = Math.min(S.schild.bis, S.schild.t + 6);
      melde(S, "treffer", { kugel: k, kern: k.kern, punkte: p, doppel: k.doppel, rest: S.heil });
      if (k.zweit >= 0 && S.kerne[k.zweit].heil) { k.kern = k.zweit; k.zweit = -1; k.x0 = k.x; k.y0 = k.y; k.t = 0; k.T = 14; [k.xz, k.yz] = kernOrt(S, k.kern); k.zu = false; k.r0 = k.r; return true; }
      return false;
    }

    // --- Der Strahl ----------------------------------------------------------
    // Das Auge feuert durchgehend. Die Linie wirft den Strahl zurück; wer sie
    // so neigt, dass er ins Auge fällt, brennt es aus.
    function strahlLinie(S, B) { // welche Linie steht unter dem Strahl – und wo
      const [kx, ky] = kernOrt(S, 4), l = S.halte ? [S.halte, ...S.linien] : S.linien; let best = null;
      for (const q of l) { const rx = B.x - kx, ry = S.wy - ky, sx = q.x2 - q.x1, sy = q.y2 - q.y1, d = rx * sy - ry * sx; if (Math.abs(d) < 1e-6) continue; const t = ((q.x1 - kx) * sy - (q.y1 - ky) * sx) / d, u = ((q.x1 - kx) * ry - (q.y1 - ky) * rx) / d; if (t > 0.2 && t < 1.02 && u > -0.04 && u < 1.04 && (!best || t < best.t)) best = { t, linie: q, x: kx + rx * t, y: ky + ry * t, dx: rx, dy: ry }; }
      return best;
    }
    function strahlSchritt(S) {
      const B = S.strahl; B.t += 1; const r = Math.floor(S.nr / 3), voll = K.SAMMELN + K.ZIELEN;
      if (B.t === K.SAMMELN) melde(S, "zielt", {}); if (B.t === voll) melde(S, "feuert", {});
      const an = B.t >= voll; B.an = an; const f = B.mal * 0.16 + S.nr * 0.05, w = (B.t - K.SAMMELN) / HZ, weit = 150 * Math.min(1, w / 1.6);
      // Er schwenkt: zwei Wellen übereinander, aus der Saat
      const p1 = streu(S.saat, S.nr, 51) < 0.5 ? 0 : Math.PI; B.x = B.t < K.SAMMELN ? S.wx : S.wx + weit * (0.72 * Math.sin(w * (0.9 + f) + p1) + 0.28 * Math.sin(w * (1.7 + f * 1.6)));
      B.block = null; if (!an) return; const T = strahlLinie(S, B); B.block = T;
      if (!T) { B.brand = Math.min(1, B.brand + 1 / K.BRAND); B.glut = Math.max(0, B.glut - 1 / 300); if (B.brand >= 1) { ende(S, "strahl"); return; } } else {
        B.brand = Math.max(0, B.brand - 1 / 140); const [rx, ry] = spiegeln(T.dx, T.dy, T.linie), [kx, ky] = kernOrt(S, 4), n = Math.hypot(rx, ry) || 1; T.rx = rx / n; T.ry = ry / n; T.w = zwischen(rx, ry, kx - T.x, ky - T.y);
        const tol = 7.6 - Math.min(2.6, S.nr * 0.3) + 3 * Math.min(4, B.mal); // wer lange braucht, dem kommt er entgegen
        T.voll = T.w < tol; if (T.voll) B.glut += 1 / K.GLUT; else B.glut = Math.max(0, B.glut - 1 / 260);
        if (B.glut >= 1) { S.kerne[4].heil = false; S.kerne[4].seit = S.zeit; S.treffer += 1; const bonus = K.KOLOSS * (1 + Math.floor(S.nr / 3)); S.punkte += K.PUNKT + bonus; S.kolosse += 1; S.halt = 9; melde(S, "ausgebrannt", { kern: 4, punkte: K.PUNKT + bonus }); S.phase = "fall"; S.seit = 0; S.strahl = null; S.lader = []; S.kugeln = []; S.linien = []; S.halte = null; S.schild = null; S.tentakel = []; melde(S, "fall", { nr: S.nr }); return; }
      }
      if (B.t >= voll + K.BRENNEN) { B.t = K.SAMMELN - K.LUFT; B.mal += 1; B.an = false; B.block = null; melde(S, "strahlAus", {}); }
      if (r > 9) return;
    }
    function ende(S, grund, kugel = null) { S.aus = true; S.grund = grund; melde(S, "ende", { grund, kugel }); }

    // --- Ein Schritt ---------------------------------------------------------
    function schritt(S) {
      if (S.aus) return; S.tick += 1; if (S.halt > 0) { S.halt -= 1; return; } S.zeit += 1; S.seit += 1;
      for (let i = S.linien.length - 1; i >= 0; i -= 1) { const l = S.linien[i]; if (S.zeit - l.ab > K.LEBEN) { S.linien.splice(i, 1); melde(S, "verlischt", { linie: l }); } }
      if (S.phase === "auf") { if (S.seit >= (S.nr ? K.AUF : K.AUF1)) { S.phase = "kampf"; S.seit = 0; S.naechste = S.zeit; melde(S, "kampf", {}); } return; }
      if (S.phase === "fall") { if (S.seit >= fallDauer(S)) { S.nr += 1; kolossHin(S); } return; }
      if (S.phase === "strahl") { strahlSchritt(S); return; }
      const A = art(S);
      // Der Arm des Titanen: schiebt sich vor einen Kern, bleibt, senkt sich wieder
      if (A.schild) {
        if (S.schild) { S.schild.t += 1; if (S.schild.t > S.schild.bis + 30) { S.schild = null; S.schildAb = S.zeit; } } else if ((S.nr ? S.serie > 1 : S.heil <= 3 && S.serie > 2) && S.heil >= 2 && S.zeit - (S.schildAb || 0) > (S.schildDa ? 230 : 0)) {
          const l = kolossVon(S).arme.filter((i) => S.kerne[i].heil); if (l.length) { S.schildNr = (S.schildNr || 0) + 1; S.schild = { kern: l[Math.floor(streu(S.saat, S.nr, S.schildNr, 41) * l.length)], arm: streu(S.saat, S.nr, S.schildNr, 42) < 0.5 ? 0 : 1, t: 0, bis: 34 + 190, seit: -99 }; S.schildDa = true; melde(S, "arm", { schild: S.schild }); }
        }
      }
      // Tentakel: einer (später zwei) wacht vor einem Kern
      if (A.tentakel) {
        for (const t of S.tentakel) t.da += 1; S.tentakel = S.tentakel.filter((t) => S.kerne[t.kern].heil && (t.leben > 0 || S.zeit - t.seit < 50));
        if (S.serie >= (S.nr > 1 ? 1 : 2) && S.tentakel.length < Math.min(A.tentakel, S.heil) && S.tentDa < 3 + Math.min(3, A.runde) && S.zeit - (S.tentAb || 0) > 70) { const l = heile(S).filter((i) => !S.tentakel.some((t) => t.kern === i) && !S.kugeln.some((k) => k.kern === i && k.art === "rueck")); if (l.length) { S.tentNr = (S.tentNr || 0) + 1; S.tentDa += 1; const t = { kern: l[Math.floor(streu(S.saat, S.nr, S.tentNr, 43) * l.length)], leben: Math.max(1, A.schlaege - Math.floor(streu(S.saat, S.nr, S.tentNr, 44) * 2)), da: 0, seit: -99, nr: S.tentNr }; S.tentakel.push(t); S.tentAb = S.zeit; melde(S, "tentakel", { tentakel: t }); } }
      }
      // Beim Leviathan gehört ein Ballwechsel sich allein: Die nächste Kugel hält er so lange bereit.
      const wartet = S.koloss === 1 && S.kugeln.length > 0;
      for (const L of [...S.lader]) { if (wartet && L.ab >= L.dauer - 1) continue; L.ab += 1; if (L.ab >= L.dauer) { S.lader = S.lader.filter((q) => q !== L); werfen(S, L); } }
      for (const k of [...S.kugeln]) {
        k.t += 1; k.px = k.x; k.py = k.y; let fort = false;
        if (k.art === "hin") {
          [k.x, k.y, k.g] = bahn(k, k.t / k.T); k.r = radius(k.g);
          if (k.knick && k.g >= 0.46 && !k.brach) { k.brach = true; melde(S, "brechung", { kugel: k }); }
          const l = S.linien.find((q) => fasst(k, q)); if (l) { prallen(S, k, l); linieBrechen(S, l, k); } else if (k.t >= k.T) { ende(S, "kugel", k); return; }
        } else {
          const u = k.t / k.T, q = 1 - (1 - u) * (1 - u) * 0.35 - 0.65 * (1 - u); k.x = k.x0 + (k.xz - k.x0) * q; k.y = k.y0 + (k.yz - k.y0) * q; k.r = k.r0 + (16 - k.r0) * u;
          if (k.t >= k.T) fort = !ankommen(S, k); if (S.halt) { if (fort) S.kugeln = S.kugeln.filter((q2) => q2 !== k); break; }
        }
        if (fort) S.kugeln = S.kugeln.filter((q) => q !== k);
      }
      if (S.heil === 0 && !S.kugeln.length) { S.phase = "strahl"; S.seit = 0; S.lader = []; S.schild = null; S.tentakel = []; S.strahl = { t: 0, x: S.wx, glut: 0, brand: 0, mal: 0, an: false, block: null }; melde(S, "sammelt", {}); return; }
      // Der nächste Wurf: zuerst, wenn der Himmel leer ist, später überlappend
      if (S.heil > 0 && !S.lader.length && S.zeit >= S.naechste) {
        const hin = S.kugeln.filter((k) => k.art === "hin"), rest = hin.reduce((m, k) => Math.max(m, k.T - k.t), 0), w = S.schwer, Z = zorn(S), vor = (A.zu ? laden(w) + 16 : Math.max(-14, Math.min(40, (w - 9) * 2.4))) + 12 * Z;
        if (hin.length ? rest <= vor && hin.length < 3 : S.zeit >= S.naechste) { if (S.ruhe !== S.serie && !hin.length && !A.zu && !Z && w < 24) { S.ruhe = S.serie; S.naechste = S.zeit + (S.serie ? Math.round(26 - w) : 12); } else ausholen(S); }
      }
    }

    // --- Was der Spieler tut -------------------------------------------------
    function tu(S, a, p = 0) {
      if (S.aus) return false;
      if (a === TU.START) return true;
      if (a === TU.SCHLUSS) { S.aus = true; S.grund = "zeit"; return true; }
      if (a === TU.LOS) { S.halte = null; return true; }
      const l = auspacken(S, p), n = Math.hypot(l.x2 - l.x1, l.y2 - l.y1); if (n < K.KURZ - 6 || n > K.LANG + 8) return false;
      l.id = S.linieNr++; l.ab = S.zeit;
      if (a === TU.HALTEN) { if (S.phase !== "strahl") return false; if (S.halte) l.id = S.halte.id; S.halte = l; return true; }
      if (a !== TU.LINIE) return false;
      S.halte = null; S.linien.push(l); if (S.linien.length > K.LINIEN) S.linien.shift(); melde(S, "linie", { linie: l }); return true;
    }
    // Träfe diese Linie im nächsten Schritt eine Kugel? Dann wird sie jetzt gültig.
    function gleich(S, l) { for (const k of S.kugeln) { if (k.art !== "hin") continue; const [x, y, q] = bahn(k, (k.t + 1) / k.T); if (q > 0.24 && abstand(l, x, y) < radius(q) * 0.5 + 9) return true; } return false; }
    // Wohin die nächste Kugel von dieser Linie prallte – für den Lichtfaden der ersten Würfe
    function vorschau(S, l) {
      let best = null; for (const k of S.kugeln) { if (k.art !== "hin") continue; let vx = k.x, vy = k.y; for (let t = k.t + 1; t <= k.T; t += 1) { const [x, y, q] = bahn(k, t / k.T); if (q > 0.24 && abstand(l, x, y) < radius(q) * 0.5 + 7) { if (!best || t - k.t < best.in) { const Z = ziel(S, x, y, x - vx, y - vy, l, zielWinkel(S.schwer)); best = { in: t - k.t, x, y, rx: Z.rx, ry: Z.ry, kern: Z.best ? Z.best.kern : -1 }; } break; } vx = x; vy = y; } } return best;
    }

    // --- Der Pilot: spielt wie ein Mensch, je nach Güte ------------------------
    // winkel: Streuung der Neigung in Grad, ort: Streuung des Ortes, sieht:
    // Schritte bis er reagiert, zieht: Schritte für einen Strich, patzer: Anteil
    // verpasster Kugeln, lahm: wie träge er dem Strahl folgt.
    const GUETE = {
      neuling: { winkel: 6.4, ort: 34, sieht: 46, zieht: 40, patzer: 0.07, lahm: 0.045, zittern: 4.2 },
      geuebt: { winkel: 3.5, ort: 22, sieht: 28, zieht: 28, patzer: 0.028, lahm: 0.09, zittern: 2.4 },
      koenner: { winkel: 2.1, ort: 14, sieht: 19, zieht: 20, patzer: 0.009, lahm: 0.15, zittern: 1.4 },
      fehlerlos: { winkel: 0.6, ort: 4, sieht: 9, zieht: 13, patzer: 0, lahm: 0.4, zittern: 0.4 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), ...o, saat: o.saat || 1, n: 0, plan: null, wache: new Map(), fertig: new Set(), neig: 0, frei: 0 }; }
    const glocke = (P) => { P.n += 1; let s = 0; for (let i = 0; i < 6; i += 1) s += streu(P.saat, P.n, i, 91); return (s - 3) * 1.414; };
    function pilot(S, P) {
      const aus = []; if (S.aus || P.guete === "nichts") return aus;
      if (P.guete === "blind3") { if (S.tick % 18 === 0) { const m = S.wx + ((S.tick / 18) % 3 - 1) * 190; aus.push({ art: TU.LINIE, p: einpacken(S, { x1: m - 115, y1: S.wy - 62, x2: m + 115, y2: S.wy - 62 }) }); } return aus; }
      if (P.guete === "blind") { if (S.tick % 54 === 0) aus.push({ art: TU.LINIE, p: einpacken(S, { x1: S.wx - 129, y1: S.wy - 62, x2: S.wx + 129, y2: S.wy - 62 }) }); return aus; }
      if (S.phase === "strahl") {
        const B = S.strahl; if (B.t < K.SAMMELN - 10 || S.tick % 6) return aus; const [kx, ky] = kernOrt(S, 4), w0 = Math.atan2(S.wy - ky, B.x - kx) / GRAD - 90;
        if (B.t % 36 < 6) P.zuck = glocke(P) * P.zittern; P.neig += (w0 + (P.zuck || 0) - P.neig) * Math.min(1, P.lahm * 6); const a = P.neig * GRAD, mx = S.wx + (B.x - S.wx) * 0.8, my = S.wy - 90, h = 124; 
        aus.push({ art: TU.HALTEN, p: einpacken(S, { x1: mx - Math.cos(a) * h, y1: my - Math.sin(a) * h, x2: mx + Math.cos(a) * h, y2: my + Math.sin(a) * h }) }); return aus;
      }
      P.neig = 0;
      if (P.plan) { // er zieht gerade einen Strich
        if (S.tick >= P.plan.bis) { aus.push({ art: TU.LINIE, p: einpacken(S, P.plan.linie) }); P.wache.set(P.plan.k, S.tick); P.frei = S.tick + Math.round(P.zieht * 0.35); P.plan = null; } return aus;
      }
      if (S.tick < P.frei) return aus;
      // Die nächste Kugel, vor der noch keine Linie steht (oder nicht mehr: eine andere hat sie genommen)
      const gedeckt = (q) => { for (let t = q.t + 1; t <= q.T; t += 1) { const [x, y, d] = bahn(q, t / q.T); if (d > 0.24 && S.linien.some((l) => abstand(l, x, y) < radius(d) * 0.5 + 7)) return true; } return false; };
      const key = (q) => q.id * 8 + q.schlag, k = S.kugeln.filter((q) => q.art === "hin" && !P.fertig.has(key(q)) && q.t >= P.sieht && q.t + P.zieht >= q.T * 0.86 - 58 && S.tick - (P.wache.get(key(q)) ?? -99) > P.sieht * 0.6 && !gedeckt(q)).sort((a, b) => (a.T - a.t) - (b.T - b.t))[0]; if (!k) return aus;
      P.n += 1; if (!P.wache.has(key(k)) && streu(P.saat, P.n, 77) < P.patzer) { P.fertig.add(key(k)); return aus; }
      const da = k.t + P.zieht, t = Math.max(da + 3, Math.round(k.T * 0.86)), [x, y] = bahn(k, Math.min(0.985, t / k.T)), [vx, vy] = bahn(k, Math.min(0.985, t / k.T) - 0.01), d = Math.hypot(x - vx, y - vy) || 1, dx = (x - vx) / d, dy = (y - vy) / d;
      // Ziel: ein offener Kern, der nicht verdeckt ist; am liebsten der, der am wenigsten Neigung braucht
      let best = -1, wert = 1e9; for (const i of heile(S)) { const [kx, ky] = kernOrt(S, i), zu = (S.schild && S.schild.kern === i) || !offen(S, i) || S.tentakel.some((q) => q.kern === i), v = zwischen(-dx, -dy, kx - x, ky - y) + (zu ? 200 : 0); if (v < wert) { wert = v; best = i; } }
      let nx = -dx, ny = -dy; if (best >= 0) { const [kx, ky] = kernOrt(S, best), e = Math.hypot(kx - x, ky - y); nx = (kx - x) / e - dx; ny = (ky - y) / e - dy; }
      const a = Math.atan2(nx, -ny) + glocke(P) * P.winkel * GRAD, ox = glocke(P) * P.ort, oy = glocke(P) * P.ort * 0.4, h = 105;
      P.plan = { k: key(k), bis: S.tick + P.zieht, linie: { x1: x + ox - Math.cos(a) * h, y1: y + oy - Math.sin(a) * h, x2: x + ox + Math.cos(a) * h, y2: y + oy + Math.sin(a) * h } }; return aus;
    }

    return { HZ, K, TU, KOLOSSE, fallDauer, stellung, GUETE, MITTE, GRAD, neuerLauf, schritt, tu, art, bahn, radius, g, flug, laden, zorn, zielWinkel, kernOrt, kolossVon, heile, offen, spiegeln, zwischen, abstand, einpacken, auspacken, imFeld, gleich, vorschau, strahlLinie, streu, pilot, pilotNeu };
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
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const zufaellig = Math.random; // nur fürs Bild, nie für den Kern

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start führt sich das Spiel selbst vor
    punkte: 0, grund: "", endet: 0, zeit: 0, rest: 0,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, letzterZug: -9, stumm: false,
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, gl = null, promptEl = null, ladeEl = null, nameEl = null, bereit = false, grafikWeg = false;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Der Ausschnitt: dieselbe Welt, hoch schmaler und länger als quer
  // ---------------------------------------------------------------------------
  // x0/y0 oben links in Weltpunkten, p Bildschirmpunkte (CSS) je Weltpunkt.
  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, x0: 0, y0: 0, w: 1920, h: 1080, p: 1, wy: 940, hoch: false };
  function ausschnitt(W, H) {
    const a = W / H, h = Math.max(1080, 940 / a), k = misch(0.87, 0.825, kl((h - 1080) / 300)), wy = Math.round(kl(h * k, 940, 1440) / 10) * 10;
    // Im Querformat ist der Rand oben wichtiger als unten: die Leiste deckt etwas zu.
    return { h, w: h * a, x0: 960 - h * a / 2, y0: wy - h * k, p: H / h, wy, hoch: a < 0.9 };
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  const wo = (x) => kl((x - 960) / 700, -0.8, 0.8); // Ort im Stereobild
  let klWelt = null, klWeltNr = -1, klStrahl = null, klTrommel = null, trommelLaut = 0;
  const WELTTON = ["goliath.wind", "goliath.meer", "goliath.stille"];
  function kulissenAus() { klWelt?.stop?.(); klStrahl?.stop?.(); klTrommel?.stop?.(); klWelt = klStrahl = klTrommel = null; klWeltNr = -1; trommelLaut = 0; }
  function kulissenTakt(S) {
    if (state.demo || state.phase === "bereit" || state.stumm) return;
    if (S.koloss !== klWeltNr && state.phase !== "ende") { klWelt?.stop?.(); klWeltNr = S.koloss; klWelt = klang()?.kulisse?.(WELTTON[S.koloss], { laut: 0.5 }) || null; }
    const an = S.phase === "strahl" && S.strahl.an && !S.aus;
    if (an && !klStrahl) klStrahl = klang()?.kulisse?.("goliath.strahl", { laut: 0.7 }) || null;
    if (!an && klStrahl) { klStrahl.stop?.(); klStrahl = null; }
    if (klStrahl) klStrahl.laut?.(0.55 + 0.35 * S.strahl.glut);
    // Die Trommeln: fern am Anfang, mit jedem zerstörten Kern näher, still beim Zusammenbruch
    if (!klTrommel) klTrommel = klang()?.kulisse?.("goliath.trommel", { laut: 0 }) || null;
    const soll = S.aus || state.phase === "ende" || S.phase === "fall" ? 0 : S.phase === "auf" ? 0.25 : S.phase === "strahl" ? 1.15 : 0.4 + 0.15 * (4 - S.heil) + 0.1 * Math.min(2, S.nr) + 0.45 * grimm;
    if (Math.abs(soll - trommelLaut) > 0.02) { trommelLaut = soll; klTrommel?.laut?.(soll); }
  }

  // ---------------------------------------------------------------------------
  // Die Gelenke: aus einem Punkt der Vorlage wird ein Ort in der Welt. Dieselbe
  // Rechnung steht im Schattierer (KNOCHEN) – sie müssen gleich bleiben.
  // ---------------------------------------------------------------------------
  const TIEFE = 118, FLUCHT = 1500, OBEN = kern.KOLOSSE.map((q) => q.oben), KERNTIEFE = [[0.55, 0.56, 0.85, 0.78, 0.94], [0.64, 0.64, 0.86, 0.75, 0.97], [0.66, 0.67, 0.79, 0.86, 0.82]];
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
  function ortSicht(k, px, py, tief, P = pose.P) { // ein Punkt der Vorlage, dort wo er gerade wirklich zu sehen ist
    const L = platz(k), [x, y] = knochen(k, px - 328.5, py - OBEN[k], tief, P); return [960 + P[0] + x * L.m, L.y0 + P[1] + y * L.m];
  }
  const kernSicht = (S, i, P = pose.P) => ortSicht(S.koloss, ...kern.KOLOSSE[S.koloss].kerne[i], KERNTIEFE[S.koloss][i], P);
  const AUGEN = [[306.3, 108.3, 352, 107.7], [265.5, 333, 391.7, 333], [282.3, 202.7, 374.7, 202.7]]; // in der Vorlage
  // Wie gereizt er gerade aussieht, 0 bis 1: weich nachgezogen, was der Kern als Wut zählt
  let grimm = 0, atemzug = 0;
  let platzWy = 0, plaetze = [];
  function platz(k) { const S = lauf(), wy = S ? S.wy : view.wy; if (wy !== platzWy) { platzWy = wy; plaetze = [0, 1, 2].map((i) => kern.stellung(i, wy)); } return plaetze[k]; }

  // --- Die Haltung: Federn, die auf das reagieren, was geschieht --------------
  const GELENKE = ["x", "y", "roll", "mass", "gier", "nick", "atem", "kgier", "kroll", "knick", "armL", "armR", "uaL", "uaR", "faL", "faR", "schwank", "puls", "nah"];
  const pose = { P: new Float32Array(20), ist: {}, v: {}, soll: {}, blick: 0, blickY: 0 };
  const FEDER = { x: [70, 9], y: [60, 9], roll: [46, 5.5], mass: [90, 14], gier: [40, 6.5], nick: [44, 6.5], kgier: [26, 8], kroll: [34, 7], knick: [34, 8], armL: [40, 8], armR: [40, 8], uaL: [46, 10], uaR: [46, 10], nah: [80, 13] };
  function poseNeu() { for (const g of GELENKE) { pose.ist[g] = g === "mass" ? 1 : 0; pose.v[g] = 0; pose.soll[g] = pose.ist[g]; } GELENKE.forEach((g, i) => { pose.P[i] = pose.ist[g]; }); }
  poseNeu();
  function stoss(g, v) { pose.v[g] += v * (ruhig() ? 0.35 : 1); }
  function poseTakt(dt, S) {
    const t = state.zeit, s = pose.soll, k = S.koloss, still = ruhig() ? 0.4 : 1; for (const g of GELENKE) s[g] = g === "mass" ? 1 : 0;
    s.atem = 0; const zornig = S.phase === "kampf" || S.aus ? kl((S.wut - 1.4) / 4.6) : 0; grimm += (zornig - grimm) * Math.min(1, dt * (zornig > grimm ? 2.2 : 3)); atemzug += dt * (1.25 + 2.6 * grimm); const at = Math.sin(atemzug); pose.ist.atem = at; pose.ist.schwank = still; pose.ist.puls = Math.sin(t * 1.7) * 0.8 + (Math.sin(t * 1.7 + 1.2) > 0.6 ? 0.4 : 0);
    // Er schaut dorthin, wo etwas geschieht: zur Kugel, sonst zum Finger, sonst zu dir
    const ball = S.kugeln.find((q) => q.art === "hin"); const bx = ball ? ball.x : zieht ? zieht.x : 960 + 120 * Math.sin(t * 0.37), by = ball ? ball.y : S.wy;
    pose.blick += (kl((bx - 960) / 420, -1, 1) - pose.blick) * Math.min(1, dt * 3.2); pose.blickY += (kl((by - 500) / 600, -0.4, 1) - pose.blickY) * Math.min(1, dt * 3); s.kgier = pose.blick * -0.32; s.knick = -0.05 - 0.13 * pose.blickY; s.kroll = pose.blick * 0.05 + 0.02 * Math.sin(t * 0.7);
    s.gier = -0.05 * pose.blick + 0.035 * Math.sin(t * 0.43); s.roll = 0.012 * Math.sin(t * 0.51); s.y = (k === 2 ? 15 : k === 1 ? 7 : 3) * Math.sin(t * (k === 2 ? 0.95 : 0.8)); s.x = (k === 1 ? 14 : 5) * Math.sin(t * 0.33);
    if (k === 0) { s.armL = 0.035 * Math.sin(t * 0.9) + 0.02; s.armR = -0.035 * Math.sin(t * 0.9 + 0.6) - 0.02; s.uaL = -0.05 * Math.sin(t * 0.8 + 0.4); s.uaR = 0.05 * Math.sin(t * 0.8 + 1.1); }
    else if (k === 1) { const f = Math.sin(t * 1.15); s.armL = 0.16 + 0.17 * f; s.armR = -0.16 - 0.17 * f; }
    else { s.armL = 0.07 * Math.sin(t * 1.05); s.armR = -0.07 * Math.sin(t * 1.05 + 0.5); s.uaL = 0.09 * Math.sin(t * 0.85 + 1); s.uaR = -0.09 * Math.sin(t * 0.85 + 1.6); }
    // Gereizt: nach vorn gebeugt, der Kopf tief, die Schultern hoch, ein Zittern
    if (grimm > 0.01) { s.nah += 150 * grimm; s.nick -= 0.1 * grimm; s.knick -= 0.12 * grimm; s.armL += 0.16 * grimm; s.armR -= 0.16 * grimm; s.y += 16 * grimm; if (!ruhig()) s.x += (zufaellig() - 0.5) * 22 * grimm * grimm; }
    // Ausholen: zurücklehnen auf der Seite, von der es kommt
    for (const L of S.lader) { const u = kl(L.ab / Math.max(1, L.dauer)), a = u * u * (1 - sanft(0.86, 1, u) * 0.4), ort = L.kern === 0 ? -1 : L.kern === 1 ? 1 : 0; s.nah -= 60 * a; s.gier += ort * -0.17 * a; s.nick += ort ? 0.02 * a : 0.085 * a; s.roll += ort * 0.03 * a; if (ort < 0) s.armL += (k === 0 ? 0.3 : 0.34) * a; if (ort > 0) s.armR -= (k === 0 ? 0.3 : 0.34) * a; if (!ort && k === 2) { s.armL += 0.35 * a; s.armR -= 0.35 * a; s.uaL += 0.3 * a; s.uaR -= 0.3 * a; } if (!ort && k === 0) { s.armL += 0.13 * a; s.armR -= 0.13 * a; } }
    // Der Arm als Schild: Unterarm vor den Kern
    if (S.schild && k === 0) { const Q = S.schild, a = sanft(0, 34, Q.t) * (1 - sanft(Q.bis, Q.bis + 30, Q.t)), w = Q.kern === 2 ? -2.02 : -1.42; if (Q.arm === 0) { s.uaL += w * a; s.armL += 0.12 * a; } else { s.uaR -= w * a; s.armR -= 0.12 * a; } }
    // Der Strahl: Er stemmt sich hinein
    if (S.phase === "strahl") { const B = S.strahl, u = sanft(0, K.SAMMELN, B.t), an = B.an ? 1 : 0; s.nah += -90 * u * (1 - an) + 70 * an; s.nick += 0.1 * u * (1 - an) - 0.05 * an; s.armL += (k === 1 ? 0.5 : 0.42) * u; s.armR -= (k === 1 ? 0.5 : 0.42) * u; s.kgier = -kl((B.x - 960) / 420, -1, 1) * 0.3; if (an) { s.x += (zufaellig() - 0.5) * (8 + 26 * B.glut) * still; s.roll += Math.sin(t * 21) * 0.012 * B.glut; } }
    if (S.phase === "auf") aufPose(S, s); else if (S.phase === "fall") fallPose(S, s);
    for (const g in FEDER) { const [f, d] = FEDER[g]; const n = Math.min(4, Math.ceil(dt / 0.012)); for (let i = 0; i < n; i += 1) { const h = dt / n; pose.v[g] += ((s[g] - pose.ist[g]) * f - pose.v[g] * d) * h; pose.ist[g] += pose.v[g] * h; } }
    pose.ist.faL = s.faL; pose.ist.faR = s.faR; GELENKE.forEach((g, i) => { pose.P[i] = pose.ist[g]; }); pose.P[19] = t; pose.P[0] += kamera.x * -0.5; pose.P[1] += kamera.y * -0.5;
  }
  // Der nächste steht schon auf, während der letzte noch im Staub versinkt: zuerst
  // als Schatten im Dunst (ahnen), dann selbst. t zählt ab da, wo er sich zu heben beginnt.
  const VORHER = 60;
  const nochUnten = (k, t) => (k === 2 ? 0 : (k === 1 ? 980 : 760) * platz(k).m / 1.5 * (1 - kl(t / (VORHER + 78))) ** 2.3);
  function aufPose(S, s) {
    if (!S.nr) return; const u = S.seit / K.AUF; if (S.koloss === 2) { s.y -= 60 * (1 - sanft(0, 1, u)); return; }
    pose.ist.y = nochUnten(S.koloss, VORHER + S.seit); pose.v.y = 0; s.y = pose.ist.y; s.nick += -0.16 * (1 - u); s.armL -= 0.2 * (1 - u); s.armR += 0.2 * (1 - u);
  }
  function fallPose(S, s) {
    const t = S.seit, k = S.koloss, r = ruhig() ? 0.3 : 1; if (k === 2) { s.x += (zufaellig() - 0.5) * 26 * sanft(0, 64, t) * r; s.armL += 0.5 * sanft(0, 50, t); s.armR -= 0.5 * sanft(0, 50, t); s.uaL += 0.5 * sanft(0, 50, t); s.uaR -= 0.5 * sanft(0, 50, t); return; }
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
  const FS_HIMMEL = `in vec2 vU; out vec4 aus; uniform sampler2D uT,uNo; uniform vec4 uA,uB; /* Ausschnitt x0 y0 w h · Bild x y w h */ uniform vec4 uC; /* Horizont v, Linie (Welt), Art, vorn */ uniform vec4 uD; /* Zeit, Blitz, Runde, Welle */ uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform vec4 uTa; /* Taille des Kolosses x, Breite, Gischt, Dunst */
${RAUSCH}
vec3 fluss(vec2 u,vec2 r,float t){ float a=fract(t),b=fract(t+.5); vec3 p=texture(uT,u+r*(a-.5)).rgb,q=texture(uT,u+r*(b-.5)).rgb; return mix(p,q,abs(a*2.-1.)); }
void main(){ vec2 w=uA.xy+vec2(vU.x,1.-vU.y)*uA.zw; vec2 u=(w-uB.xy)/uB.zw; float art=uC.z,t=uD.x; bool vorn=uC.w>.5; float unten=(u.y-uC.x)/(1.-uC.x); float deckt=1.;
  if(vorn){ float n=fb(vec2(w.x*.0011+t*.006,w.y*.0021-t*.002)),n2=fb(vec2(w.x*.0032-t*.011,w.y*.005+2.)); 
    if(art<.5){ float z=w.y-uC.y; deckt=max(smoothstep(-10.,84.,z+(n-.5)*340.+(n2-.5)*180.),smoothstep(30.,118.,z+(n2-.5)*190.)); if(deckt<.004) discard; u.y+=.012*n; }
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
out vec2 vU,vL; out vec3 vW; void main(){ vU=aU; vL=vec2(aU.x*657.-328.5,aU.y*880.-uF.z); float d=textureLod(uN,aU,0.).b; vec3 q=ganz(gelenke(vL,d)); vW=vec3(960.+uP[0].x+q.x*uF.x,uF.y+uP[0].y+q.y*uF.x,q.z*uF.x); vec2 w=vW.xy; if(uF.w>0.){ w.y=2.*uF.w-w.y; float tf=w.y-uF.w; w.x+=(sin(w.y*.075-uP[4].w*2.6)*7.+sin(w.y*.19+uP[4].w*3.4)*3.)*clamp(tf/90.,0.,1.)*(uArt==1?1.6:.35); } gl_Position=vec4((w.x-uK.x)*uK.z-1.,1.-(w.y-uK.y)*uK.w,0.,1.); }`;
  const FS_FIGUR = `in vec2 vU,vL; in vec3 vW; out vec4 aus; uniform sampler2D uH,uX,uN,uNo,uBr; uniform vec4 uF; uniform int uArt,uTeil; uniform vec4 uKe[5]; /* Ort, Bruchweite, Hitze */ uniform vec4 uKg[5]; /* Scheibe, Glut, –, – */ uniform vec4 uS; /* Schaden, Zeit, Dunst, Blitz */ uniform vec3 uDf,uGl,uTon; uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform float uLinie;
${RAUSCH}
float rund2(float a,float b){ float h=max(16.-abs(a-b),0.)/16.; return min(a,b)-h*h*4.; } // zwei Flächen mit gerundeter Kehle
void main(){ float deck=1.; if(uArt==0){ float x=328.5-abs(vL.x),y=vL.y+uF.z; bool arm=x<166.&&y<694.; float g=x<62.?336.:x<66.?mix(336.,358.,(x-62.)/4.):x<100.?mix(358.,388.,(x-66.)/34.):390.; float sch=length(vec2(x-108.,y-355.)); if(uTeil==0){ if(arm) deck=smoothstep(4.,-2.,rund2(y-g,sch-37.)); } else { if(!arm||(uTeil==1)!=(vL.x<0.)) discard; deck=smoothstep(3.,-3.,rund2(g-9.-y,sch-37.)); } if(deck<.004) discard; }
  vec4 h=texture(uH,vU); if(h.a<.004&&uF.w<=0.) discard; vec4 x=texture(uX,vU); float n=nz(vL*.006),n2=nz(vL*.021+.4),m=0.,rand=0.,glut=0.;
  for(int i=0;i<5;i++){ float d=length(vL-uKe[i].xy); if(uKe[i].z>0.){ float e=d+(n-.5)*70.+(n2-.5)*34.; float q=smoothstep(uKe[i].z,uKe[i].z-7.,e); m=max(m,q); rand=max(rand,uKe[i].w*smoothstep(26.,0.,abs(e-uKe[i].z))); } float r=d/uKg[i].x; glut+=(uKg[i].y-1.)*smoothstep(1.35,.55,r)*(1.-m); }
  m=max(m,smoothstep(1.-uS.x,1.03-uS.x,n*.62+n2*.38+.06)*step(.001,uS.x));
  vec4 c=mix(h,x,m); c.rgb*=c.a; c.rgb*=max(.12,1.+glut); c.rgb+=c.a*uGl*max(0.,glut)*.22;
  vec4 br=texture(uBr,vU); c.rgb*=1.-.72*br.g; vec3 N=texture(uN,vU).rgb; vec3 no=vec3(N.r*2.-1.,1.-N.g*2.,0.); no.z=sqrt(max(.05,1.-dot(no.xy,no.xy)));
  vec3 li=vec3(0.); for(int i=0;i<6;i++){ vec3 d=vec3(uL[i].xy-vW.xy,uL[i].z*.42-vW.z); float r=length(d)/uL[i].z; float a=uL[i].w/(1.+7.*r*r)*smoothstep(1.7,.5,r); float k=max(0.,dot(no,normalize(d))); li+=uLf[i]*a*(k*1.5+pow(k,14.)*1.6); }
  c.rgb=c.rgb*uTon+c.rgb*li*1.5+c.a*li*.05; c.rgb+=c.a*(uGl*rand*1.9+uGl*vec3(1.,.8,.7)*pow(br.r,1.4)*2.4);
  float dun=uS.z*(.55+.45*smoothstep(uLinie-420.,uLinie,vW.y))+.38*smoothstep(uLinie-200.,uLinie+60.,vW.y)*step(uF.w,0.)*step(float(uArt),.5); c.rgb=mix(c.rgb,uDf*c.a,clamp(dun,0.,1.)); c.rgb=mix(c.rgb,vec3(1.,.96,.9)*c.a,uS.w);
  if(uF.w>0.){ if(vW.y>uLinie+6.) discard; float f=(vW.y-uLinie+560.)/560.; c*=clamp(f*f,0.,1.)*(uArt==1?.34:.40)*(uArt==1?.55+.6*smoothstep(.35,.65,nz(vec2(vW.x*.002+uS.y*.03,vW.y*.02-uS.y*.12))):1.); } aus=c*deck; }`;

  // Scherben: Stücke des Bildes, die wegfliegen (beim Treffer) oder zu denen die Königin wird
  const VS_SCHERBE = `uniform vec4 uK,uF; uniform vec4 uQ; /* Mitte des Knalls (Vorlage), Zeit, Zelle */ uniform vec4 uR; /* Spalten, Art, Wucht, Saat */ uniform sampler2D uN; ${KNOCHEN}
flat out vec2 vZ; out vec2 vL; out float vH; float r1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uR.w)*43758.5453); }
void main(){ int sp=int(uR.x); vec2 z=vec2(float(gl_InstanceID%sp),float(gl_InstanceID/sp)); if(uR.y<.5) z-=floor(uR.x*.5); vec2 grund=uR.y<.5?floor(uQ.xy/uQ.w):vec2(floor(-328./uQ.w),0.); z+=grund; vZ=z; vec2 e=(vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.)*uQ.w*1.15; vec2 m=(z+.5)*uQ.w; vL=m+e;
 float a=r1(z),b=r1(z+7.1),c=r1(z+3.7),t=uQ.z; vec2 weg=m-uQ.xy; float w=length(weg)+1.; vec3 v; float fall=0.; vec3 dreh=vec3(a-.5,b-.5,c-.5)*9.;
 if(uR.y<.5){ v=vec3(weg/w*(190.+260.*a)*uR.z,500.+900.*b*b); fall=230.; } else { v=vec3(weg/w*(60.+190.*a)*uR.z,-120.+520.*b*b); fall=40.; dreh*=.45; }
 float d=textureLod(uN,vec2((m.x+328.5)/657.,(m.y+uF.z)/880.),0.).b; vec3 p=gelenke(m,d); vec2 q=dr(e,dreh.z*t); float ca=cos(dreh.x*t),cb=cos(dreh.y*t); q*=vec2(ca,cb); vH=.55+.45*ca*cb; p.xy+=q; p.z+=e.x*sin(dreh.x*t)+e.y*sin(dreh.y*t); p=ganz(p); p+=v*t; p.y+=fall*t*t; float s=1200./max(90.,1200.-p.z); if(p.z>1130.) s=0.;
 vec2 o=vec2(960.+uP[0].x+p.x*uF.x,uF.y+uP[0].y+p.y*uF.x); vec2 mi=vec2(960.,uK.y+1./uK.w); o=mi+(o-mi)*s; gl_Position=vec4((o.x-uK.x)*uK.z-1.,1.-(o.y-uK.y)*uK.w,0.,1.); if(s==0.) gl_Position=vec4(2.,2.,0.,1.); }`;
  const FS_SCHERBE = `flat in vec2 vZ; in vec2 vL; in float vH; out vec4 aus; uniform sampler2D uH; uniform vec4 uF,uQ,uR; uniform vec3 uGl; uniform vec4 uS;
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
void main(){ vec2 p=vL/uQ.w,i=floor(p); float d1=9.,d2=9.; vec2 best=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y); float d=length(g+.15+.7*h2(g)-p); if(d<d1){ d2=d1; d1=d; best=g; } else if(d<d2) d2=d; } if(length(best-vZ)>.5) discard; if(uR.y<.5&&length((best+.5)*uQ.w-uQ.xy)>uR.x*.5*uQ.w*.92) discard;
 vec4 c=texture(uH,vec2((vL.x+328.5)/657.,(vL.y+uF.z)/880.)); if(c.a<.02) discard; c.rgb*=c.a; float k=smoothstep(.09,0.,d2-d1); c.rgb=c.rgb*(.35+1.1*vH)+c.a*uGl*k*uS.x+c.a*uS.y*k; c.rgb*=1.; aus=c*uS.w; }`;

  // Alles Kleine: Lichter, Kugeln, Linien, Strahl, Rauch, Filme, Brocken
  const VS_DING = `layout(location=0) in vec4 aA,aB,aC,aD; uniform vec4 uK; out vec2 vE; flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vE=e; vB=aB; vC=aC; vD=aD; vec2 w=aA.xy+e.x*aA.zw+e.y*aB.xy; gl_Position=vec4((w.x-uK.x)*uK.z-1.,1.-(w.y-uK.y)*uK.w,0.,1.); }`.replace("in vec4 aA,aB,aC,aD;", "in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD;");
  const FS_DING = `in vec2 vE; flat in vec4 vB,vC,vD; out vec4 aus; uniform sampler2D uNo,uFe,uSt,uSo,uTe,uPr,uWa,uFa; uniform float uZ;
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
 else if(a==4){ float x=abs(vE.x),en=smoothstep(1.,.93,x),n=nz(vec2(vE.x*vD.x*.0016+uZ*.55,uZ*.13+vB.w)),n2=nz(vec2(vE.x*vD.x*.004-uZ*.9,uZ*.31)); float y=vE.y+(n-.5)*.22*vD.y; float k=exp(-y*y*330.),g=exp(-y*y*26.),f=exp(-abs(vE.y+(n2-.5)*.7)*22.)*.6; vec3 tief=vC.rgb*vC.rgb*vec3(.72,.95,1.); c.rgb=vec3(1.)*k*1.25+tief*(g*.9+f*.8+exp(-y*y*6.)*.2); float zg=smoothstep(vD.z+.02,vD.z-.02,vE.x*.5+.5); c.rgb*=en*vC.a*zg; c.a=clamp(k+g*.8+exp(-y*y*6.)*.2,0.,.96)*en*min(1.,vC.a)*zg; }
 else if(a==5){ float l=vD.x,x=(vE.x*.5+.5)*l,n=fb(vec2(x*.0021-uZ*1.9,vE.y*.12+vB.w)),n2=nz(vec2(x*.007-uZ*3.1,vE.y*.3)); float y=abs(vE.y)*(1.+.28*(n-.5)*2.); float k=smoothstep(.34,.16,y),g=exp(-y*y*9.),ra=exp(-abs(y-.36)*26.)*(.5+n2); c.rgb=vec3(1.,.97,.9)*k*1.05+vC.rgb*(g*.9+ra*.9+smoothstep(.62,.9,n2)*g*.6)*(1.-.6*k); float en=vC.a*smoothstep(-1.,-.985,vE.x)*mix(1.,smoothstep(1.,.97,vE.x),vD.y); c.rgb*=en; c.a=clamp(k*.9+g*.8,0.,1.)*en; }
 else if(a==6){ if(r>1.) discard; float q=smoothstep(1.-vD.x,1.-vD.x*.35,r)*smoothstep(1.,1.-vD.x*.25,r); c=vec4(vC.rgb*q,q*vD.y); }
 else if(a==7){ float b=floor(vB.w); vec3 p=mix(texture(uFe,zelle(min(b,24.),5.)).rgb,texture(uFe,zelle(min(b+1.,24.),5.)).rgb,fract(vB.w)); float m=max(p.r,max(p.g,p.b)); float g=dot(p,vec3(.35,.52,.13)); vec3 ton=mix(p*1.32,vC.rgb*g*1.45+vec3(g*g*g*g*.3),vD.x); c=vec4(ton,smoothstep(.03,.26,m)*(1.-.3*vD.x))*vC.a; }
 else if(a==8){ float i=mod(vB.w,26.); i=i<13.?i:26.-i; float b=floor(i); vec4 p=mix(texture(uSt,zelle(b,4.)),texture(uSt,zelle(min(b+1.,13.),4.)),i-b); float g=dot(p.rgb,vec3(.33)); p.a*=smoothstep(1.,.58,length((vE-vec2(0.,.06))*vec2(1.02,1.16))); c=vec4(vC.rgb*(.35+1.05*g)*p.a,p.a)*vC.a; }
 else if(a==9){ float b=floor(vB.w); vec2 k=vec2(.5,1.); float m=mix(texture(uSo,zelle(min(b,15.),4.)*k).r,texture(uSo,zelle(min(b+1.,15.),4.)*k).r,fract(vB.w)); c=vec4(vC.rgb*smoothstep(0.,.8,m),smoothstep(0.,.7,m)*vD.x)*vC.a; }
 else if(a==10){ vec4 p=texture(uTe,(vec2(mod(vB.w,6.),floor(vB.w/6.))+clamp(vE*.5+.5,.01,.99))/6.); c=vec4(p.rgb*p.a*vC.rgb,p.a)*vC.a; }
 else if(a==11){ float R=r/.97; if(R>1.) discard; float o=vD.x,w=atan(vE.y,vE.x)+o*1.1,q=mod(w,.7854)-.3927,rp=R*cos(q)/cos(.3927); if(rp<o*.93) discard; vec2 dir=vec2(cos(w),sin(w))*clamp((R-o*.93)/(1.-o*.93),0.,1.)*.985; vec2 u=(vec2(768.)+vec2(mod(vB.w,2.),floor(vB.w/2.))*384.+192.+dir*189.)/1536.; vec4 p=texture(uTe,u); float s=smoothstep(o*.93,o*.93+.12,rp); c=vec4(p.rgb*p.a*(.45+.55*s)*vC.rgb,p.a)*vC.a; }
 else if(a==12){ vec2 u=vE*.5+.5; vec4 p=texture(uPr,u); float gl=pow(max(0.,sin(u.x*5.+u.y*3.-uZ*1.7+vB.w)),24.); vec3 re=.5+.5*cos(6.283*(u.x*1.3+u.y*.8+uZ*.12+vec3(0.,.33,.67))); c=vec4((p.rgb*(.92+.25*re)+gl*.6+re*vD.x*1.4)*p.a,p.a*.96)*vC.a; }
 else if(a==13){ vec2 u=vE*.5+.5; float k=smoothstep(.44,.8,u.x)*smoothstep(.56,.3,u.y)*smoothstep(.1,.2,u.y); u.y+=sin(u.x*17.-uZ*5.2)*.017*k*vD.x; u.x+=sin(u.y*13.-uZ*4.1)*.012*k*vD.x; vec4 p=texture(uWa,u); p.rgb*=vC.rgb; float ob=smoothstep(.4,0.,u.y); p.rgb+=p.rgb*vec3(vD.y,vD.z,vD.w)*(.8+ob); c=vec4(p.rgb*p.a,p.a)*vC.a; }
 else if(a==14){ vec2 u=vE*.5+.5; float k=smoothstep(.72,1.,u.x)*smoothstep(.4,.2,u.y); u.y+=sin(u.x*30.-uZ*9.)*.012*k; vec4 p=texture(uFa,u); c=vec4(p.rgb*p.a*vC.rgb,p.a)*vC.a; }
 else if(a==15){ float b=floor(vB.w); vec2 k=vec2(.5,1.); vec3 p=mix(texture(uSo,zelle(min(b,15.),4.)*k+vec2(.5,0.)).rgb,texture(uSo,zelle(min(b+1.,15.),4.)*k+vec2(.5,0.)).rgb,fract(vB.w)); float m=max(p.r,p.g); c=vec4(vC.rgb*smoothstep(0.,.75,m),smoothstep(.05,.6,m)*vD.x)*vC.a*smoothstep(1.,.8,vE.y); }
 else if(a==17){ vec2 q=abs(vE); float g=max(0.,1.-r); float s=max(0.,1.-q.y*26.)*pow(max(0.,1.-q.x),2.)+max(0.,1.-q.x*30.)*pow(max(0.,1.-q.y*1.5),2.)*.6; c=vec4(vC.rgb*(g*g*g*.7+s)+vec3(1.)*s*.5,0.)*vC.a; }
 else if(a==18){ float x=vE.x*.5+.5,s=vB.w; float o=(nz(vec2(x*.23+s,.1+s))-.5)*1.5+(nz(vec2(x*.9+s,.6))-.5)*.6; o*=smoothstep(0.,.12,x)*mix(1.,smoothstep(1.,.88,x),vD.x); float y=abs(vE.y-o); c=vec4(vec3(1.)*exp(-y*90.)*1.6+vC.rgb*exp(-y*13.)*.8,0.)*vC.a; }
 aus=c; }`;

  const VS_ARM = "layout(location=0) in vec4 aA; uniform vec4 uK; out vec2 vU; out vec2 vN; out vec2 vW; layout(location=1) in vec2 aB; void main(){ vU=aA.zw; vN=aB; vW=aA.xy; gl_Position=vec4((aA.x-uK.x)*uK.z-1.,1.-(aA.y-uK.y)*uK.w,0.,1.); }";
  const FS_ARM = `in vec2 vU,vN,vW; out vec4 aus; uniform sampler2D uT; uniform vec4 uL[6]; uniform vec3 uLf[6]; uniform vec4 uS; /* Helle, Glut, Dunst, Wasser */ uniform vec3 uDf;
void main(){ vec4 c=texture(uT,vU); if(c.a<.01) discard; vec3 li=vec3(0.); float h=(vU.y-.5)*2.; vec3 no=normalize(vec3(vN*h,.75)); for(int i=0;i<6;i++){ vec3 d=vec3(uL[i].xy-vW,uL[i].z*.35); float r=length(d)/uL[i].z; li+=uLf[i]*uL[i].w/(1.+7.*r*r)*smoothstep(1.7,.5,r)*max(0.,dot(no,normalize(d)))*1.6; }
 float leucht=smoothstep(.25,.6,c.g-c.r); vec3 q=c.rgb*uS.x*(.55+.45*no.z)+c.rgb*li*1.4+c.rgb*leucht*uS.y; q=mix(q,uDf,uS.z); aus=vec4(q*c.a,c.a)*smoothstep(uS.w+34.,uS.w-6.,vW.y); }`;

  const FS_BRAND = "in vec2 vU; out vec4 aus; uniform vec4 uQ; uniform vec4 uC; void main(){ vec2 p=(vec2(vU.x,vU.y)-uQ.xy)*vec2(657.,880.); float a=exp(-dot(p,p)/(uQ.z*uQ.z)); aus=uC*a*uQ.w; }";
  const FS_FLACH = "out vec4 aus; uniform vec4 uC; void main(){ aus=uC; }";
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
  if(uSp.x>0.){ vec2 w=uSw.xy+vec2(vU.x,1.-vU.y)*uSw.zw,p=vec2((w.x-uSo.x)/uSo.z+328.5,(w.y-uSo.y)/uSo.z+uSo.w),q=p/vec2(657.,880.); float da=0.,su=0.; for(int i=0;i<19;i++){ float r=sqrt(float(i)/19.),a=float(i)*2.4; vec2 o=q+vec2(cos(a),sin(a))*r*vec2(26./657.,26./880.),in2=smoothstep(vec2(0.),vec2(.02),o)*smoothstep(vec2(0.),vec2(.02),1.-o); float g=1.-.7*r; da+=textureLod(uSi,o,3.4).a*in2.x*in2.y*g; su+=g; } da=smoothstep(.04,.96,da/su); da*=1.-smoothstep(-90.,110.,w.y-uSp.w+(n-.5)*160.); vec2 z=(p-vec2(328.5,300.))/vec2(420.,380.); nb+=uNf*uSp.z*exp(-dot(z,z))*(1.25-dot(uNf,vec3(.3,.55,.15))); nb=mix(nb,uNf*(.24+.26*n),da*uSp.x*(.5+.62*n)); vec2 a=p-uAu.xy,b=p-uAu.zw; float e=min(dot(a,a),dot(b,b)); nb+=uAf*uSp.y*(exp(-e/34.)*1.6+exp(-e/420.)*.55); }
  c=mix(c,nb,f); }
 float vi=length((vU-.5)*vec2(.95,1.)); c*=1.-.34*smoothstep(.42,.86,vi); c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.94,.97,1.05),uB.z); c+=uB.x*vec3(1.,.97,.9); c=c/(1.+max(vec3(0.),c-.82)*.62); aus=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.); }`;

  // ---------------------------------------------------------------------------
  // Grafikkarte: Programme, Bilder, Zwischenbilder
  // ---------------------------------------------------------------------------
  const PROG = {}, TX = new Map();
  const PLAN = { himmel: [VS_VOLL, FS_HIMMEL], figur: [VS_FIGUR, FS_FIGUR], scherbe: [VS_SCHERBE, FS_SCHERBE], ding: [VS_DING, FS_DING], arm: [VS_ARM, FS_ARM], brand: [VS_VOLL, FS_BRAND], flach: [VS_VOLL, FS_FLACH], hell: [VS_VOLL, FS_HELL], weich: [VS_VOLL, FS_WEICH], schluss: [VS_VOLL, FS_SCHLUSS] };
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
  let grossErlaubt = false;
  const GROSS = new Set(["titan", "titan-k", "leviathan", "leviathan-k", "koenigin", "koenigin-k", "waechter", ...["titan", "leviathan", "koenigin", "titan2", "leviathan2", "koenigin2"].flatMap((n) => [`himmel-${n}-quer`, `himmel-${n}-hoch`])]);
  const laufend = new Map();
  function lade(name) {
    if (TX.has(name)) return Promise.resolve(); if (laufend.has(name)) return laufend.get(name);
    const g = grossErlaubt && GROSS.has(name); // fertige Bilder kommen einzeln auf die Karte, damit im Spiel nichts stockt
    const p = (async () => { for (const datei of g ? [`${name}-g`, name] : [name, name]) { try { const a = await fetch(`${ORT}${datei}.webp${STAND}`); if (!a.ok) continue; const b = await createImageBitmap(await a.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); await new Promise((r) => { warteschlange.push(() => { if (!gl.isContextLost()) TX.set(name, textur(b, { stufen: !name.startsWith("fx-") })); const k = ["titan", "leviathan", "koenigin"].indexOf(name); if (k >= 0 && !masken[k]) maskeBauen(k, b); b.close?.(); r(); }); if (state.phase !== "spiel" || !frame) { while (warteschlange.length) warteschlange.shift()(); } }); return; } catch { /* zweiter Versuch */ } } })();
    laufend.set(name, p); p.then(() => laufend.delete(name)); return p;
  }
  const warteschlange = [];
  const welt = (nr) => ["titan", "leviathan", "koenigin"][nr % 3], himmelName = (nr, hoch = view.hoch) => `himmel-${welt(nr)}${Math.floor(nr / 3) % 2 ? 2 : ""}-${hoch ? "hoch" : "quer"}`;
  const figurBilder = (k) => [welt(k), `${welt(k)}-k`, `${welt(k)}-n`];
  const NETZ_B = 84, NETZ_H = 112; let netz = null, netzLeer = null, dingVao = null, dingBuf = null, armVao = null, armBuf = null, brandF = null;
  function bauen() {
    TX.set("leer", textur(new Uint8Array([0, 0, 0, 0]), { w: 1, h: 1, stufen: false })); TX.set("rausch", rauschBild());
    const p = [], ix = []; for (let y = 0; y <= NETZ_H; y += 1) for (let x = 0; x <= NETZ_B; x += 1) p.push(x / NETZ_B, y / NETZ_H); for (let y = 0; y < NETZ_H; y += 1) for (let x = 0; x < NETZ_B; x += 1) { const a = y * (NETZ_B + 1) + x; ix.push(a, a + 1, a + NETZ_B + 1, a + 1, a + NETZ_B + 2, a + NETZ_B + 1); }
    netz = { vao: gl.createVertexArray(), n: ix.length }; gl.bindVertexArray(netz.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    netzLeer = gl.createVertexArray();
    dingVao = gl.createVertexArray(); dingBuf = gl.createBuffer(); gl.bindVertexArray(dingVao); gl.bindBuffer(gl.ARRAY_BUFFER, dingBuf); gl.bufferData(gl.ARRAY_BUFFER, DING_MAX * 64, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i += 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); }
    armVao = gl.createVertexArray(); armBuf = gl.createBuffer(); gl.bindVertexArray(armVao); gl.bindBuffer(gl.ARRAY_BUFFER, armBuf); gl.bufferData(gl.ARRAY_BUFFER, ARM_N * 2 * 24, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.bindVertexArray(null); brandF = flaeche(164, 220); brandLeer = true;
  }
  let brandLeer = true;
  function flaeche(w, h) { const t = textur(null, { w, h, stufen: false }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h }; }
  const wegF = (F) => { if (F) { gl.deleteTexture(F.t); gl.deleteFramebuffer(F.f); } };
  let FF = null; // Zwischenbilder in Bildschirmgrösse
  function flaechen(w, h) { if (FF && FF.w === w && FF.h === h) return; if (FF) for (const k of ["bild", "a1", "b1", "a2", "b2"]) wegF(FF[k]); const q = (n) => [Math.max(2, Math.round(w / n)), Math.max(2, Math.round(h / n))]; FF = { w, h, bild: flaeche(w, h), a1: flaeche(...q(4)), b1: flaeche(...q(4)), a2: flaeche(...q(12)), b2: flaeche(...q(12)) }; }
  const auf = (F) => { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, F ? F.w : canvas.width, F ? F.h : canvas.height); };
  const voll = () => { gl.bindVertexArray(netzLeer); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  // ---------------------------------------------------------------------------
  // Was fliegt, brennt und leuchtet (nur fürs Bild; der Kern weiss nichts davon)
  // ---------------------------------------------------------------------------
  const DING_MAX = 1100, ARM_N = 40;
  const listen = { hinten: { f: new Float32Array(16 * 260), n: 0, max: 260 }, kern: { f: new Float32Array(16 * 40), n: 0, max: 40 }, mitte: { f: new Float32Array(16 * 460), n: 0, max: 460 }, vorn: { f: new Float32Array(16 * 640), n: 0, max: 640 } };
  // Ein Ding: Mitte, halbe Achse nach rechts (ax, ay) und nach unten (bx, by), Art, Kennzahl, Farbe, Zusatz
  function setz(l, x, y, ax, ay, bx, by, art, zahl, f, a = 1, p = 0, q = 0, r = 0, s = 0) { const L = listen[l]; if (L.n >= L.max) return; const o = L.n * 16, d = L.f; L.n += 1; d[o] = x; d[o + 1] = y; d[o + 2] = ax; d[o + 3] = ay; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = art; d[o + 7] = zahl; d[o + 8] = f[0]; d[o + 9] = f[1]; d[o + 10] = f[2]; d[o + 11] = a; d[o + 12] = p; d[o + 13] = q; d[o + 14] = r; d[o + 15] = s; }
  const rund = (l, x, y, r, art, zahl, f, a, p, q, w = 0) => { const c = Math.cos(w) * r, s = Math.sin(w) * r; setz(l, x, y, c, s, -s, c, art, zahl, f, a, p, q); };
  const A = { GLOW: 0, FUNKE: 1, RAUCH: 2, KUGEL: 3, LINIE: 4, STRAHL: 5, RING: 6, FEUER: 7, STAUB: 8, STOSS: 9, TEIL: 10, BLENDE: 11, PRISMA: 12, WAECHTER: 13, FAHNE: 14, SAEULE: 15, STERN: 17, BLITZ: 18 };

  // Farben je Koloss: Kern, Glut in Rissen, Kugel, Dunst je Runde
  const FARBE = [
    { kern: [1, 0.3, 0.16], glut: [1, 0.42, 0.12], kugel: [1, 0.36, 0.1], dunst: [[0.78, 0.72, 0.66], [0.13, 0.19, 0.33]], ton: [[1, 1, 1], [0.62, 0.74, 1.0]], staub: [[0.98, 0.83, 0.72], [0.3, 0.37, 0.54]], nebel: [[0.97, 0.86, 0.76], [0.2, 0.27, 0.45]] },
    { kern: [1, 0.72, 0.24], glut: [0.45, 0.75, 1], kugel: [1, 0.66, 0.2], dunst: [[0.16, 0.21, 0.3], [0.32, 0.07, 0.05]], ton: [[1.05, 1.08, 1.15], [1.12, 0.78, 0.74]], staub: [[0.7, 0.82, 0.92], [0.75, 0.4, 0.34]], nebel: [[0.42, 0.52, 0.62], [0.36, 0.08, 0.06]] },
    { kern: [0.3, 0.92, 1], glut: [0.75, 0.97, 1], kugel: [0.3, 0.88, 1], dunst: [[0.83, 0.84, 0.95], [0.1, 0.09, 0.2]], ton: [[1, 1, 1], [0.72, 0.7, 0.95]], staub: [[1, 0.92, 0.98], [0.6, 0.45, 0.8]], nebel: [[1, 0.98, 1], [0.32, 0.24, 0.5]] },
  ];
  const LICHT = [0.62, 0.9, 1];                       // deine Linie
  const runde2 = (S) => Math.floor(S.nr / 3) % 2;
  const farbe = (S) => FARBE[S.koloss];
  const RADIUS = [[27, 27, 31, 27, 18], [24, 24, 25, 22, 23], [17, 17, 17, 17, 17]]; // Kernscheiben in der Vorlage

  const kamera = { x: 0, y: 0, zoom: 1, beben: 0, saum: 0, blitz: 0, grau: 0, nebel: 0, tropfen: 0, wetter: 0 };
  const teilchen = [], filme = [], brocken = [], lichter = [], wellen = [], scherben = [], tote = [];
  function alleWeg() { for (const l of [teilchen, filme, brocken, lichter, wellen, scherben, tote]) l.length = 0; }
  const beben = (s) => { if (!ruhig()) kamera.beben = Math.min(34, Math.max(kamera.beben, s)); };
  function teil(o) { if (state.stumm) return; if (teilchen.length > 330) teilchen.shift(); teilchen.push({ t: 0, d: 1, vx: 0, vy: 0, g: 0, brems: 0, r: 10, r2: null, w: 0, vw: 0, a: 1, f: [1, 1, 1], l: "vorn", art: A.GLOW, ...o }); }
  function film(o) { if (!state.stumm) filme.push({ t: 0, d: 0.9, n: 25, b0: 0, w: 0, f: [1, 1, 1], a: 1, l: "mitte", farbig: 0, ...o }); }
  function licht(x, y, r, f, i, d) { if (!state.stumm) lichter.push({ x, y, r, f, i, d, t: 0 }); }
  function welle(x, y, st, v = 1.1) { if (!state.stumm && !ruhig()) { wellen.push({ x, y, r: 0.02, st, v }); if (wellen.length > 3) wellen.shift(); } }
  const wirr = (a) => (zufaellig() - 0.5) * 2 * a;
  function funken(x, y, n, v, f, o = {}) { for (let i = 0; i < n; i += 1) { const w = o.w === undefined ? zufaellig() * 6.283 : o.w + wirr(o.breit ?? 0.6), s = v * (0.3 + zufaellig()); teil({ art: A.FUNKE, x, y, vx: Math.cos(w) * s, vy: Math.sin(w) * s, g: o.g ?? 420, brems: 1.4, d: 0.35 + zufaellig() * (o.d ?? 0.7), r: (o.r ?? 3) * (0.6 + zufaellig()), f, l: o.l || "vorn" }); } }
  function rauch(x, y, n, r, f, o = {}) { for (let i = 0; i < n; i += 1) teil({ art: A.RAUCH, x: x + wirr(r * 0.7), y: y + wirr(r * 0.5), vx: wirr(o.v ?? 40) + (o.vx ?? 0), vy: (o.vy ?? -30) + wirr(20), brems: 0.8, d: (o.d ?? 1.6) * (0.7 + zufaellig() * 0.6), r: r * (0.5 + zufaellig() * 0.5), r2: r * (1.6 + zufaellig()), w: zufaellig() * 6, vw: wirr(0.5), a: o.a ?? 0.6, f, l: o.l || "mitte", glut: o.glut || 0 }); }
  function wegbrechen(x, y, k, n, wucht = 1) { // grosse Brocken fliegen auf dich zu
    for (let i = 0; i < n; i += 1) { const w = zufaellig() * 6.283, v = (150 + 330 * zufaellig()) * wucht; brocken.push({ x: x + Math.cos(w) * 30, y: y + Math.sin(w) * 30, z: 0, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 170, vz: (330 + 900 * zufaellig()) * wucht, g: 520, w: zufaellig() * 6, vw: wirr(5), kipp: zufaellig() * 6, vk: 2 + zufaellig() * 6, r: 26 + 34 * zufaellig(), zelle: [0, 3, 18][k] + Math.floor(zufaellig() * 3) + 6 * Math.floor(zufaellig() * 3), t: 0 }); } while (brocken.length > 46) brocken.shift();
  }
  function kernBruch(S, i, stark = 1) { const F = kern.KOLOSSE[S.koloss], [px, py] = F.kerne[i]; if (state.stumm) return; scherben.push({ k: S.koloss, x: px - 328.5, y: py - F.oben, t: 0, d: 1.5, wucht: stark, P: Float32Array.from(pose.P), saat: zufaellig() * 99 }); }
  function knall(x, y, r, S, o = {}) {
    const k = S.koloss, f = farbe(S); film({ art: A.FEUER, x, y, r, b0: 3, n: 22, w: zufaellig() * 6.3, d: o.d ?? 0.95, farbig: k === 0 ? 0 : k === 1 ? 0.65 : 0.92, f: k === 1 ? [0.3, 0.52, 0.8] : k === 2 ? [0.9, 0.45, 0.75] : [1, 1, 1], l: o.l || "mitte", a: 1 }); licht(x, y, r * 2.8, f.glut, 2.2, 0.5);
    teil({ art: A.STERN, x, y, r: r * 2.4, r2: r * 0.6, d: 0.22, f: f.kern, a: 1.2 }); funken(x, y, o.n ?? 26, r * 5, k === 0 ? [1, 0.62, 0.25] : f.glut, { l: "vorn", d: 0.9 });
    if (k !== 2) rauch(x, y, 5, r * 0.5, k ? [0.16, 0.17, 0.24] : [0.2, 0.17, 0.16], { a: 0.7, d: 2.2, vy: -55 });
  }

  // --- Zahlen und Namen: Schrift aus der Seite, damit sie überall gleich scharf ist ---
  // Jede Zahl steigt beim Vergehen um gut eine Zeile. Ihr ganzer Weg muss frei sein, sonst rückt sie zur nächsten freien Stelle.
  const zahlen = [];
  function zahl(text, x, y, gross) {
    if (state.stumm || state.demo || !feld) return; const e = shell.el("div", `gol-zahl${gross ? " gol-gross" : ""}`, text); feld.append(e);
    const b = e.offsetWidth * 0.56 + 6, h = e.offsetHeight, x0 = kl((x - view.x0) * view.p, Math.min(b, view.cssW / 2), Math.max(view.cssW / 2, view.cssW - b)), oben = view.frei + h * 1.6, unten = view.cssH - h, y0 = kl((y - view.y0) * view.p, oben, unten);
    for (let i = zahlen.length - 1; i >= 0; i -= 1) if (!zahlen[i].e.isConnected) zahlen.splice(i, 1);
    const frei = (Y) => Y >= oben && Y <= unten && !zahlen.some((z) => Math.abs(z.x - x0) < z.b + b && Y - h * 1.75 < z.y + z.h * 0.65 && Y + h * 0.65 > z.y - z.h * 1.75);
    let Y = y0; for (let i = 1; i < 60 && !frei(Y); i += 1) Y = y0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * h * 0.4; if (!frei(Y)) { e.remove(); return; }
    zahlen.push({ e, x: x0, y: Y, b, h }); e.style.left = `${x0}px`; e.style.top = `${Y}px`; e.addEventListener("animationend", () => e.remove()); window.setTimeout(() => e.remove(), 2600);
  }
  const NAMEN = ["Titan", "Leviathan", "Kristallkönigin"];
  function nameZeigen(S) { if (!nameEl || state.stumm || state.demo) return; nameEl.textContent = NAMEN[S.koloss]; nameEl.style.setProperty("--n", String(NAMEN[S.koloss].length)); nameEl.classList.remove("gol-an"); void nameEl.offsetWidth; nameEl.classList.add("gol-an"); }

  // --- Aus Ereignissen des Kerns werden Bilder und Töne ------------------------
  const blende = [0, 0, 0, 0, 0], bruch = [0, 0, 0, 0, 0], hitze = [0, 0, 0, 0, 0], glut = [1, 1, 1, 1, 1]; let schaden = 0, zielSchaden = 0, zielKern = -1;
  const tentakel = new Map(); // Kern-Tentakel → Bildzustand
  function ereignisse(S) {
    for (const e of S.ereignis) {
      const q = e.kugel, f = farbe(S);
      if (e.was === "ausholen") { // mit jeder Stufe Wut grollt er tiefer und beugt sich vor
        const stufe = Math.floor(S.wut); if (stufe >= 3 && stufe > grollen) { ton("goliath.bruellen", { laut: Math.min(1, 0.42 + 0.09 * stufe), hoehe: [0.68, 0.56, 1][S.koloss] * 0.97 ** stufe }, 900); stoss("nah", 380); stoss("knick", -0.9); beben(Math.min(16, 3 + stufe)); } grollen = stufe;
        for (const i of e.kerne) ton("goliath.laden", { laut: 0.55, hoehe: 0.9 + 0.12 * i, wo: wo(kern.kernOrt(S, i)[0]) }, 60); }
      else if (e.was === "wurf") { const [x, y] = kernSicht(S, e.kern); ton("goliath.wurf", { laut: 0.7, hoehe: [1, 1.12, 1.3][S.koloss] * (0.95 + zufaellig() * 0.1), wo: wo(x) }); stoss("nah", 420); stoss("gier", e.kern === 0 ? 1.1 : e.kern === 1 ? -1.1 : 0); stoss("nick", e.kern > 1 ? -0.8 : -0.2); if (e.kern === 0) stoss("armL", -3); if (e.kern === 1) stoss("armR", 3); const zart = S.koloss === 1 ? 0.2 : S.koloss === 2 ? 0.6 : 1; teil({ art: A.STERN, x, y, r: 210, r2: 60, d: 0.2, f: f.kern, l: "mitte", a: zart }); teil({ art: A.RING, x, y, r: 20, r2: 170, d: 0.35, f: f.kern, a: 0.7, l: "mitte" }); funken(x, y, 9, 260, f.glut, { l: "mitte" }); licht(x, y, 420, f.kern, 1.6 * zart, 0.35); beben(3); }
      else if (e.was === "linie") ton("goliath.linie", { laut: 0.32, hoehe: 0.94 + zufaellig() * 0.12, wo: wo(e.linie.x1) }, 90);
      else if (e.was === "prall") {
        const hart = kl(1.3 - (q.T || 60) / 120), genau = e.winkel < 1; ton(q.schlag ? "goliath.prallhart" : "goliath.prall", { laut: 0.85, hoehe: 0.96 + 0.05 * q.schlag + (genau ? 0.05 : 0), wo: wo(q.x) }); kids()?.vibrate?.(14); beben(5 + 3 * hart); welle(q.x, q.y, 0.5, 1.5);
        const w = Math.atan2(q.ab[1], q.ab[0]); funken(q.x, q.y, 22, 620, LICHT, { w, breit: 0.8, g: 200, d: 0.5 }); funken(q.x, q.y, 10, 340, f.kugel, { w, breit: 1.4 }); teil({ art: A.STERN, x: q.x, y: q.y, r: 300, r2: 90, d: 0.24, f: LICHT, a: 1.1 }); teil({ art: A.RING, x: q.x, y: q.y, r: 24, r2: 200, d: 0.4, f: LICHT, a: 0.8 }); licht(q.x, q.y, 380, LICHT, 1.3, 0.3); kamera.zoom = Math.max(kamera.zoom, 1.008);
      }
      else if (e.was === "bruch") tote.push({ ...e.linie, t: 0, hart: true, qx: q.x, qy: q.y });
      else if (e.was === "verlischt") tote.push({ ...e.linie, t: 0, hart: false });
      else if (e.was === "treffer") {
        const [x, y] = kernSicht(S, e.kern), k = S.koloss; ton(["goliath.treffertitan", "goliath.trefferlevi", "goliath.trefferkristall"][k], { laut: 1, hoehe: 1 + 0.06 * (e.doppel - 1) + 0.02 * (4 - e.rest), wo: wo(x) }); if (e.doppel > 1) ton("goliath.doppel", { laut: 0.8 }); kids()?.vibrate?.([18, 30, 40]); beben(15 + 5 * e.doppel); welle(x, y, 1.1 + 0.3 * e.doppel, 0.95); if (!ruhig()) { kamera.blitz = 0.2; kamera.saum = 0.01; } kamera.zoom = 1.018;
        kernBruch(S, e.kern, 1 + 0.2 * (e.doppel - 1)); knall(x, y, 190, S); wegbrechen(x, y, k, 5 + 2 * e.doppel); hitze[e.kern] = 1; const s = e.kern === 0 ? -1 : e.kern === 1 ? 1 : wirr(0.5); stoss("gier", -s * 1.9); stoss("roll", s * 0.8 + wirr(0.2)); stoss("nick", e.kern > 1 ? 1.5 : 0.5); stoss("nah", -900); stoss("y", 90); stoss("x", s * 160); stoss("knick", -2.2); stoss("kroll", wirr(2)); if (e.kern === 0) stoss("armL", 5); if (e.kern === 1) stoss("armR", -5);
        zahl(e.doppel > 1 ? `4 × ${K.PUNKT * 2} = ${K.DOPPEL * 2}` : `+${e.punkte}`, x, y - 40, e.doppel > 1); if (state.S === S && !state.demo && e.rest > 0) ton("goliath.bruellen", { laut: 0.35, hoehe: 1.25 + 0.1 * k }, 900);
      }
      else if (e.was === "abprall") { const [x, y] = kernSicht(S, e.kern); ton("goliath.abprall", { laut: 0.8, hoehe: S.koloss === 2 ? 1.5 : 1, wo: wo(x) }); funken(x, y, 26, 520, [1, 0.8, 0.5], { w: 1.57, breit: 1.3 }); teil({ art: A.RING, x, y, r: 20, r2: 130, d: 0.3, f: [1, 0.9, 0.8], a: 0.7 }); licht(x, y, 300, [1, 0.8, 0.6], 1.6, 0.25); beben(4); if (e.was2 === "arm") { stoss(S.schild?.arm ? "uaR" : "uaL", S.schild?.arm ? 2 : -2); } wegbrechen(x, y, S.koloss, 1, 0.6); }
      else if (e.was === "einschlag") einschlag(S, e);
      else if (e.was === "schlag") { const [x, y] = kernSicht(S, e.tentakel.kern); ton("goliath.schlag", { laut: 0.9, hoehe: 1 + 0.07 * q.schlag, wo: wo(x) }); const T = tentakel.get(e.tentakel.nr); if (T) { T.hieb = 1; if (e.ab) { T.weg = 0.001; ton("goliath.abriss", { laut: 0.8 }); funken(x, y, 24, 420, [0.4, 1, 0.95]); } } welle(q.x, q.y, 0.5, 1.3); funken(q.x, q.y, 18, 480, f.kugel); teil({ art: A.STERN, x: q.x, y: q.y, r: 260, r2: 80, d: 0.22, f: [0.5, 1, 1] }); beben(7); licht(q.x, q.y, 420, [0.5, 1, 1], 1.6, 0.3); }
      else if (e.was === "brechung") { const k = q.knick; ton("goliath.prisma", { laut: 0.7, hoehe: 0.9 + zufaellig() * 0.2, wo: wo(k.x) }); licht(k.x, k.y, 360, [0.8, 0.9, 1], 1.8, 0.35); teil({ art: A.STERN, x: k.x, y: k.y, r: 320, r2: 60, d: 0.3, f: [0.9, 0.8, 1] }); for (let i = 0; i < 14; i += 1) { const h = i / 14 * 6.283; funken(k.x, k.y, 1, 420, [0.6 + 0.4 * Math.cos(h), 0.6 + 0.4 * Math.cos(h - 2.1), 0.6 + 0.4 * Math.cos(h + 2.1)], { g: 60 }); } welle(k.x, k.y, 0.35, 1.2); }
      else if (e.was === "arm") ton("goliath.arm", { laut: 0.7, wo: e.schild.arm ? 0.4 : -0.4 });
      else if (e.was === "tentakel") { tentakelNeu(S, e.tentakel); }
      else if (e.was === "sammelt") { ton("goliath.strahlladen", { laut: 1 }); for (const l of S.kugeln) void l; }
      else if (e.was === "zielt") ton("goliath.laden", { laut: 0.6, hoehe: 1.5 });
      else if (e.was === "feuert") { ton("goliath.strahlstart", { laut: 1 }); beben(16); welle(...kernSicht(S, 4), 1, 1.1); if (!ruhig()) kamera.blitz = 0.22; }
      else if (e.was === "strahlAus") { ton("goliath.strahlaus", { laut: 0.6 }); }
      else if (e.was === "ausgebrannt") { const [x, y] = kernSicht(S, 4); ton("goliath.ausgebrannt", { laut: 1 }); kids()?.vibrate?.([30, 40, 90]); beben(30); welle(x, y, 1.8, 0.8); if (!ruhig()) { kamera.blitz = 0.3; kamera.saum = 0.015; } kamera.zoom = 1.03; kernBruch(S, 4, 1.5); knall(x, y, 330, S, { n: 50 }); wegbrechen(x, y, S.koloss, 12, 1.2); hitze[4] = 1; zahl(`+${e.punkte}`, 960, y + 300, true); }
      else if (e.was === "fall") { fallNr = 0; tentakel.forEach((T) => { T.weg = T.weg || 0.001; }); }
      else if (e.was === "auf") kolossDa(S);
      else if (e.was === "kampf") { if (S.nr) ton("goliath.bruellen", { laut: 0.9, hoehe: [0.9, 0.75, 1.5][S.koloss] }); }
      else if (e.was === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  function einschlag(S, e) {
    const k = S.koloss, f = farbe(S), r2 = runde2(S), L = linie(S); if (e.leer) { funken(e.x, e.y, 14, 300, f.kugel); return; }
    if (e.hoch) { // hinten in Himmel und Bergen: ein ferner Einschlag
      const x = kl(e.x, view.x0 + 40, view.x0 + view.w - 40), y = kl(e.y, view.y0 + 60, horizont(S) - 6); ton("goliath.fern", { laut: 0.6, wo: wo(x), hoehe: 0.9 + zufaellig() * 0.2 }); film({ art: A.FEUER, x, y, r: 84, w: zufaellig() * 6, l: "hinten", d: 1.1, farbig: k ? 0.8 : 0, f: k === 2 ? [0.6, 0.9, 1] : [0.8, 0.85, 1] }); licht(x, y, 520, f.kugel, 2, 0.6); film({ art: A.STAUB, x, y: y + 20, r: 120, l: "hinten", d: 1.8, n: 13, f: f.staub[r2], a: 0.55 }); teil({ art: A.RING, x, y, r: 20, r2: 260, d: 0.7, f: [1, 1, 1], a: 0.25, l: "hinten" }); return;
    }
    const x = kl(e.x, view.x0 + 60, view.x0 + view.w - 60), y = Math.max(L + 70, Math.min(e.y, view.y0 + view.h - 60)); ton(k === 1 ? "goliath.platsch" : "goliath.wolke", { laut: 0.7, wo: wo(x) }); beben(5);
    if (k === 1) { film({ art: A.SAEULE, x, y: y - 130, r: 170, n: 16, d: 1.1, l: "vorn", f: [0.3, 0.38, 0.47], a: 0.85 }); film({ art: A.STAUB, x, y, r: 110, r2: 230, n: 13, d: 1.1, l: "vorn", f: f.staub[r2].map((v) => v * 0.7), a: 0.4 }); } else if (k === 0) { film({ art: A.STAUB, x, y, r: 260, n: 13, d: 1.6, l: "vorn", f: f.staub[r2], a: 0.9 }); licht(x, y, 420, f.kugel, 2, 0.5); } else { film({ art: A.STOSS, x, y, r: 150, n: 16, d: 0.8, l: "vorn", f: [1, 0.97, 1], a: 0.85 }); funken(x, y, 18, 420, [0.8, 0.95, 1]); kamera.wellen = 1; }
  }
  const linie = (S) => { const h = kl((S.wy - 940) / 500); return S.koloss === 0 ? S.wy - 215 - 105 * h : S.koloss === 1 ? misch(792, 1228, h) : misch(884, 1300, h); };
  const horizont = (S) => (view.hoch ? view.y0 + view.h * 0.585 : S.koloss === 2 ? 742 : 713);

  // Ein Koloss tritt auf: alles Alte weg, Bilder der übernächsten Welt holen
  function kolossDa(S) {
    for (let i = 0; i < 5; i += 1) { blende[i] = kern.art(S).zu && i < 4 ? 1 : 0; bruch[i] = 0; hitze[i] = 0; glut[i] = 1; } schaden = zielSchaden = 0; brandLeer = true; tentakel.clear(); for (const l of [scherben, teilchen, filme, brocken, wellen]) l.length = 0; grollen = 0;
    if (S.nr) { poseNeu(); if (S.koloss === 2) scherben.push({ k: 2, x: 0, y: 420, t: 1.55, d: 1.55, wucht: 0.8, P: Float32Array.from(pose.P), saat: 5, ganz: true, zurueck: true }); }
    if (!state.demo && !state.stumm) { nameZeigen(S); if (S.nr) ton("goliath.aufstehen", { laut: 0.8, hoehe: [1, 0.9, 1.3][S.koloss] }); welche(S.nr); }
  }
  function welche(nr) { // nachladen, was als Nächstes kommt; was lange nicht mehr kommt, geht von der Karte
    if (!gl) return; for (let i = 0; i <= 1; i += 1) { for (const n of figurBilder((nr + i) % 3)) lade(n); lade(himmelName(nr + i)); } lade("teile"); if (nr % 3 >= 0) { lade("tentakel"); lade("prisma"); }
    for (const [n, t] of TX) if (n.startsWith("himmel-") && n !== himmelName(0) && n !== himmelName(nr) && n !== himmelName(nr + 1) && n !== himmelName(Math.max(0, nr - 1))) { gl.deleteTexture(t); TX.delete(n); }
  }
  function abgleichen(S) { // nach einem Sprung (Zuschauen): die Bilder auf den Stand bringen
    if (!S) return; alleWeg(); tentakel.clear(); brandLeer = true; for (let i = 0; i < 5; i += 1) { const heil = S.kerne[i].heil; bruch[i] = heil ? 0 : 74; hitze[i] = 0; blende[i] = kern.art(S).zu && heil && i < 4 ? 1 : 0; } schaden = zielSchaden = 0.1 * (4 - S.heil); poseNeu(); for (const t of S.tentakel) tentakelNeu(S, t, 1); welche(S.nr);
  }

  // --- Tentakel: ein Strang aus 40 Gliedern, jedes hängt dem vorigen nach ------
  const armF = new Float32Array(ARM_N * 2 * 6), armP = Array.from({ length: ARM_N }, () => [0, 0]);
  function tentakelNeu(S, t, da = 0) { const [x] = kern.kernOrt(S, t.kern), s = x < 940 ? -1 : x > 980 ? 1 : zufaellig() < 0.5 ? -1 : 1; tentakel.set(t.nr, { t, s, da, hieb: 0, weg: 0, seed: zufaellig() * 9, kern: t.kern }); if (!da) { ton("goliath.tentakel", { laut: 0.8, wo: s * 0.4 }); const y = linie(S) + 20, xx = wurzel(S, t.kern, s); film({ art: A.SAEULE, x: xx, y: y - 120, r: 190, n: 16, d: 1.2, l: "vorn", f: [0.5, 0.6, 0.7], a: 0.85 }); film({ art: A.STAUB, x: xx, y, r: 150, r2: 260, n: 13, d: 1.3, l: "vorn", f: farbe(S).staub[runde2(S)], a: 0.5 }); beben(6); } }
  const wurzel = (S, k, s) => { const [x] = kern.kernOrt(S, k); return k < 2 ? x + s * 70 : 960 + s * 240; };
  function strang(x0, y0, x1, y1, bauch, dicke, zeit, locke) { // Kurve von der Wurzel zur Spitze
    const n = ARM_N; for (let i = 0; i < n; i += 1) { const u = i / (n - 1), q = 1 - u, cx = x0 + bauch, cy = y0 + (y1 - y0) * 0.62, dx = x1 + bauch * 0.75, dy = y1 + (y0 - y1) * 0.18; let x = q * q * q * x0 + 3 * q * q * u * cx + 3 * q * u * u * dx + u * u * u * x1, y = q * q * q * y0 + 3 * q * q * u * cy + 3 * q * u * u * dy + u * u * u * y1; const w = Math.sin(zeit * 2.1 - u * 7) * 17 * u * (1.2 - u) * 2; x += w; const l = u * u * locke; x += Math.cos(u * 9 + zeit) * l; y += Math.sin(u * 9 + zeit) * l * 0.6; armP[i][0] = x; armP[i][1] = y; }
    for (let i = 0; i < n; i += 1) { const u = i / (n - 1), a = armP[Math.max(0, i - 1)], b = armP[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, h = dicke * (1 - 0.1 * u), o = i * 12; for (let k = 0; k < 2; k += 1) { const s = k ? 1 : -1, p = o + k * 6; armF[p] = armP[i][0] + nx * h * s; armF[p + 1] = armP[i][1] + ny * h * s; armF[p + 2] = 0.2 + 0.79 * u; armF[p + 3] = k ? 1 : 0; armF[p + 4] = nx; armF[p + 5] = ny; } }
  }
  function zeichneStrang(hell, dunst, S) {
    nimm("arm"); u4("uK", ...KK); bild("uT", 0, TX.get("tentakel")); lichterSetzen(); u4("uS", hell, 0.55 + 0.25 * Math.sin(state.zeit * 2.4), dunst, linie(S) + 14); u3("uDf", farbe(S).dunst[runde2(S)]); gl.bindVertexArray(armVao); gl.bindBuffer(gl.ARRAY_BUFFER, armBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, armF); gl.drawArrays(gl.TRIANGLE_STRIP, 0, ARM_N * 2);
  }
  function zeichneArme(S, vorne) {
    if (S.koloss !== 1 || !TX.has("tentakel")) return; const y0 = linie(S) + 40, t = state.zeit, hoch = kl((S.wy - 940) / 500), m = misch(1, 1.35, hoch); let steht = S.phase === "auf" ? sanft(0.35, 1, S.seit / K.AUF) : S.phase === "fall" ? 1 - sanft(20, 90, S.seit) : 1; if (!steht) return;
    if (!vorne) { for (let i = 0; i < 4; i += 1) { const s = i % 2 ? 1 : -1, x = 960 + s * (330 + 130 * (i >> 1)) * m; strang(x, y0, x + s * (40 + 60 * Math.sin(t * 0.6 + i * 2)) * m, y0 - (250 + 70 * (i >> 1) + 34 * Math.sin(t * 0.8 + i)) * m * steht, s * -60 * Math.sin(t * 0.5 + i * 1.7) * m, (34 - 7 * (i >> 1)) * m, t * 0.8 + i * 3, 40 * m); zeichneStrang(0.8, 0.34 + 0.12 * (i >> 1), S); } return; }
    for (const [nr, T] of tentakel) {
      const [kx, ky] = kernSicht(S, T.kern), da = sanft(0, 1, T.da), x0 = wurzel(S, T.kern, T.s), h = T.hieb, wippe = Math.sin(t * 1.6 + T.seed), schwung = h > 0.55 ? (h - 0.55) / 0.45 : 0, zieh = h > 0 && h <= 0.55 ? h / 0.55 : 0;
      const x1 = kx + T.s * (64 + 16 * wippe) * m - T.s * 150 * schwung * m - T.s * -30 * zieh, y1 = misch(y0 + 30, ky + (36 + 14 * Math.sin(t * 1.3 + T.seed)) * m - 60 * schwung, da) + (T.weg ? T.weg * T.weg * 900 : 0); strang(x0 + (T.weg ? T.s * T.weg * 120 : 0), y0 + (T.weg ? T.weg * 300 : 0), x1 + (T.weg ? T.s * T.weg * 320 : 0), y1, T.s * (150 + 30 * wippe - 110 * schwung) * m, 44 * m, t + T.seed, (34 + 20 * zieh) * m * da); zeichneStrang(1.15, 0.02, S);
    }
  }
  function tentakelTakt(dt, S) {
    for (const [nr, T] of tentakel) { T.da = Math.min(1, T.da + dt / 0.55); T.hieb = Math.max(0, T.hieb - dt / 0.42); if (T.weg) { T.weg += dt; if (T.weg > 1.1) tentakel.delete(nr); } else if (!S.tentakel.some((q) => q.nr === nr)) T.weg = 0.001; }
  }

  // --- Der Zusammenbruch -------------------------------------------------------
  let fallNr = 0, fahne = null;
  function fallTakt(S) {
    if (S.phase !== "fall") return; const t = S.seit, k = S.koloss, f = farbe(S), r2 = runde2(S), L = platz(k), hauch = () => { const h = (r2 ? 0.5 : 0.8) + (r2 ? 0.75 : 0.28) * zufaellig(); return f.staub[r2].map((v) => v * h); }, einmal = (n, wann, tu) => { if (fallNr === n && t >= wann) { fallNr += 1; tu(); } };
    const stelle = () => { const l = k === 2 ? [wirr(120), 150 + zufaellig() * 500] : k ? [wirr(200) * 0.8, 60 + zufaellig() * 560] : [wirr(150), 60 + zufaellig() * 520], q = knochen(k, l[0], l[1], 0.8, pose.P); return [960 + pose.P[0] + q[0] * L.m, L.y0 + pose.P[1] + q[1] * L.m]; };
    if (t < 150 && state.zeit - (S.knallSeit || 0) > (k === 2 ? 0.16 : 0.13) && (k !== 2 || t < 66)) { S.knallSeit = state.zeit; const [x, y] = stelle(); if (k === 2) { teil({ art: A.STERN, x, y, r: 220, r2: 40, d: 0.3, f: [0.8, 0.95, 1] }); funken(x, y, 10, 380, [1, 0.8, 0.95]); licht(x, y, 320, [0.8, 0.95, 1], 1.6, 0.3); ton("goliath.riss", { laut: 0.5, hoehe: 0.8 + zufaellig() * 0.5 }); } else { knall(x, y, 90 + 90 * zufaellig(), S, { n: 10 }); if (zufaellig() < 0.5) wegbrechen(x, y, k, 2, 0.9); ton("goliath.explosion", { laut: 0.45 + 0.3 * zufaellig(), hoehe: 0.8 + zufaellig() * 0.4, wo: wo(x) }, 90); } beben(10); }
    if (k === 0) {
      einmal(0, 2, () => ton("goliath.sterben", { laut: 1 })); einmal(1, 44, () => { ton("goliath.kreischen", { laut: 0.7, wo: -0.5 }); beben(14); }); einmal(2, 70, () => { ton("goliath.kreischen", { laut: 0.7, wo: 0.5, hoehe: 0.9 }); beben(14); });
      einmal(3, 104, () => { ton("goliath.einsturz", { laut: 1 }); beben(34); kids()?.vibrate?.([60, 40, 120]); for (let i = 0; i < 9; i += 1) film({ art: A.STAUB, x: 960 + (i - 4) * 150 + wirr(50), y: linie(S) + 50 + 34 * Math.abs(i - 4) + wirr(40), r: 250 + 90 * zufaellig(), r2: 520 + 260 * zufaellig(), n: 13, b0: 26 * Math.floor(zufaellig() * 2) + 2 * zufaellig(), w: wirr(0.45), d: 1.9 + 0.5 * zufaellig(), l: "vorn", f: hauch(), a: 0.95 }); });
      einmal(4, 128, () => { for (let i = 0; i < 5; i += 1) film({ art: A.STAUB, x: 960 + (i - 2) * 330 + wirr(90), y: S.wy - 40 + wirr(60), r: 380, r2: 860 + 260 * zufaellig(), n: 13, b0: 3 * zufaellig(), w: wirr(0.5), d: 1.8 + 0.3 * zufaellig(), l: "vorn", f: hauch(), a: 0.95 }); if (r2 && Math.floor(S.nr / 3) === 1) fahne = { t: 0 }; });
    } else if (k === 1) {
      einmal(0, 2, () => ton("goliath.sterben", { laut: 1, hoehe: 0.72 })); for (const [i, w] of [[1, 18], [2, 40], [3, 60]]) einmal(i, w, () => { const [x, y] = stelle(); ton("goliath.donner", { laut: 0.9, hoehe: 0.9 + 0.1 * i }); blitze.push({ x0: x + wirr(300), y0: view.y0 - 40, x1: x, y1: y, t: 0, d: 0.34, s: zufaellig() * 9 }); kamera.wetter = 0.5; knall(x, y, 170, S); beben(18); });
      einmal(4, 108, () => { ton("goliath.einsturz", { laut: 1, hoehe: 0.8 }); ton("goliath.platsch", { laut: 1, hoehe: 0.6 }); beben(34); kids()?.vibrate?.([60, 40, 120]); for (let i = 0; i < 9; i += 1) { film({ art: A.SAEULE, x: 960 - 90 + (i - 4) * 130, y: linie(S) - 170, r: 300 + 60 * zufaellig(), n: 16, d: 1.6, l: "vorn", f: r2 ? [0.9, 0.5, 0.42] : [0.72, 0.86, 0.98], a: 0.95 }); film({ art: A.STAUB, x: 960 + (i - 4) * 190, y: linie(S) + 60, r: 260, r2: 640, n: 13, d: 1.9, l: "vorn", f: f.staub[r2], a: 0.85 }); } });
      einmal(5, 160, () => { if (!ruhig()) kamera.tropfen = 1; ton("goliath.welle", { laut: 0.9 }); });
    } else {
      einmal(0, 2, () => ton("goliath.sterben", { laut: 0.9, hoehe: 1.6 })); einmal(1, 68, () => { ton("goliath.zersplittern", { laut: 1 }); kids()?.vibrate?.([50, 30, 120]); beben(30); welle(960, L.y0 + 420 * L.m, 2, 0.6); if (!ruhig()) { kamera.blitz = 0.4; kamera.saum = 0.015; } scherben.push({ k: 2, x: 0, y: 330, t: 0, d: 2.6, wucht: 1.25, P: Float32Array.from(pose.P), saat: 5, ganz: true }); wegbrechen(960, L.y0 + 330 * L.m, 2, 26, 0.9); for (let i = 0; i < 5; i += 1) funken(960 + wirr(160), L.y0 + zufaellig() * 800 * L.m, 16, 700, [1, 0.7, 0.95], { d: 1.4 }); });
    }
  }
  const blitze = [];

  // --- Das Ende: Die Kugel schlägt beim Wächter ein ----------------------------
  function schluss(S, e) {
    if (state.demo) return; state.endet = state.zeit || 1e-3; state.grund = e.grund; zieht = null; const x = e.kugel ? e.kugel.x : S.wx, y = S.wy; if (state.stumm) return; if (state.phase === "spiel") { clearStep(); stepTimer = window.setTimeout(finish, ENDE_MS); }
    ton("goliath.ende", { laut: 1 }); kids()?.vibrate?.([80, 60, 160]); beben(34); welle(x, y, 1.3, 0.7); if (!ruhig()) { kamera.blitz = 0.35; kamera.saum = 0.015; } film({ art: A.STAUB, x, y: y + 90, r: 260, r2: 560, n: 13, d: 1.7, l: "vorn", f: farbe(S).staub[runde2(S)], a: 0.7 }); film({ art: A.FEUER, x, y: y - 30, r: 400, b0: 2, n: 24, d: 1.35, l: "vorn", farbig: S.koloss === 2 ? 0.75 : 0, f: farbe(S).kugel }); rauch(x, y - 60, 7, 90, [0.17, 0.16, 0.17], { a: 0.6, d: 2.6, vy: -60, l: "vorn" }); funken(x, y, 60, 900, farbe(S).glut, { d: 1.2 }); licht(x, y, 640, farbe(S).kugel, 1.6, 1.0); stoss("nah", 500);
  }

  const ahnen = { k: 0, nr: 0, t: 0, da: 0, augen: 0, blitz: 0, laut: -1 }; let grollen = 0;

  // --- Ein Bild lang alles weiterbewegen ---------------------------------------
  function bilderTakt(dt, S) {
    const zeitlupe = S.halt > 0 ? 0.12 : 1, d = dt * zeitlupe, t = state.zeit;
    kamera.x = (ruhig() ? 4 : 15) * Math.sin(t * 0.23) + 8 * pose.blick; kamera.y = (ruhig() ? 2 : 8) * Math.sin(t * 0.31 + 1); kamera.beben *= Math.exp(-dt * 5.2); if (kamera.beben < 0.1) kamera.beben = 0; kamera.zoom += (1 - kamera.zoom) * Math.min(1, dt * 6); kamera.blitz = Math.max(0, kamera.blitz - dt * 1.7); kamera.saum = Math.max(0, kamera.saum - dt * 0.06); kamera.tropfen = Math.max(0, kamera.tropfen - dt * 0.45); kamera.wetter = Math.max(0, kamera.wetter - dt * 2.2); kamera.wellen = Math.max(0, (kamera.wellen || 0) - dt * 0.7);
    kamera.grau += ((state.endet ? 0.55 : 0) - kamera.grau) * Math.min(1, dt * 1.6);
    const rest = kern.fallDauer(S) - S.seit, soll = S.phase === "fall" ? 1 - sanft(5, 54, rest) : S.phase === "auf" && S.nr ? 1 - sanft(3, S.koloss === 2 ? 44 : 60, S.seit) : 0; kamera.nebel = bilderDa(S) ? soll : Math.max(soll, 0.8); // fehlt noch ein Bild, bleibt die Kugel doch zu sehen
    // Im Dunst ahnt man schon den nächsten: ein Grollen, ein Wetterleuchten hinter seinem Umriss, die Augen
    const N = ahnen; N.da = 0; if (S.phase === "fall" && rest < 58) { N.k = (S.koloss + 1) % 3; N.nr = S.nr + 1; N.t = VORHER - rest; N.da = sanft(56, 26, rest); N.augen = sanft(34, 14, rest); if (rest < 46 && N.laut !== S.nr) { N.laut = S.nr; ton("goliath.bruellen", { laut: 0.5, hoehe: [0.7, 0.55, 1.15][N.k] }); } } else if (S.phase === "auf" && S.nr && S.seit < 62) { N.k = S.koloss; N.nr = S.nr; N.t = VORHER + S.seit; N.da = N.k === 2 ? 1 - sanft(4, 40, S.seit) : 1; N.augen = 1 - sanft(20, 58, S.seit); }
    N.blitz = ruhig() || !N.da ? 0 : N.t < VORHER - 24 ? 0 : 0.95 * Math.exp(-(N.t - VORHER + 24) / 13);
    if (S.koloss === 1 && !state.demo && S.phase !== "fall" && zufaellig() < dt * 0.16 && !kamera.wetter && !ruhig()) { kamera.wetter = 0.34; const x = view.x0 + view.w * zufaellig(); blitze.push({ x0: x, y0: view.y0 - 40, x1: x + wirr(200), y1: horizont(S) - 10, t: 0, d: 0.3, s: zufaellig() * 9, fern: true }); ton("goliath.donner", { laut: 0.25 + 0.2 * zufaellig(), hoehe: 0.8 + 0.3 * zufaellig() }, 900); }
    for (let i = teilchen.length - 1; i >= 0; i -= 1) { const p = teilchen[i]; p.t += d; if (p.t >= p.d) { teilchen.splice(i, 1); continue; } p.vy += p.g * d; const b = Math.exp(-p.brems * d); p.vx *= b; p.vy *= b; p.x += p.vx * d; p.y += p.vy * d; p.w += p.vw * d; }
    for (let i = filme.length - 1; i >= 0; i -= 1) { const p = filme[i]; p.t += d; if (p.t >= p.d) filme.splice(i, 1); }
    for (let i = brocken.length - 1; i >= 0; i -= 1) { const p = brocken[i]; p.t += d; p.vy += p.g * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.w += p.vw * d; p.kipp += p.vk * d; if (p.z > 1120 || p.y > view.y0 + view.h + 500 || p.t > 3) brocken.splice(i, 1); }
    for (let i = lichter.length - 1; i >= 0; i -= 1) { lichter[i].t += d; if (lichter[i].t >= lichter[i].d) lichter.splice(i, 1); }
    for (let i = wellen.length - 1; i >= 0; i -= 1) { const w = wellen[i]; w.r += w.v * d; w.st *= Math.exp(-d * 3.4); if (w.st < 0.02) wellen.splice(i, 1); }
    for (let i = scherben.length - 1; i >= 0; i -= 1) { const q = scherben[i]; if (q.zurueck) { q.t -= d * 1.05; if (q.t <= 0) scherben.splice(i, 1); } else { q.t += d; if (q.t >= q.d) scherben.splice(i, 1); } }
    for (let i = tote.length - 1; i >= 0; i -= 1) { tote[i].t += dt; if (tote[i].t > 0.3) tote.splice(i, 1); }
    for (let i = blitze.length - 1; i >= 0; i -= 1) { blitze[i].t += dt; if (blitze[i].t > blitze[i].d) blitze.splice(i, 1); }
    // Kerne: offen oder zu, glühend oder dunkel, aufgebrochen
    const Q = kern.art(S); zielSchaden = S.phase === "fall" ? 0.5 + 0.5 * sanft(0, 80, S.seit) : 0.075 * (4 - S.heil) + (S.phase === "strahl" ? 0.1 + 0.25 * S.strahl.glut : 0); schaden += (zielSchaden - schaden) * Math.min(1, d * 5);
    for (let i = 0; i < 5; i += 1) {
      const C = S.kerne[i], L = S.lader.find((q) => q.kern === i); let g = 0.94 + 0.12 * Math.sin(t * 2.3 + i * 1.7); if (L) { const u = kl(L.ab / Math.max(1, L.dauer)); g = 1 + 1.9 * u * u + 0.25 * Math.sin(t * (14 + 22 * u)) * u; } if (S.zeit - C.seit < 14 && C.heil) g += 1.5; if (i === zielKern && C.heil) g += 1.1 + 0.5 * Math.sin(t * 9); g += grimm * (0.55 + 0.3 * Math.sin(t * (5 + 6 * grimm))); if (i === 4) g = S.phase === "strahl" ? (S.strahl.an ? 1.25 + 0.15 * Math.sin(t * 40) : 0.4 + 1.1 * sanft(0, K.SAMMELN, S.strahl.t)) : 0.32; if (S.phase === "auf" && S.nr) g *= sanft(0.55, 0.95, S.seit / K.AUF);
      glut[i] += (g - glut[i]) * Math.min(1, d * 16); hitze[i] = Math.max(0, hitze[i] - d * 0.42); const z = C.heil ? 0 : 76; bruch[i] += (z - bruch[i]) * Math.min(1, d * 26); const zu = i < 4 && Q.zu && C.heil && !kern.offen(S, i) ? 1 : 0; const vor = blende[i]; blende[i] += (zu - blende[i]) * Math.min(1, d * 13); if (vor < 0.5 && blende[i] >= 0.5 && S.phase === "kampf") ton("goliath.blende", { laut: 0.3, wo: wo(kern.kernOrt(S, i)[0]) }, 120);
    }
    tentakelTakt(d, S); fallTakt(S); if (fahne) { fahne.t += dt; if (fahne.t > 3.1) fahne = null; }
    // Gereizt raucht und knistert er
    if (grimm > 0.35 && S.phase === "kampf" && zufaellig() < d * 16 * grimm) { const k = S.koloss, l = zufaellig() < 0.5 ? -1 : 1, [x, y] = ortSicht(k, 328.5 + l * [66, 118, 84][k], [168, 300, 250][k], 0.5); if (k === 0) rauch(x, y, 1, 40, [0.62, 0.55, 0.52], { a: 0.42, d: 1.3, vx: l * 120, vy: -170, v: 30 }); else funken(x, y, 4, 260, farbe(S).glut, { l: "mitte", d: 0.5 }); }
    // Rauch aus den Wunden, Glut in der Luft
    if (S.phase !== "auf") for (let i = 0; i < 5; i += 1) if (!S.kerne[i].heil && zufaellig() < d * 5) { const [x, y] = kernSicht(S, i), k = S.koloss; if (k === 0) rauch(x + wirr(20), y, 1, 34, [0.17, 0.15, 0.15], { a: 0.5, d: 2.4, vy: -80, vx: 18, v: 14 }); else if (k === 1) funken(x + wirr(20), y, 2, 160, [0.4, 0.9, 1], { l: "mitte", d: 0.4 }); else teil({ art: A.FUNKE, x: x + wirr(24), y, vx: wirr(30), vy: 60, g: 160, d: 0.9, r: 3, f: [0.8, 0.95, 1], l: "mitte" }); }
    if (S.koloss === 0 && zufaellig() < d * 7) teil({ x: view.x0 + view.w * zufaellig(), y: view.y0 + view.h * (0.3 + 0.7 * zufaellig()), vx: 40 + wirr(20), vy: -26 + wirr(14), d: 3, r: 5 + 5 * zufaellig(), a: 0.5, f: runde2(S) ? [0.4, 0.8, 0.7] : [1, 0.75, 0.45], l: "vorn" });
    if (S.koloss === 2 && zufaellig() < d * 6) teil({ art: A.STERN, x: view.x0 + view.w * zufaellig(), y: view.y0 + view.h * zufaellig(), d: 0.9, r: 26 + 40 * zufaellig(), a: 0.6, f: [0.9, 0.95, 1], l: "vorn", puls: true });
    // Schweif der Kugeln
    for (const q of S.kugeln) { if (S.halt) continue; const [x, y, r] = kugelSicht(S, q), f = farbe(S).kugel; q.spur = (q.spur || 0) + dt * 62; while (q.spur > 1) { q.spur -= 1; teil({ x: x + wirr(r * 0.35), y: y + wirr(r * 0.35), vx: wirr(18), vy: wirr(18) - 12, d: 0.32 + 0.2 * zufaellig(), r: r * (1.1 + 0.4 * zufaellig()), r2: r * 0.2, a: 0.5, f: q.art === "rueck" ? [misch(f[0], LICHT[0], 0.5), misch(f[1], LICHT[1], 0.5), misch(f[2], LICHT[2], 0.5)] : f }); if (zufaellig() < 0.4) funken(x, y, 1, 90, f, { g: 160, r: 2.4 }); if (S.koloss === 0 && q.art === "hin" && zufaellig() < 0.3) rauch(x, y, 1, r * 0.55, [0.22, 0.17, 0.15], { a: 0.35, d: 0.9, l: "vorn", vy: -20, v: 20 }); } }
  }
  function bilderDa(S) { return figurBilder(S.koloss).every((n) => TX.has(n)) && (TX.has(himmelName(S.nr)) || himmelErsatz(S)); }
  const himmelErsatz = (S) => { for (const n of [himmelName(S.nr, !view.hoch), himmelName(S.koloss), himmelName(S.koloss, !view.hoch)]) if (TX.has(n)) return n; return ""; };
  function kugelSicht(S, q) { // die Kugel kommt aus dem Kern, wo er gerade ist, nicht aus seiner Ruhelage
    if (q.art === "hin") { const g = kl(q.g); if (q.schlag || !g && !q.t) return [q.x, q.y, q.r]; const [kx, ky] = kern.kernOrt(S, q.von), [sx, sy] = kernSicht(S, q.von), w = 1 - sanft(0, 0.55, g); return [q.x + (sx - kx) * w, q.y + (sy - ky) * w, q.r]; }
    if (q.kern >= 0) { const [kx, ky] = kern.kernOrt(S, q.kern), [sx, sy] = kernSicht(S, q.kern), w = sanft(0.3, 1, q.t / q.T); return [q.x + (sx - kx) * w, q.y + (sy - ky) * w, q.r]; } return [q.x, q.y, q.r];
  }

  // ---------------------------------------------------------------------------
  // Der Finger: Die Linie liegt genau darunter
  // ---------------------------------------------------------------------------
  let zieht = null;             // { id, x0, y0, x, y, seit }
  const zurWelt = (cx, cy) => [view.x0 + cx / view.p, view.y0 + cy / view.p];
  const laenge = (z) => Math.hypot(z.x - z.x0, z.y - z.y0);
  function griffAn(id, cx, cy) {
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    if (zieht) loslassen(); const [x, y] = kern.imFeld(state.S, ...zurWelt(cx, cy)); zieht = { id, x0: x, y0: y, x, y, seit: state.zeit };
  }
  function griffZug(id, cx, cy) {
    if (!zieht || zieht.id !== id || !state.S) return; const [x, y] = kern.imFeld(state.S, ...zurWelt(cx, cy)); zieht.x = x; zieht.y = y; nachziehen();
  }
  // Wird die Linie länger als erlaubt, kommt ihr Anfang nach wie ein Seil.
  function nachziehen() {
    const z = zieht, l = laenge(z); if (l > K.LANG) { const q = (l - K.LANG) / l; z.x0 += (z.x - z.x0) * q; z.y0 += (z.y - z.y0) * q; }
  }
  function linieVon(z) { // auch ein kurzer Strich gilt – er wird auf die kürzeste Länge gestreckt
    let { x0, y0, x, y } = z; const l = Math.hypot(x - x0, y - y0); if (l < K.KURZ + 4 && l > 7) { const mx = (x + x0) / 2, my = (y + y0) / 2, q = (K.KURZ + 4) / l / 2; [x0, y0, x, y] = [mx - (x - x0) * q, my - (y - y0) * q, mx + (x - x0) * q, my + (y - y0) * q]; } 
    // Unter dem Strahl gleitet sie ihm auf ihrer eigenen Achse nach: Der Finger neigt, gedeckt bleibt er von selbst.
    const S = state.S, B = S && S.phase === "strahl" ? S.strahl : null, n = Math.hypot(x - x0, y - y0); if (B && n > K.KURZ) {
      const [kx, ky] = kern.kernOrt(S, 4), dx = (x - x0) / n, dy = (y - y0) / n, sx = B.x - kx, sy = S.wy - ky, q = dx * sy - dy * sx; if (Math.abs(q) > 80) { const u = ((kx - x0) * sy - (ky - y0) * sx) / q, rand = Math.min(46, n * 0.3), weg = u < rand ? u - rand : u > n - rand ? u - (n - rand) : 0; x0 += dx * weg; y0 += dy * weg; x += dx * weg; y += dy * weg; }
    }
    return { x1: x0, y1: y0, x2: x, y2: y };
  }
  function loslassen() { const z = zieht; zieht = null; if (!z || !state.S || laenge(z) < 14) return; handle(TU.LINIE, kern.einpacken(state.S, linieVon(z))); }
  function griffAus(id) { if (zieht && zieht.id === id) loslassen(); }
  // In jedem Schritt: Erreicht eine Kugel die Linie unter dem Finger, gilt sie jetzt.
  function fingerTakt(S) {
    if (!zieht || state.phase !== "spiel" || S.aus) return; const l = linieVon(zieht);
    if (S.phase === "strahl") { if (laenge(zieht) > K.KURZ && S.tick - state.letzterZug >= 7) { const p = kern.einpacken(S, linieVon(zieht)); if (!S.halte || p !== zieht.p) { zieht.p = p; handle(TU.HALTEN, p); } } return; }
    if (laenge(zieht) >= 14 && kern.gleich(S, l)) { handle(TU.LINIE, kern.einpacken(S, l)); zieht.x0 = zieht.x; zieht.y0 = zieht.y; }
  }

  /*
   * Aufgezeichnet werden die Linien, nicht die Finger. Ein Zug ist
   *   a   Schritt × 4096 + laufende Nummer
   *   c   Art × 2^34 + die gepackte Linie (kern.einpacken); beim ersten Zug
   *       statt der Linie die Höhe des Wächters, denn hoch und quer stehen
   *       die Kerne anders
   *   b   im Multiplayer der Zug davor (Code × 1024 + Schritte seither): Dort
   *       werden Züge, die innert 40 ms kommen, zu einem. Sonst null.
   *   p   die Punkte bis dahin
   */
  const ARTEN = 2 ** 34;
  function meldeZug(art, p) {
    if (state.phase !== "spiel" || state.stumm) return; const S = state.S, T = S.tick, code = art * ARTEN + p, v = state.zugVor;
    const ort = { a: T * 4096 + state.zugNr, b: v && T - v.tick < 1024 ? v.code * 1024 + T - v.tick : 0, c: code }; state.zugVor = { tick: T, code }; state.zugNr += 1; state.letzterZug = T; aufnahme?.zug(S.punkte, { ...ort, b: 0 });
    const live = window.LernappLiveSpiel; if (shell?.live && live?.zug && live.gestartet?.()) live.zug(S.punkte, ort);
  }
  function nachTat(S) { ereignisse(S); if (S.punkte !== state.punkte && !state.demo) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || !state.S) return false; const ok = kern.tu(state.S, art, p); if (ok) meldeZug(art, p); nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const KK = [0, 0, 0, 0], sicht = { x0: 0, y0: 0, w: 1, h: 1 };
  const LF = new Float32Array(24), LC = new Float32Array(18), liKand = [];
  function lichtDazu(x, y, r, i, f) { if (i > 0.02) liKand.push([x, y, r, i, f]); }
  function lichterSammeln(S) {
    liKand.length = 0; const f = farbe(S); for (const l of lichter) { const u = 1 - l.t / l.d; lichtDazu(l.x, l.y, l.r, l.i * u * u, l.f); }
    for (const q of S.kugeln) { const [x, y, r] = kugelSicht(S, q); lichtDazu(x, y, 170 + r * 9, 1.15, f.kugel); }
    for (const l of S.linien) lichtDazu((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, 300, 0.55, LICHT);
    if (zieht && laenge(zieht) > 14) lichtDazu(zieht.x, zieht.y, 300, 0.6, LICHT);
    if (S.phase === "strahl" && S.strahl) { const B = S.strahl, u = sanft(0, K.SAMMELN, B.t), [x, y] = kernSicht(S, 4); lichtDazu(x, y, 620, u * 0.8, f.kern); if (B.an) { const T = B.block; lichtDazu(T ? T.x : B.x, T ? T.y : S.wy, 460, 1.7, f.kern); if (T && strahlEnde.an) lichtDazu(strahlEnde.x, strahlEnde.y, 320, 1.2, f.kern); } }
    if (kamera.wetter > 0) lichtDazu(960 + 500 * Math.sin(state.zeit * 3), view.y0 + 60, 1500, kamera.wetter * 2.4, [0.7, 0.85, 1]);
    for (let i = 0; i < 5; i += 1) if (glut[i] > 1.35 && S.kerne[i].heil) { const [x, y] = kernSicht(S, i); lichtDazu(x, y, 260, (glut[i] - 1) * 0.7, f.kern); }
    liKand.sort((a, b) => b[3] * b[2] - a[3] * a[2]); LF.fill(0); LC.fill(0); for (let i = 0; i < 6; i += 1) { const l = liKand[i]; if (!l) { LF[i * 4 + 2] = 1; continue; } LF[i * 4] = l[0]; LF[i * 4 + 1] = l[1]; LF[i * 4 + 2] = l[2]; LF[i * 4 + 3] = l[3]; LC[i * 3] = l[4][0]; LC[i * 3 + 1] = l[4][1]; LC[i * 3 + 2] = l[4][2]; }
  }
  function lichterSetzen() { if (P.u.uL) gl.uniform4fv(P.u.uL, LF); if (P.u.uLf) gl.uniform3fv(P.u.uLf, LC); }

  // Wo das Himmelsbild liegt: deckt den Ausschnitt, der Horizont möglichst auf der gewünschten Höhe
  const HORIZONT = { "titan-quer": 0.7, "titan-hoch": 0.58, "leviathan-quer": 0.68, "leviathan-hoch": 0.52, "koenigin-quer": 0.495, "koenigin-hoch": 0.61, "titan2-quer": 0.7, "titan2-hoch": 0.58, "leviathan2-quer": 0.68, "leviathan2-hoch": 0.52, "koenigin2-quer": 0.5, "koenigin2-hoch": 0.62 };
  const hOrt = { name: "", x: 0, y: 0, w: 1, h: 1, v: 0.6 };
  function himmelOrt(S) {
    const name = TX.has(himmelName(S.nr)) ? himmelName(S.nr) : himmelErsatz(S); hOrt.name = name; if (!name) return hOrt; const hoch = name.endsWith("hoch"), v = hoch ? 0.5583 : 2.357, luft = 56, h = Math.max(view.h + luft, (view.w + luft) / v) * (hoch ? 1 : S.koloss === 2 ? 1.22 : 1.02), w = h * v, H = HORIZONT[name.slice(7)] || 0.6, soll = view.hoch ? view.y0 + view.h * 0.6 : S.koloss === 2 ? 640 : 735;
    hOrt.v = H; hOrt.w = w; hOrt.h = h; hOrt.x = 960 - w / 2 + kamera.x * 0.35; hOrt.y = kl(soll - H * h, view.y0 + view.h - h + luft / 2, view.y0 - luft / 2) + kamera.y * 0.35; return hOrt;
  }
  function maleHimmel(S, vorn) {
    const O = hOrt; if (!O.name) return; nimm("himmel"); bild("uT", 0, TX.get(O.name)); bild("uNo", 1, TX.get("rausch")); u4("uA", sicht.x0, sicht.y0, sicht.w, sicht.h); u4("uB", O.x, O.y, O.w, O.h); u4("uC", O.v, linie(S), S.koloss, vorn ? 1 : 0); u4("uD", state.zeit, kamera.wetter * 0.55, O.name.includes("2-") ? 1 : 0, kamera.wellen || 0);
    const gischt = S.phase === "auf" ? 1 - S.seit / K.AUF : S.phase === "fall" ? 1 : 0.25; u4("uTa", 960 + pose.P[0], 150 * platz(S.koloss).m, gischt, 0); lichterSetzen(); voll();
  }
  function maleFigur(S, teil, spiegel) {
    const k = S.koloss, F = kern.KOLOSSE[k], L = platz(k), f = farbe(S), r2 = runde2(S), [h, x, n] = figurBilder(k); if (!TX.has(h) || !TX.has(n)) return;
    nimm("figur"); ui("uArt", k); ui("uTeil", teil); u4("uK", ...KK); u4("uF", L.m, L.y0, F.oben, spiegel || 0); gl.uniform4fv(P.u.uP, pose.P); bild("uH", 0, TX.get(h)); bild("uX", 1, TX.get(x) || TX.get(h)); bild("uN", 2, TX.get(n)); bild("uNo", 3, TX.get("rausch")); bild("uBr", 4, brandF.t);
    F.kerne.forEach(([px, py], i) => { ke[i * 4] = px - 328.5; ke[i * 4 + 1] = py - F.oben; ke[i * 4 + 2] = bruch[i] * [1, 0.86, 0.78][k]; ke[i * 4 + 3] = hitze[i]; kg[i * 4] = RADIUS[k][i]; kg[i * 4 + 1] = glut[i]; }); gl.uniform4fv(P.u.uKe, ke); gl.uniform4fv(P.u.uKg, kg);
    const da = S.phase === "auf" && S.nr ? 1 - sanft(0.2, 1, S.seit / K.AUF) : 0; u4("uS", schaden, state.zeit, [0.1, 0.05, 0.04][k] + 0.5 * da, S.halt > 1 && !ruhig() ? 0.14 : 0); u3("uDf", f.dunst[r2]); u3("uGl", f.glut); u3("uTon", f.ton[r2]); u1("uLinie", linie(S)); lichterSetzen();
    gl.bindVertexArray(netz.vao); gl.drawElements(gl.TRIANGLES, netz.n, gl.UNSIGNED_SHORT, 0);
  }
  const ke = new Float32Array(20), kg = new Float32Array(20);
  function maleScherben(S) {
    for (const q of scherben) {
      const [h, x, n] = figurBilder(q.k), L = platz(q.k), F = kern.KOLOSSE[q.k], u = q.t / q.d; if (!TX.has(h)) continue; nimm("scherbe"); u4("uK", ...KK); u4("uF", L.m, L.y0, F.oben, 0); ui("uArt", q.k); ui("uTeil", 0); gl.uniform4fv(P.u.uP, q.P); bild("uH", 0, TX.get(q.ganz && !q.zurueck ? x : h) || TX.get(h)); bild("uN", 1, TX.get(n));
      const z = q.ganz ? 46 : 23, sp = q.ganz ? Math.ceil(670 / z) : 7, n2 = q.ganz ? sp * Math.ceil(880 / z) : sp * sp; u4("uQ", q.x, q.y, q.zurueck ? q.t * q.t * 0.6 : q.t, z); u4("uR", sp, q.ganz ? 1 : 0, q.wucht, q.saat); u4("uS", 1.5 * (1 - u * 0.6), 0.35 * (1 - u), 0, q.zurueck ? 1 : 1 - sanft(0.72, 1, u)); u3("uGl", farbe(S).glut); gl.bindVertexArray(netzLeer); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n2);
    }
  }
  const verborgen = (S) => scherben.some((q) => q.ganz) || (S.koloss === 2 && S.phase === "fall" && S.seit >= 68);
  function maleDinge(name) {
    const L = listen[name]; if (!L.n) return; nimm("ding"); u4("uK", ...KK); u1("uZ", state.zeit); ["rausch", "fx-feuer", "fx-staub", "fx-stoss", "teile", "prisma", state.endet && state.zeit - state.endet > 0.07 && state.grund !== "zeit" ? "fels" : "waechter", "fahne"].forEach((n, i) => bild(["uNo", "uFe", "uSt", "uSo", "uTe", "uPr", "uWa", "uFa"][i], i, TX.get(n)));
    gl.bindVertexArray(dingVao); gl.bindBuffer(gl.ARRAY_BUFFER, dingBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.f, 0, L.n * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.n);
  }

  // --- Alles Kleine in die Listen ------------------------------------------------
  function strichDing(l, x1, y1, x2, y2, a, f, wob = 1, zeig = 1.05, dick = 58, zahl = 0) { const dx = (x2 - x1) / 2, dy = (y2 - y1) / 2, n = Math.hypot(dx, dy) || 1, q = 1 + 16 / n; setz(l, (x1 + x2) / 2, (y1 + y2) / 2, dx * q, dy * q, -dy / n * dick, dx / n * dick, A.LINIE, zahl, f, a, n * 2, wob, zeig); }
  const strahlEnde = { an: false, x: 0, y: 0, u: 0, v: 0, da: false, vu: 0, vv: 0 };
  const masken = {};
  function maskeBauen(k, b) { const c = document.createElement("canvas"); c.width = 66; c.height = 88; const q = c.getContext("2d", { willReadFrequently: true }); q.drawImage(b, 0, 0, 66, 88); const d = q.getImageData(0, 0, 66, 88).data, m = new Uint8Array(66 * 88); for (let i = 0; i < m.length; i += 1) m[i] = d[i * 4 + 3] > 120 ? 1 : 0; masken[k] = m; }
  function strahlRechnen(S) { // wohin der zurückgeworfene Strahl fällt: ein Bogen auf der Höhe des Auges
    const E = strahlEnde, T = S.strahl?.block; E.an = false; if (!T) { E.da = false; return; } const [kx, ky] = kern.kernOrt(S, 4), d = Math.hypot(kx - T.x, ky - T.y), k = S.koloss, L = platz(k), F = kern.KOLOSSE[k]; let x = T.x + T.rx * d, y = T.y + T.ry * d;
    if (T.voll) { const [sx, sy] = kernSicht(S, 4), w = 1 - Math.min(1, T.w / 10); x = misch(x, sx, 0.35 + 0.65 * w); y = misch(y, sy, 0.35 + 0.65 * w); }
    const u = ((x - 960 - pose.P[0]) / L.m + 328.5) / 657, v = ((y - L.y0 - pose.P[1]) / L.m + F.oben) / 880, m = masken[k]; const in1 = u > 0 && u < 1 && v > 0 && v < 1 && (!m || m[Math.floor(v * 88) * 66 + Math.floor(u * 66)]);
    if (!in1) { E.x = T.x + T.rx * 1700; E.y = T.y + T.ry * 1700; E.da = false; return; } E.an = true; E.x = x; E.y = y; E.vu = E.da ? E.u : u; E.vv = E.da ? E.v : v; E.u = u; E.v = v; E.da = true;
  }
  function brandMalen(dt, S) {
    if (brandLeer) { auf(brandF); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); brandLeer = false; brandRest = 0; if (!strahlEnde.an) return; }
    brandRest += dt * 95; const n = Math.floor(brandRest); const stempel = S.phase === "strahl" && strahlEnde.an && dt > 0; if (n < 1 && !stempel) return; auf(brandF); gl.enable(gl.BLEND);
    if (n > 0) { brandRest -= n; gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); nimm("flach"); u4("uC", n / 255, 0, 0, 0); voll(); gl.blendEquation(gl.FUNC_ADD); }
    if (stempel) { gl.blendFunc(gl.ONE, gl.ONE); nimm("brand"); u4("uC", 0.55, 0.2, 0, 0); for (let i = 1; i <= 5; i += 1) { u4("uQ", misch(strahlEnde.vu, strahlEnde.u, i / 5), misch(strahlEnde.vv, strahlEnde.v, i / 5), 8, Math.min(1, dt * 40)); voll(); } }
  }
  let brandRest = 0;
  function fuellen(S) {
    for (const k in listen) listen[k].n = 0; const t = state.zeit, k = S.koloss, f = farbe(S), L = platz(k), m = L.m, sichtbar = !verborgen(S);
    if (k === 1 && S.phase !== "auf") { // wo Tentakel aus dem Wasser steigen, schäumt es
      const y = linie(S) + 16, c = f.staub[runde2(S)], mm = misch(1, 1.35, kl((S.wy - 940) / 500)), schaum = (l, x, r, a, n) => { for (let i = 0; i < 2; i += 1) { const w = 5 * Math.sin(t * 1.7 + n + i * 2); setz(l, x + (i ? 1 : -1) * r * 0.35, y - r * 0.16 + w, r * (i ? -1 : 1), 0, 0, r * 0.62, A.STAUB, 9 + (t * 5 + n * 3 + i * 7) % 8, c, a); } };
      for (let i = 0; i < 4; i += 1) schaum("mitte", 960 + (i % 2 ? 1 : -1) * (330 + 130 * (i >> 1)) * mm, 62 * mm, S.phase === "fall" ? 0 : 0.45, i * 2.3);
      for (const T of tentakel.values()) if (!T.weg) schaum("vorn", wurzel(S, T.kern, T.s), 96 * mm, 0.75 * sanft(0, 1, T.da), T.seed);
    }
    // Der Wächter auf seinem Fels
    const wb = view.hoch ? 318 : 300, wh = wb * 844 / 900, schwebt = 4 * Math.sin(t * 0.9), hell = [0, 0, 0]; let nah = null; for (const q of S.kugeln) if (q.art === "hin") { const a = q.g * q.g * 0.8; hell[0] += f.kugel[0] * a; hell[1] += f.kugel[1] * a; hell[2] += f.kugel[2] * a; if (!nah || q.g > nah.g) nah = q; }
    if (S.phase === "strahl" && S.strahl?.an) { const a = S.strahl.block ? 0.8 : 1.6; hell[0] += f.kern[0] * a; hell[1] += f.kern[1] * a; hell[2] += f.kern[2] * a; } if (kamera.wetter) { hell[0] += kamera.wetter; hell[1] += kamera.wetter; hell[2] += kamera.wetter * 1.2; }
    const tonW = [[1, 1, 1], [0.8, 0.9, 1.05]][k === 1 || runde2(S) ? 1 : 0]; if (state.phase !== "ende" || true) setz("vorn", S.wx + 4, S.wy + 34 + schwebt, wb / 2, 0, 0, wh / 2, A.WAECHTER, 0, tonW, 1, ruhig() ? 0.3 : 1, ...hell);
    // Blenden vor den Kernen, Glut darüber
    if (sichtbar) for (let i = 0; i < 5; i += 1) {
      const C = S.kerne[i]; if (!C.heil) continue; const [x, y] = kernSicht(S, i), R = RADIUS[k][i] * m, g = glut[i];
      if (i < 4 && blende[i] > 0.02) { const w = pose.P[2] * 1; rund("kern", x, y, R * [1.34, 1.24, 1.75][k], A.BLENDE, k, [1.05, 1.02, 1], 1, 1 - blende[i], 0, w); }
      const o = i === 4 ? 1 : 1 - blende[i]; if (g > 0.6) rund("mitte", x, y, R * (2.2 + 1.5 * Math.max(0, g - 1)), A.GLOW, 0, f.kern, 0.5 * (0.35 + Math.max(0, g - 0.9)) * o, 0, 0);
    }
    // Die Augen brennen, wenn er gereizt ist
    if (sichtbar && grimm > 0.02) for (let l = 0; l < 4; l += 2) { const [x, y] = ortSicht(k, AUGEN[k][l], AUGEN[k][l + 1], 0.9), a = grimm * (0.85 + 0.15 * Math.sin(t * 17 + l)), c = k === 0 ? f.kern : f.glut; rund("mitte", x, y, (13 + 9 * grimm) * m, A.GLOW, 0, c, 1.5 * a, 0, 0); rund("mitte", x, y, 46 * grimm * m, A.GLOW, 0, c, 0.55 * a, 0, 0); rund("mitte", x, y, 40 * grimm * m, A.STERN, 0, c, 0.7 * a, 0, 0); }
    // Er holt aus: Licht strömt in den Kern
    if (sichtbar) for (const Q of S.lader) { const u = kl(Q.ab / Math.max(1, Q.dauer)), [x, y] = kernSicht(S, Q.kern), n = 12; for (let i = 0; i < n; i += 1) { const p = (i * 0.618 + Q.ab * 0.021 * (1 + u)) % 1, w = i * 2.399 + p * 1.2, d = (1 - p) * (150 + 90 * u) * m * 0.8 + 14, a = p * u * 1.3; setz("mitte", x + Math.cos(w) * d, y + Math.sin(w) * d, Math.cos(w) * 22, Math.sin(w) * 22, -Math.sin(w) * 5, Math.cos(w) * 5, A.FUNKE, 0, [f.kugel[0] * a, f.kugel[1] * a, f.kugel[2] * a]); } rund("mitte", x, y, (30 + 130 * u * u) * m, A.GLOW, 0, f.kugel, 1, 0, 0); rund("mitte", x, y, 60 * u * m, A.STERN, 0, f.kern, u, 0, 0); }
    // Das Prisma schwebt neben der Bahn
    const prisma = (o, a, s) => { const w = 0.55 + 0.16 * Math.sin(t * 0.8 + o.x), h = 104 * s, c = Math.cos(w), q = Math.sin(w), yy = o.y + 7 * Math.sin(t * 1.4 + o.x); setz("vorn", o.x, yy, c * h * 0.62, q * h * 0.62, -q * h, c * h, A.PRISMA, o.x, [1, 1, 1], a, 0.15); rund("vorn", o.x, yy, h * 1.5, A.GLOW, 0, [0.5, 0.65, 0.9], 0.45 * a, 0, 0); };
    for (const Q of S.lader) if (Q.prisma) prisma(Q.prisma, sanft(0, 16, Q.ab), 0.7 + 0.3 * sanft(0, 20, Q.ab)); for (const q of S.kugeln) if (q.knick && q.art === "hin") { if (!q.brach) prisma(q.knick, 1, 1); else { q.brachT = q.brachT || q.t; const a = 1 - (q.t - q.brachT) / 26; if (a > 0) prisma(q.knick, a, 1 + 0.25 * (1 - a)); } }
    // Teilchen, Filme, Brocken
    for (const p of teilchen) {
      const u = p.t / p.d, r = p.r2 === null ? p.r : misch(p.r, p.r2, 1 - (1 - u) * (1 - u)), a = p.a * (p.puls ? Math.sin(u * 3.14) : p.art === A.RAUCH ? Math.min(1, u * u * 14) * (1 - u) : 1 - u);
      if (p.art === A.FUNKE) { const v = Math.hypot(p.vx, p.vy) || 1, l = r * 2 + v * 0.035, s = 1.2 * a; setz(p.l, p.x, p.y, p.vx / v * l, p.vy / v * l, -p.vy / v * r, p.vx / v * r, A.FUNKE, 0, [p.f[0] * s, p.f[1] * s, p.f[2] * s]); }
      else if (p.art === A.RAUCH) rund(p.l, p.x, p.y, r, A.RAUCH, p.w, [p.f[0] * a, p.f[1] * a, p.f[2] * a], a, 1 - a, 1, p.w);
      else if (p.art === A.GLOW) rund(p.l, p.x, p.y, r, A.GLOW, 0, [p.f[0] * a, p.f[1] * a, p.f[2] * a], 1, 0, 0);
      else if (p.art === A.RING) rund(p.l, p.x, p.y, r, A.RING, 0, [p.f[0] * a, p.f[1] * a, p.f[2] * a], 1, 0.3 * (1 - u) + 0.06, 0);
      else rund(p.l, p.x, p.y, r, p.art, p.w, p.f, a, 0, 0, p.w);
    }
    for (const q of filme) { const u = q.t / q.d, r = q.r2 ? misch(q.r, q.r2, u) : q.r; rund(q.l, q.x, q.y, r, q.art, q.b0 + u * (q.n - 0.01), q.f, q.a * (q.art === A.STAUB ? 1 - sanft(0.6, 1, u) : 1 - sanft(0.85, 1, u)), q.art === A.FEUER ? q.farbig : 0.5, 0, q.w); }
    const mx = 960, my = view.y0 + view.h / 2; for (const q of brocken) { const s = 1200 / Math.max(60, 1200 - q.z), r = q.r * s * 1.25, c = Math.cos(q.w), n = Math.sin(q.w), ki = 0.45 + 0.55 * Math.abs(Math.cos(q.kipp)), h = kl(0.55 + 0.5 * Math.cos(q.kipp * 1.3) + 0.2 * s, 0.4, 1.35); setz("vorn", mx + (q.x - mx) * s, my + (q.y - my) * s, c * r, n * r, -n * r * ki, c * r * ki, A.TEIL, q.zelle, [h, h, h], Math.min(1, q.t * 14) * (1 - sanft(820, 1090, q.z))); }
    if (fahne) { const u = fahne.t, h = 330 * (view.hoch ? 1.05 : 1), y = linie(S) + 210 - 400 * sanft(0.05, 0.75, u) + 480 * sanft(2.3, 3.1, u), w = 0.07 * Math.sin(u * 5.2) * sanft(0.6, 1, u); rund("mitte", view.hoch ? 1130 : 1290, y, h, A.FAHNE, 0, f.ton[runde2(S)], 1, 0, 0, w); listen.mitte.f[(listen.mitte.n - 1) * 16 + 2] *= 0.606; listen.mitte.f[(listen.mitte.n - 1) * 16 + 3] *= 0.606; }
    for (const b of blitze) { const u = b.t / b.d, a = (1 - u) * (0.6 + 0.4 * Math.sin(b.t * 90)) * (ruhig() ? 0.3 : 1), dx = b.x1 - b.x0, dy = b.y1 - b.y0, n = Math.hypot(dx, dy), br = n * 0.22; setz(b.fern ? "hinten" : "mitte", (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, dx / 2, dy / 2, -dy / n * br, dx / n * br, A.BLITZ, b.s, [0.55, 0.7, 1], a * (b.fern ? 0.7 : 1.3), 1); const w = 0.5, x = misch(b.x0, b.x1, w), y = misch(b.y0, b.y1, w); setz(b.fern ? "hinten" : "mitte", x + dy * 0.1, y + dy * 0.2, dy * 0.12, dy * 0.2, -n * 0.05, n * 0.03, A.BLITZ, b.s + 3, [0.5, 0.65, 1], a * 0.5, 0); }
    // Der Strahl
    if (S.phase === "strahl" && S.strahl) {
      const B = S.strahl, [ex, ey] = kernSicht(S, 4), u = sanft(0, K.SAMMELN, B.t);
      if (!B.an) { for (let i = 0; i < 26; i += 1) { const p = (i * 0.618 + B.t * 0.016) % 1, w = i * 2.399 + p * 2, d = (1 - p) * 430 + 10, a = p * u * 1.6; setz("mitte", ex + Math.cos(w) * d, ey + Math.sin(w) * d, Math.cos(w) * 40, Math.sin(w) * 40, -Math.sin(w) * 6, Math.cos(w) * 6, A.FUNKE, 0, [f.kugel[0] * a, f.kugel[1] * a, f.kugel[2] * a]); } rund("mitte", ex, ey, 60 + 230 * u * u, A.GLOW, 0, f.kern, 0.6 * u, 0, 0); rund("mitte", ex, ey, 260 * u, A.STERN, 0, f.kern, 0.7 * u, 0, 0); }
      if (!B.an && B.t > K.SAMMELN - 26) { const a = 0.3 + 0.35 * Math.abs(Math.sin(B.t * 0.42)); strichDing("vorn", ex, ey, B.x, S.wy - 16, a, f.kern, 0.05, 1.05, 22); rund("vorn", B.x, S.wy - 16, 70, A.GLOW, 0, f.kern, a * 1.4, 0, 0); }
      if (B.an) {
        const T = B.block, zx = T ? T.x : B.x, zy = T ? T.y : S.wy + 10, dick = 46 * (1 + 0.1 * Math.sin(t * 43)); const balken = (x1, y1, x2, y2, d, ende2) => { const dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy) || 1; setz("vorn", (x1 + x2) / 2, (y1 + y2) / 2, dx / 2, dy / 2, -dy / n * d, dx / n * d, A.STRAHL, x1 * 0.01, f.kern, 1, n, ende2); };
        balken(ex, ey, zx, zy, dick, 0); rund("vorn", ex, ey, 96, A.STERN, 0, f.kern, 0.5, 0, 0);
        if (T) { balken(T.x, T.y, strahlEnde.x, strahlEnde.y, dick * (T.voll ? 1.12 : 0.92), strahlEnde.an ? 0 : 1); if (strahlEnde.an) { rund("vorn", strahlEnde.x, strahlEnde.y, T.voll ? 230 : 150, A.STERN, 0, f.kern, 0.6, 0, 0); rund("vorn", strahlEnde.x, strahlEnde.y, 70 + 90 * B.glut, A.GLOW, 0, f.kern, 0.5, 0, 0); } }
        rund("vorn", zx, zy, T ? 150 : 280, A.STERN, 0, T ? LICHT : f.kern, T ? 0.5 : 0.7, 0, 0); rund("vorn", zx, zy, T ? 60 : 180, A.GLOW, 0, T ? LICHT : f.kern, T ? 0.4 : 0.8, 0, 0);
      }
    }
    // Linien
    const LF = S.koloss === 2 && !runde2(S) ? [0.3, 0.58, 1] : LICHT; // über dem weissen Salzsee kräftiger blau
    for (const l of S.linien) { const u = (S.zeit - l.ab) / K.LEBEN, a = (1 - 0.45 * u) * (u > 0.8 ? 0.6 + 0.4 * Math.sin(S.zeit * 1.3) : 1); strichDing("vorn", l.x1, l.y1, l.x2, l.y2, a, LF, 1, 1.05, 58, l.id * 0.37); }
    if (S.halte) { const l = S.halte, z = zieht && state.phase === "spiel" ? linieVon(zieht) : null; if (z) strichDing("vorn", z.x1, z.y1, z.x2, z.y2, 1.15, LF, 1.3); else { const h = haltSicht; if (h.id !== l.id) { Object.assign(h, l); } for (const n of ["x1", "y1", "x2", "y2"]) h[n] += (l[n] - h[n]) * 0.22; strichDing("vorn", h.x1, h.y1, h.x2, h.y2, 1.15, LF, 1.3); } }
    else if (zieht && laenge(zieht) > 7 && state.phase === "spiel") { const z = linieVon(zieht); strichDing("vorn", z.x1, z.y1, z.x2, z.y2, 0.95, LF, 1.2); }
    if (zieht && state.phase === "spiel") { rund("vorn", zieht.x, zieht.y, 58, A.GLOW, 0, LICHT, 0.9, 0, 0); }
    for (const l of tote) { const u = l.t / 0.3, a = (1 - u) * (l.hart ? 1.5 : 0.7); if (l.hart) { const dx = (l.x2 - l.x1), dy = (l.y2 - l.y1), n = Math.hypot(dx, dy) || 1, s = 26 * u; strichDing("vorn", l.x1 - dy / n * s, l.y1 + dx / n * s, l.qx, l.qy, a, LF, 3); strichDing("vorn", l.qx, l.qy, l.x2 - dy / n * s, l.y2 + dx / n * s, a, LF, 3); } else strichDing("vorn", l.x1, l.y1, l.x2, l.y2, a, LF, 2 + 3 * u); }
    // Der Lichtfaden der ersten Würfe: wohin die Kugel von dieser Linie prallt. Der Kern, den sie träfe, glüht auf.
    zielKern = -1;
    if (S.schwer <= K.SEHWEITE && S.phase === "kampf") { const l = zieht && laenge(zieht) >= 14 && state.phase === "spiel" ? linieVon(zieht) : S.linien[S.linien.length - 1], V = l && kern.vorschau(S, l); if (V) { const n = Math.hypot(V.rx, V.ry) || 1, fade = 1 - sanft(K.SEHWEITE - 8, K.SEHWEITE + 1, S.wurf), [kx, ky] = V.kern >= 0 ? kernSicht(S, V.kern) : [0, 0], weit = V.kern >= 0 ? Math.hypot(kx - V.x, ky - V.y) : 620, z = Math.floor(weit / 46); for (let i = 1; i < z; i += 1) { const d = (i + (t * 2.2) % 1) * 46, u = d / weit, w = V.kern >= 0 ? sanft(0, 0.8, u) : 0, x = misch(V.x + V.rx / n * d, V.x + (kx - V.x) * u, w), y = misch(V.y + V.ry / n * d, V.y + (ky - V.y) * u, w); rund("vorn", x, y, 11 - 5 * u, A.GLOW, 0, LICHT, fade * (V.kern >= 0 ? 1.5 : 0.8 * (1 - u)), 0, 0); } if (V.kern >= 0) zielKern = V.kern; } }
    // Die Kugeln zuletzt
    for (const q of S.kugeln) { if (state.endet && q.art === "hin" && q.t >= q.T) continue; const [x, y, r0] = kugelSicht(S, q), r = r0 * 1.12, w = q.art === "rueck" ? 0.35 : 0; q.dreh = (q.dreh || q.id * 1.7) + (S.halt ? 0 : 0.05); const g = [misch(f.kugel[0], LICHT[0], w), misch(f.kugel[1], LICHT[1], w), misch(f.kugel[2], LICHT[2], w)]; rund("vorn", x, y, r * 3.4, A.GLOW, 0, g, 0.55, 0, 0); rund("vorn", x, y, r / 0.46, A.KUGEL, q.dreh, g, 1, k, t + q.id); }
  }
  const haltSicht = { id: -1 };

  function zeichnen(dt = 0) {
    if (!gl || grafikWeg || !view.cssW) return; const S = lauf();
    if (!bereit || !S) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.05, 0.047, 0.07, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const w = Math.max(2, Math.round(canvas.width * guete.stufe)), h = Math.max(2, Math.round(canvas.height * guete.stufe)); flaechen(w, h); ausschnittSetzen(S);
    const b = kamera.beben, t = state.zeit, z = kamera.zoom, bx = b ? b * (0.6 * Math.sin(t * 71) + 0.4 * Math.sin(t * 113 + 1)) : 0, by = b ? b * (0.6 * Math.cos(t * 83) + 0.4 * Math.sin(t * 97 + 2)) : 0; sicht.w = view.w / z; sicht.h = view.h / z; sicht.x0 = 960 - sicht.w / 2 + bx; sicht.y0 = view.y0 + (view.h - sicht.h) / 2 + by; KK[0] = sicht.x0; KK[1] = sicht.y0; KK[2] = 2 / sicht.w; KK[3] = 2 / sicht.h;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); strahlRechnen(S); brandMalen(dt, S); lichterSammeln(S); fuellen(S);
    auf(FF.bild); gl.disable(gl.BLEND); gl.clearColor(0.05, 0.05, 0.07, 1); gl.clear(gl.COLOR_BUFFER_BIT); himmelOrt(S); maleHimmel(S, false); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    maleDinge("hinten"); zeichneArme(S, false); const zu = verborgen(S), k = S.koloss;
    if (k === 2 && !zu) maleFigur(S, 0, linie(S) + 6); if (!zu) maleFigur(S, 0, 0); maleDinge("kern"); if (k === 0) { maleFigur(S, 1, 0); maleFigur(S, 2, 0); }
    maleScherben(S); zeichneArme(S, true); maleDinge("mitte"); if (k < 2) maleHimmel(S, true); if (k === 1) maleFigur(S, 0, linie(S) + 8); maleDinge("vorn");
    // Leuchten: nur was heller ist als der Himmel, zweimal weich gezogen
    gl.disable(gl.BLEND); auf(FF.a1); nimm("hell"); bild("uT", 0, FF.bild.t); u2("uE", 1 / FF.w, 1 / FF.h); u1("uS", [0.9, 0.62, 0.92][k]); voll();
    const weich = (a, b2) => { nimm("weich"); auf(b2); bild("uT", 0, a.t); u2("uE", 1 / a.w, 0); voll(); auf(a); bild("uT", 0, b2.t); u2("uE", 0, 1 / a.h); voll(); }; weich(FF.a1, FF.b1); auf(FF.a2); nimm("weich"); bild("uT", 0, FF.a1.t); u2("uE", 1 / FF.a1.w, 1 / FF.a1.h); voll(); weich(FF.a2, FF.b2); weich(FF.a2, FF.b2);
    auf(null); nimm("schluss"); bild("uT", 0, FF.bild.t); bild("uW1", 1, FF.a1.t); bild("uW2", 2, FF.a2.t); bild("uNo", 3, TX.get("rausch")); const a = view.w / view.h; u4("uA", a, t, kamera.nebel, k === 1 && !runde2(S) ? 0.75 : 0); u4("uB", kamera.blitz * 0.55, kamera.saum, kamera.grau, S.phase === "strahl" && S.strahl?.an ? 0.55 : 0.9); u4("uC", kamera.tropfen, 0, 0, 0);
    const N = ahnen, nf = farbe(S).nebel[runde2(S)], nT = N.da ? TX.get(kern.KOLOSSE[N.k].name) : null; bild("uSi", 4, nT || TX.get("rausch")); if (N.da) { // der Dunst nimmt schon die Farbe der nächsten Welt an
      const andere = S.phase === "fall", vor = (S.koloss + 2) % 3, q = farbe({ koloss: andere ? N.k : vor }).nebel[runde2({ nr: andere ? S.nr + 1 : S.nr - 1 })], u = 0.5 * (andere ? sanft(VORHER - 30, VORHER, N.t) : 1 - sanft(VORHER, VORHER + 22, N.t)), L = platz(N.k), im = andere ? [kamera.x * -0.5, kamera.y * -0.5 + nochUnten(N.k, N.t)] : [pose.P[0], pose.P[1]];
      u3("uNf", nf.map((v, i) => misch(v, q[i], u))); u4("uSo", 960 + im[0], L.y0 + im[1], L.m, kern.KOLOSSE[N.k].oben); u4("uSw", sicht.x0, sicht.y0, sicht.w, sicht.h); u4("uSp", nT ? N.da : 0, N.augen, N.blitz, linie(S)); u4("uAu", ...AUGEN[N.k]); const F2 = farbe({ koloss: N.k }); u3("uAf", N.k === 0 ? F2.kern : F2.glut);
    } else { u3("uNf", nf); u4("uSp", 0, 0, 0, 0); }
    for (let i = 0; i < 3; i += 1) { const q = wellen[i]; if (q) { uq[i * 4] = (q.x - sicht.x0) / sicht.w * a; uq[i * 4 + 1] = 1 - (q.y - sicht.y0) / sicht.h; uq[i * 4 + 2] = q.r; uq[i * 4 + 3] = q.st; } else uq[i * 4 + 3] = 0; } gl.uniform4fv(P.u.uQ, uq); voll();
  }
  const uq = new Float32Array(12);

  // --- Auflösung: wird es zäh, wird das Bild etwas gröber statt langsamer --------
  const guete = { stufe: 1, ms: 16, uhr: 0, fest: false };
  function gueteMessen(ms) {
    if (guete.fest || ms > 250 || !bereit) return; guete.ms += (ms - guete.ms) * 0.05; guete.uhr += ms; if (guete.uhr < 1500) return;
    if (guete.ms > 22 && guete.stufe > 0.5) { guete.stufe = Math.max(0.5, guete.stufe * (guete.ms > 34 ? 0.72 : 0.86)); guete.uhr = 0; guete.ms = 17; }
  }
  function ausschnittSetzen(S) { // hält den Wächter dieses Laufs im Bild, auch wenn das Fenster sich dreht
    const W = view.cssW, H = view.cssH, a = W / H; let h = Math.max(1080, 940 / a); const k = misch(0.87, 0.825, kl((h - 1080) / 300)); if (S.wy > h * k + 60) h = S.wy / k; view.h = h; view.w = h * a; view.x0 = 960 - view.w / 2; view.y0 = Math.min(S.wy - h * k, 0); view.hoch = a < 0.9;
    // Der Stirnkern liegt frei unter der Leiste: Reicht sie zu tief, kommt oben Himmel dazu.
    const kern4 = kern.stellung(S.koloss, S.wy).kerne[4][1], R = RADIUS[S.koloss][4] * platz(S.koloss).m + 24; for (let i = 0; i < 3; i += 1) { const fehlt = view.frei / H * view.h - (kern4 - R - view.y0); if (fehlt <= 0) break; const n = Math.min(260, fehlt * 1.12); view.y0 -= n; view.h += n; } view.w = view.h * a; view.x0 = 960 - view.w / 2; view.p = H / view.h;
  }
  function messen() {
    if (!canvas || !feld) return; const cssW = Math.max(120, feld.clientWidth), cssH = Math.max(120, feld.clientHeight), dpr = guete.fest ? guete.fest : shellApi.bildpunkte(cssW, cssH, 2.5), frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return; const hoch = view.hoch, A1 = ausschnitt(cssW, cssH); view.wy = A1.wy; Object.assign(view, { cssW, cssH, dpr, frei }); view.hoch = A1.hoch;
    const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph; grossErlaubt = pw / A1.w * 1.6 * 657 > 1560 && Math.max(pw, ph) > 1700; zieht = null; host.style.setProperty("--gol-frei", `${frei}px`);
    // Vor dem Start gilt der Lauf für diesen Ausschnitt; gestartet behält er seinen.
    if (state.phase === "bereit" && state.S && state.S.wy !== view.wy) { state.S = kern.neuerLauf(state.saat, view.wy); if (bereit) demoNeu(); } if (bereit && hoch !== view.hoch && lauf()) welche(lauf().nr); const S = lauf(); if (S) ausschnittSetzen(S);
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const ortIm = (event) => { const r = (canvas || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); if (state.phase !== "spiel") return; }
    if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch { /* der Finger ist schon weg */ }
    griffAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => { if (zieht && zieht.id === event.pointerId) griffZug(event.pointerId, ...ortIm(event)); });
  window.addEventListener("pointerup", (event) => griffAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => griffAus(event.pointerId));
  window.addEventListener("blur", () => { if (zieht) loslassen(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  document.addEventListener("keydown", (event) => {
    if ((event.code !== "Space" && event.code !== "Enter") || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA" || tag === "A") return;
    if (state.phase === "bereit" && !shell.live && bereit) { event.preventDefault(); losGehts(); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) handle(e.art, e.p); else fingerTakt(S);
      if (S.aus) break; kern.schritt(S); if (S.ereignis.length) nachTat(S);
    }
    if (S.aus) state.rest = 0;
  }
  let demoSaat = 11;
  function demoNeu() { // vor dem Start führt sich das Spiel selbst vor
    demoSaat += 1; const S = kern.neuerLauf(demoSaat * 7919, view.wy); state.demo = { S, P: kern.pilotNeu({ guete: "fehlerlos", winkel: 1.6, saat: demoSaat }), rest: 0 }; alleWeg(); kolossDa(S); S.ereignis.length = 0; poseNeu(); kamera.nebel = 0;
  }
  function demoTakt(dt) {
    if (!bereit) return; if (!state.demo || state.demo.S.aus || state.demo.S.phase === "strahl" || state.demo.S.nr) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 8);
    while (D.rest >= 1) { D.rest -= 1; for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); if (D.S.ereignis.length) ereignisse(D.S); }
  }
  let letzterDt = 0;
  function takt(dt) {
    state.zeit += dt; letzterDt = dt; if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt); else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    const S = lauf(); if (!S || !bereit) return; if (state.endet) dt *= misch(0.35, 1, sanft(0.05, 0.6, state.zeit - state.endet)); poseTakt(S.halt > 0 ? dt * 0.15 : dt, S); bilderTakt(dt, S); kulissenTakt(S);
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop); const ms = now - last, dt = kl(ms / 1000, 0, 0.1); last = now; gueteMessen(ms); messen(); if (warteschlange.length) warteschlange.shift()(); takt(dt); zeichnen(dt);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen: derselbe Lauf aus Saat und Zügen
  // ---------------------------------------------------------------------------
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = z.a % 4096, a = Math.floor(z.a / 4096), l = []; if (nr < zugErwartet) return l;
    if (nr > zugErwartet && z.b) { const d = z.b % 1024; l.push({ nr: nr - 1, code: Math.floor(z.b / 1024), a: a - d, t: z.t }); }
    l.push({ nr, code: z.c, a, t: z.t }); zugErwartet = nr + 1; return l;
  }
  function zuegeAnwenden() {
    while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= state.S.tick) {
      const e = zugListe[zugNaechster], art = Math.floor(e.code / ARTEN), p = e.code % ARTEN; zugNaechster += 1;
      if (art === TU.START) { if (p && p !== state.S.wy) { state.S = kern.neuerLauf(state.saat, p); if (!state.stumm) abgleichen(state.S); } } else kern.tu(state.S, art, p); nachTat(state.S);
    }
  }
  function zuschauSchritt() { zuegeAnwenden(); kern.schritt(state.S); if (state.S.ereignis.length) nachTat(state.S); }
  function neuAufbauen() { const bis = state.S.tick, S = state.S; state.stumm = true; state.S = kern.neuerLauf(state.saat, S.wy); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); state.stumm = false; abgleichen(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 30 : 2, ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : 0) - verzug;
    if (ziel - state.S.tick > 200) { state.stumm = true; for (let n = 0; n < 40000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); state.stumm = false; abgleichen(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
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
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; alleWeg(); fahne = null; blitze.length = 0; kamera.nebel = 0; shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START, state.S.wy); state.letzterZug = -9; kids()?.vibrate?.(8); ereignisse(state.S); ton("goliath.start", { laut: 0.8 });
  }
  function startRun() {
    if (grafikWeg && gl) { if (!shell.live) { location.reload(); return; } gl = null; } // die Grafik ist während der Runde ausgestiegen
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.saat = Math.floor(zufall.zahl() * 4294967296) >>> 0;
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, rest: 0, zugNr: 0, zugVor: null, letzterZug: -9, stumm: false }); if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    zieht = null; fahne = null; alleWeg(); tentakel.clear(); blitze.length = 0; Object.assign(kamera, { beben: 0, zoom: 1, saum: 0, blitz: 0, grau: 0, nebel: 0, tropfen: 0, wetter: 0, wellen: 0 });
    shell.setCount(0); gegner?.runde(); shell.clear(); promptEl = shell.el("p", "cm-prompt gol-prompt", "Zieh eine Linie aus Licht. Die Kugel prallt ab: Triff damit seine glühenden Kerne."); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    state.S = kern.neuerLauf(state.saat, view.wy); messen(); if (state.S.wy !== view.wy) state.S = kern.neuerLauf(state.saat, view.wy); ausschnittSetzen(state.S);
    if (!gl) { promptEl.hidden = true; feld.append(shell.el("p", "gol-fehler", grafikWeg ? "Die Grafik ist ausgestiegen – bitte die Seite neu öffnen." : "Dieses Gerät kann die Grafik nicht zeigen (WebGL 2 fehlt).")); return; }
    if (!bereit) { ladeEl = shell.el("div", "gol-laden"); ladeEl.append(shell.el("div", "gol-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; } else { welche(0); demoNeu(); }
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  // Eine Leinwand für den ganzen Besuch: Ihr Grafikspeicher bleibt über die Runden.
  function buildPlatz() {
    const platz1 = shell.el("div", "gol-platz"); feld = shell.el("div", "gol-feld"); if (!canvas) { canvas = shell.el("canvas", "gol-bild"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Ein riesiger Koloss vor einem kleinen Wächter"); grafikStarten(); } nameEl = shell.el("div", "gol-name"); feld.append(canvas, nameEl); platz1.append(feld); return platz1;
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
  async function laden() {
    if (!gl) return; bauen(); messen(); const erst = [...figurBilder(0), himmelName(0), "waechter", "fels", "teile", "fx-feuer", "fx-staub", "fx-stoss"]; let n = 0; await Promise.all(erst.map((q) => lade(q).then(() => { n += 1; ladeStand(n / erst.length); })));
    try { for (const k in PROG) fertig(PROG[k]); } catch (e) { console.error(e); gl = null; startRun(); return; }
    bereit = true; ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false; if (state.phase === "bereit") demoNeu();
    // Alles Weitere im Hintergrund, der Reihe nach
    for (const q of ["tentakel", "prisma", ...figurBilder(1), himmelName(1), ...figurBilder(2), himmelName(2), "fahne"]) await lade(q);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 2), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  const GRUND = { kugel: "Eine Kugel kam durch", strahl: "Der Strahl kam durch" };
  function rechnung(S) {
    const kerne = S.treffer * K.PUNKT, koloss = Array.from({ length: S.kolosse }, (_, i) => K.KOLOSS * (1 + Math.floor(i / 3))).reduce((a, b) => a + b, 0), doppel = S.punkte - kerne - koloss; if (!S.treffer) return null;
    return [{ was: S.treffer === 1 ? "1 Kern" : `${S.treffer} Kerne`, punkte: kerne }, doppel ? { was: S.doppel === 1 ? "1 Kugel durch zwei Kerne" : `${S.doppel} Kugeln durch zwei Kerne`, punkte: doppel } : null, koloss ? { was: S.kolosse === 1 ? "1 Koloss gestürzt" : `${S.kolosse} Kolosse gestürzt`, punkte: koloss } : null].filter(Boolean);
  }
  function finish() {
    if (state.phase === "zuschauen") return; clearStep(); stopLoop(); kulissenAus(); if (state.phase === "ende") return;
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS, 0)) meldeZug(TU.SCHLUSS, 0); state.grund = "zeit"; }
    zieht = null; const S = state.S, punkte = S.punkte; state.phase = "ende"; state.punkte = punkte; state.dauer = S.tick / HZ; gegner?.takt(punkte); const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({ label: "Punkte", points: punkte, rechnung: rechnung(S), detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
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
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "goliath", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "goliath", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); ersteBilder = laden(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); }); window.addEventListener("pageshow", (e) => { if (e.persisted && !frame && state.phase !== "ende" && gl) { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: die ersten n Würfe eines festen Spielers – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const S = kern.neuerLauf(state.saat, 940), P = kern.pilotNeu({ guete: "fehlerlos", saat: 1 }), l = []; for (let i = 0; i < 9000 && l.length < n && !S.aus; i += 1) { for (const e of kern.pilot(S, P)) kern.tu(S, e.art, e.p); kern.schritt(S); for (const e of S.ereignis) if (e.was === "wurf") l.push(`${l.length + 1} ${e.kern} ${e.kugel.T} ${e.kugel.xz}`); S.ereignis.length = 0; } return l.join("\n");
  }
  // Für die Prüfskripte und die Vorführung.
  window.LernappGoliath = {
    K, kern, state, view, takt, zeichnen, losGehts, neu: startRun, kursText, messen, griffAn, griffZug, griffAus, kamera, pose, guete, zahl, finish, grimm: () => grimm, ahnen, kernSicht: (i) => kernSicht(lauf(), i), zurSeite: (x, y) => [(x - view.x0) * view.p, (y - view.y0) * view.p], bereit: () => bereit, alles: () => !laufend.size && TX.has("fahne"), lade, TX,
    // Für Bilder: volle Schärfe, ohne Rücksicht aufs Tempo
    scharf(dpr = 1) { guete.fest = dpr; guete.stufe = 1; view.cssW = 0; messen(); }, halt() { stopLoop(); }, weiter() { if (!frame && gl) { last = performance.now(); frame = window.requestAnimationFrame(loop); } }, fertigMalen() { const p = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; },
    springe(nr, phase) { const S = state.S; S.nr = nr - 1; S.phase = "fall"; S.seit = 9999; S.halt = 0; kern.schritt(S); if (phase === "kampf" || phase === "strahl") S.seit = 9999; ereignisse(S); poseNeu(); alleWeg(); if (phase === "strahl") { kern.schritt(S); S.kerne.forEach((c, i) => { if (i < 4) c.heil = false; }); S.heil = 0; } },
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; }, halte: (saat) => zufall.halte?.(saat),
  };
})();
