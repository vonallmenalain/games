/*
 * laserpunkt.js – Laserpunkt
 * ---------------------------------------------------------------------------
 * Nachts in der Wohnung: Der Finger führt den roten Punkt, und die Katze
 * lässt ihn nicht aus den Augen. Lässt man los (am Computer: klickt man),
 * springt sie schnurgerade hin und fegt alles weg, was ihre Bahn berührt.
 *
 * Ein Sprung ist einmal Lärm, egal ob eine Vase herunterfällt oder sieben.
 * Jeder laute Sprung vertreibt ein Schaf aus dem Traum nebenan; ist keines
 * mehr da, wacht dort jemand auf. Punkte: das erste Ding eines Sprungs zählt 1,
 * das zweite 2, das dritte 3 … – sieben auf einmal sind also 28.
 *
 * Ist das Zimmer leer, geht es ins nächste, und neue Schafe springen in den
 * Traum: so viele, wie ein guter Spieler für das Zimmer braucht (par), am
 * Anfang ein paar mehr, später weniger (ZUGABE). Übrige Schafe bleiben.
 * Sprünge ins Leere sind still, kosten aber Geduld: Wartet die Katze zu lange,
 * springt sie von selbst – auf den Punkt, wenn dort etwas zu holen ist, sonst
 * auf das nächste beste Ding.
 *
 * Jedes der acht Zimmer bringt etwas mit, das die Rechnung ändert: das
 * Tischtuch (am Zipfel kommt alles mit), den Globus (er rollt das Brett leer),
 * den Hund (den darf man nicht wecken), den Saugroboter (er fährt eine Vase
 * spazieren), den Leuchter (er reisst mit, was unter ihm steht), den Kaktus
 * (da ist der Sprung zu Ende) und den Wecker. Danach kommt alles gemischt.
 * Die Zimmer sind von Hand entworfen (KARTEN), gespiegelt wird gewürfelt.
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
    const K = { TAKT_MS, EIN, B: 10, H: 12, FEIN: 50, X0: 0.95, SP: 1.35, V: 46, DICK: 0.3, DING: 0.42, MITTE: 0.46, SITZ: 0.52, G: 36, MAX: 9, START: 6, WECHSEL: 58, SPALTEN: 7 };
    const REIHE = [1.95, 3.85, 5.75, 7.65, 9.55, 11.7], BODEN = REIHE[5];
    const spalte = (i) => K.X0 + i * K.SP;

    // Die Zimmer: sechs Reihen, sieben Spalten. o Ding, _ leeres Brett, t Ding
    // auf dem gedeckten Tisch (am linken Ende hängt der Zipfel), G Globus,
    // K Kaktus, W Wecker, L Leuchter an der Decke, H Hund, R Saugroboter mit
    // einem Ding (er fährt, so weit die Striche reichen). Reihe 4 sind Möbel,
    // Reihe 5 ist der Boden.
    const THEMEN = ["stube", "kueche", "porzellan", "studier", "bad", "musik", "atelier", "dach"];
    const KARTEN = {
      stube: ["......./....ooo/......./.oooo../......./.......", "......./..oooo./......./......./.ooo.../......."],
      kueche: ["......./.oooo../......./.....oo/.tttt../.......", "....oo./o....../.oo..../......./..tttt./o......", "..o.o../......./.o...o./......./..ttt../o......"],
      studier: ["......./.Goooo./......./o...oo./.o...../..o....", "ooG..../......./...oo../......./.oooo../.......", "....ooG/.o...../......./..o.oo./......./...o..."],
      porzellan: [".ooo.../.ooo.../.ooo.../......./....oo./.Hh....", "...oooo/...oooo/......./.oo..../oo...../....Hh.", "ooo..../......./ooo.oo./....oo./......./.Hh..oo"],
      bad: ["......./.oo.oo./......./oo...oo/......./--R----", ".o...o./......./..ooo../......./.o...o./..-R-..", "....ooo/..o..../......./.o...../....oo./R---..."],
      musik: ["...L.../oo...oo/..ooo../......./..ooo../.......", ".L...../....ooo/.oo..../....oo./.oo..../......o", "....L../oo...../...ooo./o....../...oooo/......."],
      atelier: ["......./ooKoo../......./...oo../.o....o/..o....", "..ooo../......./oK.oo../......./..ooKo./o......", "o.....o/.oo.oo./...K.../.oo.oo./......./......."],
      dach: [".ooo.../......o/..oWo../.....oo/.ooo.../.......", "o...ooo/.o...../..oW.../...o.oo/....o../o......", "ooo..../....oWo/oo...../...ooo./......./.o...oo"],
    };
    // Ab dem neunten Zimmer: alles gemischt, und enger.
    const SPAET = [
      "ooo.Goo/......./oWo.ooo/......./.tttt../.....R-", ".L..ooo/....ooo/.oo.ooo/......./.oo.oK./o......", "oooo.../....Koo/oooo.../.....oo/..tttt./Hh.....",
      "o.o.o.o/.o.W.o./o.o.o.o/.o...o./o.o.o.o/.......", "..L..../o....oo/.ooo.../.....Ko/.ooo..o/....Hh.", "Gooo.oo/......./..oW.oo/oo...../...tttt/R--....",
      "ooo.ooo/ooo.ooo/...K.../.oo.oo./......./o-R-..o", "o.....o/oo...oo/.oo.oo./..oKo../...o.../Hh...oo", ".....L./ooo..../...oooo/.W...../o.ooooo/.......", "oo.oo.o/......./.oGoo../.....o./ooo.K.o/.......",
    ];
    // Wie viele Schafe ein Zimmer über das Nötige hinaus bringt, und wie viele
    // Sekunden die Katze höchstens wartet.
    const ZUGABE = [0, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, -1, -1, -1, -2], GEDULD = [5.6, 5.4, 5.1, 4.8, 4.5, 4.2, 4, 3.8, 3.6, 3.4, 3.2, 3, 2.8, 2.6, 2.4];
    const aus = (l, i) => l[Math.min(i, l.length - 1)];
    const geduldZu = (nr) => Math.round(aus(GEDULD, nr) * HZ);

    // Ein Zimmer aus seiner Karte. d: alles, was die Katze berühren kann.
    // z: 0 steht, 1 in Bewegung, 2 weg. zaehlt: muss weg, damit das Zimmer leer ist.
    function bauen(karte, thema, spiegel, z) {
      const M = karte.split("/").map((r) => (spiegel ? [...r].reverse().join("") : r)), R = { karte, thema, spiegel, bretter: [], d: [], robo: null, par: 0 };
      const ding = (art, x, y, o = {}) => { const q = { id: R.d.length, art, x, y, px: x, py: y, r: K.DING, m: K.MITTE, z: 0, zaehlt: art === "ding", vx: 0, vy: 0, spr: 0, warte: 0, brett: -1, sorte: Math.floor(z() * 1000), ...o }; R.d.push(q); return q; };
      for (let r = 0; r < 6; r += 1) {
        const Z = M[r]; let i = 0;
        while (i < K.SPALTEN) {
          const c = Z[i];
          if (r === 5) {
            if (c === "o") ding("ding", spalte(i), BODEN, { brett: -2 });
            if (c === "H") ding("hund", spalte(i) + (spiegel ? -0.5 : 0.5) * K.SP, BODEN, { r: 0.62, m: 0.42, zaehlt: false });
            if (c === "R") { let a = i, b = i; while (a > 0 && Z[a - 1] === "-") a -= 1; while (b < K.SPALTEN - 1 && Z[b + 1] === "-") b += 1; R.robo = { x: spalte(i), px: spalte(i), a: spalte(a) - 0.2, b: spalte(b) + 0.2, v: z() < 0.5 ? 1 : -1, id: ding("ding", spalte(i), BODEN - 0.36, { brett: -3 }).id }; }
            i += 1; continue;
          }
          if (c === ".") { i += 1; continue; }
          if (c === "L") { ding("leuchter", spalte(i), 1.75, { r: 0.62, m: 0, zaehlt: false }); i += 1; continue; }
          let e = i; while (e + 1 < K.SPALTEN && Z[e + 1] !== "." && Z[e + 1] !== "L") e += 1;
          const schrank = r < 4 && [M[r - 1], M[r + 1]].some((q, k) => q && !(k === 1 && r === 3) && !(k === 0 && r === 0) && q.slice(i, e + 1).split("").every((u) => u === "o") && (i === 0 || q[i - 1] === ".") && (e === K.SPALTEN - 1 || q[e + 1] === "."));
          const y = REIHE[r] + (r === 4 || schrank ? 0 : (z() * 2 - 1) * 0.16), tuch = Z.slice(i, e + 1).includes("t"), b = { nr: R.bretter.length, reihe: r, von: i, bis: e, x0: spalte(i) - 0.62, x1: spalte(e) + 0.62, y, moebel: r === 4, tuch, schrank };
          R.bretter.push(b);
          for (let k = i; k <= e; k += 1) { const u = Z[k], x = spalte(k) + (z() * 2 - 1) * 0.09; if (u === "o" || u === "t") ding("ding", x, y, { brett: b.nr }); else if (u === "G") ding("globus", x, y, { brett: b.nr, zaehlt: true }); else if (u === "K") ding("kaktus", spalte(k), y, { brett: b.nr, zaehlt: false }); else if (u === "W") ding("wecker", spalte(k), y, { brett: b.nr, zaehlt: false, r: 0.36, m: 0.4 }); }
          if (tuch) { const li = !spiegel; ding("zipfel", li ? b.x0 + 0.12 : b.x1 - 0.12, y + 1.45, { r: 0.4, m: 0.45, brett: b.nr, zaehlt: false }); }
          i = e + 1;
        }
      }
      R.par = par(R); return R;
    }

    // Was eine gerade Bahn berührt (Katze halb so dick wie DICK). m: Maske der
    // Dinge, die herunterkommen, mit allem, was mitgerissen wird; direkt: alles,
    // was sie selbst berührt; halt: wo sie endet; gefahr: id von Hund oder Wecker.
    function streif(q, x0, y0, x1, y1) {
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, cy = q.y - q.m, t = l2 > 0 ? clamp(((q.x - x0) * dx + (cy - y0) * dy) / l2, 0, 1) : 0;
      const a = x0 + dx * t - q.x, b = y0 + dy * t - cy, R = q.r + K.DICK; return a * a + b * b <= R * R ? t : -1;
    }
    function bahn(R, x0, y0, x1, y1) {
      let halt = 1, gefahr = -1, stachel = false; const T = [];
      for (const q of R.d) { if (q.z !== 0) continue; const t = streif(q, x0, y0, x1, y1); if (t < 0) continue; T.push([t, q]); if ((q.art === "hund" || q.art === "wecker") && t < halt) { halt = t; gefahr = q.id; stachel = false; } else if (q.art === "kaktus" && t < halt) { halt = t; gefahr = -1; stachel = true; } }
      let m = 0, direkt = 0; const mit = (q) => { if (q.z === 0 && q.zaehlt) m |= 1 << q.id; }, rechts = x1 >= x0;
      for (const [t, q] of T) {
        if (t > halt) continue; direkt |= 1 << q.id; if (q.zaehlt) mit(q);
        if (q.art === "zipfel") for (const o of R.d) if (o.brett === q.brett) mit(o);
        if (q.art === "leuchter") for (const o of R.d) if (o.x > q.x - 1.5 && o.x < q.x + 1.5 && o.y > q.y) mit(o);
        if (q.art === "globus") for (const o of R.d) if (o.brett === q.brett && (rechts ? o.x > q.x : o.x < q.x)) mit(o);
      }
      return { m, direkt, halt, gefahr, stachel };
    }
    const zahl = (m) => { let n = 0; while (m) { m &= m - 1; n += 1; } return n; };
    const voll = (R) => { let m = 0; for (const q of R.d) if (q.zaehlt && q.z === 0) m |= 1 << q.id; return m; };
    const drin = (x, y) => [clamp(x, 0.7, K.B - 0.7), clamp(y, 0.55, BODEN - 0.3)];
    // Alle Bahnen von einem Ding über ein zweites, mit etwas Spiel neben der Mitte.
    function linien(R, L) {
      const aus2 = []; const spiel = [0, -0.42, 0.42];
      for (let i = 0; i < L.length; i += 1) for (let j = i; j < L.length; j += 1) {
        const p = L[i], q = L[j], ay = p.y - p.m, by = q.y - q.m; let dx = q.x - p.x, dy = by - ay, l = laenge(dx, dy); if (i === j) { dx = 1; dy = 0; l = 1; } dx /= l; dy /= l;
        for (const a of spiel) for (const b of spiel) for (const e of [1, 0.25]) { const [x0, y0] = drin(p.x - dy * a - dx * e, ay + dx * a - dy * e), [x1, y1] = drin(q.x - dy * b + dx * e, by + dx * b + dy * e), w = bahn(R, x0, y0, x1, y1); if (w.m && w.gefahr < 0 && !w.stachel) aus2.push({ x0, y0, x1, y1, m: w.m, n: zahl(w.m) }); }
      }
      return aus2.sort((a, b) => b.n - a.n);
    }
    // Mit wie wenigen Bahnen alles wegkommt: gierig, von den besten Anfängen aus.
    function decken(R, B, breit = 14) {
      const alles = voll(R); let best = null, l0 = 0;
      for (const a of B) { if (l0 >= breit) break; l0 += 1; let rest = alles & ~a.m; const W = [a]; while (rest) { let g = null, n = 0; for (const b of B) { if (b.n <= n) break; const k = zahl(b.m & rest); if (k > n) { n = k; g = b; } } if (!g) return best; W.push(g); rest &= ~g.m; if (best && W.length >= best.length) break; } if (!rest && (!best || W.length < best.length)) best = W; }
      return best;
    }
    function par(R) { const B = linien(R, R.d.filter((q) => q.z === 0 && (q.zaehlt || q.art === "zipfel" || q.art === "leuchter"))); return (decken(R, B, 24) || []).length; }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    // Das nächste Zimmer: zuerst der Reihe nach, dann gemischt, nie zweimal
    // hintereinander dieselbe Karte oder dieselbe Tapete.
    function zimmer(S, nr) {
      const w = S.z, spiegel = w() < 0.5; if (nr < THEMEN.length) { const th = THEMEN[nr], l = KARTEN[th]; return bauen(l[Math.floor(w() * l.length)], th, spiegel, w); }
      if (!S.stapel.length) S.stapel = SPAET.map((_, i) => i); const i = Math.floor(w() * S.stapel.length), [k] = S.stapel.splice(i, 1); let th = THEMEN[Math.floor(w() * 8)]; if (th === S.raum.thema) th = THEMEN[(THEMEN.indexOf(th) + 3) % 8];
      return bauen(SPAET[k], th, spiegel, w);
    }
    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], stapel: [], raum: null, kommt: null, alt: null, nr: 0,
        // Die Katze: Mitte, vorige Lage, worauf sie ist, wohin sie schaut
        x: 0, y: 0, px: 0, py: 0, halt: "boden", rechts: true, flug: null, pause: 0,
        // Der Punkt
        zx: 5, zy: 6, pzx: 5, pzy: 6, da: false, zahl: 0, wunsch: [],
        schafe: K.START, geduld: 0, voll: 0, leer: 0, wechsel: 0, wach: 0, wachGrund: "",
        spr: 0, sprung: new Map(), spruenge: 0, laut: 0, meiste: 0, gross: {}, zimmer: 0, scherben: 0,
      };
      S.raum = zimmer(S, 0); S.kommt = zimmer(S, 1); eintreten(S); S.px = S.x; S.py = S.y; return S;
    }
    function eintreten(S) { const sp = S.raum.spiegel, frei = (x) => !S.raum.d.some((q) => q.y > BODEN - 0.5 && Math.abs(q.x - x) < q.r + 0.55); S.x = sp ? K.B - 0.95 : 0.95; for (let i = 0; i < 60 && !frei(S.x); i += 1) S.x += sp ? -0.14 : 0.14; S.y = BODEN - K.SITZ; S.halt = "boden"; S.rechts = !sp; S.flug = null; S.pause = 0; S.wunsch.length = 0; S.voll = S.geduld = geduldZu(S.nr); }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }
    function wecken(S, grund) { if (S.wach) return; S.wach = S.tick; S.wachGrund = grund; S.wunsch.length = 0; S.ereignis.push({ art: "wach", grund }); }

    // Einmal Lärm je Sprung: Ein Schaf läuft davon.
    function laerm(S, J) { if (J.laut) return; J.laut = true; S.laut += 1; if (S.wach) return; S.schafe -= 1; S.ereignis.push({ art: "schaf", rest: S.schafe }); if (S.schafe <= 0) wecken(S, "laerm"); }
    // Ein Ding kommt ins Rutschen. vx, vy: der Stoss.
    function stoss(S, q, J, vx, vy, warte = 0) { if (q.z !== 0) return; q.z = 1; q.spr = J.id; q.warte = warte; q.vx = vx; q.vy = vy; if (q.zaehlt) { J.n += 1; J.offen += 1; } S.ereignis.push({ art: "weg", id: q.id, was: q.art, spr: J.id }); }
    function getroffen(S, q, J, dx, dy) {
      if (J.erst === 0) { J.erst = S.tick; S.geduld = S.voll; }
      const R = S.raum, sx = dx >= 0 ? 1 : -1;
      if (q.art === "hund" || q.art === "wecker") { S.ereignis.push({ art: q.art, id: q.id }); wecken(S, q.art); return true; }
      if (q.art === "kaktus") { S.ereignis.push({ art: "miau", id: q.id }); laerm(S, J); S.pause = 26; return true; }
      if (q.art === "zipfel") { q.z = 2; S.ereignis.push({ art: "tuch", id: q.id, brett: q.brett }); for (const o of R.d) if (o.brett === q.brett && o.z === 0) stoss(S, o, J, (q.x < o.x ? -1 : 1) * 3.2, -1.5, Math.round(Math.abs(o.x - q.x) * 2.5)); return false; }
      if (q.art === "leuchter") { stoss(S, q, J, 0, 0); return false; }
      if (q.art === "globus") { stoss(S, q, J, sx * 10, 0); return false; }
      const l = laenge(dx, dy) || 1; stoss(S, q, J, dx / l * 8.5 + (q.id % 3 - 1) * 0.7, dy / l * 5 - 4.2); return false;
    }

    // Loslassen: Sie springt, sofort. Ist sie noch unterwegs, gleich danach.
    function springen(S, x, y, selbst = false) {
      const [zx, zy] = drin(x, y), l = laenge(zx - S.x, zy - S.y); if (l < 0.5) return;
      S.spr += 1; S.spruenge += 1; const J = { id: S.spr, n: 0, k: 0, offen: 0, laut: false, erst: 0, punkte: 0, da: false }; S.sprung.set(J.id, J);
      S.flug = { x0: S.x, y0: S.y, x1: zx, y1: zy, l, s: 0, J, selbst }; if (Math.abs(zx - S.x) > 0.05) S.rechts = zx > S.x; S.ereignis.push({ art: "sprung", selbst, l });
    }
    // Wo sie landet: auf dem, was gleich darunter ist, sonst krallt sie sich an die Tapete.
    function landen(S) {
      const R = S.raum, y0 = S.y; S.flug = null; let y = 99, halt = "wand"; if (S.y > BODEN - 1.2) { y = BODEN; halt = "boden"; }
      for (const b of R.bretter) if (S.x > b.x0 - 0.15 && S.x < b.x1 + 0.15 && b.y > S.y - 0.15 && b.y < S.y + 1.15 && b.y < y) { y = b.y; halt = "brett"; }
      if (halt === "boden" && R.robo && Math.abs(S.x - R.robo.x) < 0.75 && R.d[R.robo.id].z !== 0) halt = "robo";
      if (halt !== "wand") { const ny = y - K.SITZ - (halt === "robo" ? 0.36 : 0); if (R.d.some((q) => q.z === 0 && laenge(q.x - S.x, q.y - q.m - ny) < q.r + 0.33 && laenge(q.x - S.x, q.y - q.m - S.y) >= q.r + 0.3)) halt = "wand"; else S.y = ny; }
      S.halt = halt; S.ereignis.push({ art: "landung", halt, y: S.y - y0 });
    }
    function fliegen(S) {
      const F = S.flug, J = F.J, s0 = F.s, ux = (F.x1 - F.x0) / F.l, uy = (F.y1 - F.y0) / F.l; F.s = Math.min(F.l, F.s + K.V * DT);
      const ax = F.x0 + ux * s0, ay = F.y0 + uy * s0, bx = F.x0 + ux * F.s, by = F.y0 + uy * F.s, T = [];
      for (const q of S.raum.d) if (q.z === 0) { const t = streif(q, ax, ay, bx, by); if (t >= 0) T.push([t, q]); }
      T.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); S.x = bx; S.y = by;
      for (const [t, q] of T) if (q.z === 0 && getroffen(S, q, J, ux, uy)) { S.x = lerp(ax, bx, t) - ux * 0.35; S.y = lerp(ay, by, t) - uy * 0.35; [S.x, S.y] = drin(S.x, S.y); F.s = F.l; break; }
      if (F.s >= F.l) { J.da = true; landen(S); }
    }

    // Was unterwegs ist: fallen, rollen, zerspringen. Erst beim Aufprall gibt es Punkte.
    function fallen(S) {
      const R = S.raum;
      for (const q of R.d) {
        q.px = q.x; q.py = q.y; if (q.z !== 1) continue; const J = S.sprung.get(q.spr); if (q.warte > 0) { q.warte -= 1; continue; }
        if (q.art === "globus" && !q.frei) {
          const b = R.bretter[q.brett], sx = q.vx > 0 ? 1 : -1; q.x += q.vx * DT;
          for (const o of R.d) if (o.z === 0 && o.brett === q.brett && (o.x - q.x) * sx > -0.2 && (o.x - q.x) * sx < 0.75) { if (o.art === "ding") stoss(S, o, J, sx * 7.5, -3.4); }
          if (q.x < b.x0 - 0.1 || q.x > b.x1 + 0.1) { q.frei = true; q.vx *= 0.5; q.vy = 0; } q.x = clamp(q.x, 0.4, K.B - 0.4); if (q.x <= 0.4 || q.x >= K.B - 0.4) { q.frei = true; q.vx *= -0.3; } continue;
        }
        q.vy += K.G * DT; q.x += q.vx * DT; q.y += q.vy * DT; if (q.x < 0.35) { q.x = 0.35; q.vx = Math.abs(q.vx) * 0.4; } else if (q.x > K.B - 0.35) { q.x = K.B - 0.35; q.vx = -Math.abs(q.vx) * 0.4; }
        if (q.art === "leuchter") for (const o of R.d) if (o.z === 0 && o.zaehlt && o.x > q.x - 1.5 && o.x < q.x + 1.5 && o.y - o.m < q.y && o.y > 1.75) stoss(S, o, J, (o.x < q.x ? -1 : 1) * 2.5 + (o.id % 3 - 1), -2.5);
        if (q.y >= BODEN) {
          q.y = BODEN; q.z = 2; if (!q.zaehlt) { S.ereignis.push({ art: "krach", id: q.id, was: q.art }); laerm(S, J); continue; }
          J.k += 1; J.offen -= 1; J.punkte += J.k; S.punkte += J.k; S.scherben += 1; S.ereignis.push({ art: "scherbe", id: q.id, was: q.art, k: J.k, spr: J.id }); laerm(S, J);
        }
      }
      for (const [id, J] of S.sprung) if (J.da && J.offen === 0 && !R.d.some((q) => q.z === 1 && q.spr === id)) { if (J.n) { S.meiste = Math.max(S.meiste, J.n); const g = J.n < 3 ? "klein" : J.n < 5 ? "mittel" : "gross"; (S.gross[g] ||= [0, 0])[0] += 1; S.gross[g][1] += J.punkte; S.ereignis.push({ art: "summe", n: J.n, punkte: J.punkte }); } S.sprung.delete(id); }
    }
    // Der Saugroboter zieht seine Bahn, egal was geschieht. Wer auf ihm landet, fährt mit.
    function roboTakt(S) {
      const R = S.raum, r = R.robo; if (!r) return; r.px = r.x; r.x += r.v * 1.25 * DT; if (r.x < r.a) { r.x = r.a; r.v = 1; } else if (r.x > r.b) { r.x = r.b; r.v = -1; }
      const q = R.d[r.id]; if (q.z === 0) { q.px = r.px; q.x = r.x; } if (S.halt === "robo" && !S.flug) S.x = r.x;
    }
    // Zu lange gewartet: Sie springt von selbst – auf den Punkt, wenn dort etwas zu
    // holen ist, sonst aufs nächste beste Ding.
    function selbst(S) {
      if (S.da) { const z = drin(S.zx, S.zy), w = bahn(S.raum, S.x, S.y, ...z); if (w.m && !(w.gefahr >= 0) && laenge(z[0] - S.x, z[1] - S.y) > 0.5) { S.geduld = S.voll; springen(S, z[0], z[1], true); return; } }
      let best = null, d = 99; for (const q of S.raum.d) { if (q.z !== 0 || !q.zaehlt) continue; const l = laenge(q.x - S.x, q.y - q.m - S.y); if (l >= d) continue; const k = (l + 0.7) / l, w = bahn(S.raum, S.x, S.y, ...drin(S.x + (q.x - S.x) * k, S.y + (q.y - q.m - S.y) * k)); if (w.gefahr >= 0 || !w.m) continue; d = l; best = q; }
      S.geduld = S.voll; if (best) { const k = (d + 0.7) / d; springen(S, S.x + (best.x - S.x) * k, S.y + (best.y - best.m - S.y) * k, true); }
    }
    // Leer: weiter ins nächste Zimmer, und neue Schafe kommen.
    function weiter(S) {
      S.zimmer += 1; S.nr += 1; S.alt = S.raum; S.ax = S.x; S.ay = S.y; S.raum = S.kommt; S.kommt = zimmer(S, S.nr + 1); const neu = Math.max(1, S.raum.par + aus(ZUGABE, S.nr)), vor = S.schafe; S.schafe = Math.min(K.MAX, S.schafe + neu);
      S.wechsel = K.WECHSEL; S.sprung.clear(); S.leer = 0; eintreten(S); S.px = S.x; S.py = S.y; S.ereignis.push({ art: "zimmer", nr: S.nr, thema: S.raum.thema, schafe: S.schafe - vor });
    }

    function schritt(S, H) {
      if (S.aus) return; S.tick += 1; S.px = S.x; S.py = S.y; S.pzx = S.zx; S.pzy = S.zy;
      S.zx = clamp(H.a / K.FEIN, 0, K.B); S.zy = clamp(H.b / K.FEIN, 0, K.H); S.da = H.c % 2 === 1; const n = Math.floor(H.c / 2);
      if (n !== S.zahl) { S.zahl = n; if (!S.wach && S.wechsel < 16) { if (S.wunsch.length > 1) S.wunsch.pop(); S.wunsch.push([S.zx, S.zy]); } }
      if (S.wechsel > 0) { S.wechsel -= 1; if (S.wechsel === 0) S.alt = null; roboTakt(S); return; }
      if (S.pause > 0) S.pause -= 1;
      if (!S.flug && !S.pause && !S.wach && !S.leer && S.wunsch.length) { const [x, y] = S.wunsch.shift(); springen(S, x, y); }
      if (S.flug) fliegen(S); else if (!S.wach && !S.pause && voll(S.raum)) { S.geduld -= 1; if (S.geduld <= 0) selbst(S); }
      roboTakt(S); fallen(S);
      const unterwegs = S.flug || S.raum.d.some((q) => q.z === 1);
      if (S.wach) { if (!unterwegs && S.tick - S.wach > 24) ende(S, S.wachGrund); return; }
      if (!unterwegs && !voll(S.raum)) { S.leer += 1; if (S.leer > 15) weiter(S); } else S.leer = 0;
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => [S.tick, S.punkte, S.nr, S.schafe, S.spruenge, Math.round(S.x * 1e4), Math.round(S.y * 1e4), voll(S.raum), S.geduld];

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug, Zielfehler
    // und schlechterer Wahl als nachgebildeter Mensch. sicht: Anteil der Dinge, die
    // er beim Planen sieht, plan: wie oft er das ganze Zimmer überlegt statt nur den
    // nächsten Sprung, umweg: wie oft er sich zuerst still an einen besseren Ort setzt.
    const GUETE = {
      neuling: { verzug: 56, neu: 84, zug: 22, fehler: 0.62, sicht: 0.5, plan: 0, umweg: 0.2, blind: 0.3 }, geuebt: { verzug: 42, neu: 64, zug: 17, fehler: 0.36, sicht: 0.72, plan: 0.3, umweg: 0.55, blind: 0.08 },
      koenner: { verzug: 30, neu: 48, zug: 14, fehler: 0.2, sicht: 0.9, plan: 0.75, umweg: 0.85, blind: 0.02 }, perfekt: { verzug: 14, neu: 24, zug: 9, fehler: 0.02, sicht: 1, plan: 1, umweg: 1, blind: 0 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, los: 0, ab: [5, 6], ziel: null, dann: null, zahl: 0, zimmer: -1, H: { a: 250, b: 300, c: 0 } }; }
    const RAND = [[0.6, 11], [9.4, 11], [0.6, 0.8], [9.4, 0.8], [5, 0.8], [5, 11], [0.6, 6], [9.4, 6], [0.6, 3], [9.4, 3], [0.6, 8.6], [9.4, 8.6]];
    function planen(S, P) {
      const R = S.raum, x = S.x, y = S.y, sicht = R.d.filter((q) => q.z === 0 && (q.zaehlt || q.art === "zipfel" || q.art === "leuchter") && P.z() < P.sicht), L = sicht.length ? sicht : R.d.filter((q) => q.z === 0 && q.zaehlt);
      if (!L.length) return null; const von = (x0, y0) => { let best = null; for (const q of L) for (const a of [0, -0.42, 0.42]) for (const e of [0.9, 0.2]) { const cy = q.y - q.m, l = laenge(q.x - x0, cy - y0) || 1, ux = (q.x - x0) / l, uy = (cy - y0) / l, [x1, y1] = drin(q.x - uy * a + ux * e, cy + ux * a + uy * e), w = bahn(R, x0, y0, x1, y1); if (w.gefahr >= 0 && P.z() > P.blind) continue; const n = zahl(w.m) - (w.stachel ? 0.6 : 0) + P.z() * 0.3; if (w.m && (!best || n > best.n)) best = { x0, y0, x1, y1, m: w.m, n }; } return best; };
      const hier = von(x, y); if (P.z() > P.umweg) return hier ? [hier] : null;
      // Still an einen besseren Ort (auch über einen Zwischenhalt am Rand), dann die grosse Bahn
      const still = (ax, ay, bx, by) => { const w = bahn(R, ax, ay, bx, by); return !w.m && w.gefahr < 0 && !w.stachel; };
      const hin = (x0, y0) => { if (laenge(x0 - x, y0 - y) < 0.5) return []; if (still(x, y, x0, y0)) return [{ x1: x0, y1: y0 }]; if (P.z() > P.plan) return null; for (const [u, v] of RAND) if (still(x, y, u, v) && still(u, v, x0, y0)) return [{ x1: u, y1: v }, { x1: x0, y1: y0 }]; return null; };
      const B = linien(R, L); let W = P.z() < P.plan ? decken(R, B, 14) : null; const ganz = Boolean(W); if (!W) W = B.slice(0, 12);
      let best = hier ? { n: hier.n - (ganz && !W.some((b) => (b.m & ~hier.m) === 0) ? 1.2 : 0), w: [hier] } : null;
      for (const b of W) for (const um of [false, true]) { const [x0, y0, x1, y1] = um ? [b.x1, b.y1, b.x0, b.y0] : [b.x0, b.y0, b.x1, b.y1], k = bahn(R, x0, y0, x1, y1); if (k.gefahr >= 0) continue; const weg = hin(x0, y0); if (!weg) continue; const n = zahl(k.m) - 0.15 * weg.length; if (!best || n > best.n + 1e-9) best = { n, w: [...weg, { x1, y1 }] }; }
      return best ? best.w : null;
    }
    // Von hier geht nichts ohne Gefahr: irgendwohin, wo möglichst nichts steht
    function ausweg(S, P) { let best = { x1: S.x, y1: S.y }, n = 99; for (let i = 0; i < 16; i += 1) { const [x1, y1] = drin(1 + 8 * P.z(), 1 + 9 * P.z()), w = bahn(S.raum, S.x, S.y, x1, y1), k = zahl(w.m) + (w.stachel ? 1 : 0); if (w.gefahr < 0 && k < n && laenge(x1 - S.x, y1 - S.y) > 1) { n = k; best = { x1, y1 }; } } return best; }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const H = P.H; if (P.zimmer !== S.nr) { P.zimmer = S.nr; P.ziel = P.dann = null; P.warte = P.neu; }
      if (S.wach) { H.c = P.zahl * 2; return H; }
      if (P.ziel) {
        // Der Finger fährt hin und lässt los.
        P.los += EIN; const t = weich(P.los / P.zug); H.a = Math.round(lerp(P.ab[0], P.ziel[0], t) * K.FEIN); H.b = Math.round(lerp(P.ab[1], P.ziel[1], t) * K.FEIN); if (P.los >= P.zug + 4) { P.zahl = (P.zahl + 1) % 4; P.ziel = null; P.warte = P.dann ? Math.ceil(P.verzug * 0.45) : P.verzug; H.c = P.zahl * 2; } else H.c = P.zahl * 2 + 1; return H;
      }
      H.c = P.zahl * 2; if (S.flug || S.wechsel || S.pause) return H; P.warte -= EIN; if (P.warte > 0) return H;
      if (!P.dann) { const w = planen(S, P); P.dann = w || [ausweg(S, P)]; }
      let g = P.dann.shift(); if (!P.dann.length) P.dann = null;
      // Sie sitzt vielleicht etwas anders als gedacht: Führte der geplante Sprung jetzt zu Hund oder Wecker, überlegt er neu.
      if (bahn(S.raum, S.x, S.y, ...drin(g.x1, g.y1)).gefahr >= 0 && P.z() > P.blind) { P.dann = null; const w = planen(S, P); g = w ? w.shift() : ausweg(S, P); P.dann = w && w.length ? w : null; }
      const f = () => (P.z() + P.z() - 1) * P.fehler * 1.4; P.ab = [H.a / K.FEIN, H.b / K.FEIN]; P.ziel = [clamp(g.x1 + f(), 0.2, 9.8), clamp(g.y1 + f(), 0.2, 11.8)]; P.los = 0; return H;
    }

    return { K, DT, HZ, GUETE, REIHE, BODEN, THEMEN, KARTEN, SPAET, ZUGABE, GEDULD, clamp, lerp, weich, laenge, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot, bauen, bahn, zahl, voll, par, linien, decken, springen, zimmer, geduldZu, spalte, streif, drin };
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
  function kulissenTakt(S) { for (const k of kulissen) k.laut?.(S?.wach ? 0 : 0.5); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };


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
  // Was die Rechnung ändert: Globus, Kaktus, Wecker, Leuchter, Hund, Saugroboter, Tischtuch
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
  function maleWecker(q) {
    strich(q, [-0.2, -0.1, -0.28, 0], "#b9bcc8", 0.05); strich(q, [0.2, -0.1, 0.28, 0], "#b9bcc8", 0.05); for (const s of [-1, 1]) { q.save(); q.translate(s * 0.2, -0.79); q.rotate(s * 0.5); q.beginPath(); q.arc(0, 0, 0.16, Math.PI, TAU); q.closePath(); q.fillStyle = quer(q, -0.16, 0.16, [0, "#f2d48a"], [0.5, MESSING], [1, "#7a5524"]); q.fill(); q.restore(); }
    strich(q, [0, -0.78, 0, -0.94], "#b9bcc8", 0.03); kasten(q, -0.05, -1.0, 0.1, 0.09, 0.02, "#b9bcc8"); q.beginPath(); q.arc(0, -0.95, 0.12, Math.PI, TAU); q.strokeStyle = "#b9bcc8"; q.lineWidth = 0.025; q.stroke();
    oval(q, 0, -0.42, 0.37, 0.37, quer(q, -0.37, 0.37, [0, "#f07a66"], [0.4, "#c8352f"], [1, "#6a1624"])); oval(q, 0, -0.42, 0.29, 0.29, "#f6efdc"); for (let i = 0; i < 12; i += 1) { const w = i * TAU / 12, a = i % 3 ? 0.24 : 0.21; strich(q, [Math.cos(w) * a, -0.42 + Math.sin(w) * a, Math.cos(w) * 0.26, -0.42 + Math.sin(w) * 0.26], "#2a1c22", i % 3 ? 0.014 : 0.026); } strich(q, [0, -0.42, -0.1, -0.56], "#2a1c22", 0.032); strich(q, [0, -0.42, 0.03, -0.64], "#2a1c22", 0.024); oval(q, 0, -0.42, 0.025, 0.025, "#c8352f"); oval(q, -0.14, -0.54, 0.08, 0.04, "rgba(255,255,255,.7)", -0.7);
  }
  // Der Leuchter hängt: Null ist seine Mitte
  function maleKronleuchter(q) {
    strich(q, [0, -0.5, 0, 0.42], dunkel(MESSING, 0.15), 0.07); gedreht(q, [-0.42, 0.05, -0.2, 0.16, 0.05, 0.05, 0.2, 0.12, 0.42, 0.04], MESSING, { glanz: 0.6, schein: 0 });
    for (const [x, t] of [[-0.72, 1], [0.72, 1], [-0.4, 0.7], [0.4, 0.7]]) { kurve(q, [0, 0.3, x * 0.5, 0.5 * t, x, 0.34 * t, x, 0.02], dunkel(MESSING, 0.2), 0.055); kurve(q, [0, 0.285, x * 0.5, 0.485 * t, x, 0.325 * t, x, 0.02], hell(MESSING, 0.35), 0.018); kasten(q, x - 0.1, -0.02, 0.2, 0.05, 0.02, MESSING); kasten(q, x - 0.035, -0.3, 0.07, 0.3, 0.015, "#efe6d2"); }
    for (let i = 0; i < 15; i += 1) { const x = (i - 7) * 0.105, y = 0.5 - Math.abs(i - 7) * 0.035 + (i % 2) * 0.1; strich(q, [x, y - 0.2, x, y], "rgba(220,230,250,.4)", 0.01); vieleck(q, [x, y - 0.04, x + 0.035, y + 0.03, x, y + 0.13, x - 0.035, y + 0.03], i % 3 ? "#cfe0f2" : "#ffffff"); } oval(q, 0, 0.66, 0.06, 0.07, "#e8f2ff");
  }
  // Er schläft auf seinem Kissen: Null ist die Mitte am Boden, atem 0…1
  function maleHund(q, atem = 0, wach = 0) {
    const F = "#b9743f", D = "#8a4f2a"; oval(q, 0, -0.05, 1.12, 0.2, "#3f3a68"); oval(q, 0, -0.13, 1.06, 0.19, "#5f5a98"); oval(q, -0.1, -0.16, 0.9, 0.12, "#7570b0"); const b = atem * 0.035;
    kurve(q, [0.8, -0.24, 1.08, -0.2, 1.02, -0.46], D, 0.1); q.beginPath(); q.moveTo(-0.5, -0.14); q.bezierCurveTo(-0.62, -0.66 - b, -0.1, -0.8 - b, 0.3, -0.74 - b); q.bezierCurveTo(0.86, -0.72 - b, 0.98, -0.2, 0.74, -0.12); q.closePath(); q.fillStyle = hoch(q, -0.8, -0.1, [0, hell(F, 0.35)], [0.5, F], [1, dunkel(F, 0.4)]); q.fill();
    oval(q, 0.5, -0.32, 0.28, 0.24, hell(F, 0.06)); kasten(q, 0.14, -0.2, 0.44, 0.13, 0.06, "#f0e2cc"); q.beginPath(); q.ellipse(0.16, -0.5 - b, 0.24, 0.16, 0.3, 0, TAU); q.fillStyle = "#f0e2cc"; q.fill();
    q.save(); q.translate(-0.62, -0.36 - wach * 0.5); q.rotate(wach * 0.25); oval(q, 0, 0, 0.32, 0.25, hoch(q, -0.25, 0.25, [0, hell(F, 0.3)], [1, F])); q.beginPath(); q.moveTo(-0.08, -0.14); q.quadraticCurveTo(-0.5, -0.1, -0.52, 0.1); q.quadraticCurveTo(-0.46, 0.24, -0.1, 0.22); q.fillStyle = "#f0e2cc"; q.fill(); oval(q, -0.5, 0, 0.07, 0.055, "#241820");
    if (wach) { oval(q, -0.1, -0.08, 0.06, 0.07, "#fff"); oval(q, -0.12, -0.07, 0.03, 0.035, "#1a1016"); q.beginPath(); q.moveTo(-0.46, 0.14); q.quadraticCurveTo(-0.3, 0.38 * wach + 0.1, -0.1, 0.16); q.fillStyle = "#5a1f28"; q.fill(); } else { kurve(q, [-0.18, -0.05, -0.1, 0, -0.02, -0.06], "#3a2018", 0.025); kurve(q, [-0.44, 0.13, -0.3, 0.19, -0.14, 0.13], "#3a2018", 0.018); }
    q.beginPath(); q.moveTo(0.08, -0.2); q.bezierCurveTo(0.4, -0.16, 0.34, 0.24, 0.16, 0.26); q.bezierCurveTo(0, 0.24, 0.02, 0, 0.08, -0.2); q.fillStyle = D; q.fill(); q.restore(); strich(q, [-0.42, -0.2, -0.28, -0.14], "#c8352f", 0.09);
  }
  function maleRobo(q) { kasten(q, -0.58, -0.3, 1.16, 0.22, 0.1, hoch(q, -0.3, -0.06, [0, "#6a6f80"], [0.4, "#3a3d4c"], [1, "#1e1f2a"])); kasten(q, -0.5, -0.36, 1, 0.1, 0.05, "#8a90a2"); kasten(q, -0.6, -0.17, 1.2, 0.06, 0.02, "#171821"); oval(q, -0.3, -0.05, 0.07, 0.07, "#14141c"); oval(q, 0.3, -0.05, 0.07, 0.07, "#14141c"); oval(q, 0.42, -0.22, 0.03, 0.03, "#7fe0a0"); oval(q, 0.34, -0.22, 0.02, 0.02, "#4f8a68"); }
  // Das Tischtuch: liegt über dem Tisch, am einen Ende hängt der lange Zipfel. zug 0…1: wie weit es schon weg ist.
  function maleTuch(q, b, li, zug = 0) {
    const s = li ? -1 : 1, x0 = b.x0 - 0.16, x1 = b.x1 + 0.16, y = b.y, e = li ? x0 : x1, a = li ? x1 : x0, w = x1 - x0; q.save(); if (zug) { q.beginPath(); q.rect(e - (li ? 6 : 1.6), y - 0.4, 7.6, 3.2); q.clip(); q.translate(s * zug * w * 1.02, zug * zug * 0.6); }
    const F = hoch(q, y - 0.05, y + 1.5, [0, "#fbf6ec"], [0.1, "#e9e0d4"], [1, "#a99cae"]); q.beginPath(); q.moveTo(a, y - 0.05); q.lineTo(e, y - 0.05); q.quadraticCurveTo(e + s * 0.06, y + 0.5, e + s * 0.02, y + 1.52); q.quadraticCurveTo(e - s * 0.34, y + 1.3, e - s * 0.62, y + 0.66); const n = Math.max(2, Math.round((w - 0.6) / 0.7)); for (let i = 1; i <= n; i += 1) { const u = e - s * (0.62 + (w - 0.62) * (i - 0.5) / n), v = e - s * (0.62 + (w - 0.62) * i / n); q.quadraticCurveTo(u, y + 0.78, v, y + 0.56); } q.closePath(); q.fillStyle = F; q.fill();
    q.save(); q.clip(); for (let i = 0; i < w * 2.2; i += 1) { const x = x0 + i * 0.45 + 0.2; kurve(q, [x, y + 0.04, x + 0.05, y + 0.3, x - 0.03, y + 1.5], "rgba(90,70,110,.2)", 0.06); } q.fillStyle = "rgba(176,64,74,.75)"; q.fillRect(x0 - 1, y + 0.42, w + 2, 0.045); q.fillRect(x0 - 1, y + 0.5, w + 2, 0.02); q.restore(); kasten(q, x0, y - 0.07, w, 0.06, 0.03, "#fffaf0"); q.restore();
  }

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
  function leereWand(R, M = R.karte.split("/").map((r) => (R.spiegel ? [...r].reverse().join("") : r)), ohne = null) {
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
    if (!b.schrank) for (const s of w < 1.5 ? [0.5] : [Math.min(0.2, 0.3 / w), 1 - Math.min(0.2, 0.3 / w)]) { const m = x + w * s; if (thema === "bad" || thema === "porzellan" || thema === "musik") { kurve(q, [m, y + 0.62, m - 0.03, y + 0.3, m + 0.22, y + 0.12], thema === "musik" ? MESSING : dunkel(F, 0.25), 0.055); strich(q, [m, y + d, m, y + 0.64], thema === "musik" ? MESSING : dunkel(F, 0.25), 0.055); } else { vieleck(q, [m - 0.07, y + d, m + 0.1, y + d, m + 0.02, y + 0.58, m - 0.07, y + 0.62], dunkel(F, 0.3)); vieleck(q, [m - 0.07, y + d, m - 0.01, y + d, m - 0.03, y + 0.6, m - 0.07, y + 0.62], hell(F, 0.06)); } }
    kasten(q, x, y, w, d, 0.035, hoch(q, y, y + d, [0, hell(F, 0.5)], [0.22, hell(F, 0.1)], [0.5, F], [1, dunkel(F, 0.42)])); for (let i = 0; i < w * 1.6; i += 1) { const a = x + 0.1 + streu(i + y) * (w - 0.5); strich(q, [a, y + 0.07 + streu(i * 3 + y) * 0.07, a + 0.3, y + 0.07 + streu(i * 3 + y) * 0.07], alpha(dunkel(F, 0.4), 0.3), 0.01); }
  }
  // Die Vitrine: hinter Brettern, die genau übereinander liegen
  function maleSchrank(q, L, T) { const a = L[0], b = L[L.length - 1], x = a.x0 - 0.12, w = a.x1 - a.x0 + 0.24, y = a.y - 1.6, h = b.y + 0.34 - y, F = T.holz; kasten(q, x + 0.1, y + 0.14, w, h, 0.05, "rgba(14,8,30,.4)"); kasten(q, x, y, w, h, 0.05, quer(q, x, x + w, [0, hell(F, 0.25)], [0.5, F], [1, dunkel(F, 0.35)])); kasten(q, x + 0.14, y + 0.14, w - 0.28, h - 0.3, 0.02, hoch(q, y, y + h, [0, dunkel(misch(F, T.wand, 0.6), 0.45)], [1, dunkel(misch(F, T.wand, 0.6), 0.3)])); q.beginPath(); q.moveTo(x - 0.1, y + 0.04); q.lineTo(x + w + 0.1, y + 0.04); q.lineTo(x + w + 0.02, y - 0.1); q.quadraticCurveTo(x + w / 2, y - 0.34, x - 0.02, y - 0.1); q.closePath(); q.fillStyle = hoch(q, y - 0.3, y + 0.05, [0, hell(F, 0.4)], [1, dunkel(F, 0.2)]); q.fill(); for (const c of L) { q.fillStyle = "rgba(14,8,30,.3)"; q.fillRect(x + 0.14, c.y - 1.5, w - 0.28, 0.22); } }

  // Alles, was im Zimmer stillsteht, in einem Zug
  function maleZimmer(q, R) {
    const T = STIL[R.thema], st = R.thema; q.save(); q.beginPath(); q.rect(0, 0, K.B, K.H); q.clip(); tapete(q, T, st); maleSockel(q, T, st); maleBoden(q, T, st);
    const L = leereWand(R), f = L && maleFenster(q, L, T, st), M = R.karte.split("/").map((r) => (R.spiegel ? [...r].reverse().join("") : r)), P = leereWand(R, M, L); if (P && P.x1 - P.x0 > 1) { const w = Math.min(1.7, P.x1 - P.x0 - 0.2), h = Math.min(1.35, P.y1 - P.y0 - 0.5); if (h > 0.8 && st !== "bad") maleBild(q, (P.x0 + P.x1) / 2 - w / 2, P.y0 + 0.2, w, h, Math.floor(R.par + P.a), T); }
    kasten(q, -0.1, -0.1, K.B + 0.2, 0.28, 0.02, hoch(q, -0.1, 0.18, [0, hell(T.sockel, 0.4)], [1, dunkel(T.sockel, 0.1)])); q.fillStyle = hoch(q, 0.18, 0.8, [0, "rgba(14,8,30,.35)"], [1, "rgba(14,8,30,0)"]); q.fillRect(0, 0.18, K.B, 0.62);
    // Die Nacht: kühles Licht von links oben, unten rechts dunkel, und der Mond malt das Fenster auf den Boden.
    const n = q.createLinearGradient(0, 0, K.B, K.H); n.addColorStop(0, "rgba(120,150,230,.12)"); n.addColorStop(0.5, "rgba(26,22,70,.2)"); n.addColorStop(1, "rgba(16,10,44,.44)"); q.fillStyle = n; q.fillRect(0, 0, K.B, K.H);
    const B = R.bretter.filter((b) => b.schrank), weg = new Set(); for (const b of B) if (!weg.has(b)) { const G = [b]; weg.add(b); for (const c of B) if (!weg.has(c) && c.von === b.von && c.bis === b.bis && c.reihe === G[G.length - 1].reihe + 1) { G.push(c); weg.add(c); } maleSchrank(q, G, T); }
    for (const b of R.bretter) if (!b.moebel) maleBrett(q, b, T, st); for (const b of R.bretter) if (b.moebel) maleMoebel(q, b, T, st);
    if (f) { q.globalCompositeOperation = "lighter"; const s = f.x + f.w / 2 > K.B / 2 ? -1 : 1, v = q.createLinearGradient(0, f.y, 0, 11.8); v.addColorStop(0, "rgba(120,150,230,.0)"); v.addColorStop(0.3, "rgba(120,150,230,.03)"); v.addColorStop(1, "rgba(120,150,230,.022)"); const dx = s * (11.6 - f.y - f.h) * 0.42; q.fillStyle = v; for (const [a, b] of [[0.03, 0.47], [0.53, 0.97]]) for (let i = 0; i < 6; i += 1) { const e = i * 0.05, u = (i - 1.5) * 0.11; q.beginPath(); q.moveTo(f.x + f.w * a + e, f.y); q.lineTo(f.x + f.w * b - e, f.y); q.lineTo(f.x + f.w * b + dx * 1.3 + 0.25 - u, 11.75); q.lineTo(f.x + f.w * a + dx * 1.3 - 0.25 + u, 11.75); q.fill(); } q.globalCompositeOperation = "source-over"; }
    for (const q2 of R.d) if (q2.art === "globus") { q.save(); q.translate(q2.x, q2.y); maleGlobusFuss(q); q.restore(); }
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
  // Ertappt: Sie sitzt da, als wäre nichts, und putzt sich die Pfote.
  function katzePutz(q, t, sp, lecken = 1) {
    const l = Math.sin(t * 9) * 0.5 + 0.5; oval(q, 0, 0.5, 0.6, 0.06, "rgba(10,6,24,.42)"); schwanz(q, [-0.38, 0.38, -0.95, 0.56, -0.5, 0.62, 0.34, 0.48], 0.17); fell(q, (c) => { c.moveTo(-0.44, 0.46); c.bezierCurveTo(-0.66, 0.1, -0.3, -0.2, -0.2, -0.46); c.bezierCurveTo(-0.06, -0.66, 0.3, -0.56, 0.3, -0.2); c.bezierCurveTo(0.32, 0.06, 0.4, 0.3, 0.34, 0.46); c.closePath(); }, sp);
    q.beginPath(); q.moveTo(0.1, -0.44); q.quadraticCurveTo(0.34, -0.3, 0.27, 0.14); q.quadraticCurveTo(0.1, 0.02, 0.1, -0.44); q.fillStyle = PFOTE; q.fill(); bein(q, 0.14, -0.06, 0.2, 0.2, 0.22, 0.46, 0.16); fell(q, (c) => c.ellipse(-0.2, 0.28, 0.25, 0.2, -0.3, 0, TAU), sp, "#2c2539"); bein(q, -0.2, 0.42, -0.06, 0.48, 0.06, 0.46, 0.13);
    if (lecken) bein(q, 0.22, -0.16, 0.62, -0.1, 0.44 - l * 0.02, -0.42 - l * 0.05, 0.15); q.save(); q.translate(0.16 + lecken * 0.04, -0.66 + l * 0.035 * lecken); q.rotate(lecken * 0.1); maleKopf(q, lecken ? 0.55 : 0.2, lecken ? 0.5 : 0, { zu: lecken, sp, gr: 1.08, zunge: lecken * l }); q.restore();
  }

  // ---------------------------------------------------------------------------
  // Nebenan: wer schläft, seine Schafe, und wie er am Schluss in der Tür steht
  // ---------------------------------------------------------------------------
  const HAUT = "#e6b594", HAAR = "#8a5a3a", SCHLAF = "#4a6aa8", DECKE = "#8f4a58";
  // Der Kopf des Schläfers. stufe: 0 tief, 1 unruhig, 2 ein Auge, 3 wach. mund 0…1
  function kopfSchlaf(q, stufe, mund) {
    for (const [x, y, w] of [[-0.3, -0.3, -0.9], [-0.14, -0.42, -0.4], [0.06, -0.44, 0.1], [0.24, -0.36, 0.6]]) { q.save(); q.translate(x, y + 0.16); q.rotate(w); q.beginPath(); q.moveTo(-0.11, 0.02); q.quadraticCurveTo(-0.1, -0.2, 0.06, -0.36); q.quadraticCurveTo(0.12, -0.16, 0.11, 0.02); q.fillStyle = w < 0 ? hell(HAAR, 0.12) : HAAR; q.fill(); q.restore(); } oval(q, -0.34, 0.06, 0.09, 0.12, dunkel(HAUT, 0.12)); oval(q, 0.36, 0.06, 0.08, 0.12, dunkel(HAUT, 0.2)); q.beginPath(); q.ellipse(0, 0, 0.36, 0.4, 0, 0, TAU); q.fillStyle = quer(q, -0.36, 0.36, [0, hell(HAUT, 0.3)], [0.5, HAUT], [1, dunkel(HAUT, 0.25)]); q.fill(); oval(q, -0.2, 0.12, 0.08, 0.05, "rgba(214,110,100,.35)"); oval(q, 0.2, 0.12, 0.08, 0.05, "rgba(214,110,100,.35)");
    if (stufe < 3) { q.save(); if (stufe === 2) q.rotate(-0.26); const y = stufe === 2 ? -0.16 : -0.1; strich(q, [-0.37, y - 0.02, 0.37, y - 0.02], "#2c2a48", 0.05); kasten(q, -0.3, y - 0.12, 0.28, 0.21, 0.1, hoch(q, y - 0.12, y + 0.1, [0, "#7f8fd0"], [1, "#4a548f"])); kasten(q, 0.02, y - 0.12, 0.28, 0.21, 0.1, hoch(q, y - 0.12, y + 0.1, [0, "#7f8fd0"], [1, "#4a548f"])); for (const x of [-0.16, 0.16]) kurve(q, [x - 0.08, y - 0.01, x, y + 0.05, x + 0.08, y - 0.01], "#dfe4ff", 0.02); q.restore(); } else { strich(q, [-0.34, -0.3, 0.34, -0.3], "#2c2a48", 0.05); kasten(q, -0.28, -0.39, 0.26, 0.17, 0.08, "#6672b4"); kasten(q, 0.02, -0.39, 0.26, 0.17, 0.08, "#6672b4"); }
    if (stufe === 2) { oval(q, 0.15, -0.0, 0.085, 0.07, "#fff"); oval(q, 0.185, 0.0, 0.035, 0.04, "#2a1c22"); q.beginPath(); q.ellipse(0.15, -0.03, 0.095, 0.05, 0, Math.PI, TAU); q.fillStyle = dunkel(HAUT, 0.12); q.fill(); strich(q, [0.06, -0.14, 0.24, -0.11], HAAR, 0.04); }
    if (stufe === 3) for (const s of [-1, 1]) { oval(q, s * 0.14, -0.05, 0.095, 0.1, "#fff"); oval(q, s * 0.14 + 0.02, -0.04, 0.032, 0.036, "#2a1c22"); strich(q, [s * 0.05, -0.19 + (s < 0 ? 0 : 0.02), s * 0.23, -0.17], HAAR, 0.045); }
    oval(q, 0.02, 0.08, 0.085, 0.075, dunkel(HAUT, 0.06)); oval(q, 0, 0.06, 0.03, 0.025, "rgba(255,255,255,.5)"); oval(q, 0.01, 0.25, 0.06 + mund * 0.03, 0.02 + mund * 0.065, "#5a2430"); q.beginPath(); q.moveTo(0.01, 0.14); q.quadraticCurveTo(0.2, 0.12, 0.27, 0.25); q.quadraticCurveTo(0.12, 0.25, 0.01, 0.2); q.quadraticCurveTo(-0.1, 0.25, -0.25, 0.25); q.quadraticCurveTo(-0.18, 0.12, 0.01, 0.14); q.fillStyle = HAAR; q.fill();
  }
  // Das Bett von der Seite: 4,7 breit, Null ist links am Boden. wach: 0…1 (aufgesetzt)
  function maleBett(q) { kasten(q, -0.06, -1.9, 0.24, 1.9, 0.08, quer(q, -0.06, 0.18, [0, "#a06a44"], [1, "#5f3a28"])); kasten(q, 4.5, -1.24, 0.2, 1.24, 0.07, quer(q, 4.5, 4.7, [0, "#945f3c"], [1, "#54321f"])); oval(q, 0.06, -1.94, 0.14, 0.13, "#a8744a"); oval(q, 4.6, -1.28, 0.12, 0.11, "#a8744a"); kasten(q, 0.1, -0.56, 4.45, 0.3, 0.03, "#7a4a30"); kasten(q, 0.14, -0.84, 4.38, 0.34, 0.1, hoch(q, -0.84, -0.5, [0, "#d8d4e2"], [1, "#8f88a8"])); }
  function maleSchlaefer(q, t, stufe, wach, zuck) {
    const a = Math.sin(t * 1.5) * 0.5 + 0.5, sch = stufe >= 2 ? 0.4 : 1, z = zuck * Math.sin(t * 50) * 0.05; q.save(); q.translate(0.72, -0.98); q.rotate(-0.1); kasten(q, -0.5, -0.24, 1.15, 0.42, 0.2, hoch(q, -0.24, 0.18, [0, "#f2eef6"], [1, "#a8a0c0"])); q.restore();
    if (wach < 0.5) { q.save(); q.translate(0.82 + z, -1.26 - zuck * 0.05); q.rotate(stufe ? 0.1 + stufe * 0.1 : -0.35); kopfSchlaf(q, Math.min(stufe, 2), (stufe ? 0.1 : 0.9) * (1 - a) + zuck * 0.5); q.restore(); }
    else { const k = weich(wach * 2 - 1); q.save(); q.translate(1.32, -0.9); q.beginPath(); q.moveTo(-0.5, 0.2); q.quadraticCurveTo(-0.52, -0.84 * k, -0.06, -0.9 * k); q.quadraticCurveTo(0.44, -0.84 * k, 0.5, 0.2); q.closePath(); q.fillStyle = quer(q, -0.5, 0.5, [0, hell(SCHLAF, 0.25)], [1, dunkel(SCHLAF, 0.3)]); q.fill(); for (let i = -2; i < 3; i += 1) strich(q, [i * 0.18, 0.1, i * 0.13, -0.8 * k], "rgba(255,255,255,.22)", 0.03); q.translate(0.02, -1.16 * k); kopfSchlaf(q, 3, 0.7); q.restore(); }
    const b = (0.14 * a * sch + zuck * 0.1) * (1 - wach); q.beginPath(); q.moveTo(1.12, -0.7); q.bezierCurveTo(1.16, -1.24 - b * 0.4, 1.5, -1.62 - b, 2.05, -1.62 - b); q.bezierCurveTo(2.7, -1.6 - b, 2.8, -1.12, 3.5, -1.1); q.bezierCurveTo(3.8, -1.1, 3.9, -1.34, 4.1, -1.32); q.bezierCurveTo(4.36, -1.3, 4.44, -0.9, 4.46, -0.56); q.quadraticCurveTo(2.8, -0.36, 1.06, -0.5); q.closePath(); q.fillStyle = hoch(q, -1.7, -0.4, [0, hell(DECKE, 0.25)], [0.5, DECKE], [1, dunkel(DECKE, 0.42)]); q.fill();
    q.save(); q.clip(); for (let i = 0; i < 7; i += 1) for (let k = 0; k < 4; k += 1) { const x = 1.2 + i * 0.52 + (k % 2) * 0.26, y = -1.5 + k * 0.32 - b * (1 - k * 0.25); vieleck(q, [x, y - 0.1, x + 0.1, y, x, y + 0.1, x - 0.1, y], (i + k) % 2 ? "rgba(244,214,160,.5)" : "rgba(60,30,70,.3)"); } q.restore(); kurve(q, [1.12, -0.72, 1.2, -1.22 - b * 0.4, 1.5, -1.45 - b], "#f0e6ee", 0.13);
    // Die Füsse schauen unten heraus
    for (const x of [4.16, 4.34]) { oval(q, x, -1.4 + Math.sin(t * 2 + x) * 0.012, 0.085, 0.14, HAUT, 0.14); for (let i = 0; i < 3; i += 1) oval(q, x - 0.05 + i * 0.05, -1.53 + Math.abs(i - 1) * 0.02, 0.03, 0.03, hell(HAUT, 0.12)); }
    if (stufe === 1 && wach < 0.5) { const s = Math.sin(t * 7) * 0.06 * (Math.sin(t * 0.9) > 0 ? 1 : 0); kurve(q, [1.24, -1.0, 1.5, -1.1, 1.9 + s, -1.62 - b], SCHLAF, 0.2); oval(q, 1.94 + s, -1.66 - b, 0.12, 0.09, HAUT, -0.3); }
  }
  // Ein Schaf aus dem Traum. Null ist unten in der Mitte, 1 breit.
  function maleSchaf(q, lauf = 0, angst = 0) {
    const b = Math.sin(lauf) * 0.12; for (const [x, s] of [[-0.2, 1], [-0.08, -1], [0.14, 1], [0.24, -1]]) strich(q, [x, -0.22, x + b * s, -0.02], "#2c2640", 0.065); for (const [x, y, r] of [[-0.24, -0.38, 0.17], [-0.06, -0.5, 0.2], [0.14, -0.46, 0.18], [0.2, -0.32, 0.16], [-0.06, -0.3, 0.22], [-0.3, -0.3, 0.12]]) oval(q, x, y, r, r * 0.92, "#cfd0ea"); for (const [x, y, r] of [[-0.25, -0.41, 0.14], [-0.07, -0.53, 0.17], [0.13, -0.49, 0.15], [-0.05, -0.36, 0.17]]) oval(q, x, y, r, r * 0.9, "#f8f6ff");
    q.save(); q.translate(0.36, -0.48 - angst * 0.08); q.rotate(0.15 - angst * 0.5); oval(q, 0, 0, 0.13, 0.17, "#3a3350", -0.5); oval(q, -0.13, -0.05, 0.08, 0.04, "#3a3350", 0.5); oval(q, -0.03, -0.15, 0.1, 0.07, "#f8f6ff"); oval(q, 0.02, -0.04, 0.034 + angst * 0.018, 0.038 + angst * 0.018, "#fff"); oval(q, 0.03, -0.035, 0.016, 0.018, "#17121f"); q.restore();
  }
  // Der Mensch im Pyjama, 5,4 hoch: Null ist zwischen den Füssen. k: wie weit er schon da ist, t: Zeit
  function maleMensch(q, t) {
    const P = SCHLAF, h = Math.sin(t * 2.2) * 0.03, streif = (a, b, y0, y1) => { for (let i = 1; i < 6; i += 1) strich(q, [lerp(a[0], b[0], i / 6), y0, lerp(a[1], b[1], i / 6), y1], "rgba(255,255,255,.26)", 0.045); };
    oval(q, 0, 0, 1.3, 0.16, "rgba(10,6,24,.4)"); for (const s of [-1, 1]) { q.beginPath(); q.moveTo(s * 0.08, -2.1); q.lineTo(s * 0.72, -2.1); q.lineTo(s * 0.66, -0.2); q.lineTo(s * 0.16, -0.2); q.closePath(); q.fillStyle = quer(q, s * 0.1, s * 0.72, [0, s < 0 ? P : dunkel(P, 0.25)], [1, s < 0 ? hell(P, 0.15) : dunkel(P, 0.4)]); q.fill(); streif([s * 0.1, s * 0.18], [s * 0.7, s * 0.64], -2.1, -0.2); q.beginPath(); q.ellipse(s * 0.5, -0.12, 0.42, 0.17, 0, 0, TAU); q.fillStyle = "#a8485a"; q.fill(); oval(q, s * 0.78, -0.2, 0.13, 0.12, "#f2e6e0"); }
    q.beginPath(); q.moveTo(-0.72, -3.7 + h); q.bezierCurveTo(-1.06, -2.9, -0.96, -2.2, -0.82, -1.86); q.lineTo(0.82, -1.86); q.bezierCurveTo(0.96, -2.2, 1.06, -2.9, 0.72, -3.7 + h); q.quadraticCurveTo(0, -3.95 + h, -0.72, -3.7 + h); q.closePath(); q.fillStyle = quer(q, -0.95, 0.95, [0, hell(P, 0.28)], [0.45, P], [1, dunkel(P, 0.38)]); q.fill(); q.save(); q.clip(); streif([-0.7, -0.9], [0.7, 0.9], -3.85, -1.86); strich(q, [0, -3.8, 0, -1.86], dunkel(P, 0.4), 0.03); for (let i = 0; i < 4; i += 1) oval(q, 0.08, -3.3 + i * 0.4, 0.045, 0.045, "#f2ece0"); q.restore(); vieleck(q, [-0.34, -3.82 + h, 0.34, -3.82 + h, 0, -3.3 + h], dunkel(HAUT, 0.08)); vieleck(q, [-0.42, -3.86 + h, -0.1, -3.8 + h, -0.02, -3.3 + h, -0.3, -3.46 + h], hell(P, 0.35)); vieleck(q, [0.42, -3.86 + h, 0.1, -3.8 + h, 0.02, -3.3 + h, 0.3, -3.46 + h], P);
    // Die Hände am Kopf: Das darf nicht wahr sein.
    for (const s of [-1, 1]) { q.lineJoin = "round"; q.beginPath(); q.moveTo(s * 0.66, -3.5 + h); q.lineTo(s * 1.34, -3.96 + h); q.lineTo(s * 0.72, -4.66 + h); q.strokeStyle = s < 0 ? hell(P, 0.12) : dunkel(P, 0.28); q.lineWidth = 0.4; q.lineCap = "round"; q.stroke(); }
    q.save(); q.translate(0, -4.5 + h); q.scale(1.62, 1.62); kopfSchlaf(q, 3, 1); q.restore(); for (const s of [-1, 1]) { oval(q, s * 0.62, -4.78 + h, 0.17, 0.2, HAUT, s * -0.5); for (let i = 0; i < 3; i += 1) strich(q, [s * (0.56 - i * 0.02), -4.84 + i * 0.1 + h, s * (0.34 - i * 0.02), -4.92 + i * 0.11 + h], HAUT, 0.085); }
  }

  // ---------------------------------------------------------------------------
  // Die Fläche: das aufgeschnittene Haus
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit des Zimmers; ox, oy: wo seine linke obere Ecke
  // liegt. oben: wie viel die Leiste verdeckt. kammer: das Schlafzimmer, hochkant
  // über dem Zimmer, quer daneben; e: Bildpunkte je Einheit darin.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false, kammer: null, flur: null, e: 30 };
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
  // Überall dasselbe Zimmer, ganz zu sehen. Was an Platz übrig ist, gehört dem Haus.
  const MAUER = 0.26;
  function planen() {
    // Auf ganze Bildpunkte gelegt: So wird das Zimmerbild nur kopiert, nicht umgerechnet.
    const d = view.dpr, glatt = (v) => Math.floor(v * d * 2) / 2 / d, punkt = (v) => Math.round(v * d) / d;
    const W = view.cssW, H = view.cssH, o = view.oben, quer = view.quer = W > H * 1.12;
    if (quer) {
      const s = view.s = glatt(Math.min((H - o) / (K.H + 2 * MAUER), W / 17)), rest = W - K.B * s, links = Math.min(rest * 0.56, 9.5 * s); view.oy = punkt(H - (K.H + MAUER) * s); view.ox = punkt(Math.max(links, rest / 2));
      const wb = Math.min(view.ox - 2 * MAUER * s, 9 * s), wf = Math.min(W - view.ox - K.B * s - 2 * MAUER * s, 9 * s); view.kammer = { x: view.ox - MAUER * s - wb, y: view.oy, w: wb, h: K.H * s }; view.flur = { x: view.ox + (K.B + MAUER) * s, y: view.oy, w: wf, h: K.H * s }; view.e = Math.min(wb / 5.1, K.H * s / 7.2);
    } else {
      const s = view.s = glatt(Math.min(W / (K.B + 0.24), (H - o) / (K.H + 2 * MAUER + 3.15))), rest = (H - o) / s - K.H - 2 * MAUER, unten = clamp((rest - 3.6) * 0.3, 0, 1.3), hb = Math.min(rest - unten, 4.6); view.ox = punkt((W - K.B * s) / 2); view.oy = punkt(H - (K.H + MAUER + unten) * s);
      view.kammer = { x: view.ox, y: view.oy - (MAUER + hb) * s, w: K.B * s, h: hb * s }; view.flur = null; view.e = Math.min(view.kammer.w / 9.9, view.kammer.h / 3.1);
    }
  }
  // Wo der Satz vor dem Start steht (styles.css)
  function satzOrt() { const F = view.flur, breit = F && F.w > 190, x = breit ? F.x + F.w / 2 : view.cssW / 2, b = breit ? F.w - 16 : view.quer ? 420 : view.cssW - 24, y = breit ? F.y + 10 : view.quer ? view.oben + 58 : view.oy + 8; for (const [k, v] of [["x", x], ["y", y], ["b", b]]) host.style.setProperty(`--lsp-satz-${k}`, `${Math.round(v)}px`); }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let haus = null, RAEUME = new WeakMap(); const FIGUR = new Map(); let wackel = [0, 0];
  const imZimmer = (q, dx = 0) => { const d = view.dpr, s = view.s * d; q.setTransform(s, 0, 0, s, (view.ox + wackel[0]) * d + dx * s, (view.oy + wackel[1]) * d); };
  const imRaum = (q, r, e) => { const d = view.dpr; q.setTransform(e * d, 0, 0, e * d, r.x * d, r.y * d); };
  function vormalen() { RAEUME = new WeakMap(); FIGUR.clear(); haus = leinwand(canvas.width, canvas.height); hausMalen(haus.getContext("2d")); }

  const KAMMER = { wand: "#4f5a92", muster: "damast", sockel: "#343a68", boden: "#6a4a3c", holz: "#8a5a3c" };
  function hausMalen(q) {
    const d = view.dpr, W = view.cssW, H = view.cssH, s = view.s, k = view.kammer; q.setTransform(d, 0, 0, d, 0, 0); q.fillStyle = hoch(q, 0, H, [0, "#0e1638"], [0.5, "#24386e"], [1, "#3d4f80"]); q.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i += 1) oval(q, streu(i) * W, streu(i * 3 + 7) * H * 0.7, 0.4 + streu(i * 5) * 0.9, 0.4 + streu(i * 5) * 0.9, `rgba(255,255,255,${0.25 + streu(i * 9) * 0.6})`);
    for (const [u, f, h] of [[0, "#1b2750", 0.32], [3, "#151d40", 0.2]]) for (let i = -1; i < W / (s * 2.6) + 1; i += 1) { const x = i * s * 2.6 + streu(i + u) * s, b = s * (2 + streu(i * 3 + u)), y = H * (1 - h) - streu(i * 7 + u) * s * 2.4; q.fillStyle = f; q.fillRect(x, y, b, H - y); vieleck(q, [x - s * 0.15, y, x + b / 2, y - s * 1.1, x + b + s * 0.15, y], f); if (streu(i * 11 + u) < 0.5) { q.fillStyle = "#d9a850"; q.fillRect(x + b * 0.3, y + s * 0.5, s * 0.26, s * 0.36); } }
    // Dach und Mauern, im Schnitt
    const x0 = view.quer ? k.x : view.ox, x1 = view.quer ? view.flur.x + view.flur.w : view.ox + K.B * s, y0 = k.y, m = MAUER * s, M = "#5a4560", M2 = "#8f7488", dach = (x0 + x1) / 2, hh = Math.min(s * 3.4, (x1 - x0) * 0.24);
    q.save(); q.beginPath(); q.moveTo(x0 - m * 3.4, y0 - m * 0.2); q.lineTo(dach, y0 - m - hh); q.lineTo(x1 + m * 3.4, y0 - m * 0.2); q.closePath(); q.fillStyle = hoch(q, y0 - hh, y0, [0, "#6a3a48"], [1, "#4a2a40"]); q.fill(); q.clip(); for (let r = 0; r < 14; r += 1) for (let i = 0; i < (x1 - x0) / (s * 0.5) + 14; i += 1) { const x = x0 - m * 3 + i * s * 0.5 + (r % 2) * s * 0.25, y = y0 - r * s * 0.3; q.beginPath(); q.arc(x, y - s * 0.16, s * 0.25, 0, Math.PI); q.strokeStyle = "rgba(20,10,34,.5)"; q.lineWidth = s * 0.04; q.stroke(); } q.restore();
    q.fillStyle = M; q.fillRect(x0 - m, y0 - m, x1 - x0 + 2 * m, H - y0 + m); q.fillStyle = M2; q.fillRect(x0 - m, y0 - m, x1 - x0 + 2 * m, m * 0.22); q.fillRect(x0 - m, y0 - m, m * 0.16, H);
    q.fillStyle = hoch(q, view.oy + (K.H + 0.1) * s, H, [0, "#4a3850"], [1, "#2a2138"]); q.fillRect(x0 - m, view.oy + (K.H + MAUER) * s, x1 - x0 + 2 * m, H); for (let r = 0; r < 5; r += 1) for (let i = 0; i < 30; i += 1) { const x = x0 - m + i * s * 0.9 + (r % 2) * s * 0.45, y = view.oy + (K.H + MAUER + 0.08 + r * 0.36) * s; if (x < x1 && y < H) kasten(q, x, y, s * 0.82, s * 0.3, s * 0.05, "rgba(150,120,150,.14)"); }
    kammerMalen(q); if (view.flur && view.flur.w > s) flurMalen(q);
    q.setTransform(d, 0, 0, d, 0, 0);
  }
  // Ein Nebenraum: Tapete, Sockel und Boden wie im grossen Zimmer, auf den Ausschnitt gerückt
  function nebenraum(q, r, T, st) { q.save(); q.beginPath(); q.rect(r.x, r.y, r.w, r.h); q.clip(); const s = view.s; q.translate(r.x, r.y + r.h - K.H * s); q.scale(s, s); tapete(q, T, st); if (r.h > 6 * s) maleSockel(q, T, st); else kasten(q, -0.1, 10.9, K.B + 0.2, 0.3, 0.02, hoch(q, 10.9, 11.2, [0, hell(T.sockel, 0.3)], [1, dunkel(T.sockel, 0.2)])); maleBoden(q, T, st); q.restore(); }
  // Wo Bett und Traum liegen, in Einheiten der Kammer
  function bettOrt() { const k = view.kammer, e = view.e, w = k.w / e, h = k.h / e; return view.quer ? { bx: Math.max(0.15, (w - 4.9) / 2), by: h - 0.24 * view.s / e, tx: Math.max(0.1, (w - 4.9) / 2), ty: Math.max(0.5, h - 6.5 - Math.max(0, h - 7.6) * 0.35) } : { bx: 0.14, by: h - 0.2 * view.s / e, tx: w - 4.95, ty: Math.max(0.06, h - 3.12 - Math.max(0, h - 3.5) * 0.4) }; }
  function kammerMalen(q) {
    const k = view.kammer, s = view.s, e = view.e, O = bettOrt(); nebenraum(q, k, KAMMER, "kammer"); q.save(); q.beginPath(); q.rect(k.x, k.y, k.w, k.h); q.clip();
    q.fillStyle = "rgba(14,12,48,.34)"; q.fillRect(k.x, k.y, k.w, k.h); q.translate(k.x, k.y); q.scale(e, e); oval(q, O.bx + 2.3, O.by, 2.7, 0.16, "rgba(10,6,24,.5)"); q.save(); q.translate(O.bx, O.by); maleBett(q); q.restore();
    if (!view.quer) { const x = O.bx + 5.35, y = O.by; if (k.w / e > 7) { kasten(q, x, y - 0.72, 0.95, 0.72, 0.04, quer(q, x, x + 0.95, [0, "#8a5a3c"], [1, "#4f3226"])); kasten(q, x - 0.06, y - 0.8, 1.07, 0.11, 0.03, "#a8744a"); oval(q, x + 0.48, y - 0.36, 0.05, 0.05, MESSING); } }
    for (const a of [1.2, 1.75]) { oval(q, O.bx + a, O.by - 0.06, 0.24, 0.08, "#a8485a"); oval(q, O.bx + a + 0.16, O.by - 0.1, 0.07, 0.065, "#f2e6e0"); }
    q.restore(); q.fillStyle = hoch(q, k.y, k.y + s * 0.5, [0, "rgba(10,6,30,.45)"], [1, "rgba(10,6,30,0)"]); q.fillRect(k.x, k.y, k.w, s * 0.5);
  }
  // Rechts daneben, nur im Querformat: der dunkle Flur
  function flurMalen(q) {
    const r = view.flur, s = view.s; nebenraum(q, r, { wand: "#6a5f7c", muster: "streifen", sockel: "#463c58", boden: "#6a4a3c" }, "flur"); q.save(); q.beginPath(); q.rect(r.x, r.y, r.w, r.h); q.clip(); q.translate(r.x, r.y); q.scale(s, s); const w = r.w / s, B = kern.BODEN;
    const tx = Math.max(0.5, w - 4.4); kasten(q, tx - 0.2, B - 7.7, 3.6, 7.5, 0.04, "#8a7468"); kasten(q, tx, B - 7.5, 3.2, 7.3, 0.02, "#17132c"); for (let i = 0; i < 9; i += 1) { q.fillStyle = `rgba(150,140,190,${0.1 + i * 0.022})`; q.fillRect(tx + i * 0.3, B - 1.0 - i * 0.55, 3.2 - i * 0.3, 0.12); } q.save(); q.beginPath(); q.moveTo(tx, B - 7.5); q.lineTo(tx - 0.0 + 1.1, B - 7.2); q.lineTo(tx + 1.1, B + 0.05); q.lineTo(tx, B - 0.2); q.closePath(); q.fillStyle = quer(q, tx, tx + 1.1, [0, "#a88a70"], [1, "#6f5648"]); q.fill(); oval(q, tx + 0.92, B - 3.6, 0.1, 0.1, MESSING); q.restore();
    if (w > 5.6) { const x = Math.min(tx - 1, 1.1); strich(q, [x, B - 0.1, x, B - 5.2], "#5f3f2e", 0.14); for (const a of [-0.5, 0.5]) strich(q, [x, B - 0.1, x + a, B], "#5f3f2e", 0.12); for (const a of [-0.55, 0.55]) kurve(q, [x, B - 4.6, x + a, B - 4.6, x + a, B - 5.1], "#5f3f2e", 0.1); q.beginPath(); q.moveTo(x + 0.1, B - 4.9); q.quadraticCurveTo(x + 0.95, B - 4.6, x + 0.9, B - 1.7); q.lineTo(x - 0.1, B - 1.6); q.quadraticCurveTo(x - 0.1, B - 3.8, x + 0.1, B - 4.9); q.fillStyle = quer(q, x, x + 0.9, [0, "#7a6a50"], [1, "#443a34"]); q.fill(); oval(q, x - 0.45, B - 5.15, 0.55, 0.13, "#3a3048"); kasten(q, x - 0.75, B - 5.6, 0.6, 0.42, 0.12, "#4a3f5a"); }
    q.restore(); q.fillStyle = "rgba(14,10,40,.5)"; q.fillRect(r.x, r.y, r.w, r.h);
  }

  // Das Zimmer und seine Dinge: einmal gemalt, dann nur noch aufgelegt. In das
  // Zimmerbild kommt auch alles, was bleibt: Scherben, Kratzer, Farbe.
  const raumBild = (R) => { let c = RAEUME.get(R); if (!c) { const s = view.s * view.dpr; c = leinwand(K.B * s, K.H * s); const q = c.getContext("2d"); q.setTransform(s, 0, 0, s, 0, 0); maleZimmer(q, R); RAEUME.set(R, c); for (const b of ABFALL.get(R) || []) b(q); } return c; };
  const ABFALL = new WeakMap();
  // Etwas bleibt für immer im Zimmer (auch wenn das Gerät gedreht und neu gemalt wird)
  function bleibt(R, f) { let l = ABFALL.get(R); if (!l) ABFALL.set(R, l = []); l.push(f); const c = RAEUME.get(R); if (c) { const q = c.getContext("2d"), s = view.s * view.dpr; q.setTransform(s, 0, 0, s, 0, 0); f(q); } }
  const artVon = (R, q) => (q.art === "ding" ? sorteVon(R, q) : [q.art === "leuchter" ? "krone" : q.art, 0]);
  const SONDER = { globus: maleGlobusKugel, kaktus: maleKaktus, wecker: maleWecker, krone: maleKronleuchter, robo: maleRobo };
  const MASS = { krone: [-0.95, -0.7, 1.9, 1.55], globus: [-0.5, -0.5, 1, 1], robo: [-0.7, -0.45, 1.4, 0.55] };
  function figur(name, farbe = 0) {
    const key = `${name}/${farbe}`; let F = FIGUR.get(key); if (F) return F; const [x, y, w, h] = MASS[name] || [-0.78, -1.48, 1.56, 1.6], s = view.s * view.dpr, c = leinwand(w * s, h * s), q = c.getContext("2d"); q.setTransform(s, 0, 0, s, -x * s, -y * s);
    if (!MASS[name]) oval(q, 0, 0.0, 0.34, 0.045, "rgba(10,6,24,.5)"); q.save(); if (SONDER[name]) SONDER[name](q); else DINGE[name][2](q, DINGE[name][1][farbe]); q.restore();
    FIGUR.set(key, F = { c, x, y, w, h, mitte: -0.46, teile: null, name }); return F;
  }
  const lege = (F, x, y, w = 0, um = 0) => { if (!w) { g.drawImage(F.c, x + F.x, y + F.y, F.w, F.h); return; } g.save(); g.translate(x, y + um); g.rotate(w); g.drawImage(F.c, F.x, F.y - um, F.w, F.h); g.restore(); };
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
  // Was sich nur im Bild bewegt: die Katze (Landen, Nachfedern, Spur), die
  // Schafe, das Tuch, das Erwachen.
  const KATZE = { rechts: 1, lande: 9, dy: 0, spur: [], gier: 0, wild: 0, blick: [0, 0], kratz: 0 }; let SCHAFE = [], zuckt = 0, TUCH = [], wach = 0, SCHLUSS = null, zappelt = 0, atem = 0, bellt = 0, gesagt = false;
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), m = state.ruck > 0 ? state.ruck * state.ruck * 5 : 0; wackel = [Math.sin(state.zeit * 71) * m, Math.cos(state.zeit * 57) * m];
    hausLegen(m); maleKammer(S); maleWelt(S, f); maleZahlen();
  }
  // Unter dem Zimmer braucht es das Haus nicht – ausser es wackelt gerade.
  function hausLegen(m) {
    const d = view.dpr, W = canvas.width, H = canvas.height, x0 = Math.ceil(view.ox * d) + 1, y0 = Math.ceil(view.oy * d) + 1, x1 = Math.floor((view.ox + K.B * view.s) * d) - 1, y1 = Math.min(H, Math.floor((view.oy + K.H * view.s) * d) - 1); g.setTransform(1, 0, 0, 1, 0, 0);
    if (m) { g.drawImage(haus, 0, 0); return; } for (const [x, y, w, h] of [[0, 0, W, y0], [0, y0, x0, y1 - y0], [x1, y0, W - x1, y1 - y0], [0, y1, W, H - y1]]) if (w > 0 && h > 0) g.drawImage(haus, x, y, w, h, x, y, w, h);
  }
  function maleWelt(S, f) {
    const R = S.raum, t = state.zeit, w = S.wechsel > 0 ? weich(1 - (S.wechsel - f) / (K.WECHSEL - 8)) : 1, weit = K.B + MAUER, d = view.dpr; g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.beginPath(); g.rect(view.ox, view.oy, K.B * view.s, K.H * view.s); g.clip();
    if (w < 1 && S.alt) { imZimmer(g, -w * weit); g.drawImage(raumBild(S.alt), 0, 0, K.B, K.H); maleRest(S.alt, f, t); for (const p of SCHERBEN) if (p.R === S.alt) scherbeMalen(g, p); g.fillStyle = "#5a4560"; g.fillRect(K.B, 0, MAUER, K.H); }
    imZimmer(g, (1 - w) * weit); g.drawImage(raumBild(R), 0, 0, K.B, K.H); maleDinge(S, R, f, t); for (const p of SCHERBEN) if (p.R === R) scherbeMalen(g, p);
    maleKatze(S, f, t, w); if (w >= 1) maleTeile(); malePunkt(S, f); if (SCHLUSS) maleSchluss(S); g.restore();
  }
  // Was im alten Zimmer noch steht, während es hinausgleitet
  function maleRest(R, f, t) { for (const q of R.d) if (q.z === 0 && !q.zaehlt) maleSonder(R, q, t, 0); if (R.robo) lege(figur("robo"), R.robo.x, kern.BODEN); }
  function maleSonder(R, q, t, z) {
    const x = q.x + z * Math.sin(t * 52 + q.id) * 0.022, w = z * Math.sin(t * 45 + q.id * 2) * 0.035;
    if (q.art === "hund") { g.save(); g.translate(x, q.y); if (!R.spiegel) g.scale(-1, 1); maleHund(g, Math.sin(t * 1.7) * 0.5 + 0.5, bellt); g.restore(); } else if (q.art === "leuchter") { const a = Math.sin(t * 0.9) * 0.02 + z * Math.sin(t * 20) * 0.03; g.save(); g.translate(q.x, 0.15); g.rotate(a); strich(g, [0, 0, 0, q.y - 0.65], dunkel(MESSING, 0.1), 0.035); g.translate(-q.x, -0.15); lege(figur("krone"), q.x, q.y); g.restore(); } else if (q.art === "zipfel") { const b = R.bretter[q.brett]; maleTuch(g, b, q.x < (b.x0 + b.x1) / 2); } else if (q.art === "wecker" && SCHLUSS?.grund === "wecker") lege(figur("wecker"), q.x + Math.sin(t * 90) * 0.06, q.y - Math.abs(Math.sin(t * 24)) * 0.12, Math.sin(t * 70) * 0.16); else lege(figur(q.art), x, q.y, w);
  }
  function maleDinge(S, R, f, t) {
    const B = zielt(S), z = (q) => (B && (B.direkt | B.m) & (1 << q.id) ? 1 : 0);
    for (const q of R.d) if (q.art === "zipfel" && q.z === 0) maleSonder(R, q, t, 0); for (const T of TUCH) if (T.R === R) maleTuch(g, T.b, T.li, weich(T.t / 0.42) * 1.0);
    if (R.robo) lege(figur("robo"), lerp(R.robo.px, R.robo.x, f), kern.BODEN);
    for (const q of R.d) { if (q.z !== 0 || q.art === "zipfel") continue; const k = z(q); if (q.art !== "ding") { if (q.art === "globus") lege(figur("globus"), q.x + k * Math.sin(t * 52) * 0.022, q.y - 0.6); else maleSonder(R, q, t, k); continue; } const [n, c] = sorteVon(R, q), x = lerp(q.px, q.x, f); lege(figur(n, c), x + k * Math.sin(t * 52 + q.id) * 0.02, q.y, k * Math.sin(t * 45 + q.id * 2) * 0.045); }
    // Was gerade fällt, ist vor allem anderen.
    for (const q of R.d) { if (q.z !== 1) continue; const x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f); if (q.warte > 0) { const [n, c] = artVon(R, q); lege(figur(n, c), x + Math.sin(t * 60) * 0.03, y); continue; } q.w = (q.w || 0) + (q.vw ||= q.art === "leuchter" ? 0.0 : q.art === "globus" ? Math.sign(q.vx) * 0.38 : (q.vx >= 0 ? 1 : -1) * (0.07 + streu(q.id + q.sorte) * 0.15)) * bildK; if (q.art === "leuchter") lege(figur("krone"), x, y, Math.sin(t * 9) * 0.1); else if (q.art === "globus") lege(figur("globus"), x, y - 0.46, q.w); else { const [n, c] = sorteVon(R, q); lege(figur(n, c), x, y, q.w, -0.46); } }
  }
  let bildK = 1;
  // Was die Katze jetzt träfe: Es zittert schon leise.
  function zielt(S) { if (!S.da || S.flug || S.wechsel || S.wach || S.pause) return null; const [x, y] = kern.drin(S.zx, S.zy); return kern.laenge(x - S.x, y - S.y) < 0.5 ? null : kern.bahn(S.raum, S.x, S.y, x, y); }
  function maleKatze(S, f, t, w) {
    const M = KATZE; if (M.spur.length) { g.globalCompositeOperation = "lighter"; for (const p of M.spur) { const a = Math.max(0, 1 - p.t / 0.28), v = g.createLinearGradient(p.x0, p.y0, p.x1, p.y1); v.addColorStop(0, "rgba(120,150,255,0)"); v.addColorStop(1, `rgba(150,175,255,${0.34 * a})`); const l = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1, nx = -(p.y1 - p.y0) / l * 0.3 * a, ny = (p.x1 - p.x0) / l * 0.3 * a; g.beginPath(); g.moveTo(p.x0, p.y0); g.lineTo(p.x1 + nx, p.y1 + ny); g.lineTo(p.x1 - nx, p.y1 - ny); g.closePath(); g.fillStyle = v; g.fill(); } g.globalCompositeOperation = "source-over"; }
    let x = lerp(S.px, S.x, f), y = lerp(S.py, S.y, f); const sp = M.rechts; g.save();
    if (w < 1 && S.alt) { // Von Zimmer zu Zimmer in einem einzigen grossen Satz
      const weit = K.B + MAUER; x = lerp(S.ax - weit, S.x, w) ; y = lerp(S.ay, S.y, w) - Math.sin(w * Math.PI) * 1.5; x = clamp(x, -weit - 1 + w * 2, K.B); const x2 = lerp(S.ax, S.x + 0, w); imZimmer(g); g.translate(x2, y); g.rotate(clamp((w - 0.5) * 0.7, -0.5, 0.5)); katzeFlug(g, t, w, 1); g.restore(); return; }
    g.translate(x, y);
    if (S.flug) { const F = S.flug, a = Math.atan2(F.y1 - F.y0, F.x1 - F.x0), um = Math.cos(a) < 0 ? -1 : 1; g.rotate(a); g.scale(1, um); const k = Math.min(1, F.s / 1.2); g.scale(0.8 + 0.28 * k, 1.1 - 0.16 * k); katzeFlug(g, t, 1, um); g.restore(); return; }
    if (M.lande < 0.09) g.translate(0, M.dy * -(1 - M.lande / 0.09)); const fe = Math.max(0, 1 - M.lande / 0.2); g.scale(sp, 1); const [bx, by] = M.blick;
    if (S.pause > 0) { g.translate(0, -Math.sin(clamp((26 - S.pause) / 12, 0, 1) * Math.PI) * 0.5); katzeSchreck(g, t, sp); } else if (SCHLUSS && S.halt !== "wand") katzePutz(g, t, sp, SCHLUSS.t > 0.5 ? 1 : 0); else if (S.halt === "wand") katzeWand(g, t, bx * sp, by, SCHLUSS ? 0 : M.wild, sp); else katzeLauer(g, t, bx * sp, by, M.wild, sp, fe, clamp(((sp > 0 ? x : K.B - x) - 0.75) / 0.6, 0, 1));
    g.restore();
  }
  // Der rote Punkt: ein heller Kern, ein Hof, grösser als die Fingerkuppe, und er flimmert wie echt.
  let hof = null; function malePunkt(S, f) {
    // Losgelassen leuchtet er dort weiter, bis die Katze ihn hat.
    const F = S.flug; if ((!S.da && !(F && !F.selbst)) || S.wach) return; let x = S.da ? lerp(S.pzx, S.zx, f) : F.x1, y = S.da ? lerp(S.pzy, S.zy, f) : F.y1; if (S.da && state.phase === "spiel" && !state.autopilot && zeiger.da) [x, y] = zuWelt(zeiger.x, zeiger.y); x = clamp(x, 0.1, K.B - 0.1); y = clamp(y, 0.1, K.H - 0.1);
    if (!hof) { hof = leinwand(160, 160); const q = hof.getContext("2d"), v = q.createRadialGradient(80, 80, 2, 80, 80, 80); v.addColorStop(0, "rgba(255,90,70,.95)"); v.addColorStop(0.1, "rgba(255,40,40,.75)"); v.addColorStop(0.3, "rgba(235,20,40,.34)"); v.addColorStop(0.55, "rgba(215,10,50,.15)"); v.addColorStop(1, "rgba(200,0,50,0)"); q.fillStyle = v; q.fillRect(0, 0, 160, 160); }
    const k = Math.max(1.5, 46 / view.s) * (1 + Math.sin(state.zeit * 31) * 0.04); g.globalCompositeOperation = "lighter"; g.drawImage(hof, x - k, y - k, 2 * k, 2 * k); g.globalCompositeOperation = "source-over"; oval(g, x, y, 0.115, 0.115, "#ff3a34"); oval(g, x, y, 0.062, 0.062, "#fff0ea");
  }

  // Nebenan: das Bett, der Traum und seine Schafe
  const traumOrt = () => { const O = bettOrt(), k = view.kammer, e = view.e; return { x: k.x + O.tx * e, y: k.y + (O.ty + 1.1) * e, w: 4.7 * e, h: 1.4 * e }; };
  const PLAETZE = [[0.62, 2.16], [1.42, 2.24], [2.24, 2.2], [3.06, 2.26], [3.86, 2.16], [1.0, 1.66], [1.84, 1.7], [2.66, 1.68], [3.46, 1.7]];
  let wolke = null, wolkeE = 0; function maleWolke(q) {
    const P = [[0.7, 1.9, 0.62], [0.95, 1.05, 0.72], [1.85, 0.72, 0.72], [2.85, 0.74, 0.74], [3.8, 1.02, 0.7], [4.05, 1.85, 0.62], [3.3, 2.3, 0.55], [2.35, 2.36, 0.56], [1.4, 2.34, 0.54]]; for (const [x, y, r] of P) oval(q, x + 0.03, y + 0.07, r + 0.03, r + 0.02, "rgba(12,8,40,.35)"); for (const [x, y, r] of P) oval(q, x, y, r, r, "#e4e8fb"); q.beginPath(); rund(q, 0.5, 0.8, 3.8, 1.8, 0.5); q.fillStyle = "#e4e8fb"; q.fill();
    q.save(); q.beginPath(); for (const [x, y, r] of P) { q.moveTo(x + r - 0.11, y); q.arc(x, y, r - 0.11, 0, TAU); } q.rect(0.7, 0.9, 3.4, 1.5); q.clip(); q.fillStyle = hoch(q, 0, 2.9, [0, "#9fd0f0"], [0.55, "#e2f0dc"], [1, "#e2f0dc"]); q.fillRect(0, 0, 5, 3); oval(q, 3.55, 0.72, 0.24, 0.24, "#fbe9a8"); oval(q, 1.1, 2.6, 2.2, 1.18, "#a4cf7c"); oval(q, 3.6, 2.7, 2.2, 1.22, "#8cc06c"); oval(q, 2.2, 3.2, 3.4, 1.2, "#78b05c"); for (let i = 0; i < 12; i += 1) oval(q, 0.3 + streu(i) * 4.3, 2.1 + streu(i * 3) * 0.6, 0.03, 0.025, i % 2 ? "#fff6c0" : "#f2b0c0"); q.restore();
  }
  function maleKammer(S) {
    const k = view.kammer, e = view.e, O = bettOrt(), t = state.zeit, d = view.dpr; g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.beginPath(); g.rect(k.x, k.y, k.w, k.h); g.clip(); imRaum(g, k, e);
    const stufe = S.schafe >= 4 ? 0 : S.schafe >= 2 ? 1 : 2; g.save(); g.translate(O.bx, O.by); if (SCHLUSS && SCHLUSS.t > 0.45) { /* Das Bett ist leer: er steht schon in der Tür */ kurve(g, [1.3, -0.84, 2.2, -1.25, 3, -0.7], DECKE, 0.34); kurve(g, [2.3, -0.9, 3.3, -1.2, 4.3, -0.8], dunkel(DECKE, 0.16), 0.3); } else maleSchlaefer(g, t, stufe, wach, zuckt); g.restore();
    if (wach) { g.globalCompositeOperation = "lighter"; g.fillStyle = `rgba(255,190,110,${0.2 * wach})`; g.fillRect(0, 0, k.w / e, k.h / e); g.globalCompositeOperation = "source-over"; }
    // Der Traum: Blasen vom Kopf hinauf, dann die Weide. Beim Aufwachen zerplatzt er.
    const a = 1 - weich(wach * 1.4); if (a > 0) {
      if (!wolke || wolkeE !== e * d) { wolkeE = e * d; wolke = leinwand(4.9 * e * d, 3.1 * e * d); const q = wolke.getContext("2d"); q.setTransform(e * d, 0, 0, e * d, 0, 0); maleWolke(q); }
      g.globalAlpha = a; const sx = O.tx, sy = O.ty + Math.sin(t * 0.8) * 0.04, K0 = [O.bx + 1.0, O.by - 1.95], B = view.quer ? [[0.1, -0.1, 0.1], [0.3, -0.42, 0.15]] : [[0.5, -0.12, 0.09], [1.35, -0.2, 0.12], [2.35, -0.1, 0.15], [3.2, 0.02, 0.18]]; for (const [u, v, r] of B) oval(g, K0[0] + u, Math.max(0.2, K0[1] + v + Math.sin(t * 1.2 + u) * 0.03), r, r * 0.9, "#e4e8fb");
      g.save(); g.translate(sx, sy); const z = 1 + (1 - a) * 0.3; g.translate(2.4, 1.5); g.scale(z, z); g.translate(-2.4, -1.5); g.drawImage(wolke, 0, 0, 4.9, 3.1); for (const q of [...SCHAFE].sort((p, r) => p.y - r.y)) { g.save(); g.globalAlpha = a * q.a; g.translate(q.x, q.y - q.h); const gr = (0.6 + (q.y - 1.6) * 0.34) * 1.08; g.scale(gr * q.dir, gr); g.rotate(q.w || 0); maleSchaf(g, q.lauf, q.angst); g.restore(); } g.restore(); g.globalAlpha = 1;
    }
    g.restore();
  }
  // Ein Schaf für jedes, das der Kern zählt. Neue hüpfen von links herein, Vertriebene rennen rechts hinaus.
  function schafeStellen(n) { SCHAFE = []; for (let i = 0; i < n; i += 1) SCHAFE.push(schafNeu(i, false)); }
  const schafNeu = (i, kommt, warte = 0) => ({ platz: i, x: kommt ? -0.6 : PLAETZE[i][0], y: PLAETZE[i][1], h: 0, a: kommt ? 0 : 1, art: kommt ? "kommt" : "da", t: -warte, lauf: i * 1.7, angst: 0, dir: 1, w: 0 });
  function schafeTakt(S, dt) {
    const t = state.zeit; for (let i = SCHAFE.length - 1; i >= 0; i -= 1) { const q = SCHAFE[i], [zx] = PLAETZE[q.platz]; q.t += dt;
      if (q.art === "da") { q.lauf = Math.sin(t * 0.7 + q.platz) * 0.6; q.h = zuckt > 0.2 ? Math.abs(Math.sin(t * 22 + q.platz)) * 0.08 : 0; q.angst = S.schafe <= 2 ? 0.6 : zuckt; q.dir = Math.sin(t * 0.23 + q.platz * 2.1) > -0.4 ? 1 : -1; }
      if (q.art === "kommt" && q.t > 0) { const k = Math.min(1, q.t / 0.55); q.a = Math.min(1, k * 4); q.x = lerp(-0.5, zx, k); q.h = Math.abs(Math.sin(k * Math.PI * 3)) * 0.34; q.lauf = q.t * 26; if (k >= 1) q.art = "da"; }
      if (q.art === "flieht") { const k = q.t / 0.75; q.x += dt * (2.2 + k * 6); q.h = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.9; q.lauf = q.t * 40; q.angst = 1; q.w = -0.3 + k * 0.6; q.a = clamp((1 - k) * 2.4, 0, 1); q.dir = 1; if (k >= 1) SCHAFE.splice(i, 1); } }
  }
  function maleSchluss(S) {
    const t = SCHLUSS.t, an = clamp(t * 7, 0, 1) * (t < 0.1 ? 0.5 : 1), li = SCHLUSS.links; if (an > 0) { const x = li ? 0 : K.B, v = g.createRadialGradient(x, 4, 1, x, 6, 14); v.addColorStop(0, `rgba(255,206,130,${0.4 * an})`); v.addColorStop(0.5, `rgba(255,186,110,${0.24 * an})`); v.addColorStop(1, `rgba(255,170,100,${0.12 * an})`); g.globalCompositeOperation = "lighter"; g.fillStyle = v; g.fillRect(0, 0, K.B, K.H); g.globalCompositeOperation = "source-over"; }
    const k = clamp((t - 0.35) / 0.34, 0, 1); if (k > 0) { const u = 1 - (1 - k) ** 3, x = li ? lerp(-2, 1.75, u) : lerp(K.B + 2, K.B - 1.75, u); g.save(); g.translate(x, kern.BODEN + 0.12); g.scale(li ? 1 : -1, 1); g.rotate((1 - k) * 0.12 - Math.sin(Math.min(1, (t - 0.69) * 5) * Math.PI) * (k >= 1 && t < 0.9 ? 0.04 : 0)); g.scale(1.16, 1.16); maleMensch(g, t); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const KLANG = { porzellan: "laserpunkt.porzellan", glas: "laserpunkt.glas", ton: "laserpunkt.ton", gips: "laserpunkt.ton", holz: "laserpunkt.holz", blech: "laserpunkt.blech", papier: "laserpunkt.papier", gummi: "laserpunkt.gummi", farbe: "laserpunkt.farbe" };
  // Scherben, deren Fall niemand gesehen hat (vorgespult): Sie liegen schon da.
  function hinlegen(R, q) { if (!view.cssW || (q.art !== "ding" && q.art !== "leuchter" && q.art !== "globus")) return; const a = artVon(R, q), F = figur(a[0], a[1]), mat = q.art === "ding" ? DINGE[a[0]][0] : q.art === "leuchter" ? "glas" : "holz"; for (const t of stuecke(F, mat)) liegen({ R, t, x: clamp(q.x + zufallig(-1.3, 1.3), 0.3, K.B - 0.3), y: kern.BODEN + zufallig(-0.16, 0.2) - (t.ganz ? 0.3 : 0), w: t.ganz ? Math.PI / 2 : zufallig(0, TAU) }); }
  function aufprall(S, e) {
    const R = S.raum, q = R.d[e.id], art = artVon(R, q), F = figur(art[0], art[1]), mat = q.art === "globus" ? "holz" : q.art === "leuchter" ? "glas" : DINGE[art[0]][0], farbe = q.art === "ding" ? DINGE[art[0]][1][art[1]] : q.art === "leuchter" ? "#dfe9f6" : "#4f8fb4"; if (state.stumm) { hinlegen(R, q); return; }
    if (q.art === "globus" || q.art === "leuchter") F.mitte = 0; zerspringen(R, F, mat, q.x, q.y, q.vx, q.w || 0); const y = kern.BODEN - 0.1;
    funken(q.x, y, mat === "papier" ? 5 : 9, 5, hell(farbe, 0.4), { eckig: true, r: 0.07, leben: 0.75, fall: 22, auf: 4, boden: true, flach: 0.7 }); funken(q.x, y, 5, 1.6, "rgba(200,196,230,.5)", { r: 0.24, leben: 0.55, bremse: 3, flach: 0.3, auf: 0.5, a: 0.4 });
    if (mat === "farbe") { const f = farbe, x = q.x, n = q.sorte; funken(x, y, 16, 7, f, { r: 0.1, leben: 0.8, fall: 20, auf: 5 }); bleibt(R, (c) => { oval(c, x, 11.78, 0.95, 0.16, f); for (let i = 0; i < 12; i += 1) { const w = -0.2 - streu(n + i) * 2.8, l = 0.5 + streu(n + i * 3) * 1.5; oval(c, x + Math.cos(w) * l, 11.5 + Math.sin(w) * l, 0.06 + streu(i + n) * 0.13, 0.06 + streu(i * 5 + n) * 0.12, f); } }); }
    if (mat === "glas" && DINGE[art[0]] && art[0] === "glas") { const f = farbe, x = q.x; bleibt(R, (c) => { oval(c, x, 11.8, 0.6, 0.09, alpha(f, 0.85)); oval(c, x + 0.5, 11.74, 0.16, 0.05, alpha(f, 0.85)); }); } if (art[0] === "flasche") { const x = q.x; bleibt(R, (c) => { oval(c, x, 11.82, 0.7, 0.08, "rgba(96,20,40,.8)"); }); }
    const k = e.k || 1; ruck(q.art === "leuchter" ? 1 : 0.32 + Math.min(0.4, k * 0.06)); ton(q.art === "leuchter" ? "laserpunkt.leuchter" : KLANG[mat], { hoehe: 0.86 + Math.min(k, 9) * 0.045, laut: 0.8 }, 26);
  }
  function ereignisse(S) {
    if (!S.ereignis.length) return; const M = KATZE;
    for (const e of S.ereignis) {
      if (e.art === "sprung") { M.start = [S.px, S.py]; M.rechts = S.rechts ? 1 : -1; ton(e.selbst ? "laserpunkt.schnattern" : "laserpunkt.sprung", { hoehe: 1.25 - e.l * 0.035 }); if (!state.stumm) funken(S.px, S.py + 0.4, 4, 1.4, "#b9b4d6", { r: 0.1, leben: 0.35, a: 0.4, flach: 0.4 }); }
      if (e.art === "weg" && !state.stumm) { const q = S.raum.d[e.id]; funken(q.x, q.y - 0.5, 3, 3, "#f0ecff", { r: 0.05, leben: 0.3 }); }
      if (e.art === "landung") { M.lande = 0; M.dy = e.y; gesagt = false; ton(e.halt === "wand" ? "laserpunkt.krallen" : "laserpunkt.landung", {}, 60); if (e.halt === "wand") { const R = S.raum, x = S.x, y = S.y; bleibt(R, (c) => { for (const [a, b] of [[-0.42, -0.6], [0.42, -0.6], [-0.38, 0.58], [0.38, 0.58]]) for (let i = -1; i < 2; i += 1) strich(c, [x + a + i * 0.06, y + b - 0.05, x + a + i * 0.06 - 0.01, y + b + 0.22], "rgba(240,232,216,.4)", 0.02); }); } }
      if (e.art === "scherbe") { aufprall(S, e); const q = S.raum.d[e.id]; zahl(`+${e.k}`, q.x + [0, 0.5, -0.5, 0.2][e.k % 4], 11 - ((e.k - 1) % 5) * 0.5, e.k > 4 ? "#ffd76a" : "#ffffff", 0.52 + Math.min(e.k, 9) * 0.07); }
      if (e.art === "krach") aufprall(S, e);
      if (e.art === "summe" && e.n >= 4) zahl(String(e.punkte), K.B / 2, 8.9, "#ffd76a", 1.1 + Math.min(1, e.n * 0.08), 1.15);
      if (e.art === "schaf") { zuckt = 1; const q = SCHAFE.filter((p) => p.art !== "flieht").sort((a, b) => b.platz - a.platz)[0]; if (q) { q.art = "flieht"; q.t = 0; q.a = 1; } if (state.stumm) schafeStellen(Math.max(0, e.rest)); ton("laserpunkt.schaf", { hoehe: 0.9 + Math.random() * 0.2 }, 120); if (e.rest > 0 && e.rest < 4) ton("laserpunkt.murmeln", { hoehe: 1 + (3 - e.rest) * 0.1 }, 900); zittern(14); }
      if (e.art === "tuch") { const R = S.raum, q = R.d[e.id], b = R.bretter[e.brett]; TUCH.push({ R, b, li: q.x < (b.x0 + b.x1) / 2, t: 0 }); ton("laserpunkt.tuch"); }
      if (e.art === "weg" && e.was === "globus") ton("laserpunkt.kugel"); if (e.art === "miau") { ton("laserpunkt.miau"); ruck(0.3); } if (e.art === "hund") { bellt = 1; ton("laserpunkt.bellen"); } if (e.art === "wecker") ton("laserpunkt.wecker");
      if (e.art === "zimmer") { M.lande = 9; M.spur.length = 0; M.rechts = S.rechts ? 1 : -1; TUCH = TUCH.filter((T) => T.R === S.alt); for (const p of TEILE) p.leben = 0; const da = SCHAFE.filter((q) => q.art !== "flieht"); for (let i = da.length, k = 0; i < S.schafe; i += 1, k += 1) SCHAFE.push(schafNeu(i, true, 0.15 + k * 0.1)); ton("laserpunkt.zimmer"); }
      if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Was sich nur im Bild rührt
  function bildTakt(dt) {
    const S = lauf(); if (!S) return; const M = KATZE, t = state.zeit; bildK = Math.min(3, dt * 60); M.lande += dt; zuckt = Math.max(0, zuckt - dt * 2.2); scherbenTakt(dt); schafeTakt(S, dt); for (let i = TUCH.length - 1; i >= 0; i -= 1) { TUCH[i].t += dt; if (TUCH[i].t > 0.42) TUCH.splice(i, 1); }
    wach = S.wach ? Math.min(1, wach + dt * 3) : 0; if (SCHLUSS) { SCHLUSS.t += dt; if (SCHLUSS.t >= 0 && !SCHLUSS.licht) { SCHLUSS.licht = true; ton("laserpunkt.ende"); } } if (bellt && !S.wach) bellt = 0;
    if (S.flug) { const l = M.spur[M.spur.length - 1]; if (l && l.J === S.flug.J) { l.x1 = S.x; l.y1 = S.y; } else M.spur.push({ J: S.flug.J, x0: S.flug.x0, y0: S.flug.y0, x1: S.x, y1: S.y, t: 0 }); } for (const p of M.spur) if (!S.flug || p.J !== S.flug.J) { if (!p.fertig) { p.fertig = true; if (M.lande < 0.05) { p.x1 = S.px; p.y1 = S.py - M.dy; } } p.t += dt; } while (M.spur.length && M.spur[0].t > 0.28) M.spur.shift();
    // Der Blick folgt dem Punkt ohne Verzug; ohne Punkt schaut sie dorthin, wo er zuletzt war.
    const da = S.da && !S.wach, dx = S.zx - S.x, dy = S.zy - S.y + 0.2, l = Math.hypot(dx, dy) || 1, z = S.wechsel > 0 ? [0.6 * M.rechts, 0] : SCHLUSS ? [SCHLUSS.links ? -0.9 : 0.9, -0.5] : [clamp(dx / Math.max(1.4, l), -1, 1), clamp(dy / Math.max(1.4, l), -1, 1)]; if (da) M.blick = z; else { const k = Math.min(1, dt * 7); M.blick = [lerp(M.blick[0], z[0] * 0.7 + Math.sin(t * 0.9) * 0.2, k), lerp(M.blick[1], z[1] * 0.6, k)]; }
    if (!S.flug && Math.abs(M.blick[0]) > 0.14 && !S.pause) M.rechts = M.blick[0] > 0 ? 1 : -1; if (S.flug) M.rechts = S.rechts ? 1 : -1;
    const u = 1 - S.geduld / Math.max(1, S.voll), soll = S.wach ? 0 : clamp(Math.max(0, (u - 0.34) / 0.66) ** 1.4 + (da ? 0.16 : 0), 0, 1); M.wild = soll; if (!gesagt && u > 0.66 && !S.wach && !S.wechsel) { gesagt = true; ton("laserpunkt.schnattern", { hoehe: 1, laut: 0.7 }); }
    // Was gleich getroffen würde, klirrt leise, sobald etwas dazukommt.
    const B = S === state.S && state.phase === "spiel" ? zielt(S) : null, m = B ? B.direkt | B.m : 0; if (m & ~zappelt) ton("laserpunkt.klirr", { hoehe: 0.9 + kern.zahl(m) * 0.05 }, 70); zappelt = m;
    atem += dt; if (!S.wach && !state.demo && S.schafe >= 4 && atem > 4.2 && state.phase === "spiel") { atem = 0; ton("laserpunkt.schnarchen"); }
    // Das nächste Zimmer wird gemalt, solange hier noch Ruhe ist.
    if (S.kommt && !RAEUME.has(S.kommt) && !S.flug && !S.wechsel && !SCHERBEN.length && view.cssW && !state.stumm) raumBild(S.kommt);
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, laerm: 2.1 }, ENDE_SONST = 2.5;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund; if (e.grund !== "zeit") SCHLUSS = { t: e.grund === "laerm" ? 0 : -0.5, licht: false, grund: e.grund, links: S.x > K.B / 2 };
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
  function handLesen(H) {
    const L = zeiger.los.shift(), [x, y] = zuWelt(...(L || [zeiger.x, zeiger.y])); if (L) zeiger.nr = (zeiger.nr + 1) % 4;
    if (L || zeiger.da) { H.a = Math.round(clamp(x, 0, K.B) * K.FEIN); H.b = Math.round(clamp(y, 0, K.H) * K.FEIN); } H.c = zeiger.nr * 2 + (zeiger.da ? 1 : 0);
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
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  // [Saat, ab welchem Zimmer]
  const DEMO_SAATEN = [[11, 2], [6, 4], [1, 6]], DEMO_S = 30, demoDa = (S, nr) => S.nr >= nr && !S.wechsel && S.laut > 0 && S.sprung.size === 0 && S.raum.d.some((q) => q.z === 2);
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
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; SCHERBEN = []; TUCH = []; SCHLUSS = null; wach = zuckt = bellt = 0; zappelt = 0; gesagt = false; atem = 2; const S = lauf(), M = KATZE; M.spur.length = 0; M.lande = 9; M.wild = 0; M.rechts = S?.rechts === false ? -1 : 1; M.blick = [0.6 * M.rechts, 0]; if (S) { schafeStellen(Math.max(0, S.schafe)); if (!ABFALL.has(S.raum)) for (const q of S.raum.d) if (q.z === 2) hinlegen(S.raum, q); }
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    if (state.phase === "spiel" && !state.endet) tastenTakt(dt); teileTakt(dt); bildTakt(dt); if (!state.demo) kulissenTakt(state.S);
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
  const PROMPT = `Zeig und ${MAUS ? "klick" : "lass los"}: Die Katze springt hin und räumt ab. Jeder laute Sprung vertreibt ein Schaf, egal wie viel fällt. Sind alle fort, wacht jemand auf.`;
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", laerm: "Der Lärm hat jemanden geweckt", hund: "Der Hund hat gebellt", wecker: "Der Wecker hat geklingelt" };
  // Wie die Zahl zustande kam: kleine, mittlere und grosse Sprünge
  function rechnung(S) {
    const z = [["Sprünge mit 1 oder 2", "klein"], ["Sprünge mit 3 oder 4", "mittel"], ["Sprünge mit 5 und mehr", "gross"]].filter(([, k]) => S.gross[k]).map(([was, k]) => ({ was, mal: String(S.gross[k][0]), punkte: S.gross[k][1] }));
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
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "laserCat", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "laserCat", host, art: "tempo", fassung: "h1", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: die ersten Zimmer mit allem, was darin steht – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < Math.min(10, n); i += 1) { const R = S.raum; l.push(`${R.thema}${R.spiegel ? "'" : ""}:${R.d.map((q) => `${q.art[0]}${q.x.toFixed(2)},${q.y.toFixed(2)},${q.sorte}`).join(" ")}`); S.alt = null; S.nr += 1; S.raum = S.kommt; S.kommt = kern.zimmer(S, S.nr + 1); } return l.join(" | "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLaserpunkt = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, zeiger, zuBild, zuWelt, anfang, schluss, rechnung, raumBild, zielt, traumOrt, DEMO_SAATEN, demoDa,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
