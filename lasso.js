/*
 * lasso.js – Lasso
 * ---------------------------------------------------------------------------
 * Mit dem Finger ein Seil um die Herde ziehen. Kreuzt es sich (oder lässt man
 * nahe am Anfang los), zieht sich die Schlinge zu, und wer drin ist, gehört
 * einem. Punkte: der Wert aller Tiere mal ihre Zahl – Schaf und Kalb 1, Kuh 2,
 * Pferd 3, das goldene Pferd 10. Fünf Schafe auf einmal sind also 25.
 *
 * Was gefangen ist, steigt in den Viehzug. Er fährt alle 21 s ab: Fehlen dann
 * noch Tiere, ist es aus; ist er voll, kommt der nächste, und der will zwölf
 * mehr (15, 27, 39 …). Eine Uhr zählt herunter, ein Schild zeigt, wie viele
 * Tiere noch fehlen. Jedes Tier über das Soll hinaus zählt doppelt, bis der Zug
 * weg ist – Abwarten lohnt sich also nie.
 *
 * Schliesst sich die Schlinge um einen Stier, ist es sofort aus, auch beim
 * Loslassen nahe am Anfang. Es werden immer mehr,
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
 * Die Bilder (bilder/lasso) sind gezeichnet wie ein Comic: tiere.webp und
 * reiter.webp enthalten die Bewegungen Bild für Bild, teile.webp Zug, Schilder,
 * Felsen und Staub, land-… die Gegenden (h hochkant, q quer). ATLAS sagt, was wo
 * liegt; jede Haltung wird einmal in der Grösse des Bildschirms abgelegt.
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
      // Der Viehzug: So viele Tiere brauchen er und jeder nächste mehr.
      ZUG_ERST: 15, ZUG_MEHR: 12,
    };
    const zugSoll = (nr) => K.ZUG_ERST + K.ZUG_MEHR * nr;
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
        zahl: { schaf: 0, kalb: 0, kuh: 0, pferd: 0, gold: 0, faenge: 0, meiste: 0, wert: 0, ueber: 0, extra: 0, zuege: 0 },
        zug: { nr: 0, soll: zugSoll(0), hat: 0 },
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
    // --- Der Viehzug ---------------------------------------------------------
    // Er fährt ab, wenn der Staub kommt: Ist er dann nicht voll, ist es aus. Was
    // während des Staubs gefangen wird, steigt schon in den nächsten.
    const zugRest = (S) => (S.wand ? K.GEGEND_S + K.WAND_S - (S.tick - S.wand) * DT : (S.wandAb - S.tick) * DT);
    function einladen(S, n) { const Z = S.zug, ueber = clamp(Z.hat + n - Z.soll, 0, n), voll = Z.hat < Z.soll && Z.hat + n >= Z.soll; Z.hat += n; return { ueber, voll }; }
    function abfahrt(S) {
      const Z = S.zug; if (Z.hat < Z.soll) { ende(S, "zug", { fehlt: Z.soll - Z.hat }); return false; }
      S.zahl.zuege += 1; S.ereignis.push({ art: "abfahrt", nr: Z.nr, hat: Z.hat, soll: Z.soll }); S.zug = { nr: Z.nr + 1, soll: zugSoll(Z.nr + 1), hat: 0 }; return true;
    }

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
      const n = tiere.length, zug = S.zug.nr; let wert = 0; for (const q of tiere) { wert += ART[q.art].wert; S.zahl[q.art] += 1; }
      // Wer in den vollen Zug noch hineingeht, zählt doppelt: So lohnt sich jeder Fang, auch wenn das Soll schon da ist.
      const { ueber, voll } = einladen(S, n), punkte = wert * (n + ueber); S.punkte += punkte; S.zahl.faenge += 1; S.zahl.wert += wert; S.zahl.ueber += wert * ueber; S.zahl.extra += ueber; S.zahl.meiste = Math.max(S.zahl.meiste, n);
      S.tiere = S.tiere.filter((q) => !tiere.includes(q)); beruhigt(S);
      S.ereignis.push({ art: "fang", form: P, x: mx, y: my, n, wert, punkte, ueber, voll, zug, tiere: tiere.map((q) => ({ art: q.art, x: q.x, y: q.y, vx: q.vx, w: q.w })) });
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
      if (!S.wand && S.tick >= S.wandAb) { if (!abfahrt(S)) return; S.wand = S.tick; S.ereignis.push({ art: "staub", gegend: (S.gegend + 1) % GEGENDEN.length }); }
      nachschub(S); jagdTakt(S); tiereTakt(S);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => [S.tick, S.punkte, S.geduldBis, S.tiere.length, Math.round(S.lang * 1e6), Math.round(S.tiere.reduce((n, q) => n + q.x * 3 + q.y, 0) * 1e5), S.gegend, S.zahl.faenge, S.zug.nr, S.zug.hat];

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

    return { K, DT, HZ, GUETE, ART, GEGENDEN, FELSEN, FURT, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot, innen, abstand, drin, kreuz, herdeNeu, tierNeu, wandOrt, gegendBei, felsenBei, zugSoll, zugRest, tempo, scheu, stiereSoll, sprintPause, ansage, haken, geduld, sprintZiel, zeitVon };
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
  let shell = null, feld = null, canvas = null, g = null, promptEl = null, ladeEl = null, bereit = false;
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
  // Die Bilder
  // ---------------------------------------------------------------------------
  // Drei Bogen mit allen Figuren (Tiere, das Pferd des Reiters, einzelne Teile)
  // und je Gegend ein Bild, hoch und quer. Wer ein Bild ändert, erhöht den STAND.
  const ORT = "bilder/lasso/", STAND = "?v=1";
  // tiere, reiter: je Haltung [x, y, Breite, Höhe, Anzahl Bilder, Anker x, Anker y, Bilder je Zeile];
  // teile: [x, y, Breite, Höhe, Anker x, Anker y]. Der Anker liegt zwischen den Füssen
  // oder im Gelenk. sattel_…: wo der Sattel in jedem Bild liegt (im Mass des Reiters).
  const ATLAS = {
    tiere: {
      schaf: { w: [0, 2752, 129, 92, 12, 61.0, 89.4, 12], l: [0, 2451, 131, 101, 12, 64.1, 97.6, 12], g: [0, 2846, 135, 88, 10, 68.6, 86.6, 10], s: [2150, 2554, 126, 96, 1, 58.9, 90.3] },
      kalb: { w: [0, 2656, 160, 94, 12, 86.2, 91.0, 12], l: [0, 2554, 167, 100, 12, 93.6, 95.5, 12], g: [0, 2936, 165, 83, 10, 91.5, 81.3, 10], s: [2006, 2554, 142, 97, 1, 71.8, 92.4] },
      kuh: { w: [0, 1948, 220, 130, 12, 116.3, 126.6, 6], l: [0, 1670, 247, 138, 12, 141.0, 134.0, 6], g: [0, 2335, 232, 114, 10, 130.0, 111.6, 10], s: [1539, 1948, 195, 135, 1, 96.3, 127.5] },
      pferd: { w: [0, 1010, 263, 165, 12, 144.2, 161.3, 6], l: [0, 0, 277, 168, 12, 149.9, 165.6, 6], g: [0, 2210, 248, 123, 10, 137.3, 121.1, 10], s: [1322, 1948, 215, 184, 1, 105.0, 175.6] },
      stier: { w: [0, 338, 317, 168, 12, 172.3, 165.5, 6], l: [0, 676, 314, 166, 11, 167.8, 160.8, 6], r: [0, 1342, 307, 163, 12, 163.3, 160.9, 6] },
      hund: { l: [0, 3021, 149, 77, 12, 81.7, 74.6, 12] },
    },
    reiter: {
      s: [0, 0, 359, 229, 16, 180.0, 225.6, 6],
      sattel_s: [[0.0, -1.155], [0.0, -1.155], [0.0, -1.155], [0.009, -1.155], [0.026, -1.155], [0.043, -1.155], [0.061, -1.155], [0.078, -1.155], [0.096, -1.146], [0.113, -1.146], [0.122, -1.146], [0.13, -1.146], [0.139, -1.146], [0.148, -1.146], [0.156, -1.146], [0.165, -1.146]],
      z: [0, 1743, 334, 228, 12, 180.0, 225.6, 6],
      sattel_z: [[-0.096, -1.068], [-0.096, -1.068], [-0.096, -1.068], [-0.104, -1.068], [-0.104, -1.068], [-0.113, -1.068], [-0.122, -1.068], [-0.13, -1.068], [-0.13, -1.059], [-0.13, -1.059], [-0.13, -1.059], [-0.122, -1.059]],
      l: [0, 1283, 354, 229, 12, 144.3, 226.3, 6],
      b: [0, 689, 316, 296, 16, 180.0, 294.1, 8],
    },
    teile: {
      kopf: [444, 917, 99, 140, 35.5, 119.4], hut: [387, 1069, 162, 81, 74.9, 59.8], rumpf: [871, 545, 143, 172, 74.9, 159.0], faust: [0, 1069, 183, 102, 21.4, 20.5], arm: [185, 1069, 200, 93, 21.8, 20.5],
      bein: [407, 545, 129, 185, 22.7, 25.3], rolle: [1016, 545, 120, 168, 62.7, 10.2], gezogen: [0, 545, 405, 204, 182.0, 110.0], fliegt: [0, 0, 228, 310, 107.5, 150.0], sitzt: [499, 0, 314, 264, 137.5, 239.0],
      traurig: [230, 0, 267, 282, 63.5, 261.5], lok: [496, 312, 426, 215, 425.5, 213.8], wagen: [887, 751, 389, 155, 388.8, 151.2], uhr: [968, 0, 246, 246, 123, 123], tafel: [0, 917, 442, 150, 221, 76],
      pfosten: [924, 312, 82, 214, 41, 0], fels1: [0, 312, 283, 231, 141.4, 219.5], fels2: [538, 545, 331, 175, 165.5, 160.6], kaktus: [1008, 312, 120, 214, 61.2, 208.4], baum: [285, 312, 209, 221, 106.4, 214.4],
      tanne: [815, 0, 151, 250, 76.8, 244.4], feuer: [793, 917, 208, 122, 104.0, 80.5], staub1: [1278, 751, 208, 153, 105.0, 75.0], staub2: [545, 917, 246, 138, 154.0, 78.0], zaun: [1154, 917, 206, 118, 103.2, 114.4],
      busch: [1003, 917, 149, 120, 74.4, 114.4], "k-schaf0": [1138, 545, 139, 164, 69.7, 159.8], "k-schaf1": [307, 751, 139, 160, 69.7, 156.6], "k-kalb0": [1279, 545, 130, 164, 64.8, 159.8], "k-kalb1": [448, 751, 130, 160, 64.8, 156.6],
      "k-kuh0": [0, 751, 139, 164, 69.7, 159.8], "k-kuh1": [580, 751, 139, 160, 69.7, 156.6], "k-pferd0": [141, 751, 164, 164, 81.8, 159.8], "k-pferd1": [721, 751, 164, 160, 81.8, 156.6],
    },
  };
  // Punkte im Bogen je Einheit der Welt (Tiere) und je Einheit des Reiters (sein Pferd)
  const PE = 104, PR = 142;
  // Wie weit unten im Bild der Horizont liegt (hoch, quer) und wo der Fluss fliesst
  const HORIZONT = { praerie: [0.2535, 0.3345], canyon: [0.2545, 0.346], furt: [0.2475, 0.273], gewitter: [0.2585, 0.34], lager: [0.215, 0.336] }, FLUSS = [[0.495, 0.568], [0.542, 0.64]];
  const BILD = new Map(); // was geladen ist
  const querBild = () => (feld ? feld.clientWidth > feld.clientHeight * 0.9 : window.innerWidth > window.innerHeight);
  function ladeListe(liste, zugleich, melde) {
    let i = 0, fertig = 0; melde?.(0);
    const einer = () => {
      if (i >= liste.length) return Promise.resolve();
      const name = liste[i]; i += 1;
      return new Promise((ja) => {
        const b = new Image(); let mal = 0; b.decoding = "async";
        b.onload = () => { BILD.set(name, b); if (name.startsWith("land-")) LAND.delete(name.split("-")[1]); ja(); };
        // Bei schlechtem Netz noch dreimal, mit längeren Pausen; dann geht es ohne.
        b.onerror = () => { mal += 1; if (mal < 4) window.setTimeout(() => { b.src = `${ORT}${name}.webp${STAND}`; }, 500 * mal * mal); else ja(); };
        b.src = `${ORT}${name}.webp${STAND}`;
      }).then(() => { fertig += 1; melde?.(fertig / liste.length); return einer(); });
    };
    return Promise.all(Array.from({ length: zugleich }, einer));
  }

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt; frei: ab hier steht auch kein Gegner mehr; uhr, tafel: Mitte und Grösse in Bildpunkten.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false, neben: false, frei: 56, unten: 12, links: 0, rechts: 10, reiter: { x: 1.7, y: 13, g: 1.5 }, uhr: { x: 0, y: 0, d: 80 }, tafel: { x: 0, y: 0, b: 160, h: 54 } };
  function buildPlatz() {
    const platz = shell.el("div", "las-platz"); feld = shell.el("div", "las-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "las-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  let messNr = 0, freiNeu = 56;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    // Unter der Leiste stehen vielleicht noch die Gegner: Der Zug und die Tafel bleiben darunter.
    messNr += 1; if (cssW !== view.cssW || cssH !== view.cssH || messNr % 20 === 0) { const rand = feld.getBoundingClientRect().top; let frei = 0; for (const e of host.querySelectorAll(".cm-bar, .gs-leiste, .lv-leiste, .gz-leiste")) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top < rand + 130) frei = Math.max(frei, r.bottom - rand); } freiNeu = Math.round(frei || 56); }
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && freiNeu === view.frei) return;
    view.frei = freiNeu; view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Der Ausschnitt der Welt: überall die ganze Weide, darüber der Zug am
  // Horizont. Hochkant hängen Uhr und Tafel über dem Zug, und der Reiter steht
  // unten; quer stehen sie rechts neben der Weide, und er links.
  function planen() {
    const w = view.cssW, hoch = view.cssH - view.frei; let s = Math.min(w / 10.5, hoch / (K.H + 1.65)); view.neben = (w - K.B * s) / 2 / s > 3.4;
    const schild = view.neben ? 0 : clamp(hoch * 0.13, 50, 84); if (!view.neben) s = Math.min(w / 10.5, (hoch - schild) / (K.H + 1.65));
    view.s = s; view.ox = (w - K.B * s) / 2; const frei = hoch - K.H * s;
    view.oy = view.frei + clamp(frei * 0.55, 1.6 * s + schild, 4.6 * s); view.unten = (view.cssH - view.oy) / s; view.links = -view.ox / s; view.rechts = (w - view.ox) / s;
    // Wo der Reiter steht (Füsse seines Pferds) und wie gross er ist
    view.reiter = view.neben ? { x: -2.1, y: K.H - 0.25, g: 1.45 } : { x: 1.75, y: Math.min(view.unten + 0.75, K.H + 3.4), g: 1.55 };
    if (view.neben) {
      const b = (view.rechts - K.B - 0.6) * s, d = clamp(Math.min(b * 0.6, 3.4 * s), 60, 200), tb = Math.min(b, d * 2), th = tb * 0.34, x = view.ox + (K.B + 0.45) * s + b / 2, y = view.oben + 8 + d / 2;
      view.uhr = { x, y, d }; view.tafel = { x, y: y + d / 2 + 2 + th / 2, b: tb, h: th };
    } else {
      const oben = view.frei + 4, unten = view.oy - 1.55 * s, d = clamp(unten - oben, 46, 124), tb = Math.min(d * 2.25, w - d - 26), th = tb * 0.34, x0 = (w - tb - d - 8) / 2, y = Math.max(oben + d / 2, (oben + unten) / 2);
      view.uhr = { x: x0 + tb + 8 + d / 2, y, d }; view.tafel = { x: x0 + tb / 2, y, b: tb, h: th };
    }
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Die Gegenden als ganze Bilder. Gemalt wird in kleinen Stücken, die nächste
  // Gegend schon lange, bevor der Staub kommt.
  const LAND = new Map(); let maler = null;
  function landBauen(name) { const c = leinwand(canvas.width, canvas.height), q = c.getContext("2d", { alpha: false }); q.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); q.imageSmoothingQuality = "high"; return { name, c, schritte: landMalen(name, q) }; }
  function land(name) {
    if (LAND.has(name)) return LAND.get(name);
    if (maler?.name !== name) maler = landBauen(name); while (!maler.schritte.next().done) { /* ganz */ }
    LAND.set(name, maler.c); maler = null; return LAND.get(name);
  }
  function landTakt() {
    const S = lauf(); if (!S || state.stumm) return; const G = kern.GEGENDEN, jetzt = G[S.gegend % G.length], bald = G[(S.gegend + 1) % G.length];
    for (const k of LAND.keys()) if (k !== jetzt && k !== bald) LAND.delete(k);
    if (LAND.has(bald)) { if (bereit && vorrat.length) vorbacken(); return; } if (S.tick % 6) return;
    if (maler?.name !== bald) maler = landBauen(bald); else if (maler.schritte.next().done) { LAND.set(bald, maler.c); maler = null; }
  }
  // vorrat: die Laufbilder, die noch in der richtigen Grösse fehlen; eines je Bild.
  let vorrat = [], gemaltFuer = "";
  function vorbacken() { const [art, pose, v] = vorrat.pop(); if (art === "ross") rossBild(pose); else figur(art, pose, v); }
  // Nur wenn sich die Grösse geändert hat: Eine neue Runde findet alles fertig vor.
  function vormalen() {
    const fuer = [canvas.width, canvas.height, view.s, view.oy, view.neben, bereit || BILD.has("tiere")].join("/"); if (fuer === gemaltFuer) return; gemaltFuer = fuer;
    LAND.clear(); maler = null; FIGUR.clear(); const S = lauf(); land(kern.GEGENDEN[(S?.gegend || 0) % kern.GEGENDEN.length]);
    vorrat = [["gold", "l"], ["hund", "l"], ["ross", "l"], ["ross", "b"], ["ross", "z"], ["ross", "s"]]; for (const art of ["stier", "pferd", "kuh", "kalb", "schaf"]) for (const pose of Object.keys(ATLAS.tiere[art])) for (const v of art === "pferd" ? [0, 1, 2] : [0]) vorrat.push([art, pose, v]);
  }

  // ---------------------------------------------------------------------------
  // Die Gegenden
  // ---------------------------------------------------------------------------
  // himmel, boden: nur, solange das Bild noch nicht da ist. rand: was neben der
  // Weide steht. dunst: Dort kommen die Tiere her.
  const LANDART = {
    praerie: { himmel: "#cfe6e6", boden: "#e9c987", staub: "#ecd2a0", rand: ["busch", "kaktus", "busch", "busch"] },
    canyon: { himmel: "#f3ead0", boden: "#f0c17f", staub: "#eab183", rand: ["kaktus", "busch", "kaktus", "fels1"] },
    furt: { himmel: "#cfe8ec", boden: "#b9cf86", staub: "#dccb9b", rand: ["baum", "busch", "baum", "tanne"] },
    gewitter: { himmel: "#b9c2ca", boden: "#b9bb86", staub: "#c4bb9a", rand: ["tanne", "tanne", "busch", "baum"] },
    lager: { himmel: "#fbe6c8", boden: "#cdd09a", staub: "#e2d8b0", rand: ["tanne", "baum", "tanne", "busch"] },
  };
  const saatZahl = (saat) => kern.wuerfel(saat);
  const fleck = (q, x, y, rx, ry, farbe, w = 0) => { q.fillStyle = farbe; q.beginPath(); q.ellipse(x, y, Math.abs(rx), Math.abs(ry), w, 0, TAU); q.fill(); };
  // Die Mitte zwischen zwei Farben (#rrggbb)
  const misch = (a, b, t) => { const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `#${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, "0")).join("")}`; };
  const TINTE = "#2a1720"; // die Farbe aller Umrisse

  function* landMalen(name, q) {
    const A = LANDART[name], z = saatZahl(name.length * 977 + 11), { cssW: w, cssH: h, s, oy } = view, X = (x) => view.ox + x * s, Y = (y) => oy + y * s, zz = (a, b) => a + z() * (b - a);
    q.fillStyle = A.himmel; q.fillRect(0, 0, w, oy); q.fillStyle = A.boden; q.fillRect(0, oy, w, h - oy);
    const lage = w > h * 0.9 ? ["q", "h"] : ["h", "q"], art = lage.find((k) => BILD.has(`land-${name}-${k}`)), c = art && BILD.get(`land-${name}-${art}`);
    if (c) {
      const i = art === "q" ? 1 : 0, H = c.height, hz = HORIZONT[name][i] * H, k = Math.max(w / c.width, oy / hz, (h - oy) / (H - hz)), dx = (w - c.width * k) / 2;
      // Von a bis b im Bild (ganze Breite) auf die Höhe y0 bis y1
      const stueck = (a, b, y0, y1) => q.drawImage(c, 0, a, c.width, b - a, dx, y0, c.width * k, y1 - y0);
      stueck(hz - oy / k, hz, 0, oy); yield;
      // Bei der Furt wird gestreckt, bis der Fluss dort liegt, wo der Kern ihn hat.
      if (name === "furt") { const [a, b] = FLUSS[i].map((n) => n * H), o = Y(kern.FURT.von), u = Y(kern.FURT.bis); stueck(hz, a, oy, o + 0.5); stueck(a, b, o, u + 0.5); if (h > u) stueck(b, Math.min(H, b + (h - u) / k), u, h); } else stueck(hz, hz + (h - oy) / k, oy, h);
    }
    yield;
    // Das Gleis, quer durchs ganze Land
    q.fillStyle = "#b08a5e"; q.fillRect(0, oy - s * 0.03, w, s * 0.2); q.fillStyle = TINTE; q.globalAlpha = 0.75; q.fillRect(0, oy + s * 0.16, w, Math.max(1, s * 0.025)); q.globalAlpha = 1;
    for (let x = -s * 0.2; x < w; x += s * 0.34) { q.fillStyle = TINTE; q.fillRect(x, oy + s * 0.015, s * 0.17, s * 0.13); q.fillStyle = "#7d5536"; q.fillRect(x + s * 0.02, oy + s * 0.03, s * 0.13, s * 0.09); }
    q.fillStyle = TINTE; q.fillRect(0, oy - s * 0.045, w, s * 0.085); q.fillStyle = "#a9a3ad"; q.fillRect(0, oy - s * 0.025, w, s * 0.035);
    yield;
    // Neben der Weide: Dunst, aus dem die Tiere kommen, und was dort wächst
    for (const r of [-1, 1]) { const x0 = r < 0 ? X(-0.3) : X(K.B + 0.3), x1 = r < 0 ? Math.min(0, X(-6)) : Math.max(w, X(K.B + 6)), v = q.createLinearGradient(x0, 0, r < 0 ? X(-6) : X(K.B + 6), 0); v.addColorStop(0, `${A.staub}00`); v.addColorStop(1, `${A.staub}b0`); q.fillStyle = v; q.fillRect(Math.min(x0, x1), oy + s * 0.2, Math.abs(x1 - x0) + 1, h - oy); }
    const D = [];
    for (let i = 0; i < 26; i += 1) {
      const links = i % 2, y = 0.8 + (i >> 1) / 13 * (view.unten + 0.3), x = links ? -1.1 - zz(0.2, 1) - z() * z() * 9 : K.B + 1.1 + zz(0.2, 1) + z() * z() * 9, gr = zz(0.8, 1.15) * (0.6 + 0.6 * y / K.H), n = A.rand[Math.floor(z() * A.rand.length)];
      if (X(x) < -s * 2 || X(x) > w + s * 2 || (Math.abs(x - view.reiter.x) < 2.4 && y > view.reiter.y - 4) || (name === "furt" && y > kern.FURT.von - 0.4 && y < kern.FURT.bis + 1.2)) continue;
      // Rechts stehen im Querformat Uhr und Tafel: Dort bleibt es niedrig.
      D.push([y, x, !links && view.neben && y < 7 ? "busch" : n, gr * (n === "busch" ? 0.0052 : n === "fels1" ? 0.005 : 0.0088), i % 4 < 2]);
    }
    if (name === "praerie") for (let x = -14.2; x < 26; x += 1.62) if (x < -2 || x > K.B + 0.6) D.push([0.95, x, "zaun", 0.0084, false]);
    D.sort((a, b) => a[0] - b[0]); for (const [y, x, n, e, um] of D) { schatten(q, X(x), Y(y), s * e * ATLAS.teile[n][2] * 0.42); legeTeil(q, n, X(x), Y(y), e, { dir: um ? -1 : 1 }); }
  }

  // ---------------------------------------------------------------------------
  // Die Figuren
  // ---------------------------------------------------------------------------
  // Aus dem Bogen in der Grösse des Bildschirms, einmal gebacken und dann nur
  // noch aufgelegt.
  const FIGUR = new Map();
  // M: [x, y, Breite, Höhe, Anzahl, Anker x, Anker y, je Zeile] im Bogen, k: Bildpunkte je Punkt darin
  function backen(bogen, [x, y, w, h, n, ax, ay, je = n], k, farbe) {
    const zw = Math.ceil(w * k) + 2, zh = Math.ceil(h * k) + 2, c = leinwand(zw * n, zh), q = c.getContext("2d"); q.imageSmoothingQuality = "high";
    for (let i = 0; i < n; i += 1) q.drawImage(bogen, x + i % je * w, y + Math.floor(i / je) * h, w, h, i * zw + 1, 1, w * k, h * k);
    return { bild: farbe ? umfaerben(c, farbe) : c, n, w: zw, h: zh, ax: ax * k + 1, ay: ay * k + 1 };
  }
  // Aus dem braunen Pferd werden ein graues, ein falbes und das goldene: Nur was
  // braun ist, bekommt die neue Farbe, Umriss und Augen bleiben.
  const FELL = [null, [150, 148, 160], [226, 190, 138], [255, 196, 58]];
  function umfaerben(c, F) {
    const D = c.getContext("2d").getImageData(0, 0, c.width, c.height), d = D.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], b = d[i + 2]; if (d[i + 3] < 8 || r - b < 26 || r <= d[i + 1]) continue; const hell = (0.3 * r + 0.59 * d[i + 1] + 0.11 * b) / 92, satt = Math.min(1, (r - b - 26) / 40);
      for (let j = 0; j < 3; j += 1) { const n = hell < 1 ? F[j] * hell : F[j] + (255 - F[j]) * Math.min(1, (hell - 1) * 0.9); d[i + j] += (n - d[i + j]) * satt; }
    }
    const neu = leinwand(c.width, c.height); neu.getContext("2d").putImageData(D, 0, 0); return neu;
  }
  function gebacken(key, bogen, M, k, farbe) { let F = FIGUR.get(key); if (F) return F; const B = BILD.get(bogen); if (!B) return null; F = backen(B, M, k, farbe); FIGUR.set(key, F); return F; }
  // pose: "s" steht · "g" grast · "w" geht · "l" rennt · "r" scharrt; v: Farbe des Pferds
  function figur(art, pose, v = 0) { const gold = art === "gold", t = gold ? "pferd" : art, f = gold ? 3 : t === "pferd" ? v : 0; return gebacken(`${t}/${pose}/${f}`, "tiere", ATLAS.tiere[t][pose], view.s * view.dpr / PE, FELL[f]); }
  const rossBild = (pose) => gebacken(`ross/${pose}`, "reiter", ATLAS.reiter[pose], view.s * view.reiter.g * view.dpr / PR);
  // e: Einheiten der Welt je Punkt im Bogen
  const teilBild = (name, e) => gebacken(`${name}/${Math.round(e * 1e6)}`, "teile", [...ATLAS.teile[name].slice(0, 4), 1, ...ATLAS.teile[name].slice(4)], e * view.s * view.dpr);
  // Bild i der Reihe F, der Anker auf (x, y). nass: so viele Einheiten stehen im Wasser.
  function lege(q, F, i, x, y, { dir = 1, dreh = 0, g: gr = 1, sx = 1, sy = 1, nass = 0 } = {}) {
    const k = gr / view.dpr; q.save(); q.translate(x, y); if (dreh) q.rotate(dreh); q.scale(dir * k * sx, k * sy);
    if (nass) { const h = Math.max(1, F.ay - nass * view.s * view.dpr); q.drawImage(F.bild, i * F.w, 0, F.w, h, -F.ax, -h, F.w, h); } else q.drawImage(F.bild, i * F.w, 0, F.w, F.h, -F.ax, -F.ay, F.w, F.h);
    q.restore();
  }
  function legeTeil(q, name, x, y, e, o) { const F = teilBild(name, e); if (F) lege(q, F, 0, x, y, o); }
  const schatten = (q, x, y, r, a = 1) => { q.globalAlpha = 0.26 * a; fleck(q, x, y, r, r * 0.24, "#5a2a1c"); q.globalAlpha = 1; };

  // Das Lagerfeuer: die Steine aus dem Bogen, die Flammen von Hand
  function maleFeuer(x, y, s) {
    const t = state.zeit; legeTeil(g, "feuer", x, y, 0.0082); g.lineJoin = "round"; g.strokeStyle = TINTE; g.lineWidth = Math.max(1.5, s * 0.06);
    for (const [f, k, n] of [["#e8542a", 1, 0], ["#ff9f33", 0.68, 1.7], ["#ffe48f", 0.36, 3.1]]) {
      const b = s * 0.42 * k, h = s * (1.35 + 0.16 * Math.sin(t * 11 + n)) * k, w = Math.sin(t * 7 + n) * s * 0.12, u = y - s * 0.12; g.fillStyle = f; g.beginPath(); g.moveTo(x - b, u); g.quadraticCurveTo(x - b * 1.25, u - h * 0.42, x - b * 0.45, u - h * (0.68 + 0.1 * Math.sin(t * 9 + n))); g.quadraticCurveTo(x - b * 0.3, u - h * 0.5, x + w, u - h); g.quadraticCurveTo(x + b * 0.35, u - h * 0.55, x + b * 0.62, u - h * (0.6 + 0.1 * Math.sin(t * 13 + n))); g.quadraticCurveTo(x + b * 1.25, u - h * 0.3, x + b, u); g.quadraticCurveTo(x, u + s * 0.12 * k, x - b, u); g.fill(); if (k === 1) g.stroke();
    }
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
  // Der Viehzug im Bild
  // ---------------------------------------------------------------------------
  // Er steht am Horizont, vorn rechts die Lok. Hinter jeder Wagenwand schauen
  // die Köpfe derer hervor, die man gefangen hat: 15 Plätze, und wer zu viel
  // ist, steht dahinter in der zweiten Reihe. Wie viele es noch braucht, steht
  // genau auf der Tafel.
  const ZG = 0.00632, LOK_B = 426 * ZG, WAGEN_B = 389 * ZG, KOPF_G = 0.0036, VORN_X = 10.12, PLATZ = 15, HINTEN = 14;
  const ZUG = { jetzt: null, alt: null, seit: -99, schnauf: 0 };
  const zugNeu = (Z) => ({ nr: Z.nr, soll: Z.soll, hat: 0, koepfe: [], wipp: [0, 0, 0], dx: 0, neu: -9 });
  // Wo das Tier Nummer j (ab 0) im Zug steht, in Einheiten der Welt
  function platz(T, j) {
    const hinten = j >= T.soll, i = hinten ? (j - T.soll) % HINTEN : Math.min(PLATZ - 1, Math.floor(j * PLATZ / T.soll)), w = Math.min(2, Math.floor(i / 5)), k = i - w * 5;
    return { w, x: VORN_X - LOK_B - w * WAGEN_B - 0.38 - k * 0.435 - (hinten ? 0.2 : 0) + T.dx, y: hinten ? -1.06 : -0.74 };
  }
  function einsteigen(T, art) { const w = platz(T, T.hat).w; T.hat += 1; T.koepfe.push(art === "gold" ? "pferd" : art); T.wipp[w] = 1; T.neu = state.zeit; }
  const imFlug = (nr) => { let n = 0; for (const F of FAENGE) if (F.nr === nr) for (const q of F.tiere) if (!q.da) n += 1; return n; };
  // Der Zug im Bild folgt dem im Kern: Wer noch durch die Luft fliegt, ist noch nicht drin.
  function zugTakt(S, dt) {
    if (!ZUG.jetzt || ZUG.jetzt.nr !== S.zug.nr) { ZUG.alt = ZUG.jetzt?.nr === S.zug.nr - 1 && !S.aus ? ZUG.jetzt : null; ZUG.seit = ZUG.alt ? state.zeit : -99; ZUG.jetzt = zugNeu(S.zug); }
    const T = ZUG.jetzt, soll = S.zug.hat - imFlug(T.nr); if (T.hat > soll) { T.hat = 0; T.koepfe = []; } while (T.hat < soll) { einsteigen(T, ["schaf", "kuh", "kalb", "schaf", "pferd"][T.hat * 7 % 5]); T.neu = -9; }
    const t = state.zeit - ZUG.seit, weg = clamp(t / 1.25, 0, 1), her = clamp((t - 0.95) / 1.6, 0, 1), aus = S.aus && S.grund === "zug" && state.endet ? clamp((state.zeit - state.endet) / 2, 0, 1) : 0;
    if (ZUG.alt) { ZUG.alt.dx = (view.rechts + 1) * weg * weg; if (weg === 1) ZUG.alt = null; } T.dx = (view.links - VORN_X - 0.5) * (1 - her) * (1 - her) + (view.rechts + 1) * aus * aus;
    for (const Z of [T, ZUG.alt]) if (Z) for (let i = 0; i < 3; i += 1) Z.wipp[i] = Math.max(0, Z.wipp[i] - dt * 2.6);
    // Dampf: Er steht unter Druck, und beim Anfahren stösst er ihn aus.
    if (state.stumm) return; const faehrt = ZUG.alt ? weg : aus; ZUG.schnauf -= dt * (faehrt ? 9 + 16 * faehrt : her < 1 ? 6 : 1.7); if (ZUG.schnauf < 0) { ZUG.schnauf = 1; const Z = ZUG.alt || T, x = VORN_X - 0.72 + Z.dx; teil(x, -1.38, zufallig(-0.9, -0.3) - (faehrt ? 1.2 : 0), zufallig(-0.7, -0.35), faehrt ? 0.9 : 1.3, faehrt ? zufallig(0.2, 0.32) : zufallig(0.1, 0.17), "#fffaf0", { bremse: 0.8, fall: -0.25, weich: true }); if (faehrt && Z.dx < 9) { teil(x - 0.5, -0.12, zufallig(-2, -0.6), zufallig(-0.3, 0), 0.6, zufallig(0.14, 0.24), "#fffaf0", { bremse: 1.6, weich: true }); } }
  }
  function maleZug(T) {
    const s = view.s, y0 = 0.045, faehrt = Math.abs(T.dx) > 0.02, ueber = Math.min(HINTEN, T.hat - T.soll), voll = T.hat >= T.soll;
    const kopf = (j, art, sorge) => { const p = platz(T, j), [x, y] = zuBild(p.x, p.y + y0), auf = Math.abs(Math.sin(state.zeit * (sorge ? 7 : 2.3) + j * 1.9)) * (sorge ? 0.05 : 0.025); legeTeil(g, `k-${art}${sorge ? 1 : 0}`, x, y - (auf + T.wipp[p.w] * 0.12) * s, KOPF_G, { dir: j % 3 === 1 ? -1 : 1 }); };
    for (let j = ueber - 1; j >= 0; j -= 1) kopf(T.soll + j, T.koepfe[T.soll + j] || "schaf", true);
    // Von den Plätzen vorn sind so viele besetzt, wie Tiere da sind; ist der Zug grösser, steht ein Kopf für mehrere.
    const n = Math.min(PLATZ, Math.ceil(Math.min(T.hat, T.soll) * PLATZ / T.soll)); for (let i = n - 1; i >= 0; i -= 1) { const j = Math.min(T.soll - 1, Math.ceil(i * T.soll / PLATZ)); kopf(j, T.koepfe[j] || "schaf", voll && ueber > 2 && i % 2 === 0); }
    for (let w = 2; w >= 0; w -= 1) { const k = T.wipp[w], [x, y] = zuBild(VORN_X - LOK_B - w * WAGEN_B + T.dx, y0 + (faehrt ? Math.sin(state.zeit * 38 + w) * 0.012 : 0)); legeTeil(g, "wagen", x, y, ZG, { sy: 1 - 0.07 * Math.sin(k * Math.PI * 2) * k }); }
    const [x, y] = zuBild(VORN_X + T.dx, y0 + (faehrt ? Math.sin(state.zeit * 41) * 0.012 : 0)); legeTeil(g, "lok", x, y, ZG, { sy: 1 + (faehrt ? 0 : 0.008 * Math.sin(state.zeit * 7)) });
  }
  // Uhr und Tafel: wie lange noch, wie viele noch
  const zugZeit = (S) => (S.aus && S.grund === "zug" ? 0 : clamp(kern.zugRest(S) - (S.aus ? 0 : (state.demo ? state.demo.rest : state.rest) * kern.DT), 0, K.GEGEND_S));
  function maleUhr(S) {
    const { uhr: U, tafel: A } = view, T = ZUG.jetzt; if (!T) return; const rest = zugZeit(S), sek = Math.ceil(rest), eng = rest < 5.02 && T.hat < T.soll, puls = eng ? Math.max(0, 1 - (sek - rest) * 3.2) : 0, wiege = Math.sin(state.zeit * 1.1) * 0.012 + puls * 0.02 * Math.sin(state.zeit * 40);
    // Woran sie hängen (hoch) oder stehen (quer)
    if (view.neben) { const [, unten] = zuBild(0, 6.2), e = 0.0088, b = ATLAS.teile.pfosten[2] * e * view.s, h = ATLAS.teile.pfosten[3] * e * view.s; schatten(g, U.x, unten, b * 1.3); for (let y = unten - h; y > U.y - h; y -= h * 0.96) legeTeil(g, "pfosten", U.x, y, e); }
    else { g.lineCap = "round"; for (const [x, y] of [[A.x - A.b * 0.38, A.y - A.h * 0.3], [A.x + A.b * 0.38, A.y - A.h * 0.3], [U.x, U.y - U.d * 0.4]]) for (const [f, d] of [["#4a2b17", 4.5], ["#e0b26a", 2.2]]) { g.strokeStyle = f; g.lineWidth = d; g.beginPath(); g.moveTo(x, -20); g.lineTo(x, y); g.stroke(); } }
    // Die Uhr: Der farbige Teil ist die Zeit, die noch bleibt; er läuft leer.
    g.save(); g.translate(U.x, U.y); g.rotate(wiege); const gr = 1 + puls * 0.07; g.scale(gr, gr); legeTeil(g, "uhr", 0, 0, U.d / 246 / view.s);
    const r = U.d * 0.395, w = -Math.PI / 2 + TAU * rest / K.GEGEND_S; if (rest > 0.01) { g.globalAlpha = 0.85; g.fillStyle = eng ? "#e2573a" : "#f0b13f"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -Math.PI / 2, w); g.closePath(); g.fill(); g.globalAlpha = 1; g.lineJoin = "round"; g.strokeStyle = TINTE; g.lineWidth = Math.max(1.4, U.d * 0.022); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, 0); g.lineTo(Math.cos(w) * r, Math.sin(w) * r); g.stroke(); }
    schreibe(String(sek), 0, U.d * 0.02, U.d * (sek > 9 ? 0.44 : 0.52), "#fffaf0", TINTE); g.restore();
    // Die Tafel
    const k = Math.max(0, 1 - (state.zeit - T.neu) * 4), ueber = T.hat - T.soll; g.save(); g.translate(A.x, A.y); g.rotate(-wiege * 0.7); legeTeil(g, "tafel", 0, 0, A.b / 442 / view.s);
    if (ueber < 0) { const n = String(-ueber), fz = A.h * 0.5, eins = n === "1"; g.font = `800 ${fz * 0.72}px ${schriftArt()}`; const a = g.measureText("noch ").width, c = g.measureText(eins ? " Tier" : " Tiere").width; g.font = `900 ${fz * 1.25}px ${schriftArt()}`; const b = g.measureText(n).width, ganz = a + b + c, m = Math.min(1, A.b * 0.86 / ganz); g.scale(m, m); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#4a2b17"; const y = fz * 0.4; g.font = `800 ${fz * 0.72}px ${schriftArt()}`; g.fillText("noch ", -ganz / 2, y); g.fillText(eins ? " Tier" : " Tiere", -ganz / 2 + a + b, y); g.font = `900 ${fz * 1.25 * (1 + k * 0.12)}px ${schriftArt()}`; g.fillStyle = "#b8361f"; g.textAlign = "center"; g.fillText(n, -ganz / 2 + a + b / 2, y); }
    else { const fz = A.h * 0.42; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#2f6b2e"; g.font = `900 ${fz * (1 + k * 0.16)}px ${schriftArt()}`; g.fillText(ueber ? `voll! +${ueber}` : "Zug voll!", 0, A.h * 0.05, A.b * 0.86); g.fillStyle = "#4a2b17"; g.font = `700 ${A.h * 0.235}px ${schriftArt()}`; g.fillText("jedes weitere doppelt", 0, A.h * 0.31, A.b * 0.8); }
    g.restore();
  }
  function schreibe(text, x, y, fz, farbe, rand) { g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.font = `900 ${Math.round(fz)}px ${schriftArt()}`; g.lineWidth = Math.max(3, fz * 0.2); g.strokeStyle = rand; g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); }

  // ---------------------------------------------------------------------------
  // Der Reiter: eine Puppe mit Gelenken
  // ---------------------------------------------------------------------------
  // Das Pferd kommt aus dem Bogen (es tritt, stemmt sich, bäumt sich auf), der
  // Cowboy sitzt auf dem Sattel und besteht aus Teilen, die sich um Hüfte, Hals
  // und Schulter drehen. Masse in Einheiten des Reiters, ab der Hüfte.
  const EP = 0.0038125, SCHULTER = [-0.142, -0.36], FERN = [0.2, -0.406], HALS = [0.045, -0.525], HUTSITZ = [0.044, -0.329], HAND = 0.525, RUHE = 0.2535;
  const FIG = { arm: -1.8, vor: 0, kopf: 0, wurf: -9, fang: -9, pose: "s", i: 0, sattel: [0, -1.155], hand: [2, 9] };
  const drehe = ([x, y], w) => [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)];
  const pendel = (n, anzahl) => { const m = anzahl * 2 - 2, k = Math.floor(n) % m; return k < anzahl ? k : m - k; };
  const huefte = () => { const R = view.reiter; return [R.x + FIG.sattel[0] * R.g, R.y + (FIG.sattel[1] - 0.02) * R.g]; };
  function reiterTakt(S, dt) {
    const R = view.reiter, t = state.zeit, seitF = t - FIG.fang, seitW = t - FIG.wurf, zieht = S.zieht && !S.aus && S.seil.length >= 2, ruck2 = seitF >= 0 && seitF < 0.6;
    FIG.pose = ruck2 || (S.aus && S.grund === "stier") ? "z" : "s"; FIG.i = FIG.pose === "z" ? pendel(Math.max(0, S.aus ? (t - state.endet) * 20 : seitF * 26), 12) : pendel(t * 8, 16); FIG.sattel = ATLAS.reiter[`sattel_${FIG.pose}`][FIG.i];
    const [hx, hy] = huefte(); let arm, vor, kopf, eile = 15;
    if (S.aus && S.grund === "stier") { const Z = state.schluss, w = Z ? Math.atan2(Z.y - 0.5 - hy, Z.x - hx) : -0.5; arm = clamp(w, -2.4, 0.2); vor = 0.2; kopf = 0; eile = 24; }
    else if (seitF >= 0 && seitF < 0.5) { arm = -2.72; vor = -0.25 * (1 - weich((seitF - 0.24) / 0.26)); kopf = -0.12; eile = 26; }
    else if (zieht) { const [x, y] = spitze(S), dx = lerp(S.seil[0], x, 0.6) - hx, dy = lerp(S.seil[1], y, 0.6) - hy + 0.5, w = Math.atan2(dy, dx); arm = seitW >= 0 && seitW < 0.1 ? -2.8 : clamp(w, -2.5, 0.2); vor = clamp(dx * 0.022, -0.1, 0.15); kopf = clamp(w * 0.32, -0.42, 0.12); eile = 22; }
    else { arm = -1.95 + 0.17 * Math.sin(t * 12); vor = 0.03 * Math.sin(t * 1.7); kopf = -0.05 + 0.05 * Math.sin(t * 0.9); }
    const k = 1 - Math.exp(-dt * eile); FIG.arm += (arm - FIG.arm) * k; FIG.vor += (vor - FIG.vor) * k; FIG.kopf += (kopf - FIG.kopf) * k;
    const [sx, sy] = drehe(SCHULTER, FIG.vor); FIG.hand = [hx + (sx + Math.cos(FIG.arm) * HAND) * R.g, hy + (sy + Math.sin(FIG.arm) * HAND) * R.g];
  }
  // Das Seil in Ruhe: Es kreist über dem Hut. halb: 0 der Teil hinten, 1 der vorn
  function maleKreis(halb) {
    const R = view.reiter, t = state.zeit, [hx, hy] = FIG.hand, cx = hx + 0.12 * R.g, cy = hy - 0.2 * R.g, rx = 0.66 * R.g * (1 + 0.05 * Math.sin(t * 5)), ry = 0.17 * R.g, kipp = 0.12 * Math.sin(t * 6), P = [];
    const ort = (w) => { const a = Math.cos(w) * rx, b = Math.sin(w) * ry; return [cx + a * Math.cos(kipp) - b * Math.sin(kipp), cy + a * Math.sin(kipp) + b * Math.cos(kipp)]; };
    for (let i = 0; i <= 12; i += 1) P.push(...ort((halb ? 0 : Math.PI) + i / 12 * Math.PI)); seilStrich(P, false, 0.8, false);
    if (halb) { const w = (t * 11) % TAU, [kx, ky] = ort(w); seilStrich([hx, hy, lerp(hx, kx, 0.5) + 0.05, lerp(hy, ky, 0.5) + 0.06, kx, ky], false, 0.8, false); g.lineWidth = Math.max(3, view.s * 0.12); g.strokeStyle = "#4a2b17"; const [bx, by] = zuBild(kx, ky); g.beginPath(); g.arc(bx, by, view.s * 0.1, 0, TAU); g.stroke(); }
  }
  // ohne: nur das Pferd · traurig: der Zug ist weg · pose, i: ein bestimmtes Bild des Pferds
  function maleReiter(S, o = {}) {
    const R = view.reiter, [x, y] = zuBild(R.x, R.y), u = view.s * R.g, kreist = !S.aus && !S.zieht && !o.ohne && state.zeit - FIG.fang > 0.62; if (kreist) maleKreis(0);
    schatten(g, x, y, u * 0.95); const pose = o.pose || FIG.pose, F = rossBild(pose); if (F) lege(g, F, Math.min(F.n - 1, o.i ?? FIG.i), x, y);
    // Das aufgerollte Seil am Sattel: Je länger die Schlinge, desto weniger Ringe hängen noch da.
    const ringe = (a, b) => { const rest = S.aus ? 0.5 : 1 - S.lang / K.SEIL, n = Math.ceil(rest * 6); for (let i = 0; i < n; i += 1) { const rr = u * (0.095 + 0.017 * i) * (i === n - 1 ? 0.75 + 0.25 * (rest * 6 - i) : 1); g.lineWidth = u * 0.05; g.strokeStyle = "#4a2b17"; g.beginPath(); g.ellipse(a, b + i * 0.018 * u, rr * 0.8, rr * 1.25, 0.15, 0, TAU); g.stroke(); g.lineWidth = u * 0.028; g.strokeStyle = i % 2 ? "#e0b26a" : "#f2cf92"; g.stroke(); } };
    if (o.ohne) return; const [hx, hy] = huefte(), [px, py] = zuBild(hx, hy), e = EP * R.g, vor = FIG.vor, an = (p, w = vor) => { const [a, b] = drehe(p, w); return [px + a * u, py + b * u]; };
    if (o.traurig) { legeTeil(g, "bein", px, py, e, {}); ringe(px + 0.33 * u, py + 0.42 * u); const seufz = Math.sin(state.zeit * 2.4) * 0.012; legeTeil(g, "traurig", px + 0.02 * u, py + 0.05 * u, 0.0038 * R.g, { sy: 1 + seufz, sx: 1 - seufz }); return; }
    const [ax, ay] = an(FERN); legeTeil(g, "faust", ax, ay, e * 0.94, { dreh: 0.28 + vor * 0.5 });
    // Der Wurfarm: Zeigt er hinauf, liegt der Ellbogen hinten; steil nach oben geht er hinter dem Kopf durch, nie vor dem Gesicht.
    const [sx, sy] = an(SCHULTER), w = FIG.arm, arm = () => legeTeil(g, "faust", sx, sy, e, w < -0.95 ? { dreh: w + RUHE, sy: -1 } : { dreh: w - RUHE }), hinten = w > -1.8 && w < -0.6;
    legeTeil(g, "bein", px, py, e, {}); ringe(px + 0.3 * u, py + 0.4 * u); legeTeil(g, "rumpf", px, py, e, { dreh: vor }); if (hinten) arm();
    const [kx, ky] = an(HALS), kw = vor * 0.5 + FIG.kopf; legeTeil(g, "kopf", kx, ky, e, { dreh: kw }); const [ux, uy] = drehe(HUTSITZ, kw), nick = Math.max(0, 1 - Math.abs(state.zeit - FIG.fang - 0.16) * 6); legeTeil(g, "hut", kx + ux * u, ky + (uy - nick * 0.07) * u, e, { dreh: kw });
    if (!hinten) arm(); if (kreist) maleKreis(1);
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Nur fürs Bild: wohin ein Tier schaut, Fänge, die eben eingeholt werden,
  // fallengelassene Seile, Blitze.
  const BLICK = new Map(); let FAENGE = [], SEILE = [], blitzT = 0, hufT = 0, muhT = 4, taktT = 0, uhrT = 0, blitzZug = null;
  const blickVon = (q) => { let b = BLICK.get(q.nr); if (!b) { b = { dir: Math.abs(q.vx) > 0.05 ? Math.sign(q.vx) : q.nr % 2 ? 1 : -1, v: (q.nr * 0.37) % 1, pose: "", seit: -9 }; BLICK.set(q.nr, b); } const vx = q.modus === "scharrt" ? q.dx : q.vx; if (Math.abs(vx) > (q.modus === "scharrt" ? 0 : 0.14)) b.dir = Math.sign(vx); return b; };
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); maleLand(S);
    g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    if (!bereit) return; if (ZUG.alt) maleZug(ZUG.alt); if (ZUG.jetzt) maleZug(ZUG.jetzt);
    maleWelt(S, f); maleTeile(); maleWetter(S); maleUhr(S); for (const F of FAENGE) maleFang(F); maleSchluss(S); maleZahlen();
  }
  const wandT = (S) => (S.wand ? clamp((S.tick + (S.aus ? 0 : state.demo ? state.demo.rest : state.rest) - S.wand) * kern.DT / K.WAND_S, 0, 1) : 0);
  const wandX = (S) => -2 + wandT(S) * (K.B + 4);
  // Über die ganze Breite des Bildschirms: Der Staub kommt von ganz links und geht ganz rechts hinaus.
  const wandBild = (S) => { const t = wandT(S), x = zuBild(wandX(S), 0)[0]; return t < 0.25 ? lerp(-90, x, t / 0.25) : t > 0.75 ? lerp(x, view.cssW + 90, (t - 0.75) / 0.25) : x; };
  const gegendJetzt = (S) => kern.GEGENDEN[S.gegend % kern.GEGENDEN.length], gegendBald = (S) => kern.GEGENDEN[(S.gegend + 1) % kern.GEGENDEN.length];
  // Zieht der Staub durch, wechselt der Boden hinter ihm, und der Himmel blendet über.
  function maleLand(S) {
    const w = view.cssW, h = view.cssH, d = view.dpr, o = Math.floor(view.oy + view.s * 0.18), leg = (c, x0, x1, y0, y1) => { if (x1 > x0) g.drawImage(c, x0 * d, y0 * d, (x1 - x0) * d, (y1 - y0) * d, x0, y0, x1 - x0, y1 - y0); }, jetzt = land(gegendJetzt(S));
    if (!S.wand) { leg(jetzt, 0, w, 0, h); return; } const x = clamp(Math.round(wandBild(S)), 0, w), bald = land(gegendBald(S)); leg(jetzt, 0, w, 0, o); g.globalAlpha = wandT(S); leg(bald, 0, w, 0, o); g.globalAlpha = 1; leg(jetzt, x, w, o, h); leg(bald, 0, x, o, h);
  }
  function maleWasser(S) {
    const F = kern.FURT, an = (x) => (S.wand && x < wandX(S) ? gegendBald(S) : gegendJetzt(S)) === "furt"; g.strokeStyle = "#f2fdfc"; g.lineCap = "round"; g.lineWidth = Math.max(1.6, view.s * 0.05);
    for (let i = 0; i < 16; i += 1) { const r = view.rechts - view.links, x = view.links + ((i * 0.618 * r + state.zeit * (0.5 + 0.1 * (i % 4))) % r), y = F.von + 0.3 + (i * 0.731 % 1) * (F.bis - F.von - 0.5); if (!an(x)) continue; const [bx, by] = zuBild(x, y), l = view.s * (0.35 + 0.25 * Math.sin(state.zeit + i)); g.globalAlpha = 0.45 + 0.3 * Math.sin(state.zeit * 2 + i); g.beginPath(); g.moveTo(bx - l, by); g.quadraticCurveTo(bx, by - 2.5, bx + l, by); g.stroke(); } g.globalAlpha = 1;
  }
  // Wie weit ein Tier mit einem ganzen Schritt kommt, im Gehen und im Rennen
  const WEITE = { schaf: { w: 0.62, l: 1.25 }, kalb: { w: 0.85, l: 1.6 }, kuh: { w: 1.15, l: 2.1 }, pferd: { w: 1.5, l: 2.6 }, gold: { w: 1.5, l: 2.6 }, stier: { w: 1.6, l: 2.7 }, hund: { l: 1.3 } };
  function haltung(q, v) {
    const b = blickVon(q), zeit = state.endet || state.zeit; if (q.modus === "scharrt") return ["r", Math.floor(zeit * 16) % 12];
    if (v < 0.13) { if (q.art === "stier") return ["w", 0]; return (zeit * 0.22 + b.v) % 1 < 0.64 ? ["g", pendel(zeit * 7 + b.v * 18, 10)] : ["s", 0]; }
    const p = v > (q.art === "schaf" || q.art === "kalb" ? 1.5 : 1.9) ? "l" : "w", n = ATLAS.tiere[q.art === "gold" ? "pferd" : q.art][p][4]; return [p, Math.floor(q.weg / WEITE[q.art][p] * n) % n];
  }
  const farbeVon = (q) => (q.art === "pferd" ? q.nr % 3 : 0);
  function maleTier(S, q, f) {
    const x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), v = Math.sqrt(q.vx * q.vx + q.vy * q.vy), b = blickVon(q), [bx, by] = zuBild(x, y), [pose, i] = haltung(q, v), F = figur(q.art, pose, farbeVon(q)); if (!F) return;
    // Ausserhalb der Weide liegt Dunst: Sie treten daraus hervor.
    const raus = Math.max(-0.2 - x, x - K.B - 0.2, 0), da = clamp(1.15 - raus * 0.75, 0, 1) * clamp((y + 0.35) / 0.6, 0, 1); if (da <= 0) return;
    // Wechselt die Haltung, federt es kurz: So springt das Bild nicht.
    if (b.pose !== pose) { b.pose = pose; b.seit = state.zeit; } const fed = clamp((state.zeit - b.seit) / 0.18, 0, 1), sy = (1 - 0.1 * Math.sin(fed * Math.PI)) * (q.art === "stier" && v < 0.13 ? 1 + 0.012 * Math.sin(state.zeit * 4 + q.nr) : 1);
    let hopp = 0; if (q.modus === "flieht") { const t = 1 - (q.bis - S.tick) / 34; if (t < 0.5) hopp = Math.sin(t * TAU) * 0.22; } const zitter = q.modus === "scharrt" ? Math.sin(state.zeit * 60) * 1.2 : 0, r = view.s * kern.ART[q.art].r;
    if (q.nass) { g.globalAlpha = da; lege(g, F, i, bx, by - hopp * view.s, { dir: b.dir, sy, nass: q.art === "schaf" || q.art === "kalb" ? 0.14 : 0.26 }); g.globalAlpha = 0.85 * da; g.strokeStyle = "#f2fdfc"; g.lineWidth = Math.max(1.6, view.s * 0.055); g.beginPath(); g.ellipse(bx, by - view.s * (hopp + 0.02), r * (1.15 + 0.08 * Math.sin(state.zeit * 6 + q.nr)), view.s * 0.13, 0, 0, TAU); g.stroke(); }
    else { schatten(g, bx, by, r * 1.35, da); g.globalAlpha = da; lege(g, F, i, bx + zitter, by - hopp * view.s, { dir: b.dir, sy }); }
    g.globalAlpha = 1;
  }

  // Das Seil: gedrehter Hanf. Drei Striche – Umriss, Seil, helle Windung.
  function seilStrich(P, zu, dick = 1, schatten2 = true) {
    if (P.length < 4) return; const s = view.s, d = Math.max(2.4, s * 0.105) * dick, weg = (dy) => { g.beginPath(); const n = P.length; let [x, y] = zuBild(P[0], P[1]); g.moveTo(x, y + dy); for (let i = 2; i < n; i += 2) { [x, y] = zuBild(P[i], P[i + 1]); g.lineTo(x, y + dy); } if (zu) g.closePath(); };
    g.lineJoin = "round"; g.lineCap = "round"; if (schatten2) { g.globalAlpha = 0.22; g.strokeStyle = "#1a0f18"; g.lineWidth = d * 1.1; weg(s * 0.27); g.stroke(); g.globalAlpha = 1; }
    weg(0); g.strokeStyle = "#3a2013"; g.lineWidth = d * 1.85; g.stroke(); g.strokeStyle = "#e0b26a"; g.lineWidth = d; g.stroke(); g.strokeStyle = "#fff0c8"; g.lineWidth = d * 0.5; g.setLineDash([d * 0.9, d * 1.15]); g.stroke(); g.setLineDash([]);
  }
  // Vom Reiter bis zum Anfang der Schlinge: ein Bogen durch die Luft.
  function seilBogen(ax, ay, bx, by, hoch, dick = 0.8) { const P = [], n = 16, schw = Math.sin(state.zeit * 9) * 0.1; for (let i = 0; i <= n; i += 1) { const t = i / n, b = 4 * t * (1 - t); P.push(ax + (bx - ax) * t + schw * Math.sin(t * 9 - state.zeit * 12) * b, ay + (by - ay) * t - hoch * b); } seilStrich(P, false, dick, false); }
  const handOrt = () => FIG.hand;
  // Der Finger, wie er jetzt gerade ist: Das Seil klebt ohne Verzug an ihm.
  function spitze(S) { if (state.phase === "spiel" && !state.autopilot && !state.endet && finger.id !== null) { const [x, y] = zuWelt(finger.x, finger.y); return [clamp(x, 0, K.B), clamp(y, 0, K.H)]; } return [S.fx, S.fy]; }
  function maleSeil(S) {
    if (S.aus || !S.zieht || S.seil.length < 2) return; const [x, y] = spitze(S), P = [...S.seil, S.fx, S.fy, x, y], [hx, hy] = handOrt(); g.globalAlpha = 0.85; seilBogen(hx, hy, P[0], P[1], 1.1, 0.55); g.globalAlpha = 1;
    seilStrich(P, false); const [ax, ay] = zuBild(P[0], P[1]), s = view.s;
    // Die Öse am Anfang: Dorthin muss man zurück.
    g.lineWidth = Math.max(4.4, s * 0.185); g.strokeStyle = "#3a2013"; g.beginPath(); g.arc(ax, ay, s * 0.17, 0, TAU); g.stroke(); g.lineWidth = Math.max(2.2, s * 0.09); g.strokeStyle = "#f0c987"; g.stroke();
    if (state.demo) { const [bx, by] = zuBild(x, y); g.globalAlpha = 0.85; fleck(g, bx, by, s * 0.3, s * 0.3, "rgba(255,250,235,.55)"); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(bx, by, s * 0.4, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
  // Ein Fang: Die Schlinge zieht sich zusammen, dann fliegt eines nach dem
  // anderen in hohem Bogen in seinen Wagen.
  const ENG_S = 0.22, FLUG = 0.58;
  function fangTakt(F, dt) {
    F.t += dt; for (const q of F.tiere) if (!q.da && F.t >= q.ab + FLUG) { q.da = true; const T = [ZUG.jetzt, ZUG.alt].find((Z) => Z?.nr === F.nr); if (!T) continue; const p = platz(T, T.hat); einsteigen(T, q.art); if (!state.stumm) { for (let i = 0; i < 4; i += 1) teil(p.x + zufallig(-0.2, 0.2), p.y, zufallig(-1, 1), zufallig(-1.4, -0.4), 0.45, 0.07, "#f0d58a", { fall: 4, eckig: true, w: Math.random() * 3, wd: 8 }); ton("lasso.huf", { hoehe: zufallig(1, 1.3), laut: 0.5 }, 45); } }
  }
  function maleFang(F) {
    const t = F.t, [hx, hy] = handOrt(), w1 = weich(t / 0.2), eng = 1 - 0.7 * w1, heim = clamp((t - ENG_S) / 0.24, 0, 1), h2 = heim * heim;
    for (const q of F.tiere) {
      if (q.da) continue; const ex = q.x - F.x, ey = q.y - F.y, i = q.i, m = Math.min(1, 0.55 / Math.max(0.4, Math.abs(ex) + Math.abs(ey))) * 0.8, sx = F.x + lerp(ex, ex * m + Math.cos(i * 2.4) * 0.13 * Math.sqrt(i), w1), sy = F.y + lerp(ey, ey * m + 0.2 + Math.sin(i * 2.4) * 0.13 * Math.sqrt(i), w1), k = clamp((t - q.ab) / FLUG, 0, 1), B = figur(q.art, "l", q.v); if (!B) continue; const bild = Math.floor(t * 22 + i * 3) % B.n;
      if (!k) { const [x, y] = zuBild(sx, sy); lege(g, B, bild, x, y - Math.abs(Math.sin(t * 17 + i * 3)) * 0.16 * view.s, { dir: q.dir, dreh: Math.sin(t * 13 + i * 3) * 0.14 }); continue; }
      const T = [ZUG.jetzt, ZUG.alt].find((Z) => Z?.nr === F.nr), Z = T ? platz(T, T.hat + (q.rang || 0)) : { x: 5, y: -1 }, [x, y] = zuBild(lerp(sx, Z.x, k), lerp(sy, Z.y + 0.1, k) - (0.8 + sy * 0.12) * 4 * k * (1 - k)); lege(g, B, bild, x, y, { dir: Z.x > sx ? 1 : -1, g: lerp(1, 0.4, k * k), dreh: (Z.x > sx ? 1 : -1) * TAU * weich(k) });
    }
    if (heim < 1) { const cx = lerp(F.x, hx, h2), cy = lerp(F.y, hy, h2), kl = eng * (1 - 0.75 * heim); if (heim < 0.9) seilStrich(F.form.map((q, i) => (i % 2 ? cy + (q - F.y) * kl : cx + (q - F.x) * kl)), true, 1, false); seilBogen(hx, hy, cx, cy, 0.5 * (1 - h2), 1); }
  }
  // Ein Wölkchen mit Umriss, wie im Comic, je Farbe einmal gemalt
  const WOLKE = new Map(); function wolke(farbe) {
    let c = WOLKE.get(farbe); if (c) return c; c = leinwand(72, 72); const q = c.getContext("2d"), P = [[36, 40, 19], [22, 38, 13], [50, 39, 13], [30, 25, 13], [44, 26, 12]], hex = /^#[0-9a-f]{6}$/i.test(farbe) ? farbe : "#e8dcc0";
    for (const [f, d, r] of [[misch(hex, "#5a3a2a", 0.5), 0, 2.6], [misch(hex, "#8a6a50", 0.16), 0, 0], [hex, -3, -3]]) for (const [x, y, rr] of P) fleck(q, x + d * 0.7, y + d, rr + r, rr + r, f); WOLKE.set(farbe, c); return c;
  }
  // Eine grosse Staubwolke aus dem Bogen, in der Farbe der Gegend und gleich in der Grösse des Bildschirms (b Bildpunkte breit)
  function staubWolke(nr, farbe, b) {
    const key = `staub${nr}/${farbe}/${b}`; let c = FIGUR.get(key); if (c) return c; const B = BILD.get("teile"), [x, y, w, h] = ATLAS.teile[`staub${nr}`]; if (!B) return wolke(farbe); c = leinwand(b, b * h / w); const q = c.getContext("2d"), male = () => q.drawImage(B, x, y, w, h, 0, 0, c.width, c.height); q.imageSmoothingQuality = "high";
    male(); q.globalCompositeOperation = "multiply"; q.fillStyle = misch(farbe, "#ffffff", 0.35); q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = "destination-in"; male(); FIGUR.set(key, c); return c;
  }
  // Der ganze Wall in zwei Lagen, die gegeneinander rollen: So bleibt er flüssig.
  function staubWand(k, farbe) {
    const key = `wand${k}/${farbe}`; let c = FIGUR.get(key); if (c) return c; const s = view.s * view.dpr, h = canvas.height - view.oy * view.dpr; c = leinwand(s * 7.2, h + s * 2.6); const q = c.getContext("2d"), n = 9;
    for (let i = 0; i < n; i += 1) { const j = i * 2 + k, B = staubWolke(j % 2 + 1 === 1 ? 1 + i % 2 : 2 - i % 2, j % 3 ? farbe : misch(farbe, "#ffffff", 0.5), Math.round(s * [4.1, 5.1, 5.9][j * 2 % 3])); q.drawImage(B, Math.round(c.width / 2 + Math.sin(j * 2.3) * s * 0.6 - B.width / 2), Math.round((j / (n * 2)) * (h + s * 0.6) + s * 2.1 - B.height * 0.62)); }
    FIGUR.set(key, c); return c;
  }
  const nebenBild = [];
  function maleWelt(S, f) {
    const s = view.s; if (gegendJetzt(S) === "furt" || (S.wand && gegendBald(S) === "furt")) maleWasser(S);
    // Alles, was steht und geht, von hinten nach vorn
    const D = nebenBild; D.length = 0; for (const q of S.tiere) if (!(S.aus && state.schluss?.nr === q.nr)) D.push([lerp(q.py, q.y, f), 0, q]);
    for (const [i, n] of [[0, gegendJetzt(S)], [1, gegendBald(S)]]) if (i === 0 || S.wand) for (const F of kern.FELSEN[n] || []) if (!S.wand || (F.x < wandX(S)) === (i === 1)) D.push([F.y + F.r * 0.35, 1, F, n]);
    if (S.hund) D.push([lerp(S.hund.py, S.hund.y, f), 2, S.hund]);
    D.sort((a, b) => a[0] - b[0]);
    for (const [, art, q, n] of D) {
      if (art === 0) maleTier(S, q, f);
      else if (art === 1) { const [x, y] = zuBild(q.x, q.y); if (n === "lager") maleFeuer(x, y + s * 0.3, s); else { schatten(g, x, y + q.r * 0.62 * s, q.r * 1.5 * s); if (q.r >= 1) legeTeil(g, "fels2", x, y + q.r * 0.72 * s, q.r * 0.0088); else legeTeil(g, "fels1", x, y + q.r * 0.72 * s, q.r * 0.0098, { dir: q.x < 3 ? 1 : -1 }); } }
      else { const F = figur("hund", "l"), x = lerp(q.px, q.x, f), y = lerp(q.py, q.y, f), [bx, by] = zuBild(x, y), da = clamp(1.3 - Math.max(-x, x - K.B, 0), 0, 1); if (!F) continue; schatten(g, bx, by, s * 0.4, da); g.globalAlpha = da; lege(g, F, Math.floor(q.weg / WEITE.hund.l * F.n) % F.n, bx, by, { dir: q.x < q.px ? -1 : 1 }); g.globalAlpha = 1; }
    }
    for (const L of SEILE) { g.globalAlpha = 1 - L.t / L.max; const k = L.t / L.max, P = L.weg ? L.form.map((q, i) => (i % 2 ? q + k * k * 0.5 : q)) : L.form; seilStrich(P, false, 1 - k * 0.4, false); } g.globalAlpha = 1;
    maleSeil(S);
    if (!(S.aus && state.schluss && state.endet)) maleReiter(S);
  }

  // Staub, Regen, Blitz
  function maleWetter(S) {
    const w = view.cssW, h = view.cssH, t = state.zeit, s = view.s; const an = (n) => (gegendJetzt(S) === n ? 1 - wandT(S) : 0) + (S.wand && gegendBald(S) === n ? wandT(S) : 0), regen = an("gewitter");
    if (regen > 0.05) { g.strokeStyle = "#f4fbff"; g.globalAlpha = 0.45 * regen; g.lineWidth = 1.5; g.lineCap = "round"; g.beginPath(); for (let i = 0; i < 70; i += 1) { const x = ((i * 0.618 * w * 1.3 - t * 190) % (w * 1.2) + w * 1.2) % (w * 1.2), y = (i * 0.371 * h + t * 900) % h; g.moveTo(x, y); g.lineTo(x - 4, y + 17); } g.stroke(); g.globalAlpha = 1; }
    if (blitzT > 0 && blitzZug) { g.lineJoin = "round"; g.lineCap = "round"; g.globalAlpha = Math.min(1, blitzT * 4); for (const [f, d] of [[TINTE, 10], ["#ffd84a", 6], ["#fffbe0", 2]]) { g.strokeStyle = f; g.lineWidth = d; g.beginPath(); blitzZug.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.globalAlpha = Math.max(0, blitzT - 0.25) * 0.7; g.fillStyle = "#f3f0ff"; g.fillRect(-12, -12, w + 24, h + 24); }
    // Der Staubwall zwischen zwei Gegenden: lauter Comicwolken, die vorüberrollen.
    if (S.wand) { const x = wandBild(S), A = LANDART[gegendBald(S)].staub; for (const k of [0, 1]) { const c = staubWand(k, A), bb = c.width / view.dpr; g.drawImage(c, Math.round((x - bb / 2 + Math.sin(t * 6 + k * 2.4) * s * 0.34) * view.dpr) / view.dpr, Math.round((view.oy - s * 1.6 + Math.cos(t * 5 + k * 2) * s * 0.14) * view.dpr) / view.dpr, bb, c.height / view.dpr); } }
    g.globalAlpha = 1;
  }

  // --- Die drei Enden -------------------------------------------------------
  // Es liegt nur im Bild, die Welt selbst steht. EF: Einheiten je Punkt der
  // drei Figuren, die einmal ganz gezeichnet sind (gezogen, fliegt, sitzt).
  const EF = 0.0044;
  function hut(x, y, w) { const [a, b] = zuBild(x, y); legeTeil(g, "hut", a, b, EP * view.reiter.g, { dreh: w }); }
  function maleSchluss(S) {
    if (!S.aus || !state.endet || !state.schluss) return; const t = state.zeit - state.endet, s = view.s, R = view.reiter;
    if (S.grund === "zug") { maleReiter(S, { traurig: t > 0.45 }); return; } if (S.grund === "hoerner") { maleUmgerannt(S, state.schluss, t); return; }
    const Z = state.schluss, [hx, hy] = handOrt(), weg = clamp((t - 0.42) / 1.5, 0, 1), lauf2 = weg * weg * 0.5 + weg * 0.5, dir = Z.dir, bx = Z.x + dir * lauf2 * Z.strecke, by = lerp(Z.y, Z.y - 0.6, lauf2), steigt = t < 0.42 ? Math.sin(clamp(t / 0.42, 0, 1) * Math.PI) : 0;
    // Das Pferd bäumt sich auf, sobald der Sattel leer ist.
    if (t < 0.5) maleReiter(S); else if (t < 1.4) maleReiter(S, { ohne: true, pose: "b", i: Math.floor((t - 0.5) * 17) }); else maleReiter(S, { ohne: true, pose: "s", i: pendel(t * 8, 16) });
    // Der Reiter am Seil: erst reisst es ihn hoch, dann rutscht er auf dem Bauch hinterher.
    const rx0 = R.x, ry0 = R.y - 1.35 * R.g, nach = clamp((t - 0.5) / 1.35, 0, 1), n2 = nach * nach * 0.4 + nach * 0.6, cx = lerp(rx0, bx - dir * 3, Math.min(1, n2 * 1.15)), cy = lerp(ry0, by + 0.35, weich(n2 * 1.7)) - Math.sin(clamp(nach * 2.1, 0, 1) * Math.PI) * 1.7;
    const [px, py] = zuBild(bx, by), F = figur("stier", t < 0.42 ? "w" : "l"), kopfX = bx + dir * 0.75, kopfY = by - 1.0;
    if (t > 0.5) seilBogen(cx + dir * 0.9 * R.g, cy - 0.1, kopfX, kopfY, 0.12 * (1 - nach), 1); else seilBogen(hx, hy, Z.x, Z.y - 0.5, 0.4 * (1 - weich(t / 0.35)), 1);
    schatten(g, px, py, s * 0.95); if (F) lege(g, F, t < 0.42 ? 0 : Math.floor(t * 26) % F.n, px, py - steigt * 0.25 * s, { dir, dreh: -dir * steigt * 0.42 });
    if (t < 0.6) { const e = 1 - 0.72 * weich(t / 0.32); seilStrich(Z.form.map((q, i) => (i % 2 ? (by - 0.55) + (q - Z.my) * e : bx + (q - Z.mx) * e)), true, 1, false); } else { const [ox, oy] = zuBild(kopfX, kopfY); g.strokeStyle = "#3a2013"; g.lineWidth = s * 0.18; g.beginPath(); g.ellipse(ox, oy, s * 0.17, s * 0.42, dir * 0.3, 0, TAU); g.stroke(); g.strokeStyle = "#e0b26a"; g.lineWidth = s * 0.095; g.stroke(); }
    if (t > 0.5) { const [qx, qy] = zuBild(cx, cy); legeTeil(g, "gezogen", qx, qy, EF * R.g, { dir, dreh: dir * (nach < 0.42 ? -0.5 + nach * 1.2 : 0.05 * Math.sin(t * 40)) });
      // Der Hut kommt nicht mit.
      const hu = clamp((t - 0.5) / 0.95, 0, 1); hut(lerp(rx0, rx0 + dir * 1.9, hu), lerp(ry0 - 0.9, Math.min(R.y - 0.3, view.unten - 0.35), hu * hu) - Math.sin(hu * Math.PI) * 1.3, hu < 1 ? hu * 7 * dir : 0.1); }
  }
  // Umgerannt: Er kommt vom Platz vor dem Reiter auf ihn zu; beim Stoss geht das
  // Pferd durch, und der Reiter fliegt in hohem Bogen ins Gras.
  const STOSS_S = 0.42, FLUG_S = 0.8;
  const stossOrt = (Z, t) => { const R = view.reiter, k = clamp(t / STOSS_S, 0, 1), k2 = k * (0.35 + 0.65 * k), nach = weich((t - STOSS_S) / 0.5); return [lerp(Z.x, R.x + 1.55, k2) - nach * 1.3, lerp(Z.y, R.y - 0.35, k2) + nach * 0.1]; };
  const flugOrt = (t) => { const R = view.reiter, k = clamp((t - STOSS_S) / FLUG_S, 0, 1); return [lerp(R.x, R.x + 4.6, k), lerp(R.y - 1.4 * R.g, Math.min(R.y - 0.9, view.unten - 0.5), k) - 4 * 2.3 * k * (1 - k)]; };
  function maleUmgerannt(S, Z, t) {
    const R = view.reiter, s = view.s, u = Math.max(0, t - STOSS_S), [sx, sy] = stossOrt(Z, t), stier = () => { const [x, y] = zuBild(sx, sy), F = figur("stier", u > 0.55 ? "w" : "l"); schatten(g, x, y, s * 0.95); if (F) lege(g, F, u > 0.55 ? 0 : Math.floor(t * 26) % F.n, x, y, { dir: -1, dreh: u > 0 && u < 0.3 ? 0.3 * Math.sin(u / 0.3 * Math.PI) : 0 }); };
    if (!u) { maleReiter(S); stier(); return; }
    // Das Pferd: steigt und galoppiert nach links davon.
    const [px, py] = zuBild(R.x - 1.6 * u - 7 * u * u, R.y - 0.25 * Math.sin(clamp(u / 0.25, 0, 1) * Math.PI)), P = rossBild("l"); if (P) lege(g, P, Math.floor(t * 24) % P.n, px, py, { dir: -1, dreh: 0.35 * Math.max(0, 1 - u / 0.35) }); stier();
    const k = clamp(u / FLUG_S, 0, 1), [fx, fy] = flugOrt(t), [qx, qy] = zuBild(fx, fy), m = s * R.g;
    if (k < 1) legeTeil(g, "fliegt", qx, qy - m * 0.4, EF * R.g, { dreh: k * TAU * 1.02 }); else { const p = Math.max(0, 1 - (u - FLUG_S) * 5); schatten(g, qx, qy, m * 0.75); legeTeil(g, "sitzt", qx, qy + m * 0.05, EF * R.g, { sy: 1 - 0.2 * p, sx: 1 + 0.12 * p }); sterne(qx + m * 0.02, qy - m * 1.16, m * 0.42); }
    // Der Hut segelt hinterher.
    const h = clamp(u / 1.15, 0, 1); hut(lerp(R.x, R.x + 2.6, h), lerp(R.y - 2.1 * R.g, Math.min(R.y - 0.4, view.unten - 0.3), h * h) - Math.sin(h * Math.PI) * 1.9, h < 1 ? h * 9 : 0.1);
  }
  // Sterne, die um den Kopf kreisen
  function sterne(x, y, r) { for (let i = 0; i < 4; i += 1) { const w = state.zeit * 5 + i * TAU / 4, a = x + Math.cos(w) * r, b = y + Math.sin(w) * r * 0.32, e = r * (0.26 + 0.07 * Math.sin(w)); g.beginPath(); for (let j = 0; j < 10; j += 1) { const v = j * TAU / 10 - Math.PI / 2 + w * 0.3, q = j % 2 ? e * 0.45 : e; g[j ? "lineTo" : "moveTo"](a + Math.cos(v) * q, b + Math.sin(v) * q); } g.closePath(); g.lineJoin = "round"; g.lineWidth = Math.max(1.5, r * 0.09); g.strokeStyle = TINTE; g.stroke(); g.fillStyle = "#ffd34a"; g.fill(); } }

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
      if (e.art === "wurf") { FIG.wurf = state.zeit; ton("lasso.wurf", { hoehe: zufallig(0.94, 1.06) }, 120); }
      else if (e.art === "fang") {
        FIG.fang = state.zeit; const je = Math.min(0.07, 0.5 / e.n);
        FAENGE.push({ form: e.form, x: e.x, y: e.y, t: 0, nr: e.zug, leben: ENG_S + je * e.n + FLUG + 0.05, tiere: e.tiere.map((q, i) => ({ ...q, i, ab: ENG_S + je * i, da: false, dir: Math.abs(q.vx) > 0.1 ? Math.sign(q.vx) : i % 2 ? 1 : -1, v: q.art === "pferd" ? i % 3 : 0 })) });
        const gross = e.n >= 4, y = Math.max(1.2, e.y - 0.7); zahl(`+${e.punkte}`, e.x, y, gross ? "#ffd75a" : "#fff6df", Math.min(1.7, 0.72 + e.n * 0.11)); if (e.ueber) zahl(`${e.ueber} ${e.ueber > 1 ? "zählen" : "zählt"} doppelt`, e.x, y + 0.75 + e.n * 0.05, "#c9f0a0", 0.44); else if (e.n > 1) zahl(`${e.n} auf einmal`, e.x, y + 0.75 + e.n * 0.05, "#ffe9bd", 0.42);
        if (e.voll) { zahl("Der Zug ist voll!", K.B / 2, 1.2, "#c9f0a0", 0.95); ton("lasso.pfeife", { laut: 0.55, hoehe: 1.12 }, 900); }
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
      else if (e.art === "grollen") { ton("lasso.grollen"); ruck(0.3); } else if (e.art === "staub") ton("lasso.staub"); else if (e.art === "abfahrt") { ton("lasso.pfeife", {}, 900); ton("lasso.dampf", { laut: 0.9 }, 900); }
      else if (e.art === "blitz") { blitzT = 0.55; const [x, y] = zuBild(e.x, e.y); blitzZug = Array.from({ length: 8 }, (_, i) => [x + (i === 7 ? 0 : zufallig(-22, 22)) + (7 - i) * 5, (y + 12) * i / 7 - 12]); staub(S, e.x, e.y, 10, 2.4); ton("lasso.blitz"); ruck(0.55); }
    }
    S.ereignis.length = 0;
  }
  // Was fürs Bild weiterläuft: Fänge, Staub unter Hufen, Dampf, der Rauch beim Lager
  function bildTakt(dt) {
    const S = lauf(); if (!S) return; const still = S.aus; blitzT = Math.max(0, blitzT - dt); if (gegendJetzt(S) === "lager" && !S.wand && Math.random() < dt * 7) teil(5.2 + zufallig(-0.12, 0.12), 4.55, zufallig(0.05, 0.4), -0.9, zufallig(1, 1.7), zufallig(0.16, 0.3), "#dcdad6", { bremse: 0.3, fall: -0.2, weich: true });
    for (const F of FAENGE) fangTakt(F, dt); FAENGE = FAENGE.filter((F) => F.t < F.leben); for (const L of SEILE) L.t += dt; SEILE = SEILE.filter((L) => L.t < L.max);
    zugTakt(S, dt); reiterTakt(S, dt);
    // Die letzten fünf Sekunden hört man, solange der Zug nicht voll ist.
    const sek = Math.ceil(zugZeit(S)); if (sek !== uhrT) { if (sek < uhrT && sek > 0 && sek <= 5 && !still && S.zug.hat < S.zug.soll) ton("lasso.uhr", { laut: 1 - sek * 0.1, hoehe: 1.1 - sek * 0.03 }, 200); uhrT = sek; }
    if (still && S.grund === "hoerner") {
      if (!state.schluss || !state.endet) return; const Z = state.schluss, t = state.zeit - state.endet, vor = t - dt, um = (a) => vor < a && t >= a;
      if (t < STOSS_S && Math.random() < dt * 60) { const [x, y] = stossOrt(Z, t); staub(S, x + 0.8, y, 2, 1.4); } if (um(STOSS_S)) { const [x, y] = stossOrt(Z, t); staub(S, x - 0.8, y - 0.3, 16, 3); ruck(0.9); } if (um(STOSS_S + FLUG_S)) { const [x, y] = flugOrt(t); staub(S, x, y + 0.2, 14, 2); ruck(0.35); } return;
    }
    if (still) { if (S.grund === "stier" && state.schluss && state.endet) { const t = state.zeit - state.endet, Z = state.schluss, w = clamp((t - 0.42) / 1.5, 0, 1); if (t > 0.42 && w < 1 && Math.random() < dt * 50) staub(S, Z.x + Z.dir * (w * w * 0.5 + w * 0.5) * Z.strecke - Z.dir * zufallig(0.5, 3), Z.y + 0.2, 1, 1.6); } return; }
    let rennt = 0; for (const q of S.tiere) {
      const v = Math.abs(q.vx) + Math.abs(q.vy); if (v > 2) rennt += v; if (v > 1.6 && Math.random() < dt * v * 2.2) staub(S, q.x - Math.sign(q.vx) * 0.3, q.y, 1, 0.6); if (q.nass && v > 0.4 && Math.random() < dt * 5) staub(S, q.x, q.y - 0.1, 1, 0.8);
      if (q.art === "stier") { const d = blickVon(q).dir, wild = q.modus !== "geht"; if (Math.random() < dt * (wild ? 9 : 1.6)) teil(q.x + d * 1.25, q.y - (wild ? 0.55 : 0.8), d * zufallig(0.5, 1.3), zufallig(-0.4, 0.1), 0.5, 0.11, "#eef0f4", { bremse: 2, fall: -0.6, weich: true }); if (q.modus === "scharrt" && Math.random() < dt * 30) teil(q.x + d * 0.35, q.y - 0.05, -d * zufallig(1.5, 3), zufallig(-1.6, -0.4), 0.5, 0.13, staubFarbe(S), { fall: 4 }); }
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
  const ENDE_S = { zeit: 0.06, hoerner: 2.2, stier: 2.45, zug: 2.3 }, ENDE_SONST = 1.7;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    if (e.grund === "stier") { let mx = 0, my = 0; for (let i = 0; i < e.form.length; i += 2) { mx += e.form[i]; my += e.form[i + 1]; } const n = e.form.length / 2, dir = e.x > view.reiter.x + 1 ? 1 : e.x > K.B / 2 ? 1 : -1, d2 = view.reiter.x < 0 ? 1 : dir; state.schluss = { nr: e.nr, x: e.x, y: e.y, form: e.form, mx: mx / n, my: my / n, dir: d2, strecke: d2 > 0 ? Math.max(6, view.rechts - e.x + 4.5) : Math.max(6, e.x - view.links + 4.5) }; }
    else if (e.grund === "hoerner") state.schluss = { nr: e.nr, x: e.x, y: e.y }; else if (e.grund === "zug") state.schluss = { nr: -1, fehlt: e.fehlt };
    allesLos();
    if (state.stumm) return;
    if (e.grund === "stier") { ruck(0.9); ton("lasso.stier", { laut: 1, hoehe: 0.85 }); ton("lasso.riss", { laut: 0.7 }); ton("lasso.ende"); } else if (e.grund === "hoerner") { ton("lasso.stier", { laut: 0.8, hoehe: 0.8 }); ton("lasso.dunkel"); } else if (e.grund === "zug") { ton("lasso.pfeife", { hoehe: 0.86 }); ton("lasso.dampf"); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.(e.grund === "stier" ? [30, 40, 60] : e.grund === "hoerner" ? [10, 400, 70] : 30); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte);  } }


  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // da: Der Finger war in dieser Runde schon einmal auf der Weide.
  // weg: seine Orte seit der letzten Eingabe. Kommt ein Bild spät, fehlt dem Seil so keine Kurve.
  const finger = { id: null, x: 0, y: 0, da: false, weg: [] };
  const allesLos = () => { finger.id = null; finger.weg.length = 0; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y) { if (finger.id !== null) return; finger.id = id; finger.x = x; finger.y = y; finger.da = true; finger.weg.length = 0; }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; finger.weg.push([x, y]); if (finger.weg.length > 240) finger.weg.shift(); }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => { if (finger.id !== event.pointerId) return; const l = event.getCoalescedEvents?.() || []; for (const e of l.length ? l : [event]) fingerZug(event.pointerId, ...ortIm(e)); });
  window.addEventListener("pointerup", (event) => { if (finger.id === event.pointerId && !state.endet) { const [x, y] = ortIm(event); if (Math.hypot(x - finger.x, y - finger.y) > 1) fingerZug(event.pointerId, x, y); } fingerAus(event.pointerId); });
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live && bereit) { event.preventDefault(); losGehts(); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 0, c: 0 };
  // m: so viele Eingaben holt dieses Bild noch. Meist eine; sind es nach einem Ruckler mehrere, teilen sie sich
  // den Weg des Fingers. Losgelassen wird erst, wenn auch sein letzter Ort gezählt hat: Wer die Schlinge schnell
  // fertigzieht und den Finger gleich hebt, dessen Seil reicht bis dorthin.
  function handLesen(H, m = 1) {
    const W = finger.weg, unten = finger.id !== null || W.length > 0, [px, py] = (W.length ? W.splice(0, Math.ceil(W.length / m)).at(-1) : null) || [finger.x, finger.y];
    H.c = unten ? 1 : 0; if (!finger.da) return; const [x, y] = zuWelt(px, py); H.a = Math.round(clamp(x, 0, K.B) * K.FEIN); H.b = Math.round(clamp(y, 0, K.H) * K.FEIN);
  }
  const probe = { a: 0, b: 0, c: 0 };
  // Aufgezeichnet wird am Ende der zwei Schritte: c mal 2, dazu 1, wenn hier Schluss war.
  function meldeHand(aus) { probe.a = hand.a; probe.b = hand.b; probe.c = hand.c * 2 + (aus ? 1 : 0); gegner?.takt(state.punkte, probe); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * 1000 / K.TAKT_MS, 14);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1;
      if (S.tick % K.EIN === 0) { if (state.autopilot) { const H = kern.pilot(S, state.autopilot); hand.a = H.a; hand.b = H.b; hand.c = H.c; } else handLesen(hand, Math.ceil((Math.floor(state.rest) + 1) / K.EIN)); }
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
  function anfang() { ZUG.jetzt = ZUG.alt = null; FIG.wurf = FIG.fang = -9; uhrT = 0; for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; BLICK.clear(); FAENGE = []; SEILE = []; blitzT = 0; state.schluss = null; }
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
    promptEl = shell.el("p", "cm-prompt las-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    if (!bereit) { ladeEl = shell.el("div", "las-laden"); ladeEl.append(shell.el("div", "las-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; }
    messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0;
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  // Die Figuren und die Prärie sind da: Es kann losgehen; die anderen Gegenden folgen.
  async function geladen() {
    view.cssW = 0; messen(); vormalen(); let t = performance.now(); while (vorrat.length) { vorbacken(); if (performance.now() - t > 14) { await new Promise((r) => window.setTimeout(r, 0)); t = performance.now(); } }
    bereit = true; ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false;
    const [a, b] = querBild() ? ["q", "h"] : ["h", "q"], G = kern.GEGENDEN; ladeListe([...G.slice(2).map((n) => `land-${n}-${a}`), ...G.map((n) => `land-${n}-${b}`)], 3);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Wie die Zahl zustande kam: jedes Tier mit seinem Wert, und was dazukam,
  // weil mehrere auf einmal drin waren.
  function rechnung(S) {
    if (!S.punkte) return null; const Z = S.zahl, z = [["Schafe und Kälber", Z.schaf + Z.kalb, 1], ["Kühe", Z.kuh, 2], ["Pferde", Z.pferd, 3], ["Goldenes Pferd", Z.gold, 10]].filter((q) => q[1] > 0).map(([was, n, w]) => ({ was, mal: w > 1 ? `${n} × ${w}` : String(n), punkte: n * w }));
    if (S.punkte > Z.wert + Z.ueber) z.push({ was: "Mehrere auf einmal", mal: `bis ${Z.meiste}`, punkte: S.punkte - Z.wert - Z.ueber });
    if (Z.ueber) z.push({ was: "Zug überladen", mal: `${Z.extra} ${Z.extra > 1 ? "Tiere" : "Tier"}`, punkte: Z.ueber }); return z.length > 1 ? z : null;
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh Schlingen um die Herde und füll den Zug, bevor er abfährt. Aber nie um einen Stier!";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", stier: "Der Stier war mit drin", hoerner: "Vom Stier umgerannt", zug: "" };
  const zugGrund = (S) => { const n = S.zug.soll - S.zug.hat; return n === 1 ? "Dem Zug fehlte noch ein Tier" : `Dem Zug fehlten noch ${n} Tiere`; };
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
      detail: [state.grund === "zug" ? zugGrund(S) : GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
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
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "lassoLoop", fassung: "h3", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "lassoLoop", host, art: "tempo", fassung: "h3", zufall, uhr: () => state.ms }) || null;
  startRun(); const L1 = querBild() ? "q" : "h", erste = ladeListe(["teile", "reiter", "tiere", ...kern.GEGENDEN.slice(0, 2).map((n) => `land-${n}-${L1}`)], 5, ladeStand).then(geladen);
  zuschauer?.laden.then((da) => { if (da) erste.then(zuschauenStarten); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < n * 30; i += 1) { if (i % 30 === 0) l.push(S.tiere.map((q) => `${q.art[0]}${q.x.toFixed(2)}/${q.y.toFixed(2)}`).join(" ")); kern.schritt(S, { a: 0, b: 0, c: 0 }); if (S.aus) break; } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLasso = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, figur, figurenLeeren: () => FIGUR.clear(),
    bereit: () => Boolean(g && view.cssW > 0 && bereit),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
