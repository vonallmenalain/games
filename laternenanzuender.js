/*
 * laternenanzuender.js – Laternenanzünder.
 * ---------------------------------------------------------------------------
 * Heiligabend in der Altstadt, von der Dämmerung in die Nacht: Giebelhäuser,
 * Erker und Wirtshausschilder, der Weihnachtsmarkt, Schnee fällt. Ein
 * Laternenanzünder fährt auf seinem alten Velo von selbst die Gasse entlang,
 * immer schneller, und trägt eine lange Stange mit einem Flämmchen an der
 * Spitze.
 *
 * Gesteuert wird nur die Höhe der Spitze – mit dem Finger, relativ: Er liegt
 * irgendwo (am besten unten oder links, wo er nichts verdeckt), und was er
 * hinauf und hinunter zieht, zieht die Spitze mit. Am Rechner bewegt die Maus
 * die Stange (die Bühne fängt sie beim ersten Klick ein), oder die Pfeile ↑ ↓.
 * Die lange Stange schwingt ein wenig nach (eine Feder, K.OM und K.ZETA).
 *
 * Wer den Docht einer Laterne mit der Flamme berührt, zündet sie an: Sie
 * leuchtet, und um sie herum wird die Gasse hell. Wer eine verpasst, fährt
 * im Dunkeln weiter – je später der Abend, desto dunkler (K.HELL_BIS …
 * K.NACHT_AB). Wer mit der Spitze an etwas stösst – ein Wirtshausschild, einen
 * Balkon, einen Erker, eine Wäscheleine, eine Girlande, eine Fahne, einen Ast,
 * einen Brunnen, einen Schneemann, den Torbogen, die Lichterketten über dem
 * Markt oder den Christbaum –, bricht die Stange, und die Runde ist vorbei.
 *
 * Punkte: jede angezündete Laterne einer, der Stern auf dem Christbaum des
 * Weihnachtsmarkts K.STERN dazu (dann leuchtet der ganze Baum).
 *
 * Die Gasse kommt in Abschnitten zu K.PRO Laternen, in festem Takt: zuerst
 * nur Laternen, dann die ersten Wirtshausschilder, dann Leinen und Girlanden,
 * dann der erste Weihnachtsmarkt (jeder achte Abschnitt ab dem vierten: tiefe
 * Laternen unter einem Himmel aus Lichterketten, am Ende der Christbaum mit
 * dem Stern), dann Balkone, Erker, Brunnen und Schneemänner, dann das erste
 * Stadttor (jeder achte ab dem sechsten: eine Laterne unter dem Gewölbe), und
 * ab dem achten Abschnitt jeder achte im Föhn: Böen drücken die Stange
 * hinunter, man sieht sie am Schnee kommen. Schneller wird das Velo mit dem
 * Weg (K.V0 … K.V2), dichter, höher und tiefer die Laternen, knapper der
 * Platz um die Hindernisse.
 *
 * Gebaut wird die Gasse aus dem Zufall (zufall.js – im Turnier für alle
 * dieselbe), und immer schaffbar: Zuerst entsteht der Weg der Spitze von
 * Laterne zu Laterne – nie steiler, als eine Hand ihn führen kann (rate) –,
 * dann kommen die Hindernisse um ihn herum, mit Luft (marge) darüber oder
 * darunter.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in Metern, nur mit
 * Grundrechenarten: dieselbe Saat und derselbe Finger geben auf jedem Gerät
 * dieselbe Fahrt. Der Finger wird alle drei Schritte (33 ms) gelesen – genau
 * das hält die Aufzeichnung fest (geist.js: a wo das Velo ist in Dezimetern,
 * b die Höhe der Spitze in Zentimetern, c die Höhe des Fingers in Promille
 * mal 8, dazu 1 solange er liegt und 4 nach dem Ende). Beim Zuschauen fährt
 * das Velo mit denselben Höhen Schritt für Schritt neu; die Gegner fahren als
 * blasse Velos mit.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "laternenanzuender") return;

  const host = document.querySelector("#lta-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Gasse – wo die Laternen hängen und was dazwischen.
  // Häuser, Fenster, Schnee und Funken nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("lampLighter") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Gasse, Velo, Stange und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); der Finger wird alle EIN Schritte
      // (33 ms) gelesen – so oft liegt auch eine Probe in der Aufzeichnung.
      TAKT_MS: 11, EIN: 3,
      // Das Velo (m/s): V0 bis V_AB, dann gleichmässig schneller bis V1 bei
      // V_BIS Metern, danach langsamer weiter bis V2 bei V_BIS2.
      V0: 4.4, V1: 9.2, V2: 10.8, V_AB: 30, V_BIS: 620, V_BIS2: 1500,
      // Die Stange: die Hand (vor dem Velo, über der Strasse) und die Spitze,
      // SPITZE Meter vor dem Velo. Die Spitze reicht von TIP_MIN bis TIP_MAX.
      HAND_X: 0.42, HAND_Y: 1.62, SPITZE: 3.15,
      TIP_MIN: 0.7, TIP_MAX: 4.9,
      // Die Feder der Stange: so schnell (rad/s) und so gedämpft folgt sie.
      OM: 13, ZETA: 0.58,
      // So dick ist die Spitze (m) – so nahe darf sie an nichts.
      R_TIP: 0.09,
      // So nahe (m) muss die Flamme an den Docht: R0 am Anfang, R1 später.
      // Der Stern auf dem Christbaum: STERN_R, und er zählt STERN mehr.
      R0: 0.4, R1: 0.27, STERN_R: 0.45, STERN: 5,
      // Laternen je Abschnitt; die Laternen hängen zwischen Y_LO und Y_HI.
      PRO: 6, Y_LO: 1.45, Y_HI: 4.5,
      // Nach Q_BIS Abschnitten ist die Gasse so eng wie vorgesehen (q = 1).
      Q_BIS: 14,
      // Die Dämmerung: bis HELL_BIS Meter hell genug, ab NACHT_AB Nacht.
      HELL_BIS: 110, NACHT_AB: 470, NACHT: 0.16,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const rampe = (v, a, b) => klemm((v - a) / (b - a), 0, 1);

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
    const saatFuer = (saat, nr) => (Math.imul((saat >>> 0) ^ 0x85ebca6b, 2654435761) + Math.imul(nr, 40503) + nr * 7919) >>> 0;

    // Wie schnell das Velo an der Stelle x fährt (m/s).
    function tempo(x) {
      if (x < K.V_BIS) return K.V0 + (K.V1 - K.V0) * rampe(x, K.V_AB, K.V_BIS);
      return K.V1 + (K.V2 - K.V1) * rampe(x, K.V_BIS, K.V_BIS2);
    }

    // Wie hell es an der Stelle x ohne Laternen ist (1 Dämmerung … NACHT).
    function daemmerung(x) {
      const k = rampe(x, K.HELL_BIS, K.NACHT_AB);
      return 1 - (1 - K.NACHT) * k * k * (3 - 2 * k);
    }

    // Was der Abschnitt s ist: «anfang», «gasse», «markt», «tor» oder «wind».
    function typVon(s) {
      if (s === 0) return "anfang";
      if (s % 8 === 3) return "markt";
      if (s % 8 === 5) return "tor";
      if (s % 8 === 7) return "wind";
      return "gasse";
    }
    // Welche Hindernisse in einer Gasse vorkommen: zuerst eins nach dem andern.
    function artenVon(s) {
      if (s === 1) return ["schild"];
      if (s === 2) return ["leine", "girlande"];
      if (s === 4) return ["balkon", "erker", "brunnen", "schneemann", "tanne", "schild"];
      if (s === 7) return [];
      return ["schild", "leine", "girlande", "balkon", "erker", "brunnen", "schneemann", "tanne", "fahne", "ast"];
    }

    // Wie weit die Gasse ist (0 … 1,3) – für die i-te Laterne im Abschnitt s.
    const qVon = (s, i) => klemm((s - 1 + i / K.PRO) / K.Q_BIS, 0, 1.3);
    // Abstand der Laternen (m), wie steil der Weg der Spitze höchstens ist
    // (m/s), wie viel Luft um ihn bleibt (m), wie nahe die Flamme muss (m).
    const abstandVon = (q) => Math.max(4.3, 7.4 - 2.6 * q);
    const rateVon = (q) => Math.min(3.9, 1.25 + 2.2 * q);
    const margeVon = (q) => Math.max(0.32, 0.8 - 0.44 * q);
    const radiusVon = (q) => Math.max(K.R1, K.R0 - 0.13 * q);

    function neueWelt(zahl) {
      const saat = Math.floor(zahl() * 4294967296) >>> 0;
      return {
        saat,
        ab: [],          // die Abschnitte
        lampen: [],      // alle Laternen, nach x
        hind: [],        // alle Hindernisse, nach x0
        pfad: [{ x: -20, y: 2.6 }, { x: K.SPITZE, y: 2.6 }],  // der Weg der Spitze
        boeen: [],       // die Böen im Föhn
        px: K.SPITZE,    // wo der Weg zuletzt steht
        py: 2.6,
        dy: 0.4,         // wie der Weg zuletzt sprang (für den Takt)
        n: 0,            // Laternen bisher
      };
    }

    // Der Weg der Spitze an der Stelle x.
    function pfadBei(W, x) {
      const P = W.pfad;
      let lo = 0, hi = P.length - 1;
      if (x >= P[hi].x) return P[hi].y;
      if (x <= P[0].x) return P[0].y;
      while (hi - lo > 1) {
        const mi = (lo + hi) >> 1;
        if (P[mi].x <= x) lo = mi; else hi = mi;
      }
      const a = P[lo], b = P[hi];
      return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
    }

    // Die Böen drücken die Spitze an der Stelle x hinunter (m, negativ).
    function wind(W, x) {
      let w = 0;
      for (let i = W.boeen.length - 1; i >= 0; i -= 1) {
        const b = W.boeen[i];
        if (b.x1 < x - 30) break;
        if (x <= b.x0 || x >= b.x1) continue;
        const u = (x - b.x0) / (b.x1 - b.x0);
        const k = 4 * u * (1 - u);
        w -= b.a * k * k;
      }
      return w;
    }

    function lampeSetzen(W, A, x, y, art, q, extra = {}) {
      const L = { k: W.lampen.length, s: A.s, x, y, art, r: art === "stern" ? K.STERN_R : radiusVon(q), ...extra };
      W.lampen.push(L);
      W.n += 1;
      return L;
    }

    // Wie hoch die nächste Laterne hängt: höchstens dyMax vom Weg, oft im
    // Wechsel auf und ab.
    function naechsteHoehe(W, rnd, dyMax, q, lo = K.Y_LO, hi = K.Y_HI) {
      const wechsel = rnd() < 0.68;
      let sig = (W.dy >= 0) === wechsel ? -1 : 1;
      const klein = q < 0.15 ? 0.25 : 0.4;
      const mag = dyMax * (klein + (1 - klein) * rnd());
      let y = W.py + sig * mag;
      if (y < lo || y > hi) {
        sig = -sig;
        y = W.py + sig * mag;
      }
      return klemm(y, lo, hi);
    }

    // Die Laternenart nach der Höhe: tief auf einem Pfosten, mittel an der
    // Wand oder auf dem Pfosten, hoch an der Wand oder am Draht über der Gasse.
    function lampenArt(y, rnd) {
      if (y <= 2.2) return "pfosten";
      if (y <= 3.5) return rnd() < 0.5 ? "pfosten" : "wand";
      if (y <= 4.05) return "wand";
      return rnd() < 0.55 ? "haenge" : "wand";
    }

    // Wie breit ein Hindernis mindestens und höchstens ist (m).
    const MIN_B = { schild: 0.7, balkon: 1.3, erker: 1.0, leine: 1.8, girlande: 1.8, fahne: 0.9, ast: 1.2, brunnen: 1.0, schneemann: 0.75, tanne: 1.1 };
    const MAX_B = { schild: 0.95, balkon: 2.4, erker: 2.1, leine: 3.6, girlande: 3.8, fahne: 1.25, ast: 2.3, brunnen: 1.4, schneemann: 0.9, tanne: 1.6 };
    // Was am Boden steht, und was von oben hängt (an Kette, Arm, Wand) – nur
    // Leinen und Girlanden sind quer gespannt und gehen auf beide Seiten.
    const NUR_UNTEN = new Set(["brunnen", "schneemann", "tanne"]);
    const NUR_OBEN = new Set(["schild", "balkon", "erker", "fahne", "ast"]);
    // [unten, oben] des Hindernisses an der Stelle x (x0 ≤ x ≤ x1). Was von
    // oben hängt, sperrt bis oben (dort ist sein Halt), was steht, bis zum
    // Boden: Nichts, was man sieht, ist harmlos.
    function band(h, x) {
      if (h.art === "leine" || h.art === "girlande") {
        const u = (x - h.x0) / (h.x1 - h.x0);
        const oben = h.top - h.sag * 4 * u * (1 - u);
        return [oben - h.hang, oben];
      }
      if (h.art === "baum" || h.art === "tanne") {
        const d = Math.abs(x - h.xm) / h.halb;
        return [0, h.y1 - (h.y1 - h.fuss) * Math.min(1, d)];
      }
      // Der Brunnen: der Trog über die ganze Breite, in der Mitte die Säule
      // mit der Figur.
      if (h.art === "brunnen") return [0, Math.abs(x - h.xm) <= h.saeule ? h.y1 : h.trog];
      // Der Schneemann: genau seine drei Kugeln und der Hut.
      if (h.art === "schneemann") {
        let top = 0;
        for (const [cx, cy, r] of h.kugeln) {
          const dx = x - cx;
          if (dx * dx < r * r) top = Math.max(top, cy + Math.sqrt(r * r - dx * dx));
        }
        const [xl, xr, yt] = h.hut;
        if (x >= xl && x <= xr) top = Math.max(top, yt);
        return [0, top];
      }
      if (h.seite === "oben") return [h.y0, 99];
      return [0, h.y1];
    }

    function hindernisVersuch(W, A, art, seite, xa, ya, xb, yb, q, rnd, frei, extra) {
      const rand = 0.9;
      const u0 = xa + rand, u1 = xb - rand;
      // Wo auf dieser Seite schon etwas hängt.
      const fr = frei.filter((f) => f.seite === seite);
      let platz = u1 - u0;
      if (platz < MIN_B[art]) return null;
      const w = Math.min(platz, MIN_B[art] + (MAX_B[art] - MIN_B[art]) * rnd());
      let x0 = u0 + (platz - w) * rnd();
      // Nicht über ein anderes Hindernis derselben Seite.
      for (const f of fr) {
        if (x0 < f.x1 + 0.3 && x0 + w > f.x0 - 0.3) {
          // Lieber dahinter oder davor, wenn es passt.
          if (f.x1 + 0.3 + w <= u1) x0 = f.x1 + 0.3;
          else if (f.x0 - 0.3 - w >= u0) x0 = f.x0 - 0.3 - w;
          else return null;
        }
      }
      const x1 = x0 + w;
      const p = (x) => ya + (yb - ya) * (x - xa) / (xb - xa);
      const pa = p(x0), pb = p(x1);
      const pmin = Math.min(pa, pb), pmax = Math.max(pa, pb);
      const m = margeVon(q) + extra + 0.12 * rnd();
      const h = { art, seite, x0, x1, s: A.s, bild: Math.floor(rnd() * 1e6) };
      if (art === "leine" || art === "girlande") {
        h.hang = art === "leine" ? 0.55 : 0.32;
        h.sag = 0.12 + 0.1 * w;
        let top;
        if (seite === "oben") {
          top = -1e9;
          for (let i = 0; i <= 8; i += 1) {
            const u = i / 8, x = x0 + w * u;
            top = Math.max(top, p(x) + m + h.hang + h.sag * 4 * u * (1 - u));
          }
          if (top - h.sag - h.hang < 2.3 || top > 6) return null;
          if (top - h.sag - h.hang > K.TIP_MAX - 0.1) return null;
        } else {
          top = 1e9;
          for (let i = 0; i <= 8; i += 1) {
            const u = i / 8, x = x0 + w * u;
            top = Math.min(top, p(x) - m + h.sag * 4 * u * (1 - u));
          }
          if (top - h.sag - h.hang < 1.7) return null;
        }
        h.top = top;
        h.y0 = top - h.sag - h.hang;
        h.y1 = top;
        return h;
      }
      const HOCH = { schild: 0.72, balkon: 0.95, fahne: 0.7, ast: 0.55 };
      if (art === "erker") {
        h.y0 = Math.max(pmax + m, 2.4);
        h.y1 = 99;
        if (h.y0 > K.TIP_MAX - 0.15) return null;
        return h;
      }
      if (NUR_UNTEN.has(art)) {
        h.y0 = 0;
        h.y1 = pmin - m;
        const [lo, hi] = { brunnen: [1.3, 2.9], schneemann: [1.15, 2.0], tanne: [1.5, 3.1] }[art];
        if (h.y1 < lo || h.y1 > hi) return null;
        h.xm = (x0 + x1) / 2;
        if (art === "tanne") {
          h.halb = w / 2;
          h.fuss = 0.5;
        } else if (art === "brunnen") {
          h.saeule = 0.22;
          h.trog = Math.min(0.95, h.y1 - 0.4);
        } else {
          // So gross, wie es Höhe und Breite erlauben: Kugeln 0,5 – 0,36 –
          // 0,25 (mal s), darauf der Hut.
          const sk = Math.min(h.y1 / 2.26, w);
          const c1 = 0.47 * sk, c2 = 1.24 * sk, c3 = 1.775 * sk;
          h.kugeln = [[h.xm, c1, 0.5 * sk], [h.xm, c2, 0.36 * sk], [h.xm, c3, 0.25 * sk]];
          h.hut = [h.xm - 0.15 * sk, h.xm + 0.15 * sk, 2.26 * sk];
          h.gross = sk;
        }
        return h;
      }
      // Was von oben hängt: der Körper von y0 bis y1, darüber sein Halt.
      h.y0 = Math.max(pmax + m, art === "balkon" ? 2.5 : 1.9);
      h.y1 = h.y0 + HOCH[art];
      if (h.y0 > K.TIP_MAX - 0.15) return null;
      return h;
    }

    // Ein Hindernis in die Lücke zwischen (xa, ya) und (xb, yb): die Seite
    // nach dem Weg (hoch: lieber darunter), dann die Art, die dort passt.
    function hindernisIn(W, A, arten, xa, ya, xb, yb, q, rnd, frei, extra = 0, seiteVor = null) {
      if (!arten.length) return null;
      const mitte = (ya + yb) / 2;
      let seite = seiteVor || (mitte > 3.1 ? (rnd() < 0.7 ? "unten" : "oben") : (rnd() < 0.82 ? "oben" : "unten"));
      const reihe = arten.slice();
      // Gemischt, aber aus demselben Würfel.
      for (let i = reihe.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rnd() * (i + 1));
        [reihe[i], reihe[j]] = [reihe[j], reihe[i]];
      }
      for (const s of [seite, seite === "oben" ? "unten" : "oben"]) {
        for (const art of reihe) {
          if (s === "oben" && NUR_UNTEN.has(art)) continue;
          if (s === "unten" && NUR_OBEN.has(art)) continue;
          const h = hindernisVersuch(W, A, art, s, xa, ya, xb, yb, q, rnd, frei, extra);
          if (h) {
            frei.push({ seite: s, x0: h.x0, x1: h.x1 });
            return h;
          }
        }
        if (seiteVor) break;
      }
      return null;
    }

    function hindernisRein(W, h) {
      // Nach x0 einsortiert (fast immer hinten).
      let i = W.hind.length;
      while (i > 0 && W.hind[i - 1].x0 > h.x0) i -= 1;
      W.hind.splice(i, 0, h);
    }

    // Eine gewöhnliche Gasse (auch «anfang» und «wind»): K.PRO Laternen, und
    // in den Lücken dazwischen Hindernisse.
    function gasseBauen(W, A, rnd) {
      const anfang = A.typ === "anfang";
      const windig = A.typ === "wind";
      const arten = artenVon(A.s);
      const ANFANG_Y = [2.75, 3.05, 2.55, 3.15, 2.45, 2.95];
      for (let i = 0; i < K.PRO; i += 1) {
        const q = qVon(A.s, i);
        const gap = anfang ? (i === 0 ? 9 : 7.4) : abstandVon(q) * (0.9 + 0.2 * rnd());
        const xa = W.px, ya = W.py;
        const xb = xa + gap;
        const v = tempo(xb - gap / 2 - K.SPITZE);
        const rate = rateVon(q) * (windig ? 0.7 : 1);
        const dyMax = Math.min(2.9, rate * gap / v);
        const yb = anfang ? ANFANG_Y[i] : naechsteHoehe(W, rnd, dyMax, q);
        // Die Hindernisse in der Lücke davor.
        const frei = [];
        if (!anfang && arten.length) {
          const neu = A.s === 1 || A.s === 2 || A.s === 4;
          let p1 = neu ? (i % 2 === 1 ? 1 : 0.15) : Math.min(0.95, 0.6 + 0.35 * q);
          if (windig) p1 *= 0.5;
          if (rnd() < p1) {
            // Die ersten einer neuen Art mit mehr Luft und gut sichtbar.
            const extra = neu && i < 2 ? 0.3 : neu ? 0.12 : windig ? 0.2 : 0;
            const h = hindernisIn(W, A, arten, xa, ya, xb, yb, q, rnd, frei, extra);
            if (h) hindernisRein(W, h);
            const p2 = q > 0.35 ? 0.15 + 0.4 * (q - 0.35) : 0;
            if (h && !neu && rnd() < p2) {
              const h2 = hindernisIn(W, A, arten, xa, ya, xb, yb, q, rnd, frei, 0, h.seite === "oben" ? "unten" : "oben");
              if (h2) hindernisRein(W, h2);
            }
          }
        }
        // Föhn: Böen, die man am Schnee kommen sieht.
        if (windig && i > 0 && rnd() < 0.8) {
          const len = (7.4 - 1.4 * Math.min(1, q)) * (0.9 + 0.2 * rnd());
          const x0 = xa + gap * (0.15 + 0.5 * rnd());
          W.boeen.push({ x0, x1: x0 + len, a: 0.3 + 0.22 * Math.min(1, q) });
        }
        lampeSetzen(W, A, xb, yb, anfang && i < 4 ? "wand" : lampenArt(yb, rnd), q);
        W.pfad.push({ x: xb, y: yb });
        W.dy = yb - ya;
        W.px = xb;
        W.py = yb;
      }
    }

    // Der Weihnachtsmarkt: eine Laterne am Eingang, dann unter einem Himmel
    // aus Lichterketten tiefe Laternen im Wechsel, am Ende der Christbaum.
    function marktBauen(W, A, rnd) {
      const q = qVon(A.s, 0);
      const m = margeVon(q);
      // Die Laterne am Eingang.
      let xa = W.px, ya = W.py;
      let x = xa + abstandVon(q);
      let v = tempo(x - K.SPITZE);
      let dyMax = Math.min(2.9, rateVon(q) * (x - xa) / v);
      let y = klemm(2.6 + (rnd() - 0.5) * 0.4, ya - dyMax, ya + dyMax);
      lampeSetzen(W, A, x, y, "wand", q);
      W.pfad.push({ x, y });
      xa = x; ya = y;
      // Unter den Lichterketten.
      const c0 = x + 2.2;
      const d = 4.4 - 0.9 * Math.min(1, q);
      const reihe = [];
      let tief = rnd() < 0.5;
      for (let k = 0; k < 6; k += 1) {
        const lx = c0 + 1.8 + k * d;
        const ly = (tief ? 1.5 : 2.12) + (rnd() - 0.5) * 0.16;
        tief = !tief;
        reihe.push({ x: lx, y: ly });
      }
      // Der Weg zur ersten tiefen Laterne muss auch unter die Ketten passen.
      for (const p of reihe) {
        lampeSetzen(W, A, p.x, p.y, "markt", qVon(A.s, 2));
        W.pfad.push({ x: p.x, y: p.y });
      }
      const letzte = reihe[reihe.length - 1];
      const c1 = letzte.x + 2.0;
      // Der Himmel aus Lichterketten: unten so hoch, dass der Weg überall
      // m Luft hat.
      let top = 0;
      for (let i = 0; i <= 40; i += 1) {
        const xx = c0 + (c1 - c0) * i / 40;
        top = Math.max(top, pfadBei(W, xx));
      }
      // Hinter der letzten Laterne geht es zum Stern hinauf – auch der Weg
      // dorthin liegt bis c1 unter den Ketten.
      const sternY = 4.5;
      v = tempo(letzte.x - K.SPITZE);
      const rate = rateVon(q);
      const dT = Math.max(6.4, (sternY - letzte.y) / rate * v + 1.2);
      const xt = letzte.x + dT;
      const amEnde = letzte.y + (sternY - letzte.y) * (c1 - letzte.x) / dT;
      top = Math.max(top, amEnde);
      const y0 = Math.max(2.85, top + m);
      hindernisRein(W, { art: "baldachin", seite: "oben", x0: c0, x1: c1, y0, y1: 99, s: A.s, bild: Math.floor(rnd() * 1e6) });
      // Der Christbaum mit dem Stern.
      hindernisRein(W, { art: "baum", seite: "unten", x0: xt - 1.65, x1: xt + 1.65, xm: xt, halb: 1.65, fuss: 0.35, y0: 0, y1: 3.75, s: A.s, bild: Math.floor(rnd() * 1e6) });
      lampeSetzen(W, A, xt, sternY, "stern", q);
      W.pfad.push({ x: xt, y: sternY });
      W.dy = 1;
      W.px = xt;
      W.py = sternY;
      A.markt = { c0, c1, xt };
    }

    // Das Stadttor: eine Laterne vorher, dann durchs Gewölbe mit einer
    // Laterne darin, dann weiter.
    function torBauen(W, A, rnd) {
      // Zwei gewöhnliche Laternen vorher.
      for (let i = 0; i < 2; i += 1) {
        const q = qVon(A.s, i);
        const xa = W.px, ya = W.py;
        const gap = abstandVon(q) * (0.9 + 0.2 * rnd());
        const xb = xa + gap;
        const v = tempo(xb - K.SPITZE);
        const dyMax = Math.min(2.9, rateVon(q) * gap / v);
        const yb = naechsteHoehe(W, rnd, dyMax, q);
        if (A.s > 5) {
          const frei = [];
          const h = hindernisIn(W, A, artenVon(A.s), xa, ya, xb, yb, q, rnd, frei);
          if (h) hindernisRein(W, h);
        }
        lampeSetzen(W, A, xb, yb, lampenArt(yb, rnd), q);
        W.pfad.push({ x: xb, y: yb });
        W.dy = yb - ya;
        W.px = xb;
        W.py = yb;
      }
      const q = qVon(A.s, 2);
      const yb = 2.0 + 0.55 * rnd();
      const L = 5 + 2 * Math.min(1, q) * rnd();
      const v = tempo(W.px - K.SPITZE);
      const anlauf = Math.max(3.6, Math.abs(W.py - yb) / (rateVon(q) * 0.9) * v + 0.8);
      const x0 = W.px + anlauf + 0.5;
      const x1 = x0 + L;
      const decke = yb + 0.75;
      W.pfad.push({ x: x0 - 0.5, y: yb });
      lampeSetzen(W, A, x0 + L / 2, yb, "bogen", q);
      W.pfad.push({ x: x0 + L / 2, y: yb });
      W.pfad.push({ x: x1 + 0.5, y: yb });
      hindernisRein(W, { art: "tor", seite: "oben", x0, x1, y0: decke, y1: 99, s: A.s, bild: Math.floor(rnd() * 1e6) });
      W.px = x1 + 0.5;
      W.py = yb;
      W.dy = -0.5;
      A.tor = { x0, x1 };
      // Danach drei gewöhnliche – die erste mindestens einen Abstand weiter.
      for (let i = 3; i < K.PRO; i += 1) {
        const qq = qVon(A.s, i);
        const xa = W.px, ya = W.py;
        const gap = abstandVon(qq) * (0.9 + 0.2 * rnd());
        const xb = xa + gap;
        const vv = tempo(xb - K.SPITZE);
        const dyMax = Math.min(2.9, rateVon(qq) * gap / vv);
        const ybb = naechsteHoehe(W, rnd, dyMax, qq);
        if (A.s > 5 && i > 3) {
          const frei = [];
          const h = hindernisIn(W, A, artenVon(A.s), xa, ya, xb, ybb, qq, rnd, frei);
          if (h) hindernisRein(W, h);
        }
        lampeSetzen(W, A, xb, ybb, lampenArt(ybb, rnd), qq);
        W.pfad.push({ x: xb, y: ybb });
        W.dy = ybb - ya;
        W.px = xb;
        W.py = ybb;
      }
    }

    function abschnittNeu(W) {
      const s = W.ab.length;
      const A = { s, typ: typVon(s), x0: W.px, l0: W.lampen.length };
      const rnd = wuerfel(saatFuer(W.saat, s));
      if (A.typ === "markt") marktBauen(W, A, rnd);
      else if (A.typ === "tor") torBauen(W, A, rnd);
      else gasseBauen(W, A, rnd);
      A.x1 = W.px;
      A.l1 = W.lampen.length;
      W.ab.push(A);
      return A;
    }

    function weltBis(W, x) {
      while (W.px < x) abschnittNeu(W);
    }

    // Der Abschnitt an der Stelle x.
    function abschnittBei(W, x) {
      for (let i = W.ab.length - 1; i >= 0; i -= 1) if (W.ab[i].x0 <= x) return W.ab[i];
      return W.ab[0] || null;
    }

    function neuerLauf(W) {
      weltBis(W, 80);
      return {
        W,
        x: 0,            // wo das Velo ist (m)
        v: K.V0,
        y: 2.6,          // die Höhe der Spitze
        vy: 0,
        ms: 0,
        tick: 0,
        punkte: 0,
        lampen: 0,       // angezündet
        sterne: 0,
        dunkel: 0,       // verpasst
        l0: 0,           // die erste Laterne, die noch kommt
        h0: 0,           // das erste Hindernis, das noch kommt
        boe: -1,         // in welcher Böe die Spitze steckt
        an: new Set(),   // die angezündeten Laternen (k)
        aus: false,
        verlust: null,
        ereignis: [],
      };
    }

    const spitzeX = (S) => S.x + K.SPITZE;

    function sturz(S, h, wie) {
      if (S.aus) return;
      S.aus = true;
      S.verlust = { wie, x: spitzeX(S), y: S.y, h };
      S.ereignis.push({ art: "sturz", wie, x: spitzeX(S), y: S.y });
    }

    // Ein Schritt: ziel ist die Höhe, auf die der Finger die Spitze hält
    // (Promille von TIP_MIN bis TIP_MAX).
    function schritt(S, ziel) {
      S.ereignis = [];
      if (S.aus) return;
      const W = S.W;
      weltBis(W, S.x + 70);
      const T = K.TIP_MIN + (K.TIP_MAX - K.TIP_MIN) * ziel / 1000;
      S.v = tempo(S.x);
      S.x += S.v * DT;
      const tx = spitzeX(S);
      const w = wind(W, tx);
      const a = K.OM * K.OM * (T + w - S.y) - 2 * K.ZETA * K.OM * S.vy;
      S.vy += a * DT;
      S.y += S.vy * DT;
      S.ms += K.TAKT_MS;
      S.tick += 1;
      // Eine Böe beginnt.
      let boe = -1;
      for (let i = W.boeen.length - 1; i >= 0; i -= 1) {
        const b = W.boeen[i];
        if (b.x1 < tx) break;
        if (tx >= b.x0) { boe = i; break; }
      }
      if (boe !== S.boe) {
        if (boe >= 0) S.ereignis.push({ art: "boee", i: boe });
        S.boe = boe;
      }
      // Die Laternen.
      const L = W.lampen;
      while (S.l0 < L.length && L[S.l0].x + L[S.l0].r < tx) {
        const l = L[S.l0];
        if (!S.an.has(l.k)) {
          S.dunkel += 1;
          S.ereignis.push({ art: "dunkel", k: l.k });
        }
        S.l0 += 1;
      }
      for (let i = S.l0; i < L.length && L[i].x - L[i].r <= tx; i += 1) {
        const l = L[i];
        if (S.an.has(l.k)) continue;
        const dx = tx - l.x, dy = S.y - l.y;
        if (dx * dx + dy * dy <= l.r * l.r) {
          S.an.add(l.k);
          S.lampen += 1;
          if (l.art === "stern") S.sterne += 1;
          S.punkte = S.lampen + K.STERN * S.sterne;
          S.ereignis.push({ art: "an", k: l.k, stern: l.art === "stern" });
        }
      }
      // Die Hindernisse.
      const H = W.hind;
      while (S.h0 < H.length && H[S.h0].x1 + K.R_TIP < tx) S.h0 += 1;
      for (let i = S.h0; i < H.length && H[i].x0 - K.R_TIP <= tx; i += 1) {
        const h = H[i];
        if (h.x1 + K.R_TIP < tx) continue;
        const [lo, hi] = band(h, klemm(tx, h.x0, h.x1));
        if (S.y + K.R_TIP > lo && S.y - K.R_TIP < hi) {
          sturz(S, h, h.art);
          return;
        }
      }
    }

    function klon(S) {
      return { ...S, an: new Set(S.an), ereignis: [] };
    }

    const promille = (y) => Math.round(klemm((y - K.TIP_MIN) / (K.TIP_MAX - K.TIP_MIN) * 1000, 0, 1000));
    const hoeheAus = (p) => K.TIP_MIN + (K.TIP_MAX - K.TIP_MIN) * p / 1000;

    return {
      K, tempo, daemmerung, typVon, qVon, neueWelt, weltBis, abschnittBei, pfadBei, wind, band,
      neuerLauf, schritt, klon, spitzeX, promille, hoeheAus, margeVon, radiusVon, rateVon, abstandVon,
      // Die Aufzeichnung sagt «hier war Schluss», der Lauf selbst noch nicht.
      brechen: (S) => sturz(S, null, "aus"),
    };
  }

  // Der Pilot: für die Vorführung und die Prüfungen. Er hält die Spitze auf
  // dem Weg, ein wenig voraus (vor, Sekunden), und gleicht die Böen aus.
  // Nachgebildete Spieler: verzug (s) – er sieht den Weg so viel später;
  // fehler (m) – so weit greift er daneben, langsam wandernd.
  function pilotBauen(kern) {
    const K = kern.K;
    function pilotNeu(art = {}) {
      let a = (art.saat || 12345) >>> 0;
      const rnd = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      return { vor: art.vor ?? 0.1, verzug: art.verzug || 0, fehler: art.fehler || 0, rnd, e: 0, ez: 0, n: 0 };
    }
    function ziel(S, p) {
      const W = S.W;
      const tx = kern.spitzeX(S);
      const v = S.v || kern.tempo(S.x);
      const xa = tx + v * (p.vor - p.verzug);
      // Die Böe drückt sofort – der Pilot gleicht die aus, die jetzt weht.
      let y = kern.pfadBei(W, xa) - kern.wind(W, tx + v * (0.02 - p.verzug));
      if (p.fehler) {
        // Ein Fehler, der langsam wandert (alle ~0,4 s ein neues Ziel).
        p.n += 1;
        if (p.n % 12 === 0) p.ez = (p.rnd() * 2 - 1) * p.fehler;
        p.e += (p.ez - p.e) * 0.25;
        y += p.e;
      }
      return kern.promille(y);
    }
    return { pilotNeu, ziel };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const BRUCH_MS = 1500;          // so lange sieht man die Stange brechen, bevor die Tafel kommt
  const TASTE = 4.6;              // so schnell schieben die Pfeiltasten die Spitze (m/s)
  const START_Y = 2.6;            // hier hält er die Spitze, bevor es losgeht
  const STANGE = 4.7;             // so lang ist die Stange (m), von der Spitze bis zum Ende hinter ihm
  const LICHT_VOLL = 2.2;         // bis hierhin (m) leuchtet eine Laterne die Gasse ganz aus …
  const LICHT_WEIT = 6.8;         // … und bis hierhin noch ein wenig
  // Die Ansagen: Was neu kommt, steht kurz oben – einmal je Runde.
  const ANSAGEN = {
    1: "Wirtshausschilder – unten durch",
    2: "Wäscheleinen und Girlanden",
    3: "Weihnachtsmarkt: unter den Lichterketten durch – oben der Stern, +5",
    4: "Balkone, Erker, Brunnen",
    5: "Das Stadttor – die Laterne hängt im Gewölbe",
    7: "Föhn! Böen drücken die Stange hinunter",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.laternenanzuender", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der die Stange brach
    dauer: 0,               // die Spielzeit (ms), zu der sie brach
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    zielT: 0,               // wohin die Spitze soll (Promille der Höhe)
    ziel: { a: 0, b: 0, c: 0 },   // was die Aufzeichnung zuletzt bekam
    vor: null,              // Velo und Spitze einen Schritt zuvor – fürs Bild dazwischen
    teile: [],              // Funken, Splitter, Rauch
    blitze: new Map(),      // wann eine Laterne anging (k → Bildzeit)
    verlust: null,          // wie die Stange brach, fürs Bild
    stoss: 0,
    ansage: null,           // { text, t0 }
    angesagt: new Set(),
    boeSeit: -9,
    neuling: true,
    beruehrung: false,      // Finger (true) oder Maus – für den Satz vor dem Start
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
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
  let klFahrt = null;
  let klFlamme = null;
  let klWind = null;
  // Wo der Spieler die Spitze hält (m) – Finger, Maus und Tasten schieben
  // diese Zahl; alle drei Schritte wird sie gelesen.
  let halteY = START_Y;
  // Der Finger: relativ – wo er aufsetzt, hält er die Spitze, wo sie ist;
  // was er hinauf und hinunter zieht, zieht sie mit.
  const zeiger = { da: false, id: null, art: "touch", y0: 0, halte0: START_Y, schwebt: false };
  const tasten = { hoch: false, runter: false };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // Ein kleiner Würfel fürs Bild (Häuser, Fenster): aus der Saat der Gasse,
  // damit man beim Zuschauen dieselbe Altstadt sieht – nie aus dem Zufall
  // des Spiels.
  function bildWuerfel(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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

  // Die Fahrt durch den Schnee, das Knistern der Flamme, der Föhn.
  function kulisseAn() {
    kulisseAus();
    klFahrt = klang()?.kulisse?.("laternenanzuender.fahrt", { laut: 0 }) || null;
    klFlamme = klang()?.kulisse?.("laternenanzuender.flamme", { laut: 0 }) || null;
    klWind = klang()?.kulisse?.("laternenanzuender.wind", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klFahrt?.stop();
    klFlamme?.stop();
    klWind?.stop();
    klFahrt = null;
    klFlamme = null;
    klWind = null;
  }

  function klangTakt() {
    if (!klFahrt && !klFlamme && !klWind) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const v = laeuft ? S.v : 0;
    klFahrt?.setze?.(clamp(v / 12, 0, 1));
    klFahrt?.laut?.(laeuft ? 0.25 + 0.25 * clamp(v / 11, 0, 1) : 0);
    klFlamme?.setze?.(clamp(0.3 + Math.abs(S.vy) / 6, 0, 1));
    klFlamme?.laut?.(laeuft ? 0.3 : 0);
    // Im Föhn rauscht es – stärker in einer Böe.
    const A = kern.abschnittBei(S.W, kern.spitzeX(S));
    const foehn = laeuft && A && A.typ === "wind";
    const boe = laeuft ? -kern.wind(S.W, kern.spitzeX(S)) : 0;
    klWind?.setze?.(clamp(0.3 + boe * 1.4, 0, 1));
    klWind?.laut?.(foehn ? 0.3 + boe * 0.6 : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Funken, Splitter, Rauch – x, y in Metern, v in m/s
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    if (state.teile.length > 240) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, leben, max: leben, r, farbe, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 14 });
  }

  function funken(x, y, n, kraft = 1, farbe = "#ffd27a") {
    for (let i = 0; i < (ruhig() ? Math.ceil(n / 3) : n); i += 1) {
      const w = Math.random() * TAU;
      const v = (0.6 + Math.random() * 1.8) * kraft;
      teil("funke", x, y, Math.cos(w) * v, Math.sin(w) * v + 0.6 * kraft, 0.35 + Math.random() * 0.5, 0.025 + Math.random() * 0.03, farbe);
    }
  }

  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const t = T[i];
      t.leben -= dt;
      if (t.leben <= 0) { T.splice(i, 1); continue; }
      if (t.art === "funke") {
        t.vx *= 1 - dt * 1.6;
        t.vy = t.vy * (1 - dt * 1.6) - dt * 2.6;
      } else if (t.art === "rauch") {
        t.vx *= 1 - dt * 0.8;
        t.vy = t.vy * (1 - dt * 0.6) + dt * 0.25;
        t.r += dt * 0.25;
      } else {
        t.vy -= 9.5 * dt;
        if (t.y < 0.03 && t.vy < 0) { t.y = 0.03; t.vy = -t.vy * 0.25; t.vx *= 0.5; t.dw *= 0.5; }
      }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.w += t.dw * dt;
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "an") {
        const L = S.W.lampen[e.k];
        state.blitze.set(e.k, state.zeit);
        if (e.stern) {
          ton("laternenanzuender.stern", { laut: 0.75 }, 0);
          funken(L.x, L.y, 26, 1.6, "#fff1b0");
          kids()?.vibrate?.([10, 30, 16]);
        } else {
          // Je höher die Laterne, desto heller der Ton.
          ton("laternenanzuender.zuend", { laut: 0.5, hoehe: 0.85 + (L.y - K.Y_LO) / (K.Y_HI - K.Y_LO) * 0.35 }, 40);
          funken(L.x, L.y, 10, 1);
          kids()?.vibrate?.(6);
        }
      } else if (e.art === "dunkel") {
        ton("laternenanzuender.dunkel", { laut: 0.4 }, 150);
      } else if (e.art === "boee") {
        state.boeSeit = state.zeit;
        ton("laternenanzuender.boee", { laut: 0.55 }, 200);
      } else if (e.art === "sturz") bruch(e.wie, state.phase === "zuschauen");
    }
  }

  // Die Stange bricht: Das vordere Stück fällt, die Flamme erlischt, Funken.
  function bruch(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    const tx = kern.spitzeX(S);
    const hx = S.x + K.HAND_X;
    // Wo sie bricht: ein Stück hinter der Spitze.
    const k = 0.42;
    const bx = lerp(tx, hx, k), by = lerp(S.y, K.HAND_Y, k);
    state.verlust = {
      wie, t0: state.zeit, bx, by,
      stueck: { x: (tx + bx) / 2, y: (S.y + by) / 2, vx: -S.v * 0.25 - 0.6, vy: 1.2, w: Math.atan2(S.y - by, tx - bx), dw: -5 - Math.random() * 3, l: Math.hypot(tx - bx, S.y - by) },
    };
    state.stoss = 0.8;
    ton("laternenanzuender.bruch", { laut: 0.85 }, 0);
    funken(tx, S.y, 22, 1.8, "#ffb347");
    for (let i = 0; i < (ruhig() ? 4 : 10); i += 1) {
      teil("splitter", bx, by, (Math.random() - 0.6) * 3, Math.random() * 2.5 + 0.5, 1 + Math.random() * 0.6, 0.03 + Math.random() * 0.04, "#7a5434");
    }
    for (let i = 0; i < 4; i += 1) teil("rauch", tx, S.y, (Math.random() - 0.5) * 0.4, 0.3, 1.4, 0.08, "#9aa3b5");
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.da = false;
    clearStep();
    stepTimer = window.setTimeout(finish, BRUCH_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  const promille = (y) => kern.promille(y);

  // Der Finger zählt alle drei Schritte (33 ms): Dort wird er gelesen und
  // aufgezeichnet – genau zur Spielzeit des Takts. a: wo das Velo ist
  // (Dezimeter); b: die Höhe der Spitze (Zentimeter); c: wohin der Finger
  // sie hält (Promille) mal 8, dazu 1, solange er liegt.
  function fingerLesen() {
    const S = state.S;
    const t = state.autopilot ? pilot.ziel(S, state.autopilot) : promille(halteY);
    if (state.autopilot) halteY = kern.hoeheAus(t);
    state.zielT = t;
    state.ziel = { a: Math.round(S.x * 10), b: Math.round(S.y * 100), c: t * 8 + (zeiger.da ? 1 : 0) };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    if (!state.vor) state.vor = { x: 0, y: 0 };
    state.vor.x = S.x;
    state.vor.y = S.y;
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
      kern.schritt(S, state.zielT);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.4);
    teileTakt(dt);
    // Die Pfeiltasten schieben die Spitze.
    if (tasten.hoch !== tasten.runter) {
      halteY = clamp(halteY + (tasten.hoch ? 1 : -1) * TASTE * dt, K.TIP_MIN, K.TIP_MAX);
    }
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    if (laeuft) {
      // Ein Funke dann und wann von der Flamme.
      if (Math.random() < dt * (3 + S.v * 0.6)) {
        teil("funke", kern.spitzeX(S), S.y + 0.06, -S.v * 0.12 - Math.random() * 0.5, 0.4 + Math.random() * 0.6, 0.3 + Math.random() * 0.4, 0.018 + Math.random() * 0.02, "#ffcf6a");
      }
      // Die Ansage, wenn ein neuer Abschnitt naht.
      const A = kern.abschnittBei(S.W, kern.spitzeX(S) + 9);
      if (A && ANSAGEN[A.s] && !state.angesagt.has(A.s)) {
        state.angesagt.add(A.s);
        state.ansage = { text: ANSAGEN[A.s], t0: state.zeit };
      }
    }
    if (state.verlust) {
      const st = state.verlust.stueck;
      st.vy -= 9.5 * dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.w += st.dw * dt;
      if (st.y < 0.06) { st.y = 0.06; st.vy = Math.abs(st.vy) > 1.2 ? -st.vy * 0.25 : 0; st.vx *= 0.5; st.dw *= 0.4; }
    }
    schneeTakt(dt);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Stange gebrochen, läuft die Uhr weiter, und die Aufzeichnung
    // hält den letzten Ort fest: So sieht man das Ende beim Zuschauen so
    // lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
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
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // In Bildpunkten: m je Meter, boden, wo die Gasse (Höhe null) liegt; links,
  // wie viele Meter vor dem Velo zu sehen sind; oben und unten, welche Höhen
  // am oberen und unteren Rand liegen; breitM, wie breit die Sicht ist (m).
  // Quer trägt die Breite K.SICHT_Q Meter (dazu mindestens die Höhe der
  // Gasse), hochkant SICHT_H – darunter bleibt Platz für den Finger.
  const SICHT_Q = 17.5;
  const SICHT_H = 12.5;
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, mc: 30, m: 30, pw: 0, ph: 0, boden: 0, links: 1.5, hoch: false, oben: 9, unten: -0.8, breitM: 17 };
  let cam = 0;       // die Welt am linken Rand (m)
  const X = (x) => (x - cam) * view.m;
  const Y = (y) => view.boden - y * view.m;

  function buildPlatz() {
    const platz = shell.el("div", "lta-platz");
    feld = shell.el("div", "lta-feld");
    canvas = document.createElement("canvas");
    canvas.className = "lta-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  // Wie viel am unteren Bildrand frei bleiben muss (die Geste des Handys).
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
    view.hoch = cssH - frei > cssW * 1.25;
    let mc, boden;
    if (view.hoch) {
      // Hochkant: Die Breite trägt SICHT_H Meter; die Gasse liegt etwas
      // über der Mitte, darunter der Schnee – dort liegt der Finger.
      mc = Math.min(cssW / SICHT_H, (cssH - frei - sicher) / 11);
      view.links = 0.95;
      boden = Math.max(frei + 6.9 * mc, Math.min(cssH * 0.63, cssH - sicher - 120));
    } else {
      // Quer: die Gasse bis 6,3 m unter der Leiste, und mindestens SICHT_Q
      // Meter breit – was in der Höhe übrig bleibt, ist Himmel.
      mc = Math.min((cssH - frei - sicher) / 7.1, cssW / SICHT_Q);
      view.links = 1.5;
      boden = cssH - sicher - 0.75 * mc;
    }
    view.mc = mc;
    view.m = mc * dpr;
    view.boden = Math.round(boden * dpr);
    view.oben = boden / mc;
    view.unten = -(cssH - boden) / mc;
    view.breitM = cssW / mc;
    canvas.width = view.pw;
    canvas.height = view.ph;
    cachesLeeren();
  }

  // ---------------------------------------------------------------------------
  // Farben: die Dämmerung (n = 0) und die Nacht (n = 1)
  // ---------------------------------------------------------------------------
  const farbe = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mische = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgba = (c, al = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${al})`;
  const DAEMMER = [96, 86, 156];
  const NACHT_C = [9, 13, 30];
  const WARM = [255, 196, 120];
  const nachtBei = (x) => (1 - kern.daemmerung(x)) / (1 - K.NACHT);
  // Eine Farbe am Abend (n) – im Dunkeln (hell: false) oder im Licht einer Laterne.
  function ton2(hex, n, hell = false) {
    const c = typeof hex === "string" ? farbe(hex) : hex;
    if (hell) return rgba(mische(c, WARM, 0.16));
    return rgba(mische(mische(c, DAEMMER, 0.28), NACHT_C, 0.22 + 0.58 * n));
  }
  // Schnee bleibt auch im Dunkeln zu sehen: Er fängt jedes bisschen Licht.
  const schneeFarbe = (n, hell = false) => (hell ? "#fff7ec" : rgba(mische([226, 234, 250], NACHT_C, 0.12 + 0.42 * n)));

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // Die Vorräte: Was einmal gemalt ist, wird nur noch hingestellt.
  const cache = { himmel: null, himmelN: -1, fern: new Map(), haus: new Map(), hind: new Map(), lampe: new Map(), glow: new Map(), markt: new Map(), vorne: null, vorneN: -1 };
  function cachesLeeren() {
    cache.himmel = null;
    cache.himmelN = -1;
    cache.fern.clear();
    cache.haus.clear();
    cache.hind.clear();
    cache.lampe.clear();
    cache.glow.clear();
    cache.markt.clear();
    cache.vorne = null;
    cache.vorneN = -1;
  }
  const stufe = (n) => Math.round(clamp(n, 0, 1) * 20);

  // ---------------------------------------------------------------------------
  // Der Himmel und die Dächer in der Ferne
  // ---------------------------------------------------------------------------
  function himmelBild(n) {
    const c = leinwand(view.pw, view.ph);
    const x = c.getContext("2d");
    const hor = Math.max(10, Y(5.2));
    const gr = x.createLinearGradient(0, 0, 0, hor);
    gr.addColorStop(0, rgba(mische([40, 44, 98], [3, 6, 16], n)));
    gr.addColorStop(0.5, rgba(mische([94, 76, 146], [10, 16, 40], n)));
    gr.addColorStop(0.85, rgba(mische([196, 120, 122], [22, 30, 64], n)));
    gr.addColorStop(1, rgba(mische([240, 166, 110], [30, 40, 78], n)));
    x.fillStyle = gr;
    x.fillRect(0, 0, c.width, c.height);
    // Die Sterne kommen mit der Nacht.
    const r = bildWuerfel(4711);
    const d = view.dpr;
    for (let i = 0; i < 110; i += 1) {
      const sx = r() * c.width, sy = r() * hor * 0.9, hell = r(), gross = r() < 0.1;
      const al = clamp(n * 1.3 - 0.1 + hell * 0.3, 0, 1) * (0.35 + 0.65 * hell) * (1 - sy / hor * 0.6);
      if (al < 0.03) continue;
      x.fillStyle = `rgba(255,248,228,${al.toFixed(3)})`;
      const z = (gross ? 2 : 1) * d;
      x.fillRect(sx, sy, z, z);
      if (gross && al > 0.5) {
        x.fillStyle = `rgba(255,248,228,${(al * 0.3).toFixed(3)})`;
        x.fillRect(sx - z, sy + z / 2 - d / 2, z * 3, d);
        x.fillRect(sx + z / 2 - d / 2, sy - z, d, z * 3);
      }
    }
    // Der Mond.
    const mr = Math.min(0.45 * view.m, 26 * d);
    const mx = c.width * (view.hoch ? 0.78 : 0.86), my = Math.max(mr * 2.2, Math.min(hor * 0.32, view.frei * d + mr * 2.6));
    const halo = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
    halo.addColorStop(0, `rgba(255,244,214,${(0.18 + 0.12 * n).toFixed(3)})`);
    halo.addColorStop(1, "rgba(255,244,214,0)");
    x.fillStyle = halo;
    x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    x.fillStyle = rgba(mische([250, 238, 214], [255, 250, 232], n));
    x.beginPath();
    x.arc(mx, my, mr, 0, TAU);
    x.fill();
    x.fillStyle = "rgba(190,178,160,0.35)";
    for (const [u, v, k] of [[-0.3, -0.2, 0.28], [0.25, 0.15, 0.22], [-0.05, 0.38, 0.16], [0.35, -0.35, 0.12]]) {
      x.beginPath();
      x.arc(mx + u * mr, my + v * mr, k * mr, 0, TAU);
      x.fill();
    }
    return c;
  }

  const FERN_B = 12;    // so breit ist ein Stück der Ferne (m)
  const FERN_P = 0.35;  // so schnell zieht die Ferne vorbei
  const FERN_S = 0.5;   // in halber Auflösung gemalt – sie ist weit weg
  function fernBild(i, n) {
    const ms = view.m * FERN_S;
    const top = Math.min(view.oben + 0.5, 25);
    const unten = 3;
    const c = leinwand(FERN_B * ms + 1, (top - unten) * ms);
    const x = c.getContext("2d");
    const px = (u) => u * ms;
    const py = (y) => (top - y) * ms;
    const r = bildWuerfel(((state.S?.W.saat || 1) ^ 0x51ed) + Math.imul(i + 7, 0x2c1b3c6d));
    const grund = mische([84, 76, 128], [15, 20, 44], n);
    const fenster = `rgba(255,200,120,${(0.45 + 0.45 * n).toFixed(3)})`;
    const schnee = rgba(mische([214, 222, 244], [70, 82, 116], n), 0.8);
    const dunkelFenster = rgba(mische(grund, [0, 0, 0], 0.35), 0.8);
    let u = 0;
    const turm = i % 4 === 1 ? 3.5 + r() * 4 : -9;
    while (u < FERN_B - 0.01) {
      let bw = 1.5 + r() * 2.2;
      if (FERN_B - (u + bw) < 1.2) bw = FERN_B - u;
      const hh = 6.2 + r() * 4.2;
      x.fillStyle = rgba(mische(grund, [0, 0, 0], r() * 0.18));
      x.beginPath();
      x.moveTo(px(u), py(unten));
      x.lineTo(px(u), py(hh));
      const giebel = r() < 0.6;
      const dach = giebel ? bw * 0.5 : 0.9;
      if (giebel) x.lineTo(px(u + bw / 2), py(hh + dach));
      else { x.lineTo(px(u + 0.3), py(hh + dach)); x.lineTo(px(u + bw - 0.3), py(hh + dach)); }
      x.lineTo(px(u + bw), py(hh));
      x.lineTo(px(u + bw), py(unten));
      x.closePath();
      x.fill();
      // Schnee auf dem Dach.
      x.strokeStyle = schnee;
      x.lineWidth = Math.max(1, 0.12 * ms);
      x.beginPath();
      x.moveTo(px(u + 0.05), py(hh + 0.05));
      if (giebel) x.lineTo(px(u + bw / 2), py(hh + dach));
      else { x.lineTo(px(u + 0.3), py(hh + dach)); x.lineTo(px(u + bw - 0.3), py(hh + dach)); }
      x.lineTo(px(u + bw - 0.05), py(hh + 0.05));
      x.stroke();
      // Fenster: dunkle Scheiben, ein Teil davon warm erleuchtet.
      const fw = Math.max(1, 0.24 * ms), fh = Math.max(1, 0.34 * ms);
      for (let y = hh - 0.85; y > 4.0; y -= 1.45) {
        for (let v = u + 0.42; v < u + bw - 0.4; v += 0.75) {
          x.fillStyle = r() < 0.36 + 0.3 * n ? fenster : dunkelFenster;
          x.fillRect(px(v), py(y), fw, fh);
        }
      }
      if (giebel && bw > 2.1 && r() < 0.8) {
        x.fillStyle = r() < 0.5 ? fenster : dunkelFenster;
        x.fillRect(px(u + bw / 2 - 0.12), py(hh + dach * 0.45), fw, fh);
      }
      u += bw;
    }
    if (turm > 0) {
      // Das Münster: ein Turm mit Uhr und spitzem Helm.
      const tb = 1.1, cx = turm + tb / 2;
      x.fillStyle = rgba(mische(grund, [0, 0, 0], 0.12));
      x.fillRect(px(turm), py(12.4), px(tb), py(unten) - py(12.4));
      x.fillRect(px(turm - 0.12), py(12.6), px(tb + 0.24), px(0.25));
      // Die Glockenstube, der spitze Helm.
      x.fillRect(px(turm + 0.12), py(13.9), px(tb - 0.24), px(1.3));
      x.beginPath();
      x.moveTo(px(turm + 0.02), py(13.9));
      x.lineTo(px(cx), py(18.6));
      x.lineTo(px(turm + tb - 0.02), py(13.9));
      x.closePath();
      x.fill();
      x.strokeStyle = schnee;
      x.beginPath();
      x.moveTo(px(turm + 0.05), py(13.95));
      x.lineTo(px(cx), py(18.6));
      x.stroke();
      x.fillStyle = `rgba(255,214,150,${(0.4 + 0.4 * n).toFixed(3)})`;
      x.fillRect(px(cx - 0.12), py(13.6), px(0.24), px(0.6));
      x.beginPath();
      x.arc(px(cx), py(11.4), 0.36 * ms, 0, TAU);
      x.fill();
      x.fillStyle = rgba(grund);
      x.fillRect(px(cx) - Math.max(1, 0.03 * ms), py(11.68), Math.max(1, 0.06 * ms), 0.28 * ms);
      x.fillStyle = fenster;
      for (const y of [9.4, 7.6]) x.fillRect(px(cx - 0.1), py(y), 0.2 * ms, 0.45 * ms);
    }
    return c;
  }

  function zeichneFerne(n) {
    const s = stufe(n);
    const u0 = cam * FERN_P;
    const i0 = Math.floor(u0 / FERN_B), i1 = Math.floor((u0 + view.breitM) / FERN_B);
    for (const [k, c] of cache.fern) {
      const [i, st] = k.split("|").map(Number);
      if (i < i0 || st !== s) cache.fern.delete(k);
    }
    const top = Math.min(view.oben + 0.5, 25);
    for (let i = i0; i <= i1; i += 1) {
      const k = `${i}|${s}`;
      let c = cache.fern.get(k);
      if (!c) { c = fernBild(i, s / 20); cache.fern.set(k, c); }
      g.drawImage(c, Math.round((i * FERN_B - u0) * view.m), Math.round(Y(top)), c.width / FERN_S, c.height / FERN_S);
    }
  }

  // ---------------------------------------------------------------------------
  // Die Häuser der Altstadt
  // ---------------------------------------------------------------------------
  const WAND = ["#dcb58a", "#cc8d78", "#a9bca5", "#9fb0ca", "#e4d5b4", "#c9a07c", "#d8a46a", "#bba5c4", "#e0c27e"];
  const DACH = ["#7c3c2e", "#5e4a46", "#6c3a30", "#4f4a5c"];
  const LAEDEN = ["#3f6b4a", "#7a3242", "#2f4f6e", "#5b4a2a"];
  const GESCHAEFT = ["Bäckerei", "Confiserie", "Spielwaren", "Bücher", "Uhren", "Kolonialwaren", "Kerzen"];
  const haus = { liste: [], ende: -14, saat: -1 };
  function haeuserBis(x) {
    const W = state.S.W;
    if (haus.saat !== W.saat) {
      haus.liste = [];
      haus.ende = -14;
      haus.saat = W.saat;
      cache.haus.clear();
    }
    while (haus.ende < x) {
      const i = haus.liste.length;
      const r = bildWuerfel((W.saat ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
      // Ab und zu ein Gässchen zwischen den Häusern: dort sieht man weit.
      const gasse = i > 2 && r() < 0.12;
      const w = gasse ? 1.4 + r() * 0.8 : 4.6 + r() * 3.0;
      const z = r();
      haus.liste.push({
        i, x0: haus.ende, w, gasse,
        stock: z < 0.3 ? 1 : z < 0.8 ? 2 : 3,
        giebel: r() < 0.6,
        fachwerk: r() < 0.42,
        farbe: WAND[Math.floor(r() * WAND.length)],
        dach: DACH[Math.floor(r() * DACH.length)],
        laeden: r() < 0.5 ? LAEDEN[Math.floor(r() * LAEDEN.length)] : null,
        laden: r() < 0.5 ? GESCHAEFT[Math.floor(r() * GESCHAEFT.length)] : null,
        saat: Math.floor(r() * 4294967296),
      });
      haus.ende += w;
    }
  }

  const EG = 3.1, OG = 2.55;
  // Ein Gässchen: eine Mauer mit Schnee, dahinter dunkel ein Durchblick.
  function gasseBild(h) {
    const m = view.m;
    const n = nachtBei(h.x0 + h.w / 2);
    const top = 2.6, unten = -0.82;
    const c = leinwand(h.w * m + 1, (top - unten) * m);
    const x = c.getContext("2d");
    const P = (u) => u * m;
    const Q = (y) => (top - y) * m;
    const B = h.w;
    const r = bildWuerfel(h.saat);
    const tief = x.createLinearGradient(0, Q(2.2), 0, Q(0));
    tief.addColorStop(0, rgba(mische([60, 58, 96], NACHT_C, 0.3 + 0.55 * n)));
    tief.addColorStop(1, rgba(mische([30, 30, 52], NACHT_C, 0.35 + 0.55 * n)));
    x.fillStyle = tief;
    x.fillRect(0, Q(1.9), P(B) + 1, P(1.9));
    // Ein Licht hinten im Gässchen.
    const lx = P(B * (0.3 + 0.4 * r())), ly = Q(1.1);
    const gl = x.createRadialGradient(lx, ly, 0, lx, ly, P(0.7));
    gl.addColorStop(0, `rgba(255,200,120,${(0.35 + 0.35 * n).toFixed(3)})`);
    gl.addColorStop(1, "rgba(255,200,120,0)");
    x.fillStyle = gl;
    x.fillRect(lx - P(0.7), ly - P(0.7), P(1.4), P(1.4));
    // Die Mauer, vorne, halb so hoch.
    x.fillStyle = ton2("#8a8076", n);
    x.fillRect(0, Q(1.15), P(B) + 1, P(1.15));
    x.strokeStyle = ton2("#5a524a", n);
    x.lineWidth = Math.max(1, P(0.02));
    x.beginPath();
    for (let y = 0.3, z = 0; y < 1.15; y += 0.28, z += 1) {
      x.moveTo(0, Q(y));
      x.lineTo(P(B), Q(y));
      for (let u = (z % 2) * 0.25; u < B; u += 0.5) { x.moveTo(P(u), Q(y)); x.lineTo(P(u), Q(y - 0.28)); }
    }
    x.stroke();
    x.fillStyle = schneeFarbe(n);
    haube(x, P(-0.05), P(B + 0.05), Q(1.13), P(0.12));
    x.fillStyle = rgba(mische([228, 236, 250], NACHT_C, 0.2 + 0.45 * n));
    x.fillRect(0, Q(0.02), P(B) + 1, P(0.14));
    x.fillStyle = ton2("#5a5e72", n);
    x.fillRect(0, Q(-0.12), P(B) + 1, P(0.1));
    x.fillStyle = ton2("#3c4256", n);
    x.fillRect(0, Q(-0.22), P(B) + 1, Q(unten) - Q(-0.22));
    return { c, top };
  }
  function hausBild(h) {
    if (h.gasse) return gasseBild(h);
    const m = view.m;
    const n = nachtBei(h.x0 + h.w / 2);
    const traufe = EG + OG * (h.stock - 1);
    const first = h.giebel ? traufe + h.w * 0.5 : traufe + 2.1;
    const top = Math.min(first + 1.3, view.oben + 0.3);
    const unten = -0.82;
    const c = leinwand(h.w * m + 1, (top - unten) * m);
    const x = c.getContext("2d");
    const P = (u) => u * m;
    const Q = (y) => (top - y) * m;
    const r = bildWuerfel(h.saat);
    const B = h.w;
    const wand = ton2(h.farbe, n);
    x.lineJoin = "round";
    x.lineCap = "round";
    // Die Wand – mit dem Giebel, wenn er zur Gasse schaut.
    x.fillStyle = wand;
    x.beginPath();
    x.moveTo(0, Q(0));
    x.lineTo(0, Q(traufe));
    if (h.giebel) x.lineTo(P(B / 2), Q(first));
    x.lineTo(P(B), Q(traufe));
    x.lineTo(P(B), Q(0));
    x.closePath();
    x.fill();
    // Ein Hauch Schatten an den Kanten, der Sockel, die Gurtgesimse.
    const kante = x.createLinearGradient(0, 0, P(B), 0);
    kante.addColorStop(0, "rgba(0,0,0,0.28)");
    kante.addColorStop(0.06, "rgba(0,0,0,0)");
    kante.addColorStop(0.94, "rgba(0,0,0,0)");
    kante.addColorStop(1, "rgba(0,0,0,0.32)");
    x.fillStyle = kante;
    x.fillRect(0, Q(h.giebel ? first : traufe), P(B), Q(0) - Q(h.giebel ? first : traufe));
    x.fillStyle = ton2(mische(farbe(h.farbe), [40, 40, 50], 0.45), n);
    x.fillRect(0, Q(0.5), P(B), P(0.5));
    const holz = ton2("#4a2d1f", n);
    const stein = ton2(mische(farbe(h.farbe), [255, 255, 255], 0.25), n);
    for (let k = 1; k < h.stock; k += 1) {
      const y = EG + OG * (k - 1);
      x.fillStyle = h.fachwerk ? holz : stein;
      x.fillRect(0, Q(y + 0.08), P(B), P(0.16));
    }
    // Das Fachwerk: Pfosten, Riegel und Andreaskreuze in den Brüstungen.
    const fb = Math.max(2, Math.min(4, Math.floor(B / 1.45)));
    if (h.fachwerk) {
      x.strokeStyle = holz;
      x.lineWidth = P(0.13);
      for (let k = 1; k < h.stock; k += 1) {
        const y0 = EG + OG * (k - 1), y1 = y0 + OG;
        x.beginPath();
        for (let j = 0; j <= fb; j += 1) {
          const u = clamp(B * j / fb, 0.07, B - 0.07);
          x.moveTo(P(u), Q(y0));
          x.lineTo(P(u), Q(y1));
        }
        // Brüstungsriegel und Kreuze.
        x.moveTo(0, Q(y0 + 0.85));
        x.lineTo(P(B), Q(y0 + 0.85));
        for (let j = 0; j < fb; j += 1) {
          const a = B * j / fb, b = B * (j + 1) / fb;
          x.moveTo(P(a + 0.1), Q(y0 + 0.12));
          x.lineTo(P(b - 0.1), Q(y0 + 0.8));
          x.moveTo(P(b - 0.1), Q(y0 + 0.12));
          x.lineTo(P(a + 0.1), Q(y0 + 0.8));
        }
        x.stroke();
      }
      x.beginPath();
      x.moveTo(0, Q(traufe));
      x.lineTo(P(B), Q(traufe));
      if (h.giebel) {
        x.moveTo(P(B / 2), Q(traufe));
        x.lineTo(P(B / 2), Q(first - 0.2));
        x.moveTo(P(B * 0.25), Q(traufe));
        x.lineTo(P(B * 0.25), Q(traufe + B * 0.22));
        x.moveTo(P(B * 0.75), Q(traufe));
        x.lineTo(P(B * 0.75), Q(traufe + B * 0.22));
        x.moveTo(P(B * 0.14), Q(traufe + B * 0.14));
        x.lineTo(P(B * 0.86), Q(traufe + B * 0.14));
      }
      x.stroke();
    }
    // Die Fenster: viele erleuchtet – mit Schwibbogen, Stern oder Kerze.
    const pAn = 0.42 + 0.38 * n;
    const fenster = (u, yb, w, hh, laeden = true) => {
      const an = r() < pAn;
      const deko = r();
      x.fillStyle = ton2(h.fachwerk ? "#3a2418" : "#efe4cf", n);
      x.fillRect(P(u - w / 2 - 0.07), Q(yb + hh + 0.07), P(w + 0.14), P(hh + 0.14));
      if (an) {
        const gl = x.createLinearGradient(0, Q(yb + hh), 0, Q(yb));
        gl.addColorStop(0, "#ffe2a4");
        gl.addColorStop(1, "#f0a050");
        x.fillStyle = gl;
      } else x.fillStyle = ton2("#2b3a5c", n);
      x.fillRect(P(u - w / 2), Q(yb + hh), P(w), P(hh));
      if (!an) {
        // Der Himmel spiegelt sich.
        x.fillStyle = `rgba(160,180,230,${(0.18 - 0.1 * n).toFixed(3)})`;
        x.beginPath();
        x.moveTo(P(u - w / 2), Q(yb + hh * 0.35));
        x.lineTo(P(u - w / 2 + w * 0.5), Q(yb + hh));
        x.lineTo(P(u - w / 2 + w * 0.75), Q(yb + hh));
        x.lineTo(P(u - w / 2), Q(yb + hh * 0.1));
        x.closePath();
        x.fill();
      } else if (deko < 0.3) {
        // Ein Schwibbogen auf dem Fensterbrett.
        x.strokeStyle = "rgba(70,40,22,0.9)";
        x.lineWidth = P(0.05);
        x.beginPath();
        x.arc(P(u), Q(yb + 0.02), P(w * 0.38), Math.PI, TAU);
        x.stroke();
        for (let j = 0; j < 7; j += 1) {
          const a = Math.PI + Math.PI * (j + 0.5) / 7;
          const cx = P(u) + Math.cos(a) * P(w * 0.38), cy = Q(yb + 0.02) + Math.sin(a) * P(w * 0.38);
          x.fillStyle = "#fff6d0";
          x.fillRect(cx - P(0.012), cy - P(0.09), P(0.024), P(0.06));
        }
      } else if (deko < 0.5) {
        // Ein Stern im Fenster.
        const cx = P(u), cy = Q(yb + hh * 0.62), rr = P(Math.min(w, hh) * 0.24);
        x.fillStyle = "rgba(255,250,220,0.95)";
        x.beginPath();
        for (let j = 0; j < 16; j += 1) {
          const a = (j / 16) * TAU - Math.PI / 2;
          const rad = j % 2 ? rr * 0.42 : rr;
          x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        x.closePath();
        x.fill();
      } else if (deko < 0.68) {
        // Vorhänge.
        x.fillStyle = "rgba(120,38,30,0.75)";
        x.beginPath();
        x.moveTo(P(u - w / 2), Q(yb + hh));
        x.lineTo(P(u - w * 0.12), Q(yb + hh));
        x.quadraticCurveTo(P(u - w * 0.3), Q(yb + hh * 0.45), P(u - w / 2), Q(yb + hh * 0.3));
        x.closePath();
        x.moveTo(P(u + w / 2), Q(yb + hh));
        x.lineTo(P(u + w * 0.12), Q(yb + hh));
        x.quadraticCurveTo(P(u + w * 0.3), Q(yb + hh * 0.45), P(u + w / 2), Q(yb + hh * 0.3));
        x.closePath();
        x.fill();
      }
      // Sprossen.
      x.fillStyle = an ? "rgba(70,40,22,0.85)" : ton2(h.fachwerk ? "#3a2418" : "#efe4cf", n);
      x.fillRect(P(u) - P(0.025), Q(yb + hh), P(0.05), P(hh));
      x.fillRect(P(u - w / 2), Q(yb + hh * 0.62) - P(0.025), P(w), P(0.05));
      if (laeden && h.laeden && !h.fachwerk) {
        x.fillStyle = ton2(h.laeden, n);
        x.fillRect(P(u - w / 2 - 0.4), Q(yb + hh + 0.05), P(0.3), P(hh + 0.1));
        x.fillRect(P(u + w / 2 + 0.1), Q(yb + hh + 0.05), P(0.3), P(hh + 0.1));
      }
      // Schnee auf dem Sims.
      x.fillStyle = schneeFarbe(n);
      x.fillRect(P(u - w / 2 - 0.12), Q(yb - 0.02), P(w + 0.24), P(0.08));
      return an;
    };
    for (let k = 1; k < h.stock; k += 1) {
      const yb = EG + OG * (k - 1) + 0.85;
      for (let j = 0; j < fb; j += 1) fenster(B * (j + 0.5) / fb, yb, 0.72, 1.18);
    }
    if (h.giebel && first - traufe > 2) fenster(B / 2, traufe + 0.55, 0.5, 0.75, false);
    if (h.stock === 1 && h.giebel && first - traufe > 2.6) {
      fenster(B * 0.3, traufe + 0.4, 0.5, 0.7, false);
      fenster(B * 0.7, traufe + 0.4, 0.5, 0.7, false);
    }
    // Das Erdgeschoss: die Tür mit dem Kranz, ein Laden oder Fenster.
    const tuerLinks = r() < 0.5;
    const tu = tuerLinks ? 0.95 : B - 0.95;
    x.fillStyle = ton2("#5a3a26", n);
    x.beginPath();
    x.moveTo(P(tu - 0.5), Q(0));
    x.lineTo(P(tu - 0.5), Q(1.85));
    x.arc(P(tu), Q(1.85), P(0.5), Math.PI, TAU);
    x.lineTo(P(tu + 0.5), Q(0));
    x.closePath();
    x.fill();
    x.strokeStyle = ton2("#3a2418", n);
    x.lineWidth = P(0.04);
    x.strokeRect(P(tu - 0.36), Q(1.7), P(0.3), P(1.4));
    x.strokeRect(P(tu + 0.06), Q(1.7), P(0.3), P(1.4));
    // Der Adventskranz.
    x.strokeStyle = ton2("#2f5a34", n * 0.7);
    x.lineWidth = P(0.08);
    x.beginPath();
    x.arc(P(tu), Q(1.45), P(0.17), 0, TAU);
    x.stroke();
    x.fillStyle = ton2("#c0392b", n * 0.6);
    x.fillRect(P(tu - 0.05), Q(1.3), P(0.1), P(0.08));
    if (r() < 0.6) {
      x.fillStyle = `rgba(255,214,140,${(0.55 + 0.4 * n).toFixed(3)})`;
      x.beginPath();
      x.arc(P(tu), Q(1.85), P(0.38), Math.PI, TAU);
      x.fill();
    }
    const frei0 = tuerLinks ? 1.6 : 0.3, frei1 = tuerLinks ? B - 0.3 : B - 1.6;
    if (h.laden && frei1 - frei0 > 2.1) {
      // Das Schaufenster, hell und voll.
      const lw = Math.min(2.4, frei1 - frei0 - 0.2), lu = (frei0 + frei1) / 2;
      x.fillStyle = ton2("#3b2a22", n);
      x.fillRect(P(lu - lw / 2 - 0.1), Q(2.25), P(lw + 0.2), P(1.75));
      const gl = x.createLinearGradient(0, Q(2.15), 0, Q(0.6));
      gl.addColorStop(0, "#ffe7b0");
      gl.addColorStop(1, "#f3a85c");
      x.fillStyle = gl;
      x.fillRect(P(lu - lw / 2), Q(2.15), P(lw), P(1.55));
      // Die Auslage: Grittibänze, Lebkuchen, Päckchen.
      for (let j = 0; j < 7; j += 1) {
        const u = lu - lw / 2 + 0.2 + j * (lw - 0.4) / 6;
        const art = r();
        if (art < 0.4) {
          x.fillStyle = "#9a5a26";
          x.beginPath();
          x.arc(P(u), Q(1.12), P(0.07), 0, TAU);
          x.ellipse(P(u), Q(0.92), P(0.08), P(0.14), 0, 0, TAU);
          x.fill();
        } else if (art < 0.7) {
          x.fillStyle = "#8a4b22";
          x.beginPath();
          x.moveTo(P(u), Q(0.78));
          x.bezierCurveTo(P(u - 0.2), Q(0.98), P(u - 0.08), Q(1.12), P(u), Q(1.0));
          x.bezierCurveTo(P(u + 0.08), Q(1.12), P(u + 0.2), Q(0.98), P(u), Q(0.78));
          x.fill();
        } else {
          x.fillStyle = ["#b23a3a", "#2f6a46", "#d9a441"][j % 3];
          x.fillRect(P(u - 0.1), Q(1.0), P(0.2), P(0.2));
          x.fillStyle = "#f4e2b0";
          x.fillRect(P(u - 0.012), Q(1.0), P(0.024), P(0.2));
        }
      }
      x.fillStyle = "rgba(70,40,22,0.8)";
      x.fillRect(P(lu) - P(0.03), Q(2.15), P(0.06), P(1.55));
      x.fillStyle = schneeFarbe(n);
      x.fillRect(P(lu - lw / 2 - 0.15), Q(0.62), P(lw + 0.3), P(0.08));
      // Der Name des Ladens, auf die Wand gemalt.
      x.fillStyle = ton2("#e8c46a", n * 0.6);
      x.font = `600 ${Math.max(6, Math.round(P(0.26)))}px Georgia, serif`;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(h.laden.toUpperCase(), P(lu), Q(2.6));
    } else {
      const k = Math.max(1, Math.floor((frei1 - frei0) / 1.5));
      for (let j = 0; j < k; j += 1) fenster(frei0 + (frei1 - frei0) * (j + 0.5) / k, 1.0, 0.72, 1.15);
    }
    // Das Dach.
    const dach = ton2(h.dach, n);
    const schnee = schneeFarbe(n);
    if (h.giebel) {
      x.strokeStyle = dach;
      x.lineWidth = P(0.22);
      x.beginPath();
      x.moveTo(P(-0.1), Q(traufe - 0.1));
      x.lineTo(P(B / 2), Q(first + 0.05));
      x.lineTo(P(B + 0.1), Q(traufe - 0.1));
      x.stroke();
      x.strokeStyle = schnee;
      x.lineWidth = P(0.13);
      x.beginPath();
      x.moveTo(P(-0.1), Q(traufe + 0.05));
      x.lineTo(P(B / 2), Q(first + 0.2));
      x.lineTo(P(B + 0.1), Q(traufe + 0.05));
      x.stroke();
    } else {
      x.fillStyle = dach;
      x.fillRect(0, Q(first), P(B), P(first - traufe));
      x.strokeStyle = "rgba(0,0,0,0.25)";
      x.lineWidth = Math.max(1, P(0.03));
      x.beginPath();
      for (let y = traufe + 0.25; y < first; y += 0.28) {
        x.moveTo(0, Q(y));
        x.lineTo(P(B), Q(y));
      }
      x.stroke();
      // Viel Schnee auf dem Dach, Eiszapfen an der Traufe.
      const sv = x.createLinearGradient(0, Q(first), 0, Q(traufe + 0.6));
      sv.addColorStop(0, schnee);
      sv.addColorStop(1, rgba(mische([170, 184, 220], NACHT_C, 0.2 + 0.5 * n)));
      x.fillStyle = sv;
      x.beginPath();
      x.moveTo(0, Q(first + 0.12));
      x.lineTo(P(B), Q(first + 0.12));
      x.lineTo(P(B), Q(traufe + 0.9));
      for (let u = B; u > 0; u -= 0.4) x.quadraticCurveTo(P(u - 0.2), Q(traufe + 0.55 + r() * 0.3), P(u - 0.4), Q(traufe + 0.85));
      x.closePath();
      x.fill();
      x.fillStyle = ton2("#2a1c18", n);
      x.fillRect(0, Q(traufe + 0.06), P(B), P(0.12));
      x.fillStyle = schnee;
      for (let u = 0.15; u < B - 0.1; u += 0.22 + r() * 0.25) {
        x.beginPath();
        x.moveTo(P(u - 0.04), Q(traufe - 0.06));
        x.lineTo(P(u + 0.04), Q(traufe - 0.06));
        x.lineTo(P(u), Q(traufe - 0.18 - r() * 0.2));
        x.fill();
      }
      // Eine Dachgaube, oft erleuchtet.
      if (B > 5 && first - traufe > 1.6) fenster(B * (r() < 0.5 ? 0.3 : 0.7), traufe + 0.95, 0.5, 0.6, false);
      // Der Kamin.
      const ku = B * (0.2 + r() * 0.6);
      x.fillStyle = ton2("#6a4a40", n);
      x.fillRect(P(ku - 0.2), Q(first + 0.85), P(0.4), P(0.85));
      x.fillStyle = schnee;
      x.fillRect(P(ku - 0.25), Q(first + 0.93), P(0.5), P(0.1));
    }
    // Die Gasse davor: Schnee auf dem Trottoir, der Randstein, das Pflaster.
    x.fillStyle = rgba(mische([228, 236, 250], NACHT_C, 0.2 + 0.45 * n));
    x.fillRect(0, Q(0.02), P(B) + 1, P(0.14));
    x.fillStyle = ton2("#5a5e72", n);
    x.fillRect(0, Q(-0.12), P(B) + 1, P(0.1));
    x.fillStyle = ton2("#3c4256", n);
    x.fillRect(0, Q(-0.22), P(B) + 1, Q(unten) - Q(-0.22));
    x.fillStyle = ton2("#585e76", n);
    for (let y = -0.3, z = 0; y > unten - 0.1; y -= 0.15, z += 1) {
      for (let u = (z % 2) * 0.12 - 0.12; u < B; u += 0.24) {
        x.beginPath();
        x.ellipse(P(u + 0.12), Q(y), P(0.1), P(0.055), 0, 0, TAU);
        x.fill();
      }
    }
    x.fillStyle = rgba(mische([228, 236, 250], NACHT_C, 0.25 + 0.45 * n), 0.7);
    for (let j = 0; j < B * 3; j += 1) {
      x.beginPath();
      x.ellipse(P(r() * B), Q(-0.25 - r() * 0.5), P(0.08 + r() * 0.16), P(0.025), 0, 0, TAU);
      x.fill();
    }
    return { c, top };
  }

  function zeichneHaeuser() {
    haeuserBis(cam + view.breitM + 8);
    for (const [k, v] of cache.haus) if (v.x1 < cam - 1) cache.haus.delete(k);
    const L = haus.liste;
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) {
      const mi = (lo + hi) >> 1;
      if (L[mi].x0 <= cam) lo = mi; else hi = mi;
    }
    for (let i = lo; i < L.length && L[i].x0 < cam + view.breitM; i += 1) {
      const h = L[i];
      let b = cache.haus.get(h.i);
      if (!b) { b = { ...hausBild(h), x1: h.x0 + h.w }; cache.haus.set(h.i, b); }
      g.drawImage(b.c, Math.round(X(h.x0)), Math.round(Y(b.top)));
    }
  }

  // ---------------------------------------------------------------------------
  // Die Hindernisse – je zweimal gemalt: im Dunkeln und im Licht
  // ---------------------------------------------------------------------------
  // Jedes Bild deckt genau, was sperrt (band im Kern), und eher ein wenig
  // mehr: Was von oben hängt, reicht bis über die höchste Spitze hinauf
  // (Eisenwerk, Laube, Fahne, Äste), was steht, bis zum Boden.
  const OBEN_BIS = 5.45;
  function hindRahmen(h) {
    switch (h.art) {
      case "schild": return [h.x0 - 0.15, h.x1 + 0.15, h.y0 - 0.06, OBEN_BIS + 0.1];
      case "balkon": return [h.x0 - 0.12, h.x1 + 0.12, h.y0 - 0.12, Math.max(h.y0 + 2.3, OBEN_BIS) + 0.45];
      case "erker": return [h.x0 - 0.12, h.x1 + 0.12, h.y0 - 0.1, Math.max(h.y0 + 2.5, OBEN_BIS) + 1.1];
      case "fahne": return [h.x0 - 0.14, h.x1 + 0.14, h.y0 - 0.14, OBEN_BIS + 0.15];
      case "ast": return [h.x0 - 0.3, h.x1 + 0.3, h.y0 - 0.16, OBEN_BIS + 0.5];
      case "leine": case "girlande": return [h.x0 - 0.15, h.x1 + 0.15, h.y0 - 0.12, h.top + 0.2];
      case "brunnen": return [h.x0 - 0.1, h.x1 + 0.1, -0.05, h.y1 + 0.12];
      case "schneemann": return [h.xm - 0.55 * h.gross - 0.1, h.xm + 0.55 * h.gross + 0.1, -0.05, h.y1 + 0.08];
      case "tanne": case "baum": return [h.x0 - 0.12, h.x1 + 0.12, -0.05, h.y1 + 0.2];
      case "tor": return [h.x0 - 0.05, h.x1 + 0.05, 0, Math.min(view.oben + 0.5, h.y0 + 9)];
      default: return [h.x0, h.x1, h.y0, h.y1];
    }
  }

  // Ein Stück Schnee als Haube.
  function haube(x, a, b, y, dick) {
    x.beginPath();
    x.moveTo(a, y);
    x.quadraticCurveTo(a, y - dick * 1.1, a + dick, y - dick);
    x.lineTo(b - dick, y - dick);
    x.quadraticCurveTo(b, y - dick * 1.1, b, y);
    x.closePath();
    x.fill();
  }

  function hindMalen(h, hell) {
    const m = view.m;
    const [ra, rb, ru, ro] = hindRahmen(h);
    const c = leinwand((rb - ra) * m, (ro - ru) * m);
    const x = c.getContext("2d");
    const P = (u) => (u - ra) * m;
    const Q = (y) => (ro - y) * m;
    const L = (v) => v * m;
    const n = nachtBei(h.x0);
    const F = (hex) => ton2(hex, n, hell);
    const schnee = schneeFarbe(n, hell);
    const r = bildWuerfel(h.bild);
    x.lineJoin = "round";
    x.lineCap = "round";
    const { x0, x1, y0 } = h;
    const B = x1 - x0;
    if (h.art === "schild") {
      // Das Wirtshausschild an seinem Eisenwerk.
      const top = y0 + 0.56;
      x.strokeStyle = F("#22262e");
      x.lineWidth = L(0.05);
      x.beginPath();
      x.moveTo(P(x0 - 0.08), Q(top + 0.12));
      x.lineTo(P(x1 + 0.08), Q(top + 0.12));
      x.moveTo(P(x0 + 0.03), Q(top + 0.12));
      x.lineTo(P(x0 + 0.03), Q(OBEN_BIS));
      x.moveTo(P(x1 - 0.03), Q(top + 0.12));
      x.lineTo(P(x1 - 0.03), Q(OBEN_BIS));
      x.moveTo(P(x0 - 0.08), Q(OBEN_BIS));
      x.lineTo(P(x1 + 0.08), Q(OBEN_BIS));
      x.stroke();
      // Ranken dazwischen, dicht.
      x.lineWidth = L(0.028);
      const hoehe = OBEN_BIS - top - 0.12;
      const reihen = Math.max(2, Math.round(hoehe / 0.32));
      for (let j = 0; j < reihen; j += 1) {
        const yy = top + 0.12 + hoehe * (j + 0.5) / reihen;
        const rr = Math.min(B / 4, hoehe / reihen / 2) * 0.9;
        for (let k = 0; k < 2; k += 1) {
          const cx = x0 + B * (k * 2 + 1) / 4;
          x.beginPath();
          x.arc(P(cx), Q(yy), L(rr), (j + k) % 2 ? 0.3 : Math.PI + 0.3, ((j + k) % 2 ? 0.3 : Math.PI + 0.3) + Math.PI * 1.6);
          x.stroke();
        }
        x.beginPath();
        x.moveTo(P(x0 + 0.03), Q(yy - hoehe / reihen / 2));
        x.lineTo(P(x1 - 0.03), Q(yy + hoehe / reihen / 2));
        x.stroke();
      }
      x.fillStyle = F("#c49a3a");
      for (const u of [x0 - 0.08, x1 + 0.08]) {
        x.beginPath();
        x.arc(P(u), Q(OBEN_BIS), L(0.05), 0, TAU);
        x.fill();
      }
      // Das Schild selbst.
      const holz = ["#7b4a2b", "#2f5d50", "#7a2d2d", "#2e3f66"][Math.floor(r() * 4)];
      x.fillStyle = F(holz);
      x.beginPath();
      x.roundRect(P(x0), Q(top), L(B), L(top - y0), L(0.06));
      x.fill();
      x.strokeStyle = F("#d6a848");
      x.lineWidth = L(0.035);
      x.beginPath();
      x.roundRect(P(x0 + 0.05), Q(top - 0.05), L(B - 0.1), L(top - y0 - 0.1), L(0.04));
      x.stroke();
      x.strokeStyle = F("#22262e");
      x.lineWidth = L(0.022);
      x.beginPath();
      x.moveTo(P(x0 + 0.12), Q(top));
      x.lineTo(P(x0 + 0.12), Q(top + 0.12));
      x.moveTo(P(x1 - 0.12), Q(top));
      x.lineTo(P(x1 - 0.12), Q(top + 0.12));
      x.stroke();
      // Das Zeichen: Krug, Brezel, Traube, Stern.
      const cx = (x0 + x1) / 2, cy = (y0 + top) / 2;
      x.fillStyle = F("#f0d27a");
      x.strokeStyle = F("#f0d27a");
      const z = Math.floor(r() * 4);
      if (z === 0) {
        x.fillRect(P(cx - 0.1), Q(cy + 0.13), L(0.2), L(0.26));
        x.lineWidth = L(0.035);
        x.beginPath();
        x.arc(P(cx + 0.12), Q(cy), L(0.07), -Math.PI / 2, Math.PI / 2);
        x.stroke();
      } else if (z === 1) {
        x.lineWidth = L(0.045);
        x.beginPath();
        x.arc(P(cx - 0.07), Q(cy), L(0.09), 0, TAU);
        x.arc(P(cx + 0.07), Q(cy), L(0.09), Math.PI, Math.PI + TAU);
        x.stroke();
      } else if (z === 2) {
        for (const [u, v] of [[-0.08, 0.06], [0, 0.06], [0.08, 0.06], [-0.04, -0.02], [0.04, -0.02], [0, -0.1]]) {
          x.beginPath();
          x.arc(P(cx + u), Q(cy + v), L(0.045), 0, TAU);
          x.fill();
        }
      } else {
        x.beginPath();
        for (let j = 0; j < 10; j += 1) {
          const a = (j / 10) * TAU - Math.PI / 2, rr = j % 2 ? 0.06 : 0.15;
          x.lineTo(P(cx) + Math.cos(a) * L(rr), Q(cy) + Math.sin(a) * L(rr));
        }
        x.closePath();
        x.fill();
      }
      x.fillStyle = schnee;
      haube(x, P(x0 - 0.02), P(x1 + 0.02), Q(top) + L(0.02), L(0.07));
      haube(x, P(x0 - 0.08), P(x1 + 0.08), Q(top + 0.12) + L(0.015), L(0.05));
      haube(x, P(x0 - 0.1), P(x1 + 0.1), Q(OBEN_BIS) + L(0.015), L(0.06));
    } else if (h.art === "balkon" || h.art === "erker") {
      // Die Holzlaube (Balkon) oder der Erker: unten gerade, bis hinauf zu.
      const laube = h.art === "balkon";
      const yTop = Math.max(y0 + (laube ? 2.3 : 2.5), OBEN_BIS);
      const holz = laube ? "#6b4428" : "#5a3a28";
      // Der Boden.
      x.fillStyle = F(laube ? "#4a3020" : "#7a6656");
      x.fillRect(P(x0), Q(y0 + 0.16), L(B), L(0.18));
      if (!laube) {
        // Die Konsole unter dem Erker: geschnitzte Stufen, nie über y0 hinaus.
        x.fillStyle = F("#8a7462");
        x.fillRect(P(x0 - 0.06), Q(y0 + 0.28), L(B + 0.12), L(0.12));
      }
      // Die Brüstung: Stäbe dicht an dicht (Laube) oder Holzfelder (Erker).
      const bru = y0 + 0.95;
      x.fillStyle = F(holz);
      x.fillRect(P(x0), Q(bru), L(B), L(bru - y0 - 0.16));
      x.fillStyle = F(laube ? "#8a5a34" : "#7a5236");
      if (laube) {
        for (let u = x0 + 0.08; u < x1 - 0.05; u += 0.13) x.fillRect(P(u), Q(bru - 0.05), L(0.06), L(bru - y0 - 0.28));
      } else {
        const k = Math.max(2, Math.round(B / 0.45));
        for (let j = 0; j < k; j += 1) x.fillRect(P(x0 + 0.06 + j * (B - 0.12) / k + 0.03), Q(bru - 0.08), L((B - 0.12) / k - 0.06), L(bru - y0 - 0.34));
      }
      // Darüber zu: Fenster in Rahmen bis unters Dach.
      const fy0 = bru, fy1 = yTop;
      x.fillStyle = F(holz);
      x.fillRect(P(x0), Q(fy1), L(B), L(fy1 - fy0));
      const spalten = Math.max(2, Math.round(B / (laube ? 0.55 : 0.5)));
      const zeilen = Math.max(1, Math.round((fy1 - fy0 - 0.2) / 1.25));
      for (let zz = 0; zz < zeilen; zz += 1) {
        for (let j = 0; j < spalten; j += 1) {
          const u0 = x0 + 0.07 + j * (B - 0.14) / spalten + 0.05, uw = (B - 0.14) / spalten - 0.1;
          const v0 = fy0 + 0.12 + zz * (fy1 - fy0 - 0.2) / zeilen, vh = (fy1 - fy0 - 0.2) / zeilen - 0.14;
          const an = r() < 0.55;
          x.fillStyle = an ? (hell ? "#ffe2a4" : rgba(mische([255, 210, 140], NACHT_C, 0.15 + 0.2 * n))) : F("#2b3a5c");
          x.fillRect(P(u0), Q(v0 + vh), L(uw), L(vh));
          x.fillStyle = an ? "rgba(70,40,22,0.8)" : F(holz);
          x.fillRect(P(u0 + uw / 2) - L(0.02), Q(v0 + vh), L(0.04), L(vh));
        }
      }
      // Tannengirlande mit Lichtern an der Brüstung.
      x.strokeStyle = F("#2c4a2e");
      x.lineWidth = L(0.13);
      x.beginPath();
      const bogen = Math.max(1, Math.round(B / 0.7));
      x.moveTo(P(x0 + 0.02), Q(bru - 0.02));
      for (let j = 0; j < bogen; j += 1) {
        const a = x0 + 0.02 + (B - 0.04) * j / bogen, b = x0 + 0.02 + (B - 0.04) * (j + 1) / bogen;
        x.quadraticCurveTo(P((a + b) / 2), Q(bru - 0.3), P(b), Q(bru - 0.02));
      }
      x.stroke();
      for (let j = 0; j <= bogen * 3; j += 1) {
        const u = x0 + 0.04 + (B - 0.08) * j / (bogen * 3);
        const t = (j % 3) / 3;
        x.fillStyle = hell ? ["#ffd36a", "#ff6b5a", "#9fe08a"][j % 3] : rgba(mische([255, 200, 120], NACHT_C, 0.3), 0.9);
        x.beginPath();
        x.arc(P(u), Q(bru - 0.06 - 0.24 * 4 * t * (1 - t)), L(0.03), 0, TAU);
        x.fill();
      }
      x.fillStyle = schnee;
      haube(x, P(x0 - 0.03), P(x1 + 0.03), Q(bru) + L(0.02), L(0.07));
      // Das Dach.
      x.fillStyle = F(laube ? "#4e3424" : "#6c3a30");
      x.beginPath();
      if (laube) {
        x.moveTo(P(x0 - 0.12), Q(yTop));
        x.lineTo(P(x1 + 0.12), Q(yTop));
        x.lineTo(P(x1 + 0.02), Q(yTop + 0.35));
        x.lineTo(P(x0 - 0.02), Q(yTop + 0.35));
      } else {
        x.moveTo(P(x0 - 0.1), Q(yTop));
        x.lineTo(P((x0 + x1) / 2), Q(yTop + 1.0));
        x.lineTo(P(x1 + 0.1), Q(yTop));
      }
      x.closePath();
      x.fill();
      x.fillStyle = schnee;
      if (laube) haube(x, P(x0 - 0.1), P(x1 + 0.1), Q(yTop + 0.33), L(0.1));
      else {
        x.strokeStyle = schnee;
        x.lineWidth = L(0.09);
        x.beginPath();
        x.moveTo(P(x0 - 0.05), Q(yTop + 0.06));
        x.lineTo(P((x0 + x1) / 2), Q(yTop + 1.02));
        x.lineTo(P(x1 + 0.05), Q(yTop + 0.06));
        x.stroke();
      }
      // Eiszapfen unter dem Boden.
      x.fillStyle = schnee;
      for (let u = x0 + 0.1; u < x1 - 0.05; u += 0.17 + r() * 0.15) {
        x.beginPath();
        x.moveTo(P(u - 0.03), Q(y0 + 0.02));
        x.lineTo(P(u + 0.03), Q(y0 + 0.02));
        x.lineTo(P(u), Q(y0 - 0.06 - r() * 0.04));
        x.fill();
      }
    } else if (h.art === "fahne") {
      // Ein langes Banner an der Stange, bis hinunter zu y0.
      const farben = [["#b8262b", "#f4efe6"], ["#24508c", "#f4efe6"], ["#1d1d1f", "#f4efe6"], ["#c79a2a", "#7a1f24"]][Math.floor(r() * 4)];
      const yt = OBEN_BIS - 0.06;
      x.fillStyle = F(farben[0]);
      x.fillRect(P(x0), Q(yt), L(B), L(yt - y0));
      // Ein Kreuz oder Streifen.
      x.fillStyle = F(farben[1]);
      if (r() < 0.5) {
        const cy = y0 + (yt - y0) * 0.55, cx = (x0 + x1) / 2, k = Math.min(B, (yt - y0)) * 0.12;
        x.fillRect(P(cx - k), Q(cy + k * 3), L(2 * k), L(6 * k));
        x.fillRect(P(cx - k * 3), Q(cy + k), L(6 * k), L(2 * k));
      } else {
        for (let j = 0; j < 4; j += 2) {
          const a = y0 + (yt - y0) * (j + 1) / 5;
          x.fillRect(P(x0), Q(a + (yt - y0) / 5), L(B), L((yt - y0) / 5));
        }
      }
      // Falten.
      for (let j = 1; j < 5; j += 1) {
        const u = x0 + B * j / 5;
        const gr = x.createLinearGradient(P(u - 0.08), 0, P(u + 0.08), 0);
        gr.addColorStop(0, "rgba(0,0,0,0)");
        gr.addColorStop(0.5, "rgba(0,0,0,0.22)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = gr;
        x.fillRect(P(u - 0.08), Q(yt), L(0.16), L(yt - y0));
      }
      // Fransen unten, die Stange oben.
      x.strokeStyle = F("#d8b04a");
      x.lineWidth = L(0.02);
      x.beginPath();
      for (let u = x0 + 0.03; u < x1; u += 0.06) {
        x.moveTo(P(u), Q(y0 + 0.01));
        x.lineTo(P(u), Q(y0 - 0.09));
      }
      x.stroke();
      x.strokeStyle = F("#3a2a1e");
      x.lineWidth = L(0.06);
      x.beginPath();
      x.moveTo(P(x0 - 0.1), Q(OBEN_BIS));
      x.lineTo(P(x1 + 0.1), Q(OBEN_BIS));
      x.stroke();
      x.fillStyle = schnee;
      haube(x, P(x0 - 0.12), P(x1 + 0.12), Q(OBEN_BIS) - L(0.02), L(0.06));
    } else if (h.art === "ast") {
      // Tannenäste von oben, Lage um Lage, voll Schnee.
      const lagen = Math.max(3, Math.round((OBEN_BIS + 0.4 - y0) / 0.42));
      for (let j = lagen - 1; j >= 0; j -= 1) {
        const yb = y0 + (OBEN_BIS + 0.4 - y0) * j / lagen;
        const tief = j === 0 ? -0.1 : yb - 0.05;
        x.fillStyle = F(j % 2 ? "#23402c" : "#1d3826");
        x.beginPath();
        x.moveTo(P(x0 - 0.28), Q(yb + 0.5));
        const k = Math.max(3, Math.round(B / 0.35));
        for (let i = 0; i <= k; i += 1) {
          const u = x0 - 0.22 + (B + 0.44) * i / k;
          const yy = (j === 0 ? y0 - 0.08 : tief) - (i % 2 ? 0 : 0.04);
          x.lineTo(P(u), Q(yy));
        }
        x.lineTo(P(x1 + 0.28), Q(yb + 0.5));
        x.closePath();
        x.fill();
        x.fillStyle = schnee;
        haube(x, P(x0 - 0.22 + r() * 0.2), P(x1 + 0.1 - r() * 0.2), Q(yb + 0.42), L(0.08));
      }
      // Ein paar Strohsterne.
      if (hell || r() < 2) {
        x.fillStyle = hell ? "#f3d27a" : F("#c9a85a");
        for (let j = 0; j < Math.max(1, Math.round(B / 0.8)); j += 1) {
          const cx = x0 + B * (j + 0.5) / Math.max(1, Math.round(B / 0.8)), cy = y0 + 0.22 + r() * 0.15;
          x.beginPath();
          for (let i = 0; i < 12; i += 1) {
            const a = (i / 12) * TAU, rr = i % 2 ? 0.03 : 0.08;
            x.lineTo(P(cx) + Math.cos(a) * L(rr), Q(cy) + Math.sin(a) * L(rr));
          }
          x.closePath();
          x.fill();
        }
      }
    } else if (h.art === "leine" || h.art === "girlande") {
      const linie = (u) => h.top - h.sag * 4 * ((u - x0) / B) * (1 - (u - x0) / B);
      if (h.art === "leine") {
        // Wäsche dicht an dicht: Leintücher, Hemden, lange Unterhosen.
        let u = x0;
        const farben = ["#f2efe8", "#d9e3ef", "#c0392b", "#e8d9b0", "#9fb7d6", "#f2efe8"];
        while (u < x1 - 0.05) {
          const w = Math.min(x1 - u, 0.32 + r() * 0.3);
          const f = farben[Math.floor(r() * farben.length)];
          x.fillStyle = F(f);
          x.beginPath();
          x.moveTo(P(u), Q(linie(u) + 0.01));
          x.lineTo(P(u + w + 0.02), Q(linie(Math.min(x1, u + w + 0.02)) + 0.01));
          const tief = h.hang + 0.05;
          x.lineTo(P(u + w + 0.02), Q(linie(Math.min(x1, u + w + 0.02)) - tief));
          x.lineTo(P(u), Q(linie(u) - tief));
          x.closePath();
          x.fill();
          x.strokeStyle = "rgba(0,0,0,0.18)";
          x.lineWidth = L(0.015);
          x.beginPath();
          x.moveTo(P(u + w * 0.5), Q(linie(u + w * 0.5) - 0.05));
          x.lineTo(P(u + w * 0.5), Q(linie(u + w * 0.5) - tief + 0.02));
          x.stroke();
          x.fillStyle = F("#8a6a44");
          x.fillRect(P(u + 0.04), Q(linie(u + 0.04) + 0.05), L(0.025), L(0.1));
          u += w;
        }
        x.strokeStyle = F("#d8d0bc");
        x.lineWidth = L(0.025);
      } else {
        // Die Tannengirlande, dick, mit Lichtern und roten Maschen.
        x.strokeStyle = F("#22452a");
        x.lineWidth = L(h.hang + 0.06);
        x.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const u = x0 + B * i / 24;
          const yy = linie(u) - h.hang / 2;
          if (i) x.lineTo(P(u), Q(yy)); else x.moveTo(P(u), Q(yy));
        }
        x.stroke();
        x.strokeStyle = F("#2f5a36");
        x.lineWidth = L(0.03);
        x.beginPath();
        for (let i = 0; i <= B / 0.07; i += 1) {
          const u = x0 + i * 0.07;
          const yy = linie(Math.min(u, x1));
          x.moveTo(P(u), Q(yy - 0.02));
          x.lineTo(P(u + 0.06), Q(yy - h.hang + 0.02));
        }
        x.stroke();
        for (let i = 0; i < B / 0.16; i += 1) {
          const u = x0 + 0.06 + i * 0.16;
          if (u > x1 - 0.04) break;
          x.fillStyle = hell ? ["#ffd36a", "#ff6b5a", "#8fd0ff", "#9fe08a"][i % 4] : rgba(mische(farbe(["#ffd36a", "#ff6b5a", "#8fd0ff", "#9fe08a"][i % 4]), NACHT_C, 0.35));
          x.beginPath();
          x.arc(P(u), Q(linie(u) - h.hang * (0.3 + 0.4 * ((i * 7) % 3) / 2)), L(0.035), 0, TAU);
          x.fill();
        }
        x.fillStyle = F("#c0392b");
        for (const u of [x0 + 0.08, (x0 + x1) / 2, x1 - 0.08]) {
          const yy = linie(u) - 0.06;
          x.beginPath();
          x.moveTo(P(u), Q(yy));
          x.lineTo(P(u - 0.11), Q(yy + 0.07));
          x.lineTo(P(u - 0.11), Q(yy - 0.07));
          x.closePath();
          x.moveTo(P(u), Q(yy));
          x.lineTo(P(u + 0.11), Q(yy + 0.07));
          x.lineTo(P(u + 0.11), Q(yy - 0.07));
          x.closePath();
          x.fill();
        }
        x.strokeStyle = "rgba(0,0,0,0)";
      }
      x.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const u = x0 + B * i / 24;
        if (i) x.lineTo(P(u), Q(linie(u))); else x.moveTo(P(u), Q(linie(u)));
      }
      x.stroke();
      // Schnee obenauf.
      x.strokeStyle = schnee;
      x.lineWidth = L(0.045);
      x.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const u = x0 + B * i / 24;
        if (i) x.lineTo(P(u), Q(linie(u) + 0.025)); else x.moveTo(P(u), Q(linie(u) + 0.025));
      }
      x.stroke();
      x.fillStyle = F("#3a3a40");
      for (const u of [x0, x1]) {
        x.beginPath();
        x.arc(P(u), Q(h.top), L(0.04), 0, TAU);
        x.fill();
      }
    } else if (h.art === "brunnen") {
      // Der Brunnen: Trog voll Eis, die Säule, oben die Figur mit dem Banner.
      const { xm, saeule, trog, y1 } = h;
      x.fillStyle = F("#8d8a86");
      x.beginPath();
      x.roundRect(P(x0), Q(trog), L(B), L(trog), L(0.05));
      x.fill();
      x.fillStyle = F("#a5a19c");
      x.fillRect(P(x0 - 0.04), Q(trog + 0.04), L(B + 0.08), L(0.1));
      x.fillStyle = hell ? "#cfe6f4" : rgba(mische([190, 220, 240], NACHT_C, 0.2 + 0.4 * n));
      x.fillRect(P(x0 + 0.06), Q(trog - 0.06), L(B - 0.12), L(0.05));
      x.fillStyle = F("#9a968f");
      x.fillRect(P(xm - saeule + 0.04), Q(y1 - 0.42), L(2 * saeule - 0.08), L(y1 - 0.42 - trog));
      x.fillStyle = F("#b0aba3");
      x.fillRect(P(xm - saeule), Q(y1 - 0.42), L(2 * saeule), L(0.08));
      x.fillRect(P(xm - saeule), Q(trog + 0.16), L(2 * saeule), L(0.1));
      // Die Figur: ein Bannerträger, schmal genug für die Säule.
      x.fillStyle = F("#6f7f6c");
      x.beginPath();
      x.moveTo(P(xm - 0.12), Q(y1 - 0.42));
      x.lineTo(P(xm - 0.08), Q(y1 - 0.12));
      x.lineTo(P(xm + 0.08), Q(y1 - 0.12));
      x.lineTo(P(xm + 0.12), Q(y1 - 0.42));
      x.closePath();
      x.fill();
      x.beginPath();
      x.arc(P(xm), Q(y1 - 0.07), L(0.065), 0, TAU);
      x.fill();
      x.fillStyle = F("#b8262b");
      x.fillRect(P(xm + 0.1), Q(y1), L(0.1), L(0.22));
      x.fillStyle = F("#3a3a40");
      x.fillRect(P(xm + 0.09), Q(y1), L(0.015), L(0.42));
      // Eiszapfen und Schnee.
      x.fillStyle = schnee;
      haube(x, P(x0 - 0.04), P(x1 + 0.04), Q(trog + 0.14), L(0.07));
      haube(x, P(xm - saeule), P(xm + saeule), Q(y1 - 0.34), L(0.05));
      haube(x, P(xm - 0.07), P(xm + 0.07), Q(y1 - 0.01), L(0.03));
      for (let u = x0 + 0.08; u < x1 - 0.04; u += 0.14 + r() * 0.12) {
        x.beginPath();
        x.moveTo(P(u - 0.025), Q(trog + 0.04));
        x.lineTo(P(u + 0.025), Q(trog + 0.04));
        x.lineTo(P(u), Q(trog - 0.1 - r() * 0.1));
        x.fill();
      }
    } else if (h.art === "schneemann") {
      // Der Schneemann – genau seine Kugeln und sein Hut.
      const sk = h.gross;
      const weiss = hell ? "#fbf8f2" : rgba(mische([232, 238, 250], NACHT_C, 0.1 + 0.4 * n));
      const schatten = hell ? "#d8dde8" : rgba(mische([170, 184, 214], NACHT_C, 0.2 + 0.45 * n));
      for (const [cx, cy, rr] of h.kugeln) {
        const gr = x.createRadialGradient(P(cx - rr * 0.3), Q(cy + rr * 0.35), L(rr * 0.1), P(cx), Q(cy), L(rr));
        gr.addColorStop(0, weiss);
        gr.addColorStop(1, schatten);
        x.fillStyle = gr;
        x.beginPath();
        x.arc(P(cx), Q(cy), L(rr), 0, TAU);
        x.fill();
      }
      const [k1, k2, k3] = h.kugeln;
      x.fillStyle = "#1c1c22";
      for (const v of [0.35, 0, -0.35]) {
        x.beginPath();
        x.arc(P(k2[0] + k2[2] * 0.2), Q(k2[1] + v * k2[2]), L(0.04 * sk), 0, TAU);
        x.fill();
      }
      x.beginPath();
      x.arc(P(k3[0] + k3[2] * 0.25), Q(k3[1] + k3[2] * 0.3), L(0.03 * sk), 0, TAU);
      x.arc(P(k3[0] + k3[2] * 0.62), Q(k3[1] + k3[2] * 0.3), L(0.03 * sk), 0, TAU);
      x.fill();
      x.fillStyle = hell ? "#f08a2c" : F("#e07b22");
      x.beginPath();
      x.moveTo(P(k3[0] + k3[2] * 0.6), Q(k3[1] + 0.03 * sk));
      x.lineTo(P(k3[0] + k3[2] * 0.98), Q(k3[1]));
      x.lineTo(P(k3[0] + k3[2] * 0.6), Q(k3[1] - 0.05 * sk));
      x.closePath();
      x.fill();
      // Der Schal.
      x.fillStyle = F("#b8262b");
      x.beginPath();
      x.ellipse(P(k2[0]), Q(k3[1] - k3[2] * 0.85), L(k3[2] * 0.95), L(0.07 * sk), 0, 0, TAU);
      x.fill();
      x.fillRect(P(k2[0] - k3[2] * 0.6), Q(k3[1] - k3[2] * 0.85), L(0.12 * sk), L(0.35 * sk));
      // Der Hut.
      const [hl, hr, ht] = h.hut;
      x.fillStyle = "#16161c";
      x.fillRect(P(hl), Q(k3[1] + k3[2] * 0.82), L(hr - hl), L(0.05 * sk));
      x.fillRect(P(hl + 0.04 * sk), Q(ht), L(hr - hl - 0.08 * sk), L(ht - k3[1] - k3[2] * 0.82));
      x.fillStyle = F("#b8262b");
      x.fillRect(P(hl + 0.04 * sk), Q(k3[1] + k3[2] * 0.82 + 0.1 * sk), L(hr - hl - 0.08 * sk), L(0.05 * sk));
      x.fillStyle = schnee;
      haube(x, P(hl + 0.03 * sk), P(hr - 0.03 * sk), Q(ht) + L(0.01), L(0.03));
    } else if (h.art === "tanne" || h.art === "baum") {
      // Die Tanne im Kübel, der Christbaum auf dem Markt.
      const gross = h.art === "baum";
      const { xm, halb, fuss, y1 } = h;
      const lichtAn = gross && hell === "voll";
      x.fillStyle = F(gross ? "#4a3020" : "#6b4428");
      if (gross) x.fillRect(P(xm - 0.14), Q(fuss + 0.1), L(0.28), L(fuss + 0.1));
      else {
        x.beginPath();
        x.moveTo(P(xm - 0.28), Q(fuss));
        x.lineTo(P(xm + 0.28), Q(fuss));
        x.lineTo(P(xm + 0.22), Q(0));
        x.lineTo(P(xm - 0.22), Q(0));
        x.closePath();
        x.fill();
        x.strokeStyle = F("#3a3a40");
        x.lineWidth = L(0.03);
        x.beginPath();
        x.moveTo(P(xm - 0.27), Q(fuss * 0.7));
        x.lineTo(P(xm + 0.27), Q(fuss * 0.7));
        x.moveTo(P(xm - 0.24), Q(fuss * 0.2));
        x.lineTo(P(xm + 0.24), Q(fuss * 0.2));
        x.stroke();
      }
      const lagen = gross ? 5 : 3;
      for (let j = 0; j < lagen; j += 1) {
        // Jede Lage reicht bis an die Linie von der Spitze zum Fuss.
        const yb = fuss + (y1 - fuss) * j / lagen * 0.92;
        const ya = Math.min(y1, fuss + (y1 - fuss) * (j + 1.6) / lagen);
        const breit = halb * (1 - (yb - fuss) / (y1 - fuss)) + 0.04;
        x.fillStyle = F(j % 2 ? "#1f4a2c" : "#1a4026");
        x.beginPath();
        x.moveTo(P(xm - breit), Q(yb - 0.04));
        x.quadraticCurveTo(P(xm - breit * 0.4), Q(yb + 0.08), P(xm), Q(yb - 0.02));
        x.quadraticCurveTo(P(xm + breit * 0.4), Q(yb + 0.08), P(xm + breit), Q(yb - 0.04));
        x.lineTo(P(xm), Q(ya));
        x.closePath();
        x.fill();
        x.fillStyle = schnee;
        x.beginPath();
        const sb = breit * 0.82;
        x.moveTo(P(xm - sb), Q(yb + 0.1));
        x.quadraticCurveTo(P(xm - sb * 0.5), Q(yb + 0.2), P(xm - sb * 0.2), Q(yb + (ya - yb) * 0.45));
        x.lineTo(P(xm - sb * 0.35), Q(yb + 0.16));
        x.closePath();
        x.fill();
      }
      // Kugeln und Lichter.
      const kugeln = gross ? 26 : 6;
      for (let j = 0; j < kugeln; j += 1) {
        const v = 0.08 + 0.84 * r(), yy = fuss + (y1 - fuss) * v * 0.9;
        const breit = halb * (1 - (yy - fuss) / (y1 - fuss)) * 0.85;
        const u = xm + (r() * 2 - 1) * breit;
        const f = ["#c0392b", "#d9a441", "#2e6ab0", "#c0392b", "#e8e0d0"][j % 5];
        x.fillStyle = hell ? f : F(f);
        x.beginPath();
        x.arc(P(u), Q(yy), L(gross ? 0.07 : 0.05), 0, TAU);
        x.fill();
      }
      if (gross) {
        for (let j = 0; j < 46; j += 1) {
          const v = 0.05 + 0.9 * r(), yy = fuss + (y1 - fuss) * v * 0.92;
          const breit = halb * (1 - (yy - fuss) / (y1 - fuss)) * 0.9;
          const u = xm + (r() * 2 - 1) * breit;
          if (lichtAn) {
            const gr = x.createRadialGradient(P(u), Q(yy), 0, P(u), Q(yy), L(0.12));
            gr.addColorStop(0, "rgba(255,240,190,0.9)");
            gr.addColorStop(1, "rgba(255,200,120,0)");
            x.fillStyle = gr;
            x.fillRect(P(u) - L(0.12), Q(yy) - L(0.12), L(0.24), L(0.24));
            x.fillStyle = "#fffbe6";
          } else x.fillStyle = hell ? "#d8c9a0" : rgba(mische([210, 200, 170], NACHT_C, 0.3 + 0.35 * n));
          x.beginPath();
          x.arc(P(u), Q(yy), L(0.03), 0, TAU);
          x.fill();
        }
      }
    } else if (h.art === "tor") {
      // Das Stadttor: der Turm über dem Durchgang, darunter das Gewölbe.
      const yTop = ro;
      const gew = x.createLinearGradient(0, Q(y0), 0, Q(0));
      gew.addColorStop(0, rgba(mische([30, 26, 30], NACHT_C, 0.4 * n)));
      gew.addColorStop(1, rgba(mische([58, 52, 56], NACHT_C, 0.4 * n)));
      x.fillStyle = gew;
      x.fillRect(P(x0), Q(y0), L(B), L(y0));
      x.strokeStyle = "rgba(0,0,0,0.35)";
      x.lineWidth = L(0.03);
      x.beginPath();
      for (let u = x0 + 0.6; u < x1 - 0.3; u += 0.9) {
        x.moveTo(P(u), Q(y0));
        x.quadraticCurveTo(P(u + 0.1), Q(y0 * 0.5), P(u), Q(0.2));
      }
      x.stroke();
      // Der Turm aus Quadern.
      x.fillStyle = F("#a0927f");
      x.fillRect(P(x0), Q(yTop), L(B), L(yTop - y0));
      x.strokeStyle = F("#6f6455");
      x.lineWidth = Math.max(1, L(0.025));
      x.beginPath();
      for (let y = y0 + 0.36, z = 0; y < yTop; y += 0.36, z += 1) {
        x.moveTo(P(x0), Q(y));
        x.lineTo(P(x1), Q(y));
        for (let u = x0 + (z % 2 ? 0.35 : 0.7); u < x1; u += 0.7) {
          x.moveTo(P(u), Q(y));
          x.lineTo(P(u), Q(y - 0.36));
        }
      }
      x.stroke();
      // Der Sturz mit Schlussstein – die Decke des Durchgangs.
      x.fillStyle = F("#8a7c6a");
      x.fillRect(P(x0), Q(y0 + 0.32), L(B), L(0.32));
      x.fillStyle = F("#b8aa94");
      x.beginPath();
      x.moveTo(P((x0 + x1) / 2 - 0.25), Q(y0 + 0.42));
      x.lineTo(P((x0 + x1) / 2 + 0.25), Q(y0 + 0.42));
      x.lineTo(P((x0 + x1) / 2 + 0.17), Q(y0 - 0.02));
      x.lineTo(P((x0 + x1) / 2 - 0.17), Q(y0 - 0.02));
      x.closePath();
      x.fill();
      x.fillStyle = "rgba(0,0,0,0.3)";
      x.fillRect(P(x0), Q(y0 + 0.02), L(B), L(0.04));
      // Die Uhr.
      const cy = y0 + 2.1, cx = (x0 + x1) / 2;
      if (cy < yTop - 0.6) {
        x.fillStyle = F("#5a4a3a");
        x.beginPath();
        x.arc(P(cx), Q(cy), L(0.68), 0, TAU);
        x.fill();
        x.fillStyle = hell ? "#fff0c8" : rgba(mische([255, 236, 190], NACHT_C, 0.1 + 0.2 * n));
        x.beginPath();
        x.arc(P(cx), Q(cy), L(0.58), 0, TAU);
        x.fill();
        x.strokeStyle = "#2a2420";
        x.lineWidth = L(0.05);
        x.beginPath();
        x.moveTo(P(cx), Q(cy));
        x.lineTo(P(cx), Q(cy + 0.42));
        x.moveTo(P(cx), Q(cy));
        x.lineTo(P(cx + 0.26), Q(cy - 0.12));
        x.stroke();
        x.fillStyle = "#2a2420";
        for (let j = 0; j < 12; j += 1) {
          const a = (j / 12) * TAU;
          x.fillRect(P(cx) + Math.cos(a) * L(0.5) - L(0.02), Q(cy) + Math.sin(a) * L(0.5) - L(0.02), L(0.04), L(0.04));
        }
      }
      // Ein Fenster, der Helm.
      if (y0 + 3.6 < yTop - 0.8) {
        x.fillStyle = hell ? "#ffe2a4" : rgba(mische([255, 210, 140], NACHT_C, 0.15 + 0.15 * n));
        x.beginPath();
        x.moveTo(P(cx - 0.22), Q(y0 + 3.4));
        x.lineTo(P(cx - 0.22), Q(y0 + 3.9));
        x.arc(P(cx), Q(y0 + 3.9), L(0.22), Math.PI, TAU);
        x.lineTo(P(cx + 0.22), Q(y0 + 3.4));
        x.closePath();
        x.fill();
      }
      if (y0 + 5.2 < yTop) {
        x.fillStyle = F("#4f5a6a");
        x.beginPath();
        x.moveTo(P(x0 - 0.05), Q(y0 + 5.2));
        x.lineTo(P(cx), Q(y0 + 8.8));
        x.lineTo(P(x1 + 0.05), Q(y0 + 5.2));
        x.closePath();
        x.fill();
        x.strokeStyle = schnee;
        x.lineWidth = L(0.1);
        x.beginPath();
        x.moveTo(P(x0), Q(y0 + 5.25));
        x.lineTo(P(cx), Q(y0 + 8.8));
        x.stroke();
        x.fillStyle = schnee;
        x.fillRect(P(x0 - 0.05), Q(y0 + 5.3), L(B + 0.1), L(0.12));
      }
    }
    return c;
  }

  // Wie hell es an der Stelle x durch angezündete Laternen ist (0 … 1),
  // und auf dem Markt.
  function lichtBei(x) {
    const S = state.S;
    const L = S.W.lampen;
    let best = 0;
    let lo = 0, hi = L.length;
    while (lo < hi) {
      const mi = (lo + hi) >> 1;
      if (L[mi].x < x - LICHT_WEIT) lo = mi + 1; else hi = mi;
    }
    for (let i = lo; i < L.length && L[i].x <= x + LICHT_WEIT; i += 1) {
      const l = L[i];
      if (!S.an.has(l.k)) continue;
      const d = Math.abs(l.x - x);
      let k = d <= LICHT_VOLL ? 1 : 1 - (d - LICHT_VOLL) / (LICHT_WEIT - LICHT_VOLL);
      const seit = state.blitze.get(l.k);
      if (seit !== undefined) k *= clamp((state.zeit - seit) / 0.35, 0, 1);
      if (k > best) best = k;
    }
    const A = kern.abschnittBei(S.W, x);
    if (A?.markt && x > A.markt.c0 - 2 && x < A.markt.c1 + 1) best = Math.max(best, 0.85);
    return best;
  }

  function zeichneHindernisse() {
    const S = state.S;
    const H = S.W.hind;
    for (const [h] of cache.hind) if (h.x1 < cam - 2) cache.hind.delete(h);
    const rechts = cam + view.breitM + 1;
    for (let i = Math.max(0, S.h0 - 4); i < H.length && H[i].x0 < rechts; i += 1) {
      const h = H[i];
      if (h.x1 < cam - 1 || h.art === "baldachin") continue;
      let b = cache.hind.get(h);
      if (!b) {
        const [ra, , , ro] = hindRahmen(h);
        b = { ra, ro, dunkel: hindMalen(h, false), hell: h.art === "tor" ? null : hindMalen(h, true), voll: null };
        cache.hind.set(h, b);
      }
      const px = Math.round(X(b.ra)), py = Math.round(Y(b.ro));
      if (h.art === "baum") {
        // Der Christbaum leuchtet, sobald sein Stern brennt.
        const stern = S.W.lampen.find((l) => l.art === "stern" && Math.abs(l.x - h.xm) < 0.01);
        if (stern && S.an.has(stern.k)) {
          if (!b.voll) b.voll = hindMalen(h, "voll");
          const k = clamp((state.zeit - (state.blitze.get(stern.k) ?? -9)) / 0.6, 0, 1);
          g.drawImage(b.hell, px, py);
          if (k > 0) { g.globalAlpha = k; g.drawImage(b.voll, px, py); g.globalAlpha = 1; }
          continue;
        }
      }
      g.drawImage(b.dunkel, px, py);
      if (b.hell) {
        const k = lichtBei((h.x0 + h.x1) / 2);
        if (k > 0.02) {
          g.globalAlpha = k;
          g.drawImage(b.hell, px, py);
          g.globalAlpha = 1;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Der Weihnachtsmarkt: Stände, darüber der Himmel aus Lichterketten
  // ---------------------------------------------------------------------------
  const MARKT_P = 3.1;
  const STAENDE = [["Glühwein", "#7a2d2d"], ["Magenbrot", "#2f5d50"], ["Lebkuchen", "#6b4428"], ["Marroni", "#3d4a6e"], ["Kerzen", "#7a5a22"]];
  function marktBild(A, j) {
    const m = view.m;
    const baldachin = A.markt.hind;
    const y0 = baldachin.y0;
    const ro = Math.max(OBEN_BIS + 0.45, y0 + 1.2);
    const c = leinwand(MARKT_P * m + 1, (ro + 0.05) * m);
    const x = c.getContext("2d");
    const P = (u) => u * m;
    const Q = (y) => (ro - y) * m;
    const L = P;
    const n = nachtBei(A.markt.c0);
    const r = bildWuerfel((baldachin.bild + j * 7919) >>> 0);
    const [name, holz] = STAENDE[(A.s + j) % STAENDE.length];
    // Der Stand (hinten, an der Häuserzeile).
    const sa = 0.12, sb = MARKT_P - 0.12;
    x.fillStyle = ton2(holz, n * 0.6);
    x.fillRect(P(sa), Q(2.35), L(sb - sa), L(2.35));
    const gl = x.createLinearGradient(0, Q(2.15), 0, Q(1.05));
    gl.addColorStop(0, "#ffd998");
    gl.addColorStop(1, "#e88a40");
    x.fillStyle = gl;
    x.fillRect(P(sa + 0.12), Q(2.15), L(sb - sa - 0.24), L(1.1));
    // Die Ware: Tassen, Lebkuchenherzen, Kerzen.
    for (let k = 0; k < 6; k += 1) {
      const u = sa + 0.35 + k * (sb - sa - 0.7) / 5;
      x.fillStyle = ["#8a4b22", "#c0392b", "#f4e2b0", "#2f6a46"][(k + j) % 4];
      x.beginPath();
      x.moveTo(P(u), Q(1.62));
      x.bezierCurveTo(P(u - 0.16), Q(1.8), P(u - 0.06), Q(1.92), P(u), Q(1.82));
      x.bezierCurveTo(P(u + 0.06), Q(1.92), P(u + 0.16), Q(1.8), P(u), Q(1.62));
      x.fill();
      x.fillStyle = "#5a2e18";
      x.fillRect(P(u - 0.07), Q(1.28), L(0.14), L(0.16));
    }
    x.fillStyle = ton2(mische(farbe(holz), [0, 0, 0], 0.35), n * 0.6);
    x.fillRect(P(sa - 0.05), Q(1.08), L(sb - sa + 0.1), L(0.1));
    x.fillStyle = ton2(holz, n * 0.5);
    x.fillRect(P(sa), Q(0.98), L(sb - sa), L(0.98));
    x.strokeStyle = "rgba(0,0,0,0.25)";
    x.lineWidth = L(0.02);
    x.beginPath();
    for (let u = sa + 0.25; u < sb; u += 0.25) {
      x.moveTo(P(u), Q(0.96));
      x.lineTo(P(u), Q(0.02));
    }
    x.stroke();
    // Das Dach des Stands mit Schnee, das Namensschild.
    x.fillStyle = ton2("#3a2418", n * 0.6);
    x.beginPath();
    x.moveTo(P(sa - 0.2), Q(2.3));
    x.lineTo(P(MARKT_P / 2), Q(2.85));
    x.lineTo(P(sb + 0.2), Q(2.3));
    x.closePath();
    x.fill();
    x.fillStyle = schneeFarbe(n * 0.6);
    x.beginPath();
    x.moveTo(P(sa - 0.2), Q(2.36));
    x.lineTo(P(MARKT_P / 2), Q(2.9));
    x.lineTo(P(sb + 0.2), Q(2.36));
    x.lineTo(P(sb), Q(2.38));
    x.lineTo(P(MARKT_P / 2), Q(2.8));
    x.lineTo(P(sa), Q(2.38));
    x.closePath();
    x.fill();
    x.fillStyle = "#f3e3c0";
    x.fillRect(P(MARKT_P / 2 - 0.62), Q(2.32), L(1.24), L(0.24));
    x.fillStyle = "#5a2e18";
    x.font = `700 ${Math.max(6, Math.round(L(0.17)))}px Georgia, serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(name, P(MARKT_P / 2), Q(2.2));
    // Der Himmel aus Lichterketten: von y0 bis hinauf, dicht.
    x.strokeStyle = "rgba(40,30,24,0.9)";
    x.lineWidth = Math.max(1, L(0.012));
    const birne = (u, y, k) => {
      const gr = x.createRadialGradient(P(u), Q(y), 0, P(u), Q(y), L(0.09));
      gr.addColorStop(0, "rgba(255,244,200,0.95)");
      gr.addColorStop(0.35, "rgba(255,214,140,0.55)");
      gr.addColorStop(1, "rgba(255,200,120,0)");
      x.fillStyle = gr;
      x.fillRect(P(u) - L(0.09), Q(y) - L(0.09), L(0.18), L(0.18));
      x.fillStyle = k % 7 === 3 ? "#ffd0a0" : "#fff8e0";
      x.beginPath();
      x.arc(P(u), Q(y), L(0.025), 0, TAU);
      x.fill();
    };
    for (let y = y0 + 0.45, k = 0; y < ro - 0.15; y += 0.3, k += 1) {
      x.beginPath();
      for (let i = 0; i <= 12; i += 1) {
        const u = MARKT_P * i / 12;
        const yy = y - 0.1 * 4 * (i / 12) * (1 - i / 12);
        if (i) x.lineTo(P(u), Q(yy)); else x.moveTo(P(u), Q(yy));
      }
      x.stroke();
      for (let u = 0.09 + (k % 2) * 0.09; u < MARKT_P; u += 0.18) {
        const t = u / MARKT_P;
        birne(u, y - 0.1 * 4 * t * (1 - t) - 0.02, Math.round(u * 50) + k);
      }
    }
    for (let u = 0.25; u < MARKT_P; u += 0.5) {
      x.beginPath();
      x.moveTo(P(u), Q(ro - 0.1));
      x.lineTo(P(u), Q(y0 + 0.3));
      x.stroke();
      for (let y = y0 + 0.4; y < ro - 0.2; y += 0.32) birne(u, y, Math.round(y * 10));
    }
    // Unten die dicke Girlande – ihre Unterkante ist die Grenze.
    x.fillStyle = ton2("#22452a", n * 0.5);
    x.fillRect(0, Q(y0 + 0.28), L(MARKT_P) + 1, L(0.33));
    x.strokeStyle = ton2("#2f5a36", n * 0.5);
    x.lineWidth = L(0.03);
    x.beginPath();
    for (let u = 0; u < MARKT_P; u += 0.06) {
      x.moveTo(P(u), Q(y0 + 0.27));
      x.lineTo(P(u + 0.05), Q(y0 - 0.03));
    }
    x.stroke();
    for (let u = 0.1; u < MARKT_P; u += 0.2) birne(u, y0 + 0.12 + (Math.round(u * 10) % 2) * 0.08, Math.round(u * 10));
    x.fillStyle = "#c0392b";
    for (const u of [0.2, MARKT_P / 2, MARKT_P - 0.2]) {
      x.beginPath();
      x.moveTo(P(u), Q(y0 + 0.15));
      x.lineTo(P(u - 0.12), Q(y0 + 0.23));
      x.lineTo(P(u - 0.12), Q(y0 + 0.07));
      x.closePath();
      x.moveTo(P(u), Q(y0 + 0.15));
      x.lineTo(P(u + 0.12), Q(y0 + 0.23));
      x.lineTo(P(u + 0.12), Q(y0 + 0.07));
      x.closePath();
      x.fill();
    }
    x.fillStyle = schneeFarbe(n * 0.5);
    haube(x, 0, L(MARKT_P) + 1, Q(y0 + 0.28) + L(0.02), L(0.06));
    // Der Balken ganz oben.
    x.fillStyle = ton2("#3a2418", n * 0.6);
    x.fillRect(0, Q(ro - 0.02), L(MARKT_P) + 1, L(0.12));
    void r;
    return { c, ro };
  }

  function zeichneMarkt() {
    const S = state.S;
    const rechts = cam + view.breitM;
    for (const A of S.W.ab) {
      if (!A.markt) continue;
      if (!A.markt.hind) A.markt.hind = S.W.hind.find((h) => h.art === "baldachin" && h.s === A.s);
      const { c0, c1 } = A.markt;
      if (c1 < cam || c0 > rechts) continue;
      for (let j = 0; c0 + j * MARKT_P < c1; j += 1) {
        const u = c0 + j * MARKT_P;
        if (u + MARKT_P < cam || u > rechts) continue;
        const k = `${A.s}|${j % 5}`;
        let b = cache.markt.get(k);
        if (!b) { b = marktBild(A, j % 5); cache.markt.set(k, b); }
        const breit = Math.min(MARKT_P, c1 - u) * view.m;
        if (breit < 1) continue;
        g.drawImage(b.c, 0, 0, Math.min(b.c.width, breit), b.c.height, Math.round(X(u)), Math.round(Y(b.ro)), Math.min(b.c.width, breit), b.c.height);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Die Laternen
  // ---------------------------------------------------------------------------
  // Jede Laterne als Bild um den Docht (ox, oy: wo er im Bild liegt).
  function lampeBild(art, an) {
    const m = view.m;
    const breit = art === "wand" ? 1.0 : 0.8, hoch = art === "stern" ? 0.9 : 1.0;
    const c = leinwand(breit * m, hoch * m);
    const x = c.getContext("2d");
    const ox = art === "wand" ? 0.62 * m : 0.4 * m, oy = (art === "stern" ? 0.45 : 0.55) * m;
    const P = (u) => ox + u * m;
    const Q = (v) => oy - v * m;
    const L = (v) => v * m;
    x.lineJoin = "round";
    x.lineCap = "round";
    const eisen = "#1c2028";
    const gold = an ? "#f2c862" : "#8a7448";
    if (art === "stern") {
      const rr = 0.3;
      if (an) {
        const gr = x.createRadialGradient(P(0), Q(0), 0, P(0), Q(0), L(0.44));
        gr.addColorStop(0, "rgba(255,250,220,0.9)");
        gr.addColorStop(1, "rgba(255,220,140,0)");
        x.fillStyle = gr;
        x.fillRect(P(-0.44), Q(0.44), L(0.88), L(0.88));
      }
      x.fillStyle = an ? "#fff3b0" : "#b89a52";
      x.strokeStyle = an ? "#ffffff" : "#e0c88a";
      x.lineWidth = L(0.02);
      x.beginPath();
      for (let j = 0; j < 10; j += 1) {
        const a = (j / 10) * TAU - Math.PI / 2, rad = j % 2 ? rr * 0.42 : rr;
        x.lineTo(P(0) + Math.cos(a) * L(rad), Q(0) + Math.sin(a) * L(rad));
      }
      x.closePath();
      x.fill();
      x.stroke();
      return { c, ox, oy };
    }
    if (art === "markt") {
      // Eine Papierlaterne.
      const gr = x.createRadialGradient(P(-0.04), Q(0.04), L(0.02), P(0), Q(0), L(0.17));
      gr.addColorStop(0, an ? "#fff0b0" : "#9a4a3a");
      gr.addColorStop(1, an ? "#e0502a" : "#5a2620");
      x.fillStyle = gr;
      x.beginPath();
      x.ellipse(P(0), Q(0), L(0.16), L(0.14), 0, 0, TAU);
      x.fill();
      x.strokeStyle = an ? "rgba(160,50,20,0.6)" : "rgba(30,10,8,0.6)";
      x.lineWidth = L(0.012);
      x.beginPath();
      for (const v of [-0.08, 0, 0.08]) {
        x.moveTo(P(-0.15), Q(v * 0.9));
        x.quadraticCurveTo(P(0), Q(v * 1.6), P(0.15), Q(v * 0.9));
      }
      x.stroke();
      x.fillStyle = eisen;
      x.fillRect(P(-0.07), Q(0.17), L(0.14), L(0.04));
      x.fillRect(P(-0.06), Q(-0.13), L(0.12), L(0.04));
      if (!an) {
        x.fillStyle = "#f4ead0";
        x.beginPath();
        x.arc(P(0), Q(0), L(0.025), 0, TAU);
        x.fill();
      }
      return { c, ox, oy };
    }
    // Die klassische Laterne: Dach, Glas, Fuss – der Docht in der Mitte.
    if (art === "wand") {
      x.strokeStyle = eisen;
      x.lineWidth = L(0.035);
      x.beginPath();
      x.moveTo(P(0), Q(0.3));
      x.bezierCurveTo(P(0), Q(0.42), P(-0.2), Q(0.42), P(-0.42), Q(0.36));
      x.moveTo(P(-0.42), Q(0.24));
      x.lineTo(P(-0.42), Q(0.46));
      x.moveTo(P(-0.15), Q(0.39));
      x.quadraticCurveTo(P(-0.3), Q(0.26), P(-0.4), Q(0.29));
      x.stroke();
      x.fillStyle = eisen;
      x.fillRect(P(-0.48), Q(0.47), L(0.08), L(0.26));
    }
    const gb = 0.16, gu = 0.12, gt = 0.17, gf = -0.17;
    // Glas.
    x.beginPath();
    x.moveTo(P(-gb), Q(gt));
    x.lineTo(P(gb), Q(gt));
    x.lineTo(P(gu), Q(gf));
    x.lineTo(P(-gu), Q(gf));
    x.closePath();
    if (an) {
      const gr = x.createRadialGradient(P(0), Q(0), L(0.02), P(0), Q(0), L(0.22));
      gr.addColorStop(0, "#fffbe0");
      gr.addColorStop(0.5, "#ffd27a");
      gr.addColorStop(1, "#e99a3c");
      x.fillStyle = gr;
    } else x.fillStyle = "rgba(28,36,58,0.92)";
    x.fill();
    if (!an) {
      x.fillStyle = "rgba(190,205,240,0.22)";
      x.beginPath();
      x.moveTo(P(-gb + 0.03), Q(gt - 0.02));
      x.lineTo(P(-gb + 0.09), Q(gt - 0.02));
      x.lineTo(P(-gu + 0.06), Q(gf + 0.02));
      x.lineTo(P(-gu + 0.02), Q(gf + 0.02));
      x.closePath();
      x.fill();
    }
    x.strokeStyle = eisen;
    x.lineWidth = L(0.025);
    x.stroke();
    x.beginPath();
    x.moveTo(P(0), Q(gt));
    x.lineTo(P(0), Q(gf));
    x.stroke();
    // Der Docht – oder die Flamme.
    if (an) {
      x.fillStyle = "#fffef0";
      x.beginPath();
      x.ellipse(P(0), Q(0.01), L(0.03), L(0.055), 0, 0, TAU);
      x.fill();
    } else {
      x.fillStyle = "#f4ead0";
      x.beginPath();
      x.arc(P(0), Q(0), L(0.028), 0, TAU);
      x.fill();
      x.fillStyle = "#3a3026";
      x.fillRect(P(-0.012), Q(-0.02), L(0.024), L(0.06));
    }
    // Dach und Fuss.
    x.fillStyle = eisen;
    x.beginPath();
    x.moveTo(P(-gb - 0.05), Q(gt));
    x.lineTo(P(gb + 0.05), Q(gt));
    x.lineTo(P(0.04), Q(gt + 0.12));
    x.lineTo(P(-0.04), Q(gt + 0.12));
    x.closePath();
    x.fill();
    x.beginPath();
    x.arc(P(0), Q(gt + 0.15), L(0.035), 0, TAU);
    x.fill();
    x.fillRect(P(-gu - 0.03), Q(gf), L(2 * gu + 0.06), L(0.05));
    x.fillStyle = gold;
    x.fillRect(P(-gb - 0.05), Q(gt + 0.01), L(2 * gb + 0.1), L(0.025));
    // Schnee auf dem Dach.
    x.fillStyle = "#eef3fb";
    haube(x, P(-gb - 0.04), P(gb + 0.04), Q(gt + 0.03), L(0.05));
    return { c, ox, oy };
  }

  // Der Schein einer brennenden Laterne – klein gerechnet, gross gestellt.
  function glowBild(art) {
    const k = cache.glow.get(art);
    if (k) return k;
    const s = 128;
    const c = leinwand(s, s);
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    if (art === "stern") {
      gr.addColorStop(0, "rgba(255,246,210,0.9)");
      gr.addColorStop(0.12, "rgba(255,226,150,0.45)");
      gr.addColorStop(0.45, "rgba(255,190,110,0.12)");
      gr.addColorStop(1, "rgba(255,170,90,0)");
    } else if (art === "flamme") {
      gr.addColorStop(0, "rgba(255,230,160,0.7)");
      gr.addColorStop(0.3, "rgba(255,180,90,0.2)");
      gr.addColorStop(1, "rgba(255,150,70,0)");
    } else if (art === "pfuetze") {
      gr.addColorStop(0, "rgba(255,218,156,0.55)");
      gr.addColorStop(0.5, "rgba(255,190,120,0.18)");
      gr.addColorStop(1, "rgba(255,170,100,0)");
    } else {
      gr.addColorStop(0, "rgba(255,236,180,0.9)");
      gr.addColorStop(0.08, "rgba(255,214,140,0.6)");
      gr.addColorStop(0.3, "rgba(255,184,104,0.3)");
      gr.addColorStop(0.6, "rgba(244,156,84,0.12)");
      gr.addColorStop(0.85, "rgba(240,140,70,0.03)");
      gr.addColorStop(1, "rgba(240,140,70,0)");
    }
    x.fillStyle = gr;
    x.fillRect(0, 0, s, s);
    cache.glow.set(art, c);
    return c;
  }

  function lampeHolen(art, an) {
    const k = `${art}|${an ? 1 : 0}`;
    let b = cache.lampe.get(k);
    if (!b) { b = lampeBild(art, an); cache.lampe.set(k, b); }
    return b;
  }

  // Wie hoch die Hauswand an der Stelle x reicht (mit dem Giebel).
  function wandBei(x) {
    const L = haus.liste;
    let lo = 0, hi = L.length - 1;
    if (hi < 0) return 0;
    while (hi - lo > 1) {
      const mi = (lo + hi) >> 1;
      if (L[mi].x0 <= x) lo = mi; else hi = mi;
    }
    const h = L[x >= L[hi].x0 ? hi : lo];
    if (!h || h.gasse) return 1.1;
    const traufe = EG + OG * (h.stock - 1);
    const u = x - h.x0;
    return h.giebel ? traufe + Math.max(0, Math.min(u, h.w - u)) : traufe;
  }
  // Eine Wandlaterne braucht eine Wand: Wo das Haus dahinter zu niedrig
  // ist, steht sie auf einem Pfosten oder hängt am Draht – fürs Auge.
  function halterArt(l) {
    if (l.art !== "wand" || wandBei(l.x) >= l.y + 0.6) return l.art;
    return l.y <= 3.4 ? "pfosten" : "haenge";
  }

  // Die Halter: Pfosten, Draht, Ketten – je nach Höhe anders lang.
  function zeichneHalter(l, art = l.art) {
    const m = view.m;
    const x = X(l.x);
    g.strokeStyle = "#1a1e26";
    g.fillStyle = "#1a1e26";
    g.lineCap = "round";
    if (art === "pfosten") {
      const yb = Y(l.y - 0.2);
      g.fillRect(x - 0.035 * m, yb, 0.07 * m, Y(0.3) - yb);
      g.fillRect(x - 0.1 * m, Y(0.32), 0.2 * m, 0.32 * m);
      g.fillRect(x - 0.075 * m, Y(0.85), 0.15 * m, 0.08 * m);
      g.fillRect(x - 0.06 * m, Y(l.y - 0.17), 0.12 * m, 0.06 * m);
      g.fillStyle = "rgba(230,238,252,0.75)";
      g.fillRect(x - 0.11 * m, Y(0.34), 0.22 * m, 0.04 * m);
    } else if (art === "haenge") {
      const dy = 5.75 - l.y;
      g.lineWidth = Math.max(1, 0.018 * m);
      g.beginPath();
      g.moveTo(X(l.x - 3.2), Y(5.95));
      g.quadraticCurveTo(x, Y(5.55), X(l.x + 3.2), Y(5.95));
      g.stroke();
      g.lineWidth = Math.max(1, 0.025 * m);
      g.beginPath();
      g.moveTo(x, Y(5.74));
      g.lineTo(x, Y(l.y + 0.3));
      g.stroke();
      void dy;
    } else if (l.art === "markt" || l.art === "bogen") {
      const A = kern.abschnittBei(state.S.W, l.x);
      let decke = l.y + 0.6;
      if (l.art === "markt" && A?.markt?.hind) decke = A.markt.hind.y0 + 0.05;
      if (l.art === "bogen") {
        const t = state.S.W.hind.find((h) => h.art === "tor" && h.x0 <= l.x && h.x1 >= l.x);
        if (t) decke = t.y0;
      }
      g.lineWidth = Math.max(1, 0.02 * m);
      g.beginPath();
      g.moveTo(x, Y(decke));
      g.lineTo(x, Y(l.y + (l.art === "markt" ? 0.16 : 0.3)));
      g.stroke();
    }
  }

  function zeichneLampen(tx) {
    const S = state.S;
    const L = S.W.lampen;
    const links = cam - 1, rechts = cam + view.breitM + 1;
    let lo = 0, hi = L.length;
    while (lo < hi) {
      const mi = (lo + hi) >> 1;
      if (L[mi].x < links) lo = mi + 1; else hi = mi;
    }
    const m = view.m;
    for (let i = lo; i < L.length && L[i].x <= rechts; i += 1) {
      const l = L[i];
      const an = S.an.has(l.k);
      const art = halterArt(l);
      if (art !== "stern") zeichneHalter(l, art);
      const b = lampeHolen(art, an);
      g.drawImage(b.c, Math.round(X(l.x) - b.ox), Math.round(Y(l.y) - b.oy));
      // Wohin die Flamme muss: ein feiner Ring um den Docht, so gross,
      // wie nahe sie muss.
      if (!an && l.x > tx - 0.3) {
        const puls = 0.5 + 0.5 * Math.sin(state.zeit * 5 + l.k);
        g.strokeStyle = `rgba(255,236,190,${(0.28 + 0.2 * puls).toFixed(3)})`;
        g.lineWidth = Math.max(1, 0.022 * m);
        g.setLineDash([0.07 * m, 0.06 * m]);
        g.beginPath();
        g.arc(X(l.x), Y(l.y), l.r * m, 0, TAU);
        g.stroke();
        g.setLineDash([]);
      }
      // Eben angezündet: ein heller Blitz, der sich weitet.
      const seit = state.blitze.get(l.k);
      if (seit !== undefined && state.zeit - seit < 0.4) {
        const k = (state.zeit - seit) / 0.4;
        g.strokeStyle = `rgba(255,244,200,${(0.8 * (1 - k)).toFixed(3)})`;
        g.lineWidth = Math.max(1, 0.05 * m * (1 - k));
        g.beginPath();
        g.arc(X(l.x), Y(l.y), (0.15 + (l.art === "stern" ? 1.4 : 0.7) * k) * m, 0, TAU);
        g.stroke();
      }
    }
  }

  // Das Licht: Jede brennende Laterne legt einen warmen Schein über die
  // Gasse und eine Lichtpfütze auf den Schnee (addiert, klein gerechnet).
  function zeichneLicht() {
    const S = state.S;
    const L = S.W.lampen;
    const m = view.m;
    const links = cam - 5, rechts = cam + view.breitM + 5;
    let lo = 0, hi = L.length;
    while (lo < hi) {
      const mi = (lo + hi) >> 1;
      if (L[mi].x < links) lo = mi + 1; else hi = mi;
    }
    g.globalCompositeOperation = "lighter";
    const pf = glowBild("pfuetze");
    for (let i = lo; i < L.length && L[i].x <= rechts; i += 1) {
      const l = L[i];
      if (!S.an.has(l.k)) continue;
      const seit = state.blitze.get(l.k);
      const k = seit === undefined ? 1 : clamp((state.zeit - seit) / 0.35, 0, 1);
      if (k <= 0) continue;
      const flacker = 0.94 + 0.06 * Math.sin(state.zeit * 13 + l.k * 2.1);
      const R = (l.art === "stern" ? 4.6 : l.art === "markt" ? 1.5 : 4.0) * m;
      g.globalAlpha = k * flacker * (0.7 + 0.3 * nachtBei(l.x));
      g.drawImage(glowBild(l.art === "stern" ? "stern" : "lampe"), X(l.x) - R, Y(l.y) - R * 0.82, 2 * R, 1.64 * R);
      if (l.art !== "stern") {
        const w = (l.art === "markt" ? 1.4 : 2.4) * m;
        g.globalAlpha = k * (0.55 + 0.45 * clamp(1.3 - l.y / 5, 0, 1));
        g.drawImage(pf, X(l.x) - w, Y(0.05) - 0.18 * m, 2 * w, 0.36 * m);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------------------
  // Der Laternenanzünder auf seinem Velo
  // ---------------------------------------------------------------------------
  // x: wo das Velo ist; ty: die Höhe der Spitze; blass: ein Gegner (nur
  // Umriss in seiner Farbe).
  function zeichneVelo(x, ty, blass = null, gebrochen = null) {
    const m = view.m;
    const lw = (v) => Math.max(1, v * m);
    const P = (u) => X(x + u);
    const Q = (v) => Y(v);
    const tx = x + K.SPITZE;
    const rahmen = blass || "#2c4a3c";
    const eisen = blass || "#14171d";
    g.lineCap = "round";
    g.lineJoin = "round";
    const dreh = x / 0.33;
    const kurbel = x / 0.33 * 0.55;
    const bb = [x - 0.04, 0.3];
    const pedal = (a) => [bb[0] + Math.cos(a) * 0.17, bb[1] + Math.sin(a) * 0.17];
    const huefte = [x - 0.2, 1.0];
    // Das Knie: zwei gleich lange Knochen von der Hüfte zum Pedal, nach vorn geknickt.
    const knie = (f) => {
      const dx = f[0] - huefte[0], dy = f[1] - huefte[1];
      const dd = Math.hypot(dx, dy) || 1;
      const a = Math.min(0.9, dd) / 2;
      const hh = Math.sqrt(Math.max(0, 0.46 * 0.46 - a * a));
      const ux = dx / dd, uy = dy / dd;
      return [huefte[0] + ux * a - uy * hh, huefte[1] + uy * a + ux * hh];
    };
    const bein = (a, farbe) => {
      const f = pedal(a);
      const k = knie(f);
      g.strokeStyle = farbe;
      g.lineWidth = lw(0.085);
      g.beginPath();
      g.moveTo(P(huefte[0] - x), Q(huefte[1]));
      g.lineTo(P(k[0] - x), Q(k[1]));
      g.lineTo(P(f[0] - x), Q(f[1]));
      g.stroke();
      g.fillStyle = blass || "#1a1410";
      g.fillRect(P(f[0] - x) - lw(0.07), Q(f[1] + 0.03), lw(0.15), lw(0.06));
    };
    // Das hintere Bein, dunkler.
    bein(kurbel + Math.PI, blass || "#1d2433");
    // Die Räder.
    for (const wx of [-0.52, 0.5]) {
      const cx = P(wx), cy = Q(0.33);
      g.strokeStyle = eisen;
      g.lineWidth = lw(0.04);
      g.beginPath();
      g.arc(cx, cy, 0.31 * m, 0, TAU);
      g.stroke();
      if (!blass) {
        g.strokeStyle = "rgba(200,190,170,0.55)";
        g.lineWidth = lw(0.012);
        g.beginPath();
        g.arc(cx, cy, 0.27 * m, 0, TAU);
        g.stroke();
      }
      g.strokeStyle = blass || "rgba(190,190,190,0.5)";
      g.lineWidth = lw(0.008);
      g.beginPath();
      for (let j = 0; j < 8; j += 1) {
        const a = dreh + (j / 8) * Math.PI;
        g.moveTo(cx + Math.cos(a) * 0.28 * m, cy + Math.sin(a) * 0.28 * m);
        g.lineTo(cx - Math.cos(a) * 0.28 * m, cy - Math.sin(a) * 0.28 * m);
      }
      g.stroke();
      // Schnee spritzt am Hinterrad nicht – aber die Schutzbleche tragen welchen.
      g.strokeStyle = rahmen;
      g.lineWidth = lw(0.03);
      g.beginPath();
      g.arc(cx, cy, 0.36 * m, Math.PI * 1.05, Math.PI * 1.75);
      g.stroke();
    }
    // Der Rahmen.
    g.strokeStyle = rahmen;
    g.lineWidth = lw(0.04);
    g.beginPath();
    g.moveTo(P(-0.52), Q(0.33));
    g.lineTo(P(bb[0] - x), Q(bb[1]));
    g.lineTo(P(-0.24), Q(0.9));
    g.lineTo(P(-0.52), Q(0.33));
    g.moveTo(P(bb[0] - x), Q(bb[1]));
    g.lineTo(P(0.36), Q(0.78));
    g.moveTo(P(-0.24), Q(0.9));
    g.lineTo(P(0.38), Q(0.88));
    g.moveTo(P(0.4), Q(1.0));
    g.lineTo(P(0.5), Q(0.33));
    g.stroke();
    g.strokeStyle = eisen;
    g.lineWidth = lw(0.03);
    g.beginPath();
    g.moveTo(P(0.4), Q(1.0));
    g.quadraticCurveTo(P(0.3), Q(1.12), P(0.22), Q(1.06));
    g.stroke();
    // Der Korb vorn, mit Ersatzdochten.
    if (!blass) {
      g.fillStyle = "#7a5a34";
      g.fillRect(P(0.42), Q(1.02), 0.3 * m, 0.2 * m);
      g.strokeStyle = "rgba(40,24,12,0.6)";
      g.lineWidth = lw(0.01);
      g.beginPath();
      for (let u = 0.46; u < 0.72; u += 0.06) {
        g.moveTo(P(u), Q(1.02));
        g.lineTo(P(u), Q(0.82));
      }
      g.stroke();
      g.fillStyle = "#eef3fb";
      g.fillRect(P(0.42), Q(1.04), 0.3 * m, 0.03 * m);
    }
    // Der Sattel.
    g.fillStyle = eisen;
    g.fillRect(P(-0.33), Q(0.95), 0.2 * m, 0.05 * m);
    // Der Mantel, der Körper.
    const wind = Math.sin(state.zeit * 9) * 0.03;
    g.fillStyle = blass || "#33425e";
    g.beginPath();
    g.moveTo(P(-0.16), Q(1.52));
    g.lineTo(P(0.07), Q(1.5));
    g.lineTo(P(0.05), Q(1.05));
    g.lineTo(P(-0.02), Q(0.8));
    g.lineTo(P(-0.46 + wind), Q(0.78 + wind));
    g.lineTo(P(-0.34), Q(1.18));
    g.closePath();
    g.fill();
    if (!blass) {
      g.fillStyle = "#d8b048";
      for (const v of [1.35, 1.22, 1.09]) {
        g.beginPath();
        g.arc(P(0.04), Q(v), lw(0.016), 0, TAU);
        g.fill();
      }
      g.strokeStyle = "rgba(255,190,110,0.35)";
      g.lineWidth = lw(0.025);
      g.beginPath();
      g.moveTo(P(0.07), Q(1.5));
      g.lineTo(P(0.05), Q(1.05));
      g.stroke();
    }
    // Das vordere Bein.
    bein(kurbel, blass || "#2a3346");
    // Der Kopf: Mütze mit Schirm, weisser Bart, roter Schal.
    const kx = P(0.01), ky = Q(1.69);
    g.fillStyle = blass || "#e8b48f";
    g.beginPath();
    g.arc(kx, ky, 0.105 * m, 0, TAU);
    g.fill();
    if (!blass) {
      g.fillStyle = "#f2eee6";
      g.beginPath();
      g.moveTo(P(-0.03), Q(1.66));
      g.quadraticCurveTo(P(0.02), Q(1.5), P(0.12), Q(1.62));
      g.lineTo(P(0.1), Q(1.68));
      g.closePath();
      g.fill();
      g.fillStyle = "#1a1410";
      g.fillRect(P(0.06), Q(1.72), lw(0.022), lw(0.022));
    }
    g.fillStyle = blass || "#1f2a3d";
    g.beginPath();
    g.moveTo(P(-0.11), Q(1.74));
    g.quadraticCurveTo(P(-0.1), Q(1.86), P(0.02), Q(1.86));
    g.quadraticCurveTo(P(0.11), Q(1.85), P(0.11), Q(1.75));
    g.closePath();
    g.fill();
    g.fillRect(P(0.02), Q(1.76), 0.15 * m, 0.03 * m);
    g.fillStyle = blass || "#c0392b";
    g.fillRect(P(-0.09), Q(1.56), 0.18 * m, 0.06 * m);
    const sx = P(-0.09), sy = Q(1.54);
    const wehen = Math.sin(state.zeit * 11) * 0.04;
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(P(-0.3), Q(1.5 + wehen));
    g.lineTo(P(-0.28), Q(1.44 + wehen));
    g.lineTo(sx, sy + 0.05 * m);
    g.closePath();
    g.fill();
    // Die Stange: von der Spitze durch die Hand, das Ende hinter ihm.
    const hx = x + K.HAND_X, hy = K.HAND_Y;
    const dx = hx - tx, dy = hy - ty;
    const d = Math.hypot(dx, dy) || 1;
    const ex = tx + dx / d * STANGE, ey = ty + dy / d * STANGE;
    const bx = gebrochen ? gebrochen.bx : tx, by = gebrochen ? gebrochen.by : ty;
    g.strokeStyle = blass || "#4a2e18";
    g.lineWidth = lw(0.05);
    g.beginPath();
    g.moveTo(X(ex), Y(ey));
    g.lineTo(X(bx), Y(by));
    g.stroke();
    if (!blass) {
      g.strokeStyle = "#9a6a3a";
      g.lineWidth = lw(0.018);
      g.beginPath();
      g.moveTo(X(ex), Y(ey) - lw(0.01));
      g.lineTo(X(bx), Y(by) - lw(0.01));
      g.stroke();
    }
    if (!gebrochen) {
      // Die Messingspitze mit dem Dochthalter.
      g.strokeStyle = blass || "#d4a447";
      g.lineWidth = lw(0.05);
      g.beginPath();
      g.moveTo(X(tx + dx / d * 0.14), Y(ty + dy / d * 0.14));
      g.lineTo(X(tx), Y(ty));
      g.stroke();
    }
    // Die Arme: die vordere Hand an der Hand-Stelle, die hintere weiter hinten.
    const schulter = [x - 0.02, 1.46];
    const hand2 = [hx + dx / d * 0.42, hy + dy / d * 0.42];
    g.strokeStyle = blass || "#2a3650";
    g.lineWidth = lw(0.075);
    for (const [ax, ay] of [[hx, hy], hand2]) {
      const mx = (schulter[0] + ax) / 2 + 0.02, my = Math.min(schulter[1], ay) - 0.12;
      g.beginPath();
      g.moveTo(P(schulter[0] - x), Q(schulter[1]));
      g.quadraticCurveTo(P(mx - x), Q(my), P(ax - x), Q(ay));
      g.stroke();
      g.fillStyle = blass || "#5a3a24";
      g.beginPath();
      g.arc(P(ax - x), Q(ay), lw(0.045), 0, TAU);
      g.fill();
    }
  }

  // Die Flamme an der Spitze: sie flackert und neigt sich im Fahrtwind und
  // in den Böen.
  function zeichneFlamme(tx, ty, v, boe) {
    const m = view.m;
    const fl = 0.85 + 0.15 * Math.sin(state.zeit * 31) + 0.08 * Math.sin(state.zeit * 17.3);
    const neig = -clamp(v / 12, 0, 1) * 0.6 - boe * 1.4;
    const hoch = 0.17 * fl, breit = 0.055;
    const cx = X(tx), cy = Y(ty + 0.03);
    g.globalCompositeOperation = "lighter";
    const gl = glowBild("flamme");
    const R = 0.75 * m;
    g.globalAlpha = 0.8;
    g.drawImage(gl, cx - R, cy - R, 2 * R, 2 * R);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const spitzeX = cx + neig * hoch * m, spitzeY = cy - hoch * m * (1 - Math.abs(neig) * 0.3);
    const gr = g.createLinearGradient(cx, cy, spitzeX, spitzeY);
    gr.addColorStop(0, "#fff8d8");
    gr.addColorStop(0.45, "#ffc24a");
    gr.addColorStop(1, "rgba(240,96,30,0.9)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx - breit * m, cy);
    g.quadraticCurveTo(cx - breit * m, cy - hoch * 0.5 * m, spitzeX, spitzeY);
    g.quadraticCurveTo(cx + breit * m, cy - hoch * 0.5 * m, cx + breit * m, cy);
    g.arc(cx, cy, breit * m, 0, Math.PI);
    g.fill();
  }

  function zeichneTeile() {
    const m = view.m;
    for (const t of state.teile) {
      const k = t.leben / t.max;
      if (t.art === "funke") {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = clamp(k * 1.2, 0, 1);
        g.fillStyle = t.farbe;
        const r = Math.max(1, t.r * m);
        g.fillRect(X(t.x) - r / 2, Y(t.y) - r / 2, r, r);
        g.globalCompositeOperation = "source-over";
      } else if (t.art === "rauch") {
        g.globalAlpha = clamp(k * 0.5, 0, 1);
        g.fillStyle = t.farbe;
        g.beginPath();
        g.arc(X(t.x), Y(t.y), t.r * m, 0, TAU);
        g.fill();
      } else {
        g.globalAlpha = clamp(k * 2, 0, 1);
        g.fillStyle = t.farbe;
        g.save();
        g.translate(X(t.x), Y(t.y));
        g.rotate(t.w);
        g.fillRect(-t.r * m * 1.5, -t.r * m * 0.4, t.r * m * 3, t.r * m * 0.8);
        g.restore();
      }
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Schnee und Föhn
  // ---------------------------------------------------------------------------
  // Flocken in Metern über der Gasse, x vom linken Rand; z: wie nah (Grösse,
  // Tempo – die nahen ziehen schneller vorbei).
  const flocken = [];
  function schneeTakt(dt) {
    if (!view.breitM) return;
    const soll = ruhig() ? 30 : view.hoch ? 80 : 120;
    while (flocken.length < soll) {
      flocken.push({ x: Math.random() * view.breitM, y: view.unten + Math.random() * (view.oben - view.unten), z: 0.5 + Math.random() * 0.8, ph: Math.random() * TAU });
    }
    flocken.length = Math.min(flocken.length, soll);
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && S;
    const v = laeuft ? S.v : 0;
    for (const f of flocken) {
      const wx = cam + f.x;
      const boe = S ? -kern.wind(S.W, wx) : 0;
      f.ph += dt * 1.6;
      f.x += (-v * f.z * 0.9 - boe * 16 * f.z + Math.sin(f.ph) * 0.25) * dt;
      f.y -= (0.55 + 0.5 * f.z + boe * 3) * dt;
      if (f.x < -0.3) { f.x += view.breitM + 0.6; f.y = view.unten + Math.random() * (view.oben - view.unten); }
      if (f.x > view.breitM + 0.3) f.x -= view.breitM + 0.6;
      if (f.y < view.unten - 0.2) { f.y = view.oben + 0.2; f.x = Math.random() * view.breitM; }
    }
  }

  function zeichneSchnee() {
    const m = view.m;
    g.fillStyle = "#f4f7ff";
    for (const f of flocken) {
      const s = Math.max(1, f.z * 0.035 * m * Math.min(1, 40 / view.mc));
      g.globalAlpha = 0.45 + 0.45 * (f.z - 0.5) / 0.8;
      g.fillRect(f.x * m - s / 2, Y(f.y) - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }

  // Die Böen sieht man kommen: Streifen im Schnee, die nach links fegen.
  function zeichneBoeen() {
    const S = state.S;
    const m = view.m;
    const rechts = cam + view.breitM;
    g.strokeStyle = "rgba(235,242,255,0.5)";
    g.lineWidth = Math.max(1, 0.02 * m);
    for (const b of S.W.boeen) {
      if (b.x1 < cam || b.x0 > rechts) continue;
      const len = b.x1 - b.x0;
      for (let j = 0; j < 9; j += 1) {
        const y = 0.6 + (j * 0.53) % 4.8;
        const u = b.x1 - ((state.zeit * (9 + j) + j * 1.37) % len);
        const t = (u - b.x0) / len;
        const k = 4 * t * (1 - t);
        if (k < 0.15) continue;
        g.globalAlpha = k * clamp(b.a * 1.6, 0, 1);
        g.beginPath();
        g.moveTo(X(u), Y(y));
        g.quadraticCurveTo(X(u + 0.4), Y(y + 0.08), X(u + 0.9 * k), Y(y - 0.1));
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  // Hochkant unter der Gasse: der Schnee im Vordergrund – dort liegt der Finger.
  function vorneBild(n) {
    const y0 = Y(-0.8);
    const c = leinwand(view.pw, view.ph - y0);
    const x = c.getContext("2d");
    const gr = x.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, rgba(mische([206, 216, 238], NACHT_C, 0.25 + 0.4 * n)));
    gr.addColorStop(0.08, rgba(mische([150, 164, 200], NACHT_C, 0.35 + 0.45 * n)));
    gr.addColorStop(1, rgba(mische([52, 62, 96], NACHT_C, 0.45 + 0.4 * n)));
    x.fillStyle = gr;
    x.fillRect(0, 0, c.width, c.height);
    const r = bildWuerfel(99);
    for (let i = 0; i < 60; i += 1) {
      x.fillStyle = `rgba(255,255,255,${(0.15 + 0.4 * r()).toFixed(3)})`;
      const s = Math.max(1, view.dpr * (r() < 0.2 ? 2 : 1));
      x.fillRect(r() * c.width, r() * c.height, s, s);
    }
    x.fillStyle = "rgba(255,255,255,0.12)";
    for (let i = 0; i < 6; i += 1) {
      x.beginPath();
      x.ellipse(r() * c.width, c.height * (0.15 + 0.7 * r()), view.m * (1 + r() * 2), view.m * (0.1 + r() * 0.15), 0, 0, TAU);
      x.fill();
    }
    return c;
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10, y = o.b / 100;
      g.globalAlpha = 0.38 * (o.blass ?? 1);
      zeichneVelo(x, y, o.farbe || "#d9c7ff");
      g.globalAlpha = 1;
    });
    const dpr = view.dpr, S = state.S;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const d = Math.round(o.a / 10 - S.x);
      return { ...o, sx: X(o.a / 10) / dpr, sy: Y(2.15) / dpr, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Die Ansage oben: was gleich neu kommt.
  function zeichneAnsage() {
    const A = state.ansage;
    if (!A || state.phase === "bereit") return;
    const t = state.zeit - A.t0;
    if (t > 3) { state.ansage = null; return; }
    const k = clamp(t / 0.25, 0, 1) * clamp((3 - t) / 0.5, 0, 1);
    const d = view.dpr;
    const gr = Math.round(clamp(view.cssW / 34, 13, 19) * d);
    g.font = `600 ${gr}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const w = g.measureText(A.text).width;
    const cx = view.pw / 2, cy = view.frei * d + gr * 1.6;
    g.globalAlpha = k;
    g.fillStyle = "rgba(14,18,36,0.62)";
    g.beginPath();
    g.roundRect(cx - w / 2 - gr * 0.8, cy - gr * 0.95, w + gr * 1.6, gr * 1.9, gr * 0.95);
    g.fill();
    g.fillStyle = "#ffe6b0";
    g.fillText(A.text, cx, cy + d);
    g.globalAlpha = 1;
  }

  // Für Neue am Handy: ein Pfeil hinauf und hinunter, wo der Finger liegt.
  function zeichneHilfe() {
    if (!state.neuling || !state.beruehrung || state.autopilot || state.phase === "zuschauen") return;
    const k = state.phase === "bereit" ? 1 : clamp(1 - (state.S.ms - 3000) / 1200, 0, 1);
    if (!(k > 0)) return;
    const d = view.dpr;
    const cx = view.pw * (view.hoch ? 0.5 : 0.82);
    const cy = view.hoch ? (Y(-0.8) + view.ph) / 2 : view.ph * 0.55;
    const s = 34 * d;
    const wipp = Math.sin(state.zeit * 3) * 0.35 * s;
    g.globalAlpha = 0.75 * k;
    g.strokeStyle = "#ffe6b0";
    g.fillStyle = "#ffe6b0";
    g.lineWidth = 3 * d;
    g.beginPath();
    g.moveTo(cx, cy - s + wipp);
    g.lineTo(cx, cy + s + wipp);
    g.stroke();
    for (const z of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy + z * (s + 10 * d) + wipp);
      g.lineTo(cx - 9 * d, cy + z * (s - 4 * d) + wipp);
      g.lineTo(cx + 9 * d, cy + z * (s - 4 * d) + wipp);
      g.closePath();
      g.fill();
    }
    g.beginPath();
    g.arc(cx, cy + wipp, 11 * d, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && state.vor;
    const a = laeuft ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const vx = laeuft ? lerp(state.vor.x, S.x, a) : S.x;
    const ty = laeuft ? lerp(state.vor.y, S.y, a) : S.y;
    const tx = vx + K.SPITZE;
    cam = vx - view.links;
    if (state.stoss > 0 && !ruhig()) cam += (Math.random() - 0.5) * state.stoss * 0.12;
    const n = nachtBei(vx + view.breitM * 0.4);
    const s = stufe(n);
    if (!cache.himmel || cache.himmelN !== s) { cache.himmel = himmelBild(s / 20); cache.himmelN = s; }
    g.drawImage(cache.himmel, 0, 0);
    zeichneFerne(n);
    zeichneHaeuser();
    zeichneMarkt();
    zeichneHindernisse();
    zeichneLampen(tx);
    zeichneLicht();
    zeichneGeister();
    const V = state.verlust;
    zeichneVelo(vx, ty, null, V);
    if (V) {
      // Das abgebrochene Stück fällt, die Flamme ist aus.
      const st = V.stueck;
      g.save();
      g.translate(X(st.x), Y(st.y));
      g.rotate(-st.w);
      g.fillStyle = "#4a2e18";
      g.fillRect(-st.l / 2 * view.m, -0.025 * view.m, st.l * view.m, 0.05 * view.m);
      g.fillStyle = "#d4a447";
      g.fillRect(st.l / 2 * view.m - 0.14 * view.m, -0.025 * view.m, 0.14 * view.m, 0.05 * view.m);
      g.restore();
    } else zeichneFlamme(tx, ty, laeuft ? S.v : 0, laeuft ? -kern.wind(S.W, tx) : 0);
    zeichneTeile();
    zeichneBoeen();
    zeichneSchnee();
    if (view.hoch) {
      if (!cache.vorne || cache.vorneN !== s) { cache.vorne = vorneBild(s / 20); cache.vorneN = s; }
      g.drawImage(cache.vorne, 0, Y(-0.8));
    }
    zeichneAnsage();
    zeichneHilfe();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Gasse: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Gasse, und das
  // Velo fährt Schritt für Schritt neu – mit genau den Höhen, auf die der
  // Finger die Spitze damals hielt.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    freigeben();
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
          state.zielT = c >> 3;
          state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c };
        }
        // Damals war hier Schluss (c, Bit 4).
        if (state.ziel.c & 4) { verlorenNach(S); break; }
      }
      merkeVor(S);
      kern.schritt(S, state.zielT);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  function verlorenNach(S) {
    if (state.endet) return;
    kern.brechen(S);
    bruch("aus", true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon jetzt:
  // Die erste Probe der Aufzeichnung ist seine Höhe zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    merkeVor(state.S);
    fingerLesen();
    gegner?.los();
    kulisseAn();
    ton("laternenanzuender.los", { laut: 0.5 }, 0);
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
    state.S.y = START_Y;
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    halteY = START_Y;
    state.zielT = promille(START_Y);
    state.ziel = { a: 0, b: Math.round(START_Y * 100), c: state.zielT * 8 };
    state.vor = null;
    state.teile = [];
    state.blitze = new Map();
    state.verlust = null;
    state.stoss = 0;
    state.ansage = null;
    state.angesagt = new Set();
    state.boeSeit = -9;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false;
    tasten.hoch = false;
    tasten.runter = false;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt lta-prompt", "");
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
      ? "Finger hinlegen und hinauf- oder hinunterziehen: Die Flamme folgt. Zünde jede Laterne an – und stoss nirgends an."
      : "Maus hinauf und hinunter: Die Flamme folgt (Klick startet; oder Pfeile ↑ ↓). Zünde jede Laterne an – und stoss nirgends an.";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    // Hochkant steht er im Schnee unter der Gasse.
    const oben = view.hoch ? `${Math.round(view.boden / view.dpr + 0.95 * view.mc)}px` : "";
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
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
    schild: "Am Wirtshausschild hängen geblieben",
    balkon: "An der Laube angestossen",
    erker: "Am Erker angestossen",
    leine: "In der Wäsche verfangen",
    girlande: "In der Girlande verfangen",
    fahne: "In der Fahne verfangen",
    ast: "In den Tannenästen hängen geblieben",
    brunnen: "Am Brunnen angestossen",
    schneemann: "Den Schneemann gestreift",
    tanne: "In der Tanne hängen geblieben",
    baum: "Am Christbaum hängen geblieben",
    tor: "Am Stadttor angestossen",
    baldachin: "In den Lichterketten verfangen",
    aus: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    freigeben();
    zeiger.da = false;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam – nur wenn ein Stern dabei war
    // (sonst wäre die Rechnung dieselbe Zahl noch einmal). Darunter, woran
    // die Fahrt endete, wie weit sie ging und wie viele Laternen dunkel blieben.
    const S = state.S;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: S.sterne > 0 ? [
        { was: `${S.lampen} ${S.lampen === 1 ? "Laterne" : "Laternen"}`, punkte: S.lampen },
        { was: `${S.sterne} ${S.sterne === 1 ? "Stern" : "Sterne"}`, mal: `× ${K.STERN}`, punkte: K.STERN * S.sterne },
      ] : null,
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${Math.round(kern.spitzeX(S))} m`,
        S.dunkel ? `${S.dunkel} ${S.dunkel === 1 ? "Laterne" : "Laternen"} dunkel geblieben` : "alle Laternen brennen",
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
    title: "Laternenanzünder",
    area: "geschwindigkeit",
    accent: "#F4B860",
    accentDark: "#a8692a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "lampLighter", fassung: "a1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "lampLighter", host, art: "tempo", fassung: "a1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Der Finger ist relativ: Wo er aufsetzt, hält er die Spitze, wo sie ist;
  // was er zieht, zieht sie mit – FINGER_PX CSS-Pixel je Meter, mindestens
  // so fein wie die Gasse selbst. Am Anschlag setzt er neu an: Wer zurück
  // zieht, bewegt die Spitze sofort.
  const FINGER_MIN = 40, FINGER_MAX = 80;
  const fingerPx = () => clamp(view.mc, FINGER_MIN, FINGER_MAX);
  function fingerZiehen(clientY) {
    const roh = zeiger.halte0 - (clientY - zeiger.y0) / fingerPx();
    halteY = clamp(roh, K.TIP_MIN, K.TIP_MAX);
    if (halteY !== roh) { zeiger.y0 = clientY; zeiger.halte0 = halteY; }
  }
  // Die Maus, frei: Die Spitze steht auf der Höhe des Zeigers.
  function mausZeigen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const cssY = event.clientY - r.top;
    halteY = clamp((view.boden / view.dpr - cssY) / view.mc, K.TIP_MIN, K.TIP_MAX);
  }

  // Am Rechner fängt die Bühne die Maus ein (Pointer Lock), sobald in der
  // Runde geklickt wird: Der Zeiger verschwindet und kann nicht aus dem
  // Fenster wandern. Eingefangen zählt nur, wie weit die Maus sich bewegt
  // (movementY), auf derselben Skala wie der Zeiger vorher; Escape gibt ihn
  // frei, nach der Runde kommt er von selbst.
  const fang = { an: false, skala: 1, cy: null, sc: 0, sm: 0, seit: 0 };
  const skalaNeu = () => { fang.cy = null; fang.sc = 0; fang.sm = 0; };
  function fangen() {
    if (fang.an || typeof host.requestPointerLock !== "function") return;
    try {
      host.requestPointerLock()?.catch?.(() => {});
    } catch {}
  }
  function freigeben() {
    if (document.pointerLockElement === host) {
      try { document.exitPointerLock?.(); } catch {}
    }
  }
  document.addEventListener("pointerlockchange", () => {
    fang.an = document.pointerLockElement === host;
    fang.seit = performance.now();
    skalaNeu();
  });
  function mausSchieben(event) {
    const dy = (Number(event.movementY) || 0) * fang.skala;
    if (!dy) return;
    // Gleich nach dem Einfangen und als Satz über die halbe Höhe in einem
    // Bild ist es keine Hand, sondern ein Aussetzer.
    if (performance.now() - fang.seit < 100 || Math.abs(dy) > Math.max(120, 2 * view.mc)) return;
    halteY = clamp(halteY - dy / view.mc, K.TIP_MIN, K.TIP_MAX);
  }
  function skalaMessen(event) {
    if (document.pointerLockElement) { skalaNeu(); return; }
    const my = Number(event.movementY) || 0;
    if (fang.cy !== null && my) {
      fang.sc += event.clientY - fang.cy;
      fang.sm += my;
      if (Math.abs(fang.sm) >= 40) {
        const k = fang.sc / fang.sm;
        if (k > 0.25 && k < 4) fang.skala = Math.abs(k - 1) < 0.04 ? 1 : k;
        fang.sc = 0;
        fang.sm = 0;
      }
    }
    fang.cy = event.clientY;
  }

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeiger.art = event.pointerType || "touch";
    if (event.pointerType === "mouse") {
      if (!fang.an) mausZeigen(event);
    } else {
      // Der Finger setzt an, wo er will – die Spitze bleibt, wo sie ist.
      zeiger.y0 = event.clientY;
      zeiger.halte0 = halteY;
    }
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (event.pointerType === "mouse" && state.phase === "spiel") fangen();
  });
  host.addEventListener("pointermove", (event) => {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType === "mouse") {
      if (fang.an) { mausSchieben(event); return; }
      skalaMessen(event);
      mausZeigen(event);
      return;
    }
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    fingerZiehen(event.clientY);
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse" || fang.an) return;
    skalaNeu();
  });
  window.addEventListener("blur", () => { zeiger.da = false; tasten.hoch = false; tasten.runter = false; });

  const LOS = new Set([" ", "Enter"]);
  const HOCH = new Set(["ArrowUp", "w", "W"]);
  const RUNTER = new Set(["ArrowDown", "s", "S"]);
  document.addEventListener("keydown", (event) => {
    const k = event.key;
    if (!LOS.has(k) && !HOCH.has(k) && !RUNTER.has(k)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (HOCH.has(k)) tasten.hoch = true;
    else if (RUNTER.has(k)) tasten.runter = true;
    if (state.phase === "bereit" && !shell.live && !event.repeat) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const k = event.key;
    if (HOCH.has(k)) tasten.hoch = false;
    else if (RUNTER.has(k)) tasten.runter = false;
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); freigeben(); });

  // Die Gasse als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    while (Wt.ab.length < n + 1) kern.weltBis(Wt, Wt.px + 1);
    const z = (v) => Math.round(v * 100) / 100;
    return Wt.ab.slice(0, n + 1).map((A) => [
      A.s, A.typ, `${z(A.x0)}-${z(A.x1)}`,
      Wt.lampen.slice(A.l0, A.l1).map((l) => `${l.art[0]}${z(l.x)}/${z(l.y)}`).join(","),
      Wt.hind.filter((h) => h.s === A.s).map((h) => `${h.art}${z(h.x0)}-${z(h.x1)}/${z(h.y0)}-${z(h.y1)}`).join(","),
      Wt.boeen.filter((b) => b.x0 >= A.x0 && b.x0 < A.x1).map((b) => `B${z(b.x0)}-${z(b.x1)}`).join(","),
    ].filter((t) => t !== "").join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLaternenanzuender = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot,
    // Wo ein Punkt der Gasse gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Wo der Spieler die Spitze hält (m).
    halteY: () => halteY,
    // Der eingebaute Pilot spielt (true, oder { vor, verzug, fehler, saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
