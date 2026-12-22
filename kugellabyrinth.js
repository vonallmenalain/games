/*
 * kugellabyrinth.js – Kugellabyrinth.
 * ---------------------------------------------------------------------------
 * Das Holzlabyrinth mit den zwei Drehknöpfen, das jeder kennt – nur ohne Ende:
 * Brett an Brett führt es weiter, über das Räderwerk einer riesigen Uhr. Eine
 * schwere Stahlkugel rollt darüber. Der Finger kippt das Brett: auflegen und
 * ziehen, die Strecke vom Auflagepunkt ist die Neigung; loslassen, und es
 * federt in die Waage. Hinter der Kugel klappen die Bretter weg.
 *
 * Die Kugel ist träge: Sie rollt langsam an und lässt sich nur mit Gegenneigen
 * abfangen. Von den Leisten prallt sie ab – man darf sie als Bremse benutzen.
 * Ein Loch oder der Abgrund neben einem Steg beendet die Runde. Am Rand
 * verzeiht es ein wenig (K.RAND): Dort taumelt die Kugel, die Zeit wird zäh
 * (K.LUPE), und wer schnell dagegenneigt, holt sie zurück – das gibt +2.
 *
 * Punkte: jeder Meter einer, Glöckchen +3, Sterne auf heiklen Abstechern +5.
 *
 * Jedes Brett ist ein kleines Kunststück (BRETTER). Neues kommt einzeln, an
 * fester Stelle (FEST), beim ersten Mal langsam; danach mischt die Saat, und
 * alle acht Bretter beginnt ein neuer Kasten: Nussbaum, Ebenholz, Glas und
 * Messing, Eis, Sternwarte. Jedes Brett bringt seinen Weg gleich mit (weg):
 * Löcher entstehen nur mit Abstand dazu, und der Pilot fährt ihn ab.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten und
 * Wurzeln (auch der Sinus ist selbst gerechnet): Dieselbe Saat (zufall.js) und
 * dieselbe Neigung geben auf jedem Gerät denselben Lauf. Je drei Schritte
 * (33 ms) gilt eine Probe der Neigung, in 31 Stufen je Richtung – genau diese
 * Zahl steht in der Aufzeichnung (c, geist.js), und nur mit ihr rechnet der
 * Kern. Wer einen Lauf anschaut, sieht ihn daraus Schritt für Schritt neu
 * entstehen. Das Bild kippt dem Finger ohne Umweg nach.
 *
 * Das Bild (WebGL 2): Bretter, Leisten und Räder sind echte Körper; das Holz
 * wird beim Laden einmal gemalt (stoffeMalen). In der Kugel spiegelt sich, was
 * wirklich um sie herum liegt: Ihr Schattierer verfolgt je Bildpunkt einen
 * Strahl zum Brett, zu den nächsten Löchern und Leisten und zu den Fenstern
 * der Werkstatt (FS_K). Ohne WebGL zeichnet maleFlach ein einfacheres Bild
 * derselben Bretter.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "kugellabyrinth") return;

  const host = document.querySelector("#kgl-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Saat der Bretter. Funken und Splitter nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("marbleMaze") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: Bretter, Kugel und alles, was sich darauf bewegt – ohne Bild und
  // ohne Ton. Längen in Metern, Zeiten in Sekunden; x nach rechts, y voraus,
  // z nach oben (0 ist die Lauffläche des ersten Bretts).
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; EIN Schritte teilen sich eine Probe der
      // Neigung, STUFEN Stufen je Richtung.
      TAKT_MS: 11, EIN: 3, STUFEN: 31,
      // Die Kugel, die halbe Breite der Bretter, die halbe Dicke der Leisten.
      R: 0.32, B: 3, WAND: 0.12,
      // Voll gekippt beschleunigt sie mit G (m/s²); so lange (s) braucht das
      // Brett, bis es der Hand folgt; REIB bremst je Sekunde (auf Glas und Eis
      // GLATT), ROLL hält eine fast stille Kugel fest.
      G: 9.2, KIPP_T: 0.035, REIB: 0.62, GLATT: 0.07, ROLL: 0.16, V_MAX: 13,
      // Was der Aufprall an einer Leiste übrig lässt, und an einer Murmel.
      PRALL: 0.44, STOSS: 0.75,
      // Fallen (m/s²), wie stark der Rand eines Lochs zieht, und wie tief (in
      // Kugelradien) sie sein darf, wenn sie drüben ankommt.
      GZ: 22, RAND: 14, RANDB: 0.56, DRUEBEN: 0.36,
      // Wer dort dagegenneigt, dem hilft der Ring: So viel kräftiger wirkt es.
      HILFE: 0.7,
      // In der Luft hört sie nur noch wenig auf die Neigung.
      LUFT: 0.28,
      // Am Rand wird die Zeit zäh: so viel langsamer, höchstens so lange (s).
      LUPE: 0.36, LUPE_T: 1.1,
      // Das Klappen: so lange (s) zittert ein Brett vorher, so lange klappt es,
      // und ab HAELT Sekunden trägt es nicht mehr. So weit (m) hinter der
      // Kugel beginnt die Kante, und weiter als FERN0 … FERN1 bleibt sie nie zurück.
      ZITTERN: 1.7, KLAPP: 0.95, HAELT: 0.42, KANTE0: -4.2, FERN0: 17, FERN1: 10.5,
      // Punkte neben den Metern.
      GLOCKE: 3, STERN: 5, RETTUNG: 2,
      // Acht Bretter sind ein Kasten.
      KASTEN: 8,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const R = K.R;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const bruch = (v) => v - Math.floor(v);
    const PI2 = 6.283185307179586;
    // Sinus aus Grundrechenarten – auf jedem Gerät bis aufs letzte Bit gleich.
    function sinus(a) {
      let x = (a / PI2) - Math.floor(a / PI2);
      x = x < 0.25 ? x : x < 0.75 ? 0.5 - x : x - 1;
      x *= PI2;
      const q = x * x;
      return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110)))));
    }
    const kosinus = (a) => sinus(a + PI2 / 4);
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Wie schnell die Kante läuft (m/s), nach t Sekunden.
    const KANTE = Z.KANTE || [[0, 1.0], [10, 1.35], [22, 1.8], [40, 2.2], [65, 2.6], [95, 3.05], [130, 3.9], [170, 5.4], [210, 7.5]];
    function kantenTempo(t) {
      for (let i = 1; i < KANTE.length; i += 1) if (t < KANTE[i][0]) return lerp(KANTE[i - 1][1], KANTE[i][1], (t - KANTE[i - 1][0]) / (KANTE[i][0] - KANTE[i - 1][0]));
      return KANTE[KANTE.length - 1][1];
    }

    // -------------------------------------------------------------------------
    // Die Bretter
    // -------------------------------------------------------------------------
    // Was an fester Stelle kommt: [Art, wie schwer (0 … 1)]. Danach mischt die
    // Saat aus TOPF, nie zweimal dasselbe hintereinander.
    const FEST = [
      ["start", 0], ["loecher", 0], ["zickzack", 0], ["steg", 0], ["loecher", 0.28], ["klappen", 0], ["feder", 0], ["scheibe", 0],
      ["wippe", 0], ["loecher", 0.6], ["magnet", 0], ["zickzack", 0.66], ["murmeln", 0], ["steg", 0.68], ["treppe", 0.2], ["wege", 0.3],
      ["glas", 0.2], ["klappen", 0.72], ["zeiger", 0.2], ["feder", 0.75], ["glas", 0.75], ["scheibe", 0.85], ["magnet", 0.85], ["murmeln", 0.7],
    ];
    const TOPF = ["loecher", "zickzack", "steg", "klappen", "feder", "scheibe", "wippe", "magnet", "murmeln", "treppe", "wege", "glas", "zeiger"];
    const schwere = (k) => clamp(0.82 + (k - 24) / 45, 0.6, 1.3);

    // Abstand eines Punkts vom Weg des Bretts.
    function wegAbstand(weg, x, y) {
      let best = 1e9;
      for (let i = 1; i < weg.length; i += 1) {
        const a = weg[i - 1], b = weg[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
        const u = clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1), ex = x - a.x - dx * u, ey = y - a.y - dy * u;
        best = Math.min(best, ex * ex + ey * ey);
      }
      return Math.sqrt(best);
    }
    // Löcher streuen: überall, nur nicht zu nah am Weg, aneinander, an den Fugen.
    function streuen(B, z, n, frei, ya, yb, r = 0.46) {
      for (let i = 0; i < 70 && n > 0; i += 1) {
        const x = lerp(-2.35, 2.35, z()), y = lerp(ya, yb, z()), rr = r * lerp(0.94, 1.06, z());
        if (wegAbstand(B.weg, x, y) < rr + frei) continue;
        if (B.loch.some((l) => (l.x - x) ** 2 + (l.y - y) ** 2 < (l.r + rr + 0.16) ** 2)) continue;
        B.loch.push({ x, y, r: rr });
        n -= 1;
      }
    }
    const glocke = (B, x, y, h = 0) => B.ding.push({ art: "glocke", x, y, h, n: K.GLOCKE });
    const stern = (B, x, y, h = 0) => B.ding.push({ art: "stern", x, y, h, n: K.STERN });
    const leiste = (B, x0, y0, x1, y1, art = "leiste", h = 0) => B.wand.push({ x0, y0, x1, y1, art, h });
    const platte = (B, x0, y0, x1, y1, h = 0) => B.boden.push([x0, y0, x1, y1, h]);
    const punkt = (B, x, y, v = 9, mehr = null) => B.weg.push({ x, y, v, ...mehr });
    // Ein ganzes Brett mit Leisten links und rechts.
    function voll(B, L) {
      B.L = L;
      platte(B, -K.B, 0, K.B, L);
      leiste(B, -2.9, 0, -2.9, L); leiste(B, 2.9, 0, 2.9, L);
    }
    // Ein Stern hinter einem Loch, vom Weg aus gesehen: Wer ihn will, muss daran vorbei.
    function sternAmLoch(B, z) {
      const l = B.loch[Math.floor(z() * B.loch.length)];
      if (!l) return;
      const wx = B.weg.reduce((b, p) => (Math.abs(p.y - l.y) < Math.abs(b.y - l.y) ? p : b), B.weg[0]).x;
      const x = clamp(l.x + (l.x > wx ? 1 : -1) * (l.r + 0.42), -2.35, 2.35);
      if (B.loch.every((o) => (o.x - x) ** 2 + (o.y - l.y) ** 2 > (o.r + 0.3) ** 2)) stern(B, x, l.y); else glocke(B, wx, l.y);
    }
    const BRETTER = {
      // Freie Bahn mit zwei Glöckchen: So fühlt sich die Kugel an.
      start(B) {
        voll(B, 6.5);
        punkt(B, 0, 0); punkt(B, 0.9, 2.6); punkt(B, -0.9, 4.8); punkt(B, 0, 6.5);
        glocke(B, 0.9, 2.6); glocke(B, -0.9, 4.8);
      },
      loecher(B, z, d) {
        voll(B, 7);
        const w = lerp(0.9, 1.9, Math.min(1, d + 0.2)), s = z() < 0.5 ? -1 : 1;
        punkt(B, 0, 0); punkt(B, s * w * lerp(0.5, 1, z()), 1.7); punkt(B, -s * w * lerp(0.5, 1, z()), 3.7); punkt(B, s * w * lerp(0.2, 1, z()), 5.7); punkt(B, 0, 7);
        streuen(B, z, Math.round(lerp(3, 11, d)), lerp(0.9, 0.36, d), 0.9, 6.4, lerp(0.46, 0.54, d));
        const p = B.weg[2]; glocke(B, p.x, p.y);
        if (d > 0.1) sternAmLoch(B, z);
      },
      // Querleisten von links und rechts; wer zu schnell ist, landet im Loch in der Ecke.
      zickzack(B, z, d) {
        const n = d < 0.3 ? 2 : 3, ab = lerp(2.35, 1.95, d), g = lerp(2.3, 1.18, d);
        voll(B, 1.6 + n * ab + 0.6);
        let s = z() < 0.5 ? -1 : 1;
        punkt(B, 0, 0);
        for (let i = 0; i < n; i += 1) {
          const y = 1.7 + i * ab, gx = s * (2.78 - g / 2);
          leiste(B, -s * 2.9, y, s * (2.78 - g), y, "quer");
          punkt(B, gx, y - 0.62, 3.6); punkt(B, gx, y + 0.5, 4);
          // Vor der Leiste, wo man entlangrollt, und in der Ecke gegenüber der Lücke.
          if (d > 0.12 || i > 0) B.loch.push({ x: -s * lerp(2.2, 1.7, z()), y: y - 0.62, r: 0.45 });
          if (d > 0.4 && i < n - 1) B.loch.push({ x: s * 0.1 * z(), y: y + ab - 0.56, r: 0.42 });
          if (d > 0.6) B.loch.push({ x: s * 2.3, y: y + 0.55 + 0.45, r: 0.36 });
          s = -s;
        }
        punkt(B, -s * 0.8, B.L);
        glocke(B, B.weg[2].x, 1.7 + 0.0); if (d > 0.2) glocke(B, B.weg[4].x, B.weg[4].y);
        // Der Weg soll die Löcher unter der Lücke meiden.
        for (let i = B.loch.length - 1; i >= 0; i -= 1) if (wegAbstand(B.weg, B.loch[i].x, B.loch[i].y) < B.loch[i].r + lerp(0.55, 0.42, d)) B.loch.splice(i, 1);
      },
      // Schmale Stege ohne Leiste: gerade, versetzt oder als Treppe.
      steg(B, z, d) {
        const w = lerp(2.1, 0.86, Math.min(1.15, d)) / 2, s = z() < 0.5 ? -1 : 1, n = d < 0.2 ? 1 : d < 0.7 ? 2 : 3;
        B.L = n === 1 ? 6.4 : 1.7 + n * 2.0;
        const L = B.L, xs = [];
        platte(B, -K.B, 0, K.B, 1); platte(B, -K.B, L - 0.95, K.B, L);
        for (const y of [[0, 1], [L - 0.95, L]]) { leiste(B, -2.9, y[0], -2.9, y[1]); leiste(B, 2.9, y[0], 2.9, y[1]); }
        const len = (L - 1.95) / n;
        for (let i = 0; i < n; i += 1) xs.push(n === 1 ? s * 0.5 : (i % 2 ? -s : s) * lerp(0.55, 1.35, z()));
        punkt(B, 0, 0); punkt(B, xs[0], 0.7, 3.4);
        for (let i = 0; i < n; i += 1) {
          const ya = 1 + i * len, yb = ya + len;
          platte(B, xs[i] - w, ya - 0.05, xs[i] + w, yb + 0.05);
          if (i) { platte(B, Math.min(xs[i - 1], xs[i]) - w, ya - w * 0.85, Math.max(xs[i - 1], xs[i]) + w, ya + w * 0.85); punkt(B, xs[i - 1], ya - 0.05, 2.6); punkt(B, xs[i], ya + 0.05, 2.6); }
        }
        punkt(B, xs[n - 1], L - 0.7, 4.5); punkt(B, xs[n - 1] * 0.5, L);
        glocke(B, xs[0], 1 + len * 0.55);
        if (d > 0.25) {
          // Eine Kanzel neben dem Steg, darauf ein Stern.
          const i = n - 1, y = 1 + (i + 0.55) * len, r = xs[i] > 0 ? -1 : 1, x = xs[i] + r * (w + 0.95);
          platte(B, Math.min(xs[i], x) - 0.05, y - 0.42, Math.max(xs[i], x) + 0.05, y + 0.42); platte(B, x - 0.5, y - 0.5, x + 0.5, y + 0.5);
          stern(B, x, y);
        }
      },
      // Klapptüren im Takt: links zu heisst rechts auf. Bevor eine aufgeht, tickt und glüht sie.
      klappen(B, z, d) {
        const n = d < 0.7 ? 2 : 3, tief = lerp(1.0, 1.25, d), ab = lerp(2.65, 2.4, d);
        voll(B, 1.5 + n * ab + 0.4);
        const P = lerp(4.6, 2.9, Math.min(1.1, d)), ph = z() * P;
        punkt(B, 0, 0);
        for (let i = 0; i < n; i += 1) {
          const y = 1.75 + i * ab, p2 = ph + (i % 2 ? P * lerp(0.5, 0.3, d) : 0);
          for (const s of [-1, 1]) B.klappe.push({ x0: s < 0 ? -2.78 : 0.06, x1: s < 0 ? -0.06 : 2.78, y0: y - tief / 2, y1: y + tief / 2, P, ph: p2 + (s < 0 ? 0 : P / 2), s, reihe: i });
          punkt(B, 0, y, 5, { tor: i });
          if (i < n - 1) glocke(B, (z() < 0.5 ? -1 : 1) * 1.5, y + ab / 2);
        }
        punkt(B, 0, B.L);
      },
      // Ein Rad im Boden, das sich dreht und die Kugel mitnimmt; ringsum nichts.
      scheibe(B, z, d) {
        B.L = 7; const c = 3.5, r = 2.42, s = z() < 0.5 ? -1 : 1;
        platte(B, -K.B, 0, K.B, 1.42); platte(B, -K.B, 5.58, K.B, 7);
        for (const y of [[0, 1.42], [5.58, 7]]) { leiste(B, -2.9, y[0], -2.9, y[1]); leiste(B, 2.9, y[0], 2.9, y[1]); }
        B.scheibe = { x: 0, y: c, r, w: s * lerp(0.85, 1.9, d), loch: [], ph: z() * PI2 };
        if (d > 0.3) { const n = d < 0.8 ? 1 : 2; for (let i = 0; i < n; i += 1) B.scheibe.loch.push({ a: i * PI2 / n, d: 1.35, r: 0.42 }); }
        punkt(B, 0, 0); punkt(B, 0, 1.3, 4); punkt(B, 0, c, 5, { mitte: true }); punkt(B, 0, 5.8, 5); punkt(B, 0, 7);
        glocke(B, 0, c); if (d > 0.3) stern(B, -s * 1.85, c + 0.4);
      },
      // Der Federbolzen schnellt die Kugel über eine Lücke.
      feder(B, z, d) {
        const luecke = lerp(2.3, 3.3, d), yp = 1.95, x = (z() - 0.5) * lerp(0.6, 3.2, d), b = lerp(0.8, 0.52, d);
        const ya = 2.55, yb = ya + luecke;
        B.L = yb + lerp(2.4, 2.0, d);
        platte(B, -K.B, 0, K.B, ya); platte(B, -K.B, yb, K.B, B.L);
        leiste(B, -2.9, 0, -2.9, ya); leiste(B, 2.9, 0, 2.9, ya); leiste(B, -2.9, yb, -2.9, B.L); leiste(B, 2.9, yb, 2.9, B.L);
        const vz = 7.2, T = (2 * vz) / K.GZ;
        B.feder.push({ x, y: yp, b, t: 0.34, vz, vy: (yb + 0.85 - yp) / T });
        // Ein Trichter führt hin, solange es neu ist.
        if (d < 0.75) { leiste(B, -2.8, 0.75, x - b - 0.2, 1.55, "quer"); leiste(B, 2.8, 0.75, x + b + 0.2, 1.55, "quer"); }
        punkt(B, 0, 0); punkt(B, x, 1.2, 3); punkt(B, x, yp, 5); punkt(B, x, yb + 0.7, 5); punkt(B, x * 0.9, yb + 1.6, 5); punkt(B, x * 0.55, B.L);
        glocke(B, x, (yp + yb + 0.85) / 2, 1.05);
        if (d > 0.3) for (const s of [-1, 1]) { const lx = clamp(x + s * lerp(1.7, 1.15, d), -2.3, 2.3); if (Math.abs(lx - x) > 0.98) B.loch.push({ x: lx, y: yb + 1.15, r: 0.44 }); }
      },
      // Die Wippe: Mit Schwung über die Mitte – dann kippt sie, und es geht bergab.
      wippe(B, z, d) {
        B.L = 7.2; const w = lerp(2.7, 1.7, d) / 2, x = (z() - 0.5) * 1.4 * d;
        platte(B, -K.B, 0, K.B, 1.2); platte(B, -K.B, 5.3, K.B, 7.2);
        for (const y of [[0, 1.2], [5.3, 7.2]]) { leiste(B, -2.9, y[0], -2.9, y[1]); leiste(B, 2.9, y[0], 2.9, y[1]); }
        B.boden.push([x - w, 1.15, x + w, 5.35, 0, "wippe"]);
        B.wippe = { x, w, y0: 1.2, y1: 5.3, a: lerp(4.2, 5.2, d) };
        punkt(B, 0, 0); punkt(B, x, 0.9, 5); punkt(B, x, 3.3, 9); punkt(B, x, 5.2, 4); punkt(B, x * 0.5, 7.2);
        glocke(B, x, 3.25);
        const l = lerp(1.9, 1.35, d); for (const s of [-1, 1]) if (d > 0.05 || s > 0) B.loch.push({ x: clamp(x + s * l, -2.3, 2.3), y: 6.25, r: 0.46 });
      },
      // Unter dem Loch sitzt ein Magnet: blaues Licht, das zieht.
      magnet(B, z, d) {
        const zwei = d > 0.35, s = z() < 0.5 ? -1 : 1;
        voll(B, zwei ? 8 : 7);
        const r = lerp(2.2, 2.45, d), a = lerp(5.6, 8, Math.min(1.1, d));
        B.magnet.push({ x: s * lerp(0.9, 0.55, d), y: 3, r, a, weit: 0, w: 0 }); B.loch.push({ x: B.magnet[0].x, y: 3, r: 0.44, magnet: true });
        punkt(B, 0, 0); punkt(B, -s * 1.75, 2.1, 5); punkt(B, -s * 1.95, 3.4, 5);
        if (zwei) {
          B.magnet.push({ x: -s * lerp(0.9, 0.5, d), y: 5.7, r, a, weit: 0, w: 0 }); B.loch.push({ x: B.magnet[1].x, y: 5.7, r: 0.44, magnet: true });
          punkt(B, s * 1.75, 5.0, 5); punkt(B, s * 1.95, 6.0, 5); punkt(B, s * 0.6, 8);
          glocke(B, 0, 4.35);
        } else { punkt(B, -s * 0.8, 5.4); punkt(B, 0, 7); glocke(B, -s * 1.9, 3.1); }
        stern(B, s * 2.35, 3);
      },
      // Glasmurmeln kommen entgegen, in Rinnen; dazwischen Löcher.
      murmeln(B, z, d) {
        voll(B, 8);
        const bahnen = [-1.85, 0, 1.85], v = lerp(1.9, 3.4, d), T = lerp(6, 4.6, d), ph = z() * T, s = z() < 0.5 ? -1 : 1;
        bahnen.forEach((x, i) => { if (d < 0.2 && i === 1) return; B.murmel.push({ x, r: 0.4, v, T, ph: ph + (d < 0.2 ? (i ? T / 2 : 0) : (s > 0 ? i : 2 - i) * T / 3), y0: 0.35, y1: 7.7, f: Math.floor(z() * 5) }); });
        punkt(B, 0, 0); punkt(B, 0, 1.2, 5, { murmeln: true }); punkt(B, 0, 6.9, 5, { murmeln: true }); punkt(B, 0, 8);
        for (const y of d < 0.2 ? [] : d < 0.85 ? [4] : [2.4, 5.7]) for (const t of [-1, 1]) B.loch.push({ x: t * 0.93, y, r: 0.36 });
        glocke(B, 0, d < 0.2 ? 4 : 1.6); glocke(B, d < 0.2 ? 0 : s * 1.85, 6.2);
      },
      // Drei Stufen hinab, die Kugel hüpft; am Fuss Löcher neben der Bahn.
      treppe(B, z, d) {
        B.L = 8; const h = 0.34, ys = [0, 1.5, 3.1, 4.7, 8];
        for (let i = 0; i < 4; i += 1) platte(B, -K.B, ys[i], K.B, ys[i + 1], -i * h);
        for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) leiste(B, s * 2.9, ys[i], s * 2.9, ys[i + 1], "leiste", -i * h);
        B.z1 = -3 * h; B.schub = { y0: 1.3, y1: 5.2, a: lerp(2.2, 3.4, d) };
        const xs = [0, (z() - 0.5) * 2.4, (z() - 0.5) * 3, (z() - 0.5) * 3];
        punkt(B, 0, 0); punkt(B, xs[1] * 0.6, 1.4, 3.2); punkt(B, xs[1], 2.3, 4); punkt(B, xs[2], 3.9, 4); punkt(B, xs[3], 5.6, 4); punkt(B, xs[3], 6.6, 5); punkt(B, xs[3] * 0.4, 8);
        for (let i = 1; i < 4; i += 1) {
          const y = [0, 2.35, 3.95, 6.1][i];
          for (const s of [-1, 1]) { const x = xs[i] + s * lerp(1.75, 1.25, d); if (Math.abs(x) < 2.42 && (d > 0.15 || i === 3 || s > 0) && wegAbstand(B.weg, x, y) > 0.46 + lerp(0.7, 0.5, d)) B.loch.push({ x, y, r: 0.44, h: -i * h }); }
        }
        glocke(B, xs[2], 3.9, -2 * h); glocke(B, xs[3], 6.4, -3 * h);
      },
      // Zwei Wege: der eine lang und sicher, der andere kurz, schmal und mit Stern.
      wege(B, z, d) {
        B.L = 8.4; const s = z() < 0.5 ? -1 : 1, L = B.L, w = lerp(0.62, 0.44, d), xk = s * 1.55;
        platte(B, -K.B, 0, K.B, 1.3); platte(B, -K.B, L - 1.2, K.B, L);
        platte(B, s > 0 ? -K.B : -0.12, 1.25, s > 0 ? 0.12 : K.B, L - 1.15);
        platte(B, xk - w, 1.25, xk + w, L - 1.15);
        leiste(B, 0, 1.45, 0, L - 1.4, "quer");
        leiste(B, -s * 2.9, 0, -s * 2.9, L); leiste(B, s * 2.9, 0, s * 2.9, 1.3); leiste(B, s * 2.9, L - 1.2, s * 2.9, L);
        // Der sichere: drei Querleisten im Wechsel.
        const n = 3, ab = (L - 3) / n, g = lerp(1.15, 1.0, d);
        punkt(B, 0, 0); let t = 1; const pl = [];
        for (let i = 0; i < n; i += 1) {
          const y = 2.0 + i * ab, innen = t > 0;
          leiste(B, innen ? -s * 2.9 : 0, y, innen ? -s * (0.12 + g) : -s * (2.78 - g), y, "quer");
          const gx = innen ? -s * (0.12 + g / 2) : -s * (2.78 - g / 2);
          pl.push([gx, y - 0.6], [gx, y + 0.5]); t = -t;
        }
        // Der kurze ist der Weg des Piloten: schmal, aber gerade.
        punkt(B, xk, 1.0, 3.2); punkt(B, xk, L - 1.0, 4.4); punkt(B, xk * 0.5, L);
        B.weg2 = [{ x: 0, y: 0, v: 9 }, ...pl.map(([x, y]) => ({ x, y, v: 3 })), { x: 0, y: L, v: 9 }];
        glocke(B, xk, 2.9); stern(B, xk, L / 2 + 0.4); glocke(B, xk, L - 2.2);
      },
      // Eine Glasplatte: kaum Reibung, was rollt, das rollt.
      glas(B, z, d) {
        BRETTER.loecher(B, z, Math.min(1, d * 0.75));
        B.glatt = true;
      },
      // Der Uhrzeiger wischt über das Zifferblatt und schiebt weg, was im Weg ist.
      zeiger(B, z, d) {
        voll(B, 7.4); const s = z() < 0.5 ? -1 : 1;
        B.zeiger = { x: 0, y: 3.7, l: 2.45, w: s * lerp(1.05, 1.9, d), ph: z() * PI2, n: d > 0.75 ? 2 : 1 };
        for (const p of [[-s * 2.2, 5.3], [-s * 2.2, 2.1], [s * 2.25, 1.5]]) if (d > 0.1 || p[1] > 5) B.loch.push({ x: p[0], y: p[1], r: 0.44 });
        // Auf der Seite, wo der Zeiger voraus läuft, kann man mit ihm mit.
        punkt(B, 0, 0); punkt(B, s * 1.0, 1.0, 4, { zeiger: true }); punkt(B, s * 1.75, 3.2, 6); punkt(B, s * 1.35, 5.6, 6); punkt(B, 0, 7.4);
        glocke(B, s * 1.8, 3.7); stern(B, -s * 1.5, 3.9);
      },
    };

    function brettBauen(W, k) {
      const B = {
        k, art: "", d: 0, y0: 0, y1: 0, L: 7, z0: 0, z1: 0, kasten: 0, glatt: false, neu: false,
        boden: [], loch: [], wand: [], klappe: [], scheibe: null, wippe: null, magnet: [], feder: [], murmel: [], zeiger: null, schub: null, ding: [], weg: [],
      };
      const z = wuerfel(Math.imul((W.saat ^ (k * 0x9e3779b1)) >>> 0, 0x85ebca6b) ^ (k + 77));
      z(); z();
      const vor = k > -1 ? W.br[k] : null;
      if (k < 0) { B.art = "start"; BRETTER.start(B); B.ding.length = 0; B.L = 6.5; } else {
        if (k < FEST.length) { [B.art, B.d] = FEST[k]; } else {
          // Nicht zweimal dasselbe, und die letzten drei nicht noch einmal.
          const zuletzt = [0, 1, 2].map((i) => W.br[k - i]?.art);
          do B.art = TOPF[Math.floor(z() * TOPF.length)]; while (zuletzt.includes(B.art));
          B.d = clamp(schwere(k) + (z() - 0.5) * 0.12, 0, 1.3);
        }
        BRETTER[B.art](B, z, B.d);
        B.neu = !W.br.some((q) => q.k >= 0 && q.art === B.art);
      }
      B.kasten = Math.max(0, Math.floor(k / K.KASTEN));
      // Vom Brett in die Welt: Alles rückt an seinen Platz.
      B.y0 = vor ? vor.y1 : -B.L; B.y1 = B.y0 + B.L;
      B.z0 = vor ? vor.z1 : 0;
      const y = B.y0, h = B.z0;
      for (const q of B.boden) { q[1] += y; q[3] += y; q[4] += h; }
      for (const l of B.loch) { l.y += y; l.h = (l.h || 0) + h; }
      for (const w of B.wand) { w.y0 += y; w.y1 += y; w.h += h; }
      for (const q of B.klappe) { q.y0 += y; q.y1 += y; }
      for (const q of [B.scheibe, B.zeiger]) if (q) q.y += y;
      if (B.wippe) { B.wippe.y0 += y; B.wippe.y1 += y; }
      if (B.schub) { B.schub.y0 += y; B.schub.y1 += y; }
      for (const l of [B.magnet, B.feder]) for (const q of l) q.y += y;
      for (const q of B.murmel) { q.y0 += y; q.y1 += y; }
      for (const q of B.ding) { q.y += y; q.h += h; }
      for (const q of B.weg) q.y += y;
      if (B.weg2) for (const q of B.weg2) q.y += y;
      B.z1 += B.z0;
      return B;
    }
    const brett = (W, k) => W.br[k + 1];
    function neueWelt(quelle) {
      const W = { saat: typeof quelle === "function" ? Math.floor(quelle() * 4294967296) >>> 0 : quelle >>> 0, br: [] };
      weltBis(W, 5);
      return W;
    }
    function weltBis(W, k) { while (W.br.length < k + 2) W.br.push(brettBauen(W, W.br.length - 1)); }

    // -------------------------------------------------------------------------
    // Was sich von selbst bewegt, nach t Sekunden
    // -------------------------------------------------------------------------
    // Wie weit eine Klapptür offen steht (0 zu, 1 auf). Bis WARNT Sekunden vorher glüht sie.
    const WARNT = 1.15, SCHWENK = 0.16;
    function klappeOffen(q, t) {
      const u = bruch((t + q.ph) / q.P) * q.P, h = q.P / 2;
      if (u < SCHWENK) return 1 - u / SCHWENK;
      return u < h ? 0 : Math.min(1, (u - h) / SCHWENK);
    }
    // 0 … 1, je näher am Aufgehen.
    function klappeWarnt(q, t) { const u = q.P / 2 - bruch((t + q.ph) / q.P) * q.P; return u > 0 && u < WARNT ? 1 - u / WARNT : 0; }
    // Ist sie von t0 bis t1 durchgehend zu?
    function klappeZu(q, t0, t1) { const u = bruch((t0 + q.ph) / q.P) * q.P; return u > SCHWENK && u + (t1 - t0) < q.P / 2; }
    function scheibenLoch(s, l, t, o) { const a = s.ph + s.w * t + l.a; o.x = s.x + l.d * kosinus(a); o.y = s.y + l.d * sinus(a); return o; }
    // Wo die i-te Murmel einer Bahn ist (NaN: keine).
    function murmelY(m, t, i) { const s = (bruch((t + m.ph) / m.T) + i) * m.T * m.v; return s < m.y1 - m.y0 ? m.y1 - s : NaN; }
    const murmelZahl = (m) => Math.ceil((m.y1 - m.y0) / (m.T * m.v));
    function magnetX(m, t) { return m.weit ? m.x + m.weit * sinus(m.w * t) : m.x; }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      const S = {
        W, tick: 0, ms: 0, t: 0,
        x: 0, y: 0.9, z: 0, vx: 0, vy: 0, vz: 0,
        kx: 0, ky: 0,                 // die Neigung, der das Brett gerade folgt
        k: 0,                         // auf welchem Brett
        kante: K.KANTE0, kWeg: -1, kNaechst: -1, faellt: [],
        lupe: 1, lupeT: 0,
        amRand: 0, randMax: 0, randAn: null, gerettet: new Set(), rettungen: 0,
        frei: false, flug: false, tief: false,
        wippe: new Map(), glocken: 0, sterne: 0, bonus: 0, genommen: new Set(),
        weit: 0, weit0: 0.9, punkte: 0, warnte: new Set(),
        aus: false, grund: "", grundK: 0, ereignis: [], rollt: "holz",
        H: { s: 0, nx: 0, ny: 0, h: 0, was: null, art: "", B: null, scheibe: null },
      };
      halt(S, S.x, S.y);
      return S;
    }
    function brettBei(W, y, k) { while (k > -1 && y < brett(W, k).y0) k -= 1; while (y >= brett(W, k).y1) { k += 1; weltBis(W, k + 4); } return k; }
    const melde = (S, art, mehr) => { S.ereignis.push({ art, ...mehr }); };
    // Das Brett, das eben klappt: Sekunden seit Beginn, sonst -1.
    function klapptSeit(S, k) { for (const f of S.faellt) if (f.k === k) return S.t - f.t; return -1; }

    // Was die Kugel bei (x, y) trägt: s ist, wie weit ihre Mitte über einen
    // Rand hinaus ist (0: Sie steht), nx und ny zeigen in die Leere.
    const ort = { x: 0, y: 0 };
    function halt(S, x, y) {
      const H = S.H, W = S.W;
      let drin = false, best = 1e9, bx = 0, by = 0;
      H.s = 0; H.nx = 0; H.ny = 0; H.art = ""; H.was = null; H.scheibe = null; H.B = null; H.h = -1e9;
      S.k = brettBei(W, y, S.k);
      for (let k = Math.max(S.kWeg, S.k - 1), kn = Math.max(S.k + 1, S.kWeg); k <= kn; k += 1) {
        const B = brett(W, k);
        for (const q of B.boden) {
          const dx = x < q[0] ? x - q[0] : x > q[2] ? x - q[2] : 0, dy = y < q[1] ? y - q[1] : y > q[3] ? y - q[3] : 0, d = dx * dx + dy * dy;
          if (d === 0) { if (!drin || q[4] > H.h) { drin = true; H.h = q[4]; H.B = B; H.scheibe = null; } } else if (!drin && d < best) { best = d; bx = dx; by = dy; H.h = q[4]; H.B = B; }
        }
        if (B.scheibe) {
          const q = B.scheibe, dx = x - q.x, dy = y - q.y, l = Math.sqrt(dx * dx + dy * dy);
          if (l <= q.r) { if (!drin) { drin = true; H.h = B.z0; H.B = B; } H.scheibe = q; } else if (!drin && (l - q.r) ** 2 < best) { const f = (l - q.r) / l; best = (l - q.r) ** 2; bx = dx * f; by = dy * f; H.h = B.z0; H.B = B; }
        }
      }
      if (!drin) {
        const s = Math.sqrt(best);
        H.s = s; H.nx = bx / s; H.ny = by / s; H.art = S.kWeg > -1 && y < brett(W, S.kWeg).y0 ? "brett" : "abgrund"; H.was = H.B;
        return H;
      }
      // Löcher und offene Klapptüren.
      for (let k = Math.max(S.kWeg, S.k - 1); k <= S.k + 1; k += 1) {
        const B = brett(W, k);
        for (const l of B.loch) lochPruefen(H, x, y, l.x, l.y, l.r, l);
        if (B.scheibe) for (const l of B.scheibe.loch) { scheibenLoch(B.scheibe, l, S.t, ort); lochPruefen(H, x, y, ort.x, ort.y, l.r, l); }
        for (const q of B.klappe) {
          if (x <= q.x0 || x >= q.x1 || y <= q.y0 || y >= q.y1 || klappeOffen(q, S.t) < 0.4) continue;
          const l = x - q.x0, r = q.x1 - x, u = y - q.y0, o = q.y1 - y, s = Math.min(l, r, u, o);
          if (s > H.s) { H.s = s; H.nx = s === l ? 1 : s === r ? -1 : 0; H.ny = H.nx ? 0 : s === u ? 1 : -1; H.art = "klappe"; H.was = q; }
        }
      }
      return H;
    }
    function lochPruefen(H, x, y, lx, ly, r, l) {
      const dx = lx - x, dy = ly - y, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) return;
      const d = Math.sqrt(d2), s = r - d;
      if (s <= H.s) return;
      H.s = s; H.nx = d > 1e-6 ? dx / d : 0; H.ny = d > 1e-6 ? dy / d : 1; H.art = l.magnet ? "magnet" : "loch"; H.was = l;
    }

    function prall(S, nx, ny, tief, e, vwx, vwy, art) {
      S.x += nx * tief; S.y += ny * tief;
      const vn = (S.vx - vwx) * nx + (S.vy - vwy) * ny;
      if (vn >= 0) return;
      S.vx -= (1 + e) * vn * nx; S.vy -= (1 + e) * vn * ny;
      if (vn < -0.35) melde(S, art, { v: -vn, x: S.x - nx * R, y: S.y - ny * R, nx, ny });
    }
    function anStrecke(S, x0, y0, x1, y1, dick, e, w, cx, cy, art) {
      const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1;
      const u = clamp(((S.x - x0) * dx + (S.y - y0) * dy) / l, 0, 1), px = x0 + dx * u, py = y0 + dy * u, ex = S.x - px, ey = S.y - py, d2 = ex * ex + ey * ey, m = R + dick;
      if (d2 >= m * m) return;
      const d = Math.sqrt(d2) || 1e-6;
      prall(S, ex / d, ey / d, m - d, e, w ? -w * (py - cy) : 0, w ? w * (px - cx) : 0, art);
    }

    // Eine halbe Rechenstrecke: h Sekunden.
    function teil(S, zx, zy, h) {
      const W = S.W;
      S.t += h;
      const f = Math.min(1, h / K.KIPP_T);
      S.kx += (zx - S.kx) * f; S.ky += (zy - S.ky) * f;

      // Die Kante. Weit voraus zu sein hilft nur ein Stück.
      const kv = kantenTempo(S.t);
      S.kante = Math.max(S.kante + kv * h, S.y - Math.max(K.FERN1, K.FERN0 - S.t * 0.07));
      weltBis(W, S.kNaechst + 3);
      const n = brett(W, S.kNaechst);
      if (!S.warnte.has(n.k) && S.kante >= n.y1 - kv * K.ZITTERN) { S.warnte.add(n.k); melde(S, "zittert", { k: n.k }); }
      if (S.kante >= n.y1) { S.faellt.push({ k: n.k, t: S.t }); S.kNaechst += 1; melde(S, "klappt", { k: n.k }); }
      while (S.faellt.length && S.kWeg < S.kNaechst) { const q = S.faellt.find((e) => e.k === S.kWeg); if (q && S.t - q.t >= K.HAELT) S.kWeg += 1; else break; }
      while (S.faellt.length && S.t - S.faellt[0].t > 4) S.faellt.shift();

      const H = S.H, B = H.B || brett(W, S.k), unten = !S.frei;
      let ax = S.kx * K.G, ay = S.ky * K.G, reib = 0;
      if (unten) {
        reib = B.glatt ? K.GLATT : K.REIB;
        if (H.scheibe) { const q = H.scheibe; ax += 1.9 * (-q.w * (S.y - q.y) - S.vx); ay += 1.9 * (q.w * (S.x - q.x) - S.vy); reib = 0.1; }
        if (B.schub && S.y > B.schub.y0 && S.y < B.schub.y1) ay += B.schub.a;
        const seit = klapptSeit(S, B.k);
        if (seit >= 0) ay -= 15 * Math.min(1, seit / K.HAELT);
        // Am Rand: Je weiter über der Kante, desto stärker zieht es hinein.
        if (H.s > 0 && H.s < R * K.RANDB) { const p = K.RAND * H.s / Math.sqrt(R * R - H.s * H.s); ax += H.nx * p; ay += H.ny * p; const g = (S.kx * H.nx + S.ky * H.ny) * K.G * K.HILFE; if (g < 0) { ax += H.nx * g; ay += H.ny * g; } }
      } else { ax *= K.LUFT; ay *= K.LUFT; }
      // Die Wippe neigt sich dorthin, wo die Kugel liegt – leer ruht sie auf der nahen Seite.
      for (let k = S.k - 1; k <= S.k + 1; k += 1) {
        const w = k >= 0 ? brett(W, k).wippe : null;
        if (!w) continue;
        let q = S.wippe.get(k);
        if (!q) { q = { n: -1, v: 0 }; S.wippe.set(k, q); }
        const auf = unten && S.y > w.y0 && S.y < w.y1 && Math.abs(S.x - w.x) < w.w + 0.1, hebel = auf ? (S.y - (w.y0 + w.y1) / 2) / ((w.y1 - w.y0) / 2) : -0.4;
        q.v += (hebel * 30 - q.v * 2.2) * h; q.n += q.v * h;
        if (q.n > 1) { if (q.v > 1) melde(S, "wippt", { k, v: q.v }); q.n = 1; q.v *= -0.25; } else if (q.n < -1) { if (q.v < -1) melde(S, "wippt", { k, v: -q.v }); q.n = -1; q.v *= -0.25; }
        if (auf) ay += w.a * q.n;
      }
      if (unten) for (let k = Math.max(0, S.k - 1); k <= S.k + 1; k += 1) for (const m of brett(W, k).magnet) {
        const dx = magnetX(m, S.t) - S.x, dy = m.y - S.y, d2 = dx * dx + dy * dy;
        if (d2 >= m.r * m.r) continue;
        const d = Math.sqrt(d2) || 1e-6, a = m.a * (1 - d2 / (m.r * m.r)) * Math.min(1, d / 0.4);
        ax += (dx / d) * a; ay += (dy / d) * a;
      }
      S.vx += ax * h; S.vy += ay * h;
      S.vx -= S.vx * reib * h; S.vy -= S.vy * reib * h;
      let v = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
      if (unten && v > 0 && !H.scheibe) { const q = Math.max(0, v - K.ROLL * h) / v; S.vx *= q; S.vy *= q; }
      if (v > K.V_MAX) { S.vx *= K.V_MAX / v; S.vy *= K.V_MAX / v; }
      const yVor = S.y, hVor = H.h;
      S.x += S.vx * h; S.y += S.vy * h;

      // Leisten, Zeiger, Murmeln.
      for (let k = Math.max(S.kWeg, S.k - 1); k <= S.k + 1; k += 1) {
        const q = brett(W, k);
        for (const w of q.wand) if (S.z < w.h + 0.42 && S.z > w.h - 0.3) anStrecke(S, w.x0, w.y0, w.x1, w.y1, K.WAND, K.PRALL, 0, 0, 0, "klack");
        if (q.zeiger && S.z < q.z0 + 0.42) {
          const u = q.zeiger;
          for (let i = 0; i < u.n; i += 1) { const a = u.ph + u.w * S.t + i * PI2 / u.n; anStrecke(S, u.x, u.y, u.x + u.l * kosinus(a), u.y + u.l * sinus(a), 0.13, 0.35, u.w, u.x, u.y, "zeiger"); }
        }
        if (S.z < q.z0 + 0.6) for (const m of q.murmel) {
          if (Math.abs(S.x - m.x) > R + m.r) continue;
          for (let i = murmelZahl(m); i >= 0; i -= 1) {
            const y = murmelY(m, S.t, i);
            if (!(Math.abs(S.y - y) < R + m.r)) continue;
            const ex = S.x - m.x, ey = S.y - y, d = Math.sqrt(ex * ex + ey * ey) || 1e-6;
            if (d < R + m.r) prall(S, ex / d, ey / d, R + m.r - d, K.STOSS, 0, -m.v, "murmel");
          }
        }
      }

      // Hoch und tief.
      halt(S, S.x, S.y);
      if (H.s === 0 && H.h > S.z + 0.12 && !S.tief) { S.y = yVor; S.vy = Math.abs(S.vy) * 0.35; halt(S, S.x, S.y); }
      const naheRand = H.s > 0 && H.s < R * K.RANDB;
      const boden = H.s === 0 ? H.h : naheRand ? H.h - (R - Math.sqrt(R * R - H.s * H.s)) : -1e9;
      S.vz -= K.GZ * h; S.z += S.vz * h;
      if (S.z <= boden) {
        if (S.tief && (boden - S.z > 0.01 || H.h - S.z > K.DRUEBEN * R)) {
          // Drüben angekommen: hoch genug, und sie springt heraus – sonst prallt sie zurück ins Loch.
          if (H.h - S.z < K.DRUEBEN * R) { S.z = boden; v = Math.sqrt(S.vx * S.vx + S.vy * S.vy); S.vx *= 0.84; S.vy *= 0.84; S.vz = Math.min(2.6, 0.3 * v); S.tief = false; S.frei = S.vz > 0.6; melde(S, "sprung", { v }); } else {
            const g = R * K.RANDB * 1.02 - H.s; S.x += H.nx * g; S.y += H.ny * g;
            const vn = S.vx * H.nx + S.vy * H.ny; if (vn < 0) { S.vx -= 1.4 * vn * H.nx; S.vy -= 1.4 * vn * H.ny; melde(S, "klack", { v: -vn, x: S.x, y: S.y, nx: H.nx, ny: H.ny }); }
          }
        } else {
          S.tief = false;
          if (S.vz < -1.6 && H.s === 0) { melde(S, "landet", { v: -S.vz, flug: S.flug }); if (S.flug) { S.vx *= 0.7; S.vy *= 0.6; S.flug = false; } S.vz *= -0.3; S.z = boden; S.frei = S.vz > 0.7; } else { S.z = boden; S.vz = 0; S.frei = false; S.flug = false; }
        }
      } else if (boden > -1e8 && !S.tief && S.z - boden < 0.03 && S.vz <= 0) { S.z = boden; S.vz = 0; S.frei = false; } else {
        S.frei = true;
        if (boden < -1e8 && S.z < H.h - 0.02) S.tief = true;
      }
      if (H.s === 0 && hVor - H.h > 0.2 && S.frei) melde(S, "stufe", {});

      // Am Rand: die Lupe, und die Rettung.
      const knapp = naheRand && !S.frei && H.s > 0.035;
      if (knapp) {
        if (!S.randAn) { S.randAn = { was: H.was, x: S.x, y: S.y }; S.randMax = 0; S.lupeT = 0; melde(S, "taumelt", { x: S.x, y: S.y }); }
        S.randMax = Math.max(S.randMax, H.s);
      }
      S.amRand = naheRand && !S.frei ? H.s : S.tief ? R : 0;
      if (S.randAn && H.s === 0 && !S.frei && !S.tief) {
        if (S.randMax > 0.1) {
          const neu = !S.gerettet.has(S.randAn.was);
          if (neu) { S.gerettet.add(S.randAn.was); S.rettungen += 1; S.bonus += K.RETTUNG; }
          melde(S, "gerettet", { x: S.x, y: S.y, n: neu ? K.RETTUNG : 0 });
        }
        S.randAn = null;
      }
      if (S.tief && S.z < H.h - 1.25 * R) { sturz(S, H.art); return; }

      // Federbolzen, Glöckchen und Sterne.
      for (let k = Math.max(S.kWeg, S.k); k <= S.k + 1; k += 1) {
        const q = brett(W, k);
        if (!S.frei) for (const e of q.feder) if (Math.abs(S.x - e.x) < e.b && Math.abs(S.y - e.y) < e.t) { S.vx = S.vx * 0.3 + (e.x - S.x) * 0.5; S.vy = e.vy; S.vz = e.vz; S.z += 0.03; S.frei = true; S.flug = true; S.tief = false; S.randAn = null; melde(S, "feder", { x: e.x, y: e.y }); }
        for (const e of q.ding) {
          if (S.genommen.has(e)) continue;
          const dx = S.x - e.x, dy = S.y - e.y;
          if (dx * dx + dy * dy < 0.36 && Math.abs(S.z - e.h) < 0.75) { S.genommen.add(e); S.bonus += e.n; if (e.art === "stern") S.sterne += 1; else S.glocken += 1; melde(S, e.art, { x: e.x, y: e.y, h: e.h, n: e.n }); }
        }
      }
      if (yVor < brett(W, S.k).y0 && S.y >= brett(W, S.k).y0 && S.k > 0) melde(S, "fuge", { k: S.k, v });
      S.weit = Math.max(S.weit, S.y - S.weit0);
      S.punkte = Math.floor(S.weit) + S.bonus;
    }
    function sturz(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund || "abgrund"; melde(S, "sturz", { grund: S.grund }); }

    // Ein Schritt mit der Neigung (nx, ny) in Stufen (−31 … 31).
    function schritt(S, nx, ny) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1; S.ms += K.TAKT_MS;
      const zaeh = S.randAn && S.lupeT < K.LUPE_T;
      if (zaeh) S.lupeT += DT;
      const ziel = zaeh ? K.LUPE : 1;
      S.lupe += (ziel - S.lupe) * (zaeh ? 0.4 : 0.09);
      const h = (DT * S.lupe) / 2;
      teil(S, nx / K.STUFEN, ny / K.STUFEN, h);
      if (!S.aus) teil(S, nx / K.STUFEN, ny / K.STUFEN, h);
    }
    // Die Neigung aus einem Vektor (Länge höchstens 1) in Stufen.
    function stufen(x, y, o) {
      const l = Math.sqrt(x * x + y * y), f = (l > 1 ? 1 / l : 1) * K.STUFEN;
      o.x = Math.round(x * f); o.y = Math.round(y * f);
      return o;
    }
    // Eine Zahl für die Aufzeichnung und zurück.
    const M = 2 * K.STUFEN + 1;
    const packe = (x, y, aus) => (x + K.STUFEN) + M * (y + K.STUFEN) + (aus ? M * M : 0);
    function entpacke(c, o) { const q = Math.max(0, Math.round(c)); o.aus = q >= M * M; const r = q % (M * M); o.x = (r % M) - K.STUFEN; o.y = Math.floor(r / M) - K.STUFEN; return o; }

    return { K, DT, FEST, TOPF, KANTE, kantenTempo, schwere, sinus, kosinus, wuerfel, neueWelt, weltBis, brett, brettBei, neuerLauf, schritt, halt, sturz, stufen, packe, entpacke, klappeOffen, klappeWarnt, klappeZu, scheibenLoch, murmelY, murmelZahl, magnetX, klapptSeit, wegAbstand };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot fährt den Weg jedes Bretts ab: für die Vorführung und
  // die Prüfung – und, mit Verzug und zittriger Hand, als nachgebildeter Mensch
  // (o.verzug in Schritten, o.zittern in Metern, o.tempo, o.scheu).
  function pilotBauen(kern) {
    const { K, brett, weltBis } = kern;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const R = K.R;
    function pilotNeu(o = {}) {
      return { tempo: 5.2, griff: 5.2, verzug: 0, zittern: 0, hand: 0, bremst: 5.5, vorsicht: 0, sprung: 0, ...o, z: kern.wuerfel(o.saat ?? 1), i: 0, k: -1, zuletzt: [], fx: 0, fy: 0, gx: 0, gy: 0, soll: { x: 0, y: 0 }, seite: 0, reihe: -1, reiheK: -1 };
    }
    const ziel = { x: 0, y: 0, v: 0 };
    // Der Weg rund um die Kugel: ein paar Punkte voraus.
    function naechster(S, P, x, y) {
      const W = S.W, k0 = kern.brettBei(W, y, S.k);
      weltBis(W, k0 + 3);
      // Der Punkt auf dem Weg, ein Stück voraus; dazu, wie schnell man dort sein darf.
      const v = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
      let best = 1e9, bk = k0, bi = 1, bu = 0;
      for (let k = Math.max(0, k0 - 1); k <= k0 + 1; k += 1) {
        const w = brett(W, k).weg;
        for (let i = 1; i < w.length; i += 1) {
          const a = w[i - 1], b = w[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1e-9, u = clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1);
          const ex = x - a.x - dx * u, ey = y - a.y - dy * u, d = ex * ex + ey * ey;
          if (d < best - 1e-6 || (k === bk && i === bi + 1 && u > 0 && d < best + 0.02)) { best = d; bk = k; bi = i; bu = u; }
        }
      }
      let rest = 0.42 + v * (0.16 + P.verzug * kern.DT * (P.weitblick ?? 0.9)) - Math.min(0.3, Math.sqrt(best) * 0.35), k = bk, i = bi, u = bu, weg = 0, tempo = P.tempo, gefunden = false;
      for (let n = 0; n < 14; n += 1) {
        const w = brett(W, k).weg, a = w[i - 1], b = w[i], dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy);
        const uebrig = l * (1 - u);
        if (!gefunden && uebrig >= rest) { const q = u + rest / (l || 1); ziel.x = a.x + dx * q; ziel.y = a.y + dy * q; gefunden = true; }
        rest -= uebrig; weg += uebrig;
        // An der Ecke darf sie nur so schnell sein, wie der Knick es zulässt.
        const nw = i + 1 < w.length ? w[i + 1] : brett(W, k + 1).weg[1], ex = nw.x - b.x, ey = nw.y - b.y, m = Math.sqrt(ex * ex + ey * ey) || 1;
        const knick = l > 0.05 ? (dx * ex + dy * ey) / (l * m) : 1, vE = Math.min(b.v, P.tempo) * (0.38 + 0.62 * Math.max(0, knick));
        tempo = Math.min(tempo, Math.sqrt(vE * vE + 2 * P.bremst * weg));
        if (weg > 4.5) break;
        i += 1; u = 0; if (i >= w.length) { i = 1; k += 1; }
      }
      ziel.v = tempo;
      return best;
    }
    // Wohin will er kippen? Antwort in Stufen.
    function steuere(S, P) {
      // Was er sieht, ist verzug Schritte alt; die Geschwindigkeit schätzt er.
      P.zuletzt.push(S.x, S.y, S.vx, S.vy);
      if (P.zuletzt.length > 4 * (P.verzug + 1)) P.zuletzt.splice(0, 4);
      const q = P.zuletzt, T = P.verzug * kern.DT;
      if (P.zittern && S.tick % 9 === 0) { P.fx += ((P.z() + P.z() - 1) * P.zittern - P.fx) * 0.35; P.fy += ((P.z() + P.z() - 1) * P.zittern - P.fy) * 0.35; }
      // Ein Mensch rechnet voraus, was seine eigene Neigung inzwischen getan hat – aber nicht genau.
      const v0x = q[2], v0y = q[3], vor = P.verzug ? P.vor ?? 0.85 : 1;
      const x = q[0] + (v0x * 0.5 + S.vx * 0.5) * T * vor + P.fx, y = q[1] + (v0y * 0.5 + S.vy * 0.5) * T * vor + P.fy, vx = v0x + (S.vx - v0x) * vor, vy = v0y + (S.vy - v0y) * vor;
      naechster(S, P, x, y);
      const W = S.W, B = brett(W, S.k), t = S.t;
      let zx = ziel.x, zy = ziel.y, zv = ziel.v;
      const nB = brett(W, S.k + 1);
      // Klapptüren: die Seite, die lange genug zu bleibt; sonst davor warten.
      for (const C of [B, nB]) {
        if (C.klappe.length) {
          for (let r = 0; r * 2 < C.klappe.length; r += 1) {
            const a = C.klappe[r * 2], b = C.klappe[r * 2 + 1];
            if (y > a.y1 + 0.1 || y < a.y0 - 2.2) continue;
            const drauf = y > a.y0 - 0.02, vv = Math.max(2.4, P.tempo * 0.75);
            const bis = Math.max(0, a.y0 - y) / vv, durch = (a.y1 - Math.max(y, a.y0) + 0.25) / vv, luft = 0.12 + P.vorsicht;
            let wahl = 0, bald = 9;
            for (const s of [a, b]) for (let e = 0; e < 3.2; e += 0.1) if (kern.klappeZu(s, t + bis + e, t + bis + e + durch + luft)) { const quer = Math.abs((s.s * 1.4) - x) / 3.2; const kosten = Math.max(e, quer - bis); if (kosten < bald) { bald = kosten; wahl = s.s; } break; }
            if (drauf) { zx = x > 0 ? Math.max(0.6, Math.min(2.2, x)) : Math.min(-0.6, Math.max(-2.2, x)); zy = a.y1 + 1; zv = Math.max(3.4, P.tempo * 0.9); } else {
              zx = wahl * 1.35; const da = Math.abs(x - zx) < 0.95;
              if (bald < 0.12 && da) { zy = a.y1 + 0.6; zv = Math.max(3.2, P.tempo * 0.8); } else { zy = a.y0 - 0.62; zv = Math.min(3, Math.sqrt((zx - x) ** 2 + (zy - y) ** 2) * 2.4); }
            }
            r = 9;
          }
        }
        // Der Zeiger: hinter ihm her, wenn er gerade vorbei ist.
        if (C.zeiger && y > C.zeiger.y - 3.1 && y < C.zeiger.y + 0.4) {
          const u = C.zeiger, s = Math.sign(u.w);
          if (y < u.y - 1.95) {
            // Wie weit ist der nächste Arm noch von der Durchfahrt weg?
            let am = 9;
            for (let n = 0; n < u.n; n += 1) { let a = ((u.ph + u.w * t + n * 6.283185307179586 / u.n) * s) % 6.283185307179586; if (a < 0) a += 6.283185307179586; const w = s > 0 ? 0 : 3.141592653589793; let vorbei = (a - (w * s + (s > 0 ? -0.75 : -0.75))) % 6.283185307179586; if (vorbei < 0) vorbei += 6.283185307179586; am = Math.min(am, vorbei); }
            const vorbei = am, luecke = 6.283185307179586 / u.n;
            if (!(vorbei > 0.12 && vorbei < luecke * 0.42)) { zx = s * 0.95; zy = u.y - 2.75; zv = Math.min(2.4, Math.sqrt((zx - x) ** 2 + (zy - y) ** 2) * 2.4); } else zv = Math.max(zv, 4.6);
          }
        }
        // Murmeln: die Rinne, in der am längsten keine kommt.
        if (C.murmel.length && y > C.y0 - 0.9 && y < C.y1 - 0.4) {
          let bw = -1e9, bx = 0;
          for (const bahn of [-1.85, 0, 1.85, -0.93, 0.93]) {
            let nah = 7;
            for (const m of C.murmel) {
              if (Math.abs(m.x - bahn) > R + m.r + 0.02) continue;
              for (let n = kern.murmelZahl(m); n >= 0; n -= 1) { const my = kern.murmelY(m, t, n); if (my > y - 0.75) nah = Math.min(nah, Math.max(0, my - y)); }
            }
            const loch = Math.abs(Math.abs(bahn) - 0.93) < 0.01 && C.loch.some((l) => l.y > y - 0.7 && l.y < y + 1.4) ? 5 : 0;
            const w = nah - Math.abs(bahn - x) * 0.9 - loch;
            if (w > bw) { bw = w; bx = bahn; }
          }
          zx = bx; const quer = Math.abs(bx - x);
          const q2 = C.loch.filter((l) => l.y > y - 0.7 && l.y < y + 1.05), rinne = Math.abs(x) < 0.93 ? 0 : x > 0 ? 1.85 : -1.85;
          if (q2.length && quer > 0.5 && !(Math.abs(x) > 1.7 && Math.abs(bx) > 1.7 && x * bx > 0)) { zx = rinne; zy = y + (Math.abs(rinne - x) > 0.35 ? 0.4 : 1); zv = Math.min(P.tempo, Math.abs(rinne - x) > 0.35 ? 2.4 : 4); } else { zy = y + (quer > 0.6 ? 0.35 : 1.2); zv = quer > 0.6 ? 3.2 : Math.min(P.tempo, 4.2); }
        }
        // Wippe: Schwung holen, dann bremsen.
        if (C.wippe && y > C.y0 - 0.4 && y < (C.wippe.y0 + C.wippe.y1) / 2 + 0.25) zv = Math.max(zv, 4.4);
      }
      // Das Rad: der Drehung entgegenhalten (unten steht, was es ausmacht).
      let dx = zx - x, dy = zy - y; const l = Math.sqrt(dx * dx + dy * dy) || 1;
      let ax = ((dx / l) * zv - vx) * P.griff, ay = ((dy / l) * zv - vy) * P.griff;
      const sp = P.verzug ? 0.75 : 1;
      if (B.scheibe && !S.frei) { const c = B.scheibe; if ((x - c.x) ** 2 + (y - c.y) ** 2 < c.r * c.r) {
        // Kommt ein Loch der Scheibe entgegen, weicht er ihm aus.
        for (const h of c.loch) { const o = kern.scheibenLoch(c, h, t + 0.22, { x: 0, y: 0 }), ex = x + vx * 0.22 - o.x, ey = y + vy * 0.22 - o.y, d = Math.sqrt(ex * ex + ey * ey) || 1; if (d < 1.15) { ax += (ex / d) * (1.15 - d) * 22; ay += (ey / d) * (1.15 - d) * 14; } }
        ax -= 1.9 * (-c.w * (y - c.y) - vx) * sp; ay -= 1.9 * (c.w * (x - c.x) - vy) * sp;
      } }
      for (const C of [B, nB]) for (const m of C.magnet) { const ex = kern.magnetX(m, t) - x, ey = m.y - y, d2 = ex * ex + ey * ey; if (d2 < m.r * m.r) { const d = Math.sqrt(d2) || 1, a = m.a * (1 - d2 / (m.r * m.r)) * sp; ax -= (ex / d) * a; ay -= (ey / d) * a; } }
      if (B.schub && y > B.schub.y0 && y < B.schub.y1) ay -= B.schub.a * sp;
      if (B.wippe && y > B.wippe.y0 && y < B.wippe.y1) ay -= B.wippe.a * (S.wippe.get(B.k)?.n ?? -1) * sp;
      // Am Rand hilft nur eines: weg davon.
      if (S.H.s > 0.02 && !S.frei) { const f = P.verzug ? (S.randSeit = S.randAn ? (S.randSeit || 0) + 1 : 0) > P.verzug : true; if (f) { ax = -S.H.nx * 12; ay = -S.H.ny * 12; } } else S.randSeit = 0;
      let kx = ax / K.G, ky = ay / K.G;
      if (P.hand) { if (S.tick % 6 === 0) { P.gx = (P.z() + P.z() - 1) * P.hand; P.gy = (P.z() + P.z() - 1) * P.hand; } kx += P.gx; ky += P.gy; }
      return kern.stufen(kx, ky, P.soll);
    }
    return { pilotNeu, steuere };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const { brett } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const streu = (a) => (Math.random() - 0.5) * 2 * a;

  const TOP_COUNT = 5;
  const STURZ_MS = 1200;          // so lange sieht man sie fallen, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kugellabyrinth", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    probe: { x: 0, y: 0, aus: false },                // die Neigung der laufenden Probe, in Stufen
    vor: { x: 0, y: 0, z: 0 },                        // einen Schritt zuvor – fürs Bild dazwischen
    kugel: { x: 0, y: 0, z: 0 },                      // wo das Bild sie gerade zeigt
    neig: { x: 0, y: 0 },   // wohin die Hand kippt (−1 … 1)
    bildNeig: { x: 0, y: 0 },
    roll: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    schilder: [],           // «+3», das aufsteigt
    stoss: 0,               // Rütteln
    taumel: 0,              // 0 … 1: am Rand, das Bild rückt heran
    fall: null,             // der Sturz, fürs Bild
    auf: new Map(),         // welche Bretter wie lange schon aufgeklappt sind
    aufSeit: 0,
    geister: [],
    neuling: true,
    beruehrung: false,
    kasten: 0,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let gl = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let ersteRunde = true;

  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Steuerung: ein Finger (oder die Maus) zieht, oder die Tasten
  // ---------------------------------------------------------------------------
  // Die Strecke vom Auflagepunkt ist die Neigung. Zieht der Finger weiter als
  // voll, wandert der Auflagepunkt mit – so wirkt die Umkehr sofort, und man
  // muss nie nachgreifen.
  const finger = { id: null, x0: 0, y0: 0, x: 0, y: 0, weite: 70, seit: 0 };
  const tasten = { l: false, r: false, o: false, u: false, x: 0, y: 0 };
  function fingerNeigung() {
    let dx = (finger.x - finger.x0) / finger.weite, dy = -(finger.y - finger.y0) / finger.weite;
    const l = Math.hypot(dx, dy);
    if (l > 1) { const f = (l - 1) / l; finger.x0 += (finger.x - finger.x0) * f; finger.y0 += (finger.y - finger.y0) * f; dx /= l; dy /= l; }
    // Um die Waage herum fein, aussen kräftig.
    const m = Math.min(1, l), f = m > 0 ? 0.62 + 0.38 * m : 0;
    state.neig.x = dx * f; state.neig.y = dy * f;
  }
  function aufsetzen(id, x, y) {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    finger.id = id; finger.x0 = x; finger.y0 = y; finger.x = x; finger.y = y; finger.seit = state.zeit;
    finger.weite = clamp(Math.min(view.cssW, view.cssH) * 0.19, 58, 96);
    state.neig.x = 0; state.neig.y = 0;
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function ziehen(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; fingerNeigung(); }
  function abheben(id) { if (finger.id !== id) return; finger.id = null; state.neig.x = 0; state.neig.y = 0; }
  function allesLos() { finger.id = null; tasten.l = false; tasten.r = false; tasten.o = false; tasten.u = false; tasten.x = 0; tasten.y = 0; state.neig.x = 0; state.neig.y = 0; }
  // Tasten neigen weich: in gut einer Zehntelsekunde ganz.
  function tastenTakt(dt) {
    if (finger.id !== null) return;
    let x = (tasten.r ? 1 : 0) - (tasten.l ? 1 : 0), y = (tasten.o ? 1 : 0) - (tasten.u ? 1 : 0);
    if (x && y) { x *= 0.7071; y *= 0.7071; }
    const f = 1 - Math.exp(-dt * (x || y ? 9 : 14));
    tasten.x += (x - tasten.x) * f; tasten.y += (y - tasten.y) * f;
    if (Math.abs(tasten.x) + Math.abs(tasten.y) < 0.01 && !x && !y) { tasten.x = 0; tasten.y = 0; }
    state.neig.x = tasten.x; state.neig.y = tasten.y;
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Das Rollen: je Unterlage eine eigene Kulisse, überblendet.
  const rollen = { holz: null, glas: null, metall: null, uhr: null };
  function kulisseAn() {
    kulisseAus();
    const k = klang()?.kulisse;
    if (!k) return;
    rollen.holz = k("kugellabyrinth.holz", { laut: 0 }) || null;
    rollen.glas = k("kugellabyrinth.glas", { laut: 0 }) || null;
    rollen.metall = k("kugellabyrinth.metall", { laut: 0 }) || null;
    rollen.uhr = k("kugellabyrinth.uhrwerk", { laut: 0.35 }) || null;
  }
  function kulisseAus() { for (const n of Object.keys(rollen)) { rollen[n]?.stop?.(); rollen[n] = null; } }
  // Worauf rollt sie? Glas und Eis klingen hell, Rad, Klapptür und Rand nach Metall.
  function unterlage(S) {
    if (S.H.scheibe || S.amRand > 0) return "metall";
    const B = S.H.B;
    if (!B) return "holz";
    for (const q of B.klappe) if (S.x > q.x0 && S.x < q.x1 && S.y > q.y0 && S.y < q.y1) return "metall";
    return B.glatt || B.kasten % 5 === 3 ? "glas" : "holz";
  }
  const lautheit = { holz: 0, glas: 0, metall: 0 };
  function klangTakt(dt) {
    if (!rollen.holz && !rollen.uhr) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const v = Math.hypot(S.vx, S.vy) * S.lupe, was = laeuft && !S.frei && v > 0.06 ? unterlage(S) : "";
    const k = clamp(v / 7.5, 0, 1);
    for (const n of ["holz", "glas", "metall"]) {
      const soll = was === n ? 0.16 + 0.84 * Math.pow(k, 0.62) : 0;
      lautheit[n] += (soll - lautheit[n]) * Math.min(1, dt * (soll > lautheit[n] ? 30 : 16));
      if (was === n) rollen[n]?.setze?.(k);
      rollen[n]?.laut?.(lautheit[n] < 0.01 ? 0 : lautheit[n]);
    }
    const eng = laeuft ? clamp(1 - (S.y - S.kante) / 12, 0, 1) : 0;
    rollen.uhr?.setze?.(eng); rollen.uhr?.laut?.(laeuft ? 0.3 + 0.5 * eng : 0.2);
  }
  // Die Glöckchen spielen eine Tonleiter hinauf, solange man sie rasch holt.
  const LEITER = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
  let leiterNr = 0, leiterZeit = -9;
  function glockenTon(plus = 0) { if (state.zeit - leiterZeit > 6) leiterNr = 0; leiterZeit = state.zeit; const n = LEITER[Math.min(LEITER.length - 1, leiterNr + plus)]; leiterNr = (leiterNr + 1) % LEITER.length; return n; }

  // ---------------------------------------------------------------------------
  // Was es zu sehen und zu hören gibt, wenn etwas geschieht
  // ---------------------------------------------------------------------------
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  function funken(x, y, z, n, kraft = 1, c = [1, 0.75, 0.35]) { for (let i = 0; i < wenige(n); i += 1) teil(1, x, y, z, streu(2.6 * kraft), streu(2.6 * kraft), 0.6 + Math.random() * 2.6 * kraft, 0.25 + Math.random() * 0.4, 0.05 + Math.random() * 0.05, c, { fall: 9, add: 1 }); }
  function glanz(x, y, z, n, c = [1, 0.85, 0.45], kraft = 1) { for (let i = 0; i < wenige(n); i += 1) { const a = Math.random() * TAU, v = (0.6 + Math.random() * 2) * kraft; teil(2, x, y, z, Math.cos(a) * v, Math.sin(a) * v, 0.5 + Math.random() * 1.6, 0.45 + Math.random() * 0.5, 0.12 + Math.random() * 0.16, c, { luft: 1.8, add: 1, dreh: streu(3) }); } }
  function splitter(x, y, z, n, c, kraft = 1) { for (let i = 0; i < wenige(n); i += 1) teil(3, x + streu(0.6), y + streu(0.2), z, streu(2.4 * kraft), streu(1.8 * kraft), 1 + Math.random() * 3 * kraft, 0.7 + Math.random() * 0.5, 0.09 + Math.random() * 0.13, c, { fall: 11, dreh: streu(12) }); }
  function staub(x, y, z, n, kraft = 1, c = [0.75, 0.6, 0.48]) { for (let i = 0; i < wenige(n); i += 1) teil(0, x + streu(1.4 * kraft), y + streu(0.3), z, streu(0.8 * kraft), streu(0.6 * kraft), 0.2 + Math.random() * 0.7, 0.6 + Math.random() * 0.7, 0.35 + Math.random() * 0.5 * kraft, c, { luft: 1.6, a: 0.28 }); }
  function schild(text, x, y, z, gold = true) { state.schilder.push({ text, x, y, z, l: 1.15, max: 1.15, gold }); }

  // Die Zahl steht neben der Kugel, nicht auf ihr.
  const neben = (x) => x + (x > 0.9 ? -0.95 : 0.95);
  function ereignisse(S) {
    for (let i = 0; i < S.ereignis.length; i += 1) {
      const e = S.ereignis[i], k = brett(S.W, S.k);
      if (e.art === "klack") {
        const l = clamp(e.v / 6, 0.05, 1), hart = k.kasten % 5;
        ton("kugellabyrinth.klack", { laut: 0.2 + 0.9 * l, hoehe: (hart === 3 || hart === 2 ? 1.28 : 1) * (1.12 - 0.22 * l + Math.random() * 0.06) }, 45);
        if (e.v > 2.4) { funken(e.x, e.y, S.z + 0.25, 3 + Math.round(l * 7), 0.4 + 0.6 * l); state.stoss = Math.max(state.stoss, (l - 0.3) * 0.5); }
        if (e.v > 3) kids()?.vibrate?.(8);
      } else if (e.art === "murmel") {
        ton("kugellabyrinth.murmel", { laut: 0.5 + clamp(e.v / 9, 0, 0.7), hoehe: 0.95 + Math.random() * 0.12 }, 60);
        glanz(e.x, e.y, S.z + 0.35, 6, [0.7, 0.95, 1]); state.stoss = Math.max(state.stoss, 0.3); kids()?.vibrate?.(14);
      } else if (e.art === "zeiger") { ton("kugellabyrinth.klack", { laut: 0.6, hoehe: 0.72 }, 160); state.stoss = Math.max(state.stoss, 0.15); }
      else if (e.art === "glocke") {
        ton("kugellabyrinth.glocke", { laut: 0.95, note: glockenTon() }, 0);
        glanz(e.x, e.y, e.h + 0.35, 9); schild(`+${e.n}`, neben(e.x), e.y, e.h + 1.1); kids()?.vibrate?.(8);
      } else if (e.art === "stern") {
        ton("kugellabyrinth.stern", { laut: 1 }, 0);
        glanz(e.x, e.y, e.h + 0.4, 22, [1, 0.9, 0.55], 1.6); schild(`+${e.n}`, neben(e.x), e.y, e.h + 1.2); kids()?.vibrate?.([10, 30, 14]);
      } else if (e.art === "fuge") {
        ton("kugellabyrinth.fuge", { laut: 0.25 + clamp((e.v || 0) / 9, 0, 0.6) }, 80);
        const kasten = Math.floor(e.k / K.KASTEN);
        if (kasten !== state.kasten) { state.kasten = kasten; ton("kugellabyrinth.stern", { laut: 0.7, hoehe: 0.5 }, 0); glanz(S.x, S.y, S.z + 0.5, 26, [1, 0.9, 0.6], 2.4); }
      } else if (e.art === "taumelt") { ton("kugellabyrinth.rand", { laut: 0.9 }, 200); kids()?.vibrate?.(10); }
      else if (e.art === "gerettet") {
        ton("kugellabyrinth.rettung", { laut: e.n ? 0.9 : 0.4 }, 120); kids()?.vibrate?.([12, 20, 12]);
        glanz(e.x, e.y, S.z + 0.3, 16, [1, 0.7, 0.3], 1.3);
        if (e.n) schild(`+${e.n}`, neben(e.x), e.y, S.z + 1.1);
      } else if (e.art === "sprung") { ton("kugellabyrinth.klack", { laut: 0.8, hoehe: 1.3 }, 40); funken(S.x, S.y, S.z + 0.05, 8, 0.8); }
      else if (e.art === "landet") {
        const l = clamp(e.v / 8, 0.1, 1);
        ton("kugellabyrinth.fuge", { laut: 0.5 + 0.6 * l, hoehe: 0.8 - 0.15 * l }, 50);
        if (e.v > 3) { staub(S.x, S.y, S.z + 0.05, 5, 0.6); state.stoss = Math.max(state.stoss, 0.5 * l); }
      } else if (e.art === "stufe") ton("kugellabyrinth.fuge", { laut: 0.6, hoehe: 0.85 }, 60);
      else if (e.art === "feder") { ton("kugellabyrinth.feder", { laut: 1 }, 0); state.federWeg = { x: e.x, y: e.y, t: 0 }; funken(e.x, e.y, S.z + 0.1, 10, 0.9); kids()?.vibrate?.(18); state.stoss = Math.max(state.stoss, 0.35); }
      else if (e.art === "wippt") { ton("kugellabyrinth.fuge", { laut: 0.6 + clamp(e.v / 9, 0, 0.5), hoehe: 0.55 }, 150); const w = brett(S.W, e.k).wippe; staub(w.x, w.y1, S.z, 5, 0.8); }
      else if (e.art === "zittert") ton("kugellabyrinth.knarren", { laut: 0.75, hoehe: 0.9 + Math.random() * 0.2 }, 0);
      else if (e.art === "klappt") {
        const nah = clamp(1 - (S.y - brett(S.W, e.k).y1) / 14, 0.25, 1);
        ton("kugellabyrinth.krachen", { laut: 0.35 + 0.65 * nah, hoehe: 0.9 + Math.random() * 0.2 }, 0);
        state.stoss = Math.max(state.stoss, 0.65 * nah); bretterSplittern(e.k); if (nah > 0.6) kids()?.vibrate?.(24);
      } else if (e.art === "sturz") sturz(e.grund);
    }
  }
  function bretterSplittern(k) {
    const B = brett(state.S.W, k), c = KASTEN[B.kasten % 5].span;
    for (const x of [-2.4, -0.8, 0.8, 2.4]) splitter(x, B.y0 + 0.1, B.z0 - 0.2, 5, c, 1);
    staub(0, B.y0 + 0.4, B.z0 - 0.1, 9, 1.8);
  }
  // Klapptüren hört man: dreimal ticken, dann klappt sie. Der Takt hängt an der Spielzeit.
  const klappenStand = new Map();
  function klappenHoeren(S) {
    for (let k = S.k; k <= S.k + 1; k += 1) {
      const B = brett(S.W, k);
      for (let i = 0; i < B.klappe.length; i += 1) {
        const q = B.klappe[i], w = kern.klappeWarnt(q, S.t), stand = w > 0 ? 1 + Math.floor(w * 3) : kern.klappeOffen(q, S.t) > 0.5 ? 9 : 0, vor = klappenStand.get(q) ?? stand;
        if (stand !== vor) { const laut = k === S.k ? 1 : 0.45; if (stand === 9) ton("kugellabyrinth.krachen", { laut: 0.3 * laut, hoehe: 1.7 }, 60); else if (stand) ton("kugellabyrinth.tick", { laut: 0.6 * laut, hoehe: 1 + stand * 0.08 }, 40); }
        klappenStand.set(q, stand);
      }
    }
  }

  // Es ist aus: durch ein Loch, über den Rand oder mit dem Brett in die Tiefe.
  function sturz(wie) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war.
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...ortVon(S), c: kern.packe(state.probe.x, state.probe.y, true) });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    state.fall = { t: 0, x: S.x, y: S.y, z: S.z, vx: S.vx * (wie === "loch" || wie === "magnet" ? 0.12 : 0.55), vy: S.vy * (wie === "loch" || wie === "magnet" ? 0.12 : 0.55), vz: Math.min(-1.5, S.vz), auf: false };
    ton("kugellabyrinth.plumps", { laut: 1 }, 0);
    kids()?.vibrate?.([20, 50, 90]);
    if (state.phase === "zuschauen") return;
    allesLos();
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }
  function fallTakt(dt) {
    const F = state.fall;
    if (!F) return;
    F.t += dt; F.vz -= 13 * dt;
    F.x += F.vx * dt; F.y += F.vy * dt; F.z += F.vz * dt;
    rollenLassen(F.vx * dt + 0.02, F.vy * dt + 0.03);
    if (!F.auf && F.t > 0.72) { F.auf = true; funken(F.x, F.y, F.z, 26, 2.2); glanz(F.x, F.y, F.z, 12, [1, 0.8, 0.4], 2.4); state.stoss = Math.max(state.stoss, 0.5); F.vz *= -0.32; F.vx = streu(3); F.vy = streu(2); }
  }
  // Die Drehung der Kugel: Sie rollt um die Achse quer zu ihrem Weg.
  const M3 = new Float32Array(9);
  function rollenLassen(dx, dy) {
    const d = Math.hypot(dx, dy);
    if (d < 1e-5) return;
    const w = d / K.R, ax = -dy / d, ay = dx / d, c = Math.cos(w), s = Math.sin(w), t = 1 - c, r = state.roll;
    // R · roll, spaltenweise.
    const a00 = t * ax * ax + c, a01 = t * ax * ay, a02 = s * ay, a11 = t * ay * ay + c, a12 = -s * ax;
    for (let i = 0; i < 3; i += 1) { const x = r[i * 3], y = r[i * 3 + 1], z = r[i * 3 + 2]; M3[i * 3] = a00 * x + a01 * y + a02 * z; M3[i * 3 + 1] = a01 * x + a11 * y + a12 * z; M3[i * 3 + 2] = -a02 * x - a12 * y + c * z; }
    r.set(M3);
  }

  // ---------------------------------------------------------------------------
  // Das Bild: Rechnen mit 4×4-Tafeln (spaltenweise, wie WebGL sie will)
  // ---------------------------------------------------------------------------
  const eins = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const malPuffer = new Float32Array(16);
  function mal(o, a, b) {
    const m = malPuffer;
    for (let s = 0; s < 16; s += 4) for (let z = 0; z < 4; z += 1) m[s + z] = a[z] * b[s] + a[4 + z] * b[s + 1] + a[8 + z] * b[s + 2] + a[12 + z] * b[s + 3];
    o.set(m); return o;
  }
  // Verschoben nach (x, y, z), gedreht um z, dann gekippt um die Achse x, gestreckt mit s.
  function lage(o, x, y, z, rz = 0, rx = 0, s = 1) {
    const c = Math.cos(rz), d = Math.sin(rz), e = Math.cos(rx), f = Math.sin(rx);
    o[0] = c * s; o[1] = d * s; o[2] = 0; o[3] = 0;
    o[4] = -d * e * s; o[5] = c * e * s; o[6] = f * s; o[7] = 0;
    o[8] = d * f * s; o[9] = -c * f * s; o[10] = e * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
    return o;
  }
  const hexFarbe = new Map();
  // Farben als Licht: das Hex-Zeichen quadriert (fast sRGB).
  function farbe(h) { let f = hexFarbe.get(h); if (!f) { const n = parseInt(h.slice(1), 16); f = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; hexFarbe.set(h, f); } return f; }

  // --- Die fünf Kästen: woraus sie sind und welches Licht darin steht ---
  const STOFF = { nuss: 0, ahorn: 1, eben: 2, perl: 3, messing: 4, samt: 5, glas: 6, eis: 7, sterne: 8, glatt: 9 };
  const KASTEN = [
    { name: "Nussbaum", boden: STOFF.nuss, bodenF: "#ffffff", leiste: STOFF.ahorn, leisteF: "#eedcc8", ring: "#ffc76a", einlage: STOFF.ahorn, einlageF: "#f6dcb8", kante: "#8a6248", span: [0.42, 0.24, 0.12], glanz: 0.75,
      tief: [0.075, 0.012, 0.016], licht: [2.75, 2.0, 1.28], oben: [0.44, 0.38, 0.4], unten: [0.24, 0.11, 0.06], e0: [0.05, 0.022, 0.012], e1: [0.2, 0.1, 0.055], fenster: [7.5, 4.9, 2.4], kerze: [3.4, 1.7, 0.6], rad: "#95602a" },
    { name: "Ebenholz und Perlmutt", boden: STOFF.eben, bodenF: "#ffffff", leiste: STOFF.nuss, leisteF: "#e08a6a", ring: "#e8eef8", einlage: STOFF.perl, einlageF: "#ffffff", kante: "#4a3a44", span: [0.1, 0.07, 0.08], glanz: 1,
      tief: [0.008, 0.016, 0.075], licht: [1.9, 1.95, 2.35], oben: [0.36, 0.42, 0.62], unten: [0.1, 0.1, 0.24], e0: [0.012, 0.018, 0.05], e1: [0.06, 0.09, 0.22], fenster: [4.2, 5.6, 8.6], kerze: [3.2, 1.6, 0.7], rad: "#56648f" },
    { name: "Glas und Messing", boden: STOFF.glas, bodenF: "#9fdcc4", leiste: STOFF.messing, leisteF: "#ffd488", ring: "#ffd27a", einlage: STOFF.messing, einlageF: "#ffe2a4", kante: "#9fe0c4", span: [0.7, 1, 0.9], glanz: 1, durch: 0.34,
      tief: [0.1, 0.05, 0.01], licht: [2.5, 2.1, 1.5], oben: [0.6, 0.56, 0.46], unten: [0.34, 0.24, 0.1], e0: [0.06, 0.035, 0.012], e1: [0.26, 0.19, 0.1], fenster: [8, 6.8, 4.6], kerze: [3.4, 2.0, 0.8], rad: "#a86c28" },
    { name: "Eis", boden: STOFF.eis, bodenF: "#ffffff", leiste: STOFF.perl, leisteF: "#ffffff", ring: "#f2feff", einlage: STOFF.perl, einlageF: "#d9fbff", kante: "#5fb4d0", span: [0.75, 0.95, 1], glanz: 1, durch: 0.8,
      tief: [0.004, 0.085, 0.12], licht: [1.9, 2.4, 2.75], oben: [0.42, 0.62, 0.78], unten: [0.12, 0.34, 0.42], e0: [0.012, 0.06, 0.09], e1: [0.08, 0.26, 0.36], fenster: [4.6, 7.8, 8.6], kerze: [0.6, 2.4, 2.4], rad: "#4b8ea4" },
    { name: "Sternwarte", boden: STOFF.sterne, bodenF: "#ffffff", leiste: STOFF.messing, leisteF: "#ffcf86", ring: "#ffdf9a", einlage: STOFF.messing, einlageF: "#ffd890", kante: "#33407e", span: [0.16, 0.2, 0.45], glanz: 1,
      tief: [0.03, 0.008, 0.085], licht: [2.0, 1.75, 2.3], oben: [0.42, 0.36, 0.64], unten: [0.16, 0.07, 0.28], e0: [0.02, 0.01, 0.055], e1: [0.12, 0.07, 0.26], fenster: [6.4, 4.0, 8.2], kerze: [3.6, 2.2, 0.9], rad: "#85609e" },
  ];
  const kastenVon = (B) => KASTEN[B.kasten % 5];

  // ---------------------------------------------------------------------------
  // Der Baukasten: sammelt Ecken und Dreiecke
  // ---------------------------------------------------------------------------
  // Je Ecke: Ort (3), Richtung (3), Muster (2), Farbe (3), Stoff und Glanz (2).
  // Glanz bis 1: lackiert; 1 … 2: Metall, je höher, desto blanker; ab 3: leuchtet.
  const ECKE = 13;
  function netzNeu(cap = 1200) {
    let d = new Float32Array(cap * ECKE);
    const idx = [];
    const N = {
      n: 0, idx, stoffNr: 0, glanz: 0.5, f: [1, 1, 1],
      stoff(nr, glanz, f) { N.stoffNr = nr; N.glanz = glanz; N.f = typeof f === "string" ? farbe(f) : f; return N; },
      e(x, y, z, nx, ny, nz, u, v) {
        if ((N.n + 1) * ECKE > d.length) { const q = new Float32Array(d.length * 2); q.set(d); d = q; }
        const o = N.n * ECKE; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz; d[o + 6] = u; d[o + 7] = v;
        d[o + 8] = N.f[0]; d[o + 9] = N.f[1]; d[o + 10] = N.f[2]; d[o + 11] = N.stoffNr; d[o + 12] = N.glanz;
        N.n += 1; return N.n - 1;
      },
      vier(a, b, c, e) { idx.push(a, b, c, a, c, e); },
      // Eine ebene Fläche oben, x0…x1, y0…y1 auf der Höhe z; u und v laufen mit der Welt.
      oben(x0, y0, x1, y1, z, m = 0.25, du = 0, dv = 0) { N.vier(N.e(x0, y0, z, 0, 0, 1, x0 * m + du, y0 * m + dv), N.e(x1, y0, z, 0, 0, 1, x1 * m + du, y0 * m + dv), N.e(x1, y1, z, 0, 0, 1, x1 * m + du, y1 * m + dv), N.e(x0, y1, z, 0, 0, 1, x0 * m + du, y1 * m + dv)); },
      // Eine Wand von (x0, y0) nach (x1, y1), rechts davon ist aussen.
      wand(x0, y0, x1, y1, z0, z1, m = 0.25) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l; N.vier(N.e(x0, y0, z0, nx, ny, 0, z0 * m, 0), N.e(x1, y1, z0, nx, ny, 0, z0 * m, l * m), N.e(x1, y1, z1, nx, ny, 0, z1 * m, l * m), N.e(x0, y0, z1, nx, ny, 0, z1 * m, 0)); },
      kiste(x0, y0, x1, y1, z0, z1, m = 0.25, deckel = true) { N.wand(x0, y0, x1, y0, z0, z1, m); N.wand(x1, y0, x1, y1, z0, z1, m); N.wand(x1, y1, x0, y1, z0, z1, m); N.wand(x0, y1, x0, y0, z0, z1, m); if (deckel) N.oben(x0, y0, x1, y1, z1, m); },
      // Ein Drehkörper um (cx, cy): profil [[Radius, Höhe], …] von unten aussen nach oben innen.
      dreh(cx, cy, cz, profil, n = 20, kappe = false) {
        const p0 = N.n, m = profil.length;
        for (let j = 0; j < m; j += 1) {
          const a = profil[Math.max(0, j - 1)], b = profil[Math.min(m - 1, j + 1)], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1, nr = dz / l, nz = -dr / l;
          for (let i = 0; i <= n; i += 1) { const w = (i / n) * TAU, c = Math.cos(w), s = Math.sin(w); N.e(cx + c * profil[j][0], cy + s * profil[j][0], cz + profil[j][1], c * nr, s * nr, nz, i / n, profil[j][1]); }
        }
        for (let j = 0; j < m - 1; j += 1) for (let i = 0; i < n; i += 1) { const a = p0 + j * (n + 1) + i; N.vier(a, a + 1, a + n + 2, a + n + 1); }
        if (kappe) { const q = profil[m - 1]; N.scheibe(cx, cy, cz + q[1], q[0], n); }
      },
      scheibe(cx, cy, z, r, n = 24, m = 0.25) { const c = N.e(cx, cy, z, 0, 0, 1, cx * m, cy * m), p = N.n; for (let i = 0; i <= n; i += 1) { const w = (i / n) * TAU, x = cx + Math.cos(w) * r, y = cy + Math.sin(w) * r; N.e(x, y, z, 0, 0, 1, x * m, y * m); } for (let i = 0; i < n; i += 1) idx.push(c, p + i, p + i + 1); },
      // Eine Leiste mit runden Enden und gerundetem Rücken.
      stab(x0, y0, x1, y1, dick, h0, h1) {
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, w0 = Math.atan2(dy, dx), HALB = 5, profil = [[1, h0], [1, h1 - 0.1], [0.86, h1 - 0.03], [0.52, h1]], p0 = N.n, r = 2 * (HALB + 1);
        for (let j = 0; j < profil.length; j += 1) for (let i = 0; i < r; i += 1) {
          const ende = i <= HALB, w = w0 + (ende ? -Math.PI / 2 : Math.PI / 2) + ((ende ? i : i - HALB - 1) / HALB) * Math.PI, c = Math.cos(w), s = Math.sin(w), q = profil[j], nz = [0, 0.3, 0.8, 1][j], nr = Math.sqrt(1 - nz * nz);
          N.e((ende ? x1 : x0) + c * dick * q[0], (ende ? y1 : y0) + s * dick * q[0], q[1], c * nr, s * nr, nz, (c * dick * q[0] + q[1]) * 0.6, (ende ? l : 0) * 0.25);
        }
        for (let j = 0; j < profil.length - 1; j += 1) for (let i = 0; i < r; i += 1) { const a = p0 + j * r + i, b = p0 + j * r + ((i + 1) % r); N.vier(a, b, b + r, a + r); }
        const o = p0 + (profil.length - 1) * r; for (let i = 1; i < r - 1; i += 1) idx.push(o, o + i, o + i + 1);
      },
      // Ein schmales Band durch die Punkte, flach aufs Brett gelegt.
      band(p, b, z, m = 0.25) {
        const p0 = N.n;
        for (let i = 0; i < p.length; i += 1) { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * b, ny = (dx / l) * b; N.e(p[i][0] - nx, p[i][1] - ny, z, 0, 0, 1, p[i][0] * m, p[i][1] * m); N.e(p[i][0] + nx, p[i][1] + ny, z, 0, 0, 1, p[i][0] * m + 0.1, p[i][1] * m); }
        for (let i = 0; i < p.length - 1; i += 1) { const a = p0 + i * 2; N.vier(a, a + 1, a + 3, a + 2); }
      },
      daten: () => d.subarray(0, N.n * ECKE),
    };
    return N;
  }
  // Ein Zahnrad: Kranz mit Zähnen, Speichen, Nabe mit einem Lagerstein aus Rubin.
  function rad(N, r, zaehne, dick, f, speichen = 5, glanz = 1.5) {
    N.stoff(STOFF.messing, glanz, f);
    const p = [], z = r * 0.085;
    for (let i = 0; i < zaehne; i += 1) for (const [w, q] of [[0, r - z], [0.24, r - z], [0.36, r + z], [0.74, r + z], [0.88, r - z]]) { const a = ((i + w) / zaehne) * TAU; p.push([Math.cos(a) * q, Math.sin(a) * q, a]); }
    const innen = r * 0.76, n = p.length, a0 = N.n;
    for (const [x, y, a] of p) { N.e(x, y, 0, 0, 0, 1, x * 0.3, y * 0.3); N.e(Math.cos(a) * innen, Math.sin(a) * innen, 0, 0, 0, 1, Math.cos(a) * innen * 0.3, Math.sin(a) * innen * 0.3); }
    for (let i = 0; i < n; i += 1) { const a = a0 + i * 2, b = a0 + ((i + 1) % n) * 2; N.vier(a, b, b + 1, a + 1); }
    for (let i = 0; i < n; i += 1) { const a = p[i], b = p[(i + 1) % n]; N.wand(a[0], a[1], b[0], b[1], -dick, 0, 0.3); }
    for (let i = 0; i < 40; i += 1) { const a = (i / 40) * TAU, b = ((i + 1) / 40) * TAU; N.wand(Math.cos(b) * innen, Math.sin(b) * innen, Math.cos(a) * innen, Math.sin(a) * innen, -dick, 0, 0.3); }
    for (let i = 0; i < speichen; i += 1) {
      const a = (i / speichen) * TAU, c = Math.cos(a), s = Math.sin(a), q = (l, b) => [c * l - s * b, s * l + c * b], b0 = r * 0.1, b1 = r * 0.055, A = q(r * 0.14, -b0), B2 = q(innen + 0.02, -b1), C = q(innen + 0.02, b1), D = q(r * 0.14, b0), e = (t) => N.e(t[0], t[1], -0.01, 0, 0, 1, t[0] * 0.3, t[1] * 0.3);
      N.vier(e(A), e(B2), e(C), e(D)); N.wand(A[0], A[1], B2[0], B2[1], -dick, -0.01, 0.3); N.wand(C[0], C[1], D[0], D[1], -dick, -0.01, 0.3);
    }
    N.bisNabe = N.idx.length;       // bis hier ebenes Blech, danach die Nabe
    N.dreh(0, 0, 0, [[r * 0.2, -dick], [r * 0.2, 0.03], [r * 0.16, 0.09 * r], [r * 0.09, 0.1 * r]], 22);
    N.stoff(STOFF.glatt, 1, "#ff2038"); N.dreh(0, 0, 0, [[r * 0.09, 0.09 * r], [r * 0.075, 0.13 * r], [r * 0.03, 0.15 * r]], 14, true);
  }

  // ---------------------------------------------------------------------------
  // Die Schattierer
  // ---------------------------------------------------------------------------
  const KOPF = "#version 300 es\nprecision highp float; precision highp int; precision mediump sampler2DArray;\n";
  // Die Werkstatt ringsum: dunkle Decke, ein grosses Sprossenfenster, Kerzen. w macht die Ränder weich.
  const RAUM = `
  uniform vec3 u_e0, u_e1, u_fenster, u_kerzeF;
  float kasten(vec2 p, vec2 h, float w) { vec2 d = smoothstep(h + w, h - w, abs(p)); return d.x * d.y; }
  vec3 raum(vec3 r, float w) {
    vec3 c = mix(u_e0, u_e1, smoothstep(-0.35, 0.9, r.z));
    if (r.z > 0.04) {
      vec2 q = r.xy / (r.z + 0.03);
      vec2 p = q - vec2(-0.5, 0.95);
      float s = smoothstep(0.012, 0.03 + w, abs(p.x)) * smoothstep(0.012, 0.03 + w, abs(abs(p.y) - 0.24));
      c += u_fenster * kasten(p, vec2(0.5, 0.66), 0.01 + w) * mix(1.0, s, 0.92) * (0.62 + 0.5 * p.y);
      c += u_fenster * 0.35 * kasten(q - vec2(1.75, 0.2), vec2(0.26, 0.7), 0.02 + w);
    }
    float a = max(dot(r, vec3(-0.88, -0.28, 0.38)), 0.0), b = max(dot(r, vec3(0.86, -0.3, 0.41)), 0.0);
    a *= a; a *= a; a *= a; a *= a; b *= b; b *= b; b *= b; b *= b;
    return c + u_kerzeF * (a * a * 1.8 + b * b * 1.2 + (a + b) * 0.16);
  }
  vec3 ton(vec3 c) { c = c * (2.3 * c + 0.05) / (c * (2.2 * c + 0.62) + 0.16); return sqrt(max(c, 0.0)); }
  `;
  const VS = `${KOPF}
  layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nor; layout(location=2) in vec2 a_uv; layout(location=3) in vec3 a_col; layout(location=4) in vec2 a_mat;
  uniform mat4 u_vp, u_mod;
  out vec3 v_pos, v_nor, v_col; out vec2 v_uv; flat out vec2 v_mat;
  void main() { vec4 q = u_mod * vec4(a_pos, 1.0); v_pos = q.xyz; v_nor = mat3(u_mod) * a_nor; v_uv = a_uv; v_col = a_col; v_mat = a_mat; gl_Position = u_vp * q; }`;
  const FS = `${KOPF}
  in vec3 v_pos, v_nor, v_col; in vec2 v_uv; flat in vec2 v_mat;
  uniform sampler2DArray u_stoff; uniform vec3 u_auge, u_licht, u_lichtF, u_oben, u_unten, u_kerze, u_tief, u_glut; uniform mat3 u_raum; uniform vec2 u_dunst; uniform float u_deck; uniform vec3 u_ton; uniform vec4 u_schein;
  ${RAUM}
  out vec4 o;
  void main() {
    vec4 t = texture(u_stoff, vec3(v_uv, v_mat.x), -0.3);
    vec3 b = v_col * t.rgb * u_ton; b *= b;
    vec3 n = normalize(v_nor), s = normalize(u_auge - v_pos), c; float gl = v_mat.y, a = u_deck;
    vec3 l = u_kerze - v_pos; float d2 = dot(l, l);
    float hell = max(dot(n, u_licht), 0.0);
    // Die Abendsonne fällt durchs Sprossenfenster: helle Felder wandern übers Brett.
    vec2 w = v_pos.xy - u_licht.xy / u_licht.z * (v_pos.z - 4.0); w = vec2(w.x * 0.94 - w.y * 0.34, w.y * 0.94 + w.x * 0.34); w.y = mod(w.y + 1.0, 10.0) - 5.0;
    float feld = kasten(w, vec2(2.3, 3.3), 0.22) * (1.0 - 0.8 * smoothstep(0.2, 0.09, min(abs(w.x), abs(abs(w.y) - 1.15))));
    float weit = (v_pos.y - u_schein.y) * u_schein.w, seit = max(abs(v_pos.x) - 3.2, 0.0) * 0.3; weit = 1.0 / (1.0 + weit * weit + seit * seit); hell *= (0.42 + 0.78 * feld) * weit;
    vec3 licht = mix(u_unten, u_oben, n.z * 0.5 + 0.5) + u_lichtF * hell + u_kerzeF * (max(dot(n, l) * inversesqrt(d2), 0.0) * 1.5 / (1.0 + d2 * 0.16));
    if (gl > 2.5) c = b * (gl - 2.0) * 2.0;
    else {
      n = normalize(n + vec3((t.a - 0.5) * 0.05, (t.a - 0.5) * 0.02, 0.0));
      vec3 r = u_raum * reflect(-s, n);
      float f = 1.0 - max(dot(n, s), 0.0); f = f * f * f;
      if (gl > 1.0) { float bl = gl - 1.0; vec3 e = raum(r, mix(0.4, 0.05, bl)); c = (b * (licht * 0.32 + e * mix(0.62, 1.0, bl)) + e * f * 0.2) * (0.35 + 0.65 * weit); }
      else { vec3 e = raum(r, 0.13); c = b * licht + e * gl * t.a * (0.055 + 0.5 * f); a = min(1.0, a + (1.0 - a) * dot(e, vec3(0.05))); }
    }
    c += b * u_glut;
    c = mix(c, u_tief * (1.0 + 0.3 * n.z), clamp((-v_pos.z - u_dunst.x) * u_dunst.y, 0.0, 0.93));
    o = vec4(ton(c), a);
  }`;
  // Die Radscheiben tief unten: dieselbe Rechnung wie oben, nur Licht, Spiegelung und
  // Dunst je Ecke statt je Bildpunkt – die Flächen sind eben und fern, man sieht es nicht.
  const VS_R = `${KOPF}
  layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nor; layout(location=2) in vec2 a_uv; layout(location=3) in vec3 a_col; layout(location=4) in vec2 a_mat;
  uniform mat4 u_vp, u_mod; uniform vec3 u_auge, u_licht, u_lichtF, u_oben, u_unten, u_kerze, u_tief, u_glut; uniform mat3 u_raum; uniform vec2 u_dunst; uniform vec4 u_schein;
  ${RAUM}
  out vec3 v_uv, v_mal, v_sonne, v_plus; out vec2 v_feld;
  void main() {
    vec4 q4 = u_mod * vec4(a_pos, 1.0); vec3 q = q4.xyz, n = normalize(mat3(u_mod) * a_nor), s = normalize(u_auge - q), l = u_kerze - q; float d2 = dot(l, l), bl = a_mat.y - 1.0;
    vec2 w = q.xy - u_licht.xy / u_licht.z * (q.z - 4.0); v_feld = vec2(w.x * 0.94 - w.y * 0.34, w.y * 0.94 + w.x * 0.34 + 1.0);
    float weit = (q.y - u_schein.y) * u_schein.w, seit = max(abs(q.x) - 3.2, 0.0) * 0.3; weit = 1.0 / (1.0 + weit * weit + seit * seit);
    vec3 e = raum(u_raum * reflect(-s, n), mix(0.4, 0.05, bl)); float f = 1.0 - max(dot(n, s), 0.0); f = f * f * f;
    float dunst = clamp((-q.z - u_dunst.x) * u_dunst.y, 0.0, 0.93), k = (0.35 + 0.65 * weit) * (1.0 - dunst);
    v_mal = ((mix(u_unten, u_oben, n.z * 0.5 + 0.5) + u_kerzeF * (max(dot(n, l) * inversesqrt(d2), 0.0) * 1.5 / (1.0 + d2 * 0.16))) * 0.32 + e * mix(0.62, 1.0, bl)) * k + u_glut * (1.0 - dunst);
    v_sonne = u_lichtF * (max(dot(n, u_licht), 0.0) * weit * 0.32 * k);
    v_plus = e * (f * 0.2 * k) + u_tief * ((1.0 + 0.3 * n.z) * dunst);
    v_uv = vec3(a_uv, a_mat.x); gl_Position = u_vp * q4;
  }`;
  const FS_R = `${KOPF}
  in vec3 v_uv, v_mal, v_sonne, v_plus; in vec2 v_feld; uniform sampler2DArray u_stoff; uniform vec3 u_ton; out vec4 o;
  float kasten(vec2 p, vec2 h, float w) { vec2 d = smoothstep(h + w, h - w, abs(p)); return d.x * d.y; }
  vec3 ton(vec3 c) { c = c * (2.3 * c + 0.05) / (c * (2.2 * c + 0.62) + 0.16); return sqrt(max(c, 0.0)); }
  void main() {
    vec3 b = texture(u_stoff, v_uv).rgb * u_ton; b *= b; vec2 w = vec2(v_feld.x, mod(v_feld.y, 10.0) - 5.0);
    float feld = kasten(w, vec2(2.3, 3.3), 0.22) * (1.0 - 0.8 * smoothstep(0.2, 0.09, min(abs(w.x), abs(abs(w.y) - 1.15))));
    o = vec4(ton(b * (v_mal + v_sonne * (0.42 + 0.78 * feld)) + v_plus), 1.0);
  }`;
  // Schatten: dieselben Leisten, dem Licht nach flachgedrückt.
  const VS_S = `${KOPF}
  layout(location=0) in vec3 a_pos; uniform mat4 u_vp, u_mod; uniform vec3 u_licht; uniform float u_hoch;
  void main() { vec4 q = u_mod * vec4(a_pos, 1.0); float h = max(q.z - u_hoch, 0.0); q.xy -= u_licht.xy * (h / u_licht.z); q.z = u_hoch + 0.004; gl_Position = u_vp * q; }`;
  const FS_S = `${KOPF} uniform vec4 u_f; out vec4 o; void main() { o = u_f; }`;
  // Die Kugel. Je Bildpunkt ein Strahl: zum Brett (Maserung, Löcher, Schatten), zu den
  // Leisten links, rechts und quer – oder in die Werkstatt hinauf.
  const VS_K = `${KOPF}
  layout(location=0) in vec3 a_pos; uniform mat4 u_vp; uniform vec4 u_kugel; out vec3 v_pos, v_nor;
  void main() { v_nor = a_pos; v_pos = u_kugel.xyz + a_pos * u_kugel.w; gl_Position = u_vp * vec4(v_pos, 1.0); }`;
  const FS_K = `${KOPF}
  in vec3 v_pos, v_nor; uniform sampler2DArray u_stoff; uniform vec3 u_auge, u_bodenL, u_tief, u_leiste, u_ring; uniform vec4 u_kugel; uniform mat3 u_raum, u_roll; uniform vec4 u_wo; uniform vec3 u_loch[6]; uniform vec4 u_quer[4]; uniform vec4 u_schatten;
  ${RAUM}
  out vec4 o;
  void main() {
    vec3 n = normalize(v_nor), s = normalize(u_auge - v_pos), r = reflect(-s, n), c;
    float bz = u_wo.x, best = 1e4; vec3 leiste = vec3(0.0); bool traf = false;
    // Die Seitenleisten.
    if (u_wo.z > 0.0) { float x = r.x > 0.0 ? 2.78 : -2.78, t = (x - v_pos.x) / r.x, h = v_pos.z + r.z * t - bz; if (t > 0.0 && h < 0.4 && h > 0.0) { best = t; traf = true; leiste = u_leiste * (0.55 + 1.0 * h) * (r.x > 0.0 ? 1.15 : 0.7); } }
    for (int i = 0; i < 4; i++) {
      vec4 q = u_quer[i]; if (q.w < 0.5) continue;
      float y = q.z - sign(r.y) * 0.12, t = (y - v_pos.y) / r.y, x = v_pos.x + r.x * t, h = v_pos.z + r.z * t - bz;
      if (t > 0.0 && t < best && x > q.x && x < q.y && h < 0.4 && h > 0.0) { best = t; traf = true; leiste = u_leiste * (0.6 + 0.9 * h); }
    }
    float tb = r.z < -0.01 ? (bz - v_pos.z) / r.z : 1e5;
    if (traf && best < tb) c = leiste;
    else if (tb < 1e4) {
      vec2 q = v_pos.xy + r.xy * tb;
      vec3 b = textureLod(u_stoff, vec3(q * 0.25, u_wo.y), 1.0 + min(3.0, tb)).rgb; b *= b;
      vec2 k = q - u_kugel.xy; float nah = dot(k, k) / (u_kugel.w * u_kugel.w);
      c = b * u_bodenL * (1.0 - 0.82 * exp(-nah * 1.1));
      vec2 sch = q - u_schatten.xy; c *= 1.0 - 0.6 * exp(-dot(sch, sch) * 9.0);
      for (int i = 0; i < 6; i++) { vec3 l = u_loch[i]; if (l.z <= 0.0) continue; float d = length(q - l.xy) / l.z; c = mix(c, u_ring * 0.9, smoothstep(1.24, 1.14, d)); c = mix(c, vec3(0.004), smoothstep(1.05, 0.98, d)); }
      if (abs(q.x) > 3.0) c = u_tief;
      c = mix(c, u_e0 + u_tief, clamp((tb - 3.0) * 0.12, 0.0, 0.8));
    } else c = raum(u_raum * r, 0.015);
    float f = 1.0 - max(dot(n, s), 0.0); f = f * f * f * f;
    c = c * mix(vec3(1.3, 1.36, 1.45), vec3(1.6), f) + (u_e1 + u_fenster * 0.045) * (0.25 + f * 1.6);
    // Zum Umriss hin dunkler: So hebt sie sich auch von hellem Holz ab.
    c *= mix(0.26, 1.0, smoothstep(0.06, 0.56, dot(n, s)));
    // Eine feine Gravur rollt mit – sonst sähe man einem Spiegel das Rollen nicht an.
    vec3 m = u_roll * n; float g = abs(m.z), z1 = smoothstep(0.035, 0.012, abs(g - 0.42)) + smoothstep(0.02, 0.006, abs(g - 0.54)) * 0.7;
    float p = smoothstep(0.965, 0.975, g) * smoothstep(0.998, 0.99, g);
    c = mix(c, c * 0.24 + vec3(0.004), min(1.0, z1 + p) * 0.72);
    c += u_kerzeF * pow(max(dot(u_raum * r, normalize(vec3(-0.3, 0.52, 0.8))), 0.0), 220.0) * 2.0;
    c = mix(c, u_tief, clamp((-v_pos.z - 1.6) * 0.09, 0.0, 0.85));
    o = vec4(ton(c), 1.0);
  }`;
  // Murmeln aus Glas: farbige Bänder im Innern, aussen der Glanz der Fenster.
  const FS_M = `${KOPF}
  in vec3 v_pos, v_nor; uniform vec3 u_auge, u_farbe, u_farbe2, u_licht; uniform mat3 u_raum, u_roll;
  ${RAUM}
  out vec4 o;
  void main() {
    vec3 n = normalize(v_nor), s = normalize(u_auge - v_pos), t = refract(-s, n, 0.68), q = u_roll * normalize(n * 0.55 + t * 0.7);
    float w = sin(q.z * 5.0 + atan(q.y, q.x) * 2.0), b = smoothstep(-0.15, 0.35, w);
    vec3 c = mix(u_farbe, u_farbe2, b) * (0.35 + 1.5 * max(dot(t, -u_licht), 0.0) + 0.5 * max(dot(n, u_licht), 0.0));
    float f = 1.0 - max(dot(n, s), 0.0); f = f * f * f;
    c = c * (1.0 - f) + raum(u_raum * reflect(-s, n), 0.02) * (0.09 + 0.8 * f);
    o = vec4(ton(c), 1.0);
  }`;
  // Funken, Scheine, Flammen, der Schatten unter der Kugel: fertige Farben, addiert (z = 1) oder darübergelegt.
  const VS_F = `${KOPF}
  layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_col; layout(location=2) in vec4 a_was; uniform mat4 u_vp; out vec4 v_col; out vec3 v_uv; flat out float v_art;
  void main() { v_col = a_col; v_uv = a_was.xyz; v_art = a_was.w; gl_Position = u_vp * vec4(a_pos, 1.0); }`;
  const FS_F = `${KOPF}
  in vec4 v_col; in vec3 v_uv; flat in float v_art; uniform float u_zeit; out vec4 o;
  void main() {
    vec2 p = v_uv.xy; float d = length(p), a;
    if (v_art < 0.5) { a = max(0.0, 1.0 - d); a *= a; }                                                   // weich
    else if (v_art < 1.5) { a = smoothstep(1.0, 0.0, d); a = a * a * (1.0 + 2.0 * smoothstep(0.35, 0.0, d)); }   // Funke
    else if (v_art < 2.5) { vec2 q = abs(p); a = max(0.0, 1.0 - d) * (smoothstep(0.16, 0.0, q.x * (0.4 + q.y * 3.0)) + smoothstep(0.16, 0.0, q.y * (0.4 + q.x * 3.0))); }  // Glanzstern
    else if (v_art < 3.5) a = step(abs(p.x), 0.8) * step(abs(p.y + p.x * 0.3), 0.4);                      // Splitter
    else if (v_art < 4.5) { float w = d - 0.8; a = exp(-w * w * 90.0) + 0.35 * exp(-w * w * 14.0); a *= step(d, 1.0) * smoothstep(1.0, 0.94, d); }   // Ring
    else if (v_art < 5.5) { float w = fract(-d * 2.4 + u_zeit * -1.3); a = smoothstep(1.0, 0.5, d) * (0.25 + 0.75 * smoothstep(0.55, 1.0, 1.0 - w) ) * smoothstep(0.1, 0.35, d); }   // Magnet: Ringe laufen hinein
    else { float x = p.x * (1.5 + 0.8 * p.y) + sin(p.y * 4.0 - u_zeit * 9.0) * 0.08 * (p.y + 1.0); float y = p.y * 0.5 + 0.5; a = smoothstep(0.5, 0.0, abs(x) / max(0.05, sin(pow(y, 0.6) * 3.14159))) * step(0.0, y) * step(y, 1.0); }   // Flamme
    a *= v_col.a; o = vec4(v_col.rgb * a, a * (1.0 - v_uv.z));
  }`;
  // Der Grund: Samt mit weitem Schein, in der Sternwarte und im Eis mit Sternen.
  const VS_H = `${KOPF} const vec2 P[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.)); out vec2 v_p; void main() { v_p = P[gl_VertexID]; gl_Position = vec4(v_p, 0.99999, 1.0); }`;
  const FS_H = `${KOPF}
  in vec2 v_p; uniform vec3 u_tief; uniform vec4 u_ort; uniform float u_sterne, u_zeit, u_seite; ${RAUM} out vec4 o;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // Das Rauschen liegt fertig in einer Textur (rauschenMalen); weich dazwischen mischt die Grafikkarte.
  uniform mediump sampler2D u_rausch;
  float r(vec2 p) { vec2 i = floor(p), f = p - i; return texture(u_rausch, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0).r; }
  void main() {
    vec2 p = vec2(v_p.x * u_seite, v_p.y) + u_ort.xy; float w = r(p * 1.6 + vec2(0.0, u_ort.z)) * 0.6 + r(p * 4.3 + vec2(3.0, u_ort.z * 2.0)) * 0.4;
    vec2 q = vec2(v_p.x * u_seite, v_p.y + 0.35); vec3 c = u_tief * (0.45 + 1.5 * w * w + 1.1 * exp(-dot(q, q) * 0.9));
    if (u_sterne > 0.01) { vec2 k = p * 11.0 + vec2(0.0, u_ort.z * 9.0), i = floor(k); float s = h(i); if (s > 0.72) { vec2 m = fract(k) - 0.2 - 0.6 * vec2(fract(s * 91.7), fract(s * 47.3)); c += u_sterne * smoothstep(0.09, 0.0, length(m)) * (0.5 + 0.5 * sin(u_zeit * (1.0 + s * 3.0) + s * 40.0)) * vec3(1.0, 0.92, 0.8); } c += u_sterne * w * w * w * vec3(0.35, 0.12, 0.6); }
    o = vec4(ton(c), 1.0);
  }`;
  // Die Stoffe, einmal beim Laden auf der Grafikkarte gemalt: gekachelt, je 512 × 512; a ist, wie blank sie glänzen.
  const FS_T = `${KOPF}
  in vec2 v_p; uniform int u_art; out vec4 o;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n(vec2 p, vec2 k) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 a = mod(i, k), b = mod(i + 1.0, k); return mix(mix(h(a), h(vec2(b.x, a.y)), f.x), mix(h(vec2(a.x, b.y)), h(b), f.x), f.y); }
  float f4(vec2 p, vec2 k) { return n(p * k, k) * 0.5 + n(p * k * 2.0 + 7.0, k * 2.0) * 0.27 + n(p * k * 4.0 + 3.0, k * 4.0) * 0.15 + n(p * k * 8.0, k * 8.0) * 0.08; }
  void main() {
    vec2 p = v_p * 0.5 + 0.5; vec3 c = vec3(1.0); float g = 1.0;
    float w = f4(p, vec2(3.0, 1.0)), faser = n(p * vec2(220.0, 6.0), vec2(220.0, 6.0)), pore = smoothstep(0.72, 0.95, n(p * vec2(230.0, 26.0), vec2(230.0, 26.0)));
    float ring = 0.5 + 0.5 * sin(6.28318 * (p.x * 5.0 + w * 2.6 + 0.4 * f4(p + 0.3, vec2(2.0, 1.0))));
    float ring2 = 0.5 + 0.5 * sin(6.28318 * (p.x * 23.0 + w * 9.0));
    if (u_art == 0) { c = mix(vec3(0.33, 0.2, 0.135), vec3(0.58, 0.385, 0.265), smoothstep(0.0, 1.0, ring * 0.62 + ring2 * 0.38)); c *= 0.84 + 0.26 * faser; c = mix(c, vec3(0.2, 0.115, 0.08), pore * 0.42); g = 0.8 + 0.2 * faser - pore * 0.4; }
    else if (u_art == 1) { float fl = 0.5 + 0.5 * sin(6.28318 * (p.y * 14.0 + 2.2 * f4(p + 0.7, vec2(2.0, 3.0)))); c = mix(vec3(0.8, 0.6, 0.38), vec3(0.97, 0.82, 0.58), 0.35 * ring + 0.4 * faser + 0.3 * fl); g = 0.8 + 0.2 * fl; }
    else if (u_art == 2) { c = mix(vec3(0.13, 0.1, 0.12), vec3(0.3, 0.23, 0.24), smoothstep(0.55, 1.0, ring) * 0.55 + ring2 * 0.18); c *= 0.85 + 0.3 * faser; g = 1.0 - pore * 0.3; }
    else if (u_art == 3) { float a = f4(p, vec2(3.0, 3.0)) * 9.0 + f4(p + 0.4, vec2(6.0, 6.0)) * 3.0; c = vec3(0.86) + 0.14 * vec3(sin(a), sin(a + 2.1), sin(a + 4.2)); c *= 0.86 + 0.2 * f4(p, vec2(9.0, 9.0)); }
    else if (u_art == 4) { float b = n(p * vec2(6.0, 240.0), vec2(6.0, 240.0)); c = vec3(0.92 + 0.08 * b) - 0.1 * smoothstep(0.62, 0.9, f4(p, vec2(5.0, 5.0))); g = 0.5 + 0.5 * b; }
    else if (u_art == 5) { c = vec3(0.7 + 0.4 * f4(p, vec2(8.0, 8.0))); g = 0.0; }
    else if (u_art == 6) { float k = smoothstep(0.985, 1.0, n(p * vec2(90.0, 5.0), vec2(90.0, 5.0))); c = vec3(0.66, 0.9, 0.8) * (0.86 + 0.16 * f4(p, vec2(2.0, 2.0))) + k * 0.2; g = 1.0; }
    else if (u_art == 7) { float a = f4(p, vec2(4.0, 4.0)), k = smoothstep(0.018, 0.0, abs(a - 0.5)) + 0.7 * smoothstep(0.014, 0.0, abs(f4(p + 0.37, vec2(5.0, 5.0)) - 0.47)); float bl = smoothstep(0.86, 0.95, n(p * 34.0, vec2(34.0))); c = mix(vec3(0.24, 0.46, 0.62), vec3(0.5, 0.74, 0.86), a) + k * 0.34 + bl * 0.2; g = 1.0; }
    else if (u_art == 8) {
      c = mix(vec3(0.1, 0.13, 0.36), vec3(0.2, 0.2, 0.52), f4(p, vec2(2.0, 2.0)));
      for (int i = 0; i < 2; i++) { vec2 k = p * (i == 0 ? 9.0 : 22.0), z = floor(k); float s = h(mod(z, i == 0 ? 9.0 : 22.0) + float(i) * 17.0); vec2 m = fract(k) - 0.25 - 0.5 * vec2(fract(s * 91.7), fract(s * 47.3)); float d = length(m); if (s > 0.35) c = mix(c, vec3(1.0, 0.86, 0.52), smoothstep(i == 0 ? 0.075 : 0.09, i == 0 ? 0.045 : 0.03, d) * (i == 0 ? 1.0 : 0.55)); }
      vec2 q = fract(p * 2.0) - 0.5; float d = abs(length(q) - 0.36); c = mix(c, vec3(0.86, 0.68, 0.36), smoothstep(0.006, 0.003, d) * 0.8); d = abs(length(q) - 0.46); c = mix(c, vec3(0.86, 0.68, 0.36), smoothstep(0.004, 0.002, d) * 0.6);
      float wi = atan(q.y, q.x) / 6.28318 * 48.0; if (length(q) > 0.33 && length(q) < 0.36) c = mix(c, vec3(0.86, 0.68, 0.36), smoothstep(0.12, 0.05, abs(fract(wi) - 0.5)) * 0.8);
    }
    else { c = vec3(0.97 + 0.03 * faser); }
    o = vec4(c, g);
  }`;

  const bild = { ok: false, prog: {}, netz: {}, br: new Map(), stoff: null, leer: null };
  function programm(vs, fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, q); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Kugellabyrinth, Schattierer: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Kugellabyrinth, Programm: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function hoch(N, teile = null) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, N.daten(), gl.STATIC_DRAW);
    const gross = N.n > 65535;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gross ? new Uint32Array(N.idx) : new Uint16Array(N.idx), gl.STATIC_DRAW);
    let o = 0;
    [3, 3, 2, 3, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, ECKE * 4, o); o += n * 4; });
    gl.bindVertexArray(null);
    return { vao, vbo, ibo, n: N.idx.length, typ: gross ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, b: gross ? 4 : 2, teile };
  }
  function weg(B) { gl.deleteVertexArray(B.vao); gl.deleteBuffer(B.vbo); gl.deleteBuffer(B.ibo); }
  function rauschenMalen() {
    const n = 64, d = new Uint8Array(n * n), z = kern.wuerfel(4711), T = gl.createTexture();
    for (let i = 0; i < d.length; i += 1) d[i] = Math.floor(z() * 256);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d);
    for (const [was, wert] of [["MIN_FILTER", gl.LINEAR], ["MAG_FILTER", gl.LINEAR], ["WRAP_S", gl.REPEAT], ["WRAP_T", gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${was}`], wert);
    gl.activeTexture(gl.TEXTURE0);
  }
  function stoffeMalen() {
    const n = 512, stufen = 10, T = gl.createTexture(), P = programm(VS_H, FS_T), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, T);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, stufen, gl.RGBA8, n, n, 10);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.useProgram(P.p); gl.bindVertexArray(bild.leer); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    for (let i = 0; i < 10; i += 1) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, 0, i); gl.uniform1i(P.u.u_art, i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    bild.stoff = T;
  }

  // ---------------------------------------------------------------------------
  // Ein Brett als Körper
  // ---------------------------------------------------------------------------
  const DICK = 0.5;
  // Der eingelegte Strich zeigt den Weg, wie auf dem alten Holzspiel – als weiche Kurve.
  function wegKurve(w) {
    const p = [];
    for (let i = 0; i < w.length - 1; i += 1) {
      const a = w[Math.max(0, i - 1)], b = w[i], c = w[i + 1], d = w[Math.min(w.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) * 4));
      for (let j = 0; j < n; j += 1) { const t = j / n, t2 = t * t, t3 = t2 * t, k = (e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t * 0.7 + (6 * (c[e] - b[e]) - 1.4 * (c[e] - a[e]) - 0.7 * (d[e] - b[e])) * t2 + (-4 * (c[e] - b[e]) + 0.7 * (c[e] - a[e]) + 0.7 * (d[e] - b[e])) * t3); p.push([k("x"), k("y")]); }
    }
    const e = w[w.length - 1]; p.push([e.x, e.y]);
    return p;
  }
  function schraube(N, x, y, z, f) { N.stoff(STOFF.messing, 1.7, f); N.dreh(x, y, z, [[0.085, 0], [0.085, 0.02], [0.06, 0.04]], 12, true); N.stoff(STOFF.glatt, 0.1, "#241608"); const w = (x * 7.3 + y * 3.1) % 3, c = Math.cos(w) * 0.06, s = Math.sin(w) * 0.06, q = 0.16; N.vier(N.e(x - c + s * q, y - s - c * q, z + 0.043, 0, 0, 1, 0, 0), N.e(x + c + s * q, y + s - c * q, z + 0.043, 0, 0, 1, 0, 0), N.e(x + c - s * q, y + s + c * q, z + 0.043, 0, 0, 1, 0, 0), N.e(x - c - s * q, y - s + c * q, z + 0.043, 0, 0, 1, 0, 0)); }
  function brettNetz(B, davor) {
    const N = netzNeu(3600), A = kastenVon(B), y0 = B.y0, teile = {}, z = kern.wuerfel(B.k * 7919 + 13), ab = (name, tun) => { const v = N.idx.length; tun(); teile[name] = [v, N.idx.length - v]; };
    const boden = B.boden.filter((q) => q[5] !== "wippe"), bodenStoff = B.glatt && A.boden !== STOFF.eis ? STOFF.glas : A.boden, durch = B.glatt || Boolean(A.durch);
    // 1. Die Öffnungen – sie stanzen nur aus.
    ab("mund", () => { N.stoff(STOFF.glatt, 0, "#000000"); for (const l of B.loch) N.scheibe(l.x, l.y - y0, l.h, l.r, 30); for (const q of B.klappe) N.oben(q.x0, q.y0 - y0, q.x1, q.y1 - y0, B.z0); for (const q of B.feder) N.oben(q.x - q.b, q.y - q.t - y0, q.x + q.b, q.y + q.t - y0, B.z0); });
    // 2. Die Platte: drei Bohlen nebeneinander, jede mit eigener Maserung.
    ab("boden", () => {
      const du = [z(), z(), z()], dv = [z(), z(), z()], hell = [0.94 + z() * 0.1, 0.94 + z() * 0.1, 0.94 + z() * 0.1], f = farbe(A.bodenF);
      for (const q of boden) for (let i = 0; i < 3; i += 1) { const a = Math.max(q[0], -3 + i * 2), b = Math.min(q[2], -1 + i * 2); if (b - a < 0.01) continue; N.stoff(bodenStoff, A.glanz, durch ? f : [f[0] * hell[i], f[1] * hell[i], f[2] * hell[i]]); N.oben(a, q[1] - y0, b, q[3] - y0, q[4], 0.25, du[i], dv[i]); }
    });
    // 3. Einlagen: ein Rahmen, Fugen zwischen den Bohlen, der Weg.
    ab("einlage", () => {
      const ganz = boden.length === 1 || B.art === "treppe";
      for (const q of boden) {
        const a = q[1] - y0, b = q[3] - y0, h = q[4];
        if (!durch) { N.stoff(STOFF.glatt, 0.1, B.kasten % 5 === 1 ? "#0a0508" : "#22100a"); for (const x of [-1, 1]) if (x > q[0] && x < q[2]) N.oben(x - 0.011, a, x + 0.011, b, h + 0.002); }
        N.stoff(A.einlage, A.einlage === STOFF.messing ? 1.6 : 0.9, A.einlageF);
        if (q[2] - q[0] > 5) { for (const s of [-1, 1]) N.oben(s * 2.5 - 0.035, a, s * 2.5 + 0.035, b, h + 0.003); } else for (const [x, s] of [[q[0], 1], [q[2], -1]]) {
          // Nur am freien Rand: Wo daneben noch Boden liegt, ist keine Kante.
          const frei = (y) => !boden.some((c) => c !== q && x - s * 0.05 > c[0] && x - s * 0.05 < c[2] && y + y0 > c[1] && y + y0 < c[3]);
          for (let y = a; y < b - 1e-3; y += 0.25) if (frei(y + 0.12)) N.oben(Math.min(x, x + s * 0.07), y, Math.max(x, x + s * 0.07), Math.min(b, y + 0.25), h + 0.0035);
        }
      }
      if (ganz) { N.oben(-2.5, 0.1, 2.5, 0.16, B.z0 + 0.003); N.oben(-2.5, B.L - 0.16, 2.5, B.L - 0.1, B.z1 + 0.003); }
      if (!["klappen", "murmeln", "scheibe", "feder", "wippe", "treppe", "steg", "wege"].includes(B.art)) { N.stoff(A.einlage, 0.7, durch ? "#ffffff" : A.einlageF); N.band(wegKurve(B.weg).map(([x, y]) => [x, y - y0]), 0.028, B.z0 + 0.0045); }
    });
    // 4. Alles andere: Seiten, Schächte, Ringe, Leisten, Schrauben, Scharniere.
    ab("rest", () => {
      N.stoff(durch ? bodenStoff : A.boden, 0.4, A.kante);
      for (const q of boden) N.kiste(q[0], q[1] - y0, q[2], q[3] - y0, q[4] - DICK, q[4] - 0.001, 0.25, false);
      for (const l of B.loch) {
        const y = l.y - y0;
        // Der Schacht, innen gesehen, dann schwarze Tiefe.
        N.stoff(durch ? bodenStoff : A.boden, 0.2, A.kante); N.dreh(l.x, y, l.h, [[l.r, 0.002], [l.r, -DICK]], 26);
        N.stoff(STOFF.glatt, 0, "#040203"); N.scheibe(l.x, y, l.h - DICK, l.r, 26);
        N.stoff(STOFF.messing, 1.8, l.magnet ? "#6fa8ff" : A.ring); N.dreh(l.x, y, l.h, [[l.r + 0.075, 0], [l.r + 0.06, 0.018], [l.r + 0.02, 0.022], [l.r - 0.004, 0.004], [l.r - 0.012, -0.09]], 34);
      }
      // Scharniere an der Fuge.
      for (const x of [-1.9, 1.9]) if (!B.murmel.length && !davor?.murmel.length && boden.some((q) => x > q[0] && x < q[2] && q[1] - y0 < 0.01)) { N.stoff(STOFF.messing, 1.6, A.ring); N.oben(x - 0.34, 0.03, x + 0.34, 0.34, B.z0 + 0.006, 0.7); N.stab(x - 0.3, 0.012, x + 0.3, 0.012, 0.05, B.z0 - 0.04, B.z0 + 0.045); schraube(N, x - 0.2, 0.2, B.z0, A.ring); schraube(N, x + 0.2, 0.2, B.z0, A.ring); }
      // Die Lamellen der Klapptüren hängen an einem Rahmen aus Messing.
      for (const q of B.klappe) { N.stoff(STOFF.messing, 1.5, "#ff9a5a"); const a = q.y0 - y0, b = q.y1 - y0; for (const [x0, yy0, x1, yy1] of [[q.x0, a - 0.05, q.x1, a], [q.x0, b, q.x1, b + 0.05]]) N.oben(x0, yy0, x1, yy1, B.z0 + 0.006, 0.6); N.stoff(STOFF.glatt, 0.1, "#160a08"); N.wand(q.x1, b, q.x0, b, B.z0 - DICK, B.z0); }
      for (const q of B.feder) { N.stoff(STOFF.glatt, 0.1, "#160a08"); const a = q.y - q.t - y0, b = q.y + q.t - y0; N.wand(q.x + q.b, b, q.x - q.b, b, B.z0 - DICK, B.z0); N.wand(q.x - q.b, b, q.x - q.b, a, B.z0 - DICK, B.z0); N.wand(q.x + q.b, a, q.x + q.b, b, B.z0 - DICK, B.z0); }
      if (B.wippe) { const w = B.wippe, m = (w.y0 + w.y1) / 2 - y0; N.stoff(STOFF.messing, 1.6, A.ring); for (const s of [-1, 1]) { const x = w.x + s * (w.w + 0.16); N.dreh(x, m, B.z0 - 0.7, [[0.2, 0], [0.2, 0.5], [0.13, 0.62], [0.13, 0.82], [0.05, 0.9]], 16, true); } N.stab(w.x - w.w - 0.2, m, w.x + w.w + 0.2, m, 0.09, B.z0 - 0.32, B.z0 - 0.12); }
      if (B.scheibe) { const s = B.scheibe, y = s.y - y0; N.stoff(STOFF.messing, 1.5, A.ring); N.dreh(s.x, y, B.z0 - 3.2, [[0.32, 0], [0.32, 2.2], [0.6, 2.6]], 18); }
      for (const m of B.murmel) for (const [y, s] of [[m.y1 - y0 + 0.1, 1], [m.y0 - y0 - 0.12, -1]]) { N.stoff(STOFF.messing, 1.6, A.ring); N.dreh(m.x, y, B.z0, s > 0 ? [[0.62, 0], [0.62, 0.1], [0.52, 0.14], [0.5, 0.02]] : [[0.5, 0], [0.5, 0.05], [0.44, 0.06], [0.44, 0.01]], 26); N.stoff(STOFF.glatt, 0, "#050303"); N.scheibe(m.x, y, B.z0 + 0.012, s > 0 ? 0.5 : 0.44, 24); }
    });
    // 5. Was Schatten wirft: die Leisten.
    ab("leisten", () => {
      const L = farbe(A.leisteF), metall = A.leiste === STOFF.messing;
      for (const w of B.wand) { N.stoff(A.leiste, metall ? 1.55 : 0.8, w.art === "quer" ? L : [L[0] * 0.94, L[1] * 0.94, L[2] * 0.94]); N.stab(w.x0, w.y0 - y0, w.x1, w.y1 - y0, K.WAND, w.h - 0.02, w.h + (w.art === "quer" ? 0.36 : 0.4)); }
    });
    const rand = N.n;
    ab("schrauben", () => { for (const w of B.wand) if (w.art !== "quer" && Math.abs(w.y1 - w.y0) > 0.8) for (const y of [w.y0 + 0.35, w.y1 - 0.35]) { N.stoff(STOFF.messing, 1.7, A.ring); N.dreh(w.x0, y - y0, w.h + 0.4, [[0.055, 0], [0.05, 0.02], [0.02, 0.03]], 10, true); } });
    return hoch(N, teile, rand);
  }

  // ---------------------------------------------------------------------------
  // Die beweglichen Dinge
  // ---------------------------------------------------------------------------
  function netzHoch(name, bauen, cap = 1500) { const N = netzNeu(cap); bauen(N); bild.netz[name] = hoch(N, N.bisNabe ? { scheibe: [0, N.bisNabe], nabe: [N.bisNabe, N.idx.length - N.bisNabe] } : null); }
  function kugelNetz(N, n = 30) { for (let i = 0; i <= n; i += 1) { const a = (i / n) * Math.PI, z = Math.cos(a), r = Math.sin(a); for (let j = 0; j <= n; j += 1) { const w = (j / n) * TAU, x = Math.cos(w) * r, y = Math.sin(w) * r; N.e(x, y, z, x, y, z, 0, 0); } } for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) { const a = i * (n + 1) + j; N.vier(a, a + n + 1, a + n + 2, a + 1); } }
  function dingeBauen() {
    netzHoch("kugel", kugelNetz);
    netzHoch("rad0", (N) => rad(N, 1, 26, 0.16, "#ffffff", 5), 3000);
    netzHoch("rad1", (N) => rad(N, 1, 44, 0.1, "#ffffff", 6), 4000);
    netzHoch("rad2", (N) => rad(N, 1, 14, 0.22, "#ffffff", 4), 2000);
    // Das Glöckchen: goldene Schale, die Öffnung unten, oben eine Öse.
    netzHoch("glocke", (N) => { N.stoff(STOFF.messing, 1.95, "#ffc050"); N.dreh(0, 0, 0, [[0.25, 0], [0.255, 0.02], [0.2, 0.07], [0.165, 0.16], [0.15, 0.27], [0.1, 0.35], [0.03, 0.375]], 24, true); N.dreh(0, 0, 0.36, [[0.045, 0], [0.05, 0.03], [0.03, 0.08]], 10, true); N.stoff(STOFF.glatt, 0.2, "#5a3208"); N.dreh(0, 0, 0.03, [[0.17, 0], [0.155, 0.1]], 20); N.stoff(STOFF.messing, 1.8, "#c98a2a"); N.dreh(0, 0, 0, [[0.03, -0.05], [0.055, -0.01], [0.03, 0.04]], 10, true); });
    netzHoch("stern", (N) => {
      N.stoff(STOFF.messing, 2, "#ffe07a");
      for (const s of [1, -1]) for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * TAU, b = ((i + 1) / 10) * TAU, ra = i % 2 ? 0.17 : 0.4, rb = i % 2 ? 0.4 : 0.17, P = [0, s * 0.13, 0], Q = [Math.sin(a) * ra, 0, Math.cos(a) * ra], R2 = [Math.sin(b) * rb, 0, Math.cos(b) * rb], u = Q.map((v, k) => v - P[k]), v = R2.map((w, k) => w - P[k]);
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) * (n[1] * s < 0 ? -1 : 1); n = n.map((w) => w / l);
        N.idx.push(...[P, Q, R2].map((p) => N.e(...p, ...n, 0, 0)));
      }
    });
    // Eine Klapptür (1 × 1, um die hintere Kante gedreht): Stahlblech mit Warnstreifen.
    netzHoch("tuer", (N) => {
      N.stoff(STOFF.messing, 1.35, "#c9ccd6"); N.kiste(0, -1, 1, 0, -0.1, 0, 0.7);
      for (const [a, b] of [[0.012, 0.988]]) { N.stoff(STOFF.glatt, 0.5, "#ff5a26"); N.oben(a, -0.97, b, -0.86, 0.004); N.oben(a, -0.14, b, -0.03, 0.004); }
      N.stoff(STOFF.glatt, 0.4, "#2a1210"); for (let i = 0; i < 12; i += 1) for (const y of [-0.97, -0.14]) { const x = 0.012 + i * 0.0815; N.vier(N.e(x, y, 0.006, 0, 0, 1, 0, 0), N.e(x + 0.036, y, 0.006, 0, 0, 1, 0, 0), N.e(x + 0.066, y + 0.11, 0.006, 0, 0, 1, 0, 0), N.e(x + 0.03, y + 0.11, 0.006, 0, 0, 1, 0, 0)); }
    });
    // Die Drehscheibe (Radius 1): ein Rad mit Zähnen, der Teller mit Einlagen, damit man die Drehung sieht.
    netzHoch("teller", (N) => {
      N.stoff(STOFF.messing, 1.5, "#ffc872"); const n = 48; for (let i = 0; i < n; i += 1) { const a = ((i + 0.1) / n) * TAU, b = ((i + 0.6) / n) * TAU, p = (w, r) => [Math.cos(w) * r, Math.sin(w) * r], A = p(a, 0.985), B2 = p(a + 0.02, 1.035), C = p(b - 0.02, 1.035), D = p(b, 0.985); N.vier(...[A, B2, C, D].map((q) => N.e(q[0], q[1], -0.02, 0, 0, 1, q[0], q[1]))); N.wand(A[0], A[1], B2[0], B2[1], -0.13, -0.02); N.wand(B2[0], B2[1], C[0], C[1], -0.13, -0.02); N.wand(C[0], C[1], D[0], D[1], -0.13, -0.02); }
      N.dreh(0, 0, 0, [[0.99, -0.16], [0.99, -0.005], [0.95, 0.002]], 64);
    }, 3000);
    netzHoch("tellerFlaeche", (N) => {
      for (let i = 0; i < 12; i += 1) { N.stoff(i % 2 ? STOFF.nuss : STOFF.ahorn, 0.9, i % 2 ? "#ffe2cc" : "#e8c79a"); const c = N.e(0, 0, 0, 0, 0, 1, 0, 0), a = (i / 12) * TAU, p = []; for (let j = 0; j <= 5; j += 1) { const w = a + (j / 5) * (TAU / 12); p.push(N.e(Math.cos(w) * 0.96, Math.sin(w) * 0.96, 0, 0, 0, 1, Math.cos(w - a) * 0.6, Math.sin(w - a) * 0.6)); } for (let j = 0; j < 5; j += 1) N.idx.push(c, p[j], p[j + 1]); }
      N.stoff(STOFF.messing, 1.8, "#ffd890"); for (const r of [0.62, 0.3]) { const p = []; for (let i = 0; i <= 64; i += 1) p.push([Math.cos((i / 64) * TAU) * r, Math.sin((i / 64) * TAU) * r]); N.band(p, 0.009, 0.0015); }
      N.scheibe(0, 0, 0.0012, 0.09, 24);
    }, 1500);
    netzHoch("scheibenLoch", (N) => { N.stoff(STOFF.nuss, 0.2, "#6a4028"); N.dreh(0, 0, 0, [[1, 0.002], [1, -0.5]], 28); N.stoff(STOFF.glatt, 0, "#040203"); N.scheibe(0, 0, -0.5, 1, 26); N.stoff(STOFF.messing, 1.8, "#ffd27a"); N.dreh(0, 0, 0, [[1.17, 0], [1.13, 0.035], [1.04, 0.045], [0.99, 0.006], [0.97, -0.18]], 34); });
    netzHoch("mund", (N) => N.scheibe(0, 0, 0, 1, 30));
    // Der Federbolzen: eine Messingplatte mit drei Pfeilen.
    netzHoch("bolzen", (N) => { N.stoff(STOFF.messing, 1.6, "#ffc04a"); N.kiste(-1, -1, 1, 1, -0.5, 0, 0.5); N.stoff(STOFF.glatt, 3, "#ff7a1c"); for (const x of [-0.6, 0, 0.6]) for (const s of [-1, 1]) N.vier(N.e(x, 0.62, 0.006, 0, 0, 1, 0, 0), N.e(x + s * 0.24, 0.0, 0.006, 0, 0, 1, 0, 0), N.e(x + s * 0.24, -0.45, 0.006, 0, 0, 1, 0, 0), N.e(x, 0.17, 0.006, 0, 0, 1, 0, 0)); });
    // Der Uhrzeiger (Länge 1): gebläuter Stahl, schlank, mit Ring.
    netzHoch("zeiger", (N) => {
      N.stoff(STOFF.messing, 1.9, "#4f7dff"); const p = [[-0.16, 0.035], [0.1, 0.05], [0.55, 0.055], [0.72, 0.1], [0.82, 0.05], [1.02, 0.008]];
      for (let i = 0; i < p.length - 1; i += 1) { const [a, b] = p[i], [c, d] = p[i + 1]; for (const s of [1, -1]) { N.vier(N.e(a, 0, 0.115, 0, s * 0.35, 0.94, 0, 0), N.e(c, 0, 0.115, 0, s * 0.35, 0.94, 0, 0), N.e(c, s * d, 0.085, 0, s * 0.35, 0.94, 0, 0), N.e(a, s * b, 0.085, 0, s * 0.35, 0.94, 0, 0)); if (s > 0) N.wand(c, d, a, b, 0.02, 0.085); else N.wand(a, -b, c, -d, 0.02, 0.085); } }
      N.stoff(STOFF.messing, 1.8, "#ffd27a"); N.dreh(0, 0, 0, [[0.11, 0], [0.11, 0.12], [0.07, 0.16], [0.02, 0.17]], 24, true);
    });
    netzHoch("kerze", (N) => { N.stoff(STOFF.messing, 1.7, "#ffc060"); N.dreh(0, 0, 0, [[0.5, -0.05], [0.52, 0], [0.3, 0.05], [0.12, 0.1], [0.12, 0.3], [0.2, 0.36], [0.24, 0.44]], 22, true); N.dreh(0, 0, -7, [[0.2, 0], [0.13, 0.5], [0.13, 6.6], [0.3, 6.96]], 14); N.stoff(STOFF.glatt, 0.5, "#fff0cc"); N.dreh(0, 0, 0.42, [[0.17, 0], [0.165, 0.95], [0.14, 1.0], [0.1, 0.96]], 18, true); }, 900);
    netzHoch("planet", (N) => { N.stoff(STOFF.nuss, 0.5, "#ffffff"); const q = N.e; N.e = (x, y, z, a, b, c) => q(x, y, z, a, b, c, z * 0.9 + 0.1 * Math.sin(x * 3), 0.06 * Math.atan2(y, x)); kugelNetz(N, 26); N.e = q; N.stoff(STOFF.messing, 1.6, "#ffd27a"); const p = []; for (let i = 0; i <= 48; i += 1) p.push([Math.cos((i / 48) * TAU) * 1.5, Math.sin((i / 48) * TAU) * 1.5]); N.band(p, 0.05, 0); });
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Funken, Splitter, Staub; und der Stapel, aus dem alles Flache kommt
  // ---------------------------------------------------------------------------
  const teile = Array.from({ length: 150 }, () => ({ da: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, max: 1, g: 0.1, art: 0, r: 1, gr: 1, b: 1, a: 1, add: 0, fall: 0, luft: 0, w: 0, dreh: 0 }));
  let teilNr = 0;
  function teil(art, x, y, z, vx, vy, vz, l, gross, c, o = null) {
    const t = teile[teilNr]; teilNr = (teilNr + 1) % teile.length;
    t.da = true; t.art = art; t.x = x; t.y = y; t.z = z; t.vx = vx; t.vy = vy; t.vz = vz; t.l = l; t.max = l; t.g = gross; t.r = c[0]; t.gr = c[1]; t.b = c[2];
    t.a = o?.a ?? 1; t.add = o?.add ?? 0; t.fall = o?.fall ?? 0; t.luft = o?.luft ?? 0; t.dreh = o?.dreh ?? 0; t.w = Math.random() * TAU;
  }
  function teileTakt(dt) { for (const t of teile) { if (!t.da) continue; t.l -= dt; if (t.l <= 0) { t.da = false; continue; } t.vz -= t.fall * dt; if (t.luft) { const f = Math.exp(-t.luft * dt); t.vx *= f; t.vy *= f; t.vz *= f; } t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.w += t.dreh * dt; } }
  const STAPEL_N = 260, FECKE = 11;
  const stapel = { n: 0, buf: new Float32Array(STAPEL_N * 4 * FECKE), vao: null, vbo: null };
  // Ein Blatt: Mitte, zwei halbe Kanten (u, v), Farbe, Deckkraft, ob addiert, Art.
  function blatt(x, y, z, ux, uy, uz, vx, vy, vz, r, gr, b, a, add, art) {
    if (stapel.n >= STAPEL_N) return;
    const d = stapel.buf; let o = stapel.n * 4 * FECKE; stapel.n += 1;
    for (let i = 0; i < 4; i += 1) { const p = i === 1 || i === 2 ? 1 : -1, q = i > 1 ? 1 : -1; d[o] = x + ux * p + vx * q; d[o + 1] = y + uy * p + vy * q; d[o + 2] = z + uz * p + vz * q; d[o + 3] = r; d[o + 4] = gr; d[o + 5] = b; d[o + 6] = a; d[o + 7] = p; d[o + 8] = q; d[o + 9] = add; d[o + 10] = art; o += FECKE; }
  }
  // Dem Auge zugewandt …
  function sprite(x, y, z, g2, w, r, gr, b, a, add, art, hoch2 = 1) { const c = Math.cos(w) * g2, s = Math.sin(w) * g2, R = cam.rechts, H = cam.hochV; blatt(x, y, z, R[0] * c + H[0] * s, R[1] * c + H[1] * s, R[2] * c + H[2] * s, (H[0] * c - R[0] * s) * hoch2, (H[1] * c - R[1] * s) * hoch2, (H[2] * c - R[2] * s) * hoch2, r, gr, b, a, add, art); }
  // … oder flach auf dem Brett.
  function flach(x, y, z, gx, gy, r, gr, b, a, add, art) { blatt(x, y, z, gx, 0, 0, 0, gy, 0, r, gr, b, a, add, art); }
  function stapelMalen(ohneTiefe = false) {
    if (!stapel.n) return;
    nimm(bild.prog.funken);
    gl.uniformMatrix4fv(prog.u.u_vp, false, cam.vp); gl.uniform1f(prog.u.u_zeit, state.zeit % 600);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (ohneTiefe) gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(stapel.vao); gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, stapel.buf, 0, stapel.n * 4 * FECKE);
    gl.drawElements(gl.TRIANGLES, stapel.n * 6, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); stapel.n = 0;
  }

  // ---------------------------------------------------------------------------
  // Grafik starten
  // ---------------------------------------------------------------------------
  function grafikBauen() {
    bild.leer = gl.createVertexArray();
    bild.prog.welt = programm(VS, FS); bild.prog.rad = programm(VS_R, FS_R); bild.prog.schatten = programm(VS_S, FS_S); bild.prog.kugel = programm(VS_K, FS_K); bild.prog.murmel = programm(VS_K, FS_M); bild.prog.funken = programm(VS_F, FS_F); bild.prog.grund = programm(VS_H, FS_H);
    stoffeMalen(); rauschenMalen(); dingeBauen();
    stapel.vao = gl.createVertexArray(); stapel.vbo = gl.createBuffer();
    const ibo = gl.createBuffer(), l = new Uint16Array(STAPEL_N * 6);
    for (let i = 0; i < STAPEL_N; i += 1) l.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindVertexArray(stapel.vao); gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo); gl.bufferData(gl.ARRAY_BUFFER, stapel.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    [[3, 0], [4, 12], [4, 28]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, FECKE * 4, o); });
    gl.bindVertexArray(null);
    prog = null;
    bild.ok = true;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "kgl-canvas"; canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas"); hud.className = "kgl-hud"; hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: true, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); bild.ok = false; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => { bild.prog = {}; bild.netz = {}; bild.br.clear(); try { grafikBauen(); view.cssW = 0; } catch (fehler) { console.warn(fehler); } });
  }
  function bretterLeeren() { for (const B of bild.br.values()) weg(B); bild.br.clear(); }
  // Die Bretter entstehen im Voraus, höchstens eines je Bild.
  function bretterBauen(kA, kB, sofort) {
    const W = state.S.W;
    kern.weltBis(W, kB + 3);
    for (const [k, B] of bild.br) if (k < kA - 1 || k > kB + 4) { weg(B); bild.br.delete(k); }
    for (let k = kA; k <= kB; k += 1) if (!bild.br.has(k)) bild.br.set(k, brettNetz(brett(W, k), brett(W, k - 1)));
    for (let k = kB + 1; k <= kB + 2; k += 1) if (!bild.br.has(k)) { bild.br.set(k, brettNetz(brett(W, k), brett(W, k - 1))); if (!sofort) break; }
  }

  // ---------------------------------------------------------------------------
  // Die Kamera
  // ---------------------------------------------------------------------------
  // Sie blickt schräg von oben über das Brett voraus. Kippt die Hand, dreht
  // sich die ganze Welt um die Kugel (NEIGE, im Bogenmass bei voller Neigung):
  // Seitenflächen kommen hervor, die Tiefe wandert, das Licht gleitet mit.
  const NEIGE = 0.2;
  const cam = { x: 0, y: 0, z: 0, vp: eins(), ez: 0, auge: [0, 0, 20], R: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), rechts: [1, 0, 0], hochV: [0, 1, 0], nah: 0, vorn: 4.2, zoom: 1, steil: 1.06, d: 21, tauch: 0, tauchT: 0 };
  const P4 = new Float32Array(16), V4 = new Float32Array(16), T4 = new Float32Array(16), U4 = new Float32Array(16);
  function kameraStellen(dt) {
    const o = state.kugel, S = state.S, F = state.fall, a = (t) => (dt === null ? 1 : 1 - Math.exp(-dt * t));
    const bereit = state.phase === "bereit";
    if (Math.abs(cam.y - o.y) > 6) cam.y = o.y;
    cam.x += (clamp(o.x * 0.34, -0.9, 0.9) - cam.x) * a(5);
    cam.y += (o.y + clamp((S.vy || 0) * 0.12, -0.5, 0.9) - cam.y) * a(7.5);
    cam.z += ((F ? Math.max(-3.6, F.z * 0.62) + 0 * o.z : (brett(S.W, S.k).z0 + Math.min(0, o.z - brett(S.W, S.k).z0) * 0.8)) - cam.z) * a(F ? 7 : 5);
    // Am Rand rückt das Bild heran.
    const nah = F ? 1 : S.amRand > 0.03 && !ruhig() ? 1 : 0;
    cam.nah += (nah - cam.nah) * a(nah ? 11 : 4);
    const zoom = view.zoom * (1 - 0.3 * cam.nah) * (bereit ? 0.94 + 0.02 * Math.sin(state.zeit * 0.4) : 1);
    cam.zoom += (zoom - cam.zoom) * a(9);
    const st = ruhig() ? 0 : state.stoss * state.stoss * 0.22, rx = st * Math.sin(state.zeit * 71), ry = st * Math.cos(state.zeit * 57);
    // Projektion: Der Blickpunkt liegt vor der Kugel (view.vorn), im Bild in der Mitte.
    const tu = clamp(cam.tauchT / 1.5, 0, 1), D = cam.d, f = (2 * D) / (view.hoehe * cam.zoom * (1 - 0.66 * tu * tu * (3 - 2 * tu))), seite = view.cssW / view.cssH, nahE = 3, fern = 60;
    P4.fill(0); P4[0] = f / seite; P4[5] = f; P4[10] = -(fern + nahE) / (fern - nahE); P4[11] = -1; P4[14] = (-2 * fern * nahE) / (fern - nahE);
    if (cam.tauchT > 0) cam.tauchT = Math.max(0, cam.tauchT - (dt || 0) * (bereit ? 1 : 4)); const eu = clamp(cam.tauchT / 1.5, 0, 1), einflug = cam.tauch = eu * eu * (3 - 2 * eu), st2 = cam.steil - einflug * 0.62, c = Math.cos(st2), s = Math.sin(st2), vorn = view.vorn * (1 - 0.42 * cam.nah) * (1 - 0.6 * einflug);
    const zx = cam.x + rx, zy = cam.y + vorn + ry, zz = cam.z;
    // Auge: hinter und über dem Blickpunkt. Rechts (1,0,0), hoch (0,s,c), zurück (0,-c,s).
    const ex = zx, ey = zy - c * D, ez = zz + s * D;
    V4[0] = 1; V4[1] = 0; V4[2] = 0; V4[3] = 0; V4[4] = 0; V4[5] = s; V4[6] = -c; V4[7] = 0; V4[8] = 0; V4[9] = c; V4[10] = s; V4[11] = 0;
    V4[12] = -ex; V4[13] = -(s * ey + c * ez); V4[14] = -(-c * ey + s * ez); V4[15] = 1;
    // Die Neigung, gedreht um die Kugel.
    const nx = state.bildNeig.x, ny = state.bildNeig.y, wa = (bereit ? 0.24 : 0) * (ruhig() ? 0 : 1), kx = (nx + wa * Math.sin(state.zeit * 0.9)) * NEIGE, ky = (ny + wa * Math.cos(state.zeit * 0.63)) * NEIGE;
    const cx = Math.cos(-ky), sx = Math.sin(-ky), cy = Math.cos(kx), sy = Math.sin(kx), R = cam.R;
    // R = Rx · Ry, spaltenweise.
    R[0] = cy; R[1] = sx * sy; R[2] = -cx * sy; R[3] = 0; R[4] = cx; R[5] = sx; R[6] = sy; R[7] = -sx * cy; R[8] = cx * cy;
    const px = o.x, py = o.y, pz = cam.z;
    T4[0] = R[0]; T4[1] = R[1]; T4[2] = R[2]; T4[3] = 0; T4[4] = R[3]; T4[5] = R[4]; T4[6] = R[5]; T4[7] = 0; T4[8] = R[6]; T4[9] = R[7]; T4[10] = R[8]; T4[11] = 0;
    T4[12] = px - (R[0] * px + R[3] * py + R[6] * pz); T4[13] = py - (R[1] * px + R[4] * py + R[7] * pz); T4[14] = pz - (R[2] * px + R[5] * py + R[8] * pz); T4[15] = 1;
    mal(U4, P4, V4); mal(cam.vp, U4, T4);
    // Auge, Rechts und Hoch in der gekippten Welt: mit R rückwärts gedreht.
    const zur = (x, y, z, q) => { q[0] = R[0] * x + R[1] * y + R[2] * z; q[1] = R[3] * x + R[4] * y + R[5] * z; q[2] = R[6] * x + R[7] * y + R[8] * z; return q; };
    zur(ex - px, ey - py, ez - pz, cam.auge); cam.auge[0] += px; cam.auge[1] += py; cam.auge[2] += pz;
    zur(1, 0, 0, cam.rechts); zur(0, s, c, cam.hochV); zur(licht.L0[0], licht.L0[1], licht.L0[2], licht.L);
  }
  const fleck = { x: 0, y: 0, w: 1 };
  // Wo ein Punkt der Welt im Bild steht (CSS-Bildpunkte).
  function bildVon(x, y, z) { const m = cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1; fleck.x = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * view.cssW; fleck.y = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * view.cssH; fleck.w = w; return fleck; }

  // ---------------------------------------------------------------------------
  // Das Licht: je Kasten anders, über die Fuge hinweg gemischt
  // ---------------------------------------------------------------------------
  const licht = { L0: [-0.42, 0.42, 0.8], L: [-0.42, 0.42, 0.8], kerze: [0, 0, 1.6], tief: [0, 0, 0], licht: [0, 0, 0], oben: [0, 0, 0], unten: [0, 0, 0], e0: [0, 0, 0], e1: [0, 0, 0], fenster: [0, 0, 0], kerzeF: [0, 0, 0], sterne: 0 };
  (() => { const l = Math.hypot(...licht.L0); licht.L0 = licht.L0.map((v) => v / l); })();
  function lichtMischen(y) {
    const S = state.S, k = S.k, B = brett(S.W, k), nach = brett(S.W, k + 1), u = clamp((y - (B.y1 - 2.5)) / 2.5, 0, 1), a = kastenVon(B), b = kastenVon(nach), f = a === b ? 0 : u * u * (3 - 2 * u);
    for (const n of ["tief", "licht", "oben", "unten", "e0", "e1", "fenster"]) for (let i = 0; i < 3; i += 1) licht[n][i] = lerp(a[n][i], b[n][i], f);
    const fl = ruhig() ? 1 : 0.9 + 0.07 * Math.sin(state.zeit * 11.3) + 0.05 * Math.sin(state.zeit * 17.9 + 1) + 0.04 * Math.sin(state.zeit * 5.1);
    for (let i = 0; i < 3; i += 1) licht.kerzeF[i] = lerp(a.kerze[i], b.kerze[i], f) * fl;
    licht.sterne = lerp(a === KASTEN[4] ? 1 : a === KASTEN[1] ? 0.35 : 0, b === KASTEN[4] ? 1 : b === KASTEN[1] ? 0.35 : 0, f);
    // Am Rand wird es ringsum dunkel: Nur noch sie steht im Licht.
    if (cam.nah > 0.01) { const d = 1 - 0.55 * cam.nah; for (let i = 0; i < 3; i += 1) { licht.oben[i] *= d; licht.unten[i] *= d; licht.kerzeF[i] *= d; } }
    licht.kerze[0] = -2.6; licht.kerze[1] = cam.y + 2.2; licht.kerze[2] = cam.z + 2.4;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  let prog = null;
  function nimm(p) { if (prog !== p) { gl.useProgram(p.p); prog = p; } return p.u; }
  const raumSetzen = (u) => { gl.uniform3fv(u.u_e0, licht.e0); gl.uniform3fv(u.u_e1, licht.e1); gl.uniform3fv(u.u_fenster, licht.fenster); gl.uniform3fv(u.u_kerzeF, licht.kerzeF); };
  function weltSetzen(p = bild.prog.welt) {
    const u = nimm(p);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_auge, cam.auge); gl.uniform3fv(u.u_licht, licht.L); gl.uniform3fv(u.u_lichtF, licht.licht); gl.uniform3fv(u.u_oben, licht.oben); gl.uniform3fv(u.u_unten, licht.unten);
    gl.uniform3fv(u.u_kerze, licht.kerze); gl.uniform3fv(u.u_tief, licht.tief); gl.uniformMatrix3fv(u.u_raum, false, cam.R); gl.uniform2f(u.u_dunst, 1.5 - cam.z, 0.085); gl.uniform1f(u.u_deck, 1); gl.uniform3f(u.u_glut, 0, 0, 0); gl.uniform3f(u.u_ton, 1, 1, 1); gl.uniform4f(u.u_schein, 0, state.kugel.y + 2.2 * (1 - cam.nah), 0, 0.085 + 0.24 * cam.nah); gl.uniform1i(u.u_stoff, 0); raumSetzen(u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, bild.stoff);
  }
  function male(B, m, teil2 = null) {
    gl.uniformMatrix4fv(prog.u.u_mod, false, m); gl.bindVertexArray(B.vao);
    const t = teil2 ? B.teile[teil2] : null;
    if (t) { if (t[1]) gl.drawElements(gl.TRIANGLES, t[1], B.typ, t[0] * B.b); } else gl.drawElements(gl.TRIANGLES, B.n, B.typ, 0);
  }
  const mod = eins(), mod2 = eins();
  const maleDing = (name, x, y, z, rz = 0, rx = 0, s = 1) => male(bild.netz[name], lage(mod2, x, y, z, rz, rx, s));
  function strecke(o, sx, sy, sz) { for (let i = 0; i < 3; i += 1) { o[i] *= sx; o[4 + i] *= sy; o[8 + i] *= sz; } return o; }

  // Die Stanze: Bit 2 heisst offen, Bit 1 Boden, Bit 4 schon beschattet.
  const stanzen = () => { gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false); gl.depthMask(false); gl.stencilMask(2); gl.stencilFunc(gl.ALWAYS, 2, 2); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); };
  const boden = () => { gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(1); gl.stencilFunc(gl.NOTEQUAL, 3, 2); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); };
  const bodenImmer = () => { gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(1); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); };
  const ohneStanze = () => { gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(0); gl.disable(gl.STENCIL_TEST); };

  // Wie ein Brett gerade liegt: aufgeklappt, im Aufklappen oder im Sturz. Liefert false, wenn es weg ist.
  const klappKurve = (u) => { const q = 1 - u; return 1 - q * q * q * (1 + 0) + Math.sin(u * Math.PI) * 0.09 * (1 - u); };
  function brettLage(o, B) {
    const S = state.S, auf = state.auf.get(B.k);
    const seit = kern.klapptSeit(S, B.k), weg2 = B.k < S.kNaechst;
    if (seit >= 0 || weg2) {
      if (seit < 0 || seit > 3) return false;
      // Es hängt noch am hinteren Scharnier und schwingt hinab, dann reisst es ab und stürzt.
      const u = Math.min(1, seit / K.KLAPP), w = 1.75 * u * u, frei = Math.max(0, seit - K.KLAPP * 0.72), z = -11 * frei * frei - 1.5 * frei;
      const L = B.L, c = Math.cos(w), s = Math.sin(w);
      lage(o, 0, 0, 0, frei * 0.35 * (B.k % 2 ? 1 : -1), w, 1);
      // Um die Kante y1 gedreht: Der Ursprung (y0) liegt L davor.
      o[12] = 0; o[13] = B.y1 - L * c + frei * 0.6; o[14] = -L * s + z + B.z0 * (1 - c) * 0; return true;
    }
    if (auf === undefined || auf < 0) return false;
    const u = clamp(auf / 0.55, 0, 1), w = -1.9 * (1 - klappKurve(u));
    let z = 0, x = 0;
    // Vor dem Klappen zittert es.
    if (S.warnte.has(B.k) && !ruhig()) { z = Math.sin(state.zeit * 63 + B.k) * 0.02; x = Math.sin(state.zeit * 51) * 0.02; }
    lage(o, x, B.y0, z, 0, w, 1);
    if (w) { o[13] = B.y0; o[14] = z + B.z0 - B.z0 * Math.cos(w); }
    return true;
  }
  // In der Ferne klappen die Bretter eines nach dem anderen aus der Tiefe herauf.
  function aufklappen(dt, sofort) {
    const S = state.S, weit = view.voraus;
    for (let k = Math.max(-1, S.kNaechst - 1); k <= S.k + 6; k += 1) {
      kern.weltBis(S.W, k + 1);
      const B = brett(S.W, k), t = state.auf.get(k);
      if (t !== undefined) { if (t < 9) { if (dt && t < 0.42 && t + dt >= 0.42 && B.y0 < S.y + 14 && k > 0) ton("kugellabyrinth.fuge", { laut: 0.3, hoehe: 0.7 + (k % 4) * 0.05 }, 90); state.auf.set(k, t + dt); } continue; }
      if (sofort || (B.y0 < S.y + weit && (k < 1 || state.auf.get(k - 1) > 0.26))) { state.auf.set(k, sofort ? 9 : state.auftritt > 0 && k === 1 ? -state.auftritt : 0); if (!sofort) break; } else break;
    }
    for (const k of state.auf.keys()) if (k < S.kNaechst - 4) state.auf.delete(k);
  }

  const PLANET = [[1.5, 0.95, 0.75], [0.75, 0.95, 1.6], [1.5, 1.25, 0.8]];
  // Die Räder dieses Bildes, von vorn nach hinten: So wird kein verdecktes schattiert.
  const RAEDER = Array.from({ length: 80 }, () => ({ name: "", x: 0, y: 0, z: 0, r: 1, w: 0 }));
  let radZahl = 0;
  function radMerken(name, x, y, z, r, w) { if (radZahl >= RAEDER.length) return; const q = RAEDER[radZahl]; radZahl += 1; q.name = name; q.x = x; q.y = y; q.z = z; q.r = r; q.w = w; }
  function maleTiefe() {
    // Das Räderwerk tief unter den Brettern; an den Rändern steigt es herauf.
    const y0 = cam.y - 9, S = state.S, A = kastenVon(brett(S.W, S.k)), breit = view.cssW > view.cssH, f = farbe(A.rad), t = state.zeit;
    for (const q of RAEDER) q.z = -99;
    radZahl = 0;
    for (let j = Math.floor(y0 / 5.5); j <= Math.floor((cam.y + 22) / 5.5); j += 1) {
      const h = (n) => { const q = Math.sin(j * 127.1 + n * 311.7) * 43758.5453; return q - Math.floor(q); }, dir = j % 2 ? 1 : -1, y = j * 5.5;
      radMerken("rad1", (h(1) - 0.5) * 3.2, y + 1.5, -7.6 - h(2) * 1.2, 3.5 + h(3) * 1.1, dir * t * 0.16 + h(4));
      radMerken("rad0", (h(5) > 0.5 ? 1 : -1) * (2.6 + h(6)), y - 1.2, -6.1 - h(7), 1.9 + h(8) * 0.5, -dir * t * 0.36 + h(9));
      radMerken("rad2", (h(10) - 0.5) * 5, y + 3.4, -4.6, 0.9, dir * t * 0.8);
      if (breit) for (const s of [-1, 1]) {
        radMerken("rad1", s * (7.1 + h(11 + s) * 0.8), y + 1.2 + s, -2.4 - h(13 + s) * 0.8, 3.1 + h(15 + s) * 0.5, s * dir * t * 0.2 + h(3));
        radMerken("rad0", s * (5.1 + h(17 + s) * 0.4), y + 3.6, -1.5, 1.15 + h(19 + s) * 0.2, -s * dir * t * 0.55);
        radMerken("rad0", s * (11 + h(21 + s)), y - 0.8, -3.2, 2.6, -s * dir * t * 0.26);
      }
    }
    RAEDER.sort((a, b) => b.z - a.z);
    // Erst die Naben (rund, mit Rubin: volle Rechnung), dann die Scheiben.
    for (const teil2 of ["nabe", "scheibe"]) {
      if (teil2 === "scheibe") weltSetzen(bild.prog.rad); else weltSetzen();
      gl.uniform3f(prog.u.u_glut, 0.03, 0.018, 0.008); gl.uniform3f(prog.u.u_ton, f[0], f[1], f[2]);
      for (let i = 0; i < radZahl; i += 1) { const q = RAEDER[i]; male(bild.netz[q.name], lage(mod2, q.x, q.y, q.z + cam.z * 0.4, q.w, 0, q.r), teil2); }
    }
    const u = nimm(bild.prog.welt);
    gl.uniform3f(u.u_glut, 0, 0, 0);
    if (licht.sterne > 0.6) for (let j = Math.floor(y0 / 9); j <= Math.floor((cam.y + 20) / 9); j += 1) { const s = j % 2 ? 1 : -1, c = PLANET[((j % 3) + 3) % 3]; gl.uniform3f(u.u_ton, c[0], c[1], c[2]); maleDing("planet", s * (breit ? 6.6 : 3.3), j * 9, -5.4, state.zeit * 0.1, 0.5, 1 + (((j % 3) + 3) % 3) * 0.25); }
    gl.uniform3f(u.u_ton, 1, 1, 1);
  }
  // Der Grund: nur noch, wo nichts davor steht.
  function maleGrund() {
    const u = nimm(bild.prog.grund);
    gl.uniform3fv(u.u_tief, licht.tief); gl.uniform4f(u.u_ort, state.bildNeig.x * 0.5, state.bildNeig.y * 0.5, cam.y * 0.045, 0); gl.uniform1f(u.u_sterne, licht.sterne); gl.uniform1f(u.u_zeit, state.zeit % 600); gl.uniform1f(u.u_seite, view.cssW / view.cssH); raumSetzen(u); gl.uniform1i(u.u_rausch, 1);
    gl.bindVertexArray(bild.leer); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    nimm(bild.prog.welt);
  }
  // Durch Glas und Eis sieht man hindurch: So viel vom Brett deckt.
  const deckt = (B) => { const A = kastenVon(B); return B.glatt && A.boden !== STOFF.eis ? 0.42 : A.durch || 1; };

  function maleWelt() {
    const S = state.S, u0 = cam;
    prog = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.stencilMask(255); gl.clearStencil(0); gl.colorMask(true, true, true, true); gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.disable(gl.STENCIL_TEST);
    lichtMischen(state.kugel.y);
    weltSetzen();
    const kA = Math.max(-1, S.kNaechst - 3), kB = S.k + 4;
    bretterBauen(Math.max(kA, S.k - 3), Math.max(S.k + 1, Math.min(kB, S.k + 2)), false);
    // Was deckt, zuerst, dahinter Räder und Grund, zuletzt das Durchsichtige; je erst,
    // was klappt oder stürzt, dann, was liegt.
    let klar = false;
    const bretter = (durch) => { for (const ruht of [false, true]) for (let k = kB; k >= kA; k -= 1) { const N = bild.br.get(k), B = N && brett(S.W, k); if (!N || ruht !== (k >= S.kNaechst && (state.auf.get(k) ?? 0) >= 0.55)) continue; if ((deckt(B) < 1) !== durch) { klar = true; continue; } maleBrett(B, N); } };
    bretter(false);
    const glas = klar;
    if (!glas) maleDinge();
    maleTiefe(); maleGrund();
    if (glas) { bretter(true); maleDinge(); }
    maleKugel(u0);
    maleLichter();
  }
  const VOLL = [1, 1, 1];
  function maleBrett(B, N) {
    if (!brettLage(mod, B)) return;
    const S = state.S, A = kastenVon(B), durch = deckt(B), liegt = Math.abs(mod[6]) < 0.02 && B.k >= S.kNaechst;
    // Glüht es? Kurz bevor es klappt, werden die Fugen rot.
    const zittert = S.warnte.has(B.k) && liegt ? 0.5 + 0.5 * Math.sin(state.zeit * 24) : 0;
    let u = prog.u;
    stanzen(); male(N, mod, "mund"); boden();
    if (durch < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.u_deck, durch); }
    if (zittert) gl.uniform3f(u.u_glut, 1.6 * zittert, 0.12 * zittert, 0.02);
    male(N, mod, "boden");
    if (durch < 1) { gl.disable(gl.BLEND); gl.uniform1f(u.u_deck, 1); }
    gl.stencilMask(0); male(N, mod, "einlage"); ohneStanze();
    male(N, mod, "rest"); if (zittert) gl.uniform3f(u.u_glut, 1.2 * zittert, 0.1 * zittert, 0.02); male(N, mod, "leisten"); if (zittert) gl.uniform3f(u.u_glut, 0, 0, 0); male(N, mod, "schrauben");
    // Was noch in Bewegung ist, darf kein anderes Brett durchlöchern.
    if (mod[6]) { gl.stencilMask(durch < 1 ? 2 : 255); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilMask(0); }
    // Die Schatten der Leisten, nur wo Boden ist, jeder Fleck höchstens einmal.
    if (!liegt) return;
    nimm(bild.prog.schatten); u = prog.u;
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_licht, licht.L); gl.uniform1f(u.u_hoch, B.z0); gl.uniform4f(u.u_f, 0.01, 0.005, 0.02, 0.5);
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(4); gl.stencilFunc(gl.EQUAL, 1, 5); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (B.art !== "treppe") male(N, mod, "leisten");
    gl.depthMask(true); gl.disable(gl.BLEND); ohneStanze();
    nimm(bild.prog.welt);
  }

  const MURMELN = [[[0.9, 0.05, 0.12], [1, 0.75, 0.2]], [[0.02, 0.35, 0.95], [0.6, 1, 1]], [[0.05, 0.6, 0.25], [1, 1, 0.5]], [[0.55, 0.08, 0.85], [1, 0.55, 0.85]], [[1, 0.35, 0.02], [1, 0.95, 0.6]]];
  const rollM = new Float32Array(9), ortL = { x: 0, y: 0 };
  function maleDinge() {
    const S = state.S, t = S.t, kA = Math.max(-1, S.kWeg - 1), kB = S.k + 3;
    let murmeln = false;
    for (let k = kA; k <= kB; k += 1) {
      const B = brett(S.W, k), N = bild.br.get(k);
      if (!N || !brettLage(mod, B)) continue;
      const liegt = Math.abs(mod[6]) < 0.35 && B.k >= S.kNaechst, u = prog.u, A = kastenVon(B);
      if (!liegt) continue;
      const hebt = mod[6] ? -4 * Math.abs(mod[6]) : 0;       // was noch aufklappt, taucht mit auf
      for (const q of B.klappe) {
        // Die Tür: um ihre hintere Kante, nach unten.
        const o = kern.klappeOffen(q, t), w = kern.klappeWarnt(q, t), gl2 = w > 0 ? w * (0.5 + 0.5 * Math.sin(w * w * 34)) : 0;
        gl.uniform3f(u.u_glut, 3 * gl2, 0.25 * gl2, 0.05 * gl2); gl.uniform3f(u.u_ton, 1, 1 - 0.72 * gl2, 1 - 0.85 * gl2);
        enableBoden(); lage(mod2, q.x0, q.y1, B.z0 + 0.012 + hebt, 0, 1.45 * o * o * (3 - 2 * o), 1); strecke(mod2, q.x1 - q.x0, q.y1 - q.y0, 1); male(bild.netz.tuer, mod2); ohneStanze();
      }
      gl.uniform3f(u.u_glut, 0, 0, 0); gl.uniform3f(u.u_ton, 1, 1, 1);
      if (B.scheibe) {
        const s = B.scheibe, a = s.ph + s.w * t;
        stanzen(); for (const l of s.loch) { kern.scheibenLoch(s, l, t, ortL); maleDing("mund", ortL.x, ortL.y, B.z0 + hebt, 0, 0, l.r); }
        boden(); lage(mod2, s.x, s.y, B.z0 + hebt, a, 0, 1); strecke(mod2, s.r, s.r, 1); male(bild.netz.tellerFlaeche, mod2); ohneStanze();
        for (const l of s.loch) { kern.scheibenLoch(s, l, t, ortL); lage(mod2, ortL.x, ortL.y, B.z0 + hebt, 0, 0, 1); strecke(mod2, l.r, l.r, 1); male(bild.netz.scheibenLoch, mod2); }
        lage(mod2, s.x, s.y, B.z0 + hebt, a, 0, 1); strecke(mod2, s.r, s.r, 1); male(bild.netz.teller, mod2);
      }
      if (B.wippe) {
        const w = B.wippe, n = S.wippe.get(k)?.n ?? -1, m = (w.y0 + w.y1) / 2;
        if (!w.netz) { const Q = netzNeu(600); Q.stoff(A.boden, A.glanz, A.bodenF); Q.oben(-w.w, w.y0 - m - 0.02, w.w, w.y1 - m + 0.02, 0, 0.25); Q.stoff(A.einlage, 0.9, A.einlageF); for (const s of [-1, 1]) Q.oben(Math.min(s * w.w, s * (w.w - 0.08)), w.y0 - m, Math.max(s * w.w, s * (w.w - 0.08)), w.y1 - m, 0.003); Q.oben(-w.w, -0.05, w.w, 0.05, 0.003); for (const y of [-1.2, 1.2]) for (const s of [-1, 1]) Q.band([[s * 0.42, y - 0.18], [0, y + 0.12]], 0.035, 0.004); Q.stoff(A.boden, 0.4, A.kante); Q.kiste(-w.w, w.y0 - m, w.w, w.y1 - m, -0.16, -0.001, 0.25, false); w.netz = hoch(Q); bild.lose.push(w); }
        enableBoden(); male(w.netz, lage(mod2, w.x, m, B.z0 + 0.012 + hebt, 0, -n * WIPPE_W)); ohneStanze();
      }
      for (const q of B.feder) { const s = state.federWeg && state.federWeg.y === q.y ? state.federWeg.t : 9, hub = s < 0.07 ? s / 0.07 : Math.max(0, 1 - (s - 0.07) * 3); enableBoden(); lage(mod2, q.x, q.y, B.z0 + 0.012 + 0.42 * hub + hebt, 0, 0, 1); strecke(mod2, q.b, q.t, 1); male(bild.netz.bolzen, mod2); ohneStanze(); }
      if (B.zeiger) for (let i = 0; i < B.zeiger.n; i += 1) {
        const q = B.zeiger, a = q.ph + q.w * t + i * TAU / q.n;
        schattenAn(B.z0); lage(mod2, q.x, q.y, B.z0 + 0.1 + hebt, a, 0, 1); strecke(mod2, q.l, q.l, 2.2); male(bild.netz.zeiger, mod2); schattenAus(); male(bild.netz.zeiger, mod2);
      }
      for (const q of B.ding) {
        if (S.genommen.has(q)) continue;
        const w = q.art === "stern" ? state.zeit * 2.2 : Math.sin(state.zeit * 3 + q.y) * 0.16, z = q.h + hebt + (q.art === "stern" ? 0.5 + 0.07 * Math.sin(state.zeit * 2.6 + q.y) : 0.1 + 0.04 * Math.sin(state.zeit * 2 + q.x));
        gl.uniform3f(u.u_glut, 0.32, 0.17, 0.04); if (q.art === "stern") maleDing("stern", q.x, q.y, z, w, 0.35, 1.05); else maleDing("glocke", q.x, q.y, z, 0, w, 1.12); gl.uniform3f(u.u_glut, 0, 0, 0);
      }
      if (B.murmel.length) murmeln = true;
    }
    if (!murmeln) return;
    // Die Murmeln.
    const u = nimm(bild.prog.murmel);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_auge, cam.auge); gl.uniform3fv(u.u_licht, licht.L); gl.uniformMatrix3fv(u.u_raum, false, cam.R); raumSetzen(u);
    gl.bindVertexArray(bild.netz.kugel.vao);
    for (let k = kA; k <= kB; k += 1) {
      const B = brett(S.W, k);
      if (!bild.br.has(k) || B.k < S.kNaechst || (state.auf.get(k) ?? 0) < 0.5) continue;
      for (const m of B.murmel) for (let i = kern.murmelZahl(m); i >= 0; i -= 1) {
        const y = kern.murmelY(m, t, i); if (!(y === y)) continue;
        const w = -(m.y1 - y) / m.r, c = Math.cos(w), s = Math.sin(w), f = MURMELN[m.f], tauch = Math.max(0, m.y0 + 0.4 - y) * 1.6 + Math.max(0, y - m.y1 + 0.35) * 0.9;
        // Drehung um x.
        rollM[0] = 1; rollM[4] = c; rollM[5] = -s; rollM[7] = s; rollM[8] = c;
        gl.uniformMatrix3fv(u.u_roll, false, rollM); gl.uniform3fv(u.u_farbe, f[0]); gl.uniform3fv(u.u_farbe2, f[1]); gl.uniform4f(u.u_kugel, m.x, y, B.z0 + m.r - tauch, m.r);
        gl.drawElements(gl.TRIANGLES, bild.netz.kugel.n, bild.netz.kugel.typ, 0);
      }
    }
    nimm(bild.prog.welt);
  }
  const WIPPE_W = 0.15;
  bild.lose = [];
  function enableBoden() { gl.enable(gl.STENCIL_TEST); bodenImmer(); }
  function schattenAn(h) { nimm(bild.prog.schatten); const u = prog.u; gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_licht, licht.L); gl.uniform1f(u.u_hoch, h); gl.uniform4f(u.u_f, 0.01, 0.005, 0.02, 0.45); gl.enable(gl.STENCIL_TEST); gl.stencilMask(4); gl.stencilFunc(gl.EQUAL, 1, 5); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
  function schattenAus() { gl.depthMask(true); gl.disable(gl.BLEND); ohneStanze(); nimm(bild.prog.welt); }

  // Wie hoch die Kugel im Bild liegt: auf der Wippe hebt und senkt sie sich mit.
  function bildHoehe(x, y, z) {
    const S = state.S, B = brett(S.W, S.k), w = B.wippe;
    if (w && y > w.y0 - 0.1 && y < w.y1 + 0.1 && Math.abs(x - w.x) < w.w + 0.2 && !S.aus) return z - (y - (w.y0 + w.y1) / 2) * Math.sin((S.wippe.get(B.k)?.n ?? -1) * WIPPE_W);
    return z;
  }
  const lochF = new Float32Array(18), querF = new Float32Array(16);
  function maleKugel() {
    const S = state.S, o = state.kugel, B = brett(S.W, S.k), A = kastenVon(B), R = K.R, z = o.z + R, hz = S.H.h > -1e8 ? S.H.h : B.z0;
    // Ihr Schatten: ein weicher Fleck, dem Licht abgewandt, nur wo Boden ist.
    const h = Math.max(0, z - hz), L = licht.L, sx = o.x - (L[0] / L[2]) * h, sy = o.y - (L[1] / L[2]) * h, weit = 1 + Math.max(0, h - R) * 0.9;
    if (!state.fall) {
      const hb = bildHoehe(o.x, o.y, hz) + 0.02;
      flach(sx, sy, hb, R * 1.7 * weit, R * 1.7 * weit, 0, 0, 0, 0.75 / weit, 0, 0); flach(o.x - L[0] * 0.08, o.y - L[1] * 0.08, hb, R * 0.95, R * 0.95, 0, 0, 0, h > R * 1.5 ? 0 : 0.85, 0, 0);
      for (let k = S.k; k <= S.k + 2; k += 1) { const q = brett(S.W, k); if ((state.auf.get(k) ?? 0) < 0.5) continue; for (const m of q.murmel) for (let i = kern.murmelZahl(m); i >= 0; i -= 1) { const y = kern.murmelY(m, S.t, i); if (y === y) { const f = MURMELN[m.f][1]; flach(m.x - (L[0] / L[2]) * m.r, y - (L[1] / L[2]) * m.r, q.z0 + 0.02, m.r * 1.6, m.r * 1.6, 0, 0, 0, 0.6, 0, 0); flach(m.x - (L[0] / L[2]) * m.r * 1.35, y - (L[1] / L[2]) * m.r * 1.35, q.z0 + 0.022, m.r * 0.8, m.r * 0.8, f[0] * 0.5, f[1] * 0.5, f[2] * 0.5, 0.8, 1, 0); } } for (const e of q.ding) if (!S.genommen.has(e) && e.h < q.z0 + 0.5) flach(e.x + 0.12, e.y - 0.12, e.h + 0.012, 0.34, 0.34, 0, 0, 0, 0.5, 0, 0); }
      gl.enable(gl.STENCIL_TEST); gl.stencilMask(0); gl.stencilFunc(gl.EQUAL, 1, 1); stapelMalen(); ohneStanze();
    }
    const u = nimm(bild.prog.kugel);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform4f(u.u_kugel, o.x, o.y, z, R); gl.uniform3fv(u.u_auge, cam.auge); gl.uniform3fv(u.u_tief, licht.tief); gl.uniformMatrix3fv(u.u_raum, false, cam.R);
    // roll dreht vom Körper in die Welt; der Schattierer braucht den Weg zurück.
    const r = state.roll; rollM[0] = r[0]; rollM[1] = r[3]; rollM[2] = r[6]; rollM[3] = r[1]; rollM[4] = r[4]; rollM[5] = r[7]; rollM[6] = r[2]; rollM[7] = r[5]; rollM[8] = r[8];
    gl.uniformMatrix3fv(u.u_roll, false, rollM); rollM.fill(0); raumSetzen(u);
    const hell = Math.max(licht.L[2], 0.2); gl.uniform3f(u.u_bodenL, licht.oben[0] + licht.licht[0] * hell, licht.oben[1] + licht.licht[1] * hell, licht.oben[2] + licht.licht[2] * hell);
    const lf = farbe(A.leisteF), rf = farbe(A.ring); gl.uniform3f(u.u_leiste, lf[0] * lf[0] * 1.1 * licht.licht[0], lf[1] * lf[1] * 0.85 * licht.licht[1], lf[2] * lf[2] * 0.7 * licht.licht[2]); gl.uniform3f(u.u_ring, rf[0] * rf[0], rf[1] * rf[1], rf[2] * rf[2]);
    gl.uniform4f(u.u_schatten, sx, sy, 0, 0);
    // Leisten links und rechts nur, wo welche sind.
    gl.uniform4f(u.u_wo, S.H.h > -1e8 ? hz : B.z0, B.glatt && A.boden !== STOFF.eis ? STOFF.glas : A.boden, B.wand.some((w) => w.x0 === w.x1 && w.y0 < o.y && w.y1 > o.y) ? 1 : 0, 0);
    lochF.fill(0); querF.fill(0);
    let n = 0, m = 0;
    for (let k = Math.max(-1, S.k - 1); k <= S.k + 1; k += 1) { const q = brett(S.W, k); for (const l of q.loch) if (n < 6 && Math.abs(l.y - o.y) < 2.4) { lochF[n * 3] = l.x; lochF[n * 3 + 1] = l.y; lochF[n * 3 + 2] = l.r; n += 1; } for (const w of q.wand) if (w.art === "quer" && Math.abs(w.y0 - w.y1) < 0.05 && m < 4 && Math.abs(w.y0 - o.y) < 3) { querF[m * 4] = Math.min(w.x0, w.x1); querF[m * 4 + 1] = Math.max(w.x0, w.x1); querF[m * 4 + 2] = w.y0; querF[m * 4 + 3] = 1; m += 1; } }
    gl.uniform3fv(u.u_loch, lochF); gl.uniform4fv(u.u_quer, querF); gl.uniform1i(u.u_stoff, 0);
    gl.bindVertexArray(bild.netz.kugel.vao); gl.drawElements(gl.TRIANGLES, bild.netz.kugel.n, bild.netz.kugel.typ, 0);
  }

  function maleLichter() {
    const S = state.S, o = state.kugel, zeit = state.zeit, breit = view.cssW > view.cssH;
    // Kerzen am Rand: quer sieht man sie, hoch nur ihren Schein.
    if (breit) {
      weltSetzen();
      for (let j = Math.floor((cam.y - 6) / 7); j <= Math.floor((cam.y + 14) / 7); j += 1) for (const s of [-1, 1]) maleDing("kerze", s * 4.15, j * 7 + (s > 0 ? 3.5 : 0), 0.1 + cam.z, 0, 0, 1);
      const f = licht.kerzeF;
      for (let j = Math.floor((cam.y - 6) / 7); j <= Math.floor((cam.y + 14) / 7); j += 1) for (const s of [-1, 1]) { const x = s * 4.15, y = j * 7 + (s > 0 ? 3.5 : 0), z = 1.85 + cam.z, fl = 1 + 0.08 * Math.sin(zeit * 13 + j * 3 + s); sprite(x, y, z, 1.9 * fl, 0, f[0] * 0.1, f[1] * 0.1, f[2] * 0.1, 1, 1, 0); sprite(x, y, z, 0.24 * fl, 0, f[0] * 0.55, f[1] * 0.55, f[2] * 0.6, 1, 1, 6, 1.9); sprite(x, y, z - 0.1, 0.12, 0, 1, 0.9, 0.7, 0.9, 1, 6, 1.6); }
    }
    for (let k = Math.max(0, S.kWeg); k <= S.k + 3; k += 1) {
      const B = brett(S.W, k);
      if (!bild.br.has(k) || (state.auf.get(k) ?? 0) < 0.45 || k < S.kNaechst) continue;
      for (const m of B.magnet) { const x = kern.magnetX(m, S.t), p = 0.75 + 0.25 * Math.sin(zeit * 6); flach(x, m.y, B.z0 + 0.03, m.r, m.r, 0.1, 0.32, 1, 0.55 * p, 1, 5); flach(x, m.y, B.z0 + 0.032, m.r * 0.62, m.r * 0.62, 0.12, 0.4, 1, 0.6 * p, 1, 0); }
      for (const q of B.klappe) { const w = kern.klappeWarnt(q, S.t); if (w > 0) flach((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, B.z0 + 0.05, 1.75, 1.0, 1, 0.16, 0.03, 0.75 * w * (0.55 + 0.45 * Math.sin(w * w * 34)), 1, 0); }
      for (const q of B.feder) flach(q.x, q.y, B.z0 + 0.04, q.b * 1.7, q.t * 2.3, 1, 0.45, 0.08, 0.35 + 0.15 * Math.sin(zeit * 5), 1, 0);
      for (const q of B.ding) if (!S.genommen.has(q)) { const st = q.art === "stern", gz = q.h + (st ? 0.5 : 0.28), a = 0.5 + 0.2 * Math.sin(zeit * 3 + q.y * 2); sprite(q.x, q.y, gz, st ? 0.85 : 0.6, 0, 1, 0.68, 0.22, (st ? 0.55 : 0.36) * a * 1.4, 1, 0); if (st) sprite(q.x, q.y, gz + 0.1, 0.55, zeit * 0.7, 1, 0.9, 0.6, 0.5 * a, 1, 2); }
      // Kurz bevor ein Brett klappt, glühen seine Kanten.
      if (S.warnte.has(k)) { const a = 0.55 + 0.45 * Math.sin(zeit * 24); flach(0, B.y0 + 0.2, B.z0 + 0.06, 3.3, 0.9, 1, 0.13, 0.03, 0.8 * a, 1, 0); }
    }
    // Der Rand, an dem sie taumelt, glüht auf.
    if (state.taumel > 0.02 && state.randWo) { const w = state.randWo, t = state.taumel; if (w.r) flach(w.x, w.y, S.H.h + 0.05, w.r * 1.42, w.r * 1.42, 1, 0.42, 0.1, 1.5 * t, 1, 4); sprite(o.x, o.y, o.z + 0.35, 1.15, 0, 1, 0.5, 0.15, 0.4 * t, 1, 0); }
    // Staub im Licht.
    for (let i = 0; i < (ruhig() ? 6 : 22); i += 1) { const h = (n) => { const q = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return q - Math.floor(q); }, x = (h(1) - 0.5) * view.breite * 1.1 + Math.sin(zeit * 0.3 + i) * 0.5, y = cam.y - 4 + ((h(2) * 17 - cam.y * 0.0 + zeit * (0.1 + h(3) * 0.15) - cam.y) % 17 + 17) % 17, z = 0.6 + h(4) * 2.8 + cam.z; sprite(x, y, z, 0.025 + h(5) * 0.045, 0, licht.fenster[0] * 0.12, licht.fenster[1] * 0.12, licht.fenster[2] * 0.12, 0.5 + 0.5 * Math.sin(zeit * (0.6 + h(6)) + i * 2), 1, 1); }
    for (const t of teile) { if (!t.da) continue; const l = t.l / t.max, a = t.a * Math.min(1, l * 2.2), g2 = t.g * (t.art === 0 ? 1.6 - 0.6 * l : t.art === 2 ? 0.4 + 0.6 * l : 1); sprite(t.x, t.y, t.z, g2, t.w, t.r, t.gr, t.b, a, t.add, t.art); }
    stapelMalen();
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const ziel = { a: 0, b: 0, c: 0 };
  function ortVon(S) { ziel.a = Math.round(S.x * 100); ziel.b = Math.round(S.y * 100); return ziel; }
  function merkeVor(S) { const v = state.vor; v.x = S.x; v.y = S.y; v.z = S.z; }

  // Ein Schritt des Kerns mit allem, was daran hängt.
  function schrittTun(S, x, y) {
    merkeVor(S);
    kern.schritt(S, x, y);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }

  const soll = { x: 0, y: 0 };
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (S.tick % K.EIN === 0) {
        if (state.autopilot) { const n = pilot.steuere(S, state.autopilot); state.probe.x = n.x; state.probe.y = n.y; state.neig.x = n.x / K.STUFEN; state.neig.y = n.y / K.STUFEN; } else { kern.stufen(state.neig.x, state.neig.y, soll); state.probe.x = soll.x; state.probe.y = soll.y; }
      }
      schrittTun(S, state.probe.x, state.probe.y);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) { const o = ortVon(S); o.c = kern.packe(state.probe.x, state.probe.y, false); gegner?.takt(state.punkte, o); }
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 3);
    state.taumel += ((laeuft && S.randAn ? 1 : 0) - state.taumel) * Math.min(1, dt * (S.randAn ? 16 : 6));
    if (S.randAn && S.H.B) { let best = 9; state.randWo = { x: S.x, y: S.y, r: 0 }; for (const l of S.H.B.loch) { const d = Math.hypot(l.x - S.x, l.y - S.y) - l.r; if (d < best && d < 0.4) { best = d; state.randWo = l; } } }
    // Das Bild kippt der Hand nach, mit einem Hauch Gewicht; am Ende federt es zurück.
    const zx = state.endet ? 0 : state.neig.x, zy = state.endet ? 0 : state.neig.y, f = 1 - Math.exp(-dt * (state.endet ? 5 : 24));
    state.bildNeig.x += (zx - state.bildNeig.x) * f; state.bildNeig.y += (zy - state.bildNeig.y) * f;
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) { state.schilder[i].l -= dt; if (state.schilder[i].l <= 0) state.schilder.splice(i, 1); }
    if (state.federWeg) { state.federWeg.t += dt; if (state.federWeg.t > 1.4) state.federWeg = null; }
    aufklappen(dt, false);
    fallTakt(dt);
    teileTakt(dt);
    if (laeuft) klappenHoeren(S);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "spiel" && !state.autopilot) tastenTakt(dt);
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält den letzten
    // Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      ziel.c = kern.packe(state.probe.x, state.probe.y, true);
      gegner?.takt(state.punkte, ziel);
    }
    nebenbei(dt);
    klangTakt(dt);
  }

  // Wo die Kugel im Bild steht: zwischen den beiden letzten Schritten.
  const letzter = { x: 0, y: 0 };
  function orteSetzen(dt) {
    const S = state.S, o = state.kugel, v = state.vor, F = state.fall;
    if (F) { o.x = F.x; o.y = F.y; o.z = F.z; } else {
      const f = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
      o.x = v.x + (S.x - v.x) * f; o.y = v.y + (S.y - v.y) * f; o.z = bildHoehe(o.x, o.y, v.z + (S.z - v.z) * f);
      if (dt !== null) { const dx = o.x - letzter.x, dy = o.y - letzter.y; if (dx * dx + dy * dy < 1) rollenLassen(dx, dy); }
      letzter.x = o.x; letzter.y = o.y;
    }
    kameraStellen(dt);
    state.schirm = bildVon(o.x, o.y, o.z + K.R).y / view.cssH;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    bildDt = dt;
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }
  let bildDt = 0;

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, hoehe: 15, breite: 7, vorn: 3.4, zoom: 1, voraus: 17, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "kgl-platz");
    feld = shell.el("div", "kgl-feld");
    if (!canvas) grafikStarten();
    waage = shell.el("div", "kgl-waage"); waage.append(shell.el("i", "kgl-punkt"));
    feld.append(canvas, hud, waage);
    platz.append(feld);
    return platz;
  }
  // Der Ring unter dem Finger: der Auflagepunkt und wohin er zieht.
  let waage = null, waageAn = false;
  function waageStellen() {
    const an = finger.id !== null && state.phase === "spiel" && !state.endet;
    if (an !== waageAn) { waageAn = an; waage?.classList.toggle("kgl-waage-an", an); }
    if (!an || !waage) return;
    waage.style.transform = `translate(${finger.x0.toFixed(1)}px, ${finger.y0.toFixed(1)}px)`;
    waage.style.setProperty("--weite", `${finger.weite.toFixed(0)}px`);
    waage.firstChild.style.transform = `translate(${(finger.x - finger.x0).toFixed(1)}px, ${(finger.y - finger.y0).toFixed(1)}px)`;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    // Hochkant füllt das Brett die Breite; quer steht es in der Mitte, und
    // links und rechts dreht sich das Uhrwerk im Kerzenlicht.
    const seite = cssW / cssH;
    view.hoehe = Math.max(seite > 1.9 ? 9.6 : 10.4, 6.9 / seite);
    view.breite = view.hoehe * seite;
    view.vorn = view.hoehe * 0.235;
    view.voraus = Math.max(15, view.hoehe * 1.12);
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete)); view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(cssW * dpr), hh = Math.round(cssH * dpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudLeer = false;
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird die Welt mit
  // weniger Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden < 0.2) view.mittel += (sekunden - view.mittel) * 0.08;
    if (view.vorher && view.mittel < view.vorher.mittel * 0.85) view.vorher = null;
    if (sekunden > 0.027) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) {
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) {
        // Kleiner half nichts: Etwas anderes hält die Bilder auf (etwa der
        // Stromsparmodus mit 30 Bildern je Sekunde). Dann lieber scharf.
        neu = view.vorher.guete; view.fest = true;
      } else {
        view.vorher = { guete: view.guete, mittel: view.mittel };
        neu = Math.max(0.42, view.guete - (view.mittel > 0.045 ? 0.25 : 0.15));
        // Was sich eben als zu viel erwies, wird nicht noch einmal versucht.
        view.decke = Math.min(view.decke, view.guete - 0.05);
      }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }
  let hudLeer = false;

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselben Bretter, flach von oben
  // ---------------------------------------------------------------------------
  const FLACH = [["#7a4d2f", "#e9c48c", "#1c0608"], ["#33262b", "#b9765c", "#050817"], ["#8ccdb4", "#d9a648", "#26150a"], ["#a5d8e8", "#e2f7ff", "#04222c"], ["#2a3170", "#e0b05e", "#0c0620"]];
  const kreis = (x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  function maleFlach() {
    const S = state.S, o = state.kugel, W = view.cssW, H = view.cssH, s = Math.min(W / 6.9, H / 11), X = (x) => W / 2 + (x - cam.x * 0.5) * s, Y = (y) => H * 0.7 - (y - cam.y) * s, t = S.t, nx = state.bildNeig.x * 7, ny = -state.bildNeig.y * 7;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.fillStyle = FLACH[brett(S.W, S.k).kasten % 5][2]; g.fillRect(0, 0, W, H);
    const kasten = (q, f, dx = 0, dy = 0) => { g.fillStyle = f; g.fillRect(X(q[0]) + dx, Y(q[3]) + dy, (q[2] - q[0]) * s, (q[3] - q[1]) * s); };
    for (let k = Math.max(-1, S.kNaechst); k <= S.k + 3; k += 1) {
      const B = brett(S.W, k), F = FLACH[B.kasten % 5], a = state.auf.get(k);
      if (a === undefined || a < 0.1) continue;
      const zittert = S.warnte.has(k);
      for (const q of B.boden) if (q[5] !== "wippe") { kasten(q, "rgba(0,0,0,.5)", -nx, -ny + 6); kasten(q, zittert && Math.sin(state.zeit * 24) > 0 ? "#c8462a" : F[0]); }
      if (B.wippe) { const w = B.wippe; kasten([w.x - w.w, w.y0, w.x + w.w, w.y1], (S.wippe.get(k)?.n ?? -1) < 0 ? "#b98a54" : "#d6a868"); }
      for (const l of B.loch) { g.fillStyle = l.magnet ? "#5a8cff" : "#e8b45a"; kreis(X(l.x), Y(l.y), (l.r + 0.07) * s); g.fillStyle = "#050203"; kreis(X(l.x), Y(l.y), l.r * s); }
      for (const m of B.magnet) { g.fillStyle = `rgba(70,130,255,${0.35 + 0.15 * Math.sin(state.zeit * 6)})`; kreis(X(kern.magnetX(m, t)), Y(m.y), m.r * s); }
      for (const q of B.klappe) { const auf = kern.klappeOffen(q, t), w = kern.klappeWarnt(q, t); kasten([q.x0, q.y0, q.x1, q.y1], "#070304"); if (auf < 0.99) kasten([q.x0, q.y0 + (q.y1 - q.y0) * auf, q.x1, q.y1], w > 0 && Math.sin(w * w * 34) > 0 ? "#ff4a22" : "#9aa0ac"); }
      if (B.scheibe) { const q = B.scheibe; g.fillStyle = "#d9a050"; kreis(X(q.x), Y(q.y), q.r * s); for (const l of q.loch) { kern.scheibenLoch(q, l, t, ortL); g.fillStyle = "#050203"; kreis(X(ortL.x), Y(ortL.y), l.r * s); } }
      for (const q of B.feder) kasten([q.x - q.b, q.y - q.t, q.x + q.b, q.y + q.t], "#ff9a2c");
      for (const w of B.wand) { for (const [d, f] of [[1, "rgba(0,0,0,.45)"], [0, F[1]]]) { g.strokeStyle = f; g.lineWidth = K.WAND * 2 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(X(w.x0) - nx * d, Y(w.y0) - ny * d + 3 * d); g.lineTo(X(w.x1) - nx * d, Y(w.y1) - ny * d + 3 * d); g.stroke(); } }
      for (const q of B.ding) if (!S.genommen.has(q)) { g.fillStyle = q.art === "stern" ? "#fff0a0" : "#ffc845"; kreis(X(q.x), Y(q.y), (q.art === "stern" ? 0.26 : 0.2) * s); }
      for (const m of B.murmel) for (let i = kern.murmelZahl(m); i >= 0; i -= 1) { const y = kern.murmelY(m, t, i); if (y === y) { const f = MURMELN[m.f][0]; g.fillStyle = `rgb(${f.map((v) => Math.round(Math.sqrt(v) * 255)).join()})`; kreis(X(m.x), Y(y), m.r * s); } }
      if (B.zeiger) for (let i = 0; i < B.zeiger.n; i += 1) { const q = B.zeiger, w = q.ph + q.w * t + i * TAU / q.n; g.strokeStyle = "#6f97ff"; g.lineWidth = 0.14 * s; g.beginPath(); g.moveTo(X(q.x), Y(q.y)); g.lineTo(X(q.x + Math.cos(w) * q.l), Y(q.y + Math.sin(w) * q.l)); g.stroke(); }
    }
    const r = K.R * s * (state.fall ? Math.max(0.1, 1 + o.z * 0.16) : 1 + Math.max(0, o.z - (S.H.h > -1e8 ? S.H.h : o.z)) * 0.3), x = X(o.x), y = Y(o.y);
    if (!state.fall) { g.fillStyle = "rgba(0,0,0,.45)"; kreis(x - nx, y - ny + 5, r); }
    const v = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); v.addColorStop(0, "#ffffff"); v.addColorStop(0.35, "#b9c0cc"); v.addColorStop(1, "#3d424e"); g.fillStyle = v; kreis(x, y, r);
    for (const p of teile) { if (!p.da) continue; g.globalAlpha = clamp((p.l / p.max) * 2, 0, 1) * p.a; g.fillStyle = `rgb(${Math.min(255, p.r * 255) | 0},${Math.min(255, p.gr * 255) | 0},${Math.min(255, p.b * 255) | 0})`; kreis(X(p.x), Y(p.y) - p.z * s * 0.4, p.g * s * 0.6); }
    g.globalAlpha = 1; flachOrt.X = X; flachOrt.Y = Y;
  }
  const flachOrt = { X: null, Y: null };
  const stelle = { x: 0, y: 0 };
  function schirmVon(x, y, z) { if (bild.ok) { const p = bildVon(x, y, z); stelle.x = p.x; stelle.y = p.y; } else { stelle.x = flachOrt.X(x); stelle.y = flachOrt.Y(y) - z * 14; } return stelle; }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  // Für Neue: bei jedem Element, das sie zum ersten Mal antreffen, ein Wort dazu.
  const HINWEIS = { loecher: "Nicht in die Löcher!", steg: "Ohne Leiste – sachte", klappen: "Rot heisst: Sie geht gleich auf", feder: "Der Bolzen schnellt dich hinüber", scheibe: "Die Scheibe dreht dich mit", wippe: "Sie kippt, sobald du drüben bist", magnet: "Der Magnet zieht", murmeln: "Gegenverkehr!", wege: "Kurz und heikel oder lang und sicher" };
  function hinweisMalen() {
    if (!state.neuling || state.phase !== "spiel" || state.endet) return false;
    const S = state.S;
    let da = false;
    for (let k = S.k; k <= S.k + 1; k += 1) {
      const B = brett(S.W, k), text = B.neu ? HINWEIS[B.art] : "";
      if (!text || S.y > B.y0 + 1.6 || S.y < B.y0 - 7 || (state.auf.get(k) ?? 0) < 0.6) continue;
      const kug = schirmVon(state.kugel.x, state.kugel.y, state.kugel.z + K.R).y, p = schirmVon(0, B.y0 + 0.55, B.z0 + 0.1);
      // Der Kugel macht das Wort Platz.
      const a = clamp((B.y0 + 1.6 - S.y) / 0.8, 0, 1) * clamp((Math.abs(p.y - kug) - 30) / 26, 0, 1);
      if (a <= 0) continue;
      const gr = clamp(view.cssW * 0.042, 13, 21);
      g.globalAlpha = a; g.font = `700 ${gr}px Georgia, "Times New Roman", serif`; g.textAlign = "center"; g.textBaseline = "middle";
      const w = Math.min(view.cssW - 16, g.measureText(text).width + gr * 1.6), h = gr * 1.9;
      g.fillStyle = "rgba(30,14,8,.82)"; g.beginPath(); if (g.roundRect) g.roundRect(p.x - w / 2, p.y - h / 2, w, h, h / 2); else g.rect(p.x - w / 2, p.y - h / 2, w, h); g.fill();
      g.lineWidth = 1.5; g.strokeStyle = "#e2ab58"; g.stroke();
      g.fillStyle = "#ffe9bf"; g.fillText(text, p.x, p.y + 1); g.globalAlpha = 1; da = true;
    }
    return da;
  }
  function zeichnen(dt = bildDt) {
    if (!state.S || !view.pw) return;
    orteSetzen(dt);
    waageStellen();
    // Die anderen Läufe. Wem gerade zugeschaut wird, der ist kein Geist.
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((geist) => { if (geist.ziel) return; state.geister.push(geist); });
    if (bild.ok && gl && !gl.isContextLost()) maleWelt();
    if (!bild.ok) { maleFlach(); hudLeer = false; } else if (!hudLeer) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); hudLeer = true; }
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (hinweisMalen()) hudLeer = false;
    if (state.schilder.length) {
      g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      for (const q of state.schilder) {
        const l = q.l / q.max, p = schirmVon(q.x, q.y, q.z + (1 - l) * 1.5), auf = 1 - l < 0.14 ? (1 - l) / 0.14 : 1, gr = clamp(view.cssW / view.breite * 0.62, 19, 40) * (0.6 + 0.4 * auf) * (1 + 0.25 * Math.sin(auf * Math.PI));
        g.globalAlpha = clamp(l * 3, 0, 1); g.font = `800 ${gr}px Georgia, "Times New Roman", serif`; g.lineWidth = gr * 0.2; g.strokeStyle = "rgba(48,18,4,.85)"; g.strokeText(q.text, p.x, p.y); g.fillStyle = q.gold ? "#ffe08a" : "#ffffff"; g.fillText(q.text, p.x, p.y);
      }
      g.globalAlpha = 1; hudLeer = false;
    }
    if (state.geister.length) {
      const S = state.S;
      window.LernappGeist.namen(g, state.geister.map((o) => { const y = o.b / 100, B = brett(S.W, clamp(kern.brettBei(S.W, Math.max(0, y), S.k), 0, S.W.br.length - 2)), p = schirmVon(o.a / 100, y, B.z0 + 0.9), d = Math.round(y - S.y); return { ...o, sx: p.x, sy: p.y, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" }; }), { breit: view.cssW, hoch: view.cssH });
      hudLeer = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seinen eigenen Brettern: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun legt damit dieselben Bretter, und die
  // Kugel rollt Schritt für Schritt neu – mit genau den Neigungen von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), P = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      // Die Neigung dieses Schritts steht in der Probe am Ende seiner 33 ms.
      const i = S.tick % K.EIN;
      if (i === 0) { const bis = S.tick / K.EIN + 1, o = lauf.ort(Math.min(bis * P, lauf.dauer)); if (o) kern.entpacke(Number(o.c) || 0, state.probe); state.neig.x = state.probe.x / K.STUFEN; state.neig.y = state.probe.y / K.STUFEN; }
      schrittTun(S, state.probe.x, state.probe.y);
      n += 1;
      // Damals war hier Schluss – auch wenn die Kugel hier noch rollt (eine
      // sehr lange Aufzeichnung ist dünner).
      if (!S.aus && i === K.EIN - 1 && state.probe.aus) { kern.sturz(S, "abgrund"); ereignisse(S); }
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald der Finger aufliegt – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.rest = 0;
    state.probe.x = 0; state.probe.y = 0; state.probe.aus = false;
    merkeVor(state.S);
    state.schilder.length = 0;
    state.stoss = 0; state.taumel = 0; state.fall = null; state.federWeg = null; state.kasten = 0;
    state.auf.clear(); klappenStand.clear();
    state.bildNeig.x = 0; state.bildNeig.y = 0;
    state.geister = [];
    leiterNr = 0;
    for (const t of teile) t.da = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    allesLos();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt kgl-prompt", "");
    waageAn = false;
    shell.play.append(promptEl, buildPlatz());
    if (bild.ok) { bretterLeeren(); for (const w of bild.lose) if (w.netz) { weg(w.netz); w.netz = null; } bild.lose.length = 0; }
    view.cssW = 0;
    messen();
    promptSetzen();
    // Beim ersten Mal klappen die Bretter eines nach dem andern aus der Tiefe herauf.
    const auftritt = ersteRunde && !ruhig() && !shell.live && !zuschauer?.lauf;
    ersteRunde = false;
    state.auftritt = auftritt ? 1.15 : 0; cam.tauchT = auftritt ? 2.1 : 0;
    if (auftritt) { state.auf.set(-1, 9); state.auf.set(0, 9); } else aufklappen(0, true);
    letzter.x = state.S.x; letzter.y = state.S.y;
    cam.x = 0; cam.y = state.S.y; cam.z = 0; cam.nah = 0; cam.zoom = 1;
    orteSetzen(null);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Druck.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = `${state.beruehrung ? "Finger auflegen und ziehen" : "Maus drücken und ziehen (oder Pfeiltasten)"}: Das Brett kippt, die Kugel rollt. Bleib in Bewegung – hinter dir klappen die Bretter weg!`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(zielZahl) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || zielZahl <= 1) { zahl.textContent = String(zielZahl); return; }
    const dauer = Math.min(900, 200 + zielZahl * 2), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(zielZahl * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const GRUND = { loch: "In ein Loch gerollt", magnet: "Der Magnet hat sie ins Loch gezogen", klappe: "Durch die Klapptür gefallen", abgrund: "Über den Rand gerollt", brett: "Das Brett klappte unter ihr weg" };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    allesLos();
    const S = state.S, punkte = state.punkte, meter = Math.floor(S.weit);
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + STURZ_MS); gegner?.takt(punkte, { ...ortVon(S), c: kern.packe(state.probe.x, state.probe.y, true) }); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam; darunter, woran es endete,
    // und wie lange es ging.
    const rettung = punkte - meter - S.glocken * K.GLOCKE - S.sterne * K.STERN;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${meter} m weit`, punkte: meter },
        { was: `${S.glocken} Glöckchen`, mal: `× ${K.GLOCKE}`, punkte: S.glocken * K.GLOCKE },
        { was: `${S.sterne} ${S.sterne === 1 ? "Stern" : "Sterne"}`, mal: `× ${K.STERN}`, punkte: S.sterne * K.STERN },
        { was: `${rettung / K.RETTUNG} Mal am Rand gerettet`, mal: `× ${K.RETTUNG}`, punkte: rettung },
      ].filter((z, i) => !i || z.punkte > 0),
      detail: [GRUND[state.grund] || "", KASTEN[brett(S.W, S.k).kasten % 5].name, `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Kugellabyrinth",
    area: "geschwindigkeit",
    accent: "#C98A3A",
    accentDark: "#7a4a18",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "marbleMaze", fassung: "k1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "marbleMaze", host, art: "tempo", fassung: "k1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus: aufsetzen irgendwo, ziehen kippt.
  const imFeld = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // Ein zweiter Finger übernimmt, wenn der erste liegen blieb.
    try { host.setPointerCapture?.(event.pointerId); } catch { /* der Finger ist schon wieder weg */ }
    aufsetzen(event.pointerId, ...imFeld(event));
  });
  window.addEventListener("pointermove", (event) => { if (finger.id === event.pointerId) ziehen(event.pointerId, ...imFeld(event)); });
  window.addEventListener("pointerup", (event) => abheben(event.pointerId));
  window.addEventListener("pointercancel", (event) => abheben(event.pointerId));
  window.addEventListener("blur", allesLos);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const TASTE = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", ArrowUp: "o", w: "o", W: "o", ArrowDown: "u", s: "u", S: "u" };
  document.addEventListener("keydown", (event) => {
    const n = TASTE[event.key];
    if (!n && event.key !== " ") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (n) tasten[n] = true;
    if (state.phase === "bereit" && !event.repeat && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => { const n = TASTE[event.key]; if (n) tasten[n] = false; });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Bretter als Text: die ersten n – für die Prüfung «dieselben Bretter».
  function kursText(n = 24) {
    const W = state.S.W, r = (v) => Math.round(v * 100);
    kern.weltBis(W, n);
    return W.br.slice(1, n + 1).map((B) => `${B.k} ${B.art} ${r(B.L)} ${B.loch.map((l) => `${r(l.x)}/${r(l.y - B.y0)}`).join(" ")} ${B.ding.map((d) => `${d.art[0]}${r(d.x)}/${r(d.y - B.y0)}`).join(" ")}`.trim()).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKugellabyrinth = {
    K, KASTEN, kern, state, view, bild, cam, finger, takt, zeichnen, losGehts, kursText, pilot, aufsetzen, ziehen, abheben, allesLos, bildVon,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; view.cssW = 0; messen(); },
  };
})();
