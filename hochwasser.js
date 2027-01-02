/*
 * hochwasser.js – Hochwasser
 * ---------------------------------------------------------------------------
 * Zuerst bauen, dann zuschauen. Der Bergbach fliesst noch ruhig, Erde hat es
 * genug, nur die Uhr läuft: Wer zieht, schüttet einen Wall, wer den Finger
 * liegen lässt, macht ihn breit, hoch und fest. Um jedes Haus liegt ein Garten,
 * dort wird nicht gebaut. Ist die Zeit um oder tippt man auf den Timer («Ich
 * bin bereit»), schiesst die Flut ins Tal, und niemand greift mehr ein. Das
 * Wasser fliesst wirklich: Es staut sich, sucht die Lücke, läuft über und
 * reisst eine Bresche. Punkte geben die Mühlräder: Langsam zählt eine
 * Umdrehung einfach, schnell doppelt, in vollem Tempo fünffach. Aus ist es,
 * wenn das erste Haus vollläuft.
 *
 * Dann zieht Nebel über das Tal, und ein neues liegt da. In den ersten drei
 * geht es nur ums schöne Bauen, mit viel Zeit. Danach bringt jedes etwas Neues:
 * ein zweiter Bach, Baumstämme, die Dämme rammen, Kühe, die im Bach stehen, wo
 * der Damm hingehört, eine Insel, Quellen aus dem Hang – dann gemischt, mit mehr
 * Wasser und weniger Zeit.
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
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    // Ein fester Zufall je Ort, 0 bis 1
    function ortZufall(x, y, s) { let t = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1); t = Math.imul(t ^ (t >>> 15), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }
    // Sanftes Auf und Ab des Bodens (Gitterrauschen), 0 bis 1
    function huegel(x, y, s) {
      const i = Math.floor(x), j = Math.floor(y), u = weich(x - i), v = weich(y - j);
      return lerp(lerp(ortZufall(i, j, s), ortZufall(i + 1, j, s), u), lerp(ortZufall(i, j + 1, s), ortZufall(i + 1, j + 1, s), u), v);
    }

    // B: Zellen quer, L: Zeilen je Tal. Gerechnet werden MO Zeilen darüber und MU darunter mit;
    // die Zeilen liegen in einem Ring von RI.
    const B = 48, L = 76, RI = 128, RM = RI - 1, MO = 10, MU = 14, N = MO + L + MU;
    // Ein Tal nach dem anderen: bauen, die Flut ansehen, sie läuft ab, und unter dem Nebel entsteht das nächste.
    const BAU = 0, FLUT = 1, EBBE = 2, WECHSEL = 3;
    const K = {
      TAKT_MS, EIN, B, L, RI, MO, MU, TEIL: 4, BAU, FLUT, EBBE, WECHSEL,
      // Zuerst schauen: So lange steht die Uhr in jedem Tal höchstens still. Die erste Erde setzt sie sofort in Gang
      PLAN_S: 10,
      // Sekunden zum Bauen, je Tal: in den ersten drei reichlich, dann knapper
      BAU_S: [20, 20, 20, 15, 15, 15, 12, 12, 12, 10], FLUT_S: 10, STURZ_S: 2.6, EBBE_S: 1.7, WECHSEL_S: 1.3,
      // Wasser: Gefälle je Zeile, Schub, Reibung, höchstes Tempo (Zellen je Teilschritt), Versickern; der Bach bei gutem Wetter
      GEFAELLE: 0.07, SCHUB: 0.055, REIB: 0.02, REIB2: 0.0035, VMAX: 0.235, SICKERN: 0.00012, TEILE: 2, RUHE: 28,
      // Damm: Krone über der Wiese, Halbmesser, und bis wohin er oben flach ist
      KRONE: 1.0, DAMM_R: 2.9, DAMM_K: 1.45,
      // Nachdruck: Ruht die Hand oder zieht sie langsamer als RUHIG (Zellen je Schritt), wird der Damm breiter; nach DRUCK_S
      // Sekunden ist er am breitesten. Was liegt, stampft sie fest: nach STAMPF_S Sekunden unter der Hand ganz, und fester
      // heisst auch höher
      DRUCK_S: 0.35, RUHIG: 0.3, BREITER: 3.2, HOEHER: 0.45, STAMPF_S: 0.25, WEGE: 40,
      // Der Garten um ein Haus: Dort wird nicht gebaut
      GARTEN_X: 6.1, GARTEN_Y: 5.3,
      // Ein Rad dreht am schnellsten bei SATT Wasser je Sekunde, mitten im Bach bei SATT_STROM, und je Tal braucht es etwas mehr.
      // Ab GANG2 und GANG3 (Teil des vollen Laufs) zählt jede Umdrehung mehr: GANG_MAL
      BORD: 0.45, EIMER: 0.2, TUER: 0.08, SATT: 74, SATT_STROM: 84, SATT_K: 0.06, GANG2: 0.45, GANG3: 0.75, GANG_MAL: [0, 1, 2, 5], KUH_R: 2.7,
    };

    // -----------------------------------------------------------------------
    // Die Täler, jedes aus der Saat. Höhen sind ohne das Gefälle angegeben, 0 ist die Wiese.
    // -----------------------------------------------------------------------
    const torX = (W, k) => 24 + (ortZufall(k, 77, W.saat) * 2 - 1) * 4;
    function kurve(p) { // glatte Linie durch die Punkte, alle halbe Zelle ein Punkt: [x, y, halbe Breite, Tiefe]
      const l = [];
      for (let i = 0; i < p.length - 1; i += 1) {
        const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.ceil(laenge(c[0] - b[0], c[1] - b[1]) * 2));
        for (let j = 0; j < n; j += 1) { const t = j / n, t2 = t * t, t3 = t2 * t, q = []; for (let e = 0; e < 4; e += 1) q.push(0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3)); l.push(q); }
      }
      l.push(p[p.length - 1].slice()); return l;
    }
    const bachX = (A, y) => { const r = clamp(y - A.y, 0, L - 0.001) / L * A.biege.length, i = Math.floor(r), a = A.biege[i], b = i + 1 < A.biege.length ? A.biege[i + 1] : A.ziel; return lerp(a, b, weich(r - i)); };
    // Was in welchem Tal steht. Drei Täler lang geht es nur ums schöne Bauen, dann bringt jedes etwas Neues, danach mischt es sich.
    // tal: Räder und Häuser an einem Bach · seitenbach: von der Seite kommt ein zweiter · insel: der Bach teilt sich um ein Haus.
    const T0 = (art, rad, haus, stamm = 0, quelle = 0, kuh = 0) => ({ art, rad, haus, stamm, quelle, kuh });
    const TAL = [
      T0("tal", 2, 1), T0("tal", 2, 2), T0("tal", 3, 1),
      T0("seitenbach", 2, 2), T0("tal", 3, 2, 2), T0("tal", 2, 2, 0, 0, 1), T0("insel", 3, 1), T0("tal", 3, 2, 0, 1),
      T0("seitenbach", 2, 2, 3, 1, 1), T0("insel", 3, 1, 3, 0, 1), T0("tal", 3, 2, 3, 2, 1), T0("tal", 2, 3, 4, 2, 2),
    ];
    const plan = (k) => TAL[k < TAL.length ? Math.max(0, k) : 8 + ((k - 8) % 4)];
    // Wie viel Wasser die Flut bringt, und wie lange man bauen darf
    const spitze = (k) => 112 + 6 * Math.min(k, 2) + 18 * Math.max(0, k - 2) + 12 * Math.max(0, k - 5), bauzeit = (k) => K.BAU_S[clamp(k, 0, K.BAU_S.length - 1)];
    // Was für Häuser in welcher Gegend stehen (Gegend = Tal modulo 5)
    const HAEUSER = [["kaeserei", "alphuette"], ["baeckerei", "schule", "post"], ["forsthaus", "jagd"], ["skihuette", "hotel"], ["krone", "feuerwehr", "hallenbad"]];
    function abschnitt(W, k) {
      if (W.stuecke.has(k)) return W.stuecke.get(k);
      const z = wuerfel((W.saat ^ Math.imul(k + 11, 0x9e3779b1)) >>> 0), A = { k, y: k * L, biege: [torX(W, k)], ziel: torX(W, k + 1), dinge: [], quellen: [], kuehe: [], arm: null, dreh: z() < 0.5 ? 1 : -1, art: k < 0 ? "" : plan(k).art }, T = plan(k), d = A.dreh;
      if (A.art === "insel") A.biege.push(24 - d * (6.5 + z()), 24 - d * (8.6 + z() * 0.8), 24 - d * (1 + z())); else for (let i = 0; i < 3; i += 1) A.biege.push(24 + (z() * 2 - 1) * 4.5);
      if (k >= 0) {
        const mx = (y) => bachX(A, y), namen = HAEUSER[k % 5], ab = Math.floor(z() * namen.length), da = []; let hn = 0;
        // Ein Rad oder Haus am Bach: Ein Mühlkanal oder Hohlweg führt hin und wieder zurück.
        const amBach = (art, s, sy) => {
          const fy = sy - 8.5, ry = sy + 7, rad = art === "rad", sx = 24 + s * (rad ? 11 : 13.5), SCH = rad ? 0.4 : 0.6, t = rad ? 0.96 : 0.74, w = rad ? 2.9 : 2.4;
          da.push({ art, s, x: sx, y: sy, fy, ry, pfad: kurve([[mx(fy), fy, 2.4, 0.8], [mx(fy + 1.5) + s * 4.6, fy + 1.6, w, SCH], [lerp(mx(fy + 4), sx, 0.74), fy + 4, w, t * 0.9], [sx, sy - 1, w, t], [sx - s * 0.8, sy + 3, w, t], [lerp(mx(ry - 2), sx, 0.55), ry - 1.2, w, t], [mx(ry), ry + 2.2, 2.2, 0.85]]),
            // Wo ein Damm hilft: quer über den Bach unter der Gabel, vor dem Abzweig, und dort, wo es von unten zurückdrückt
            quer: [mx(fy + 3) - s * 6.2, fy + 2.6, mx(fy + 6) + s * 4.6, fy + 7], vor: [mx(fy) + s * 5.4, fy - 2.8, mx(fy + 3) + s * 5, fy + 5.8], unten: [mx(ry - 2) + s * 5.2, ry - 3.6, mx(ry + 4) + s * 5, ry + 4.4] });
        };
        if (A.art === "insel") {
          // Der zweite Arm holt auf der Seite d aus; in jedem Arm steht ein Rad mitten im Wasser, dazwischen das Haus.
          const y = A.y, hy = y + 36, ax = 24 + d * 12.4;
          A.arm = kurve([[mx(y + 9), y + 9, 2.6, 0.85], [24 + d * 2.6, y + 15, 3.1, 0.96], [24 + d * 9.8, y + 23, 3.2, 1], [ax, y + 33, 3.1, 1], [ax - d * 0.6, y + 43, 3.1, 1], [24 + d * 6.6, y + 52, 3.1, 1], [mx(y + 60), y + 60, 2.6, 0.95]]);
          const hx = (mx(hy) + ax) / 2 - d * 1.2, strom = { art: "rad", strom: true, pfad: [] };
          da.push({ ...strom, s: d, x: ax, y: y + 36.5, quer: [mx(y + 21) - d * 5, y + 20, mx(y + 21) + d * 5, y + 22] }, { ...strom, s: -d, x: mx(y + 38.5), y: y + 38.5, quer: [24 + d * 8, y + 17, 24 + d * 6, y + 27] });
          da.push({ art: "haus", s: d, insel: true, x: hx, y: hy + 0.6, fy: y + 23, ry: y + 47, pfad: kurve([[mx(y + 24), y + 24, 2.2, 0.8], [lerp(mx(y + 27), hx, 0.5), y + 27.5, 2.4, 0.62], [hx + d * 0.6, y + 33, 2.4, 0.72], [hx + d * 1.6, y + 38, 2.4, 0.72], [lerp(hx, ax, 0.55), y + 42.5, 2.4, 0.7], [ax - d * 0.6, y + 46, 2.2, 0.85]]),
            vor: [hx - d * 5, y + 25, hx + d * 4, y + 27.5], unten: [hx - d * 2, y + 44.5, hx + d * 6.5, y + 41.5] });
          amBach(T.rad > 2 ? "rad" : "haus", -d, y + 62.3);
        } else {
          const plaetze = []; for (let j = 0; j < 5; j += 1) plaetze.push({ s: j % 2 ? -d : d, y: A.y + 16.5 + j * 11.4 + (z() * 2 - 1) * 0.8 });
          if (k === 0) { amBach("rad", plaetze[0].s, plaetze[0].y); amBach("haus", plaetze[1].s, plaetze[1].y); amBach("rad", plaetze[3].s, plaetze[3].y); }
          else {
            if (A.art === "seitenbach") { const [p] = plaetze.splice(1 + Math.floor(z() * 2), 1), s = p.s; A.quellen.push({ x: 24 + s * 22.5, y: p.y - 6, s, D: -1, ruhe: 6, menge: 15 + k * 3, seite: true, pfad: kurve([[24 + s * 23.4, p.y - 7, 2.2, 0.55], [24 + s * 19.5, p.y - 4.6, 2.3, 0.7], [24 + s * 15, p.y, 2.4, 0.78], [24 + s * 9.5, p.y + 3.4, 2.5, 0.8], [mx(p.y + 7.5), p.y + 8, 2.5, 0.9]]) }); }
            const nimm = () => plaetze.splice(Math.floor(z() * plaetze.length), 1)[0], wahl = []; for (let i = 0; i < T.rad + T.haus; i += 1) wahl.push([nimm(), i < T.rad ? "rad" : "haus"]);
            wahl.sort((p, q) => p[0].y - q[0].y); for (const [p, art] of wahl) amBach(art, p.s, p.y);
          }
        }
        // Kühe stehen dort im Bach, wo der Damm am besten läge. Auf eine Kuh schüttet man nichts, also muss er weiter unten hin.
        const trinkt = da.filter((D) => D.art === "rad" && !D.strom && D.y - A.y > 22);
        for (let i = 0; i < T.kuh && trinkt.length; i += 1) { const [D] = trinkt.splice(Math.floor(z() * trinkt.length), 1), y = D.fy + 3.4, s = D.s; A.kuehe.push({ x: mx(y), y, s: -s, art: Math.floor(z() * 3) }); D.quer = [mx(D.fy + 8) - s * 6.2, D.fy + 8, mx(D.fy + 9.4) + s * 4.6, D.fy + 9.4]; }
        // Das stärkere Rad: ab dem zweiten Tal ein Sägewerk (zählt doppelt), ab dem vierten ein Kraftwerk (dreifach)
        const raeder = da.filter((D) => D.art === "rad"), stark = k >= 1 ? raeder[Math.floor(z() * raeder.length)] : null;
        for (const D of da) { const rad = D.art === "rad", wert = !rad ? 0 : D !== stark ? 1 : k >= 3 ? 3 : 2; A.dinge.push({ ...D, wert, k, nr: A.dinge.length, name: rad ? ["muehle", "muehle", "saege", "kraftwerk"][wert] : namen[(ab + hn++) % namen.length] }); }
        // Quellen: Rinnen, die aus dem Hang zu einem der Häuser oder Räder führen. Bei gutem Wetter sind sie nur feucht.
        const ziele = A.dinge.filter((D) => !D.insel && D.y - A.y > 24 && !A.quellen.some((Q) => Q.s === D.s && D.y - Q.y < 24 && D.y > Q.y));
        for (let i = 0; i < T.quelle && ziele.length; i += 1) {
          const D = ziele.splice(Math.floor(z() * ziele.length), 1)[0], s = D.s, x = 24 + s * 21.5, y = D.y - 11.5;
          A.quellen.push({ x, y, s, D: D.nr, ruhe: 0, menge: D.art === "rad" ? 20 + k : 11 + k * 0.6, seite: false, pfad: kurve([[x, y, 1.9, 0.5], [24 + s * 19.5, y + 3.2, 2, 0.6], [D.x + s * 2.4, D.y - 4.6, 2.1, 0.7], [D.x, D.y - 1, 2.2, D.art === "rad" ? 0.85 : 0.68]]) });
        }
      }
      W.stuecke.set(k, A); return A;
    }
    // Der Boden eines Stücks, m Punkte je Zelle: 1 für den Kern. Das Bild braucht es feiner, breiter als die Welt (um rand
    // Zellen) und nur ein paar Zeilen (von bis unter bis, in Zellen). stoff: 1 Hohlweg zu einem Haus, 2 Mühlkanal, 3 Bach und Nebenarm, 4 Rinne.
    function boden(W, k, m, rand = 0, von = 0, bis = L, stoff = null) {
      const A = abschnitt(W, k), w = (B + 2 * rand) * m, h = Math.round((bis - von) * m), b = new Float64Array(w * h), y0 = k * L + von, x0 = -rand, nah = (y) => y > y0 - 6 && y < y0 + h / m + 6;
      const mitten = new Float64Array(h); for (let j = 0; j < h; j += 1) mitten[j] = bachX(A, clamp(y0 + (j + 0.5) / m, k * L, (k + 1) * L));
      for (let j = 0; j < h; j += 1) {
        const y = y0 + (j + 0.5) / m, r = y - k * L, mx = mitten[j], eng = weich(Math.min(r, L - r) / 11), breit = lerp(9.5, 23.2, eng);
        for (let i = 0; i < w; i += 1) {
          const x = x0 + (i + 0.5) / m, a = Math.abs(x - lerp(mx, 24, eng)) + (huegel(x * 0.35, y * 0.35, W.saat + 5) - 0.5) * 2.6, hang = Math.max(0, (a - breit) / 2.6);
          b[j * w + i] = (huegel(x * 0.16, y * 0.16, W.saat + 1) - 0.5) * 0.34 + (huegel(x * 0.5, y * 0.5, W.saat + 2) - 0.5) * 0.12 + Math.min(20, Math.abs(x - mx)) * 0.016 + Math.min(2.6, hang * hang * 0.9 + hang * 0.5);
        }
      }
      const fenster = (px, py, R) => [Math.max(0, Math.floor((px - R - x0) * m)), Math.min(w - 1, Math.ceil((px + R - x0) * m)), Math.max(0, Math.floor((py - y0 - R) * m)), Math.min(h - 1, Math.ceil((py - y0 + R) * m))];
      const graben = (px, py, r, tief, rund, was) => {
        const [i0, i1, j0, j1] = fenster(px, py, r * 1.25);
        for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) { const dx = x0 + (i + 0.5) / m - px, dy = y0 + (j + 0.5) / m - py, t = (dx * dx + dy * dy) / (r * r); if (t < 1.5) { const v = -tief + (tief + 0.1) * (rund ? t * t : t); if (v < b[j * w + i]) { b[j * w + i] = v; if (stoff) stoff[j * w + i] = was; } } }
      };
      // Mühlkanäle haben gemauerte Borde: Erst wenn sie randvoll sind, läuft es auf die Wiese.
      const bord = (px, py, r) => {
        const R = r + 1.7, [i0, i1, j0, j1] = fenster(px, py, R);
        for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) { const dx = x0 + (i + 0.5) / m - px, dy = y0 + (j + 0.5) / m - py, e = Math.sqrt(dx * dx + dy * dy); if (e < R) { const v = K.BORD * weich((R - e) / 0.9); if (v > b[j * w + i]) b[j * w + i] = v; } }
      };
      for (const D of A.dinge) if (D.art === "rad" && !D.strom && nah(D.y)) D.pfad.forEach(([px, py, r], i) => { if (i > 11 && i < D.pfad.length - 9) bord(px, py, r); });
      // Das Bachbett
      for (let j = 0; j < h; j += 1) { const y = y0 + (j + 0.5) / m, mx = mitten[j]; for (let i = Math.max(0, Math.floor((mx - 4.3 - x0) * m)); i <= Math.min(w - 1, (mx + 4.3 - x0) * m); i += 1) { const x = x0 + (i + 0.5) / m, q = (x - mx) / 3.5, t = q * q, v = -1.05 + 1.05 * t + (huegel(x * 0.8, y * 0.8, W.saat + 3) - 0.5) * 0.1; if (t < 1.45 && v < b[j * w + i]) { b[j * w + i] = v; if (stoff) stoff[j * w + i] = 3; } } }
      if (A.arm) for (const [px, py, r, t] of A.arm) if (nah(py)) graben(px, py, r, t, false, 3);
      for (const D of A.dinge) { if (!nah(D.y - 6) && !nah(D.y) && !nah(D.y + 6)) continue; for (const [px, py, r, t] of D.pfad) graben(px, py, r, t, false, D.art === "haus" ? 1 : 2); if (D.art === "haus") graben(D.x + D.s * (D.insel ? 0 : 0.5), D.y, D.insel ? 5 : 6.4, 0.55, true, 1); }
      for (const Q of A.quellen) for (const [px, py, r, t] of Q.pfad) graben(px, py, r, t, false, Q.seite ? 3 : 4);
      return b;
    }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0, stuecke: new Map(), boeden: new Map() }; }
    function bodenVon(W, k) { let b = W.boeden.get(k); if (!b) { b = boden(W, k, 1); W.boeden.set(k, b); } return b; }

    // Wo ein Haus steht, und der Garten darum samt der Zufahrt zum Hang: Dort ist kein Damm erlaubt. Um ein Rad bleibt auch etwas Platz.
    const hausOrt = (D) => [D.art === "haus" ? D.x + D.s * (D.insel ? 0 : 1.2) : D.x + D.s * 5.6, D.art === "haus" ? D.y - 0.6 : D.y - 0.5];
    function imGarten(D, x, y) {
      const [hx, hy] = hausOrt(D), dx = x - hx - 0.5, dy = y - hy - 0.5; if (D.art === "rad") return laenge(x - D.x, y - D.y) < 2.6;
      const e = dx / (D.insel ? 5.2 : K.GARTEN_X), f = dy / K.GARTEN_Y; return e * e + f * f < 1 || (!D.insel && dx * D.s > 0 && dy > 1.2 && dy < 4.2);
    }
    // Eine Zeile des Tals in den Ring legen
    function zeileAnlegen(S, y) {
      const k = Math.floor(y / L), q = bodenVon(S.W, k), a = (y - k * L) * B, o = (y & RM) * B;
      for (let x = 0; x < B; x += 1) { const i = o + x; S.b[i] = S.g[i] = q[a + x]; S.e[i] = S.n[i] = S.dicht[i] = S.d[i] = S.u[i] = S.v[i] = S.fu[i] = S.fv[i] = S.fest[i] = S.zone[i] = 0; }
      S.nz[y & RM] = 0;
      for (const C of S.kuehe) for (let x = 0; x < B; x += 1) if (laenge(x + 0.5 - C.x, y + 0.5 - C.y) < K.KUH_R) S.zone[o + x] = 2;
      for (const D of S.dinge) { if (D.y - y < 9 && y - D.y < 9) for (let x = 0; x < B; x += 1) if (imGarten(D, x + 0.5, y + 0.5)) S.zone[o + x] = 1; for (const [cx, cy] of D.platz) if (cy === y) { const i = o + cx; S.fest[i] = 1; S.g[i] = S.b[i] = D.art === "haus" ? 2.5 : 1.2; } }
    }
    function dingeAnlegen(S, k) {
      for (const D of abschnitt(S.W, k).dinge) {
        const platz = [], [hx, hy] = hausOrt(D); for (let y = Math.round(hy) - 2; y <= Math.round(hy) + 2; y += 1) for (let x = Math.round(hx) - 3; x <= Math.round(hx) + 3; x += 1) if (x >= 0 && x < B) platz.push([x, y]);
        S.dinge.push({ ...D, hx, hy, platz, voll: 0, tief: 0, fluss: 0, lauf: 0, dreh: 0, runden: 0, gang: 0, ertrag: 0 });
      }
      for (const Q of abschnitt(S.W, k).quellen) S.quellen.push({ ...Q, k, nass: Q.seite ? 0 : 1, offen: 0 });
      for (const C of abschnitt(S.W, k).kuehe) S.kuehe.push({ ...C, k });
    }
    // Ein Tal einrichten, mit ruhigem Bach. Bis er fliesst, wie er soll, rechnet einlaufen noch ein wenig.
    function tal(S, k) {
      Object.assign(S, { k, t: 0, plan: K.PLAN_S, cam: k * L, y0: k * L - MO, y1: k * L - MO + N, dinge: [], quellen: [], kuehe: [], staemme: [], naechster: 0, wege: [], hc: 0, gab: 0, druck: 0, dreht: 0, talPunkte: 0, zu: 0 });
      dingeAnlegen(S, k); dingeAnlegen(S, k + 1);
      for (let y = S.y0; y < S.y1; y += 1) { zeileAnlegen(S, y); const A = abschnitt(S.W, Math.floor(y / L)), m = Math.round(bachX(A, y + 0.5) - 0.5), o = (y & RM) * B; for (let x = m - 4; x <= m + 4; x += 1) { const w = -0.45 - S.b[o + x]; if (w > 0) { S.d[o + x] = w; S.v[o + x] = 0.16; S.nz[y & RM] = 1; } } }
    }
    const einlaufen = (S, n) => { for (let i = 0; i < n; i += 1) { zufluss(S); wasser(S); } };
    function neuerLauf(W, ab = 0) {
      const f = () => new Float64Array(B * RI);
      const S = {
        W, z: wuerfel(W.saat ^ 0x5bd1e995), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], phase: BAU,
        // b Boden, e Erde darauf, g beides, d Wasser, u und v Tempo nach rechts und nach unten, n wie durchnässt die Erde ist,
        // dicht wie festgestampft, fest: hier steht ein Haus, zone: hier wird nicht gebaut
        b: f(), e: f(), g: f(), d: f(), u: f(), v: f(), fu: f(), fv: f(), n: f(), dicht: f(), fest: new Uint8Array(B * RI), zone: new Uint8Array(B * RI), nz: new Uint8Array(RI),
        hx: 0, hy: 0, zurueck: 0, garten: 0, geschuettet: 0, umdrehungen: 0, je: [0, 0, 0, 0], opfer: null, // je: Punkte aus jedem Gang
      };
      tal(S, ab); einlaufen(S, 300); return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Wie stark die Flut gerade ist, 0 bis 1: Sie ist sofort da, steigt noch ein wenig, und am Schluss lässt sie nach.
    const flut = (S) => (S.phase === FLUT ? weich(S.t / 0.35) * (0.84 + 0.16 * weich((S.t - 1.5) / 4)) * (1 - 0.5 * weich((S.t - K.FLUT_S + 1.5) / 1.5)) : S.phase === EBBE ? 0.5 * (1 - weich(S.t / 1.2)) : 0);
    // Wie viel Wasser je Sekunde kommt
    const menge = (S) => lerp(K.RUHE, spitze(S.k), flut(S));
    function zufluss(S) {
      const k = S.k, y = k * L - 7, A = abschnitt(S.W, k - 1), m = Math.round(bachX(A, y) - 0.5), q = menge(S) * DT / K.TEILE / 9; S.zu = q * 9;
      for (let j = 0; j < 3; j += 1) { const o = ((y + j) & RM) * B; for (let x = m - 1; x <= m + 1; x += 1) S.d[o + x] += q; S.nz[(y + j) & RM] = 1; }
      for (const Q of S.quellen) if (Q.k === k) { Q.offen = flut(S); const n = lerp(Q.ruhe, Q.menge, Q.offen); if (n <= 0) continue; const p = Q.pfad[3], o = (Math.floor(p[1]) & RM) * B, x = clamp(Math.floor(p[0]), 1, B - 2), w = n * DT / K.TEILE / 3; for (let a = -1; a <= 1; a += 1) S.d[o + x + a] += w; S.nz[Math.floor(p[1]) & RM] = 1; }
    }
    // Ein Teilschritt Wasser: Zwischen zwei Zellen fliesst es nach dem Unterschied der Spiegel, mit Schwung und Reibung.
    function wasser(S) {
      const { g, d, u, v, fu, fv, nz } = S, s = K.GEFAELLE, k = K.SCHUB, r1 = 1 + K.REIB, r2 = K.REIB2, M = K.VMAX, weg = K.SICKERN; let fo = -1;
      for (let y = S.y0; y < S.y1; y += 1) {
        const o = (y & RM) * B, n = ((y + 1) & RM) * B, unten = y === S.y1 - 1, hier = nz[y & RM], da = unten ? 0 : nz[(y + 1) & RM];
        if (!hier && !da && (fo < 0 || !nz[(y - 1) & RM])) { if (fo >= 0) { for (let x = 0; x < B; x += 1) { fu[o + x] = fv[o + x] = u[o + x] = v[o + x] = 0; } } fo = o; continue; }
        for (let x = 0; x < B; x += 1) {
          const i = o + x, di = d[i], gi = g[i], hi = gi + di;
          if (x < B - 1) {
            const dj = d[i + 1];
            if (di > 0 || dj > 0) { const gj = g[i + 1], hj = gj + dj, hf = (hi > hj ? hi : hj) - (gi > gj ? gi : gj); if (hf > 0.0005) { let w = (u[i] + k * (hi - hj)) / (r1 + r2 / (hf + 0.02)); w = w > M ? M : w < -M ? -M : w; const q = w > 0 ? di : dj; u[i] = w; fu[i] = w * (hf < q ? hf : q); } else u[i] = fu[i] = 0; } else u[i] = fu[i] = 0;
          }
          if (unten) { v[i] = M; fv[i] = M * di; } else {
            const j = n + x, dj = d[j];
            if (di > 0 || dj > 0) { const gj = g[j], hj = gj + dj - s, hf = (hi > hj ? hi : hj) - (gi > gj - s ? gi : gj - s); if (hf > 0.0005) { let w = (v[i] + k * (hi - hj)) / (r1 + r2 / (hf + 0.02)); w = w > M ? M : w < -M ? -M : w; const q = w > 0 ? di : dj; v[i] = w; fv[i] = w * (hf < q ? hf : q); } else v[i] = fv[i] = 0; } else v[i] = fv[i] = 0;
          }
        }
        let da2 = 0;
        for (let x = 0; x < B; x += 1) { const i = o + x; let q = d[i] - fu[i] - fv[i] - weg; if (x > 0) q += fu[i - 1]; if (fo >= 0) q += fv[fo + x]; if (q > 0) { d[i] = q; da2 = 1; } else d[i] = 0; }
        nz[y & RM] = da2; fo = o;
      }
    }

    // Die Hand schüttet: ein Wall von Ort zu Ort, sofort und ohne Lücke. Je mehr Nachdruck, desto breiter; je länger die
    // Hand darauf liegt, desto fester und höher. In die Gärten fällt nichts, und solange sie über einer Kuh ist, gar nichts. Wie viel Erde fiel, kommt zurück.
    function schuetten(S, x0, y0, x1, y1) {
      const lang = laenge(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(lang / 0.5)), D = S.druck, R = K.DAMM_R + K.BREITER * D, kern0 = K.DAMM_K + K.BREITER * 0.85 * D, stampf = DT / K.STAMPF_S / n, oben = S.k * L + 1, unter = (S.k + 1) * L - 1; let gab = 0;
      for (let p = 1; p <= n; p += 1) {
        const px = lerp(x0, x1, p / n), py = lerp(y0, y1, p / n), a = Math.max(oben, Math.floor(py - R)), b = Math.min(unter, Math.ceil(py + R)), l = Math.max(0, Math.floor(px - R)), r = Math.min(B - 1, Math.ceil(px + R));
        if (py >= S.y0 && py < S.y1 && S.zone[(Math.floor(py) & RM) * B + clamp(Math.floor(px), 0, B - 1)] === 2) continue;
        for (let y = a; y <= b; y += 1) { const o = (y & RM) * B; for (let x = l; x <= r; x += 1) { const i = o + x; if (S.fest[i] || S.zone[i]) continue; const e = laenge(x + 0.5 - px, y + 0.5 - py); if (e >= R) continue; const f = 1 - weich((e - kern0) / (R - kern0)), mehr = Math.max(0.3, K.KRONE + K.HOEHER * S.dicht[i] - S.b[i]) * f - S.e[i];
          if (mehr > 0) { S.e[i] += mehr; S.g[i] = S.b[i] + S.e[i]; gab += mehr; } if (S.e[i] > 0.1) S.dicht[i] = Math.min(1, S.dicht[i] + stampf); } }
      }
      return gab;
    }
    // Den letzten Strich zurücknehmen
    function zuruecknehmen(S) {
      const Z = S.wege.pop(); if (!Z) return false; S.e.set(Z.e); S.dicht.set(Z.dicht); S.geschuettet = Z.da;
      for (let y = S.y0; y < S.y1; y += 1) { const o = (y & RM) * B; for (let x = 0; x < B; x += 1) if (!S.fest[o + x]) S.g[o + x] = S.b[o + x] + S.e[o + x]; } return true;
    }
    // Das Wasser nagt: Erde saugt sich voll, von aussen nach innen, und zerfällt; was überläuft, reisst mit. Festgestampfte
    // hält mehr als doppelt so lange.
    function nagen(S) {
      const { e, n, d, g, b, u, v, dicht } = S, dt = DT * 6, tempo = 1.35 * (1 + S.k * 0.11);
      for (let y = S.y0 + 1; y < S.y1 - 1; y += 1) {
        const o = (y & RM) * B, a = ((y - 1) & RM) * B, c = ((y + 1) & RM) * B;
        for (let x = 1; x < B - 1; x += 1) {
          const i = o + x, E = e[i]; if (E <= 0) continue;
          let q = d[i] > 0.03 ? 0.5 + d[i] : 0;
          for (const j of [i - 1, i + 1, a + x, c + x]) { const w = d[j] > 0.04 && e[j] < 0.25 ? 0.45 + d[j] : n[j] > 0.55 ? n[j] * 0.85 : 0; if (w > q) q = w; }
          if (q > 1.4) q = 1.4; const fest = 0.75 + 0.5 * ortZufall(x, y, 9);
          const zaeh = 1 - 0.7 * dicht[i]; n[i] = Math.min(1.3, n[i] + (0.012 + tempo * q * fest) * dt * 0.6 * zaeh);
          const fluss = (Math.abs(u[i]) + Math.abs(v[i])) * d[i]; let w = fluss * 9; if (n[i] >= 1) w += 0.5 * fest; if (w > 0) { const E2 = Math.max(0, E - w * zaeh * dt); e[i] = E2 < 0.02 ? 0 : E2; if (e[i] === 0) n[i] = dicht[i] = 0; g[i] = b[i] + e[i]; }
        }
      }
    }
    // Baumstämme treiben mit der Flut. Der erste Damm, den einer rammt, bricht dort auf, ein
    // festgestampfter nur halb; dann ist er nur noch Treibholz.
    function stammTakt(S) {
      if (S.phase === FLUT && S.naechster < plan(S.k).stamm && S.t > 1 + S.naechster * 1.7) { S.naechster += 1; const y = S.k * L - 7, x = bachX(abschnitt(S.W, S.k - 1), y); S.staemme.push({ x, y, px: x, py: y, vx: 0, vy: 12, w: S.z() * 0.8 - 0.4, pw: 0, ganz: 1, still: 0 }); S.ereignis.push({ art: "stamm", x, y }); }
      for (let n = S.staemme.length - 1; n >= 0; n -= 1) {
        const T = S.staemme[n]; T.px = T.x; T.py = T.y; T.pw = T.w; const i = (Math.floor(T.y) & RM) * B + clamp(Math.floor(T.x), 0, B - 1), tief = S.d[i], f = K.TEILE * HZ;
        if (tief > 0.1) { T.vx += (S.u[i] * f - T.vx) * 2.2 * DT; T.vy += (S.v[i] * f - T.vy) * 2.2 * DT; T.still = 0; } else { T.vx *= 0.9; T.vy *= 0.9; T.still += DT; }
        const v = laenge(T.vx, T.vy), nx = v > 0.01 ? T.vx / v : 0, ny = v > 0.01 ? T.vy / v : 1, X = Math.floor(T.x + nx * 2), Y = Math.floor(T.y + ny * 2), a = X >= 0 && X < B && Y >= S.y0 && Y < S.y1 ? (Y & RM) * B + X : -1;
        if (a >= 0 && S.e[a] > 0.3 && T.ganz) {
          T.ganz = 0; let weg = 0; for (let y = Y - 3; y <= Y + 3; y += 1) { if (y < S.y0 || y >= S.y1) continue; for (let x = Math.max(0, X - 3); x <= Math.min(B - 1, X + 3); x += 1) { const j = (y & RM) * B + x, r = laenge(x - X, y - Y), h0 = r < 2.2 ? 0 : r < 3.2 ? 0.55 : 1, h = h0 + (1 - h0) * 0.6 * S.dicht[j]; weg += S.e[j] * (1 - h); S.e[j] *= h; if (h0 < 1) S.dicht[j] *= 0.4; if (S.e[j] < 0.02) S.e[j] = S.n[j] = S.dicht[j] = 0; S.g[j] = S.b[j] + S.e[j]; } }
          S.ereignis.push({ art: "ramme", x: T.x, y: T.y, weg }); T.vx *= 0.3; T.vy *= 0.3;
        } else if (a < 0 || S.g[a] > S.g[i] + tief + 0.15) { T.vx *= 0.6; T.vy = T.vy * 0.6 + (S.d[i] > 0.1 ? 0.3 : 0); }
        T.x = clamp(T.x + T.vx * DT, 1, B - 1); T.y += T.vy * DT; T.w += (T.vx * 0.05 - T.w * 0.3) * DT * 2;
        if (T.y >= S.y1 - 1 || T.y < S.y0 + 1 || T.still > 4) S.staemme.splice(n, 1);
      }
    }
    // Räder und Häuser. Gezählt wird nur, solange die Flut läuft: Beim Bauen drehen die Räder zur Probe. Je Umdrehung gibt es
    // im ersten Gang einen Punkt, im zweiten zwei, im dritten fünf – und schneller drehen heisst auch öfter.
    const DREHT = 0.05, umdrehungen = (lauf) => (lauf > DREHT ? 0.1 + 0.8 * lauf + 1.5 * lauf * lauf : 0), gang = (lauf) => (lauf <= DREHT ? 0 : lauf < K.GANG2 ? 1 : lauf < K.GANG3 ? 2 : 3);
    // In den ersten Tälern laufen die Häuser langsamer voll.
    const milde = (k) => (k < 3 ? 0.65 : k < 5 ? 0.82 : 1);
    function dingeTakt(S) {
      const zaehlt = S.phase === FLUT; let dreht = 0;
      for (const D of S.dinge) {
        if (D.y + 7 >= S.y1 || D.y - 6 < S.y0) continue; // steht nicht im gerechneten Ausschnitt
        if (D.art === "rad") {
          let q = 0; const cx = Math.round(D.x - 0.5), cy = Math.round(D.y + 1);
          for (let y = cy - 1; y <= cy + 1; y += 1) { const o = (y & RM) * B; for (let x = cx - 1; x <= cx + 1; x += 1) q += (Math.abs(S.u[o + x]) + Math.abs(S.v[o + x])) * S.d[o + x]; }
          D.fluss = q / 3 * K.TEILE * HZ; // Wasser je Sekunde, etwa
          D.lauf += (clamp((D.fluss - 1.5) / (D.strom ? K.SATT_STROM : K.SATT) / (1 + K.SATT_K * S.k), 0, 1) - D.lauf) * 0.06; D.gang = gang(D.lauf); if (D.gang && D.k === S.k) dreht += 1;
        } else {
          let q = 0, n = 0; for (let y = Math.round(D.hy) - 3; y <= Math.round(D.hy) + 3; y += 1) { const o = (y & RM) * B; for (let x = Math.max(0, Math.round(D.hx) - 4); x <= Math.min(B - 1, Math.round(D.hx) + 4); x += 1) if (!S.fest[o + x]) { q += S.d[o + x]; n += 1; S.d[o + x] = Math.max(0, S.d[o + x] - K.EIMER * DT); } }
          D.tief = q / n; if (D.k !== S.k || !zaehlt) continue;
          if (D.tief > K.TUER) D.voll += Math.min(0.32, 0.1 + (D.tief - K.TUER) * 0.6) * milde(S.k) * DT; else D.voll = Math.max(0, D.voll - 0.15 * DT);
          if (D.voll >= 1) { S.opfer = D; ende(S, D.name); return; }
        }
      }
      S.dreht = dreht; if (!zaehlt) return;
      for (const D of S.dinge) if (D.art === "rad" && D.k === S.k && D.gang) { D.dreh += umdrehungen(D.lauf) * DT; if (D.dreh >= 1) { D.dreh -= 1; D.runden += 1; const wert = K.GANG_MAL[D.gang] * D.wert; S.punkte += wert; S.talPunkte += wert; D.ertrag += wert; S.je[D.gang] += wert; S.umdrehungen += 1; S.ereignis.push({ art: "runde", D, wert }); } }
    }

    // Was die Hand H tut: a und b der Ort, c: 1 schütten, 2 den letzten Strich zurücknehmen
    function handTakt(S, H, c) {
      if (c & 1) {
        const x = H.a / K.TEIL, y = H.b / K.TEIL + S.cam; if (!S.hc) { S.hx = x; S.hy = y; S.druck = 0; S.wege.push({ e: S.e.slice(), dicht: S.dicht.slice(), da: S.geschuettet }); if (S.wege.length > K.WEGE) S.wege.shift(); }
        S.druck = clamp(S.druck + DT / K.DRUCK_S * (1 - laenge(x - S.hx, y - S.hy) / K.RUHIG), 0, 1);
        S.gab = schuetten(S, S.hx, S.hy, x, y); S.geschuettet += S.gab; S.hx = x; S.hy = y; S.hc = 1; const i = (Math.floor(y) & RM) * B + clamp(Math.floor(x), 0, B - 1); S.garten = S.zone[i] ? 1 : 0;
      } else if (S.hc) { S.hc = S.gab = S.druck = S.garten = 0; if (S.wege.length && S.geschuettet - S.wege[S.wege.length - 1].da < 0.01) S.wege.pop(); }
      if ((c & 2) && !S.zurueck && !S.hc && zuruecknehmen(S)) S.ereignis.push({ art: "zurueck" }); S.zurueck = c & 2;
    }
    // Ein Schritt. Ist das Bit 4 in H.c gesetzt, kommt die Flut. S.plan: so lange steht die Uhr noch still.
    function schritt(S, H) {
      if (S.aus) return; S.tick += 1; const c = S.phase === BAU ? H.c : 0; handTakt(S, H, c); if (S.phase === BAU && S.plan > 0) S.plan = S.gab > 0 ? 0 : S.plan - DT; else S.t += DT;
      if (S.phase === BAU && ((c & 4) || S.t >= bauzeit(S.k))) { S.phase = FLUT; S.t = 0; S.hc = S.gab = S.druck = S.garten = 0; S.wege = []; S.ereignis.push({ art: "flut", k: S.k }); }
      else if (S.phase === FLUT && S.t >= K.FLUT_S) { S.phase = EBBE; S.t = 0; S.ereignis.push({ art: "ebbe", punkte: S.talPunkte }); }
      else if (S.phase === EBBE && S.t >= K.EBBE_S) { tal(S, S.k + 1); S.phase = WECHSEL; S.ereignis.push({ art: "tal", k: S.k }); }
      else if (S.phase === WECHSEL && S.t >= K.WECHSEL_S) { S.phase = BAU; S.t = 0; }
      // Unter dem Nebel läuft der neue Bach im Zeitraffer ein, und die Flut schiesst am Anfang doppelt so schnell das Tal hinunter.
      einlaufen(S, S.phase === WECHSEL && S.t < 0.75 ? 7 : S.phase === FLUT && S.t < K.STURZ_S ? K.TEILE * 2 : K.TEILE);
      if (S.phase === FLUT || S.phase === EBBE) { if (S.tick % 6 === 0) nagen(S); stammTakt(S); }
      dingeTakt(S);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen
    const abdruck = (S) => { let d = 0, e = 0, v = 0; for (let y = S.y0; y < S.y1; y += 1) { const o = (y & RM) * B; for (let x = 0; x < B; x += 1) { d += S.d[o + x] * (1 + x); e += S.e[o + x] * (1 + x); v += S.v[o + x] + S.u[o + x]; } } return [S.tick, S.punkte, Math.round(d * 1e4), Math.round(e * 1e4), Math.round(v * 1e5), Math.round(S.geschuettet * 1e4), S.k * 10 + S.phase, Math.round(S.staemme.reduce((a, T) => a + T.x * 31 + T.y, 0) * 1e4), Math.round(S.dinge.reduce((a, D) => a + D.voll + D.dreh + D.lauf, 0) * 1e5)]; };

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit zittriger Hand und lückenhaftem Plan als nachgebildeter Mensch.
    // schaut: Sekunden, bis er weiss, was er will, pause: zwischen zwei Dämmen, fehler: Zellen daneben, tempo: Zellen je
    // Sekunde, vergisst: wie oft er einen Damm weglässt, unten: denkt er daran, dass das Wasser auch von unten ans Haus
    // drückt, quellen: und an die Rinnen aus dem Hang, breit: zieht er den Damm unter dem Rad bis zum Hang, proben: wie viele Pläne er im Kopf durchspielt
    const GUETE = {
      neuling: { schaut: 2.4, pause: 0.9, fehler: 2.6, tempo: 26, vergisst: 0.3, unten: 0, quellen: 0.3, raeder: 1, breit: 0, proben: 0 },
      geuebt: { schaut: 2, pause: 0.6, fehler: 1.4, tempo: 20, vergisst: 0.12, unten: 0.4, quellen: 0.8, raeder: 2, breit: 0.3, proben: 0 },
      koenner: { schaut: 1.6, pause: 0.45, fehler: 0.6, tempo: 15, vergisst: 0.02, unten: 0.5, quellen: 1, raeder: 2, breit: 0.7, proben: 3 },
      perfekt: { schaut: 1, pause: 0.25, fehler: 0.15, tempo: 15, vergisst: 0, unten: 0.5, quellen: 1, raeder: 3, breit: 0.7, proben: 5 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), wahl: o.wahl || null, z: wuerfel((Number(o.saat) || 1) * 7919 + 5), H: { a: 96, b: 150, c: 0 }, fuer: -1, plan: null, nr: 0, i: 0, warte: 0, x: 24, y: 38 }; }
    // Ein Wall um den Garten, von Winkel zu Winkel: 0 zeigt zum Bach, -90 talauf, 90 talab
    function wall(D, von, bis) {
      const l = [], rx = (D.insel ? 5.2 : K.GARTEN_X) + 2, ry = K.GARTEN_Y + 2; for (let i = 0; i <= 10; i += 1) { const w = lerp(von, bis, i / 10) * 0.017453292519943295; l.push([clamp(D.hx + 0.5 - D.s * cosinus(w) * rx, 1, B - 1), D.hy + 0.5 + sinus(w) * ry]); } return l;
    }
    // Ein Plan: die Dämme der Reihe nach, jeder ein Linienzug. wahl: { raeder: Nummern der Räder, haus: 0 nichts, 1 talauf,
    // 2 auch talab, 3 nur kurz vor dem Hohlweg, breit, hausZuerst }
    function entwurf(S, wahl) {
      const A = abschnitt(S.W, S.k), haus = [], rad = [];
      for (const D of S.dinge) {
        if (D.k !== S.k) continue; if (D.art === "rad") { if (wahl.raeder.includes(D.nr)) rad.push([...(wahl.breit && !D.strom ? [[24 - D.s * 20, D.quer[1] - 2.5]] : []), [D.quer[0], D.quer[1]], [(D.quer[0] + D.quer[2]) / 2, (D.quer[1] + D.quer[3]) / 2], [D.quer[2], D.quer[3]]]); continue; }
        const aus = wahl.quellen && A.quellen.some((Q) => Q.D === D.nr || (Q.seite && Q.s === D.s && D.y - Q.y < 26 && Q.y - D.y < 4)), h = wahl.haus?.[D.nr] ?? wahl.haus; if (h) haus.push(h === 3 ? wall(D, aus ? -165 : -75, -5) : wall(D, aus ? -165 : -110, h > 1 ? 85 : 5));
      }
      return wahl.hausZuerst ? [...haus, ...rad] : [...rad, ...haus];
    }
    // Im Kopf durchspielen: dasselbe Tal, der Plan gebaut (ohne auf den ruhigen Bach zu achten), und die Flut darüber. Gut ist, was
    // Punkte bringt und die Häuser trocken lässt.
    function probelauf(S, l, tempo) {
      const T = { ...S, z: wuerfel(S.W.saat), ereignis: [], staemme: [], wege: [], punkte: 0, talPunkte: 0, je: [0, 0, 0, 0], dinge: S.dinge.map((D) => ({ ...D })), quellen: S.quellen.map((Q) => ({ ...Q })) }, H = { a: 0, b: 0, c: 4 }; for (const f in S) if (S[f] && S[f].buffer) T[f] = S[f].slice();
      for (const weg of l) { let [x, y] = weg[0]; for (const [a, b] of weg) { const n = Math.max(1, Math.ceil(laenge(a - x, b - y) / tempo * HZ)); for (let j = 1; j <= n; j += 1) { H.a = Math.round((x + (a - x) * j / n) * K.TEIL); H.b = Math.round((y + (b - y) * j / n - T.cam) * K.TEIL); handTakt(T, H, 1); } x = a; y = b; } handTakt(T, H, 0); }
      schritt(T, H); H.c = 0; let voll = 0; while (!T.aus && T.phase === FLUT) { schritt(T, H); T.ereignis.length = 0; for (const D of T.dinge) if (D.voll > voll) voll = D.voll; } return T.talPunkte + (T.aus ? -900 + T.t * 40 : -150 * voll * voll);
    }
    function planen(S, P) {
      const da = S.dinge.filter((D) => D.k === S.k), raeder = da.filter((D) => D.art === "rad").sort((a, b) => b.wert - a.wert || a.nr - b.nr).map((D) => D.nr), wuerfeln = (p) => P.z() < p;
      let wahl = P.wahl || { raeder: raeder.slice(0, P.raeder), haus: wuerfeln(P.unten) ? 2 : 1, quellen: wuerfeln(P.quellen), breit: wuerfeln(P.breit), hausZuerst: true };
      if (P.proben && !P.wahl) {
        const l = [wahl]; for (const haus of [3, 1, 2, 0]) for (const hausZuerst of [true, false]) for (let m = (1 << raeder.length) - 1; m >= 0; m -= 1) if (haus || hausZuerst) for (const breit of [false, true]) if (m || !breit) l.push({ raeder: raeder.filter((n, i) => m & (1 << i)), haus, quellen: true, breit, hausZuerst });
        let wert = -1e9; const n = Math.min(P.proben, l.length); for (let i = 0; i < n; i += 1) { const q = i < 1 ? l[0] : l.splice(1 + Math.floor(P.z() * (l.length - 1)), 1)[0]; const w = probelauf(S, entwurf(S, q), P.tempo); if (w > wert) { wert = w; wahl = q; } }
      }
      P.gewaehlt = wahl; const f = () => (P.z() + P.z() - 1) * P.fehler; return entwurf(S, wahl).filter(() => !wuerfeln(P.vergisst)).map((weg) => { const a = f(), b = f(); return weg.map(([x, y]) => [clamp(x + a + f() * 0.5, 1, B - 1), y + b + f() * 0.5]); });
    }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const H = P.H; H.c = 0; if (S.phase !== BAU) return H;
      if (P.fuer !== S.k) { P.fuer = S.k; P.plan = planen(S, P); P.nr = P.i = 0; P.warte = P.schaut * (0.8 + P.z() * 0.4); }
      if (P.warte > 0) { P.warte -= 2 * DT; return H; }
      const weg = P.plan[P.nr]; if (!weg) { H.c = 4; return H; }
      if (P.i === 0) { P.x = weg[0][0]; P.y = weg[0][1]; P.i = 1; } else {
        let rest = P.tempo * DT * 2; while (rest > 0 && P.i < weg.length) { const dx = weg[P.i][0] - P.x, dy = weg[P.i][1] - P.y, l = laenge(dx, dy); if (l <= rest) { P.x = weg[P.i][0]; P.y = weg[P.i][1]; rest -= l; P.i += 1; } else { P.x += dx / l * rest; P.y += dy / l * rest; rest = 0; } }
      }
      H.c = 1; H.a = clamp(Math.round(P.x * K.TEIL), 0, B * K.TEIL); H.b = Math.round((P.y - S.cam) * K.TEIL);
      if (P.i >= weg.length) { P.nr += 1; P.i = 0; P.warte = P.pause * (0.7 + P.z() * 0.6); } return H;
    }

    return { K, DT, HZ, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, wuerfel, ortZufall, huegel, abschnitt, plan, spitze, bauzeit, boden, bodenVon, bachX, neueWelt, neuerLauf, tal, schritt, ende, abdruck, menge, flut, umdrehungen, gang, imGarten, hausOrt, schuetten, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("hws-stage");
  if (document.body.dataset.page !== "hochwasser" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("floodDam");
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
    ? cloudApi.register({ key: "lernapp.hochwasser", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    autopilot: null, autopilotArt: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null, bild = null;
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
  // Schleifen (Wind, Publikum …): hier anstellen, in kulissenTakt nachführen
  const luft = {};
  function kulissenAn() {
    kulissenAus(); const k = (id) => { const s = klang()?.kulisse?.(id, { laut: 0 }) || null; if (s) kulissen.push(s); return s; };
    luft.bach = k("hochwasser.bach"); luft.regen = k("hochwasser.regen"); luft.erde = k("hochwasser.erde"); luft.grollen = k("hochwasser.grollen"); luft.lauf = k("hochwasser.lauf"); luft.gab = 0; luft.rad = 0;
  }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Der Bach schwillt hörbar an; die Erde prasselt, solange der Finger schüttet; kommt die Flut, grollt es vom Berg. Das schnellste
  // Rad hört man laufen, je schneller, desto höher und lauter.
  function kulissenTakt(S) {
    if (!kulissen.length || !S) return; const q = clamp((kern.menge(S) - 25) / 110, 0, 1), still = state.endet ? 0.4 : 1, sw = S.phase === K.FLUT && S.t < 4 ? 1 : 0;
    luft.gab += ((S.hc && !S.aus ? clamp(Math.max(S.gab / 2.2, S.garten ? 0 : S.druck * 0.3), 0, 1) : 0) - luft.gab) * 0.3; luft.bach?.setze?.(0.15 + q * 0.85); luft.bach?.laut?.((0.22 + q * 0.3) * still); luft.regen?.laut?.(bildwert.regen * 0.3 * still);
    luft.erde?.setze?.(0.3 + luft.gab * 0.5); luft.erde?.laut?.(luft.gab * 0.55); luft.grollen?.laut?.(sw * 0.35 * still);
    let rad = 0; for (const D of S.dinge) if (D.art === "rad" && D.k === S.k && D.gang) rad = Math.max(rad, D.lauf); luft.rad += ((S.aus ? 0 : rad) - luft.rad) * 0.08; luft.lauf?.setze?.(luft.rad); luft.lauf?.laut?.(Math.min(0.6, luft.rad * 0.62) * still);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // Hoch steht das Tal aufrecht, der Bach kommt von oben. Auf breiten Schirmen liegt es: Der Bach kommt von links.
  // s: Bildpunkte (CSS) je Zelle; qx: wo quer zum Tal die Null liegt; lx: wo der Anfang des Talstücks liegt.
  const { B, L, RI } = K, RM = RI - 1;
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 8, qx: 0, lx: 0, oben: 56, quer: false, vor: 0, nach: L, rand: 1, cam: 0 };
  function buildPlatz() {
    const platz = shell.el("div", "hws-platz"); feld = shell.el("div", "hws-feld");
    if (!canvas) {
      // Das Tal malt die Grafikkarte (hochwasser-bild.js), darüber liegt diese Leinwand mit Schrift, Pfeilen und Ringen. Ohne WebGL 2,
      // ohne Grafikkarte, ohne die Bilder oder mit ?ohnegl malt sie wie früher alles selbst; ?gl malt immer neu (für die Prüfung).
      if (!/[?&]ohnegl\b/.test(window.location.search)) bild = window.HochwasserBild?.({ kern, view, state, bildwert, front, TEILE, zuDing, zuKuh, zuBild, ruhig, nebel, zierWuerfeln, alte: () => alte, ordner: ORT, stand: STAND, immer: /[?&]gl\b/.test(window.location.search), zuLangsam: ohneBild }) || null;
      canvas = document.createElement("canvas"); canvas.className = "hws-canvas"; g = canvas.getContext("2d", { alpha: Boolean(bild) });
    }
    if (bild) feld.append(bild.canvas); feld.append(canvas, buildSteuer()); platz.append(feld); return platz;
  }
  // Die Bilder zum Spiel; wer eines ändert, erhöht den STAND. Bis sie da sind, zeigt ein Balken, wie weit es ist.
  const ORT = "bilder/hochwasser", STAND = "?v=1";
  let ladeEl = null, ladeAnteil = 0;
  function ladeStand(k) { ladeAnteil = k; ladeEl?.firstChild.style.setProperty("--k", String(Math.round(k * 100) / 100)); }
  function ladeZeigen() { if (!bild || bild.bereit) return; ladeEl = shell.el("div", "hws-laden"); ladeEl.append(shell.el("div", "hws-balken")); feld.append(ladeEl); promptEl.hidden = true; ladeStand(ladeAnteil); }
  function ladeFertig() { ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false; }
  function ohneBild() { if (!bild) return; bild.canvas.remove(); bild = null; view.cssW = 0; messen(); }
  function bildLaden() { bild?.laden(ladeStand).catch((fehler) => { console.warn("Hochwasser: ohne die neuen Bilder", fehler); ohneBild(); }).then(ladeFertig); }
  // Der Timer ist der Knopf: Er sagt, wann die Flut von selbst kommt, und wer vorher bereit ist, tippt darauf. Daneben: den
  // letzten Strich zurücknehmen.
  const WORT_BAU = "Ich\u00a0bin bereit", WORT_FLUT = "Flut";
  let steuer = null, knopfFertig = null, knopfZurueck = null, knopfZahl = null;
  function buildSteuer() {
    steuer = shell.el("div", "hws-steuer"); knopfZurueck = shell.el("button", "hws-zurueck"); knopfFertig = shell.el("button", "hws-fertig"); knopfZahl = shell.el("span", "hws-zahl", String(kern.bauzeit(0))); for (const b of [knopfZurueck, knopfFertig]) b.type = "button";
    knopfZurueck.setAttribute("aria-label", "Letzten Damm zurücknehmen"); knopfZurueck.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 4 10l5 5M4.6 10H14a5.5 5.5 0 0 1 0 11h-3"/></svg>'; knopfFertig.append(knopfZahl, shell.el("span", "hws-wort", WORT_BAU));
    knopfZurueck.addEventListener("click", () => { zurueck(); knopfZurueck.blur(); }); knopfFertig.addEventListener("click", () => { fertig(); knopfFertig.blur(); }); steuer.append(knopfZurueck, knopfFertig); steuer.hidden = true; steuer.bau = null; return steuer;
  }
  // Beim Bauen zählt die Zahl bis zur Flut, während der Flut, wie lange sie noch dauert.
  function steuerTakt(S) {
    if (!steuer) return; const bau = S.phase === K.BAU, an = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && (bau || S.phase === K.FLUT) && !state.demo; if (steuer.hidden === an) steuer.hidden = !an; if (!an) { steuer.letzte = -1; return; }
    const ganz = bau ? kern.bauzeit(S.k) : K.FLUT_S, rest = Math.max(0, ganz - S.t), n = Math.ceil(rest); knopfZahl.style.setProperty("--rest", String(Math.round(rest / ganz * 200) / 200));
    if (steuer.bau !== bau) { steuer.bau = bau; steuer.letzte = -1; steuer.classList.toggle("is-flut", !bau); knopfZurueck.hidden = !bau; knopfFertig.disabled = !bau; steuer.querySelector(".hws-wort").textContent = bau ? WORT_BAU : WORT_FLUT; }
    if (n !== steuer.letzte) { steuer.letzte = n; knopfZahl.textContent = String(n); knopfFertig.classList.toggle("is-knapp", bau && n <= 5); if (bau && n <= 5 && n > 0) ton("hochwasser.uhr", { laut: 0.5, hoehe: 1 + (5 - n) * 0.04 }, 300); }
    const leer = !S.wege.length; if (knopfZurueck.disabled !== leer) knopfZurueck.disabled = leer;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); bild?.messen(); vormalen();
  }
  // Der Ausschnitt der Welt: überall das ganze Talstück, hoch oder quer, je nachdem, was grösser wird.
  function planen() {
    const w = view.cssW, h = view.cssH - view.oben, hoch = Math.min(w / B, h / L), quer = Math.min(h / B, w / L); view.quer = quer > hoch; view.s = Math.max(hoch, quer); const s = view.s;
    if (view.quer) { view.qx = view.oben + (h - B * s) * 0.5; view.lx = (w - L * s) * 0.5; } else { view.qx = (w - B * s) * 0.5; view.lx = view.oben + (h - L * s) * 0.42; }
    view.vor = view.lx / s; view.nach = ((view.quer ? w : view.cssH) - view.lx) / s; view.rand = Math.ceil(Math.max(0, view.qx, (view.quer ? view.cssH : w) - view.qx - B * s) / s) + 1;
  }
  const zuBild = (x, y) => (view.quer ? [view.lx + (y - view.cam) * view.s, view.qx + x * view.s] : [view.qx + x * view.s, view.lx + (y - view.cam) * view.s]);
  const zuWelt = (x, y) => (view.quer ? [(y - view.qx) / view.s, (x - view.lx) / view.s + view.cam] : [(x - view.qx) / view.s, (y - view.lx) / view.s + view.cam]);
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const vieleck = (q, p, f) => { q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); if (f) { q.fillStyle = f; q.fill(); } };
  const kreis = (q, x, y, r, f) => { q.beginPath(); q.arc(x, y, r, 0, TAU); q.fillStyle = f; q.fill(); };
  const oval = (q, x, y, a, b, f, w = 0) => { q.beginPath(); q.ellipse(x, y, a, b, w, 0, TAU); q.fillStyle = f; q.fill(); };
  const linie = (q, p, b, f) => { q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.lineWidth = b; q.strokeStyle = f; q.stroke(); };
  const kasten = (q, x, y, w, h, f) => { q.fillStyle = f; q.fillRect(x, y, w, h); };
  const misch = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // ---------------------------------------------------------------------------
  // Die Gegenden: Alpwiese, Dorf, Herbstwald, Schneeschmelze, Nachtgewitter
  // ---------------------------------------------------------------------------
  // licht: womit das fertige Bild malgenommen wird; regen 0 bis 1; wasser: seicht und tief
  const GEGEND = [
    { name: "Alpwiese", wiese: [[142, 180, 78], [112, 156, 66]], hang: [94, 132, 62], erde: [170, 132, 88], kies: [168, 160, 144], licht: [255, 255, 255], regen: 0, seicht: [122, 196, 196], tief: [22, 98, 138], schnee: 0 },
    { name: "Dorf", wiese: [[132, 166, 84], [104, 146, 74]], hang: [90, 126, 70], erde: [176, 146, 108], kies: [162, 158, 150], licht: [236, 238, 244], regen: 0.25, seicht: [128, 186, 184], tief: [32, 92, 124], schnee: 0 },
    { name: "Herbstwald", wiese: [[176, 158, 78], [150, 134, 66]], hang: [136, 104, 52], erde: [154, 110, 68], kies: [156, 146, 128], licht: [255, 236, 212], regen: 0.5, seicht: [132, 190, 198], tief: [32, 100, 144], schnee: 0 },
    { name: "Schneeschmelze", wiese: [[146, 150, 104], [122, 130, 92]], hang: [150, 160, 158], erde: [136, 118, 98], kies: [160, 162, 164], licht: [232, 240, 255], regen: 0.15, seicht: [140, 204, 214], tief: [26, 92, 142], schnee: 1 },
    { name: "Nachtgewitter", wiese: [[122, 152, 90], [96, 130, 78]], hang: [78, 108, 70], erde: [150, 124, 96], kies: [150, 150, 148], licht: [122, 133, 188], regen: 1, seicht: [132, 180, 190], tief: [30, 78, 118], schnee: 0 },
  ];
  const gegend = (k) => GEGEND[((k % 5) + 5) % 5];
  // Wie weit ein Ort schon zum nächsten Tal gehört: in den Engpässen gehen die Farben ineinander über.
  function farbort(y) { const k = Math.floor(y / L), r = y - k * L; if (r < 5) return [gegend(k - 1), gegend(k), 0.5 + r / 10]; if (r > L - 5) return [gegend(k), gegend(k + 1), (r - L + 5) / 10]; return [gegend(k), gegend(k), 0]; }

  // ---------------------------------------------------------------------------
  // Der Boden: vorgemalt in Streifen von acht Zeilen, mit Licht von links oben
  // ---------------------------------------------------------------------------
  const FQ = 4, ST = 8, NG = 256, NM = 255; // FQ: feine Punkte je Zelle
  // Ein Rauschen, das sich alle 256 Punkte wiederholt
  const KORN = new Float32Array(NG * NG), FLECK = new Float32Array(NG * NG);
  (() => {
    const gitter = (n, s) => { const z = new Float32Array(n * n); for (let i = 0; i < n * n; i += 1) z[i] = kern.ortZufall(i, 3, s); return (x, y) => { const a = x / NG * n, b = y / NG * n, i = Math.floor(a), j = Math.floor(b), u = weich(a - i), v = weich(b - j), q = (p, r) => z[((r + n) % n) * n + ((p + n) % n)]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
    const a = gitter(64, 1), b = gitter(128, 2), c = gitter(24, 3), d = gitter(48, 4); for (let y = 0; y < NG; y += 1) for (let x = 0; x < NG; x += 1) { KORN[y * NG + x] = a(x, y) * 0.45 + b(x, y) * 0.55; FLECK[y * NG + x] = c(x, y) * 0.62 + d(x, y) * 0.38; }
  })();
  let stuecke = new Map(), vorrat = [], stueckWelt = null;
  const lang = () => Math.ceil((ST + 1) * view.s * view.dpr);
  function feinZeilen(W, yA, yB, rand) {
    const w = (B + 2 * rand) * FQ, h = (yB - yA) * FQ, b = new Float32Array(w * h), m = new Uint8Array(w * h); let y = yA;
    while (y < yB) { const k = Math.floor(y / L), bis = Math.min(yB, (k + 1) * L), n = (bis - y) * FQ * w, st = new Uint8Array(n), q = kern.boden(W, k, FQ, rand, y - k * L, bis - k * L, st), o = (y - yA) * FQ * w; b.set(q, o); m.set(st, o); y = bis; }
    return { b, m, w, h };
  }
  function malStueck(W, n) {
    const y0 = n * ST, rand = view.rand, F = feinZeilen(W, y0 - 1, y0 + ST + 2, rand), { b, m, w, h } = F, bild = leinwand(w, h), bg = bild.getContext("2d"), im = bg.createImageData(w, h), D = im.data, q4 = view.quer;
    for (let j = 0; j < h; j += 1) {
      const y = y0 - 1 + (j + 0.5) / FQ, [G1, G2, t] = farbort(y), w1 = misch(G1.wiese[0], G2.wiese[0], t), w2 = misch(G1.wiese[1], G2.wiese[1], t), ha = misch(G1.hang, G2.hang, t), er = misch(G1.erde, G2.erde, t), ki = misch(G1.kies, G2.kies, t), schnee = lerp(G1.schnee, G2.schnee, t), Y = (y0 - 1) * FQ + j;
      for (let i = 0; i < w; i += 1) {
        const o = j * w + i, v = b[o], x1 = i < w - 1 ? o + 1 : o, x0 = i > 0 ? o - 1 : o, y1 = j < h - 1 ? o + w : o, yy = j > 0 ? o - w : o, gx = b[x1] - b[x0], gy = b[y1] - b[yy], X = i + 4096 - rand * FQ;
        const fl = FLECK[((Y >> 1) & NM) * NG + ((X >> 1) & NM)], k1 = KORN[(Y & NM) * NG + (X & NM)], k2 = KORN[((Y * 3) & NM) * NG + ((X * 3) & NM)];
        let p = fl * 1.5 - 0.25; p = p < 0 ? 0 : p > 1 ? 1 : p; let r = w1[0] + (w2[0] - w1[0]) * p, gr = w1[1] + (w2[1] - w1[1]) * p, bl = w1[2] + (w2[2] - w1[2]) * p;
        const hh = v > 0.7 ? Math.min(1, (v - 0.7) * 1.2) : 0; if (hh) { r += (ha[0] - r) * hh; gr += (ha[1] - gr) * hh; bl += (ha[2] - bl) * hh; }
        // Wo es hinabgeht: erst Erde, im Bachbett und im Mühlkanal Kies, im Hohlweg festgetretener Lehm
        const tief = -v + (k1 - 0.5) * 0.24, st = m[o]; let e = st ? (tief - 0.02) * 5 : (tief - 0.2) * 4; e = e < 0 ? 0 : e > 1 ? 1 : e; if (e) { const hell = st === 1 ? 1.1 : 0.9; r += (er[0] * hell - r) * e; gr += (er[1] * hell - gr) * e; bl += (er[2] * hell - bl) * e; }
        if (st > 1) { let c = (tief - 0.26) * 4; c = c < 0 ? 0 : c > 1 ? 1 : c; if (c) { const q = 0.8 + k2 * 0.42; r += (ki[0] * q - r) * c; gr += (ki[1] * q - gr) * c; bl += (ki[2] * q - bl) * c; } }
        // Schneereste auf der Wiese und am Hang
        if (schnee) { let c = (fl * 1.05 + k1 * 0.1 + Math.min(0.5, v * 0.3) - 0.5) * 4.5 * schnee; if (v < -0.1) c -= (-0.1 - v) * 12; c = c < 0 ? 0 : c > 1 ? 1 : c; if (c) { r += (236 - r) * c; gr += (242 - gr) * c; bl += (250 - bl) * c; } }
        const li = q4 ? gy * 0.62 + gx * 0.78 : gx * 0.62 + gy * 0.78; let hl = 1 + li * 2.3; hl = hl < 0.5 ? 0.5 : hl > 1 ? 1 + (hl - 1) * 0.5 : hl; if (hl > 1.24) hl = 1.24; hl *= 0.93 + k2 * 0.14 + Math.max(-0.16, Math.min(0.1, v * 0.14)); const u = o * 4; D[u] = r * hl; D[u + 1] = gr * hl; D[u + 2] = bl * hl; D[u + 3] = 255;
      }
    }
    bg.putImageData(im, 0, 0);
    const S0 = vorrat.pop() || {}, c = S0.c || leinwand(q4 ? lang() : canvas.width, q4 ? canvas.height : lang()), q = c.getContext("2d"), z = view.s * view.dpr; q.setTransform(1, 0, 0, 1, 0, 0); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = "high";
    const quer0 = (view.qx - rand * view.s) * view.dpr; if (q4) q.setTransform(0, z / FQ, z / FQ, 0, -z, quer0); else q.setTransform(z / FQ, 0, 0, z / FQ, quer0, -z);
    q.drawImage(bild, 0, 0);
    // Einzelheiten und Bäume, in Zellen; Nullpunkt ist der Anfang des Streifens.
    const ort = (x, y) => (q4 ? [(y - y0), view.qx / view.s + x] : [view.qx / view.s + x, (y - y0)]); q.setTransform(z, 0, 0, z, 0, 0); q.lineCap = "round";
    for (const d of zierVon(W, y0 - 2, y0 + ST + 9)) { const [a, e] = ort(d.x, d.y); malZier(q, d, a, e); }
    // Die Höhen in der Welt selbst, fein: Daran entsteht die Uferlinie.
    const fein = new Float32Array(B * FQ * ST * FQ); for (let j = 0; j < ST * FQ; j += 1) for (let i = 0; i < B * FQ; i += 1) fein[j * B * FQ + i] = b[(j + FQ) * w + i + rand * FQ];
    return { n, c, fein };
  }
  function stueckDa(W, n) { let q = stuecke.get(n); if (!q) { q = malStueck(W, n); stuecke.set(n, q); } return q; }
  // Der Boden, soweit er zu sehen ist; was bald kommt, entsteht im Voraus, ein Streifen je Bild.
  function maleBoden(S) {
    if (stueckWelt !== S.W) { for (const q of stuecke.values()) if (vorrat.length < 24) vorrat.push(q); stuecke.clear(); zierListen.clear(); stueckWelt = S.W; }
    const von = Math.floor((view.cam - view.vor) / ST), bis = Math.floor((view.cam + view.nach) / ST), d = view.dpr, z = view.s * d;
    for (let n = von; n <= bis; n += 1) { const q = stueckDa(S.W, n), p = Math.round((view.lx + (n * ST - view.cam) * view.s) * d); if (view.quer) g.drawImage(q.c, p, 0); else g.drawImage(q.c, 0, p); }
    const ziel = Math.floor(((S.k + 1) * L + view.nach) / ST); for (let n = bis + 1; n <= ziel; n += 1) if (!stuecke.has(n)) { stueckDa(S.W, n); break; }
    for (const [n, q] of stuecke) if (n < von - 1) { stuecke.delete(n); if (vorrat.length < 24) vorrat.push(q); }
  }

  // Was auf dem Boden steht und sich nie bewegt, je Talstück einmal gewürfelt: Gras, Blumen, Steine, Mauern, Bäume.
  const zierListen = new Map();
  function zierVon(W, yA, yB) { const l = []; for (let k = Math.floor(yA / L); k <= Math.floor(yB / L); k += 1) { let q = zierListen.get(k); if (!q) { q = zierWuerfeln(W, k); zierListen.set(k, q); } for (const d of q) if (d.y >= yA && d.y < yB) l.push(d); } return l.sort(view.quer ? (a, b) => a.p - b.p || a.x - b.x : (a, b) => a.p - b.p || a.y - b.y); }
  function zierWuerfeln(W, k) {
    const z = kern.wuerfel((W.saat ^ Math.imul(k + 5, 0x51ed270b)) >>> 0), l = [], h = kern.bodenVon(W, k), A = kern.abschnitt(W, k), G = gegend(k), rand = view.rand, y0 = k * L, art = ((k % 5) + 5) % 5;
    const hoehe = (x, r) => (x < 1 || x >= B - 1 ? 2.4 : h[clamp(Math.floor(r), 0, L - 1) * B + Math.floor(x)]), frei = (x, r, ab) => { for (let a = -ab; a <= ab; a += 1) for (let c = -ab; c <= ab; c += 1) if (hoehe(x + c, r + a) < -0.1) return false; return true; }, bau = (x, y, r) => A.dinge.some((D) => { const [hx] = kern.hausOrt(D); return (Math.abs(hx - x) < r && Math.abs(D.y - y) < r) || kern.imGarten(D, x, y); });
    for (let i = 0; i < 1500; i += 1) {
      const x = -rand + z() * (B + 2 * rand), r = z() * L, v = hoehe(x, r), w = z(), y = y0 + r, gr = 0.75 + z() * 0.5;
      if (v > 0.8) { if (i < 900 && !(x > 0 && x < B && bau(x, y, 5.5))) l.push({ p: 2, art: "baum", x, y, gr: gr * (v > 1.6 ? 1.1 : 0.85), w, t: art }); }
      else if (v < -0.55) { if (w < 0.55) l.push({ p: 0, art: "stein", x, y, gr: gr * 0.5, w: z() }); }
      else if (v > -0.05) {
        if (i < 420 && w < 0.11 && x > 3 && x < 45 && !bau(x, y, 7.5) && frei(x, r, 2)) l.push({ p: 2, art: "baum", x, y, gr: gr * 0.8, w: z(), t: art });
        else if (w < 0.72) l.push({ p: 0, art: "gras", x, y, gr, w: z(), t: art }); else if (w < 0.86) l.push({ p: 0, art: "blume", x, y, gr, w: z(), t: art }); else if (w < 0.89 && frei(x, r, 1)) l.push({ p: 1, art: "stein", x, y, gr: gr * 1.1, w: z(), moos: 1 });
      }
    }
    // Die Borde der Mühlkanäle sind gemauert.
    for (const D of A.dinge) if (D.art === "haus") garten(l, D, hoehe, y0, z);
    for (const D of A.dinge) if (D.art === "rad" && !D.strom) D.pfad.forEach(([x, y, r], i) => { if (i <= 11 || i >= D.pfad.length - 9 || i % 2) return; const a = D.pfad[i - 1], b = D.pfad[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1; for (const s of [-1, 1]) l.push({ p: 1, art: "mauer", x: x - dy / n * s * (r + 0.55), y: y + dx / n * s * (r + 0.55), gr: 0.9 + z() * 0.25, w: z() }); });
    return l;
  }
  // Der Garten um ein Haus: ein Lattenzaun, offen nur, wo der Hohlweg hindurchführt und die Zufahrt zum Hang, dazu Kies und Beete.
  function garten(l, D, hoehe, y0, z) {
    const [hx, hy] = kern.hausOrt(D), a = (D.insel ? 5.2 : K.GARTEN_X) - 0.25, b = K.GARTEN_Y - 0.25, n = 30, ort = (i) => [hx + 0.5 + Math.cos(i / n * TAU) * a, hy + 0.5 + Math.sin(i / n * TAU) * b], zu = (x, y) => D.insel || (x - hx) * D.s < 0 || y < hy + 1.5 || y > hy + 5.1;
    if (!D.insel) for (let x = hx + 0.5; x > -view.rand && x < B + view.rand; x += D.s * 0.55) for (let i = 0; i < 3; i += 1) { const t = Math.abs(x - hx - 0.5); l.push({ p: -1, art: "kies", x: x + z() * 0.3, y: hy + 3.3 + (i - 1) * 0.8 + Math.sin(x * 0.5) * 0.2 - (t < 2 ? (2 - t) * 0.2 : 0), gr: 0.8 + z() * 0.4, w: z() }); }
    for (let i = 0; i < n; i += 1) { const [x, y] = ort(i), [x2, y2] = ort(i + 1), mx = (x + x2) / 2, my = (y + y2) / 2; if (x < 0.5 || x > B - 0.5 || x2 < 0.5 || x2 > B - 0.5 || !zu(mx, my) || hoehe(mx, my - y0) < -0.42) continue; l.push({ p: 1, art: "zaun", x, y, gr: 1, w: z(), x2, y2 }); }
    for (let i = 0; i < 26; i += 1) { const w = z() * TAU, r = 0.72 + z() * 0.2, x = hx + 0.5 + Math.cos(w) * a * r, y = hy + 0.5 + Math.sin(w) * b * r; if (y > hy + 1 && hoehe(x, y - y0) > -0.6) l.push({ p: 0, art: "blume", x, y, gr: 1.1, w: z(), t: ((D.k % 5) + 5) % 5 }); }
  }
  const BAUMART = ["tanne", "laub", "herbst", "schnee", "tanne"];
  function malZier(q, d, x, y) {
    if (d.art === "gras") { const f = ["rgba(70,110,40,.5)", "rgba(66,104,46,.5)", "rgba(120,96,40,.5)", "rgba(96,104,66,.5)", "rgba(60,96,50,.5)"][d.t], h = 0.55 * d.gr; q.strokeStyle = f; q.lineWidth = 0.13; q.beginPath(); for (const a of [-0.28, 0, 0.3]) { q.moveTo(x + a * 0.6, y); q.lineTo(x + a * 1.7, y - h); } q.stroke(); return; }
    if (d.art === "blume") { const F = [["#fff6e0", "#f2c53a", "#e8687a"], ["#fff6e0", "#e9c84a", "#c77ad0"], ["#d8783a", "#b9532c", "#e0a040"], ["#f4f6ff", "#d9c7f2", "#ffffff"], ["#e9ecff", "#c9c2f0", "#f2e6b8"]][d.t]; for (let i = 0; i < 3; i += 1) { const a = d.w * 40 + i * 2.1, r = 0.5 * d.gr; kreis(q, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 0.15, F[Math.floor(d.w * 3)]); } return; }
    if (d.art === "stein") { const r = d.gr * (0.35 + d.w * 0.45); oval(q, x + r * 0.25, y + r * 0.3, r * 1.1, r * 0.75, "rgba(30,26,30,.28)"); oval(q, x, y, r, r * 0.74, d.w < 0.5 ? "#918d86" : "#a39c8e"); oval(q, x - r * 0.25, y - r * 0.25, r * 0.55, r * 0.34, "rgba(255,255,250,.35)"); return; }
    if (d.art === "kies") { oval(q, x, y, 0.62 * d.gr, 0.46 * d.gr, d.w < 0.5 ? "rgba(196,180,150,.62)" : "rgba(176,160,132,.62)"); return; }
    if (d.art === "zaun") { const dx = d.x2 - d.x, dy = d.y2 - d.y, [ux, uy] = view.quer ? [dy, dx] : [dx, dy]; linie(q, [[x + 0.14, y + 0.12], [x + ux + 0.14, y + uy + 0.12]], 0.22, "rgba(24,26,30,.26)"); for (const h of [0.34, 0.74]) linie(q, [[x, y - h], [x + ux, y + uy - h]], 0.15, "#e9e0cc"); for (const i of [0, 0.5]) { const a = x + ux * i, b = y + uy * i; kasten(q, a - 0.13, b - 1.02, 0.26, 1.08, "#f6f0e2"); kasten(q, a + 0.05, b - 1.02, 0.08, 1.08, "rgba(90,70,60,.35)"); } return; }
    if (d.art === "mauer") { const r = 0.62 * d.gr; oval(q, x + 0.18, y + 0.22, r, r * 0.8, "rgba(30,24,26,.32)"); oval(q, x, y, r, r * 0.78, ["#9b958a", "#aaa294", "#8c877f"][Math.floor(d.w * 3)]); oval(q, x - 0.15, y - 0.18, r * 0.6, r * 0.36, "rgba(255,252,240,.34)"); return; }
    const B2 = baumBild(BAUMART[d.t] === "herbst" && d.w < 0.25 ? "tanne" : BAUMART[d.t], Math.floor(d.w * 2.99)), gr = d.gr; q.drawImage(B2.c, x - B2.w / 2 * gr, y - B2.h * gr + 0.9 * gr, B2.w * gr, B2.h * gr);
  }
  // Bäume: einmal gemalt, dann gestempelt
  const baeume = new Map();
  function baumBild(art, n) {
    const schl = `${art}${n}`; let T = baeume.get(schl); if (T) return T; const w = 5.4, h = 6.6, k = Math.max(8, view.s * view.dpr * 1.1), c = leinwand(w * k, h * k), q = c.getContext("2d"), z = kern.wuerfel(n * 31 + art.length * 7 + 3); q.scale(k, k); q.translate(w / 2, h - 0.9); T = { c, w, h }; baeume.set(schl, T);
    q.fillStyle = "rgba(24,30,30,.28)"; q.beginPath(); q.ellipse(0.75, 0.15, 1.9, 0.72, -0.12, 0, TAU); q.fill();
    if (art === "tanne" || art === "schnee") {
      const F = art === "schnee" ? ["#33564f", "#416a60", "#547f72"] : [["#2f5a38", "#3d6e42", "#54894f"], ["#2b5540", "#38694a", "#4c8257"], ["#39603a", "#477645", "#609253"]][n], H = 4.6 + n * 0.3; kasten(q, -0.22, -0.7, 0.44, 0.9, "#5b4030");
      for (let i = 0; i < 4; i += 1) { const y = -0.5 - i * H * 0.22, b = 1.75 - i * 0.37, o = y - H * 0.36; vieleck(q, [[-b, y], [-b * 0.5, y + 0.22], [0, y + 0.05], [b * 0.5, y + 0.24], [b, y], [0, o]], F[0]); vieleck(q, [[-b, y], [-b * 0.5, y + 0.22], [-b * 0.1, y + 0.05], [0, o]], F[1]); vieleck(q, [[-b * 0.95, y - 0.02], [-b * 0.55, y + 0.1], [-b * 0.12, o + 0.5], [0, o]], F[2]); if (art === "schnee") { vieleck(q, [[-b * 0.95, y - 0.03], [-b * 0.4, y - 0.12], [b * 0.1, y - 0.3], [0.12, o], [-0.12, o]], "rgba(240,246,255,.9)"); } }
    } else {
      const F = art === "herbst" ? [["#a3491f", "#cf6a26", "#eb9438"], ["#a8741c", "#d69a26", "#f2c24c"], ["#8c3a22", "#b8502a", "#dd7b3c"]][n] : [["#4a7a32", "#659a40", "#8abb54"], ["#527f3a", "#6fa048", "#96c35e"], ["#446f3a", "#5d8f48", "#80b05a"]][n]; kasten(q, -0.25, -1.4, 0.5, 1.5, "#6a4c36");
      const bl = []; for (let i = 0; i < 13; i += 1) { const w2 = z() * TAU, r = Math.sqrt(z()) * 1.35; bl.push([Math.cos(w2) * r, -3.1 + Math.sin(w2) * r * 0.95, 0.62 + z() * 0.45]); } bl.sort((a, b) => b[1] - a[1]);
      for (const [x, y, r] of bl) kreis(q, x + 0.1, y + 0.16, r * 1.08, F[0]); for (const [x, y, r] of bl) kreis(q, x - 0.08, y - 0.08, r * 0.86, F[1]); for (const [x, y, r] of bl) if (x + y * 0.9 < -2.6) kreis(q, x - 0.2, y - 0.22, r * 0.5, F[2]);
    }
    return T;
  }

  // ---------------------------------------------------------------------------
  // Wasser und Erde: ein feines Bild, vier Punkte je Zelle, weich vergrössert
  // ---------------------------------------------------------------------------
  // Der Spiegel wird zwischen den Zellen gerechnet und mit dem feinen Boden verglichen: So folgt das Ufer
  // dem Gelände und nicht dem Raster.
  const nass = { c: null, q: null, im: null, F: null, zeilen: 0, y: 0 };
  const nassVon = new Int16Array(200), nassBis = new Int16Array(200); let PE = null, PF = null, PS = null, PN = null, PL = null, PU = null, PV = null, feucht = null, feuchtT = 0;
  function nassAnlegen() {
    nass.zeilen = Math.ceil(view.nach + view.vor) + 4; nass.c = leinwand(B * FQ, nass.zeilen * FQ); nass.q = nass.c.getContext("2d"); nass.im = nass.q.createImageData(nass.c.width, nass.c.height); nass.F = new Uint32Array(nass.im.data.buffer);
    const n = (B + 2) * (nass.zeilen + 4); PE = new Float32Array(n); PF = new Float32Array(n); PS = new Float32Array(n); PN = new Float32Array(n); PL = new Float32Array(n); PU = new Float32Array(n); PV = new Float32Array(n); feucht = new Float32Array(B * RI);
  }
  const GEW = []; for (let p = 0; p < FQ; p += 1) GEW.push((p + 0.5) / FQ);
  function maleNass(S) {
    const P = B + 2, ya = Math.floor(view.cam - view.vor) - 1, yb = Math.min(Math.ceil(view.cam + view.nach) + 1, ya + nass.zeilen - 2), n = yb - ya + 1, { F } = nass, W = B * FQ, f = K.TEILE * kern.HZ, { g: gg, d, e, n: nn, u, v } = S, dtF = state.zeit - feuchtT; feuchtT = state.zeit; const trocken = clamp(dtF, 0, 0.1) * 0.12;
    nass.y = ya; F.fill(0); nassVon.fill(99); nassBis.fill(-1);
    // Die groben Werte, mit einem Rand
    // Jenseits des gerechneten Ausschnitts (nur auf breiten Schirmen zu sehen) geht es weiter, wie es am Rand aufhört: Was dort
    // nass ist, bleibt es, und im Bachbett fliesst es randvoll.
    const spiegel = (y) => { const k = Math.floor(y / L), o = (y & RM) * B, i = o + clamp(Math.round(kern.bachX(kern.abschnitt(S.W, k), y)), 0, B - 1), voll = Math.min(-0.12, gg[i] + d[i]); return Float64Array.from({ length: B }, (_, x) => (d[o + x] > 0.03 ? gg[o + x] + d[o + x] : voll)); }, sp0 = ya <= S.y0 ? spiegel(S.y0 + 1) : null, sp1 = yb >= S.y1 - 1 ? spiegel(S.y1 - 3) : null;
    for (let j = -1; j <= n; j += 1) {
      const yy = ya + j; if (yy < S.y0 || yy >= S.y1) { const k = Math.floor(yy / L), bo = kern.bodenVon(S.W, k), a = (yy - k * L) * B, r = (j + 1) * P, l = yy < S.y0 ? sp0 : sp1; for (let x = -1; x <= B; x += 1) { const cx = clamp(x, 0, B - 1), sp = l[cx], w = sp - bo[a + cx], t = r + x + 1; PE[t] = PF[t] = PN[t] = PU[t] = 0; PL[t] = w > 0.02 ? sp : -99; PV[t] = w > 0.02 ? Math.min(0.16, w * 0.2) * f : 0; } continue; }
      const y = yy, o = (y & RM) * B, oo = (Math.max(S.y0, y - 1) & RM) * B, r = (j + 1) * P;
      for (let x = -1; x <= B; x += 1) { const cx = x < 0 ? 0 : x >= B ? B - 1 : x, i = o + cx, t = r + x + 1, w = d[i]; PF[t] = front.da ? clamp((w - front.vor[i]) * 3.4 - 0.12, 0, 0.62) : 0; PE[t] = e[i]; PN[t] = nn[i]; PL[t] = w > 0.006 ? gg[i] + w : -99; PU[t] = w > 0.006 ? (u[i] + (cx > 0 ? u[i - 1] : 0)) * 0.5 * f : 0; PV[t] = w > 0.006 ? (v[i] + v[oo + cx]) * 0.5 * f : 0; if (j >= 0 && j < n && x >= 0 && x < B) { const q = feucht[i]; feucht[i] = w > 0.03 ? 1 : q > trocken ? q - trocken : 0; } }
    }
    // Neben dem Wasser geht der Spiegel waagrecht weiter: Das Ufer entsteht dort, wo der Boden ihn schneidet.
    for (let j = 0; j < n + 2; j += 1) for (let x = 0; x < P; x += 1) { const t = j * P + x; if (PL[t] !== -99) continue; let a = 0, c = 0; for (let b = j > 0 ? -P : 0; b <= (j < n + 1 ? P : 0); b += P) for (let h = x > 0 ? -1 : 0; h <= (x < P - 1 ? 1 : 0); h += 1) { const q = PL[t + b + h]; if (q > -50) { a += q; c += 1; } } PN[t] += 0; if (c) PL[t] = a / c - 1000; }
    for (let j = 0; j < n + 2; j += 1) for (let x = 0; x < P; x += 1) { const t = j * P + x, lx = (PE[t + (x < P - 1 ? 1 : 0)] - PE[t - (x > 0 ? 1 : 0)]) * 0.5, ly = (PE[t + (j < n + 1 ? P : 0)] - PE[t - (j > 0 ? P : 0)]) * 0.5; PS[t] = view.quer ? ly * 0.62 + lx * 0.78 : lx * 0.62 + ly * 0.78; }
    const G1 = gegend(S.k), se = G1.seicht, ti = G1.tief, er = G1.erde, truebe = bildwert.truebe, braun = [98, 122, 92], schneeA = G1.schnee, nassA = 0.32 + 0.3 * schneeA, [na0, na1, na2] = misch([46, 40, 26], [104, 106, 74], schneeA);
    const zeit = state.zeit, ph1 = (zeit * 0.8) % 1, ph2 = (ph1 + 0.5) % 1, g1 = 1 - Math.abs(ph1 * 2 - 1), g2 = 1 - g1, s1 = (ph1 - 0.5) * 1.9 * FQ, s2 = (ph2 - 0.5) * 1.9 * FQ, q4 = view.quer;
    for (let j = 0; j <= n; j += 1) {
      const Y0 = (ya + j) * FQ - 2, zeile = (j * FQ - 2) * W;
      for (let x = 0; x <= B; x += 1) {
        const a = j * P + x, b = a + 1, c = a + P, h = c + 1; let la = PL[a], lb = PL[b], lc = PL[c], lh = PL[h]; const wasser = la > -50 || lb > -50 || lc > -50 || lh > -50, erde = PE[a] + PE[b] + PE[c] + PE[h] > 0.03;
        const cx = x > 0 ? x - 1 : 0, cy = x < B ? x : B - 1, yy = ya + j - 1, innen = yy >= S.y0 && yy < S.y1 - 1, o1 = (yy & RM) * B, o2 = ((yy + 1) & RM) * B, f0 = innen ? feucht[o1 + cx] : 0, f1 = innen ? feucht[o1 + cy] : 0, f2 = innen ? feucht[o2 + cx] : 0, f3 = innen ? feucht[o2 + cy] : 0, feu = f0 + f1 + f2 + f3 > 0.04; if (!wasser && !erde && !feu) continue;
        const bd = j >> 2; if (x < nassVon[bd]) nassVon[bd] = x; if (x > nassBis[bd]) nassBis[bd] = x; if (j > 0 && !(j & 3)) { if (x < nassVon[bd - 1]) nassVon[bd - 1] = x; if (x > nassBis[bd - 1]) nassBis[bd - 1] = x; }
        if (la < -500) la += 1000; if (lb < -500) lb += 1000; if (lc < -500) lc += 1000; if (lh < -500) lh += 1000;
        if (wasser) { const m = Math.max(la > -50 ? la : -99, lb > -50 ? lb : -99, lc > -50 ? lc : -99, lh > -50 ? lh : -99); if (la < -50) la = m; if (lb < -50) lb = m; if (lc < -50) lc = m; if (lh < -50) lh = m; }
        const lgx = (lb + lh - la - lc) * 0.5, lgy = (lc + lh - la - lb) * 0.5 - K.GEFAELLE, steil = wasser ? Math.sqrt(lgx * lgx + lgy * lgy) : 0;
        const ux = (PU[a] + PU[b] + PU[c] + PU[h]) * 0.25, uy = (PV[a] + PV[b] + PV[c] + PV[h]) * 0.25, tempo = Math.sqrt(ux * ux + uy * uy), ua = PU[a], ub = PU[b] - ua, uc = PU[c] - ua, ud = PU[h] - PU[b] - uc, va = PV[a], vb = PV[b] - va, vc = PV[c] - va, vd = PV[h] - PV[b] - vc;
        for (let q = 0; q < FQ; q += 1) {
          const Y = Y0 + q, yr = Y - ya * FQ; if (yr < 0 || yr >= n * FQ) continue; const ty = GEW[q], nb = Math.floor(Y / (ST * FQ)), fein = feinVon(S.W, nb), fo = (Y - nb * ST * FQ) * W;
          for (let p = 0; p < FQ; p += 1) {
            const X = x * FQ - 2 + p; if (X < 0 || X >= W) continue; const tx = GEW[p], aa = (1 - tx) * (1 - ty), bb = tx * (1 - ty), cc = (1 - tx) * ty, hh = tx * ty;
            const ko = KORN[(Y & NM) * NG + (X & NM)], ew = erde ? PE[a] * aa + PE[b] * bb + PE[c] * cc + PE[h] * hh : 0, bo = fein[fo + X]; let r = 0, gr = 0, bl = 0, al = 0;
            if (ew > 0.02) {
              al = (ew + (ko - 0.5) * 0.12 - 0.05) * 7; al = al < 0 ? 0 : al > 1 ? 1 : al; const nq = PN[a] * aa + PN[b] * bb + PN[c] * cc + PN[h] * hh, li = PS[a] * aa + PS[b] * bb + PS[c] * cc + PS[h] * hh; let he = (1.03 + li * 1.15) * (0.72 + ko * 0.2 + FLECK[((Y * 1.5) & NM) * NG + ((X * 1.5) & NM)] * 0.38) * (1 - Math.min(0.52, nq * 0.5)); if (nq > 0.85 && ko < 0.3) he *= 0.75; he = he < 0.3 ? 0.3 : he;
              r = er[0] * he * 1.02; gr = er[1] * he * 0.94; bl = er[2] * he * 0.86;
            }
            if (feu && al < 1) { let fe = (f0 * aa + f1 * bb + f2 * cc + f3 * hh + FLECK[((Y * 2) & NM) * NG + ((X * 2) & NM)] * 0.8 - 0.75) * 1.9; if (fe > 0) { fe = (fe > 1 ? 1 : fe) * nassA * (1 - al); const na = al + fe; r = (r * al + na0 * fe) / na; gr = (gr * al + na1 * fe) / na; bl = (bl * al + na2 * fe) / na; al = na; } }
            if (wasser) {
              const le = la * aa + lb * bb + lc * cc + lh * hh, t = le - bo - ew;
              if (t > 0.004) {
                const wx = ua + ub * tx + uc * ty + ud * hh, wy = va + vb * tx + vc * ty + vd * hh, i1 = ((Y * 1.5 - wy * s1) & NM) * NG + ((X * 1.5 - wx * s1) & NM), i2 = ((Y * 1.5 - wy * s2 + 31) & NM) * NG + ((X * 1.5 - wx * s2 + 97) & NM), ri = (FLECK[i1] * 0.5 + KORN[i1] * 0.5) * g1 + (FLECK[i2] * 0.5 + KORN[i2] * 0.5) * g2;
                let m = t * 1.05; m = m > 1 ? 1 : m; let wr = se[0] + (ti[0] - se[0]) * m, wg = se[1] + (ti[1] - se[1]) * m, wb = se[2] + (ti[2] - se[2]) * m; const tr = truebe * (0.5 + 0.3 * ri); wr += (braun[0] - wr) * tr; wg += (braun[1] - wg) * tr; wb += (braun[2] - wb) * tr;
                const gl = (ri - 0.5) * (30 + Math.min(40, tempo * 3.4)) + (q4 ? lgy * 0.62 + lgx * 0.78 : lgx * 0.62 + lgy * 0.78) * 130; wr += gl; wg += gl; wb += gl;
                // Schaum: wo es stürzt, wo es schiesst und ein feiner Saum am Ufer
                let sch = (ri + (front.da ? PF[a] * aa + PF[b] * bb + PF[c] * cc + PF[h] * hh : 0) + Math.min(0.4, steil * 0.55) + Math.min(0.2, tempo * 0.01) - 0.84) * 4.2; const saum = t < 0.09 ? (0.09 - t) * (3.5 + Math.min(4, tempo * 0.5)) * (0.4 + ri) : 0; if (saum > sch) sch = saum; sch = sch < 0 ? 0 : sch > 0.92 ? 0.92 : sch; wr += (244 - wr) * sch; wg += (250 - wg) * sch; wb += (250 - wb) * sch;
                let wa = t * 14; wa = wa > 1 ? 1 : wa; wa *= 0.62 + 0.36 * (t > 0.5 ? 1 : t * 2); if (sch > 0) wa += (1 - wa) * sch * wa; const na = wa + al * (1 - wa); r = (wr * wa + r * al * (1 - wa)) / na; gr = (wg * wa + gr * al * (1 - wa)) / na; bl = (wb * wa + bl * al * (1 - wa)) / na; al = na;
              }
            }
            if (al > 0.01) F[zeile + q * W + X] = ((al * 255) << 24) | ((bl < 0 ? 0 : bl > 255 ? 255 : bl) << 16) | ((gr < 0 ? 0 : gr > 255 ? 255 : gr) << 8) | (r < 0 ? 0 : r > 255 ? 255 : r);
          }
        }
      }
    }
    nass.q.putImageData(nass.im, 0, 0, 0, 0, W, n * FQ);
    const z = view.s * view.dpr / FQ, l = (view.lx + (ya - view.cam) * view.s) * view.dpr, qx = view.qx * view.dpr; g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "low";
    // Nur malen, wo etwas nass ist: Das spart auf kleinen Geräten die Hälfte.
    { const s = view.s, d = view.dpr, ab = (v) => Math.floor(v * d) / d; g.beginPath(); for (let b = 0; b * 4 <= n; b += 1) { if (nassBis[b] < 0) continue; const l0 = ab(view.lx + (ya + b * 4 - 0.5 - view.cam) * s), l1 = ab(view.lx + (ya + b * 4 + 3.5 - view.cam) * s), a0 = ab(view.qx + (nassVon[b] - 1) * s), a1 = ab(view.qx + (nassBis[b] + 1) * s); if (q4) g.rect(l0, a0, l1 - l0, a1 - a0); else g.rect(a0, l0, a1 - a0, l1 - l0); } g.clip(); }
    if (q4) g.transform(0, z / view.dpr, z / view.dpr, 0, l / view.dpr, qx / view.dpr); else g.transform(z / view.dpr, 0, 0, z / view.dpr, qx / view.dpr, l / view.dpr); g.drawImage(nass.c, 0, 0, W, n * FQ, 0, 0, W, n * FQ); g.restore();
  }
  function feinVon(W, n) { const q = stuecke.get(n); return q ? q.fein : stueckDa(W, n).fein; }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Häuser, Räder, Brücken, Bagger. Alles in Zellen, Nullpunkt unten in der Mitte.
  // ---------------------------------------------------------------------------
  const DING = {};
  function ding(name, w, h, unten, mal) { const k = view.s * view.dpr, c = leinwand(w * k, h * k), q = c.getContext("2d"); q.scale(k, k); q.translate(w / 2, h - unten); q.lineJoin = q.lineCap = "round"; mal(q); DING[name] = { c, w, h, unten }; }
  function setz(name, x, y, gr = 1, deck = 1) { const D = DING[name]; if (!D) return; const s = view.s * gr; if (deck < 1) g.globalAlpha = deck; const d = view.dpr, X = x - D.w * s / 2, Y = y - (D.h - D.unten) * s; if (gr === 1) g.drawImage(D.c, Math.round(X * d) / d, Math.round(Y * d) / d, D.c.width / d, D.c.height / d); else g.drawImage(D.c, X, Y, D.w * s, D.h * s); if (deck < 1) g.globalAlpha = 1; }
  // Ein Haus schräg von oben: Giebel nach vorn, das Dach läuft nach hinten. o: Farben und Masse
  function hausMalen(q, o) {
    const b = o.b || 3.3, h = o.h || 2.5, f = o.first || 4.6, t = o.t || 2.7, u = 0.75, hell = o.dach, dunkel = o.dach2, wand = o.wand;
    vieleck(q, [[-b - 0.3, 0.25], [b + 0.5, 0.25], [b + 2.1, -0.7], [b + 2.1, -t - 0.4], [b, -t]], "rgba(20,26,34,.28)");
    // Dachflächen
    vieleck(q, [[0, -f - 0.5], [-b - u, -h + 0.25], [-b - u, -h + 0.25 - t], [0, -f - 0.5 - t]], hell); vieleck(q, [[0, -f - 0.5], [b + u, -h + 0.25], [b + u, -h + 0.25 - t], [0, -f - 0.5 - t]], dunkel);
    q.lineWidth = 0.09; for (let i = 1; i < 6; i += 1) { const a = i / 6; q.strokeStyle = "rgba(30,16,14,.20)"; q.beginPath(); q.moveTo(-(b + u) * a, -f - 0.5 + (f - h + 0.75) * a); q.lineTo(-(b + u) * a, -f - 0.5 + (f - h + 0.75) * a - t); q.stroke(); q.strokeStyle = "rgba(20,10,12,.24)"; q.beginPath(); q.moveTo((b + u) * a, -f - 0.5 + (f - h + 0.75) * a); q.lineTo((b + u) * a, -f - 0.5 + (f - h + 0.75) * a - t); q.stroke(); }
    if (o.schnee) { vieleck(q, [[0, -f - 0.62], [-b - u, -h + 0.1], [-b - u, -h + 0.1 - t * 0.9], [0, -f - 0.6 - t]], "rgba(238,245,255,.95)"); vieleck(q, [[0, -f - 0.62], [b * 0.9, -h - 0.5], [b * 0.9, -h - 0.5 - t * 0.9], [0, -f - 0.6 - t]], "rgba(206,220,242,.95)"); }
    // Kamin
    kasten(q, 1.1, -f - 1.9, 0.75, 1.7, o.kamin || "#8b6b5c"); kasten(q, 1.55, -f - 1.9, 0.3, 1.6, "rgba(0,0,0,.22)"); kasten(q, 0.98, -f - 2.05, 1, 0.3, "#5b4740");
    // Front
    vieleck(q, [[-b, 0], [b, 0], [b, -h], [0, -f], [-b, -h]], wand); q.save(); vieleck(q, [[-b, 0], [b, 0], [b, -h], [0, -f], [-b, -h]]); q.clip();
    if (o.holz) { q.lineWidth = 0.07; q.strokeStyle = "rgba(50,24,12,.32)"; for (let y = -0.5; y > -f; y -= 0.48) linie(q, [[-b, y], [b, y]], 0.07, "rgba(50,24,12,.32)"); }
    if (o.sockel) kasten(q, -b, -0.85, 2 * b, 0.95, o.sockel);
    const v = q.createLinearGradient(-b, 0, b, 0); v.addColorStop(0, "rgba(255,246,220,.20)"); v.addColorStop(0.6, "rgba(255,246,220,0)"); v.addColorStop(1, "rgba(30,20,50,.20)"); q.fillStyle = v; q.fillRect(-b, -f, 2 * b, f); vieleck(q, [[-b, -h + 0.1], [0, -f + 0.1], [b, -h + 0.1], [b, -h + 0.6], [0, -f + 0.75], [-b, -h + 0.6]], "rgba(24,14,24,.26)"); q.restore();
    // Dachkante vorn
    linie(q, [[-b - u, -h + 0.28], [0, -f - 0.45]], 0.34, o.rand || "#5b3626"); linie(q, [[0, -f - 0.45], [b + u, -h + 0.28]], 0.34, o.rand2 || "#45281e"); if (o.schnee) { linie(q, [[-b - u, -h + 0.1], [0, -f - 0.62]], 0.3, "#f2f7ff"); linie(q, [[0, -f - 0.62], [b + u, -h + 0.1]], 0.3, "#dbe6f8"); }
    const fenster = o.fenster || [[-1.95, -1.9], [1.95, -1.9], [0, -3.35]];
    for (const [x, y] of fenster) { if (o.laden) { kasten(q, x - 0.92, y - 0.5, 0.36, 1, o.laden); kasten(q, x + 0.56, y - 0.5, 0.36, 1, o.laden); } kasten(q, x - 0.55, y - 0.55, 1.1, 1.1, "#f4ead8"); kasten(q, x - 0.44, y - 0.44, 0.88, 0.88, "#3c5264"); vieleck(q, [[x - 0.44, y + 0.2], [x + 0.2, y - 0.44], [x - 0.44, y - 0.44]], "rgba(200,228,240,.55)"); kasten(q, x - 0.05, y - 0.44, 0.1, 0.88, "#f4ead8"); if (o.blumen && y > -2.6) { kasten(q, x - 0.62, y + 0.5, 1.24, 0.26, "#6b4630"); for (let i = 0; i < 5; i += 1) kreis(q, x - 0.5 + i * 0.25, y + 0.46, 0.17, i % 2 ? "#e2483f" : "#f07a54"); } }
    if (o.tuer !== null) { kasten(q, -0.62, -1.75, 1.24, 1.75, o.rahmen || "#f0e2c8"); kasten(q, -0.48, -1.62, 0.96, 1.62, o.tuer || "#6d3f28"); kreis(q, 0.3, -0.8, 0.08, "#e8c46a"); }
  }
  const schild = (q, x, y, w, t, f = "#fff4da", s = "#5a3320") => { kasten(q, x - w / 2 - 0.08, y - 0.43, w + 0.16, 0.96, "rgba(20,10,10,.35)"); kasten(q, x - w / 2, y - 0.48, w, 0.92, f); q.fillStyle = s; q.font = "800 0.72px system-ui, sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.save(); const m = q.measureText(t).width; if (m > w - 0.3) { q.translate(x, y); q.scale((w - 0.3) / m, 1); q.fillText(t, 0, 0.02); } else q.fillText(t, x, y + 0.02); q.restore(); };
  const HAUS = {
    kaeserei: (q) => { hausMalen(q, { wand: "#a8683a", holz: 1, sockel: "#cfc4b2", dach: "#8c5a3c", dach2: "#6b4230", laden: "#3f7a4e", blumen: 1 }); kreis(q, 0, -3.5, 0.72, "#b8862a"); kreis(q, -0.06, -3.56, 0.62, "#f2c84a"); for (const [x, y] of [[-0.25, -3.7], [0.2, -3.45], [-0.05, -3.25]]) kreis(q, x, y, 0.1, "#c99a2c"); },
    alphuette: (q) => { hausMalen(q, { b: 3, h: 2, first: 3.9, wand: "#8d5c38", holz: 1, sockel: "#a9a396", dach: "#9c8e7c", dach2: "#786c5e", fenster: [[-1.75, -1.55], [1.75, -1.55]], laden: "#b23b32", blumen: 1 }); for (const [x, y] of [[-1.6, -4.9], [-2.6, -3.9], [1.5, -4.6], [2.6, -3.6]]) oval(q, x, y, 0.34, 0.22, "#6e675c"); linie(q, [[-0.8, -2.9], [0.8, -2.9]], 0.16, "#e9dcc0"); kreis(q, 0, -2.75, 0.26, "#d8b04a"); },
    baeckerei: (q) => { hausMalen(q, { wand: "#f4e6ca", dach: "#c65a3c", dach2: "#9c4230", laden: "#7b4a2e", sockel: "#d8c6a6", fenster: [[0, -3.25]] }); kasten(q, -2.9, -1.7, 1.9, 1.3, "#4a3a34"); kasten(q, 1, -1.7, 1.9, 1.3, "#4a3a34"); for (const a of [-2.9, 1]) { for (let i = 0; i < 3; i += 1) oval(q, a + 0.4 + i * 0.55, -0.7, 0.26, 0.18, "#d99a4e"); for (let i = 0; i < 5; i += 1) vieleck(q, [[a - 0.1 + i * 0.42, -1.95], [a + 0.32 + i * 0.42, -1.95], [a + 0.32 + i * 0.42, -1.3], [a - 0.1 + i * 0.42, -1.3]], i % 2 ? "#fff6ea" : "#d2483e"); } q.lineWidth = 0.2; q.strokeStyle = "#b8742c"; q.beginPath(); q.arc(-0.28, -4.25, 0.3, 0, TAU); q.moveTo(0.58, -4.25); q.arc(0.28, -4.25, 0.3, 0, TAU); q.stroke(); },
    schule: (q) => { hausMalen(q, { wand: "#f0cf7a", dach: "#a85440", dach2: "#803c30", sockel: "#cbb99a", laden: "#5b7f92", fenster: [[-2.2, -1.75], [2.2, -1.75]] }); kasten(q, -0.55, -8.7, 1.1, 1.5, "#f4e2b2"); vieleck(q, [[-0.85, -8.6], [0, -9.7], [0.85, -8.6]], "#803c30"); kreis(q, 0, -7.95, 0.3, "#c8963a"); kreis(q, 0, -3.35, 0.66, "#5a4636"); kreis(q, 0, -3.35, 0.54, "#fffaf0"); linie(q, [[0, -3.35], [0, -3.75]], 0.1, "#2c2420"); linie(q, [[0, -3.35], [0.28, -3.2]], 0.1, "#2c2420"); },
    post: (q) => { hausMalen(q, { wand: "#f6efe0", dach: "#8a8f98", dach2: "#666b76", sockel: "#b9b6ae", laden: "#d8a420", fenster: [[-2.1, -1.8], [2.1, -1.8]] }); schild(q, 0, -3.1, 2.4, "POST", "#f2c21a", "#2a2420"); kasten(q, 0.95, -0.95, 0.55, 0.95, "#e0ae14"); kasten(q, 1.03, -0.8, 0.39, 0.1, "#4a3a10"); },
    forsthaus: (q) => { hausMalen(q, { wand: "#ece4cc", dach: "#57704c", dach2: "#3f563a", sockel: "#a8a08e", laden: "#3d6a3c", blumen: 1, fenster: [[-1.95, -1.85], [1.95, -1.85]] }); q.lineWidth = 0.15; q.strokeStyle = "#6b4a2e"; for (const s of [-1, 1]) { q.beginPath(); q.moveTo(0, -3); q.quadraticCurveTo(s * 0.9, -3.1, s * 0.85, -4); q.moveTo(s * 0.55, -3.16); q.lineTo(s * 0.45, -3.7); q.stroke(); } kreis(q, 0, -2.95, 0.24, "#8a6240"); },
    jagd: (q) => { hausMalen(q, { b: 3, h: 2.1, first: 4.1, wand: "#6f4a30", holz: 1, sockel: "#8e887c", dach: "#a2703e", dach2: "#7a502e", fenster: [[-1.75, -1.6], [1.75, -1.6]], laden: "#a83a2e" }); for (let i = 0; i < 4; i += 1) kreis(q, -2.7 + (i % 2) * 0.55 + 0.1, -0.3 - Math.floor(i / 2) * 0.5, 0.27, i % 2 ? "#c99660" : "#b9824e"); q.lineWidth = 0.13; q.strokeStyle = "#e8dcc0"; for (const s of [-1, 1]) { q.beginPath(); q.moveTo(0, -2.7); q.quadraticCurveTo(s * 0.7, -2.8, s * 0.65, -3.5); q.stroke(); } },
    skihuette: (q) => { hausMalen(q, { b: 3.1, h: 1.6, first: 5, t: 2.5, wand: "#9a5d34", holz: 1, sockel: "#b4b2ae", dach: "#70503e", dach2: "#543a30", fenster: [[-1.7, -1.35], [1.7, -1.35], [0, -3.1]], laden: "#c03c34", schnee: 1 }); for (const [x, f] of [[-2.8, "#d8453c"], [-2.5, "#d8453c"], [2.55, "#3a7fc0"], [2.85, "#3a7fc0"]]) { linie(q, [[x, 0], [x, -2.3]], 0.17, f); } },
    hotel: (q) => { hausMalen(q, { b: 3.6, h: 3.5, first: 5.4, wand: "#f4ecdf", dach: "#5a6a80", dach2: "#434f62", sockel: "#b8b0a4", schnee: 1, laden: "#4a7a9a", fenster: [[-2.3, -1.45], [2.3, -1.45], [-1.5, -3], [1.5, -3]] }); kasten(q, -2.9, -2.35, 5.8, 0.2, "#7b5a44"); for (let i = 0; i < 15; i += 1) kasten(q, -2.85 + i * 0.4, -2.95, 0.09, 0.6, "#8a6650"); schild(q, 0, -4.1, 2.5, "HOTEL", "#2f4a66", "#ffe9b0"); },
    krone: (q) => { hausMalen(q, { b: 3.5, wand: "#f2dcb4", dach: "#8c4636", dach2: "#6a3228", sockel: "#a89880", laden: "#8a2f34", blumen: 1, fenster: [[-2.1, -1.8], [2.1, -1.8]] }); for (const x of [-3.2, -1.1, 1.1, 3.2]) linie(q, [[x, 0], [x, -2.5]], 0.16, "#7a4c30"); linie(q, [[-3.4, -2.5], [3.4, -2.5]], 0.18, "#7a4c30"); vieleck(q, [[-0.8, -3], [0.8, -3], [0.95, -4], [0.4, -3.55], [0, -4.2], [-0.4, -3.55], [-0.95, -4]], "#f0bf3c"); },
    feuerwehr: (q) => { hausMalen(q, { b: 3.6, h: 2.7, wand: "#eee6da", dach: "#a03a32", dach2: "#782a26", sockel: "#a6a29a", fenster: [[0, -3.5]], tuer: null }); for (const x of [-1.75, 1.75]) { kasten(q, x - 1.45, -2.2, 2.9, 2.2, "#b8322a"); for (let i = 0; i < 4; i += 1) kasten(q, x - 1.35, -2.05 + i * 0.52, 2.7, 0.1, "rgba(60,8,8,.45)"); for (let i = 0; i < 3; i += 1) kasten(q, x - 1.05 + i * 0.75, -1.75, 0.55, 0.42, "#bfe0ea"); } schild(q, 0, -2.62, 3.6, "FEUERWEHR", "#fff6ea", "#a82a24"); },
    hallenbad: (q) => { const b = 3.9; vieleck(q, [[-b, 0.25], [b + 0.5, 0.25], [b + 1.9, -0.7], [b + 1.9, -3.4], [b, -3]], "rgba(20,26,34,.28)"); vieleck(q, [[-b - 0.3, -2.4], [b + 0.3, -2.4], [b + 0.3, -6.2], [-b - 0.3, -6.2]], "#d7dde2"); for (let i = 0; i < 3; i += 1) { kasten(q, -3.3 + i * 2.3, -5.7, 1.9, 2.6, "#7fc4d8"); vieleck(q, [[-3.3 + i * 2.3, -4], [-1.9 + i * 2.3, -5.7], [-3.3 + i * 2.3, -5.7]], "rgba(255,255,255,.5)"); } kasten(q, -b, -2.4, 2 * b, 2.4, "#e9eef0"); kasten(q, -3.5, -1.9, 7, 1.5, "#58b2cc"); for (let i = 0; i < 6; i += 1) kasten(q, -3.5 + i * 1.33, -1.9, 0.12, 1.5, "#f4f8f8"); kasten(q, -0.7, -1.7, 1.4, 1.7, "#39586a"); kasten(q, -b - 0.3, -2.7, 2 * b + 0.6, 0.45, "#aab4bc"); schild(q, 0, -2.75, 4.6, "HALLENBAD", "#1f7fa4", "#ffffff"); },
  };
  const RADHAUS = {
    muehle: (q) => { hausMalen(q, { b: 2.9, h: 2.4, first: 4.3, t: 2.4, wand: "#e9dcc0", dach: "#a8764a", dach2: "#805636", sockel: "#9d968a", laden: "#8a5a34", fenster: [[-1.6, -1.8], [1.7, -1.8], [0, -3.1]] }); for (const [x, y] of [[-2.3, -0.3], [-1.55, -0.3], [-1.95, -0.85]]) { oval(q, x, y, 0.46, 0.4, "#c9b48e"); oval(q, x - 0.08, y - 0.08, 0.36, 0.3, "#efe2c4"); } },
    saege: (q) => { hausMalen(q, { b: 3, h: 2.5, first: 4, t: 2.5, wand: "#b07a48", holz: 1, dach: "#8a8078", dach2: "#68605a", sockel: "#8d6844", fenster: [], tuer: null }); kasten(q, -2.3, -2, 4.6, 2, "#3b2a24"); for (let i = 0; i < 3; i += 1) { kasten(q, -2.2, -0.45 - i * 0.42, 2.7, 0.3, i % 2 ? "#dcae70" : "#e9c48a"); } q.save(); q.translate(1.25, -0.85); q.beginPath(); for (let i = 0; i < 24; i += 1) { const w = i / 24 * TAU, r = i % 2 ? 0.95 : 0.76; q.lineTo(Math.cos(w) * r, Math.sin(w) * r); } q.closePath(); q.fillStyle = "#c9d0d6"; q.fill(); kreis(q, 0, 0, 0.2, "#59626a"); q.restore(); for (let i = 0; i < 3; i += 1) { kreis(q, 2.3 - i * 0.62, 0.1, 0.34, "#8a5c38"); kreis(q, 2.3 - i * 0.62, 0.1, 0.24, "#e0b47c"); } },
    kraftwerk: (q) => { const b = 3; vieleck(q, [[-b, 0.25], [b + 0.5, 0.25], [b + 1.9, -0.7], [b + 1.9, -3.6], [b, -3]], "rgba(20,26,34,.28)"); kasten(q, -b - 0.2, -5.7, 2 * b + 0.4, 2.7, "#aeb6ba"); kasten(q, -b - 0.2, -5.7, 2 * b + 0.4, 0.3, "#c9d0d2"); kasten(q, -b, -3.1, 2 * b, 3.1, "#d2cabc"); kasten(q, b - 1, -3.1, 1, 3.1, "rgba(30,24,50,.14)"); kasten(q, -b, -0.6, 2 * b, 0.6, "#8f8a80"); for (const x of [-1.9, 0, 1.9]) { q.beginPath(); q.arc(x, -1.7, 0.62, Math.PI, 0); q.lineTo(x + 0.62, -0.7); q.lineTo(x - 0.62, -0.7); q.closePath(); q.fillStyle = "#3d5866"; q.fill(); linie(q, [[x, -2.3], [x, -0.7]], 0.08, "#d2cabc"); linie(q, [[x - 0.6, -1.5], [x + 0.6, -1.5]], 0.08, "#d2cabc"); } for (const x of [-1.6, 0, 1.6]) { linie(q, [[x, -5], [x, -6.4]], 0.16, "#5a6268"); for (let i = 0; i < 3; i += 1) kasten(q, x - 0.3, -5.6 - i * 0.32, 0.6, 0.18, "#8d4a34"); } linie(q, [[-1.6, -6.4], [1.6, -6.4]], 0.09, "#33393e"); vieleck(q, [[0.15, -5.0], [-0.45, -4.05], [-0.05, -4.05], [-0.2, -3.3], [0.5, -4.35], [0.08, -4.35]], "#f4c62e"); },
  };
  // Räder: Kranz, Speichen, Schaufeln – einmal gemalt, gedreht aufgelegt
  const RR = 3.05;
  function radMalen(q, metall) {
    const F = metall ? ["#33505f", "#5f8496", "#8fb4c2"] : ["#4d2f1e", "#8a5a36", "#b98250"]; for (let i = 0; i < 12; i += 1) { q.save(); q.rotate(i / 12 * TAU); kasten(q, RR * 0.74, -0.14, RR * 0.34, 0.28, F[0]); kasten(q, RR * 0.76, -0.34, RR * 0.24, 0.2, F[2]); q.restore(); }
    q.lineWidth = 0.42; q.strokeStyle = F[0]; q.beginPath(); q.arc(0, 0, RR * 0.8, 0, TAU); q.stroke(); q.lineWidth = 0.26; q.strokeStyle = F[1]; q.beginPath(); q.arc(-0.03, -0.03, RR * 0.8, 0, TAU); q.stroke(); q.lineWidth = 0.1; q.strokeStyle = F[2]; q.beginPath(); q.arc(-0.06, -0.06, RR * 0.84, Math.PI * 0.95, Math.PI * 1.75); q.stroke();
    for (let i = 0; i < 6; i += 1) { q.save(); q.rotate(i / 6 * TAU + 0.26); kasten(q, 0, -0.16, RR * 0.78, 0.32, F[0]); kasten(q, 0, -0.13, RR * 0.78, 0.16, F[1]); q.restore(); } kreis(q, 0, 0, 0.56, F[0]); kreis(q, -0.05, -0.05, 0.4, F[2]); kreis(q, 0, 0, 0.16, F[0]);
  }
  function dingeMalen() {
    for (const [n, f] of Object.entries(HAUS)) ding(n, 12.5, 11, 0.9, f); for (const [n, f] of Object.entries(RADHAUS)) ding(n, 11.5, 9.5, 0.9, f);
    ding("rad0", 7.2, 7.2, 3.6, (q) => radMalen(q, false)); ding("rad1", 7.2, 7.2, 3.6, (q) => radMalen(q, true));
    // Die gedeckte Brücke steht über dem Engpass zwischen zwei Talstücken.
    const br = (q, laenge) => { vieleck(q, [[-laenge, 0.7], [laenge, 0.7], [laenge + 1, 1.5], [-laenge + 1, 1.5]], "rgba(16,22,30,.35)"); kasten(q, -laenge, -1.5, 2 * laenge, 2.1, "#7c4c2e"); for (let i = 0; i < laenge * 4; i += 1) kasten(q, -laenge + i * 0.5, -1.5, 0.07, 2.1, "rgba(40,18,8,.4)"); kasten(q, -laenge, -0.9, 2 * laenge, 0.62, "#2c1c16"); for (let i = 0; i <= laenge; i += 1) kasten(q, -laenge + i * 2 - 0.1, -1.1, 0.3, 1.2, "#94603a"); vieleck(q, [[-laenge - 0.7, -1.1], [laenge + 0.7, -1.1], [laenge + 0.35, -2.9], [-laenge - 0.35, -2.9]], "#9b5a40"); vieleck(q, [[-laenge - 0.35, -2.9], [laenge + 0.35, -2.9], [laenge + 0.6, -4], [-laenge - 0.6, -4]], "#7a4232"); for (let i = 0; i < laenge * 2.6; i += 1) linie(q, [[-laenge + i * 0.8, -1.15], [-laenge + 0.1 + i * 0.79, -2.85]], 0.06, "rgba(40,14,10,.3)"); linie(q, [[-laenge - 0.4, -2.9], [laenge + 0.4, -2.9]], 0.24, "#c07a58"); };
    ding("bruecke", 17, 7.5, 1.8, (q) => br(q, 7)); ding("bruecke2", 9, 17, 1.6, (q) => { vieleck(q, [[-2, 0.3], [2.1, 0.3], [3.2, 1.1], [3.2, -12.6], [2, -13.4]], "rgba(16,22,30,.35)"); vieleck(q, [[0, -14.2], [-2.5, -13.2], [-2.5, 0.2 - 1.5], [0, -2.6]], "#a5624a"); vieleck(q, [[0, -14.2], [2.5, -13.2], [2.5, 0.2 - 1.5], [0, -2.6]], "#7a4232"); for (let i = 0; i < 14; i += 1) { linie(q, [[0, -2.7 - i * 0.82], [-2.5, -1.5 - i * 0.84]], 0.06, "rgba(40,14,10,.3)"); linie(q, [[0, -2.7 - i * 0.82], [2.5, -1.5 - i * 0.84]], 0.06, "rgba(30,10,8,.35)"); } vieleck(q, [[-2, 0.3], [2, 0.3], [2, -1.5], [0, -2.5], [-2, -1.5]], "#7c4c2e"); vieleck(q, [[-1.25, 0.3], [1.25, 0.3], [1.25, -0.9], [0, -1.6], [-1.25, -0.9]], "#2c1c16"); linie(q, [[-2.5, -1.35], [0, -2.5], [2.5, -1.35]], 0.28, "#c07a58"); });
    // Baumstämme, ganz und zersplittert
    const stamm = (q, a, b) => { oval(q, (a + b) / 2 + 0.2, 0.45, (b - a) / 2 + 0.3, 0.5, "rgba(10,30,40,.3)"); kasten(q, a, -0.62, b - a, 1.2, "#5d3d28"); kasten(q, a, -0.62, b - a, 0.5, "#8a5e3c"); kasten(q, a, -0.5, b - a, 0.14, "#a97c52"); for (let i = a + 0.5; i < b; i += 0.9) kasten(q, i, -0.05, 0.5, 0.1, "rgba(30,14,8,.5)"); oval(q, b, 0, 0.32, 0.6, "#d9ae78"); oval(q, b, 0, 0.18, 0.36, "#b98652"); oval(q, a, 0, 0.3, 0.6, "#5d3d28"); };
    ding("stamm", 9, 3, 1.5, (q) => { linie(q, [[-1, -0.4], [-1.6, -1.2]], 0.3, "#6e4a30"); stamm(q, -3.5, 3.5); linie(q, [[1.3, 0.3], [2, 1.1]], 0.3, "#6e4a30"); }); ding("stuecke", 9, 4, 2, (q) => { q.save(); q.rotate(0.3); stamm(q, -3.4, -0.5); vieleck(q, [[-0.6, -0.6], [0.3, -0.3], [-0.3, 0], [0.4, 0.3], [-0.6, 0.6]], "#d9ae78"); q.restore(); q.save(); q.rotate(-0.25); stamm(q, 0.9, 3.5); q.restore(); });
    ding("stein0", 2, 2, 1, (q) => { oval(q, 0.1, 0.2, 0.62, 0.44, "rgba(24,16,12,.4)"); oval(q, 0, 0, 0.56, 0.42, "#8d877c"); oval(q, -0.12, -0.12, 0.34, 0.2, "#b9b3a6"); }); ding("stein1", 2, 2, 1, (q) => { oval(q, 0.08, 0.16, 0.44, 0.34, "rgba(24,16,12,.4)"); oval(q, 0, 0, 0.4, 0.32, "#a08a70"); oval(q, -0.1, -0.1, 0.22, 0.14, "#c9b294"); }); ding("zweig", 2.4, 2, 1, (q) => { linie(q, [[-0.8, 0.2], [0.1, -0.05], [0.9, -0.3]], 0.16, "#5b3c24"); linie(q, [[0.1, -0.05], [0.5, 0.3]], 0.1, "#5b3c24"); });
    // Sandsäcke, zugebunden mal links, mal rechts, trocken und durchnässt
    for (const [name, s, rand, mitte, licht] of [["sack0", 1, "#6f5836", "#b89a68", "#dcc595"], ["sack1", -1, "#67553a", "#a99069", "#cdb991"], ["sacknass0", 1, "#3f3122", "#7d6646", "#9a8159"], ["sacknass1", -1, "#3a2e22", "#725e44", "#8f7856"]]) ding(name, 2.8, 2, 1, (q) => {
      oval(q, 0.1, 0.26, 1.16, 0.6, "rgba(24,16,12,.42)"); q.rotate(s * 0.07); oval(q, 0, 0, 1.14, 0.62, rand); oval(q, 0, -0.03, 1.04, 0.53, mitte); oval(q, -0.14, -0.16, 0.74, 0.27, licht);
      linie(q, [[s * 0.7, -0.36], [s * 0.62, 0.02], [s * 0.72, 0.38]], 0.11, rand); linie(q, [[s * 1, -0.1], [s * 1.24, -0.3]], 0.16, rand); linie(q, [[-s * 0.5, 0.3], [-s * 0.2, 0.36]], 0.07, rand);
    });
    baggerMalen(); leuteMalen();
  }
  function baggerMalen() {
    ding("bagger", 8, 7, 1, (q) => { oval(q, 0.4, 0.1, 2.9, 0.7, "rgba(16,20,26,.35)"); q.beginPath(); q.roundRect(-2.4, -1, 4.6, 1.1, 0.5); q.fillStyle = "#2d2c30"; q.fill(); for (let i = 0; i < 5; i += 1) kreis(q, -1.9 + i * 0.92, -0.45, 0.32, "#5a5a62"); kasten(q, -2.3, -2.4, 3.4, 1.5, "#d99a1c"); kasten(q, -2.3, -2.4, 3.4, 0.45, "#f6c23c"); kasten(q, -2.3, -2.4, 0.7, 1.5, "#a87414"); vieleck(q, [[-0.5, -2.3], [1.3, -2.3], [1.3, -3.4], [0.9, -4.3], [-0.5, -4.3]], "#f0b428"); vieleck(q, [[-0.2, -2.5], [1.05, -2.5], [1.05, -3.35], [0.72, -4], [-0.2, -4]], "#a6d2dc"); kreis(q, 0.35, -3.1, 0.34, "#f0bf98"); kasten(q, -0.05, -3.62, 0.8, 0.28, "#d2483e"); });
  }
  // Leute: Kopf, Jacke, Beine; die Arme kommen beim Malen dazu.
  const LEUTE = [["#d2483e", "#f0bf98", "#5b3a26"], ["#3a78b0", "#e9b48c", "#2c2420"], ["#e0a42c", "#f3c8a4", "#a8602c"], ["#5a8a4a", "#c98e64", "#1f1a1a"], ["#8a5aa0", "#f0bf98", "#d8b25a"]];
  function leuteMalen() { LEUTE.forEach(([jacke, haut, haar], i) => ding(`leut${i}`, 2.4, 3.4, 0.3, (q) => { oval(q, 0.15, 0, 0.6, 0.2, "rgba(16,20,26,.3)"); kasten(q, -0.34, -0.85, 0.28, 0.85, "#34405a"); kasten(q, 0.06, -0.85, 0.28, 0.85, "#2c3750"); q.beginPath(); q.roundRect(-0.52, -1.9, 1.04, 1.2, 0.3); q.fillStyle = jacke; q.fill(); kreis(q, 0, -2.3, 0.44, haut); q.beginPath(); q.arc(0, -2.38, 0.46, Math.PI * 0.95, Math.PI * 2.05); q.fillStyle = haar; q.fill(); kreis(q, -0.15, -2.22, 0.06, "#2a2024"); kreis(q, 0.17, -2.22, 0.06, "#2a2024"); })); }
  // Regenschirm, offen, in Bildpunkten um (x, y)
  function schirm(x, y, r, f) { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.quadraticCurveTo(x + r * 0.66, y - r * 0.28, x + r * 0.33, y); g.quadraticCurveTo(x, y - r * 0.28, x - r * 0.33, y); g.quadraticCurveTo(x - r * 0.66, y - r * 0.28, x - r, y); g.fill(); g.strokeStyle = "rgba(20,10,20,.28)"; g.lineWidth = Math.max(1, r * 0.06); g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x - r * 0.4, y - r * 0.6, x - r * 0.33, y); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.4, y - r * 0.6, x + r * 0.33, y); g.stroke(); g.strokeStyle = "#4a3a34"; g.beginPath(); g.moveTo(x, y - r * 0.2); g.lineTo(x, y + r * 0.95); g.stroke(); }
  // Warmes Licht für die Nacht, einmal gemalt
  let schein = null, wolke = null;
  function lichtMalen() {
    schein = leinwand(128, 128); let q = schein.getContext("2d"), v = q.createRadialGradient(64, 64, 2, 64, 64, 64); v.addColorStop(0, "rgba(255,214,130,.95)"); v.addColorStop(0.25, "rgba(255,186,90,.45)"); v.addColorStop(1, "rgba(255,160,60,0)"); q.fillStyle = v; q.fillRect(0, 0, 128, 128);
    wolke = leinwand(360, 180); q = wolke.getContext("2d"); const z = kern.wuerfel(4); for (let i = 0; i < 46; i += 1) { const x = 50 + z() * 260, y = 60 + z() * 60 + Math.abs(x - 180) * 0.12, r = 22 + z() * 34; v = q.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, "rgba(240,244,250,.34)"); v.addColorStop(1, "rgba(240,244,250,0)"); q.fillStyle = v; q.fillRect(x - r, y - r, 2 * r, 2 * r); }
  }
  function vormalen() { stuecke.clear(); vorrat = []; stueckWelt = null; zierListen.clear(); baeume.clear(); if (!bild) { nassAnlegen(); dingeMalen(); } lichtMalen(); }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild). Lage und Tempo in Zellen auf dem Schirm, damit es überall nach unten fällt.
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 320; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  const zelle = (x, y) => { const [a, b] = zuBild(x, y); return [a / view.s, b / view.s]; };
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ], [a, b] = zelle(x, y); teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = a; p.y = b - (o.hoch || 0); p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0; p.boden = o.fall ? b + (o.tiefer || 0.3) : 1e9;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t * 0.7 - (o.auf || 0), (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.2) * zufallig(0.6, 1.3), Array.isArray(farbe) ? farbe[i % farbe.length] : farbe, o); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 2.5) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  let camVor = 0;
  function teileTakt(dt) {
    const weg = view.cam - camVor; camVor = view.cam; const wx = view.quer ? -weg : 0, wy = view.quer ? 0 : -weg;
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt + wx; p.y += p.vy * dt + wy; p.boden += wy; p.w += p.wd * dt; if (p.y > p.boden) { p.y = p.boden; p.vy *= -0.3; p.vx *= 0.6; } }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 1.1) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    const s = view.s; for (const p of TEILE) if (p.leben > 0) {
      const x = p.x * s, y = p.y * s, r = Math.max(0.5, p.r * s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  // Der Gang jedes Rads, solange die Flut läuft: einfach, doppelt, fünffach. Im vollen Tempo leuchtet er.
  const GANG_FARBE = [null, ["rgba(24,26,34,.78)", "#ffffff"], ["#fff0c4", "#3d2c12"], ["#ffc933", "#3a2200"]];
  function maleGang(S) {
    if (S.phase !== K.FLUT || state.endet) return; g.textAlign = "center"; g.textBaseline = "middle";
    for (const D of S.dinge) {
      if (D.art !== "rad" || D.k !== S.k || !D.gang) continue; const m = zuDing(D), t = state.zeit - (m.gangAb || 0), s = view.s, [x, y0] = zuBild(D.x, D.y), y = x > view.cssW - 170 ? Math.min(y0 + 4.3 * s, view.cssH - 82) : y0 + 4.3 * s, voll = D.gang > 2, k = (1 + 0.55 * Math.max(0, 1 - t * 4)) * (voll && !ruhig() ? 1 + 0.05 * Math.sin(state.zeit * 13) : 1), h = clamp(s * [0, 2, 2.3, 2.9][D.gang], [0, 15, 17, 21][D.gang], 38) * k, text = `×${K.GANG_MAL[D.gang]}`, [grund, farbe] = GANG_FARBE[D.gang];
      if (voll) { g.globalAlpha = 0.5; g.drawImage(schein, x - h * 1.7, y - h * 1.5, h * 3.4, h * 3); g.globalAlpha = 1; }
      g.font = `800 ${Math.round(h * 0.78)}px ${schriftArt()}`; const b = g.measureText(text).width + h * 0.6; g.beginPath(); g.roundRect(x - b / 2, y - h / 2, b, h, h / 2); g.fillStyle = grund; g.fill(); g.lineWidth = Math.max(1, h * 0.07); g.strokeStyle = voll ? "#7a4c00" : "rgba(20,24,34,.45)"; g.stroke(); g.fillStyle = farbe; g.fillText(text, x, y + h * 0.05);
    }
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    // Nie hinter der Leiste oder den zwei Plaketten darunter
    for (const q of ZAHLEN) { const [x, y0] = zuBild(q.x, q.y), y = Math.max(view.oben + (view.cssH > 500 ? 90 : 16), y0 - (3.4 + weich(q.t * 1.3) * 2.6) * view.s), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((1.1 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(Math.max(15, q.gr * view.s) * k)}px ${schriftArt()}`; g.lineWidth = Math.max(3, q.gr * view.s * 0.2); g.strokeStyle = "rgba(20,24,34,.7)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  const bildwert = { truebe: 0, licht: [255, 255, 255], regen: 0, nacht: 0, donner: 3, schildT: 9, schild: "", unter: "", summeT: 9, summe: 0, garten: 0, hinweis: 0, gekonnt: false, zoom: 1 };
  // Gebaut wird bei gutem Wetter. Mit der Flut kommen Regen und dunkle Wolken, und das Wasser wird trüb.
  const SCHOEN = [1, 1, 1], TRUEB = [0.78, 0.8, 0.86];
  function wetter(S) { const f = S.phase === K.FLUT || S.phase === K.EBBE, G = gegend(S.k); return { licht: f && S.k % 5 !== 4 ? TRUEB : SCHOEN, regen: f ? Math.max(0.7, G.regen) : G.regen * 0.3, truebe: clamp(0.06 + (kern.menge(S) - 30) * 0.009, 0.06, 0.8) }; }
  const merk = new WeakMap(), zuDing = (D) => { let m = merk.get(D); if (!m) { m = { w: Math.random() * TAU, hopp: 0, leut: Math.floor(Math.random() * LEUTE.length), alarm: false, spritz: 0, saecke: 0 }; merk.set(D, m); } return m; };
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); view.cam = S.cam;
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0, wx = Math.sin(state.zeit * 71) * wackel * view.dpr, wy = Math.cos(state.zeit * 57) * wackel * view.dpr, z = bildwert.zoom;
    let zx = 0, zy = 0; if (z > 1 && S.opfer) { const [hx, hy] = zuBild(S.opfer.hx + 0.5, S.opfer.hy + 0.5), mx = view.cssW / 2, my = (view.cssH + view.oben) / 2, t = (z - 1) / 0.45, w = view.cssW, h = view.cssH; zx = clamp(lerp(hx, mx, t) - hx * z, w - w * z, 0); zy = clamp(lerp(hy, my, t) - hy * z, h - h * z, 0); }
    const basis = (m) => g.setTransform(z * m, 0, 0, z * m, zx * view.dpr + wx, zy * view.dpr + wy);
    g.imageSmoothingEnabled = true;
    if (bild) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); if (!bild.zeichnen(S, f, [z, zx + wx / view.dpr, zy + wy / view.dpr])) return; basis(view.dpr); malePlan(S); maleGang(S); maleZahlen(); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); maleVorn(S); return; }
    basis(1); maleBoden(S); basis(view.dpr); maleWelt(S, f); maleTeile(); malePlan(S); maleWetter(S); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); maleRand(S); basis(view.dpr); maleGang(S); maleZahlen(); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); maleVorn(S);
  }
  // Auf breiten Schirmen sieht man oben noch das Ende des vorigen Tals; der Kern rechnet es nicht.
  let alte = [];
  function alteNeu(S) { alte = kern.abschnitt(S.W, S.k - 1).dinge.map((D) => { const [hx, hy] = kern.hausOrt(D); return { ...D, hx, hy, voll: 0, tief: 0, lauf: D.art === "rad" ? 0.3 : 0 }; }); }
  function maleWelt(S, f) {
    maleNass(S); maleSteine(S); maleStroemung(S);
    // Was steht und schwimmt, von hinten nach vorn
    const l = [], da = (x, y, tiefer, mal) => { const [a, b] = zuBild(x, y); l.push([b + tiefer * view.s, a, b, mal]); };
    for (const D of [...alte, ...S.dinge]) { if (D.y < view.cam - view.vor - 8 || D.y > view.cam + view.nach + 8) continue; if (D.art === "haus") da(D.hx + 0.5, D.hy + 0.5, 2.6, (x, y) => maleHaus(S, D, x, y)); else { da(D.hx + 0.5, D.hy + 0.5, view.quer && D.s > 0 ? 1.4 : 2.4, (x, y) => maleRadhaus(S, D, x, y)); da(D.x, D.y, 3.2, (x, y) => maleRad(S, D, x, y)); } }
    for (const T of S.staemme) da(lerp(T.px, T.x, f), lerp(T.py, T.y, f), 0.5, (x, y) => maleStamm(S, T, x, y, f));
    for (let k = S.k - 1; k <= S.k + 1; k += 1) { const y = k * L - 6.5; if (y > view.cam - view.vor - 9 && y < view.cam + view.nach + 9) da(kern.bachX(kern.abschnitt(S.W, k - 1), y), y, view.quer ? 7 : 1.6, (x, b) => setz(view.quer ? "bruecke2" : "bruecke", x, b + (view.quer ? 7 : 0.8) * view.s)); if (k >= 0) da(7.8, k * L + 69.5, 1.5, (x, b) => maleBagger(S, k, 1, x, b)); }
    maleStapel(S, da); for (const C of S.kuehe) maleKuh(S, C, da);
    l.sort((a, b) => a[0] - b[0]); for (const [, x, y, mal] of l) mal(x, y);
  }
  // Was scharf über dem weichen Erdbild liegt: Steine und Zweige im losen Damm, Sandsäcke im festgestampften. Einen Sack
  // nach dem anderen sieht man dazukommen, solange die Hand liegen bleibt; durchnässte werden dunkel, bevor es bricht.
  function maleSteine(S) {
    const ya = Math.max(S.y0, Math.floor(view.cam - view.vor)), yb = Math.min(S.y1, Math.ceil(view.cam + view.nach));
    for (let y = ya; y < yb; y += 1) {
      const o = (y & RM) * B; for (let x = 0; x < B; x += 1) {
        const i = o + x, e = S.e[i]; if (e < 0.45 || S.d[i] > 0.18) continue; const q = kern.ortZufall(x, y, 21), fest = (S.dicht[i] - 0.18 - q * 0.5) * 7;
        // Zwei Zellen je Sack, jede Reihe versetzt wie gemauert; im Querformat liegt das Tal gedreht
        const reihe = view.quer ? x : y, platz = view.quer ? y : x;
        if (fest > 0) { if ((platz + reihe) & 1) continue; const [a, b] = zuBild(x + 0.5, y + 0.5); setz((S.n[i] > 0.6 ? "sacknass" : "sack") + (q * 97 & 1), a + (q - 0.5) * 0.3 * view.s, b - Math.min(0.5, (S.b[i] + e) * 0.25) * view.s, Math.min(1, 0.5 + fest * 0.5) * (0.94 + q * 0.12)); continue; }
        if (q > 0.5) continue; const gr = Math.min(1, e * 0.8) * (0.8 + q * 0.7) * (S.b[i] + e > 0.55 ? 1 : 0.75), [a, b] = zuBild(x + 0.5 + (q * 7 % 1 - 0.5) * 0.7, y + 0.5 + (q * 13 % 1 - 0.5) * 0.7); setz(q < 0.07 ? "zweig" : q < 0.28 ? "stein0" : "stein1", a, b, gr);
      }
    }
  }
  // Strömung: helle Striche, die mit dem Wasser treiben. So sieht man, wohin es will und wie schnell.
  const STR = []; for (let i = 0; i < 190; i += 1) STR.push({ x: 0, y: -999, t: 0, l: 0 });
  function stroemungTakt(S, dt) {
    const f = K.TEILE * kern.HZ, ya = Math.max(S.y0, Math.floor(view.cam - view.vor)), h = Math.min(S.y1 - 1, view.cam + view.nach) - ya;
    for (const p of STR) {
      p.t -= dt; let i = p.y >= S.y0 && p.y < S.y1 ? (Math.floor(p.y) & RM) * B + clamp(Math.floor(p.x), 0, B - 1) : -1;
      if (p.t <= 0 || i < 0 || S.d[i] < 0.05) { p.v = 0; for (let n = 0; n < 5; n += 1) { const x = Math.random() * B, y = ya + Math.random() * h; i = (Math.floor(y) & RM) * B + Math.floor(x); if (S.d[i] > 0.07) { p.x = x; p.y = y; p.max = p.t = zufallig(0.5, 1.3); break; } p.y = -999; } if (p.y === -999) continue; }
      p.ux = S.u[i] * f; p.uy = S.v[i] * f; p.v = Math.hypot(p.ux, p.uy); p.x = clamp(p.x + p.ux * dt, 0, B - 0.01); p.y += p.uy * dt;
    }
  }
  function maleStroemung() {
    const s = view.s; g.lineCap = "round"; for (let r = 0; r < 2; r += 1) { g.strokeStyle = r ? "rgba(255,255,255,.62)" : "rgba(235,250,255,.3)"; g.lineWidth = Math.max(0.8, s * (r ? 0.15 : 0.2)); g.beginPath(); for (const p of STR) { if (p.y === -999 || !(p.v > 1.2) || (p.v > 9) !== Boolean(r)) continue; const k = Math.min(1, p.t * 4, (p.max - p.t) * 5) * 0.085, [x, y] = zuBild(p.x, p.y), [a, b] = zuBild(p.x - p.ux * k, p.y - p.uy * k); g.moveTo(a, b); g.lineTo(x, y); } g.stroke(); }
  }
  function maleStamm(S, T, x, y, f) { const w = lerp(T.pw, T.w, f), nick = Math.sin(state.zeit * 3 + T.y) * 0.05; g.save(); g.translate(x, y); g.rotate((view.quer ? 0 : Math.PI / 2) - w + nick); const D = DING[T.ganz ? "stamm" : "stuecke"], s = view.s; g.drawImage(D.c, -D.w * s / 2, -(D.h - D.unten) * s, D.w * s, D.h * s); g.restore(); }
  function person(i, x, y, gr, arme, w = 0) {
    const s = view.s * gr; setz(`leut${i}`, x, y, gr); g.strokeStyle = LEUTE[i][0]; g.lineWidth = s * 0.3; g.lineCap = "round"; g.beginPath(); for (const q of [-1, 1]) { const a = arme ? -1.1 - 0.5 * Math.sin(state.zeit * 11 + q + w) : 0.95; g.moveTo(x + q * s * 0.46, y - s * 1.66); g.lineTo(x + q * s * (0.46 + 0.75 * Math.cos(a)), y - s * 1.66 + s * 0.75 * Math.sin(a)); } g.stroke();
  }
  // Wasser, das vor dem Haus steht: Es steigt an der Wand hoch.
  function wasserVor(x, y, b, h, S) { if (h < 0.06) return; const s = view.s, G = gegend(S.k), t = state.zeit; g.beginPath(); g.moveTo(x - b * s, y + 0.5 * s); for (let i = 0; i <= 12; i += 1) { const a = i / 12 * 2 - 1; g.lineTo(x + a * b * s, y - h * s * (1 - 0.18 * a * a) + Math.sin(a * 9 + t * 4) * 0.1 * s); } g.lineTo(x + b * s, y + 0.5 * s); g.closePath(); const c = misch(misch(G.seicht, G.tief, 0.55), [128, 104, 74], bildwert.truebe * 0.5); g.fillStyle = `rgba(${c.map(Math.round).join(",")},.88)`; g.fill(); g.lineWidth = Math.max(1, s * 0.16); g.strokeStyle = "rgba(246,252,252,.8)"; g.beginPath(); for (let i = 0; i <= 12; i += 1) { const a = i / 12 * 2 - 1, px = x + a * b * s, py = y - h * s * (1 - 0.18 * a * a) + Math.sin(a * 9 + t * 4) * 0.1 * s; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
  function maleHaus(S, D, x, y0) {
    const s = view.s, m = zuDing(D), y = y0 + 2.6 * s, aus = S.opfer === D, e = aus && state.endet ? state.zeit - state.endet : 0, steigt = clamp(D.tief * 1.6 + D.voll * 1.1, 0, 2) + weich(e / 1.1) * 1.5, schief = aus ? weich(e / 1.2) * 0.05 : 0; m.y = y; m.x = x;
    if (schief) { g.save(); g.translate(x, y); g.rotate(schief * D.s); setz(D.name, 0, weich(e / 1.3) * 0.9 * s); g.restore(); } else setz(D.name, x, y);
    // Wer dort wohnt: schaut, schöpft mit dem Eimer, steigt aufs Dach.
    const dach = D.voll > 0.45 || aus, H = { kaeserei: 5.1, hallenbad: 6, hotel: 6 }[D.name] || 5; if (dach && !aus) { person(m.leut, x - 0.2 * s, y - (H + 0.6) * s, 0.82, true, D.x); schirm(x - 0.2 * s, y - (H + 2.7) * s, s * 1.35, ["#e2483f", "#f2c53a", "#3a8fc0"][D.nr % 3]); } else if (!aus && (D.tief > 0.03 || D.voll > 0)) person(m.leut, x + 1.5 * s, y + 0.1 * s, 0.82, true, D.x); else if (!aus) person(m.leut, x + 2.1 * s, y + 0.35 * s, 0.78, false);
    if (D.voll > 0 || D.tief > 0.05) wasserVor(x, y + 0.25 * s, 4.3, steigt, S);
    if (aus && e > 0.35) maleWanne(S, D, m, x, y, e - 0.35);
  }
  // Das Haus läuft voll: Die Badewanne samt Besitzer treibt davon, Stuhl und Ente hinterher.
  function maleWanne(S, D, m, x, y, e) {
    const s = view.s, weg = (v) => { const p = D.pfad, n = clamp(Math.floor(p.length * 0.52 + v * 9), 0, p.length - 1), [a, b] = zuBild(p[n][0], p[n][1] + Math.max(0, v * 9 - p.length * 0.48) * 0.5), t = weich(v * 1.8); return [lerp(x, a, t), lerp(y, b, t) + Math.sin(state.zeit * 5 + v) * 0.12 * s]; };
    if (e > 0.5) { const [a, b] = weg(e - 0.5); g.save(); g.translate(a + 0.9 * s, b); g.rotate(Math.sin(state.zeit * 2.4) * 0.5); g.fillStyle = "#8a5a36"; g.fillRect(-0.7 * s, -0.2 * s, 1.4 * s, 0.35 * s); g.fillRect(-0.7 * s, -1.3 * s, 0.25 * s, 1.2 * s); g.restore(); }
    const [a, b] = weg(e), w = Math.sin(state.zeit * 3) * 0.08; g.save(); g.translate(a, b); g.rotate(w); person(m.leut, 0, -0.1 * s, 0.95, true); g.fillStyle = "#dfe8ea"; g.beginPath(); g.roundRect(-1.75 * s, -1.05 * s, 3.5 * s, 1.35 * s, 0.6 * s); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(-1.9 * s, -1.2 * s, 3.8 * s, 0.42 * s, 0.2 * s); g.fill(); g.fillStyle = "rgba(60,90,120,.25)"; g.fillRect(-1.5 * s, -0.05 * s, 3 * s, 0.3 * s); g.restore();
    g.strokeStyle = "rgba(246,252,252,.75)"; g.lineWidth = s * 0.16; g.beginPath(); g.ellipse(a, b + 0.35 * s, 2.2 * s, 0.5 * s, 0, 0, Math.PI); g.stroke(); const [c, d] = weg(Math.max(0, e - 0.25)); g.fillStyle = "#f6c52c"; g.beginPath(); g.ellipse(c - 2.6 * s, d + 0.1 * s, 0.5 * s, 0.34 * s, 0, 0, TAU); g.arc(c - 2.25 * s, d - 0.35 * s, 0.28 * s, 0, TAU); g.fill(); g.fillStyle = "#e07a20"; g.fillRect(c - 2.02 * s, d - 0.38 * s, 0.25 * s, 0.13 * s);
  }
  function maleRadhaus(S, D, x, y0) {
    const s = view.s, m = zuDing(D), y = y0 + (view.quer && D.s > 0 ? 3.4 : 2.4) * s; setz(D.name, x, y); const an = D.lauf > 0.05;
    if (an && D.name !== "kraftwerk") { g.fillStyle = "rgba(255,210,110,.55)"; g.fillRect(x - 0.42 * s, y - 3.5 * s, 0.84 * s, 0.84 * s); }
    const h = m.hopp > 0 ? Math.sin(m.hopp * Math.PI) * 0.8 : 0, px = x + (view.quer ? 2.6 : -D.s * 0.2) * s; person(m.leut, px, y + (0.5 - h) * s, 0.78, m.hopp > 0);
  }
  function maleRad(S, D, x, y) {
    const s = view.s, m = zuDing(D), metall = D.name === "kraftwerk"; oval(g, x + 0.5 * s, y + 2.7 * s, 2.7 * s, 0.7 * s, "rgba(10,24,34,.28)"); linie(g, view.quer ? [[x, y], [x, y + D.s * 2.6 * s]] : [[x, y], [x + D.s * 2.6 * s, y]], s * 0.55, metall ? "#4a5a64" : "#5b3a26");
    g.save(); g.translate(x, y); g.rotate(m.w); setz(metall ? "rad1" : "rad0", 0, 0); g.restore(); if (D.lauf > 0.05) { g.fillStyle = `rgba(240,250,252,${Math.min(0.6, 0.25 + D.lauf * 0.5)})`; for (let i = 0; i < 5; i += 1) { const a = (state.zeit * 2.2 + i * 0.2) % 1; g.beginPath(); g.ellipse(x + (i - 2) * 0.85 * s, y + (2.35 + a * 0.9) * s, (0.5 + a * 0.5) * s, 0.24 * s, 0, 0, TAU); g.fill(); } }
  }
  // Der Bagger gräbt, solange gebaut wird. Erde hat es genug.
  function maleBagger(S, k, dreh, x, y) {
    const s = view.s, t = k === S.k && S.phase === K.BAU && !S.aus ? state.zeit * 1.6 : 0, a = Math.sin(t) * 0.5 + 0.5, hx = x + dreh * 1.6 * s, by = y + 0.6 * s; oval(g, hx, y + 0.3 * s, 3.5 * s, 1.35 * s, "rgba(84,58,36,.55)");
    { const R = 3.3, H = 3.1; oval(g, hx + 0.5 * s, y + 0.5 * s, R * s, R * 0.4 * s, "rgba(20,14,12,.3)"); g.beginPath(); g.moveTo(hx - R * s, y + 0.3 * s); g.quadraticCurveTo(hx - R * 0.55 * s, y - H * 0.55 * s, hx - 0.1 * s, y - H * s); g.quadraticCurveTo(hx + R * 0.6 * s, y - H * 0.5 * s, hx + R * s, y + 0.3 * s); g.quadraticCurveTo(hx, y + 1.5 * s, hx - R * s, y + 0.3 * s); g.fillStyle = "#8d5e38"; g.fill(); g.beginPath(); g.moveTo(hx - R * s, y + 0.3 * s); g.quadraticCurveTo(hx - R * 0.55 * s, y - H * 0.55 * s, hx - 0.1 * s, y - H * s); g.quadraticCurveTo(hx - R * 0.1 * s, y - H * 0.3 * s, hx - R * 0.25 * s, y + 0.85 * s); g.quadraticCurveTo(hx - R * 0.7 * s, y + 0.7 * s, hx - R * s, y + 0.3 * s); g.fillStyle = "#b9834f"; g.fill(); for (let i = 0; i < 6; i += 1) { const q = (i * 0.37) % 1 - 0.5; setz(i % 2 ? "stein1" : "stein0", hx + q * R * 1.3 * s, y - (0.1 + (i * 0.23 % 0.6)) * H * s * (1 - Math.abs(q)), 0.8); } }
    const bx = x - dreh * 3.1 * s; g.save(); g.translate(bx, by); g.scale(dreh, 1); setz("bagger", 0, 0); const w1 = -0.95 + a * 0.35, ex = 1 + 3 * Math.cos(w1), ey = -2.4 + 3 * Math.sin(w1), w2 = 1.2 - a * 0.7, fx = ex + 2.2 * Math.cos(w2), fy = ey + 2.2 * Math.sin(w2); g.lineCap = "round"; linie(g, [[1 * s, -2.4 * s], [ex * s, ey * s], [fx * s, fy * s]], 0.62 * s, "#a87414"); linie(g, [[1 * s, -2.5 * s], [ex * s, (ey - 0.1) * s], [fx * s, (fy - 0.1) * s]], 0.34 * s, "#f0b428"); vieleck(g, [[(fx - 0.5) * s, (fy - 0.1) * s], [(fx + 0.6) * s, (fy - 0.1) * s], [(fx + 0.4) * s, (fy + 0.8) * s], [(fx - 0.5) * s, (fy + 0.6) * s]], "#4a4a52"); g.restore();
  }
  // ---------------------------------------------------------------------------
  // Wetter und Licht
  // ---------------------------------------------------------------------------
  function maleWetter(S) {
    const w = view.cssW, h = view.cssH, [r, gr, b] = bildwert.licht; if (r < 253 || gr < 253 || b < 253) { g.globalCompositeOperation = "multiply"; g.fillStyle = `rgb(${Math.round(r)},${Math.round(gr)},${Math.round(b)})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
    if (bildwert.nacht > 0.05) { g.globalCompositeOperation = "lighter"; const s = view.s; for (const D of S.dinge) { const [x, y] = zuBild(D.hx + 0.5, D.hy + 0.5), an = D.art === "haus" ? 0.55 : 0.25 + 0.4 * D.lauf; g.globalAlpha = bildwert.nacht * an; g.drawImage(schein, x - 8 * s, y - 7.4 * s, 16 * s, 16 * s); } const [x, y] = zuBild(7.8, S.k * L + 68); g.globalAlpha = bildwert.nacht * 0.5; g.drawImage(schein, x - 7 * s, y - 7 * s, 14 * s, 14 * s); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
    const art = ((S.k % 5) + 5) % 5, n = Math.round(bildwert.regen * (ruhig() ? 30 : 95) * Math.min(1.6, w * h / 260000)); if (!n) return; const t = state.zeit;
    if (art === 3) { g.fillStyle = "rgba(250,252,255,.85)"; g.beginPath(); for (let i = 0; i < n * 2; i += 1) { const a = (i * 0.6180339) % 1, v = 0.5 + (i * 0.37 % 1) * 0.5, x = (a * w * 1.2 + Math.sin(t * 0.7 + i) * 14 + t * 12) % (w + 20) - 10, y = ((i * 0.7548776) % 1 * h + t * 62 * v) % (h + 20) - 10; g.moveTo(x + 2.2 * v, y); g.arc(x, y, 2.2 * v, 0, TAU); } g.fill(); return; }
    g.strokeStyle = bildwert.nacht > 0.5 ? "rgba(190,210,245,.34)" : "rgba(235,244,252,.36)"; g.lineWidth = 1.1; g.beginPath(); for (let i = 0; i < n; i += 1) { const a = (i * 0.6180339) % 1, v = 0.75 + (i * 0.37 % 1) * 0.5, y = ((i * 0.7548776) % 1 * (h + 60) + t * 760 * v) % (h + 60) - 30, x = ((a * (w + 120) - t * 130 * v) % (w + 120) + w + 120) % (w + 120) - 20, l = 15 * v; g.moveTo(x, y); g.lineTo(x - l * 0.17, y + l); } g.stroke();
    // Blätter im Herbst
    if (art === 2) for (let i = 0; i < 12; i += 1) { const x = ((i * 0.618 % 1) * w + t * 34 + Math.sin(t * 1.4 + i * 2) * 26) % (w + 40) - 20, y = ((i * 0.37 % 1) * h + t * (38 + i * 3)) % (h + 40) - 20; g.save(); g.translate(x, y); g.rotate(t * 2 + i); g.fillStyle = ["#d8722c", "#e6a83a", "#b04a28"][i % 3]; g.beginPath(); g.ellipse(0, 0, 4.2, 2.1, 0, 0, TAU); g.fill(); g.restore(); }
  }
  // An den Enden breiter Schirme zieht Nebel über das Tal: Dahinter geht es weiter, aber nicht jetzt.
  function maleRand(S) {
    const s = view.s, a = Math.max(0, view.vor - 27) * s, b = Math.max(0, view.nach - L - 27) * s, quer = view.quer, w = view.cssW, h = view.cssH, t = state.zeit;
    const bank = (ende, tiefe) => { if (tiefe < 6) return; const breit = quer ? h : w, n = Math.ceil(breit / 110) + 1; for (let r = 0; r < 2; r += 1) for (let i = -1; i < n; i += 1) { const p = ((i * 110 + r * 55 + Math.sin(t * 0.13 + i + r) * 18)), gr = tiefe * (2.2 - r * 0.5) + 60, q = ende * 1; const x = quer ? (q ? w - gr * 0.42 : -gr * 0.58) : p - 60, y = quer ? p - 60 : (q ? h - gr * 0.3 : view.oben - gr * 0.5); g.drawImage(wolke, x, y, quer ? gr : 230, quer ? 200 : gr * 0.8); } };
    bank(0, a); bank(1, b); if (state.blitz > 0) { g.fillStyle = `rgba(220,230,255,${Math.min(0.34, state.blitz * 0.34)})`; g.fillRect(0, 0, w, h); }
  }
  // Kühe stehen im Bach und trinken. Kommt die Flut, trotten sie davon.
  const kuhMerk = new WeakMap(), zuKuh = (C) => { let m = kuhMerk.get(C); if (!m) { m = { stutzt: 0, kopf: 1, w: Math.random() * TAU }; kuhMerk.set(C, m); } return m; };
  const KUH = [{ fell: "#8a5a38", dunkel: "#6d4429", fleck: null }, { fell: "#f2ede2", dunkel: "#cfc6b6", fleck: "#2f2a2c" }, { fell: "#a9856a", dunkel: "#876650", fleck: null }], HOCHLAND = { fell: "#b0622c", dunkel: "#8a4a20", fleck: null, zottel: true };
  function maleKuh(S, C, da) {
    const m = zuKuh(C), hier = C.k === S.k, weg = hier && S.phase === K.FLUT ? S.t : hier && S.phase === K.EBBE ? 9 : 0; if (weg > 3.2) return; const geht = weich(weg / 1.1) * weg * 11, x = C.x + C.s * geht, y = C.y + 1.1 - Math.min(1, weg) * 1.6;
    da(x, y, 1.1, (a, b) => {
      const s = view.s, F = ((C.k % 5) + 5) % 5 === 3 ? HOCHLAND : KUH[C.art], t = state.zeit + m.w, lauf = weg > 0 ? Math.sin(weg * 17) : 0, kopf = m.kopf, r = view.quer ? 1 : C.s;
      g.save(); g.translate(a, b - Math.abs(lauf) * 0.16 * s); g.scale(s * r * 1.12, s * 1.12); g.lineCap = g.lineJoin = "round";
      oval(g, 0.2, 0.15, 2.5, 0.6, weg > 0.6 ? "rgba(16,24,30,.26)" : "rgba(12,40,56,.30)"); for (const [bx, q] of [[-1.35, 1], [-0.95, -1], [0.95, 1], [1.35, -1]]) linie(g, [[bx, -1.2], [bx + lauf * q * 0.42, 0.05]], 0.42, q > 0 ? F.fell : F.dunkel);
      // Rumpf, Euter, Schwanz
      g.beginPath(); g.roundRect(-2, -2.95, 4, 2, 0.85); g.fillStyle = F.fell; g.fill(); g.save(); g.clip(); g.fillStyle = F.dunkel; g.globalAlpha = 0.55; g.fillRect(-2, -1.5, 4, 0.6); g.globalAlpha = 1; if (F.fleck) { oval(g, -0.9, -2.5, 0.85, 0.62, F.fleck); oval(g, 0.75, -1.8, 0.7, 0.55, F.fleck); oval(g, 1.8, -2.9, 0.5, 0.5, F.fleck); } g.fillStyle = "rgba(255,250,235,.22)"; g.fillRect(-2, -2.95, 4, 0.5); g.restore();
      if (!F.zottel) oval(g, -0.75, -0.95, 0.42, 0.3, "#e9a9a0"); const wedel = Math.sin(t * 2.3) * 0.35; linie(g, [[-1.95, -2.6], [-2.45, -2 + wedel * 0.3], [-2.4 + wedel, -1.15]], 0.17, F.dunkel); kreis(g, -2.4 + wedel, -1.05, 0.22, F.fleck || F.dunkel);
      if (F.zottel) { g.strokeStyle = F.dunkel; g.lineWidth = 0.16; g.beginPath(); for (let i = 0; i < 9; i += 1) { const q = -1.8 + i * 0.45; g.moveTo(q, -1.35); g.lineTo(q - 0.1, -0.65 - (i % 2) * 0.2); } g.stroke(); }
      // Der Kopf geht zum Wasser; fällt Erde auf sie, hebt sie ihn
      const kx = lerp(2.75, 2.85, kopf), ky = lerp(-3.35, -1.1, kopf) + Math.sin(t * 3.1) * 0.06 * kopf; linie(g, [[1.6, -2.4], [kx - 0.25, ky - 0.15]], 0.95, F.fell); g.save(); g.translate(kx, ky); g.rotate(lerp(0.15, 1, kopf));
      linie(g, F.zottel ? [[-0.25, -0.35], [-0.5, -1.05], [-0.2, -1.5]] : [[-0.2, -0.4], [-0.35, -0.85], [-0.1, -1.02]], 0.17, "#efe4c8"); oval(g, -0.5, -0.1, 0.42, 0.2, F.dunkel); oval(g, 0.12, 0, 0.78, 0.52, F.fell); oval(g, 0.68, 0.08, 0.36, 0.4, F.fleck || C.art !== 2 ? "#e6b7a6" : "#4a3a36"); kreis(g, 0.1, -0.16, 0.1, "#1c1416"); if (F.zottel) { g.strokeStyle = F.fell; g.lineWidth = 0.2; g.beginPath(); for (const q of [-0.2, 0, 0.2]) { g.moveTo(q - 0.1, -0.5); g.lineTo(q + 0.12, 0.05); } g.stroke(); } g.restore();
      // Glocke
      if (!F.zottel) { const hx = lerp(2.1, 2.05, kopf), hy = lerp(-2.25, -1.25, kopf); kreis(g, hx, hy, 0.27, "#c9982e"); kreis(g, hx - 0.07, hy - 0.08, 0.1, "#ffe9a6"); } g.restore();
      if (weg < 0.5) { g.strokeStyle = "rgba(240,252,255,.55)"; g.lineWidth = Math.max(1, 0.13 * s); const u = (t * 0.6) % 1; g.globalAlpha = (1 - u) * 0.8; g.beginPath(); g.ellipse(a, b + 0.05 * s, (2.2 + u * 1.1) * s, (0.5 + u * 0.32) * s, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    });
  }
  // Die Baumstämme, die mit der Flut kommen, liegen beim Bauen sichtbar oben am Bach.
  function maleStapel(S, da) {
    const n = kern.plan(S.k).stamm - S.naechster; if (n <= 0 || S.phase === K.EBBE) return; const y = S.k * L + 1.5, x = kern.bachX(kern.abschnitt(S.W, S.k), y) + 9;
    da(x, y, 1, (a, b) => { const s = view.s, D = DING.stamm; for (let i = n - 1; i >= 0; i -= 1) { const q = i < 2 ? 0 : 1, u = i < 2 ? i : 0.5; g.save(); g.translate(a + (view.quer ? (u - 0.5) * 0.4 : 0) * s, b + (u * 1.5 - q * 1.1) * s); g.rotate(0.06 * (i % 2 ? 1 : -1)); g.drawImage(D.c, -D.w * s / 2, -(D.h - D.unten) * s, D.w * s, D.h * s); g.restore(); } });
  }
  // Was man zum Planen wissen muss: woher die Flut kommt, und wo nicht gebaut werden darf.
  function malePlan(S) {
    if (bild && nebel(S) > 0.5) return;
    if (S.phase !== K.BAU && S.phase !== K.WECHSEL) return; const s = view.s, zeit = state.zeit, hell = S.phase === K.BAU ? 1 : 0;
    // Ein Zug Pfeile entlang der Richtung, in der das Wasser kommen wird; je mehr, desto breiter
    const pfeile = (weg, br) => { const n = weg.length > 15 ? 4 : 3; for (let i = 0; i < n; i += 1) { const t = (zeit * 1.65 / n + i / n) % 1, k = clamp(Math.floor(t * (weg.length - 2)), 0, weg.length - 2), [a, b] = zuBild(weg[k][0], weg[k][1]), [c, d] = zuBild(weg[k + 1][0], weg[k + 1][1]), w = Math.atan2(d - b, c - a), r = br * s; g.save(); g.translate(a, b); g.rotate(w); g.globalAlpha = S.e[(Math.floor(weg[k][1]) & RM) * B + clamp(Math.floor(weg[k][0]), 0, B - 1)] > 0.2 ? 0 : Math.sin(t * Math.PI) * 0.95; g.beginPath(); g.moveTo(-r * 0.55, -r); g.lineTo(r * 0.5, 0); g.lineTo(-r * 0.55, r); g.lineCap = g.lineJoin = "round"; g.lineWidth = r * 0.5; g.strokeStyle = "rgba(10,30,40,.28)"; g.stroke(); g.lineWidth = r * 0.26; g.strokeStyle = "rgba(255,255,255,.92)"; g.stroke(); g.restore(); } g.globalAlpha = 1; };
    if (hell) { const A = kern.abschnitt(S.W, S.k), weg = []; for (let y = 1; y <= 19; y += 1) weg.push([kern.bachX(A, S.k * L + y), S.k * L + y]); pfeile(weg, 1.7); for (const Q of S.quellen) if (Q.k === S.k) pfeile(Q.pfad.slice(2, Math.min(Q.pfad.length, 24)), Q.seite ? 1.25 : 0.95); }
    // Solange geschüttet wird, sieht man die Gärten und den Platz der Kühe: Dort fällt keine Erde.
    const an = S.hc && hell ? 1 : 0; bildwert.zone = (bildwert.zone || 0) + (an - (bildwert.zone || 0)) * 0.2; const stark = Math.max(bildwert.garten, 0); if (bildwert.zone < 0.03 && stark < 0.03) return;
    const ring = (Z, x, y, a, b) => { const hier = stark * (bildwert.gartenD === Z ? 1 : 0); g.beginPath(); g.ellipse(x, y, view.quer ? b : a, view.quer ? a : b, 0, 0, TAU); if (hier > 0.03) { g.fillStyle = `rgba(226,72,48,${0.26 * hier})`; g.fill(); } g.setLineDash([s * 0.5, s * 0.55]); g.lineWidth = Math.max(1.2, s * 0.14); g.strokeStyle = hier > 0.1 ? `rgba(255,120,90,${0.5 + 0.5 * hier})` : `rgba(255,255,255,${0.6 * bildwert.zone})`; g.stroke(); g.setLineDash([]); };
    for (const D of S.dinge) if (D.art === "haus" && D.k === S.k) ring(D, ...zuBild(D.hx + 0.5, D.hy + 0.5), (D.insel ? 5.2 : K.GARTEN_X) * s, K.GARTEN_Y * s);
    for (const C of S.kuehe) if (C.k === S.k) ring(C, ...zuBild(C.x, C.y), K.KUH_R * s, K.KUH_R * s);
  }
  // Der Nebel zwischen zwei Tälern: Er zieht zu, darunter entsteht das nächste, und er reisst auf. 0 offen, 1 zu
  const nebel = (S) => (S.phase === K.EBBE ? weich((S.t - K.EBBE_S + 0.5) / 0.45) : S.phase === K.WECHSEL ? 1 - weich((S.t - 0.8) / (K.WECHSEL_S - 0.8)) : 0);
  function maleNebel(S) {
    const n = nebel(S); if (n <= 0.01) return; const w = view.cssW, h = view.cssH; g.globalAlpha = Math.min(1, n * 1.15); g.fillStyle = "#c3d0da"; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    for (let i = 0; i < 14; i += 1) { const gr = Math.max(w, h) * (0.5 + (i * 0.37 % 1) * 0.4), a = (i * 0.618) % 1, b = (i * 0.7548) % 1, weg = (1 - n) * (i % 2 ? 1 : -1) * w * 0.9; g.globalAlpha = Math.min(1, n * 1.6); g.drawImage(wolke, a * w - gr / 2 + weg + Math.sin(state.zeit * 0.4 + i) * 10, b * h - gr * 0.3, gr, gr * 0.6); } g.globalAlpha = 1;
  }
  const beschriften = (text, x, y, gr, farbe = "#fff8e8", dick = 800) => { g.font = `${dick} ${gr}px ${schriftArt()}`; const m = g.measureText(text).width, platz = view.cssW - 28; if (m > platz) { gr *= platz / m; g.font = `${dick} ${gr}px ${schriftArt()}`; } g.lineJoin = "round"; g.lineWidth = gr * 0.2; g.strokeStyle = "rgba(18,28,38,.62)"; g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); };
  // Was über allem liegt: der Name des neuen Tals, was es gebracht hat, der Zeiger der Tasten und der einzige Hinweis.
  function maleVorn(S) {
    const s = view.s, mx = view.cssW / 2; if (!bild) maleNebel(S); g.textAlign = "center"; g.textBaseline = "middle";
    if (bildwert.summeT < 1.5 && !state.endet) { const t = bildwert.summeT, k = t < 0.16 ? 0.7 + t * 2.4 : 1.08 - Math.min(0.08, (t - 0.16) * 0.8), gr = clamp(view.cssW * 0.15, 46, 84) * k; g.globalAlpha = Math.min(1, t * 8, (1.5 - t) * 4); beschriften(`+${Math.round(bildwert.summe * weich(t / 0.55))}`, mx, view.oben + (view.cssH - view.oben) * 0.42, gr, "#ffd75e"); g.globalAlpha = 1; }
    if (bildwert.schildT < 2.8 && !state.endet) { const t = bildwert.schildT, gr = clamp(view.cssW * 0.085, 28, 48), y = view.oben + (view.cssH - view.oben) * (S.phase === K.WECHSEL ? 0.42 : 0.42); g.globalAlpha = Math.min(1, t * 4, (2.8 - t) * 2.5); beschriften(bildwert.schild, mx, y, gr); if (bildwert.unter) beschriften(bildwert.unter, mx, y + gr * 1.05, clamp(gr * 0.5, 16, 24), "#e9fbff", 700); g.globalAlpha = 1; }
    // Die letzten drei Sekunden stehen blass im Bild, damit man nicht auf die Uhr schauen muss
    const nochBau = kern.bauzeit(S.k) - S.t; if (S.phase === K.BAU && nochBau <= 3 && nochBau > 0 && !state.demo && !state.endet) { const t = 1 - (nochBau - Math.floor(nochBau)); g.globalAlpha = 0.4 * Math.min(1, (1 - t) * 2.2, t * 12); beschriften(String(Math.ceil(nochBau)), mx, view.oben + (view.cssH - view.oben) * 0.4, clamp(Math.min(view.cssW, view.cssH) * 0.34, 90, 190) * (1.12 - 0.12 * Math.min(1, t * 6))); g.globalAlpha = 1; }
    if (schaufel.an && S.phase === K.BAU) { const [x, y] = zuBild(schaufel.x, schaufel.y + view.cam); g.save(); g.translate(x, y); g.rotate(0.5); linie(g, [[0, -0.6 * s], [0, -4 * s]], 0.5 * s, "#8a5a36"); g.beginPath(); g.moveTo(-0.9 * s, -1.2 * s); g.lineTo(0.9 * s, -1.2 * s); g.quadraticCurveTo(0.9 * s, 0.5 * s, 0, 0.9 * s); g.quadraticCurveTo(-0.9 * s, 0.5 * s, -0.9 * s, -1.2 * s); g.fillStyle = "#c9d2d8"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#3a4650"; g.stroke(); g.restore(); }
    // Bis zur Mitte, dort liegen bleiben (der Damm wird breit), dann ans andere Ufer
    if (bildwert.hinweis > 0 && state.phase === "spiel") { const D = S.dinge.find((q) => q.art === "rad" && q.k === S.k); if (D) { const t = state.zeit % 2.9, k = weich(t / 0.55) * 0.5 + weich((t - 1.45) / 0.55) * 0.5, br = weich((t - 0.5) / 0.9), m = [(D.quer[0] + D.quer[2]) / 2, (D.quer[1] + D.quer[3]) / 2], q = [m[0] - D.s * 11, m[1] - 3.2, m[0] + D.s * 5.4, m[1] + 2.2], [x, y] = zuBild(k < 0.5 ? lerp(q[0], m[0], k * 2) : lerp(m[0], q[2], k * 2 - 1), k < 0.5 ? lerp(q[1], m[1], k * 2) : lerp(m[1], q[3], k * 2 - 1)), [a, b] = zuBild(q[0], q[1]), [mx, my] = zuBild(m[0], m[1]), al = Math.min(1, bildwert.hinweis * 2) * clamp(1 - (t - 2.3) * 2.5, 0, 1); g.globalAlpha = al * 0.55; g.lineCap = "round"; g.beginPath(); g.moveTo(a, b); if (k > 0.5) g.lineTo(mx, my); g.lineTo(x, y); g.lineWidth = 3.4 * s; g.strokeStyle = "#c89058"; g.stroke(); if (br > 0) { g.globalAlpha = al * 0.6; kreis(g, mx, my, (1.7 + 2.5 * br) * s, "#c89058"); } g.globalAlpha = al; g.beginPath(); g.arc(x, y, 15, 0, TAU); g.fillStyle = "rgba(255,255,255,.55)"; g.fill(); g.lineWidth = 2; g.strokeStyle = "rgba(255,255,255,.95)"; g.stroke(); g.globalAlpha = 1; } }
  }
  // Was sich im Bild von selbst bewegt
  function bildTakt(S, dt) {
    const ziel = gegend(S.k), zu = 1 - Math.exp(-dt * 1.6), w = wetter(S); for (let i = 0; i < 3; i += 1) bildwert.licht[i] += (ziel.licht[i] * w.licht[i] - bildwert.licht[i]) * zu;
    bildwert.regen += (w.regen - bildwert.regen) * zu; bildwert.truebe += (w.truebe - bildwert.truebe) * zu * 0.8; bildwert.nacht += ((S.k % 5 === 4 ? 1 : 0) - bildwert.nacht) * zu; bildwert.schildT += dt; bildwert.summeT += dt; bildwert.garten = Math.max(0, bildwert.garten - dt * 2.5);
    if (bildwert.hinweis > 0 && state.phase === "spiel" && (S.geschuettet > 6 || S.phase !== K.BAU)) { bildwert.hinweis = Math.max(0, bildwert.hinweis - dt * 3); bildwert.gekonnt = true; } bildwert.zoom = state.endet && !state.demo && S.opfer ? 1 + 0.45 * weich((state.zeit - state.endet) / 0.9) : 1;
    if ((S.k % 5 === 4 || S.k > 5) && S.phase === K.FLUT && !state.endet) { bildwert.donner -= dt; if (bildwert.donner <= 0) { bildwert.donner = zufallig(3, 5.5); if (!ruhig()) state.blitz = 1; ton("hochwasser.donner", { laut: 0.5, hoehe: zufallig(0.85, 1.1), nach: 0 }, 2000); } }
    for (const D of alte) if (D.art === "rad" && !S.aus) zuDing(D).w -= kern.umdrehungen(D.lauf) * TAU * dt * (view.quer ? 1 : D.s);
    for (const C of S.kuehe) { const m = zuKuh(C); m.stutzt = Math.max(0, m.stutzt - dt * 0.9); m.kopf += ((m.stutzt > 0 || (C.k === S.k && S.phase !== K.BAU && S.phase !== K.WECHSEL) ? 0 : 1) - m.kopf) * (1 - Math.exp(-dt * 9)); }
    for (const D of S.dinge) { const m = zuDing(D); m.hopp = Math.max(0, m.hopp - dt * 2.4); if (S.aus) continue; if (D.art === "rad") { m.w -= kern.umdrehungen(D.lauf) * TAU * dt * (view.quer ? 1 : D.s); if (m.gang !== D.gang) { if (D.gang > (m.gang || 0) && D.gang > 1 && D.k === S.k) ton(D.gang > 2 ? "hochwasser.fuenffach" : "hochwasser.doppelt", { laut: D.gang > 2 ? 0.8 : 0.6 }, 500); if (D.gang > 2 && S.phase === K.FLUT) funken(D.x, D.y, 14, 9, ["#ffe9a0", "#f4fbfb", "#a8dbe4"], { leben: 0.6, r: 0.26, fall: 14, auf: 4 }); m.gang = D.gang; m.gangAb = state.zeit; } if (D.lauf > 0.15) { m.spritz -= dt; if (m.spritz <= 0) { m.spritz = D.gang > 2 ? 0.025 : D.gang > 1 ? 0.05 : 0.09; const q = D.s * (view.quer ? 1 : 1); teil(D.x, D.y, zufallig(-2, 2) * q, -zufallig(2, 5) * (0.4 + D.lauf), 0.5, 0.17, "rgba(240,250,252,.9)", { fall: 16, hoch: -2.2, tiefer: 0.6 }); } } }
      else if (D.k === S.k) { if (D.tief > 0.03 && D.voll < 0.45) { m.spritz -= dt; if (m.spritz <= 0) { m.spritz = 0.42; const w = zufallig(1.5, 4); for (let i = 0; i < 5; i += 1) teil(D.hx + 0.5, D.hy + 0.5, w + zufallig(-0.5, 0.5), -zufallig(4, 6), 0.6, 0.2, "rgba(190,226,236,.95)", { fall: 17, hoch: -1.2, tiefer: 1.6 }); } } if (D.voll > 0.3 && !m.alarm) { m.alarm = true; ton("hochwasser.alarm", { laut: 0.5, hoehe: 1 }, 700); } else if (D.voll < 0.05) m.alarm = false; } }
    // Die Spitze der Flut: Wo das Wasser gerade rasch steigt, schiebt es Schaum und Geröll vor sich her.
    if (S.phase !== K.FLUT || S.aus) front.da = false; else if (front.da) {
      const f = K.TEILE * kern.HZ, { d } = S, m = ruhig() ? 30 : 110; for (let i = 0; i < m; i += 1) { const x = Math.floor(Math.random() * B), y = S.y0 + Math.floor(Math.random() * (S.y1 - S.y0 - 1)), j = (y & RM) * B + x, h = d[j] - front.vor[j]; if (h < 0.09 || d[j] < 0.05) continue; const q = i % 3; teil(x + Math.random(), y + Math.random(), S.u[j] * f * 0.9 + zufallig(-3, 3), S.v[j] * f * 0.9 - (q ? zufallig(2, 7) : 0), 0.45, q ? zufallig(0.1, 0.2) : 0.3, q ? "rgba(252,253,250,.8)" : "#5f422b", { hoch: 0.3, eckig: !q, w: i, wd: 7, bremse: 0.4, fall: q ? 20 : 0, tiefer: 0.4 }); }
      const g = 1 - Math.exp(-dt * 4.5); for (let i = 0; i < d.length; i += 1) front.vor[i] += (d[i] - front.vor[i]) * g; if (S.t < 2.2 && !ruhig()) ruck(0.2 * (1 - S.t / 2.2)); if (S.t > 6) front.da = false;
    }
    // Gischt, wo es über einen Damm stürzt; Tropfen am Hang, bevor eine Quelle aufbricht
    for (let n = 0; n < 5; n += 1) { const x = 1 + Math.floor(Math.random() * (B - 2)), y = Math.floor(view.cam + Math.random() * L), i = (y & RM) * B + x; if (y >= S.y0 && y < S.y1 && S.d[i] > 0.05 && S.e[i] > 0.3) for (let j = 0; j < 3; j += 1) teil(x + Math.random(), y + Math.random(), zufallig(-2, 2), -zufallig(0.5, 3), 0.45, 0.2, j ? "rgba(246,252,252,.9)" : "#8d6844", { fall: 14, tiefer: 0.8 }); }
    for (const Q of S.quellen) if (Q.nass > 0 && Q.k === S.k && Math.random() < dt * (Q.offen ? 26 : 7)) { const p = Q.pfad[3]; teil(p[0] + zufallig(-1.4, 1.4), p[1] + zufallig(-1, 1), zufallig(-1.5, 1.5), -zufallig(0.5, Q.offen ? 5 : 1.5), 0.5, 0.2, Q.offen ? "rgba(246,252,252,.95)" : "rgba(150,200,214,.95)", { fall: 15, tiefer: 0.8 }); }
    for (const Q of S.quellen) if (Q.nass > 0 && !Q.offen) { const n = Math.floor(Q.pfad.length * 0.35); for (let i = 0; i < n; i += 2) { const p = Q.pfad[i], x = clamp(Math.floor(p[0] + zufallig(-1, 1)), 0, B - 1); if (feucht) feucht[((Math.floor(p[1]) & RM) * B) + x] = 1; } }
    if (!S.aus) stroemungTakt(S, dt);
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Was in einem Tal zum ersten Mal vorkommt
  const front = { da: false, vor: new Float32Array(B * RI) };
  const NEU = { 3: "Ein zweiter Bach kommt dazu", 4: "Mit der Flut kommen Baumstämme", 5: "Auf eine Kuh schüttet man keine Erde", 6: "Der Bach teilt sich", 7: "Aus dem Hang bricht eine Quelle" };
  const RADTON = { muehle: "hochwasser.muehle", saege: "hochwasser.saege", kraftwerk: "hochwasser.kraftwerk" };
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "ende") schluss(S, e); else if (state.stumm) continue;
      else if (e.art === "runde") { const D = e.D, m = zuDing(D), q = D.gang; m.hopp = 1; zahl(`+${e.wert}`, D.x + (D.runden % 2 ? 1.5 : -1.5), D.y, q > 2 ? "#ffd75e" : q > 1 ? "#fff0b8" : "#ffffff", [0, 1.9, 2.5, 3.5][q] + Math.min(0.6, e.wert * 0.04)); ton(RADTON[D.name], { laut: [0, 0.34, 0.44, 0.56][q], hoehe: [0, 0.94, 1, 1.06][q] }, 90); if (D.name !== "kraftwerk") funken(D.hx + 0.5, D.hy + 2.2, 5, 2.4, D.name === "saege" ? "#e9c48a" : "#f6ecd6", { leben: 0.7, r: 0.26, auf: 1.4 }); else funken(D.hx, D.hy - 5, 5, 4, "#fff2a0", { leben: 0.3, r: 0.16 }); }
      else if (e.art === "zurueck") ton("hochwasser.leer", { laut: 0.3, hoehe: 1 }, 60);
      else if (e.art === "flut") { front.da = true; front.vor.set(S.d); ton("hochwasser.flut", { laut: 0.75 }, 900); ruck(0.5); zittern([40, 50, 40]); for (const Q of S.quellen) if (Q.k === S.k && !Q.seite) { const p = Q.pfad[3]; ton("hochwasser.quelle", { laut: 0.5, nach: 0.5 }, 300); funken(p[0], p[1], 18, 7, ["#f4fbfb", "#a8dbe4", "#8d6844"], { leben: 0.8, r: 0.28, fall: 15, auf: 5 }); } }
      // Die Flut ist durch: Jedes Rad sagt, was es gebracht hat, und in der Mitte steht die Summe.
      else if (e.art === "ebbe") { for (const D of S.dinge) if (D.ertrag > 0) zahl(`+${D.ertrag}`, D.x, D.y, "#ffd75e", 3.6); bildwert.summe = e.punkte; bildwert.summeT = 0; }
      else if (e.art === "tal") { anfang(S); bildwert.schild = gegend(e.k).name; bildwert.unter = NEU[e.k] || ""; bildwert.schildT = 0; ton("hochwasser.gegend", { laut: 0.5 }, 500); }
      else if (e.art === "stamm") ton("hochwasser.stamm", { laut: 0.35 }, 400);
      else if (e.art === "ramme") { ton("hochwasser.ramme", { laut: 0.7 }, 200); ruck(0.55); zittern(25); funken(e.x, e.y, 16, 9, ["#8d6844", "#5d3d28", "#d9ae78", "#f4fbfb"], { leben: 0.8, r: 0.3, fall: 15, auf: 5, eckig: true }); }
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
    ruck(0.7); if (S.opfer) funken(S.opfer.hx + 0.5, S.opfer.hy + 3, 26, 8, ["#f4fbfb", "#a8dbe4", "#6fb4c8"], { leben: 0.9, r: 0.34, fall: 15, auf: 6 }); ton("hochwasser.ende", { laut: 0.8 }, 500);
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  // Was die Hand gerade tut, sieht man an ihr: Die Ladung schlägt auf, Erdbrocken fliegen, und wo der Damm fest wird, gibt es
  // einen zweiten, tieferen Schlag. Im Garten und auf einer Kuh staubt es nur.
  const wucht = { an: false, fest: false, x: 0, y: 0 };
  function aufschlag(S, k) {
    const w = 2.4 + S.druck * K.BREITER, n = ruhig() ? 7 : 15; for (let i = 0; i < n; i += 1) { const a = i / n * TAU, t = (5 + Math.random() * 5) * k; teil(S.hx + Math.cos(a) * w * 0.6, S.hy + Math.sin(a) * w * 0.6, Math.cos(a) * t, Math.sin(a) * t * 0.7 - 1.5 * k, 0.5, 0.5 + 0.35 * Math.random(), i % 3 ? "rgba(214,184,140,.55)" : "rgba(240,222,190,.6)", { bremse: 4.5 }); }
    for (let i = 0; i < 8; i += 1) teil(S.hx + zufallig(-w, w) * 0.5, S.hy, zufallig(-7, 7) * k, -zufallig(4, 9) * k, 0.55, 0.34, i % 2 ? "#b9834f" : "#7c5230", { fall: 24, tiefer: 1, eckig: true, w: Math.random() * 3, wd: 9 });
    ton("hochwasser.damm", { laut: 0.55 * k, hoehe: 1.25 - 0.35 * k }, 60); ruck(0.26 * k); zittern(Math.round(14 * k)); wucht.x = S.hx; wucht.y = S.hy;
  }
  function handBild(S) {
    if (!S.hc) { wucht.an = wucht.fest = false; return; } if (state.stumm) return;
    if (S.gab > 0.05 && !wucht.an) { wucht.an = true; aufschlag(S, 1); } if (S.druck >= 0.99 && !S.garten && !wucht.fest) { wucht.fest = true; aufschlag(S, 1.4); } else if (S.druck < 0.5) wucht.fest = false;
    if (wucht.an && S.gab > 0.05 && Math.hypot(S.hx - wucht.x, S.hy - wucht.y) > 5) { wucht.x = S.hx; wucht.y = S.hy; ton("hochwasser.damm", { laut: 0.3, hoehe: zufallig(1, 1.2) }, 90); }
    if (S.tick % 2) return; if (S.gab > 0.05) { const w = 2 + S.druck * K.BREITER; for (let i = 0; i < 3; i += 1) teil(S.hx + zufallig(-w, w), S.hy + zufallig(-w, w), zufallig(-4, 4), -zufallig(1, 5), 0.45, 0.32, i ? "#b9834f" : "#7c5230", { fall: 18, tiefer: 0.6, eckig: true, w: Math.random() * 3 }); zittern(4); }
    else if (S.garten) {
      const C = S.kuehe.find((q) => Math.hypot(S.hx - q.x, S.hy - q.y) < K.KUH_R + 0.5); bildwert.garten = 1; bildwert.gartenD = C || S.dinge.find((D) => D.k === S.k && D.art === "haus" && kern.imGarten(D, S.hx, S.hy)) || null;
      if (C) { zuKuh(C).stutzt = 1; ton("hochwasser.kuh", { laut: 0.4 }, 1500); } else ton("hochwasser.leer", { laut: 0.3 }, 340);
    }
  }
  // Wo oben Platz ist: unter der Leiste und den Schaltern für die Gegner
  function nachSchritt(S) { ereignisse(S); handBild(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Aufsetzen und ziehen: Unter dem Finger liegt sofort Erde. Mit Tasten führt man eine Schaufel (Pfeile oder WASD), die Leertaste schüttet.
  const finger = { id: null, x: 0, y: 0 }, tasten = new Set(), schaufel = { an: false, x: 24, y: 30, v: 0, zu: false };
  // Ein Druck auf «Fertig» oder «Zurück» gilt für die nächste Probe der Hand.
  const wunsch = { fertig: false, zurueck: 0 };
  const TASTE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const allesLos = () => { finger.id = null; tasten.clear(); schaufel.zu = false; wunsch.fertig = false; wunsch.zurueck = 0; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y) { if (finger.id !== null) return; finger.id = id; finger.x = x; finger.y = y; finger.neu = true; schaufel.an = false; }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && !ladeEl) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => { if (finger.id === event.pointerId) fingerZug(event.pointerId, ...ortIm(event)); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const fertig = () => { if (state.phase === "spiel" && !state.endet && state.S.phase === K.BAU) wunsch.fertig = true; }, zurueck = () => { if (state.phase === "spiel" && !state.endet && state.S.phase === K.BAU && finger.id === null && wunsch.zurueck < state.S.wege.length) wunsch.zurueck += 1; };
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (TASTE[event.code] && state.phase === "spiel") { event.preventDefault(); if (!event.repeat) { tasten.add(event.code); schaufel.an = true; } return; }
    if ((event.code === "Backspace" || event.code === "KeyZ") && state.phase === "spiel") { event.preventDefault(); zurueck(); return; }
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); if (!event.repeat && !ladeEl) losGehts(); } else if (state.phase === "spiel") { event.preventDefault(); if (event.repeat) return; if (event.code === "Enter") fertig(); else { schaufel.an = true; schaufel.zu = true; } }
  });
  document.addEventListener("keyup", (event) => { if (TASTE[event.code]) tasten.delete(event.code); else if (event.code === "Space") schaufel.zu = false; });
  function schaufelTakt(dt) {
    let x = 0, y = 0; for (const c of tasten) { x += TASTE[c][0]; y += TASTE[c][1]; } const n = Math.hypot(x, y); schaufel.v = n ? Math.min(38, Math.max(16, schaufel.v) + dt * 60) : 0; if (!n) return;
    const q = schaufel.v * dt / n; if (view.quer) { schaufel.y += x * q; schaufel.x += y * q; } else { schaufel.x += x * q; schaufel.y += y * q; } schaufel.x = clamp(schaufel.x, 1, B - 1); schaufel.y = clamp(schaufel.y, 0, L);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 0, c: 0 };
  // a, b: der Ort in Viertelzellen (b ab dem oberen Rand des Tals), c: 1 schütten, 2 zurücknehmen, 4 fertig. Ohne Finger bleibt der Ort stehen.
  function handLesen(H) {
    if (finger.id !== null) { const [x, y] = zuWelt(finger.x, finger.y); H.a = clamp(Math.round(x * K.TEIL), 0, B * K.TEIL); H.b = clamp(Math.round((y - view.cam) * K.TEIL), -K.MO * K.TEIL, (L + K.MU) * K.TEIL); H.c = 1; }
    else if (schaufel.zu) { H.a = Math.round(schaufel.x * K.TEIL); H.b = Math.round(schaufel.y * K.TEIL); H.c = 1; } else H.c = 0;
    // Zwischen zwei Mal Zurück liegt eine leere Probe, sonst zählt es nur einmal.
    if (wunsch.zurueck > 0 && !H.c) { if (hand.warZurueck) hand.warZurueck = false; else { H.c = 2; wunsch.zurueck -= 1; hand.warZurueck = true; } } else hand.warZurueck = false;
    if (wunsch.fertig) { H.c |= 4; wunsch.fertig = false; }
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
  // Zu sehen sind die letzten Dämme und dann die Flut. Saat, Tal und was der Pilot baut:
  const DEMO_SAATEN = [[3, 1, { raeder: [0, 3], haus: 1, quellen: true, breit: true, hausZuerst: true }], [15, 2, { raeder: [2, 0, 3], haus: 1, quellen: true, breit: true, hausZuerst: true }], [16, 4, { raeder: [2, 0, 4], haus: 2, quellen: true }]], DEMO_S = 13.5, demoDa = (S) => S.phase === K.BAU && S.wege.length > 1;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const [saat, k, wahl] = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919)), k), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat, wahl }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 3000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; for (const p of STR) p.y = -999; if (feucht) feucht.fill(0); bildwert.schildT = 9; bildwert.zoom = 1; if (!S) return;
    view.cam = camVor = S.cam; alteNeu(S); const G = gegend(S.k), w = wetter(S); bildwert.licht = G.licht.map((q, i) => q * w.licht[i]); bildwert.regen = w.regen; bildwert.truebe = w.truebe; bildwert.nacht = S.k % 5 === 4 ? 1 : 0; bildwert.summeT = 9; for (let i = 0; i < 20; i += 1) stroemungTakt(S, 0.03);
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    if (state.phase === "spiel") schaufelTakt(dt); const S = lauf(); if (S && !state.stumm) { view.cam = S.cam; bildTakt(S, dt); steuerTakt(S); }
    teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const roh = (now - last) / 1000, dt = clamp(roh, 0, 0.1); last = now; messen(); bild?.tempo(roh); takt(dt); zeichnen(); }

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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, stumm: false });
    hand.a = hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); schaufel.an = false; schaufel.x = 24; schaufel.y = 30; bildwert.hinweis = state.neuling && !bildwert.gekonnt ? 1 : 0; shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt hws-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; ladeZeigen(); messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Bau Dämme, bevor die Flut kommt: Wasser auf die Mühlräder, nicht in die Häuser! Räder in vollem Tempo zählen fünffach. Halten macht den Damm breit und fest.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = {
    zeit: "", kaeserei: "Das Wasser stand in der Käserei", alphuette: "Die Alphütte lief voll", baeckerei: "Das Wasser stand in der Bäckerei", schule: "Das Schulhaus stand unter Wasser", post: "Die Post ging den Bach hinunter",
    forsthaus: "Das Forsthaus stand unter Wasser", jagd: "Die Jagdhütte lief voll", skihuette: "Das Wasser stand in der Skihütte", hotel: "Das Hotel hatte fliessend Wasser in allen Zimmern",
    krone: "In der «Krone» stand das Wasser am Stammtisch", feuerwehr: "Ausgerechnet die Feuerwehr lief voll", hallenbad: "Das Hallenbad wurde zum Freibad",
  };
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
      rechnung: punkte ? [["Langsame Räder, einfach", 1], ["Schnelle Räder, doppelt", 2], ["Volles Tempo, fünffach", 3]].filter(([, n]) => S.je[n] > 0).map(([was, n]) => ({ was, punkte: S.je[n] })) : null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Hochwasser", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "floodDam", fassung: "h5", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "floodDam", host, art: "tempo", fassung: "h5", zufall, uhr: () => state.ms }) || null;
  startRun(); bildLaden(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = state.S.W, l = []; for (let k = 0; l.length < n && k < 12; k += 1) for (const D of kern.abschnitt(W, k).dinge) l.push(`${D.name}/${Math.round(D.x)}/${Math.round(D.y * 10)}`); return l.slice(0, n).join(" ") + " " + kern.bodenVon(W, 0).reduce((a, v, i) => (a + Math.round(v * 1e4) * (i % 97 + 1)) % 1000003, 0); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappHochwasser = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, schaufel, bildwert, zuBild, zuWelt, anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0 && (!bild || bild.bereit)), bild: () => bild,
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
