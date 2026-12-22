/*
 * pickel.js – Pickel.
 * ---------------------------------------------------------------------------
 * Eine vereiste Felswand im Mondlicht, von der Seite: unten das Tal mit
 * seinen Lichtern und das Nebelmeer, hinten die verschneiten Gipfel, oben
 * Sterne und ein Nordlicht. Ein Murmeltier mit rotem Helm und Stirnlampe
 * klettert sie hinauf – nur mit seinem kleinen Eispickel.
 *
 * Der Finger (oder die Maus) führt allein den Pickel: Die Spitze strebt
 * dorthin, wo der Finger sie haben will, höchstens eine Armlänge (K.L, 2 m)
 * vom Murmeltier. Trifft sie Eis oder einen verschneiten Absatz, hakt sie
 * ein – und von da an bewegt der Finger nicht mehr den Pickel, sondern das
 * Tier: Wer den Pickel unter sich zieht, zieht sich hinauf; wer ihn über
 * sich stemmt, drückt sich hoch. Nach oben oder von der Wand weg gerissen,
 * löst er sich (K.LOS). Felswände und Glatteis halten nicht.
 *
 * Schwung: Wischt der Finger am eingehakten Pickel schnell (K.SCHWUNG_AB …
 * K.SCHWUNG_VOLL), bremst der Arm kaum noch und zieht kräftiger – das Tier
 * schiesst über sein Ziel hinaus, und kommt es mit mehr als K.REISS über
 * die Armlänge, reisst der Pickel aus und es fliegt weiter (eine Weile
 * fasst er dann nicht, K.FREI). Wer ruhig zieht, bleibt am Pickel.
 *
 * Wucht: Der Schwung bleibt eine Weile im Tier (K.WUCHT_HALT, WUCHT_BIS).
 * Reisst der Pickel in dieser Zeit ein zweites Mal mit Schwung aus, wird es
 * hinaufgespickt – doppelt so schnell, über sechs, acht, zehn Stufen hinweg,
 * der Wand entlang (lenken). Je besser der erste und je rascher der zweite,
 * desto höher. Angezeigt wird das mit Absicht nirgends: Man soll es selbst
 * herausfinden.
 *
 * Eine Runde dauert 60 Sekunden; es zählt der höchste Punkt (in Metern).
 * Abrutschen kostet nur Zeit. Die Wand wird mit der Höhe schwerer (K.EINSTIEG,
 * K.RAMPE): höhere Stufen, schmalere Absätze, mehr Fels und Glatteis, höhere
 * und überhängende Eiswände, Spalten. Alle zehn Meter ein Rastband mit
 * Fähnchen; dahinter in fester Folge ein Eisfall, ein Dach, eine
 * Glatteisplatte. Die ersten zehn Meter sind immer gleich: griffige Stufen.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in Metern, nur mit
 * Grundrechenarten und Wurzeln: dieselbe Saat (zufall.js – im Turnier für
 * alle dieselbe Wand) und derselbe Finger geben auf jedem Gerät denselben
 * Lauf. Der Finger zählt alle drei Schritte (33 ms) als Ziel des Pickels in
 * Dreissigstelmetern; genau das hält die Aufzeichnung (geist.js) fest, und
 * wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu entstehen.
 *
 * Die Gegner (geist.js) klettern als blasse Murmeltiere mit (a, b: wo das
 * Tier war, in Dezimetern; c: das Ziel des Pickels, (x + 64) + 128 (y + 64)
 * in Dreissigstelmetern, und 16384 nach dem Ende). Fassung p3 (p2:
 * ohne Wucht, schwächerer Schwung; p1: 1,5 m Arm, Vierzigstelmeter).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "pickel") return;

  const host = document.querySelector("#pkl-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall baut nur die Wand. Schneeflocken, Splitter und das Gestein
  // im Bild nehmen Math.random oder eigene Saaten.
  const zufall = window.LernappZufall?.fuer?.("iceAxe") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 11,          // ein Schritt
      EIN: 3,               // der Finger zählt alle drei Schritte (33 ms)
      RUNDE_MS: 60000,      // eine Runde
      G: 13,                // Schwerkraft (m/s²)
      RB: 0.3,              // das Murmeltier: ein Kreis
      L: 2.0,               // so weit reicht der Pickel
      LMIN: 0.45,           // so nah kommt er dem Tier höchstens
      QU: 30,               // der Finger zählt in Dreissigstelmetern (±63: bis 2.1 m)
      VT: 12,               // so schnell folgt die freie Spitze (m/s)
      KP: 260,              // der Arm: Feder …
      KD: 30,               // … und Dämpfer
      AMAX: 36,             // mehr Zug hat er nicht (m/s², mit dem eigenen Gewicht)
      SCHWUNG_AB: 6,        // Schwung: Wischt der Finger am Pickel schneller als das (m/s) …
      SCHWUNG_VOLL: 16,     // … bis zu so schnell, bremst der Dämpfer immer weniger,
      SCHWUNG_ZUG: 34,      // und der Arm zieht um so viel kräftiger (m/s²);
      SCHWUNG_HALT: 0.988,  // so viel davon bleibt je Schritt
      VZUG: 9.8,            // schneller zieht der Arm das Tier nicht
      FREI: 25,             // so viele Schritte fasst der ausgerissene Pickel nicht
      REISS: 4.5,           // so schnell (m/s) über die Armlänge hinaus: der Pickel reisst aus
      WUCHT_V: 16.5,        // Wucht: Reisst er nochmals aus, solange der Schwung vom letzten Mal da ist, fliegt es bis zu so schnell (m/s);
      WUCHT_HALT: 1.1,      // so lange (s) bleibt der Schwung ganz im Tier …
      WUCHT_BIS: 2.3,       // … und ist nach so langer Zeit weg,
      WUCHT_STEHT: 1.6,     // im Stehen so viel schneller;
      WUCHT_AB: 0.15,       // weniger als das zählt nicht,
      WUCHT_REST: 0.2,      // und ein grosser Wurf lässt nur so viel davon übrig
      WURF_VMAX: 18,        // schneller fliegt es nie
      LENK: 45,             // im Wurf hält es sich an die Wand: so stark lenkt es (m/s²)
      ZERREN: 0.2,          // hängt die Spitze hinter einer Kante, gibt der Arm so viel nach, dann rutscht sie heraus …
      KLEMM: 30,            // … und spätestens nach so vielen Schritten, in denen sie sich nicht rührt
      LOS: 0.22,            // so weit muss der Pickel hinaus wollen, bis er sich löst
      VMAX: 13,
      MU: { eis: 0.9, fels: 0.95, glatt: 0.04 },
      WAND_NY: 0.35,        // steiler als das ist eine Wand: dort gleitet das Tier
      WAND_MU: 0.1,
      FELS_HALT: 0.35,      // Fels hält nur, wo er so weit nach oben schaut (verschneit)
      KRALLE_V: 1.1,        // an einer Eiswand bremsen die Krallen: schneller rutscht das Tier nicht
      STURZ_V: 5.5,         // so hart aufgeschlagen heisst abgestürzt
      RAST: 10,             // alle zehn Meter ein Rastband
      EINSTIEG: 8,          // bis hier ganz leicht …
      RAMPE: 52,            // … dann so viele Meter bis zur vollen Schwierigkeit
      END: 16384,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const wurzel = Math.sqrt;
    const q = (y) => clamp((y - K.EINSTIEG) / K.RAMPE, 0, 1);

    // -------------------------------------------------------------------------
    // Die Wand: eine Linie von unten nach oben, rechts davon ist Fels.
    // Jede Kante kennt ihren Stoff (eis, fels, glatt) und ihre Normale
    // (zeigt in die Luft). Die Kanten liegen in Fächern zu einem Meter Höhe.
    // -------------------------------------------------------------------------
    function neueWelt(rnd) {
      const W = { rnd, e: [], fach: [], x: -40, y: 0, s: 0, block: 0, boden: 2, rast: [], dach: [] };
      geh(W, 40, 0, "fels");
      return W;
    }

    function geh(W, dx, dy, m) {
      const x0 = W.x, y0 = W.y, x1 = x0 + dx, y1 = y0 + dy;
      const len = wurzel(dx * dx + dy * dy);
      const tx = dx / len, ty = dy / len;
      const E = { i: W.e.length, x0, y0, x1, y1, m, len, tx, ty, nx: -ty, ny: tx, s0: W.s };
      W.e.push(E);
      W.s += len;
      const a = Math.max(0, Math.floor(Math.min(y0, y1) - 0.6) + 4), b = Math.floor(Math.max(y0, y1) + 0.6) + 4;
      for (let k = a; k <= b; k += 1) (W.fach[k] || (W.fach[k] = [])).push(E);
      W.x = x1;
      W.y = y1;
      return E;
    }

    // Die Kanten zwischen zwei Höhen (jede einmal).
    function kanten(W, ya, yb) {
      const a = Math.max(0, Math.floor(ya) + 4), b = Math.floor(yb) + 4;
      if (a === b) return W.fach[a] || [];
      const l = [];
      const seen = new Set();
      for (let k = a; k <= b; k += 1) {
        const f = W.fach[k];
        if (!f) continue;
        for (const E of f) if (!seen.has(E.i)) { seen.add(E.i); l.push(E); }
      }
      return l;
    }

    const haelt = (E) => E.m === "eis" || (E.m === "fels" && E.ny > K.FELS_HALT);

    // Bausteine: jeder beginnt in der inneren Ecke eines Bodens (W.x, W.y).
    function boden(W, d, m, kipp = 0) { geh(W, d, -kipp, m); W.boden = d; }
    function stufe(W, h, d, mw, mb, kipp = 0) { geh(W, 0, h, mw); boden(W, d, mb, kipp); }
    function spalte(W, h, mw, w1, tief, breit, w2, mb) {
      geh(W, 0, h, mw);
      geh(W, w1, 0, mb);
      geh(W, 0, -tief, "eis");
      geh(W, breit, 0, "eis");
      geh(W, 0, tief, "eis");
      boden(W, w2, mb);
    }
    // Eine hohe Wand in Stücken; neig: wie schief (+ zurückgelehnt, − überhängend);
    // pGlatt: wie oft ein Stück Glatteis ist (nie das erste, nie das letzte, nie zwei nacheinander).
    function wand(W, h, d, pGlatt, neig, mb) {
      const R = W.rnd;
      let rest = h;
      let glattVor = true;
      while (rest > 1e-6) {
        let s = 0.5 + R() * 0.35;
        if (rest - s < 0.4) s = rest;
        const lehne = (R() * 2 - 1) * neig;
        let m = "eis";
        if (!glattVor && rest - s > 0.35 && s <= 0.85 && R() < pGlatt) m = "glatt";
        geh(W, s * lehne, s, m);
        glattVor = m === "glatt";
        rest -= s;
      }
      boden(W, d, mb);
    }
    // Ein Dach über dem letzten Boden: der Pickel muss über die Kante greifen.
    function dach(W, Q) {
      const R = W.rnd;
      const o = Math.min(W.boden - 0.55, 0.5 + Q * 0.4 + R() * 0.2);
      const h1 = 0.16 + R() * 0.1, t = 0.6 + R() * 0.2;
      if (o < 0.35) { stufe(W, 1.0, 0.9, "eis", "eis"); return 1.0; }
      geh(W, 0, h1, "fels");
      geh(W, -o, 0, "fels");
      W.dach.push(W.e.length - 1);
      geh(W, 0, t, "eis");
      boden(W, o + 0.6 + R() * 0.3, "eis");
      return h1 + t;
    }
    // Eine schräge Platte (k: wie weit sie je Meter Höhe nach rechts geht).
    function platte(W, h, k, m, d, mb) { geh(W, h * k, h, m); boden(W, d, mb); }

    // Ein Block: zehn Meter bis zum nächsten Rastband.
    function blockBauen(W) {
      const k = W.block;
      const R = W.rnd;
      const yZiel = (k + 1) * K.RAST;
      if (k === 0) {
        // Der Einstieg: immer gleich – griffige Eisstufen, dazwischen eine
        // Felsstufe (über die Kante greifen) und eine kurze Eiswand.
        stufe(W, 0.6, 1.3, "eis", "eis");
        stufe(W, 0.75, 1.2, "eis", "eis");
        stufe(W, 0.85, 1.1, "eis", "eis");
        stufe(W, 0.95, 1.0, "fels", "fels");
        stufe(W, 1.0, 1.0, "eis", "eis");
        stufe(W, 1.6, 1.0, "eis", "eis");
        stufe(W, 0.9, 0.9, "eis", "fels");
        stufe(W, 1.1, 0.95, "fels", "fels");
        stufe(W, 1.0, 1.0, "eis", "eis");
      } else {
        // In fester Folge nach jedem Rastband: ein Eisfall, ein Dach, eine Glatteisplatte.
        const Q = q(W.y);
        const art = k % 3;
        if (art === 1) {
          wand(W, Math.min(2.4 + 0.3 * k, 4.2), 0.95, k >= 4 ? 0.3 : 0, Math.min(0.3, 0.1 + 0.03 * k), "eis");
        } else if (art === 2) {
          dach(W, Q);
        } else {
          stufe(W, 0.9, 1.2, "eis", "glatt", -0.12);
          platte(W, 1.0, 0.45, "glatt", 0.9, "fels");
        }
        // Dazwischen der Zufall – mit der Höhe schwerer.
        while (yZiel - W.y > 2.3) {
          const Qy = q(W.y);
          const frei = yZiel - W.y - 0.8;
          const w = R();
          if (frei >= 1.7 && w < 0.22 + 0.3 * Qy) {
            const h = Math.min(frei, 1.6 + R() * (0.5 + 2 * Qy));
            wand(W, h, 0.7 + R() * 0.35 - 0.15 * Qy, 0.35 * Qy, 0.08 + 0.25 * Qy, R() < 0.5 ? "eis" : "fels");
          } else if (Qy > 0.1 && w < 0.4 + 0.3 * Qy) {
            // Eine Glatteisplatte bleibt so klein, dass der Pickel von ihrem Fuss über die Kante reicht.
            if (R() < 0.45 + 0.3 * Qy) platte(W, Math.min(frei, 0.75 + R() * 0.2), 0.4 + R() * 0.2, "glatt", 0.75 + R() * 0.3, "fels");
            else platte(W, Math.min(frei, 1.4 + R() * 1.0), 0.4 + R() * 0.35, "eis", 0.75 + R() * 0.3, R() < 0.5 ? "eis" : "fels");
          } else {
            const h = Math.min(frei, 0.7 + R() * (0.35 + 0.55 * Qy));
            // Eine Felsstufe nur so hoch, dass der Pickel von ihrem Fuss über die Kante reicht.
            const mwZ = h <= K.L - 0.05 && R() < 0.2 + 0.5 * Qy ? "fels" : "eis";
            const glatt = R() < 0.3 * Qy;
            // Unter einem Glatteisboden immer Eis: Sonst hielte die ganze Stufe
            // nichts, und über Fels und Glatteis hinweg reicht kein Pickel.
            const mw = glatt ? "eis" : mwZ;
            // Über Glatteis hinweg muss die nächste Wand in Reichweite bleiben.
            const d = Math.min(glatt ? (mw === "fels" ? 0.6 : 0.85) : 9, Math.max(0.55, 1.15 - 0.5 * Qy + R() * 0.3 - 0.15));
            if (!glatt && d >= 0.95 && R() < 0.1 + 0.25 * Qy) {
              spalte(W, h, mw, 0.4 + R() * 0.15, 1.2 + R() * 0.4, 0.55 + 0.35 * Qy + R() * 0.1, 0.6 + R() * 0.2, R() < 0.5 ? "eis" : "fels");
            } else {
              stufe(W, h, d, mw, glatt ? "glatt" : R() < 0.5 ? "eis" : "fels", glatt ? -0.05 - R() * 0.08 : 0);
            }
          }
        }
      }
      // Die letzte Stufe genau bis zum Rastband.
      const rest = yZiel - W.y;
      if (rest > K.L - 0.05) wand(W, rest, 1.8, 0, 0.06, "fels");
      else stufe(W, rest, 1.8, k > 0 && W.rnd() < 0.4 ? "fels" : "eis", "fels");
      W.y = yZiel;
      W.rast.push({ x: W.x - 1.8, xe: W.x, y: yZiel, n: k + 1 });
      W.block += 1;
    }

    function weltBis(W, y) {
      while (W.y < y + 4) blockBauen(W);
    }

    // Wo eine Strecke (a → b) zuerst eine Kante kreuzt; nurRein: nur aus der Luft in den Fels.
    function schnitt(W, ax, ay, bx, by, nurRein = true) {
      const rx = bx - ax, ry = by - ay;
      let best = null, bt = 2;
      for (const E of kanten(W, Math.min(ay, by) - 0.1, Math.max(ay, by) + 0.1)) {
        if (nurRein && rx * E.nx + ry * E.ny >= 0) continue;
        const sx = E.x1 - E.x0, sy = E.y1 - E.y0;
        const den = rx * sy - ry * sx;
        if (den > -1e-12 && den < 1e-12) continue;
        const qx = E.x0 - ax, qy = E.y0 - ay;
        const t = (qx * sy - qy * sx) / den;
        const u = (qx * ry - qy * rx) / den;
        if (t < -1e-9 || t > 1 || u < 0 || u > 1) continue;
        if (t < bt) { bt = t; best = E; }
      }
      return best ? { e: best, t: bt, x: ax + rx * bt, y: ay + ry * bt } : null;
    }

    // Die nächste Kante zu einem Punkt: wie weit, wo auf ihr, und wie weit die Linie bis dort ist (s).
    function naechste(W, x, y, r = 1.2) {
      let best = null, bd = 1e9;
      for (const E of kanten(W, y - r, y + r)) {
        const dx = E.x1 - E.x0, dy = E.y1 - E.y0;
        const t = clamp(((x - E.x0) * dx + (y - E.y0) * dy) / (E.len * E.len), 0, 1);
        const cx = E.x0 + dx * t, cy = E.y0 + dy * t;
        const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d < bd) { bd = d; best = { e: E, t, x: cx, y: cy, s: E.s0 + E.len * t }; }
      }
      if (best) best.d = wurzel(bd);
      return best;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      weltBis(W, 16);
      return {
        W, tick: 0, ms: 0,
        x: -0.9, y: K.RB, vx: 0, vy: 0,
        ox: 0.5, oy: 0.45,          // wo die Spitze ist, vom Tier aus
        ux: 0.5, uy: 0.45,          // wo der Finger sie will
        schwung: 0,                 // 0 … 1: wie schnell der Finger zuletzt gewischt hat
        frei: 0,                    // so lange fasst der Pickel nach dem Ausreissen nicht
        wucht: 0, wuchtT: 0,        // der Schwung vom letzten Ausreissen (0 … 1) und wie alt er ist (s)
        klemm: 0,                   // so viele Schritte steht die freie Spitze schon still
        wurf: 0,                    // > 0: Es wird gerade hinaufgespickt, mit so viel Wucht
        haken: null,
        hoch: 0, punkte: 0, rast: 0,
        hiebe: 0, stuerze: 0, steht: true, wandKontakt: false,
        aus: false, grund: "",
        ereignis: [],
      };
    }

    // Der Finger als ganze Zahlen (Dreissigstelmeter), auf die Armlänge begrenzt.
    function eingabe(u) {
      let ux = Number(u?.x) || 0, uy = Number(u?.y) || 0;
      const l = wurzel(ux * ux + uy * uy);
      if (l > K.L) { ux *= K.L / l; uy *= K.L / l; }
      return { x: clamp(Math.round(ux * K.QU), -63, 63), y: clamp(Math.round(uy * K.QU), -63, 63) };
    }
    const kode = (ein) => (ein.x + 64) + 128 * (ein.y + 64);
    const ausKode = (c) => ({ x: (c & 127) - 64, y: ((c >> 7) & 127) - 64 });

    function ereignis(S, e) { S.ereignis.push(e); }

    // Das Tier gegen die Wand: herausschieben, und auf Böden reiben.
    function koerperStoss(S) {
      const W = S.W;
      S.steht = false;
      S.wandKontakt = false;
      for (let it = 0; it < 3; it += 1) {
        let tief = 0, nx = 0, ny = 0, best = null;
        for (const E of kanten(W, S.y - K.RB - 0.3, S.y + K.RB + 0.3)) {
          const dx = E.x1 - E.x0, dy = E.y1 - E.y0;
          const t = ((S.x - E.x0) * dx + (S.y - E.y0) * dy) / (E.len * E.len);
          const tc = clamp(t, 0, 1);
          const cx = E.x0 + dx * tc, cy = E.y0 + dy * tc;
          const ex = S.x - cx, ey = S.y - cy;
          const seite = ex * E.nx + ey * E.ny;
          let pen = 0, ax = 0, ay = 0;
          if (t > 0 && t < 1 && seite < K.RB && seite > -K.RB * 1.5) {
            pen = K.RB - seite; ax = E.nx; ay = E.ny;
          } else if (t <= 0 || t >= 1) {
            const d = wurzel(ex * ex + ey * ey);
            if (d < K.RB && d > 1e-9) { pen = K.RB - d; ax = ex / d; ay = ey / d; }
          }
          if (pen > tief) { tief = pen; nx = ax; ny = ay; best = E; }
        }
        if (!best) break;
        S.x += nx * tief;
        S.y += ny * tief;
        const vn = S.vx * nx + S.vy * ny;
        if (vn < 0) {
          S.vx -= vn * nx;
          S.vy -= vn * ny;
          const mu = ny > -K.WAND_NY && ny < K.WAND_NY ? K.WAND_MU : K.MU[best.m] ?? 0.9;
          const tx = -ny, ty = nx;
          const vt = S.vx * tx + S.vy * ty;
          const reib = mu * -vn;
          const neu = vt > reib ? vt - reib : vt < -reib ? vt + reib : 0;
          S.vx += (neu - vt) * tx;
          S.vy += (neu - vt) * ty;
          if (-vn > K.STURZ_V && ny > 0.3) {
            S.stuerze += 1;
            S.wucht = 0;
            ereignis(S, { art: "sturz", x: S.x, y: S.y - K.RB, v: -vn });
          } else if (-vn > 2.2) ereignis(S, { art: "landung", x: S.x - nx * K.RB, y: S.y - ny * K.RB, v: -vn, m: best.m });
        }
        if (ny > 0.5) S.steht = true;
        else if (ny > -K.WAND_NY && ny < K.WAND_NY) S.wandKontakt = true;
      }
      // An einer Eiswand krallt sich das Tier fest: es rutscht nur langsam.
      S.kralle = false;
      if (S.vy < -K.KRALLE_V) {
        for (const E of kanten(W, S.y - K.RB, S.y + K.RB)) {
          if (E.m !== "eis" || E.ny <= -K.WAND_NY || E.ny >= K.WAND_NY) continue;
          const dx = E.x1 - E.x0, dy = E.y1 - E.y0;
          const t = ((S.x - E.x0) * dx + (S.y - E.y0) * dy) / (E.len * E.len);
          if (t < 0 || t > 1) continue;
          const seite = (S.x - E.x0) * E.nx + (S.y - E.y0) * E.ny;
          if (seite > 0 && seite < K.RB + 0.08) { S.vy = -K.KRALLE_V; S.kralle = true; break; }
        }
      }
    }

    // Die freie Spitze folgt dem Finger; trifft sie Eis oder Schnee, hakt sie ein.
    function spitze(S) {
      const W = S.W;
      let px = S.x + S.ox, py = S.y + S.oy;   // wo sie jetzt ist (mit dem Tier bewegt)
      let dx = S.ux - S.ox, dy = S.uy - S.oy;
      const d = wurzel(dx * dx + dy * dy), m = K.VT * DT;
      if (d > m) { dx *= m / d; dy *= m / d; }
      let ox = S.ox + dx, oy = S.oy + dy;
      const ol = wurzel(ox * ox + oy * oy);
      if (ol > K.L) { ox *= K.L / ol; oy *= K.L / ol; }
      let tx = S.x + ox, ty = S.y + oy;
      const ax0 = S.tx ?? px, ay0 = S.ty ?? py;
      px = ax0; py = ay0;
      for (let it = 0; it < 3; it += 1) {
        const h = schnitt(W, px, py, tx, ty);
        if (!h) break;
        const E = h.e;
        if (haelt(E) && S.frei <= 0) {
          const vx = (tx - px) / DT, vy = (ty - py) / DT;
          const rl = wurzel(0.49 * E.nx * E.nx + (0.7 * E.ny + 1) * (0.7 * E.ny + 1));
          S.haken = {
            x: h.x, y: h.y, nx: E.nx, ny: E.ny, m: E.m, e: E, s: E.s0 + wurzel((h.x - E.x0) * (h.x - E.x0) + (h.y - E.y0) * (h.y - E.y0)),
            rx: rl > 0.25 ? (0.7 * E.nx) / rl : 0, ry: rl > 0.25 ? (0.7 * E.ny + 1) / rl : 1,
          };
          S.hiebe += 1;
          S.schwung = 0;
          S.ox = h.x - S.x;
          S.oy = h.y - S.y;
          S.tx = h.x;
          S.ty = h.y;
          ereignis(S, { art: "hieb", m: E.m, x: h.x, y: h.y, nx: E.nx, ny: E.ny, v: wurzel(vx * vx + vy * vy) });
          return;
        }
        // Glatteis, Felswand: die Spitze gleitet ab.
        const rx = tx - h.x, ry = ty - h.y;
        const tl = rx * E.tx + ry * E.ty;
        px = h.x + E.nx * 1e-3;
        py = h.y + E.ny * 1e-3;
        tx = px + E.tx * tl;
        ty = py + E.ty * tl;
        if (S.tick - (S.kratzT ?? -99) > 12) { S.kratzT = S.tick; ereignis(S, { art: "kratz", m: E.m, x: h.x, y: h.y }); }
      }
      S.klemm = (tx - ax0) * (tx - ax0) + (ty - ay0) * (ty - ay0) < 1e-6 ? S.klemm + 1 : 0;
      S.tx = tx;
      S.ty = ty;
      S.ox = tx - S.x;
      S.oy = ty - S.y;
      freiziehen(S);
    }

    // Hängt die Spitze hinter einer Kante fest – unter einem Dach etwa, und
    // das Tier ist längst darüber –, reicht der Arm nicht mehr um sie herum,
    // und ohne Halt kommt das Tier nicht zurück. Ist der Arm zu Ende
    // (K.L + K.ZERREN) oder klemmt sie eine Weile (K.KLEMM), rutscht sie
    // darum über die Kante auf die Seite des Tiers.
    function freiziehen(S) {
      const l = wurzel(S.ox * S.ox + S.oy * S.oy), weit = l > K.L + K.ZERREN;
      if (!weit && S.klemm < K.KLEMM) return;
      const h = schnitt(S.W, S.x, S.y, S.tx, S.ty);
      if (!h && !weit) return;
      const k = K.L / Math.max(l, K.L);
      S.tx = h && h.t < k ? h.x + h.e.nx * 1e-3 : S.x + S.ox * k;
      S.ty = h && h.t < k ? h.y + h.e.ny * 1e-3 : S.y + S.oy * k;
      S.ox = S.tx - S.x;
      S.oy = S.ty - S.y;
      S.klemm = 0;
    }

    function loesen(S, schwung = 0) {
      const H = S.haken;
      S.haken = null;
      S.tx = H.x + H.nx * 0.02;
      S.ty = H.y + H.ny * 0.02;
      S.ox = S.tx - S.x;
      S.oy = S.ty - S.y;
      ereignis(S, { art: "los", x: H.x, y: H.y, m: H.m, schwung });
    }

    // Wie viel vom Schwung des letzten Ausreissens noch da ist (0 … 1).
    const wuchtVon = (S) => S.wucht * clamp((K.WUCHT_BIS - S.wuchtT) / (K.WUCHT_BIS - K.WUCHT_HALT), 0, 1);

    // Der Pickel reisst aus. Steckt vom letzten Mal noch Wucht im Tier, wird es
    // hinaufgespickt – schneller und steiler, als der Arm es gezogen hat.
    function ausreissen(S, vr) {
      const w = wuchtVon(S);
      loesen(S, vr);
      S.frei = K.FREI;
      let rest = 1;
      if (w > K.WUCHT_AB && S.vy > 0) {
        const v = wurzel(S.vx * S.vx + S.vy * S.vy);
        const dx = S.vx / v + 0.25 * w, dy = S.vy / v + 1.2 * w, d = wurzel(dx * dx + dy * dy);
        const neu = v + Math.max(0, K.WUCHT_V - v) * w * w * (3 - 2 * w);
        S.vx = (neu * dx) / d;
        S.vy = (neu * dy) / d;
        S.wurf = w;
        rest = 1 - (1 - K.WUCHT_REST) * w;
        S.ereignis[S.ereignis.length - 1].wucht = w;
      }
      S.wucht = clamp((vr - K.REISS) / (K.VZUG - K.REISS) + 0.3, 0, 1) * rest;
      S.wuchtT = 0;
    }

    // Im Wurf folgt das Tier der Wand: Ist rechts Platz, zieht es hinein, über
    // die Stufen weg; kommt oben ein Dach oder ein Überhang, weicht es aus.
    function lenken(S) {
      const W = S.W;
      const oben = schnitt(W, S.x + 0.1, S.y, S.x + 0.1 + S.vx * 0.12, S.y + 1 + S.vy * 0.14);
      const rechts = schnitt(W, S.x, S.y, S.x + 6, S.y);
      const luft = (rechts ? rechts.x - S.x : 6) - K.RB;
      let will = clamp(luft * 3, 0, 0.8 * S.vy);
      if (oben && oben.e.ny < -0.1) will = -5;
      const m = K.LENK * DT;
      S.vx += clamp(will - S.vx, -m, m);
    }

    // Ein Schritt. ein: das Ziel des Pickels in Dreissigstelmetern (eingabe).
    function schritt(S, ein) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.y + 8 > S.W.y) weltBis(S.W, S.y + 8);
      let ux = (ein?.x || 0) / K.QU, uy = (ein?.y || 0) / K.QU;
      const ul = wurzel(ux * ux + uy * uy);
      if (ul > K.L) { ux *= K.L / ul; uy *= K.L / ul; }
      else if (ul < K.LMIN) {
        if (ul < 1e-9) { ux = 0; uy = K.LMIN; } else { ux *= K.LMIN / ul; uy *= K.LMIN / ul; }
      }
      // Schwung: Wischt der Finger schnell, bremst der Dämpfer des Arms kaum
      // noch – das Tier schiesst über das Ziel hinaus, und eine Weile bleibt
      // es so (K.SCHWUNG_HALT).
      S.schwung *= K.SCHWUNG_HALT;
      if (S.haken && (ux !== S.ux || uy !== S.uy)) {
        const dx = ux - S.ux, dy = uy - S.uy;
        const w = clamp((wurzel(dx * dx + dy * dy) / (K.EIN * DT) - K.SCHWUNG_AB) / (K.SCHWUNG_VOLL - K.SCHWUNG_AB), 0, 1);
        if (w > S.schwung) S.schwung = w;
      }
      S.ux = ux;
      S.uy = uy;
      // Der Arm zieht (oder stemmt) das Tier dorthin, wo der Pickel zum Finger passt.
      let ax = 0, ay = -K.G;
      const H = S.haken;
      if (H) {
        const kd = K.KD * (1 - S.schwung), amax = K.AMAX + K.SCHWUNG_ZUG * S.schwung;
        let fx = K.KP * (H.x - ux - S.x) - kd * S.vx;
        let fy = K.KP * (H.y - uy - S.y) - kd * S.vy + K.G;
        const f = wurzel(fx * fx + fy * fy);
        if (f > amax) { fx *= amax / f; fy *= amax / f; }
        ax += fx;
        ay += fy;
      }
      S.vx += ax * DT;
      S.vy += ay * DT;
      if (S.wurf > 0) { if (H || S.steht || S.vy <= 0) S.wurf = 0; else lenken(S); }
      const v = wurzel(S.vx * S.vx + S.vy * S.vy), vmax = H ? K.VZUG : S.wurf > 0 ? K.WURF_VMAX : K.VMAX;
      if (v > vmax) { S.vx *= vmax / v; S.vy *= vmax / v; }
      S.x += S.vx * DT;
      S.y += S.vy * DT;
      koerperStoss(S);
      if (H) {
        // Weiter als eine Armlänge geht es nicht – ausser mit Schwung: Dann
        // reisst der Pickel aus, und das Tier fliegt weiter.
        const dx = S.x - H.x, dy = S.y - H.y, d = wurzel(dx * dx + dy * dy);
        let reiss = 0;
        if (d > K.L) {
          S.x = H.x + (dx * K.L) / d;
          S.y = H.y + (dy * K.L) / d;
          const vr = (S.vx * dx + S.vy * dy) / d;
          if (vr > K.REISS) reiss = vr;
          else if (vr > 0) { S.vx -= (vr * dx) / d; S.vy -= (vr * dy) / d; }
        }
        // Will der Pickel nach oben oder aus der Wand, löst er sich.
        const ex = S.x + ux - H.x, ey = S.y + uy - H.y;
        if (reiss) ausreissen(S, reiss);
        else if (ex * H.rx + ey * H.ry > K.LOS) loesen(S, wurzel(S.vx * S.vx + S.vy * S.vy));
        else { S.ox = H.x - S.x; S.oy = H.y - S.y; S.tx = H.x; S.ty = H.y; }
      }
      if (!S.haken) { spitze(S); if (S.frei > 0) S.frei -= 1; }
      S.wuchtT += S.steht ? DT * K.WUCHT_STEHT : DT;
      const h = S.y - K.RB;
      if (h > S.hoch) {
        S.hoch = h;
        const p = Math.floor(h + 1e-6);
        if (p > S.punkte) S.punkte = p;
        const r = Math.floor((h + 1e-6) / K.RAST);
        if (r > S.rast) { S.rast = r; ereignis(S, { art: "rast", n: r }); }
      }
      if (S.ms >= K.RUNDE_MS) {
        S.aus = true;
        S.grund = "zeit";
        ereignis(S, { art: "ende" });
      }
    }

    return { K, q, neueWelt, weltBis, neuerLauf, schritt, eingabe, kode, ausKode, kanten, schnitt, naechste, haelt };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  /*
   * Der eingebaute Pilot – für die Vorführung und die Prüfung, und mit
   * Streuung, Zögern und langsamem Finger als nachgebildeter Spieler. Er
   * sucht in Reichweite den Haltepunkt, der am weitesten die Wand hinauf
   * liegt (s: wie weit die Linie der Wand bis dort ist), führt die Spitze
   * aus der Luft hinein, zieht das Tier dann um die Kanten herum hinauf und
   * löst den Pickel wieder.
   */
  function pilotBauen(kern) {
    const { K } = kern;
    const RB = K.RB, L = K.L;
    const wurzel = Math.sqrt;
    const abst = (ax, ay, bx, by) => wurzel((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
    function wuerfel(saat) {
      let a = (saat >>> 0) || 1;
      return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
    }
    // wurf: Er reisst den Pickel nach jedem Hieb ganz unter sich durch und holt
    // so Schwung auf Schwung.
    function pilotNeu(art = {}) {
      const A = { streu: 0, reakt: 0, tempo: 0, zoegern: 0, schwung: false, wurf: false, saat: 1, ...art };
      return { art: A, rnd: wuerfel(A.saat), phase: "zielen", plan: null, planMs: -1e9, pi: 0, wege: null, wi: 0, warte: 0, ux: 0.5, uy: 0.45, nx: 0, ny: 0, rx: 0, ry: 0, seit: 0, besteD: 9, ms: 0, meide: [], want: null, hoch: 0, hochMs: 0, steckt: false, zug: null, wurfW: null };
    }

    const konvex = (a, b) => a.tx * b.ty - a.ty * b.tx < -1e-6;

    // Wie weit das Tier die Wand hinauf ist (s der nächsten Kante).
    function koerperS(S) {
      const n = kern.naechste(S.W, S.x, S.y, 2);
      return n ? n.s : 0;
    }

    // Ein Weg für die Spitze zum Anflugpunkt – direkt oder über einen Punkt in der Luft.
    function spitzenWeg(W, tx, ty, px, py, bx, by) {
      if (!kern.schnitt(W, tx, ty, px, py, false)) return [];
      for (const [vx, vy] of [[-0.55, 0.83], [-0.95, 0.3], [0, 1], [0.55, 0.83], [-0.9, -0.43]]) {
        const ox = bx + vx * 1.2, oy = by + vy * 1.2;
        if (!kern.schnitt(W, tx, ty, ox, oy, false) && !kern.schnitt(W, ox, oy, px, py, false)) return [{ x: ox, y: oy }];
      }
      return null;
    }

    function waehle(S, P) {
      const W = S.W, bx = S.x, by = S.y;
      const sB = koerperS(S);
      const tx = S.x + S.ox, ty = S.y + S.oy;
      let best = null;
      // Hängt oder fällt das Tier, zählt nur, was die Spitze direkt erreicht.
      const direkt = !S.steht;
      const liste = kern.kanten(W, by - L, by + L).filter((E) => kern.haelt(E) && E.s0 + E.len > sB + 0.3).sort((a, b) => b.s0 - a.s0);
      for (const E of liste) {
        if (best && E.s0 + E.len <= best.s) break;
        const n = Math.max(1, Math.ceil(E.len / 0.1));
        const rand = Math.min(0.45, 0.06 / E.len);
        for (let i = n; i >= 0; i -= 1) {
          const t = Math.min(1 - rand, Math.max(rand, i / n));
          const ax = E.x0 + (E.x1 - E.x0) * t, ay = E.y0 + (E.y1 - E.y0) * t;
          const s = E.s0 + E.len * t;
          if ((best && s <= best.s) || s < sB + 0.3) break;
          if (P.meide.some((mm) => mm.bis > P.ms && Math.abs(mm.s - s) < 0.35)) continue;
          if (abst(ax, ay, bx, by) > L - 0.12) continue;
          const px = ax + E.nx * 0.2, py = ay + E.ny * 0.2;
          if (abst(px, py, bx, by) > L - 0.03) continue;
          const hin = kern.schnitt(W, px, py, ax - E.nx * 0.12, ay - E.ny * 0.12);
          if (!hin || hin.e !== E) continue;
          const weg = spitzenWeg(W, tx, ty, px, py, bx, by);
          if (!weg || (direkt && weg.length)) continue;
          best = { s, e: E, x: ax, y: ay, pts: [...weg, { x: px, y: py }, { x: ax - E.nx * 0.12, y: ay - E.ny * 0.12 }] };
          break;
        }
      }
      return best;
    }

    // Der Weg des Tiers zum Ziel um die Kanten herum (höchstens vier Ecken).
    function umweg(W, ax, ay, gx, gy) {
      const pts = [];
      let px = ax, py = ay;
      const benutzt = new Set();
      for (let k = 0; k < 4; k += 1) {
        const h = kern.schnitt(W, px, py, gx, gy, false);
        if (!h) break;
        const E = h.e;
        const cand = [];
        const vor = W.e[E.i - 1], nach = W.e[E.i + 1];
        if (vor && konvex(vor, E) && !benutzt.has(E.i)) cand.push({ v: E.i, x: E.x0, y: E.y0, a: vor, b: E });
        if (nach && konvex(E, nach) && !benutzt.has(E.i + 1)) cand.push({ v: E.i + 1, x: E.x1, y: E.y1, a: E, b: nach });
        if (!cand.length) break;
        cand.sort((c1, c2) => abst(c1.x, c1.y, h.x, h.y) - abst(c2.x, c2.y, h.x, h.y));
        const c = cand[0];
        benutzt.add(c.v);
        let bx = c.a.nx + c.b.nx, by = c.a.ny + c.b.ny;
        const bl = wurzel(bx * bx + by * by) || 1;
        bx /= bl; by /= bl;
        px = c.x + bx * (RB + 0.12);
        py = c.y + by * (RB + 0.12);
        pts.push({ x: px, y: py });
      }
      pts.push({ x: gx, y: gy });
      return pts;
    }

    // Wohin das Tier am Pickel kommt: so weit die Wand hinauf, wie der Arm
    // reicht – am liebsten dorthin, wo es stehen oder sich festkrallen kann.
    function zielKoerper(S, H) {
      const W = S.W;
      let best = null;
      for (const E of kern.kanten(W, H.y - L, H.y + L)) {
        if (E.s0 + E.len < H.s - 1.2 || E.ny < -0.3) continue;
        const wackel = (E.m === "glatt" && E.ny < 0.8) || (E.m === "fels" && E.ny < K.WAND_NY);
        const n = Math.max(1, Math.ceil(E.len / 0.1));
        for (let i = 0; i <= n; i += 1) {
          const t = i / n;
          const s = E.s0 + E.len * t - (wackel ? 0.8 : 0);
          if (best && s <= best.s) continue;
          const cx = E.x0 + (E.x1 - E.x0) * t + E.nx * (RB + 0.04), cy = E.y0 + (E.y1 - E.y0) * t + E.ny * (RB + 0.04);
          const d = abst(cx, cy, H.x, H.y);
          if (d > L - 0.1 || d < K.LMIN + 0.02) continue;
          const nn = kern.naechste(W, cx, cy, 0.8);
          if (nn && nn.d < RB + 0.02) continue;
          best = { s, x: cx, y: cy };
        }
      }
      return best;
    }

    function zugWeg(S, H) {
      const E = H.e;
      let gx, gy;
      const z = zielKoerper(S, H);
      if (z) { gx = z.x; gy = z.y; }
      else if (E.ny > 0.5) { gx = H.x + E.nx * (RB + 0.06) + E.tx * 0.38; gy = H.y + E.ny * (RB + 0.06) + E.ty * 0.38; }
      else if (E.ny > -0.5) { gx = H.x + E.nx * (RB + 0.05); gy = H.y + E.ny * (RB + 0.05) + 0.55; }
      else { gx = H.x + E.nx * (RB + 0.15); gy = H.y + E.ny * (RB + 0.15); }
      return umweg(S.W, S.x, S.y, gx, gy).map((p) => {
        let dx = p.x - H.x, dy = p.y - H.y;
        const d = wurzel(dx * dx + dy * dy) || 1;
        const z = Math.max(K.LMIN + 0.02, Math.min(L - 0.04, d));
        dx *= z / d; dy *= z / d;
        return { x: H.x + dx, y: H.y + dy };
      });
    }

    function planen(S, P) {
      const H = S.haken;
      if (P.phase === "loesen") {
        if (H) {
          P.weg = { x: H.x + H.rx * 0.6, y: H.y + H.ry * 0.6 };
          return { x: P.weg.x - S.x, y: P.weg.y - S.y };
        }
        P.phase = "zielen";
        P.plan = null;
        if (P.art.reakt > 0 && P.weg) { P.warte = P.art.reakt; return { x: P.weg.x - S.x, y: P.weg.y - S.y }; }
      }
      if (H && P.phase !== "ziehen") {
        const sB = koerperS(S);
        if (H.s > sB + 0.15) { P.phase = "ziehen"; P.wege = null; P.warte = P.art.zoegern; return { x: S.ox, y: S.oy }; }
        P.phase = "loesen";
        return { x: S.ox, y: S.oy };
      }
      if (P.phase === "ziehen") {
        if (!H) { P.phase = "zielen"; P.plan = null; return { x: S.ox, y: S.oy }; }
        if (P.art.wurf && !P.wege && P.zug !== H && !P.steckt) {
          // Holt Schwung: den Pickel ganz unter sich durchreissen, wo Platz ist.
          P.zug = H;
          P.wurfW = null;
          P.seit = P.ms;
          for (const [wx, wy] of [[0.25, 0.97], [0, 1], [-0.3, 0.95], [-0.55, 0.83], [0.5, 0.87]]) {
            const x0 = H.x + H.nx * (RB + 0.1), y0 = H.y + H.ny * (RB + 0.1);
            if (kern.schnitt(S.W, x0, y0, H.x + wx * 2.6, H.y + wy * 2.6, false) || kern.schnitt(S.W, S.x, S.y, x0, y0, false)) continue;
            P.wurfW = { x: -wx * L, y: -wy * L };
            break;
          }
        }
        if (P.art.wurf && P.wurfW && P.zug === H) {
          if (P.ms - P.seit < 600) return P.wurfW;
          P.wurfW = null;
        }
        if (!P.wege) { P.wege = zugWeg(S, H); P.wi = 0; P.besteD = 9; P.seit = P.ms; }
        let w = P.wege[P.wi];
        let d = abst(S.x, S.y, w.x, w.y);
        if (d < 0.16 && P.wi < P.wege.length - 1) { P.wi += 1; w = P.wege[P.wi]; P.besteD = 9; P.seit = P.ms; d = abst(S.x, S.y, w.x, w.y); }
        if (d < P.besteD - 0.03) { P.besteD = d; P.seit = P.ms; }
        const v = wurzel(S.vx * S.vx + S.vy * S.vy);
        const fertig = P.wi === P.wege.length - 1 && d < 0.14 && v < 1.2;
        if (fertig || P.ms - P.seit > 420) {
          if (!fertig) P.meide.push({ s: H.s, bis: P.ms + 2500 });
          P.phase = "loesen";
          P.warte = P.art.reakt * 0.4;
        }
        // Nie aus Versehen lösen: den Finger diesseits der Lösegrenze halten.
        let ux = H.x - w.x, uy = H.y - w.y;
        const q = (S.x + ux - H.x) * H.rx + (S.y + uy - H.y) * H.ry - (K.LOS - 0.08);
        if (q > 0) { ux -= q * H.rx; uy -= q * H.ry; }
        return { x: ux, y: uy };
      }
      // Zielen – hängt oder fällt das Tier, öfter neu.
      if (!P.plan || P.ms - P.planMs > (S.steht ? 300 : 100)) { P.plan = waehle(S, P); P.planMs = P.ms; P.pi = 0; }
      const tx = S.x + S.ox, ty = S.y + S.oy;
      if (!P.plan) {
        // Nichts in Reichweite: die Spitze hoch – steckt sie hinter einer Kante, um sie herum.
        const gx = S.x + 0.35, gy = S.y + 1.2;
        if (!kern.schnitt(S.W, tx, ty, gx, gy, false)) return { x: 0.35, y: 1.2 };
        const w = umweg(S.W, tx, ty, gx, gy)[0];
        return { x: w.x - S.x, y: w.y - S.y };
      }
      const pts = P.plan.pts;
      let w = pts[P.pi];
      while (abst(tx, ty, w.x, w.y) < 0.12 && P.pi < pts.length - 1) { P.pi += 1; w = pts[P.pi]; }
      return { x: w.x - S.x, y: w.y - S.y };
    }

    // Was der Pilot mit dem Finger tut – alle drei Schritte gefragt.
    function ziel(S, P) {
      P.ms += K.TAKT_MS * K.EIN;
      P.meide = P.meide.filter((mm) => mm.bis > P.ms);
      let want = P.want || { x: S.ux, y: S.uy };
      if (P.warte > 0 && !(S.wurf > 0)) P.warte -= K.TAKT_MS * K.EIN;
      else want = planen(S, P);
      P.want = want;
      // Am Pickel zieht er ruhig – ausser er will Schwung holen. Kommt er so
      // vier Sekunden lang nicht höher, zieht auch er wieder ruhig.
      if (S.hoch > P.hoch + 0.3) { P.hoch = S.hoch; P.hochMs = P.ms; }
      P.steckt = P.ms - P.hochMs > 4000;
      // Fliegt er mit Wucht hinauf, lässt er sich tragen.
      if (S.wurf > 0 && S.vy > 3) want = { x: -0.45, y: 0.8 };
      const tempo = S.haken && ((!P.art.schwung && !P.art.wurf) || P.steckt) ? Math.min(P.art.tempo || 1e9, K.SCHWUNG_AB * 0.9) : P.art.tempo;
      if (tempo > 0) {
        const dx = want.x - P.ux, dy = want.y - P.uy, d = wurzel(dx * dx + dy * dy), m = tempo * K.TAKT_MS * K.EIN / 1000;
        if (d > m) { P.ux += (dx * m) / d; P.uy += (dy * m) / d; } else { P.ux = want.x; P.uy = want.y; }
      } else { P.ux = want.x; P.uy = want.y; }
      if (P.art.streu > 0) {
        if (P.rnd() < 0.2) {
          const g = () => (P.rnd() + P.rnd() + P.rnd() - 1.5) * 1.41;
          P.rx = g() * P.art.streu;
          P.ry = g() * P.art.streu;
        }
        P.nx += (P.rx - P.nx) * 0.35;
        P.ny += (P.ry - P.ny) * 0.35;
      }
      return { x: P.ux + P.nx, y: P.uy + P.ny };
    }

    return { pilotNeu, ziel, waehle, umweg };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1100;           // so lange steht das Ende, bevor die Tafel kommt
  const TOUCH_PX = 70;            // so viele Bildpunkte Fingerweg sind ein Meter Pickel
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.pickel", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    zeit: 0,
    rest: 0,
    ein: { x: 15, y: 14 },  // der Finger für den Kern (Dreissigstelmeter)
    ziel: { a: 0, b: 0, c: 0 },
    vor: null,              // das Tier einen Schritt zuvor – fürs Bild dazwischen
    teile: [],
    stoss: 0,
    schweif: 0,
    blinzeln: 2,
    neig: 0,
    rastBlitz: { n: 0, t: -9 },
    sekunde: 99,
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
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
  let klWind = null;
  const zeiger = { id: null, px: 0, py: 0, da: false, maus: false, mx: 0, my: 0 };
  const uRoh = { x: 0.5, y: 0.45 };
  const kam = { x: 0, y: 0, da: false };
  let X = (x) => x;
  let Y = (y) => y;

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
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("pickel.wind", { laut: 0.2 }) || null;
  }
  function kulisseAus() {
    klWind?.stop();
    klWind = null;
  }
  function klangTakt() {
    if (!klWind) return;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const h = state.S ? state.S.y : 0;
    const flug = state.S?.wurf > 0 ? clamp(state.S.vy / K.WURF_VMAX, 0, 1) : 0;
    klWind.laut?.(laeuft ? 0.14 + clamp(h / 80, 0, 1) * 0.22 + flug * 0.4 : 0.05);
    klWind.setze?.(clamp(h / 80, 0, 1));
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Eissplitter, Funken, Schneestaub
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    if (state.teile.length > 200) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, t: 0, leben, r, farbe, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 14 });
  }
  function splitter(x, y, nx, ny, n, farbe = null) {
    for (let i = 0; i < n; i += 1) {
      const a = (Math.random() - 0.5) * 2.2;
      const c = Math.cos(a), s = Math.sin(a);
      const v = 1.5 + Math.random() * 3;
      teil("splitter", x, y, (nx * c - ny * s) * v, (nx * s + ny * c) * v + 1, 0.4 + Math.random() * 0.4, 0.03 + Math.random() * 0.035, farbe || (Math.random() < 0.5 ? "#e8f7ff" : "#9fd4f5"));
    }
  }
  function funken(x, y, nx, ny, n) {
    for (let i = 0; i < n; i += 1) teil("funke", x, y, nx * 3 + (Math.random() - 0.5) * 4, ny * 3 + Math.random() * 3, 0.22 + Math.random() * 0.25, 0.018, Math.random() < 0.5 ? "#ffd27a" : "#fff1c2");
  }
  function staub(x, y, n, kraft = 1) {
    for (let i = 0; i < n; i += 1) teil("staub", x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.1, (Math.random() - 0.5) * 2.6 * kraft, Math.random() * 1.6 * kraft, 0.4 + Math.random() * 0.4, 0.03 + Math.random() * 0.04, "rgba(236, 244, 255, 0.55)");
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const p = T[i];
      p.t += dt;
      if (p.t >= p.leben) { T.splice(i, 1); continue; }
      if (p.art === "staub") { p.vx *= 1 - dt * 2.5; p.vy -= dt * 1.2; p.r += dt * 0.08; }
      else { p.vy -= dt * (p.art === "funke" ? 10 : 12); p.vx *= 1 - dt * 0.6; p.w += p.dw * dt; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // Wer hinaufgespickt wird, zieht einen Schweif aus Schnee hinter sich her.
  function schweif(dt) {
    const S = state.S;
    if (!S || !(S.wurf > 0.3) || S.vy < 3 || state.endet) { state.schweif = 0; return; }
    state.schweif += dt * 70;
    for (; state.schweif >= 1; state.schweif -= 1) {
      const k = Math.random() * dt;
      teil("staub", S.x - S.vx * k + (Math.random() - 0.5) * 0.34, S.y - S.vy * k - 0.2, S.vx * 0.12 + (Math.random() - 0.5) * 0.9, S.vy * 0.12, 0.45 + Math.random() * 0.45, 0.05 + Math.random() * 0.06, "rgba(226, 240, 255, 0.7)");
    }
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "hieb") {
        if (e.m === "eis") {
          ton("pickel.eis", { laut: clamp(0.35 + e.v / 20, 0.35, 0.8), hoehe: 0.95 + Math.random() * 0.15 }, 50);
          splitter(e.x, e.y, e.nx, e.ny, 7);
        } else {
          ton("pickel.fels", { laut: 0.5, hoehe: 1.2 }, 50);
          splitter(e.x, e.y, e.nx, e.ny, 4, "#f4f8ff");
          funken(e.x, e.y, e.nx, e.ny, 5);
        }
        state.stoss = Math.max(state.stoss, 0.15);
        kids()?.vibrate?.(8);
      } else if (e.art === "kratz") {
        ton("pickel.rutsch", { laut: 0.3 }, 140);
        if (e.m === "glatt") splitter(e.x, e.y, 0, 1, 2, "#bff3f5");
        else funken(e.x, e.y, 0, 1, 2);
      } else if (e.art === "los") {
        if (e.wucht > 0.3) {
          // Mit der Wucht vom letzten Mal: Es wird hinaufgespickt.
          ton("pickel.wurf", { laut: 0.35 + 0.5 * e.wucht, hoehe: 0.8 + 0.4 * e.wucht }, 0);
          ton("pickel.los", { laut: 0.6, hoehe: 1.25 }, 0);
          splitter(e.x, e.y, 0, 1, 10 + Math.round(12 * e.wucht));
          staub(S.x, S.y - K.RB, 8 + Math.round(12 * e.wucht), 1.5);
          state.stoss = Math.max(state.stoss, 0.55 * e.wucht);
          kids()?.vibrate?.([10, 20, 30]);
        } else if (e.schwung >= K.REISS) {
          // Mit Schwung ausgerissen: Eis stiebt, und das Tier fliegt.
          ton("pickel.los", { laut: 0.55, hoehe: 1.25 }, 80);
          splitter(e.x, e.y, 0, 1, 6);
          staub(e.x, e.y, 5, 0.8);
          kids()?.vibrate?.(12);
        } else ton("pickel.los", { laut: 0.25 }, 80);
      } else if (e.art === "landung") {
        ton("pickel.landung", { laut: clamp(e.v / 9, 0.2, 0.6) }, 120);
        staub(e.x, e.y, 3 + Math.round(e.v));
      } else if (e.art === "sturz") {
        ton("pickel.sturz", { laut: 0.75 }, 200);
        staub(e.x, e.y, 16, 1.6);
        state.stoss = 0.7;
        kids()?.vibrate?.([20, 30, 40]);
      } else if (e.art === "rast") {
        ton("pickel.rast", { laut: 0.55 }, 0);
        state.rastBlitz = { n: e.n, t: state.zeit };
      } else if (e.art === "ende") {
        rundeAus(state.phase === "zuschauen");
      }
    }
  }

  // Die Zeit ist um.
  function rundeAus(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | K.END });
    state.endet = state.zeit || 1e-3;
    state.grund = "zeit";
    ton("pickel.ende", { laut: 0.7 }, 0);
    kids()?.vibrate?.(30);
    if (nurBild) return;
    zeiger.da = false;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
    return S;
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // Die Maus führt den Pickel genau dorthin, wo sie steht (vom Tier aus); der
  // Finger verschiebt ihn um seinen Weg, wo auch immer er liegt.
  function mausLesen() {
    if (!zeiger.maus || !view.s) return;
    const o = tierOrt();
    const sx = X(o.x) / view.dpr, sy = Y(o.y) / view.dpr;
    let ux = (zeiger.mx - sx) / view.s, uy = -(zeiger.my - sy) / view.s;
    const l = Math.sqrt(ux * ux + uy * uy);
    if (l > K.L) { ux *= K.L / l; uy *= K.L / l; }
    uRoh.x = ux;
    uRoh.y = uy;
  }

  function fingerLesen() {
    const S = state.S;
    let u;
    if (state.autopilot) u = pilot.ziel(S, state.autopilot);
    else { mausLesen(); u = uRoh; }
    state.ein = kern.eingabe(u);
    state.ziel = { a: Math.round(S.x * 10), b: Math.round(S.y * 10), c: kern.kode(state.ein) };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    if (!state.vor) state.vor = { x: 0, y: 0, ox: 0, oy: 0 };
    state.vor.x = S.x;
    state.vor.y = S.y;
    state.vor.ox = S.ox;
    state.vor.oy = S.oy;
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
      kern.schritt(S, state.ein);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    teileTakt(dt);
    schweif(dt);
    state.blinzeln -= dt;
    if (state.blinzeln < -0.12) state.blinzeln = 2 + Math.random() * 3;
    const S = state.S;
    const o = tierOrt();
    const ziel = clamp(-o.ox * 0.22, -0.35, 0.35) + (S.haken ? 0 : clamp(-S.vx * 0.03, -0.2, 0.2));
    state.neig += (ziel - state.neig) * Math.min(1, dt * 8);
    // Die letzten fünf Sekunden ticken.
    if ((state.phase === "spiel" || state.phase === "zuschauen") && !state.endet) {
      const rest = Math.ceil((K.RUNDE_MS - S.ms) / 1000);
      if (rest !== state.sekunde) {
        state.sekunde = rest;
        if (rest <= 5 && rest >= 1) ton("pickel.tick", { laut: 0.4 }, 0);
      }
    }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende steht das Bild noch einen Moment; die Aufzeichnung hält
    // so lange den letzten Ort fest.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | K.END });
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
  // s: CSS-Pixel je Meter, m: Bildpunkte je Meter; bx, by: wo das Tier im Bild steht.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 60, m: 60, hoch: false, bx: 0, by: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "pkl-platz");
    feld = shell.el("div", "pkl-feld");
    canvas = document.createElement("canvas");
    canvas.className = "pkl-canvas";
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
    const nutz = cssH - frei;
    const s = view.hoch ? Math.min(cssW / 6.2, nutz / 9) : Math.min(nutz / 8.6, cssW / 8);
    view.s = s;
    view.m = s * dpr;
    view.bx = Math.round(view.pw * (view.hoch ? 0.4 : 0.42));
    view.by = Math.round((frei + nutz * 0.6) * dpr);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    kacheln.clear();
    bau = null;
    himmel.bild = null;
    ferne.bild = null;
    figuren.clear();
    promptSetzen();
  }

  // Die Kamera folgt dem Tier, mit einem Hauch Verzögerung.
  function kameraTakt(dt) {
    const S = state.S;
    if (!S || !view.pw) return;
    const o = tierOrt();
    if (!kam.da) { kam.x = o.x; kam.y = Math.max(o.y, (view.ph - view.m * 1.4 - view.by) / view.m); kam.da = true; }
    const k = Math.min(1, dt * 12);
    kam.x += (o.x - kam.x) * k;
    kam.y += (o.y - kam.y) * k;
    // Vom Talboden bleibt nur ein Streifen im Bild – darüber die Wand.
    kam.y = Math.max(kam.y, (view.ph - view.m * 1.4 - view.by) / view.m);
  }

  // Wo das Tier und die Spitze im Bild sind: zwischen dem letzten und dem jetzigen Schritt.
  function tierOrt() {
    const S = state.S;
    const V = state.vor;
    if (!V || state.phase !== "spiel" || state.endet) return { x: S.x, y: S.y, ox: S.ox, oy: S.oy };
    const k = clamp(state.rest / K.TAKT_MS, 0, 1);
    return { x: V.x + (S.x - V.x) * k, y: V.y + (S.y - V.y) * k, ox: V.ox + (S.ox - V.ox) * k, oy: V.oy + (S.oy - V.oy) * k };
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes – auf dem iPhone rastert der Prozessor jede Fläche, darum
  // liegen Himmel, Gipfel und Wand als fertige Bilder bereit und werden 1:1
  // aufgelegt.
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function hash01(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function zufallVon(saat) {
    let a = (saat >>> 0) || 7;
    return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; };
  }
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = (c, a = 1) => (a >= 1 ? `rgb(${c[0]}, ${c[1]}, ${c[2]})` : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`);

  // Die Stimmung: unten Abendrot, oben tiefe Nacht mit Nordlicht.
  function stimmung(h) {
    const k = clamp(h / 45, 0, 1);
    return {
      k,
      oben: mix([24, 28, 70], [6, 9, 28], k),
      mitte: mix([70, 58, 120], [18, 26, 66], k),
      unten: mix([232, 136, 128], [44, 62, 112], k),
      glut: mix([255, 168, 120], [90, 130, 190], k),
      nord: 0.08 + k * 0.32,
    };
  }

  // Der Himmel wechselt auf den ersten 45 Metern zwölfmal die Stimmung. Der
  // nächste entsteht Schritt für Schritt auf einem zweiten Bild (himmelMalen,
  // yield), derweil steht noch der alte da – sonst hinge das Spiel jedes Mal
  // kurz. Die Schritte wechseln sich mit denen der Wand ab (kachelVorrat),
  // und nach jedem Himmel ist ein paar Bilder Pause.
  const himmel = { bild: null, stufe: -1, neben: null, bau: null, pause: 0 };
  let bildNr = 0;
  function zeichneHimmel(h) {
    const stufe = Math.round(clamp(h / 45, 0, 1) * 12);
    if (!himmel.bild) {
      himmel.bild = leinwand(view.pw, view.ph);
      himmel.neben = leinwand(view.pw, view.ph);
      himmel.bau = null;
      himmel.stufe = stufe;
      for (const schritt of himmelMalen(himmel.bild, stufe)) void schritt;
    } else if (himmel.pause > 0) himmel.pause -= 1;
    else if (bildNr % 2 === 0 && (himmel.bau || himmel.stufe !== stufe)) {
      himmel.bau ||= { stufe, schritte: himmelMalen(himmel.neben, stufe) };
      if (malSchritt(himmel.bau.schritte)) {
        [himmel.bild, himmel.neben] = [himmel.neben, himmel.bild];
        himmel.stufe = himmel.bau.stufe;
        himmel.bau = null;
        himmel.pause = 40;
      }
    }
    g.drawImage(himmel.bild, 0, 0);
  }

  // Ein Schritt eines Bildes, das nebenher entsteht; true, wenn es fertig ist.
  // Der Browser malt sonst erst, wenn das Bild gebraucht wird – alles auf
  // einmal. Ein Punkt daraus, irgendwohin gelegt, und er malt jetzt.
  const tupfer = leinwand(1, 1).getContext("2d");
  function malSchritt(schritte) {
    const { value, done } = schritte.next();
    if (value) tupfer.drawImage(value, 0, 0, 1, 1, 0, 0, 1, 1);
    return done;
  }

  function* himmelMalen(c, stufe) {
    const F = stimmung((stufe / 12) * 45);
    const w = view.pw, hh = view.ph;
    const k = c.getContext("2d");
    const lg = k.createLinearGradient(0, 0, 0, hh);
    lg.addColorStop(0, rgb(F.oben));
    lg.addColorStop(0.55, rgb(F.mitte));
    lg.addColorStop(1, rgb(F.unten));
    k.fillStyle = lg;
    k.fillRect(0, 0, w, hh);
    yield c;
    // Sterne
    const r = zufallVon(77);
    const n = Math.round((w * hh) / 5200);
    for (let i = 0; i < n; i += 1) {
      const x = r() * w, y = r() * hh * 0.75, s = (0.5 + r() * 1.3) * view.dpr * 0.6;
      k.globalAlpha = (0.25 + r() * 0.75) * (0.3 + F.k * 0.7) * (1 - y / (hh * 0.85));
      k.fillStyle = r() < 0.15 ? "#ffe9c8" : "#eef4ff";
      k.fillRect(x, y, s, s);
    }
    k.globalAlpha = 1;
    yield c;
    // Nordlicht: grüne Vorhänge
    const nr = zufallVon(19);
    k.globalCompositeOperation = "lighter";
    for (let v = 0; v < 3; v += 1) {
      const y0 = hh * (0.12 + v * 0.07), amp = hh * 0.05, breit = hh * (0.18 + nr() * 0.08);
      const ph = nr() * 6;
      let n = 0;
      for (let x = -20; x < w + 20; x += Math.max(2, Math.round(3 * view.dpr))) {
        if ((n += 1) % 48 === 0) yield c;
        const y = y0 + Math.sin(x / (w * 0.22) + ph) * amp + Math.sin(x / (w * 0.07) + ph * 2) * amp * 0.25;
        const gr = k.createLinearGradient(0, y, 0, y + breit);
        const a = F.nord * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(x / (w * 0.05) + v))) * 0.5;
        gr.addColorStop(0, "rgba(80, 255, 170, 0)");
        gr.addColorStop(0.25, `rgba(80, 255, 170, ${a})`);
        gr.addColorStop(1, "rgba(60, 120, 255, 0)");
        k.fillStyle = gr;
        k.fillRect(x, y, Math.max(2, Math.round(3 * view.dpr)), breit);
      }
    }
    k.globalCompositeOperation = "source-over";
    // Der Mond
    const mx = w * 0.8, my = hh * 0.17, mr = Math.min(w, hh) * 0.045;
    const halo = k.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 6);
    halo.addColorStop(0, "rgba(255, 250, 230, 0.35)");
    halo.addColorStop(1, "rgba(255, 250, 230, 0)");
    k.fillStyle = halo;
    k.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
    k.fillStyle = "#fbf6e4";
    k.beginPath();
    k.arc(mx, my, mr, 0, TAU);
    k.fill();
    k.fillStyle = "rgba(200, 190, 160, 0.35)";
    [[-0.3, -0.2, 0.25], [0.25, 0.1, 0.18], [-0.05, 0.35, 0.14]].forEach(([dx, dy, rr]) => {
      k.beginPath();
      k.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU);
      k.fill();
    });
    return c;
  }

  // Zwei Bergketten und das Nebelmeer, je eine Kachel, die waagrecht wiederholt wird.
  const ferne = { bild: null };
  function ferneMalen() {
    const w = Math.round(view.pw * 1.3), m = view.m;
    const hoch = Math.round(Math.min(view.ph * 0.55, 9 * m));
    const mach = (saat, spitzen, hfak, farbe1, farbe2, schnee) => {
      const c = leinwand(w, hoch);
      const k = c.getContext("2d");
      const r = zufallVon(saat);
      const pts = [];
      // Im Hochformat weniger Spitzen, sonst stehen sie wie Nadeln.
      const n = Math.max(2, Math.round(spitzen * Math.min(1, w / hoch / 2.2)));
      for (let i = 0; i <= n; i += 1) pts.push({ x: (i / n) * w, y: hoch * (1 - hfak * (0.45 + r() * 0.55)) });
      pts[n].y = pts[0].y;
      // Zwischen den Spitzen: Sättel; dann jede Strecke fein zerklüftet.
      const grob = [];
      const sattel = [];
      for (let i = 0; i < n; i += 1) {
        const a = pts[i], b = pts[i + 1];
        const sx = a.x + (b.x - a.x) * (0.35 + r() * 0.3), sy = Math.max(a.y, b.y) + hoch * hfak * (0.18 + r() * 0.2);
        grob.push(a, { x: sx, y: sy });
        sattel.push({ x: sx, y: sy });
      }
      grob.push(pts[n]);
      const zack = (a, b, tiefe, l) => {
        if (tiefe === 0) { l.push(b); return; }
        const d = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
        const mid = { x: (a.x + b.x) / 2 + (r() - 0.5) * d * 0.06, y: (a.y + b.y) / 2 + (r() - 0.5) * d * 0.13 };
        zack(a, mid, tiefe - 1, l);
        zack(mid, b, tiefe - 1, l);
      };
      const linie = [grob[0]];
      for (let i = 0; i < grob.length - 1; i += 1) zack(grob[i], grob[i + 1], 5, linie);
      const lg = k.createLinearGradient(0, hoch * (1 - hfak), 0, hoch);
      lg.addColorStop(0, farbe1);
      lg.addColorStop(1, farbe2);
      k.fillStyle = lg;
      k.beginPath();
      k.moveTo(0, hoch);
      linie.forEach((p) => k.lineTo(p.x, p.y));
      k.lineTo(w, hoch);
      k.closePath();
      k.fill();
      if (schnee) {
        // Mondlicht auf den Flanken links der Spitzen, nach unten verlaufend;
        // die rechte Grenze ist eine gezackte Falllinie.
        k.save();
        k.clip();
        for (let i = 0; i < n; i += 1) {
          const a = pts[i];
          const links = i > 0 ? sattel[i - 1] : { x: a.x - (sattel[0].x - a.x), y: sattel[0].y };
          const unten = { x: a.x + hoch * (0.02 + r() * 0.05), y: Math.max(links.y, a.y + hoch * (0.4 + r() * 0.15)) };
          const fall = [a];
          zack(a, unten, 4, fall);
          const sg = k.createLinearGradient(0, a.y, 0, unten.y);
          sg.addColorStop(0, schnee);
          sg.addColorStop(1, "rgba(200, 214, 250, 0)");
          k.fillStyle = sg;
          k.beginPath();
          k.moveTo(links.x, links.y);
          k.lineTo(a.x, a.y);
          fall.forEach((p) => k.lineTo(p.x, p.y));
          k.closePath();
          k.fill();
        }
        k.restore();
      }
      return c;
    };
    const fern = mach(5, 6, 0.75, "#5a6aa4", "#2a3466", "rgba(235, 240, 255, 0.55)");
    const nah = mach(9, 4, 0.5, "#2b3560", "#141a38", "rgba(210, 222, 255, 0.28)");
    // Das Tal: Wald und die Lichter eines Dorfs.
    const tal = leinwand(w, Math.round(2.2 * m));
    {
      const k = tal.getContext("2d");
      const r = zufallVon(31);
      k.fillStyle = "#0d1228";
      k.fillRect(0, tal.height * 0.35, w, tal.height);
      for (let x = 0; x < w; x += m * 0.18) {
        const hh = tal.height * (0.25 + r() * 0.25);
        k.beginPath();
        k.moveTo(x - m * 0.12, tal.height * 0.62);
        k.lineTo(x, tal.height * 0.62 - hh);
        k.lineTo(x + m * 0.12, tal.height * 0.62);
        k.fill();
      }
      for (let i = 0; i < 26; i += 1) {
        const x = r() * w, y = tal.height * (0.66 + r() * 0.25);
        k.fillStyle = r() < 0.7 ? "rgba(255, 206, 120, 0.9)" : "rgba(255, 240, 200, 0.8)";
        k.fillRect(x, y, Math.max(1, m * 0.035), Math.max(1, m * 0.03));
      }
    }
    // Das Nebelmeer.
    const nebel = leinwand(w, Math.round(1.6 * m));
    {
      const k = nebel.getContext("2d");
      const r = zufallVon(13);
      for (let i = 0; i < 40; i += 1) {
        const x = r() * w, y = nebel.height * (0.35 + r() * 0.4), rr = m * (0.4 + r() * 0.7);
        const rg = k.createRadialGradient(x, y, 0, x, y, rr);
        rg.addColorStop(0, "rgba(200, 214, 250, 0.33)");
        rg.addColorStop(1, "rgba(200, 214, 250, 0)");
        k.fillStyle = rg;
        k.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
    }
    ferne.bild = { fern, nah, tal, nebel, w, hoch };
  }

  function zeichneFerne() {
    if (!ferne.bild) ferneMalen();
    const B = ferne.bild, m = view.m;
    const lege = (bild, par, y, unten) => {
      const off = -((((kam.x * m * par) % B.w) + B.w) % B.w);
      for (let x = off; x < view.pw; x += B.w) g.drawImage(bild, Math.round(x), Math.round(y));
      if (unten) {
        const yb = Math.round(y + bild.height);
        if (yb < view.ph) { g.fillStyle = unten; g.fillRect(0, yb, view.pw, view.ph - yb); }
      }
    };
    // Mit der Höhe sinken die Ketten (je ferner, desto langsamer).
    const basis = view.ph * 0.64;
    lege(B.fern, 0.03, basis - B.hoch + kam.y * m * 0.035, "#2a3466");
    lege(B.nah, 0.08, basis - B.hoch * 0.62 + kam.y * m * 0.09 + m * 0.6, "#141a38");
    const ty = Y(-1.6) * 0.25 + (basis + m * 0.8 + kam.y * m * 0.2) * 0.75;
    lege(B.tal, 0.18, ty, "#0d1228");
    lege(B.nebel, 0.3, ty - B.nebel.height * 0.55 + kam.y * m * 0.08, null);
  }

  // Die Wand: Kacheln zu fünf Metern Höhe, einmal gemalt.
  const KACHEL_H = 5;
  // Eine Kachel zu malen dauert länger als ein Bild. Darum entstehen die
  // nächsten zwei über dem Bild auf Vorrat, je Bild ein Schritt (kachelMalen,
  // yield) – wer hinaufgespickt wird, fliegt in einer Drittelsekunde an einer
  // vorbei. Fehlt trotzdem eine, die schon zu sehen ist, wird sie sofort
  // fertig gemalt.
  const kacheln = new Map();
  let bau = null;         // die Kachel, die gerade entsteht: { k, schritte }
  const FELS = ["#46506e", "#333b58", "#252b44"];
  function kachelHolen(k) {
    if (!kacheln.has(k)) {
      const schritte = bau?.k === k ? bau.schritte : kachelMalen(k);
      while (!schritte.next().done);
      if (bau?.k === k) bau = null;
    }
    return kacheln.get(k);
  }
  function kachelVorrat(k1) {
    if (!bau) {
      const k = kacheln.has(k1 + 1) ? k1 + 2 : k1 + 1;
      if (kacheln.has(k)) return;
      bau = { k, schritte: kachelMalen(k) };
    }
    if (malSchritt(bau.schritte)) bau = null;
  }
  function* kachelMalen(k) {
    const S = state.S, W = S.W, m = view.m;
    kern.weltBis(W, (k + 2) * KACHEL_H);
    const y0 = k * KACHEL_H, y1 = y0 + KACHEL_H;
    const nah = kern.kanten(W, y0 - 3, y1 + 3);
    let ia = 1e9, ib = -1, xa = 1e9, xb = -1e9;
    for (const E of nah) {
      ia = Math.min(ia, E.i);
      ib = Math.max(ib, E.i);
      if (Math.max(E.y0, E.y1) >= y0 - 1.5 && Math.min(E.y0, E.y1) <= y1 + 1.5) {
        xa = Math.min(xa, Math.max(E.x0, -4), Math.max(E.x1, -4));
        xb = Math.max(xb, E.x0, E.x1);
      }
    }
    if (ib < 0) { ia = 0; ib = 0; xa = -2; xb = 2; }
    xa = Math.floor(xa - 2.2);
    xb = Math.ceil(xb + 3.5);
    const c = leinwand((xb - xa) * m, KACHEL_H * m + 2);
    const z = c.getContext("2d");
    z.setTransform(m, 0, 0, -m, -xa * m, y1 * m);
    const kette = W.e.slice(ia, ib + 1);
    const pfad = () => {
      z.beginPath();
      z.moveTo(kette[0].x0, kette[0].y0);
      kette.forEach((E) => z.lineTo(E.x1, E.y1));
      const l = kette[kette.length - 1];
      z.lineTo(xb + 30, l.y1);
      z.lineTo(xb + 30, kette[0].y0 - 30);
      z.lineTo(kette[0].x0, kette[0].y0 - 30);
      z.closePath();
    };
    // Der Fels: dunkel, nach innen dunkler.
    pfad();
    z.fillStyle = FELS[2];
    z.fill();
    yield c;
    z.save();
    z.clip();
    // Zur Oberfläche hin heller: breite Striche längs der Kante (über die
    // Kachelgrenze hinweg gleich, darum ohne Nähte).
    z.lineJoin = "round";
    z.lineCap = "round";
    for (const [b, f, a] of [[3.2, FELS[1], 0.55], [1.7, FELS[1], 0.7], [0.8, FELS[0], 0.6]]) {
      z.globalAlpha = a;
      z.strokeStyle = f;
      z.lineWidth = b;
      z.beginPath();
      z.moveTo(kette[0].x0, kette[0].y0);
      kette.forEach((E) => z.lineTo(E.x1, E.y1));
      z.stroke();
      yield c;
    }
    z.globalAlpha = 1;
    const r = zufallVon(k * 977 + 13);
    // Schichten und Risse
    for (let i = 0; i < 22; i += 1) {
      const y = y0 - 1 + r() * (KACHEL_H + 2), x = xa + r() * (xb - xa);
      const l = 0.8 + r() * 2.5, sch = (r() - 0.3) * 0.25;
      z.strokeStyle = r() < 0.5 ? "rgba(120, 134, 170, 0.22)" : "rgba(12, 14, 30, 0.35)";
      z.lineWidth = 0.025 + r() * 0.05;
      z.beginPath();
      z.moveTo(x, y);
      z.lineTo(x + l * 0.5, y + sch * l * 0.5 + (r() - 0.5) * 0.1);
      z.lineTo(x + l, y + sch * l);
      z.stroke();
    }
    for (let i = 0; i < 260; i += 1) {
      const x = xa + r() * (xb - xa), y = y0 - 1 + r() * (KACHEL_H + 2);
      z.fillStyle = r() < 0.5 ? "rgba(150, 165, 200, 0.18)" : "rgba(10, 12, 26, 0.25)";
      const s = 0.02 + r() * 0.05;
      z.fillRect(x, y, s, s);
    }
    yield c;
    // Die Haut der Wand: Eis, Glatteis, Fels – nach innen.
    z.lineCap = "butt";
    kette.forEach((E) => {
      if (E.m === "eis") {
        const mx = (E.x0 + E.x1) / 2, my = (E.y0 + E.y1) / 2;
        const gr = z.createLinearGradient(mx + E.nx * 0.02, my + E.ny * 0.02, mx - E.nx * 0.3, my - E.ny * 0.3);
        gr.addColorStop(0, "#e9f7ff");
        gr.addColorStop(0.45, "#a9d6f2");
        gr.addColorStop(1, "rgba(110, 160, 210, 0)");
        z.strokeStyle = gr;
        z.lineWidth = 0.62;
        z.beginPath();
        z.moveTo(E.x0, E.y0);
        z.lineTo(E.x1, E.y1);
        z.stroke();
      } else if (E.m === "glatt") {
        const mx = (E.x0 + E.x1) / 2, my = (E.y0 + E.y1) / 2;
        const gr = z.createLinearGradient(mx, my, mx - E.nx * 0.28, my - E.ny * 0.28);
        gr.addColorStop(0, "#9ff0ee");
        gr.addColorStop(0.5, "#2fa7bd");
        gr.addColorStop(1, "rgba(20, 90, 130, 0)");
        z.strokeStyle = gr;
        z.lineWidth = 0.56;
        z.beginPath();
        z.moveTo(E.x0, E.y0);
        z.lineTo(E.x1, E.y1);
        z.stroke();
      } else {
        z.strokeStyle = "rgba(140, 152, 190, 0.5)";
        z.lineWidth = 0.08;
        z.beginPath();
        z.moveTo(E.x0, E.y0);
        z.lineTo(E.x1, E.y1);
        z.stroke();
      }
    });
    yield c;
    // Glanz auf dem Glatteis, Kratzer im Eis.
    kette.forEach((E) => {
      const n = Math.floor(E.len / 0.22);
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n, x = E.x0 + (E.x1 - E.x0) * t, y = E.y0 + (E.y1 - E.y0) * t;
        const rr = hash01(E.i * 31 + i);
        if (E.m === "glatt") {
          z.strokeStyle = `rgba(255, 255, 255, ${0.35 + rr * 0.4})`;
          z.lineWidth = 0.025;
          z.beginPath();
          z.moveTo(x - E.nx * 0.03 - E.tx * 0.05, y - E.ny * 0.03 - E.ty * 0.05);
          z.lineTo(x - E.nx * 0.2 + E.tx * 0.06, y - E.ny * 0.2 + E.ty * 0.06);
          z.stroke();
        } else if (E.m === "eis" && rr < 0.55) {
          z.strokeStyle = "rgba(255, 255, 255, 0.5)";
          z.lineWidth = 0.015;
          z.beginPath();
          z.moveTo(x - E.nx * 0.04, y - E.ny * 0.04);
          z.lineTo(x - E.nx * (0.08 + rr * 0.12) + E.tx * 0.04, y - E.ny * (0.08 + rr * 0.12) + E.ty * 0.04);
          z.stroke();
        }
      }
    });
    z.restore();
    yield c;
    z.lineCap = "round";
    // Schnee auf allem, was nach oben schaut; Mondlicht auf den Kanten.
    kette.forEach((E) => {
      if (E.ny > 0.6 && E.m !== "glatt") {
        z.strokeStyle = "rgba(120, 150, 200, 0.6)";
        z.lineWidth = 0.13;
        z.beginPath();
        z.moveTo(E.x0, E.y0 - 0.02);
        z.lineTo(E.x1, E.y1 - 0.02);
        z.stroke();
        z.strokeStyle = "#f3f8ff";
        z.lineWidth = 0.1;
        z.beginPath();
        z.moveTo(E.x0, E.y0 + 0.01);
        z.lineTo(E.x1, E.y1 + 0.01);
        z.stroke();
      } else if (E.m !== "fels") {
        z.strokeStyle = E.m === "glatt" ? "rgba(220, 255, 255, 0.95)" : "rgba(255, 255, 255, 0.85)";
        z.lineWidth = 0.025;
        z.beginPath();
        z.moveTo(E.x0, E.y0);
        z.lineTo(E.x1, E.y1);
        z.stroke();
      }
    });
    // Eiszapfen unter den Dächern und Überhängen.
    kette.forEach((E) => {
      if (E.ny > -0.5) return;
      const n = Math.floor(E.len / 0.13);
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n, x = E.x0 + (E.x1 - E.x0) * t, y = E.y0 + (E.y1 - E.y0) * t;
        const l = 0.08 + hash01(E.i * 7 + i * 3) * 0.28;
        const gr = z.createLinearGradient(x, y, x, y - l);
        gr.addColorStop(0, "rgba(220, 244, 255, 0.95)");
        gr.addColorStop(1, "rgba(150, 210, 245, 0.3)");
        z.fillStyle = gr;
        z.beginPath();
        z.moveTo(x - 0.035, y + 0.01);
        z.lineTo(x + 0.035, y + 0.01);
        z.lineTo(x, y - l);
        z.closePath();
        z.fill();
      }
    });
    // Die Rastbänder: ein Pfahl mit Fähnchen (der Text kommt beim Zeichnen).
    W.rast.forEach((R) => {
      if (R.y < y0 - 2 || R.y > y1 + 2) return;
      const x = R.x + 0.35;
      z.fillStyle = "#6b4a2e";
      z.fillRect(x - 0.03, R.y, 0.06, 1.15);
      z.fillStyle = "#e5483b";
      z.beginPath();
      z.moveTo(x + 0.03, R.y + 1.12);
      z.lineTo(x + 0.62, R.y + 0.98);
      z.lineTo(x + 0.03, R.y + 0.82);
      z.closePath();
      z.fill();
    });
    kacheln.set(k, { c, xa, xb, y0, y1 });
    if (kacheln.size > 7) {
      // Weg kommt, was am weitesten vom Bild liegt.
      const mitte = kam.y / KACHEL_H - 0.5;
      let fern = k, d = -1;
      for (const n of kacheln.keys()) if (n !== k && Math.abs(n - mitte) > d) { d = Math.abs(n - mitte); fern = n; }
      kacheln.delete(fern);
    }
    return c;
  }

  function zeichneWand() {
    const m = view.m;
    const yo = kam.y + view.by / m, yu = kam.y - (view.ph - view.by) / m;
    const k0 = Math.max(0, Math.floor(yu / KACHEL_H)), k1 = Math.floor(yo / KACHEL_H);
    // Unter dem Talboden: Schnee bis zum Rand.
    const yb = Y(0);
    if (yb < view.ph) {
      g.fillStyle = "#b9c9e6";
      g.fillRect(0, Math.round(yb), view.pw, Math.ceil(view.ph - yb));
      g.fillStyle = "#dbe6f8";
      g.fillRect(0, Math.round(yb), view.pw, Math.max(1, Math.round(m * 0.12)));
      g.fillStyle = "rgba(110, 140, 200, 0.35)";
      g.fillRect(0, Math.round(yb), view.pw, Math.max(1, Math.round(m * 0.05)));
    }
    for (let k = k0; k <= k1; k += 1) {
      const t = kachelHolen(k);
      const x = Math.round(X(t.xa)), y = Math.round(Y(t.y1));
      g.drawImage(t.c, x, y);
      const rx = x + t.c.width;
      if (rx < view.pw) {
        g.fillStyle = FELS[2];
        g.fillRect(rx, y, view.pw - rx, Math.round(KACHEL_H * m) + 1);
      }
    }
    if (bildNr % 2) kachelVorrat(k1);
  }

  // Das Glühen am Rastband: ein weicher, warmer Fleck, einmal gemalt.
  let glut = null;
  function glutBild() {
    if (glut) return glut;
    const n = 128;
    glut = leinwand(n, n);
    const k = glut.getContext("2d");
    const rg = k.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    rg.addColorStop(0, "rgba(255, 226, 150, 0.85)");
    rg.addColorStop(0.35, "rgba(255, 196, 110, 0.35)");
    rg.addColorStop(1, "rgba(255, 180, 90, 0)");
    k.fillStyle = rg;
    k.fillRect(0, 0, n, n);
    return glut;
  }

  // Die Schrift auf den Fähnchen.
  function zeichneRastSchilder() {
    const W = state.S.W, m = view.m, d = view.dpr;
    g.font = `800 ${Math.round(Math.max(10, m * 0.12 / d) * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    W.rast.forEach((R) => {
      const x = X(R.x + 0.4), y = Y(R.y + 0.98);
      if (y < -40 || y > view.ph + 40 || x > view.pw + 40) return;
      const blitz = state.rastBlitz.n === R.n ? clamp(1 - (state.zeit - state.rastBlitz.t) / 1.2, 0, 1) : 0;
      if (blitz > 0) {
        // Ein warmes Glühen um das Fähnchen, vorgemalt und aufgehellt.
        const gl = glutBild();
        const r = m * (0.55 + (1 - blitz) * 0.7);
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = blitz * 0.8;
        g.drawImage(gl, x + m * 0.2 - r, y - r, 2 * r, 2 * r);
        g.restore();
      }
      g.fillStyle = "#ffffff";
      g.fillText(`${R.n * K.RAST} m`, x, y);
    });
  }

  // --- Das Murmeltier: vorgemalt in drei Mienen, Arme und Pickel frisch.
  const figuren = new Map();
  function figurBild(key, malen) {
    let b = figuren.get(key);
    if (b) return b;
    const m = view.m;
    const w = Math.ceil(1.1 * m), h = Math.ceil(1.15 * m);
    b = leinwand(w, h);
    const k = b.getContext("2d");
    k.setTransform(m, 0, 0, -m, w / 2, h * 0.62);
    malen(k);
    figuren.set(key, b);
    return b;
  }

  function ellipse(k, x, y, rx, ry, w = 0) {
    k.beginPath();
    k.ellipse(x, y, rx, ry, w, 0, TAU);
  }

  function maleTier(k, miene, geist = false) {
    const fell = geist ? "#d9c7ff" : "#8c6a49";
    const dunkel = geist ? "#b9a6e8" : "#5d4430";
    const bauch = geist ? "#efe6ff" : "#d2b48c";
    // Schwanz
    k.fillStyle = dunkel;
    ellipse(k, -0.27, -0.13, 0.13, 0.07, -0.5);
    k.fill();
    // Füsse
    ellipse(k, -0.11, -0.27, 0.08, 0.045);
    k.fill();
    ellipse(k, 0.11, -0.28, 0.08, 0.045);
    k.fill();
    // Körper
    k.fillStyle = fell;
    ellipse(k, 0, -0.02, 0.26, 0.29);
    k.fill();
    if (!geist) {
      k.fillStyle = "rgba(255, 236, 210, 0.18)";
      ellipse(k, -0.08, 0.06, 0.14, 0.18, 0.4);
      k.fill();
    }
    k.fillStyle = bauch;
    ellipse(k, 0.07, -0.06, 0.14, 0.2);
    k.fill();
    // Kopf
    k.fillStyle = fell;
    k.beginPath();
    k.arc(0.07, 0.3, 0.155, 0, TAU);
    k.fill();
    k.fillStyle = dunkel;
    k.beginPath();
    k.arc(-0.05, 0.4, 0.045, 0, TAU);
    k.fill();
    // Schnauze, Nase, Zähne
    k.fillStyle = bauch;
    ellipse(k, 0.19, 0.25, 0.085, 0.065);
    k.fill();
    k.fillStyle = "#2a1d14";
    ellipse(k, 0.265, 0.285, 0.028, 0.022);
    k.fill();
    if (!geist) {
      k.fillStyle = "#fffaf0";
      k.fillRect(0.205, 0.17, 0.022, 0.04);
      k.fillRect(0.229, 0.17, 0.022, 0.04);
      if (miene === "angst" || miene === "jubel") {
        k.fillStyle = "#3a1d14";
        if (miene === "jubel") ellipse(k, 0.205, 0.185, 0.055, 0.05); else ellipse(k, 0.215, 0.205, 0.03, 0.025);
        k.fill();
      }
    }
    // Augen
    if (!geist) {
      const auge = (x, y) => {
        if (miene === "zu") {
          k.strokeStyle = "#2a1d14";
          k.lineWidth = 0.018;
          k.beginPath();
          k.moveTo(x - 0.03, y);
          k.lineTo(x + 0.03, y);
          k.stroke();
          return;
        }
        if (miene === "zieh") {
          k.strokeStyle = "#2a1d14";
          k.lineWidth = 0.02;
          k.beginPath();
          k.arc(x, y - 0.015, 0.03, 0.2 * Math.PI, 0.8 * Math.PI);
          k.stroke();
          return;
        }
        const r = miene === "angst" || miene === "jubel" ? 0.05 : 0.042;
        k.fillStyle = "#ffffff";
        k.beginPath();
        k.arc(x, y, r, 0, TAU);
        k.fill();
        k.fillStyle = "#1c130d";
        k.beginPath();
        k.arc(x + 0.012, y + (miene === "angst" ? 0.01 : 0.004), miene === "angst" ? 0.018 : 0.024, 0, TAU);
        k.fill();
        k.fillStyle = "#ffffff";
        k.beginPath();
        k.arc(x + 0.02, y + 0.014, 0.008, 0, TAU);
        k.fill();
      };
      auge(0.105, 0.335);
      auge(0.025, 0.34);
    }
    // Der Helm mit Stirnlampe
    k.fillStyle = geist ? "#c8b4ff" : "#d9443a";
    k.beginPath();
    k.arc(0.065, 0.33, 0.172, 0.08 * Math.PI, 0.98 * Math.PI);
    k.closePath();
    k.fill();
    if (!geist) {
      k.fillStyle = "rgba(255, 255, 255, 0.35)";
      k.beginPath();
      k.arc(0.03, 0.41, 0.07, 0.45 * Math.PI, 0.9 * Math.PI);
      k.lineTo(0.03, 0.41);
      k.fill();
      k.fillStyle = "#2b2b33";
      k.fillRect(-0.105, 0.34, 0.34, 0.025);
      k.fillStyle = "#fff4b0";
      k.beginPath();
      k.arc(0.2, 0.395, 0.032, 0, TAU);
      k.fill();
    }
  }

  // Arme, Stiel und Kopf des Pickels: von der Schulter zur Spitze (in Metern, vom Tier aus).
  function zeichnePickel(px, py, sx, sy, haken, alpha = 1) {
    const m = view.m;
    const tx = X(px), ty = Y(py);
    const ax = X(sx), ay = Y(sy);
    let hx = tx - ax, hy = ty - ay;
    const hl = Math.sqrt(hx * hx + hy * hy) || 1;
    hx /= hl; hy /= hl;
    // Die Klinge zeigt in die Wand (eingehakt) oder nach unten.
    let bx = -hy, by = hx;
    if (haken) { if (bx * -haken.nx + by * haken.ny < 0) { bx = -bx; by = -by; } }
    else if (by < 0) { bx = -bx; by = -by; }
    const kx = tx - bx * m * 0.13, ky = ty - by * m * 0.13;   // Mitte des Kopfs
    g.globalAlpha = alpha;
    g.lineCap = "round";
    // Der Stiel hat seine Länge; den Rest überbrückt die Schlaufe.
    const stiel = Math.min(hl - m * 0.05, m * 0.58);
    const gx = kx - hx * stiel, gy = ky - hy * stiel;          // Griffende
    const arm = Math.min(m * 0.17, Math.max(0, hl - stiel - m * 0.05));
    const pfx = ax + hx * arm, pfy = ay + hy * arm;              // Pfote
    const lose = Math.hypot(gx - pfx, gy - pfy);
    if (lose > m * 0.06) {
      // Hängt durch, solange nicht gezogen wird.
      const durch = haken ? m * 0.03 : Math.min(m * 0.18, lose * 0.22);
      g.strokeStyle = "#e2553a";
      g.lineWidth = Math.max(1.5, m * 0.022);
      g.beginPath();
      g.moveTo(pfx, pfy);
      g.quadraticCurveTo((pfx + gx) / 2, (pfy + gy) / 2 + durch, gx, gy);
      g.stroke();
    }
    g.strokeStyle = "#3a2a1e";
    g.lineWidth = m * 0.05;
    g.beginPath();
    g.moveTo(gx, gy);
    g.lineTo(kx, ky);
    g.stroke();
    g.strokeStyle = "#c8873e";
    g.lineWidth = m * 0.03;
    g.beginPath();
    g.moveTo(gx, gy);
    g.lineTo(kx, ky);
    g.stroke();
    // Kopf: Klinge zur Spitze, Schaufel nach hinten
    g.fillStyle = "#cfd6e2";
    g.strokeStyle = "#5c6476";
    g.lineWidth = m * 0.012;
    g.beginPath();
    g.moveTo(kx - hx * m * 0.03, ky - hy * m * 0.03);
    g.lineTo(tx, ty);
    g.lineTo(kx + hx * m * 0.035, ky + hy * m * 0.035);
    g.lineTo(kx - bx * m * 0.09 + hx * m * 0.04, ky - by * m * 0.09 + hy * m * 0.04);
    g.lineTo(kx - bx * m * 0.1 - hx * m * 0.035, ky - by * m * 0.1 - hy * m * 0.035);
    g.closePath();
    g.fill();
    g.stroke();
    // Arm mit Pfote
    g.strokeStyle = "#6f523a";
    g.lineWidth = m * 0.075;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(pfx, pfy);
    g.stroke();
    g.fillStyle = "#5d4430";
    g.beginPath();
    g.arc(pfx, pfy, m * 0.045, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }

  // Die Stirnlampe: ein vorgemalter Kegel, aufgehellt.
  let kegel = null;
  function kegelBild() {
    if (kegel && kegel.m === view.m) return kegel.c;
    const m = view.m, l = 3.2 * m, b = 2.2 * m;
    const c = leinwand(l, b);
    const k = c.getContext("2d");
    const rg = k.createRadialGradient(0, b / 2, 0, 0, b / 2, l);
    rg.addColorStop(0, "rgba(255, 244, 190, 0.5)");
    rg.addColorStop(0.5, "rgba(255, 240, 190, 0.16)");
    rg.addColorStop(1, "rgba(255, 240, 190, 0)");
    k.fillStyle = rg;
    k.beginPath();
    k.moveTo(0, b / 2 - m * 0.05);
    k.lineTo(l, 0);
    k.lineTo(l, b);
    k.lineTo(0, b / 2 + m * 0.05);
    k.closePath();
    k.fill();
    kegel = { m, c };
    return c;
  }

  function zeichneTier(o, S) {
    const m = view.m;
    const miene = state.endet ? "zu" : S.wurf > 0.3 && S.vy > 2 ? "jubel" : (!S.haken && S.vy < -4) ? "angst" : (S.haken && (S.uy < -0.6)) ? "zieh" : state.blinzeln < 0 ? "zu" : "offen";
    const w = state.neig;
    const c = Math.cos(w), s = Math.sin(w);
    const px = X(o.x), py = Y(o.y);
    // Lampe: zur Spitze hin
    if (!ruhig()) {
      const lx = o.x + 0.2 * c - 0.39 * s, ly = o.y + 0.2 * s + 0.39 * c;
      const sp = { x: o.x + o.ox, y: o.y + o.oy };
      const ang = Math.atan2(-(sp.y - ly), sp.x - lx);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.45;
      g.translate(X(lx), Y(ly));
      g.rotate(ang);
      const kb = kegelBild();
      g.drawImage(kb, 0, -kb.height / 2);
      g.restore();
    }
    const bild = figurBild(`tier-${miene}`, (k) => maleTier(k, miene));
    g.setTransform(c, -s, s, c, px, py);
    g.drawImage(bild, -bild.width / 2, -bild.height * 0.62);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Schulter (mitgedreht) → Pickel
    const sx = o.x + 0.12 * c - 0.06 * s, sy = o.y + 0.12 * s + 0.06 * c;
    zeichnePickel(o.x + o.ox, o.y + o.oy, sx, sy, S.haken);
    void m;
  }

  function zeichneTeile() {
    const m = view.m;
    for (const p of state.teile) {
      const k = p.t / p.leben;
      g.globalAlpha = 1 - k * k;
      g.fillStyle = p.farbe;
      const x = X(p.x), y = Y(p.y), r = Math.max(1, p.r * m);
      if (p.art === "staub") {
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      } else if (p.art === "splitter") {
        g.setTransform(Math.cos(p.w), Math.sin(p.w), -Math.sin(p.w), Math.cos(p.w), x, y);
        g.fillRect(-r, -r * 0.4, r * 2, r * 0.8);
        g.setTransform(1, 0, 0, 1, 0, 0);
      } else g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  // Schneeflocken im Bild – leicht, vor allem für die Tiefe.
  const flocken = Array.from({ length: 46 }, (_, i) => ({ x: hash01(i * 1.7), y: hash01(i * 3.3 + 1), z: 0.4 + hash01(i * 5.1) * 0.6 }));
  function zeichneFlocken() {
    if (ruhig()) return;
    const d = view.dpr, t = state.zeit;
    g.fillStyle = "rgba(235, 242, 255, 0.7)";
    for (const f of flocken) {
      const x = ((f.x * view.pw + Math.sin(t * 0.8 + f.y * 9) * 12 * d - kam.x * view.m * f.z * 0.4) % view.pw + view.pw) % view.pw;
      const y = ((f.y * view.ph + t * 22 * d * f.z + kam.y * view.m * f.z * 0.4) % view.ph + view.ph) % view.ph;
      const s = Math.max(1, Math.round(f.z * 2.4 * d));
      g.fillRect(x, y, s, s);
    }
  }

  // Die Gegner: blasse Murmeltiere an ihrer eigenen Wand.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const bild = figurBild("geist", (k) => maleTier(k, "offen", true));
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10, y = o.b / 10;
      const px = X(x), py = Y(y);
      if (py < -view.m * 2 || py > view.ph + view.m * 2) return;
      g.globalAlpha = 0.4 * (o.blass ?? 1);
      g.drawImage(bild, px - bild.width / 2, py - bild.height * 0.62);
      const u = kern.ausKode((Math.round(o.c) || 0) & (K.END - 1));
      zeichnePickel(x + u.x / K.QU, y + u.y / K.QU, x + 0.12, y + 0.06, null, 0.4 * (o.blass ?? 1));
      g.globalAlpha = 1;
    });
    const dpr = view.dpr, S = state.S;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const dd = Math.round(o.b / 10 - S.y);
      return { ...o, sx: X(o.a / 10) / dpr, sy: Y(o.b / 10 + 0.75) / dpr, weit: dd ? `${dd > 0 ? "+" : ""}${dd} m` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Wie hoch es diese Runde schon war: eine Linie, sobald das Tier darunter ist.
  function zeichneMarke(S) {
    if (state.phase === "bereit" || S.hoch < 1 || S.y - K.RB > S.hoch - 0.7) return;
    const y = Math.round(Y(S.hoch)), d = view.dpr;
    if (y < 0 || y > view.ph) return;
    g.strokeStyle = "rgba(255, 226, 140, 0.7)";
    g.lineWidth = Math.max(1, d * 1.5);
    g.setLineDash([6 * d, 6 * d]);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(view.pw, y);
    g.stroke();
    g.setLineDash([]);
    g.font = `700 ${Math.round(12 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "left";
    g.textBaseline = "bottom";
    g.fillStyle = "rgba(255, 226, 140, 0.95)";
    g.fillText(`${S.punkte} m`, 10 * d, y - 3 * d);
  }

  // Die Uhr: oben in der Mitte, die letzten zehn Sekunden rot.
  function zeichneUhr(S) {
    if (state.phase === "bereit") return;
    const d = view.dpr;
    const rest = Math.max(0, K.RUNDE_MS - S.ms);
    const sek = Math.ceil(rest / 1000);
    const text = `0:${String(Math.min(59, sek)).padStart(2, "0")}`.replace("0:60", "1:00");
    const knapp = sek <= 10 && !state.endet;
    const puls = knapp && !ruhig() ? 1 + 0.12 * Math.max(0, Math.sin(((rest % 1000) / 1000) * Math.PI)) : 1;
    g.font = `800 ${Math.round(24 * d * puls)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    const x = view.pw / 2, y = (view.frei + 10) * d;
    g.lineWidth = 5 * d;
    g.strokeStyle = "rgba(10, 12, 30, 0.75)";
    g.strokeText(sek >= 60 ? "1:00" : text, x, y);
    g.fillStyle = knapp ? "#ff6a5a" : "#ffffff";
    g.fillText(sek >= 60 ? "1:00" : text, x, y);
  }

  // Für Neue: was der Finger gerade tut.
  function zeichneHilfe(S) {
    if (!state.neuling || state.endet || state.phase !== "spiel" || S.hiebe > 8) return;
    const d = view.dpr;
    const wort = state.beruehrung ? "Wisch" : "Maus";
    const text = S.haken ? "Eingehakt: Pickel nach unten ziehen, und du kletterst" : S.hiebe ? "Nach oben oder weg von der Wand löst er sich" : `${wort}: der Pickel folgt – ins Eis damit`;
    g.font = `700 ${Math.round(14 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    const x = view.pw / 2;
    const y = view.ph - 44 * d;
    g.lineWidth = 4 * d;
    g.strokeStyle = "rgba(10, 12, 30, 0.8)";
    g.strokeText(text, x, y);
    g.fillStyle = "#ffffff";
    g.fillText(text, x, y);
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S, m = view.m;
    const wackel = ruhig() ? 0 : state.stoss * 0.06 * m;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    X = (x) => view.bx + (x - kam.x) * m + dx;
    Y = (y) => view.by - (y - kam.y) * m + dy;
    bildNr += 1;
    zeichneHimmel(kam.y);
    zeichneFerne();
    zeichneWand();
    zeichneRastSchilder();
    zeichneGeister();
    zeichneMarke(S);
    zeichneTier(tierOrt(), S);
    zeichneTeile();
    zeichneFlocken();
    zeichneUhr(S);
    zeichneHilfe(S);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Wand: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Wand, und das
  // Murmeltier klettert Schritt für Schritt neu – mit dem Finger von damals.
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
          if (c & K.END) { rundeAus(true); break; }
          state.ein = kern.ausKode(c);
          state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c };
        }
      }
      merkeVor(S);
      kern.schritt(S, state.ein);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    fingerLesen();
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
    state.zeit = 0;
    state.rest = 0;
    uRoh.x = state.S.ux;
    uRoh.y = state.S.uy;
    state.ein = kern.eingabe(uRoh);
    state.ziel = { a: Math.round(state.S.x * 10), b: Math.round(state.S.y * 10), c: kern.kode(state.ein) };
    state.vor = null;
    state.teile = [];
    state.stoss = 0;
    state.neig = 0;
    state.sekunde = 99;
    state.rastBlitz = { n: 0, t: -9 };
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false;
    zeiger.id = null;
    kam.da = false;
    shell.setCount(0);
    gegner?.runde();
    kacheln.clear();
    bau = null;

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt pkl-prompt", "");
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

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Wisch übers Bild, der Pickel folgt deinem Finger." : "Der Pickel folgt deiner Maus (Klick zum Start).";
    const text = `${wie} Hakt er ins Eis, zieh dich daran hoch – schnell gewischt, schleudert er dich hinauf. Nach oben oder weg von der Wand löst er sich. Felswände und Glatteis halten nicht. Wie hoch kommst du in 60 Sekunden?`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 250 + ziel * 12);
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

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    zeiger.da = false;
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    shell.showResult({
      label: "Deine Meter",
      points: punkte,
      detail: [
        `${S.hiebe} ${S.hiebe === 1 ? "Hieb" : "Hiebe"}`,
        S.stuerze ? `${S.stuerze} Mal abgestürzt` : "",
        S.rast ? `${S.rast} ${S.rast === 1 ? "Rastband" : "Rastbänder"}` : "",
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
    title: "Pickel",
    area: "geschwindigkeit",
    accent: "#7CC6F2",
    accentDark: "#2f6f9e",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "iceAxe", fassung: "p3", zufall, einheit: "Meter", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "iceAxe", host, art: "tempo", fassung: "p3", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Stift: wischen verschiebt den Pickel. Maus: er steht, wo sie steht.
  const imSpiel = () => state.phase === "bereit" || state.phase === "spiel";
  function canvasPunkt(event) {
    const r = canvas?.getBoundingClientRect();
    return r ? { x: event.clientX - r.left, y: event.clientY - r.top } : { x: 0, y: 0 };
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!imSpiel()) return;
    if (event.pointerType === "mouse") {
      zeiger.maus = true;
      const p = canvasPunkt(event);
      zeiger.mx = p.x;
      zeiger.my = p.y;
    } else {
      zeiger.maus = false;
      zeiger.id = event.pointerId;
      zeiger.px = event.clientX;
      zeiger.py = event.clientY;
      zeiger.da = true;
      state.beruehrung = true;
      promptSetzen();
    }
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  window.addEventListener("pointermove", (event) => {
    if (!imSpiel()) return;
    if (event.pointerType === "mouse") {
      const p = canvasPunkt(event);
      zeiger.mx = p.x;
      zeiger.my = p.y;
      if (state.phase === "spiel") zeiger.maus = true;
      return;
    }
    if (!zeiger.da || event.pointerId !== zeiger.id) return;
    const dx = event.clientX - zeiger.px, dy = event.clientY - zeiger.py;
    zeiger.px = event.clientX;
    zeiger.py = event.clientY;
    let ux = uRoh.x + dx / TOUCH_PX, uy = uRoh.y - dy / TOUCH_PX;
    const l = Math.sqrt(ux * ux + uy * uy);
    if (l > K.L) { ux *= K.L / l; uy *= K.L / l; }
    uRoh.x = ux;
    uRoh.y = uy;
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) { zeiger.da = false; zeiger.id = null; }
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.da = false; });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Wand als Text: die ersten n Meter – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    kern.weltBis(W, n);
    const z = (v) => Math.round(v * 100) / 100;
    return W.e.filter((E) => Math.min(E.y0, E.y1) <= n).map((E) => `${E.m[0]}${z(E.x1)}/${z(E.y1)}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappPickel = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, TOUCH_PX,
    get zuschauer() { return zuschauer; },
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { streu, reakt, tempo, … }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
    // Den Finger von aussen setzen (Prüfung): u in Metern vom Tier aus.
    finger(u) { uRoh.x = u.x; uRoh.y = u.y; zeiger.maus = false; },
  };
})();
