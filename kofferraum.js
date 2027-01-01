/*
 * kofferraum.js – Kofferraum
 * ---------------------------------------------------------------------------
 * Ferienbeginn auf dem Parkplatz vor dem Bahnübergang. Ein Auto nach dem
 * andern setzt rückwärts heran, der Kofferraum steht offen, das Gepäck liegt
 * davor. Ziehen legt ein Stück hinein, antippen dreht es. Ist der Kofferraum
 * randvoll, geht der Deckel von selbst zu; ab halb voll darf man ihn auch
 * vorher zumachen. Dann zählt er aber fast nichts, und was übrig ist, bleibt
 * auf dem Platz liegen.
 *
 * Punkte: randvoll die Zahl der Felder mal die Tafel des Platzwarts (×2 bis
 * ×9; jeder randvolle hebt sie um eins, jeder andere halbiert die Serie),
 * sonst n³ / alle². Das Nummernschild zeigt laufend, was es jetzt gäbe.
 *
 * Aus ist es, wenn die Schlange bis aufs Gleis reicht: Sechs Autos haben auf
 * der Strasse Platz. Sie kommen immer rascher.
 *
 * Es geht immer genau auf: Das Gepäck entsteht rückwärts, indem der Kofferraum
 * in Stücke zerlegt wird. Mit der Zeit kommen andere Autos (Radkästen,
 * Ersatzrad, Trennwand, schlafende Katze), der Dackel, der nicht lange sitzen
 * bleibt, und Kinder, die noch etwas nachbringen. Alle drei Autos wechselt die
 * Jahreszeit und mit ihr das Gepäck.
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
    const { min, max } = Math;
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
    //   LEGEN   Stück + 16 × Spalte + 256 × Zeile (wie es gerade gedreht ist)
    //   DREHEN  Stück: eine Vierteldrehung nach rechts, draussen wie drinnen
    //   NEHMEN  Stück: wieder heraus
    //   ZU      Deckel zu (erst wenn er mindestens halb voll ist)
    const TU = { START: 0, LEGEN: 1, DREHEN: 2, NEHMEN: 3, ZU: 4, SCHLUSS: 7 };
    //   PLATZ   so viele Autos haben vor dem Gleis Platz; das nächste steht darauf
    //   HUND    so viele Schritte bleibt der Dackel sitzen
    //   MAL_MAX weiter steigt die Tafel des Platzwarts nicht
    const K = { TAKT_MS, PLATZ: 6, HUND: 330, NACH: 170, MAL_MAX: 9, FERIEN: 3 };

    // ------------------------------------------------------------------
    // Das Gepäck: Formen aus Zellen. Gespiegelt wird nie, nur gedreht.
    // ------------------------------------------------------------------
    const F = { E1: 0, I2: 1, I3: 2, I4: 3, O4: 4, R6: 5, V3: 6, L4: 7, J4: 8, T4: 9, P5: 10, U5: 11, S4: 12, Z4: 13, RING: 14, HUND: 15 };
    const ROH = [
      [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2]], [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0]],
    ];
    // Je Form vier Drehungen: { z: Zellen, w, h, s: woran man gleiche erkennt }
    const FORM = ROH.map((roh) => {
      const l = []; let z = roh;
      for (let r = 0; r < 4; r += 1) {
        const w = z.reduce((m, q) => Math.max(m, q[0]), 0) + 1, h = z.reduce((m, q) => Math.max(m, q[1]), 0) + 1, sort = [...z].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        l.push({ z: sort, w, h, s: sort.map((q) => q[0] + 8 * q[1]).join(",") }); z = z.map(([x, y]) => [h - 1 - y, x]);
      }
      return l;
    });
    const zellen = (f) => ROH[f].length;
    const gleich = (f, a, b) => FORM[f][a].s === FORM[f][b].s;

    // ------------------------------------------------------------------
    // Die Autos: wie der Kofferraum geschnitten ist
    // ------------------------------------------------------------------
    // k: Karte (# frei, . Blech), wand: Trennwand vor dieser Spalte, ding: was
    // schon drinliegt ({ art, x, y, w, h }), n: so viele Stücke sind es etwa
    const AUTO = [
      { n: "winzling", k: ["###", "###"] },
      { n: "klein", k: ["###", "###", "###"] },
      { n: "stadt", k: ["####", "####", "####"] },
      { n: "kombi", k: ["####", "####", "####", "####"] },
      { n: "oldtimer", k: [".###.", "#####", "#####", ".###."] },
      { n: "cabrio", k: [".####.", "######", "######"] },
      { n: "radkasten", k: ["#####", "#####", ".###.", "#####"] },
      { n: "camper", k: ["#####", "#####", "#####", "#####"], wand: 3 },
      { n: "bus", k: ["#####", "#####", "#####", "#####", "#####"] },
      { n: "reisecar", k: ["#######", "#######", "#######"] },
      { n: "ersatzrad", k: ["#####", "#..##", "#..##", "#####"], ding: { art: "rad", x: 1, y: 1, w: 2, h: 2 } },
      { n: "katze", k: ["#####", "#####", "###..", "#####"], ding: { art: "katze", x: 3, y: 2, w: 2, h: 1 } },
    ].map((a) => ({ ...a, w: a.k[0].length, h: a.k.length, zellen: a.k.join("").replace(/\./g, "").length }));
    const A = {}; AUTO.forEach((a, i) => { A[a.n] = i; });

    // Was wann kommt: Die ersten neun sind gesetzt, danach würfelt die Saat.
    //   a Auto, n Stücke (von, bis), f welche Formen (0 Rechtecke bis 3 alles),
    //   d ob die Sachen verdreht daliegen, hund, nach (ein Kind bringt eins nach), ring
    const FOLGE = [
      { a: A.klein, n: [3, 3], f: 0, d: 0 }, { a: A.klein, n: [3, 4], f: 1, d: 0 }, { a: A.stadt, n: [4, 4], f: 1, d: 1 },
      { a: A.winzling, n: [1, 1], f: 0, d: 0 }, { a: A.kombi, n: [5, 5], f: 1, d: 1 }, { a: A.stadt, n: [4, 5], f: 1, d: 1, hund: true },
      { a: A.oldtimer, n: [5, 6], f: 2, d: 1 }, { a: A.stadt, n: [4, 5], f: 2, d: 1, nach: true }, { a: A.ersatzrad, n: [5, 6], f: 2, d: 1 },
    ];
    const MITTEL = [A.stadt, A.kombi, A.oldtimer, A.ersatzrad, A.cabrio, A.radkasten], GROSS = [A.camper, A.bus, A.reisecar, A.katze, A.radkasten];
    // Das nächste Auto der Schlange. vor: das davor (nie zweimal dasselbe)
    function autoArt(z, nr, vor) {
      if (nr <= FOLGE.length) return FOLGE[nr - 1];
      const t = (nr - FOLGE.length - 1) % 5, wahl = (l) => { let a = l[Math.floor(z() * l.length)]; if (vor && a === vor.a) a = l[(l.indexOf(a) + 1) % l.length]; return a; };
      if (t === 3) return { a: z() < 0.5 ? A.winzling : A.klein, n: [1, 3], f: 1, d: 1 };
      if (t === 1 || t === 4) { const a = wahl(GROSS), n = AUTO[a].zellen; return { a, n: a === A.reisecar ? [6, 7] : [Math.floor(n / 3.6), Math.floor(n / 3)], f: a === A.reisecar ? 0 : 3, d: 1, hund: z() < 0.35, nach: z() < 0.3, ring: a === A.bus }; }
      const a = wahl(MITTEL), n = AUTO[a].zellen; return { a, n: [Math.floor(n / 3.4), Math.floor(n / 2.8)], f: 3, d: 1, hund: z() < 0.3, nach: z() < 0.25 };
    }

    // Die Karte als Liste: 0 frei, 1 Blech
    const karteZu = (a) => { const l = []; for (const q of a.k) for (const c of q) l.push(c === "#" ? 0 : 1); return l; };
    function passt(a, K0, f, r, x, y) {
      const q = FORM[f][r]; if (x < 0 || y < 0 || x + q.w > a.w || y + q.h > a.h) return false;
      if (a.wand && x < a.wand && x + q.w > a.wand) return false;
      for (const [u, v] of q.z) if (K0[(y + v) * a.w + x + u]) return false; return true;
    }
    const setze = (a, K0, f, r, x, y, was) => { for (const [u, v] of FORM[f][r].z) K0[(y + v) * a.w + x + u] = was; };

    // Das Gepäck entsteht rückwärts: Der Kofferraum wird in Stücke zerlegt.
    // Darum geht es immer genau auf.
    const GEWICHT = [
      [[F.I2, 4], [F.I3, 3], [F.O4, 4], [F.R6, 3], [F.E1, 1]],
      [[F.I2, 4], [F.I3, 3], [F.O4, 3], [F.R6, 2], [F.V3, 4], [F.E1, 1], [F.L4, 1], [F.J4, 1]],
      [[F.I2, 3], [F.I3, 2], [F.I4, 2], [F.O4, 2], [F.R6, 2], [F.V3, 4], [F.L4, 4], [F.J4, 4], [F.P5, 2], [F.E1, 1]],
      [[F.I2, 2], [F.I3, 2], [F.I4, 3], [F.O4, 2], [F.R6, 2], [F.V3, 3], [F.L4, 4], [F.J4, 4], [F.T4, 4], [F.P5, 3], [F.U5, 3], [F.S4, 2], [F.Z4, 2], [F.E1, 1]],
    ];
    function zerlegen(z, a, o) {
      const liste = GEWICHT[o.f]; let best = null, guete = 1e9;
      for (let versuch = 0; versuch < 60; versuch += 1) {
        const K0 = karteZu(a), l = []; let eins = 0, ok = true;
        const erst = o.ring ? F.RING : o.hund ? F.HUND : -1;
        if (erst >= 0) { const wo = []; for (let r = 0; r < 2; r += 1) for (let y = 0; y < a.h; y += 1) for (let x = 0; x < a.w; x += 1) if (passt(a, K0, erst, r, x, y) && (r === 0 || erst === F.HUND)) wo.push([r, x, y]); if (wo.length) { const [r, x, y] = wo[Math.floor(z() * wo.length)]; setze(a, K0, erst, r, x, y, 1); l.push({ f: erst, r, x, y }); } }
        for (let i = 0; i < K0.length; i += 1) {
          if (K0[i]) continue; const cx = i % a.w, cy = (i - cx) / a.w, wahl = []; let summe = 0;
          for (const [f, g] of liste) { if (f === F.E1 && eins >= 1) continue; const schon = []; for (let r = 0; r < 4; r += 1) { const q = FORM[f][r]; if (schon.includes(q.s)) continue; schon.push(q.s); const x = cx - q.z[0][0], y = cy; if (passt(a, K0, f, r, x, y)) wahl.push([f, r, x, y, g]); } }
          for (const q of wahl) { const m = l.filter((e) => e.f === q[0]).length; q[4] = q[4] / (1 + m * 1.5); summe += q[4]; }
          if (!wahl.length) { if (eins >= 2) { ok = false; break; } eins += 1; K0[i] = 1; l.push({ f: F.E1, r: 0, x: cx, y: cy }); continue; }
          let w = z() * summe, k = 0; while (k < wahl.length - 1 && (w -= wahl[k][4]) > 0) k += 1;
          const [f, r, x, y] = wahl[k]; if (f === F.E1) eins += 1; setze(a, K0, f, r, x, y, 1); l.push({ f, r, x, y });
        }
        if (!ok) continue; const fehlt = max(0, o.n[0] - l.length) + max(0, l.length - o.n[1]) + (eins > 1 ? 0.5 : 0);
        if (fehlt < guete) { guete = fehlt; best = l; } if (!fehlt) break;
      }
      return best;
    }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    // So viele Schritte liegen zwischen zwei Autos, die sich hinten anstellen.
    const PAUSE = [[0, 7.2], [20, 6.4], [45, 5.4], [75, 4.5], [110, 3.8], [150, 3.1], [200, 2.3], [270, 1.5]];
    function pauseZu(sek) {
      let i = 0; while (i < PAUSE.length - 2 && sek > PAUSE[i + 1][0]) i += 1;
      const [a, x] = PAUSE[i], [b, y] = PAUSE[i + 1]; return Math.round(HZ * lerp(x, y, clamp((sek - a) / (b - a), 0, 1)));
    }
    const artZu = (S, nr) => { while (S.arten.length < nr) S.arten.push(autoArt(S.zA, S.arten.length + 1, S.arten[S.arten.length - 1])); return S.arten[nr - 1]; };
    const ferienZu = (nr) => Math.floor((nr - 1) / K.FERIEN) % 5;

    // Das nächste Auto fährt vor; sein Gepäck liegt schon da.
    function vorfahren(S) {
      S.nr += 1; const o = artZu(S, S.nr), a = AUTO[o.a], z = S.z, l = zerlegen(z, a, o), stuecke = l.map((q) => ({ f: q.f, r: q.r, drin: false, x: 0, y: 0, lr: q.r, lx: q.x, ly: q.y, ab: 0, sitzt: 0, bild: Math.floor(z() * 1000) }));
      // Gemischt liegen sie da; später auch verdreht (so, dass sie flach liegen)
      for (let i = stuecke.length - 1; i > 0; i -= 1) { const j = Math.floor(z() * (i + 1)), t = stuecke[i]; stuecke[i] = stuecke[j]; stuecke[j] = t; }
      if (o.d) for (const q of stuecke) { const flach = [0, 1, 2, 3].filter((r) => FORM[q.f][r].h <= 2 || q.f === F.RING); q.r = flach[Math.floor(z() * flach.length)]; }
      if (o.nach && stuecke.length > 2) stuecke[stuecke.length - 1].ab = K.NACH;
      S.auto = { a: o.a, art: a, karte: karteZu(a), stuecke, drin: 0, farbe: Math.floor(z() * 1000), ferien: ferienZu(S.nr), seit: S.tick };
      S.ereignis.push({ art: "auto", nr: S.nr });
    }
    function neuerLauf(W) {
      const S = { W, z: wuerfel(W.saat), zA: wuerfel(W.saat + 77), zH: wuerfel(W.saat + 191), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], nr: 0, arten: [], auto: null, warten: 2, naechstes: 420, serie: 0, voll: 0, weg: 0, liegen: 0, teile: { voll: 0, halb: 0 } };
      vorfahren(S); S.ereignis.length = 0; return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    const malZu = (S) => min(K.MAL_MAX, 2 + S.serie);
    // Was der Kofferraum jetzt zählt: halb leer fast nichts, randvoll ein Vielfaches
    function wert(S) { const A0 = S.auto, n = A0.drin, alle = A0.art.zellen; return n >= alle ? alle * malZu(S) : Math.floor(n * n * n / (alle * alle)); }
    const halbVoll = (S) => S.auto.drin * 2 >= S.auto.art.zellen;

    function deckelZu(S) {
      const A0 = S.auto, voll = A0.drin >= A0.art.zellen, mal = malZu(S), p = wert(S);
      S.punkte += p; S.weg += 1; if (voll) { S.voll += 1; S.serie += 1; S.teile.voll += p; } else { S.serie = Math.floor(S.serie / 2); S.liegen += A0.stuecke.filter((q) => !q.drin).length; S.teile.halb += p; }
      S.ereignis.push({ art: "zu", voll, punkte: p, mal: voll ? mal : 0, nr: S.nr, auto: A0 });
      if (S.warten > 0) S.warten -= 1; else S.naechstes = pauseZu(S.tick * DT);
      vorfahren(S);
    }
    function heraus(S, i) { const q = S.auto.stuecke[i]; setze(S.auto.art, S.auto.karte, q.f, q.r, q.x, q.y, 0); q.drin = false; q.sitzt = 0; S.auto.drin -= zellen(q.f); }
    function hinein(S, i, x, y) { const q = S.auto.stuecke[i]; setze(S.auto.art, S.auto.karte, q.f, q.r, x, y, 1); q.drin = true; q.x = x; q.y = y; q.sitzt = 0; S.auto.drin += zellen(q.f); }
    const gehtRein = (S, i, x, y) => passt(S.auto.art, S.auto.karte, S.auto.stuecke[i].f, S.auto.stuecke[i].r, x, y);

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.ZU) { if (!halbVoll(S)) return false; deckelZu(S); return true; }
      const i = p % 16, q = S.auto.stuecke[i]; if (!q || q.ab > 0) return false;
      if (art === TU.LEGEN) {
        const x = Math.floor(p / 16) % 16, y = Math.floor(p / 256) % 16; if (q.drin || !gehtRein(S, i, x, y)) return false;
        hinein(S, i, x, y); S.ereignis.push({ art: "liegt", i }); if (S.auto.drin >= S.auto.art.zellen) deckelZu(S); return true;
      }
      if (art === TU.NEHMEN) { if (!q.drin) return false; heraus(S, i); S.ereignis.push({ art: "nimm", i }); return true; }
      if (art === TU.DREHEN) {
        // Im Kofferraum dreht es sich um seine Mitte; ist dort kein Platz, liegt es danach gedreht draussen.
        if (!q.drin) { q.r = (q.r + 1) % 4; S.ereignis.push({ art: "dreh", i }); return true; }
        const alt = FORM[q.f][q.r], x = q.x, y = q.y; heraus(S, i); q.r = (q.r + 1) % 4; const neu = FORM[q.f][q.r], mx = x + Math.floor((alt.w - neu.w) / 2), my = y + Math.floor((alt.h - neu.h) / 2);
        for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (gehtRein(S, i, mx + u, my + v)) { hinein(S, i, mx + u, my + v); S.ereignis.push({ art: "dreh", i }); return true; }
        S.ereignis.push({ art: "dreh", i }); return true;
      }
      return false;
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1;
      S.auto.stuecke.forEach((q, i) => {
        if (q.ab > 0) { q.ab -= 1; if (!q.ab) S.ereignis.push({ art: "nach", i }); }
        // Der Dackel bleibt nicht lange sitzen.
        if (q.f === F.HUND && q.drin) { q.sitzt += 1; if (q.sitzt >= K.HUND) { heraus(S, i); S.ereignis.push({ art: "hund", i }); } }
      });
      S.naechstes -= 1; if (S.naechstes > 0) return;
      if (S.warten >= K.PLATZ) { S.warten += 1; ende(S, AUTO[artZu(S, S.nr + S.warten).a].n); return; }
      S.warten += 1; S.naechstes = Math.round(pauseZu(S.tick * DT) * (0.82 + S.zH() * 0.36)); S.ereignis.push({ art: "hinten", nr: S.nr + S.warten });
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) { let h = 7; for (const q of S.auto.stuecke) h = (h * 31 + q.f + 16 * q.r + 64 * (q.drin ? 1 + q.x + 8 * q.y : 0) + q.ab + q.sitzt) % 1000003; return [S.tick, S.punkte, S.nr, S.warten, S.naechstes, S.serie, S.auto.drin, h]; }

    // ------------------------------------------------------------------
    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // falschen Griffen als nachgebildeter Mensch. Er kennt eine Lösung.
    //   sehen   Schritte, bis er ein neues Auto erfasst hat
    //   je      Schritte je Stück, denk: dazu je Stück, das nicht rechteckig ist
    //   irr     so oft legt er eins falsch hinein
    //   suche   Schritte, bis er einen Fehler findet
    //   schau   so oft achtet er auf die Schlange (sonst packt er stur weiter)
    //   angst   so viel Luft lässt er, bis er den Deckel zumacht
    // ------------------------------------------------------------------
    const GUETE = {
      neuling: { sehen: 80, je: 125, denk: 80, irr: 0.22, suche: 150, schau: 0.45, angst: 0.9 }, geuebt: { sehen: 54, je: 82, denk: 42, irr: 0.14, suche: 95, schau: 0.8, angst: 1.1 },
      koenner: { sehen: 36, je: 56, denk: 20, irr: 0.07, suche: 55, schau: 0.96, angst: 1.15 }, perfekt: { sehen: 18, je: 31, denk: 5, irr: 0, suche: 30, schau: 1, angst: 1.25 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, nr: 0, folge: [], falsch: [], sieht: true }; }
    const eckig = (f) => f === F.E1 || f === F.I2 || f === F.I3 || f === F.I4 || f === F.O4 || f === F.R6 || f === F.HUND;
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      const A0 = S.auto, l = A0.stuecke, wuerfelt = (n) => Math.max(4, Math.round(n * (0.65 + P.z() * 0.8)));
      if (P.nr !== S.nr) { P.nr = S.nr; P.warte = wuerfelt(P.sehen + l.length * P.denk * 0.4); P.falsch = []; P.sieht = P.z() < P.schau; P.folge = l.map((q, i) => i).sort((a, b) => (l[a].f === F.HUND) - (l[b].f === F.HUND) || (l[a].ab > 0) - (l[b].ab > 0) || zellen(l[b].f) - zellen(l[a].f) || a - b); }
      if (P.warte > 0) { P.warte -= 1; return []; }
      const offen = P.folge.filter((i) => !l[i].drin), zeit = offen.reduce((s, i) => s + P.je + (eckig(l[i].f) ? 0 : P.denk), 0), frist = S.naechstes + (K.PLATZ - S.warten) * pauseZu(S.tick * DT);
      if (P.sieht && halbVoll(S) && zeit * P.angst + P.je > frist) { P.warte = 3; return [{ art: TU.ZU, p: 0 }]; }
      // Liegt etwas falsch und im Weg, muss es wieder heraus.
      const i = offen.find((k) => l[k].ab === 0); if (i === undefined) { const k = P.falsch.find((n) => l[n].drin); if (k === undefined) return []; P.falsch = P.falsch.filter((n) => n !== k); P.warte = wuerfelt(P.suche); return [{ art: TU.NEHMEN, p: k }]; }
      const q = l[i]; if (!gleich(q.f, q.r, q.lr)) { P.warte = wuerfelt(P.je * 0.24); return [{ art: TU.DREHEN, p: i }]; }
      const dauer = wuerfelt(P.je + (eckig(q.f) ? 0 : P.denk));
      if (P.z() < P.irr && offen.length > 1) { const wo = []; for (let y = 0; y < A0.art.h; y += 1) for (let x = 0; x < A0.art.w; x += 1) if (gehtRein(S, i, x, y) && (x !== q.lx || y !== q.ly)) wo.push([x, y]); if (wo.length) { const [x, y] = wo[Math.floor(P.z() * wo.length)]; P.falsch.push(i); P.warte = dauer; return [{ art: TU.LEGEN, p: i + 16 * x + 256 * y }]; } }
      if (!gehtRein(S, i, q.lx, q.ly)) { const k = P.falsch.find((n) => l[n].drin); if (k === undefined) { const m = l.findIndex((n) => n.drin && (n.x !== n.lx || n.y !== n.ly)); if (m < 0) return []; P.warte = wuerfelt(P.suche); return [{ art: TU.NEHMEN, p: m }]; } P.falsch = P.falsch.filter((n) => n !== k); P.warte = wuerfelt(P.suche); return [{ art: TU.NEHMEN, p: k }]; }
      P.warte = dauer; return [{ art: TU.LEGEN, p: i + 16 * q.lx + 256 * q.ly }];
    }

    return { K, DT, HZ, TU, F, FORM, AUTO, A, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, zellen, gleich, passt, gehtRein, wert, halbVoll, malZu, pauseZu, artZu, ferienZu, autoArt, zerlegen, karteZu, vorfahren };
  })();
  // KERN-ENDE

  const host = document.getElementById("kfr-stage");
  if (document.body.dataset.page !== "kofferraum" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("carTrunk");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 1, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kofferraum", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  // Auf dem Platz geht ein wenig Wind; im Sommer und um Mitternacht zirpt es.
  let tagHall = null, nachtHall = null;
  function kulissenAn() { kulissenAus(); tagHall = klang()?.kulisse?.("kofferraum.platz") || null; nachtHall = klang()?.kulisse?.("kofferraum.nacht") || null; tagHall?.setze?.(0.12); tagHall?.laut?.(0.22); nachtHall?.laut?.(0); kulissen = [tagHall, nachtHall].filter(Boolean); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  let hallNr = -1;
  function kulissenTakt(S) { if (!S || !kulissen.length) { hallNr = -1; return; } const nr = S.auto.ferien; if (nr === hallNr) return; hallNr = nr; tagHall?.laut?.(nr === 2 ? 0.32 : 0.18); tagHall?.setze?.(nr === 2 ? 0.3 : 0.12); nachtHall?.laut?.(nr === 4 || nr === 0 ? 0.3 : 0); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 1, ox: 0, oy: 0, oben: 56, frei: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "kfr-platz"); feld = shell.el("div", "kfr-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "kfr-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  // frei: So weit verdecken die Leiste und, was im Mehrspieler darunter steht, das Bild.
  let messNr = 0, freiNeu = 56;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    messNr += 1; if (cssW !== view.cssW || cssH !== view.cssH || messNr % 20 === 0) { const rand = feld.getBoundingClientRect().top; let frei = 0; for (const e of host.querySelectorAll(".cm-bar, .gs-leiste, .lv-leiste, .gz-leiste")) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top - rand < cssH * 0.3) frei = Math.max(frei, r.bottom - rand); } freiNeu = Math.round(clamp(frei || 56, 44, cssH * 0.34)); }
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && freiNeu === view.frei) return;
    view.frei = freiNeu; view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen();
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Bildpunkten)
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
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 1) ZAHLEN.splice(i, 1); }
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
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y - weich(q.t * 1.6) * q.gr * 0.9), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((1 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  function zeichnen() { if (!g || !view.cssW) return; const S = lauf(); if (!S) return; maleWelt(S); maleTeile(); maleZahlen(); }

  // ---------------------------------------------------------------------------
  // Malzeug
  // ---------------------------------------------------------------------------
  const TINTE = "#2b1d22";
  const misch = (a, b, t) => { const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `#${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, "0")).join("")}`; };
  const hell = (f, t) => misch(f, "#fffaf0", t), dunkel = (f, t) => misch(f, "#1c1222", t);
  const eck = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect(x, y, w, h, r); };
  const fleck = (q, x, y, rx, ry, farbe, w = 0) => { q.fillStyle = farbe; q.beginPath(); q.ellipse(x, y, Math.abs(rx), Math.abs(ry), w, 0, TAU); q.fill(); };
  const linie = (q, farbe, lw, ...p) => { q.strokeStyle = farbe; q.lineWidth = lw; q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke(); };
  const zug = (q, ...p) => { q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); };
  // Ein Körper mit Licht von oben links: Verlauf, heller und dunkler Rand, Umriss.
  // pfad legt den Umriss, L ist die Richtung zum Licht, o.m die Mitte, o.r wie weit
  // der Verlauf reicht, o.k wie kräftig.
  function koerper(q, pfad, farbe, L, o = {}) {
    const [mx, my] = o.m || [1, 0.5], r = o.r || 1, k = o.k ?? 1, v = q.createLinearGradient(mx + L[0] * r, my + L[1] * r, mx - L[0] * r, my - L[1] * r);
    v.addColorStop(0, hell(farbe, 0.24 * k)); v.addColorStop(0.45, farbe); v.addColorStop(1, dunkel(farbe, 0.24 * k)); pfad(q); q.fillStyle = v; q.fill();
    q.save(); pfad(q); q.clip(); q.lineJoin = "round"; const d = o.d || 0.07;
    q.translate(L[0] * d, L[1] * d); pfad(q); q.strokeStyle = `rgba(25,12,30,${0.3 * k})`; q.lineWidth = d * 2; q.stroke(); q.translate(-L[0] * d * 2, -L[1] * d * 2); pfad(q); q.strokeStyle = `rgba(255,250,235,${0.42 * k})`; q.lineWidth = d * 1.5; q.stroke(); q.restore();
    pfad(q); q.lineJoin = "round"; q.strokeStyle = o.rand || dunkel(farbe, 0.62); q.lineWidth = o.lw ?? 0.05; q.stroke();
  }
  // Eine dicke Wurst entlang eines Pfads (Nudel, Kissen, Hals, Ring)
  function wurst(q, pfad, dick, farbe, L, o = {}) {
    q.lineCap = o.cap || "round"; q.lineJoin = "round"; const s = (f, w, x = 0, y = 0) => { q.save(); q.translate(x, y); pfad(q); q.strokeStyle = f; q.lineWidth = w; q.stroke(); q.restore(); };
    s(dunkel(farbe, 0.62), dick + 0.05); s(dunkel(farbe, 0.2), dick - 0.05); s(farbe, dick * 0.74, L[0] * dick * 0.09, L[1] * dick * 0.09); s(hell(farbe, 0.3), dick * 0.36, L[0] * dick * 0.18, L[1] * dick * 0.18); s("rgba(255,255,255,.45)", dick * 0.1, L[0] * dick * 0.27, L[1] * dick * 0.27);
  }

  // ---------------------------------------------------------------------------
  // Das Gepäck: je Ding eine Funktion. Gemalt in Zellen (1 = eine Zelle), so
  // wie es ungedreht daliegt; L zeigt zum Licht.
  // ---------------------------------------------------------------------------
  const LEDER = ["#a9642e", "#8a3f30", "#c48a3c", "#6b4a34"], HART = ["#2fa7a0", "#e9a52f", "#e2604f", "#4f7fc4", "#8c62a8"], STOFF = ["#4b8f5c", "#3f6fb0", "#c9503f", "#d98a2b", "#7a5aa0"];
  function kleber(q, x, y, w, art) { // ein Reisekleber
    q.save(); q.translate(x, y); q.rotate(w); const f = [["#f4ead2", "#3b78a8"], ["#f1c84b", "#a8402f"], ["#fff", "#4b8f5c"]][art % 3]; eck(q, -0.2, -0.14, 0.4, 0.28, art % 2 ? 0.14 : 0.03); q.fillStyle = f[0]; q.fill(); q.fillStyle = f[1];
    if (art % 3 === 0) { zug(q, [-0.15, 0.09], [-0.05, -0.06], [0.02, 0.03], [0.07, -0.02], [0.15, 0.09]); q.fill(); } else if (art % 3 === 1) { fleck(q, 0, 0, 0.07, 0.07, f[1]); } else { q.fillRect(-0.15, -0.05, 0.3, 0.04); q.fillRect(-0.15, 0.03, 0.2, 0.03); } q.restore();
  }
  const naht = (q, farbe, x, y, w, h, r) => { q.save(); q.setLineDash([0.07, 0.055]); q.lineCap = "butt"; eck(q, x, y, w, h, r); q.strokeStyle = farbe; q.lineWidth = 0.022; q.stroke(); q.restore(); };
  function geschenk(q, L, w, h, farbe, band) {
    koerper(q, (p) => eck(p, 0.08, 0.1, w - 0.16, h - 0.18, 0.07), farbe, L, { m: [w / 2, h / 2], r: Math.max(w, h) / 2 }); q.fillStyle = band; q.fillRect(w / 2 - 0.1, 0.12, 0.2, h - 0.22); q.fillRect(0.1, h / 2 - 0.09, w - 0.2, 0.18);
    q.fillStyle = "rgba(40,10,20,.22)"; q.fillRect(w / 2 + 0.06, 0.12, 0.04, h - 0.22); q.fillRect(0.1, h / 2 + 0.05, w - 0.2, 0.04);
    for (const v of [-1, 1]) { q.save(); q.translate(w / 2, h / 2); q.rotate(v * 0.5); koerper(q, (p) => { p.beginPath(); p.ellipse(v * 0.2, -0.05, 0.2, 0.13, 0, 0, TAU); }, band, L, { m: [v * 0.2, 0], r: 0.25, d: 0.03, lw: 0.03 }); q.restore(); } fleck(q, w / 2, h / 2, 0.08, 0.08, dunkel(band, 0.15));
  }
  const MAL = {
    // --- 1 × 1
    melone(q, L) { koerper(q, (p) => { p.beginPath(); p.arc(0.5, 0.5, 0.43, 0, TAU); }, "#4f9a3c", L, { m: [0.5, 0.5], r: 0.45 }); q.save(); q.beginPath(); q.arc(0.5, 0.5, 0.42, 0, TAU); q.clip(); q.strokeStyle = "#245c2a"; q.lineWidth = 0.075; for (const k of [-0.34, -0.12, 0.12, 0.34]) { q.beginPath(); q.moveTo(0.5, 0.06); for (let i = 1; i <= 8; i += 1) q.lineTo(0.5 + k * Math.sin(i / 8 * Math.PI) * 1.15 + (i % 2 ? 0.025 : -0.025), 0.06 + i * 0.11); q.stroke(); } q.restore(); fleck(q, 0.5 + L[0] * 0.2, 0.5 + L[1] * 0.2, 0.12, 0.08, "rgba(255,255,255,.4)", -0.7); fleck(q, 0.5, 0.08, 0.05, 0.03, "#7b5a2b"); },
    wasserball(q, L) { const F6 = ["#e5483f", "#fff6e6", "#3d86c9", "#fff6e6", "#f0b92e", "#fff6e6"]; for (let i = 0; i < 6; i += 1) { q.beginPath(); q.moveTo(0.53, 0.44); q.arc(0.5, 0.5, 0.43, i * TAU / 6, (i + 1) * TAU / 6 + 0.02); q.closePath(); q.fillStyle = F6[i]; q.fill(); } const v = q.createRadialGradient(0.5 + L[0] * 0.18, 0.5 + L[1] * 0.18, 0.05, 0.5, 0.5, 0.46); v.addColorStop(0, "rgba(255,255,255,.55)"); v.addColorStop(0.4, "rgba(255,255,255,0)"); v.addColorStop(1, "rgba(40,20,50,.4)"); q.beginPath(); q.arc(0.5, 0.5, 0.43, 0, TAU); q.fillStyle = v; q.fill(); q.strokeStyle = "#5b3038"; q.lineWidth = 0.045; q.stroke(); fleck(q, 0.53, 0.44, 0.07, 0.07, "#fff"); },
    kuerbis(q, L) { for (const [x, r] of [[0.24, 0.2], [0.76, 0.2], [0.36, 0.24], [0.64, 0.24], [0.5, 0.25]]) koerper(q, (p) => { p.beginPath(); p.ellipse(x, 0.55, r, 0.37, 0, 0, TAU); }, "#e68526", L, { m: [x, 0.55], r: 0.36, d: 0.04, lw: 0.035 }); q.strokeStyle = "#5f7a35"; q.lineWidth = 0.11; q.lineCap = "round"; q.beginPath(); q.moveTo(0.5, 0.26); q.quadraticCurveTo(0.5, 0.12, 0.62, 0.11); q.stroke(); },
    fussball(q, L) { koerper(q, (p) => { p.beginPath(); p.arc(0.5, 0.5, 0.42, 0, TAU); }, "#f2efe6", L, { m: [0.5, 0.5], r: 0.44, rand: "#3b3138" }); q.save(); q.beginPath(); q.arc(0.5, 0.5, 0.41, 0, TAU); q.clip(); q.fillStyle = "#33303c"; const f = (x, y, r, w) => { q.beginPath(); for (let i = 0; i < 5; i += 1) q.lineTo(x + Math.cos(w + i * TAU / 5) * r, y + Math.sin(w + i * TAU / 5) * r); q.closePath(); q.fill(); }; f(0.5, 0.5, 0.15, -Math.PI / 2); for (let i = 0; i < 5; i += 1) { const w = -Math.PI / 2 + i * TAU / 5; f(0.5 + Math.cos(w) * 0.43, 0.5 + Math.sin(w) * 0.43, 0.15, w + Math.PI); linie(q, "#77717c", 0.025, [0.5 + Math.cos(w) * 0.15, 0.5 + Math.sin(w) * 0.15], [0.5 + Math.cos(w) * 0.3, 0.5 + Math.sin(w) * 0.3]); } q.restore(); },
    helm(q, L, v) { const f = HART[v % 5]; koerper(q, (p) => { p.beginPath(); p.moveTo(0.08, 0.62); p.bezierCurveTo(0.06, -0.06, 0.94, -0.06, 0.92, 0.62); p.quadraticCurveTo(0.92, 0.86, 0.72, 0.88); p.lineTo(0.28, 0.88); p.quadraticCurveTo(0.08, 0.86, 0.08, 0.62); }, f, L, { m: [0.5, 0.5], r: 0.5 }); koerper(q, (p) => eck(p, 0.1, 0.46, 0.8, 0.3, 0.14), "#2a2f45", L, { m: [0.5, 0.6], r: 0.4, d: 0.03, lw: 0.03 }); q.fillStyle = "rgba(255,190,90,.75)"; eck(q, 0.17, 0.51, 0.66, 0.19, 0.09); q.fill(); q.fillStyle = "rgba(255,255,255,.55)"; zug(q, [0.28, 0.52], [0.4, 0.52], [0.32, 0.69], [0.2, 0.69]); q.fill(); for (const x of [0.36, 0.5, 0.64]) fleck(q, x, 0.22, 0.03, 0.08, dunkel(f, 0.45)); },
    paeckli(q, L, v) { geschenk(q, L, 1, 1, HART[(v + 2) % 5], "#f6e7c1"); },
    // --- 2 × 1
    handkoffer(q, L, v) { const f = LEDER[v % 4]; q.lineCap = "round"; q.strokeStyle = dunkel(f, 0.6); q.lineWidth = 0.1; q.beginPath(); q.moveTo(0.76, 0.2); q.lineTo(0.76, 0.1); q.lineTo(1.24, 0.1); q.lineTo(1.24, 0.2); q.stroke(); koerper(q, (p) => eck(p, 0.06, 0.18, 1.88, 0.75, 0.11), f, L, { r: 0.9 }); naht(q, hell(f, 0.45), 0.14, 0.26, 1.72, 0.59, 0.06); for (const x of [0.36, 1.52]) { q.fillStyle = dunkel(f, 0.42); q.fillRect(x, 0.19, 0.13, 0.73); q.fillStyle = "#e2b44c"; q.fillRect(x - 0.02, 0.48, 0.17, 0.14); q.fillStyle = dunkel(f, 0.5); q.fillRect(x + 0.03, 0.52, 0.07, 0.06); } q.save(); eck(q, 0.06, 0.18, 1.88, 0.75, 0.11); q.clip(); q.fillStyle = dunkel(f, 0.34); for (const [x, y, a, b] of [[0.06, 0.18, 1, 1], [1.94, 0.18, -1, 1], [0.06, 0.93, 1, -1], [1.94, 0.93, -1, -1]]) { zug(q, [x, y], [x + a * 0.22, y], [x, y + b * 0.22]); q.fill(); } q.restore(); kleber(q, 1, 0.56, 0.16 - v % 3 * 0.15, v); },
    kuehlbox(q, L) { koerper(q, (p) => eck(p, 0.07, 0.24, 1.86, 0.69, 0.1), "#3b86c4", L, { r: 0.9 }); koerper(q, (p) => eck(p, 0.05, 0.08, 1.9, 0.33, 0.1), "#f4f1e8", L, { m: [1, 0.24], r: 0.6, rand: "#56697c" }); q.fillStyle = "rgba(20,40,80,.25)"; q.fillRect(0.1, 0.43, 1.8, 0.05); q.strokeStyle = "#d9dfe2"; q.lineWidth = 0.08; q.lineCap = "round"; q.beginPath(); q.moveTo(0.22, 0.6); q.lineTo(0.22, 0.78); q.lineTo(1.78, 0.78); q.lineTo(1.78, 0.6); q.stroke(); q.fillStyle = "#c7cdd0"; eck(q, 0.82, 0.33, 0.36, 0.16, 0.05); q.fill(); },
    tasche(q, L, v) { const f = STOFF[v % 5]; koerper(q, (p) => eck(p, 0.05, 0.12, 1.9, 0.78, [0.3, 0.3, 0.2, 0.2]), f, L, { r: 0.9 }); q.fillStyle = dunkel(f, 0.28); eck(q, 0.06, 0.14, 0.3, 0.74, [0.28, 0, 0, 0.18]); q.fill(); eck(q, 1.64, 0.14, 0.3, 0.74, [0, 0.28, 0.18, 0]); q.fill(); linie(q, hell(f, 0.5), 0.035, [0.4, 0.3], [1.6, 0.3]); linie(q, dunkel(f, 0.6), 0.02, [0.4, 0.33], [1.6, 0.33]); q.strokeStyle = "#efe3c8"; q.lineWidth = 0.075; q.lineCap = "butt"; for (const x of [0.6, 1.4]) { linie(q, "#efe3c8", 0.075, [x, 0.16], [x, 0.88]); } q.beginPath(); q.moveTo(0.6, 0.4); q.bezierCurveTo(0.7, 0.75, 1.3, 0.75, 1.4, 0.4); q.stroke(); },
    paket(q, L, v) { geschenk(q, L, 2, 1, HART[(v + 3) % 5], "#f4d27a"); },
    // --- 3 × 1
    rolle(q, L, v) { const f = STOFF[(v + 1) % 5]; koerper(q, (p) => eck(p, 0.06, 0.1, 2.88, 0.8, 0.34), f, L, { m: [1.5, 0.5], r: 0.8 }); q.save(); eck(q, 0.06, 0.1, 2.88, 0.8, 0.34); q.clip(); for (let i = 0; i < 7; i += 1) { q.strokeStyle = i % 2 ? "rgba(255,255,255,.13)" : "rgba(20,10,30,.16)"; q.lineWidth = 0.06; q.beginPath(); q.moveTo(0.35 + i * 0.35, 0.08); q.quadraticCurveTo(0.45 + i * 0.35, 0.5, 0.33 + i * 0.35, 0.94); q.stroke(); } q.restore(); koerper(q, (p) => { p.beginPath(); p.ellipse(2.72, 0.5, 0.19, 0.36, 0, 0, TAU); }, hell(f, 0.25), L, { m: [2.72, 0.5], r: 0.4, d: 0.03, lw: 0.03 }); q.strokeStyle = dunkel(f, 0.3); q.lineWidth = 0.03; for (const k of [0.7, 0.4]) { q.beginPath(); q.ellipse(2.72, 0.5, 0.19 * k, 0.36 * k, 0, 0, TAU); q.stroke(); } for (const x of [0.7, 1.95]) { linie(q, "#3c2b2b", 0.11, [x, 0.1], [x, 0.9]); q.fillStyle = "#d9c48d"; q.fillRect(x - 0.08, 0.3, 0.16, 0.14); } },
    golfsack(q, L) { q.lineCap = "round"; for (const [y, f] of [[0.28, "#b9c0c6"], [0.5, "#8d5a35"], [0.72, "#b9c0c6"]]) { linie(q, "#5a636b", 0.06, [0.95, y], [0.2, y + 0.02]); koerper(q, (p) => { p.beginPath(); p.ellipse(0.19, y + 0.04, 0.13, 0.1, 0.3, 0, TAU); }, f, L, { m: [0.19, y], r: 0.14, d: 0.02, lw: 0.03 }); } koerper(q, (p) => eck(p, 0.72, 0.09, 2.22, 0.82, 0.2), "#33507c", L, { m: [1.8, 0.5], r: 0.8 }); q.fillStyle = "#f1ead9"; q.fillRect(0.86, 0.12, 0.17, 0.77); q.fillRect(2.5, 0.12, 0.14, 0.77); koerper(q, (p) => eck(p, 1.3, 0.36, 0.95, 0.44, 0.1), "#41659b", L, { m: [1.8, 0.6], r: 0.4, d: 0.03, lw: 0.03 }); linie(q, "#f1ead9", 0.03, [1.4, 0.46], [2.15, 0.46]); },
    // --- 4 × 1
    schirm(q, L, v) { const f = ["#e0483e", "#2d8f9a", "#e39a2c"][v % 3]; linie(q, "#4e4a52", 0.15, [0.1, 0.5], [0.9, 0.5]); linie(q, "#d8d9da", 0.09, [0.1, 0.49], [0.9, 0.49]); const P = (p) => { p.beginPath(); p.moveTo(0.72, 0.08); p.quadraticCurveTo(0.6, 0.2, 0.74, 0.3); p.quadraticCurveTo(0.62, 0.4, 0.74, 0.5); p.quadraticCurveTo(0.62, 0.6, 0.74, 0.7); p.quadraticCurveTo(0.6, 0.82, 0.72, 0.92); p.lineTo(3.45, 0.72); p.quadraticCurveTo(3.78, 0.6, 3.78, 0.5); p.quadraticCurveTo(3.78, 0.4, 3.45, 0.28); p.closePath(); }; koerper(q, P, f, L, { m: [2.2, 0.5], r: 1 }); q.save(); P(q); q.clip(); q.fillStyle = "rgba(255,250,238,.95)"; zug(q, [0.5, 0.24], [3.8, 0.42], [3.8, 0.48], [0.5, 0.43]); q.fill(); zug(q, [0.5, 0.6], [3.8, 0.53], [3.8, 0.59], [0.5, 0.79]); q.fill(); q.restore(); linie(q, dunkel(f, 0.45), 0.1, [2.2, 0.2], [2.2, 0.8]); linie(q, "#e8dfc9", 0.07, [3.74, 0.5], [3.93, 0.5]); },
    ski(q, L, v) { const f = HART[(v + 1) % 5]; for (const y of [0.09, 0.52]) { koerper(q, (p) => { p.beginPath(); p.moveTo(0.12, y + 0.04); p.lineTo(3.4, y + 0.02); p.quadraticCurveTo(3.94, y + 0.05, 3.94, y + 0.2); p.quadraticCurveTo(3.94, y + 0.35, 3.4, y + 0.37); p.lineTo(0.12, y + 0.35); p.quadraticCurveTo(0.05, y + 0.2, 0.12, y + 0.04); }, f, L, { m: [2, y + 0.2], r: 0.8 }); q.fillStyle = "#fbf4e4"; zug(q, [0.5, y + 0.05], [0.8, y + 0.05], [1.05, y + 0.34], [0.75, y + 0.34]); q.fill(); zug(q, [2.8, y + 0.05], [3.1, y + 0.05], [3.35, y + 0.34], [3.05, y + 0.34]); q.fill(); q.fillStyle = "#2f3140"; eck(q, 1.45, y + 0.05, 0.34, 0.29, 0.05); q.fill(); eck(q, 2.1, y + 0.05, 0.26, 0.29, 0.05); q.fill(); q.fillStyle = "#c9ced4"; q.fillRect(1.79, y + 0.14, 0.31, 0.11); } },
    brett(q, L, v) { const f = ["#f2c94c", "#58b3a8", "#ee7f5b"][v % 3], P = (p) => { p.beginPath(); p.moveTo(0.05, 0.5); p.bezierCurveTo(0.35, 0.06, 1.1, 0.07, 2, 0.07); p.bezierCurveTo(3, 0.07, 3.6, 0.2, 3.95, 0.5); p.bezierCurveTo(3.6, 0.8, 3, 0.93, 2, 0.93); p.bezierCurveTo(1.1, 0.93, 0.35, 0.94, 0.05, 0.5); }; koerper(q, P, f, L, { m: [2, 0.5], r: 0.9 }); q.save(); P(q); q.clip(); q.fillStyle = "#fff8ea"; q.fillRect(2.55, 0, 0.22, 1); q.fillRect(2.9, 0, 0.1, 1); linie(q, dunkel(f, 0.35), 0.035, [0, 0.5], [4, 0.5]); q.restore(); q.fillStyle = "#3a3340"; zug(q, [0.45, 0.46], [0.85, 0.46], [0.85, 0.54], [0.5, 0.54]); q.fill(); },
    // --- 2 × 2
    hartschale(q, L, v) { const f = HART[v % 5]; q.strokeStyle = "#3a3640"; q.lineWidth = 0.1; q.lineCap = "round"; q.beginPath(); q.moveTo(0.72, 0.2); q.lineTo(0.72, 0.09); q.lineTo(1.28, 0.09); q.lineTo(1.28, 0.2); q.stroke(); q.fillStyle = "#35313c"; for (const x of [0.28, 1.5]) { eck(q, x, 1.82, 0.22, 0.13, 0.05); q.fill(); } koerper(q, (p) => eck(p, 0.07, 0.17, 1.86, 1.71, 0.22), f, L, { m: [1, 1], r: 1.1, d: 0.09 }); for (let i = 0; i < 6; i += 1) { const x = 0.32 + i * 0.272; linie(q, dunkel(f, 0.28), 0.05, [x + 0.045, 0.34], [x + 0.045, 1.7]); linie(q, hell(f, 0.32), 0.04, [x, 0.34], [x, 1.7]); } kleber(q, 0.6 + v % 3 * 0.14, 1.28, -0.25, v + 1); kleber(q, 1.36, 0.66, 0.3, v); },
    katzenbox(q, L, v) { koerper(q, (p) => eck(p, 0.07, 0.12, 1.86, 1.8, 0.3), ["#7d93ad", "#a88f9e"][v % 2], L, { m: [1, 1], r: 1.1, d: 0.09 }); koerper(q, (p) => eck(p, 0.34, 0.52, 1.32, 1.24, 0.2), "#241c28", L, { m: [1, 1.1], r: 1, k: 0.3, lw: 0.04 }); const F = ["#e29a46", "#6d6a72"][(v >> 1) % 2]; q.save(); eck(q, 0.36, 0.54, 1.28, 1.2, 0.18); q.clip(); fleck(q, 1, 1.9, 0.6, 0.62, dunkel(F, 0.12)); zug(q, [0.62, 1.12], [0.64, 0.72], [0.88, 0.94]); q.fillStyle = F; q.fill(); zug(q, [1.38, 1.12], [1.36, 0.72], [1.12, 0.94]); q.fill(); fleck(q, 1, 1.18, 0.42, 0.34, F); for (const x of [0.84, 1.16]) { fleck(q, x, 1.14, 0.085, 0.1, "#dff06a"); fleck(q, x, 1.14, 0.028, 0.09, "#17131b"); } zug(q, [0.95, 1.27], [1.05, 1.27], [1, 1.33]); q.fillStyle = "#d77a7a"; q.fill(); q.restore(); for (let i = 0; i < 5; i += 1) linie(q, "#d5dbe0", 0.04, [0.5 + i * 0.25, 0.54], [0.5 + i * 0.25, 1.74]); linie(q, "#d5dbe0", 0.04, [0.36, 0.86], [1.64, 0.86]); linie(q, "#d5dbe0", 0.04, [0.36, 1.45], [1.64, 1.45]); q.strokeStyle = "#45505f"; q.lineWidth = 0.1; q.lineCap = "round"; q.beginPath(); q.moveTo(0.68, 0.36); q.lineTo(1.32, 0.36); q.stroke(); },
    rucksack(q, L, v) { const f = STOFF[(v + 3) % 5]; koerper(q, (p) => eck(p, 0.3, 0.06, 1.4, 0.44, 0.2), STOFF[v % 5], L, { m: [1, 0.3], r: 0.6, d: 0.05 }); koerper(q, (p) => { p.beginPath(); p.moveTo(0.1, 1.72); p.lineTo(0.16, 0.8); p.quadraticCurveTo(0.22, 0.36, 0.7, 0.36); p.lineTo(1.3, 0.36); p.quadraticCurveTo(1.78, 0.36, 1.84, 0.8); p.lineTo(1.9, 1.72); p.quadraticCurveTo(1.88, 1.93, 1.66, 1.93); p.lineTo(0.34, 1.93); p.quadraticCurveTo(0.12, 1.93, 0.1, 1.72); }, f, L, { m: [1, 1.1], r: 1, d: 0.08 }); koerper(q, (p) => eck(p, 0.42, 1.08, 1.16, 0.7, 0.16), hell(f, 0.1), L, { m: [1, 1.4], r: 0.6, d: 0.04, lw: 0.035 }); koerper(q, (p) => eck(p, 0.34, 0.46, 1.32, 0.46, 0.16), dunkel(f, 0.16), L, { m: [1, 0.7], r: 0.6, d: 0.04, lw: 0.035 }); for (const x of [0.66, 1.34]) { linie(q, "#3a2c2c", 0.09, [x, 0.56], [x, 1.24]); q.fillStyle = "#d8b869"; q.fillRect(x - 0.08, 0.98, 0.16, 0.12); } linie(q, hell(f, 0.5), 0.03, [0.52, 1.22], [1.48, 1.22]); },
    korb(q, L) { koerper(q, (p) => eck(p, 0.07, 0.42, 1.86, 1.5, [0.12, 0.12, 0.3, 0.3]), "#b9823f", L, { m: [1, 1.1], r: 1, d: 0.08 }); q.save(); eck(q, 0.1, 0.45, 1.8, 1.44, 0.2); q.clip(); for (let y = 0; y < 6; y += 1) for (let x = 0; x < 8; x += 1) { q.fillStyle = (x + y) % 2 ? "rgba(255,225,160,.35)" : "rgba(70,35,10,.25)"; eck(q, 0.08 + x * 0.24, 0.72 + y * 0.2, 0.21, 0.15, 0.05); q.fill(); } q.restore(); koerper(q, (p) => { p.beginPath(); p.moveTo(0.04, 0.52); p.quadraticCurveTo(0.3, 0.12, 1, 0.14); p.quadraticCurveTo(1.7, 0.12, 1.96, 0.52); p.lineTo(1.72, 0.94); p.lineTo(1.42, 0.7); p.lineTo(1, 0.98); p.lineTo(0.58, 0.7); p.lineTo(0.28, 0.94); p.closePath(); }, "#f5efe2", L, { m: [1, 0.5], r: 0.8, d: 0.04, rand: "#8a5147" }); q.save(); q.beginPath(); q.moveTo(0.04, 0.52); q.quadraticCurveTo(0.3, 0.12, 1, 0.14); q.quadraticCurveTo(1.7, 0.12, 1.96, 0.52); q.lineTo(1.72, 0.94); q.lineTo(1.42, 0.7); q.lineTo(1, 0.98); q.lineTo(0.58, 0.7); q.lineTo(0.28, 0.94); q.closePath(); q.clip(); q.fillStyle = "rgba(212,62,52,.55)"; for (let i = 0; i < 6; i += 1) { q.fillRect(0.1 + i * 0.34, 0, 0.16, 1); q.fillRect(0, 0.16 + i * 0.3, 2, 0.13); } q.restore(); },
    grosspaket(q, L, v) { geschenk(q, L, 2, 2, HART[(v + 2) % 5], "#f8ecc8"); },
    // --- 3 × 2
    schrankkoffer(q, L, v) { const f = ["#34507a", "#5c3b2b", "#3c6350"][v % 3]; koerper(q, (p) => eck(p, 0.06, 0.1, 2.88, 1.82, 0.12), f, L, { m: [1.5, 1], r: 1.4, d: 0.09 }); q.fillStyle = "#b98646"; for (const y of [0.52, 1.3]) { q.fillRect(0.08, y, 2.84, 0.17); } q.fillStyle = "rgba(40,15,10,.3)"; for (const y of [0.66, 1.44]) q.fillRect(0.08, y, 2.84, 0.035); for (const x of [0.52, 2.3]) { q.fillStyle = dunkel(f, 0.35); q.fillRect(x, 0.12, 0.18, 1.78); q.fillStyle = "#e0b350"; q.fillRect(x - 0.03, 0.92, 0.24, 0.2); } q.fillStyle = "#e0b350"; for (const [x, y, a, b] of [[0.06, 0.1, 1, 1], [2.94, 0.1, -1, 1], [0.06, 1.92, 1, -1], [2.94, 1.92, -1, -1]]) { zug(q, [x + a * 0.03, y + b * 0.03], [x + a * 0.34, y + b * 0.03], [x + a * 0.03, y + b * 0.34]); q.fill(); } eck(q, 1.34, 0.9, 0.32, 0.26, 0.05); q.fill(); fleck(q, 1.5, 1.02, 0.04, 0.05, "#3a2415"); kleber(q, 1.08, 1.02, -0.18, v); kleber(q, 1.95, 1.06, 0.22, v + 1); kleber(q, 1.5, 1.68, 0.05, v + 2); },
    boot(q, L, v) { const f = ["#f0a92c", "#e5573f", "#4a9ac0"][v % 3]; q.fillStyle = dunkel(f, 0.5); eck(q, 0.3, 0.3, 2.4, 1.4, 0.6); q.fill(); q.fillStyle = "#31404f"; eck(q, 0.45, 0.42, 2.05, 1.16, 0.45); q.fill(); for (let i = 0; i < 4; i += 1) linie(q, "rgba(255,255,255,.1)", 0.05, [0.55 + i * 0.5, 0.42], [0.55 + i * 0.5, 1.58]); koerper(q, (p) => eck(p, 1.02, 0.5, 0.36, 1, 0.14), hell(f, 0.25), L, { m: [1.2, 1], r: 0.5, d: 0.04, lw: 0.035 }); wurst(q, (p) => { p.beginPath(); p.moveTo(0.9, 0.33); p.lineTo(1.7, 0.33); p.bezierCurveTo(2.9, 0.33, 2.9, 1.67, 1.7, 1.67); p.lineTo(0.9, 1.67); p.bezierCurveTo(0.1, 1.67, 0.1, 0.33, 0.9, 0.33); }, 0.5, f, L); linie(q, "#f6eed9", 0.07, [0.75, 1.3], [2.05, 0.72]); koerper(q, (p) => { p.beginPath(); p.ellipse(2.15, 0.68, 0.3, 0.13, -0.42, 0, TAU); }, "#f6eed9", L, { m: [2.15, 0.68], r: 0.3, d: 0.03, lw: 0.03, rand: "#4c4a50" }); },
    schlitten(q, L) { q.fillStyle = "#3a2a26"; eck(q, 0.45, 0.34, 2.4, 1.32, 0.05); q.fill(); for (let i = 0; i < 5; i += 1) koerper(q, (p) => eck(p, 0.34, 0.32 + i * 0.277, 2.58, 0.245, 0.07), "#cf9346", L, { m: [1.6, 0.45 + i * 0.27], r: 0.8, d: 0.03, lw: 0.03, rand: "#6b3f1d" }); for (const x of [0.72, 2.34]) { q.fillStyle = "rgba(90,45,15,.55)"; q.fillRect(x, 0.33, 0.17, 1.36); for (let i = 0; i < 5; i += 1) fleck(q, x + 0.085, 0.44 + i * 0.277, 0.03, 0.03, "#ecd9a8"); } for (const y of [0.17, 1.83]) wurst(q, (p) => { p.beginPath(); p.moveTo(2.86, y); p.lineTo(0.42, y); p.quadraticCurveTo(0.12, y, 0.14, y + (y < 1 ? 0.3 : -0.3)); }, 0.17, "#9aa4ad", L); q.strokeStyle = "#c8453b"; q.lineWidth = 0.07; q.beginPath(); q.moveTo(0.16, 0.5); q.quadraticCurveTo(0.42, 1, 0.16, 1.5); q.stroke(); },
    // --- Winkel
    stiefel(q, L, v) { const f = ["#eebd2d", "#d9483d", "#4a8f58"][v % 3], P = (p) => { p.beginPath(); p.moveTo(0.12, 0.12); p.lineTo(0.86, 0.12); p.lineTo(0.9, 0.92); p.quadraticCurveTo(0.95, 1.14, 1.28, 1.16); p.quadraticCurveTo(1.93, 1.2, 1.93, 1.74); p.lineTo(0.14, 1.74); p.closePath(); }; koerper(q, P, f, L, { m: [0.8, 1], r: 1.1, d: 0.09 }); q.fillStyle = dunkel(f, 0.66); eck(q, 0.08, 1.68, 1.88, 0.22, 0.07); q.fill(); koerper(q, (p) => eck(p, 0.08, 0.07, 0.82, 0.24, 0.08), dunkel(f, 0.2), L, { m: [0.5, 0.2], r: 0.4, d: 0.03, lw: 0.035 }); fleck(q, 1.5, 1.4, 0.22, 0.06, "rgba(255,255,255,.45)", 0.25); linie(q, "rgba(255,255,255,.38)", 0.07, [0.3, 0.46], [0.32, 1.1]); },
    skischuh(q, L, v) { const f = HART[(v + 2) % 5], P = (p) => { p.beginPath(); p.moveTo(0.16, 0.1); p.lineTo(0.82, 0.08); p.lineTo(0.98, 0.98); p.lineTo(1.5, 1.14); p.quadraticCurveTo(1.92, 1.24, 1.92, 1.56); p.lineTo(1.92, 1.76); p.lineTo(0.1, 1.76); p.closePath(); }; koerper(q, P, f, L, { m: [0.8, 1], r: 1.1, d: 0.09 }); q.fillStyle = "#2e2c38"; eck(q, 0.06, 1.7, 1.9, 0.21, 0.04); q.fill(); koerper(q, (p) => eck(p, 0.12, 0.06, 0.74, 0.22, 0.08), "#2e2c38", L, { m: [0.5, 0.2], r: 0.4, d: 0.03, lw: 0.03 }); for (const [x, y, w] of [[0.3, 0.52, 0.5], [0.34, 0.86, 0.58], [0.84, 1.3, 0.62]]) { q.fillStyle = "#eef0f0"; eck(q, x, y, w, 0.12, 0.04); q.fill(); q.fillStyle = "#77808a"; q.fillRect(x + w - 0.14, y - 0.02, 0.12, 0.16); } },
    flamingo(q, L) { const f = "#f27ba3"; for (const [x, y, w] of [[1.82, 2.3, -0.5], [1.88, 2.5, 0]]) { q.save(); q.translate(x, y); q.rotate(w); fleck(q, 0, 0, 0.14, 0.09, dunkel(f, 0.15)); q.restore(); } koerper(q, (p) => { p.beginPath(); p.ellipse(1, 2.47, 0.93, 0.46, 0, 0, TAU); }, f, L, { m: [1, 2.45], r: 0.8, d: 0.09 }); fleck(q, 1.16, 2.4, 0.46, 0.17, dunkel(f, 0.48)); fleck(q, 1.16, 2.44, 0.42, 0.12, dunkel(f, 0.28)); koerper(q, (p) => { p.beginPath(); p.ellipse(1.36, 2.66, 0.34, 0.15, -0.2, 0, TAU); }, hell(f, 0.2), L, { m: [1.36, 2.66], r: 0.3, d: 0.03, lw: 0.03 }); wurst(q, (p) => { p.beginPath(); p.moveTo(0.42, 2.34); p.bezierCurveTo(0.18, 1.7, 0.72, 1.5, 0.44, 0.52); }, 0.5, f, L); koerper(q, (p) => { p.beginPath(); p.ellipse(0.47, 0.42, 0.35, 0.33, 0, 0, TAU); }, f, L, { m: [0.47, 0.4], r: 0.4, d: 0.05 }); q.fillStyle = "#fff3e2"; q.beginPath(); q.moveTo(0.7, 0.26); q.quadraticCurveTo(0.97, 0.36, 0.9, 0.62); q.lineTo(0.66, 0.6); q.closePath(); q.fill(); q.fillStyle = "#2b2029"; q.beginPath(); q.moveTo(0.92, 0.5); q.quadraticCurveTo(0.95, 0.86, 0.76, 0.84); q.quadraticCurveTo(0.84, 0.7, 0.74, 0.58); q.closePath(); q.fill(); fleck(q, 0.5, 0.36, 0.085, 0.085, "#fff"); fleck(q, 0.53, 0.37, 0.045, 0.045, "#221722"); },
    rutschauto(q, L, v) { const f = ["#dd3f37", "#3a7fc2", "#57a04e"][v % 3]; for (const x of [0.62, 2.34]) fleck(q, x, 1.72, 0.25, 0.22, "#2a2530"); koerper(q, (p) => { p.beginPath(); p.moveTo(0.08, 1.5); p.quadraticCurveTo(0.06, 0.72, 0.5, 0.66); p.quadraticCurveTo(0.92, 0.64, 0.98, 1.02); p.quadraticCurveTo(1.04, 1.3, 1.5, 1.3); p.quadraticCurveTo(1.9, 1.3, 2.08, 1.14); p.quadraticCurveTo(2.5, 0.98, 2.88, 1.2); p.quadraticCurveTo(2.98, 1.4, 2.9, 1.66); p.quadraticCurveTo(2.86, 1.76, 2.7, 1.76); p.lineTo(0.3, 1.76); p.quadraticCurveTo(0.08, 1.74, 0.08, 1.5); }, f, L, { m: [1.5, 1.3], r: 1.2, d: 0.08 }); linie(q, "#3a3340", 0.14, [0.52, 0.72], [0.54, 0.36]); q.save(); q.translate(0.55, 0.3); q.rotate(0.16); q.strokeStyle = "#2a2530"; q.lineWidth = 0.14; q.beginPath(); q.ellipse(0, 0, 0.36, 0.17, 0, 0, TAU); q.stroke(); q.strokeStyle = "rgba(255,255,255,.3)"; q.lineWidth = 0.035; q.beginPath(); q.ellipse(-0.01, -0.03, 0.36, 0.16, 0, Math.PI, TAU); q.stroke(); q.restore(); fleck(q, 0.26, 1.18, 0.13, 0.13, "#fff5d6"); fleck(q, 0.26, 1.18, 0.08, 0.08, "#f6cf66"); for (const x of [0.62, 2.34]) { fleck(q, x, 1.74, 0.19, 0.17, "#3b3542"); fleck(q, x, 1.74, 0.09, 0.08, "#e8e2d4"); } linie(q, "rgba(255,255,255,.55)", 0.05, [1.2, 1.52], [2.7, 1.52]); },
    strohhut(q, L) { koerper(q, (p) => { p.beginPath(); p.ellipse(1.5, 1.5, 1.43, 0.43, 0, 0, TAU); }, "#e6c170", L, { m: [1.5, 1.5], r: 1, d: 0.07, rand: "#7d5a22" }); q.strokeStyle = "rgba(125,85,30,.35)"; q.lineWidth = 0.025; for (const k of [0.9, 0.78, 0.66]) { q.beginPath(); q.ellipse(1.5, 1.5, 1.43 * k, 0.43 * k, 0, 0, TAU); q.stroke(); } const K0 = (p) => { p.beginPath(); p.moveTo(0.94, 1.44); p.bezierCurveTo(1, 0.7, 1, 0.1, 1.3, 0.1); p.quadraticCurveTo(1.5, 0.24, 1.7, 0.1); p.bezierCurveTo(2, 0.1, 2, 0.7, 2.06, 1.44); p.quadraticCurveTo(1.5, 1.66, 0.94, 1.44); }; koerper(q, K0, "#ecca7c", L, { m: [1.5, 0.8], r: 0.8, d: 0.07, rand: "#7d5a22" }); q.save(); K0(q); q.clip(); q.strokeStyle = "rgba(125,85,30,.3)"; for (let i = 0; i < 6; i += 1) { q.beginPath(); q.moveTo(0.9, 0.3 + i * 0.2); q.quadraticCurveTo(1.5, 0.42 + i * 0.2, 2.1, 0.3 + i * 0.2); q.stroke(); } q.strokeStyle = "#c8433a"; q.lineWidth = 0.24; q.beginPath(); q.moveTo(0.9, 1.22); q.quadraticCurveTo(1.5, 1.42, 2.1, 1.22); q.stroke(); q.restore(); },
    muetze(q, L, v) { const f = STOFF[(v + 2) % 5]; koerper(q, (p) => { p.beginPath(); p.moveTo(0.16, 1.6); p.bezierCurveTo(0.2, 0.86, 0.9, 0.84, 1.5, 0.84); p.bezierCurveTo(2.1, 0.84, 2.8, 0.86, 2.84, 1.6); p.closePath(); }, f, L, { m: [1.5, 1.2], r: 1, d: 0.07 }); q.save(); q.beginPath(); q.rect(0, 1, 3, 0.5); q.clip(); q.strokeStyle = "#f5eddc"; q.lineWidth = 0.09; q.beginPath(); for (let i = 0; i <= 14; i += 1) q.lineTo(0.1 + i * 0.2, i % 2 ? 1.34 : 1.14); q.stroke(); q.restore(); koerper(q, (p) => eck(p, 0.07, 1.46, 2.86, 0.45, 0.16), "#f1e8d4", L, { m: [1.5, 1.7], r: 0.8, d: 0.05, rand: "#6d5d54" }); for (let i = 0; i < 13; i += 1) linie(q, "rgba(90,70,60,.3)", 0.03, [0.28 + i * 0.204, 1.53], [0.28 + i * 0.204, 1.85]); for (let i = 0; i < 16; i += 1) { const w = i * 2.4, r = 0.08 + (i / 16) * 0.3; fleck(q, 1.5 + Math.cos(w) * r, 0.48 + Math.sin(w) * r, 0.13, 0.13, i % 3 ? "#f1e8d4" : "#d9ccb4"); } fleck(q, 1.5 + L[0] * 0.14, 0.48 + L[1] * 0.14, 0.14, 0.12, "#fffaf0"); },
    gitarre(q, L, v) { const f = ["#d98f3c", "#b9532f", "#3f6a63"][v % 3], P = (p) => { p.beginPath(); p.moveTo(0.3, 1.14); p.bezierCurveTo(0.02, 1.2, 0.02, 1.64, 0.2, 1.86); p.bezierCurveTo(-0.02, 2.1, 0.02, 2.93, 0.98, 2.93); p.bezierCurveTo(1.96, 2.93, 2.04, 2.1, 1.78, 1.84); p.bezierCurveTo(1.96, 1.5, 1.86, 1.08, 1.5, 1.08); p.bezierCurveTo(1.2, 1.08, 1.14, 1.3, 0.86, 1.26); p.closePath(); }; koerper(q, P, f, L, { m: [1, 2], r: 1.1, d: 0.09 }); fleck(q, 0.98, 1.95, 0.32, 0.32, hell(f, 0.35)); fleck(q, 0.98, 1.95, 0.25, 0.25, "#2b1a16"); q.fillStyle = "#3a2420"; eck(q, 0.68, 2.44, 0.66, 0.13, 0.04); q.fill(); q.save(); q.translate(0.54, 1); q.rotate(-0.24); q.fillStyle = "#4a2d22"; q.fillRect(-0.14, -0.6, 0.28, 1.42); for (let i = 0; i < 6; i += 1) linie(q, "#c9b38a", 0.022, [-0.14, -0.5 + i * 0.19], [0.14, -0.5 + i * 0.19]); koerper(q, (p) => eck(p, -0.2, -0.92, 0.4, 0.38, 0.07), "#5b3728", L, { m: [0, -0.75], r: 0.3, d: 0.03, lw: 0.03 }); for (const y of [-0.84, -0.72, -0.6]) { fleck(q, -0.25, y, 0.05, 0.035, "#ddd6c4"); fleck(q, 0.25, y, 0.05, 0.035, "#ddd6c4"); } for (const x of [-0.07, 0, 0.07]) linie(q, "rgba(255,250,230,.75)", 0.016, [x, -0.6], [x * 1.6, 1.52]); q.restore(); },
    kissen(q, L, v) { const f = ["#6a86c8", "#d9776a", "#5fa58d"][v % 3]; wurst(q, (p) => { p.beginPath(); p.moveTo(0.5, 0.5); p.lineTo(0.5, 0.95); p.bezierCurveTo(0.5, 1.46, 0.85, 1.5, 1.5, 1.5); p.bezierCurveTo(2.15, 1.5, 2.5, 1.46, 2.5, 0.95); p.lineTo(2.5, 0.5); }, 0.84, f, L); q.save(); q.setLineDash([0.07, 0.06]); q.strokeStyle = hell(f, 0.55); q.lineWidth = 0.025; q.beginPath(); q.moveTo(0.5, 0.3); q.lineTo(0.5, 0.95); q.bezierCurveTo(0.5, 1.46, 0.85, 1.5, 1.5, 1.5); q.bezierCurveTo(2.15, 1.5, 2.5, 1.46, 2.5, 0.95); q.lineTo(2.5, 0.3); q.stroke(); q.restore(); },
    nudel(q, L, v) { const f = ["#f08b2e", "#45b0a5", "#e85d86"][v % 3]; wurst(q, (p) => { p.beginPath(); p.moveTo(2.52, 0.5); p.lineTo(1.9, 0.5); p.bezierCurveTo(1.35, 0.5, 1.65, 1.5, 1.1, 1.5); p.lineTo(0.48, 1.5); }, 0.8, f, L); fleck(q, 2.72, 0.5, 0.1, 0.17, dunkel(f, 0.45)); fleck(q, 0.28, 1.5, 0.1, 0.17, dunkel(f, 0.45)); },
    nudelZ(q, L, v) { q.save(); q.translate(3, 0); q.scale(-1, 1); MAL.nudel(q, [-L[0], L[1]], v + 1); q.restore(); },
    schal(q, L, v) { const f = STOFF[(v + 2) % 5], P = (p) => { p.beginPath(); p.moveTo(2.66, 0.5); p.lineTo(1.9, 0.5); p.bezierCurveTo(1.35, 0.5, 1.65, 1.5, 1.1, 1.5); p.lineTo(0.34, 1.5); }; for (let i = 0; i < 5; i += 1) { linie(q, "#f3ead7", 0.06, [2.6, 0.2 + i * 0.15], [2.95, 0.2 + i * 0.15]); linie(q, "#f3ead7", 0.06, [0.4, 1.2 + i * 0.15], [0.05, 1.2 + i * 0.15]); } wurst(q, P, 0.78, f, L, { cap: "butt" }); q.save(); q.lineCap = "butt"; q.setLineDash([0.16, 0.24]); P(q); q.strokeStyle = "rgba(246,236,214,.85)"; q.lineWidth = 0.7; q.stroke(); q.restore(); },
    schalZ(q, L, v) { q.save(); q.translate(3, 0); q.scale(-1, 1); MAL.schal(q, [-L[0], L[1]], v + 1); q.restore(); },
    // --- der Ring: in der Mitte ist ein Loch
    donut(q, L) { const R = (p) => { p.beginPath(); p.arc(1.5, 1.5, 0.96, 0, TAU); }; wurst(q, R, 0.9, "#dca55a", L); q.fillStyle = "#f07fae"; q.beginPath(); for (let i = 0; i <= 48; i += 1) { const w = i / 48 * TAU, r = 1.3 + 0.06 * Math.sin(w * 7) + 0.03 * Math.sin(w * 11); q.lineTo(1.5 + Math.cos(w) * r, 1.5 + Math.sin(w) * r); } q.closePath(); q.moveTo(2.12, 1.5); q.arc(1.5, 1.5, 0.62, 0, TAU, true); q.fill("evenodd"); q.save(); q.translate(L[0] * 0.08, L[1] * 0.08); R(q); q.strokeStyle = "rgba(255,255,255,.35)"; q.lineWidth = 0.22; q.stroke(); q.restore(); const fa = ["#fff6d8", "#f4c33f", "#5ec1c0", "#e5483f", "#7b5bb5"]; for (let i = 0; i < 34; i += 1) { const w = i * 2.399, r = 0.74 + (i * 0.37 % 1) * 0.46; q.save(); q.translate(1.5 + Math.cos(w) * r, 1.5 + Math.sin(w) * r); q.rotate(i * 1.7); q.fillStyle = fa[i % 5]; eck(q, -0.065, -0.022, 0.13, 0.044, 0.02); q.fill(); q.restore(); } },
    kranz(q, L) { wurst(q, (p) => { p.beginPath(); p.arc(1.5, 1.5, 0.96, 0, TAU); }, 0.84, "#3f7a45", L); q.lineCap = "round"; for (let i = 0; i < 90; i += 1) { const w = i * 2.399, r = 0.6 + (i * 0.61 % 1) * 0.74, x = 1.5 + Math.cos(w) * r, y = 1.5 + Math.sin(w) * r, a = w + 1.2 + (i % 3) * 0.5; linie(q, i % 2 ? "#63a05a" : "#2a5a38", 0.05, [x, y], [x + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17]); } for (let i = 0; i < 4; i += 1) { const w = i * TAU / 4 + 0.4, x = 1.5 + Math.cos(w) * 0.96, y = 1.5 + Math.sin(w) * 0.96; koerper(q, (p) => { p.beginPath(); p.arc(x, y, 0.2, 0, TAU); }, "#cf3f38", L, { m: [x, y], r: 0.2, d: 0.03, lw: 0.03 }); fleck(q, x, y, 0.05, 0.05, "#fff1c0"); const u = w + TAU / 8; for (let k = 0; k < 3; k += 1) fleck(q, 1.5 + Math.cos(u + k * 0.1 - 0.1) * (0.9 + k % 2 * 0.12), 1.5 + Math.sin(u + k * 0.1 - 0.1) * (0.9 + k % 2 * 0.12), 0.07, 0.07, "#e6b93e"); } },
    // Der Dackel wird jedes Bild gemalt (er lebt); dies ist nur sein Umriss für den Schatten.
    dackel(q) { q.fillStyle = "#8a4a25"; eck(q, 0.3, 0.24, 2.4, 0.56, 0.28); q.fill(); },
  };
  // Was es je Ferien ist: Sommer, Herbst, Winter, Frühling, Nacht
  const DING = {
    [kern.F.E1]: [["melone", "wasserball"], ["kuerbis", "fussball"], ["helm", "paeckli"], ["fussball", "melone"], ["wasserball", "helm", "kuerbis"]],
    [kern.F.I2]: [["handkoffer", "kuehlbox", "tasche"], ["handkoffer", "tasche"], ["paket", "handkoffer", "tasche"], ["tasche", "handkoffer", "kuehlbox"], ["handkoffer", "tasche", "kuehlbox"]],
    [kern.F.I3]: [["rolle", "golfsack"], ["rolle"], ["rolle", "rolle"], ["golfsack", "rolle"], ["rolle", "golfsack"]],
    [kern.F.I4]: [["schirm", "brett"], ["schirm"], ["ski"], ["schirm", "brett"], ["ski", "brett"]],
    [kern.F.O4]: [["hartschale", "korb"], ["rucksack", "katzenbox"], ["grosspaket", "hartschale"], ["korb", "katzenbox", "rucksack"], ["hartschale", "katzenbox", "rucksack"]],
    [kern.F.R6]: [["boot", "schrankkoffer"], ["schrankkoffer"], ["schlitten"], ["schrankkoffer", "boot"], ["schrankkoffer", "schlitten"]],
    [kern.F.V3]: [["stiefel"], ["stiefel"], ["skischuh"], ["stiefel"], ["stiefel", "skischuh"]],
    [kern.F.L4]: [["flamingo"]], [kern.F.J4]: [["rutschauto"]], [kern.F.T4]: [["strohhut"], ["strohhut"], ["muetze"], ["strohhut"], ["muetze"]],
    [kern.F.P5]: [["gitarre"]], [kern.F.U5]: [["kissen"]], [kern.F.S4]: [["nudel"], ["schal"], ["schal"], ["nudel"], ["nudel"]], [kern.F.Z4]: [["nudelZ"], ["schalZ"], ["schalZ"], ["nudelZ"], ["nudelZ"]],
    [kern.F.RING]: [["donut"], ["donut"], ["kranz"], ["donut"], ["donut"]], [kern.F.HUND]: [["dackel"]],
  };
  const dingVon = (q, ferien) => { const l = DING[q.f], r = l[ferien] || l[0]; return r[q.bild % r.length]; };
  // Woraus es ist: so klingt es, wenn man es ablegt
  const STOFFLICH = { handkoffer: "leder", schrankkoffer: "holz", schlitten: "holz", gitarre: "saiten", korb: "holz", ski: "holz", brett: "holz", hartschale: "plastik", kuehlbox: "plastik", katzenbox: "plastik", helm: "plastik", rutschauto: "plastik", skischuh: "plastik", golfsack: "metall", schirm: "metall", melone: "frucht", kuerbis: "frucht", boot: "gummi", wasserball: "gummi", fussball: "gummi", donut: "gummi", flamingo: "gummi", stiefel: "gummi", nudel: "gummi", nudelZ: "gummi" };

  // Vorgemalte Bilder des Gepäcks: je Ding, Drehung und Zellengrösse eines, dazu sein Schatten.
  const VORRAT = new Map(); const LICHT = [-0.55, -0.835], RAND = 0.16;
  const lichtIn = (r) => { let [x, y] = LICHT; for (let i = 0; i < r; i += 1) [x, y] = [y, -x]; return [x, y]; };
  function dingBild(art, f, r, v, c) {
    const id = `${art}/${r}/${v % 60}/${c}`; let b = VORRAT.get(id); if (b) return b;
    const A0 = kern.FORM[f][0], R0 = kern.FORM[f][r], p = c * view.dpr, k = leinwand((R0.w + 2 * RAND) * p, (R0.h + 2 * RAND) * p), q = k.getContext("2d");
    const hin = (q, m) => { q.setTransform(m, 0, 0, m, (R0.w / 2 + RAND) * m, (R0.h / 2 + RAND) * m); q.rotate(r * Math.PI / 2); q.translate(-A0.w / 2, -A0.h / 2); };
    hin(q, p); MAL[art](q, lichtIn(r), v);
    // Der Schatten: die weiche, dunkle Gestalt desselben Dings, klein vorgemalt
    const m = Math.min(p, 22), s = leinwand((R0.w + 0.8) * m, (R0.h + 0.8) * m), t = s.getContext("2d"); t.shadowColor = "#1a0f20"; t.shadowBlur = m * 0.22; t.shadowOffsetX = 4000; t.drawImage(k, -4000 + (0.4 - RAND) * m, (0.4 - RAND) * m, (R0.w + 2 * RAND) * m, (R0.h + 2 * RAND) * m);
    b = { k, s, w: R0.w, h: R0.h, nr: 0 }; VORRAT.set(id, b); return b;
  }

  // ---------------------------------------------------------------------------
  // Die Autos von hinten: der offene Kofferraum, schräg von oben gesehen.
  // Gemalt in Zellen, Nullpunkt ist die linke obere Ecke der Ladefläche.
  // ---------------------------------------------------------------------------
  // farben: je Bauart; rund: wie rund das Heck ist; licht: Form der Rücklichter;
  // stoss: Stossstange; matte, sitz: innen; dach: was oben aus dem Deckel wird
  const HECK = {
    winzling: { farben: ["#f0c23a", "#ef7f6a", "#7cc4bd"], rund: 0.85, licht: "rund", stoss: "farbe", matte: "#4a4650", sitz: "#c9533f" },
    klein: { farben: ["#e1574a", "#4f9fc8", "#f1b53c"], rund: 0.6, licht: "rund", stoss: "farbe", matte: "#474550", sitz: "#4c6076" },
    stadt: { farben: ["#5aa88f", "#3f78b5", "#d98336"], rund: 0.45, licht: "hoch", stoss: "schwarz", matte: "#48444c", sitz: "#54606e" },
    kombi: { farben: ["#35618f", "#8b3f4d", "#6f7f88"], rund: 0.35, licht: "hoch", stoss: "farbe", matte: "#4b4540", sitz: "#8b6b4c" },
    oldtimer: { farben: ["#8fb8a4", "#c96a5a", "#e7d3a4"], rund: 1.3, licht: "rund", stoss: "chrom", matte: "#5a4437", sitz: "#a8432f" },
    cabrio: { farben: ["#c93a42", "#f2ede0", "#3c8ea0"], rund: 0.8, licht: "quer", stoss: "chrom", matte: "#4c4038", sitz: "#b9763a" },
    radkasten: { farben: ["#7c8a52", "#b8642f", "#dadcd6"], rund: 0.3, licht: "hoch", stoss: "schwarz", matte: "#42444a", sitz: "#50584a" },
    camper: { farben: ["#4aa3a2", "#e58a3c", "#d95f4d"], rund: 0.55, licht: "rund", stoss: "chrom", matte: "#6b4f38", sitz: "#d9a441", bauch: "#f3ecdb" },
    bus: { farben: ["#3f6ea8", "#7d5794", "#4f8f5f"], rund: 0.3, licht: "hoch", stoss: "schwarz", matte: "#454650", sitz: "#47566b" },
    reisecar: { farben: ["#d8503f", "#2f7f93", "#e8a42e"], rund: 0.2, licht: "balken", stoss: "schwarz", matte: "#50535a", sitz: "#345a80", bauch: "#f4efe4" },
    ersatzrad: { farben: ["#eee6d2", "#587d9c", "#b04a3b"], rund: 0.4, licht: "hoch", stoss: "chrom", matte: "#4d4742", sitz: "#7a4b3b" },
    katze: { farben: ["#a9566a", "#4b8a8f", "#d9a13c"], rund: 0.5, licht: "hoch", stoss: "farbe", matte: "#4c4450", sitz: "#6c5470" },
  };
  const lack = (A0) => HECK[A0.art.n].farben[A0.farbe % 3];
  // Der Rahmen um die Ladefläche: so weit reicht das Auto (in Zellen)
  const SEITE = 0.66, OBEN = 1, UNTEN = 1.2;
  function heckBild(A0, c) {
    const H = HECK[A0.art.n], f = lack(A0), { w, h } = A0.art, p = c * view.dpr, k = leinwand((w + 2 * SEITE + 0.3) * p, (h + OBEN + UNTEN + 0.1) * p), q = k.getContext("2d"), L = LICHT, mitte = { m: [w / 2, h / 2], r: Math.max(w, h) * 0.62 };
    q.setTransform(p, 0, 0, p, (SEITE + 0.15) * p, OBEN * p); q.lineJoin = "round";
    // Räder und Auspuff
    for (const x of [-SEITE + 0.1, w + SEITE - 0.86]) { q.fillStyle = "#221e26"; eck(q, x, h + 0.4, 0.76, 0.75, 0.16); q.fill(); q.fillStyle = "rgba(255,255,255,.09)"; for (let i = 0; i < 4; i += 1) q.fillRect(x + 0.1 + i * 0.16, h + 0.86, 0.06, 0.28); }
    q.fillStyle = "#16131a"; eck(q, w - 0.95, h + 0.74, 0.34, 0.24, 0.1); q.fill(); q.fillStyle = "#8d8f95"; eck(q, w - 0.98, h + 0.72, 0.34, 0.2, 0.1); q.fill(); fleck(q, w - 0.81, h + 0.82, 0.1, 0.07, "#1a161c");
    // Die Karosserie: oben (am Dach) schmaler
    const s = SEITE, r = H.rund, leib = (p0) => { p0.beginPath(); p0.moveTo(-s + 0.2, -OBEN + 0.05); p0.lineTo(w + s - 0.2, -OBEN + 0.05); p0.quadraticCurveTo(w + s - 0.02, 0.1, w + s, h * 0.42); p0.lineTo(w + s, h + 0.72 - Math.min(r, 0.9)); p0.quadraticCurveTo(w + s, h + 0.78, w + s - Math.min(r, 0.9), h + 0.78); p0.lineTo(-s + Math.min(r, 0.9), h + 0.78); p0.quadraticCurveTo(-s, h + 0.78, -s, h + 0.72 - Math.min(r, 0.9)); p0.lineTo(-s, h * 0.42); p0.quadraticCurveTo(-s + 0.02, 0.1, -s + 0.2, -OBEN + 0.05); p0.closePath(); };
    koerper(q, leib, f, L, { ...mitte, d: 0.1, lw: 0.06 });
    if (H.bauch) { q.save(); leib(q); q.clip(); q.fillStyle = H.bauch; q.fillRect(-s, h * 0.55, w + 2 * s, h); q.fillStyle = "rgba(60,30,40,.18)"; q.fillRect(-s, h * 0.55, w + 2 * s, 0.06); const g1 = q.createLinearGradient(-s, 0, w + s, 0); g1.addColorStop(0, "rgba(255,255,255,.2)"); g1.addColorStop(0.5, "rgba(255,255,255,0)"); g1.addColorStop(1, "rgba(40,20,40,.25)"); q.fillStyle = g1; q.fillRect(-s, h * 0.55, w + 2 * s, h); q.restore(); }
    // Rücklichter
    const lampe = (x, y, b, l, fa, rr) => { koerper(q, (p0) => eck(p0, x, y, b, l, rr), fa, L, { m: [x + b / 2, y + l / 2], r: l / 2, d: 0.03, lw: 0.035, rand: "#4a1a20" }); q.fillStyle = "rgba(255,255,255,.5)"; eck(q, x + b * 0.18, y + l * 0.12, b * 0.3, l * 0.22, 0.05); q.fill(); };
    for (const v of [0, 1]) { const x = v ? w + s - 0.48 : -s + 0.1, y = h - 1.15; if (H.licht === "rund") { lampe(x, h - 0.62, 0.38, 0.38, "#d8322f", 0.19); lampe(x + 0.05, h - 1, 0.28, 0.28, "#f09a2c", 0.14); } else if (H.licht === "quer") { lampe(v ? w + s - 0.62 : -s + 0.06, h - 0.1, 0.56, 0.24, "#d8322f", 0.1); } else if (H.licht === "balken") { lampe(x + 0.06, h - 0.5, 0.26, 0.5, "#e88a2a", 0.06); } else { lampe(x, y, 0.36, 0.62, "#d8322f", 0.1); lampe(x, y - 0.36, 0.36, 0.32, "#f0a02c", 0.08); } }
    // Stossstange
    const SF = H.stoss === "chrom" ? "#c9ced4" : H.stoss === "schwarz" ? "#3a3942" : dunkel(f, 0.14); koerper(q, (p0) => eck(p0, -s - 0.06, h + 0.3, w + 2 * s + 0.12, 0.5, 0.2), SF, L, { m: [w / 2, h + 0.55], r: 0.4, d: 0.05, lw: 0.05 }); if (H.stoss === "chrom") { q.fillStyle = "rgba(255,255,255,.75)"; eck(q, -s + 0.1, h + 0.37, w + 2 * s - 0.2, 0.08, 0.04); q.fill(); q.fillStyle = "rgba(60,70,90,.45)"; eck(q, -s + 0.1, h + 0.62, w + 2 * s - 0.2, 0.07, 0.03); q.fill(); } for (const x of [-s + 0.12, w + s - 0.42]) { q.fillStyle = "#c33a33"; eck(q, x, h + 0.5, 0.3, 0.13, 0.04); q.fill(); }
    // Die Öffnung mit Gummirand; dahinter Rücksitz, unten die Ladefläche
    q.fillStyle = "#1d1920"; eck(q, -0.15, -OBEN + 0.12, w + 0.3, h + OBEN + 0.02, 0.18); q.fill(); q.fillStyle = dunkel(H.matte, 0.35); eck(q, -0.06, -OBEN + 0.2, w + 0.12, h + OBEN - 0.14, 0.12); q.fill();
    const n = Math.max(1, Math.round(w / 1.7)), b = w / n; for (let i = 0; i < n; i += 1) { koerper(q, (p0) => eck(p0, i * b + 0.04, -0.62, b - 0.08, 0.62, [0.16, 0.16, 0.04, 0.04]), H.sitz, L, { m: [i * b + b / 2, -0.3], r: 0.6, d: 0.04, lw: 0.035 }); linie(q, dunkel(H.sitz, 0.35), 0.025, [i * b + b * 0.36, -0.52], [i * b + b * 0.36, -0.06]); linie(q, dunkel(H.sitz, 0.35), 0.025, [i * b + b * 0.64, -0.52], [i * b + b * 0.64, -0.06]); }
    // Die Matte: Sie ist abgesteppt, ein Feld je Zelle.
    const mv = q.createLinearGradient(0, 0, w * 0.5, h); mv.addColorStop(0, hell(H.matte, 0.16)); mv.addColorStop(1, hell(H.matte, 0.05)); q.fillStyle = mv; eck(q, 0, 0, w, h, 0.06); q.fill();
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { if (A0.art.k[y][x] !== "#") continue; q.fillStyle = (x + y) % 2 ? "rgba(255,245,225,.05)" : "rgba(0,0,0,.05)"; eck(q, x + 0.03, y + 0.03, 0.94, 0.94, 0.1); q.fill(); linie(q, "rgba(255,245,225,.1)", 0.03, [x + 0.1, y + 0.05], [x + 0.9, y + 0.05]); q.save(); q.setLineDash([0.06, 0.07]); q.lineCap = "butt"; eck(q, x + 0.03, y + 0.03, 0.94, 0.94, 0.1); q.strokeStyle = "rgba(10,5,15,.42)"; q.lineWidth = 0.03; q.stroke(); q.restore(); }
    // Was nicht Ladefläche ist: Radkasten, runde Ecken – verkleidetes Blech
    const zu = (x, y) => x >= 0 && y >= 0 && x < w && y < h && A0.art.k[y][x] !== "#", D = A0.art.ding, imDing = (x, y) => D && x >= D.x && x < D.x + D.w && y >= D.y && y < D.y + D.h;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (zu(x, y) && !imDing(x, y)) { const o = y === 0, u = y === h - 1, l = x === 0, e = [o && !l ? 0 : 0, 0, 0, 0]; if (o || u) { e[l ? (o ? 2 : 1) : (o ? 3 : 0)] = 0.62; } else { e[l ? 1 : 0] = 0.34; e[l ? 2 : 3] = 0.34; } koerper(q, (p0) => eck(p0, x + (l ? -0.06 : 0.02), y + (o ? -0.06 : 0.03), 1.04, o || u ? 1.03 : 0.94, e), hell(H.matte, 0.3), L, { m: [x + 0.5, y + 0.5], r: 0.7, d: 0.07, lw: 0.04 }); if (!o && !u) { q.fillStyle = "rgba(20,10,25,.35)"; for (let i = 0; i < 3; i += 1) q.fillRect(x + 0.22, y + 0.3 + i * 0.17, 0.56, 0.05); } }
    if (A0.art.wand) { koerper(q, (p0) => eck(p0, A0.art.wand - 0.06, -0.1, 0.12, h + 0.14, 0.03), "#c48b4a", L, { m: [A0.art.wand, h / 2], r: 0.2, d: 0.02, lw: 0.025 }); }
    if (D?.art === "rad") { const mx = D.x + 1, my = D.y + 1; koerper(q, (p0) => { p0.beginPath(); p0.arc(mx, my, 0.94, 0, TAU); }, "#37343d", L, { m: [mx, my], r: 1, d: 0.08 }); q.strokeStyle = "rgba(255,255,255,.12)"; q.lineWidth = 0.05; for (let i = 0; i < 24; i += 1) { const a = i / 24 * TAU; linie(q, "rgba(0,0,0,.35)", 0.045, [mx + Math.cos(a) * 0.76, my + Math.sin(a) * 0.76], [mx + Math.cos(a) * 0.9, my + Math.sin(a) * 0.9]); } koerper(q, (p0) => { p0.beginPath(); p0.arc(mx, my, 0.56, 0, TAU); }, "#c3c8cd", L, { m: [mx, my], r: 0.6, d: 0.05 }); for (let i = 0; i < 5; i += 1) { const a = i * TAU / 5 - 0.3; fleck(q, mx + Math.cos(a) * 0.33, my + Math.sin(a) * 0.33, 0.1, 0.1, "#3c3942"); } fleck(q, mx, my, 0.1, 0.1, "#3c3942"); }
    // Schatten der Ränder auf die Ladefläche: Das Licht kommt von oben links.
    const so = q.createLinearGradient(0, -0.02, 0, 0.5); so.addColorStop(0, "rgba(10,4,16,.5)"); so.addColorStop(1, "rgba(10,4,16,0)"); q.fillStyle = so; q.fillRect(0, 0, w, 0.5); const sl = q.createLinearGradient(0, 0, 0.34, 0); sl.addColorStop(0, "rgba(10,4,16,.38)"); sl.addColorStop(1, "rgba(10,4,16,0)"); q.fillStyle = sl; q.fillRect(0, 0, 0.34, h);
    // Ladekante
    q.fillStyle = "#b9bec4"; eck(q, -0.02, h + 0.06, w + 0.04, 0.13, 0.05); q.fill(); q.fillStyle = "rgba(255,255,255,.55)"; q.fillRect(0.05, h + 0.07, w - 0.1, 0.03);
    return { k, x: -(SEITE + 0.15), y: -OBEN, w: w + 2 * SEITE + 0.3, h: h + OBEN + UNTEN + 0.1 };
  }
  // Der Deckel: einmal von innen (offen), einmal von aussen (zu)
  const DECKEL_H = 1.2;
  function deckelBild(A0, c, aussen) {
    const H = HECK[A0.art.n], f = lack(A0), w = A0.art.w + 0.5, p = c * view.dpr, hoch = aussen ? A0.art.h + OBEN + 0.25 : DECKEL_H, k = leinwand((w + 0.5) * p, (hoch + 0.1) * p), q = k.getContext("2d"); q.setTransform(p, 0, 0, p, 0.25 * p, 0.05 * p); q.lineJoin = "round"; const L = LICHT;
    if (aussen) {
      koerper(q, (p0) => eck(p0, 0, 0, w, hoch - 0.05, [0.3, 0.3, 0.26, 0.26]), f, L, { m: [w / 2, hoch / 2], r: hoch * 0.6, d: 0.1, lw: 0.06 }); if (H.bauch) { q.save(); eck(q, 0.03, 0.03, w - 0.06, hoch - 0.11, 0.24); q.clip(); q.fillStyle = H.bauch; q.fillRect(0, hoch * 0.62, w, hoch); q.restore(); }
      koerper(q, (p0) => eck(p0, 0.26, 0.24, w - 0.52, hoch * 0.4, 0.22), "#2f4354", L, { m: [w / 2, hoch * 0.24], r: 1.4, d: 0.05, rand: "#1d1920" }); q.save(); eck(q, 0.3, 0.28, w - 0.6, hoch * 0.4 - 0.08, 0.18); q.clip(); const v = q.createLinearGradient(0, 0.2, 0, hoch * 0.44); v.addColorStop(0, "rgba(190,225,240,.85)"); v.addColorStop(1, "rgba(120,160,190,.25)"); q.fillStyle = v; q.fillRect(0, 0, w, hoch); q.fillStyle = "rgba(255,255,255,.35)"; zug(q, [w * 0.2, 0], [w * 0.42, 0], [w * 0.24, hoch], [w * 0.02, hoch]); q.fill(); zug(q, [w * 0.5, 0], [w * 0.56, 0], [w * 0.38, hoch], [w * 0.32, hoch]); q.fill(); q.restore();
      linie(q, "#1d1920", 0.06, [w * 0.5, 0.24 + hoch * 0.4], [w * 0.66, 0.34 + hoch * 0.16]); const gy = hoch * 0.76; koerper(q, (p0) => eck(p0, w / 2 - 0.5, gy, 1, 0.24, 0.1), "#d4d8dc", L, { m: [w / 2, gy + 0.12], r: 0.3, d: 0.03, lw: 0.035 }); linie(q, dunkel(f, 0.3), 0.035, [0.2, hoch * 0.58], [w - 0.2, hoch * 0.58]);
    } else {
      // Offen: von unten gesehen, vorn (oben im Bild) breiter
      const P = (p0) => { p0.beginPath(); p0.moveTo(0.2, hoch - 0.02); p0.lineTo(-0.1, 0.24); p0.quadraticCurveTo(-0.12, 0.04, 0.2, 0.04); p0.lineTo(w - 0.2, 0.04); p0.quadraticCurveTo(w + 0.12, 0.04, w + 0.1, 0.24); p0.lineTo(w - 0.2, hoch - 0.02); p0.closePath(); };
      koerper(q, P, f, L, { m: [w / 2, 0.6], r: 1.2, d: 0.06, lw: 0.06 }); const I = (p0) => { p0.beginPath(); p0.moveTo(0.38, hoch - 0.1); p0.lineTo(0.14, 0.24); p0.lineTo(w - 0.14, 0.24); p0.lineTo(w - 0.38, hoch - 0.1); p0.closePath(); }; I(q); q.fillStyle = "#3b3742"; q.fill();
      q.save(); I(q); q.clip(); q.fillStyle = "#56505c"; q.fillRect(0, 0, w, 0.52); q.fillStyle = "rgba(255,255,255,.08)"; q.fillRect(0, 0.24, w, 0.04); const v = q.createLinearGradient(0, 0.5, 0, hoch); v.addColorStop(0, "#a9d3e6"); v.addColorStop(1, "#6f9fb9"); q.fillStyle = v; zug(q, [0.5, 0.56], [w - 0.5, 0.56], [w - 0.62, hoch - 0.16], [0.62, hoch - 0.16]); q.fill(); q.fillStyle = "rgba(255,255,255,.4)"; zug(q, [w * 0.3, 0.56], [w * 0.44, 0.56], [w * 0.36, hoch], [w * 0.22, hoch]); q.fill(); zug(q, [w * 0.5, 0.56], [w * 0.54, 0.56], [w * 0.46, hoch], [w * 0.42, hoch]); q.fill(); q.restore();
      for (const x of [0.3, w - 0.3]) linie(q, "#b9bec6", 0.06, [x, hoch], [x + (x < 1 ? 0.06 : -0.06), 0.36]);
    }
    return { k, w: w + 0.5, h: hoch + 0.1 };
  }

  // ---------------------------------------------------------------------------
  // Die Autos von der Seite, für die Schlange (1 = eine Autolänge, Räder auf 0, nach links)
  // ---------------------------------------------------------------------------
  const SEITLICH = new Map();
  function seitenBild(n, farbe, l) {
    const id = `${n}/${farbe}/${l}`; let b = SEITLICH.get(id); if (b) return b; const H = HECK[n], f = H.farben[farbe % 3], p = l * view.dpr, k = leinwand(1.1 * p, 0.86 * p), q = k.getContext("2d"), L = LICHT; q.setTransform(p, 0, 0, p, 0.55 * p, 0.8 * p); q.lineJoin = "round"; const lw = 0.016;
    const rad = (x, r = 0.085) => { fleck(q, x, -r, r, r, "#231f27"); fleck(q, x, -r, r * 0.55, r * 0.55, "#c6cacf"); fleck(q, x, -r, r * 0.2, r * 0.2, "#5d5a63"); }, kopf = (x, y, i) => { fleck(q, x, y, 0.034, 0.038, ["#f0c6a0", "#c98f62", "#f4d3b4", "#8d5b3c"][i % 4]); q.fillStyle = ["#4a2e22", "#d8a53c", "#2a2024", "#a8532c"][(i * 3 + 1) % 4]; q.beginPath(); q.ellipse(x, y - 0.014, 0.038, 0.03, 0, Math.PI, TAU); q.fill(); };
    const scheibe = (...z) => { zug(q, ...z); q.fillStyle = "#bfe0ea"; q.fill(); q.strokeStyle = "#33303a"; q.lineWidth = 0.014; q.stroke(); }, leib = (pf, o = {}) => koerper(q, pf, f, L, { m: [0, -0.2], r: 0.36, d: 0.022, lw, ...o });
    const kiste = (x, y, w, h, fa, r = 0.02) => koerper(q, (p0) => eck(p0, x, y, w, h, r), fa, L, { m: [x + w / 2, y + h / 2], r: h, d: 0.012, lw: 0.012 }), rack = (x0, x1, y) => { linie(q, "#4a4650", 0.014, [x0, y], [x1, y]); };
    const v = farbe % 7;
    if (n === "reisecar") {
      leib((p0) => eck(p0, -0.5, -0.58, 1, 0.5, [0.07, 0.03, 0.03, 0.05])); q.fillStyle = H.bauch; q.fillRect(-0.485, -0.22, 0.97, 0.06); eck(q, -0.49, -0.53, 0.98, 0.2, 0.03); q.fillStyle = "#33414e"; q.fill(); for (let i = 0; i < 6; i += 1) { const x = -0.47 + i * 0.16; eck(q, x, -0.515, 0.142, 0.17, 0.02); q.fillStyle = "#bfe0ea"; q.fill(); if (i !== 4) kopf(x + 0.07, -0.39, i + v); } rad(-0.3, 0.09); rad(0.26, 0.09); rad(0.44, 0.07);
    } else if (n === "camper" || n === "bus") {
      const hoch = n === "camper" ? 0.5 : 0.46; leib((p0) => { p0.beginPath(); p0.moveTo(-0.47, -0.08); p0.quadraticCurveTo(-0.5, -0.26, -0.45, -0.3); p0.lineTo(-0.38, -hoch + 0.03); p0.quadraticCurveTo(-0.37, -hoch, -0.33, -hoch); p0.lineTo(0.42, -hoch); p0.quadraticCurveTo(0.48, -hoch, 0.48, -hoch + 0.07); p0.lineTo(0.48, -0.08); p0.closePath(); }); if (H.bauch) { q.fillStyle = H.bauch; q.fillRect(-0.455, -0.22, 0.925, 0.13); } scheibe([-0.42, -0.3], [-0.35, -hoch + 0.045], [-0.24, -hoch + 0.045], [-0.24, -0.28]); scheibe([-0.2, -0.28], [-0.2, -hoch + 0.045], [0.06, -hoch + 0.045], [0.06, -0.28]); scheibe([0.1, -0.28], [0.1, -hoch + 0.045], [0.42, -hoch + 0.045], [0.42, -0.28]); kopf(-0.3, -0.32, v); kopf(-0.07, -0.31, v + 1); kopf(0.2, -0.31, v + 2); kopf(0.33, -0.31, v + 3);
      if (n === "camper") { koerper(q, (p0) => { p0.beginPath(); p0.moveTo(-0.24, -hoch); p0.lineTo(-0.2, -hoch - 0.12); p0.lineTo(0.34, -hoch - 0.07); p0.lineTo(0.36, -hoch); p0.closePath(); }, "#f3ecdb", L, { m: [0, -hoch - 0.05], r: 0.1, d: 0.012, lw }); } else { rack(-0.26, 0.4, -hoch - 0.012); kiste(-0.2, -hoch - 0.12, 0.24, 0.1, "#a9642e"); kiste(0.08, -hoch - 0.1, 0.24, 0.08, "#2fa7a0"); } rad(-0.29); rad(0.3);
    } else {
      // Haube, Dach, Heck: je Bauart andere Masse
      const M = { winzling: [0.36, -0.2, -0.12, 0.2, 0.3, 0.46], klein: [0.43, -0.22, -0.1, 0.24, 0.36, 0.44], stadt: [0.45, -0.24, -0.12, 0.28, 0.4, 0.43], kombi: [0.49, -0.2, -0.08, 0.4, 0.47, 0.41], oldtimer: [0.49, -0.16, -0.06, 0.2, 0.3, 0.42], cabrio: [0.5, -0.14, -0.02, 0.1, 0.2, 0.36], radkasten: [0.48, -0.2, -0.13, 0.4, 0.46, 0.5], ersatzrad: [0.47, -0.2, -0.1, 0.34, 0.44, 0.43], katze: [0.47, -0.22, -0.08, 0.34, 0.45, 0.42] }[n], [b, s0, d0, d1, s1, hoch] = M, t = hoch * 0.6, rund = n === "oldtimer" || n === "winzling";
      leib((p0) => { p0.beginPath(); p0.moveTo(-b, -0.08); p0.quadraticCurveTo(-b - 0.01, -t + (rund ? 0.02 : 0.05), -b + (rund ? 0.1 : 0.05), -t); p0.lineTo(s0, -t - 0.01); if (n !== "cabrio") { p0.lineTo(d0, -hoch + 0.02); p0.quadraticCurveTo(d0 + 0.02, -hoch, d0 + 0.05, -hoch); p0.lineTo(d1 - 0.03, -hoch); p0.quadraticCurveTo(d1, -hoch, d1 + 0.02, -hoch + 0.03); } p0.lineTo(s1, -t); p0.quadraticCurveTo(b, -t, b, -t + (rund ? 0.12 : 0.05)); p0.lineTo(b, -0.08); p0.closePath(); });
      const m = (d0 + d1) / 2 + 0.02; if (n !== "cabrio") { scheibe([s0 + 0.045, -t + 0.005], [d0 + 0.035, -hoch + 0.035], [m - 0.015, -hoch + 0.035], [m - 0.015, -t + 0.005]); scheibe([m + 0.015, -t + 0.005], [m + 0.015, -hoch + 0.035], [d1 - 0.015, -hoch + 0.035], [s1 - 0.045, -t + 0.005]); kopf((s0 + m) / 2 + 0.03, -t - 0.045, v); kopf((m + s1) / 2, -t - 0.04, v + 1); } else { linie(q, "#4a4650", 0.02, [s0, -t], [d0, -hoch]); kopf(0.06, -t - 0.04, v); kopf(0.2, -t - 0.04, v + 1); q.fillStyle = "#4a3328"; eck(q, 0.24, -t - 0.05, 0.16, 0.06, 0.025); q.fill(); }
      linie(q, dunkel(f, 0.4), 0.012, [m, -t + 0.02], [m, -0.1]); if (n === "oldtimer") { linie(q, "#eef1f2", 0.018, [-b + 0.03, -t * 0.55], [b - 0.02, -t * 0.55]); } rad(-b * 0.62); rad(b * 0.64);
      if (n === "kombi") { rack(-0.02, 0.36, -hoch - 0.012); kiste(0, -hoch - 0.1, 0.34, 0.085, "#3a3f4b", 0.04); } else if (n === "stadt") { rack(-0.06, 0.22, -hoch - 0.012); kiste(-0.04, -hoch - 0.09, 0.14, 0.075, "#a9642e"); kiste(0.11, -hoch - 0.07, 0.11, 0.055, "#e9a52f"); } else if (n === "radkasten") { rack(-0.1, 0.36, -hoch - 0.012); koerper(q, (p0) => eck(p0, -0.14, -hoch - 0.055, 0.54, 0.042, 0.02), "#f2c94c", L, { m: [0.1, -hoch - 0.03], r: 0.05, d: 0.008, lw: 0.01 }); } else if (n === "katze") { rack(-0.02, 0.28, -hoch - 0.012); kiste(0, -hoch - 0.09, 0.24, 0.07, "#4b8f5c", 0.035); } else if (n === "klein") { rack(-0.05, 0.2, -hoch - 0.012); for (const y of [0.025, 0.05]) linie(q, "#e2604f", 0.018, [-0.16, -hoch - y], [0.32, -hoch - y]); }
    }
    const vorn = n === "reisecar" ? -0.5 : n === "camper" || n === "bus" ? -0.47 : null; fleck(q, (vorn ?? -{ winzling: 0.36, klein: 0.43, stadt: 0.45, kombi: 0.49, oldtimer: 0.49, cabrio: 0.5, radkasten: 0.48, ersatzrad: 0.47, katze: 0.47 }[n]) + 0.035, -0.17, 0.024, 0.032, "#fff3c4"); q.fillStyle = "rgba(20,10,20,.35)"; q.fillRect(-0.42, -0.085, 0.84, 0.015);
    b = { k, w: 1.1, h: 0.86, y: 0.8 }; SEITLICH.set(id, b); return b;
  }

  // ---------------------------------------------------------------------------
  // Die Ferien: Jahreszeit und Licht. Dieselbe Strasse, ein Jahr lang.
  // ---------------------------------------------------------------------------
  const FERIEN = [
    { himmel: ["#6db6e0", "#dff0ee"], berg: "#8fb0c8", schnee: "#f4f8f8", huegel: ["#8fbf74", "#74a95a"], laub: ["#4f8f45", "#68a84f"], wiese: "#86b85f", strasse: "#77757d", platz: ["#e3d6bf", "#d3c3a8"], fuge: "#bba98b", dach: "#b5573f", streu: ["#f3ecd8", "#c7b694"] },
    { himmel: ["#e0a069", "#f8e4bb"], berg: "#a58fa0", schnee: "#f4e8dc", huegel: ["#c9a45a", "#b0853f"], laub: ["#d2762a", "#e2a33a", "#b6482d"], wiese: "#b39a4f", strasse: "#746d72", platz: ["#dac5a5", "#c5aa85"], fuge: "#a98d68", dach: "#8f4a38", streu: ["#d2762a", "#e2a33a", "#b6482d", "#8f5a2c"] },
    { himmel: ["#a9c8de", "#eef4f6"], berg: "#a9bdd0", schnee: "#ffffff", huegel: ["#eaf1f5", "#d5e2ea"], laub: ["#47695c", "#567a69"], wiese: "#eff4f6", strasse: "#8b8f9a", platz: ["#eaf0f4", "#d3dfe8"], fuge: "#c0cfdb", dach: "#f2f6f8", streu: ["#ffffff", "#c6d5e0"] },
    { himmel: ["#8cc6e8", "#f4eef0"], berg: "#9fb6cc", schnee: "#fbfbfd", huegel: ["#a8cf7c", "#8abb62"], laub: ["#f0b3c8", "#f8d3de", "#9ccb76"], wiese: "#9ccb70", strasse: "#7b7a82", platz: ["#ded9cb", "#cbc6b4"], fuge: "#b0ab97", dach: "#a85a4b", streu: ["#f6c6d6", "#fbe3ea", "#eea6c0"] },
    { himmel: ["#141b3e", "#3c3a68"], berg: "#2a3159", schnee: "#8f9cc8", huegel: ["#2b3a55", "#243049"], laub: ["#1f3a3c", "#28484a"], wiese: "#2c4045", strasse: "#3a3a4c", platz: ["#5c5a72", "#494862"], fuge: "#3c3b54", dach: "#40304a", streu: ["#6b6982", "#3f3e58"], nacht: true },
  ];
  const LANDBILD = new Map();
  function landBild(nr) { let b = LANDBILD.get(nr); if (!b) { b = landMalen(nr); LANDBILD.set(nr, b); } return b; }
  function landMalen(nr) {
    const A = FERIEN[nr], k = leinwand(canvas.width, canvas.height), q = k.getContext("2d", { alpha: false }), { cssW: w, cssH: h } = view, l = L.len, z = kern.wuerfel(31 + nr * 7), zz = (a, b) => a + z() * (b - a), nimm = (r) => r[Math.floor(z() * r.length)];
    q.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); q.lineJoin = "round"; const yH = L.yG - l * 0.05;
    let v = q.createLinearGradient(0, 0, 0, yH); v.addColorStop(0, A.himmel[0]); v.addColorStop(1, A.himmel[1]); q.fillStyle = v; q.fillRect(0, 0, w, yH + 2);
    if (A.nacht) { for (let i = 0; i < w / 9; i += 1) fleck(q, z() * w, z() * yH * 0.8, zz(0.4, 1.3), zz(0.4, 1.3), `rgba(255,250,225,${zz(0.3, 0.9)})`); fleck(q, w * 0.82, yH * 0.24, l * 0.17, l * 0.17, "#f7eecb"); fleck(q, w * 0.82 - l * 0.06, yH * 0.24 - l * 0.03, l * 0.15, l * 0.15, "#1f2549"); } else { const wolke = (x, y, r) => { for (const [u, o, m] of [[-1, 0.1, 0.6], [-0.35, -0.18, 0.8], [0.4, -0.1, 0.72], [1, 0.12, 0.5], [0, 0.16, 0.8]]) fleck(q, x + u * r, y + o * r, r * m, r * m * 0.62, `rgba(255,255,255,${nr === 1 ? 0.35 : 0.6})`); }; for (let i = 0; i < 2 + w / (l * 3); i += 1) wolke(z() * w, zz(0.05, 0.4) * yH, l * zz(0.16, 0.3)); }
    // Berge, mit Schnee oben
    for (const [hoch, tief, t] of [[1.35, 0.5, 0.35], [0.95, 0.3, 0]]) { const f = misch(A.berg, A.himmel[1], t), pts = [[-l * 0.3, yH]]; let x = -l * zz(0.2, 1); while (x < w + l) { pts.push([x, yH - l * zz(tief, tief + 0.16)], [x + l * zz(0.5, 0.8), yH - l * hoch * zz(0.66, 1)]); x += l * zz(1.3, 1.9); } pts.push([w + l, yH]); q.fillStyle = f; zug(q, ...pts); q.fill(); for (let i = 2; i < pts.length - 1; i += 2) { const [a, b] = pts[i], [c, d] = pts[i - 1], [e, j] = pts[i + 1], m = 0.34; q.fillStyle = misch(A.schnee, f, t * 0.9); zug(q, [a, b], [a + (c - a) * m, b + (d - b) * m], [a + (c - a) * 0.16, b + (d - b) * 0.24], [a + 0.01 * l, b + (d - b) * 0.42], [a + (e - a) * 0.15, b + (j - b) * 0.25], [a + (e - a) * m, b + (j - b) * m]); q.fill(); q.fillStyle = "rgba(30,30,70,.1)"; zug(q, [a, b], [e, j], [e, yH], [a + l * 0.1, yH]); q.fill(); } }
    // Hügel
    for (const [i, hoch] of [[0, 0.42], [1, 0.26]]) { q.fillStyle = A.huegel[i]; q.beginPath(); q.moveTo(0, yH + 2); for (let x = 0; x <= w + 8; x += 8) q.lineTo(x, yH - l * hoch * (0.62 + 0.38 * Math.sin(x / l * (1.1 + i * 0.5) + i * 2 + nr))); q.lineTo(w + 8, yH + 2); q.closePath(); q.fill(); }
    const baum = (x, y, r, tanne = false) => { q.fillStyle = A.nacht ? "#1a2030" : "#6b4a33"; q.fillRect(x - r * 0.09, y - r * 0.7, r * 0.18, r * 0.7); if (tanne) { for (let i = 0; i < 3; i += 1) { q.fillStyle = misch(nr === 2 ? "#45695d" : A.nacht ? "#1e3540" : "#3f7350", "#ffffff", i * 0.04); zug(q, [x - r * (0.62 - i * 0.14), y - r * (0.3 + i * 0.45)], [x + r * (0.62 - i * 0.14), y - r * (0.3 + i * 0.45)], [x, y - r * (1.05 + i * 0.45)]); q.fill(); if (nr === 2) { q.fillStyle = "#f4f8fa"; zug(q, [x - r * (0.3 - i * 0.07), y - r * (0.66 + i * 0.45)], [x + r * (0.1 - i * 0.02), y - r * (0.6 + i * 0.45)], [x, y - r * (1.05 + i * 0.45)]); q.fill(); } } return; } if (nr === 2) { q.strokeStyle = "#6d5548"; for (let i = 0; i < 5; i += 1) { q.lineWidth = r * 0.07; q.beginPath(); q.moveTo(x, y - r * 0.55); q.lineTo(x + Math.cos(-0.5 - i * 0.55) * r * 0.75, y - r * 0.6 + Math.sin(-0.5 - i * 0.55) * r * 0.85); q.stroke(); } return; } const f = nimm(A.laub); for (const [u, o, m] of [[-0.4, -0.85, 0.42], [0.4, -0.85, 0.42], [0, -1.15, 0.5], [0, -0.8, 0.5]]) fleck(q, x + u * r, y + o * r, m * r, m * r, dunkel(f, 0.14)); for (const [u, o, m] of [[-0.42, -0.95, 0.32], [0.3, -0.98, 0.3], [-0.08, -1.26, 0.38]]) fleck(q, x + u * r, y + o * r, m * r, m * r, hell(f, 0.12)); };
    // Die Häuser des Quartiers, dicht an der Bahn; rechts bleibt die Strasse frei.
    const haus = (x, b, hoch, f) => {
      const y = yH, d = b * 0.34, dach = A.dach; q.fillStyle = f; q.fillRect(x, y - hoch, b, hoch); q.fillStyle = "rgba(30,15,45,.14)"; q.fillRect(x + b * 0.72, y - hoch, b * 0.28, hoch);
      q.fillStyle = dunkel(dach, nr === 2 ? 0.1 : 0.08); zug(q, [x - b * 0.08, y - hoch + 1], [x + b / 2, y - hoch - d], [x + b * 1.08, y - hoch + 1]); q.fill(); q.fillStyle = f; zug(q, [x + b * 0.08, y - hoch + 1], [x + b / 2, y - hoch - d * 0.72], [x + b * 0.92, y - hoch + 1]); q.fill(); if (nr === 2) { q.strokeStyle = "#ffffff"; q.lineWidth = Math.max(2, l * 0.05); q.beginPath(); q.moveTo(x - b * 0.08, y - hoch); q.lineTo(x + b / 2, y - hoch - d); q.lineTo(x + b * 1.08, y - hoch); q.stroke(); }
      const n = b > l * 0.8 ? 3 : 2, r = Math.max(1, Math.floor(hoch / (l * 0.27))), lad = nimm(["#4d7a5a", "#a5493c", "#4a6b8f", "#8a6238"]); for (let i = 0; i < n; i += 1) for (let j = 0; j < r; j += 1) { const fx = x + b * (i + 0.5) / n, fy = y - hoch + l * 0.08 + j * l * 0.26, fb = l * 0.1, fh = l * 0.14, an = A.nacht && z() < 0.6; q.fillStyle = lad; q.fillRect(fx - fb * 1.05, fy, fb * 2.1, fh); q.fillStyle = an ? "#ffd98a" : A.nacht ? "#2a2f50" : "#dcecf0"; q.fillRect(fx - fb * 0.55, fy, fb * 1.1, fh); q.fillStyle = "rgba(255,255,255,.7)"; q.fillRect(fx - 0.5, fy, 1, fh); if (nr === 3 || nr === 0) for (let m = 0; m < 3; m += 1) fleck(q, fx - fb * 0.6 + m * fb * 0.6, fy + fh + 1, 1.4, 1.2, "#d8453f"); }
    };
    const wand = A.nacht ? ["#4a4766", "#55506e", "#3f4562"] : ["#f3e3c3", "#eacfae", "#f6efe0", "#dfe3d6", "#f0c9a6"]; let x = -l * zz(0, 0.5); const frei = L.xG + l * 0.1; while (x < w) { const b = l * zz(0.66, 1.02); if (x + b > frei - l * 0.05 && x < frei + l * 1.1) { x = frei + l * 1.1; continue; } const was = z(); if (was < 0.2) { baum(x + b * 0.3, yH, l * zz(0.34, 0.5), true); baum(x + b * 0.7, yH, l * zz(0.3, 0.44)); } else haus(x, b, l * zz(0.34, 0.66), nimm(wand)); x += b + l * zz(0.06, 0.24); if (z() < 0.6) baum(x - l * 0.05, yH, l * zz(0.24, 0.4)); }
    // Die Bahn: Böschung, Schotter, Schwellen, Schienen
    q.fillStyle = A.wiese; q.fillRect(0, yH - 1, w, L.yS - yH + 2); q.fillStyle = A.nacht ? "#4b4a5c" : nr === 2 ? "#c3cbd3" : "#a89d92"; q.fillRect(0, yH, w, l * 0.1); q.fillStyle = A.nacht ? "#2f2a38" : "#6b5343"; for (let u = 0; u < w; u += l * 0.085) q.fillRect(u, yH + l * 0.02, l * 0.04, l * 0.065); q.fillStyle = A.nacht ? "#8f93aa" : "#d5d9dd"; q.fillRect(0, yH + l * 0.025, w, Math.max(1, l * 0.014)); q.fillRect(0, yH + l * 0.066, w, Math.max(1, l * 0.018));
    for (let i = 0; i < w / 7; i += 1) { const u = z() * w; linie(q, dunkel(A.wiese, 0.16), 1, [u, yH + l * zz(0.15, 0.3)], [u + zz(-2, 2), yH + l * zz(0.12, 0.14)]); }
    // Die Strasse mit der Schlange, und wie sie rechts über die Bahn kommt
    const ry = L.yS - l * 0.26, rh = l * 0.36; q.fillStyle = A.strasse; zug(q, [L.xG - l * 0.62, ry + 2], [L.xG - l * 0.3, L.yG - l * 0.14], [L.xG + l * 0.3, L.yG - l * 0.62], [L.xG + l * 1.3, L.yG - l * 0.98], [L.xG + l * 1.5, L.yG - l * 0.74], [L.xG + l * 0.72, L.yG - l * 0.1], [L.xG + l * 0.66, ry + 2]); q.fill(); q.fillRect(0, ry, w, rh);
    q.fillStyle = "rgba(255,255,255,.1)"; q.fillRect(0, ry, w, 1.5); q.fillStyle = "rgba(20,10,30,.14)"; q.fillRect(0, ry + rh * 0.8, w, rh * 0.2);
    // Auf dem Übergang liegen Platten zwischen den Schienen.
    q.fillStyle = A.nacht ? "#565468" : "#a5a1a4"; zug(q, [L.xG - l * 0.42, yH + l * 0.1], [L.xG - l * 0.36, yH], [L.xG + l * 0.7, yH], [L.xG + l * 0.72, yH + l * 0.1]); q.fill(); q.fillStyle = A.nacht ? "#9a9db2" : "#e2e5e8"; q.fillRect(L.xG - l * 0.42, yH + l * 0.025, l * 1.14, 1); q.fillRect(L.xG - l * 0.42, yH + l * 0.066, l * 1.14, 1.3);
    if (nr === 2) { q.fillStyle = "rgba(255,255,255,.55)"; for (let i = 0; i < w / 12; i += 1) q.fillRect(z() * w, ry + z() * rh, zz(6, 26), zz(1, 2.5)); }
    // Der Vorplatz: Platten, leicht verschieden
    const y0 = ry + rh, p = L.platte; v = q.createLinearGradient(0, y0, 0, h); v.addColorStop(0, A.platz[0]); v.addColorStop(1, A.platz[1]); q.fillStyle = v; q.fillRect(0, y0, w, h - y0);
    for (let j = 0, y = y0 + l * 0.1; y < h; j += 1, y += p * 0.62) for (let u = -(j % 2) * p * 0.5; u < w; u += p) { const t = z(); q.fillStyle = t < 0.5 ? `rgba(255,255,255,${t * 0.16})` : `rgba(60,35,50,${(t - 0.5) * 0.12})`; q.fillRect(u, y, p, p * 0.62); } q.strokeStyle = A.fuge; q.lineWidth = 1; q.globalAlpha = 0.5; q.beginPath(); for (let j = 0, y = y0 + l * 0.1; y < h; j += 1, y += p * 0.62) { q.moveTo(0, y); q.lineTo(w, y); for (let u = -(j % 2) * p * 0.5; u < w; u += p) { q.moveTo(u, y); q.lineTo(u, y + p * 0.62); } } q.stroke(); q.globalAlpha = 1;
    // Randstein
    q.fillStyle = hell(A.platz[0], 0.3); q.fillRect(0, y0, w, l * 0.07); q.fillStyle = "rgba(40,25,45,.28)"; q.fillRect(0, y0 + l * 0.07, w, Math.max(1, l * 0.02)); q.fillRect(0, y0 - 1, w, 1.5);
    // Was herumliegt: Blätter, Blüten, Schneehaufen, ein Kreidespiel
    const gr = clamp(w / 90, 4, 11); if (nr === 0) { q.save(); q.translate(w * (view.quer ? 0.12 : 0.86), h - p * 1.15); q.rotate(-0.16); q.strokeStyle = "rgba(255,255,255,.6)"; q.lineWidth = 2; for (const [a, b] of [[0, 0], [0, -1], [-0.5, -2], [0.5, -2], [0, -3]]) q.strokeRect(a * p * 0.34 - p * 0.17, b * p * 0.34, p * 0.34, p * 0.34); q.restore(); }
    for (let i = 0; i < (w * (h - y0)) / (nr === 1 || nr === 3 ? 2300 : 5200); i += 1) { const u = z() * w, o = y0 + l * 0.12 + z() * (h - y0), f = nimm(A.streu); q.save(); q.translate(u, o); q.rotate(z() * TAU); q.globalAlpha = nr === 1 ? 0.85 : nr === 3 ? 0.8 : 0.5; if (nr === 1) { q.fillStyle = f; q.beginPath(); q.moveTo(-gr, 0); q.quadraticCurveTo(0, -gr * 0.8, gr, 0); q.quadraticCurveTo(0, gr * 0.8, -gr, 0); q.fill(); linie(q, dunkel(f, 0.3), 0.8, [-gr, 0], [gr * 1.3, 0]); } else if (nr === 3) fleck(q, 0, 0, gr * 0.5, gr * 0.34, f); else fleck(q, 0, 0, gr * 0.28, gr * 0.2, f); q.restore(); }
    if (nr === 2) { for (let i = 0; i < 7; i += 1) { const u = i % 2 ? w - zz(0, w * 0.06) : zz(0, w * 0.06), o = y0 + (h - y0) * (i + 0.6) / 7, r = l * zz(0.2, 0.36); fleck(q, u, o + r * 0.2, r * 1.4, r * 0.66, "rgba(90,120,150,.25)"); fleck(q, u, o, r * 1.35, r * 0.62, "#fbfdff"); fleck(q, u + r * 0.3, o + r * 0.14, r * 0.9, r * 0.4, "#e4edf3"); } q.strokeStyle = "rgba(150,175,195,.4)"; q.lineWidth = p * 0.16; for (const s of [-1, 1]) { q.beginPath(); q.moveTo(w / 2 + s * p * 1.3, y0 + l * 0.1); q.lineTo(w / 2 + s * p * 1.35, h); q.stroke(); } }
    if (view.quer) { const r = clamp(h * 0.05, 15, 44); for (const s1 of [0, 1]) for (const t of [0.24, 0.6, 0.94]) { const u = s1 ? w - r * 0.9 : r * 0.9, o = y0 + (h - y0) * t; fleck(q, u + r * 0.2, o + r * 0.3, r * 1.1, r * 0.9, "rgba(40,20,50,.22)"); koerper(q, (p0) => eck(p0, u - r, o - r * 0.7, r * 2, r * 1.4, r * 0.24), A.nacht ? "#6d6a86" : "#b98a63", LICHT, { m: [u, o], r: r * 1.2, d: 2.4, lw: 1.6 }); for (let i = 0; i < 16; i += 1) { const a = z() * TAU, d = Math.sqrt(z()); fleck(q, u + Math.cos(a) * d * r * 0.78, o + Math.sin(a) * d * r * 0.5, r * 0.3, r * 0.27, nr === 2 ? nimm(["#dfeaf0", "#ffffff", "#5a7d6c"]) : nimm([dunkel(A.nacht ? "#2f5a4a" : "#5c9a4b", z() * 0.3), A.nacht ? "#3a6b56" : "#74b35c"])); } if (nr !== 2) for (let i = 0; i < 9; i += 1) { const a = z() * TAU, d = Math.sqrt(z()); fleck(q, u + Math.cos(a) * d * r * 0.72, o + Math.sin(a) * d * r * 0.46, r * 0.13, r * 0.13, nimm(nr === 1 ? ["#e08a2c", "#c8433a", "#f0c04a"] : ["#e5483f", "#f6c945", "#fff6e6", "#e85d86"])); } } }
    // Nachts steht die Laterne über dem Platz: warmes Licht, aussen dunkel
    if (A.nacht) { const r = Math.max(w, h - y0) * 0.72, c = q.createRadialGradient(w / 2, y0 + (h - y0) * 0.5, r * 0.08, w / 2, y0 + (h - y0) * 0.5, r); c.addColorStop(0, "rgba(255,205,125,.5)"); c.addColorStop(0.5, "rgba(255,185,110,.2)"); c.addColorStop(1, "rgba(10,10,40,.35)"); q.fillStyle = c; q.fillRect(0, y0, w, h - y0); }
    else { const c = q.createLinearGradient(0, y0, w, h); c.addColorStop(0, "rgba(255,246,220,.22)"); c.addColorStop(0.5, "rgba(255,246,220,0)"); c.addColorStop(1, "rgba(60,40,80,.14)"); q.fillStyle = c; q.fillRect(0, y0, w, h - y0); }
    return k;
  }

  // ---------------------------------------------------------------------------
  // Der Zug
  // ---------------------------------------------------------------------------
  let bahnBild = null;
  function zugBild(nacht) {
    const id = `${L.len}/${nacht}`; if (bahnBild?.id === id) return bahnBild; const u = L.len * 0.46, p = u * view.dpr, lang = 11.4, k = leinwand(lang * p, 1.12 * p), q = k.getContext("2d"); q.setTransform(p, 0, 0, p, 0, 1.04 * p); q.lineJoin = "round"; const Li = LICHT, rot = "#cf3b34";
    const wagen = (x, l, lok) => { q.fillStyle = "#2b2730"; eck(q, x + 0.1, -0.2, l - 0.2, 0.12, 0.03); q.fill(); for (const r of [0.34, 0.62, l - 0.62, l - 0.34]) { fleck(q, x + r, -0.09, 0.1, 0.1, "#2b2730"); fleck(q, x + r, -0.09, 0.05, 0.05, "#8d8f96"); }
      koerper(q, lok ? (p0) => { p0.beginPath(); p0.moveTo(x + 0.02, -0.16); p0.lineTo(x + 0.02, -0.9); p0.quadraticCurveTo(x + 0.02, -0.94, x + 0.08, -0.94); p0.lineTo(x + l - 0.5, -0.94); p0.quadraticCurveTo(x + l - 0.24, -0.92, x + l - 0.12, -0.56); p0.lineTo(x + l, -0.28); p0.lineTo(x + l, -0.16); p0.closePath(); } : (p0) => eck(p0, x + 0.02, -0.94, l - 0.04, 0.78, 0.06), rot, Li, { m: [x + l / 2, -0.5], r: 0.5, d: 0.04, lw: 0.035 }); q.fillStyle = "#f3ece0"; q.fillRect(x + 0.05, -0.34, l - (lok ? 0.12 : 0.1), 0.07); q.fillStyle = "#3a3640"; eck(q, x + 0.1, -1.0, l - (lok ? 0.7 : 0.2), 0.08, 0.03); q.fill();
      if (lok) { q.fillStyle = nacht ? "#ffe6a8" : "#bfe0ea"; zug(q, [x + l - 0.58, -0.84], [x + l - 0.36, -0.82], [x + l - 0.2, -0.52], [x + l - 0.58, -0.52]); q.fill(); fleck(q, x + l - 0.1, -0.26, 0.06, 0.06, "#fff3c4"); for (let i = 0; i < 3; i += 1) { q.fillStyle = "rgba(40,10,15,.35)"; eck(q, x + 0.3 + i * 0.5, -0.76, 0.34, 0.26, 0.03); q.fill(); } linie(q, "#3a3640", 0.035, [x + 0.7, -0.98], [x + 0.9, -1.03], [x + 1.1, -0.98]); }
      else for (let i = 0; i < Math.floor((l - 0.3) / 0.42); i += 1) { q.fillStyle = nacht ? "#ffdf95" : "#bfe0ea"; eck(q, x + 0.17 + i * 0.42, -0.8, 0.32, 0.32, 0.04); q.fill(); if ((i * 7 + x * 3) % 3 < 1.4) { fleck(q, x + 0.33 + i * 0.42, -0.58, 0.07, 0.08, "#e7b78e"); q.fillStyle = ["#4a2e22", "#c9903a", "#332a35"][i % 3]; q.beginPath(); q.ellipse(x + 0.33 + i * 0.42, -0.61, 0.08, 0.06, 0, Math.PI, TAU); q.fill(); } } };
    wagen(0, 2.95); wagen(2.98, 2.95); wagen(5.96, 2.95); wagen(8.94, 2.4, true); bahnBild = { id, k, w: lang * u, h: 1.12 * u, y: 1.04 * u, nase: 11.34 * u }; return bahnBild;
  }

  // ---------------------------------------------------------------------------
  // Menschen: ein Mass (1 = Körpergrösse), Füsse auf 0
  // ---------------------------------------------------------------------------
  // o: jacke, hose, haut, haar, muetze, bart, arme [links, rechts] (Winkel, 0 = hängt, Math.PI = hoch),
  //    mund (-1 … 1), blick [x, y], geht (Schrittphase), sitzt
  function mensch(x, y, h, o) {
    g.save(); g.translate(x, y); g.scale(h, h); g.lineCap = "round"; g.lineJoin = "round"; const haut = o.haut || "#efc39c", sitz = o.sitzt ? 0.2 : 0; if (o.dreh) g.rotate(o.dreh);
    fleck(g, 0.02, 0, 0.17, 0.035, "rgba(30,15,40,.25)"); g.translate(0, sitz);
    if (o.sitzt) { linie(g, o.hose, 0.11, [-0.06, -0.3], [-0.2, -0.24], [-0.22, -0.22]); linie(g, o.hose, 0.11, [0.06, -0.3], [0.2, -0.24], [0.22, -0.22]); fleck(g, -0.26, -0.24, 0.05, 0.04, "#2b232b"); fleck(g, 0.26, -0.24, 0.05, 0.04, "#2b232b"); } else { const s = o.geht === undefined ? 0 : Math.sin(o.geht) * 0.1; for (const v of [-1, 1]) { linie(g, o.hose, 0.1, [v * 0.055, -0.36], [v * 0.06 + s * v, -0.05]); fleck(g, v * 0.065 + s * v + 0.01, -0.025, 0.055, 0.03, "#2b232b"); } }
    const arm = (v, w) => { const sx = v * 0.125, sy = -0.6, ex = sx + Math.sin(w) * v * 0.13, ey = sy + Math.cos(w) * 0.15, hx = ex + Math.sin(w * 1.12) * v * 0.1, hy = ey + Math.cos(w * 1.12) * 0.12; linie(g, dunkel(o.jacke, 0.15), 0.075, [sx, sy], [ex, ey], [hx, hy]); fleck(g, hx, hy, 0.038, 0.038, haut); return [hx, hy]; };
    const [al, ar] = o.arme || [0.15, 0.15]; if (al < 1.6) arm(-1, al); if (ar < 1.6) arm(1, ar);
    g.fillStyle = o.jacke; g.beginPath(); g.moveTo(-0.13, -0.66); g.quadraticCurveTo(0, -0.7, 0.13, -0.66); g.lineTo(0.145, -0.33); g.lineTo(-0.145, -0.33); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(-0.13, -0.66, 0.07, 0.33);
    if (o.weste) { g.fillStyle = "#f2f2e6"; g.fillRect(-0.14, -0.47, 0.28, 0.045); g.fillRect(-0.085, -0.67, 0.035, 0.34); g.fillRect(0.05, -0.67, 0.035, 0.34); }
    const [bx, by] = o.blick || [0, 0]; g.save(); g.translate(0, -0.79 + (o.nick || 0)); g.rotate(o.kopf || 0); fleck(g, 0, 0, 0.115, 0.125, haut); if (o.haar) { g.fillStyle = o.haar; g.beginPath(); g.ellipse(0, -0.03, 0.12, 0.115, 0, Math.PI, TAU); g.fill(); }
    if (o.muetze) { g.fillStyle = o.muetze; g.beginPath(); g.ellipse(0, -0.055, 0.125, 0.085, 0, Math.PI, TAU); g.fill(); g.fillRect(-0.125, -0.07, 0.25, 0.03); g.fillStyle = dunkel(o.muetze, 0.4); g.beginPath(); g.ellipse(bx * 0.04, -0.035, 0.115, 0.022, 0, 0, TAU); g.fill(); }
    for (const v of [-1, 1]) { fleck(g, v * 0.042 + bx * 0.03, 0.005 + by * 0.02, 0.016, 0.021, "#2a1c22"); } if (o.bart) { g.fillStyle = o.bart; g.beginPath(); g.ellipse(-0.035 + bx * 0.02, 0.052, 0.045, 0.02, 0.25, 0, TAU); g.ellipse(0.035 + bx * 0.02, 0.052, 0.045, 0.02, -0.25, 0, TAU); g.fill(); } else { const m = o.mund ?? 0.6; g.strokeStyle = "#7c3a35"; g.lineWidth = 0.015; if (m > 1) { fleck(g, bx * 0.02, 0.055, 0.03, 0.034, "#7c2f33"); } else { g.beginPath(); g.moveTo(-0.035 + bx * 0.02, 0.055 - m * 0.008); g.quadraticCurveTo(bx * 0.02, 0.055 + m * 0.028, 0.035 + bx * 0.02, 0.055 - m * 0.008); g.stroke(); } } g.restore();
    const haende = []; if (al >= 1.6) haende[0] = arm(-1, al); if (ar >= 1.6) haende[1] = arm(1, ar); g.restore(); return haende;
  }

  // ---------------------------------------------------------------------------
  // Anordnung. Alles in Bildpunkten (CSS): oben die Bahn und die Schlange,
  // darunter das Auto; das Gepäck liegt hochkant darunter, quer links und rechts.
  // ---------------------------------------------------------------------------
  const L = { len: 60, slot: 64, x0: 4, yG: 80, yS: 110, y0: 124, xG: 350, platte: 60 };
  function planen() {
    const W = view.cssW, H = view.cssH, o = view.frei, hoch = H - o, quer = W > H * 1.02; view.quer = quer; view.s = 1; view.ox = view.oy = 0;
    L.slot = Math.min((W - 6) / K.PLATZ, hoch * (quer ? 0.225 : 0.118), 176); L.len = L.slot * 0.9; const rest = W - L.slot * K.PLATZ; L.x0 = Math.min(rest / 2, rest - L.len * 0.9); if (L.x0 < 3) L.x0 = 3;
    L.yG = o + 3 + L.len * 0.5; L.yS = L.yG + L.len * 0.53; L.y0 = L.yS + L.len * 0.18; L.xG = L.x0 + L.slot * (K.PLATZ - 0.5) + Math.min(L.len * 0.5, Math.max(0, rest - L.x0 - L.len * 0.3)); L.platte = clamp(Math.min(W, H) * 0.2, 60, 150);
    VORRAT.clear(); SEITLICH.clear(); LANDBILD.clear(); bahnBild = null; B.S = null;
  }
  // Wo das Auto steht und wie gross eine Zelle ist
  function stelle(a) {
    const W = view.cssW, H = view.cssH, hoch = H - L.y0, { w, h } = a, oben = DECKEL_H + 0.98, unten = 1.15;
    const c = view.quer ? Math.min((W * 0.42) / (w + 1.5), (hoch - 6) / (h + oben + unten), 82) : Math.min(W / (w + 1.56), (hoch - 8) / (h + oben + unten + (w * h <= 12 ? 3.1 : 3.9)), W * 0.158, 92), c1 = Math.floor(c * 4) / 4;
    return { c: c1, w, h, tx: W / 2 - w * c1 / 2, ty: L.y0 + oben * c1 + (view.quer ? Math.max(0, (hoch - 6 - (h + oben + unten) * c1) * 0.45) : 3) };
  }
  // Wo das Gepäck liegt: so gross wie möglich, ohne dass eines das andere verdeckt
  function auslegen(O, stuecke) {
    const W = view.cssW, H = view.cssH, c = O.c, rand = 5, links = O.tx - (SEITE + 0.3) * c, rechts = O.tx + (O.w + SEITE + 0.3) * c, felder = view.quer
      ? [{ x: Math.max(rand, links - 6.6 * c), y: L.y0 + c * 0.25, b: Math.min(links - rand, 6.6 * c), h: H - L.y0 - c * 0.25 - 8, links: true }, { x: rechts, y: L.y0 + c * 0.25, b: Math.min(W - rechts - rand, 6.6 * c), h: H - L.y0 - c * 0.25 - 8 }]
      : [{ x: rand, y: O.ty + (O.h + UNTEN - 0.06) * c, b: W - 2 * rand, h: H - O.ty - (O.h + UNTEN - 0.06) * c - 8 }];
    // Der Platzwart steht im Weg: links oben bleibt frei.
    if (view.quer) { const f = felder[0], m = wartOrt(O); if (f.x + f.b > m.x - m.h * 0.3) { const y = m.y + 4; if (H - y > f.h * 0.5) { f.h -= y - f.y; f.y = y; } } }
    const ordnung = stuecke.map((q, i) => i).sort((a, b) => kern.zellen(stuecke[b].f) - kern.zellen(stuecke[a].f) || a - b);
    for (const gs of [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58, 0.52]) {
      const liegt = [], heim = []; let ok = true;
      for (const i of ordnung) {
        const q = stuecke[i], R0 = kern.FORM[q.f][q.r], b = R0.w * c * gs, h = R0.h * c * gs, lu = Math.max(8, c * 0.24); let best = null, wo = 1e9;
        felder.forEach((f, nr) => { const sx = c * 0.2; for (let y = f.y; y + h <= f.y + f.h + 0.5; y += sx) for (let x = f.x; x + b <= f.x + f.b + 0.5; x += sx) {
          const mx = x + b / 2, my = y + h / 2, kosten = view.quer ? Math.abs(mx - (nr ? f.x + b / 2 : f.x + f.b - b / 2)) + Math.abs(my - (f.y + f.h * 0.5)) * 0.72 : (y - f.y) * 1.5 + Math.abs(mx - W / 2); if (kosten >= wo) continue;
          if (liegt.some((r) => x < r.x + r.b + lu && x + b + lu > r.x && y < r.y + r.h + lu * 0.8 && y + h + lu * 0.8 > r.y)) continue; wo = kosten; best = { x, y, b, h }; } });
        if (!best) { ok = false; break; } liegt.push(best); heim[i] = { x: best.x + best.b / 2, y: best.y + best.h / 2 };
      }
      if (!ok && gs > 0.53) continue; for (const i of ordnung) heim[i] ||= { x: W / 2, y: H - c };
      // Was übrig bleibt, wird verteilt: Die Gruppe steht in der Mitte ihres Felds.
      if (!view.quer) { const f = felder[0], u = Math.max(...liegt.map((r) => r.y + r.h)), l = Math.min(...liegt.map((r) => r.x)), r1 = Math.max(...liegt.map((r) => r.x + r.b)), dy = Math.max(0, (f.y + f.h - u) * 0.42), dx = W / 2 - (l + r1) / 2; for (const m of heim) { m.x += dx; m.y += dy; } }
      return { heim, gs };
    }
    return null;
  }
  const wartOrt = (O) => { const c = O.c, h = clamp(c * 1.62, 58, 130), links = O.tx - (SEITE + 0.1) * c; return view.quer ? { x: Math.max(h * 0.4, links - h * 0.42), y: L.y0 + h * 1.02 + 2, h } : { x: Math.max(h * 0.36, links * 0.5 - 2), y: Math.min(O.ty + 0.5 * c, L.y0 + h * 1.5), h }; };

  // ---------------------------------------------------------------------------
  // Der Bildzustand: alles, was zwischen zwei Handlungen noch nachläuft
  // ---------------------------------------------------------------------------
  // st: je Stück { x, y, w (Winkel), g (Grösse) }; an: seit wann das Auto da ist;
  // weg: die Autos, die gerade abfahren; reihe: die Schlange
  const B = { S: null, A: null, O: null, st: [], heim: [], heim0: [], gs: 1, an: 9, auf: 1, zettel: 0, feder: 0, federV: 0, weg: [], reihe: [], bahn: null, bahnPause: 4, hup: 0, wink: 0, nein: 0, mal: 2, malT: 1, schau: [0, 0], finale: null, ferien: 0, land: [0, 1], wetter: [], hinweis: null, schild: null, kinder: [] };
  const mitteVon = (O, q) => { const R0 = kern.FORM[q.f][q.r]; return [O.tx + (q.x + R0.w / 2) * O.c, O.ty + (q.y + R0.h / 2) * O.c]; };
  function autoNeu(S, sofort) {
    const A0 = S.auto, O = stelle(A0.art), l = auslegen(O, A0.stuecke), z = kern.wuerfel(S.nr * 97 + S.W.saat); B.A = A0; B.O = O; B.heim = l.heim; B.heim0 = l.heim.map((h) => ({ ...h })); B.gs = l.gs; B.an = sofort ? 9 : 0; B.auf = 1; B.zettel = kern.halbVoll(S) ? 1 : 0; B.feder = 0; B.federV = 0;
    B.st = A0.stuecke.map((q, i) => { const h = l.heim[i], m = q.drin ? mitteVon(O, q) : [h.x, h.y]; return { x: m[0], y: m[1], w: 0, g: q.drin ? 1 : l.gs * (sofort ? 1 : 0.4), schief: (z() - 0.5) * 0.14, da: sofort ? 1 : -i * 0.03, dw: 0, hoch: 0, wirft: 0, rast: 0 }; });
    B.kinder = Array.from({ length: 1 + (A0.farbe >> 2) % Math.max(1, Math.min(3, Math.round(A0.art.w / 1.7))) }, (_, i) => ({ haut: ["#f0c6a0", "#c98f62", "#f6d8ba", "#8d5b3c"][(A0.farbe + i * 2) % 4], haar: ["#4a2e22", "#d8a53c", "#2a2024", "#a8532c", "#6b4a3a"][(A0.farbe * 3 + i) % 5], zopf: (A0.farbe + i) % 3 === 0 }));
    ferienAn(A0.ferien, sofort);
  }
  function ferienAn(nr, sofort) { if (nr === B.ferien && !sofort) return; if (sofort || ruhig()) { B.ferien = nr; B.land = [nr, 1]; } else { B.land = [B.ferien, 0]; B.ferien = nr; B.schild = { t: 0, nr }; } B.wetter = []; }
  // Draussen gedreht: Es bleibt ganz im Bild und rückt so weit, dass es auf keinem anderen liegt.
  function heimSuchen(i) {
    const { O, gs } = B, l = B.A.stuecke, c = O.c * gs, F0 = kern.FORM[l[i].f][l[i].r], h0 = B.heim0[i], b = F0.w * c, h = F0.h * c, oben = (view.quer ? L.y0 + 4 : O.ty + (O.h + UNTEN - 0.1) * O.c) + h / 2, unten = view.cssH - h / 2 - 5, lA = O.tx - (SEITE + 0.1) * O.c - b / 2, rA = O.tx + (O.w + SEITE + 0.1) * O.c + b / 2, links = b / 2 + 4, rechts = view.cssW - b / 2 - 4;
    const innen = (x, y) => [clamp(view.quer ? (h0.x < view.cssW / 2 ? Math.min(x, lA) : Math.max(x, rA)) : x, links, rechts), Math.min(unten, Math.max(y, oben))]; let best = innen(h0.x, h0.y), wo = 1e9;
    const andere = l.map((q, k) => k).filter((k) => k !== i && !l[k].drin).map((k) => { const G0 = kern.FORM[l[k].f][l[k].r]; return [B.heim[k].x, B.heim[k].y, G0.w * c, G0.h * c]; }), m = c / 3;
    for (let dy = -9; dy <= 9; dy += 1) for (let dx = -9; dx <= 9; dx += 1) { const [x, y] = innen(h0.x + dx * m, h0.y + dy * m); let k = Math.hypot(x - h0.x, y - h0.y); for (const [u, v, b1, h1] of andere) { const ux = (b + b1) / 2 + 3 - Math.abs(x - u), uy = (h + h1) / 2 + 3 - Math.abs(y - v); if (ux > 0 && uy > 0) k += 40 + ux * uy * 0.3; } if (k < wo) { wo = k; best = [x, y]; } }
    B.heim[i] = { x: best[0], y: best[1] };
  }
  const FERIENNAME = ["Sommerferien", "Herbstferien", "Skiferien", "Frühlingsferien", "Mitternacht"];
  // Wo ein Auto der Schlange steht: 0 … PLATZ−1 auf der Strasse, PLATZ auf dem Gleis, darüber die Zufahrt
  function reiheOrt(u) { const P = K.PLATZ; if (u <= P - 1) return [L.x0 + L.slot * (u + 0.5), L.yS]; const e = [L.x0 + L.slot * (P - 0.5), L.yS], G = [L.xG, L.yG]; if (u <= P) { const t = u - P + 1; return [lerp(e[0], G[0], t), lerp(e[1], G[1], weich(t))]; } const t = u - P; return [G[0] + t * L.len * 1.1, G[1] - t * L.len * 0.52]; }
  function reiheSetzen(S, sofort) { B.reihe = B.reihe.filter((a) => a.nr > S.nr && a.nr <= S.nr + S.warten); for (let k = 0; k < S.warten; k += 1) { const nr = S.nr + 1 + k; if (B.reihe.some((a) => a.nr === nr)) continue; const art = kern.artZu(S, nr); B.reihe.push({ nr, n: kern.AUTO[art.a].n, farbe: (nr * 7 + S.W.saat % 11) % 30, u: sofort ? k : K.PLATZ + 1.5, hup: 0, seit: sofort ? 5 : 0, wipp: 0 }); } B.reihe.sort((a, b) => a.nr - b.nr); }

  // Die Lage des Autos: Das neue setzt von der Strasse rückwärts heran, das alte fährt dorthin davon.
  const FERN = 0.34;
  function lageAn(t) { const u = weich((t - 0.1) / 0.42), [x] = reiheOrt(0), O = B.O, mx = O.tx + O.w * O.c / 2, my = O.ty + O.h * O.c * 0.5; return { x: (x + L.slot * 0.6 - mx) * (1 - u), y: (L.yS - my) * (1 - u), s: lerp(FERN, 1, u), a: t < 0.1 ? 0 : 1 }; }
  function bildTakt(S, dt) {
    if (B.S !== S || !B.A) { B.S = S; B.reihe = []; B.weg = []; B.finale = null; B.bahn = null; B.mal = kern.malZu(S); reiheSetzen(S, true); autoNeu(S, true); }
    if (B.A !== S.auto) { autoNeu(S, true); }
    B.an += dt; B.land[1] = Math.min(1, B.land[1] + dt * 1.6); if (B.schild && (B.schild.t += dt) > 1.9) B.schild = null; B.wink = Math.max(0, B.wink - dt); B.nein = Math.max(0, B.nein - dt); B.malT = Math.min(1, B.malT + dt * 4); B.hup = Math.max(0, B.hup - dt);
    const halb = kern.halbVoll(S); B.zettel += ((halb && !S.aus ? 1 : 0) - B.zettel) * Math.min(1, dt * 14); B.auf += ((halb && !S.aus ? 0.9 : 1) - B.auf) * Math.min(1, dt * 12);
    // Federung: Was hineinfällt, drückt das Auto kurz nieder.
    for (let n = 0; n < 2; n += 1) { B.federV += (-B.feder * 420 - B.federV * 15) * dt / 2; B.feder += B.federV * dt / 2; }
    stueckeTakt(S, B, dt, true); for (let i = B.weg.length - 1; i >= 0; i -= 1) { const w = B.weg[i]; w.t += dt; stueckeTakt(null, w, dt, false); if (w.t > w.zu && !w.knall) { w.knall = true; deckelKnall(w); } if (w.t > w.los + 0.56) B.weg.splice(i, 1); }
    // Die Schlange rückt nach.
    reiheSetzen(S, false); for (const a of B.reihe) { const k = a.nr - S.nr - 1, d = k - a.u; a.u += clamp(d * Math.min(1, dt * 7.5), -dt * 9, dt * 9); a.wipp = Math.abs(d) > 0.02 ? a.wipp + dt * 30 : 0; a.seit += dt; a.hup = Math.max(0, a.hup - dt); }
    if (!S.aus && S.warten >= 3 && B.hup <= 0 && !state.demo) { B.hup = zufallig(0.7, 2.2) * (1 + (K.PLATZ - S.warten) * 0.7); const a = B.reihe[Math.floor(Math.random() * B.reihe.length)]; if (a) { a.hup = 0.32; ton("kofferraum.hupe", { hoehe: 0.82 + a.farbe % 7 * 0.06, laut: 0.35 + 0.1 * S.warten }, 200); } }
    bahnTakt(S, dt); wetterTakt(dt);
    if (B.finale) finaleTakt(S, dt);
  }
  // Wo jedes Stück hin will, und wie es dorthin kommt: in der Hand sofort, sonst rasch.
  function stueckeTakt(S, Q, dt, hier) {
    const O = Q.O; Q.A.stuecke.forEach((q, i) => {
      const s = Q.st[i], h = Q.heim[i], gr = hier ? griffVon(i) : null; s.da = Math.min(1, s.da + dt * 7); s.dw *= Math.max(0, 1 - dt * 24); if (Math.abs(s.dw) < 0.01) s.dw = 0; s.rast = Math.max(0, s.rast - dt * 6);
      if (gr) { const ab = Math.exp(-dt * 30); gr.ax *= ab; gr.ay *= ab; s.x = gr.x + gr.ax; s.y = gr.y + gr.ay; s.hoch += (1 - s.hoch) * Math.min(1, dt * 26); s.g += (1.04 - s.g) * Math.min(1, dt * 28); const passt = Boolean(gr.kand); s.w += ((passt || !gr.ueber ? 0 : 0.13) - s.w) * Math.min(1, dt * 20); return; }
      let x = h.x, y = h.y, g0 = Q.gs, w = s.schief; if (q.drin) { [x, y] = mitteVon(O, q); g0 = 1; w = 0; } else if (q.f === kern.F.HUND && hier) { const t = state.zeit * 0.9 + i; x += Math.sin(t) * O.c * 0.34; y += Math.sin(t * 2) * O.c * 0.07; }
      const weit = Math.hypot(x - s.x, y - s.y), r = Math.min(1, dt * (state.phase === "spiel" && !state.autopilot ? 27 : 15)); s.x += (x - s.x) * r; s.y += (y - s.y) * r; s.g += (g0 * (s.da < 1 ? 0.4 + 0.6 * weich(s.da) : 1) - s.g) * Math.min(1, dt * 24); s.w += (w - s.w) * Math.min(1, dt * 20); const will = weit > O.c * 0.35 ? 0.8 : 0; s.hoch += (will - s.hoch) * Math.min(1, dt * (will ? 20 : 28));
    });
  }

  // --- Bahn: Ab und zu fährt ein Zug durch, nur wenn gerade kein Auto über den Übergang kommt.
  function bahnTakt(S, dt) {
    B.bahnPause -= dt; if (B.finale) return; const Z = zugBild(Boolean(FERIEN[B.ferien].nacht));
    if (!B.bahn) { if (B.bahnPause <= 0 && !S.aus && S.warten < K.PLATZ && S.naechstes / HZ > 2.6 + view.cssW / 900 && !B.reihe.some((a) => a.u > K.PLATZ - 1.05)) { B.bahn = { x: -4, dir: Math.random() < 0.5 ? 1 : -1, t: 0 }; B.bahnPause = zufallig(11, 17); ton("kofferraum.bahn", {}, 900); } return; }
    B.bahn.t += dt; B.bahn.x += dt * (view.cssW * 0.75 + Z.w * 0.55); if (B.bahn.x > view.cssW + Z.w + 20) B.bahn = null;
  }
  const schranke = () => (B.finale ? weich((B.finale.t - 0.3) / 0.28) * 0.86 : B.bahn ? weich(B.bahn.t / 0.25) : 0);

  // --- Wetter der Ferien
  function wetterTakt(dt) {
    const nr = B.ferien, n = ruhig() ? 0 : Math.round([5, 16, 46, 20, 12][nr] * clamp(view.cssW * view.cssH / 260000, 1, 3)); while (B.wetter.length < n) B.wetter.push({ x: Math.random() * view.cssW, y: Math.random() * view.cssH, v: zufallig(0.6, 1.4), w: Math.random() * TAU, f: Math.floor(Math.random() * 9) }); if (B.wetter.length > n) B.wetter.length = n;
    for (const p of B.wetter) { p.w += dt * (1 + p.v); if (nr === 0 || nr === 4) { p.x += Math.cos(p.w * 0.7 + p.f) * 16 * dt * p.v; p.y += Math.sin(p.w * 0.9 + p.f) * 12 * dt * p.v; } else { p.y += dt * (nr === 2 ? 46 : 34) * p.v; p.x += Math.sin(p.w) * 22 * dt - (nr === 1 ? 14 : 5) * dt; } if (p.y > view.cssH + 8) { p.y = -8; p.x = Math.random() * view.cssW; } if (p.x < -10) p.x = view.cssW + 8; if (p.x > view.cssW + 10) p.x = -8; }
  }
  function maleWetter() {
    const nr = B.ferien, F0 = FERIEN[nr].streu, r = clamp(view.cssW / 130, 2.6, 6); if (nr === 2) { g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); for (const p of B.wetter) { const d = r * 0.42 * p.v; g.moveTo(p.x + d, p.y); g.arc(p.x, p.y, d, 0, TAU); } g.fill(); return; }
    for (const p of B.wetter) { if (nr === 0) { if (p.y < L.y0) continue; const a = Math.abs(Math.sin(p.w * 9)); g.fillStyle = ["#f5d24e", "#fff", "#f09a5a"][p.f % 3]; for (const v of [-1, 1]) { g.beginPath(); g.ellipse(p.x + v * r * 0.5 * a, p.y, r * 0.55 * a + 0.3, r * 0.7, v * 0.4, 0, TAU); g.fill(); } continue; } if (nr === 4) { g.fillStyle = `rgba(255,236,150,${0.25 + 0.5 * Math.abs(Math.sin(p.w * 1.6 + p.f))})`; g.beginPath(); g.arc(p.x, p.y, r * 0.42, 0, TAU); g.fill(); continue; } g.save(); g.translate(p.x, p.y); g.rotate(p.w); g.fillStyle = F0[p.f % F0.length]; g.beginPath(); g.ellipse(0, 0, r * (nr === 1 ? 1.1 : 0.7), r * 0.45 * Math.abs(Math.cos(p.w * 1.7)) + 0.4, 0, 0, TAU); g.fill(); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Gemalt wird
  // ---------------------------------------------------------------------------
  const HECKBILD = new WeakMap();
  function heck(A0, O) { let b = HECKBILD.get(A0); if (!b || b.c !== O.c || b.dpr !== view.dpr) { b = { c: O.c, dpr: view.dpr, leib: heckBild(A0, O.c), innen: deckelBild(A0, O.c, false), aussen: deckelBild(A0, O.c, true) }; HECKBILD.set(A0, b); } return b; }
  const auf = (k, x, y, w, h) => g.drawImage(k, x, y, w, h);
  // Was ruht, wird Bildpunkt auf Bildpunkt hingelegt: Das geht viel schneller als jedes Umrechnen.
  function genau(k, x, y) { const m = g.getTransform(); if (Math.abs(m.a - view.dpr) > 1e-6 || m.b) { g.drawImage(k, x, y, k.width / view.dpr, k.height / view.dpr); return; } g.setTransform(1, 0, 0, 1, Math.round(m.a * x + m.e), Math.round(m.d * y + m.f)); g.drawImage(k, 0, 0); g.setTransform(m); }
  // Ein ruhendes Stück samt Schatten als ein einziges Bild, schon gross und schräg, wie es daliegt
  function ruheBild(Q, i, b, g0, w) {
    const q = Q.A.stuecke[i], s = Q.st[i], key = `${q.r}|${q.drin}|${g0}|${Q.O.c}|${view.dpr}`; if (s.ruhe?.key === key) return s.ruhe; const c = Q.O.c * g0, R0 = kern.FORM[q.f][q.r], d = Math.ceil((Math.hypot(R0.w, R0.h) * Math.abs(Math.sin(w)) * 0.5 + 0.58) * c), B1 = Math.ceil((R0.w * c + 2 * d) * view.dpr), H1 = Math.ceil((R0.h * c + 2 * d) * view.dpr), k = document.createElement("canvas"); k.width = B1; k.height = H1;
    const p = k.getContext("2d"), [x, y] = q.drin ? [0.03 * c, 0.05 * c] : [0.07 * c, 0.1 * c]; p.imageSmoothingQuality = "high"; p.setTransform(view.dpr, 0, 0, view.dpr, B1 / 2, H1 / 2); p.save(); p.globalAlpha = 0.5; p.translate(x, y); p.rotate(w); p.drawImage(b.s, -(R0.w + 0.8) * c / 2, -(R0.h + 0.8) * c / 2, (R0.w + 0.8) * c, (R0.h + 0.8) * c); p.restore(); p.rotate(w); p.drawImage(b.k, -(R0.w + 2 * RAND) * c / 2, -(R0.h + 2 * RAND) * c / 2, (R0.w + 2 * RAND) * c, (R0.h + 2 * RAND) * c);
    return (s.ruhe = { key, k });
  }
  function stueckBild(Q, i) { const q = Q.A.stuecke[i], art = dingVon(q, Q.A.ferien); return { art, b: art === "dackel" ? null : dingBild(art, q.f, q.r, q.bild, Q.O.c) }; }
  function maleStueck(Q, i, o = {}) {
    const q = Q.A.stuecke[i], s = Q.st[i], { art, b } = stueckBild(Q, i), c = Q.O.c * s.g, hoch = s.hoch * Q.O.c;
    if (b && !o.schlaff && s.hoch < 0.012 && !s.dw) { const g0 = q.drin ? 1 : Q.gs, w0 = q.drin ? 0 : s.schief, h0 = q.drin ? mitteVon(Q.O, q) : [Q.heim[i].x, Q.heim[i].y]; if (Math.abs(s.g - g0) < 0.006 && Math.abs(s.w - w0) < 0.004 && Math.abs(s.x - h0[0]) + Math.abs(s.y - h0[1]) < 0.7) { const u = ruheBild(Q, i, b, g0, w0); genau(u.k, h0[0] - u.k.width / view.dpr / 2, h0[1] - u.k.height / view.dpr / 2); return; } }
    g.save(); g.translate(s.x, s.y); if (o.schlaff) { g.globalAlpha = o.alpha; }
    const w = s.w + s.dw, sx = (q.drin && !hoch ? 0.03 : 0.07) * c + hoch * 0.2, sy = (q.drin ? 0.05 : 0.1) * c + hoch * 0.34;
    if (b) { const R0 = kern.FORM[q.f][q.r], b0 = (R0.w + 0.8) * c, h0 = (R0.h + 0.8) * c; g.save(); g.globalAlpha = (o.alpha ?? 1) * (0.5 - 0.14 * s.hoch); g.translate(sx, sy); g.rotate(w); auf(b.s, -b0 / 2, -h0 / 2, b0, h0); g.restore(); g.rotate(w); const b1 = (R0.w + 2 * RAND) * c, h1 = (R0.h + 2 * RAND) * c; auf(b.k, -b1 / 2, -h1 / 2, b1, h1); }
    else dackel(q, s, c, w, sx, sy, o.alpha ?? 1); g.restore();
  }
  // Der Dackel: von oben, er wedelt, schaut umher und steht auf, bevor er hinausspringt.
  function dackel(q, s, c, w, sx, sy, alpha) {
    const t = state.zeit, unruhe = q.drin ? clamp((q.sitzt - K.HUND + 110) / 60, 0, 1) : 0.35, f = "#a5592b"; g.rotate(q.r * Math.PI / 2 + w); g.scale(c, c); const [lx, ly] = lichtIn(q.r);
    g.save(); g.globalAlpha = alpha * 0.34; g.translate(-lx * 0.1 + 0 * sx, -ly * 0.1 + 0 * sy); eck(g, -1.15, -0.27, 2.3, 0.56, 0.28); g.fillStyle = "#1a0f20"; g.fill(); g.restore();
    const wed = Math.sin(t * (14 + 10 * unruhe)) * 0.35; g.lineCap = "round"; g.strokeStyle = dunkel(f, 0.18); g.lineWidth = 0.1; g.beginPath(); g.moveTo(-1.08, 0); g.quadraticCurveTo(-1.28, wed * 0.3, -1.4, wed * 0.8); g.stroke();
    const lauf = q.drin ? unruhe * 0.1 : 0.05; for (const [x, y, p] of [[-0.82, -0.3, 0], [-0.82, 0.3, 2], [0.5, -0.3, 2], [0.5, 0.3, 0]]) fleck(g, x + Math.sin(t * 9 + p) * lauf, y, 0.15, 0.09, dunkel(f, 0.3));
    koerper(g, (p) => { p.beginPath(); p.moveTo(-1.1, -0.06); p.bezierCurveTo(-1.1, -0.4, -0.6, -0.33, 0, -0.29); p.bezierCurveTo(0.5, -0.33, 0.8, -0.34, 0.82, 0); p.bezierCurveTo(0.8, 0.34, 0.5, 0.33, 0, 0.29); p.bezierCurveTo(-0.6, 0.33, -1.1, 0.4, -1.1, -0.06); }, f, [lx, ly], { m: [0, 0], r: 0.5, d: 0.05, lw: 0.035 });
    eck(g, 0.52, -0.31, 0.13, 0.62, 0.05); g.fillStyle = "#3a7fc2"; g.fill(); g.save(); g.translate(0.86, 0); g.rotate(Math.sin(t * (1.3 + 4 * unruhe) + q.bild) * 0.34); koerper(g, (p) => { p.beginPath(); p.moveTo(-0.24, 0); p.bezierCurveTo(-0.22, -0.3, 0.12, -0.28, 0.28, -0.13); p.quadraticCurveTo(0.54, -0.1, 0.55, 0); p.quadraticCurveTo(0.54, 0.1, 0.28, 0.13); p.bezierCurveTo(0.12, 0.28, -0.22, 0.3, -0.24, 0); }, f, [lx, ly], { m: [0.1, 0], r: 0.35, d: 0.04, lw: 0.035 }); for (const v of [-1, 1]) { g.save(); g.translate(-0.02, v * 0.2); g.rotate(v * (0.3 + 0.2 * unruhe)); fleck(g, -0.05, v * 0.08, 0.13, 0.17, dunkel(f, 0.38)); g.restore(); fleck(g, 0.2, v * 0.1, 0.035, 0.035, "#1d1318"); } fleck(g, 0.52, 0, 0.06, 0.055, "#1d1318"); g.restore();
  }
  const KANTON = ["ZH", "BE", "LU", "UR", "SZ", "GL", "ZG", "FR", "SO", "BS", "SH", "AR", "SG", "GR", "AG", "TG", "TI", "VD", "VS", "NE", "GE", "JU"];
  // Ein ganzes Auto von hinten. W: { A, O, st }, o: auf (1 offen … 0 zu), x, y, s, a, feder, zahl, freude
  function maleAuto(Q, o) {
    const { A: A0, O } = Q, c = O.c, H = heck(A0, O), mx = O.tx + O.w * c / 2, my = O.ty + O.h * c / 2, b = (O.w + 2 * SEITE) * c; g.save(); g.globalAlpha = o.a ?? 1; g.translate(mx + o.x, my + o.y); g.scale(o.s, o.s); g.translate(-mx, -my);
    g.fillStyle = "rgba(25,12,40,.3)"; g.beginPath(); g.ellipse(mx + c * 0.12, O.ty + (O.h + 1.02) * c, b * 0.55, c * 0.3, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(25,12,40,.13)"; for (const v of [0.1, 0.2, 0.3]) { eck(g, mx - b / 2 + c * v, O.ty - c * 0.6 + c * v, b, (O.h + 1.6) * c - c * v, [c * 0.3, c * 0.4, c * 0.5, c * 0.4]); g.fill(); } g.translate(0, o.feder || 0);
    if (o.s === 1) genau(H.leib.k, O.tx + H.leib.x * c, O.ty + H.leib.y * c); else auf(H.leib.k, O.tx + H.leib.x * c, O.ty + H.leib.y * c, H.leib.w * c, H.leib.h * c);
    if (A0.art.ding?.art === "katze") maleKatze(O.tx + (A0.art.ding.x + 1) * c, O.ty + (A0.art.ding.y + 0.5) * c, c);
    if (o.auf > 0.02) { const innen = Q.A.stuecke.map((q, i) => i).filter((i) => Q.A.stuecke[i].drin && Q.st[i].hoch < 0.3); if (o.s > 0.99 && !o.x) for (const i of innen) { g.save(); g.translate(0, 0); maleStueck(Q, i); g.restore(); } else for (const i of innen) maleStueck(Q, i); maleKinder(Q, o); }
    // Der Deckel
    const ya = O.ty - OBEN * c + c * 0.14, a = o.auf, wd = H.innen.w * c, xd = mx - wd / 2; if (a > 0.42) { const h = H.innen.h * c * Math.sin(Math.min(1, (a - 0.42) / 0.58) * Math.PI / 2); auf(H.innen.k, xd, ya - h, wd, h); if (o.zettel > 0.02) maleZettel(mx, ya - h + c * 0.2, c, o.zettel); } else { const h = H.aussen.h * c * (1 - a / 0.42 * 0.96); auf(H.aussen.k, xd, ya, wd, h); }
    // Das Nummernschild: So viel zählt der Kofferraum, wenn man jetzt zumacht.
    const pb = Math.max(1.75 * c, 60), ph = pb * 0.25, px = mx - pb / 2, py = O.ty + (O.h + 0.55) * c - ph / 2; eck(g, px, py, pb, ph, ph * 0.16); g.fillStyle = "#fbfaf4"; g.fill(); g.strokeStyle = "#2b2730"; g.lineWidth = Math.max(1, ph * 0.07); g.stroke(); g.fillStyle = "#d4302c"; g.beginPath(); g.roundRect(px + ph * 0.18, py + ph * 0.2, ph * 0.5, ph * 0.6, [1, 1, ph * 0.25, ph * 0.25]); g.fill(); g.fillStyle = "#fff"; g.fillRect(px + ph * 0.38, py + ph * 0.3, ph * 0.1, ph * 0.36); g.fillRect(px + ph * 0.27, py + ph * 0.42, ph * 0.32, ph * 0.11);
    g.fillStyle = "#1f1b24"; g.textBaseline = "middle"; g.textAlign = "left"; g.font = `800 ${ph * 0.78}px ${schriftArt()}`; g.fillText(KANTON[A0.farbe % KANTON.length], px + ph * 0.86, py + ph * 0.55); g.textAlign = "right"; g.fillText(String(o.zahl), px + pb - ph * 0.24, py + ph * 0.55); g.restore();
  }
  function maleZettel(x, y, c, k) {
    const b = Math.max(1.3 * c, 52), h = b * 0.5, l = c * 0.34 * k, w = Math.sin(state.zeit * 5) * 0.05 * k; g.save(); g.translate(x, y); g.rotate(w); g.globalAlpha *= clamp(k * 1.6, 0, 1); linie(g, "#7a1f1f", c * 0.1, [-b * 0.2, -c * 0.1], [-b * 0.2, l]); linie(g, "#7a1f1f", c * 0.1, [b * 0.2, -c * 0.1], [b * 0.2, l]); g.fillStyle = "rgba(20,8,20,.35)"; eck(g, -b / 2 + 2, l + 3, b, h, h * 0.26); g.fill(); eck(g, -b / 2, l, b, h, h * 0.26); g.fillStyle = "#c93a34"; g.fill(); g.fillStyle = "rgba(255,255,255,.22)"; eck(g, -b / 2 + 2, l + 2, b - 4, h * 0.36, h * 0.2); g.fill(); g.strokeStyle = "#7a1f1f"; g.lineWidth = 1.5; eck(g, -b / 2, l, b, h, h * 0.26); g.stroke(); g.fillStyle = "#fff8ec"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${h * 0.62}px ${schriftArt()}`; g.fillText("ZU", 0, l + h * 0.54); g.restore();
  }
  function maleKinder(Q, o) {
    const { O } = Q, c = O.c, n = B.kinder.length, wahl = Q.kinder || B.kinder, [sx, sy] = B.schau; wahl.forEach((k, i) => {
      const x = O.tx + O.w * c * (i + 0.5) / wahl.length, hops = o.freude ? Math.abs(Math.sin(state.zeit * 11 + i)) * 0.16 : 0, y = O.ty - c * (0.4 + hops), d = Math.hypot(sx - x, sy - y) || 1, bx = (sx - x) / d, by = (sy - y) / d, r = c * 0.25; g.save(); g.beginPath(); g.rect(O.tx - c, O.ty - c * 1.4, (O.w + 2) * c, c * 1.38); g.clip();
      if (k.zopf) { fleck(g, x - r * 1.05, y + r * 0.1, r * 0.34, r * 0.5, k.haar, 0.4); fleck(g, x + r * 1.05, y + r * 0.1, r * 0.34, r * 0.5, k.haar, -0.4); } fleck(g, x, y, r, r * 1.05, k.haut); g.fillStyle = k.haar; g.beginPath(); g.ellipse(x, y - r * 0.2, r * 1.06, r * 0.94, 0, Math.PI, TAU); g.fill(); g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.3, 0.3, 0, TAU); g.fill();
      for (const v of [-1, 1]) { fleck(g, x + v * r * 0.38 + bx * r * 0.1, y + r * 0.08 + by * r * 0.06, r * 0.2, r * 0.22, "#fff"); fleck(g, x + v * r * 0.38 + bx * r * 0.18, y + r * 0.08 + by * r * 0.14, r * 0.1, r * 0.12, "#2a1c22"); } if (o.freude) fleck(g, x, y + r * 0.55, r * 0.26, r * 0.24, "#8c2f33"); else { g.strokeStyle = "#8c4a40"; g.lineWidth = r * 0.12; g.beginPath(); const m = o.trauer ? -1 : 0.7; g.moveTo(x - r * 0.24, y + r * 0.56 - m * r * 0.06); g.quadraticCurveTo(x, y + r * 0.56 + m * r * 0.16, x + r * 0.24, y + r * 0.56 - m * r * 0.06); g.stroke(); }
      for (const v of [-1, 1]) fleck(g, x + v * r * 1.3, O.ty - c * (0.12 + hops * 0.6), r * 0.3, r * 0.24, k.haut); g.restore();
    });
  }
  function maleKatze(x, y, c) { const a = 1 + Math.sin(state.zeit * 2.1) * 0.025, f = "#d9853b"; g.save(); g.translate(x, y); g.scale(c, c); koerper(g, (p) => eck(p, -0.96, -0.46, 1.92, 0.92, 0.2), "#6c7fa8", LICHT, { m: [0, 0], r: 0.8, d: 0.05, lw: 0.04 }); for (let i = 0; i < 4; i += 1) linie(g, "rgba(255,255,255,.18)", 0.05, [-0.7 + i * 0.46, -0.42], [-0.7 + i * 0.46, 0.42]); g.scale(a, a); koerper(g, (p) => { p.beginPath(); p.ellipse(0.08, 0.02, 0.66, 0.35, 0, 0, TAU); }, f, LICHT, { m: [0, 0], r: 0.5, d: 0.05, lw: 0.035 }); for (let i = 0; i < 4; i += 1) { g.strokeStyle = dunkel(f, 0.3); g.lineWidth = 0.05; g.beginPath(); g.arc(0.1 + i * 0.16, 0.24, 0.3, -2.1, -1.4); g.stroke(); } g.strokeStyle = dunkel(f, 0.1); g.lineWidth = 0.13; g.lineCap = "round"; g.beginPath(); g.moveTo(0.66, 0.14); g.quadraticCurveTo(0.3, 0.44, -0.2, 0.3); g.stroke(); zug(g, [-0.72, -0.1], [-0.68, -0.38], [-0.5, -0.24]); g.fillStyle = f; g.fill(); zug(g, [-0.3, -0.24], [-0.2, -0.38], [-0.14, -0.1]); g.fill(); koerper(g, (p) => { p.beginPath(); p.ellipse(-0.44, 0, 0.3, 0.26, 0, 0, TAU); }, f, LICHT, { m: [-0.44, 0], r: 0.3, d: 0.04, lw: 0.035 }); g.strokeStyle = "#3a2018"; g.lineWidth = 0.035; for (const v of [-1, 1]) { g.beginPath(); g.arc(-0.44 + v * 0.12, 0, 0.06, 0.2, Math.PI - 0.2); g.stroke(); } fleck(g, -0.44, 0.09, 0.03, 0.022, "#c4605a"); g.restore(); }

  function maleStrasse(S) {
    const nacht = Boolean(FERIEN[B.ferien].nacht), Z = zugBild(nacht);
    if (B.bahn) { const x = B.bahn.x, y = L.yG + L.len * 0.02; g.save(); if (B.bahn.dir < 0) { g.translate(view.cssW, 0); g.scale(-1, 1); } auf(Z.k, x - Z.nase, y - Z.y, Z.w, Z.h); g.restore(); if (B.bahn.funken) for (const u of [1.1, 4.1, 7, 9.5]) fleck(g, x - Z.nase + u * Z.h, y, 2, 1.4, "#ffd36b"); }
    const male = (a) => { const [x, y] = reiheOrt(a.u), b = seitenBild(a.n, a.farbe, L.len), hup = a.hup > 0 ? Math.abs(Math.sin(a.hup * 22)) * L.len * 0.035 : 0, yy = y - hup + (a.wipp ? Math.sin(a.wipp) * 0.6 : 0), m = a.u > K.PLATZ + 0.3 ? clamp(1 - (a.u - K.PLATZ - 0.3) * 0.5, 0.5, 1) : 1, l = L.len * m; g.fillStyle = "rgba(20,10,30,.3)"; g.beginPath(); g.ellipse(x + l * 0.02, y, l * 0.5, l * 0.045, 0, 0, TAU); g.fill(); auf(b.k, x - b.w * l / 2, yy - b.y * l, b.w * l, b.h * l); if (nacht || a.hup > 0) { g.fillStyle = `rgba(255,240,180,${a.hup > 0 ? 0.55 : 0.2})`; zug(g, [x - l * 0.46, yy - l * 0.18], [x - l * 0.72, yy - l * 0.26], [x - l * 0.72, yy - l * 0.03]); g.fill(); } };
    const r = [...B.reihe].reverse(); for (const a of r) if (a.u > K.PLATZ - 0.75) male(a); maleSchranke(); for (const a of r) if (a.u <= K.PLATZ - 0.75) male(a);
    // Wer lange wartet, steigt aus und verwirft die Hände.
    B.reihe.forEach((a, k) => { const t = a.seit - 9 - (a.farbe % 5) * 1.6; if (t < 0 || a.u - Math.floor(a.u + 0.02) > 0.1 && Math.abs(a.u - k) > 0.06 || k >= K.PLATZ || k === 0) return; const [x] = reiheOrt(k), w = Math.sin(state.zeit * 5 + a.farbe), zorn = B.finale || S.warten >= K.PLATZ - 1; mensch(x - L.slot * 0.5, L.yS + L.len * 0.11, L.len * 0.52 * weich(t * 3), { jacke: STOFF[a.farbe % 5], hose: "#39405a", haar: ["#4a2e22", "#c9903a", "#2a2024"][a.farbe % 3], haut: ["#f0c6a0", "#c98f62", "#f6d8ba"][a.farbe % 3], arme: zorn ? [2.5 + w * 0.4, 2.5 - w * 0.4] : [0.9, a.farbe % 2 ? 0.9 : 2.3 + w * 0.35], mund: zorn ? 2 : -0.8, blick: [-1, 0.3] }); });
  }
  function maleSchranke() {
    const k = schranke(), x = L.xG + L.len * 0.68, y = L.yG + L.len * 0.16, lang = L.len * 1.16, d = Math.max(2.4, L.len * 0.05); g.save(); g.translate(Math.min(x, view.cssW - d), y); linie(g, "#4b4852", d * 1.3, [0, 0], [0, -L.len * 0.17]); g.translate(0, -L.len * 0.17); g.rotate(lerp(1.25, 0, k)); g.lineCap = "butt"; linie(g, "#f6f2ea", d, [0, 0], [-lang, 0]); g.save(); g.setLineDash([L.len * 0.13, L.len * 0.13]); linie(g, "#cf3b34", d, [0, 0], [-lang, 0]); g.restore(); fleck(g, 0, 0, d * 0.9, d * 0.9, "#4b4852"); g.restore();
  }
  function maleWart(S) {
    const P = wartOrt(B.O), h = P.h, t = state.zeit, F0 = B.finale;
    if (F0) {
      const f = F0.t, u = weich(f / 0.95), zx = L.xG - L.len * 1.05, zy = L.yS + L.len * 0.36, h1 = lerp(h, L.len * 0.74, Math.min(1, u * 1.4)), x = lerp(P.x, zx, u), y = lerp(P.y, zy, Math.min(1, u * 1.3)), wurf = clamp((f - 0.95) / 0.4, 0, 1), sitzt = f > 1.5;
      if (wurf < 1) maleTafel(x + h1 * (0.1 + 0.75 * wurf), y - h1 * (1.24 - wurf * 1.2 + Math.sin(wurf * Math.PI) * -0.5), h1 * 0.5, wurf * 6.1, B.mal); else maleTafel(x + h1 * 0.85, y - h1 * 0.04, h1 * 0.5, 6.1, B.mal);
      mensch(x, y, h1, { jacke: "#ef8a2b", weste: true, hose: "#2f3a5c", haar: "#5b4636", bart: "#5b4636", muetze: sitzt ? null : "#2f3a5c", arme: sitzt ? [2.9, 2.9] : [2.9, 2.4 + Math.sin(t * 20) * 0.4], geht: u < 1 ? t * 20 : null, mund: 2, blick: [0.9, -0.6], sitzt, kopf: sitzt ? 0.12 * Math.sin(t * 3) : 0 }); if (sitzt) fleck(g, x - h1 * 0.5, y + h1 * 0.02, h1 * 0.12, h1 * 0.045, "#2f3a5c"); return;
    }
    const nein = B.nein > 0 ? Math.sin(B.nein * 26) * 0.3 : 0, wink = B.wink > 0, arm = wink ? 2 + Math.sin(t * 16) * 0.7 : 0.25; mensch(P.x, P.y, h, { jacke: "#ef8a2b", weste: true, hose: "#2f3a5c", haar: "#5b4636", bart: "#5b4636", muetze: "#2f3a5c", arme: [2.95, arm], blick: nein ? [nein * 3, 0] : [0.9, 0.5], kopf: nein * 0.4, nick: Math.sin(t * 2.2) * 0.004 });
    linie(g, "#8a6238", h * 0.035, [P.x - h * 0.15, P.y - h * 0.84], [P.x - h * 0.15, P.y - h * 1.1]); }
  // Seine Tafel ragt auch dann über das Auto, wenn es breiter ist als er.
  function maleWartTafel() { const P = wartOrt(B.O), h = P.h, heb = 1 - Math.pow(1 - B.malT, 2); maleTafel(P.x - h * 0.06, P.y - h * 1.27, h * 0.56 * (0.8 + 0.2 * heb + 0.16 * Math.sin(heb * Math.PI)), Math.sin(state.zeit * 1.7) * 0.03, B.mal); }
  // Die Tafel des Platzwarts: so viel mal zählt der nächste randvolle Kofferraum.
  function maleTafel(x, y, b, w, mal) { const h = b * 0.72; g.save(); g.translate(Math.max(x, b * 0.5 + 2), y); g.rotate(w); g.fillStyle = "rgba(20,8,30,.25)"; eck(g, -b / 2 + 2, -h / 2 + 3, b, h, b * 0.1); g.fill(); eck(g, -b / 2, -h / 2, b, h, b * 0.1); g.fillStyle = mal > 2 ? "#f6c945" : "#fbf6ea"; g.fill(); g.strokeStyle = "#3a2c2c"; g.lineWidth = Math.max(1.4, b * 0.045); g.stroke(); g.fillStyle = "#2b1d22"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${b * 0.22}px ${schriftArt()}`; g.fillText("VOLL", 0, -h * 0.25); g.font = `800 ${b * 0.42}px ${schriftArt()}`; g.fillText(`×${mal}`, 0, h * 0.16); g.restore(); }
  // Ein Kind bringt noch etwas nach.
  function maleNachzuegler(S) { S.auto.stuecke.forEach((q, i) => { const s = B.st[i]; if (q.ab <= 0 && !(s.kind > 0)) return; const h = B.heim[i], hk = clamp(B.O.c * 1.15, 42, 90), rechts = h.x > view.cssW / 2 ? 1 : -1, von = rechts > 0 ? view.cssW + hk : -hk, u = q.ab > 0 ? 1 - q.ab / K.NACH : 1, x = q.ab > 0 ? lerp(von, h.x, Math.min(1, u * 1.02)) : lerp(h.x, von, weich(1 - s.kind)), y = h.y + B.O.c * 0.9; mensch(x, y, hk, { jacke: STOFF[q.bild % 5], hose: "#4d5a86", haar: ["#4a2e22", "#d8a53c", "#a8532c"][q.bild % 3], arme: q.ab > 0 ? [2.9, 2.9] : [0.4, 2.6 + Math.sin(state.zeit * 12) * 0.4], geht: state.zeit * 16, mund: 2, blick: [-rechts, 0] }); if (q.ab > 0) { s.x = x; s.y = y - hk * 0.94 - kern.FORM[q.f][q.r].h * B.O.c * B.gs * 0.4 + Math.sin(state.zeit * 32) * 1.5; s.g = B.gs * 0.9; s.hoch = 0; maleStueck(B, i); } }); }

  // Am Schluss rückt das Bild an den Übergang heran: [x, y, Grösse]
  function kamera() {
    if (!B.finale || ruhig()) return [0, 0, 1]; const k = weich((B.finale.t - 0.3) / 0.75), z = lerp(1, clamp(view.cssW / (L.len * 3.4), 1, view.quer ? 2.1 : 2.3), k), mx = L.xG - L.len * 0.62, my = L.yG, zx = view.cssW * 0.5, zy = Math.max(my * 1.2, view.cssH * 0.36);
    return [clamp(lerp(mx, zx, k) - mx * z, view.cssW * (1 - z), 0), clamp(lerp(my, zy, k) - my * z, view.cssH * (1 - z), 0), z];
  }
  function maleWelt(S) {
    if (B.A !== S.auto || B.S !== S) bildTakt(S, 0); 
    { const [kx, ky, kz] = kamera(); g.setTransform(kz, 0, 0, kz, kx * view.dpr, ky * view.dpr); } g.drawImage(landBild(B.land[0] === B.ferien || B.land[1] < 1 ? B.land[0] : B.ferien), 0, 0); if (B.land[1] < 1) { g.globalAlpha = weich(B.land[1]); g.drawImage(landBild(B.ferien), 0, 0); g.globalAlpha = 1; } else B.land[0] = B.ferien;
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0; const [kx, ky, kz] = kamera(); g.setTransform(view.dpr * kz, 0, 0, view.dpr * kz, (kx + Math.sin(state.zeit * 71) * wackel) * view.dpr, (ky + Math.cos(state.zeit * 57) * wackel) * view.dpr); g.imageSmoothingQuality = "low";
    maleStrasse(S); const O = B.O, c = O.c, st = S.auto.stuecke;
    // Was vom vorigen Auto liegen blieb, sinkt traurig zusammen.
    for (const w of B.weg) w.A.stuecke.forEach((q, i) => { if (!q.drin && w.t < 0.7) { w.st[i].w += 0.006; maleStueck(w, i, { schlaff: true, alpha: clamp(1.5 - w.t * 2.3, 0, 1) }); } });
    if (!B.finale) maleWart(S);
    const an = B.an < 0.6 ? lageAn(B.an) : { x: 0, y: 0, s: 1, a: 1 }; if (an.a > 0) { const T = an; maleAuto(B, { ...T, auf: B.an < 0.42 ? weich((B.an - 0.16) / 0.24) : B.auf, feder: B.feder, zahl: kern.wert(S), zettel: B.zettel, trauer: Boolean(B.finale) }); }
    for (const w of [...B.weg].reverse()) { const u = clamp((w.t - w.los) / 0.44, 0, 1), v = u * u, O1 = w.O, mx = O1.tx + O1.w * O1.c / 2, my = O1.ty + O1.h * O1.c / 2, d = w.t < w.zu ? 1 : 1, a = w.t < w.zu - 0.09 ? w.auf : w.auf * clamp((w.zu - w.t) / 0.09, 0, 1), st1 = w.t > w.zu ? Math.exp(-(w.t - w.zu) * 9) * Math.sin((w.t - w.zu) * 34) * O1.c * 0.13 : 0; maleAuto(w, { x: (-L.len - mx) * v, y: (L.yS - L.len * 0.14 - my) * (1 - (1 - u) * (1 - u)), s: lerp(1, FERN, 1 - (1 - u) * (1 - u)) * d, a: 1, auf: a, feder: st1, zahl: w.zahl, freude: w.voll, trauer: !w.voll }); }
    if (B.finale) maleWart(S); else maleWartTafel(); maleNachzuegler(S);
    // Die Vorschau: der Schatten der Zellen, in die das Stück fällt
    for (const gr of griffe.values()) if (gr.zieht && gr.kand && st[gr.i]) { const q = st[gr.i]; g.fillStyle = "rgba(8,3,14,.5)"; for (const [u, v] of kern.FORM[q.f][q.r].z) g.fillRect(O.tx + (gr.kand.x + u) * c + 1, O.ty + (gr.kand.y + v) * c + 1, c - 2, c - 2); }
    const reihe = st.map((q, i) => i).filter((i) => st[i].ab <= 0 && !griffVon(i) && !(st[i].drin && B.st[i].hoch < 0.3)).sort((a, b) => (st[a].drin ? 0 : 1) - (st[b].drin ? 0 : 1) || kern.zellen(st[b].f) - kern.zellen(st[a].f)); for (const i of reihe) maleStueck(B, i);
    maleWetter(); for (const gr of griffe.values()) if (gr.zieht && st[gr.i]) maleStueck(B, gr.i); maleHinweis(S); maleFerienschild();
  }
  function maleFerienschild() { const s = B.schild; if (!s || state.demo) return; const a = clamp(s.t * 6, 0, 1) * clamp((1.9 - s.t) * 4, 0, 1), gr = clamp(view.cssW * 0.06, 19, 46), y = Math.max(view.frei + gr * 0.62, L.yG - L.len * 0.1 - gr * 0.6); g.globalAlpha = a; g.font = `800 ${gr}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = gr * 0.24; g.strokeStyle = "rgba(35,18,30,.8)"; g.strokeText(FERIENNAME[s.nr], view.cssW / 2, y); g.fillStyle = "#fff6e2"; g.fillText(FERIENNAME[s.nr], view.cssW / 2, y); g.globalAlpha = 1; }
  // Ein einziges Mal: wie man dreht – an dem ersten Stück, das falsch herum liegt.
  function maleHinweis(S) {
    const h = B.hinweis; if (!h || state.demo) return; const s = B.st[h.i], q = S.auto.stuecke[h.i]; if (!s || h.nr !== S.nr || q.drin || h.weg) return; const text = "antippen dreht", gr = clamp(view.cssW * 0.036, 13, 19); g.font = `700 ${gr}px ${schriftArt()}`; const b = g.measureText(text).width + gr * 1.3, hh = gr * 1.9, x = clamp(s.x, b / 2 + 4, view.cssW - b / 2 - 4), y = s.y - kern.FORM[q.f][q.r].h * B.O.c * s.g / 2 - hh * 0.78 - Math.abs(Math.sin(state.zeit * 3)) * 3; eck(g, x - b / 2, y - hh / 2, b, hh, hh / 2); g.fillStyle = "rgba(36,20,32,.88)"; g.fill(); g.fillStyle = "#fff6e2"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y + 1);
  }

  // ---------------------------------------------------------------------------
  // Das Ende: Das hinterste Auto steht auf dem Gleis, und da kommt der Zug.
  // ---------------------------------------------------------------------------
  function finaleTakt(S, dt) {
    const F0 = B.finale, Z = zugBild(Boolean(FERIEN[B.ferien].nacht)), vor = F0.t; F0.t += dt; const halt = L.xG - L.len * 0.54, u = clamp((F0.t - 0.12) / 1.3, 0, 1), von = Math.min(-10, halt - view.cssW * 0.9); B.bahn = { dir: 1, t: F0.t, x: von + (halt - von) * (1 - (1 - u) * (1 - u)), funken: u > 0.15 && u < 0.97 && Math.random() < 0.8 }; if (B.bahn.funken && !ruhig()) for (let i = 0; i < 2; i += 1) teil(B.bahn.x - Math.random() * Z.w * 0.8, L.yG, zufallig(-60, 60), zufallig(-70, -10), 0.4, 1.8, "#ffd36b", { fall: 240 });
    const da = (t) => vor < t && F0.t >= t; if (da(0.02)) ton("kofferraum.gleis"); if (da(0.14)) ton("kofferraum.bremse"); if (da(1.44)) { ruck(0.5); ton("kofferraum.ende"); for (let i = 0; i < 10; i += 1) teil(L.xG - L.len * 0.55, L.yG - L.len * 0.1, zufallig(-50, 50), zufallig(-60, -10), 0.7, 5, "rgba(240,235,230,.7)"); }
    F0.hup -= dt; if (F0.hup <= 0) { F0.hup = 0.13; const a = B.reihe[Math.floor(Math.random() * B.reihe.length)]; if (a) { a.hup = 0.5; if (F0.t > 0.3 && F0.t < 1.3) ton("kofferraum.hupe", { hoehe: 0.8 + a.farbe % 7 * 0.07, laut: 0.7 }, 120); } }
  }
  function deckelKnall(w) {
    const O = w.O, c = O.c, x = O.tx + O.w * c / 2, y = O.ty + O.h * c; ton(w.voll ? "kofferraum.randvoll" : "kofferraum.deckel", { hoehe: 1 - w.A.art.w * 0.03, stufe: w.mal }); zittern(w.voll ? [18, 30, 24] : 14); ruck(w.voll ? 0.55 : 0.34);
    for (let i = 0; i < 12; i += 1) teil(x + (Math.random() - 0.5) * O.w * c * 1.3, y + c * 0.9, zufallig(-70, 70), zufallig(-22, 8), 0.5, c * 0.13, "rgba(235,225,210,.55)");
    if (w.voll) { const F = ["#f6c945", "#e5483f", "#3d86c9", "#fff6e6", "#5fa58d"]; for (let i = 0; i < (ruhig() ? 10 : 34); i += 1) teil(x + (Math.random() - 0.5) * O.w * c, O.ty, zufallig(-190, 190), zufallig(-330, -90), zufallig(0.7, 1.2), c * 0.09, F[i % 5], { fall: 520, eckig: true, w: Math.random() * 6, wd: zufallig(-9, 9) }); }
    if (w.punkte) zahl(`+${w.punkte}`, x, O.ty + O.h * c * 0.5, w.voll ? "#ffd84d" : "#fff6e2", w.voll ? clamp(c * 1.15, 44, 84) : clamp(c * 0.7, 26, 48)); ton("kofferraum.motor", { hoehe: w.A.art.w > 5 ? 0.75 : 1.05 }, 60);
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    if (state.stumm) { const e = S.ereignis.find((x) => x.art === "ende"); if (e) schluss(S, e); S.ereignis.length = 0; return; }
    for (const e of S.ereignis) {
      const q = B.A?.stuecke[e.i], s = B.st[e.i], klingt = q ? STOFFLICH[dingVon(q, B.A.ferien)] || "stoff" : "stoff", gr = q ? kern.zellen(q.f) : 1;
      if (e.art === "liegt" && s) { B.federV += Math.min(150, 34 + gr * 20); ton("kofferraum.legen", { stoff: klingt, hoehe: 1.2 - gr * 0.06 }, 30); zittern(8); }
      else if (e.art === "nimm") { B.federV -= 40; heimSuchen(e.i); ton("kofferraum.nimm", { hoehe: 1.15 - gr * 0.04 }, 30); }
      else if (e.art === "dreh" && s) { s.dw = -Math.PI / 2; if (!q.drin) heimSuchen(e.i); if (B.hinweis?.i === e.i) B.hinweis.weg = true; ton("kofferraum.dreh", { hoehe: 1.2 - gr * 0.05 }, 30); if (q.f === kern.F.HUND) ton("kofferraum.hund", { hoehe: 1.25, laut: 0.5 }, 300); }
      else if (e.art === "hund" && s) { s.hoch = 1; heimSuchen(e.i); B.federV -= 60; ton("kofferraum.hund", {}, 200); }
      else if (e.art === "nach" && s) { s.kind = 1; s.y += 4; ton("kofferraum.legen", { stoff: klingt, hoehe: 1.1, laut: 0.7 }); }
      else if (e.art === "hinten") { ton("kofferraum.hinten", { hoehe: 0.9 + (e.nr % 5) * 0.06 }, 300); }
      else if (e.art === "zu") {
        for (const gr1 of griffe.values()) if (gr1.zieht && B.st[gr1.i]) B.st[gr1.i].hoch = 0.6; loslassen();
        const A0 = e.auto; B.weg.push({ A: A0, O: B.O, st: B.st, heim: B.heim, gs: B.gs, kinder: B.kinder, t: 0, zu: e.voll ? 0.16 : 0.11, los: e.voll ? 0.34 : 0.25, voll: e.voll, punkte: e.punkte, mal: e.mal, zahl: e.punkte, auf: B.auf }); if (B.weg.length > 2) B.weg.shift(); B.wink = 0.7;
      } else if (e.art === "auto") { autoNeu(S, false); const m = kern.malZu(S); if (m !== B.mal) { if (m < B.mal) ton("kofferraum.nein", { hoehe: 0.8 }, 200); B.mal = m; B.malT = 0; } hinweisSuchen(S); if (S.auto.ferien !== kern.ferienZu(Math.max(1, S.nr - 1))) ton("kofferraum.ferien", {}, 400); }
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Nur wer das Spiel noch nicht kennt, und nur ein einziges Mal
  function hinweisSuchen(S) { if (!state.neuling || B.hinweis || state.phase !== "spiel" || state.autopilot) return; const i = S.auto.stuecke.findIndex((q) => !kern.gleich(q.f, q.r, q.lr) && q.ab === 0); if (i >= 0) B.hinweis = { i, nr: S.nr, weg: false }; }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    if (e.grund !== "zeit") { B.finale = { t: 0, hup: 0 }; }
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
  /*
   * Ziehen trägt ein Stück, loslassen legt es in die nächsten freien Zellen;
   * ist dort kein Platz, geht es an seinen Ort zurück. Antippen dreht. Mit dem
   * Finger schwebt das Stück über der Kuppe, mit der Maus bleibt es an ihr. Ein
   * zweiter Finger, die rechte Maustaste, das Rad und R drehen es unterwegs.
   */
  const griffe = new Map(), maus = { x: -1, y: -1 }; let radMs = 0;
  const griffVon = (i) => { for (const gr of griffe.values()) if (gr.zieht && gr.i === i) return gr; return null; };
  const loslassen = () => griffe.clear(), allesLos = loslassen;
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Das Stück unter dem Finger: das nächste, mit Zugabe rundherum (am Boden mehr als im Auto)
  function stueckBei(x, y, weit) {
    const S = state.S, O = B.O; let best = -1, wo = 1e9; if (!O) return -1;
    S.auto.stuecke.forEach((q, i) => {
      const s = B.st[i], F0 = kern.FORM[q.f][q.r]; if (!s || q.ab > 0 || griffVon(i)) return; const c = O.c * (q.drin ? 1 : Math.max(s.g, B.gs * 0.9)); let d = 1e9;
      for (const [u, v] of F0.z) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - s.x - (u + 0.5 - F0.w / 2) * c) - c / 2), Math.max(0, Math.abs(y - s.y - (v + 0.5 - F0.h / 2) * c) - c / 2)));
      if (q.f === kern.F.RING && !q.drin && Math.hypot(x - s.x, y - s.y) < c / 2) d = Math.min(d, 1);
      d += kern.zellen(q.f) * 0.01; if (d <= (q.drin ? 3 : weit) && d < wo) { wo = d; best = i; }
    });
    return best;
  }
  const amDeckel = (x, y) => { const O = B.O; return Boolean(O) && x > O.tx - 0.5 * O.c && x < O.tx + (O.w + 0.5) * O.c && y > O.ty - (OBEN + DECKEL_H + 0.25) * O.c && y < O.ty - 0.5 * O.c; };
  function zumachen() { if (handle(TU.ZU, 0)) return; if (state.phase === "spiel" && !state.endet && B.nein <= 0) { B.nein = 0.5; ton("kofferraum.nein", {}, 250); } }
  // Wohin es fällt: die nächste Lage, in der es ganz Platz hat
  function vorschau(gr) {
    const S = state.S, q = S.auto.stuecke[gr.i], O = B.O; gr.kand = null; if (!q) return; const F0 = kern.FORM[q.f][q.r], fx = (gr.x - O.tx) / O.c - F0.w / 2, fy = (gr.y - O.ty) / O.c - F0.h / 2; gr.ueber = fx > -F0.w * 0.7 && fy > -F0.h * 0.7 && fx < O.w - F0.w * 0.3 && fy < O.h - F0.h * 0.3; let wo = 0.95 * 0.95;
    for (let y = Math.max(0, Math.floor(fy - 0.95)); y <= Math.min(O.h - F0.h, Math.ceil(fy + 0.95)); y += 1) for (let x = Math.max(0, Math.floor(fx - 0.95)); x <= Math.min(O.w - F0.w, Math.ceil(fx + 0.95)); x += 1) { let d = (x - fx) * (x - fx) + (y - fy) * (y - fy); if (gr.war && gr.war.x === x && gr.war.y === y && gr.war.r === q.r) d -= 0.1; if (d < wo && kern.gehtRein(S, gr.i, x, y)) { wo = d; gr.kand = { x, y }; } }
    gr.war = gr.kand ? { ...gr.kand, r: q.r } : null;
  }
  function tragen(gr) {
    const q = state.S.auto.stuecke[gr.i], F0 = kern.FORM[q.f][q.r], c = B.O.c; if (gr.touch) { gr.x = gr.fx + gr.dx; gr.y = gr.fy - F0.h * c / 2 - 30 * gr.heb - c * 0.1; gr.x = clamp(gr.x, F0.w * c * 0.3, view.cssW - F0.w * c * 0.3); } else { gr.x = gr.fx + gr.dx; gr.y = gr.fy + gr.dy; } vorschau(gr);
  }
  const drehen = (i) => { const ok = handle(TU.DREHEN, i); if (ok) for (const gr of griffe.values()) if (gr.zieht && gr.i === i) tragen(gr); return ok; };
  const inDerHand = () => { for (const gr of griffe.values()) if (gr.zieht) return gr; return null; };
  function fingerAn(id, x, y, touch = true) {
    if (state.autopilot) return; B.schau = [x, y]; const i = stueckBei(x, y, touch ? 28 : 12), hand = inDerHand();
    if (i < 0 && !hand && amDeckel(x, y)) { zumachen(); return; }
    griffe.set(id, { i, fx: x, fy: y, x0: x, y0: y, x, y, dx: 0, dy: 0, touch, zieht: false, kand: null, war: null, ueber: false, heb: 0, zweiter: Boolean(hand) });
  }
  function fingerZug(id, x, y) {
    if (griffe.size || state.phase === "spiel") B.schau = [x, y]; const gr = griffe.get(id); if (!gr || state.phase !== "spiel" || state.endet) return; gr.fx = x; gr.fy = y; if (gr.i < 0) return;
    if (!gr.zieht) {
      if (Math.hypot(x - gr.x0, y - gr.y0) < (gr.touch ? 7 : 4)) return; const q = state.S.auto.stuecke[gr.i], s = B.st[gr.i]; if (!q || q.ab > 0 || griffVon(gr.i)) { gr.i = -1; return; }
      if (q.drin && !handle(TU.NEHMEN, gr.i)) return; gr.zieht = true; gr.heb = gr.touch ? 1 : 0; const c = B.O.c, F0 = kern.FORM[q.f][q.r], k = q.drin ? 1 : 1 / Math.max(0.5, s.g); gr.dx = clamp((s.x - gr.x0) * k, -F0.w * c / 2, F0.w * c / 2); gr.dy = clamp((s.y - gr.y0) * k, -F0.h * c / 2, F0.h * c / 2); ton("kofferraum.nimm", { hoehe: 1.2 - kern.zellen(q.f) * 0.04 }, 40);
    }
    tragen(gr); if (gr.ax === undefined) { const s = B.st[gr.i]; gr.ax = s.x - gr.x; gr.ay = s.y - gr.y; }
  }
  function fingerAus(id) {
    const gr = griffe.get(id); if (!gr) return; griffe.delete(id); if (state.phase !== "spiel" || state.endet) return;
    if (!gr.zieht) { const hand = inDerHand(); if (gr.zweiter && hand) drehen(hand.i); else if (gr.i >= 0) drehen(gr.i); return; }
    vorschau(gr); if (gr.kand) handle(TU.LEGEN, gr.i + 16 * gr.kand.x + 256 * gr.kand.y); else if (gr.ueber) ton("kofferraum.zurueck", {}, 60);
  }
  // Drehen mit Rad, rechter Taste oder R: das Stück in der Hand, sonst das unter der Maus
  function drehenHier() { if (state.phase !== "spiel" || state.endet) return; const hand = inDerHand(); if (hand) { drehen(hand.i); return; } const i = stueckBei(maus.x, maus.y, 12); if (i >= 0) drehen(i); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    // Der erste Tipp beginnt nur: Was er vorher traf, war noch die Vorführung.
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event), event.pointerType !== "mouse");
  });
  host.addEventListener("mousedown", (event) => { if (event.button === 2 && !event.target.closest("button, a, input")) { [maus.x, maus.y] = ortIm(event); drehenHier(); } });
  window.addEventListener("pointermove", (event) => { const [x, y] = ortIm(event); if (event.pointerType === "mouse") { maus.x = x; maus.y = y; if (canvas && state.phase === "spiel") canvas.style.cursor = inDerHand() ? "grabbing" : stueckBei(x, y, 12) >= 0 ? "grab" : amDeckel(x, y) ? "pointer" : "default"; } fingerZug(event.pointerId, x, y); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => griffe.delete(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("wheel", (event) => { if (state.phase !== "spiel") return; event.preventDefault(); const ms = performance.now(); if (Math.abs(event.deltaY) + Math.abs(event.deltaX) < 2 || ms - radMs < 170) return; radMs = ms; drehenHier(); }, { passive: false });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const zu = event.code === "Space" || event.code === "Enter";
    if (state.phase === "bereit" && !shell.live && zu) { event.preventDefault(); losGehts(); return; }
    if (state.phase !== "spiel") return; if (zu) { event.preventDefault(); zumachen(); } else if (event.code === "KeyR" || event.code === "ArrowRight" || event.code === "ArrowUp") { event.preventDefault(); drehenHier(); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); }
      if (!S.aus) kern.schritt(S); nachSchritt(S); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  const DEMO_SAATEN = [3, 10, 19], DEMO_S = 24, demoDa = (S) => S.nr >= 9 && S.auto.drin === 0;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "koenner", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; B.S = null; B.hinweis = null; B.schild = null; if (S && view.cssW) { const aus = S.aus; bildTakt(S, 0); if (aus && S.grund !== "zeit") B.finale = { t: 3, hup: 9 }; } }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    const S = lauf(); if (S && !state.stumm && view.cssW) { bildTakt(S, dt); for (const s of B.st) if (s.kind > 0) s.kind -= dt * 1.1; }
    teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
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
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachSchritt(state.S); }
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
    promptEl = shell.el("p", "cm-prompt kfr-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh das Gepäck in den Kofferraum, antippen dreht es. Randvoll zählt am meisten – aber die Schlange darf nicht bis aufs Gleis reichen.";
  // Woran es lag: dasselbe Auto, das man im Bild auf dem Gleis stehen sieht.
  const GRUND = { zeit: "", winzling: "Ein Winzling blieb auf dem Gleis stehen", klein: "Ein Kleinwagen blieb auf dem Gleis stehen", stadt: "Ein Stadtauto blieb auf dem Gleis stehen", kombi: "Ein Kombi blieb auf dem Gleis stehen", oldtimer: "Ein Oldtimer blieb auf dem Gleis stehen", cabrio: "Ein Cabrio blieb auf dem Gleis stehen", radkasten: "Ein Geländewagen blieb auf dem Gleis stehen", camper: "Ein Camper blieb auf dem Gleis stehen", bus: "Ein Familienbus blieb auf dem Gleis stehen", reisecar: "Ein Reisecar blieb auf dem Gleis stehen", ersatzrad: "Ein Auto mit Ersatzrad blieb auf dem Gleis stehen", katze: "Ein Auto mit Katze blieb auf dem Gleis stehen" };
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
      rechnung: S.teile.voll && S.teile.halb ? [{ was: "Randvolle Kofferräume", mal: `${S.voll}×`, punkte: S.teile.voll }, { was: "Die übrigen", mal: `${S.weg - S.voll}×`, punkte: S.teile.halb }] : null,
      detail: [GRUND[state.grund], `${S.weg} ${S.weg === 1 ? "Auto" : "Autos"}, ${S.voll} randvoll`, `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Kofferraum", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "carTrunk", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "carTrunk", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; while (l.length < n) { l.push(`${S.auto.art.n}: ${S.auto.stuecke.map((q) => `${q.f}/${q.lx},${q.ly}/${q.r}`).join(" ")}`); kern.vorfahren(S); } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKofferraum = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, griffe, B, L, FERIEN, MAL, DING, dingBild, kern, stelle, auslegen, autoNeu, mitteVon, stueckBei, amDeckel, zuBild, zuWelt, anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
