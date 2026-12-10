/*
 * flipperturm.js – Flipperturm.
 * ---------------------------------------------------------------------------
 * Ein alter Flipperkasten aus Nussbaum und Messing, hochkant und ohne Ende:
 * Etage über Etage, jede mit zwei Flippern. Wer links aufs Bild tippt oder
 * hält, hebt alle linken Flipper, rechts alle rechten (am Rechner A oder
 * Pfeil links, D oder Pfeil rechts) – beide zugleich geht auch, und wer hält,
 * hält sie oben.
 *
 * Hinauf geht es durch die Klappe: ein leuchtendes Stück in einer der beiden
 * Rampen der nächsten Etage. Von unten lässt sie die Kugel durch, von oben
 * trägt sie – wer einmal oben ist, fällt dort nicht mehr zurück. Jede
 * erreichte Etage zählt einen Punkt.
 *
 * Gezielt wird mit dem Platz der Kugel auf dem Flipper (ZIEL): nah am
 * Drehpunkt geht der Schlag steil hinauf auf die eigene Seite, von der Spitze
 * hinüber auf die andere. Und weil die Kugel über den Flipper rollt, ist der
 * Platz eine Frage des Augenblicks. Wer es genau will, fängt sie zuerst: Auf
 * dem gehobenen Flipper rollt sie in die Kehle am Drehpunkt und bleibt
 * liegen. Loslassen – sie rollt gemächlich zur Spitze – und im rechten
 * Moment schlagen.
 *
 * Fällt die Kugel zwischen den Flippern durch, lenkt sie der Giebel darunter
 * zur Seite, und sie landet eine Etage tiefer wieder auf einem Flipper: Das
 * kostet Zeit, nicht die Runde. Vorbei ist es erst, wenn der Boden sie holt –
 * er rückt von unten nach, immer schneller, und bleibt nie weit zurück.
 *
 * Die ersten Etagen haben einen Steg zwischen den Flippern (da fällt nichts
 * durch, die Kugel bleibt an der Spitze liegen) und breite Klappen im
 * Wechsel links und rechts. Dann fällt der Steg weg, die Klappen werden
 * schmaler und sitzen, wo der Zufall will (zufall.js – im Turnier für alle
 * derselbe Turm); später kommen Stifte dazu, Prellböcke und Schieber, die
 * vor der Klappe hin und her fahren.
 *
 * Gerechnet wird in festen Schritten (TAKT) und in eigenen Einheiten: Der
 * Turm ist 100 breit, eine Etage 112 hoch, y zeigt nach oben. Wer dieselben
 * Eingaben zur selben Zeit gibt, sieht denselben Lauf.
 *
 * Die Gegner (geist.js) rollen als Kugeln aus Licht mit (a, b: der Ort in
 * Zehnteln, c: welche Flipper oben sind, und 4, sobald der Boden die Kugel
 * geholt hat), und die besten Läufe lassen sich
 * anschauen (?zuschauen=): mit derselben Saat derselbe Turm, die Schieber
 * fahren nach der Spielzeit.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "flipperturm") return;

  const host = document.querySelector("#fu-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Turm – wo die Klappen sitzen und was im Raum hängt.
  // Funken und Dampf nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("flipperTower") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: der Turm und die Physik, ohne Bild und ohne Ton. Er rechnet in
  // eigenen Einheiten (der Turm ist 100 breit) und in festen Schritten – wer
  // dieselben Eingaben zur selben Zeit gibt, sieht denselben Lauf.
  function kernBauen(Z = {}) {
    const GRAD = Math.PI / 180;
    const K = {
      W: 100, ETAGE: 112, R: 3, G: 300,
      // Die Flipper: Drehpunkt, Länge, halbe Dicke, Ruhe- und Schlagwinkel.
      PX: 28, PY: 20, FL: 17, FR: 2,
      REST: -16 * GRAD, UP: 30 * GRAD, OM_UP: 14, OM_AB: 10,
      V_SCHUSS: 320, V_MAX: 345, TAKT: 1 / 480,
      // Auf Holz und Flipper rollt die Kugel gemächlich: So bleibt Zeit zum Zielen.
      ROLL: 0.5, ROLL_MAX: 50, BREMSE: 260,
      E_WAND: 0.35, E_FLIP: 0.2, E_RAMPE: 0.2, HART: 28,
      // Holz und Flipper sind mit Filz belegt: Was hart aufschlägt, rutscht kaum.
      MU: 0.05, MU_FILZ: 0.5,
      // So weit vom Rand der Klappe muss die Mitte der Kugel hindurch.
      KLAPPE_RAND: 1.5,
      RAMPE_AX: -1, RAMPE_AY: 39, RAMPE_BX: 26.6, RAMPE_BY: 21.4, RAMPE_R: 1.5,
      // Der Steg zwischen den Flippern der ersten Etagen: Da fällt nichts durch.
      STEG_UNTEN: 6, STEG_OBEN: 27, STEG_R: 1.5, STEG_BIS: 3,
      // Unter diesem Platz auf dem Flipper (0 Drehpunkt, 1 Spitze) hebt er die
      // Kugel nur an – darüber schlägt er.
      K_MIN: 0.18,
      BREIT: 21, SCHMAL: 8.5, SCHMAL_AB: 5, SCHMAL_ZUG: 6,
      STIFTE_AB: 8, BOCK_AB: 11, SCHIEBER_AB: 14,
      // Die Blende: so schnell steigt sie (Einheiten je Sekunde), und so weit
      // bleibt sie höchstens unter der höchsten erreichten Etage zurück.
      BLENDE_V0: 6, BLENDE_A: 0.4, BLENDE_START: -80, BLENDE_FERN: 150,
      ...Z,
    };
    const { W, ETAGE, R, G } = K;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const TAN_REST = Math.tan(K.REST), TAN_UP = Math.tan(K.UP);
    const SPITZE_REST = { x: K.PX + Math.cos(K.REST) * K.FL, y: K.PY + Math.sin(K.REST) * K.FL };
    const SPITZE_UP = { x: K.PX + Math.cos(K.UP) * K.FL, y: K.PY + Math.sin(K.UP) * K.FL };
    const RAMPE_ZUG = (K.RAMPE_BY - K.RAMPE_AY) / (K.RAMPE_BX - K.RAMPE_AX);
    // Die Rampe links zeigt mit dieser Richtung nach oben (rechts gespiegelt).
    const RAMPE_N = { x: -RAMPE_ZUG / Math.hypot(1, RAMPE_ZUG), y: 1 / Math.hypot(1, RAMPE_ZUG) };

    // Alles ist spiegelgleich: u ist der Abstand von der Wand der Seite
    // (−1 links, 1 rechts).
    const zuX = (seite, u) => (seite < 0 ? u : W - u);
    const rampeY = (u) => K.RAMPE_AY + (u - K.RAMPE_AX) * RAMPE_ZUG;

    // Wohin ein Schlag zielt: k ist der Platz der Kugel auf dem Flipper, heraus
    // kommt, wo sie die Rampen der nächsten Etage kreuzt (Abstand von der Wand
    // des Flippers). Nah am Drehpunkt geht es steil hinauf auf die eigene
    // Seite, von der Spitze hinüber auf die andere – dazwischen in die Mitte.
    const ZIEL = [[K.K_MIN, 7], [0.47, 24], [0.55, 76], [1, 93]];
    function zielU(k) {
      if (k <= ZIEL[0][0]) return ZIEL[0][1];
      for (let i = 1; i < ZIEL.length; i += 1) {
        if (k <= ZIEL[i][0]) { const a = ZIEL[i - 1], b = ZIEL[i]; return lerp(a[1], b[1], (k - a[0]) / (b[0] - a[0])); }
      }
      return ZIEL[ZIEL.length - 1][1];
    }
    function kFuer(u) {
      if (u <= ZIEL[0][1]) return ZIEL[0][0];
      for (let i = 1; i < ZIEL.length; i += 1) {
        if (u <= ZIEL[i][1]) { const a = ZIEL[i - 1], b = ZIEL[i]; return lerp(a[0], b[0], (u - a[1]) / (b[1] - a[1])); }
      }
      return 1;
    }
    // Die Linie, auf die gezielt wird: die Rampen der nächsten Etage.
    const zielY = (u) => (u <= K.RAMPE_BX ? rampeY(u) : u >= W - K.RAMPE_BX ? rampeY(W - u) : K.PY);
    // Wo eine Kugel liegt, die der Flipper beim Winkel th an der Stelle (s, h) trägt.
    function aufFlipper(seite, y0, th, s, h) {
      const c = Math.cos(th), si = Math.sin(th);
      return { x: zuX(seite, K.PX + s * c - h * si), y: y0 + K.PY + s * si + h * c };
    }
    // Der Flug vom Ort zum Ziel: mit festem Tempo, auf dem geraden Weg.
    function flug(x, y, zx, zy) {
      const dx = zx - x, dy = zy - y, V = K.V_SCHUSS;
      const p = V * V - G * dy;
      const wurzel = Math.sqrt(Math.max(0, p * p - G * G * (dx * dx + dy * dy)));
      const t = Math.sqrt(Math.max(1e-6, (p - wurzel) / (G * G / 2)));
      return { vx: dx / t, vy: (dy + 0.5 * G * t * t) / t, t };
    }
    function schuss(seite, y0, k, x, y) {
      const u = zielU(k);
      return flug(x, y, zuX(seite, u), y0 + ETAGE + zielY(u));
    }
    // Die Bahn eines Schlags vom Platz k, als Punkte – für den Bau des Turms.
    function bahn(seite, y0, k, n = 14) {
      const von = aufFlipper(seite, y0, K.UP, k * K.FL, R + K.FR);
      const f = schuss(seite, y0, k, von.x, von.y);
      const punkte = [];
      for (let i = 0; i <= n; i += 1) {
        const t = (f.t * i) / n;
        punkte.push({ x: von.x + f.vx * t, y: von.y + f.vy * t - 0.5 * G * t * t });
      }
      return punkte;
    }

    // -----------------------------------------------------------------------
    // Der Turm
    // -----------------------------------------------------------------------
    const neuerTurm = (zahl) => ({ zahl, et: [], seite: -1 });
    const breiteBei = (i) => (i <= K.SCHMAL_AB ? K.BREIT : K.SCHMAL + (K.BREIT - 1.5 - K.SCHMAL) * Math.exp(-(i - K.SCHMAL_AB - 1) / K.SCHMAL_ZUG));
    // Etage i: ihre Klappe (durch die man von unten hereinkommt) und ob zwischen
    // ihren Flippern ein Steg steht. Was im Raum über ihren Flippern hängt
    // (Stifte, Prellbock, Schieber), kommt dazu, sobald die Etage darüber steht.
    function etageNeu(T) {
      const i = T.et.length;
      const z = T.zahl;
      const e = { i, y0: i * ETAGE, klappe: null, steg: i <= K.STEG_BIS, stifte: [], bock: null, schieber: null };
      if (i > 0) {
        // Die ersten Klappen wechseln die Seite: Die Kugel kommt auf einer Seite
        // an und muss hinüber. Danach wird gewürfelt.
        let seite;
        if (i <= K.SCHMAL_AB) seite = i % 2 === 1 ? 1 : -1;
        else seite = z() < 0.6 ? -T.seite : T.seite;
        const b = breiteBei(i);
        const a = i <= K.SCHMAL_AB ? K.RAMPE_AX : 5.5 + z() * (20 - b);
        e.klappe = { seite, a, b: a + b };
        T.seite = seite;
      }
      T.et.push(e);
      if (i >= 1) raumFuellen(T, T.et[i - 1], e);
      return e;
    }
    function raumFuellen(T, raum, oben) {
      const z = T.zahl;
      const kl = oben.klappe;
      const n = raum.i;
      const mitte = (kl.a + kl.b) / 2;
      // Die zwei Bahnen, die mitten durch die Klappe führen: von der eigenen
      // Seite und von gegenüber. Die bleiben frei.
      const wege = [bahn(kl.seite, 0, kFuer(mitte)), bahn(-kl.seite, 0, kFuer(W - mitte))];
      const abstand = (x, y) => {
        let d = 1e9;
        for (const weg of wege) for (const p of weg) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
        return d;
      };
      const zuNah = (x, y, r) => raum.stifte.some((s) => Math.hypot(s.x - x, s.y - y) < r + s.r + 2 * R + 3)
        || (raum.bock && Math.hypot(raum.bock.x - x, raum.bock.y - y) < r + raum.bock.r + 2 * R + 3);
      if (n >= K.STIFTE_AB) {
        const wieviele = n >= K.STIFTE_AB + 8 ? 2 : 1;
        for (let j = 0; j < wieviele; j += 1) {
          for (let versuch = 0; versuch < 14; versuch += 1) {
            let x, y;
            if (z() < 0.6) {
              // Dicht neben einer der beiden Bahnen: Da muss der Schlag sitzen.
              const weg = wege[z() < 0.5 ? 0 : 1];
              const p = weg[5 + Math.floor(z() * 7)];
              const neben = (z() < 0.5 ? -1 : 1) * (R + 2.2 + 1.6 + z() * 3);
              x = p.x + neben; y = p.y;
            } else { x = 12 + z() * 76; y = 52 + z() * 40; }
            if (x < 9 || x > W - 9 || y < 50 || y > 94) continue;
            if (abstand(x, y) < R + 2.2 + 1.4 || zuNah(x, y, 2.2)) continue;
            raum.stifte.push({ x, y, r: 2.2 });
            break;
          }
        }
      }
      if (n >= K.BOCK_AB && z() < 0.6) {
        for (let versuch = 0; versuch < 14; versuch += 1) {
          const x = 26 + z() * 48, y = 58 + z() * 26;
          if (abstand(x, y) < R + 5 + 2.5 || zuNah(x, y, 5)) continue;
          raum.bock = { x, y, r: 5 };
          break;
        }
      }
      if (n >= K.SCHIEBER_AB && z() < 0.55) {
        // Ein Schieber vor der Klappe: Er fährt aus der Wand, deckt sie zu und
        // zieht sich wieder zurück. Zur Wand hin, damit der Weg von gegenüber
        // (der flach unter der Rampe hereinkommt) frei wird.
        const halb = (kl.b - kl.a) / 2 + 1;
        raum.schieber = { seite: kl.seite, u0: mitte, u1: kl.a - halb - 3, halb, T: Math.max(1.8, 2.6 - (n - K.SCHIEBER_AB) * 0.05), phase: z(), tief: 7, r: 1.6 };
      }
    }
    function turmBis(T, i) { while (T.et.length <= i) etageNeu(T); }
    // Wo die Mitte des Schiebers zur Zeit t steht: Er fährt gleichmässig,
    // steht kurz vor der Klappe und länger in der Wand.
    function schieberU(s, t) {
      const p = ((t / s.T + s.phase) % 1 + 1) % 1;
      const k = p < 0.5 ? p * 2 : 2 - p * 2;
      return lerp(s.u0, s.u1, clamp((k - 0.1) / 0.55, 0, 1));
    }
    function schieberOrt(s, y0, t) {
      const u = schieberU(s, t);
      const a = u - s.halb, b = u + s.halb;
      return { ax: zuX(s.seite, a), ay: y0 + ETAGE + rampeY(a) - s.tief, bx: zuX(s.seite, b), by: y0 + ETAGE + rampeY(b) - s.tief, u };
    }

    // -----------------------------------------------------------------------
    // In welcher Etage ist die Kugel? Hinauf zählt erst, wer über allem ist,
    // was die Flipper der Etage je erreichen; hinab erst, wer unter ihnen ist.
    // -----------------------------------------------------------------------
    function ueberLinie(u) {
      if (u <= K.RAMPE_BX) return rampeY(u) + 1.5;
      if (u <= K.PX) return K.RAMPE_BY + 1.5;
      if (u <= SPITZE_UP.x) return K.PY + (u - K.PX) * TAN_UP + 1.5;
      return SPITZE_UP.y + 1.5;
    }
    function unterLinie(u) {
      if (u <= K.RAMPE_BX) return rampeY(u) - 2;
      if (u <= K.PX) return K.RAMPE_BY - 2;
      if (u <= SPITZE_REST.x) return K.PY + (u - K.PX) * TAN_REST - (R + K.FR + 0.5);
      return SPITZE_REST.y - (R + K.FR + 0.5);
    }
    function etageNach(etage, x, y) {
      const u = Math.min(x, W - x);
      let e = etage;
      while (y > (e + 1) * ETAGE + ueberLinie(u)) e += 1;
      while (e > 0 && y < e * ETAGE + unterLinie(u)) e -= 1;
      return e;
    }

    // -----------------------------------------------------------------------
    // Die Physik
    // -----------------------------------------------------------------------
    function neuerLauf(T) {
      turmBis(T, 3);
      // Die Kugel liegt an der Spitze des linken Flippers, am Steg.
      const s = Math.sqrt((K.FL + 0) ** 2) - 0.25;
      const ort = aufFlipper(-1, 0, K.REST, s, R + K.FR);
      return {
        T, tick: 0, uhr: 0,
        b: { x: Math.min(ort.x, W / 2 - K.STEG_R - R), y: ort.y, vx: 0, vy: 0, ritt: null, ruht: 0, kontakte: 0, nx: 0, ny: 1, amFlipper: -1 },
        fl: [{ th: K.REST, om: 0, an: false }, { th: K.REST, om: 0, an: false }],
        etage: 0, hoch: 0, blende: K.BLENDE_START, aus: false,
        // Was im letzten Schritt geschah – für Klang und Funken.
        ereignis: [],
      };
    }
    function naechster(ax, ay, bx, by, px, py) {
      const ex = bx - ax, ey = by - ay;
      const k = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
      return { x: ax + ex * k, y: ay + ey * k, k };
    }
    // Die Kugel stösst an etwas Rundes um (qx, qy), das sich mit (ux, uy)
    // bewegt. Zurück kommt, wie fest (0: gar nicht).
    function stoss(b, qx, qy, rsum, e, ux, uy, mu) {
      let dx = b.x - qx, dy = b.y - qy;
      let d = Math.hypot(dx, dy);
      if (d >= rsum) return 0;
      if (d < 1e-6) { dx = 0; dy = 1; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = qx + nx * rsum; b.y = qy + ny * rsum;
      const vn = (b.vx - ux) * nx + (b.vy - uy) * ny;
      if (vn >= 0) return 1e-9;
      const hart = vn < -K.HART;
      b.vx -= (1 + (hart ? e : 0)) * vn * nx; b.vy -= (1 + (hart ? e : 0)) * vn * ny;
      if (hart) {
        const tx = -ny, ty = nx;
        const vt = (b.vx - ux) * tx + (b.vy - uy) * ty;
        const ab = Math.min(Math.abs(vt), mu * (1 + e) * -vn);
        b.vx -= Math.sign(vt) * ab * tx; b.vy -= Math.sign(vt) * ab * ty;
      } else { b.kontakte += 1; b.nx = nx; b.ny = ny; }
      return -vn;
    }
    const strecke = (b, ax, ay, bx, by, r, e, mu = K.MU) => {
      const q = naechster(ax, ay, bx, by, b.x, b.y);
      return stoss(b, q.x, q.y, R + r, e, 0, 0, mu);
    };

    function schritt(S) {
      const dt = K.TAKT, b = S.b, T = S.T;
      const ereignis = S.ereignis;
      ereignis.length = 0;
      S.uhr += dt;
      // Die Flipper: alle linken zusammen, alle rechten zusammen.
      for (let j = 0; j < 2; j += 1) {
        const f = S.fl[j];
        if (f.an && f.th < K.UP) { f.om = K.OM_UP; f.th = Math.min(K.UP, f.th + f.om * dt); }
        else if (!f.an && f.th > K.REST) { f.om = -K.OM_AB; f.th = Math.max(K.REST, f.th + f.om * dt); }
        else f.om = 0;
      }
      if (b.ritt) {
        // Der Flipper trägt die Kugel hinauf – oben (oder wenn er losgelassen
        // wird) fliegt sie dorthin, wohin ihr Platz auf dem Flipper zielt.
        const r = b.ritt, f = S.fl[r.j];
        const seite = r.j === 0 ? -1 : 1;
        const ort = aufFlipper(seite, r.y0, f.th, r.s, r.h);
        b.x = clamp(ort.x, R, W - R); b.y = ort.y;
        if (!(f.om > 0)) {
          const v = schuss(seite, r.y0, r.k, b.x, b.y);
          b.vx = v.vx; b.vy = v.vy;
          b.ritt = null;
          ereignis.push({ art: "schlag", seite, k: r.k, x: b.x, y: b.y });
        }
      } else {
        // Liegt die Kugel auf genau einer Fläche, rollt sie – langsamer, als sie fiele.
        if (b.kontakte === 1) {
          const zug = G * b.nx * b.ny * (1 - K.ROLL);
          b.vx -= zug * dt;
          b.vy -= G * (b.ny * b.ny + K.ROLL * b.nx * b.nx) * dt;
        } else b.vy -= G * dt;
        b.kontakte = 0;
        b.amFlipper = -1;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < R) { b.x = R; if (b.vx < 0) { if (b.vx < -K.HART) ereignis.push({ art: "wand", v: -b.vx }); b.vx = -b.vx * K.E_WAND; } }
        if (b.x > W - R) { b.x = W - R; if (b.vx > 0) { if (b.vx > K.HART) ereignis.push({ art: "wand", v: b.vx }); b.vx = -b.vx * K.E_WAND; } }
        const ie = Math.max(0, Math.floor((b.y + 30) / ETAGE));
        turmBis(T, ie + 2);
        // Die Etage der Kugel, die darunter und die darüber (deren Unterseite ist die Decke).
        for (let i = Math.max(0, ie - 1); i <= ie + 1; i += 1) {
          const e = T.et[i];
          const y0 = e.y0;
          // Die Rampen: fest – bis auf die Klappe, die nur nach oben aufgeht.
          for (let seite = -1; seite <= 1; seite += 2) {
            const ax = zuX(seite, K.RAMPE_AX), bx = zuX(seite, K.RAMPE_BX);
            const ay = y0 + K.RAMPE_AY, by = y0 + K.RAMPE_BY;
            const kl = e.klappe && e.klappe.seite === seite ? e.klappe : null;
            let v = 0;
            if (!kl) v = strecke(b, ax, ay, bx, by, K.RAMPE_R, K.E_RAMPE, K.MU_FILZ);
            else {
              const nx = -seite * RAMPE_N.x, ny = RAMPE_N.y;
              const ueber = (b.x - ax) * nx + (b.y - ay) * ny;
              const hinauf = b.vx * nx + b.vy * ny;
              const xa = zuX(seite, kl.a), xb = zuX(seite, kl.b);
              const ya = y0 + rampeY(kl.a), yb = y0 + rampeY(kl.b);
              // Von unten: Kreuzt die Mitte der Kugel die Linie in der Klappe,
              // kommt sie durch – auch wenn sie den Rand streift.
              let durch = false;
              if (ueber < R * 0.3 && hinauf > 0) {
                const t = Math.max(0, -ueber / hinauf);
                const u = seite < 0 ? b.x + b.vx * t : W - (b.x + b.vx * t);
                durch = u > (kl.a > K.RAMPE_AX + 0.01 ? kl.a + K.KLAPPE_RAND : -9) && u < kl.b - K.KLAPPE_RAND;
              }
              if (!durch) {
                if (kl.a > K.RAMPE_AX + 0.01) v = strecke(b, ax, ay, xa, ya, K.RAMPE_R, K.E_RAMPE, K.MU_FILZ);
                v = Math.max(v, strecke(b, xb, yb, bx, by, K.RAMPE_R, K.E_RAMPE, K.MU_FILZ));
                // Die Klappe trägt nur, wer über ihr ist und hinab will.
                if (ueber > R * 0.3 && hinauf < 0) v = Math.max(v, strecke(b, xa, ya, xb, yb, K.RAMPE_R, K.E_RAMPE, K.MU_FILZ));
              }
            }
            if (v > K.HART) ereignis.push({ art: "holz", v });
          }
          // Der Giebel unter dem Loch zwischen den Flippern lenkt zur Seite,
          // was durchfällt – so landet es auf einem Flipper der Etage darunter.
          if (i > 0) {
            const gy = y0 + 1;
            let v = strecke(b, 50, gy, 41.5, gy - 8.5, 1, K.E_WAND);
            v = Math.max(v, strecke(b, 50, gy, 58.5, gy - 8.5, 1, K.E_WAND));
            v = Math.max(v, strecke(b, 41.5, gy - 8.5, 58.5, gy - 8.5, 1, K.E_WAND));
            if (v > K.HART) ereignis.push({ art: "holz", v });
          }
          if (e.steg) {
            const v = strecke(b, 50, y0 + K.STEG_UNTEN, 50, y0 + K.STEG_OBEN, K.STEG_R, K.E_WAND);
            if (v > K.HART) ereignis.push({ art: "stift", v, x: 50, y: b.y });
          }
          for (const s of e.stifte) {
            const v = stoss(b, s.x, y0 + s.y, R + s.r, 0.5, 0, 0, K.MU);
            if (v > K.HART) ereignis.push({ art: "stift", v, x: s.x, y: y0 + s.y });
          }
          if (e.bock) {
            const k = e.bock;
            let dx = b.x - k.x, dy = b.y - (y0 + k.y);
            const d = Math.hypot(dx, dy);
            if (d < R + k.r) {
              dx /= d || 1; dy /= d || 1;
              b.x = k.x + dx * (R + k.r); b.y = y0 + k.y + dy * (R + k.r);
              // Der Prellbock schlägt zurück: immer gleich fest.
              const vn = b.vx * dx + b.vy * dy;
              b.vx += (210 - vn) * dx; b.vy += (210 - vn) * dy;
              ereignis.push({ art: "bock", x: k.x, y: y0 + k.y, etage: i });
            }
          }
          if (e.schieber) {
            const s = e.schieber;
            const o = schieberOrt(s, y0, S.uhr), vor = schieberOrt(s, y0, S.uhr - dt);
            const q = naechster(o.ax, o.ay, o.bx, o.by, b.x, b.y);
            const v = stoss(b, q.x, q.y, R + s.r, K.E_WAND, (o.ax - vor.ax) / dt, (o.ay - vor.ay) / dt, K.MU);
            if (v > K.HART) ereignis.push({ art: "stift", v, x: q.x, y: q.y });
          }
          // Die Flipper.
          for (let j = 0; j < 2 && !b.ritt; j += 1) {
            const seite = j === 0 ? -1 : 1;
            const f = S.fl[j];
            const px = zuX(seite, K.PX), py = y0 + K.PY;
            const c = Math.cos(f.th), si = Math.sin(f.th);
            const ex = zuX(seite, K.PX + c * K.FL), ey = py + si * K.FL;
            const q = naechster(px, py, ex, ey, b.x, b.y);
            if (Math.hypot(b.x - q.x, b.y - q.y) >= R + K.FR) continue;
            // Die Fläche dreht um den Drehpunkt (rechts gespiegelt).
            const w = f.om * -seite;
            const ux = -w * (q.y - py), uy = w * (q.x - px);
            // Im Bild des Flippers: s längs, h quer (über ihm ist h > 0).
            const rx = (seite < 0 ? b.x - px : px - b.x), ry = b.y - py;
            const h = -rx * si + ry * c;
            if (f.om > 0 && h > 0 && q.k >= K.K_MIN) {
              stoss(b, q.x, q.y, R + K.FR, 0, ux, uy, 0);
              const rx2 = (seite < 0 ? b.x - px : px - b.x), ry2 = b.y - py;
              b.ritt = { j, y0, k: q.k, s: rx2 * c + ry2 * si, h: -rx2 * si + ry2 * c };
              b.kontakte = 0;
              ereignis.push({ art: "auf", seite, k: q.k });
            } else {
              const v = stoss(b, q.x, q.y, R + K.FR, K.E_FLIP, ux, uy, K.MU_FILZ);
              if (v > 0) {
                b.amFlipper = j;
                // Der Filz bremst, was zu schnell über den Flipper rollt.
                const rx3 = b.vx - ux, ry3 = b.vy - uy;
                const tempo = Math.hypot(rx3, ry3);
                if (v < K.HART && tempo > K.ROLL_MAX) {
                  const neu = Math.max(K.ROLL_MAX, tempo - K.BREMSE * dt) / tempo;
                  b.vx = ux + rx3 * neu; b.vy = uy + ry3 * neu;
                }
              }
              if (v > K.HART) ereignis.push({ art: "flipper", v });
            }
          }
          if (b.ritt) break;
        }
        const v = Math.hypot(b.vx, b.vy);
        if (v > K.V_MAX) { b.vx *= K.V_MAX / v; b.vy *= K.V_MAX / v; }
        // Liegt sie still, wo kein Flipper hinkommt? Dann ein sanfter Stoss.
        if (v < 2.5 && b.amFlipper < 0) b.ruht += dt; else b.ruht = 0;
        if (b.ruht > 0.9) {
          b.ruht = 0;
          b.vx += b.x < W / 2 ? 26 : -26; b.vy += 34;
          ereignis.push({ art: "schubs" });
        }
      }
      // Die Etage – und die höchste.
      const et = etageNach(S.etage, b.x, b.y);
      if (et !== S.etage) {
        ereignis.push({ art: et > S.hoch ? "neu" : et > S.etage ? "hinauf" : "hinab", etage: et });
        S.etage = et;
        if (et > S.hoch) S.hoch = et;
      }
      // Die Blende steigt, immer schneller, und bleibt nie weit zurück.
      S.blende = Math.max(S.blende + (K.BLENDE_V0 + K.BLENDE_A * S.uhr) * dt, S.hoch * ETAGE - K.BLENDE_FERN);
      if (b.y + R < S.blende) { S.aus = true; ereignis.push({ art: "aus" }); }
      S.tick += 1;
    }
    return { K, ZIEL, neuerTurm, turmBis, neuerLauf, schritt, zielU, kFuer, zielY, rampeY, zuX, aufFlipper, bahn, etageNach, schieberOrt, breiteBei, naechster };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const { W, ETAGE, R } = K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1150;          // so lange sieht man, wie der Boden die Kugel holt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.flipperturm", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns: Turm, Kugel, Flipper, Boden
    punkte: 0,
    schlaege: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der der Boden die Kugel holte
    dauer: 0,               // die Spielzeit, zu der er sie holte
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb
    kam: 0,                 // der untere Bildrand im Turm
    licht: [],              // je Etage: seit wann sie leuchtet (Bildzeit)
    blitz: [],              // je Etage: wann zuletzt eine Kugel durch ihre Klappe kam
    bock: new Map(),        // je Etage: wann ihr Prellbock zuletzt schlug
    stoss: 0,
    spur: [],
    funken: [],
    dampf: [],
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  // Welche Finger wo liegen: die Kennung jedes Zeigers und seine Seite.
  const finger = new Map();
  const tasten = { links: false, rechts: false };
  let gegner = null;
  let zuschauer = null;
  let klKessel = null;
  let knopfLinks = null;
  let knopfRechts = null;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  const haeltLinks = () => tasten.links || [...finger.values()].includes("links");
  const haeltRechts = () => tasten.rechts || [...finger.values()].includes("rechts");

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

  // Der Kessel unter dem Boden: Man hört ihn, sobald er nah ist.
  function kesselAn() {
    klKessel = klang()?.kulisse?.("flipperturm.kessel", { laut: 0 }) || null;
  }

  function kesselAus() {
    klKessel?.stop();
    klKessel = null;
  }

  // Wie nah der Boden der Kugel ist: 0 weit weg, 1 an ihr dran.
  const gefahr = () => (state.S ? clamp(1 - (state.S.b.y - state.S.blende - 8) / 110, 0, 1) : 0);

  // ---------------------------------------------------------------------------
  // Funken und Dampf
  // ---------------------------------------------------------------------------
  function funke(x, y, vx, vy, leben, farbe = 0) {
    if (state.funken.length > (ruhig() ? 30 : 110)) return;
    state.funken.push({ x, y, vx, vy, leben, max: leben, farbe });
  }

  function funkenStoss(x, y, n, tempo, farbe, hinauf = 0) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU;
      const v = tempo * (0.35 + Math.random() * 0.65);
      funke(x, y, Math.cos(w) * v, Math.sin(w) * v + hinauf, 0.25 + Math.random() * 0.35, farbe);
    }
  }

  // ---------------------------------------------------------------------------
  // Was im Turm geschieht
  // ---------------------------------------------------------------------------
  // Eine Etage ist erreicht: Ihre Lichter gehen an.
  function etageErreicht(etage, neu) {
    state.blitz[etage] = state.zeit;
    if (!neu) { ton("flipperturm.durch", { laut: 0.6 }); return; }
    state.licht[etage] = state.zeit;
    state.punkte = etage;
    shell.setCount(etage);
    // Je höher, desto heller klingt die Glocke – bis sie wieder von vorn beginnt.
    ton("flipperturm.etage", { laut: 0.85, hoehe: 1 + ((etage - 1) % 8) * 0.06 }, 0);
    kids()?.vibrate?.(10);
    const kl = state.S.T.et[etage]?.klappe;
    if (kl) {
      const u = (Math.max(0, kl.a) + kl.b) / 2;
      funkenStoss(kern.zuX(kl.seite, u), etage * ETAGE + kern.rampeY(u), 10, 60, 1, 30);
    }
  }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "auf") ton("flipperturm.flipper", { laut: 0.8, hoehe: e.seite < 0 ? 0.96 : 1.04 }, 30);
      else if (e.art === "schlag") {
        state.schlaege += 1;
        ton("flipperturm.schlag", { laut: 0.9, hoehe: 0.9 + e.k * 0.25 }, 30);
        funkenStoss(e.x, e.y - 2, 7, 70, 0, 40);
        kids()?.vibrate?.(6);
      } else if (e.art === "neu" || e.art === "hinauf") etageErreicht(e.etage, e.art === "neu");
      else if (e.art === "hinab") ton("flipperturm.hinab", { laut: 0.7 }, 200);
      else if (e.art === "holz" || e.art === "wand" || e.art === "flipper") ton("flipperturm.holz", { laut: clamp(e.v / 220, 0.15, 0.8), hoehe: e.art === "wand" ? 1.2 : 1 }, 70);
      else if (e.art === "stift") {
        ton("flipperturm.stift", { laut: clamp(e.v / 200, 0.25, 0.8) }, 50);
        funkenStoss(e.x, e.y, 3, 40, 0);
      } else if (e.art === "bock") {
        state.bock.set(e.etage, state.zeit);
        state.stoss = Math.max(state.stoss, 0.5);
        ton("flipperturm.bock", { laut: 0.9 }, 40);
        funkenStoss(e.x, e.y, 9, 90, 2);
      } else if (e.art === "aus") sturz();
    }
  }

  // Der Boden hat die Kugel: Dampf, ein Schlag – und kurz darauf die Tafel.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const b = state.S.b;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(b.x * 10), b: Math.round(b.y * 10), c: ortC() + 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = state.S.uhr;
    state.grund = "boden";
    state.stoss = 1;
    ton("flipperturm.aus", { laut: 1 }, 0);
    funkenStoss(b.x, state.S.blende + 2, 22, 120, 2, 70);
    kesselAus();
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    allesLos();
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Pilot: Er fängt jede Kugel, lässt sie los und schlägt im rechten
  // Moment. Für die Vorführung und die Prüfskripte – und zum Nachlesen, wie
  // es gemeint ist.
  // ---------------------------------------------------------------------------
  const pilotNeu = () => ({ modus: ["frei", "frei"], bis: [0, 0], seit: [0, 0] });
  function platzAuf(S, j, etage) {
    const seite = j === 0 ? -1 : 1;
    const f = S.fl[j];
    const px = kern.zuX(seite, K.PX), py = etage * ETAGE + K.PY;
    return kern.naechster(px, py, kern.zuX(seite, K.PX + Math.cos(f.th) * K.FL), py + Math.sin(f.th) * K.FL, S.b.x, S.b.y).k;
  }
  // Von welchem Platz auf Flipper j die Kugel mitten durch die Klappe der nächsten Etage fliegt.
  function zielPlatz(S, etage, j) {
    kern.turmBis(S.T, etage + 1);
    const kl = S.T.et[etage + 1].klappe;
    const von = Math.max(7.3, kl.a > K.RAMPE_AX + 0.01 ? kl.a + K.KLAPPE_RAND : R);
    const bis = Math.min(23.7, kl.b - K.KLAPPE_RAND);
    const mitte = (von + bis) / 2;
    return kern.kFuer(kl.seite === (j === 0 ? -1 : 1) ? mitte : W - mitte);
  }
  // Käme die Kugel in die nächste Etage, wenn Flipper j jetzt losgelassen und
  // am Platz k geschlagen würde? Ausprobiert an einer Kopie des Laufs – so
  // wartet der Pilot ab, bis ein Schieber den Weg freigibt.
  const kopie = (S) => ({ ...S, b: { ...S.b, ritt: S.b.ritt ? { ...S.b.ritt } : null }, fl: S.fl.map((f) => ({ ...f })), ereignis: [] });
  function kaeme(S, j, k) {
    const Z = kopie(S), e = S.etage;
    Z.fl[j].an = false;
    let geschlagen = false;
    for (let n = 0; n < 2.2 / K.TAKT; n += 1) {
      if (!geschlagen && Z.b.amFlipper === j && Z.fl[j].th <= K.REST + 1e-6 && platzAuf(Z, j, e) >= k) { Z.fl[j].an = true; geschlagen = true; }
      kern.schritt(Z);
      if (Z.etage > e) return true;
      if (Z.etage < e || Z.aus) return false;
    }
    return false;
  }
  function pilot(S, P) {
    const b = S.b, e = S.etage;
    const j = b.x < W / 2 ? 0 : 1;
    const an = [S.uhr < P.bis[0], S.uhr < P.bis[1]];
    if (b.ritt) return an;
    for (let i = 0; i < 2; i += 1) {
      const f = S.fl[i];
      const hier = i === j;
      const amFlipper = b.amFlipper === i;
      const still = Math.hypot(b.vx, b.vy) < 3;
      const unten = f.th <= K.REST + 1e-6;
      if (P.modus[i] === "frei") {
        if (!hier || an[i]) continue;
        const py = e * ETAGE + K.PY;
        const nah = amFlipper || (b.y - py < 15 && b.y - py > -8 && Math.abs(b.x - W / 2) < W / 2 - K.PX + 3);
        if (amFlipper && unten) {
          // Sie liegt an der Spitze (am Steg) oder rollt schon über den Flipper.
          P.seit[i] = still ? P.seit[i] + K.TAKT : 0;
          if (P.seit[i] > 0.12 || (!still && platzAuf(S, i, e) >= zielPlatz(S, e, i))) { P.bis[i] = S.uhr + 0.14; an[i] = true; P.seit[i] = 0; }
        } else if (!nah) { P.modus[i] = "halten"; P.seit[i] = 0; an[i] = true; }
      } else if (P.modus[i] === "halten") {
        if (!hier) { P.modus[i] = "frei"; continue; }
        an[i] = true;
        P.seit[i] = amFlipper && still && f.th >= K.UP ? P.seit[i] + K.TAKT : 0;
        if (P.seit[i] > 0.1) {
          // Gefangen. Vor einem Schieber wartet er (höchstens gut drei
          // Sekunden), bis der Schuss durchkäme.
          if (S.T.et[e].schieber && P.seit[i] < 3.4) {
            if (S.tick % 24 || !kaeme(S, i, zielPlatz(S, e, i))) continue;
          }
          P.modus[i] = "zielen"; P.seit[i] = 0; an[i] = false;
        }
      } else {
        // Losgelassen: warten, bis die Kugel am rechten Platz ist.
        P.seit[i] += K.TAKT;
        if (!hier || P.seit[i] > 2) { P.modus[i] = "frei"; P.seit[i] = 0; continue; }
        if (amFlipper && unten && platzAuf(S, i, e) >= zielPlatz(S, e, i)) { P.bis[i] = S.uhr + 0.14; an[i] = true; P.modus[i] = "frei"; P.seit[i] = 0; }
      }
    }
    return an;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      const an = state.autopilot ? pilot(S, state.autopilot) : [haeltLinks(), haeltRechts()];
      for (let j = 0; j < 2; j += 1) {
        // Ein Flipper schnappt auch leer hörbar hoch.
        if (an[j] && !S.fl[j].an && S.b.amFlipper !== j) ton("flipperturm.flipper", { laut: 0.45, hoehe: j ? 1.04 : 0.96 }, 40);
        S.fl[j].an = an[j];
      }
      kern.schritt(S);
      ereignisse(S);
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    const S = state.S;
    state.stoss = Math.max(0, state.stoss - dt * 3.2);
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      f.leben -= dt;
      if (f.leben <= 0) { state.funken.splice(i, 1); continue; }
      f.vy -= 260 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    // Die Spur der Kugel: nur, wenn sie fliegt.
    const b = S.b;
    if (!state.endet && Math.hypot(b.vx, b.vy) > 140) state.spur.push({ x: b.x, y: b.y, leben: 0.16 });
    for (let i = state.spur.length - 1; i >= 0; i -= 1) {
      state.spur[i].leben -= dt;
      if (state.spur[i].leben <= 0) state.spur.splice(i, 1);
    }
    // Dampf steigt vom Boden auf.
    if (!ruhig() && state.dampf.length < 16 && Math.random() < dt * 9) {
      state.dampf.push({ x: Math.random() * W, y: 0, v: 9 + Math.random() * 12, r: 4 + Math.random() * 6, leben: 1, max: 1 });
    }
    for (let i = state.dampf.length - 1; i >= 0; i -= 1) {
      const d = state.dampf[i];
      d.leben -= dt * 0.7;
      d.y += d.v * dt;
      if (d.leben <= 0) state.dampf.splice(i, 1);
    }
  }

  // Das Bild folgt der Etage der Kugel – und der Kugel selbst, wenn sie hoch fliegt.
  function kameraTakt(dt, sofort = false) {
    const S = state.S;
    const sicht = view.sicht || 170;
    let ziel = S.etage * ETAGE - view.unten;
    ziel = Math.max(ziel, S.b.y - sicht * 0.74);
    ziel = Math.min(ziel, S.b.y - 9);
    if (state.endet) ziel = state.kam;
    state.kam = sofort ? ziel : state.kam + (ziel - state.kam) * (1 - Math.exp(-dt * 5.5));
  }

  // Was die Aufzeichnung ausser dem Ort festhält: welche Flipper oben sind.
  const ortC = () => (state.S.fl[0].an ? 1 : 0) + (state.S.fl[1].an ? 2 : 0);

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Während der Boden die Kugel holt, läuft die Uhr weiter (die Schieber
    // fahren, die Aufzeichnung hält den letzten Ort fest): So sieht man das
    // Ende beim Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.uhr += dt;
    nebenbei(dt);
    kameraTakt(dt);
    klKessel?.laut(state.phase === "bereit" || state.endet ? 0 : gefahr() * 0.85);
    if (knopfLinks) knopfLinks.classList.toggle("ist-an", haeltLinks());
    if (knopfRechts) knopfRechts.classList.toggle("ist-an", haeltRechts());
    if (state.phase === "spiel" && !state.endet) {
      const S = state.S;
      gegner?.takt(state.punkte, { a: Math.round(S.b.x * 10), b: Math.round(S.b.y * 10), c: ortC() });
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
  const RAND = 3;                  // die Messingschienen links und rechts (Einheiten)
  const FELD_B = W + 2 * RAND;
  const SICHT_MIN = 158;           // so viel Turm ist in der Höhe mindestens zu sehen
  const OBEN = 102;                // eine Kachel reicht von 10 unter dem Boden der Etage bis hier
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, s: 4, m: 4, TH: 448, feldPx: 0, feldX0: 0, sicht: 170, unten: 12 };

  // Ein Flipper als Zeichen für die beiden Knöpfe unten.
  function flipperZeichen(rechts) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const blatt = document.createElementNS(ns, "path");
    blatt.setAttribute("d", "M5.2 7.4a3.6 3.6 0 0 1 4.5-1.2l9.6 6.3a2.3 2.3 0 0 1-2 4.1L6.4 13.9a3.6 3.6 0 0 1-1.2-6.5z");
    blatt.setAttribute("fill", "currentColor");
    if (rechts) blatt.setAttribute("transform", "translate(24 0) scale(-1 1)");
    svg.append(blatt);
    return svg;
  }

  function buildPlatz() {
    const platz = shell.el("div", "fu-platz");
    feld = shell.el("div", "fu-feld");
    canvas = document.createElement("canvas");
    canvas.className = "fu-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    // Die zwei Knöpfe: unten links die linken Flipper, unten rechts die
    // rechten. Gedrückt wird die ganze Hälfte des Bildes; die Knöpfe zeigen
    // nur, wo, und leuchten, solange ein Finger darauf liegt.
    const tipp = shell.el("div", "fu-tipp");
    tipp.setAttribute("aria-hidden", "true");
    knopfLinks = shell.el("span", "fu-knopf fu-knopf-links");
    knopfRechts = shell.el("span", "fu-knopf fu-knopf-rechts");
    knopfLinks.append(flipperZeichen(false));
    knopfRechts.append(flipperZeichen(true));
    tipp.append(knopfLinks, knopfRechts);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  let kacheln = [null, null];
  let bodenAlt = null;
  let glutAlt = null;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    // Bis zur doppelten Pixeldichte: Holz und Messing sind weich gemalt.
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    // Der Massstab: Der Turm füllt die Breite – ausser das Bild ist so flach,
    // dass man die nächste Klappe nicht mehr sähe. Eine Etage ist eine ganze
    // Zahl Bildpunkte hoch: So lassen sich die vorgemalten Wände ohne Naht
    // und ohne Strecken aufeinanderlegen.
    const s0 = Math.min(cssW / FELD_B, (cssH - frei) / SICHT_MIN);
    view.TH = Math.max(56, Math.round(ETAGE * s0 * dpr));
    view.m = view.TH / ETAGE;
    view.s = view.m / dpr;
    view.feldPx = Math.round(FELD_B * view.m);
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    view.feldX0 = Math.round((pw - view.feldPx) / 2);
    view.sicht = (cssH - frei) / view.s;
    view.unten = clamp(view.sicht * 0.085, 10, 16);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    kacheln = [null, null];
    bodenAlt = null;
    glutAlt = null;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Was sich nie ändert, wird einmal gemalt und dann nur noch
  // aufgelegt – eins zu eins, ohne Strecken. Auf dem iPhone rastert der
  // Prozessor jede Fläche; Verläufe über das ganze Bild in jedem Bild wären
  // zu teuer.
  // ---------------------------------------------------------------------------
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function rund(q, x, y, w, h, r) {
    q.beginPath();
    q.moveTo(x + r, y);
    q.arcTo(x + w, y, x + w, y + h, r);
    q.arcTo(x + w, y + h, x, y + h, r);
    q.arcTo(x, y + h, x, y, r);
    q.arcTo(x, y, x + w, y, r);
    q.closePath();
  }
  function schein(q, x, y, r, farbe, a) {
    const v = q.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, `rgba(${farbe},${a})`);
    v.addColorStop(0.35, `rgba(${farbe},${a * 0.45})`);
    v.addColorStop(1, `rgba(${farbe},0)`);
    q.fillStyle = v;
    q.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Die Wand einer Etage mit allem, was fest daran sitzt: Bretter, Schienen,
  // Rampen, Giebel, das Schild mit seinen Glühbirnen. Einmal dunkel, einmal
  // im Licht – erreicht die Kugel die Etage, blendet das eine ins andere.
  function kachel(hell) {
    const nr = hell ? 1 : 0;
    if (kacheln[nr]) return kacheln[nr];
    const bild = document.createElement("canvas");
    bild.width = view.feldPx;
    bild.height = view.TH;
    const q = bild.getContext("2d");
    const m = view.m;
    const X = (u) => (u + RAND) * m;
    const Y = (y) => (OBEN - y) * m;
    q.fillStyle = hell ? "#6a4228" : "#2a1a12";
    q.fillRect(0, 0, bild.width, bild.height);
    // Bretter, senkrecht – von oben bis unten gleich, so passt Kachel an Kachel.
    const TON = [0.05, 0.14, 0, 0.1, 0.03, 0.16, 0.07, 0.11];
    for (let p = 0; p < 8; p += 1) {
      const x0 = X(p * 12.5);
      q.fillStyle = `rgba(0,0,0,${TON[p]})`;
      q.fillRect(x0, 0, 12.5 * m, bild.height);
      q.fillStyle = "rgba(0,0,0,0.4)";
      q.fillRect(Math.round(x0), 0, Math.max(1, Math.round(m * 0.22)), bild.height);
      q.fillStyle = hell ? "rgba(255,225,180,0.09)" : "rgba(255,225,180,0.035)";
      q.fillRect(Math.round(x0 + m * 0.3), 0, Math.max(1, Math.round(m * 0.14)), bild.height);
    }
    // Maserung: feine Striche, keiner über den Rand.
    q.lineCap = "round";
    for (let n = 0; n < 90; n += 1) {
      const lang = (5 + hash01(n + 200) * 26) * m;
      const x = X(hash01(n) * W);
      const y = 2 * m + hash01(n + 100) * (bild.height - lang - 4 * m);
      q.strokeStyle = `rgba(${n % 3 ? "0,0,0" : "255,215,160"},${n % 3 ? 0.1 : hell ? 0.07 : 0.03})`;
      q.lineWidth = Math.max(1, m * (0.1 + hash01(n + 300) * 0.16));
      q.beginPath();
      q.moveTo(x, y);
      q.quadraticCurveTo(x + (hash01(n + 400) - 0.5) * 1.6 * m, y + lang / 2, x, y + lang);
      q.stroke();
    }
    if (hell) {
      // Das Licht der Birnen auf dem Holz.
      schein(q, X(50), Y(46), 46 * m, "255,205,130", 0.3);
      schein(q, X(7), Y(70), 28 * m, "255,190,110", 0.4);
      schein(q, X(93), Y(70), 28 * m, "255,190,110", 0.4);
    }
    const messing = hell ? ["#8a6a2a", "#ecd08a", "#7a5a22"] : ["#3f3118", "#6b5527", "#33260f"];
    // Der Giebel unter dem Loch zwischen den Flippern.
    q.lineJoin = "round";
    q.beginPath();
    q.moveTo(X(50), Y(1));
    q.lineTo(X(41.5), Y(-7.5));
    q.lineTo(X(58.5), Y(-7.5));
    q.closePath();
    q.fillStyle = hell ? "#4a2c18" : "#20130c";
    q.strokeStyle = "rgba(0,0,0,0.5)";
    q.lineWidth = 2.7 * m;
    q.stroke();
    q.strokeStyle = messing[hell ? 1 : 1];
    q.lineWidth = 2 * m;
    q.stroke();
    q.fill();
    // Die Rampen: Holz mit einer Messingkante.
    for (let seite = -1; seite <= 1; seite += 2) {
      const ax = X(kern.zuX(seite, K.RAMPE_AX)), ay = Y(K.RAMPE_AY);
      const bx = X(kern.zuX(seite, K.RAMPE_BX)), by = Y(K.RAMPE_BY);
      const strich = (dy, breit, farbe) => {
        q.strokeStyle = farbe;
        q.lineWidth = breit * m;
        q.beginPath();
        q.moveTo(ax, ay + dy * m);
        q.lineTo(bx, by + dy * m);
        q.stroke();
      };
      strich(0.9, 3.4, "rgba(0,0,0,0.4)");
      strich(0, 3, hell ? "#b57a40" : "#5c3b21");
      strich(0.45, 1.5, hell ? "#8f5a2c" : "#452b17");
      strich(-1.05, 0.55, hell ? "#f3d690" : "#86683a");
    }
    // Das Schild der Etage – die Zahl kommt beim Zeichnen dazu – mit drei Birnen je Seite.
    rund(q, X(40.6), Y(51.2), 18.8 * m, 10.4 * m, 1.6 * m);
    q.fillStyle = messing[1];
    q.fill();
    rund(q, X(41.6), Y(50.2), 16.8 * m, 8.4 * m, 1.1 * m);
    q.fillStyle = hell ? "#123a2f" : "#0e1f1a";
    q.fill();
    for (const x of [22, 29, 36, 64, 71, 78]) {
      q.fillStyle = messing[0];
      q.beginPath(); q.arc(X(x), Y(46), 1.7 * m, 0, TAU); q.fill();
      if (hell) schein(q, X(x), Y(46), 7.5 * m, "255,214,120", 0.6);
      q.fillStyle = hell ? "#fff6d0" : "#5a3c14";
      q.beginPath(); q.arc(X(x), Y(46), 1.15 * m, 0, TAU); q.fill();
    }
    // Zwei Wandlampen.
    for (const x of [7, 93]) {
      q.strokeStyle = messing[0];
      q.lineWidth = 0.8 * m;
      q.beginPath(); q.moveTo(X(x < 50 ? 0 : W), Y(66)); q.quadraticCurveTo(X(x), Y(65), X(x), Y(68.5)); q.stroke();
      q.fillStyle = messing[1];
      q.beginPath(); q.arc(X(x), Y(68.4), 1.3 * m, 0, TAU); q.fill();
      q.fillStyle = hell ? "#fff3c4" : "#4a3212";
      q.beginPath(); q.arc(X(x), Y(70.6), 1.9 * m, 0, TAU); q.fill();
    }
    // Wo die Flipper sitzen.
    for (const x of [K.PX, W - K.PX]) {
      q.fillStyle = "rgba(0,0,0,0.45)";
      q.beginPath(); q.arc(X(x), Y(K.PY) + 0.5 * m, 3.3 * m, 0, TAU); q.fill();
      q.fillStyle = messing[0];
      q.beginPath(); q.arc(X(x), Y(K.PY), 2.9 * m, 0, TAU); q.fill();
    }
    // Die Messingschienen links und rechts, mit Nieten.
    for (let seite = 0; seite < 2; seite += 1) {
      const x0 = seite ? X(W) : 0;
      const v = q.createLinearGradient(x0, 0, x0 + RAND * m, 0);
      v.addColorStop(0, messing[seite ? 1 : 2]);
      v.addColorStop(0.5, messing[seite ? 0 : 1]);
      v.addColorStop(1, messing[seite ? 2 : 0]);
      q.fillStyle = v;
      q.fillRect(x0, 0, RAND * m, bild.height);
      q.fillStyle = "rgba(0,0,0,0.5)";
      q.fillRect(seite ? x0 : RAND * m - Math.max(1, m * 0.2), 0, Math.max(1, m * 0.2), bild.height);
      for (let k = 0; k < 8; k += 1) {
        q.fillStyle = "rgba(0,0,0,0.35)";
        q.beginPath(); q.arc(x0 + RAND * m / 2, Y(-3 + 14 * k) + 0.2 * m, 0.8 * m, 0, TAU); q.fill();
        q.fillStyle = hell ? "#fff0bd" : "#8a7340";
        q.beginPath(); q.arc(x0 + RAND * m / 2, Y(-3 + 14 * k), 0.6 * m, 0, TAU); q.fill();
      }
    }
    kacheln[nr] = bild;
    return bild;
  }

  // Der Boden, der nachrückt: eine genietete Eisenplatte mit glühender Kante.
  function bodenBild() {
    if (bodenAlt) return bodenAlt;
    const bild = document.createElement("canvas");
    const m = view.m;
    bild.width = view.feldPx;
    bild.height = Math.round(9 * m);
    const q = bild.getContext("2d");
    const v = q.createLinearGradient(0, 0, 0, bild.height);
    v.addColorStop(0, "#fff1b0");
    v.addColorStop(0.1, "#ff9a3c");
    v.addColorStop(0.2, "#5a4038");
    v.addColorStop(0.55, "#2c2422");
    v.addColorStop(1, "#070505");
    q.fillStyle = v;
    q.fillRect(0, 0, bild.width, bild.height);
    for (let x = 4; x < FELD_B; x += 8) {
      q.fillStyle = "rgba(0,0,0,0.5)";
      q.beginPath(); q.arc(x * m, 3.9 * m, 0.9 * m, 0, TAU); q.fill();
      q.fillStyle = "#8d7468";
      q.beginPath(); q.arc(x * m, 3.6 * m, 0.7 * m, 0, TAU); q.fill();
    }
    bodenAlt = bild;
    return bild;
  }
  // Die Glut über seiner Kante.
  function glutBild() {
    if (glutAlt) return glutAlt;
    const bild = document.createElement("canvas");
    bild.width = view.feldPx;
    bild.height = Math.round(34 * view.m);
    const q = bild.getContext("2d");
    const v = q.createLinearGradient(0, 0, 0, bild.height);
    v.addColorStop(0, "rgba(255,110,40,0)");
    v.addColorStop(0.6, "rgba(255,110,40,0.16)");
    v.addColorStop(1, "rgba(255,150,60,0.6)");
    q.fillStyle = v;
    q.fillRect(0, 0, bild.width, bild.height);
    glutAlt = bild;
    return bild;
  }

  // Die Kugel: Chrom, einmal gemalt (je Farbe – die Gegner sind Kugeln aus Licht).
  const kugeln = new Map();
  function kugelBild(farbe = "") {
    if (kugeln.has(farbe)) return kugeln.get(farbe);
    const bild = document.createElement("canvas");
    bild.width = 96;
    bild.height = 96;
    const q = bild.getContext("2d");
    const v = q.createRadialGradient(36, 32, 3, 48, 48, 46);
    if (farbe) {
      v.addColorStop(0, "#ffffff");
      v.addColorStop(0.3, farbe);
      v.addColorStop(1, "rgba(0,0,0,0.25)");
    } else {
      v.addColorStop(0, "#ffffff");
      v.addColorStop(0.22, "#e9edf2");
      v.addColorStop(0.6, "#8d98a6");
      v.addColorStop(0.86, "#3b4350");
      v.addColorStop(1, "#1c2029");
    }
    q.fillStyle = v;
    q.beginPath(); q.arc(48, 48, 46, 0, TAU); q.fill();
    if (!farbe) {
      // Das warme Licht des Turms spiegelt sich unten.
      const w = q.createRadialGradient(56, 70, 0, 56, 70, 26);
      w.addColorStop(0, "rgba(255,190,110,0.55)");
      w.addColorStop(1, "rgba(255,190,110,0)");
      q.fillStyle = w;
      q.beginPath(); q.arc(48, 48, 46, 0, TAU); q.fill();
    }
    kugeln.set(farbe, bild);
    return bild;
  }
  // Ein weicher Lichtkreis je Farbe.
  const scheine = new Map();
  function scheinBild(farbe) {
    if (scheine.has(farbe)) return scheine.get(farbe);
    const bild = document.createElement("canvas");
    bild.width = 96;
    bild.height = 96;
    schein(bild.getContext("2d"), 48, 48, 48, farbe, 1);
    scheine.set(farbe, bild);
    return bild;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen – alles in Bildpunkten der Leinwand
  // ---------------------------------------------------------------------------
  let X = (x) => x;
  let Y = (y) => y;
  function licht(x, y, r, farbe, a) {
    if (a <= 0.01) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(scheinBild(farbe), X(x) - r * view.m, Y(y) - r * view.m, r * 2 * view.m, r * 2 * view.m);
    g.globalAlpha = 1;
  }
  function linie(x1, y1, x2, y2, breit, farbe) {
    g.strokeStyle = farbe;
    g.lineWidth = breit * view.m;
    g.beginPath();
    g.moveTo(X(x1), Y(y1));
    g.lineTo(X(x2), Y(y2));
    g.stroke();
  }
  function kreis(x, y, r, farbe) {
    g.fillStyle = farbe;
    g.beginPath();
    g.arc(X(x), Y(y), r * view.m, 0, TAU);
    g.fill();
  }

  function zeichneKlappe(e) {
    const S = state.S, m = view.m;
    const kl = e.klappe, y0 = e.y0;
    const a = Math.max(0, kl.a), b = kl.b;
    const x1 = kern.zuX(kl.seite, a), y1 = y0 + kern.rampeY(a);
    const x2 = kern.zuX(kl.seite, b), y2 = y0 + kern.rampeY(b);
    const ziel = e.i === S.etage + 1 && !state.endet;
    const blitz = clamp(1 - (state.zeit - (state.blitz[e.i] ?? -9)) / 0.5, 0, 1);
    // Der Schlitz im Holz – und darin die Klappe aus Licht.
    g.lineCap = "butt";
    linie(x1, y1, x2, y2, 3.7, "#150d08");
    g.lineCap = "round";
    if (ziel || blitz > 0) {
      const puls = ziel ? 0.6 + 0.4 * Math.sin(state.zeit * 5.2) : 0;
      g.globalCompositeOperation = "lighter";
      linie(x1, y1, x2, y2, 5.5 + 4 * blitz, `rgba(90,255,200,${0.1 + 0.12 * puls + 0.35 * blitz})`);
      g.globalCompositeOperation = "source-over";
    }
    const k = 0.9 / Math.hypot(x2 - x1, y2 - y1);
    linie(lerp(x1, x2, k), lerp(y1, y2, k), lerp(x2, x1, k), lerp(y2, y1, k), 1.7, ziel || blitz > 0.3 ? "#9dffe4" : e.i <= S.etage ? "#2a6f60" : "#3fa890");
    if (ziel) {
      // Zwei Pfeile darunter: Hier geht es hinauf.
      const cx = X((x1 + x2) / 2), cy = Y((y1 + y2) / 2);
      g.lineJoin = "round";
      g.lineWidth = 0.9 * m;
      for (let n = 0; n < 2; n += 1) {
        const yy = cy + (5.2 + 4 * n) * m;
        g.strokeStyle = `rgba(140,255,225,${0.35 + 0.5 * Math.max(0, Math.sin(state.zeit * 5.2 - n * 1.2))})`;
        g.beginPath();
        g.moveTo(cx - 2.4 * m, yy + 1.6 * m);
        g.lineTo(cx, yy);
        g.lineTo(cx + 2.4 * m, yy + 1.6 * m);
        g.stroke();
      }
    }
  }

  function zeichneFlipper(seite, y0, th) {
    const m = view.m;
    const px = X(kern.zuX(seite, K.PX)), py = Y(y0 + K.PY);
    const ex = X(kern.zuX(seite, K.PX + Math.cos(th) * K.FL)), ey = Y(y0 + K.PY + Math.sin(th) * K.FL);
    const w = Math.atan2(ey - py, ex - px);
    const form = (dy) => {
      g.beginPath();
      g.arc(px, py + dy, 2.45 * m, w + Math.PI / 2, w - Math.PI / 2);
      g.arc(ex, ey + dy, 1.8 * m, w - Math.PI / 2, w + Math.PI / 2);
      g.closePath();
    };
    form(0.8 * m);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fill();
    form(0);
    g.fillStyle = "#f4e9d2";
    g.fill();
    g.strokeStyle = "#cf3a2e";
    g.lineWidth = 0.7 * m;
    g.stroke();
    g.fillStyle = "#d9b45a";
    g.beginPath(); g.arc(px, py, 1 * m, 0, TAU); g.fill();
  }

  function zeichneEtage(e) {
    const S = state.S, m = view.m;
    const y0 = e.y0;
    const hell = e.i <= S.hoch;
    // Die Zahl auf dem Schild.
    g.font = `700 ${Math.round(6.4 * m)}px Georgia, "Times New Roman", serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = hell ? "#ffe7a6" : "#6b5d44";
    g.fillText(String(e.i), X(50), Y(y0 + 45.8));
    if (e.klappe) zeichneKlappe(e);
    g.lineCap = "round";
    if (e.steg) {
      linie(50, y0 + K.STEG_UNTEN, 50, y0 + K.STEG_OBEN, 3.5, "rgba(0,0,0,0.5)");
      linie(50, y0 + K.STEG_UNTEN, 50, y0 + K.STEG_OBEN, 2.9, hell ? "#c9a14a" : "#6a5527");
      linie(49.4, y0 + K.STEG_UNTEN, 49.4, y0 + K.STEG_OBEN, 0.6, hell ? "#fff0bd" : "#917a45");
      kreis(50, y0 + K.STEG_OBEN, 1.75, "#cf3a2e");
    }
    for (const s of e.stifte) {
      kreis(s.x, y0 + s.y - 0.4, s.r + 0.35, "rgba(0,0,0,0.5)");
      kreis(s.x, y0 + s.y, s.r, hell ? "#d9b45a" : "#7d6630");
      kreis(s.x - 0.6, y0 + s.y + 0.6, s.r * 0.36, hell ? "#fff3c9" : "#a89055");
    }
    if (e.bock) {
      const k = e.bock;
      const schlug = clamp(1 - (state.zeit - (state.bock.get(e.i) ?? -9)) / 0.28, 0, 1);
      const r = k.r * (1 + 0.12 * schlug);
      kreis(k.x, y0 + k.y - 0.6, r + 0.5, "rgba(0,0,0,0.5)");
      kreis(k.x, y0 + k.y, r, "#cf3a2e");
      kreis(k.x, y0 + k.y, r * 0.74, "#f4e9d2");
      kreis(k.x, y0 + k.y, r * 0.5, hell ? "#d9b45a" : "#8a7340");
      kreis(k.x - r * 0.16, y0 + k.y + r * 0.16, r * 0.16, "#fff3c9");
      if (schlug > 0) { g.globalCompositeOperation = "lighter"; licht(k.x, y0 + k.y, k.r * 3.2, "255,120,80", schlug * 0.9); g.globalCompositeOperation = "source-over"; }
    }
    if (e.schieber) {
      const o = kern.schieberOrt(e.schieber, y0, S.uhr);
      linie(o.ax, o.ay - 0.6, o.bx, o.by - 0.6, 3.9, "rgba(0,0,0,0.5)");
      linie(o.ax, o.ay, o.bx, o.by, 3.2, "#4b5058");
      linie(o.ax, o.ay + 0.7, o.bx, o.by + 0.7, 0.7, "#a9b0bb");
      kreis(o.ax, o.ay, 1.05, "#cf3a2e");
      kreis(o.bx, o.by, 1.05, "#cf3a2e");
    }
    zeichneFlipper(-1, y0, S.fl[0].th);
    zeichneFlipper(1, y0, S.fl[1].th);
  }

  function zeichneKugel(x, y, farbe = "") {
    const r = R * view.m;
    g.drawImage(kugelBild(farbe), X(x) - r, Y(y) - r, r * 2, r * 2);
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    orte.forEach((o) => {
      // Wem im Live-Modus zugeschaut wird, der ist die Kugel selbst – kein
      // Geist dazu, nur sein Name (geist.js, namen).
      if (o.ziel) return;
      g.globalAlpha = 0.5 * o.blass;
      zeichneKugel(o.a / 10, o.b / 10, o.farbe);
    });
    g.globalAlpha = 1;
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const dy = Math.round((o.b / 10 - state.S.b.y) / ETAGE);
      return { ...o, sx: X(o.a / 10) / dpr, sy: Y(o.b / 10 + R + 2) / dpr, weit: `${dy > 0 ? "+" : ""}${dy}` };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  const FUNKEN_FARBE = ["#ffe9a8", "#9dffe4", "#ff9a5c"];
  function zeichneFunken() {
    if (!state.funken.length) return;
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const f of state.funken) {
      g.globalAlpha = clamp(f.leben / f.max, 0, 1);
      g.strokeStyle = FUNKEN_FARBE[f.farbe] || FUNKEN_FARBE[0];
      g.lineWidth = 0.55 * view.m;
      g.beginPath();
      g.moveTo(X(f.x), Y(f.y));
      g.lineTo(X(f.x - f.vx * 0.03), Y(f.y - f.vy * 0.03));
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneBoden(ph) {
    const S = state.S, m = view.m;
    const yb = Math.round(Y(S.blende));
    if (yb > ph + 36 * m) return;
    const x0 = Math.round(X(-RAND));
    const nah = gefahr();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = clamp(0.55 + 0.45 * nah * (0.7 + 0.3 * Math.sin(state.zeit * 9)), 0, 1);
    const glut = glutBild();
    g.drawImage(glut, x0, yb - glut.height);
    g.globalCompositeOperation = "source-over";
    for (const d of state.dampf) {
      g.globalAlpha = 0.13 * d.leben;
      g.fillStyle = "#ffd9c0";
      g.beginPath();
      g.arc(X(d.x), yb - d.y * m, d.r * m * (1.4 - d.leben * 0.5), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#070505";
    g.fillRect(x0, yb + 4 * m, view.feldPx, Math.max(0, ph - yb));
    g.drawImage(bodenBild(), x0, yb - Math.round(0.6 * m));
  }

  function zeichnen() {
    if (!g || !state.S || !view.feldPx) return;
    const S = state.S, m = view.m;
    const pw = canvas.width, ph = canvas.height;
    const wackel = ruhig() ? 0 : state.stoss * 1.6 * view.dpr;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#0a0605";
    g.fillRect(0, 0, pw, ph);
    const basis = ph + Math.round(state.kam * m) + dy;
    const x0 = view.feldX0 + dx;
    X = (x) => x0 + (x + RAND) * m;
    Y = (y) => basis - y * m;
    g.save();
    g.beginPath();
    g.rect(x0, 0, view.feldPx, ph);
    g.clip();
    const von = Math.max(0, Math.floor((state.kam - OBEN) / ETAGE));
    const bis = Math.floor((state.kam + ph / m + 10) / ETAGE);
    kern.turmBis(S.T, bis + 1);
    const oben102 = Math.round(OBEN * m);
    for (let i = von; i <= bis; i += 1) {
      const y = basis - i * view.TH - oben102;
      const an = i <= S.hoch;
      const t = an ? (state.zeit - (state.licht[i] ?? -9)) / 0.45 : 0;
      if (!an || t < 1) g.drawImage(kachel(false), x0, y);
      if (an) {
        g.globalAlpha = clamp(t, 0, 1);
        g.drawImage(kachel(true), x0, y);
        g.globalAlpha = 1;
        // Die Lichter gehen an: Einen Augenblick lang ist die Etage überhell.
        if (t < 2.4 && !ruhig()) {
          g.globalCompositeOperation = "lighter";
          g.fillStyle = `rgba(255,205,130,${0.2 * Math.max(0, 1 - t / 2.4)})`;
          g.fillRect(x0, y, view.feldPx, view.TH);
          g.globalCompositeOperation = "source-over";
        }
      }
    }
    // Der Sockel unter der untersten Etage.
    const ySockel = Math.round(Y(3));
    if (ySockel < ph) {
      g.fillStyle = "#1c110b";
      g.fillRect(x0, ySockel, view.feldPx, ph - ySockel);
      g.fillStyle = "#b8923f";
      g.fillRect(x0, ySockel, view.feldPx, Math.max(2, Math.round(1.1 * m)));
      g.font = `700 ${Math.round(5 * m)}px Georgia, "Times New Roman", serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#8a6d34";
      g.fillText("F L I P P E R T U R M", X(50), Y(-7));
    }
    for (let i = von; i <= bis; i += 1) zeichneEtage(S.T.et[i]);
    zeichneGeister();
    // Die Kugel und ihre Spur.
    if (state.spur.length) {
      g.globalCompositeOperation = "lighter";
      for (const p of state.spur) licht(p.x, p.y, R * 1.25, "255,214,150", (p.leben / 0.16) * 0.3);
      g.globalCompositeOperation = "source-over";
    }
    const versunken = state.endet ? clamp((state.zeit - state.endet) / 0.25, 0, 1) : 0;
    if (versunken < 1) {
      g.globalAlpha = 1 - versunken;
      zeichneKugel(S.b.x, S.b.y);
      g.globalAlpha = 1;
    }
    zeichneFunken();
    zeichneBoden(ph);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf durch seinen eigenen Turm: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit denselben Turm, die Uhr
  // läuft wie damals (nach ihr fahren die Schieber und steigt der Boden), und
  // die Kugel liegt Bild für Bild dort, wo sie war.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kesselAn();
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    // Die allererste Probe ist leer (geist.js schreibt sie vor dem ersten
    // Ort): Bis die zweite da ist, liegt die Kugel am Start.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S, b = S.b;
    b.x = clamp((s.a || 0) / 10, R, W - R);
    b.y = (s.b || 0) / 10;
    b.vx = (s.va || 0) / 10;
    b.vy = (s.vb || 0) / 10;
    const uhrVor = S.uhr;
    S.uhr = s.t / 1000;
    const vergangen = Math.max(0, S.uhr - uhrVor);
    // Die Flipper: Welche oben sind, steht in der Aufzeichnung.
    const c = Math.round(s.c) || 0;
    for (let j = 0; j < 2; j += 1) {
      const f = S.fl[j];
      const an = Boolean(c & (1 << j));
      if (an && !f.an) {
        // Ging er unter der Kugel hoch, war es ein Schlag.
        const nah = Math.abs(b.x - kern.zuX(j ? 1 : -1, K.PX + K.FL / 2)) < K.FL && Math.abs(b.y - (S.etage * ETAGE + K.PY + 6)) < 14;
        ton("flipperturm.flipper", { laut: nah ? 0.8 : 0.45, hoehe: j ? 1.04 : 0.96 }, 30);
        if (nah) { ton("flipperturm.schlag", { laut: 0.9 }, 30); funkenStoss(b.x, b.y - 2, 7, 70, 0, 40); }
      }
      f.an = an;
      f.th = an ? Math.min(K.UP, f.th + K.OM_UP * vergangen) : Math.max(K.REST, f.th - K.OM_AB * vergangen);
    }
    // Die Etage folgt dem Ort, die höchste der Zahl.
    kern.turmBis(S.T, Math.floor(b.y / ETAGE) + 3);
    const etage = kern.etageNach(S.etage, b.x, b.y);
    if (etage < S.etage) ton("flipperturm.hinab", { laut: 0.7 }, 200);
    const punkte = Math.max(0, Math.round(s.punkte));
    if (etage > S.etage || punkte > S.hoch) {
      const neu = punkte > S.hoch;
      S.hoch = Math.max(S.hoch, punkte);
      etageErreicht(neu ? S.hoch : etage, neu);
    }
    S.etage = etage;
    S.blende = Math.max(S.blende + (K.BLENDE_V0 + K.BLENDE_A * S.uhr) * vergangen, S.hoch * ETAGE - K.BLENDE_FERN);
    // Hier hat der Boden sie geholt (c, Bit 4): Die Tafel kommt danach
    // (geist.js). Live endet die Runde auch ohne das – dann wird es nur still.
    if (c & 4) {
      S.blende = Math.max(S.blende, b.y - R);
      sturz(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kesselAus();
  }

  // ---------------------------------------------------------------------------
  // Die Daumen
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kesselAn();
    kids()?.vibrate?.(8);
  }

  function druecken(seite, kennung = "taste") {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (kennung === "taste") tasten[seite] = true; else finger.set(kennung, seite);
    if (state.phase === "bereit" && !shell.live) losGehts();
  }

  function loslassen(seite, kennung = "taste") {
    if (kennung === "taste") { if (seite) tasten[seite] = false; else { tasten.links = false; tasten.rechts = false; } } else finger.delete(kennung);
  }

  function allesLos() {
    finger.clear();
    tasten.links = false;
    tasten.rechts = false;
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    kesselAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neuerTurm(() => zufall.zahl()));
    kern.turmBis(state.S.T, 6);
    state.phase = "bereit";
    state.punkte = 0;
    state.schlaege = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.licht = [-9];
    state.blitz = [];
    state.bock = new Map();
    state.stoss = 0;
    state.spur = [];
    state.funken = [];
    state.dampf = [];
    if (state.autopilot) state.autopilot = pilotNeu();
    allesLos();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt fu-prompt", "Links und rechts: die Flipper. Halten fängt die Kugel.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    kameraTakt(0, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 200 + ziel * 30);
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

  const GRUND_TEXT = { boden: "Der Boden hat die Kugel geholt", zeit: "" };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kesselAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    allesLos();
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.dauer || state.S.uhr)} Sekunden`;
    shell.showResult({
      label: "Deine Etagen",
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
    title: "Flipperturm",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "flipperTower", fassung: "t1", zufall, einheit: "Etagen", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "flipperTower", host, art: "tempo", fassung: "t1", alle: true, zufall, uhr: () => (state.S ? state.S.uhr * 1000 : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Jeder Finger zählt für die Hälfte des Bildes, auf der er aufsetzt – auch
  // wenn er danach hinüberrutscht.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const r = host.getBoundingClientRect();
    druecken(event.clientX < r.left + r.width / 2 ? "links" : "rechts", event.pointerId);
  });
  const fingerWeg = (event) => loslassen(null, event.pointerId);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  // Wer das Fenster verlässt, nimmt auch die Daumen von den Flippern.
  window.addEventListener("blur", allesLos);

  const TASTE_SEITE = { a: "links", A: "links", ArrowLeft: "links", d: "rechts", D: "rechts", ArrowRight: "rechts" };
  document.addEventListener("keydown", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (!seite) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken(seite);
  });
  document.addEventListener("keyup", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (seite) loslassen(seite);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kesselAus(); });

  // Der Turm als Text: die ersten n Etagen – für die Prüfung «derselbe Turm».
  function kursText(n = 20) {
    const T = state.S.T;
    kern.turmBis(T, n + 1);
    const z = (v) => Math.round(v * 10) / 10;
    return T.et.slice(0, n + 1).map((e) => [
      e.i,
      e.klappe ? `${e.klappe.seite < 0 ? "L" : "R"}${z(e.klappe.a)}-${z(e.klappe.b)}` : "–",
      e.steg ? "Steg" : "",
      e.stifte.map((s) => `s${z(s.x)}/${z(s.y)}`).join(","),
      e.bock ? `b${z(e.bock.x)}/${z(e.bock.y)}` : "",
      e.schieber ? `v${z(e.schieber.u0)}>${z(e.schieber.u1)}@${z(e.schieber.phase * 100)}` : "",
    ].filter((t) => t !== "").join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFlipperturm = {
    K, kern, state, view, takt, zeichnen, druecken, loslassen, allesLos, losGehts, kursText,
    pilot, pilotNeu, platzAuf, zielPlatz, kopie, kaeme, gefahr,
    haelt: () => [haeltLinks(), haeltRechts()],
    // Der eingebaute Pilot spielt (true) oder die Daumen (false).
    autopilot(an) { state.autopilot = an ? pilotNeu() : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
