/*
 * ringkuh.js – Ringkuh
 * ---------------------------------------------------------------------------
 * Kuhkampf im Wallis, von schräg oben. Die eigene Kuh läuft stufenlos dorthin,
 * wohin man lenkt, und stösst genau dem Pfeil nach; wer über die Kante gerät,
 * ist draussen. Scharrt eine Gegnerin, greift sie gleich an: Wer ihr im Sturm
 * entgegenstösst (Konter), schickt sie doppelt so weit und bekommt das Doppelte.
 * Die Steuerung ist genau; schwer machen es die Gegnerinnen: Sie schlagen
 * Haken, springen zur Seite, reissen im Sturm herum und stossen hart zurück.
 * Kampf um Kampf kommen neue Charaktere, jeder fünfte gehört der Königin, danach
 * wechselt die Gegend: Alp, Regen, Arena, bröckelnder Moorhügel, Abend, Schnee.
 * Punkte: Wert der Kuh × Konter (2) × wie viele kurz nacheinander fliegen.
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
    // 16,5 ms: Zwei Schritte sind genau eine Probe der Aufzeichnung (geist.js, TAKT_MS).
    const TAKT_MS = 16.5, HZ = 1000 / TAKT_MS, DT = TAKT_MS / 1000;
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

    // Eine Einheit ist gut ein Meter, die Mitte des Rings liegt bei 0/0, y zeigt nach unten.
    // EIN: So viele Schritte gilt dieselbe Hand. RICHT: in so viele Richtungen stösst sie (je ein Drittel Grad), LENK: in so viele läuft
    // sie, STARK: so viele Stufen vom Stehen zum Laufen. Feiner spürt man es nicht, und es müsste alles in die Aufzeichnung.
    // GANG: so schnell läuft meine Kuh, GRIFF: so rasch folgt sie der Hand (je Gegend), LASS: dieser Teil davon bremst sie, wenn niemand lenkt.
    const K = {
      TAKT_MS, EIN: 2, RICHT: 1024, LENK: 512, STARK: 5, R0: 5.2, RMIN: 4.35, ICH_R: 0.64, GANG: 4.3, GRIFF: [36, 22, 42, 36, 36, 16], LASS: 0.12, STOSS: 15, ANLAUF: 3, SPERRE: 16,
      KONTER: 21, KONTER_T: 24, REIHE: 84, GEDULD: 600, RENG: 2.1, WUCHT: 14.6, FLUG: 0.6, BLOCK: 5, TEILE: 14, BRUCH: 1.35, PFAHL_R: 0.26,
      // Reibung je Gegend: Im Regen und auf dem Eis rutscht man weiter, im Sand kürzer.
      BODEN: [3.7, 3.1, 4.3, 3.7, 3.7, 2.65],
      PFAEHLE: [[0, -2.5], [2.3, 1.45], [-2.3, 1.45]],
    };
    const GEGEND = { WIESE: 0, REGEN: 1, ARENA: 2, KANTE: 3, ABEND: 4, SCHNEE: 5 };
    // Die Gegnerinnen. wert: Punkte · r, m: Grösse und Gewicht · gang: Schritt ·
    // scharr: so lange (Schritte) scharrt sie · stoss: so schnell kommt sie · ruhe: Pause dazwischen
    const ART = { JUNG: 0, KUH: 1, SCHWER: 2, SCHLAU: 3, ZWILLING: 4, STUR: 5, KOENIGIN: 6 };
    const WESEN = [
      { wert: 1, r: 0.55, m: 0.78, gang: 2.3, scharr: 44, stoss: 12.2, ruhe: 46, preis: 1 },
      { wert: 1, r: 0.64, m: 1, gang: 1.25, scharr: 54, stoss: 12.8, ruhe: 60, preis: 1.3 },
      { wert: 3, r: 0.8, m: 2, gang: 0.85, scharr: 74, stoss: 11.4, ruhe: 80, preis: 1.9 },
      { wert: 2, r: 0.62, m: 0.95, gang: 2, scharr: 40, stoss: 13.4, ruhe: 56, preis: 1.8 },
      { wert: 2, r: 0.62, m: 0.95, gang: 2.1, scharr: 56, stoss: 12.8, ruhe: 66, preis: 1.4 },
      { wert: 2, r: 0.66, m: 1.05, gang: 0, scharr: 40, stoss: 14, ruhe: 40, preis: 1.5 },
      { wert: 5, r: 0.86, m: 1.7, gang: 1.5, scharr: 58, stoss: 13.6, ruhe: 26, preis: 4 },
    ];
    // Was eine Kuh gerade tut
    const LAGE = { KOMMT: 0, LAUF: 1, SCHARR: 2, STOSS: 3, MUEDE: 4, WEICHT: 5 };

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    // Wer im Kampf n antritt. Ein eigener Würfel je Kampf: So kommen bei allen
    // mit derselben Saat dieselben Kühe, egal wie sie spielen.
    function aufstellung(W, n) {
      const { JUNG, KUH, SCHWER, SCHLAU, ZWILLING, STUR, KOENIGIN } = ART, z = wuerfel((W.saat ^ Math.imul(n, 0x9e3779b1)) >>> 0);
      const fest = [null, [JUNG], [KUH, JUNG], [SCHWER], [SCHLAU, KUH], [KOENIGIN], [ZWILLING, ZWILLING], [STUR, KUH, JUNG], [SCHWER, SCHLAU], [JUNG, JUNG, JUNG, JUNG], [KOENIGIN, JUNG, JUNG]][n];
      if (fest) return fest;
      const l = []; let geld = 3.6 + (n - 10) * 0.24;
      if (n % K.BLOCK === 0) { l.push(KOENIGIN); geld -= 2.6; if (n >= 20) { l.push(KOENIGIN); geld -= 3.4; } }
      while (geld >= 1 && l.length < 7) {
        const a = Math.floor(z() * 6); if (a === STUR && l.includes(STUR)) continue;
        if (a === ZWILLING) { if (l.includes(ZWILLING) || l.length > 5) { l.push(JUNG); geld -= 1; } else { l.push(ZWILLING, ZWILLING); geld -= 2.8; } } else { l.push(a); geld -= WESEN[a].preis; }
      }
      return l;
    }
    const gegendVon = (n) => Math.floor((n - 1) / K.BLOCK) % 6;

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        kampf: 0, gegend: 0, R: K.R0, Rziel: K.R0, pause: 0, dauer: 0, kuhNr: 0,
        bruch: new Array(K.TEILE).fill(0), bruchIn: 150,
        ich: { ich: true, art: -1, nr: 0, x: 0, y: 1.9, px: 0, py: 1.9, vx: 0, vy: 0, w: -PI / 2, pw: -PI / 2, r: K.ICH_R, m: 1, lage: LAGE.LAUF, konter: 0 },
        // seit: Schritte seit dem Stoss · sperre: bis zum nächsten · anlauf, zx, zy: Sie nimmt gerade Schwung auf dieses Tempo · sw: wohin sie stösst
        kuehe: [], seit: 999, sperre: 0, anlauf: 0, zx: 0, zy: 0, sw: 0, prall: -999, getroffen: -999, von: -1,
        zuletzt: -999, reihe: 0, zahl: 0, grundpunkte: 0, konterpunkte: 0, reihenpunkte: 0,
      };
      neuerKampf(S); return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    function neuerKampf(S) {
      S.kampf += 1; S.dauer = 0; S.pause = 0; const g = gegendVon(S.kampf), neu = g !== S.gegend; S.gegend = g;
      if (neu) { for (let i = 0; i < K.TEILE; i += 1) S.bruch[i] = 0; S.bruchIn = 170; }
      S.Rziel = Math.max(K.RMIN, K.R0 - 0.035 * (S.kampf - 1));
      const l = aufstellung(S.W, S.kampf), n = l.length, ich = S.ich, mitte = winkel(-ich.y, -ich.x); let zw = 0;
      l.forEach((art, i) => {
        const D = WESEN[art], a = mitte + (i - (n - 1) / 2) * (n > 5 ? 0.62 : 0.8) + (S.z() - 0.5) * 0.3, c = cosinus(a), s = sinus(a); S.kuhNr += 1;
        const g1 = {
          ich: false, art, nr: S.kuhNr, x: c * (S.R + 2.4), y: s * (S.R + 2.4), px: 0, py: 0, vx: 0, vy: 0, w: a + PI, pw: a + PI, r: D.r, m: D.m,
          lage: LAGE.KOMMT, in: 40 + i * 9, seit: 0, stoesse: 0, konter: 0, quer: S.z() < 0.5 ? -1 : 1, wach: 60, bereit: Math.round((S.kampf === 1 ? 50 : 26) + S.z() * 40 + i * 16),
          a, paar: art === ART.ZWILLING ? (zw += 1) : 0, hk: 0, hw: 0, dreht: 0,
        };
        g1.px = g1.x; g1.py = g1.y; S.kuehe.push(g1);
      });
      S.ereignis.push({ art: "kampf", n: S.kampf, neu, gegend: g, wer: l });
    }

    // Wo die Kante liegt, von der Mitte aus gesehen in Richtung (x, y)
    const teilVon = (x, y) => { const i = Math.floor((winkel(y, x) / TAU + 0.5) * K.TEILE); return i < 0 ? 0 : i >= K.TEILE ? K.TEILE - 1 : i; };
    const randBei = (S, x, y) => (S.gegend === GEGEND.KANTE && S.bruch[teilVon(x, y)] < 0 ? S.R - K.BRUCH : S.R);

    // Der Stoss: in genau diese Richtung (0 bis RICHT − 1), immer gleich stark, egal wohin sie gerade rutscht.
    function stossen(S, p) {
      if (S.aus || S.sperre > 0) return false; const w = p / K.RICHT * TAU, ich = S.ich;
      // Wer eben weggeschleudert wurde, stösst dagegen an: Ein Teil des Schwungs bleibt.
      const flug = S.tick - S.getroffen < 40 ? K.FLUG : 0; S.zx = cosinus(w) * K.STOSS + ich.vx * flug; S.zy = sinus(w) * K.STOSS + ich.vy * flug; S.sw = w;
      S.anlauf = K.ANLAUF; S.sperre = K.SPERRE; S.seit = 0; for (const g of S.kuehe) ausweichen(S, g, w);
      S.ereignis.push({ art: "los", w }); return true;
    }
    // Meine Kuh, ein Schritt: Sie geht, wohin die Hand zeigt (a: Richtung + 1; b: wie schnell, 0 heisst niemand lenkt). Mitten im Stoss
    // greift das noch nicht, danach immer besser: So lässt sich abbremsen und ein Bogen laufen. Wer eben getroffen wurde, findet erst nach und nach wieder Halt.
    function gehen(S, a, b) {
      const ich = S.ich, lenkt = a > 0 && b > 0, w = lenkt ? (a - 1) / K.LENK * TAU : 0;
      if (S.anlauf > 0) { ich.vx += (S.zx - ich.vx) / S.anlauf; ich.vy += (S.zy - ich.vy) / S.anlauf; S.anlauf -= 1; }
      else {
        let zx = lenkt ? cosinus(w) * K.GANG * b / K.STARK : 0, zy = lenkt ? sinus(w) * K.GANG * b / K.STARK : 0; const r = laenge(ich.x, ich.y);
        // Zu Fuss geht sie nie über die Kante: Dort stemmt sie die Hufe ein.
        if (r > randBei(S, ich.x, ich.y) - 0.45) { const nx = ich.x / r, ny = ich.y / r, aus = zx * nx + zy * ny; if (aus > 0) { zx -= aus * nx; zy -= aus * ny; } }
        const halt = weich((S.seit - 7) / 17) * weich((S.tick - S.getroffen - 8) / 30), dx = zx - ich.vx, dy = zy - ich.vy, l = laenge(dx, dy), g = K.GRIFF[S.gegend] * halt * (lenkt ? 1 : K.LASS) * DT;
        if (l > 0) { const k = l > g ? g / l : 1; ich.vx += dx * k; ich.vy += dy * k; }
      }
      // Wohin sie schaut: im Stoss nach vorn, sonst wohin sie geht, und steht sie, zur nächsten Gegnerin.
      let ziel = null, rate = 13; if (S.seit < 20) { ziel = S.sw; rate = 42; } else if (lenkt) ziel = w;
      else if (laenge(ich.vx, ich.vy) < 2.3) { let n = null, nd = 1e9; for (const g of S.kuehe) { const d = laenge(g.x - ich.x, g.y - ich.y); if (d < nd) { nd = d; n = g; } } if (n) { ziel = winkel(n.y - ich.y, n.x - ich.x); rate = 7; } }
      if (ziel !== null) ich.w += clamp(dreh(ziel, ich.w), -rate * DT, rate * DT);
    }
    // Wie weit ein Stoss ins Leere trägt, je Gegend: so lang ist der Pfeil am Boden.
    const WEIT = [];
    function weite(g) {
      if (!WEIT[g]) { const S = { ich: { x: 0, y: 0, vx: 0, vy: 0, w: 0 }, kuehe: [], ereignis: [], tick: 0, getroffen: -999, gegend: g, R: 99, bruch: [], sperre: 0, seit: 99, anlauf: 0 }; stossen(S, 0); for (let i = 0; i < 90; i += 1) { S.seit += 1; S.tick += 1; gehen(S, 0, 0); S.ich.vx *= S.anlauf ? 1 : 1 - K.BODEN[g] * DT; S.ich.x += S.ich.vx * DT; } WEIT[g] = S.ich.x; }
      return WEIT[g];
    }
    // Sie sieht den Stoss kommen und springt zur Seite: die Schlaue immer, die anderen ab dem
    // sechsten Kampf und je weiter, desto öfter. Nie zweimal kurz nacheinander, und nie, solange sie scharrt.
    const flink = (S, g) => (g.art === ART.SCHLAU ? 1 : g.art === ART.JUNG || g.art === ART.KUH || g.art === ART.ZWILLING ? clamp((S.kampf - 5) * 0.045, 0, 0.5) : 0);
    function ausweichen(S, g, w) {
      const klug = g.art === ART.SCHLAU; if (g.wach > 0 || (g.lage !== LAGE.LAUF && !(klug && g.lage === LAGE.SCHARR))) return;
      const dx = g.x - S.ich.x, dy = g.y - S.ich.y, d = laenge(dx, dy); if (d > 4.6 || d < (klug ? 1.5 : 1.9)) return;
      const ab = dreh(winkel(dy, dx), w); if (ab > 0.5 || ab < -0.5) return; const p = flink(S, g); if (p <= 0 || (p < 1 && S.z() > p)) return;
      // weg von der Linie des Stosses, aber nie über die eigene Kante
      let s = ab >= 0 ? 1 : -1; const X = (q) => g.x - sinus(w) * q * 2.1, Y = (q) => g.y + cosinus(w) * q * 2.1;
      if (laenge(X(s), Y(s)) > S.R - 0.7) s = -s; if (laenge(X(s), Y(s)) > S.R - 0.5) return;
      const v = klug ? 8.4 : 7.6; g.vx = -sinus(w) * s * v; g.vy = cosinus(w) * s * v; g.lage = LAGE.WEICHT; g.in = 20; g.seit = 0; g.hk = 0; g.wach = klug ? 135 : 160; S.ereignis.push({ art: "weicht", g });
    }

    // Wie schwer eine Kuh in dieser Richtung wiegt (nx, ny zeigt zu ihr hin).
    function gewicht(g, nx, ny) {
      if (g.ich) return g.m; if (g.lage === LAGE.MUEDE) return g.m * 0.62;
      const vorn = -(cosinus(g.w) * nx + sinus(g.w) * ny); // 1: von vorn
      if (g.art === ART.STUR && g.lage !== LAGE.STOSS && vorn > 0.35) return 5;
      if (g.art === ART.KOENIGIN) return 3.2;
      // Wer scharrt, hat die Hufe eingestemmt: Von vorn prallt man ab, von der Seite nicht.
      if (g.lage === LAGE.SCHARR && vorn > 0.5) return g.m * 6;
      // Hörner gegen Hörner hält sie besser stand als in der Flanke.
      return g.m * (vorn > 0.6 ? 1.3 : vorn < 0.2 ? 0.85 : 1);
    }
    function prallen(S, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= m * m) return;
      const d = wurzel(d2) || 0.001, nx = dx / d, ny = dy / d, ma = gewicht(a, -nx, -ny), mb = gewicht(b, nx, ny), ms = ma + mb, ue = m - d;
      if (a.ich) {
        // Stand sie schon daneben, trifft sie gleich mit dem ganzen Schwung.
        if (S.anlauf > 0 && S.zx * nx + S.zy * ny > 0) { a.vx = S.zx; a.vy = S.zy; } S.anlauf = 0;
        // Zu Fuss schiebt sie niemanden: Sie steht an.
        const v = a.vx * nx + a.vy * ny; if (S.seit > 26 && v < 5 && laenge(b.vx, b.vy) < 2.5) { a.x -= nx * ue; a.y -= ny * ue; if (v > 0) { a.vx -= v * nx; a.vy -= v * ny; } return; }
      }
      a.x -= nx * ue * mb / ms; a.y -= ny * ue * mb / ms; b.x += nx * ue * ma / ms; b.y += ny * ue * ma / ms;
      const va = a.vx * nx + a.vy * ny, vb = -(b.vx * nx + b.vy * ny), rel = va + vb; if (rel <= 0) return;
      const mx = a.x + nx * a.r, my = a.y + ny * a.r;
      // Der Konter: Ich stosse, während sie stürmt. Ihr Schwung ist dann meiner.
      if (a.ich && S.seit < K.KONTER_T && b.lage === LAGE.STOSS && va > 4) {
        const v = K.KONTER / (b.art === ART.KOENIGIN ? 1.75 : b.art === ART.SCHWER ? 1.12 : 1);
        b.vx = nx * v; b.vy = ny * v; a.vx = -nx * 1.6; a.vy = -ny * 1.6; b.konter = 110; b.lage = LAGE.MUEDE; b.in = b.art === ART.KOENIGIN ? 105 : 46; b.seit = 0; b.stoesse = 0; b.wach = 60;
        S.ereignis.push({ art: "konter", x: mx, y: my, g: b, kraft: rel }); return;
      }
      const s = 1.88 * rel / ms, ka = va > vb ? 1.14 : 1, kb = vb > va ? 1.14 : 1;
      a.vx -= s * mb * nx * kb; a.vy -= s * mb * ny * kb; b.vx += s * ma * nx * ka; b.vy += s * ma * ny * ka;
      // Wer trifft, bremst dabei ab; nur wer ins Leere stösst, rutscht weiter. Und so hart, dass man aus der Mitte flöge, trifft keine.
      if (a.ich) {
        const nach = a.vx * nx + a.vy * ny; if (va > 4 && nach > 1.2) { a.vx -= (nach - 1.2) * nx; a.vy -= (nach - 1.2) * ny; }
        const v = laenge(a.vx, a.vy), W = K.WUCHT + 0.22 * Math.min(25, S.kampf - 1); if (v > W) { a.vx *= W / v; a.vy *= W / v; }
      }
      if (rel > 3.6) {
        if (a.ich) { if (vb > 2.5) { S.getroffen = S.tick; S.von = b.art; } }
        for (const q of [a, b]) if (!q.ich && q.lage !== LAGE.KOMMT && q.lage !== LAGE.MUEDE && !(q.lage === LAGE.SCHARR && (q === a ? ma : mb) > q.m * 3) && !(q.art === ART.KOENIGIN && q.lage === LAGE.STOSS)) { q.lage = LAGE.LAUF; q.seit = 0; q.bereit = Math.max(q.bereit, 32 + Math.floor(S.z() * 24)); }
        if (a.ich && va > 4 && mb > ma * 3) S.prall = S.tick;
        S.ereignis.push({ art: "bums", fest: mb > ma * 3 || ma > mb * 3, x: mx, y: my, kraft: rel, ich: a.ich, a, b });
      }
    }
    // Abend: Die Laternenpfähle stehen fest. Wer hineinstürmt, sieht Sterne.
    function pfaehle(S, q) {
      for (const [x, y] of K.PFAEHLE) {
        const dx = q.x - x, dy = q.y - y, m = q.r + K.PFAHL_R, d = laenge(dx, dy); if (d >= m) continue;
        const nx = dx / (d || 1), ny = dy / (d || 1), v = -(q.vx * nx + q.vy * ny); q.x = x + nx * m; q.y = y + ny * m; if (v <= 0) continue;
        q.vx += nx * v * 1.5; q.vy += ny * v * 1.5; if (v < 3) { if (!q.ich) { q.x -= ny * 0.012; q.y += nx * 0.012; } continue; }
        S.ereignis.push({ art: "pfahl", x: x + nx * K.PFAHL_R, y: y + ny * K.PFAHL_R, px: x, py: y, kraft: v });
        if (!q.ich && v > 5) { q.lage = LAGE.MUEDE; q.in = 95; q.seit = 0; q.stoesse = 0; }
      }
    }
    // Wie weit die Runde gediehen ist: 0 am Anfang, 1 im 17. Kampf
    const steil = (S) => clamp((S.kampf - 1) / 16, 0, 1.5);

    // Wie oft sie im Gehen einen Haken schlägt (je Schritt): die Junge ab dem zweiten Kampf, andere ab dem sechsten
    function haken(S, g) {
      const ab = [2, 6, 99, 4, 6, 99, 99][g.art], oft = [1, 0.6, 0, 0.8, 0.7, 0, 0][g.art]; return S.kampf < ab ? 0 : oft * clamp(0.005 + 0.0016 * (S.kampf - ab), 0, 0.022);
    }
    // Wie oft sie im Sturm noch umdreht: ab dem siebten Kampf, die Königin ab ihrem zweiten
    const kurve = (S, g) => (g.art === ART.SCHWER || g.art === ART.STUR ? 0 : g.art === ART.KOENIGIN ? (S.kampf >= 10 ? 0.5 : 0) : clamp((S.kampf - 6) * 0.06, 0, 0.6));
    function kuhTakt(S, g) {
      const D = WESEN[g.art], ich = S.ich, k = steil(S), dx = ich.x - g.x, dy = ich.y - g.y, d = laenge(dx, dy) || 0.01, tempo = laenge(g.vx, g.vy), zu = winkel(dy, dx);
      g.seit += 1; g.in -= 1; if (g.konter > 0) g.konter -= 1; if (g.wach > 0) g.wach -= 1;
      // Zieht sich ein Kampf hin, werden sie ungeduldig: Nach zehn Sekunden greifen mehr an, und immer schneller.
      const lang = clamp((S.dauer - 600) / 900, 0, 1), wut = 1 - 0.75 * lang;
      if (g.lage === LAGE.KOMMT) {
        // Von draussen herein: über den Zaun, über die Kante, und sie ist im Kampf.
        if (g.in > 40) return;
        const ziel = S.R - 1.05, r = laenge(g.x, g.y), v = r > ziel ? 3.9 : 0; g.x -= cosinus(g.a) * v * DT; g.y -= sinus(g.a) * v * DT;
        if (r <= ziel) { g.lage = LAGE.LAUF; g.seit = 0; } return;
      }
      if (g.lage === LAGE.LAUF) {
        if (g.bereit > 0) g.bereit -= 1; if (tempo > 2.4) return;
        // Ein Haken: Sie rennt plötzlich zur Seite, und schon schaut sie wieder her.
        if (g.hk > 0) {
          g.hk -= 1; const v = 5.4 + 0.8 * Math.min(1, k); let nx = g.x + cosinus(g.hw) * 0.9, ny = g.y + sinus(g.hw) * 0.9; if (laenge(nx, ny) > randBei(S, nx, ny) - 0.6) { g.hw = winkel(-g.y, -g.x); nx = g.x + cosinus(g.hw); ny = g.y + sinus(g.hw); }
          g.x += cosinus(g.hw) * v * DT; g.y += sinus(g.hw) * v * DT; g.geht = v; g.w += clamp(dreh(g.hw, g.w), -16 * DT, 16 * DT); return;
        }
        if (g.bereit > 20 && d > 1.9 && S.z() < haken(S, g)) { g.hk = 12 + Math.floor(S.z() * 8); g.hw = zu + (S.z() < 0.5 ? -1 : 1) * (1.1 + 0.9 * S.z()); g.wach = Math.max(g.wach, 20); S.ereignis.push({ art: "haken", g }); return; }
        // Wohin sie schaut und geht: jede nach ihrer Art
        let gx = dx / d, gy = dy / d, v = D.gang * (1 + 0.25 * k), wd = 5;
        if (g.art === ART.JUNG) { const s = sinus(S.tick * 0.09 + g.nr * 2) * 0.9, c = cosinus(s), t = sinus(s); const x = gx * c - gy * t; gy = gx * t + gy * c; gx = x; if (d < 1.7) v = 0; }
        else if (g.art === ART.SCHLAU) { const rad = clamp((d - 3) * 0.8, -1, 1), x = gx * rad - gy * g.quer, y = gy * rad + gx * g.quer, l = laenge(x, y) || 1; gx = x / l; gy = y / l; }
        else if (g.art === ART.ZWILLING) {
          // Die beiden nehmen mich in die Zange.
          const p = S.kuehe.find((q) => q !== g && q.art === ART.ZWILLING && q.lage !== LAGE.KOMMT); let zx, zy;
          if (p) { const ex = g.x - p.x, ey = g.y - p.y, l = laenge(ex, ey) || 1; zx = ich.x + ex / l * 3; zy = ich.y + ey / l * 3; } else { zx = ich.x; zy = ich.y; }
          const zr = laenge(zx, zy); if (zr > S.R - 1) { zx *= (S.R - 1) / zr; zy *= (S.R - 1) / zr; }
          const ex = zx - g.x, ey = zy - g.y, l = laenge(ex, ey); if (l > 0.3) { gx = ex / l; gy = ey / l; } else v = 0;
        } else if (g.art === ART.STUR) { wd = 1.7; v = 0; const r = laenge(g.x, g.y); if (r < S.R - 1.5 && r > 0.1) { v = 0.9; gx = g.x / r; gy = g.y / r; } }
        else if (d < 2) v = 0;
        // Nie zu Fuss über die Kante
        const nx = g.x + gx * 0.8, ny = g.y + gy * 0.8; if (laenge(nx, ny) > randBei(S, nx, ny) - 0.55) { if (g.art === ART.SCHLAU) g.quer = -g.quer; const r = laenge(g.x, g.y) || 1; gx = -g.x / r; gy = -g.y / r; }
        g.x += gx * v * DT; g.y += gy * v * DT; g.geht = v;
        g.w += clamp(dreh(zu, g.w), -wd * DT, wd * DT);
        // Höchstens so viele greifen zugleich an; die Zwillinge zählen als eine.
        const los = g.bereit <= 0 && (g.art !== ART.STUR || d < 3.5 || g.seit > 420 * wut); if (!los) return;
        let dran = 0, zw = 0; for (const q of S.kuehe) if (q !== g && (q.lage === LAGE.SCHARR || q.lage === LAGE.STOSS)) { if (q.art === ART.ZWILLING) zw = 1; else dran += 1; }
        if (dran + (g.art === ART.ZWILLING ? 0 : zw) >= 1 + Math.floor(Math.min(12, S.kampf) / 6) + Math.ceil(lang * 4)) return;
        const auf = (q) => { q.lage = LAGE.SCHARR; q.seit = 0; q.in = Math.round(WESEN[q.art].scharr * (1 - 0.3 * Math.min(1.2, k)) * (0.9 + 0.2 * S.z()) * (1 - 0.35 * lang) * (S.kampf < 3 ? 1.2 : 1)); q.stoesse = 0; S.ereignis.push({ art: "scharr", g: q }); };
        auf(g); if (g.art === ART.ZWILLING) for (const q of S.kuehe) if (q !== g && q.art === ART.ZWILLING && q.lage === LAGE.LAUF && laenge(q.vx, q.vy) < 2.4) { auf(q); q.in = g.in; }
        return;
      }
      if (g.lage === LAGE.SCHARR) {
        if (tempo > 4.5) { g.lage = LAGE.LAUF; g.seit = 0; g.bereit = 30 + Math.floor(S.z() * 30); return; }
        // Zuletzt steht die Richtung fest: Dann lässt sich ausweichen.
        // Und je weiter man ist, desto besser schätzt sie, wo ich gleich bin – nur die Trägen nicht.
        if (g.in > 9) { const vor = (0.15 + d / 11) * (g.art === ART.SCHWER || g.art === ART.STUR || S.seit < 24 ? 0 : clamp((S.kampf - 5) / 8, 0, 1)), zw = winkel(dy + ich.vy * vor, dx + ich.vx * vor); g.w += clamp(dreh(zw, g.w), -5 * DT, 5 * DT); }
        if (g.in <= 0) { const v = D.stoss * (0.84 + 0.16 * Math.min(1, S.kampf / 6) + 0.16 * k + 0.35 * lang); g.vx = cosinus(g.w) * v; g.vy = sinus(g.w) * v; g.lage = LAGE.STOSS; g.in = 26; g.seit = 0; const q = kurve(S, g); g.dreht = q > 0 && S.z() < q ? 7 + Math.floor(S.z() * 5) : 0; S.ereignis.push({ art: "stuermt", g }); }
        return;
      }
      // Mitten im Sturm reisst sie herum, dorthin, wo ich jetzt bin.
      if (g.lage === LAGE.STOSS && g.dreht > 0 && g.seit === g.dreht) { const ab = dreh(zu, g.w); if (ab < 1.3 && ab > -1.3 && (ab > 0.1 || ab < -0.1)) { const w = g.w + clamp(ab, -0.75, 0.75); g.vx = cosinus(w) * tempo; g.vy = sinus(w) * tempo; g.w = w; S.ereignis.push({ art: "haken", g, sturm: true }); } }
      if (g.lage === LAGE.STOSS && g.in <= 0) {
        g.stoesse += 1;
        if (g.art === ART.KOENIGIN) { if (g.stoesse < 3) { g.lage = LAGE.SCHARR; g.in = Math.round(30 - 7 * Math.min(1, k)); g.seit = 0; S.ereignis.push({ art: "scharr", g }); } else { g.lage = LAGE.MUEDE; g.in = Math.round(120 - 25 * Math.min(1, k)); g.seit = 0; g.stoesse = 0; S.ereignis.push({ art: "muede", g }); } return; }
        g.lage = LAGE.LAUF; g.seit = 0; g.bereit = Math.round(D.ruhe * (1 - 0.35 * Math.min(1.3, k)) * (0.7 + 0.7 * S.z()) * wut); return;
      }
      if (g.lage === LAGE.MUEDE && g.in <= 0 && tempo < 3) { g.lage = LAGE.LAUF; g.seit = 0; g.bereit = Math.round(D.ruhe * 0.7); return; }
      // Nach dem Ausweichen geht die Schlaue gleich selbst los; die anderen sammeln sich erst.
      if (g.lage === LAGE.WEICHT && g.in <= 0 && g.art !== ART.SCHLAU) { g.lage = LAGE.LAUF; g.seit = 0; g.bereit = 24 + Math.floor(S.z() * 24); return; }
      if (g.lage === LAGE.WEICHT && g.in <= 0) { g.lage = LAGE.SCHARR; g.in = Math.round(34 - 8 * Math.min(1, k)); g.seit = 0; S.ereignis.push({ art: "scharr", g }); }
    }

    // Ein Schritt. hand: { a, b, c } in ganzen Zahlen, je EIN Schritte dieselbe. a, b: wohin meine Kuh geht und wie schnell (gehen);
    // c: ein Stoss, Richtung + 1, und + RICHT, wenn er erst im zweiten der beiden Schritte kam.
    const RUHE = { a: 0, b: 0, c: 0 };
    function schritt(S, hand) {
      if (S.aus) return; const H = hand || RUHE; if (H.c > 0 && (H.c > K.RICHT ? 1 : 0) === S.tick % K.EIN) stossen(S, (H.c - 1) % K.RICHT);
      S.tick += 1; S.dauer += 1; S.seit += 1; if (S.sperre > 0) S.sperre -= 1; const ich = S.ich, boden = K.BODEN[S.gegend];
      ich.px = ich.x; ich.py = ich.y; ich.pw = ich.w; for (const g of S.kuehe) { g.px = g.x; g.py = g.y; g.pw = g.w; g.geht = 0; }
      // Zieht sich ein Kampf hin, bröckelt der Ring ringsum ab; zum nächsten ist er wieder ganz.
      if (S.dauer > K.GEDULD && S.kuehe.length) { S.Rziel = Math.max(K.RENG, S.Rziel - 0.2 * DT); if ((S.dauer - K.GEDULD) % 60 === 1) S.ereignis.push({ art: "eng" }); }
      S.R += clamp(S.Rziel - S.R, -0.01, 0.05);
      for (const g of S.kuehe) kuhTakt(S, g);
      const alle = [ich, ...S.kuehe.filter((g) => g.lage !== LAGE.KOMMT)]; gehen(S, H.a, H.b);
      for (const q of alle) { const b = q.ich ? (S.anlauf ? 0 : boden) : boden * (q.lage === LAGE.STOSS ? 0.84 : 1.08), f = 1 - b * DT; q.vx *= f; q.vy *= f; q.x += q.vx * DT; q.y += q.vy * DT; if (S.gegend === GEGEND.ABEND) pfaehle(S, q); }
      for (let i = 0; i < alle.length; i += 1) for (let j = i + 1; j < alle.length; j += 1) prallen(S, alle[i], alle[j]);
      if (S.gegend === GEGEND.KANTE) bruchTakt(S);
      for (const q of alle) {
        const R = randBei(S, q.x, q.y) + 0.12; if (q.x * q.x + q.y * q.y <= R * R) continue;
        if (q.ich) { const weg = S.tick - S.getroffen < 75; ende(S, weg ? "kuh" + S.von : S.tick - S.prall < 60 ? "prall" : S.gegend === GEGEND.KANTE && S.bruch[teilVon(q.x, q.y)] < 0 && laenge(q.vx, q.vy) < 3 ? "kante" : "rutsch"); return; }
        S.reihe = S.tick - S.zuletzt < K.REIHE ? S.reihe + 1 : 1; S.zuletzt = S.tick;
        const wert = WESEN[q.art].wert, mal = q.konter > 0 ? 2 : 1, p = wert * mal * S.reihe; q.lage = -1;
        S.punkte += p; S.zahl += 1; S.grundpunkte += wert; S.konterpunkte += wert * (mal - 1); S.reihenpunkte += p - wert * mal;
        S.ereignis.push({ art: "raus", g: q, p, reihe: S.reihe, konter: mal > 1 });
      }
      if (S.kuehe.some((g) => g.lage === -1)) S.kuehe = S.kuehe.filter((g) => g.lage !== -1);
      if (!S.kuehe.length) { S.pause += 1; if (S.pause >= (S.kampf % K.BLOCK === 0 ? 80 : 34)) neuerKampf(S); }
    }
    // Die bröckelnde Kante: Ein Stück bekommt Risse, und zwei Sekunden später ist es weg.
    function bruchTakt(S) {
      for (let i = 0; i < K.TEILE; i += 1) if (S.bruch[i] > 0) { S.bruch[i] -= 1; if (S.bruch[i] === 0) { S.bruch[i] = -1; S.ereignis.push({ art: "bruch", i }); } }
      S.bruchIn -= 1; if (S.bruchIn > 0) return; S.bruchIn = 190;
      if (S.bruch.filter((x) => x !== 0).length >= 8) return;
      for (let n = 0; n < 6; n += 1) { const i = Math.floor(S.z() * K.TEILE); if (S.bruch[i] === 0) { S.bruch[i] = 120; S.ereignis.push({ art: "riss", i }); return; } }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const rund = (x) => Math.round(x * 1e5);
    const abdruck = (S) => [S.tick, S.punkte, S.kampf, rund(S.ich.x), rund(S.ich.y), rund(S.ich.vx), rund(S.R), S.bruch.reduce((a, b, i) => a + (b < 0 ? (i + 1) * (i + 3) : 0), 0), ...S.kuehe.flatMap((g) => [g.nr, g.lage, rund(g.x), rund(g.y), rund(g.w)])];

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. verzug: So viele Schritte alt ist,
    // was er sieht · fehler: wie weit er danebenzielt (rad) · takt: wie ungenau er
    // den Augenblick trifft (Schritte) · mut: wie oft er kontert statt ausweicht ·
    // blick: wie gut er die eigene Lage einschätzt
    const GUETE = {
      neuling: { verzug: 26, fehler: 0.24, takt: 12, mut: 0.3, blick: 0.5 }, geuebt: { verzug: 19, fehler: 0.14, takt: 7.5, mut: 0.55, blick: 0.8 },
      koenner: { verzug: 13, fehler: 0.08, takt: 4.5, mut: 0.8, blick: 0.95 }, perfekt: { verzug: 6, fehler: 0.02, takt: 1.5, mut: 1, blick: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 40, plan: null, gesehen: "", film: [], seite: 1, zittert: 0, H: { a: 0, b: 0, c: 0 } }; }
    // Gibt die Hand der nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const ich = S.ich, H = P.H, boden = K.BODEN[S.gegend], streu = () => (P.z() + P.z() + P.z() - 1.5) * 1.15, weit = weite(S.gegend), teil = (w, N) => { const q = w / TAU, n = Math.floor((q - Math.floor(q)) * N); return n >= N ? 0 : n; };
      H.b = H.c = 0; if (P.warte > 0) P.warte -= 2; P.zittert += (streu() * P.fehler - P.zittert) * 0.1;
      // Was er sieht, ist schon eine Weile her.
      P.film.push({ t: S.tick, k: S.kuehe.map((g) => ({ g, nr: g.nr, art: g.art, x: g.x, y: g.y, vx: g.vx, vy: g.vy, w: g.w, lage: g.lage, in: g.in, seit: g.seit, stoesse: g.stoesse, r: g.r, m: g.m })) });
      while (P.film.length > 1 && P.film[1].t <= S.tick - P.verzug) P.film.shift(); const alt = S.tick - P.film[0].t, da = P.film[0].k.filter((q) => S.kuehe.includes(q.g));
      for (const q of da) { q.hx = q.x + q.vx * alt * DT * 0.6; q.hy = q.y + q.vy * alt * DT * 0.6; }
      const gehe = (w, b = 1) => { H.a = 1 + teil(w + P.zittert, K.LENK); H.b = Math.floor(clamp(b, 0, 1) * K.STARK + 0.5); return H; };
      const stoss = (w) => { if (S.sperre > 0) return H; P.warte = P.verzug * 0.9 + 9 + P.z() * 8; H.c = 1 + teil(w + streu() * P.fehler, K.RICHT); return H; };
      const Rda = (x, y) => { let R = S.R; if (S.gegend === GEGEND.KANTE && P.blick > P.z() * 0.4 && S.bruch[teilVon(x, y)] !== 0) R -= K.BRUCH; return R; };
      const heim = winkel(-ich.y, -ich.x), r0 = laenge(ich.x, ich.y);
      // Wer scharrt, dem bleibt man nicht vor der Nase stehen: dorthin, wo drei Schritte Abstand sind und hinter einem noch Platz ist.
      const weg = (q) => { let bw = 0, b = -1e9; for (let i = 0; i < 12; i += 1) { const w = i / 12 * TAU, x = ich.x + cosinus(w) * 1.2, y = ich.y + sinus(w) * 1.2, n = Math.min(3.2, laenge(x - q.hx, y - q.hy)) - Math.max(0, laenge(x, y) - 2.4) * 0.8; if (n > b) { b = n; bw = w; } } return gehe(bw); };
      // 1. Rutscht er hinaus, zieht er dagegen, und reicht das nicht, stösst er zurück zur Mitte.
      const ex = ich.x + ich.vx / boden, ey = ich.y + ich.vy / boden, er = laenge(ex, ey), eigen = S.seit < 60 && S.tick - S.getroffen > S.seit, merkt = eigen ? S.seit : S.tick - S.getroffen;
      if (er > Rda(ex, ey) - 0.3 && laenge(ich.vx, ich.vy) > 4.5 && merkt >= P.verzug * (eigen ? 0.75 : 1)) { P.plan = null; if (S.sperre === 0) return stoss(heim); return gehe(heim); }
      if (r0 > Rda(ich.x, ich.y) - 0.5 && merkt > P.verzug) { P.plan = null; if (merkt > 40) return gehe(heim); }
      // 2. Wer scharrt? Kontern, oder im letzten Augenblick zur Seite.
      let nah = null; for (const q of da) if (q.lage === LAGE.SCHARR || (q.lage === LAGE.STOSS && q.seit < 8)) { const t = q.lage === LAGE.SCHARR ? q.in - alt : 0; if (!nah || t < nah.t) nah = { q, t }; }
      const merk = nah ? `${nah.q.nr}/${nah.q.stoesse}/${S.kampf}/${nah.q.lage === LAGE.STOSS ? nah.q.seit >> 4 : Math.floor((S.tick + nah.t) / 24)}` : "";
      if (nah && !P.plan && P.gesehen !== merk) { P.gesehen = merk; if (P.z() < P.blick) { const d = laenge(nah.q.hx - ich.x, nah.q.hy - ich.y), konter = P.z() < P.mut; P.plan = { g: nah.q.g, wann: S.tick + nah.t + (konter ? clamp((d - 3.6) * 2, 0, 6) + 1 : -6) + streu() * P.takt, konter }; } }
      if (P.plan) {
        const g = P.plan.g, q = da.find((x) => x.g === g); if (!q || S.tick > P.plan.wann + 40 || (q.lage !== LAGE.SCHARR && q.lage !== LAGE.STOSS && S.tick > P.plan.wann)) P.plan = null;
        else {
          const zu = winkel(q.hy - ich.y, q.hx - ich.x), d = laenge(q.hx - ich.x, q.hy - ich.y);
          if (S.tick >= P.plan.wann) {
            if (P.plan.konter) { const tx = ich.x + cosinus(zu) * weit * 0.7, ty = ich.y + sinus(zu) * weit * 0.7, mut = d < 3.4 || laenge(tx, ty) < Rda(tx, ty) - 0.2 || P.z() > P.blick; P.plan = null; if (mut) return stoss(zu); }
            else { const w = zu + P.seite * 1.5; if (S.tick > P.plan.wann + 22) P.plan = null; return gehe(w); }
          } else if (S.tick >= P.plan.wann - 24) {
            // bereit: Er rückt zur Mitte, damit hinter ihm Platz ist, und wählt schon die Seite.
            const a1 = laenge(ich.x + cosinus(zu + 1.5) * 2, ich.y + sinus(zu + 1.5) * 2), a2 = laenge(ich.x + cosinus(zu - 1.5) * 2, ich.y + sinus(zu - 1.5) * 2); P.seite = a1 < a2 ? 1 : -1; if (d < 2.8) return weg(q); return r0 > 1.6 ? gehe(heim, 0.6) : H;
          } else if (d < 2.8) return weg(q);
        }
      }
      // 3. Angreifen: die, die am ehesten über die Kante geht, ohne selbst hinterherzurutschen.
      let ziel = null, bestens = -1e9;
      for (const q of da) {
        if (q.lage === LAGE.KOMMT || (q.lage === LAGE.LAUF && q.seit < 6)) continue; const dx = q.hx - ich.x, dy = q.hy - ich.y, d = laenge(dx, dy); if (d > weit + 0.5) continue;
        if (laenge(q.x + q.vx / boden / 1.1, q.y + q.vy / boden / 1.1) > Rda(q.x, q.y) + 0.1 && P.blick > 0.6) continue; // die ist schon unterwegs
        const r = laenge(q.hx, q.hy) || 0.01, raus = (dx * q.hx + dy * q.hy) / (d * r), v = clamp((K.STOSS - d * boden) / K.STOSS, 0, 1), schwer = gewicht(q, dx / d, dy / d);
        // Wo ich selbst zu liegen käme, ginge der Stoss ins Leere
        const w = winkel(dy, dx), fx = ich.x + cosinus(w) * weit, fy = ich.y + sinus(w) * weit, weg = laenge(fx, fy) - Rda(fx, fy), bx = ich.x + cosinus(w) * weit * 0.72, by = ich.y + sinus(w) * weit * 0.72, sicher = laenge(bx, by) < Rda(bx, by) - 0.15 ? 0 : d < 2.2 && schwer > 0.7 ? 0.7 : 2.4;
        const wert = raus * (r / S.R) * 2.4 + v * 1.4 - schwer * 0.55 - (weg > 0 ? weg * 0.5 * P.blick : 0) - sicher * P.blick * P.blick + (P.z() - 0.5) * (1.2 - P.blick); if (wert > bestens) { bestens = wert; ziel = { q, w, d }; }
      }
      if (ziel && P.warte <= 0 && bestens > 0.4 + 0.5 * P.blick - Math.min(0.9, S.dauer / 900)) return stoss(ziel.w);
      // 4. Sonst läuft er hinter eine: auf die Seite zur Mitte, von wo es hinausgeht. Hält Abstand, solange sie scharrt.
      let nach = null, nd = 1e9; for (const q of da) { if (q.lage === LAGE.KOMMT) continue; const d = laenge(q.hx - ich.x, q.hy - ich.y) - (ziel && ziel.q === q ? 1.5 : 0); if (d < nd) { nd = d; nach = q; } }
      if (nach) { const r = laenge(nach.hx, nach.hy) || 0.01, n = Math.max(-1, r - 2.1) / r, zx = nach.hx * n - ich.x, zy = nach.hy * n - ich.y, l = laenge(zx, zy); let w = winkel(zy, zx);
        // Steht sie selbst im Weg, geht es um sie herum.
        const zu = winkel(nach.hy - ich.y, nach.hx - ich.x), ab = dreh(w, zu); if (laenge(nach.hx - ich.x, nach.hy - ich.y) < 2.3 && ab < 1 && ab > -1) w = zu + (ab >= 0 ? 1.4 : -1.4);
        if (l > 0.35) return gehe(w, 0.25 + l * 0.6); return H;
      }
      return r0 > 1.2 ? gehe(heim, 0.55) : H;
    }

    return { K, DT, HZ, ART, WESEN, LAGE, GEGEND, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, aufstellung, gegendVon, neuerLauf, neuerKampf, randBei, teilVon, stossen, weite, schritt, ende, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("rku-stage");
  if (document.body.dataset.page !== "ringkuh" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("cowFight");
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
    ? cloudApi.register({ key: "lernapp.ringkuh", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    halt: 0, ruck: 0, jubel: 0, neuling: false,
    tafel: null, gezeigt: new Set(), // «Kampf 3 · Die Schwere»
    wechsel: null,          // Übergang in die nächste Gegend: { von, t }
    autopilot: null, autopilotArt: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, zuschauer = null;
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
  // Schleifen (Wind, Publikum …): hier anstellen, in kulissenTakt nachführen
  function kulissenAn() { kulissenAus(); kulissen = [["ringkuh.volk", () => 0.32 + 0.6 * state.jubel, 0]]; }
  function kulissenAus() { for (const k of kulissen) k[3]?.stop?.(); kulissen = []; wetterKulisse = -1; }
  let wetterKulisse = -1; const WETTER = { 1: ["ringkuh.regen", 0.4], 4: ["ringkuh.grillen", 0.3], 5: ["ringkuh.wind", 0.35] };
  function kulissenTakt(S) {
    if (!kulissen.length || !S || !klang()?.kulisse) return;
    if (wetterKulisse !== S.gegend) { wetterKulisse = S.gegend; for (const k of kulissen.splice(1)) k[3]?.stop?.(); const w = WETTER[S.gegend]; if (w) kulissen.push([w[0], () => w[1], 0]); }
    for (const k of kulissen) { k[3] ||= klang().kulisse(k[0], { laut: 0 }); k[3].laut?.(k[1]()); }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "rku-platz"); feld = shell.el("div", "rku-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "rku-canvas"; g = canvas.getContext("2d", { alpha: false }); }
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
  // Hochkant bleibt unter dem Ring Platz für den Daumen.
  function planen() { const h = view.cssH - view.oben; view.s = Math.min(view.cssW / 12.5, h / 10.7); view.ox = view.cssW / 2; view.oy = view.oben + clamp(h * 0.44, 5.35 * view.s, h - 5.1 * view.s); }
  // z ist die Höhe über dem Ring.
  const zuBild = (x, y, z = 0) => [view.ox + x * view.s, view.oy + (y * SEHY - z * SEHZ) * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s / SEHY];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Die Kühe: kleine Figuren aus Ellipsoiden, von schräg oben gesehen
  // ---------------------------------------------------------------------------
  // Eine Kuh ist ein räumliches Modell (x nach vorn, y nach rechts, z nach
  // oben), das je Bild gedreht und auf die Fläche geworfen wird. So stimmt sie
  // aus jeder Richtung, im Stürmen, im Flug und auf dem Rücken.
  // SEHY, SEHZ: wie stark die Tiefe gestaucht ist und wie hoch etwas aufragt.
  const SEHY = 0.76, SEHZ = 0.65;
  // Gezielt wird auf Höhe der Körper: Dort sieht man die Kühe, nicht bei ihren Hufen. Auf ihr liegt auch der Pfeil.
  const ZIELZ = 0.62;
  // Wie jede aussieht: Fell in drei Tönen, Hörner (Länge, Schwung), Zeichen
  const FELL = {
    ich: { f: ["#171311", "#2b2421", "#4b413b"], horn: [0.34, 0.1, 0.13], blesse: 1, socken: 1, band: "#d4231f", glocke: 1, nr: "1" },
    0: { f: ["#4b2513", "#743d21", "#a3623a"], horn: [0.15, 0.05, 0.1], band: "#6b4a2c", glocke: 0.62, jung: 1 },
    1: { f: ["#2f1c12", "#4a2e1e", "#704a33"], horn: [0.34, 0.06, 0.12], band: "#5b3d22", glocke: 0.9, nr: "7" },
    2: { f: ["#140f0c", "#2a201a", "#4d3c31"], horn: [0.36, -0.03, 0.17], band: "#3f2a18", glocke: 1.2, nr: "23", wucht: 1 },
    3: { f: ["#3a3330", "#5d5450", "#8c817a"], horn: [0.46, 0.24, 0.1], band: "#2f5d8c", glocke: 0.8, strich: "#b79c86", nr: "12", schlank: 1 },
    4: { f: ["#3c160c", "#5f2716", "#8a4128"], horn: [0.3, 0.14, 0.11], band: "#e2b53a", glocke: 0.8, stern: 1, marke: "#f2c230", nr: "8" },
    5: { f: ["#33271a", "#544029", "#80673f"], horn: [0.27, -0.12, 0.16], band: "#4a4a42", glocke: 0.95, stirn: "#a58a5c", nr: "40" },
    6: { f: ["#0f0c0b", "#241c19", "#46382f"], horn: [0.45, 0.16, 0.15], band: "#a3171b", glocke: 1.75, kranz: 1, wucht: 1, nr: "1" },
  };
  const HORN = "#f2e6c8", HORNSPITZ = "#3a2f28", BLUMEN = ["#f6d64a", "#fff", "#e24a5a", "#f08ab8", "#6fa8e8"];
  // Drehung: gier (Richtung), nick (Kopf nach unten), roll (auf die Seite)
  function drehung(w, nick, roll) {
    const c = Math.cos(w), s = Math.sin(w), cn = Math.cos(nick), sn = Math.sin(nick), cr = Math.cos(roll), sr = Math.sin(roll);
    return [c * cn, -s * cr + c * sn * sr, s * sr + c * sn * cr, s * cn, c * cr + s * sn * sr, -c * sr + s * sn * cr, -sn, cn * sr, cn * cr];
  }
  const TEIL = []; // wiederverwendet, damit je Bild nichts anfällt
  // o: { w, nick, roll, kopf 0…1 (gesenkt), gang (Phase), lauf 0…1.4, scharr 0…1, zappel, zeit, muede, stroh, blinzel }
  function maleKuh(g, bx, by, s, art, o) {
    const L = FELL[art], [dunkel, fell, glanz] = L.f, M = drehung(o.w, o.nick || 0, o.roll || 0), z0 = 0.68;
    const P = (x, y, z) => { z -= z0; const X = M[0] * x + M[1] * y + M[2] * z, Y = M[3] * x + M[4] * y + M[5] * z, Z = M[6] * x + M[7] * y + M[8] * z + z0; return [bx + X * s, by + (Y * SEHY - Z * SEHZ) * s, Y * SEHZ + Z * SEHY]; };
    TEIL.length = 0;
    // Ein Ellipsoid wird auf der Fläche zur Ellipse; ihre Achsen folgen aus der geworfenen Matrix.
    const ell = (x, y, z, a, b, c, farbe, art2 = 0, kipp = 0) => {
      const p = P(x, y, z), ck = Math.cos(kipp), sk = Math.sin(kipp); let xx = 0, xy = 0, yy = 0;
      for (const [vx, vy, vz] of [[a * ck, 0, -a * sk], [0, b, 0], [c * sk, 0, c * ck]]) { const X = M[0] * vx + M[1] * vy + M[2] * vz, Y = (M[3] * vx + M[4] * vy + M[5] * vz) * SEHY - (M[6] * vx + M[7] * vy + M[8] * vz) * SEHZ; xx += X * X; xy += X * Y; yy += Y * Y; }
      const t = (xx + yy) / 2, d = Math.sqrt(Math.max(0, (xx - yy) * (xx - yy) / 4 + xy * xy)), e = { t: 1, x: p[0], y: p[1], d: p[2], r1: Math.sqrt(t + d) * s, r2: Math.sqrt(Math.max(1e-6, t - d)) * s, w: Math.atan2(2 * xy, xx - yy) / 2, f: farbe, a: art2 }; TEIL.push(e); return e;
    };
    const linie = (punkte, breite, farbe, art2 = 0, tief = 0) => { const q = punkte.map((p) => P(...p)); TEIL.push({ t: 2, q, b: breite * s, f: farbe, a: art2, d: q.reduce((a, p) => a + p[2], 0) / q.length + tief }); return q; };
    const k = o.kopf || 0, W = L.wucht ? 1.14 : L.schlank ? 0.9 : L.jung ? 0.92 : 1, zap = o.zappel || 0, T = o.zeit || 0;
    // Beine
    const beine = [[0.34, 0.2, 0], [0.34, -0.2, Math.PI], [-0.5, 0.19, Math.PI * (o.lauf > 1 ? 0.25 : 1)], [-0.5, -0.19, Math.PI * (o.lauf > 1 ? 0.35 : 0)]];
    beine.forEach(([x, y, ph], i) => {
      let vor = Math.sin((o.gang || 0) + (o.lauf > 1 && i < 2 ? i * 0.4 : ph)) * 0.26 * (o.lauf || 0), hoch = Math.max(0, Math.cos((o.gang || 0) + ph)) * 0.16 * (o.lauf || 0);
      if (o.scharr && i === 0) { vor = 0.16 - 0.42 * o.scharr; hoch = 0.12 * (1 - o.scharr); }
      if (o.muede) y *= 1.25; if (zap) { vor = Math.sin(T * 17 + i * 1.9) * 0.24 * zap; hoch = 0.1 * zap; }
      const hy = y * (o.scharr || o.stemmt ? 1.25 : 1) * W;
      linie([[x, y * W, 0.6], [x + vor * 0.4 + (i < 2 ? 0.03 : -0.05), hy, 0.33 + hoch * 0.6], [x + vor, hy, 0.09 + hoch]], 0.145 * W, L.socken ? "#f1ece2" : dunkel, 3);
      ell(x + vor + 0.02, hy, 0.05 + hoch, 0.09, 0.072, 0.055, "#0d0a09");
    });
    // Schwanz
    const sw = Math.sin(T * (o.scharr ? 11 : 3) + 1) * (o.scharr ? 0.16 : 0.1); linie([[-0.76, 0, 1.02], [-0.92, sw * 0.5, 0.8], [-0.95, sw, 0.46]], 0.045, dunkel, 0, 0.02); ell(-0.96, sw * 1.15, 0.36, 0.055, 0.055, 0.12, dunkel);
    // Euter
    if (!L.jung) ell(-0.32, 0, 0.42, 0.15, 0.13, 0.11, "#c48a78");
    // Rumpf: ein Klumpen aus vier Teilen, ohne Nähte dazwischen
    ell(-0.47, 0, 0.8, 0.33, 0.29 * W, 0.31, fell, 1); ell(-0.1, 0, 0.74, 0.5, 0.32 * W, 0.34, fell, 1); ell(0.3, 0, 0.83, 0.36, 0.33 * W, 0.4, fell, 1);
    const hz = 0.94 - 0.26 * k; ell(0.58, 0, hz + 0.04, 0.31, 0.215 * W, 0.28 * W, fell, 1, 0.35 + 0.5 * k); ell(0.36, 0, 1.03, 0.26, 0.17 * W, 0.17 * W, fell, 1);
    if (L.strich) linie([[-0.7, 0, 1.08], [-0.2, 0, 1.09], [0.36, 0, 1.2]], 0.1, L.strich, 4, 0.2);
    // Halsband und Glocke
    const bx2 = 0.62 + 0.02 * k, bz = hz - 0.02, bk = 0.35 + 0.5 * k; ell(bx2, 0, bz, 0.055, 0.255 * W, 0.3 * W, L.band, 2, bk);
    const gs = 0.105 * L.glocke, gy = Math.sin(T * 9) * 0.05 * (o.lauf || 0.2); ell(bx2 + 0.1 + 0.05 * k, gy, bz - 0.3 * W - gs * 0.45, gs, gs, gs * 1.15, "#d9a02e", 5);
    // Kopf
    const kx = 0.9 + 0.05 * k, kz = hz + 0.05 - 0.26 * k, kk = 0.55 + 0.55 * k, kc = Math.cos(kk), ks = Math.sin(kk), H = (x, y, z) => [kx + x * kc + z * ks, y, kz - x * ks + z * kc];
    for (const v of [-1, 1]) { const p = H(-0.15, 0.24 * v, 0.06); ell(p[0], p[1], p[2], 0.06, 0.12, 0.05, fell, 6); if (L.marke) { const m = H(-0.13, 0.31 * v, 0.05); ell(m[0], m[1], m[2], 0.04, 0.045, 0.05, L.marke); } }
    ell(kx, 0, kz, 0.27, 0.185 * (L.wucht ? 1.1 : 1), 0.185, fell, 6, kk); const mu = H(0.21, 0, -0.02); ell(mu[0], mu[1], mu[2], 0.13, 0.14, 0.12, "#8d7a70", 6, kk); const na = H(0.29, 0, 0); ell(na[0], na[1], na[2], 0.055, 0.105, 0.08, "#2a201d", 0, kk);
    if (L.blesse) { const b = H(0.05, 0, 0.14); ell(b[0], b[1], b[2], 0.21, 0.068, 0.06, "#fbf7ee", 0, kk); } if (L.stern) { const b = H(-0.05, 0, 0.13); ell(b[0], b[1], b[2], 0.06, 0.06, 0.05, "#fbf7ee", 0, kk); } if (L.stirn) { const b = H(-0.07, 0, 0.12); ell(b[0], b[1], b[2], 0.12, 0.13, 0.07, L.stirn, 6, kk); }
    // Augen: zu (müde, getroffen) sind sie Striche
    for (const v of [-1, 1]) { const a = H(0.04, 0.145 * v, 0.1); if (o.muede || o.zu) linie([H(0.0, 0.14 * v, 0.09), H(0.09, 0.14 * v, 0.09)], 0.03, "#0b0808", 0, 0.12); else { const e = ell(a[0], a[1], a[2], 0.06, 0.06, 0.06, "#fff8ea", 7); e.d += 0.04; const b = H(0.085, 0.16 * v, 0.1), e2 = ell(b[0], b[1], b[2], 0.037, 0.037, 0.037, "#120c0a"); e2.d += 0.07; } }
    // Hörner: von der Stirn zur Seite, dann nach vorn und hinauf
    const [hl, hoch, hd] = L.horn; for (const v of [-1, 1]) linie([H(-0.17, 0.07 * v, 0.13), H(-0.17, (0.12 + hl * 0.62) * v, 0.15 + hoch * 0.2), H(-0.02, (0.1 + hl * 0.95) * v, 0.17 + hoch * 0.8), H(0.13 + hl * 0.25, (0.08 + hl * 0.8) * v, 0.2 + hoch * 1.5)], hd * 0.62, HORN, 8, 0.1);
    if (L.kranz) for (let i = 0; i < 11; i += 1) { const a = i / 11 * TAU, b = H(-0.13 + Math.cos(a) * 0.17, Math.sin(a) * 0.25, 0.17); ell(b[0], b[1], b[2], 0.075, 0.075, 0.06, i % 2 ? BLUMEN[i % 5] : "#3f8a3a").d += 0.1; }
    if (o.stroh) for (let i = 0; i < 5; i += 1) linie([H(-0.12 + i * 0.05, -0.12 + i * 0.06, 0.16), H(-0.2 + i * 0.1, -0.24 + i * 0.12, 0.28 + (i % 2) * 0.08)], 0.035, o.stroh, 0, 0.3);
    if (o.zunge) { const z = H(0.27, 0.05, -0.11); ell(z[0], z[1], z[2], 0.045, 0.045, 0.1, "#e0798a"); }

    // Zuerst der dunkle Umriss um alles, dann die Teile von hinten nach vorn
    TEIL.sort((a, b) => a.d - b.d); const rand = Math.max(0.8, 0.03 * s); g.lineCap = "round"; g.lineJoin = "round"; const umriss = "#0c0806";
    const strecke = (q) => { g.beginPath(); g.moveTo(q[0][0], q[0][1]); if (q.length === 4) g.bezierCurveTo(q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]); else for (let i = 1; i < q.length; i += 1) g.lineTo(q[i][0], q[i][1]); };
    g.fillStyle = umriss; g.strokeStyle = umriss; g.beginPath(); for (const p of TEIL) if (p.t === 1) { g.moveTo(p.x + (p.r1 + rand) * Math.cos(p.w), p.y + (p.r1 + rand) * Math.sin(p.w)); g.ellipse(p.x, p.y, p.r1 + rand, p.r2 + rand, p.w, 0, TAU); } g.fill();
    for (const p of TEIL) if (p.t === 2 && p.a !== 4 && p.a !== 8) { strecke(p.q); g.lineWidth = p.b + 2 * rand; g.stroke(); }
    let rumpf = false; const oval = (p, m, dx, dy, f, n = m) => { g.fillStyle = f; g.beginPath(); g.ellipse(p.x + dx * s, p.y + dy * s, p.r1 * m, p.r2 * n, p.w, 0, TAU); g.fill(); };
    for (const p of TEIL) {
      if (p.t === 2) {
        if (p.a === 8) { horn(g, p, rand, umriss); continue; }
        g.lineWidth = p.b; g.strokeStyle = p.f; strecke(p.q); g.stroke(); if (p.a === 3 && L.socken) { g.strokeStyle = dunkel; g.beginPath(); g.moveTo(p.q[0][0], p.q[0][1]); g.lineTo(p.q[1][0], p.q[1][1]); g.stroke(); } continue;
      }
      if (p.a === 1) { if (rumpf) continue; rumpf = true; const R = TEIL.filter((q) => q.a === 1 && q.t === 1); for (const q of R) oval(q, 1, 0, 0, dunkel); for (const q of R) oval(q, 0.9, -0.018, -0.05, fell, 0.84); ruecken(g, P, s, glanz, k); if (L.nr) nummer(g, L, P, M, s); continue; }
      if (p.a === 6) { oval(p, 1, 0, 0, umriss); oval(p, 0.93, 0, 0, p.f === fell ? dunkel : p.f); if (p.f === fell) { oval(p, 0.82, -0.012, -0.025, fell, 0.76); g.globalAlpha = 0.6; oval(p, 0.5, -0.03, -0.06, glanz, 0.34); g.globalAlpha = 1; } else { g.globalAlpha = 0.35; oval(p, 0.6, -0.02, -0.03, "#fff", 0.45); g.globalAlpha = 1; } continue; }
      if (p.a === 5) { oval(p, 1.12, 0, 0, umriss); oval(p, 1, 0, 0, "#a86f16"); oval(p, 0.86, -0.01, -0.015, p.f); oval(p, 0.36, -0.035, -0.045, "#fff1b8"); continue; }
      oval(p, 1, 0, 0, p.f); if (p.a === 2) { g.globalAlpha = 0.3; oval(p, 0.8, -0.03, -0.05, "#fff", 0.35); g.globalAlpha = 1; }
    }
  }
  // Ein Horn: dick an der Stirn, spitz und dunkel am Ende
  function horn(g, p, rand, umriss) {
    const [a, b, c, d] = p.q, N = 7, X = [], Y = []; for (let i = 0; i <= N; i += 1) { const t = i / N, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; X.push(A * a[0] + B * b[0] + C * c[0] + D * d[0]); Y.push(A * a[1] + B * b[1] + C * c[1] + D * d[1]); }
    for (let lage = 0; lage < 2; lage += 1) for (let i = 0; i < N; i += 1) { g.strokeStyle = lage ? (i > N - 3 ? HORNSPITZ : p.f) : umriss; g.lineWidth = p.b * (1.15 - 0.85 * i / N) + (lage ? 0 : 2 * rand); g.beginPath(); g.moveTo(X[i], Y[i]); g.lineTo(X[i + 1], Y[i + 1]); g.stroke(); }
  }
  // Licht auf dem Rücken, vom Schwanz bis in den Nacken
  function ruecken(g, P, s, farbe, k) {
    const q = [P(-0.58, -0.03, 0.98), P(-0.2, -0.05, 0.96), P(0.28, -0.04, 1.08), P(0.54, -0.03, 1.05 - 0.26 * k)]; g.strokeStyle = farbe;
    for (const [b, a] of [[0.3, 0.28], [0.17, 0.4]]) { g.globalAlpha = a; g.lineWidth = b * s; g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.bezierCurveTo(q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]); g.stroke(); } g.globalAlpha = 1;
  }
  // Die weisse Nummer, die den Kühen auf die Flanke gemalt wird
  function nummer(g, L, P, M, s) {
    for (const v of [-1, 1]) {
      const sicht = M[4] * v * SEHZ + M[7] * v * SEHY; if (sicht < 0.3) continue; const c = P(-0.2, 0.31 * v * (L.wucht ? 1.14 : 1), 0.8), ex = P(-0.2 + 0.1 * v, 0.31 * v, 0.8), ez = P(-0.2, 0.31 * v, 0.7);
      const e0 = P(-0.2, 0.31 * v, 0.8);
      g.save(); g.globalAlpha = Math.min(1, (sicht - 0.3) * 4) * 0.92; g.fillStyle = "#f7f2e6"; const m = 40; g.transform((ex[0] - e0[0]) * 10 / m, (ex[1] - e0[1]) * 10 / m, (ez[0] - e0[0]) * 10 / m, (ez[1] - e0[1]) * 10 / m, c[0], c[1]); g.font = `800 ${m * 0.4}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(L.nr, 0, 0); g.restore();
    }
  }
  // Ihr Schatten auf dem Boden
  function maleSchatten(g, x, y, s, w, gr, k = 1) {
    const a = 0.98 * gr, b = 0.42 * gr, c = Math.cos(w), t = Math.sin(w), X1 = a * c, Y1 = a * t * SEHY, X2 = -b * t, Y2 = b * c * SEHY, xx = X1 * X1 + X2 * X2, xy = X1 * Y1 + X2 * Y2, yy = Y1 * Y1 + Y2 * Y2, h = (xx + yy) / 2, d = Math.sqrt((xx - yy) * (xx - yy) / 4 + xy * xy);
    g.globalAlpha = 0.3 * k; g.fillStyle = "#0b0a14"; g.beginPath(); g.ellipse(x + 0.1 * s, y + 0.05 * s, Math.sqrt(h + d) * s, Math.sqrt(Math.max(0, h - d)) * s, Math.atan2(2 * xy, xx - yy) / 2, 0, TAU); g.fill(); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt; z ist die Höhe)
  // ---------------------------------------------------------------------------
  const GZ = -0.62; // so tief liegt der Graben unter dem Ring
  const TEILE = [], TEIL_MAX = 300; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, z, vx, vy, vz, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.max = p.leben = leben; p.r = r; p.f = farbe; p.g = o.g ?? 9; p.bremse = o.bremse ?? 1.6; p.art = o.art || 0; p.w = Math.random() * TAU; p.wd = zufallig(-9, 9); p.wuchs = o.wuchs || 0; p.boden = o.boden ?? 0;
  }
  // Staub: weich, wächst und vergeht
  function staub(x, y, z, n, vx, vy, farbe, r = 0.16, streu = 1) { if (ruhig()) n *= 0.5; for (let i = 0; i < n; i += 1) teil(x + zufallig(-0.2, 0.2), y + zufallig(-0.2, 0.2), z + 0.08, vx + zufallig(-streu, streu), vy + zufallig(-streu, streu), zufallig(0.2, 1), zufallig(0.35, 0.75), r * zufallig(0.6, 1.4), farbe, { g: -0.4, bremse: 3.2, wuchs: 1.4, art: 1 }); }
  function spritzer(x, y, z, n, tempo, farben, r = 0.08, o = {}) { if (ruhig()) n *= 0.4; for (let i = 0; i < n; i += 1) { const w = Math.random() * TAU, t = tempo * zufallig(0.2, 1); teil(x, y, z + 0.1, Math.cos(w) * t, Math.sin(w) * t, zufallig(0.5, 1) * tempo * 0.95, zufallig(0.4, 0.95), r * zufallig(0.5, 1.4), farben[i % farben.length], o); } }
  const ZAHLEN = [];
  function zahl(text, unter, x, y, farbe, gr) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, unter, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 8) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy *= b; p.vz -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.w += p.wd * dt; if (p.z < p.boden + 0.02 && p.vz < 0 && p.art !== 1) { p.z = p.boden + 0.02; p.vz = 0; p.vx *= 0.7; p.vy *= 0.7; p.wd = 0; } }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 1.15) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.jubel = Math.max(0, state.jubel - dt * 0.75);
  }
  // Staub liegt unter den Kühen, alles andere fliegt darüber.
  function maleTeile(unten) {
    for (const p of TEILE) if (p.leben > 0 && (p.art === 1 && p.f !== "#ffffff") === unten) {
      const [x, y] = zuBild(p.x, p.y, p.z), alt = 1 - p.leben / p.max, r = Math.max(0.6, p.r * view.s * (p.art === 1 ? 1 + alt * p.wuchs : 1)); g.fillStyle = p.f;
      if (p.art === 1) { g.globalAlpha = 0.55 * (1 - alt) * Math.min(1, alt * 10); g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, TAU); g.fill(); }
      else { g.globalAlpha = Math.min(1, p.leben / p.max * 2.5); const c = Math.cos(p.w), s = Math.sin(p.w), l = p.art === 2 ? 2.4 : 1, b = p.art === 2 ? 0.28 : 0.75; g.beginPath(); g.moveTo(x + (c * l - s * b) * r, y + (s * l + c * b) * r); g.lineTo(x + (-c * l - s * b) * r, y + (-s * l + c * b) * r); g.lineTo(x + (-c * l + s * b) * r, y + (-s * l - c * b) * r); g.lineTo(x + (c * l + s * b) * r, y + (s * l - c * b) * r); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function wort(text, x, y, gr, farbe, dick = 800, rand = 0.17) { g.font = `${dick} ${Math.round(gr)}px ${schriftArt()}`; if (rand) { g.lineWidth = Math.max(2, gr * rand); g.strokeStyle = "rgba(28,16,10,.72)"; g.strokeText(text, x, y); } g.fillStyle = farbe; g.fillText(text, x, y); }
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) {
      const [bx, by] = zuBild(q.x, q.y, 1), k = q.t < 0.12 ? 0.55 + q.t * 3.75 : 1, gr = Math.max(17, q.gr * view.s) * k, uk = Math.max(12, gr * 0.42), breit = Math.min(view.cssW / 2, 8 + Math.max(q.text.length * gr * 0.34, (q.unter || "").length * uk * 0.29)), x = clamp(bx, breit, view.cssW - breit), y = clamp(by - weich(q.t * 1.4) * view.s * 0.9, view.oben + 26, view.cssH - 22);
      g.globalAlpha = clamp((1.15 - q.t) * 4, 0, 1); wort(q.text, x, y, gr, q.farbe); if (q.unter) wort(q.unter, x, y + gr * 0.72 + 5, uk, "#fff", 700);
    }
    // Welcher Kampf, und wer Neues dabei ist
    const T = state.tafel; if (T && T.t < 1.9 && !state.demo && !state.endet) { const a = clamp(T.t * 7, 0, 1) * clamp((1.9 - T.t) * 4, 0, 1), [x, y0] = zuBild(0, -K.R0), gr = Math.max(17, view.s * 0.62); T.oben ??= Math.max(view.oben, (host.querySelector(".gs-leiste:not([hidden])")?.getBoundingClientRect().bottom || 0) - feld.getBoundingClientRect().top) + gr * 0.95; const y = Math.max(T.oben, y0 - view.s * 1.25); g.globalAlpha = a; wort(T.text, x, y - (1 - clamp(T.t * 5, 0, 1)) * 10, gr, "#fff"); if (T.wer) wort(T.wer, x, y + gr * 0.95, gr * 0.78, "#ffd98a", 700); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Die Gegenden: Farben, Boden, Graben, Kulisse
  // ---------------------------------------------------------------------------
  // oben: Fläche des Rings (Mitte, Rand) · wand: seine Seite · graben: was
  // darum herum liegt und worin man landet · wiese: das Land dahinter
  const UMWELT = [
    { name: "wiese", oben: ["#94c457", "#6fa23f"], wand: ["#8a6238", "#5a3c20"], graben: ["#e2bf6a", "#b98f3c"], wiese: ["#8dbb55", "#5f8f3a"], himmel: ["#8fc7ea", "#d9eef6"], berg: ["#8fa7bd", "#6f8ba4", "#f5fafc"], holz: "#8a5a30", staub: "#cdb383", landet: "heu", stroh: "#f0d070" },
    { name: "regen", oben: ["#86674a", "#5f4731"], wand: ["#5a432d", "#36281a"], graben: ["#6a4f38", "#48351f"], wiese: ["#5f7f4e", "#40593a"], himmel: ["#6d7c86", "#9aa8ac"], berg: ["#5f707a", "#51616b", "#8b999f"], holz: "#5f4630", staub: "#8a6d50", landet: "matsch", stroh: "#5d432c" },
    { name: "arena", oben: ["#ecd09a", "#d2ab6c"], wand: ["#c9bfae", "#8d8475"], graben: ["#d9b982", "#ab8752"], wiese: ["#c4bbaa", "#988f80"], himmel: ["#6fb4e6", "#cfe8f5"], berg: ["#93a9c4", "#7d95b3", "#f7fbff"], holz: "#a89e8c", staub: "#e2c793", landet: "heu", stroh: "#f0d070" },
    { name: "kante", oben: ["#a3a95c", "#7f8442"], wand: ["#5d4a38", "#2f241b"], graben: ["#4a3a2a", "#2c2118"], wiese: ["#7f8a4c", "#565f35"], himmel: ["#b3a58e", "#e6d8bc"], berg: ["#8d8577", "#746d62", "#cfc6b6"], holz: "#6b5338", staub: "#a08a68", landet: "matsch", stroh: "#3b2c1e" },
    { name: "abend", oben: ["#7f9c55", "#5b7c45"], wand: ["#6e4c30", "#432c1c"], graben: ["#c79c52", "#8e6a30"], wiese: ["#5c7a4a", "#3f5a3c"], himmel: ["#473a74", "#e08a5c"], berg: ["#54497c", "#443a68", "#c98a86"], holz: "#6e4627", staub: "#b99d72", landet: "heu", stroh: "#e8c65a" },
    { name: "schnee", oben: ["#f6fafd", "#d3e1ee"], wand: ["#a8c0d6", "#6f8aa6"], graben: ["#e6eef6", "#b9cbdc"], wiese: ["#e9f0f6", "#c3d1de"], himmel: ["#a9bfd2", "#e3ebf2"], berg: ["#a5b8cb", "#8ea5bc", "#ffffff"], holz: "#6b5340", staub: "#f2f7fb", landet: "schnee", stroh: "#ffffff" },
  ];
  // Was im Graben steht: { w: Winkel (0 rechts, π/2 unten), art }
  const DINGE = [
    [{ w: 0.95, art: "heu" }, { w: 2.25, art: "brunnen" }, { w: 4.05, art: "heu" }, { w: 5.35, art: "heu" }],
    [{ w: 0.95, art: "brunnen" }, { w: 4.0, art: "heu" }],
    [{ w: 0.9, art: "ballen" }, { w: 2.25, art: "ballen" }, { w: 4.0, art: "ballen" }, { w: 5.4, art: "ballen" }],
    [],
    [{ w: 0.95, art: "ballen" }, { w: 2.25, art: "heu" }, { w: 4.05, art: "ballen" }, { w: 5.35, art: "heu" }],
    [{ w: 2.2, art: "schneemann" }, { w: 1.0, art: "haufen" }, { w: 5.3, art: "haufen" }],
  ];
  const DINGR = 6.12;
  const farbmix = (a, b, t) => { const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = n(a), y = n(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(",")})`; };
  const scheibe = (q, x, y, r, f, z = 0) => { const [bx, by] = zuBild(x, y, z); q.fillStyle = f; q.beginPath(); q.ellipse(bx, by, r * view.s, r * view.s * SEHY, 0, 0, TAU); q.fill(); };

  // Tannen, Chalets, Zelte: was draussen auf der Wiese steht
  function tanne(q, x, y, s, u, z) {
    const h = s * (1.9 + z() * 1.1), b = h * 0.3, f = u === 5 ? ["#4d6b63", "#37524d"] : u === 4 ? ["#2f4a40", "#22382f"] : u === 1 ? ["#38553c", "#2a402d"] : ["#3f7040", "#2c5531"];
    q.fillStyle = "rgba(10,14,20,.22)"; q.beginPath(); q.ellipse(x + b * 0.4, y, b * 1.1, b * 0.45, 0, 0, TAU); q.fill(); q.fillStyle = "#5a3d26"; q.fillRect(x - b * 0.1, y - h * 0.14, b * 0.2, h * 0.16);
    for (let i = 0; i < 4; i += 1) { const y0 = y - h * (0.1 + i * 0.2), w = b * (1 - i * 0.2); q.fillStyle = f[1]; q.beginPath(); q.moveTo(x - w, y0); q.lineTo(x, y0 - h * 0.36); q.lineTo(x + w, y0); q.quadraticCurveTo(x, y0 + h * 0.06, x - w, y0); q.fill(); q.fillStyle = u === 5 ? "#f3f8fc" : f[0]; q.beginPath(); q.moveTo(x - w * 0.86, y0 - h * 0.02); q.lineTo(x, y0 - h * 0.35); q.lineTo(x + w * 0.1, y0 - h * 0.03); q.quadraticCurveTo(x - w * 0.4, y0 + h * 0.01, x - w * 0.86, y0 - h * 0.02); q.fill(); }
  }
  function chalet(q, x, y, s, u) {
    const b = s * 2.6, h = s * 1.15, d = s * 1.25; q.fillStyle = "rgba(10,14,20,.25)"; q.beginPath(); q.ellipse(x + b * 0.1, y, b * 0.62, s * 0.35, 0, 0, TAU); q.fill();
    q.fillStyle = "#cfc6b6"; q.fillRect(x - b * 0.42, y - h * 0.4, b * 0.84, h * 0.42); q.fillStyle = u === 4 ? "#6a3f22" : "#8a5128"; q.beginPath(); q.moveTo(x - b * 0.42, y - h * 0.36); q.lineTo(x - b * 0.42, y - h); q.lineTo(x, y - h - d * 0.62); q.lineTo(x + b * 0.42, y - h); q.lineTo(x + b * 0.42, y - h * 0.36); q.fill();
    q.strokeStyle = "rgba(40,20,8,.35)"; q.lineWidth = Math.max(0.6, s * 0.03); for (let i = 1; i < 5; i += 1) { q.beginPath(); q.moveTo(x - b * 0.42, y - h * (0.36 + i * 0.14)); q.lineTo(x + b * 0.42, y - h * (0.36 + i * 0.14)); q.stroke(); }
    q.fillStyle = u === 5 ? "#f7fbfe" : "#6e675e"; q.beginPath(); q.moveTo(x - b * 0.56, y - h * 0.86); q.lineTo(x, y - h - d * 0.86); q.lineTo(x + b * 0.56, y - h * 0.86); q.lineTo(x + b * 0.5, y - h * 0.72); q.lineTo(x, y - h - d * 0.6); q.lineTo(x - b * 0.5, y - h * 0.72); q.fill();
    for (const i of [-1, 0, 1]) { q.fillStyle = u === 4 ? "#ffd67a" : "#3b3a42"; q.fillRect(x + i * b * 0.22 - b * 0.06, y - h * 0.92, b * 0.12, h * 0.26); q.fillStyle = "#d23a34"; q.fillRect(x + i * b * 0.22 - b * 0.075, y - h * 0.67, b * 0.15, h * 0.09); }
  }
  function zelt(q, x, y, s, f) { const b = s * 1.5, h = s * 1.1; q.fillStyle = "rgba(10,14,20,.22)"; q.beginPath(); q.ellipse(x, y, b * 0.7, s * 0.3, 0, 0, TAU); q.fill(); for (let i = 0; i < 6; i += 1) { q.fillStyle = i % 2 ? "#fbf4e4" : f; q.beginPath(); q.moveTo(x - b * 0.6 + i * b * 0.2, y - h * 0.55); q.lineTo(x, y - h * 1.35); q.lineTo(x - b * 0.4 + i * b * 0.2, y - h * 0.55); q.fill(); q.fillRect(x - b * 0.6 + i * b * 0.2, y - h * 0.56, b * 0.2 + 0.5, h * 0.16); } q.strokeStyle = "#7a5a38"; q.lineWidth = Math.max(1, s * 0.05); for (const i of [-1, 1]) { q.beginPath(); q.moveTo(x + i * b * 0.52, y - h * 0.4); q.lineTo(x + i * b * 0.52, y); q.stroke(); } q.fillStyle = "#6a4a2c"; q.fillRect(x - b * 0.4, y - h * 0.28, b * 0.8, h * 0.22); }
  function fels(q, x, y, s, z, hell = "#a9a59b", dunkel = "#77736b") { const r = s * (0.3 + z() * 0.35); q.fillStyle = dunkel; q.beginPath(); q.moveTo(x - r, y); q.lineTo(x - r * 0.7, y - r * 0.7); q.lineTo(x + r * 0.1, y - r); q.lineTo(x + r * 0.9, y - r * 0.45); q.lineTo(x + r, y); q.fill(); q.fillStyle = hell; q.beginPath(); q.moveTo(x - r * 0.7, y - r * 0.7); q.lineTo(x + r * 0.1, y - r); q.lineTo(x + r * 0.3, y - r * 0.5); q.lineTo(x - r * 0.4, y - r * 0.3); q.fill(); }

  // Alles, was hinter und um den Ring stillsteht. Wird einmal gemalt.
  function maleGrund(u) {
    const c = leinwand(canvas.width, canvas.height), q = c.getContext("2d", { alpha: false }), U = UMWELT[u], { s, cssW: w, cssH: h, ox, oy } = view, z = kern.wuerfel(77 + u * 13), H = GZ; q.scale(view.dpr, view.dpr);
    const v = q.createLinearGradient(0, 0, 0, h); v.addColorStop(0, U.wiese[1]); v.addColorStop(0.45, U.wiese[0]); v.addColorStop(1, U.wiese[1]); q.fillStyle = v; q.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) { q.globalAlpha = 0.1; q.fillStyle = i % 2 ? U.wiese[0] : U.wiese[1]; q.beginPath(); q.ellipse(z() * w, z() * h, s * (0.8 + z() * 2), s * (0.3 + z() * 0.6), 0, 0, TAU); q.fill(); } q.globalAlpha = 1;
    // Oben, wo Platz ist: Himmel und Berge
    const hz = zuBild(0, -10.3, H)[1];
    if (hz > 24) {
      const hi = q.createLinearGradient(0, 0, 0, hz); hi.addColorStop(0, U.himmel[0]); hi.addColorStop(1, U.himmel[1]); q.fillStyle = hi; q.fillRect(0, 0, w, hz);
      for (let e = 0; e < 2; e += 1) { let x = -30, i = 0; const zacken = []; while (x < w + 60) { zacken.push([x, hz - (i % 2 ? 0.95 - z() * 0.25 : 0.35 + z() * 0.2) * hz * (e ? 0.62 : 0.88)]); x += s * (1.2 + z() * 1.6) * (e ? 0.9 : 1.2); i += 1; } q.fillStyle = U.berg[e]; q.beginPath(); q.moveTo(-40, hz + 2); for (const p of zacken) q.lineTo(...p); q.lineTo(w + 60, hz + 2); q.fill(); if (!e) { q.fillStyle = U.berg[2]; for (let k = 1; k < zacken.length - 1; k += 2) { const [a, b] = zacken[k], g1 = (hz - b) * 0.3; q.beginPath(); q.moveTo(a, b); q.lineTo(a - g1 * 0.8, b + g1); q.lineTo(a - g1 * 0.2, b + g1 * 0.7); q.lineTo(a + g1 * 0.2, b + g1 * 1.1); q.lineTo(a + g1 * 0.8, b + g1 * 0.9); q.fill(); } } }
      const n = q.createLinearGradient(0, hz - 14, 0, hz + 16); n.addColorStop(0, "rgba(255,255,255,0)"); n.addColorStop(0.5, u === 4 ? "rgba(240,160,120,.35)" : "rgba(255,255,255,.4)"); n.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = n; q.fillRect(0, hz - 14, w, 30);
    }
    // Stufen der Arena, sonst Wiese mit Wegen, Tannen, Chalets
    if (u === 2) for (let r = 16.6; r > 7.4; r -= 0.78) { scheibe(q, 0, 0, r, "#8a8172", H + 0.02); scheibe(q, 0, 0, r - 0.06, r % 1.56 < 0.78 ? "#c9c0af" : "#beb4a2", H + 0.14); }
    else { q.strokeStyle = farbmix(U.wiese[0], U.wand[0], 0.35); q.lineCap = "round"; for (const [b, a] of [[1.5, 0.35], [1.15, 0.8]]) for (const d of [-1, 1]) { const p = [6.4, 10, 14, 22].map((r, i) => zuBild(d * r, [0, 0.1, -0.35, 0.5][i], H)); q.globalAlpha = a; q.lineWidth = b * s * SEHY; q.beginPath(); q.moveTo(...p[0]); q.bezierCurveTo(...p[1], ...p[2], ...p[3]); q.stroke(); } q.globalAlpha = 1; }
    const dort = []; if (u !== 2) for (let r = 10.9; r < 21; r += 1.55) for (let a = z() * 0.3; a < TAU; a += 2.1 / r * (0.8 + z() * 0.5)) { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (Math.abs(y) < 1.9) continue; const [bx, by] = zuBild(x, y, H); if (bx < -2 * s || bx > w + 2 * s || by > h + 3 * s || by < Math.max(hz + s * 0.25, -s)) continue; dort.push({ bx, by, k: z() }); }
    dort.sort((a, b) => a.by - b.by); let haus = 0;
    for (const d of dort) { if (d.k < (u === 3 ? 0.3 : 0.5)) tanne(q, d.bx, d.by, s, u, z); else if (d.k < 0.57 && haus < 3 && u !== 3) { haus += 1; chalet(q, d.bx, d.by, s, u); } else if (d.k < 0.65 && u !== 3) zelt(q, d.bx, d.by, s, ["#d8433b", "#2f6fb0", "#e0a32c"][Math.floor(z() * 3)]); else if (d.k < 0.78) fels(q, d.bx, d.by, s, z, u === 5 ? "#f2f7fb" : undefined); else if (u === 0) for (let i = 0; i < 7; i += 1) { q.fillStyle = ["#fff", "#f6d64a", "#d86aa0"][i % 3]; q.beginPath(); q.arc(d.bx + (z() - 0.5) * s * 1.6, d.by + (z() - 0.5) * s * 0.8, Math.max(0.8, s * 0.045), 0, TAU); q.fill(); } }
    // Der Platz, auf dem die Leute stehen, und der Graben
    if (u !== 2) { q.globalAlpha = 0.5; scheibe(q, 0, 0, 10.1, farbmix(U.wiese[1], U.wand[0], 0.5), H); q.globalAlpha = 1; }
    const [gx, gy] = zuBild(0, 0, H); scheibe(q, 0, 0, 7.02, U.graben[1], H); const gr = q.createRadialGradient(gx, gy, 4.6 * s, gx, gy, 7 * s); gr.addColorStop(0, U.graben[1]); gr.addColorStop(0.55, U.graben[0]); gr.addColorStop(1, U.graben[1]);
    q.save(); q.beginPath(); q.ellipse(gx, gy, 6.92 * s, 6.92 * s * SEHY, 0, 0, TAU); q.clip(); q.save(); q.translate(gx, gy); q.scale(1, SEHY); q.translate(-gx, -gy); q.fillStyle = gr; q.fillRect(gx - 7 * s, gy - 7 * s, 14 * s, 14 * s); q.restore();
    q.lineCap = "round"; for (let i = 0; i < 620; i += 1) { const a = z() * TAU, r = 4.4 + z() * 2.6, [x, y] = zuBild(Math.cos(a) * r, Math.sin(a) * r, H);
      if (U.landet === "heu") { const l = s * (0.1 + z() * 0.2), t = z() * TAU; q.strokeStyle = i % 3 ? "#f3d98a" : "#9a742c"; q.globalAlpha = 0.55; q.lineWidth = Math.max(0.6, s * 0.03); q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l * 0.7); q.stroke(); }
      else if (i % 4 === 0) { q.globalAlpha = U.landet === "schnee" ? 0.5 : 0.28; q.fillStyle = i % 8 ? U.graben[1] : U.landet === "schnee" ? "#fff" : "#c9b79a"; q.beginPath(); q.ellipse(x, y, s * (0.1 + z() * 0.35), s * (0.05 + z() * 0.12), 0, 0, TAU); q.fill(); } }
    q.globalAlpha = 1; q.restore();
    maleZaun(q, u, false); return c;
  }
  // Der Zaun rund um den Graben: hinten gehört er zum Grund, vorne liegt er über allem.
  const ZAUN = 7.05;
  function maleZaun(q, u, vorn) {
    const s = view.s, U = UMWELT[u], n = 34, an = (i) => i / n * TAU, frei = (a) => Math.abs(Math.sin(a)) < 0.17, ort = (a, z) => zuBild(Math.cos(a) * ZAUN, Math.sin(a) * ZAUN, GZ + z); q.lineCap = "round";
    for (const hoch of [0.32, 0.62]) { q.strokeStyle = u === 2 ? "#d9d0c0" : farbmix(U.holz, "#ffffff", hoch > 0.5 ? 0.22 : 0.08); q.lineWidth = s * (u === 2 ? 0.26 : 0.085); let offen = false; q.beginPath(); for (let i = 0; i <= n * 2; i += 1) { const a = i / 2 / n * TAU; if ((Math.sin(a) > 0.02) !== vorn || frei(a)) { offen = false; continue; } const p = ort(a, hoch); if (offen) q.lineTo(...p); else { q.moveTo(...p); offen = true; } } q.stroke(); }
    for (let i = 0; i < n; i += 1) {
      const a = an(i); if ((Math.sin(a) > 0.02) !== vorn || frei(a)) continue; const [x, y] = ort(a, 0), t = ort(a, 0.8)[1]; q.strokeStyle = u === 2 ? "#a79d8c" : U.holz; q.lineWidth = s * 0.14; q.beginPath(); q.moveTo(x, y); q.lineTo(x, t); q.stroke(); q.strokeStyle = "rgba(255,255,255,.22)"; q.lineWidth = s * 0.04; q.beginPath(); q.moveTo(x - s * 0.03, y); q.lineTo(x - s * 0.03, t); q.stroke();
      if (u === 5) { q.fillStyle = "#fff"; q.beginPath(); q.ellipse(x, t, s * 0.12, s * 0.08, 0, 0, TAU); q.fill(); }
      if (u === 0 || u === 2) { const [mx, my] = ort(a + TAU / n / 2, 0.62); q.fillStyle = ["#d8322c", "#fff", "#f2c230", "#2f6fb0"][i % 4]; q.beginPath(); q.moveTo(mx - s * 0.13, my); q.lineTo(mx + s * 0.13, my); q.lineTo(mx, my + s * 0.27); q.fill(); }
      if (u === 4) { const [mx, my] = ort(a, 1.05); q.fillStyle = ["#ffe6a0", "#ffb066", "#ff8a70"][i % 3]; q.beginPath(); q.arc(mx, my, s * 0.085, 0, TAU); q.fill(); }
    }
  }

  // Der Ring selbst: eine Platte mit Kante, neu gemalt, wenn ein Stück fehlt.
  const kante = (a, bruch) => { let r = K.R0 + Math.sin(a * 7 + 1) * 0.045 + Math.sin(a * 17) * 0.03; if (bruch) { const i = kern.teilVon(Math.cos(a), Math.sin(a)); if (bruch[i] < 0) r -= K.BRUCH - Math.sin(a * 41) * 0.09 - Math.sin(a * 67) * 0.06; } return r; };
  function malePlatte(u, bruch) {
    const s = view.s, U = UMWELT[u], rx = (K.R0 + 0.35) * s, ob = (K.R0 * SEHY + 0.4) * s, wand = -GZ * SEHZ * s, c = leinwand(2 * rx * view.dpr, (2 * ob + wand) * view.dpr), q = c.getContext("2d"), z = kern.wuerfel(311 + u * 7); q.scale(view.dpr, view.dpr); q.translate(rx, ob);
    const weg = (dy, k = 1) => { q.beginPath(); for (let i = 0; i < 168; i += 1) { const a = i / 168 * TAU, r = kante(a, bruch) * k * s; q.lineTo(Math.cos(a) * r, Math.sin(a) * r * SEHY + dy); } q.closePath(); };
    for (let i = 12; i >= 0; i -= 1) { weg(wand * i / 12); q.fillStyle = farbmix(U.wand[0], U.wand[1], i / 12); q.fill(); }
    // Steine, Bretter oder Erdschichten in der Wand
    for (let i = 0; i < 64; i += 1) { const a = (i + 0.5) / 64 * Math.PI, r = kante(a, bruch) * s, x = Math.cos(a) * r, y = Math.sin(a) * r * SEHY; if (u === 2) { q.strokeStyle = "rgba(70,62,50,.5)"; q.lineWidth = Math.max(0.8, s * 0.03); q.beginPath(); q.moveTo(x, y + 1); q.lineTo(x, y + wand); q.stroke(); } else { q.fillStyle = z() < 0.5 ? farbmix(U.wand[0], "#ffffff", 0.18) : farbmix(U.wand[1], "#000000", 0.15); q.globalAlpha = 0.7; q.beginPath(); q.ellipse(x, y + wand * (0.3 + z() * 0.5), s * (0.05 + z() * 0.12), s * (0.03 + z() * 0.05), 0, 0, TAU); q.fill(); q.globalAlpha = 1; } }
    weg(0); const v = q.createRadialGradient(-s, -s, s, 0, 0, 5.4 * s); v.addColorStop(0, U.oben[0]); v.addColorStop(1, U.oben[1]); q.fillStyle = v; q.fill(); q.save(); q.clip();
    const irgend = () => { const a = z() * TAU, r = Math.sqrt(z()) * 5.1; return [Math.cos(a) * r * s, Math.sin(a) * r * s * SEHY, a, r]; };
    const fleck = (n, f, alpha, r1, r2) => { q.fillStyle = f; q.globalAlpha = alpha; for (let i = 0; i < n; i += 1) { const [x, y] = irgend(), r = s * (r1 + z() * r2); q.beginPath(); q.ellipse(x, y, r, r * 0.55, z(), 0, TAU); q.fill(); } q.globalAlpha = 1; };
    if (u === 0 || u === 3 || u === 4) {
      // Gras: Mähstreifen, in der Mitte zertrampelt, Büschel und Blumen
      q.globalAlpha = 0.09; q.fillStyle = "#fff"; for (let i = -6; i < 6; i += 2) { q.save(); q.transform(1, 0, -0.3, 1, 0, 0); q.fillRect(i * s, -5 * s, s, 10 * s); q.restore(); } q.globalAlpha = 1;
      fleck(u === 3 ? 40 : 26, u === 3 ? "#8b7a55" : "#a88a52", 0.16, 0.3, 0.9); for (let i = 0; i < 24; i += 1) { q.fillStyle = "#9b7c48"; q.globalAlpha = 0.13; const a = z() * TAU, r = z() * 2.3; q.beginPath(); q.ellipse(Math.cos(a) * r * s, Math.sin(a) * r * s * SEHY, s * (0.4 + z() * 0.8), s * (0.25 + z() * 0.45), 0, 0, TAU); q.fill(); } q.globalAlpha = 1;
      q.lineCap = "round"; for (let i = 0; i < 260; i += 1) { const [x, y, , r] = irgend(); if (r < 2.4 && z() < 0.6) continue; q.strokeStyle = i % 2 ? farbmix(U.oben[1], "#20401c", 0.4) : farbmix(U.oben[0], "#ffffff", 0.18); q.lineWidth = Math.max(0.7, s * 0.032); for (const d of [-0.05, 0, 0.05]) { q.beginPath(); q.moveTo(x + d * s, y); q.lineTo(x + d * 2.4 * s, y - s * (0.1 + z() * 0.08)); q.stroke(); } }
      if (u !== 3) for (let i = 0; i < 46; i += 1) { const [x, y, , r] = irgend(); if (r < 2.2) continue; q.fillStyle = ["#fff", "#fff", "#f6d64a", "#e58ab0"][i % 4]; q.beginPath(); q.arc(x, y, Math.max(0.9, s * 0.045), 0, TAU); q.fill(); } else for (let i = 0; i < 12; i += 1) { const [x, y] = irgend(); fels(q, x, y, s * 0.45, z); }
    } else if (u === 1) {
      fleck(60, "#3f2e1e", 0.16, 0.2, 0.8); fleck(30, "#a9896a", 0.14, 0.2, 0.7);
      for (let i = 0; i < 120; i += 1) { const [x, y] = irgend(); q.fillStyle = "rgba(38,26,16,.42)"; for (const d of [-1, 1]) { q.beginPath(); q.ellipse(x + d * s * 0.035, y, s * 0.03, s * 0.055, d * 0.2, 0, TAU); q.fill(); } }
      for (let i = 0; i < 9; i += 1) { const a = i * 2.4, r = 1 + (i % 4) * 1.05, x = Math.cos(a) * r * s, y = Math.sin(a) * r * s * SEHY, b = s * (0.5 + z() * 0.5); q.fillStyle = "#4a3827"; q.beginPath(); q.ellipse(x, y, b * 1.08, b * 0.5, 0, 0, TAU); q.fill(); q.fillStyle = "#8fa0a6"; q.beginPath(); q.ellipse(x, y + s * 0.02, b, b * 0.43, 0, 0, TAU); q.fill(); q.fillStyle = "rgba(235,243,246,.6)"; q.beginPath(); q.ellipse(x - b * 0.25, y - b * 0.1, b * 0.5, b * 0.12, -0.1, 0, TAU); q.fill(); }
    } else if (u === 2) {
      q.strokeStyle = "rgba(150,108,52,.28)"; q.lineWidth = Math.max(0.8, s * 0.035); for (let r = 0.5; r < 5.3; r += 0.19) { q.beginPath(); q.ellipse(0, 0, r * s, r * s * SEHY, 0, z() * 6, z() * 6 + 4.4); q.stroke(); } fleck(50, "#b98c4c", 0.12, 0.2, 0.7);
      q.strokeStyle = "rgba(255,255,255,.55)"; q.lineWidth = s * 0.07; q.beginPath(); q.ellipse(0, 0, 1.3 * s, 1.3 * s * SEHY, 0, 0, TAU); q.stroke();
    } else {
      fleck(40, "#b7cde0", 0.25, 0.3, 0.9); for (let i = 0; i < 9; i += 1) { const [x, y] = irgend(), b = s * (0.6 + z() * 0.9); q.fillStyle = "rgba(150,196,226,.55)"; q.beginPath(); q.ellipse(x, y, b, b * 0.45, 0, 0, TAU); q.fill(); q.strokeStyle = "rgba(255,255,255,.85)"; q.lineWidth = Math.max(0.8, s * 0.04); q.beginPath(); q.moveTo(x - b * 0.5, y - b * 0.05); q.lineTo(x + b * 0.1, y - b * 0.2); q.moveTo(x - b * 0.1, y + b * 0.12); q.lineTo(x + b * 0.4, y - b * 0.04); q.stroke(); }
      for (let i = 0; i < 90; i += 1) { const [x, y] = irgend(); q.fillStyle = "rgba(110,140,170,.35)"; q.beginPath(); q.ellipse(x, y, s * 0.05, s * 0.04, 0, 0, TAU); q.fill(); }
    }
    q.restore(); q.lineJoin = "round"; weg(0); q.strokeStyle = farbmix(U.oben[1], "#000000", 0.25); q.lineWidth = Math.max(1.2, s * 0.06); q.stroke(); weg(-s * 0.03, 0.988); q.strokeStyle = "rgba(255,255,255,.3)"; q.lineWidth = Math.max(1, s * 0.045); q.stroke();
    // Gras, das über die vordere Kante hängt; im Winter Eiszapfen
    if (u !== 2) for (let i = 0; i < 90; i += 1) { const a = z() * Math.PI, r = kante(a, bruch) * s, x = Math.cos(a) * r, y = Math.sin(a) * r * SEHY; q.strokeStyle = u === 5 ? "#eaf4fb" : farbmix(U.oben[1], "#000000", 0.12); q.lineWidth = Math.max(1, s * 0.05); q.beginPath(); q.moveTo(x, y - 1); q.lineTo(x + (z() - 0.5) * s * 0.08, y + s * (0.06 + z() * 0.14)); q.stroke(); }
    return { c, rx, ob, w: 2 * rx, h: 2 * ob + wand };
  }

  // Das Publikum: kleine Figuren, einmal gemalt, dann nur noch aufgelegt
  const LEUTE = 14, LW = 1.05, LH = 1.75;
  function maleLeute(u) {
    const s = view.s, b = Math.ceil(LW * s * view.dpr) / view.dpr, h = Math.ceil(LH * s * view.dpr) / view.dpr, c = leinwand(b * LEUTE * view.dpr, h * 4 * view.dpr), q = c.getContext("2d"), z = kern.wuerfel(901 + u * 5), dim = u === 4 ? 0.36 : u === 1 ? 0.16 : 0, ton = (f) => farbmix(f, u === 4 ? "#1b1a40" : "#2c3a44", dim); q.scale(view.dpr, view.dpr);
    const jacke = ["#c8372f", "#2f5f9e", "#3f7d46", "#e0b040", "#6b4f9a", "#efe6d2", "#8a4a2a", "#3b3f4c", "#d77f3a", "#5aa0a8"], haut = ["#f0c9a4", "#e3b088", "#c98d62", "#8f5d3c", "#f5d6b8"], haar = ["#3a2a20", "#6b4526", "#c79a4e", "#9a9a96", "#1d1917", "#8d3b1e"];
    for (let i = 0; i < LEUTE; i += 1) {
      const J = ton(jacke[(i * 7 + 3) % 10]), S = ton(haut[Math.floor(z() * 5)]), A = ton(haar[Math.floor(z() * 6)]), hut = Math.floor(z() * 5), g1 = 0.9 + z() * 0.2, dick = 0.9 + z() * 0.3, H = ton(["#4a3a2a", "#c8372f", "#e9dcc0", "#2f4f38", "#2f5f9e"][Math.floor(z() * 5)]);
      for (let k = 0; k < 4; k += 1) {
        const hinten = k > 1, hoch = k % 2 === 1; q.save(); q.beginPath(); q.rect(i * b, k * h, b, h); q.clip(); q.translate((i + 0.5) * b, (k + 1) * h - s * 0.08); q.scale(s * g1, s * g1); q.lineCap = "round"; q.lineJoin = "round";
        q.fillStyle = "rgba(10,12,20,.25)"; q.beginPath(); q.ellipse(0.04, 0, 0.27, 0.09, 0, 0, TAU); q.fill();
        q.strokeStyle = ton("#2e3440"); q.lineWidth = 0.15; for (const d of [-1, 1]) { q.beginPath(); q.moveTo(d * 0.09, -0.35); q.lineTo(d * 0.1, -0.03); q.stroke(); }
        const arm = () => { q.strokeStyle = farbmix("#000000", "#ffffff", 0); q.strokeStyle = J; q.lineWidth = 0.13; for (const d of [-1, 1]) { q.beginPath(); q.moveTo(d * 0.2 * dick, -0.78); if (hoch) q.lineTo(d * 0.33, -1.12); else q.lineTo(d * 0.27 * dick, -0.45); q.stroke(); q.fillStyle = S; q.beginPath(); q.arc(d * (hoch ? 0.34 : 0.27 * dick), hoch ? -1.17 : -0.41, 0.065, 0, TAU); q.fill(); } };
        if (!hinten) arm(); q.fillStyle = J; q.beginPath(); q.roundRect(-0.23 * dick, -0.88, 0.46 * dick, 0.6, 0.13); q.fill(); q.fillStyle = "rgba(255,255,255,.16)"; q.beginPath(); q.roundRect(-0.2 * dick, -0.86, 0.13, 0.5, 0.06); q.fill(); if (!hinten && i % 3 === 0) { q.fillStyle = "rgba(0,0,0,.25)"; q.fillRect(-0.015, -0.84, 0.03, 0.52); } if (hinten) arm();
        q.fillStyle = S; q.beginPath(); q.arc(0, -1.04, 0.175, 0, TAU); q.fill();
        q.fillStyle = A; if (hinten) { q.beginPath(); q.arc(0, -1.06, 0.18, 0, TAU); q.fill(); } else { q.beginPath(); q.arc(0, -1.07, 0.18, Math.PI * 1.02, TAU * 0.99); q.quadraticCurveTo(0, -1.13, -0.18, -1.07); q.fill(); q.fillStyle = "#1c1614"; for (const d of [-1, 1]) { q.beginPath(); q.arc(d * 0.065, -1.02, 0.022, 0, TAU); q.fill(); } if (hoch) { q.beginPath(); q.ellipse(0, -0.95, 0.045, 0.05, 0, 0, TAU); q.fill(); } }
        if (u === 5) { q.fillStyle = H; q.beginPath(); q.arc(0, -1.1, 0.19, Math.PI, TAU); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(0, -1.3, 0.055, 0, TAU); q.fill(); q.fillStyle = H; q.fillRect(-0.17, -0.91, 0.34, 0.09); }
        else if (u === 1 && i % 5 < 3) { const F = ton(["#2f5f9e", "#c8372f", "#3f4a55", "#e0b040"][i % 4]); q.strokeStyle = "#ddd"; q.lineWidth = 0.03; q.beginPath(); q.moveTo(0.12, -0.7); q.lineTo(0.05, -1.45); q.stroke(); q.fillStyle = F; q.beginPath(); q.moveTo(-0.42, -1.27); q.quadraticCurveTo(0.03, -1.85, 0.48, -1.27); q.quadraticCurveTo(0.03, -1.4, -0.42, -1.27); q.fill(); q.fillStyle = "rgba(255,255,255,.2)"; q.beginPath(); q.moveTo(-0.38, -1.3); q.quadraticCurveTo(-0.05, -1.68, 0.02, -1.55); q.lineTo(-0.1, -1.35); q.fill(); }
        else if (hut === 1) { q.fillStyle = H; q.beginPath(); q.ellipse(0, -1.13, 0.27, 0.07, 0, 0, TAU); q.fill(); q.beginPath(); q.roundRect(-0.15, -1.31, 0.3, 0.19, 0.06); q.fill(); } else if (hut === 2) { q.fillStyle = H; q.beginPath(); q.arc(0, -1.1, 0.185, Math.PI, TAU); q.fill(); if (!hinten) q.fillRect(-0.02, -1.13, 0.25, 0.05); }
        q.restore();
      }
    }
    return { c, b: Math.round(b * view.dpr), h: Math.round(h * view.dpr), frei: u === 1 ? 0 : Math.floor((LH - 1.62) * s * view.dpr) };
  }
  // Wer wo steht: drei Reihen rundum, mit den beiden Toren links und rechts
  function volkStellen() {
    const l = [], z = kern.wuerfel(4711), s = view.s; let nr = 0;
    for (let r = 0; r < 3; r += 1) { const R = 7.62 + r * 0.8, n = Math.floor(TAU * R / 0.72); for (let i = 0; i < n; i += 1) { const a = (i + r * 0.5 + (z() - 0.5) * 0.4) / n * TAU; nr += 1; if (Math.abs(Math.sin(a)) * R < 1.05) continue; const [x, y] = zuBild(Math.cos(a) * R, Math.sin(a) * (R + (Math.sin(a) > 0 ? 0.95 : 0)), GZ); if (x < -s * 0.4 || x > view.cssW + s * 0.4 || y < 0 || y > view.cssH + s * 1.6) continue; l.push({ x, y, k: Math.floor(z() * LEUTE), hinten: Math.sin(a) > 0.12 ? 2 : 0, ph: z() * TAU, eifer: 0.5 + z() * 0.9, oben: Math.sin(a) < 0 }); } }
    l.sort((a, b) => a.y - b.y); return l;
  }

  // ---------------------------------------------------------------------------
  // Eine Gegend, fertig gemalt. Zwei bleiben im Speicher: diese und die nächste.
  // ---------------------------------------------------------------------------
  let WELTEN = new Map(), volk = [];
  function welt(u) {
    let w = WELTEN.get(u); if (!w) { w = { u, grund: maleGrund(u), leute: maleLeute(u), platte: null, bruchArt: "" }; WELTEN.set(u, w); for (const k of WELTEN.keys()) if (WELTEN.size > 2 && k !== u && k !== lauf()?.gegend) WELTEN.delete(k); } return w;
  }
  function platteVon(w, bruch) { const art = w.u === 3 ? bruch.map((b) => (b < 0 ? 1 : 0)).join("") : "-"; if (w.bruchArt !== art) { w.platte = malePlatte(w.u, w.u === 3 ? bruch : null); w.bruchArt = art; } return w.platte; }
  let bauUhr = null; const vorausBauen = (u) => { if (!WELTEN.has(u) && !bauUhr) bauUhr = window.setTimeout(() => { bauUhr = null; if (canvas && view.cssW && state.phase !== "ende") welt(u); }, 60); };
  function vormalen() { WELTEN = new Map(); volk = volkStellen(); glut = null; welt(lauf()?.gegend || 0); }

  // ---------------------------------------------------------------------------
  // Was die Kühe im Bild tun: Gang, Kopf, Sprung – und was mit denen
  // geschieht, die hinausgeflogen sind
  // ---------------------------------------------------------------------------
  const HALTUNG = new Map(), RAUS = [];
  const haltung = (nr) => { let h = HALTUNG.get(nr); if (!h) { h = { gang: Math.random() * 6, lauf: 0, kopf: 0, stauch: 0, scharr: 0 }; HALTUNG.set(nr, h); } return h; };
  const groesse = (q) => q.r / 0.64;
  function haltungTakt(S, dt) {
    for (const q of [S.ich, ...S.kuehe]) {
      const h = haltung(q.nr), v = q.lage === kern.LAGE.KOMMT ? 3.9 : Math.hypot(q.vx, q.vy) + (q.geht || 0), k = 1 - Math.exp(-dt * 14), L = kern.LAGE, eigen = q.ich && S.seit < 26;
      const lauf1 = q.lage === L.STOSS || eigen ? 1.25 : v > 0.3 ? clamp(0.35 + v * 0.12, 0, 0.9) : 0; h.lauf += (lauf1 - h.lauf) * k; h.gang += dt * (lauf1 > 1 ? 25 : 5 + v * 3.4); if (lauf1 === 0) h.gang += (Math.round(h.gang / Math.PI) * Math.PI - h.gang) * k;
      const kopf = q.lage === L.SCHARR ? 1 : q.lage === L.STOSS || eigen ? 0.9 : q.lage === L.MUEDE ? 0.75 : q.art === kern.ART.STUR ? 0.6 : v > 5 ? 0.4 : 0; h.kopf += (kopf - h.kopf) * k; h.stauch = Math.max(0, h.stauch - dt * 5);
      h.scharr = q.lage === L.SCHARR ? 0.5 + 0.5 * Math.sin(state.zeit * 26 + q.nr) : 0;
      if (state.stumm) continue; const c = Math.cos(q.w), s = Math.sin(q.w), U = UMWELT[S.gegend], gr = groesse(q);
      if (q.lage === L.SCHARR && Math.random() < dt * 34) teil(q.x + c * 0.2 * gr, q.y + s * 0.2 * gr, 0.05, -c * zufallig(1, 4) + zufallig(-1, 1), -s * zufallig(1, 4) + zufallig(-1, 1), zufallig(1, 3), 0.5, 0.09, S.gegend === 0 && Math.random() < 0.5 ? "#6c9a3f" : U.staub);
      if (q.lage === L.SCHARR && Math.random() < dt * 9) for (const d of [-1, 1]) teil(q.x + (c * 1.15 - s * 0.09 * d) * gr, q.y + (s * 1.15 + c * 0.09 * d) * gr, 0.42 * gr, c * 1.8 - s * d * 0.9, s * 1.8 + c * d * 0.9, 0.1, 0.42, 0.09, "#ffffff", { art: 1, g: -0.6, bremse: 3, wuchs: 1.8 });
      if ((q.lage === L.STOSS || eigen) && Math.random() < dt * 40) staub(q.x - c * 0.6 * gr, q.y - s * 0.6 * gr, 0, 1, -c, -s, U.staub, 0.2, 0.7);
      else if (v > 5 && Math.random() < dt * 24) staub(q.x, q.y, 0, 1, q.vx * 0.3, q.vy * 0.3, U.staub, 0.16, 0.5);
    }
    for (const nr of HALTUNG.keys()) if (nr && !S.kuehe.some((q) => q.nr === nr)) HALTUNG.delete(nr);
  }
  // Hinaus: Sie fliegt in den Graben, liegt auf dem Rücken, steht auf,
  // schüttelt sich und trottet beleidigt durchs nächste Tor davon.
  function hinaus(S, q) {
    if (state.stumm) return; const w0 = Math.atan2(q.y, q.x), D = DINGE[S.gegend], ding = D.find((d) => Math.abs(kern.dreh(d.w, w0)) < 0.3) || null, w = ding ? ding.w : w0, r = Math.max(S.R + 0.95, 6.1), v = Math.hypot(q.vx, q.vy), rand = view.cssW / 2 / view.s - (q.ich ? 0.85 : 0.55);
    RAUS.push({ art: q.ich ? "ich" : q.art, ich: q.ich, gr: groesse(q), x0: q.x, y0: q.y, x1: clamp(Math.cos(w) * r, -rand, rand), y1: Math.sin(w) * r, x: q.x, y: q.y, z: 0, w: q.w, w0: q.w, roll: 0, nick: 0, t: 0, T: 0.42 + clamp(v * 0.012, 0, 0.16), hoch: 0.7 + clamp(v * 0.05, 0, 0.9), dreh: (Math.random() < 0.5 ? -1 : 1) * Math.PI, was: "flug", ding, gang: 0, wo: w, u: S.gegend, stroh: null, zz: Math.random() * 9 });
    if (RAUS.length > 9) RAUS.shift();
  }
  function rausTakt(dt) {
    for (let i = RAUS.length - 1; i >= 0; i -= 1) {
      const q = RAUS[i], U = UMWELT[q.u]; q.t += dt;
      if (q.was === "flug") {
        const t = clamp(q.t / q.T, 0, 1); q.x = lerp(q.x0, q.x1, t); q.y = lerp(q.y0, q.y1, t); q.z = lerp(0, GZ, t) + q.hoch * 4 * t * (1 - t); q.roll = q.dreh * weich(t * 1.05); q.nick = Math.sin(t * Math.PI) * 0.5;
        if (t >= 1) {
          q.was = "liegt"; q.t = 0; q.nick = 0; q.stroh = U.stroh; const nass = q.ding?.art === "brunnen", f = nass ? ["#cfe8f5", "#9cc9e4", "#ffffff"] : U.landet === "heu" ? ["#f3d98a", "#d9b04c", "#a87c2c"] : U.landet === "schnee" ? ["#ffffff", "#dfeaf4"] : ["#5d432c", "#3f2d1c", "#7d6247"];
          spritzer(q.x, q.y, GZ, nass ? 34 : 26, 4.6, f, nass ? 0.07 : 0.085, { boden: GZ, art: U.landet === "heu" && !nass ? 2 : 0 }); if (nass) q.stroh = null; if (q.ding) q.ding.stoss = 1; if (q.ding?.art === "schneemann") { q.ding.kaputt = true; }
          if (!state.demo) ton(nass || U.landet === "matsch" ? "ringkuh.platsch" : "ringkuh.plumps", { hoehe: 1.15 - 0.15 * q.gr, laut: q.ich ? 1 : 0.7 }, 60); ruck(q.ich ? 0.5 : 0.18); state.jubel = Math.max(state.jubel, 0.6);
        }
      } else if (q.was === "liegt") { q.roll = q.dreh + Math.sin(q.t * 9) * 0.14 * Math.max(0, 1 - q.t); if (q.t > (q.ich ? 1.0 : 0.85)) { q.was = "auf"; q.t = 0; } }
      else if (q.was === "auf") { const t = clamp(q.t / 0.32, 0, 1); q.roll = q.dreh * (1 - weich(t)); q.z = GZ + Math.sin(t * Math.PI) * 0.45; if (q.ich) q.w += kern.dreh(Math.PI * 0.5, q.w) * Math.min(1, dt * 9); if (t >= 1) { q.was = "schuettelt"; q.t = 0; q.roll = 0; q.z = GZ; q.w1 = q.w; } }
      else if (q.was === "schuettelt") { q.w = q.w1 + Math.sin(q.t * 42) * 0.16 * (q.t < 0.35 ? 1 : 0); if (q.t < 0.3 && q.stroh && Math.random() < dt * 40) teil(q.x, q.y, GZ + 0.9, zufallig(-2, 2), zufallig(-2, 2), 2, 0.6, 0.07, q.stroh, { boden: GZ, art: U.landet === "heu" ? 2 : 0 }); if (q.t > 0.45 && !q.ich) { q.was = "geht"; q.t = 0; q.wo = Math.atan2(q.y, q.x); q.ab = Math.cos(q.wo) >= 0 ? 0 : Math.PI; } }
      else if (q.was === "geht") {
        const d = kern.dreh(q.ab, q.wo), v = 2.5; q.gang += dt * 13; let zx, zy; if (Math.abs(d) > 0.08) { q.wo += Math.sign(d) * v / 6.15 * dt; const r = 6.15; zx = Math.cos(q.wo) * r; zy = Math.sin(q.wo) * r; } else { zx = q.x + Math.cos(q.ab) * v * dt; zy = q.y * (1 - dt * 3); }
        const dx = zx - q.x, dy = zy - q.y, l = Math.hypot(dx, dy) || 1, m = Math.min(l, v * 1.4 * dt); q.x += dx / l * m; q.y += dy / l * m; q.w += kern.dreh(Math.atan2(dy, dx), q.w) * Math.min(1, dt * 8);
        if (Math.random() < dt * 0.5 && !state.demo) ton("ringkuh.glocke", { hoehe: 1.25 - 0.2 * q.gr, laut: 0.14 }, 400);
        if (Math.abs(q.x) > view.cssW / 2 / view.s + 1.4) RAUS.splice(i, 1);
      }
    }
    for (const D of DINGE) for (const d of D) if (d.stoss > 0) d.stoss = Math.max(0, d.stoss - dt * 2);
  }
  function maleRaus(q) {
    const s = view.s * q.gr, tief = q.ding && q.was === "liegt" ? 0.12 : 0, [x, y] = zuBild(q.x, q.y, q.z - tief), [sx, sy] = zuBild(q.x, q.y, GZ); if (q.was === "flug") maleSchatten(g, sx, sy, view.s, q.w, q.gr, 0.6); else if (q.was !== "liegt") maleSchatten(g, sx, sy, view.s, q.w, q.gr);
    maleKuh(g, x, y, s, q.art, { w: q.w, roll: q.roll, nick: q.nick, zappel: q.was === "flug" ? 1 : q.was === "liegt" ? Math.max(0.12, 1 - q.t * 0.7) : 0, zu: q.was === "liegt" && q.t < 0.5, kopf: q.was === "geht" ? 0.55 : q.was === "schuettelt" && q.ich ? 0.25 : 0, gang: q.gang, lauf: q.was === "geht" ? 0.7 : 0, zeit: state.zeit + q.zz, stroh: q.was === "flug" ? null : q.stroh });
  }
  // Heuhaufen, Ballen, Brunnen, Schneemann: hinten ein Teil, vorne einer, dazwischen liegt die Kuh
  function maleDing(d, u, vorn) {
    const s = view.s, k = 1 - 0.18 * Math.sin((d.stoss || 0) * Math.PI), [x, y] = zuBild(Math.cos(d.w) * DINGR, Math.sin(d.w) * DINGR, GZ); g.save(); g.translate(x, y); g.scale(s * (2 - k), s * k);
    if (d.art === "heu" || d.art === "haufen") {
      const F = d.art === "heu" ? ["#a87f33", "#d9b350", "#f3dc92"] : ["#a9bdd0", "#dce8f2", "#ffffff"];
      if (!vorn) { g.fillStyle = "rgba(10,10,20,.2)"; g.beginPath(); g.ellipse(0.08, 0.05, 1.05, 0.38, 0, 0, TAU); g.fill(); g.fillStyle = F[0]; g.beginPath(); g.moveTo(-0.95, 0.05); g.quadraticCurveTo(-0.6, -0.75, 0, -0.8); g.quadraticCurveTo(0.65, -0.75, 0.95, 0.05); g.fill(); g.fillStyle = F[1]; g.beginPath(); g.moveTo(-0.8, 0); g.quadraticCurveTo(-0.5, -0.66, -0.05, -0.72); g.quadraticCurveTo(0.35, -0.7, 0.5, -0.1); g.fill(); }
      else { g.fillStyle = F[1]; g.beginPath(); g.moveTo(-1, 0.16); g.quadraticCurveTo(-0.7, -0.24, -0.2, -0.16); g.quadraticCurveTo(0.3, -0.3, 1, 0.14); g.quadraticCurveTo(0, 0.42, -1, 0.16); g.fill(); g.strokeStyle = F[2]; g.lineWidth = 0.035; g.lineCap = "round"; for (let i = 0; i < 13; i += 1) { const a = -0.85 + i * 0.14; g.beginPath(); g.moveTo(a, 0.12 - (i % 3) * 0.08); g.lineTo(a + 0.12 * (i % 2 ? 1 : -1), -0.08 - (i % 4) * 0.05); g.stroke(); } }
    } else if (d.art === "ballen") {
      const b = (bx, by) => { g.fillStyle = "#b98d3c"; g.beginPath(); g.roundRect(bx - 0.42, by - 0.36, 0.84, 0.42, 0.06); g.fill(); g.fillStyle = "#ecd083"; g.beginPath(); g.roundRect(bx - 0.42, by - 0.52, 0.84, 0.26, 0.06); g.fill(); g.strokeStyle = "#8f3b28"; g.lineWidth = 0.03; for (const e of [-0.18, 0.18]) { g.beginPath(); g.moveTo(bx + e, by - 0.51); g.lineTo(bx + e, by + 0.05); g.stroke(); } };
      if (!vorn) { g.fillStyle = "rgba(10,10,20,.2)"; g.beginPath(); g.ellipse(0.06, 0.06, 1.05, 0.34, 0, 0, TAU); g.fill(); b(-0.45, -0.12); b(0.45, -0.12); } else { b(-0.62, 0.2); b(0.62, 0.22); }
    } else if (d.art === "brunnen") {
      if (!vorn) { g.fillStyle = "rgba(10,10,20,.22)"; g.beginPath(); g.ellipse(0.06, 0.12, 1.12, 0.38, 0, 0, TAU); g.fill(); g.fillStyle = "#6e4a2a"; g.beginPath(); g.roundRect(0.72, -1.25, 0.2, 1.2, 0.05); g.fill(); g.fillStyle = "#8f98a0"; g.fillRect(0.4, -0.95, 0.36, 0.07); g.fillStyle = "#7b5633"; g.beginPath(); g.roundRect(-1, -0.42, 2, 0.3, 0.06); g.fill(); g.fillStyle = "#5fa3c4"; g.beginPath(); g.roundRect(-0.9, -0.36, 1.8, 0.42, 0.05); g.fill(); g.strokeStyle = "rgba(220,240,250,.8)"; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0.42, -0.9); g.lineTo(0.42, -0.2); g.stroke(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 0.03; g.beginPath(); g.ellipse(0.42, -0.16, 0.14 + 0.05 * Math.sin(state.zeit * 9), 0.05, 0, 0, TAU); g.stroke(); }
      else { g.fillStyle = "#a47846"; g.beginPath(); g.roundRect(-1.02, -0.02, 2.04, 0.36, 0.06); g.fill(); g.fillStyle = "#8a6238"; g.fillRect(-1, 0.16, 2, 0.04); g.fillStyle = "#c99a62"; g.fillRect(-1, -0.02, 2, 0.05); }
    } else if (d.art === "schneemann") {
      const kugel = (kx, ky, r) => { g.fillStyle = "#b9cbdc"; g.beginPath(); g.arc(kx, ky, r, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(kx - r * 0.1, ky - r * 0.12, r * 0.86, 0, TAU); g.fill(); };
      if (d.kaputt) { if (vorn) { kugel(-0.55, 0.12, 0.26); kugel(0.62, 0.16, 0.2); g.fillStyle = "#2b2a30"; g.save(); g.translate(0.98, 0.18); g.rotate(1.2); g.fillRect(-0.16, -0.22, 0.32, 0.22); g.fillRect(-0.25, 0, 0.5, 0.05); g.restore(); g.fillStyle = "#ef7d22"; g.fillRect(0.28, 0.24, 0.24, 0.06); } }
      else if (!vorn) { g.fillStyle = "rgba(10,20,40,.18)"; g.beginPath(); g.ellipse(0.08, 0.04, 0.55, 0.2, 0, 0, TAU); g.fill(); kugel(0, -0.3, 0.42); kugel(0, -0.86, 0.3); kugel(0, -1.28, 0.21); g.fillStyle = "#2b2a30"; g.fillRect(-0.15, -1.76, 0.3, 0.3); g.fillRect(-0.25, -1.48, 0.5, 0.06); for (const e of [-0.07, 0.07]) { g.beginPath(); g.arc(e, -1.33, 0.028, 0, TAU); g.fill(); } for (const e of [-0.95, -0.8]) { g.beginPath(); g.arc(0, e, 0.03, 0, TAU); g.fill(); } g.fillStyle = "#ef7d22"; g.beginPath(); g.moveTo(-0.02, -1.29); g.lineTo(0.2, -1.23); g.lineTo(-0.02, -1.22); g.fill(); g.strokeStyle = "#5a3d26"; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.28, -0.9); g.lineTo(-0.66, -1.12); g.moveTo(0.28, -0.9); g.lineTo(0.66, -1.05); g.stroke(); }
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), W = state.wechsel, alt = W && W.t < 1 ? WELTEN.get(W.von) : null;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (alt) g.drawImage(alt.grund, 0, 0); g.globalAlpha = alt ? weich(W.t) : 1; g.drawImage(welt(S.gegend).grund, 0, 0); g.globalAlpha = 1;
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 8 : 0; g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    maleWelt(S, f, alt); maleZahlen();
  }
  function maleVolk(w, oben) {
    // Ganze Gerätepunkte, nichts skaliert: gut zweimal so schnell. Wer die Arme unten hat, braucht oben keinen Platz (frei).
    const { c, b, h, frei } = w.leute, d = view.dpr, s = view.s, jubel = state.jubel, t = state.zeit, T = g.getTransform(), ex = Math.round(T.e), ey = Math.round(T.f); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    for (const p of volk) {
      if (p.oben !== oben) continue; const m = jubel * p.eifer, hopp = m > 0.12 ? Math.abs(Math.sin(t * 9 + p.ph)) * m * 0.32 * s : 0, arm = m > 0.34 && p.ph < 4.6 ? 1 : 0, weg = arm ? 0 : frei;
      const x = Math.round(p.x * d - b / 2) + ex, y = Math.round((p.y + s * 0.08 - hopp) * d) - h + weg + ey, hoch = Math.min(h - weg, c.height); if (y >= view.cssH * d || y + hoch <= 0) continue; g.drawImage(c, p.k * b, (p.hinten + arm) * h + weg, b, hoch, x, y, b, hoch);
    }
    g.restore();
  }
  // Im Ring stehende Laternenpfähle (Abend)
  function malePfahl(x, y) { const s = view.s, [bx, by] = zuBild(x, y, 0); g.save(); g.translate(bx, by); g.scale(s, s); g.fillStyle = "rgba(8,8,24,.3)"; g.beginPath(); g.ellipse(0.1, 0.03, 0.34, 0.16, 0, 0, TAU); g.fill(); g.fillStyle = "#3c2716"; g.beginPath(); g.roundRect(-0.19, -1.02, 0.38, 1.1, 0.1); g.fill(); g.fillStyle = "#7d5732"; g.beginPath(); g.roundRect(-0.15, -1.0, 0.2, 1.02, 0.08); g.fill(); g.fillStyle = "#2a2524"; g.beginPath(); g.moveTo(-0.24, -1.0); g.lineTo(0.24, -1.0); g.lineTo(0.17, -1.48); g.lineTo(-0.17, -1.48); g.fill(); g.fillStyle = "#ffdf8e"; g.beginPath(); g.moveTo(-0.17, -1.05); g.lineTo(0.17, -1.05); g.lineTo(0.12, -1.42); g.lineTo(-0.12, -1.42); g.fill(); g.fillStyle = "#2a2524"; g.beginPath(); g.moveTo(-0.22, -1.46); g.lineTo(0, -1.66); g.lineTo(0.22, -1.46); g.fill(); g.restore(); }
  // Sterne um den Kopf: Sie ist in einen Pfahl gerannt oder gekontert worden.
  function maleBenommen(x, y, s) { for (let i = 0; i < 3; i += 1) { const a = state.zeit * 6 + i * TAU / 3, px = x + Math.cos(a) * 0.4 * s, py = y + Math.sin(a) * 0.15 * s, r = 0.11 * s; g.fillStyle = "#ffd84a"; g.strokeStyle = "#5a3a08"; g.lineWidth = Math.max(0.8, 0.03 * s); g.beginPath(); for (let k = 0; k < 10; k += 1) { const b = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; g.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q); } g.closePath(); g.stroke(); g.fill(); } }
  // Der Pfeil: wohin der nächste Stoss geht und wie weit er trüge, träfe sie niemanden. Gepunktet, am Boden, unter den Kühen;
  // jenseits der Kante blasser. Solange sie noch stösst, ist er nur angedeutet. Beim Zuschauen zeigt er, wohin damals gelenkt wurde.
  function malePfeil(S, f) {
    if (S.aus || state.autopilot) return; const w = state.phase === "spiel" && !state.endet ? zielt() : state.phase === "zuschauen" && hand.b ? (hand.a - 1) / K.LENK * TAU : null; if (w === null) return;
    const s = view.s, c = Math.cos(w), n = Math.sin(w), x = lerp(S.ich.px, S.ich.x, f), y = lerp(S.ich.py, S.ich.y, f), weit = kern.weite(S.gegend), da = S.sperre > 0 ? 0.35 : 1, P = (d, q = 0) => zuBild(x + c * d - n * q, y + n * d + c * q, ZIELZ);
    const aus = (d) => { const px = x + c * d, py = y + n * d; return Math.hypot(px, py) > kern.randBei(S, px, py); }, strich = (d) => { g.beginPath(); g.moveTo(...P(d)); g.lineTo(...P(d + 0.2)); g.stroke(); };
    // Die Spitze liegt flach auf dem Boden, darum ist auch sie schräg gesehen.
    const spitze = () => { g.beginPath(); [[weit + 0.1, 0], [weit - 0.46, 0.33], [weit - 0.3, 0], [weit - 0.46, -0.33]].forEach(([d, q], i) => { if (i) g.lineTo(...P(d, q)); else g.moveTo(...P(d, q)); }); g.closePath(); };
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    for (const [farbe, dick] of [[S.gegend === 5 ? "rgba(40,28,60,.7)" : "rgba(44,24,10,.55)", 0.22], ["#fff6dc", 0.13]]) {
      g.strokeStyle = g.fillStyle = farbe; for (let d = 1.3; d < weit - 0.6; d += 0.46) { g.lineWidth = dick * s; g.globalAlpha = da * (aus(d + 0.1) ? 0.5 : 1); strich(d); }
      g.lineWidth = Math.max(1, (dick - 0.1) * s); g.globalAlpha = da * (aus(weit) ? 0.6 : 1); spitze(); g.stroke(); if (dick < 0.2) g.fill();
    }
    g.restore();
  }
  function maleRingkuh(S, q, f) {
    const L = kern.LAGE, gr = groesse(q), s = view.s * gr, h = haltung(q.nr); let x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), z = 0; const w = q.pw + kern.dreh(q.w, q.pw) * f;
    if (q.lage === L.KOMMT) { if (q.in > 40) return; const u = clamp((Math.hypot(x, y) - (S.R - 1.05)) / 3.45, 0, 1); z = u > 0.52 ? GZ + Math.sin((1 - u) / 0.48 * Math.PI) * 1.15 : u > 0.14 ? lerp(GZ, 0, (0.52 - u) / 0.38) + Math.sin((0.52 - u) / 0.38 * Math.PI) * 0.55 : 0; }
    else if (q.lage === L.WEICHT) z = Math.sin(clamp(q.seit / 20, 0, 1) * Math.PI) * 0.5;
    // Hinausgestossen: Sie steht noch da, bis sie wirklich fällt – das Bild dazu macht hinaus().
    const [sx, sy] = zuBild(x, y, z > -0.3 ? 0 : GZ), [bx, by] = zuBild(x, y, z); maleSchatten(g, sx, sy, view.s, w, gr, z > 0.1 ? 0.7 : 1);
    const muede = q.lage === L.MUEDE, atem = muede ? Math.sin(state.zeit * 13) * 0.03 : 0, st = 1 - 0.12 * h.stauch;
    maleKuh(g, bx, by + atem * s, s * st, q.ich ? "ich" : q.art, { w, kopf: h.kopf, gang: h.gang, lauf: h.lauf, scharr: q.lage === L.SCHARR ? h.scharr : 0, stemmt: q.art === kern.ART.STUR, zeit: state.zeit + q.nr * 1.7, muede, zunge: muede && q.art === kern.ART.KOENIGIN });
    if (muede && q.art !== kern.ART.KOENIGIN) maleBenommen(bx + Math.cos(w) * 0.8 * s, by + Math.sin(w) * 0.8 * SEHY * s - 1.0 * s, s);
  }
  let glut = null; // Lichtschein, einmal gemalt
  function schein(x, y, r, a = 1) { if (!glut) { glut = leinwand(128, 128); const q = glut.getContext("2d"), v = q.createRadialGradient(64, 64, 0, 64, 64, 64); v.addColorStop(0, "rgba(255,214,130,.85)"); v.addColorStop(0.3, "rgba(255,176,84,.32)"); v.addColorStop(1, "rgba(255,150,60,0)"); q.fillStyle = v; q.fillRect(0, 0, 128, 128); } g.globalAlpha = a; g.drawImage(glut, x - r, y - r, 2 * r, 2 * r); }
  function maleRisse(S) {
    const s = view.s; g.lineCap = "round"; g.lineJoin = "round";
    for (let i = 0; i < K.TEILE; i += 1) {
      if (S.bruch[i] <= 0) continue; const t = 1 - S.bruch[i] / 120, a0 = (i / K.TEILE - 0.5) * TAU, a1 = a0 + TAU / K.TEILE, z = kern.wuerfel(i * 31 + 5), bebt = t > 0.55 ? Math.sin(state.zeit * 60) * 0.02 * (t - 0.4) : 0, P = (a, r) => zuBild(Math.cos(a) * r + bebt, Math.sin(a) * r, 0); const innen = K.R0 - K.BRUCH;
      const linie = (l, b) => { g.strokeStyle = "rgba(30,18,10,.85)"; g.lineWidth = b * s; g.beginPath(); l.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.strokeStyle = "rgba(255,240,205,.35)"; g.lineWidth = b * s * 0.4; g.beginPath(); l.forEach((p, k) => (k ? g.lineTo(p[0], p[1] + b * s * 0.7) : g.moveTo(p[0], p[1] + b * s * 0.7))); g.stroke(); };
      const m = (a0 + a1) / 2, halb = (a1 - a0) / 2 * Math.min(1, 0.35 + t * 1.6), n = 9, l = []; for (let k = 0; k <= n; k += 1) l.push(P(m - halb + 2 * halb * k / n, innen + (z() - 0.5) * 0.32)); linie(l, 0.05 + 0.07 * t);
      if (t > 0.2) for (const a of [a0, a1]) linie([P(a, innen), P(a + (z() - 0.5) * 0.08, innen + 0.45), P(a + (z() - 0.5) * 0.08, innen + 0.9), P(a, innen + 1.35 * Math.min(1, t * 1.8))], 0.04 + 0.05 * t);
      if (t > 0.45) for (let k = 0; k < 2; k += 1) { const a = lerp(a0, a1, 0.3 + k * 0.4); linie([P(a, innen + 0.1), P(a + 0.05, innen + 0.5), P(a - 0.03, innen + 1.1)], 0.035); }
      if (!state.stumm && Math.random() < 0.08 + 0.2 * t) { const a = lerp(a0, a1, Math.random()); staub(Math.cos(a) * 5.2, Math.sin(a) * 5.2, -0.2, 1, 0, 0, "#8d7a5e", 0.12, 0.4); }
    }
  }
  function maleWetter(S) {
    const w = view.cssW, h = view.cssH, t = state.zeit, s = view.s, n = ruhig() ? 0.4 : 1;
    if (S.gegend === 1) { g.strokeStyle = "rgba(214,228,236,.42)"; g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); for (let i = 0; i < 90 * n; i += 1) { const x = ((i * 137.5 + t * 90) % (w + 60)) - 30, y = ((i * 211.3 + t * (900 + (i % 7) * 60)) % (h + 60)) - 30, l = 13 + (i % 5) * 4; g.moveTo(x, y); g.lineTo(x - l * 0.18, y + l); } g.stroke(); g.strokeStyle = "rgba(232,241,245,.5)"; g.beginPath(); for (let i = 0; i < 22 * n; i += 1) { const k = Math.floor(t * 3 + i * 0.37), u = (t * 3 + i * 0.37) % 1, a = (k * 2.399 + i * 1.7) % TAU, r = ((k * 0.618 + i * 0.31) % 1) * 4.9, [x, y] = zuBild(Math.cos(a) * r, Math.sin(a) * r); g.moveTo(x + u * s * 0.22, y); g.ellipse(x, y, u * s * 0.22, u * s * 0.13, 0, 0, TAU); } g.stroke(); }
    else if (S.gegend === 5) { g.fillStyle = "#fff"; for (let i = 0; i < 70 * n; i += 1) { const r = 1.2 + (i % 5) * 0.6, x = ((i * 97.3 + t * (14 + (i % 6) * 7) + Math.sin(t * 1.3 + i) * 16) % (w + 40)) - 20, y = ((i * 173.1 + t * (46 + (i % 5) * 16)) % (h + 40)) - 20; g.globalAlpha = 0.85; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    else if (S.gegend === 4) {
      g.fillStyle = "rgba(20,18,64,.36)"; g.fillRect(-20, -20, w + 40, h + 40); g.globalCompositeOperation = "lighter";
      for (const [x, y] of K.PFAEHLE) { const [bx, by] = zuBild(x, y, 1.9); schein(bx, by, s * 2.6, 0.75 + 0.06 * Math.sin(t * 7 + x)); schein(bx, by, s * 0.8, 0.9); } for (let i = 0; i < 34; i += 1) { const a = i / 34 * TAU; if (Math.abs(Math.sin(a)) < 0.17) continue; const [x, y] = zuBild(Math.cos(a) * ZAUN, Math.sin(a) * ZAUN, GZ + 1.05); schein(x, y, s * 0.62, 0.7 + 0.2 * Math.sin(t * 3 + i * 1.7)); } g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }
  }
  // Fahnen in der Arena
  function maleFahnen(S) { if (S.gegend !== 2) return; const s = view.s; for (let i = 0; i < 8; i += 1) { const a = (i + 0.5) / 8 * TAU, y = Math.sin(a) * 10.2; if (y > 0) continue; const [x, by] = zuBild(Math.cos(a) * 10.2, y, GZ), t = by - s * 2.6; if (x < -s || x > view.cssW + s) continue; g.strokeStyle = "#e8e0d0"; g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(x, by); g.lineTo(x, t); g.stroke(); for (let k = 0; k < 8; k += 1) { const u = k / 8, v = (k + 1) / 8, w = (q) => Math.sin(state.zeit * 5 + i - q * 6) * 0.1 * q * s; g.fillStyle = (i % 2 ? u < 0.5 : true) ? "#d8322c" : "#fbf6ea"; g.beginPath(); g.moveTo(x + u * s * 1.3, t + w(u)); g.lineTo(x + v * s * 1.3 + 0.5, t + w(v)); g.lineTo(x + v * s * 1.3 + 0.5, t + s * 0.85 + w(v)); g.lineTo(x + u * s * 1.3, t + s * 0.85 + w(u)); g.fill(); } if (i % 2 === 0) { g.fillStyle = "#fff"; const cx = x + s * 0.65, cy = t + s * 0.42 + Math.sin(state.zeit * 5 + i - 3) * 0.05 * s; g.fillRect(cx - s * 0.26, cy - s * 0.08, s * 0.52, s * 0.16); g.fillRect(cx - s * 0.08, cy - s * 0.26, s * 0.16, s * 0.52); } } }
  function maleWelt(S, f, alt) {
    const w = welt(S.gegend), wv = alt && state.wechsel.t < 0.5 ? alt : w, D = DINGE[wv.u]; maleVolk(wv, true); maleFahnen(S);
    for (const q of RAUS) if (q.y < 0 && !(q.was === "flug" && q.t < q.T * 0.35)) q.hinten = true; else q.hinten = false;
    const hinten = [...D.filter((d) => Math.sin(d.w) < 0).flatMap((d) => [{ y: Math.sin(d.w) * DINGR - 0.3, m: () => maleDing(d, wv.u, false) }, { y: Math.sin(d.w) * DINGR + 0.4, m: () => maleDing(d, wv.u, true) }]), ...RAUS.filter((q) => q.hinten).map((q) => ({ y: q.y, m: () => maleRaus(q) })), ...S.kuehe.filter((q) => q.lage === kern.LAGE.KOMMT && q.y < 0 && Math.hypot(q.x, q.y) > S.R + 0.5).map((q) => ({ y: q.y, m: () => maleRingkuh(S, q, f) }))].sort((a, b) => a.y - b.y); for (const o of hinten) o.m();
    // Der Ring; beim Schrumpfen wird er im Ganzen kleiner
    const k = S.R / K.R0, lege = (q, bruch, a) => { const p = platteVon(q, bruch), [x, y] = zuBild(0, 0); const d = view.dpr, voll = Math.abs(k - 1) < 0.002; g.globalAlpha = a; if (voll) g.drawImage(p.c, Math.round((x - p.rx) * d) / d, Math.round((y - p.ob) * d) / d, p.c.width / d, p.c.height / d); else g.drawImage(p.c, x - p.rx * k, y - p.ob * k, p.w * k, p.ob * 2 * k + (p.h - 2 * p.ob)); g.globalAlpha = 1; };
    if (alt) lege(alt, NICHTS, 1); lege(w, S.bruch, alt ? weich(state.wechsel.t) : 1); if (S.gegend === 3) maleRisse(S);
    const drin = [...S.kuehe.filter((q) => !(q.lage === kern.LAGE.KOMMT && Math.hypot(q.x, q.y) > S.R + 0.5)), ...(S.aus && RAUS.some((q) => q.ich) ? [] : [S.ich])].map((q) => ({ y: q.y, m: () => maleRingkuh(S, q, f) })); if (S.gegend === 4) for (const [x, y] of K.PFAEHLE) drin.push({ y, m: () => malePfahl(x, y) }); drin.sort((a, b) => a.y - b.y); maleTeile(true); malePfeil(S, f); for (const o of drin) o.m();
    const vorn = [...D.filter((d) => Math.sin(d.w) >= 0).flatMap((d) => [{ y: Math.sin(d.w) * DINGR - 0.3, m: () => maleDing(d, wv.u, false) }, { y: Math.sin(d.w) * DINGR + 0.4, m: () => maleDing(d, wv.u, true) }]), ...RAUS.filter((q) => !q.hinten).map((q) => ({ y: q.y, m: () => maleRaus(q) })), ...S.kuehe.filter((q) => q.lage === kern.LAGE.KOMMT && q.y >= 0 && Math.hypot(q.x, q.y) > S.R + 0.5).map((q) => ({ y: q.y, m: () => maleRingkuh(S, q, f) }))].sort((a, b) => a.y - b.y); for (const o of vorn) o.m();
    maleTeile(false); maleZaun(g, wv.u, true); maleVolk(wv, false); maleWetter(S);
  }
  const NICHTS = new Array(K.TEILE).fill(0);

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const NAMEN = ["Die Junge", "Die Eringerin", "Die Schwere", "Die Schlaue", "Die Zwillinge", "Die Sture", "Die Königin"];
  const stimme = (g) => [1.5, 1.12, 0.78, 1.2, 1.25, 0.95, 0.68][g.art] ?? 1;
  const jubel = (k) => { state.jubel = Math.min(1, Math.max(state.jubel, k)); };
  function ereignisse(S) {
    if (!S.ereignis.length) return; const U = UMWELT[S.gegend], still = state.stumm;
    for (const e of S.ereignis) {
      if (e.art === "ende") schluss(S, e); else if (still) continue;
      else if (e.art === "los") { const c = Math.cos(e.w), s = Math.sin(e.w), i = S.ich; haltung(0).stauch = 0.7; staub(i.x - c * 0.5, i.y - s * 0.5, 0, 6, -c * 2.4, -s * 2.4, U.staub, 0.22, 1.2); if (S.gegend === 1) spritzer(i.x - c * 0.4, i.y - s * 0.4, 0, 6, 2.6, ["#7b6046", "#5d452f"], 0.06); ton("ringkuh.los", { hoehe: 0.95 + Math.random() * 0.1 }); }
      else if (e.art === "bums") {
        const k = clamp((e.kraft - 3) / 20, 0, 1); for (const q of [e.a, e.b]) haltung(q.nr).stauch = 0.4 + 0.6 * k; staub(e.x, e.y, 0.3, 3 + 6 * k, 0, 0, U.staub, 0.22, 2.4); if (S.gegend === 1 || S.gegend === 5) spritzer(e.x, e.y, 0, 5 + 6 * k, 3.4, S.gegend === 1 ? ["#7b6046", "#5d452f"] : ["#fff", "#dbe8f3"], 0.07);
        ton("ringkuh.stoss", { hoehe: (e.fest ? 0.8 : 1.12) - 0.16 * k, laut: 0.35 + 0.65 * k }, 45); if (e.ich) { ruck(0.3 + 0.45 * k); if (e.kraft > 11 && state.phase !== "zuschauen") state.halt = 0.03 + 0.02 * k; zittern(e.kraft > 9 ? 22 : 10); } jubel(0.2 + 0.4 * k);
      } else if (e.art === "konter") { haltung(0).stauch = 1; staub(e.x, e.y, 0.3, 12, 0, 0, U.staub, 0.28, 4); spritzer(e.x, e.y, 0.6, 14, 6, ["#fff3cf", "#ffd36b", "#ffffff"], 0.075, { g: 5 }); ton("ringkuh.konter"); ruck(0.85); if (state.phase !== "zuschauen") state.halt = 0.075; zittern([18, 20, 34]); jubel(0.85); }
      else if (e.art === "scharr") ton("ringkuh.scharr", { hoehe: stimme(e.g), laut: 0.8 }, 90);
      else if (e.art === "stuermt") { ton("ringkuh.sturm", { hoehe: stimme(e.g), laut: 0.9 }, 60); staub(e.g.x, e.g.y, 0, 6, -Math.cos(e.g.w) * 2, -Math.sin(e.g.w) * 2, U.staub, 0.24, 1.2); }
      else if (e.art === "haken") { const w = e.sturm ? e.g.w : e.g.hw; staub(e.g.x, e.g.y, 0, e.sturm ? 8 : 5, -Math.cos(w) * 1.6, -Math.sin(w) * 1.6, U.staub, 0.2, 1.4); ton("ringkuh.hopp", { hoehe: stimme(e.g), laut: e.sturm ? 0.9 : 0.55 }, 120); }
      else if (e.art === "weicht") ton("ringkuh.hopp"); else if (e.art === "muede") ton("ringkuh.schnauf", {}, 200);
      else if (e.art === "raus") {
        hinaus(S, e.g); ton("ringkuh.muh", { hoehe: stimme(e.g), laut: 0.8, verzoegerung: 0.05 }, 120); jubel(0.45 + 0.2 * e.reihe + (e.konter ? 0.2 : 0)); if (e.reihe > 1 || e.p >= 5) ton("ringkuh.jubel", { laut: clamp(0.35 + 0.1 * e.p, 0.4, 0.9) }, 700); else ton("ringkuh.oh", { laut: 0.5 }, 700);
        const unter = [e.konter ? "Konter × 2" : "", e.reihe > 1 ? `${e.reihe}. in Folge × ${e.reihe}` : ""].filter(Boolean).join(" · "), l = kern.laenge(e.g.x, e.g.y) || 1; zahl(`+${e.p}`, unter, e.g.x / l * 4.9, e.g.y / l * 4.9, e.konter ? "#ffd84a" : "#fff", clamp(0.72 + e.p * 0.045, 0.75, 1.25));
      } else if (e.art === "kampf") {
        const neu = e.wer.filter((a) => a > 1 && !state.gezeigt.has(a)); e.wer.forEach((a) => state.gezeigt.add(a)); const wer = e.wer.includes(6) ? 6 : neu[0]; state.tafel = { text: `Kampf ${e.n}`, wer: wer === undefined ? "" : NAMEN[wer], t: 0 };
        if (e.neu) { state.wechsel = { von: kern.gegendVon(e.n - 1), t: 0 }; for (const D of DINGE) for (const d of D) d.kaputt = false; } if (e.n % K.BLOCK === K.BLOCK - 1) vorausBauen(kern.gegendVon(e.n + 2));
        ton(e.wer.includes(6) ? "ringkuh.treichel" : "ringkuh.glocke", { hoehe: e.wer.includes(6) ? 1 : 1.25 - 0.1 * Math.max(...e.wer), laut: 0.8 }, 300);
      } else if (e.art === "pfahl") { spritzer(e.x, e.y, 0.6, 8, 3, ["#c99a62", "#7d5732"], 0.06); ton("ringkuh.pfahl", { laut: clamp(e.kraft / 12, 0.4, 1) }, 60); ruck(0.25); }
      else if (e.art === "riss" || e.art === "eng") { if (e.art === "eng") for (let i = 0; i < 26; i += 1) { const a = i / 26 * TAU; staub(Math.cos(a) * S.R, Math.sin(a) * S.R, -0.1, 1, Math.cos(a), Math.sin(a), U.wand[0], 0.2, 0.6); } ton("ringkuh.riss", { laut: e.art === "eng" ? 0.6 : 0.9 }, 100); }
      else if (e.art === "bruch") { for (let i = 0; i < 16; i += 1) { const a = ((e.i + Math.random()) / K.TEILE - 0.5) * TAU, r = zufallig(4, 5.2); teil(Math.cos(a) * r, Math.sin(a) * r, zufallig(-0.2, 0), Math.cos(a) * zufallig(0.3, 2), Math.sin(a) * zufallig(0.3, 2), zufallig(0, 1.6), 0.9, zufallig(0.12, 0.3), [U.oben[1], U.wand[0], U.wand[1]][i % 3], { boden: GZ, g: 13 }); } ton("ringkuh.bruch"); ruck(0.4); zittern(16); }
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    // Meine Kuh fliegt in den Graben, zappelt, steht auf und schaut einen an.
    if (e.grund !== "zeit") { hinaus(S, S.ich); ruck(0.6); jubel(0.9); ton("ringkuh.ende"); ton("ringkuh.oh", { laut: 0.9 }); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  /*
   * Ein Pfeil am Boden zeigt jederzeit, wohin der nächste Stoss geht und wie
   * weit er ins Leere trüge. Auf jedem Gerät geht es stufenlos in jede Richtung:
   *
   *   Finger  Wo er aufsetzt, ist der Anker; vom Anker zum Finger zeigt der
   *           Pfeil, und dorthin läuft die Kuh (wenig gezogen: Sie zielt nur).
   *           Loslassen stösst. Zurück zum Anker und loslassen: kein Stoss. Ein
   *           kurzer Tipp stösst dorthin, wo er hinkam. Ein zweiter Finger löst
   *           auch aus, dann muss der erste nicht weg.
   *   Maus    Die Kuh läuft zum Zeiger, ein Klick stösst genau auf ihn zu.
   *   Tasten  Pfeile oder WASD, zwei zugleich schräg; dazwischen dreht sie
   *           weich. Die Leertaste stösst, wohin der Pfeil zeigt.
   *
   * Kommt ein Stoss zu früh (der letzte ist noch im Gang), gilt er gleich danach (wunsch).
   */
  // In Bildpunkten: TOT zählt noch nicht als Zug, ab LAUF läuft sie, ab VOLL so schnell sie kann; weiter weg als ANKER kommt der Anker nach.
  const TOT = 7, LAUF = 12, VOLL = 36, ANKER = 44;
  const finger = { id: null, ax: 0, ay: 0, x: 0, y: 0, zug: 0, ab: 0, erst: false, zweiter: false, spur: [] }, maus = { da: false, x: 0, y: 0, ms: -1e9, klick: null, stoesst: false }, tasten = new Set(), dreh = { w: null, ms: -1e9 };
  let wunsch = null;
  const allesLos = () => { finger.id = null; maus.da = maus.stoesst = false; maus.klick = null; tasten.clear(); dreh.w = null; wunsch = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Die Richtung auf dem Bildschirm als Winkel der Welt; die schräge Sicht ist eingerechnet.
  const winkelVon = (dx, dy) => Math.atan2(dy / SEHY, dx);
  const richtung = (w, N = K.RICHT) => ((Math.round(w / TAU * N) % N) + N) % N;
  // Vom Platz meiner Kuh zu einem Punkt auf dem Bild: [Winkel, Weg in Einheiten]
  const zuPunkt = (x, y) => { const S = state.S, [wx, wy] = zuWelt(x, y + ZIELZ * SEHZ * view.s), dx = wx - S.ich.x, dy = wy - S.ich.y; return [Math.atan2(dy, dx), Math.hypot(dx, dy)]; };
  // Wohin der Pfeil zeigt (Winkel der Welt), oder null
  function zielt() {
    if (finger.id !== null) return Math.hypot(finger.x - finger.ax, finger.y - finger.ay) >= TOT ? winkelVon(finger.x - finger.ax, finger.y - finger.ay) : null;
    // Maus und Tasten zugleich: Wer mit der Maus stösst oder sie eben bewegt hat, zielt mit ihr.
    if (maus.da && (!tasten.size || maus.stoesst || performance.now() - maus.ms < 1500)) { const [w, d] = zuPunkt(maus.x, maus.y); return d > 0.35 ? w : state.S.ich.w; }
    return dreh.w;
  }
  // Ein Stoss ist verlangt. w() sagt, wohin – gefragt wird erst, wenn er wirklich kommt.
  function verlange(w) { if (state.phase === "spiel" && !state.endet) wunsch = { w, bis: state.S.tick + 14 }; }
  function fingerAn(id, x, y, erst = false) { Object.assign(finger, { id, x, y, ax: x, ay: y, zug: 0, ab: performance.now(), erst, zweiter: false, spur: [] }); }
  function fingerZug(id, x, y) {
    if (finger.id !== id) return; let dx = x - finger.ax, dy = y - finger.ay; const l = Math.hypot(dx, dy); finger.x = x; finger.y = y; finger.zug = Math.max(finger.zug, l);
    if (l > ANKER) { finger.ax = x - dx / l * ANKER; finger.ay = y - dy / l * ANKER; dx = x - finger.ax; dy = y - finger.ay; }
    finger.spur.push({ ms: performance.now(), dx, dy }); if (finger.spur.length > 24) finger.spur.shift();
  }
  function fingerAus(id, gilt = true) {
    if (finger.id !== id) return; finger.id = null; if (!gilt || state.phase !== "spiel" || state.endet || finger.zweiter) return; const ms = performance.now();
    if (finger.zug < TOT) { if (!finger.erst && ms - finger.ab < 260) { const { x, y } = finger; verlange(() => zuPunkt(x, y)[0]); } return; }
    if (Math.hypot(finger.x - finger.ax, finger.y - finger.ay) < TOT) return;
    // Der Stoss geht, wohin der Pfeil zeigt. Nur wer mit ruhigem Finger zielt, dem rollt er beim Abheben ein wenig weg: Da gilt das Mittel der letzten 60 ms.
    const l = finger.spur.at(-1), neu = finger.spur.filter((p, i, a) => i === a.length - 1 || a[i + 1].ms > ms - 60), ruht = neu.every((p) => Math.hypot(p.dx - l.dx, p.dy - l.dy) < 7); let dx = l.dx * 0.01, dy = l.dy * 0.01;
    // Jeder Ort zählt so viel, wie lange der Finger dort war.
    if (ruht) neu.forEach((p, i) => { const k = (neu[i + 1]?.ms ?? ms) - Math.max(p.ms, ms - 60); dx += p.dx * k; dy += p.dy * k; });
    const w = winkelVon(dx, dy); verlange(() => w);
  }
  function mausZug(x, y) { maus.da = true; maus.x = x; maus.y = y; maus.ms = performance.now(); }
  function mausKlick(x, y) { mausZug(x, y); maus.klick = [x, y]; maus.stoesst = true; verlange(() => zuPunkt(maus.klick ? maus.klick[0] : maus.x, maus.klick ? maus.klick[1] : maus.y)[0]); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const ort = ortIm(event), mitMaus = event.pointerType === "mouse", los = state.phase === "bereit";
    if (los) { if (shell.live) return; losGehts(); } if (state.phase !== "spiel" || state.endet) return;
    if (mitMaus) { if (los) mausZug(...ort); else mausKlick(...ort); return; }
    maus.da = false; if (finger.id === null) { fingerAn(event.pointerId, ...ort, los); return; }
    const w = zielt(); if (w !== null && finger.id !== event.pointerId) { finger.zweiter = true; verlange(() => zielt() ?? w); }
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") { if (state.phase === "spiel" && !state.endet) mausZug(...ortIm(event)); return; }
    if (finger.id !== event.pointerId) return; const l = event.getCoalescedEvents?.() || []; for (const e of l.length ? l : [event]) fingerZug(event.pointerId, ...ortIm(e));
  });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId, false));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const TASTE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const r = TASTE[event.code], los = event.code === "Space" || event.code === "Enter"; if (!r && !los) return;
    const neu = state.phase === "bereit" && !shell.live; if (neu) { event.preventDefault(); if (event.repeat) return; losGehts(); } else if (state.phase !== "spiel") return;
    event.preventDefault(); if (event.repeat) return; if (r) tasten.add(event.code); else if (!neu) { maus.stoesst = false; const w = zielt() ?? state.S.ich.w; verlange(() => zielt() ?? w); }
  });
  document.addEventListener("keyup", (event) => tasten.delete(event.code));

  // ---------------------------------------------------------------------------
  // Die Hand und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten zwei Schritte und steht so in der Aufzeichnung.
  // a: Richtung + 1, b: wie schnell (0: niemand lenkt, dann bleibt a stehen), c: ein Stoss – kern.schritt
  const hand = { a: 0, b: 0, c: 0 };
  function handLesen() {
    const S = state.S, alt = hand.a, ms = performance.now(); let w = null, b = 0, tx = 0, ty = 0; hand.c = 0;
    for (const t of tasten) { tx += TASTE[t][0]; ty += TASTE[t][1]; } tx = clamp(tx, -1, 1); ty = clamp(ty, -1, 1);
    if (tx || ty) {
      // Von einer Taste zur nächsten läuft sie einen kleinen Bogen; kehrt man um, geht es sofort zurück.
      const ziel = winkelVon(tx, ty), ab = dreh.w === null || ms - dreh.ms > 250 ? 9 : kern.dreh(ziel, dreh.w); dreh.w = Math.abs(ab) > 2.2 ? ziel : dreh.w + clamp(ab, -0.4, 0.4); dreh.ms = ms; w = dreh.w; b = 1; if (!maus.stoesst && ms - maus.ms > 1500) maus.da = false;
    } else if (finger.id !== null) { w = zielt(); b = (Math.hypot(finger.x - finger.ax, finger.y - finger.ay) - LAUF) / (VOLL - LAUF); }
    else if (maus.da) {
      // Nach dem Klick läuft sie dem Zeiger erst wieder nach, wenn er sich bewegt oder der Stoss vorbei ist.
      if (maus.klick && !wunsch && (S.seit >= 30 || Math.hypot(maus.x - maus.klick[0], maus.y - maus.klick[1]) > 14)) maus.klick = null;
      if (!maus.klick) { const [z, d] = zuPunkt(maus.x, maus.y); if (d > 0.1) { w = z; b = (d - 0.06) / 0.8; } }
    }
    // Ein Zittern um eine einzige Stufe (ein gutes halbes Grad) macht nur die Aufzeichnung länger.
    b = w === null ? 0 : clamp(b, 0, 1) * K.STARK; if (w === null || Math.abs(b - hand.b) > 0.65) hand.b = Math.round(b);
    if (w !== null) { const a = 1 + richtung(w, K.LENK), d = Math.abs(a - alt); if (!alt || (d > 1 && d < K.LENK - 1)) hand.a = a; }
  }
  // Vor jedem Schritt: Ist ein Stoss verlangt, und kann sie schon?
  function stossHolen(i) { if (!wunsch) return; const S = state.S; if (S.tick > wunsch.bis) { wunsch = null; maus.klick = null; return; } if (S.sperre > 0 || hand.c) return; hand.c = 1 + richtung(wunsch.w()) + (i ? K.RICHT : 0); wunsch = null; }
  const probe = { a: 0, b: 0, c: 0 };
  // Aufgezeichnet wird am Ende der zwei Schritte: c mal 2, dazu 1, wenn hier Schluss war.
  function meldeHand(aus) { probe.a = hand.a; probe.b = hand.b; probe.c = hand.c * 2 + (aus ? 1 : 0); gegner?.takt(state.punkte, probe); }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; const i = S.tick % K.EIN; if (i === 0) { if (state.autopilot) Object.assign(hand, kern.pilot(S, state.autopilot)); else handLesen(); } if (!state.autopilot) stossHolen(i);
      kern.schritt(S, hand); nachSchritt(S);
      if (S.aus || S.tick % K.EIN === 0) { state.ms = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(S.aus); }
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst auf dem zweiten Kampfplatz.
  const DEMO_SAATEN = [61, 16, 50], DEMO_S = 35, demoDa = (S) => S.gegend >= 1 && S.pause <= 0;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang() { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; RAUS.length = 0; HALTUNG.clear(); state.wechsel = null; for (const D of DINGE) for (const d of D) { d.kaputt = false; d.stoss = 0; } }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    const S = lauf(); if (S && !S.aus && !(state.halt > 0)) haltungTakt(S, dt); rausTakt(dt); teileTakt(dt); if (state.tafel) state.tafel.t += dt; if (state.wechsel && (state.wechsel.t += dt / 0.8) >= 1) state.wechsel = null; if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Der Lauf entsteht Schritt für Schritt neu: aus der Saat und der Hand, die in der Aufzeichnung steht.
  function zuschauSchritt(auf) {
    const S = state.S, i = S.tick % K.EIN, P = K.EIN * K.TAKT_MS;
    if (i === 0) { const o = auf.ort(Math.min((S.tick / K.EIN + 1) * P, auf.dauer)); if (o) { hand.a = Math.round(Number(o.a) || 0); hand.b = Math.round(Number(o.b) || 0); const c = Math.round(Number(o.c) || 0); hand.c = Math.floor(c / 2); hand.aus = c % 2 === 1; } }
    kern.schritt(S, hand);
    // Damals war hier Schluss, auch wenn es hier noch weiterginge (eine sehr lange Aufzeichnung ist dünner, oder die Zeit war um).
    if (!S.aus && i === K.EIN - 1 && hand.aus) kern.ende(S, "zeit");
    nachSchritt(S);
  }
  function zuschauenTakt() {
    const auf = zuschauer?.lauf; if (!auf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), auf.dauer) / K.TAKT_MS, ziel = Math.floor(t + 1e-6);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(auf); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt(auf);
    state.rest = clamp(t - ziel, 0, 1); if (zuschauer.weiter() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, jubel: 0, tafel: null, gezeigt: new Set(), wechsel: null, stumm: false }); hand.a = hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt rku-prompt", prompt()); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel, mit dem Handgriff dieses Geräts.
  const beruehrt = window.matchMedia?.("(pointer: coarse)");
  const prompt = () => `${beruehrt?.matches ? "Ziehen lenkt, Loslassen stösst zu." : "Sie folgt dem Zeiger, ein Klick stösst zu."} Wirf alle aus dem Ring! Scharrt eine, greift sie gleich an: Stoss ihr entgegen!`;
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", rutsch: "Ins Leere gestossen und hinausgerutscht", prall: "An gesenkten Hörnern abgeprallt", kante: "Die Kante ist weggebrochen", kuh0: "Von der Jungen hinausgestossen", kuh1: "Von einer Eringerin hinausgestossen", kuh2: "Von der Schweren hinausgestossen", kuh3: "Von der Schlauen hinausgestossen", kuh4: "Von den Zwillingen hinausgestossen", kuh5: "Von der Sturen hinausgestossen", kuh6: "Von der Königin hinausgestossen" };
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel") {
      if (!state.S.aus) { kern.ende(state.S, "zeit"); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; state.ms = Math.ceil(state.S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(true); }
      // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss stockte.
      state.ms = Math.max(state.ms, (state.dauer + endeDauer(state.grund)) * 1000); meldeHand(true);
    }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: S.zahl && S.punkte > S.grundpunkte ? [{ was: S.zahl === 1 ? "1 Kuh aus dem Ring" : `${S.zahl} Kühe in ${S.kampf} ${S.kampf === 1 ? "Kampf" : "Kämpfen"}`, punkte: S.grundpunkte }, S.konterpunkte ? { was: "Gekontert", punkte: S.konterpunkte } : null, S.reihenpunkte ? { was: "Kurz nacheinander", punkte: S.reihenpunkte } : null].filter(Boolean) : null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Ringkuh", area: "geschwindigkeit", accent: "#C2552E", accentDark: "#3a2417", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "cowFight", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "cowFight", host, art: "tempo", fassung: "h1", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const l = [state.S.W.saat]; for (let i = 1; i <= n; i += 1) l.push(kern.aufstellung(state.S.W, i).join("")); return l.join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRingkuh = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, maus, mausZug, mausKlick, zielt, hand, zuBild, zuWelt, anfang, schluss, RAUS, UMWELT, welt, maleKuh, richtung,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
