/*
 * dominobahn.js – Dominobahn.
 * ---------------------------------------------------------------------------
 * Ein langer Holztisch am Abend, im warmen Licht der Lampen: Tassen, Bücher,
 * Teelichter, Kaffeeflecken, ein Läufer, Bücher als Treppe – und zwischen den
 * Tischen Lücken. Hinter deinem Finger kippt eine Dominokette, und du legst
 * die Steine davor.
 *
 * Der Stift ist der Kopf der Kette. Gesteuert wird wie im Zeitlupen-Ninja:
 * Ziehen gibt die Richtung (es zählt die letzte Zugrichtung, nicht wo der
 * Finger liegt), und solange er liegt, läuft der Stift von selbst weiter –
 * kein Nachgreifen. Loslassen hält ihn an, die Front nicht. Am Rechner zieht
 * die Maus mit gedrückter Taste, oder es gelten die Pfeiltasten und WASD.
 * Der Stift läuft mit K.V_STIFT0 oder dem K.V_STIFT_F-fachen der Front
 * (höchstens K.V_STIFT_MAX), und ist er einen Abstand vom letzten Stein
 * entfernt, steht dort der nächste – schneller weiter (K.A0 … K.A_MAX).
 * Er biegt je Stein höchstens 30° (K.DREH_COS): Ein Zug zur Seite gibt einen
 * Bogen. Ein Zug gegen die Kette (mehr als 125°, K.ZURUECK_COS) lässt ihn
 * die Kette zurücklaufen und Steine aufnehmen, solange sie noch nicht
 * fallen. Die Kamera folgt der Front; weiter als bis zum oberen Rand der
 * Sicht läuft der Stift nicht. Wer zu langsam ist, wird eingeholt: Die Front
 * kippt mit wachsendem Tempo (K.V0 … K.V1, dann weiter), und erreicht sie
 * den letzten Stein, ist Schluss.
 *
 * Was die Kette stoppen würde, ist vorher zu sehen: Der nächste Stein steht
 * als Schatten am Stift, rot, wenn er nicht hielte – Kurve zu eng (über
 * K.KNICK_COS), auf einem Ding, im Kaffee, auf der eigenen Kette, schräg über
 * eine Kante (Läufer, Bücher-Treppe: höchstens K.KANTE_COS schräg) oder in
 * der Lücke. Ein solcher Stein wird nie gelegt: Der Stift bleibt davor
 * stehen und pulsiert rot, bis eine andere Richtung frei ist – derweil kommt
 * die Front näher. Vor einer Lücke zwischen zwei Tischen wird der letzte
 * Stein zum Rampenstein: hoch, so dass er K.RAMPE_REICH weit hinüberreicht.
 * Über breite Lücken führt ein schmales Brett. Fähnchen auf Korken geben
 * K.BONUS Punkte, wenn ein fallender Stein höchstens K.BONUS_R daneben steht.
 *
 * Punkte: jeder Stein, der fällt, einer – dazu die Fähnchen.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in Steinlängen, nur mit
 * Grundrechenarten und Wurzeln: dieselbe Saat (zufall.js – im Turnier für
 * alle dieselbe Welt) und derselbe Finger geben auf jedem Gerät dieselbe
 * Kette. Der Finger zählt alle drei Schritte (33 ms, im Takt der
 * Aufzeichnung): Die Steuerung (kern.lenken) macht aus seiner Richtung ein
 * Ziel für den Stift, und die Aufzeichnung (geist.js) hält genau diese Ziele fest,
 * und wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu entstehen.
 *
 * Die Gegner (geist.js) ziehen als blasse Ringe mit (a, b: wohin ihr Stift
 * sollte, in Zehnteln; c: 1 solange der Finger lag, 4 nach dem Ende).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "dominobahn") return;

  const host = document.querySelector("#db-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – wo was auf dem Tisch steht, wo die Lücken
  // sind. Licht, Holzmaserung, Staub und Dampf nehmen feste Zahlen oder
  // Math.random.
  const zufall = window.LernappZufall?.fuer?.("dominoRun") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Welt, die Kette, der Stift und die Front – ohne Bild und
  // ohne Ton. Gemessen wird in Steinlängen (Einheiten): y führt den Tisch
  // hinauf (im Bild nach oben), x quer, 0 in der Mitte.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; der Finger zählt alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Der Tisch ist TB breit; der Stift bleibt höchstens XR von der Mitte.
      TB: 12, XR: 5.5,
      // Die Sicht – auf jedem Bildschirm dieselbe: SICHT hoch. Die Front steht
      // FRONT_U über ihrem unteren Rand (die Kamera folgt ihr mit KAM je
      // Schritt, nur hinauf); der Stift bleibt OBEN_RAND unter dem oberen.
      SICHT: 22, FRONT_U: 4.5, OBEN_RAND: 1.2, KAM: 0.06,
      // Die Steine: ST_W breit, ST_H hoch, ST_T dick. Ruhig gezogen liegen sie
      // A0 auseinander; ab V_RUHIG (Einheiten je Sekunde, geglättet mit
      // V_GLATT je Schritt) weiter, bei V_GRENZE A_MAX – darüber zu weit.
      ST_W: 0.8, ST_H: 1.5, ST_T: 0.22,
      A0: 0.9, A_MAX: 1.4, A_MIN: 0.3, V_RUHIG: 10, V_GRENZE: 26, V_GLATT: 0.08,
      // Biegt die Kette um mehr als KNICK (cos 38°), verfehlt der fallende Stein
      // den nächsten. Über eine Kante (Läufer, Bücher) höchstens KANTE schräg
      // (cos 35°). Ein Stein braucht STEIN_R Platz bis zu jedem Ding und
      // KETTE_R bis zu jedem anderen Stein.
      KNICK_COS: 0.788, KANTE_COS: 0.819, STEIN_R: 0.38, KETTE_R: 0.72,
      // Zurücknehmen: Der Stift kommt bis UNDO_R an den vorletzten Stein.
      UNDO_R: 0.45,
      // Die Steuerung «Richtung halten»: Solange der Finger liegt, läuft der
      // Stift von selbst in die gewählte Richtung – mit V_STIFT0 Einheiten je
      // Sekunde oder dem V_STIFT_F-fachen der Front, höchstens V_STIFT_MAX
      // (so stehen die Steine nie zu weit). Er biegt je Stein höchstens um
      // den Winkel von DREH_COS/DREH_SIN (30°, sicher unter KNICK). Zeigt die
      // Richtung mehr als ZURUECK_COS (125°) gegen die Kette, läuft er die
      // Kette zurück und nimmt Steine auf.
      V_STIFT0: 9, V_STIFT_F: 1.35, V_STIFT_MAX: 20, DREH_COS: 0.866, DREH_SIN: 0.5, ZURUECK_COS: -0.574,
      // Die Lücke: Der Rampenstein steht RAND_M vor ihrer Kante, ist RAMPE_H
      // hoch und reicht RAMPE_REICH weit; drüben steht der nächste Stein LANDE
      // hinter der Kante. Das Brett über breite Lücken ist LINEAL_B breit.
      RAND_M: 0.15, LANDE: 0.35, RAMPE_REICH: 3.1, RAMPE_H: 3, LINEAL_B: 1.4,
      // Die Front: Der Anstoss kommt nach VORLAUF Sekunden. Dann kippt sie mit
      // V0 (Einheiten je Sekunde) bis T0, wird bis T1 schneller (V1) und danach
      // je Sekunde um V2. Ein fallender Stein reicht REICH weit (der
      // Rampenstein RAMPE_FALL): Steht dort keiner mehr, ist Schluss.
      VORLAUF: 1.4, V0: 3.6, T0: 12, V1: 12, T1: 50, V2: 0.12, REICH: 0.55, RAMPE_FALL: 1.7,
      // N0 Steine stehen schon am Start.
      N0: 6,
      // Ein Fähnchen: BONUS Punkte für einen fallenden Stein bis BONUS_R daneben.
      BONUS: 25, BONUS_R: 1.5,
      // Die Welt: Die ersten EINSTIEG Einheiten sind frei; danach wird sie über
      // RAMPE Einheiten schwerer (q von 0 bis 1, erst sanft: KURVE).
      EINSTIEG: 22, RAMPE: 520, KURVE: 0.7,
      // Der Anlauf zwischen zwei Stellen (anfangs, zuletzt, Streuung dazu).
      ANLAUF0: 8, ANLAUF1: 3, STREU0: 4, STREU1: 2,
      // Durchlässe: So viel Spielraum (halbe Breite, für die Mitte der Steine)
      // lässt die Öffnung, und so weit springt sie quer (anfangs, zuletzt).
      ENGE0: 1.6, ENGE1: 0.6, SEITE0: 2.2, SEITE1: 4.2,
      // Die vorgeschlagene Bahn biegt höchstens so eng (Radius, anfangs, zuletzt).
      BOGEN0: 3.4, BOGEN1: 2.3,
      // Lücken zwischen den Tischen (anfangs, zuletzt) und die breiten mit Brett.
      LUECKE0: 1.15, LUECKE1: 2.05, BRETT0: 3.1, BRETT1: 3.8,
      // So schräg liegen Läufer und Bücher höchstens (dy je dx, anfangs, zuletzt).
      NEIG0: 0.05, NEIG1: 0.38,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const ZELLE = 4;

    // Wie schnell die Front t Sekunden nach dem Anstoss kippt.
    function tempo(t) {
      if (t <= K.T0) return K.V0;
      if (t <= K.T1) return K.V0 + ((K.V1 - K.V0) * (t - K.T0)) / (K.T1 - K.T0);
      return K.V1 + K.V2 * (t - K.T1);
    }

    // Wie weit der nächste Stein liegt, wenn der Stift v schnell ist.
    function abstand(v) {
      if (v <= K.V_RUHIG) return K.A0;
      return K.A0 + ((K.A_MAX - K.A0) * (v - K.V_RUHIG)) / (K.V_GRENZE - K.V_RUHIG);
    }

    // Wie schwer die Welt bei y ist: 0 bis 1, erst sanft.
    function schwer(y) {
      const t = clamp((y - K.EINSTIEG) / K.RAMPE, 0, 1);
      return t * (K.KURVE + (1 - K.KURVE) * t);
    }

    // -------------------------------------------------------------------------
    // Die Welt: Dinge (Kreis, Rechteck, Kapsel), Bänder quer über den Tisch
    // (Läufer, Bücher, Lücken) und die vorgeschlagene Bahn. Erzeugt wird sie
    // Stück für Stück, immer in derselben Reihenfolge – auch wenn sie erst
    // später gebraucht wird, ist sie dieselbe.
    // -------------------------------------------------------------------------
    function eintragen(karte, y0, y1, ding) {
      for (let k = Math.floor(y0 / ZELLE); k <= Math.floor(y1 / ZELLE); k += 1) {
        let l = karte.get(k);
        if (!l) { l = []; karte.set(k, l); }
        l.push(ding);
      }
    }

    function zelle(karte, y) {
      return karte.get(Math.floor(y / ZELLE)) || [];
    }

    // Abstand von (x, y) zum Rand eines Dings (innen negativ).
    function abstandDing(d, x, y) {
      const dx = x - d.x, dy = y - d.y;
      if (d.form === 0) return Math.sqrt(dx * dx + dy * dy) - d.r;
      if (d.form === 1) {
        const lx = Math.abs(dx * d.c + dy * d.s) - d.hw;
        const ly = Math.abs(dy * d.c - dx * d.s) - d.hh;
        const ax = lx > 0 ? lx : 0, ay = ly > 0 ? ly : 0;
        return Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(lx, ly), 0);
      }
      const vx = d.x2 - d.x1, vy = d.y2 - d.y1;
      const t = clamp(((x - d.x1) * vx + (y - d.y1) * vy) / (vx * vx + vy * vy), 0, 1);
      const ex = x - (d.x1 + vx * t), ey = y - (d.y1 + vy * t);
      return Math.sqrt(ex * ex + ey * ey) - d.r;
    }

    // Wie weit ein Ding quer (x) und längs (y) um seine Mitte reicht.
    function ausdehnung(d) {
      if (d.form === 0) return { qx: d.r, qy: d.r };
      if (d.form === 1) return { qx: d.hw * Math.abs(d.c) + d.hh * Math.abs(d.s), qy: d.hw * Math.abs(d.s) + d.hh * Math.abs(d.c) };
      return { qx: Math.abs(d.x2 - d.x1) / 2 + d.r, qy: Math.abs(d.y2 - d.y1) / 2 + d.r };
    }

    function dingDazu(W, d) {
      d.id = W.dinge.length;
      const a = ausdehnung(d);
      d.x0 = d.x - a.qx; d.x1 = d.x + a.qx;
      d.y0 = d.y - a.qy; d.y1 = d.y + a.qy;
      W.dinge.push(d);
      eintragen(W.zd, d.y0 - 1, d.y1 + 1, d);
      return d;
    }

    // Ein Ding, das ein Stein bei (x, y) mit Platz r berührt – oder null.
    // Fähnchen halten nichts auf: Wer sie trifft, stösst sie um.
    function dingBei(W, x, y, r) {
      for (const d of zelle(W.zd, y)) {
        if (d.art === "fahne") continue;
        if (x < d.x0 - r || x > d.x1 + r || y < d.y0 - r || y > d.y1 + r) continue;
        if (abstandDing(d, x, y) < r) return d;
      }
      return null;
    }

    function bandDazu(W, b) {
      b.id = W.baender.length;
      const q = Math.abs(b.neig) * (K.TB / 2);
      b.y0 = b.e0 - q; b.y1 = b.e1 + q;
      W.baender.push(b);
      eintragen(W.zb, b.y0 - 1, b.y1 + 1, b);
      return b;
    }

    // Worauf ein Stein bei (x, y) stünde: die Höhe – oder null über einer
    // Lücke (ausser auf dem Brett).
    function flaeche(W, x, y) {
      let z = 0;
      for (const b of zelle(W.zb, y)) {
        const e = y - b.neig * x;
        if (e < b.e0 || e >= b.e1) continue;
        if (b.art === "luecke") {
          if (b.lb && Math.abs(x - b.lx) <= b.lb / 2) return 0.06;
          return null;
        }
        z = b.z;
      }
      return z;
    }

    // Die Lücke bei (x, y), wenn dort kein Brett liegt.
    function lueckeBei(W, x, y) {
      for (const b of zelle(W.zb, y)) {
        if (b.art !== "luecke") continue;
        const e = y - b.neig * x;
        if (e >= b.e0 && e < b.e1 && !(b.lb && Math.abs(x - b.lx) <= b.lb / 2)) return b;
      }
      return null;
    }

    // Quert der Weg von L nach C eine Kante (Läufer, Bücher) zu schräg?
    function kanteSchraeg(W, lx, ly, cx, cy, ux, uy) {
      const gesehen = new Set();
      for (const y of [ly, cy]) {
        for (const b of zelle(W.zb, y)) {
          if (b.art === "luecke" || gesehen.has(b)) continue;
          gesehen.add(b);
          const el = ly - b.neig * lx, ec = cy - b.neig * cx;
          for (const e of [b.e0, b.e1]) {
            if ((el - e) * (ec - e) >= 0) continue;
            const n = Math.sqrt(1 + b.neig * b.neig);
            if (Math.abs(uy - b.neig * ux) / n < K.KANTE_COS) return true;
          }
        }
      }
      return false;
    }

    // Die vorgeschlagene Bahn: Knoten (y, x), dazwischen eine sanfte S-Kurve
    // (an jedem Knoten geht sie gerade hinauf).
    function pfadX(W, y) {
      const P = W.pfad;
      let lo = 0, hi = P.length - 1;
      if (y <= P[0].y) return P[0].x;
      if (y >= P[hi].y) return P[hi].x;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (P[mid].y <= y) lo = mid; else hi = mid;
      }
      const a = P[lo], b = P[hi];
      const t = (y - a.y) / (b.y - a.y);
      return a.x + (b.x - a.x) * t * t * (3 - 2 * t);
    }

    // Wie steil die Bahn bei y quer läuft (dx je dy).
    function pfadSteig(W, y) {
      const P = W.pfad;
      let lo = 0, hi = P.length - 1;
      if (y <= P[0].y || y >= P[hi].y) return 0;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (P[mid].y <= y) lo = mid; else hi = mid;
      }
      const a = P[lo], b = P[hi];
      const t = (y - a.y) / (b.y - a.y);
      return ((b.x - a.x) * 6 * t * (1 - t)) / (b.y - a.y);
    }

    // So viel y braucht die Bahn mindestens, um dx quer zu gehen.
    function dyMin(dx, q) {
      const r = lerp(K.BOGEN0, K.BOGEN1, q);
      const a = Math.abs(dx);
      return Math.max(2.15 * a, Math.sqrt(6 * r * a));
    }

    function knoten(W, y, x) {
      const l = W.pfad[W.pfad.length - 1];
      if (y > l.y + 1e-6) W.pfad.push({ y, x });
      else l.x = x;
      W.px = x;
    }

    // Die nächste Stelle der Bahn bei x: frühestens bei y, und so spät, dass
    // die Kurve dorthin nicht zu eng wird.
    function knotenY(W, y, x, q) {
      const l = W.pfad[W.pfad.length - 1];
      return Math.max(y, l.y + dyMin(x - l.x, q));
    }

    const RUND = [
      // art, Radius (Platz), Höhe fürs Bild
      ["tasse", 1.0, 0.9], ["teller", 1.35, 0.14], ["glas", 0.55, 1.2], ["teelicht", 0.6, 0.3],
      ["apfel", 0.6, 0.7], ["kanne", 1.25, 1.4], ["schale", 1.15, 0.6], ["tasse", 1.0, 0.9],
    ];

    // Ein Ding mit der Innenkante bei x (zur Öffnung hin), richtung -1 nach
    // links, +1 nach rechts. Gibt zurück, wo seine Aussenkante liegt.
    // platz: so viel ist bis zum Tischrand frei – das Ding passt hinein.
    function fuellDing(W, x, y, richtung, erstes, platz) {
      const z = W.zahl();
      let d;
      if (z < 0.5 || platz < 2.5) {
        let [art, r, h] = RUND[Math.floor(W.zahl() * RUND.length)];
        if (2 * r > platz) [art, r, h] = platz >= 2 ? RUND[0] : platz >= 1.2 ? RUND[4] : RUND[2];
        d = { art, form: 0, r, h, x: x + richtung * r, y };
      } else if (z < 0.82 || platz < 3.1) {
        const hw = Math.min(lerp(1.0, 1.7, W.zahl()), platz / 2 - 0.1), hh = lerp(0.7, 1.05, W.zahl());
        const t = (W.zahl() * 2 - 1) * 0.22;
        const n = Math.sqrt(1 + t * t);
        d = { art: "buch", form: 1, hw, hh, c: 1 / n, s: t / n, h: lerp(0.35, 1.1, W.zahl()), y };
        d.x = x + richtung * (hw / n + (hh * Math.abs(t)) / n);
      } else {
        const l = Math.min(lerp(2.4, 3.6, W.zahl()), platz - 0.4);
        const t = (W.zahl() * 2 - 1) * 0.25;
        const n = Math.sqrt(1 + t * t);
        const hx = (l / 2) / n, hy = ((l / 2) * t) / n;
        const r = 0.17;
        const cx = x + richtung * (hx + r);
        d = { art: W.zahl() < 0.5 ? "stift" : "loeffel", form: 2, r, h: 0.2, x: cx, y, x1: cx - hx, y1: y - hy, x2: cx + hx, y2: y + hy };
      }
      if (erstes) d.rand = 1;
      dingDazu(W, d);
      return richtung > 0 ? d.x1 : d.x0;
    }

    // Ein Durchlass: quer über den Tisch Dinge, dazwischen eine Öffnung bei
    // xo, enge breit (halbe Breite für die Mitte der Steine).
    function durchlass(W, q, yWunsch) {
      const enge = lerp(K.ENGE0, K.ENGE1, q) + W.zahl() * 0.25 * (1 - q);
      const seite = lerp(K.SEITE0, K.SEITE1, q);
      let xo = W.px + (W.zahl() * 2 - 1) * seite;
      if (Math.abs(xo - W.px) < 0.8) xo += xo >= W.px ? 1 : -1;
      xo = clamp(xo, -3.6, 3.6);
      const tiefe = 1.2;
      const yb = knotenY(W, yWunsch, xo, q) + tiefe;
      knoten(W, yb - tiefe, xo);
      // Links und rechts der Öffnung bis zum Tischrand: so dicht, dass kein
      // Stein zwischen zwei Dingen hindurchpasst (weniger als zwei STEIN_R),
      // und bis dorthin, wo der Stift nicht mehr hinkommt (K.XR).
      const rand = K.XR - K.STEIN_R + 0.05;
      for (const richtung of [-1, 1]) {
        let x = xo + richtung * (enge + K.STEIN_R);
        let erstes = true;
        let n = 0;
        while ((richtung < 0 ? x > -rand : x < rand) && n < 8) {
          const y = erstes ? yb : yb + (W.zahl() * 2 - 1) * 0.2;
          const aussen = fuellDing(W, x, y, richtung, erstes, K.TB / 2 + 0.25 - Math.abs(x));
          x = aussen + richtung * lerp(0.05, 0.5, W.zahl());
          erstes = false;
          n += 1;
        }
      }
      knoten(W, yb + tiefe, xo);
      W.y = yb + tiefe;
      return `D${xo.toFixed(1)}/${enge.toFixed(2)}@${yb.toFixed(1)}`;
    }

    // Eine Insel: ein Ding mitten auf der Bahn, vorbei auf einer Seite.
    function insel(W, q, yWunsch, art = null) {
      const fleck = art === "fleck";
      const r = fleck ? lerp(1.1, 1.7, W.zahl()) : 1.0;
      const frei = lerp(1.2, 0.7, q);
      const xi = clamp(W.px + (W.zahl() * 2 - 1) * 0.6, -3.5, 3.5);
      // Vorbei auf der Seite mit mehr Platz.
      const richtung = xi > 0.3 ? -1 : xi < -0.3 ? 1 : (W.zahl() < 0.5 ? -1 : 1);
      const xp = xi + richtung * (r + K.STEIN_R + frei);
      const yi = knotenY(W, yWunsch, xp, q);
      const d = fleck
        ? { art: "fleck", form: 0, r, h: 0, x: xi, y: yi }
        : { art: W.zahl() < 0.5 ? "tasse" : "kanne", form: 0, r, h: 1, x: xi, y: yi };
      if (d.art === "kanne") d.r = 1.25;
      dingDazu(W, d);
      const xp2 = xi + richtung * (d.r + K.STEIN_R + frei);
      knoten(W, yi, xp2);
      W.y = yi + 1.5;
      knoten(W, W.y, xp2);
      return `I${d.art}${xi.toFixed(1)}@${yi.toFixed(1)}`;
    }

    // Ein Fähnchen neben der Bahn: wer knapp vorbeilegt, holt es.
    function fahne(W, q, yWunsch) {
      let richtung = W.zahl() < 0.5 ? -1 : 1;
      const weit = lerp(2.2, 3.8, W.zahl());
      if (Math.abs(W.px + richtung * weit) > 4.8) richtung = -richtung;
      const xf = clamp(W.px + richtung * weit, -4.8, 4.8);
      const xp = xf - richtung * 1.0;
      const yf = knotenY(W, yWunsch, xp, q);
      dingDazu(W, { art: "fahne", form: 0, r: 0.3, h: 1.3, x: xf, y: yf });
      knoten(W, yf, xp);
      W.y = yf + 1;
      knoten(W, W.y, xp);
      return `F${xf.toFixed(1)}@${yf.toFixed(1)}`;
    }

    // Ein Band quer über den Tisch: bei der Bahn (x = W.px) von y bis y + breite.
    function band(W, art, y, breite, neig, z, extra = {}) {
      const e0 = y - neig * W.px;
      return bandDazu(W, { art, e0, e1: e0 + breite, neig, z, ...extra });
    }

    function laeufer(W, q, yWunsch) {
      const neig = (W.zahl() * 2 - 1) * lerp(K.NEIG0, K.NEIG1, q);
      const breite = lerp(3.5, 6, W.zahl());
      const y = knotenY(W, yWunsch, W.px, q) + 1.5;
      knoten(W, y - 1.5, W.px);
      band(W, "laeufer", y, breite, neig, 0.07, { v: Math.floor(W.zahl() * 4) });
      W.y = y + breite + 1.5;
      knoten(W, W.y, W.px);
      return `L${neig.toFixed(2)}/${breite.toFixed(1)}@${y.toFixed(1)}`;
    }

    function treppe(W, q, yWunsch) {
      const neig = (W.zahl() * 2 - 1) * lerp(K.NEIG0, K.NEIG1, q);
      const stufen = W.zahl() < 0.5 + q * 0.3 ? 3 : 2;
      const y0 = knotenY(W, yWunsch, W.px, q) + 1.5;
      knoten(W, y0 - 1.5, W.px);
      let y = y0;
      const hoehen = stufen === 3 ? [1, 2, 3, 2, 1] : [1, 2, 1];
      hoehen.forEach((h, i) => {
        const breite = lerp(1.7, 2.6, W.zahl()) - q * 0.3;
        band(W, "buch", y, breite, neig, 0.32 * h, { stufe: h, v: Math.floor(W.zahl() * 1000), i });
        y += breite;
      });
      W.y = y + 1.5;
      knoten(W, W.y, W.px);
      return `T${stufen}/${neig.toFixed(2)}@${y0.toFixed(1)}`;
    }

    function luecke(W, q, yWunsch, brett = false) {
      const breite = brett ? lerp(K.BRETT0, K.BRETT1, q) + W.zahl() * 0.2 : lerp(K.LUECKE0, K.LUECKE1, q) + W.zahl() * 0.12;
      const y = knotenY(W, yWunsch, W.px, q) + 2.8;
      knoten(W, y - 2.8, W.px);
      const b = band(W, "luecke", y, breite, 0, null, brett ? { lx: W.px, lb: K.LINEAL_B } : {});
      W.tische.push({ y0: b.e1, v: (W.tische.length * 3 + Math.floor(W.zahl() * 3)) % 4 });
      W.y = y + breite + 2.5;
      knoten(W, W.y, W.px);
      return `${brett ? "B" : "G"}${breite.toFixed(2)}@${y.toFixed(1)}`;
    }

    // Was in welcher Reihenfolge zum ersten Mal kommt – jedes erst allein.
    const EINFUEHRUNG = ["insel", "durchlass", "fahne", "fleck", "laeufer", "durchlass", "luecke", "durchlass", "durchlass", "treppe", "fahne", "bruecke"];
    const GEWICHT = [["durchlass", 30], ["insel", 7], ["fahne", 12], ["fleck", 8], ["laeufer", 7], ["treppe", 8], ["luecke", 14], ["bruecke", 7], ["slalom", 7]];
    const GEWICHT_SUMME = GEWICHT.reduce((s, [, g]) => s + g, 0);

    function abschnitt(W) {
      const q = schwer(W.y);
      let art = EINFUEHRUNG[W.n];
      if (!art) {
        for (let versuch = 0; versuch < 4; versuch += 1) {
          let z = W.zahl() * GEWICHT_SUMME;
          art = GEWICHT[GEWICHT.length - 1][0];
          for (const [a, g] of GEWICHT) { if (z < g) { art = a; break; } z -= g; }
          if (art !== W.letzte || art === "durchlass") break;
        }
      }
      const y0 = W.y;
      const anlauf = lerp(K.ANLAUF0, K.ANLAUF1, q) + W.zahl() * lerp(K.STREU0, K.STREU1, q);
      const y = W.y + anlauf;
      let info = "";
      if (art === "durchlass") info = durchlass(W, q, y);
      else if (art === "slalom") info = `${durchlass(W, q, y)}+${durchlass(W, q, W.y + lerp(K.ANLAUF0, K.ANLAUF1, q) * 0.7)}`;
      else if (art === "insel") info = insel(W, q, y);
      else if (art === "fleck") info = insel(W, q, y, "fleck");
      else if (art === "fahne") info = fahne(W, q, y);
      else if (art === "laeufer") info = laeufer(W, q, y);
      else if (art === "treppe") info = treppe(W, q, y);
      else if (art === "luecke") info = luecke(W, q, y);
      else info = luecke(W, q, y, true);
      W.ab.push({ s: W.n, art, y0, y1: W.y, q, info });
      W.letzte = art;
      W.n += 1;
    }

    function weltBis(W, y) {
      while (W.y < y) abschnitt(W);
    }

    function neueWelt(zahl) {
      const W = {
        zahl, y: K.EINSTIEG, px: 0, n: 0, letzte: "",
        pfad: [{ y: -40, x: 0 }, { y: 6, x: 0 }],
        dinge: [], zd: new Map(), baender: [], zb: new Map(), ab: [],
        tische: [{ y0: -80, v: 0 }],
      };
      // Der Einstieg: frei, die Bahn schwingt einmal sanft.
      knoten(W, K.EINSTIEG * 0.75, (zahl() * 2 - 1) * 1.2);
      knoten(W, K.EINSTIEG, W.px);
      weltBis(W, 80);
      return W;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function steinDazu(S, x, y, dx, dy, a, f, r, gb, ding) {
      const n = S.st.length;
      const st = {
        i: n, x, y, dx, dy, a, s: n ? S.st[n - 1].s + a : 0,
        z: flaeche(S.W, x, y), f: f || null, r: r ? 1 : 0, gb: gb || null, ding: ding || null, ms: S.ms,
      };
      S.st.push(st);
      eintragen(S.zs, y - 0.01, y + 0.01, st);
      S.ereignis.push({ art: "gelegt", st });
      if (n >= K.N0) S.gelegt += 1;
      return st;
    }

    function steinWeg(S) {
      const st = S.st.pop();
      const l = S.zs.get(Math.floor(st.y / ZELLE));
      if (l && l[l.length - 1] === st) l.pop();
      else if (l) l.splice(l.indexOf(st), 1);
      return st;
    }

    // Steht bei (x, y) schon ein Stein der Kette (ausser dem letzten)?
    function ketteBei(S, x, y) {
      const kopf = S.st[S.st.length - 1];
      for (let k = Math.floor((y - K.KETTE_R) / ZELLE); k <= Math.floor((y + K.KETTE_R) / ZELLE); k += 1) {
        const l = S.zs.get(k);
        if (!l) continue;
        for (const st of l) {
          if (st === kopf) continue;
          const dx = st.x - x, dy = st.y - y;
          if (dx * dx + dy * dy < K.KETTE_R * K.KETTE_R) return st;
        }
      }
      return null;
    }

    function neuerLauf(W) {
      const S = {
        W, tick: 0, ms: 0, st: [], zs: new Map(),
        fs: -1e-3, fi: -1, vf: 0, cam: -K.FRONT_U,
        px: 0, py: 0, zx: 0, zy: 0, vg: 0, vg0: 0,
        punkte: 0, bonus: 0, fahnen: 0, geholt: {}, gelegt: 0, zurueck: 0, rampen: 0,
        block: null, blocks: 0, blockWie: "", blockDing: null,
        aus: false, wie: "", halt: null, ereignis: [],
      };
      for (let i = 0; i < K.N0; i += 1) steinDazu(S, 0, i * K.A0, 0, 1, i ? K.A0 : 0, null, false);
      S.ereignis.length = 0;
      S.px = S.zx = 0;
      S.py = S.zy = (K.N0 - 1) * K.A0 + 0.3;
      return S;
    }

    // Die Kanten, gegen die ein neuer Stein C (vom letzten L aus) geprüft wird.
    function fehlerVon(S, k, L) {
      const W = S.W;
      if (k.ux * L.dx + k.uy * L.dy < K.KNICK_COS) return "knick";
      if (flaeche(W, k.x, k.y) === null) return "luecke";
      if (kanteSchraeg(W, L.x, L.y, k.x, k.y, k.ux, k.uy)) return "kante";
      const d = dingBei(W, k.x, k.y, K.STEIN_R);
      if (d) { k.ding = d; return d.art === "fleck" ? "fleck" : "ding"; }
      if (ketteBei(S, k.x, k.y)) return "kette";
      return null;
    }

    // Der nächste Stein, wenn der Stift bei (px, py) ist: wo, ob er hält,
    // und ob der Stift schon weit genug ist (bereit). Ändert nichts – das
    // Bild zeigt ihn als Schatten.
    function kandidat(S, px, py) {
      const n = S.st.length - 1, L = S.st[n];
      if (L.f) return null;
      const dx = px - L.x, dy = py - L.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1e-6) return null;
      const ux = dx / d, uy = dy / d;
      if (L.r && L.gb) {
        // Ein Rampenstein: Der nächste Stein kommt drüben hin, sobald der
        // Stift drüben ist.
        if (uy < 0.2) return null;
        const yl = L.gb.e1 + K.LANDE;
        const t = (yl - L.y) / uy;
        const k = { x: L.x + ux * t, y: yl, ux, uy, a: t, r: false, gb: null, bereit: py >= yl, ueber: true };
        k.f = t > K.RAMPE_REICH ? "luecke" : fehlerVon(S, k, L);
        return k;
      }
      if (ux * L.dx + uy * L.dy < 0) return null;
      const a = abstand(S.vg);
      const cx = L.x + ux * a, cy = L.y + uy * a;
      const gb = lueckeBei(S.W, cx, cy);
      if (gb) {
        if (L.y < gb.e0 && uy > 0.2) {
          const t = (gb.e0 - K.RAND_M - L.y) / uy;
          if (t < K.A_MIN) {
            // Der letzte Stein steht schon an der Kante: Er wird zum Rampenstein.
            const geht = n >= K.N0 && S.fs < L.s - 0.05;
            return { umbau: true, gb, x: L.x, y: L.y, ux, uy, a: 0, bereit: d >= a, f: geht ? null : "luecke" };
          }
          const k = { x: L.x + ux * t, y: L.y + uy * t, ux, uy, a: t, r: true, gb, bereit: d >= a };
          k.f = fehlerVon(S, k, L);
          return k;
        }
        return { x: cx, y: cy, ux, uy, a, r: false, gb: null, bereit: d >= a, f: "luecke" };
      }
      const k = { x: cx, y: cy, ux, uy, a, r: false, gb: null, bereit: d >= a };
      k.f = a > K.A_MAX + 1e-9 ? "weit" : fehlerVon(S, k, L);
      return k;
    }

    // Ein Stein, der nicht hielte, wird nie gelegt: Der Stift bleibt kurz
    // vor seiner Stelle stehen, bis eine Richtung frei ist (oder die Front
    // ihn einholt). S.block sagt, was im Weg ist.
    function blockieren(S, k) {
      const L = S.st[S.st.length - 1];
      // Er steht: Sein Tempo zählt nicht weiter, die Steine stünden wieder
      // dichter.
      S.vg = S.vg0 * (1 - K.V_GLATT);
      const halt = Math.max(0, (k.ueber ? k.a : abstand(S.vg)) - 0.02);
      S.px = L.x + k.ux * halt;
      S.py = L.y + k.uy * halt;
      const neu = !S.block;
      const ox = k.umbau ? L.x + k.ux * K.A0 : k.x, oy = k.umbau ? L.y + k.uy * K.A0 : k.y;
      S.block = { f: k.f, ding: k.ding || null, x: ox, y: oy, ux: k.ux, uy: k.uy };
      if (neu) {
        S.blocks += 1;
        S.ereignis.push({ art: "block", f: k.f, ding: k.ding || null });
      }
    }

    function legen(S) {
      const war = S.block;
      S.block = null;
      for (let n = 0; n < 6; n += 1) {
        const k = kandidat(S, S.px, S.py);
        if (!k || !k.bereit) return;
        if (k.f) { S.block = war; blockieren(S, k); return; }
        if (k.umbau) {
          const L = S.st[S.st.length - 1];
          L.r = 1;
          L.gb = k.gb;
          L.umbau = 1;
          S.rampen += 1;
          S.ereignis.push({ art: "rampe", st: L });
          continue;
        }
        const st = steinDazu(S, k.x, k.y, k.ux, k.uy, k.a, null, k.r, k.gb, k.ding);
        if (k.r) { S.rampen += 1; S.ereignis.push({ art: "rampe", st }); }
      }
    }

    // Zurückziehen nimmt den letzten Stein wieder auf – solange der davor
    // noch nicht fällt.
    function zuruecknehmen(S) {
      for (let n = 0; n < 4; n += 1) {
        const i = S.st.length - 1;
        if (i < K.N0) return;
        const L = S.st[i], V = S.st[i - 1];
        if (S.fs >= V.s - 0.05) return;
        const dx = S.px - V.x, dy = S.py - V.y;
        if (dx * dx + dy * dy >= K.UNDO_R * K.UNDO_R) return;
        if (L.umbau) {
          // Ein umgebauter Rampenstein wird erst wieder ein gewöhnlicher.
          L.r = 0; L.gb = null; L.umbau = 0;
          S.rampen -= 1;
        }
        steinWeg(S);
        S.zurueck += 1;
        S.ereignis.push({ art: "zurueck", st: L });
      }
    }

    // Wo die Front gerade ist (zwischen dem fallenden Stein und dem nächsten).
    function frontOrt(S) {
      const st = S.st;
      if (S.fi < 0) return { x: st[0].x, y: st[0].y, p: 0 };
      const k = st[S.fi], nx = st[S.fi + 1];
      if (!nx || nx.f) return { x: k.x, y: k.y, p: 0 };
      const p = clamp((S.fs - k.s) / (nx.s - k.s), 0, 1);
      return { x: k.x + (nx.x - k.x) * p, y: k.y + (nx.y - k.y) * p, p };
    }

    function fahnenPruefen(S, st) {
      for (let k = Math.floor((st.y - 1) / ZELLE); k <= Math.floor((st.y + 1) / ZELLE); k += 1) fahnenIn(S, st, S.W.zd.get(k) || []);
    }

    function fahnenIn(S, st, liste) {
      for (const d of liste) {
        if (d.art !== "fahne" || S.geholt[d.id] !== undefined) continue;
        const dx = d.x - st.x, dy = d.y - st.y;
        if (dx * dx + dy * dy > K.BONUS_R * K.BONUS_R) continue;
        S.geholt[d.id] = S.ms;
        S.punkte += K.BONUS;
        S.bonus += K.BONUS;
        S.fahnen += 1;
        S.ereignis.push({ art: "bonus", ding: d, st });
      }
    }

    function halt(S, wie, st) {
      S.aus = true;
      S.wie = wie;
      S.halt = st;
      S.ereignis.push({ art: "halt", wie, st });
    }

    function front(S) {
      const t = S.ms / 1000 - K.VORLAUF;
      if (t < 0) return;
      const v = tempo(t);
      S.vf = v;
      S.fs += v * DT;
      const st = S.st;
      while (S.fi + 1 < st.length && !st[S.fi + 1].f && st[S.fi + 1].s <= S.fs) {
        S.fi += 1;
        const x = st[S.fi];
        S.punkte += 1;
        S.ereignis.push({ art: "klack", st: x, v });
        fahnenPruefen(S, x);
      }
      const k = st[S.fi];
      if (!k || st[S.fi + 1]) return;
      // Eingeholt – womöglich, während der Weg blockiert war.
      if (S.fs >= k.s + (k.r ? K.RAMPE_FALL : K.REICH)) {
        S.blockWie = S.block ? S.block.f : "";
        S.blockDing = S.block ? S.block.ding : null;
        halt(S, "eingeholt", k);
      }
    }

    function kamera(S) {
      const z = frontOrt(S).y - K.FRONT_U;
      if (z > S.cam) S.cam += (z - S.cam) * K.KAM;
    }

    // Wohin der Stift soll (in Zehnteln): quer im Tisch, nicht über den
    // oberen Rand der Sicht.
    function zielSetzen(S, a, b) {
      S.zx = clamp(a / 10, -K.XR, K.XR);
      S.zy = clamp(b / 10, S.cam - 40, S.cam + K.SICHT - K.OBEN_RAND);
    }

    // Ein Schritt. a, b: wohin der Stift soll (Zehntel) – gelesen alle EIN
    // Schritte; dazwischen geht der Stift gleichmässig dorthin.
    function schritt(S, a, b) {
      S.ereignis.length = 0;
      if (S.aus) return;
      if (S.tick % K.EIN === 0 && a !== undefined) zielSetzen(S, a, b);
      const r = K.EIN - (S.tick % K.EIN);
      const nx = S.px + (S.zx - S.px) / r, ny = S.py + (S.zy - S.py) / r;
      // Das Tempo zählt nur, soweit der Stift sich vom letzten Stein entfernt
      // (zurückziehen und daneben warten macht die Steine nicht weiter).
      const L = S.st[S.st.length - 1];
      const lx = nx - L.x, ly = ny - L.y;
      const ll = Math.sqrt(lx * lx + ly * ly);
      const vor = ll > 1e-6 ? ((nx - S.px) * lx + (ny - S.py) * ly) / ll : 0;
      S.px = nx;
      S.py = ny;
      S.vg0 = S.vg;
      S.vg += ((vor > 0 ? vor : 0) / DT - S.vg) * K.V_GLATT;
      zuruecknehmen(S);
      legen(S);
      S.ms += K.TAKT_MS;
      S.tick += 1;
      front(S);
      kamera(S);
      if (S.W.y < S.cam + K.SICHT + 40) weltBis(S.W, S.cam + K.SICHT + 60);
    }

    // Wie schnell der Stift von selbst läuft (Einheiten je Sekunde).
    function stiftTempo(S) {
      return Math.min(K.V_STIFT_MAX, Math.max(K.V_STIFT0, S.vf * K.V_STIFT_F));
    }

    // Die Steuerung «Richtung halten» – für Finger, Maus, Tasten und den
    // Piloten: Wohin der Stift in den nächsten EIN Schritten soll (Zehntel,
    // wie der Kern es liest), wenn die Richtung (rx, ry) gilt. (0, 0): Er
    // bleibt, wo er ist. Nach vorn läuft er auf einem Strahl vom letzten
    // Stein aus, höchstens DREH von der Kette weg – so biegt sie in einem
    // Bogen und nie zu eng. Gegen die Kette läuft er zum Stein davor zurück;
    // dort nimmt der Kern den letzten auf, und so fort.
    // wie: "steht", "vor" oder "zurueck"; hx, hy: die Richtung, in die er läuft.
    function lenken(S, rx, ry) {
      const L = S.st[S.st.length - 1];
      const rl = Math.sqrt(rx * rx + ry * ry);
      if (rl < 1e-6 || S.aus) return { a: Math.round(S.px * 10), b: Math.round(S.py * 10), wie: "steht", hx: 0, hy: 0 };
      rx /= rl;
      ry /= rl;
      const weg = (stiftTempo(S) * K.EIN * K.TAKT_MS) / 1000;
      const cx = L.dx, cy = L.dy;
      if (rx * cx + ry * cy < K.ZURUECK_COS) {
        // Zurück: zum Stein davor, solange der noch nicht fällt – sonst nur
        // bis zum letzten.
        const i = S.st.length - 1;
        const Z = i >= K.N0 && S.fs < S.st[i - 1].s - 0.05 ? S.st[i - 1] : L;
        const ex = Z.x - S.px, ey = Z.y - S.py;
        const e = Math.sqrt(ex * ex + ey * ey);
        const s = e > 1e-6 ? Math.min(1, weg / e) : 0;
        return { a: Math.round((S.px + ex * s) * 10), b: Math.round((S.py + ey * s) * 10), wie: "zurueck", hx: -cx, hy: -cy };
      }
      let hx = rx, hy = ry;
      if (rx * cx + ry * cy < K.DREH_COS) {
        const seite = cx * ry - cy * rx >= 0 ? 1 : -1;
        hx = cx * K.DREH_COS - seite * cy * K.DREH_SIN;
        hy = cy * K.DREH_COS + seite * cx * K.DREH_SIN;
      }
      const dx = S.px - L.x, dy = S.py - L.y;
      let t = Math.sqrt(dx * dx + dy * dy) + weg;
      // Nicht über den Rand, den der Stift erreicht, und nicht über die Sicht.
      if (hx > 1e-9) t = Math.min(t, (K.XR - L.x) / hx);
      else if (hx < -1e-9) t = Math.min(t, (-K.XR - L.x) / hx);
      if (hy > 1e-9) t = Math.min(t, (S.cam + K.SICHT - K.OBEN_RAND - L.y) / hy);
      t = Math.max(0, t);
      return { a: Math.round((L.x + hx * t) * 10), b: Math.round((L.y + hy * t) * 10), wie: "vor", hx, hy };
    }

    // Der Abschnitt der Welt bei y (für Hinweise und die Prüfung).
    function abschnittBei(W, y) {
      for (let i = W.ab.length - 1; i >= 0; i -= 1) if (W.ab[i].y0 <= y) return W.ab[i];
      return null;
    }

    return {
      K, tempo, abstand, schwer, neueWelt, weltBis, neuerLauf, schritt, kandidat, frontOrt, lenken, stiftTempo,
      flaeche, lueckeBei, dingBei, abstandDing, pfadX, pfadSteig, abschnittBei, zelle, ketteBei,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er hält eine Richtung,
  // wie ein Finger – auf einen Punkt der vorgeschlagenen Bahn BLICK voraus –,
  // und der Stift läuft (kern.lenken). Bleibt er blockiert stehen, zieht der
  // Pilot zurück, bis zwei Steine aufgenommen sind, und versucht es dann mit
  // kürzerem Blick wieder.
  //
  // Als Mensch (mensch: { verzug, streu, zoegern, saat }) sieht er alles
  // verzug ms zu spät, zielt quer daneben (streu, Einheiten, in sanften
  // Wellen) und merkt eine Blockade erst nach zoegern ms.
  function pilotBauen(kern) {
    const { K } = kern;
    const BLICK = 1.8, BLICK_NAH = 0.9;
    function zufallVon(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function pilotNeu(o = {}) {
      const m = o.mensch || null;
      return { mensch: m, rnd: zufallVon((m && m.saat) || 7), verlauf: [], blockSeit: -1, zurueckBis: -1, nahBis: -1, wellen: null };
    }

    // Daneben, wie ein Finger daneben zielt: sanfte Wellen (0.3 bis 1.4 Hz),
    // die sich überlagern – um streu herum.
    function welle(S, p) {
      const m = p.mensch;
      if (!m || !m.streu) return 0;
      if (!p.wellen) p.wellen = [0, 1, 2].map(() => ({ f: 0.3 + 1.1 * p.rnd(), ph: p.rnd() * 6.283 }));
      const t = S.ms / 1000;
      return (m.streu / 0.62) * p.wellen.reduce((s, w, i) => s + [0.6, 0.45, 0.3][i] * Math.sin(6.283 * w.f * t + w.ph), 0);
    }

    // Welche Richtung er gerade hält (ohne Verzug).
    function plan(S, p) {
      const m = p.mensch;
      const L = S.st[S.st.length - 1];
      const i = S.st.length - 1;
      const kann = i >= K.N0 && S.fs < S.st[i - 1].s - 0.05;
      if (p.zurueckBis >= 0) {
        // Zurück, bis zwei Steine weg sind – oder es nicht weiter geht.
        if (S.st.length > p.zurueckBis && kann) return { x: -L.dx, y: -L.dy };
        p.zurueckBis = -1;
        p.nahBis = S.ms + 1500;
      }
      if (S.block) {
        if (p.blockSeit < 0) p.blockSeit = S.ms;
        if (S.ms - p.blockSeit >= (m ? m.zoegern ?? 300 : 120) && kann) {
          p.zurueckBis = S.st.length - 2;
          p.blockSeit = -1;
          return { x: -L.dx, y: -L.dy };
        }
      } else p.blockSeit = -1;
      const y = Math.max(S.py, L.y) + (S.ms < p.nahBis ? BLICK_NAH : BLICK);
      const x = kern.pfadX(S.W, y) + welle(S, p);
      return { x: x - S.px, y: y - S.py };
    }

    function ziel(S, p) {
      const z = plan(S, p);
      const m = p.mensch;
      let o = z;
      if (m && m.verzug) {
        // Was er tut, kommt verzug ms später an.
        p.verlauf.push({ ms: S.ms, z });
        while (p.verlauf.length > 1 && p.verlauf[1].ms <= S.ms - m.verzug) p.verlauf.shift();
        o = p.verlauf[0].z;
      }
      const t = kern.lenken(S, o.x, o.y);
      return { a: t.a, b: t.b, c: 1, wie: t.wie, hx: t.hx, hy: t.hy };
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1700;           // so lange sieht man die Kette stehen, bevor die Tafel kommt
  const FELD_B = 13.6;            // so viel ist mindestens zu sehen (Einheiten, quer): der Tisch und ein Rand
  // Der Blick von schräg oben (53°): Längs im Bild KY, Höhen KZ.
  const KY = 0.8;
  const KZ = 0.6;
  const OBEN_PLUS = 0.7;          // über der Sicht noch so viel (im Bild, Einheiten)
  const UNTEN_MIN = 1.2;          // unter der Sicht mindestens so viel
  const TISCH_D = 0.55;           // so dick ist die Tischplatte
  const TISCH_H = 7;              // so tief liegt der Boden unter dem Tisch
  const TU = 6;                   // so viel Tisch je vorgemalter Kachel (Einheiten)
  const RUHE = 1.35;              // so schräg liegt ein gefallener Stein auf dem nächsten
  const HALB = K.TB / 2;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.dominobahn", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Farben des Abends.
  const ELFENBEIN = [244, 236, 216];
  const ROT_STEIN = [232, 120, 98];
  const RAMPE_HOLZ = [122, 78, 50];
  const AUGEN = "#1d1713";
  const BODEN = "#24160f";
  const HOELZER = [
    // Eiche, Nussbaum, Kirsche, Kiefer: Grund, dunkle Maserung, helle Maserung
    ["#b4834f", "#8a5d33", "#d4a56f"],
    ["#7a5034", "#55341f", "#9a6c4a"],
    ["#a3603e", "#7a4127", "#c47f58"],
    ["#c69c66", "#9a7244", "#e2bf8a"],
  ];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Kette stand
    dauer: 0,               // die Spielzeit (ms), zu der sie stand
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    ziel: { a: 0, b: 0, c: 0 },   // was der Kern (und die Aufzeichnung) zuletzt bekam
    teile: [],              // Staub, Dampf, Funken, Punkte
    stoss: 0,
    neuling: true,
    beruehrung: false,      // Finger (true) oder Maus – für den Hinweis
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
    vorschau: null,         // der nächste Stein, wie er läge (fürs Bild)
    fallend: [],            // Steine, die in eine Lücke fallen (fürs Bild)
    lenkung: { wie: "steht", hx: 0, hy: 0 },   // wohin der Stift gerade läuft (fürs Bild)
    blockSeit: -1,          // seit wann (Bildzeit) der Stift blockiert steht
    fahnenBild: {},         // wann welches Fähnchen umfiel (Bildzeit)
    murmel: 0,              // wie weit die Murmel gerollt ist (0 … 1)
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
  let klAbend = null;
  // Der Finger (oder die Maus mit gedrückter Taste): wo er liegt, in
  // CSS-Pixeln der Leinwand; von wo die nächste Richtung gemessen wird
  // (ankerX, ankerY) und die, die gerade gilt (rx, ry: auf dem Tisch, Länge
  // 1 – oder 0, solange er nur liegt).
  const zeiger = { da: false, x: 0, y: 0, art: "touch", id: null, ankerX: 0, ankerY: 0, rx: 0, ry: 0 };
  // So weit (Bildpunkte) muss er ziehen, bis eine Richtung gilt – und jede neue.
  const ZUG_SCHRITT = 8;
  // Am Rechner auch die Pfeiltasten und WASD.
  const tasten = { links: false, rechts: false, hoch: false, runter: false };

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

  // Abends durchs offene Fenster: Grillen, ganz leise.
  function kulisseAn() {
    kulisseAus();
    klAbend = klang()?.kulisse?.("dominobahn.abend", { laut: 0.22 }) || null;
  }

  function kulisseAus() {
    klAbend?.stop();
    klAbend = null;
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Staub beim Aufschlag, Dampf über den Tassen, Punkte
  // ---------------------------------------------------------------------------
  // x, y, z in Einheiten der Welt; v je Sekunde.
  function teil(art, x, y, z, vx, vy, vz, leben, r, farbe = "#f4ead6") {
    if (state.teile.length > 160) state.teile.shift();
    state.teile.push({ art, x, y, z, vx, vy, vz, leben, max: leben, r, farbe });
  }

  function staub(x, y, z, n, kraft = 1) {
    for (let i = 0; i < (ruhig() ? Math.ceil(n / 3) : n); i += 1) {
      const w = Math.random() * TAU;
      const v = (0.3 + Math.random() * 0.9) * kraft;
      teil("staub", x, y, z + 0.05, Math.cos(w) * v, Math.sin(w) * v, 0.3 + Math.random() * 0.5, 0.45 + Math.random() * 0.5, 0.05 + Math.random() * 0.06, "#e9d8b8");
    }
  }

  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const t = T[i];
      t.leben -= dt;
      if (t.leben <= 0) { T.splice(i, 1); continue; }
      if (t.art === "staub") {
        t.vx *= 1 - dt * 3;
        t.vy *= 1 - dt * 3;
        t.vz = t.vz * (1 - dt * 2) - dt * 0.4;
      } else if (t.art === "dampf") {
        t.vx += (Math.random() - 0.5) * dt * 0.6;
        t.r += dt * 0.12;
      }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.z += t.vz * dt;
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  let klackN = 0;
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "klack") {
        // Das Klacken der Kette: schneller heisst dichter, etwas heller.
        klackN += 1;
        const k = clamp(e.v / 16, 0, 1);
        const st = e.st;
        if (st.r) ton("dominobahn.rampe", { laut: 0.75, hoehe: 0.8 }, 0);
        ton("dominobahn.klack", { laut: 0.32 + 0.22 * k + Math.random() * 0.08, hoehe: 0.88 + 0.16 * k + Math.random() * 0.12 }, 22);
        if (klackN % 3 === 0 && st.z !== null) staub(st.x + st.dx * 0.9, st.y + st.dy * 0.9, st.z || 0, 2, 0.6);
      } else if (e.art === "gelegt") {
        const st = e.st;
        if (st.r) ton("dominobahn.rampe", { laut: 0.4, hoehe: 1.15 }, 60);
        else ton("dominobahn.legen", { laut: 0.16 + Math.random() * 0.05, hoehe: 1.12 + Math.random() * 0.1 }, 35);
      } else if (e.art === "block") {
        // Der nächste Stein hielte nicht: Der Stift bleibt stehen.
        state.blockSeit = state.zeit;
        ton("dominobahn.fehler", { laut: 0.45 }, 300);
        kids()?.vibrate?.(18);
      } else if (e.art === "rampe") {
        if (e.st.umbau) ton("dominobahn.rampe", { laut: 0.4, hoehe: 1.15 }, 60);
      } else if (e.art === "zurueck") {
        ton("dominobahn.zurueck", { laut: 0.28, hoehe: 0.7 + Math.random() * 0.08 }, 45);
        state.fallend = state.fallend.filter((f) => f.st !== e.st);
      } else if (e.art === "bonus") {
        state.fahnenBild[e.ding.id] = state.zeit;
        ton("dominobahn.bonus", { laut: 0.5 }, 0);
        teil("punkte", e.ding.x, e.ding.y, 1.6, 0, 0, 0.9, 1.3, 0, `+${K.BONUS}`);
        kids()?.vibrate?.(10);
      } else if (e.art === "halt") ende(e.wie, state.phase === "zuschauen");
    }
  }

  // Die Kette steht: eingeholt, oder vor einem Stein, der nicht hält.
  function ende(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    state.stoss = 0.35;
    ton("dominobahn.stillstand", { laut: 0.7 }, 0);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    fingerLos();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // Die Richtung, die gerade gilt: die Tasten, sonst der Finger (oder die
  // Maus mit gedrückter Taste) – oder keine.
  function richtungJetzt() {
    const x = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0);
    const y = (tasten.hoch ? 1 : 0) - (tasten.runter ? 1 : 0);
    if (x || y) return { x, y, da: true };
    if (zeiger.da) return { x: zeiger.rx, y: zeiger.ry, da: true };
    return { x: 0, y: 0, da: false };
  }

  // Wohin der Stift soll (Zehntel): Solange eine Richtung gilt, läuft er
  // von selbst dorthin (kern.lenken). c: 1, solange der Finger liegt.
  function fingerLesen() {
    const S = state.S;
    let z;
    if (state.autopilot) {
      z = pilot.ziel(S, state.autopilot);
      state.lenkung = { wie: z.wie, hx: z.hx, hy: z.hy };
    } else {
      const r = richtungJetzt();
      const l = kern.lenken(S, r.x, r.y);
      state.lenkung = { wie: l.wie, hx: l.hx, hy: l.hy };
      z = { a: l.a, b: l.b, c: r.da ? 1 : 0 };
    }
    state.ziel = { a: z.a, b: z.b, c: z.c };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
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
      kern.schritt(S, state.ziel.a, state.ziel.b);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2);
    teileTakt(dt);
    const S = state.S;
    const laeuft = state.phase === "spiel" || state.phase === "zuschauen";
    // Die Murmel rollt zum ersten Stein, sobald es losgeht.
    if (laeuft) state.murmel = clamp(S.ms / 1000 / K.VORLAUF, 0, 1);
    // Der nächste Stein, wie er läge – als Schatten am Stift.
    state.vorschau = !S.aus && state.phase !== "ende" ? kern.kandidat(S, S.px, S.py) : null;
    if (!S.block) state.blockSeit = -1;
    // Dampf über den Tassen und Kannen im Bild.
    if (!ruhig() && view.m) {
      const y0 = S.cam - 2, y1 = S.cam + K.SICHT + 2;
      for (let k = Math.floor(y0 / 4); k <= Math.floor(y1 / 4); k += 1) {
        for (const d of kern.zelle(S.W.zd, k * 4)) {
          if ((d.art !== "tasse" && d.art !== "kanne") || d.y < k * 4 || d.y >= k * 4 + 4) continue;
          if (Math.random() < dt * (d.art === "tasse" ? 1.6 : 1)) {
            const ox = d.art === "kanne" ? -0.95 : 0;
            teil("dampf", d.x + ox + (Math.random() - 0.5) * 0.3, d.y, d.art === "kanne" ? 1.25 : 0.95, (Math.random() - 0.5) * 0.15, 0.05, 0.45 + Math.random() * 0.2, 1.6 + Math.random() * 0.8, 0.12 + Math.random() * 0.08, "#fff");
          }
        }
      }
    }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Steht die Kette, läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    }
    nebenbei(dt);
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
  // In Bildpunkten: m je Einheit; x0, wo die Mitte des Tischs liegt; yb, wo
  // der untere Rand der Sicht liegt (Welt y = Kamera); yOben, ihr oberer.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, s: 30, m: 30, pw: 0, ph: 0, x0: 0, yb: 0, yOben: 0, th: 64, camPx: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "db-platz");
    feld = shell.el("div", "db-feld");
    canvas = document.createElement("canvas");
    canvas.className = "db-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(probe);
    sicherPx = probe.offsetHeight || 0;
    probe.remove();
    return sicherPx;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.sicher = sicher;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    // Der Massstab: die ganze Sicht (K.SICHT) in der Höhe, mindestens FELD_B
    // in der Breite – auf jedem Bildschirm dieselbe Welt. Was unten übrig
    // bleibt, zeigt die gefallene Kette; dort liegt meist der Daumen.
    const s = Math.min(cssW / FELD_B, (cssH - frei - sicher) / (K.SICHT * KY + OBEN_PLUS + UNTEN_MIN));
    view.s = s;
    view.m = s * dpr;
    view.x0 = Math.round(view.pw / 2);
    view.yOben = Math.round((frei + OBEN_PLUS * s) * dpr);
    view.yb = view.yOben + Math.round(K.SICHT * KY * view.m);
    view.th = Math.max(32, Math.round(TU * KY * view.m));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    kacheln.clear();
    promptSetzen();
  }

  // Welt → Bild (Bildpunkte): x quer, y längs, z die Höhe.
  const X = (x) => view.x0 + x * view.m;
  const Y = (y, z = 0) => view.yb - (y * KY * view.m - view.camPx) - z * KZ * view.m;
  // Bild (CSS-Pixel der Leinwand) → Welt, auf dem Tisch.
  const weltVon = (cx, cy) => ({ x: (cx * view.dpr - view.x0) / view.m, y: (view.yb + view.camPx - cy * view.dpr) / (KY * view.m) });

  // ---------------------------------------------------------------------------
  // Vorgemaltes. Auf dem iPhone rastert der Prozessor jede Fläche – was sich
  // nicht ändert, wird einmal gemalt und dann nur noch aufgelegt, 1:1: der
  // Tisch in Kacheln (Holz, Licht, Lücken, Läufer, Bücher, Flecken und die
  // Schatten der Dinge), die Dinge als Bilder.
  // ---------------------------------------------------------------------------
  function zufallVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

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

  const rgb = (c, k = 1, a = 1) => (a < 1
    ? `rgba(${Math.round(clamp(c[0] * k, 0, 255))},${Math.round(clamp(c[1] * k, 0, 255))},${Math.round(clamp(c[2] * k, 0, 255))},${a})`
    : `rgb(${Math.round(clamp(c[0] * k, 0, 255))},${Math.round(clamp(c[1] * k, 0, 255))},${Math.round(clamp(c[2] * k, 0, 255))})`);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // Die Lampen über dem Tisch: alle 22 Einheiten eine, abwechselnd etwas
  // links und rechts. Wie hell es bei (x, y) ist – dasselbe Licht wie in den
  // Kacheln, für die Dinge und Steine, die darüber gemalt werden.
  const LAMPE_ALLE = 22;
  const LAMPE_X = [-2.4, 2.1, -1.1, 2.7, -2.9, 0.8];
  const LAMPE_S = 5.5;
  const lampeX = (j) => LAMPE_X[((j % LAMPE_X.length) + LAMPE_X.length) % LAMPE_X.length];
  function dunkelBei(x, y) {
    const rand = 0.56 + 0.3 * (x / 7) * (x / 7);
    let schnitt = 0;
    const j0 = Math.round((y - 8) / LAMPE_ALLE);
    for (let j = j0 - 1; j <= j0 + 1; j += 1) {
      const dx = x - lampeX(j), dy = y - (8 + j * LAMPE_ALLE);
      schnitt = Math.max(schnitt, 0.86 * Math.exp(-(dx * dx + dy * dy) / (2 * LAMPE_S * LAMPE_S)));
    }
    return clamp(rand, 0, 0.9) * (1 - schnitt);
  }
  const lichtBei = (x, y) => 1 - dunkelBei(x, y);

  // Das Holz eines Tischs (v: welches): vier Planken längs, Maserung,
  // Astlöcher, Fugen – so hoch, dass es sich längs nahtlos wiederholt.
  function holzBild(v) {
    const m = view.m;
    return bild(`holz${v}`, K.TB * m, 18 * KY * m, (q, w, h) => {
      const [grund, dunkel, hell] = HOELZER[v];
      const rnd = zufallVon(101 + v * 17);
      q.fillStyle = grund;
      q.fillRect(0, 0, w, h);
      const pl = w / 4;
      for (let p = 0; p < 4; p += 1) {
        const x0 = Math.round(p * pl);
        q.save();
        q.beginPath();
        q.rect(x0, 0, Math.round(pl), h);
        q.clip();
        q.fillStyle = rnd() < 0.5 ? `rgba(255,228,186,${0.04 + rnd() * 0.07})` : `rgba(40,18,4,${0.05 + rnd() * 0.09})`;
        q.fillRect(x0, 0, pl, h);
        // Breite, weiche Streifen, dann feine Linien.
        for (let i = 0; i < 7; i += 1) {
          q.fillStyle = rnd() < 0.5 ? `rgba(255,230,190,${0.025 + rnd() * 0.04})` : `rgba(50,22,6,${0.03 + rnd() * 0.05})`;
          q.fillRect(x0 + rnd() * pl, 0, (0.15 + rnd() * 0.5) * m, h);
        }
        const n = Math.round(pl / Math.max(2, 0.06 * m));
        for (let i = 0; i < n; i += 1) {
          const gx = x0 + rnd() * pl;
          const amp = (0.03 + rnd() * 0.16) * m;
          const k = 1 + Math.floor(rnd() * 3);
          const ph = rnd() * TAU;
          q.strokeStyle = rnd() < 0.62 ? dunkel : hell;
          q.globalAlpha = 0.1 + rnd() * 0.22;
          q.lineWidth = Math.max(0.6, (0.008 + rnd() * 0.025) * m);
          q.beginPath();
          for (let y = 0; y <= h + 4; y += 4) {
            const xx = gx + amp * Math.sin((TAU * k * y) / h + ph) + amp * 0.35 * Math.sin((TAU * (k + 2) * y) / h + ph * 1.7);
            if (y) q.lineTo(xx, y); else q.moveTo(xx, y);
          }
          q.stroke();
        }
        // Ein Ast, und die Maserung darum.
        if (rnd() < 0.7) {
          const ax = x0 + (0.25 + rnd() * 0.5) * pl, ay = (0.2 + rnd() * 0.6) * h;
          const ar = (0.08 + rnd() * 0.08) * m;
          for (let r = 4; r >= 1; r -= 1) {
            q.globalAlpha = 0.12 + (4 - r) * 0.06;
            q.strokeStyle = dunkel;
            q.lineWidth = Math.max(0.6, 0.015 * m);
            q.beginPath();
            q.ellipse(ax, ay, ar * (0.6 + r * 0.55), ar * (1.6 + r * 1.3), 0, 0, TAU);
            q.stroke();
          }
          q.globalAlpha = 0.55;
          q.fillStyle = dunkel;
          q.beginPath();
          q.ellipse(ax, ay, ar * 0.6, ar, 0, 0, TAU);
          q.fill();
        }
        // Ein Stoss quer, wo zwei Bretter aneinanderstossen.
        if (rnd() < 0.5) {
          const sy = Math.round((0.15 + rnd() * 0.7) * h);
          q.globalAlpha = 0.5;
          q.fillStyle = "#2a1407";
          q.fillRect(x0, sy, pl, Math.max(1, 0.02 * m));
          q.globalAlpha = 0.12;
          q.fillStyle = "#fff1d8";
          q.fillRect(x0, sy + Math.max(1, 0.02 * m), pl, 1);
        }
        q.restore();
        // Die Fuge zwischen den Planken.
        q.globalAlpha = 1;
        q.fillStyle = "rgba(28,12,3,0.6)";
        q.fillRect(x0, 0, Math.max(1, Math.round(0.022 * m)), h);
        q.fillStyle = "rgba(255,236,206,0.12)";
        q.fillRect(x0 + Math.max(1, Math.round(0.022 * m)), 0, Math.max(1, Math.round(0.012 * m)), h);
      }
      // Lack: ein Hauch Glanz längs.
      q.globalAlpha = 1;
      const gl = q.createLinearGradient(0, 0, w, 0);
      gl.addColorStop(0, "rgba(255,240,215,0)");
      gl.addColorStop(0.42, "rgba(255,240,215,0.06)");
      gl.addColorStop(0.5, "rgba(255,240,215,0.1)");
      gl.addColorStop(0.58, "rgba(255,240,215,0.05)");
      gl.addColorStop(1, "rgba(255,240,215,0)");
      q.fillStyle = gl;
      q.fillRect(0, 0, w, h);
    });
  }

  // Der Boden unten: dunkles Parkett quer, weich und ohne viel Kontrast.
  function bodenBild() {
    const m = view.m;
    return bild("boden", view.pw, 18 * KY * m, (q, w, h) => {
      const rnd = zufallVon(55);
      q.fillStyle = BODEN;
      q.fillRect(0, 0, w, h);
      const ph = 0.9 * KY * m;
      for (let r = 0; r * ph < h; r += 1) {
        let x = -rnd() * 6 * m;
        while (x < w) {
          const l = (4 + rnd() * 5) * m;
          q.fillStyle = rnd() < 0.5 ? `rgba(110,62,32,${0.12 + rnd() * 0.12})` : `rgba(10,4,2,${0.1 + rnd() * 0.15})`;
          q.fillRect(x, r * ph, l, ph);
          q.fillStyle = "rgba(0,0,0,0.35)";
          q.fillRect(x, r * ph, Math.max(1, 0.03 * m), ph);
          x += l;
        }
        q.fillStyle = "rgba(0,0,0,0.4)";
        q.fillRect(0, r * ph, w, Math.max(1, 0.025 * m));
      }
    });
  }

  // Ein Bild, das sich längs wiederholt, über die Zeilen 0 … h der Kachel –
  // Zeile r ist die Welt-Höhe wyTop - r (in Bildpunkten).
  function wiederholt(q, b, dx, w, wyTop, r0, r1) {
    const H = b.height;
    let r = Math.max(0, Math.floor(r0));
    const ende = Math.min(view.th, Math.ceil(r1));
    while (r < ende) {
      const t = ((((-(wyTop - r)) % H) + H) % H);
      const n = Math.min(H - t, ende - r);
      q.drawImage(b, 0, t, w, n, dx, r, w, n);
      r += n;
    }
  }

  // Die Dinge auf dem Boden, links und rechts des Tischs (nur quer zu sehen):
  // ein Teppich, Pantoffeln, eine schlafende Katze, ein Korb mit Wolle.
  function bodenDinge(q, k, kx, wyTop) {
    const m = view.m, th = view.th;
    const block = 30 * KY * m;
    const b0 = Math.floor((wyTop - th) / block) - 1, b1 = Math.floor(wyTop / block) + 1;
    for (let b = b0; b <= b1; b += 1) {
      const rnd = zufallVon(9001 + b * 131);
      for (const seite of [-1, 1]) {
        const art = rnd();
        const x = seite * (HALB + 2.2 + rnd() * 6);
        const r = wyTop - (b * block + rnd() * block);
        if (r < -6 * m || r > th + 6 * m) { rnd(); rnd(); continue; }
        const cx = kx(x);
        q.save();
        q.globalAlpha = 0.8;
        if (art < 0.3) {
          // Ein Teppich mit Rand und Fransen.
          const w = (4 + rnd() * 3) * m, h = (5 + rnd() * 3) * KY * m;
          q.fillStyle = ["#5b1f1d", "#2b3550", "#4d3b1c"][Math.floor(rnd() * 3)];
          q.fillRect(cx - w / 2, r - h / 2, w, h);
          q.strokeStyle = "rgba(230,190,120,0.35)";
          q.lineWidth = Math.max(1, 0.12 * m);
          q.strokeRect(cx - w / 2 + 0.35 * m, r - h / 2 + 0.3 * m, w - 0.7 * m, h - 0.6 * m);
          q.lineWidth = Math.max(1, 0.05 * m);
          q.strokeRect(cx - w / 2 + 0.6 * m, r - h / 2 + 0.5 * m, w - 1.2 * m, h - 1.0 * m);
          for (let i = 0; i < 6; i += 1) {
            q.fillStyle = "rgba(230,190,120,0.2)";
            const yy = r - h / 2 + 0.9 * m + (i * (h - 1.8 * m)) / 5;
            q.beginPath();
            q.moveTo(cx, yy - 0.3 * m); q.lineTo(cx + 0.5 * m, yy); q.lineTo(cx, yy + 0.3 * m); q.lineTo(cx - 0.5 * m, yy);
            q.fill();
          }
          q.strokeStyle = "rgba(220,200,160,0.35)";
          q.lineWidth = 1;
          for (let fx = cx - w / 2; fx < cx + w / 2; fx += Math.max(2, 0.12 * m)) {
            q.beginPath(); q.moveTo(fx, r - h / 2); q.lineTo(fx, r - h / 2 - 0.25 * m); q.stroke();
            q.beginPath(); q.moveTo(fx, r + h / 2); q.lineTo(fx, r + h / 2 + 0.25 * m); q.stroke();
          }
        } else if (art < 0.5) {
          // Pantoffeln.
          for (const o of [-0.45, 0.45]) {
            q.fillStyle = "#6b4a3a";
            q.beginPath();
            q.ellipse(cx + o * m, r + o * 0.3 * m, 0.42 * m, 1.05 * KY * m, o * 0.2, 0, TAU);
            q.fill();
            q.fillStyle = "#a0786a";
            q.beginPath();
            q.ellipse(cx + o * m, r + o * 0.3 * m - 0.35 * KY * m, 0.36 * m, 0.55 * KY * m, o * 0.2, 0, TAU);
            q.fill();
          }
        } else if (art < 0.7) {
          // Eine Katze, eingerollt.
          const f = ["#2a221d", "#9a6a3c", "#7c7670"][Math.floor(rnd() * 3)];
          q.fillStyle = "rgba(0,0,0,0.35)";
          q.beginPath(); q.ellipse(cx + 0.3 * m, r + 0.25 * m, 1.6 * m, 1.15 * KY * m, 0, 0, TAU); q.fill();
          q.fillStyle = f;
          q.beginPath(); q.ellipse(cx, r, 1.45 * m, 1.05 * KY * m, 0.2, 0, TAU); q.fill();
          q.beginPath(); q.ellipse(cx - 0.9 * m, r - 0.35 * m, 0.62 * m, 0.55 * KY * m, 0, 0, TAU); q.fill();
          q.beginPath();
          q.moveTo(cx - 1.35 * m, r - 0.65 * m); q.lineTo(cx - 1.2 * m, r - 1.05 * m); q.lineTo(cx - 1.0 * m, r - 0.75 * m);
          q.moveTo(cx - 0.75 * m, r - 0.8 * m); q.lineTo(cx - 0.55 * m, r - 1.1 * m); q.lineTo(cx - 0.45 * m, r - 0.7 * m);
          q.fill();
          q.strokeStyle = f;
          q.lineWidth = 0.28 * m;
          q.lineCap = "round";
          q.beginPath(); q.arc(cx + 0.1 * m, r + 0.2 * m, 1.3 * m, 0.2, 1.9); q.stroke();
          q.fillStyle = "rgba(255,255,255,0.08)";
          q.beginPath(); q.ellipse(cx + 0.2 * m, r - 0.35 * m, 0.9 * m, 0.4 * KY * m, 0.2, 0, TAU); q.fill();
        } else if (art < 0.85) {
          // Ein Korb mit Wollknäueln.
          q.fillStyle = "#6e4a26";
          q.beginPath(); q.ellipse(cx, r, 1.3 * m, 1.1 * KY * m, 0, 0, TAU); q.fill();
          q.strokeStyle = "rgba(30,15,5,0.5)";
          q.lineWidth = Math.max(1, 0.05 * m);
          for (let i = 1; i < 4; i += 1) { q.beginPath(); q.ellipse(cx, r, 1.3 * m * i / 4, 1.1 * KY * m * i / 4, 0, 0, TAU); q.stroke(); }
          ["#b8462e", "#d9b04a", "#4d7a8a"].forEach((c, i) => {
            q.fillStyle = c;
            q.beginPath(); q.arc(cx + (i - 1) * 0.55 * m, r - (i % 2) * 0.3 * m - 0.2 * m, 0.42 * m, 0, TAU); q.fill();
          });
        } else {
          // Eine Pflanze im Topf.
          q.fillStyle = "#7a3e22";
          q.beginPath(); q.ellipse(cx, r, 0.9 * m, 0.8 * KY * m, 0, 0, TAU); q.fill();
          for (let i = 0; i < 9; i += 1) {
            const w = (i / 9) * TAU + rnd() * 0.4;
            q.fillStyle = i % 2 ? "#2f5a2c" : "#3f7337";
            q.beginPath();
            q.ellipse(cx + Math.cos(w) * 0.9 * m, r + Math.sin(w) * 0.7 * KY * m - 0.3 * m, 0.95 * m, 0.32 * m, w, 0, TAU);
            q.fill();
          }
        }
        q.restore();
      }
    }
  }

  // Die Bücher einer Stufe: wo eines endet und das nächste beginnt (quer).
  const BUCH_FARBEN = ["#7b2a26", "#2d4f3a", "#273a5e", "#a36b22", "#5c3a24", "#2f5d5f", "#6d2f4f", "#8a7a3a"];
  function buecher(b) {
    if (b.buecher) return b.buecher;
    const rnd = zufallVon(b.v * 7 + 13);
    const l = [];
    let x = -HALB - 0.1;
    while (x < HALB + 0.1) {
      const w = 2.1 + rnd() * 1.6;
      l.push({ xa: x, xb: Math.min(HALB + 0.1, x + w), farbe: BUCH_FARBEN[Math.floor(rnd() * BUCH_FARBEN.length)], ruecken: rnd() < 0.5, titel: 0.2 + rnd() * 0.5 });
      x += w;
    }
    b.buecher = l;
    return l;
  }

  // Das Band b (Läufer, Bücher) in der Kachel; ky(y, z) die Zeile, kx(x) die Spalte.
  function bandMalen(q, b, kx, ky, vorher) {
    const m = view.m;
    const P = (x, e, z) => [kx(x), ky(e + b.neig * x, z)];
    const poly = (pts) => { q.beginPath(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); };
    if (b.art === "laeufer") {
      const z = b.z, xa = -HALB - 0.25, xb = HALB + 0.25;
      const farben = [["#7a2430", "#d9b26a", "#3a1016"], ["#24365a", "#d8c9a2", "#121a2e"], ["#4a5d3a", "#e3cf96", "#253020"], ["#8a6a2a", "#f0e2b8", "#4a3510"]][b.v % 4];
      // Die Kante vorn (gen Betrachter): ein dünner Stoffrand.
      q.fillStyle = farben[2];
      poly([P(xa, b.e0, z), P(xb, b.e0, z), P(xb, b.e0, 0), P(xa, b.e0, 0)]);
      q.fill();
      q.fillStyle = farben[0];
      poly([P(xa, b.e0, z), P(xb, b.e0, z), P(xb, b.e1, z), P(xa, b.e1, z)]);
      q.fill();
      // Gewebte Streifen längs der Kanten, in der Mitte Rauten.
      const br = b.e1 - b.e0;
      const streifen = [[0.12, 0.08, 1], [0.26, 0.03, 1], [br - 0.2, 0.08, 1], [br - 0.3, 0.03, 1], [0.45, 0.02, 2], [br - 0.47, 0.02, 2]];
      for (const [o, d, f] of streifen) {
        q.fillStyle = farben[f === 1 ? 1 : 2];
        q.globalAlpha = f === 1 ? 0.8 : 0.6;
        poly([P(xa, b.e0 + o, z), P(xb, b.e0 + o, z), P(xb, b.e0 + o + d, z), P(xa, b.e0 + o + d, z)]);
        q.fill();
      }
      q.globalAlpha = 0.55;
      q.fillStyle = farben[1];
      const mitte = b.e0 + br / 2, rh = Math.min(0.7, br * 0.18);
      for (let x = xa + 0.8; x < xb - 0.5; x += 1.6) {
        poly([P(x, mitte - rh, z), P(x + 0.5, mitte, z), P(x, mitte + rh, z), P(x - 0.5, mitte, z)]);
        q.fill();
      }
      // Die Webstruktur: feine Linien.
      q.globalAlpha = 0.1;
      q.strokeStyle = "#000";
      q.lineWidth = 1;
      for (let e = b.e0 + 0.06; e < b.e1; e += 0.09) {
        const [x1, y1] = P(xa, e, z), [x2, y2] = P(xb, e, z);
        q.beginPath(); q.moveTo(x1, y1); q.lineTo(x2, y2); q.stroke();
      }
      // Fransen an den Enden, über den Tischrand hinunter.
      q.globalAlpha = 0.75;
      q.strokeStyle = farben[1];
      q.lineWidth = Math.max(1, 0.025 * m);
      for (let e = b.e0 + 0.05; e < b.e1; e += 0.11) {
        for (const s of [-1, 1]) {
          const x = s > 0 ? xb : xa;
          const [x1, y1] = P(x, e, z);
          q.beginPath(); q.moveTo(x1, y1); q.lineTo(x1 + s * 0.18 * m, y1 + 0.32 * KZ * m); q.stroke();
        }
      }
      q.globalAlpha = 1;
      return;
    }
    // Bücher: eine Stufe der Treppe.
    const z = b.z, z0 = vorher;
    for (const bu of buecher(b)) {
      const xa = Math.max(-HALB, bu.xa), xb = Math.min(HALB, bu.xb);
      if (xb <= xa) continue;
      // Die Stirn zur Stufe davor: Rücken oder Seiten.
      if (z > z0 + 1e-6) {
        poly([P(xa, b.e0, z), P(xb, b.e0, z), P(xb, b.e0, z0), P(xa, b.e0, z0)]);
        if (bu.ruecken) {
          q.fillStyle = bu.farbe;
          q.fill();
          q.fillStyle = "rgba(0,0,0,0.3)";
          q.fill();
          q.fillStyle = "rgba(226,190,110,0.85)";
          for (const t of [0.12, 0.88]) {
            const [x1, y1] = P(xa + (xb - xa) * t, b.e0, (z + z0) / 2);
            q.fillRect(x1 - Math.max(1, 0.03 * m), y1 - (z - z0) * KZ * m * 0.35, Math.max(2, 0.06 * m), (z - z0) * KZ * m * 0.7);
          }
          const [x2, y2] = P((xa + xb) / 2, b.e0, (z + z0) / 2);
          q.fillRect(x2 - (xb - xa) * bu.titel * m * 0.4, y2 - 1, (xb - xa) * bu.titel * m * 0.8, Math.max(1.5, 0.04 * m));
        } else {
          q.fillStyle = "#eadfc4";
          q.fill();
          q.strokeStyle = "rgba(120,100,70,0.35)";
          q.lineWidth = 1;
          const n = Math.max(2, Math.round(((z - z0) * KZ * m) / 2.2));
          for (let i = 1; i < n; i += 1) {
            const zz = z0 + ((z - z0) * i) / n;
            const [x1, y1] = P(xa, b.e0, zz), [x2, y2] = P(xb, b.e0, zz);
            q.beginPath(); q.moveTo(x1, y1); q.lineTo(x2, y2); q.stroke();
          }
          q.fillStyle = bu.farbe;
          poly([P(xa, b.e0, z), P(xb, b.e0, z), P(xb, b.e0, z - 0.04), P(xa, b.e0, z - 0.04)]);
          q.fill();
        }
      }
      // Der Deckel.
      q.fillStyle = bu.farbe;
      poly([P(xa, b.e0, z), P(xb, b.e0, z), P(xb, b.e1, z), P(xa, b.e1, z)]);
      q.fill();
      q.strokeStyle = "rgba(255,235,200,0.18)";
      q.lineWidth = Math.max(1, 0.03 * m);
      poly([P(xa + 0.18, b.e0 + 0.15, z), P(xb - 0.18, b.e0 + 0.15, z), P(xb - 0.18, b.e1 - 0.15, z), P(xa + 0.18, b.e1 - 0.15, z)]);
      q.stroke();
      q.fillStyle = "rgba(226,190,110,0.5)";
      const [tx, ty] = P((xa + xb) / 2, (b.e0 + b.e1) / 2, z);
      q.fillRect(tx - (xb - xa) * bu.titel * m * 0.35, ty - 0.12 * KY * m, (xb - xa) * bu.titel * m * 0.7, Math.max(1.5, 0.05 * m));
      // Die Fuge zum nächsten Buch.
      q.fillStyle = "rgba(0,0,0,0.45)";
      poly([P(xb - 0.025, b.e0, z), P(xb + 0.025, b.e0, z), P(xb + 0.025, b.e1, z), P(xb - 0.025, b.e1, z)]);
      q.fill();
    }
    // Die hintere Kante im Licht.
    q.strokeStyle = "rgba(255,240,210,0.25)";
    q.lineWidth = Math.max(1, 0.025 * m);
    const [a1, a2] = P(-HALB, b.e1, z), [c1, c2] = P(HALB, b.e1, z);
    q.beginPath(); q.moveTo(a1, a2); q.lineTo(c1, c2); q.stroke();
  }

  // Die Lücke b zwischen zwei Tischen: hinten die Stirn des nächsten Tischs,
  // darunter der Boden tief unten und die Tischbeine – und vielleicht ein Brett.
  function lueckeMalen(q, b, kx, ky, v) {
    const m = view.m;
    const r1 = ky(b.e1), r0 = ky(b.e0);
    const xa = kx(-HALB), w = K.TB * m;
    q.fillStyle = "#120a06";
    q.fillRect(xa, r1, w, r0 - r1);
    const sch = q.createLinearGradient(0, r1, 0, r0);
    sch.addColorStop(0, "rgba(0,0,0,0.7)");
    sch.addColorStop(1, "rgba(40,22,12,0.25)");
    // Der Boden unten: ein paar Bretter im Halbdunkel.
    q.save();
    q.beginPath();
    q.rect(xa, r1, w, r0 - r1);
    q.clip();
    q.globalAlpha = 0.5;
    wiederholt(q, bodenBild(), 0, view.pw, ky(b.e0) + 7 * m, r1, r0);
    q.globalAlpha = 1;
    q.fillStyle = sch;
    q.fillRect(xa, r1, w, r0 - r1);
    // Die Beine des nächsten Tischs.
    const schuerze = TISCH_D * KZ * m;
    const [hell] = HOELZER[v];
    const holz = hex(hell);
    for (const s of [-1, 1]) {
      const bx = kx(s * (HALB - 0.55));
      const lg = q.createLinearGradient(bx - 0.3 * m, 0, bx + 0.3 * m, 0);
      lg.addColorStop(0, rgb(holz, 0.32));
      lg.addColorStop(0.4, rgb(holz, 0.5));
      lg.addColorStop(1, rgb(holz, 0.22));
      q.fillStyle = lg;
      q.fillRect(bx - 0.3 * m, r1 + schuerze, 0.6 * m, r0 - r1);
    }
    // Die Stirn (Zarge) des nächsten Tischs.
    const sg = q.createLinearGradient(0, r1, 0, r1 + schuerze);
    sg.addColorStop(0, rgb(holz, 0.75));
    sg.addColorStop(0.25, rgb(holz, 0.55));
    sg.addColorStop(1, rgb(holz, 0.35));
    q.fillStyle = sg;
    q.fillRect(xa, r1, w, schuerze);
    q.fillStyle = "rgba(255,236,206,0.35)";
    q.fillRect(xa, r1, w, Math.max(1, 0.03 * m));
    q.fillStyle = "rgba(0,0,0,0.55)";
    q.fillRect(xa, r1 + schuerze, w, Math.max(1, 0.05 * m));
    q.restore();
    // Die Kante des Tischs davor.
    q.fillStyle = "rgba(255,236,206,0.22)";
    q.fillRect(xa, r0 - Math.max(1, 0.02 * m), w, Math.max(1, 0.03 * m));
    if (b.lb) {
      // Das Brett: hell, längs gemasert, mit Stirn vorn.
      const ya = b.e0 - 1.1, yb2 = b.e1 + 1.1, z = 0.08;
      const bx0 = kx(b.lx - b.lb / 2), bx1 = kx(b.lx + b.lb / 2);
      q.fillStyle = "rgba(0,0,0,0.3)";
      q.fillRect(bx0 + 0.1 * m, ky(yb2, 0), bx1 - bx0, ky(ya, 0) - ky(yb2, 0) + 0.06 * m);
      q.fillStyle = "#d8b47c";
      q.fillRect(bx0, ky(yb2, z), bx1 - bx0, ky(ya, z) - ky(yb2, z));
      const rnd = zufallVon(b.id * 31 + 7);
      for (let i = 0; i < 9; i += 1) {
        q.fillStyle = rnd() < 0.6 ? "rgba(140,96,50,0.25)" : "rgba(255,240,210,0.2)";
        q.fillRect(bx0 + rnd() * (bx1 - bx0), ky(yb2, z), Math.max(1, 0.03 * m), ky(ya, z) - ky(yb2, z));
      }
      q.fillStyle = "#9a7444";
      q.fillRect(bx0, ky(ya, z), bx1 - bx0, ky(ya, 0) - ky(ya, z) + 1);
      q.fillStyle = "rgba(255,245,225,0.35)";
      q.fillRect(bx0, ky(yb2, z), Math.max(1, 0.03 * m), ky(ya, z) - ky(yb2, z));
    }
  }

  // Flache Dinge, in die Kachel gemalt: Kaffeeflecken, Teller, Stifte,
  // Kochlöffel – und die Schatten der hohen Dinge.
  const SCH = { x: 0.42, y: -0.18 };   // so weit fällt der Schatten je Einheit Höhe
  function flachMalen(q, d, kx, ky) {
    const m = view.m;
    const cx = kx(d.x), cy = ky(d.y);
    const rnd = zufallVon(d.id * 977 + 5);
    q.save();
    if (d.art === "fleck") {
      // Kaffee: unregelmässig, am Rand dunkler, ein paar Spritzer.
      const pts = [];
      const n = 22;
      for (let i = 0; i < n; i += 1) {
        const w = (i / n) * TAU;
        const r = d.r * (0.88 + rnd() * 0.18);
        pts.push([cx + Math.cos(w) * r * m, cy + Math.sin(w) * r * KY * m]);
      }
      q.beginPath();
      pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
      q.closePath();
      q.fillStyle = "rgba(74,38,16,0.55)";
      q.fill();
      q.strokeStyle = "rgba(48,22,8,0.65)";
      q.lineWidth = Math.max(1.5, 0.07 * m);
      q.stroke();
      q.fillStyle = "rgba(255,230,190,0.13)";
      q.beginPath();
      q.ellipse(cx - d.r * 0.3 * m, cy - d.r * 0.3 * KY * m, d.r * 0.45 * m, d.r * 0.18 * KY * m, -0.4, 0, TAU);
      q.fill();
      for (let i = 0; i < 6; i += 1) {
        const w = rnd() * TAU, r = d.r * (1.15 + rnd() * 0.4);
        q.fillStyle = "rgba(60,30,12,0.5)";
        q.beginPath();
        q.ellipse(cx + Math.cos(w) * r * m, cy + Math.sin(w) * r * KY * m, (0.04 + rnd() * 0.06) * m, (0.04 + rnd() * 0.06) * KY * m, 0, 0, TAU);
        q.fill();
      }
    } else if (d.art === "teller") {
      q.fillStyle = "rgba(20,8,2,0.3)";
      q.beginPath(); q.ellipse(cx + 0.08 * m, cy + 0.07 * m, d.r * m, d.r * KY * m, 0, 0, TAU); q.fill();
      const zz = 0.14 * KZ * m;
      q.fillStyle = "#cfc7b8";
      q.beginPath(); q.ellipse(cx, cy - zz * 0.4, d.r * m, d.r * KY * m, 0, 0, TAU); q.fill();
      q.fillStyle = "#f3efe6";
      q.beginPath(); q.ellipse(cx, cy - zz, d.r * m * 0.98, d.r * KY * m * 0.98, 0, 0, TAU); q.fill();
      q.strokeStyle = "rgba(150,140,120,0.45)";
      q.lineWidth = Math.max(1, 0.04 * m);
      q.beginPath(); q.ellipse(cx, cy - zz, d.r * m * 0.68, d.r * KY * m * 0.68, 0, 0, TAU); q.stroke();
      q.strokeStyle = "rgba(60,90,150,0.5)";
      q.beginPath(); q.ellipse(cx, cy - zz, d.r * m * 0.9, d.r * KY * m * 0.9, 0, 0, TAU); q.stroke();
      if (rnd() < 0.6) {
        // Zwei Guetzli.
        for (const o of [[-0.25, 0.1], [0.3, -0.15]]) {
          q.fillStyle = "#b98446";
          q.beginPath(); q.ellipse(cx + o[0] * m, cy - zz - 0.08 * m + o[1] * m, 0.34 * m, 0.34 * KY * m, 0, 0, TAU); q.fill();
          q.fillStyle = "#4a2a12";
          for (let i = 0; i < 4; i += 1) q.fillRect(cx + (o[0] + (rnd() - 0.5) * 0.4) * m, cy - zz - 0.1 * m + (o[1] + (rnd() - 0.5) * 0.3) * m, Math.max(1, 0.05 * m), Math.max(1, 0.04 * m));
        }
      }
    } else if (d.art === "stift" || d.art === "loeffel") {
      const x1 = kx(d.x1), y1 = ky(d.y1), x2 = kx(d.x2), y2 = ky(d.y2);
      const zz = 0.18 * KZ * m;
      q.lineCap = "round";
      q.strokeStyle = "rgba(20,8,2,0.35)";
      q.lineWidth = d.r * 2 * m;
      q.beginPath(); q.moveTo(x1 + 0.08 * m, y1 + 0.05 * m); q.lineTo(x2 + 0.08 * m, y2 + 0.05 * m); q.stroke();
      if (d.art === "stift") {
        const farbe = ["#e2b23a", "#3d7a4a", "#2d5a9a", "#b8402e"][d.id % 4];
        const t = 0.86;
        const xm = x1 + (x2 - x1) * t, ym = y1 + (y2 - y1) * t;
        q.lineCap = "butt";
        q.strokeStyle = farbe;
        q.lineWidth = d.r * 2 * m;
        q.beginPath(); q.moveTo(x1, y1 - zz); q.lineTo(xm, ym - zz); q.stroke();
        q.strokeStyle = "rgba(0,0,0,0.25)";
        q.lineWidth = d.r * 0.6 * m;
        q.beginPath(); q.moveTo(x1, y1 - zz + d.r * 0.5 * m); q.lineTo(xm, ym - zz + d.r * 0.5 * m); q.stroke();
        q.strokeStyle = "rgba(255,255,255,0.3)";
        q.beginPath(); q.moveTo(x1, y1 - zz - d.r * 0.5 * m); q.lineTo(xm, ym - zz - d.r * 0.5 * m); q.stroke();
        // Die Spitze: Holz, dann Mine.
        q.fillStyle = "#e8c99a";
        const nx = -(y2 - y1), ny = x2 - x1, nl = Math.hypot(nx, ny) || 1;
        const ox = (nx / nl) * d.r * m, oy = (ny / nl) * d.r * m;
        q.beginPath(); q.moveTo(xm + ox, ym - zz + oy); q.lineTo(x2, y2 - zz); q.lineTo(xm - ox, ym - zz - oy); q.fill();
        q.fillStyle = "#333";
        const xs = x1 + (x2 - x1) * 0.96, ys = y1 + (y2 - y1) * 0.96;
        q.beginPath(); q.moveTo(xs + ox * 0.3, ys - zz + oy * 0.3); q.lineTo(x2, y2 - zz); q.lineTo(xs - ox * 0.3, ys - zz - oy * 0.3); q.fill();
        // Hinten Zwinge und Radiergummi.
        q.lineCap = "butt";
        q.strokeStyle = "#c9c4b4";
        q.lineWidth = d.r * 2 * m;
        const xe = x1 + (x2 - x1) * 0.06, ye = y1 + (y2 - y1) * 0.06;
        q.beginPath(); q.moveTo(x1, y1 - zz); q.lineTo(xe, ye - zz); q.stroke();
        q.strokeStyle = "#e58c8c";
        const xr = x1 - (x2 - x1) * 0.03, yr = y1 - (y2 - y1) * 0.03;
        q.beginPath(); q.moveTo(xr, yr - zz); q.lineTo(x1, y1 - zz); q.stroke();
      } else {
        // Ein Kochlöffel: Stiel und Laffe.
        q.strokeStyle = "#c79a62";
        q.lineWidth = d.r * 1.4 * m;
        const t = 0.7;
        const xm = x1 + (x2 - x1) * t, ym = y1 + (y2 - y1) * t;
        q.beginPath(); q.moveTo(x1, y1 - zz); q.lineTo(xm, ym - zz); q.stroke();
        const w = Math.atan2(y2 - y1, x2 - x1);
        const lx = x1 + (x2 - x1) * 0.86, ly = y1 + (y2 - y1) * 0.86;
        q.fillStyle = "#c79a62";
        q.beginPath(); q.ellipse(lx, ly - zz, Math.hypot(x2 - x1, y2 - y1) * 0.15, d.r * 2.6 * m, w, 0, TAU); q.fill();
        q.fillStyle = "rgba(90,50,20,0.35)";
        q.beginPath(); q.ellipse(lx, ly - zz, Math.hypot(x2 - x1, y2 - y1) * 0.1, d.r * 1.7 * m, w, 0, TAU); q.fill();
        q.strokeStyle = "rgba(255,240,210,0.35)";
        q.lineWidth = Math.max(1, d.r * 0.3 * m);
        q.beginPath(); q.moveTo(x1, y1 - zz - d.r * 0.3 * m); q.lineTo(xm, ym - zz - d.r * 0.3 * m); q.stroke();
      }
    } else {
      // Der Schatten eines hohen Dings: weich, nach rechts und nach vorn.
      const h = d.h || 1;
      const sx = SCH.x * h, sy = SCH.y * h;
      for (let i = 0; i < 3; i += 1) {
        const k = 1 + i * 0.12;
        q.fillStyle = `rgba(22,9,2,${0.17 - i * 0.04})`;
        if (d.form === 1) {
          q.beginPath();
          for (const [a, b2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            const lx = a * d.hw * k, ly = b2 * d.hh * k;
            const wx = d.x + lx * d.c - ly * d.s + sx * 0.6, wy = d.y + lx * d.s + ly * d.c + sy * 0.6;
            q.lineTo(kx(wx), ky(wy));
          }
          q.closePath();
          q.fill();
        } else if (d.form === 0) {
          const r = (d.art === "fahne" ? 0.2 : d.art === "teelicht" ? 0.48 : d.art === "tasse" ? 0.95 : d.r * 0.92) * k;
          q.beginPath();
          q.ellipse(kx(d.x + sx * 0.5), ky(d.y + sy * 0.5), r * m + Math.abs(sx) * 0.4 * m, r * KY * m, 0, 0, TAU);
          q.fill();
        }
      }
    }
    q.restore();
  }

  // Das Licht der Lampen über einer Kachel: dunkel, wo keine scheint, am
  // Tischrand dunkler, dazu ein warmer Schein.
  let tuch = null;
  function lichtMalen(q, k, kx, ky, wyTop) {
    const m = view.m, pw = view.pw, th = view.th;
    if (!tuch || tuch.width !== pw || tuch.height !== th) {
      tuch = document.createElement("canvas");
      tuch.width = pw;
      tuch.height = th;
    }
    const t = tuch.getContext("2d");
    t.globalCompositeOperation = "source-over";
    t.clearRect(0, 0, pw, th);
    const gr = t.createLinearGradient(0, 0, pw, 0);
    for (let i = 0; i <= 12; i += 1) {
      const px = (i / 12) * pw;
      const x = (px - view.x0) / m;
      gr.addColorStop(i / 12, `rgba(14,6,2,${clamp(0.56 + 0.3 * (x / 7) * (x / 7), 0, 0.9).toFixed(3)})`);
    }
    t.fillStyle = gr;
    t.fillRect(0, 0, pw, th);
    t.globalCompositeOperation = "destination-out";
    const yMid = (wyTop - th / 2) / (KY * m);
    const j0 = Math.round((yMid - 8) / LAMPE_ALLE);
    const R = 3 * LAMPE_S;
    const lampen = [];
    for (let j = j0 - 2; j <= j0 + 2; j += 1) {
      const ly = 8 + j * LAMPE_ALLE;
      if (Math.abs(ly - yMid) > R + TU) continue;
      lampen.push([lampeX(j), ly]);
      t.save();
      t.translate(kx(lampeX(j)), ky(ly));
      t.scale(1, KY);
      const rg = t.createRadialGradient(0, 0, 0, 0, 0, R * m);
      for (let i = 0; i <= 8; i += 1) {
        const r = (i / 8) * 3;
        rg.addColorStop(i / 8, `rgba(0,0,0,${(0.86 * Math.exp(-(r * r) / 2)).toFixed(3)})`);
      }
      t.fillStyle = rg;
      t.fillRect(-R * m, -R * m, 2 * R * m, 2 * R * m);
      t.restore();
    }
    q.drawImage(tuch, 0, 0);
    // Der warme Schein der Lampen.
    q.save();
    q.globalCompositeOperation = "lighter";
    for (const [lx, ly] of lampen) {
      q.save();
      q.translate(kx(lx), ky(ly));
      q.scale(1, KY);
      const rg = q.createRadialGradient(0, 0, 0, 0, 0, 1.8 * LAMPE_S * m);
      rg.addColorStop(0, "rgba(255,170,90,0.13)");
      rg.addColorStop(0.5, "rgba(255,140,60,0.05)");
      rg.addColorStop(1, "rgba(255,140,60,0)");
      q.fillStyle = rg;
      q.fillRect(-1.8 * LAMPE_S * m, -1.8 * LAMPE_S * m, 3.6 * LAMPE_S * m, 3.6 * LAMPE_S * m);
      q.restore();
    }
    q.restore();
  }

  // Eine Kachel: der Tisch von Welt-Höhe k·th bis (k+1)·th (Bildpunkte, längs).
  const kacheln = new Map();
  function kachel(k) {
    let b = kacheln.get(k);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = view.pw;
    b.height = view.th;
    kachelMalen(b.getContext("2d"), k);
    kacheln.set(k, b);
    return b;
  }

  function kachelMalen(q, k) {
    const m = view.m, th = view.th;
    const W = state.S.W;
    const wyTop = (k + 1) * th;
    const ky = (y, z = 0) => wyTop - y * KY * m - z * KZ * m;
    const kx = (x) => view.x0 + x * m;
    const yLo = (k * th) / (KY * m) - 3, yHi = ((k + 1) * th) / (KY * m) + 3;
    kern.weltBis(W, yHi + 10);
    // Der Boden, und was darauf liegt.
    wiederholt(q, bodenBild(), 0, view.pw, wyTop, 0, th);
    bodenDinge(q, k, kx, wyTop);
    // Die Tische.
    const T = W.tische;
    for (let i = 0; i < T.length; i += 1) {
      const y0 = T[i].y0, y1 = T[i + 1] ? T[i + 1].y0 : 1e9;
      if (y1 < yLo || y0 > yHi) continue;
      const r0 = ky(y1), r1 = ky(y0);
      wiederholt(q, holzBild(T[i].v), kx(-HALB), K.TB * m, wyTop, r0, r1);
    }
    // Neben dem Tisch: sein Schatten auf dem Boden, und seine Kanten.
    for (const s of [-1, 1]) {
      const ex = kx(s * HALB);
      const sg = q.createLinearGradient(ex, 0, ex + s * 2.5 * m, 0);
      sg.addColorStop(0, "rgba(0,0,0,0.6)");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      q.fillStyle = sg;
      q.fillRect(s > 0 ? ex : ex - 2.5 * m, 0, 2.5 * m, th);
    }
    // Lücken (mit Brett), Bänder von hinten nach vorn, flache Dinge, Schatten.
    const baender = [];
    for (let z = Math.floor(yLo / 4); z <= Math.floor(yHi / 4); z += 1) {
      for (const b of kern.zelle(W.zb, z * 4)) if (!baender.includes(b) && b.y1 > yLo && b.y0 < yHi) baender.push(b);
    }
    baender.filter((b) => b.art === "luecke").forEach((b) => {
      const ti = T.findIndex((t) => Math.abs(t.y0 - b.e1) < 1e-6);
      lueckeMalen(q, b, kx, ky, ti >= 0 ? T[ti].v : 0);
    });
    const stufen = baender.filter((b) => b.art !== "luecke").sort((a, b) => b.e0 - a.e0);
    for (const b of stufen) {
      const vor = W.baender[b.id - 1];
      const z0 = b.art === "buch" && b.i > 0 && vor ? vor.z : 0;
      bandMalen(q, b, kx, ky, z0);
    }
    const dinge = [];
    for (let z = Math.floor(yLo / 4); z <= Math.floor(yHi / 4); z += 1) {
      for (const d of kern.zelle(W.zd, z * 4)) if (!dinge.includes(d) && d.y1 > yLo && d.y0 < yHi) dinge.push(d);
    }
    dinge.sort((a, b) => b.y - a.y).forEach((d) => flachMalen(q, d, kx, ky));
    lichtMalen(q, k, kx, ky, wyTop);
    // Die Kanten des Tischs, im Licht.
    for (let i = 0; i < T.length; i += 1) {
      const y0 = T[i].y0, y1 = T[i + 1] ? T[i + 1].y0 : 1e9;
      if (y1 < yLo || y0 > yHi) continue;
      const r0 = Math.max(0, ky(y1)), r1 = Math.min(th, ky(y0));
      q.fillStyle = "rgba(255,232,200,0.22)";
      q.fillRect(kx(-HALB), r0, Math.max(1, 0.03 * m), r1 - r0);
      q.fillStyle = "rgba(0,0,0,0.4)";
      q.fillRect(kx(HALB) - Math.max(1, 0.03 * m), r0, Math.max(1, 0.03 * m), r1 - r0);
    }
  }

  // ---------------------------------------------------------------------------
  // Die hohen Dinge als Bilder: Tasse, Glas, Teelicht, Apfel, Kanne, Schale,
  // Bücherstapel. Jedes einmal je Lichtstufe gemalt; der Ankerpunkt ist die
  // Mitte seines Fusses.
  // ---------------------------------------------------------------------------
  const dingBilder = new Map();
  const LICHT_STUFEN = [0.5, 0.64, 0.78, 0.92];
  const lichtStufe = (l) => {
    let best = 0;
    LICHT_STUFEN.forEach((s, i) => { if (Math.abs(s - l) < Math.abs(LICHT_STUFEN[best] - l)) best = i; });
    return best;
  };

  // Ein stehender Zylinder in Bildpunkten: Mitte (cx, cy) am Fuss, Radius r
  // (Einheiten), von z0 bis z1; seite: Füllung der Wand, deckel: des Deckels.
  function zylinder(q, cx, cy, r, z0, z1, seite, deckel) {
    const m = view.m;
    const ex = r * m, ey = r * KY * m;
    const y0 = cy - z0 * KZ * m, y1 = cy - z1 * KZ * m;
    q.beginPath();
    q.moveTo(cx - ex, y1);
    q.lineTo(cx - ex, y0);
    q.ellipse(cx, y0, ex, ey, 0, Math.PI, 0, true);
    q.lineTo(cx + ex, y1);
    q.ellipse(cx, y1, ex, ey, 0, 0, Math.PI, true);
    q.closePath();
    q.fillStyle = seite;
    q.fill();
    if (deckel) {
      q.beginPath();
      q.ellipse(cx, y1, ex, ey, 0, 0, TAU);
      q.fillStyle = deckel;
      q.fill();
    }
  }

  // Ein waagrechter Verlauf über die Wand eines Zylinders: links im Licht.
  function wand(q, cx, r, c, k = 1) {
    const m = view.m;
    const lg = q.createLinearGradient(cx - r * m, 0, cx + r * m, 0);
    lg.addColorStop(0, rgb(c, 0.95 * k));
    lg.addColorStop(0.3, rgb(c, 1.08 * k));
    lg.addColorStop(0.75, rgb(c, 0.72 * k));
    lg.addColorStop(1, rgb(c, 0.5 * k));
    return lg;
  }

  function dingBild(d, licht) {
    const stufe = lichtStufe(licht);
    const k = LICHT_STUFEN[stufe] / 0.92;
    const eigen = d.art === "buch" || d.art === "kanne" || d.art === "schale";
    const key = eigen ? `${d.id}:${stufe}` : `${d.art}:${d.id % 3}:${stufe}`;
    let e = dingBilder.get(key);
    if (e) return e;
    const m = view.m;
    const a = { qx: d.x1 - d.x, qy: d.y1 - d.y };
    const hoch = (d.h || 1) + 0.6;
    const w = Math.ceil((2 * a.qx + 1.6) * m), h = Math.ceil(((2 * a.qy + 0.8) * KY + hoch * KZ) * m);
    const ax = Math.round(w / 2), ay = Math.round(h - (a.qy + 0.4) * KY * m);
    const b = document.createElement("canvas");
    b.width = w;
    b.height = h;
    const q = b.getContext("2d");
    const rnd = zufallVon(d.id * 313 + 11);
    malDing(q, d, ax, ay, k, rnd);
    e = { b, ax, ay, y1: d.y1 };
    dingBilder.set(key, e);
    return e;
  }

  function malDing(q, d, ax, ay, k, rnd) {
    const m = view.m;
    const P = (x, y, z = 0) => [ax + x * m, ay - y * KY * m - z * KZ * m];
    if (d.art === "tasse") {
      // Untertasse, Tasse mit Henkel, Kaffee mit Crema.
      const farbe = [[214, 66, 52], [44, 92, 150], [230, 226, 214]][d.id % 3];
      const weiss = [246, 242, 232];
      zylinder(q, ax, ay, 1.0, 0, 0.07, rgb(weiss, 0.72 * k), rgb(weiss, 0.98 * k));
      q.strokeStyle = rgb([180, 170, 150], k, 0.6);
      q.lineWidth = Math.max(1, 0.04 * m);
      q.beginPath(); q.ellipse(ax, ay - 0.07 * KZ * m, 0.62 * m, 0.62 * KY * m, 0, 0, TAU); q.stroke();
      q.fillStyle = "rgba(30,15,5,0.18)";
      q.beginPath(); q.ellipse(ax + 0.12 * m, ay - 0.07 * KZ * m + 0.04 * m, 0.56 * m, 0.56 * KY * m, 0, 0, TAU); q.fill();
      // Henkel rechts.
      q.strokeStyle = rgb(farbe === undefined ? weiss : weiss, 0.8 * k);
      q.lineWidth = 0.13 * m;
      q.beginPath(); q.ellipse(ax + 0.62 * m, ay - 0.5 * KZ * m, 0.24 * m, 0.24 * m, 0, -1.3, 1.3); q.stroke();
      zylinder(q, ax, ay, 0.52, 0.07, 0.86, wand(q, ax, 0.52, weiss, k), null);
      // Ein Band in Farbe.
      q.save();
      q.beginPath();
      q.rect(ax - 0.53 * m, ay - 0.62 * KZ * m - 0.52 * KY * m, 1.06 * m, 0.12 * KZ * m + 1.04 * KY * m);
      q.clip();
      zylinder(q, ax, ay, 0.525, 0.5, 0.62, wand(q, ax, 0.525, farbe, k), null);
      q.restore();
      q.fillStyle = rgb(weiss, 0.95 * k);
      q.beginPath(); q.ellipse(ax, ay - 0.86 * KZ * m, 0.52 * m, 0.52 * KY * m, 0, 0, TAU); q.fill();
      q.fillStyle = rgb([92, 52, 26], k);
      q.beginPath(); q.ellipse(ax, ay - 0.86 * KZ * m, 0.44 * m, 0.44 * KY * m, 0, 0, TAU); q.fill();
      q.fillStyle = rgb([196, 140, 82], k, 0.55);
      q.beginPath(); q.ellipse(ax - 0.06 * m, ay - 0.86 * KZ * m - 0.03 * m, 0.3 * m, 0.27 * KY * m, 0, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,255,255,0.45)";
      q.beginPath(); q.ellipse(ax - 0.33 * m, ay - 0.5 * KZ * m, 0.05 * m, 0.24 * KZ * m, 0, 0, TAU); q.fill();
    } else if (d.art === "glas") {
      q.fillStyle = "rgba(120,170,190,0.12)";
      q.beginPath(); q.ellipse(ax + 0.2 * m, ay + 0.05 * m, 0.6 * m, 0.5 * KY * m, 0, 0, TAU); q.fill();
      zylinder(q, ax, ay, 0.45, 0, 0.75, `rgba(150,195,215,${0.32 * k})`, `rgba(190,225,240,${0.4 * k})`);
      zylinder(q, ax, ay, 0.47, 0.75, 1.2, `rgba(210,230,240,${0.16 * k})`, null);
      q.strokeStyle = `rgba(240,250,255,${0.55 * k})`;
      q.lineWidth = Math.max(1, 0.04 * m);
      q.beginPath(); q.ellipse(ax, ay - 1.2 * KZ * m, 0.47 * m, 0.47 * KY * m, 0, 0, TAU); q.stroke();
      q.fillStyle = "rgba(255,255,255,0.5)";
      q.fillRect(ax - 0.32 * m, ay - 1.1 * KZ * m, Math.max(1, 0.06 * m), 0.85 * KZ * m);
      q.fillRect(ax + 0.22 * m, ay - 0.9 * KZ * m, Math.max(1, 0.03 * m), 0.5 * KZ * m);
    } else if (d.art === "teelicht") {
      const alu = [205, 205, 210];
      zylinder(q, ax, ay, 0.46, 0, 0.26, wand(q, ax, 0.46, alu, k * 1.05), rgb(alu, 0.8 * k));
      q.fillStyle = rgb([250, 244, 230], k);
      q.beginPath(); q.ellipse(ax, ay - 0.24 * KZ * m, 0.4 * m, 0.4 * KY * m, 0, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,220,150,0.35)";
      q.beginPath(); q.ellipse(ax, ay - 0.24 * KZ * m, 0.18 * m, 0.18 * KY * m, 0, 0, TAU); q.fill();
      q.fillStyle = "#2a1a10";
      q.fillRect(ax - Math.max(1, 0.02 * m), ay - 0.36 * KZ * m, Math.max(2, 0.04 * m), 0.14 * KZ * m);
    } else if (d.art === "apfel") {
      const c = [[200, 40, 36], [120, 170, 60], [222, 140, 40]][d.id % 3];
      const [cx, cy] = P(0, 0, 0.45);
      const rg = q.createRadialGradient(cx - 0.2 * m, cy - 0.2 * m, 0.05 * m, cx, cy, 0.55 * m);
      rg.addColorStop(0, rgb(c, 1.35 * k));
      rg.addColorStop(0.6, rgb(c, 0.95 * k));
      rg.addColorStop(1, rgb(c, 0.55 * k));
      q.fillStyle = rg;
      q.beginPath(); q.arc(cx, cy, 0.5 * m, 0, TAU); q.fill();
      q.strokeStyle = "#4a2a10";
      q.lineWidth = Math.max(1, 0.05 * m);
      q.beginPath(); q.moveTo(cx, cy - 0.38 * m); q.lineTo(cx + 0.05 * m, cy - 0.62 * m); q.stroke();
      q.fillStyle = "#4f7a2a";
      q.beginPath(); q.ellipse(cx + 0.18 * m, cy - 0.56 * m, 0.16 * m, 0.07 * m, -0.5, 0, TAU); q.fill();
    } else if (d.art === "kanne") {
      // Eine Teekanne: Bauch, Deckel mit Knauf, Tülle links, Henkel rechts.
      const c = [[238, 234, 224], [96, 60, 40], [70, 110, 92]][d.id % 3];
      const [cx, cy] = P(0, 0, 0.62);
      q.strokeStyle = rgb(c, 0.75 * k);
      q.lineWidth = 0.16 * m;
      q.lineCap = "round";
      q.beginPath(); q.ellipse(cx + 0.95 * m, cy - 0.05 * m, 0.32 * m, 0.4 * m, 0, -1.4, 1.4); q.stroke();
      q.fillStyle = rgb(c, 0.8 * k);
      q.beginPath();
      q.moveTo(cx - 0.7 * m, cy + 0.05 * m);
      q.quadraticCurveTo(cx - 1.25 * m, cy - 0.05 * m, cx - 1.35 * m, cy - 0.55 * m);
      q.lineTo(cx - 1.2 * m, cy - 0.6 * m);
      q.quadraticCurveTo(cx - 1.05 * m, cy - 0.25 * m, cx - 0.6 * m, cy - 0.2 * m);
      q.closePath();
      q.fill();
      const rg = q.createRadialGradient(cx - 0.3 * m, cy - 0.35 * m, 0.1 * m, cx, cy, 0.95 * m);
      rg.addColorStop(0, rgb(c, 1.18 * k));
      rg.addColorStop(0.55, rgb(c, 0.95 * k));
      rg.addColorStop(1, rgb(c, 0.55 * k));
      q.fillStyle = rg;
      q.beginPath(); q.ellipse(cx, cy, 0.9 * m, 0.78 * m, 0, 0, TAU); q.fill();
      if (d.id % 3 === 0) {
        q.strokeStyle = rgb([50, 90, 160], k, 0.7);
        q.lineWidth = Math.max(1, 0.05 * m);
        for (let i = -2; i <= 2; i += 1) {
          q.beginPath(); q.arc(cx + i * 0.3 * m, cy + 0.12 * m, 0.1 * m, 0, TAU); q.stroke();
        }
      }
      zylinder(q, cx, cy - 0.5 * m, 0.42, 0, 0.12, rgb(c, 0.8 * k), rgb(c, 1.05 * k));
      q.fillStyle = rgb(c, 0.9 * k);
      q.beginPath(); q.arc(cx, cy - 0.5 * m - 0.22 * KZ * m, 0.1 * m, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,255,255,0.35)";
      q.beginPath(); q.ellipse(cx - 0.45 * m, cy - 0.25 * m, 0.12 * m, 0.25 * m, 0.4, 0, TAU); q.fill();
    } else if (d.art === "schale") {
      const c = [[150, 90, 50], [220, 214, 200], [70, 100, 130]][d.id % 3];
      zylinder(q, ax, ay, 1.08, 0.05, 0.55, wand(q, ax, 1.08, c, k), rgb(c, 0.6 * k));
      q.fillStyle = rgb(c, 0.45 * k);
      q.beginPath(); q.ellipse(ax, ay - 0.55 * KZ * m, 0.95 * m, 0.95 * KY * m, 0, 0, TAU); q.fill();
      // Clementinen oder Nüsse.
      const frucht = rnd() < 0.5;
      for (let i = 0; i < (frucht ? 5 : 11); i += 1) {
        const w = rnd() * TAU, r = rnd() * 0.55;
        const [fx, fy] = P(Math.cos(w) * r, Math.sin(w) * r, 0.6);
        q.fillStyle = frucht ? rgb([236, 128, 30], k * (0.8 + rnd() * 0.3)) : rgb([150, 100, 55], k * (0.8 + rnd() * 0.3));
        q.beginPath(); q.arc(fx, fy, (frucht ? 0.3 : 0.15) * m, 0, TAU); q.fill();
        q.fillStyle = "rgba(255,255,255,0.25)";
        q.beginPath(); q.arc(fx - 0.06 * m, fy - 0.06 * m, (frucht ? 0.09 : 0.05) * m, 0, TAU); q.fill();
      }
    } else if (d.art === "buch") {
      // Ein Stapel: zwei bis vier Bücher, jedes ein wenig verdreht.
      const n = d.h < 0.5 ? 2 : d.h < 0.8 ? 3 : 4;
      let z = 0;
      for (let i = 0; i < n; i += 1) {
        const dick = d.h / n;
        const dw = 1 - rnd() * 0.12, dh = 1 - rnd() * 0.12;
        const t = (rnd() - 0.5) * 0.12;
        const c = d.c - t * d.s, s = d.s + t * d.c;
        const farbe = hex(BUCH_FARBEN[Math.floor(rnd() * BUCH_FARBEN.length)]);
        quader(q, ax, ay, 0, 0, d.hw * dw, d.hh * dh, c, s, z, z + dick, farbe, k, rnd() < 0.5);
        z += dick;
      }
    }
  }

  // Ein flacher Quader (ein Buch): Mitte (x, y), halbe Breite hw, halbe Tiefe
  // hh, gedreht (c, s), von z0 bis z1. Sichtbar: Deckel und die Seiten zum
  // Betrachter – Rücken farbig, sonst Seiten.
  function quader(q, ax, ay, x, y, hw, hh, c, s, z0, z1, farbe, k, ruecken) {
    const m = view.m;
    const P = (lx, ly, z) => {
      const wx = x + lx * c - ly * s, wy = y + lx * s + ly * c;
      return [ax + wx * m, ay - wy * KY * m - z * KZ * m];
    };
    const ecken = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    // Seiten: Normale (in der Welt) jeder Kante.
    for (let i = 0; i < 4; i += 1) {
      const [x1, y1] = ecken[i], [x2, y2] = ecken[(i + 1) % 4];
      const nlx = y2 - y1, nly = -(x2 - x1);
      const nl = Math.hypot(nlx, nly);
      const ny = (nlx * s + nly * c) / nl;
      if (-ny * KZ <= 0.02) continue;
      const nx = (nlx * c - nly * s) / nl;
      const hell = 0.62 + 0.25 * Math.max(0, -nx * 0.4 - ny * 0.3);
      q.beginPath();
      [P(x1, y1, z0), P(x2, y2, z0), P(x2, y2, z1), P(x1, y1, z1)].forEach(([px, py], j) => (j ? q.lineTo(px, py) : q.moveTo(px, py)));
      q.closePath();
      const lang = Math.hypot(x2 - x1, y2 - y1) > Math.min(hw, hh) * 2.5;
      if (ruecken && lang) {
        q.fillStyle = rgb(farbe, hell * k);
        q.fill();
      } else {
        q.fillStyle = rgb([234, 222, 196], hell * k);
        q.fill();
        q.fillStyle = rgb(farbe, 0.8 * k);
        const [ax1, ay1] = P(x1, y1, z1), [ax2, ay2] = P(x2, y2, z1);
        q.beginPath();
        q.moveTo(ax1, ay1); q.lineTo(ax2, ay2); q.lineTo(ax2, ay2 + Math.max(1, 0.035 * m)); q.lineTo(ax1, ay1 + Math.max(1, 0.035 * m));
        q.fill();
      }
    }
    q.beginPath();
    ecken.map(([lx, ly]) => P(lx, ly, z1)).forEach(([px, py], j) => (j ? q.lineTo(px, py) : q.moveTo(px, py)));
    q.closePath();
    q.fillStyle = rgb(farbe, 1.0 * k);
    q.fill();
    q.strokeStyle = rgb([255, 236, 200], k, 0.18);
    q.lineWidth = Math.max(1, 0.03 * m);
    q.beginPath();
    ecken.map(([lx, ly]) => P(lx * 0.82, ly * 0.8, z1)).forEach(([px, py], j) => (j ? q.lineTo(px, py) : q.moveTo(px, py)));
    q.closePath();
    q.stroke();
  }

  // ---------------------------------------------------------------------------
  // Die Steine: Elfenbein mit schwarzen Augen, aus Flächen gerechnet – stehend,
  // fallend, liegend. Die Augen sind auf der Rückseite: Man sieht sie im
  // Stehen (die Kette führt vom Betrachter weg) und wenn er liegt.
  // ---------------------------------------------------------------------------
  const LICHT = (() => { const v = [-0.4, 0.15, 0.9]; const l = Math.hypot(...v); return v.map((c) => c / l); })();
  const AUGEN_ORTE = [
    [], [[0.5, 0.5]], [[0.27, 0.27], [0.73, 0.73]], [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
    [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    [[0.27, 0.22], [0.73, 0.22], [0.27, 0.5], [0.73, 0.5], [0.27, 0.78], [0.73, 0.78]],
  ];
  const eckenPuffer = new Float64Array(8 * 3);
  const bildPuffer = new Float64Array(8 * 2);
  const FLAECHEN = [
    // Ecken (Index: seite*4 + vorn*2 + oben), Normale in (f, e, oben) vor der Drehung
    { e: [0, 4, 5, 1], art: "hinten" },
    { e: [2, 3, 7, 6], art: "vorn" },
    { e: [1, 5, 7, 3], art: "oben" },
    { e: [0, 1, 3, 2], art: "links" },
    { e: [4, 6, 7, 5], art: "rechts" },
  ];

  // Wie weit Stein i gekippt ist (0 stehend, RUHE liegend auf dem nächsten,
  // π/2 flach), aus der Front des Kerns.
  function kippen(S, i, tiefe = 0) {
    const st = S.st;
    const x = st[i];
    if (S.fs < x.s || i > S.fi) return 0;
    const nx = st[i + 1];
    const hoch = x.r ? K.RAMPE_H : K.ST_H;
    if (nx && !nx.f && i < S.fi) {
      if (S.fs > nx.s + 4 * K.A0 || tiefe > 6) return RUHE;
      const lean = Math.asin(clamp((nx.a - K.ST_T) / hoch, 0.05, 0.97));
      const tn = kippen(S, i + 1, tiefe + 1);
      return lean + (RUHE - lean) * clamp(tn / RUHE, 0, 1);
    }
    if (nx && !nx.f) {
      const p = clamp((S.fs - x.s) / Math.max(0.05, nx.s - x.s), 0, 1);
      const lean = Math.asin(clamp((nx.a - K.ST_T) / hoch, 0.05, 0.97));
      return lean * p * p;
    }
    // Der letzte: Er fällt ins Leere, flach – nach dem Ende weiter in der Zeit.
    const reich = x.r ? K.RAMPE_FALL : K.REICH;
    let p = clamp((S.fs - x.s) / reich, 0, 1) * 0.6;
    if (state.endet && S.aus && S.halt && (S.halt === x || S.halt === nx)) p = Math.max(p, clamp(0.6 + (state.zeit - state.endet) * 2.2, 0, 1));
    return (Math.PI / 2) * p * p;
  }

  // Ein Stein bei (x, y, z), Blickrichtung (dx, dy), gekippt um th; farbe
  // (RGB), licht 0 … 1, alpha; augen: [oben, unten] oder null.
  function steinMalen(x, y, z, dx, dy, th, H, farbe, licht, alpha, augen, rand = null) {
    const m = view.m;
    const W2 = K.ST_W / 2, T2 = K.ST_T / 2;
    const ct = Math.cos(th), sn = Math.sin(th);
    const ex = dy, ey = -dx;
    for (let i = 0; i < 8; i += 1) {
      const sd = i & 4 ? W2 : -W2;
      const fw = i & 2 ? T2 : -T2;
      const h = i & 1 ? H : 0;
      const f0 = fw - T2;
      const fr = f0 * ct + h * sn + T2;
      const hr = -f0 * sn + h * ct;
      const wx = x + ex * sd + dx * fr, wy = y + ey * sd + dy * fr, wz = z + hr;
      eckenPuffer[i * 3] = wx; eckenPuffer[i * 3 + 1] = wy; eckenPuffer[i * 3 + 2] = wz;
      bildPuffer[i * 2] = X(wx);
      bildPuffer[i * 2 + 1] = Y(wy, wz);
    }
    g.globalAlpha = alpha;
    let hinten = null;
    for (const F of FLAECHEN) {
      let nx, ny, nz;
      if (F.art === "hinten") { nx = -dx * ct; ny = -dy * ct; nz = sn; }
      else if (F.art === "vorn") { nx = dx * ct; ny = dy * ct; nz = -sn; }
      else if (F.art === "oben") { nx = dx * sn; ny = dy * sn; nz = ct; }
      else if (F.art === "links") { nx = -ex; ny = -ey; nz = 0; }
      else { nx = ex; ny = ey; nz = 0; }
      if (nz * KY - ny * KZ <= 1e-4) continue;
      const hell = (0.84 + 0.26 * Math.max(0, nx * LICHT[0] + ny * LICHT[1] + nz * LICHT[2]) + 0.08 * Math.max(0, -ny)) * (0.42 + 0.62 * licht);
      g.beginPath();
      for (let j = 0; j < 4; j += 1) {
        const c = F.e[j];
        if (j) g.lineTo(bildPuffer[c * 2], bildPuffer[c * 2 + 1]); else g.moveTo(bildPuffer[c * 2], bildPuffer[c * 2 + 1]);
      }
      g.closePath();
      g.fillStyle = rgb(farbe, hell);
      g.fill();
      if (rand) { g.strokeStyle = rand; g.lineWidth = Math.max(1, 0.025 * m); g.stroke(); }
      if (F.art === "hinten") hinten = hell;
    }
    // Die Augen auf der Rückseite, und der Strich dazwischen.
    if (hinten !== null && augen && m > 9) {
      const p = (u, v) => {
        // u quer (0 links … 1 rechts von hinten gesehen), v hinauf
        const a = 0, b = 4, c = 1;
        return [
          bildPuffer[a * 2] + (bildPuffer[b * 2] - bildPuffer[a * 2]) * u + (bildPuffer[c * 2] - bildPuffer[a * 2]) * v,
          bildPuffer[a * 2 + 1] + (bildPuffer[b * 2 + 1] - bildPuffer[a * 2 + 1]) * u + (bildPuffer[c * 2 + 1] - bildPuffer[a * 2 + 1]) * v,
        ];
      };
      const flaeche = Math.abs((bildPuffer[8] - bildPuffer[0]) * (bildPuffer[3] - bildPuffer[1]) - (bildPuffer[9] - bildPuffer[1]) * (bildPuffer[2] - bildPuffer[0]));
      const r = Math.max(0.7, Math.sqrt(flaeche / (K.ST_W * H)) * 0.065);
      g.fillStyle = H > K.ST_H ? rgb([240, 226, 196], hinten) : AUGEN;
      g.beginPath();
      [0, 1].forEach((halb) => {
        for (const [u, v] of AUGEN_ORTE[augen[halb]]) {
          const [px, py] = p(0.1 + u * 0.8, (halb ? 0.53 : 0.03) + v * 0.44);
          g.moveTo(px + r, py);
          g.arc(px, py, r, 0, TAU);
        }
      });
      g.fill();
      const [l1, l2] = p(0.1, 0.5), [r1, r2] = p(0.9, 0.5);
      g.strokeStyle = H > K.ST_H ? "rgba(240,226,196,0.6)" : "rgba(60,50,40,0.55)";
      g.lineWidth = Math.max(0.8, r * 0.6);
      g.beginPath(); g.moveTo(l1, l2); g.lineTo(r1, r2); g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Der Schatten eines Steins auf dem Tisch: die Hülle von Fuss und Kopf,
  // längs des Lichts auf den Boden gelegt.
  const hullePuffer = [];
  function steinSchatten(x, y, z, dx, dy, th, H) {
    const W2 = K.ST_W / 2 + 0.02, T2 = K.ST_T / 2;
    const ct = Math.cos(th), sn = Math.sin(th);
    const ex = dy, ey = -dx;
    hullePuffer.length = 0;
    for (let i = 0; i < 8; i += 1) {
      const sd = i & 4 ? W2 : -W2;
      const fw = i & 2 ? T2 : -T2;
      const h = i & 1 ? H : 0;
      const f0 = fw - T2;
      const fr = f0 * ct + h * sn + T2;
      const hr = -f0 * sn + h * ct;
      hullePuffer.push([x + ex * sd + dx * fr + SCH.x * hr, y + ey * sd + dy * fr + SCH.y * hr]);
    }
    const P = hullePuffer.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const unten = [], oben = [];
    for (const p of P) { while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], p) <= 0) unten.pop(); unten.push(p); }
    for (let i = P.length - 1; i >= 0; i -= 1) { const p = P[i]; while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], p) <= 0) oben.pop(); oben.push(p); }
    const h = unten.slice(0, -1).concat(oben.slice(0, -1));
    g.beginPath();
    h.forEach(([px, py], i) => (i ? g.lineTo(X(px), Y(py, z)) : g.moveTo(X(px), Y(py, z))));
    g.closePath();
    g.fill();
  }

  const augenVon = (i) => [(i * 5 + 3) % 7, (i * 3 + 1) % 7];

  // Ein Leuchten (Flamme, Stift): einmal gemalt, mit "lighter" aufgelegt.
  function glutBild(r, farbe) {
    const px = Math.max(4, Math.round(r * view.m));
    return bild(`glut:${r}:${farbe}`, px * 2, px * 2, (q, w, h) => {
      const rg = q.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, `rgba(${farbe},0.55)`);
      rg.addColorStop(0.25, `rgba(${farbe},0.22)`);
      rg.addColorStop(0.6, `rgba(${farbe},0.06)`);
      rg.addColorStop(1, `rgba(${farbe},0)`);
      q.fillStyle = rg;
      q.fillRect(0, 0, w, h);
    });
  }

  function dampfBild() {
    const px = Math.max(4, Math.round(0.5 * view.m));
    return bild("dampf", px * 2, px * 2, (q, w, h) => {
      const rg = q.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, "rgba(255,248,236,0.22)");
      rg.addColorStop(1, "rgba(255,248,236,0)");
      q.fillStyle = rg;
      q.fillRect(0, 0, w, h);
    });
  }

  // Oben und unten am Bild ein Hauch Dunkel – vorgemalt, als Streifen.
  function randBild(oben) {
    const h = Math.max(8, Math.round(2.2 * view.m));
    return bild(`rand${oben}`, 4, h, (q, w, hh) => {
      const lg = q.createLinearGradient(0, 0, 0, hh);
      lg.addColorStop(oben ? 0 : 1, "rgba(10,4,2,0.55)");
      lg.addColorStop(oben ? 1 : 0, "rgba(10,4,2,0)");
      q.fillStyle = lg;
      q.fillRect(0, 0, w, hh);
    });
  }

  // Die Flamme eines Teelichts: flackert, und ihr Schein liegt auf dem Tisch.
  function flammeMalen(d) {
    const m = view.m;
    const t = state.zeit;
    const fl = ruhig() ? 1 : 0.85 + 0.15 * Math.sin(t * 13 + d.id) * Math.sin(t * 7.3 + d.id * 2);
    const x = X(d.x), y = Y(d.y, 0.36);
    const gl = glutBild(2.6, "255,170,80");
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.75 * fl;
    g.drawImage(gl, Math.round(x - gl.width / 2), Math.round(y - gl.height / 2));
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const h = 0.42 * m * fl, w = 0.09 * m;
    const neig = ruhig() ? 0 : Math.sin(t * 5 + d.id) * 0.04 * m;
    g.fillStyle = "rgba(255,150,40,0.85)";
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w, y - h * 0.6, x + neig, y - h);
    g.quadraticCurveTo(x + w, y - h * 0.6, x + w, y);
    g.quadraticCurveTo(x, y + w * 0.8, x - w, y);
    g.fill();
    g.fillStyle = "rgba(255,246,210,0.95)";
    g.beginPath();
    g.ellipse(x, y - h * 0.3, w * 0.5, h * 0.3, 0, 0, TAU);
    g.fill();
  }

  // Ein Fähnchen auf einem Korken – rot mit weissem Kreuz. Wer es holt,
  // stösst es um.
  function fahneMalen(d, licht) {
    const m = view.m;
    const seit = state.fahnenBild[d.id];
    const geholt = state.S.geholt[d.id] !== undefined;
    const kipp = geholt ? clamp(((seit !== undefined ? state.zeit - seit : 9)) / 0.45, 0, 1) : 0;
    const w = (Math.PI / 2) * 0.92 * kipp * kipp;
    const x = X(d.x), y = Y(d.y);
    // Der Bereich, in dem ein Stein es holt.
    if (!geholt) {
      g.strokeStyle = "rgba(255,226,160,0.32)";
      g.lineWidth = Math.max(1, 0.035 * m);
      g.setLineDash([Math.max(2, 0.12 * m), Math.max(2, 0.12 * m)]);
      g.beginPath();
      g.ellipse(x, y, K.BONUS_R * m, K.BONUS_R * KY * m, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    const kork = [176, 128, 80];
    zylinder(g, x, y, 0.17, 0, 0.3, rgb(kork, 0.8 * licht), rgb(kork, 1.0 * licht));
    // Stab und Fahne, um den Fuss gekippt (nach rechts).
    const top = Y(d.y, 0.3);
    const lx = Math.sin(w), lz = Math.cos(w);
    const P = (u, h) => [x + (lx * h + Math.cos(w) * u) * m, top - (lz * h - Math.sin(w) * u) * KZ * m];
    const [sx, sy] = P(0, 1.1);
    g.strokeStyle = rgb([226, 200, 150], licht);
    g.lineWidth = Math.max(1, 0.035 * m);
    g.beginPath(); g.moveTo(x, top); g.lineTo(sx, sy); g.stroke();
    const flatter = ruhig() || geholt ? 0 : Math.sin(state.zeit * 6 + d.id) * 0.05;
    const ecken = [P(0, 1.08), P(0.55, 1.08 + flatter), P(0.55, 0.72 + flatter), P(0, 0.72)];
    g.fillStyle = rgb([214, 40, 40], licht);
    g.beginPath();
    ecken.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.closePath();
    g.fill();
    if (!geholt || kipp < 1) {
      const [cx, cy] = P(0.275, 0.9 + flatter / 2);
      const a = 0.07 * m, b = 0.022 * m;
      g.fillStyle = rgb([255, 255, 255], licht);
      g.fillRect(cx - a, cy - b, 2 * a, 2 * b);
      g.fillRect(cx - b, cy - a, 2 * b, 2 * a);
    }
  }

  // Die Murmel, die die Kette anstösst.
  function murmelMalen() {
    const m = view.m;
    const p = state.murmel;
    const yy = -2.4 + (2.4 - 0.42) * p * (2 - p);
    const x = X(0), y = Y(yy, 0.3);
    g.fillStyle = "rgba(20,8,2,0.35)";
    g.beginPath(); g.ellipse(x + 0.15 * m, Y(yy) + 0.02 * m, 0.33 * m, 0.26 * KY * m, 0, 0, TAU); g.fill();
    const rg = g.createRadialGradient(x - 0.1 * m, y - 0.1 * m, 0.02 * m, x, y, 0.3 * m);
    rg.addColorStop(0, "rgba(230,245,255,0.95)");
    rg.addColorStop(0.4, "rgba(70,140,190,0.9)");
    rg.addColorStop(1, "rgba(20,50,90,0.95)");
    g.fillStyle = rg;
    g.beginPath(); g.arc(x, y, 0.3 * m, 0, TAU); g.fill();
    g.strokeStyle = "rgba(240,160,60,0.8)";
    g.lineWidth = Math.max(1, 0.05 * m);
    const dreh = yy * 3;
    g.beginPath(); g.arc(x, y, 0.17 * m, dreh, dreh + 2.2); g.stroke();
  }

  // Was im Bild steht, von hinten nach vorn: Steine, Dinge, Fähnchen.
  const liste = [];
  function zeichneWelt(S) {
    const y0 = S.cam - (view.ph - view.yb) / (KY * view.m) - 2;
    const y1 = S.cam + K.SICHT + 4;
    liste.length = 0;
    // Die Dinge.
    for (let k = Math.floor((y0 - 2) / 4); k <= Math.floor(y1 / 4); k += 1) {
      for (const d of kern.zelle(S.W.zd, k * 4)) {
        if (d.y < k * 4 || d.y >= k * 4 + 4 || d.y < y0 - 2 || d.y > y1) continue;
        if (d.art === "fleck" || d.art === "teller" || d.art === "stift" || d.art === "loeffel") continue;
        liste.push({ y: d.y, d });
      }
    }
    // Die Steine im Bild.
    const st = S.st;
    for (let i = 0; i < st.length; i += 1) {
      const s = st[i];
      if (s.y < y0 - 2 || s.y > y1) continue;
      liste.push({ y: s.y, s, i });
    }
    liste.sort((a, b) => b.y - a.y);
    // Erst die Schatten der Steine.
    g.fillStyle = "rgba(24,10,3,0.3)";
    for (const e of liste) {
      if (!e.s || e.s.z === null) continue;
      const s = e.s;
      const th = kippen(S, e.i);
      steinSchatten(s.x, s.y, s.z, s.dx, s.dy, th, s.r ? K.RAMPE_H : K.ST_H);
    }
    const fallend = new Map(state.fallend.map((f) => [f.st, f]));
    const wackel = (s) => (s.f && !ruhig() ? Math.sin(state.zeit * 9 + s.i) * 0.08 : 0);
    for (const e of liste) {
      if (e.d) {
        const d = e.d;
        const licht = lichtBei(d.x, d.y);
        if (d.art === "fahne") { fahneMalen(d, licht); continue; }
        const b = dingBild(d, licht);
        g.drawImage(b.b, Math.round(X(d.x) - b.ax), Math.round(Y(d.y) - b.ay));
        if (d.art === "teelicht") flammeMalen(d);
        continue;
      }
      const s = e.s;
      const licht = lichtBei(s.x, s.y);
      const H = s.r ? K.RAMPE_H : K.ST_H;
      let z = s.z, alpha = 1;
      if (z === null) {
        // In die Lücke gefallen: Er sinkt und verschwindet im Dunkel.
        const f = fallend.get(s);
        const t = f ? state.zeit - f.t0 : 9;
        z = -t * t * 6;
        alpha = clamp(1 - t * 1.6, 0, 1);
        if (alpha <= 0) continue;
      }
      const th = s.f ? wackel(s) : kippen(S, e.i);
      const farbe = s.f ? ROT_STEIN : s.r ? RAMPE_HOLZ : ELFENBEIN;
      steinMalen(s.x, s.y, z, s.dx, s.dy, th, H, farbe, licht, alpha, augenVon(e.i), s.f ? "rgba(140,30,20,0.6)" : null);
    }
  }

  // Der Stift: ein warmer Ring, der Schatten des nächsten Steins davor.
  function zeichneStift(S) {
    const m = view.m;
    const ende = state.phase === "ende" || (state.endet && S.aus);
    if (ende) return;
    const kopf = S.st[S.st.length - 1];
    const v = state.vorschau;
    const licht = lichtBei(S.px, S.py);
    if (v && !v.umbau) {
      const farbe = v.f ? [235, 90, 70] : v.r ? RAMPE_HOLZ : ELFENBEIN;
      const z = kern.flaeche(S.W, v.x, v.y) ?? 0;
      steinMalen(v.x, v.y, z, v.ux, v.uy, 0, v.r ? K.RAMPE_H : K.ST_H, farbe, licht, v.f ? 0.62 : 0.34, null);
      if (v.f) zeichneWarnung(v.x, v.y, z, v.f, v.ding);
    } else if (v && v.umbau && !v.f) {
      // Der letzte Stein wird gleich zum Rampenstein.
      steinMalen(kopf.x, kopf.y, kopf.z || 0, kopf.dx, kopf.dy, 0, K.RAMPE_H, RAMPE_HOLZ, licht, 0.4, null);
    }
    // Der Ring: warm, solange er läuft; rot und pulsierend, solange er
    // blockiert steht; bernsteinfarben, wenn er die Kette zurückläuft.
    const z = kern.flaeche(S.W, S.px, S.py) ?? 0;
    const x = X(S.px), y = Y(S.py, z);
    const l = lenkungImBild(S);
    const da = zeiger.da || state.autopilot || l.wie !== "steht";
    const blockiert = Boolean(S.block);
    const puls = blockiert && !ruhig() ? 0.5 + 0.5 * Math.sin(state.zeit * 10) : 1;
    const farbe = blockiert ? "255,120,96" : l.wie === "zurueck" ? "255,196,110" : "255,240,205";
    const gl = glutBild(0.9, blockiert ? "255,120,96" : l.wie === "zurueck" ? "255,200,120" : "255,228,170");
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = (da ? 0.8 : 0.5) * (blockiert ? 0.55 + 0.45 * puls : 1);
    g.drawImage(gl, Math.round(x - gl.width / 2), Math.round(y - gl.height / 2));
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    const r = 0.32 * (blockiert ? 1 + 0.18 * puls : 1);
    g.strokeStyle = `rgba(${farbe},${da ? 0.95 : 0.65})`;
    g.lineWidth = Math.max(1.5, (blockiert ? 0.08 : 0.06) * m);
    g.beginPath();
    g.ellipse(x, y, r * m, r * KY * m, 0, 0, TAU);
    g.stroke();
    g.fillStyle = `rgba(${farbe},0.9)`;
    g.beginPath();
    g.arc(x, y, Math.max(1.5, 0.06 * m), 0, TAU);
    g.fill();
    // Wohin er läuft: ein Pfeil vor dem Ring, auf dem Tisch.
    if (l.wie !== "steht" && !blockiert && (l.hx || l.hy)) {
      const ax = l.hx * m, ay = -l.hy * KY * m;
      const al = Math.hypot(ax, ay) || 1;
      const ux = ax / al, uy = ay / al;
      const r0 = 0.42 * m, r1 = 0.95 * m, sp = 0.2 * m;
      const sx = x + ux * r1, sy = y + uy * r1;
      g.strokeStyle = `rgba(${farbe},0.85)`;
      g.lineWidth = Math.max(1.5, 0.07 * m);
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(x + ux * r0, y + uy * r0);
      g.lineTo(sx, sy);
      g.moveTo(sx - ux * sp - uy * sp * 0.8, sy - uy * sp + ux * sp * 0.8);
      g.lineTo(sx, sy);
      g.lineTo(sx - ux * sp + uy * sp * 0.8, sy - uy * sp - ux * sp * 0.8);
      g.stroke();
      g.lineCap = "butt";
    }
  }

  // Wohin der Stift gerade läuft – im Spiel aus der Steuerung, beim
  // Zuschauen aus dem Ziel, das er damals bekam.
  function lenkungImBild(S) {
    if (state.phase !== "zuschauen") return state.lenkung;
    const dx = state.ziel.a / 10 - S.px, dy = state.ziel.b / 10 - S.py;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return { wie: "steht", hx: 0, hy: 0 };
    const L = S.st[S.st.length - 1];
    return { wie: dx * L.dx + dy * L.dy < 0 ? "zurueck" : "vor", hx: dx / d, hy: dy / d };
  }

  // Wo der Finger liegt (oder die Maus gedrückt ist): ein leiser Ring, und
  // gilt eine Richtung, ein Pfeil in diese Richtung – wie im Bild auf dem
  // Tisch, nur dort, wo der Finger ist.
  function zeichneFinger() {
    if (!zeiger.da || state.autopilot || (state.phase !== "spiel" && state.phase !== "bereit")) return;
    const d = view.dpr;
    const x = zeiger.x * d, y = zeiger.y * d;
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.fillStyle = "rgba(20,10,4,0.22)";
    g.strokeStyle = "rgba(255,240,215,0.42)";
    g.lineWidth = 1.5 * d;
    g.beginPath();
    g.arc(x, y, 26 * d, 0, TAU);
    g.fill();
    g.stroke();
    if (zeiger.rx || zeiger.ry) {
      const ax = zeiger.rx, ay = -zeiger.ry * KY;
      const al = Math.hypot(ax, ay) || 1;
      const ux = ax / al, uy = ay / al;
      const sx = x + ux * 40 * d, sy = y + uy * 40 * d;
      g.strokeStyle = "rgba(255,240,215,0.8)";
      g.lineWidth = 3 * d;
      g.beginPath();
      g.moveTo(x + ux * 12 * d, y + uy * 12 * d);
      g.lineTo(sx, sy);
      g.moveTo(sx - ux * 9 * d - uy * 7 * d, sy - uy * 9 * d + ux * 7 * d);
      g.lineTo(sx, sy);
      g.lineTo(sx - ux * 9 * d + uy * 7 * d, sy - uy * 9 * d - ux * 7 * d);
      g.stroke();
    }
    g.restore();
  }

  const WARN_TEXT = {
    weit: "zu weit", knick: "zu eng", ding: "", fleck: "Kaffee", kette: "Kette", kante: "zu schräg", luecke: "Lücke", eingeholt: "eingeholt",
  };
  const DING_TEXT = { tasse: "Tasse", teller: "Teller", glas: "Glas", teelicht: "Kerze", apfel: "Apfel", kanne: "Kanne", schale: "Schale", buch: "Bücher", stift: "Stift", loeffel: "Löffel", fleck: "Kaffee" };
  function zeichneWarnung(x, y, z, f, ding) {
    const m = view.m;
    const text = f === "ding" ? (DING_TEXT[ding?.art] || "im Weg") : WARN_TEXT[f] || "";
    if (!text) return;
    const px = X(x), py = Y(y, z + 1.9);
    const gross = Math.max(11 * view.dpr, Math.round(0.42 * m));
    g.font = `700 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const w = g.measureText(text).width + gross * 0.9;
    g.fillStyle = "rgba(60,14,8,0.78)";
    g.beginPath();
    if (g.roundRect) g.roundRect(px - w / 2, py - gross * 0.75, w, gross * 1.5, gross * 0.75);
    else g.rect(px - w / 2, py - gross * 0.75, w, gross * 1.5);
    g.fill();
    g.fillStyle = "#ffd9c8";
    g.fillText(text, px, py + 1);
  }

  function zeichneTeile() {
    const m = view.m;
    for (const t of state.teile) {
      const a = clamp(t.leben / t.max, 0, 1);
      const x = X(t.x), y = Y(t.y, t.z);
      if (t.art === "dampf") {
        const b = dampfBild();
        const s = (t.r / 0.5) * b.width;
        g.globalAlpha = a * (1 - a) * 3.2;
        g.drawImage(b, x - s / 2, y - s / 2, s, s);
      } else if (t.art === "punkte") {
        g.globalAlpha = Math.min(1, a * 2.2);
        const gross = Math.max(13 * view.dpr, Math.round(0.6 * m));
        g.font = `800 ${gross}px system-ui, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineWidth = Math.max(2, gross * 0.14);
        g.strokeStyle = "rgba(60,20,6,0.8)";
        g.strokeText(t.farbe, x, y);
        g.fillStyle = "#ffe2a6";
        g.fillText(t.farbe, x, y);
      } else {
        g.globalAlpha = a * 0.7;
        g.fillStyle = t.farbe;
        const r = Math.max(1, t.r * m);
        g.fillRect(x - r / 2, y - r / 2, r, r);
      }
    }
    g.globalAlpha = 1;
  }

  // Die Gegner: blasse Ringe, wo ihr Stift damals war.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const m = view.m;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = X(o.a / 10), y = Y(o.b / 10);
      g.globalAlpha = 0.55 * o.blass;
      g.strokeStyle = o.farbe;
      g.lineWidth = Math.max(1.5, 0.07 * m);
      g.beginPath();
      g.ellipse(x, y, 0.36 * m, 0.36 * KY * m, 0, 0, TAU);
      g.stroke();
    });
    g.globalAlpha = 1;
    const dpr = view.dpr, S = state.S;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const d = Math.round(o.b / 10 - S.py);
      return { ...o, sx: X(o.a / 10) / dpr, sy: Y(o.b / 10, 1.2) / dpr, weit: d ? `${d > 0 ? "+" : ""}${d}` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Für Neue: ein Satz an der ersten Stelle jeder Art.
  const HINWEIS = {
    insel: "Drumherum legen",
    fahne: `Knapp daneben vorbei: +${K.BONUS}`,
    fleck: "Im Kaffee rutscht jeder Stein",
    laeufer: "Gerade über die Kante",
    luecke: "Gerade auf die Lücke zu: Der letzte Stein wird zur Rampe",
    treppe: "Stufen gerade hinauf und hinunter",
    bruecke: "Über das Brett",
    durchlass: "Durch die Lücke zwischen den Dingen",
  };
  function zeichneHilfe(S) {
    const m = view.m;
    const gross = Math.max(12 * view.dpr, Math.round(0.42 * m));
    g.font = `600 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const zeigen = (text, x, y, a = 1) => {
      const w = g.measureText(text).width + gross;
      const px = clamp(x, w / 2 + 6, view.pw - w / 2 - 6);
      g.globalAlpha = a;
      g.fillStyle = "rgba(24,12,6,0.72)";
      g.beginPath();
      if (g.roundRect) g.roundRect(px - w / 2, y - gross * 0.8, w, gross * 1.6, gross * 0.8);
      else g.rect(px - w / 2, y - gross * 0.8, w, gross * 1.6);
      g.fill();
      g.fillStyle = "#fbe9cf";
      g.fillText(text, px, y + 1);
      g.globalAlpha = 1;
    };
    // Die erste Stelle jeder Art, die gerade ins Bild kommt.
    const W = S.W;
    for (const a of W.ab) {
      if (a.y0 > S.cam + K.SICHT) break;
      if (a.y1 < S.py - 1 || !HINWEIS[a.art]) continue;
      const erst = W.ab.find((b) => b.art === a.art || (a.art === "slalom" && b.art === "durchlass"));
      if (erst !== a) continue;
      const y = clamp((a.y0 + a.y1) / 2 + 1, S.cam + 2, S.cam + K.SICHT - 1);
      zeigen(HINWEIS[a.art], X(clamp(kern.pfadX(W, y), -3, 3)), Y(y, 2.2), 0.92);
      break;
    }
    // Steht der Stift eine Weile blockiert: was hilft.
    if (S.block && state.blockSeit >= 0 && state.zeit - state.blockSeit > 0.5) {
      zeigen("Andere Richtung – oder kurz zurückziehen", X(S.px), Y(S.py, 0) + 1.4 * m, 0.95);
    }
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S, m = view.m;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const wackel = ruhig() ? 0 : state.stoss * 0.05 * m;
    view.camPx = Math.round(S.cam * KY * m + (wackel ? Math.sin(state.zeit * 57) * wackel : 0));
    // Die Kacheln: der Tisch, wie er im Bild liegt.
    const th = view.th;
    const kOben = Math.floor((view.camPx + view.yb) / th);
    const kUnten = Math.floor((view.camPx + view.yb - view.ph) / th);
    for (let k = kUnten; k <= kOben; k += 1) {
      g.drawImage(kachel(k), 0, view.yb - ((k + 1) * th - view.camPx));
    }
    for (const k of kacheln.keys()) if (k < kUnten - 2 || k > kOben + 4) kacheln.delete(k);
    for (const [key, e] of dingBilder) if (e.y1 < S.cam - 12) dingBilder.delete(key);
    // Steine, Dinge, Fähnchen; die Murmel; der Stift.
    if (state.murmel < 1 || S.cam < 2) murmelMalen();
    zeichneWelt(S);
    zeichneTeile();
    zeichneGeister();
    if (state.phase !== "ende") zeichneStift(S);
    // Stand der Stift blockiert, als die Kette ihn einholte: was im Weg war.
    if (state.endet && S.blockWie && S.block) {
      const bz = kern.flaeche(S.W, S.block.x, S.block.y) ?? 0;
      steinMalen(S.block.x, S.block.y, bz, S.block.ux, S.block.uy, 0, K.ST_H, [235, 90, 70], lichtBei(S.block.x, S.block.y), 0.55, null);
      zeichneWarnung(S.block.x, S.block.y, bz, S.blockWie, S.blockDing);
    }
    // Wo die Kette stand: ein Ring und warum.
    if (state.endet && S.halt) {
      const h = S.halt;
      const a = clamp((state.zeit - state.endet) * 3, 0, 1);
      g.globalAlpha = a;
      g.strokeStyle = "rgba(255,120,90,0.9)";
      g.lineWidth = Math.max(2, 0.08 * m);
      g.beginPath();
      g.ellipse(X(h.x), Y(h.y, h.z || 0), 0.85 * m, 0.85 * KY * m, 0, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
      zeichneWarnung(h.x, h.y, h.z || 0, S.wie, h.ding);
    }
    // Oben und unten ein Hauch Dunkel.
    const ro = randBild(true), ru = randBild(false);
    g.drawImage(ro, 0, 0, view.pw, ro.height);
    g.drawImage(ru, 0, view.ph - ru.height, view.pw, ru.height);
    if (state.neuling && state.phase === "spiel") zeichneHilfe(S);
    zeichneFinger();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Welt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Welt, und die
  // Kette entsteht Schritt für Schritt neu – mit genau den Zielen, die der
  // Stift damals bekam.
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
        if (o) state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c: Math.round(o.c) || 0 };
        // Damals war hier Schluss (c, Bit 4) – auch wenn die Kette hier noch
        // läuft (eine sehr lange Aufzeichnung ist dünner).
        if (state.ziel.c & 4) { verlorenNach(S); break; }
      }
      kern.schritt(S, state.ziel.a, state.ziel.b);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Die Aufzeichnung sagt «hier war Schluss», die Kette selbst noch nicht.
  function verlorenNach(S) {
    if (state.endet) return;
    S.aus = true;
    S.wie = S.wie || "eingeholt";
    S.halt = S.halt || S.st[Math.max(0, S.fi)];
    ende(S.wie, true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon jetzt:
  // Die erste Probe der Aufzeichnung ist sein Ziel zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
    ton("dominobahn.los", { laut: 0.45 }, 0);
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
    const S = state.S;
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ziel = { a: Math.round(S.zx * 10), b: Math.round(S.zy * 10), c: 0 };
    state.teile = [];
    state.stoss = 0;
    state.vorschau = null;
    state.fallend = [];
    state.fahnenBild = {};
    state.murmel = 0;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    fingerLos();
    tasten.links = tasten.rechts = tasten.hoch = tasten.runter = false;
    state.lenkung = { wie: "steht", hx: 0, hy: 0 };
    state.blockSeit = -1;
    dingBilder.clear();
    kacheln.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt db-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    sicherPx = null;
    messen();
    promptSetzen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Tipp.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Zieh in eine Richtung und halt den Finger: Der Ring läuft weiter und legt Steine. Zieh dagegen, und er nimmt sie wieder auf. Loslassen hält ihn an – die Kette nicht."
      : "Maustaste halten und in eine Richtung ziehen (oder Pfeiltasten): Der Ring läuft weiter und legt Steine. Kurz zurückziehen nimmt sie wieder auf. Loslassen hält ihn an – die Kette nicht.";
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
    eingeholt: "Die Kette hat dich eingeholt",
    zeit: "",
  };
  // Stand der Stift blockiert, als sie ihn einholte: was im Weg war.
  const BLOCK_TEXT = {
    weit: "zu weit", knick: "zu eng", fleck: "Kaffee", kette: "eigene Kette", kante: "zu schräg über die Kante", luecke: "Lücke",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    fingerLos();
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const gefallen = Math.max(0, S.punkte - S.bonus);
    const blockiert = !S.blockWie ? "" : S.blockWie === "ding" ? DING_TEXT[S.blockDing?.art] || "ein Ding" : BLOCK_TEXT[S.blockWie] || "";
    const dingName = blockiert ? ` – der Weg war blockiert (${blockiert})` : "";
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [
        (GRUND_TEXT[state.grund] || "") + dingName,
        `${gefallen} Steine gekippt`,
        S.fahnen ? `${S.fahnen} Fähnchen (+${S.bonus})` : "",
        `${Math.round((state.dauer || S.ms) / 1000)} s`,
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
    title: "Dominobahn",
    area: "geschwindigkeit",
    accent: "#E8B26A",
    accentDark: "#a8743a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "dominoRun", fassung: "d2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "dominoRun", host, art: "tempo", fassung: "d2", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus (mit gedrückter Taste) wie im Zeitlupen-Ninja: Ziehen
  // gibt die Richtung, und solange er liegt, läuft der Stift von selbst
  // weiter – kein Nachgreifen. Es zählt die letzte Zugrichtung (ab
  // ZUG_SCHRITT Bildpunkten), nicht, wo er aufgesetzt wurde. Loslassen hält
  // den Stift an. Ein Zug gegen die Kette lässt ihn zurücklaufen und Steine
  // aufnehmen. Gelesen wird alle drei Schritte (fingerLesen).
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
  }
  function fingerZieht(event) {
    if (!canvas || !view.s) return;
    zeigerSetzen(event);
    const dx = zeiger.x - zeiger.ankerX, dy = zeiger.y - zeiger.ankerY;
    if (Math.hypot(dx, dy) < ZUG_SCHRITT) return;
    // Auf dem Tisch: quer wie im Bild, längs gestaucht (Blick von schräg oben).
    const wx = dx, wy = -dy / KY;
    const l = Math.hypot(wx, wy);
    zeiger.rx = wx / l;
    zeiger.ry = wy / l;
    zeiger.ankerX = zeiger.x;
    zeiger.ankerY = zeiger.y;
  }
  function fingerLos() {
    zeiger.da = false;
    zeiger.id = null;
    zeiger.rx = 0;
    zeiger.ry = 0;
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    zeigerSetzen(event);
    zeiger.ankerX = zeiger.x;
    zeiger.ankerY = zeiger.y;
    zeiger.rx = 0;
    zeiger.ry = 0;
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    fingerZieht(event);
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) fingerLos();
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  // Pfeile und WASD: eine Richtung, solange sie gedrückt sind.
  const TASTEN = {
    ArrowLeft: "links", ArrowRight: "rechts", ArrowUp: "hoch", ArrowDown: "runter",
    a: "links", d: "rechts", w: "hoch", s: "runter", A: "links", D: "rechts", W: "hoch", S: "runter",
  };
  document.addEventListener("keydown", (event) => {
    const art = TASTEN[event.key];
    if (!art || event.altKey || event.ctrlKey || event.metaKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    event.preventDefault();
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    tasten[art] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const art = TASTEN[event.key];
    if (art) tasten[art] = false;
  });
  const allesLos = () => {
    fingerLos();
    tasten.links = tasten.rechts = tasten.hoch = tasten.runter = false;
  };
  window.addEventListener("blur", allesLos);

  window.addEventListener("resize", () => { sicherPx = null; messen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    while (Wt.ab.length < n + 1) kern.weltBis(Wt, Wt.y + 1);
    return Wt.ab.slice(0, n + 1).map((a) => `${a.s} ${a.art} ${a.y0.toFixed(1)}-${a.y1.toFixed(1)} ${a.info}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappDominobahn = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, KY, KZ,
    // Wo ein Punkt des Tischs gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y, z = 0) => ({ x: X(x) / view.dpr, y: Y(y, z) / view.dpr }),
    weltVon,
    // Der eingebaute Pilot spielt (true, oder { mensch: {…} }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
      // Danach führt wieder der Finger – von dort, wo der Stift ist.
      if (!an) state.lenkung = { wie: "steht", hx: 0, hy: 0 };
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
