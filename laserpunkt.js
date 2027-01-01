/*
 * laserpunkt.js – Laserpunkt
 * ---------------------------------------------------------------------------
 * Nachts in der Wohnung: Der Finger führt den roten Punkt, und die Katze
 * lässt ihn nicht aus den Augen. Lässt man los (am Computer: klickt man),
 * springt sie schnurgerade hin und fegt alles weg, was ihre Bahn berührt.
 *
 * Jeder Sprung kostet einen Laserpunkt. Gesucht ist der Weg, der mit möglichst
 * wenigen das ganze Zimmer leerräumt: Ist es leer, geht es ins nächste, und
 * neue Punkte kommen dazu (NEU, höchstens MAX auf einmal). Ist keiner mehr da
 * und es steht noch etwas, ist die Runde aus. Eine Uhr gibt es nicht.
 * Punkte: das erste Ding eines Sprungs zählt 1, das zweite 2, das dritte 3 … –
 * zwölf in einer einzigen Kette sind also 78.
 *
 * Die Ketten: Was weggefegt wird, fliegt in Sprungrichtung und landet je
 * Stockwerk einen Platz weiter; worauf es fällt, das reisst es mit. Hohe
 * Schränke kippen, wenn die Katze oben darauf springt, in Sprungrichtung, und
 * stossen den nächsten um. Ein Wippbrett kippt auf die Seite, auf der etwas
 * landet. Die Kugel rollt ihr Brett leer, fällt und rollt weiter, der
 * Kronleuchter reisst mit, was unter ihm steht, am Zipfel des Tischtuchs kommt
 * der ganze Tisch, und die Standuhr fällt beim kleinsten Schubs. Nur der
 * Kaktus hält den Sprung auf.
 *
 * Die Zimmer stehen in KARTEN und SPAET, zu jedem der kürzeste Weg; gespiegelt
 * wird gewürfelt. Die Prüfungen springen jeden dieser Wege nach.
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
    // 16,5 ms: Zwei Schritte sind genau eine Probe der Aufzeichnung (33 ms).
    const TAKT_MS = 16.5, HZ = 1000 / TAKT_MS, DT = TAKT_MS / 1000, EIN = 2;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Ein Zimmer ist 10 breit und 12 hoch (oben 0). Die Eingabe: a, b = Ort des
    // Punkts mal FEIN, c = 1, solange er zu sehen ist, plus 2 × Zahl der
    // Sprünge (modulo 4). V: Tempo des Sprungs, DICK: halbe Katze, DING: halbes
    // Ding, MITTE: Mitte über dem Brett, SITZ: Mitte der sitzenden Katze.
    // WURF: so schnell fliegt zur Seite, was weggefegt wird – je Stockwerk, das
    // es fällt, landet es damit einen Platz weiter. ROLL: Tempo der Kugel,
    // NEIGE: wie schräg ein Wippbrett am Ende hängt.
    const K = { TAKT_MS, EIN, B: 10, H: 12, FEIN: 50, X0: 0.95, SP: 1.35, V: 46, DICK: 0.3, DING: 0.42, MITTE: 0.46, SITZ: 0.52, G: 36, WURF: 3.5, ROLL: 7, NEIGE: 0.34, START: 7, MAX: 9, WECHSEL: 58, SPALTEN: 7, UHR: 4.7 };
    const REIHE = [1.95, 3.85, 5.75, 7.65, 9.55, 11.7], BODEN = REIHE[5];
    const spalte = (i) => K.X0 + i * K.SP;
    // ---- Die Zimmer --------------------------------------------------------
    // Sechs Reihen zu sieben Plätzen, von oben; gespiegelt wird beim Bauen.
    // Reihe 0 bis 3 sind Bretter (0: dort hängt auch der Kronleuchter), 4 die
    // Möbel, 5 der Boden.
    //   o  ein Ding        _  ein leeres Stück Brett     .  nichts
    //   s z  hoher Schrank mit einem Ding, , ; ohne (von seinem Dach bis zum Boden)
    //   w -  Wippbrett mit und ohne Ding                 t  Tisch mit Tuch
    //   G  Kugel   K  Kaktus   L  Kronleuchter   U  Standuhr
    // Zu jedem Zimmer sein kürzester Weg: Ort für Ort, wohin die Katze springt.
    // Jedes der ersten acht bringt etwas Neues, in der Reihenfolge von THEMEN:
    // Schrank, Kugel, Tischtuch, Wippbrett, Kaktus, zwei Schränke, Standuhr,
    // Kronleuchter. Danach SPAET, bunt gemischt und in zufälliger Tapete.
    const THEMEN = ["stube", "kueche", "porzellan", "studier", "bad", "musik", "atelier", "dach"];
    const KARTEN = {
      stube: [
        ["......./.oo..../.ss..../.ss.oo./.ss..../.ss.ooo", [[3.18,4.71],[1.05,1]]],
        ["......./oo...../..ss.../..ss.oo/..ss..o/..ss.oo", [[3.84,4.74],[0.7,3.21]]],
        ["ooo..../...ss../...ss../...ss.o/...ss.o/...ss.o", [[5.22,2.86],[0.7,1.35]]],
      ],
      kueche: [
        [".Go_o../..ss.oo/o.ss.../..ss.../..ss.../..ss.o.", [[1.68,1.43],[4.06,3.42]]],
        ["oG...../..ooo../.,s.o../.ss...o/.,s..../.ss...o", [[2.89,5.29],[1.95,1]]],
        [".Go..../..._ooo/.ooo.o./.o...../......./.o..o..", [[2.38,1],[9.3,11.4]]],
        [".ooG.../_ooo.../o_o..o_/oo...../....oo./..o...o", [[7.64,9.4],[4.6,1.41]]],
      ],
      porzellan: [
        ["oo...../ooo_.../oo...../......./.tttt../......o", [[8.93,11.38],[1.29,1.09]]],
        ["..oo..o/...o_oo/......./....ooo/.tttt../.....o.", [[9.3,1.03],[3.08,1.5],[5.42,3.82]]],
        [".ooo..o/o...s,./....ss./....s,./ttt.ss./...oss.", [[0.8,1.3],[9.3,1.5],[5.99,3.3]]],
        ["ooo_.../..ooo../....oo./...ooo./...tttt/.......", [[0.95,1],[7.7,3.2],[4.26,11.1]]],
      ],
      studier: [
        ["..www-./..w-w../.,,..../.ss.o../.ss..._/.,soo..", [[4.01,5.2],[4.73,1]]],
        ["..wwww./...-w../oo.,.../...s.oo/...s.../.o.so..", [[4.64,5.2],[4.68,1.03]]],
        [".www._./..www../.o_..../.._.s,./.o..ss./...oss.", [[3.85,1],[5.99,7.1],[4.71,11.4]]],
      ],
      bad: [
        ["..oo.GK/..,,.../..ss.../..ss.../..ss.../.oss..o", [[3.29,3.3],[3.15,1.26]]],
        ["...Gooo/..,s.../K.ss._o/..,s.../..ss..o/..ss...", [[5.31,1.89],[3.33,3.7]]],
        [".....Go/..ooo../...s,../Ko.ss../.o.ss../...sso.", [[8.04,1],[4.64,5.2]]],
      ],
      musik: [
        ["...oo../..,,;../..ssz../..,sz../..ssz../..sszUo", [[5.36,3.3],[5.57,1]]],
        ["._o..../......./.,s..../.ss.;;./.ss.zz./.ssozzo", [[3.93,4.75],[3.27,1.03]]],
        ["......./o.zz.../..zz,,./..zzss./..zzss./..zzss.", [[8.22,6.88],[5.99,5.2]]],
        ["..._o../...ooo./.....;z/..s..z;/_.s..zz/..soozz", [[6.89,1],[7.57,5.59]]],
      ],
      atelier: [
        [".ww-w../.ooo_../..,s.../..ss.../..ss.../.oss.Uo", [[3.16,4.7],[1.79,1.61]]],
        [".....oo/.--ww../.....oo/..,,.../..ss.../.ossUo.", [[3.74,7.4],[8.69,1],[4.84,3.38]]],
        ["..ww-w./..,s.../..ss.../..ss.../..ss.../.oss..U", [[8,1.04],[8.68,6.74]]],
        ["_o..oo./..oooo./..,..../..s..../..s..../.Usooo.", [[7.24,1],[1.3,1.41],[7.62,4.9]]],
      ],
      dach: [
        ["oo..L../w-.,,../...s,../oo.ss../...ss../..ossoo", [[4.64,3.39],[1.27,1.14]]],
        ["--...L./.,,.o_o/.s,..oo/.ss..oo/.ss.o../.ss...o", [[3.71,3.65],[7.14,1.5]]],
        ["o..L.../_ooo.oo/..s,.../o.ss.../..ss.../..ss...", [[5.44,5.31],[0.73,1.88],[9.3,3.53]]],
        [".o..L../..,,.../..ss.../..,s.../o.ss.../.ossUoo", [[3.69,3.49],[2.68,1]]],
      ],
    };
    const SPAET = [
      ["Gooo.../o..wwww/.s,..o./.ss..K./.,s._oo/.s,....", [[1.32,1],[2.9,5.54]]],
      ["..-www./.s,..oo/.ss..o_/.ss.K../.ss..o_/.ss.o..", [[3.64,3.43],[6.26,1.09]]],
      ["...._o./.....;z/..s,.zz/..ss.;;/o.ss.zz/..ss.zz", [[8.02,1],[7.34,3.3]]],
      ["...ooo./..;z.s,/..zz.ss/..;z.s,/..z;.ss/..;zUss", [[7.28,1],[7.34,3.3],[6.31,1]]],
      ["...Gooo/oo_o.o./.ss.oo./.s,..../.,s..oo/.,s.o..", [[4.46,1.84],[3.8,5.43]]],
      ["...oooG/oooo.../....,s./.o..ss./o...ss./...osso", [[9.3,1.03],[5.99,5.2]]],
      ["..oo.o_/...oo_o/..,,.oo/G.ss.../..ss..o/..ssoo.", [[8.1,1],[3.29,5.2],[4.8,1]]],
      ["...L.../oo..oo_/ooo.oo./....,s./ooo.ss./...oss.", [[9.07,1.01],[0.72,3.7],[6.25,7.59]]],
      [".L..ooo/.www.../o_o..../..s,..o/o.ss.../..ss.oo", [[3.95,6.69],[0.8,1.3],[9.3,1.5]]],
      ["wwww.../...s,../oo.ss.o/_o.ss../...,s../.o.,sU.", [[2.54,1.75],[4.58,3.17]]],
      [".www-.o/....ooo/....oo./.,,..../.ss..../.ss..U.", [[6.57,1],[7.32,6.52],[8.64,1.73]]],
      ["...L.../_..ww../.ww-.,,/Kooo.s,/o.ttt,,/.o...ss", [[5.04,3.28],[8.93,11.4],[4.95,1.29]]],
      ["oK...oo/.....s,/..._.ss/.Go..ss/o....s,/...ooss", [[8.53,1],[7.69,3.55],[0.99,1.3]]],
      ["ww-...o/...-w-./.,s.ooo/.s,.zz./.ss.zz./.ss.z;o", [[3.98,4.86],[4,1.56],[9.3,1.11]]],
      ["...K.w-/o.ss.../..ss;../..,sz../..ssz../..sszU.", [[9.3,1.4],[6.23,11.4]]],
      ["G...L../..z.www/..z..,s/..z..ss/..z..ss/.o;..ss", [[6.79,1.1],[7.38,5.6]]],
      ["...www-/K.oooo./..s.ooo/..s;;../..szz../.Usz;o.", [[5.7,1]]],
      ["...Goo./....o../....o../.s,.ooo/.ss.ttt/.sso...", [[5.23,1],[9.3,11.4],[5.86,8.74]]],
      ["--w..L./...wwww/.ss.._./.,sz;../.sszz../.sszz..", [[3.91,4.75],[7.89,1.18],[3.09,1.53]]],
      ["..oo_o./.o..ooG/.oo.s,;/....ss;/o...s,z/.oU.ssz", [[2.97,1],[8.4,1.29],[8.74,5.66]]],
      [".oooo../..ooo../.oooo../_o_.,,./.tttss./....s,.", [[5.88,1.19],[2.05,1.7],[7.76,6.67]]],
    ];
    // So viele neue Laserpunkte gibt es für ein leeres Zimmer, je Zimmer; die
    // letzte Zahl gilt weiter. Zuerst reicht es auch für Umwege, am Schluss
    // nur noch für den kürzesten Weg, und auch das nicht in jedem Zimmer.
    const NEU = [0, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 2];

    const aus = (l, i) => l[Math.min(i, l.length - 1)];

    // Ein Zimmer aus seiner Karte.
    //   f: Flächen, auf denen etwas steht oder landet (Brett, Wippe, Möbel,
    //      Dach und Fächer eines Schranks, Boden). gr: was zusammengehört.
    //   s: was kippen kann (Schränke, Standuhren). z: 0 steht, 1 kippt, 2 liegt.
    //   d: alles, was die Katze berühren kann. z: 0 steht, 1 fällt oder rollt,
    //      2 weg, 3 rutscht auf dem Wippbrett, 4 kippt im Schrank mit.
    //      zaehlt: muss weg, damit das Zimmer leer ist.
    // Gebaut wird immer ungespiegelt, gespiegelt wird zum Schluss.
    function bauen(karte, thema, spiegel, z) {
      const M = karte.split("/"), R = { karte, thema, spiegel, f: [], s: [], d: [], zahl: 0 }, streu = wuerfel(karte.length * 31 + karte.charCodeAt(9) * 7 + karte.charCodeAt(20));
      const flaeche = (art, x0, x1, y, o = {}) => { const f = { nr: R.f.length, art, x0, x1, y, s: -1, gr: R.f.length, mx: (x0 + x1) / 2, u: 0, dir: 0, spr: 0, tuch: false, von: 0, bis: 0, reihe: 0, ...o }; R.f.push(f); return f; };
      const ding = (art, x, y, f, o = {}) => { const q = { id: R.d.length, art, x, y, px: x, py: y, r: K.DING, m: K.MITTE, z: 0, zaehlt: art === "ding", vx: 0, vy: 0, spr: 0, warte: 0, f: f ? f.nr : -1, gr: f ? f.gr : -1, ab: -1, auf: -1, s: -1, bx: x, by: y, prall: 0, sorte: Math.floor(z() * 1000), ...o }; R.d.push(q); return q; };
      const rueck = () => (streu() * 2 - 1) * 0.07, boden = flaeche("boden", 0, K.B, BODEN);
      // Schränke: s oder z Ding, Komma oder Strichpunkt leer, von der obersten Reihe bis zum Boden
      for (const [voll2, leer] of [["s", ","], ["z", ";"]]) {
        const drin2 = (c) => c === voll2 || c === leer; let i = 0;
        while (i < K.SPALTEN) {
          if (!drin2(M[5][i])) { i += 1; continue; } let e = i; while (e + 1 < K.SPALTEN && drin2(M[5][e + 1])) e += 1; let r0 = 5; while (r0 > 0 && drin2(M[r0 - 1][i])) r0 -= 1;
          const x0 = spalte(i) - 0.66, x1 = spalte(e) + 0.66, y = REIHE[r0], nr = R.s.length; R.s.push({ nr, art: "schrank", x0, x1, y, h: BODEN - y, w: x1 - x0, z: 0, dir: 0, px: 0, t: 0, pt: 0, v: 0, ende: 1, spr: 0, los: false, warte: 0, uhr: -1, von: i, bis: e, reihe: r0 });
          for (let r = r0; r < 6; r += 1) { const f = flaeche(r === r0 ? "schrank" : "fach", x0, x1, r === 5 ? BODEN - 0.16 : REIHE[r], { s: nr, gr: 1000 + nr, von: i, bis: e, reihe: r }); for (let k = i; k <= e; k += 1) if (M[r][k] === voll2) ding("ding", spalte(k) + rueck(), f.y, f, { s: nr }); }
          i = e + 1;
        }
      }
      for (let r = 0; r < 6; r += 1) {
        const Z = M[r]; let i = 0;
        while (i < K.SPALTEN) {
          const c = Z[i], x = spalte(i);
          if (c === "L") { ding("leuchter", x, 1.75, null, { r: 0.62, m: 0, zaehlt: true }); i += 1; continue; }
          if (r === 5) {
            if (c === "o") ding("ding", x + rueck(), BODEN, boden); if (c === "G") ding("kugel", x, BODEN, boden, { zaehlt: false }); if (c === "K") ding("kaktus", x, BODEN, boden, { zaehlt: false });
            if (c === "U") { const nr = R.s.length, h = K.UHR; R.s.push({ nr, art: "uhr", x0: x - 0.46, x1: x + 0.46, y: BODEN - h, h, w: 0.92, z: 0, dir: 0, px: 0, t: 0, pt: 0, v: 0, ende: 1, spr: 0, los: false, warte: 0, uhr: -1, von: i, bis: i, reihe: 5 }); flaeche("schrank", x - 0.46, x + 0.46, BODEN - h, { s: nr, gr: 1000 + nr, von: i, bis: i, reihe: 3 }); R.s[nr].uhr = ding("uhr", x, BODEN, null, { s: nr, zaehlt: true, gr: 1000 + nr }).id; }
            i += 1; continue;
          }
          const art = "ot_GK".includes(c) ? 1 : "w-".includes(c) ? 2 : 0; if (!art) { i += 1; continue; }
          let e = i; while (e + 1 < K.SPALTEN && (art === 1 ? "ot_GK" : "w-").includes(Z[e + 1])) e += 1;
          const tuch = Z.slice(i, e + 1).includes("t"), f = flaeche(art === 2 ? "wippe" : r === 4 ? "moebel" : "brett", spalte(i) - 0.62, spalte(e) + 0.62, REIHE[r], { tuch, von: i, bis: e, reihe: r });
          for (let k = i; k <= e; k += 1) { const u = Z[k]; if (u === "o" || u === "t" || u === "w") ding("ding", spalte(k) + rueck(), f.y, f); else if (u === "G") ding("kugel", spalte(k), f.y, f, { zaehlt: false }); else if (u === "K") ding("kaktus", spalte(k), f.y, f, { zaehlt: false }); }
          if (tuch) ding("zipfel", f.x0 + 0.12, f.y + 1.45, f, { r: 0.4, m: 0.45, zaehlt: false });
          i = e + 1;
        }
      }
      if (spiegel) { const um = (o) => { const a = K.B - o.x1; o.x1 = K.B - o.x0; o.x0 = a; }; for (const f of R.f) { um(f); f.mx = K.B - f.mx; const a = 6 - f.bis; f.bis = 6 - f.von; f.von = a; } for (const s of R.s) { um(s); const a = 6 - s.bis; s.bis = 6 - s.von; s.von = a; } for (const q of R.d) q.x = q.px = q.bx = K.B - q.x; }
      R.zahl = R.d.filter((q) => q.zaehlt).length; return R;
    }

    // ---- Geometrie ---------------------------------------------------------
    // Wie nah eine gerade Bahn an einem Ding vorbeiführt (die Katze halb so dick wie DICK): 0…1 oder −1
    function streif(q, x0, y0, x1, y1) {
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, cy = q.y - q.m, t = l2 > 0 ? clamp(((q.x - x0) * dx + (cy - y0) * dy) / l2, 0, 1) : 0;
      if (q.art === "uhr") { for (let i = 0; i <= 12; i += 1) { const u = i / 12, x = x0 + dx * u, y = y0 + dy * u; if (x > q.x - 0.72 && x < q.x + 0.72 && y > BODEN - K.UHR - 0.2) return u; } return -1; }
      const a = x0 + dx * t - q.x, b = y0 + dy * t - cy, R = q.r + K.DICK; return a * a + b * b <= R * R ? t : -1;
    }
    const drin = (x, y) => [clamp(x, 0.7, K.B - 0.7), clamp(y, 1, BODEN - 0.3)];
    const rest = (R) => { let n = 0; for (const q of R.d) if (q.zaehlt && q.z === 0) n += 1; return n; };
    // Wie hoch eine Fläche an einer Stelle liegt (ein Wippbrett hängt schräg)
    const hoehe = (f, x) => (f.u > 0 ? f.y + (x - f.mx) * f.dir * K.NEIGE * weich(f.u) : f.y);
    // Ein Schrank kippt um seine untere Kante. Der Winkel steht als t = tan(θ/2)
    // da: So braucht es kein sin und kein cos.
    const winkel = (t) => { const n = 1 + t * t; return [2 * t / n, (1 - t * t) / n]; };
    const ausSin = (s) => { const u = clamp(s, 0, 1); return u / (1 + Math.sqrt(Math.max(0, 1 - u * u))); };
    // Wo ein Punkt eines Schranks nach dem Kippen ist
    function gekippt(s, x, y, t = s.t) { const [si, co] = winkel(t), a = (x - s.px) * s.dir, b = BODEN - y; return [s.px + s.dir * (a * co + b * si), BODEN - (b * co - a * si)]; }
    // Liegt ein Punkt im Körper eines (kippenden) Schranks? vor: wie weit vor der Front er noch zählt
    function imSchrank(s, x, y, vor = 0, oben = 0, t = s.t) { const [si, co] = winkel(t), a = (x - s.px) * s.dir, b = BODEN - y, l = a * si + b * co, h = b * si - a * co; return l > 0 && l < s.h + oben && h > -vor && h < s.w; }
    // Kann er auf diese Seite kippen, und wie weit? 0: nein. Er fällt bis auf den
    // Boden, bis an die Wand, auf ein Möbel oder auf das, was schon liegt.
    function spielraum(R, s, dir) {
      const px = dir > 0 ? s.x1 : s.x0, wand = dir > 0 ? K.B - px : px; let si = Math.min(1, wand / s.h); if (si < 0.3) return 0;
      for (const f of R.f) { if (f.art !== "moebel") continue; const a = dir > 0 ? f.x0 - px : px - f.x1, b = BODEN - f.y; if (a < -0.3) continue; const l = laenge(a, b); if (l < s.h) si = Math.min(si, Math.max(0, a) / l); }
      for (const n of R.s) { if (n === s || n.z === 1) continue; const a = dir > 0 ? n.x0 - px : px - n.x1; if (n.z === 0 && a > -0.1 && !faellt(R, n, dir)) si = Math.min(si, beruehrt(s, n, a)); }
      let t = ausSin(si); for (const n of R.s) if (n !== s && n.z === 2) t = Math.min(t, ruht(s, px, dir, n, n.t, t)); return winkel(t)[0] < 0.2 ? 0 : t;
    }
    const faellt = (R, n, dir) => { const wand = dir > 0 ? K.B - n.x1 : n.x0; if (wand / n.h < 0.3) return false; for (const f of R.f) { if (f.art !== "moebel") continue; const a = dir > 0 ? f.x0 - n.x1 : n.x0 - f.x1; if (a > -0.3 && a < 0.45) return false; } return true; };
    // Bei welchem Winkel (sin) ein kippender Schrank den nächsten stehenden berührt; über 1: gar nicht
    const beruehrt = (s, n, a) => { const g = Math.max(0, a); if (g >= s.h) return 2; const hoch = Math.sqrt(s.h * s.h - g * g); return hoch <= n.h ? g / s.h : g / laenge(g, n.h); };
    // Wie weit er kippen kann, bis seine Front auf dem liegt, was von n daliegt
    function ruht(s, px, dir, n, nt, bis) { const P = { ...s, px, dir }; for (let t = 0.04; t < bis; t += 0.02) { const [si, co] = winkel(t); for (let i = 1; i <= 12; i += 1) { const l = s.h * i / 12; if (imSchrank(n, px + dir * l * si, BODEN - l * co, 0, 0, nt)) return Math.max(0, t - 0.02); } for (const [a, b] of [[0, 0], [n.h, 0]]) { const q = gekippt(n, n.dir > 0 ? n.x0 : n.x1, BODEN - a, nt); if (b === 0 && imSchrank(P, q[0], q[1], 0, 0, t)) return Math.max(0, t - 0.02); } } return bis; }

    // ---- Ereignisse, Sprünge, Ketten ---------------------------------------
    const melde = (S, art, o) => { if (!S.probe) S.ereignis.push({ art, ...o }); };
    // Ein Ding kommt ins Fliegen. vx, vy: der Stoss. ab: Worauf es stand, darauf fällt es nicht zurück.
    function stoss(S, q, J, vx, vy, warte = 0) {
      if (q.z !== 0 && q.z !== 4 && q.z !== 3) return; if (q.art === "uhr") { kippen(S, S.raum.s[q.s], vx < 0 ? -1 : 1, J, 1.1); return; }
      q.z = 1; q.spr = J.id; q.warte = warte; q.vx = vx; q.vy = vy; q.ab = q.gr; q.auf = -1; q.prall = 0; if (q.zaehlt) { J.n += 1; J.offen += 1; }
      if (q.art === "kugel") { q.auf = q.f; q.vx = (vx < 0 ? -1 : 1) * K.ROLL; q.vy = 0; if (q.f < 0) q.auf = -1; } melde(S, "weg", { id: q.id, was: q.art, spr: J.id });
    }
    // Es zerspringt: das k-te Ding eines Sprungs zählt k.
    function bricht(S, q, J) { q.z = 2; if (!q.zaehlt) { melde(S, "krach", { id: q.id, was: q.art }); return; } J.k += 1; J.offen -= 1; J.punkte += J.k; S.punkte += J.k; S.scherben += 1; melde(S, "scherbe", { id: q.id, was: q.art, k: J.k, spr: J.id }); }
    function getroffen(S, q, J, ux, uy) {
      const R = S.raum, sx = ux >= 0 ? 1 : -1;
      if (q.art === "kaktus") { melde(S, "miau", { id: q.id }); S.pause = 26; return true; }
      if (q.art === "zipfel") { q.z = 2; melde(S, "tuch", { id: q.id, f: q.f }); const zu = q.x < R.f[q.f].mx ? -1 : 1; for (const o of R.d) if (o.f === q.f && o.z === 0) stoss(S, o, J, zu * K.WURF, -2, Math.round(Math.abs(o.x - q.x) * 2.5)); return false; }
      if (q.art === "leuchter") { stoss(S, q, J, 0, 0); return false; }
      if (q.art === "uhr" || q.art === "kugel") { stoss(S, q, J, sx, 0); return false; }
      stoss(S, q, J, clamp(ux * 1.4, -1, 1) * K.WURF, -2); return false;
    }
    // Ein Schrank beginnt zu kippen. v: Schwung von dem, der ihn anstösst
    function kippen(S, s, dir, J, v = 0) {
      if (s.z !== 0) return false; const t = spielraum(S.raum, s, dir); if (!t) { melde(S, "wackelt", { s: s.nr, dir }); return false; }
      s.z = 1; s.dir = dir; s.px = dir > 0 ? s.x1 : s.x0; s.t = s.pt = 0; s.v = v; s.ende = t; s.spr = J.id; s.los = false; for (const q of S.raum.d) if (q.s === s.nr && q.z === 0) { q.z = 4; q.bx = q.x; q.by = q.y; } if (s.uhr >= 0) { J.n += 1; J.offen += 1; S.raum.d[s.uhr].spr = J.id; }
      melde(S, "kippt", { s: s.nr, dir, was: s.art }); return true;
    }
    // Was im Schrank und darauf steht, fliegt in Kipprichtung heraus.
    function ausleeren(S, s, J) { s.los = true; for (const q of S.raum.d) if (q.s === s.nr && q.z === 4 && q.art !== "uhr") stoss(S, q, J, s.dir * K.WURF, -1); }
    function schraenke(S) {
      const R = S.raum; for (const s of R.s) {
        s.pt = s.t; if (s.z !== 1) continue; const J = S.sprung.get(s.spr); s.v += (1.1 + 11 * s.t) * DT; s.t = Math.min(s.ende, s.t + s.v * DT); const fertig = s.t >= s.ende;
        for (const q of R.d) if (q.s === s.nr && q.z === 4 && q.art !== "uhr") [q.x, q.y] = gekippt(s, q.bx, q.by);
        if (!s.los && (s.t > 0.15 || fertig)) ausleeren(S, s, J);
        // Was im Weg steht, nimmt er mit; den nächsten Schrank stösst er um.
        for (const q of R.d) if (q.z === 0 && q.s !== s.nr && q.art !== "zipfel" && q.art !== "uhr" && imSchrank(s, q.x, q.y - q.m, 0.34, 0.2)) stoss(S, q, J, s.dir * K.WURF, -2);
        for (const n of R.s) { if (n === s || n.z !== 0) continue; const a = s.dir > 0 ? n.x0 - s.px : s.px - n.x1; if (a < -0.1) continue; const b = beruehrt(s, n, a); if (b > 1 || winkel(s.t)[0] < b) continue; if (kippen(S, n, s.dir, J, Math.max(0.5, s.v * 0.9))) s.ende = Math.max(s.t, Math.min(s.ende, ruht(s, s.px, s.dir, n, n.ende, s.ende))); }
        if (S.auf === s.nr) { [S.x, S.y] = gekippt(s, S.lx, S.ly); S.y = Math.min(S.y, BODEN - K.SITZ); S.x = clamp(S.x, 0.7, K.B - 0.7); }
        if (fertig) { s.z = 2; melde(S, "gefallen", { s: s.nr, was: s.art, v: s.v }); if (s.uhr >= 0) { const q = R.d[s.uhr]; [q.x] = gekippt(s, q.bx, BODEN - s.h * 0.6); bricht(S, q, J); } if (S.auf === s.nr) { S.auf = -1; if (s.ende > 0.72) { S.x = clamp(s.px + s.dir * (s.h + 0.55), 0.7, K.B - 0.7); S.y = BODEN - K.SITZ; S.halt = "boden"; } else S.halt = "schraeg"; } }
      }
    }
    // Ein Wippbrett kippt auf die Seite, auf der etwas landet; was darauf steht, rutscht hinunter.
    function wippen(S, f, dir, J) { if (f.u > 0) return; f.u = 0.001; f.dir = dir; f.spr = J.id; melde(S, "wippt", { f: f.nr, dir }); for (const q of S.raum.d) if (q.f === f.nr && q.z === 0) { q.z = 3; q.spr = J.id; q.vx = dir * 0.6; if (q.zaehlt) { J.n += 1; J.offen += 1; } } }
    const seite = (f, x, sx) => (x < f.mx - 0.2 ? -1 : x > f.mx + 0.2 ? 1 : sx < 0 ? -1 : 1);

    // Loslassen: Sie springt, sofort. Ist sie noch unterwegs, gleich danach. Jeder Sprung kostet einen Punkt.
    function springen(S, x, y) {
      const [zx, zy] = drin(x, y), l = laenge(zx - S.x, zy - S.y); if (l < 0.5 || S.vorrat <= 0) return;
      S.spr += 1; S.spruenge += 1; S.vorrat -= 1; const J = { id: S.spr, n: 0, k: 0, offen: 0, punkte: 0, da: false }; S.sprung.set(J.id, J); S.auf = -1;
      S.flug = { x0: S.x, y0: S.y, x1: zx, y1: zy, l, s: 0, J }; if (Math.abs(zx - S.x) > 0.05) S.rechts = zx > S.x; melde(S, "sprung", { l, rest: S.vorrat });
    }
    // Worauf sie an einer Stelle landet: das, was gleich darunter ist. null: Sie krallt sich an die Tapete.
    function landeplatz(R, x, y) {
      let best = null, h = 99; for (const f of R.f) { if (x < f.x0 - 0.15 || x > f.x1 + 0.15) continue; if (f.s >= 0 && R.s[f.s].z !== 0) continue; const k = hoehe(f, x); if (k > y - 0.15 && k < y + (f.art === "schrank" ? 1.3 : 1.15) && k < h) { h = k; best = f; } } return best && { f: best, y: h };
    }
    function landen(S, J, ux) {
      const R = S.raum, y0 = S.y, L = landeplatz(R, S.x, S.y); S.flug = null; J.da = true; S.auf = -1;
      if (!L) { S.halt = "wand"; melde(S, "landung", { halt: "wand", y: 0 }); return; }
      S.y = L.y - K.SITZ; S.halt = L.f.art === "boden" ? "boden" : "brett"; melde(S, "landung", { halt: S.halt, y: S.y - y0 });
      // Steht dort noch etwas, ist es jetzt auch weg.
      for (const q of R.d) if (q.z === 0 && q.art !== "zipfel" && q.art !== "uhr" && q.art !== "leuchter" && laenge(q.x - S.x, q.y - q.m - S.y) < q.r + 0.33) { if (q.art === "kaktus") { S.halt = "wand"; S.y = y0; getroffen(S, q, J, ux, 0); return; } stoss(S, q, J, (Math.abs(ux) > 0.25 ? (ux < 0 ? -1 : 1) : q.x < S.x ? -1 : 1) * K.WURF, -2); }
      if (L.f.art === "schrank") { const s = R.s[L.f.s]; S.lx = S.x; S.ly = S.y; S.auf = s.nr; if (!kippen(S, s, kippSeite(s, S.x, ux), J)) S.auf = -1; }
      if (L.f.art === "wippe") { wippen(S, L.f, seite(L.f, S.x, ux), J); S.auf = -2 - L.f.nr; }
    }
    // Er kippt dorthin, wohin sie springt; kommt sie steil von oben, auf die Seite, auf der sie landet.
    const kippSeite = (s, x, ux) => (Math.abs(ux) > 0.25 ? (ux < 0 ? -1 : 1) : x < (s.x0 + s.x1) / 2 ? -1 : 1);
    function fliegen(S) {
      const F = S.flug, J = F.J, s0 = F.s, ux = (F.x1 - F.x0) / F.l, uy = (F.y1 - F.y0) / F.l; F.s = Math.min(F.l, F.s + K.V * DT);
      const ax = F.x0 + ux * s0, ay = F.y0 + uy * s0, bx = F.x0 + ux * F.s, by = F.y0 + uy * F.s, T = [];
      for (const q of S.raum.d) if (q.z === 0) { const t = streif(q, ax, ay, bx, by); if (t >= 0) T.push([t, q]); }
      T.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); S.x = bx; S.y = by;
      for (const [t, q] of T) if (q.z === 0 && getroffen(S, q, J, ux, uy)) { S.x = lerp(ax, bx, t) - ux * 0.35; S.y = lerp(ay, by, t) - uy * 0.35; [S.x, S.y] = drin(S.x, S.y); F.s = F.l; break; }
      if (F.s >= F.l) landen(S, J, ux);
    }

    // Was unterwegs ist: fallen, rollen, rutschen, zerspringen.
    function bewegen(S) {
      const R = S.raum; for (const q of R.d) { q.px = q.x; q.py = q.y; } schraenke(S);
      for (const f of R.f) if (f.u > 0 && f.u < 1) f.u = Math.min(1, f.u + DT * 4.2);
      if (S.auf <= -2) S.y = hoehe(R.f[-2 - S.auf], S.x) - K.SITZ;
      for (const q of R.d) {
        if (q.z !== 1 && q.z !== 3) continue; const J = S.sprung.get(q.spr); if (q.warte > 0) { q.warte -= 1; continue; }
        if (q.z === 3) { const f = R.f[q.f]; q.vx += f.dir * 15 * weich(f.u) * DT; q.x += q.vx * DT; q.y = hoehe(f, q.x); if (q.x < f.x0 || q.x > f.x1) { const n = J.n, o = J.offen; stoss(S, q, J, f.dir * K.WURF, 1); J.n = n; J.offen = o; if (q.art === "kugel") { q.auf = -1; q.vx = f.dir * K.WURF; q.vy = 1; } } continue; }
        if (q.art === "kugel" && q.auf >= 0) { rollen(S, q, J); continue; }
        q.vy += K.G * DT; const y0 = q.y; q.x += q.vx * DT; q.y += q.vy * DT; if (q.x < 0.4) { q.x = 0.4; q.vx = q.art === "kugel" ? Math.abs(q.vx) : 0; } else if (q.x > K.B - 0.4) { q.x = K.B - 0.4; q.vx = q.art === "kugel" ? -Math.abs(q.vx) : 0; }
        if (q.vy <= 0) continue; const sx = Math.abs(q.vx) > 0.5 ? (q.vx < 0 ? -1 : 1) : 0;
        // Was fällt, reisst mit, worauf es trifft.
        let hin = false; if (q.art !== "leuchter") for (const o of R.d) { if (o.z !== 0 || o === q || o.gr === q.ab || o.art === "zipfel" || o.art === "leuchter" || o.art === "uhr") continue; const a = o.x - q.x; if (a > 0.76 || a < -0.76 || q.y < o.y - 0.95 || q.y > o.y + 0.25) continue; stoss(S, o, J, (sx || (a < 0 ? -1 : 1)) * K.WURF, -2); hin = true; if (q.art !== "kugel") break; }
        if (hin && q.art !== "kugel") { bricht(S, q, J); continue; }
        // Die oberste Fläche, durch die es in diesem Schritt fällt
        let L = null, h = 99; const halb = q.art === "leuchter" ? 0.75 : 0.12; for (const f of R.f) { if ((f.gr === q.ab && f.art !== "boden") || q.x < f.x0 - halb || q.x > f.x1 + halb || (f.s >= 0 && R.s[f.s].z !== 0)) continue; const k = hoehe(f, q.x); if (k >= y0 - 0.02 && k <= q.y && k < h) { h = k; L = f; } }
        if (!L) continue; q.y = h;
        if (q.art === "leuchter") for (const o of R.d) if (o.z === 0 && o.art !== "zipfel" && o.art !== "uhr" && o.art !== "leuchter" && o.x > q.x - 1.5 && o.x < q.x + 1.5 && Math.abs(o.y - h) < 0.3) stoss(S, o, J, (o.x < q.x ? -1 : 1) * K.WURF, -2);
        if (L.art === "wippe") wippen(S, L, seite(L, q.x, q.vx), J);
        if (q.art === "kugel") { q.auf = L.nr; q.f = L.nr; q.gr = L.gr; q.ab = -1; q.vx = (q.vx < 0 ? -1 : 1) * K.ROLL; q.vy = 0; q.prall = 0; melde(S, "poltert", { id: q.id }); } else bricht(S, q, J);
      }
      for (const [id, J] of S.sprung) if (J.da && J.offen === 0 && !R.d.some((q) => q.z !== 0 && q.z !== 2 && q.spr === id) && !R.s.some((s) => s.z === 1 && s.spr === id)) { if (J.n) { S.meiste = Math.max(S.meiste, J.n); const g = J.n < 4 ? "klein" : J.n < 8 ? "mittel" : "gross"; (S.gross[g] ||= [0, 0])[0] += 1; S.gross[g][1] += J.punkte; melde(S, "summe", { n: J.n, punkte: J.punkte }); } S.sprung.delete(id); }
    }
    // Die Kugel rollt ihr Brett leer, fällt über die Kante und rollt auf dem
    // nächsten weiter. An der Wand kehrt sie um; am Boden bleibt sie dort liegen.
    function rollen(S, q, J) {
      const R = S.raum, f = R.f[q.auf], sx = q.vx < 0 ? -1 : 1; if (f.s >= 0 && R.s[f.s].z !== 0) { q.auf = -1; q.ab = f.gr; return; } q.x += q.vx * DT; q.y = hoehe(f, q.x);
      for (const o of R.d) if (o.z === 0 && o !== q && Math.abs(o.y - q.y) < 0.4 && o.art !== "zipfel" && o.art !== "leuchter" && (o.x - q.x) * sx > -0.2 && (o.x - q.x) * sx < (o.art === "uhr" ? 0.9 : 0.75)) stoss(S, o, J, sx * K.WURF, -2);
      if (f.u > 0 && f.dir !== sx) { q.vx += f.dir * 30 * DT; }
      if (q.x < 0.42 || q.x > K.B - 0.42) { q.x = clamp(q.x, 0.42, K.B - 0.42); q.prall += 1; if (f.art === "boden" || q.prall > 2) { q.z = 0; q.f = f.nr; q.gr = f.gr; q.vx = 0; melde(S, "steht", { id: q.id }); return; } q.vx = -sx * K.ROLL; melde(S, "poltert", { id: q.id }); return; }
      if (q.x < f.x0 - 0.1 || q.x > f.x1 + 0.1) { q.auf = -1; q.ab = f.gr; q.vx = sx * K.WURF; q.vy = 0; }
    }
    const unruhig = (S) => Boolean(S.flug) || S.raum.d.some((q) => q.z === 1 || q.z === 3 || q.z === 4) || S.raum.s.some((s) => s.z === 1);
    // Eine Kopie zum Ausprobieren, ohne Bild und Ton
    function kopie(S) { const R = S.raum; return { ...S, probe: true, ereignis: [], wunsch: [], gross: {}, flug: S.flug && { ...S.flug }, sprung: new Map([...S.sprung].map(([k, J]) => [k, { ...J }])), raum: { ...R, f: R.f.map((f) => ({ ...f })), s: R.s.map((s) => ({ ...s })), d: R.d.map((q) => ({ ...q })) } }; }
    // Was ein Sprung anrichtet: der Zustand, wenn alles wieder still ist
    function probe(S, x, y) { const T = kopie(S); T.vorrat = 99; springen(T, x, y); if (T.flug) T.flug.J = T.sprung.get(T.flug.J.id); let n = 0; while ((unruhig(T) || T.pause > 0) && n < 500) { n += 1; if (T.pause > 0) T.pause -= 1; if (T.flug) fliegen(T); bewegen(T); } T.lang = n; return T; }

    // ---- Der Lauf ----------------------------------------------------------
    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }
    // Das nächste Zimmer: zuerst der Reihe nach, dann gemischt, nie zweimal
    // hintereinander dieselbe Karte oder dieselbe Tapete.
    function zimmer(S, nr) {
      const w = S.z, spiegel = w() < 0.5; if (nr < THEMEN.length) { const th = THEMEN[nr], l = KARTEN[th], k = l[Math.floor(w() * l.length)]; return { ...bauen(k[0], th, spiegel, w), weg: k[1] }; }
      if (!S.stapel.length) S.stapel = SPAET.map((_, i) => i); const i = Math.floor(w() * S.stapel.length), [k] = S.stapel.splice(i, 1); let th = THEMEN[Math.floor(w() * 8)]; if (th === S.raum.thema) th = THEMEN[(THEMEN.indexOf(th) + 3) % 8];
      return { ...bauen(SPAET[k][0], th, spiegel, w), weg: SPAET[k][1] };
    }
    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], stapel: [], raum: null, kommt: null, alt: null, nr: 0,
        // Die Katze: Mitte, vorige Lage, worauf sie ist, wohin sie schaut. auf:
        // der Schrank (ab 0) oder das Wippbrett (−2 − nr), das sie gerade mitnimmt
        x: 0, y: 0, px: 0, py: 0, halt: "boden", rechts: true, flug: null, pause: 0, auf: -1, lx: 0, ly: 0,
        // Der Punkt, und wie viele noch in der Batterie sind
        zx: 5, zy: 6, pzx: 5, pzy: 6, da: false, zahl: 0, wunsch: [], vorrat: K.START,
        leer: 0, wechsel: 0, still: 0, spr: 0, sprung: new Map(), spruenge: 0, meiste: 0, gross: {}, zimmer: 0, scherben: 0, imZimmer: 0, probe: false,
      };
      S.raum = zimmer(S, 0); S.kommt = zimmer(S, 1); eintreten(S); S.px = S.x; S.py = S.y; return S;
    }
    // Sie kommt immer unten an derselben Seite herein.
    function eintreten(S) { const sp = S.raum.spiegel; S.x = sp ? K.B - 0.95 : 0.95; S.y = BODEN - K.SITZ; S.halt = "boden"; S.rechts = !sp; S.flug = null; S.pause = 0; S.auf = -1; S.wunsch.length = 0; S.imZimmer = S.spruenge; }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; melde(S, "ende", { grund }); }
    // Leer: weiter ins nächste Zimmer, und es gibt neue Punkte.
    const neuePunkte = (nr) => aus(NEU, nr);
    function weiter(S) {
      const brauchte = S.spruenge - S.imZimmer; S.zimmer += 1; S.nr += 1; S.alt = S.raum; S.ax = S.x; S.ay = S.y; S.raum = S.kommt; S.kommt = zimmer(S, S.nr + 1); const vor = S.vorrat; S.vorrat = Math.min(K.MAX, S.vorrat + neuePunkte(S.nr));
      S.wechsel = K.WECHSEL; S.sprung.clear(); S.leer = S.still = 0; eintreten(S); S.px = S.x; S.py = S.y; melde(S, "zimmer", { nr: S.nr, thema: S.raum.thema, neu: S.vorrat - vor, brauchte });
    }
    function schritt(S, H) {
      if (S.aus) return; S.tick += 1; S.px = S.x; S.py = S.y; S.pzx = S.zx; S.pzy = S.zy;
      S.zx = clamp(H.a / K.FEIN, 0, K.B); S.zy = clamp(H.b / K.FEIN, 0, K.H); S.da = H.c % 2 === 1; const n = Math.floor(H.c / 2);
      if (n !== S.zahl) { S.zahl = n; if (S.wechsel < 16) { if (S.wunsch.length > 1) S.wunsch.pop(); S.wunsch.push([S.zx, S.zy]); } }
      if (S.wechsel > 0) { S.wechsel -= 1; if (S.wechsel === 0) S.alt = null; return; }
      if (S.pause > 0) S.pause -= 1;
      if (!S.flug && !S.pause && !S.leer && S.wunsch.length) { const [x, y] = S.wunsch.shift(); springen(S, x, y); }
      if (S.flug) fliegen(S); bewegen(S);
      if (unruhig(S)) { S.leer = S.still = 0; return; }
      if (!rest(S.raum)) { S.leer += 1; if (S.leer > 15) weiter(S); return; } S.leer = 0;
      // Kein Punkt mehr, und es steht noch etwas: aus.
      if (S.vorrat <= 0) { S.still += 1; if (S.still > 24) ende(S, "punkte"); } else S.still = 0;
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => [S.tick, S.punkte, S.nr, S.vorrat, S.spruenge, Math.round(S.x * 1e4), Math.round(S.y * 1e4), rest(S.raum), S.scherben];

    // Was die Katze selbst berührt, wenn sie jetzt hierhin springt, und was unter
    // ihr kippt. Die Kette danach muss man selber sehen.
    function zielt(S, x, y) {
      const R = S.raum, [x1, y1] = drin(x, y), ux = (x1 - S.x) / (laenge(x1 - S.x, y1 - S.y) || 1), T = []; for (const q of R.d) if (q.z === 0) { const t = streif(q, S.x, S.y, x1, y1); if (t >= 0) T.push([t, q]); }
      let halt = 2; for (const [t, q] of T) if (q.art === "kaktus") halt = Math.min(halt, t); const L = halt > 1 ? landeplatz(R, x1, y1) : null, direkt = T.filter(([t]) => t <= halt).map(([, q]) => q.id); if (!L) return { direkt, kippt: -1, wippt: -1, dir: 0, halt };
      if (L.f.art === "schrank") { const s = R.s[L.f.s], dir = kippSeite(s, x1, ux); return { direkt, kippt: s.nr, wippt: -1, dir, geht: spielraum(R, s, dir) > 0, halt }; }
      return { direkt, kippt: -1, wippt: L.f.art === "wippe" && !L.f.u ? L.f.nr : -1, dir: seite(L.f, x1, ux), halt };
    }

    // ---- Der eingebaute Pilot ----------------------------------------------
    // Für Vorführung und Prüfung, und mit Verzug, Zielfehler und schlechterer
    // Wahl als nachgebildeter Mensch. kette: wie oft er bei einem Sprung die ganze
    // Kette vorhersieht (sonst nur, was er selbst berührt), weg: wie oft er im
    // neuen Zimmer den besten Weg (karte) kennt, wahl: wie viele Sprünge er abwägt.
    const GUETE = {
      neuling: { verzug: 76, zug: 22, fehler: 0.55, kette: 0.12, weg: 0, wahl: 9, rausch: 1.6 }, geuebt: { verzug: 62, zug: 17, fehler: 0.32, kette: 0.4, weg: 0.12, wahl: 16, rausch: 0.9 },
      koenner: { verzug: 50, zug: 14, fehler: 0.17, kette: 0.75, weg: 0.45, wahl: 24, rausch: 0.4 }, perfekt: { verzug: 26, zug: 9, fehler: 0.02, kette: 1, weg: 1, wahl: 44, rausch: 0 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, los: 0, ab: [5, 6], ziel: null, dann: [], zahl: 0, zimmer: -1, liste: null, best: null, H: { a: 250, b: 300, c: 0 } }; }
    // Wohin ein Sprung lohnen könnte: über jedes Ding hinaus, an die Enden jeder Fläche, auf Schränke und Wippbretter
    function ziele(S) {
      const R = S.raum, Z = [], dazu = (x, y) => { const [a, b] = drin(x, y); if (laenge(a - S.x, b - S.y) > 0.6) Z.push([a, b]); };
      for (const q of R.d) { if (q.z !== 0 || q.art === "kaktus") continue; const cy = q.art === "uhr" ? BODEN - 2.5 : q.y - q.m, l = laenge(q.x - S.x, cy - S.y) || 1, k = (l + 0.6) / l; dazu(S.x + (q.x - S.x) * k, S.y + (cy - S.y) * k); }
      for (const f of R.f) { if (f.art === "boden" || (f.s >= 0 && R.s[f.s].z !== 0)) continue; const steht = R.d.some((q) => q.z === 0 && (q.f === f.nr || (f.art === "schrank" && q.s === f.s))); if (!steht) continue; for (const x of [f.x0 + 0.3, f.x1 - 0.3]) dazu(x, f.y - 0.55); }
      return Z;
    }
    const summe = (n) => n * (n + 1) / 2;
    function wert(S, P, [x, y]) {
      if (P.z() < P.kette) { const T = probe(S, x, y); return { x, y, n: rest(S.raum) - rest(T.raum) + P.z() * P.rausch }; }
      const w = zielt(S, x, y); let n = 0; for (const id of w.direkt) if (S.raum.d[id].zaehlt) n += 1; return { x, y, n: n + (w.kippt >= 0 && w.geht ? 1 : 0) + P.z() * P.rausch };
    }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const H = P.H; if (P.zimmer !== S.nr) { P.zimmer = S.nr; P.ziel = null; P.liste = null; P.warte = P.verzug; P.dann = S.raum.weg && P.z() < P.weg ? S.raum.weg.map(([x, y]) => [S.raum.spiegel ? K.B - x : x, y]) : []; }
      if (P.ziel) {
        // Der Finger fährt hin und lässt los.
        P.los += EIN; const t = weich(P.los / P.zug); H.a = Math.round(lerp(P.ab[0], P.ziel[0], t) * K.FEIN); H.b = Math.round(lerp(P.ab[1], P.ziel[1], t) * K.FEIN); if (P.los >= P.zug + 4) { P.zahl = (P.zahl + 1) % 4; P.ziel = null; P.warte = P.verzug; H.c = P.zahl * 2; } else H.c = P.zahl * 2 + 1; return H;
      }
      H.c = P.zahl * 2; if (S.wechsel || S.pause || S.leer || S.vorrat <= 0 || unruhig(S)) { P.liste = null; return H; } P.warte -= EIN;
      let g = null;
      if (P.dann.length) { if (P.warte > 0) return H; g = P.dann.shift(); } else {
        // Er wägt ab, ein paar Sprünge je Schritt, damit nie ein Bild hängt.
        if (!P.liste) { const Z = ziele(S); P.liste = []; while (Z.length && P.liste.length < P.wahl) P.liste.push(Z.splice(Math.floor(P.z() * Z.length), 1)[0]); P.best = null; }
        for (let i = 0; i < 3 && P.liste.length; i += 1) { const w = wert(S, P, P.liste.pop()); if (!P.best || w.n > P.best.n) P.best = w; }
        if (P.liste.length || P.warte > 0) return H; g = P.best ? [P.best.x, P.best.y] : [1 + 8 * P.z(), 2 + 8 * P.z()]; P.liste = null;
      }
      const f = () => (P.z() + P.z() - 1) * P.fehler * 1.4; P.ab = [H.a / K.FEIN, H.b / K.FEIN]; P.ziel = [clamp(g[0] + f(), 0.2, 9.8), clamp(g[1] + f(), 0.2, 11.8)]; P.los = 0; return H;
    }

    return { K, DT, HZ, GUETE, REIHE, BODEN, THEMEN, KARTEN, SPAET, NEU, clamp, lerp, weich, laenge, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot, bauen, rest, springen, zimmer, spalte, streif, drin, hoehe, winkel, gekippt, spielraum, probe, kopie, zielt, ziele, unruhig, eintreten, summe };
  })();
  // KERN-ENDE

  const host = document.getElementById("lsp-stage");
  if (document.body.dataset.page !== "laserpunkt" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("laserCat");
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
    ? cloudApi.register({ key: "lernapp.laserpunkt", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  // Die Grillen vor dem Fenster
  function kulissenAn() { kulissenAus(); const k = klang()?.kulisse?.("laserpunkt.nacht"); if (k) { k.laut?.(0.5); kulissen = [k]; } }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }


  // ---------------------------------------------------------------------------
  // Malen: Farben, Formen, Dinge. Alles in Einheiten des Zimmers, y nach unten.
  // ---------------------------------------------------------------------------
  const hexe = new Map(); const rgb = (c) => { let v = hexe.get(c); if (!v) { const n = parseInt(c.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; hexe.set(c, v); } return v; };
  const misch = (a, b, t) => { const p = rgb(a), r = rgb(b); return `#${[0, 1, 2].map((i) => Math.round(p[i] + (r[i] - p[i]) * t).toString(16).padStart(2, "0")).join("")}`; };
  const hell = (c, t) => misch(c, "#fff6e6", t), dunkel = (c, t) => misch(c, "#120c26", t), alpha = (c, t) => { const [r, v, b] = rgb(c); return `rgba(${r},${v},${b},${t})`; };
  // Fester Zufall fürs Bild: dieselbe Zahl gibt immer dasselbe
  const streu = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  function rund(q, x, y, w, h, r) { const k = Math.min(r, w / 2, h / 2); q.moveTo(x + k, y); q.arcTo(x + w, y, x + w, y + h, k); q.arcTo(x + w, y + h, x, y + h, k); q.arcTo(x, y + h, x, y, k); q.arcTo(x, y, x + w, y, k); q.closePath(); }
  function kasten(q, x, y, w, h, r, f) { q.beginPath(); rund(q, x, y, w, h, r); q.fillStyle = f; q.fill(); }
  function oval(q, x, y, a, b, f, w = 0) { q.beginPath(); q.ellipse(x, y, Math.max(0.001, a), Math.max(0.001, b), w, 0, TAU); q.fillStyle = f; q.fill(); }
  function strich(q, P, f, b, zu = false) { q.beginPath(); q.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) q.lineTo(P[i], P[i + 1]); if (zu) q.closePath(); q.strokeStyle = f; q.lineWidth = b; q.lineCap = "round"; q.lineJoin = "round"; q.stroke(); }
  function kurve(q, P, f, b) { q.beginPath(); q.moveTo(P[0], P[1]); if (P.length === 6) q.quadraticCurveTo(P[2], P[3], P[4], P[5]); else q.bezierCurveTo(P[2], P[3], P[4], P[5], P[6], P[7]); q.strokeStyle = f; q.lineWidth = b; q.lineCap = "round"; q.stroke(); }
  function vieleck(q, P, f) { q.beginPath(); q.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) q.lineTo(P[i], P[i + 1]); q.closePath(); q.fillStyle = f; q.fill(); }
  const quer = (q, a, b, ...F) => { const v = q.createLinearGradient(a, 0, b, 0); F.forEach(([t, f]) => v.addColorStop(t, f)); return v; };
  const hoch = (q, a, b, ...F) => { const v = q.createLinearGradient(0, a, 0, b); F.forEach(([t, f]) => v.addColorStop(t, f)); return v; };
  const walze = (q, w, f, glanz = 0.42) => quer(q, -w, w, [0, dunkel(f, 0.34)], [0.24, hell(f, glanz)], [0.48, f], [0.84, dunkel(f, 0.36)], [1, dunkel(f, 0.2)]);

  // Gedrehtes (Vasen, Krüge, Flaschen): der Umriss als Paare Höhe, halbe Breite – von unten nach oben.
  function drehPfad(q, P) {
    const n = P.length / 2, Y = (i) => -P[2 * i], X = (i) => P[2 * i + 1]; q.beginPath(); q.moveTo(-X(0), Y(0)); q.lineTo(X(0), Y(0));
    for (let i = 1; i < n - 1; i += 1) q.quadraticCurveTo(X(i), Y(i), i === n - 2 ? X(n - 1) : (X(i) + X(i + 1)) / 2, i === n - 2 ? Y(n - 1) : (Y(i) + Y(i + 1)) / 2);
    q.lineTo(-X(n - 1), Y(n - 1)); for (let i = n - 2; i > 0; i -= 1) q.quadraticCurveTo(-X(i), Y(i), i === 1 ? -X(0) : -(X(i) + X(i - 1)) / 2, i === 1 ? Y(0) : (Y(i) + Y(i - 1)) / 2);
    q.closePath();
  }
  function gedreht(q, P, f, { glanz = 0.42, muster = null, rand = null, schein = 0.5 } = {}) {
    let w = 0; for (let i = 1; i < P.length; i += 2) w = Math.max(w, P[i]); const h = P[P.length - 2];
    drehPfad(q, P); q.fillStyle = walze(q, w, f, glanz); q.fill();
    if (muster) { q.save(); drehPfad(q, P); q.clip(); muster(q, w, h); q.fillStyle = quer(q, -w, w, [0, "rgba(18,12,38,.34)"], [0.3, "rgba(18,12,38,0)"], [0.62, "rgba(18,12,38,.06)"], [1, "rgba(18,12,38,.44)"]); q.fillRect(-w, -h, 2 * w, h); q.restore(); }
    if (schein) { q.save(); drehPfad(q, P); q.clip(); oval(q, -w * 0.46, -h * 0.56, w * 0.1, h * 0.2, `rgba(255,255,255,${schein})`, 0.08); q.restore(); }
    if (rand) { oval(q, 0, -h, P[P.length - 1], 0.035, rand); oval(q, 0, -h + 0.006, P[P.length - 1] * 0.8, 0.02, "rgba(20,12,30,.75)"); }
  }
  const ranke = (f, y = 0.4, b = 0.03) => (q, w) => { for (let i = -3; i <= 3; i += 1) { const x = i * w * 0.36; kurve(q, [x - w * 0.18, -y + 0.05, x, -y - 0.12, x + w * 0.18, -y + 0.05], f, b); oval(q, x, -y - 0.01, 0.042, 0.042, f); oval(q, x + w * 0.18, -y + 0.12, 0.028, 0.05, f, 0.6); } };
  const band = (f, ...L) => (q, w) => { for (const [y, h] of L) { q.fillStyle = f; q.fillRect(-w, -y - h, 2 * w, h); } };
  const beide = (...F) => (q, w, h) => F.forEach((f) => f(q, w, h));
  const henkel = (q, x, y, r, f, b = 0.07) => { q.beginPath(); q.ellipse(x, y, r * 0.8, r, 0, 0, TAU); q.strokeStyle = dunkel(f, 0.15); q.lineWidth = b; q.stroke(); q.beginPath(); q.ellipse(x - 0.012, y - 0.012, r * 0.8, r, 0, 2.6, 4.9); q.strokeStyle = hell(f, 0.4); q.lineWidth = b * 0.35; q.stroke(); };
  const blatt = (q, x, y, w, l, b, f) => { q.save(); q.translate(x, y); q.rotate(w); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(b, -l * 0.5, 0, -l); q.quadraticCurveTo(-b, -l * 0.5, 0, 0); q.fillStyle = f; q.fill(); strich(q, [0, 0, 0, -l * 0.85], hell(f, 0.25), 0.012); q.restore(); };

  // Jedes Ding: [Material, Farben, malen(q, farbe)]. Null ist die Mitte des Bodens.
  const WEISS = "#ece7df", BLAU = "#2f5fa8", MESSING = "#c9983f", TON = "#b9643c";
  const DINGE = {
    bauchig: ["porzellan", ["#ece7df", "#e4ecf0"], (q, f) => gedreht(q, [0, 0.2, 0.06, 0.22, 0.22, 0.42, 0.52, 0.47, 0.8, 0.18, 0.95, 0.13, 1.08, 0.2], f, { muster: beide(ranke(BLAU, 0.44), band(BLAU, [0.1, 0.03], [0.84, 0.03], [1.02, 0.03])), rand: f })],
    schlank: ["porzellan", ["#7fb3a4", "#d98a5a", "#c96f7a", "#8f7fc0"], (q, f) => { kurve(q, [0.02, -0.9, 0.06, -1.15, 0.16, -1.32], "#4f7a4a", 0.03); for (let i = 0; i < 5; i += 1) oval(q, 0.17 + Math.cos(i * 1.257) * 0.07, -1.34 + Math.sin(i * 1.257) * 0.07, 0.055, 0.045, "#f4dfd0", i * 1.257); oval(q, 0.17, -1.34, 0.035, 0.035, "#d9a13c"); gedreht(q, [0, 0.17, 0.05, 0.16, 0.3, 0.28, 0.6, 0.24, 0.8, 0.08, 0.96, 0.13], f, { rand: hell(f, 0.3), muster: band(dunkel(f, 0.25), [0.2, 0.02], [0.25, 0.02]) }); }],
    amphore: ["ton", ["#b9643c", "#a8573a", "#c47a48"], (q, f) => { henkel(q, -0.26, -0.78, 0.17, f); henkel(q, 0.26, -0.78, 0.17, f); gedreht(q, [0, 0.15, 0.04, 0.13, 0.2, 0.3, 0.55, 0.42, 0.76, 0.2, 0.92, 0.13, 1.04, 0.2], f, { schein: 0.18, muster: (c, w) => { band("#3a2430", [0.3, 0.05], [0.6, 0.04])(c, w); for (let i = -4; i < 5; i += 1) strich(c, [i * 0.12, -0.38, i * 0.12 + 0.06, -0.56, i * 0.12 + 0.12, -0.38], "#3a2430", 0.022); }, rand: f }); }],
    pflanze: ["ton", ["#4f8a55", "#6c9a4a", "#3f7a68"], (q, f) => { for (let i = 0; i < 9; i += 1) { const w = (i - 4) * 0.3; blatt(q, (i - 4) * 0.03, -0.46, w, 0.78 - Math.abs(i - 4) * 0.05, 0.12, i % 2 ? f : dunkel(f, 0.22)); } gedreht(q, [0, 0.2, 0.05, 0.2, 0.3, 0.27, 0.42, 0.29], TON, { schein: 0.15 }); kasten(q, -0.32, -0.5, 0.64, 0.12, 0.03, walze(q, 0.32, TON)); }],
    leuchter: ["blech", ["#c9983f", "#b9bcc8"], (q, f) => { gedreht(q, [0, 0.27, 0.05, 0.27, 0.1, 0.06, 0.3, 0.05, 0.36, 0.1, 0.44, 0.05, 0.58, 0.06, 0.64, 0.17], f, { glanz: 0.6 }); kasten(q, -0.06, -1.06, 0.12, 0.44, 0.02, walze(q, 0.06, "#eadfc6")); strich(q, [0, -1.06, 0.01, -1.13], "#2a2030", 0.02); oval(q, -0.045, -0.92, 0.025, 0.08, "#f6efdd"); }],
    uhr: ["holz", ["#7a4a2c", "#5f3626"], (q, f) => { q.beginPath(); q.moveTo(-0.42, 0); q.lineTo(-0.42, -0.14); q.lineTo(-0.34, -0.18); q.lineTo(-0.34, -0.6); q.quadraticCurveTo(-0.3, -0.98, 0, -1); q.quadraticCurveTo(0.3, -0.98, 0.34, -0.6); q.lineTo(0.34, -0.18); q.lineTo(0.42, -0.14); q.lineTo(0.42, 0); q.closePath(); q.fillStyle = walze(q, 0.42, f, 0.25); q.fill(); oval(q, 0, -0.6, 0.25, 0.25, MESSING); oval(q, 0, -0.6, 0.215, 0.215, "#f2ead6"); for (let i = 0; i < 12; i += 1) { const w = i * TAU / 12; strich(q, [Math.cos(w) * 0.17, -0.6 + Math.sin(w) * 0.17, Math.cos(w) * 0.19, -0.6 + Math.sin(w) * 0.19], "#3a2a2a", 0.016); } strich(q, [0, -0.6, 0.05, -0.74], "#2a1c22", 0.026); strich(q, [0, -0.6, 0.12, -0.55], "#2a1c22", 0.02); kasten(q, -0.1, -0.28, 0.2, 0.1, 0.02, MESSING); }],
    rahmen: ["holz", ["#a9793e", "#6d5a7a", "#4f6f6a"], (q, f) => { q.save(); q.transform(1, 0, -0.06, 1, 0, 0); kasten(q, -0.37, -0.96, 0.74, 0.96, 0.03, hoch(q, -0.96, 0, [0, hell(f, 0.35)], [1, dunkel(f, 0.25)])); kasten(q, -0.28, -0.87, 0.56, 0.78, 0.01, "#e8dcc4"); q.fillStyle = hoch(q, -0.8, -0.16, [0, "#8fb0c4"], [0.55, "#d9c9a4"], [0.56, "#6f8a5a"], [1, "#4f6a48"]); q.fillRect(-0.22, -0.81, 0.44, 0.66); oval(q, -0.02, -0.5, 0.075, 0.085, "#e3b898"); vieleck(q, [-0.16, -0.15, -0.1, -0.4, 0.06, -0.4, 0.12, -0.15], "#7a3c46"); oval(q, -0.02, -0.56, 0.085, 0.05, "#4a3028"); vieleck(q, [-0.28, -0.87, 0.1, -0.87, -0.28, -0.35], "rgba(255,255,255,.2)"); q.restore(); }],
    teller: ["porzellan", ["#ece7df", "#dfe9ea", "#f0dcc8"], (q, f) => { strich(q, [-0.22, -0.02, -0.14, -0.2], "#4a3328", 0.06); strich(q, [0.22, -0.02, 0.14, -0.2], "#4a3328", 0.06); oval(q, 0.015, -0.53, 0.46, 0.47, dunkel(f, 0.4)); oval(q, 0, -0.54, 0.45, 0.46, quer(q, -0.45, 0.45, [0, hell(f, 0.5)], [0.6, f], [1, dunkel(f, 0.28)])); q.beginPath(); q.ellipse(0, -0.54, 0.38, 0.39, 0, 0, TAU); q.strokeStyle = "#b0474a"; q.lineWidth = 0.035; q.stroke(); oval(q, 0, -0.54, 0.27, 0.28, dunkel(f, 0.1)); oval(q, 0.01, -0.53, 0.255, 0.265, hell(f, 0.3)); for (let i = 0; i < 6; i += 1) blatt(q, 0, -0.54, i * 1.047, 0.17, 0.07, i % 2 ? "#b0474a" : BLAU); oval(q, -0.25, -0.76, 0.05, 0.11, "rgba(255,255,255,.65)", 0.8); }],
    krug: ["ton", ["#5f7fa0", "#a8886a", "#8a5a5a"], (q, f) => { henkel(q, 0.34, -0.52, 0.22, f, 0.08); gedreht(q, [0, 0.27, 0.05, 0.28, 0.3, 0.38, 0.62, 0.26, 0.78, 0.22, 0.92, 0.27], f, { muster: beide(band(WEISS, [0.32, 0.18]), (c) => { for (let i = -3; i < 4; i += 1) oval(c, i * 0.13, -0.41, 0.04, 0.055, BLAU); }), rand: hell(f, 0.3), schein: 0.35 }); vieleck(q, [-0.26, -0.92, -0.37, -0.95, -0.24, -0.78], hell(f, 0.2)); }],
    tassen: ["porzellan", ["#ece7df", "#a8cfc8", "#e8b9a0"], (q, f) => { const F = [f, WEISS, misch(f, "#d8707a", 0.5)]; for (let i = 0; i < 3; i += 1) { const y = -i * 0.32, x = [0, 0.05, -0.03][i]; q.save(); q.translate(x, y); q.rotate([0, 0.05, -0.07][i]); henkel(q, 0.3, -0.2, 0.1, F[i], 0.045); gedreht(q, [0, 0.14, 0.03, 0.15, 0.12, 0.26, 0.34, 0.29], F[i], { muster: band(MESSING, [0.28, 0.025]) }); oval(q, 0, -0.34, 0.29, 0.03, hell(F[i], 0.4)); q.restore(); } }],
    teekanne: ["porzellan", ["#ece7df", "#8fb5b0", "#d9a0a0"], (q, f) => { henkel(q, 0.36, -0.44, 0.2, f, 0.07); q.beginPath(); q.moveTo(-0.25, -0.28); q.quadraticCurveTo(-0.42, -0.34, -0.48, -0.66); q.lineTo(-0.37, -0.68); q.quadraticCurveTo(-0.34, -0.5, -0.22, -0.48); q.closePath(); q.fillStyle = hell(f, 0.2); q.fill(); gedreht(q, [0, 0.2, 0.05, 0.22, 0.26, 0.4, 0.58, 0.32, 0.7, 0.2], f, { muster: ranke("#a8485a", 0.34) }); gedreht(q, [0.68, 0.21, 0.72, 0.21, 0.8, 0.1, 0.82, 0.05], f, { schein: 0 }); oval(q, 0, -0.87, 0.06, 0.06, MESSING); }],
    glas: ["glas", ["#a83240", "#c9862a", "#5a8a3a", "#6a3a78"], (q, f) => { gedreht(q, [0, 0.3, 0.04, 0.33, 0.66, 0.33, 0.78, 0.25, 0.82, 0.25], "#a9c6cc", { glanz: 0.7 }); kasten(q, -0.29, -0.62, 0.58, 0.58, 0.05, quer(q, -0.29, 0.29, [0, dunkel(f, 0.3)], [0.3, hell(f, 0.3)], [1, dunkel(f, 0.45)])); for (let i = 0; i < 7; i += 1) oval(q, -0.2 + (i % 4) * 0.13, -0.16 - Math.floor(i / 2) * 0.13, 0.055, 0.055, hell(f, 0.18)); kasten(q, -0.2, -0.45, 0.4, 0.22, 0.02, "#eee3c8"); strich(q, [-0.12, -0.37, 0.1, -0.37], "#6a5548", 0.02); strich(q, [-0.12, -0.3, 0.04, -0.3], "#6a5548", 0.02); q.beginPath(); q.moveTo(-0.33, -0.78); q.quadraticCurveTo(0, -0.98, 0.33, -0.78); q.lineTo(0.36, -0.72); q.quadraticCurveTo(0, -0.84, -0.36, -0.72); q.fillStyle = "#c05a5a"; q.fill(); for (let i = -2; i < 3; i += 1) oval(q, i * 0.11, -0.84, 0.022, 0.022, WEISS); oval(q, -0.24, -0.45, 0.025, 0.2, "rgba(255,255,255,.55)"); }],
    topf: ["blech", ["#b9683a", "#a8aeb8"], (q, f) => { strich(q, [0.32, -0.44, 0.62, -0.5], "#2e2430", 0.08); kasten(q, -0.4, -0.52, 0.8, 0.52, 0.09, walze(q, 0.4, f, 0.65)); kasten(q, -0.43, -0.58, 0.86, 0.09, 0.03, hell(f, 0.25)); q.beginPath(); q.ellipse(0, -0.58, 0.38, 0.15, 0, Math.PI, TAU); q.fillStyle = walze(q, 0.38, f, 0.55); q.fill(); oval(q, 0, -0.76, 0.07, 0.05, "#2e2430"); oval(q, -0.22, -0.28, 0.035, 0.16, "rgba(255,255,255,.5)"); }],
    flasche: ["glas", ["#3f6a4a", "#5a4a30", "#3a5a78"], (q, f) => { gedreht(q, [0, 0.21, 0.04, 0.23, 0.66, 0.23, 0.8, 0.2, 0.86, 0.075, 1.14, 0.07], f, { glanz: 0.55, schein: 0.6 }); kasten(q, -0.21, -0.56, 0.42, 0.3, 0.01, quer(q, -0.21, 0.21, [0, "#d9cba8"], [0.4, "#f2e8cf"], [1, "#a89878"])); strich(q, [-0.1, -0.46, 0.1, -0.46], "#8a2f3a", 0.035); strich(q, [-0.08, -0.37, 0.08, -0.37], "#6a5548", 0.02); kasten(q, -0.08, -1.2, 0.16, 0.2, 0.02, walze(q, 0.08, "#8a2f3a")); }],
    bueste: ["gips", ["#ddd8cf", "#cfd3d8"], (q, f) => { kasten(q, -0.2, -0.2, 0.4, 0.2, 0.02, walze(q, 0.2, "#4a3a3a", 0.2)); q.beginPath(); q.moveTo(-0.4, -0.2); q.quadraticCurveTo(-0.42, -0.46, -0.13, -0.52); q.lineTo(-0.12, -0.62); q.lineTo(0.14, -0.62); q.lineTo(0.14, -0.52); q.quadraticCurveTo(0.42, -0.46, 0.4, -0.2); q.quadraticCurveTo(0, -0.1, -0.4, -0.2); q.fillStyle = quer(q, -0.4, 0.4, [0, hell(f, 0.5)], [0.5, f], [1, dunkel(f, 0.45)]); q.fill(); q.beginPath(); q.moveTo(-0.14, -0.58); q.quadraticCurveTo(-0.22, -0.72, -0.2, -0.82); q.lineTo(-0.27, -0.8); q.lineTo(-0.2, -0.92); q.quadraticCurveTo(-0.17, -1.16, 0.06, -1.16); q.quadraticCurveTo(0.26, -1.12, 0.23, -0.86); q.quadraticCurveTo(0.2, -0.66, 0.13, -0.58); q.fillStyle = quer(q, -0.27, 0.26, [0, hell(f, 0.6)], [0.45, f], [1, dunkel(f, 0.5)]); q.fill(); for (let i = 0; i < 9; i += 1) { const w = -2.5 + i * 0.36; oval(q, 0.03 + Math.cos(w) * 0.2, -0.95 + Math.sin(w) * 0.19, 0.065, 0.06, i % 2 ? hell(f, 0.2) : dunkel(f, 0.14)); } strich(q, [-0.19, -0.9, -0.1, -0.91], dunkel(f, 0.45), 0.025); strich(q, [-0.18, -0.71, -0.1, -0.7], dunkel(f, 0.45), 0.02); }],
    tinte: ["glas", ["#2c3f78", "#23232e"], (q, f) => { q.save(); q.translate(0.04, -0.4); q.rotate(0.42); q.beginPath(); q.moveTo(0, 0.1); q.quadraticCurveTo(0.16, -0.4, 0, -0.9); q.quadraticCurveTo(-0.16, -0.42, 0, 0.1); q.fillStyle = quer(q, -0.1, 0.1, [0, "#f2ece0"], [0.5, "#dcd3c4"], [1, "#a89fa0"]); q.fill(); strich(q, [0, 0.1, 0, -0.84], "#8a7a70", 0.018); q.restore(); gedreht(q, [0, 0.33, 0.06, 0.35, 0.28, 0.3, 0.36, 0.14, 0.46, 0.14], f, { glanz: 0.6, schein: 0.7 }); kasten(q, -0.16, -0.5, 0.32, 0.07, 0.02, MESSING); }],
    schaedel: ["gips", ["#ded3bb"], (q, f) => { kasten(q, -0.24, -0.26, 0.42, 0.22, 0.08, dunkel(f, 0.15)); q.beginPath(); q.moveTo(-0.28, -0.3); q.quadraticCurveTo(-0.44, -0.86, 0.02, -0.9); q.quadraticCurveTo(0.46, -0.86, 0.38, -0.42); q.quadraticCurveTo(0.34, -0.26, 0.16, -0.28); q.closePath(); q.fillStyle = quer(q, -0.4, 0.42, [0, hell(f, 0.5)], [0.5, f], [1, dunkel(f, 0.45)]); q.fill(); oval(q, -0.2, -0.47, 0.1, 0.11, "#2a1c22"); oval(q, 0.07, -0.47, 0.11, 0.115, "#2a1c22"); vieleck(q, [-0.08, -0.38, -0.13, -0.28, -0.02, -0.28], "#2a1c22"); for (let i = 0; i < 5; i += 1) strich(q, [-0.18 + i * 0.075, -0.24, -0.18 + i * 0.075, -0.13], "#5a4838", 0.018); oval(q, -0.14, -0.73, 0.1, 0.05, "rgba(255,255,255,.45)", -0.4); }],
    buecher: ["papier", ["#8a3a3a", "#3a5a6a", "#6a6a3a"], (q, f) => { const F = [f, misch(f, "#c9a04a", 0.6), misch(f, "#3a3a70", 0.6), dunkel(f, 0.25)]; let y = 0; for (let i = 0; i < 4; i += 1) { const h = [0.2, 0.16, 0.22, 0.14][i], w = [0.84, 0.74, 0.78, 0.6][i], x = [-0.42, -0.34, -0.42, -0.26][i]; kasten(q, x, y - h, w, h, 0.03, hoch(q, y - h, y, [0, hell(F[i], 0.25)], [1, dunkel(F[i], 0.3)])); kasten(q, x + w - 0.1, y - h + 0.03, 0.11, h - 0.06, 0.005, "#e2d6ba"); strich(q, [x + 0.12, y - h + 0.02, x + 0.12, y - 0.02], MESSING, 0.03); strich(q, [x + 0.22, y - h + 0.02, x + 0.22, y - 0.02], MESSING, 0.015); y -= h; } }],
    taenzerin: ["porzellan", ["#e8a0a8", "#a0b8e0", "#e8cf90"], (q, f) => { oval(q, 0, -0.03, 0.3, 0.05, MESSING); strich(q, [0.02, -0.06, 0.02, -0.46], "#f0dccf", 0.05); kurve(q, [0.02, -0.46, 0.24, -0.34, 0.08, -0.24], "#f0dccf", 0.045); for (let i = 0; i < 9; i += 1) blatt(q, 0, -0.66, 1.4 + i * 0.43, 0.42, 0.14, i % 2 ? hell(f, 0.45) : hell(f, 0.15)); q.beginPath(); q.moveTo(-0.08, -0.6); q.lineTo(-0.1, -0.84); q.lineTo(0.1, -0.84); q.lineTo(0.08, -0.6); q.fillStyle = f; q.fill(); kurve(q, [-0.08, -0.82, -0.36, -0.98, -0.1, -1.22], "#f0dccf", 0.045); kurve(q, [0.08, -0.82, 0.36, -0.96, 0.12, -1.22], "#f0dccf", 0.045); oval(q, 0, -0.97, 0.085, 0.1, "#f0dccf"); oval(q, 0.015, -1.03, 0.095, 0.065, "#4a2f2a"); oval(q, 0.05, -1.1, 0.05, 0.045, "#4a2f2a"); }],
    schwan: ["porzellan", ["#f2eee8", "#e8eef4"], (q, f) => { q.beginPath(); q.moveTo(-0.3, -0.06); q.quadraticCurveTo(-0.48, -0.3, -0.26, -0.44); q.quadraticCurveTo(0.1, -0.44, 0.46, -0.62); q.quadraticCurveTo(0.46, -0.1, 0.16, -0.04); q.closePath(); q.fillStyle = hoch(q, -0.6, 0, [0, hell(f, 0.6)], [1, dunkel(f, 0.35)]); q.fill(); kurve(q, [-0.28, -0.34, -0.5, -0.66, -0.06, -0.74, -0.26, -0.96], dunkel(f, 0.12), 0.13); kurve(q, [-0.3, -0.34, -0.51, -0.66, -0.08, -0.74, -0.27, -0.96], hell(f, 0.4), 0.08); oval(q, -0.28, -0.96, 0.1, 0.08, f, -0.3); vieleck(q, [-0.35, -0.99, -0.52, -0.91, -0.34, -0.91], "#d98a3a"); oval(q, -0.3, -0.98, 0.016, 0.016, "#1a1420"); for (let i = 0; i < 3; i += 1) kurve(q, [-0.1 + i * 0.05, -0.36 + i * 0.09, 0.16, -0.38 + i * 0.09, 0.4, -0.5 + i * 0.12], dunkel(f, 0.28), 0.02); }],
    deckelvase: ["porzellan", ["#a8323c", "#2f6a6a", "#c9a24a"], (q, f) => { gedreht(q, [0, 0.19, 0.05, 0.21, 0.4, 0.43, 0.7, 0.4, 0.82, 0.17], f, { muster: (c, w) => { band(MESSING, [0.12, 0.03], [0.74, 0.03])(c, w); for (let i = -1; i < 2; i += 1) { oval(c, i * 0.3, -0.46, 0.13, 0.15, "#f2e6d0"); for (let k = 0; k < 5; k += 1) oval(c, i * 0.3 + Math.cos(k * 1.257) * 0.05, -0.46 + Math.sin(k * 1.257) * 0.055, 0.04, 0.04, "#c0505a"); oval(c, i * 0.3, -0.46, 0.025, 0.025, MESSING); } } }); gedreht(q, [0.82, 0.2, 0.86, 0.21, 0.98, 0.14, 1.03, 0.03], f, { schein: 0.3 }); oval(q, 0, -1.07, 0.055, 0.06, MESSING); }],
    flakon: ["glas", ["#d98aa0", "#8ab0d9", "#b9a04a", "#8fc0a0"], (q, f) => { q.globalAlpha = 0.92; q.beginPath(); q.moveTo(-0.16, 0); q.lineTo(-0.36, -0.22); q.lineTo(-0.3, -0.58); q.lineTo(-0.1, -0.7); q.lineTo(0.1, -0.7); q.lineTo(0.3, -0.58); q.lineTo(0.36, -0.22); q.lineTo(0.16, 0); q.closePath(); q.fillStyle = quer(q, -0.36, 0.36, [0, hell(f, 0.6)], [0.4, f], [1, dunkel(f, 0.4)]); q.fill(); vieleck(q, [-0.36, -0.22, 0, -0.3, 0.36, -0.22, 0.16, 0, -0.16, 0], dunkel(f, 0.18)); vieleck(q, [-0.3, -0.58, -0.1, -0.52, 0, -0.3, -0.36, -0.22], "rgba(255,255,255,.34)"); q.globalAlpha = 1; kasten(q, -0.09, -0.8, 0.18, 0.11, 0.01, MESSING); vieleck(q, [0, -1.08, 0.13, -0.93, 0, -0.79, -0.13, -0.93], hell(f, 0.5)); vieleck(q, [0, -1.08, 0, -0.79, -0.13, -0.93], "rgba(255,255,255,.55)"); }],
    zahnglas: ["glas", ["#7ab0b8", "#d8b08a"], (q, f) => { for (const [x, w, c] of [[-0.06, -0.24, "#d85a5a"], [0.08, 0.3, "#4a90b8"]]) { q.save(); q.translate(x, -0.3); q.rotate(w); kasten(q, -0.03, -0.78, 0.06, 0.8, 0.03, c); kasten(q, -0.03, -0.84, 0.12, 0.2, 0.02, "#f4f0ea"); q.restore(); } q.globalAlpha = 0.86; gedreht(q, [0, 0.24, 0.04, 0.26, 0.3, 0.28, 0.58, 0.3], f, { glanz: 0.75, muster: band("#ffffff", [0.36, 0.04]), rand: "#e8f4f4" }); q.globalAlpha = 1; }],
    ente: ["gummi", ["#e8b93a"], (q, f) => { q.beginPath(); q.moveTo(-0.3, -0.05); q.quadraticCurveTo(-0.46, -0.34, -0.12, -0.42); q.quadraticCurveTo(0.14, -0.3, 0.46, -0.52); q.quadraticCurveTo(0.44, -0.06, 0.16, -0.02); q.closePath(); q.fillStyle = hoch(q, -0.5, 0, [0, hell(f, 0.35)], [1, dunkel(f, 0.35)]); q.fill(); oval(q, -0.16, -0.58, 0.23, 0.22, quer(q, -0.4, 0.1, [0, hell(f, 0.4)], [1, dunkel(f, 0.12)])); vieleck(q, [-0.34, -0.62, -0.55, -0.54, -0.34, -0.48], "#d8602f"); oval(q, -0.24, -0.63, 0.032, 0.042, "#241a22"); oval(q, -0.25, -0.645, 0.012, 0.012, "#ffffff"); kurve(q, [0, -0.24, 0.14, -0.1, 0.32, -0.3], dunkel(f, 0.25), 0.03); }],
    geige: ["holz", ["#a3532a", "#8a3f24"], (q, f) => { q.save(); q.rotate(-0.1); strich(q, [0, -0.7, 0, -1.28], "#2a1a1c", 0.07); oval(q, 0.02, -1.3, 0.06, 0.05, "#3a2420"); q.beginPath(); q.moveTo(0, -0.02); q.bezierCurveTo(-0.42, -0.02, -0.36, -0.34, -0.19, -0.38); q.bezierCurveTo(-0.34, -0.48, -0.3, -0.76, 0, -0.76); q.bezierCurveTo(0.3, -0.76, 0.34, -0.48, 0.19, -0.38); q.bezierCurveTo(0.36, -0.34, 0.42, -0.02, 0, -0.02); q.fillStyle = quer(q, -0.36, 0.36, [0, hell(f, 0.45)], [0.4, f], [1, dunkel(f, 0.45)]); q.fill(); strich(q, [0, -0.14, 0, -0.6], "#2a1a1c", 0.06); strich(q, [-0.08, -0.33, 0.08, -0.33], "#e6cfa0", 0.03); for (const s of [-1, 1]) kurve(q, [s * 0.14, -0.28, s * 0.09, -0.36, s * 0.15, -0.44], "#2a1a1c", 0.018); for (const x of [-0.02, 0, 0.02]) strich(q, [x, -0.16, x, -1.2], "rgba(240,230,210,.7)", 0.006); q.restore(); }],
    metronom: ["holz", ["#7a4428", "#55303a"], (q, f) => { q.beginPath(); q.moveTo(-0.34, 0); q.lineTo(-0.15, -1.06); q.lineTo(0.15, -1.06); q.lineTo(0.34, 0); q.closePath(); q.fillStyle = quer(q, -0.34, 0.34, [0, hell(f, 0.35)], [0.35, f], [1, dunkel(f, 0.45)]); q.fill(); vieleck(q, [-0.17, -0.22, -0.08, -0.94, 0.08, -0.94, 0.17, -0.22], "#e6d8b4"); for (let i = 0; i < 6; i += 1) strich(q, [-0.05, -0.34 - i * 0.1, 0.05, -0.34 - i * 0.1], "#8a7458", 0.012); strich(q, [0, -0.2, 0.13, -1], "#b9bcc8", 0.022); kasten(q, 0.035, -0.74, 0.11, 0.09, 0.01, MESSING); kasten(q, -0.38, -0.08, 0.76, 0.08, 0.02, dunkel(f, 0.3)); }],
    grammophon: ["blech", ["#c9983f", "#a8505a"], (q, f) => { kasten(q, -0.36, -0.26, 0.72, 0.26, 0.03, walze(q, 0.36, "#6a3c28", 0.25)); oval(q, 0, -0.28, 0.33, 0.045, "#1e1822"); oval(q, 0, -0.285, 0.08, 0.015, "#b0474a"); kurve(q, [0.24, -0.28, 0.36, -0.52, 0.06, -0.62], dunkel(f, 0.1), 0.07); q.save(); q.translate(-0.08, -0.82); q.rotate(-0.35); oval(q, 0, 0, 0.42, 0.34, quer(q, -0.42, 0.42, [0, hell(f, 0.55)], [0.5, f], [1, dunkel(f, 0.35)])); oval(q, 0.03, 0.02, 0.3, 0.23, dunkel(f, 0.35)); oval(q, 0.07, 0.05, 0.13, 0.1, "#241822"); for (let i = 0; i < 8; i += 1) { const w = i * TAU / 8; strich(q, [0.06 + Math.cos(w) * 0.12, 0.05 + Math.sin(w) * 0.1, Math.cos(w) * 0.41, Math.sin(w) * 0.33], dunkel(f, 0.25), 0.014); } q.restore(); }],
    farbtopf: ["farbe", ["#d8433a", "#2f7fc0", "#e8b030", "#3f9a60", "#c04f9a"], (q, f) => { kasten(q, -0.34, -0.62, 0.68, 0.62, 0.05, walze(q, 0.34, "#a8aeb8", 0.6)); kasten(q, -0.34, -0.44, 0.68, 0.28, 0.01, quer(q, -0.34, 0.34, [0, hell(f, 0.2)], [1, dunkel(f, 0.35)])); oval(q, 0, -0.62, 0.34, 0.07, "#8a909a"); oval(q, 0, -0.62, 0.29, 0.05, f); for (const [x, l] of [[-0.22, 0.24], [-0.08, 0.38], [0.16, 0.2]]) { strich(q, [x, -0.6, x, -0.6 + l], f, 0.08); } q.beginPath(); q.ellipse(0, -0.62, 0.35, 0.34, 0, Math.PI * 1.05, TAU * 0.975); q.strokeStyle = "#70767f"; q.lineWidth = 0.025; q.stroke(); }],
    pinsel: ["ton", ["#8fa8a0", "#c0a078"], (q, f) => { [[-0.14, -0.3, "#d8433a"], [0.02, -0.06, "#2f7fc0"], [0.14, 0.24, "#e8b030"], [-0.04, 0.14, "#3f9a60"]].forEach(([x, w, c]) => { q.save(); q.translate(x, -0.4); q.rotate(w); kasten(q, -0.022, -0.6, 0.044, 0.6, 0.01, "#a87848"); kasten(q, -0.04, -0.66, 0.08, 0.09, 0.01, "#b9bcc8"); blatt(q, 0, -0.64, 0, 0.22, 0.1, c); q.restore(); }); gedreht(q, [0, 0.24, 0.05, 0.26, 0.3, 0.28, 0.52, 0.27], f, { rand: hell(f, 0.3), schein: 0.3, muster: (c) => { for (let i = 0; i < 6; i += 1) oval(c, -0.2 + i * 0.09, -0.2 - (i % 3) * 0.08, 0.04, 0.05, ["#d8433a", "#2f7fc0", "#e8b030"][i % 3]); } }); }],
    puppe: ["holz", ["#d0a468", "#b98450"], (q, f) => { oval(q, 0, -0.03, 0.26, 0.05, dunkel(f, 0.4)); strich(q, [0.1, -0.04, 0.1, -0.5], "#70767f", 0.025); const g1 = (P, b) => { strich(q, P, dunkel(f, 0.25), b); strich(q, P.map((x, i) => x - (i % 2 ? 0.012 : 0.016)), hell(f, 0.2), b * 0.6); }; g1([-0.04, -0.5, -0.16, -0.28, -0.1, -0.05], 0.08); g1([0.04, -0.5, 0.08, -0.28, 0.02, -0.05], 0.08); g1([-0.12, -0.84, -0.32, -0.72, -0.3, -1.0], 0.065); g1([0.12, -0.84, 0.28, -0.66, 0.38, -0.84], 0.065); oval(q, 0, -0.55, 0.11, 0.08, dunkel(f, 0.1)); oval(q, 0, -0.76, 0.15, 0.17, quer(q, -0.15, 0.15, [0, hell(f, 0.3)], [1, dunkel(f, 0.35)])); oval(q, 0, -1.06, 0.1, 0.13, quer(q, -0.1, 0.1, [0, hell(f, 0.35)], [1, dunkel(f, 0.3)])); }],
    lampe: ["glas", ["#3f6a5a", "#8a3a3a", "#c9983f"], (q, f) => { gedreht(q, [0, 0.27, 0.05, 0.28, 0.1, 0.12, 0.2, 0.28, 0.38, 0.26, 0.44, 0.12, 0.5, 0.14], f, { glanz: 0.5 }); q.globalAlpha = 0.8; gedreht(q, [0.5, 0.11, 0.6, 0.2, 0.74, 0.19, 0.9, 0.09, 1.14, 0.08], "#c6d6d6", { glanz: 0.8, schein: 0.8 }); q.globalAlpha = 1; strich(q, [0, -0.5, 0, -0.62], "#f2e6d0", 0.05); henkel(q, 0.25, -0.16, 0.08, f, 0.03); }],
    kugel: ["glas", ["#a8c8e8", "#c8a8e0"], (q, f) => { gedreht(q, [0, 0.3, 0.05, 0.29, 0.14, 0.14, 0.22, 0.24], MESSING, { glanz: 0.6 }); const v = q.createRadialGradient(-0.13, -0.68, 0.03, 0, -0.56, 0.38); v.addColorStop(0, "#ffffff"); v.addColorStop(0.3, f); v.addColorStop(0.8, dunkel(f, 0.45)); v.addColorStop(1, hell(f, 0.2)); oval(q, 0, -0.56, 0.37, 0.37, v); kurve(q, [-0.2, -0.45, 0, -0.66, 0.06, -0.4, 0.22, -0.6], "rgba(255,255,255,.4)", 0.03); }],
    radio: ["holz", ["#8a5230", "#5f6a4a"], (q, f) => { strich(q, [0.3, -0.6, 0.42, -1.2], "#b9bcc8", 0.02); kasten(q, -0.43, -0.66, 0.86, 0.66, 0.13, hoch(q, -0.66, 0, [0, hell(f, 0.3)], [1, dunkel(f, 0.35)])); kasten(q, -0.36, -0.56, 0.44, 0.44, 0.04, "#d8c090"); for (let i = 0; i < 6; i += 1) strich(q, [-0.33, -0.5 + i * 0.065, 0.05, -0.5 + i * 0.065], "#8a6a48", 0.018); kasten(q, 0.14, -0.55, 0.22, 0.14, 0.02, "#f2dca0"); strich(q, [0.24, -0.54, 0.24, -0.43], "#c0403a", 0.012); oval(q, 0.18, -0.24, 0.055, 0.055, MESSING); oval(q, 0.32, -0.24, 0.055, 0.055, MESSING); }],
  };
  // Was in welchem Zimmer steht
  const INVENTAR = {
    stube: ["bauchig", "uhr", "leuchter", "pflanze", "amphore", "schlank", "rahmen"], kueche: ["teller", "krug", "tassen", "teekanne", "glas", "topf", "flasche"],
    studier: ["bueste", "tinte", "schaedel", "buecher", "flasche", "leuchter", "uhr"], porzellan: ["bauchig", "deckelvase", "taenzerin", "schwan", "teekanne", "teller", "tassen"],
    bad: ["flakon", "zahnglas", "ente", "schlank", "glas", "pflanze", "flakon"], musik: ["geige", "metronom", "grammophon", "bueste", "leuchter", "deckelvase"],
    atelier: ["farbtopf", "pinsel", "puppe", "bueste", "farbtopf", "amphore", "krug"], dach: ["lampe", "radio", "kugel", "buecher", "grammophon", "rahmen", "schaedel"],
  };
  const sorteVon = (R, q) => { const L = INVENTAR[R.thema], n = L[q.sorte % L.length], F = DINGE[n][1]; return [n, Math.floor(q.sorte / 7) % F.length]; };
  // ---------------------------------------------------------------------------
  // Was die Kette macht: Kugel, Kaktus, Kronleuchter, Tischtuch, Standuhr, Kippschrank, Wippbrett
  // ---------------------------------------------------------------------------
  function maleGlobusFuss(q) { gedreht(q, [0, 0.27, 0.05, 0.26, 0.1, 0.06, 0.2, 0.05], "#6a3c28", { schein: 0 }); q.beginPath(); q.arc(0, -0.6, 0.43, 0.5, 3.6); q.strokeStyle = MESSING; q.lineWidth = 0.045; q.stroke(); }
  function maleGlobusKugel(q) {
    const v = q.createRadialGradient(-0.13, -0.14, 0.04, 0, 0, 0.4); v.addColorStop(0, "#b9dcea"); v.addColorStop(0.45, "#4f8fb4"); v.addColorStop(1, "#1f4468"); oval(q, 0, 0, 0.39, 0.39, v);
    q.save(); q.beginPath(); q.arc(0, 0, 0.385, 0, TAU); q.clip(); for (const P of [[-0.3, -0.25, -0.05, -0.3, 0.02, -0.16, -0.1, -0.02, -0.02, 0.1, -0.14, 0.28, -0.24, 0.08, -0.32, -0.04], [0.1, -0.32, 0.34, -0.2, 0.36, 0.02, 0.22, 0.04, 0.24, 0.22, 0.12, 0.16, 0.08, -0.04, 0.16, -0.14]]) { vieleck(q, P, "#c2b060"); strich(q, P, "#8f8a44", 0.014, true); } q.restore();
    q.beginPath(); q.ellipse(0, 0, 0.385, 0.12, 0, 0, TAU); q.strokeStyle = "rgba(255,255,255,.16)"; q.lineWidth = 0.012; q.stroke(); oval(q, -0.16, -0.18, 0.07, 0.04, "rgba(255,255,255,.55)", -0.7);
  }
  function maleKaktus(q) {
    gedreht(q, [0, 0.22, 0.05, 0.22, 0.28, 0.31, 0.38, 0.33], "#b9643c", { schein: 0.15 }); kasten(q, -0.36, -0.46, 0.72, 0.12, 0.03, walze(q, 0.36, "#c9744a"));
    const arm = (P, b) => { strich(q, P, "#1f4a34", b); strich(q, P.map((x, i) => x - (i % 2 ? 0 : 0.02)), "#3f8a58", b * 0.8); strich(q, P.map((x, i) => x - (i % 2 ? 0 : b * 0.2)), "#63ad74", b * 0.16); };
    arm([0.03, -0.66, 0.34, -0.66, 0.34, -0.94], 0.17); arm([-0.03, -0.78, -0.32, -0.78, -0.32, -1.02], 0.15); arm([0, -0.48, 0, -1.2], 0.3);
    for (let i = 0; i < 26; i += 1) { const u = streu(i + 3), x = [0, 0.34, -0.32][i % 5 > 2 ? i % 5 - 2 : 0] + (streu(i * 3) - 0.5) * 0.22, y = i % 5 > 2 ? -0.72 - u * 0.24 : -0.52 - u * 0.72; strich(q, [x - 0.035, y - 0.03, x + 0.035, y + 0.03], "#f2ecd0", 0.012); strich(q, [x + 0.035, y - 0.03, x - 0.035, y + 0.03], "#f2ecd0", 0.012); }
    for (let i = 0; i < 5; i += 1) oval(q, Math.cos(i * 1.257) * 0.07, -1.37 + Math.sin(i * 1.257) * 0.05, 0.06, 0.045, "#e0709a", i * 1.257); oval(q, 0, -1.37, 0.035, 0.03, "#f2d060");
  }
  // Der Leuchter hängt: Null ist seine Mitte
  function maleKronleuchter(q) {
    strich(q, [0, -0.5, 0, 0.42], dunkel(MESSING, 0.15), 0.07); gedreht(q, [-0.42, 0.05, -0.2, 0.16, 0.05, 0.05, 0.2, 0.12, 0.42, 0.04], MESSING, { glanz: 0.6, schein: 0 });
    for (const [x, t] of [[-0.72, 1], [0.72, 1], [-0.4, 0.7], [0.4, 0.7]]) { kurve(q, [0, 0.3, x * 0.5, 0.5 * t, x, 0.34 * t, x, 0.02], dunkel(MESSING, 0.2), 0.055); kurve(q, [0, 0.285, x * 0.5, 0.485 * t, x, 0.325 * t, x, 0.02], hell(MESSING, 0.35), 0.018); kasten(q, x - 0.1, -0.02, 0.2, 0.05, 0.02, MESSING); kasten(q, x - 0.035, -0.3, 0.07, 0.3, 0.015, "#efe6d2"); }
    for (let i = 0; i < 15; i += 1) { const x = (i - 7) * 0.105, y = 0.5 - Math.abs(i - 7) * 0.035 + (i % 2) * 0.1; strich(q, [x, y - 0.2, x, y], "rgba(220,230,250,.4)", 0.01); vieleck(q, [x, y - 0.04, x + 0.035, y + 0.03, x, y + 0.13, x - 0.035, y + 0.03], i % 3 ? "#cfe0f2" : "#ffffff"); } oval(q, 0, 0.66, 0.06, 0.07, "#e8f2ff");
  }
  // Das Tischtuch: liegt über dem Tisch, am einen Ende hängt der lange Zipfel. zug 0…1: wie weit es schon weg ist.
  function maleTuch(q, b, li, zug = 0) {
    const s = li ? -1 : 1, x0 = b.x0 - 0.16, x1 = b.x1 + 0.16, y = b.y, e = li ? x0 : x1, a = li ? x1 : x0, w = x1 - x0; q.save(); if (zug) { q.beginPath(); q.rect(e - (li ? 6 : 1.6), y - 0.4, 7.6, 3.2); q.clip(); q.translate(s * zug * w * 1.02, zug * zug * 0.6); }
    const F = hoch(q, y - 0.05, y + 1.5, [0, "#fbf6ec"], [0.1, "#e9e0d4"], [1, "#a99cae"]); q.beginPath(); q.moveTo(a, y - 0.05); q.lineTo(e, y - 0.05); q.quadraticCurveTo(e + s * 0.06, y + 0.5, e + s * 0.02, y + 1.52); q.quadraticCurveTo(e - s * 0.34, y + 1.3, e - s * 0.62, y + 0.66); const n = Math.max(2, Math.round((w - 0.6) / 0.7)); for (let i = 1; i <= n; i += 1) { const u = e - s * (0.62 + (w - 0.62) * (i - 0.5) / n), v = e - s * (0.62 + (w - 0.62) * i / n); q.quadraticCurveTo(u, y + 0.78, v, y + 0.56); } q.closePath(); q.fillStyle = F; q.fill();
    q.save(); q.clip(); for (let i = 0; i < w * 2.2; i += 1) { const x = x0 + i * 0.45 + 0.2; kurve(q, [x, y + 0.04, x + 0.05, y + 0.3, x - 0.03, y + 1.5], "rgba(90,70,110,.2)", 0.06); } q.fillStyle = "rgba(176,64,74,.75)"; q.fillRect(x0 - 1, y + 0.42, w + 2, 0.045); q.fillRect(x0 - 1, y + 0.5, w + 2, 0.02); q.restore(); kasten(q, x0, y - 0.07, w, 0.06, 0.03, "#fffaf0"); q.restore();
  }
  // Die Standuhr: schmal und hoch, ein Schubs, und sie kippt. Null ist die Mitte am Boden.
  function maleStanduhr(q, T) {
    const h = K.UHR, F = misch(T.holz, "#5a2f22", 0.55); oval(q, 0, -0.02, 0.62, 0.09, "rgba(14,8,28,.45)"); kasten(q, -0.46, -0.5, 0.92, 0.5, 0.03, quer(q, -0.46, 0.46, [0, hell(F, 0.3)], [0.5, F], [1, dunkel(F, 0.4)])); kasten(q, -0.34, -h + 1.1, 0.68, h - 1.5, 0.02, quer(q, -0.34, 0.34, [0, hell(F, 0.25)], [0.5, F], [1, dunkel(F, 0.42)]));
    kasten(q, -0.23, -h + 1.35, 0.46, h - 2.1, 0.04, "#1a1224"); strich(q, [0, -h + 1.3, 0.05, -1.35], "#b98a38", 0.03); oval(q, 0.06, -1.26, 0.15, 0.15, MESSING); oval(q, 0.02, -1.3, 0.06, 0.05, "#f6e2a6"); for (const [x, y] of [[-0.13, -2.1], [0.15, -2.6]]) { strich(q, [x, -h + 1.35, x, y], "#8a6a34", 0.015); kasten(q, x - 0.045, y, 0.09, 0.42, 0.03, quer(q, x - 0.045, x + 0.045, [0, "#f2d890"], [1, "#8a6224"])); } vieleck(q, [-0.2, -h + 1.4, -0.06, -h + 1.4, -0.2, -1.9], "rgba(255,255,255,.13)");
    kasten(q, -0.46, -h + 0.14, 0.92, 1.02, 0.05, quer(q, -0.46, 0.46, [0, hell(F, 0.35)], [0.5, F], [1, dunkel(F, 0.4)])); q.beginPath(); q.moveTo(-0.5, -h + 0.2); q.quadraticCurveTo(-0.3, -h + 0.16, -0.2, -h + 0.02); q.quadraticCurveTo(0, -h - 0.1, 0.2, -h + 0.02); q.quadraticCurveTo(0.3, -h + 0.16, 0.5, -h + 0.2); q.closePath(); q.fillStyle = hell(F, 0.16); q.fill();
    oval(q, 0, -h + 0.66, 0.37, 0.37, MESSING); oval(q, 0, -h + 0.66, 0.325, 0.325, "#f4ecd6"); for (let i = 0; i < 12; i += 1) { const w = i * TAU / 12; strich(q, [Math.cos(w) * 0.25, -h + 0.66 + Math.sin(w) * 0.25, Math.cos(w) * 0.29, -h + 0.66 + Math.sin(w) * 0.29], "#3a2a2a", i % 3 ? 0.016 : 0.03); } strich(q, [0, -h + 0.66, -0.08, -h + 0.51], "#2a1c22", 0.032); strich(q, [0, -h + 0.66, 0.05, -h + 0.42], "#2a1c22", 0.022); oval(q, 0, -h + 0.66, 0.025, 0.025, "#2a1c22"); kasten(q, -0.5, -0.1, 1, 0.1, 0.02, dunkel(F, 0.2));
  }
  // Ein Schrank, der nur auf seinen Kugelfüssen steht. Null ist links unten; h reicht bis zum Dach.
  function maleKippschrank(q, s, T) {
    const w = s.w, h = s.h, F = T.holz, D = dunkel(misch(F, T.wand, 0.5), 0.5), u = 0.16; for (const x of [0.22, w - 0.22]) oval(q, x, -0.09, 0.13, 0.1, dunkel(F, 0.35));
    kasten(q, 0, -h, w, h - 0.14, 0.05, quer(q, 0, w, [0, hell(F, 0.3)], [0.12, hell(F, 0.08)], [0.5, F], [1, dunkel(F, 0.34)])); kasten(q, 0.13, -h + 0.24, w - 0.26, h - 0.5, 0.02, hoch(q, -h, 0, [0, dunkel(D, 0.2)], [1, D]));
    for (let i = 1; i < w / 0.42; i += 1) strich(q, [0.13 + i * 0.42, -h + 0.26, 0.13 + i * 0.42, -0.3], alpha(dunkel(D, 0.5), 0.55), 0.016);
    for (let r = s.reihe + 1; r < 6; r += 1) { const y = (r === 5 ? kern.BODEN - 0.16 : kern.REIHE[r]) - kern.BODEN; q.fillStyle = hoch(q, y + 0.14, y + 0.62, [0, "rgba(10,6,24,.5)"], [1, "rgba(10,6,24,0)"]); if (r < 5) q.fillRect(0.13, y + 0.14, w - 0.26, 0.48); kasten(q, 0.1, y, w - 0.2, 0.15, 0.02, hoch(q, y, y + 0.15, [0, hell(F, 0.46)], [0.3, hell(F, 0.06)], [1, dunkel(F, 0.34)])); }
    q.fillStyle = hoch(q, -h + 0.24, -h + 0.8, [0, "rgba(10,6,24,.55)"], [1, "rgba(10,6,24,0)"]); q.fillRect(0.13, -h + 0.24, w - 0.26, 0.56); q.fillStyle = quer(q, 0.13, 0.5, [0, "rgba(10,6,24,.4)"], [1, "rgba(10,6,24,0)"]); q.fillRect(0.13, -h + 0.24, 0.37, h - 0.5);
    kasten(q, -0.1, -h, w + 0.2, u, 0.05, hoch(q, -h, -h + u, [0, hell(F, 0.52)], [0.35, hell(F, 0.12)], [1, dunkel(F, 0.25)])); kasten(q, -0.04, -h + u, w + 0.08, 0.08, 0.03, dunkel(F, 0.2)); kasten(q, -0.03, -0.28, w + 0.06, 0.13, 0.03, hoch(q, -0.28, -0.15, [0, hell(F, 0.2)], [1, dunkel(F, 0.35)]));
  }
  // Das Wippbrett: liegt nur in der Mitte auf. Null ist die Mitte seiner Oberkante, l: halbe Länge
  function maleWippbrett(q, l, T) {
    const F = misch(T.holz, "#c88a4a", 0.3), d = 0.18; kasten(q, -l, 0, 2 * l, d, 0.07, hoch(q, 0, d, [0, hell(F, 0.55)], [0.25, hell(F, 0.14)], [0.55, F], [1, dunkel(F, 0.42)])); for (let i = 0; i < l * 3; i += 1) { const a = -l + 0.15 + streu(i + l * 9) * (2 * l - 0.7); strich(q, [a, 0.07 + streu(i * 3) * 0.07, a + 0.4, 0.07 + streu(i * 3) * 0.07], alpha(dunkel(F, 0.45), 0.35), 0.01); } for (const s of [-1, 1]) kasten(q, s * l - (s > 0 ? 0.14 : 0), -0.012, 0.14, d + 0.024, 0.04, MESSING);
  }
  // Sein Lager an der Wand: ein Dreieck, auf dem es balanciert, mit einem dicken Bolzen
  function maleWippLager(q, x, y, T) { const F = dunkel(T.holz, 0.3); vieleck(q, [x - 0.5, y + 1.02, x + 0.62, y + 1.02, x + 0.08, y + 0.2], "rgba(14,8,30,.35)"); vieleck(q, [x - 0.46, y + 0.94, x + 0.46, y + 0.94, x + 0.07, y + 0.15, x - 0.07, y + 0.15], quer(q, x - 0.46, x + 0.46, [0, hell(F, 0.35)], [0.5, F], [1, dunkel(F, 0.4)])); kasten(q, x - 0.54, y + 0.9, 1.08, 0.13, 0.03, hell(F, 0.12)); }
  const maleBolzen = (q) => { oval(q, 0.015, 0.11, 0.16, 0.16, "rgba(14,8,30,.4)"); oval(q, 0, 0.09, 0.15, 0.15, MESSING); oval(q, -0.03, 0.055, 0.075, 0.065, "#f8e6b0"); strich(q, [-0.07, 0.13, 0.07, 0.05], "#7a5a22", 0.025); };

  // ---------------------------------------------------------------------------
  // Das Zimmer: Tapete, Boden, Fenster, Möbel, Bretter
  // ---------------------------------------------------------------------------
  const STIL = {
    stube: { wand: "#4f868c", muster: "damast", sockel: "#33585f", boden: "#84583a", holz: "#94603a", moebel: "kommode" },
    kueche: { wand: "#9aa377", muster: "karo", sockel: "#c2bba0", boden: "#96785a", holz: "#b07c4c", moebel: "tisch" },
    studier: { wand: "#587552", muster: "streifen", sockel: "#553626", boden: "#6a432c", holz: "#7a4629", moebel: "pult" },
    porzellan: { wand: "#ab7283", muster: "blumen", sockel: "#83505f", boden: "#8f674c", holz: "#d6c8b8", moebel: "konsole" },
    bad: { wand: "#74a9b3", muster: "fliesen", sockel: "#4c818f", boden: "#a9b9ba", holz: "#dde4e2", moebel: "waschtisch" },
    musik: { wand: "#75609a", muster: "streifen", sockel: "#473766", boden: "#734c3c", holz: "#54384a", moebel: "klavier" },
    atelier: { wand: "#ad9d8e", muster: "putz", sockel: "#948271", boden: "#a5845f", holz: "#c6955a", moebel: "bock" },
    dach: { wand: "#8b6b4e", muster: "bretter", sockel: "#694d38", boden: "#64462f", holz: "#7a5337", moebel: "truhe" },
  };
  function tapete(q, T, st) {
    const W = T.wand; q.fillStyle = W; q.fillRect(0, 0, K.B, K.H); const d = alpha(dunkel(W, 0.3), 0.5), h = alpha(hell(W, 0.3), 0.3);
    if (T.muster === "streifen") for (let i = 0; i < 20; i += 1) { q.fillStyle = i % 2 ? alpha(dunkel(W, 0.3), 0.3) : alpha(hell(W, 0.2), 0.16); q.fillRect(i * 0.5, 0, 0.5, 11.3); strich(q, [i * 0.5, 0, i * 0.5, 11.3], st === "musik" ? "rgba(214,178,90,.35)" : h, 0.018); }
    if (T.muster === "damast" || T.muster === "blumen") for (let r = 0; r < 12; r += 1) for (let c = 0; c < 9; c += 1) { const x = c * 1.25 + (r % 2 ? 0.62 : 0), y = r * 0.98 + 0.5; if (T.muster === "damast") { blatt(q, x, y + 0.34, 0, 0.68, 0.16, d); blatt(q, x, y + 0.2, 0.9, 0.34, 0.1, d); blatt(q, x, y + 0.2, -0.9, 0.34, 0.1, d); oval(q, x, y + 0.4, 0.05, 0.05, h); } else { for (let i = 0; i < 5; i += 1) oval(q, x + Math.cos(i * 1.257) * 0.11, y + Math.sin(i * 1.257) * 0.11, 0.085, 0.065, alpha(hell(W, 0.4), 0.45), i * 1.257); oval(q, x, y, 0.05, 0.05, alpha(dunkel(W, 0.35), 0.6)); blatt(q, x + 0.1, y + 0.12, 2.2, 0.28, 0.07, d); blatt(q, x - 0.1, y + 0.12, -2.2, 0.28, 0.07, d); } }
    if (T.muster === "karo") { for (let i = -12; i < 22; i += 1) { strich(q, [i * 0.72, 0, i * 0.72 + 11, 11], h, 0.02); strich(q, [i * 0.72 + 11, 0, i * 0.72, 11], h, 0.02); } for (let r = 0; r < 16; r += 1) for (let c = 0; c < 15; c += 1) oval(q, c * 0.72 + (r % 2 ? 0.36 : 0), r * 0.72 + 0.3, 0.05, 0.05, d); }
    if (T.muster === "fliesen") for (let r = 0; r < 16; r += 1) for (let c = 0; c < 15; c += 1) kasten(q, c * 0.72 - (r % 2 ? 0.36 : 0) + 0.02, r * 0.72 + 0.02, 0.68, 0.68, 0.04, streu(r * 15 + c) < 0.07 ? misch(W, "#e8d8a8", 0.5) : misch(W, streu(r * 7 + c * 3) < 0.5 ? "#ffffff" : "#1f4a60", 0.05 + streu(r + c * 9) * 0.09));
    if (T.muster === "putz") { for (let i = 0; i < 90; i += 1) oval(q, streu(i) * 10, streu(i + 99) * 11, 0.2 + streu(i * 3) * 0.7, 0.08 + streu(i * 5) * 0.2, i % 2 ? alpha(hell(W, 0.3), 0.14) : alpha(dunkel(W, 0.3), 0.1), streu(i * 7) * 3); for (let i = 0; i < 34; i += 1) { const x = streu(i * 2.3) * 10, y = 3 + streu(i * 4.1) * 8, f = ["#d8433a", "#2f7fc0", "#e8b030", "#3f9a60"][i % 4]; oval(q, x, y, 0.03 + streu(i) * 0.07, 0.03 + streu(i) * 0.06, alpha(f, 0.4)); } }
    if (T.muster === "bretter") for (let i = 0; i < 12; i += 1) { const x = i * 0.86; q.fillStyle = alpha(i % 2 ? dunkel(W, 0.3) : hell(W, 0.2), 0.16 + streu(i) * 0.14); q.fillRect(x, 0, 0.86, 11.3); strich(q, [x, 0, x, 11.3], alpha(dunkel(W, 0.6), 0.8), 0.035); for (let k = 0; k < 3; k += 1) { const y = streu(i * 5 + k) * 11; oval(q, x + 0.25 + streu(i + k * 7) * 0.4, y, 0.05, 0.1, d); } }
  }
  function maleBoden(q, T, thema) {
    const F = T.boden, y0 = 11.14; q.fillStyle = hoch(q, y0, K.H, [0, dunkel(F, 0.42)], [0.35, F], [1, dunkel(F, 0.1)]); q.fillRect(0, y0, K.B, K.H - y0);
    if (thema === "bad" || thema === "kueche") { for (let r = 0; r < 3; r += 1) for (let c = -2; c < 14; c += 1) if ((r + c) % 2) { const a = y0 + [0, 0.2, 0.47][r], b = y0 + [0.2, 0.47, 0.9][r], k = (y, x) => 5 + (x - 5) * (0.86 + (y - y0) * 0.34); vieleck(q, [k(a, c * 0.95), a, k(a, c * 0.95 + 0.95), a, k(b, c * 0.95 + 0.95), b, k(b, c * 0.95), b], alpha(dunkel(F, 0.6), 0.45)); } } else for (let i = -2; i < 14; i += 1) { const x = 5 + (i * 0.95 - 5) * 0.86, u = 5 + (i * 0.95 - 5) * 1.17; strich(q, [x, y0, u, K.H], alpha(dunkel(F, 0.6), 0.6), 0.025); }
    q.fillStyle = hoch(q, y0, y0 + 0.3, [0, "rgba(14,8,30,.6)"], [1, "rgba(14,8,30,0)"]); q.fillRect(0, y0, K.B, 0.3);
  }
  function maleSockel(q, T, thema) {
    const F = T.sockel, y = thema === "dach" || thema === "atelier" ? 10.75 : 9.25; if (thema === "kueche") { for (let r = 0; r < 4; r += 1) for (let c = 0; c < 14; c += 1) kasten(q, c * 0.76 + 0.02, y + r * 0.48 + 0.02, 0.72, 0.44, 0.03, misch(F, streu(r * 9 + c) < 0.14 ? BLAU : "#8a8468", streu(r * 9 + c) < 0.14 ? 0.45 : streu(c * 3 + r) * 0.2)); } else { q.fillStyle = hoch(q, y, 11.2, [0, hell(F, 0.06)], [1, dunkel(F, 0.2)]); q.fillRect(0, y, K.B, 11.2 - y); if (y < 10) for (let i = 0; i < 7; i += 1) { const x = 0.14 + i * 1.42; kasten(q, x, y + 0.3, 1.2, 1.4, 0.03, dunkel(F, 0.3)); kasten(q, x + 0.04, y + 0.34, 1.16, 1.36, 0.03, hell(F, 0.07)); } }
    kasten(q, -0.1, y - 0.09, K.B + 0.2, 0.15, 0.03, hoch(q, y - 0.09, y + 0.06, [0, hell(F, 0.35)], [1, dunkel(F, 0.2)])); kasten(q, -0.1, 10.96, K.B + 0.2, 0.24, 0.02, hoch(q, 10.96, 11.2, [0, hell(F, 0.25)], [1, dunkel(F, 0.35)]));
  }
  // Die grösste leere Wandfläche (Reihen 0 bis 3): dort ist das Fenster.
  const reihen = (R) => { const M = R.karte.split("/").map((r) => (R.spiegel ? [...r].reverse() : [...r])); M[5].forEach((c, i) => { if (c === "U") M[4][i] = M[3][i] = "U"; }); return M; };
  function leereWand(R, M = reihen(R), ohne = null) {
    let best = null; for (let r0 = 0; r0 < 5; r0 += 1) for (let r1 = r0; r1 < 5; r1 += 1) for (let a = 0; a < 7; a += 1) for (let b = a; b < 7; b += 1) { let ok = true; for (let r = r0; r <= r1 && ok; r += 1) for (let c = a; c <= b; c += 1) if (M[r][c] !== "." || (ohne && r >= ohne.r0 && r <= ohne.r1 && c >= ohne.a && c <= ohne.b)) { ok = false; break; } const w = Math.min(b - a + 1, 3), h = Math.min(r1 - r0 + 1, 2.4), n = w * h - r0 * 0.05; if (ok && (!best || n > best.n)) best = { r0, r1, a, b, n }; }
    return best && { ...best, x0: kern.spalte(best.a) - 0.62, x1: kern.spalte(best.b) + 0.62, y0: best.r0 ? kern.REIHE[best.r0 - 1] + 0.3 : 0.35, y1: kern.REIHE[best.r1] - 0.1 };
  }
  function himmel(q, x, y, w, h, mx, my, mr) { q.fillStyle = hoch(q, y, y + h, [0, "#16245a"], [0.6, "#3a5a98"], [1, "#7f92c0"]); q.fillRect(x, y, w, h); for (let i = 0; i < 26; i += 1) oval(q, x + streu(i) * w, y + streu(i * 3 + 1) * h * 0.8, 0.012 + streu(i * 7) * 0.016, 0.012 + streu(i * 7) * 0.016, `rgba(255,255,255,${0.4 + streu(i * 5) * 0.6})`); const v = q.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4); v.addColorStop(0, "rgba(220,232,255,.5)"); v.addColorStop(1, "rgba(220,232,255,0)"); q.fillStyle = v; q.fillRect(x, y, w, h); oval(q, mx, my, mr, mr, "#f4f0dc"); oval(q, mx - mr * 0.3, my - mr * 0.15, mr * 0.2, mr * 0.16, "#dcd6c0"); oval(q, mx + mr * 0.3, my + mr * 0.3, mr * 0.26, mr * 0.2, "#dcd6c0"); oval(q, mx + mr * 0.2, my - mr * 0.45, mr * 0.12, mr * 0.1, "#dcd6c0"); }
  function maleFenster(q, L, T, thema) {
    const w = Math.min(3.3, L.x1 - L.x0 - 0.3), h = Math.min(thema === "dach" ? w : 4, L.y1 - L.y0 - 0.35), x = (L.x0 + L.x1) / 2 - w / 2, y = Math.min(L.y0 + 0.15 + (L.y1 - L.y0 - h) * 0.35, L.y1 - h); if (w < 1.3 || h < 1.2) return null;
    const rundes = thema === "dach", R = rundes ? Math.min(w, h) / 2 : 0, cx = x + w / 2, cy = y + h / 2, F = thema === "stube" || thema === "bad" || thema === "porzellan" || thema === "kueche" ? "#e6dfd2" : T.holz;
    if (rundes) { oval(q, cx + 0.06, cy + 0.1, R + 0.16, R + 0.16, "rgba(16,8,30,.4)"); oval(q, cx, cy, R + 0.14, R + 0.14, quer(q, cx - R, cx + R, [0, hell(F, 0.3)], [1, dunkel(F, 0.35)])); q.save(); q.beginPath(); q.arc(cx, cy, R, 0, TAU); q.clip(); } else { kasten(q, x - 0.12, y - 0.06, w + 0.32, h + 0.36, 0.05, "rgba(16,8,30,.34)"); kasten(q, x - 0.16, y - 0.16, w + 0.32, h + 0.32, 0.05, quer(q, x, x + w, [0, hell(F, 0.3)], [1, dunkel(F, 0.25)])); q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); }
    himmel(q, x, y, w, h, x + w * 0.68, y + h * 0.3, Math.min(w, h) * 0.13); for (let i = 0; i < 6; i += 1) { const u = x + i * w / 5 - 0.3, hh = h * (0.12 + streu(i * 3 + w) * 0.16); q.fillStyle = "#1c2448"; q.fillRect(u, y + h - hh, w / 5 + 0.1, hh); vieleck(q, [u - 0.06, y + h - hh, u + w / 10, y + h - hh - 0.28, u + w / 5 + 0.16, y + h - hh], "#161c3c"); if (i % 2) { q.fillStyle = "#f0c468"; q.fillRect(u + 0.15, y + h - hh + 0.14, 0.12, 0.16); } }
    q.restore(); const k = 0.09; q.fillStyle = quer(q, x, x + w, [0, hell(F, 0.15)], [1, dunkel(F, 0.2)]); if (rundes) { q.fillRect(cx - k / 2, cy - R, k, 2 * R); q.fillRect(cx - R, cy - k / 2, 2 * R, k); } else { q.fillRect(cx - k / 2, y, k, h); if (h > 2) q.fillRect(x, y + h * 0.36, w, k); kasten(q, x - 0.3, y + h + 0.1, w + 0.6, 0.14, 0.03, hoch(q, y + h + 0.1, y + h + 0.24, [0, hell(F, 0.4)], [1, dunkel(F, 0.3)])); }
    vieleck(q, [x + w * 0.08, y + h * 0.5, x + w * 0.3, y + h * 0.08, x + w * 0.4, y + h * 0.08, x + w * 0.14, y + h * 0.56], "rgba(255,255,255,.1)");
    if (!rundes && thema !== "bad" && thema !== "atelier") { const C = { stube: "#a8505a", kueche: "#d8a05a", studier: "#7a3a34", porzellan: "#e0c4b8", musik: "#8a3a5a" }[thema] || "#a8505a"; strich(q, [x - 0.45, y - 0.26, x + w + 0.45, y - 0.26], MESSING, 0.07); oval(q, x - 0.48, y - 0.26, 0.08, 0.08, MESSING); oval(q, x + w + 0.48, y - 0.26, 0.08, 0.08, MESSING); for (const s of [-1, 1]) { const e = s < 0 ? x - 0.38 : x + w + 0.38, m = Math.min(0.72, w * 0.24); q.beginPath(); q.moveTo(e, y - 0.22); q.lineTo(e - s * m, y - 0.22); q.quadraticCurveTo(e - s * m * 0.9, y + h * 0.5, e - s * 0.22, y + h * 0.66); q.quadraticCurveTo(e - s * m * 0.5, y + h * 0.9, e - s * m * 0.5, y + h + 0.2); q.lineTo(e, y + h + 0.2); q.closePath(); q.fillStyle = quer(q, e, e - s * m, [0, dunkel(C, 0.3)], [0.5, C], [1, dunkel(C, 0.2)]); q.fill(); for (let i = 1; i < 4; i += 1) kurve(q, [e - s * m * i * 0.24, y - 0.2, e - s * m * i * 0.24, y + h * 0.4, e - s * 0.16, y + h * 0.66], alpha(dunkel(C, 0.5), 0.5), 0.03); strich(q, [e, y + h * 0.66, e - s * 0.24, y + h * 0.66], MESSING, 0.07); } }
    return { x, y, w, h };
  }
  function maleBild(q, x, y, w, h, n, T) { const F = misch(T.holz, T.wand, 0.25); kasten(q, x + 0.05, y + 0.08, w, h, 0.03, "rgba(16,8,30,.3)"); kasten(q, x, y, w, h, 0.03, hoch(q, y, y + h, [0, hell(F, 0.18)], [1, dunkel(F, 0.3)])); const a = x + 0.12, b = y + 0.12, u = w - 0.24, v = h - 0.24; q.save(); q.beginPath(); q.rect(a, b, u, v); q.clip(); const G = [["#8a92a8", "#6a7488"], ["#a8987a", "#77704f"], ["#7f8f8a", "#55685c"]][n % 3].map((c) => misch(c, T.wand, 0.35)); q.fillStyle = hoch(q, b, b + v, [0, G[0]], [1, hell(G[0], 0.15)]); q.fillRect(a, b, u, v); oval(q, a + u * 0.25, b + v * 0.95, u * 0.5, v * 0.45, G[1]); oval(q, a + u * 0.85, b + v * 1.02, u * 0.5, v * 0.4, dunkel(G[1], 0.2)); oval(q, a + u * 0.72, b + v * 0.28, u * 0.08, u * 0.08, hell(G[0], 0.5)); q.restore(); }

  function maleMoebel(q, b, T, thema) {
    const x0 = b.x0 - 0.08, x1 = b.x1 + 0.08, w = x1 - x0, y = b.y, u = kern.BODEN, F = T.holz, art = b.tuch ? "tisch" : w < 1.7 ? "hocker" : T.moebel; oval(q, (x0 + x1) / 2, u - 0.02, w * 0.54, 0.13, "rgba(14,8,28,.45)");
    const platte = (c = F, d = 0.16, ueber = 0.08) => { kasten(q, x0 - ueber, y, w + 2 * ueber, d, 0.04, hoch(q, y, y + d, [0, hell(c, 0.45)], [0.3, c], [1, dunkel(c, 0.35)])); q.fillStyle = "rgba(14,8,28,.32)"; q.fillRect(x0, y + d, w, 0.1); }, bein = (x, b2 = 0.15, c = F) => { q.fillStyle = quer(q, x - b2 / 2, x + b2 / 2, [0, hell(c, 0.25)], [1, dunkel(c, 0.4)]); q.beginPath(); q.moveTo(x - b2 / 2, y + 0.1); q.lineTo(x + b2 / 2, y + 0.1); q.lineTo(x + b2 * 0.35, u); q.lineTo(x - b2 * 0.35, u); q.fill(); };
    if (art === "hocker") { bein(x0 + 0.16, 0.13); bein(x1 - 0.16, 0.13); bein((x0 + x1) / 2, 0.12, dunkel(F, 0.25)); q.fillStyle = dunkel(F, 0.2); q.fillRect(x0 + 0.14, y + 1.35, w - 0.28, 0.08); platte(); return; }
    if (art === "tisch" || art === "konsole" || art === "bock") {
      if (art === "bock") for (const x of [x0 + 0.4, x1 - 0.4]) { strich(q, [x, y + 0.1, x - 0.34, u - 0.04], dunkel(F, 0.15), 0.13); strich(q, [x, y + 0.1, x + 0.34, u - 0.04], F, 0.13); strich(q, [x - 0.22, y + 1.4, x + 0.22, y + 1.4], dunkel(F, 0.25), 0.08); } else { bein(x0 + 0.5, 0.13, dunkel(F, 0.3)); bein(x1 - 0.5, 0.13, dunkel(F, 0.3)); bein(x0 + 0.16, 0.19); bein(x1 - 0.16, 0.19); kasten(q, x0 + 0.06, y + 0.14, w - 0.12, 0.36, 0.02, hoch(q, y + 0.14, y + 0.5, [0, dunkel(F, 0.1)], [1, dunkel(F, 0.34)])); if (art === "konsole") for (let i = 0; i < w / 0.8 - 1; i += 1) { const m = x0 + 0.6 + i * 0.8; kurve(q, [m - 0.3, y + 0.5, m, y + 0.72, m + 0.3, y + 0.5], F, 0.07); oval(q, m, y + 0.33, 0.07, 0.07, MESSING); } }
      platte(art === "konsole" ? "#d9c8c4" : F, art === "bock" ? 0.2 : 0.16); if (art === "bock") for (let i = 0; i < 9; i += 1) oval(q, x0 + streu(i) * w, y + 0.06 + streu(i * 3) * 0.1, 0.1 * streu(i * 5) + 0.03, 0.03, ["#d8433a", "#2f7fc0", "#e8b030", "#3f9a60"][i % 4]); return;
    }
    if (art === "klavier") {
      kasten(q, x0, y + 0.06, w, u - y - 0.06, 0.05, quer(q, x0, x1, [0, hell(F, 0.24)], [0.3, F], [1, dunkel(F, 0.45)])); kasten(q, x0 + 0.16, y + 0.24, w - 0.32, 0.6, 0.03, dunkel(F, 0.25)); kurve(q, [x0 + 0.4, y + 0.54, (x0 + x1) / 2, y + 0.3, x1 - 0.4, y + 0.54], alpha(MESSING, 0.7), 0.03);
      kasten(q, x0 - 0.06, y + 1.06, w + 0.12, 0.34, 0.03, dunkel(F, 0.2)); q.fillStyle = "#efe6d6"; q.fillRect(x0 + 0.1, y + 1.02, w - 0.2, 0.17); const n = Math.floor((w - 0.2) / 0.11); for (let i = 1; i < n; i += 1) { strich(q, [x0 + 0.1 + i * 0.11, y + 1.02, x0 + 0.1 + i * 0.11, y + 1.19], "rgba(40,20,50,.4)", 0.01); if (![2, 6].includes(i % 7)) { q.fillStyle = "#1c1420"; q.fillRect(x0 + 0.07 + i * 0.11, y + 1.01, 0.06, 0.1); } }
      kasten(q, x0 + 0.16, y + 1.5, w - 0.32, 0.5, 0.03, dunkel(F, 0.3)); for (const s of [-0.14, 0.14]) kasten(q, (x0 + x1) / 2 + s - 0.06, u - 0.14, 0.12, 0.07, 0.02, MESSING); platte(F, 0.12, 0.06); return;
    }
    if (art === "truhe") { kasten(q, x0, y + 0.5, w, u - y - 0.5, 0.04, hoch(q, y, u, [0, hell(F, 0.14)], [1, dunkel(F, 0.35)])); for (let i = 1; i < 3; i += 1) strich(q, [x0, y + 0.5 + i * 0.55, x1, y + 0.5 + i * 0.55], alpha(dunkel(F, 0.6), 0.6), 0.03); kasten(q, x0 - 0.05, y, w + 0.1, 0.62, 0.1, hoch(q, y, y + 0.62, [0, hell(F, 0.4)], [0.4, F], [1, dunkel(F, 0.3)])); for (const x of [x0 + 0.2, x1 - 0.38]) { q.fillStyle = quer(q, x, x + 0.18, [0, "#8a8478"], [1, "#4a443e"]); q.fillRect(x, y + 0.02, 0.18, u - y - 0.02); } kasten(q, (x0 + x1) / 2 - 0.14, y + 0.44, 0.28, 0.34, 0.04, MESSING); oval(q, (x0 + x1) / 2, y + 0.58, 0.035, 0.05, "#2a1c18"); return; }
    // Kommode, Pult, Waschtisch: ein Korpus mit Schubladen oder Türen
    const tuer = art === "waschtisch"; kasten(q, x0 + 0.06, u - 0.24, 0.16, 0.24, 0.03, dunkel(F, 0.3)); kasten(q, x1 - 0.22, u - 0.24, 0.16, 0.24, 0.03, dunkel(F, 0.45)); kasten(q, x0, y + 0.1, w, u - y - 0.28, 0.04, quer(q, x0, x1, [0, hell(F, 0.2)], [0.35, F], [1, dunkel(F, 0.36)]));
    const n = Math.max(1, Math.round(w / 1.45)), m = tuer ? 1 : 3, sw = (w - 0.14) / n, sh = (u - y - 0.56) / m; for (let i = 0; i < n; i += 1) for (let k = 0; k < m; k += 1) { const a = x0 + 0.07 + i * sw + 0.05, c = y + 0.26 + k * sh + 0.03; kasten(q, a, c, sw - 0.1, sh - 0.06, 0.03, dunkel(F, 0.4)); kasten(q, a + 0.03, c + 0.03, sw - 0.14, sh - 0.11, 0.03, hoch(q, c, c + sh, [0, hell(F, 0.18)], [1, dunkel(F, 0.14)])); if (tuer) oval(q, a + (i % 2 ? 0.14 : sw - 0.26), c + sh * 0.4, 0.05, 0.05, "#8a98a0"); else { strich(q, [a + sw / 2 - 0.17, c + sh / 2 - 0.05, a + sw / 2 + 0.07, c + sh / 2 - 0.05], MESSING, 0.045); oval(q, a + sw / 2 - 0.19, c + sh / 2 - 0.05, 0.04, 0.04, hell(MESSING, 0.3)); oval(q, a + sw / 2 + 0.09, c + sh / 2 - 0.05, 0.04, 0.04, hell(MESSING, 0.3)); } }
    platte();
  }
  function maleBrett(q, b, T, thema) {
    const x = b.x0, w = b.x1 - b.x0, y = b.y, F = T.holz, d = 0.17; q.fillStyle = hoch(q, y + d, y + d + 0.55, [0, "rgba(14,8,30,.42)"], [1, "rgba(14,8,30,0)"]); q.beginPath(); q.moveTo(x + 0.05, y + d); q.lineTo(x + w + 0.02, y + d); q.lineTo(x + w + 0.2, y + d + 0.55); q.lineTo(x + 0.2, y + d + 0.55); q.fill();
    for (const s of w < 1.5 ? [0.5] : [Math.min(0.2, 0.3 / w), 1 - Math.min(0.2, 0.3 / w)]) { const m = x + w * s; if (thema === "bad" || thema === "porzellan" || thema === "musik") { kurve(q, [m, y + 0.62, m - 0.03, y + 0.3, m + 0.22, y + 0.12], thema === "musik" ? MESSING : dunkel(F, 0.25), 0.055); strich(q, [m, y + d, m, y + 0.64], thema === "musik" ? MESSING : dunkel(F, 0.25), 0.055); } else { vieleck(q, [m - 0.07, y + d, m + 0.1, y + d, m + 0.02, y + 0.58, m - 0.07, y + 0.62], dunkel(F, 0.3)); vieleck(q, [m - 0.07, y + d, m - 0.01, y + d, m - 0.03, y + 0.6, m - 0.07, y + 0.62], hell(F, 0.06)); } }
    kasten(q, x, y, w, d, 0.035, hoch(q, y, y + d, [0, hell(F, 0.5)], [0.22, hell(F, 0.1)], [0.5, F], [1, dunkel(F, 0.42)])); for (let i = 0; i < w * 1.6; i += 1) { const a = x + 0.1 + streu(i + y) * (w - 0.5); strich(q, [a, y + 0.07 + streu(i * 3 + y) * 0.07, a + 0.3, y + 0.07 + streu(i * 3 + y) * 0.07], alpha(dunkel(F, 0.4), 0.3), 0.01); }
  }
  // Alles, was im Zimmer stillsteht, in einem Zug
  function maleZimmer(q, R) {
    const T = STIL[R.thema], st = R.thema; q.save(); q.beginPath(); q.rect(0, 0, K.B, K.H); q.clip(); tapete(q, T, st); maleSockel(q, T, st); maleBoden(q, T, st);
    const L = leereWand(R), f = L && maleFenster(q, L, T, st), M = reihen(R), P = leereWand(R, M, L); if (P && P.x1 - P.x0 > 1) { const w = Math.min(1.7, P.x1 - P.x0 - 0.2), h = Math.min(1.35, P.y1 - P.y0 - 0.5); if (h > 0.8 && st !== "bad") maleBild(q, (P.x0 + P.x1) / 2 - w / 2, P.y0 + 0.2, w, h, R.zahl + P.a, T); }
    kasten(q, -0.1, -0.1, K.B + 0.2, 0.28, 0.02, hoch(q, -0.1, 0.18, [0, hell(T.sockel, 0.4)], [1, dunkel(T.sockel, 0.1)])); q.fillStyle = hoch(q, 0.18, 0.8, [0, "rgba(14,8,30,.35)"], [1, "rgba(14,8,30,0)"]); q.fillRect(0, 0.18, K.B, 0.62);
    // Die Nacht: kühles Licht von links oben, unten rechts dunkel, und der Mond malt das Fenster auf den Boden.
    const n = q.createLinearGradient(0, 0, K.B, K.H); n.addColorStop(0, "rgba(120,150,230,.12)"); n.addColorStop(0.5, "rgba(26,22,70,.2)"); n.addColorStop(1, "rgba(16,10,44,.44)"); q.fillStyle = n; q.fillRect(0, 0, K.B, K.H);
    for (const b of R.f) { if (b.art === "brett") maleBrett(q, b, T, st); else if (b.art === "wippe") maleWippLager(q, b.mx, b.y, T); } for (const b of R.f) if (b.art === "moebel") maleMoebel(q, b, T, st);
    if (f) { q.globalCompositeOperation = "lighter"; const s = f.x + f.w / 2 > K.B / 2 ? -1 : 1, v = q.createLinearGradient(0, f.y, 0, 11.8); v.addColorStop(0, "rgba(120,150,230,.0)"); v.addColorStop(0.3, "rgba(120,150,230,.03)"); v.addColorStop(1, "rgba(120,150,230,.022)"); const dx = s * (11.6 - f.y - f.h) * 0.42; q.fillStyle = v; for (const [a, b] of [[0.03, 0.47], [0.53, 0.97]]) for (let i = 0; i < 6; i += 1) { const e = i * 0.05, u = (i - 1.5) * 0.11; q.beginPath(); q.moveTo(f.x + f.w * a + e, f.y); q.lineTo(f.x + f.w * b - e, f.y); q.lineTo(f.x + f.w * b + dx * 1.3 + 0.25 - u, 11.75); q.lineTo(f.x + f.w * a + dx * 1.3 - 0.25 + u, 11.75); q.fill(); } q.globalCompositeOperation = "source-over"; }
    for (const q2 of R.d) if (q2.art === "kugel") { q.save(); q.translate(q2.bx, q2.by); maleGlobusFuss(q); q.restore(); }
    q.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Katze. Null ist ihre Mitte, sie schaut nach rechts (die Aufrufer spiegeln).
  // ---------------------------------------------------------------------------
  const FELL = "#262032", FELL2 = "#3a3350", SAUM = "#93a8e6", PFOTE = "#f3efe8", AUGE = "#d9e24e";
  // Schwarzes Fell mit einem Saum aus Mondlicht, oben links
  function fell(q, pfad, sp = 1, f = FELL) { q.beginPath(); pfad(q); q.fillStyle = SAUM; q.fill(); q.save(); q.beginPath(); pfad(q); q.clip(); q.translate(0.034 * sp, 0.046); q.beginPath(); pfad(q); q.fillStyle = f; q.fill(); q.restore(); }
  // Ein Bein: dick oben, schmal unten, weisse Pfote
  function bein(q, x0, y0, x1, y1, x2, y2, b, f = FELL, kralle = 0) {
    q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); q.moveTo(x0, y0); q.quadraticCurveTo(x1, y1, x2, y2); q.strokeStyle = f; q.lineWidth = b; q.stroke(); const l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l;
    q.beginPath(); q.moveTo(x2 - ux * 0.1, y2 - uy * 0.1); q.lineTo(x2 + ux * 0.02, y2 + uy * 0.02); q.strokeStyle = PFOTE; q.lineWidth = b * 1.04; q.stroke(); if (kralle) for (const s of [-1, 0, 1]) strich(q, [x2 + ux * 0.07 - uy * s * 0.045, y2 + uy * 0.07 + ux * s * 0.045, x2 + ux * (0.07 + kralle) - uy * s * 0.06, y2 + uy * (0.07 + kralle) + ux * s * 0.06], "#fffaf0", 0.018);
  }
  // Der Schwanz: verjüngt sich, die Spitze ist weiss. P: vier Stützpunkte
  function schwanz(q, P, b = 0.15) { const n = 12; q.lineCap = "round"; for (const [f, d, k] of [[SAUM, 0.02, 0], [FELL, 0, 0.012]]) { let x = P[0], y = P[1]; for (let i = 1; i <= n; i += 1) { const t = i / n, u = 1 - t, a = u * u * u * P[0] + 3 * u * u * t * P[2] + 3 * u * t * t * P[4] + t * t * t * P[6], c = u * u * u * P[1] + 3 * u * u * t * P[3] + 3 * u * t * t * P[5] + t * t * t * P[7]; q.beginPath(); q.moveTo(x + k, y + k); q.lineTo(a + k, c + k); q.strokeStyle = t > 0.84 && f === FELL ? PFOTE : f; q.lineWidth = b * (1 - t * 0.42) + d; q.stroke(); x = a; y = c; } } }
  // Der Kopf schaut dorthin, wo der Punkt ist (bx, by von −1 bis 1). wild 0…1: Pupillen auf, Ohren nach hinten.
  function maleKopf(q, bx, by, { wild = 0, zu = 0, schreck = 0, gr = 1, sp = 1, zunge = 0 } = {}) {
    q.save(); q.scale(gr, gr); q.rotate(clamp(bx * by * 0.16, -0.2, 0.2));
    for (const s of [-1, 1]) { q.save(); q.translate(s * 0.19 + bx * 0.03, -0.17 + by * 0.02); q.rotate(s * (0.16 + wild * 0.42 + schreck * 0.7)); fell(q, (c) => { c.moveTo(-0.13, 0.08); c.quadraticCurveTo(-0.08, -0.16, s * 0.02, -0.25); c.quadraticCurveTo(0.1, -0.14, 0.13, 0.08); c.closePath(); }, sp); vieleck(q, [-0.065, 0.05, s * 0.018, -0.16, 0.07, 0.05], "#c98a98"); q.restore(); }
    fell(q, (c) => { c.moveTo(-0.3, 0); c.bezierCurveTo(-0.32, -0.3, 0.32, -0.3, 0.3, 0); c.bezierCurveTo(0.4, 0.16, 0.2, 0.28, 0, 0.27); c.bezierCurveTo(-0.2, 0.28, -0.4, 0.16, -0.3, 0); c.closePath(); }, sp);
    const fx = bx * 0.085, fy = by * 0.06; q.save(); q.translate(fx, fy);
    q.beginPath(); q.moveTo(0, -0.2); q.quadraticCurveTo(0.028, -0.06, 0.055, 0.03); q.lineTo(-0.055, 0.03); q.quadraticCurveTo(-0.028, -0.06, 0, -0.2); q.fillStyle = PFOTE; q.fill(); oval(q, -0.075, 0.1, 0.1, 0.075, PFOTE); oval(q, 0.075, 0.1, 0.1, 0.075, PFOTE); oval(q, 0, 0.16, 0.075, 0.06, PFOTE);
    if (zunge) oval(q, 0.02, 0.19 + zunge * 0.03, 0.035, 0.05, "#e07a8a"); vieleck(q, [-0.035, 0.04, 0.035, 0.04, 0, 0.085], "#e0909c"); kurve(q, [-0.06, 0.13, -0.02, 0.145, 0, 0.09], "#5a4a58", 0.014); kurve(q, [0.06, 0.13, 0.02, 0.145, 0, 0.09], "#5a4a58", 0.014);
    for (const s of [-1, 1]) {
      const x = s * 0.145, y = -0.045; if (zu > 0.6) { kurve(q, [x - 0.075, y + 0.005, x, y + 0.055, x + 0.075, y + 0.005], "#f3efe8", 0.022); continue; }
      const o = 1 + schreck * 0.25; q.save(); q.beginPath(); q.ellipse(x, y, 0.09 * o, 0.095 * o, 0, 0, TAU); q.clip(); q.fillStyle = AUGE; q.fillRect(x - 0.12, y - 0.13, 0.24, 0.26); oval(q, x, y + 0.05, 0.08, 0.05, "#f2f6a0"); oval(q, x + bx * 0.034, y + by * 0.03, 0.022 + wild * 0.036 + schreck * 0.01, 0.078, "#120c18"); oval(q, x + bx * 0.03 - 0.022, y + by * 0.03 - 0.032, 0.018, 0.02, "#ffffff");
      // Das Lid: Es gibt ihr den lauernden Blick.
      if (!schreck) { const l = 0.028 + (1 - wild) * 0.014; vieleck(q, [x - 0.13, y - 0.15, x + 0.13, y - 0.15, x + 0.13, y - 0.1 + l + (s < 0 ? 0.035 : -0.02), x - 0.13, y - 0.1 + l + (s < 0 ? -0.02 : 0.035)], FELL); } q.restore();
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) strich(q, [s * 0.11, 0.09 + i * 0.022, s * (0.4 + i * 0.01), 0.03 + i * 0.065 + schreck * (i - 1) * 0.05], "rgba(240,240,255,.55)", 0.009); q.restore(); q.restore();
  }
  // t: Zeit, bx/by: Blick, wild: wie sehr es sie juckt, sp: 1 oder −1 (gespiegelt: das Licht kommt trotzdem von links)
  function katzeLauer(q, t, bx, by, wild, sp, federn = 0, platz = 1) {
    const auf = clamp(-by, 0, 1) * 0.42, w = Math.sin(t * (9 + wild * 13)) * (0.012 + wild * 0.07), d = federn * 0.16, zuck = Math.sin(t * (2.2 + wild * 9)) * (0.16 + wild * 0.42), k = Math.sin(t * (1.3 + wild * 5) + 1) * 0.16;
    oval(q, 0, 0.5, 0.78, 0.06, "rgba(10,6,24,.42)"); const e = 1 - platz; schwanz(q, [-0.6 + w, 0.26, -1.05 + w + e * 0.35, 0.44 - e * 0.1, -1.2 + e * 0.52, 0.1 + k - e * 0.3, -1.02 + zuck * (0.5 - e * 0.35) + e * 0.36, -0.26 + zuck * 0.3 - e * 0.4]);
    bein(q, 0.34, 0.12 - auf * 0.5, 0.52, 0.3, 0.6, 0.46, 0.17, FELL2); fell(q, (c) => { c.moveTo(-0.62 + w, 0.46); c.bezierCurveTo(-0.9 + w, 0.16 + d, -0.78 + w, -0.34 + d, -0.38 + w, -0.34 + d); c.bezierCurveTo(-0.08 + w * 0.5, -0.34 + d, 0.06, -0.12 - auf + d, 0.3, -0.14 - auf + d); c.bezierCurveTo(0.56, -0.14 - auf + d, 0.6, 0.16, 0.46, 0.4); c.quadraticCurveTo(0.05, 0.5, -0.62 + w, 0.46); c.closePath(); }, sp);
    q.beginPath(); q.moveTo(0.34, -0.02 - auf + d); q.quadraticCurveTo(0.62, 0.02 - auf * 0.6, 0.47, 0.36); q.quadraticCurveTo(0.32, 0.2, 0.34, -0.02 - auf + d); q.fillStyle = PFOTE; q.fill();
    fell(q, (c) => c.ellipse(-0.36 + w, 0.17 + d * 0.6, 0.29, 0.28, 0.1, 0, TAU), sp, "#2c2539"); bein(q, -0.42 + w, 0.36, -0.3, 0.47, -0.1, 0.46, 0.14); bein(q, 0.26, 0.1 - auf * 0.4, 0.38, 0.32, 0.5, 0.46, 0.17);
    q.save(); q.translate(0.44 + bx * 0.07, -0.26 - auf + by * 0.06 + d); maleKopf(q, bx, by, { wild, sp, gr: 1.08 }); q.restore();
  }
  function katzeFlug(q, t, u, sp) {
    const s = Math.sin(t * 30) * 0.03; schwanz(q, [-0.72, -0.02, -1.05, -0.2, -1.3, 0.16 + s, -1.75, -0.12 - s]); bein(q, -0.56, 0.04, -0.92, 0.02, -1.28, 0.16 + s, 0.17, FELL2, 0.04); bein(q, 0.4, 0.02, 0.8, -0.12, 1.14, -0.1, 0.15, FELL2, 0.07);
    fell(q, (c) => { c.moveTo(-0.84, 0.04); c.bezierCurveTo(-0.8, -0.3, -0.2, -0.3, 0.3, -0.3); c.bezierCurveTo(0.66, -0.3, 0.72, 0.02, 0.5, 0.16); c.bezierCurveTo(0.1, 0.2, -0.4, 0.14, -0.66, 0.26); c.quadraticCurveTo(-0.82, 0.24, -0.84, 0.04); c.closePath(); }, sp); q.beginPath(); q.moveTo(0.58, 0.06); q.quadraticCurveTo(0.34, 0.24, 0.02, 0.17); q.quadraticCurveTo(0.3, 0.06, 0.5, -0.06); q.closePath(); q.fillStyle = PFOTE; q.fill();
    bein(q, -0.6, 0.12, -0.9, 0.24, -1.2, 0.34 - s, 0.18, FELL, 0.04); bein(q, 0.42, 0.1, 0.8, 0.12, 1.16, 0.08 + s, 0.16, FELL, 0.07); q.save(); q.translate(0.62, -0.25); maleKopf(q, 0.9, 0, { wild: 1, sp, gr: 1.04 }); q.restore();
  }
  // An der Tapete: von hinten, die Krallen im Putz, der Kopf schaut über die Schulter
  function katzeWand(q, t, bx, by, wild, sp) {
    const w = Math.sin(t * (8 + wild * 14)) * (0.008 + wild * 0.05), z = Math.sin(t * (2.4 + wild * 8)) * (0.2 + wild * 0.4); q.save(); q.translate(0.05, 0.08); q.globalAlpha *= 0.3; oval(q, 0, 0.06, 0.34, 0.6, "#0a0618"); q.restore();
    bein(q, -0.14 + w, 0.3, -0.44 + w, 0.24, -0.38, 0.58, 0.17, FELL, 0.05); bein(q, 0.14 + w, 0.3, 0.44 + w, 0.24, 0.38, 0.58, 0.17, FELL, 0.05); bein(q, -0.16, -0.16, -0.34, -0.3, -0.42, -0.6, 0.16, FELL, 0.07); bein(q, 0.16, -0.16, 0.34, -0.3, 0.42, -0.6, 0.16, FELL, 0.07);
    schwanz(q, [w, 0.44, 0.1, 0.9, 0.3 * z, 1.05, 0.55 * z, 1.28]); fell(q, (c) => { c.moveTo(0, -0.4); c.bezierCurveTo(0.34, -0.36, 0.2, 0.02, 0.3 + w, 0.28); c.bezierCurveTo(0.34 + w, 0.6, -0.34 + w, 0.6, -0.3 + w, 0.28); c.bezierCurveTo(-0.2, 0.02, -0.34, -0.36, 0, -0.4); c.closePath(); }, sp);
    q.save(); q.translate(bx * 0.14, -0.42 + by * 0.1); maleKopf(q, bx, by, { wild, sp, gr: 1.08 }); q.restore();
  }
  // Der Schreck am Kaktus: Buckel, Fell gesträubt
  function katzeSchreck(q, t, sp) {
    const z = Math.sin(t * 60) * 0.014; q.translate(z, 0); schwanz(q, [-0.5, -0.1, -0.8, -0.3, -0.72, -0.8, -0.86, -1.1], 0.3); for (const x of [-0.46, -0.3, 0.3, 0.46]) bein(q, x * 0.9, 0, x * 1.1, 0.2, x * 1.2, 0.45, 0.14, FELL, 0.05);
    fell(q, (c) => { const n = 22; for (let i = 0; i <= n; i += 1) { const a = Math.PI + Math.PI * i / n, r = i % 2 ? 1.18 : 0.96; c[i ? "lineTo" : "moveTo"](Math.cos(a) * 0.58 * r, 0.12 + Math.sin(a) * 0.62 * r); } c.quadraticCurveTo(0, -0.12, -0.58, 0.12); c.closePath(); }, sp); q.save(); q.translate(0.5, -0.16); maleKopf(q, 0.3, 0.1, { schreck: 1, sp, gr: 1.12 }); q.restore();
  }
  // Nichts zu jagen: Sie sitzt da, als wäre nichts, und putzt sich die Pfote.
  function katzePutz(q, t, sp, lecken = 1) {
    const l = Math.sin(t * 9) * 0.5 + 0.5; oval(q, 0, 0.5, 0.6, 0.06, "rgba(10,6,24,.42)"); schwanz(q, [-0.38, 0.38, -0.95, 0.56, -0.5, 0.62, 0.34, 0.48], 0.17); fell(q, (c) => { c.moveTo(-0.44, 0.46); c.bezierCurveTo(-0.66, 0.1, -0.3, -0.2, -0.2, -0.46); c.bezierCurveTo(-0.06, -0.66, 0.3, -0.56, 0.3, -0.2); c.bezierCurveTo(0.32, 0.06, 0.4, 0.3, 0.34, 0.46); c.closePath(); }, sp);
    q.beginPath(); q.moveTo(0.1, -0.44); q.quadraticCurveTo(0.34, -0.3, 0.27, 0.14); q.quadraticCurveTo(0.1, 0.02, 0.1, -0.44); q.fillStyle = PFOTE; q.fill(); bein(q, 0.14, -0.06, 0.2, 0.2, 0.22, 0.46, 0.16); fell(q, (c) => c.ellipse(-0.2, 0.28, 0.25, 0.2, -0.3, 0, TAU), sp, "#2c2539"); bein(q, -0.2, 0.42, -0.06, 0.48, 0.06, 0.46, 0.13);
    if (lecken) bein(q, 0.22, -0.16, 0.62, -0.1, 0.44 - l * 0.02, -0.42 - l * 0.05, 0.15); q.save(); q.translate(0.16 + lecken * 0.04, -0.66 + l * 0.035 * lecken); q.rotate(lecken * 0.1); maleKopf(q, lecken ? 0.55 : 0.2, lecken ? 0.5 : 0, { zu: lecken, sp, gr: 1.08, zunge: lecken * l }); q.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche: das aufgeschnittene Haus
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit des Zimmers; ox, oy: wo seine linke obere Ecke
  // liegt. oben: wie viel die Leiste verdeckt. vorrat: wo die roten Punkte
  // leuchten, die noch da sind (hochkant im Giebel, quer oben im Zimmer links).
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false, vorrat: { x: 0, y: 0, d: 20, r: 6 } };
  function buildPlatz() {
    const platz = shell.el("div", "lsp-platz"); feld = shell.el("div", "lsp-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "lsp-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); satzOrt(); vormalen();
  }
  // Überall dasselbe Zimmer, ganz zu sehen. Quer sieht man links, was sie schon
  // verwüstet hat, und rechts im Dunkeln, was noch kommt; hochkant den Giebel.
  const MAUER = 0.26;
  function planen() {
    // Auf ganze Bildpunkte gelegt: So wird das Zimmerbild nur kopiert, nicht umgerechnet.
    const d = view.dpr, glatt = (v) => Math.floor(v * d * 2) / 2 / d, punkt = (v) => Math.round(v * d) / d;
    const W = view.cssW, H = view.cssH, o = view.oben, quer = view.quer = W > H * 1.12, V = view.vorrat;
    if (quer) {
      const s = view.s = glatt(Math.min((H - o) / (K.H + 2 * MAUER), W / 15.2)); view.ox = punkt((W - K.B * s) / 2); view.oy = punkt(H - (K.H + MAUER) * s); const frei = view.ox - MAUER * s;
      V.d = Math.min(0.78 * s, 46, (frei - 28) / 9.5); V.r = V.d * 0.27; V.x = frei / 2; V.y = Math.max(o + V.d * 0.9, view.oy + V.d * 1.3);
    } else {
      // Die Punkte stehen ganz unter den Gegnern (.gs-leiste, 40 unter der Leiste zu Ende).
      const s = view.s = glatt(Math.min(W / (K.B + 0.24), (H - o) / (K.H + 2 * MAUER + 1.9), (H - o - 43) / (K.H + MAUER + 1.31))), rest = (H - o) / s - K.H - 2 * MAUER, unten = clamp((rest - 2.6) * 0.3, 0, 1.3); view.ox = punkt((W - K.B * s) / 2); view.oy = punkt(H - (K.H + MAUER + unten) * s);
      V.d = Math.min(0.86 * s, 60); V.r = V.d * 0.27; V.x = W / 2; V.y = view.oy - (MAUER + 0.62) * s;
    }
  }
  // Wo der Satz vor dem Start steht (styles.css)
  function satzOrt() { const rand = view.ox - MAUER * view.s, breit = view.quer && rand > 190, x = breit ? view.cssW - rand / 2 : view.cssW / 2, b = breit ? rand - 20 : view.quer ? 420 : view.cssW - 24, y = breit ? view.oy + 12 : view.quer ? view.oben + 10 : view.oy + 10; for (const [k, v] of [["x", x], ["y", y], ["b", b]]) host.style.setProperty(`--lsp-satz-${k}`, `${Math.round(v)}px`); }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let haus = null, flurBild = null, RAEUME = new WeakMap(), SCHRAENKE = new WeakMap(); const FIGUR = new Map(); let wackel = [0, 0];
  const imZimmer = (q, dx = 0) => { const d = view.dpr, s = view.s * d; q.setTransform(s, 0, 0, s, (view.ox + wackel[0]) * d + dx * s, (view.oy + wackel[1]) * d); };
  function vormalen() { RAEUME = new WeakMap(); SCHRAENKE = new WeakMap(); FIGUR.clear(); flurBild = null; haus = leinwand(canvas.width, canvas.height); hausMalen(haus.getContext("2d")); }

  function hausMalen(q) {
    const d = view.dpr, W = view.cssW, H = view.cssH, s = view.s; q.setTransform(d, 0, 0, d, 0, 0); q.fillStyle = hoch(q, 0, H, [0, "#0e1638"], [0.5, "#24386e"], [1, "#3d4f80"]); q.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i += 1) oval(q, streu(i) * W, streu(i * 3 + 7) * H * 0.7, 0.4 + streu(i * 5) * 0.9, 0.4 + streu(i * 5) * 0.9, `rgba(255,255,255,${0.25 + streu(i * 9) * 0.6})`);
    // Dach und Mauern, im Schnitt. Quer läuft das Haus nach beiden Seiten weiter.
    const m = MAUER * s, x0 = view.quer ? -m * 4 : view.ox, x1 = view.quer ? W + m * 4 : view.ox + K.B * s, y0 = view.oy, M = "#5a4560", M2 = "#8f7488", F = "#4b3650";
    if (view.quer) { const hh = y0 - m; if (hh > 0) { q.fillStyle = hoch(q, 0, hh, [0, "#5a3044"], [1, "#4a2a40"]); q.fillRect(0, Math.max(0, hh - s * 2.6), W, s * 2.6); for (let r = 0; r < 12; r += 1) for (let i = -1; i < W / (s * 0.5) + 1; i += 1) { q.beginPath(); q.arc(i * s * 0.5 + (r % 2) * s * 0.25, hh - r * s * 0.3 - s * 0.16, s * 0.25, 0, Math.PI); q.strokeStyle = "rgba(20,10,34,.5)"; q.lineWidth = s * 0.04; q.stroke(); } } }
    else {
      // Der Giebel: dunkles Holz, darauf leuchten die Punkte. Dahinter Mond und Nachbarhäuser.
      const hh = Math.min(s * 3.7, y0 - m - 4), mx = W * 0.84, my = Math.max(view.oben + s * 0.5, y0 - s * 3.3); const v = q.createRadialGradient(mx, my, s * 0.3, mx, my, s * 2.2); v.addColorStop(0, "rgba(220,232,255,.5)"); v.addColorStop(1, "rgba(220,232,255,0)"); q.fillStyle = v; q.fillRect(0, 0, W, y0); oval(q, mx, my, s * 0.42, s * 0.42, "#f4f0dc"); oval(q, mx - s * 0.12, my - s * 0.06, s * 0.08, s * 0.07, "#dcd6c0"); oval(q, mx + s * 0.13, my + s * 0.13, s * 0.11, s * 0.09, "#dcd6c0");
      const li = x0 - m * 1.6, re = x1 + m * 1.6, mi = W / 2, k = s * 1.7; q.beginPath(); q.moveTo(li, y0 - m); q.lineTo(li, y0 - m - Math.min(hh * 0.4, s * 1.35)); q.lineTo(mi - k * 0.1, y0 - m - hh); q.lineTo(mi + k * 0.1, y0 - m - hh); q.lineTo(re, y0 - m - Math.min(hh * 0.4, s * 1.35)); q.lineTo(re, y0 - m); q.closePath(); q.fillStyle = hoch(q, y0 - hh, y0, [0, "#3a2a46"], [1, F]); q.fill(); q.save(); q.clip(); for (let i = 0; i < 24; i += 1) { const x = li + i * s * 0.5; q.fillStyle = `rgba(20,12,40,${0.1 + streu(i) * 0.16})`; q.fillRect(x, 0, s * 0.5, y0); strich(q, [x, 0, x, y0], "rgba(16,8,30,.55)", s * 0.03); } q.restore();
      const a = y0 - m - Math.min(hh * 0.4, s * 1.35), o = y0 - m - hh; strich(q, [li - m, a + m * 0.7, mi, o - m * 0.3, re + m, a + m * 0.7], "#2e1c34", s * 0.34); strich(q, [li - m, a + m * 0.5, mi, o - m * 0.5, re + m, a + m * 0.5], "#7a4456", s * 0.22);
    }
    q.fillStyle = M; q.fillRect(x0 - m, y0 - m, x1 - x0 + 2 * m, H - y0 + m); q.fillStyle = M2; q.fillRect(x0 - m, y0 - m, x1 - x0 + 2 * m, m * 0.22); q.fillRect(x0 - m, y0 - m, m * 0.16, H);
    const yb = view.oy + (K.H + MAUER) * s; if (yb < H) { q.fillStyle = hoch(q, yb - m, H, [0, "#4a3850"], [1, "#2a2138"]); q.fillRect(x0 - m, yb, x1 - x0 + 2 * m, H); for (let r = 0; r < 5; r += 1) for (let i = 0; i < 30; i += 1) { const x = x0 - m + i * s * 0.9 + (r % 2) * s * 0.45, y = yb + (0.08 + r * 0.36) * s; if (x < x1 && y < H) kasten(q, x, y, s * 0.82, s * 0.3, s * 0.05, "rgba(150,120,150,.14)"); } }
    // Hinter den Punkten ein dunkles Feld, damit sie überall gleich leuchten
    const V = view.vorrat; if (!view.quer) kasten(q, V.x - V.d * 4.75, V.y - V.d * 0.5, V.d * 9.5, V.d, V.d * 0.5, "rgba(14,8,26,.5)"); q.setTransform(d, 0, 0, d, 0, 0);
  }
  // Der Flur vor dem ersten Zimmer: von dort kommt sie.
  function flurMalen() {
    const s = view.s * view.dpr, c = leinwand(K.B * s, K.H * s), q = c.getContext("2d"), T = { wand: "#6a5f7c", muster: "streifen", sockel: "#463c58", boden: "#6a4a3c" }, B = kern.BODEN; q.setTransform(s, 0, 0, s, 0, 0); tapete(q, T, "flur"); maleSockel(q, T, "flur"); maleBoden(q, T, "flur"); const tx = 5.2;
    kasten(q, tx - 0.2, B - 7.7, 3.6, 7.5, 0.04, "#8a7468"); kasten(q, tx, B - 7.5, 3.2, 7.3, 0.02, "#17132c"); for (let i = 0; i < 9; i += 1) { q.fillStyle = `rgba(150,140,190,${0.1 + i * 0.022})`; q.fillRect(tx + i * 0.3, B - 1.0 - i * 0.55, 3.2 - i * 0.3, 0.12); } q.beginPath(); q.moveTo(tx, B - 7.5); q.lineTo(tx + 1.1, B - 7.2); q.lineTo(tx + 1.1, B + 0.05); q.lineTo(tx, B - 0.2); q.closePath(); q.fillStyle = quer(q, tx, tx + 1.1, [0, "#a88a70"], [1, "#6f5648"]); q.fill(); oval(q, tx + 0.92, B - 3.6, 0.1, 0.1, MESSING);
    const x = 2.6; strich(q, [x, B - 0.1, x, B - 5.2], "#5f3f2e", 0.14); for (const a of [-0.5, 0.5]) strich(q, [x, B - 0.1, x + a, B], "#5f3f2e", 0.12); for (const a of [-0.55, 0.55]) kurve(q, [x, B - 4.6, x + a, B - 4.6, x + a, B - 5.1], "#5f3f2e", 0.1); q.beginPath(); q.moveTo(x + 0.1, B - 4.9); q.quadraticCurveTo(x + 0.95, B - 4.6, x + 0.9, B - 1.7); q.lineTo(x - 0.1, B - 1.6); q.quadraticCurveTo(x - 0.1, B - 3.8, x + 0.1, B - 4.9); q.fillStyle = quer(q, x, x + 0.9, [0, "#7a6a50"], [1, "#443a34"]); q.fill(); oval(q, x - 0.45, B - 5.15, 0.55, 0.13, "#3a3048"); kasten(q, x - 0.75, B - 5.6, 0.6, 0.42, 0.12, "#4a3f5a"); return c;
  }

  // Das Zimmer und seine Dinge: einmal gemalt, dann nur noch aufgelegt. In das
  // Zimmerbild kommt auch alles, was bleibt: Scherben, Kratzer, Farbe.
  const raumBild = (R) => { let c = RAEUME.get(R); if (!c) { const s = view.s * view.dpr; c = leinwand(K.B * s, K.H * s); const q = c.getContext("2d"); q.setTransform(s, 0, 0, s, 0, 0); maleZimmer(q, R); RAEUME.set(R, c); for (const b of ABFALL.get(R) || []) b(q); } return c; };
  const ABFALL = new WeakMap();
  // Etwas bleibt für immer im Zimmer (auch wenn das Gerät gedreht und neu gemalt wird)
  function bleibt(R, f) { let l = ABFALL.get(R); if (!l) ABFALL.set(R, l = []); l.push(f); const c = RAEUME.get(R); if (c) { const q = c.getContext("2d"), s = view.s * view.dpr; q.setTransform(s, 0, 0, s, 0, 0); f(q); } }
  const artVon = (R, q) => (q.art === "ding" ? sorteVon(R, q) : [q.art === "leuchter" ? "krone" : q.art, 0]);
  const SONDER = { globus: maleGlobusKugel, kaktus: maleKaktus, krone: maleKronleuchter };
  const MASS = { krone: [-0.95, -0.7, 1.9, 1.55], globus: [-0.5, -0.5, 1, 1] };
  function figur(name, farbe = 0) {
    const key = `${name}/${farbe}`; let F = FIGUR.get(key); if (F) return F; const [x, y, w, h] = MASS[name] || [-0.78, -1.48, 1.56, 1.6], s = view.s * view.dpr, c = leinwand(w * s, h * s), q = c.getContext("2d"); q.setTransform(s, 0, 0, s, -x * s, -y * s);
    if (!MASS[name]) oval(q, 0, 0.0, 0.34, 0.045, "rgba(10,6,24,.5)"); q.save(); if (SONDER[name]) SONDER[name](q); else DINGE[name][2](q, DINGE[name][1][farbe]); q.restore();
    FIGUR.set(key, F = { c, x, y, w, h, mitte: -0.46, teile: null, name }); return F;
  }
  const lege = (F, x, y, w = 0, um = 0) => { if (!w) { g.drawImage(F.c, x + F.x, y + F.y, F.w, F.h); return; } g.save(); g.translate(x, y + um); g.rotate(w); g.drawImage(F.c, F.x, F.y - um, F.w, F.h); g.restore(); };
  // Kippschränke und Standuhren: gemalt von ihrer linken unteren Ecke aus, gedreht um die Kante, über die sie fallen
  const moebelMalen = (q, s, T) => { if (s.art === "uhr") { q.translate(s.w / 2, 0); maleStanduhr(q, T); q.translate(-s.w / 2, 0); } else maleKippschrank(q, s, T); };
  function schrankBild(R, s) { let c = SCHRAENKE.get(s); if (!c) { const k = view.s * view.dpr; c = leinwand((s.w + 0.5) * k, (s.h + 0.5) * k); const q = c.getContext("2d"); q.setTransform(k, 0, 0, k, 0.25 * k, (s.h + 0.3) * k); moebelMalen(q, s, STIL[R.thema]); SCHRAENKE.set(s, c); } return c; }
  const neigung = (s, f = 1) => 2 * Math.atan(lerp(s.pt, s.t, f)) * s.dir;
  function legeSchrank(R, s, w = 0, dir = 1) { const px = s.z ? s.px : dir > 0 ? s.x1 : s.x0, d = s.z ? s.dir : dir; g.save(); g.translate(px, kern.BODEN); g.rotate(w); g.drawImage(schrankBild(R, s), (d > 0 ? -s.w : 0) - 0.25, -s.h - 0.3, s.w + 0.5, s.h + 0.5); g.restore(); }
  // Ein Wippbrett, gedreht um seine Mitte
  function wippBild(R, b) { const l = (b.x1 - b.x0) / 2, key = `wippe/${R.thema}/${l.toFixed(2)}`; let F = FIGUR.get(key); if (!F) { const s = view.s * view.dpr, c = leinwand((2 * l + 0.2) * s, 0.4 * s), q = c.getContext("2d"); q.setTransform(s, 0, 0, s, (l + 0.1) * s, 0.1 * s); maleWippbrett(q, l, STIL[R.thema]); FIGUR.set(key, F = { c, x: -l - 0.1, y: -0.1, w: 2 * l + 0.2, h: 0.4 }); } return F; }
  const schraege = (b) => Math.atan(K.NEIGE * weich(b.u)) * b.dir;
  // Die Stücke, in die etwas zerspringt: aus seinem eigenen Bild geschnitten
  const TEILUNG = { blech: null, gummi: null, papier: [1, 4, 0], holz: [2, 3, 0.25], farbe: [2, 2, 0.1] };
  function stuecke(F, material) {
    if (F.teile) return F.teile; const art = material in TEILUNG ? TEILUNG[material] : [4, 4, 0.34]; if (!art) return (F.teile = [{ c: F.c, x: 0, y: F.mitte, w: F.w, h: F.h, ox: F.x, oy: F.y - F.mitte, ganz: true }]);
    const [nx, ny, z] = art, W = F.c.width, H = F.c.height, D = F.c.getContext("2d").getImageData(0, 0, W, H).data; let a = W, b = 0, o = H, u = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (D[(y * W + x) * 4 + 3] > 200) { a = Math.min(a, x); b = Math.max(b, x); o = Math.min(o, y); u = Math.max(u, y); }
    const P = []; for (let r = 0; r <= ny; r += 1) for (let c = 0; c <= nx; c += 1) P.push([a + (b - a) * (c + (c && c < nx ? (Math.random() - 0.5) * 2 * z : 0)) / nx, o + (u - o) * (r + (r && r < ny ? (Math.random() - 0.5) * 2 * z : 0)) / ny]);
    F.teile = []; const s = W / F.w; for (let r = 0; r < ny; r += 1) for (let c = 0; c < nx; c += 1) { const E = [P[r * (nx + 1) + c], P[r * (nx + 1) + c + 1], P[(r + 1) * (nx + 1) + c + 1], P[(r + 1) * (nx + 1) + c]], x0 = Math.floor(Math.min(...E.map((p) => p[0]))) - 1, x1 = Math.ceil(Math.max(...E.map((p) => p[0]))) + 1, y0 = Math.floor(Math.min(...E.map((p) => p[1]))) - 1, y1 = Math.ceil(Math.max(...E.map((p) => p[1]))) + 1;
      let n = 0, m = 0; for (let y = Math.max(0, y0); y < y1; y += 3) for (let x = Math.max(0, x0); x < x1; x += 3) { m += 1; if (D[(y * W + x) * 4 + 3] > 120) n += 1; } if (n < m * 0.14) continue;
      const t = leinwand(x1 - x0, y1 - y0), q = t.getContext("2d"); q.beginPath(); E.forEach((p, i) => q[i ? "lineTo" : "moveTo"](p[0] - x0, p[1] - y0)); q.closePath(); q.clip(); q.drawImage(F.c, -x0, -y0); const w = (x1 - x0) / s, h = (y1 - y0) / s, cx = (x0 + x1) / 2 / s + F.x, cy = (y0 + y1) / 2 / s + F.y; F.teile.push({ c: t, x: cx, y: cy, w, h, ox: -w / 2, oy: -h / 2 }); }
    return F.teile;
  }

  // ---------------------------------------------------------------------------
  // Scherben, Teilchen und Zahlen (nur fürs Bild, in Einheiten des Zimmers)
  // ---------------------------------------------------------------------------
  let SCHERBEN = [];
  function zerspringen(R, F, material, x, y, vx, w) {
    const T = stuecke(F, material), cs = Math.cos(w), sn = Math.sin(w); if (SCHERBEN.length > 130) for (const p of SCHERBEN.splice(0, SCHERBEN.length - 90)) liegen(p);
    for (const t of T) { const dx = t.x * cs - (t.y + 0.46) * sn, dy = t.x * sn + (t.y + 0.46) * cs; SCHERBEN.push({ R, t, x: x + dx, y: Math.min(y - 0.3 + dy * 0.5, kern.BODEN - 0.05), w, vx: t.ganz ? vx * 0.35 : dx * zufallig(5, 11) + vx * 0.25 + zufallig(-0.8, 0.8), vy: t.ganz ? -4.6 : -zufallig(2.2, 8) - Math.max(0, -dy) * 4, wd: t.ganz ? (vx > 0 ? 7 : -7) : zufallig(-15, 15), b: kern.BODEN + zufallig(-0.2, 0.24), n: 0, flach: t.ganz ? 0 : 1 }); }
  }
  const scherbeMalen = (q, p) => { q.save(); q.translate(p.x, p.y); q.rotate(p.w); q.drawImage(p.t.c, p.t.ox, p.t.oy, p.t.w, p.t.h); q.restore(); };
  function liegen(p) { const k = { ...p }; bleibt(p.R, (q) => { oval(q, k.x + 0.03, k.y + 0.06, k.t.w * 0.34, 0.035, "rgba(10,6,24,.34)"); scherbeMalen(q, k); }); }
  function scherbenTakt(dt) {
    for (let i = SCHERBEN.length - 1; i >= 0; i -= 1) { const p = SCHERBEN[i]; p.vy += 34 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; const b = p.b - (p.t.ganz ? 0.3 : p.t.h * 0.2);
      if (p.x < 0.15 || p.x > K.B - 0.15) { p.x = clamp(p.x, 0.15, K.B - 0.15); p.vx *= -0.4; }
      if (p.y > b && p.vy > 0) { p.y = b; p.n += 1; p.vy *= -0.34; p.vx *= 0.55; p.wd *= 0.4; if (p.n > 2 || p.vy > -0.9) { if (p.t.ganz) p.w = Math.round(p.w / (Math.PI / 2)) * Math.PI / 2; liegen(p); SCHERBEN.splice(i, 1); } } }
  }
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0; p.a = o.a ?? 1; p.boden = Boolean(o.boden);
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t * (o.flach ?? 1) - (o.auf || 0), (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, { ...o, w: w, wd: zufallig(-9, 9) }); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7, dauer = 0.9) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x: clamp(x, 0.7, K.B - 0.7), y, farbe, gr, t: 0, dauer }); if (ZAHLEN.length > 16) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; if (p.boden && p.y > 11.8 && p.vy > 0) { p.y = 11.8; p.vy *= -0.3; p.vx *= 0.5; } }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > ZAHLEN[i].dauer) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) { const r = p.r * Math.min(1, p.leben / p.max * 1.6); g.globalAlpha = p.a * Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f; if (p.eckig) { g.save(); g.translate(p.x, p.y); g.rotate(p.w); g.beginPath(); g.moveTo(-r, r * 0.5); g.lineTo(r, r * 0.3); g.lineTo(-r * 0.1, -r * 0.8); g.fill(); g.restore(); } else { g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); } }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  // Schrift in Bildpunkten: In winzigen Einheiten runden manche Browser die Grösse.
  function maleZahlen() {
    const d = view.dpr; g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y - weich(q.t * 1.6) * 0.9), k = q.t < 0.12 ? 0.5 + q.t * 4.6 : 1 + Math.max(0, 0.2 - q.t) * 0.6, z = q.gr * view.s; g.globalAlpha = clamp((q.dauer - q.t) * 4, 0, 1); g.font = `900 ${Math.round(z * k)}px ${schriftArt()}`; g.lineWidth = Math.max(3, z * 0.2); g.strokeStyle = "rgba(26,16,40,.8)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Was sich nur im Bild bewegt: die Katze (Landen, Nachfedern, Spur), das Tuch,
  // die Punkte im Vorrat. VORIGE: die Zimmer, aus denen sie kommt.
  const KATZE = { rechts: 1, lande: 9, dy: 0, spur: [], wild: 0, blick: [0, 0], lang: 0 }; let TUCH = [], SCHLUSS = null, zappelt = "", GLUT = [], VORIGE = []; const FEST = new WeakSet();
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), m = state.ruck > 0 ? state.ruck * state.ruck * 5 : 0; wackel = [Math.sin(state.zeit * 71) * m, Math.cos(state.zeit * 57) * m];
    hausLegen(m); maleWelt(S, f); maleVorrat(S); maleZahlen();
  }
  // Wo die Zimmer stehen: hochkant eines, quer der ganze Streifen von Rand zu Rand
  const streifen = () => (view.quer ? [0, view.cssW] : [view.ox, view.ox + K.B * view.s]);
  // Unter den Zimmern braucht es das Haus nicht – ausser es wackelt gerade.
  function hausLegen(m) {
    const d = view.dpr, W = canvas.width, H = canvas.height, [a, b] = streifen(), x0 = view.quer ? 0 : Math.ceil(a * d) + 1, y0 = Math.ceil(view.oy * d) + 1, x1 = view.quer ? W : Math.floor(b * d) - 1, y1 = Math.min(H, Math.floor((view.oy + K.H * view.s) * d) - 1); g.setTransform(1, 0, 0, 1, 0, 0);
    if (m) { g.drawImage(haus, 0, 0); return; } for (const [x, y, w, h] of [[0, 0, W, y0], [0, y0, x0, y1 - y0], [x1, y0, W - x1, y1 - y0], [0, y1, W, H - y1]]) if (w > 0 && h > 0) g.drawImage(haus, x, y, w, h, x, y, w, h);
  }
  const WEIT = K.B + MAUER;
  function maleWelt(S, f) {
    const R = S.raum, t = state.zeit, w = S.wechsel > 0 ? weich(1 - (S.wechsel - f) / (K.WECHSEL - 8)) : 1, d = view.dpr, [a, b] = streifen(); g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.beginPath(); g.rect(a, view.oy, b - a, K.H * view.s); g.clip();
    if (view.ox > (WEIT + MAUER) * view.s) { g.fillStyle = "#17122a"; g.fillRect(a, view.oy, b - a, K.H * view.s); }
    // Das Haus zieht vorbei: links, woher sie kommt, rechts im Dunkeln, was noch kommt.
    const reihe = [[VORIGE[VORIGE.length - 2] ?? (VORIGE.length === 1 ? "flur" : null), -1 - w], [VORIGE[VORIGE.length - 1] ?? "flur", -w], [R, 1 - w], [S.kommt, 2 - w]], rand = (view.ox / view.s + 0.5) / WEIT;
    for (const [Z, k] of reihe) {
      if (!Z || Math.abs(k) >= 1 + rand) continue; const x = k * WEIT, nacht = Math.min(1, Math.abs(k)); imZimmer(g, x);
      if (Z === "flur") { flurBild ||= flurMalen(); g.drawImage(flurBild, 0, 0, K.B, K.H); } else if (Z === S.kommt && !RAEUME.has(Z)) { g.fillStyle = "#17122a"; g.fillRect(0, 0, K.B, K.H); } else { g.drawImage(raumBild(Z), 0, 0, K.B, K.H); maleDinge(S, Z, f, t, Z === R); for (const p of SCHERBEN) if (p.R === Z) scherbeMalen(g, p); }
      if (nacht > 0) { g.fillStyle = `rgba(12,9,36,${0.68 * nacht})`; g.fillRect(0, 0, K.B, K.H); } g.fillStyle = "#5a4560"; g.fillRect(K.B, 0, MAUER, K.H); g.fillStyle = "#8f7488"; g.fillRect(K.B, 0, 0.05, K.H);
    }
    if (view.quer) { imZimmer(g, -w * WEIT); g.fillStyle = "#5a4560"; g.fillRect(-MAUER, 0, MAUER, K.H); }
    maleKatze(S, f, t, w); if (w >= 1) { imZimmer(g); maleTeile(); } malePunkt(S, f); g.restore();
  }
  // Alles in einem Zimmer, was nicht für immer steht. hier: das Zimmer, in dem sie ist
  function maleDinge(S, R, f, t, hier) {
    const B = hier ? zielt(S) : null, z = (q) => (B && B.direkt.includes(q.id) ? 1 : 0), zitter = (k, n) => k * Math.sin(t * 52 + n);
    for (const q of R.d) if (q.art === "zipfel" && q.z === 0) { const b = R.f[q.f]; maleTuch(g, b, q.x < b.mx); } for (const T of TUCH) if (T.R === R) maleTuch(g, T.b, T.li, weich(T.t / 0.42));
    for (const b of R.f) if (b.art === "wippe") { const k = B && B.wippt === b.nr ? 1 : 0; g.save(); g.translate(b.mx, b.y); g.rotate(schraege(b) + (k ? B.dir * 0.035 + zitter(0.008, 1) : 0)); const F = wippBild(R, b); g.drawImage(F.c, F.x, F.y, F.w, F.h); maleBolzen(g); g.restore(); }
    // Ein Schrank lehnt sich schon dorthin, wohin er kippen würde.
    const nickt = (s) => (B && B.kippt === s.nr ? (B.geht ? B.dir * 0.022 : 0) + zitter(0.006, s.nr) : s.uhr >= 0 && z(R.d[s.uhr]) ? zitter(0.009, 2) : 0), dir = B ? B.dir : 1;
    for (const s of R.s) if (s.z === 0) legeSchrank(R, s, nickt(s), dir);
    for (const q of R.d) {
      if ((q.z !== 0 && q.z !== 3) || q.art === "zipfel" || q.art === "uhr") continue; const k = z(q);
      if (q.art === "leuchter") { const a = Math.sin(t * 0.9) * 0.02 + k * Math.sin(t * 20) * 0.03; g.save(); g.translate(q.x, 0.15); g.rotate(a); strich(g, [0, 0, 0, q.y - 0.65], dunkel(MESSING, 0.1), 0.035); g.translate(-q.x, -0.15); lege(figur("krone"), q.x, q.y); g.restore(); continue; }
      let x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), w = 0; if (q.art === "kugel") { lege(figur("globus"), x + zitter(k * 0.022, 0), y - (q.x === q.bx && q.z === 0 ? 0.6 : 0.4), q.w || 0); continue; }
      const s = q.s >= 0 ? R.s[q.s] : null, b = q.z === 3 || q.f >= 0 && R.f[q.f].art === "wippe" ? R.f[q.f] : null; if (s && s.z === 0) { const n = nickt(s); if (n) { const px = dir > 0 ? s.x1 : s.x0, a = x - px, h = kern.BODEN - y; x = px + a * Math.cos(n) + h * Math.sin(n); y = kern.BODEN - (h * Math.cos(n) - a * Math.sin(n)); w = n; } } else if (b) { const n = schraege(b) || (B && B.wippt === b.nr ? B.dir * 0.035 : 0); if (!b.u && n) y += (x - b.mx) * Math.sin(n); w = n; }
      const [n, c] = artVon(R, q); lege(figur(n, c), x + zitter(k * 0.02, q.id), y, w + k * Math.sin(t * 45 + q.id * 2) * 0.045);
    }
    for (const s of R.s) if (s.z > 0 && !FEST.has(s)) legeSchrank(R, s, neigung(s, f));
    for (const q of R.d) if (q.z === 4 && q.art !== "uhr") { const [n, c] = artVon(R, q); lege(figur(n, c), lerp(q.px, q.x, f), lerp(q.py, q.y, f), neigung(R.s[q.s], f)); }
    // Was gerade fällt, ist vor allem anderen.
    for (const q of R.d) {
      if (q.z !== 1 || q.art === "uhr") continue; const x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), [n, c] = artVon(R, q); if (q.warte > 0) { lege(figur(n, c), x + Math.sin(t * 60) * 0.03, y); continue; }
      if (q.art === "kugel") { q.w = (q.w || 0) + (x - (q.wx ?? x)) / 0.39; q.wx = x; lege(figur("globus"), x, y - 0.4, q.w); continue; }
      q.w = (q.w || 0) + (q.vw ||= q.art === "leuchter" ? 0 : (q.vx >= 0 ? 1 : -1) * (0.05 + streu(q.id + q.sorte) * 0.09)) * bildK; if (q.art === "leuchter") lege(figur("krone"), x, y - 0.6, Math.sin(t * 9) * 0.1); else lege(figur(n, c), x, y, q.w, -0.46);
    }
  }
  let bildK = 1;
  // Was die Katze jetzt berührte: Es zittert schon leise, und was unter ihr kippte, neigt sich.
  function zielt(S) { if (!S.da || S.flug || S.wechsel || S.aus || S.pause || S.vorrat <= 0) return null; const [x, y] = kern.drin(ZEIGT.x, ZEIGT.y); return kern.laenge(x - S.x, y - S.y) < 0.5 ? null : kern.zielt(S, x, y); }
  function maleKatze(S, f, t, w) {
    imZimmer(g); const M = KATZE; if (M.spur.length) { g.globalCompositeOperation = "lighter"; for (const p of M.spur) { const a = Math.max(0, 1 - p.t / 0.28), v = g.createLinearGradient(p.x0, p.y0, p.x1, p.y1); v.addColorStop(0, "rgba(120,150,255,0)"); v.addColorStop(1, `rgba(150,175,255,${0.34 * a})`); const l = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1, nx = -(p.y1 - p.y0) / l * 0.3 * a, ny = (p.x1 - p.x0) / l * 0.3 * a; g.beginPath(); g.moveTo(p.x0, p.y0); g.lineTo(p.x1 + nx, p.y1 + ny); g.lineTo(p.x1 - nx, p.y1 - ny); g.closePath(); g.fillStyle = v; g.fill(); } g.globalCompositeOperation = "source-over"; }
    let x = lerp(S.px, S.x, f), y = lerp(S.py, S.y, f); const sp = M.rechts; g.save();
    if (w < 1 && S.alt) { // Von Zimmer zu Zimmer in einem einzigen grossen Satz
      y = lerp(S.ay, S.y, w) - Math.sin(w * Math.PI) * 1.5; g.translate(lerp(S.ax, S.x, w), y); g.rotate(clamp((w - 0.5) * 0.7, -0.5, 0.5)); katzeFlug(g, t, w, 1); g.restore(); return; }
    g.translate(x, y);
    if (S.flug) { const F = S.flug, a = Math.atan2(F.y1 - F.y0, F.x1 - F.x0), um = Math.cos(a) < 0 ? -1 : 1; g.rotate(a); g.scale(1, um); const k = Math.min(1, F.s / 1.2); g.scale(0.8 + 0.28 * k, 1.1 - 0.16 * k); katzeFlug(g, t, 1, um); g.restore(); return; }
    // Auf dem kippenden Schrank und dem Wippbrett reitet sie mit.
    const R = S.raum; if (S.auf >= 0 && R.s[S.auf].z === 1) g.rotate(neigung(R.s[S.auf], f) * 0.75); else if (S.auf <= -2) { const b = R.f[-2 - S.auf]; g.translate(0, K.SITZ); g.rotate(schraege(b)); g.translate(0, -K.SITZ); }
    if (M.lande < 0.09) g.translate(0, M.dy * -(1 - M.lande / 0.09)); const fe = Math.max(0, 1 - M.lande / 0.2); g.scale(sp, 1); const [bx, by] = M.blick;
    if (S.pause > 0) { g.translate(0, -Math.sin(clamp((26 - S.pause) / 12, 0, 1) * Math.PI) * 0.5); katzeSchreck(g, t, sp); } else if (S.halt !== "wand" && M.lang > 7) katzePutz(g, t, sp, M.lang > 7.5 ? 1 : 0); else if (S.halt === "wand") katzeWand(g, t, bx * sp, by, SCHLUSS ? 0 : M.wild, sp); else katzeLauer(g, t, bx * sp, by, M.wild, sp, fe, clamp(((sp > 0 ? x : K.B - x) - 0.75) / 0.6, 0, 1));
    g.restore();
  }
  // Die Punkte, die noch im Laserzeiger sind. Der, den der Finger gerade führt, fehlt schon in der Reihe.
  function maleVorrat(S) {
    const V = view.vorrat, d = view.dpr, t = state.zeit, hebt = S.da && !S.flug && S.vorrat > 0 && !S.aus && !state.demo ? 1 : 0; g.setTransform(d, 0, 0, d, 0, 0); if (view.quer) kasten(g, V.x - V.d * 4.75, V.y - V.d * 0.5, V.d * 9.5, V.d, V.d * 0.5, "rgba(14,8,26,.55)");
    for (let i = 0; i < K.MAX; i += 1) { const x = V.x + (i - 4) * V.d, G = (GLUT[i] ||= { a: i < S.vorrat ? 1 : 0, t: 9 }), a = G.a; oval(g, x, V.y, V.r * 0.6, V.r * 0.6, "rgba(10,4,18,.7)"); oval(g, x, V.y, V.r * 0.34, V.r * 0.34, "rgba(120,40,60,.5)"); if (a < 0.02) continue; const mal = i === S.vorrat - 1 && hebt ? 0.16 : S.vorrat === 1 && !S.wechsel ? 0.72 + 0.28 * Math.sin(t * 9) : 1, k = V.r * (G.t < 0.3 ? 1 + 0.9 * (1 - G.t / 0.3) : 1); hofMachen(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a * mal; g.drawImage(hof, x - k * 3, V.y - k * 3, k * 6, k * 6); g.globalCompositeOperation = "source-over"; oval(g, x, V.y, k * 0.62 * a, k * 0.62 * a, "#ff3a34"); oval(g, x, V.y, k * 0.33 * a, k * 0.33 * a, "#fff0ea"); g.globalAlpha = 1; }
  }
  // Der rote Punkt: ein heller Kern, ein Hof, grösser als die Fingerkuppe, und er flimmert wie echt.
  let hof = null; function hofMachen() { if (hof) return; hof = leinwand(160, 160); const q = hof.getContext("2d"), v = q.createRadialGradient(80, 80, 2, 80, 80, 80); v.addColorStop(0, "rgba(255,90,70,.95)"); v.addColorStop(0.1, "rgba(255,40,40,.75)"); v.addColorStop(0.3, "rgba(235,20,40,.34)"); v.addColorStop(0.55, "rgba(215,10,50,.15)"); v.addColorStop(1, "rgba(200,0,50,0)"); q.fillStyle = v; q.fillRect(0, 0, 160, 160); }
  function malePunkt(S, f) {
    // Losgelassen leuchtet er dort weiter, bis die Katze ihn hat.
    const F = S.flug; if ((!S.da && !F) || S.aus || (S.vorrat <= 0 && !F)) return; let x = S.da ? ZEIGT.x : F.x1, y = S.da ? ZEIGT.y : F.y1; if (S.da && selbst() && zeiger.da) [x, y] = zuWelt(zeiger.x, zeiger.y); x = clamp(x, 0.1, K.B - 0.1); y = clamp(y, 0.1, K.H - 0.1);
    hofMachen(); imZimmer(g); const k = Math.max(1.5, 46 / view.s) * (1 + Math.sin(state.zeit * 31) * 0.04); g.globalCompositeOperation = "lighter"; g.drawImage(hof, x - k, y - k, 2 * k, 2 * k); g.globalCompositeOperation = "source-over"; oval(g, x, y, 0.115, 0.115, "#ff3a34"); oval(g, x, y, 0.062, 0.062, "#fff0ea");
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const KLANG = { porzellan: "laserpunkt.porzellan", glas: "laserpunkt.glas", ton: "laserpunkt.ton", gips: "laserpunkt.ton", holz: "laserpunkt.holz", blech: "laserpunkt.blech", papier: "laserpunkt.papier", gummi: "laserpunkt.gummi", farbe: "laserpunkt.farbe" };
  const MAT = (q, art) => (q.art === "leuchter" ? "glas" : q.art === "kaktus" ? "ton" : DINGE[art[0]][0]);
  // Scherben, deren Fall niemand gesehen hat (vorgespult): Sie liegen schon da.
  function hinlegen(R, q) { if (!view.cssW || (q.art !== "ding" && q.art !== "leuchter" && q.art !== "kaktus")) return; const a = artVon(R, q), F = figur(a[0], a[1]), mat = MAT(q, a); for (const t of stuecke(F, mat)) liegen({ R, t, x: clamp(q.x + zufallig(-1.3, 1.3), 0.3, K.B - 0.3), y: kern.BODEN + zufallig(-0.16, 0.2) - (t.ganz ? 0.3 : 0), w: t.ganz ? Math.PI / 2 : zufallig(0, TAU) }); }
  // Ein gefallenes Möbel gehört von jetzt an zum Zimmerbild; die Scherben danach liegen darauf und davor.
  function bleibtLiegen(R, s) { if (FEST.has(s)) return; FEST.add(s); s.pt = s.t; const w = neigung(s), k = { ...s }, T = STIL[R.thema]; bleibt(R, (q) => { q.save(); q.translate(k.px, kern.BODEN); q.rotate(w); q.translate(k.dir > 0 ? -k.w : 0, 0); moebelMalen(q, k, T); q.restore(); }); }
  function aufprall(S, e) {
    const R = S.raum, q = R.d[e.id]; if (q.art === "uhr") { if (!state.stumm) { funken(q.x, q.y - 0.6, 14, 6, "#f2dca0", { eckig: true, r: 0.08, leben: 0.8, fall: 22, auf: 4, boden: true }); ton("laserpunkt.standuhr"); } return; }
    const art = artVon(R, q), F = figur(art[0], art[1]), mat = MAT(q, art), farbe = q.art === "ding" ? DINGE[art[0]][1][art[1]] : q.art === "leuchter" ? "#dfe9f6" : "#3f8a58"; if (state.stumm) { hinlegen(R, q); return; }
    if (q.art === "leuchter") F.mitte = 0; zerspringen(R, F, mat, q.x, q.y, q.vx, q.w || 0); const y = q.y - 0.1;
    funken(q.x, y, mat === "papier" ? 5 : 9, 5, hell(farbe, 0.4), { eckig: true, r: 0.07, leben: 0.75, fall: 22, auf: 4, boden: true, flach: 0.7 }); funken(q.x, y, 5, 1.6, "rgba(200,196,230,.5)", { r: 0.24, leben: 0.55, bremse: 3, flach: 0.3, auf: 0.5, a: 0.4 });
    if (mat === "farbe") { const f = farbe, x = q.x, n = q.sorte, u = Math.min(q.y, 11.5), o = u > 11; funken(x, y, 16, 7, f, { r: 0.1, leben: 0.8, fall: 20, auf: 5 }); bleibt(R, (c) => { if (o) oval(c, x, 11.78, 0.95, 0.16, f); for (let i = 0; i < 12; i += 1) { const w = -0.2 - streu(n + i) * 2.8, l = 0.5 + streu(n + i * 3) * 1.5; oval(c, x + Math.cos(w) * l, u + Math.sin(w) * l, 0.06 + streu(i + n) * 0.13, 0.06 + streu(i * 5 + n) * 0.12, f); } }); }
    if (q.y > 11) { if (mat === "glas" && art[0] === "glas") { const f = farbe, x = q.x; bleibt(R, (c) => { oval(c, x, 11.8, 0.6, 0.09, alpha(f, 0.85)); oval(c, x + 0.5, 11.74, 0.16, 0.05, alpha(f, 0.85)); }); } if (art[0] === "flasche") { const x = q.x; bleibt(R, (c) => { oval(c, x, 11.82, 0.7, 0.08, "rgba(96,20,40,.8)"); }); } }
    const k = e.k || 1; ruck(q.art === "leuchter" ? 1 : 0.32 + Math.min(0.4, k * 0.04)); ton(q.art === "leuchter" ? "laserpunkt.leuchter" : KLANG[mat], { hoehe: 0.86 + Math.min(k, 14) * 0.035, laut: 0.8 }, 26);
  }
  function ereignisse(S) {
    if (!S.ereignis.length) return; const M = KATZE, laut = !state.stumm;
    for (const e of S.ereignis) {
      const R = S.raum;
      if (e.art === "sprung") { M.start = [S.px, S.py]; M.rechts = S.rechts ? 1 : -1; M.lang = 0; const G = GLUT[e.rest]; if (G) G.t = 0; ton("laserpunkt.sprung", { hoehe: 1.25 - e.l * 0.035 }); if (laut) funken(S.px, S.py + 0.4, 4, 1.4, "#b9b4d6", { r: 0.1, leben: 0.35, a: 0.4, flach: 0.4 }); }
      if (e.art === "weg") { const q = R.d[e.id]; if (laut) funken(q.x, q.y - 0.5, 3, 3, "#f0ecff", { r: 0.05, leben: 0.3 }); if (e.was === "kugel") ton("laserpunkt.kugel"); }
      if (e.art === "landung") { M.lande = 0; M.dy = e.y; ton(e.halt === "wand" ? "laserpunkt.krallen" : "laserpunkt.landung", {}, 60); if (e.halt === "wand") { const x = S.x, y = S.y; bleibt(R, (c) => { for (const [a, b] of [[-0.42, -0.6], [0.42, -0.6], [-0.38, 0.58], [0.38, 0.58]]) for (let i = -1; i < 2; i += 1) strich(c, [x + a + i * 0.06, y + b - 0.05, x + a + i * 0.06 - 0.01, y + b + 0.22], "rgba(240,232,216,.4)", 0.02); }); } }
      if (e.art === "scherbe") { aufprall(S, e); const q = R.d[e.id]; zahl(`+${e.k}`, q.x + [0, 0.4, -0.4, 0.2][e.k % 4], Math.min(q.y, 11.4) - 0.8 - (e.k % 3) * 0.32, e.k > 7 ? "#ffd76a" : "#ffffff", 0.5 + Math.min(e.k, 14) * 0.045); }
      if (e.art === "krach") aufprall(S, e);
      if (e.art === "summe" && e.n >= 4) zahl(String(e.punkte), K.B / 2, 7.4, "#ffd76a", 1.1 + Math.min(1.1, e.n * 0.07), 1.25);
      if (e.art === "tuch") { const q = R.d[e.id], b = R.f[e.f]; TUCH.push({ R, b, li: q.x < b.mx, t: 0 }); ton("laserpunkt.tuch"); }
      if (e.art === "kippt") ton("laserpunkt.knarren", { hoehe: e.was === "uhr" ? 1.25 : 1 }, 90); if (e.art === "wackelt") ton("laserpunkt.landung", { hoehe: 0.8 }); if (e.art === "wippt") ton("laserpunkt.wippe", {}, 80); if (e.art === "poltert") { ton("laserpunkt.poltern", {}, 60); ruck(0.2); }
      if (e.art === "gefallen") {
        const s = R.s[e.s]; bleibtLiegen(R, s); if (laut) { if (e.was !== "uhr") ton("laserpunkt.schrank", {}, 60); ruck(e.was === "uhr" ? 0.7 : 1.05); const [x1, y1] = kern.gekippt(s, s.dir > 0 ? s.x1 : s.x0, s.y); for (let i = 0; i <= 9; i += 1) { const u = i / 9, x = lerp(s.px, x1, u), y = lerp(kern.BODEN, y1, u); funken(x, y, 3, 2.4, "rgba(214,204,226,.55)", { r: 0.34, leben: 0.9, bremse: 2.6, flach: 0.4, auf: 0.9, a: 0.45 }); } }
      }
      if (e.art === "miau") { ton("laserpunkt.miau"); ruck(0.3); }
      if (e.art === "zimmer") { M.lande = 9; M.lang = 0; M.spur.length = 0; M.rechts = S.rechts ? 1 : -1; TUCH = TUCH.filter((T) => T.R === S.alt); VORIGE.push(S.alt); if (VORIGE.length > 2) VORIGE.shift(); for (const p of TEILE) p.leben = 0; ton("laserpunkt.zimmer"); }
      if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Wo der Punkt im Bild ist: unter dem eigenen Finger sofort; beim Zuschauen gleitet er nach,
  // denn aufgezeichnet wird er unterwegs nur ab und zu (handLesen).
  const ZEIGT = { x: 5, y: 6, da: false }, selbst = () => state.phase === "spiel" && !state.autopilot;
  function augeTakt(S, dt) { const k = selbst() || !ZEIGT.da ? 1 : Math.min(1, dt * 16); let x = S.zx, y = S.zy; if (selbst() && zeiger.da) [x, y] = zuWelt(zeiger.x, zeiger.y); ZEIGT.x = lerp(ZEIGT.x, x, k); ZEIGT.y = lerp(ZEIGT.y, y, k); ZEIGT.da = S.da; }
  // Was sich nur im Bild rührt
  function bildTakt(dt) {
    const S = lauf(); if (!S) return; const M = KATZE, t = state.zeit; augeTakt(S, dt); bildK = Math.min(3, dt * 60); M.lande += dt; scherbenTakt(dt); for (let i = TUCH.length - 1; i >= 0; i -= 1) { TUCH[i].t += dt; if (TUCH[i].t > 0.42) TUCH.splice(i, 1); } if (SCHLUSS) SCHLUSS.t += dt;
    // Die Punkte im Vorrat: Neue springen einer nach dem anderen hinein, verbrauchte verglühen.
    for (let i = 0; i < K.MAX; i += 1) { const G = (GLUT[i] ||= { a: i < S.vorrat ? 1 : 0, t: 9 }); G.t += dt; if (i < S.vorrat && G.a < 1) { if (G.a <= 0) { if (i && GLUT[i - 1].a < 0.6) continue; G.t = 0; ton("laserpunkt.klick", { hoehe: 0.86 + i * 0.045 }, 40); } G.a = Math.min(1, G.a + dt * 7); } else if (i >= S.vorrat && G.a > 0) G.a = Math.max(0, G.a - dt * 5); }
    if (S.flug) { const l = M.spur[M.spur.length - 1]; if (l && l.J === S.flug.J) { l.x1 = S.x; l.y1 = S.y; } else M.spur.push({ J: S.flug.J, x0: S.flug.x0, y0: S.flug.y0, x1: S.x, y1: S.y, t: 0 }); } for (const p of M.spur) if (!S.flug || p.J !== S.flug.J) { if (!p.fertig) { p.fertig = true; if (M.lande < 0.05) { p.x1 = S.px; p.y1 = S.py - M.dy; } } p.t += dt; } while (M.spur.length && M.spur[0].t > 0.28) M.spur.shift();
    // Der Blick folgt dem Punkt ohne Verzug; ohne Punkt schaut sie dorthin, wo er zuletzt war.
    const da = S.da && !S.aus, dx = ZEIGT.x - S.x, dy = ZEIGT.y - S.y + 0.2, l = Math.hypot(dx, dy) || 1, z = S.wechsel > 0 ? [0.6 * M.rechts, 0] : SCHLUSS ? [0.25 * M.rechts, 0.1] : [clamp(dx / Math.max(1.4, l), -1, 1), clamp(dy / Math.max(1.4, l), -1, 1)]; if (da) M.blick = z; else { const k = Math.min(1, dt * 7); M.blick = [lerp(M.blick[0], z[0] * 0.7 + Math.sin(t * 0.9) * 0.2, k), lerp(M.blick[1], z[1] * 0.6, k)]; }
    if (!S.flug && Math.abs(M.blick[0]) > 0.14 && !S.pause && !SCHLUSS) M.rechts = M.blick[0] > 0 ? 1 : -1; if (S.flug) M.rechts = S.rechts ? 1 : -1;
    // Solange der Punkt zu sehen ist, duckt sie sich und wackelt immer mehr. Ohne ihn wird ihr bald langweilig.
    if (da) { M.wild = Math.min(1, Math.max(M.wild, 0.25) + dt * 0.35); M.lang = 0; } else { M.wild = Math.max(0, M.wild - dt * 1.5); M.lang = S.flug || S.wechsel || kern.unruhig(S) ? 0 : M.lang + dt * (SCHLUSS ? 12 : 1); }
    // Was gleich getroffen würde, klirrt leise, sobald etwas dazukommt.
    const B = S === state.S && state.phase === "spiel" ? zielt(S) : null, m = B ? `${B.direkt.join()}|${B.kippt}|${B.wippt}` : ""; if (m && m !== zappelt && B.direkt.length) ton("laserpunkt.klirr", { hoehe: 0.9 + Math.min(8, B.direkt.length) * 0.05 }, 70); zappelt = m;
    // Das nächste Zimmer wird gemalt, solange hier noch Ruhe ist.
    if (S.kommt && !RAEUME.has(S.kommt) && !S.flug && !S.wechsel && !SCHERBEN.length && view.cssW && !state.stumm && state.zeit > 0.15) { raumBild(S.kommt); for (const s of S.kommt.s) schrankBild(S.kommt, s); }
  }
  // Der Lauf ist aus: Die Welt steht still, der letzte Punkt verglüht, und sie
  // putzt sich die Pfote. So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 1.7;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund; if (e.grund !== "zeit") { SCHLUSS = { t: 0, grund: e.grund }; ton("laserpunkt.leer"); }
    allesLos();
    if (state.stumm) return;
    kulissenAus();
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Finger: aufsetzen zeigt den Punkt, loslassen springt. Jeder Finger für sich: So
  // kann man auch mit zwei Daumen tippen, und kein Loslassen geht verloren (los).
  // Maus: Sie führt den Punkt immer, ein Klick springt sofort. Tasten: Pfeile
  // führen den Punkt, Leertaste oder Eingabe springt.
  const FINGER = new Map(), zeiger = { da: false, x: 0, y: 0, maus: false, los: [], nr: 0 }, TASTEN = new Set();
  const allesLos = () => { FINGER.clear(); TASTEN.clear(); zeiger.da = false; zeiger.los.length = 0; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const springt = (x, y) => { if (zeiger.los.length < 3) zeiger.los.push([x, y]); };
  const zeige = (x, y) => { zeiger.da = true; zeiger.x = x; zeiger.y = y; };
  function fingerAn(id, x, y, { maus = false, start = false } = {}) { zeige(x, y); zeiger.maus = maus; if (maus) { if (!start) springt(x, y); return; } FINGER.set(id, { x, y, x0: x, y0: y, t: performance.now(), start, weg: [] }); }
  function fingerZug(id, x, y, maus = false) { if (maus) { zeiger.maus = true; zeige(x, y); return; } const F = FINGER.get(id); if (!F) return; F.weg.push([performance.now(), F.x, F.y]); if (F.weg.length > 12) F.weg.shift(); F.x = x; F.y = y; zeige(x, y); }
  // Beim Abheben rollt die Fingerkuppe noch ein wenig: Es gilt, wo sie kurz davor war, wenn sie schon stand.
  function fingerAus(id, weg = false) {
    const F = FINGER.get(id); if (!F) return; FINGER.delete(id); let { x, y } = F; const ms = performance.now(); const q = F.weg.find((p) => p[0] > ms - 70); if (q && Math.hypot(q[1] - x, q[2] - y) < 14) { x = q[1]; y = q[2]; }
    // Der Tipp, der die Runde startet, springt noch nicht – ausser man hat schon gezielt.
    if (!weg && !(F.start && ms - F.t < 350 && Math.hypot(x - F.x0, y - F.y0) < 24)) springt(x, y); if (!FINGER.size) zeiger.da = false; else { const r = [...FINGER.values()].pop(); zeige(r.x, r.y); }
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const maus = event.pointerType === "mouse";
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event), { maus, start: true }); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event), { maus });
  });
  window.addEventListener("pointermove", (event) => { if (state.phase === "spiel" && !state.endet) fingerZug(event.pointerId, ...ortIm(event), event.pointerType === "mouse"); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId, true));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const PFEILE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const taste = event.code;
    if (state.phase === "spiel" && !state.endet && PFEILE[taste]) { event.preventDefault(); if (!TASTEN.size) tastenZeit = 0; TASTEN.add(taste); if (!zeiger.da) { const S = state.S; zeige(...zuBild(S.x, S.y)); } return; }
    if (event.repeat || (taste !== "Space" && taste !== "Enter")) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); } else if (state.phase === "spiel" && !state.endet && zeiger.da) { event.preventDefault(); springt(zeiger.x, zeiger.y); }
  });
  document.addEventListener("keyup", (event) => TASTEN.delete(event.code));
  let tastenZeit = 0; function tastenTakt(dt) { if (!TASTEN.size) return; tastenZeit += dt; let x = 0, y = 0; for (const q of TASTEN) { x += PFEILE[q]?.[0] || 0; y += PFEILE[q]?.[1] || 0; } const l = Math.hypot(x, y) || 1, v = view.s * (4 + Math.min(1, tastenZeit * 3) * 9) * dt, [x0, y0] = zuBild(0.2, 0.2), [x1, y1] = zuBild(K.B - 0.2, kern.BODEN); zeige(clamp(zeiger.x + x / l * v, x0, x1), clamp(zeiger.y + y / l * v, y0, y1)); }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 0, c: 0 };
  // a, b: wo der Punkt ist (mal FEIN); c: 1, solange er zu sehen ist, plus 2 × Zahl der
  // Sprünge (modulo 4). Je Probe höchstens ein Sprung, der nächste wartet 33 ms.
  // Genau zählt der Ort nur beim Sprung. Unterwegs steht er bloss fürs Zuschauen da: ab und
  // zu, auf Fünftel gerundet, und je länger die Runde, desto seltener – sonst hätte ein
  // langer, überlegter Lauf in der Aufzeichnung keinen Platz.
  let spar = 0;
  function handLesen(H) {
    const L = zeiger.los.shift(), vor = H.c % 2, an = zeiger.da ? 1 : 0; if (L) zeiger.nr = (zeiger.nr + 1) % 4; H.c = zeiger.nr * 2 + an; spar += 1;
    if (L) { const [x, y] = zuWelt(...L); H.a = Math.round(clamp(x, 0, K.B) * K.FEIN); H.b = Math.round(clamp(y, 0, K.H) * K.FEIN); spar = 0; return; }
    if (!an || (vor && spar < 5 + state.S.tick / 1800)) return; const [x, y] = zuWelt(zeiger.x, zeiger.y), a = Math.round(clamp(x, 0, K.B) * 5) * K.FEIN / 5, b = Math.round(clamp(y, 0, K.H) * 5) * K.FEIN / 5; if (!vor || Math.abs(a - H.a) + Math.abs(b - H.b) >= 20) { H.a = a; H.b = b; spar = 0; }
  }
  const probe = { a: 0, b: 0, c: 0 };
  // Aufgezeichnet wird am Ende der zwei Schritte: c mal 2, dazu 1, wenn hier Schluss war.
  function meldeHand(aus) { probe.a = hand.a; probe.b = hand.b; probe.c = hand.c * 2 + (aus ? 1 : 0); gegner?.takt(state.punkte, probe); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * 1000 / K.TAKT_MS, 14);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1;
      if (S.tick % K.EIN === 0) { if (state.autopilot) { const H = kern.pilot(S, state.autopilot); hand.a = H.a; hand.b = H.b; hand.c = H.c; } else handLesen(hand); }
      kern.schritt(S, hand); nachSchritt(S);
      if (S.aus || S.tick % K.EIN === 0) { state.ms = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(S.aus); }
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei Läufe, in denen gleich grosse Ketten kommen, still vorgespult: Zu sehen ist er erst,
  // wenn demoDa zutrifft.
  // [Saat, ab welchem Zimmer]
  const DEMO_SAATEN = [[125, 6], [109, 4], [55, 2]], DEMO_S = 30, demoDa = (S, nr) => S.nr >= nr && !S.wechsel && S.spruenge > S.imZimmer && S.sprung.size === 0 && kern.rest(S.raum) > 2 && !S.leer && !S.flug && !kern.unruhig(S);
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const [saat, ab] = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "koenner", saat }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S, ab); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang() {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; SCHERBEN = []; TUCH = []; SCHLUSS = null; zappelt = ""; GLUT = []; VORIGE = []; const S = lauf(), M = KATZE; M.spur.length = 0; M.lande = 9; M.wild = 0; M.lang = 0; M.rechts = S?.rechts === false ? -1 : 1; M.blick = [0.6 * M.rechts, 0]; if (S && !ABFALL.has(S.raum)) { for (const s of S.raum.s) if (s.z === 2) bleibtLiegen(S.raum, s); for (const q of S.raum.d) if (q.z === 2) hinlegen(S.raum, q); }
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    if (state.phase === "spiel" && !state.endet) tastenTakt(dt); teileTakt(dt); bildTakt(dt);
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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false }); zeiger.nr = 0;
    hand.a = hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt lsp-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const MAUS = Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches);
  const PROMPT = `Zeig und ${MAUS ? "klick" : "lass los"}: Die Katze springt hin und fegt alles weg. Räum jedes Zimmer mit möglichst wenigen Laserpunkten leer.`;
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", punkte: "Kein Laserpunkt mehr" };
  // Wie die Zahl zustande kam: kleine, mittlere und grosse Sprünge
  function rechnung(S) {
    const z = [["Sprünge mit 1 bis 3", "klein"], ["Sprünge mit 4 bis 7", "mittel"], ["Sprünge mit 8 und mehr", "gross"]].filter(([, k]) => S.gross[k]).map(([was, k]) => ({ was, mal: String(S.gross[k][0]), punkte: S.gross[k][1] }));
    return z.length > 1 && z.reduce((n, q) => n + q.punkte, 0) === S.punkte ? z : null;
  }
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
      rechnung: rechnung(S),
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Laserpunkt", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "laserCat", fassung: "h2", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "laserCat", host, art: "tempo", fassung: "h2", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: die ersten Zimmer mit allem, was darin steht – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < Math.min(10, n); i += 1) { const R = S.raum; l.push(`${R.thema}${R.spiegel ? "'" : ""}:${R.d.map((q) => `${q.art[0]}${q.x.toFixed(2)},${q.y.toFixed(2)},${q.sorte}`).join(" ")}`); S.alt = null; S.nr += 1; S.raum = S.kommt; S.kommt = kern.zimmer(S, S.nr + 1); } return l.join(" | "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLaserpunkt = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, zeiger, zuBild, zuWelt, anfang, schluss, rechnung, raumBild, zielt, ZEIGT, bildTakt, DEMO_SAATEN, demoDa,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
