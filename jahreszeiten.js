/*
 * jahreszeiten.js – Jahreszeiten.
 * ---------------------------------------------------------------------------
 * Eine Alpenlandschaft, zweimal: ein Sommertag wie auf einem alten Schweizer
 * Reiseplakat – Sonnenstrahlen, Blumen, Kühe – und dieselbe Gegend in einer
 * Winternacht mit Mond, Nordlicht und tiefem Schnee. Darunter ein Schnitt
 * durch den Boden: Erdschichten, Bauten, Wurzeln, Kristalle. Eine Hirtin mit
 * ihrem Gitzi im Räf rennt von selbst nach rechts, immer schneller.
 *
 * Ein Tipp wechselt Sommer und Winter – sonst gibt es keine Eingabe. Fürs
 * Spiel gilt der Wechsel sofort; im Bild läuft er in WELLE Sekunden als
 * kreisrunde Welle von der Hirtin aus über die Welt.
 *
 * Alles hat zwei Gesichter:
 *   Winter hilft   Seen und Bäche tragen als Eis, über Spalten liegt eine
 *                  Schneebrücke, die Kühe sind im Stall, die Heutriste ist
 *                  verfüttert, der Bär schläft.
 *   Sommer hilft   Wächten und Eisvorhänge sind geschmolzen, die Galerie ist
 *                  nicht voller Schnee, die Skischule ist zu Hause.
 * Und der Schnee trägt: Im Winter liegt der Boden einen Meter höher. Wächst
 * er unter ihr, hebt er sie und wirft sie ein Stück (K.WURF) – so kommt sie
 * auf Felsstufen; zwischen den Stangen einer Wächte an der Felswand hebt er
 * sie drei Meter hoch (der Schneelift); ein Doppeltipp auf dem Eis hüpft über
 * einen Buckel. Wer auf Sommer wechselt, fällt.
 *
 * Punkte: die Meter, dazu K.LOHN je Edelweiss (nur im Sommer offen, am
 * Boden) und je Eiskristall (nur im Winter, im Hüpfer).
 *
 * Der Weg entsteht aus dem Zufall (zufall.js – im Turnier für alle derselbe),
 * und immer schaffbar: Zuerst steht, wann man tippt (W.taps), dann kommen die
 * Dinge darum herum. Jedes neue Ding wird mit dem Kern selbst nachgelaufen,
 * auch mit allen Tipps früher und später (haelt) – so viel Luft hat jeder
 * Tipp mindestens (K.LUFT, mit der Zeit weniger). Was neu ist, kommt einzeln
 * und an fester Stelle (FOLGE).
 *
 * Gerechnet wird in festen Schritten (TAKT_MS), nur mit Grundrechenarten und
 * Wurzeln: dieselbe Saat und dieselben Tipps geben auf jedem Gerät denselben
 * Lauf. Ein Tipp gilt in dem Schritt, in dem er geschah. Aufgezeichnet wird
 * alle EIN Schritte (geist.js): a, wo sie ist (Dezimeter), b ihre Höhe über
 * dem Boden (Zentimeter), c 1 im Winter, 2 nach dem Ende, dazu 4, 8, 16 für
 * die Schritte seit der letzten Probe, in denen getippt wurde. Beim Zuschauen
 * läuft sie aus der Saat und denselben Tipps Schritt für Schritt neu.
 *
 * Das Bild ist vorgemalt (Himmel, Berge, Hügel, Weg – je für Sommer und
 * Winter) und wird Punkt auf Punkt aufgelegt; in der Welle liegen beide
 * Welten übereinander, die neue im Kreis.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "jahreszeiten") return;

  const host = document.querySelector("#jhz-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Weg. Blumen, Wolken und Funken nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("seasonRun") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Weg, Jahreszeit, Schnee, Läuferin und Pilot – ohne Bild und Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); alle EIN Schritte (33 ms) steht eine
      // Probe in der Aufzeichnung. Ein Tipp gilt auf den Schritt genau.
      TAKT_MS: 11, EIN: 3,
      // Das Tempo (m/s) nach Metern: [ab, Tempo], dazwischen gleichmässig.
      TEMPO: [[0, 6.4], [55, 7.7], [190, 10], [420, 12.4], [760, 14], [1300, 16.2], [2300, 19.5]],
      EIS_SCHNELL: 1.18,     // auf dem Eis gleitet sie schneller
      // Fallen, Schnee und Wurf: Der Schnee liegt SCHNEE Meter hoch; wächst
      // er unter ihr, hebt er sie in HEB Sekunden und wirft sie mit WURF –
      // voll, wenn er sie mindestens HUB_VOLL Meter hob, sonst weniger.
      G: 24, SCHNEE: 1, HEB: 0.075, WURF: 7.9, HUB_VOLL: 0.5,
      // Die Läuferin: so hoch (Trefferfläche), halb so breit; so hohe Tritte
      // nimmt sie noch, ohne anzustossen.
      KOPF: 1.4, HALB: 0.2, TRITT: 0.45,
      // So lange (s) ist nach einem Wechsel noch nichts Neues hart – nur,
      // wenn der letzte mindestens GNADE_AB zurückliegt (Hämmern hilft nicht).
      GNADE: 0.066, GNADE_AB: 0.28,
      // Höhen (m): Eis, Wächte, Decke der Galerie, Vieh, Heufuder, Skischule,
      // Buckel auf dem Eis, Bär, Felsstufe mit Schneelift.
      EIS: 0.9, WAECHTE: 3.1, DECKE: 2.45, KUH: 1.3, FUDER: 2.9, SKI: 1.0, BUCKEL: 0.5, BAER: 1.8, LIFT: 3,
      // So tief (m) sinkt sie, bis der See, die Spalte sie hat.
      TIEF_SEE: 0.38, TIEF_SPALTE: 1.7,
      // Edelweiss und Kristall: so viele Punkte.
      LOHN: 10,
      // Die Enge nach der Spielzeit (s): Luft je Seite eines Tipps und was
      // zwischen zwei Dingen darüber hinaus frei ist (s).
      LUFT: [[0, 0.34], [8, 0.215], [18, 0.125], [35, 0.088], [60, 0.07], [95, 0.056], [140, 0.041], [200, 0.028]],
      RUHE: [[0, 0.9], [8, 0.5], [18, 0.2], [35, 0.11], [60, 0.065], [95, 0.04], [140, 0.02], [200, 0]],
      // Wie lang (s) man an einer Stelle bleibt – kürzeste und längste.
      LANG: [[0, 0.6], [18, 0.38], [50, 0.27], [100, 0.2], [180, 0.16]],
      LANG_P: [[0, 0.3], [40, 0.36], [120, 0.3], [200, 0.2]],
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    function stufen(T, v) {
      if (v <= T[0][0]) return T[0][1];
      for (let i = 1; i < T.length; i += 1) {
        if (v < T[i][0]) return lerp(T[i - 1][1], T[i][1], (v - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
      }
      return T[T.length - 1][1];
    }
    const tempo = (x) => stufen(K.TEMPO, x);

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

    // -------------------------------------------------------------------------
    // Was es gibt. j: welche Jahreszeit man dort braucht (0 Sommer, 1 Winter);
    // was hier steht, ist im jeweils anderen Gesicht im Weg.
    // -------------------------------------------------------------------------
    const ARTEN = {
      see: { j: 1 }, spalte: { j: 1 }, bach: { j: 1 },
      kuehe: { j: 1 }, fuder: { j: 1 }, baer: { j: 1 },
      waechte: { j: 0 }, galerie: { j: 0 }, ski: { j: 0 }, vorhang: { j: 0 },
      stufe: { j: 1 }, lift: { j: 1 }, front: { j: -1 },
    };
    const NASS = { see: true, bach: true };

    // Die Folge der Dinge: Was neu ist, kommt einzeln und an fester Stelle.
    // «rhythmus» sind schmale Bäche und Wächten im Takt, «bach» eine Talfahrt
    // auf dem Eis mit Buckeln, «foehn»/«bise» eine Wetterfront: Sie wechselt
    // die Jahreszeit selbst.
    const FOLGE = [
      { ort: "alp", l: ["see", "waechte", "kuehe", "waechte"] },
      { ort: "alp", l: ["stufe", "waechte", "see", "waechte", "stufe"] },
      { ort: "see", l: ["galerie", "kuehe", "galerie", "spalte", "waechte", "stufe"] },
      { ort: "see", l: ["ski", "see", "galerie", "fuder", "ski"] },
      { ort: "dorf", l: ["rhythmus5", "kuehe", "galerie"] },
      { ort: "dorf", l: ["baer", "ski", "bach1", "waechte"] },
      { ort: "dorf", l: ["stufe", "galerie", "baer", "vorhang", "see", "vorhang"] },
      { ort: "pass", l: ["lift", "waechte", "spalte", "vorhang", "lift", "galerie"] },
      { ort: "pass", l: ["foehn", "see", "bise", "waechte", "bach2", "ski"] },
      { ort: "pass", l: ["rhythmus7", "baer", "galerie", "lift", "vorhang"] },
    ];
    const SOMMER_HER = ["waechte", "galerie", "ski", "vorhang"];
    const WINTER_HER = ["see", "spalte", "kuehe", "fuder", "baer", "stufe", "stufe", "lift"];
    const BESONDERES = ["bach3", "rhythmus7", "foehn", "lift", "bise", "bach2", "rhythmus9"];
    function folgeVon(s, rnd) {
      if (s < FOLGE.length) return FOLGE[s];
      const l = [];
      let j = 1;
      let letzte = "";
      const n = 6;
      const an = Math.floor(rnd() * 3) + 1;
      for (let i = 0; i < n; i += 1) {
        if (i === an) {
          l.push(BESONDERES[(s - FOLGE.length) % BESONDERES.length]);
          j = 0;
          continue;
        }
        const wahl = j ? WINTER_HER : SOMMER_HER;
        let a = wahl[Math.floor(rnd() * wahl.length)];
        if (a === letzte) a = wahl[Math.floor(rnd() * wahl.length)];
        l.push(a);
        letzte = a;
        // Manchmal zweimal dieselbe Jahreszeit: dazwischen lockt etwas.
        if (rnd() > 0.2 || a === "stufe" || a === "lift") j = 1 - j;
      }
      return { ort: "gletscher", l };
    }

    function neueWelt(saat) {
      const W = {
        saat: saat >>> 0,
        ab: [],                 // die Abschnitte: { s, ort, x0, z0 }
        z: [],                  // die Dinge, nach x0
        kn: [{ x: -80, y: 0 }, { x: 0, y: 0 }],   // das Gelände: Knoten
        ding: [],               // Edelweiss (art 0) und Kristalle (art 1), nach x
        taps: [],               // der Weg: { x, lo, hi, nr } – wo man tippt
        erste: {},              // wo ein Ding zum ersten Mal steht (art → nr)
        px: 9,                  // bis hierhin ist gebaut
        s: 0,
        plan: null,             // der Lauf, der den Weg geht
        schnapp: [],            // Zustände davor, zum Nachprüfen
      };
      W.plan = neuerLauf(W, true);
      return W;
    }

    // Der Boden (ohne Schnee) an der Stelle x.
    function boden(W, x) {
      const P = W.kn;
      let lo = 0, hi = P.length - 1;
      if (x >= P[hi].x) return P[hi].y;
      if (x <= P[0].x) return P[0].y;
      while (hi - lo > 1) {
        const mi = (lo + hi) >> 1;
        if (P[mi].x <= x) lo = mi; else hi = mi;
      }
      const a = P[lo], b = P[hi];
      if (b.x - a.x < 1e-6) return b.y;
      const u = (x - a.x) / (b.x - a.x);
      return a.y + (b.y - a.y) * u * u * (3 - 2 * u);
    }

    // Das Ding an der Stelle x (oder null), gesucht ab der Nummer ab.
    function dingBei(W, x, ab = 0) {
      const L = W.z;
      for (let i = ab; i < L.length && L[i].x0 <= x; i += 1) if (x < L[i].x1 && L[i].art !== "front") return L[i];
      return null;
    }

    // Wie eine Wächte liegt: vorn steil, oben rund, hinten flach auslaufend.
    // Am Schneelift lehnt sie an der Felswand und bleibt hoch.
    function waechteHoch(z, x) {
      const u = (x - z.x0) / (z.x1 - z.x0);
      if (z.art === "lift") return lerp(K.WAECHTE - 0.25, K.WAECHTE + 0.1, u);
      const kante = Math.min(1, 0.72 + u * 1.6);
      const aus = u < 0.62 ? 1 : 1 - ((u - 0.62) / 0.38) ** 2;
      return Math.max(K.SCHNEE, K.WAECHTE * kante * aus);
    }

    // Wie hoch der Schnee (oder das Eis) im Winter über dem Boden liegt.
    function schnee(W, x, z) {
      if (z) {
        if (NASS[z.art]) return K.EIS;
        if (z.art === "waechte" || z.art === "lift") return waechteHoch(z, x);
        if (z.duenn) {
          // Auf der Felsstufe hat der Wind den Schnee verblasen.
          const u = klemm(((x - z.x0) / (z.x1 - z.x0) - 0.45) / 0.55, 0, 1);
          return lerp(0.35, K.SCHNEE, u * u * (3 - 2 * u));
        }
      }
      return K.SCHNEE;
    }

    // Worauf sie steht: P ist, wie weit der Schnee gewachsen ist (0 … 1).
    const NICHTS = -1e3;
    function grund(W, x, jahr, P, z, y) {
      const b = boden(W, x);
      if (z && z.art === "galerie" && y >= b + K.DECKE + 0.1) return b + K.DECKE + 0.45 + (jahr ? 0.3 * P : 0);
      const loch = z && (NASS[z.art] || z.art === "spalte") && x > z.x0 + 0.15 && x < z.x1 - 0.15;
      if (!jahr) return loch ? NICHTS : b;
      const unten = loch ? b - (z.art === "spalte" ? K.TIEF_SPALTE + 0.2 : 0.65) : b;
      return lerp(unten, b + schnee(W, x, z), P);
    }

    function neuerLauf(W, plan = false) {
      return {
        W, plan,
        x: 0, y: 0, vy: 0, v: tempo(0),
        jahr: 0,         // 0 Sommer, 1 Winter
        P: 0,            // wie weit der Schnee liegt
        fest: true,      // auf dem Boden
        hub: 0,          // von wo der Schnee sie gerade hebt
        hebt: false,
        vb: 0,           // wie schnell der Boden unter ihr steigt (m/s)
        eis: false,
        ms: 0, tick: 0,
        seit: 99,        // s seit dem letzten Wechsel
        davor: 99,       // wie lange die Jahreszeit davor hielt
        z0: 0,           // das erste Ding, das noch zählt
        d0: 0,           // der erste Lohn, der noch kommt
        baerNr: -1, baerX: 0,
        meter: 0, blumen: 0, kristalle: 0, punkte: 0, wechsel: 0,
        weg: plan ? null : new Set(),   // was schon geholt ist
        aus: false, verlust: null, ereignis: plan ? null : [],
      };
    }
    function kopie(S) {
      const T = { ...S };
      T.plan = true;
      T.weg = null;
      T.ereignis = null;
      return T;
    }

    function melde(S, e) { if (S.ereignis) S.ereignis.push(e); }

    function sturz(S, wie, z) {
      if (S.aus) return;
      S.aus = true;
      S.verlust = { wie, x: S.x, y: S.y, nr: z ? z.nr : -1 };
      melde(S, { art: "sturz", wie, x: S.x, y: S.y });
    }

    function wechseln(S, selbst = false) {
      S.davor = S.seit;
      S.seit = 0;
      S.jahr = 1 - S.jahr;
      S.P = 0;
      S.hebt = false;
      if (!selbst) S.wechsel += 1;
      if (S.jahr === 0 && S.fest) { S.fest = false; S.vy = S.vb; }
      melde(S, { art: "wechsel", jahr: S.jahr, selbst });
    }

    // Ein Schritt. tipp: in diesem Schritt wurde getippt.
    function schritt(S, tipp) {
      if (S.ereignis) S.ereignis.length = 0;
      if (S.aus) return;
      const W = S.W;
      if (!S.plan) weltBis(W, S.x + 60);
      S.seit += DT;
      if (tipp) wechseln(S);
      const L = W.z;
      while (S.z0 < L.length && L[S.z0].x1 + 1.5 < S.x) S.z0 += 1;
      // Der Schnee wächst: Reicht er ihr an die Füsse, hebt er sie.
      let z = dingBei(W, S.x, S.z0);
      if (S.jahr === 1 && S.P < 1) {
        S.P = Math.min(1, S.P + DT / K.HEB);
        const g = grund(W, S.x, 1, S.P, z, S.y);
        if (S.y <= g) {
          if (!S.hebt) { S.hebt = true; S.hub = S.y; }
          S.y = g;
          S.vy = 0;
          S.fest = true;
        }
        if (S.P >= 1 && S.hebt) {
          // Oben angekommen: Er wirft sie.
          const d = S.y - S.hub;
          S.hebt = false;
          S.fest = false;
          S.vy = K.WURF * Math.min(1, Math.sqrt(Math.max(0, d) / K.HUB_VOLL));
          melde(S, { art: "wurf", d, x: S.x, y: S.y });
        }
      }
      // Vorwärts.
      const eis = S.jahr === 1 && z && NASS[z.art] && S.y < boden(W, S.x) + K.EIS + 1.6;
      S.eis = Boolean(eis);
      const soll = tempo(S.x) * (eis ? K.EIS_SCHNELL : 1);
      S.v += (soll - S.v) * 0.045;
      S.x += S.v * DT;
      z = dingBei(W, S.x + K.HALB, S.z0);
      const gv = grund(W, S.x + K.HALB, S.jahr, S.P, z, S.y);
      if (gv - S.y > K.TRITT) {
        // Vor ihr steht etwas: Fels, Wächte, das Ufer.
        sturz(S, z ? (z.art === "stufe" ? "fels" : z.art) : "fels", z);
        return;
      }
      if (gv > S.y && S.vy <= 0.5) { S.y = gv; if (S.vy < 0) S.vy = 0; }
      // Auf und ab.
      const zm = dingBei(W, S.x, S.z0);
      const g = Math.max(grund(W, S.x, S.jahr, S.P, zm, S.y), gv);
      if (S.fest) {
        if (g >= S.y - 0.14) { S.vb = klemm((g - S.y) / DT, -1.2, 0); S.y = g; S.vy = 0; } else { S.fest = false; S.vy = S.vb; }
      }
      if (!S.fest) {
        S.y += S.vy * DT - 0.5 * K.G * DT * DT;
        S.vy -= K.G * DT;
        if (S.y <= g && S.vy <= 0) {
          melde(S, { art: "landung", v: -S.vy, x: S.x, y: g });
          S.y = g;
          S.vy = 0;
          S.fest = true;
        }
      }
      S.ms += K.TAKT_MS;
      S.tick += 1;
      if (S.x > S.meter + 1) {
        S.meter = Math.floor(S.x);
        S.punkte = S.meter + K.LOHN * (S.blumen + S.kristalle);
      }
      hart(S);
      if (S.aus) return;
      if (S.weg) lohn(S);
    }

    // Was hart ist oder nass.
    function hart(S) {
      const W = S.W, L = W.z;
      const mild = S.seit < K.GNADE && S.davor >= K.GNADE_AB;
      for (let i = S.z0; i < L.length && L[i].x0 - 10 <= S.x; i += 1) {
        const z = L[i];
        const b = z.b;
        if (z.art === "front") {
          if (!z.nr0 && S.x >= z.x0 && S.x - S.v * DT < z.x0) {
            melde(S, { art: "front", jahr: z.will, x: z.x0 });
            if (S.jahr !== z.will) wechseln(S, true);
          }
          continue;
        }
        if (z.art === "baer") {
          // Er wacht auf, wenn sie kommt, und trottet ihr entgegen – im
          // Winter schläft er, wo er gerade ist.
          if (S.baerNr !== z.nr && S.x > z.x0 - 9) { S.baerNr = z.nr; S.baerX = z.m; }
          if (S.baerNr === z.nr && S.jahr === 0 && S.baerX > z.x0 + 0.6) S.baerX -= z.geht * DT;
        }
        if (z.x1 <= S.x - K.HALB || z.x0 >= S.x + K.HALB) continue;
        const inn = S.x > z.x0 + 0.15 && S.x < z.x1 - 0.15;
        if (NASS[z.art]) {
          const bx = boden(W, S.x);
          if (inn && S.jahr === 0 && S.y < bx - (z.art === "bach" ? 0.6 : K.TIEF_SEE)) { sturz(S, z.art, z); return; }
          if (S.jahr === 1 && z.buckel && !mild) {
            for (const h of z.buckel) {
              if (Math.abs(S.x - h) < 0.34 + K.HALB && S.y < boden(W, h) + K.EIS + K.BUCKEL - 0.14) { sturz(S, "buckel", z); return; }
            }
          }
          continue;
        }
        if (z.art === "spalte") {
          if (inn && S.y < b - K.TIEF_SPALTE) { sturz(S, "spalte", z); return; }
          continue;
        }
        if (mild) continue;
        if (S.jahr === 0) {
          if (z.art === "kuehe" && S.x + K.HALB > z.x0 + 0.3 && S.x - K.HALB < z.x1 - 0.3 && S.y < b + K.KUH) { sturz(S, "kuehe", z); return; }
          if (z.art === "fuder" && S.x + K.HALB > z.x0 + 0.3 && S.x - K.HALB < z.x1 - 0.3 && S.y < b + K.FUDER) { sturz(S, "fuder", z); return; }
          if (z.art === "baer" && S.baerNr === z.nr && Math.abs(S.x - S.baerX) < 0.5 + K.HALB && S.y < b + K.BAER) { sturz(S, "baer", z); return; }
        } else {
          if (z.art === "ski" && S.x + K.HALB > z.x0 + 0.3 && S.x - K.HALB < z.x1 - 0.3 && S.y < b + K.SCHNEE + K.SKI) { sturz(S, "ski", z); return; }
          if (z.art === "vorhang" && Math.abs(S.x - z.m) < 0.3 + K.HALB) { sturz(S, "vorhang", z); return; }
        }
        if (z.art === "galerie" && S.y < b + K.DECKE + 0.1 && S.y + K.KOPF > b + K.DECKE) { sturz(S, "galerie", z); return; }
      }
    }

    // Edelweiss und Kristalle: nur in ihrer Jahreszeit, etwas grosszügig.
    function lohn(S) {
      const D = S.W.ding;
      while (S.d0 < D.length && D[S.d0].x < S.x - 2) S.d0 += 1;
      for (let i = S.d0; i < D.length && D[i].x <= S.x + 0.75; i += 1) {
        const d = D[i];
        if (d.art !== S.jahr || Math.abs(d.x - S.x) > 0.75 || S.weg.has(i)) continue;
        if (d.art === 0 ? S.y < d.y + 0.55 : (S.y < d.y + 0.35 && S.y + 1.6 > d.y - 0.35)) {
          S.weg.add(i);
          if (d.art === 0) S.blumen += 1; else S.kristalle += 1;
          S.punkte = S.meter + K.LOHN * (S.blumen + S.kristalle);
          melde(S, { art: "lohn", was: d.art, i, x: d.x, y: d.y });
        }
      }
    }

    // -------------------------------------------------------------------------
    // Der Bau: zuerst der Weg – wann man tippt –, dann die Dinge darum herum.
    // -------------------------------------------------------------------------
    // Laufen lassen bis x, mit Tipps an den Stellen T (nach x). null: gestürzt.
    function lauf(S, T, bis, ab = 0) {
      let i = ab, n = 0;
      while (S.x < bis && n < 4000) {
        const tipp = i < T.length && S.x >= T[i];
        if (tipp) i += 1;
        schritt(S, tipp);
        if (S.aus) return null;
        n += 1;
      }
      return S;
    }

    // Hält der Weg, auch wenn alle Tipps etwas zu früh oder zu spät kommen?
    // Geprüft von einem Zustand aus, der ein paar Dinge zurückliegt.
    const MUSTER = [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]];
    function haelt(W, neu, bis, luft) {
      const s = W.schnapp[Math.max(0, W.schnapp.length - 2)];
      const T = [];
      for (let i = s.t; i < W.taps.length; i += 1) T.push(W.taps[i]);
      for (const t of neu) T.push(t);
      for (const [a, b] of MUSTER) {
        const X = [];
        for (let i = 0; i < T.length; i += 1) {
          const t = T[i], v = tempo(t.x);
          // Der zweite Tipp eines Doppeltipps folgt dem ersten.
          if (t.zweiter && i) X.push(X[i - 1] + (t.x - T[i - 1].x) + 0.035 * v * (a === b ? a : -b));
          else X.push(t.x + (t.luft ?? luft) * 0.9 * v * ((s.t + i) % 2 ? b : a));
        }
        for (let i = 1; i < X.length; i += 1) if (X[i] < X[i - 1] + 0.5) X[i] = X[i - 1] + 0.5;
        const E = kopie(s.S);
        if (!lauf(E, X, bis) && E.x > W.px - 0.4) return false;
      }
      return true;
    }

    // Ein Knoten des Geländes – nie vor dem letzten.
    function knoten(W, x, y) {
      W.kn.push({ x: Math.max(x, W.kn[W.kn.length - 1].x), y });
    }
    // Der neue Boden bis x: sanft hinauf oder hinunter.
    function gelaende(W, x0, x1, dy) {
      const b = W.kn[W.kn.length - 1].y;
      if (x1 - x0 < 1.2 || Math.abs(dy) < 0.05) { knoten(W, x1, b); return b; }
      knoten(W, x0, b);
      knoten(W, x1, b + dy);
      return b + dy;
    }

    function setze(W, z) {
      z.nr = W.z.length;
      // Die Felsstufe (der dünne Schnee darauf) reicht bis zum nächsten Ding.
      const vor = W.z[W.z.length - 1];
      if (vor && vor.art === "stufe") vor.x1 = Math.min(vor.voll, z.x0);
      W.z.push(z);
      if (W.erste[z.art] === undefined) { W.erste[z.art] = z.nr; z.neu = true; }
      return z;
    }

    // Den Weg bis zum Ende des neuen Dings gehen und festhalten.
    function weiter(W, neu, bis) {
      const T = neu.map((t) => t.x);
      const ok = lauf(W.plan, T, bis);
      for (const t of neu) W.taps.push(t);
      W.px = bis;
      if (!ok) throw new Error("Weg verloren");
      W.schnapp.push({ S: kopie(W.plan), t: W.taps.length });
      if (W.schnapp.length > 4) W.schnapp.shift();
    }

    // Ein Ding hinsetzen. Der Entwurf (bau) legt Tipps und Dinge an; hält er
    // nicht, wird er mit etwas mehr Abstand (schub, s) noch einmal gelegt.
    function versuche(W, bau, luft) {
      const nZ = W.z.length, nK = W.kn.length, nD = W.ding.length;
      const erste = { ...W.erste };
      for (let i = 0; i < 26; i += 1) {
        const schub = i * 0.045;
        const e = bau(schub);
        if (e && haelt(W, e.taps, e.bis, luft)) { weiter(W, e.taps, e.bis); return true; }
        W.z.length = nZ;
        W.kn.length = nK;
        W.ding.length = nD;
        W.erste = { ...erste };
      }
      return false;
    }

    function masse(W, rnd, neu) {
      const t = W.plan.ms / 1000;
      const mild = neu ? 1.35 : 1;
      return {
        t, v: tempo(W.px),
        luft: stufen(K.LUFT, t) * mild,
        ruhe: stufen(K.RUHE, t) * (neu ? 1.25 : 1),
        lang: stufen(K.LANG, t) + stufen(K.LANG_P, t) * rnd(),
      };
    }

    // Wie weit es vom letzten Ding bis zum Tipp und vom Tipp bis zum nächsten
    // ist – und was dazwischen lockt.
    function bauDing(W, art, rnd, w = {}) {
      const neu = W.erste[art] === undefined;
      const m = masse(W, rnd, neu);
      const j = ARTEN[art].j;
      const u1 = 0.35 + 0.3 * rnd(), steig = (rnd() - 0.42) * 0.5, u3 = rnd(), u4 = rnd();
      const lang = w.lang ?? m.lang;
      const breit = art === "vorhang" ? 1.6
        : art === "baer" ? Math.max(4.5, m.v * 0.55)
        : art === "ski" ? Math.max(2.4, Math.min(m.v * lang, 6.5))
        : art === "kuehe" ? Math.max(2.6, Math.min(m.v * lang, 8))
        : art === "fuder" ? 3.6
        : art === "spalte" ? Math.max(2, Math.min(m.v * lang * 0.8, 6))
        : art === "waechte" ? Math.max(2.2, Math.min(m.v * lang, 8))
        : Math.max(1.8, m.v * lang);
      return versuche(W, (schub) => {
        const jetzt = W.plan.jahr;
        const taps = [];
        const ende = W.px;
        let vorn;
        if (jetzt === j) vorn = ende + m.v * (0.3 + m.ruhe * 0.8 + schub);
        else {
          const tx = ende + m.v * (m.luft + (w.eng ? 0 : m.ruhe * u1));
          vorn = tx + m.v * (m.luft + (w.eng ? 0 : m.ruhe * (1 - u1)) + schub) + K.HALB;
          taps.push({ x: tx, lo: ende, hi: vorn, nr: W.z.length, luft: m.luft });
        }
        const lg = vorn - ende;
        const b = gelaende(W, ende + lg * 0.1, vorn - 0.2, klemm(steig * lg, -1.1, 1.3));
        knoten(W, vorn + breit, b);
        const z = { art, x0: vorn, x1: vorn + breit, b, j, bild: Math.floor(u3 * 1e6) };
        if (art === "baer") { z.m = z.x1 - 1; z.geht = 1.1 + 0.9 * u4; }
        if (art === "vorhang") z.m = (z.x0 + z.x1) / 2;
        setze(W, z);
        // Zweimal dieselbe Jahreszeit: Dazwischen lockt der Lohn der anderen.
        if (jetzt === j && lg > m.v * 0.62) {
          W.ding.push({ x: ende + lg * (j ? 0.6 : 0.5), y: boden(W, ende + lg * 0.55) + (j ? 0 : 3.3), art: 1 - j, lockt: true });
        }
        return { taps, bis: z.x1 };
      }, m.luft);
    }

    // Die Felsstufe: Der wachsende Schnee wirft sie hinauf.
    function bauStufe(W, rnd) {
      const neu = W.erste.stufe === undefined;
      const m = masse(W, rnd, neu);
      const hoch = lerp(1.15, 1.6, klemm((m.t - 12) / 60, 0, 1)) - 0.12 * rnd();
      const u1 = 0.4 + 0.2 * rnd();
      return versuche(W, (schub) => {
        const taps = [];
        const ende = W.px;
        let tx = ende + m.v * (m.luft + m.ruhe * u1 + (neu ? 0.25 : 0));
        if (W.plan.jahr === 1) {
          taps.push({ x: tx, lo: ende, hi: tx + m.v * 0.25, nr: W.z.length, luft: m.luft * 0.7 });
          tx += m.v * (0.38 + m.luft * 0.9 + schub * 0.6);
        }
        const b = W.kn[W.kn.length - 1].y;
        // Den Sprung rechnen: Von wo bis wo ist sie hoch genug?
        const T = kopie(W.plan);
        const X = [...taps.map((t) => t.x), tx];
        let i = 0, xa = 0, xb = 0, n = 0;
        const braucht = b + hoch + 0.35 - K.TRITT * 0.6;
        while (n < 700 && T.x < tx + m.v * 0.9) {
          const tipp = i < X.length && T.x >= X[i];
          if (tipp) {
            i += 1;
            // Sie soll schon unten sein, damit der Schnee sie ganz hebt.
            if (i === X.length && T.y > b + 0.45) return null;
          }
          schritt(T, tipp);
          if (T.aus) return null;
          if (i === X.length && T.y >= braucht) { if (!xa) xa = T.x; xb = T.x; }
          n += 1;
        }
        if (!xa) return null;
        const xs = lerp(xa, xb, 0.48) + K.HALB;
        const lg = xs - ende;
        taps.push({ x: tx, lo: tx - (xb - (xs - K.HALB)), hi: tx + (xs - K.HALB - xa), nr: W.z.length, luft: Math.min(m.luft, (xb - xa) / 2 / m.v), sprung: true });
        knoten(W, xs, b); knoten(W, xs, b + hoch); knoten(W, xs + 1.2, b + hoch);
        const z = { art: "stufe", x0: xs, x1: xs + 5.5, voll: xs + 5.5, b: b + hoch, j: 1, hoch, duenn: true, bild: Math.floor(rnd() * 1e6) };
        setze(W, z);
        if (lg > 4) W.ding.push({ x: (xa + xb) / 2, y: b + 3.45, art: 1 });
        return { taps, bis: xs + 1.2 };
      }, m.luft);
    }

    // Der Schneelift: Eine Wächte lehnt an einer hohen Felswand. Im Sommer
    // hinein, zwischen den Stangen auf Winter – der Schnee hebt sie hinauf.
    function bauLift(W, rnd) {
      const neu = W.erste.lift === undefined;
      const m = masse(W, rnd, neu);
      const u1 = 0.4 + 0.2 * rnd();
      return versuche(W, (schub) => {
        const taps = [];
        const ende = W.px;
        let vorn = ende + m.v * (0.35 + m.ruhe * 0.9 + schub);
        if (W.plan.jahr === 1) {
          const tx = ende + m.v * (m.luft + m.ruhe * u1);
          vorn = tx + m.v * (m.luft + 0.12 + m.ruhe * (1 - u1) + schub) + K.HALB;
          taps.push({ x: tx, lo: ende, hi: vorn, nr: W.z.length, luft: m.luft });
        }
        const b = W.kn[W.kn.length - 1].y;
        const breit = m.v * (2 * m.luft + 0.2) + 0.6;
        const wand = vorn + breit;
        const tx = vorn + (breit - m.v * 0.1) * 0.5;
        taps.push({ x: tx, lo: vorn, hi: wand - m.v * 0.1, nr: W.z.length, luft: m.luft, sprung: true });
        knoten(W, wand, b); knoten(W, wand, b + K.LIFT); knoten(W, wand + 1.2, b + K.LIFT);
        setze(W, { art: "lift", x0: vorn, x1: wand, b, j: 1, hoch: K.LIFT, bild: Math.floor(rnd() * 1e6) });
        W.z[W.z.length - 1].stufe = true;
        setze(W, { art: "stufe", x0: wand, x1: wand + 5, voll: wand + 5, b: b + K.LIFT, j: 1, hoch: K.LIFT, duenn: true, amLift: true, bild: 1 });
        if (W.erste.stufe === W.z.length - 1) delete W.erste.stufe;
        W.ding.push({ x: wand + m.v * 0.16, y: b + 5.1, art: 1 });
        return { taps, bis: wand + 1.2 };
      }, m.luft);
    }

    // Die Talfahrt: ein gefrorener Bach den Hang hinab, darauf Buckel – ein
    // Doppeltipp (kurz Sommer, gleich wieder Winter) hüpft darüber.
    function bauBach(W, rnd, n) {
      const neu = W.erste.bach === undefined;
      const m = masse(W, rnd, neu);
      const u1 = 0.35 + 0.3 * rnd();
      const doppel = 0.18;
      const abst = [];
      for (let i = 0; i < n; i += 1) abst.push((i ? 0.92 : 0.6) + m.ruhe * (0.5 + 0.5 * rnd()) + m.luft);
      return versuche(W, (schub) => {
        const taps = [];
        const ende = W.px;
        let vorn = ende + m.v * (0.3 + m.ruhe * 0.8);
        if (W.plan.jahr === 0) {
          const tx = ende + m.v * (m.luft + m.ruhe * u1);
          vorn = tx + m.v * (m.luft + m.ruhe * (1 - u1)) + K.HALB;
          taps.push({ x: tx, lo: ende, hi: vorn, nr: W.z.length, luft: m.luft });
        }
        const b = W.kn[W.kn.length - 1].y;
        const ve = m.v * K.EIS_SCHNELL;
        const lang = ve * (abst.reduce((a, c) => a + c, 0) + 0.95 + n * schub);
        const ab = lang * 0.11;
        knoten(W, vorn + 0.8, b); knoten(W, vorn + lang - 0.8, b - ab); knoten(W, vorn + lang, b - ab);
        const z = setze(W, { art: "bach", x0: vorn, x1: vorn + lang, b, bu: b - ab, j: 1, buckel: [], bild: Math.floor(rnd() * 1e6) });
        // Die Buckel: dort, wo der Hüpfer am höchsten ist.
        let tx = vorn;
        const T = kopie(W.plan);
        let X = taps.map((t) => t.x);
        let i = 0;
        for (let k = 0; k < n; k += 1) {
          tx += ve * (abst[k] + schub);
          const t1 = tx, t2 = tx + ve * doppel;
          const alt = X.length;
          X = [...X, t1, t2];
          let xa = 0, xb = 0, c = 0;
          while (c < 900 && T.x < t2 + ve * 0.62) {
            const tipp = i < X.length && T.x >= X[i];
            if (tipp) {
              i += 1;
              // Vor dem Doppeltipp gleitet sie auf dem Eis.
              if (i === alt + 1 && !T.fest) return null;
            }
            schritt(T, tipp);
            if (T.aus) return null;
            if (i === alt + 2 && T.y >= boden(W, T.x) + K.EIS + K.BUCKEL - 0.05) { if (!xa) xa = T.x; xb = T.x; }
            c += 1;
          }
          if (!xa) return null;
          const h = lerp(xa, xb, 0.42);
          z.buckel.push(h);
          const l2 = Math.min(m.luft, 0.06);
          taps.push({ x: t1, lo: t1 - ve * l2, hi: t1 + ve * l2, nr: z.nr, luft: l2, doppel: true });
          taps.push({ x: t2, lo: t2 - ve * l2, hi: t2 + ve * l2, nr: z.nr, luft: l2, doppel: true, zweiter: true });
        }
        return { taps, bis: z.x1 };
      }, m.luft);
    }

    // Im Takt: schmale Bäche und Wächten, jeder Tipp gleich weit vom nächsten.
    function bauRhythmus(W, rnd, n) {
      const m = masse(W, rnd, false);
      const T0 = Math.max(0.44, lerp(0.8, 0.5, klemm((m.t - 28) / 70, 0, 1)));
      const luft = Math.min(m.luft, T0 * 0.2);
      const start = W.plan.jahr;
      return versuche(W, (schub) => {
        const taps = [];
        const ende = W.px;
        const T = T0 + schub * 0.5;
        let tx = ende + m.v * (m.luft + m.ruhe * 0.7);
        const b = W.kn[W.kn.length - 1].y;
        let j = start, bis = ende;
        for (let i = 0; i < n; i += 1) {
          j = 1 - j;
          const x0 = tx + m.v * (luft + 0.014) + K.HALB, x1 = tx + m.v * (T - luft) - K.HALB;
          taps.push({ x: tx, lo: i ? bis : ende, hi: x0, nr: W.z.length, luft, takt: true });
          setze(W, { art: j ? "see" : "waechte", x0, x1: Math.max(x1, x0 + 1.3), b, j, schmal: true, takt: true, bild: Math.floor(rnd() * 1e6) });
          bis = W.z[W.z.length - 1].x1;
          if (j && i > 0 && i % 2 === 0) W.ding.push({ x: tx + m.v * 0.36, y: b + 3.3, art: 1 });
          tx += m.v * T;
        }
        knoten(W, bis, b);
        return { taps, bis };
      }, luft);
    }

    // Eine Wetterfront: Wer hindurchläuft, steht in ihrer Jahreszeit.
    function bauFront(W, rnd, will) {
      const m = masse(W, rnd, W.erste.front === undefined);
      return versuche(W, (schub) => {
        const taps = [];
        const ende = W.px;
        let x = ende + m.v * (0.3 + m.ruhe);
        // Damit sie etwas ändert, ist es davor die andere Jahreszeit.
        if (W.plan.jahr === will) {
          const tx = ende + m.v * (m.luft + m.ruhe * 0.5);
          x = tx + m.v * (0.35 + m.luft + m.ruhe * 0.6 + schub);
          taps.push({ x: tx, lo: ende, hi: x, nr: W.z.length, luft: m.luft });
        }
        const b = W.kn[W.kn.length - 1].y;
        knoten(W, x + 0.4, b);
        setze(W, { art: "front", x0: x, x1: x + 0.1, b, j: will, will, bild: 0 });
        return { taps, bis: x + 0.4 };
      }, m.luft);
    }

    // Lohn auf dem Weg: Edelweiss, wo sie im Sommer am Boden läuft, Kristalle
    // im Hüpfer.
    function lohnLegen(W, zAb, rnd) {
      const s = W.lohnAb || null;
      const T = s ? kopie(s.S) : null;
      W.lohnAb = { S: kopie(W.plan), t: W.taps.length };
      if (!T) return;
      const X = [];
      for (let i = s.t; i < W.taps.length; i += 1) X.push(W.taps[i].x);
      let i = 0, n = 0, flach = 0, hoch = false, zuletzt = -99;
      const neu = [];
      while (T.x < W.plan.x - 0.01 && n < 4000) {
        const tipp = i < X.length && T.x >= X[i];
        if (tipp) i += 1;
        const vyAlt = T.vy;
        schritt(T, tipp);
        if (T.aus) return;
        n += 1;
        const frei = T.x - zuletzt > 5 && !W.ding.some((d) => Math.abs(d.x - T.x) < 3);
        const zz = dingBei(W, T.x, 0);
        if (T.jahr === 0 && T.fest) flach += DT; else flach = 0;
        if (frei && flach > 0.1 && (!zz || zz.art === "waechte" || zz.art === "ski" || zz.art === "galerie") && rnd() < 0.09) {
          neu.push({ x: T.x, y: boden(W, T.x), art: 0 });
          zuletzt = T.x;
        }
        // Der Scheitel eines Hüpfers.
        if (T.jahr === 1 && vyAlt > 0 && T.vy <= 0 && frei && !(zz && (zz.art === "stufe" || zz.art === "lift")) && T.y > boden(W, T.x) + 1.7 && rnd() < 0.5) {
          neu.push({ x: T.x, y: T.y + 1.1, art: 1 });
          zuletzt = T.x;
        }
      }
      for (const d of neu) W.ding.push(d);
      W.ding.sort((a, b) => a.x - b.x);
    }

    function abschnittNeu(W) {
      const s = W.s;
      const rnd = wuerfel(saatFuer(W.saat, s + 1));
      const F = folgeVon(s, rnd);
      const A = { s, ort: F.ort, x0: W.px, z0: W.z.length };
      W.ab.push(A);
      if (!W.schnapp.length) W.schnapp.push({ S: kopie(W.plan), t: 0 });
      // Die ersten Meter laufen, bis es losgeht.
      if (s === 0) { lauf(W.plan, [], W.px); W.schnapp[0] = { S: kopie(W.plan), t: 0 }; W.lohnAb = { S: kopie(W.plan), t: 0 }; }
      for (const a of F.l) {
        let ok;
        if (a === "stufe") ok = bauStufe(W, rnd);
        else if (a === "lift") ok = bauLift(W, rnd);
        else if (a.startsWith("bach")) ok = bauBach(W, rnd, Number(a.slice(4)));
        else if (a.startsWith("rhythmus")) ok = bauRhythmus(W, rnd, Number(a.slice(8)));
        else if (a === "foehn") ok = bauFront(W, rnd, 0);
        else if (a === "bise") ok = bauFront(W, rnd, 1);
        else ok = bauDing(W, a, rnd);
        if (!ok) {
          // Ging es gar nicht auf: ein ruhiges Stück, dann weiter.
          W.aus = (W.aus || 0) + 1; (W.ausL ||= []).push(a);
          knoten(W, W.px + tempo(W.px) * 0.6, W.kn[W.kn.length - 1].y);
          weiter(W, [], W.px + tempo(W.px) * 0.6);
        }
      }
      A.x1 = W.px;
      A.z1 = W.z.length;
      lohnLegen(W, A.z0, rnd);
      W.s += 1;
    }

    function weltBis(W, x) {
      while (W.px < x + 30) abschnittNeu(W);
    }

    function abschnittBei(W, x) {
      for (let i = W.ab.length - 1; i >= 0; i -= 1) if (W.ab[i].x0 <= x) return W.ab[i];
      return W.ab[0] || null;
    }

    return {
      K, ARTEN, NASS, FOLGE, tempo, stufen, neueWelt, weltBis, abschnittBei, boden, dingBei, schnee, waechteHoch, grund,
      neuerLauf, kopie, schritt, wuerfel, saatFuer,
      // Die Aufzeichnung sagt «hier war Schluss», der Lauf selbst noch nicht.
      brechen: (S) => sturz(S, "aus", null),
    };
  }

  // Der Pilot geht den Weg, mit dem die Welt gebaut ist: für die Vorführung,
  // die Prüfungen und die nachgebildeten Spieler.
  //   streu     so weit (s) tippt er daneben (Normalverteilung)
  //   lesen     so lange (s) braucht er, bis er ein Ding begriffen hat, das
  //             ins Bild kommt – Neues beim ersten Mal doppelt so lang
  //   sicht     so weit (m) sieht er
  //   spaet     so weit rückt er vom besten Moment zum letzten (0 … 1)
  //   patzer    so oft (je Tipp) vergisst er ihn oder tippt viel zu früh
  function pilotBauen(kern) {
    const K = kern.K;
    function pilotNeu(art = {}) {
      return {
        streu: art.streu || 0, lesen: art.lesen || 0, sicht: art.sicht || 10.2, spaet: art.spaet || 0, patzer: art.patzer || 0,
        lohn: art.lohn !== false,
        i: 0, soll: null, ort: 0, rnd: kern.wuerfel((art.saat || 12345) >>> 0), g: null, gesehen: new Map(), zuletzt: -9, kannte: art.kannte || new Set(),
      };
    }
    function normal(p) {
      const u = Math.max(1e-9, p.rnd()), v = p.rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
    }
    // Tippt er in diesem Schritt?
    function tippt(S, p) {
      const T = S.W.taps;
      if (p.i >= T.length) return false;
      const t = T[p.i];
      const jetzt = S.ms / 1000;
      if (p.lesen && !p.gesehen.has(t.nr)) {
        const z = S.W.z[t.nr];
        if (z && z.x0 - S.x < p.sicht) {
          const neu = !p.kannte.has(z.art);
          p.gesehen.set(t.nr, jetzt + p.lesen * (neu ? 2 : 1) * (0.8 + 0.4 * p.rnd()));
          p.kannte.add(z.art);
        }
      }
      if (p.soll === null) {
        let x = t.x;
        const v = S.v;
        if (p.spaet && !t.doppel) x = t.x + (Math.max(t.x, t.hi - 0.2 * v) - t.x) * p.spaet;
        // Den Doppeltipp macht die Hand in einem Zug: Der zweite folgt dem ersten.
        if (t.zweiter && p.i && p.streu) x = p.ort + (t.x - T[p.i - 1].x) + normal(p) * p.streu * 0.4 * v;
        else if (p.streu) x += normal(p) * p.streu * v * (t.takt ? 0.75 : 1);
        if (p.patzer && p.rnd() < p.patzer) x = p.rnd() < 0.5 ? x - v * (0.25 + 0.5 * p.rnd()) : x + v * (0.2 + 0.4 * p.rnd());
        p.soll = x;
      }
      if (S.x < p.soll) return false;
      if (p.lesen && !t.zweiter) {
        const g = p.gesehen.get(t.nr);
        if (g === undefined || jetzt < g) return false;
      }
      if (jetzt - p.zuletzt < (p.lesen ? 0.1 : 0.03)) return false;
      p.i += 1;
      p.soll = null;
      p.zuletzt = jetzt;
      p.ort = S.x;
      return true;
    }
    return { pilotNeu, tippt };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1050;          // so lange sieht man das Ende, bevor die Tafel kommt
  const WELLE = 0.3;              // so lange (s) läuft die Welle über das Bild
  const HALT_MS = 70;             // so lange steht das Bild beim Aufprall
  // Was neu ist, steht kurz oben – die ersten Runden lang.
  const HINWEIS = {
    see: "Winter: Das Eis trägt",
    waechte: "Sommer: Der Schnee schmilzt",
    kuehe: "Winter: Die Kühe sind im Stall",
    stufe: "Auf Winter wechseln: Der Schnee wirft dich hoch",
    galerie: "Unter der Galerie: Sommer",
    spalte: "Winter: Eine Schneebrücke",
    ski: "Skischule: im Sommer zu Hause",
    fuder: "Winter: Das Heu ist verfüttert",
    baer: "Winter: Der Bär schläft",
    vorhang: "Sommer: Das Eis wird Wasser",
    bach: "Buckel auf dem Eis: zweimal tippen hüpft",
    lift: "Zwischen die Stangen, dann Winter: hinauf!",
    front: "Wetterfront: Sie wechselt selbst",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.jahreszeiten", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der sie stürzte
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    halt: 0,                // so lange (s) steht das Bild noch still
    tipps: [],              // Tipps, die auf ihren Schritt warten (ms ab der Spieluhr)
    maske: 0,               // in welchen Schritten seit der letzten Probe getippt wurde
    ziel: { a: 0, b: 0, c: 0 },
    vor: { x: 0, y: 0 },    // einen Schritt zuvor – fürs Bild dazwischen
    welle: null,            // { t0, x, y, von, nach }
    bildJahr: 0,            // welche Jahreszeit das Bild zeigt
    demo: 0,                // wann vor dem Start die nächste Welle kommt
    seitTipp: 9,
    stoss: 0,
    ansage: null,
    angesagt: new Set(),
    zahlen: [],             // «+10» am Ort
    verlust: null,
    neuling: true,
    runden: 0,
    autopilot: null,
    autopilotArt: {},
    schritt: 0,             // die Phase des Laufs (Umdrehungen)
    stauch: 0, stauchV: 0,  // Feder: gestaucht (−) oder gestreckt (+)
    lehne: 0,
    landete: -9,
    camY: 0,
    camLang: 0,
    camX: 0,
    bildX: 0,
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
  let klSommer = null;
  let klWinter = null;
  let klSchritt = null;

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

  // Im Sommer zirpen die Grillen, im Winter geht der Wind; dazu ihre Schritte.
  function kulisseAn() {
    kulisseAus();
    klSommer = klang()?.kulisse?.("jahreszeiten.sommerluft", { laut: 0 }) || null;
    klWinter = klang()?.kulisse?.("jahreszeiten.winterwind", { laut: 0 }) || null;
    klSchritt = klang()?.kulisse?.("jahreszeiten.schritte", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klSommer?.stop();
    klWinter?.stop();
    klSchritt?.stop();
    klSommer = null;
    klWinter = null;
    klSchritt = null;
  }
  function klangTakt() {
    if (!klSommer && !klWinter) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const w = S.jahr;
    klSommer?.setze?.(0.5);
    klSommer?.laut?.(laeuft ? (w ? 0 : 0.42) : 0.1);
    klWinter?.setze?.(clamp(0.25 + S.v / 40, 0, 1));
    klWinter?.laut?.(laeuft ? (w ? 0.5 : 0.05) : 0.05);
    klSchritt?.setze?.(clamp(S.v / 19, 0, 1));
    klSchritt?.laut?.(laeuft && S.fest && !S.eis ? (w ? 0.22 : 0.4) : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen – ein fester Vorrat, der immer wieder gebraucht wird
  // ---------------------------------------------------------------------------
  const TEILE = [];
  for (let i = 0; i < 200; i += 1) TEILE.push({ art: "", x: 0, y: 0, vx: 0, vy: 0, leben: 0, max: 1, r: 0.05, farbe: "#fff", w: 0, dw: 0, g: 0, zieh: 0 });
  let teilNr = 0;
  function teil(art, x, y, vx, vy, leben, r, farbe, schwer = 6, zieh = 1.2) {
    const t = TEILE[teilNr];
    teilNr = (teilNr + 1) % TEILE.length;
    t.art = art; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.leben = leben; t.max = leben; t.r = r; t.farbe = farbe;
    t.w = Math.random() * TAU; t.dw = (Math.random() - 0.5) * 9; t.g = schwer; t.zieh = zieh;
  }
  const mengeVon = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  const BLUETEN = ["#ff5a5f", "#ffd23f", "#ffffff", "#ff8fb1", "#8a6fe8"];
  function teileTakt(dt) {
    for (const t of TEILE) {
      if (t.leben <= 0) continue;
      t.leben -= dt;
      t.vx -= t.vx * t.zieh * dt;
      t.vy -= t.vy * t.zieh * dt + t.g * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.w += t.dw * dt;
    }
  }
  function schneeStaub(x, y, n, kraft = 1, vx = 0) {
    for (let i = 0; i < mengeVon(n); i += 1) {
      const w = Math.random() * Math.PI;
      teil("schnee", x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.15, vx + Math.cos(w) * 2.6 * kraft, Math.sin(w) * 3.2 * kraft, 0.35 + Math.random() * 0.45, 0.05 + Math.random() * 0.09, "#ffffff", 9, 1.6);
    }
  }
  function halme(x, y, n) {
    for (let i = 0; i < mengeVon(n); i += 1) {
      teil("bluete", x + (Math.random() - 0.5) * 0.5, y + 0.05, (Math.random() - 0.6) * 3, 1.2 + Math.random() * 2.4, 0.45 + Math.random() * 0.4, 0.05 + Math.random() * 0.04, Math.random() < 0.55 ? "#8fd43f" : BLUETEN[(Math.random() * 5) | 0], 9, 1.4);
    }
  }
  // Was die Welle aufwirbelt: im Winter Flocken, im Sommer Blüten.
  function wellenWirbel(jahr, x, y) {
    const n = mengeVon(34);
    for (let i = 0; i < n; i += 1) {
      const w = (i / n) * TAU + Math.random() * 0.3;
      const v = 12 + Math.random() * 13;
      if (jahr) teil("flocke", x + Math.cos(w) * 0.6, y + Math.sin(w) * 0.6, Math.cos(w) * v + state.S.v * 0.6, Math.sin(w) * v, 0.45 + Math.random() * 0.5, 0.06 + Math.random() * 0.08, "#ffffff", 3, 3.4);
      else teil("bluete", x + Math.cos(w) * 0.6, y + Math.sin(w) * 0.6, Math.cos(w) * v + state.S.v * 0.6, Math.sin(w) * v, 0.45 + Math.random() * 0.5, 0.07 + Math.random() * 0.06, BLUETEN[i % 5], 4, 3.4);
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  let melodie = 0;
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "wechsel") {
        welleAb(e.jahr);
        melodie = (melodie + 1) % 5;
        const h = [1, 1.12, 1.26, 1.5, 1.33][melodie];
        if (e.jahr) ton("jahreszeiten.winter", { laut: 0.55, hoehe: h }, 20);
        else ton("jahreszeiten.sommer", { laut: 0.6, hoehe: h * 0.84 }, 20);
        state.seitTipp = 0;
        if (!e.selbst) kids()?.vibrate?.(5);
      } else if (e.art === "wurf") {
        state.stauchV += 5.5 * Math.min(1, e.d + 0.4);
        schneeStaub(e.x, e.y - 0.1, 12, 1.15, S.v * 0.35);
        ton("jahreszeiten.wurf", { laut: e.d > 2 ? 0.75 : 0.42, hoehe: e.d > 2 ? 0.8 : 1.05 }, 60);
        if (e.d > 2) state.stoss = Math.max(state.stoss, 0.35);
      } else if (e.art === "landung") {
        if (e.v > 2.4) {
          state.stauchV -= Math.min(7, e.v * 0.75);
          state.landete = state.zeit;
          if (S.jahr) schneeStaub(e.x, e.y, 5, Math.min(1, e.v / 9), S.v * 0.3);
          else halme(e.x, e.y, 4);
          ton("jahreszeiten.landung", { laut: clamp(e.v / 16, 0.12, 0.5), hoehe: S.jahr ? 0.9 : 1.15 }, 90);
        }
      } else if (e.art === "lohn") {
        state.zahlen.push({ x: e.x, y: e.y + (e.was ? 0.5 : 1.5), t0: state.zeit, was: e.was });
        if (state.zahlen.length > 6) state.zahlen.shift();
        ton(e.was ? "jahreszeiten.kristall" : "jahreszeiten.edelweiss", { laut: 0.6, hoehe: 1 + 0.06 * ((S.blumen + S.kristalle) % 6) }, 30);
        for (let i = 0; i < mengeVon(12); i += 1) {
          const w = (i / 12) * TAU;
          teil(e.was ? "flocke" : "bluete", e.x, e.y, Math.cos(w) * 4 + S.v * 0.5, Math.sin(w) * 4 + 1, 0.5 + Math.random() * 0.3, 0.07, e.was ? "#c9f4ff" : i % 3 ? "#ffffff" : "#ffd23f", 4, 2.4);
        }
        kids()?.vibrate?.(8);
      } else if (e.art === "front") {
        ton("jahreszeiten.front", { laut: 0.6, hoehe: e.jahr ? 0.85 : 1.15 }, 200);
      } else if (e.art === "sturz") sturzBild(e.wie, state.phase === "zuschauen");
    }
  }

  // Die Welle: Von der Hirtin aus wird die andere Jahreszeit.
  function welleAb(nach) {
    const S = state.S;
    // Läuft die letzte Welle noch, laufen beide: Ringe aus Sommer und Winter.
    const alt = state.welle && state.zeit - state.welle.t0 < WELLE ? state.welle : null;
    if (alt) alt.alt = null;
    state.welle = { t0: state.zeit, von: 1 - nach, nach, alt };
    state.bildJahr = nach;
    wellenWirbel(nach, S.x, S.y + 0.8);
    himmelTausch(nach);
  }

  const NASSER_TOD = { see: true, bach: true };
  // Das Ende: Sie prallt zurück, versinkt oder fällt.
  function sturzBild(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 2).
    // Die Probe gilt für die angebrochenen Schritte mit: Ihre Zeit wird voll.
    if (state.phase === "spiel") {
      const voll = K.EIN * K.TAKT_MS;
      S.ms = (Math.floor(S.ms / voll) + 1) * voll;
      gegner?.takt(state.punkte, probe(2));
    }
    state.endet = state.zeit || 1e-3;
    state.grund = wie;
    const nass = NASSER_TOD[wie], loch = wie === "spalte";
    state.verlust = {
      wie, nass, loch, t0: state.zeit, x: S.x, y: S.y, w: 0,
      vx: nass ? S.v * 0.25 : loch ? S.v * 0.45 : -2.6,
      vy: nass ? -2.2 : loch ? -5 : 5.4,
      dw: nass ? -0.8 : loch ? -3.5 : 5.2,
      ruht: false,
      bis: nass || loch ? (kern.dingBei(S.W, S.x)?.x1 ?? S.x + 1) - (loch ? 1.15 : 0.7) : 0,
    };
    state.halt = ruhig() ? 0 : HALT_MS / 1000;
    state.stoss = nass || loch ? 0.35 : 0.9;
    if (nass) {
      ton("jahreszeiten.platsch", { laut: 0.85 }, 0);
      const b = kern.boden(S.W, S.x);
      for (let i = 0; i < mengeVon(34); i += 1) teil("tropfen", S.x + (Math.random() - 0.5) * 0.9, b, (Math.random() - 0.4) * 5, 3 + Math.random() * 6.5, 0.6 + Math.random() * 0.4, 0.05 + Math.random() * 0.07, Math.random() < 0.4 ? "#ffffff" : "#7fe3ee", 16, 0.6);
    } else if (loch) ton("jahreszeiten.absturz", { laut: 0.8 }, 0);
    else {
      ton("jahreszeiten.aufprall", { laut: 0.85 }, 0);
      if (wie === "kuehe") ton("jahreszeiten.glocke", { laut: 0.7 }, 0);
      if (S.jahr) schneeStaub(S.x + 0.3, S.y + 0.8, 26, 1.7);
      else halme(S.x + 0.3, S.y + 0.4, 16);
      for (let i = 0; i < mengeVon(7); i += 1) teil("stern", S.x + 0.35, S.y + 1, (Math.random() - 0.5) * 6, 1 + Math.random() * 5, 0.6 + Math.random() * 0.3, 0.11, "#ffd23f", 7, 1);
    }
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Eine Probe für die Aufzeichnung (siehe oben). dazu: 2 nach dem Ende.
  function probe(dazu = 0) {
    const S = state.S;
    state.ziel = {
      a: Math.round(S.x * 10),
      b: Math.round((S.y - kern.boden(S.W, S.x)) * 100),
      c: S.jahr + dazu + 4 * state.maske,
    };
    state.maske = 0;
    return state.ziel;
  }

  function schrittEins(tipp) {
    const S = state.S;
    state.vor.x = S.x;
    state.vor.y = S.y;
    kern.schritt(S, tipp);
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Ein Tipp gilt in dem Schritt, in dem er geschah: Er wartet mit seiner
  // Zeit (ms auf der Spieluhr), bis die Schritte dort sind.
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      let tipp = false;
      if (state.autopilot) tipp = pilot.tippt(S, state.autopilot);
      if (state.tipps.length && state.tipps[0] <= S.ms + K.TAKT_MS) { state.tipps.shift(); tipp = true; }
      if (tipp) state.maske |= 1 << (S.tick % K.EIN);
      schrittEins(tipp);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) gegner?.takt(state.punkte, probe());
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.seitTipp += dt;
    teileTakt(dt);
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    // Stauchen und Strecken: eine kleine Feder.
    state.stauchV += (-190 * state.stauch - 17 * state.stauchV) * dt;
    state.stauch = clamp(state.stauch + state.stauchV * dt, -0.32, 0.3);
    if (laeuft) {
      if (!S.eis || !S.fest) state.schritt += dt * (1.15 + S.v * 0.105) * (S.fest ? 1 : 0.35);
      state.lehne += ((S.fest ? (S.eis ? 0.05 : 0.2 + S.v * 0.012) : clamp(-S.vy * 0.035, -0.25, 0.3)) - state.lehne) * Math.min(1, dt * 14);
      if (S.fest && S.jahr && Math.random() < dt * 16) schneeStaub(S.x - 0.2, S.y, 1, 0.45, 0);
      hinweise(S);
    } else if (state.phase === "bereit") {
      state.lehne += (0 - state.lehne) * Math.min(1, dt * 8);
      // Vor dem ersten Tipp zeigt sich die Verwandlung schon von selbst.
      if (state.demo && state.zeit >= state.demo) {
        S.jahr = 1 - S.jahr;
        S.P = S.jahr;
        S.y = S.jahr ? K.SCHNEE : 0;
        state.vor.y = S.y;
        state.stauchV += S.jahr ? 6 : -4;
        if (S.jahr) schneeStaub(S.x, S.y, 14, 1.1);
        welleAb(S.jahr);
        state.demo = state.zeit + (S.jahr ? 2.1 : 2.6);
      }
    }
    const V = state.verlust;
    if (V && !V.ruht) {
      if (V.nass) {
        V.vx *= 1 - dt * 3; V.vy += (-1.5 - V.vy) * dt * 4; V.w += V.dw * dt;
        if (Math.random() < dt * 14) teil("blase", V.x + (Math.random() - 0.5) * 0.4, V.y + 0.7, 0, 1.2, 0.7, 0.05 + Math.random() * 0.05, "#e8fbff", -1, 1);
      } else {
        V.vy -= K.G * (V.loch ? 0.8 : 0.95) * dt;
        V.w += V.dw * dt;
      }
      V.x += V.vx * dt;
      // In der Spalte bleibt sie zwischen den Wänden, im See im Becken.
      if (V.bis && V.x > V.bis) { V.x += (V.bis - V.x) * Math.min(1, dt * 14); V.vx = Math.min(V.vx, 0.2); }
      V.y += V.vy * dt;
      if (!V.nass && !V.loch) {
        const unten = kern.boden(S.W, V.x) + (S.jahr ? K.SCHNEE : 0);
        if (V.y < unten && V.vy < 0) {
          V.y = unten;
          if (V.vy < -4) { V.vy *= -0.32; V.vx *= 0.5; } else { V.vy = 0; V.vx = 0; V.ruht = true; }
          V.dw = 0;
          V.w = 1.45;
          if (S.jahr) schneeStaub(V.x, V.y, 8, 0.9); else halme(V.x, V.y, 5);
        }
      }
    }
    if (state.zahlen.length && state.zeit - state.zahlen[0].t0 > 1) state.zahlen.shift();
    kameraTakt(dt);
    haarTakt(dt);
    wetterTakt(dt);
  }

  // Was gleich zum ersten Mal kommt, steht kurz oben.
  function hinweise(S) {
    const L = S.W.z;
    for (let i = S.z0; i < L.length && L[i].x0 < S.x + 11; i += 1) {
      const z = L[i];
      if (!z.neu || state.angesagt.has(z.nr)) continue;
      const art = z.art;
      state.angesagt.add(z.nr);
      const schwer = art === "lift" || art === "bach" || art === "front";
      if (state.runden < (schwer ? 12 : 4) && HINWEIS[art]) state.ansage = { text: HINWEIS[art], t0: state.zeit };
    }
  }

  function takt(dt) {
    if (state.halt > 0) { state.halt -= dt; state.zeit += dt * 0.02; return; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Sturz läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, probe(2));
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
    vorratTakt();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // In Bildpunkten: m je Meter (so gewählt, dass eine Kachel eine ganze Zahl
  // Bildpunkte breit ist), boden, wo der Weg (ohne Schnee) liegt; links, wie
  // viele Meter vor ihr zu sehen sind. Hochkant trägt die Breite SICHT_H
  // Meter, quer SICHT_Q – so sieht niemand viel weiter voraus.
  const SICHT_H = 12.4;
  const SICHT_Q = 16;
  const KACH = 5;                 // so breit ist eine Kachel des Wegs (m)
  const FERN = { p: 0.16, u: 0.46, b: 24, hoch: 12, tief: 3, auf: 0.45 };   // die Hügel: Parallaxe, Massstab, Breite (Einheiten)
  const NAH = { p: 0.46, u: 0.8, b: 12, hoch: 4.4, tief: 3.6, auf: 0.2 };      // die Wiesen und Bäume davor; auf: so hoch über dem Weg (m)
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, mc: 30, m: 60, pw: 0, ph: 0, boden: 0, links: 2.5, hoch: false, tief: 9 };
  let camPx = 0, camPy = 0;
  const X = (x) => Math.round(x * view.m) - camPx;
  const Y = (y) => view.boden + camPy - Math.round(y * view.m);

  function buildPlatz() {
    const platz = shell.el("div", "jhz-platz");
    feld = shell.el("div", "jhz-feld");
    canvas = document.createElement("canvas");
    canvas.className = "jhz-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d", { alpha: false });
    platz.append(feld);
    return platz;
  }

  // Wie viel am unteren Bildrand frei bleiben muss (die Geste des Handys).
  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const p = document.createElement("div");
    p.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(p);
    sicherPx = p.offsetHeight || 0;
    p.remove();
    return sicherPx;
  }

  const PIXEL_MAX = 2.2e6;        // mehr Bildpunkte malt sie nie
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = Math.max(1, Math.min(shellApi.bildpunkte(cssW, cssH, 2), Math.sqrt(PIXEL_MAX / (cssW * cssH))));
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && Math.abs(dpr - view.dpr) < 0.005 && frei === view.frei && sicher === view.sicher) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.sicher = sicher;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.15;
    const mc = view.hoch ? Math.min(cssW / SICHT_H, (cssH - frei) / 15) : Math.min(cssW / SICHT_Q, (cssH - frei) / 8.6);
    view.m = Math.round(mc * dpr * KACH) / KACH;
    view.mc = view.m / dpr;
    view.links = view.hoch ? 2.55 : Math.min(3.8, cssW / view.mc * 0.23);
    view.boden = Math.round((view.hoch ? cssH * 0.635 : frei + (cssH - frei) * 0.665) * dpr);
    view.tief = (view.ph - view.boden) / view.m + 0.3;
    canvas.width = view.pw;
    canvas.height = view.ph;
    vorratLeeren();
    promptSetzen();
  }

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  // Ein Bild gleich rastern lassen (sonst täte es der Browser erst beim
  // ersten Auflegen, alles auf einmal): ein Punkt davon auf ein Hilfsblatt.
  const hilfsblatt = leinwand(1, 1).getContext("2d");
  const anwaermen = (c) => hilfsblatt.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1);

  // ---------------------------------------------------------------------------
  // Farben: fünf Stimmungen je Jahreszeit, dazwischen gemischt
  // ---------------------------------------------------------------------------
  const zahlVon = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const misch = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgba = (c, al = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${al})`;
  const FELD = ["h0", "h1", "h2", "h3", "sonne", "wolke", "alpH", "alpD", "alpS", "f1", "f2", "wald", "n1", "n2", "g", "gd", "e1", "e2", "e3", "e4", "e5", "fels", "felsD", "licht"];
  const STIMMUNG = [[
    // Sommer: Mittag, goldener Nachmittag, Abendrot, violette Sommernacht, Morgen
    ["#0b7fc2", "#3fb6de", "#a9e2dc", "#fff0bd", "#fff8d8", "#ffffff", "#fbead0", "#8d9fd0", "#ffffff", "#8ecb55", "#58a856", "#2c7f58", "#a6da48", "#6cb63c", "#86cf34", "#4a9a2c", "#c4703c", "#a35830", "#7f412b", "#5c2f28", "#3f2126", "#d9c3a4", "#9a86a0", "#fff3b8"],
    ["#1f86bb", "#6cc0c2", "#ffdf93", "#ffc65c", "#fff4bf", "#fff3d4", "#ffdca4", "#a78bb4", "#fff3da", "#c0c04a", "#86a03f", "#437a45", "#d8cf45", "#9fae36", "#b2c934", "#718f2a", "#c96a33", "#a8522b", "#833c29", "#5e2b28", "#401f27", "#e3bd8f", "#a07a90", "#ffe9a0"],
    ["#45308a", "#c5456f", "#ff7d4d", "#ffc85f", "#ffeeb2", "#ffb48f", "#ffb07e", "#7c4688", "#ffd9ba", "#b47a40", "#7a4d4b", "#4c3462", "#cf9540", "#93613f", "#c4983a", "#80602d", "#a8492f", "#87362f", "#64283a", "#471f38", "#2f1830", "#cf8a70", "#7c4a72", "#ffd98a"],
    ["#1c1759", "#5d2b8c", "#c4478b", "#ff9b6a", "#ffe0a8", "#b0669e", "#c67da6", "#4a2f7d", "#f2b9c6", "#68509a", "#463872", "#2a2458", "#7a6aa0", "#4d4680", "#7fae4a", "#47703f", "#7d3c5c", "#602d52", "#472246", "#331a3a", "#22122c", "#8f6490", "#543a70", "#ffd07a"],
    ["#3a63b8", "#8ea6e0", "#ffc0a6", "#ffe9b0", "#fff6d8", "#fff0ea", "#ffd9c0", "#8d8ac8", "#fff4ee", "#86bf78", "#5a9a74", "#336f64", "#a8cf6a", "#74a85a", "#93cc4e", "#529444", "#b8674c", "#965040", "#733b3a", "#532b33", "#3a1f2a", "#dcb8a8", "#9080a8", "#fff0b0"],
  ], [
    // Winter: blaue Mondnacht, Nordlicht, violette Sternennacht, Eisnacht, Wintermorgen
    ["#070f3c", "#14347f", "#3f7cc8", "#b4dbfb", "#f6faff", "#8fb2ea", "#e8f2ff", "#5b77bd", "#ffffff", "#8db0e8", "#5a7dc3", "#1e3a80", "#c2d8fa", "#8bade2", "#f8fcff", "#b3ccf4", "#4d4f90", "#3b3c78", "#2c2c60", "#1f1f4a", "#141536", "#7f8cc8", "#454f90", "#ffcf7a"],
    ["#030a26", "#093550", "#16807c", "#8cf0c8", "#f2fff9", "#5fb8b0", "#d2f2ec", "#2d6884", "#ffffff", "#6cb4bf", "#3a7c96", "#0d3852", "#a9e0de", "#69b0bc", "#f2fffc", "#a0dadd", "#2f5a76", "#234764", "#1a3550", "#12263e", "#0b1a2c", "#6b9fb4", "#2f5a78", "#ffd98c"],
    ["#0b0630", "#2a1a72", "#6748be", "#cdb4ff", "#fbf4ff", "#a68be6", "#ece2ff", "#6550b0", "#ffffff", "#9a86de", "#6450b0", "#261c66", "#cdbffb", "#9a88de", "#fbf8ff", "#c6b6f4", "#55408e", "#423074", "#31235c", "#231946", "#171032", "#8a78c8", "#4b3c90", "#ffc983"],
    ["#02172e", "#065478", "#259fc0", "#ccfaff", "#f4ffff", "#7fd4e8", "#dff8ff", "#3f8db4", "#ffffff", "#7cc9e0", "#3f92b6", "#0b3f62", "#b8eefa", "#74c4de", "#f4feff", "#a4e2f2", "#2c6488", "#215070", "#183c58", "#102b42", "#0a1d30", "#78b4d0", "#336a90", "#ffd890"],
    ["#1b2a70", "#6664b6", "#d695c4", "#ffd2cd", "#fff6f0", "#f0b8d4", "#ffe4e6", "#8a78c0", "#ffffff", "#b8a0dc", "#8070bc", "#3c3880", "#e2ccf0", "#ae98d8", "#fff6fa", "#dcbce6", "#6a5494", "#54417c", "#403062", "#2e234c", "#1f1836", "#a48cc4", "#604c94", "#ffcf90"],
  ]].map((zeit) => zeit.map((l) => l.map(zahlVon)));
  // Wie viele Sterne, wie viel Nordlicht, wie gross die Sonne über dem Horizont (0 … 1).
  const STERNE = [0.8, 1, 1, 0.75, 0.25];
  const NORDLICHT = [0.72, 1, 0.7, 0.9, 0.12];
  const SONNE_HOCH = [0.78, 0.6, 0.27, 0.42, 0.62];
  const WOLKEN = [0.12, 0.42, 0.93, 0.3, 0.02, 0.54];
  const stimmungBei = (x) => kern.stufen([[0, 0], [130, 0.15], [330, 1], [620, 2], [960, 3], [1450, 4], [2100, 5], [3000, 6]], x);
  const zwischen = (l, n) => { const a = Math.floor(n) % 5, k = n - Math.floor(n); return lerp(l[a], l[(a + 1) % 5], k); };
  const farbCache = new Map();
  function farben(jahr, n) {
    const q = Math.round(n * 12);
    const key = q * 2 + jahr;
    let P = farbCache.get(key);
    if (P) return P;
    const a = Math.floor(q / 12) % 5, k = q / 12 - Math.floor(q / 12);
    const A = STIMMUNG[jahr][a], B = STIMMUNG[jahr][(a + 1) % 5];
    P = { jahr, n: q / 12, roh: {} };
    FELD.forEach((f, i) => { const c = misch(A[i], B[i], k); P.roh[f] = c; P[f] = rgba(c); });
    P.al = (f, al) => rgba(P.roh[f], al);
    P.zu = (f, f2, u) => rgba(misch(P.roh[f], P.roh[f2], u));
    P.hell = (f, u) => rgba(misch(P.roh[f], [255, 255, 255], u));
    P.dunkel = (f, u) => rgba(misch(P.roh[f], [20, 10, 50], u));
    farbCache.set(key, P);
    return P;
  }

  // ---------------------------------------------------------------------------
  // Kleine Malhilfen
  // ---------------------------------------------------------------------------
  function poly(c, pts, farbe) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  function kreis(c, x, y, r, farbe) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  function oval(c, x, y, a, b, w, farbe) {
    c.beginPath();
    c.ellipse(x, y, a, b, w, 0, TAU);
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  function strich(c, pts, breite, farbe) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineWidth = breite;
    c.strokeStyle = farbe;
    c.stroke();
  }
  function rund(c, x, y, w, h, r, farbe) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  const glatt = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };

  // ---------------------------------------------------------------------------
  // Der Himmel: Sonne mit Strahlen – oder Mond, Sterne, Nordlicht –, die Alpen
  // ---------------------------------------------------------------------------
  // Als Liste kleiner Schritte, damit während der Runde nie alles auf einmal
  // gemalt wird (vorratTakt).
  function himmelSchritte(jahr, n) {
    const w = view.pw, h = Math.min(view.ph, Math.round(view.boden + 1.4 * view.m));
    const c = leinwand(w, h);
    const x = c.getContext("2d", { alpha: false });
    const P = farben(jahr, n);
    const G = view.boden;                   // die Linie des Wegs
    const oben = view.frei * view.dpr;
    const u = Math.min(w, (G - oben) * 1.05);    // das Mass für alles hier
    const sx = w * (view.hoch ? 0.69 : 0.7);
    const sr = u * (view.hoch ? 0.115 : 0.1);
    const sy = lerp(G - u * 0.52, oben + sr * 1.7, zwischen(SONNE_HOCH, n));
    const rnd = kern.wuerfel(4711);
    const S = [];
    S.push(() => {
      const gr = x.createLinearGradient(0, 0, 0, G * 0.93);
      gr.addColorStop(0, P.h0);
      gr.addColorStop(0.42, P.h1);
      gr.addColorStop(0.75, P.h2);
      gr.addColorStop(1, P.h3);
      x.fillStyle = gr;
      x.fillRect(0, 0, w, h);
    });
    if (!jahr) {
      // Die Strahlen des Plakats: breite Keile aus der Sonne.
      S.push(() => {
        const R = Math.hypot(w, h) * 1.05;
        const gr = x.createRadialGradient(sx, sy, sr, sx, sy, R * 0.75);
        gr.addColorStop(0, P.al("sonne", 0.55));
        gr.addColorStop(0.35, P.al("sonne", 0.22));
        gr.addColorStop(1, P.al("sonne", 0.02));
        x.fillStyle = gr;
        x.beginPath();
        const k = 22;
        for (let i = 0; i < k; i += 1) {
          const a = (i / k) * TAU + 0.07;
          x.moveTo(sx, sy);
          x.lineTo(sx + Math.cos(a) * R, sy + Math.sin(a) * R);
          x.lineTo(sx + Math.cos(a + TAU / k / 2) * R, sy + Math.sin(a + TAU / k / 2) * R);
        }
        x.fill();
      });
      S.push(() => {
        for (const [k, al] of [[2.5, 0.16], [1.85, 0.24], [1.36, 0.42]]) kreis(x, sx, sy, sr * k, P.al("sonne", al));
        kreis(x, sx, sy, sr, P.sonne);
      });
    } else {
      S.push(() => {
        const zahl = Math.round(230 * zwischen(STERNE, n));
        const d = view.dpr;
        for (let i = 0; i < zahl; i += 1) {
          const px = rnd() * w, py = Math.pow(rnd(), 1.25) * G * 0.8, gross = rnd() < 0.09;
          x.fillStyle = `rgba(255,255,255,${(0.3 + 0.7 * rnd()).toFixed(2)})`;
          if (gross) {
            const r = (2.2 + 2.4 * rnd()) * d;
            poly(x, [px, py - r, px + r * 0.22, py - r * 0.22, px + r, py, px + r * 0.22, py + r * 0.22, px, py + r, px - r * 0.22, py + r * 0.22, px - r, py, px - r * 0.22, py - r * 0.22]);
            x.fill();
          } else { const r = (0.7 + rnd() * 0.8) * d; x.fillRect(px, py, r, r); }
        }
      });
      // Das Nordlicht: gefaltete Vorhänge, unten hell, nach oben verblassend.
      // Klein gerechnet und weich vergrössert.
      const stark = zwischen(NORDLICHT, n);
      if (stark > 0.04) {
        const q = 5 * view.dpr, lw = Math.ceil(w / q), lh = Math.ceil(G * 0.75 / q);
        const klein = leinwand(lw, lh);
        const kx = klein.getContext("2d");
        const bild = kx.createImageData(lw, lh);
        const D = bild.data;
        const LICHT = [["#58ffb0", 0.44, 0.34, 1], ["#39d8e6", 0.33, 0.27, 2.1], ["#b070ff", 0.25, 0.28, 3.4]];
        for (const [farbe, yy, hoch, f] of LICHT) S.push(() => {
          const F = zahlVon(farbe);
          for (let px = 0; px < lw; px += 1) {
            const u0 = px / lw;
            const y0 = G / q * (yy + 0.07 * Math.sin(u0 * 5.1 + f * 2) + 0.035 * Math.sin(u0 * 13 + f * 5));
            const fa = 0.55 + 0.45 * Math.sin(u0 * 46 + 3 * Math.sin(u0 * 9 + f));
            const hh = G / q * hoch * (0.65 + 0.35 * Math.sin(u0 * 17 + f));
            const al = stark * 0.95 * fa * (0.45 + 0.55 * Math.sin(u0 * Math.PI));
            for (let py = Math.max(0, Math.floor(y0 - hh)); py < Math.min(lh, y0 + 4); py += 1) {
              const k = (y0 - py) / hh;
              const s1 = k < 0 ? Math.max(0, 1 + k * hh / 4) : (1 - k) * (1 - k);
              const st = al * s1 * 255, i = (py * lw + px) * 4, weiss = Math.max(0, 0.5 - k * 3);
              // Vormultipliziert gedacht: hellste Farbe gewinnt, Deckung summiert.
              const alt = D[i + 3], neu = Math.min(235, alt + st), t = neu > 0 ? st / (alt + st || 1) : 0;
              D[i] += (F[0] + (255 - F[0]) * weiss - D[i]) * t;
              D[i + 1] += (F[1] + (255 - F[1]) * weiss - D[i + 1]) * t;
              D[i + 2] += (F[2] + (255 - F[2]) * weiss - D[i + 2]) * t;
              D[i + 3] = neu;
            }
          }
        });
        S.push(() => {
          kx.putImageData(bild, 0, 0);
          x.imageSmoothingEnabled = true;
          x.imageSmoothingQuality = "high";
          x.drawImage(klein, 0, 0, lw, lh, 0, 0, lw * q, lh * q);
        });
      }
      S.push(() => {
        for (const [k, al] of [[3.1, 0.05], [2.25, 0.08], [1.55, 0.13]]) kreis(x, sx, sy, sr * k, P.al("sonne", al));
        kreis(x, sx, sy, sr, P.sonne);
        for (const [a, b, r] of [[-0.35, -0.25, 0.24], [0.28, 0.12, 0.3], [-0.12, 0.45, 0.16], [0.35, -0.45, 0.13], [-0.55, 0.22, 0.1]]) kreis(x, sx + a * sr, sy + b * sr, r * sr, P.al("h2", 0.28));
      });
    }
    // Wolkenbänke: unten flach, wie gestempelt.
    S.push(() => {
      const w0 = kern.wuerfel(77);
      for (let i = 0; i < 6; i += 1) {
        const cx = w * (0.02 + 0.98 * WOLKEN[i]), cy = lerp(oben, G, 0.08 + 0.36 * w0()), s = u * (0.07 + 0.075 * w0());
        const b = s * (1.6 + w0());
        x.fillStyle = P.al("wolke", jahr ? 0.24 : 0.84);
        x.save();
        x.beginPath();
        x.rect(cx - b * 2, cy - s * 3, b * 4, s * 3);
        x.clip();
        x.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const q = k / 5, r = s * (0.38 + 0.62 * Math.sin(q * Math.PI)) * (0.8 + 0.4 * w0());
          x.moveTo(cx + (q - 0.5) * b * 1.7 + r, cy);
          x.arc(cx + (q - 0.5) * b * 1.7, cy, r, 0, TAU);
        }
        x.fill();
        x.restore();
        x.fillStyle = P.al("h2", jahr ? 0.18 : 0.35);
        x.fillRect(cx - b * 0.75, cy - s * 0.12, b * 1.5, s * 0.12);
      }
    });
    // Zwei Ketten Alpen: hinten blass, vorn klar, Licht links, Schatten rechts.
    S.push(() => alpen(x, P, w, G, u, 0));
    S.push(() => alpen(x, P, w, G, u, 1));
    S.push(() => {
      // Dunst am Fuss der Berge.
      const gr = x.createLinearGradient(0, G - u * 0.34, 0, G - u * 0.08);
      gr.addColorStop(0, P.al("h3", 0));
      gr.addColorStop(1, P.al("h3", jahr ? 0.55 : 0.75));
      x.fillStyle = gr;
      x.fillRect(0, G - u * 0.34, w, u * 0.34 + 1.4 * view.m);
    });
    return { c, n, jahr, schritte: S };
  }

  // Eine Bergkette. Dieselben Formen in beiden Jahreszeiten – nur Farbe und
  // Schnee wechseln.
  function alpen(x, P, w, G, u, kette) {
    const jahr = P.jahr;
    const rnd = kern.wuerfel(kette ? 91 : 23);
    const fuss = G + 0.2 * view.m;
    const L = [];
    const breit = u * (kette ? 0.62 : 0.5);
    const zahl = Math.ceil(w / (breit * 0.52)) + 1;
    for (let i = 0; i < zahl; i += 1) {
      L.push({ x: (i - 0.2 + (rnd() - 0.5) * 0.35) * breit * 0.52, h: u * (kette ? 0.34 + 0.2 * rnd() : 0.52 + 0.17 * rnd()), b: breit * (0.85 + 0.4 * rnd()), z: rnd() * 1000 });
    }
    // Der eine Berg, den jeder kennt.
    if (kette) L.push({ x: w * (view.hoch ? 0.27 : 0.33), h: u * 0.735, b: u * 0.72, z: 5, horn: true });
    const blass = kette ? 0 : 0.42;
    const ton = (f, z = 0) => rgba(misch(misch(P.roh[f], P.roh.h2, blass), [255, 255, 255], z));
    for (const B of L) {
      const r = kern.wuerfel(Math.floor(B.z * 97) + 3);
      const gx = B.x, gy = fuss - B.h, hb = B.b;
      // Umriss: links hinauf, rechts hinab, gezackt.
      const li = [], re = [], gr = [];
      const n = 9;
      for (let i = 0; i <= n; i += 1) {
        const k = i / n;
        const zack = i === 0 || i === n ? 0 : (r() - 0.5) * 0.09;
        let l = Math.pow(k, 1.12), q = Math.pow(k, 1.05);
        if (B.horn) { l = k < 0.4 ? k * 0.42 : 0.168 + (k - 0.4) * 1.3; q = k < 0.45 ? k * 0.62 : 0.28 + (k - 0.45) * 1.25; }
        li.push(gx - hb * (l * 0.62 + zack), gy + B.h * k);
        re.push(gx + hb * (q * 0.62 + (i === 0 || i === n ? 0 : (r() - 0.5) * 0.09)), gy + B.h * k);
        gr.push(gx + hb * ((B.horn ? 0.07 : 0.05) * k * 2 + (i % 2 ? 0.055 : -0.035) * (i ? 1 : 0)), gy + B.h * k);
      }
      const rueck = (a) => { const o = []; for (let i = a.length - 2; i >= 0; i -= 2) o.push(a[i], a[i + 1]); return o; };
      poly(x, [...gr, ...rueck(re)], ton("alpD"));
      poly(x, [...li, ...rueck(gr)], ton("alpH"));
      // Schnee: im Sommer nur oben und in Rinnen, im Winter fast ganz.
      const bis = jahr ? 0.86 : B.horn ? 0.42 : 0.3;
      const hell = [gx, gy], dunkel = [gx, gy];
      const m = 7;
      for (let i = 1; i <= m; i += 1) {
        const k = (i / m) * bis, j = Math.min(n - 1, Math.floor(k * n)), f = k * n - j;
        const lx = lerp(li[j * 2], li[j * 2 + 2], f), rx = lerp(re[j * 2], re[j * 2 + 2], f);
        hell.push(lx, gy + B.h * k);
        dunkel.push(rx, gy + B.h * k);
      }
      const uy = gy + B.h * bis;
      const zick = (von, bisX) => {
        const o = [];
        const t = 6;
        for (let i = 1; i < t; i += 1) o.push(lerp(von, bisX, i / t), uy + (i % 2 ? 1 : -1.5) * B.h * (jahr ? 0.055 : 0.05) * (0.6 + r() * 0.8));
        return o;
      };
      const gm = Math.floor(bis * n);
      const gx2 = lerp(gr[gm * 2], gr[Math.min(n, gm + 1) * 2], bis * n - gm);
      const grat = [];
      for (let i = gm; i >= 1; i -= 1) grat.push(gr[i * 2], gr[i * 2 + 1]);
      poly(x, [...hell, ...zick(hell[hell.length - 2], gx2), gx2, uy, ...grat], ton("alpS"));
      poly(x, [...dunkel, ...zick(dunkel[dunkel.length - 2], gx2), gx2, uy, ...grat], rgba(misch(misch(P.roh.alpS, P.roh.alpD, 0.5), P.roh.h2, blass)));
      if (B.horn) {
        // Alpenglühen auf der Kante.
        x.lineJoin = "round";
        strich(x, li.slice(0, 12), Math.max(1.5, u * 0.004), rgba(misch(P.roh.sonne, P.roh.alpH, 0.2), 0.9));
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Häuser, Tannen, Bäume – für Hügel und Wiesen, in Einheiten, y nach oben
  // ---------------------------------------------------------------------------
  function tanne(c, x, y, h, P, dunst, rnd) {
    const f = (k, z = 0) => rgba(misch(misch(P.roh[k], P.roh.h3, dunst), [255, 255, 255], z));
    const st = 4;
    poly(c, [x - h * 0.03, y, x + h * 0.03, y, x + h * 0.03, y + h * 0.2, x - h * 0.03, y + h * 0.2], f("felsD"));
    for (let i = 0; i < st; i += 1) {
      const u = y + h * (0.12 + i * 0.2), b = h * (0.27 - i * 0.05), o = u + h * 0.34;
      poly(c, [x - b, u, x, u - h * 0.03, x + b, u, x + b * 0.12, o, x - b * 0.12, o], f("wald"));
      poly(c, [x, u - h * 0.03, x + b, u, x + b * 0.12, o, x, o], rgba(misch(misch(P.roh.wald, [10, 8, 50], 0.22), P.roh.h3, dunst)));
      if (P.jahr) poly(c, [x - b * 0.96, u + h * 0.012, x - b * 0.45, u + h * 0.035, x - b * 0.1, u + h * 0.02, x + b * 0.4, u + h * 0.045, x + b * 0.75, u + h * 0.012, x + b * 0.1, o, x - b * 0.12, o], f("alpS"));
    }
    void rnd;
  }
  function laubbaum(c, x, y, h, P, dunst) {
    const f = (k, z = 0) => rgba(misch(misch(P.roh[k], P.roh.h3, dunst), [255, 255, 255], z));
    c.lineCap = "round";
    strich(c, [x, y, x, y + h * 0.5], h * 0.07, f("e3"));
    if (P.jahr) {
      for (const [a, b, d, e] of [[0, 0.35, -0.24, 0.72], [0, 0.42, 0.26, 0.78], [0, 0.45, -0.06, 0.98], [-0.12, 0.54, -0.34, 0.56], [0.13, 0.6, 0.36, 0.6], [-0.03, 0.7, 0.14, 0.94], [-0.17, 0.64, -0.2, 0.9]]) strich(c, [x + a * h, y + b * h, x + d * h, y + e * h], h * 0.032, f("e3"));
      for (const [a, b] of [[-0.24, 0.72], [0.26, 0.78], [-0.06, 0.98], [-0.34, 0.56], [0.36, 0.6]]) oval(c, x + a * h, y + b * h + h * 0.02, h * 0.07, h * 0.026, 0, f("alpS"));
    } else {
      for (const [a, b, r] of [[-0.2, 0.62, 0.2], [0.2, 0.66, 0.21], [0, 0.86, 0.23], [0, 0.6, 0.24]]) kreis(c, x + a * h, y + b * h, r * h, f("n2"));
      for (const [a, b, r] of [[-0.24, 0.68, 0.13], [0.13, 0.74, 0.13], [-0.06, 0.93, 0.14]]) kreis(c, x + a * h, y + b * h, r * h, f("n1"));
    }
  }
  function chalet(c, x, y, b, P, dunst, art) {
    const f = (r) => rgba(misch(r, P.roh.h3, dunst));
    const holz = P.jahr ? [92, 62, 92] : [150, 86, 48], hell = P.jahr ? [196, 206, 240] : [250, 236, 210];
    const h = b * 0.62;
    // Sockel, Wand, Laube, Dach.
    poly(c, [x - b / 2, y, x + b / 2, y, x + b / 2, y + h * 0.38, x - b / 2, y + h * 0.38], f(hell));
    poly(c, [x - b / 2, y + h * 0.38, x + b / 2, y + h * 0.38, x + b / 2, y + h * 0.7, x, y + h * 1.2, x - b / 2, y + h * 0.7], f(holz));
    const lic = P.jahr ? P.roh.licht : [120, 170, 200];
    for (const [a, q] of [[-0.3, 0.1], [0, 0.1], [0.3, 0.1], [-0.27, 0.48], [0, 0.48], [0.27, 0.48], [0, 0.82]]) {
      c.fillStyle = rgba(P.jahr ? lic : misch(lic, P.roh.h3, dunst));
      c.fillRect(x + a * b - b * 0.055, y + q * h, b * 0.11, h * 0.17);
      if (!P.jahr && q > 0.3 && q < 0.6) { c.fillStyle = f([224, 52, 52]); c.fillRect(x + a * b - b * 0.08, y + q * h - h * 0.05, b * 0.16, h * 0.06); }
    }
    const dach = P.jahr ? P.roh.alpS : art ? [176, 66, 50] : [112, 70, 58];
    poly(c, [x - b * 0.64, y + h * 0.6, x, y + h * 1.3, x + b * 0.64, y + h * 0.6, x + b * 0.64, y + h * (P.jahr ? 0.74 : 0.69), x, y + h * (P.jahr ? 1.5 : 1.4), x - b * 0.64, y + h * (P.jahr ? 0.74 : 0.69)], f(dach));
    if (P.jahr) {
      // Rauch aus dem Kamin.
      poly(c, [x + b * 0.2, y + h * 1.1, x + b * 0.3, y + h * 1.05, x + b * 0.3, y + h * 1.42, x + b * 0.2, y + h * 1.42], f(holz));
      for (let i = 0; i < 4; i += 1) kreis(c, x + b * (0.27 + i * 0.09), y + h * (1.55 + i * 0.17), b * (0.05 + i * 0.022), P.al("alpS", 0.34 - i * 0.06));
    }
  }
  function kirche(c, x, y, h, P, dunst) {
    const f = (r) => rgba(misch(r, P.roh.h3, dunst));
    const wand = P.jahr ? [206, 214, 246] : [255, 248, 232], schatten = P.jahr ? [140, 150, 206] : [214, 196, 190];
    const dach = P.jahr ? P.roh.alpS : [178, 62, 48];
    poly(c, [x, y, x + h * 0.62, y, x + h * 0.62, y + h * 0.3, x, y + h * 0.3], f(wand));
    poly(c, [x - h * 0.02, y + h * 0.28, x + h * 0.66, y + h * 0.28, x + h * 0.56, y + h * 0.48, x + h * 0.05, y + h * 0.48], f(dach));
    poly(c, [x - h * 0.2, y, x, y, x, y + h * 0.62, x - h * 0.2, y + h * 0.62], f(wand));
    poly(c, [x - h * 0.06, y, x, y, x, y + h * 0.62, x - h * 0.06, y + h * 0.62], f(schatten));
    poly(c, [x - h * 0.23, y + h * 0.6, x + h * 0.03, y + h * 0.6, x - h * 0.1, y + h], f(dach));
    kreis(c, x - h * 0.13, y + h * 0.5, h * 0.045, f(P.jahr ? P.roh.licht : [250, 200, 70]));
    c.fillStyle = rgba(P.jahr ? P.roh.licht : misch([110, 150, 190], P.roh.h3, dunst));
    for (let i = 0; i < 3; i += 1) { c.beginPath(); c.arc(x + h * (0.14 + i * 0.17), y + h * 0.17, h * 0.035, 0, Math.PI); c.rect(x + h * (0.105 + i * 0.17), y + h * 0.08, h * 0.07, h * 0.09); c.fill(); }
  }

  // ---------------------------------------------------------------------------
  // Die Hügel (fern) und die Wiesen (nah) – Kacheln mit eigener Parallaxe
  // ---------------------------------------------------------------------------
  const ORTE = ["alp", "see", "dorf", "pass", "gletscher"];
  const ortBei = (x) => ORTE[x < 110 ? 0 : x < 260 ? 1 : x < 470 ? 2 : x < 760 ? 3 : 4 - (Math.floor((x - 760) / 260) % 5)] || "alp";
  const hHinten = (u) => 5.3 + 1.7 * Math.sin(u * 0.137 + 1) + 0.8 * Math.sin(u * 0.31 + 2.3);
  const hVorn = (u) => 2.7 + 1.0 * Math.sin(u * 0.19 + 0.5) + 0.45 * Math.sin(u * 0.53);
  const hNah = (u) => 0.95 + 0.3 * Math.sin(u * 0.43 + 0.9) + 0.14 * Math.sin(u * 1.1);

  function huegelForm(c, u0, u1, f, unten, farbe) {
    c.beginPath();
    c.moveTo(u0, unten);
    for (let u = u0; u <= u1 + 0.01; u += 0.5) c.lineTo(u, f(u));
    c.lineTo(u1, unten);
    c.closePath();
    c.fillStyle = farbe;
    c.fill();
  }

  function fernKachel(i, jahr) {
    const e = FERN.u * view.m;
    const w = Math.round(FERN.b * e), h = Math.round((FERN.hoch + FERN.tief) * e);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const wx = (i + 0.5) * w / view.m / FERN.p;
    const P = farben(jahr, stimmungBei(wx));
    const ort = ortBei(wx);
    const u0 = i * FERN.b;
    x.setTransform(w / FERN.b, 0, 0, -e, -u0 * w / FERN.b, FERN.hoch * e);
    const rnd = kern.wuerfel(9000 + i * 7);
    const D = 0.3;
    const f = (k, d = D) => P.zu(k, "h3", d);
    // Von Rand zu Rand gemischt: So stossen die Kacheln ohne Kante aneinander.
    const PL = farben(jahr, stimmungBei(i * w / view.m / FERN.p)), PR = farben(jahr, stimmungBei((i + 1) * w / view.m / FERN.p));
    const quer = (k, d) => { const gr = x.createLinearGradient(u0, 0, u0 + FERN.b, 0); gr.addColorStop(0, PL.zu(k, "h3", d)); gr.addColorStop(1, PR.zu(k, "h3", d)); return gr; };
    const viaD = (n) => n === "pass" || n === "gletscher";
    // Hinten: helle Matten mit Wald und Felsbändern.
    huegelForm(x, u0 - 1, u0 + FERN.b + 1, hHinten, -4, quer("f1", 0.38));
    const hell = P.jahr ? "alpS" : "n1";
    for (let k = -1; k < 4; k += 1) {
      const u = u0 + k * 8 + 2.5;
      poly(x, [u, hHinten(u) - 0.1, u + 4.5, hHinten(u + 4.5) - 0.1, u + 3, hHinten(u + 3) - 1.5, u + 1, hHinten(u + 1) - 0.9], quer(hell, 0.42));
    }
    for (let k = 0; k < 15; k += 1) {
      const u = Math.floor(rnd() * FERN.b * 2) / 2 + u0;
      if (u < u0 + 1.2 || u > u0 + FERN.b - 1.2) continue;
      const hh = 1.1 + rnd() * 0.7;
      tanne(x, u, hHinten(u) - 0.3 - rnd() * 1.1, hh, P, 0.42, rnd);
    }
    if (viaD(ort)) {
      viadukt(x, u0, P, ort, rnd);
      // Wo die Bahn anfängt oder aufhört, verschwindet sie im Tunnel.
      const nb = (n) => ortBei((i + n + 0.5) * w / view.m / FERN.p);
      for (const [n, q] of [[-1, 0], [1, FERN.b]]) {
        if (viaD(nb(n))) continue;
        const u = u0 + q, v = q ? -1 : 1;
        x.beginPath(); x.moveTo(u - v * 2, -4); x.lineTo(u - v * 2, 7.6); x.quadraticCurveTo(u + v * 2.4, 7.7, u + v * 3.6, 5.6); x.quadraticCurveTo(u + v * 4.6, 3, u + v * 6.2, -4); x.closePath(); x.fillStyle = quer("f1", 0.3); x.fill();
        x.beginPath(); x.ellipse(u + v * 3.35, 5.15, 0.75, 1.75, 0, 0, Math.PI); x.fillStyle = P.dunkel("e4", 0.3); x.fill();
      }
    }
    else if (ort === "see") {
      // Der See im Tal: Segel im Sommer, zugefroren im Winter.
      x.fillStyle = P.jahr ? f("alpS", 0.25) : "rgba(74,190,214,1)";
      x.beginPath();
      x.moveTo(u0 + 0.6, 1); x.quadraticCurveTo(u0 + 1.4, 3.5, u0 + 4.5, 3.5); x.lineTo(u0 + FERN.b - 4.5, 3.5); x.quadraticCurveTo(u0 + FERN.b - 1.4, 3.5, u0 + FERN.b - 0.6, 1);
      x.closePath();
      x.fill();
      x.fillStyle = P.jahr ? P.al("h1", 0.25) : "rgba(255,255,255,0.4)";
      for (let k = 0; k < 9; k += 1) x.fillRect(u0 + 3.5 + rnd() * (FERN.b - 9), 2.2 + rnd() * 1.2, 1 + rnd() * 2.4, 0.05);
      if (!P.jahr) for (const q of [5.5, 14.5]) {
        poly(x, [u0 + q - 0.55, 2.85, u0 + q + 0.55, 2.85, u0 + q + 0.38, 2.62, u0 + q - 0.38, 2.62], "#b2432f");
        poly(x, [u0 + q, 2.95, u0 + q, 4.5, u0 + q + 0.8, 3.0], "#ffffff");
        poly(x, [u0 + q - 0.08, 2.95, u0 + q - 0.08, 4.1, u0 + q - 0.55, 3.0], "#ffe2c0");
      }
    }
    // Vorn: dunklere Hügel mit Häusern.
    huegelForm(x, u0 - 1, u0 + FERN.b + 1, hVorn, -4, quer("f2", 0.24));
    if (P.jahr) huegelForm(x, u0 - 1, u0 + FERN.b + 1, (u) => hVorn(u) - 0.25 - 0.2 * Math.sin(u * 1.3), -4, quer("f2", 0.12));
    const leute = ort === "dorf" ? 7 : ort === "gletscher" ? 0 : ort === "see" ? 3 : 2;
    if (ort === "dorf") kirche(x, u0 + 11.5, hVorn(u0 + 11.5) - 0.3, 4.3, P, 0.12);
    for (let k = 0; k < leute; k += 1) {
      const u = u0 + 2 + (k + 0.5 * rnd()) * (FERN.b - 4) / Math.max(1, leute);
      if (ort === "dorf" && Math.abs(u - u0 - 12) < 2.6) continue;
      chalet(x, u, hVorn(u) - 0.35, 1.5 + rnd() * 0.6, P, 0.12, rnd() < 0.5);
    }
    for (let k = 0; k < 13; k += 1) {
      const u = u0 + 1.2 + rnd() * (FERN.b - 2.4);
      if (rnd() < 0.7) tanne(x, u, hVorn(u) - 0.5 - rnd() * 0.9, 1.5 + rnd() * 0.9, P, 0.2, rnd);
    }
    return c;
  }

  // Die rote Bahn auf dem Viadukt – am Pass und beim Gletscher.
  function viadukt(c, u0, P, ort, rnd) {
    const f = (r, d = 0.24) => rgba(misch(r, P.roh.h3, d));
    const stein = P.jahr ? [138, 146, 204] : [206, 178, 150], dunkel = P.jahr ? [92, 100, 168] : [160, 126, 120];
    const oben = 5.15;
    c.fillStyle = f(stein);
    c.beginPath();
    c.rect(u0, oben - 0.55, FERN.b, 0.55);
    for (let k = 0; k < 9; k += 1) {
      const u = u0 + k * (FERN.b / 8);
      c.rect(u - 0.32, 0, 0.64, oben - 0.5);
    }
    c.fill();
    c.fillStyle = f(dunkel);
    for (let k = 0; k < 9; k += 1) { const u = u0 + k * (FERN.b / 8); c.fillRect(u + 0.08, 0, 0.24, oben - 0.5); }
    c.fillStyle = f(stein);
    for (let k = 0; k < 8; k += 1) {
      const u = u0 + (k + 0.5) * (FERN.b / 8);
      c.beginPath();
      c.moveTo(u - 1.5, oben - 0.4);
      c.lineTo(u + 1.5, oben - 0.4);
      c.lineTo(u + 1.5, oben - 1.75);
      c.arc(u, oben - 1.75, 1.18, 0, Math.PI, false);
      c.lineTo(u - 1.5, oben - 1.75);
      c.closePath();
      c.fill("evenodd");
    }
    if (P.jahr) { c.fillStyle = f([255, 255, 255], 0.1); c.fillRect(u0, oben, FERN.b, 0.16); }
    if (ort === "pass" || rnd() < 0.5) {
      for (let k = 0; k < 4; k += 1) {
        const u = u0 + 5 + k * 3.35;
        rund(c, u, oben + 0.18, 3.15, 1.25, 0.18, f([222, 44, 48], 0.06));
        c.fillStyle = P.jahr ? rgba(P.roh.licht) : "#fdf3dc";
        for (let j = 0; j < 4; j += 1) c.fillRect(u + 0.3 + j * 0.7, oben + 0.72, 0.46, 0.4);
        c.fillStyle = P.jahr ? "#ffffff" : "#e8e2dc";
        c.fillRect(u + 0.08, oben + 1.36, 3, P.jahr ? 0.2 : 0.1);
      }
    }
  }

  function nahKachel(i, jahr) {
    const e = NAH.u * view.m;
    const w = Math.round(NAH.b * e), tief = NAH.tief, h = Math.round((NAH.hoch + tief) * e);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const wx = (i + 0.5) * w / view.m / NAH.p;
    const P = farben(jahr, stimmungBei(wx));
    const ort = ortBei(wx);
    const u0 = i * NAH.b;
    x.setTransform(w / NAH.b, 0, 0, -e, -u0 * w / NAH.b, NAH.hoch * e);
    const rnd = kern.wuerfel(31000 + i * 13);
    const kahl = ort === "gletscher" || ort === "pass";
    const zahl = kahl ? 2 : 3;
    for (let k = 0; k < zahl; k += 1) {
      const u = u0 + 1.6 + (k + rnd() * 0.7) * (NAH.b - 3.2) / zahl;
      const hh = (kahl ? 1.4 : 1.8) + rnd() * (kahl ? 0.7 : 1.2);
      if (rnd() < (kahl ? 0.9 : 0.6)) tanne(x, u, hNah(u) - 0.25, hh, P, 0.3, rnd);
      else laubbaum(x, u, hNah(u) - 0.2, hh * 0.85, P, 0.26);
    }
    // Die Matte: hell oben, nach unten satter.
    const PL = farben(jahr, stimmungBei(i * w / view.m / NAH.p)), PR = farben(jahr, stimmungBei((i + 1) * w / view.m / NAH.p));
    const quer = x.createLinearGradient(u0, 0, u0 + NAH.b, 0);
    quer.addColorStop(0, PL.zu("n1", "h3", 0.16));
    quer.addColorStop(1, PR.zu("n1", "h3", 0.16));
    huegelForm(x, u0 - 1, u0 + NAH.b + 1, hNah, -tief - 1, quer);
    const gr = x.createLinearGradient(0, 1.4, 0, -1.2);
    gr.addColorStop(0, jahr ? "rgba(74,96,190,0)" : "rgba(38,110,30,0)");
    gr.addColorStop(1, jahr ? "rgba(74,96,190,0.4)" : "rgba(38,110,30,0.5)");
    x.fillStyle = gr;
    x.fill();
    if (jahr) {
      for (let k = 0; k < 5; k += 1) {
        const u = u0 + rnd() * (NAH.b - 3);
        x.beginPath();
        x.moveTo(u, hNah(u) - 0.35);
        x.quadraticCurveTo(u + 1.4, hNah(u) - 0.05, u + 2.8, hNah(u + 2.8) - 0.5);
        x.quadraticCurveTo(u + 1.4, hNah(u) - 0.42, u, hNah(u) - 0.35);
        x.fillStyle = P.al("alpS", 0.75);
        x.fill();
      }
    } else {
      // Gemähte Streifen und Blumen als Tupfer.
      x.save();
      huegelForm(x, u0 - 1, u0 + NAH.b + 1, (u) => hNah(u) - 0.02, -tief - 1, "rgba(0,0,0,0)");
      x.clip();
      for (let k = -1; k < 5; k += 1) poly(x, [u0 + k * 3, -2, u0 + k * 3 + 1.4, -2, u0 + k * 3 + 2.8, 2, u0 + k * 3 + 1.8, 2], P.al("n1", 0.5));
      x.restore();
      for (let k = 0; k < 46; k += 1) {
        const u = u0 + 0.1 + rnd() * (NAH.b - 0.2);
        kreis(x, u, hNah(u) - 0.1 - rnd() * 1.1, 0.035 + rnd() * 0.03, BLUETEN[(rnd() * 5) | 0]);
      }
    }
    // Ein Zaun läuft mit.
    if (!kahl) {
      const fz = rgba(misch(P.roh.e2, P.roh.h3, 0.3));
      for (let k = 0; k < 8; k += 1) { const u = u0 + 0.75 + k * 1.5; x.fillStyle = fz; x.fillRect(u - 0.05, hNah(u) - 0.55, 0.1, 0.62); if (jahr) { x.fillStyle = P.alpS; x.fillRect(u - 0.075, hNah(u) + 0.05, 0.15, 0.06); } }
      x.lineWidth = 0.05;
      x.strokeStyle = fz;
      for (const d of [0.1, 0.32]) { x.beginPath(); for (let u = u0 - 0.2; u <= u0 + NAH.b + 0.21; u += 0.4) x.lineTo(u, hNah(u) - d); x.stroke(); }
    }
    return c;
  }

  // ---------------------------------------------------------------------------
  // Der Weg: der Schnitt durch den Boden, je Kachel einmal für jede Jahreszeit
  // ---------------------------------------------------------------------------
  const ohneBoden = (z) => z && (kern.NASS[z.art] || z.art === "spalte");
  // Die Schichten folgen dem Gelände gemittelt – an einer Felsstufe liegen
  // sie versetzt wie an einer Verwerfung.
  const schichtBei = (W, x) => (kern.boden(W, x - 2.4) + kern.boden(W, x - 1.1) + kern.boden(W, x) + kern.boden(W, x + 1.1) + kern.boden(W, x + 2.4)) / 5;
  const SCHICHT = [[0.42, "e2", 0.1, 1.7, 0], [1.5, "e3", 0.2, 0.9, 2], [3.3, "e4", 0.3, 0.55, 4], [5.9, "e5", 0.35, 0.4, 1]];

  // Die Punkte einer Linie von xa bis xb, mit scharfen Kanten an den Stufen.
  function linie(W, xa, xb, f) {
    const o = [];
    const kn = [];
    for (let i = 1; i < W.kn.length; i += 1) {
      const a = W.kn[i - 1], b = W.kn[i];
      if (b.x > xa && b.x < xb && b.x - a.x < 1e-6 && Math.abs(a.y - b.y) > 0.01) kn.push(b.x);
    }
    let k = 0;
    for (let x = xa; x < xb + 0.06; x += 0.125) {
      while (k < kn.length && kn[k] <= x) { o.push(kn[k] - 1e-4, f(kn[k] - 1e-4), kn[k] + 1e-5, f(kn[k] + 1e-5)); k += 1; }
      o.push(x, f(x));
    }
    return o;
  }
  function flaeche(c, pts, unten, farbe) {
    c.beginPath();
    c.moveTo(pts[0], unten);
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineTo(pts[pts.length - 2], unten);
    c.closePath();
    c.fillStyle = farbe;
    c.fill();
  }

  // Was im Boden steckt – alle anderthalb Meter vielleicht etwas.
  function imBoden(c, W, xa, xb, P) {
    const jahr = P.jahr;
    for (let k = Math.floor(xa / 1.5) - 1; k <= Math.ceil(xb / 1.5) + 1; k += 1) {
      const r = kern.wuerfel(kern.saatFuer(W.saat, 70000 + k));
      const x = (k + 0.2 + 0.6 * r()) * 1.5;
      const z = kern.dingBei(W, x);
      const frei = !ohneBoden(z) && !ohneBoden(kern.dingBei(W, x - 1)) && !ohneBoden(kern.dingBei(W, x + 1));
      const s0 = schichtBei(W, x);
      // Steine in jeder Schicht.
      for (let i = 0; i < 6; i += 1) {
        const d = 0.6 + r() * Math.min(10, view.tief), sx = x + (r() - 0.5) * 1.4, s = 0.07 + r() * 0.17, t = r();
        if (!frei && d < 3) continue;
        const sy = s0 - d;
        poly(c, [sx - s, sy, sx - s * 0.5, sy + s * 0.7, sx + s * 0.6, sy + s * 0.62, sx + s, sy - s * 0.05, sx + s * 0.4, sy - s * 0.55, sx - s * 0.6, sy - s * 0.5], P.zu(d < 1.5 ? "e2" : d < 3.3 ? "e3" : "e4", t < 0.5 ? "fels" : "e5", t < 0.5 ? 0.3 : 0.45));
      }
      const was = r();
      if (frei && was < 0.17) {
        // Wurzeln.
        c.lineCap = "round";
        for (const q of [-0.35, 0, 0.3]) { c.beginPath(); c.moveTo(x, s0 - 0.05); c.quadraticCurveTo(x + q * 0.5, s0 - 0.5, x + q * 1.8, s0 - 0.95 - r() * 0.5); c.lineWidth = 0.05; c.strokeStyle = P.zu("e1", "fels", 0.35); c.stroke(); }
      } else if (frei && was < 0.5 && (k & 3) === 0) {
        // Ein Murmeltierbau: im Sommer leer mit Heu, im Winter schlafen sie.
        const by = s0 - 1.25;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x + 0.9, kern.boden(W, x + 0.9) - 0.02);
        c.quadraticCurveTo(x + 0.95, by + 0.35, x + 0.25, by);
        c.lineWidth = 0.26;
        c.strokeStyle = P.e5;
        c.stroke();
        oval(c, x, by, 0.62, 0.36, 0, P.e5);
        oval(c, x, by - 0.2, 0.48, 0.12, 0, jahr ? "#a98a5a" : "#e0b04a");
        if (jahr) for (const q of [-0.2, 0.18]) murmeltier(c, x + q, by - 0.1, 0.21, true);
        else murmeltier(c, x - 0.12, by - 0.13, 0.24, false);
      } else if (was < 0.42 && view.tief > 2.4) {
        ammonit(c, x, s0 - 2.1 - r() * 1.2, 0.24 + r() * 0.12, P);
      } else if (was < 0.55 && view.tief > 4.5) {
        kristalle(c, x, s0 - 4.3 - r() * 2.2, 0.7 + r() * 0.35, P, r);
      } else if (was < 0.63 && view.tief > 6) {
        skelett(c, x, s0 - 6.6 - r() * 0.8, P);
      } else if (was < 0.7 && view.tief > 5.5) {
        stollen(c, x, s0 - 5.4 - r() * 2.4, P);
      } else if (frei && was > 0.9 && was < 0.95 && !jahr) {
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x - 0.25, s0 - 0.72);
        c.bezierCurveTo(x - 0.1, s0 - 0.5, x, s0 - 0.95, x + 0.25, s0 - 0.68);
        c.lineWidth = 0.07;
        c.strokeStyle = "#ff9d8a";
        c.stroke();
      }
    }
  }
  function murmeltier(c, x, y, s, schlaeft) {
    oval(c, x, y, s, s * 0.72, 0, "#a0683c");
    if (schlaeft) {
      kreis(c, x - s * 0.5, y + s * 0.08, s * 0.42, "#8a5630");
      c.beginPath(); c.arc(x - s * 0.55, y + s * 0.1, s * 0.13, Math.PI, TAU); c.lineWidth = s * 0.09; c.strokeStyle = "#2a1712"; c.stroke();
    } else {
      kreis(c, x - s * 0.55, y + s * 0.75, s * 0.42, "#a0683c");
      kreis(c, x - s * 0.7, y + s * 0.82, s * 0.09, "#1d0f0c");
      kreis(c, x - s * 0.95, y + s * 0.7, s * 0.08, "#1d0f0c");
      kreis(c, x - s * 0.35, y + s * 1.14, s * 0.13, "#8a5630");
    }
  }
  function ammonit(c, x, y, s, P) {
    kreis(c, x, y, s, P.zu("fels", "e3", 0.25));
    c.beginPath();
    for (let a = 0; a < 15; a += 0.4) { const q = s * (1 - a / 16); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.lineWidth = s * 0.12;
    c.strokeStyle = P.e4;
    c.stroke();
  }
  // Eine Druse: aussen Stein, innen dunkel, von oben und unten Kristalle.
  function kristalle(c, x, y, s, P, r) {
    const F = P.jahr ? ["#7fe9ff", "#e2fdff", "#2f8fd8"] : ["#c98bff", "#ffdcff", "#7435c9"];
    oval(c, x, y, s * 1.22, s * 0.86, 0, P.zu("e4", "fels", 0.42));
    oval(c, x, y, s * 1.1, s * 0.74, 0, P.zu("e5", "e4", 0.1));
    oval(c, x, y - s * 0.06, s * 0.95, s * 0.6, 0, rgba(misch(zahlVon(F[2]), [10, 6, 30], 0.72)));
    c.save();
    c.beginPath(); c.ellipse(x, y, s * 1.06, s * 0.71, 0, 0, TAU); c.clip();
    const nadel = (bx, by, w, l, b) => {
      const ca = Math.cos(w), sa = Math.sin(w), nx = -sa * b, ny = ca * b, ex = bx + ca * l, ey = by + sa * l;
      poly(c, [bx + nx, by + ny, ex + nx, ey + ny, ex + ca * b * 1.3, ey + sa * b * 1.3, ex - nx, ey - ny, bx - nx, by - ny], F[0]);
      poly(c, [bx, by, ex + nx * 0.1, ey + ny * 0.1, ex + ca * b * 1.3, ey + sa * b * 1.3, ex - nx, ey - ny, bx - nx, by - ny], F[2]);
      poly(c, [bx + nx, by + ny, ex + nx, ey + ny, ex + nx * 0.55, ey + ny * 0.55, bx + nx * 0.55, by + ny * 0.55], F[1]);
    };
    for (let i = 0; i < 6; i += 1) { const q = (i - 2.5) / 2.5; nadel(x + q * s * 0.75, y - s * (0.74 - 0.26 * q * q), Math.PI / 2 - q * 0.75 + (r() - 0.5) * 0.3, s * (0.38 + 0.4 * r()), s * (0.07 + 0.03 * r())); }
    for (let i = 0; i < 3; i += 1) { const q = (i - 1) / 1.4; nadel(x + q * s * 0.8, y + s * (0.74 - 0.25 * q * q), -Math.PI / 2 + q * 0.5, s * (0.16 + 0.2 * r()), s * 0.06); }
    c.restore();
  }
  function skelett(c, x, y, P) {
    const f = P.zu("fels", "alpS", 0.45);
    c.lineCap = "round";
    c.lineJoin = "round";
    strich(c, [x - 1.2, y + 0.1, x - 0.5, y + 0.28, x + 0.2, y + 0.24, x + 0.8, y - 0.02, x + 1.3, y - 0.05], 0.09, f);
    for (let i = 0; i < 7; i += 1) { c.beginPath(); c.arc(x - 0.35 + i * 0.13, y + 0.06, 0.22 - Math.abs(i - 3) * 0.018, -0.3, Math.PI * 0.62); c.lineWidth = 0.045; c.strokeStyle = f; c.stroke(); }
    poly(c, [x - 1.85, y + 0.08, x - 1.3, y + 0.34, x - 1.1, y + 0.12, x - 1.25, y - 0.05, x - 1.8, y - 0.02], f);
    kreis(c, x - 1.36, y + 0.17, 0.06, P.e5);
    for (const [a, b] of [[-0.4, -0.5], [0.45, -0.52]]) strich(c, [x + a, y + 0.1, x + a + 0.1, y + b * 0.5, x + a - 0.05, y + b], 0.07, f);
  }
  function stollen(c, x, y, P) {
    // Ein Stollen mit Laterne – jemand hat hier Kristalle gesucht.
    rund(c, x - 0.8, y - 0.45, 1.6, 0.95, [0.1, 0.1, 0.45, 0.45], P.e5);
    kreis(c, x + 0.25, y + 0.1, 0.42, P.al("licht", 0.16));
    kreis(c, x + 0.25, y + 0.1, 0.24, P.al("licht", 0.3));
    c.fillStyle = "#5a3a2a";
    c.fillRect(x - 0.72, y - 0.45, 0.09, 0.85); c.fillRect(x + 0.63, y - 0.45, 0.09, 0.85); c.fillRect(x - 0.78, y + 0.36, 1.56, 0.09);
    c.fillStyle = P.licht; c.fillRect(x + 0.19, y + 0.02, 0.12, 0.17);
    strich(c, [x - 0.35, y - 0.42, x - 0.05, y + 0.05], 0.05, "#a8794a");
    c.beginPath(); c.arc(x - 0.1, y - 0.1, 0.24, 0.35, 1.75); c.lineWidth = 0.06; c.strokeStyle = "#cfd6e6"; c.stroke();
  }

  // Die Schneestange: Sie zeigt im Sommer, wo im Winter die Wächte liegt.
  function stange(c, x, y, h, P) {
    c.fillStyle = "#2a1a30";
    c.fillRect(x - 0.075, y, 0.15, h + 0.04);
    for (let i = 0; i * 0.42 < h - 0.05; i += 1) { c.fillStyle = i % 2 ? "#ffffff" : "#ff4a2e"; c.fillRect(x - 0.05, y + i * 0.42, 0.1, Math.min(0.42, h - i * 0.42)); }
    if (P.jahr) oval(c, x, y + h + 0.05, 0.1, 0.06, 0, "#ffffff");
  }
  function tafel(c, x, y, h, zeichen, P) {
    c.fillStyle = "#5a3826";
    c.fillRect(x - 0.045, y, 0.09, h);
    c.save();
    c.translate(x, y + h);
    zeichen(c);
    c.restore();
    if (P.jahr) { c.fillStyle = "#ffffff"; c.beginPath(); c.roundRect(x - 0.33, y + h + 0.24, 0.66, 0.11, 0.05); c.fill(); }
  }
  const gelb = (c) => { rund(c, -0.36, -0.28, 0.72, 0.56, 0.06, "#2a1a20"); rund(c, -0.32, -0.24, 0.64, 0.48, 0.04, "#ffd23f"); };

  // Alles Feste an einem Ding – in beiden Jahreszeiten an derselben Stelle.
  function malDing(c, W, z, P) {
    const jahr = P.jahr, b = z.b, sch = jahr ? K.SCHNEE : 0;
    const L = z.x1 - z.x0;
    if (kern.NASS[z.art]) {
      const bach = z.art === "bach";
      const tief = bach ? 1.05 : Math.min(2.4, 0.75 + L * 0.27);
      const e = (x) => glatt((x - z.x0) / Math.min(1.1, L * 0.4)) * glatt((z.x1 - x) / Math.min(1.1, L * 0.4));
      const B = (x) => kern.boden(W, clamp(x, z.x0 + 0.01, z.x1 - 0.01));
      const grundL = [], obenL = [];
      const n = Math.max(12, Math.ceil(L * 5));
      for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); grundL.push(x, B(x) - tief * e(x)); }
      const spiegel = jahr ? K.EIS : -0.12;
      for (let i = n; i >= 0; i -= 1) { const x = lerp(z.x0, z.x1, i / n); obenL.push(x, B(x) + spiegel); }
      c.beginPath();
      c.moveTo(grundL[0], grundL[1]);
      for (let i = 2; i < grundL.length; i += 2) c.lineTo(grundL[i], grundL[i + 1]);
      for (let i = 0; i < obenL.length; i += 2) c.lineTo(obenL[i], obenL[i + 1]);
      c.closePath();
      const my = bach ? (z.b + z.bu) / 2 : b;
      const gr = c.createLinearGradient(0, my + spiegel, 0, my - tief - (bach ? 1 : 0));
      if (jahr) { gr.addColorStop(0, "#2c6bb0"); gr.addColorStop(1, "#122a5e"); } else { gr.addColorStop(0, "#35d3df"); gr.addColorStop(0.35, "#16a3c4"); gr.addColorStop(1, "#0c5f97"); }
      c.fillStyle = gr;
      c.fill();
      c.lineJoin = "round";
      strich(c, grundL, 0.12, jahr ? "#51548f" : "#ecd097");
      const r = kern.wuerfel(z.bild + 5);
      // Fische.
      if (!bach) for (let i = 0; i < Math.min(3, Math.ceil(L / 2.4)); i += 1) {
        const x = z.x0 + 1 + r() * Math.max(0.1, L - 2), y = b - 0.5 - r() * Math.max(0.05, tief - 1), s = 0.2 + r() * 0.08, v = r() < 0.5 ? 1 : -1;
        const f = jahr ? "#6fa3dc" : i % 2 ? "#ffd23f" : "#ff7a4a";
        oval(c, x, y, s, s * 0.45, 0, f);
        poly(c, [x - v * s * 0.8, y, x - v * s * 1.5, y + s * 0.45, x - v * s * 1.5, y - s * 0.45], f);
        kreis(c, x + v * s * 0.6, y + s * 0.1, s * 0.09, "#10203a");
      }
      if (jahr) {
        // Das Eis: dick, hell, mit Rissen und einem Glanz obendrauf.
        const eis = [];
        for (let i = 0; i < obenL.length; i += 2) eis.push(obenL[i], obenL[i + 1]);
        for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); eis.push(x, B(x) + K.EIS - 0.62 - 0.18 * Math.sin(x * 3.1) * e(x)); }
        poly(c, eis, "#a9e6f7");
        const unten = [];
        for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); unten.push(x, B(x) + K.EIS - 0.16); }
        for (let i = n; i >= 0; i -= 1) { const x = lerp(z.x0, z.x1, i / n); unten.push(x, B(x) + K.EIS - 0.62 - 0.18 * Math.sin(x * 3.1) * e(x)); }
        poly(c, unten, "#6cc4e6");
        c.lineCap = "round";
        for (let i = 0; i < L * 0.9; i += 1) { const x = z.x0 + 0.3 + r() * (L - 0.6), y = B(x) + K.EIS; strich(c, [x, y - 0.05, x + 0.14 - r() * 0.28, y - 0.25, x + 0.2 - r() * 0.4, y - 0.5], 0.03, "rgba(255,255,255,0.85)"); }
        const kante = [];
        for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); kante.push(x, B(x) + K.EIS - 0.04); }
        strich(c, kante, 0.09, "#ffffff");
      } else {
        const welle = [];
        for (let i = 0; i <= n * 2; i += 1) { const x = lerp(z.x0 + 0.05, z.x1 - 0.05, i / n / 2); welle.push(x, B(x) - 0.12 + 0.035 * Math.sin(x * 5)); }
        strich(c, welle, 0.09, "#e9fdff");
        c.lineCap = "round";
        for (let i = 0; i < L * 0.7; i += 1) { const x = z.x0 + 0.5 + r() * Math.max(0.1, L - 1.6); strich(c, [x, B(x) - 0.32 - r() * 0.25, x + 0.3 + r() * 0.5, B(x + 0.5) - 0.32 - r() * 0.2], 0.045, "rgba(255,255,255,0.55)"); }
        // Schilf am Ufer.
        for (const [x, v] of [[z.x0 + 0.12, 1], [z.x1 - 0.12, -1]]) for (let i = 0; i < 4; i += 1) { const h = 0.45 + r() * 0.4; c.beginPath(); c.moveTo(x + v * i * 0.09, b - 0.3); c.quadraticCurveTo(x + v * i * 0.09, b + h * 0.5, x + v * (i * 0.13 - 0.12), b + h); c.lineWidth = 0.05; c.strokeStyle = P.gd; c.stroke(); if (i % 2) oval(c, x + v * (i * 0.13 - 0.12), b + h, 0.045, 0.12, 0, "#8a4b2a"); }
      }
      // Die Buckel: im Sommer Steine im Bach, im Winter Schneehügel.
      for (const h of z.buckel || []) {
        const y = B(h);
        if (jahr) {
          c.beginPath(); c.ellipse(h, y + K.EIS - 0.05, 0.52, K.BUCKEL + 0.1, 0, 0, Math.PI); c.fillStyle = "#ffffff"; c.fill();
          c.beginPath(); c.moveTo(h + 0.52, y + K.EIS - 0.05); c.ellipse(h, y + K.EIS - 0.05, 0.52, K.BUCKEL + 0.1, 0, 0, Math.PI * 0.42); c.quadraticCurveTo(h + 0.1, y + K.EIS + 0.15, h - 0.1, y + K.EIS - 0.05); c.closePath(); c.fillStyle = "#9fc0f0"; c.fill();
        } else { poly(c, [h - 0.42, y - 0.6, h - 0.36, y - 0.05, h - 0.08, y + 0.16, h + 0.26, y + 0.06, h + 0.42, y - 0.6], P.fels); poly(c, [h + 0.05, y - 0.6, h + 0.02, y + 0.12, h + 0.26, y + 0.06, h + 0.42, y - 0.6], P.felsD); }
      }
      return;
    }
    if (z.art === "spalte") {
      const unten = b - view.tief - 5;
      const r = kern.wuerfel(z.bild + 9);
      const li = [z.x0, b + (jahr ? 0.3 : 0)], re = [z.x1, b + (jahr ? 0.3 : 0)];
      for (let y = b - 0.6; y > unten; y -= 0.7) { const q = Math.min(1, (b - y) / 9); li.push(z.x0 + 0.05 + L * 0.2 * q + r() * 0.22, y); re.push(z.x1 - 0.05 - L * 0.2 * q - r() * 0.22, y); }
      const rueck = []; for (let i = re.length - 2; i >= 0; i -= 2) rueck.push(re[i], re[i + 1]);
      const gr = c.createLinearGradient(0, b, 0, b - Math.min(9, view.tief));
      if (jahr) { gr.addColorStop(0, "#3f74c4"); gr.addColorStop(0.5, "#16306e"); gr.addColorStop(1, "#070c26"); } else { gr.addColorStop(0, "#6a4a66"); gr.addColorStop(0.45, "#3a2350"); gr.addColorStop(1, "#160c26"); }
      poly(c, [...li, ...rueck]);
      c.fillStyle = gr;
      c.fill();
      c.lineJoin = "round";
      strich(c, li, 0.12, jahr ? "#b4e6fb" : P.felsD);
      strich(c, re, 0.12, jahr ? "#8accf0" : P.fels);
      if (!jahr) {
        // Tief unten rauscht ein Wildbach.
        c.save();
        poly(c, [...li, ...rueck]);
        c.clip();
        const w = [z.x0 - 0.5, b - 14, z.x0 - 0.5, b - 6.6];
        for (let x = z.x0; x <= z.x1 + 0.2; x += 0.1) w.push(x, b - 6.6 + 0.09 * Math.sin(x * 6.3));
        poly(c, [...w, z.x1 + 0.5, b - 14], "#2584b4");
        strich(c, w.slice(4), 0.1, "#d8fbff");
        for (let i = 0; i < 5; i += 1) { const x = z.x0 + L * (0.22 + 0.13 * i), y = b - 7 - r() * 1.2; strich(c, [x, y, x + 0.35, y], 0.05, "rgba(180,240,250,0.7)"); }
        c.restore();
      } else {
        // Die Schneebrücke mit Eiszapfen darunter.
        const o = [];
        for (let i = 0; i <= 16; i += 1) o.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + K.SCHNEE + 0.012);
        for (let i = 16; i >= 0; i -= 1) o.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + 0.12 + 0.4 * Math.sin((i / 16) * Math.PI));
        poly(c, o, "#ffffff");
        const u = [];
        for (let i = 0; i <= 16; i += 1) u.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + 0.34 + 0.4 * Math.sin((i / 16) * Math.PI));
        for (let i = 16; i >= 0; i -= 1) u.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + 0.12 + 0.4 * Math.sin((i / 16) * Math.PI));
        poly(c, u, "#a8c6f4");
        for (let i = 1; i < 9; i += 1) { const x = lerp(z.x0, z.x1, i / 9), y = b + 0.16 + 0.4 * Math.sin((i / 9) * Math.PI); poly(c, [x - 0.06, y, x + 0.06, y, x, y - 0.25 - r() * 0.45], "#c9f1ff"); }
      }
      return;
    }
    if (z.art === "stufe") {
      // Die Felswand.
      const h = z.hoch, y0 = b - h;
      const r = kern.wuerfel(z.bild + 3);
      const x = z.x0, top = jahr ? 0.04 : -0.16;
      // Drei Bänke Fels, nach hinten in die Erde verzahnt: vorn hell, dann im Schatten.
      const zack = (x1, f) => {
        const p = [x, y0 - 0.9];
        const nn = 5;
        for (let i = 0; i <= nn; i += 1) p.push(x + 0.035 * ((i % 2) * 2 - 1), lerp(y0 - 0.7, b + top, i / nn));
        for (let i = 7; i >= 0; i -= 1) p.push(x + x1 * (0.72 + 0.28 * ((i * 37) % 10) / 10) + (i % 2 ? 0.16 : -0.1), lerp(y0 - 0.9, b + top, Math.min(1, i / 7)));
        poly(c, p, f);
      };
      zack(1.75, P.zu("felsD", "e3", 0.55));
      zack(1.15, P.felsD);
      zack(0.5, P.fels);
      for (let i = 0; i < 2 + h * 1.5; i += 1) { const y = y0 + h * (0.06 + 0.84 * r()), l = 0.25 + r() * 0.6; strich(c, [x + 0.02, y, x + l * 0.5, y - 0.05, x + l, y + 0.03], 0.045, P.zu("felsD", "e5", 0.4)); }
      strich(c, [x, y0 - 0.02, x - 0.02, y0 + h * 0.4, x + 0.02, b + top], 0.08, jahr ? "#d9f4ff" : P.hell("fels", 0.55));
      if (!z.amLift) {
        // Der gelbe Wegweiser davor: hinauf!
        tafel(c, x - 1.55, y0 + sch, 1.15, (q) => { gelb(q); poly(q, [-0.2, -0.16, -0.08, -0.16, 0.08, 0.0, 0.17, -0.08, 0.17, 0.15, -0.06, 0.15, 0.0, 0.07, -0.2, -0.13], "#2a1a20"); }, P);
      }
      return;
    }
    if (z.art === "waechte" || z.art === "lift") {
      const n = z.schmal ? 1 : Math.max(1, Math.round(L / 1.9));
      const hoch = z.art === "lift" ? 3.75 : 3.4;
      for (let i = 0; i <= n; i += 1) stange(c, lerp(z.x0 + 0.12, z.x1 - 0.12, i / n), b, hoch, P);
      if (!jahr) {
        // Im Sommer: ein Rest Altschnee und Schmelzwasser.
        const u = [];
        for (let i = 0; i <= 10; i += 1) u.push(lerp(z.x0 + 0.25, z.x1 - 0.35, i / 10), b + 0.03 + 0.13 * Math.sin((i / 10) * Math.PI) * (0.8 + 0.3 * Math.sin(i * 2)));
        flaeche(c, u, b - 0.06, "#ffffff");
        strich(c, [z.x0 + 0.3, b - 0.05, z.x1 - 0.2, b - 0.05], 0.06, "#7fe3ee");
        if (z.art === "lift") for (let i = 0; i < 3; i += 1) { const y = b + 0.9 + i * 0.75, x = (z.x0 + z.x1) / 2; poly(c, [x - 0.24, y, x, y + 0.22, x + 0.24, y, x + 0.24, y + 0.16, x, y + 0.38, x - 0.24, y + 0.16], "rgba(255,255,255,0.75)"); }
      }
      return;
    }
    if (z.art === "kuehe") {
      // Die Weide: Zaun, Brunnentrog und das Schild – das sieht man auch im Schnee.
      const n = Math.max(2, Math.round(L / 1.25));
      for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); rund(c, x - 0.055, b - 0.05, 0.11, 1.32, 0.04, jahr ? "#54407a" : "#a5683a"); if (jahr) oval(c, x, b + 1.29, 0.1, 0.06, 0, "#ffffff"); }
      c.fillStyle = jahr ? "#54407a" : "#a5683a";
      for (const h of [0.5, 0.95, 1.17]) if (h > sch) c.fillRect(z.x0, b + h - 0.04, L, 0.08);
      if (jahr) { c.fillStyle = "#ffffff"; c.fillRect(z.x0, b + 1.2, L, 0.05); }
      tafel(c, z.x0 - 0.12, b, 2.25, (q) => { gelb(q); kuhZeichen(q); }, P);
      return;
    }
    if (z.art === "fuder") {
      // Die Heutriste steht um ihre Stange – die bleibt das ganze Jahr.
      const x = (z.x0 + z.x1) / 2;
      c.fillStyle = "#6b4226";
      c.fillRect(x - 0.07, b, 0.14, 3.45);
      kreis(c, x, b + 3.5, 0.11, jahr ? "#ffffff" : "#6b4226");
      if (jahr) { for (const q of [-0.5, -0.2, 0.25, 0.55]) strich(c, [x + q, b + 0.95, x + q * 1.35, b + 1.2 + Math.abs(q) * 0.1], 0.05, "#d8a53c"); oval(c, x, b + 1.02, 0.75, 0.12, 0, "#ffffff"); }
      return;
    }
    if (z.art === "baer") {
      for (const x of [z.x0 - 0.4]) tafel(c, x, b, 2.05, (q) => { gelb(q); kreis(q, 0, -0.05, 0.1, "#2a1a20"); for (const [u, v] of [[-0.14, 0.06], [-0.05, 0.12], [0.05, 0.12], [0.14, 0.06]]) kreis(q, u, v, 0.045, "#2a1a20"); }, P);
      return;
    }
    if (z.art === "ski") {
      // Das Tor der Skischule: im Sommer stehen nur die Pfosten und die Kegel.
      const top = b + 3.15;
      for (const x of [z.x0 + 0.05, z.x1 - 0.05]) { rund(c, x - 0.06, b, 0.12, 3.25, 0.03, jahr ? "#3f3a78" : "#7a4a30"); if (jahr) oval(c, x, b + 3.27, 0.11, 0.06, 0, "#ffffff"); }
      const F = ["#ff4a2e", "#ffd23f", "#2fb5e8", "#ffffff"];
      const n = Math.max(4, Math.round(L / 0.55));
      c.lineWidth = 0.04;
      c.strokeStyle = "#3a2438";
      c.beginPath();
      for (let i = 0; i <= 20; i += 1) c.lineTo(lerp(z.x0, z.x1, i / 20), top - 0.35 * Math.sin((i / 20) * Math.PI));
      c.stroke();
      for (let i = 0; i < n; i += 1) { const q = (i + 0.5) / n, x = lerp(z.x0, z.x1, q), y = top - 0.35 * Math.sin(q * Math.PI); poly(c, [x - 0.15, y, x + 0.15, y, x, y - 0.32], F[i % 4]); }
      if (!jahr) for (let x = z.x0 + 0.7; x < z.x1 - 0.4; x += 0.95) { poly(c, [x - 0.12, b, x + 0.12, b, x + 0.03, b + 0.34, x - 0.03, b + 0.34], "#ff7a2e"); c.fillStyle = "#ffffff"; c.fillRect(x - 0.075, b + 0.13, 0.15, 0.07); }
      return;
    }
    if (z.art === "vorhang") {
      // Der Überhang: Von ihm fällt das Wasser – oder hängt das Eis.
      const x = z.m, y = b + 4.7;
      poly(c, [x - 1.7, y + 1.35, x - 1.25, y + 0.35, x - 0.85, y + 0.02, x + 0.85, y, x + 1.4, y + 0.3, x + 1.95, y + 1.4, x + 0.9, y + 1.75, x - 0.7, y + 1.7], P.fels);
      poly(c, [x + 0.2, y + 0.01, x + 0.85, y, x + 1.4, y + 0.3, x + 1.95, y + 1.4, x + 0.9, y + 1.75, x + 0.45, y + 0.9], P.felsD);
      if (jahr) poly(c, [x - 1.7, y + 1.33, x - 0.7, y + 1.68, x + 0.9, y + 1.73, x + 1.95, y + 1.38, x + 1.2, y + 1.95, x - 0.3, y + 2.02, x - 1.3, y + 1.7], "#ffffff");
      else { poly(c, [x - 1.72, y + 1.33, x - 0.7, y + 1.68, x + 0.9, y + 1.73, x + 1.97, y + 1.38, x + 1.1, y + 1.87, x - 0.4, y + 1.9], P.g); c.beginPath(); c.ellipse(x, b - 0.02, 1.0, 0.14, 0, 0, TAU); c.fillStyle = "#3fcbe0"; c.fill(); }
      return;
    }
    if (z.art === "galerie") {
      const xa = z.x0 - 0.12, xb = z.x1 + 0.12, d = b + K.DECKE;
      const stein = jahr ? "#8f97d0" : "#d6c0a2", dunkel = jahr ? "#4a4f94" : "#8a6a72", innen = jahr ? "#2c3170" : "#5a3f58";
      // Die Rückwand, mit offenen Bögen zum Tal.
      c.fillStyle = innen;
      const n = Math.max(1, Math.round(L / 1.7));
      c.beginPath();
      c.rect(xa + 0.1, b, xb - xa - 0.2, K.DECKE);
      for (let i = 0; i < n; i += 1) { const u = lerp(z.x0 + 0.25, z.x1 - 0.25, (i + 0.5) / n), w = (L - 0.5) / n * 0.36; c.moveTo(u - w, b + 0.72); c.lineTo(u - w, b + 1.45); c.arc(u, b + 1.45, w, Math.PI, 0, true); c.lineTo(u + w, b + 0.72); c.closePath(); }
      c.fill("evenodd");
      if (jahr) {
        // Voller Schnee: Hier geht nichts.
        const u = [];
        for (let i = 0; i <= 14; i += 1) u.push(lerp(z.x0 + 0.02, z.x1 - 0.02, i / 14), b + 1.75 + 0.14 * Math.sin(i * 1.3) - (i === 0 || i === 14 ? 0.3 : 0));
        flaeche(c, u, b, "#dbe8ff");
        poly(c, [z.x0 + 0.02, b + 1, z.x0 + 0.02, b + 1.45, z.x0 + 0.5, b + 1.2, z.x0 + 0.9, b + 1], "#ffffff");
        for (let x = z.x0 + 0.2; x < z.x1 - 0.1; x += 0.3) poly(c, [x - 0.07, d, x + 0.07, d, x, d - 0.2 - 0.18 * Math.abs(Math.sin(x * 7))], "#c9f1ff");
      }
      for (const x of [z.x0 + 0.02, z.x1 - 0.26]) { c.fillStyle = x < z.x0 + 1 ? stein : dunkel; c.fillRect(x, d - 0.32, 0.24, 0.32); }
      poly(c, [xa - 0.18, d, xb + 0.18, d, xb + 0.18, d + 0.42, xa - 0.05, d + 0.42, xa - 0.18, d + 0.3], stein);
      c.fillStyle = dunkel;
      c.fillRect(xa - 0.18, d, xb - xa + 0.36, 0.11);
      const top = [];
      for (let i = 0; i <= 12; i += 1) top.push(lerp(xa - 0.2, xb + 0.2, i / 12), d + 0.42 + (jahr ? 0.34 : 0.1) + (jahr ? 0.07 : 0.04) * Math.sin(i * 1.7));
      flaeche(c, top, d + 0.38, jahr ? "#ffffff" : P.g);
      return;
    }
  }
  function kuhZeichen(c) {
    c.fillStyle = "#2a1a20";
    c.beginPath();
    c.roundRect(-0.2, -0.06, 0.32, 0.17, 0.04);
    c.rect(-0.18, -0.17, 0.045, 0.14);
    c.rect(-0.09, -0.17, 0.045, 0.14);
    c.rect(0.0, -0.17, 0.045, 0.14);
    c.rect(0.07, -0.17, 0.045, 0.14);
    c.roundRect(0.1, 0.0, 0.16, 0.13, 0.03);
    c.fill();
  }

  // Die Reichweite eines Dings nach links und rechts (m), fürs Malen.
  const RAND = 2.2;
  function wegKachel(W, i, jahr) {
    const x0 = i * KACH, x1 = x0 + KACH;
    const P = farben(jahr, stimmungBei(x0));
    let hoch = -1e9, tief = 1e9;
    for (let x = x0 - 0.5; x <= x1 + 0.5; x += 0.25) { const b = kern.boden(W, x); if (b > hoch) hoch = b; if (b < tief) tief = b; }
    // Welche Dinge hier hineinreichen, und wie hoch.
    const D = [];
    let ueber = jahr ? 1.5 : 0.75;
    for (const z of W.z) {
      if (z.x1 + RAND < x0) continue;
      if (z.x0 - RAND > x1) break;
      if (z.art === "front") continue;
      D.push(z);
      const h = { waechte: 3.6, lift: 4, kuehe: 2.8, fuder: 3.8, baer: 2.6, ski: 3.5, vorhang: 6.9, galerie: 3.4, stufe: 1.7, see: 1.4, bach: 1.7, spalte: 1.4 }[z.art] || 1;
      ueber = Math.max(ueber, z.b + h - hoch);
    }
    // Bis hinunter an den Bildrand – auch wenn die Kamera noch tiefer steht.
    for (let x = x0 - 13; x <= x1 + 13; x += 1) { const b = kern.boden(W, x); if (b < tief) tief = b; }
    const oben = hoch + ueber, unten = tief - view.tief - 0.8;
    const c = leinwand(KACH * view.m, (oben - unten) * view.m);
    const m = view.m;
    const oy = Math.round(oben * m);
    const x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, -x0 * m, oy);
    const boden = (u) => kern.boden(W, u);
    // Erde und Schichten.
    flaeche(x, linie(W, x0 - 0.2, x1 + 0.2, boden), unten - 1, P.e1);
    for (const [d, f, a, q, ph] of SCHICHT) {
      if (d > view.tief + 2) break;
      const pts = [];
      for (let u = x0 - 0.25; u <= x1 + 0.26; u += 0.25) pts.push(u, schichtBei(W, u) - d + a * Math.sin(u * q + ph) + a * 0.5 * Math.sin(u * q * 2.3 + ph * 2));
      flaeche(x, pts, unten - 1, P[f]);
      x.lineWidth = 0.05;
      x.strokeStyle = P.zu(f, "e1", 0.45);
      x.beginPath();
      for (let k = 0; k < pts.length; k += 2) x.lineTo(pts[k], pts[k + 1]);
      x.stroke();
    }
    imBoden(x, W, x0, x1, P);
    // Zuerst, was in den Boden geht (Fels, Becken, Spalten), dann die Decke
    // aus Gras oder Schnee, dann, was darauf steht.
    for (const z of D) if (z.art === "stufe") malDing(x, W, z, P);
    decke(x, W, x0, x1, P);
    for (const z of D) if (ohneBoden(z)) malDing(x, W, z, P);
    for (const z of D) if (!ohneBoden(z) && z.art !== "stufe") malDing(x, W, z, P);
    lohnSchatten(x, W, x0, x1, jahr);
    return { c, oy, hoch: c.height };
  }

  // Die Decke: im Sommer Gras und Blumen, im Winter ein Meter Schnee.
  function decke(c, W, x0, x1, P) {
    const jahr = P.jahr;
    // Stücke ohne Loch.
    const S = [];
    let a = x0 - 0.3;
    for (const z of W.z) {
      if (z.x1 < x0 - 0.3) continue;
      if (z.x0 > x1 + 0.3) break;
      if (!ohneBoden(z)) continue;
      if (z.x0 > a) S.push([a, z.x0]);
      a = Math.max(a, z.x1);
    }
    if (a < x1 + 0.3) S.push([a, x1 + 0.3]);
    for (const [p, q] of S) {
      if (q - p < 0.02) continue;
      const f = (u) => {
        const b = kern.boden(W, u);
        if (!jahr) return b;
        const z = kern.dingBei(W, u);
        return b + (z && z.art === "stufe" ? kern.schnee(W, u, z) : K.SCHNEE);
      };
      const L = linie(W, p, q, f);
      if (jahr) {
        const u = [];
        for (let i = 0; i < L.length; i += 2) u.push(L[i], kern.boden(W, L[i]) - 0.1 - 0.05 * Math.sin(L[i] * 4));
        c.beginPath();
        c.moveTo(L[0], L[1]);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1]);
        for (let i = u.length - 2; i >= 0; i -= 2) c.lineTo(u[i], u[i + 1]);
        c.closePath();
        c.fillStyle = P.gd;
        c.fill();
        // Der obere Teil heller, mit weichem Schattenrand.
        c.beginPath();
        c.moveTo(L[0], L[1]);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1]);
        for (let i = L.length - 2; i >= 0; i -= 2) { const t = L[i + 1] - kern.boden(W, L[i]); c.lineTo(L[i], L[i + 1] - t * (0.46 + 0.16 * Math.sin(L[i] * 1.7) + 0.07 * Math.sin(L[i] * 4.3))); }
        c.closePath();
        c.fillStyle = P.g;
        c.fill();
        c.lineJoin = "round";
        c.beginPath();
        for (let i = 0; i < L.length; i += 2) c.lineTo(L[i], L[i + 1] - 0.03);
        c.lineWidth = 0.07;
        c.strokeStyle = "#ffffff";
        c.stroke();
        // Was der Schnee zudeckt, schimmert durch: Grasbüschel, Steine.
        const r = kern.wuerfel(kern.saatFuer(W.saat, 81000 + Math.floor(p * 3)));
        for (let k = 0; k < (q - p) * 1.4; k += 1) { const u2 = p + r() * (q - p), y = f(u2) - 0.12 - r() * 0.5; c.fillStyle = "rgba(255,255,255,0.9)"; c.fillRect(u2, y, 0.035, 0.035); }
      } else {
        const u = [];
        for (let i = 0; i < L.length; i += 2) u.push(L[i], L[i + 1] - 0.2 - 0.09 * Math.abs(Math.sin(L[i] * 5.1)) - 0.05 * Math.sin(L[i] * 2.3));
        c.beginPath();
        c.moveTo(L[0], L[1] + 0.02);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1] + 0.02);
        for (let i = u.length - 2; i >= 0; i -= 2) c.lineTo(u[i], u[i + 1]);
        c.closePath();
        c.fillStyle = P.gd;
        c.fill();
        c.beginPath();
        c.moveTo(L[0], L[1] + 0.02);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1] + 0.02);
        for (let i = L.length - 2; i >= 0; i -= 2) c.lineTo(L[i], L[i + 1] - 0.09 - 0.035 * Math.sin(L[i] * 6));
        c.closePath();
        c.fillStyle = P.g;
        c.fill();
      }
    }
    if (jahr) return;
    // Halme und Blumen – niedrig, damit nichts wie ein Hindernis aussieht.
    c.lineCap = "round";
    for (let k = Math.floor((x0 - 0.4) / 0.21); k <= (x1 + 0.4) / 0.21; k += 1) {
      const r = kern.wuerfel(kern.saatFuer(W.saat, 90000 + k));
      const u = k * 0.21 + r() * 0.16;
      const z = kern.dingBei(W, u);
      if (ohneBoden(z) || (z && (z.art === "galerie" || z.art === "waechte" || z.art === "lift"))) continue;
      const b = kern.boden(W, u);
      if (Math.abs(kern.boden(W, u + 0.1) - b) > 0.3 || Math.abs(kern.boden(W, u - 0.1) - b) > 0.3) continue;
      const h = 0.1 + r() * 0.13, was = r(), nei = (r() - 0.5) * 0.12;
      strich(c, [u, b - 0.02, u + nei, b + h], 0.035, r() < 0.5 ? P.g : P.gd);
      strich(c, [u + 0.05, b - 0.02, u + 0.05 - nei, b + h * 0.75], 0.03, P.gd);
      if (was < 0.3) {
        const f = BLUETEN[(r() * 5) | 0], y = b + h + 0.1;
        strich(c, [u, b, u + nei, y], 0.028, P.gd);
        if (was < 0.13) { for (let i = 0; i < 5; i += 1) kreis(c, u + nei + Math.cos(i * TAU / 5) * 0.05, y + Math.sin(i * TAU / 5) * 0.05, 0.038, f); kreis(c, u + nei, y, 0.028, f === "#ffd23f" ? "#ffffff" : "#ffd23f"); }
        else kreis(c, u + nei, y, 0.058, f);
      }
    }
  }

  // Was in der anderen Jahreszeit lockt, sieht man hier als blassen Umriss.
  function lohnSchatten(c, W, x0, x1, jahr) {
    for (const d of W.ding) {
      if (d.x < x0 - 0.6) continue;
      if (d.x > x1 + 0.6) break;
      if (d.art === jahr) continue;
      c.globalAlpha = jahr ? 0.5 : 0.55;
      if (d.art === 0) { kreis(c, d.x, d.y + 0.34, 0.3, "rgba(255,226,120,0.35)"); edelweissForm(c, d.x, d.y + 0.34, 0.2, "#e9f1ff", "#c9d8f6"); }
      else kristallForm(c, d.x, d.y, 0.3, "#ffffff", 0.045);
      c.globalAlpha = 1;
    }
  }
  function edelweissForm(c, x, y, s, f1, f2) {
    for (let l = 0; l < 2; l += 1) for (let i = 0; i < 7; i += 1) {
      const a = (i + l * 0.5) / 7 * TAU, r = s * (l ? 0.72 : 1);
      const px = x + Math.cos(a) * r * 0.55, py = y + Math.sin(a) * r * 0.55;
      oval(c, px, py, r * 0.52, r * 0.2, a, l ? f1 : f2);
    }
  }
  function kristallForm(c, x, y, s, farbe, breit) {
    c.lineCap = "round";
    c.lineWidth = breit;
    c.strokeStyle = farbe;
    c.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = i / 6 * TAU + Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a);
      c.moveTo(x, y);
      c.lineTo(x + ca * s, y + sa * s);
      for (const q of [0.45, 0.72]) for (const v of [-1, 1]) {
        const b = a + v * 0.9;
        c.moveTo(x + ca * s * q, y + sa * s * q);
        c.lineTo(x + ca * s * q + Math.cos(b) * s * 0.26, y + sa * s * q + Math.sin(b) * s * 0.26);
      }
    }
    c.stroke();
  }

  // ---------------------------------------------------------------------------
  // Bilder zum Hinstellen: Kühe, Triste, Kinder, Bär, Wächte, Eis
  // ---------------------------------------------------------------------------
  // Jedes einmal gemalt, in Metern, der Fuss bei (0, 0).
  const sprites = new Map();
  function sprite(key, x0, y0, x1, y1, mal) {
    let s = sprites.get(key);
    if (s) return s;
    const m = view.m;
    const c = leinwand((x1 - x0) * m, (y1 - y0) * m);
    const x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, -x0 * m, y1 * m);
    x.lineJoin = "round";
    x.lineCap = "round";
    mal(x);
    s = { c, ox: Math.round(x0 * m), oy: Math.round(y1 * m) };
    sprites.set(key, s);
    return s;
  }
  // Hinstellen; k < 1: erst so weit aus dem Boden gewachsen.
  function stelle(s, x, y, k = 1) {
    const px = X(x) + s.ox, py = Y(y) - s.oy;
    if (px > view.pw || px + s.c.width < 0) return;
    if (k >= 0.999) g.drawImage(s.c, px, py);
    else if (k > 0.02) { const h = s.c.height * k; g.drawImage(s.c, px, py + s.oy * (1 - k), s.c.width, h); }
  }

  function kuh(art, bild) {
    return sprite(`kuh${art}${bild}`, -1.25, -0.08, 1.05, 1.75, (c) => {
      const F = art ? { f: "#fff6e8", s: "#c9432e", d: "#e2c9b8", m: "#ffb9a6" } : { f: "#9a6238", s: "#7c4a28", d: "#6b3d22", m: "#ead2b4" };
      const kopf = [0, -0.04, -0.09, -0.04][bild], sw = [0, 0.08, 0.02, -0.08][bild];
      for (const p of [0, 1]) {
        const umr = p === 0;
        const flae = (f, fn) => { c.beginPath(); fn(); if (umr) { c.lineWidth = 0.11; c.strokeStyle = "#2a1626"; c.stroke(); } else { c.fillStyle = f; c.fill(); } };
        // Beine
        for (const [bx, d] of [[-0.42, 1], [0.62, 1], [-0.62, 0], [0.42, 0]]) flae(d ? F.d : F.f, () => c.roundRect(bx - 0.075, 0, 0.15, 0.6, 0.05));
        // Schwanz
        c.beginPath(); c.moveTo(0.78, 1.12); c.quadraticCurveTo(0.96 + sw, 0.9, 0.88 + sw, 0.45); c.lineWidth = umr ? 0.15 : 0.055; c.strokeStyle = umr ? "#2a1626" : F.d; c.stroke();
        // Rumpf, Euter
        flae("#ffb9a6", () => c.ellipse(0.42, 0.5, 0.17, 0.12, 0, 0, TAU));
        flae(F.f, () => { c.moveTo(-0.72, 1.0); c.quadraticCurveTo(-0.72, 1.3, -0.45, 1.28); c.quadraticCurveTo(0.1, 1.2, 0.6, 1.27); c.quadraticCurveTo(0.86, 1.25, 0.82, 0.95); c.quadraticCurveTo(0.8, 0.55, 0.45, 0.55); c.quadraticCurveTo(-0.1, 0.44, -0.5, 0.52); c.quadraticCurveTo(-0.76, 0.6, -0.72, 1.0); });
        // Kopf
        c.save();
        c.translate(-0.78, 1.2 + kopf);
        flae(F.f, () => c.ellipse(-0.02, 0.06, 0.2, 0.17, -0.3, 0, TAU));
        flae(F.f, () => { c.moveTo(-0.02, 0.2); c.lineTo(-0.36, -0.03); c.quadraticCurveTo(-0.42, -0.2, -0.26, -0.21); c.lineTo(0.1, -0.12); c.closePath(); });
        flae(F.m, () => c.ellipse(-0.3, -0.12, 0.13, 0.1, -0.5, 0, TAU));
        flae(F.f, () => c.ellipse(0.2, 0.13, 0.13, 0.06, 0.35, 0, TAU));
        flae("#fbf0d6", () => { c.moveTo(-0.08, 0.2); c.quadraticCurveTo(-0.2, 0.34, -0.12, 0.45); c.quadraticCurveTo(-0.08, 0.32, 0.03, 0.24); });
        flae("#fbf0d6", () => { c.moveTo(0.04, 0.22); c.quadraticCurveTo(0.18, 0.36, 0.13, 0.46); c.quadraticCurveTo(0.24, 0.34, 0.13, 0.18); });
        if (!umr) { kreis(c, -0.12, 0.08, 0.038, "#1d0f18"); kreis(c, -0.36, -0.1, 0.022, "#5a2f2a"); kreis(c, -0.135, 0.095, 0.013, "#ffffff"); }
        c.restore();
        if (!umr) {
          c.fillStyle = F.s;
          if (art) { oval(c, -0.12, 1.02, 0.24, 0.15, 0.3); c.fill(); oval(c, 0.5, 0.9, 0.2, 0.2, 0); c.fill(); oval(c, 0.12, 0.66, 0.13, 0.08, 0); c.fill(); } else { c.beginPath(); c.moveTo(-0.6, 0.62); c.quadraticCurveTo(0.1, 0.5, 0.76, 0.72); c.quadraticCurveTo(0.7, 0.56, 0.45, 0.555); c.quadraticCurveTo(-0.1, 0.445, -0.5, 0.52); c.fill(); }
          c.fillStyle = "#2a1626"; for (const bx of [-0.42, 0.62, -0.62, 0.42]) c.fillRect(bx - 0.075, 0, 0.15, 0.07);
        }
        // Glocke
        flae("#d8342c", () => c.rect(-0.62, 0.72, 0.09, 0.42));
        flae("#ffc63a", () => { c.moveTo(-0.66, 0.74); c.lineTo(-0.5, 0.74); c.lineTo(-0.44, 0.52); c.lineTo(-0.72, 0.52); c.closePath(); });
      }
    });
  }

  function kind(art, bild) {
    const F = [["#ff4a2e", "#ffd23f", "#1f6fd0"], ["#2fb5e8", "#ff4a2e", "#ffffff"], ["#ffd23f", "#7a4be0", "#ff4a2e"], ["#37c077", "#ffffff", "#ff7a2e"]][art];
    return sprite(`kind${art}${bild}`, -0.62, -0.12, 0.62, 1.42, (c) => {
      const k = bild ? 0.05 : 0;
      for (const p of [0, 1]) {
        const u = p === 0;
        const fl = (f, fn) => { c.beginPath(); fn(); if (u) { c.lineWidth = 0.1; c.strokeStyle = "#1a1240"; c.stroke(); } else { c.fillStyle = f; c.fill(); } };
        // Schneepflug: die Ski vorn zusammen.
        fl("#ffd23f", () => { c.moveTo(-0.46, 0.02); c.lineTo(-0.06, -0.06); c.lineTo(-0.04, 0.0); c.lineTo(-0.44, 0.1); c.closePath(); });
        fl("#ffb02e", () => { c.moveTo(0.46, 0.02); c.lineTo(0.06, -0.06); c.lineTo(0.04, 0.0); c.lineTo(0.44, 0.1); c.closePath(); });
        fl(F[2], () => c.roundRect(-0.22, 0.05, 0.17, 0.3, 0.05));
        fl(F[2], () => c.roundRect(0.05, 0.05, 0.17, 0.3, 0.05));
        fl(F[0], () => c.roundRect(-0.25, 0.27 + k, 0.5, 0.44, 0.15));
        fl(F[0], () => c.ellipse(-0.33, 0.52 + k, 0.09, 0.17, -0.5, 0, TAU));
        fl(F[0], () => c.ellipse(0.33, 0.52 + k, 0.09, 0.17, 0.5, 0, TAU));
        fl("#ffd9b8", () => c.arc(0, 0.86 + k, 0.2, 0, TAU));
        fl(F[1], () => { c.arc(0, 0.92 + k, 0.215, -0.05, Math.PI + 0.05); c.closePath(); });
        fl(F[2], () => c.arc(0, 1.2 + k, 0.085, 0, TAU));
        if (!u) {
          rund(c, -0.17, 0.83 + k, 0.34, 0.13, 0.06, "#1a1240");
          rund(c, -0.14, 0.86 + k, 0.13, 0.07, 0.03, "#7fe3ff"); rund(c, 0.01, 0.86 + k, 0.13, 0.07, 0.03, "#7fe3ff");
          c.beginPath(); c.arc(0, 0.78 + k, 0.06, Math.PI, TAU); c.lineWidth = 0.025; c.strokeStyle = "#8a3a2e"; c.stroke();
          rund(c, -0.13, 0.36 + k, 0.26, 0.24, 0.03, "#ffffff"); c.fillStyle = F[2]; c.fillRect(-0.03, 0.4 + k, 0.06, 0.16);
        }
      }
    });
  }

  function triste() {
    return sprite("triste", -1.75, -0.1, 1.75, 3.35, (c) => {
      const um = () => { c.beginPath(); c.moveTo(-1.42, 0); c.bezierCurveTo(-1.75, 0.9, -1.1, 1.7, -0.42, 2.5); c.quadraticCurveTo(-0.12, 2.85, 0, 3.2); c.quadraticCurveTo(0.12, 2.85, 0.42, 2.5); c.bezierCurveTo(1.1, 1.7, 1.75, 0.9, 1.42, 0); c.closePath(); };
      um(); c.lineWidth = 0.14; c.strokeStyle = "#3a1f26"; c.stroke(); c.fillStyle = "#f2b52e"; c.fill();
      c.save(); um(); c.clip();
      c.beginPath(); c.moveTo(0.25, 3.3); c.quadraticCurveTo(0.2, 1.5, 0.55, -0.1); c.lineTo(2, -0.1); c.lineTo(2, 3.3); c.closePath(); c.fillStyle = "#c9822a"; c.fill();
      const r = kern.wuerfel(8);
      for (let i = 0; i < 95; i += 1) { const x = (r() - 0.5) * 3.1, y = r() * 3; strich(c, [x, y, x + x * 0.12 + (r() - 0.5) * 0.1, y - 0.22 - r() * 0.2], 0.035, ["#ffdf7a", "#a8641f", "#ffcb4a", "#d8962a"][i % 4]); }
      c.restore();
      strich(c, [-0.55, 2.28, 0, 2.05, 0.55, 2.28], 0.07, "#7a4a22"); strich(c, [-1.06, 1.55, 0, 1.2, 1.06, 1.55], 0.07, "#7a4a22");
      c.fillStyle = "#7a4a22"; c.fillRect(-0.32, 1.95, 0.1, 0.12);
    });
  }

  function baer(bild, schlaeft) {
    if (schlaeft) return sprite(`baerS${bild}`, -1.1, -0.35, 1.1, 0.75, (c) => {
      const k = bild * 0.03;
      c.beginPath(); c.ellipse(0, -0.05, 0.86, 0.5 + k, 0, 0, Math.PI); c.closePath(); c.fillStyle = "#5d3a28"; c.fill();
      kreis(c, -0.56, 0.05, 0.27, "#6e4731"); kreis(c, -0.4, 0.3, 0.09, "#5d3a28"); kreis(c, -0.7, 0.28, 0.085, "#5d3a28");
      oval(c, -0.74, -0.02, 0.14, 0.1, 0, "#b98a64"); kreis(c, -0.86, 0.01, 0.045, "#1d0f18");
      c.beginPath(); c.arc(-0.6, 0.1, 0.05, Math.PI, TAU); c.lineWidth = 0.025; c.strokeStyle = "#1d0f18"; c.stroke();
      c.beginPath(); c.moveTo(-0.35, 0.42 + k); c.quadraticCurveTo(0.2, 0.68 + k, 0.72, 0.28); c.quadraticCurveTo(0.95, 0.1, 1.05, -0.3); c.lineTo(-1.05, -0.3); c.quadraticCurveTo(-0.9, -0.08, -0.5, -0.1); c.quadraticCurveTo(-0.1, 0.0, 0.05, 0.22); c.quadraticCurveTo(0, 0.34, -0.35, 0.42 + k); c.fillStyle = "#ffffff"; c.fill();
    });
    return sprite(`baer${bild}`, -1.05, -0.08, 0.95, 2.2, (c) => {
      const s = [0, 1, 0, -1][bild];
      for (const p of [0, 1]) {
        const u = p === 0;
        const fl = (f, fn) => { c.beginPath(); fn(); if (u) { c.lineWidth = 0.13; c.strokeStyle = "#1f1018"; c.stroke(); } else { c.fillStyle = f; c.fill(); } };
        fl("#4f2f20", () => c.roundRect(0.08 + s * 0.14, 0, 0.3, 0.66, 0.12));
        fl("#6e432b", () => c.roundRect(-0.36 - s * 0.14, 0, 0.32, 0.66, 0.12));
        fl("#4f2f20", () => c.ellipse(-0.42, 1.36 + s * 0.05, 0.34, 0.13, 2.5, 0, TAU));
        fl("#6e432b", () => c.ellipse(0.06, 0.96, 0.5, 0.64, 0, 0, TAU));
        fl("#b98a64", () => c.ellipse(-0.14, 0.9, 0.25, 0.42, 0.06, 0, TAU));
        fl("#6e432b", () => c.arc(-0.06, 1.93, 0.115, 0, TAU));
        fl("#6e432b", () => c.arc(0.27, 1.93, 0.115, 0, TAU));
        fl("#6e432b", () => c.ellipse(0.04, 1.68, 0.35, 0.31, 0, 0, TAU));
        fl("#c79a72", () => c.ellipse(-0.23, 1.59, 0.2, 0.145, 0.1, 0, TAU));
        fl("#7d4e33", () => c.ellipse(-0.36, 1.12 - s * 0.05, 0.36, 0.14, 2.75, 0, TAU));
        if (!u) {
          kreis(c, -0.4, 1.63, 0.06, "#1d0f18"); kreis(c, -0.1, 1.77, 0.042, "#1d0f18"); kreis(c, -0.115, 1.785, 0.014, "#ffffff");
          c.beginPath(); c.ellipse(-0.28, 1.49, 0.1, 0.055, 0, 0, TAU); c.fillStyle = "#8a1f2a"; c.fill();
          poly(c, [-0.35, 1.525, -0.32, 1.525, -0.335, 1.47], "#ffffff"); poly(c, [-0.24, 1.525, -0.21, 1.525, -0.225, 1.47], "#ffffff");
          for (const [a, b] of [[-0.7, 1.26], [-0.74, 1.6]]) for (let i = 0; i < 3; i += 1) poly(c, [a + i * 0.05, b - s * 0.05, a + i * 0.05 + 0.035, b - s * 0.05, a + i * 0.05 - 0.02, b + 0.09 - s * 0.05], "#fff3d8");
        }
      }
    });
  }

  // Die Wächte: eine erstarrte Welle aus Schnee, die nach vorn überhängt.
  function waechteBild(z) {
    if (z.bildW && z.bildM === view.m) return z.bildW;
    const L = z.x1 - z.x0, lift = z.art === "lift";
    const P = farben(1, stimmungBei(z.x0));
    const m = view.m, xa = -1.0, xb = L + 0.4, yb = 3.75;
    const c = leinwand((xb - xa) * m, (yb + 0.1) * m);
    const x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, -xa * m, yb * m);
    const form = () => {
      x.beginPath();
      x.moveTo(-0.55, 0.85);
      x.bezierCurveTo(-0.05, 0.98, 0.3, 1.45, 0.12, 2.1);
      x.bezierCurveTo(0.0, 2.45, -0.45, 2.42, -0.78, 2.18);
      x.bezierCurveTo(-0.78, 2.75, -0.32, 3.2, 0.3, 3.18);
      const n = 18;
      for (let i = 2; i <= n; i += 1) { const u = i / n; x.lineTo(u * L, kern.waechteHoch(z, z.x0 + u * L) + 0.06); }
      if (lift) x.lineTo(L + 0.02, 3.2);
      else x.quadraticCurveTo(L + 0.2, 1.05, L + 0.4, 0.98);
      x.lineTo(lift ? L + 0.02 : L + 0.4, lift ? 0 : 0.9);
      if (lift) x.lineTo(0.4, 0);
      x.lineTo(lift ? 0.4 : -0.55, 0.85);
      x.closePath();
    };
    form();
    const gr = x.createLinearGradient(0, 3.3, 0, 0.5);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.5, P.g);
    gr.addColorStop(1, P.gd);
    x.fillStyle = gr;
    x.fill();
    x.save();
    form();
    x.clip();
    // Die Höhlung vorn im Schatten.
    x.beginPath(); x.moveTo(-0.9, 0.75); x.bezierCurveTo(-0.05, 0.98, 0.3, 1.45, 0.12, 2.1); x.bezierCurveTo(0.0, 2.45, -0.45, 2.42, -0.9, 2.1); x.bezierCurveTo(-0.2, 2.75, 0.75, 2.4, 0.72, 1.55); x.bezierCurveTo(0.7, 1.05, 0.3, 0.72, -0.9, 0.5); x.closePath();
    x.fillStyle = P.zu("alpD", "h1", 0.35); x.fill();
    x.lineCap = "round";
    for (let i = 0; i < 4; i += 1) { x.beginPath(); x.moveTo(0.55 + i * 0.28, 2.75 - i * 0.42); x.bezierCurveTo(L * 0.4, 2.85 - i * 0.44, L * 0.62, 2.2 - i * 0.4, L * 0.98, 1.6 - i * 0.36 + (lift ? 1.2 : 0)); x.lineWidth = 0.07; x.strokeStyle = P.al("alpD", 0.4); x.stroke(); }
    x.restore();
    x.lineJoin = "round";
    x.beginPath(); x.moveTo(-0.78, 2.18); x.bezierCurveTo(-0.78, 2.75, -0.32, 3.2, 0.3, 3.18);
    for (let i = 2; i <= 18; i += 1) x.lineTo(i / 18 * L, kern.waechteHoch(z, z.x0 + i / 18 * L) + 0.03);
    x.lineWidth = 0.09; x.strokeStyle = "#ffffff"; x.stroke();
    // Die Spitzen der Stangen schauen heraus.
    const n = z.schmal ? 1 : Math.max(1, Math.round(L / 1.9));
    for (let i = 0; i <= n; i += 1) { const u = lerp(0.12, L - 0.12, i / n), y = Math.max(1, kern.waechteHoch(z, z.x0 + u)) - 0.1, t = (lift ? 3.75 : 3.4); if (t > y) { x.fillStyle = "#2a1a30"; x.fillRect(u - 0.075, y, 0.15, t - y + 0.04); x.fillStyle = "#ff4a2e"; x.fillRect(u - 0.05, y, 0.1, t - y); oval(x, u, t + 0.04, 0.1, 0.06, 0, "#ffffff"); } }
    z.bildW = { c, ox: Math.round(xa * m), oy: Math.round(yb * m) };
    z.bildM = view.m;
    return z.bildW;
  }

  function eisvorhang() {
    return sprite("eis", -0.95, -0.1, 0.95, 4.9, (c) => {
      const f = () => { c.beginPath(); c.moveTo(-0.72, 4.85); c.lineTo(0.72, 4.85); c.lineTo(0.6, 3.3); c.lineTo(0.66, 1.7); c.lineTo(0.5, 0.75); c.lineTo(0.7, 0); c.lineTo(-0.7, 0); c.lineTo(-0.5, 0.8); c.lineTo(-0.62, 1.9); c.lineTo(-0.56, 3.2); c.closePath(); };
      f(); c.lineWidth = 0.13; c.strokeStyle = "#173a72"; c.stroke();
      const gr = c.createLinearGradient(-0.7, 0, 0.7, 0); gr.addColorStop(0, "#f2fdff"); gr.addColorStop(0.45, "#a4e4fa"); gr.addColorStop(1, "#4fa9e0"); c.fillStyle = gr; c.fill();
      c.save(); f(); c.clip();
      for (const [x, b, k] of [[-0.42, 0.16, "#ffffff"], [-0.12, 0.09, "#d8f6ff"], [0.14, 0.17, "#7fcdf0"], [0.42, 0.12, "#2f86c8"]]) { c.beginPath(); c.moveTo(x - b, 4.9); c.lineTo(x + b, 4.9); c.lineTo(x + b * 0.4, 2.2); c.lineTo(x + b * 0.8, 0); c.lineTo(x - b * 0.7, 0); c.lineTo(x - b * 0.2, 2.4); c.closePath(); c.fillStyle = k; c.globalAlpha = 0.75; c.fill(); }
      c.restore();
      for (const [x, l] of [[-0.86, 0.9], [0.84, 1.1], [-0.76, 0.5]]) poly(c, [x - 0.09, 4.85, x + 0.09, 4.85, x, 4.85 - l], "#c9f1ff");
    });
  }

  function lohnBild(art) {
    return sprite(`lohn${art}`, -0.55, -0.55, 0.55, 0.55, (c) => {
      const gr = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.54);
      gr.addColorStop(0, art ? "rgba(190,245,255,0.95)" : "rgba(255,240,150,0.95)");
      gr.addColorStop(0.5, art ? "rgba(120,220,255,0.4)" : "rgba(255,225,90,0.42)");
      gr.addColorStop(1, art ? "rgba(120,220,255,0)" : "rgba(255,225,90,0)");
      c.fillStyle = gr;
      c.fillRect(-0.55, -0.55, 1.1, 1.1);
      if (art) { kristallForm(c, 0, 0, 0.36, "#1f5fae", 0.13); kristallForm(c, 0, 0, 0.36, "#ffffff", 0.065); kreis(c, 0, 0, 0.07, "#8fe9ff"); } else {
        c.save(); c.shadowBlur = 0; edelweissForm(c, 0, 0, 0.4, "#7a6a3a", "#7a6a3a"); c.restore();
        edelweissForm(c, 0, 0, 0.36, "#ffffff", "#e6ecdf");
        for (const [x, y] of [[0, 0], [0.07, 0.03], [-0.06, 0.05], [0.02, -0.07], [-0.05, -0.04]]) kreis(c, x, y, 0.045, "#ffc91f");
      }
    });
  }

  function frontBild(will) {
    return sprite(`front${will}`, -1.5, -1, 1.5, 11, (c) => {
      const f = will ? [170, 225, 255] : [255, 205, 90];
      const gr = c.createLinearGradient(-1.5, 0, 1.5, 0);
      gr.addColorStop(0, rgba(f, 0)); gr.addColorStop(0.42, rgba(f, 0.32)); gr.addColorStop(0.5, rgba([255, 255, 255], 0.85)); gr.addColorStop(0.58, rgba(f, 0.55)); gr.addColorStop(1, rgba(f, 0));
      c.fillStyle = gr; c.fillRect(-1.5, -1, 3, 12);
    });
  }
  function frontTafel(will) {
    return sprite(`fronttafel${will}`, -0.6, -0.1, 0.6, 3.7, (c) => {
      c.fillStyle = "#3a2438"; c.fillRect(-0.06, 0, 0.12, 2.7);
      kreis(c, 0, 3.05, 0.54, "#2a1a30"); kreis(c, 0, 3.05, 0.48, will ? "#1d3f96" : "#ff7a2e");
      if (will) kristallForm(c, 0, 3.05, 0.32, "#ffffff", 0.07);
      else { c.beginPath(); for (let i = 0; i < 8; i += 1) { const a = i / 8 * TAU; c.moveTo(Math.cos(a) * 0.24, 3.05 + Math.sin(a) * 0.24); c.lineTo(Math.cos(a) * 0.37, 3.05 + Math.sin(a) * 0.37); } c.lineWidth = 0.075; c.strokeStyle = "#ffe48a"; c.stroke(); kreis(c, 0, 3.05, 0.18, "#fff3b8"); }
    });
  }

  // ---------------------------------------------------------------------------
  // Der Vorrat: Kacheln und Himmel, gemalt, bevor man sie braucht
  // ---------------------------------------------------------------------------
  const vorrat = { weg: [new Map(), new Map()], fern: [new Map(), new Map()], nah: [new Map(), new Map()], himmel: [null, null], bald: [null, null], welt: null };
  function vorratLeeren() {
    for (const l of [vorrat.weg, vorrat.fern, vorrat.nah]) for (const m of l) m.clear();
    vorrat.himmel = [null, null];
    vorrat.bald = [null, null];
    sprites.clear();
  }
  function wegHolen(i, jahr) {
    let k = vorrat.weg[jahr].get(i);
    if (!k) { k = wegKachel(state.S.W, i, jahr); vorrat.weg[jahr].set(i, k); }
    return k;
  }
  function kachelHolen(art, i, jahr) {
    const M = vorrat[art][jahr];
    let k = M.get(i);
    if (!k) {
      k = art === "fern" ? fernKachel(i, jahr) : nahKachel(i, jahr);
      M.set(i, k);
    }
    return k;
  }
  // Der Himmel wandelt sich in Stufen – und immer nur in der Welle: Dort
  // fällt es nicht auf, und gemalt wird die nächste Stufe schon vorher.
  const himmelStufe = (x) => Math.round(stimmungBei(x) * 4) / 4;
  function himmelHolen(jahr) {
    if (!vorrat.himmel[jahr]) {
      const h = himmelSchritte(jahr, himmelStufe(state.S ? state.S.x : 0));
      for (const s of h.schritte) s();
      vorrat.himmel[jahr] = h;
    }
    return vorrat.himmel[jahr];
  }
  function himmelTausch(jahr) {
    const b = vorrat.bald[jahr];
    if (b && b.i >= b.schritte.length) { vorrat.himmel[jahr] = b; vorrat.bald[jahr] = null; }
  }
  // Je Bild höchstens eine Sache auf Vorrat malen.
  function vorratTakt() {
    if (!view.pw || !state.S || state.phase === "ende") return;
    // Solange die Welle läuft, hat das Bild genug zu tun.
    if (state.welle && state.zeit - state.welle.t0 < WELLE) return;
    const S = state.S;
    kern.weltBis(S.W, S.x + 60);
    const i0 = Math.floor((S.x - view.links) / KACH), i1 = Math.floor((S.x + view.pw / view.m) / KACH) + 1;
    for (const M of vorrat.weg) for (const k of M.keys()) if (k < i0 - 1) M.delete(k);
    const jetzt = state.bildJahr;
    for (let i = i0; i <= i1; i += 1) for (const j of [jetzt, 1 - jetzt]) if (!vorrat.weg[j].has(i)) { anwaermen(wegHolen(i, j).c); return; }
    for (const [art, F] of [["nah", NAH], ["fern", FERN]]) {
      const w = Math.round(F.b * F.u * view.m), px = S.x * F.p * view.m;
      const a = Math.floor(px / w) - 1, b = Math.floor((px + view.pw) / w) + 1;
      for (const M of vorrat[art]) for (const k of M.keys()) if (k < a - 1) M.delete(k);
      for (let i = a + 1; i <= b; i += 1) for (const j of [jetzt, 1 - jetzt]) if (!vorrat[art][j].has(i)) { anwaermen(kachelHolen(art, i, j)); return; }
    }
    for (const z of S.W.z) { if (z.x1 < S.x) continue; if (z.x0 > S.x + 22) break; if ((z.art === "waechte" || z.art === "lift") && !(z.bildW && z.bildM === view.m)) { anwaermen(waechteBild(z).c); return; } }
    for (const j of [1 - jetzt, jetzt]) {
      const soll = himmelStufe(S.x + 25);
      const h = vorrat.himmel[j];
      let b = vorrat.bald[j];
      if (h && h.n === soll) continue;
      if (!b || b.n !== soll) { b = himmelSchritte(j, soll); b.i = 0; vorrat.bald[j] = b; return; }
      if (b.i < b.schritte.length) { b.schritte[b.i](); b.i += 1; anwaermen(b.c); return; }
    }
  }
  // Vor dem ersten Bild: alles, was gleich zu sehen ist.
  function vorratFuellen() {
    if (vorrat.welt !== state.S.W) {
      vorrat.welt = state.S.W;
      for (const M of vorrat.weg) M.clear();
      // Ein neuer Lauf beginnt wieder am Mittag.
      for (const j of [0, 1]) { if (vorrat.himmel[j] && vorrat.himmel[j].n !== 0) vorrat.himmel[j] = null; vorrat.bald[j] = null; for (const a of ["fern", "nah"]) for (const k of vorrat[a][j].keys()) if (k > 6) vorrat[a][j].delete(k); }
    }
  }

  // ---------------------------------------------------------------------------
  // Kamera, Haar und Wetter
  // ---------------------------------------------------------------------------
  function kameraTakt(dt) {
    const S = state.S;
    // Sie folgt dem Weg, nicht den Hüpfern – und schaut etwas voraus.
    const v = S.v * 0.5;
    const soll = (kern.boden(S.W, S.x) * 2 + kern.boden(S.W, S.x + v * 0.6) + kern.boden(S.W, S.x + v * 1.3)) / 4;
    const k = 1 - Math.exp(-dt * (3.2 + S.v * 0.16));
    state.camY += (soll - state.camY) * k;
    state.camLang += (soll - state.camLang) * (1 - Math.exp(-dt * 0.55));
  }

  // Zopf und Schal: fünf Glieder, vom Fahrtwind gestreckt.
  const GLIED = 5;
  const haar = { x: new Float32Array(GLIED), y: new Float32Array(GLIED), u: new Float32Array(GLIED), v: new Float32Array(GLIED) };
  function haarTakt(dt) {
    const S = state.S;
    const lauft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const wind = lauft ? S.v : 1.2;
    const n = dt > 0.02 ? 3 : 2, h = dt / n;
    for (let q = 0; q < n; q += 1) {
      let ax = 0, ay = 0;
      for (let i = 0; i < GLIED; i += 1) {
        const fl = Math.sin(state.zeit * 21 - i * 1.5) * (3 + wind * 1.1);
        haar.u[i] += (-wind * 9 - haar.u[i] * 7) * h;
        haar.v[i] += (-26 + fl * 3 - (lauft ? S.vy * 5 : 0) - haar.v[i] * 7) * h;
        let nx = haar.x[i] + haar.u[i] * h, ny = haar.y[i] + haar.v[i] * h;
        const dx = nx - ax, dy = ny - ay, d = Math.hypot(dx, dy) || 1;
        const l = 0.15;
        nx = ax + dx / d * l; ny = ay + dy / d * l;
        if (h > 0) { haar.u[i] = haar.u[i] * 0.4 + (nx - haar.x[i]) / h * 0.6; haar.v[i] = haar.v[i] * 0.4 + (ny - haar.y[i]) / h * 0.6; }
        haar.x[i] = nx; haar.y[i] = ny;
        ax = nx; ay = ny;
      }
    }
  }

  // Schneeflocken im Winter, Pollen und Blütenblätter im Sommer: x und y von
  // 0 bis 1 über das Bild, z: wie nah.
  const wetter = [];
  for (let i = 0; i < 54; i += 1) wetter.push({ x: Math.random(), y: Math.random(), z: Math.pow(Math.random(), 1.6), w: Math.random() * TAU });
  function wetterTakt(dt) {
    const S = state.S;
    if (!view.m) return;
    const b = view.pw / view.m, h = view.ph / view.m;
    const vx = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet ? S.v : 0;
    const winter = state.bildJahr;
    for (const f of wetter) {
      f.w += dt * (1.2 + f.z);
      f.x -= dt * (vx * (0.35 + f.z * 0.9) + (winter ? 0.7 : 0.35)) / b + Math.sin(f.w) * dt * 0.02;
      f.y += dt * (winter ? 1.1 + f.z * 2.2 : 0.15 + 0.3 * Math.sin(f.w * 1.3)) / h;
      if (f.x < -0.04) f.x += 1.08;
      if (f.y > 1.03) f.y -= 1.06; else if (f.y < -0.03) f.y += 1.06;
    }
  }
  function flockeBild(jahr, art) {
    return sprite(`wetter${jahr}${art}`, -0.2, -0.2, 0.2, 0.2, (c) => {
      if (jahr) {
        if (art === 2) kristallForm(c, 0, 0, 0.16, "rgba(255,255,255,0.95)", 0.032);
        else kreis(c, 0, 0, art ? 0.075 : 0.045, "rgba(255,255,255,0.92)");
      } else if (art === 2) { oval(c, 0, 0, 0.11, 0.055, 0.6, "#ffffff"); oval(c, 0.02, 0.01, 0.06, 0.02, 0.6, "#ffb8cf"); } else kreis(c, 0, 0, art ? 0.05 : 0.032, art ? "rgba(255,246,190,0.95)" : "rgba(255,255,255,0.8)");
    });
  }
  function zeichneWetter() {
    const j = state.bildJahr;
    const s0 = flockeBild(j, 0), s1 = flockeBild(j, 1), s2 = flockeBild(j, 2);
    const n = j ? wetter.length : 22;
    // Nur über dem Weg: Im Boden schneit es nicht.
    const tief = view.boden - (j ? 0.7 : 0.2) * view.m;
    for (let i = 0; i < n; i += 1) {
      const f = wetter[i], s = f.z < 0.35 ? s0 : f.z < 0.8 ? s1 : s2;
      g.drawImage(s.c, Math.round(f.x * view.pw), Math.round(f.y * tief - 0.4 * view.m));
    }
  }

  // ---------------------------------------------------------------------------
  // Die Hirtin mit dem Gitzi im Räf
  // ---------------------------------------------------------------------------
  // Alles in Metern, der Fuss bei (0, 0), y nach oben, sie schaut nach
  // rechts. Zweimal gemalt: zuerst der helle Rand (wie ein Aufkleber), dann
  // die Farben.
  let gang = 0;                   // 0: Rand, 1: Farbe
  let randFarbe = "#fff6e0";
  let nurFarbe = null;            // Geister: alles in einer Farbe
  const RAND_B = 0.1;
  const GROSS = 1.12;             // im Bild etwas grösser, als sie rechnet
  function voll(farbe) {
    if (gang) { g.fillStyle = nurFarbe || farbe; g.fill(); } else { g.lineWidth = RAND_B; g.strokeStyle = randFarbe; g.stroke(); }
  }
  function glied(x0, y0, x1, y1, x2, y2, b, farbe) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineWidth = gang ? b : b + RAND_B;
    g.strokeStyle = gang ? nurFarbe || farbe : randFarbe;
    g.stroke();
  }
  const kn = { x: 0, y: 0 };
  // Das Knie (oder der Ellbogen) zwischen zwei Punkten; vor: nach vorn gebeugt.
  function gelenk(x0, y0, x1, y1, l1, l2, vor) {
    let dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 0.01;
    const D = Math.min(d, (l1 + l2) * 0.995);
    dx /= d; dy /= d;
    const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    kn.x = x0 + dx * a - dy * h * vor;
    kn.y = y0 + dy * a + dx * h * vor;
  }
  const fu = { x: 0, y: 0 };
  function fussBei(p, weit) {
    const q = p - Math.floor(p);
    if (q < 0.4) { fu.x = lerp(0.44, -0.42, q / 0.4) * weit; fu.y = 0.03; } else {
      const u = (q - 0.4) / 0.6;
      fu.x = lerp(-0.42, 0.44, glatt(u)) * weit;
      fu.y = 0.03 + 0.5 * Math.sin(Math.PI * Math.pow(u, 0.75)) * weit;
    }
  }

  function zeichneHirtin(x, y, jahr, P) {
    const m = view.m;
    const px = X(x), py = Y(y);
    if (px < -2 * m || px > view.pw + 2 * m) return;
    g.save();
    g.translate(px, py);
    g.scale(m * GROSS, -m * GROSS);
    if (P.w) { g.translate(0, 0.7); g.rotate(P.w); g.translate(0, -0.7); }
    const st = P.stauch || 0;
    g.scale(1 - st * 0.7, 1 + st);
    g.lineCap = "round";
    g.lineJoin = "round";
    // Haltung.
    const steh = P.steht, luft = !P.fest, gleit = P.gleitet;
    const ph = P.schritt;
    const wipp = steh ? 0.012 * Math.sin(state.zeit * 3) : luft || gleit ? 0 : 0.05 * Math.sin(ph * TAU * 2 + 0.6);
    const hy = (gleit ? 0.66 : steh ? 0.8 : 0.79) + wipp;
    const le = P.lehne;
    // Füsse
    let fx1, fy1, fx2, fy2;
    if (steh) { fx1 = 0.12; fy1 = 0.03; fx2 = -0.1; fy2 = 0.03; } else if (gleit) { fx1 = 0.36; fy1 = 0.03; fx2 = -0.34; fy2 = 0.03; } else if (luft) {
      const k = clamp(0.5 - P.vy * 0.07, 0, 1);       // 0 steigt, 1 fällt
      fx1 = lerp(0.34, 0.26, k); fy1 = lerp(0.42, 0.06, k); fx2 = lerp(-0.46, -0.2, k); fy2 = lerp(0.2, 0.2, k);
    } else { fussBei(ph, 1); fx1 = fu.x; fy1 = fu.y; fussBei(ph + 0.5, 1); fx2 = fu.x; fy2 = fu.y; }
    // Schultern und Kopf folgen der Neigung.
    const sx = le * 0.55 + 0.02, sy = hy + 0.44;
    const kx = sx + 0.07 + le * 0.18, ky = sy + 0.31;
    const arm = steh ? 0.25 : luft ? 1.6 : Math.sin(ph * TAU);
    const F = jahr
      ? { rock: "#e2272f", rock2: "#b3182a", leib: "#e2272f", arm: "#e2272f", arm2: "#b3182a", bein: "#2b2350", schuh: "#5a2f1e", hand: "#ffffff" }
      : { rock: "#ee3a34", rock2: "#c4242c", leib: "#2a2350", arm: "#ffffff", arm2: "#d9dcf0", bein: "#ffd8b4", schuh: "#6a3a22", hand: "#ffd8b4" };
    for (gang = 0; gang < 2; gang += 1) {
      // Der hintere Arm, das hintere Bein.
      gelenk(sx - 0.02, sy - 0.03, sx - 0.02 - 0.32 * arm, sy - 0.4 + 0.18 * Math.abs(arm), 0.26, 0.24, -1);
      glied(sx - 0.02, sy - 0.03, kn.x, kn.y, sx - 0.02 - 0.32 * arm + 0.08, sy - 0.38 + 0.2 * Math.abs(arm), 0.1, F.arm2);
      gelenk(-0.02, hy - 0.04, fx2, fy2 + 0.06, 0.41, 0.41, 1);
      glied(-0.02, hy - 0.04, kn.x, kn.y, fx2, fy2 + 0.07, 0.115, F.bein);
      glied(fx2 - 0.03, fy2 + 0.04, fx2 + 0.02, fy2 + 0.035, fx2 + 0.12, fy2 + 0.04, 0.1, F.schuh);
      // Räf: der Korb auf dem Rücken, darin das Gitzi.
      const rx = sx - 0.31, ry = sy - 0.2, rw = 0.05 * Math.sin(ph * TAU * 2 + 1.6);
      const zx = rx - 0.02, zy = ry + 0.42 + rw;
      g.beginPath(); g.ellipse(zx - 0.03, zy - 0.06, 0.14, 0.17, 0, 0, TAU); voll("#fdf6ea");
      g.beginPath(); g.ellipse(zx + 0.03, zy + 0.13, 0.135, 0.115, -0.2, 0, TAU); voll("#ffffff");
      g.beginPath(); g.ellipse(zx + 0.15, zy + 0.09, 0.08, 0.065, -0.3, 0, TAU); voll("#f6ddc8");
      const oh = 0.35 + rw * 7 + (luft ? 0.5 : 0);
      g.beginPath(); g.ellipse(zx - 0.11, zy + 0.17 + rw, 0.105, 0.045, -oh, 0, TAU); voll("#8a5a3c");
      glied(zx + 0.0, zy + 0.23, zx - 0.02, zy + 0.29, zx - 0.07, zy + 0.33, 0.035, "#c9b28a");
      g.beginPath(); g.moveTo(rx - 0.19, ry + 0.27); g.lineTo(rx + 0.17, ry + 0.27); g.lineTo(rx + 0.13, ry - 0.23); g.lineTo(rx - 0.13, ry - 0.23); g.closePath(); voll("#b9782f");
      if (gang && !nurFarbe) {
        g.lineWidth = 0.03; g.strokeStyle = "#7d4a1c";
        g.beginPath();
        for (let i = 0; i < 4; i += 1) { g.moveTo(rx - 0.17 + i * 0.01, ry + 0.17 - i * 0.12); g.lineTo(rx + 0.15 - i * 0.01, ry + 0.17 - i * 0.12); }
        g.stroke();
        g.fillStyle = "#1c1020"; g.beginPath(); g.arc(zx + 0.06, zy + 0.16, 0.022, 0, TAU); g.fill();
      }
      // Zopf oder Schal.
      const ax = jahr ? sx - 0.02 : kx - 0.13, ay = jahr ? sy + 0.1 : ky - 0.03;
      g.beginPath();
      g.moveTo(ax, ay);
      for (let i = 0; i < GLIED; i += 1) g.lineTo(ax + haar.x[i] * (jahr ? 1.15 : 0.62), ay + haar.y[i] * (jahr ? 1.15 : 0.62));
      const hb = jahr ? 0.12 : 0.085;
      g.lineWidth = gang ? hb : hb + RAND_B; g.strokeStyle = gang ? nurFarbe || (jahr ? "#ffc21f" : "#6e3f22") : randFarbe; g.stroke();
      // Das vordere Bein.
      gelenk(0.03, hy - 0.04, fx1, fy1 + 0.06, 0.41, 0.41, 1);
      const bx = kn.x, by = kn.y;
      glied(0.03, hy - 0.04, bx, by, fx1, fy1 + 0.07, 0.125, F.bein);
      glied(fx1 - 0.03, fy1 + 0.04, fx1 + 0.02, fy1 + 0.035, fx1 + 0.13, fy1 + 0.04, 0.11, F.schuh);
      // Rock oder Mantelschoss – die Knie heben ihn an.
      const vorn = Math.max(0.2, bx + 0.09), hint = Math.min(-0.24, (luft ? -0.34 : -0.26) - 0.05 * Math.sin(ph * TAU * 2));
      const sb = hy - (jahr ? 0.26 : 0.31);
      g.beginPath();
      g.moveTo(sx - 0.15, hy + 0.17);
      g.lineTo(sx + 0.14, hy + 0.17);
      g.quadraticCurveTo(vorn, hy, vorn, Math.max(sb, by - 0.12));
      g.quadraticCurveTo((vorn + hint) / 2, sb - 0.08, hint, sb + (luft ? 0.1 : 0.02));
      g.quadraticCurveTo(-0.2, hy, sx - 0.15, hy + 0.17);
      g.closePath();
      voll(F.rock);
      if (gang && !nurFarbe) {
        g.beginPath(); g.moveTo(vorn, Math.max(sb, by - 0.12)); g.quadraticCurveTo((vorn + hint) / 2, sb - 0.08, hint, sb + (luft ? 0.1 : 0.02)); g.lineWidth = jahr ? 0.09 : 0.045; g.strokeStyle = jahr ? "#ffffff" : "#ffd23f"; g.stroke();
      }
      // Oberkörper.
      g.beginPath();
      g.moveTo(sx - 0.16, hy + 0.13); g.lineTo(sx + 0.15, hy + 0.13); g.quadraticCurveTo(sx + 0.21, sy - 0.12, sx + 0.13, sy + 0.05); g.lineTo(sx - 0.12, sy + 0.05); g.quadraticCurveTo(sx - 0.18, sy - 0.15, sx - 0.16, hy + 0.13);
      g.closePath();
      voll(F.leib);
      if (gang && !nurFarbe && !jahr) {
        g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(sx + 0.02, sy + 0.05); g.lineTo(sx + 0.14, sy + 0.05); g.lineTo(sx + 0.17, sy - 0.1); g.closePath(); g.fill();
        g.fillStyle = "#3f9fe0"; g.beginPath(); g.moveTo(vorn * 0.55, hy + 0.13); g.lineTo(sx + 0.13, hy + 0.15); g.quadraticCurveTo(vorn - 0.02, hy, vorn - 0.03, Math.max(sb, by - 0.12) + 0.05); g.lineTo(vorn * 0.35, sb + 0.03); g.closePath(); g.fill();
      }
      // Kopf.
      g.beginPath(); g.arc(kx, ky, 0.165, 0, TAU); voll("#ffd8b4");
      if (jahr) {
        g.beginPath(); g.arc(kx - 0.01, ky + 0.03, 0.185, -0.02, Math.PI + 0.35); g.closePath(); voll("#2b57c8");
        g.beginPath(); g.arc(kx - 0.1, ky + 0.25, 0.08, 0, TAU); voll("#ffffff");
        g.beginPath(); g.ellipse(sx + 0.03, sy + 0.09, 0.16, 0.075, 0.1, 0, TAU); voll("#ffc21f");
        if (gang && !nurFarbe) { g.lineWidth = 0.06; g.strokeStyle = "#ffffff"; g.beginPath(); g.moveTo(kx - 0.18, ky + 0.01); g.lineTo(kx + 0.17, ky + 0.05); g.stroke(); }
      } else {
        g.beginPath(); g.arc(kx - 0.03, ky + 0.01, 0.175, Math.PI * 0.42, Math.PI * 1.35); g.closePath(); voll("#6e3f22");
        g.beginPath(); g.ellipse(kx - 0.02, ky + 0.1, 0.34, 0.07, 0.12, 0, TAU); voll("#ffd76a");
        g.beginPath(); g.ellipse(kx - 0.035, ky + 0.15, 0.17, 0.13, 0.12, 0, Math.PI); g.closePath(); voll("#ffd76a");
        if (gang && !nurFarbe) { g.lineWidth = 0.05; g.strokeStyle = "#e2272f"; g.beginPath(); g.moveTo(kx - 0.2, ky + 0.125); g.lineTo(kx + 0.13, ky + 0.165); g.stroke(); }
      }
      if (gang && !nurFarbe) {
        g.fillStyle = "#1c1020";
        if (P.w) { g.lineWidth = 0.025; g.strokeStyle = "#1c1020"; g.beginPath(); g.moveTo(kx + 0.06, ky + 0.03); g.lineTo(kx + 0.12, ky - 0.03); g.moveTo(kx + 0.12, ky + 0.03); g.lineTo(kx + 0.06, ky - 0.03); g.stroke(); } else { g.beginPath(); g.ellipse(kx + 0.09, ky, 0.022, 0.035, 0, 0, TAU); g.fill(); }
        g.fillStyle = "#ff9d86"; g.beginPath(); g.arc(kx + 0.05, ky - 0.065, 0.035, 0, TAU); g.fill();
        g.lineWidth = 0.022; g.strokeStyle = "#a8382e"; g.beginPath(); g.arc(kx + 0.1, ky - 0.06, 0.04, -2.4, -0.5); g.stroke();
      }
      // Der vordere Arm.
      const hx = sx + 0.02 + 0.34 * arm + (steh ? 0.02 : 0.05), hyy = sy - 0.36 + (luft ? 0.42 : 0.2 * Math.abs(arm));
      gelenk(sx + 0.02, sy - 0.02, hx, hyy, 0.26, 0.25, -1);
      glied(sx + 0.02, sy - 0.02, kn.x, kn.y, hx, hyy, 0.115, F.arm);
      g.beginPath(); g.arc(hx, hyy, 0.055, 0, TAU); voll(F.hand);
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Die beiden Welten und die Welle dazwischen
  // ---------------------------------------------------------------------------
  // Wie weit die Welle ist (m, von der Hirtin aus) – und wann sie einen Ort
  // erreicht: Dort wachsen die Dinge aus dem Boden.
  const weiteBis = () => Math.hypot(Math.max(view.links, view.pw / view.m - view.links), Math.max(view.boden, view.ph - view.boden) / view.m) + 1;
  function wellenWeite(W) {
    if (!W) return Infinity;
    const u = (state.zeit - W.t0) / WELLE;
    if (u >= 1) return Infinity;
    return weiteBis() * (0.035 + 0.965 * u * (0.55 + 0.45 * u));
  }
  // 0 … 1 (mit kleinem Überschwung): wie weit ein Ding bei x schon gewachsen ist.
  function gewachsen(x) {
    const W = state.welle;
    if (!W) return 1;
    const R = weiteBis(), d = Math.min(1, Math.abs(x - state.bildX) / R);
    // Umkehrung von wellenWeite: 0.45u² + 0.55u = d
    const u = (-0.55 + Math.sqrt(0.3025 + 1.8 * d)) / 0.9;
    const t = (state.zeit - W.t0 - u * WELLE * 0.9) / 0.17;
    if (t <= 0) return 0.02;
    if (t >= 1) { return 1; }
    const q = t - 1;
    return 1 + 2.2 * q * q * q + 1.2 * q * q;
  }

  function zeichneWelt(jahr, waechst) {
    const S = state.S, m = view.m;
    g.drawImage(himmelHolen(jahr).c, 0, 0);
    // Hügel und Wiesen, jede Kachel an ihrer Parallaxe.
    const vert = clamp(state.camY - state.camLang, -3, 3) * m;
    for (let e = 0; e < 2; e += 1) {
      const F = e ? NAH : FERN, art = e ? "nah" : "fern";
      const w = Math.round(F.b * F.u * m);
      const off = Math.round(state.camX * F.p * m);
      const i0 = Math.floor(off / w), i1 = Math.floor((off + view.pw) / w);
      const y = view.boden + Math.round(vert * (e ? 0.3 : 0.12)) - Math.round((F.hoch * F.u + F.auf) * m);
      for (let i = i0; i <= i1; i += 1) g.drawImage(kachelHolen(art, i, jahr), i * w - off, y);
    }
    // Der Weg.
    const w = Math.round(KACH * m);
    const i0 = Math.floor(camPx / w), i1 = Math.floor((camPx + view.pw) / w);
    for (let i = i0; i <= i1; i += 1) { const k = wegHolen(i, jahr); g.drawImage(k.c, i * w - camPx, view.boden + camPy - k.oy); }
    dinge(jahr, waechst);
    void S;
  }

  // Was auf dem Weg steht: gewachsen, wenn die Welle es erreicht.
  function dinge(jahr, waechst) {
    const S = state.S, L = S.W.z, t = state.zeit;
    const xa = camPx / view.m - 2.5, xb = (camPx + view.pw) / view.m + 2.5;
    for (let i = Math.max(0, S.z0 - 6); i < L.length && L[i].x0 < xb; i += 1) {
      const z = L[i];
      if (z.x1 < xa) continue;
      const b = z.b, W = z.x1 - z.x0;
      if (jahr) {
        if (z.art === "waechte" || z.art === "lift") stelle(waechteBild(z), z.x0, b, waechst ? gewachsen(z.x0 + W / 2) : 1);
        else if (z.art === "ski") {
          const n = Math.max(1, Math.round((W - 0.5) / 0.92));
          for (let k = 0; k < n; k += 1) { const x = z.x0 + 0.62 + (W - 1.24) * (n > 1 ? k / (n - 1) : 0.5); stelle(kind((k + z.bild) % 4, Math.sin(t * 5 + k * 1.9) > 0 ? 1 : 0), x, b + K.SCHNEE - 0.04, waechst ? gewachsen(x) : 1); }
        } else if (z.art === "vorhang") stelle(eisvorhang(), z.m, b, waechst ? gewachsen(z.m) : 1);
        else if (z.art === "baer") { const x = S.baerNr === z.nr ? S.baerX : z.m; stelle(baer(Math.sin(t * 1.6) > 0 ? 1 : 0, true), x, b + K.SCHNEE); zzz(x - 0.5, b + K.SCHNEE + 0.75, t); }
      } else {
        if (z.art === "kuehe") {
          const n = Math.max(1, Math.round((W - 0.6) / 2.05));
          for (let k = 0; k < n; k += 1) { const x = z.x0 + 1.4 + (W - 2.6) * (n > 1 ? k / (n - 1) : 0.5); stelle(kuh((k + z.bild) % 2, Math.floor(t * 2.6 + k * 1.7) & 3), x, b, waechst ? gewachsen(x) : 1); }
        } else if (z.art === "fuder") stelle(triste(), (z.x0 + z.x1) / 2, b, waechst ? gewachsen((z.x0 + z.x1) / 2) : 1);
        else if (z.art === "baer") { const x = S.baerNr === z.nr ? S.baerX : z.m; stelle(baer(Math.floor(t * 6) & 3, false), x, b, waechst ? gewachsen(x) : 1); }
        else if (z.art === "vorhang") wasserfall(z.m, b, t);
      }
      if (z.art === "front") { stelle(frontBild(z.will), z.x0, b + (jahr ? K.SCHNEE : 0)); stelle(frontTafel(z.will), z.x0, b + (jahr ? 0.7 : 0)); }
    }
    // Edelweiss und Kristalle.
    const D = S.W.ding;
    for (let i = Math.max(0, S.d0 - 4); i < D.length && D[i].x < xb; i += 1) {
      const d = D[i];
      if (d.art !== jahr || d.x < xa || S.weg.has(i)) continue;
      stelle(lohnBild(d.art), d.x, d.y + (d.art ? 0 : 0.36) + 0.06 * Math.sin(t * 4 + d.x), waechst ? Math.min(1, gewachsen(d.x)) : 1);
    }
  }

  function zzz(x, y, t) {
    const m = view.m;
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i += 1) {
      const k = (t * 0.55 + i / 3) % 1;
      g.globalAlpha = Math.sin(k * Math.PI);
      g.font = `800 ${Math.round((0.26 + k * 0.22) * m)}px system-ui, sans-serif`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("Z", X(x - k * 0.55), Y(y + k * 0.95));
    }
    g.globalAlpha = 1;
  }

  function wasserfall(x, b, t) {
    const m = view.m, px = X(x), y0 = Y(b + 4.78), y1 = Y(b);
    if (px < -m || px > view.pw + m) return;
    const w = 0.62 * m, h = y1 - y0;
    g.fillStyle = "rgba(120,225,240,0.62)";
    g.fillRect(px - w / 2, y0, w, h);
    g.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 6; i += 1) {
      const k = (t * (1.5 + (i % 3) * 0.23) + i * 0.37) % 1, l = h * 0.24;
      const a = Math.max(y0, y0 + k * (h + l) - l), e = Math.min(y1, y0 + k * (h + l));
      if (e > a) g.fillRect(px - w / 2 + (0.08 + i * 0.155) * w, a, Math.max(1, 0.055 * m), e - a);
    }
    for (let i = 0; i < 5; i += 1) {
      const k = (t * 1.7 + i * 0.21) % 1;
      g.globalAlpha = 0.8 * (1 - k);
      g.beginPath(); g.arc(px + (i - 2) * 0.2 * m, y1 - k * 0.3 * m, (0.08 + k * 0.15) * m, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }

  // Der Rand der Welle: im Winter kantig wie ein Eisstern, im Sommer rund
  // wie eine Blüte.
  function wellenForm(cx, cy, r, jahr) {
    g.beginPath();
    if (jahr) {
      const n = 24;
      for (let i = 0; i <= n * 2; i += 1) {
        const a = (i / n / 2) * TAU + 0.2, q = i % 2 ? r * 0.91 : r * (i % 4 ? 1 : 1.07);
        if (i) g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); else g.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
    } else {
      const n = 14;
      g.moveTo(cx + Math.cos(0) * r * 0.95, cy);
      for (let i = 0; i < n; i += 1) {
        const a = ((i + 0.5) / n) * TAU, e = ((i + 1) / n) * TAU;
        g.quadraticCurveTo(cx + Math.cos(a) * r * 1.16, cy + Math.sin(a) * r * 1.16, cx + Math.cos(e) * r * 0.95, cy + Math.sin(e) * r * 0.95);
      }
    }
    g.closePath();
  }

  function wellenRand(cx, cy, r, jahr, u) {
    wellenForm(cx, cy, r, jahr);
    g.globalAlpha = 0.95 - 0.5 * u;
    g.lineJoin = "round";
    g.lineWidth = (0.34 + 0.5 * u) * view.m;
    g.strokeStyle = jahr ? "#a5ecff" : "#ffe27a";
    g.stroke();
    g.lineWidth = (0.13 + 0.15 * u) * view.m;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Teilchen, Zahlen, Zeichen
  // ---------------------------------------------------------------------------
  function zeichneTeile() {
    const m = view.m;
    for (const t of TEILE) {
      if (t.leben <= 0) continue;
      const k = t.leben / t.max;
      const px = X(t.x), py = Y(t.y);
      if (px < -20 || px > view.pw + 20 || py < -20 || py > view.ph + 20) continue;
      g.globalAlpha = k > 0.5 ? 1 : k * 2;
      g.fillStyle = t.farbe;
      if (t.art === "schnee" || t.art === "tropfen" || t.art === "blase") {
        const r = t.r * m * (t.art === "schnee" ? 0.6 + (1 - k) * 0.8 : 1);
        g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill();
      } else {
        const c = Math.cos(t.w), s = Math.sin(t.w), a = t.r * m * 1.5, b = t.r * m * (t.art === "bluete" ? 0.7 : t.art === "stern" ? 0.45 : 0.3);
        g.beginPath();
        g.moveTo(px + c * a, py + s * a); g.lineTo(px - s * b, py + c * b); g.lineTo(px - c * a, py - s * a); g.lineTo(px + s * b, py - c * b);
        g.closePath(); g.fill();
        if (t.art !== "bluete") {
          g.beginPath();
          g.moveTo(px - s * a, py + c * a); g.lineTo(px + c * b, py + s * b); g.lineTo(px + s * a, py - c * a); g.lineTo(px - c * b, py - s * b);
          g.closePath(); g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }

  const SCHRIFT = "system-ui, -apple-system, \"Segoe UI\", sans-serif";
  function zeichneZahlen() {
    if (!state.zahlen.length) return;
    const m = view.m;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = `900 ${Math.round(0.5 * m)}px ${SCHRIFT}`;
    for (const z of state.zahlen) {
      const k = (state.zeit - z.t0) / 0.9;
      if (k >= 1) continue;
      const px = X(z.x) , py = Y(z.y + 0.5 + 0.9 * (1 - (1 - k) * (1 - k)));
      g.globalAlpha = clamp((1 - k) * 3, 0, 1);
      g.lineWidth = 0.13 * m; g.strokeStyle = z.was ? "#123a86" : "#7a3a12";
      g.strokeText("+10", px, py);
      g.fillStyle = z.was ? "#d6f8ff" : "#fff2b0";
      g.fillText("+10", px, py);
    }
    g.globalAlpha = 1;
  }

  // Für Neue: Über den ersten Tipps steht, was als Nächstes gut ist.
  function markeBild(will) {
    return sprite(`marke${will}`, -0.75, -1.25, 0.75, 0.75, (c) => {
      poly(c, [-0.24, -0.5, 0.24, -0.5, 0, -1.12], "#ffffff");
      kreis(c, 0, 0, 0.66, "#ffffff");
      kreis(c, 0, 0, 0.56, will ? "#1d4fc0" : "#ff8a1f");
      if (will) kristallForm(c, 0, 0, 0.38, "#ffffff", 0.08);
      else { c.beginPath(); for (let i = 0; i < 8; i += 1) { const a = i / 8 * TAU; c.moveTo(Math.cos(a) * 0.29, Math.sin(a) * 0.29); c.lineTo(Math.cos(a) * 0.43, Math.sin(a) * 0.43); } c.lineWidth = 0.09; c.strokeStyle = "#fff3b8"; c.stroke(); kreis(c, 0, 0, 0.21, "#fff3b8"); }
    });
  }
  function zeichneMarken() {
    if (!state.neuling || state.autopilot || state.phase === "zuschauen" || state.endet) return;
    const S = state.S, T = S.W.taps;
    for (let i = 0; i < 5 && i < T.length; i += 1) {
      const t = T[i], will = i % 2 ? 0 : 1;
      if (t.x < S.x - 1.5 || t.x > S.x + 20) continue;
      if (S.x > t.x && S.jahr === will) continue;
      const nah = clamp(1 - Math.abs(t.x - S.x) / 3, 0, 1);
      stelle(markeBild(will), t.x, kern.boden(S.W, t.x) + 3.75 + 0.1 * Math.sin(state.zeit * 6) - nah * 0.3);
    }
  }

  function zeichneAnsage() {
    const A = state.ansage;
    if (!A || state.phase === "bereit") return;
    const t = state.zeit - A.t0;
    if (t > 2.6) { state.ansage = null; return; }
    const k = clamp(t / 0.16, 0, 1) * clamp((2.6 - t) / 0.4, 0, 1);
    const d = view.dpr;
    let gr = Math.round(clamp(view.cssW / 25, 14, 22) * d);
    g.font = `800 ${gr}px ${SCHRIFT}`;
    let w = g.measureText(A.text).width;
    if (w > view.pw - gr * 3) { gr = Math.floor(gr * (view.pw - gr * 3) / w); g.font = `800 ${gr}px ${SCHRIFT}`; w = g.measureText(A.text).width; }
    g.textAlign = "center";
    g.textBaseline = "middle";
    const cx = view.pw / 2, cy = view.frei * d + gr * 1.9;
    g.globalAlpha = k;
    g.fillStyle = "rgba(18,14,48,0.78)";
    g.beginPath();
    g.roundRect(cx - w / 2 - gr * 0.9, cy - gr, w + gr * 1.8, gr * 2, gr);
    g.fill();
    g.fillStyle = "#ffffff";
    g.fillText(A.text, cx, cy + d);
    g.globalAlpha = 1;
  }

  const POSE = { fest: true, gleitet: false, steht: false, schritt: 0, lehne: 0, stauch: 0, vy: 0, w: 0 };
  const POSE_G = { fest: true, gleitet: false, steht: false, schritt: 0, lehne: 0.18, stauch: 0, vy: 0, w: 0 };
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const S = state.S;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10, y = kern.boden(S.W, Math.min(x, S.W.px)) + o.b / 100;
      POSE_G.schritt = x * 0.42;
      const c = Math.round(o.c) || 0;
      g.globalAlpha = 0.42 * (o.blass ?? 1);
      nurFarbe = o.farbe || "#d9c7ff";
      randFarbe = "rgba(255,255,255,0.25)";
      zeichneHirtin(x, y, c & 1, POSE_G);
      nurFarbe = null;
      randFarbe = "#fff6e0";
      g.globalAlpha = 1;
    });
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const x = o.a / 10, d = Math.round(x - S.x);
      return { ...o, sx: X(x) / dpr, sy: Y(kern.boden(S.W, Math.min(x, S.W.px)) + o.b / 100 + 2.15) / dpr, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    vorratFuellen();
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const a = laeuft ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const x = laeuft ? lerp(state.vor.x, S.x, a) : S.x;
    const y = laeuft ? lerp(state.vor.y, S.y, a) : S.y;
    state.bildX = x;
    let wackX = 0, wackY = 0;
    if (state.stoss > 0 && !ruhig()) { wackX = Math.sin(state.zeit * 91) * state.stoss * 0.1; wackY = Math.cos(state.zeit * 77) * state.stoss * 0.08; }
    state.camX = x - view.links + wackX;
    camPx = Math.round(state.camX * view.m);
    camPy = Math.round((state.camY + wackY) * view.m);

    const W = state.welle;
    const R = wellenWeite(W);
    if (W && R !== Infinity) {
      const alt = wellenWeite(W.alt);
      if (alt !== Infinity) {
        zeichneWelt(W.alt.von, false);
        g.save();
        wellenForm(X(x), Y(y + 0.8), alt * view.m, W.von);
        g.clip();
        zeichneWelt(W.von, false);
        g.restore();
        wellenRand(X(x), Y(y + 0.8), alt * view.m, W.von, 1);
      } else {
        // Die alte Welt nur noch dort, wo die Welle nicht schon war: Reicht
        // sie links über die ganze Höhe, bleibt rechts ein Streifen.
        const ri = R * view.m * 0.9, dy = Math.max(Y(y + 0.8), view.ph - Y(y + 0.8));
        const ab = ri > dy ? Math.floor(X(x) + Math.sqrt(ri * ri - dy * dy)) - 4 : 0;
        const li = ab > 0 && X(x) - Math.sqrt(ri * ri - dy * dy) < 0;
        if (li && ab < view.pw) { g.save(); g.beginPath(); g.rect(ab, 0, view.pw - ab, view.ph); g.clip(); zeichneWelt(W.von, false); g.restore(); } else if (!li) zeichneWelt(W.von, false);
      }
      const cx = X(x), cy = Y(y + 0.8), r = R * view.m;
      g.save();
      wellenForm(cx, cy, r, W.nach);
      g.clip();
      zeichneWelt(W.nach, true);
      g.restore();
      wellenRand(cx, cy, r, W.nach, (state.zeit - W.t0) / WELLE);
    } else {
      const wachsend = W && state.zeit - W.t0 < WELLE + 0.25;
      if (W && !wachsend) state.welle = null;
      zeichneWelt(state.bildJahr, Boolean(wachsend));
    }

    zeichneMarken();
    zeichneGeister();

    // Die Hirtin mit ihrem Schatten.
    const V = state.verlust;
    if (V) {
      POSE.fest = !V.nass && !V.loch && V.ruht; POSE.steht = false; POSE.gleitet = false; POSE.vy = V.vy; POSE.w = V.w || 0.001; POSE.lehne = 0.1; POSE.stauch = 0; POSE.schritt = state.schritt;
      zeichneHirtin(V.x, V.y - (V.ruht || (V.w === 1.45) ? 0.5 : 0), S.jahr, POSE);
    } else {
      const z = kern.dingBei(S.W, x, Math.max(0, S.z0 - 1));
      const gr = kern.grund(S.W, x, S.jahr, S.P, z, y);
      const h = y - gr;
      if (gr > -500 && h < 6) {
        g.globalAlpha = clamp(0.34 - h * 0.05, 0.08, 0.34);
        g.fillStyle = S.jahr ? "#1d3a86" : "#1c3a12";
        g.beginPath(); g.ellipse(X(x), Y(gr) , (0.42 - h * 0.03) * view.m, 0.085 * view.m, 0, 0, TAU); g.fill();
        g.globalAlpha = 1;
      }
      POSE.fest = S.fest || S.hebt; POSE.steht = state.phase === "bereit"; POSE.gleitet = S.eis && S.fest && laeuft; POSE.vy = S.vy; POSE.w = 0;
      POSE.lehne = state.lehne; POSE.stauch = state.stauch; POSE.schritt = state.schritt;
      zeichneHirtin(x, y, S.jahr, POSE);
    }
    zeichneTeile();
    zeichneWetter();
    zeichneZahlen();
    zeichneAnsage();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seinem eigenen Weg: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit denselben Weg, und sie rennt
  // Schritt für Schritt neu – mit denselben Tipps in denselben Schritten.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    aufAnfang();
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
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      if (S.tick % K.EIN === 0) {
        // Die Tipps der nächsten Schritte stehen in der Probe danach.
        const o = lauf.ort(Math.min((S.tick + K.EIN) * K.TAKT_MS, lauf.dauer));
        const c = o ? Math.max(0, Math.round(o.c) || 0) : 0;
        state.ziel = { a: o ? Math.round(o.a) : 0, b: o ? Math.round(o.b) : 0, c };
      }
      schrittEins(Boolean((state.ziel.c >> 2) & (1 << (S.tick % K.EIN))));
      // Damals war hier Schluss (c, Bit 2) – auch wenn der Kern es anders
      // sähe (eine sehr lange Aufzeichnung ist dünner).
      if (!S.aus && S.tick % K.EIN === 0 && (state.ziel.c & 2)) { kern.brechen(S); sturzBild("aus", true); }
      n += 1;
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Vor dem Start wechselt die Welt von selbst hin und her; der Lauf beginnt
  // immer im Sommer.
  function aufAnfang() {
    const S = state.S;
    state.demo = 0;
    S.P = 0;
    S.y = 0;
    state.vor.x = 0;
    state.vor.y = 0;
    if (S.jahr) { S.jahr = 0; welleAb(0); }
  }

  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    aufAnfang();
    state.phase = "spiel";
    state.rest = 0;
    state.tipps.length = 0;
    state.maske = 0;
    shell.setPhase("play");
    gegner?.los();
    gegner?.takt(0, probe());
    kulisseAn();
    ton("jahreszeiten.los", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(Math.floor(zufall.zahl() * 4294967296)));
    kern.weltBis(state.S.W, 60);
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.halt = 0;
    state.tipps.length = 0;
    state.maske = 0;
    state.ziel = { a: 0, b: 0, c: 0 };
    state.vor.x = 0;
    state.vor.y = 0;
    state.welle = null;
    state.bildJahr = 0;
    state.bildX = 0;
    state.camX = 0;
    state.demo = 0.9;
    state.seitTipp = 9;
    state.stoss = 0;
    state.stauch = 0;
    state.stauchV = 0;
    state.lehne = 0;
    state.ansage = null;
    state.angesagt = new Set();
    state.zahlen.length = 0;
    state.verlust = null;
    state.camY = kern.boden(state.S.W, 0);
    state.camLang = state.camY;
    state.runden = Number(store.read()?.runs) || 0;
    state.neuling = state.runden < 3;
    for (const t of TEILE) t.leben = 0;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    promptEl = shell.el("p", "cm-prompt jhz-prompt", "");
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
    const text = "Tippen wechselt zwischen Sommer und Winter. Nimm die Jahreszeit, in der der Weg frei ist!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    // Er steht im Boden unter dem Weg.
    const oben = `${Math.round(view.boden / view.dpr + (view.hoch ? 1.6 : 1.1) * view.mc)}px`;
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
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
    see: "Im Sommer in den See gefallen",
    bach: "Im Sommer in den Bach gefallen",
    buckel: "Über den Buckel im Eis gestolpert",
    spalte: "In die Spalte gefallen",
    kuehe: "In die Kühe gelaufen",
    fuder: "In die Heutriste gelaufen",
    baer: "Dem Bären in die Arme gelaufen",
    ski: "In die Skischule gelaufen",
    vorhang: "Am Eisvorhang angestossen",
    galerie: "An der verschneiten Galerie angestossen",
    waechte: "In die Wächte gelaufen",
    lift: "An der Felswand hängen geblieben",
    fels: "An die Felsstufe geprallt",
    aus: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam – nur wenn ein Lohn dabei war
    // (sonst wäre die Rechnung dieselbe Zahl noch einmal).
    const S = state.S;
    const lohn = S.blumen + S.kristalle > 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: lohn ? [
        { was: `${S.meter} Meter`, punkte: S.meter },
        S.blumen ? { was: `${S.blumen} Edelweiss`, mal: `× ${K.LOHN}`, punkte: K.LOHN * S.blumen } : null,
        S.kristalle ? { was: `${S.kristalle} ${S.kristalle === 1 ? "Eiskristall" : "Eiskristalle"}`, mal: `× ${K.LOHN}`, punkte: K.LOHN * S.kristalle } : null,
      ].filter(Boolean) : null,
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${Math.round((S.tick * K.TAKT_MS) / 1000)} Sekunden`,
        `${S.wechsel} ${S.wechsel === 1 ? "Wechsel" : "Wechsel"}`,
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
    title: "Jahreszeiten",
    area: "geschwindigkeit",
    accent: "#FFC53A",
    accentDark: "#C8322B",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "seasonRun", fassung: "j1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "seasonRun", host, art: "tempo", fassung: "j1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten: Jeder Tipp ist ein Wechsel
  // ---------------------------------------------------------------------------
  function tippen(zeitStempel) {
    if (state.phase === "bereit") {
      if (!shell.live) losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    // Wann genau: Die Spieluhr stand beim letzten Bild (last) auf S.ms + rest.
    const S = state.S;
    let spaeter = zeitStempel - last;
    if (!(spaeter > -120 && spaeter < 120)) spaeter = 0;
    const ms = S.ms + state.rest + spaeter;
    if (state.tipps.length < 6) state.tipps.push(Math.max(S.ms, ms));
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "ende" || state.phase === "zuschauen") return;
    tippen(event.timeStamp || performance.now());
  });
  const TASTEN = new Set([" ", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "W", "s", "S", "a", "A", "d", "D"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (!event.repeat) tippen(event.timeStamp || performance.now());
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Weg als Text: die ersten n Dinge – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) {
    const W = state.S.W;
    while (W.z.length < n + 1) kern.weltBis(W, W.px + 1);
    const z = (v) => Math.round(v * 100) / 100;
    return W.z.slice(0, n).map((d) => `${d.art}${z(d.x0)}-${z(d.x1)}/${z(d.b)}`).join(" ") + " | " + W.taps.slice(0, n).map((t) => z(t.x)).join(",");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappJahreszeiten = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, vorratTakt,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { streu, lesen, spaet, patzer, saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
