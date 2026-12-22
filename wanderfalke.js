/*
 * wanderfalke.js – Wanderfalke.
 * ---------------------------------------------------------------------------
 * Der schnellste Sturz der Welt: Ein Wanderfalke fliegt hoch durch ein
 * Alpental, man schaut ihm über den Rücken. Halten legt die Flügel an – er
 * stürzt, bis gegen 380 km/h –, loslassen öffnet sie: Er fängt sich ab und
 * schiesst mit allem Schwung wieder hinauf. Der Finger lenkt dabei links und
 * rechts, relativ, egal wo er liegt.
 *
 * Höhe wird zu Tempo und Tempo zu Höhe (flug): Angelegt bremst ihn fast
 * nichts, offen kostet jede Sekunde. Wer nur gleitet, sinkt bis auf den
 * Boden. Kraft gibt die Beute: Tauben, Schnepfen und Enten mit einem Ring aus
 * Licht. Nur im Sturz und schnell genug (K.V_SCHLAG, der Ring wird golden)
 * schlägt er sie; sonst weichen sie aus. Je schneller der Schlag, desto mehr
 * Punkte (+1 bis +5), und jeder weitere kurz danach zählt einen mehr
 * (K.SERIE). Tief über See oder Wiese abfangen: +1, ganz tief +2, und Schwung
 * dazu. Durch den Felsbogen: +3. Dem Adler entwischt: +2.
 *
 * Aus ist es am Boden, am Fels, am Baum, am Seil und an der Gondel. Der Adler
 * wirft ihn aus der Bahn, der Ballon federt.
 *
 * Alles kommt einzeln und an fester Stelle dazu (FEST): Tauben, Aufwind,
 * Schnepfen, Felsbogen, Seilbahn, das Nebelmeer mit dem nächsten Tal
 * darunter, Adler, Ballone, Nebelmeer, Nacht mit Böen. Danach mischt die Saat.
 *
 * Gerechnet wird in Talkoordinaten: z talabwärts, u quer dazu (die Mitte des
 * Tals ist u = 0, auch in der Kurve), y hoch. Feste Schritte (K.TAKT_MS), nur
 * Grundrechenarten und Wurzeln: Dieselbe Saat (zufall.js) und dieselbe Hand
 * geben auf jedem Gerät denselben Lauf. Die Aufzeichnung (geist.js) fasst je
 * drei Schritte in eine Probe: c trägt, wohin der Finger lenkt (in K.FEIN),
 * und für jeden Schritt, ob gehalten wurde; der Kern rechnet nur mit genau
 * diesen Werten. a und b sagen, wo der Falke ist (z und y).
 *
 * Das Bild (WebGL 2): Das Tal entsteht in Stücken von K.STUECK Metern aus
 * demselben Höhenfeld, mit dem der Kern rechnet, jedes ein einziges Netz aus
 * Flächen mit eingebackenem Licht, voraus gebaut und über mehrere Bilder
 * verteilt (stueckTakt). Dazu Himmel, Wasser, der Falke (Feder für Feder,
 * falkeBauen), Dinge und Lichter. Ohne WebGL zeichnet maleFlach dasselbe Tal
 * als gestaffelte Silhouetten.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "wanderfalke") return;

  const host = document.querySelector("#wfk-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Tal und wer darin fliegt. Federn, Gischt und Blätter
  // nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("falconDive") || {
    neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: das Tal, der Flug, die Beute und was im Weg steht – ohne Bild
  // und ohne Ton. Längen in Metern der Spielwelt, Winkel im Bogenmass.
  function kernBauen() {
    const K = {
      // Ein Schritt dauert 11 ms; die Aufzeichnung fasst EIN Schritte.
      TAKT_MS: 11, EIN: 3, FEIN: 0.25,
      // Der Flug: Schwerkraft, der Winkel des Sturzes, wie schnell er dreht.
      G: 34, STURZ: -0.96, V0: 31, V_MIN: 19,
      KIPP: 3.5, ZIEH: 2.75,
      // Der Widerstand: angelegt (WT · v²), offen (wc + WO · v²).
      WT: 0.0009, WO: 0.00085,
      KMH: 3.9,
      // Der Schlag: so schnell muss er sein; je STUFE mehr Tempo ein Punkt mehr.
      V_SCHLAG: 46, STUFE: 12.9, TRIFFT: 5.6,
      SERIE: 6.5, SERIE_MAX: 5,
      // Tief abfangen: so nah am Boden gibt es einen, so nah zwei Punkte.
      TIEF1: 9, TIEF2: 4.5, V_TIEF: 52,
      BOGEN: 3, ADLER: 2, ADLER_ZEIT: 1.55,
      LEIB: 0.6,
      // Das Tal: die Täler sind so lang, dazwischen geht es so tief hinunter.
      TAL: 2000, TAL1: 1900, STUFE_TIEF: 190,
      STUECK: 120, WEIT: 1500,
      START_Y: 150,
      // Die erste Taube: so weit vor und unter ihm.
      VOR: 47, TIEFER: 56,
    };
    const PI = 3.141592653589793;
    const fl = Math.floor;
    const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
    const misch = (a, b, t) => a + (b - a) * t;
    const weich = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    // Sinus, Cosinus und Arcustangens aus Grundrechenarten: auf jedem Gerät
    // dieselbe letzte Stelle.
    function sin(x) {
      let q = x / (2 * PI);
      q -= fl(q + 0.5);
      const y = 8 * q - 16 * q * (q < 0 ? -q : q);
      return 0.225 * (y * (y < 0 ? -y : y) - y) + y;
    }
    const cos = (x) => sin(x + PI / 2);
    function atan(t) {
      const a = t < 0 ? -t : t;
      const w = a > 1 ? PI / 2 - (1 / a) / (1 + 0.28125 / (a * a)) : a / (1 + 0.28125 * a * a);
      return t < 0 ? -w : w;
    }
    // Immer dieselbe Zahl (0…1) zu derselben Stelle.
    function streu(i, j, s) {
      let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 2147483647 - 58)) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h = Math.imul(h ^ (h >>> 15), 2246822519 | 0);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    // Weiches Rauschen (0…1) auf einem Gitter der Weite 1.
    function rau(x, y, s) {
      const i = fl(x), j = fl(y), fx = x - i, fy = y - j;
      const tx = fx * fx * (3 - 2 * fx), ty = fy * fy * (3 - 2 * fy);
      const a = streu(i, j, s), b = streu(i + 1, j, s), c = streu(i, j + 1, s), d = streu(i + 1, j + 1, s);
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }

    // ------------------------------------------------------------- das Tal
    // Wo die Täler enden: Dort bricht der Boden ab (K.STUFE_TIEF), und das
    // nächste liegt unter dem Nebelmeer.
    const kante = (n) => K.TAL1 + K.TAL * n;             // das Ende des n-ten Tals
    const talNr = (z) => (z < K.TAL1 ? 0 : 1 + fl((z - K.TAL1) / K.TAL));
    function grund(z) {
      const n = talNr(z - 30);
      if (n === 0) return -K.STUFE_TIEF * weich(K.TAL1 - 4, K.TAL1 + 34, z);
      return -K.STUFE_TIEF * (n + weich(kante(n) - 4, kante(n) + 34, z));
    }
    // Wie breit das Tal ist (halb), wie hoch die Hügel darin.
    const breite = (z) => 94 - 46 * weich(200, 5200, z);
    const huegelHoch = (z) => 5 + 13 * weich(350, 4600, z);
    // Der Bach schlängelt sich durch die Mitte, daneben die Strasse.
    const bach = (W, z) => 44 * (rau(z / 170, 0.5, W.s1) - 0.5) * weich(-200, 200, z + 400);
    const KURVE = (W, z) => 150 * (rau(z / 620, 7.5, W.s2) - 0.5) * 2;
    // Die Mitte des Tals in der Welt: x = mitte(z) + u. Am Anfang gerade.
    const mitte = (W, z) => (KURVE(W, z) - KURVE(W, 0)) * weich(60, 700, z);

    // Der See an der Stelle z (oder null) und wie tief drin (0 … 1).
    function seeBei(W, u, z) {
      let m = 0;
      for (let i = 0; i < W.seen.length; i += 1) {
        const s = W.seen[i];
        if (z < s.z0 - 14 || z > s.z1 + 14) continue;
        const q = (2 * z - s.z0 - s.z1) / (s.z1 - s.z0), r = 1 - q * q;
        const w = s.w * (r > 0 ? Math.sqrt(r) : 0) + 9 * (rau(z / 30, 3.5, W.s3) - 0.5) - (r > 0 ? 0 : 12);
        const d = w - (u < s.u ? s.u - u : u - s.u);
        const k = weich(-12, 7, d);
        if (k > m) m = k;
      }
      return m;
    }
    // Die Höhe des Landes, ohne Wasser.
    function land(W, u, z) {
      const g0 = grund(z), B = breite(z), au = u < 0 ? -u : u, seite = u < 0 ? 11 : 23;
      const w = B + 16 * (rau(z / 58, seite, W.s1) - 0.5);
      const n = rau(u / 64 + 9, z / 80, W.s2), m = rau(u / 25, z / 29, W.s3);
      let h = 1.6 + huegelHoch(z) * n * n * 1.75 + 2.4 * m;
      // Der Bach und die Seen graben sich ein.
      const b = u - bach(W, z), ab = b < 0 ? -b : b;
      if (ab < 13) h = misch(-2.4, h, weich(4, 13, ab));
      const see = W.seen.length ? seeBei(W, u, z) : 0;
      if (see > 0) h = misch(h, -5, see);
      // Die Rippen: Felsnasen, die von einer Seite ins Tal ragen.
      for (let i = 0; i < W.rippen.length; i += 1) {
        const r = W.rippen[i], dz = z - r.z;
        if (dz > 34 || dz < -34) continue;
        const q = 1 - (dz * dz) / 1156, e = u * r.s - r.u;
        const zack = 6 * (rau(u / 9, z / 8, W.s3) - 0.5);
        const v = r.h * q * q * weich(-4, 26, e) + (e > 0 ? zack * q : 0);
        if (v > 0) h += v;
      }
      // Die Hänge: zuerst Alp, dann Fels, dann Grat.
      const d = au - w;
      if (d > 0) {
        const gr = rau(u / 105 + 31, z / 130, W.s1), kamm = 1 - (gr < 0.5 ? 1 - 2 * gr : 2 * gr - 1);
        const fein = rau(u / 34, z / 38, W.s2) - 0.5;
        const fern = weich(20, 300, d);
        h += 44 * weich(-6, 58, d) + 0.32 * (d < 90 ? d : 90) + 285 * fern * (0.34 + 0.9 * kamm * kamm) + 46 * fein * weich(20, 120, d);
      }
      return g0 + h;
    }
    // Worauf man fliegen würde: Land oder Wasser.
    function boden(W, u, z) {
      const h = land(W, u, z), g0 = grund(z);
      return h < g0 ? g0 : h;
    }

    // Die Bäume stehen in einem Gitter von BAUM Metern; ob in einem Feld
    // einer steht, sagt der Wald (Rauschen). In der Mitte des Tals selten.
    const BAUM = 13;
    const baum = { da: false, u: 0, z: 0, h: 0, r: 0 };
    function baumBei(W, i, j) {
      baum.da = false;
      const u = (i + 0.2 + 0.6 * streu(i, j, W.s4)) * BAUM, z = (j + 0.2 + 0.6 * streu(j, i, W.s4 + 5)) * BAUM;
      const au = u < 0 ? -u : u, B = breite(z), q = au / B;
      if (z < 40 || au > B + 190) return baum;
      const wald = rau(u / 48 + 3, z / 60, W.s4 + 9);
      const dicht = q < 1 ? (0.03 + 0.5 * weich(0.45, 1.1, q)) * weich(0.42, 0.6, wald) * weich(300, 1300, z) * (0.5 + 0.5 * weich(600, 4000, z)) : 0.62 * weich(0.34, 0.55, wald);
      if (streu(i + 77, j, W.s4 + 3) > dicht) return baum;
      const b = u - bach(W, z);
      if (b > -13 && b < 24) return baum;
      if (W.seen.length && seeBei(W, u, z) > 0) return baum;
      const n = talNr(z), e = z - kante(n), v = z - (n ? kante(n - 1) : -1e6);
      if (e > -50 || v < 60) return baum;
      for (let k = 0; k < W.rippen.length; k += 1) { const r = W.rippen[k]; if (z > r.z - 36 && z < r.z + 36 && u * r.s > r.u - 8) return baum; }
      baum.da = true; baum.u = u; baum.z = z; baum.h = 6.2 + 4.2 * streu(i, j + 9, W.s4); baum.r = 1.5;
      return baum;
    }

    // ---------------------------------------------- was im Tal geschieht
    // Wie es sich mit der Strecke zuspitzt.
    const tempo = (z) => 1.1 + 0.42 * weich(500, 5600, z) + (z > 5600 ? (z - 5600) / 20000 : 0);
    const wc = (z) => 3.6 + 4.2 * weich(500, 5000, z) + (z > 5000 ? (z - 5000) / 900 : 0);
    const kraft = (z) => 11 - 3.5 * weich(700, 6000, z);

    // Die Beute. Eine Taube fliegt geradeaus, eine Schnepfe schlägt Haken,
    // Enten ziehen tief über dem See.
    const ART = {
      t: { v: 13, trifft: 1, heim: 0.8, kegel: 0.36, wink: 0 },
      s: { v: 15, trifft: 1, heim: 0.4, kegel: 0.3, wink: 1 },
      e: { v: 11, trifft: 1.1, heim: 0.7, kegel: 0.36, wink: 0 },
    };
    // Der Fahrplan: was zum ersten Mal kommt, an fester Stelle und allein.
    const FEST = [
      { z: 190, was: "taube", h: 58 }, { z: 300, was: "taube", h: 42 }, { z: 410, was: "taube", h: 50 }, { z: 500, was: "aufwind", neu: 1 }, { z: 560, was: "taube", h: 60 }, { z: 650, was: "paar" },
      { z: 770, was: "schnepfe", neu: 1 }, { z: 880, was: "taube", h: 40 }, { z: 970, was: "schnepfe" }, { z: 1090, was: "bogen", neu: 1 }, { z: 1130, was: "taube", h: 44 }, { z: 1210, was: "aufwind" }, { z: 1270, was: "paar" },
      { z: 1390, was: "seil", neu: 1 }, { z: 1420, was: "taube", h: 38 }, { z: 1520, was: "schnepfe" }, { z: 1620, was: "enten" }, { z: 1700, was: "aufwind" }, { z: 1770, was: "taube", h: 46 },
      { z: 1900, was: "nebel" },
      { z: 2090, was: "paar" }, { z: 2200, was: "adler", neu: 1 }, { z: 2230, was: "taube", h: 40 }, { z: 2330, was: "schnepfe" }, { z: 2420, was: "aufwind" }, { z: 2480, was: "taube", h: 38 }, { z: 2570, was: "ballone", neu: 1 }, { z: 2660, was: "taube", h: 32 },
      { z: 2790, was: "rippe", neu: 1 }, { z: 2820, was: "schnepfe" }, { z: 2930, was: "paar" }, { z: 3040, was: "bogen" }, { z: 3080, was: "taube", h: 44 }, { z: 3170, was: "aufwind" }, { z: 3230, was: "schnepfe" }, { z: 3330, was: "seil" }, { z: 3370, was: "taube", h: 40 }, { z: 3470, was: "adler" }, { z: 3490, was: "schnepfe" }, { z: 3610, was: "enten" }, { z: 3690, was: "aufwind" }, { z: 3780, was: "taube", h: 48 },
      { z: 3900, was: "nebel" },
      { z: 4090, was: "taube", h: 40 }, { z: 4200, was: "boee", neu: 1 }, { z: 4220, was: "schnepfe" }, { z: 4320, was: "aufwind" },
    ];

    function neueWelt(zieh) {
      const zahl = typeof zieh === "function" ? zieh : () => (Number(zieh) % 4294967296) / 4294967296;
      const saat = fl(zahl() * 4294967296) >>> 0;
      const W = {
        saat, z: saat || 1, s1: (saat % 9973) + 1, s2: (saat % 7919) + 20011, s3: (saat % 6133) + 40009, s4: (saat % 5417) + 60013,
        bis: 0, fest: 0, naechst: 0, beute: [], aufwind: [], bogen: [], seile: [], ballone: [], adler: [], boeen: [], rippen: [], seen: [], doerfer: [], sack: [], nr: 0,
      };
      W.seen.push({ z0: 60, z1: 400, u: 0, w: 66 });
      // Die erste Taube fliegt vor ihm her, bis er zum ersten Mal stürzt.
      beuteDazu(W, "t", K.VOR, 0, K.START_Y - K.TIEFER, { mit: true });
      W.doerfer.push({ z: 500, u: -1 });
      weltBis(W, K.WEIT + 200);
      return W;
    }
    function wuerfel(W) {
      W.z = (W.z + 0x6d2b79f5) | 0;
      let t = Math.imul(W.z ^ (W.z >>> 15), 1 | W.z);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    // y ist absolut; z und u, wo sie losfliegt.
    function beuteDazu(W, art, z, u, y, o = {}) {
      const A = ART[art];
      const b = { id: W.nr, art, z0: z, u0: u, y0: y, t0: -1, mit: Boolean(o.mit), weg: 0, wegT: 0, v: o.v ?? A.v, weit: o.weit || 0, takt: o.takt || 1, ph: o.ph || 0, still: Boolean(o.still), z, u, y, vu: 0, neu: Boolean(o.neu) };
      W.nr += 1;
      W.beute.push(b);
      return b;
    }
    const platzU = (W, z, anteil = 0.62) => (wuerfel(W) * 2 - 1) * breite(z) * anteil;

    // Setzt etwas an die Stelle z.
    const SETZE = {
      taube(W, z, o) { beuteDazu(W, "t", z, platzU(W, z, 0.3 + 0.35 * weich(300, 1500, z)), grund(z) + (o.h || 34 + 28 * wuerfel(W))); },
      paar(W, z) {
        const u = platzU(W, z, 0.5), h = grund(z) + 62;
        beuteDazu(W, "t", z, u, h);
        beuteDazu(W, "t", z + 27, u + 5, h - 33);
      },
      schnepfe(W, z, o) {
        const u = platzU(W, z, 0.42), s = weich(900, 4000, z);
        beuteDazu(W, "s", z, u, grund(z) + 36 + 22 * wuerfel(W), { weit: 9 + 8 * s, takt: 1.5 - 0.5 * s, ph: wuerfel(W), neu: o.neu });
      },
      enten(W, z) {
        const w = breite(z) * 0.62;
        W.seen.push({ z0: z - 130, z1: z + 150, u: 0, w });
        const u = platzU(W, z, 0.3);
        for (let i = 0; i < 3; i += 1) beuteDazu(W, "e", z - 20 + i * 20, u + (i - 1) * 9, grund(z) + 15 + i * 1.5);
      },
      see(W, z) { W.seen.push({ z0: z - 120, z1: z + 120, u: 0, w: breite(z) * 0.55 }); },
      aufwind(W, z, o) { W.aufwind.push({ z, u: platzU(W, z, 0.38), ru: 14, rz: 36, neu: Boolean(o.neu), ein: 0 }); },
      bogen(W, z, o) {
        const s = weich(1100, 5200, z);
        W.bogen.push({ z, u: platzU(W, z, 0.22), w: 31 - 13 * s, h: 58 - 20 * s, oben: 84 + 8 * wuerfel(W) - 6 * s, durch: 0, neu: Boolean(o.neu) });
        W.seen.push({ z0: z - 90, z1: z + 95, u: 0, w: 44 });
      },
      seil(W, z, o) {
        const n = z > 4400 && wuerfel(W) < 0.6 ? 2 : 1, s = wuerfel(W) < 0.5 ? -1 : 1;
        for (let i = 0; i < n; i += 1) {
          const y = grund(z) + (n === 1 ? 52 + 10 * wuerfel(W) : 34 + i * 44);
          W.seile.push({ z: z + i * 7, yA: y + s * 15, yB: y - s * 15, L: breite(z) + 95, sag: 15, v: (7 + 4 * wuerfel(W)) * s, u0: -s * breite(z) * (0.2 + 0.5 * wuerfel(W)), t0: -1, vorbei: 0, neu: Boolean(o.neu) });
        }
      },
      ballone(W, z, o) {
        const n = 3 + (z > 4000 ? 1 : 0);
        for (let i = 0; i < n; i += 1) W.ballone.push({ z: z + i * 46, u0: klemm(((i % 2) * 2 - 1) * breite(z) * (0.12 + 0.45 * wuerfel(W)), -80, 80), y0: grund(z) + 44 + 34 * wuerfel(W), r: 11.5, ph: wuerfel(W), farbe: fl(wuerfel(W) * 5), u: 0, y: 0, stoss: -9, neu: Boolean(o.neu && !i), n: W.nr++ });
      },
      adler(W, z, o) { W.adler.push({ z, t0: -1, u: 0, y: 0, aus: 0, s: wuerfel(W) < 0.5 ? -1 : 1, neu: Boolean(o.neu) }); },
      boee(W, z, o) { W.boeen.push({ z, t0: -1, s: wuerfel(W) < 0.5 ? -1 : 1, aus: 0, neu: Boolean(o.neu) }); },
      rippe(W, z) { const s = wuerfel(W) < 0.5 ? -1 : 1; W.rippen.push({ z, s, u: 2 + 12 * wuerfel(W), h: 46 + 20 * wuerfel(W) }); },
      // Das Ende eines Tals: eine Kette von Tauben, die in den Nebel hinabführt.
      nebel(W, z) {
        const y = grund(z - 40) + 44, u = platzU(W, z, 0.2);
        for (let i = 0; i < 4; i += 1) beuteDazu(W, "t", z + 26 + i * 33, u + (i % 2 ? 6 : -6), y - 14 - i * 43, { v: 12 });
        W.doerfer.push({ z: z + 560, u: wuerfel(W) < 0.5 ? -1 : 1 });
      },
    };
    const LEER = {};
    // Der Rest des Fahrplans, nach der Tabelle: Beute gibt es immer, dazu
    // aus einem Sack, was sonst noch im Tal geschieht.
    function weltBis(W, z) {
      while (W.bis < z) {
        if (W.fest < FEST.length) {
          const f = FEST[W.fest];
          SETZE[f.was](W, f.z, f);
          W.fest += 1; W.bis = f.z; W.naechst = f.z + 110;
          continue;
        }
        const n = talNr(W.naechst), ende = kante(n);
        if (W.naechst > ende - 110) {
          SETZE.nebel(W, ende, LEER);
          W.naechst = ende + 260; W.bis = ende;
          continue;
        }
        const q = W.naechst, r = wuerfel(W), schwer = weich(4000, 9000, q);
        if (r < 0.52 + 0.16 * schwer) SETZE.schnepfe(W, q, LEER); else if (r < 0.8) SETZE.taube(W, q, LEER); else if (r < 0.93) SETZE.paar(W, q, LEER); else SETZE.enten(W, q, LEER);
        if (!W.sack.length) {
          const l = ["bogen", "seil", "adler", "ballone", "boee", "rippe", "aufwind", "seil", "boee", "adler", "aufwind"];
          while (l.length) W.sack.push(l.splice(fl(wuerfel(W) * l.length), 1)[0]);
        }
        SETZE[W.sack.pop()](W, q + 52, LEER);
        W.bis = q;
        W.naechst = q + 112 + 34 * schwer;
      }
    }

    // ------------------------------------------------------------ der Flug
    function neuerLauf(W) {
      const S = {
        W, tick: 0, ms: 0, t: 0, z: 0, y: K.START_Y, u: 0, vu: 0, v: K.V0, g: -0.12, w: 0, f: 1, halt: false, halteT: 0, uz: 0, drift: 0,
        punkte: 0, pBeute: 0, pTief: 0, pBogen: 0, pAdler: 0, schlaege: 0, serie: 0, serieBest: 0, serieBis: -1, vMax: K.V0, sturzMax: 0, sturzAb: 0,
        ziel: null, tief: false, tiefMin: 99, lupe: 0, taumel: 0, kniff: 0, los: -9, gestuerzt: false, losT: -9,
        boden: 0, aus: false, grund: "", ereignis: [], bAb: 0,
      };
      S.boden = boden(W, 0, 0);
      return S;
    }
    // Wo ein Vogel zur Zeit t ist (in b.z, b.u, b.y).
    function beuteOrt(b, t) {
      if (b.t0 < 0) { b.z = b.z0; b.u = b.u0; b.y = b.y0; return; }
      const q = t - b.t0;
      b.z = b.z0 + b.v * q;
      b.y = b.y0 + 1.2 * sin(q * 2.1 + b.id);
      if (b.weit) {
        // Haken: ein Dreieck mit runden Ecken.
        const p = q / b.takt + b.ph, x = (p - fl(p)) * 4;
        const d = x < 2 ? x - 1 : 3 - x;
        b.u = b.u0 + b.weit * d * (1.5 - 0.5 * d * d);
        b.vu = (x < 2 ? 1 : -1) * b.weit;
      } else { b.u = b.u0; b.vu = 0; }
    }
    const luft = (S) => S.y - S.boden;

    // Ein Stück Flug: nur Zahlen, für den Lauf und zum Vorausdenken gleich.
    // hz, hu: worauf er im Sturz zuhält (oder null), wie fest.
    function flug(s, halt, uz, dt, hg, hu, heim, auf) {
      s.f += ((halt ? 0 : 1) - s.f) * Math.min(1, dt * 13);
      let wz;
      if (halt) {
        const zu = hg !== null ? misch(K.STURZ, hg, 0.92) : K.STURZ;
        wz = klemm((zu - s.g) * 8, -K.KIPP, K.KIPP);
      } else {
        const viel = weich(31, 74, s.v);
        let zu = -0.17 + 1.02 * viel;
        if (s.v < 27) zu -= (27 - s.v) * 0.05;
        if (auf > 0) zu = Math.max(zu, 0.12);
        if (s.kniff > 0) zu = 1.12;
        const r = s.f * Math.min(K.ZIEH, 0.75 + 0.032 * s.v) * (1 + s.hilfe);
        wz = klemm((zu - s.g) * 5.5, -1.5, r);
      }
      s.w += (wz - s.w) * Math.min(1, dt * 17);
      s.g += s.w * dt;
      const wo = s.kniff > 0 ? 0 : wc(s.z) + (s.y - grund(s.z) > 165 ? 0.05 * (s.y - grund(s.z) - 165) : 0);
      const brems = s.f * (wo + K.WO * s.v * s.v) + (1 - s.f) * K.WT * s.v * s.v;
      const si = sin(s.g), co = cos(s.g);
      s.v += (-K.G * si * (s.kniff > 0 ? 0.62 : 1) - brems) * dt;
      if (auf > 0 && !halt && s.v < 34) s.v += 30 * auf * dt;
      if (s.v < K.V_MIN) s.v = K.V_MIN;
      const vMax = 15 + 0.6 * s.v;
      const soll = hu !== null ? misch(uz, hu, heim) : uz;
      const wunsch = klemm((soll - s.u) * 4.6, -vMax, vMax);
      s.vu += (wunsch - s.vu) * Math.min(1, dt * 7.5);
      s.u += s.vu * dt;
      s.z += s.v * co * dt;
      s.y += (s.v * si + 34 * auf * s.f) * dt;
    }
    // Welcher Vogel im Sturz vor ihm liegt: der mit dem kleinsten Winkel zur
    // Flugrichtung. Setzt peil.
    const peil = { b: null, g: 0, u: 0, heim: 0, d: 0 };
    function peilen(s, W, t, ab) {
      peil.b = null;
      let best = 9;
      const co = cos(s.g), si = sin(s.g);
      for (let i = ab; i < W.beute.length; i += 1) {
        const b = W.beute[i];
        if (b.z0 > s.z + 320) break;
        if (b.weg || (b.t0 < 0 && !b.mit)) continue;
        beuteOrt(b, t);
        const A = ART[b.art], dz0 = b.z - s.z, dy0 = b.y - s.y, d0 = Math.sqrt(dz0 * dz0 + dy0 * dy0);
        if (d0 > 125 || dz0 < 2) continue;
        const vor = d0 / (s.v + 8);
        const dz = dz0 + (b.mit ? 0.6 * b.v : b.v) * vor, dy = dy0, du = b.u + b.vu * vor * 0.35 - s.u;
        const l = Math.sqrt(dz * dz + dy * dy + du * du * 0.5);
        const c = (dz * co + dy * si) / l, w = Math.sqrt(c < 1 ? 2 - 2 * c : 0);
        const kegel = A.kegel * (1 - 0.3 * weich(1500, 7000, s.z)) * (s.g > -0.5 ? 1.9 : 1);
        const g = atan(dy / dz);
        if (w < kegel && w < best && g < 0.05 && g > -1.3) { best = w; peil.b = b; peil.g = g; peil.u = b.u + b.vu * vor * 0.4; peil.heim = A.heim; peil.d = d0; }
      }
      return peil.b;
    }
    // Steckt er in einem Aufwind (0 … 1)?
    function aufwindBei(W, u, y, z) {
      for (let i = 0; i < W.aufwind.length; i += 1) {
        const a = W.aufwind[i];
        if (z < a.z - a.rz || z > a.z + a.rz) continue;
        const p = (u - a.u) / a.ru, q = (z - a.z) / a.rz, r = p * p + q * q;
        if (r < 1 && y - grund(z) < 170) return 1 - r * r;
      }
      return 0;
    }
    const seilHoehe = (c, u) => misch(c.yA, c.yB, (u + c.L) / (2 * c.L)) - c.sag * (1 - (u * u) / (c.L * c.L));
    const gondelU = (c, t) => c.u0 + c.v * (c.t0 < 0 ? 0 : t - c.t0);
    function ballonOrt(b, t) { b.u = b.u0 + 7 * sin(t * 0.5 + b.ph * 6); b.y = b.y0 + 4 * sin(t * 0.7 + b.ph * 9); }
    // Der Fels des Bogens an der Stelle (u, y über dem Grund): 1 = Fels.
    const bogenOben = (b, u) => b.oben - 0.0021 * (u - b.u) * (u - b.u) + 7 * sin(u * 0.11 + b.z);
    function bogenFels(b, u, h) {
      if (h > bogenOben(b, u)) return false;
      const p = (u - b.u) / b.w, q = h / b.h, ap = p < 0 ? -p : p;
      return ap * ap * Math.sqrt(ap) + q * q * Math.sqrt(q < 0 ? 0 : q) > 1;
    }
    // Woran er hängen bleibt – oder "".
    function haengt(s, W, t, zVor) {
      const h = s.y - s.boden;
      if (h < K.LEIB) {
        if (s.boden <= grund(s.z) + 0.01) return "wasser";
        const au = s.u < 0 ? -s.u : s.u;
        if (au > breite(s.z) - 4) return "fels";
        for (let i = 0; i < W.rippen.length; i += 1) { const r = W.rippen[i]; if (s.z > r.z - 30 && s.z < r.z + 30 && s.u * r.s > r.u - 6) return "fels"; }
        return "boden";
      }
      if (h < 11) {
        const i = fl(s.u / BAUM), j = fl(s.z / BAUM);
        for (let a = i - 1; a <= i + 1; a += 1) for (let c = j - 1; c <= j + 1; c += 1) {
          const b = baumBei(W, a, c);
          if (!b.da) continue;
          const du = s.u - b.u, dz = s.z - b.z, r = b.r * (1.15 - h / (b.h + 2));
          if (h < b.h - 0.6 && r > 0 && du * du + dz * dz < r * r + 0.4) return "baum";
        }
      }
      for (let i = 0; i < W.bogen.length; i += 1) {
        const b = W.bogen[i];
        if (s.z > b.z - 5 && s.z < b.z + 5 && bogenFels(b, s.u, s.y - grund(b.z))) return "fels";
      }
      for (let i = 0; i < W.seile.length; i += 1) {
        const c = W.seile[i];
        if (!(zVor < c.z && s.z >= c.z) && !(s.z > c.z - 2.5 && s.z < c.z + 2.5)) continue;
        const ys = seilHoehe(c, s.u);
        if (zVor < c.z && s.z >= c.z && s.y > ys - 1.15 && s.y < ys + 1.15) return "seil";
        const ug = gondelU(c, t), yg = seilHoehe(c, ug);
        if (s.u > ug - 3.4 && s.u < ug + 3.4 && s.y < yg + 0.2 && s.y > yg - 8.4) return "gondel";
      }
      return "";
    }
    // An einem Ballon: prallt er ab?
    function prallt(s, W, t) {
      for (let i = 0; i < W.ballone.length; i += 1) {
        const b = W.ballone[i];
        if (s.z < b.z - b.r - 2 || s.z > b.z + b.r + 2) continue;
        ballonOrt(b, t);
        const du = s.u - b.u, dy = s.y - b.y, dz = s.z - b.z, d = Math.sqrt(du * du + dy * dy + dz * dz);
        if (d > b.r + 0.6) continue;
        const nu = du / d, ny = dy / d, nz = dz / d;
        const vy = s.v * sin(s.g), vz = s.v * cos(s.g), vn = s.vu * nu + vy * ny + vz * nz;
        if (vn >= 0) continue;
        const e = 1.72;
        const y2 = vy - e * vn * ny;
        let z2 = vz - e * vn * nz;
        if (z2 < 9) z2 = 9;
        s.vu -= e * vn * nu;
        s.v = klemm(Math.sqrt(y2 * y2 + z2 * z2) + (ny > 0.55 ? 7 : 0), 22, 110);
        s.g = klemm(atan(y2 / z2), -1.1, 1.2); s.w = 0;
        s.u = b.u + nu * (b.r + 0.7); s.y = b.y + ny * (b.r + 0.7); s.z = b.z + nz * (b.r + 0.7);
        return b;
      }
      return null;
    }

    const meld = (S, art, o) => { const e = o || {}; e.art = art; e.z ??= S.z; e.u ??= S.u; e.y ??= S.y; S.ereignis.push(e); return e; };
    const punkteFuer = (v) => 1 + klemm(fl((v - K.V_SCHLAG) / K.STUFE), 0, v >= 101 ? 5 : 4);

    // Ein Schritt. halt: hält jemand; uz: wohin er lenkt (u in Metern).
    function schritt(S, halt, uz) {
      const W = S.W;
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1; S.ms += K.TAKT_MS;
      // Beim Schlag steht die Zeit einen Augenblick fast still.
      let dt = (K.TAKT_MS / 1000) * tempo(S.z);
      if (S.lupe > 0) { S.lupe -= 1; dt *= 0.16; }
      S.t += dt;
      const t = S.t;
      weltBis(W, S.z + K.WEIT);
      if (S.taumel > 0) { S.taumel -= dt; halt = false; }
      if (halt && !S.halt) { S.sturzAb = S.y; S.gestuerzt = true; S.halteT = t; meld(S, "sturz"); }
      const eben = !halt && S.halt;
      if (eben) {
        S.losT = t;
        if (S.g < -0.3 && S.v >= K.V_TIEF) { S.tief = true; S.tiefMin = 99; }
        meld(S, "auf", { v: S.v, g: S.g });
      }
      S.halt = halt;
      // Der Rand des Tals: Weiter hinaus lenkt er nicht. Eine Böe schiebt ihn.
      const B = breite(S.z) - 3;
      for (let i = 0; i < W.boeen.length; i += 1) {
        const b = W.boeen[i];
        if (b.aus) continue;
        if (b.t0 < 0) { if (S.z > b.z) { b.t0 = t; meld(S, "boee", { s: b.s, neu: b.neu }); } continue; }
        const q = t - b.t0;
        if (q > 1.35) S.drift += b.s * 30 * weich(1.35, 1.6, q) * dt;
        if (q > 2.75) b.aus = 1;
      }
      const ziel = klemm(uz + S.drift, -B, B);
      if (uz + S.drift > B) S.drift = B - uz; else if (uz + S.drift < -B) S.drift = -B - uz;
      S.uz = ziel;

      // Die Beute regt sich, wenn er kommt.
      while (S.bAb < W.beute.length && (W.beute[S.bAb].weg === 2 || W.beute[S.bAb].z0 < S.z - 500)) S.bAb += 1;
      for (let i = S.bAb; i < W.beute.length; i += 1) {
        const b = W.beute[i];
        if (b.z0 > S.z + 260) break;
        if (b.mit) {
          // Die erste Taube fliegt vor ihm her, bis er stürzt.
          if (S.gestuerzt || S.t > 9) { b.mit = false; b.t0 = t; b.z0 = b.z; b.v = 13; } else { b.z0 = S.z + K.VOR; b.y0 = Math.max(S.y - K.TIEFER, S.boden + 26); b.z = b.z0; b.y = b.y0; b.u = b.u0; }
        } else if (b.t0 < 0) b.t0 = t;
      }
      const b = halt ? peilen(S, W, t, S.bAb) : null;
      S.ziel = b;
      const auf = aufwindBei(W, S.u, S.y, S.z);
      // Der Kniff: im Sturz geöffnet, genau im Aufwind.
      if (auf > 0.05 && S.kniff <= 0 && !halt && t - S.losT < 0.3 && S.tief && S.v >= 66) {
        S.kniff = 1.5; S.v += 20; S.tief = false; S.serieBis = Math.max(S.serieBis, t) + 5; meld(S, "kniff");
      }
      if (S.kniff > 0) { S.kniff -= dt; if (halt) S.kniff = 0; }
      if (auf > 0.05) for (let i = 0; i < W.aufwind.length; i += 1) { const a = W.aufwind[i]; if (!a.ein && S.z > a.z - a.rz && S.z < a.z + a.rz) { a.ein = 1; meld(S, "aufwind"); } }
      // Nah am Boden hilft ihm am Anfang der Aufwind unter den Flügeln.
      const zVor = S.z;
      S.hilfe = 0.55 * (1 - weich(500, 1500, S.z)) * weich(46, 14, luft(S)) + 0.12;
      flug(S, halt, ziel, dt, b ? peil.g : null, b ? peil.u : null, b ? peil.heim : 0, auf);
      S.boden = boden(W, S.u, S.z);
      if (S.v > S.vMax) S.vMax = S.v;
      if (halt && S.sturzAb - S.y > S.sturzMax) S.sturzMax = S.sturzAb - S.y;

      // Der Schlag.
      for (let i = S.bAb; i < W.beute.length; i += 1) {
        const p = W.beute[i];
        if (p.z0 > S.z + 40) break;
        if (p.weg) { if (p.weg === 1 && t - p.wegT > 2.5) p.weg = 2; continue; }
        if (!p.mit) beuteOrt(p, t);
        const dz = p.z - S.z, du = p.u - S.u, dy = p.y - S.y, d = Math.sqrt(dz * dz + du * du + dy * dy);
        const r = K.TRIFFT * ART[p.art].trifft * (1 - 0.25 * weich(1500, 7000, S.z));
        if (halt && S.v >= K.V_SCHLAG && d < r) {
          p.weg = 2; p.wegT = t;
          S.serie = t < S.serieBis ? S.serie + 1 : 1;
          S.serieBis = t + K.SERIE;
          if (S.serie > S.serieBest) S.serieBest = S.serie;
          const n = punkteFuer(S.v) + Math.min(S.serie - 1, K.SERIE_MAX);
          S.punkte += n; S.pBeute += n; S.schlaege += 1;
          S.v = Math.min(112, S.v + kraft(S.z)); S.lupe = 5;
          meld(S, "schlag", { n, serie: S.serie, v: S.v, z: p.z, u: p.u, y: p.y, beute: p.art });
        } else if (d < r + 3.5 && (!halt || S.v < K.V_SCHLAG)) {
          p.weg = 1; p.wegT = t; p.vz = p.v; p.s = du < 0 ? -1 : 1;
          meld(S, "ausgewichen", { z: p.z, u: p.u, y: p.y, langsam: halt });
        }
      }

      // Tief abfangen.
      if (S.tief) {
        const c = luft(S);
        if (c < S.tiefMin) { S.tiefMin = c; S.tiefU = S.u; S.tiefZ = S.z; }
        if (halt) S.tief = false;
        else if (S.g > 0.04) {
          S.tief = false;
          if (S.tiefMin < K.TIEF1) {
            const n = S.tiefMin < K.TIEF2 ? 2 : 1;
            S.punkte += n; S.pTief += n; S.v += 3 + 2.5 * n;
            if (S.serie && t < S.serieBis) S.serieBis = Math.max(S.serieBis, t + 4.5);
            meld(S, "tief", { n, wasser: S.boden <= grund(S.z) + 0.01 });
          }
        }
      }
      // Durch den Bogen.
      for (let i = 0; i < W.bogen.length; i += 1) {
        const q = W.bogen[i];
        if (q.durch || S.z < q.z + 5) continue;
        q.durch = 1;
        if (S.y - grund(q.z) < q.h) { q.durch = 2; S.punkte += K.BOGEN; S.pBogen += K.BOGEN; S.v += 4; meld(S, "bogen", { n: K.BOGEN }); }
      }
      for (let i = 0; i < W.seile.length; i += 1) {
        const c = W.seile[i];
        if (c.t0 < 0 && S.z > c.z - 420) c.t0 = t;
        if (!c.vorbei && S.z > c.z) { c.vorbei = 1; meld(S, "seil", { d: S.y - seilHoehe(c, S.u) }); }
      }
      // Der Adler kommt nur, wenn Platz zum Stürzen ist.
      for (let i = 0; i < W.adler.length; i += 1) {
        const a = W.adler[i];
        if (a.aus) continue;
        if (a.t0 < 0) {
          if (S.z > a.z && luft(S) > 46 && !halt && S.taumel <= 0) { a.t0 = t; a.uAb = S.u; meld(S, "adler", { neu: a.neu }); }
          if (S.z > a.z + 420) a.aus = 1;
          continue;
        }
        const q = t - a.t0;
        if (q < K.ADLER_ZEIT - 0.55) a.uAb = S.u;
        if (q >= K.ADLER_ZEIT) {
          a.aus = 1; a.tAus = t;
          const du = S.u - a.uAb;
          if ((halt && S.f < 0.45 && S.g < -0.35) || du > 10 || du < -10) {
            S.punkte += K.ADLER; S.pAdler += K.ADLER; a.wie = 1; meld(S, "entwischt", { n: K.ADLER });
          } else {
            a.wie = 2; S.v *= 0.52; S.g = Math.min(S.g, -0.25); S.w = 0; S.taumel = 0.55; S.serie = 0; S.serieBis = -1; S.kniff = 0; S.tief = false;
            meld(S, "gepackt", { s: a.s });
          }
        }
      }
      const pr = prallt(S, W, t);
      if (pr) { pr.stoss = t; S.boden = boden(W, S.u, S.z); meld(S, "ballon", { b: pr }); }
      if (S.serie && t > S.serieBis) { S.serie = 0; meld(S, "serieAus"); }
      const wo = haengt(S, W, t, zVor);
      if (wo) sturz(S, wo);
      // Was hinter ihm liegt, wird vergessen.
      if (S.tick % 90 === 0) aufraeumen(W, S.z - 260);
    }
    function sturz(S, wo) { S.aus = true; S.grund = wo; meld(S, "aus", { wo }); }
    const weg = (l, z, feld = "z") => { while (l.length && l[0][feld] < z) l.shift(); };
    function aufraeumen(W, z) {
      weg(W.aufwind, z); weg(W.bogen, z); weg(W.seile, z); weg(W.ballone, z); weg(W.rippen, z); weg(W.boeen, z - 500); weg(W.doerfer, z); weg(W.seen, z, "z1");
      while (W.adler.length && W.adler[0].aus && W.adler[0].z < z - 400) W.adler.shift();
    }

    const kern = {
      K, ART, FEST, sin, cos, atan, streu, rau, weich, misch, klemm, grund, breite, bach, mitte, land, boden, seeBei, baumBei, BAUM, kante, talNr, tempo, wc, kraft,
      neueWelt, weltBis, neuerLauf, schritt, sturz, flug, peilen, peil, aufwindBei, haengt, prallt, beuteOrt, ballonOrt, seilHoehe, gondelU, bogenFels, bogenOben, punkteFuer, luft,
    };
    kern.pilot = pilotBauen(kern);
    return kern;
  }

  // Der Pilot: denkt voraus. Er spielt in Gedanken ein paar Pläne durch – so
  // lange halten, dorthin lenken, dann öffnen – und nimmt den besten. Mit
  // art = { spaet, blick, hand } wird er zum Menschen: Er reagiert später,
  // schätzt die Höhe falsch, zielt ungenau.
  function pilotBauen(kern) {
    const { K, boden, grund, breite, flug, peilen, peil, aufwindBei, haengt, prallt, beuteOrt, tempo, punkteFuer, weich, klemm } = kern;
    // Der Boden im Gedanken: ein Netz von 6 Metern, jede Ecke nur einmal gerechnet.
    const ZE = 6, SP = 36, ZL = 128, netz = { W: null, nr: new Int32Array(ZL).fill(-1e6), h: new Float32Array(ZL * SP) };
    function ecke(W, i, j) {
      const k = ((j % ZL) + ZL) % ZL;
      if (netz.nr[k] !== j) { netz.nr[k] = j; netz.h.fill(NaN, k * SP, (k + 1) * SP); }
      const q = k * SP + i;
      let h = netz.h[q];
      if (h !== h) { h = boden(W, (i - SP / 2) * ZE, j * ZE); netz.h[q] = h; }
      return h;
    }
    function grob(W, u, z) {
      if (netz.W !== W) { netz.W = W; netz.nr.fill(-1e6); }
      const x = klemm(u / ZE + SP / 2, 0, SP - 1.01), y = z / ZE, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
      return (ecke(W, i, j) * (1 - a) + ecke(W, i + 1, j) * a) * (1 - b) + (ecke(W, i, j + 1) * (1 - a) + ecke(W, i + 1, j + 1) * a) * b;
    }
    const D = 0.044;
    const DAUER = [0, 0.3, 0.6, 0.95, 1.35, 1.8, 2.3, 2.9];
    const neu = (art = {}) => ({ art, naechst: 0, halt: false, uz: 0, bis: 0, plan: 0, planU: 0, fehlH: 0, fehlU: 0, plaene: [], zahl: art.zahl || Math.random });
    // Ein Plan: hal Sekunden halten (nach ab Sekunden), nach uz lenken.
    const s = { z: 0, y: 0, u: 0, vu: 0, v: 0, g: 0, w: 0, f: 0, kniff: 0, hilfe: 0, boden: 0 };
    const getroffen = [];
    function spiele(S, ab, hal, uz, weit, P) {
      const W = S.W;
      s.z = S.z; s.y = S.y + P.fehlH; s.u = S.u; s.vu = S.vu; s.v = S.v; s.g = S.g; s.w = S.w; s.f = S.f; s.kniff = S.kniff; s.hilfe = 0.12; s.boden = S.boden;
      getroffen.length = 0;
      let wert = 0, serie = S.serie, serieBis = S.serieBis, tiefMin = 99, tief = S.tief, gehalten = S.halt;
      const f = tempo(S.z);
      for (let t = 0; t < weit; t += D) {
        const halt = t >= ab ? t < ab + hal : S.halt;
        const dt = D * f, T = S.t + (t + D) * f, zVor = s.z;
        if (gehalten && !halt && s.g < -0.3 && s.v > K.V_TIEF) { tief = true; tiefMin = 99; }
        if (halt) tief = false;
        gehalten = halt;
        const b = halt ? peilenOhne(W, T, S.bAb) : null;
        const auf = aufwindBei(W, s.u, s.y, s.z);
        s.hilfe = 0.55 * (1 - weich(500, 1500, s.z)) * weich(46, 14, s.y - s.boden) + 0.12;
        for (let k = 0; k < 2; k += 1) flug(s, halt, uz, dt / 2, b ? peil.g : null, b ? peil.u : null, b ? peil.heim : 0, auf);
        s.boden = grob(W, s.u, s.z);
        if (haengt(s, W, T, zVor) || (s.y - s.boden < 1.6 + (P.art.rand || 0.8))) return -1000 + t * 60 + wert;
        if (P.art.kennt !== false && prallt(s, W, T)) wert -= 4;
        // Dem Seil auch im Gedanken nicht zu nahe.
        for (let i = 0; i < W.seile.length; i += 1) { const c = W.seile[i]; if (zVor < c.z && s.z >= c.z) { const d = Math.abs(s.y - kern.seilHoehe(c, s.u)); if (d < 3.2 + (P.art.rand || 0)) return -600 + t * 40; } }
        for (let i = S.bAb; i < W.beute.length; i += 1) {
          const p = W.beute[i];
          if (p.z0 > s.z + 60) break;
          if (p.weg || getroffen.includes(p)) continue;
          beuteOrt(p, T);
          const dz = p.z - s.z, du = p.u - s.u, dy = p.y - s.y, d = Math.sqrt(dz * dz + du * du + dy * dy);
          if (d > K.TRIFFT * 0.95 + 1) continue;
          getroffen.push(p);
          if (halt && s.v >= K.V_SCHLAG) {
            serie = T < serieBis ? serie + 1 : 1; serieBis = T + K.SERIE;
            wert += 13 + 3 * punkteFuer(s.v) + 2 * Math.min(serie, 5) - t * 2.5;
            s.v += kern.kraft(s.z);
          } else wert -= 4;
        }
        for (let i = 0; i < W.bogen.length; i += 1) { const q = W.bogen[i]; if (zVor < q.z + 5 && s.z >= q.z + 5 && s.y - grund(q.z) < q.h) wert += 9; }
        for (let i = 0; i < W.adler.length; i += 1) { const a = W.adler[i]; if (a.t0 >= 0 && !a.aus && P.art.adler !== false) { const q = T - a.t0; if (q >= K.ADLER_ZEIT && q < K.ADLER_ZEIT + D * f * 1.01) { if (halt && s.g < -0.4) wert += 8; else wert -= 40; } } }
        if (tief) { tiefMin = Math.min(tiefMin, s.y - s.boden); if (s.g > 0.04) { tief = false; if (tiefMin < K.TIEF1) { wert += tiefMin < K.TIEF2 ? 7 : 5; s.v += 5; } } }
        wert += auf * 0.55;
      }
      // Am Schluss zählt, was er noch hat: Höhe und Schwung.
      const e = s.y - grund(s.z) + (s.v * s.v) / (2 * K.G);
      return wert + 0.42 * Math.min(e, 190) - (e < 60 ? (60 - e) * 0.6 : 0);
    }
    function peilenOhne(W, T, ab) {
      // Was er im Gedanken schon geschlagen hat, zählt nicht mehr.
      for (const b of getroffen) b.weg = 9;
      const r = peilen(s, W, T, ab);
      for (const b of getroffen) b.weg = 0;
      return r;
    }
    // Sagt für diesen Schritt, ob er hält und wohin er lenkt.
    const aus = { halt: false, uz: 0 };
    function ziel(S, P) {
      const A = P.art, ms = S.ms, takt = A.takt || 99;
      if (ms >= P.naechst) {
        P.naechst = ms + takt;
        const st = A.hand || 0, zu = P.zahl;
        if (A.blick) { P.fehlH += ((zu() * 2 - 1) * A.blick * Math.min(60, S.y - S.boden) - P.fehlH) * 0.3; }
        P.fehlU = (zu() * 2 - 1) * st;
        let best = -1e9, bH = 0, bA = 0, bU = P.uz - S.drift;
        const us = [P.uz - 0];
        for (let i = S.bAb; i < S.W.beute.length && us.length < 5; i += 1) { const b = S.W.beute[i]; if (b.z0 > S.z + 210) break; if (b.weg || b.z < S.z) continue; us.push(b.u); }
        for (const a of S.W.aufwind) if (a.z > S.z && a.z < S.z + 130) us.push(a.u);
        for (const a of S.W.bogen) if (a.z > S.z - 5 && a.z < S.z + 260) { us[us.length > 4 ? 4 : us.length] = a.u; }
        for (const a of S.W.rippen) if (a.z > S.z - 20 && a.z < S.z + 170) us.push(-a.s * (breite(a.z) * 0.45));
        for (const a of S.W.ballone) if (a.z > S.z && a.z < S.z + 120) { us.push(a.u + 20); us.push(a.u - 20); }
        const weit = A.weit || 4.2, n = A.dumm ? 1 : us.length;
        const spaet = (A.spaet || 0) / 1000;
        for (let k = 0; k < Math.min(n, 7); k += 1) {
          const u = klemm(us[k], -breite(S.z) + 5, breite(S.z) - 5);
          for (const h of DAUER) {
            const w = spiele(S, spaet, h, u, Math.max(weit, h + 1.1), P);
            if (w > best) { best = w; bH = h; bA = 0; bU = u; }
          }
        }
        // Nicht gleich, sondern in einem Augenblick stürzen?
        if (!S.halt && !A.dumm) {
          const u1 = bU, u2 = us.length > 1 ? klemm(us[Math.min(us.length, 7) - 1], -breite(S.z) + 5, breite(S.z) - 5) : bU;
          for (const u of u1 === u2 ? [u1] : [u1, u2]) for (const a of [0.35, 0.75, 1.3, 1.9]) for (const h of [0.45, 0.95, 1.6, 2.3]) {
            const w = spiele(S, spaet + a, h, u, weit, P);
            if (w > best + 0.5) { best = w; bH = 0; bA = a; bU = u; }
          }
        }
        P.plaene.push({ ms: ms + (A.spaet || 0) + (A.jitter ? (zu() * 2 - 1) * A.jitter : 0), halt: bH > 0.01, u: bU + P.fehlU });
        P.wert = best;
      }
      while (P.plaene.length && P.plaene[0].ms <= ms) { const p = P.plaene.shift(); P.halt = p.halt; P.uz = p.u; }
      aus.halt = P.halt; aus.uz = P.uz - S.drift;
      return aus;
    }
    return { neu, ziel };
  }
  // --- Kern: Ende ---
