/*
 * lasso.js – Lasso
 * ---------------------------------------------------------------------------
 * Mit dem Finger ein Seil um die Herde ziehen. Kreuzt es sich (oder lässt man
 * nahe am Anfang los), zieht sich die Schlinge zu, und wer drin ist, gehört
 * einem. Punkte: der Wert aller Tiere mal ihre Zahl – Schaf und Kalb 1, Kuh 2,
 * Pferd 3, das goldene Pferd 10. Fünf Schafe auf einmal sind also 25.
 *
 * Verloren wird nur gegen die Stiere: Schliesst sich die Schlinge um einen,
 * ist es sofort aus, auch beim Loslassen nahe am Anfang. Es werden immer mehr,
 * ohne Ende, und je länger es dauert, desto öfter scharrt einer kurz und
 * sprintet los: irgendwohin, später gern mitten in die Schlinge, die gerade
 * entsteht. Wer zu lange nichts fängt, den nimmt einer selbst aufs Korn: Er
 * trabt vor den Reiter und scharrt; ein Fang vertreibt ihn, sonst stösst er zu.
 * Das Seil ist SEIL lang; wird es länger, rutscht der Anfang nach (die Ringe
 * am Sattel zeigen, wie viel noch da ist).
 *
 * Was sonst dazukommt: ein Hund, der eine Herde zusammentreibt, das goldene
 * Pferd, die Stampede quer durchs Bild. Alle 21 s zieht ein Staubwall durch
 * und bringt die nächste Gegend: Prärie, Canyon (Felsen), Furt (im Wasser sind
 * alle langsam), Gewitter (Blitze jagen die Tiere auseinander), ein Lager am
 * Morgen (in der Mitte das Feuer) – und dann von vorn. Dunkel wird es nie.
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

    // Die Eingabe: a, b der Finger in der Welt mal 16, c = 1, solange er
    // aufliegt. Sie gilt je zwei Schritte.
    // Die Weide: x 0 (links) bis B, y 0 (Horizont) bis H (vorn beim Reiter).
    const K = {
      TAKT_MS, EIN, B: 10, H: 11, FEIN: 16,
      SEIL: 21,            // so lang ist das Seil; darüber rutscht der Anfang nach
      NAH: 1.1,            // loslassen so nah am Anfang schliesst auch
      GUETE: 0.3,          // so weit neben dem Seil zählt ein Tier noch
      STIER: 0.1,          // so tief drin steht ein Stier, der zählt: Es genügt, dass seine Mitte drin ist
      VORN: { x: 3.8, y: 9.9 }, // hier stellt sich der Stier vor den Reiter
      GEGEND_S: 21, WAND_S: 1.8,
    };
    // Prärie, Canyon, Furt, Gewitter, Lager am Morgen – dann von vorn, nur wilder.
    const GEGENDEN = ["praerie", "canyon", "furt", "gewitter", "lager"];
    // wert: was es zählt; geh, renn: Einheiten je Sekunde; r: halbe Breite;
    // mitte: so hoch über den Füssen liegt, was in der Schlinge sein muss
    const ART = {
      schaf: { wert: 1, geh: 0.55, renn: 2.5, r: 0.36, mitte: 0.2, scheu: 0.8 },
      kalb: { wert: 1, geh: 0.8, renn: 2.7, r: 0.3, mitte: 0.18, scheu: 0.7 },
      kuh: { wert: 2, geh: 0.6, renn: 2.4, r: 0.5, mitte: 0.27, scheu: 0.6 },
      pferd: { wert: 3, geh: 1.0, renn: 3.9, r: 0.5, mitte: 0.32, scheu: 1.1 },
      gold: { wert: 10, geh: 2.7, renn: 4.4, r: 0.5, mitte: 0.32, scheu: 0.9 },
      stier: { wert: 0, geh: 0.75, renn: 8.5, r: 0.62, mitte: 0.36, scheu: 0 },
    };
    const FELSEN = {
      canyon: [{ x: 2.4, y: 3.1, r: 0.85 }, { x: 7.5, y: 5.6, r: 1.0 }, { x: 3.3, y: 8.6, r: 0.75 }],
      lager: [{ x: 5.2, y: 5.7, r: 0.8 }],
    };
    const FURT = { von: 4.5, bis: 6.7 };
    // Was mit der Zeit dazukommt (t in Sekunden)
    const stufe = (t, von, bis) => clamp((t - von) / (bis - von), 0, 1);
    const tempo = (t) => 1 + 0.55 * stufe(t, 15, 110) + 0.004 * Math.max(0, t - 110);
    const scheu = (t) => 1.5 * stufe(t, 14, 100);
    const herdenSoll = (t) => 10 + 4 * stufe(t, 8, 60);
    // Die Stiere. Alles steigt stetig, nichts davon hört je auf.
    // Wie viele da sind: der erste nach 9 Sekunden, dann immer schneller mehr
    const stiereSoll = (t) => { const u = t - 9; return u < 0 ? 0 : 1 + Math.floor(u / 19 + u * u / 2600); };
    // Sekunden zwischen zwei Sprints desselben Stiers, und wie lange er vorher scharrt
    const sprintPause = (t) => 1.4 + 190 / (t + 9);
    const ansage = (t) => 0.26 + 0.5 / (1 + t / 45);
    const sprintTempo = (t) => 5 + 2.4 * stufe(t, 12, 110) + 0.006 * Math.max(0, t - 110);
    // Wie oft er dahin rennt, wo gerade eine Schlinge entsteht, und wie oft er einen Haken schlägt
    const zielt = (t) => 0.15 + 0.5 * stufe(t, 15, 100), haken = (t) => 0.75 * stufe(t, 25, 130);
    // So viele Sekunden ohne Fang, dann nimmt einer den Reiter aufs Korn
    const geduld = (t) => 2.5 + 8 / (1 + t / 60);

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], nr: 0,
        geduldBis: Math.round(12 * HZ), jaeger: null, tiere: [], herden: [], naechsteHerde: 0, naechsterStier: 0,
        gegend: 0, wand: 0, wandAb: Math.round(K.GEGEND_S * HZ), // wand: 0, sonst der Schritt, an dem der Staub losging
        // Das Seil: geglättete Punkte (x, y im Wechsel), ihre Länge, und der Finger
        seil: [], lang: 0, zieht: false, fx: 0, fy: 0, mx: 0, my: 0, ftempo: 0, seilAb: 0,
        stampede: null, naechsteStampede: Math.round(47 * HZ), naechsterHund: Math.round(25 * HZ), hund: null,
        naechstesGold: Math.round(33 * HZ), naechsterBlitz: 0,
        zahl: { schaf: 0, kalb: 0, kuh: 0, pferd: 0, gold: 0, faenge: 0, meiste: 0, wert: 0 },
      };
      // Zu Beginn stehen schon zwei kleine Herden da.
      herdeNeu(S, ["schaf", "schaf", "schaf"], { x: 3.1, y: 4.2, rast: 260 });
      herdeNeu(S, ["kuh", "kuh"], { x: 7.0, y: 7.4, rast: 330 });
      herdeNeu(S, ["schaf", "kuh", "schaf"], { x: 12.6, y: 3.4 });
      return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund, mehr = {}) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund, ...mehr }); }

    const zeitVon = (S) => S.tick * DT;
    const wahl = (S, l) => l[Math.min(l.length - 1, Math.floor(S.z() * l.length))];
    // Welche Gegend an der Stelle x gerade gilt: Der Staub zieht von links nach rechts.
    const wandOrt = (S) => (S.wand ? -2 + (S.tick - S.wand) * DT / K.WAND_S * (K.B + 4) : -99);
    const gegendBei = (S, x) => GEGENDEN[(S.gegend + (S.wand && x < wandOrt(S) ? 1 : 0)) % GEGENDEN.length];
    const felsenBei = (S, x) => FELSEN[gegendBei(S, x)] || [];

    // --- Tiere ---------------------------------------------------------------
    function tierNeu(S, art, x, y, o = {}) {
      S.nr += 1;
      const t = { nr: S.nr, art, x, y, px: x, py: y, vx: 0, vy: 0, w: x < K.B / 2 ? 0 : PI, modus: "geht", bis: 0, bleibt: 0, mut: 0, dx: 0, dy: 0, herde: null, mutter: null, ox: 0, oy: 0, weg: 0, pweg: 0, seit: S.tick, ...o };
      S.tiere.push(t); return t;
    }
    // Wohin eine Herde als Nächstes geht: nie auf einen Felsen, nie an den Rand.
    function platzFinden(S, x, y) {
      let zx = 5, zy = 5.5;
      for (let i = 0; i < 9; i += 1) {
        zx = 1.6 + S.z() * (K.B - 3.2); zy = 1.9 + S.z() * (K.H - 3.7);
        if (felsenBei(S, zx).every((f) => laenge(zx - f.x, zy - f.y) > f.r + 1) && laenge(zx - x, zy - y) > 2.2 && S.herden.every((h) => h.raus || laenge(zx - h.zx, zy - h.zy) > 2.7 - i * 0.2)) break;
      }
      return [zx, zy];
    }
    // Eine Herde ist ein Punkt, der von Weideplatz zu Weideplatz geht; die Tiere
    // halten ihren Platz um ihn herum.
    function herdeNeu(S, arten, o = {}) {
      S.nr += 1; const [zx, zy] = platzFinden(S, o.x, o.y), h = { nr: S.nr, x: o.x, y: o.y, zx, zy, rast: S.tick + (o.rast || 0), halte: o.halte ?? 3, eng: 1, raus: false, tempo: 9 };
      let mutter = null; const n = arten.length, start = S.z() * TAU;
      arten.forEach((art, i) => {
        const r = n < 2 ? 0 : 0.55 + 0.17 * n * (i % 2 ? 1 : 0.75), w = start + i * TAU / n + (S.z() - 0.5) * 0.5, ox = cosinus(w) * r * 1.15, oy = sinus(w) * r * 0.85;
        const t = tierNeu(S, art, o.x + ox, o.y + oy, { herde: h, ox, oy }); h.tempo = Math.min(h.tempo, ART[art].geh * 1.25);
        if (art === "kuh") mutter = t; if (art === "kalb") { t.mutter = mutter; }
      });
      S.herden.push(h); return h;
    }
    // Von welchem Rand her etwas kommt: so weit draussen, dass es noch keiner sieht
    function rand(S, weit = 1.5) {
      const w = S.z(); if (w < 0.42) return [-weit, 1.8 + S.z() * (K.H - 3.4)]; if (w < 0.84) return [K.B + weit, 1.8 + S.z() * (K.H - 3.4)];
      return [2 + S.z() * (K.B - 4), 0.6 - weit * 0.75];
    }
    // Was für Herden es hier gibt
    function herdenArt(S, t) {
      const g = GEGENDEN[S.gegend % GEGENDEN.length], w = S.z();
      if (t < 16) return w < 0.5 ? ["schaf", "schaf", "schaf", "schaf"] : w < 0.8 ? ["kuh", "schaf", "kuh"] : ["schaf", "schaf", "kuh", "schaf"];
      if (g === "canyon") return w < 0.4 ? ["pferd", "pferd", "pferd"] : w < 0.7 ? ["kuh", "kalb", "schaf", "schaf"] : ["schaf", "schaf", "schaf", "schaf", "schaf"];
      if (g === "furt") return w < 0.35 ? ["kuh", "kuh", "kuh"] : w < 0.7 ? ["kuh", "kalb", "kalb", "kuh"] : ["pferd", "pferd", "pferd"];
      if (g === "gewitter") return w < 0.4 ? ["schaf", "schaf", "schaf", "schaf", "schaf", "schaf"] : w < 0.75 ? ["kuh", "kalb", "kuh", "kuh"] : ["pferd", "pferd", "pferd"];
      if (g === "lager") return w < 0.4 ? ["schaf", "schaf", "schaf", "kuh", "schaf"] : w < 0.7 ? ["pferd", "pferd", "kuh"] : ["kuh", "kuh", "kalb", "kalb"];
      return w < 0.35 ? ["schaf", "schaf", "schaf", "schaf", "schaf"] : w < 0.7 ? ["kuh", "kalb", "kuh"] : ["pferd", "schaf", "pferd", "schaf"];
    }
    // Wie viele Tiere da sind; wer noch unterwegs hierher ist, zählt ein Viertel.
    const zahm = (S) => S.tiere.reduce((n, t) => n + (t.art === "stier" || t.modus === "rennt" ? 0 : t.x > 0 && t.x < K.B && t.y > 0 ? 1 : 0.25), 0);
    const stiere = (S) => S.tiere.filter((t) => t.art === "stier" && t.modus !== "rennt");

    function nachschub(S) {
      const t = zeitVon(S);
      if (S.tick >= S.naechsteHerde && zahm(S) < herdenSoll(t)) {
        const A = herdenArt(S, t), [x, y] = rand(S, 1.75 + (0.55 + 0.17 * A.length) * 1.15); herdeNeu(S, A, { x, y, halte: 2 + Math.floor(S.z() * 3) }); S.naechsteHerde = S.tick + Math.round((0.4 + 0.4 * S.z()) * HZ);
      }
      if (S.tick >= S.naechsterStier && stiere(S).length < stiereSoll(t)) {
        const [x, y] = rand(S, 1.8); const b = tierNeu(S, "stier", x, y, { bleibt: S.tick + Math.round((15 + 7 * S.z()) * HZ) }); stierZiel(S, b); sprintBald(S, b); S.naechsterStier = S.tick + Math.round((0.7 + 1.7 / (1 + t / 40)) * HZ); S.ereignis.push({ art: "stier", x, y });
      }
      if (S.tick >= S.naechstesGold && !S.wand) {
        S.naechstesGold = S.tick + Math.round((26 + 8 * S.z()) * HZ); const links = S.z() < 0.5, y = 2.6 + S.z() * 5.6;
        const p = tierNeu(S, "gold", links ? -1.6 : K.B + 1.6, y, { modus: "gold", dx: links ? 1 : -1, dy: 0, oy: y, ox: S.z() * TAU }); S.ereignis.push({ art: "gold", x: p.x, y });
      }
      if (S.tick >= S.naechsterHund && !S.hund) {
        S.naechsterHund = S.tick + Math.round((30 + 6 * S.z()) * HZ);
        const h = S.herden.filter((q) => !q.raus && q.x > 1 && q.x < K.B - 1).map((q) => ({ q, n: S.tiere.filter((x) => x.herde === q).length })).sort((a, b) => b.n - a.n || a.q.nr - b.q.nr)[0];
        if (h && h.n > 1) { const links = h.q.x < K.B / 2; S.hund = { x: links ? -1.4 : K.B + 1.4, y: h.q.y, px: 0, py: 0, herde: h.q, bis: S.tick + Math.round(7.5 * HZ), w: links ? PI : 0, weg: 0 }; S.hund.px = S.hund.x; S.hund.py = S.hund.y; S.ereignis.push({ art: "hund", x: S.hund.x, y: S.hund.y }); }
        else S.naechsterHund = S.tick + 90;
      }
      // Die Stampede: erst grollt es und staubt am Rand, dann kommen sie.
      if (!S.stampede && S.tick >= S.naechsteStampede && !S.wand) {
        S.stampede = { links: S.z() < 0.5, y: 3.4 + S.z() * 4.4, ab: S.tick, los: S.tick + Math.round(1.7 * HZ), n: 0 }; S.naechsteStampede = S.tick + Math.round((31 + 6 * S.z()) * HZ);
        S.ereignis.push({ art: "grollen", links: S.stampede.links, y: S.stampede.y });
      }
      const m = S.stampede;
      if (m && S.tick >= m.los) {
        const n = 10 + Math.floor(3 * stufe(t, 60, 150)), v = 4.1 * (0.85 + 0.15 * tempo(t)), r = m.links ? 1 : -1, stierBei = [4 + Math.floor(S.z() * 2), t > 80 ? 8 : -1];
        for (let i = 0; i < n; i += 1) {
          const stier = stierBei.includes(i), art = stier ? "stier" : i % 4 === 3 ? "pferd" : i % 5 === 4 ? "kalb" : "kuh", reihe = i % 3;
          tierNeu(S, art, (m.links ? -1.5 : K.B + 1.5) - r * (Math.floor(i / 3) * 1.25 + S.z() * 0.5), clamp(m.y + (reihe - 1) * 0.85 + (S.z() - 0.5) * 0.35, 1.2, K.H - 1), { modus: "rennt", dx: r * v, dy: 0 });
        }
        S.stampede = null; S.ereignis.push({ art: "stampede", links: m.links, y: m.y });
      }
      // Gewitter: Ein Blitz schlägt ein, und alles rennt von dort weg.
      if (GEGENDEN[S.gegend % GEGENDEN.length] === "gewitter" && !S.wand) {
        if (!S.naechsterBlitz) S.naechsterBlitz = S.tick + Math.round(3.5 * HZ);
        if (S.tick >= S.naechsterBlitz) {
          S.naechsterBlitz = S.tick + Math.round((5.2 + 2 * S.z()) * HZ); const x = 1.5 + S.z() * 7, y = 1.6 + S.z() * 5; S.ereignis.push({ art: "blitz", x, y });
          for (const q of S.tiere) if (q.modus === "geht" && q.art !== "stier" && laenge(q.x - x, q.y - y) < 4.2) fliehen(S, q, x, y, 0.8);
        }
      } else S.naechsterBlitz = 0;
    }
    function stierZiel(S, b) {
      if (S.tick > b.bleibt) { b.zx = b.x < K.B / 2 ? -3 : K.B + 3; b.zy = b.y; b.rast = 0; return; }
      const h = S.herden.filter((q) => !q.raus); let zx, zy;
      if (h.length && S.z() < 0.62) { const q = wahl(S, h); zx = clamp(q.zx + (S.z() - 0.5) * 1.8, 1, K.B - 1); zy = clamp(q.zy + (S.z() - 0.5) * 1.8, 1.4, K.H - 1.2); } else [zx, zy] = platzFinden(S, b.x, b.y);
      b.zx = zx; b.zy = zy; b.rast = 0;
    }
    // Ein Tier erschrickt: ein Satz geradeaus weg von (x, y), danach zurück zur Herde.
    function fliehen(S, t, x, y, s) {
      const d = laenge(t.x - x, t.y - y) || 1, v = ART[t.art].renn * (0.8 + 0.2 * tempo(zeitVon(S)));
      t.modus = "flieht"; t.dx = (t.x - x) / d * v; t.dy = (t.y - y) / d * v; t.bis = S.tick + Math.round(s * HZ); t.mut = S.tick + Math.round((s + 1.3) * HZ);
    }

    function tiereTakt(S) {
      const t = zeitVon(S), tp = tempo(t), weitScheu = scheu(t);
      for (const h of S.herden) {
        const n = S.tiere.some((q) => q.herde === h); if (!n) { h.tot = true; continue; }
        const zieht = S.hund?.herde === h && S.hund.da; h.eng += ((zieht ? 0.55 : 1) - h.eng) * 0.03;
        if (zieht || h.rast > S.tick) continue;
        const dx = h.zx - h.x, dy = h.zy - h.y, d = laenge(dx, dy), rein = !h.raus && (h.x < 0.6 || h.x > K.B - 0.6 || h.y < 0.9), v = h.tempo * tp * (rein ? 3 : 1) * (gegendBei(S, h.x) === "furt" && h.y > FURT.von && h.y < FURT.bis ? 0.6 : 1) * DT;
        if (d < 0.12) {
          if (h.raus) { h.x += 0; continue; }
          h.halte -= 1; h.rast = S.tick + Math.round((1.3 + 1.6 * S.z()) / tp * HZ);
          if (h.halte <= 0) { h.raus = true; h.zx = h.x < K.B / 2 ? -4 : K.B + 4; h.zy = clamp(h.y + (S.z() - 0.5) * 2, 1.4, K.H - 1.4); } else [h.zx, h.zy] = platzFinden(S, h.x, h.y);
        } else { h.x += dx / d * Math.min(v, d); h.y += dy / d * Math.min(v, d); }
      }
      S.herden = S.herden.filter((h) => !h.tot);
      for (const q of S.tiere) {
        q.px = q.x; q.py = q.y; q.pweg = q.weg; const A = ART[q.art], gg = gegendBei(S, q.x), nass = gg === "furt" && q.y > FURT.von && q.y < FURT.bis; q.nass = nass; let sx = 0, sy = 0, traege = 0.12;
        // Erschrecken: Der Finger kommt mit dem Seil nahe.
        if (q.modus === "geht" && q.art !== "stier" && weitScheu > 0.2 && S.zieht && S.ftempo > 3 && q.mut < S.tick && S.hund?.herde !== q.herde && laenge(q.x - S.fx, q.y - A.mitte - S.fy) < weitScheu * A.scheu) { fliehen(S, q, S.fx, S.fy + A.mitte, 0.55); S.ereignis.push({ art: "schreck", x: q.x, y: q.y, tier: q.art }); }
        if (q.art === "stier" && q.modus === "geht") {
          if (t > 11 && S.tick >= q.sprint && S.tick < q.bleibt && q.x > 0.7 && q.x < K.B - 0.7 && q.y > 1.2) { q.modus = "scharrt"; q.bis = S.tick + Math.round(ansage(t) * HZ); q.haken = t > 90 ? 2 : 1; sprintZiel(S, q, t, false); S.ereignis.push({ art: "scharrt", x: q.x, y: q.y }); }
          else if (q.rast > S.tick) { /* steht */ } else {
            const dx = q.zx - q.x, dy = q.zy - q.y, d = laenge(dx, dy);
            if (d < 0.25) { q.rast = S.tick + Math.round((0.7 + 1.1 * S.z()) * HZ); const r = q.rast; stierZiel(S, q); q.rast = r; } else { const v = A.geh * (0.7 + 0.5 * tp) * (S.tick > q.bleibt ? 1.9 : 1); sx = dx / d * v; sy = dy / d * v; }
          }
        } else if (q.modus === "jagt") {
          // Er trabt vor den Reiter; dort scharrt er.
          const dx = K.VORN.x - q.x, dy = K.VORN.y - q.y, d = laenge(dx, dy);
          if (d < 0.3) { q.modus = "scharrt"; q.zielt = true; q.bis = S.tick + Math.round((0.75 + 0.9 / (1 + t / 45)) * HZ); q.dx = -0.4; q.dy = 1; S.ereignis.push({ art: "droht", x: q.x, y: q.y }); } else { const v = 3.6 + 1.2 * tp; sx = dx / d * v; sy = dy / d * v; traege = 0.2; }
        } else if (q.modus === "scharrt") {
          if (S.tick >= q.bis) { if (q.zielt) { ende(S, "hoerner", { x: q.x, y: q.y, nr: q.nr }); return; } q.modus = "stoss"; q.bis = S.tick + q.weit; S.ereignis.push({ art: "stoss", x: q.x, y: q.y }); }
        } else if (q.modus === "stoss") {
          sx = q.dx; sy = q.dy; traege = 0.3;
          for (const o of S.tiere) if (o.modus === "geht" && o.art !== "stier" && laenge(o.x - q.x, o.y - q.y) < 1.3) fliehen(S, o, q.x, q.y, 0.5);
          if (S.tick >= q.bis || (q.x < 0.5 && q.dx < 0) || (q.x > K.B - 0.5 && q.dx > 0) || (q.y < 1.1 && q.dy < 0) || (q.y > K.H - 0.5 && q.dy > 0)) {
            // Manchmal schlägt er gleich noch einen Haken, ohne neu zu scharren.
            if (q.haken > 0 && S.z() < haken(t)) { q.haken -= 1; sprintZiel(S, q, t, true); q.bis = S.tick + q.weit; S.ereignis.push({ art: "haken", x: q.x, y: q.y }); }
            else { q.modus = "geht"; q.rast = S.tick + Math.round((0.5 + 0.7 * S.z()) * HZ); q.zx = q.x; q.zy = q.y; sprintBald(S, q); }
          }
        } else if (q.modus === "rennt") { sx = q.dx; sy = q.dy; traege = 1; } else if (q.modus === "gold") {
          const v = A.geh * (0.8 + 0.2 * tp); sx = q.dx * v; sy = cosinus(q.x * 0.9 * q.dx + q.ox) * 1.1;
          if (S.zieht && S.ftempo > 3 && q.mut < S.tick && laenge(q.x - S.fx, q.y - S.fy) < 0.7) { q.mut = S.tick + 90; q.eile = S.tick + 40; }
          if (q.eile > S.tick) sx *= 1.6;
        } else if (q.modus === "flieht") {
          sx = q.dx; sy = q.dy; traege = 0.25; if (S.tick >= q.bis) q.modus = "geht";
        } else if (q.art !== "stier") {
          let zx = q.x, zy = q.y; if (q.mutter && S.tiere.includes(q.mutter)) { zx = q.mutter.x - (q.mutter.vx > 0 ? 0.7 : -0.7); zy = q.mutter.y + 0.3; } else if (q.herde) { zx = q.herde.x + q.ox * q.herde.eng; zy = q.herde.y + q.oy * q.herde.eng; }
          const dx = zx - q.x, dy = zy - q.y, d = laenge(dx, dy);
          if (d > 0.18) { const v = Math.min(A.renn * 0.8, A.geh * tp * (0.35 + 1.6 * d)); sx = dx / d * v; sy = dy / d * v; }
        }
        if (nass && q.modus !== "gold") { const b = q.modus === "rennt" ? 0.8 : 0.6; sx *= b; sy *= b; }
        q.vx += (sx - q.vx) * traege; q.vy += (sy - q.vy) * traege;
        q.x += q.vx * DT; q.y += q.vy * DT; const v = laenge(q.vx, q.vy); q.weg += v * DT;
        for (const f of felsenBei(S, q.x)) { const dx = q.x - f.x, dy = q.y - f.y, d = laenge(dx, dy) || 1, soll = f.r + A.r * 0.8; if (d < soll) { q.x = f.x + dx / d * soll; q.y = f.y + dy / d * soll; } }
        // Drinnen bleiben, wer nur erschrickt; wer erst hereinkommt, geht nicht wieder hinaus
        if (q.modus === "flieht" || (q.art === "stier" && q.modus !== "rennt" && q.bleibt > S.tick && S.tick - q.seit > 300)) { if (q.x < 0.3) q.x = Math.max(q.x, Math.min(q.px, 0.3)); else if (q.x > K.B - 0.3) q.x = Math.min(q.x, Math.max(q.px, K.B - 0.3)); }
        if (q.modus !== "rennt") q.y = clamp(q.y, -1.2, K.H - 0.25); if (q.modus === "flieht" && q.y < 0.7) q.y = Math.max(q.y, Math.min(q.py, 0.7));
      }
      // Sie stehen nicht ineinander.
      const T = S.tiere;
      for (let i = 0; i < T.length; i += 1) for (let j = i + 1; j < T.length; j += 1) {
        const a = T[i], b = T[j], dx = b.x - a.x, dy = (b.y - a.y) * 1.5, soll = (ART[a.art].r + ART[b.art].r) * 0.86; if (dx > soll || dx < -soll || dy > soll || dy < -soll) continue;
        const d = laenge(dx, dy) || 0.01; if (d >= soll) continue; const k = (soll - d) * 0.09 / d; a.x -= dx * k; a.y -= dy * k * 0.6; b.x += dx * k; b.y += dy * k * 0.6;
      }
      for (let i = T.length - 1; i >= 0; i -= 1) {
        const q = T[i], alt = S.tick - q.seit > 400; let weg = false;
        if (q.modus === "rennt" || q.modus === "gold") weg = q.dx > 0 ? q.x > K.B + 1.8 : q.x < -1.8; else if (q.art === "stier") weg = q.bleibt < S.tick && (q.x < -1.7 || q.x > K.B + 1.7); else weg = (q.herde?.raus && (q.x < -1.7 || q.x > K.B + 1.7)) || (alt && (q.x < -4 || q.x > K.B + 4));
        if (weg) T.splice(i, 1);
      }
      hundTakt(S);
    }
    // --- Die Stiere ----------------------------------------------------------
    const sprintBald = (S, b) => { b.sprint = S.tick + Math.round(sprintPause(zeitVon(S)) * (0.55 + 0.9 * S.z()) * HZ); };
    // Wohin ein Sprint geht: irgendwohin auf der Weide, oder mitten in die Schlinge,
    // die gerade entsteht. Danach richtet er sich, bevor er scharrt.
    function sprintZiel(S, b, t, kurz) {
      const L = S.seil, v = sprintTempo(t); let zx = b.x, zy = b.y, d = 0;
      if (S.lang > 2 && S.z() < zielt(t)) { let mx = 0, my = 0; for (let i = 0; i < L.length; i += 2) { mx += L[i]; my += L[i + 1]; } zx = mx / (L.length / 2); zy = my / (L.length / 2) + ART.stier.mitte; d = laenge(zx - b.x, zy - b.y); if (d > 5) d = 0; }
      for (let i = 0; i < 8 && d < 0.8; i += 1) { const w = S.z() * TAU, l = (kurz ? 1.1 : 1.6) + 1.7 * S.z(); zx = clamp(b.x + cosinus(w) * l, 0.8, K.B - 0.8); zy = clamp(b.y + sinus(w) * l * 0.8, 1.5, K.H - 0.9); d = laenge(zx - b.x, zy - b.y); }
      if (d < 0.1) { zx = K.B / 2; zy = K.H / 2; d = laenge(zx - b.x, zy - b.y) || 1; }
      b.dx = (zx - b.x) / d * v; b.dy = (zy - b.y) / d * v; b.weit = Math.max(8, Math.round(d / v * HZ));
    }
    // Wer lange nichts fängt, den nimmt der nächste Stier aufs Korn.
    function jagdTakt(S) {
      if (S.jaeger && (!S.tiere.includes(S.jaeger) || (S.jaeger.modus !== "jagt" && !S.jaeger.zielt))) S.jaeger = null;
      if (S.jaeger || S.tick < S.geduldBis) return;
      let best = null, nah = 1e9; for (const b of S.tiere) if (b.art === "stier" && b.modus === "geht" && b.x > -0.5 && b.x < K.B + 0.5) { const d = laenge(b.x - K.VORN.x, b.y - K.VORN.y); if (d < nah) { nah = d; best = b; } }
      if (!best) { best = tierNeu(S, "stier", -1.7, 7.4, { bleibt: 0 }); sprintBald(S, best); }
      best.bleibt = Math.max(best.bleibt, S.tick + Math.round(14 * HZ)); best.modus = "jagt"; best.zielt = false; S.jaeger = best; S.ereignis.push({ art: "jagt", x: best.x, y: best.y });
    }
    // Ein Fang: Der Stier vor dem Reiter dreht ab.
    function beruhigt(S) {
      S.geduldBis = S.tick + Math.round(geduld(zeitVon(S)) * HZ); const b = S.jaeger; if (!b) return; S.jaeger = null; b.zielt = false; b.modus = "geht"; b.rast = 0; b.zx = clamp(b.x + 2.5 + 2 * S.z(), 1, K.B - 1); b.zy = clamp(b.y - 3 - 2 * S.z(), 1.6, K.H - 1.5); sprintBald(S, b); S.ereignis.push({ art: "kehrt", x: b.x, y: b.y });
    }
    // Der Hund: rennt um eine Herde und hält sie eng beisammen, ein paar Sekunden lang.
    function hundTakt(S) {
      const u = S.hund; if (!u) return; u.px = u.x; u.py = u.y; const h = u.herde, lebt = S.herden.includes(h);
      let zx, zy; if (S.tick < u.bis && lebt) { u.w += 3.1 * DT; zx = h.x + cosinus(u.w) * 1.75; zy = h.y + sinus(u.w) * 1.4; u.da = u.da || laenge(zx - u.x, zy - u.y) < 0.5; } else { u.da = false; u.bis = 0; zx = u.x < K.B / 2 ? -3 : K.B + 3; zy = u.y; }
      const dx = zx - u.x, dy = zy - u.y, d = laenge(dx, dy) || 1, v = Math.min(5.6, d * 8) * DT; u.x += dx / d * Math.min(v, d); u.y += dy / d * Math.min(v, d); u.weg += v;
      if (u.x < -1.6 || u.x > K.B + 1.6) { if (!u.bis) S.hund = null; }
    }
    // --- Das Seil ------------------------------------------------------------
    // Wo sich zwei Strecken kreuzen: der Anteil auf der ersten, sonst −1
    function kreuz(ax, ay, bx, by, cx, cy, dx, dy) {
      const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, n = rx * sy - ry * sx; if (n > -1e-9 && n < 1e-9) return -1;
      const t = ((cx - ax) * sy - (cy - ay) * sx) / n, u = ((cx - ax) * ry - (cy - ay) * rx) / n; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
    }
    // Liegt ein Punkt in der Schlinge? Und wie weit ist er vom Seil weg?
    function innen(P, x, y) {
      let drin = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const yi = P[i + 1], yj = P[j + 1]; if ((yi > y) !== (yj > y) && x < (P[j] - P[i]) * (y - yi) / (yj - yi) + P[i]) drin = !drin; }
      return drin;
    }
    function abstand(P, x, y) {
      let best = 1e9; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], ay = P[j + 1], bx = P[i] - ax, by = P[i + 1] - ay, q = bx * bx + by * by, t = q > 0 ? clamp(((x - ax) * bx + (y - ay) * by) / q, 0, 1) : 0, d = laenge(ax + bx * t - x, ay + by * t - y); if (d < best) best = d; }
      return best;
    }
    // Wer wäre drin? Tiere grosszügig, Stiere nur, wenn sie klar drin stehen.
    function drin(S, P) {
      const tiere = [], boese = [];
      for (const q of S.tiere) { const A = ART[q.art], x = q.x, y = q.y - A.mitte, i = innen(P, x, y); if (q.art === "stier") { if (i && abstand(P, x, y) >= K.STIER) boese.push(q); } else if (i || abstand(P, x, y) <= K.GUETE) tiere.push(q); }
      return { tiere, boese };
    }
    function seilWeg(S) { S.seil = []; S.lang = 0; }
    // Die Schlinge ist zu.
    function zuziehen(S, P) {
      const { tiere, boese } = drin(S, P); let mx = 0, my = 0; for (let i = 0; i < P.length; i += 2) { mx += P[i]; my += P[i + 1]; } mx /= P.length / 2; my /= P.length / 2;
      seilWeg(S);
      if (boese.length) { ende(S, "stier", { form: P, x: boese[0].x, y: boese[0].y, nr: boese[0].nr }); return; }
      if (!tiere.length) { S.ereignis.push({ art: "leer", form: P, x: mx, y: my }); return; }
      const n = tiere.length; let wert = 0; for (const q of tiere) { wert += ART[q.art].wert; S.zahl[q.art] += 1; }
      const punkte = wert * n; S.punkte += punkte; S.zahl.faenge += 1; S.zahl.wert += wert; S.zahl.meiste = Math.max(S.zahl.meiste, n);
      S.tiere = S.tiere.filter((q) => !tiere.includes(q)); beruhigt(S);
      S.ereignis.push({ art: "fang", form: P, x: mx, y: my, n, wert, punkte, tiere: tiere.map((q) => ({ art: q.art, x: q.x, y: q.y, vx: q.vx, w: q.w })) });
    }
    // Ein Stück Seil anhängen. Kreuzt es sich, ist die Schlinge zu (true).
    function stueck(S, x, y) {
      const L = S.seil, n = L.length, ax = L[n - 2], ay = L[n - 1], l = laenge(x - ax, y - ay); if (l < 0.02) return false;
      let wo = -1, best = 2; for (let i = 0; i + 5 < n; i += 2) { const t = kreuz(ax, ay, x, y, L[i], L[i + 1], L[i + 2], L[i + 3]); if (t >= 0 && t < best) { best = t; wo = i; } }
      if (wo >= 0) {
        const kx = ax + (x - ax) * best, ky = ay + (y - ay) * best, P = [kx, ky, ...L.slice(wo + 2)]; let um = 0; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) um += laenge(P[i] - P[j], P[i + 1] - P[j + 1]);
        if (um >= 2) { zuziehen(S, P); return true; }
        // Ein Kringel vom Zittern: Er fällt heraus.
        L.length = wo + 2; L.push(kx, ky); laengeNeu(S); return false;
      }
      L.push(x, y); S.lang += l;
      while (S.lang > K.SEIL && L.length > 4) { const w = laenge(L[2] - L[0], L[3] - L[1]), zuviel = S.lang - K.SEIL; if (w <= zuviel) { L.splice(0, 2); S.lang -= w; } else { L[0] += (L[2] - L[0]) * zuviel / w; L[1] += (L[3] - L[1]) * zuviel / w; S.lang = K.SEIL; } }
      return false;
    }
    function laengeNeu(S) { S.lang = 0; const L = S.seil; for (let i = 2; i < L.length; i += 2) S.lang += laenge(L[i] - L[i - 2], L[i + 1] - L[i - 1]); }
    // Die Hand, alle zwei Schritte: Das Seil folgt dem Finger, geglättet.
    function handTakt(S, H) {
      const x = clamp(H.a / K.FEIN, 0, K.B), y = clamp(H.b / K.FEIN, 0, K.H);
      if (H.c && !S.zieht) { S.zieht = true; S.seil = [x, y]; S.lang = 0; S.fx = S.mx = x; S.fy = S.my = y; S.ftempo = 0; S.seilAb = S.tick; S.ereignis.push({ art: "wurf", x, y }); return; }
      if (!H.c) {
        if (!S.zieht) return; S.zieht = false; S.ftempo = 0; const L = S.seil; if (S.lang < 2.4) { seilWeg(S); return; }
        // Losgelassen, bevor sie zu ist: Nahe am eigenen Seil schliesst sie sich trotzdem. Wer sie weiter offen fallen lässt, fängt nichts.
        let wo = -1, best = K.NAH, l = 0; const ex = S.fx, ey = S.fy;
        for (let i = 0; i < L.length; i += 2) { if (i) l += laenge(L[i] - L[i - 2], L[i + 1] - L[i - 1]); if (S.lang - l < 2.4) break; const d = laenge(L[i] - ex, L[i + 1] - ey); if (d < (i ? 0.5 : K.NAH) && d < best) { best = d; wo = i; } }
        if (wo >= 0) { zuziehen(S, [...L.slice(wo), ex, ey]); return; }
        S.ereignis.push({ art: "fallen", form: L.slice() }); seilWeg(S); return;
      }
      const d = laenge(x - S.fx, y - S.fy); S.ftempo += (d / (EIN * DT) - S.ftempo) * 0.5; if (d < 0.09) return;
      if (!S.seil.length) { S.seil = [S.fx, S.fy]; S.mx = S.fx; S.my = S.fy; S.seilAb = S.tick; }
      // Vom letzten Halbpunkt über den letzten Punkt zum neuen Halbpunkt (quadratisch)
      const nx = (S.fx + x) / 2, ny = (S.fy + y) / 2, n = Math.max(1, Math.ceil(laenge(nx - S.mx, ny - S.my) / 0.3)), ax = S.mx, ay = S.my, bx = S.fx, by = S.fy; S.mx = nx; S.my = ny; S.fx = x; S.fy = y;
      for (let i = 1; i <= n; i += 1) { const t = i / n, u = 1 - t; if (stueck(S, u * u * ax + 2 * u * t * bx + t * t * nx, u * u * ay + 2 * u * t * by + t * t * ny)) { S.fx = x; S.fy = y; S.mx = x; S.my = y; return; } }
      // Das letzte Stück bis zum Finger: Kreuzt es sich schon, ist sie zu.
      const L = S.seil, m = L.length; for (let i = 0; i + 5 < m; i += 2) if (kreuz(nx, ny, x, y, L[i], L[i + 1], L[i + 2], L[i + 3]) >= 0) { if (stueck(S, x, y)) { S.mx = x; S.my = y; } else { S.mx = x; S.my = y; } return; }
    }
    function schritt(S, H) {
      if (S.aus) return; S.tick += 1;
      if (S.tick % EIN === 1) { handTakt(S, H); if (S.aus) return; }
      if (S.wand && S.tick - S.wand >= K.WAND_S * HZ) { S.wand = 0; S.gegend += 1; S.wandAb = S.tick + Math.round(K.GEGEND_S * HZ); }
      if (!S.wand && S.tick >= S.wandAb) { S.wand = S.tick; S.ereignis.push({ art: "staub", gegend: (S.gegend + 1) % GEGENDEN.length }); }
      nachschub(S); jagdTakt(S); tiereTakt(S);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => [S.tick, S.punkte, S.geduldBis, S.tiere.length, Math.round(S.lang * 1e6), Math.round(S.tiere.reduce((n, q) => n + q.x * 3 + q.y, 0) * 1e5), S.gegend, S.zahl.faenge];

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch.
    // verzug: Schritte vom Sehen bis zum Tun; fehler: wie weit daneben (Einheiten);
    // hand: Einheiten je Sekunde; voraus: wie gut er das Laufen vorausdenkt;
    // blick: wie oft er einen Stier übersieht; sicher: so weit bleibt er von ihm weg;
    // laune: wie weit er vom besten Ziel abweicht
    const GUETE = {
      neuling: { verzug: 36, fehler: 0.75, hand: 8, voraus: 0.15, blick: 0.25, pause: 44, sicher: 0.2, laune: 0.9 },
      geuebt: { verzug: 21, fehler: 0.36, hand: 14, voraus: 0.55, blick: 0.05, pause: 20, sicher: 0.42, laune: 0.4 },
      koenner: { verzug: 14, fehler: 0.18, hand: 21, voraus: 0.85, blick: 0.012, pause: 10, sicher: 0.5, laune: 0.15 },
      perfekt: { verzug: 3, fehler: 0.04, hand: 27, voraus: 1, blick: 0, pause: 3, sicher: 0.6, laune: 0 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, zug: null, H: { a: 80, b: 128, c: 0 } }; }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const H = P.H, setze = (x, y, c) => { H.a = Math.round(clamp(x, 0, K.B) * K.FEIN); H.b = Math.round(clamp(y, 0, K.H) * K.FEIN); H.c = c; return H; };
      if (P.zug) {
        const Z = P.zug; if (S.tick < Z.ab) { H.c = 0; return H; }
        if (Z.n && (S.zahl.faenge !== Z.faenge || !S.seil.length)) { P.zug = null; P.warte = S.tick + P.pause; H.c = 0; return H; }
        // Unterwegs: Läuft ein Stier hinein, lässt er los – wenn er es rechtzeitig sieht.
        if (!Z.abbruch && !Z.blind && Z.n > 2) for (const b of S.tiere) if (b.art === "stier") { const rest = (1.08 - Z.t) * Z.dauer, x = b.x + b.vx * rest, y = b.y - ART.stier.mitte + b.vy * rest; if (laenge((x - Z.x) / Z.rx, (y - Z.y) / Z.ry) < 1 + P.sicher * 0.3) { Z.abbruch = S.tick + P.verzug; break; } }
        if (Z.abbruch && S.tick >= Z.abbruch) { P.zug = null; P.warte = S.tick + P.pause; H.c = 0; return H; }
        Z.n += 1; Z.t += EIN * DT / Z.dauer; Z.x += Z.vx * EIN * DT; Z.y += Z.vy * EIN * DT; if (Z.t > 1.25) { P.zug = null; P.warte = S.tick + P.pause; H.c = 0; return H; }
        const w = Z.w + Z.s * Z.t * TAU, wackel = 1 + Z.wa * sinus(w * 2 + Z.wb) + 0.07 * (1 - Z.t); return setze(Z.x + cosinus(w) * Z.rx * wackel, Z.y + sinus(w) * Z.ry * wackel, 1);
      }
      H.c = 0; if (S.tick < P.warte) return H;
      // Das beste Ziel: viele Tiere, kein Stier, nicht zu weit
      const vor = (P.verzug * DT + 0.35) * P.voraus, T = S.tiere.map((q) => ({ q, x: q.x + q.vx * vor, y: q.y - ART[q.art].mitte + q.vy * vor })), uebersehen = P.z() < P.blick; let best = null;
      for (const m of T) {
        if (m.q.art === "stier" || m.x < 0.2 || m.x > K.B - 0.2 || m.y < 0.4) continue;
        for (const r of [0.9, 1.4, 1.9, 2.5]) {
          let mx = 0, my = 0, n = 0; for (const o of T) if (o.q.art !== "stier" && laenge(o.x - m.x, o.y - m.y) < r * 0.92) { mx += o.x; my += o.y; n += 1; }
          mx /= n; my /= n; if (mx < 0.3 || mx > K.B - 0.3) continue; let k = 0, wert = 0, vx = 0, vy = 0, weit = 0.4; for (const o of T) if (o.q.art !== "stier") { const d = laenge(o.x - mx, o.y - my); if (d < r) { k += 1; wert += ART[o.q.art].wert; vx += o.q.vx; vy += o.q.vy; if (d > weit) weit = d; } }
          const rr = Math.max(0.75, weit + 0.45); let stier = 9; for (const o of T) if (o.q.art === "stier") { const d = Math.min(laenge(o.x - mx, o.y - my), laenge(o.q.x + o.q.vx * 0.8 - mx, o.q.y - 0.36 + o.q.vy * 0.8 - my)) - rr; if (d < stier) stier = d; }
          if (stier < P.sicher && !uebersehen) continue; const dauer = TAU * rr / P.hand + 0.12, guete = wert * k / (dauer + (P.verzug + P.pause) * DT + 0.15) * (1 - P.laune * P.z()) + n * 0.5; if (!best || guete > best.guete) best = { guete, x: mx, y: my, r: rr, dauer, vx: vx / k, vy: vy / k };
        }
      }
      if (!best) { P.warte = S.tick + 8; return H; }
      const f = () => (P.z() + P.z() - 1) * P.fehler * 1.6;
      P.zug = { ab: S.tick + P.verzug, x: best.x + f(), y: best.y + f(), rx: best.r * (1 + f() * 0.3), ry: best.r * (1 + f() * 0.3), vx: best.vx * P.voraus, vy: best.vy * P.voraus, w: P.z() * TAU, s: P.z() < 0.5 ? 1 : -1, t: 0, dauer: best.dauer, n: 0, faenge: S.zahl.faenge, wa: P.fehler * 0.2, wb: P.z() * TAU, blind: uebersehen, abbruch: 0 };
      return H;
    }

    return { K, DT, HZ, GUETE, ART, GEGENDEN, FELSEN, FURT, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot, innen, abstand, drin, kreuz, herdeNeu, tierNeu, wandOrt, gegendBei, felsenBei, tempo, scheu, stiereSoll, sprintPause, ansage, haken, geduld, sprintZiel, zeitVon };
  })();
  // KERN-ENDE

  const host = document.getElementById("las-stage");
  if (document.body.dataset.page !== "lasso" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("lassoLoop");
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
    ? cloudApi.register({ key: "lernapp.lasso", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  // Schleifen: der Wind über der Weide (beim Lager Grillen, im Gewitter
  // Regen) und das Seil, das durch die Luft surrt.
  let surr = null, luft = null, luftArt = "", surrT = 0;
  const LUFT = { lager: ["lasso.nacht", 0.3], gewitter: ["lasso.regen", 0.35], furt: ["lasso.wind", 0.18] };
  function kulissenAn() { kulissenAus(); surr = klang()?.kulisse?.("lasso.surren") || null; surr?.laut?.(0); kulissen = [surr].filter(Boolean); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); luft?.stop?.(); luft = surr = null; luftArt = ""; kulissen = []; }
  function kulissenTakt(S) {
    if (!S || !kulissen.length) return; const v = S.zieht && !S.aus ? clamp(S.ftempo / 26, 0, 1) : 0; surrT += (v - surrT) * 0.25; surr?.laut?.(surrT * 0.8); surr?.setze?.(0.2 + surrT * 0.7);
    const [id, l] = LUFT[gegendJetzt(S)] || ["lasso.wind", 0.3]; if (id !== luftArt) { luft?.stop?.(); luft = klang()?.kulisse?.(id) || null; luftArt = id; luft?.laut?.(l); luft?.setze?.(l); }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false, unten: 12, links: 0, rechts: 10, reiter: { x: 1.7, y: 13, g: 1.5 }, sonne: { x: 0, y: 60, r: 20 } };
  function buildPlatz() {
    const platz = shell.el("div", "las-platz"); feld = shell.el("div", "las-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "las-canvas"; g = canvas.getContext("2d", { alpha: false }); }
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
  // Der Ausschnitt der Welt: überall die ganze Weide, darüber ein Streifen
  // Himmel, darunter (oder links daneben) der Reiter.
  function planen() {
    const hoch = view.cssH - view.oben; view.s = Math.min(view.cssW / 10.5, hoch / (K.H + 1.75)); view.ox = (view.cssW - K.B * view.s) / 2;
    const frei = hoch - K.H * view.s; view.oy = view.oben + clamp(frei * 0.62, 1.5 * view.s, 4.4 * view.s); view.unten = (view.cssH - view.oy) / view.s;
    view.links = -view.ox / view.s; view.rechts = (view.cssW - view.ox) / view.s;
    // Wo der Reiter steht (Füsse seines Pferds) und wie gross er ist
    const neben = view.links < -3.4; view.reiter = neben ? { x: -2.1, y: K.H - 0.25, g: 1.45 } : { x: 1.75, y: view.unten + 0.75, g: 1.55 };
    // Die Sonne steht hoch und bleibt dort.
    const r = clamp(view.oy * 0.16, 15, 30); view.sonne = { x: neben ? view.cssW * 0.665 : view.ox + view.s * 8.8, r, y: Math.max(r + 6, view.oben * (view.quer ? 0.42 : 1) + r * (view.quer ? 0.2 : 1.05)) };
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Die Gegenden als ganze Bilder (Himmel durchsichtig). Gemalt wird in kleinen
  // Stücken, die nächste Gegend schon lange, bevor der Staub kommt.
  const LAND = new Map(); let maler = null;
  function landBauen(name) { const c = leinwand(canvas.width, canvas.height), q = c.getContext("2d"); q.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); return { name, c, schritte: landMalen(name, q) }; }
  function land(name) {
    if (LAND.has(name)) return LAND.get(name);
    if (maler?.name !== name) maler = landBauen(name); while (!maler.schritte.next().done) { /* ganz */ }
    LAND.set(name, maler.c); maler = null; return LAND.get(name);
  }
  function landTakt() {
    const S = lauf(); if (!S || state.stumm) return; const G = kern.GEGENDEN, jetzt = G[S.gegend % G.length], bald = G[(S.gegend + 1) % G.length];
    for (const k of LAND.keys()) if (k !== jetzt && k !== bald) LAND.delete(k);
    if (LAND.has(bald) || S.tick % 6) return;
    if (maler?.name !== bald) maler = landBauen(bald); else if (maler.schritte.next().done) { LAND.set(bald, maler.c); maler = null; }
  }
  function vormalen() { LAND.clear(); maler = null; FIGUR.clear(); const S = lauf(); land(kern.GEGENDEN[(S?.gegend || 0) % kern.GEGENDEN.length]); }

  // ---------------------------------------------------------------------------
  // Die Gegenden
  // ---------------------------------------------------------------------------
  // himmel: oben, Mitte, Horizont. boden: hinten, Mitte, vorn.
  const LANDART = {
    praerie: { himmel: ["#5fb0d8", "#a9d6e2", "#f6e7bd"], boden: ["#e3bf6a", "#cfa04a", "#a77a35"], halm: ["#f0d58a", "#8d6a2c", "#c98f3b"], ferne: ["#a9b7b4", "#c7a96b"], staub: "#e2c07a" },
    canyon: { himmel: ["#4a9fcf", "#9fd0dc", "#ffdcb0"], boden: ["#e08a55", "#c76a3e", "#97462b"], halm: ["#f0a670", "#7d3520", "#6f7a45"], ferne: ["#b98088", "#c25f3d"], staub: "#d98a5a" },
    furt: { himmel: ["#58acd6", "#b4dde0", "#f4efce"], boden: ["#a9bd62", "#86a549", "#5c7f38"], halm: ["#c9d680", "#4c6d2d", "#e8d9a0"], ferne: ["#8fb0a8", "#6f9456"], staub: "#cdbb86" },
    gewitter: { himmel: ["#66778c", "#9aa6ae", "#e3dab4"], boden: ["#a9ab6c", "#8b935b", "#677149"], halm: ["#c3c388", "#525d3b", "#9c9760"], ferne: ["#7d8893", "#7f865c"], staub: "#a59c7c" },
    lager: { himmel: ["#79b7dd", "#cfe2e2", "#ffdfb4"], boden: ["#cfc68c", "#aeb069", "#7f8d4e"], halm: ["#e4dda2", "#6d7a3c", "#c9a25c"], ferne: ["#b3b2c6", "#a3ad86"], staub: "#d3c89c" },
  };
  const misch = (a, b, t) => { const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t)).join(",")})`; };
  const saatZahl = (saat) => kern.wuerfel(saat);
  function kurve(q, P, zu = true) {
    const n = P.length; q.beginPath(); if (zu) { q.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2); for (let i = 0; i < n; i += 1) { const b = P[(i + 1) % n]; q.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + b[0]) / 2, (P[i][1] + b[1]) / 2); } q.closePath(); return; }
    q.moveTo(P[0][0], P[0][1]); for (let i = 1; i < n - 1; i += 1) q.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); q.lineTo(P[n - 1][0], P[n - 1][1]);
  }
  const fleck = (q, x, y, rx, ry, farbe, w = 0) => { q.fillStyle = farbe; q.beginPath(); q.ellipse(x, y, Math.abs(rx), Math.abs(ry), w, 0, TAU); q.fill(); };

  function* landMalen(name, q) {
    const A = LANDART[name], z = saatZahl(name.length * 977 + 11), { cssW: w, cssH: h, s, oy } = view, X = (x) => view.ox + x * s, Y = (y) => oy + y * s, zz = (a, b) => a + z() * (b - a);
    // Wie hoch die Ferne ragt: Im Querformat ist wenig Himmel da, und die Sonne muss man sehen.
    const bg = Math.min(s, (oy - view.oben * 0.5) / 3.6);
    // Die Ferne: Berge und Hügel am Horizont
    if (name === "canyon") {
      for (const [tief, farbe, hell, hoch] of [[0, "#b98088", "#cf9a95", 1.5], [1, "#b9583a", "#d9784f", 1.05]]) {
        let x = -zz(0, 60); while (x < w) { const b = s * zz(1.6, 3.6), k = bg * hoch * zz(0.55, 1.1), o = oy + 3; q.fillStyle = farbe; q.beginPath(); q.moveTo(x - b * 0.12, o); q.lineTo(x + b * 0.06, o - k * 0.55); q.lineTo(x + b * 0.1, o - k); q.lineTo(x + b * 0.9, o - k * 0.97); q.lineTo(x + b * 0.95, o - k * 0.5); q.lineTo(x + b * 1.14, o); q.fill(); q.fillStyle = hell; q.globalAlpha = 0.55; for (let i = 1; i < 4; i += 1) q.fillRect(x + b * 0.1, o - k * (1 - i * 0.2), b * 0.8, Math.max(1, k * 0.045)); q.fillRect(x + b * 0.1, o - k, b * 0.8, Math.max(1.5, k * 0.05)); q.globalAlpha = 1; x += b * zz(0.8, 1.7) + (tief ? 30 : 0); }
      }
    } else {
      const zug = (farbe, hoch, rau, ab) => { q.fillStyle = farbe; q.beginPath(); q.moveTo(-5, oy + 6); let y = hoch; for (let x = -5; x <= w + 12; x += 12) { y = hoch * (0.62 + 0.38 * Math.sin(x * rau + ab) + 0.16 * Math.sin(x * rau * 2.7 + ab * 2)); q.lineTo(x, oy + 2 - y); } q.lineTo(w + 12, oy + 6); q.fill(); };
      zug(A.ferne[0], bg * 1.05, 0.011, 1.2); zug(misch(A.ferne[0], A.ferne[1], 0.55), bg * 0.62, 0.017, 3.3); zug(A.ferne[1], bg * 0.34, 0.023, 5);
    }
    yield;
    // Der Boden
    const b = q.createLinearGradient(0, oy, 0, h); b.addColorStop(0, A.boden[0]); b.addColorStop(0.42, A.boden[1]); b.addColorStop(1, A.boden[2]); q.fillStyle = b; q.fillRect(0, oy, w, h - oy);
    // Weiche Flecken: das Gelände wellt sich
    for (let i = 0; i < 26; i += 1) { const y = zz(0.2, view.unten), g = 0.35 + y / K.H; q.globalAlpha = 0.12; fleck(q, zz(0, w), Y(y), s * zz(1, 2.8) * g, s * zz(0.2, 0.5) * g, i % 2 ? A.boden[2] : A.halm[0]); } q.globalAlpha = 1;
    yield;
    if (name === "furt") {
      const F = kern.FURT, ufer = (y, k) => { const P = []; for (let x = -20; x <= w + 20; x += 24) P.push([x, Y(y) + Math.sin(x * 0.021 + k) * s * 0.14 + Math.sin(x * 0.05 + k * 2) * s * 0.06]); return P; };
      const band = (a, c, farbe) => { const o = ufer(a, 1), u = ufer(c, 2.4).reverse(); q.fillStyle = farbe; q.beginPath(); [...o, ...u].forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.fill(); };
      band(F.von - 0.42, F.bis + 0.42, "#d6c48a"); band(F.von - 0.2, F.bis + 0.22, "#b79f68"); const v = q.createLinearGradient(0, Y(F.von), 0, Y(F.bis)); v.addColorStop(0, "#8fcbd0"); v.addColorStop(0.35, "#5aa9ba"); v.addColorStop(1, "#3c8aa3"); band(F.von, F.bis, v);
      for (let i = 0; i < 46; i += 1) { const x = zz(0, w), y = Y(zz(F.von + 0.25, F.bis - 0.2)); q.globalAlpha = 0.28; q.strokeStyle = i % 3 ? "#d8f1ee" : "#2f7389"; q.lineWidth = 1.3; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + s * 0.25, y - 2, x + s * zz(0.4, 0.9), y); q.stroke(); } q.globalAlpha = 1;
      for (let i = 0; i < 34; i += 1) { const oben = i % 2, x = zz(0, w), y = Y(oben ? F.von - 0.25 : F.bis + 0.3) + zz(-4, 4); fleck(q, x, y, zz(2, 6), zz(1.5, 3.5), i % 3 ? "#a08e63" : "#e7dbaf"); }
      yield;
    }
    // Halme, Steine, Blumen: hinten klein und dicht, vorn grösser
    const viele = Math.round(clamp(w * (h - oy) / 700, 260, 1300)); q.lineCap = "round";
    for (let teil = 0; teil < 4; teil += 1) {
      for (let i = teil; i < viele; i += 4) {
        const y = Math.pow(i / viele, 0.8) * view.unten, x = zz(0, w); if (name === "furt" && y > kern.FURT.von - 0.3 && y < kern.FURT.bis + 0.4) continue;
        const g = s * (0.05 + 0.085 * y / K.H) * zz(0.7, 1.5), py = Y(y); q.strokeStyle = A.halm[z() < 0.45 ? 0 : z() < 0.7 ? 1 : 2]; q.globalAlpha = zz(0.35, 0.8); q.lineWidth = Math.max(0.8, g * 0.2);
        q.beginPath(); for (let k = -1; k <= 1; k += 1) { q.moveTo(x + k * g * 0.2, py); q.quadraticCurveTo(x + k * g * 0.35, py - g * 0.6, x + k * g * 0.75 + g * 0.2, py - g * zz(0.8, 1.3)); } q.stroke();
      }
      yield;
    }
    q.globalAlpha = 1;
    for (let i = 0; i < 46; i += 1) { const y = zz(0.3, view.unten), x = zz(0, w), g = s * (0.03 + 0.05 * y / K.H); if (name === "furt" && y > kern.FURT.von - 0.3 && y < kern.FURT.bis + 0.4) continue; if (name === "canyon" || i % 3 === 0) { fleck(q, x, Y(y) + g * 0.4, g * 1.5, g * 0.5, "rgba(30,15,20,.22)"); fleck(q, x, Y(y), g * 1.2, g * 0.75, name === "canyon" ? "#b06a4c" : "#b9a883"); fleck(q, x - g * 0.3, Y(y) - g * 0.25, g * 0.6, g * 0.3, "rgba(255,240,210,.4)"); } else { fleck(q, x, Y(y), g * 0.5, g * 0.5, name === "furt" ? "#f6f0d2" : name === "gewitter" ? "#d5cf9a" : "#e8733f"); fleck(q, x + g, Y(y) + g * 0.6, g * 0.42, g * 0.42, name === "furt" ? "#e9b94f" : "#f3d26b"); } }
    yield;
    // Was am Rand steht: ausserhalb der Weide, je Gegend anders
    const kaktus = (x, y, g) => { fleck(q, x + g * 0.2, y, g * 0.7, g * 0.13, "rgba(30,15,20,.28)"); q.lineCap = "round"; for (const [f, d] of [["#3f6b4a", 0], ["#6f9a63", -g * 0.05]]) { q.strokeStyle = f; q.lineWidth = g * (d ? 0.12 : 0.3); q.beginPath(); q.moveTo(x + d, y); q.lineTo(x + d, y - g * 1.7); q.stroke(); q.lineWidth = g * (d ? 0.08 : 0.21); q.beginPath(); q.moveTo(x + d, y - g * 0.7); q.quadraticCurveTo(x - g * 0.5 + d, y - g * 0.65, x - g * 0.5 + d, y - g * 1.15); q.moveTo(x + d, y - g * 0.9); q.quadraticCurveTo(x + g * 0.45 + d, y - g * 0.9, x + g * 0.45 + d, y - g * 1.4); q.stroke(); } };
    const baum = (x, y, g, a, c) => { fleck(q, x, y, g * 0.9, g * 0.16, "rgba(20,20,30,.28)"); q.fillStyle = "#5a4030"; q.fillRect(x - g * 0.08, y - g * 0.9, g * 0.16, g * 0.9); for (const [dx, dy, r] of [[-0.4, -1.1, 0.42], [0.38, -1.15, 0.45], [0, -1.55, 0.55], [0, -1.1, 0.5]]) fleck(q, x + dx * g, y + dy * g, r * g, r * g * 0.85, a); for (const [dx, dy, r] of [[-0.45, -1.25, 0.25], [0.2, -1.7, 0.32], [0.45, -1.3, 0.22]]) fleck(q, x + dx * g, y + dy * g, r * g, r * g * 0.7, c); };
    const zaun = (x0, x1, y) => { for (let x = x0; x <= x1; x += s * 1.1) { q.fillStyle = "#6b4a30"; q.fillRect(x, y - s * 0.5, s * 0.08, s * 0.5); q.fillStyle = "#a77e55"; q.fillRect(x, y - s * 0.5, s * 0.03, s * 0.5); } q.strokeStyle = "#8b6442"; q.lineWidth = s * 0.055; for (const d of [0.4, 0.2]) { q.beginPath(); q.moveTo(x0 - 4, y - s * d); q.lineTo(x1 + s * 0.3, y - s * (d + 0.02)); q.stroke(); } };
    if (name === "praerie") {
      const x = X(1.7), y = oy + 2, g = bg * 1.25; q.strokeStyle = "#6d5a48"; q.lineWidth = Math.max(1.2, s * 0.05); q.beginPath(); q.moveTo(x - g * 0.22, y); q.lineTo(x, y - g); q.lineTo(x + g * 0.22, y); q.moveTo(x - g * 0.14, y - g * 0.4); q.lineTo(x + g * 0.14, y - g * 0.4); q.stroke(); for (let i = 0; i < 8; i += 1) { q.save(); q.translate(x, y - g); q.rotate(i * TAU / 8 + 0.2); q.fillStyle = "#8b7257"; q.fillRect(-g * 0.03, -g * 0.36, g * 0.07, g * 0.3); q.restore(); }
      zaun(X(-14), X(-0.9), Y(0.75)); zaun(X(11.2), X(26), Y(0.75));
    }
    // Beim Lager steht ein Planwagen.
    if (name === "lager") { const x = X(8.3), y = oy + 4, g = s * 0.8; q.fillStyle = "#7a5434"; q.fillRect(x - g, y - g * 0.5, g * 2, g * 0.3); q.beginPath(); q.moveTo(x - g * 0.95, y - g * 0.5); q.quadraticCurveTo(x - g * 1.1, y - g * 1.35, x - g * 0.55, y - g * 1.38); q.quadraticCurveTo(x, y - g * 1.24, x + g * 0.55, y - g * 1.38); q.quadraticCurveTo(x + g * 1.1, y - g * 1.35, x + g * 0.95, y - g * 0.5); q.closePath(); q.fillStyle = "#f2e6c9"; q.fill(); q.strokeStyle = "#c9b48a"; q.lineWidth = Math.max(1, g * 0.05); for (const k of [-0.5, 0, 0.5]) { q.beginPath(); q.moveTo(x + k * g, y - g * 0.52); q.quadraticCurveTo(x + k * g * 1.15, y - g, x + k * g, y - g * 1.3); q.stroke(); } for (const k of [-0.62, 0.62]) { q.strokeStyle = "#5a3a26"; q.lineWidth = g * 0.08; q.beginPath(); q.arc(x + k * g, y - g * 0.18, g * 0.24, 0, TAU); q.moveTo(x + k * g - g * 0.24, y - g * 0.18); q.lineTo(x + k * g + g * 0.24, y - g * 0.18); q.moveTo(x + k * g, y - g * 0.42); q.lineTo(x + k * g, y + g * 0.06); q.stroke(); } }
    for (let i = 0; i < 26; i += 1) {
      const links = i % 2, y = 0.5 + (i >> 1) / 13 * (view.unten + 0.3), x = links ? -0.9 - zz(0.2, 1) - z() * z() * 9 : K.B + 0.9 + zz(0.2, 1) + z() * z() * 9, g = s * (0.45 + 0.42 * y / K.H); if (X(x) < -g * 2 || X(x) > w + g * 2 || (Math.abs(x - view.reiter.x) < 2 && y > view.reiter.y - 3.5) || (name === "furt" && y > kern.FURT.von - 0.4 && y < kern.FURT.bis + 1)) continue;
      if (name === "canyon" || (name === "praerie" && i % 5 === 0)) kaktus(X(x), Y(y), g); else if (name === "lager") baum(X(x), Y(y), g, "#5f7d3a", "#a9b85c"); else if (name === "praerie") { for (let k = 0; k < 5; k += 1) fleck(q, X(x) + zz(-0.5, 0.5) * g, Y(y) - g * zz(0.05, 0.35), g * 0.35, g * 0.25, k % 2 ? "#97803a" : "#c2a552"); } else baum(X(x), Y(y), g, name === "gewitter" ? "#4a5a3c" : "#4f7a3d", name === "gewitter" ? "#77835a" : "#8fb55c");
    }
    yield;
    // Die Seiten neben der Weide liegen im Dunst: Dort kommen die Tiere her.
    for (const r of [-1, 1]) { const x0 = r < 0 ? X(-0.4) : X(K.B + 0.4), x1 = r < 0 ? Math.min(0, X(-6)) : Math.max(w, X(K.B + 6)), v = q.createLinearGradient(x0, 0, r < 0 ? X(-6) : X(K.B + 6), 0); v.addColorStop(0, "rgba(20,14,26,0)"); v.addColorStop(1, "rgba(20,14,26,.2)"); q.fillStyle = v; q.fillRect(Math.min(x0, x1), oy, Math.abs(x1 - x0) + 1, h - oy); }
    const u = q.createLinearGradient(0, Y(K.H - 0.6), 0, h); u.addColorStop(0, "rgba(20,14,26,0)"); u.addColorStop(1, "rgba(20,14,26,.24)"); q.fillStyle = u; q.fillRect(0, Y(K.H - 0.6), w, h);
  }

  // ---------------------------------------------------------------------------
  // Die Tiere
  // ---------------------------------------------------------------------------
  // Jede Haltung wird einmal gemalt (nach rechts schauend, Nullpunkt zwischen
  // den Füssen), mit Umriss und Licht von oben, und dann nur noch aufgelegt.
  const FIGUR = new Map(), FU = 0.18; // so viel Platz unter den Füssen
  // Breite und Höhe der Bilder je Art, knapp: Was leer ist, kostet beim Auflegen auch.
  const MASS = { schaf: [1.3, 1.15], kalb: [1.5, 1.15], kuh: [2.1, 1.65], pferd: [2.5, 1.95], gold: [2.5, 1.95], stier: [3.3, 2.2], hund: [1.5, 1] };
  // Ein Bein: aus der Hüfte (x, y) mit Schwung a und Knick k; l: Länge
  function bein(q, x, y, l, a, k, dick, farbe, huf, hinten) {
    const kx = x + Math.sin(a) * l * 0.5, ky = y + Math.cos(a) * l * 0.5, a2 = a + (hinten ? -k : k) * -1, fx = kx + Math.sin(a2) * l * 0.52, fy = ky + Math.cos(a2) * l * 0.52;
    q.strokeStyle = farbe; q.lineCap = "round"; q.lineJoin = "round"; q.lineWidth = dick; q.beginPath(); q.moveTo(x, y); q.lineTo(kx, ky); q.lineTo(fx, fy); q.stroke(); q.strokeStyle = huf; q.lineWidth = dick * 1.12; q.beginPath(); q.moveTo(fx, fy - dick * 0.15); q.lineTo(fx + dick * 0.12, fy); q.stroke();
  }
  function beine(q, H, p) {
    const P = p.galopp ? [0.0, 0.12, 0.55, 0.67] : [0, 0.5, 0.75, 0.25], weit = p.galopp ? 0.85 : 0.42, X = [H.v, H.v + 0.05, H.h, H.h - 0.05];
    [1, 3, 0, 2].forEach((i, n) => { const w = p.gang === null ? 0 : (p.gang + P[i]) * TAU, a = p.gang === null ? (i % 2 ? 0.08 : -0.05) : Math.sin(w) * weit, k = p.gang === null ? 0 : Math.max(0, Math.cos(w)) * (p.galopp ? 1.2 : 0.7); bein(q, X[i], H.y, H.l, a, i < 2 ? -k : k, H.dick, n < 2 ? H.fern : H.nah, H.huf, i > 1); });
  }
  const MAL = {
    schaf(q, p) {
      beine(q, { v: 0.2, h: -0.2, y: -0.27, l: 0.25, dick: 0.075, nah: "#3d3438", fern: "#2b2428", huf: "#1c171a" }, p); const k = p.kopf;
      for (const [x, y, r] of [[-0.33, -0.42, 0.13], [-0.22, -0.56, 0.15], [-0.04, -0.62, 0.16], [0.15, -0.58, 0.15], [0.28, -0.45, 0.14], [0.18, -0.31, 0.13], [-0.02, -0.28, 0.14], [-0.22, -0.31, 0.13]]) fleck(q, x, y, r, r, "#efe8d8");
      fleck(q, -0.02, -0.45, 0.32, 0.2, "#f7f2e6"); q.strokeStyle = "rgba(150,130,110,.5)"; q.lineWidth = 0.02; for (const [x, y] of [[-0.18, -0.46], [0.02, -0.52], [-0.02, -0.36], [0.17, -0.42], [-0.28, -0.4]]) { q.beginPath(); q.arc(x, y, 0.05, 0.3, 3.4); q.stroke(); }
      const hx = 0.4 + k * 0.05, hy = -0.56 + k * 0.38; q.save(); q.translate(hx, hy); q.rotate(0.35 + k * 0.7); fleck(q, 0.02, 0.02, 0.15, 0.1, "#40363b"); fleck(q, 0.13, 0.03, 0.055, 0.06, "#57494d"); fleck(q, -0.09, 0.02, 0.05, 0.1, "#2f272b", 0.9); fleck(q, -0.05, -0.08, 0.1, 0.07, "#f7f2e6"); fleck(q, 0.05, -0.02, 0.025, 0.03, "#fff"); fleck(q, 0.058, -0.018, 0.013, 0.017, "#111"); q.restore();
    },
    kuh(q, p, v = 0) {
      const F = v ? { fell: "#c98850", tief: "#9a6033", weiss: "#f6ecdc" } : { fell: "#a9532b", tief: "#7c3a1d", weiss: "#f5ecdf" }, k = p.kopf;
      beine(q, { v: 0.36, h: -0.42, y: -0.46, l: 0.45, dick: 0.115, nah: F.fell, fern: F.tief, huf: "#3a2a22" }, p);
      q.strokeStyle = F.tief; q.lineWidth = 0.05; q.beginPath(); q.moveTo(-0.6, -0.84); q.quadraticCurveTo(-0.76, -0.7, -0.7, -0.42 + p.schwanz * 0.1); q.stroke(); fleck(q, -0.7, -0.38 + p.schwanz * 0.1, 0.05, 0.09, F.tief);
      if (!v) fleck(q, -0.3, -0.36, 0.13, 0.09, "#e7a7a0");
      kurve(q, [[-0.64, -0.86], [-0.2, -0.95], [0.3, -0.92], [0.55, -0.86], [0.54, -0.48], [0.1, -0.34], [-0.4, -0.36], [-0.66, -0.5]]); q.fillStyle = F.fell; q.fill(); q.save(); q.clip(); fleck(q, -0.12, -0.38, 0.42, 0.13, F.weiss); if (!v) { fleck(q, -0.32, -0.8, 0.2, 0.15, F.weiss, 0.3); fleck(q, 0.2, -0.62, 0.13, 0.1, F.weiss, -0.4); } q.restore();
      q.save(); q.translate(0.56 + k * 0.08, -0.86 + k * 0.5); q.rotate(0.25 + k * 0.75); fleck(q, -0.1, 0.05, 0.2, 0.17, F.fell); fleck(q, 0.08, 0.02, 0.2, 0.135, F.weiss, 0.35); fleck(q, 0.22, 0.09, 0.09, 0.085, "#e6b0a2", 0.35); fleck(q, 0.25, 0.08, 0.018, 0.022, "#5b3128"); fleck(q, -0.12, -0.06, 0.13, 0.055, F.tief, -0.5); if (!v) { q.strokeStyle = "#e9dcc0"; q.lineWidth = 0.05; q.beginPath(); q.moveTo(0, -0.1); q.quadraticCurveTo(0.05, -0.24, 0.15, -0.25); q.stroke(); } fleck(q, 0.07, -0.03, 0.03, 0.035, "#1c1412"); fleck(q, 0.08, -0.04, 0.01, 0.012, "#fff"); q.restore();
    },
    kalb(q, p) { q.save(); q.scale(0.62, 0.62); MAL.kuh(q, p, 1); q.restore(); },
    pferd(q, p, v = 0) {
      const F = [{ fell: "#8a4f2a", tief: "#5f3319", mahne: "#2b1a14", schnauze: "#4a2a1a" }, { fell: "#5b5560", tief: "#403b46", mahne: "#d9d3cf", schnauze: "#332e38" }, { fell: "#d9c3a3", tief: "#a88f70", mahne: "#6b4a30", schnauze: "#8b6f58" }, { fell: "#f3bd3e", tief: "#c98a1f", mahne: "#fff4d2", schnauze: "#b9791c" }][v], k = p.kopf, gal = p.galopp;
      beine(q, { v: 0.36, h: -0.4, y: -0.6, l: 0.6, dick: 0.095, nah: F.fell, fern: F.tief, huf: "#2a1c18" }, p);
      q.fillStyle = F.mahne; q.beginPath(); q.moveTo(-0.54, -0.88); q.quadraticCurveTo(gal ? -1.0 : -0.78, gal ? -1.0 : -0.8, gal ? -1.12 : -0.72, (gal ? -0.78 : -0.34) + p.schwanz * 0.08); q.quadraticCurveTo(-0.72, -0.62, -0.52, -0.7); q.fill();
      kurve(q, [[-0.6, -0.86], [-0.3, -0.98], [0.1, -0.93], [0.46, -0.98], [0.56, -0.72], [0.28, -0.52], [-0.12, -0.55], [-0.46, -0.52], [-0.62, -0.66]]); q.fillStyle = F.fell; q.fill();
      q.save(); q.translate(0.44, -0.82); q.rotate(k > 0 ? k * 1.35 : k * 0.25 + (gal ? 0.28 : 0));
      kurve(q, [[-0.14, 0.14], [-0.12, -0.12], [0.14, -0.48], [0.3, -0.52], [0.34, -0.36], [0.2, -0.05], [0.12, 0.18]]); q.fillStyle = F.fell; q.fill();
      q.save(); q.translate(0.25, -0.46); q.rotate(0.62); fleck(q, 0.13, 0.02, 0.21, 0.095, F.fell); fleck(q, 0.3, 0.035, 0.075, 0.07, F.schnauze); fleck(q, 0.33, 0.02, 0.014, 0.018, "#140c0a"); fleck(q, 0.1, -0.02, 0.026, 0.03, "#140c0a"); fleck(q, 0.108, -0.03, 0.009, 0.01, "#fff"); q.restore();
      q.fillStyle = F.fell; q.beginPath(); q.moveTo(0.17, -0.5); q.lineTo(0.2, -0.68); q.lineTo(0.28, -0.52); q.fill();
      q.strokeStyle = F.mahne; q.lineWidth = 0.1; q.lineCap = "round"; q.beginPath(); q.moveTo(0.18, -0.54); q.quadraticCurveTo(gal ? -0.12 : 0, -0.38, gal ? -0.2 : -0.12, -0.1); q.stroke(); q.lineWidth = 0.07; q.beginPath(); q.moveTo(0.2, -0.56); q.quadraticCurveTo(0.3, -0.52, 0.3, -0.42); q.stroke();
      q.restore();
    },
    gold(q, p) { MAL.pferd(q, p, 3); },
    stier(q, p, v = 0) {
      const wut = v === 1, F = { fell: "#25212b", tief: "#17141c", licht: "#474052" }, k = p.kopf + (wut ? 0.5 : 0);
      beine(q, { v: 0.5, h: -0.52, y: -0.56, l: 0.56, dick: 0.17, nah: F.fell, fern: F.tief, huf: "#0c0a0f" }, p);
      q.strokeStyle = F.tief; q.lineWidth = 0.065; q.beginPath(); q.moveTo(-0.78, -0.98); q.quadraticCurveTo(-1.02, wut ? -1.2 : -0.8, -0.95, (wut ? -1.35 : -0.42) + p.schwanz * 0.12); q.stroke(); fleck(q, -0.95, (wut ? -1.38 : -0.38) + p.schwanz * 0.12, 0.07, 0.1, F.tief);
      kurve(q, [[-0.84, -1.0], [-0.4, -1.1], [0.1, -1.22], [0.4, -1.42], [0.72, -1.2], [0.8, -0.7], [0.5, -0.36], [0, -0.42], [-0.5, -0.46], [-0.86, -0.62]]); q.fillStyle = F.fell; q.fill();
      fleck(q, 0.4, -1.08, 0.3, 0.2, F.licht, -0.15); fleck(q, 0.4, -0.98, 0.32, 0.2, F.fell, -0.15); fleck(q, -0.52, -0.86, 0.22, 0.13, "#353040", 0.2);
      q.save(); q.translate(0.82, -0.98 + k * 0.34); q.rotate(0.22 + k * 0.42);
      // Die Hörner: breit ausladend, das Erste, was man sieht
      q.lineCap = "round"; for (const [r, farbe, d] of [[-1, "#d8ccb0", 0], [1, "#fff6df", 0.03]]) { q.strokeStyle = "#17141c"; q.lineWidth = 0.17; q.beginPath(); q.moveTo(0.02 + d, -0.12); q.quadraticCurveTo(r * 0.36 + 0.04, -0.2, r * 0.42 + 0.06, -0.52); q.stroke(); q.strokeStyle = farbe; q.lineWidth = 0.115; q.beginPath(); q.moveTo(0.03 + d + r * 0.07, -0.14); q.quadraticCurveTo(r * 0.36 + 0.04, -0.2, r * 0.42 + 0.06, -0.5); q.stroke(); }
      fleck(q, 0.02, 0, 0.25, 0.22, F.fell); fleck(q, 0.16, 0.13, 0.17, 0.14, "#3a3341", 0.4); fleck(q, 0.23, 0.17, 0.09, 0.075, "#5d5160", 0.4); q.strokeStyle = "#e9c46a"; q.lineWidth = 0.035; q.beginPath(); q.arc(0.25, 0.25, 0.06, -0.4, 3.6); q.stroke(); fleck(q, 0.09, -0.03, 0.05, 0.045, wut ? "#fffdf4" : "#f3e6c8"); fleck(q, 0.1, -0.025, 0.022, 0.028, "#120d10"); q.strokeStyle = "#0f0c12"; q.lineWidth = 0.05; q.beginPath(); q.moveTo(0, -0.1); q.lineTo(0.17, -0.05); q.stroke(); q.restore();
    },
    hund(q, p) {
      beine(q, { v: 0.2, h: -0.2, y: -0.25, l: 0.25, dick: 0.065, nah: "#f3ede2", fern: "#2a2530", huf: "#1c171a" }, p); q.strokeStyle = "#2a2530"; q.lineWidth = 0.09; q.beginPath(); q.moveTo(-0.3, -0.38); q.quadraticCurveTo(-0.48, -0.42, -0.55, -0.56 + p.schwanz * 0.06); q.stroke(); fleck(q, -0.55, -0.57 + p.schwanz * 0.06, 0.05, 0.05, "#f3ede2");
      fleck(q, -0.03, -0.35, 0.32, 0.13, "#2a2530"); fleck(q, 0.2, -0.34, 0.12, 0.13, "#f3ede2"); fleck(q, 0.35, -0.47, 0.13, 0.1, "#2a2530", 0.2); fleck(q, 0.46, -0.43, 0.09, 0.05, "#f3ede2", 0.2); fleck(q, 0.54, -0.42, 0.025, 0.025, "#111"); fleck(q, 0.27, -0.53, 0.05, 0.08, "#17141c", -0.5); fleck(q, 0.38, -0.49, 0.02, 0.02, "#fff"); fleck(q, 0.49, -0.36, 0.05, 0.022, "#e0736f", 0.5);
    },
  };
  const KOPFSCHRITT = 8, SCHRITTWEITE = { schaf: 0.55, kalb: 0.65, kuh: 0.95, pferd: 1.25, gold: 1.25, stier: 1.2, hund: 0.6 };
  // pose: "s" steht · "g" grast · "w0…7" geht · "l0…7" rennt · "h" Kopf hoch
  function figur(art, pose, v = 0) {
    const key = `${art}/${pose}/${v}`; let F = FIGUR.get(key); if (F) return F;
    const u = view.s * view.dpr, [FW, FH] = MASS[art], c = leinwand(FW * u, FH * u), q = c.getContext("2d"), nr = Number(pose.slice(1)) || 0, p = { gang: null, galopp: pose[0] === "l", kopf: 0, schwanz: 0 };
    if (pose[0] === "w" || pose[0] === "l") { p.gang = nr / KOPFSCHRITT; p.schwanz = Math.sin(p.gang * TAU); p.kopf = p.galopp ? 0.12 * Math.sin(p.gang * TAU) - 0.1 : 0.1 + 0.08 * Math.sin(p.gang * TAU); } else if (pose === "g") p.kopf = 1; else if (pose === "h") p.kopf = -0.5;
    const grund = () => { q.setTransform(u, 0, 0, u, c.width / 2, c.height - FU * u); if (p.galopp) { q.translate(0, -0.05 - 0.06 * Math.abs(Math.sin(p.gang * TAU))); q.rotate(0.06 * Math.sin(p.gang * TAU + 0.6)); } };
    grund(); MAL[art](q, p, v);
    // Licht von oben (die Sonne steht hinten), Schatten unten
    q.globalCompositeOperation = "source-atop"; q.setTransform(1, 0, 0, 1, 0, 0); const hoch = u * (art === "schaf" || art === "kalb" || art === "hund" ? 0.85 : art === "stier" ? 1.55 : 1.4), l = q.createLinearGradient(0, c.height - FU * u - hoch, 0, c.height - FU * u); l.addColorStop(0, "rgba(255,226,160,.38)"); l.addColorStop(0.35, "rgba(255,226,160,0)"); l.addColorStop(0.55, "rgba(50,20,50,0)"); l.addColorStop(1, "rgba(50,20,50,.34)"); q.fillStyle = l; q.fillRect(0, 0, c.width, c.height);
    // Umriss: der Schattenriss, ringsum ein wenig versetzt
    const riss = leinwand(c.width, c.height), r = riss.getContext("2d"); r.drawImage(c, 0, 0); r.globalCompositeOperation = "source-in"; r.fillStyle = art === "stier" ? "#0b0a10" : "#2a1720"; r.fillRect(0, 0, c.width, c.height);
    const ganz = leinwand(c.width, c.height), z = ganz.getContext("2d"), d = Math.max(1, u * 0.03); z.globalAlpha = 0.9; for (let i = 0; i < 8; i += 1) z.drawImage(riss, Math.cos(i * TAU / 8) * d, Math.sin(i * TAU / 8) * d); z.globalAlpha = 1; z.drawImage(c, 0, 0);
    F = { bild: ganz, riss, w: FW, h: FH }; FIGUR.set(key, F); return F;
  }
  // Ein Tier ins Bild: kurzer Schatten nach vorn, dann die Figur.
  function legeFigur(q, F, x, y, dir, o = {}) {
    const w = F.w * view.s * (o.g || 1), h = F.h * view.s * (o.g || 1), u = FU * view.s * (o.g || 1); q.save(); q.translate(x, y); if (o.dreh) q.rotate(o.dreh); q.scale(dir, 1);
    if (o.nass) { const ab = (FU + o.nass) / F.h; q.drawImage(F.bild, 0, 0, F.bild.width, F.bild.height * (1 - ab), -w / 2, u - h + o.nass * view.s, w, h * (1 - ab)); } else q.drawImage(F.bild, -w / 2, u - h, w, h);
    q.restore();
  }
  function legeSchatten(q, F, x, y, dir, lang, stark, g = 1) { const w = F.w * view.s * g, h = F.h * view.s * g, u = FU * view.s * g; q.save(); q.globalAlpha = stark; q.transform(dir, 0, -0.28 * lang, -lang, x, y); q.drawImage(F.riss, -w / 2, u - h, w, h); q.restore(); }

  // Felsen und Lagerfeuer: stehen auf der Weide, Tiere gehen aussen herum.
  function felsBild(r) {
    const key = `fels/${r}`; let F = FIGUR.get(key); if (F) return F; const u = view.s * view.dpr, c = leinwand(r * 3 * u, r * 2.6 * u), q = c.getContext("2d"); q.setTransform(u * r, 0, 0, u * r, c.width / 2, c.height - 0.5 * r * u);
    fleck(q, 0.1, 0.12, 1.25, 0.3, "rgba(50,15,20,.3)"); kurve(q, [[-1.1, 0.12], [-1.02, -0.6], [-0.6, -1.25], [-0.1, -1.05], [0.35, -1.6], [0.8, -1.2], [1.05, -0.5], [1.15, 0.15], [0, 0.28]]); q.fillStyle = "#a34c30"; q.fill(); q.save(); q.clip();
    for (let i = 0; i < 6; i += 1) { q.fillStyle = ["#c4643f", "#b0553a", "#d07a50", "#9a452c", "#bb5d3c", "#8a3b27"][i]; q.beginPath(); q.moveTo(-1.3, -1.45 + i * 0.29); q.quadraticCurveTo(0, -1.6 + i * 0.3, 1.3, -1.4 + i * 0.29); q.lineTo(1.3, -1.12 + i * 0.29); q.quadraticCurveTo(0, -1.3 + i * 0.3, -1.3, -1.15 + i * 0.29); q.fill(); }
    fleck(q, -0.45, -1.2, 0.5, 0.2, "rgba(255,214,160,.5)", -0.4); fleck(q, 0.55, -1.42, 0.4, 0.16, "rgba(255,214,160,.55)", 0.3); q.fillStyle = "rgba(60,14,24,.28)"; q.fillRect(0.25, -1.7, 1.2, 2.2); q.restore(); FIGUR.set(key, c); return c;
  }
  function maleFeuer(x, y, s) {
    const t = state.zeit; fleck(g, x, y, s * 0.75, s * 0.24, "rgba(10,8,14,.5)"); for (let i = 0; i < 9; i += 1) { const w = i * TAU / 9; fleck(g, x + Math.cos(w) * s * 0.62, y + Math.sin(w) * s * 0.22, s * 0.12, s * 0.09, "#6f7a8c"); }
    g.strokeStyle = "#5a3a26"; g.lineCap = "round"; g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(x - s * 0.38, y + s * 0.05); g.lineTo(x + s * 0.3, y - s * 0.12); g.moveTo(x + s * 0.38, y + s * 0.05); g.lineTo(x - s * 0.3, y - s * 0.12); g.stroke();
    for (const [f, k, n] of [["#e2571f", 1, 0], ["#ff9a2e", 0.7, 1.7], ["#ffe08a", 0.4, 3.1]]) { g.fillStyle = f; g.beginPath(); g.moveTo(x - s * 0.36 * k, y - s * 0.02); g.quadraticCurveTo(x - s * 0.42 * k, y - s * 0.6 * k, x + Math.sin(t * 7 + n) * s * 0.12, y - s * (1.25 + 0.16 * Math.sin(t * 11 + n)) * k); g.quadraticCurveTo(x + s * 0.44 * k, y - s * 0.55 * k, x + s * 0.36 * k, y - s * 0.02); g.fill(); }
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.weich = Boolean(o.weich); p.w = o.w || 0; p.wd = o.wd || 0;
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
      if (p.weich) { const k = r / Math.min(1, p.leben / p.max * 1.6) * (1.5 + 1.6 * (1 - p.leben / p.max)); g.globalAlpha = Math.min(0.8, p.leben / p.max * 1.2); g.drawImage(wolke(p.f), x - k, y - k, k * 2, k * 2); continue; }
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
  // Das Bild
  // ---------------------------------------------------------------------------
  // Nur fürs Bild: wohin ein Tier schaut, Fänge, die eben eingeholt werden,
  // fallengelassene Seile, Blitze.
  const BLICK = new Map(); let FAENGE = [], SEILE = [], blitzT = 0, hufT = 0, muhT = 4, taktT = 0;
  const blickVon = (q) => { let b = BLICK.get(q.nr); if (!b) { b = { dir: Math.abs(q.vx) > 0.05 ? Math.sign(q.vx) : q.nr % 2 ? 1 : -1, v: (q.nr * 0.37) % 1 }; BLICK.set(q.nr, b); } const vx = q.modus === "scharrt" ? q.dx : q.vx; if (Math.abs(vx) > (q.modus === "scharrt" ? 0 : 0.14)) b.dir = Math.sign(vx); return b; };
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0;
    g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    legeHimmel(S); maleLand(S); maleWelt(S, f); maleTeile(); maleWetter(S); maleSchluss(S); maleZahlen();
  }
  const wandT = (S) => (S.wand ? clamp((S.tick + (S.aus ? 0 : state.demo ? state.demo.rest : state.rest) - S.wand) * kern.DT / K.WAND_S, 0, 1) : 0);
  const wandX = (S) => -2 + wandT(S) * (K.B + 4);
  // Über die ganze Breite des Bildschirms: Der Staub kommt von ganz links und geht ganz rechts hinaus.
  const wandBild = (S) => { const t = wandT(S), x = zuBild(wandX(S), 0)[0]; return t < 0.25 ? lerp(-90, x, t / 0.25) : t > 0.75 ? lerp(x, view.cssW + 90, (t - 0.75) / 0.25) : x; };
  const gegendJetzt = (S) => kern.GEGENDEN[S.gegend % kern.GEGENDEN.length], gegendBald = (S) => kern.GEGENDEN[(S.gegend + 1) % kern.GEGENDEN.length];
  const himmelFarbe = (S, i) => misch(LANDART[gegendJetzt(S)].himmel[i], LANDART[gegendBald(S)].himmel[i], wandT(S));
  let glanz = null; function glanzBild() { if (glanz) return glanz; glanz = leinwand(256, 256); const q = glanz.getContext("2d"), v = q.createRadialGradient(128, 128, 0, 128, 128, 128); v.addColorStop(0, "rgba(255,240,190,.9)"); v.addColorStop(0.2, "rgba(255,205,120,.45)"); v.addColorStop(0.55, "rgba(255,150,70,.13)"); v.addColorStop(1, "rgba(255,120,60,0)"); q.fillStyle = v; q.fillRect(0, 0, 256, 256); return glanz; }
  // Der Himmel ändert sich langsam: Er wird nur jedes dritte Bild neu gemalt.
  let himmel = null, himmelNr = 0; function legeHimmel(S) {
    const w = view.cssW + 24, h = view.oy + 36, b = Math.round(w * view.dpr), l = Math.round(h * view.dpr); if (!himmel || himmel.width !== b || himmel.height !== l) { himmel = leinwand(b, l); himmelNr = 0; }
    if (himmelNr % 3 === 0) { const alt = g; g = himmel.getContext("2d", { alpha: false }); g.setTransform(view.dpr, 0, 0, view.dpr, 12 * view.dpr, 12 * view.dpr); maleHimmel(S); g = alt; } himmelNr += 1; g.drawImage(himmel, -12, -12, w, h);
  }
  function maleHimmel(S) {
    const { cssW: w, oy, sonne: Q } = view, v = g.createLinearGradient(0, 0, 0, oy + 4); v.addColorStop(0, himmelFarbe(S, 0)); v.addColorStop(0.55, himmelFarbe(S, 1)); v.addColorStop(1, himmelFarbe(S, 2)); g.fillStyle = v; g.fillRect(-12, -12, w + 24, oy + 24);
    const gl = Q.r * 7; g.globalAlpha = 0.95; g.drawImage(glanzBild(), Q.x - gl, Q.y - gl, gl * 2, gl * 2); g.globalAlpha = 1; fleck(g, Q.x, Q.y, Q.r, Q.r, "#fff3c4"); g.globalAlpha = 0.55; fleck(g, Q.x - Q.r * 0.2, Q.y - Q.r * 0.24, Q.r * 0.62, Q.r * 0.62, "#ffffff"); g.globalAlpha = 1;
    // Wolken ziehen; bei Gewitter hängen sie tief
    const wetter = (gegendJetzt(S) === "gewitter" ? 1 - wandT(S) : 0) + (gegendBald(S) === "gewitter" ? wandT(S) : 0);
    for (let i = 0; i < 5; i += 1) { const b = view.s * (1.6 + (i % 3) * 0.7), x = ((i * 0.27 * w + state.zeit * (3 + i)) % (w + b * 3)) - b * 1.5, yy = oy * (0.24 + 0.13 * ((i * 2) % 5)) * (wetter ? 0.8 : 1); g.globalAlpha = 0.28 + wetter * 0.4; const c = wetter > 0.5 ? "#8a92a0" : "#ffffff"; for (const [dx, dy, r] of [[-0.6, 0, 0.42], [0, -0.12, 0.6], [0.6, 0, 0.45]]) fleck(g, x + dx * b, yy + dy * b, r * b, r * b * 0.42, c); }
    g.globalAlpha = 1;
  }
  // Aufgelegt wird nur, was nicht Himmel ist.
  function maleLand(S) {
    const w = view.cssW, h = view.cssH, d = view.dpr, o = Math.max(0, Math.floor(view.oy - view.s * 1.9)), leg = (c, x0, x1) => { if (x1 > x0) g.drawImage(c, x0 * d, o * d, (x1 - x0) * d, (h - o) * d, x0, o, x1 - x0, h - o); };
    if (!S.wand) { leg(land(gegendJetzt(S)), 0, w); return; } const x = clamp(Math.round(wandBild(S)), 0, w); leg(land(gegendJetzt(S)), x, w); leg(land(gegendBald(S)), 0, x);
  }
  function maleWasser(S) {
    const F = kern.FURT, an = (x) => (S.wand && x < wandX(S) ? gegendBald(S) : gegendJetzt(S)) === "furt"; g.strokeStyle = "#e6f8f4"; g.lineCap = "round"; g.lineWidth = 1.4;
    for (let i = 0; i < 16; i += 1) { const r = view.rechts - view.links, x = view.links + ((i * 0.618 * r + state.zeit * (0.5 + 0.1 * (i % 4))) % r), y = F.von + 0.3 + (i * 0.731 % 1) * (F.bis - F.von - 0.5); if (!an(x)) continue; const [bx, by] = zuBild(x, y), l = view.s * (0.35 + 0.25 * Math.sin(state.zeit + i)); g.globalAlpha = 0.3 + 0.25 * Math.sin(state.zeit * 2 + i); g.beginPath(); g.moveTo(bx - l, by); g.quadraticCurveTo(bx, by - 2.5, bx + l, by); g.stroke(); } g.globalAlpha = 1;
  }
  function haltung(q, v) {
    const b = blickVon(q), zeit = state.endet || state.zeit; if (q.modus === "scharrt") return Math.sin(zeit * 17) > 0 ? "w2" : "w6";
    if (v < 0.13) { const t = (zeit * 0.22 + b.v) % 1; return q.art === "stier" ? (t < 0.3 ? "h" : "s") : t < 0.62 ? "g" : t < 0.8 ? "h" : "s"; }
    const lauf2 = q.art === "schaf" || q.art === "kalb" ? 1.5 : 1.9, n = Math.floor(q.weg / SCHRITTWEITE[q.art] * (v > lauf2 ? 0.72 : 1) * KOPFSCHRITT) % KOPFSCHRITT; return (v > lauf2 ? "l" : "w") + n;
  }
  const farbeVon = (q) => (q.art === "pferd" ? q.nr % 3 : q.art === "stier" ? (q.modus === "scharrt" || q.modus === "stoss" || q.modus === "jagt" ? 1 : 0) : 0);
  function maleTier(S, q, f, lang) {
    const x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), v = Math.sqrt(q.vx * q.vx + q.vy * q.vy), b = blickVon(q), [bx, by] = zuBild(x, y), F = figur(q.art, haltung(q, v), farbeVon(q));
    // Ausserhalb der Weide liegt Dunst: Sie treten daraus hervor.
    const raus = Math.max(-0.2 - x, x - K.B - 0.2, 0), da = clamp(1.15 - raus * 0.75, 0, 1) * clamp((y + 0.35) / 0.6, 0, 1); if (da <= 0) return; g.globalAlpha = da;
    let hopp = 0; if (q.modus === "flieht") { const t = 1 - (q.bis - S.tick) / 34; if (t < 0.5) hopp = Math.sin(t * TAU) * 0.22; } const zitter = q.modus === "scharrt" ? Math.sin(state.zeit * 60) * 1.2 : 0;
    if (q.nass) { legeFigur(g, F, bx, by - hopp * view.s, b.dir, { nass: q.art === "schaf" || q.art === "kalb" ? 0.14 : 0.26 }); g.globalAlpha = 0.6 * da; g.strokeStyle = "#e6f8f4"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(bx, by - view.s * 0.14, view.s * kern.ART[q.art].r * (1 + 0.08 * Math.sin(state.zeit * 6 + q.nr)), view.s * 0.13, 0, 0, TAU); g.stroke(); } else { legeSchatten(g, F, bx, by, b.dir, lang, 0.24 * da); g.globalAlpha = da; legeFigur(g, F, bx + zitter, by - hopp * view.s, b.dir); }
    g.globalAlpha = 1;
  }
  const SCHATTEN = 0.34;

  // Das Seil: gedrehter Hanf. Drei Striche – Umriss, Seil, helle Windung.
  function seilStrich(P, zu, dick = 1, schatten = true) {
    if (P.length < 4) return; const s = view.s, d = Math.max(2.4, s * 0.105) * dick, weg = (dy) => { g.beginPath(); const n = P.length; let [x, y] = zuBild(P[0], P[1]); g.moveTo(x, y + dy); for (let i = 2; i < n; i += 2) { [x, y] = zuBild(P[i], P[i + 1]); g.lineTo(x, y + dy); } if (zu) g.closePath(); };
    g.lineJoin = "round"; g.lineCap = "round"; if (schatten) { g.globalAlpha = 0.22; g.strokeStyle = "#1a0f18"; g.lineWidth = d * 1.1; weg(s * 0.27); g.stroke(); g.globalAlpha = 1; }
    weg(0); g.strokeStyle = "#4a2b17"; g.lineWidth = d * 1.75; g.stroke(); g.strokeStyle = "#e0b26a"; g.lineWidth = d; g.stroke(); g.strokeStyle = "#fff0c8"; g.lineWidth = d * 0.5; g.setLineDash([d * 0.9, d * 1.15]); g.stroke(); g.setLineDash([]);
  }
  // Vom Reiter bis zum Anfang der Schlinge: ein Bogen durch die Luft.
  function seilBogen(ax, ay, bx, by, hoch, dick = 0.8) { const P = [], n = 16, schw = Math.sin(state.zeit * 9) * 0.1; for (let i = 0; i <= n; i += 1) { const t = i / n, b = 4 * t * (1 - t); P.push(ax + (bx - ax) * t + schw * Math.sin(t * 9 - state.zeit * 12) * b, ay + (by - ay) * t - hoch * b); } seilStrich(P, false, dick, false); }
  const handOrt = () => { const R = view.reiter; return [R.x + 0.52 * R.g, R.y - 2.15 * R.g]; };
  // Der Finger, wie er jetzt gerade ist: Das Seil klebt ohne Verzug an ihm.
  function spitze(S) { if (state.phase === "spiel" && !state.autopilot && !state.endet && finger.id !== null) { const [x, y] = zuWelt(finger.x, finger.y); return [clamp(x, 0, K.B), clamp(y, 0, K.H)]; } return [S.fx, S.fy]; }
  function maleSeil(S) {
    if (S.aus || !S.zieht || S.seil.length < 2) return; const [x, y] = spitze(S), P = [...S.seil, S.fx, S.fy, x, y], [hx, hy] = handOrt(); g.globalAlpha = 0.85; seilBogen(hx, hy, P[0], P[1], 1.1, 0.55); g.globalAlpha = 1;
    seilStrich(P, false); const [ax, ay] = zuBild(P[0], P[1]), s = view.s;
    // Die Öse am Anfang: Dorthin muss man zurück.
    g.lineWidth = Math.max(4, s * 0.17); g.strokeStyle = "#4a2b17"; g.beginPath(); g.arc(ax, ay, s * 0.17, 0, TAU); g.stroke(); g.lineWidth = Math.max(2.2, s * 0.09); g.strokeStyle = "#f0c987"; g.stroke();
    if (state.demo) { const [bx, by] = zuBild(x, y); g.globalAlpha = 0.85; fleck(g, bx, by, s * 0.3, s * 0.3, "rgba(255,250,235,.55)"); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(bx, by, s * 0.4, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
  // Ein Fang: Die Schlinge zieht sich zusammen, das Bündel saust zum Reiter.
  function maleFang(F, lang) {
    const t = F.t, eng = 1 - 0.68 * weich(t / 0.2), zug = clamp((t - 0.24) / 0.5, 0, 1), z2 = zug * zug, [hx, hy] = handOrt(), zx = hx - 0.2, zy = hy + 1.3, cx = lerp(F.x, zx, z2), cy = lerp(F.y, zy, z2) - 1.0 * 4 * z2 * (1 - z2) * 0.4, kl = (1 - 0.45 * z2);
    const P = F.form.map((q, i) => (i % 2 ? cy + (q - F.y) * eng * kl : cx + (q - F.x) * eng * kl));
    const T = F.tiere.map((q, i) => { const w = i * 2.4, r = 0.13 * Math.sqrt(i), ex = q.x - F.x, ey = q.y - F.y, k = Math.min(1, 0.55 / Math.max(0.4, Math.abs(ex) + Math.abs(ey))) * 0.8, ux = lerp(ex, ex * k + Math.cos(w) * r, weich(t / 0.2)), uy = lerp(ey, ey * k + 0.2 + Math.sin(w) * r, weich(t / 0.2)); return { q, x: cx + ux * kl, y: cy + uy * kl }; }).sort((a, b) => a.y - b.y);
    for (const { q, x, y } of T) { const [bx, by] = zuBild(x, y), hopp = Math.abs(Math.sin(t * 17 + q.nr)) * 0.16; g.globalAlpha = 1; const B = figur(q.art, `l${Math.floor(t * 22 + q.nr) % 8}`, q.v); legeFigur(g, B, bx, by - hopp * view.s, q.dir, { g: kl, dreh: Math.sin(t * 13 + q.nr) * 0.14 }); }
    seilStrich(P, true, 1, false); seilBogen(hx, hy, cx, cy + 0.2, 0.5 * (1 - z2), 1);
  }
  // Ein weiches Staubwölkchen, je Farbe einmal gemalt
  const WOLKE = new Map(); function wolke(farbe) { let c = WOLKE.get(farbe); if (c) return c; c = leinwand(64, 64); const q = c.getContext("2d"), v = q.createRadialGradient(32, 32, 0, 32, 32, 32), n = [0, 1, 2].map((i) => parseInt(farbe.slice(1 + i * 2, 3 + i * 2), 16)).join(","); v.addColorStop(0, `rgba(${n},.85)`); v.addColorStop(0.5, `rgba(${n},.5)`); v.addColorStop(1, `rgba(${n},0)`); q.fillStyle = v; q.fillRect(0, 0, 64, 64); WOLKE.set(farbe, c); return c; }
  const nebenBild = [];
  function maleWelt(S, f) {
    const lang = SCHATTEN, s = view.s; if (gegendJetzt(S) === "furt" || (S.wand && gegendBald(S) === "furt")) maleWasser(S);
    // Alles, was steht und geht, von hinten nach vorn
    const D = nebenBild; D.length = 0; for (const q of S.tiere) if (!(S.aus && state.schluss?.nr === q.nr)) D.push([lerp(q.py, q.y, f), 0, q]);
    for (const [i, n] of [[0, gegendJetzt(S)], [1, gegendBald(S)]]) if (i === 0 || S.wand) for (const F of kern.FELSEN[n] || []) if (!S.wand || (F.x < wandX(S)) === (i === 1)) D.push([F.y + F.r * 0.35, 1, F, n]);
    if (S.hund) D.push([lerp(S.hund.py, S.hund.y, f), 2, S.hund]);
    D.sort((a, b) => a[0] - b[0]);
    for (const [, art, q, n] of D) {
      if (art === 0) maleTier(S, q, f, lang); else if (art === 1) { const [x, y] = zuBild(q.x, q.y); if (n === "lager") { g.globalCompositeOperation = "lighter"; const gl = s * (1.9 + 0.12 * Math.sin(state.zeit * 9)); g.globalAlpha = 0.45; g.drawImage(glanzBild(), x - gl, y - gl * 0.75, gl * 2, gl * 1.3); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; maleFeuer(x, y + s * 0.2, s); } else { const c = felsBild(q.r), w = q.r * 3 * s, h = q.r * 2.6 * s; g.drawImage(c, x - w / 2, y + q.r * 0.85 * s - h, w, h); } }
      else { const x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), dir = q.x < q.px ? -1 : 1, F = figur("hund", `l${Math.floor(q.weg / SCHRITTWEITE.hund * 6) % 8}`), [bx, by] = zuBild(x, y); g.globalAlpha = clamp(1.3 - Math.max(-x, x - K.B, 0), 0, 1); legeSchatten(g, F, bx, by, dir, lang, 0.22); legeFigur(g, F, bx, by, dir); g.globalAlpha = 1; }
    }
    for (const L of SEILE) { g.globalAlpha = 1 - L.t / L.max; const k = L.t / L.max, P = L.weg ? L.form.map((q, i) => (i % 2 ? q + k * k * 0.5 : q)) : L.form; seilStrich(P, false, 1 - k * 0.4, false); } g.globalAlpha = 1;
    maleSeil(S);
    if (!(S.aus && state.schluss && state.endet)) maleReiter(S);
    for (const F of FAENGE) maleFang(F, lang);
  }
  // Der Reiter: Er wirft das Seil, und bei ihm sieht man, wie viel davon noch da ist.
  function maleReiter(S, o = {}) {
    const R = view.reiter, [x, y] = zuBild(R.x, R.y), u = view.s * R.g, t = state.zeit, F = figur("pferd", Math.sin(t * 0.7) > 0.6 ? "h" : "s", 0), w = F.w * u, h = F.h * u; g.drawImage(F.bild, x - w / 2, y + FU * u - h, w, h);
    // Sattel
    g.save(); g.translate(x, y); g.scale(u, u); fleck(g, -0.06, -0.93, 0.27, 0.1, "#5b2f1a"); if (!o.ohne) maleCowboy(S, o); g.restore();
    // Das aufgerollte Seil am Sattel: Je länger die Schlinge, desto weniger Ringe hängen noch da.
    const rest = S.aus ? 0.5 : 1 - S.lang / K.SEIL, n = Math.ceil(rest * 6); for (let i = 0; i < n; i += 1) { const rr = u * (0.13 + 0.022 * i) * (i === n - 1 ? 0.75 + 0.25 * (rest * 6 - i) : 1); g.lineWidth = u * 0.05; g.strokeStyle = "#4a2b17"; g.beginPath(); g.ellipse(x + 0.24 * u, y - 0.66 * u + i * 0.018 * u, rr * 0.8, rr * 1.25, 0.15, 0, TAU); g.stroke(); g.lineWidth = u * 0.028; g.strokeStyle = i % 2 ? "#e0b26a" : "#f2cf92"; g.stroke(); }
  }
  // Im Mass des Reiters: Nullpunkt bei den Hufen, 1 = eine Einheit
  function maleCowboy(S, o = {}) {
    const zieht = S.zieht && !S.aus, sch = zieht ? Math.sin(state.zeit * 11) * 0.04 : 0, q = g; q.lineCap = "round"; q.lineJoin = "round";
    const kontur = (f, farbe, d) => { q.strokeStyle = "#2a1720"; q.lineWidth = d + 0.07; f(); q.stroke(); q.strokeStyle = farbe; q.lineWidth = d; f(); q.stroke(); };
    // Bein, Stiefel
    kontur(() => { q.beginPath(); q.moveTo(-0.05, -1.0); q.quadraticCurveTo(0.2, -0.95, 0.13, -0.6); }, "#3f5a7d", 0.17); kontur(() => { q.beginPath(); q.moveTo(0.12, -0.56); q.lineTo(0.12, -0.42); q.lineTo(0.22, -0.4); }, "#6b3a20", 0.12);
    // Rumpf, Weste, Halstuch
    kurve(q, [[-0.24, -1.0], [-0.27, -1.4], [-0.2, -1.72], [0.12, -1.74], [0.2, -1.4], [0.16, -1.0]]); q.fillStyle = "#b8412e"; q.fill(); q.strokeStyle = "#2a1720"; q.lineWidth = 0.035; q.stroke(); kurve(q, [[-0.24, -1.05], [-0.26, -1.4], [-0.18, -1.68], [-0.02, -1.68], [-0.02, -1.05]]); q.fillStyle = "#6b4527"; q.fill();
    // Der Arm mit dem Seil
    const ax = 0.52, ay = -2.15 + sch; kontur(() => { q.beginPath(); q.moveTo(-0.02, -1.6); q.quadraticCurveTo(0.42, -1.65, ax, ay); }, "#cf5038", 0.14); fleck(q, ax, ay, 0.085, 0.085, "#2a1720"); fleck(q, ax, ay, 0.065, 0.065, "#e8b48c");
    // Kopf und Hut
    const hx = -0.03, hy = -1.93; fleck(q, hx, -1.74, 0.16, 0.075, "#e9c46a"); fleck(q, hx, hy, 0.17, 0.18, "#2a1720"); fleck(q, hx, hy, 0.145, 0.155, "#e8b48c"); fleck(q, hx - 0.05, hy, 0.12, 0.14, "#5a3520"); fleck(q, hx + 0.09, hy + 0.005, 0.02, 0.026, "#2a1720"); fleck(q, hx + 0.06, hy + 0.07, 0.07, 0.03, "#5a3520");
    if (!o.barhaupt) maleHut(q, hx, hy - 0.1, -0.06);
  }
  function maleHut(q, x, y, w) { q.save(); q.translate(x, y); q.rotate(w); fleck(q, 0, 0, 0.36, 0.085, "#2a1720"); fleck(q, 0, -0.005, 0.33, 0.06, "#c99a5b"); kurve(q, [[-0.19, 0], [-0.17, -0.2], [-0.06, -0.24], [0.02, -0.19], [0.12, -0.24], [0.18, -0.18], [0.19, 0]]); q.fillStyle = "#d8aa6a"; q.fill(); q.strokeStyle = "#2a1720"; q.lineWidth = 0.03; q.stroke(); q.fillStyle = "#5b2f1a"; q.fillRect(-0.185, -0.075, 0.37, 0.055); q.restore(); }

  // Staub, Regen, Blitz
  function maleWetter(S) {
    const w = view.cssW, h = view.cssH, t = state.zeit, s = view.s; const an = (n) => (gegendJetzt(S) === n ? 1 - wandT(S) : 0) + (S.wand && gegendBald(S) === n ? wandT(S) : 0), regen = an("gewitter");
    if (regen > 0.05) { g.strokeStyle = "#dfe8ee"; g.globalAlpha = 0.3 * regen; g.lineWidth = 1.1; g.beginPath(); for (let i = 0; i < 70; i += 1) { const x = ((i * 0.618 * w * 1.3 - t * 190) % (w * 1.2) + w * 1.2) % (w * 1.2), y = (i * 0.371 * h + t * 900) % h; g.moveTo(x, y); g.lineTo(x - 4, y + 17); } g.stroke(); g.globalAlpha = 1; }
    if (blitzT > 0 && blitzZug) { g.globalAlpha = Math.min(1, blitzT * 4); g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = 3.5; g.beginPath(); blitzZug.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.globalAlpha = Math.max(0, blitzT - 0.25) * 0.7; g.fillStyle = "#f3f0ff"; g.fillRect(-12, -12, w + 24, h + 24); }
    // Der Staubwall zwischen zwei Gegenden: Man sieht noch hindurch.
    if (S.wand) { const x = wandBild(S), A = LANDART[gegendBald(S)].staub; for (let i = 0; i < 24; i += 1) { const y = (i / 24) * (h - view.oy + s * 1.4) + view.oy - s * 1.2, r = s * (1.05 + 0.6 * ((i * 0.37) % 1)), dx = Math.sin(i * 2.3 + t * 6) * s * 0.7; g.globalAlpha = 0.5 + 0.3 * ((i * 0.71) % 1); g.drawImage(wolke(i % 3 ? A : "#fff3da"), x + dx - r * 2.2, y - r * 1.5, r * 4.4, r * 3); } }
    g.globalAlpha = 1;
  }
  let blitzZug = null;
  // Das Unglück: Es liegt nur im Bild, die Welt selbst steht.
  function maleSchluss(S) {
    if (!S.aus || !state.endet) return; const t = state.zeit - state.endet, s = view.s;
    if (!state.schluss) return; if (S.grund === "hoerner") { maleUmgerannt(S, state.schluss, t); return; }
    const Z = state.schluss, [hx, hy] = handOrt(), R = view.reiter, weg = clamp((t - 0.42) / 1.5, 0, 1), lauf2 = weg * weg * 0.5 + weg * 0.5, dir = Z.dir, bx = Z.x + dir * lauf2 * Z.strecke, by = lerp(Z.y, Z.y - 0.6, lauf2), steigt = t < 0.42 ? Math.sin(clamp(t / 0.42, 0, 1) * Math.PI) : 0;
    maleReiter(S, { ohne: t > 0.5 });
    // Der Reiter am Seil: erst reisst es ihn hoch, dann rutscht er auf dem Bauch hinterher.
    const rx0 = R.x, ry0 = R.y - 1.35 * R.g, nach = clamp((t - 0.5) / 1.35, 0, 1), n2 = nach * nach * 0.4 + nach * 0.6, cx = lerp(rx0, bx - dir * 2.6, Math.min(1, n2 * 1.15)), cy = lerp(ry0, by + 0.35, weich(n2 * 1.7)) - Math.sin(clamp(nach * 2.1, 0, 1) * Math.PI) * 1.7;
    const [px, py] = zuBild(bx, by), F = figur("stier", t < 0.42 ? "h" : `l${Math.floor(t * 17) % 8}`, 1), ed = t < 0.42 ? (Z.dir) : dir;
    if (t > 0.5) { seilBogen(cx + dir * 0.55, cy - 0.12, bx - dir * 0.2, by - 0.6, 0.12 * (1 - nach), 1); } else seilBogen(hx, hy, Z.x, Z.y - 0.5, 0.4 * (1 - weich(t / 0.35)), 1);
    legeSchatten(g, F, px, py, ed, SCHATTEN, 0.25); legeFigur(g, F, px, py - steigt * 0.25 * s, ed, { dreh: -ed * steigt * 0.42 });
    if (t < 0.6) { const e = 1 - 0.72 * weich(t / 0.32); seilStrich(Z.form.map((q, i) => (i % 2 ? (by - 0.55) + (q - Z.my) * e : bx + (q - Z.mx) * e)), true, 1, false); } else { g.strokeStyle = "#4a2b17"; g.lineWidth = s * 0.17; g.beginPath(); g.ellipse(px, py - s * 0.72, s * 0.2, s * 0.44, ed * 0.15, 0, TAU); g.stroke(); g.strokeStyle = "#e0b26a"; g.lineWidth = s * 0.095; g.stroke(); }
    if (t > 0.5) { const [qx, qy] = zuBild(cx, cy), u = s * R.g * 0.8; g.save(); g.translate(qx, qy); g.scale(u * dir, u); g.rotate(nach < 0.42 ? -0.5 + nach * 1.6 : 0.06 * Math.sin(t * 40)); maleRutscher(t); g.restore();
      // Der Hut kommt nicht mit.
      const hu = clamp((t - 0.5) / 0.95, 0, 1), [ux, uy] = zuBild(lerp(rx0, rx0 + dir * 1.5, hu), lerp(ry0 - 0.9, Math.min(R.y - 0.3, view.unten - 0.35), hu * hu) - Math.sin(hu * Math.PI) * 1.3), u2 = s * R.g; g.save(); g.translate(ux, uy); g.scale(u2, u2); maleHut(g, 0, 0, hu < 1 ? hu * 7 * dir : 0.1); g.restore(); }
  }
  // Umgerannt: Er kommt vom Platz vor dem Reiter auf ihn zu; beim Stoss geht das
  // Pferd durch, und der Reiter fliegt in hohem Bogen ins Gras.
  const STOSS_S = 0.42, FLUG_S = 0.8;
  const stossOrt = (Z, t) => { const R = view.reiter, k = clamp(t / STOSS_S, 0, 1), k2 = k * (0.35 + 0.65 * k), nach = weich((t - STOSS_S) / 0.5); return [lerp(Z.x, R.x + 1.55, k2) - nach * 1.3, lerp(Z.y, R.y - 0.35, k2) + nach * 0.1]; };
  const flugOrt = (t) => { const R = view.reiter, k = clamp((t - STOSS_S) / FLUG_S, 0, 1); return [lerp(R.x, R.x + 4.6, k), lerp(R.y - 1.4 * R.g, Math.min(R.y - 1.5, view.unten - 1.1), k) - 4 * 2.3 * k * (1 - k)]; };
  function maleUmgerannt(S, Z, t) {
    const R = view.reiter, s = view.s, u = Math.max(0, t - STOSS_S), [sx, sy] = stossOrt(Z, t), stier = () => { const [x, y] = zuBild(sx, sy), F = figur("stier", u > 0.55 ? "h" : `l${Math.floor(t * 20) % 8}`, u > 0.55 ? 0 : 1); legeSchatten(g, F, x, y, -1, SCHATTEN, 0.25); legeFigur(g, F, x, y, -1, { dreh: u > 0 && u < 0.3 ? 0.3 * Math.sin(u / 0.3 * Math.PI) : 0 }); };
    if (!u) { maleReiter(S); stier(); return; }
    // Das Pferd: steigt und galoppiert nach links davon.
    const [px, py] = zuBild(R.x - 1.6 * u - 7 * u * u, R.y - 0.25 * Math.sin(clamp(u / 0.25, 0, 1) * Math.PI)); legeFigur(g, figur("pferd", `l${Math.floor(t * 18) % 8}`, 0), px, py, -1, { g: R.g, dreh: 0.35 * Math.max(0, 1 - u / 0.35) }); stier();
    const k = clamp(u / FLUG_S, 0, 1), [fx, fy] = flugOrt(t), [qx, qy] = zuBild(fx, fy), m = s * R.g * 0.8; if (k === 1) fleck(g, qx, qy + m * 0.14, m * 0.75, m * 0.12, "rgba(30,15,20,.28)");
    g.save(); g.translate(qx, qy); g.scale(m, m); g.rotate(k < 1 ? -0.9 + k * (TAU + 0.95) : 0.05); maleRutscher(k < 1 ? t : 0); g.restore();
    // Der Hut segelt hinterher.
    const h = clamp(u / 1.15, 0, 1), [hx, hy] = zuBild(lerp(R.x, R.x + 3.1, h), lerp(R.y - 2.1 * R.g, Math.min(R.y - 0.7, view.unten - 0.4), h * h) - Math.sin(h * Math.PI) * 1.9), n = s * R.g; g.save(); g.translate(hx, hy); g.scale(n, n); maleHut(g, 0, 0, h < 1 ? h * 9 : 0.1); g.restore();
  }
  // Auf dem Bauch, Arme voraus, Beine in der Luft (nach rechts gezogen)
  function maleRutscher(t) {
    const q = g; q.lineCap = "round"; q.lineJoin = "round"; const strich = (P, farbe, d) => { for (const [f, b] of [["#2a1720", d + 0.07], [farbe, d]]) { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); P.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.stroke(); } }, z = Math.sin(t * 30) * 0.05;
    strich([[-0.4, 0], [-0.68, -0.05 + z], [-0.86, -0.3 + z]], "#3f5a7d", 0.15); strich([[-0.4, 0.03], [-0.72, 0.05 - z], [-0.95, -0.12 - z]], "#4a688f", 0.15); strich([[-0.86, -0.3 + z], [-0.8, -0.42 + z]], "#6b3a20", 0.11); strich([[-0.95, -0.12 - z], [-0.92, -0.25 - z]], "#6b3a20", 0.11);
    strich([[-0.38, 0.0], [0.08, -0.04]], "#b8412e", 0.27); strich([[0.05, -0.02], [0.4, -0.02], [0.68, -0.14]], "#cf5038", 0.12); fleck(q, 0.7, -0.15, 0.07, 0.07, "#e8b48c"); fleck(q, 0.24, -0.17, 0.17, 0.17, "#2a1720"); fleck(q, 0.24, -0.17, 0.145, 0.145, "#e8b48c"); fleck(q, 0.17, -0.24, 0.13, 0.1, "#5a3520"); fleck(q, 0.32, -0.19, 0.03, 0.035, "#fff"); fleck(q, 0.325, -0.185, 0.015, 0.02, "#2a1720"); fleck(q, 0.34, -0.1, 0.04, 0.045, "#7a2a22");
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const staubFarbe = (S) => LANDART[gegendJetzt(S)].staub;
  function staub(S, x, y, n, tempo2, o = {}) { const F = kern.FURT, nass = gegendJetzt(S) === "furt" && y > F.von && y < F.bis; for (let i = 0; i < (ruhig() ? n * 0.5 : n); i += 1) { const w = Math.random() * TAU, t = tempo2 * (0.3 + Math.random()); teil(x + zufallig(-0.2, 0.2), y - zufallig(0, 0.15), Math.cos(w) * t + (o.vx || 0), Math.sin(w) * t * 0.5 - 0.35, zufallig(0.35, 0.8), nass ? zufallig(0.03, 0.08) : zufallig(0.08, 0.22), nass ? "#e6f8f4" : staubFarbe(S), { bremse: 2.4, fall: nass ? 5 : -0.3, weich: !nass }); } }
  const stufeTon = (art) => ({ schaf: 1.15, kalb: 1.05, kuh: 1, pferd: 0.95, gold: 1.1 })[art] || 1;
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "ende") { schluss(S, e); continue; } if (state.stumm) continue;
      if (e.art === "wurf") ton("lasso.wurf", { hoehe: zufallig(0.94, 1.06) }, 120);
      else if (e.art === "fang") {
        FAENGE.push({ form: e.form, x: e.x, y: e.y, t: 0, n: e.n, tiere: e.tiere.map((q, i) => ({ ...q, nr: i * 3, dir: Math.abs(q.vx) > 0.1 ? Math.sign(q.vx) : i % 2 ? 1 : -1, v: q.art === "pferd" ? i % 3 : 0 })) });
        const gross = e.n >= 4, y = Math.max(1.2, e.y - 0.7); zahl(`+${e.punkte}`, e.x, y, gross ? "#ffd75a" : "#fff6df", Math.min(1.7, 0.72 + e.n * 0.11)); if (e.n > 1) zahl(`${e.n} auf einmal`, e.x, y + 0.75 + e.n * 0.05, "#ffe9bd", 0.42);
        for (const q of e.tiere) staub(S, q.x, q.y, 3, 1.3); ton("lasso.fang", { hoehe: Math.max(0.72, 1.12 - e.n * 0.06), laut: Math.min(1, 0.6 + e.n * 0.1) }, 30); if (gross) { ton("lasso.knall", { laut: Math.min(1, 0.5 + e.n * 0.08) }, 60); ruck(Math.min(0.75, 0.25 + e.n * 0.06)); if (!state.demo && state.phase === "spiel") state.halt = Math.min(0.09, 0.03 + e.n * 0.008); }
        const art = e.tiere[0]?.art; ton(e.tiere.some((q) => q.art === "gold" || q.art === "pferd") ? "lasso.wiehern" : art === "schaf" ? "lasso.schaf" : "lasso.muh", { hoehe: stufeTon(art) * zufallig(0.93, 1.05), laut: 0.6 }, 380); zittern(gross ? [12, 20, 22] : 10);
        if (e.tiere.some((q) => q.art === "gold")) { funken(e.x, e.y - 0.4, 26, 3.4, "#ffe08a", { leben: 0.9, r: 0.07 }); ton("lasso.gold", {}, 100); }
      } else if (e.art === "leer") { SEILE.push({ form: [...e.form, e.form[0], e.form[1]], t: 0, max: 0.35, weg: true }); ton("lasso.leer", { hoehe: zufallig(0.92, 1.05) }, 80); }
      else if (e.art === "fallen") { SEILE.push({ form: e.form, t: 0, max: 0.35, weg: true }); ton("lasso.leer", { laut: 0.6 }, 80); }
      else if (e.art === "schreck") { staub(S, e.x, e.y, 3, 1.2); if (Math.random() < 0.4) ton(e.tier === "schaf" ? "lasso.schaf" : e.tier === "pferd" ? "lasso.wiehern" : "lasso.muh", { hoehe: 1.08, laut: 0.35 }, 700); }
      else if (e.art === "scharrt") ton("lasso.scharren", { laut: 0.6 }, 140); else if (e.art === "stoss") { ton("lasso.stier", { laut: 0.42, hoehe: 1.1 }, 450); staub(S, e.x, e.y, 9, 2.2); }
      else if (e.art === "haken") staub(S, e.x, e.y, 9, 2.2); else if (e.art === "kehrt") staub(S, e.x, e.y, 6, 1.7);
      else if (e.art === "jagt") ton("lasso.stier", { laut: 0.6, hoehe: 0.95 }, 300); else if (e.art === "droht") { ton("lasso.scharren"); ton("lasso.stier", { laut: 0.9, hoehe: 0.88 }, 300); ruck(0.2); }
      else if (e.art === "stier") ton("lasso.stier", { laut: 0.4 }, 900); else if (e.art === "hund") ton("lasso.hund"); else if (e.art === "gold") ton("lasso.wiehern", { hoehe: 1.12, laut: 0.8 });
      else if (e.art === "grollen") { ton("lasso.grollen"); ruck(0.3); } else if (e.art === "staub") ton("lasso.staub");
      else if (e.art === "blitz") { blitzT = 0.55; const [x, y] = zuBild(e.x, e.y); blitzZug = Array.from({ length: 8 }, (_, i) => [x + (i === 7 ? 0 : zufallig(-22, 22)) + (7 - i) * 5, (y + 12) * i / 7 - 12]); staub(S, e.x, e.y, 10, 2.4); ton("lasso.blitz"); ruck(0.55); }
    }
    S.ereignis.length = 0;
  }
  // Was fürs Bild weiterläuft: Fänge, Staub unter Hufen, Dampf, der Rauch beim Lager
  function bildTakt(dt) {
    const S = lauf(); if (!S) return; const still = S.aus; blitzT = Math.max(0, blitzT - dt); if (gegendJetzt(S) === "lager" && !S.wand && Math.random() < dt * 7) teil(5.2 + zufallig(-0.12, 0.12), 4.75, zufallig(0.05, 0.4), -0.9, zufallig(1, 1.7), zufallig(0.16, 0.3), "#dcdad6", { bremse: 0.3, fall: -0.2, weich: true });
    for (const F of FAENGE) { const vor = F.t; F.t += dt; if (F.t > 0.24 && Math.floor(F.t * 30) !== Math.floor(vor * 30)) { const z = clamp((F.t - 0.24) / 0.5, 0, 1), [hx, hy] = handOrt(); staub(S, lerp(F.x, hx, z * z), lerp(F.y, hy + 1.3, z * z) + 0.3, 2, 1); } } FAENGE = FAENGE.filter((F) => F.t < 0.76); for (const L of SEILE) L.t += dt; SEILE = SEILE.filter((L) => L.t < L.max);
    if (still && S.grund === "hoerner") {
      if (!state.schluss || !state.endet) return; const Z = state.schluss, t = state.zeit - state.endet, vor = t - dt, um = (a) => vor < a && t >= a;
      if (t < STOSS_S && Math.random() < dt * 60) { const [x, y] = stossOrt(Z, t); staub(S, x + 0.8, y, 2, 1.4); } if (um(STOSS_S)) { const [x, y] = stossOrt(Z, t); staub(S, x - 0.8, y - 0.3, 16, 3); ruck(0.9); } if (um(STOSS_S + FLUG_S)) { const [x, y] = flugOrt(t); staub(S, x, y + 0.2, 14, 2); ruck(0.35); } return;
    }
    if (still) { if (S.grund === "stier" && state.schluss && state.endet) { const t = state.zeit - state.endet, Z = state.schluss, w = clamp((t - 0.42) / 1.5, 0, 1); if (t > 0.42 && w < 1 && Math.random() < dt * 50) staub(S, Z.x + Z.dir * (w * w * 0.5 + w * 0.5) * Z.strecke - Z.dir * zufallig(0.5, 3), Z.y + 0.2, 3, 1.6); } return; }
    let rennt = 0; for (const q of S.tiere) {
      const v = Math.abs(q.vx) + Math.abs(q.vy); if (v > 2) rennt += v; if (v > 1.6 && Math.random() < dt * v * 2.2) staub(S, q.x - Math.sign(q.vx) * 0.3, q.y, 1, 0.6); if (q.nass && v > 0.4 && Math.random() < dt * 5) staub(S, q.x, q.y - 0.1, 1, 0.8);
      if (q.art === "stier") { const d = blickVon(q).dir, wild = q.modus !== "geht"; if (Math.random() < dt * (wild ? 26 : 2.2)) teil(q.x + d * 1.12, q.y - (wild ? 0.62 : 0.86), d * zufallig(0.5, 1.3), zufallig(-0.4, 0.1), 0.5, 0.11, "#eef0f4", { bremse: 2, fall: -0.6, weich: true }); if (q.modus === "scharrt" && Math.random() < dt * 30) teil(q.x + d * 0.35, q.y - 0.05, -d * zufallig(1.5, 3), zufallig(-1.6, -0.4), 0.5, 0.13, staubFarbe(S), { fall: 4 }); }
      if (q.art === "gold" && Math.random() < dt * 16) teil(q.x + zufallig(-0.6, 0.6), q.y - zufallig(0.3, 1.2), 0, 0.3, 0.6, 0.05, "#fff0b0", { bremse: 0.5 });
    }
    if (S.stampede) { const m = S.stampede; if (Math.random() < dt * 60) teil((m.links ? -0.3 : K.B + 0.3) + zufallig(-0.4, 0.4), m.y + zufallig(-1.4, 1.2), (m.links ? 1 : -1) * zufallig(0.5, 2.6), zufallig(-0.8, 0), 0.8, zufallig(0.25, 0.6), staubFarbe(S), { bremse: 1.4, fall: -0.3, weich: true }); state.ruck = Math.max(state.ruck, ruhig() ? 0 : 0.22); }
    hufT -= dt * (2 + Math.min(22, rennt * 0.6)); if (hufT < 0 && rennt > 2) { hufT = 1; ton("lasso.huf", { hoehe: zufallig(0.8, 1.15), laut: Math.min(0.9, 0.25 + rennt * 0.02) }, 35); }
    muhT -= dt; if (muhT < 0 && S.tiere.length) { muhT = zufallig(4, 9); const q = S.tiere[Math.floor(Math.random() * S.tiere.length)]; if (q.art !== "stier") ton(q.art === "schaf" ? "lasso.schaf" : q.art === "pferd" || q.art === "gold" ? "lasso.wiehern" : "lasso.muh", { hoehe: zufallig(0.9, 1.05), laut: 0.28 }, 600); }
    // Hat es einer auf den Reiter abgesehen, geht eine Trommel mit, am Schluss doppelt so schnell.
    if (S.jaeger && !state.demo && state.phase !== "bereit") { const nah = S.jaeger.modus === "scharrt"; taktT -= dt; if (taktT < 0) { taktT = nah ? 0.2 : 0.4; ton("lasso.takt", { laut: nah ? 1 : 0.65 }, 120); } } else taktT = 0;
    if (BLICK.size > 220) { const da = new Set(S.tiere.map((q) => q.nr)); for (const k of BLICK.keys()) if (!da.has(k)) BLICK.delete(k); }
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, hoerner: 2.2, stier: 2.45 }, ENDE_SONST = 1.7;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    if (e.grund === "stier") { let mx = 0, my = 0; for (let i = 0; i < e.form.length; i += 2) { mx += e.form[i]; my += e.form[i + 1]; } const n = e.form.length / 2, dir = e.x > view.reiter.x + 1 ? 1 : e.x > K.B / 2 ? 1 : -1, d2 = view.reiter.x < 0 ? 1 : dir; state.schluss = { nr: e.nr, x: e.x, y: e.y, form: e.form, mx: mx / n, my: my / n, dir: d2, strecke: d2 > 0 ? Math.max(6, view.rechts - e.x + 4.5) : Math.max(6, e.x - view.links + 4.5) }; }
    else if (e.grund === "hoerner") state.schluss = { nr: e.nr, x: e.x, y: e.y };
    allesLos();
    if (state.stumm) return;
    if (e.grund === "stier") { ruck(0.9); ton("lasso.stier", { laut: 1, hoehe: 0.85 }); ton("lasso.riss", { laut: 0.7 }); ton("lasso.ende"); } else if (e.grund === "hoerner") { ton("lasso.stier", { laut: 0.8, hoehe: 0.8 }); ton("lasso.dunkel"); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.(e.grund === "stier" ? [30, 40, 60] : e.grund === "hoerner" ? [10, 400, 70] : 30); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte);  } }


  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // da: Der Finger war in dieser Runde schon einmal auf der Weide.
  const finger = { id: null, x: 0, y: 0, da: false };
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y) { if (finger.id !== null) return; finger.id = id; finger.x = x; finger.y = y; finger.da = true; }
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
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 0, c: 0 };
  function handLesen(H) { H.c = finger.id === null ? 0 : 1; if (!finger.da) return; const [x, y] = zuWelt(finger.x, finger.y); H.a = Math.round(clamp(x, 0, K.B) * K.FEIN); H.b = Math.round(clamp(y, 0, K.H) * K.FEIN); }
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
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst im Canyon, mit Stieren.
  const DEMO_SAATEN = [5, 12, 22], DEMO_S = 40, demoDa = (S) => S.gegend >= 1 && !S.wand;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "koenner", saat }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang() { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; BLICK.clear(); FAENGE = []; SEILE = []; blitzT = 0; state.schluss = null; }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    teileTakt(dt); bildTakt(dt); landTakt(); if (!state.demo) kulissenTakt(state.S);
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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    hand.a = hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); finger.da = false; shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt las-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Wie die Zahl zustande kam: jedes Tier mit seinem Wert, und was dazukam,
  // weil mehrere auf einmal drin waren.
  function rechnung(S) {
    if (!S.punkte) return null; const Z = S.zahl, z = [["Schafe und Kälber", Z.schaf + Z.kalb, 1], ["Kühe", Z.kuh, 2], ["Pferde", Z.pferd, 3], ["Goldenes Pferd", Z.gold, 10]].filter((q) => q[1] > 0).map(([was, n, w]) => ({ was, mal: w > 1 ? `${n} × ${w}` : String(n), punkte: n * w }));
    if (S.punkte > Z.wert) z.push({ was: "Mehrere auf einmal", mal: `bis ${Z.meiste}`, punkte: S.punkte - Z.wert }); return z.length > 1 ? z : null;
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh eine Schlinge um die Herde: je mehr auf einmal, desto besser. Mit einem Stier drin ist es aus. Und trödle nicht!";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", stier: "Der Stier war mit drin", hoerner: "Vom Stier umgerannt" };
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
    host, title: "Lasso", area: "geschwindigkeit", accent: "#D89A3A", accentDark: "#4a2a16", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "lassoLoop", fassung: "h2", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "lassoLoop", host, art: "tempo", fassung: "h2", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < n * 30; i += 1) { if (i % 30 === 0) l.push(S.tiere.map((q) => `${q.art[0]}${q.x.toFixed(2)}/${q.y.toFixed(2)}`).join(" ")); kern.schritt(S, { a: 0, b: 0, c: 0 }); if (S.aus) break; } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLasso = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, figur, figurenLeeren: () => FIGUR.clear(),
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
