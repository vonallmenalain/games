/*
 * apfelschuss.js – Apfelschuss.
 * ---------------------------------------------------------------------------
 * Ein altes Schweizer Reiseplakat, das lebt: der Marktplatz von Altdorf am
 * Fuss des grossen Bergs, in ein paar flachen Farben gedruckt wie eine
 * Lithografie. Rot sind auf dem ganzen Blatt nur die Äpfel. Tell kniet vorne
 * mit der Armbrust, Walter und Hedwig werfen Äpfel hoch.
 *
 * Gesteuert wird wie mit einer Schleuder, auf jedem Gerät gleich: irgendwo
 * aufsetzen, zurückziehen, loslassen. Der Zug gibt Richtung und Kraft (voll
 * nach ZUG_VOLL Bildpunkten; wer weiter zieht, zielt feiner). Mit der
 * Tastatur: ← → drehen, die Leertaste spannt, loslassen schiesst. Der Bolzen
 * fliegt schnell, aber sichtbar (K.V1), und fällt ein wenig (K.GB): Man muss
 * vorhalten. Nachladen dauert K.LADEN Schritte; wer vorher loslässt, schiesst,
 * sobald der Bolzen liegt.
 *
 * Fällt ein Apfel zu Boden, ist die Runde vorbei. Punkte: Der erste Apfel
 * eines Bolzens zählt 1, der zweite 2, der dritte 3 … – zwei auf einer Linie
 * geben 3, drei 6, vier 10. Die Gruppen sind so geworfen, dass es solche
 * Linien immer wieder für einen Augenblick gibt (linie: zuerst der Schuss,
 * dann die Bahnen dazu). Der goldene Apfel gibt K.GOLD dazu und darf fallen.
 *
 * Der Ablauf ist fest (PLAN), gewürfelt ist nur, was darin fliegt: einzelne
 * Äpfel, Paare, Hedwig, ein ganzer Korb, Der Schuss – dann der goldene
 * Apfel, Steine (daran prallt der Bolzen ab), das rollende Fass – Wind,
 * Pechtöpfe (nicht treffen!), das Wirtshausschild – die Lauben – und immer
 * mehr davon zusammen. Jeder fünfte Abschnitt ist Der Schuss: Stille,
 * Walter steht drüben mit dem Apfel auf dem Kopf, die Hand zittert, ein
 * einziger Bolzen. Daneben oder zu tief beendet die Runde (der Bolzen steckt
 * im Stamm, verletzt wird niemand). Nach jedem Schuss kommt ein neues Plakat:
 * Gold, Abend, Mondnacht, Föhn, Schnee, Nordlicht, Morgen.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in Metern, nur mit
 * Grundrechenarten und Wurzeln; jede Bahn ist eine Formel in der Zeit seit
 * dem Abwurf. Dieselbe Saat (zufall.js – im Turnier für alle dieselbe) und
 * dieselben Schüsse geben auf jedem Gerät denselben Lauf. Aufgezeichnet wird
 * alle drei Schritte (33 ms, geist.js): a, wohin die Armbrust zeigt (Grad),
 * b, wie weit sie gespannt ist (0 … 15), c der Schuss in diesen drei Schritten
 * ((Stärke · 2048 + Richtung) · 8 + Schritt 1 … 3, sonst 0), 4 nach dem Ende.
 * Beim Zuschauen rechnet das Spiel aus Saat und Schüssen Schritt für Schritt
 * neu. Die Gegner stehen als blasse Schützen auf dem Platz.
 *
 * Gemalt wird jedes Plakat einmal, in kleinen Stücken während des Spiels
 * (plakatHolen, malTakt), und dann nur noch hingelegt; auch das nächste ist
 * schon trocken, bevor es gebraucht wird.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "apfelschuss") return;

  const host = document.querySelector("#aps-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Würfe – was wann woher wohin fliegt. Schnitze, Saft
  // und Schnee nehmen Math.random, die Plakate eigene feste Saaten.
  const zufall = window.LernappZufall?.fuer?.("appleShot") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Würfe, Bolzen, Der Schuss und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms). Gelesen wird die Hand in jedem Schritt;
      // aufgezeichnet alle EIN Schritte (33 ms) – mit dem Schritt dazwischen.
      TAKT_MS: 11, EIN: 3,
      // Die Armbrust: wo sie dreht (m), wie weit vorne der Bolzen liegt.
      AX: 0, AY: 1.9, LAUF: 1.25,
      // Der Bolzen: so schnell ohne und mit vollem Zug (m/s), so stark fällt
      // er (m/s²), so viel spürt er vom Wind, so dick ist er fürs Treffen (m).
      V0: 15, V1: 27, GB: 5, WB: 0.5, RB: 0.13,
      // Nachladen in Schritten (0,3 s).
      LADEN: 27,
      // Der Zug: Q Richtungen von W0 bis W1 Grad, STUFEN Stärken.
      Q: 2047, W0: -8, W1: 188, STUFEN: 15,
      // Das Feld: so weit links und rechts dürfen Äpfel fliegen, so hoch.
      XM: 4.55, YM: 11.4,
      // Die Äpfel: Fallen (m/s²) und Halbmesser (m), am Anfang und wenn es
      // schwer ist (q = 1), und was es danach noch wird.
      G0: 4.3, G1: 7.6, G2: 13, R0: 0.5, R1: 0.41, R2: 0.34,
      // Abstand zweier Gruppen (s), am Anfang, bei q = 1, danach.
      A0: 1.45, A1: 0.98, A2: 0.52,
      // Nach so vielen Abschnitten ist q = 1; q wächst weiter bis Q_MAX.
      Q_AB: 1, Q_BIS: 10, Q_MAX: 3,
      // So lange (ms) steht eine Linie mindestens offen, am Anfang und bei q = 1.
      F0: 360, F1: 200, F2: 90,
      // Punkte: der goldene Apfel dazu, Der Schuss (der n-te: SB0 + n · SB1).
      GOLD: 5, SB0: 10, SB1: 5,
      // Der Schuss: Walter kommt (Schritte), höchstens so lange zielen, danach.
      S_KOMMT: 118, S_ZIELEN: 820, S_JUBEL: 105,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const wurzel = Math.sqrt;
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const PI = Math.PI;

    // Sinus nur mit Grundrechenarten: auf jedem Gerät dieselbe Zahl.
    function sinus(x) {
      while (x > PI) x -= 2 * PI;
      while (x < -PI) x += 2 * PI;
      if (x > PI / 2) x = PI - x;
      if (x < -PI / 2) x = -PI - x;
      const y = x * x;
      return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156))))));
    }
    const cosinus = (x) => sinus(x + PI / 2);

    // Ein eigener Würfel je Abschnitt: Wie viele Zahlen der eine braucht,
    // ändert nichts am nächsten.
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Die Schwierigkeit eines Abschnitts: 0 … 1 … Q_MAX; drei(a, b, c) legt
    // eine Zahl darauf: a bei 0, b bei 1, c bei Q_MAX.
    const schwere = (k) => klemm((k - K.Q_AB) / (K.Q_BIS - K.Q_AB), 0, K.Q_MAX);
    const drei = (q, a, b, c) => (q <= 1 ? lerp(a, b, q) : lerp(b, c, (q - 1) / (K.Q_MAX - 1)));

    // Der feste Ablauf: fünf Abschnitte je Akt, der fünfte ist Der Schuss.
    const PLAN = [
      "einzeln", "paar", "werfer", "korb", "schuss",
      "gold", "stein", "fass", "misch", "schuss",
      "wind", "topf", "schild", "misch", "schuss",
      "fenster", "misch", "misch", "misch", "schuss",
    ];
    const typVon = (k) => (k < PLAN.length ? PLAN[k] : k % 5 === 4 ? "schuss" : "misch");
    const aktVon = (k) => Math.floor(k / 5);

    // Wo geworfen wird: Walter links, Hedwig rechts, der Korb auf der Wippe,
    // die Lauben, das Fass (fährt), der Knecht des Vogts.
    const ORT = {
      links: { x: -3.65, y: 2.5 }, rechts: { x: 3.65, y: 2.5 },
      korbL: { x: -2.6, y: 0.9 }, korbR: { x: 2.6, y: 0.9 },
      laubeL: { x: -4.4, y: 6.6 }, laubeR: { x: 4.4, y: 6.6 },
      knecht: { x: 4.5, y: 2.6 },
    };

    // -------------------------------------------------------------------------
    // Flugbahnen: alles rechnet sich aus der Zeit seit dem Abwurf (s)
    // -------------------------------------------------------------------------
    const dingX = (d, t) => d.x0 + d.vx * t + 0.5 * d.ax * t * t;
    const dingY = (d, t) => d.y0 + d.vy * t - 0.5 * d.g * t * t;
    // Nach so vielen Sekunden liegt es am Boden.
    const bodenZeit = (d) => (d.vy + wurzel(d.vy * d.vy + 2 * d.g * Math.max(0, d.y0 - d.r * 0.7))) / d.g;

    // Der Bolzen: Richtung w (rad), Stärke st (0 … STUFEN), Wind (m/s²).
    function bolzenNeu(w, st, wind) {
      const c = cosinus(w), s = sinus(w);
      const v = lerp(K.V0, K.V1, st / K.STUFEN);
      return { x0: K.AX + c * K.LAUF, y0: K.AY + s * K.LAUF, vx: c * v, vy: s * v, ax: wind * K.WB, g: K.GB };
    }
    const winkelAus = (q) => (K.W0 + (K.W1 - K.W0) * q / K.Q) * PI / 180;
    const qAus = (w) => klemm(Math.round((w * 180 / PI - K.W0) / (K.W1 - K.W0) * K.Q), 0, K.Q);

    // -------------------------------------------------------------------------
    // Die Würfe
    // -------------------------------------------------------------------------
    // Passt die Bahn ins Feld? (nicht zu hoch, nicht hinaus)
    function passt(d, hoch = K.YM) {
      if (!(d.vy > 0.2)) return false;
      const gipfel = d.y0 + d.vy * d.vy / (2 * d.g);
      if (gipfel > hoch) return false;
      const T = bodenZeit(d);
      const xe = dingX(d, T);
      if (xe < -K.XM || xe > K.XM) return false;
      if (d.ax) {
        const tu = -d.vx / d.ax;
        if (tu > 0 && tu < T) { const xu = dingX(d, tu); if (xu < -K.XM - 0.2 || xu > K.XM + 0.2) return false; }
      }
      return true;
    }

    // Ein Wurf von «von», der nach T Sekunden durch (px, py) geht.
    function wurfDurch(von, px, py, T, g, r, wind, art) {
      return {
        art, von: von.n, x0: von.x, y0: von.y, g, r, ax: wind,
        vx: (px - von.x) / T - 0.5 * wind * T, vy: (py - von.y) / T + 0.5 * g * T, t: 0,
      };
    }

    // Ein einzelner Wurf: Gipfel und Ort der Landung.
    function wurfFrei(von, rnd, q, wind, art, r, o = {}) {
      const g = (o.g ?? drei(q, K.G0, K.G1, K.G2)) * (0.94 + rnd() * 0.12);
      let best = null;
      for (let n = 0; n < 30; n += 1) {
        const h0 = o.h0 ?? drei(q, 8.6, 6.8, 6.4), h1 = o.h1 ?? drei(q, 10.2, 10.4, 10.6);
        const gipfel = Math.max(von.y + 0.5, h0 + rnd() * (h1 - h0));
        const vy = wurzel(2 * g * (gipfel - von.y));
        const T = (vy + wurzel(vy * vy + 2 * g * von.y)) / g;
        // Hinüber oder auf derselben Seite zurück – selten genau auf Tell.
        const xe = (rnd() * 2 - 1) * 4.2;
        const d = { art, von: von.n, x0: von.x, y0: von.y, g, r, ax: wind, vx: (xe - von.x) / T - 0.5 * wind * T, vy, t: 0 };
        if (passt(d)) { best = d; if (xe > 0.9 || xe < -0.9) return d; }
      }
      return best || { art, von: von.n, x0: von.x, y0: von.y, g, r, ax: 0, vx: -von.x / 4, vy: wurzel(2 * g * (9 - von.y)), t: 0 };
    }

    // Wie lange (ms) um t0 herum ein einziger Bolzen alle Äpfel der Gruppe
    // trifft: Zu jedem Zeitpunkt sagt jeder Apfel, zwischen welchen kleinen
    // Winkeln neben der Richtung (c, s) er zu treffen ist; bleibt von allen
    // zusammen mindestens «breit» übrig, steht die Linie offen.
    function offen(gruppe, c, s, wind, t0, breit) {
      const v = K.V1;
      const geht = (t) => {
        let lo = -1, hi = 1;
        for (const d of gruppe) {
          let tau = 0.2, px = 0, py = 0, laengs = 1;
          for (let i = 0; i < 3; i += 1) {
            const tt = t + tau - d.t;
            if (tt < 0) return false;
            px = dingX(d, tt) - K.AX - 0.5 * wind * K.WB * tau * tau;
            py = dingY(d, tt) - K.AY + 0.5 * K.GB * tau * tau;
            laengs = px * c + py * s;
            tau = Math.max(0.01, (laengs - K.LAUF) / v);
          }
          if (laengs < 1.7 || dingY(d, t + tau - d.t) < 0.6) return false;
          const m = (py * c - px * s) / laengs, b = (d.r + K.RB) / laengs;
          if (m - b > lo) lo = m - b;
          if (m + b < hi) hi = m + b;
        }
        return hi - lo >= breit;
      };
      if (!geht(t0)) return 0;
      let n = 1;
      for (let t = t0 + DT; n < 90 && geht(t); t += DT) n += 1;
      for (let t = t0 - DT; n < 90 && geht(t); t -= DT) n += 1;
      return n * K.TAKT_MS;
    }

    // Eine Gruppe von n Äpfeln, die für einen Augenblick auf einer Linie
    // liegen: Zuerst entsteht der Schuss – wann, wohin –, dann die Bahnen
    // durch die Punkte, an denen der Bolzen vorbeikommt. arten: was die
    // einzelnen sind; quellen: woher sie kommen. Gibt die Würfe (t ab 0)
    // und, wann und wohin geschossen werden muss.
    function linie(n, quellen, rnd, q, wind, arten = null, o = {}) {
      const g = o.g ?? drei(q, K.G0, K.G1, K.G2);
      const r = drei(q, K.R0, K.R1, K.R2);
      const soll = drei(q, K.F0, K.F1, K.F2);
      const breit = drei(q, 0.05, 0.03, 0.02);
      const weitW = drei(q, 32, 52, 62) * PI / 180;
      let best = null;
      for (let n1 = 0; n1 < 90; n1 += 1) {
        const w = PI / 2 + (rnd() * 2 - 1) * weitW;
        const c = cosinus(w), s = sinus(w);
        const B = bolzenNeu(w, K.STUFEN, wind);
        // Die Abstände der Äpfel entlang der Schusslinie.
        const quer = c < 0 ? -c : c;
        const ganz = klemm(Math.min((9.8 - K.AY) / s, (K.XM - 0.3) / Math.max(0.02, quer)), 3, 9);
        const erst = drei(q, 3.6, 3.0, 2.8) + rnd() * 1.2;
        const stueck = (ganz - erst) / Math.max(1, n - 1);
        if (stueck < 1.05 && n > 1) continue;
        const gruppe = [];
        let gut = true, frueh = 1e9, spaet = -1e9;
        for (let i = 0; i < n && gut; i += 1) {
          const l = erst + stueck * i + (i ? -rnd() * stueck * 0.3 : 0);
          const tau = (l - K.LAUF) / K.V1;
          const px = dingX(B, tau), py = dingY(B, tau);
          const von = o.gleich ? quellen[0] : quellen[Math.floor(rnd() * quellen.length)];
          const T = wurzel(2 / g) * drei(q, 2.2, 2.0, 1.7) * (0.7 + rnd() * 0.75);
          const art = arten?.[i] || "apfel";
          const d = wurfDurch(von, px, py, T, art === "gold" ? g * 1.08 : g, art === "gold" ? r * 0.92 : r, wind, art);
          d.t = tau - T;
          gut = passt(d) && bodenZeit(d) - T > drei(q, 0.95, 0.6, 0.45);
          // Zwei aus derselben Hand nie im selben Augenblick übereinander.
          if (gut && !o.gleich) gut = gruppe.every((e) => e.von !== d.von || e.t - d.t > 0.09 || d.t - e.t > 0.09);
          if (d.t < frueh) frueh = d.t;
          if (d.t > spaet) spaet = d.t;
          gruppe.push(d);
        }
        if (!gut || spaet - frueh > (o.streu ?? drei(q, 0.42, 0.5, 0.6))) continue;
        const f = offen(gruppe, c, s, wind, 0, breit);
        if (!best || f > best.f) best = { f, w, frueh, gruppe };
        if (f >= soll) break;
      }
      if (!best) return null;
      // Auf null schieben: Der erste Wurf ist bei 0.
      best.gruppe.forEach((d) => { d.t -= best.frueh; });
      return { wuerfe: best.gruppe, t: -best.frueh, w: best.w, f: best.f };
    }

    // Kommt ein Ding der Schusslinie einer Gruppe zu nahe, wenn sie offen ist?
    function imWeg(d, L, wind, luft) {
      const B = bolzenNeu(L.w, K.STUFEN, wind);
      for (let tau = 0; tau < 0.4; tau += 0.02) {
        for (let dt = -0.09; dt < 0.1; dt += 0.09) {
          const tt = L.t0 + L.t + tau + dt - d.t;
          if (tt < 0) continue;
          const dx = dingX(B, tau) - dingX(d, tt), dy = dingY(B, tau) - dingY(d, tt);
          if (dx * dx + dy * dy < luft * luft) return true;
        }
      }
      return false;
    }

    // -------------------------------------------------------------------------
    // Ein Abschnitt
    // -------------------------------------------------------------------------
    function abschnittBauen(W, k) {
      const rnd = wuerfel(W.saaten(k));
      const typ = typVon(k);
      const q = schwere(k);
      const A = { k, typ, akt: aktVon(k), q, wuerfe: [], linien: [], dauer: 0, wind: 0, fass: [], schild: null, korb: [], mit: [] };
      if (typ === "schuss") { schussBauen(A, rnd); return A; }

      // Was gilt: die Neuheit des Abschnitts – oder, im gemischten, zwei bis
      // vier bekannte Dinge auf einmal.
      let mit = [typ];
      if (typ === "misch") {
        const alle = ["korb", "gold", "stein", "fass", "wind", "topf", "schild", "fenster"].filter((t) => PLAN.indexOf(t) < k);
        const n = k < 10 ? 2 : k < 20 ? 3 : 4;
        mit = [];
        for (let i = 0; i < 40 && mit.length < n; i += 1) {
          const t = alle[Math.floor(rnd() * alle.length)];
          if (mit.includes(t) || (t === "korb" && mit.includes("fass")) || (t === "fass" && mit.includes("korb"))) continue;
          mit.push(t);
        }
      }
      // Im Föhn (vierter Akt) weht es immer.
      if (A.akt === 3 && !mit.includes("wind")) mit.push("wind");
      A.mit = mit;
      const hat = (t) => mit.includes(t);
      if (hat("wind")) A.wind = (rnd() < 0.5 ? -1 : 1) * drei(q, 0.7, 1.1, 1.9) * (0.75 + rnd() * 0.4);
      const wind = A.wind;
      const r = drei(q, K.R0, K.R1, K.R2);

      const O = (n) => ({ n, ...ORT[n] });
      const quellen = typ === "einzeln" || typ === "paar" ? [O("links")]
        : hat("fenster") ? [O("laubeL"), O("laubeR"), O("links"), O("rechts")]
          : [O("links"), O("rechts")];
      const schub = drei(q, K.A0, K.A1, K.A2);
      let t = typ === "einzeln" ? 0.35 : 0.45;

      const leg = (d, ab) => { d.t += ab; A.wuerfe.push(d); };
      const einer = (ab, art = "apfel", o = {}) => {
        const von = o.von || quellen[Math.floor(rnd() * quellen.length)];
        leg(wurfFrei(von, rnd, q, wind, art, art === "gold" ? r * 0.92 : r, o), ab);
      };
      const reihe = (n, ab, arten = null, o = {}) => {
        const L = linie(n, o.quellen || quellen, rnd, q, wind, arten, o);
        if (!L) { for (let i = 0; i < n; i += 1) einer(ab + i * 0.35, arten?.[i] || "apfel"); return null; }
        L.wuerfe.forEach((d) => leg(d, ab));
        const l = { t0: ab, t: L.t, w: L.w, n, f: L.f };
        A.linien.push(l);
        return l;
      };
      // Ein Stein oder ein Pechtopf: quer durch die Gegend der Linie, aber
      // nicht in ihr, solange sie offen steht.
      const stoerer = (art, ab, L) => {
        const rs = art === "stein" ? 0.5 : 0.44;
        const von = O("knecht");
        let best = null;
        for (let i = 0; i < 24; i += 1) {
          const d = wurfFrei(von, rnd, q, wind, art, rs, { h0: 6.2, h1: 9.6 });
          d.t = ab + rnd() * 0.5;
          if (!best) best = d;
          if (!L || !imWeg(d, L, wind, rs + (art === "topf" ? 0.75 : 0.45))) { best = d; break; }
        }
        A.wuerfe.push(best);
      };

      if (typ === "einzeln") {
        // Der Einstieg: einer nach dem andern, hoch und gemütlich.
        [0, 2.2, 4.0].forEach((s, i) => einer(t + s, "apfel", { h0: 9.0, h1: 10.2, g: K.G0 * (0.92 + 0.05 * i) }));
        A.dauer = 6000;
      } else if (typ === "paar") {
        reihe(2, t); reihe(2, t + 2.4); reihe(2, t + 4.4);
        A.dauer = 6400;
      } else if (typ === "werfer") {
        // Hedwig wirft mit: zuerst sie allein, dann beide.
        einer(t, "apfel", { von: O("rechts") });
        reihe(2, t + 1.3); reihe(2, t + 3.0); einer(t + 4.4); reihe(2, t + 5.1);
        A.dauer = 6700;
      } else {
        // Der Grundstrom: Gruppen im Takt, dazu was der Abschnitt mitbringt.
        const lang = drei(q, 5.8, 6.2, 6.8);
        if (hat("fass")) {
          // Das Fass rollt über den Platz und schleudert Äpfel hoch.
          const von = rnd() < 0.5 ? -1 : 1;
          const pro = Math.round(drei(q, 4, 5, 6));
          const v = drei(q, 2.4, 3.1, 3.8);
          const roll = (ab, sx) => {
            const F = { t: ab, x0: -sx * 6, v: sx * v, ende: 12 / v };
            A.fass.push(F);
            for (let i = 0; i < pro; i += 1) {
              const tt = (1.7 + (8.4 * (i + 0.5 * rnd())) / pro) / v;
              const x = F.x0 + F.v * tt;
              const g = drei(q, K.G0, K.G1, K.G2) * 1.05;
              const gipfel = drei(q, 7.4, 6.6, 6.4) + rnd() * 2.4;
              const vy = wurzel(2 * g * (gipfel - 1.3));
              const d = { art: "apfel", von: "fass", x0: x, y0: 1.3, g, r, ax: wind, vx: F.v * (0.12 + 0.2 * rnd()), vy, t: ab + tt };
              if (!passt(d)) d.vx = -x / 3.4;
              A.wuerfe.push(d);
            }
          };
          if (typ === "fass") { roll(t, von); roll(t + 3.7, -von); A.dauer = 7200; } else roll(t + 0.4, von);
        }
        if (hat("korb")) {
          // Die Wippe: ein ganzer Korb auf einmal – drei davon auf einer Linie.
          const salve = (ab, m) => {
            const seite = rnd() < 0.5 ? "korbL" : "korbR";
            const von = O(seite);
            A.korb.push({ t: ab, seite });
            const L = linie(3, [von], rnd, q, wind, null, { gleich: true, streu: 0.32 });
            if (L) { L.wuerfe.forEach((d) => leg(d, ab)); A.linien.push({ t0: ab, t: L.t, w: L.w, n: 3, f: L.f }); }
            for (let i = L ? 3 : 0; i < m; i += 1) einer(ab + rnd() * 0.18, "apfel", { von, h0: 6.5, h1: 10.2 });
          };
          if (typ === "korb") { salve(t + 0.6, 3); salve(t + 3.5, 4); A.dauer = 6600; } else salve(t + 0.5, q > 1 ? 5 : 4);
        }
        if (!A.dauer) {
          // Wie viele zusammen: anfangs Paare, später Dreier und Vierer.
          const voll = hat("fass") || hat("korb");
          const takt = schub * 2 * (voll ? 1.45 : 1);
          if (voll) t += takt * 0.8;
          for (let i = 0; t < lang; i += 1) {
            const w = rnd();
            const n = q < 0.35 ? 2 : w < drei(q, 0.7, 0.45, 0.2) ? 2 : w < drei(q, 1, 0.92, 0.7) ? 3 : 4;
            const gold = hat("gold") && (typ === "gold" ? i !== 1 : i % 2 === 0);
            const arten = Array(n).fill("apfel");
            if (gold) arten.push("gold");
            const L = reihe(arten.length, t, arten);
            if (hat("stein") && (typ === "stein" || i % 2 === 0)) stoerer("stein", t, L);
            if (hat("topf") && (typ === "topf" || i % 2 === 1 || i === 0)) stoerer("topf", t + 0.1, L);
            t += takt * (n === 2 ? 0.85 : n === 3 ? 1.1 : 1.4);
          }
          A.dauer = Math.round(t * 1000 + 250);
        }
        // Das Wirtshausschild hängt an einem Seil über dem Platz und pendelt.
        if (hat("schild")) A.schild = { x: (rnd() * 2 - 1) * 0.8, y: 5.8 + rnd() * 1.2, a: drei(q, 1.3, 1.9, 2.6), w: drei(q, 1.35, 1.6, 2.1), ph: rnd() * 6.28, hw: 0.85, hh: 0.55 };
      }
      A.wuerfe.sort((a, b) => a.t - b.t);
      return A;
    }

    // Der Schuss: Walter mit dem Apfel auf dem Kopf. Der erste ist nahe und
    // fast ruhig; dann weiter weg, kleiner, auf dem wippenden Fass. Wind weht
    // hier keiner: Er wirkt nur quer, und quer fliegt hier nichts – man würde
    // ihn sehen und vergebens ausgleichen.
    function schussBauen(A, rnd) {
      const n = A.akt;
      A.schuss = {
        n, bonus: K.SB0 + K.SB1 * n,
        x: Math.min(8.1, 6.5 + 0.45 * n), y: 3.1, r: Math.max(0.25, 0.36 - 0.03 * n),
        // Die Hand zittert: so weit (Grad), zwei Schwingungen (s) und ihre Lage.
        a: Math.min(4.4, 1.9 + 0.55 * n), p1: 3.1 - 0.12 * n + rnd() * 0.3, p2: 1.27 + rnd() * 0.2, ph1: rnd() * 6.28, ph2: rnd() * 6.28,
        // Ab dem dritten steht er auf einem Fass, das wippt.
        wipp: n >= 2 ? Math.min(0.55, 0.22 + 0.08 * (n - 2)) : 0, wp: 2.3 + rnd() * 0.5, wph: rnd() * 6.28,
      };
    }

    function neueWelt(zahl) {
      const s = [];
      return {
        ab: [],
        saaten(k) { while (s.length <= k) s.push(Math.floor(zahl() * 4294967296) >>> 0); return s[k]; },
      };
    }
    function abschnitt(W, k) {
      while (W.ab.length <= k) W.ab.push(abschnittBauen(W, W.ab.length));
      return W.ab[k];
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, tick: 0, ms: 0,
        k: 0, A: abschnitt(W, 0), abTick: 0, wurf: 0,       // der Abschnitt, wann er begann, der nächste Wurf
        dinge: [], bolzen: [], laden: 0, wartet: null,      // was fliegt; Schritte bis geladen; ein Schuss, der darauf wartet
        nr: 0, bnr: 0, wind: 0,
        schuss: null,                                       // Der Schuss: { phase, seit, … }
        punkte: 0, aepfel: 0, mehr: 0, gold: 0, schuesse: 0, schussPunkte: 0, abgeschossen: 0,
        aus: false, grund: "", ort: null, ereignis: [],
      };
    }

    const zeitSeit = (S, d) => (S.tick - d.tick) * DT + d.rest;
    // Wo das Wirtshausschild gerade hängt (oder null).
    function schildBei(S, tick = S.tick) {
      const A = S.A, s = A.schild;
      if (!s) return null;
      const t = (tick - S.abTick) * DT;
      // Es wird in einer Sekunde heruntergelassen und am Ende hinaufgezogen.
      const da = Math.min(klemm(t / 1.1, 0, 1), klemm((A.dauer / 1000 - t) / 0.6, 0, 1));
      return { x: s.x + s.a * sinus(s.w * t + s.ph), y: s.y + (1 - da * (2 - da)) * 8, hw: s.hw, hh: s.hh, neig: cosinus(s.w * t + s.ph) * s.a * 0.09 };
    }
    // Wohin die Hand zittert (rad), solange auf Walters Apfel gezielt wird.
    function zittern(S, tick = S.tick) {
      const X = S.schuss;
      if (!X || X.phase !== "zielen") return 0;
      const B = X.B, t = (tick - X.seit) * DT;
      const mehr = 1 + klemm((t - 4.5) / 4, 0, 1) * 0.9;
      return (0.68 * sinus(6.283185 * t / B.p1 + B.ph1) + 0.32 * sinus(6.283185 * t / B.p2 + B.ph2)) * B.a * mehr * klemm(t / 0.5, 0, 1) * PI / 180;
    }
    // Wo Walters Apfel gerade ist.
    function zielOrt(S, tick = S.tick) {
      const B = S.schuss.B, t = tick * DT;
      return { x: B.x, y: B.y + (B.wipp ? 0.95 + B.wipp * sinus(6.283185 * t / B.wp + B.wph) : 0.02 * sinus(t * 2.4)) };
    }

    function ausloesen(S, q, st) {
      const w = winkelAus(q) + zittern(S);
      const b = bolzenNeu(w, st, S.wind);
      b.nr = S.bnr; S.bnr += 1;
      b.tick = S.tick; b.n = 0; b.w = w; b.st = st;
      S.bolzen.push(b);
      S.laden = K.LADEN;
      S.wartet = null;
      S.abgeschossen += 1;
      S.ereignis.push({ art: "schuss", b, st });
    }

    function schluss(S, grund, x, y) {
      S.aus = true; S.grund = grund; S.ort = { x, y };
      S.ereignis.push({ art: "aus", grund, x, y });
    }

    // Kommt ein bewegter Punkt auf dem Weg von (ax, ay) nach (bx, by) näher
    // als R an (0, 0)? Wo auf dem Weg (0 … 1) – oder 2.
    function streift(ax, ay, bx, by, R) {
      const dx = bx - ax, dy = by - ay;
      const l = dx * dx + dy * dy;
      const u = l > 0 ? klemm(-(ax * dx + ay * dy) / l, 0, 1) : 0;
      const ex = ax + dx * u, ey = ay + dy * u;
      return ex * ex + ey * ey <= R * R ? u : 2;
    }

    // Ein Schritt. ein: { q, st, los } – wohin gezogen ist, wie stark, und ob
    // in diesem Schritt losgelassen wurde.
    function schritt(S, ein = null) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const X = S.schuss;
      // Loslassen: Ist noch nicht geladen, geht der Schuss, sobald er kann.
      if (ein?.los) {
        if (!X || (X.phase === "zielen" && !X.weg)) {
          if (S.laden <= 0) ausloesen(S, ein.q, ein.st); else S.wartet = { q: ein.q, st: ein.st };
          if (X) X.weg = true;
        }
      } else if (S.wartet && S.laden <= 0) ausloesen(S, S.wartet.q, S.wartet.st);
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.laden > 0) { S.laden -= 1; if (S.laden === 0) S.ereignis.push({ art: "geladen" }); }
      bolzenTakt(S);
      if (S.aus) return;
      if (S.schuss) schussTakt(S); else ablauf(S);
      if (S.aus) return;
      fallen(S);
    }

    // Die Würfe des Abschnitts, und wann der nächste beginnt.
    function ablauf(S) {
      const t = (S.tick - S.abTick) * K.TAKT_MS;
      while (S.wurf < S.A.wuerfe.length && S.A.wuerfe[S.wurf].t * 1000 <= t) {
        const w = S.A.wuerfe[S.wurf];
        const d = { ...w, nr: S.nr, tick: S.tick, rest: t / 1000 - w.t, k: S.k };
        S.nr += 1; S.wurf += 1;
        S.dinge.push(d);
        S.ereignis.push({ art: "wurf", d });
      }
      if (t < S.A.dauer) return;
      const N = abschnitt(S.W, S.k + 1);
      if (N.typ === "schuss") {
        // Zuerst muss der Himmel leer sein.
        if (S.dinge.length || S.bolzen.length) return;
        beginne(S, N);
        S.wartet = null;
        S.schuss = { phase: "kommt", seit: S.tick, B: N.schuss, weg: false };
        S.ereignis.push({ art: "stille", n: N.schuss.n });
        return;
      }
      beginne(S, N);
    }
    function beginne(S, N) {
      S.k = N.k; S.A = N; S.abTick = S.tick; S.wurf = 0; S.wind = N.wind;
      S.ereignis.push({ art: "abschnitt", A: N });
    }

    function schussTakt(S) {
      const X = S.schuss, t = S.tick - X.seit;
      if (X.phase === "kommt") {
        if (t >= K.S_KOMMT) { X.phase = "zielen"; X.seit = S.tick; S.ereignis.push({ art: "ziele" }); }
      } else if (X.phase === "zielen") {
        if (!X.weg && t >= K.S_ZIELEN) schluss(S, "zauder", X.B.x, X.B.y);
      } else if (t >= K.S_JUBEL) {
        S.schuss = null;
        beginne(S, abschnitt(S.W, S.k + 1));
      }
    }

    function bolzenTakt(S) {
      for (let i = 0; i < S.bolzen.length; i += 1) {
        const b = S.bolzen[i];
        const t0 = (S.tick - 1 - b.tick) * DT, t1 = t0 + DT;
        const ax = dingX(b, t0), ay = dingY(b, t0), bx = dingX(b, t1), by = dingY(b, t1);
        let weg = false;
        if (S.schuss) weg = schussTreffer(S, b, ax, ay, bx, by);
        else {
          // Der Reihe nach, was der Bolzen in diesem Schritt streift.
          for (let runde = 0; runde < 6 && !weg; runde += 1) {
            let best = null, bu = 2;
            for (const d of S.dinge) {
              if (d.weg) continue;
              const tt = zeitSeit(S, d);
              const R = d.r + (d.art === "topf" ? -0.04 : d.art === "stein" ? 0.02 : K.RB);
              const u = streift(ax - dingX(d, tt - DT), ay - dingY(d, tt - DT), bx - dingX(d, tt), by - dingY(d, tt), R);
              if (u < bu) { bu = u; best = d; }
            }
            const s = schildBei(S);
            if (s) {
              for (let j = 0; j <= 4; j += 1) {
                const u = j / 4, sx = ax + (bx - ax) * u - s.x, sy = ay + (by - ay) * u - s.y;
                if (sx > -s.hw && sx < s.hw && sy > -s.hh && sy < s.hh) { if (u < bu) { bu = u; best = s; } break; }
              }
            }
            if (!best) break;
            const x = ax + (bx - ax) * bu, y = ay + (by - ay) * bu;
            if (s && best === s) { S.ereignis.push({ art: "schild", b, x, y, dx: x - s.x, dy: y - s.y }); weg = true; break; }
            const d = best;
            if (d.art === "stein") { S.ereignis.push({ art: "stein", b, d, x, y }); weg = true; break; }
            const dx = dingX(d, zeitSeit(S, d)), dy = dingY(d, zeitSeit(S, d));
            d.weg = true;
            if (d.art === "topf") { S.ereignis.push({ art: "topf", b, d, x: dx, y: dy }); schluss(S, "topf", dx, dy); return; }
            b.n += 1;
            const plus = b.n + (d.art === "gold" ? K.GOLD : 0);
            S.punkte += plus;
            S.aepfel += 1;
            S.mehr += b.n - 1;
            if (d.art === "gold") S.gold += 1;
            S.ereignis.push({ art: "treffer", b, d, n: b.n, plus, x: dx, y: dy });
          }
        }
        if (S.aus) return;
        if (!weg && !S.schuss && (bx < -5.6 || bx > 5.6 || by > 13.5 || by < 0.05)) { weg = true; S.ereignis.push({ art: "vorbei", b, x: bx, y: by }); }
        if (weg) { S.bolzen.splice(i, 1); i -= 1; }
      }
      for (let i = S.dinge.length - 1; i >= 0; i -= 1) if (S.dinge[i].weg) S.dinge.splice(i, 1);
    }

    function schussTreffer(S, b, ax, ay, bx, by) {
      const X = S.schuss, B = X.B;
      const z = zielOrt(S);
      const u = streift(ax - z.x, ay - z.y, bx - z.x, by - z.y, B.r + K.RB);
      if (u <= 1) {
        S.punkte += B.bonus; S.schuesse += 1; S.schussPunkte += B.bonus;
        X.phase = "jubel"; X.seit = S.tick;
        S.ereignis.push({ art: "meister", b, x: z.x, y: z.y, plus: B.bonus });
        return true;
      }
      if (bx > z.x + 0.45 || by < 0.05 || by > 13 || bx < -5) {
        S.ereignis.push({ art: "brett", b, x: Math.min(bx, z.x + 0.45), y: by, z });
        schluss(S, by < z.y ? "tief" : "daneben", bx, by);
        return true;
      }
      return false;
    }

    // Was am Boden ankommt: ein Apfel beendet die Runde, alles andere nicht.
    function fallen(S) {
      for (let i = S.dinge.length - 1; i >= 0; i -= 1) {
        const d = S.dinge[i], t = zeitSeit(S, d);
        if (t < 0.3 || dingY(d, t) > d.r * 0.7) continue;
        S.dinge.splice(i, 1);
        S.ereignis.push({ art: "boden", d, x: dingX(d, t), y: 0 });
        if (d.art === "apfel") { schluss(S, "boden", dingX(d, t), 0); return; }
      }
    }

    return {
      K, DT, PLAN, ORT, sinus, cosinus, klemm, lerp, wuerfel, schwere, drei, typVon, aktVon,
      dingX, dingY, bodenZeit, bolzenNeu, winkelAus, qAus, neueWelt, abschnitt, neuerLauf, schritt,
      zeitSeit, schildBei, zittern, zielOrt, streift, offen,
    };
  }

  // ---------------------------------------------------------------------------
  // Der Pilot: für Vorführung und Prüfung – und, mit Fehlern, als Spieler
  // ---------------------------------------------------------------------------
  function pilotBauen(kern) {
    const { K, DT, dingX, dingY, bolzenNeu } = kern;
    // art: sicht (s, so spät sieht er Neues), pause (s zwischen zwei Schüssen),
    // winkel (Grad Streuung), zeit (s Streuung beim Loslassen), halt
    // (Vorhalten: 1 = richtig), haltS (Streuung davon), mut (s, so lange
    // wartet er höchstens auf eine Linie), neu (s, die er für Neues mehr braucht).
    function pilotNeu(art = {}) {
      const p = { sicht: 0, pause: 0.32, winkel: 0, zeit: 0, halt: 1, haltS: 0, mut: 1.2, neu: 0, saat: 1, ...art };
      return { ...p, rnd: kern.wuerfel(Math.imul(p.saat, 2654435761) >>> 0), bereit: 0, los: null, q: kern.qAus(Math.PI / 2), schussAb: null, schussTick: 0, schussFehl: 0, kennt: new Set() };
    }
    // geduld: Einen einzelnen Apfel, der noch steigt, lässt er steigen – vielleicht kommt noch einer dazu.
    const norm = (p) => { const u = Math.max(1e-9, p.rnd()), v = p.rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); };

    // Wohin zielen, um d zu treffen, wenn in t Sekunden losgelassen wird?
    function winkelZu(S, d, t, halt = 1) {
      const jetzt = kern.zeitSeit(S, d) + t;
      let tau = 0.2, px = 0, py = 0;
      for (let i = 0; i < 4; i += 1) {
        const tt = jetzt + tau * halt;
        px = dingX(d, tt) - K.AX - 0.5 * S.wind * K.WB * tau * tau;
        py = dingY(d, tt) - K.AY + 0.5 * K.GB * tau * tau;
        tau = Math.max(0.01, (Math.sqrt(px * px + py * py) - K.LAUF) / K.V1);
      }
      if (dingY(d, jetzt + tau) < 0.4) return null;
      const w = Math.atan2(py, px);
      return w < -Math.PI / 2 ? w + 2 * Math.PI : w;
    }
    // Was trifft ein Bolzen in Richtung w, in t Sekunden losgelassen?
    function trifft(S, w, t, sicht) {
      const B = bolzenNeu(w, K.STUFEN, S.wind);
      const L = [];
      let sperre = 9;
      for (const d of S.dinge) {
        const t0 = kern.zeitSeit(S, d);
        if (t0 < sicht) continue;
        let best = 1e9, bt = 0;
        const R = d.r + (d.art === "topf" ? 0.3 : K.RB);
        for (let tau = 0; tau < 0.5; tau += 0.022) {
          const dx = dingX(B, tau) - dingX(d, t0 + t + tau), dy = dingY(B, tau) - dingY(d, t0 + t + tau);
          const a = dx * dx + dy * dy;
          if (a < best) { best = a; bt = tau; }
        }
        // Feiner nachsehen, wo es am nächsten war.
        if (best < 4) for (let tau = bt - 0.02, bis = bt + 0.02; tau <= bis; tau += 0.004) {
          const dx = dingX(B, tau) - dingX(d, t0 + t + tau), dy = dingY(B, tau) - dingY(d, t0 + t + tau);
          const a = dx * dx + dy * dy;
          if (a < best) { best = a; bt = tau; }
        }
        if (best < R * R * 0.85 && dingY(d, t0 + t + bt) > 0.3) L.push({ d, tau: bt });
      }
      if (S.A.schild) {
        for (let tau = 0.05; tau < 0.5; tau += 0.022) {
          const s = kern.schildBei(S, S.tick + Math.round((t + tau) / DT));
          const x = dingX(B, tau) - s.x, y = dingY(B, tau) - s.y;
          if (x > -s.hw - 0.1 && x < s.hw + 0.1 && y > -s.hh - 0.1 && y < s.hh + 0.1) { sperre = tau; break; }
        }
      }
      L.sort((a, b) => a.tau - b.tau);
      let n = 0, wert = 0;
      for (const { d, tau } of L) {
        if (tau > sperre || d.art === "stein") break;
        if (d.art === "topf") return { n: 0, wert: -99 };
        n += 1;
        wert += n + (d.art === "gold" ? 4 : 0);
      }
      return { n, wert };
    }

    // In jedem Schritt: { q, st, los }.
    function hand(S, p) {
      const ein = { q: p.q, st: K.STUFEN, los: false, zieht: Boolean(p.los) };
      const X = S.schuss;
      const jetzt = S.tick * DT;
      if (X) {
        p.los = null;
        if (X.phase !== "zielen" || X.weg) { p.bereit = jetzt + 0.25; p.schussAb = null; p.schussTick = 0; return ein; }
        const t = (S.tick - X.seit) * DT;
        if (p.schussAb === null) { p.schussAb = 1.1 + p.rnd() * 0.9; p.schussFehl = norm(p) * p.winkel * 0.45; }
        // Er zielt ruhig, sieht die Hand zittern und lässt los, wenn es passt.
        const z = kern.zielOrt(S);
        const dx = z.x - K.AX, dy = z.y - K.AY;
        const tau = (dx - K.LAUF) / K.V1;
        const w = Math.atan2(dy + 0.5 * K.GB * tau * tau, dx - 0.5 * S.wind * K.WB * tau * tau) + p.schussFehl * Math.PI / 180;
        p.q = kern.qAus(w);
        ein.q = p.q; ein.zieht = true;
        if (t < p.schussAb) return ein;
        const spaet = p.sicht > 0 ? 6 : 0;
        if (!p.schussTick && Math.abs(kern.zittern(S, S.tick - spaet)) < 0.012 + 0.001 * p.winkel) p.schussTick = S.tick + (p.zeit ? Math.round(Math.abs(norm(p)) * p.zeit / DT) : 0);
        if (p.schussTick && S.tick >= p.schussTick) { ein.los = true; p.schussTick = 0; }
        return ein;
      }
      // Ein beschlossener Schuss: ziehen, zielen, loslassen.
      if (p.los) {
        p.q = p.los.q; ein.q = p.q;
        if (S.tick >= p.los.tick) { ein.los = true; p.los = null; p.bereit = jetzt + p.pause * (0.8 + 0.4 * p.rnd()); }
        return ein;
      }
      if (jetzt < p.bereit || S.tick % 3) return ein;
      // Neues braucht beim ersten Mal länger.
      if (p.neu) for (const d of S.dinge) {
        const was = d.art === "apfel" ? d.von : d.art;
        if (!p.kennt.has(was)) { p.kennt.add(was); p.bereit = jetzt + p.neu; return ein; }
      }
      const ziele = S.dinge.filter((d) => (d.art === "apfel" || d.art === "gold") && kern.zeitSeit(S, d) >= p.sicht);
      if (!ziele.length) return ein;
      const vorlauf = 0.05;
      let not = 9;
      for (const d of ziele) if (d.art === "apfel") not = Math.min(not, kern.bodenZeit(d) - kern.zeitSeit(S, d));
      // Der beste Schuss in t Sekunden – und ob das Warten lohnt.
      const plan = (t, neben) => {
        let b = null;
        for (const d of ziele) {
          const w = winkelZu(S, d, t);
          if (w === null) continue;
          for (let j = -1; j <= 1; j += 1) {
            if (j && !neben) continue;
            const r = trifft(S, w + j * 0.045, t, p.sicht);
            const rest = kern.bodenZeit(d) - kern.zeitSeit(S, d);
            const wert = r.wert + (d.art === "apfel" ? Math.max(0, 1.6 - rest) * 2 : -0.5) - (j ? 0.05 : 0);
            if (r.n && (!b || wert > b.wert)) b = { wert, w: w + j * 0.045, n: r.n, d };
          }
        }
        return b;
      };
      const B = plan(vorlauf, true);
      let spaeter = 0;
      if (p.mut > 0 && not > 1.15) for (let t = vorlauf + 0.12; t < Math.min(p.mut, not - 1); t += 0.12) { const b = plan(t, false); if (b && b.n > spaeter) spaeter = b.n; }
      if (!B || (spaeter > B.n && not > 1.15)) return ein;
      if (p.geduld && B.n === 1 && not > 1.3 && ziele.length < 4 && kern.zeitSeit(S, B.d) < kern.bodenZeit(B.d) * p.geduld) return ein;
      // Der Fehler: Winkel, Vorhalten, Zeitpunkt.
      let w = B.w + (p.winkel ? norm(p) * p.winkel * Math.PI / 180 : 0);
      if (p.halt !== 1 || p.haltS) {
        const h = p.halt + norm(p) * p.haltS;
        const w1 = winkelZu(S, B.d, vorlauf, 1), w2 = winkelZu(S, B.d, vorlauf, h);
        if (w1 !== null && w2 !== null) w += w2 - w1;
      }
      const verz = vorlauf + (p.zeit ? norm(p) * p.zeit : 0);
      p.los = { q: kern.qAus(w), tick: S.tick + Math.max(0, Math.round(verz / DT)) };
      ein.zieht = true;
      return ein;
    }
    return { pilotNeu, hand, trifft, winkelZu };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const { klemm: clamp, lerp } = kern;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man den Schluss, bevor die Tafel kommt
  const TOT_PX = 9;               // so weit (CSS-Pixel) ziehen ist noch nichts: loslassen bricht ab
  const ZUG_VOLL = 66;            // hier ist die Armbrust ganz gespannt
  const TASTE_V0 = 0.7, TASTE_V1 = 3.4;   // so schnell drehen die Pfeiltasten (rad/s), am Anfang und gehalten
  const TASTE_SPANN = 0.26;       // so lange (s) spannt die Leertaste bis voll
  // Die Ansagen: Was neu kommt, steht kurz oben – einmal je Runde.
  const ANSAGEN = {
    paar: "Zwei auf einer Linie: 1 + 2 Punkte",
    werfer: "Hedwig wirft mit",
    korb: "Ein ganzer Korb!",
    gold: "Der goldene Apfel: +5 – er darf fallen",
    stein: "Steine: Daran prallt der Bolzen ab",
    fass: "Das Fass rollt",
    wind: "Wind! Schau auf die Fahnen",
    topf: "Pechtöpfe – nicht treffen!",
    schild: "Das Wirtshausschild fängt Bolzen",
    fenster: "Und jetzt aus den Lauben",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.apfelschuss", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    demo: null,             // vor dem Start: ein Lauf, der sich selbst vorführt
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit (s) – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    lupe: 0,                // so lange (s) läuft die Zeit noch langsamer (nach Mehrfachtreffern)
    hand: { q: 1023, st: 0, zieht: false },   // wohin die Armbrust zeigt, wie weit sie gespannt ist
    los: null,              // losgelassen – für den nächsten Schritt: { q, st }
    schauC: 0,              // beim Zuschauen: der Schuss in diesen drei Schritten
    probe: 0,               // was die Aufzeichnung in diesen drei Schritten bekommt (c)
    ort: { a: 90, b: 0, c: 0 },
    blick: 1,               // wohin Tell schaut: -1 links … 1 rechts
    sehne: 0,               // wie weit die Sehne im Bild gespannt ist
    rueck: 0,               // der Rückstoss
    szene: null,            // welches Plakat liegt: { art, akt, n }
    wechsel: null,          // ein Plakat verdrängt das andere: { zu, t0, x, y, dauer }
    w: Math.PI / 2,         // die Armbrust im Bild (rad, mit dem Zittern)
    bolzenDa: 1,            // wie weit der nächste Bolzen schon liegt
    laube: 0, knecht: 0,    // wie weit die Werfer in den Lauben und der Knecht da sind
    windBild: 0, windWeg: 0, wolkenWeg: 0,
    stecken: [],            // Bolzen, die im Schild oder im Stamm stecken
    fleck: null,            // der Apfel, der gefallen ist
    letzter: null,          // der letzte Schuss (für das Bild, bis das neue Plakat liegt)
    schreck: 0, sprung: 0,  // Walter erschrickt, Walter springt zur Seite (seit wann)
    apfelFall: null,        // Walters Apfel, wenn er herunterrollt
    stoss: 0,
    ansage: null,
    angesagt: new Set(),
    wort: null,             // das grosse Wort am Himmel: { text, t0, bis }
    jubel: 0,               // wie sehr das Volk jubelt (0 … 1)
    raunen: 0,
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
  let erstesMal = true;
  let zeiger = null;          // der Finger: { id, x0, y0, x, y }
  const tasten = { links: false, rechts: false, seit: 0, spannt: null, w: Math.PI / 2, zuletzt: -9 };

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
    if (state.demo) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  let klVolk = null, klWind = null, klHerz = null;
  function kulisseAn() {
    kulisseAus();
    klVolk = klang()?.kulisse?.("apfelschuss.volk", { laut: 0 }) || null;
    klWind = klang()?.kulisse?.("apfelschuss.wind", { laut: 0 }) || null;
    klHerz = klang()?.kulisse?.("apfelschuss.herz", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klVolk?.stop(); klWind?.stop(); klHerz?.stop();
    klVolk = null; klWind = null; klHerz = null;
  }
  function klangTakt() {
    if (!klVolk && !klWind && !klHerz) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const still = S.schuss && S.schuss.phase !== "jubel";
    // Das Volk: raunt, wenn ein Apfel tief fällt, jubelt nach Mehrfachtreffern, schweigt beim Schuss.
    klVolk?.laut?.(state.phase === "ende" ? 0 : still ? 0.02 : 0.16 + 0.55 * state.jubel + 0.3 * state.raunen);
    klVolk?.setze?.(clamp(0.35 + 0.6 * state.jubel + 0.3 * state.raunen, 0, 1));
    const w = Math.abs(S.wind);
    klWind?.laut?.(laeuft && w > 0.1 ? clamp(0.12 + w * 0.16, 0, 0.55) : 0);
    klWind?.setze?.(clamp(0.25 + w * 0.2, 0, 1));
    const t = still && S.schuss.phase === "zielen" ? (S.tick - S.schuss.seit) * kern.DT : 0;
    klHerz?.laut?.(laeuft && still ? 0.9 : 0);
    klHerz?.setze?.(clamp(0.3 + t * 0.08, 0, 1));
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Zwei Ansichten desselben Platzes, beide in CSS-Bildpunkten: der Markt
  // (Tell in der Mitte, das Feld K.XM links und rechts, K.YM hoch) und der
  // Platz beim Schuss (Tell links, Walter rechts, näher heran). mc: Bildpunkte
  // je Meter; ox, oy: wo (0, 0) liegt; L, R, T, B: was zu sehen ist (m).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, pw: 0, ph: 0, hoch: false, markt: null, schuss: new Map() };

  function buildPlatz() {
    const platz = shell.el("div", "aps-platz");
    feld = shell.el("div", "aps-feld");
    canvas = document.createElement("canvas");
    canvas.className = "aps-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d", { alpha: false });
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

  function ansicht(mc, ox, oy) {
    return { mc, ox, oy, L: -ox / mc, R: (view.cssW - ox) / mc, T: oy / mc, B: -(view.cssH - oy) / mc, frei: view.frei / mc, hoch: view.hoch };
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    let dpr = shellApi.bildpunkte(cssW, cssH, 2);
    // Mehr als gut drei Millionen Bildpunkte bringt niemandem etwas.
    dpr = Math.round(Math.max(1, Math.min(dpr, Math.sqrt(3.4e6 / (cssW * cssH)))) * 100) / 100;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher, pw: Math.round(cssW * dpr), ph: Math.round(cssH * dpr) });
    view.hoch = cssH - frei > cssW * 1.12;
    let mc, oy;
    if (view.hoch) {
      // Hochkant trägt die Breite das Feld; unter Tell bleibt der Platz für den Finger.
      mc = Math.min(cssW / 10.3, (cssH - frei - sicher) / 16.2);
      oy = Math.min(Math.max(frei + 12.6 * mc, cssH * 0.655), cssH - sicher - 3 * mc);
    } else {
      mc = Math.min((cssH - frei - sicher) / 13.7, cssW / 11);
      oy = cssH - sicher - 1.75 * mc;
    }
    view.markt = ansicht(mc, cssW / 2, oy);
    view.schuss.clear();
    canvas.width = view.pw;
    canvas.height = view.ph;
    plakateLeeren();
    bilderLeeren();
  }

  // Die Ansicht beim n-ten Schuss: so nahe heran, dass Tell und Walter ins Bild passen.
  function ansichtSchuss(n) {
    if (!view.schuss.has(n)) {
      const D = Math.min(8.1, 6.5 + 0.45 * n);
      const { cssW, cssH, frei, sicher } = view;
      const mc = view.hoch ? cssW / (D + 3.3) : Math.min(cssW / (D + 4.4), (cssH - frei - sicher) / 8.4);
      const oy = view.hoch ? Math.min(view.markt.oy, cssH - sicher - 3 * mc) : cssH - sicher - 1.35 * mc;
      view.schuss.set(n, ansicht(mc, cssW / 2 - (D * 0.5 + (view.hoch ? -0.05 : 0.1)) * mc, oy));
    }
    return view.schuss.get(n);
  }
  const ansichtVon = (sz) => (sz.art === "schuss" ? ansichtSchuss(sz.n) : view.markt);

  // Die Ansicht, in der gerade gezeichnet wird, und ihre Umrechnung in Bildpunkte.
  let V = null;
  const X = (x) => (V.ox + x * V.mc) * view.dpr;
  const Y = (y) => (V.oy - y * V.mc) * view.dpr;
  const M = (m) => m * V.mc * view.dpr;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // ---------------------------------------------------------------------------
  // Farben: jedes Plakat hat seine eigenen paar Druckfarben
  // ---------------------------------------------------------------------------
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const misch = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const css = (c, al = 1) => (al >= 1 ? `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})` : `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${al})`);
  const CREME = "#fdf0d0";
  const TINTE = "#14203a";
  const ROT = "#e2261c", ROT_S = "#a5121b", ROT_L = "#ff6a4a";
  const GOLD = "#ffc62e", GOLD_S = "#c07f12";

  // Die Plakate. himmel, band: der Himmel und sein heller Streifen am Fuss;
  // strahl: die Sonnenstrahlen; berg L/M/S/D: Licht, Halbton, Schatten, tiefer
  // Schatten; schnee L/S; wald; stadt L/S, dach L/S; bau L/S: die Häuser
  // vorne am Rand; boden, licht, schatten, fuge; volk: die Menge vorne, mitte:
  // hinten; fig: wie die Figuren eingefärbt sind (Farbe, Anteil im Licht, im
  // Schatten); fenster: brennendes Licht.
  const PLAKATE = [
    { // Gold: der Nachmittag, mit dem alles beginnt.
      wort: "ALTDORF", himmel: "#f3b13c", band: "#f8cf73", strahl: "#f7c258", sonne: "#fff0bd", sx: -2.6, sy: 8.6, sr: 1.35,
      fernL: "#f3c98a", fernS: "#8fa6a0", bergL: "#fbe3b4", bergM: "#d9a877", bergS: "#2f6d84", bergD: "#1d4a66", schneeL: "#fff8e6", schneeS: "#8fc0cc",
      dunst: "#fbdc98", wald: "#1f5560", wald2: "#16414f", stadtL: "#fbe6b8", stadtS: "#c39267", dachL: "#4f7f86", dachS: "#24505f", bauL: "#2b5966", bauS: "#17374a", holz: "#0f2839",
      boden: "#e2b671", licht: "#f3d08c", schatten: "#b98550", fuge: "#a87443", volk: "#13283c", mitteL: "#7a5b52", mitteS: "#3b3f52", fenster: null, fensterAus: "#2c4c5c",
      fig: "#f3b13c", figL: 0.05, figS: 0.3, wetter: null,
    },
    { // Abend: Alpenglühen, die Fackeln brennen.
      wort: "ABEND", himmel: "#2b5f86", band: "#e9a48c", strahl: null, sonne: null, sx: 3.1, sy: 10.2, sr: 0,
      fernL: "#c98f97", fernS: "#4d6a92", bergL: "#ffc3a2", bergM: "#c98291", bergS: "#2f4a78", bergD: "#1d3059", schneeL: "#ffe3cb", schneeS: "#7d9cc4",
      dunst: "#d9a0a4", wald: "#1b335a", wald2: "#142749", stadtL: "#c99a90", stadtS: "#4c4f78", dachL: "#3b4d7a", dachS: "#223258", bauL: "#22325a", bauS: "#141f42", holz: "#0d1631",
      boden: "#6d6690", licht: "#d99a6c", schatten: "#3f4270", fuge: "#4c4c7c", volk: "#0e1734", mitteL: "#56507c", mitteS: "#262c56", fenster: "#ffd36a", fensterAus: "#1a2850",
      fig: "#3b4a80", figL: 0.12, figS: 0.45, wetter: null, sterne: 26, fackeln: true,
    },
    { // Mondnacht.
      wort: "NACHT", himmel: "#10204a", band: "#28508a", strahl: null, sonne: "#fdf3cf", sx: -1.9, sy: 8.9, sr: 2.1, mond: true,
      fernL: "#3f69a6", fernS: "#1d3a72", bergL: "#9fc3e6", bergM: "#5f8ac0", bergS: "#1d3870", bergD: "#122650", schneeL: "#e6f2fb", schneeS: "#4f7fb8",
      dunst: "#33609c", wald: "#0f2148", wald2: "#0a1838", stadtL: "#6c8fc2", stadtS: "#22376c", dachL: "#2c4b86", dachS: "#152a58", bauL: "#142752", bauS: "#0b1737", holz: "#060f27",
      boden: "#2c4a80", licht: "#7ea4cf", schatten: "#182c5a", fuge: "#1d3466", volk: "#060d24", mitteL: "#2d4378", mitteS: "#101e45", fenster: "#ffd563", fensterAus: "#10204a",
      fig: "#24407c", figL: 0.22, figS: 0.55, wetter: null, sterne: 90, fackeln: true,
    },
    { // Föhnsturm: gelber Himmel unter einer violetten Wolkenwand.
      wort: "FÖHN", himmel: "#d8a62c", band: "#f4dc83", strahl: "#e3b746", sonne: null, sx: 0, sy: 5, sr: 0,
      fernL: "#9a8fb0", fernS: "#5d5488", bergL: "#e8d5c8", bergM: "#a487a6", bergS: "#54407c", bergD: "#36285a", schneeL: "#fdf4e2", schneeS: "#8d7db4",
      dunst: "#f0d68a", wald: "#33305e", wald2: "#25234a", stadtL: "#e9cf95", stadtS: "#6e5a80", dachL: "#574a80", dachS: "#372f5e", bauL: "#392f5c", bauS: "#221b40", holz: "#17122e",
      boden: "#b99a62", licht: "#ead08a", schatten: "#6f5a72", fuge: "#83695f", volk: "#1a1433", mitteL: "#6a547a", mitteS: "#35294f", fenster: "#ffe07a", fensterAus: "#2a2248",
      fig: "#6a4f7c", figL: 0.12, figS: 0.35, wetter: "laub", wolken: ["#a693c4", "#7d6aa8", "#584787", "#3f3168"],
    },
    { // Schnee.
      wort: "SCHNEE", himmel: "#a9c6d2", band: "#e2edee", strahl: null, sonne: null, sx: 0, sy: 9, sr: 0,
      fernL: "#dfe9ea", fernS: "#93b2c0", bergL: "#fbfdfb", bergM: "#c3d7de", bergS: "#5b8ba3", bergD: "#3a6680", schneeL: "#ffffff", schneeS: "#a6c5d3",
      dunst: "#eef4f3", wald: "#3b6673", wald2: "#2a4f5d", stadtL: "#e8e2d2", stadtS: "#7d9aa6", dachL: "#fbfdfc", dachS: "#b9ced6", bauL: "#355a6b", bauS: "#21404f", holz: "#162f3c",
      boden: "#e6eef0", licht: "#ffffff", schatten: "#a9c3cf", fuge: "#b8ced7", volk: "#17303f", mitteL: "#5d7c8a", mitteS: "#35525f", fenster: "#ffd266", fensterAus: "#2a4b5b",
      fig: "#7ea3b4", figL: 0.08, figS: 0.35, wetter: "schnee", weiss: true,
    },
    { // Nordlicht.
      wort: "NORDLICHT", himmel: "#0b2b3a", band: "#1b6b66", strahl: null, sonne: null, sx: 0, sy: 9, sr: 0,
      fernL: "#2e8a7c", fernS: "#14504f", bergL: "#a8f0c8", bergM: "#4fb596", bergS: "#175656", bergD: "#0d3a40", schneeL: "#e6fff0", schneeS: "#3f9f90",
      dunst: "#1f756c", wald: "#0b333b", wald2: "#07252d", stadtL: "#6fbfa4", stadtS: "#184f54", dachL: "#d4f5e2", dachS: "#3f8a82", bauL: "#0d3840", bauS: "#07232b", holz: "#04171d",
      boden: "#2c7a74", licht: "#8fe0bd", schatten: "#124449", fuge: "#175257", volk: "#041820", mitteL: "#1f6463", mitteS: "#0b3238", fenster: "#ffe07a", fensterAus: "#0a2c36",
      fig: "#1f7a72", figL: 0.18, figS: 0.5, wetter: "schnee", weiss: true, sterne: 90, polar: ["#2fd39a", "#7df0b8", "#1c9d8f", "#b9ffd9"], fackeln: true,
    },
    { // Morgen: Minze und Aprikose.
      wort: "MORGEN", himmel: "#8fd0c0", band: "#fbe3b0", strahl: "#a5dac9", sonne: "#fff6d6", sx: 2.9, sy: 7.4, sr: 1.5,
      fernL: "#fbd6a6", fernS: "#7db0b6", bergL: "#fff0d2", bergM: "#f0bd94", bergS: "#4a8aa0", bergD: "#2f6880", schneeL: "#ffffff", schneeS: "#a4d2dc",
      dunst: "#fdeac4", wald: "#2f7276", wald2: "#205a60", stadtL: "#fff0cc", stadtS: "#d2a07c", dachL: "#5b9aa0", dachS: "#2f6a78", bauL: "#2f6572", bauS: "#1d4654", holz: "#12323f",
      boden: "#efcf98", licht: "#fff0c4", schatten: "#c49a72", fuge: "#c09a70", volk: "#173747", mitteL: "#8a7568", mitteS: "#476068", fenster: null, fensterAus: "#34606c",
      fig: "#f0bd94", figL: 0.05, figS: 0.25, wetter: null,
    },
  ];
  // Der Schuss: zwei Farben, Tinte und Papier – nur der Apfel bleibt rot. Und
  // der Markt in denselben zwei Farben, für die ersten Augenblicke.
  const ZWEI = {
    wort: "", zwei: true, himmel: "#1a2c50", band: "#2b426e", strahl: "#223760", sonne: CREME, sx: -2.6, sy: 8.6, sr: 1.35,
    fernL: "#4c6390", fernS: "#2b426e", bergL: "#e9ddc0", bergM: "#93a0b4", bergS: "#2b426e", bergD: "#1a2c50", schneeL: CREME, schneeS: "#7c8fae",
    dunst: "#3a5280", wald: "#142242", wald2: "#0f1a35", stadtL: "#d9cfb6", stadtS: "#4c6390", dachL: "#4c6390", dachS: "#22365f", bauL: "#142242", bauS: "#0c1530", holz: "#070e22",
    boden: "#8794ac", licht: "#e2d8bf", schatten: "#4c6390", fuge: "#5f7296", volk: "#070e22", mitteL: "#22365f", mitteS: "#142242", fenster: null, fensterAus: "#0f1a35",
    fig: "#1a2c50", figL: 0, figS: 0, wetter: null,
  };
  const farbenVon = (sz) => (sz.art === "schuss" || sz.akt < 0 ? ZWEI : PLAKATE[sz.akt < PLAKATE.length ? sz.akt : 1 + ((sz.akt - 1) % (PLAKATE.length - 1))]);

  // Die Farben der Figuren in einem Plakat: im Licht und im Schatten. Auf den
  // zweifarbigen Blättern wird jede Farbe zu ihrer Helligkeit.
  let P = PLAKATE[0];
  const gefaerbt = new Map();
  function faerbe(hex, schatten) {
    let m = gefaerbt.get(P);
    if (!m) { m = new Map(); gefaerbt.set(P, m); }
    const schl = schatten ? `${hex}s` : hex;
    let c = m.get(schl);
    if (!c) {
      let f = rgb(hex);
      if (schatten) f = misch(f, [20, 24, 52], 0.34);
      if (P.zwei) {
        const l = (f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11) / 255;
        f = misch([16, 27, 54], rgb(CREME), clamp(l * 1.25 - 0.1, 0, 1));
      } else f = misch(f, rgb(P.fig), schatten ? P.figS : P.figL);
      c = css(f);
      m.set(schl, c);
    }
    return c;
  }
  const HL = (hex) => faerbe(hex, false);
  const DK = (hex) => faerbe(hex, true);

  // ---------------------------------------------------------------------------
  // Formen (in Metern, y nach oben – die Leinwand ist entsprechend gestellt)
  // ---------------------------------------------------------------------------
  function weg(x, p) {
    x.beginPath();
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.closePath();
  }
  function fl(x, farbe, p) { x.fillStyle = farbe; weg(x, p); x.fill(); }
  function rund(x, farbe, cx, cy, r, r2 = r) { x.fillStyle = farbe; x.beginPath(); x.ellipse(cx, cy, r, r2, 0, 0, TAU); x.fill(); }
  function strich(x, farbe, b, p, kappe = "round") {
    x.strokeStyle = farbe; x.lineWidth = b; x.lineCap = kappe; x.lineJoin = "round";
    x.beginPath(); x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.stroke();
  }
  // Eine Linie, die im Zickzack läuft: jede Strecke in n Stücke, dazwischen
  // bis amp quer verschoben – so sieht Fels aus, mit der Schere geschnitten.
  function zacken(p, n, amp, r) {
    const raus = [p[0], p[1]];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      for (let j = 1; j <= n; j += 1) {
        const u = j / n + (j < n ? (r() - 0.5) * 0.5 / n : 0), q = j < n ? (r() - 0.5) * 2 * amp * Math.min(1, l) : 0;
        raus.push(ax + (bx - ax) * u + nx * q, ay + (by - ay) * u + ny * q);
      }
    }
    return raus;
  }
  const umgekehrt = (p) => { const raus = []; for (let i = p.length - 2; i >= 0; i -= 2) raus.push(p[i], p[i + 1]); return raus; };

  // Ein Buchstabe als dicke Striche in einem Kasten der Höhe 1: grosse,
  // gerade Plakatschrift. Jede Form: [Breite, Züge …].
  const SCHRIFT = {
    A: [0.8, [0, 0, 0.29, 1, 0.51, 1, 0.8, 0], [0.12, 0.32, 0.68, 0.32]], B: [0.6, [0, 0, 0, 1, 0.38, 1, 0.54, 0.86, 0.54, 0.68, 0.38, 0.54, 0, 0.54], [0.38, 0.54, 0.6, 0.38, 0.6, 0.16, 0.42, 0, 0, 0]],
    C: [0.68, [0.68, 0.86, 0.5, 1, 0.2, 1, 0, 0.8, 0, 0.2, 0.2, 0, 0.5, 0, 0.68, 0.14]], D: [0.68, [0, 0.5, 0, 1, 0.42, 1, 0.68, 0.76, 0.68, 0.24, 0.42, 0, 0, 0, 0, 0.5]],
    E: [0.52, [0.52, 1, 0, 1, 0, 0, 0.52, 0], [0, 0.52, 0.42, 0.52]], F: [0.5, [0.5, 1, 0, 1, 0, 0], [0, 0.52, 0.42, 0.52]],
    G: [0.7, [0.68, 0.86, 0.5, 1, 0.2, 1, 0, 0.8, 0, 0.2, 0.2, 0, 0.5, 0, 0.7, 0.18, 0.7, 0.46, 0.4, 0.46]], H: [0.66, [0, 0, 0, 1], [0.66, 0, 0.66, 1], [0, 0.52, 0.66, 0.52]],
    I: [0.02, [0.01, 0, 0.01, 1]], L: [0.48, [0, 1, 0, 0, 0.48, 0]], M: [0.86, [0, 0, 0, 1, 0.43, 0.34, 0.86, 1, 0.86, 0]], N: [0.68, [0, 0, 0, 1, 0.68, 0, 0.68, 1]],
    O: [0.76, [0, 0.5, 0, 0.78, 0.22, 1, 0.54, 1, 0.76, 0.78, 0.76, 0.22, 0.54, 0, 0.22, 0, 0, 0.22, 0, 0.5]], R: [0.62, [0, 0, 0, 1, 0.4, 1, 0.6, 0.84, 0.6, 0.62, 0.4, 0.46, 0, 0.46], [0.34, 0.46, 0.62, 0]],
    S: [0.6, [0.58, 0.86, 0.42, 1, 0.16, 1, 0, 0.86, 0, 0.68, 0.14, 0.55, 0.46, 0.46, 0.6, 0.32, 0.6, 0.14, 0.44, 0, 0.16, 0, 0, 0.14]], T: [0.64, [0, 1, 0.64, 1], [0.32, 1, 0.32, 0]],
  };
  SCHRIFT["Ö"] = [...SCHRIFT.O, [0.24, 1.22, 0.25, 1.22], [0.51, 1.22, 0.52, 1.22]];
  const LUECKE = 0.4;
  // L und T rücken zusammen, sonst klafft dazwischen ein Loch.
  const nach = (t, i) => SCHRIFT[t[i]][0] + LUECKE - (t[i] === "L" && t[i + 1] === "T" ? 0.2 : 0);
  const wortBreite = (t) => [...t].reduce((b, _, i) => b + nach(t, i), -LUECKE);

  // ---------------------------------------------------------------------------
  // Das Plakat: der Markt
  // ---------------------------------------------------------------------------
  // Jede Funktion mit * malt ein Stück und gibt dann ab (yield) – so verteilt
  // malTakt ein ganzes Blatt auf viele Bilder, ohne dass eines davon stockt.
  function* himmelMalen(x, A, r) {
    const h = A.T + 1;
    x.fillStyle = P.himmel;
    x.fillRect(A.L - 1, A.B - 1, A.R - A.L + 2, A.T - A.B + 2);
    yield;
    if (P.strahl) {
      const n = 13;
      for (let i = 0; i < n; i += 1) {
        if (i % 4 === 3) yield;
        x.fillStyle = P.strahl;
        const w = 0.12 + (i / n) * TAU, b = TAU / n / 2;
        x.beginPath(); x.moveTo(P.sx, P.sy);
        x.lineTo(P.sx + Math.cos(w) * 34, P.sy + Math.sin(w) * 34); x.lineTo(P.sx + Math.cos(w + b) * 34, P.sy + Math.sin(w + b) * 34);
        x.closePath(); x.fill();
      }
      yield;
    }
    if (P.sterne) {
      for (let i = 0; i < P.sterne * (A.hoch ? 1 : 1.8); i += 1) {
        const sx = lerp(A.L, A.R, r()), sy = lerp(5, h, Math.sqrt(r())), s = 0.025 + r() * r() * 0.07;
        x.fillStyle = i % 5 ? CREME : "#ffe08a";
        if (s > 0.06) fl(x, x.fillStyle, [sx - s * 2.2, sy, sx - s * 0.4, sy + s * 0.4, sx, sy + s * 2.2, sx + s * 0.4, sy + s * 0.4, sx + s * 2.2, sy, sx + s * 0.4, sy - s * 0.4, sx, sy - s * 2.2, sx - s * 0.4, sy - s * 0.4]);
        else { x.beginPath(); x.arc(sx, sy, s, 0, TAU); x.fill(); }
      }
      yield;
    }
    if (P.polar) {
      // Vorhänge aus Licht: senkrechte Bahnen mit gewelltem Saum.
      P.polar.forEach((c, i) => {
        const y0 = 6.2 + i * 1.25, oben = [], unten = [];
        for (let u = 0; u <= 28; u += 1) {
          const px = lerp(A.L - 1, A.R + 1, u / 28), w = Math.sin(px * 0.55 + i * 1.9) * 0.9 + Math.sin(px * 1.3 + i) * 0.35;
          unten.push(px, y0 + w); oben.push(px, y0 + w + 1.5 + 1.3 * Math.abs(Math.sin(px * 0.9 + i * 2.2)) + (u % 2) * 0.35);
        }
        x.globalAlpha = i === 3 ? 0.55 : 0.7;
        fl(x, c, [...unten, ...umgekehrt(oben)]);
        x.globalAlpha = 1;
      });
      yield;
    }
    if (P.sonne) {
      if (!P.mond) { rund(x, P.band, P.sx, P.sy, P.sr * 1.28); rund(x, P.sonne, P.sx, P.sy, P.sr); }
      else {
        rund(x, css(misch(rgb(P.himmel), rgb(P.sonne), 0.16)), P.sx, P.sy, P.sr * 1.5);
        rund(x, css(misch(rgb(P.himmel), rgb(P.sonne), 0.32)), P.sx, P.sy, P.sr * 1.22);
        rund(x, P.sonne, P.sx, P.sy, P.sr);
        const f = css(misch(rgb(P.sonne), rgb(P.himmel), 0.16));
        rund(x, f, P.sx - 0.6, P.sy + 0.5, 0.42, 0.36); rund(x, f, P.sx + 0.55, P.sy + 0.85, 0.24); rund(x, f, P.sx + 0.2, P.sy - 0.55, 0.52, 0.4); rund(x, f, P.sx - 0.95, P.sy - 0.6, 0.22);
      }
      yield;
    }
    // Der helle Streifen am Fuss des Himmels.
    const b = [A.L - 1, 2];
    for (let u = 0; u <= 16; u += 1) b.push(lerp(A.L - 1, A.R + 1, u / 16), 5.6 + Math.sin(u * 1.7) * 0.25 + (u % 2) * 0.18);
    b.push(A.R + 1, 2);
    fl(x, P.band, b);
    if (P.wolken) {
      // Die Föhnmauer: eine Wand aus runden Wolken über den Gipfeln.
      P.wolken.forEach((c, i) => {
        const y0 = lerp(9.9, A.T - A.frei * 0.6, i / P.wolken.length);
        x.fillStyle = c;
        x.beginPath(); x.moveTo(A.L - 1, A.T + 2); x.lineTo(A.L - 1, y0);
        let px = A.L - 1;
        while (px < A.R + 1) { const w = 1.1 + r() * 1.7; x.ellipse(px + w / 2, y0 + 0.25 * r(), w / 2, 0.45 + r() * 0.4, 0, Math.PI, 0, false); px += w; }
        x.lineTo(A.R + 1, A.T + 2); x.closePath(); x.fill();
      });
      yield;
    }
  }

  // Ein Berg aus zwei Flächen, Licht und Schatten, getrennt vom Grat; darauf
  // Schnee mit gezacktem Saum und Rinnen, die vom Grat hinunterlaufen.
  function* bergMalen(x, r, o) {
    const { links, rechts, grat, sx, sy, fy } = o;
    const zl = zacken(links, 3, 0.16, r), zr = zacken(rechts, 3, 0.16, r), zg = zacken(grat, 2, 0.14, r);
    fl(x, o.L, [...zl, ...zg]);
    fl(x, o.S, [...zr, ...umgekehrt(zg)]);
    x.save();
    weg(x, [...zl, ...zr]);
    x.clip();
    yield;
    // Schnee: von oben bis zur Schneegrenze.
    if (o.schnee) {
      const saum = (xa, xb, y0) => {
        const p = []; const n = Math.max(4, Math.round(Math.abs(xb - xa) / 0.34));
        for (let i = 0; i <= n; i += 1) p.push(lerp(xa, xb, i / n), y0 + (i % 2 ? -1 : 0.25) * (0.35 + r() * 0.75));
        return p;
      };
      const gx = (y) => { for (let i = 0; i + 3 < zg.length; i += 2) if (y <= zg[i + 1] && y >= zg[i + 3]) return lerp(zg[i], zg[i + 2], (zg[i + 1] - y) / (zg[i + 1] - zg[i + 3] || 1)); return sx; };
      const oben = []; for (let i = 0; i < zg.length && zg[i + 1] > o.schnee; i += 2) oben.push(zg[i], zg[i + 1]);
      fl(x, o.schneeL, [sx - 9, o.schnee + 0.4, ...saum(sx - 9, gx(o.schnee), o.schnee), ...umgekehrt(oben), sx - 9, sy + 3]);
      fl(x, o.schneeS, [...saum(sx + 9, gx(o.schnee), o.schnee + 0.35), ...umgekehrt(oben), sx + 9, sy + 3]);
      yield;
    }
    // Die Rinnen: auf der Lichtseite Halbton, auf der Schattenseite tiefer.
    const rinne = (px, py, lang, breit, richt, farbe, al) => {
      const p = [px, py]; let cx = px, cy = py; const n = 4 + Math.floor(r() * 3);
      for (let i = 1; i <= n; i += 1) { cx += (lang / n) * richt * (0.4 + r() * 0.9); cy -= lang / n; p.push(cx + (i % 2 ? 0.1 : -0.12), cy); }
      p.push(cx + breit * (0.6 + r() * 0.6), cy + lang * 0.06);
      p.push(lerp(px, cx, 0.55) + breit * 0.75, lerp(py, cy, 0.5));
      x.globalAlpha = al; fl(x, farbe, p); x.globalAlpha = 1;
    };
    for (let i = 0; i < zl.length - 2; i += 2) {
      const u = i / zl.length;
      if (r() < 0.62) rinne(zl[i] + 0.05, zl[i + 1], (zl[i + 1] - fy) * (0.35 + r() * 0.4), 0.35 + 0.55 * r() + u * 0.2, 0.42, o.M, 0.92);
    }
    yield;
    for (let i = 2; i < zg.length - 2; i += 2) {
      if (r() < 0.8) rinne(zg[i], zg[i + 1], (zg[i + 1] - fy) * (0.3 + r() * 0.3), 0.3 + r() * 0.5, -0.55, o.M, 0.92);
      if (r() < 0.75) rinne(zg[i] + 0.1, zg[i + 1], (zg[i + 1] - fy) * (0.3 + r() * 0.35), 0.4 + r() * 0.6, 0.75, o.D, 0.9);
    }
    yield;
    for (let i = 0; i < zr.length - 2; i += 2) if (r() < 0.55) rinne(zr[i] - 0.5, zr[i + 1] - 0.1, (zr[i + 1] - fy) * (0.3 + r() * 0.4), 0.3 + r() * 0.5, 0.35, r() < 0.4 ? o.schneeS || o.M : o.D, 0.85);
    x.restore();
    yield;
  }

  function tannen(x, r, farbe, x0, x1, y0, h, weit) {
    x.fillStyle = farbe;
    x.beginPath(); x.moveTo(x0, y0 - 3);
    for (let px = x0; px < x1; px += weit) {
      const hh = h * (0.6 + r() * 0.6), yy = y0 + Math.sin(px * 0.5) * 0.25, b = weit * 0.62;
      x.lineTo(px - b * 0.2, yy); x.lineTo(px + b * 0.45, yy + hh * 0.5); x.lineTo(px + b * 0.3, yy + hh * 0.5); x.lineTo(px + b * 0.8, yy + hh);
      x.lineTo(px + b * 1.3, yy + hh * 0.5); x.lineTo(px + b * 1.15, yy + hh * 0.5); x.lineTo(px + b * 1.8, yy);
    }
    x.lineTo(x1, y0 - 3); x.closePath(); x.fill();
  }

  function fensterMalen(x, r, fx, fy, b, h, licht = 0.6, laden = null) {
    if (laden) { x.fillStyle = laden; x.fillRect(fx - b * 0.95, fy, b * 0.4, h); x.fillRect(fx + b * 0.55, fy, b * 0.4, h); }
    x.fillStyle = P.fenster && r() < licht ? P.fenster : P.fensterAus;
    x.fillRect(fx - b / 2, fy, b, h);
    x.fillStyle = P.holz;
    x.fillRect(fx - 0.02 * b / 0.3, fy, 0.04 * b / 0.3, h); x.fillRect(fx - b / 2, fy + h * 0.55, b, 0.04 * b / 0.3);
  }

  // Ein Haus der hinteren Reihe: Giebel im Licht, Seite im Schatten.
  function haus(x, r, hx, b, h, dh, o = {}) {
    const y0 = 0.7, s = o.seite ?? b * 0.4;
    fl(x, P.stadtL, [hx, y0, hx, h, hx + b / 2, h + dh, hx + b, h, hx + b, y0]);
    fl(x, P.stadtS, [hx + b, y0, hx + b, h, hx + b + s, h, hx + b + s, y0]);
    if (o.riegel) {
      const f = P.stadtS;
      strich(x, f, 0.07, [hx, h, hx + b, h], "butt"); strich(x, f, 0.07, [hx, h * 0.55, hx + b, h * 0.55], "butt");
      strich(x, f, 0.06, [hx + b * 0.33, y0, hx + b * 0.33, h], "butt"); strich(x, f, 0.06, [hx + b * 0.67, y0, hx + b * 0.67, h], "butt");
      strich(x, f, 0.06, [hx, h * 0.55, hx + b * 0.33, h], "butt"); strich(x, f, 0.06, [hx + b, h * 0.55, hx + b * 0.67, h], "butt"); strich(x, f, 0.06, [hx + b / 2, h, hx + b / 2, h + dh], "butt");
    }
    const n = Math.max(1, Math.round(b / 0.75));
    for (let y = y0 + 0.35; y < h - 0.35; y += 0.85) for (let i = 0; i < n; i += 1) fensterMalen(x, r, hx + b * (i + 0.5) / n, y, 0.24, 0.36, 0.55);
    // Das Dach steht vor und wirft einen Schatten.
    fl(x, P.dachS, [hx - 0.18, h - 0.14, hx + b / 2, h + dh + 0.02, hx + b + 0.18, h - 0.14, hx + b + 0.02, h - 0.14, hx + b / 2, h + dh - 0.2, hx - 0.02, h - 0.14]);
    fl(x, P.dachL, [hx + b / 2, h + dh + 0.02, hx + b / 2 + s, h + dh + 0.02, hx + b + s + 0.14, h - 0.14, hx + b + 0.18, h - 0.14]);
    if (o.kamin) { x.fillStyle = P.stadtS; x.fillRect(hx + b * 0.8, h + dh * 0.55, 0.22, 0.7); }
  }

  // Die Kirche St. Martin: ein Turm mit langem, spitzem Helm.
  function kirche(x, kx, s) {
    const f = (p) => p.map((v, i) => (i % 2 ? 0.7 + v * s : kx + v * s));
    fl(x, P.stadtL, f([0.3, 0, 0.3, 2.1, 2.5, 2.1, 2.5, 0])); fl(x, P.dachL, f([0.3, 2.1, 0.8, 3.0, 2.4, 3.0, 2.7, 2.1]));
    fl(x, P.stadtL, f([-0.45, 0, -0.45, 4.1, 0.08, 4.1, 0.08, 0])); fl(x, P.stadtS, f([0.08, 0, 0.08, 4.1, 0.45, 4.1, 0.45, 0]));
    fl(x, P.dachS, f([-0.56, 4.1, 0.56, 4.1, 0.5, 4.28, -0.5, 4.28]));
    fl(x, P.dachL, f([-0.5, 4.28, 0, 7.1, 0.1, 4.28])); fl(x, P.dachS, f([0.1, 4.28, 0, 7.1, 0.5, 4.28]));
    rund(x, P.sonne || P.fenster || CREME, kx, 0.7 + 7.2 * s, 0.09 * s);
    rund(x, P.stadtS, kx - 0.16 * s, 0.7 + 3.55 * s, 0.25 * s); rund(x, P.schneeL, kx - 0.16 * s, 0.7 + 3.55 * s, 0.19 * s);
    strich(x, P.holz, 0.04 * s, f([-0.16, 3.55, -0.16, 3.68]), "butt"); strich(x, P.holz, 0.04 * s, f([-0.16, 3.55, -0.06, 3.5]), "butt");
    x.fillStyle = P.fensterAus; for (const u of [-0.32, -0.1]) { x.beginPath(); x.ellipse(kx + (u + 0.06) * s, 0.7 + 2.8 * s, 0.07 * s, 0.24 * s, 0, 0, TAU); x.fill(); }
  }

  // Das Türmli auf dem Platz, mit seinem Wandbild.
  function tuermli(x, r, tx, s) {
    const f = (p) => p.map((v, i) => (i % 2 ? 0.7 + v * s : tx + v * s));
    fl(x, P.stadtL, f([-0.7, 0, -0.7, 4.0, 0.42, 4.0, 0.42, 0])); fl(x, P.stadtS, f([0.42, 0, 0.42, 4.0, 0.8, 4.0, 0.8, 0]));
    // Das Wandbild: Berg und Sonne, wie das Plakat selbst.
    fl(x, P.bergS, f([-0.52, 1.5, -0.52, 3.1, 0.26, 3.1, 0.26, 1.5])); fl(x, P.schneeL, f([-0.52, 1.7, -0.12, 2.7, 0.26, 1.9, 0.26, 1.5, -0.52, 1.5])); rund(x, P.fenster || P.band, tx + 0.08 * s, 0.7 + 2.75 * s, 0.13 * s);
    fl(x, P.dachS, f([-0.92, 4.0, 1.02, 4.0, 0.92, 4.2, -0.82, 4.2]));
    fl(x, P.dachL, f([-0.82, 4.2, -0.3, 5.25, 0.1, 5.25, 0.42, 4.2])); fl(x, P.dachS, f([0.1, 5.25, 0.42, 4.2, 0.92, 4.2, 0.36, 5.25]));
    fl(x, P.dachL, f([-0.16, 5.25, 0, 5.9, 0.14, 5.25]));
    x.fillStyle = P.fensterAus; x.beginPath(); x.ellipse(tx - 0.14 * s, 0.7 + 0.62 * s, 0.26 * s, 0.6 * s, 0, 0, TAU); x.fill(); x.fillRect(tx - 0.4 * s, 0.7, 0.52 * s, 0.6 * s);
    for (const u of [-0.45, 0.05]) fensterMalen(x, r, tx + u * s, 0.7 + 3.38 * s, 0.24 * s, 0.34 * s, 0.9);
  }

  // Die dunklen Häuser vorne an den Rändern: Sie rahmen den Platz, und an
  // ihnen hängen die Lauben, aus denen später geworfen wird. s: -1 links, 1 rechts.
  function randhaus(x, r, s, A) {
    const f = (p) => p.map((v, i) => (i % 2 ? v : s * v));
    const wand = s < 0 ? P.bauS : P.bauL, kante = s < 0 ? P.bauL : P.bauS;
    const w = 8.6;
    fl(x, wand, f([4.95, 0.2, 4.95, 9.0, 6.8, 10.9, w, 9.0, w, 0.2]));
    fl(x, kante, f([4.95, 0.2, 4.95, 9.0, 5.2, 9.25, 5.2, 0.2]));
    // Das Dach mit weitem Vorsprung.
    const dach = P.weiss ? P.dachL : s < 0 ? P.dachS : P.dachL;
    fl(x, dach, f([4.25, 8.35, 6.8, 11.15, 9.3, 8.35, 8.95, 8.35, 6.8, 10.65, 4.62, 8.35]));
    fl(x, P.holz, f([4.62, 8.35, 6.8, 10.65, 8.95, 8.35, 8.7, 8.35, 6.8, 10.35, 4.92, 8.35]));
    // Riegel, Fenster mit Läden.
    for (const y of [3.4, 8.3]) strich(x, P.holz, 0.13, f([4.95, y, w, y]), "butt");
    for (const u of [6.25, 7.55]) strich(x, P.holz, 0.1, f([u, 3.4, u, 8.3]), "butt");
    strich(x, P.holz, 0.1, f([6.25, 3.4, 7.55, 5.4]), "butt"); strich(x, P.holz, 0.1, f([7.55, 3.4, 6.25, 5.4]), "butt");
    for (const y of [4.15, 6.75]) for (const u of [5.7, 6.9, 8.1]) fensterMalen(x, r, s * u, y, 0.5, 0.85, 0.75, kante);
    fensterMalen(x, r, s * 6.8, 9.05, 0.44, 0.6, 0.9);
    // Die Türe und das Ladenfenster unten.
    x.fillStyle = P.holz; x.beginPath(); x.ellipse(s * 5.75, 1.9, 0.5, 0.62, 0, 0, TAU); x.fill(); x.fillRect(s * 5.75 - 0.5, 0.2, 1, 1.7);
    x.fillStyle = P.fenster || P.fensterAus; x.fillRect(s * 7.4 - 0.75, 1.1, 1.5, 1.25);
    x.fillStyle = P.holz; for (let i = 0; i <= 3; i += 1) x.fillRect(s * 7.4 - 0.75 + i * 0.5 - 0.03, 1.1, 0.06, 1.25);
    // Die Laube.
    fl(x, P.holz, f([5.2, 5.45, 3.92, 5.62, 3.92, 5.8, 5.2, 5.8])); fl(x, P.holz, f([5.0, 4.6, 5.0, 5.5, 4.2, 5.5]));
    strich(x, P.holz, 0.12, f([3.98, 6.62, 5.1, 6.62]), "butt");
    for (let u = 4.02; u < 5; u += 0.2) strich(x, P.holz, 0.07, f([u, 5.75, u, 6.6]), "butt");
    // Blumen am Geländer: gelb und weiss – Rot gehört den Äpfeln.
    for (let u = 4.0; u < 5.05; u += 0.13) { rund(x, P.wald, s * u, 6.62 + r() * 0.08, 0.1); rund(x, r() < 0.5 ? P.schneeL : P.band, s * (u + 0.04), 6.72 + r() * 0.1, 0.055); }
    // Im Querformat geht die Gasse dahinter weiter.
    if (A.R > 9) {
      fl(x, kante, f([9.0, 0.2, 9.0, 6.4, 10.4, 8.0, 14, 8.0, 14, 0.2])); fl(x, dach, f([8.7, 6.2, 10.4, 8.25, 15, 8.25, 15, 7.6, 10.6, 7.6, 9.2, 6.2]));
      for (const y of [1.6, 3.4, 5.1]) for (const u of [9.9, 11.2, 12.5]) fensterMalen(x, r, s * u, y, 0.46, 0.75, 0.6);
    }
  }

  function* bodenMalen(x, A) {
    fl(x, P.boden, [A.L - 1, 0.75, A.R + 1, 0.75, A.R + 1, A.B - 1, A.L - 1, A.B - 1]);
    yield;
    // Ein Streifen Licht fällt quer über den Platz.
    fl(x, P.licht, [-3.4, 0.75, 0.6, 0.75, 6.2, A.B - 1, -4.4, A.B - 1]);
    fl(x, P.schatten, [A.L - 1, 0.75, -4.6, 0.75, -3.2, -0.6, -4.4, A.B - 1, A.L - 1, A.B - 1]);
    fl(x, P.schatten, [A.R + 1, 0.75, 4.3, 0.75, 5.2, -0.3, 8.2, A.B - 1, A.R + 1, A.B - 1]);
    yield;
    // Das Pflaster: Bögen um die Mitte, wie auf alten Plätzen.
    x.save(); x.beginPath(); x.rect(A.L - 1, A.B - 1, A.R - A.L + 2, 0.75 - A.B + 1); x.clip();
    x.strokeStyle = P.fuge; x.lineCap = "butt";
    for (let i = 0; i < 15; i += 1) {
      const R = 1.5 + i * (0.72 + i * 0.05);
      x.globalAlpha = 0.5; x.lineWidth = 0.03 + i * 0.004;
      x.beginPath(); x.ellipse(0, -0.05, R, R * 0.3, 0, 0, TAU); x.stroke();
    }
    x.globalAlpha = 0.42;
    for (let i = 0; i < 40; i += 1) { const w = (i / 40) * TAU; x.lineWidth = 0.03; x.beginPath(); x.moveTo(Math.cos(w) * 1.5, -0.05 + Math.sin(w) * 0.45); x.lineTo(Math.cos(w) * 30, -0.05 + Math.sin(w) * 9); x.stroke(); }
    x.restore();
    yield;
  }

  // Körnung und Papier: feine helle und dunkle Tupfen wie bei einer Lithografie.
  let korn = null;
  function* koernen(x) {
    if (!korn) {
      korn = leinwand(220, 220);
      const k = korn.getContext("2d"), r = kern.wuerfel(4711);
      for (let i = 0; i < 2600; i += 1) {
        k.fillStyle = r() < 0.5 ? `rgba(255,250,232,${(0.05 + r() * 0.13).toFixed(2)})` : `rgba(10,16,40,${(0.04 + r() * 0.1).toFixed(2)})`;
        const s = r() < 0.85 ? 1 : 2; k.fillRect(r() * 220, r() * 220, s, s);
      }
    }
    // In Streifen: ein ganzes Blatt auf einmal würde ein Bild lang stocken.
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = x.createPattern(korn, "repeat");
    const h = Math.max(40, Math.round(300000 / view.pw));
    for (let y = 0; y < view.ph; y += h) { x.fillRect(0, y, view.pw, h); yield; }
  }

  function* marktMalen(x, A) {
    const r = kern.wuerfel(1291);
    yield* himmelMalen(x, A, kern.wuerfel(77));
    // Der höchste Punkt des Bergs: unter dem grossen Wort am Himmel.
    const top = Math.min(11.0, A.T - A.frei - 2.15);
    const k = (top - 3) / 8;
    const H = (y) => 3 + (y - 3) * k;
    const hp = (p) => p.map((v, i) => (i % 2 ? H(v) : v));
    // Die Kette dahinter.
    {
      const o = [], l = [];
      let px = A.L - 1; const rr = kern.wuerfel(5);
      while (px < A.R + 2) { const w = 1.1 + rr() * 1.6, h = H(5.4 + rr() * 1.7); o.push(px, H(4.2) + rr() * 0.4, px + w * 0.45, h); l.push([px, H(4.2), px + w * 0.45, h, px + w * 0.6, H(4.4), px + w * 0.4, H(3.8)]); px += w; }
      fl(x, P.fernS, [A.L - 1, 2, ...o, A.R + 2, 2]);
      l.forEach((p) => fl(x, P.fernL, p));
      yield;
    }
    const farben = { L: P.bergL, M: P.bergM, S: P.bergS, D: P.bergD, schneeL: P.schneeL, schneeS: P.schneeS };
    if (!A.hoch || A.R > 6.5) {
      // Quer stehen links und rechts zwei kleinere Berge.
      yield* bergMalen(x, kern.wuerfel(31), { ...farben, sx: -7.6, sy: H(8.2), fy: 2.6, links: hp([-14, 2.6, -11.4, 5.0, -10, 6.2, -8.6, 7.3, -7.6, 8.2]), rechts: hp([-7.6, 8.2, -6.6, 7.0, -5.4, 5.4, -3, 2.6]), grat: hp([-7.6, 8.2, -7.9, 6.7, -7.2, 5.2, -7.7, 2.6]), schnee: H(6.4) });
      yield* bergMalen(x, kern.wuerfel(47), { ...farben, sx: 8.4, sy: H(9.0), fy: 2.6, links: hp([2.5, 2.6, 5.4, 5.6, 6.6, 7.2, 7.6, 7.9, 8.4, 9.0]), rechts: hp([8.4, 9.0, 9.7, 7.2, 11.4, 5.6, 14.5, 2.6]), grat: hp([8.4, 9.0, 8.1, 7.3, 8.8, 5.6, 8.2, 2.6]), schnee: H(7.0) });
    }
    // Der grosse Berg.
    yield* bergMalen(x, r, {
      ...farben, sx: 0.75, sy: H(11), fy: 2.6, schnee: H(7.3),
      links: hp([-6.8, 2.6, -5.2, 4.7, -4.2, 5.3, -3.2, 6.8, -2.4, 7.2, -1.3, 8.9, -0.7, 9.2, 0.2, 10.5, 0.75, 11]),
      rechts: hp([0.75, 11, 1.2, 10.3, 1.9, 9.6, 2.5, 8.2, 3.2, 7.7, 4.1, 6.1, 5.1, 5.6, 7.4, 2.6]),
      grat: hp([0.75, 11, 0.55, 9.9, 1.05, 8.9, 0.45, 7.6, 1.15, 6.3, 0.5, 5.1, 1.0, 3.9, 0.7, 2.6]),
    });
    // Dunst am Bergfuss, dann der Bannwald.
    const d = [A.L - 1, 2.4];
    for (let u = 0; u <= 22; u += 1) d.push(lerp(A.L - 1, A.R + 1, u / 22), 3.75 + Math.sin(u * 0.9) * 0.3 + (u % 3 ? 0 : 0.22));
    d.push(A.R + 1, 2.4);
    x.globalAlpha = 0.85; fl(x, P.dunst, d); x.globalAlpha = 1;
    tannen(x, kern.wuerfel(9), P.wald, A.L - 1, A.R + 1, 2.75, 0.85, 0.36);
    yield;
    tannen(x, kern.wuerfel(10), P.wald2, A.L - 1, A.R + 1, 2.1, 0.95, 0.42);
    yield;
    // Die Stadt.
    const rs = kern.wuerfel(23);
    haus(x, rs, -4.7, 1.25, 2.7, 0.9, { riegel: true });
    haus(x, rs, 3.3, 1.3, 2.9, 0.95, { riegel: true, kamin: true });
    haus(x, rs, -1.55, 1.15, 2.2, 0.8, {});
    kirche(x, -2.75, 0.86);
    yield;
    haus(x, rs, -0.05, 1.3, 2.5, 0.9, { riegel: true, kamin: true });
    tuermli(x, rs, 2.35, 0.86);
    if (!A.hoch || A.R > 6.5) { haus(x, rs, -8.6, 1.6, 3.2, 1.0, { riegel: true }); haus(x, rs, -11.3, 1.5, 2.8, 0.9, {}); haus(x, rs, 7.4, 1.6, 3.2, 1.0, { riegel: true }); haus(x, rs, 10.2, 1.6, 2.8, 1.0, {}); }
    yield;
    yield* bodenMalen(x, A);
    // Die Stange mit dem Hut des Vogts (der Hut selbst bewegt sich).
    strich(x, P.holz, 0.11, [1.72, 0.45, 1.72, 4.55], "butt"); fl(x, P.holz, [1.4, 0.35, 2.04, 0.35, 1.86, 0.62, 1.58, 0.62]);
    brunnen(x, -2.05);
    randhaus(x, kern.wuerfel(61), -1, A);
    yield;
    randhaus(x, kern.wuerfel(62), 1, A);
    yield;
    yield* koernen(x);
  }

  // Der Brunnen mit seiner Säule.
  function brunnen(x, bx) {
    const f = (p) => p.map((v, i) => (i % 2 ? 0.42 + v : bx + v));
    fl(x, P.stadtS, f([-0.75, 0, -0.68, 0.5, 0.68, 0.5, 0.75, 0])); fl(x, P.stadtL, f([-0.75, 0, -0.68, 0.5, 0.1, 0.5, 0.1, 0]));
    fl(x, P.schneeS, f([-0.68, 0.5, -0.5, 0.6, 0.5, 0.6, 0.68, 0.5]));
    fl(x, P.stadtL, f([-0.13, 0.5, -0.1, 1.5, 0.02, 1.5, 0.02, 0.5])); fl(x, P.stadtS, f([0.02, 0.5, 0.02, 1.5, 0.1, 1.5, 0.13, 0.5]));
    fl(x, P.stadtS, f([-0.2, 1.5, -0.2, 1.62, 0.2, 1.62, 0.2, 1.5])); rund(x, P.stadtL, bx, 2.2, 0.17);
    strich(x, P.schneeL, 0.05, f([-0.13, 1.1, -0.34, 1.0, -0.42, 0.58])); strich(x, P.schneeL, 0.05, f([0.13, 1.1, 0.34, 1.0, 0.42, 0.58]));
  }

  // ---------------------------------------------------------------------------
  // Das Plakat: Der Schuss – Tinte, Papier und eine riesige Scheibe hinter Walter
  // ---------------------------------------------------------------------------
  function* schussMalen(x, A, n) {
    const D = Math.min(8.1, 6.5 + 0.45 * n), r = kern.wuerfel(300 + n);
    x.fillStyle = P.himmel; x.fillRect(A.L - 1, A.B - 1, A.R - A.L + 2, A.T - A.B + 2);
    const sx = D - 0.15, sy = A.hoch ? 5.0 : 4.3, sr = A.hoch ? 4.3 : 3.5;
    yield;
    // Strahlen aus der Scheibe über den ganzen Himmel.
    for (let i = 0; i < 18; i += 1) { if (i % 4 === 3) yield; x.fillStyle = P.strahl; const w = (i / 18) * TAU + 0.08; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(w) * 40, sy + Math.sin(w) * 40); x.lineTo(sx + Math.cos(w + TAU / 36) * 40, sy + Math.sin(w + TAU / 36) * 40); x.closePath(); x.fill(); }
    yield;
    // Ein Berg in Tinte.
    const f = { L: "#3f5785", M: "#2b426e", S: "#22365f", D: "#1a2c50", schneeL: "#7c8fae", schneeS: "#3a5280" };
    const h = A.hoch ? 1.35 : 0.8, B = (p) => p.map((v, i) => (i % 2 ? 0.6 + v * h : v));
    yield* bergMalen(x, r, { ...f, sx: 1.6, sy: B([0, 7.4])[1], fy: 0.6, schnee: B([0, 4.6])[1], links: B([-7, 0, -4.4, 2.6, -2.6, 4.2, -0.6, 5.4, 0.8, 6.8, 1.6, 7.4]), rechts: B([1.6, 7.4, 2.6, 6.2, 4.0, 4.6, 6.0, 3.0, 9, 0]), grat: B([1.6, 7.4, 1.3, 5.6, 1.9, 3.9, 1.2, 2.2, 1.7, 0]) });
    rund(x, "#3a5280", sx, sy, sr * 1.16); rund(x, "#9aa6b6", sx, sy, sr * 1.06); rund(x, CREME, sx, sy, sr);
    yield;
    // Die Linde, vor der Walter steht: Stamm und Krone.
    const ty = A.hoch ? 9.2 : 6.6;
    fl(x, "#142242", [D - 1.35, 0.2, D - 0.86, 0.8, D - 0.74, 3.4, D - 0.95, ty, D + 1.5, ty, D + 1.0, 3.4, D + 1.1, 0.8, D + 1.7, 0.2]);
    fl(x, "#22365f", [D - 1.35, 0.2, D - 0.86, 0.8, D - 0.74, 3.4, D - 0.95, ty, D - 0.62, ty, D - 0.5, 3.4, D - 0.58, 0.8, D - 0.8, 0.2]);
    for (const [u, y0, y1] of [[0.1, 4.2, 5.6], [0.45, 1.2, 2.6], [-0.2, 5.2, 6.2], [0.7, 3.4, 4.9]]) strich(x, "#22365f", 0.06, [D + u, y0, D + u + 0.06, (y0 + y1) / 2, D + u - 0.03, y1]);
    strich(x, "#142242", 0.34, [D - 0.5, ty * 0.76, D - 1.5, ty * 0.88, D - 2.3, ty + 0.5]); strich(x, "#142242", 0.26, [D + 0.9, ty * 0.78, D + 1.8, ty * 0.9, D + 2.4, ty + 0.4]);
    for (let i = 0; i < 46; i += 1) { const w = r() * TAU, e = Math.sqrt(r()); rund(x, i % 4 ? "#142242" : "#22365f", D + 0.2 + Math.cos(w) * e * 3.6, ty + 1.7 + Math.sin(w) * e * 1.7, 0.55 + r() * 0.75, 0.45 + r() * 0.5); }
    yield;
    // Die Wachen: Hellebarden in Reih und Glied, davor das Volk – alles in Tinte.
    const reihe = (x0, x1, y, s, c, lanze) => {
      for (let px = x0; px < x1; px += 0.62 * s) {
        const hy = y + (1.5 + r() * 0.16) * s;
        if (lanze && r() < 0.8) { strich(x, c, 0.05 * s, [px + 0.2 * s, y, px + 0.2 * s, hy + 1.35 * s], "butt"); fl(x, c, [px + 0.2 * s, hy + 1.6 * s, px + 0.1 * s, hy + 1.25 * s, px - 0.06 * s, hy + 1.2 * s, px - 0.02 * s, hy + 0.98 * s, px + 0.16 * s, hy + 1.02 * s, px + 0.3 * s, hy + 1.1 * s]); }
        rund(x, c, px, hy, 0.17 * s, 0.2 * s); fl(x, c, [px - 0.34 * s, y - 0.4, px - 0.32 * s, hy - 0.35 * s, px - 0.12 * s, hy - 0.16 * s, px + 0.12 * s, hy - 0.16 * s, px + 0.32 * s, hy - 0.35 * s, px + 0.34 * s, y - 0.4]);
        fl(x, c, [px - 0.3 * s, hy + 0.02 * s, px + 0.3 * s, hy + 0.02 * s, px + 0.14 * s, hy + 0.24 * s, px - 0.14 * s, hy + 0.24 * s]);
      }
    };
    reihe(A.L - 0.4, D - 1.0, 0.75, 1.12, "#142242", true);
    // Der Vogt zu Pferd.
    {
      const vx = D * 0.5 + 0.2, c = "#0c1530", p = (l) => l.map((v, i) => (i % 2 ? 0.55 + v * 1.25 : vx + v * 1.25));
      fl(x, c, p([-0.95, 0.95, -0.8, 1.4, -0.2, 1.45, 0.5, 1.4, 0.95, 2.1, 1.12, 2.3, 1.45, 1.95, 1.5, 1.8, 1.15, 1.75, 0.95, 1.2, 0.8, 0.8, 0.0, 0.7, -0.75, 0.72]));
      for (const u of [-0.8, -0.58, 0.55, 0.76]) strich(x, c, 0.15, p([u, 0.95, u + 0.06, 0.45, u - 0.02, -0.1]));
      strich(x, c, 0.12, p([-0.92, 1.2, -1.15, 0.9, -1.1, 0.4]));
      fl(x, c, p([-0.35, 1.3, -0.28, 2.15, 0.0, 2.35, 0.26, 2.12, 0.3, 1.3])); rund(x, c, vx, 0.55 + 2.52 * 1.25, 0.24);
      fl(x, c, p([-0.42, 2.6, 0.4, 2.6, 0.2, 2.72, 0.12, 2.92, -0.18, 2.9, -0.24, 2.72])); strich(x, c, 0.05, p([-0.12, 2.85, -0.4, 3.2, -0.7, 3.2]));
    }
    yield;
    // Der Boden: Papier mit langen Schatten zu Tell hin.
    fl(x, P.boden, [A.L - 1, 0.85, A.R + 1, 0.85, A.R + 1, A.B - 1, A.L - 1, A.B - 1]);
    fl(x, P.licht, [sx - sr * 0.95, 0.85, sx + sr * 0.8, 0.85, sx + sr * 0.2, A.B - 1, sx - sr * 2.6, A.B - 1]);
    fl(x, P.schatten, [D - 1.3, 0.2, D + 1.7, 0.2, D + 0.9, A.B - 1, D - 4.4, A.B - 1]);
    fl(x, P.schatten, [A.L - 1, 0.85, A.L + 1.6, 0.85, 0.2, -0.2, -0.9, -0.2, -2.4, A.B - 1, A.L - 1, A.B - 1]);
    x.save(); x.beginPath(); x.rect(A.L - 1, A.B - 1, A.R - A.L + 2, 0.85 - A.B + 1); x.clip();
    x.strokeStyle = P.fuge; x.globalAlpha = 0.55;
    for (let i = 0; i < 12; i += 1) { const R = 1.7 + i * (0.8 + i * 0.06); x.lineWidth = 0.03 + i * 0.004; x.beginPath(); x.ellipse(D * 0.5, 0.1, R, R * 0.26, 0, 0, TAU); x.stroke(); }
    x.restore();
    yield;
    yield* koernen(x);
  }

  // ---------------------------------------------------------------------------
  // Die Plakate im Vorrat
  // ---------------------------------------------------------------------------
  const plakate = new Map();      // Schlüssel → { c, fertig, gang, sz }
  const schl = (sz) => `${sz.art}|${sz.art === "schuss" ? sz.n : sz.akt < PLAKATE.length ? sz.akt : 1 + ((sz.akt - 1) % (PLAKATE.length - 1))}`;
  function plakateLeeren() { plakate.clear(); }
  function plakatHolen(sz, sofort = false) {
    const k = schl(sz);
    let b = plakate.get(k);
    if (!b) {
      const A = ansichtVon(sz);
      const c = leinwand(view.pw, view.ph), x = c.getContext("2d", { alpha: false });
      const m = A.mc * view.dpr;
      x.setTransform(m, 0, 0, -m, A.ox * view.dpr, A.oy * view.dpr);
      b = { c, sz, fertig: false, farben: farbenVon(sz), volk: null, gang: null };
      b.gang = sz.art === "schuss" ? schussMalen(x, A, sz.n) : marktGang(x, A, b);
      plakate.set(k, b);
    }
    if (sofort) while (!b.fertig) malStueck(b);
    return b;
  }
  // Der Markt, dann das Volk in seinen Farben: zwei Reihen, still und jubelnd.
  function* marktGang(x, A, b) {
    yield* marktMalen(x, A);
    const volk = [];
    for (let i = 0; i < 4; i += 1) { volk.push(volkMalen(b.farben, A, i % 2 === 1, i >> 1)); yield; }
    b.volk = volk;
  }
  function malStueck(b) {
    const alt = P;
    P = b.farben;
    if (b.gang.next().done) { b.fertig = true; b.gang = null; }
    P = alt;
  }
  // Was als Nächstes gebraucht wird, malt jedes Bild ein paar Millisekunden lang weiter.
  function malTakt(ms = 3) {
    const sz = state.szene;
    if (!sz || !view.markt) return;
    const n = Math.max(0, sz.akt);
    const reihe = state.phase === "bereit" ? [{ art: "markt", akt: 0 }, { art: "markt", akt: n + (sz.art === "schuss" ? 1 : 0) }, { art: "schuss", akt: n, n }] : sz.art === "schuss" ? [{ art: "markt", akt: sz.akt + 1 }, { art: "schuss", akt: sz.akt + 1, n: sz.n + 1 }]
      : sz.akt < 0 ? [{ art: "markt", akt: 0 }] : [{ art: "schuss", akt: n, n }, { art: "markt", akt: n + 1 }];
    const t0 = performance.now();
    for (const z of reihe) {
      const b = plakatHolen(z);
      if (b.fertig) continue;
      while (!b.fertig && performance.now() - t0 < ms) malStueck(b);
      return;
    }
    // Alles bereit: Was weder jetzt noch bald noch beim Neustart gebraucht wird, geht.
    if (plakate.size > 5) {
      const da = new Set([schl(sz), ...reihe.map(schl), "markt|0", "schuss|0"]);
      for (const k of plakate.keys()) if (!da.has(k)) plakate.delete(k);
    }
  }

  // ---------------------------------------------------------------------------
  // Figuren und Dinge – je Bild gezeichnet, in Metern
  // ---------------------------------------------------------------------------
  // welt: die Leinwand in Metern (y nach oben), pixel: in Bildpunkten.
  let wackelX = 0, wackelY = 0;
  function welt() { const m = V.mc * view.dpr; g.setTransform(m, 0, 0, -m, V.ox * view.dpr + wackelX, V.oy * view.dpr + wackelY); }
  function pixel() { g.setTransform(1, 0, 0, 1, 0, 0); }

  // Ein Glied aus zwei gleich langen Stücken von (ax, ay) nach (bx, by); knick:
  // auf welche Seite das Gelenk ausweicht.
  function glied(farbe, b, ax, ay, bx, by, l, knick) {
    const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), 2 * l - 1e-3) || 1e-3;
    const h = Math.sqrt(Math.max(0, l * l - d * d / 4)) * knick, e = Math.hypot(dx, dy) || 1;
    const mx = ax + dx / e * d / 2 - dy / e * h, my = ay + dy / e * d / 2 + dx / e * h;
    g.strokeStyle = farbe; g.lineWidth = b; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, my); g.lineTo(bx, by); g.stroke();
  }

  const HEMD = "#f6e6c2", HAUT = "#e9ab7c", HAAR = "#5b3520", HOLZ = "#96602c", LEDER = "#5a3820", BLAU = "#2c5a72", GELB = "#f0b030", STAHL = "#a9b8c2";

  // Die Armbrust: von oben gesehen, Drehpunkt (0, 0), sie zeigt nach +x.
  // s: wie weit gespannt (0 … 1); da: liegt ein Bolzen darauf (0 … 1)?
  function armbrust(s, da, voll) {
    fl(g, DK(HOLZ), [-0.66, -0.14, -0.66, 0.02, -0.2, 0.0, 1.08, 0.0, 1.08, -0.075, -0.1, -0.12, -0.3, -0.2, -0.38, -0.12]);
    fl(g, HL(HOLZ), [-0.66, 0.02, -0.66, 0.11, -0.2, 0.09, 1.08, 0.065, 1.08, 0.0, -0.2, 0.0]);
    const tx = 0.76 - 0.3 * s, ty = 0.84 - 0.1 * s, nx = lerp(0.66, 0.08, s);
    // Die Sehne, dann der Bogen aus Stahl.
    g.strokeStyle = HL("#fff6dd"); g.lineWidth = 0.03; g.lineJoin = "round";
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(nx, 0.02); g.lineTo(tx, -ty); g.stroke();
    g.lineCap = "round";
    g.strokeStyle = DK("#2a3947"); g.lineWidth = 0.15;
    g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(1.06 + 0.04 * s, ty * 0.62, 1.0, 0); g.quadraticCurveTo(1.06 + 0.04 * s, -ty * 0.62, tx, -ty); g.stroke();
    g.strokeStyle = HL(STAHL); g.lineWidth = 0.055;
    g.beginPath(); g.moveTo(tx + 0.01, ty); g.quadraticCurveTo(1.08 + 0.04 * s, ty * 0.62, 1.02, 0.04); g.stroke();
    fl(g, HL(GELB), [0.9, -0.09, 0.9, 0.1, 1.0, 0.1, 1.0, -0.09]);
    if (da > 0) {
      const b = nx + 0.5 * (1 - da);
      g.globalAlpha = da;
      bolzenForm(b + 1.0, 0.03, 0);
      g.globalAlpha = 1;
    }
    if (voll) rund(g, HL("#fff3c4"), nx, 0.02, 0.06);
  }
  // Ein Bolzen mit der Spitze bei (x, y).
  function bolzenForm(x, y, w) {
    g.save(); g.translate(x, y); if (w) g.rotate(w);
    strich(g, TINTE, 0.13, [-0.98, 0, -0.16, 0], "butt"); strich(g, "#fff3d2", 0.075, [-0.96, 0, -0.16, 0], "butt");
    fl(g, TINTE, [-0.24, -0.13, 0.04, 0, -0.24, 0.13]);
    fl(g, TINTE, [-1.06, 0.15, -0.76, 0.02, -0.76, -0.02, -1.06, -0.15, -0.98, 0]); fl(g, GOLD, [-1.02, 0.11, -0.8, 0.0, -1.02, -0.11, -0.95, 0]);
    g.restore();
  }

  // Tell, auf einem Knie. b: wohin er schaut (-1 … 1), w: wohin die Armbrust zeigt.
  function tell(w, b, s, da, voll, rueck) {
    const c = Math.cos(w), si = Math.sin(w), bb = Math.abs(b) < 0.18 ? (b < 0 ? -0.18 : 0.18) : b;
    const hoch = clamp(si, 0, 1);
    const atem = Math.sin(state.zeit * 2.1) * 0.012;
    g.save(); g.scale(bb, 1);
    // Schatten, Beine, Schuhe.
    g.globalAlpha = 0.32; rund(g, TINTE, -0.1, 0.03, 1.15, 0.13); g.globalAlpha = 1;
    strich(g, DK(BLAU), 0.36, [-0.18, 0.95, -0.12, 0.24, -0.78, 0.2]); strich(g, DK(LEDER), 0.24, [-0.72, 0.2, -1.02, 0.14, -1.06, 0.34]);
    strich(g, HL(BLAU), 0.38, [0.12, 0.92, 0.66, 0.94, 0.62, 0.36]); strich(g, HL(HEMD), 0.29, [0.63, 0.5, 0.62, 0.26]);
    fl(g, DK(LEDER), [0.44, 0.0, 0.44, 0.24, 0.8, 0.24, 1.04, 0.1, 1.04, 0.0]);
    // Der hintere Arm liegt unter dem Leib.
    g.restore();
    const ruX = -c * 0.14 * rueck, ruY = -si * 0.14 * rueck;
    const vx = c * 0.6 + ruX + si * 0.05, vy = K.AY + si * 0.6 + ruY - c * 0.05;
    const hx = -c * 0.22 + ruX + si * 0.1 * Math.sign(b || 1), hy = K.AY - si * 0.22 + ruY - 0.12;
    glied(DK(HEMD), 0.27, -0.32 * bb, 1.66 + atem, vx, vy, 0.62, b < 0 ? 0.9 : -0.9); rund(g, DK(HAUT), vx, vy, 0.12);
    g.save(); g.scale(bb, 1);
    // Das Hirtenhemd: Schoss, Gurt, Rücken im Licht, Brust im Schatten.
    fl(g, HL(HEMD), [-0.5, 0.66, -0.44, 1.14, 0.4, 1.14, 0.62, 0.8, 0.3, 0.62, -0.1, 0.72]);
    fl(g, DK(HEMD), [0.06, 0.7, 0.08, 1.14, 0.4, 1.14, 0.62, 0.8, 0.3, 0.62]);
    fl(g, HL(HEMD), [-0.44, 1.1, -0.56, 1.5 + atem, -0.4, 1.9 + atem, 0.12, 2.0 + atem, 0.4, 1.82 + atem, 0.43, 1.42, 0.38, 1.1]);
    fl(g, DK(HEMD), [0.12, 1.1, 0.2, 1.5, 0.1, 1.98 + atem, 0.4, 1.82 + atem, 0.43, 1.42, 0.38, 1.1]);
    fl(g, HL(LEDER), [-0.46, 1.04, -0.46, 1.17, 0.4, 1.17, 0.4, 1.04]); fl(g, HL(GELB), [0.12, 1.02, 0.12, 1.19, 0.27, 1.19, 0.27, 1.02]);
    // Der Köcher auf dem Rücken.
    fl(g, HL(LEDER), [-0.82, 1.2, -0.58, 1.95, -0.36, 1.88, -0.58, 1.13]); fl(g, HL(GELB), [-0.62, 1.82, -0.58, 1.95, -0.36, 1.88, -0.4, 1.75]);
    for (let i = 0; i < 3; i += 1) strich(g, i === 1 ? HL("#fff6dd") : HL(GELB), 0.06, [-0.54 + i * 0.07, 1.93 - i * 0.02, -0.49 + i * 0.08, 2.14 - i * 0.03]);
    // Die Kapuze, der Kopf – er folgt der Armbrust.
    g.save(); g.translate(-0.12 - 0.12 * hoch, 2.2 + atem); g.rotate((si >= 0 ? hoch : si) * 0.62);
    fl(g, DK(HEMD), [-0.42, -0.3, -0.36, 0.05, -0.1, 0.16, 0.24, -0.02, 0.34, -0.3]);
    rund(g, HL(HAUT), 0.02, 0.2, 0.27, 0.29);
    fl(g, HL(HAUT), [0.24, 0.26, 0.36, 0.12, 0.24, 0.08]);
    fl(g, HL(HAAR), [-0.02, 0.1, 0.1, 0.06, 0.29, 0.05, 0.31, -0.08, 0.2, -0.26, 0.02, -0.24, -0.16, -0.04, -0.2, 0.2, -0.08, 0.24]);
    fl(g, DK(HAAR), [-0.29, 0.02, -0.33, 0.36, -0.14, 0.53, 0.14, 0.53, 0.29, 0.38, 0.1, 0.36, -0.04, 0.26, -0.12, 0.06]);
    strich(g, TINTE, 0.04, [0.12, 0.24, 0.2, 0.24]);
    // Der Hut mit der Feder.
    fl(g, DK("#3c6b4a"), [-0.44, 0.4, 0.46, 0.34, 0.48, 0.43, 0.22, 0.47, 0.1, 0.76, -0.2, 0.76, -0.27, 0.5, -0.44, 0.49]);
    fl(g, HL("#4f8a5c"), [-0.44, 0.44, -0.27, 0.48, -0.2, 0.76, -0.02, 0.76, -0.06, 0.47, 0.0, 0.41]);
    strich(g, HL(GOLD), 0.07, [-0.2, 0.5, -0.42, 0.78, -0.72, 0.86]);
    g.restore(); g.restore();
    // Die Armbrust und der vordere Arm.
    g.save(); g.translate(ruX, K.AY + ruY); g.rotate(w); armbrust(s, da, voll); g.restore();
    glied(HL(HEMD), 0.29, 0.16 * bb, 1.66 + atem, hx, hy, 0.44, b < 0 ? 1 : -1); rund(g, HL(HAUT), hx, hy, 0.125);
  }

  // Eine Figur, die wirft: Füsse bei (cx, fy), b: wohin sie schaut. hand: wo
  // ihre Hand gerade ist (Welt). art: walter, hedwig, knecht.
  function werfer(art, cx, fy, b, hx, hy, apfelDa, freut) {
    const wipp = Math.abs(Math.sin(state.zeit * 9)) * 0.16 * freut + Math.sin(state.zeit * 2.3 + cx) * 0.012;
    const gr = art === "knecht" ? 1.22 : 1;
    g.globalAlpha = 0.3; rund(g, TINTE, cx, fy + 0.02, 0.6, 0.08); g.globalAlpha = 1;
    g.save(); g.translate(cx, fy + wipp); g.scale(b * gr, gr);
    const lx = (hx - cx) * b / gr, ly = (hy - fy - wipp) / gr;
    if (art === "hedwig") {
      // Zopf, Rock, Schürze, Mieder.
      fl(g, DK(HAAR), [-0.18, 1.86, -0.44, 1.5, -0.4, 1.12, -0.28, 1.12, -0.26, 1.48, -0.06, 1.7]);
      fl(g, HL(BLAU), [-0.22, 1.02, -0.58, 0.0, 0.52, 0.0, 0.26, 1.02]); fl(g, DK(BLAU), [0.12, 1.02, 0.2, 0.0, 0.52, 0.0, 0.26, 1.02]);
      fl(g, HL(HEMD), [-0.06, 1.0, -0.12, 0.16, 0.34, 0.16, 0.22, 1.0]);
      fl(g, HL(GELB), [-0.24, 0.98, -0.3, 1.46, 0.3, 1.46, 0.26, 0.98]); fl(g, DK(GELB), [0.08, 0.98, 0.1, 1.46, 0.3, 1.46, 0.26, 0.98]);
      fl(g, HL(HEMD), [-0.3, 1.38, -0.2, 1.54, 0.2, 1.54, 0.3, 1.38, 0.0, 1.26]);
    } else if (art === "knecht") {
      strich(g, DK("#4b4560"), 0.25, [-0.14, 0.85, -0.2, 0.1]); strich(g, HL("#4b4560"), 0.25, [0.14, 0.85, 0.22, 0.1]); strich(g, DK(LEDER), 0.2, [0.2, 0.07, 0.4, 0.06]); strich(g, DK(LEDER), 0.2, [-0.2, 0.07, -0.02, 0.06]);
      fl(g, HL("#6a5f8a"), [-0.36, 0.7, -0.3, 1.0, 0.3, 1.0, 0.36, 0.7]);
      fl(g, HL(STAHL), [-0.3, 0.96, -0.36, 1.46, -0.16, 1.58, 0.2, 1.58, 0.36, 1.46, 0.3, 0.96]); fl(g, DK(STAHL), [0.06, 0.96, 0.08, 1.58, 0.2, 1.58, 0.36, 1.46, 0.3, 0.96]);
    } else {
      strich(g, DK(LEDER), 0.2, [-0.12, 0.8, -0.16, 0.1]); strich(g, HL(LEDER), 0.2, [0.12, 0.8, 0.16, 0.1]); strich(g, DK(HAAR), 0.15, [-0.16, 0.06, 0.02, 0.06]); strich(g, DK(HAAR), 0.15, [0.16, 0.06, 0.36, 0.06]);
      fl(g, HL(HEMD), [-0.3, 0.72, -0.28, 1.42, -0.14, 1.52, 0.16, 1.52, 0.28, 1.42, 0.32, 0.72]); fl(g, DK(HEMD), [0.06, 0.72, 0.06, 1.52, 0.16, 1.52, 0.28, 1.42, 0.32, 0.72]);
      fl(g, HL("#4f8a5c"), [-0.29, 0.9, -0.28, 1.42, -0.12, 1.5, -0.12, 0.9]); fl(g, DK("#4f8a5c"), [0.12, 0.9, 0.12, 1.5, 0.28, 1.42, 0.3, 0.9]); fl(g, HL(LEDER), [-0.3, 0.84, -0.3, 0.95, 0.31, 0.95, 0.31, 0.84]);
    }
    // Der ruhige Arm.
    const armF = art === "knecht" ? "#6a5f8a" : HEMD, dick = art === "knecht" ? 0.21 : 0.17;
    if (art === "knecht") {
      glied(DK(armF), dick, -0.26, 1.42, -0.5, 1.02, 0.34, -1);
      strich(g, DK(HOLZ), 0.07, [-0.54, 0.0, -0.5, 2.35]); fl(g, HL(STAHL), [-0.5, 2.8, -0.58, 2.3, -0.86, 2.22, -0.84, 1.94, -0.5, 2.02, -0.42, 2.3]);
    } else glied(DK(armF), dick, -0.22, 1.38, freut > 0.2 ? -0.5 : -0.34, freut > 0.2 ? 1.95 : 0.92, 0.36, freut > 0.2 ? 1 : -1);
    // Der Kopf.
    rund(g, HL(HAUT), 0.03, 1.74, 0.21, 0.235); fl(g, HL(HAUT), [0.2, 1.78, 0.3, 1.68, 0.2, 1.65]); strich(g, TINTE, 0.03, [0.11, 1.78, 0.17, 1.78]);
    if (art === "hedwig") fl(g, HL(HAAR), [-0.2, 1.62, -0.24, 1.88, -0.06, 2.02, 0.16, 1.98, 0.22, 1.86, 0.02, 1.88, -0.06, 1.72]);
    else if (art === "knecht") { fl(g, HL(STAHL), [-0.42, 1.82, 0.44, 1.78, 0.24, 1.94, 0.1, 2.16, -0.12, 2.16, -0.24, 1.94]); fl(g, DK(STAHL), [0.04, 1.8, 0.44, 1.78, 0.24, 1.94, 0.1, 2.16, 0.02, 2.16]); fl(g, HL(HAAR), [-0.14, 1.6, 0.2, 1.62, 0.16, 1.48, 0.0, 1.46]); }
    else { fl(g, HL("#d99b3d"), [-0.19, 1.66, -0.24, 1.9, -0.06, 2.05, 0.18, 2.0, 0.25, 1.86, 0.04, 1.88, -0.08, 1.74]); }
    glied(HL(armF), dick, 0.2, 1.4, lx, ly, Math.max(0.4, Math.hypot(lx - 0.2, ly - 1.4) / 2 + 0.01), 1); rund(g, HL(HAUT), lx, ly, 0.085);
    g.restore();
    if (apfelDa) { if (apfelDa === "apfel") { g.save(); g.translate(hx, hy + 0.16); g.scale(0.42, 0.42); apfelForm(1, 0); g.restore(); } else rund(g, TINTE, hx, hy + 0.2, 0.26); }
  }

  // Ein Apfel (Halbmesser r) um (0, 0): helle Kontur, Rot, Schattenseite, Glanz, Stiel und Blatt.
  function apfelForm(r, w, gold = false, x = g) {
    const f = (k) => { x.beginPath(); x.moveTo(0, 0.72 * k * r); x.bezierCurveTo(0.42 * r * k, 1.12 * r * k, 1.1 * r * k, 0.86 * r * k, 1.02 * r * k, 0.05 * r); x.bezierCurveTo(0.96 * r * k, -0.66 * r * k, 0.5 * r * k, -1.12 * r * k, 0.0, -0.9 * r * k); x.bezierCurveTo(-0.5 * r * k, -1.12 * r * k, -0.96 * r * k, -0.66 * r * k, -1.02 * r * k, 0.05 * r); x.bezierCurveTo(-1.1 * r * k, 0.86 * r * k, -0.42 * r * k, 1.12 * r * k, 0, 0.72 * k * r); x.closePath(); };
    x.save();
    if (w) x.rotate(w);
    x.strokeStyle = CREME; x.lineWidth = 0.3 * r; x.lineCap = "round"; x.beginPath(); x.moveTo(0, 0.6 * r); x.quadraticCurveTo(0.04 * r, 1.0 * r, 0.24 * r, 1.3 * r); x.stroke();
    f(1.14); x.fillStyle = CREME; x.fill();
    f(1); x.fillStyle = gold ? GOLD : ROT; x.fill();
    x.save(); x.clip();
    x.fillStyle = gold ? GOLD_S : ROT_S; x.beginPath(); x.moveTo(0.5 * r, 1.2 * r); x.bezierCurveTo(0.72 * r, 0.3 * r, 0.42 * r, -0.62 * r, -0.62 * r, -0.86 * r); x.lineTo(-0.4 * r, -1.4 * r); x.lineTo(1.5 * r, -1.2 * r); x.lineTo(1.5 * r, 1.2 * r); x.closePath(); x.fill();
    x.restore();
    x.fillStyle = gold ? "#fff2b0" : ROT_L; x.beginPath(); x.ellipse(-0.52 * r, 0.34 * r, 0.16 * r, 0.34 * r, -0.5, 0, TAU); x.fill();
    x.strokeStyle = "#4a2a18"; x.lineWidth = 0.14 * r; x.beginPath(); x.moveTo(0, 0.58 * r); x.quadraticCurveTo(0.04 * r, 0.98 * r, 0.22 * r, 1.26 * r); x.stroke();
    x.fillStyle = "#2f7a55"; x.beginPath(); x.moveTo(0.06 * r, 0.86 * r); x.quadraticCurveTo(-0.3 * r, 1.42 * r, -0.86 * r, 1.22 * r); x.quadraticCurveTo(-0.5 * r, 0.78 * r, 0.06 * r, 0.86 * r); x.fill();
    x.restore();
  }

  // Die Dinge, die fliegen, als fertige Bilder – jedes in 24 Drehungen wäre
  // zu viel: Das Bild wird beim Hinlegen gedreht.
  const bilder = new Map();
  function bilderLeeren() { bilder.clear(); }
  function dingBild(art, r) {
    const s = Math.max(2, Math.round(M(r)));
    const k = `${art}|${s}`;
    let b = bilder.get(k);
    if (!b) {
      const h = Math.ceil(s * 1.75);
      const c = leinwand(h * 2, h * 2), x = c.getContext("2d");
      x.setTransform(1, 0, 0, -1, h, h);
      if (art === "apfel" || art === "gold") apfelForm(s, 0, art === "gold", x);
      else if (art === "stein") {
        const p = [-0.95, -0.2, -0.8, 0.5, -0.25, 0.95, 0.4, 0.88, 0.95, 0.35, 0.9, -0.4, 0.35, -0.95, -0.45, -0.85].map((v) => v * s);
        x.lineJoin = "round"; x.strokeStyle = TINTE; x.lineWidth = s * 0.36; weg(x, p); x.stroke();
        fl(x, "#8e98a4", p); fl(x, "#c9d0d6", [-0.95, -0.2, -0.8, 0.5, -0.25, 0.95, 0.4, 0.88, 0.0, 0.45, -0.5, 0.2].map((v) => v * s)); fl(x, "#5d6875", [0.9, -0.4, 0.35, -0.95, -0.45, -0.85, 0.1, -0.4].map((v) => v * s));
      } else {
        // Der Pechtopf: schwarz mit gelbem Rand – das einzige, was man nicht treffen darf.
        x.strokeStyle = GOLD; x.lineWidth = s * 0.34; x.beginPath(); x.ellipse(0, -0.1 * s, 0.95 * s, 0.85 * s, 0, 0, TAU); x.stroke();
        rund(x, "#0d1020", 0, -0.1 * s, 0.95 * s, 0.85 * s); x.fillStyle = "#0d1020"; x.fillRect(-0.72 * s, 0.5 * s, 1.44 * s, 0.34 * s);
        x.fillStyle = "#39405e"; x.beginPath(); x.ellipse(-0.42 * s, 0.05 * s, 0.14 * s, 0.4 * s, -0.4, 0, TAU); x.fill();
        fl(x, GOLD, [-0.62, 0.7, 0.62, 0.7, 0.62, 0.84, -0.62, 0.84].map((v) => v * s));
        fl(x, GOLD, [-0.3, -0.5, 0.3, -0.02, 0.18, 0.12, -0.42, -0.36].map((v) => v * s)); fl(x, GOLD, [0.3, -0.5, -0.3, -0.02, -0.18, 0.12, 0.42, -0.36].map((v) => v * s));
      }
      b = { c, h };
      if (bilder.size > 90) bilder.clear();
      bilder.set(k, b);
    }
    return b;
  }
  function lege(b, x, y, w = 0, k = 1) {
    const c = Math.cos(w) * k, s = Math.sin(w) * k;
    g.setTransform(c, s, -s, c, X(x) + wackelX, Y(y) + wackelY);
    g.drawImage(b.c, -b.h, -b.h);
  }

  // Eine Flamme: drei Zungen, die flackern.
  function flamme(x, y, h, saat) {
    const t = state.zeit * 9 + saat, a = Math.sin(t) * 0.16 + state.windBild * -0.05, b = Math.sin(t * 1.7 + 1) * 0.12;
    fl(g, "#ff9a2a", [x - 0.36 * h, y, x - 0.42 * h, y + 0.4 * h, x - 0.1 * h + a * h, y + (1.1 + b) * h, x + 0.1 * h, y + 0.62 * h, x + 0.3 * h + a * h, y + (0.86 - b) * h, x + 0.4 * h, y + 0.34 * h, x + 0.3 * h, y]);
    fl(g, "#ffe27a", [x - 0.2 * h, y, x - 0.22 * h, y + 0.3 * h, x + a * h * 0.6, y + (0.68 + b) * h, x + 0.2 * h, y + 0.3 * h, x + 0.17 * h, y]);
  }

  // Eine Fahne am Mast (x, y): Bei Windstille hängt sie, im Sturm steht sie.
  function fahne(x, y, l, h, staerke, saat) {
    const s = staerke < 0 ? -1 : 1, k = clamp(Math.abs(staerke), 0, 1);
    const w = -1.45 + 1.35 * Math.pow(k, 0.7);
    const n = 6, oben = [], unten = [];
    let px = x, py = y;
    for (let i = 0; i <= n; i += 1) {
      const u = i / n, wl = Math.sin(state.zeit * (4 + 7 * k) - u * 5 + saat) * (0.12 + 0.12 * k) * u;
      oben.push(px, py + wl * 0.6); unten.push(px + (1 - k) * 0.2 * s, py - h * (1 - 0.1 * u) + wl);
      px += Math.cos(w + wl) * l / n * s; py += Math.sin(w + wl) * l / n;
    }
    fl(g, HL("#ffcf33"), [...oben, ...umgekehrt(unten)]);
    const m = (i) => [(oben[i] + unten[i]) / 2, (oben[i + 1] + unten[i + 1]) / 2];
    const [ax, ay] = m(4), [bx, by] = m(8);
    fl(g, HL("#1b1b22"), [ax, ay - h * 0.26, ax - 0.04, ay + h * 0.24, (ax + bx) / 2, (ay + by) / 2 + h * 0.12, bx, by + h * 0.24, bx, by - h * 0.26, (ax + bx) / 2, (ay + by) / 2 - h * 0.36]);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Schnitze, Saft, Splitter, Funken – aus einem festen Vorrat
  // ---------------------------------------------------------------------------
  const TEILE = Array.from({ length: 120 }, () => ({ art: "", x: 0, y: 0, vx: 0, vy: 0, w: 0, dw: 0, t: 0, leben: 0, r: 0, farbe: "" }));
  let teilNr = 0;
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    const p = TEILE[teilNr];
    teilNr = (teilNr + 1) % TEILE.length;
    p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.w = Math.random() * TAU; p.dw = (Math.random() - 0.5) * 16; p.t = 0; p.leben = leben; p.r = r; p.farbe = farbe;
  }
  const SPUREN = [], KRAENZE = [], ZAHLEN = [];
  function effekteLeeren() { TEILE.forEach((p) => { p.leben = 0; }); SPUREN.length = 0; KRAENZE.length = 0; ZAHLEN.length = 0; }
  function teileTakt(dt) {
    for (const p of TEILE) {
      if (p.t >= p.leben) continue;
      p.t += dt;
      p.vy -= (p.art === "blatt" ? 2 : 14) * dt;
      p.vx *= 1 - dt * 0.8;
      p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.dw * dt;
      if (p.y < 0.05 && p.vy < 0) { p.y = 0.05; p.vy = Math.abs(p.vy) > 2 ? -p.vy * 0.3 : 0; p.vx *= 0.5; p.dw *= 0.4; }
    }
    while (SPUREN.length && state.zeit - SPUREN[0].seit > 0.5) SPUREN.shift();
    while (KRAENZE.length && state.zeit - KRAENZE[0].t0 > 0.7) KRAENZE.shift();
    while (ZAHLEN.length && state.zeit - ZAHLEN[0].t0 > 1.4) ZAHLEN.shift();
  }
  // Ein Apfel zerplatzt: zwei, drei Schnitze und Saft in der Richtung des Bolzens.
  function platzen(x, y, r, vx, vy, gold, viel = 1) {
    const n = ruhig() ? 3 : Math.round(9 * viel);
    const kx = vx * 0.16, ky = vy * 0.16;
    for (let i = 0; i < 3; i += 1) teil(gold ? "goldschnitz" : "schnitz", x, y, kx + (Math.random() - 0.5) * 7, ky + 1 + Math.random() * 4, 0.9 + Math.random() * 0.5, r * (0.75 + Math.random() * 0.3), "");
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = 2 + Math.random() * 7;
      teil("saft", x, y, kx * 1.4 + Math.cos(w) * v, ky * 1.4 + Math.sin(w) * v, 0.35 + Math.random() * 0.4, r * (0.1 + Math.random() * 0.16), gold ? (i % 2 ? GOLD : "#fff2b0") : i % 3 ? CREME : ROT);
    }
  }
  function zeichneTeile() {
    for (const p of TEILE) {
      if (p.t >= p.leben) continue;
      const k = p.t / p.leben, a = k > 0.7 ? (1 - k) / 0.3 : 1;
      if (p.art === "saft") { g.globalAlpha = a; rund(g, p.farbe, p.x, p.y, p.r * (1 - 0.4 * k)); continue; }
      g.globalAlpha = a;
      g.save(); g.translate(p.x, p.y); g.rotate(p.w);
      if (p.art === "schnitz" || p.art === "goldschnitz") {
        // Ein halber Apfel: Schale, Fleisch, Kerne.
        g.fillStyle = p.art === "schnitz" ? ROT : GOLD; g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI); g.closePath(); g.fill();
        g.fillStyle = "#fff6d8"; g.beginPath(); g.ellipse(0, 0, p.r * 0.84, p.r * 0.8, 0, 0, Math.PI); g.closePath(); g.fill();
        rund(g, "#5a3420", -0.14 * p.r, 0.24 * p.r, 0.06 * p.r, 0.12 * p.r); rund(g, "#5a3420", 0.14 * p.r, 0.24 * p.r, 0.06 * p.r, 0.12 * p.r);
      } else if (p.art === "stern") fl(g, p.farbe, [-p.r, 0, -p.r * 0.2, p.r * 0.2, 0, p.r, p.r * 0.2, p.r * 0.2, p.r, 0, p.r * 0.2, -p.r * 0.2, 0, -p.r, -p.r * 0.2, -p.r * 0.2]);
      else fl(g, p.farbe, [-p.r, -p.r * 0.35, p.r * 0.8, -p.r * 0.5, p.r, p.r * 0.3, -p.r * 0.7, p.r * 0.45]);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  // Ein Strahlenkranz wie auf dem Plakat: Keile, die aufspringen und verlöschen.
  function zeichneKraenze() {
    for (const k of KRAENZE) {
      const t = (state.zeit - k.t0) / k.dauer;
      if (t >= 1 || t < 0) continue;
      const auf = 1 - (1 - t) * (1 - t) * (1 - t), R = k.r * (0.35 + 0.65 * auf), i0 = k.r * auf * auf * 0.92;
      g.globalAlpha = (1 - t) * k.stark; g.fillStyle = k.farbe;
      g.beginPath();
      for (let i = 0; i < k.n; i += 1) {
        const w = k.w + (i / k.n) * TAU, b = TAU / k.n * 0.24, rr = R * (i % 2 ? 1 : 0.72);
        g.moveTo(k.x + Math.cos(w - b) * i0, k.y + Math.sin(w - b) * i0); g.lineTo(k.x + Math.cos(w - b * 0.7) * rr, k.y + Math.sin(w - b * 0.7) * rr); g.lineTo(k.x + Math.cos(w + b * 0.7) * rr, k.y + Math.sin(w + b * 0.7) * rr); g.lineTo(k.x + Math.cos(w + b) * i0, k.y + Math.sin(w + b) * i0); g.closePath();
      }
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function kranz(x, y, r, dauer = 0.32, stark = 0.95, n = 14, farbe = CREME) { KRAENZE.push({ x, y, r, dauer, stark, n, farbe, w: Math.random() * TAU, t0: state.zeit }); if (KRAENZE.length > 12) KRAENZE.shift(); }
  function zeichneZahlen() {
    if (!ZAHLEN.length) return;
    pixel();
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const z of ZAHLEN) {
      const t = state.zeit - z.t0;
      if (t > z.dauer) continue;
      const auf = t < 0.12 ? 0.5 + 0.75 * (t / 0.12) : t < 0.2 ? 1.25 - 0.25 * (t - 0.12) / 0.08 : 1;
      const gr = Math.max(13 * view.dpr, M(z.gross)) * auf;
      g.globalAlpha = clamp((z.dauer - t) / 0.25, 0, 1);
      g.font = `900 ${Math.round(gr)}px "Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", Impact, system-ui, sans-serif`;
      const px = clamp(X(z.x), gr, view.pw - gr), py = Math.max(view.frei * view.dpr + gr * 0.7, Y(z.y + 0.35 + t * 0.9));
      g.lineWidth = gr * 0.2; g.strokeStyle = TINTE; g.strokeText(z.text, px, py); g.fillStyle = z.farbe; g.fillText(z.text, px, py);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Das Volk: dunkle Rücken am unteren Rand, in zwei Haltungen
  // ---------------------------------------------------------------------------
  function volkMalen(F, A, jubelt, reihe) {
    const r = kern.wuerfel(88 + reihe * 7);
    const s = (A.hoch ? 1.5 : 1.15) * (reihe ? 1 : 0.86), hoehe = 3.1 * s;
    const m = A.mc * view.dpr, c = leinwand(view.pw + 2 * m, hoehe * m), x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, m - A.L * m, hoehe * m);
    const farbe = reihe ? F.volk : F.mitteS, kante = reihe ? F.mitteS : F.mitteL;
    const luecke = A.hoch ? 0 : 5.4;
    for (let px = A.L - 0.6 + reihe * 0.4; px < A.R + 0.8; px += (0.86 + r() * 0.3) * s) {
      const h = (1.18 + r() * 0.3 + (reihe ? 0 : 0.42)) * s, art = Math.floor(r() * 5), arm = r();
      if (Math.abs(px) < luecke) continue;
      fl(x, farbe, [px - 0.52 * s, -0.4, px - 0.5 * s, h - 0.5 * s, px - 0.3 * s, h - 0.26 * s, px + 0.3 * s, h - 0.26 * s, px + 0.5 * s, h - 0.5 * s, px + 0.52 * s, -0.4]);
      fl(x, kante, [px - 0.52 * s, -0.4, px - 0.5 * s, h - 0.5 * s, px - 0.3 * s, h - 0.26 * s, px - 0.18 * s, h - 0.26 * s, px - 0.38 * s, h - 0.54 * s, px - 0.42 * s, -0.4]);
      rund(x, farbe, px, h, 0.27 * s, 0.31 * s);
      if (art === 0) fl(x, farbe, [px - 0.5 * s, h + 0.1 * s, px + 0.5 * s, h + 0.1 * s, px + 0.26 * s, h + 0.2 * s, px + 0.18 * s, h + 0.48 * s, px - 0.18 * s, h + 0.48 * s, px - 0.26 * s, h + 0.2 * s]);
      else if (art === 1) { rund(x, farbe, px, h + 0.3 * s, 0.17 * s); } else if (art === 2) fl(x, farbe, [px - 0.34 * s, h - 0.2 * s, px - 0.3 * s, h + 0.26 * s, px, h + 0.46 * s, px + 0.3 * s, h + 0.26 * s, px + 0.34 * s, h - 0.2 * s]);
      else if (art === 3) { fl(x, farbe, [px - 0.3 * s, h + 0.08 * s, px - 0.24 * s, h + 0.38 * s, px + 0.24 * s, h + 0.38 * s, px + 0.3 * s, h + 0.08 * s]); strich(x, kante, 0.05 * s, [px + 0.14 * s, h + 0.36 * s, px + 0.36 * s, h + 0.72 * s]); }
      if (jubelt && arm < 0.72) {
        const d = r() < 0.5 ? -1 : 1;
        strich(x, farbe, 0.17 * s, [px + 0.36 * d * s, h - 0.42 * s, px + 0.56 * d * s, h + 0.2 * s, px + 0.42 * d * s, h + 0.78 * s]);
        if (arm < 0.24) strich(x, farbe, 0.17 * s, [px - 0.36 * d * s, h - 0.42 * s, px - 0.54 * d * s, h + 0.16 * s, px - 0.44 * d * s, h + 0.72 * s]);
        else if (arm > 0.5) fl(x, farbe, [px + 0.14 * d * s, h + 0.86 * s, px + 0.7 * d * s, h + 0.92 * s, px + 0.58 * d * s, h + 1.18 * s, px + 0.28 * d * s, h + 1.14 * s]);
      }
    }
    return { c, m, hoehe, s };
  }
  function zeichneVolk(b) {
    if (!b?.volk) return;
    pixel();
    const j = state.jubel, t = state.zeit;
    for (let i = 0; i < 2; i += 1) {
      const v = b.volk[i * 2 + (j > 0.22 ? 1 : 0)];
      if (!v) continue;
      const hub = Math.abs(Math.sin(t * 8 + i * 1.7)) * 0.34 * j + Math.sin(t * 1.1 + i) * 0.03 + 0.12 * state.raunen;
      // Hochkant füllen sie den Fuss des Blatts, quer schauen sie an den Seiten herein.
      const grund = V.hoch ? V.B - (i ? 0.6 : 0.12) : V.B - (i ? 0.75 : 0.1);
      g.drawImage(v.c, Math.round(-v.m + Math.sin(t * 0.7 + i * 2) * M(0.06) * (0.4 + j)), Math.round(Y(grund + v.hoehe + hub)));
    }
  }

  // ---------------------------------------------------------------------------
  // Eine Szene
  // ---------------------------------------------------------------------------
  // Die Zeit der Szene ist die Spielzeit des Laufs, zwischen zwei Schritten
  // weitergerechnet (tau, in Schritten): Alles, was fliegt, ist eine Formel.
  const lauf = () => state.demo?.S || state.S;
  let tau = 0;
  const tSek = () => tau * kern.DT;

  // Der nächste Wurf aus dieser Hand: wie weit ausgeholt ist (0 … 1), und wie lange der letzte her ist.
  const holt = { vor: 0, her: 9, art: "apfel" };
  function ausholen(S, von) {
    const A = S.A, t = (tau - S.abTick) * kern.DT;
    holt.vor = 0; holt.her = 9; holt.art = "apfel";
    if (S.schuss) return holt;
    for (const w of A.wuerfe) {
      if (w.von !== von) continue;
      const d = w.t - t;
      if (d <= 0) holt.her = Math.min(holt.her, -d);
      else if (d < 0.42) { holt.vor = Math.max(holt.vor, 1 - d / 0.42); holt.art = w.art; }
    }
    return holt;
  }
  // Wo die Hand ist: Ruhe → Ausholen → Wurf (genau am Ort O) → zurück.
  const handOrt = { x: 0, y: 0, da: "" };
  function wurfHand(S, von, O, b) {
    const h = ausholen(S, von), rx = O.x + b * 0.32, ry = O.y - 1.35;
    handOrt.da = "";
    if (h.her < 0.34 && h.vor < 0.35) { const k = h.her / 0.34; handOrt.x = lerp(O.x + b * 0.05, rx, k * k); handOrt.y = lerp(O.y + 0.12 * (1 - k), ry, k * k); return; }
    if (h.vor > 0) {
      const k = h.vor;
      if (k < 0.6) { const u = k / 0.6; handOrt.x = lerp(rx, O.x - b * 0.22, u); handOrt.y = lerp(ry, O.y - 1.6, u); } else { const u = (k - 0.6) / 0.4; handOrt.x = lerp(O.x - b * 0.22, O.x, u); handOrt.y = lerp(O.y - 1.6, O.y, u * u); }
      handOrt.da = h.art; return;
    }
    handOrt.x = rx; handOrt.y = ry;
  }

  // Wolken: drei flache Bänke, die langsam ziehen.
  const WOLKEN = [[-3.6, 7.0, 1.0], [2.6, 8.4, 0.8], [7.4, 6.4, 1.15], [-8.6, 8.8, 0.9]];
  // Sie stehen hinter den Häusern am Rand: Deren Umriss bleibt ausgespart.
  const RANDHAUS = [3.9, 0, 3.9, 6.9, 4.9, 6.9, 4.9, 8.35, 4.25, 8.35, 6.8, 11.15, 9.3, 8.35, 8.95, 8.35, 8.95, 6.5, 10.4, 8.25, 20, 8.25, 20, 0];
  function zeichneWolken(A) {
    if (P.wolken || P.polar) return;
    const breit = A.R - A.L + 6;
    g.save();
    g.beginPath(); g.rect(A.L - 1, A.B - 1, A.R - A.L + 2, A.T - A.B + 2);
    for (const s of [-1, 1]) { g.moveTo(s * RANDHAUS[0], RANDHAUS[1]); for (let i = 2; i < RANDHAUS.length; i += 2) g.lineTo(s * RANDHAUS[i], RANDHAUS[i + 1]); g.closePath(); }
    g.clip("evenodd");
    g.fillStyle = P.dunst;
    for (const [x0, y, s] of WOLKEN) {
      let x = x0 + state.zeit * 0.09 * s + state.wolkenWeg;
      x = A.L - 3 + ((((x - A.L + 3) % breit) + breit) % breit);
      g.beginPath();
      g.moveTo(x - 1.5 * s, y); g.lineTo(x + 1.6 * s, y);
      g.quadraticCurveTo(x + 1.7 * s, y + 0.32 * s, x + 1.0 * s, y + 0.34 * s); g.quadraticCurveTo(x + 0.8 * s, y + 0.78 * s, x + 0.2 * s, y + 0.62 * s); g.quadraticCurveTo(x - 0.3 * s, y + 0.86 * s, x - 0.62 * s, y + 0.42 * s); g.quadraticCurveTo(x - 1.5 * s, y + 0.5 * s, x - 1.5 * s, y);
      g.fill();
    }
    g.restore();
  }

  const FLOCKEN = Array.from({ length: 74 }, (_, i) => { const r = kern.wuerfel(i * 77 + 5); r(); return { x: r(), y: r(), v: 0.7 + r() * 0.9, s: 0.03 + r() * r() * 0.1, w: r() * TAU }; });
  function zeichneWetter(A) {
    const wind = state.windBild, B = A.R - A.L + 2, H = A.T - A.B + 1;
    if (P.wetter === "schnee") {
      g.fillStyle = P.schneeL; g.beginPath();
      for (const f of FLOCKEN) {
        const y = A.T + 0.5 - (((f.y * H + state.zeit * f.v * 1.5) % H + H) % H);
        const x = A.L - 1 + ((((f.x * B + Math.sin(state.zeit * 0.8 + f.w) * 0.4 + state.windWeg * f.v) % B) + B) % B);
        g.moveTo(x + f.s, y); g.arc(x, y, f.s, 0, TAU);
      }
      g.fill();
    } else if (P.wetter === "laub" || Math.abs(wind) > 0.3) {
      // Der Wind trägt Blätter – und Striche, an denen man ihn sieht.
      const n = P.wetter === "laub" ? 30 : 14;
      for (let i = 0; i < n; i += 1) {
        const f = FLOCKEN[i], x = A.L - 1 + ((((f.x * B + state.windWeg * 2.2 * f.v) % B) + B) % B), y = 0.6 + f.y * 10 + Math.sin(state.zeit * 2 * f.v + f.w) * 0.5;
        if (i % 3) { const l = 0.5 + 0.35 * Math.abs(wind); g.globalAlpha = 0.5; strich(g, P.schneeL, 0.03, [x, y, x - Math.sign(wind || 1) * l, y + 0.05]); g.globalAlpha = 1; } else {
          const c = Math.cos(state.zeit * 5 * f.v + f.w) * 0.16, s = 0.1;
          fl(g, i % 2 ? HL("#e0a030") : HL("#7a5a3a"), [x - 0.17, y, x, y + s + c * 0.4, x + 0.17, y + 0.03, x, y - s * 0.6 + c * 0.4]);
        }
      }
    }
  }

  // Die Gegner: blasse kleine Schützen hinten auf dem Platz, mit Namen.
  const PLAETZE = [-0.95, 1.05, -3.15, 3.0, 0.2, -1.9, 2.1, -4.0, 4.1];
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit" || state.demo) return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    let i = 0;
    const namen = [];
    orte.forEach((o) => {
      // Wem zugeschaut wird, steht schon als Tell da.
      if (o.ziel) return;
      if (i >= PLAETZE.length) return;
      const x = PLAETZE[i], y = 0.42 - (i % 2) * 0.12, w = o.a * Math.PI / 180;
      i += 1;
      welt();
      g.globalAlpha = 0.62 * (o.blass ?? 1);
      g.translate(x, y);
      const f = o.farbe || "#d9c7ff";
      fl(g, f, [-0.3, 0, -0.24, 0.55, -0.1, 0.72, 0.1, 0.72, 0.24, 0.55, 0.3, 0]); rund(g, f, 0, 0.9, 0.16);
      g.translate(0, 0.72); g.rotate(w);
      strich(g, f, 0.09, [-0.2, 0, 0.62, 0], "butt"); g.lineWidth = 0.07; g.beginPath(); g.moveTo(0.36, 0.4); g.quadraticCurveTo(0.62, 0.2, 0.58, 0); g.quadraticCurveTo(0.62, -0.2, 0.36, -0.4); g.stroke();
      g.globalAlpha = 1;
      namen.push({ ...o, sx: X(x) / view.dpr, sy: Y(y + 1.5) / view.dpr, weit: "" });
    });
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.save(); window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH }); g.restore();
  }

  // Ein Plakat hinlegen – ganz, oder (im Wechsel) nur so weit der Kreis
  // reicht: in schmalen Streifen kopiert statt mit einer weichen Maske, das
  // ist viel billiger; die Treppen verdeckt der Ring.
  let kreis = null;
  function blattLegen(c) {
    pixel();
    if (!kreis) { g.drawImage(c, 0, 0); return; }
    const { x, y, r } = kreis, h = 6;
    for (let py = Math.max(0, Math.floor((y - r) / h) * h); py < Math.min(view.ph, y + r); py += h) {
      const dy = Math.max(Math.abs(py - y), Math.abs(py + h - y)) - h * 0.5, l = r * r - dy * dy;
      if (l <= 0) continue;
      const b = Math.sqrt(l), x0 = Math.max(0, Math.round(x - b)), x1 = Math.min(view.pw, Math.round(x + b)), hh = Math.min(h, view.ph - py);
      if (x1 > x0) g.drawImage(c, x0, py, x1 - x0, hh, x0, py, x1 - x0, hh);
    }
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  }

  // Der Markt mit allem, was darauf geschieht.
  function zeichneMarkt(sz, ruht) {
    const A = V, S = lauf(), t = tSek(), b = plakatHolen(sz, true);
    blattLegen(b.c);
    welt();
    zeichneWolken(A);
    const wind = ruht ? 0 : state.windBild;
    // Fahnen an den Giebeln.
    for (const s of [-1, 1]) { strich(g, P.holz, 0.09, [s * 5.0, 8.7, s * 4.5, 10.15]); fahne(s * 4.5, 10.1, 1.35, 0.85, Math.abs(wind) < 0.12 ? 0.16 : wind / 1.7, s); }
    if (P.fackeln) for (const s of [-1, 1]) { strich(g, P.holz, 0.13, [s * 4.98, 4.0, s * 4.55, 4.4]); flamme(s * 4.55, 4.4, 0.62, s * 3); }
    // Der Hut auf der Stange.
    g.save(); g.translate(1.72, 4.55); g.rotate(Math.sin(state.zeit * 1.7) * 0.05 - clamp(wind, -2, 2) * 0.1);
    fl(g, DK("#3f6d4c"), [-0.5, 0, 0.52, 0, 0.5, 0.1, 0.27, 0.13, 0.16, 0.5, -0.18, 0.52, -0.26, 0.13, -0.5, 0.1]); fl(g, HL("#5b9a68"), [-0.5, 0.04, -0.26, 0.13, -0.18, 0.52, 0.0, 0.51, -0.05, 0.12, 0, 0.04]); strich(g, HL(GOLD), 0.07, [0.2, 0.16, 0.5, 0.55, 0.46, 0.86]);
    g.restore();
    zeichneGeister();
    welt();

    const mit = ruht || S.schuss ? null : S.A.mit, bald = !ruht && !S.schuss ? S.A : null;
    // In den Lauben.
    if (bald && (mit.includes("fenster") || state.laube > 0.02)) for (const s of [-1, 1]) {
      const O = s < 0 ? kern.ORT.laubeL : kern.ORT.laubeR; wurfHand(S, O === kern.ORT.laubeL ? "laubeL" : "laubeR", { x: O.x, y: O.y + 0.55 }, -s);
      const k = state.laube, cx = O.x + s * 0.28;
      g.save(); g.beginPath(); g.rect(cx - 1.5, 6.6, 3, 4); g.clip();
      g.translate(0, -1.4 * (1 - k)); werfer(s < 0 ? "walter" : "hedwig", cx, 5.75, -s, handOrt.x, Math.max(6.7, handOrt.y), handOrt.da, 0);
      g.restore();
    }
    // Der Knecht des Vogts wirft Steine und Töpfe.
    if (state.knecht > 0.02) {
      const O = kern.ORT.knecht; wurfHand(S, "knecht", O, -1);
      const rx = 2.2 * (1 - state.knecht) * (1 - state.knecht);
      werfer("knecht", O.x + 0.42 + rx, 0.12, -1, handOrt.x + rx, handOrt.y, handOrt.da, 0);
    }
    // Walter und Hedwig mit ihren Körben.
    const freut = state.jubel;
    for (const s of [-1, 1]) {
      const O = s < 0 ? kern.ORT.links : kern.ORT.rechts, cx = O.x + s * 0.34;
      if (ruht) { handOrt.x = O.x - s * 0.3; handOrt.y = freut > 0.2 ? 2.4 : 1.2; handOrt.da = ""; } else wurfHand(S, s < 0 ? "links" : "rechts", O, -s);
      werfer(s < 0 ? "walter" : "hedwig", cx, s < 0 ? 0.36 : 0.2, -s, handOrt.x, handOrt.y, handOrt.da, handOrt.da ? 0 : freut);
      korb(cx + s * 0.06, 0.0, s);
    }
    if (!ruht && !S.schuss) {
      // Die Wippe mit dem grossen Korb, der Mehlsack fällt darauf.
      if (mit.includes("korb")) wippe(S, t);
      for (const F of S.A.fass) {
        const tt = t - S.abTick * kern.DT - F.t;
        if (tt < -0.2 || tt > F.ende + 0.3) continue;
        fass(F.x0 + F.v * tt, 0.66, -F.v * tt / 0.66);
      }
    }
    tell(state.w, state.blick, state.sehne, state.bolzenDa, state.sehne > 0.985, state.rueck);
    if (ruht) return;
    zeichneSchild(S);
    zeichneDinge(S, t);
    zeichneBolzen(S, t);
    welt();
    zeichneVisier(S);
    zeichneFleck();
    zeichneKraenze();
    zeichneTeile();
    zeichneWetter(A);
    zeichneVolk(b);
    zeichneZahlen();
  }

  function korb(x, y, s) {
    for (let i = 0; i < 4; i += 1) { g.save(); g.translate(x - 0.24 + i * 0.16, y + 0.42 + (i % 2) * 0.05); g.scale(0.15, 0.15); g.fillStyle = CREME; g.beginPath(); g.arc(0, 0, 1.2, 0, TAU); g.fill(); g.fillStyle = i % 2 ? ROT : ROT_S; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }
    fl(g, HL(HOLZ), [x - 0.36, y + 0.42, x + 0.36, y + 0.42, x + 0.27, y, x - 0.27, y]); fl(g, DK(HOLZ), [x + 0.04, y + 0.42, x + 0.36, y + 0.42, x + 0.27, y, x + 0.04, y]);
    strich(g, DK(LEDER), 0.04, [x - 0.33, y + 0.28, x + 0.33, y + 0.28], "butt"); strich(g, DK(LEDER), 0.04, [x - 0.3, y + 0.14, x + 0.3, y + 0.14], "butt");
  }
  function fass(x, y, w) {
    g.globalAlpha = 0.32; rund(g, TINTE, x, 0.03, 0.74, 0.1); g.globalAlpha = 1;
    rund(g, TINTE, x, y, 0.72); rund(g, HL(HOLZ), x, y, 0.64);
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, 0.64, 0, TAU); g.clip(); g.fillStyle = DK(HOLZ); g.fillRect(0.12, -0.7, 0.6, 1.4);
    g.rotate(w); for (let i = -2; i <= 2; i += 1) strich(g, DK(LEDER), 0.045, [-0.7, i * 0.24, 0.7, i * 0.24], "butt"); fl(g, HL(LEDER), [-0.62, -0.09, -0.62, 0.09, 0.62, 0.09, 0.62, -0.09]);
    g.restore();
    g.strokeStyle = HL("#5a6b78"); g.lineWidth = 0.09; g.beginPath(); g.arc(x, y, 0.6, 0, TAU); g.stroke();
  }
  function wippe(S, t) {
    const ab = t - S.abTick * kern.DT;
    let K0 = null;
    for (const k of S.A.korb) if (ab < k.t + 1.1) { K0 = k; break; }
    if (!K0) K0 = S.A.korb[S.A.korb.length - 1];
    if (!K0) return;
    const s = K0.seite === "korbL" ? -1 : 1, d = ab - K0.t;    // d = 0: der Korb schnellt hoch
    const da = clamp((d + 1.5) / 0.35, 0, 1) * clamp((1.3 - d) / 0.35, 0, 1);
    if (da <= 0) return;
    const cx = s * 1.72, neig = d < 0 ? -0.24 : lerp(-0.24, 0.3, Math.min(1, d / 0.07)) + Math.sin(d * 18) * 0.05 * Math.exp(-d * 5);
    g.save(); g.translate(cx, -0.9 * (1 - da)); g.scale(s, 1);
    fl(g, DK(HOLZ), [-0.3, 0, 0, 0.62, 0.3, 0]);
    g.save(); g.translate(0, 0.62); g.rotate(neig);
    fl(g, DK(LEDER), [-1.2, -0.08, -1.2, 0.09, 1.3, 0.09, 1.3, -0.08]); fl(g, HL(HOLZ), [-1.2, 0, -1.2, 0.09, 1.3, 0.09, 1.3, 0]);
    // Der Korb vorne – voll, bis er schnellt.
    if (d < 0.02) for (let i = 0; i < 5; i += 1) { rund(g, CREME, 0.58 + i * 0.15, 0.55 + (i % 2) * 0.09, 0.16); rund(g, i % 2 ? ROT : ROT_S, 0.58 + i * 0.15, 0.55 + (i % 2) * 0.09, 0.125); }
    fl(g, HL(HOLZ), [0.4, 0.52, 1.36, 0.52, 1.24, 0.09, 0.52, 0.09]); fl(g, DK(HOLZ), [0.94, 0.52, 1.36, 0.52, 1.24, 0.09, 0.94, 0.09]);
    g.restore();
    // Der Mehlsack.
    const sy = d < 0 ? 1.0 + 60 * d * d * (d > -0.42 ? 1 : 0) + (d <= -0.42 ? 12 : 0) : 0.28 + 0.1 * Math.exp(-d * 6);
    if (sy < 11) { fl(g, HL("#f1e4c4"), [-1.36, sy, -1.44, sy + 0.55, -1.12, sy + 0.82, -0.72, sy + 0.8, -0.44, sy + 0.5, -0.52, sy]); fl(g, DK("#f1e4c4"), [-0.86, sy, -0.82, sy + 0.8, -0.72, sy + 0.8, -0.44, sy + 0.5, -0.52, sy]); strich(g, DK(LEDER), 0.06, [-1.08, sy + 0.76, -0.78, sy + 0.76]); }
    g.restore();
  }
  function zeichneSchild(S) {
    if (!S.A.schild || S.schuss) return;
    const s = kern.schildBei(S, tau);
    if (!s || s.y > 13.4) return;
    welt();
    strich(g, P.holz, 0.06, [s.x - 0.55, s.y + 0.5, s.x * 0.75 - 0.4, s.y + 9], "butt"); strich(g, P.holz, 0.06, [s.x + 0.55, s.y + 0.5, s.x * 0.75 + 0.4, s.y + 9], "butt");
    g.save(); g.translate(s.x, s.y); g.rotate(-s.neig * 0.5);
    fl(g, TINTE, [-0.95, -0.65, -0.95, 0.65, 0.95, 0.65, 0.95, -0.65]); fl(g, HL(HOLZ), [-0.85, -0.55, -0.85, 0.55, 0.85, 0.55, 0.85, -0.55]); fl(g, DK(HOLZ), [0.2, -0.55, 0.2, 0.55, 0.85, 0.55, 0.85, -0.55]);
    // Der goldene Bär des Wirtshauses.
    fl(g, HL(GOLD), [-0.5, -0.36, -0.46, 0.02, -0.56, 0.16, -0.44, 0.3, -0.3, 0.24, -0.1, 0.3, 0.3, 0.28, 0.52, 0.06, 0.5, -0.36, 0.32, -0.36, 0.28, -0.12, -0.16, -0.12, -0.22, -0.36]);
    for (const st of state.stecken) if (st.art === "schild") { g.save(); g.translate(st.x, st.y); g.rotate(st.w); strich(g, TINTE, 0.12, [-0.7, 0, 0, 0], "butt"); strich(g, "#fff3d2", 0.06, [-0.68, 0, 0, 0], "butt"); fl(g, GOLD, [-0.76, 0.12, -0.5, 0, -0.76, -0.12]); g.restore(); }
    g.restore();
  }

  function zeichneDinge(S, t) {
    welt();
    // Zuerst die Schatten am Boden: Wo ein Apfel ankommt, zieht er sich zusammen.
    for (const d of S.dinge) {
      const tt = t - d.tick * kern.DT + d.rest, y = kern.dingY(d, tt), x = kern.dingX(d, tt), k = clamp(1 - y / 9, 0, 1);
      g.globalAlpha = 0.1 + 0.4 * k * k; rund(g, TINTE, x, 0.0, d.r * (1.5 - 0.6 * k), 0.14 * (1.3 - 0.5 * k));
      if (d.art === "apfel" && y < 3.4 && d.vy - d.g * tt < 0) { g.globalAlpha = clamp((3.4 - y) / 2, 0, 1) * (0.55 + 0.45 * Math.sin(state.zeit * 24)); g.strokeStyle = CREME; g.lineWidth = 0.07; g.beginPath(); g.ellipse(x, 0, d.r * 1.9, 0.24, 0, 0, TAU); g.stroke(); }
    }
    g.globalAlpha = 1;
    for (const d of S.dinge) {
      const tt = t - d.tick * kern.DT + d.rest, x = kern.dingX(d, tt), y = kern.dingY(d, tt);
      if (d.art === "topf") {
        welt(); flamme(x, y + d.r * 0.6, 0.72 + 0.08 * Math.sin(state.zeit * 20), d.nr);
        if (Math.random() < 0.12) teil("saft", x, y + 0.7, -d.vx * 0.2, 1, 0.4, 0.07, "#ffb347");
        lege(dingBild("topf", d.r), x, y, Math.sin(tt * 3 + d.nr) * 0.14);
      } else lege(dingBild(d.art, d.r), x, y, d.art === "stein" ? tt * 2.6 : -(d.vx < 0 ? -1 : 1) * (tt * 2.2 + d.nr));
      if (d.art === "gold" && !ruhig()) {
        welt(); g.save(); g.translate(x, y); const u = (state.zeit * 1.6 + d.nr * 0.3) % 1, r = d.r * 0.55 * Math.sin(u * Math.PI);
        g.rotate(0.3); fl(g, "#fffbe0", [-r + d.r * 0.55, d.r * 0.55, d.r * 0.55 - r * 0.16, d.r * 0.55 + r * 0.16, d.r * 0.55, d.r * 0.55 + r, d.r * 0.55 + r * 0.16, d.r * 0.55 + r * 0.16, d.r * 0.55 + r, d.r * 0.55, d.r * 0.55 + r * 0.16, d.r * 0.55 - r * 0.16, d.r * 0.55, d.r * 0.55 - r, d.r * 0.55 - r * 0.16, d.r * 0.55 - r * 0.16]); g.restore();
      }
    }
  }

  // Die Bolzen und ihre Spur: ein heller Keil, der stehen bleibt, wenn einer mehrere trifft.
  function spur(b, t0, t1, a, breit) {
    const x0 = kern.dingX(b, t0), y0 = kern.dingY(b, t0), x1 = kern.dingX(b, t1), y1 = kern.dingY(b, t1);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * breit, ny = (x1 - x0) / l * breit;
    g.globalAlpha = a; fl(g, CREME, [x0, y0, x1 + nx, y1 + ny, x1 - nx, y1 - ny]); g.globalAlpha = 1;
  }
  function zeichneBolzen(S, t) {
    welt();
    for (const s of SPUREN) { const k = (state.zeit - s.seit) / (s.n > 1 ? 0.45 : 0.16); if (k < 1) spur(s.b, s.n > 1 ? 0 : Math.max(0, s.t1 - 0.1), s.t1, (1 - k) * (s.n > 1 ? 0.95 : 0.6), (s.n > 1 ? 0.05 + 0.035 * s.n : 0.05) * (1 - 0.5 * k)); }
    for (const b of S.bolzen) {
      const tt = Math.max(0, t - b.tick * kern.DT);
      spur(b, Math.max(0, tt - (b.n > 1 ? 0.4 : 0.12)), tt, 0.75, 0.05 + 0.03 * Math.min(5, b.n));
      bolzenForm(kern.dingX(b, tt), kern.dingY(b, tt), Math.atan2(b.vy - b.g * tt, b.vx + b.ax * tt));
    }
  }

  // Wohin der Bolzen fliegt: eine gepunktete Linie, die mit dem Fortschritt kürzer wird.
  function visierLang(S) { return S.schuss ? Math.max(1.9, 3.4 - 0.5 * S.schuss.B.n) : kern.drei(S.A.q, 6.0, 3.6, 2.6); }
  function zeichneVisier(S) {
    if (state.endet || state.sehne < 0.06 || (S.schuss && (S.schuss.phase !== "zielen" || S.schuss.weg))) return;
    const b = kern.bolzenNeu(state.w, state.sehne * K.STUFEN, S.wind);
    const v = Math.hypot(b.vx, b.vy), L = visierLang(S) * (0.35 + 0.65 * state.sehne), fl0 = (state.zeit * 1.6) % 0.5;
    for (let l = 0.3 + fl0; l < L; l += 0.5) {
      const tt = l / v, k = 1 - l / L, r = 0.045 + 0.045 * k;
      const x = kern.dingX(b, tt), y = kern.dingY(b, tt);
      g.globalAlpha = Math.min(1, k * 1.6) * 0.9; rund(g, TINTE, x, y, r + 0.035); rund(g, "#fff8e0", x, y, r);
    }
    g.globalAlpha = 1;
  }

  // Der Apfel, der gefallen ist.
  function zeichneFleck() {
    const F = state.fleck;
    if (!F) return;
    const k = Math.min(1, (state.zeit - F.t0) / 0.12), r = F.r * 2.1 * k;
    g.save(); g.translate(F.x, 0.0);
    fl(g, CREME, F.p.map((v, i) => v * r * (i % 2 ? 0.34 : 1.12))); fl(g, ROT, F.p.map((v, i) => v * r * (i % 2 ? 0.27 : 1)));
    rund(g, "#fff6d8", 0.1 * r, 0.02, 0.4 * r, 0.1 * r); rund(g, "#5a3420", 0.02 * r, 0.03, 0.05 * r, 0.03 * r); rund(g, "#5a3420", 0.2 * r, 0.0, 0.05 * r, 0.03 * r);
    g.restore();
  }

  // Der Schuss: Tell links, Walter rechts, eine Scheibe, ein Apfel.
  function zeichneSchuss(sz) {
    const S = lauf(), X0 = S.schuss, t = tSek(), b = plakatHolen(sz, true), A = V;
    const B = X0 ? X0.B : state.letzter;
    blattLegen(b.c);
    if (!B) return;
    welt();
    const ziel = X0 ? kern.zielOrt(S, tau) : { x: B.x, y: B.y };
    const D = B.x, still = X0 && X0.phase === "zielen", ts = still ? t - X0.seit * kern.DT : 0;
    // Der Herzschlag geht durch die Scheibe.
    if (still) {
      const h = (ts * 1.15) % 1, sr = A.hoch ? 4.3 : 3.5, sy = A.hoch ? 5.0 : 4.3;
      g.globalAlpha = 0.55 * (1 - h) * (1 - h); g.strokeStyle = CREME; g.lineWidth = 0.1 + 0.16 * (1 - h);
      g.beginPath(); g.arc(D - 0.15, sy, sr * (1.06 + 0.3 * h), Math.PI * 0.02, Math.PI * 0.98); g.stroke(); g.globalAlpha = 1;
    }
    fahnenmast(D * 0.5 - 1.5, A.hoch ? 6.0 : 5.2);
    walter(B, ziel, t, X0, ansichtVon(sz).R);
    tell(state.w, state.blick, state.sehne, state.bolzenDa, state.sehne > 0.985, state.rueck);
    for (const st of state.stecken) if (st.art === "stamm") { g.save(); g.translate(st.x, st.y); g.rotate(st.w + Math.sin((state.zeit - st.t0) * 60) * 0.06 * Math.exp(-(state.zeit - st.t0) * 7)); bolzenForm(0.24, 0, 0); g.restore(); }
    zeichneBolzen(S, t);
    welt();
    zeichneVisier(S);
    zeichneKraenze();
    zeichneTeile();
    zeichneZahlen();
  }
  function fahnenmast(x, h) { strich(g, "#0c1530", 0.09, [x, 0.7, x, h], "butt"); fahne(x, h, 1.3, 0.8, Math.abs(state.windBild) < 0.12 ? 0.16 : state.windBild / 5, 2); }
  function walter(B, z, t, X0, rechts) {
    const wippt = B.wipp > 0, boden = z.y - B.y - 0.01;
    const getroffen = !X0 || X0.phase === "jubel", schreck = state.schreck > 0 ? state.schreck : 0;
    // Kommt der Bolzen zu tief, springt Walter zur Seite, bevor er da ist.
    const sk = state.sprung ? clamp((state.zeit - state.sprung) / 0.16, 0, 1) : 0, weg = Math.min(1.45, rechts - B.x - 0.5) * sk * (2 - sk), hops = Math.sin(sk * Math.PI) * 0.4;
    g.globalAlpha = 0.35; rund(g, TINTE, B.x + (wippt ? 0 : weg), 0.02, 0.8, 0.1); g.globalAlpha = 1;
    if (wippt) { const w = Math.sin(t * 2.2) * 0.1; g.save(); g.translate(B.x, 0.02); g.rotate(w); fl(g, DK(HOLZ), [-0.42, 0, -0.52, 0.5, -0.42, 0.97 + boden - 0.95, 0.42, 0.97 + boden - 0.95, 0.52, 0.5, 0.42, 0]); fl(g, HL(HOLZ), [-0.42, 0, -0.52, 0.5, -0.42, 0.97 + boden - 0.95, 0.06, 0.97 + boden - 0.95, 0.08, 0.5, 0.06, 0]); strich(g, TINTE, 0.07, [-0.48, 0.25, 0.48, 0.25], "butt"); strich(g, TINTE, 0.07, [-0.48, 0.72, 0.48, 0.72], "butt"); g.restore(); }
    // Er reicht genau bis unter den Apfel.
    const s = (B.y - B.r * 0.88) / 2.02;
    g.save(); g.translate(B.x + weg, Math.max(0, boden) * (1 - sk) + hops + (sk ? 0 : schreck * 0.12)); g.scale(-s, s);
    strich(g, DK(LEDER), 0.21, [-0.13, 0.8, -0.15, 0.1]); strich(g, HL(LEDER), 0.21, [0.13, 0.8, 0.15, 0.1]); strich(g, DK(HAAR), 0.16, [-0.2, 0.07, -0.08, 0.07]); strich(g, DK(HAAR), 0.16, [0.2, 0.07, 0.08, 0.07]);
    const auf = (getroffen && !state.endet) || sk > 0;
    glied(DK(HEMD), 0.18, -0.26, 1.38, auf ? -0.62 : -0.36, auf ? 2.0 : 0.78, 0.36, auf ? 1 : -1); glied(HL(HEMD), 0.18, 0.26, 1.38, auf ? 0.62 : 0.36, auf ? 2.0 : 0.78, 0.36, auf ? -1 : 1);
    fl(g, HL(HEMD), [-0.32, 0.72, -0.29, 1.42, -0.14, 1.52, 0.14, 1.52, 0.29, 1.42, 0.32, 0.72]); fl(g, DK(HEMD), [-0.32, 0.72, -0.29, 1.42, -0.14, 1.52, -0.02, 1.52, -0.02, 0.72]);
    fl(g, HL("#4f8a5c"), [0.1, 0.9, 0.12, 1.5, 0.28, 1.42, 0.3, 0.9]); fl(g, DK("#4f8a5c"), [-0.3, 0.9, -0.28, 1.42, -0.12, 1.5, -0.1, 0.9]); fl(g, DK(LEDER), [-0.31, 0.83, -0.31, 0.95, 0.31, 0.95, 0.31, 0.83]);
    rund(g, HL(HAUT), 0, 1.76, 0.225, 0.25); fl(g, HL("#d99b3d"), [-0.25, 1.7, -0.27, 1.9, -0.13, 2.03, 0.14, 2.03, 0.27, 1.9, 0.25, 1.7, 0.18, 1.88, -0.16, 1.88]);
    // Die Augen sind verbunden.
    if (!auf) { fl(g, HL("#ffffff"), [-0.24, 1.74, -0.24, 1.84, 0.24, 1.84, 0.24, 1.74]); fl(g, HL("#ffffff"), [-0.22, 1.8, -0.42, 1.68, -0.36, 1.6, -0.2, 1.74]); } else { strich(g, TINTE, 0.035, [0.05, 1.76, 0.1, 1.8, 0.15, 1.76]); strich(g, TINTE, 0.035, [-0.15, 1.76, -0.1, 1.8, -0.05, 1.76]); }
    g.fillStyle = TINTE; g.beginPath(); if (sk) { g.arc(0, 1.62, 0.06, 0, TAU); g.fill(); } else if (auf) { g.arc(0, 1.65, 0.08, Math.PI, TAU); g.fill(); } else strich(g, TINTE, 0.03, [-0.06, 1.62, 0.06, 1.62]);
    g.restore();
    if (!getroffen) { const f = state.apfelFall; lege(dingBild("apfel", B.r), z.x + (f ? f.x : 0), z.y + (f ? f.y : 0), f ? f.w : 0); welt(); }
  }

  // ---------------------------------------------------------------------------
  // Der Wechsel: Ein Plakat geht als Kreis im andern auf
  // ---------------------------------------------------------------------------
  function wechsle(zu, x, y, dauer, warten = 0) {
    if (state.wechsel) state.szene = state.wechsel.zu;
    state.wechsel = { zu, x, y, dauer, t0: state.zeit + warten };
  }
  function szeneMalen(sz, ruht) {
    P = farbenVon(sz); V = ansichtVon(sz);
    if (sz.art === "schuss") zeichneSchuss(sz); else zeichneMarkt(sz, ruht);
  }
  function zeichnen() {
    if (!g || !state.S || !view.markt || !state.szene) return;
    const S = lauf();
    const laeuft = state.demo || ((state.phase === "spiel" || state.phase === "zuschauen") && !state.endet);
    tau = laeuft && !S.aus ? S.tick - 1 + clamp((state.demo ? state.demo.rest : state.rest) / K.TAKT_MS, 0, 1) : S.tick;
    if (tau < 0) tau = 0;
    const st = ruhig() ? 0 : state.stoss * state.stoss * 7 * view.dpr;
    wackelX = st ? (Math.random() - 0.5) * st : 0; wackelY = st ? (Math.random() - 0.5) * st : 0;
    const w = state.wechsel;
    const schussLaeuft = (z) => z.art !== "schuss" && Boolean(S.schuss);
    szeneMalen(state.szene, schussLaeuft(state.szene));
    if (w && state.zeit > w.t0) {
      const k = clamp((state.zeit - w.t0) / w.dauer, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
      // Der Mittelpunkt steht in der alten Ansicht.
      const cx = X(w.x), cy = Y(w.y), weit = Math.hypot(Math.max(cx, view.pw - cx), Math.max(cy, view.ph - cy)) + 40, r = weit * e;
      kreis = { x: cx, y: cy, r };
      szeneMalen(w.zu, schussLaeuft(w.zu));
      kreis = null;
      g.restore(); pixel();
      const d = view.dpr;
      g.strokeStyle = CREME; g.lineWidth = 13 * d * (1 - 0.45 * k); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
      g.strokeStyle = TINTE; g.lineWidth = 4 * d; g.beginPath(); g.arc(cx, cy, r + 11 * d, 0, TAU); g.stroke();
      if (k >= 1) { state.szene = w.zu; state.wechsel = null; }
    }
    zeichneWort();
    zeichneAnsage();
    zeichneZug();
    pixel();
  }

  // Das grosse Wort am Himmel: der Titel des Plakats, solange es neu ist.
  function zeichneWort() {
    const W = state.wort;
    if (!W) return;
    const t = state.zeit - W.t0;
    if (t < 0) return;
    if (t > W.dauer) { state.wort = null; return; }
    const A = view.markt, d = view.dpr, bw = wortBreite(W.text);
    const h = Math.min((view.hoch ? 0.8 : 0.42) * view.cssW / bw, (view.hoch ? 1.55 : 1.3) * A.mc) * d, y0 = (view.frei + 8) * d + h * 1.2;
    g.lineJoin = "miter"; g.miterLimit = 1.6;
    // Zuerst alle dunklen Ränder, dann alle Buchstaben.
    for (const farbe of [TINTE, CREME]) {
      let px = view.pw / 2 - bw * h / 2, i = 0;
      g.strokeStyle = farbe; g.lineWidth = farbe === TINTE ? 0.36 : 0.21; g.lineCap = farbe === TINTE ? "square" : "butt";
      for (const z of W.text) {
        const [, ...zuege] = SCHRIFT[z];
        // Buchstabe um Buchstabe fällt das Wort ins Bild.
        const k = clamp((t - i * 0.045) / 0.22, 0, 1), aus = clamp((W.dauer - t - (W.text.length - i) * 0.02) / 0.25, 0, 1), dy = (1 - k) * (1 - k) * -h * 1.6;
        g.globalAlpha = Math.min(k, aus);
        g.setTransform(h, 0, 0, -h, px, y0 + dy);
        for (const p of zuege) { g.beginPath(); g.moveTo(p[0], p[1]); for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); g.stroke(); }
        px += nach(W.text, i) * h; i += 1;
      }
    }
    g.globalAlpha = 1; pixel();
  }

  // Die Ansage: ein Papierstreifen oben im Bild.
  function zeichneAnsage() {
    const A = state.ansage;
    if (!A || state.phase === "bereit") return;
    const t = state.zeit - A.t0;
    if (t < 0) return;
    if (t > A.dauer) { state.ansage = null; return; }
    const d = view.dpr, gr = Math.round(clamp(view.cssW / 27, 13, 19) * d);
    pixel();
    g.font = `800 ${gr}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    const w = Math.min(g.measureText(A.text).width, view.pw - gr * 2.4), auf = clamp(t / 0.16, 0, 1), zu = clamp((A.dauer - t) / 0.2, 0, 1), k = Math.min(1 - (1 - auf) * (1 - auf), zu);
    const unter = state.wort && state.wort.dauer < 99 ? Math.min((view.hoch ? 0.8 : 0.42) * view.cssW / wortBreite(state.wort.text), (view.hoch ? 1.55 : 1.3) * view.markt.mc) * d * 1.24 + 8 * d : 0;
    const cx = view.pw / 2, cy = view.frei * d + unter + gr * 1.75, hb = (w / 2 + gr * 0.95) * k, hh = gr * 0.98;
    g.fillStyle = TINTE; g.fillRect(cx - hb - 3 * d, cy - hh - 3 * d, 2 * hb + 6 * d, 2 * hh + 6 * d);
    g.fillStyle = CREME; g.fillRect(cx - hb, cy - hh, 2 * hb, 2 * hh);
    if (k > 0.85) { g.globalAlpha = (k - 0.85) / 0.15; g.fillStyle = TINTE; g.fillText(A.text, cx, cy + d, w); g.globalAlpha = 1; }
  }

  // Der Zug des Fingers: ein Ring, wo er aufgesetzt hat, und das Band bis zum
  // Finger. Vor dem Start zeigt ihn die Vorführung – so sieht man, was zu tun ist.
  function zeichneZug() {
    const d = view.dpr;
    let x0, y0, x1, y1, voll, a = 1;
    if (zeiger && state.phase !== "ende") {
      const r = canvas.getBoundingClientRect();
      x0 = (zeiger.x0 - r.left) * d; y0 = (zeiger.y0 - r.top) * d; x1 = (zeiger.x - r.left) * d; y1 = (zeiger.y - r.top) * d;
      voll = Math.hypot(zeiger.x - zeiger.x0, zeiger.y - zeiger.y0) >= ZUG_VOLL;
    } else if (state.demo || (state.phase === "zuschauen" && !state.endet) || (state.autopilot && state.phase === "spiel" && !state.endet)) {
      if (state.sehne < 0.05) return;
      const l = state.sehne * ZUG_VOLL * d;
      const sch = state.szene.art === "schuss";
      x0 = view.hoch || sch ? view.pw * 0.5 : view.pw * 0.8; y0 = sch && !view.hoch ? view.ph * 0.9 : view.hoch ? view.markt.oy * d + (view.cssH - view.markt.oy) * 0.2 * d : view.ph * 0.66;
      x1 = x0 - Math.cos(state.w) * l; y1 = y0 + Math.sin(state.w) * l; voll = state.sehne > 0.97; a = 0.9;
    } else if (state.neuling && state.phase === "spiel" && !state.endet && !state.S.abgeschossen && state.S.dinge.length && state.S.ms > 350) {
      // Wer neu ist und noch nicht geschossen hat, sieht den Zug zum ersten Apfel vorgemacht.
      const w = pilot.winkelZu(state.S, state.S.dinge[0], 0.1) ?? Math.PI / 2, u = (state.zeit * 0.75) % 1, l = clamp(u / 0.55, 0, 1) * ZUG_VOLL * d;
      x0 = view.hoch ? view.pw * 0.5 : view.pw * 0.8; y0 = view.hoch ? view.markt.oy * d + (view.cssH - view.markt.oy) * 0.2 * d : view.ph * 0.66;
      x1 = x0 - Math.cos(w) * l; y1 = y0 + Math.sin(w) * l; voll = u > 0.55; a = 0.8 * clamp((0.95 - u) / 0.12, 0, 1);
      if (a <= 0) return;
    } else return;
    pixel(); g.globalAlpha = a; g.lineCap = "round";
    g.strokeStyle = TINTE; g.lineWidth = 9 * d; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = voll ? GOLD : CREME; g.lineWidth = 4.5 * d; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.lineWidth = 7 * d; g.strokeStyle = TINTE; g.beginPath(); g.arc(x0, y0, 11 * d, 0, TAU); g.stroke(); g.lineWidth = 3 * d; g.strokeStyle = CREME; g.stroke();
    rund(g, TINTE, x1, y1, 17 * d); rund(g, voll ? GOLD : CREME, x1, y1, 14 * d);
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  const STUFEN_TON = [67, 72, 76, 79, 84, 88, 91];
  function zahl(text, x, y, gross, farbe = CREME, dauer = 0.85) {
    // Treffen mehrere dicht beieinander ein, stapeln sich die Zahlen, statt sich zu verdecken.
    for (let n = 0; n < 5; n += 1) {
      const z = ZAHLEN.find((o) => state.zeit - o.t0 < 0.45 && Math.abs(o.x - x) < 0.9 * gross && Math.abs(o.y + (state.zeit - o.t0) * 0.9 - y) < 0.42 * (gross + o.gross));
      if (!z) break;
      y = z.y + (state.zeit - z.t0) * 0.9 + 0.44 * (gross + z.gross);
    }
    ZAHLEN.push({ text, x, y, gross, farbe, dauer, t0: state.zeit });
    if (ZAHLEN.length > 14) ZAHLEN.shift();
  }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schuss") {
        state.w = e.b.w; state.sehne = 0; state.rueck = 1;
        ton("apfelschuss.schuss", { hoehe: 0.85 + 0.3 * (e.st / K.STUFEN), laut: 0.55 + 0.3 * (e.st / K.STUFEN) }, 0);
        if (state.phase === "spiel") kids()?.vibrate?.(5);
        if (S.schuss) {
          // Wie hoch käme er bei Walter an?
          const z = kern.zielOrt(S), tz = (z.x - e.b.x0) / Math.max(1, e.b.vx), y = kern.dingY(e.b, tz);
          if (e.b.vx > 1 && y < z.y - S.schuss.B.r - K.RB && y > -0.4) state.sprung = state.zeit;
        }
      } else if (e.art === "treffer") {
        const gold = e.d.art === "gold";
        platzen(e.x, e.y, e.d.r, e.b.vx, e.b.vy, gold, e.n > 1 ? 1.3 : 1);
        kranz(e.x, e.y, e.d.r * (2.1 + 0.55 * e.n), 0.28 + 0.05 * e.n, 0.95, 12 + 2 * Math.min(5, e.n), gold ? GOLD : CREME);
        zahl(`+${e.plus}`, e.x, e.y, 0.62 + 0.2 * Math.min(6, e.n) + (gold ? 0.35 : 0), gold || e.n > 1 ? GOLD : CREME, 0.8 + 0.08 * e.n);
        ton("apfelschuss.treffer", { hoehe: 0.8 + 0.1 * e.n, laut: 0.8 }, 0);
        if (gold) ton("apfelschuss.gold", { laut: 0.6 }, 0);
        else if (e.n > 1) ton("apfelschuss.saite", { note: STUFEN_TON[Math.min(6, e.n - 1)], laut: 0.5 + 0.08 * e.n, verzoegerung: 0.06 }, 0);
        state.jubel = Math.min(1, state.jubel + [0, 0.05, 0.32, 0.65, 1][Math.min(4, e.n)] + (gold ? 0.3 : 0));
        if (e.n >= 3) { state.lupe = 0.3; state.stoss = Math.max(state.stoss, 0.35 + 0.1 * e.n); }
        if (state.phase === "spiel") kids()?.vibrate?.(e.n > 1 ? 14 : 7);
      } else if (e.art === "stein") {
        SPUREN.push({ b: e.b, t1: (S.tick - e.b.tick) * kern.DT, n: e.b.n, seit: state.zeit });
        for (let i = 0; i < 6; i += 1) teil("splitter", e.x, e.y, (Math.random() - 0.5) * 8, (Math.random() - 0.2) * 6, 0.5, 0.1, i % 2 ? "#c9d0d6" : GOLD);
        kranz(e.x, e.y, 0.7, 0.16, 0.9, 8);
        ton("apfelschuss.stein", { laut: 0.7 }, 0);
      } else if (e.art === "schild") {
        SPUREN.push({ b: e.b, t1: (S.tick - e.b.tick) * kern.DT, n: e.b.n, seit: state.zeit });
        state.stecken.push({ art: "schild", x: clamp(e.dx, -0.8, 0.8), y: clamp(e.dy, -0.5, 0.5), w: e.b.w, t0: state.zeit });
        if (state.stecken.length > 6) state.stecken.shift();
        for (let i = 0; i < 5; i += 1) teil("splitter", e.x, e.y, (Math.random() - 0.5) * 6, (Math.random() - 0.6) * 5, 0.5, 0.09, HOLZ);
        ton("apfelschuss.holz", { laut: 0.8 }, 0);
      } else if (e.art === "vorbei") {
        // Hinweise für Neue, je einmal: zu wenig gezogen, nicht vorgehalten.
        if (state.neuling && !state.demo && !state.autopilot && state.phase === "spiel" && !e.b.n && !state.ansage) {
          const was = e.b.st < 9 ? "kraft" : "vorhalten";
          if (!state.angesagt.has(was)) { state.angesagt.add(was); state.ansage = { text: was === "kraft" ? "Weiter ziehen: mehr Kraft" : "Vorhalten: Der Bolzen braucht einen Moment", t0: state.zeit, dauer: 2 }; }
        }
        SPUREN.push({ b: e.b, t1: (S.tick - e.b.tick) * kern.DT, n: e.b.n, seit: state.zeit });
      } else if (e.art === "boden") {
        if (e.d.art === "stein") { ton("apfelschuss.stein", { laut: 0.4 }, 0); state.stoss = Math.max(state.stoss, 0.3); for (let i = 0; i < 5; i += 1) teil("splitter", e.x, 0.1, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, 0.5, 0.09, P.fuge); }
        else if (e.d.art === "gold") platzen(e.x, 0.2, e.d.r * 0.8, 0, 6, true, 0.7);
        else if (e.d.art === "topf") { ton("apfelschuss.topf", { laut: 0.35 }, 0); for (let i = 0; i < 8; i += 1) teil("saft", e.x, 0.2, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, 0.6, 0.1, i % 2 ? TINTE : "#ff9a2a"); }
      } else if (e.art === "wurf") {
        if (e.d.von === "korbL" || e.d.von === "korbR") ton("apfelschuss.korb", { laut: 0.5 }, 200);
        if (e.d.von === "fass") ton("apfelschuss.fass", { laut: 0.35, hoehe: 0.6 }, 60);
      } else if (e.art === "abschnitt") {
        const A = e.A;
        state.stecken.length = 0;
        if (ANSAGEN[A.typ] && !state.demo && !state.angesagt.has(A.typ)) { state.angesagt.add(A.typ); state.ansage = { text: ANSAGEN[A.typ], t0: state.zeit, dauer: 2.5 }; }
      } else if (e.art === "stille") {
        state.ansage = null;
        if (!state.angesagt.has("schuss")) { state.angesagt.add("schuss"); state.ansage = { text: "Der Schuss: ein Bolzen, ein Apfel", t0: state.zeit + 0.55, dauer: 2.6 }; }
        state.letzter = S.schuss.B; state.sprung = 0; state.stecken.length = 0; state.jubel = 0;
        wechsle({ art: "schuss", akt: S.A.akt, n: e.n }, kern.ORT.links.x - 0.3, 2.2, 0.75);
        if (!state.autopilot && !zeiger && state.phase === "spiel") { tasten.w = 0.35; state.hand.q = kern.qAus(0.35); }
      } else if (e.art === "meister") {
        state.stecken.push({ art: "stamm", x: e.x + 0.5, y: e.y, w: Math.atan2(e.b.vy - e.b.g * 0.2, e.b.vx), t0: state.zeit });
        platzen(e.x, e.y, 0.5, e.b.vx, 3, false, 2.2); platzen(e.x, e.y, 0.45, e.b.vx * 0.3, 6, false, 1.4);
        kranz(e.x, e.y, 3.4, 0.55, 1, 20); kranz(e.x, e.y, 1.7, 0.35, 1, 12, ROT);
        zahl(`+${e.plus}`, e.x - 0.6, e.y + 0.5, 1.5, GOLD, 1.3);
        state.jubel = 1; state.stoss = 0.8;
        ton("apfelschuss.meister", { laut: 0.9 }, 0); ton("apfelschuss.treffer", { hoehe: 0.7, laut: 1 }, 0);
        if (state.phase === "spiel") kids()?.vibrate?.([12, 40, 24]);
        const akt = S.A.akt + 1, zu = { art: "markt", akt };
        wechsle(zu, e.x, e.y, 0.7, 0.4);
        state.wort = { text: farbenVon(zu).wort, t0: state.zeit + 0.75, dauer: 2.1 };
      } else if (e.art === "brett") {
        state.stecken.push({ art: "stamm", x: Math.min(e.x + 0.12, S.schuss.B.x - 0.15), y: Math.max(0.15, e.y), w: Math.atan2(e.b.vy - e.b.g * 0.2, e.b.vx), t0: state.zeit });
        for (let i = 0; i < 7; i += 1) teil("splitter", e.x, e.y, -Math.random() * 6, (Math.random() - 0.3) * 6, 0.6, 0.1, "#7c8fae");
        ton("apfelschuss.holz", { laut: 1 }, 0);
      } else if (e.art === "aus") schlussBild(S, e, state.phase === "zuschauen");
    }
  }

  // Die Runde ist aus: Das Plakat verliert seine Farben – vom Apfel aus, der
  // gefallen ist und als Einziges rot bleibt.
  function schlussBild(S, e, nurBild = false) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") { state.ort = { ...state.ort, c: state.probe | 4 }; gegner?.takt(state.punkte, state.ort); }
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.ansage = null;
    state.wort = null;
    zeiger = null;
    if (e.grund === "boden" || e.grund === "topf") {
      const topf = e.grund === "topf";
      if (topf) {
        kranz(e.x, e.y, 4.2, 0.6, 1, 18, GOLD); kranz(e.x, e.y, 2.4, 0.5, 1, 12, "#ff9a2a");
        for (let i = 0; i < 26; i += 1) { const w = Math.random() * TAU, v = 2 + Math.random() * 8; teil("saft", e.x, e.y, Math.cos(w) * v, Math.sin(w) * v, 0.7 + Math.random() * 0.6, 0.08 + Math.random() * 0.16, i % 3 ? TINTE : "#ff9a2a"); }
        ton("apfelschuss.topf", { laut: 1 }, 0);
      } else {
        const p = []; for (let i = 0; i < 18; i += 1) { const w = i / 18 * TAU, r = i % 2 ? 0.62 + Math.random() * 0.12 : 0.9 + Math.random() * 0.35; p.push(Math.cos(w) * r, Math.sin(w) * r); }
        state.fleck = { x: e.x, r: 0.5, p, t0: state.zeit };
        platzen(e.x, 0.25, 0.5, 0, 14, false, 1.6);
        ton("apfelschuss.boden", { laut: 0.9 }, 0);
      }
      wechsle({ art: "markt", akt: -1 }, e.x, topf ? e.y : 0.1, 0.55, topf ? 0.22 : 0.12);
    } else {
      state.schreck = 1;
      state.apfelFall = { x: 0, y: 0, vx: 0.9, vy: e.grund === "zauder" ? 0.4 : 2.2, w: 0 };
    }
    ton("apfelschuss.aus", { laut: 0.6 }, 0);
    state.stoss = 1;
    if (nurBild) return;
    kids()?.vibrate?.([30, 40, 60]);
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Was der Finger zieht: Richtung (entgegen dem Zug) und Kraft.
  function zugLesen() {
    if (!zeiger) return false;
    const dx = zeiger.x - zeiger.x0, dy = zeiger.y - zeiger.y0, l = Math.hypot(dx, dy);
    if (l < TOT_PX) { state.hand.st = 0; state.hand.zieht = false; return false; }
    let w = Math.atan2(dy, -dx);
    if (w < -Math.PI / 2) w += TAU;
    state.hand.q = kern.qAus(w);
    state.hand.st = clamp(Math.round((l - TOT_PX) / (ZUG_VOLL - TOT_PX) * K.STUFEN), 0, K.STUFEN);
    state.hand.zieht = true;
    return true;
  }

  // Die Eingabe für einen Schritt.
  const EIN = { q: 0, st: 0, los: false };
  function eingabe(S) {
    if (state.autopilot) {
      const h = pilot.hand(S, state.autopilot);
      state.hand.q = h.q; state.hand.zieht = true;
      EIN.q = h.q; EIN.st = h.st; EIN.los = h.los;
      return EIN;
    }
    EIN.q = state.hand.q; EIN.st = state.hand.st; EIN.los = false;
    // Beim Schuss zählt nur ein richtiger Zug: Wer kaum gespannt loslässt, setzt ab.
    if (state.los && S.schuss && state.los.st < 8) state.los = null;
    // Zwei Schüsse in denselben drei Schritten hätten in der Aufzeichnung nicht Platz.
    if (state.los && !state.probe) { EIN.q = state.los.q; EIN.st = state.los.st; EIN.los = true; state.los = null; }
    return EIN;
  }

  // Alle drei Schritte eine Probe: wohin er zeigt, wie weit gespannt, der Schuss darin.
  function aufzeichnen() {
    state.ort = { a: Math.round(kern.winkelAus(state.hand.q) * 180 / Math.PI), b: Math.round(state.sehne * K.STUFEN), c: state.probe };
    state.probe = 0;
    gegner?.takt(state.punkte, state.ort);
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
    // Nach drei und mehr mit einem Bolzen hält die Zeit kurz den Atem an –
    // nur für das Auge: Gerechnet wird in denselben Schritten.
    let f = 1;
    if (state.lupe > 0) { state.lupe -= dt; if (!ruhig()) f = state.lupe > 0.235 ? 0.08 : 0.42; }
    state.rest = Math.min(state.rest + dt * 1000 * f, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const ein = eingabe(S);
      if (ein.los) state.probe = ((ein.st * 2048 + ein.q) << 3) | (S.tick % K.EIN + 1);
      kern.schritt(S, ein);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }

  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist er erst im zweiten Akt.
  const DEMO_SAATEN = [3, 4, 5], DEMO_S = 34, demoDa = (S) => S.k >= 5 && !S.schuss && S.dinge.length > 0;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length;
    const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919)));
    const D = { S, p: pilot.pilotNeu({ pause: 0.75, sicht: 0.5, geduld: 0.55, mut: 1.4, saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) kern.schritt(S, pilot.hand(S, D.p));
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS;
    const zu = { art: "markt", akt: S.A.akt };
    if (state.demo) wechsle(zu, 0, 3.2, 0.7); else { state.szene = zu; state.wechsel = null; }
    state.demo = D; state.stecken.length = 0; state.wort = { text: farbenVon(zu).wort, t0: -9, dauer: 1e9 };
  }
  function demoTakt(dt) {
    const D = state.demo;
    if (!D) { demoNeu(); return; }
    D.rest = Math.min(D.rest + dt * 1000, 200);
    while (D.rest >= K.TAKT_MS) {
      D.rest -= K.TAKT_MS;
      const h = pilot.hand(D.S, D.p);
      state.hand.q = h.q;
      kern.schritt(D.S, h);
      ereignisse(D.S);
      if (!state.demo) { demoNeu(); return; }
      if (D.S.tick > D.bis && !D.S.schuss) { demoNeu(); return; }
    }
  }

  const naeher = (v, ziel, k) => v + (ziel - v) * Math.min(1, k);
  function nebenbei(dt) {
    const S = lauf();
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.rueck = Math.max(0, state.rueck - dt * 6);
    state.jubel = Math.max(0, state.jubel - dt * (S.schuss ? 0.4 : 0.75));
    state.schreck = Math.max(0, state.schreck - dt * 3);
    teileTakt(dt);
    // Die Pfeiltasten drehen, zuerst langsam, gehalten schneller.
    if (tasten.links !== tasten.rechts && state.phase !== "zuschauen") {
      tasten.seit += dt;
      const v = lerp(TASTE_V0, TASTE_V1, clamp(tasten.seit / 0.45, 0, 1));
      tasten.w = clamp(tasten.w + (tasten.links ? 1 : -1) * v * dt, kern.winkelAus(0), kern.winkelAus(K.Q));
      state.hand.q = kern.qAus(tasten.w);
    } else tasten.seit = 0;
    if (tasten.spannt !== null) {
      tasten.spannt += dt;
      state.hand.st = clamp(Math.round(tasten.spannt / TASTE_SPANN * K.STUFEN), 1, K.STUFEN);
      state.hand.zieht = true;
    }
    // Die Armbrust im Bild. Der Finger wirkt sofort; Pilot und Aufzeichnung werden geglättet.
    const vonSelbst = state.demo || state.autopilot || state.phase === "zuschauen";
    const zitter = kern.zittern(S);
    let ziel = kern.winkelAus(state.hand.q);
    if (vonSelbst) {
      state.handW = naeher(state.handW ?? ziel, ziel, dt * 16);
      state.w = state.handW + zitter;
      if (state.phase !== "zuschauen") state.sehne = S.laden > 6 || state.endet ? 0 : Math.min(1, state.sehne + dt / 0.3);
      else state.sehne = naeher(state.sehne, state.hand.st / K.STUFEN, dt * 30);
    } else {
      state.w = ziel + zitter;
      const s = state.hand.zieht && !state.endet ? state.hand.st / K.STUFEN : 0;
      state.sehne = s > state.sehne ? naeher(state.sehne, s, dt * 45) : s;
    }
    if (S.schuss || state.szene?.art === "schuss") state.blick = naeher(state.blick, 1, dt * 14);
    else { const c = Math.cos(state.w); if (Math.abs(c) > 0.14) state.blick = clamp(state.blick + Math.sign(c) * dt * 11, -1, 1); else state.blick = clamp(state.blick + (state.blick < 0 ? -1 : 1) * dt * 11, -1, 1); }
    state.bolzenDa = S.laden > 0 ? clamp(1 - S.laden / (K.LADEN * 0.6), 0, 1) : 1;
    // Wind, Lauben, Knecht: Alles kommt und geht weich.
    state.windBild = naeher(state.windBild, S.wind, dt * 3);
    state.windWeg += state.windBild * dt * 1.6; state.wolkenWeg += state.windBild * dt * 0.25;
    const mit = S.schuss ? [] : S.A.mit;
    state.laube = naeher(state.laube, mit.includes("fenster") ? 1 : 0, dt * 7);
    state.knecht = naeher(state.knecht, mit.includes("stein") || mit.includes("topf") ? 1 : 0, dt * 6);
    // Das Volk raunt, wenn ein Apfel tief fällt.
    let tief = 0;
    if (!state.endet) for (const d of S.dinge) if (d.art === "apfel") { const t = kern.zeitSeit(S, d), y = kern.dingY(d, t); if (d.vy - d.g * t < 0 && y < 3.6) tief = Math.max(tief, 1 - y / 3.6); }
    state.raunen = naeher(state.raunen, tief, dt * 8);
    const f = state.apfelFall;
    if (f) { f.vy -= 13 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.w -= 7 * dt; const u = -(state.letzter?.y ?? 3) + 0.3; if (f.y < u) { f.y = u; f.vy = Math.abs(f.vy) > 1.5 ? -f.vy * 0.4 : 0; f.vx *= 0.6; } }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ort);
    }
    nebenbei(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    malTakt();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und jeder Schuss fällt im selben Schritt wie damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.demo = null;
    effekteLeeren();
    state.wort = null; state.szene = { art: "markt", akt: 0 }; state.wechsel = null; state.stecken.length = 0;
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const L = zuschauer?.lauf;
    const S = state.S;
    if (!L?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), L.dauer), breit = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const v = S.tick % K.EIN;
      if (v === 0) {
        // Damals war hier Schluss (c, Bit 4).
        if (state.schauC & 4) { S.aus = true; schlussBild(S, { grund: "aus", x: 0, y: 1 }, true); break; }
        // Die Probe am Ende dieser drei Schritte sagt, was in ihnen geschah.
        const o = L.ort(S.ms + breit), jetzt = L.ort(S.ms);
        state.schauC = o ? Math.round(o.c) || 0 : 0;
        if (jetzt) { state.hand.q = kern.qAus(jetzt.a * Math.PI / 180); state.hand.st = clamp(Math.round(jetzt.b), 0, K.STUFEN); state.hand.zieht = true; }
      }
      const c = state.schauC, wert = c >> 3;
      EIN.los = (c & 3) === v + 1; EIN.q = EIN.los ? wert & 2047 : state.hand.q; EIN.st = EIN.los ? Math.min(K.STUFEN, wert >> 11) : 0;
      kern.schritt(S, EIN);
      nachSchritt(S);
      n += 1;
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald man aufsetzt (der erste Zug zählt schon) – oder
  // im Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.demo = null;
    state.rest = 0;
    state.los = null;
    state.probe = 0;
    effekteLeeren();
    state.hand.st = 0;
    state.hand.zieht = false;
    state.sehne = 0;
    state.jubel = 0;
    state.stecken.length = 0;
    // Der eigene Lauf beginnt in Altdorf: Sein Plakat geht im gezeigten auf.
    wechsle({ art: "markt", akt: 0 }, 0, 3.2, ruhig() ? 0.2 : 0.5);
    state.wort = { text: "ALTDORF", t0: state.zeit + 0.1, dauer: 1.7 };
    shell.setPhase("play");
    zugLesen();
    aufzeichnen();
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
    Object.assign(state, {
      phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, lupe: 0, los: null, schauC: 0, probe: 0,
      ort: { a: 90, b: 0, c: 0 }, w: Math.PI / 2, handW: null, sehne: 0, rueck: 0, bolzenDa: 1, laube: 0, knecht: 0, windBild: 0, windWeg: 0, wolkenWeg: 0,
      stecken: [], fleck: null, letzter: null, schreck: 0, sprung: 0, apfelFall: null, stoss: 0, ansage: null, angesagt: new Set(), jubel: 0, raunen: 0, wechsel: null,
      szene: { art: "markt", akt: 0 }, wort: null,
    });
    state.hand.q = kern.qAus(Math.PI / 2); state.hand.st = 0; state.hand.zieht = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger = null;
    tasten.links = false; tasten.rechts = false; tasten.spannt = null; tasten.w = Math.PI / 2;
    effekteLeeren();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt aps-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    sicherPx = null;
    messen();
    promptSetzen();
    // Beim allerersten Mal liegt das Plakat in zwei Farben da – dann läuft die Farbe hinein.
    demoNeu();
    if (erstesMal && !ruhig()) { const zu = state.szene; state.szene = { art: "markt", akt: -1 }; state.wort.t0 = 0.55; wechsle(zu, 0, 3.2, 0.9, 0.25); plakatHolen(zu, true); }
    erstesMal = false;
    plakatHolen(state.szene, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Irgendwo zurückziehen, zielen, loslassen. Kein Apfel darf zu Boden fallen!"
      : "Mit der Maus zurückziehen, zielen, loslassen (oder ← → und Leertaste). Kein Apfel darf zu Boden fallen!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    // Hochkant steht er unter dem Platz – auf einem kurzen Bild so weit oben,
    // dass er ganz hineinpasst –, quer am unteren Rand.
    const platz = view.markt.oy + (view.cssH - view.markt.oy) * 0.58;
    const oben = view.hoch ? `${Math.round(Math.min(platz, view.cssH - promptEl.offsetHeight - 14))}px` : "";
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
    promptEl.classList.toggle("aps-unten", !view.hoch);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
    const start = performance.now();
    zahlEl.textContent = "0";
    const weiter = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(weiter);
    };
    window.requestAnimationFrame(weiter);
  }

  const GRUND_TEXT = {
    boden: "Ein Apfel ist gefallen",
    topf: "In den Pechtopf geschossen",
    tief: "Zu tief geschossen",
    daneben: "Am Apfel vorbei",
    zauder: "Zu lange gezögert",
    aus: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    zeiger = null;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam – wenn mehr dabei war als einzelne Äpfel.
    const S = state.S;
    const mehr = S.mehr > 0 || S.gold > 0 || S.schuesse > 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: mehr ? [
        { was: `${S.aepfel} ${S.aepfel === 1 ? "Apfel" : "Äpfel"}`, punkte: S.aepfel },
        S.mehr ? { was: "mehrere mit einem Bolzen", punkte: S.mehr } : null,
        S.gold ? { was: S.gold === 1 ? "1 goldener" : `${S.gold} goldene`, mal: `× ${K.GOLD}`, punkte: S.gold * K.GOLD } : null,
        S.schuesse ? { was: S.schuesse === 1 ? "Der Schuss" : `Der Schuss, ${S.schuesse}-mal`, punkte: S.schussPunkte } : null,
      ].filter(Boolean) : null,
      detail: [GRUND_TEXT[state.grund] || "", `${S.abgeschossen} Bolzen`, `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Apfelschuss",
    area: "geschwindigkeit",
    accent: "#E2261C",
    accentDark: "#8f1118",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "appleShot", fassung: "a1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "appleShot", host, art: "tempo", fassung: "a1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    // Der zweite Finger zählt nicht: Der erste zielt.
    if (zeiger) return;
    zeiger = { id: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY };
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (!zeiger || event.pointerId !== zeiger.id) return;
    zeiger.x = event.clientX;
    zeiger.y = event.clientY;
    if (zugLesen()) tasten.w = kern.winkelAus(state.hand.q);
  });
  window.addEventListener("pointerup", (event) => {
    if (!zeiger || event.pointerId !== zeiger.id) return;
    // Der letzte Punkt zählt mit – ausser der Finger rutscht beim Abheben.
    if (Math.hypot(event.clientX - zeiger.x, event.clientY - zeiger.y) > 6) { zeiger.x = event.clientX; zeiger.y = event.clientY; }
    if (zugLesen() && state.phase === "spiel" && !state.endet) state.los = { q: state.hand.q, st: state.hand.st };
    zeiger = null;
    state.hand.zieht = false;
  });
  window.addEventListener("pointercancel", (event) => {
    if (!zeiger || event.pointerId !== zeiger.id) return;
    zeiger = null;
    state.hand.zieht = false;
  });
  window.addEventListener("blur", () => { zeiger = null; state.hand.zieht = false; tasten.links = false; tasten.rechts = false; tasten.spannt = null; });

  const LINKS = new Set(["ArrowLeft", "a", "A"]);
  const RECHTS = new Set(["ArrowRight", "d", "D"]);
  document.addEventListener("keydown", (event) => {
    const k = event.key;
    if (k !== " " && k !== "Enter" && !LINKS.has(k) && !RECHTS.has(k)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (LINKS.has(k)) tasten.links = true;
    else if (RECHTS.has(k)) tasten.rechts = true;
    else if (k === " " && tasten.spannt === null && !zeiger) { tasten.spannt = 0; state.hand.st = 1; }
  });
  document.addEventListener("keyup", (event) => {
    const k = event.key;
    if (LINKS.has(k)) tasten.links = false;
    else if (RECHTS.has(k)) tasten.rechts = false;
    else if (k === " " && tasten.spannt !== null) {
      tasten.spannt = null;
      state.hand.zieht = false;
      if (state.phase === "spiel" && !state.endet) state.los = { q: state.hand.q, st: state.hand.st };
    }
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const z = (v) => Math.round(v * 100) / 100;
    const raus = [];
    for (let k = 0; k <= n; k += 1) {
      const A = kern.abschnitt(state.S.W, k);
      raus.push([k, A.typ, A.mit.join("+"), z(A.wind), A.dauer,
        A.schuss ? `S${z(A.schuss.x)}/${z(A.schuss.a)}/${z(A.schuss.p1)}/${z(A.schuss.ph1)}` : A.wuerfe.map((d) => `${d.art[0]}${d.von}@${z(d.t)}:${z(d.vx)}/${z(d.vy)}`).join(",")].join(" "));
    }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappApfelschuss = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, plakatHolen, malTakt, teile: TEILE,
    // Wo ein Punkt des Platzes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => { const A = ansichtVon(state.szene); return { x: A.ox + x * A.mc, y: A.oy - y * A.mc }; },
    // Der eingebaute Pilot spielt (true, oder { sicht, pause, winkel, … saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
