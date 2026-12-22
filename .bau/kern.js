  // --- Kern: Anfang ---
  // Der Kern: Weg, Jahreszeit, Schnee, Läuferin und Pilot – ohne Bild und Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); alle EIN Schritte (33 ms) steht eine
      // Probe in der Aufzeichnung. Ein Tipp gilt auf den Schritt genau.
      TAKT_MS: 11, EIN: 3,
      // Das Tempo (m/s) nach Metern: [ab, Tempo], dazwischen gleichmässig.
      TEMPO: [[0, 6.3], [70, 7.4], [240, 9.2], [520, 11.2], [900, 13.2], [1500, 15.6], [2600, 19]],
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
      EIS: 0.9, WAECHTE: 3.1, DECKE: 2.3, KUH: 1.3, FUDER: 2.9, SKI: 1.0, BUCKEL: 0.5, BAER: 1.8, LIFT: 3,
      // So tief (m) sinkt sie, bis der See, die Spalte sie hat.
      TIEF_SEE: 0.38, TIEF_SPALTE: 1.7,
      // Edelweiss und Kristall: so viele Punkte.
      LOHN: 10,
      // Die Enge nach der Spielzeit (s): Luft je Seite eines Tipps und was
      // zwischen zwei Dingen darüber hinaus frei ist (s).
      LUFT: [[0, 0.34], [9, 0.25], [20, 0.17], [40, 0.118], [70, 0.084], [110, 0.06], [160, 0.043], [230, 0.028]],
      RUHE: [[0, 0.95], [9, 0.58], [20, 0.34], [40, 0.21], [70, 0.14], [110, 0.075], [160, 0.03], [230, 0]],
      // Wie lang (s) man an einer Stelle bleibt – kürzeste und längste.
      LANG: [[0, 0.62], [20, 0.42], [60, 0.3], [120, 0.22], [200, 0.16]],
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
