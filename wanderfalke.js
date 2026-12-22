/*
 * wanderfalke.js – Wanderfalke.
 * ---------------------------------------------------------------------------
 * Der schnellste Sturz der Welt: Ein Wanderfalke fliegt hoch durch ein
 * Alpental, man schaut ihm über den Rücken. Halten legt die Flügel an – er
 * stürzt, bis gegen 395 km/h –, loslassen öffnet sie: Er fängt sich ab und
 * schiesst mit allem Schwung wieder hinauf. Der Finger lenkt dabei links und
 * rechts, relativ, egal wo er liegt.
 *
 * Höhe wird zu Tempo und Tempo zu Höhe (flug): Angelegt bremst ihn fast
 * nichts, offen kostet jede Sekunde. Wer nur gleitet, sinkt bis auf den
 * Boden. Kraft gibt die Beute: Tauben, Schnepfen und Enten mit einem Ring aus
 * Licht. Nur im Sturz und schnell genug (K.V_SCHLAG, der Ring wird golden)
 * schlägt er sie; sonst weichen sie aus. Je schneller der Schlag, desto mehr
 * Punkte (+1 bis +5), und jeder weitere kurz danach zählt einen mehr
 * (K.SERIE). Tief über See oder Wiese abfangen: +1, ganz tief +3, und Schwung
 * dazu; das zählt als zwei bis vier Glieder der Serie, und solange sie hält,
 * gibt jeder Schlag das Doppelte (S.doppelt). Jedes Glied gibt mehr Schwung
 * und lässt ihn leichter gleiten (K.SCHWUNG, K.TRAEGT). Durch den Felsbogen: +3. Dem Adler entwischt: +2.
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
 * verteilt (talBauen). Dazu Himmel, Wasser, der Falke (Feder für Feder,
 * falkeStellen), Dinge und Lichter. Ohne WebGL zeichnet maleFlach dasselbe Tal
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
      WT: 0.0005, WO: 0.0006,
      // Ab hier wird die Luft hart: Schneller als rund 395 km/h wird er kaum.
      V_SATT: 110,
      KMH: 3.35,
      // Der Schlag: so schnell muss er sein; je STUFE mehr Tempo ein Punkt mehr.
      V_SCHLAG: 46, STUFE: 16.5, TRIFFT: 5.6,
      SERIE: 6.5, SERIE_MAX: 12,
      // Was ein Schlag an Schwung gibt, und was jedes Glied der Serie dazulegt.
      KRAFT: 7, SCHWUNG: 5,
      // In der Serie gleitet er leichter: je Glied so viel weniger Widerstand.
      TRAEGT: 0.14,
      // Tief abfangen: so nah am Boden gibt es einen Punkt, so nah drei; dazu
      // Schwung und so viele Glieder der Serie (ganz tief zwei mehr).
      TIEF1: 14, TIEF2: 7, V_TIEF: 52, TIEFSCHWUNG: 9, TIEFGLIED: 2,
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
      const zb = u - bach(W, z);
      let h = 1.6 + huegelHoch(z) * n * n * 1.75 * weich(4, 44, zb < 0 ? -zb : zb) + 2.4 * m;
      // Der Bach und die Seen graben sich ein.
      const ab = zb < 0 ? -zb : zb;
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
    const wc = (z) => 3.6 + 6 * weich(500, 3600, z) + (z > 7200 ? (z - 7200) / 520 : 0);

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
      { z: 2790, was: "rippe", neu: 1 }, { z: 2870, was: "schnepfe" }, { z: 2955, was: "taube", h: 32 }, { z: 3040, was: "bogen" }, { z: 3080, was: "taube", h: 44 }, { z: 3170, was: "aufwind" }, { z: 3230, was: "schnepfe" }, { z: 3330, was: "seil" }, { z: 3370, was: "taube", h: 40 }, { z: 3470, was: "adler" }, { z: 3490, was: "schnepfe" }, { z: 3610, was: "enten" }, { z: 3690, was: "aufwind" }, { z: 3780, was: "taube", h: 48 },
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
      taube(W, z, o) { beuteDazu(W, "t", z, platzU(W, z, 0.3 + 0.35 * weich(300, 1500, z)), grund(z) + (o.h || 26 + 34 * wuerfel(W))); },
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
      aufwind(W, z, o) { W.aufwind.push({ z, u: platzU(W, z, 0.38), ru: 18, rz: 40, neu: Boolean(o.neu), ein: 0 }); },
      bogen(W, z, o) {
        const s = weich(1100, 5200, z);
        W.bogen.push({ z, u: platzU(W, z, 0.22), w: 35 - 13 * s, h: 55 - 16 * s, oben: 70 - 17 * s + 4 * wuerfel(W), durch: 0, neu: Boolean(o.neu) });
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
      rippe(W, z) { const s = wuerfel(W) < 0.5 ? -1 : 1; W.rippen.push({ z, s, u: 2 + 12 * wuerfel(W), h: 32 + 14 * weich(2700, 5200, z) + 18 * wuerfel(W) }); },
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
        punkte: 0, pBeute: 0, pTief: 0, pBogen: 0, pAdler: 0, schlaege: 0, serie: 0, serieBest: 0, serieBis: -1, doppelt: false, vMax: K.V0, sturzMax: 0, sturzAb: 0,
        ziel: null, tief: false, tiefMin: 99, lupe: 0, taumel: 0, kniff: 0, los: -9, gestuerzt: false, losT: -9, satt: 0, leicht: 1, instinkt: true, hg: 0, hgT: -9,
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
      const brems = (s.f * (wo + K.WO * s.v * s.v) + (1 - s.f) * K.WT * s.v * s.v) * s.leicht + (s.v > K.V_SATT ? 0.12 * (s.v - K.V_SATT) * (s.v - K.V_SATT) : 0);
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
      s.y += (s.v * si + 40 * auf * s.f) * dt;
    }
    // Welcher Vogel im Sturz vor ihm liegt: der mit dem kleinsten Winkel zur
    // Flugrichtung. Setzt peil.
    const peil = { b: null, g: 0, u: 0, heim: 0, d: 0 };
    function peilen(s, W, t, ab) {
      peil.b = null;
      let best = 9;
      const co = cos(s.g), si = sin(s.g);
      // Durch ein Tor oder an einer Felsnase vorbei zieht es ihn nicht: Bis er
      // dort durch ist, lenkt nur die Hand – sonst risse ihn die Taube dahinter
      // in den Fels.
      let riegel = 1e9;
      for (let i = 0; i < W.bogen.length; i += 1) { const q = W.bogen[i].z + 6; if (q > s.z && q < riegel) riegel = q; }
      for (let i = 0; i < W.rippen.length; i += 1) { const q = W.rippen[i].z + 12; if (q > s.z && q < riegel) riegel = q; }
      for (let i = ab; i < W.beute.length; i += 1) {
        const b = W.beute[i];
        if (b.z0 > s.z + 320) break;
        if (b.z > riegel) continue;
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
    // Worauf er im Sturz die Nase richtet: auf die Beute – und ist sie weg,
    // noch einen Augenblick dorthin. Sonst kippte er knapp über dem Boden ohne
    // Vorwarnung in den steilen Sturz.
    function nase(s, b, t) {
      if (b) { s.hg = peil.g; s.hgT = t; return peil.g; }
      const q = t - s.hgT;
      return q < 1.9 ? misch(s.hg, K.STURZ, weich(0.5, 1.9, q)) : null;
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
    const bogenOben = (b, u) => b.oben - 0.0021 * (u - b.u) * (u - b.u) + 3 * sin(u * 0.11 + b.z);
    // (Das Tor ist etwas weiter, als es aussieht, der Fels etwas niedriger.)
    function bogenFels(b, u, h) {
      if (h > bogenOben(b, u) - 2) return false;
      const p = (u - b.u) / (b.w + 2), q = h / (b.h + 4), ap = p < 0 ? -p : p;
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
    const punkteFuer = (v) => 1 + klemm(fl((v - K.V_SCHLAG) / K.STUFE), 0, 4);

    // Wie nah es am Boden zu spät ist: 0 weit weg, 1 jetzt öffnen (dann bleibt
    // noch eine Viertelsekunde), darüber zu spät. Der Schatten zeigt es. Hält
    // er, rechnet er den Sturz voraus, auch wie die Nase kippt, wenn die Beute
    // weg ist: So kommt das Gelb gut eine Sekunde vor dem Rot.
    const v0 = { leicht: 1, z: 0, y: 0, u: 0, vu: 0, v: 0, g: 0, w: 0, f: 0, kniff: 0, hilfe: 0, boden: 0, hg: 0, hgT: -9 };
    const FRIST = 1.45, FRIST_DT = 0.055;
    function braucht(s) {
      // Dreht die Nase gerade abwärts, dreht sie noch etwas weiter.
      const g = s.g + (s.w < 0 ? s.w * 0.1 : 0), si = -sin(g), w = klemm(0.75 + 0.032 * s.v, 0, K.ZIEH) * 0.92;
      return si > 0 ? 0.7 * (s.v * si * 0.17 + (s.v / w) * (1 - cos(g)) + 1.5) : 0.8;
    }
    function luftVoraus(W, s) {
      const a = boden(W, s.u, s.z), b = boden(W, s.u + s.vu * 0.3, s.z + s.v * 0.35), c = boden(W, s.u + s.vu * 0.4, s.z + s.v * 0.65);
      return s.y - (a > b ? (a > c ? a : c) : b > c ? b : c);
    }
    function not(S) {
      const f = tempo(S.z);
      if (!S.halt) {
        if (S.g > -0.12) return 0;
        const zeit = (luftVoraus(S.W, S) - braucht(S)) / (S.v * -sin(S.g) * f);
        return klemm((FRIST - 0.35 - zeit) / (FRIST - 0.6), 0, 1.3);
      }
      // So hoch, dass er auch mit vollem Tempo nicht in FRIST unten ist.
      if (S.y - S.boden > 300) return 0;
      v0.leicht = S.leicht; v0.z = S.z; v0.y = S.y; v0.u = S.u; v0.vu = S.vu; v0.v = S.v; v0.g = S.g; v0.w = S.w; v0.f = S.f; v0.hg = S.hg; v0.hgT = S.hgT;
      const dt = FRIST_DT * f, b = S.ziel && !S.ziel.weg ? S.ziel : null, da = b ? S.t + (b.z - S.z) / S.v : 0;
      let zeit = 0, rest = 0;
      for (; zeit < FRIST; zeit += FRIST_DT) {
        const m = luftVoraus(S.W, v0) - braucht(v0);
        if (m < 0) { zeit += rest > 0 ? (FRIST_DT * m) / (rest - m) : m / 60; break; }
        rest = m;
        const T = S.t + zeit * f;
        if (b && T < da) v0.hgT = T;
        flug(v0, true, S.uz, dt, nase(v0, null, T), b && T < da ? b.u : null, b && T < da ? ART[b.art].heim : 0, 0);
      }
      return klemm((FRIST - zeit) / (FRIST - 0.25), 0, 1.3);
    }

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
      // Ganz am Anfang fängt er sich einmal im letzten Augenblick selbst ab.
      if (S.z > 330) S.instinkt = false;
      if (halt && S.instinkt && S.taumel <= 0 && not(S) > 1.1) { S.taumel = 0.75; S.instinkt = false; meld(S, "instinkt"); }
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
      // Wer lange nichts schlägt, wird müde: Der Aufwind trägt ihn immer weniger.
      const auf = aufwindBei(W, S.u, S.y, S.z) * (1 - weich(16, 32, t - S.satt));
      // Der Kniff: im Sturz geöffnet, genau im Aufwind.
      if (auf > 0.05 && S.kniff <= 0 && !halt && t - S.losT < 0.3 && S.tief && S.v >= 66) {
        S.kniff = 1.5; S.v += 20; S.tief = false; S.serieBis = Math.max(S.serieBis, t) + 5; meld(S, "kniff");
      }
      if (S.kniff > 0) { S.kniff -= dt; if (halt) S.kniff = 0; }
      if (auf > 0.05) for (let i = 0; i < W.aufwind.length; i += 1) { const a = W.aufwind[i]; if (!a.ein && S.z > a.z - a.rz && S.z < a.z + a.rz) { a.ein = 1; meld(S, "aufwind"); } }
      // Nah am Boden hilft ihm am Anfang der Aufwind unter den Flügeln.
      const zVor = S.z;
      S.hilfe = 0.55 * (1 - weich(500, 1500, S.z)) * weich(46, 14, luft(S)) + 0.12;
      if (!halt) S.hgT = -9;
      S.leicht = 1 - K.TRAEGT * klemm(S.serie - 1, 0, 7);
      flug(S, halt, ziel, dt, halt ? nase(S, b, t) : null, b ? peil.u : null, b ? peil.heim : 0, auf);
      if (S.v > 118 && S.kniff <= 0) S.v = 118;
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
          if (t >= S.serieBis) S.doppelt = false;
          S.serie = t < S.serieBis ? S.serie + 1 : 1;
          S.serieBis = t + K.SERIE; S.satt = t;
          if (S.serie > S.serieBest) S.serieBest = S.serie;
          const n = (punkteFuer(S.v) + Math.min(S.serie - 1, K.SERIE_MAX)) * (S.doppelt ? 2 : 1);
          S.punkte += n; S.pBeute += n; S.schlaege += 1;
          S.v = Math.min(118, S.v + K.KRAFT + K.SCHWUNG * Math.min(S.serie - 1, 8)); S.lupe = 5;
          meld(S, "schlag", { n, serie: S.serie, doppelt: S.doppelt, v: S.v, z: p.z, u: p.u, y: p.y, beute: p.art });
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
            // Wer das wagt, steigt in der Serie schneller als mit einem Schlag –
            // und solange sie hält, zählt jeder Schlag doppelt.
            const q = S.tiefMin < K.TIEF2 ? 3 : 1;
            S.serie = (t < S.serieBis ? S.serie : 0) + K.TIEFGLIED + q - 1; S.serieBis = t + K.SERIE;
            S.doppelt = true;
            const n = q + Math.min(S.serie - 1, K.SERIE_MAX);
            S.punkte += n; S.pTief += n; S.v += K.TIEFSCHWUNG + 3 * q;
            if (S.serie > S.serieBest) S.serieBest = S.serie;
            meld(S, "tief", { n, serie: S.serie, wasser: S.boden <= grund(S.z) + 0.01 });
          }
        }
      }
      // Durch den Bogen.
      for (let i = 0; i < W.bogen.length; i += 1) {
        const q = W.bogen[i];
        if (q.durch || S.z < q.z + 5) continue;
        q.durch = 1;
        if (S.y - grund(q.z) < q.h + 4) { q.durch = 2; S.punkte += K.BOGEN; S.pBogen += K.BOGEN; S.v += 4; meld(S, "bogen", { n: K.BOGEN }); }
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
          if ((halt && S.f < 0.45) || du > 10 || du < -10) {
            S.punkte += K.ADLER; S.pAdler += K.ADLER; a.wie = 1; meld(S, "entwischt", { n: K.ADLER });
          } else {
            a.wie = 2; S.v *= 0.52; S.g = Math.min(S.g, -0.25); S.w = 0; S.taumel = 0.55; S.serie = 0; S.serieBis = -1; S.doppelt = false; S.kniff = 0; S.tief = false;
            meld(S, "gepackt", { s: a.s });
          }
        }
      }
      const pr = prallt(S, W, t);
      if (pr) { pr.stoss = t; S.boden = boden(W, S.u, S.z); meld(S, "ballon", { b: pr }); }
      if (S.serie && t > S.serieBis) { S.serie = 0; S.doppelt = false; meld(S, "serieAus"); }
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
      K, ART, FEST, sin, cos, atan, streu, rau, weich, misch, klemm, grund, breite, bach, mitte, land, boden, seeBei, baumBei, BAUM, kante, talNr, tempo, wc,
      neueWelt, weltBis, neuerLauf, schritt, sturz, not, flug, peilen, peil, nase, aufwindBei, haengt, prallt, beuteOrt, ballonOrt, seilHoehe, gondelU, bogenFels, bogenOben, punkteFuer, luft,
    };
    kern.pilot = pilotBauen(kern);
    return kern;
  }

  // Der Pilot: denkt voraus. Er spielt in Gedanken ein paar Pläne durch – so
  // lange halten, dorthin lenken, dann öffnen – und nimmt den besten. Mit
  // art = { spaet, blick, hand } wird er zum Menschen: Er reagiert später,
  // schätzt die Höhe falsch, zielt ungenau.
  function pilotBauen(kern) {
    const { K, boden, grund, breite, flug, peilen, peil, nase, aufwindBei, haengt, prallt, beuteOrt, tempo, punkteFuer, weich, klemm } = kern;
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
    const s = { leicht: 1, z: 0, y: 0, u: 0, vu: 0, v: 0, g: 0, w: 0, f: 0, kniff: 0, hilfe: 0, boden: 0, hg: 0, hgT: -9 };
    const getroffen = [];
    function spiele(S, ab, hal, uz, weit, P) {
      const W = S.W;
      s.leicht = S.leicht; s.z = S.z; s.y = S.y + P.fehlH; s.u = S.u; s.vu = S.vu; s.v = S.v; s.g = S.g; s.w = S.w; s.f = S.f; s.kniff = S.kniff; s.hg = S.hg; s.hgT = S.hgT; s.hilfe = 0.12; s.boden = S.boden;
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
        if (!halt) s.hgT = -9;
        const hg = halt ? nase(s, b, T) : null;
        for (let k = 0; k < 2; k += 1) flug(s, halt, uz, dt / 2, hg, b ? peil.u : null, b ? peil.heim : 0, auf);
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
            s.v += K.KRAFT + K.SCHWUNG * Math.min(serie - 1, 8);
          } else wert -= 4;
        }
        for (let i = 0; i < W.bogen.length; i += 1) { const q = W.bogen[i]; if (zVor < q.z + 5 && s.z >= q.z + 5 && s.y - grund(q.z) < q.h) wert += 9; }
        for (let i = 0; i < W.adler.length; i += 1) { const a = W.adler[i]; if (a.t0 >= 0 && !a.aus && P.art.adler !== false) { const q = T - a.t0; if (q >= K.ADLER_ZEIT && q < K.ADLER_ZEIT + D * f * 1.01) { if (halt) wert += 8; else wert -= 40; } } }
        if (tief) { tiefMin = Math.min(tiefMin, s.y - s.boden); if (s.g > 0.04) { tief = false; if (tiefMin < K.TIEF1) { wert += tiefMin < K.TIEF2 ? 11 : 6; s.v += tiefMin < K.TIEF2 ? K.TIEFSCHWUNG + 9 : K.TIEFSCHWUNG + 3; } } }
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
  const kern = kernBauen();
  const { K, klemm: clamp, misch: lerp, weich } = kern;
  const PI = Math.PI;

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase: "bereit" (er steht im Wind über dem Tal), "spiel", "zuschauen", "ende"
  const TOP_COUNT = 5, AUS = 8;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.wanderfalke", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write(data) { return data; }, update(fn) { return fn(this.read()); }, onChange() { return () => {}; } };
  const state = {
    phase: "bereit", S: null, punkte: 0, rest: 0, probe: 0, zeit: 0, endet: 0, grund: "",
    vor: { z: 0, y: 0, u: 0, g: 0 }, ort: { x: 0, y: 0, z: 0, u: 0, g: 0 },
    f: 1, last: 0, roll: 0, gier: 0, nick: 0, flatter: 0, flatterAmp: 0, stoss: 0, blitz: 0, weit: 0, licht: 0, danach: null,
    neuling: true, autopilot: null, autopilotArt: {}, geister: [], schriften: [], mond: 0, meerAn: 0, drin: 0, kuh: 3, kurve: 0, los: 0, blende: 0,
  };
  const eingabe = { uz: 0, halt: false };
  let shell = null, feld = null, canvas = null, hud = null, g = null, frame = null, last = 0, gegner = null, zuschauer = null;
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Das Licht: vom Morgen bis in die Mondnacht und weiter
  // ---------------------------------------------------------------------------
  // z: ab hier gilt es ganz; dazwischen gleitet alles. sonne: Höhe und
  // Richtung in Grad (0 = talabwärts, voraus). l Licht, h Himmelslicht, e vom
  // Boden zurück; zen, hor, glut der Himmel; neb der Dunst; was Wasser.
  const f3 = (hex) => { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const mal = (hex, k) => f3(hex).map((v) => v * v * k);
  const LICHTER = [
    { z: 0, hoehe: 17, seite: -38, l: mal("#ffd09a", 2.5), h: mal("#8fa8e8", 0.62), e: mal("#c99a86", 0.3), zen: f3("#4c86cf"), hor: f3("#ffd7b0"), glut: f3("#ffb27a"), neb: f3("#c9b6d2"), was: f3("#15586e"), hang: f3("#5f6b66"), dicht: 1 / 2100, tal: 0.0013, nacht: 0, mond: 0, wolke: f3("#fff0e2"), wolkeD: f3("#b79cc4") },
    { z: 1150, hoehe: 47, seite: -52, l: mal("#fff1d6", 2.5), h: mal("#86b4f2", 0.72), e: mal("#a5b07a", 0.32), zen: f3("#1f6fd0"), hor: f3("#c4e6f7"), glut: f3("#f3f6ee"), neb: f3("#a9cbe6"), was: f3("#0c6f86"), hang: f3("#5c7a62"), dicht: 1 / 2550, tal: 0.0007, nacht: 0, mond: 0, wolke: f3("#ffffff"), wolkeD: f3("#a9bddb") },
    { z: 1780, hoehe: 40, seite: -48, l: mal("#ffeecb", 2.5), h: mal("#86b0ee", 0.7), e: mal("#a5b07a", 0.32), zen: f3("#2a70cc"), hor: f3("#d5e6ee"), glut: f3("#ffeecd"), neb: f3("#b4cbe2"), was: f3("#0f6a80"), hang: f3("#5c7a62"), dicht: 1 / 2450, tal: 0.0008, nacht: 0, mond: 0, wolke: f3("#ffffff"), wolkeD: f3("#a9bddb") },
    { z: 2080, hoehe: 15, seite: 24, l: mal("#ffb765", 3.1), h: mal("#8a86d8", 0.62), e: mal("#d08a55", 0.34), zen: f3("#3f63b8"), hor: f3("#ffc46e"), glut: f3("#ffa23f"), neb: f3("#e0a27c"), was: f3("#3a4a78"), hang: f3("#7a5648"), dicht: 1 / 2100, tal: 0.0011, nacht: 0, mond: 0, wolke: f3("#ffd9a0"), wolkeD: f3("#b0709a") },
    { z: 3500, hoehe: 7, seite: 16, l: mal("#ff8a5a", 3.0), h: mal("#7e74cf", 0.66), e: mal("#c9657a", 0.34), zen: f3("#3b3f95"), hor: f3("#ff8f6a"), glut: f3("#ff6a4d"), neb: f3("#b9708f"), was: f3("#3b2f66"), hang: f3("#5b3c56"), dicht: 1 / 1950, tal: 0.0012, nacht: 0.12, mond: 0, wolke: f3("#ff9a86"), wolkeD: f3("#6d4a8f") },
    { z: 4080, hoehe: 34, seite: -14, l: mal("#b9d0ff", 1.05), h: mal("#5a76c8", 0.52), e: mal("#30406a", 0.3), zen: f3("#0a1440"), hor: f3("#3a5a9c"), glut: f3("#7ea2e0"), neb: f3("#2c447e"), was: f3("#0b1c44"), hang: f3("#101c3c"), dicht: 1 / 1950, tal: 0.0010, nacht: 1, mond: 1, wolke: f3("#7f9ad6"), wolkeD: f3("#1c2a5c") },
    { z: 5750, hoehe: 30, seite: -10, l: mal("#b9d0ff", 0.95), h: mal("#5570c2", 0.5), e: mal("#30406a", 0.3), zen: f3("#0a1238"), hor: f3("#34508e"), glut: f3("#7898d6"), neb: f3("#263c72"), was: f3("#0a1a3e"), hang: f3("#101c3c"), dicht: 1 / 1800, tal: 0.0011, nacht: 1, mond: 1, wolke: f3("#7f9ad6"), wolkeD: f3("#1c2a5c") },
    { z: 6080, hoehe: 12, seite: -26, l: mal("#ffbfa8", 2.5), h: mal("#93a2ea", 0.78), e: mal("#d3a6c0", 0.4), zen: f3("#5a7fd0"), hor: f3("#ffd0c4"), glut: f3("#ffa995"), neb: f3("#cdb9dc"), was: f3("#33608c"), hang: f3("#7d8098"), dicht: 1 / 1950, tal: 0.0011, nacht: 0, mond: 0, wolke: f3("#ffe4dc"), wolkeD: f3("#a99ad0") },
    { z: 7850, hoehe: 24, seite: 34, l: mal("#dfe6f2", 1.9), h: mal("#8fa6d0", 0.8), e: mal("#a0a8c0", 0.4), zen: f3("#4a6a9c"), hor: f3("#c9d6e4"), glut: f3("#e6e2da"), neb: f3("#a5b4cc"), was: f3("#2c5370"), hang: f3("#5a6478"), dicht: 1 / 1600, tal: 0.0013, nacht: 0, mond: 0, wolke: f3("#dfe6f0"), wolkeD: f3("#7486a6") },
  ];
  const L_LISTEN = ["l", "h", "e", "zen", "hor", "glut", "neb", "was", "hang", "wolke", "wolkeD"], L_ZAHLEN = ["hoehe", "seite", "dicht", "tal", "nacht", "mond"];
  const licht = { sonne: [0, 1, 0] };
  for (const n of L_LISTEN) licht[n] = [0, 0, 0];
  function richtung(hoehe, seite, o) { const a = (hoehe * PI) / 180, b = (seite * PI) / 180; o[0] = Math.sin(b) * Math.cos(a); o[1] = Math.sin(a); o[2] = Math.cos(b) * Math.cos(a); return o; }
  function lichtBei(z, o = licht) {
    // Nach dem letzten Licht geht der Tag von vorn los.
    const letzt = LICHTER[LICHTER.length - 1].z;
    if (z > letzt) z = 2080 + ((z - letzt) % (letzt - 2080));
    let i = 0;
    while (i < LICHTER.length - 2 && z >= LICHTER[i + 1].z) i += 1;
    const a = LICHTER[i], b = LICHTER[i + 1], t = weich(Math.max(a.z, b.z - 420), b.z, z), t2 = i === 0 ? weich(a.z + 250, b.z, z) : t;
    for (const n of L_ZAHLEN) o[n] = lerp(a[n], b[n], t2);
    for (const n of L_LISTEN) { const p = a[n], q = b[n], r = o[n]; for (let k = 0; k < 3; k += 1) r[k] = p[k] + (q[k] - p[k]) * t2; }
    // Zwischen zwei Sonnenständen dreht sie rasch, ohne unter die Berge zu gehen.
    richtung(o.hoehe, o.seite, o.sonne);
    return o;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Programme
  // ---------------------------------------------------------------------------
  let gl = null;
  const bild = { ok: false, prog: {}, netz: {}, stuecke: new Map(), bau: null, rausch: null, atlas: null, feder: null };

  const LICHT_GL = `
    uniform vec3 uSonne, uLicht, uHimmel, uErde, uNebel, uGlut, uKam;
    uniform vec4 uDunst; // Dichte, Talnebel, Grund (zur Kamera), Zeit
    vec4 dunst(vec3 o) {
      float d = length(o) + 0.001;
      vec3 r = o / d;
      float tief = exp(-max(o.y - uDunst.z, 0.0) / 55.0);
      float k = max(1.0 - exp(-d * uDunst.x - max(d - 110.0, 0.0) * uDunst.y * tief), smoothstep(900.0, 1380.0, d));
      float s = max(dot(normalize(r.xz + vec2(1e-4)), normalize(uSonne.xz)), 0.0);
      return vec4(mix(uNebel, uGlut, s * s * s * 0.62), clamp(k, 0.0, 1.0));
    }
    vec3 hell(vec3 farbe, vec3 n, float sch) {
      vec3 l = uLicht * (max(dot(n, uSonne), 0.0) * sch) + uHimmel * (0.6 + 0.4 * n.y) + uErde * (0.55 - 0.45 * n.y);
      return farbe * farbe * l;
    }
    vec3 ton(vec3 c) { return sqrt(c / (1.0 + 0.16 * c)); }
  `;
  // Das Nebelmeer: eine Schicht Wolken, durch die man hindurchsehen muss.
  const NEBEL_GL = `
    uniform sampler2D uRausch;
    uniform vec4 uMeer; // oben, unten (zur Kamera), wie viel, Zeit
    uniform vec3 uMeerHell, uMeerDunkel, uKamN;
    vec3 meer(vec3 c, vec3 r, float d) {
      if (uMeer.z < 0.004) return c;
      float rein = 0.0, raus = 0.0;
      if (uMeer.x < 0.0) {
        if (r.y > -0.004) return c;
        rein = uMeer.x / r.y;
        vec2 p = (r.xz * rein + uKamN.xz) * 0.0021;
        float n = texture(uRausch, p + uMeer.w * 0.002).r, m = texture(uRausch, p * 4.1 - uMeer.w * 0.004).a;
        rein += ((0.5 - n) * 46.0 + (0.5 - m) * 14.0) / -r.y;
        raus = uMeer.y / r.y;
        float l = max(min(d, raus) - rein, 0.0);
        float k = (1.0 - exp(-l * 0.055)) * uMeer.z;
        float licht = clamp(0.18 + (n - 0.34) * 1.7 + (m - 0.5) * 0.55, 0.0, 1.0);
        vec3 w = mix(uMeerDunkel, uMeerHell, licht);
        float weit = 1.0 - exp(-rein * 0.0009);
        w = mix(w, mix(uNebelF, uGlutF, 0.35), weit);
        return mix(c, w, k);
      }
      if (uMeer.y < 0.0) {
        float bis = r.y < 0.0 ? uMeer.y / r.y : (r.y > 0.0 ? uMeer.x / r.y : 1e4);
        float k = (1.0 - exp(-min(d, bis) * 0.075)) * uMeer.z;
        return mix(c, mix(uMeerDunkel, uMeerHell, 0.55 + 0.4 * r.y), k);
      }
      return c;
    }
  `;
  const LAND_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec4 aNormal;
    layout(location = 2) in vec4 aFarbe;
    uniform mat4 uPV;
    uniform vec3 uVersatz;
    uniform float uNacht;
    uniform sampler2D uRauschV;
    ${LICHT_GL}
    out vec3 vFarbe, vOrt;
    out vec4 vDunst;
    void main() {
      vec3 o = aOrt + uVersatz;
      vec3 n = normalize(aNormal.xyz);
      float w = textureLod(uRauschV, (o.xz + uKam.xz) * 0.00115 + uDunst.w * 0.0035, 1.0).r;
      float sch = max(aNormal.w, 0.0) * mix(1.0, 0.36, smoothstep(0.55, 0.68, w));
      vec3 c = hell(aFarbe.rgb, n, sch);
      float m = aFarbe.a;
      if (m < 0.95) {
        if (m > 0.6) c += uGlut * uLicht * 0.16 * sch * pow(1.0 - abs(dot(n, normalize(o))), 2.0) + uHimmel * 0.12;
        else c += vec3(1.5, 0.86, 0.32) * (1.6 * uNacht);
      }
      vFarbe = ton(c);
      vOrt = o;
      vDunst = dunst(o);
      gl_Position = uPV * vec4(o, 1.0);
    }`;
  const LAND_FS = `#version 300 es
    precision highp float;
    in vec3 vFarbe, vOrt;
    in vec4 vDunst;
    out vec4 aus;
    uniform vec3 uNebelF, uGlutF;
    ${NEBEL_GL}
    void main() {
      vec2 p = vOrt.xz + uKamN.xz;
      float d = length(vOrt);
      float n = texture(uRausch, vec2(p.x * 0.021 + vOrt.y * 0.013, p.y * 0.021)).r + texture(uRausch, vec2(p.x * 0.093, p.y * 0.093 + vOrt.y * 0.05)).a * 0.7;
      vec3 c = vFarbe * mix(0.72 + 0.33 * n, 1.0, clamp(d * 0.0012, 0.0, 1.0));
      c = mix(c, vDunst.rgb, vDunst.a);
      aus = vec4(meer(c, vOrt / d, d), 1.0);
    }`;
  // Dinge: Vögel, Ballone, Gondeln. aNormal.w ist, wie sehr eine Ecke mit dem
  // Flügel schlägt.
  const DING_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec4 aNormal;
    layout(location = 2) in vec4 aFarbe;
    uniform mat4 uPV, uModell;
    uniform float uSchlag, uNacht;
    uniform vec4 uTon;
    ${LICHT_GL}
    out vec3 vFarbe, vOrt;
    out vec4 vDunst;
    void main() {
      vec3 p = aOrt;
      vec3 n = aNormal.xyz;
      float w = max(aNormal.w, 0.0);
      if (w > 0.01) { float a = uSchlag * w; float x = abs(p.x); p.y += sin(a) * x; p.x *= cos(a); n = normalize(n + vec3(-sign(p.x) * sin(a), 0.0, 0.0)); }
      vec3 o = (uModell * vec4(p, 1.0)).xyz;
      n = normalize(mat3(uModell) * n);
      vec3 c = hell(aFarbe.rgb * uTon.rgb, n, 1.0);
      float rand = pow(1.0 - abs(dot(n, normalize(o))), 2.5);
      c += uGlut * rand * 0.5;
      if (aFarbe.a < 0.6) c += vec3(1.5, 0.9, 0.4) * (0.35 + 1.2 * uNacht);
      vFarbe = ton(c) + uTon.w;
      vOrt = o;
      vDunst = dunst(o) * vec4(1.0, 1.0, 1.0, 0.8);
      gl_Position = uPV * vec4(o, 1.0);
    }`;
  const DING_FS = `#version 300 es
    precision highp float;
    in vec3 vFarbe, vOrt;
    in vec4 vDunst;
    out vec4 aus;
    uniform vec3 uNebelF, uGlutF;
    ${NEBEL_GL}
    void main() {
      float d = length(vOrt);
      aus = vec4(meer(mix(vFarbe, vDunst.rgb, vDunst.a), vOrt / d, d), 1.0);
    }`;
  const HIMMEL_VS = `#version 300 es
    precision highp float;
    out vec2 vBild;
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
      vBild = p;
      gl_Position = vec4(p, 0.99999, 1.0);
    }`;
  const HIMMEL_FS = `#version 300 es
    precision highp float;
    in vec2 vBild;
    out vec4 aus;
    uniform vec3 uRechts, uHoch, uVor, uZenit, uHorizont, uWolkeHell, uWolkeDunkel, uSonneF, uLichtF, uNebelF, uGlutF, uHangF;
    uniform vec2 uTan;
    uniform float uNacht, uMond, uZeitF;
    ${NEBEL_GL}
    // Eine ferne Bergkette: Grat, Schnee und Schattenseite.
    vec3 kette(vec3 c, float az, float e, float fuss, float hoch, float f, float s, float weit) {
      float a = texture(uRausch, vec2(az * f + s, 0.137 + s)).r, b = texture(uRausch, vec2(az * f * 3.7 + s, 0.61)).a;
      float a2 = texture(uRausch, vec2((az + 0.012) * f + s, 0.137 + s)).r, b2 = texture(uRausch, vec2((az + 0.012) * f * 3.7 + s, 0.61)).a;
      float grat = fuss + hoch * (0.25 + 0.75 * a) * (0.72 + 0.5 * b), grat2 = fuss + hoch * (0.25 + 0.75 * a2) * (0.72 + 0.5 * b2);
      float t = (grat - e) / hoch;
      if (t < -0.02) return c;
      float zack = texture(uRausch, vec2(az * 2.6 + s, e * 2.3 + s)).r - 0.5;
      float seite = clamp(0.5 + (grat2 - grat) * 34.0 * sign(uSonneF.x + 0.001) * -1.0 + zack * 2.2, 0.0, 1.0);
      float schnee = smoothstep(0.62, 0.42, t + zack * 0.55);
      vec3 fels = mix(uHangF * 0.72, uHangF * 1.05 + uLichtF * 0.04, seite);
      vec3 weiss = mix(mix(uZenit, uWolkeDunkel, 0.6), min(uWolkeHell * 1.04, vec3(1.0)), seite);
      vec3 berg = mix(fels, weiss, schnee * (1.0 - 0.45 * uNacht));
      berg = mix(berg, mix(uNebelF, uHorizont, 0.4), clamp(weit + smoothstep(0.35, 1.1, t) * 0.7, 0.0, 1.0));
      return mix(c, berg, smoothstep(0.0, 0.016, t));
    }
    void main() {
      vec3 d = normalize(uVor + vBild.x * uTan.x * uRechts + vBild.y * uTan.y * uHoch);
      float e = d.y, h = max(e, 0.0);
      float zurSonne = max(dot(d, uSonneF), 0.0);
      float seite = max(dot(normalize(d.xz + vec2(1e-4)), normalize(uSonneF.xz)), 0.0);
      vec3 c = mix(uHorizont, uZenit, 1.0 - pow(1.0 - h, 2.6));
      c = mix(c, uGlutF, pow(1.0 - h, 7.0) * (0.12 + 0.75 * seite * seite * seite));
      // Wolken wie mit dem breiten Pinsel.
      vec2 uv = d.xz / (h + 0.16);
      float w1 = texture(uRausch, uv * vec2(0.045, 0.085) + vec2(uZeitF * 0.0016, 0.0)).a;
      float w2 = texture(uRausch, uv * vec2(0.15, 0.24) + vec2(-uZeitF * 0.001, 0.37)).r;
      float dicke = w1 * 0.72 + w2 * 0.34;
      float wolke = smoothstep(0.5, 0.66, dicke) * smoothstep(0.03, 0.2, h);
      float licht = clamp(1.15 - (dicke - 0.5) * 3.1 + pow(zurSonne, 3.0) * 0.6, 0.0, 1.0);
      c = mix(c, mix(uWolkeDunkel, uWolkeHell, licht), wolke * (0.86 - 0.3 * uNacht));
      // Sonne oder Mond.
      c += uGlutF * (pow(zurSonne, 6.0) * 0.16 + pow(zurSonne, 40.0) * 0.3) * (1.0 - 0.45 * uMond);
      float scheibe = smoothstep(mix(0.99915, 0.9991, uMond), mix(0.9996, 0.9993, uMond), zurSonne);
      float krater = texture(uRausch, d.xy * 9.0).r;
      c = mix(c, mix(vec3(1.0, 0.98, 0.9), vec3(0.93, 0.95, 1.0) * (0.72 + 0.4 * krater), uMond), scheibe * (1.0 - wolke * 0.4));
      if (uNacht > 0.02) {
        vec3 q = d * 95.0, z = floor(q);
        float r = fract(sin(dot(z, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        float stern = step(0.982, r) * smoothstep(0.4, 0.04, length(fract(q) - 0.5));
        c += vec3(0.85, 0.92, 1.0) * stern * uNacht * smoothstep(0.02, 0.25, h) * (1.0 - wolke) * (0.6 + 0.4 * sin(uZeitF * 2.4 + r * 90.0));
      }
      float az = atan(d.x, d.z);
      c = kette(c, az, e, -0.02, 0.24, 0.34, 0.17, 0.62);
      c = kette(c, az, e, -0.05, 0.19, 0.55, 0.52, 0.42);
      c = kette(c, az, e, -0.09, 0.15, 0.8, 0.81, 0.24);
      c = mix(c, mix(uNebelF, uGlutF, seite * seite * seite * 0.62), smoothstep(0.03, -0.09, e));
      c = meer(c, d, 6000.0);
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 170.0;
      aus = vec4(c, 1.0);
    }`;
  // Wasser: Tiefe steht in der Farbe (r), wie schnell es fliesst (g).
  const WASSER_FS = `#version 300 es
    precision highp float;
    in vec3 vFarbe, vOrt;
    in vec4 vDunst;
    out vec4 aus;
    uniform vec3 uSonneF, uLichtF, uZenit, uHorizont, uWasser, uHangF, uNebelF, uGlutF;
    ${NEBEL_GL}
    void main() {
      float d = length(vOrt);
      vec3 v = vOrt / d;
      vec2 p = vOrt.xz + uKamN.xz;
      float fl = vFarbe.g;
      vec4 a = texture(uRausch, p * 0.013 + vec2(uMeer.w * 0.006, -uMeer.w * 0.012));
      // Still und strömend, je mit festem Tempo, gemischt: Liefe das Tempo selbst
      // aus, verzöge sich das Muster mit der Zeit immer mehr.
      vec4 b = mix(texture(uRausch, p * 0.057 + vec2(-uMeer.w * 0.013, -uMeer.w * 0.008)), texture(uRausch, p * 0.057 + vec2(-uMeer.w * 0.013, -uMeer.w * 0.1)), clamp(fl * 4.5, 0.0, 1.0));
      vec2 nn = ((a.gb - 0.5) * 0.5 + (b.gb - 0.5) * 0.42) * (1.0 / (1.0 + d * 0.006));
      vec3 n = normalize(vec3(nn.x, 1.0, nn.y));
      vec3 r = reflect(v, n);
      r.y = abs(r.y);
      vec3 himmel = mix(uHorizont, uZenit, 1.0 - pow(1.0 - r.y, 2.2));
      float hang = 0.2 + 0.42 * abs(r.x) + 0.2 * (texture(uRausch, vec2(atan(r.x, r.z) * 0.5, 0.3)).r - 0.5);
      himmel = mix(mix(uHangF, uNebelF, 0.25), himmel, smoothstep(hang - 0.1, hang + 0.06, r.y));
      float fres = 0.1 + 0.9 * pow(1.0 - max(dot(-v, n), 0.0), 3.4);
      float tief = vFarbe.r;
      vec3 grundF = mix(mix(uWasser, vec3(0.42, 0.78, 0.72), 0.55) , uWasser, smoothstep(0.05, 0.75, tief));
      grundF *= 0.35 + 0.65 * clamp(uLichtF.g * 0.5, 0.25, 1.0);
      vec3 c = mix(grundF, himmel, clamp(fres, 0.0, 1.0));
      float glanz = pow(max(dot(r, uSonneF), 0.0), 220.0) + 0.3 * pow(max(dot(r, uSonneF), 0.0), 40.0);
      c += sqrt(uLichtF) * glanz * 0.85;
      float saum = smoothstep(0.13, 0.03, tief + (b.r - 0.5) * 0.12);
      c = mix(c, vec3(0.95, 0.98, 1.0) * (0.35 + 0.65 * clamp(uLichtF.g * 0.5, 0.2, 1.0)), max(saum * 0.55, fl * smoothstep(0.5, 0.75, b.a) * 0.6));
      c = mix(c, vDunst.rgb, vDunst.a);
      aus = vec4(meer(c, v, d), 1.0);
    }`;
  const FALKE_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec3 aNormal;
    layout(location = 2) in vec3 aBild; // Muster (u, v), Helligkeit
    uniform mat4 uPV, uModell;
    out vec3 vN, vOrt, vBild;
    void main() {
      vec4 o = uModell * vec4(aOrt, 1.0);
      vOrt = o.xyz;
      vN = mat3(uModell) * aNormal;
      vBild = aBild;
      gl_Position = uPV * o;
    }`;
  const FALKE_FS = `#version 300 es
    precision highp float;
    in vec3 vN, vOrt, vBild;
    out vec4 aus;
    uniform sampler2D uFeder;
    uniform vec3 uRand;
    uniform vec4 uGlanz; // Farbe und Stärke der Serie
    uniform float uGeist;
    ${LICHT_GL}
    void main() {
      vec3 v = normalize(vOrt);
      vec3 n = normalize(vN);
      float unten = 0.0;
      float zu = dot(n, v);
      if (zu > 0.0) { n = -n; unten = smoothstep(0.0, 0.25, zu); }
      vec3 f = texture(uFeder, vBild.xy).rgb;
      f = mix(f, mix(f, vec3(0.93, 0.86, 0.74), 0.55), unten) * vBild.z;
      vec3 c = hell(f, n, 1.0) * 1.12;
      // Licht, das durch die Schwingen scheint, und der helle Rand.
      c += f * f * uLicht * max(dot(-n, uSonne), 0.0) * 0.4;
      float rand = pow(1.0 - max(dot(-v, n), 0.0), 3.0);
      c += (uRand * 0.55 + uGlanz.rgb * uGlanz.a * 0.6) * rand;
      vec3 h = normalize(uSonne - v);
      c += uLicht * pow(max(dot(n, h), 0.0), 26.0) * 0.07;
      if (uGeist > 0.0) { aus = vec4(uGlanz.rgb * (0.35 + rand) * uGeist, 0.0); return; }
      aus = vec4(ton(c), 1.0);
    }`;
  const SPRITE_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec2 aBild;
    layout(location = 2) in vec4 aFarbe;
    uniform mat4 uPV;
    out vec2 vBild;
    out vec4 vFarbe;
    void main() { vBild = aBild; vFarbe = aFarbe; gl_Position = uPV * vec4(aOrt, 1.0); }`;
  const SPRITE_FS = `#version 300 es
    precision mediump float;
    in vec2 vBild;
    in vec4 vFarbe;
    out vec4 aus;
    uniform sampler2D uAtlas;
    void main() { vec4 t = texture(uAtlas, vBild); aus = vec4(t.rgb * vFarbe.rgb, t.a * vFarbe.a); }`;
  // Der Schatten des Falken auf dem Boden.
  const SCHATTEN_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec2 aBild;
    uniform mat4 uPV;
    out vec2 vBild;
    void main() { vBild = aBild; gl_Position = uPV * vec4(aOrt, 1.0); }`;
  const SCHATTEN_FS = `#version 300 es
    precision mediump float;
    in vec2 vBild;
    out vec4 aus;
    uniform sampler2D uAtlas;
    uniform vec4 uFarbe, uRing;
    void main() {
      float s = texture(uAtlas, vBild).a;
      aus = vec4(uFarbe.rgb * s, s * uFarbe.a) + uRing * texture(uAtlas, vBild + vec2(0.125, 0.0)).a;
    }`;

  function programm(name, vs, fs) {
    const baue = (art, quelle) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, quelle); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Wanderfalke, Programm «${name}»: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, baue(gl.VERTEX_SHADER, vs)); gl.attachShader(p, baue(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Wanderfalke, Programm «${name}»: ${gl.getProgramInfoLog(p)}`);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i += 1) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Netze
  // ---------------------------------------------------------------------------
  // Eine Ecke: Ort (3 Zahlen), Richtung und Schatten (4 Bytes), Farbe (4 Bytes).
  const ECKE = 20;
  function netzNeu(ecken) {
    const b = new ArrayBuffer(ecken * ECKE);
    return { b, f: new Float32Array(b), i: new Int8Array(b), c: new Uint8Array(b), n: 0, max: ecken };
  }
  const EF = [1, 1, 1, 1]; // die Farbe der nächsten Ecken: r, g, b, was
  function ecke(N, x, y, z, nx, ny, nz, s) {
    if (N.n >= N.max) return;
    const k = N.n * ECKE, q = k / 4;
    N.f[q] = x; N.f[q + 1] = y; N.f[q + 2] = z;
    N.i[k + 12] = nx * 127; N.i[k + 13] = ny * 127; N.i[k + 14] = nz * 127; N.i[k + 15] = s * 127;
    N.c[k + 16] = clamp(EF[0], 0, 1) * 255; N.c[k + 17] = clamp(EF[1], 0, 1) * 255; N.c[k + 18] = clamp(EF[2], 0, 1) * 255; N.c[k + 19] = EF[3] * 255;
    N.n += 1;
  }
  // Ein Dreieck, dessen Fläche von der Mitte (mx, my, mz) wegschaut.
  function flaeche(N, a, b, c, mx, my, mz, s = 1, wa = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    if (nx * ((a[0] + b[0] + c[0]) / 3 - mx) + ny * ((a[1] + b[1] + c[1]) / 3 - my) + nz * ((a[2] + b[2] + c[2]) / 3 - mz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    ecke(N, a[0], a[1], a[2], nx, ny, nz, wa ? wa[0] : s); ecke(N, b[0], b[1], b[2], nx, ny, nz, wa ? wa[1] : s); ecke(N, c[0], c[1], c[2], nx, ny, nz, wa ? wa[2] : s);
  }
  const farb = (hex, k = 1, was = 1) => { const c = f3(hex); EF[0] = c[0] * k; EF[1] = c[1] * k; EF[2] = c[2] * k; EF[3] = was; };
  function kasten(N, x, y, z, hx, hy, hz, s = 1) {
    const e = (a, b, c) => [x + a * hx, y + b * hy, z + c * hz];
    const v = (a, b, c, d) => { flaeche(N, a, b, c, x, y, z, s); flaeche(N, a, c, d, x, y, z, s); };
    v(e(-1, -1, 1), e(1, -1, 1), e(1, 1, 1), e(-1, 1, 1)); v(e(-1, -1, -1), e(1, -1, -1), e(1, 1, -1), e(-1, 1, -1));
    v(e(-1, -1, -1), e(-1, -1, 1), e(-1, 1, 1), e(-1, 1, -1)); v(e(1, -1, -1), e(1, -1, 1), e(1, 1, 1), e(1, 1, -1));
    v(e(-1, 1, -1), e(1, 1, -1), e(1, 1, 1), e(-1, 1, 1));
  }
  // Ein Drehkörper um die z-Achse: Ringe [z, rx, ry, dy].
  function drehkoerper(N, ringe, seiten, farbeVon, mz = 0) {
    for (let i = 0; i < ringe.length - 1; i += 1) for (let k = 0; k < seiten; k += 1) {
      const p = (r, q) => { const a = (q / seiten) * 2 * PI; return [Math.cos(a) * r[1], Math.sin(a) * r[2] + (r[3] || 0), r[0]]; };
      const a = p(ringe[i], k), b = p(ringe[i], k + 1), c = p(ringe[i + 1], k + 1), d = p(ringe[i + 1], k);
      farbeVon(i, k, (a[1] + c[1]) / 2);
      flaeche(N, a, b, c, 0, 0, mz); flaeche(N, a, c, d, 0, 0, mz);
    }
  }

  // ------------------------------------------------ ein Stück Tal
  // Vom Bach und der Strasse aus nach beiden Seiten bis zu den Graten.
  const REIHEN = 12, RW = K.STUECK / REIHEN, INNEN = 8;
  const AUSSEN = [8, 18, 30, 44, 60, 80, 104, 132, 168, 212, 268, 340, 430];
  const SPALTEN = 2 * (INNEN + AUSSEN.length) + 6;
  function spalteU(W, z, k) {
    const b = kern.bach(W, z), B = kern.breite(z), li = INNEN + AUSSEN.length;
    if (k < AUSSEN.length) return -B - AUSSEN[AUSSEN.length - 1 - k];
    if (k < li) return lerp(b - 13, -B, 1 - (k - AUSSEN.length) / INNEN);
    if (k < li + 6) return b + [-13, -5, 5, 13, 16.5, 20][k - li];
    if (k < li + 6 + INNEN) return lerp(b + 20, B, (k - li - 5) / INNEN);
    return B + AUSSEN[k - li - 6 - INNEN];
  }
  const JAHR = [
    { wiese: ["#5b8f3e", "#8ab04b", "#6fa044"], wald: "#4d7c3f", fels: ["#8d8893", "#a89f9d", "#76727f"], schnee: "#ffffff", ufer: "#d8cda2", baum: ["#2d5a3b", "#6b9d50"], alt: "#b8cf62", grenze: 150 },
    { wiese: ["#c0a247", "#d6ba5e", "#a88f42"], wald: "#97743a", fels: ["#94807f", "#b09a90", "#7a6a70"], schnee: "#fff6ea", ufer: "#d9c49a", baum: ["#b8741f", "#f0b53a"], alt: "#d98a2c", grenze: 165 },
    { wiese: ["#6f9a5e", "#8fb573", "#7aa566"], wald: "#446f4a", fels: ["#868aa0", "#9da2b4", "#6d7188"], schnee: "#ffffff", ufer: "#c4c4b0", baum: ["#254d3c", "#5b8a5c"], alt: "#8fb573", grenze: 135 },
    { wiese: ["#eaf0fa", "#d5e0f0", "#f6f9ff"], wald: "#c3d0e2", fels: ["#7f8398", "#9a9eb2", "#6a6e84"], schnee: "#ffffff", ufer: "#c9d6e6", baum: ["#2f5550", "#e6eef8"], alt: "#ffffff", grenze: 60 },
  ].map((j) => ({ ...j, wiese: j.wiese.map(f3), wald: f3(j.wald), fels: j.fels.map(f3), schnee: f3(j.schnee), ufer: f3(j.ufer), baum: j.baum.map(f3), alt: f3(j.alt) }));
  const jahrBei = (z) => JAHR[kern.talNr(z) % JAHR.length];
  const mischF = (a, b, t) => { for (let i = 0; i < 3; i += 1) EF[i] = a[i] + (b[i] - a[i]) * t; };
  const zuF = (b, t) => { for (let i = 0; i < 3; i += 1) EF[i] += (b[i] - EF[i]) * t; };
  function bodenFarbe(W, J, u, z, h, ny, r) {
    const n = kern.rau(u / 38, z / 44, W.s1), m = kern.rau(u / 15 + 5, z / 17, W.s2);
    EF[3] = 1;
    // Unten Wiese und Wald, oben Fels in Bändern, zuoberst Schnee.
    mischF(J.wiese[0], J.wiese[1], clamp(n * 1.5 - 0.25, 0, 1));
    if (m > 0.55) zuF(J.wiese[2], (m - 0.55) * 1.8);
    const au = Math.abs(u), B = kern.breite(z), wald = weich(0.36, 0.56, kern.rau(u / 48 + 3, z / 60, W.s4 + 9)) * weich(0.6, 1.15, au / B);
    zuF(J.wald, wald * 0.8);
    const steil = weich(0.86, 0.62, ny), hoch = weich(66, 120, h + 26 * (m - 0.5));
    const fels = clamp(Math.max(steil * weich(6, 40, h), hoch), 0, 1);
    if (fels > 0) {
      const band = Math.floor((h + 9 * n + u * 0.05) / 13), t = kern.streu(band, 7, W.s1);
      const F = J.fels, a = F[t < 0.4 ? 0 : t < 0.75 ? 1 : 2];
      zuF(a, fels);
    }
    const s = weich(J.grenze - 14, J.grenze + 12, h + 44 * (n - 0.5)) * weich(0.36, 0.6, ny + (h > 230 ? 0.15 : 0));
    if (s > 0) { zuF(J.schnee, s); if (s > 0.5) EF[3] = 0.75; }
    if (J.grenze < 100 && fels < 0.4) EF[3] = 0.75;
    const hell = 0.93 + 0.14 * r;
    EF[0] *= hell; EF[1] *= hell; EF[2] *= hell;
  }

  // Der Bau eines Stücks, in kleinen Schritten: Höhen, Flächen, Bäume, Häuser.
  const LAND = netzNeu(26000), NASS = netzNeu(4200);
  const G = { x: new Float64Array(SPALTEN * (REIHEN + 3)), z: new Float64Array(SPALTEN * (REIHEN + 3)), u: new Float64Array(SPALTEN * (REIHEN + 3)), h: new Float64Array(SPALTEN * (REIHEN + 3)), s: new Float64Array(SPALTEN * (REIHEN + 3)), nx: new Float64Array(SPALTEN * (REIHEN + 3)), ny: new Float64Array(SPALTEN * (REIHEN + 3)), nz: new Float64Array(SPALTEN * (REIHEN + 3)) };
  const bauLicht = { sonne: [0, 1, 0] };
  for (const n of L_LISTEN) bauLicht[n] = [0, 0, 0];
  const pa = [0, 0, 0], pb = [0, 0, 0], pc = [0, 0, 0], pd = [0, 0, 0];
  function stueckNeu(W, nr) {
    const z0 = nr * K.STUECK, x0 = kern.mitte(W, z0), y0 = kern.grund(z0);
    LAND.n = 0; NASS.n = 0;
    lichtBei(z0 + 60, bauLicht);
    const so = bauLicht.sonne, flach = Math.hypot(so[0], so[2]) || 1, sx = so[0] / flach, sz = so[2] / flach, sy = so[1] / flach;
    const l = [];
    for (let r = 0; r < REIHEN + 3; r += 1) l.push(() => {
      const gr = nr * REIHEN + r - 1, zr = gr * RW;
      for (let k = 0; k < SPALTEN; k += 1) {
        const i = r * SPALTEN + k, li = INNEN + AUSSEN.length, fest = k >= li - 1 && k <= li + 6, aussen = k < AUSSEN.length || k >= SPALTEN - AUSSEN.length;
        const j1 = kern.streu(k, gr, W.s1 + 77) - 0.5, j2 = kern.streu(gr, k, W.s1 + 78) - 0.5;
        const z = zr + (fest ? 0 : j1 * RW * 0.62);
        let u = spalteU(W, z, k);
        if (!fest) u += j2 * (aussen ? 9 : 5.5);
        let h = kern.land(W, u, z);
        if (k === li + 4 || k === li + 5) h += 0.25;
        G.u[i] = u; G.z[i] = z - z0; G.x[i] = kern.mitte(W, z) + u - x0; G.h[i] = h - y0;
        // Steht ein Berg vor der Sonne?
        let ueber = -20;
        for (let q = 0; q < 4; q += 1) { const d = [16, 36, 66, 110][q], v = kern.land(W, u + sx * d, z + sz * d) - (h + sy * d + 1.5); if (v / (1 + q * 0.4) > ueber) ueber = v / (1 + q * 0.4); }
        G.s[i] = 1 - weich(-3, 9, ueber);
      }
    });
    l.push(() => {
      for (let r = 1; r < REIHEN + 2; r += 1) for (let k = 0; k < SPALTEN; k += 1) {
        const i = r * SPALTEN + k, a = i - (k ? 1 : 0), b = i + (k < SPALTEN - 1 ? 1 : 0), c = i - SPALTEN, d = i + SPALTEN;
        const ax = G.x[b] - G.x[a], ay = G.h[b] - G.h[a], az = G.z[b] - G.z[a], bx = G.x[d] - G.x[c], by = G.h[d] - G.h[c], bz = G.z[d] - G.z[c];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const n = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1;
        nx /= n; ny /= n; nz /= n;
        G.nx[i] = nx; G.ny[i] = ny; G.nz[i] = nz;
        // In Mulden ist es dunkler.
        const mulde = (G.h[a] + G.h[b] + G.h[c] + G.h[d]) / 4 - G.h[i];
        G.s[i] *= 1 - 0.3 * clamp(mulde / 7, 0, 1);
      }
    });
    const J = jahrBei(z0 + 20), li = INNEN + AUSSEN.length;
    const dreieck = (a, b, c, g, strasse, r) => {
      const ux = G.x[b] - G.x[a], uy = G.h[b] - G.h[a], uz = G.z[b] - G.z[a], wx = G.x[c] - G.x[a], wy = G.h[c] - G.h[a], wz = G.z[c] - G.z[a];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const n = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1;
      nx /= n; ny /= n; nz /= n;
      if (strasse) { mischF(J.ufer, J.fels[1], 0.3); EF[3] = 1; }
      else bodenFarbe(W, J, (G.u[a] + G.u[b] + G.u[c]) / 3, z0 + (G.z[a] + G.z[b] + G.z[c]) / 3, (G.h[a] + G.h[b] + G.h[c]) / 3 - g, ny, r);
      const f0 = EF[0], f1 = EF[1], f2 = EF[2];
      for (const i of [a, b, c]) {
        // Das Ufer läuft je Ecke aus, nicht je Fläche: keine Sägezähne.
        const nah = strasse ? 0 : 0.9 * weich(1.7, 0.3, G.h[i] - g);
        EF[0] = lerp(f0, J.ufer[0], nah); EF[1] = lerp(f1, J.ufer[1], nah); EF[2] = lerp(f2, J.ufer[2], nah);
        let x = nx * 0.62 + G.nx[i] * 0.38, y = ny * 0.62 + G.ny[i] * 0.38, z = nz * 0.62 + G.nz[i] * 0.38;
        const q = Math.hypot(x, y, z) || 1;
        x /= q; y /= q; z /= q;
        ecke(LAND, G.x[i], G.h[i], G.z[i], x, y, z, G.s[i]);
      }
    };
    for (let r = 1; r <= REIHEN; r += 1) l.push(() => {
      for (let k = 0; k < SPALTEN - 1; k += 1) {
        const a = r * SPALTEN + k, b = a + 1, c = a + SPALTEN + 1, d = a + SPALTEN, zr = z0 + (r - 0.5) * RW, g = kern.grund(zr) - y0;
        const q = kern.streu(k, nr * REIHEN + r, W.s2 + 5), strasse = k === li + 4;
        if (q < 0.5) { dreieck(a, b, c, g, strasse, q * 2); dreieck(a, c, d, g, strasse, 1 - q); } else { dreieck(a, b, d, g, strasse, q); dreieck(b, c, d, g, strasse, 2 - q * 2); }
        // Wasser, wo das Land unter dem Spiegel liegt.
        const ga = kern.grund(z0 + G.z[a]) - y0, gb = kern.grund(z0 + G.z[b]) - y0, gc = kern.grund(z0 + G.z[c]) - y0, gd = kern.grund(z0 + G.z[d]) - y0;
        if (G.h[a] < ga + 0.3 || G.h[b] < gb + 0.3 || G.h[c] < gc + 0.3 || G.h[d] < gd + 0.3) {
          // Wie rasch es fliesst, steht an jeder Ecke: Vom Bach in den See
          // läuft es aus, ohne Kante.
          const bach = k >= li && k <= li + 3 ? 0.22 : 0;
          const w = (i, y) => {
            const z = z0 + G.z[i], steil = clamp((kern.grund(z - RW / 2) - kern.grund(z + RW / 2)) / 6, 0, 1);
            EF[0] = clamp((y - G.h[i]) / 5, 0, 1); EF[1] = steil + (bach ? bach * (1 - Math.min(1, kern.seeBei(W, G.u[i], z) * 1.6)) : 0); EF[2] = 0; EF[3] = 1;
            ecke(NASS, G.x[i], y, G.z[i], 0, 1, 0, 1);
          };
          w(a, ga); w(b, gb); w(c, gc); w(a, ga); w(c, gc); w(d, gd);
        }
      }
    });
    // Bäume: zwei Kegel, unten dunkel, oben im Licht.
    const B0 = Math.floor(z0 / kern.BAUM), B1 = Math.ceil((z0 + K.STUECK) / kern.BAUM), schneit = J === JAHR[3];
    for (let j = B0; j <= B1; j += 1) l.push(() => {
      const I = Math.ceil((kern.breite(z0) + 190) / kern.BAUM);
      for (let i = -I; i <= I; i += 1) {
        const b = kern.baumBei(W, i, j);
        if (!b.da || b.z < z0 || b.z >= z0 + K.STUECK) continue;
        const h = kern.land(W, b.u, b.z);
        if (h - kern.grund(b.z) > 125 || h - kern.grund(b.z) < 0.6) continue;
        const x = kern.mitte(W, b.z) + b.u - x0, y = h - y0, z = b.z - z0, H = b.h, R = 1.75 + H * 0.12;
        const sch = clamp(1 - weich(-3, 6, kern.land(W, b.u + sx * 26, b.z + sz * 26) - (h + H + sy * 26)), 0, 1), t0 = kern.streu(i, j, 5), dreh = t0 * 6;
        const hell2 = 0.85 + 0.3 * kern.streu(j, i, 6), gelb = J === JAHR[1] && t0 < 0.3;
        for (let q = 0; q < 2; q += 1) {
          const u0 = y + H * (q ? 0.42 : 0.1), u1 = y + H * (q ? 1.05 : 0.74), rr = R * (q ? 0.68 : 1);
          for (let k = 0; k < 5; k += 1) {
            const a = dreh + (k / 5) * 2 * PI, c = dreh + ((k + 1) / 5) * 2 * PI, m = (a + c) / 2;
            const nx = Math.cos(m) * 0.8, nz = Math.sin(m) * 0.8;
            const F = gelb ? JAHR[0].baum : J.baum;
            for (let e = 0; e < 3; e += 1) { EF[e] = F[0][e] * hell2 * (q ? 1.12 : 0.92); } EF[3] = 1;
            if (schneit) zuF(F[1], 0.25);
            ecke(LAND, x + Math.cos(a) * rr, u0, z + Math.sin(a) * rr, nx, 0.5, nz, sch); ecke(LAND, x + Math.cos(c) * rr, u0, z + Math.sin(c) * rr, nx, 0.5, nz, sch);
            for (let e = 0; e < 3; e += 1) EF[e] = lerp(F[0][e], F[1][e], q ? 1 : 0.6) * hell2;
            ecke(LAND, x, u1, z, nx, 0.62, nz, sch);
          }
        }
      }
    });
    l.push(() => { for (const d of W.doerfer) if (d.z >= z0 && d.z < z0 + K.STUECK) dorfBauen(LAND, W, d, x0, y0, z0, J); });
    l.push(() => { for (const b of W.bogen) if (b.z >= z0 && b.z < z0 + K.STUECK) bogenBauen(LAND, W, b, x0, y0, z0, J); });
    return { nr, W, l, x0, y0, z0 };
  }
  // Ein Dorf an der Strasse: Häuser mit Giebeln, eine Kirche, ein paar Kühe.
  function dorfBauen(N, W, d, x0, y0, z0, J) {
    const w = (i) => kern.streu(i, Math.floor(d.z), W.s2 + 31);
    const satz = (u, z, f) => { const h = kern.land(W, u, z), g = kern.grund(z); if (h < g + 0.8) return; f(kern.mitte(W, z) + u - x0, h - y0, z - z0); };
    const haus = (x, y, z, a, b, c, dach, wand) => {
      farb(wand, 1, 1); kasten(N, x, y + c / 2 - 0.8, z, a, c / 2 + 0.8, b);
      farb("#ffcf7a", 1, 0.5); kasten(N, x, y + c * 0.52, z, a + 0.06, c * 0.13, b * 0.5); kasten(N, x, y + c * 0.52, z, a * 0.5, c * 0.13, b + 0.06);
      farb(dach, 1, 1);
      const o = y + c, g2 = o + a * 0.95, e = 0.55;
      const A = [x - a - e, o - 0.3, z - b - e], B = [x + a + e, o - 0.3, z - b - e], C = [x + a + e, o - 0.3, z + b + e], D = [x - a - e, o - 0.3, z + b + e], F = [x, g2, z - b - e], G2 = [x, g2, z + b + e];
      flaeche(N, A, D, G2, x, o - 3, z); flaeche(N, A, G2, F, x, o - 3, z); flaeche(N, B, C, G2, x, o - 3, z); flaeche(N, B, G2, F, x, o - 3, z);
      farb(wand, 0.9, 1); flaeche(N, A, B, F, x, o, z); flaeche(N, D, C, G2, x, o, z);
    };
    const winter = J === JAHR[3];
    for (let i = 0; i < 13; i += 1) {
      const z = d.z + 6 + i * 8.4 + w(i) * 3, u = kern.bach(W, z) + 28 + w(i + 40) * 26 + (i % 2) * 6;
      satz(u, z, (x, y, zz) => haus(x, y, zz, 2.1 + w(i + 9), 2.7 + w(i + 19) * 1.4, 2.6 + w(i + 29) * 1.2, winter ? "#f2f6fd" : ["#a2543a", "#8d4a36", "#b4683f", "#6f4a3c"][i % 4], ["#f3e8d2", "#e9d6b4", "#8c5f3e", "#f6efe2"][(i * 3) % 4]));
    }
    satz(kern.bach(W, d.z + 58) + 38, d.z + 58, (x, y, z) => {
      haus(x, y, z, 2.8, 5.2, 4.4, winter ? "#f2f6fd" : "#7a3f36", "#fbf5ea");
      farb("#fbf5ea"); kasten(N, x, y + 5, z - 6.4, 1.6, 6, 1.6);
      farb("#8d3b34");
      const s = [x, y + 19, z - 6.4], r = 2.1, e = [[x - r, y + 11, z - 6.4 - r], [x + r, y + 11, z - 6.4 - r], [x + r, y + 11, z - 6.4 + r], [x - r, y + 11, z - 6.4 + r]];
      for (let k = 0; k < 4; k += 1) flaeche(N, e[k], e[(k + 1) % 4], s, x, y + 12, z - 6.4);
    });
    if (!winter) for (let i = 0; i < 7; i += 1) {
      const z = d.z - 26 + w(i + 60) * 60, u = kern.bach(W, z) - 24 - w(i + 70) * 26;
      satz(u, z, (x, y, zz) => { farb(i % 3 ? "#8a5a3a" : "#f4efe6"); kasten(N, x, y + 1, zz, 0.5, 0.5, 0.95); kasten(N, x, y + 1.35, zz + 1.15, 0.28, 0.3, 0.32); });
    }
  }
  // Der Felsbogen: eine Wand quer durchs Tal mit einem Tor.
  function bogenBauen(N, W, b, x0, y0, z0, J) {
    const g = kern.grund(b.z), weit = kern.breite(b.z) + 70, schritt2 = 4.6, tief = 5.2, xm = (u) => kern.mitte(W, b.z) + u - x0;
    const unten = (u) => { const p = Math.abs(u - b.u) / b.w; if (p >= 1) return -8; const q = 1 - p * p * Math.sqrt(p); return b.h * Math.pow(q, 0.4); };
    const zack = (i, k, s) => (kern.streu(i, k, W.s3 + s) - 0.5);
    const us = [];
    for (let u = b.u - weit; u < b.u - b.w; u += schritt2) us.push(u);
    for (let k = 0; k <= 14; k += 1) us.push(b.u - b.w * Math.cos((k / 14) * PI));
    for (let u = b.u + b.w + schritt2; u < b.u + weit; u += schritt2) us.push(u);
    const S = 5, P = us.map((u, i) => {
      const o = kern.bogenOben(b, u) + zack(i, 1, 0) * 7, t = unten(u), c = [];
      for (let k = 0; k <= S; k += 1) { const v = k / S; c.push([xm(u) + zack(i, k, 3) * 2.2 * (k ? 1 : 0), g + lerp(t, o, v) - y0, tief * (1.25 - 0.62 * v * v) + zack(i, k, 5) * 2.4]); }
      return { u, c };
    });
    const farbe2 = (y, r) => {
      const F = J.fels, t = kern.streu(Math.floor((y + y0 - g) / 6.5), 3, W.s1);
      mischF(F[t < 0.45 ? 0 : t < 0.8 ? 1 : 2], F[1], r * 0.5); EF[3] = 1;
      if (y + y0 - g > b.oben - 11) { zuF(J.grenze < 100 ? J.schnee : J.wiese[1], 0.75); }
    };
    const zz = b.z - z0;
    for (let i = 0; i < P.length - 1; i += 1) for (let k = 0; k < S; k += 1) for (const s of [-1, 1]) {
      const A = P[i].c[k], B = P[i + 1].c[k], C = P[i + 1].c[k + 1], D = P[i].c[k + 1];
      const f = (p) => [p[0], p[1], zz + s * p[2]];
      farbe2((A[1] + C[1]) / 2, kern.streu(i, k, 9));
      const m = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2 - 2, zz];
      flaeche(N, f(A), f(B), f(C), m[0], m[1], m[2], 0.95); flaeche(N, f(A), f(C), f(D), m[0], m[1], m[2], 0.95);
      if (s > 0 && (k === 0 || k === S - 1)) {
        const E = k ? D : A, F2 = k ? C : B, my = k ? E[1] - 9 : E[1] + 9;
        if (!k) { EF[0] *= 0.62; EF[1] *= 0.6; EF[2] *= 0.7; }
        flaeche(N, [E[0], E[1], zz - E[2]], [F2[0], F2[1], zz - F2[2]], [F2[0], F2[1], zz + F2[2]], (E[0] + F2[0]) / 2, my, zz, k ? 1 : 0.35);
        flaeche(N, [E[0], E[1], zz - E[2]], [F2[0], F2[1], zz + F2[2]], [E[0], E[1], zz + E[2]], (E[0] + F2[0]) / 2, my, zz, k ? 1 : 0.35);
      }
    }
  }
  // ---------------------------------------------------------------------------
  // Zeichnen: der Falke, Feder für Feder
  // ---------------------------------------------------------------------------
  // Jede Feder ist ein schmales Blatt aus vier Stationen mit einem Kiel in der
  // Mitte. Schulter, Ellbogen, Handgelenk: Beim Anlegen klappt der Arm ein, und
  // die Schwingen schieben sich übereinander (falkeStellen).
  const FEDERN = 108, FE_ECKEN = 12, FE_ZAHL = 9;
  const fk = { d: new Float32Array(FEDERN * FE_ECKEN * FE_ZAHL), n: 0, vao: null, vbo: null, leib: null, spitzen: [[0, 0, 0], [0, 0, 0]] };
  // Wo die Muster im Federbild liegen (0 … 1): links, rechts.
  const FB = { hand: [0.004, 0.121], arm: [0.129, 0.246], stoss: [0.254, 0.371], deck: [0.379, 0.496] };
  const STATION = [0, 0.42, 0.86, 1], BREIT = [0.5, 1, 0.86, 0.16];
  function feder(x, y, z, winkel, laenge, breite2, heben, neigung, muster, hell, s, biegen = 0) {
    const co = Math.cos(winkel), si = Math.sin(winkel), d = fk.d, m = FB[muster];
    for (let i = 0; i < 4; i += 1) {
      const t = STATION[i], w = BREIT[i] * breite2 * 0.5, l = laenge * t, h = heben * t + biegen * t * t;
      for (let k = -1; k <= 1; k += 1) {
        const q = fk.n * FE_ZAHL;
        // Quer zur Feder: (−si, co) in der Ebene des Flügels.
        d[q] = s * (x + co * l - si * w * k);
        d[q + 1] = y + h + neigung * w * k - (k ? 0.012 * breite2 * 6 : 0);
        d[q + 2] = z + si * l + co * w * k;
        const nx = si * k * 0.42 - co * (heben + 2 * biegen * t) / (laenge || 1), nz = -co * k * 0.42 - si * (heben + 2 * biegen * t) / (laenge || 1);
        d[q + 3] = s * nx; d[q + 4] = 1; d[q + 5] = nz;
        d[q + 6] = lerp(m[0], m[1], (k + 1) / 2); d[q + 7] = 0.004 + 0.99 * t; d[q + 8] = hell;
        fk.n += 1;
      }
    }
  }
  const HAND_L = [1.24, 1.36, 1.3, 1.18, 1.05, 0.94, 0.85, 0.78, 0.73, 0.69];
  const pose = { f: 1, schlag: 0, last: 0, schwanz: 0.4, dreh: 0, zittern: 0 };
  function falkeStellen(p) {
    fk.n = 0;
    const e = p.f, zu = 1 - e;
    const a1 = lerp(-1.46, -0.34, e), a2 = lerp(1.44, 0.5, e), a3 = lerp(-1.6, -0.2, e);
    for (let sei = 0; sei < 2; sei += 1) {
      const s = sei ? 1 : -1, auf = p.schlag * e + p.dreh * s * 0.12;
      const d0 = lerp(-0.62, 0.1 + auf, e), bieg = lerp(0, 0.05 + 0.16 * p.last + auf * 0.22, e);
      // Punkt im Flügel: w hinaus, z voraus → x, y.
      const cd = Math.cos(d0), sd = Math.sin(d0);
      const Sx = lerp(0.2, 0.19, e), Sy = lerp(0.13, 0.1, e), Sz = 0.36;
      const eW = Math.cos(a1) * 0.44, eZ = Sz + Math.sin(a1) * 0.44;
      const hW = eW + Math.cos(a2) * 0.64, hZ = eZ + Math.sin(a2) * 0.64;
      const nW = Math.cos(a3) * 0.42, nZ = Math.sin(a3) * 0.42;
      const X = (w) => Sx + w * cd, Y = (w, o) => Sy + w * sd + bieg * w * w + o;
      const heb = sd + 2 * bieg * hW;
      // Handschwingen: von aussen nach innen, jede ein wenig tiefer.
      for (let k = 0; k < 10; k += 1) {
        const q = k / 9, w = hW + nW * (1 - q * 0.96), z = hZ + nZ * (1 - q * 0.96);
        const wo = lerp(a3 + 0.03, -1.36, Math.pow(q, 0.9)), a = lerp(-1.63 + 0.012 * k, wo, e);
        const l = HAND_L[k] * lerp(0.97, 1, e), neig = e * (0.1 + 0.25 * p.last);
        feder(X(w), Y(w, -0.012 * k - 0.02), z, a, l, lerp(0.15, 0.205, e) * (0.85 + 0.2 * q), heb * l * Math.cos(a) * 0.8, neig, "hand", 0.92 + 0.02 * k, s, e * l * l * (0.05 + 0.2 * p.last + 0.18 * auf) * (1 - 0.55 * q));
        if (k === 1) { const t = fk.spitzen[sei], r = (fk.n - 2) * FE_ZAHL; t[0] = fk.d[r]; t[1] = fk.d[r + 1]; t[2] = fk.d[r + 2]; }
      }
      // Armschwingen.
      for (let k = 0; k < 10; k += 1) {
        const q = k / 9, w = lerp(hW, eW * 0.72, q), z = lerp(hZ, lerp(eZ, Sz - 0.12, 0.25), q) - 0.02;
        const a = lerp(-1.62, -1.4 - 0.16 * q, e), l = lerp(0.64, 0.56, q);
        feder(X(w), Y(w, -0.13 * e * 0.2 - 0.004 * k), z, a, l, 0.2, sd * 0.08, 0, "arm", 1, s, -0.02);
      }
      // Deckfedern: Reihe um Reihe, wie Schindeln.
      for (let k = 0; k < 8; k += 1) {
        const q = k / 7, w = hW + nW * (1 - q) * 0.95, z = hZ + nZ * (1 - q) * 0.95;
        const a = lerp(-1.62, lerp(a3 - 0.06, -1.32, q), e);
        feder(X(w), Y(w, 0.03), z, a, lerp(0.5, 0.36, q), 0.17, heb * 0.3 * Math.cos(a), 0, "deck", 0.86, s, 0.02 * p.last);
      }
      for (let k = 0; k < 8; k += 1) {
        const q = k / 7, w = lerp(hW, eW * 0.75, q), z = lerp(hZ + 0.02, lerp(eZ, Sz - 0.05, 0.3), q);
        feder(X(w), Y(w, 0.035), z, lerp(-1.6, -1.42 - 0.12 * q, e), 0.34, 0.19, sd * 0.05, 0, "deck", 1, s, -0.01);
      }
      for (let k = 0; k < 7; k += 1) {
        const q = k / 6, w = lerp(hW + nW * 0.35, 0.02, q), z = lerp(hZ + nZ * 0.35 + 0.045, Sz + 0.05, q);
        feder(X(w), Y(w, 0.055), z, lerp(-1.58, -1.3 - 0.2 * q, e), lerp(0.24, 0.42, q), 0.23, -0.01, 0, "deck", 1.1, s, -0.015);
      }
    }
    // Der Stoss: Fächer aus zwölf Steuerfedern.
    const weitS = 0.05 + 0.5 * p.schwanz;
    for (let i = 0; i < 12; i += 1) {
      const q = (i - 5.5) / 5.5, a = -PI / 2 + q * weitS + p.dreh * 0.1, mitte2 = 1 - Math.abs(q);
      feder(q * 0.07, 0.03 + 0.014 * mitte2 + q * p.dreh * 0.05, -0.74, a, 0.88 + 0.06 * mitte2, 0.17, -0.05 + q * p.dreh * 0.22 + 0.1 * p.last, 0, "stoss", 1, 1, 0);
    }
  }
  // Der Leib: Ringe vom Schnabel bis zum Bürzel; das Muster liegt rundherum.
  const LEIB = [[1.06, 0.012, 0.014, -0.075], [1.03, 0.035, 0.04, -0.045], [0.98, 0.06, 0.062, -0.01], [0.93, 0.1, 0.1, 0.01], [0.85, 0.142, 0.145, 0.03], [0.74, 0.162, 0.165, 0.045], [0.62, 0.155, 0.158, 0.035], [0.5, 0.18, 0.17, 0.02], [0.34, 0.245, 0.215, 0.005], [0.14, 0.285, 0.245, -0.01], [-0.12, 0.27, 0.225, -0.01], [-0.38, 0.215, 0.175, 0], [-0.62, 0.14, 0.12, 0.012], [-0.84, 0.07, 0.065, 0.02], [-0.95, 0.02, 0.02, 0.02]];
  function leibNetz() {
    const S = 16, v = [], ix = [];
    LEIB.forEach((r, i) => {
      const a = LEIB[Math.max(0, i - 1)], b = LEIB[Math.min(LEIB.length - 1, i + 1)], steig = (b[1] - a[1]) / (b[0] - a[0] || 1);
      for (let k = 0; k <= S; k += 1) {
        const w = (k / S) * 2 * PI, c = Math.cos(w), s2 = Math.sin(w), l = Math.hypot(1, steig);
        v.push(c * r[1], s2 * r[2] + r[3], r[0], c / l, s2 / l, -steig / l, 0.502 + 0.496 * (k / S), 0.003 + 0.994 * ((1.06 - r[0]) / 2.01), 1);
      }
    });
    for (let i = 0; i < LEIB.length - 1; i += 1) for (let k = 0; k < S; k += 1) { const a = i * (S + 1) + k, b = a + 1, c = a + S + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
    return { v: new Float32Array(v), ix: new Uint16Array(ix) };
  }
  // Das Federbild: Schwingen mit Binden, Deckfedern mit hellem Saum, der Leib.
  function federBild() {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const x = c.getContext("2d"), D = x.createImageData(1024, 512), p = D.data;
    const r1 = (a, b) => kern.rau(a, b, 77), F = (h) => f3(h);
    const dunkel = F("#232b3b"), schiefer = F("#5b7090"), hellb = F("#9fb4cd"), creme = F("#f3e6cd"), haube = F("#1c2331"), gelb = F("#ffc22e"), rost = F("#e2b98a");
    const o = [0, 0, 0], mix = (a, b, t) => { const k = clamp(t, 0, 1); for (let i = 0; i < 3; i += 1) o[i] = a[i] + (b[i] - a[i]) * k; }, zu = (b, t) => mix(o, b, t);
    for (let j = 0; j < 512; j += 1) for (let i = 0; i < 1024; i += 1) {
      const v = j / 511;
      if (i < 512) {
        const z = Math.floor(i / 128), u = (i % 128) / 127, q = Math.abs(u - 0.5) * 2, faser = r1(u * 26 + v * 34 * (u < 0.5 ? 1 : -1), v * 9) - 0.5;
        if (z === 0) { mix(schiefer, dunkel, 0.45 + 0.75 * v); const b = weich(0.1, 0.5, Math.sin(v * 46 + q * 1.3)) * (u > 0.5 ? 0.62 : 0.2) * (1 - v * 0.9); zu(hellb, b); zu(dunkel, 0.6 * weich(0.8, 1, q)); }
        else if (z === 1) { mix(schiefer, dunkel, 0.35 + 0.2 * v); zu(dunkel, 0.75 * weich(0.1, 0.6, Math.sin(v * 38 + q))); zu(hellb, weich(0.9, 0.98, v) * 0.9); }
        else if (z === 2) { mix(schiefer, hellb, 0.25); zu(dunkel, 0.85 * weich(0, 0.5, Math.sin(v * 52 + q * 1.2))); zu(dunkel, weich(0.76, 0.8, v)); zu(creme, weich(0.93, 0.96, v)); }
        else { mix(schiefer, dunkel, 0.32 - 0.25 * v); zu(dunkel, 0.6 * weich(0.72, 0.8, v) * (1 - weich(0.86, 0.92, v + q * 0.06))); zu(hellb, 0.85 * weich(0.86, 0.94, v + q * 0.08)); }
        zu(dunkel, 0.7 * weich(0.1, 0.02, q));
        for (let k = 0; k < 3; k += 1) o[k] *= 1 + faser * 0.34;
      } else {
        // rund: 0 rechts, 0.25 oben, 0.75 unten; v: Schnabel → Bürzel.
        const u = (i - 512) / 511, oben = Math.sin(u * 2 * PI), z = 1.06 - v * 2.01, n = r1(u * 40, v * 60) - 0.5;
        const reihe = v * 30, spalte = u * 22 + (Math.floor(reihe) % 2) * 0.5, sa = spalte - Math.floor(spalte) - 0.5, sr = reihe - Math.floor(reihe), schuppe = weich(0.6, 0.95, sr + sa * sa * 1.4);
        mix(schiefer, dunkel, 0.35 - 0.3 * schuppe + 0.2 * n);
        zu(hellb, schuppe * 0.35);
        const bauch = weich(0.12, -0.3, oben);
        if (bauch > 0) { const t = [...o]; mix(creme, rost, 0.35 * weich(0.2, 0.55, z)); zu(dunkel, 0.75 * weich(0.45, 0.8, Math.sin(v * 110 + Math.sin(u * 60) * 0.8)) * weich(0.5, 0.2, z)); const w = [...o]; mix(t, w, bauch); }
        if (z > 0.5) {
          const kopf = weich(0.5, 0.6, z + 0.06 * oben);
          const wange = weich(-0.1, -0.28, oben) * weich(0.86, 0.78, z) * (1 - 0.95 * weich(0.13, 0.05, Math.abs(z - 0.8 - oben * 0.12)));
          const t = [...o]; mix(haube, F("#38455c"), 0.4 * weich(0.4, 1, oben) + n * 0.4); zu(creme, wange); const w = [...o]; mix(t, w, kopf);
          const au = Math.abs(Math.cos(u * 2 * PI)) , dz = z - 0.88, doo = oben - 0.18, r = Math.sqrt(dz * dz * 340 + doo * doo * 9);
          if (au > 0.7) { zu(gelb, weich(1, 0.85, r)); zu([0.03, 0.03, 0.05], weich(0.72, 0.6, r)); }
          zu(gelb, weich(0.94, 0.955, z) * 0.95); zu(F("#39424f"), weich(0.99, 1.02, z));
        }
      }
      const k = (j * 1024 + i) * 4;
      p[k] = clamp(o[0], 0, 1) * 255; p[k + 1] = clamp(o[1], 0, 1) * 255; p[k + 2] = clamp(o[2], 0, 1) * 255; p[k + 3] = 255;
    }
    x.putImageData(D, 0, 0);
    return c;
  }

  // ------------------------------------------------ Vögel, Ballone, Gondel
  // aNormal.w: wie sehr die Ecke mit dem Flügel schlägt.
  function vogelNetz(art) {
    const N = netzNeu(900), A = {
      taube: { leib: "#eef0f6", dunkel: "#8fa0bd", bauch: "#ffffff", kopf: "#7f93b5", w: 1.75, t: 0.62, spitz: 0.25, hals: 0, schnabel: "#f0a28a" },
      schnepfe: { leib: "#c8743a", dunkel: "#5b2f1f", bauch: "#ffe3b8", kopf: "#8a4526", w: 1.7, t: 0.42, spitz: 0.75, hals: 0, schnabel: "#3b2a22" },
      ente: { leib: "#b9a48c", dunkel: "#5c5148", bauch: "#efe6d6", kopf: "#1f7a4d", w: 1.7, t: 0.48, spitz: 0.45, hals: 0.4, schnabel: "#f2b632" },
      adler: { leib: "#4a3020", dunkel: "#2a1a12", bauch: "#5c3d28", kopf: "#d99a3e", w: 4.6, t: 1.35, spitz: -0.1, hals: 0.1, schnabel: "#f2b632" },
    }[art];
    const g2 = art === "adler" ? 2.1 : 1, r = [[0.78 + A.hals, 0.02, 0.02, 0.02], [0.66 + A.hals, 0.13, 0.14, 0.03], [0.48 + A.hals, 0.17, 0.18, 0.03], [0.34 + A.hals * 0.4, 0.15, 0.15, 0.0], [0.1, 0.26, 0.24, -0.02], [-0.25, 0.24, 0.2, -0.02], [-0.62, 0.1, 0.09, 0.02], [-0.8, 0.02, 0.02, 0.02]].map((q) => q.map((v) => v * g2));
    drehkoerper(N, r, 8, (i, k, y) => { farb(i === 0 ? A.schnabel : i < 3 ? A.kopf : y > 0.02 ? A.leib : A.bauch); });
    // Flügel: Arm und Hand, die Hand spitz oder gefingert.
    for (const s of [-1, 1]) {
      const w = A.w, t = A.t, P = (x, z, y = 0.06) => [s * x, y * g2, z];
      const a = P(0.12 * g2, 0.32 * t), b = P(0.5 * w, 0.52 * t), c = P(0.5 * w, -0.42 * t), d = P(0.12 * g2, -0.62 * t), e = P(w, 0.12 * t - A.spitz * t * 0.6), f = P(0.86 * w, -0.32 * t - A.spitz * t * 0.5);
      const wa = [0.35, 0.8, 0.8];
      farb(A.leib); flaeche(N, a, b, c, 0, -9, 0, 1, wa); flaeche(N, a, c, d, 0, -9, 0, 1, [0.35, 0.8, 0.35]);
      farb(A.dunkel); flaeche(N, b, e, f, 0, -9, 0, 1, [0.8, 1, 1]); flaeche(N, b, f, c, 0, -9, 0, 1, [0.8, 1, 0.8]);
      if (art === "adler") for (let k = 0; k < 5; k += 1) { const z = 0.2 - k * 0.17; flaeche(N, P(w * 0.94, z * t), P(w * (1.2 - k * 0.05), (z - 0.06) * t, 0.25), P(w * 0.9, (z - 0.16) * t), 0, -9, 0, 1, [1, 1, 1]); }
      if (art === "taube") { farb("#5b6b8c"); flaeche(N, P(0.2, -0.2 * t, 0.08), P(0.5 * w, -0.1 * t, 0.08), P(0.5 * w, -0.24 * t, 0.08), 0, -9, 0, 1, [0.4, 0.8, 0.8]); }
      farb(A.dunkel, 1.2); flaeche(N, [0, 0.03 * g2, -0.62 * g2], [s * 0.26 * g2, 0.02 * g2, -1.12 * g2], [0, 0.03 * g2, -1.18 * g2], 0, -9, 0);
    }
    return N;
  }
  const BALLON_FARBEN = [["#ff5a4d", "#fff1da"], ["#ffb52e", "#e5482f"], ["#2fa7c9", "#fdf3d8"], ["#e84a86", "#ffd35c"], ["#5b6fe0", "#ffe9a8"]];
  function ballonNetz(nr) {
    const N = netzNeu(2200), F = BALLON_FARBEN[nr], S = 16, R = 7;
    for (let i = 0; i < R; i += 1) for (let k = 0; k < S; k += 1) {
      const p = (r, q) => { const a = (r / R) * PI * 0.9, b = (q / S) * 2 * PI, w = Math.sin(a), y = Math.cos(a) * (a > PI / 2 ? 1.16 : 1); return [Math.cos(b) * w, y, Math.sin(b) * w]; };
      farb(F[Math.floor(k / 2) % 2], i === 3 ? 0.88 : 1);
      if (i === 3) farb(F[(Math.floor(k / 2) + 1) % 2]);
      flaeche(N, p(i, k), p(i, k + 1), p(i + 1, k + 1), 0, 0, 0); flaeche(N, p(i, k), p(i + 1, k + 1), p(i + 1, k), 0, 0, 0);
    }
    farb("#ffce63", 1, 0.5); kasten(N, 0, -1.12, 0, 0.07, 0.06, 0.07);
    farb("#8a5a32"); kasten(N, 0, -1.45, 0, 0.15, 0.12, 0.15);
    farb("#5b4632"); for (const a of [-1, 1]) for (const b of [-1, 1]) kasten(N, a * 0.14, -1.22, b * 0.14, 0.008, 0.16, 0.008);
    return N;
  }
  function gondelNetz() {
    const N = netzNeu(700);
    farb("#e23b34"); kasten(N, 0, -5.4, 0, 2.6, 1.75, 1.7); farb("#fff3da"); kasten(N, 0, -6.6, 0, 2.64, 0.22, 1.74); kasten(N, 0, -3.6, 0, 2.3, 0.2, 1.4);
    farb("#ffdf9a", 1, 0.5); kasten(N, 0, -4.95, 0, 2.66, 0.62, 1.3); kasten(N, 0, -4.95, 0, 2.1, 0.62, 1.76);
    farb("#3c4454"); kasten(N, 0, -1.8, 0, 0.16, 1.9, 0.16); kasten(N, 0, -0.1, 0, 1.3, 0.2, 0.3);
    return N;
  }
  function mastNetz() {
    const N = netzNeu(400);
    farb("#6a7488"); for (const s of [-1, 1]) for (const t of [-1, 1]) flaeche(N, [s * 3, 0, t * 3], [s * 3 - s * 0.9, 0, t * 3], [s * 0.5, 24, t * 0.5], 0, 0, 0), flaeche(N, [s * 3, 0, t * 3], [s * 3, 0, t * 3 - t * 0.9], [s * 0.5, 24, t * 0.5], 0, 0, 0);
    farb("#c9ced8"); kasten(N, 0, 24, 0, 4, 0.5, 0.9);
    for (let i = 1; i < 5; i += 1) kasten(N, 0, i * 4.6, 0, 3 - i * 0.55, 0.2, 3 - i * 0.55);
    return N;
  }

  // ------------------------------------------------ das Bilderbuch der Lichter
  // 8 × 8 Felder; jedes mit 128 Punkten.
  const F = { glanz: 0, marke: 1, welle: 2, feder: 3, feder2: 4, blatt: 5, strich: 6, tropfen: 7, wolke: 8, wolke2: 10, schatten: 12, warnung: 13, kugel: 14, saeule: 15, ziel: 28, halm: 29, regen: 20, quer: 21 };
  const ZEICHEN = "0123456789+km/h", Z_AB = 32, zBreit = {};
  function atlasBild() {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 1024;
    const x = c.getContext("2d");
    const feld2 = (n, f, w = 1, h = 1) => { x.save(); x.translate((n % 8) * 128, Math.floor(n / 8) * 128); x.beginPath(); x.rect(1, 1, 128 * w - 2, 128 * h - 2); x.clip(); f(); x.restore(); };
    const schein = (px, py, r, st) => { const q = x.createRadialGradient(px, py, 0, px, py, r); st.forEach(([a, b]) => q.addColorStop(a, `rgba(255,255,255,${b})`)); x.fillStyle = q; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
    feld2(F.glanz, () => schein(64, 64, 62, [[0, 1], [0.15, 0.75], [0.45, 0.22], [1, 0]]));
    feld2(F.marke, () => { x.strokeStyle = "#fff"; x.lineCap = "round"; x.lineWidth = 7; for (let i = 0; i < 4; i += 1) { x.beginPath(); x.arc(64, 64, 52, i * PI / 2 + 0.28, i * PI / 2 + PI / 2 - 0.28); x.stroke(); } x.globalAlpha = 0.25; x.lineWidth = 2; x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke(); });
    feld2(F.ziel, () => { x.fillStyle = "#fff"; for (let i = 0; i < 4; i += 1) { x.save(); x.translate(64, 64); x.rotate(i * PI / 2); x.beginPath(); x.moveTo(0, -34); x.lineTo(-13, -58); x.lineTo(13, -58); x.closePath(); x.fill(); x.restore(); } });
    feld2(F.welle, () => schein(64, 64, 63, [[0, 0], [0.62, 0], [0.82, 0.95], [0.9, 0.5], [1, 0]]));
    const federn = (hell2) => { x.translate(64, 64); x.rotate(0.6); const q = x.createLinearGradient(0, -50, 0, 50); q.addColorStop(0, hell2 ? "#ffffff" : "#8b9bb8"); q.addColorStop(1, hell2 ? "#d9e0ee" : "#4c5a78"); x.fillStyle = q; x.beginPath(); x.moveTo(0, 54); x.bezierCurveTo(-26, 20, -22, -34, 2, -54); x.bezierCurveTo(22, -30, 20, 18, 0, 54); x.fill(); x.strokeStyle = hell2 ? "#aab4c8" : "#28324a"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, 60); x.quadraticCurveTo(-3, 0, 2, -48); x.stroke(); };
    feld2(F.feder, () => federn(true)); feld2(F.feder2, () => federn(false));
    feld2(F.blatt, () => { x.translate(64, 64); x.rotate(0.5); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(0, 52); x.bezierCurveTo(-40, 16, -30, -26, 0, -54); x.bezierCurveTo(30, -26, 40, 16, 0, 52); x.fill(); x.strokeStyle = "rgba(120,70,0,.5)"; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 60); x.lineTo(0, -44); x.stroke(); });
    feld2(F.strich, () => { const q = x.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(0.5, "#fff"); q.addColorStop(1, "rgba(255,255,255,0)"); for (let i = 0; i < 9; i += 1) { x.globalAlpha = 0.22; x.fillStyle = q; x.fillRect(64 - 5 * (9 - i), 0, 10 * (9 - i), 128); } });
    feld2(F.halm, () => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(54, 122); x.quadraticCurveTo(52, 50, 84, 8); x.quadraticCurveTo(70, 60, 72, 122); x.fill(); });
    const faden = (lang) => { const q = x.createLinearGradient(0, 0, lang ? 0 : 128, lang ? 128 : 0); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(0.6, "#fff"); q.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = q; if (lang) x.fillRect(61, 4, 6, 120); else x.fillRect(4, 60, 120, 8); };
    feld2(F.regen, () => faden(true)); feld2(F.quer, () => faden(false));
    feld2(F.tropfen, () => { schein(64, 64, 58, [[0, 1], [0.4, 0.9], [0.75, 0.4], [1, 0]]); });
    const wolke = (saat) => { let z = saat; const w = () => { z = (z * 16807) % 2147483647; return z / 2147483647; }; for (let i = 0; i < 46; i += 1) { const a = w() * 2 * PI, r = Math.sqrt(w()) * 78, px = 128 + Math.cos(a) * r * 1.05, py = 140 + Math.sin(a) * r * 0.62, g3 = 26 + w() * 34 * (1 - r / 110), h = clamp(1.15 - (py - 80) / 130 + w() * 0.15, 0.55, 1); const q = x.createRadialGradient(px - g3 * 0.2, py - g3 * 0.3, 0, px, py, g3); const v = Math.round(255 * h); q.addColorStop(0, `rgba(${v},${v},${v},.55)`); q.addColorStop(0.55, `rgba(${v},${v},${v},.3)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = q; x.beginPath(); x.arc(px, py, g3, 0, 7); x.fill(); } };
    feld2(F.wolke, () => wolke(4711), 2, 2); feld2(F.wolke2, () => wolke(90210), 2, 2);
    // Der Falke von oben, als Schatten.
    feld2(F.schatten, () => { x.translate(64, 64); x.fillStyle = "#000"; x.beginPath(); x.moveTo(0, -40); x.bezierCurveTo(9, -34, 10, -20, 13, -16); x.bezierCurveTo(28, -24, 40, -22, 60, 4); x.bezierCurveTo(42, -6, 26, 2, 12, 10); x.lineTo(7, 24); x.lineTo(11, 46); x.lineTo(-11, 46); x.lineTo(-7, 24); x.lineTo(-12, 10); x.bezierCurveTo(-26, 2, -42, -6, -60, 4); x.bezierCurveTo(-40, -22, -28, -24, -13, -16); x.bezierCurveTo(-10, -20, -9, -34, 0, -40); x.fill(); });
    feld2(F.warnung, () => schein(64, 64, 63, [[0, 0.15], [0.5, 0.18], [0.78, 0.95], [0.86, 0.95], [1, 0]]));
    feld2(F.kugel, () => { const q = x.createRadialGradient(48, 42, 4, 64, 64, 56); q.addColorStop(0, "#ffb3a0"); q.addColorStop(0.35, "#ff3b2e"); q.addColorStop(1, "#8d0f16"); x.fillStyle = q; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fill(); });
    feld2(F.saeule, () => { for (let i = 0; i < 128; i += 1) { const a = Math.pow(Math.sin((i / 127) * PI), 1.6); const q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(0.3, `rgba(255,255,255,${a * 0.55})`); q.addColorStop(0.72, `rgba(255,255,255,${a})`); q.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = q; x.fillRect(i, 0, 1, 256); } }, 1, 2);
    x.textAlign = "center"; x.textBaseline = "alphabetic"; x.lineJoin = "round";
    [...ZEICHEN].forEach((z, i) => feld2(Z_AB + i, () => {
      x.font = "italic 900 104px Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
      zBreit[z] = x.measureText(z).width / 128;
      x.lineWidth = 12; x.strokeStyle = "rgba(20,24,50,.55)"; x.strokeText(z, 62, 100); x.fillStyle = "#fff"; x.fillText(z, 62, 100);
    }));
    return c;
  }

  // ------------------------------------------------ Puffer
  function hoch(N, alt = null) {
    const B = alt || { vao: gl.createVertexArray(), vbo: gl.createBuffer(), n: 0 };
    gl.bindVertexArray(B.vao); gl.bindBuffer(gl.ARRAY_BUFFER, B.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(N.b, 0, N.n * ECKE), gl.STATIC_DRAW);
    if (!alt) {
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ECKE, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, ECKE, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ECKE, 16);
    }
    gl.bindVertexArray(null);
    B.n = N.n;
    return B;
  }
  function textur(quelle, spiegeln, b = 0, h = 0) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (b) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, b, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
    else { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = spiegeln ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  }
  // Zwei Lagen Rauschen, nahtlos; dazu die Neigung der ersten (für Wellen).
  let rauschMerk = null;
  function rauschBild() {
    if (rauschMerk) return rauschMerk;
    const N = 256, lage = (saat) => {
      const h = new Float32Array(N * N);
      let amp = 0.5;
      for (let o = 0, p = 4; o < 5; o += 1, p *= 2, amp *= 0.5) for (let y = 0; y < N; y += 1) {
        const fy = (y / N) * p, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % p;
        for (let x = 0; x < N; x += 1) {
          const fx = (x / N) * p, x0 = Math.floor(fx), tx = fx - x0, s = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % p, q = saat + o;
          const a = kern.streu(x0, y0, q), b = kern.streu(x1, y0, q), c = kern.streu(x0, y1, q), d = kern.streu(x1, y1, q);
          h[y * N + x] += amp * (a + (b - a) * s + (c - a) * sy + (a - b - c + d) * s * sy);
        }
      }
      let min = 9, max = -9;
      for (const w of h) { if (w < min) min = w; if (w > max) max = w; }
      for (let i = 0; i < h.length; i += 1) h[i] = (h[i] - min) / (max - min);
      return h;
    };
    const A = lage(11), B = lage(47), px = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
      const i = y * N + x, gx = A[y * N + ((x + 1) % N)] - A[y * N + ((x + N - 1) % N)], gy = A[((y + 1) % N) * N + x] - A[((y + N - 1) % N) * N + x];
      px[i * 4] = A[i] * 255; px[i * 4 + 1] = clamp(0.5 + gx * 9, 0, 1) * 255; px[i * 4 + 2] = clamp(0.5 + gy * 9, 0, 1) * 255; px[i * 4 + 3] = B[i] * 255;
    }
    rauschMerk = px;
    return px;
  }

  // Der Stapel der Lichter: je vier Ecken mit Ort, Bild und Farbe.
  const ST_MAX = 900, ST = 24;
  const stapel = { b: new ArrayBuffer(ST_MAX * 4 * ST), n: 0, vao: null, vbo: null };
  stapel.f = new Float32Array(stapel.b); stapel.c = new Uint8Array(stapel.b);
  function sEcke(i, x, y, z, u, v, r, g2, b, a) {
    const q = i * 6, k = i * ST + 20;
    stapel.f[q] = x; stapel.f[q + 1] = y; stapel.f[q + 2] = z; stapel.f[q + 3] = u; stapel.f[q + 4] = v;
    stapel.c[k] = r; stapel.c[k + 1] = g2; stapel.c[k + 2] = b; stapel.c[k + 3] = a;
  }
  const byte = (v) => (v < 0 ? 0 : v > 1 ? 255 : v * 255);
  // Ein Blatt mit den Achsen a und b (halbe Seiten), Feld nr (w × h Felder);
  // add: 1 leuchtet, 0 deckt.
  function blattAchsen(nr, x, y, z, ax, ay, az, bx, by, bz, r, g2, b, a, add = 0, w = 1, h = 1) {
    if (stapel.n >= ST_MAX || a < 0.004) return;
    const i = stapel.n * 4, u0 = (nr % 8) / 8 + 0.0015, v0 = Math.floor(nr / 8) / 8 + 0.0015, u1 = u0 + w / 8 - 0.003, v1 = v0 + h / 8 - 0.003;
    const R = byte(r * a), G2 = byte(g2 * a), B = byte(b * a), A = byte(a * (1 - add));
    sEcke(i, x - ax - bx, y - ay - by, z - az - bz, u0, v1, R, G2, B, A);
    sEcke(i + 1, x + ax - bx, y + ay - by, z + az - bz, u1, v1, R, G2, B, A);
    sEcke(i + 2, x + ax + bx, y + ay + by, z + az + bz, u1, v0, R, G2, B, A);
    sEcke(i + 3, x - ax + bx, y - ay + by, z - az + bz, u0, v0, R, G2, B, A);
    stapel.n += 1;
  }
  function blatt(nr, x, y, z, gx, gy, w, r, g2, b, a, add = 0, fw = 1, fh = 1) {
    const c = Math.cos(w), s = Math.sin(w), R = kam.rechts, H = kam.hoch;
    blattAchsen(nr, x, y, z, (R[0] * c + H[0] * s) * gx, (R[1] * c + H[1] * s) * gx, (R[2] * c + H[2] * s) * gx, (H[0] * c - R[0] * s) * gy, (H[1] * c - R[1] * s) * gy, (H[2] * c - R[2] * s) * gy, r, g2, b, a, add, fw, fh);
  }
  // Ein Strich von p nach q (zur Kamera gerechnet), so breit.
  function strich(nr, px, py, pz, qx, qy, qz, breit, r, g2, b, a, add = 0) {
    const dx = qx - px, dy = qy - py, dz = qz - pz, mx = (px + qx) / 2, my = (py + qy) / 2, mz = (pz + qz) / 2;
    let sx = dy * mz - dz * my, sy = dz * mx - dx * mz, sz = dx * my - dy * mx;
    const l = Math.hypot(sx, sy, sz) || 1;
    sx *= breit / l; sy *= breit / l; sz *= breit / l;
    blattAchsen(nr, mx, my, mz, sx, sy, sz, dx / 2, dy / 2, dz / 2, r, g2, b, a, add);
  }
  function schrift(text, x, y, z, gross, r, g2, b, a) {
    let breit2 = 0;
    for (const c of text) breit2 += (c === " " ? 0.3 : zBreit[c] || 0.5);
    let w = -breit2 / 2;
    const R = kam.rechts;
    for (const c of text) {
      const q = c === " " ? 0.3 : zBreit[c] || 0.5, i = ZEICHEN.indexOf(c), m = (w + q / 2) * gross * 1.02;
      if (i >= 0) blatt(Z_AB + i, x + R[0] * m, y + R[1] * m, z + R[2] * m, gross / 2, gross / 2, 0, r, g2, b, a);
      w += q;
    }
  }

  function grafikBauen() {
    const P = bild.prog;
    P.land = programm("Land", LAND_VS, LAND_FS); P.wasser = programm("Wasser", LAND_VS.replace("vFarbe = ton(c);", "vFarbe = aFarbe.rgb;"), WASSER_FS); P.ding = programm("Ding", DING_VS, DING_FS);
    P.himmel = programm("Himmel", HIMMEL_VS, HIMMEL_FS); P.falke = programm("Falke", FALKE_VS, FALKE_FS); P.sprite = programm("Lichter", SPRITE_VS, SPRITE_FS); P.schatten = programm("Schatten", SCHATTEN_VS, SCHATTEN_FS);
    bild.rausch = textur(rauschBild(), true, 256, 256);
    bild.atlas = textur(atlasBild(), false); bild.feder = textur(federBild(), false);
    const N = bild.netz;
    for (const a of ["taube", "schnepfe", "ente", "adler"]) N[a] = hoch(vogelNetz(a));
    for (let i = 0; i < 5; i += 1) N[`ballon${i}`] = hoch(ballonNetz(i));
    N.gondel = hoch(gondelNetz()); N.mast = hoch(mastNetz());
    // Der Falke: die Federn (jedes Bild neu) und der Leib.
    const neun = () => { for (const [o, n, w] of [[0, 3, 0], [1, 3, 12], [2, 3, 24]]) { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, n, gl.FLOAT, false, 36, w); } };
    fk.vao = gl.createVertexArray(); fk.vbo = gl.createBuffer(); gl.bindVertexArray(fk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, fk.vbo); gl.bufferData(gl.ARRAY_BUFFER, fk.d.byteLength, gl.DYNAMIC_DRAW); neun();
    const ix = new Uint16Array(FEDERN * 36);
    for (let i = 0, k = 0; i < FEDERN; i += 1) for (let s = 0; s < 3; s += 1) for (let q = 0; q < 2; q += 1) { const a = i * 12 + s * 3 + q; ix.set([a, a + 1, a + 4, a, a + 4, a + 3], k); k += 6; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    const L = leibNetz();
    fk.leib = { vao: gl.createVertexArray(), n: L.ix.length }; gl.bindVertexArray(fk.leib.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, L.v, gl.STATIC_DRAW); neun();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, L.ix, gl.STATIC_DRAW);
    // Die Lichter.
    stapel.vao = gl.createVertexArray(); stapel.vbo = gl.createBuffer(); gl.bindVertexArray(stapel.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo); gl.bufferData(gl.ARRAY_BUFFER, stapel.b.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ST, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, ST, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ST, 20);
    const l = new Uint16Array(ST_MAX * 6);
    for (let i = 0; i < ST_MAX; i += 1) l.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    // Der Schatten: ein Netz aus 6 × 6 Feldern, das sich auf den Boden legt.
    schatten.vao = gl.createVertexArray(); schatten.vbo = gl.createBuffer(); gl.bindVertexArray(schatten.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, schatten.vbo); gl.bufferData(gl.ARRAY_BUFFER, schatten.d.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    const m = [];
    for (let j = 0; j < SCH; j += 1) for (let i = 0; i < SCH; i += 1) { const a = j * (SCH + 1) + i; m.push(a, a + 1, a + SCH + 2, a, a + SCH + 2, a + SCH + 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m), gl.STATIC_DRAW);
    bild.leer = gl.createVertexArray(); gl.bindVertexArray(null);
    bild.ok = true;
  }
  const SCH = 6, schatten = { d: new Float32Array((SCH + 1) * (SCH + 1) * 5), vao: null, vbo: null, z: 0, u: 0, h: 0, not: 0 };
  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "wfk-canvas"; canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas"); hud.className = "wfk-hud"; hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); bild.ok = false; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => {
      bild.prog = {}; bild.netz = {}; bild.stuecke.clear(); bild.frei.length = 0; bild.bau = null;
      try { grafikBauen(); talLeeren(); talBauen(99); } catch (fehler) { console.warn(fehler); }
    });
  }

  // Die Stücke des Tals: voraus gebaut, je Bild nur ein paar Schritte; was
  // hinter ihm liegt, gibt seinen Platz weiter.
  bild.frei = [];
  function talLeeren() { for (const B of bild.stuecke.values()) bild.frei.push(B); bild.stuecke.clear(); bild.bau = null; }
  function stueckFertig(b) {
    const B = bild.frei.pop() || { land: null, nass: null };
    B.land = hoch(LAND, B.land); B.nass = hoch(NASS, B.nass);
    B.x0 = b.x0; B.y0 = b.y0; B.z0 = b.z0; B.nr = b.nr;
    bild.stuecke.set(b.nr, B); bild.bau = null;
  }
  const HINTEN = -1, VORN = 12;
  function talBauen(ms) {
    if (!bild.ok) return;
    const W = state.S.W, n0 = Math.floor((state.S.z - 20) / K.STUECK), t0 = performance.now();
    for (const [nr, B] of bild.stuecke) if (nr < n0 + HINTEN) { bild.frei.push(B); bild.stuecke.delete(nr); }
    do {
      if (!bild.bau) {
        for (let nr = n0 + HINTEN; nr <= n0 + VORN; nr += 1) if (!bild.stuecke.has(nr)) { kern.weltBis(W, (nr + 1) * K.STUECK + 320); bild.bau = stueckNeu(W, nr); break; }
        if (!bild.bau) return;
      }
      const b = bild.bau;
      if (b.l.length) b.l.shift()(); else stueckFertig(b);
    } while (performance.now() - t0 < ms);
  }

  // ---------------------------------------------------------------------------
  // Teilchen
  // ---------------------------------------------------------------------------
  const TEILE = 320, teile = Array.from({ length: TEILE }, () => ({ da: false, nr: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, d: 1, g: 1, w: 0, vw: 0, r: 1, gr: 1, b: 1, a: 1, add: 0, fall: 0, luft: 0, wachs: 0 }));
  let teilNr = 0;
  const zuf = (a) => (Math.random() * 2 - 1) * a;
  function teil(nr, x, y, z, vx, vy, vz, dauer, gross, farbe, o = null) {
    const t = teile[teilNr];
    teilNr = (teilNr + 1) % TEILE;
    t.da = true; t.nr = nr; t.x = x; t.y = y; t.z = z; t.vx = vx; t.vy = vy; t.vz = vz; t.l = dauer; t.d = dauer; t.g = gross; t.w = o?.gerade ? 0 : Math.random() * 6.3; t.vw = o?.gerade ? 0 : o?.dreh ?? zuf(5);
    t.r = farbe[0]; t.gr = farbe[1]; t.b = farbe[2]; t.a = o?.a ?? 1; t.add = o?.add || 0; t.fall = o?.fall || 0; t.luft = o?.luft || 0; t.wachs = o?.wachs || 0;
  }
  function teileTakt(dt) {
    for (let i = 0; i < TEILE; i += 1) {
      const t = teile[i];
      if (!t.da) continue;
      t.l -= dt;
      if (t.l <= 0) { t.da = false; continue; }
      const b = Math.exp(-t.luft * dt);
      t.vx *= b; t.vy = t.vy * b - t.fall * dt; t.vz *= b;
      t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.w += t.vw * dt; t.g += t.wachs * dt;
    }
  }
  const WEISS = [1, 1, 1], GOLD = [1, 0.82, 0.36], ROT = [1, 0.2, 0.3], EIS = [0.86, 0.95, 1];
  const xBei = (u, z) => kern.mitte(state.S.W, z) + u;
  function federwolke(x, y, z, v, art) {
    const F2 = { t: [WEISS, [0.82, 0.88, 1], [0.66, 0.74, 0.9]], s: [[1, 0.72, 0.45], [0.78, 0.42, 0.22], [1, 0.92, 0.78]], e: [[0.9, 0.82, 0.7], [0.4, 0.75, 0.55], WEISS] }[art] || [WEISS, WEISS, WEISS];
    for (let i = 0; i < 30; i += 1) teil(i % 4 ? F.feder : F.feder2, x + zuf(1), y + zuf(1), z + zuf(1), zuf(17), 4 + zuf(15), v * 0.42 + zuf(18), 1.1 + Math.random() * 1.1, 0.55 + Math.random() * 0.75, F2[i % 3], { luft: 2.4, fall: 5, dreh: zuf(9) });
    for (let i = 0; i < 6; i += 1) teil(F.wolke + (i % 2) * 2, x + zuf(1), y + zuf(1), z, zuf(8), 2 + zuf(7), v * 0.4 + zuf(8), 0.7, 2.2, F2[0], { a: 0.5, luft: 2, wachs: 7, dreh: zuf(1) });
    teil(F.glanz, x, y, z, 0, 0, v * 0.95, 0.15, 3.6, [1, 0.92, 0.7], { add: 1, a: 0.5, wachs: 10 });
    teil(F.welle, x, y, z, 0, 0, v * 0.92, 0.34, 2, GOLD, { add: 0.7, a: 0.7, wachs: 26, dreh: 0 });
  }
  function gischt(x, y, z, v, n, wasser) {
    for (let i = 0; i < n; i += 1) {
      const s = i % 2 ? 1 : -1;
      if (wasser) teil(F.tropfen, x + s * (0.4 + Math.random()), y + 0.2, z + zuf(3), s * (3 + Math.random() * 9), 5 + Math.random() * 11, v * 0.35 + zuf(6), 0.5 + Math.random() * 0.5, 0.16 + Math.random() * 0.34, [0.92, 0.98, 1], { fall: 26, a: 0.95 });
      else teil(i % 3 ? F.halm : F.blatt, x + s * (0.4 + Math.random() * 1.6), y + 0.3, z + zuf(3), s * (2 + Math.random() * 5), 3 + Math.random() * 7, v * 0.3 + zuf(6), 0.6 + Math.random() * 0.5, 0.2 + Math.random() * 0.25, jahrBei(z).wiese[i % 3], { fall: 12, luft: 1 });
    }
    teil(F.wolke, x, y + 0.8, z, 0, 2.5, v * 0.3, 0.7, 1.8, wasser ? [0.95, 0.99, 1] : jahrBei(z).ufer, { a: wasser ? 0.5 : 0.22, wachs: 7, luft: 1.4, dreh: zuf(1) });
  }

  // ---------------------------------------------------------------------------
  // Die Kamera: hinter und über dem Falken, im Sturz mit dem Blick nach unten
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0, frei: 0 };
  const kam = { x: 0, y: 0, z: 0, nick: -0.36, gier: 0, roll: 0, abst: 9, hoch2: 3, weit: 1, fov: 1.2, u: 0, seit: 0, rechts: [1, 0, 0], hoch: [0, 1, 0], vor: [0, 0, 1], tan: [1, 1], pv: new Float32Array(16) };
  const GROSS = 0.95;              // so gross ist der Falke gezeichnet
  function kameraTakt(dt, sofort = false) {
    const S = state.S, o = state.ort, W = S.W, w = (z) => (sofort ? 1 : 1 - Math.exp(-dt / z));
    const steht = state.phase === "bereit";
    const talab = (kern.mitte(W, o.z + 45) - kern.mitte(W, o.z - 5)) / 50;
    const gz = steht ? -0.2 : state.endet ? -0.5 : -0.35 + (o.g < 0 ? 0.52 * o.g : 0.2 * o.g);
    kam.nick += (gz - kam.nick) * w(S.halt ? 0.2 : 0.3);
    const gier = Math.atan(talab) + (steht ? 0.3 * Math.sin(state.zeit * 0.21) + 0.1 : clamp(S.vu / (S.v + 12), -0.6, 0.6) * 0.42);
    kam.gier += (gier - kam.gier) * w(steht ? 0.6 : 0.24);
    const schnell = ruhig() ? 0 : weich(44, 104, S.v) * (steht || state.endet ? 0 : 1);
    kam.weit += (1 + 0.24 * schnell - kam.weit) * w(0.25);
    kam.abst += ((steht ? 8.2 : 9.2 - 2.4 * schnell + (state.endet ? 4 : 0)) - kam.abst) * w(0.3);
    kam.hoch2 += ((steht ? 1.7 : 2.55 - 0.35 * schnell) - kam.hoch2) * w(0.3);
    kam.roll += ((ruhig() ? 0 : -state.roll * 0.2) - kam.roll) * w(0.2);
    kameraStellen(o);
  }
  function kameraStellen(o) {
    const seit = view.cssW / Math.max(1, view.cssH);
    let fov = lerp(1.26, 1.06, clamp((seit - 0.5) / 1.1, 0, 1)) * kam.weit;
    fov = Math.min(fov, 1.75);
    kam.tan[1] = Math.tan(fov / 2); kam.tan[0] = kam.tan[1] * seit;
    const rt = ruhig() ? 0 : state.stoss * state.stoss, zt = ruhig() || state.phase === "bereit" ? 0 : weich(84, 112, state.S.v) * (state.S.halt ? 1 : 0.3) * 0.0035;
    const ni = kam.nick + rt * 0.035 * Math.sin(state.zeit * 73) + zt * Math.sin(state.zeit * 91), gi = kam.gier + rt * 0.03 * Math.sin(state.zeit * 61 + 1) + zt * Math.sin(state.zeit * 77);
    const cn = Math.cos(ni), sn = Math.sin(ni), cg = Math.cos(gi), sg = Math.sin(gi), V = kam.vor, R = kam.rechts, H = kam.hoch;
    V[0] = sg * cn; V[1] = sn; V[2] = cg * cn;
    const cr = Math.cos(kam.roll), sr = Math.sin(kam.roll), r0 = cg, r2 = -sg, h0 = -sg * sn, h1 = cn, h2 = -cg * sn;
    R[0] = r0 * cr + h0 * sr; R[1] = h1 * sr; R[2] = r2 * cr + h2 * sr;
    H[0] = h0 * cr - r0 * sr; H[1] = h1 * cr; H[2] = h2 * cr - r2 * sr;
    kam.x = o.x - V[0] * kam.abst + H[0] * kam.hoch2; kam.y = o.y - V[1] * kam.abst + H[1] * kam.hoch2; kam.z = o.z - V[2] * kam.abst + H[2] * kam.hoch2;
    // Nie im Boden und nicht im Hang.
    const b = kern.boden(state.S.W, kam.x - kern.mitte(state.S.W, kam.z), kam.z) + 1.4;
    if (kam.y < b) kam.y = b;
    const n = 0.8, f = 2600, m = kam.pv, a = 1 / kam.tan[0], c = 1 / kam.tan[1], q = (f + n) / (f - n), w = (-2 * f * n) / (f - n);
    for (let i = 0; i < 3; i += 1) { m[i * 4] = R[i] * a; m[i * 4 + 1] = H[i] * c; m[i * 4 + 2] = V[i] * q; m[i * 4 + 3] = V[i]; }
    m[12] = 0; m[13] = 0; m[14] = w; m[15] = 0;
  }
  // Wo ein Punkt (zur Kamera gerechnet) im Bild steht, in CSS-Pixeln.
  const punkt = { x: 0, y: 0, w: 0 };
  function imBild(x, y, z) {
    const V = kam.vor, R = kam.rechts, H = kam.hoch, w = x * V[0] + y * V[1] + z * V[2];
    punkt.w = w;
    const q = Math.max(0.01, w);
    punkt.x = (0.5 + (0.5 * (x * R[0] + y * R[1] + z * R[2])) / (q * kam.tan[0])) * view.cssW;
    punkt.y = (0.5 - (0.5 * (x * H[0] + y * H[1] + z * H[2])) / (q * kam.tan[1])) * view.cssH;
    return punkt;
  }
  // Ein Punkt der Scheibe: px, py von −1 bis 1, in der Tiefe d.
  const scheibe = [0, 0, 0];
  function aufScheibe(px, py, d) { for (let i = 0; i < 3; i += 1) scheibe[i] = (kam.vor[i] + kam.rechts[i] * px * kam.tan[0] + kam.hoch[i] * py * kam.tan[1]) * d; return scheibe; }

  // ---------------------------------------------------------------------------
  // Zeichnen: ein Bild der Welt
  // ---------------------------------------------------------------------------
  const mod = new Float32Array(16), modF = new Float32Array(16);
  let prog = null;
  function nimm(p) { if (prog !== p) { gl.useProgram(p.p); prog = p; } return p.u; }
  // Ein Ding: Ort zur Kamera, gieren, nicken, rollen, Grösse.
  function lage(m, x, y, z, gier, nick, roll, sx, sy = sx, sz = sx) {
    const cg = Math.cos(gier), sg = Math.sin(gier), cn = Math.cos(nick), sn = Math.sin(nick), cr = Math.cos(roll), sr = Math.sin(roll);
    const r0 = cg, r2 = -sg, h0 = -sg * sn, h1 = cn, h2 = -cg * sn;
    m[0] = (r0 * cr - h0 * sr) * sx; m[1] = -h1 * sr * sx; m[2] = (r2 * cr - h2 * sr) * sx; m[3] = 0;
    m[4] = (h0 * cr + r0 * sr) * sy; m[5] = h1 * cr * sy; m[6] = (h2 * cr + r2 * sr) * sy; m[7] = 0;
    m[8] = sg * cn * sz; m[9] = sn * sz; m[10] = cg * cn * sz; m[11] = 0;
    m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
    return m;
  }
  const wechsel = { himmel: [0, 0, 0], l: [0, 0, 0] };
  function lichtSetzen(u) {
    const L = licht;
    gl.uniform3fv(u.uSonne, L.sonne); gl.uniform3fv(u.uLicht, L.l); gl.uniform3fv(u.uHimmel, wechsel.himmel); gl.uniform3fv(u.uErde, L.e); gl.uniform3fv(u.uNebel, L.neb); gl.uniform3fv(u.uGlut, L.glut);
    gl.uniform4f(u.uDunst, L.dicht, L.tal, kern.grund(state.ort.z + 40) - kam.y, state.zeit % 4096);
    if (u.uKam) gl.uniform3f(u.uKam, kam.x, 0, kam.z);
  }
  const meer = { oben: 0, unten: 0 };
  function meerSetzen(u) {
    gl.uniform4f(u.uMeer, meer.oben, meer.unten, state.meerAn, state.zeit % 4096);
    gl.uniform3fv(u.uMeerHell, licht.wolke); gl.uniform3fv(u.uMeerDunkel, licht.wolkeD);
    gl.uniform3f(u.uKamN, kam.x, 0, kam.z);
    gl.uniform3fv(u.uNebelF, licht.neb); gl.uniform3fv(u.uGlutF, licht.glut);
  }
  function dinge(name, x, y, z, gier, nick, roll, gross, schlag = 0, r = 1, g2 = 1, b = 1, hell = 0, sy = gross) {
    const u = bild.prog.ding.u, B = bild.netz[name];
    gl.uniformMatrix4fv(u.uModell, false, lage(mod, x, y, z, gier, nick, roll, gross, sy, gross));
    gl.uniform1f(u.uSchlag, schlag); gl.uniform4f(u.uTon, r, g2, b, hell);
    gl.bindVertexArray(B.vao); gl.drawArrays(gl.TRIANGLES, 0, B.n);
  }

  // Das Nebelmeer liegt über dem Rand zum nächsten Tal.
  function meerStellen(dt) {
    const z = state.ort.z, n = kern.talNr(z - 700), ende = kern.kante(n), g0 = -K.STUFE_TIEF * n;
    const oben = g0 - 26, unten = oben - 34;
    const nah = weich(ende - 1250, ende - 800, z);
    const drunter = kam.y < unten + 3;
    const soll = drunter ? 0 : nah;
    state.meerAn += (soll - state.meerAn) * (drunter ? Math.min(1, dt * 1.7) : Math.min(1, dt * 3));
    if (state.drin === 0 && kam.y < oben && nah > 0.5) { state.drin = 1; ereignisNebel(); }
    if (z > ende + 690) state.drin = 0;
    meer.oben = oben - kam.y; meer.unten = unten - kam.y;
    // Unter der Decke ist es für einen Augenblick noch weiss.
    if (drunter && meer.unten > 0) { meer.unten = -0.01; }
  }

  function schattenLegen() {
    const S = state.S, o = state.ort, W = S.W;
    // Der Schatten fällt schräg voraus, dorthin, wo ein Sturz ihn trüge.
    let h = o.y - S.boden, z = o.z;
    for (let i = 0; i < 4; i += 1) { z = o.z + clamp(h, 0, 260) * 0.72; h = h * 0.4 + (o.y - kern.boden(W, o.u, z)) * 0.6; }
    h = Math.max(0, h);
    state.not += ((state.phase === "bereit" || state.endet ? 0 : kern.not(S)) - state.not) * 0.4;
    const gross = 2.1 + h * 0.062, D = schatten.d, c = Math.cos(state.gier), s = Math.sin(state.gier);
    schatten.z = z; schatten.h = h; schatten.u = o.u;
    let k = 0;
    for (let j = 0; j <= SCH; j += 1) for (let i = 0; i <= SCH; i += 1) {
      const a = ((i / SCH) * 2 - 1) * gross, b = ((j / SCH) * 2 - 1) * gross, u = o.u + a * c + b * s, zz = z - a * s + b * c;
      D[k] = xBei(u, zz) - kam.x; D[k + 1] = kern.boden(W, u, zz) + 0.35 - kam.y; D[k + 2] = zz - kam.z;
      D[k + 3] = ((F.schatten % 8) + 0.02 + 0.96 * (i / SCH)) / 8; D[k + 4] = (Math.floor(F.schatten / 8) + 0.98 - 0.96 * (j / SCH)) / 8;
      k += 5;
    }
  }

  function weltSammeln(dt) {
    const S = state.S, W = S.W, o = state.ort, t = S.t;
    stapel.n = 0;
    // Wolken an den Hängen, von hinten nach vorn.
    const c0 = Math.floor(o.z / 150);
    const lw = licht.wolke, tag = 1 - 0.55 * licht.nacht;
    for (let i = 9; i >= -1; i -= 1) {
      const n = c0 + i, r = kern.streu(n, 3, W.s3), s = kern.streu(n, 4, W.s3) < 0.5 ? -1 : 1, z = (n + 0.5) * 150;
      const u = s * (kern.breite(z) * 0.8 + 20 + 120 * r), y = kern.grund(z) + 105 + 95 * kern.streu(n, 5, W.s3), gr = 34 + 34 * kern.streu(n, 6, W.s3);
      const x = xBei(u, z) - kam.x + Math.sin(state.zeit * 0.05 + n) * 8, zz = z - kam.z, d = Math.hypot(x, y - kam.y, zz);
      const a = 0.62 * tag * weich(26, 90, d) * weich(1350, 700, d);
      blatt(n % 2 ? F.wolke : F.wolke2, x, y - kam.y, zz, gr, gr * 0.62, 0, lerp(lw[0], licht.neb[0], 0.25), lerp(lw[1], licht.neb[1], 0.25), lerp(lw[2], licht.neb[2], 0.25), a, 0, 2, 2);
    }
    // Aufwind: eine Säule aus Licht, darin kreisen Blätter.
    for (const a of W.aufwind) {
      const z = a.z - kam.z;
      if (z > 620 || z < -40) continue;
      const x = xBei(a.u, a.z) - kam.x, g0 = kern.grund(a.z), y = g0 - kam.y, d = Math.hypot(x, z), an = weich(620, 480, d) * weich(-40, 10, z);
      const L = [kam.vor[2], 0, -kam.vor[0]], ll = Math.hypot(L[0], L[2]) || 1, puls = 0.86 + 0.14 * Math.sin(state.zeit * 2.2);
      for (let k = 0; k < 3; k += 1) { const w = a.ru * (1.25 - k * 0.36); blattAchsen(F.saeule, x, y + 84, z, (L[0] / ll) * w, 0, (L[2] / ll) * w, 0, 92, 0, 1, 0.78 - k * 0.04, 0.34 + k * 0.1, (0.2 + k * 0.05) * an * puls, 0.85, 1, 2); }
      blatt(F.glanz, x, y + 3, z, a.ru * 1.7, 5, 0, 1, 0.8, 0.4, 0.35 * an, 1);
      for (let k = 0; k < 18; k += 1) {
        const q = (k * 0.618 + state.zeit * 0.11) % 1, w = state.zeit * 1.9 + k * 2.4, r2 = a.ru * (0.45 + 0.5 * ((k * 0.37) % 1)), fa = JAHR[1].baum[k % 2];
        blatt(F.blatt, x + Math.cos(w) * r2, y + 4 + q * 150, z + Math.sin(w) * r2, 1.05, 0.7, w * 1.7 + k, lerp(fa[0], 1, 0.35), lerp(fa[1], 0.85, 0.35), fa[2], 0.95 * an * Math.sin(q * PI));
      }
    }
    // Das Tor im Felsbogen.
    for (const b of W.bogen) { const z = b.z - kam.z; if (z < 4 || z > 520 || b.durch) continue; const p = 0.5 + 0.5 * Math.sin(state.zeit * 4); blatt(F.glanz, xBei(b.u, b.z) - kam.x, kern.grund(b.z) + b.h * 0.45 - kam.y, z + 6, b.w * 1.1, b.h * 0.75, 0, 1, 0.84, 0.5, (0.2 + 0.1 * p) * weich(520, 380, z), 1); }
    // Seile mit roten Kugeln.
    for (const c of W.seile) {
      const z = c.z - kam.z;
      if (z < -4 || z > 620) continue;
      const B = c.L - 30, an = weich(620, 520, z), nacht2 = licht.nacht;
      let px = 0, py = 0;
      for (let k = 0; k <= 30; k += 1) {
        const u = -B + (2 * B * k) / 30, x = xBei(u, c.z) - kam.x, y = kern.seilHoehe(c, u) - kam.y;
        if (k) strich(F.strich, px, py, z, x, y, z, Math.max(0.42, Math.hypot(x, z) * 0.0032), 0.12 + 0.3 * nacht2, 0.13 + 0.3 * nacht2, 0.2 + 0.35 * nacht2, an);
        px = x; py = y;
      }
      for (let k = 1; k < 15; k += 1) { const u = -B + (2 * B * k) / 15, x = xBei(u, c.z) - kam.x, y = kern.seilHoehe(c, u) - kam.y, r = Math.max(1.5, Math.hypot(x, y, z) * 0.0115); blatt(F.kugel, x, y, z, r, r, 0, 1, 1, 1, an); if (nacht2 > 0.3) blatt(F.glanz, x, y, z, r * 2.6, r * 2.6, 0, 1, 0.2, 0.15, 0.6 * an * nacht2 * (0.6 + 0.4 * Math.sin(state.zeit * 5 + k)), 1); }
    }
    // Die Marken um die Beute: weiss – zu langsam; golden – jetzt schlägt er sie.
    const schnell = S.v >= K.V_SCHLAG && S.halt;
    for (let i = W.beute.length - 1; i >= S.bAb; i -= 1) {
      const b = W.beute[i];
      if (b.weg || b.z0 > S.z + 330 || b.z < S.z - 4 || state.phase === "bereit" && b.z > S.z + 200) continue;
      const x = xBei(b.u, b.z) - kam.x, y = b.y - kam.y, z = b.z - kam.z, d = Math.hypot(x, y, z), an = weich(330, 250, d) * (0.95 - 0.25 * (state.phase === "bereit" ? 1 : 0));
      const da = S.ziel === b, r = Math.max(2.5, d * 0.03) * (da ? 0.92 + 0.08 * Math.sin(state.zeit * 26) : 1 + 0.06 * Math.sin(state.zeit * 3 + i)), C = da && schnell ? GOLD : da ? [1, 0.93, 0.7] : EIS;
      blatt(F.glanz, x, y, z, r * 1.7, r * 1.7, 0, C[0], C[1], C[2], (da ? 0.5 : 0.28) * an, 1);
      blatt(F.marke, x, y, z, r, r, state.zeit * (da ? 3 : 0.8), C[0], C[1], C[2], an, 0.25);
      if (da) blatt(F.ziel, x, y, z, r * lerp(1.9, 1.25, clamp(1 - d / 110, 0, 1)), r * lerp(1.9, 1.25, clamp(1 - d / 110, 0, 1)), -state.zeit * 1.5, C[0], C[1], C[2], an, 0.25);
    }
    // Der Adler trägt Rot.
    for (const a of W.adler) if (a.da) { blatt(F.glanz, a.x, a.yy, a.zz, 9, 9, 0, 1, 0.12, 0.2, 0.5, 1); blatt(F.marke, a.x, a.yy, a.zz, 6.2, 6.2, -state.zeit * 6, ROT[0], ROT[1], ROT[2], 1, 0.2); blatt(F.ziel, a.x, a.yy, a.zz, 7.4, 7.4, 0.78, ROT[0], ROT[1], ROT[2], 1, 0.2); }
    // Spuren an den Flügelspitzen: weiss vom Tempo, golden in der Serie.
    spurZeichnen();
    // Teilchen.
    for (let i = 0; i < TEILE; i += 1) { const p = teile[i]; if (p.da) { const vorn = Math.hypot(p.x - kam.x, p.y - kam.y, p.z - kam.z), q = p.l / p.d; const w = p.nr === F.wolke || p.nr === F.wolke2 ? 2 : 1; blatt(p.nr, p.x - kam.x, p.y - kam.y, p.z - kam.z, p.g, p.g, p.w, p.r, p.gr, p.b, p.a * (q < 0.4 ? q / 0.4 : 1) * weich(2.5, 8, vorn - p.g * 0.5), p.add, w, w); } }
    windZeichnen(dt);
    stapel.tief = stapel.n;
    // Zahlen, über allem.
    for (const z of state.schriften) { const q = 1 - z.l / z.d, k = q < 0.12 ? 0.5 + (q / 0.12) * 0.75 : 1.25 - 0.25 * Math.min(1, (q - 0.12) / 0.12); const x = z.x - kam.x, y = z.y + q * 5 - kam.y, zz = z.z - kam.z, d = Math.max(8, Math.hypot(x, y, zz)); schrift(z.text, x, y, zz, z.g * d * 0.028 * k, z.f[0], z.f[1], z.f[2], Math.min(1, z.l / (z.d * 0.35))); }
    if (state.phase === "spiel" || state.phase === "zuschauen") {
      const kmh = Math.round((S.v * K.KMH) / 5) * 5, hoch = view.cssH > view.cssW, p = aufScheibe(0, hoch ? -0.86 : -0.84, 10), gr = kam.tan[1] * (hoch ? 0.95 : 1.15), k = weich(K.V_SCHLAG - 2, K.V_SCHLAG + 2, S.v), h = weich(60, 100, S.v);
      if (!state.endet) schrift(`${kmh} km/h`, p[0], p[1], p[2], gr * (1 + 0.25 * h), lerp(1, 1, k), lerp(1, lerp(0.86, 0.62, h), k), lerp(1, lerp(0.42, 0.2, h), k), 0.62 + 0.36 * k);
    }
  }
  // Der Wind: Striche, die an ihm vorbeischiessen.
  const winde = Array.from({ length: 34 }, (_, i) => ({ a: i * 2.4, r: 3 + (i % 9) * 1.3, z: (i / 34) * 60 }));
  function windZeichnen(dt) {
    const S = state.S, k = weich(48, 100, S.v);
    if (k < 0.02 || state.phase === "bereit" || ruhig()) return;
    const o = state.ort, cg = Math.cos(o.g), sg = Math.sin(o.g), gz = state.gier, dx = Math.sin(gz) * cg, dz = Math.cos(gz) * cg, dy = sg;
    const ox = o.x - kam.x, oy = o.y - kam.y, oz = o.z - kam.z, l = 2.5 + S.v * 0.07;
    for (const w of winde) {
      w.z -= S.v * dt * 1.15;
      if (w.z < -14) { w.z += 74; w.a = Math.random() * 6.3; w.r = 2.6 + Math.random() * 11; }
      // Quer zur Flugrichtung.
      const ca = Math.cos(w.a) * w.r, sa = Math.sin(w.a) * w.r, qx = Math.cos(gz), qz = -Math.sin(gz), hx = -Math.sin(gz) * sg, hy = cg, hz = -Math.cos(gz) * sg;
      const x = ox + qx * ca + hx * sa + dx * w.z, y = oy + hy * sa + dy * w.z, z = oz + qz * ca + hz * sa + dz * w.z;
      strich(F.strich, x - dx * l, y - dy * l, z - dz * l, x + dx * l, y + dy * l, z + dz * l, 0.05 + 0.02 * k, 1, 1, 1, 0.5 * k * weich(60, 30, w.z) * weich(-14, -6, w.z), 0.5);
    }
  }
  const SPUR = 22, spur = { n: 0, i: 0, d: new Float64Array(SPUR * 6), t: 0 };
  function spurTakt(dt) {
    spur.t += dt;
    if (spur.t < 0.02) return;
    spur.t = 0;
    spur.i = (spur.i + 1) % SPUR; spur.n = Math.min(SPUR, spur.n + 1);
    for (let s = 0; s < 2; s += 1) { const p = fk.spitzen[s], m = modF, q = spur.i * 6 + s * 3; spur.d[q] = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] + kam.x; spur.d[q + 1] = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] + kam.y; spur.d[q + 2] = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] + kam.z; }
  }
  function spurZeichnen() {
    const S = state.S, serie = S.serie, k = Math.max(weich(56, 86, S.v) * 0.55, serie >= 2 ? 0.45 + 0.1 * Math.min(5, serie) : 0);
    if (k < 0.03 || state.phase === "bereit" || state.endet) return;
    const C = serie >= 2 ? GOLD : WEISS, breit = (0.05 + (serie >= 2 ? 0.018 * Math.min(6, serie) : 0)) * (S.doppelt ? 1.7 : 1);
    for (let s = 0; s < 2; s += 1) for (let i = 0; i < spur.n - 1; i += 1) {
      const a = ((spur.i - i + SPUR) % SPUR) * 6 + s * 3, b = ((spur.i - i - 1 + SPUR * 2) % SPUR) * 6 + s * 3, q = 1 - i / SPUR;
      strich(F.glanz, spur.d[a] - kam.x, spur.d[a + 1] - kam.y, spur.d[a + 2] - kam.z, spur.d[b] - kam.x, spur.d[b + 1] - kam.y, spur.d[b + 2] - kam.z, breit * (0.6 + q) * 2.4, C[0], C[1], C[2], k * q, 0.6);
    }
  }

  function maleWelt(dt) {
    const P = bild.prog, S = state.S, W = S.W, o = state.ort;
    lichtBei(o.z);
    for (let i = 0; i < 3; i += 1) wechsel.himmel[i] = licht.h[i] + state.blitz * 0.9;
    meerStellen(dt);
    falkeLage();
    schattenLegen();
    adlerStellen();
    weltSammeln(dt);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    prog = null;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.rausch);
    // Zuerst der Falke: Was er verdeckt, muss niemand malen.
    if (!state.danach || state.danach.zeigen) maleFalke(P.falke, 0);
    // Dinge.
    let u = nimm(P.ding);
    gl.uniformMatrix4fv(u.uPV, false, kam.pv); lichtSetzen(u); meerSetzen(u); gl.uniform1f(u.uNacht, licht.nacht);
    maleDinge();
    // Das Land, von vorn nach hinten.
    u = nimm(P.land);
    gl.uniformMatrix4fv(u.uPV, false, kam.pv); lichtSetzen(u); meerSetzen(u); gl.uniform1f(u.uNacht, licht.nacht);
    const n0 = Math.floor(kam.z / K.STUECK), hinten = kam.vor[1] < -0.55 ? -1 : 0;
    for (let nr = n0 + hinten; nr <= n0 + VORN + 1; nr += 1) { const B = bild.stuecke.get(nr); if (!B) continue; gl.uniform3f(u.uVersatz, B.x0 - kam.x, B.y0 - kam.y, B.z0 - kam.z); gl.bindVertexArray(B.land.vao); gl.drawArrays(gl.TRIANGLES, 0, B.land.n); }
    u = nimm(P.wasser);
    gl.uniformMatrix4fv(u.uPV, false, kam.pv); lichtSetzen(u); meerSetzen(u);
    gl.uniform3fv(u.uSonneF, licht.sonne); gl.uniform3fv(u.uLichtF, licht.l); gl.uniform3fv(u.uZenit, licht.zen); gl.uniform3fv(u.uHorizont, licht.hor); gl.uniform3fv(u.uWasser, licht.was); gl.uniform3fv(u.uHangF, licht.hang);
    for (let nr = n0 + hinten; nr <= n0 + 8; nr += 1) { const B = bild.stuecke.get(nr); if (!B || !B.nass.n) continue; gl.uniform3f(u.uVersatz, B.x0 - kam.x, B.y0 - kam.y, B.z0 - kam.z); gl.bindVertexArray(B.nass.vao); gl.drawArrays(gl.TRIANGLES, 0, B.nass.n); }
    // Der Himmel füllt, was frei blieb.
    u = nimm(P.himmel);
    gl.uniform3fv(u.uRechts, kam.rechts); gl.uniform3fv(u.uHoch, kam.hoch); gl.uniform3fv(u.uVor, kam.vor); gl.uniform2fv(u.uTan, kam.tan);
    gl.uniform3fv(u.uZenit, licht.zen); gl.uniform3fv(u.uHorizont, licht.hor); gl.uniform3fv(u.uWolkeHell, licht.wolke); gl.uniform3fv(u.uWolkeDunkel, licht.wolkeD); gl.uniform3fv(u.uSonneF, licht.sonne); gl.uniform3fv(u.uLichtF, licht.l); gl.uniform3fv(u.uHangF, licht.hang);
    gl.uniform1f(u.uNacht, licht.nacht); gl.uniform1f(u.uMond, licht.mond); gl.uniform1f(u.uZeitF, state.zeit % 4096);
    meerSetzen(u);
    gl.bindVertexArray(bild.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Der Schatten auf dem Boden.
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (!state.endet && schatten.h < 330) {
      u = nimm(P.schatten);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3, -6);
      gl.bindTexture(gl.TEXTURE_2D, bild.atlas);
      gl.uniformMatrix4fv(u.uPV, false, kam.pv);
      const n = clamp(state.not, 0, 1), a = lerp(0.34, 0.62, weich(120, 10, schatten.h)) * (1 - 0.3 * licht.nacht) * (1 - state.meerAn), puls = n > 0.75 ? 0.75 + 0.25 * Math.sin(state.zeit * 34) : 1;
      gl.uniform4f(u.uFarbe, 0.55 * n * a, 0.02 * a, 0.1 * a, a);
      const r = weich(0.12, 0.8, n) * puls;
      gl.uniform4f(u.uRing, 1 * r, lerp(0.75, 0.16, n) * r, 0.18 * r, 0.5 * r);
      gl.bindVertexArray(schatten.vao); gl.bindBuffer(gl.ARRAY_BUFFER, schatten.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, schatten.d);
      gl.drawElements(gl.TRIANGLES, SCH * SCH * 6, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // Lichter, Wolken, Federn, Zahlen.
    if (stapel.n) {
      u = nimm(P.sprite);
      gl.bindTexture(gl.TEXTURE_2D, bild.atlas);
      gl.uniformMatrix4fv(u.uPV, false, kam.pv);
      gl.bindVertexArray(stapel.vao); gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, stapel.c, 0, stapel.n * 4 * ST);
      if (stapel.tief) gl.drawElements(gl.TRIANGLES, stapel.tief * 6, gl.UNSIGNED_SHORT, 0);
      if (stapel.n > stapel.tief) { gl.disable(gl.DEPTH_TEST); gl.drawElements(gl.TRIANGLES, (stapel.n - stapel.tief) * 6, gl.UNSIGNED_SHORT, stapel.tief * 12); gl.enable(gl.DEPTH_TEST); }
    }
    // Die anderen Läufe: Falken aus Licht.
    if (state.geister.length) maleGeister(P.falke);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  function falkeLage() {
    const o = state.ort, D = state.danach, zi = state.phase === "bereit" ? 0 : weich(80, 108, state.S.v) * (ruhig() ? 0 : 0.03);
    const n = o.g + state.nick + zi * Math.sin(state.zeit * 83), r = state.roll + zi * Math.sin(state.zeit * 97 + 1);
    if (D) lage(modF, D.x - kam.x, D.y - kam.y, D.z - kam.z, state.gier + D.w * 0.4, D.w, D.w * 0.7, GROSS);
    else lage(modF, o.x - kam.x, o.y - kam.y, o.z - kam.z, state.gier, n, r, GROSS);
    pose.f = state.f; pose.last = state.last; pose.schlag = Math.sin(state.flatter) * state.flatterAmp + (state.phase === "bereit" ? 0.05 * Math.sin(state.zeit * 1.3) : 0);
    pose.schwanz = state.schwanz; pose.dreh = clamp(-state.roll * 1.1, -1, 1);
    falkeStellen(pose);
  }
  const GEFIEDER = { rand: [0, 0, 0] };
  function maleFalke(P, geist, C = GOLD) {
    const u = nimm(P), L = licht;
    gl.bindTexture(gl.TEXTURE_2D, bild.feder);
    gl.uniformMatrix4fv(u.uPV, false, kam.pv); gl.uniformMatrix4fv(u.uModell, false, geist ? mod : modF);
    lichtSetzen(u);
    for (let i = 0; i < 3; i += 1) GEFIEDER.rand[i] = L.glut[i] * (0.8 + 0.5 * L.nacht) + 0.25;
    gl.uniform3fv(u.uRand, GEFIEDER.rand);
    gl.uniform4f(u.uGlanz, C[0], C[1], C[2], Math.min(1.2, state.S.serie * 0.22) + (state.S.doppelt ? 0.5 : 0)); gl.uniform1f(u.uGeist, geist);
    if (!geist) { gl.bindVertexArray(fk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, fk.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fk.d, 0, fk.n * FE_ZAHL); }
    gl.bindVertexArray(fk.vao); gl.drawElements(gl.TRIANGLES, (fk.n / FE_ECKEN) * 36, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(fk.leib.vao); gl.drawElements(gl.TRIANGLES, fk.leib.n, gl.UNSIGNED_SHORT, 0);
    gl.bindTexture(gl.TEXTURE_2D, bild.rausch);
  }
  function maleGeister(P) {
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const q of state.geister) { lage(mod, q.x - kam.x, q.y - kam.y, q.z - kam.z, kam.gier * 0.5, q.g || 0, 0, GROSS * 1.15); maleFalke(P, 0.55, farbeAus(q.farbe)); }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  const farbenMerker = new Map();
  function farbeAus(hex) { if (!farbenMerker.has(hex)) farbenMerker.set(hex, f3(/^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#ffffff")); return farbenMerker.get(hex); }

  // Wo der Adler gerade ist: hoch voraus, dann auf ihn zu und vorbei.
  function adlerStellen() {
    const S = state.S, o = state.ort;
    for (const a of S.W.adler) {
      a.da = false;
      if (a.t0 < 0) continue;
      const q = (S.t - a.t0) / K.ADLER_ZEIT;
      if (q > 1.9) continue;
      a.da = q < 1.05;
      const zu = q < 1 ? 1 - q : 0, r = zu * zu * 0.35 + zu * 0.65;
      a.x = o.x - kam.x + a.s * 34 * r; a.yy = o.y - kam.y + 40 * r + 1.4; a.zz = o.z - kam.z + 74 * r;
      if (q >= 1) { const w = (q - 1) * K.ADLER_ZEIT; a.fx ??= a.x + kam.x; a.fy ??= a.yy + kam.y; a.fz ??= a.zz + kam.z; a.x = a.fx - a.s * 26 * w - kam.x; a.yy = a.fy - 22 * w + 30 * w * w - kam.y; a.zz = a.fz + 30 * w - kam.z; }
      a.q = q; a.sicht = true;
    }
  }
  function maleDinge() {
    const S = state.S, W = S.W, o = state.ort, T = state.zeit;
    for (let i = S.bAb; i < W.beute.length; i += 1) {
      const b = W.beute[i];
      if (b.z0 > S.z + 520) break;
      if (b.weg === 2) continue;
      const tal = Math.atan((kern.mitte(W, b.z + 20) - kern.mitte(W, b.z)) / 20), name = b.art === "s" ? "schnepfe" : b.art === "e" ? "ente" : "taube";
      let y = b.y, u = b.u, z = b.z, r = 0;
      if (b.weg === 1) { const q = S.t - b.wegT; u += b.s * (22 * q + 10 * q * q); y += 7 * q; z += (b.vz || 10) * q * 1.3; r = -b.s * Math.min(1.1, q * 5); }
      if (b.weit) r = -clamp(b.vu / 22, -1, 1) * 0.9;
      dinge(name, xBei(u, z) - kam.x, y - kam.y, z - kam.z, tal + (b.weit ? Math.atan(b.vu / 26) : 0), 0.05, r, 1.18, Math.sin(T * (b.weg ? 34 : 17) + b.id * 1.7) * 0.75, 1, 1, 1, 0.03);
    }
    for (const a of W.adler) if (a.t0 >= 0 && a.q < 1.9 && a.sicht) dinge("adler", a.x, a.yy, a.zz, PI + (a.q < 1 ? a.s * 0.4 : 0.2) + (a.q >= 1 ? PI : 0), a.q < 1 ? -0.5 : 0.1, a.s * 0.3, 1.15, a.q < 0.7 ? 0.25 + 0.2 * Math.sin(T * 9) : -0.35, 1, 1, 1, 0.02);
    for (const b of W.ballone) {
      const z = b.z - kam.z;
      if (z > 640 || z < -40) continue;
      kern.ballonOrt(b, S.t);
      const q = S.t - b.stoss, w = q < 2 ? Math.sin(q * 13) * Math.exp(-q * 2.6) : 0;
      dinge(`ballon${b.farbe}`, xBei(b.u, b.z) - kam.x, b.y - kam.y, z, b.ph * 6 + T * 0.05, w * 0.2, w * 0.35, b.r * (1 + w * 0.08), 0, 1, 1, 1, 0, b.r * (1 - w * 0.14));
    }
    for (const c of W.seile) {
      const z = c.z - kam.z;
      if (z > 640 || z < -20) continue;
      const u = kern.gondelU(c, S.t);
      dinge("gondel", xBei(u, c.z) - kam.x, kern.seilHoehe(c, u) - kam.y, z, 0, 0, 0.04 * Math.sin(T * 1.7), 1.2);
      for (const s of [-1, 1]) { const um = s * (kern.breite(c.z) + 34), h = kern.land(W, um, c.z), k = (kern.seilHoehe(c, um) - h) / 24; if (k > 0.15) dinge("mast", xBei(um, c.z) - kam.x, h - kam.y, z, 0, 0, 0, Math.min(1, 0.5 + k * 0.5), 0, 1, 1, 1, 0, k); }
    }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  let klWind = null, klGrollen = null;
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("wanderfalke.wind", { laut: 0.3 }) || null;
    klGrollen = klang()?.kulisse?.("wanderfalke.gewitter", { laut: 0 }) || null;
  }
  function kulisseAus() { klWind?.stop(); klGrollen?.stop(); klWind = null; klGrollen = null; }
  function klangTakt() {
    if (!klWind) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    // Vom Hauch zum Brüllen; nah am Boden ein wenig höher.
    const k = clamp((S.v - 20) / 88, 0, 1);
    klWind.setze?.(laeuft ? k : 0); klWind.laut?.(laeuft ? 0.18 + 0.82 * k * (0.55 + 0.45 * k) : 0);
    const boee = S.W.boeen.some((b) => b.t0 >= 0 && !b.aus) ? 1 : 0;
    klGrollen?.laut?.(laeuft ? 0.35 * licht.nacht * weich(4100, 4300, S.z) * weich(6050, 5900, S.z) + 0.3 * boee : 0);
  }

  // ---------------------------------------------------------------------------
  // Was geschieht, sieht und hört man
  // ---------------------------------------------------------------------------
  const zahlAn = (x, y, z, text, gross, f, d = 1) => { state.schriften.push({ x, y, z, text, g: gross, f, l: d, d }); if (state.schriften.length > 6) state.schriften.shift(); };
  function ereignisse(S) {
    for (const e of S.ereignis) {
      const x = xBei(e.u, e.z), y = e.y, z = e.z;
      if (e.art === "sturz") { ton("wanderfalke.anlegen", { laut: 0.5 }, 160); state.nick -= 0.16; }
      else if (e.art === "auf") {
        const k = clamp((e.v - 35) / 70, 0, 1) * (e.g < -0.25 ? 1 : 0.4);
        ton("wanderfalke.oeffnen", { laut: 0.25 + 0.75 * k, hoehe: 1.15 - 0.3 * k }, 160);
        state.stoss = Math.max(state.stoss, 0.25 * k);
        if (k > 0.45) for (let i = 0; i < 10; i += 1) teil(F.wolke, x + zuf(2.2), y + 0.2, z + zuf(1), zuf(6), zuf(3), e.v * 0.55, 0.35, 0.7, WEISS, { a: 0.34, wachs: 5, luft: 2, dreh: zuf(1) });
      } else if (e.art === "schlag") {
        federwolke(x, y, z, e.v, e.beute);
        ton("wanderfalke.schlag", { laut: 0.7 + 0.3 * clamp((e.v - 46) / 50, 0, 1), hoehe: 1 + 0.05 * Math.min(8, e.serie - 1) }, 30);
        if (e.serie >= 3 && e.serie % 2) ton("wanderfalke.schrei", { laut: 0.42, hoehe: 1 + 0.02 * e.serie }, 900);
        zahlAn(x, y + 2, z + e.v * 0.35, `+${e.n}`, 1.5 + 0.12 * Math.min(12, e.n) + (e.doppelt ? 0.5 : 0), e.serie > 1 ? GOLD : WEISS, e.doppelt ? 1.15 : 0.95);
        state.stoss = Math.max(state.stoss, 0.5 + 0.05 * e.n); state.flatterAmp = Math.max(state.flatterAmp, 0.1);
        kids()?.vibrate?.(18 + 4 * Math.min(10, e.n));
      } else if (e.art === "ausgewichen") { ton("wanderfalke.flattern", { laut: 0.5 }, 120); for (let i = 0; i < 4; i += 1) teil(F.feder, x, y, z, zuf(5), 2 + zuf(4), 10, 0.9, 0.4, WEISS, { luft: 1.6, fall: 4 }); }
      else if (e.art === "tief") {
        gischt(xBei(S.tiefU ?? e.u, S.tiefZ ?? z), kern.boden(S.W, S.tiefU ?? e.u, S.tiefZ ?? z), S.tiefZ ?? z, S.v, e.wasser ? 34 : 24, e.wasser);
        ton(e.wasser ? "wanderfalke.wasser" : "wanderfalke.wiese", { laut: 0.6 + 0.2 * Math.min(3, e.n) }, 80);
        zahlAn(x, y + 2.5, z + S.v * 0.35, `+${e.n}`, 1.4, e.wasser ? EIS : [0.86, 1, 0.6], 0.9);
      } else if (e.art === "bogen") { ton("wanderfalke.bogen", { laut: 0.8 }, 200); zahlAn(x, y + 4, z + S.v * 0.5, `+${e.n}`, 2, GOLD, 1.1); state.stoss = Math.max(state.stoss, 0.35); }
      else if (e.art === "seil") { const k = weich(26, 4, Math.abs(e.d)); if (k > 0.03) ton("wanderfalke.seil", { laut: 0.25 + 0.7 * k }, 200); }
      else if (e.art === "aufwind") { ton("wanderfalke.auftrieb", { laut: 0.55 }, 400); }
      else if (e.art === "boee") { ton("wanderfalke.boee", { laut: 0.9 }, 400); state.boeeS = e.s; }
      else if (e.art === "kniff") { ton("wanderfalke.auftrieb", { laut: 1, hoehe: 1.3 }, 100); ton("wanderfalke.schrei", { laut: 0.8, hoehe: 1.1 }, 200); for (let i = 0; i < 40; i += 1) { const w = i * 0.7; teil(F.blatt, x + Math.cos(w) * 5, y - 6 + i * 0.5, z + Math.sin(w) * 5, Math.cos(w + 1.6) * 16, 26 + zuf(9), S.v * 0.6, 1.7, 0.7, JAHR[1].baum[i % 2], { luft: 0.8, fall: 6 }); } teil(F.welle, x, y, z, 0, 14, S.v * 0.4, 0.7, 4, GOLD, { add: 0.8, wachs: 70, dreh: 0 }); state.stoss = Math.max(state.stoss, 0.6); }
      else if (e.art === "instinkt") { ton("wanderfalke.schrei", { laut: 0.6, hoehe: 1.15 }, 300); ton("wanderfalke.oeffnen", { laut: 1, hoehe: 0.8 }, 0); state.stoss = Math.max(state.stoss, 0.5); }
      else if (e.art === "adler") { ton("wanderfalke.adler", { laut: 0.95 }, 300); }
      else if (e.art === "entwischt") { ton("wanderfalke.anlegen", { laut: 0.9, hoehe: 0.7 }, 40); zahlAn(x, y + 3, z + S.v * 0.45, `+${e.n}`, 1.8, GOLD, 1); state.stoss = Math.max(state.stoss, 0.4); }
      else if (e.art === "gepackt") { ton("wanderfalke.schlag", { laut: 1, hoehe: 0.65 }, 30); federwolke(x, y, z, S.v, "t"); state.stoss = 1; state.rollStoss = e.s * 5; kids()?.vibrate?.([30, 40, 60]); }
      else if (e.art === "ballon") { ton("wanderfalke.ballon", { laut: 0.9 }, 120); state.stoss = Math.max(state.stoss, 0.6); for (let i = 0; i < 8; i += 1) teil(F.wolke, x + zuf(2), y + zuf(1), z, zuf(9), 2 + zuf(6), zuf(6), 0.5, 1, WEISS, { a: 0.4, wachs: 5, luft: 2 }); }
      else if (e.art === "aus") tod(S, e.wo);
    }
  }
  function ereignisNebel() { ton("wanderfalke.nebel", { laut: 0.8 }, 1200); }

  // Es ist aus. Man sieht, woran: Er schlägt auf, die Federn fliegen.
  const TOD_MS = 1080;
  let stepTimer = null;
  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function tod(S, wo) {
    if (state.endet) return;
    if (state.phase === "spiel") { const o = ortVon(S); o.c = probeZahl() + AUS; gegner?.takt(state.punkte, o); }
    state.endet = state.zeit || 1e-3; state.dauer = S.ms; state.grund = wo;
    const x = xBei(S.u, S.z), y = S.y, z = S.z, nass = wo === "wasser", cg = Math.cos(S.g);
    state.danach = { t: 0, x, y, z, vx: S.vu * 0.4, vy: nass ? 0 : wo === "boden" ? 9 : 3, vz: S.v * cg * (wo === "fels" || wo === "gondel" ? -0.12 : wo === "baum" ? 0.12 : 0.3), w: 0, dreh: 9, zeigen: !nass, wo };
    for (let i = 0; i < 46; i += 1) teil(i % 3 ? F.feder2 : F.feder, x + zuf(0.8), y + 0.5 + zuf(0.6), z + zuf(1), zuf(13), 6 + zuf(9), S.v * 0.18 + zuf(12), 1.3 + Math.random() * 1.2, 0.45 + Math.random() * 0.6, i % 3 ? [0.75, 0.84, 1] : WEISS, { luft: 1.9, fall: 6, dreh: zuf(9) });
    teil(F.welle, x, y + 0.5, z, 0, 0, 0, 0.5, 2, nass ? EIS : [1, 0.75, 0.5], { add: 0.7, wachs: 44, dreh: 0 });
    if (nass) { gischt(x, y, z, S.v, 60, true); ton("wanderfalke.platsch", { laut: 1 }, 0); } else {
      ton("wanderfalke.aufprall", { laut: 1, hoehe: wo === "seil" ? 1.5 : 1 }, 0);
      const f = wo === "fels" ? jahrBei(z).fels[1] : wo === "baum" ? jahrBei(z).baum[0] : jahrBei(z).wiese[1];
      for (let i = 0; i < 24; i += 1) teil(i % 2 ? F.tropfen : F.blatt, x + zuf(1), y + 0.4, z + zuf(1), zuf(12), 5 + Math.random() * 12, zuf(10), 0.9, 0.2 + Math.random() * 0.4, f, { fall: 28 });
      for (let i = 0; i < 5; i += 1) teil(F.wolke, x + zuf(2), y + 1, z + zuf(2), zuf(5), 3, zuf(5), 0.9, 2, f, { a: 0.5, wachs: 6, luft: 2 });
    }
    if (wo === "seil") ton("wanderfalke.seil", { laut: 1, hoehe: 0.8 }, 0);
    state.stoss = 1;
    kids()?.vibrate?.([30, 50, 90]);
    if (state.phase === "zuschauen") return;
    loslassen();
    clearStep();
    stepTimer = window.setTimeout(finish, TOD_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const ziel = { a: 0, b: 0, c: 0 };
  // c: wohin er lenkt (in K.FEIN) mal 16, dazu die drei Schritte der Probe
  // (gehalten oder nicht) und AUS.
  const probeZahl = () => state.probeU * 16 + state.probe;
  function ortVon(S) { ziel.a = Math.round(S.z); ziel.b = Math.round(S.y); return ziel; }
  function schrittTun(S, halt, uz) {
    const v = state.vor;
    v.z = S.z; v.y = S.y; v.u = S.u; v.g = S.g; v.f = S.f; v.vu = S.vu;
    kern.schritt(S, halt, uz);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  const pilot = kern.pilot;
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      let halt = eingabe.halt || eingabe.tipp, uz = eingabe.uz;
      if (state.autopilot) { const z = pilot.ziel(S, state.autopilot); halt = z.halt; uz = z.uz; }
      eingabe.tipp = false;
      const i = S.tick % K.EIN;
      if (i === 0) { state.probe = 0; state.probeU = Math.round(uz / K.FEIN) || 0; }
      if (halt) state.probe |= 1 << i;
      schrittTun(S, Boolean(halt), state.probeU * K.FEIN);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) { const o = ortVon(S); o.c = probeZahl(); gegner?.takt(state.punkte, o); }
    }
    if (S.aus) state.rest = 0;
    // Der Finger kommt nicht weiter hinaus, als der Falke fliegen kann.
    const B = kern.breite(S.z) - 3;
    eingabe.uz = clamp(eingabe.uz, -B - S.drift, B - S.drift);
  }

  // Alles, was nur dem Auge gilt.
  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 2.8);
    state.nick += (0 - state.nick) * Math.min(1, dt * 9);
    const st = clamp(S.vu / (S.v * 0.45 + 12), -1, 1) * 1.05;
    state.rollStoss = (state.rollStoss || 0) * Math.exp(-dt * 2.4);
    state.roll += (st + state.rollStoss - state.roll) * Math.min(1, dt * 10);
    state.gier = Math.atan((kern.mitte(S.W, S.z + 6) - kern.mitte(S.W, S.z - 6)) / 12) + Math.atan(S.vu / Math.max(12, S.v * Math.cos(S.g)));
    const last = S.halt ? 0 : clamp((S.w * S.v) / 105, 0, 1);
    state.last += (last - state.last) * Math.min(1, dt * 16);
    const amp = !laeuft ? (state.phase === "bereit" ? 0.2 : 0) : S.halt || S.taumel > 0 ? 0 : clamp((37 - S.v) / 14, 0, 1) * 0.62 + (S.g > 0.3 ? 0.15 : 0);
    state.flatterAmp += (amp - state.flatterAmp) * Math.min(1, dt * 6);
    state.flatter += dt * (10 + 4 * state.flatterAmp);
    const fa = state.phase === "bereit" ? 0.55 : clamp(0.12 + 0.75 * state.last + 0.35 * Math.abs(state.roll) + (S.v < 30 ? 0.4 : 0), 0, 1) * (S.halt ? 0.3 : 1);
    state.schwanz = (state.schwanz ?? 0.5) + (fa - (state.schwanz ?? 0.5)) * Math.min(1, dt * 10);
    for (let i = state.schriften.length - 1; i >= 0; i -= 1) { state.schriften[i].l -= dt; if (state.schriften[i].l <= 0) state.schriften.splice(i, 1); }
    state.blitz = Math.max(0, state.blitz - dt * 3);
    const D = state.danach;
    if (D) {
      D.t += dt;
      if (D.zeigen) {
        D.vy -= 34 * dt; D.x += D.vx * dt; D.y += D.vy * dt; D.z += D.vz * dt; D.w += D.dreh * dt;
        const b = kern.boden(S.W, D.x - kern.mitte(S.W, D.z), D.z) + 0.3;
        if (D.y < b) { D.y = b; D.vy = Math.abs(D.vy) * 0.3; D.vx *= 0.5; D.vz *= 0.5; D.dreh *= 0.4; }
      }
    }
    wetter(dt, laeuft);
    teileTakt(dt);
    // Von unten läuten die Kühe.
    if (laeuft) {
      state.kuh -= dt;
      const h = S.y - S.boden;
      if (state.kuh < 0 && h < 75 && !licht.nacht && jahrBei(S.z) !== JAHR[3]) { state.kuh = 0.7 + Math.random() * 1.7; ton("wanderfalke.glocken", { laut: 0.5 * weich(80, 14, h) + 0.1, hoehe: 0.8 + Math.random() * 0.5 }, 200); }
    }
  }
  // Pollen am Tag, Blätter im Herbst, Regen und Blitz in der Nacht, Schnee.
  function wetter(dt, laeuft) {
    const S = state.S, o = state.ort, n = kern.talNr(o.z), T = n % 4, k = ruhig() ? 0.3 : 1, v = laeuft ? S.v : 6;
    const wo = () => { const w = Math.random() * 6.3, r = 4 + Math.random() * 16; return [o.x + Math.cos(w) * r, o.y + Math.sin(w) * r * 0.8 + 4, o.z + 26 + v * 0.5]; };
    if (T === 1 && Math.random() < dt * 14 * k) { const p = wo(); teil(F.blatt, p[0], p[1] + 5, p[2], zuf(5), -3 + zuf(2), zuf(3), 2.2, 0.35, JAHR[1].baum[Math.random() < 0.5 ? 0 : 1], { dreh: zuf(5) }); }
    if (T === 2) {
      const nass = weich(4180, 4320, o.z);
      for (let i = 0; i < 3; i += 1) if (Math.random() < dt * 60 * k * nass) { const p = wo(); teil(F.regen, p[0], p[1] + 9, p[2], (state.boeeS || 0) * 6, -52, 4, 0.5, 0.9, [0.7, 0.82, 1], { a: 0.45, gerade: true }); }
      state.blitzT = (state.blitzT ?? 4) - dt;
      if (state.blitzT < 0 && nass > 0.4) { state.blitzT = 3.5 + Math.random() * 5; if (!ruhig()) state.blitz = 1; if (laeuft) ton("wanderfalke.donner", { laut: 0.5 }, 0); }
    }
    if (T === 3 && Math.random() < dt * 26 * k) { const p = wo(); teil(F.tropfen, p[0], p[1] + 5, p[2], zuf(2), -4 + zuf(1), zuf(2), 2.4, 0.16, WEISS, { a: 0.9 }); }
    if (T === 0 && Math.random() < dt * 5 * k) { const p = wo(); teil(F.glanz, p[0], p[1], p[2], zuf(1), zuf(1), 0, 2, 0.2, [1, 0.93, 0.7], { add: 1, a: 0.6 }); }
    // Eine Böe: Man sieht, woher sie kommt, bevor sie schiebt.
    for (const b of S.W.boeen) if (b.t0 >= 0 && !b.aus && laeuft) {
      const q = S.t - b.t0, st = q > 1.35 ? 1 : 0.4 + 0.3 * q;
      for (let i = 0; i < 4; i += 1) if (Math.random() < dt * 46 * st * k) teil(i % 2 ? F.blatt : F.quer, o.x - b.s * (18 + Math.random() * 8), o.y + zuf(9) + 1, o.z + S.v * 0.45 + zuf(12), b.s * (30 + 26 * st), zuf(3), S.v * 0.75, 0.75, i % 2 ? 0.42 : 2.6, i % 2 ? [0.75, 0.9, 0.6] : [0.8, 0.9, 1], { a: i % 2 ? 1 : 0.6, dreh: zuf(9), gerade: !(i % 2) });
    }
    // Gischt und Gras hinter ihm, wenn er knapp darüber hinwegschiesst.
    const h = S.y - S.boden;
    if (laeuft && h < 9 && S.v > 34 && Math.random() < dt * 60 * k) gischt(xBei(S.u, S.z) + zuf(0.4), S.boden, S.z - 1, S.v * 0.5, 3, S.boden <= kern.grund(S.z) + 0.01);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) { tastenTakt(dt); spielTakt(dt); }
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält den letzten
    // Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      ziel.c = probeZahl() + AUS;
      gegner?.takt(state.punkte, ziel);
    }
    nebenbei(dt);
    hinweisTakt();
    klangTakt();
  }
  // Wo er im Bild ist: zwischen den beiden letzten Schritten.
  function ortSetzen(dt, sofort = false) {
    const S = state.S, v = state.vor, o = state.ort;
    const f = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    o.z = lerp(v.z, S.z, f); o.y = lerp(v.y, S.y, f); o.u = lerp(v.u, S.u, f); o.g = lerp(v.g, S.g, f);
    state.f = lerp(v.f ?? S.f, S.f, f);
    o.x = xBei(o.u, o.z);
    if (state.phase === "bereit") { o.y += 0.35 * Math.sin(state.zeit * 1.3); o.g = 0.02 + 0.03 * Math.sin(state.zeit * 0.9); state.f = 1; }
    kameraTakt(dt, sofort);
  }
  let bildDt = 0;
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    bildDt = dt;
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "wfk-platz");
    feld = shell.el("div", "wfk-feld");
    if (!canvas) grafikStarten();
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete)); view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const h = bild.ok ? 1 : Math.min(1, 900 / Math.max(cssW, cssH) / dpr);
    view.hudDpr = dpr * h;
    const hw = Math.round(cssW * view.hudDpr), hh = Math.round(cssH * view.hudDpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudLeer = false;
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird die Welt mit
  // weniger Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden < 0.2) view.mittel += (sekunden - view.mittel) * 0.08;
    if (view.vorher && view.mittel < view.vorher.mittel * 0.85) view.vorher = null;
    if (sekunden > 0.0215) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1) {
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) {
        // Kleiner half nichts: Etwas anderes hält die Bilder auf (etwa der
        // Stromsparmodus mit 30 Bildern je Sekunde). Dann lieber scharf.
        neu = view.vorher.guete; view.fest = true;
      } else {
        view.vorher = { guete: view.guete, mittel: view.mittel };
        neu = Math.max(0.4, view.guete - (view.mittel > 0.04 ? 0.25 : 0.14));
        view.decke = Math.min(view.decke, view.guete - 0.05);
      }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }
  let hudLeer = false;

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dasselbe Tal als gestaffelte Silhouetten
  // ---------------------------------------------------------------------------
  const FL_SP = 34, flReihen = new Map(), flSp = new Float64Array(FL_SP * 2);
  function flReihe(W, nr, z) {
    let r = flReihen.get(nr);
    if (r && r.W === W) return r;
    if (flReihen.size > 400) flReihen.clear();
    const B = kern.breite(z);
    r = { W, u: new Float32Array(FL_SP), h: new Float32Array(FL_SP), B };
    for (let i = 0; i < FL_SP; i += 1) { const q = (i / (FL_SP - 1)) * 2 - 1, a = Math.abs(q), u = Math.sign(q) * (a < 0.6 ? (a / 0.6) * B : B + Math.pow((a - 0.6) / 0.4, 1.4) * 400); r.u[i] = u; r.h[i] = kern.boden(W, u, z); }
    flReihen.set(nr, r);
    return r;
  }
  const css = (c, a = 1) => `rgba(${Math.round(clamp(c[0], 0, 1) * 255)},${Math.round(clamp(c[1], 0, 1) * 255)},${Math.round(clamp(c[2], 0, 1) * 255)},${a})`;
  const flF = [0, 0, 0];
  const flMix = (a, b, t) => { for (let i = 0; i < 3; i += 1) flF[i] = a[i] + (b[i] - a[i]) * t; return css(flF); };
  function maleFlach(dt) {
    const S = state.S, W = S.W, o = state.ort, w = view.cssW, h = view.cssH;
    lichtBei(o.z); meerStellen(dt); adlerStellen(); falkeLage();
    g.setTransform(view.hudDpr, 0, 0, view.hudDpr, 0, 0);
    const hz = clamp((0.5 - 0.5 * (-kam.vor[1] / Math.max(0.2, Math.hypot(kam.vor[0], kam.vor[2]))) / kam.tan[1] * -1), -0.4, 1.2) * h;
    const v = g.createLinearGradient(0, hz - h * 0.7, 0, hz);
    v.addColorStop(0, css(licht.zen)); v.addColorStop(1, css(licht.hor)); g.fillStyle = v; g.fillRect(0, 0, w, h);
    const s = imBild(licht.sonne[0] * 900, licht.sonne[1] * 900, licht.sonne[2] * 900);
    if (s.w > 0) { g.fillStyle = css(licht.wolke, 0.9); g.beginPath(); g.arc(s.x, s.y, h * 0.03, 0, 7); g.fill(); }
    const hell = 0.55 + 0.45 * (1 - licht.nacht), n0 = Math.floor(kam.z / 12);
    // Von hinten nach vorn: Hänge, Talboden, Wasser.
    for (let i = 88; i > 0; i -= i > 40 ? 4 : i > 16 ? 2 : 1) {
      let nr = n0 + i; if (i > 40) nr -= ((nr % 4) + 4) % 4; else if (i > 16) nr -= ((nr % 2) + 2) % 2;
      const z = nr * 12, r = flReihe(W, nr, z), J = jahrBei(z), d = z - kam.z, k = 1 - Math.exp(-d / 620), m = kern.mitte(W, z) - kam.x, gr = kern.grund(z);
      if (d < 4) continue;
      for (let q = 0; q < FL_SP; q += 1) { const p = imBild(m + r.u[q], r.h[q] - kam.y, d); flSp[q * 2] = p.x; flSp[q * 2 + 1] = p.y; }
      const zug = (a, b) => { g.beginPath(); g.moveTo(flSp[a * 2], h + 40); for (let q = a; q <= b; q += 1) g.lineTo(flSp[q * 2], flSp[q * 2 + 1]); g.lineTo(flSp[b * 2], h + 40); g.closePath(); g.fill(); };
      const ton2 = (nr / 2) % 2 < 1 ? 1 : 0.95, F2 = (c) => { for (let e = 0; e < 3; e += 1) flF[e] = lerp(c[e] * hell * ton2, licht.neb[e], k); return css(flF); };
      g.fillStyle = F2(J.fels[(nr >> 1) & 1]); zug(0, FL_SP - 1);
      g.fillStyle = F2(J.wiese[nr & 1]); zug(7, FL_SP - 8);
      let ab = -1;
      for (let q = 0; q <= FL_SP; q += 1) { const nass = q < FL_SP && r.h[q] <= gr + 0.01; if (nass && ab < 0) ab = q; if (!nass && ab >= 0) { g.fillStyle = F2(licht.was); if (q - 1 > ab) zug(ab, q - 1); ab = -1; } }
      for (const b of W.bogen) if (Math.abs(b.z - z) < 6) flBogen(b, F2(J.fels[1]));
      flDinge(z, i > 40 ? 48 : i > 16 ? 24 : 12);
    }
    if (state.meerAn > 0.01 && meer.oben > -400) {
      // Mitten darin sieht man noch durch, darunter ist es klar.
      g.fillStyle = css(licht.wolke, (meer.oben >= 0 ? 0.45 : 0.9) * state.meerAn);
      if (meer.oben >= 0) { if (meer.unten < 0) g.fillRect(0, 0, w, h); }
      else {
        // Erst dort, wo der Talboden unter den Nebel taucht.
        let ab = 12;
        while (ab < 700 && kern.grund(kam.z + ab) - kam.y > meer.oben) ab += 12;
        if (ab < 700) { const y0 = imBild(0, Math.min(-6, meer.oben), 1400).y, y1 = ab > 12 ? imBild(0, meer.oben, ab).y : h; if (y1 > y0) g.fillRect(0, y0, w, y1 - y0); }
      }
    }
    // Der Schatten und die Marken.
    if (!state.endet) {
      let q = o.y - S.boden, z = o.z;
      for (let i = 0; i < 4; i += 1) { z = o.z + clamp(q, 0, 260) * 0.72; q = q * 0.4 + (o.y - kern.boden(W, o.u, z)) * 0.6; }
      state.not += ((state.phase === "bereit" ? 0 : kern.not(S)) - state.not) * 0.4;
      const p = imBild(o.x - kam.x, kern.boden(W, o.u, z) - kam.y, z - kam.z), r = (h / p.w) * 0.5 / kam.tan[1] * (2 + q * 0.05), n = clamp(state.not, 0, 1);
      if (p.w > 1) { g.fillStyle = `rgba(${Math.round(150 * n)},0,${Math.round(30 * n)},.45)`; g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.45, 0, 0, 7); g.fill(); if (n > 0.1) { g.strokeStyle = `rgba(255,${Math.round(190 - 150 * n)},40,${n})`; g.lineWidth = 4; g.beginPath(); g.ellipse(p.x, p.y, r * 1.6, r * 0.75, 0, 0, 7); g.stroke(); } }
    }
    if (!state.danach || state.danach.zeigen) flFalke();
    for (const p of teile) if (p.da) { const q = imBild(p.x - kam.x, p.y - kam.y, p.z - kam.z); if (q.w < 1) continue; const r = clamp((p.g * h * 0.5) / (q.w * kam.tan[1]), 0.5, h * 0.2); g.globalAlpha = clamp((p.l / p.d) * p.a * 0.7, 0, 1); g.fillStyle = css([p.r, p.gr, p.b]); g.beginPath(); if (p.nr === F.feder || p.nr === F.feder2 || p.nr === F.blatt) g.ellipse(q.x, q.y, r, r * 0.4, p.w, 0, 7); else g.arc(q.x, q.y, r * 0.7, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    g.textAlign = "center";
    const zahl = (t, x, y, gr, c) => { g.font = `italic 900 ${gr}px system-ui, sans-serif`; g.lineWidth = gr * 0.14; g.strokeStyle = "rgba(20,24,50,.6)"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    for (const z of state.schriften) { const q = imBild(z.x - kam.x, z.y + (1 - z.l / z.d) * 5 - kam.y, z.z - kam.z); if (q.w > 1) zahl(z.text, q.x, q.y, 34, css(z.f)); }
    if ((state.phase === "spiel" || state.phase === "zuschauen") && !state.endet) zahl(`${Math.round((S.v * K.KMH) / 5) * 5} km/h`, w / 2, h - 34, 26, S.v >= K.V_SCHLAG ? "#ffd35c" : "#ffffff");
  }
  function flBogen(b, farbe) {
    const W = state.S.W, m = kern.mitte(W, b.z) - kam.x, z = b.z - kam.z, gr = kern.grund(b.z), weit = kern.breite(b.z) + 70, p = (u, y, neu) => { const q = imBild(m + u, gr + y - kam.y, z); if (neu) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); };
    if (z < 6) return;
    g.fillStyle = farbe; g.beginPath(); p(b.u - weit, -20, true);
    for (let i = 0; i <= 20; i += 1) { const u = b.u - weit + (i / 20) * 2 * weit; p(u, kern.bogenOben(b, u)); }
    p(b.u + weit, -20); p(b.u + b.w, -20);
    for (let i = 0; i <= 14; i += 1) { const c = Math.cos((i / 14) * PI), q = 1 - c * c * Math.sqrt(Math.abs(c)); p(b.u + b.w * c, b.h * Math.pow(Math.max(0, q), 0.4)); }
    p(b.u - b.w, -20); g.closePath(); g.fill();
  }
  // Was in diesem Streifen des Tals steht oder fliegt.
  function flDinge(z, tief) {
    const S = state.S, W = S.W, m = view.cssH * 0.5 / kam.tan[1], hier = (x) => x >= z && x < z + tief;
    for (const a of W.aufwind) if (hier(a.z)) { const x = xBei(a.u, a.z) - kam.x, p = imBild(x, kern.grund(a.z) - kam.y, a.z - kam.z), y0 = p.y, x0 = p.x, r = (a.ru * m) / p.w, q = imBild(x, kern.grund(a.z) + 165 - kam.y, a.z - kam.z); g.fillStyle = "rgba(255,205,90,.32)"; g.fillRect(x0 - r, q.y, 2 * r, y0 - q.y); g.fillStyle = "rgba(255,225,140,.35)"; g.fillRect(x0 - r * 0.5, q.y, r, y0 - q.y); }
    for (const c of W.seile) if (hier(c.z)) {
      const B = c.L - 30;
      g.strokeStyle = "#20263a"; g.beginPath();
      for (let k = 0; k <= 16; k += 1) { const u = -B + (2 * B * k) / 16, p = imBild(xBei(u, c.z) - kam.x, kern.seilHoehe(c, u) - kam.y, c.z - kam.z); if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); g.lineWidth = Math.max(2, (0.8 * m) / p.w); }
      g.stroke(); g.fillStyle = "#ff3a2c";
      for (let k = 1; k < 13; k += 1) { const u = -B + (2 * B * k) / 13, p = imBild(xBei(u, c.z) - kam.x, kern.seilHoehe(c, u) - kam.y, c.z - kam.z); g.beginPath(); g.arc(p.x, p.y, Math.max(3.5, (1.6 * m) / p.w), 0, 7); g.fill(); }
      const u = kern.gondelU(c, S.t), p = imBild(xBei(u, c.z) - kam.x, kern.seilHoehe(c, u) - kam.y, c.z - kam.z), k = m / p.w; g.fillStyle = "#e23b34"; g.fillRect(p.x - 3 * k, p.y + 4 * k, 6 * k, 4.4 * k); g.fillStyle = "#ffe7b0"; g.fillRect(p.x - 2.6 * k, p.y + 5 * k, 5.2 * k, 1.6 * k);
    }
    for (const b of W.ballone) if (hier(b.z)) { kern.ballonOrt(b, S.t); const p = imBild(xBei(b.u, b.z) - kam.x, b.y - kam.y, b.z - kam.z), r = (b.r * m) / p.w, C = BALLON_FARBEN[b.farbe]; if (p.w < 2) continue; g.fillStyle = C[0]; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); g.fillStyle = C[1]; g.beginPath(); g.ellipse(p.x, p.y, r * 0.4, r, 0, 0, 7); g.fill(); g.fillStyle = "#8a5a32"; g.fillRect(p.x - r * 0.14, p.y + r * 1.3, r * 0.28, r * 0.22); }
    for (let i = S.bAb; i < W.beute.length; i += 1) {
      const b = W.beute[i];
      if (b.z0 > S.z + 520) break;
      if (b.weg === 2 || !hier(b.z)) continue;
      flVogel(xBei(b.u, b.z) - kam.x, b.y - kam.y, b.z - kam.z, 1.9, b.art === "s" ? "#b8602c" : b.art === "e" ? "#5c5148" : "#f4f6fc", b.id, m);
      const p = imBild(xBei(b.u, b.z) - kam.x, b.y - kam.y, b.z - kam.z), da = S.ziel === b; if (b.weg || p.w < 1) continue;
      g.strokeStyle = da && S.v >= K.V_SCHLAG ? "#ffd35c" : "#ffffff"; g.lineWidth = da ? 4 : 2.5; g.beginPath(); g.arc(p.x, p.y, Math.max(12, (2.8 * m) / p.w), 0, 7); g.stroke();
    }
    for (const a of W.adler) if (a.da && hier(a.zz + kam.z)) { flVogel(a.x, a.yy, a.zz, 5, "#3a241a", 3, m); const p = imBild(a.x, a.yy, a.zz); g.strokeStyle = "#ff2f46"; g.lineWidth = 5; g.beginPath(); g.arc(p.x, p.y, Math.max(20, (6 * m) / p.w), 0, 7); g.stroke(); }
  }
  function flVogel(x, y, z, weit, farbe, ph, m) {
    const p = imBild(x, y, z), k = (weit * m) / p.w, f = Math.sin(state.zeit * 15 + ph) * 0.5;
    if (p.w < 1) return;
    g.fillStyle = farbe; g.beginPath(); g.moveTo(p.x, p.y - k * 0.2); g.quadraticCurveTo(p.x - k * 0.5, p.y - k * (0.3 + f * 0.5), p.x - k, p.y - k * f); g.quadraticCurveTo(p.x - k * 0.4, p.y + k * 0.05, p.x, p.y + k * 0.3); g.quadraticCurveTo(p.x + k * 0.4, p.y + k * 0.05, p.x + k, p.y - k * f); g.quadraticCurveTo(p.x + k * 0.5, p.y - k * (0.3 + f * 0.5), p.x, p.y - k * 0.2); g.fill();
  }
  // Der Falke: dieselben Federn, flach übereinandergelegt.
  const FL_FARBE = { hand: "#2f3a50", arm: "#4a5d7c", stoss: "#64799a", deck: "#7489aa" };
  function flFalke() {
    const d = fk.d, m = modF, ort = (q) => imBild(m[0] * d[q] + m[4] * d[q + 1] + m[8] * d[q + 2] + m[12], m[1] * d[q] + m[5] * d[q + 1] + m[9] * d[q + 2] + m[13], m[2] * d[q] + m[6] * d[q + 1] + m[10] * d[q + 2] + m[14]);
    g.lineWidth = 0.8; g.strokeStyle = "rgba(20,26,42,.55)";
    for (let i = 0; i < fk.n / FE_ECKEN; i += 1) {
      const q0 = i * FE_ECKEN * FE_ZAHL, u = d[q0 + 6];
      g.fillStyle = u < 0.125 ? FL_FARBE.hand : u < 0.25 ? FL_FARBE.arm : u < 0.375 ? FL_FARBE.stoss : FL_FARBE.deck;
      g.beginPath();
      for (let k = 0; k < 4; k += 1) { const p = ort(q0 + k * 3 * FE_ZAHL); if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
      for (let k = 3; k >= 0; k -= 1) { const p = ort(q0 + (k * 3 + 2) * FE_ZAHL); g.lineTo(p.x, p.y); }
      g.closePath(); g.fill(); g.stroke();
    }
    const punktBei = (y, z) => imBild(m[4] * y + m[8] * z + m[12], m[5] * y + m[9] * z + m[13], m[6] * y + m[10] * z + m[14]);
    for (const [z, r, c] of [[-0.4, 0.2, "#5b7090"], [-0.1, 0.25, "#64799a"], [0.2, 0.26, "#6d82a3"], [0.5, 0.18, "#4a5870"], [0.75, 0.16, "#1f2635"], [0.92, 0.1, "#ffc22e"]]) { const p = punktBei(0.12, z), k = (r * GROSS * view.cssH * 0.5) / (kam.tan[1] * p.w); g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y, k, 0, 7); g.fill(); }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const geistListe = [];
  function zeichnen() {
    if (!state.S || !view.pw) return;
    ortSetzen(bildDt);
    // Die anderen Läufe. Wem gerade zugeschaut wird, der ist kein Geist.
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((q) => {
      if (q.ziel) return;
      if (!(q.a > 0)) return;
      const u = clamp(Math.floor((Number(q.c) || 0) / 16) * K.FEIN, -90, 90), m = geistU.get(q.name + q.art) ?? u, n = m + (u - m) * Math.min(1, bildDt * 4);
      geistU.set(q.name + q.art, n);
      q.x = xBei(n, q.a); q.y = q.b; q.z = q.a;
      if (q.z > kam.z + 3 && q.z < kam.z + 900) state.geister.push(q);
    });
    if (bild.ok && gl && !gl.isContextLost()) {
      talBauen(state.phase === "bereit" ? 5 : 1.6);
      maleWelt(bildDt);
      if (state.phase !== "bereit" && !state.endet) spurTakt(bildDt);
      if (!hudLeer) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); hudLeer = true; }
    } else { maleFlach(bildDt); hudLeer = false; }
    if (state.geister.length) {
      g.setTransform(view.hudDpr, 0, 0, view.hudDpr, 0, 0);
      geistListe.length = 0;
      for (const q of state.geister) { const p = imBild(q.x - kam.x, q.y + 2.4 - kam.y, q.z - kam.z), d = Math.round(q.z - state.S.z); geistListe.push({ ...q, sx: p.x, sy: p.y, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" }); }
      window.LernappGeist.namen(g, geistListe, { breit: view.cssW, hoch: view.cssH });
      hudLeer = false;
    }
  }
  const geistU = new Map();

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seinem eigenen Tal: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dasselbe Tal, und der Falke
  // fliegt Schritt für Schritt neu – mit genau der Hand von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), P = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      // Die Hand dieses Schritts steht in der Probe am Ende seiner 33 ms.
      const i = S.tick % K.EIN, bis = (S.tick - i) / K.EIN + 1;
      if (i === 0) { const o = lauf.ort(Math.min(bis * P, lauf.dauer)), c = o ? Math.round(o.c) || 0 : 0; state.probe = ((c % 16) + 16) % 16; state.probeU = (c - state.probe) / 16; }
      schrittTun(S, Boolean((state.probe >> i) & 1), state.probeU * K.FEIN);
      n += 1;
      // Damals war hier Schluss – auch wenn der Falke hier noch fliegt (eine
      // sehr lange Aufzeichnung ist dünner).
      if (!S.aus && i === K.EIN - 1 && state.probe & AUS) { S.ereignis.length = 0; kern.sturz(S, S.boden <= kern.grund(S.z) + 0.01 ? "wasser" : "boden"); ereignisse(S); }
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Druck zählt schon.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    ton("wanderfalke.schrei", { laut: 0.6 }, 0);
    kids()?.vibrate?.(8);
  }
  let promptEl = null, hinweisEl = null;
  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    const S = state.S;
    state.phase = "bereit"; state.punkte = 0; state.grund = ""; state.endet = 0; state.dauer = 0; state.rest = 0; state.probe = 0; state.probeU = 0;
    const v = state.vor; v.z = S.z; v.y = S.y; v.u = S.u; v.g = S.g; v.f = 1;
    state.stoss = 0; state.nick = 0; state.roll = 0; state.rollStoss = 0; state.last = 0; state.blitz = 0; state.danach = null; state.not = 0; state.meerAn = 0; state.drin = 0; state.boeeS = 0; state.kuh = 2;
    state.schriften.length = 0; state.geister = []; geistU.clear(); spur.n = 0;
    for (const t of teile) t.da = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.neu(state.autopilotArt || {});
    eingabe.uz = 0; eingabe.tipp = false; loslassen();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const finger = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt wfk-prompt", finger
      ? "Halten: Flügel anlegen, stürzen und lenken – schnell genug schlägst du die Vögel. Loslassen, bevor der Schatten rot wird!"
      : "Maus oder Leertaste halten: stürzen und Vögel schlagen (← → lenkt auch). Loslassen, bevor der Schatten rot wird!");
    shell.play.append(promptEl, buildPlatz());
    hinweisEl = shell.el("div", "wfk-hinweis", "");
    hinweisEl.setAttribute("aria-hidden", "true");
    feld.append(hinweisEl);
    view.cssW = 0;
    messen();
    ortSetzen(0, true);
    if (bild.ok) { talLeeren(); talBauen(90); }
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Für Neue: ein Wort am Ort, wenn etwas zum ersten Mal kommt.
  function hinweis(text, art = "") { if (!hinweisEl || hinweisEl.dataset.text === text) return; hinweisEl.dataset.text = text; if (text) hinweisEl.textContent = text; hinweisEl.className = `wfk-hinweis${text ? " wfk-hinweis-an" : ""}${art ? ` wfk-hinweis-${art}` : ""}`; }
  function hinweisTakt() {
    const S = state.S;
    if (!state.neuling || state.phase !== "spiel" || state.endet) { hinweis(""); return; }
    const da = (l, vor) => l.some((a) => a.z > S.z && a.z < S.z + vor);
    if (S.halt && state.not > 0.5 && S.schlaege < 6) hinweis("Loslassen!", "not");
    else if (S.W.adler.some((a) => a.t0 >= 0 && !a.aus)) hinweis("Adler! Stürzen oder ausweichen", "not");
    else if (!S.schlaege && S.halt && S.v < K.V_SCHLAG) hinweis("Halten …");
    else if (!S.schlaege && !S.halt && S.t > 1.2) hinweis("Halten: stürzen!");
    else if (da(S.W.seile, 250)) hinweis("Seil: darüber oder darunter", "not");
    else if (da(S.W.bogen, 240)) hinweis("Durch das Tor: +3");
    else if (S.z < 1300 && da(S.W.aufwind, 170)) hinweis("Goldene Luft trägt hinauf");
    else if (S.W.boeen.some((b) => b.t0 >= 0 && !b.aus)) hinweis("Böe: dagegenhalten", "not");
    else if (S.doppelt && S.pTief < 25) hinweis("Tief! Schläge doppelt");
    else if (S.schlaege && S.z < 700 && S.y - S.boden < 34 && !S.halt) hinweis("Tief? Aufwind und Beute geben Kraft");
    else hinweis("");
  }

  function zaehleHoch(zielZahl) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || zielZahl <= 1) { zahl.textContent = String(zielZahl); return; }
    const dauer = Math.min(900, 260 + zielZahl * 6), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(zielZahl * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }
  const GRUND = { wasser: "Ins Wasser gestürzt", boden: "Zu spät geöffnet: am Boden aufgeschlagen", fels: "Am Fels zerschellt", baum: "In einen Baum geflogen", seil: "Am Seil hängen geblieben", gondel: "In die Gondel geflogen" };
  function grundText() {
    const S = state.S;
    // Ohne Schwung gesunken ist etwas anderes als zu spät geöffnet.
    if ((state.grund === "wasser" || state.grund === "boden") && !S.halt && S.v < 40) return state.grund === "wasser" ? "Ohne Schwung ins Wasser gesunken" : "Ohne Schwung auf den Boden gesunken";
    return GRUND[state.grund] || "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    loslassen();
    const S = state.S, punkte = state.punkte;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + TOD_MS); const o = ortVon(S); o.c = probeZahl() + AUS; gegner?.takt(punkte, o); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.schlaege} ${S.schlaege === 1 ? "Vogel" : "Vögel"} geschlagen`, punkte: S.pBeute },
        { was: "Tief abgefangen", punkte: S.pTief },
        { was: "Durch den Felsbogen", punkte: S.pBogen },
        { was: "Dem Adler entwischt", punkte: S.pAdler },
      ].filter((z, i) => !i || z.punkte > 0),
      detail: [grundText(), `bis ${Math.round(S.vMax * K.KMH)} km/h`, `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten: Halten heisst stürzen. Gelenkt wird mit dem Weg,
  // den der Finger macht – egal, wo er liegt.
  const druck = { finger: new Map(), taste: false, links: false, rechts: false };
  function halteNeu() { eingabe.halt = druck.finger.size > 0 || druck.taste; }
  function druecken(kennung, x) {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (kennung === "taste") druck.taste = true; else druck.finger.set(kennung, x);
    eingabe.tipp = true;
    halteNeu();
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function loslassen(kennung) {
    if (kennung === undefined) { druck.finger.clear(); druck.taste = false; druck.links = false; druck.rechts = false; } else if (kennung === "taste") druck.taste = false; else druck.finger.delete(kennung);
    halteNeu();
  }
  // So viele Meter lenkt ein Weg von so vielen Pixeln: hochkant reicht ein
  // Drittel der Breite über das halbe Tal.
  const lenke = (px) => { eingabe.uz += px * clamp(230 / Math.max(300, view.cssW), 0.2, 0.62); };
  function tastenTakt(dt) {
    const r = (druck.rechts ? 1 : 0) - (druck.links ? 1 : 0);
    druck.tempo = r ? Math.min(1, (druck.tempo || 0.3) + dt * 6) : 0;
    if (r) eingabe.uz = clamp(eingabe.uz, state.S.u - 26, state.S.u + 26) + r * dt * (34 + 66 * druck.tempo);
  }

  shell = shellApi.mount({
    host,
    title: "Wanderfalke",
    area: "geschwindigkeit",
    accent: "#3E74C9",
    accentDark: "#1d3b78",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "falconDive", fassung: "w1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "falconDive", host, art: "tempo", fassung: "w1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    druecken(event.pointerId, event.clientX);
  });
  let mausX = null;
  window.addEventListener("pointermove", (event) => {
    if (state.phase !== "spiel" || state.endet) { mausX = event.clientX; return; }
    if (event.pointerType === "mouse") { if (mausX !== null) lenke(event.clientX - mausX); mausX = event.clientX; if (druck.finger.has(event.pointerId)) druck.finger.set(event.pointerId, event.clientX); return; }
    const x = druck.finger.get(event.pointerId);
    if (x === undefined) return;
    lenke(event.clientX - x);
    druck.finger.set(event.pointerId, event.clientX);
  });
  const fingerWeg = (event) => loslassen(event.pointerId);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => loslassen());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // Tasten: Leertaste, ↓ oder S stürzt; ← → oder A und D lenken.
  const T_HALT = new Set([" ", "ArrowDown", "s", "S"]), T_SEITE = { ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts" };
  document.addEventListener("keydown", (event) => {
    const seite = T_SEITE[event.key], halt = T_HALT.has(event.key);
    if (!seite && !halt) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    if (halt) druecken("taste"); else if (!state.endet) druck[seite] = true;
  });
  document.addEventListener("keyup", (event) => {
    if (T_HALT.has(event.key)) loslassen("taste");
    const seite = T_SEITE[event.key];
    if (seite) druck[seite] = false;
  });
  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Tal als Text: was bis nach so vielen Metern kommt – für die Prüfung
  // «dasselbe Tal».
  function kursText(meter = 6000) {
    const S = kern.neueWelt(state.S.W.saat), z = (l, f) => l.map(f).join(" ");
    kern.weltBis(S, meter);
    return [`Saat ${S.saat}`, z(S.beute, (b) => `${b.art}${Math.round(b.z0)}/${Math.round(b.u0)}`), z(S.bogen, (b) => `B${b.z}/${Math.round(b.u)}`), z(S.seile, (b) => `S${b.z}`), z(S.ballone, (b) => `L${b.z}/${Math.round(b.u0)}`), z(S.adler, (b) => `A${b.z}`), z(S.boeen, (b) => `W${b.z}`), z(S.rippen, (b) => `R${b.z}`), z(S.aufwind, (b) => `H${b.z}/${Math.round(b.u)}`)].join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappWanderfalke = {
    K, kern, state, view, kam, bild, eingabe, takt, zeichnen, losGehts, kursText, pilot, druecken, loslassen, lichtBei, talBauen,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) { state.autopilotArt = an && typeof an === "object" ? an : {}; state.autopilot = an ? pilot.neu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; view.cssW = 0; messen(); },
  };
})();
