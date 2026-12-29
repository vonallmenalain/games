/*
 * riss.js – Riss.
 * ---------------------------------------------------------------------------
 * Eine Kurierin auf einem Schwebebrett fährt über einen endlosen Spiegel. Was
 * über dem Boden steht, ist diese Welt; was sich im Boden spiegelt, ist nicht
 * ihr Bild, sondern die andere. Ein Strich mit dem Finger schlitzt diese Welt
 * auf: Im Riss steht die andere, an derselben Stelle, Punkt für Punkt.
 *
 *   Riss      wo diese Welt eine Wand hat, geht es durch den Riss weiter. Er
 *             steht gut eine Sekunde offen, dann wächst er zu – zu früh ist er
 *             also zu, zu kurz reicht er nicht, und wo drüben etwas steht, darf
 *             er nicht hinreichen. Es gibt immer nur einen
 *   Kippen    jede Fahrt durch einen Riss franst den Rand des Bildes weiter
 *             aus. Ist er ganz ausgefranst, reisst ein Strich quer durchs
 *             ganze Bild die Welt um: Alles, was steht, zerspringt, die andere
 *             Welt ist jetzt diese, und im Spiegel taucht eine neue auf
 *
 * Punkte: die Strecke, 50 für jedes Kippen, 5 für jede Wand, vor der der Riss
 * erst im letzten Augenblick aufging.
 *
 * Aufbau dieser Datei:
 *
 *   kern      die Regeln, ohne ein einziges Bild: 60 Schritte je Sekunde,
 *             Striche hinein (tu), Ereignisse heraus. Gerechnet wird in
 *             Einheiten (so gross wie die Kurierin), nie in Bildpunkten: Hoch
 *             und quer sieht man gleich weit voraus. Dazu der eingebaute Pilot
 *   BILD      WebGL2. Jede der beiden Welten wird für sich in eine eigene
 *             Fläche gemalt; ein letzter Durchgang setzt sie zusammen – oben,
 *             im Spiegel und im Riss – und malt die Kante
 *   Ablauf    Start, Ende, Zuschauen, Töne
 */
(() => {
  "use strict";
  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 60, DT = 1 / HZ, S_ = (s) => Math.round(s * HZ);
    const TU = { START: 0, STRICH: 1, SCHLUSS: 2 };
    const K = {
      HZ, TU,
      VORAUS: 6.4,                     // so weit voraus reicht das Bild, hoch wie quer
      WELTEN: 6,
      // Wo die Kurierin anstösst: vier Punkte (vor ihrer Mitte, über dem Boden)
      KOERPER: [[0.26, 0.3], [-0.26, 0.3], [0.12, 0.66], [0.04, 1.0]],
      RAND: 0.13,                      // so nah an der Risskante gelten beide Welten
      KANTE: 0.07,                     // so viel schmaler als gemalt ist jedes Hindernis
      MIN: 0.7, BAUCH: 0.37, BAUCH_MAX: 1.2, LANG_MAX: 9,
      AUF: S_(0.07), ZU: S_(0.3),
      GROSS: 5.6, FASSEN: 6, KIPPZEIT: S_(0.7), FREI: 7.8,
      LUFT: 6, KNAPP: S_(0.24),
      BONUS_KIPP: 50, BONUS_KNAPP: 5,
      ANLAUF: 7.4,
      TEMPO: [[0, 2.75], [60, 3.05], [160, 3.65], [340, 4.5], [620, 5.5], [1000, 6.6], [1500, 7.8], [2200, 9]],
      STEHT: [[0, 2.4], [30, 1.95], [70, 1.5], [200, 1.2], [450, 1.05], [900, 0.92]],
      PAUSE: [[0, 2.15], [60, 1.75], [160, 1.35], [340, 1.05], [620, 0.82], [1000, 0.66], [1500, 0.55]],
      LUECKE: [[0, 1.5], [120, 1.15], [340, 0.85], [700, 0.66], [1200, 0.54]],
      ENDE_ERST: 58, ENDE_AB: [104, 132], ENDE_LANG: 17,
    };
    const linie = (P, n) => {
      if (n <= P[0][0]) return P[0][1];
      for (let i = 1; i < P.length; i += 1) if (n <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]); }
      return P[P.length - 1][1];
    };
    const tempo = (x) => linie(K.TEMPO, x);
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // -----------------------------------------------------------------------
    // Die Hindernisse
    // -----------------------------------------------------------------------
    // bahn  0 oder 1: in welcher der beiden Welten es steht (S.hier sagt,
    //       welche gerade diese ist). 2: immer in dieser (das Ende der Welt)
    // x, w  linke Kante und Breite; bei bewegten die Mitte der Begegnung
    // u, o  Unter- und Oberkante; loch: hier fehlt der Boden
    const GESTALT = {
      wand: { w: 1.0, u: 0, o: 2.6 }, breit: { w: 2.4, u: 0, o: 2.2 }, loch: { w: 1.9, loch: true },
      niedrig: { w: 1.1, u: 0, o: 0.52 }, haenger: { w: 1.1, u: 0.8, o: 9 },
      pendel: { w: 0.9, u: 0.05, o: 0.95, geht: true }, renner: { w: 1.5, u: 0, o: 1.15, geht: true },
      ende: { w: K.ENDE_LANG, u: 0, o: 3 },
    };
    // Wo es gerade ist, wenn die Kurierin bei x ist – nur davon hängt es ab.
    // Ein Renner kommt ihr entgegen und ist genau bei h.x, wenn sie dort ist.
    function ort(h, x) {
      if (h.art === "renner") return h.x + (h.x - x) * h.q;
      if (h.art === "pendel") return h.x + Math.sin((x - h.x) / h.t + h.p) * h.a;
      return h.x;
    }
    const links = (h, x) => (h.geht ? ort(h, x) - h.w / 2 : h.x);

    // Ein Abschnitt ist eine kurze, geprüfte Figur aus Hindernissen. d: Weg in
    // Einheiten, B: was dort steht. v Tempo, g die kleinste Lücke zwischen
    // einem Ding hier und einem drüben, an der ein Riss sauber enden kann.
    // m = 1 spiegelt nichts am Ort, nur die Seite wechselt der Abschnitt nie:
    // «hier» ist 0, «drüben» 1.
    const H = (art, bahn, x, mehr = null) => ({ art, bahn, x, ...GESTALT[art], ...mehr });
    const FIGUREN = {
      wand: (z) => [H("wand", 0, 0, { w: 0.95 + 0.25 * z() })],
      loch: (z) => [H("loch", 0, 0, { w: 1.5 + 1.0 * z() })],
      breit: (z) => [H("breit", 0, 0, { w: 2.2 + 0.4 * z() })],
      drueben: (z) => [H(z() < 0.5 ? "wand" : "breit", 1, 0)],
      drueben2: (z, v, g) => [H("wand", 1, 0), H("breit", 1, 1 + g * 1.4)],
      doppel: (z, v, g) => [H("wand", 0, 0), H("wand", 1, 1 + g)],
      vorher: (z, v, g) => [H("wand", 1, 0), H("wand", 0, 1 + g)],
      eng: (z, v, g) => [H("wand", 1, 0), H("wand", 0, 1 + g), H("wand", 1, 2 + 2 * g)],
      lochwand: (z, v, g) => [H("loch", 0, 0, { w: 1.6 }), H("wand", 1, 1.6 + g)],
      wandloch: (z, v, g) => [H("wand", 0, 0), H("loch", 1, 1 + g, { w: 1.7 })],
      zweimal: (z, v, g) => { const l = Math.max(1 + 2 * g, 0.62 * v); return [H("wand", 0, 0), H("wand", 1, 1 + (l - 1) / 2), H("wand", 0, 1 + l)]; },
      treppe: (z, v, g) => { const l = Math.max(1 + 2 * g, 0.6 * v); return [H("loch", 0, 0, { w: 1.5 }), H("wand", 1, 1.5 + (l - 1) / 2), H("wand", 0, 1.5 + l), H("wand", 1, 2.5 + l + g)]; },
      renner: (z) => [H("renner", 0, 1.2, { q: 0.45 + 0.2 * z() })],
      rennerdrueben: (z, v, g) => [H("wand", 0, 0), H("renner", 1, 1.9 + g, { q: 0.4 })],
      rennerwand: (z, v, g) => [H("renner", 0, 1, { q: 0.5 }), H("wand", 1, 1.8 + g)],
      pendel: (z) => [H("pendel", 0, 1.2, { a: 0.8, t: 0.95, p: z() < 0.5 ? 0 : Math.PI })],
      pendeldrueben: (z, v, g) => [H("wand", 0, 0), H("pendel", 1, 2.0 + g, { a: 0.55, t: 0.95, p: z() < 0.5 ? 0 : Math.PI })],
      niedrig: () => [H("niedrig", 0, 0)],
      haenger: () => [H("haenger", 0, 0)],
      // Die Füsse drüben, der Kopf hier: Der Riss muss tief und flach liegen.
      fuesse: () => [H("niedrig", 0, 0), H("haenger", 1, 0)],
      // Der Kopf drüben, die Füsse hier: Er muss darüber liegen.
      kopf: () => [H("haenger", 0, 0), H("niedrig", 1, 0)],
      dicht: (z, v, g) => { const l = Math.max(1 + 2 * g, 0.55 * v); return [H("wand", 0, 0), H("wand", 1, 1 + (l - 1) / 2), H("loch", 0, 1 + l, { w: 1.4 }), H("wand", 1, 2.4 + l + (l - 1) / 2), H("wand", 0, 2.4 + 2 * l)]; },
    };
    // Die ersten Abschnitte kommen in fester Reihe: Neues immer einzeln.
    const ANFANG = ["wand", "wand", "drueben", "loch", "wand", "doppel", "breit", "drueben2", "wand", "loch"];
    // Ab hier (Strecke) darf eine Figur kommen; beim ersten Mal kommt sie für
    // sich. gewicht: wie oft, bis: ab dieser Strecke nicht mehr.
    const REIHE = [
      { f: "wand", ab: 0, g: 2, bis: 520 }, { f: "loch", ab: 0, g: 2, bis: 700 }, { f: "breit", ab: 0, g: 2 }, { f: "drueben", ab: 0, g: 1, bis: 500 }, { f: "drueben2", ab: 0, g: 1 },
      { f: "doppel", ab: 0, g: 3 }, { f: "vorher", ab: 66, g: 3 }, { f: "lochwand", ab: 90, g: 2 }, { f: "renner", ab: 110, g: 2 }, { f: "wandloch", ab: 130, g: 2 },
      { f: "eng", ab: 170, g: 3 }, { f: "pendel", ab: 190, g: 2 }, { f: "zweimal", ab: 215, g: 3 }, { f: "haenger", ab: 250, g: 1, bis: 420 }, { f: "rennerdrueben", ab: 275, g: 2 }, { f: "niedrig", ab: 300, g: 1, bis: 420 },
      { f: "fuesse", ab: 330, g: 2 }, { f: "treppe", ab: 360, g: 3 }, { f: "kopf", ab: 400, g: 2 }, { f: "rennerwand", ab: 430, g: 2 }, { f: "pendeldrueben", ab: 460, g: 2 }, { f: "dicht", ab: 560, g: 4 },
    ];
    // Ein Lauf braucht vom Zufall nur seine Saat. Die Figuren und ihre Masse
    // stehen damit der Reihe nach fest, wie auch immer jemand spielt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, tick: 0, x: 0, v: tempo(0), hier: 0, welt: 0, aus: false, grund: "", punkte: 0, strecke: 0, kipp: 0, knapp: 0, durch: 0,
        ladung: 0, dinge: [], nr: 0, bis: K.ANLAUF, ende: K.ENDE_ERST, z: wuerfel(W.saat ^ 0x51ed270b), alt: "", gab: new Set(),
        riss: null, alt2: null, nrRiss: 0, kippt: null, luft: 0, drin: false, ereignis: [],
      };
      nachlegen(S);
      return S;
    }
    function figurWahl(S) {
      if (S.nr < ANFANG.length) return ANFANG[S.nr];
      const x = S.bis, neu = REIHE.find((r) => r.ab > 0 && x >= r.ab && !S.gab.has(r.f)); if (neu) return neu.f;
      let summe = 0; for (const r of REIHE) if (x >= r.ab && !(x > r.bis) && r.f !== S.alt) summe += r.g;
      let w = S.z() * summe; for (const r of REIHE) if (x >= r.ab && !(x > r.bis) && r.f !== S.alt) { w -= r.g; if (w <= 0) return r.f; }
      return "wand";
    }
    // Weit genug vor dem Bild legt der Lauf den nächsten Abschnitt hin.
    function nachlegen(S) {
      while (S.bis < S.x + 16) {
        if (S.bis >= S.ende) { const x = S.bis + 0.4; S.dinge.push({ ...H("ende", 2, x), nr: S.nr, id: S.nr * 16 + 15 }); S.ende = Infinity; S.bis = x + K.ENDE_LANG + 4; continue; }
        const f = figurWahl(S), neu = !S.gab.has(f), v = tempo(S.bis), g = linie(K.LUECKE, S.bis); S.gab.add(f); S.alt = f;
        const l = FIGUREN[f](S.z, v, g), x0 = S.bis + (neu && S.nr >= ANFANG.length ? 0.5 * v : 0); let ende = x0;
        l.forEach((h, i) => { h.x += x0; h.nr = S.nr; h.id = S.nr * 16 + i; h.bahn = S.hier ? 1 - h.bahn : h.bahn; h.figur = f; S.dinge.push(h); ende = Math.max(ende, h.geht ? h.x + 0.8 : h.x + h.w); });
        S.nr += 1; S.bis = ende + linie(K.PAUSE, S.bis) * v * (0.9 + 0.25 * S.z()) + (neu ? 0.4 * v : 0);
      }
    }

    // -----------------------------------------------------------------------
    // Der Riss
    // -----------------------------------------------------------------------
    const laenge = (r) => Math.hypot(r.bx - r.ax, r.by - r.ay);
    const bauch = (L) => Math.min(L * K.BAUCH, K.BAUCH_MAX);
    // Wie weit er offen ist (0 bis 1), t Schritte nach dem Schnitt.
    function weite(r, t) {
      if (t < 0) return 0; if (t < K.AUF) return (t + 1) / (K.AUF + 1);
      const z = t - r.steht; return z <= 0 ? 1 : z >= K.ZU ? 0 : 1 - (z / K.ZU) ** 1.6;
    }
    function tiefe1(r, o, x, y) {
      const dx = r.bx - r.ax, dy = r.by - r.ay, L = r.L, ex = dx / L, ey = dy / L, px = x - r.ax, py = y - r.ay, t = (px * ex + py * ey) / L;
      if (t < 0) return -Math.hypot(px, py); if (t > 1) return -Math.hypot(x - r.bx, y - r.by);
      return Math.sqrt(4 * t * (1 - t)) * r.b * o - Math.abs(py * ex - px * ey);
    }
    // Wie tief ein Punkt im Riss liegt (negativ: daneben). Der Boden ist ein
    // Spiegel: Ein Schnitt im Spiegelbild ist derselbe Schnitt.
    const tiefe = (r, o, x, y) => Math.max(tiefe1(r, o, x, y), tiefe1(r, o, x, -y));
    function imRiss(S, x, y) {
      let m = -9; for (const r of [S.riss, S.alt2]) { if (!r) continue; const o = weite(r, S.tick - r.t0); if (o > 0) m = Math.max(m, tiefe(r, o, x, y)); }
      return m;
    }

    // -----------------------------------------------------------------------
    // Eingabe und Schritt
    // -----------------------------------------------------------------------
    // Ein Strich steht in der Aufzeichnung als eine Zahl: Anfang und Ende,
    // waagrecht ab der Kurierin, senkrecht ab dem Boden, in Zwanzigsteln.
    const RX = 6, RY = 12.8;
    const stelle = (v, r, n) => Math.max(0, Math.min(n, Math.round((v + r) * 20)));
    const packe = (S, ax, ay, bx, by) => ((stelle(ax - S.x, RX, 511) * 512 + stelle(ay, RY, 511)) * 512 + stelle(bx - S.x, RX, 511)) * 512 + stelle(by, RY, 511);
    function entpacke(p) { const l = []; for (let i = 0; i < 4; i += 1) { const u = Math.floor(p / 512); l.unshift(p - u * 512); p = u; } return [l[0] / 20 - RX, l[1] / 20 - RY, l[2] / 20 - RX, l[3] / 20 - RY]; }
    const hierHat = (S, h) => h.bahn === 2 || h.bahn === S.hier;

    function tu(S, art, p = 0) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { S.aus = true; S.grund = "zeit"; S.ereignis.push({ art: "aus", grund: "zeit" }); return true; }
      if (art !== TU.STRICH) return false;
      let [ax, ay, bx, by] = entpacke(p); ax += S.x; bx += S.x;
      let L = Math.hypot(bx - ax, by - ay); if (L < K.MIN) return false;
      if (L >= K.GROSS && S.ladung >= 1) { kippen(S, ax, ay, bx, by, L); return true; }
      if (L > K.LANG_MAX) { const k = K.LANG_MAX / L; bx = ax + (bx - ax) * k; by = ay + (by - ay) * k; L = K.LANG_MAX; }
      // Es gibt immer nur einen: Der vorige beginnt im selben Augenblick zuzuwachsen.
      if (S.riss) { S.alt2 = S.riss; S.alt2.steht = Math.min(S.alt2.steht, S.tick - S.alt2.t0); }
      S.nrRiss += 1; S.riss = { ax, ay, bx, by, L, b: bauch(L), t0: S.tick, steht: S_(linie(K.STEHT, S.x)), nr: S.nrRiss };
      S.ereignis.push({ art: "riss", r: S.riss });
      return true;
    }
    function kippen(S, ax, ay, bx, by, L) {
      const weg = S.dinge.filter((h) => h.x < S.x + K.FREI && links(h, S.x) < S.x + K.FREI && h.x + h.w > S.x - 1);
      S.dinge = S.dinge.filter((h) => !weg.includes(h) && h.x > S.x);
      const hatte = weg.some((h) => h.art === "ende") || S.dinge.some((h) => h.art === "ende");
      S.dinge = S.dinge.filter((h) => h.art !== "ende");
      S.hier = 1 - S.hier; S.welt += 1; S.ladung = 0; S.kipp += 1; S.riss = S.alt2 = null; S.luft = 0; S.frei = S.x + K.FREI;
      if (hatte) { S.dinge = S.dinge.filter((h) => h.x < S.x + K.FREI); S.bis = S.x + K.FREI + 1.2 * S.v; }
      S.ende = S.x + K.ENDE_AB[0] + (K.ENDE_AB[1] - K.ENDE_AB[0]) * S.z();
      S.kippt = { ax, ay, bx, by, L, t0: S.tick };
      zaehle(S); S.ereignis.push({ art: "kipp", r: S.kippt, weg }); nachlegen(S);
    }
    function zaehle(S) { S.strecke = Math.floor(S.x); S.punkte = S.strecke + S.kipp * K.BONUS_KIPP + S.knapp * K.BONUS_KNAPP; }
    // Steht dort in dieser oder in jener Welt etwas im Weg?
    function fest(S, bahn, x, y) {
      for (const h of S.dinge) {
        if (h.loch || (h.bahn !== 2 && h.bahn !== bahn) || (h.bahn === 2 && bahn !== S.hier)) continue;
        const l = links(h, S.x); if (x > l + K.KANTE && x < l + h.w - K.KANTE && y > h.u && y < h.o) return h;
      }
      return null;
    }
    function lochDa(S, bahn, x) { for (const h of S.dinge) if (h.loch && h.bahn === bahn && x > h.x + 0.1 && x < h.x + h.w - 0.1) return h; return null; }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1; S.v = tempo(S.x); S.x += S.v * DT;
      for (const k of ["riss", "alt2"]) { const r = S[k]; if (r && S.tick - r.t0 >= r.steht + K.ZU) { S[k] = null; S.ereignis.push({ art: "zu", r }); } }
      const r = S.riss;
      if (S.kippt && S.tick - S.kippt.t0 > K.KIPPZEIT) S.kippt = null;
      const hier = S.hier, dort = 1 - hier; let drin = 0, stoss = null;
      for (const [kx, ky] of K.KOERPER) {
        const x = S.x + kx, m = imRiss(S, x, ky); if (m > 0) drin += 1;
        const a = m > K.RAND ? null : fest(S, hier, x, ky), b = m < -K.RAND ? null : fest(S, dort, x, ky);
        if (Math.abs(m) <= K.RAND ? a && b : a || b) stoss = a || b;
      }
      // Was der Riss gerade überbrückt (für die Ladung und den letzten Augenblick)
      if (drin) for (const h of S.dinge) { if (!hierHat(S, h) || h.drin) continue; const l = links(h, S.x); if (S.x + 0.3 > l && S.x - 0.2 < l + h.w) { h.drin = true; h.eng = Boolean(r) && S.tick - r.t0 <= K.KNAPP && !h.loch && imRiss(S, S.x + 0.26, 0.6) > 0; } }
      if ((drin > 1) !== S.drin) { S.drin = drin > 1; S.ereignis.push({ art: S.drin ? "hinein" : "heraus" }); }
      const mb = imRiss(S, S.x, 0), la = mb > K.RAND ? null : lochDa(S, hier, S.x), lb = mb < -K.RAND ? null : lochDa(S, dort, S.x);
      const tief = Math.abs(mb) <= K.RAND ? la && lb : la || lb; S.luft = tief ? S.luft + 1 : 0;
      if (stoss) { zaehle(S); S.aus = true; S.grund = stoss.art; S.wo = stoss.bahn === hier || stoss.bahn === 2 ? "hier" : "dort"; S.ereignis.push({ art: "aus", grund: stoss.art, h: stoss }); return; }
      if (S.luft > K.LUFT) { zaehle(S); S.aus = true; S.grund = "loch"; S.wo = tief.bahn === hier ? "hier" : "dort"; S.ereignis.push({ art: "aus", grund: "loch", h: tief }); return; }
      for (const h of S.dinge) {
        const rechts = h.geht ? h.x + 0.4 : h.x + h.w; if (h.vorbei || S.x < rechts + 0.3) continue; h.vorbei = true;
        if (h.drin && hierHat(S, h)) { S.durch += 1; if (S.ladung < 1) { S.ladung = Math.min(1, S.ladung + 1 / K.FASSEN + 1e-9); if (S.ladung >= 1) S.ereignis.push({ art: "voll" }); } if (h.eng) S.knapp += 1; S.ereignis.push({ art: "durch", h, eng: h.eng }); }
      }
      while (S.dinge.length && S.dinge[0].x + S.dinge[0].w < S.x - 6) S.dinge.shift();
      // Vor dem Ende der Welt franst sie von selbst aus.
      if (S.ladung < 1) for (const h of S.dinge) if (h.art === "ende" && h.x - S.x < 13) { const k = 1 - (h.x - S.x - K.VORAUS) / (13 - K.VORAUS); if (k > S.ladung) { S.ladung = Math.min(1, k); if (S.ladung >= 1) S.ereignis.push({ art: "voll" }); } }
      nachlegen(S); zaehle(S);
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: sieht, was im Bild ist, und schneidet mit einer
    // Hand, die Zeit braucht und nicht immer trifft
    // -----------------------------------------------------------------------
    // sieht  Sekunden, bis er etwas Neues im Bild gelesen hat
    // lage   Streuung von Anfang und Ende des Strichs (Einheiten)
    // zeit   Streuung des Augenblicks (Sekunden)
    // hand   so lange dauert ein Strich, danach die Pause bis zum nächsten
    // irrt   wie oft er übersieht, was drüben steht
    // frueh  wie oft er viel zu früh schneidet
    // steil  wie oft er eine Wand von oben nach unten schlitzt statt quer
    const GUETE = {
      neuling: { sieht: 0.75, lage: 0.34, zeit: 0.26, hand: 0.32, pause: 0.45, irrt: 0.6, frueh: 0.35, steil: 0.6 },
      geuebt: { sieht: 0.44, lage: 0.2, zeit: 0.13, hand: 0.2, pause: 0.26, irrt: 0.13, frueh: 0.06, steil: 0.4 },
      koenner: { sieht: 0.3, lage: 0.125, zeit: 0.07, hand: 0.14, pause: 0.14, irrt: 0.025, frueh: 0.004, steil: 0.2 },
      perfekt: { sieht: 0.22, lage: 0.065, zeit: 0.035, hand: 0.1, pause: 0.08, irrt: 0.002, frueh: 0, steil: 0 },
    };
    function pilotNeu(o = {}) {
      const G = typeof o === "string" ? { ...GUETE[o] } : { ...GUETE[o.guete || "geuebt"], ...o };
      return { G, z: wuerfel(((o.saat || 1) * 2654435761) >>> 0), gesehen: new Map(), plan: null, frei: 0, fertig: new Set() };
    }
    // Was der nächste Strich leisten muss: von a bis b in Höhe y, und zwischen
    // l und r darf er reichen, ohne drüben etwas zu treffen.
    function rat(S, kennt = () => true, blind = null) {
      const da = S.dinge.filter((h) => links(h, S.x) < S.x + K.VORAUS && kennt(h)), hier = da.filter((h) => hierHat(S, h) && !h.vorbei), dort = da.filter((h) => !hierHat(S, h) && !(blind && blind(h)));
      let erst = null, wo = 1e9; for (const h of hier) { const l = h.geht ? h.x - h.w / 2 : h.x; if (l < wo && (h.geht ? h.x + 0.5 : h.x + h.w) > S.x - 0.2) { wo = l; erst = h; } }
      if (!erst) return null; if (erst.art === "ende") return { was: "kippen", h: erst, a: erst.x };
      const halb = (h) => (h.geht ? h.w / 2 / (1 + (h.q || 0)) + (h.a ? h.a * 0.7 : 0) : 0), von = (h) => (h.geht ? h.x - halb(h) : h.x), nach = (h) => (h.geht ? h.x + halb(h) : h.x + h.w);
      let a = von(erst), b = nach(erst); const gruppe = [erst];
      for (const h of hier) if (h !== erst && von(h) >= a && von(h) - b < 0.75 && !dort.some((d) => von(d) < von(h) && nach(d) > b - 0.2)) { b = Math.max(b, nach(h)); gruppe.push(h); }
      const tief = erst.art === "niedrig", hoch = erst.art === "haenger", gleich = dort.find((d) => von(d) < b && nach(d) > a);
      let l = -1e9, r = 1e9; for (const d of dort) { if (d === gleich) continue; if (nach(d) <= a + 0.2) l = Math.max(l, nach(d)); else if (von(d) >= b - 0.2) r = Math.min(r, von(d)); }
      return { was: "riss", h: erst, gruppe, a, b, l, r, y: gleich && tief ? "tief" : gleich && hoch ? "hoch" : erst.loch ? "boden" : "mitte" };
    }
    function pilot(S, P) {
      const G = P.G, z = P.z, T = S.tick, t = (s) => s / S.v, streu = () => (z() + z() + z() - 1.5) * 1.15;
      for (const h of S.dinge) if (!P.gesehen.has(h.id) && links(h, S.x) < S.x + K.VORAUS) P.gesehen.set(h.id, T + S_(G.sieht * (0.7 + 0.6 * z())));
      if (P.plan) { if (T >= P.plan.t) { const p = P.plan; P.plan = null; P.frei = T + S_(G.pause); return [{ art: TU.STRICH, p: packe(S, p.ax, p.ay, p.bx, p.by) }]; } return []; }
      if (T < P.frei) return [];
      const kennt = (h) => T >= (P.gesehen.get(h.id) ?? 1e9), R = rat(S, kennt, (h) => { if (h.blind === undefined) h.blind = z(); return h.blind < G.irrt; }); if (!R) return [];
      // Zu früh geschnitten, schon wieder zu: noch einmal.
      const id = R.h.id; if (P.fertig.has(id) && !S.riss && T > P.frei + S_(G.sieht) && R.a - S.x > 0.5) P.fertig.delete(id);
      if (S.ladung >= 1 && (R.was === "kippen" || z() < 0.002)) { if (z() < 0.05 + (R.was === "kippen" ? 0.2 : 0)) { const y = 0.6 + z(); P.plan = { t: T + S_(G.hand * 1.5), ax: S.x - 0.6 + streu() * 0.3, ay: y, bx: S.x + 5.9 + streu() * 0.2, by: y + 0.8 }; } return []; }
      if (R.was === "kippen" || P.fertig.has(id)) return [];
      // Der Augenblick: lang genug, bis sie hindurch ist, und nicht erst an der Wand.
      const steht = linie(K.STEHT, S.x), frueh = Math.max(0.12, t(R.b + 0.35 - S.x) - steht), ankunft = t(R.a - 0.35 - S.x); if (P.wann?.id !== id) P.wann = { id, soll: 0.16 + 0.28 * Math.max(0, steht - t(R.b - R.a + 0.7) - 0.16) + 0.05 + Math.abs(streu()) * G.zeit * 0.4, irr: streu() * G.zeit, viel: z() < G.frueh };
      const W = P.wann; if (!W.viel && ankunft > W.soll + G.hand + W.irr) return []; if (frueh < 0) return [];
      P.fertig.add(id); P.wann = null;
      // Nach beiden Seiten so viel Luft, wie da ist
      const luft = (k) => Math.min(0.62, Math.max(0.18, k / 2)); let ax = R.a - luft(R.a - R.l), bx = R.b + luft(R.r - R.b), y = R.y === "boden" ? 0.12 : 0.6;
      let ay = y, by = y;
      if (R.y === "mitte" && R.b - R.a < 1.4 && z() < G.steil) { const m = (ax + bx) / 2, b = Math.min(K.BAUCH_MAX, (bx - ax) / 2 + 0.1), L = b / K.BAUCH; ax = m - 0.25; bx = m + 0.25; ay = 0.55 + L / 2; by = 0.55 - L / 2; } else if (R.y === "tief") { const m = (ax + bx) / 2; ax = m - 0.92; bx = m + 0.92; ay = by = 0.12; } else if (R.y === "hoch") { const m = (ax + bx) / 2; ax = m - 1; bx = m + 1; ay = by = 1.24; }
      P.plan = { t: T + S_(G.hand), ax: ax + streu() * G.lage, ay: ay + streu() * G.lage * 0.7, bx: bx + streu() * G.lage, by: by + streu() * G.lage * 0.7 };
      return [];
    }
    return { K, TU, HZ, GUETE, GESTALT, FIGUREN, neueWelt, neuerLauf, tu, schritt, pilot, pilotNeu, rat, packe, entpacke, weite, tiefe, bauch, laenge, ort, links, hierHat, tempo, linie, wuerfel };
  })();
  // KERN-ENDE
})();
