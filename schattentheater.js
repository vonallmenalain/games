/*
 * schattentheater.js – Schattentheater.
 * ---------------------------------------------------------------------------
 * Ein Dachboden in der Nacht. An der Wand hängt ein altes Leintuch, davor
 * steht auf einem langen Tisch allerlei Zeug – Kisten, Koffer, Bücher, ein
 * Kaktus, Gabeln im Glas, eine Laterne an der Schnur, eine schleichende
 * Katze –, nur als dunkle Umrisse. Eine Kerze wirft ihre Schatten gross und
 * weich aufs Tuch, und auf den Schatten wandert ein kleiner Schattenmann,
 * immer nach rechts, von selbst.
 *
 * Der Finger (irgendwo, relativ), die Maus mit gedrückter Taste oder ←/→
 * schieben die Kerze. Ein Ding nah an der Wand wirft einen ruhigen Schatten,
 * fast so gross wie es selbst; ein Ding nah an der Kerze einen grossen, der
 * weit gegen die Kerze wandert. Gerechnet wird wie mit einer Lampe auf
 * Tischhöhe: Ein Punkt (x, y) eines Dings mit dem Massstab k (Abstand
 * Kerze–Wand durch Abstand Kerze–Ding) liegt auf dem Tuch bei
 * (L + (x − L)·k, y·k), L ist die Kerze. Die Kerze steht dabei auf dem Tisch
 * fest: Rührt sie keiner an, steht auch die Schattenwelt still, und er läuft
 * hindurch. Fällt die Kerze links aus dem Bild, schiebt der Bildrand sie mit.
 *
 * Der Mann steigt kleine Stufen von selbst hinauf und hinab. Fehlt unter ihm
 * der Boden, fällt er; tiefer als FALL fällt er ins Licht und ist weg. Eine
 * Wand höher als STUFE hält ihn auf, Stacheln (Kaktus, Gabeln) stechen, und
 * an einer hängenden Laterne stösst er sich den Kopf. Also: Lücken mit einem
 * Schatten schliessen, eine Stufe vor die hohe Wand schieben, den Kaktus auf
 * den Sockel stellen, wo er unter dem Weg bleibt, die Laterne über die Mulde
 * hängen, die schleichende Katze unter der Lücke halten. Gezählt werden die
 * Meter, die er geht.
 *
 * Die Welt kommt aus der Saat (zufall.js), Stück für Stück, und der Weg
 * zuerst: Für jedes Stück wird zuerst die Kerzenstelle gewählt (erreichbar
 * mit einer Kerze, die nicht beliebig schnell ist), dann stellen sich die
 * Dinge so darum, dass sie dort passen – mit Spiel. Ob es wirklich geht,
 * rechnet ein Probelauf nach, mit der Kerze genau dort und ein Stück daneben;
 * geht es nicht, kommt ein neues Stück aus derselben Saat. Im Turnier sind
 * alle in derselben Welt. Am Anfang drei ruhige Lücken mit Dingen nah an der
 * Wand, dann eine nach der andern die neuen Sachen, angekündigt und an festen
 * Stellen, danach rasch dichter, enger und näher an der Kerze.
 *
 * Gerechnet wird in festen Schritten (TAKT); wo er ist, folgt allein aus der
 * Zeit. Die Gegner (geist.js) und das Zuschauen (?zuschauen=) lesen a: die
 * Kerze, b: seine Höhe (je in Hundertsteln), c: 1 solange er fällt, 2 am
 * Ende, dazu 4 mal der Grund.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "schattentheater") return;

  const host = document.querySelector("#sth-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – welche Dinge wo stehen. Staub, Flackern und
  // Funken nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("shadowPlay") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Dinge, ihre Schatten, der Weg der Kerze und der Mann – ohne
  // Bild und ohne Ton. Gerechnet wird in Einheiten auf dem Tuch (der Mann ist
  // eine Einheit gross), x nach rechts, y nach oben ab der Tischkante.
  function kernBauen() {
    const K = {
      TAKT: 1 / 120,
      KOERPER: 1.0,     // so gross ist er
      FUSS: 0.08,       // halbe Breite der Füsse: so weit trägt ihn ein Schatten
      LEIB: 0.12,       // halbe Breite des Leibs: so weit stösst er an
      STUFE: 0.5,       // so hoch steigt er von selbst
      FALL: 1.0,        // so tief fällt er, ohne ins Licht zu fallen
      SCHWERE: 24,
      V0: 1.6,          // Einheiten je Sekunde am Anfang …
      BESCHL: 0.03,     // … jede Sekunde so viel mehr …
      VMAX: 3.8,        // … bis zu so viel
      U_MIN: -1.6,      // so weit hinter ihm schiebt der Bildrand die Kerze mit
      U_MAX: 5.0,       // so weit vor ihm darf sie stehen
      U0: 0.8,          // da steht sie am Anfang
      KERZE_V: 12,      // so schnell folgt sie dem Finger
      TASTE_V: 6,       // so schnell schieben die Tasten sie
      METER: 0.3,       // Meter je Einheit
      T0: 2.7,          // so hoch beginnt der Weg
      T_MIN: 1.9,
      T_MAX: 3.6,
      RAND: 0.1,        // so weit überdeckt eine Brücke die Kanten (sichtbar zu)
      LANDUNG: 1.3,     // so viel Boden legt jedes Stück hinter sich
      VORAUS: 34,       // so weit voraus steht die Welt
    };
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;

    // --- Das Tempo: wo er zur Zeit t ist (und umgekehrt) ---------------------
    const T1 = (K.VMAX - K.V0) / K.BESCHL;
    const X1 = K.V0 * T1 + (K.BESCHL * T1 * T1) / 2;
    function xBei(t) {
      if (t <= 0) return K.V0 * t;
      if (t < T1) return K.V0 * t + (K.BESCHL * t * t) / 2;
      return X1 + K.VMAX * (t - T1);
    }
    function tBei(x) {
      if (x <= 0) return x / K.V0;
      if (x < X1) return (Math.sqrt(K.V0 * K.V0 + 2 * K.BESCHL * x) - K.V0) / K.BESCHL;
      return T1 + (x - X1) / K.VMAX;
    }
    const tempo = (t) => (t <= 0 ? K.V0 : Math.min(K.VMAX, K.V0 + K.BESCHL * t));

    // --- Die Formen: Umrisse in eigenen Einheiten (Mitte x = 0, Boden y = 0) -
    // Jede Form gibt eine Liste von Vielecken (gegen den Uhrzeiger). h ist die
    // Höhe, auf der man geht; Griffe, Schleifen und Ohren dürfen ein wenig
    // darüber stehen. p (0…1) variiert die Form, ohne den Zufall zu brauchen.
    function bogen(P, cx, cy, rx, ry, a0, a1, n) {
      for (let i = 0; i <= n; i += 1) {
        const a = a0 + ((a1 - a0) * i) / n;
        P.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
    }
    // Stacheln: Die Kanten von von bis bis bekommen kleine Zacken nach aussen.
    function zacken(P, von, bis, d, weite) {
      const R = [];
      for (let j = 0; j < P.length; j += 1) {
        const [x1, y1] = P[j];
        R.push([x1, y1]);
        if (j < von || j >= bis) continue;
        const [x2, y2] = P[(j + 1) % P.length];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const n = Math.floor(len / weite);
        if (n < 1) continue;
        const nx = (y2 - y1) / len;
        const ny = -(x2 - x1) / len;
        for (let m = 0; m < n; m += 1) {
          const f = (m + 0.5) / n;
          R.push([x1 + (x2 - x1) * f + nx * d, y1 + (y2 - y1) * f + ny * d]);
          if (m < n - 1) {
            const f2 = (m + 1) / n;
            R.push([x1 + (x2 - x1) * f2, y1 + (y2 - y1) * f2]);
          }
        }
      }
      return R;
    }
    const PI = Math.PI;
    const FORMEN = {
      // --- Brücken: oben flach ---
      kiste(w, h) {
        const i = w * 0.035;
        const lip = Math.min(0.14, h * 0.09);
        const f = Math.min(0.12, w * 0.1);
        return [[[-w / 2 + i, 0], [-w / 2 + i + f, 0], [-w / 2 + i + f, 0.05], [w / 2 - i - f, 0.05], [w / 2 - i - f, 0],
          [w / 2 - i, 0], [w / 2 - i, h - lip], [w / 2, h - lip], [w / 2, h], [-w / 2, h], [-w / 2, h - lip], [-w / 2 + i, h - lip]]];
      },
      koffer(w, h) {
        const r = Math.min(0.12, w * 0.08, h * 0.3);
        const hh = Math.min(0.09, h * 0.07);
        const P = [];
        bogen(P, -w / 2 + r, r, r, r, PI, 1.5 * PI, 3);
        bogen(P, w / 2 - r, r, r, r, 1.5 * PI, 2 * PI, 3);
        bogen(P, w / 2 - r, h - r, r, r, 0, 0.5 * PI, 3);
        const gr = w * 0.15;
        P.push([gr, h], [gr * 0.82, h + hh], [-gr * 0.82, h + hh], [-gr, h]);
        bogen(P, -w / 2 + r, h - r, r, r, 0.5 * PI, PI, 3);
        return [P];
      },
      truhe(w, h) {
        const fx = Math.min(0.12, w * 0.08);
        const fh = Math.min(0.08, h * 0.05);
        const dm = Math.min(0.08, h * 0.06);
        const P = [[-w / 2 + 0.02, 0], [-w / 2 + fx, 0], [-w / 2 + fx, fh], [w / 2 - fx, fh], [w / 2 - fx, 0], [w / 2 - 0.02, 0], [w / 2, fh]];
        bogen(P, 0, h - dm, w / 2, dm, 0, PI, 10);
        return [P];
      },
      stapel(w, h, p) {
        const n = 3 + Math.floor(p * 2);
        const dick = h / n;
        const L = [];
        for (let j = 0; j < n; j += 1) {
          const oben = j === n - 1;
          const b = oben ? w : w * (0.88 + 0.12 * ((j * 0.37 + p * 1.7) % 1));
          const o = oben ? 0 : (((j * 0.61 + p) % 1) - 0.5) * (w - b);
          L.push({ l: o - b / 2, r: o + b / 2, y0: j * dick, y1: (j + 1) * dick });
        }
        const P = [[L[0].l, 0], [L[0].r, 0]];
        for (let j = 0; j < n; j += 1) {
          P.push([L[j].r, L[j].y0 + 0.01], [L[j].r, L[j].y1 - 0.02]);
        }
        P.push([w / 2, h], [-w / 2, h]);
        for (let j = n - 1; j >= 0; j -= 1) {
          P.push([L[j].l, L[j].y1 - 0.02], [L[j].l, L[j].y0 + 0.01]);
        }
        return [P];
      },
      hutschachtel(w, h) {
        const dh = Math.min(0.16, h * 0.14);
        const ue = Math.min(0.05, w * 0.03);
        const P = [[-w / 2 + ue, 0], [w / 2 - ue, 0], [w / 2 - ue, h - dh], [w / 2, h - dh], [w / 2, h]];
        // die Schleife obenauf
        P.push([0.1 * w, h], [0.06 * w, h + 0.07], [0.02 * w, h + 0.02], [-0.02 * w, h + 0.02], [-0.06 * w, h + 0.07], [-0.1 * w, h]);
        P.push([-w / 2, h], [-w / 2, h - dh], [-w / 2 + ue, h - dh]);
        return [P];
      },
      // --- Stufen ---
      hocker(w, h) {
        const st = Math.min(0.14, h * 0.16);
        const lw = Math.min(0.09, w * 0.13);
        return [[[-w / 2 + 0.02, 0], [-w / 2 + 0.02 + lw, 0], [-w / 2 + 0.07 + 2 * lw, h - st], [w / 2 - 0.07 - 2 * lw, h - st],
          [w / 2 - 0.02 - lw, 0], [w / 2 - 0.02, 0], [w / 2 - 0.09, h - st], [w / 2, h - st], [w / 2, h], [-w / 2, h],
          [-w / 2, h - st], [-w / 2 + 0.09, h - st]]];
      },
      dose(w, h) {
        const c = Math.min(0.05, w * 0.08);
        return [[[-w / 2 + c, 0], [w / 2 - c, 0], [w / 2, c], [w / 2, h - c], [w / 2 - c * 0.4, h - c * 0.4], [w / 2 - c, h],
          [-w / 2 + c, h], [-w / 2 + c * 0.4, h - c * 0.4], [-w / 2, h - c], [-w / 2, c]]];
      },
      buecher(w, h, p) {
        // zwei Bücher, aufrecht, dazwischen eine Kerbe
        const m = (p - 0.5) * 0.2 * w;
        return [[[-w / 2, 0], [w / 2, 0], [w / 2, h - 0.03], [w / 2 - 0.03, h], [m + 0.02, h], [m, h - 0.03], [m - 0.02, h], [-w / 2 + 0.03, h], [-w / 2, h - 0.03]]];
      },
      // --- Die Dinge an der Wand: der Weg (k = 1). Oben genau h. ---
      buecherreihe(w, h, p) {
        const n = Math.max(2, Math.round(w / 0.32));
        const P = [[-w / 2, 0], [w / 2, 0], [w / 2, h]];
        for (let j = n - 1; j >= 1; j -= 1) {
          const x = -w / 2 + (w * j) / n;
          const tief = 0.03 + 0.025 * ((j * 0.73 + p) % 1);
          P.push([x + 0.025, h], [x, h - tief], [x - 0.025, h]);
        }
        P.push([-w / 2, h]);
        return [P];
      },
      kommode(w, h) {
        const bh = Math.min(0.18, h * 0.08);
        const ue = 0.05;
        const pl = Math.min(0.09, h * 0.04);
        return [[[-w / 2 + 0.08, 0], [-w / 2 + 0.17, 0], [-w / 2 + 0.17, bh], [w / 2 - 0.17, bh], [w / 2 - 0.17, 0], [w / 2 - 0.08, 0],
          [w / 2 - ue, bh], [w / 2 - ue, h - pl], [w / 2, h - pl], [w / 2, h], [-w / 2, h], [-w / 2, h - pl], [-w / 2 + ue, h - pl], [-w / 2 + ue, bh]]];
      },
      kisten(w, h, p) {
        const n = Math.max(1, Math.round(w / (1.1 + p * 0.5)));
        const P = [[-w / 2, 0], [w / 2, 0], [w / 2, h]];
        for (let j = n - 1; j >= 1; j -= 1) {
          const x = -w / 2 + (w * j) / n;
          P.push([x + 0.035, h], [x, h - 0.05], [x - 0.035, h]);
        }
        P.push([-w / 2, h]);
        return [P];
      },
      sockel(w, h) {
        return [[[-w / 2 + 0.06, 0], [w / 2 - 0.06, 0], [w / 2 - 0.06, h - 0.12], [w / 2, h - 0.07], [w / 2, h], [-w / 2, h], [-w / 2, h - 0.07], [-w / 2 + 0.06, h - 0.12]]];
      },
      // --- Stacheln ---
      kaktus(w, h) {
        const pw0 = 0.25 * w;
        const pw1 = 0.32 * w;
        const ph = 0.3 * h;
        const cw = 0.16 * w;
        const P = [[-pw0, 0], [pw0, 0], [pw1, ph - 0.05], [pw1 + 0.02, ph - 0.05], [pw1 + 0.02, ph], [cw, ph]];
        const von = P.length - 1;
        P.push([cw, 0.45 * h], [0.34 * w, 0.45 * h], [0.4 * w, 0.5 * h], [0.4 * w, 0.68 * h], [0.37 * w, 0.73 * h], [0.31 * w, 0.73 * h],
          [0.28 * w, 0.68 * h], [0.28 * w, 0.56 * h], [cw, 0.56 * h], [cw, 0.86 * h]);
        bogen(P, 0, 0.86 * h, cw, 0.14 * h, 0, PI, 6);
        P.push([-cw, 0.46 * h], [-0.28 * w, 0.46 * h], [-0.28 * w, 0.58 * h], [-0.31 * w, 0.62 * h], [-0.37 * w, 0.62 * h],
          [-0.4 * w, 0.57 * h], [-0.4 * w, 0.42 * h], [-0.35 * w, 0.37 * h], [-cw, 0.37 * h], [-cw, ph]);
        const bis = P.length - 1;
        P.push([-pw1 - 0.02, ph], [-pw1 - 0.02, ph - 0.05], [-pw1, ph - 0.05]);
        return [zacken(P, von, bis, 0.035, 0.075)];
      },
      gabeln(w, h) {
        const polys = [[[-0.28 * w, 0], [0.28 * w, 0], [0.34 * w, 0.5 * h], [-0.34 * w, 0.5 * h]]];
        [[-0.2, 0.9], [0.02, 1], [0.22, 0.93]].forEach(([fx, fh]) => {
          const x = fx * w;
          const top = fh * h;
          const kopf = top - 0.2 * h;
          const s = 0.03 * w + 0.01;
          const k = 0.08 * w + 0.015;
          const P = [[x - s, 0.3 * h], [x + s, 0.3 * h], [x + s, kopf - 0.05 * h], [x + k, kopf]];
          for (let z = 0; z < 4; z += 1) {
            const zx = x + k - (z * 2 * k) / 3;
            P.push([zx, top], [zx - (2 * k) / 6, kopf + 0.04 * h]);
          }
          P.pop();
          P.push([x - k, kopf], [x - s, kopf - 0.05 * h]);
          polys.push(P);
        });
        return polys;
      },
      flasche(w, h) {
        const P = [[-w / 2 + 0.03, 0], [w / 2 - 0.03, 0], [w / 2, 0.04], [w / 2, 0.56 * h]];
        bogen(P, 0.16 * w, 0.56 * h, w / 2 - 0.16 * w, 0.18 * h, 0, PI / 2, 5);
        P.push([0.16 * w, 0.92 * h], [0.2 * w, 0.92 * h], [0.2 * w, h], [-0.2 * w, h], [-0.2 * w, 0.92 * h], [-0.16 * w, 0.92 * h]);
        bogen(P, -0.16 * w, 0.56 * h, w / 2 - 0.16 * w, 0.18 * h, PI / 2, PI, 5);
        P.push([-w / 2, 0.04]);
        return [P];
      },
      // --- Hängendes (y ab Unterkante) ---
      laterne(w, h) {
        return [[[-0.3 * w, 0], [0.3 * w, 0], [0.4 * w, 0.12 * h], [0.4 * w, 0.72 * h], [0.5 * w, 0.72 * h], [0.08 * w, 0.92 * h],
          [0.08 * w, h], [-0.08 * w, h], [-0.08 * w, 0.92 * h], [-0.5 * w, 0.72 * h], [-0.4 * w, 0.72 * h], [-0.4 * w, 0.12 * h]]];
      },
      kaefig(w, h) {
        const P = [[-w / 2, 0], [w / 2, 0], [w / 2, 0.08 * h], [0.44 * w, 0.1 * h], [0.44 * w, 0.58 * h]];
        bogen(P, 0, 0.58 * h, 0.44 * w, 0.32 * h, 0.08 * PI, 0.45 * PI, 4);
        P.push([0.04 * w, 0.9 * h], [0.04 * w, h], [-0.04 * w, h], [-0.04 * w, 0.9 * h]);
        bogen(P, 0, 0.58 * h, 0.44 * w, 0.32 * h, 0.55 * PI, 0.92 * PI, 4);
        P.push([-0.44 * w, 0.58 * h], [-0.44 * w, 0.1 * h], [-w / 2, 0.08 * h]);
        return [P];
      },
      // --- Die Katze: der Rücken (Mitte, 60 % der Breite) ist die Brücke ---
      katze(w, h, p, phase = 0) {
        const s0 = Math.sin(phase) * 0.035 * w;
        const P = [[-0.25 * w + s0, 0], [-0.19 * w + s0, 0], [-0.16 * w, 0.4 * h], [0.13 * w, 0.4 * h], [0.17 * w - s0, 0],
          [0.23 * w - s0, 0], [0.26 * w, 0.45 * h], [0.33 * w, 0.62 * h], [0.43 * w, 0.6 * h], [0.5 * w, 0.72 * h],
          [0.47 * w, 0.86 * h], [0.45 * w, h + 0.1], [0.41 * w, 0.96 * h], [0.37 * w, 0.97 * h], [0.34 * w, h + 0.1],
          [0.31 * w, h], [0.22 * w, h]];
        bogen(P, 0, h - 0.035, 0.22 * w, 0.035, 0.12 * PI, 0.88 * PI, 4);
        P.push([-0.3 * w, h - 0.03], [-0.34 * w, 0.84 * h], [-0.42 * w, 0.82 * h], [-0.5 * w, 0.68 * h], [-0.47 * w, 0.64 * h],
          [-0.4 * w, 0.72 * h], [-0.33 * w, 0.66 * h], [-0.3 * w, 0.5 * h]);
        return [P];
      },
    };
    const BRUECKEN = ["kiste", "koffer", "truhe", "stapel", "hutschachtel"];
    const STUFEN = ["hocker", "dose", "buecher"];
    const WEG = ["buecherreihe", "kommode", "kisten"];
    const STACHELN = ["kaktus", "gabeln"];
    const HAENGT = ["laterne", "kaefig"];

    // Die Hülle: wie hoch (oder wie tief, beim Hängenden) die Form an jeder
    // Stelle ist, in Schritten von höchstens 0.04.
    function huelle(polys, w, obenAuf) {
      const n = Math.max(2, Math.ceil(w / 0.04));
      const dx = w / n;
      const env = new Float32Array(n + 1);
      for (let i = 0; i <= n; i += 1) {
        const x = clamp(-w / 2 + i * dx, -w / 2 + 1e-5, w / 2 - 1e-5);
        let best = obenAuf ? -Infinity : Infinity;
        polys.forEach((P) => {
          for (let j = 0; j < P.length; j += 1) {
            const [x1, y1] = P[j];
            const [x2, y2] = P[(j + 1) % P.length];
            if ((x1 <= x && x2 > x) || (x2 <= x && x1 > x)) {
              const y = y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
              best = obenAuf ? Math.max(best, y) : Math.min(best, y);
            }
          }
        });
        env[i] = Number.isFinite(best) ? best : obenAuf ? 0 : 1e3;
      }
      return { n, dx, env };
    }

    const ortVon = (T, t) => (T.v ? T.x + T.v * (t - T.tm) : T.x);

    // Die höchste Stelle des Schattens von T über [X0, X1] bei der Kerze L –
    // -Infinity, wenn er dort nicht ist.
    function oben(T, X0, X1, L, t) {
      const k = T.k;
      const H = T.huelle;
      const w2 = T.w / 2;
      const xo = T.v ? ortVon(T, t) : T.x;
      const l0 = (X0 - L) / k + L - xo;
      const l1 = (X1 - L) / k + L - xo;
      const a = l0 > -w2 ? l0 : -w2;
      const b = l1 < w2 ? l1 : w2;
      if (a > b) return -Infinity;
      const f0 = (a + w2) / H.dx;
      const f1 = (b + w2) / H.dx;
      let m = Math.max(wert(H, f0), wert(H, f1));
      for (let i = Math.ceil(f0); i <= f1; i += 1) if (H.env[i] > m) m = H.env[i];
      return m * k;
    }
    // Die tiefste Stelle (beim Hängenden).
    function unten(T, X0, X1, L, t) {
      const k = T.k;
      const H = T.huelle;
      const w2 = T.w / 2;
      const xo = T.v ? ortVon(T, t) : T.x;
      const l0 = (X0 - L) / k + L - xo;
      const l1 = (X1 - L) / k + L - xo;
      const a = l0 > -w2 ? l0 : -w2;
      const b = l1 < w2 ? l1 : w2;
      if (a > b) return Infinity;
      const f0 = (a + w2) / H.dx;
      const f1 = (b + w2) / H.dx;
      let m = Math.min(wert(H, f0), wert(H, f1));
      for (let i = Math.ceil(f0); i <= f1; i += 1) if (H.env[i] < m) m = H.env[i];
      return m * k;
    }
    function wert(H, f) {
      const i = Math.floor(f);
      if (i >= H.n) return H.env[H.n];
      if (i < 0) return H.env[0];
      return H.env[i] + (H.env[i + 1] - H.env[i]) * (f - i);
    }

    // Ein Ding auf den Tisch stellen.
    function teil(W, o) {
      const T = { k: 1, v: 0, tm: 0, yb: 0, p: 0, seite: 1, stachel: false, haengt: false, ...o };
      let polys = FORMEN[T.form](T.w, T.h, T.p, 0);
      if (T.seite < 0) polys = polys.map((P) => P.map(([x, y]) => [-x, y]).reverse());
      if (T.haengt) polys = polys.map((P) => P.map(([x, y]) => [x, y + T.yb]));
      T.polys = polys;
      T.huelle = huelle(polys, T.w, !T.haengt);
      // Wo der Mann sein muss, damit dieser Schatten ihn überhaupt erreicht –
      // bei jeder Kerze, die es dort geben kann.
      let lo = Infinity;
      let hi = -Infinity;
      const ks = T.k;
      const w2 = (T.w / 2) * ks;
      for (let X = T.x - 34; X <= T.x + 34; X += 0.25) {
        const mitte = ks * ortVon(T, tBei(X));
        const l = mitte - (ks - 1) * (X + K.U_MAX) - w2;
        const r = mitte - (ks - 1) * (X + K.U_MIN) + w2;
        if (r >= X - 0.5 && l <= X + 0.5) {
          if (X < lo) lo = X;
          if (X > hi) hi = X;
        }
      }
      T.r0 = lo - 0.3;
      T.r1 = hi + 0.3;
      W.teile.push(T);
      return T;
    }

    // Ein Stück Weg an der Wand: ein, zwei, drei Möbel nebeneinander, oben
    // alle gleich hoch.
    function weg(W, x0, x1, T) {
      let x = x0;
      while (x1 - x > 0.02) {
        let w = Math.min(x1 - x, lerp(1.6, 3.4, W.zahl()));
        if (x1 - (x + w) < 1.0) w = x1 - x;
        const form = WEG[Math.floor(W.zahl() * WEG.length)];
        teil(W, { form, k: 1, x: x + w / 2, w, h: T, p: W.zahl(), rolle: "weg" });
        x += w;
      }
    }

    // --- Der Plan: was wann kommt --------------------------------------------
    const PLAN = ["luecke", "luecke", "luecke", "fall", "stufe", "luecke", "kaktus", "luecke", "lampe", "stufe",
      "doppel", "luecke", "flasche", "luecke", "katze"];
    const MISCHUNG = [["luecke", 3], ["stufe", 1.2], ["kaktus", 1.2], ["flasche", 0.8], ["lampe", 1.2], ["doppel", 1], ["katze", 0.8]];
    // Wie schwer das i-te Stück ist (0…1): drei ruhige, dann rasch bis zum
    // dreizehnten; danach (ueber, 0…1) noch einmal enger, kürzer, schneller.
    const schwer = (i) => (i < 3 ? 0 : Math.min(1, ((i - 2) / 11) ** 0.85));
    const ueber = (i) => clamp((i - 13) / 18, 0, 1);
    const eng = (i) => 1 - 0.4 * ueber(i);
    // So schnell muss die Kerze höchstens wandern, um dem Weg zu folgen.
    const vWeg = (d, i) => lerp(2.6, 5.0, d) + 1.5 * ueber(i);
    const pick = (W, liste) => liste[Math.floor(W.zahl() * liste.length)];

    function artWaehlen(W, i, TA) {
      let art = W.zwang || (i < PLAN.length ? PLAN[i] : "");
      W.zwang = "";
      if (!art) {
        const liste = MISCHUNG.filter(([a]) => a !== W.letzteArt || a === "luecke");
        const summe = liste.reduce((s, [, g]) => s + g, 0);
        let u = W.zahl() * summe;
        art = liste[liste.length - 1][0];
        for (const [a, gw] of liste) {
          if (u < gw) { art = a; break; }
          u -= gw;
        }
      }
      if (art === "stufe" && TA > 2.7) art = "luecke";
      if (art === "lampe" && TA < 2.4) art = TA <= 2.7 ? "stufe" : "luecke";
      return art;
    }

    // Die Kerzenstelle für ein Stück: im Bereich [lo, hi], erreichbar von der
    // letzten aus, und nicht dort, wo sie schon steht (sonst wäre es gelöst).
    function waehleC(W, z0, lo, hi, abstand, d) {
      const dt = Math.max(0.05, tBei(z0) - tBei(W.xEnde));
      const reich = vWeg(d, W.stuecke.length) * dt;
      const p = W.cEnde;
      const a = Math.max(lo, p - reich);
      const b = Math.min(hi, p + reich);
      const r = W.zahl();
      if (a > b) return p < lo ? Math.min(hi, Math.max(lo, p + reich)) : Math.max(lo, Math.min(hi, p - reich));
      const m = abstand + 0.2;
      const teile = [];
      if (p - m > a) teile.push([a, Math.min(b, p - m)]);
      if (p + m < b) teile.push([Math.max(a, p + m), b]);
      if (!teile.length) return lerp(a, b, r);
      const summe = teile.reduce((s, [x, y]) => s + (y - x), 0);
      let u = r * summe;
      for (const [x, y] of teile) {
        if (u <= y - x) return x + u;
        u -= y - x;
      }
      return teile[teile.length - 1][1];
    }

    // --- Die Stücke ----------------------------------------------------------
    // Jedes Stück bekommt die Kante a, wo es beginnt, und die Höhe TA des
    // Wegs davor; es stellt seine Dinge auf und sagt, wo es endet (b, TB) und
    // wo die Kerze stehen soll (Zone z0…z1, Stelle c).
    const BAU = {
      luecke(W, i, a, TA, d, art) {
        const fruh = i < 3;
        const G = fruh ? 1.2 + 0.3 * W.zahl() : lerp(1.3, 1.5 + 1.5 * d + 0.6 * ueber(i), W.zahl());
        const b = a + G;
        let TB = TA;
        if (art === "fall") TB = TA - 0.75;
        else if (!fruh) {
          TB = TA + lerp(-0.8, 0.6, W.zahl());
          if (TB < 2.1) TB += 0.5;
          if (TB > 3.4) TB -= 0.6;
        }
        TB = clamp(clamp(TB, TA - 0.9, TA + 0.7), K.T_MIN, K.T_MAX);
        const lo = Math.max(TA - 0.6, TB - 0.4);
        const hi = Math.min(TA + 0.4, TB + 0.6);
        const Tb = fruh ? TA : clamp(lerp(lo, hi, 0.25 + 0.5 * W.zahl()), lo, hi);
        const k = fruh ? 1.3 + 0.12 * W.zahl() : lerp(1.3, lerp(1.5, 2.2, d) + 0.2 * ueber(i), W.zahl() ** 0.8);
        const delta = fruh ? 1.2 : lerp(1.0, 0.42, d) * eng(i);
        const ws = G + 2 * K.RAND + 2 * delta * (k - 1);
        const dEff = delta + 0.22 / (k - 1);
        // Wer die Kerze nur mitschieben lässt (am linken Rand), fällt – auch
        // wenn die Brücke beim Fallen noch nachrückt.
        const fang = delta + 0.85 / (k - 1);
        const z0 = a - 0.4;
        const z1 = b + 0.4;
        const cLo = Math.max(z1 + K.U_MIN + 0.1, a + 0.08 + K.U_MIN + fang);
        const cHi = z0 + K.U_MAX - 0.1;
        const c = waehleC(W, z0, cLo, cHi, fang, d);
        const s = (a + b) / 2;
        const T = teil(W, { form: pick(W, BRUECKEN), k, x: (s + (k - 1) * c) / k, w: ws / k, h: Tb / k, p: W.zahl(), rolle: "bruecke" });
        return { a, b, TA, TB, z0, z1, c0: c, c1: c, k, delta, dEff, teile: [T], boden: { x0: a, x1: b, y: Tb } };
      },
      stufe(W, i, a, TA, d) {
        const H = lerp(0.65, 0.9, W.zahl());
        const TB = TA + H;
        const Tm = TA + H / 2;
        const k = lerp(1.3, lerp(1.45, 2.0, d), W.zahl());
        // Wer hier danebenliegt, fällt nicht erst, er stösst sofort an: mehr Spiel.
        const delta = lerp(1.0, 0.45, d) * eng(i) * 1.6;
        const brauch = 0.5;
        const ws = brauch + 0.12 + 2 * delta * (k - 1);
        const s = a + (0.12 - brauch) / 2;
        const dEff = delta + 0.3 / (k - 1);
        const z0 = a - 1.0;
        const z1 = a + 0.3;
        const fang = delta + 0.7 / (k - 1);
        const cLo = Math.max(z1 + K.U_MIN + 0.1, a - 0.3 + K.U_MIN + fang);
        const cHi = z0 + K.U_MAX - 0.1;
        const c = waehleC(W, z0, cLo, cHi, fang, d);
        const T = teil(W, { form: pick(W, STUFEN), k, x: (s + (k - 1) * c) / k, w: ws / k, h: Tm / k, p: W.zahl(), rolle: "stufe" });
        return { a, b: a, TA, TB, z0, z1, c0: c, c1: c, k, delta, dEff, teile: [T], boden: { x0: a - brauch, x1: a, y: Tm } };
      },
      podest(W, i, a, TA, d, art) {
        const spitz = art === "kaktus";
        // Hier sieht man lange voraus, wo das Ding hin muss: weniger Spiel.
        const k = lerp(1.25, lerp(1.45, 2.1, d), W.zahl());
        const delta = lerp(1.0, 0.42, d) * eng(i) * 0.6;
        const wo = spitz ? lerp(0.55, 0.8, W.zahl()) : lerp(0.42, 0.55, W.zahl());
        const Pw = wo + 0.14 + 2 * delta * (k - 1);
        const b = a + Pw;
        const TP = TA + 0.45;
        const sockel = teil(W, { form: "sockel", k: 1, x: (a + b) / 2, w: Pw, h: TP, rolle: "sockel" });
        const top = spitz ? TA + 0.28 : TP + 0.3;
        const s = (a + b) / 2;
        const z0 = a - 0.6;
        const z1 = b + 0.6;
        const fang = delta + 0.15 / (k - 1);
        const cLo = Math.max(z1 + K.U_MIN + 0.1, b + 0.08 + K.U_MIN + fang);
        const cHi = z0 + K.U_MAX - 0.1;
        const c = waehleC(W, z0, cLo, cHi, fang, d);
        const T = teil(W, {
          form: spitz ? pick(W, STACHELN) : "flasche", k, x: (s + (k - 1) * c) / k, w: wo / k, h: top / k,
          stachel: spitz, rolle: spitz ? "stachel" : "flasche",
        });
        return { a, b, TA, TB: TA, z0, z1, c0: c, c1: c, k, delta, dEff: delta, teile: [sockel, T], park: { teil: T, x0: a + 0.07, x1: b - 0.07, y: TP } };
      },
      lampe(W, i, a, TA, d) {
        const k = lerp(1.25, lerp(1.45, 2.0, d), W.zahl());
        const delta = lerp(1.0, 0.42, d) * eng(i) * 0.6;
        const wl = 0.42;
        const Dw = wl * k + 0.5 + 2 * delta * (k - 1);
        const b = a + Dw;
        const TD = TA - 0.45;
        const mulde = teil(W, { form: "kisten", k: 1, x: (a + b) / 2, w: Dw, h: TD, p: W.zahl(), rolle: "mulde" });
        const unterkante = TD + K.KOERPER + 0.13;
        const s = (a + b) / 2;
        const z0 = a - 0.5;
        const z1 = b + 0.5;
        const fang = delta + 0.15 / (k - 1);
        const cLo = Math.max(z1 + K.U_MIN + 0.1, b - 0.08 + K.U_MIN + fang);
        const cHi = z0 + K.U_MAX - 0.1;
        const c = waehleC(W, z0, cLo, cHi, fang, d);
        const T = teil(W, { form: pick(W, HAENGT), k, x: (s + (k - 1) * c) / k, w: wl, h: 0.55, yb: unterkante / k, haengt: true, rolle: "lampe" });
        return { a, b, TA, TB: TA, z0, z1, c0: c, c1: c, k, delta, dEff: delta, teile: [mulde, T], park: { teil: T, x0: a + 0.25, x1: b - 0.25, y: TD } };
      },
      katze(W, i, a, TA, d) {
        const G = lerp(1.4, 2.3, W.zahl());
        const b = a + G;
        const k = lerp(1.35, 1.8, W.zahl());
        const delta = lerp(0.9, 0.5, d) * eng(i) * 0.8;
        const fang = delta + 0.85 / (k - 1);
        const v = (W.zahl() < 0.5 ? -1 : 1) * lerp(0.3, 0.5, W.zahl());
        const rate = (k * v) / (k - 1);
        const ws = G + 2 * K.RAND + 2 * delta * (k - 1);
        const dEff = delta + 0.22 / (k - 1);
        const z0 = a - 0.4;
        const z1 = b + 0.4;
        const t0 = tBei(z0);
        const t1 = tBei(z1);
        const tm = tBei((a + b) / 2);
        const hiC = z0 + K.U_MAX - 0.1 - rate * (t0 - tm);
        const loC = Math.max(z1 + K.U_MIN + 0.1 - rate * (t1 - tm), a + 0.08 + K.U_MIN + fang - rate * (tBei(a + 0.08) - tm));
        const versatz = rate * (t0 - tm);
        const cStart = waehleC(W, z0, loC + versatz, hiC + versatz, fang, d);
        const cm = cStart - versatz;
        const s = (a + b) / 2;
        const T = teil(W, {
          form: "katze", k, x: (s + (k - 1) * cm) / k, w: ws / (0.6 * k), h: TA / k, v, tm,
          seite: Math.sign(v), rolle: "katze",
        });
        return { a, b, TA, TB: TA, z0, z1, c0: cStart, c1: cm + rate * (t1 - tm), cm, tm, rate, k, delta, dEff, teile: [T], boden: { x0: a, x1: b, y: TA } };
      },
    };

    // --- Die Welt ------------------------------------------------------------
    function neueWelt(zahl) {
      return {
        zahl, teile: [], stuecke: [], zonen: [], front: -20, bAlt: -20, hoehe: K.T0,
        kurz: false, zwang: "", letzteArt: "", cEnde: K.U0, xEnde: 0, ref: null, neu: {},
      };
    }

    // Das nächste Stück: aufstellen, im Probelauf prüfen, sonst neu.
    function weiter(W) {
      const i = W.stuecke.length;
      const d = schwer(i);
      const TA = W.hoehe;
      const R = i === 0 ? 0 : W.kurz ? lerp(1.6, 2.2, W.zahl()) : lerp(5.5, 2.4, d) - 0.6 * ueber(i) + W.zahl() * lerp(1.0, 0.6, d);
      const a = i === 0 ? 6.5 : W.bAlt + R;
      const kurz = W.kurz;
      W.kurz = false;
      if (a > W.front) weg(W, W.front, a, TA);
      if (!W.ref) W.ref = neuerLauf(W);
      const art0 = artWaehlen(W, i, TA);
      let st = null;
      for (let versuch = 0; versuch < 6 && !st; versuch += 1) {
        const art = versuch < 5 ? art0 : "frei";
        const mark = W.teile.length;
        let neu;
        if (art === "frei") neu = { a, b: a, TA, TB: TA, teile: [] };
        else if (art === "kaktus" || art === "flasche") neu = BAU.podest(W, i, a, TA, d, art);
        else if (art === "luecke" || art === "fall" || art === "doppel") neu = BAU.luecke(W, i, a, TA, d, art);
        else neu = BAU[art](W, i, a, TA, d, art);
        neu.art = art;
        neu.i = i;
        neu.d = d;
        neu.kurz = kurz;
        // der Boden danach
        neu.landung = teil(W, { form: pick(W, WEG), k: 1, x: neu.b + K.LANDUNG / 2, w: K.LANDUNG, h: neu.TB, p: W.zahl(), rolle: "weg" });
        if (neu.z1 !== undefined) W.zonen.push(neu);
        if (art === "frei" || pruefen(W, neu)) { st = neu; break; }
        W.teile.length = mark;
        if (neu.z1 !== undefined) W.zonen.pop();
      }
      // Was zum ersten Mal kommt, wird angekündigt.
      const sorte = st.art === "fall" ? "luecke" : st.art;
      if (i > 0 && !W.neu[sorte] && sorte !== "luecke" && sorte !== "frei") st.neu = true;
      W.neu[sorte] = true;
      W.stuecke.push(st);
      W.bAlt = st.b;
      W.front = st.b + K.LANDUNG;
      W.hoehe = st.TB;
      W.letzteArt = st.art;
      if (st.art === "doppel") { W.kurz = true; W.zwang = "luecke"; }
      if (st.z1 !== undefined) { W.cEnde = st.c1; W.xEnde = st.z1; }
      // Der Bezugslauf geht bis kurz vor dieses Stück weiter: Das nächste
      // prüft dann auch dieses noch einmal mit.
      const bis = (st.z0 ?? st.a) - 0.3;
      while (W.ref.x < bis && !W.ref.aus) schritt(W.ref, sollL(W, W.ref.x));
      return st;
    }

    // Der Probelauf: mit der Kerze genau auf dem Weg, und ein halbes Spiel
    // daneben (in der Zone des neuen Stücks, sanft hinein).
    function pruefen(W, st) {
      const bis = st.z1 + 0.7;
      const vorher = W.zonen.length > 1 ? W.zonen[W.zonen.length - 2] : null;
      const r0 = Math.max(W.ref.x, vorher ? vorher.z1 : 0, st.z0 - 2.2);
      const r1 = st.z0 - 0.05;
      for (const off of [0, 0.5, -0.5]) {
        const S = { ...W.ref, ev: [] };
        while (S.x < bis && !S.aus) {
          const f = off ? off * st.delta * clamp((S.x - r0) / Math.max(0.05, r1 - r0), 0, 1) : 0;
          schritt(S, sollL(W, S.x) + f);
        }
        if (S.aus) return false;
      }
      return true;
    }

    // So viel Welt, dass bis x + VORAUS alles steht (höchstens max Stücke).
    function bisX(W, x, max = Infinity) {
      let n = 0;
      while (W.front < x + K.VORAUS && n < max) { weiter(W); n += 1; }
    }
    function stueckBei(W, i) {
      while (W.stuecke.length <= i) weiter(W);
      return W.stuecke[i];
    }

    // Wo die Kerze nach dem Weg stehen soll: in einer Zone fest (bei der Katze
    // mitwandernd), dazwischen gleichmässig hinüber.
    function zonenWert(Z, x) {
      return Z.rate ? Z.cm + Z.rate * (tBei(x) - Z.tm) : Z.c0;
    }
    function sollL(W, x) {
      const Z = W.zonen;
      let lo = 0;
      let hi = Z.length - 1;
      let j = -1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1;
        if (Z[m].z0 <= x) { j = m; lo = m + 1; } else hi = m - 1;
      }
      if (j >= 0 && x <= Z[j].z1) return zonenWert(Z[j], x);
      const vx = j >= 0 ? Z[j].z1 : 0;
      const vc = j >= 0 ? Z[j].c1 : K.U0;
      const nach = Z[j + 1];
      if (!nach || x <= vx) return vc;
      return lerp(vc, nach.c0, (x - vx) / Math.max(1e-6, nach.z0 - vx));
    }

    // --- Der Mann ------------------------------------------------------------
    function neuerLauf(W) {
      return { W, t: 0, n: 0, x: 0, L: K.U0, y: K.T0, vy: 0, faellt: false, yStand: K.T0, aus: false, grund: "", ev: [] };
    }

    function schritt(S, ziel) {
      const dt = K.TAKT;
      S.t += dt;
      S.n += 1;
      S.x = xBei(S.t);
      const lo = S.x + K.U_MIN;
      const hi = S.x + K.U_MAX;
      const z = clamp(ziel, lo, hi);
      const m = K.KERZE_V * dt;
      S.L = clamp(S.L + clamp(z - S.L, -m, m), lo, hi);
      bewegen(S);
    }

    // Was unter ihm ist, was vor ihm steht, was über ihm hängt – und was
    // daraus wird.
    function bewegen(S) {
      const W = S.W;
      const x = S.x;
      const L = S.L;
      const t = S.t;
      const y0 = S.y;
      let boden = -Infinity;
      let wand = -Infinity;
      let spitz = -Infinity;
      let decke = Infinity;
      const T = W.teile;
      for (let j = 0; j < T.length; j += 1) {
        const P = T[j];
        if (x < P.r0 || x > P.r1) continue;
        if (P.haengt) {
          const u = unten(P, x - K.LEIB, x + K.LEIB, L, t);
          if (u < decke) decke = u;
          continue;
        }
        const mB = oben(P, x - K.LEIB, x + K.LEIB, L, t);
        if (P.stachel) {
          if (mB > spitz) spitz = mB;
          continue;
        }
        if (mB > wand) wand = mB;
        const mF = oben(P, x - K.FUSS, x + K.FUSS, L, t);
        if (mF <= y0 + K.STUFE && mF > boden) boden = mF;
      }
      if (!S.faellt) {
        if (boden >= S.y - K.STUFE) {
          if (boden - S.y > 0.12) S.ev.push({ art: "stufe", h: boden - S.y });
          S.y = boden;
        } else {
          S.faellt = true;
          S.vy = 0;
          S.yStand = S.y;
        }
      }
      if (S.faellt) {
        S.vy -= K.SCHWERE * K.TAKT;
        S.y += S.vy * K.TAKT;
        if (boden >= S.y) {
          S.ev.push({ art: "landen", h: S.yStand - boden });
          S.y = boden;
          S.faellt = false;
          S.vy = 0;
        } else if (S.y < S.yStand - K.FALL) {
          return aus(S, "licht");
        }
      }
      if (wand > S.y + K.STUFE + 1e-6) return aus(S, "stoss");
      if (spitz > S.y - 0.04) return aus(S, "stachel");
      if (decke < S.y + K.KOERPER) return aus(S, "kopf");
      return null;
    }

    function aus(S, grund) {
      S.aus = true;
      S.grund = grund;
      S.ev.push({ art: "aus", grund });
      return grund;
    }

    // Beim Zuschauen: dahin, wo er damals war.
    function folge(S, L, y, t, faellt) {
      S.t = t;
      S.x = xBei(t);
      S.L = L;
      S.y = y;
      S.faellt = Boolean(faellt);
    }

    // Der Pilot geht den Weg.
    const pilot = (S) => sollL(S.W, S.x);

    return {
      K, FORMEN, xBei, tBei, tempo, neueWelt, neuerLauf, schritt, bisX, weiter, stueckBei, sollL, folge, pilot,
      oben, unten, ortVon, schwer, ueber,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const AUS_MS = 1400;            // so lange sieht man ihn verschwinden, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const GRUENDE = ["", "licht", "stoss", "stachel", "kopf"];
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.schattentheater", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der er verschwand
    dauer: 0,
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    ziel: K.U0,             // wo der Finger die Kerze haben will
    taste: 0,               // ←/→ gehalten: -1, 0, 1
    autopilot: false,
    neuling: false,
    yBild: K.T0,            // seine Höhe im Bild (Stufen weich)
    gang: 0,                // die Schritte (Phase)
    xVorher: 0,
    stueck: 0,              // das nächste Stück, das er noch nicht geschafft hat
    aus: null,
    funken: [],
    staub: [],
    geisterAus: new Map(),
    flacker: 0,
    flackerZiel: 0,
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
  let klKerze = null;
  let klWind = null;
  let klSchritte = null;
  let finger = null;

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
  function ton(id, o = {}, pause = 50) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    if (!klKerze) klKerze = klang()?.kulisse?.("schattentheater.kerze", { laut: 0.2 }) || null;
    if (!klWind) klWind = klang()?.kulisse?.("schattentheater.wind", { laut: 0.06 }) || null;
    if (!klSchritte) klSchritte = klang()?.kulisse?.("schattentheater.schritte", { laut: 0.1 }) || null;
  }

  function kulissenAus() {
    klKerze?.stop();
    klKerze = null;
    klWind?.stop();
    klWind = null;
    klSchritte?.stop();
    klSchritte = null;
  }

  // Die Schritte werden mit ihm schneller und verstummen, wenn er fällt.
  function kulissenStellen() {
    const S = state.S;
    if (!S) return;
    const v = (kern.tempo(S.t) - K.V0) / (K.VMAX - K.V0);
    klSchritte?.laut(state.endet || S.faellt || state.phase === "bereit" ? 0 : 0.08 + 0.1 * clamp(v, 0, 1));
    klKerze?.laut(state.endet ? 0.1 : 0.2);
  }

  // Die Töne für geschaffte Stücke steigen eine Tonleiter hinauf.
  const LEITER = [1, 1.125, 1.25, 1.5, 1.6875];
  const hoeheFuer = (n) => LEITER[n % 5] * (1 + Math.min(3, Math.floor(n / 5)) * 0.08);

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Bild, Zahl
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    S.ev.forEach((e) => {
      if (e.art === "stufe") ton("schattentheater.stufe", { laut: 0.18 + 0.3 * clamp(e.h / K.STUFE, 0, 1) }, 120);
      else if (e.art === "landen" && e.h > 0.2) {
        ton("schattentheater.landen", { laut: 0.5 }, 80);
        staubwolke(S.x, S.y, 6);
      }
    });
    S.ev.length = 0;
    geschafft(S);
    const p = Math.floor(Math.max(0, S.x) * K.METER);
    if (p !== state.punkte) {
      state.punkte = p;
      shell.setCount(p);
    }
  }

  // Geschaffte Stücke: ein Ton, je eins höher. Und was neu ist, klingt an,
  // sobald seine Ankündigung erscheint.
  function geschafft(S) {
    const W = S.W;
    const neu = W.stuecke.find((st) => st.neu && !st.angesagt && st.a < S.x + 8);
    if (neu && !S.aus) {
      neu.angesagt = true;
      ton("schattentheater.neu", { laut: 0.35 }, 0);
    }
    while (state.stueck < W.stuecke.length && S.x > W.stuecke[state.stueck].b + 0.35) {
      const st = W.stuecke[state.stueck];
      state.stueck += 1;
      if (st.art !== "frei" && !S.aus) ton("schattentheater.strecke", { laut: 0.32, hoehe: hoeheFuer(state.stueck - 1) }, 0);
    }
  }

  function funke(x, y, vx, vy, leben, art) {
    if (state.funken.length > 160) state.funken.shift();
    state.funken.push({ x, y, vx, vy, t0: state.zeit, leben, art });
  }

  function staubwolke(x, y, n) {
    if (ruhig()) return;
    for (let i = 0; i < n; i += 1) {
      const r = Math.random() < 0.5 ? -1 : 1;
      funke(x + r * 0.1, y + 0.02, r * (0.3 + Math.random() * 0.5), 0.1 + Math.random() * 0.3, 0.4 + Math.random() * 0.3, 0);
    }
  }

  // Er fällt ins Licht, stösst an, tritt in die Stacheln oder stösst den
  // Kopf: Er verschwindet, und die Runde ist vorbei.
  function erloeschen(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    const code = Math.max(1, GRUENDE.indexOf(S.grund));
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(S.L * 100), b: Math.round(S.y * 100), c: 2 + 4 * code });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.t;
    state.grund = S.grund || "licht";
    state.aus = { t0: state.zeit, x: S.x, y: state.yBild, grund: state.grund, vy: S.vy };
    const n = ruhig() ? 6 : 26;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const v = 0.3 + Math.random() * 1.1;
      funke(S.x, state.yBild + 0.5, Math.cos(a) * v, Math.sin(a) * v, 0.5 + Math.random() * 0.8, state.grund === "licht" ? 2 : 1);
    }
    if (state.grund === "licht") ton("schattentheater.licht", { laut: 0.8 }, 0);
    else if (state.grund === "stoss") ton("schattentheater.stoss", { laut: 0.9 }, 0);
    else if (state.grund === "stachel") ton("schattentheater.stich", { laut: 0.9 }, 0);
    else ton("schattentheater.kopf", { laut: 0.8 }, 0);
    kids()?.vibrate?.([30, 40, 70]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, AUS_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      if (state.autopilot) state.ziel = kern.pilot(S);
      else state.ziel += state.taste * K.TASTE_V * K.TAKT;
      kern.schritt(S, state.ziel);
      state.ziel = clamp(state.ziel, S.x + K.U_MIN, S.x + K.U_MAX);
      ereignisse(S);
    }
    if (S.aus) {
      state.rest = 0;
      erloeschen();
    }
    kern.bisX(S.W, S.x, 1);
  }

  function nebenbei(dt) {
    const S = state.S;
    // Seine Höhe im Bild: Stufen weich, Fallen genau.
    if (S.faellt || state.phase === "zuschauen") state.yBild = S.faellt ? S.y : lerp(state.yBild, S.y, clamp(dt * 22, 0, 1));
    else state.yBild = lerp(state.yBild, S.y, clamp(dt * 22, 0, 1));
    if (Math.abs(state.yBild - S.y) < 0.002) state.yBild = S.y;
    const dx = S.x - state.xVorher;
    state.xVorher = S.x;
    if (!state.endet) state.gang += dx * 5.6;
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      if (state.zeit - f.t0 > f.leben) { state.funken.splice(i, 1); continue; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.exp(-dt * 2.5);
      f.vy = f.vy * Math.exp(-dt * 2.5) + (f.art === 2 ? 0.6 : -1.2) * dt;
    }
    // Das Flackern der Kerze: ein unruhiger Wert, der langsam wandert.
    if (Math.random() < dt * 9) state.flackerZiel = (Math.random() - 0.5) * (ruhig() ? 0.3 : 1);
    state.flacker = lerp(state.flacker, state.flackerZiel, clamp(dt * 14, 0, 1));
    staubTakt(dt);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Während er verschwindet, läuft die Uhr weiter: So sieht man es beim
    // Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.t += dt;
    else if (state.phase === "bereit") state.S.L = clamp(state.ziel, K.U_MIN, K.U_MAX);
    nebenbei(dt);
    kulissenStellen();
    if (state.phase === "spiel" && !state.endet) {
      const S = state.S;
      gegner?.takt(state.punkte, { a: Math.round(S.L * 100), b: Math.round(S.y * 100), c: S.faellt ? 1 : 0 });
    }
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
  // Hochkant bestimmt die Breite den Massstab (gut sieben Einheiten), und
  // darüber bleibt Platz für das Dach mit dem Fenster; quer bestimmt die
  // Höhe den Massstab, und man sieht weit voraus.
  const TUCH_OBEN = 6.2;           // da hängt das Tuch an der Leine
  const TISCH = 1.65;              // so viel Tisch ist unten zu sehen
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, E: 50, basis: 0, anteil: 0.28, cam: 0, kachel: 0 };
  const sx = (X) => (X - view.cam) * view.E;
  const sy = (Y) => view.basis - Y * view.E;

  function buildPlatz() {
    const platz = shell.el("div", "sth-platz");
    feld = shell.el("div", "sth-feld");
    canvas = document.createElement("canvas");
    canvas.className = "sth-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let kachel = null;
  let sprites = null;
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
    view.W = Math.round(cssW * dpr);
    view.H = Math.round(cssH * dpr);
    const hoch = cssH - frei;
    const hochkant = cssH >= cssW * 1.1;
    // Was zu sehen sein muss: der Tisch, das Tuch bis zur Leine und ein
    // wenig darüber.
    const noetig = TISCH + TUCH_OBEN + 0.5;
    let E = hochkant ? cssW / 7.6 : hoch / noetig;
    E = Math.min(E, hoch / (TISCH + TUCH_OBEN));
    view.E = E * dpr;
    view.basis = (cssH - TISCH * E) * dpr;
    view.anteil = hochkant ? 0.28 : 0.3;
    view.hochkant = hochkant;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    kachel = null;
    sprites = null;
    state.staub.length = 0;
  }

  // ---------------------------------------------------------------------------
  // Bild: vorgemalt
  // ---------------------------------------------------------------------------
  const TUCH = [236, 214, 172];        // das Leintuch im Kerzenlicht
  const SCHATTEN = "rgba(34, 21, 15, 0.95)";
  const MANN = "#0a0605";
  const GLUT = [255, 176, 92];
  const MOND = [168, 196, 255];
  const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
  const KACHEL_E = 12;                 // so breit (Einheiten) ist ein Stück Hintergrund

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Ein Stück Hintergrund, das sich wiederholt: oben das Dach, dann das Tuch
  // mit seinen Falten, unten die Tischkante – im vollen Licht gemalt; das
  // Dunkel kommt erst beim Zeichnen.
  function kachelMalen() {
    const E = view.E;
    const P = Math.max(Math.round(KACHEL_E * E), 64);
    view.kachel = P;
    const c = leinwand(P, view.H);
    const k = c.getContext("2d");
    const yTuch = sy(TUCH_OBEN);
    const yTisch = sy(0);
    // Das Dach: dunkle Bretter, Sparren schräg.
    const dach = k.createLinearGradient(0, 0, 0, Math.max(1, yTuch));
    dach.addColorStop(0, "#120c0a");
    dach.addColorStop(1, "#2a1c15");
    k.fillStyle = dach;
    k.fillRect(0, 0, P, yTuch + 2);
    k.strokeStyle = "rgba(0, 0, 0, 0.35)";
    k.lineWidth = Math.max(1, E * 0.02);
    for (let y = yTuch - E * 0.45; y > -E; y -= E * 0.45) {
      k.beginPath();
      k.moveTo(0, y);
      k.lineTo(P, y);
      k.stroke();
    }
    const sparren = 3;
    for (let j = 0; j < sparren; j += 1) {
      const x = ((j + 0.5) * P) / sparren;
      k.fillStyle = "#1b120e";
      k.beginPath();
      k.moveTo(x - E * 0.16, yTuch);
      k.lineTo(x + E * 0.16, yTuch);
      k.lineTo(x + E * 0.16 - yTuch * 0.18, 0);
      k.lineTo(x - E * 0.16 - yTuch * 0.18, 0);
      k.closePath();
      k.fill();
      k.fillStyle = "rgba(255, 210, 150, 0.06)";
      k.fillRect(x - E * 0.16, yTuch - E * 0.05, E * 0.32, E * 0.05);
    }
    // Der Balken, an dem die Leine hängt.
    k.fillStyle = "#24170f";
    k.fillRect(0, yTuch - E * 0.32, P, E * 0.22);
    k.fillStyle = "rgba(255, 200, 140, 0.08)";
    k.fillRect(0, yTuch - E * 0.12, P, E * 0.02);
    // Das Tuch: Falten als weiche senkrechte Bänder – je eine ganze Zahl Wellen
    // über die Kachel, damit die Kanten passen.
    const tuchH = yTisch - yTuch;
    k.fillStyle = rgba(TUCH, 1);
    k.fillRect(0, yTuch, P, tuchH + 2);
    const band = leinwand(P, 1);
    const bk = band.getContext("2d");
    const img = bk.createImageData(P, 1);
    for (let x = 0; x < P; x += 1) {
      const u = (x / P) * TAU;
      const f = Math.sin(u * 5 + 0.7) * 0.5 + Math.sin(u * 11 + 2.1) * 0.3 + Math.sin(u * 23 + 0.4) * 0.15 + Math.sin(u * 3 + 1.3) * 0.35;
      const hell = f > 0 ? 0 : 1;
      const a = Math.min(0.22, Math.abs(f) * 0.13);
      img.data[x * 4] = hell ? 70 : 255;
      img.data[x * 4 + 1] = hell ? 42 : 246;
      img.data[x * 4 + 2] = hell ? 24 : 228;
      img.data[x * 4 + 3] = Math.round(a * 255);
    }
    bk.putImageData(img, 0, 0);
    k.drawImage(band, 0, yTuch, P, tuchH);
    // Oben, wo es an den Klammern hängt, kleine Zugfalten.
    k.strokeStyle = "rgba(90, 60, 35, 0.18)";
    k.lineWidth = Math.max(1, E * 0.025);
    const klammern = 4;
    for (let j = 0; j < klammern; j += 1) {
      const x = ((j + 0.5) * P) / klammern;
      for (const r of [-1, 1]) {
        k.beginPath();
        k.moveTo(x + r * E * 0.05, yTuch + E * 0.05);
        k.quadraticCurveTo(x + r * E * 0.35, yTuch + E * 0.5, x + r * E * 0.55, yTuch + E * 1.1);
        k.stroke();
      }
    }
    // Ein paar Flecken und das Gewebe.
    for (let j = 0; j < 7; j += 1) {
      const x = ((j * 0.37 + 0.11) % 1) * P;
      const y = yTuch + ((j * 0.53 + 0.2) % 1) * tuchH;
      const r = E * (0.3 + ((j * 0.71) % 1) * 0.6);
      const f = k.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, "rgba(150, 110, 60, 0.07)");
      f.addColorStop(1, "rgba(150, 110, 60, 0)");
      k.fillStyle = f;
      k.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Der Saum oben, die Leine und die Klammern.
    k.fillStyle = "rgba(120, 90, 55, 0.35)";
    k.fillRect(0, yTuch, P, Math.max(1, E * 0.05));
    k.strokeStyle = "#3a2a1c";
    k.lineWidth = Math.max(1, E * 0.03);
    k.beginPath();
    k.moveTo(0, yTuch - E * 0.02);
    k.lineTo(P, yTuch - E * 0.02);
    k.stroke();
    for (let j = 0; j < klammern; j += 1) {
      const x = ((j + 0.5) * P) / klammern;
      k.fillStyle = "#5a4330";
      k.fillRect(x - E * 0.04, yTuch - E * 0.12, E * 0.08, E * 0.24);
      k.fillStyle = "rgba(255, 220, 170, 0.15)";
      k.fillRect(x - E * 0.04, yTuch - E * 0.12, E * 0.02, E * 0.24);
    }
    // Der Tisch: die Platte, die Vorderkante, darunter Dunkel.
    const platte = k.createLinearGradient(0, yTisch, 0, view.H);
    platte.addColorStop(0, "#4a2f1e");
    platte.addColorStop(0.08, "#3a2416");
    platte.addColorStop(0.62, "#2a190f");
    platte.addColorStop(0.64, "#5a3a24");
    platte.addColorStop(0.68, "#2b1a10");
    platte.addColorStop(1, "#100a07");
    k.fillStyle = platte;
    k.fillRect(0, yTisch, P, view.H - yTisch);
    k.strokeStyle = "rgba(0, 0, 0, 0.25)";
    k.lineWidth = 1;
    for (let j = 0; j < 9; j += 1) {
      const y = yTisch + (view.H - yTisch) * 0.62 * ((j + 0.5) / 9);
      k.beginPath();
      k.moveTo(0, y);
      for (let x = 0; x <= P; x += E * 0.5) k.lineTo(x, y + Math.sin((x / P) * TAU * (j + 2) + j) * E * 0.03);
      k.stroke();
    }
    return c;
  }

  function schein(farbe, r, kern0 = 0.1, alpha = 1) {
    const d = Math.max(4, Math.ceil(r * 2));
    const c = leinwand(d, d);
    const k = c.getContext("2d");
    const v = k.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    v.addColorStop(0, rgba(farbe, alpha));
    v.addColorStop(kern0, rgba(farbe, alpha * 0.55));
    v.addColorStop(0.45, rgba(farbe, alpha * 0.16));
    v.addColorStop(1, rgba(farbe, 0));
    k.fillStyle = v;
    k.fillRect(0, 0, d, d);
    return c;
  }

  // Das Dachfenster mit dem Mond, und der kalte Strahl, der von dort schräg
  // aufs Tuch fällt.
  function fensterMalen() {
    const E = view.E;
    const w = E * 1.5;
    const h = E * 1.15;
    const c = leinwand(w + E * 0.4, h + E * 0.4);
    const k = c.getContext("2d");
    const o = E * 0.2;
    k.fillStyle = "#0d1426";
    k.fillRect(o, o, w, h);
    const himmel = k.createLinearGradient(0, o, 0, o + h);
    himmel.addColorStop(0, "#1b2a4a");
    himmel.addColorStop(1, "#0c1222");
    k.fillStyle = himmel;
    k.fillRect(o, o, w, h);
    for (let j = 0; j < 9; j += 1) {
      k.fillStyle = `rgba(230, 236, 255, ${0.4 + ((j * 0.37) % 1) * 0.5})`;
      k.fillRect(o + ((j * 0.61 + 0.07) % 1) * w, o + ((j * 0.43 + 0.13) % 1) * h * 0.8, Math.max(1, E * 0.02), Math.max(1, E * 0.02));
    }
    const mx = o + w * 0.66;
    const my = o + h * 0.34;
    const mr = E * 0.22;
    const hof = k.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3);
    hof.addColorStop(0, "rgba(200, 220, 255, 0.35)");
    hof.addColorStop(1, "rgba(200, 220, 255, 0)");
    k.fillStyle = hof;
    k.fillRect(o, o, w, h);
    k.fillStyle = "#eef2ff";
    k.beginPath();
    k.arc(mx, my, mr, 0, TAU);
    k.fill();
    k.fillStyle = "rgba(170, 185, 220, 0.5)";
    k.beginPath();
    k.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, TAU);
    k.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.15, 0, TAU);
    k.fill();
    // Der Rahmen mit dem Kreuz.
    k.strokeStyle = "#2b1d14";
    k.lineWidth = E * 0.12;
    k.strokeRect(o, o, w, h);
    k.lineWidth = E * 0.07;
    k.beginPath();
    k.moveTo(o + w / 2, o);
    k.lineTo(o + w / 2, o + h);
    k.moveTo(o, o + h / 2);
    k.lineTo(o + w, o + h / 2);
    k.stroke();
    return c;
  }

  function strahlMalen() {
    const E = view.E;
    const lang = E * 7.5;
    const breit = E * 1.4;
    const c = leinwand(lang * 0.6 + breit * 2, lang);
    const k = c.getContext("2d");
    const v = k.createLinearGradient(0, 0, 0, lang);
    v.addColorStop(0, rgba(MOND, 0.16));
    v.addColorStop(0.6, rgba(MOND, 0.07));
    v.addColorStop(1, rgba(MOND, 0));
    k.fillStyle = v;
    k.beginPath();
    k.moveTo(breit * 0.2, 0);
    k.lineTo(breit * 1.2, 0);
    k.lineTo(breit * 1.9 + lang * 0.55, lang);
    k.lineTo(breit * 0.3 + lang * 0.55, lang);
    k.closePath();
    k.fill();
    return c;
  }

  function spritesMalen() {
    const E = view.E;
    return {
      glut: schein(GLUT, E * 4.2, 0.08, 0.5),
      flamme: schein([255, 214, 140], E * 0.7, 0.18, 0.9),
      klein: schein([255, 226, 170], E * 0.35, 0.2, 1),
      mondHof: schein(MOND, E * 1.4, 0.2, 0.35),
      fenster: fensterMalen(),
      strahl: strahlMalen(),
    };
  }

  // ---------------------------------------------------------------------------
  // Staub im Licht
  // ---------------------------------------------------------------------------
  function staubTakt(dt) {
    const S = state.S;
    if (!S || ruhig()) return;
    const n = 34;
    while (state.staub.length < n) {
      state.staub.push({ x: S.L + (Math.random() - 0.5) * 9, y: Math.random() * 5.5, vx: (Math.random() - 0.5) * 0.12, vy: 0.04 + Math.random() * 0.1, ph: Math.random() * TAU, r: 0.5 + Math.random() });
    }
    state.staub.forEach((s) => {
      s.ph += dt * 1.3;
      s.x += (s.vx + Math.sin(s.ph) * 0.05) * dt;
      s.y += s.vy * dt;
      if (s.y > 5.8 || Math.abs(s.x - S.L) > 5.5) {
        s.x = S.L + (Math.random() - 0.5) * 8;
        s.y = Math.random() * 1.5;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Bild: jedes Mal
  // ---------------------------------------------------------------------------
  // Der Schatten eines Dings bei der Kerze L: jeder Punkt (x, y) wird zu
  // (L + (x − L)·k, y·k).
  function schattenPfad(T, L, t, mitPhase) {
    const k = T.k;
    const xo = kern.ortVon(T, t);
    let polys = T.polys;
    if (mitPhase && T.form === "katze") {
      polys = kern.FORMEN.katze(T.w, T.h, T.p, state.zeit * 7);
      if (T.seite < 0) polys = polys.map((P) => P.map(([x, y]) => [-x, y]).reverse());
    }
    polys.forEach((P) => {
      for (let j = 0; j < P.length; j += 1) {
        const X = L + (xo + P[j][0] - L) * k;
        const px = sx(X);
        const py = sy(P[j][1] * k);
        if (j === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    });
  }

  // Welche Dinge ihren Schatten gerade ins Bild werfen.
  function sichtbar(W, L, t) {
    const links = view.cam - 1;
    const rechts = view.cam + view.W / view.E + 1;
    return W.teile.filter((T) => {
      const xo = kern.ortVon(T, t);
      const l = L + (xo - T.w / 2 - L) * T.k;
      const r = L + (xo + T.w / 2 - L) * T.k;
      return r > links && l < rechts;
    });
  }

  function zeichneSchatten(liste, L, t) {
    const E = view.E;
    // Leichtes Zittern: Die Flamme flackert (nur im Bild).
    const Lb = L + state.flacker * 0.025;
    // Erst der weiche Rand (je näher an der Kerze, desto breiter), dann der
    // Kern – alles in einem Pfad, damit Überlappungen nicht dunkler werden.
    g.lineJoin = "round";
    const stufen = [[1.0001, 1.35, 0.03], [1.35, 1.75, 0.065], [1.75, 9, 0.1]];
    stufen.forEach(([k0, k1, rand]) => {
      const teile = liste.filter((T) => T.k > k0 && T.k <= k1);
      if (!teile.length) return;
      g.beginPath();
      teile.forEach((T) => schattenPfad(T, Lb, t, true));
      g.strokeStyle = "rgba(34, 21, 15, 0.22)";
      g.lineWidth = rand * E * 2;
      g.stroke();
      g.lineWidth = rand * E;
      g.strokeStyle = "rgba(34, 21, 15, 0.35)";
      g.stroke();
    });
    g.beginPath();
    liste.forEach((T) => schattenPfad(T, Lb, t, true));
    g.fillStyle = SCHATTEN;
    g.fill();
    // Die Schnüre der Laternen: dünn bis hinauf.
    liste.forEach((T) => {
      if (!T.haengt) return;
      const xo = kern.ortVon(T, t);
      const X = Lb + (xo - Lb) * T.k;
      const top = (T.yb + T.h) * T.k;
      g.strokeStyle = "rgba(34, 21, 15, 0.7)";
      g.lineWidth = Math.max(1, E * 0.02 * T.k);
      g.beginPath();
      g.moveTo(sx(X), sy(top - 0.02));
      g.lineTo(sx(X), sy(TUCH_OBEN));
      g.stroke();
    });
  }

  // Wo gleich der Boden fehlt (Pünktchen auf Höhe des Wegs), und welches
  // Ding noch falsch steht (warm umrandet).
  function zeichneHinweise(W, S, L, t) {
    const E = view.E;
    const puls = 0.55 + 0.35 * Math.sin(state.zeit * 6);
    for (let i = Math.max(0, state.stueck - 1); i < W.stuecke.length; i += 1) {
      const st = W.stuecke[i];
      if (st.a > S.x + 7.5) break;
      if (st.b < S.x - 0.2 || st.art === "frei") continue;
      if (st.boden) {
        const B = st.boden;
        for (let X = B.x0 + 0.06; X < B.x1; X += 0.16) {
          let h = -Infinity;
          W.teile.forEach((T) => {
            if (T.haengt || T.stachel || X < T.r0 - 1 || X > T.r1 + 1) return;
            const m = kern.oben(T, X - 0.03, X + 0.03, L, t);
            if (m > h) h = m;
          });
          if (h > B.y - 0.25) continue;
          g.globalAlpha = puls * 0.9;
          g.fillStyle = "#fff6e0";
          g.beginPath();
          g.arc(sx(X), sy(B.y), Math.max(1.2, E * 0.035), 0, TAU);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      if (st.park) {
        const P = st.park;
        const T = P.teil;
        const xo = kern.ortVon(T, t);
        const l = L + (xo - T.w / 2 - L) * T.k;
        const r = L + (xo + T.w / 2 - L) * T.k;
        if (l >= P.x0 && r <= P.x1) continue;
        g.beginPath();
        schattenPfad(T, L, t, false);
        g.strokeStyle = `rgba(255, 120, 60, ${0.55 * puls})`;
        g.lineWidth = Math.max(1.5, E * 0.035);
        g.stroke();
        g.globalAlpha = puls * 0.8;
        g.fillStyle = "#fff6e0";
        for (let X = P.x0 + 0.05; X < P.x1; X += 0.16) {
          g.beginPath();
          g.arc(sx(X), sy(P.y + (T.haengt ? 0 : 0.02)), Math.max(1.2, E * 0.03), 0, TAU);
          g.fill();
        }
        g.globalAlpha = 1;
      }
    }
  }

  // Neues wird angekündigt: oben auf dem Tuch, über dem Stück.
  const NEU_TEXT = {
    stufe: ["Zu hoch für ihn", "Schieb ihm einen Schatten als Tritt hin."],
    kaktus: ["Stacheln!", "Stell die Stacheln auf den Sockel – dort liegen sie unter dem Weg."],
    lampe: ["Kopf einziehen", "Häng die Laterne über die Mulde."],
    doppel: ["Zwei Lücken", "Dazwischen schnell umstellen."],
    flasche: ["Eine Flasche im Weg", "Auf dem Sockel kommt er darüber."],
    katze: ["Die Katze schleicht", "Halt ihren Rücken unter der Lücke – die Kerze muss mit."],
  };
  function zeichneNeu(W, S) {
    const st = W.stuecke.find((s) => s.neu && s.a < S.x + 9 && s.b > S.x - 0.5);
    if (!st) return;
    const text = NEU_TEXT[st.art];
    if (!text) return;
    const E = view.E;
    const nah = clamp((S.x + 9 - st.a) / 2, 0, 1) * clamp((st.b + 0.5 - S.x) / 1.5, 0, 1);
    const gross = `italic 700 ${Math.round(E * 0.36)}px Georgia, "Times New Roman", serif`;
    const klein = `italic ${Math.round(E * 0.25)}px Georgia, "Times New Roman", serif`;
    // Auf dem schmalen Handy bricht die Zeile um, statt aus dem Bild zu laufen.
    g.font = klein;
    const zeilen = umbrechen(text[1], view.W * 0.88);
    const breit = Math.max(...zeilen.map((z) => g.measureText(z).width));
    g.font = gross;
    const halb = Math.max(breit, g.measureText(text[0]).width) / 2 + view.W * 0.04;
    const X = halb * 2 >= view.W ? view.W / 2 : clamp(sx((st.a + st.b) / 2), Math.max(view.W * 0.3, halb), Math.min(view.W * 0.75, view.W - halb));
    const Y = sy(TUCH_OBEN - 0.75);
    g.globalAlpha = nah;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(40, 24, 14, 0.9)";
    g.fillText(text[0], X, Y);
    g.font = klein;
    zeilen.forEach((z, i) => g.fillText(z, X, Y + E * (0.42 + 0.32 * i)));
    g.globalAlpha = 1;
  }
  function umbrechen(text, maxB) {
    const zeilen = [];
    let z = "";
    text.split(" ").forEach((w) => {
      const neu = z ? `${z} ${w}` : w;
      if (z && g.measureText(neu).width > maxB) {
        zeilen.push(z);
        z = w;
      } else z = neu;
    });
    if (z) zeilen.push(z);
    return zeilen;
  }

  // Der Schattenmann: Hut, Mantel, ein Stock über der Schulter mit dem
  // Bündel. Füsse bei (px, py), y nach oben, Grösse E.
  function zeichneMann(px, py, E, gang, farbe, alpha = 1, kipp = 0, mitHut = true) {
    if (alpha <= 0.01) return;
    g.save();
    g.globalAlpha = alpha;
    g.translate(px, py);
    g.rotate(kipp);
    g.scale(E, -E);
    g.fillStyle = farbe;
    g.strokeStyle = farbe;
    g.lineCap = "round";
    g.lineJoin = "round";
    // Beine
    const bein = (ph) => {
      const a = Math.sin(ph) * 0.5;
      const knie = Math.max(0, Math.sin(ph + 1.2)) * 0.55;
      const kx = Math.sin(a) * 0.21;
      const ky = 0.42 - Math.cos(a) * 0.21;
      const fx = kx + Math.sin(a - knie) * 0.2;
      const fy = Math.max(0.02, ky - Math.cos(a - knie) * 0.2);
      g.lineWidth = 0.075;
      g.beginPath();
      g.moveTo(0, 0.42);
      g.lineTo(kx, ky);
      g.lineTo(fx, fy);
      g.stroke();
      g.lineWidth = 0.06;
      g.beginPath();
      g.moveTo(fx - 0.02, fy);
      g.lineTo(fx + 0.08, fy);
      g.stroke();
    };
    bein(gang);
    bein(gang + Math.PI);
    // Mantel
    const flatter = Math.sin(gang * 2) * 0.015;
    g.beginPath();
    g.moveTo(-0.13 - flatter, 0.36);
    g.lineTo(0.12, 0.38);
    g.lineTo(0.11, 0.55);
    g.lineTo(0.09, 0.74);
    g.quadraticCurveTo(0.01, 0.8, -0.07, 0.75);
    g.lineTo(-0.11, 0.56);
    g.closePath();
    g.fill();
    // Kopf und Nase
    g.beginPath();
    g.arc(0.03, 0.83, 0.075, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(0.09, 0.85);
    g.lineTo(0.135, 0.815);
    g.lineTo(0.09, 0.8);
    g.fill();
    // Hut
    if (mitHut) zeichneHut(0, 0);
    // Arm und Stock mit dem Bündel
    g.lineWidth = 0.055;
    g.beginPath();
    g.moveTo(0.02, 0.71);
    g.lineTo(0.1, 0.62);
    g.lineTo(0.13, 0.66);
    g.stroke();
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(0.17, 0.6);
    g.lineTo(-0.3, 0.93);
    g.stroke();
    const pendel = Math.sin(gang) * 0.02;
    g.beginPath();
    g.ellipse(-0.3 + pendel, 0.86, 0.085, 0.075, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(-0.33 + pendel, 0.92);
    g.lineTo(-0.28, 0.96);
    g.lineTo(-0.36, 0.97);
    g.fill();
    g.restore();
  }
  function zeichneHut(dx, dy) {
    g.beginPath();
    g.rect(-0.085 + dx, 0.885 + dy, 0.22, 0.03);
    g.moveTo(-0.045 + dx, 0.91 + dy);
    g.lineTo(0.095 + dx, 0.91 + dy);
    g.lineTo(0.085 + dx, 1.01 + dy);
    g.lineTo(-0.04 + dx, 1.01 + dy);
    g.closePath();
    g.fill();
  }

  function zeichneFigur(S) {
    const E = view.E;
    const px = sx(S.x);
    if (!state.aus) {
      zeichneMann(px, sy(state.yBild), E, state.phase === "bereit" ? Math.sin(state.zeit * 1.5) * 0.15 : state.gang, MANN);
      return;
    }
    // Wie er verschwindet.
    const a = state.aus;
    const k = (state.zeit - a.t0);
    if (a.grund === "licht") {
      const y = a.y - 0.5 * K.SCHWERE * 0.35 * k * k + (a.vy || 0) * k;
      zeichneMann(px, sy(y), E, state.gang, MANN, clamp(1 - k / 0.9, 0, 1));
      return;
    }
    const kipp = -clamp(k / 0.45, 0, 1) * 1.35;
    const sinkt = clamp((k - 0.35) / 0.8, 0, 1) * 0.9;
    const alpha = clamp(1 - (k - 0.7) / 0.6, 0, 1);
    const ruck = a.grund === "stachel" ? Math.sin(clamp(k / 0.25, 0, 1) * Math.PI) * 0.25 : 0;
    zeichneMann(px - (a.grund === "stoss" ? clamp(k / 0.3, 0, 1) * E * 0.08 : 0), sy(a.y - sinkt + ruck), E, state.gang, MANN, alpha, kipp, a.grund !== "kopf");
    if (a.grund === "kopf") {
      // Der Hut fliegt.
      g.save();
      g.translate(px - k * E * 0.6, sy(a.y + 0.3 + k * 0.9 - k * k * 1.6));
      g.rotate(-k * 5);
      g.scale(E, -E);
      g.globalAlpha = clamp(1 - (k - 0.8) / 0.5, 0, 1);
      g.fillStyle = MANN;
      zeichneHut(-0.02, -0.95);
      g.restore();
    }
  }

  function zeichneFunken() {
    const E = view.E;
    state.funken.forEach((f) => {
      const k = (state.zeit - f.t0) / f.leben;
      if (k < 0 || k > 1) return;
      const a = 1 - k;
      if (f.art === 0) {
        g.fillStyle = `rgba(34, 21, 15, ${0.5 * a})`;
        g.beginPath();
        g.arc(sx(f.x), sy(f.y), Math.max(1, E * 0.03 * (1 + k)), 0, TAU);
        g.fill();
      } else {
        g.globalAlpha = a * (f.art === 2 ? 0.9 : 0.6);
        const d = sprites.klein.width * (f.art === 2 ? 0.5 : 0.35) * (1 - k * 0.5);
        g.drawImage(sprites.klein, sx(f.x) - d / 2, sy(f.y) - d / 2, d, d);
        g.globalAlpha = 1;
      }
    });
  }

  // Die Dinge auf dem Tisch: dunkle Umrisse, je näher an der Kerze, desto
  // weiter vorn und grösser, mit einem warmen Rand zur Flamme hin.
  function tiefe(k) {
    const f = 1 - 1 / k;
    return { y: -0.2 - f * 1.25, m: 0.42 + 0.55 * f };
  }

  function zeichneDinge(liste, L, t) {
    const E = view.E;
    const vorn = liste.filter((T) => T.k > 1.001).sort((a, b) => a.k - b.k);
    vorn.forEach((T) => {
      const xo = kern.ortVon(T, t);
      const { y: yb, m } = tiefe(T.k);
      let polys = T.polys;
      if (T.form === "katze") {
        polys = kern.FORMEN.katze(T.w, T.h, T.p, state.zeit * 7);
        if (T.seite < 0) polys = polys.map((P) => P.map(([x, y]) => [-x, y]).reverse());
      }
      // Hängendes hängt vorn ein Stück über dem Tisch.
      const hy = (py) => (T.haengt ? yb + 0.75 + (py - T.yb) * m : yb + py * m);
      g.beginPath();
      polys.forEach((P) => {
        P.forEach(([px, py], j) => {
          const X = sx(xo + px * m);
          const Y = sy(hy(py));
          if (j === 0) g.moveTo(X, Y);
          else g.lineTo(X, Y);
        });
        g.closePath();
      });
      g.fillStyle = "#140c08";
      g.fill();
      const nah = clamp(1 - Math.abs(xo - L) / 6, 0, 1);
      if (nah > 0.05) {
        g.strokeStyle = `rgba(255, 186, 110, ${0.35 * nah})`;
        g.lineWidth = Math.max(1, E * 0.018);
        g.stroke();
      }
      if (T.haengt) {
        // die Schnur nach oben, und in der Laterne ein kleines Licht
        const X = sx(xo);
        const top = sy(hy(T.yb + T.h));
        g.strokeStyle = "rgba(20, 12, 8, 0.8)";
        g.lineWidth = Math.max(1, E * 0.015);
        g.beginPath();
        g.moveTo(X, top);
        g.lineTo(X, 0);
        g.stroke();
      }
    });
  }

  // Die Kerze: Messingschale, Wachs, Docht, Flamme.
  function zeichneKerze(L, alpha = 1, farbe = null) {
    const E = view.E;
    const { y: yb, m } = tiefe(9);
    const X = sx(L);
    const Y = sy(yb);
    const s = E * m;
    g.save();
    g.globalAlpha = alpha;
    if (!farbe) {
      g.fillStyle = "#6a4a22";
      g.beginPath();
      g.ellipse(X, Y, s * 0.3, s * 0.06, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#b8863a";
      g.beginPath();
      g.ellipse(X, Y - s * 0.03, s * 0.26, s * 0.05, 0, 0, TAU);
      g.fill();
      const wachs = g.createLinearGradient(X - s * 0.09, 0, X + s * 0.09, 0);
      wachs.addColorStop(0, "#f6e6c2");
      wachs.addColorStop(0.5, "#fff7e2");
      wachs.addColorStop(1, "#d8c49a");
      g.fillStyle = wachs;
      g.fillRect(X - s * 0.09, Y - s * 0.5, s * 0.18, s * 0.47);
      g.fillStyle = "#fffaf0";
      g.beginPath();
      g.ellipse(X, Y - s * 0.5, s * 0.09, s * 0.025, 0, 0, TAU);
      g.fill();
      g.strokeStyle = "#2a1a10";
      g.lineWidth = Math.max(1, s * 0.015);
      g.beginPath();
      g.moveTo(X, Y - s * 0.5);
      g.lineTo(X + state.flacker * s * 0.01, Y - s * 0.56);
      g.stroke();
    }
    // Die Flamme
    const fy = Y - s * 0.58;
    const fl = state.flacker;
    const fh = s * (0.24 + fl * 0.03);
    const fw = s * 0.07;
    const glut = sprites.flamme;
    const d = glut.width * (0.8 + fl * 0.06) * (farbe ? 0.5 : 1);
    g.globalCompositeOperation = "lighter";
    g.drawImage(glut, X - d / 2, fy - fh * 0.4 - d / 2, d, d);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = farbe || "#ffcf73";
    g.beginPath();
    g.moveTo(X + fl * fw * 0.6, fy - fh);
    g.quadraticCurveTo(X + fw * 1.2, fy - fh * 0.25, X, fy + fh * 0.05);
    g.quadraticCurveTo(X - fw * 1.2, fy - fh * 0.25, X + fl * fw * 0.6, fy - fh);
    g.fill();
    if (!farbe) {
      g.fillStyle = "#fffbe8";
      g.beginPath();
      g.ellipse(X, fy - fh * 0.25, fw * 0.4, fh * 0.28, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    return { x: X, y: fy - fh * 0.3 };
  }

  // Das Dunkel: Je weiter weg von der Flamme, desto dunkler – und es atmet
  // mit dem Flackern.
  function zeichneDunkel(fx, fy) {
    const E = view.E;
    const r = E * (10.5 + state.flacker * 0.35);
    const v = g.createRadialGradient(fx, fy, E * 1.2, fx, fy, r);
    v.addColorStop(0, "rgba(10, 6, 4, 0)");
    v.addColorStop(0.3, "rgba(10, 6, 4, 0.16)");
    v.addColorStop(0.6, "rgba(10, 6, 4, 0.5)");
    v.addColorStop(1, "rgba(10, 6, 4, 0.86)");
    g.fillStyle = v;
    g.fillRect(0, 0, view.W, view.H);
    g.globalCompositeOperation = "lighter";
    const glut = sprites.glut;
    const d = glut.width * (1 + state.flacker * 0.03);
    g.globalAlpha = 0.55;
    g.drawImage(glut, fx - d / 2, fy - d / 2, d, d);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneMond() {
    const P = view.kachel;
    const off = ((view.cam * view.E) % P + P) % P;
    const fe = sprites.fenster;
    const yF = Math.min(sy(TUCH_OBEN) - fe.height - view.E * 0.5, sy(TUCH_OBEN + 2.6));
    g.globalCompositeOperation = "lighter";
    // Hochkant ist viel Dach zu sehen: Dort hat es zwei Fenster je Kachel
    // (je hinter dem ersten Sparren eines Feldes), damit stets eins im Bild ist.
    const lagen = view.hochkant ? [0.2, 0.2 + 2 / 3] : [0.2];
    for (let x0 = -off - P; x0 < view.W + P; x0 += P) {
      lagen.forEach((l) => {
        g.globalAlpha = 0.55;
        g.drawImage(sprites.strahl, x0 + P * l, yF + fe.height * 0.7);
      });
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (yF + fe.height < 0) return;
    for (let x0 = -off - P; x0 < view.W + P; x0 += P) lagen.forEach((l) => g.drawImage(fe, x0 + P * l, yF));
  }

  function zeichneStaub(L) {
    if (!state.staub.length) return;
    const E = view.E;
    g.globalCompositeOperation = "lighter";
    state.staub.forEach((s) => {
      const nah = clamp(1 - Math.hypot(s.x - L, s.y - 0.8) / 5.5, 0, 1);
      if (nah <= 0) return;
      g.fillStyle = `rgba(255, 222, 170, ${0.45 * nah * (0.6 + 0.4 * Math.sin(s.ph * 2))})`;
      const r = Math.max(1, E * 0.018 * s.r);
      g.fillRect(sx(s.x) - r / 2, sy(s.y) - r / 2, r, r);
    });
    g.globalCompositeOperation = "source-over";
  }

  // Die Gegner: ihre Kerzen auf dem Tisch, blass; wer schon draussen ist,
  // verblasst dort, wo es ihn erwischt hat.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return [];
    const namen = [];
    const S = state.S;
    orte.forEach((o, i) => {
      if (o.ziel) return;
      const c = Math.round(o.c) || 0;
      const L = o.a / 100;
      const key = o.name || o.farbe || String(i);
      if (c & 2 && !state.geisterAus.has(key)) state.geisterAus.set(key, { x: S.x, y: o.b / 100, t0: state.zeit });
      const weg = state.geisterAus.get(key);
      if (weg) {
        const k = state.zeit - weg.t0;
        zeichneMann(sx(weg.x), sy(weg.y - k * 0.3), view.E, 0, o.farbe, clamp(0.5 - k / 3, 0, 0.5) * o.blass, -clamp(k / 0.5, 0, 1) * 1.2);
        return;
      }
      const p = zeichneKerze(L, 0.6 * o.blass, o.farbe);
      namen.push({ ...o, sx: p.x / view.dpr, sy: (p.y - view.E * 0.25) / view.dpr });
    });
    return namen;
  }

  // Für Neulinge in den ersten Stücken: blass, wo die Kerze hin muss.
  function zeichneZiel(W, S) {
    if (!state.neuling || state.phase !== "spiel" || state.endet || state.autopilot) return;
    const st = W.stuecke[state.stueck];
    if (!st || st.i > 3 || st.z0 === undefined || st.a > S.x + 8) return;
    const L = kern.sollL(W, Math.max(S.x, st.z0));
    const E = view.E;
    const { y: yb } = tiefe(9);
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 5);
    g.strokeStyle = `rgba(255, 230, 180, ${0.35 + 0.35 * puls})`;
    g.lineWidth = Math.max(1.5, E * 0.025);
    g.setLineDash([E * 0.06, E * 0.06]);
    g.beginPath();
    g.ellipse(sx(L), sy(yb + 0.62), E * 0.16, E * 0.24, 0, 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }

  function zeichnen() {
    if (!g || !state.S) return;
    if (!kachel) kachel = kachelMalen();
    if (!sprites) sprites = spritesMalen();
    const S = state.S;
    const W = S.W;
    view.cam = S.x - (view.anteil * view.W) / view.E;
    const t = S.t;
    const L = S.L;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    const P = view.kachel;
    const off = ((view.cam * view.E) % P + P) % P;
    for (let x0 = -off; x0 < view.W; x0 += P) g.drawImage(kachel, Math.round(x0), 0);
    // Aufs Tuch: alles, was über der Tischkante ist.
    g.save();
    g.beginPath();
    g.rect(0, sy(TUCH_OBEN), view.W, sy(0) - sy(TUCH_OBEN));
    g.clip();
    const liste = sichtbar(W, L, t);
    zeichneSchatten(liste, L, t);
    zeichneHinweise(W, S, L, t);
    zeichneFunken();
    zeichneFigur(S);
    g.restore();
    const flamme = { x: sx(L), y: sy(tiefe(9).y) - view.E * tiefe(9).m * 0.66 };
    zeichneDunkel(flamme.x, flamme.y);
    zeichneMond();
    zeichneNeu(W, S);
    zeichneStaub(L);
    zeichneDinge(liste, L, t);
    const namen = zeichneGeister();
    zeichneZiel(W, S);
    zeichneKerze(L);
    if (namen.length) {
      g.save();
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Gang durch dieselbe Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Dinge, und Kerze
  // und Mann stehen Bild für Bild dort, wo sie waren.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulissenAn();
  }

  function zuschauenTakt() {
    const s = zuschauer.stand();
    if (!s) return;
    // Die allererste Probe ist leer (geist.js schreibt sie vor dem ersten
    // Ort): Bis die zweite da ist, steht er am Start.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const c = Math.round(s.c) || 0;
    kern.folge(S, s.a / 100, s.b / 100, s.t / 1000, c & 1);
    kern.bisX(S.W, S.x, 2);
    geschafft(S);
    const p = Math.floor(Math.max(0, S.x) * K.METER);
    if (p !== state.punkte) { state.punkte = p; shell.setCount(p); }
    // Hier verschwand er (c, Bit 2): Die Tafel kommt danach (geist.js).
    if (c & 2) {
      S.grund = GRUENDE[c >> 2] || "licht";
      S.aus = true;
      erloeschen(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Die Kerze schieben
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    ton("schattentheater.start", { laut: 0.4 }, 0);
    kids()?.vibrate?.(8);
  }

  // Um so viel (in Einheiten auf dem Tuch) schieben – für Finger, Prüfskripte
  // und Vorführung.
  function schiebe(dx) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const S = state.S;
    state.ziel = clamp(state.ziel + dx, S.x + K.U_MIN, S.x + K.U_MAX);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    kulissenAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const W = kern.neueWelt(() => zufall.zahl());
    kern.bisX(W, 0);
    state.S = kern.neuerLauf(W);
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ziel = K.U0;
    state.taste = 0;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.yBild = K.T0;
    state.gang = 0;
    state.xVorher = 0;
    state.stueck = 0;
    state.aus = null;
    state.funken = [];
    state.staub = [];
    state.geisterAus = new Map();
    finger = null;
    tasten.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt sth-prompt", "Schieb die Kerze mit dem Finger (oder ←/→): Die Schatten der Dinge wandern übers Tuch – je näher ein Ding an der Kerze, desto weiter. Der kleine Mann geht von selbst auf den Schatten. Schliess die Lücken, bevor er hinkommt: Ins Licht fallen, an eine hohe Wand stossen, in Stacheln treten – dann ist er weg.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 12);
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
    licht: "Ins Licht gefallen",
    stoss: "An eine Wand gestossen",
    stachel: "In die Stacheln getreten",
    kopf: "Den Kopf gestossen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulissenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    finger = null;
    tasten.clear();
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.dauer || state.S.t)} Sekunden`;
    shell.showResult({
      label: "Deine Meter",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Schattentheater",
    area: "geschwindigkeit",
    accent: "#F2C46D",
    accentDark: "#8a5a1e",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "shadowPlay", fassung: "s1", zufall, einheit: "Meter", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "shadowPlay", host, art: "tempo", fassung: "s1", alle: true, zufall, uhr: () => (state.S ? state.S.t * 1000 : 0) }) || null;
  }

  const tasten = new Set();
  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Finger irgendwo schiebt die Kerze um so viel, wie er wandert (die
  // Maus mit gedrückter Taste ebenso). Der erste Druck startet die Runde.
  // Nur Knöpfe bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    finger = { id: event.pointerId, x: event.clientX };
    if (!shell.live) losGehts();
  });
  window.addEventListener("pointermove", (event) => {
    if (!finger || event.pointerId !== finger.id) return;
    const dx = event.clientX - finger.x;
    finger.x = event.clientX;
    const proEinheit = view.E / view.dpr;
    if (proEinheit > 0) schiebe(dx / proEinheit);
  });
  const loslassen = (event) => { if (finger && event.pointerId === finger.id) finger = null; };
  window.addEventListener("pointerup", loslassen);
  window.addEventListener("pointercancel", loslassen);
  window.addEventListener("blur", () => { finger = null; tasten.clear(); state.taste = 0; });

  // Pfeil links oder A, Pfeil rechts oder D schieben, solange sie gedrückt
  // sind. Leertaste und Enter starten nur. Steht der Fokus auf einem Knopf,
  // gilt die Taste dem Knopf.
  const richtung = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    return 0;
  };
  const tastenStellen = () => {
    state.taste = (tasten.has(1) ? 1 : 0) - (tasten.has(-1) ? 1 : 0);
  };
  document.addEventListener("keydown", (event) => {
    const r = richtung(event);
    const start = event.key === " " || event.key === "Enter";
    if (!r && !start) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (r) { tasten.add(r); tastenStellen(); }
    if (!shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const r = richtung(event);
    if (!r) return;
    tasten.delete(r);
    tastenStellen();
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Stücke als Text: Art, Kanten und Kerzenstelle (Hundertstel) – für die
  // Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    const raus = [];
    for (let i = 0; i < n; i += 1) {
      const st = kern.stueckBei(W, i);
      raus.push(`${st.art}:${Math.round(st.a * 100)},${Math.round(st.b * 100)},${Math.round((st.c0 ?? 0) * 100)}`);
    }
    return raus.join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSchattentheater = {
    K, kern, state, view, takt, zeichnen, losGehts, schiebe, kursText,
    // Der eingebaute Pilot geht den Weg (true) oder der Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
