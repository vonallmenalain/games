/*
 * toeffli.js – Töffli.
 * ---------------------------------------------------------------------------
 * Eine Passstrasse in der Abenddämmerung, von der Seite: hinten glühen die
 * Gipfel, davor Arven, Heuschober und Kühe, unten im Tal gehen die Lichter
 * an, und mit jedem Meter wird es dunkler. Auf der Strasse knattert ein
 * Töffli bergab – über Holzrampen, Tobel und alle acht Abschnitte über die
 * grosse Heuschanze.
 *
 * Ein Knopf: Am Boden heisst Halten Gas, Loslassen rollen. In der Luft
 * heisst Halten drehen – ein Rückwärtssalto, immer gleich schnell; wer
 * loslässt, hört auf zu drehen, und das Töffli legt sich nach der
 * Flugbahn, sobald es nicht mehr weit daneben liegt (K.FOLGE). Gelandet
 * wird mit den Rädern zuerst und nicht zu schief (K.TOL) – sonst ist die
 * Fahrt vorbei. Über einen Tobel kommt nur, wer Schwung hat.
 *
 * Der Tank leert sich mit der Zeit, später schneller. Jeder gelandete Salto
 * füllt ihn nach (ein Doppelsalto viel mehr) und gibt Punkte. Ist er leer,
 * rollt das Töffli aus. Punkte: jeder Meter einer, dazu je Salto 10,
 * Doppelsalto 30, dreifach 60.
 *
 * Schwerer wird es mit den Metern (K.EINSTIEG, K.RAMPE): kürzere Anläufe,
 * breitere Tobel, die mehr Schwung brauchen, kürzere Landehänge, höhere
 * Geschwindigkeit, durstigerer Motor. Die Heuschanze steht fest an jedem
 * achten Abschnitt und ist immer gleich gebaut.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in Metern, nur mit
 * Grundrechenarten und Wurzeln (Sinus und Arcustangens als Reihen): dieselbe
 * Saat (zufall.js – im Turnier für alle dieselbe Welt) und derselbe Finger
 * geben auf jedem Gerät dieselbe Fahrt. Der Finger zählt alle drei Schritte
 * (33 ms, im Takt der Aufzeichnung): Die Aufzeichnung (geist.js) hält genau
 * diese Zustände fest, und wer einen Lauf anschaut, sieht ihn Schritt für
 * Schritt neu entstehen.
 *
 * Die Gegner (geist.js) fahren als blasse Töffli mit (a, b: wo ihr Töffli
 * war, in Dezimetern; c: 1, solange der Finger lag, 4 nach dem Ende, dazu
 * die Neigung in 64steln einer Drehung mal 8).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "toeffli") return;

  const host = document.querySelector("#tfl-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – welche Sprünge kommen und wie sie gebaut sind.
  // Wo die Heuschanze steht, ist fest (jeder K.HEU_ALLE-te Abschnitt). Rauch,
  // Funken und die Dinge am Wegrand nehmen Math.random oder eigene Saaten.
  const zufall = window.LernappZufall?.fuer?.("mopedFlip") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Welt, das Töffli und der Tank – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = Object.assign({
      TAKT_MS: 11,            // ein Schritt der Rechnung (ms)
      EIN: 3,                 // der Finger zählt alle drei Schritte (33 ms)
      DX: 0.2,                // Abstand der Höhenpunkte (m)
      G: 14,                  // Schwerkraft (m/s²)
      GAS: 8,                 // so stark zieht der Motor aus dem Stand (m/s²) …
      VMAX0: 11.5,            // … bis zu dieser Geschwindigkeit, am Anfang (m/s),
      VMAX1: 14,              // … und am Ende der Steigerung
      ROLL: 1.2,              // ohne Gas rollt er aus (m/s²)
      ZUG: 1.2,               // schneller als VMAX bremst ihn der Fahrtwind (1/s)
      ROT: [7.6, 10.5],       // so schnell dreht er, solange man in der Luft hält (rad/s) – am Anfang, am Ende
      ROT_A: 42,              // so schnell kommt die Drehung in Gang (rad/s²) …
      ROT_B: 70,              // … und so schnell hört sie nach dem Loslassen auf
      LUFT_ROT: [0.25, 0.12], // erst so lange nach dem Absprung dreht Halten (s) – am Anfang, am Ende
      FOLGE: [0.8, 0.3],      // ohne Halten legt er sich nach der Flugbahn, wenn er weniger
      FOLGE_K: 7,             //   als FOLGE (rad) daneben liegt – so schnell (1/s)
      TOL: 0.62,              // so schief darf er aufsetzen (rad, gut 35°)
      VERLUST: 0.4,           // schief aufgesetzt kostet Schwung: bei TOL so viel
      ACHSE: 0.52,            // halber Radstand (m)
      RAD: 0.26,              // Radius der Räder
      KOPF: 1.55,             // der Helm über dem Boden, wenn er steht
      BRUST: 0.95,            // die Brust des Fahrers
      SNAP: 0.03,             // fällt der Boden schneller weg als er, hebt er ab (m)
      KNICK: 1.2,             // so stark darf die Steigung von einem Höhenpunkt zum nächsten fallen – mehr ist eine Kante
      START: 24,              // so lang ist die Strasse vor dem ersten Sprung (m)
      X_START: 2,             // hier steht er am Anfang
      TANK_AB0: 0.05,         // so viel vom Tank braucht er je Sekunde, am Anfang …
      TANK_AB1: 0.095,        // … am Ende der Steigerung …
      TANK_AB_MAX: 0.11,      // … und danach höchstens
      TANK_SALTO: [0, 0.32, 0.8, 1, 1],  // so viel füllt ein Salto nach (einfach, doppelt, …)
      EINSTIEG: 60,           // bis hier bleibt alles leicht (m) …
      RAMPE: 650,             // … dann wird es auf so vielen Metern schwerer
      HEU_ALLE: 8,            // jeder achte Abschnitt ist die Heuschanze
      FLUG_HEU: 1.85,         // so lange fliegt er über die Heuschanze (s) – immer gleich
      FLUG_MITTEL: [1.24, 0.98],  // über eine mittlere Rampe: am Anfang, am Ende der Steigerung
      FLUG_GROSS: [1.62, 1.3],    // über eine grosse
      HANG_MAX: 40,           // so steil wird ein Landehang höchstens (Grad)
      STEHEN_S: 1.5,          // so lange darf er stehen (s)
      LEER_S: 2.5,            // so lange rollt er am Boden mit leerem Tank (s)
      RAND: 1.1,              // so weit hinter der Kante landet, wer mit wenig Schwung kommt (m)
      TIEF: 1.8,              // so tief unter der Kante ist er im Tobel verloren (m)
    }, Z);
    const DT = K.TAKT_MS / 1000;

    // --- Winkel ohne Math.sin: auf jedem Gerät dieselben Zahlen ---
    const PI = 3.141592653589793;
    const TAU = 2 * PI;
    const HALB = PI / 2;
    function sin(x) {
      x -= TAU * Math.round(x / TAU);
      if (x > HALB) x = PI - x;
      else if (x < -HALB) x = -PI - x;
      const q = x * x;
      return x * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - q / 156))))));
    }
    const cos = (x) => sin(x + HALB);
    function atan(z) {
      if (z < 0) return -atan(-z);
      if (z > 1) return HALB - atan(1 / z);
      // Halbieren: atan z = 2 atan(z / (1 + √(1 + z²))), dann die Reihe.
      const u = z / (1 + Math.sqrt(1 + z * z));
      const q = u * u;
      let s = 0;
      let p = u;
      for (let k = 1; k <= 23; k += 2) {
        s += (k % 4 === 1 ? p : -p) / k;
        p *= q;
      }
      return 2 * s;
    }
    function atan2(y, x) {
      if (x > 0) return atan(y / x);
      if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
      return y > 0 ? HALB : y < 0 ? -HALB : 0;
    }
    const wrap = (a) => a - TAU * Math.round(a / TAU);
    const tanGrad = (grad) => { const r = (grad * PI) / 180; return sin(r) / cos(r); };
    const mix = (ab, r) => ab[0] + (ab[1] - ab[0]) * r;

    // Wie schwer: 0 bis zum Einstieg, dann bis 1.
    function q(x) {
      const t = (x - K.EINSTIEG) / K.RAMPE;
      return t <= 0 ? 0 : t >= 1 ? 1 : t;
    }
    const vmaxBei = (qq) => K.VMAX0 + (K.VMAX1 - K.VMAX0) * qq;
    function tankAb(x) {
      const t = Math.max(0, (x - K.EINSTIEG) / K.RAMPE);
      return Math.min(K.TANK_AB_MAX, K.TANK_AB0 + (K.TANK_AB1 - K.TANK_AB0) * t);
    }
    const saltoPunkte = (n) => (n * (n + 1) * 10) / 2;

    // -------------------------------------------------------------------------
    // Die Welt: Höhenpunkte alle DX Meter (NaN über einem Tobel), dazu die
    // Abschnitte – was wo steht, fürs Bild und die Prüfung.
    // -------------------------------------------------------------------------
    function bis(W, x1, f) {
      const n = Math.round(x1 / K.DX);
      for (let i = W.h.length; i <= n; i += 1) W.h.push(f(i * K.DX));
      W.x = (W.h.length - 1) * K.DX;
      W.y = W.h[W.h.length - 1];
    }

    function boden(W, x) {
      const f = x / K.DX;
      const i = Math.floor(f);
      if (i < 0) return W.h[0];
      if (i + 1 >= W.h.length) return f === i && i < W.h.length ? W.h[i] : NaN;
      const a = W.h[i];
      const t = f - i;
      if (t === 0) return a;
      const b = W.h[i + 1];
      return a + (b - a) * t;
    }

    function steigung(W, x) {
      const i = Math.floor(x / K.DX);
      if (i < 0) return 0;
      if (i + 1 >= W.h.length) return NaN;
      return (W.h[i + 1] - W.h[i]) / K.DX;
    }

    // Die Steigung, in der er fährt: Steht er knapp hinter einer Kante (der
    // Boden fällt im nächsten Höhenpunkt steil ab), die Steigung, aus der er
    // kam – so hebt er dort ab, statt die Wand hinunterzufahren.
    function fahrSteigung(W, x) {
      const s = steigung(W, x);
      const hinten = steigung(W, x - K.DX);
      return s === s && hinten === hinten && hinten - s > K.KNICK ? hinten : s;
    }

    // Wie schief der Boden unter den Rädern liegt (Steigung). Bricht er unter
    // einem Rad weg (Kante, Rampe), zählt der Boden unter dem Töffli selbst.
    function neigung(W, x, y) {
      const A = K.ACHSE;
      const h = boden(W, x - A);
      const v = boden(W, x + A);
      const s1 = h === h ? (y - h) / A : NaN;
      const s2 = v === v ? (v - y) / A : NaN;
      const lokal = fahrSteigung(W, x);
      if (s1 !== s1 && s2 !== s2) return lokal === lokal ? lokal : 0;
      if (s1 !== s1) return s2;
      if (s2 !== s2) return s1;
      if (s1 - s2 > 0.5 || s2 - s1 > 0.5) return lokal === lokal ? lokal : s1;
      return (s1 + s2) / 2;
    }

    const GROESSE = {
      klein: { hk: [0.45, 0.65], al: [16, 21] },
      mittel: { hk: [0.8, 1.1], al: [24, 29] },
      gross: { hk: [1.1, 1.4], al: [29, 33] },
    };
    // Die ersten Abschnitte stehen fest: erst ein Hüpfer, dann eine Rampe
    // für den ersten Salto, ein schmaler Tobel …
    const EINFUEHRUNG = [
      { art: "rampe", gr: "klein" },
      { art: "rampe", gr: "mittel" },
      { art: "tobel", gr: "klein" },
      { art: "rampe", gr: "mittel" },
      { art: "strasse" },
      { art: "tobel", gr: "klein" },
      { art: "rampe", gr: "gross" },
    ];

    function neueWelt(zahl) {
      const W = { zahl, h: [], x: 0, y: 0, ab: [], luecken: [] };
      bis(W, K.START, () => 0);
      W.ab.push({ s: 0, art: "start", gr: "", x0: 0, x1: W.x, y0: 0, y1: 0, deko: Math.floor(zahl() * 1e9) });
      return W;
    }

    function weltBis(W, x) {
      while (W.x < x) abschnitt(W);
    }

    function abschnitt(W) {
      const z = W.zahl;
      const s = W.ab.length;
      const qq = q(W.x);
      let plan;
      if (s % K.HEU_ALLE === 0) plan = { art: "heu" };
      else if (s <= EINFUEHRUNG.length) plan = { ...EINFUEHRUNG[s - 1] };
      else {
        const r = z();
        // Nie zwei Strassenstücke hintereinander: Ohne Sprung gibt es kein Benzin.
        const wS = W.ab[s - 1].art === "strasse" ? 0 : 0.16 * (1 - qq) + 0.04;
        const wT = 0.28 + 0.2 * qq;
        plan = r < wS ? { art: "strasse" } : r < wS + wT ? { art: "tobel" } : { art: "rampe" };
        if (plan.art !== "strasse") {
          const r2 = z();
          // Kleine Sprünge (zu kurz für einen Salto) werden später selten:
          // Dann ist fast jeder Sprung einer für einen Salto.
          plan.gr = plan.art === "tobel"
            ? (r2 < 0.55 - 0.45 * qq ? "klein" : "mittel")
            : (r2 < 0.22 - 0.16 * qq ? "klein" : r2 < 0.72 ? "mittel" : "gross");
        }
      }
      const A = { s, art: plan.art, gr: plan.gr || "", x0: W.x, y0: W.y, deko: Math.floor(z() * 1e9) };
      if (A.art === "strasse") strasse(W, A);
      else sprung(W, A, qq);
      A.x1 = W.x;
      A.y1 = W.y;
      W.ab.push(A);
    }

    function strasse(W, A) {
      const z = W.zahl;
      const L = 20 + 12 * z();
      const amp = (0.4 + 0.8 * z()) * (z() < 0.5 ? -1 : 1);
      const fall = -0.04 * z();
      const x0 = W.x, y0 = W.y;
      bis(W, x0 + L, (x) => {
        const u = (x - x0) / L;
        return y0 + fall * (x - x0) + (amp * (1 - cos(TAU * u))) / 2;
      });
    }

    // Der Landehang: oben eine Kuppe (kn), dann gerade (ll) mit der Neigung
    // tb, unten ein Bogen (tr) in die Ebene.
    function hangY(x, x0, y0, tb, kn, ll, tr) {
      const s = x - x0;
      if (s <= kn) return y0 - (tb * s * s) / (2 * kn);
      const y1 = y0 - (tb * kn) / 2;
      if (s <= kn + ll) return y1 - tb * (s - kn);
      const y2 = y1 - tb * ll;
      const u = Math.min(s - kn - ll, tr);
      return y2 - tb * (u - (u * u) / (2 * tr));
    }

    // Probefahrt zur Planung: mit Vollgas von x0 bis zum Absprung …
    function rollen(W, x0, v0) {
      const P = {
        W, x: x0, y: boden(W, x0), v: v0, vx: v0, vy: 0, w: 0, dw: 0, auf: true, tank: 1, leer: false,
        steht: 0, aus: false, grund: "", ereignis: [], spruenge: 0, abW: 0, abX: 0, dreh: 0, luftT: 0, verlust: null, leerT: 0,
      };
      for (let n = 0; n < 6000 && P.auf && !P.aus; n += 1) bodenSchritt(P, true, q(P.x));
      return P.auf || P.aus ? null : P;
    }

    // … und im Flug, bis er unter die Fläche kommt.
    function fliegen(P, flaeche) {
      let x = P.x, y = P.y, vy = P.vy, t = 0;
      const vx = P.vx;
      for (let n = 0; n < 700; n += 1) {
        if (y <= flaeche(x)) break;
        vy -= K.G * DT;
        x += vx * DT;
        y += vy * DT;
        t += DT;
      }
      return { x, y, t, vy };
    }

    function sprung(W, A, qq) {
      const z = W.zahl;
      const heu = A.art === "heu";
      let tobel = A.art === "tobel";
      const vmax = vmaxBei(qq);
      const anlauf = heu ? 26 : Math.max(7, 15 - 8 * qq + 6 * z());
      const G = GROESSE[A.gr] || GROESSE.mittel;
      const hk = heu ? 1.8 : mix(G.hk, z()) * (tobel ? 0.55 : 1);
      const al = heu ? 36 : mix(G.al, z()) * (tobel ? 0.78 : 1);
      // Wie lange er fliegen soll, mit Vollgas angekommen: Danach richtet
      // sich der Landehang. Später wird es knapper.
      // Ein mittlerer Tobel fliegt so lange wie eine mittlere Rampe: Ein
      // Salto geht sich aus. Ein kleiner (Rampe oder Tobel) ist ein Hüpfer.
      const flugZiel = heu ? K.FLUG_HEU
        : A.gr === "klein" ? 0.64 + 0.08 * z()
          : A.gr === "gross" ? K.FLUG_GROSS[0] + (K.FLUG_GROSS[1] - K.FLUG_GROSS[0]) * qq + 0.06 * z()
            : K.FLUG_MITTEL[0] + (K.FLUG_MITTEL[1] - K.FLUG_MITTEL[0]) * qq + 0.06 * z();
      const fallZ = z();
      const beZ = z();
      const fall = heu ? 0 : -0.03 * fallZ;
      const xa0 = W.x, ya0 = W.y;
      bis(W, xa0 + anlauf, (x) => ya0 + fall * (x - xa0));
      const xr = W.x, ya = W.y;
      const lk = Math.max(2, Math.round((2 * hk) / tanGrad(al) / K.DX)) * K.DX;
      bis(W, xr + lk, (x) => { const u = (x - xr) / lk; return ya + hk * u * u; });
      const xl = W.x, yl = W.y;
      A.rampe = { x0: xr, x1: xl, y0: ya, hk, al, art: heu ? "heu" : "holz" };
      // Wie er abspringt, wenn er langsam (lo), mit Vollgas (nom) oder
      // schneller (hi) ankommt.
      const vmaxA = vmax;
      const nom = rollen(W, A.x0, vmaxA);
      const lo = rollen(W, A.x0, vmaxA * (0.5 + 0.3 * qq)) || nom;
      const hi = rollen(W, A.x0, vmaxA * 1.08) || nom;
      const tr = 4;
      const knR = heu ? 3.2 : 2.2;
      // Der Landehang: so steil (und wenn nötig so viel tiefer), dass der
      // Flug flugZiel dauert (halbieren).
      let be = tobel ? 6 + 9 * beZ : 8;
      let senk = 0;
      if (!tobel && nom) {
        const zeit = (b, d) => fliegen(nom, (x) => (x < xl ? -1e9 : hangY(x, xl, ya - d, tanGrad(b), knR, 1e6, tr))).t;
        if (zeit(K.HANG_MAX, 0) < flugZiel) {
          be = K.HANG_MAX;
          let a = 0, b = 8;
          for (let n = 0; n < 10; n += 1) { const m = (a + b) / 2; if (zeit(be, m) < flugZiel) a = m; else b = m; }
          senk = (a + b) / 2;
        } else if (zeit(8, 0) < flugZiel) {
          let a = 8, b = K.HANG_MAX;
          for (let n = 0; n < 10; n += 1) { const m = (a + b) / 2; if (zeit(m, 0) < flugZiel) a = m; else b = m; }
          be = (a + b) / 2;
        }
      }
      let breite = 0;
      let yf = 0;
      if (tobel) {
        yf = yl - (0.4 + 1.1 * z() + 0.6 * qq);
        const wMax = lo ? fliegen(lo, () => yf).x - xl - K.RAND : 0;
        const k = Math.min(0.95, 0.6 + 0.28 * qq + 0.08 * z());
        breite = Math.max(Math.min(13, wMax * k), Math.min(2.4, wMax * 0.92));
        // Reicht der Schwung nicht einmal dafür, wird es eine Rampe.
        if (breite < 1.5) tobel = false;
        else if (A.gr !== "klein" && nom) {
          // Der Hang hinter dem Tobel: so steil (und wenn nötig so viel
          // tiefer), dass der Flug flugZiel dauert.
          const xf0 = xl + Math.max(2, Math.round(breite / K.DX)) * K.DX;
          const zeit = (b, d) => fliegen(nom, (x) => (x < xf0 ? -1e9 : hangY(x, xf0, yf - d, tanGrad(b), 0.8, 1e6, tr))).t;
          if (zeit(be, 0) < flugZiel) {
            if (zeit(K.HANG_MAX, 0) < flugZiel) {
              let a = 0, b = 6;
              for (let n = 0; n < 10; n += 1) { const m = (a + b) / 2; if (zeit(K.HANG_MAX, m) < flugZiel) a = m; else b = m; }
              be = K.HANG_MAX;
              senk = (a + b) / 2;
              yf -= senk;
            } else {
              let a = be, b = K.HANG_MAX;
              for (let n = 0; n < 10; n += 1) { const m = (a + b) / 2; if (zeit(m, 0) < flugZiel) a = m; else b = m; }
              be = (a + b) / 2;
            }
          }
        }
      }
      A.art = heu ? "heu" : tobel ? "tobel" : "rampe";
      const tb = tanGrad(be);
      let x0, y0, kn;
      if (tobel) {
        const xf = xl + Math.max(2, Math.round(breite / K.DX)) * K.DX;
        bis(W, xf - K.DX, () => NaN);
        x0 = xf; y0 = yf; kn = 0.8;
        A.luecke = { x0: xl, x1: xf, yl, yf, unten: Math.min(yl, yf) - K.TIEF };
        W.luecken.push(A.luecke);
      } else {
        // Hinter der Rampe fällt die Strasse ab: gleich hinter der Kante die
        // Rückwand hinunter auf die Strasse (ya), dann der Hang.
        x0 = xl; y0 = ya - senk; kn = knR;
      }
      const flaeche = (x) => (x < x0 ? -1e9 : hangY(x, x0, y0, tb, kn, 1e6, tr));
      const weit = hi ? fliegen(hi, flaeche).x : x0 + 8;
      const ll = Math.max(tobel ? 4 : 5, (weit - x0 - kn) * (1.2 - 0.12 * qq) + 2);
      bis(W, x0 + kn + ll + tr, (x) => hangY(x, x0, y0, tb, kn, ll, tr));
      A.hang = { x0, y0, be, kn, ll, tr, x1: W.x, senk };
      // Wie lange er fliegt, mit Vollgas angekommen (für die Prüfung und das Bild).
      A.flug = nom ? Math.round(fliegen(nom, flaeche).t * 100) / 100 : 0;
    }

    function abschnittBei(W, x) {
      const ab = W.ab;
      let lo = 0, hi = ab.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ab[mid].x0 <= x) lo = mid; else hi = mid - 1;
      }
      return ab[lo];
    }

    function lueckeBei(W, x) {
      const L = W.luecken;
      for (let i = L.length - 1; i >= 0; i -= 1) {
        if (L[i].x0 <= x && x <= L[i].x1) return L[i];
        if (L[i].x1 < x) break;
      }
      return null;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      weltBis(W, 120);
      const x = K.X_START;
      return {
        W, tick: 0, ms: 0, x, y: boden(W, x), vx: 0, vy: 0, v: 0, w: 0, dw: 0, auf: true,
        abW: 0, abX: 0, dreh: 0, luftT: 0, tank: 1, leer: false, leerT: 0, steht: 0, aus: false, grund: "",
        meter: 0, saltoP: 0, punkte: 0, spruenge: 0, saltos: 0, doppel: 0, landungen: 0,
        ereignis: [], verlust: null,
      };
    }

    const klon = (S) => ({ ...S, ereignis: [] });

    function aus(S, wie) {
      if (S.aus) return;
      S.aus = true;
      S.grund = wie;
      S.verlust = { wie, x: S.x, y: S.y, vx: S.vx, vy: S.vy, w: S.w, dw: S.dw, auf: S.auf };
      S.ereignis.push({ art: "sturz", wie });
    }

    function bodenSchritt(S, gas, qq) {
      const W = S.W;
      const vmax = vmaxBei(qq);
      let s = fahrSteigung(W, S.x);
      if (s !== s) s = 0;
      const c = 1 / Math.sqrt(1 + s * s);
      const sn = s * c;
      let a = -K.G * sn;
      if (gas) a += S.v < vmax ? K.GAS * (1 - S.v / vmax) : -K.ZUG * (S.v - vmax);
      else a -= K.ROLL + (S.v > vmax ? K.ZUG * (S.v - vmax) : 0);
      S.v += a * DT;
      if (S.v < 0) S.v = 0;
      const vx = S.v * c;
      const vy = S.v * sn - K.G * DT;
      const nx = S.x + vx * DT;
      const ny = S.y + vy * DT;
      const ng = boden(W, nx);
      if (ng !== ng || ng < ny - K.SNAP) {
        // Der Boden fällt schneller weg, als er fällt: Absprung.
        S.auf = false;
        S.abW = S.w;
        S.abX = S.x;
        S.x = nx;
        S.y = ny;
        S.vx = vx;
        S.vy = vy;
        S.dw = 0;
        S.dreh = 0;
        S.luftT = 0;
        S.spruenge += 1;
        S.ereignis.push({ art: "absprung", x: S.x, y: S.y, v: S.v });
        return;
      }
      S.x = nx;
      S.y = ng;
      S.vx = vx;
      S.vy = S.v * sn;
      S.w = atan(neigung(W, S.x, S.y));
      if (S.v < 0.15) {
        S.steht += DT;
        if (S.steht > K.STEHEN_S) aus(S, S.leer ? "leer" : "stehen");
      } else S.steht = 0;
      // Ohne Benzin rollt er aus – nach LEER_S ist Schluss, wenn kein Salto nachfüllt.
      if (S.leer) {
        S.leerT += DT;
        if (S.v < 0.4 || S.leerT > K.LEER_S) aus(S, "leer");
      }
    }

    function luftSchritt(S, d, qq) {
      const rot = K.ROT[0] + (K.ROT[1] - K.ROT[0]) * qq;
      const folge = K.FOLGE[0] + (K.FOLGE[1] - K.FOLGE[0]) * qq;
      const frei = K.LUFT_ROT[0] + (K.LUFT_ROT[1] - K.LUFT_ROT[0]) * qq;
      const W = S.W;
      S.vy -= K.G * DT;
      S.x += S.vx * DT;
      S.y += S.vy * DT;
      S.luftT += DT;
      const w0 = S.w;
      if (d && S.luftT > frei) S.dw = Math.min(rot, S.dw + K.ROT_A * DT);
      else S.dw = Math.max(0, S.dw - K.ROT_B * DT);
      S.w += S.dw * DT;
      // Ohne Halten legt er sich nach der Flugbahn, und kurz vor dem Boden
      // nach dem Hang, auf dem er gleich landet – wenn er nahe daran liegt.
      if ((!d || S.luftT <= frei) && S.dw < 1) {
        const xv = S.x + S.vx * 0.12;
        const b = boden(W, xv);
        const sv = steigung(W, xv);
        const bahn = atan2(S.vy, S.vx);
        let ziel = bahn;
        let k = 1;
        if (b === b && sv === sv) {
          k = Math.min(1, Math.max(0, (S.y - b - 0.6) / 1.8));
          ziel = atan(sv) + (bahn - atan(sv)) * k;
        }
        const ab = wrap(ziel - S.w);
        if (ab < folge && ab > -folge) {
          const v2 = S.vx * S.vx + S.vy * S.vy;
          S.w += (k * -K.G * S.vx * DT) / Math.max(1, v2) + ab * Math.min(1, K.FOLGE_K * DT);
        }
      }
      S.dreh += S.w - w0;
      // Berührt er den Boden? Erst Helm und Brust, dann die Räder.
      const cw = cos(S.w), sw = sin(S.w);
      const ox = -sw, oy = cw;
      // Hinter der Absprungkante landet niemand: Beim Absprung steht das
      // Hinterrad noch auf der Rampe, bis zu ACHSE hinter abX.
      const hinten = S.abX + K.ACHSE + 0.15;
      for (const hoch of [K.KOPF, K.BRUST]) {
        const px = S.x + ox * hoch, py = S.y + oy * hoch;
        if (px < hinten) continue;
        const b = boden(W, px);
        if (b === b && py <= b) { aus(S, "kopf"); return; }
      }
      let tief = -1;
      for (let k = -1; k <= 1; k += 2) {
        const px = S.x + k * K.ACHSE * cw + ox * K.RAD;
        if (px < hinten) continue;
        const py = S.y + k * K.ACHSE * sw + oy * K.RAD - K.RAD;
        const b = boden(W, px);
        if (b === b && py <= b) tief = Math.max(tief, b - py);
      }
      if (tief >= 0) { landen(S, tief); return; }
      const L = lueckeBei(W, S.x);
      if ((L && S.y < L.unten) || S.luftT > 7) aus(S, "tobel");
    }

    function landen(S, tief) {
      const W = S.W;
      // Zu tief im Boden: Er ist an die Kante gefahren, nicht darauf gelandet.
      if (tief > 0.3 + Math.abs(S.vy) * DT * 1.5) { aus(S, "kante"); return; }
      // Hängt das Töffli mit der Mitte noch über dem Tobel: vor an die Kante.
      if (boden(W, S.x) !== boden(W, S.x)) {
        let x = S.x;
        for (let n = 0; n < 8 && boden(W, x) !== boden(W, x); n += 1) x += K.DX;
        if (boden(W, x) !== boden(W, x)) { aus(S, "kante"); return; }
        S.x = x + 0.01;
      }
      const y = boden(W, S.x);
      const sg = neigung(W, S.x, y);
      const tg = atan(sg);
      const ab = wrap(S.w - tg);
      if (ab > K.TOL || ab < -K.TOL) { aus(S, "landung"); return; }
      const c = 1 / Math.sqrt(1 + sg * sg);
      const vt = (S.vx + S.vy * sg) * c;
      const vn = (S.vy - S.vx * sg) * c;
      const f = 1 - K.VERLUST * (ab / K.TOL) * (ab / K.TOL);
      const n = Math.max(0, Math.round((S.dreh - (tg - S.abW)) / TAU));
      // Die Federung macht aus einem Teil des Aufpralls wieder Fahrt.
      const ganz = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
      S.v = Math.max(0, Math.min(ganz, vt + 0.5 * (vn < 0 ? -vn : vn)) * f);
      S.auf = true;
      S.y = y;
      S.w = tg;
      S.dw = 0;
      S.steht = 0;
      S.vx = S.v * c;
      S.vy = S.v * sg * c;
      S.landungen += 1;
      S.ereignis.push({ art: "landung", n, ab, vn, x: S.x, y: S.y, flug: S.luftT });
      if (n >= 1) {
        const p = saltoPunkte(n);
        S.saltoP += p;
        S.saltos += n;
        if (n >= 2) S.doppel += 1;
        const voll = K.TANK_SALTO[Math.min(n, K.TANK_SALTO.length - 1)];
        S.tank = Math.min(1, S.tank + voll);
        if (S.leer && S.tank > 0) { S.leer = false; S.leerT = 0; }
        S.ereignis.push({ art: "salto", n, punkte: p, tank: voll, x: S.x, y: S.y });
      }
    }

    // Ein Schritt: d – liegt der Finger (1) oder nicht (0).
    function schritt(S, d) {
      S.ereignis = [];
      if (S.aus) return;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      weltBis(S.W, S.x + 90);
      if (!S.leer) {
        S.tank -= tankAb(S.x) * DT;
        if (S.tank <= 0) {
          S.tank = 0;
          S.leer = true;
          S.ereignis.push({ art: "leer" });
        }
      }
      const qq = q(S.x);
      if (S.auf) bodenSchritt(S, d && !S.leer, qq);
      else luftSchritt(S, d, qq);
      S.meter = Math.max(0, Math.floor(S.x - K.X_START));
      S.punkte = S.meter + S.saltoP;
    }

    return {
      K, neueWelt, weltBis, neuerLauf, schritt, klon, boden, steigung, neigung, q, vmaxBei, tankAb,
      abschnittBei, lueckeBei, saltoPunkte, sturz: aus, sin, cos, atan, atan2, wrap, hangY,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): am Boden immer Gas, in
  // der Luft probiert er aus, wie lange er halten kann – so viele Saltos wie
  // möglich, sauber gelandet. art: wagt (höchstens so viele Saltos), streu
  // (wie ungenau er loslässt, ms), zoegern (wie spät, ms), saat.
  function pilotBauen(kern) {
    const K = kern.K;
    function zufallVon(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function gauss(rnd) {
      const u = Math.max(1e-9, rnd()), v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    function pilotNeu(art = {}) {
      return { art, plan: null, rnd: zufallVon(art.saat ?? 7) };
    }
    // So lange (Schritte ab jetzt) halten, dann loslassen: wie landet er?
    function probe(S, r) {
      const C = kern.klon(S);
      let land = null;
      let t = 0;
      for (; t < 800 && !C.auf && !C.aus; t += 1) {
        kern.schritt(C, t < r ? 1 : 0);
        for (const e of C.ereignis) if (e.art === "landung") land = e;
      }
      // zuende: Er war unten, bevor er losliess – länger halten ändert nichts mehr.
      return { aus: C.aus, n: land ? land.n : -1, ab: land ? Math.abs(land.ab) : 9, zuende: t <= r };
    }
    // Für jede Zahl Saltos: in welchem Fenster (Schritte ab jetzt) er
    // loslassen darf. Gewählt wird die grösste Zahl, deren Fenster breit
    // genug ist (art.fenster, in ms – wer ungenau ist, braucht mehr), und
    // darin die Mitte; ohne Vorgabe der sauberste Punkt.
    function plane(S, P) {
      const wagt = P.art.wagt ?? 4;
      const fenster = (P.art.fenster || 0) / K.TAKT_MS;
      const laeufe = [];
      let lauf = null;
      for (let r = 0; r <= 330; r += K.EIN) {
        const p = probe(S, r);
        if (p.zuende) break;
        const gut = !p.aus && p.n >= 0 && p.n <= wagt && p.ab <= K.TOL * 0.85;
        if (gut && lauf && lauf.n === p.n && lauf.bis === r - K.EIN) {
          lauf.bis = r;
          if (p.ab < lauf.ab) { lauf.ab = p.ab; lauf.best = r; }
        } else if (gut) {
          lauf = { n: p.n, von: r, bis: r, ab: p.ab, best: r };
          laeufe.push(lauf);
        } else lauf = null;
      }
      let wahl = null;
      for (const l of laeufe) {
        if (l.bis - l.von < fenster) continue;
        if (!wahl || l.n > wahl.n || (l.n === wahl.n && l.bis - l.von > wahl.bis - wahl.von)) wahl = l;
      }
      if (!wahl) return 0;
      return fenster ? Math.round((wahl.von + wahl.bis) / 2 / K.EIN) * K.EIN : wahl.best;
    }
    function ziel(S, P) {
      if (S.auf || S.aus) {
        P.plan = null;
        return { d: P.art.ohneGas ? 0 : 1 };
      }
      if (P.plan === null) {
        let los = S.tick + plane(S, P);
        if (P.art.streu || P.art.zoegern) los += Math.round((gauss(P.rnd) * (P.art.streu || 0) + (P.art.zoegern || 0)) / K.TAKT_MS);
        P.plan = los;
      }
      return { d: S.tick < P.plan ? 1 : 0 };
    }
    return { pilotNeu, ziel, plane, probe };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1400;          // so lange sieht man den Sturz, bevor die Tafel kommt
  const AUS_MS = 1100;            // so lange rollt er aus (Benzin alle, stehen geblieben)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.toeffli", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der die Fahrt endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    drueck: 0,              // liegt der Finger (1) oder nicht (0)
    ziel: { a: 0, b: 0, c: 0 },   // was die Aufzeichnung zuletzt bekam
    vor: null,              // das Töffli einen Schritt zuvor – fürs Bild dazwischen
    teile: [],              // Rauch, Staub, Funken, Heu
    zettel: [],             // «Salto +10» über dem Töffli
    stoss: 0,
    verlust: null,          // wie er stürzte, fürs Bild
    radW: 0,                // wie weit sich die Räder gedreht haben (rad)
    luftSeit: -9,
    landung: -9,
    tankBlitz: 0,
    rampe: -1,              // über welche Rampe er zuletzt rollte (für das Klacken)
    neuling: true,
    beruehrung: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klMotor = null;
  let klAbend = null;
  const zeiger = { da: false, id: null };
  const tasten = { unten: false };
  const kam = { x: 0, y: 0, da: false };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  // Der Motor (knattert lauter mit Gas) und die Grillen am Abend.
  function kulisseAn() {
    kulisseAus();
    klMotor = klang()?.kulisse?.("toeffli.motor", { laut: 0 }) || null;
    klAbend = klang()?.kulisse?.("toeffli.abend", { laut: 0.22 }) || null;
  }

  function kulisseAus() {
    klMotor?.stop();
    klAbend?.stop();
    klMotor = null;
    klAbend = null;
  }

  function klangTakt() {
    if (!klMotor) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && !S.leer;
    const gas = state.drueck && laeuft;
    const k = laeuft ? clamp((S.auf ? Math.abs(S.v) : Math.hypot(S.vx, S.vy)) / 15, 0, 1) * 0.7 + (gas ? 0.3 : 0) : 0;
    klMotor.setze?.(k);
    klMotor.laut?.(laeuft ? (gas ? 0.42 : 0.24) : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Rauch aus dem Auspuff, Staub, Funken, Heu
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    if (state.teile.length > 220) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, t: 0, leben, r, farbe });
  }
  function staub(x, y, n, kraft = 1, farbe = "rgba(196, 168, 150, 0.55)") {
    for (let i = 0; i < n; i += 1) {
      teil("staub", x + (Math.random() - 0.5) * 0.6, y + Math.random() * 0.15, (Math.random() - 0.3) * 2.4 * kraft, Math.random() * 1.8 * kraft, 0.5 + Math.random() * 0.5, 0.08 + Math.random() * 0.12, farbe);
    }
  }
  function funken(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      teil("funke", x, y, (Math.random() - 0.2) * 7, Math.random() * 5, 0.3 + Math.random() * 0.35, 0.03, Math.random() < 0.5 ? "#ffd27a" : "#ffefb8");
    }
  }
  function heu(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      teil("heu", x, y, (Math.random() - 0.3) * 4, 1 + Math.random() * 3.5, 0.8 + Math.random() * 0.6, 0.12 + Math.random() * 0.1, Math.random() < 0.5 ? "#f0d27c" : "#d9b45a");
    }
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const p = T[i];
      p.t += dt;
      if (p.t >= p.leben) { T.splice(i, 1); continue; }
      if (p.art === "rauch") { p.vx *= 1 - dt * 1.6; p.vy += dt * 0.5; p.r += dt * 0.35; }
      else if (p.art === "staub") { p.vx *= 1 - dt * 2.5; p.vy -= dt * 2; p.r += dt * 0.2; }
      else { p.vy -= dt * (p.art === "heu" ? 5 : 14); p.vx *= 1 - dt * (p.art === "heu" ? 1.5 : 0.5); }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.25) Z.splice(i, 1); }
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "absprung") {
        state.luftSeit = state.zeit;
        ton("toeffli.sprung", { laut: clamp(e.v / 16, 0.25, 0.7) }, 120);
        const A = kern.abschnittBei(S.W, e.x - 1);
        if (A.rampe?.art === "heu") heu(e.x, e.y, 10);
        else staub(e.x - 0.3, e.y, 4, 0.6, "rgba(214, 178, 130, 0.5)");
      } else if (e.art === "landung") {
        state.landung = state.zeit;
        const k = clamp(-e.vn / 14, 0, 1);
        ton("toeffli.landung", { laut: 0.3 + k * 0.5, hoehe: 1.1 - k * 0.25 }, 90);
        staub(e.x, e.y, 5 + Math.round(k * 10), 0.6 + k);
        if (Math.abs(e.ab) > K.TOL * 0.6) funken(e.x - 0.4, e.y + 0.1, 8);
        if (k > 0.5) kids()?.vibrate?.(12);
      } else if (e.art === "salto") {
        ton(e.n >= 2 ? "toeffli.doppel" : "toeffli.salto", { laut: 0.6 }, 0);
        ton("toeffli.tanken", { laut: 0.45, verzoegerung: 0.12 }, 0);
        state.tankBlitz = 1;
        const wort = e.n >= 3 ? "Dreifachsalto" : e.n === 2 ? "Doppelsalto" : "Salto";
        state.zettel.push({ x: e.x, y: e.y + 2.4, t: 0, text: `${wort} +${e.punkte}`, gross: e.n >= 2 });
      } else if (e.art === "leer") {
        ton("toeffli.leer", { laut: 0.6 }, 300);
      } else if (e.art === "sturz") sturz(e.wie, state.phase === "zuschauen");
    }
  }

  // Die Fahrt ist aus: gestürzt, in den Tobel, stehen geblieben, Benzin alle.
  function sturz(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    const v = S.verlust || { x: S.x, y: S.y, vx: S.vx, vy: S.vy, w: S.w, dw: S.dw };
    const ausrollen = wie === "leer" || wie === "stehen";
    if (!ausrollen) {
      // Fahrer und Töffli trennen sich (fürs Bild).
      state.verlust = {
        wie, t0: state.zeit,
        fahrer: { x: v.x, y: v.y + 0.6, vx: v.vx * 0.6, vy: v.vy * 0.4 + 2.6, w: v.w, dw: -5 - Math.random() * 3 },
        toeffli: { x: v.x, y: v.y, vx: v.vx * 0.45, vy: v.vy * 0.3 + 1.4, w: v.w, dw: 4 + Math.random() * 3 },
      };
      if (wie === "tobel") {
        ton("toeffli.fall", { laut: 0.8 }, 0);
        state.verlust.fahrer.vy = v.vy;
        state.verlust.toeffli.vy = v.vy;
        state.verlust.fahrer.vx = v.vx * 0.8;
        state.verlust.toeffli.vx = v.vx * 0.8;
      } else {
        state.stoss = 0.8;
        ton("toeffli.sturz", { laut: 0.9 }, 0);
        staub(v.x, v.y + 0.2, 18, 1.8);
        funken(v.x, v.y + 0.2, 14);
      }
    } else ton("toeffli.leer", { laut: 0.5, hoehe: 0.85 }, 0);
    kids()?.vibrate?.(ausrollen ? 20 : [30, 40, 60]);
    if (nurBild) return;
    zeiger.da = false;
    tasten.unten = false;
    clearStep();
    stepTimer = window.setTimeout(finish, ausrollen ? AUS_MS : STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  const winkel64 = (w) => ((Math.round((w / TAU) * 64) % 64) + 64) % 64;

  // a, b: wo das Töffli ist (Dezimeter); c: 1, solange der Finger liegt,
  // dazu die Neigung in 64steln mal 8 (fürs Bild der Gegner).
  function fingerLesen() {
    const S = state.S;
    const d = state.autopilot ? pilot.ziel(S, state.autopilot).d : (zeiger.da || tasten.unten ? 1 : 0);
    state.drueck = d;
    state.ziel = { a: Math.round(S.x * 10), b: Math.round(S.y * 10), c: d + 8 * winkel64(S.w) };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    state.vor = { x: S.x, y: S.y, w: S.w };
  }

  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      kern.schritt(S, state.drueck);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.4);
    state.tankBlitz = Math.max(0, state.tankBlitz - dt * 1.4);
    teileTakt(dt);
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const ort = toeffliOrt();
    // Die Räder drehen mit der Fahrt (in der Luft mit dem Gas weiter).
    state.radW += ((S.auf ? S.v : Math.hypot(S.vx, S.vy) * (state.drueck ? 1.1 : 0.9)) * dt) / K.RAD * (state.endet ? 0.3 : 1);
    if (laeuft) {
      // Blauer Zweitaktrauch, mit Gas mehr.
      const gas = state.drueck && !S.leer;
      if (Math.random() < dt * (gas ? 26 : 9)) {
        const c = Math.cos(ort.w), s = Math.sin(ort.w);
        const ax = ort.x - 0.82 * c - 0.2 * -s, ay = ort.y - 0.82 * s + 0.2 * c;
        teil("rauch", ax, ay, -1.2 - Math.random() * 1.2 + (S.auf ? 0 : 0), 0.2 + Math.random() * 0.4, 0.7 + Math.random() * 0.6, 0.06 + Math.random() * 0.05, gas ? "rgba(178, 192, 230, 0.42)" : "rgba(178, 192, 230, 0.28)");
      }
      // Über die Rampe: das Holz klackt, das Heu staubt.
      const A = kern.abschnittBei(S.W, S.x);
      if (A.rampe && S.auf && S.x > A.rampe.x0 && S.x < A.rampe.x1 && state.rampe !== A.s) {
        state.rampe = A.s;
        ton("toeffli.holz", { laut: 0.5, hoehe: A.rampe.art === "heu" ? 0.7 : 1 }, 100);
        if (A.rampe.art === "heu") heu(A.rampe.x0 + 0.3, A.rampe.y0 + 0.1, 5);
      }
    }
    if (state.verlust) {
      const V = state.verlust;
      for (const k of [V.fahrer, V.toeffli]) {
        k.vy -= 14 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.w += k.dw * dt;
        k.dw *= 1 - dt * 0.9;
        if (V.wie === "tobel") continue;
        const b = kern.boden(S.W, k.x);
        if (b === b && k.y < b + 0.25) {
          k.y = b + 0.25;
          k.vy = Math.abs(k.vy) > 1.5 ? -k.vy * 0.3 : 0;
          k.vx *= 0.65;
          k.dw *= 0.6;
        }
      }
    }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Fahrt aus, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    }
    nebenbei(dt);
    kameraTakt(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // In Bildpunkten: m je Meter; bx, wo das Töffli steht (waagrecht); fy, wo
  // der Blick der Kamera liegt; hz, der Horizont. Hochkant (hoch) zeigt das
  // Bild weniger Meter in der Breite und das Töffli etwas grösser (gross).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 30, m: 30, hoch: false, bx: 0, fy: 0, hz: 0, gross: 1 };

  function buildPlatz() {
    const platz = shell.el("div", "tfl-platz");
    feld = shell.el("div", "tfl-feld");
    canvas = document.createElement("canvas");
    canvas.className = "tfl-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.1;
    const s = view.hoch ? cssW / 14 : Math.min(cssW / 22, (cssH - frei) / 10.5);
    view.s = s;
    view.m = s * dpr;
    view.gross = view.hoch ? 1.25 : 1;
    view.bx = Math.round(view.pw * (view.hoch ? 0.21 : 0.26));
    view.fy = Math.round((frei + (cssH - frei) * (view.hoch ? 0.5 : 0.56)) * dpr);
    view.hz = Math.round((frei + (cssH - frei) * (view.hoch ? 0.4 : 0.5)) * dpr);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    ebenen = null;
    himmelStand.m = -99;
    himmelBild = null;
    promptSetzen();
  }

  // Die Kamera: waagrecht fest am Töffli, senkrecht ruhig nachgeführt – mit
  // Blick ein Stück voraus und hinunter, dorthin, wo er gleich landet.
  function kameraTakt(dt) {
    const S = state.S;
    if (!S || !view.pw) return;
    const ort = state.verlust ? state.verlust.toeffli : toeffliOrt();
    kam.x = state.verlust ? kam.x + (ort.x - kam.x) * Math.min(1, dt * 2) : ort.x;
    let ziel = ort.y + 1.2;
    const vor = kern.boden(S.W, ort.x + 8);
    if (vor === vor) ziel = Math.min(ziel, (ort.y + vor) / 2 + 1.4);
    if (!kam.da) { kam.y = ziel; kam.da = true; }
    kam.y += (ziel - kam.y) * Math.min(1, dt * 3.2);
    // Er bleibt im Bild: der Helm unter dem oberen Rand, die Räder über dem unteren.
    const m = view.m;
    const oben = view.frei * view.dpr + view.ph * 0.08;
    kam.y = clamp(kam.y, ort.y + 2 - (view.fy - oben) / m, ort.y + (view.ph * 0.86 - view.fy) / m);
    if (state.verlust?.wie === "tobel") kam.y = Math.max(kam.y, (kern.lueckeBei(S.W, ort.x)?.unten ?? ort.y) - 3);
  }

  // Wo das Töffli im Bild ist: zwischen dem letzten und dem jetzigen Schritt.
  function toeffliOrt() {
    const S = state.S;
    const V = state.vor;
    if (!V || state.phase !== "spiel" || state.endet) return { x: S.x, y: S.y, w: S.w };
    const k = clamp(state.rest / K.TAKT_MS, 0, 1);
    const dw = S.w - V.w;
    return { x: V.x + (S.x - V.x) * k, y: V.y + (S.y - V.y) * k, w: V.w + dw * k };
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: der Himmel, die Berge, der Wald, die Wiesen, das Töffli.
  // Auf dem iPhone rastert der Prozessor jede Fläche – was sich nicht ändert,
  // wird einmal gemalt und dann nur noch aufgelegt, 1:1.
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let b = bilder.get(key);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    bilder.set(key, b);
    return b;
  }

  function zufallVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const rgb = (c) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
  const rgba = (c, a) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

  // Die Stimmung nach Metern: Alpenglühen, Dämmerung, Nacht.
  const STIMMUNG = [
    { m: 0, oben: [44, 42, 104], mitte: [176, 98, 146], unten: [255, 176, 128], dunst: [236, 150, 140], erde: [62, 48, 70], strasse: [54, 50, 68], kante: [255, 196, 156], gluehen: 1, stern: 0.05, licht: 0.04 },
    { m: 280, oben: [26, 26, 78], mitte: [104, 62, 128], unten: [210, 118, 128], dunst: [150, 96, 128], erde: [46, 38, 62], strasse: [42, 40, 60], kante: [226, 156, 164], gluehen: 0.5, stern: 0.45, licht: 0.35 },
    { m: 700, oben: [8, 12, 40], mitte: [20, 28, 76], unten: [50, 60, 116], dunst: [40, 48, 92], erde: [24, 26, 44], strasse: [30, 32, 50], kante: [150, 168, 228], gluehen: 0, stern: 1, licht: 0.7 },
  ];
  const FARBEN = ["oben", "mitte", "unten", "dunst", "erde", "strasse", "kante"];
  function stimmung(meter) {
    for (let i = 0; i < STIMMUNG.length - 1; i += 1) {
      const a = STIMMUNG[i], b = STIMMUNG[i + 1];
      if (meter <= b.m) {
        const k = glatt((meter - a.m) / (b.m - a.m));
        const f = { gluehen: lerp(a.gluehen, b.gluehen, k), stern: lerp(a.stern, b.stern, k), licht: lerp(a.licht, b.licht, k) };
        FARBEN.forEach((n) => { f[n] = mix3(a[n], b[n], k); });
        return f;
      }
    }
    return STIMMUNG[STIMMUNG.length - 1];
  }

  const STERNE = Array.from({ length: 90 }, (_, i) => ({ x: hash01(i * 3.1 + 1), y: hash01(i * 5.7 + 2), r: 0.6 + hash01(i * 7.3 + 3) * 1.2, t: hash01(i * 9.9) * 6 }));

  let himmelBild = null;
  const himmelStand = { m: -99 };
  function himmelMalen(k, F, meter) {
    const W = view.pw, H = view.ph, hz = view.hz;
    const verlauf = k.createLinearGradient(0, 0, 0, hz);
    verlauf.addColorStop(0, rgb(F.oben));
    verlauf.addColorStop(0.55, rgb(F.mitte));
    verlauf.addColorStop(1, rgb(F.unten));
    k.fillStyle = verlauf;
    k.fillRect(0, 0, W, hz + 1);
    const unten = k.createLinearGradient(0, hz, 0, H);
    unten.addColorStop(0, rgb(F.unten));
    unten.addColorStop(1, rgb(F.dunst));
    k.fillStyle = unten;
    k.fillRect(0, hz, W, H - hz);
    // Die Sonne ist eben untergegangen, rechts hinter den Bergen: ihr Schein.
    if (F.gluehen > 0.02) {
      const sx = W * 0.74, sy = hz;
      const R = Math.max(W, hz) * 0.75;
      const schein = k.createRadialGradient(sx, sy, 0, sx, sy, R);
      schein.addColorStop(0, rgba([255, 214, 150], 0.75 * F.gluehen));
      schein.addColorStop(0.25, rgba([255, 160, 120], 0.35 * F.gluehen));
      schein.addColorStop(1, "rgba(255, 140, 120, 0)");
      k.fillStyle = schein;
      k.fillRect(0, 0, W, hz + 1);
    }
    // Dünne Wolkenstreifen, von unten rosa angeleuchtet.
    const streifen = [[0.12, 0.3, 0.34], [0.55, 0.18, 0.42], [0.82, 0.38, 0.3], [0.3, 0.52, 0.26]];
    streifen.forEach(([x, y, b], i) => {
      const cx = x * W, cy = y * hz, bw = b * W, dick = Math.max(2, 0.012 * hz);
      k.fillStyle = rgba(mix3([255, 170, 160], F.mitte, 1 - F.gluehen), 0.35 + 0.25 * F.gluehen);
      k.beginPath();
      k.ellipse(cx, cy, bw / 2, dick, 0, 0, TAU);
      k.ellipse(cx + bw * 0.18, cy - dick * 1.2, bw * 0.3, dick * 0.7, 0, 0, TAU);
      k.fill();
      k.fillStyle = rgba(F.oben, 0.25);
      k.beginPath();
      k.ellipse(cx - bw * 0.05, cy - dick * 0.6, bw * 0.4, dick * 0.6, 0, 0, TAU);
      k.fill();
      if (i > 9) k.fill();
    });
    // Der Mond geht auf, links.
    const mond = clamp((meter - 120) / 400, 0, 1);
    if (mond > 0.01) {
      const mr = Math.max(8, Math.min(W, H) * 0.035);
      const mx = W * 0.2, my = hz * (0.42 - 0.18 * mond);
      const hof = k.createRadialGradient(mx, my, mr, mx, my, mr * 5);
      hof.addColorStop(0, rgba([230, 236, 255], 0.25 * mond));
      hof.addColorStop(1, "rgba(230, 236, 255, 0)");
      k.fillStyle = hof;
      k.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      k.fillStyle = rgba([246, 244, 228], 0.95 * mond);
      k.beginPath();
      k.arc(mx, my, mr, 0, TAU);
      k.fill();
      k.fillStyle = rgba([200, 200, 196], 0.25 * mond);
      k.beginPath();
      k.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, TAU);
      k.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.16, 0, TAU);
      k.fill();
    }
  }

  function zeichneHimmel(F, meter) {
    if (!himmelBild || himmelBild.width !== view.pw || himmelBild.height !== view.ph) {
      himmelBild = document.createElement("canvas");
      himmelBild.width = view.pw;
      himmelBild.height = view.ph;
      himmelStand.m = -99;
    }
    if (Math.abs(meter - himmelStand.m) > 6) {
      himmelStand.m = meter;
      himmelMalen(himmelBild.getContext("2d"), F, meter);
    }
    g.drawImage(himmelBild, 0, 0);
    // Die ersten Sterne – und mit der Nacht alle.
    if (F.stern > 0.04) {
      g.fillStyle = "#ffffff";
      const still = ruhig();
      const n = Math.round(STERNE.length * clamp(F.stern * 1.2, 0.15, 1));
      const d = view.dpr;
      for (let i = 0; i < n; i += 1) {
        const st = STERNE[i];
        const funkeln = still ? 0.8 : 0.55 + 0.45 * Math.sin(state.zeit * 1.7 + st.t);
        g.globalAlpha = funkeln * F.stern * (1 - st.y * 0.6);
        g.fillRect(st.x * view.pw, st.y * view.hz * 0.8, st.r * d, st.r * d);
      }
      g.globalAlpha = 1;
    }
  }

  // --- Die drei Kulissen: Gipfel, Wald, Wiesen – je eine Kachel, die sich
  // waagrecht wiederholt (Breite tw) und langsamer zieht als die Strasse.
  let ebenen = null;
  function kachel(w, h, malen) {
    const c = document.createElement("canvas");
    c.width = Math.max(8, Math.round(w));
    c.height = Math.max(8, Math.round(h));
    malen(c.getContext("2d"), c.width, c.height);
    return c;
  }

  // Ein Bergkamm, der sich über die Breite w nahtlos wiederholt: Gipfel mit
  // Graten, die Höhe in Teilen von h.
  function gipfelListe(w, h, rnd) {
    const n = 5 + Math.floor(rnd() * 2);
    const liste = [];
    for (let i = 0; i < n; i += 1) {
      liste.push({ x: ((i + 0.2 + rnd() * 0.6) / n) * w, h: h * (0.42 + rnd() * 0.52), b: (w / n) * (0.42 + rnd() * 0.22) });
    }
    return liste;
  }

  function maleGipfel(k, w, h, nacht) {
    const rnd = zufallVon(4711);
    const liste = gipfelListe(w, h, rnd);
    const fels = nacht ? [44, 50, 82] : [112, 80, 124];
    const schatten = nacht ? [62, 72, 112] : [150, 108, 158];
    const licht = nacht ? [168, 182, 220] : [255, 206, 206];
    const fern = nacht ? [34, 40, 72] : [138, 100, 150];
    // Hinten eine blasse Kette, dann die Gipfel.
    k.fillStyle = rgb(fern);
    k.beginPath();
    k.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      const u = (x / w) * TAU;
      k.lineTo(x, h * (0.62 - 0.08 * Math.sin(u * 3 + 1) - 0.05 * Math.sin(u * 7 + 2) - 0.03 * Math.sin(u * 13)));
    }
    k.lineTo(w, h);
    k.closePath();
    k.fill();
    for (const versatz of [-w, 0, w]) {
      for (const p of liste) {
        const px = p.x + versatz;
        if (px + p.b < 0 || px - p.b > w) continue;
        const top = h - p.h;
        const l = px - p.b, r = px + p.b;
        // Der Berg: zwei Flanken mit Knicken.
        k.fillStyle = rgb(fels);
        k.beginPath();
        k.moveTo(l, h);
        k.lineTo(lerp(l, px, 0.45), lerp(h, top, 0.42));
        k.lineTo(lerp(l, px, 0.62), lerp(h, top, 0.56));
        k.lineTo(px, top);
        k.lineTo(lerp(px, r, 0.3), lerp(top, h, 0.24));
        k.lineTo(lerp(px, r, 0.55), lerp(top, h, 0.36));
        k.lineTo(r, h);
        k.closePath();
        k.fill();
        // Schnee: rechts im letzten Licht, links im Schatten.
        const sn = 0.38;
        const ly = lerp(top, h, sn);
        k.fillStyle = rgb(schatten);
        k.beginPath();
        k.moveTo(px, top);
        k.lineTo(lerp(px, l, sn * 0.95), ly);
        k.lineTo(lerp(px, l, sn * 0.62), ly - p.h * 0.05);
        k.lineTo(lerp(px, l, sn * 0.4), ly + p.h * 0.03);
        k.lineTo(px - p.b * 0.04, ly - p.h * 0.02);
        k.closePath();
        k.fill();
        k.fillStyle = rgb(licht);
        k.beginPath();
        k.moveTo(px, top);
        k.lineTo(px - p.b * 0.04, ly - p.h * 0.02);
        k.lineTo(lerp(px, r, sn * 0.35), ly + p.h * 0.04);
        k.lineTo(lerp(px, r, sn * 0.6), ly - p.h * 0.03);
        k.lineTo(lerp(px, r, sn * 0.9), ly + p.h * 0.02);
        k.lineTo(lerp(px, r, sn * 0.75), lerp(top, h, sn * 0.7));
        k.closePath();
        k.fill();
        // Ein paar Rinnen im Fels.
        k.strokeStyle = rgba(nacht ? [24, 28, 54] : [84, 56, 100], 0.6);
        k.lineWidth = Math.max(1, w * 0.0012);
        k.beginPath();
        for (let j = 0; j < 4; j += 1) {
          const t = 0.45 + j * 0.12;
          const sx = lerp(px, r, t * 0.6), sy = lerp(top, h, t);
          k.moveTo(sx, sy);
          k.lineTo(sx + p.b * 0.05, sy + p.h * 0.18);
        }
        k.stroke();
      }
    }
  }

  function maleWald(k, w, h) {
    const rnd = zufallVon(1291);
    const welle = (x, a, f, p) => a * Math.sin((x / w) * TAU * f + p);
    // Zwei Hügelzüge mit Arven und Tannen.
    const zuege = [
      { farbe: [52, 40, 78], basis: 0.36, amp: 0.12, f: 2, p: 0.6, baum: 0.5 },
      { farbe: [34, 28, 56], basis: 0.56, amp: 0.1, f: 3, p: 2.1, baum: 0.62 },
    ];
    for (const z of zuege) {
      const y = (x) => h * (z.basis + welle(x, z.amp, z.f, z.p) / 1 + welle(x, 0.04, z.f * 3, z.p * 2));
      k.fillStyle = rgb(z.farbe);
      k.beginPath();
      k.moveTo(-2, h);
      for (let x = 0; x <= w; x += 6) k.lineTo(x, y(x));
      k.lineTo(w, y(w));
      k.lineTo(w + 2, h);
      k.closePath();
      k.fill();
      // Bäume auf dem Kamm.
      const n = Math.round(w / (h * 0.06));
      for (let i = 0; i < n; i += 1) {
        const x = (i / n) * w + rnd() * (w / n);
        const by = y(x) + h * 0.02;
        const th = h * (0.1 + rnd() * 0.1) * z.baum * 1.6;
        const tb = th * 0.28;
        k.beginPath();
        k.moveTo(x, by - th);
        for (let s = 1; s <= 3; s += 1) {
          k.lineTo(x + tb * (s / 3) * 1.1, by - th + (th * s) / 3);
          k.lineTo(x + tb * (s / 3) * 0.5, by - th + (th * s) / 3 - th * 0.05);
        }
        for (let s = 3; s >= 1; s -= 1) {
          k.lineTo(x - tb * (s / 3) * 0.5, by - th + (th * s) / 3 - th * 0.05);
          k.lineTo(x - tb * (s / 3) * 1.1, by - th + (th * s) / 3);
        }
        k.closePath();
        k.fill();
      }
    }
    // Hütten mit Licht in den Fenstern.
    const huetten = 4;
    for (let i = 0; i < huetten; i += 1) {
      const x = ((i + 0.3 + rnd() * 0.4) / huetten) * w;
      const z = zuege[1];
      const by = h * (z.basis + welle(x, z.amp, z.f, z.p) + welle(x, 0.04, z.f * 3, z.p * 2)) + h * 0.06;
      const hb = h * 0.07, hh = h * 0.05;
      k.fillStyle = "rgb(28, 22, 44)";
      k.fillRect(x - hb / 2, by - hh, hb, hh);
      k.beginPath();
      k.moveTo(x - hb * 0.65, by - hh);
      k.lineTo(x, by - hh - hb * 0.42);
      k.lineTo(x + hb * 0.65, by - hh);
      k.closePath();
      k.fill();
      k.fillStyle = "rgb(255, 206, 120)";
      k.fillRect(x - hb * 0.3, by - hh * 0.7, hb * 0.16, hh * 0.3);
      k.fillRect(x + hb * 0.1, by - hh * 0.7, hb * 0.16, hh * 0.3);
    }
  }

  function maleWiese(k, w, h) {
    const rnd = zufallVon(877);
    const welle = (x, a, f, p) => a * Math.sin((x / w) * TAU * f + p);
    const y = (x) => h * (0.2 + welle(x, 0.07, 2, 1.3) + welle(x, 0.03, 5, 0.4));
    const verlauf = k.createLinearGradient(0, 0, 0, h);
    verlauf.addColorStop(0, "rgb(64, 66, 84)");
    verlauf.addColorStop(0.35, "rgb(44, 46, 66)");
    verlauf.addColorStop(1, "rgb(30, 30, 48)");
    k.fillStyle = verlauf;
    k.beginPath();
    k.moveTo(-2, h);
    for (let x = 0; x <= w; x += 6) k.lineTo(x, y(x));
    k.lineTo(w, y(w));
    k.lineTo(w + 2, h);
    k.closePath();
    k.fill();
    // Ein Saum aus Licht auf der Kuppe.
    k.strokeStyle = "rgba(255, 186, 160, 0.25)";
    k.lineWidth = Math.max(1, h * 0.006);
    k.beginPath();
    for (let x = 0; x <= w; x += 6) { if (x) k.lineTo(x, y(x) + 1); else k.moveTo(x, y(x) + 1); }
    k.stroke();
    const sx = h * 0.012;      // ein «Meter» der Kulisse
    const dunkel = "rgb(26, 24, 40)";
    // Zäune, Heuschober, Kühe, Bäume – verteilt über die Breite.
    const dinge = [];
    for (let i = 0; i < 9; i += 1) dinge.push({ x: ((i + rnd()) / 9) * w, art: ["schober", "kuh", "baum", "zaun", "kuh", "schober", "baum", "zaun", "kuh"][i] });
    for (const d of dinge) {
      for (const versatz of [0, d.x > w * 0.85 ? -w : d.x < w * 0.15 ? w : 0]) {
        if (versatz === 0 && d !== dinge.find((e) => e === d)) continue;
        const x = d.x + versatz;
        const by = y(x) + h * 0.05;
        k.fillStyle = dunkel;
        if (d.art === "schober") {
          const b = sx * 5, hh = sx * 3.2;
          k.fillRect(x - b / 2, by - hh, b, hh);
          k.beginPath();
          k.moveTo(x - b * 0.62, by - hh);
          k.lineTo(x - b * 0.1, by - hh - b * 0.42);
          k.lineTo(x + b * 0.62, by - hh - b * 0.25);
          k.lineTo(x + b * 0.62, by - hh);
          k.closePath();
          k.fill();
          k.fillStyle = "rgba(255, 196, 120, 0.85)";
          k.fillRect(x + b * 0.12, by - hh * 0.62, b * 0.14, hh * 0.22);
        } else if (d.art === "kuh") {
          const b = sx * 3.2;
          k.beginPath();
          k.ellipse(x, by - b * 0.55, b * 0.55, b * 0.28, 0, 0, TAU);
          k.ellipse(x + b * 0.6, by - b * 0.68, b * 0.18, b * 0.12, -0.4, 0, TAU);
          k.fill();
          k.fillRect(x - b * 0.4, by - b * 0.4, b * 0.08, b * 0.4);
          k.fillRect(x - b * 0.25, by - b * 0.4, b * 0.08, b * 0.4);
          k.fillRect(x + b * 0.22, by - b * 0.4, b * 0.08, b * 0.4);
          k.fillRect(x + b * 0.36, by - b * 0.4, b * 0.08, b * 0.4);
          k.fillStyle = "rgba(230, 220, 214, 0.35)";
          k.beginPath();
          k.ellipse(x - b * 0.1, by - b * 0.6, b * 0.18, b * 0.12, 0.3, 0, TAU);
          k.fill();
        } else if (d.art === "baum") {
          const th = sx * (9 + rnd() * 5), tb = th * 0.3;
          k.beginPath();
          k.moveTo(x, by - th);
          k.lineTo(x + tb, by - th * 0.15);
          k.lineTo(x - tb, by - th * 0.15);
          k.closePath();
          k.fill();
          k.fillRect(x - sx * 0.3, by - th * 0.18, sx * 0.6, th * 0.18);
        } else {
          k.strokeStyle = dunkel;
          k.lineWidth = Math.max(1, sx * 0.3);
          k.beginPath();
          for (let j = 0; j <= 6; j += 1) {
            const px = x + (j - 3) * sx * 2.2;
            const py = y(px) + h * 0.05;
            k.moveTo(px, py);
            k.lineTo(px, py - sx * 1.6);
          }
          for (const hoch of [0.7, 1.3]) {
            for (let j = 0; j <= 6; j += 1) {
              const px = x + (j - 3) * sx * 2.2;
              const py = y(px) + h * 0.05 - sx * hoch;
              if (j) k.lineTo(px, py); else k.moveTo(px, py);
            }
          }
          k.stroke();
        }
      }
    }
  }

  function ebenenNeu() {
    const tw = Math.round(view.pw * 1.3);
    const gh = Math.round(view.ph * (view.hoch ? 0.3 : 0.38));
    const wh = Math.round(view.ph * (view.hoch ? 0.2 : 0.28));
    const iw = Math.round(view.ph - view.hz + view.ph * 0.06);
    // Der Wald reicht unten so tief, dass auch die tiefste Mulde der Wiese
    // (bis 0,3 ihrer Höhe unter ihrem Rand) noch vor ihm liegt.
    const wg = Math.max(wh, Math.round(wh / 2 + iw * 0.32 - view.ph * 0.04) + 4);
    ebenen = {
      tw,
      gipfel: kachel(tw, gh, (k, w, h) => maleGipfel(k, w, h, false)),
      gipfelNacht: kachel(tw, gh, (k, w, h) => maleGipfel(k, w, h, true)),
      wald: kachel(tw, wg, (k, w, h) => {
        maleWald(k, w, wh);
        if (h > wh) { k.fillStyle = rgb([34, 28, 56]); k.fillRect(0, wh - 1, w, h - wh + 1); }
      }),
      wiese: kachel(tw, iw, maleWiese),
      gh, wh, iw,
    };
  }

  function legeKachel(b, zug, y) {
    const tw = ebenen.tw;
    let x = -((kam.x * view.m * zug) % tw);
    if (x > 0) x -= tw;
    x = Math.round(x);
    g.drawImage(b, x, y);
    if (x + tw - 1 < view.pw) g.drawImage(b, x + tw - 1, y);
  }

  function zeichneKulissen(F) {
    if (!ebenen) ebenenNeu();
    const E = ebenen;
    const hz = view.hz;
    // Die Gipfel: glühend am Anfang, blau in der Nacht – überblendet.
    const yg = hz - E.gh + Math.round(view.ph * 0.02);
    if (F.gluehen > 0.01) legeKachel(E.gipfel, 0.02, yg);
    if (F.gluehen < 0.99) {
      g.globalAlpha = 1 - F.gluehen;
      legeKachel(E.gipfelNacht, 0.02, yg);
      g.globalAlpha = 1;
    }
    legeKachel(E.wald, 0.08, hz - Math.round(E.wh * 0.5));
    legeKachel(E.wiese, 0.22, hz - Math.round(view.ph * 0.04));
  }

  // --- Das Töffli und sein Fahrer: in Metern, (0, 0) zwischen den Rädern
  // am Boden, x nach vorne, y nach oben.
  const TF = { l: 1.15, r: 1.2, o: 1.9, u: 0.15 };    // so weit reicht das Bild um (0, 0)
  function figurBild(key, malen) {
    const px = view.m * view.gross;
    return bild(`${key}:${Math.round(px * 10)}`, (TF.l + TF.r) * px, (TF.o + TF.u) * px, (k) => {
      k.setTransform(px, 0, 0, -px, TF.l * px, TF.o * px);
      k.lineCap = "round";
      k.lineJoin = "round";
      malen(k);
    });
  }

  function linie(k, punkte, breite, farbe) {
    k.strokeStyle = farbe;
    k.lineWidth = breite;
    k.beginPath();
    punkte.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y)));
    k.stroke();
  }

  function maleToeffli(k, geist = false) {
    const blau = geist ? "#ffffff" : "#2f6fd1";
    const blauH = geist ? "#ffffff" : "#6ea3f0";
    const chrom = geist ? "#ffffff" : "#d9dde6";
    const dunkel = geist ? "#ffffff" : "#23232b";
    // Schutzbleche.
    k.strokeStyle = blau;
    k.lineWidth = 0.05;
    k.beginPath();
    k.arc(-0.52, 0.26, 0.33, Math.PI * 0.15, Math.PI * 0.85);
    k.stroke();
    k.beginPath();
    k.arc(0.52, 0.26, 0.33, Math.PI * 0.2, Math.PI * 0.75);
    k.stroke();
    // Gepäckträger hinten.
    linie(k, [[-0.86, 0.64], [-0.2, 0.7]], 0.035, chrom);
    linie(k, [[-0.8, 0.64], [-0.62, 0.36]], 0.025, chrom);
    linie(k, [[-0.5, 0.66], [-0.52, 0.28]], 0.025, chrom);
    // Streben zum Hinterrad.
    linie(k, [[-0.52, 0.26], [-0.22, 0.76]], 0.045, blau);
    linie(k, [[-0.52, 0.26], [-0.02, 0.3]], 0.045, blau);
    // Der Rahmen: ein Bogen vom Lenkkopf hinunter zum Tretlager.
    k.strokeStyle = blau;
    k.lineWidth = 0.1;
    k.beginPath();
    k.moveTo(0.4, 0.88);
    k.quadraticCurveTo(0.2, 0.28, -0.04, 0.32);
    k.stroke();
    k.strokeStyle = blauH;
    k.lineWidth = 0.03;
    k.beginPath();
    k.moveTo(0.38, 0.9);
    k.quadraticCurveTo(0.2, 0.34, -0.02, 0.36);
    k.stroke();
    linie(k, [[-0.04, 0.32], [-0.24, 0.78]], 0.07, blau);
    // Der Tank unter dem Sattel.
    k.fillStyle = blau;
    k.beginPath();
    k.moveTo(-0.46, 0.56);
    k.quadraticCurveTo(-0.46, 0.76, -0.24, 0.76);
    k.lineTo(-0.06, 0.74);
    k.quadraticCurveTo(-0.02, 0.6, -0.14, 0.54);
    k.closePath();
    k.fill();
    k.fillStyle = blauH;
    k.beginPath();
    k.ellipse(-0.24, 0.7, 0.12, 0.025, 0.05, 0, TAU);
    k.fill();
    // Motor und Auspuff.
    k.fillStyle = geist ? "#ffffff" : "#5b5d68";
    k.beginPath();
    k.roundRect?.(-0.16, 0.16, 0.3, 0.24, 0.05);
    if (!k.roundRect) k.rect(-0.16, 0.16, 0.3, 0.24);
    k.fill();
    k.strokeStyle = geist ? "#ffffff" : "#83869a";
    k.lineWidth = 0.018;
    k.beginPath();
    for (let i = 0; i < 4; i += 1) { k.moveTo(-0.12 + i * 0.07, 0.38); k.lineTo(-0.12 + i * 0.07, 0.2); }
    k.stroke();
    linie(k, [[0.0, 0.2], [-0.3, 0.16], [-0.62, 0.2]], 0.045, chrom);
    k.fillStyle = chrom;
    k.beginPath();
    k.ellipse(-0.72, 0.21, 0.14, 0.045, 0.06, 0, TAU);
    k.fill();
    // Tretkurbel und Pedal.
    linie(k, [[-0.02, 0.3], [0.08, 0.2]], 0.03, dunkel);
    linie(k, [[0.03, 0.19], [0.14, 0.2]], 0.04, dunkel);
    // Gabel, Lenkkopf, Lenker.
    linie(k, [[0.44, 0.94], [0.52, 0.26]], 0.05, chrom);
    linie(k, [[0.4, 0.86], [0.46, 1.0]], 0.07, blau);
    linie(k, [[0.45, 1.0], [0.4, 1.12], [0.28, 1.14]], 0.04, chrom);
    k.fillStyle = dunkel;
    k.beginPath();
    k.ellipse(0.28, 1.14, 0.05, 0.03, 0, 0, TAU);
    k.fill();
    // Der Scheinwerfer, rund.
    k.fillStyle = chrom;
    k.beginPath();
    k.arc(0.53, 0.94, 0.085, 0, TAU);
    k.fill();
    k.fillStyle = geist ? "#ffffff" : "#fff2bf";
    k.beginPath();
    k.ellipse(0.6, 0.94, 0.025, 0.065, 0, 0, TAU);
    k.fill();
    // Der Sattel.
    k.fillStyle = geist ? "#ffffff" : "#3a2720";
    k.beginPath();
    k.ellipse(-0.26, 0.8, 0.19, 0.05, 0.06, 0, TAU);
    k.fill();
    // Rücklicht.
    k.fillStyle = geist ? "#ffffff" : "#ff3b30";
    k.fillRect(-0.92, 0.6, 0.07, 0.06);
  }

  function maleFahrer(k, geist = false) {
    const jacke = geist ? "#ffffff" : "#d8402f";
    const jackeH = geist ? "#ffffff" : "#f06a55";
    const hose = geist ? "#ffffff" : "#34497e";
    const schuh = geist ? "#ffffff" : "#2a2a30";
    const helm = geist ? "#ffffff" : "#f4f1e8";
    // Das hintere Bein (dunkler), dann das vordere.
    linie(k, [[-0.2, 0.86], [0.08, 0.72], [-0.02, 0.38]], 0.12, geist ? "#ffffff" : "#29396a");
    linie(k, [[-0.18, 0.88], [0.13, 0.78], [0.06, 0.36]], 0.13, hose);
    linie(k, [[0.02, 0.33], [0.16, 0.34]], 0.08, schuh);
    // Der Rumpf in der Jacke, leicht nach vorne gebeugt.
    k.fillStyle = jacke;
    k.beginPath();
    k.moveTo(-0.3, 0.84);
    k.quadraticCurveTo(-0.24, 1.3, -0.04, 1.42);
    k.lineTo(0.08, 1.36);
    k.quadraticCurveTo(0.04, 1.06, -0.04, 0.84);
    k.closePath();
    k.fill();
    k.strokeStyle = jackeH;
    k.lineWidth = 0.025;
    k.beginPath();
    k.moveTo(-0.22, 0.9);
    k.quadraticCurveTo(-0.18, 1.26, -0.03, 1.36);
    k.stroke();
    // Der Arm zum Lenker.
    linie(k, [[0.0, 1.32], [0.16, 1.16], [0.28, 1.14]], 0.09, jacke);
    k.fillStyle = schuh;
    k.beginPath();
    k.arc(0.29, 1.14, 0.04, 0, TAU);
    k.fill();
    // Der Helm mit Streifen und Brille.
    k.fillStyle = helm;
    k.beginPath();
    k.arc(0.06, 1.58, 0.155, 0, TAU);
    k.fill();
    if (!geist) {
      k.strokeStyle = "#d8402f";
      k.lineWidth = 0.035;
      k.beginPath();
      k.arc(0.06, 1.58, 0.13, Math.PI * 0.35, Math.PI * 0.95);
      k.stroke();
      k.fillStyle = "#2a2f3c";
      k.beginPath();
      k.ellipse(0.16, 1.56, 0.06, 0.045, 0, 0, TAU);
      k.fill();
      k.fillStyle = "rgba(160, 210, 255, 0.8)";
      k.beginPath();
      k.ellipse(0.18, 1.57, 0.025, 0.018, 0, 0, TAU);
      k.fill();
    }
  }

  // Der Lichtkegel des Scheinwerfers: einmal gemalt, gedreht aufgelegt.
  function kegelBild() {
    const px = view.m;
    return bild(`kegel:${Math.round(px * 10)}`, 7 * px, 2.6 * px, (k, w, h) => {
      const v = k.createLinearGradient(0, 0, w, 0);
      v.addColorStop(0, "rgba(255, 236, 170, 0.55)");
      v.addColorStop(0.4, "rgba(255, 230, 160, 0.18)");
      v.addColorStop(1, "rgba(255, 230, 160, 0)");
      k.fillStyle = v;
      k.beginPath();
      k.moveTo(0, h / 2 - 0.05 * px);
      k.lineTo(w, 0);
      k.lineTo(w, h);
      k.lineTo(0, h / 2 + 0.05 * px);
      k.closePath();
      k.fill();
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  let X = (x) => x;
  let Y = (y) => y;

  // Die Bereiche, in denen keine Strasse liegt: Rampen (vom Fuss bis
  // hinter die Kante) – dort malt die Rampe.
  function zeichneBoden(S, F, x0, x1) {
    const W = S.W, m = view.m, ph = view.ph;
    const DX = K.DX;
    const schritt = Math.max(1, Math.round(2.5 / (DX * m)));   // etwa alle 2–3 Bildpunkte ein Punkt
    const i0 = Math.max(0, Math.floor(x0 / DX) - 1);
    const i1 = Math.min(W.h.length - 1, Math.ceil(x1 / DX) + 1);
    // Die Erde: ein Stück je Strecke ohne Tobel; an einer Tobelkante fällt
    // die Wand schräg in die Tiefe.
    g.fillStyle = rgb(F.erde);
    let offen = false;
    let lx = 0, ly = 0;
    const wand = (x, y, richtung) => {
      g.lineTo(X(x + 0.25 * richtung), Y(y - 1.2));
      g.lineTo(X(x + 0.15 * richtung), Y(y - 2.6));
      g.lineTo(X(x + 0.7 * richtung), Y(y - 4.5));
      g.lineTo(X(x + 0.5 * richtung), Y(y - 7));
      g.lineTo(X(x + 1.1 * richtung), ph + 4);
    };
    g.beginPath();
    for (let i = i0; i <= i1; i += 1) {
      const h = W.h[i];
      const x = i * DX;
      if (h !== h) {
        if (offen) { wand(lx, ly, 1); g.closePath(); offen = false; }
        continue;
      }
      if (!offen) {
        offen = true;
        const vorher = i > 0 && W.h[i - 1] !== W.h[i - 1];
        // Vor dem Start geht die Strasse eben weiter.
        const davor = i === 0 && x0 < 0 ? x0 - 1 : x;
        g.moveTo(vorher ? X(x - 1.1) : X(davor), ph + 4);
        if (davor < x) g.lineTo(X(davor), Y(h));
        if (vorher) {
          g.lineTo(X(x - 0.5), Y(h - 7));
          g.lineTo(X(x - 0.7), Y(h - 4.5));
          g.lineTo(X(x - 0.15), Y(h - 2.6));
          g.lineTo(X(x - 0.25), Y(h - 1.2));
        }
        g.lineTo(X(x), Y(h));
      } else if ((i - i0) % schritt === 0 || i === i1 || W.h[i + 1] !== W.h[i + 1] || Math.abs(h - W.h[i - 1]) > 0.3) g.lineTo(X(x), Y(h));
      lx = x;
      ly = h;
    }
    if (offen) { g.lineTo(X(lx), ph + 4); g.closePath(); }
    g.fill();
    // Die Strasse: ein Band unter der Oberfläche, oben eine helle Kante.
    const ab = sichtbareAbschnitte(W, x0, x1);
    const weg = (x) => ab.some((A) => A.rampe && x >= A.rampe.x0 - 0.01 && x <= A.rampe.x1 + DX * 1.5);
    const band = (dy, breite, farbe, ueberall = false) => {
      g.strokeStyle = farbe;
      g.lineWidth = breite * m;
      g.beginPath();
      let zug = false;
      for (let i = i0; i <= i1; i += 1) {
        const h = W.h[i];
        const x = i * DX;
        if (h !== h || (!ueberall && weg(x))) { zug = false; continue; }
        if (!zug) { g.moveTo(X(i === 0 && x0 < 0 ? x0 - 1 : x), Y(h - dy)); zug = true; }
        else if ((i - i0) % schritt === 0 || i === i1 || W.h[i + 1] !== W.h[i + 1] || (!ueberall && weg(x + DX))) g.lineTo(X(x), Y(h - dy));
      }
      g.stroke();
    };
    g.lineJoin = "round";
    g.lineCap = "butt";
    // Unter der Strasse: Kies, Rasen, dann die Erde mit Steinen.
    band(0.55, 0.5, rgb(mix3(F.erde, [70, 84, 60], 0.35)), true);
    band(1.3, 1.0, rgb(mix3(F.erde, [24, 20, 34], 0.25)), true);
    zeichneSteine(W, F, x0, x1);
    band(0.17, 0.34, rgb(F.strasse));
    band(0.02, 0.05, rgba(F.kante, 0.85));
    band(0.3, 0.035, rgba(F.kante, 0.18));
  }

  // Steine in der Erde, an festen Orten (alle gut zwei Meter einer).
  function zeichneSteine(W, F, x0, x1) {
    const m = view.m;
    const hell = rgba(mix3(F.erde, F.kante, 0.35), 0.9);
    const dunkel = rgb(mix3(F.erde, [12, 10, 22], 0.35));
    for (let k = Math.floor(x0 / 2.3); k * 2.3 <= x1; k += 1) {
      const x = k * 2.3 + hash01(k * 1.7) * 1.4;
      const h = kern.boden(W, x);
      const h2 = kern.boden(W, x + 0.8);
      if (h !== h || h2 !== h2) continue;
      const y = Math.min(h, h2) - 1.2 - hash01(k * 3.1) * 3.5;
      const r = (0.12 + hash01(k * 5.3) * 0.22) * m;
      g.fillStyle = dunkel;
      g.beginPath();
      g.ellipse(X(x), Y(y), r * 1.4, r, hash01(k) * 0.6 - 0.3, 0, TAU);
      g.fill();
      g.fillStyle = hell;
      g.beginPath();
      g.ellipse(X(x) - r * 0.2, Y(y) - r * 0.35, r * 0.9, r * 0.35, hash01(k) * 0.6 - 0.3, Math.PI, TAU);
      g.fill();
    }
  }

  function sichtbareAbschnitte(W, x0, x1) {
    const liste = [];
    let A = kern.abschnittBei(W, x0);
    let i = W.ab.indexOf(A);
    while (A && A.x0 <= x1) {
      liste.push(A);
      i += 1;
      A = W.ab[i];
    }
    return liste;
  }

  // Der Tobel: dunkel in die Tiefe, unten ein Bach.
  function zeichneTobel(L, F) {
    const m = view.m;
    const tief = Math.min(L.yl, L.yf) - 7.5;
    const xa = X(L.x0 - 0.2), xb = X(L.x1 + 0.2);
    const ya = Y(L.yl - 0.3), yb = Y(L.yf - 0.3), yt = Y(tief);
    // Die hintere Wand: oben im letzten Licht, unten fast schwarz.
    const v = g.createLinearGradient(0, Math.min(ya, yb), 0, yt);
    v.addColorStop(0, rgb(mix3(F.erde, [10, 10, 24], 0.35)));
    v.addColorStop(1, rgb(mix3(F.erde, [4, 6, 14], 0.85)));
    g.fillStyle = v;
    g.beginPath();
    g.moveTo(xa, ya);
    g.lineTo(xb, yb);
    g.lineTo(xb, view.ph + 2);
    g.lineTo(xa, view.ph + 2);
    g.closePath();
    g.fill();
    // Felsbänder in der Wand.
    g.strokeStyle = rgba(mix3(F.kante, F.erde, 0.6), 0.22);
    g.lineWidth = Math.max(1, 0.05 * m);
    g.beginPath();
    for (let i = 1; i <= 4; i += 1) {
      const y0 = Math.min(L.yl, L.yf) - i * 1.5;
      g.moveTo(X(L.x0 + 0.3), Y(y0 + 0.4 * hash01(i + L.x0)));
      g.lineTo(X((L.x0 + L.x1) / 2), Y(y0 - 0.3));
      g.lineTo(X(L.x1 - 0.3), Y(y0 + 0.3 * hash01(i * 3 + L.x1)));
    }
    g.stroke();
    // Unten der Bach.
    if (yt < view.ph) {
      g.fillStyle = rgba(mix3([120, 170, 230], F.kante, 0.4), 0.85);
      g.fillRect(xa, yt - 0.12 * m, xb - xa, 0.2 * m);
      g.fillStyle = "rgba(255, 255, 255, 0.55)";
      const t = ruhig() ? 0 : state.zeit;
      for (let i = 0; i < 6; i += 1) {
        const px = xa + ((i * 0.19 + t * 0.12 + hash01(i + L.x0)) % 1) * (xb - xa);
        g.fillRect(px, yt - 0.08 * m, 0.4 * m, Math.max(1, 0.03 * m));
      }
    }
  }

  function zeichneRampe(A, F) {
    const R = A.rampe;
    const m = view.m;
    const n = 14;
    const lk = R.x1 - R.x0;
    const yAuf = (u) => R.y0 + R.hk * u * u;
    const heu = R.art === "heu";
    // Der Körper: Holz oder Heuballen.
    g.beginPath();
    g.moveTo(X(R.x0 - 0.05), Y(R.y0 - 0.05));
    for (let i = 0; i <= n; i += 1) { const u = i / n; g.lineTo(X(R.x0 + lk * u), Y(yAuf(u))); }
    g.lineTo(X(R.x1), Y(R.y0 - 0.3));
    g.lineTo(X(R.x0 - 0.05), Y(R.y0 - 0.3));
    g.closePath();
    if (heu) {
      g.fillStyle = rgb(mix3([214, 176, 92], F.erde, 0.25));
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = rgba(mix3([138, 102, 48], F.erde, 0.3), 0.9);
      g.lineWidth = Math.max(1, 0.05 * m);
      g.beginPath();
      for (let r = 0; r < 6; r += 1) {
        const y = R.y0 + r * 0.5;
        g.moveTo(X(R.x0 - 0.1), Y(y));
        g.lineTo(X(R.x1 + 0.1), Y(y));
        for (let x = R.x0 + (r % 2) * 0.6; x < R.x1; x += 1.2) { g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y + 0.5)); }
      }
      g.stroke();
      g.strokeStyle = "rgba(250, 226, 150, 0.35)";
      g.lineWidth = Math.max(1, 0.025 * m);
      g.beginPath();
      for (let i = 0; i < 26; i += 1) {
        const x = R.x0 + hash01(i * 3.3 + R.x0) * lk, y = R.y0 + hash01(i * 7.1) * R.hk;
        g.moveTo(X(x), Y(y));
        g.lineTo(X(x + 0.25), Y(y + 0.06));
      }
      g.stroke();
      g.restore();
    } else {
      g.fillStyle = rgb(mix3([92, 62, 44], F.erde, 0.3));
      g.fill();
      // Stützen und eine Strebe.
      g.strokeStyle = rgb(mix3([150, 104, 64], F.erde, 0.25));
      g.lineWidth = Math.max(1, 0.07 * m);
      g.beginPath();
      for (let u = 0.35; u <= 1.001; u += 0.32) {
        const x = R.x0 + lk * u - (u >= 0.99 ? 0.04 : 0);
        g.moveTo(X(x), Y(R.y0 - 0.2));
        g.lineTo(X(x), Y(yAuf(u) - 0.06));
      }
      g.moveTo(X(R.x0 + lk * 0.35), Y(R.y0 - 0.1));
      g.lineTo(X(R.x1 - 0.04), Y(yAuf(0.92) - 0.1));
      g.stroke();
    }
    // Die Fahrbahn obendrauf: helle Bretter.
    g.strokeStyle = rgb(mix3([212, 160, 104], F.kante, 0.25));
    g.lineWidth = Math.max(2, 0.1 * m);
    g.lineCap = "round";
    g.beginPath();
    for (let i = 0; i <= n; i += 1) { const u = i / n; const x = X(R.x0 + lk * u), y = Y(yAuf(u) - 0.05); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    g.strokeStyle = rgba([255, 230, 190], 0.5);
    g.lineWidth = Math.max(1, 0.025 * m);
    g.beginPath();
    for (let i = 0; i <= n; i += 1) { const u = i / n; const x = X(R.x0 + lk * u), y = Y(yAuf(u)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    // Auf der Heuschanze: zwei Fahnen an der Kante.
    if (heu) {
      const yl = yAuf(1);
      for (const [dx, farbe] of [[-0.15, "#e8433a"], [-1.6, "#f2c14e"]]) {
        const x = R.x1 + dx, yb = dx < -1 ? yAuf((lk + dx) / lk) : yl;
        g.strokeStyle = "#e9e2d0";
        g.lineWidth = Math.max(1, 0.05 * m);
        g.beginPath();
        g.moveTo(X(x), Y(yb));
        g.lineTo(X(x), Y(yb + 2.2));
        g.stroke();
        const flat = ruhig() ? 0 : Math.sin(state.zeit * 6 + dx) * 0.12;
        g.fillStyle = farbe;
        g.beginPath();
        g.moveTo(X(x), Y(yb + 2.2));
        g.quadraticCurveTo(X(x - 0.5), Y(yb + 2.05 + flat), X(x - 1), Y(yb + 1.95 + flat * 1.5));
        g.lineTo(X(x), Y(yb + 1.7));
        g.closePath();
        g.fill();
      }
    }
  }

  // Leitpfosten am Strassenrand, alle 20 Meter – sie zeigen das Tempo.
  function zeichnePfosten(S, F, x0, x1) {
    const W = S.W, m = view.m;
    const ab = sichtbareAbschnitte(W, x0, x1);
    for (let x = Math.ceil(x0 / 20) * 20; x <= x1; x += 20) {
      const h = kern.boden(W, x);
      if (h !== h) continue;
      if (ab.some((A) => (A.rampe && x > A.rampe.x0 - 1 && x < A.rampe.x1 + 1) || (A.luecke && x > A.luecke.x0 - 1 && x < A.luecke.x1 + 1))) continue;
      const px = X(x), py = Y(h);
      const b = Math.max(2, 0.12 * m), hh = 1 * m;
      g.fillStyle = rgb(mix3([236, 232, 222], F.erde, 0.35));
      g.fillRect(px - b / 2, py - hh, b, hh);
      g.fillStyle = "#22232b";
      g.fillRect(px - b / 2, py - hh * 0.78, b, hh * 0.16);
      g.fillStyle = "#ffb13b";
      g.fillRect(px - b * 0.3, py - hh * 0.72, b * 0.6, hh * 0.05);
    }
  }

  function zeichneRad(cx, cy, w, alpha = 1) {
    const m = view.m * view.gross;
    const r = K.RAD * m;
    g.globalAlpha = alpha;
    g.strokeStyle = "#1c1c22";
    g.lineWidth = 0.075 * m;
    g.beginPath();
    g.arc(cx, cy, r - 0.035 * m, 0, TAU);
    g.stroke();
    g.strokeStyle = "rgba(210, 214, 226, 0.75)";
    g.lineWidth = Math.max(1, 0.015 * m);
    g.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = -w + (i * Math.PI) / 4;
      const c = Math.cos(a) * (r - 0.075 * m), s = Math.sin(a) * (r - 0.075 * m);
      g.moveTo(cx - c, cy - s);
      g.lineTo(cx + c, cy + s);
    }
    g.stroke();
    g.fillStyle = "#c9cdd8";
    g.beginPath();
    g.arc(cx, cy, 0.05 * m, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }

  // Das Töffli an (x, y) mit der Neigung w: Räder, Rahmen, Fahrer, Schal.
  function zeichneToeffli(x, y, w, opt = {}) {
    const m = view.m;
    const gr = view.gross;
    const px = X(x), py = Y(y);
    const c = Math.cos(w), s = Math.sin(w);
    const ort = (lx, ly) => [px + (lx * c - ly * s) * m * gr, py - (lx * s + ly * c) * m * gr];
    const dazu = opt.fahrer !== false;
    const nurFahrer = opt.toeffli === false;
    if (!nurFahrer) {
      const [hx, hy] = ort(-0.52, 0.26);
      const [vx, vy] = ort(0.52, 0.26);
      zeichneRad(hx, hy, state.radW);
      zeichneRad(vx, vy, state.radW);
    }
    const legen = (b) => {
      g.setTransform(c, -s, s, c, px, py);
      g.drawImage(b, -TF.l * m * gr, -TF.o * m * gr);
      g.setTransform(1, 0, 0, 1, 0, 0);
    };
    if (!nurFahrer) legen(figurBild("toeffli", (k) => maleToeffli(k)));
    if (dazu) {
      legen(figurBild("fahrer", (k) => maleFahrer(k)));
      // Der Schal flattert nach hinten.
      const [nx, ny] = ort(-0.04, 1.4);
      const t = ruhig() ? 0 : state.zeit * 14;
      g.strokeStyle = "#f2c14e";
      g.lineWidth = 0.07 * m * gr;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(nx, ny);
      const [ax, ay] = ort(-0.3, 1.42 + Math.sin(t) * 0.05);
      const [bx, by] = ort(-0.52, 1.36 + Math.sin(t + 1.3) * 0.08);
      g.quadraticCurveTo(ax, ay, bx, by);
      g.stroke();
    }
  }

  function zeichneLicht(x, y, w, F) {
    if (F.licht < 0.05) return;
    const m = view.m, gr = view.gross;
    const c = Math.cos(w), s = Math.sin(w);
    const lx = 0.58, ly = 0.94;
    const px = X(x) + (lx * c - ly * s) * m * gr, py = Y(y) - (lx * s + ly * c) * m * gr;
    const b = kegelBild();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = F.licht * 0.9;
    g.setTransform(c, -s, s, c, px, py);
    // Der Kegel neigt sich etwas zur Strasse.
    g.rotate(0.12);
    g.drawImage(b, 0, -b.height / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneVerlust(F) {
    const V = state.verlust;
    zeichneToeffli(V.toeffli.x, V.toeffli.y, V.toeffli.w, { fahrer: false });
    zeichneToeffli(V.fahrer.x, V.fahrer.y - 0.6, V.fahrer.w, { toeffli: false });
  }

  function zeichneTeile() {
    const m = view.m;
    for (const p of state.teile) {
      const k = 1 - p.t / p.leben;
      g.globalAlpha = p.art === "funke" ? k : k * 0.9;
      g.fillStyle = p.farbe;
      if (p.art === "heu") {
        g.fillRect(X(p.x), Y(p.y), p.r * m, Math.max(1, 0.03 * m));
      } else if (p.art === "funke") {
        g.fillRect(X(p.x), Y(p.y), Math.max(1.5, 0.05 * m), Math.max(1.5, 0.05 * m));
      } else {
        g.beginPath();
        g.arc(X(p.x), Y(p.y), p.r * m, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function zeichneZettel() {
    const m = view.m, d = view.dpr;
    for (const z of state.zettel) {
      const k = z.t / 1.25;
      g.globalAlpha = k < 0.15 ? k / 0.15 : 1 - clamp((k - 0.6) / 0.4, 0, 1);
      const groesse = Math.round((z.gross ? 22 : 17) * d * (1 + 0.15 * Math.max(0, 1 - k * 5)));
      g.font = `800 ${groesse}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "bottom";
      const x = X(z.x), y = Y(z.y) - k * 1.2 * m;
      g.lineWidth = 4 * d;
      g.strokeStyle = "rgba(20, 16, 40, 0.8)";
      g.strokeText(z.text, x, y);
      g.fillStyle = z.gross ? "#ffd56b" : "#ffffff";
      g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  // Die Gegner: blasse Töffli auf ihrem eigenen Weg durch dieselbe Welt.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const m = view.m * view.gross;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10, y = o.b / 10;
      const w = ((((Math.round(o.c) || 0) >> 3) & 63) / 64) * TAU;
      const px = X(x), py = Y(y);
      if (px < -2 * m || px > view.pw + 2 * m) return;
      const c = Math.cos(w), s = Math.sin(w);
      g.globalAlpha = 0.38 * (o.blass ?? 1);
      g.setTransform(c, -s, s, c, px, py);
      g.drawImage(figurBild("geist", (k) => { maleToeffli(k, true); maleFahrer(k, true); }), -TF.l * m, -TF.o * m);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
    });
    const dpr = view.dpr, S = state.S;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const dd = Math.round(o.a / 10 - S.x);
      return { ...o, sx: X(o.a / 10) / dpr, sy: Y(o.b / 10 + 2.2) / dpr, weit: dd ? `${dd > 0 ? "+" : ""}${dd} m` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Der Tank oben links: eine Anzeige mit Kanister. Wird er knapp, blinkt sie.
  function zeichneTank(S) {
    const d = view.dpr;
    const x = 14 * d, y = (view.frei + 12) * d;
    const b = Math.round(Math.min(170, view.cssW * 0.34) * d), h = Math.round(12 * d);
    const tank = S.tank;
    const knapp = tank < 0.22 && !S.leer && !state.endet;
    const blink = knapp && !ruhig() && Math.sin(state.zeit * 12) > 0;
    // Der Kanister.
    g.fillStyle = knapp && blink ? "#ff5a4a" : "#f2c14e";
    g.beginPath();
    g.moveTo(x, y + h * 1.6);
    g.lineTo(x, y - h * 0.1);
    g.lineTo(x + h * 0.5, y - h * 0.5);
    g.lineTo(x + h * 1.2, y - h * 0.5);
    g.lineTo(x + h * 1.2, y + h * 1.6);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(30, 24, 40, 0.65)";
    g.fillRect(x + h * 0.3, y + h * 0.3, h * 0.6, h * 0.12);
    g.fillRect(x + h * 0.3, y + h * 0.75, h * 0.6, h * 0.12);
    // Die Anzeige.
    const bx = x + h * 1.7;
    g.fillStyle = "rgba(14, 12, 30, 0.55)";
    g.fillRect(bx - 2 * d, y - 2 * d, b + 4 * d, h + 4 * d);
    const farbe = tank > 0.5 ? "#7ddc7a" : tank > 0.22 ? "#f2c14e" : "#ff5a4a";
    g.fillStyle = farbe;
    g.fillRect(bx, y, Math.round(b * clamp(tank, 0, 1)), h);
    if (state.tankBlitz > 0) {
      g.fillStyle = `rgba(255, 255, 255, ${0.6 * state.tankBlitz})`;
      g.fillRect(bx, y, Math.round(b * clamp(tank, 0, 1)), h);
    }
    g.strokeStyle = "rgba(255, 255, 255, 0.55)";
    g.lineWidth = Math.max(1, d);
    g.strokeRect(bx - 0.5, y - 0.5, b + 1, h + 1);
    g.font = `700 ${Math.round(11 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillStyle = "rgba(255, 255, 255, 0.85)";
    g.fillText(S.leer ? "Benzin alle" : "Benzin", bx, y + h + 5 * d);
  }

  // Für Neue: was Halten heisst – am Boden und in der Luft.
  function zeichneHilfe(S, ort) {
    if (!state.neuling || state.endet || state.phase !== "spiel" || S.spruenge > 3) return;
    const d = view.dpr;
    const text = S.auf ? "Halten: Gas" : "Halten: Salto · vor der Landung loslassen";
    g.font = `700 ${Math.round(14 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    const x = view.pw / 2;
    const y = view.ph - 44 * d;
    g.globalAlpha = 0.9;
    g.lineWidth = 4 * d;
    g.strokeStyle = "rgba(20, 16, 40, 0.8)";
    g.strokeText(text, x, y);
    g.fillStyle = "#ffffff";
    g.fillText(text, x, y);
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S, m = view.m;
    const wackel = ruhig() ? 0 : state.stoss * 0.08 * m;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const ort = toeffliOrt();
    const meter = Math.max(0, kam.x - K.X_START);
    const F = stimmung(meter);
    X = (x) => view.bx + (x - kam.x) * m + dx;
    Y = (y) => view.fy - (y - kam.y) * m + dy;
    zeichneHimmel(F, meter);
    zeichneKulissen(F);
    const x0 = kam.x - view.bx / m - 2;
    const x1 = kam.x + (view.pw - view.bx) / m + 2;
    kern.weltBis(S.W, x1 + 4);
    const ab = sichtbareAbschnitte(S.W, x0, x1);
    ab.forEach((A) => { if (A.luecke && A.luecke.x1 > x0 - 2 && A.luecke.x0 < x1 + 2) zeichneTobel(A.luecke, F); });
    zeichneBoden(S, F, x0, x1);
    zeichnePfosten(S, F, x0, x1);
    ab.forEach((A) => { if (A.rampe && A.rampe.x1 > x0 - 1 && A.rampe.x0 < x1 + 1) zeichneRampe(A, F); });
    zeichneGeister();
    if (state.verlust) zeichneVerlust(F);
    else {
      zeichneLicht(ort.x, ort.y, ort.w, F);
      zeichneToeffli(ort.x, ort.y, ort.w);
    }
    zeichneTeile();
    zeichneZettel();
    if (state.phase !== "bereit") zeichneTank(S);
    zeichneHilfe(S, ort);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Welt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Welt, und das
  // Töffli fährt Schritt für Schritt neu – mit genau dem Finger von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      if (S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        if (o) {
          const c = Math.round(o.c) || 0;
          state.drueck = c & 1;
          state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c };
        }
        // Damals war hier Schluss (c, Bit 4) – auch wenn das Töffli hier
        // noch fährt (eine sehr lange Aufzeichnung ist dünner).
        if (state.ziel.c & 4) { verlorenNach(S); break; }
      }
      merkeVor(S);
      kern.schritt(S, state.drueck);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Die Aufzeichnung sagt «hier war Schluss», der Lauf selbst noch nicht.
  function verlorenNach(S) {
    if (state.endet) return;
    kern.sturz(S, "landung");
    sturz("landung", true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon
  // jetzt: Die erste Probe der Aufzeichnung ist sein Zustand zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
    ton("toeffli.los", { laut: 0.55 }, 0);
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
    state.zeit = 0;
    state.rest = 0;
    state.drueck = 0;
    state.ziel = { a: Math.round(state.S.x * 10), b: Math.round(state.S.y * 10), c: 0 };
    state.vor = null;
    state.teile = [];
    state.zettel = [];
    state.stoss = 0;
    state.verlust = null;
    state.radW = 0;
    state.luftSeit = -9;
    state.landung = -9;
    state.tankBlitz = 0;
    state.rampe = -1;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false;
    tasten.unten = false;
    kam.da = false;
    kam.x = state.S.x;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt tfl-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    promptSetzen();
    nebenbei(0);
    kameraTakt(1);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Tipp: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Finger halten" : "Maustaste (oder Leertaste) halten";
    const text = `${wie} gibt Gas. In der Luft dreht Halten einen Salto rückwärts – loslassen, und auf beiden Rädern landen. Der Tank leert sich; jeder gelandete Salto füllt ihn nach.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 2);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const GRUND_TEXT = {
    landung: "Zu schief gelandet",
    kopf: "Kopfüber aufgeschlagen",
    kante: "An der Kante hängen geblieben",
    tobel: "In den Tobel gestürzt",
    stehen: "Stehen geblieben",
    leer: "Benzin alle",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    zeiger.da = false;
    tasten.unten = false;
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Meter und die Saltos.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.meter} m gefahren`, punkte: S.meter },
        { was: `${S.saltos} ${S.saltos === 1 ? "Salto" : "Saltos"}`, punkte: S.saltoP },
      ],
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${S.spruenge} ${S.spruenge === 1 ? "Sprung" : "Sprünge"}`,
        S.doppel ? `${S.doppel} ${S.doppel === 1 ? "Doppelsalto" : "Doppelsaltos"}` : "",
      ].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Töffli",
    area: "geschwindigkeit",
    accent: "#F2A65A",
    accentDark: "#b0622a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "mopedFlip", fassung: "t1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "mopedFlip", host, art: "tempo", fassung: "t1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: irgendwo auf der Fläche halten.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.da = false; tasten.unten = false; });

  const TASTEN = new Set([" ", "Enter", "ArrowUp"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    tasten.unten = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    if (TASTEN.has(event.key)) tasten.unten = false;
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    while (Wt.ab.length < n + 1) kern.weltBis(Wt, Wt.x + 1);
    const z = (v) => Math.round(v * 10) / 10;
    return Wt.ab.slice(0, n + 1).map((a) => [
      a.s, a.art, a.gr, `${z(a.x0)}-${z(a.x1)}`,
      a.rampe ? `R${z(a.rampe.hk)}/${z(a.rampe.al)}` : "",
      a.luecke ? `T${z(a.luecke.x1 - a.luecke.x0)}` : "",
      a.hang ? `H${z(a.hang.be)}/${z(a.hang.ll)}` : "",
    ].filter((t) => t !== "").join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappToeffli = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { wagt, streu, … }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
