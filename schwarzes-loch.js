/*
 * Schwarzes Loch – dein Finger ist die Schwerkraft.
 *
 * Wo der Finger hält, entsteht ein schwarzes Loch. Das gemalte Bild biegt sich
 * darum, das Schiff schwingt um den Rand, und loslassen schleudert es weiter.
 * Je enger die Bahn, desto mehr Schub – und desto langsamer läuft die Zeit.
 * Wer zu lange hält oder zu nahe kommt, fällt hinein.
 *
 * Punkte gibt es für den Weg und für das Tempo, sonst für nichts: Jede Gegend
 * hat einen Zähler, der herunterläuft; was am Wurmloch übrig ist, zählt dazu.
 *
 * Das Loch zieht nicht nur am Schiff: Trümmer, Flammen, Strahlen und Drohnen
 * biegen sich mit, zerreissen, fallen hinein oder fliegen um die Ecke.
 *
 * Aufbau der Datei:
 *   1. kern      Welt und Physik ohne Bild, in festen Schritten (60 je Sekunde)
 *   2. Bild      WebGL2: ein Hintergrund-Durchgang mit der Linse, darauf die
 *                Dinge als Netze, die durch dieselbe Linse gehen
 *   3. Ablauf    Finger, Aufzeichnung, Zuschauen, Anfang und Ende
 *
 * Gerechnet wird in Bildhöhen: s ist der Weg nach vorn, q quer dazu (−0,6 bis
 * 0,6). Im Querformat fliegt man nach rechts, im Hochformat nach oben – dieselbe
 * Welt, nur gedreht. Darum ist sie auf jedem Bildschirm gleich schwer.
 */
(() => {
  "use strict";

  const ORT = "bilder/schwarzes-loch/", STAND = "?v=1";

  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 60, DT = 1 / HZ;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const weich = (t) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };
    const wurzel = Math.sqrt;
    // Der Kern rechnet nur mit + − × ÷ und Wurzel: Die geben auf jedem Gerät
    // dieselbe Zahl, sin und exp nicht unbedingt – und ein Lauf muss beim
    // Zuschauen auf jedem Gerät derselbe sein.
    const PI = 3.141592653589793, TAU = 2 * PI;
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);

    // Die Handlungen: Loch auf, Loch ziehen, Loch zu.
    const TU = { START: 0, AUF: 1, ZIEH: 2, ZU: 3, SCHLUSS: 4 };
    const RASTER = 128;
    // Die Körper und was fest steht
    const ART = { FELS: 1, DROHNE: 3, KOMET: 4 };
    const ORTE = ["nebel", "mond", "sonnen", "friedhof", "pulsar", "nova"];
    const K = {
      HZ, TU, RASTER, ART, ORTE,
      RAND: 0.74,            // so weit neben der Mitte ist man abgetrieben
      ZURUECK: 1.15,         // so weit darf man hinter seinen besten Ort zurück
      SCHIFF: 0.023,         // Halbmesser für Treffer
      R0: 0.026, WUCHS: 0.03, RMAX: 0.2,
      // Der Sog, als Vielfaches dessen, was für eine Kreisbahn nötig ist: Nahe am Loch
      // ist es am Anfang weniger (wer schräg hineinfliegt, kommt darum herum), weiter
      // draussen mehr (man wird eingefangen), und je länger man hält, desto mehr wird
      // es überall – darum trägt keine Bahn ewig.
      SOG: 0.56, SOG_R: 0.76, SOG_W: 0.23, SOG_T: 0.05, SOG_T2: 0.16, WEIT: 0.5, RUND: 1.8, ABSTAND: 0.112, LAENGS: 0.4,
      ANLAUF: 0.32, FLINK: 0.42,           // so lange braucht der Sog, bis er voll zieht (Sekunden am Finger); das Bild reisst sofort auf
      NAH: 0.21,             // ab hier ist eine Bahn eng
      TEMPO: 0.47, TEMPOMAX: 1.6,
      ZEIT: 0.18, ZEIT2: 0.1, ZEIT_R: 0.44, ZEIT_R2: 0.28, // mit offenem Loch läuft die Zeit langsamer, nahe am Rand noch mehr
      SCHUB: 0.35, WURF: 0.32, SCHNELL: 1.85,   // enge Bahnen machen schneller, und beim Loslassen wird man geschleudert
      VORRAT: 2.75,          // so weit voraus wird die Welt lebendig
      DURCH: 66,             // Schritte im Wurmloch
      ERSTES: 8.3, LANG: 11.6,
      // Schub: Wer knapp am Loch vorbeifliegt oder ganz herumschwingt, ist danach schneller,
      // und zwar anhaltend – er klingt langsam ab. Als Anteil des Tempos, das die Gegend vorgibt.
      NAH_AB: 0.11, NAH_SCHUB: 5, NAH_MAX: 0.5, UM_SCHUB: 0.7, UM_STOSS: 0.2, SCHUB_MAX: 1, SCHUB_AB: 0.3, GERADE: 3, MITTE: 4, FALSCH: 4,
      // Punkte gibt es für den Weg und für die Zeit: Jede Gegend hat einen Zähler, der von UHR
      // auf null läuft; was beim Wurmloch übrig ist, zählt dazu. LAHM: so langsam (als Anteil
      // des Tempos der Gegend), dass gerade nichts übrig bleibt.
      PKT_STRECKE: 10, UHR: 600, LAHM: 0.8,
      // Wucht: Wer weit genug ums Loch herumschwingt, glüht und bricht danach durch Fels.
      WUCHT: 3.4, WUCHT_MAX: 1.4, WUCHT_AB: 0.55, WUCHT_AUS: 0.35,
      FOLGT: 5, ZUGMAX: 0.62, // wie schnell das Loch dem Finger nachkommt
    };

    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // -----------------------------------------------------------------------
    // Die Welt: Gebiet um Gebiet, jedes mit eigenem Würfel aus der Saat
    // -----------------------------------------------------------------------
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0, gebiete: [] }; }
    const vonG = (g) => (g <= 0 ? 0 : K.ERSTES + (g - 1) * K.LANG);
    // Wie schwer es ist: 0 am Anfang, 1 je Gebiet.
    const mischt = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

    // Wie weit ein Riegel hereinragt (0: bis zur Mitte). In den ersten drei Gegenden
    // wächst das gemächlich, damit man das Schwingen erst lernen kann.
    const spitzeVon = (D) => (D < 1 ? mischt(-0.42, -0.06, D) : D < 2 ? mischt(-0.06, 0.15, D - 1) : D < 3 ? mischt(0.15, 0.2775, D - 2) : mischt(0.26, 0.33, (D - 2) / 4));
    // Die Ketten aus Trümmern quer durchs Bild: Die ersten haben eine Lücke, durch die
    // der Weg führt. Ab dieser Gegend sind sie zu, und da kommt nur durch, wer glüht.
    const KETTE_ZU = 4;

    function gebiet(W, g) {
      if (W.gebiete[g]) return W.gebiete[g];
      const z = wuerfel((W.saat ^ Math.imul(g + 1, 0x9e3779b1)) >>> 0); z(); z();
      const art = g % 6, runde = Math.floor(g / 6), von = vonG(g), bis = vonG(g + 1);
      const G = { g, art, runde, von, bis, pfad: [], koerper: [], fest: [] };
      let vz = z() < 0.5 ? -1 : 1, s = von + (g ? 1.75 : 1.5), i = 0;
      const teil = (x) => (x - von) / (bis - von);
      G.pfad.push({ s: von, q: 0 });
      while (s < bis - 1.25) {
        const D = g + teil(s), n = G.pfad.length;
        // Eine Kette aus Trümmern; vor einer geschlossenen ist Platz für einen ganzen Umlauf.
        const kette = g > 1 && art !== 5 && (art === 1 ? n % 3 === 2 : n === 4 || (g > 3 && n === 7)), wand = kette && g >= KETTE_ZU; if (kette) s += g === KETTE_ZU && n === 4 ? 0.6 : 0.3;
        const q = wand ? 0 : vz * (kette ? 0.16 : Math.min(0.46, Math.max(mischt(0.12, 0.29, D), spitzeVon(D) + 0.17) * (0.92 + 0.16 * z())));
        G.pfad.push({ s, q, D, nr: n, kette, wand, luecke: kette && !wand ? mischt(0.25, 0.19, D - 2) : 0 });
        // Zweimal dieselbe Seite kommt erst später vor.
        if (!wand && !(g > 1 && z() < 0.12)) vz = -vz;
        s += (D < 3 ? mischt(1.36, 0.94, D / 3) : 0.94) * (0.94 + 0.12 * z()) * (art === 5 ? 1.2 : 1);
        i += 1;
      }
      G.pfad.push({ s: bis, q: 0 });
      let id = g * 1000;
      const fels = (fs, fq, r, extra) => { const b = { id: id += 1, art: ART.FELS, s: fs, q: fq, r, vs: 0, vq: 0, dreh: z() * TAU, wd: (z() - 0.5) * 1.6, bild: Math.floor(z() * 64), t: 0, schnell: 0, ...extra }; G.koerper.push(b); return b; };
      const frei = (fs, fq, abstand) => { const a = fq - weg(G, fs); return (a < 0 ? -a : a) > abstand; };
      const voll = (fs, fq, r) => G.koerper.some((b) => { const a = b.s - fs, c = b.q - fq, m = b.r + r; return a * a + c * c < m * m; });
      const tore = G.pfad.slice(1, -1);
      tore.forEach((P, k) => {
        const seite = P.q < 0 ? -1 : 1, D = P.D;
        // Was dieser Ort Eigenes hat
        if (P.kette) {
          const n = 14; for (let j = 0; j < n; j += 1) { const wo = -0.61 + 1.22 * j / (n - 1), ab = wo - P.q; if ((ab < 0 ? -ab : ab) < P.luecke) continue; fels(P.s + (z() - 0.5) * 0.05, wo + (z() - 0.5) * 0.014, 0.04 + 0.012 * z(), { leicht: 1, wand: g + 1, offen: P.wand ? 0 : 1 }); }
          return;
        }
        // Der Riegel: Er ragt vom Rand herein bis zur Spitze, und um die schwingt man
        // herum. Am Anfang reicht er kaum ins Bild, bald über die Mitte hinaus.
        const spitze = spitzeVon(D), sq = (q) => seite * q;
        if (art === 3) {
          // Wracks: Rümpfe statt Felsen, einmal schräg, einmal gerade.
          const schraeg = (z() - 0.5) * 0.4; G.fest.push({ art: "wrack", s: P.s + schraeg * 0.2, q: sq(spitze - 0.13), s2: P.s + schraeg, q2: sq(-0.78), r: 0.07, bild: Math.floor(z() * 64) });
        } else if (art === 2 && k % 2 === 0) {
          // Eine Sonne, aus der Flammen quer über den Weg schlagen.
          const r = 0.32 + 0.04 * z(), lang = mischt(0.42, 0.62, (D - 2) / 5) + (runde ? 0.06 : 0);
          G.fest.push({ art: "sonne", s: P.s, q: sq(-0.1 - r), r, dauer: mischt(3.9, 2.6, (D - 2) / 6), phase: k === 0 ? 0.1 : z(), lang, neig: (z() - 0.5) * 0.24, bild: k });
        } else if (art === 4 && k % 2 === 0) {
          G.fest.push({ art: "pulsar", s: P.s + 0.1, q: sq(-0.5), r: 0.05, phase: z() * TAU, dreh: (z() < 0.5 ? -1 : 1) * mischt(0.85, 1.5, (D - 4) / 7), lang: mischt(0.78, 1.02, (D - 4) / 7) });
        } else {
          // Ein grosser Brocken und, wenn dahinter noch Platz ist, ein zweiter bis zum Rand.
          const r1 = mischt(0.12, 0.21, D) + 0.04 * z(), m1 = spitze - r1; fels(P.s + (z() - 0.5) * 0.1, sq(m1), r1);
          const luft = m1 - r1 + 0.66; if (luft > 0.1) { const r2 = Math.min(0.19, luft * 0.5 + 0.03); fels(P.s + (z() - 0.5) * 0.24, sq(m1 - r1 - r2 + 0.02), r2); }
          // Später steht auch aussen etwas.
          if (D > 3 && z() < mischt(0.15, 0.7, (D - 3) / 6)) { const r3 = 0.05 + 0.035 * z(); fels(P.s + (z() - 0.5) * 0.3, sq(0.6), r3); }
        }
        if ((art === 3 && k % 2 === 1) || (runde > 0 && art !== 5 && k % 4 === 1)) {
          G.koerper.push({ id: id += 1, art: ART.DROHNE, s: P.s + 0.5, q: sq(-0.4), r: 0.026, vs: 0, vq: 0, dreh: z() * TAU, wd: 0.6, bild: 0, t: 0, schnell: 0, wach: 0, leicht: 1 });
        }
      });
      // Streugut: klein, weit genug neben dem Weg, je später, desto dichter
      const dichte = g === 0 ? 0.8 : art === 5 ? 1 : art === 1 ? 1.5 : art === 3 ? 0.7 : 1, menge = Math.round((bis - von - 3) * mischt(0.35, 0.9, g / 8) * dichte);
      for (let k = 0, v = 0; k < menge && v < menge * 6; v += 1) {
        const fs = von + 1.9 + z() * (bis - von - 3.2), fq = (z() - 0.5) * 1.1, r = 0.018 + 0.03 * z() * z(); const D = g + teil(fs);
        if (tore.some((P) => P.kette && fs > P.s - 1.1 && fs < P.s + 0.35) || !frei(fs, fq, (D < 1 ? 0.32 - 0.09 * D : mischt(0.23, 0.15, D / 9)) + r) || voll(fs, fq, r + 0.05)) continue;
        const lahm = D < 1 ? 0 : mischt(0.01, 0.055, D / 8); fels(fs, fq, r, { leicht: 1, vs: (z() - 0.5) * lahm, vq: (z() - 0.5) * lahm }); k += 1;
      }
      // Ein Komet quer durchs Bild: ab dem zweiten Durchgang, im Nebel und beim Mond
      if (runde > 0 && art < 2) for (const P of tore.filter((_, k) => k % 3 === 2)) { const v = P.q > 0 ? 1 : -1; G.koerper.push({ id: id += 1, art: ART.KOMET, s: P.s + 0.9, q: -v * 0.75, r: 0.03, vs: -0.28, vq: v * 0.3, dreh: 0, wd: 2, bild: 0, t: 0, schnell: 1, leicht: 1 }); }
      G.koerper.sort((a, b) => a.s - b.s || a.id - b.id); G.fest.sort((a, b) => a.s - b.s);
      W.gebiete[g] = G; return G;
    }
    // Der gedachte Weg: von Tor zu Tor geradeaus, an jedem ein Schwung.
    function weg(G, s) {
      const P = G.pfad; let i = 1; while (i < P.length - 1 && P[i].s < s) i += 1;
      const a = P[i - 1], b = P[i]; return a.q + (b.q - a.q) * clamp((s - a.s) / (b.s - a.s), 0, 1);
    }
    const gVon = (s) => (s < K.ERSTES ? 0 : 1 + Math.floor((s - K.ERSTES) / K.LANG));
    const tempoVon = (g, s) => { const D = g + (s - vonG(g)) / (vonG(g + 1) - vonG(g)); return K.TEMPO + 0.4 * (1 - 1 / (1 + D / 9)) + (D > 5 ? (D - 5) * 0.16 : 0); };

    // -----------------------------------------------------------------------
    // Ein Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(W) {
      const S = {
        W, tick: 0, zeit: 0, z: 1, aus: false, grund: "", g: 0,
        s: 0.02, q: 0.06, vs: 0.4, vq: 0, weitest: 0.02,
        loch: { an: false, s: 0, q: 0, zs: 0, zq: 0, m: 0, t: 0, u: 0, k: 0, r: K.R0, satt: 0, d: 9 },
        durch: 0, front: -9, wellen: 0, wellenAb: 0, traegt: 0, koerper: [], fest: [], naechst: 0, naechstF: 0, geladen: -1,
        strecke: 0, bonus: 0, boni: 0, uhr: K.UHR, schub: 0, punkte: 0, verschluckt: 0, zerrissen: 0, bogen: 0, gewinn: 0, streift: 0, wucht: 0, glueht: false, bricht: 0, brueche: 0, umlaeufe: 0, ereignis: [],
      };
      const vz = gebiet(W, 0).pfad[1].q > 0 ? 1 : -1; S.q = -vz * 0.05; S.vq = -vz * 0.13; S.vs = wurzel(K.TEMPO * K.TEMPO - S.vq * S.vq);
      laden(S); return S;
    }
    const melde = (S, art, w) => { S.ereignis.push({ art, ...w }); };
    // Was in Reichweite kommt, wird lebendig.
    function laden(S) {
      const bis = S.s + K.VORRAT;
      for (let g = Math.max(0, S.geladen); vonG(g) < bis; g += 1) {
        if (g > S.geladen) { S.geladen = g; S.naechst = 0; S.naechstF = 0; }
        const G = gebiet(S.W, g);
        while (S.naechst < G.koerper.length && G.koerper[S.naechst].s < bis) { S.koerper.push({ ...G.koerper[S.naechst] }); S.naechst += 1; }
        while (S.naechstF < G.fest.length && G.fest[S.naechstF].s < bis) { S.fest.push({ ...G.fest[S.naechstF], g }); S.naechstF += 1; }
        if (S.naechst < G.koerper.length || S.naechstF < G.fest.length) break;
      }
    }
    // Eine Handlung. p: { s, q } im Raster.
    function tu(S, art, s = 0, q = 0) {
      if (S.aus) return false; const L = S.loch;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (S.durch) return false;
      if (art === TU.AUF) { L.an = true; L.s = L.zs = s / RASTER; L.q = L.zq = q / RASTER;
        // Nie auf dem Schiff selbst: Es rückt so weit ab, dass man noch wegkommt.
        { let a = L.s - S.s, b = L.q - S.q, d = wurzel(a * a + b * b); if (d < K.ABSTAND) { if (d < 0.01) { const v = wurzel(S.vs * S.vs + S.vq * S.vq) || 1, k = S.q > 0 ? -1 : 1; a = -S.vq / v * k; b = S.vs / v * k; d = 1; } L.s = L.zs = S.s + a / d * K.ABSTAND; L.q = L.zq = S.q + b / d * K.ABSTAND; } }
        L.t = 0; L.u = 0; L.k = 0; L.m = 0; L.r = K.R0; L.satt = 0; S.bogen = 0; S.gewinn = 0; S.streift = 0; melde(S, "auf", { s: L.s, q: L.q }); return true; }
      if (art === TU.ZIEH && L.an) { L.zs = s / RASTER; L.zq = q / RASTER; return true; }
      if (art === TU.ZU && L.an) { zu(S); return true; }
      return false;
    }
    function zu(S) { const L = S.loch; if (!L.an) return; L.an = false; L.k = 0;
      // Beim Loslassen schleudert es: je weiter herum, desto kräftiger.
      const wurf = K.WURF * mischt(0.2, 1, S.weitest / 14) * clamp((S.bogen - 2.2) / 1.8, 0, 1), v = wurzel(S.vs * S.vs + S.vq * S.vq) || 1, f = Math.max(v, Math.min(tempoVon(S.g, S.s) * (1 + S.schub) * K.SCHNELL, K.TEMPOMAX, v * (1 + wurf))) / v; S.vs *= f; S.vq *= f;
      melde(S, "zu", { wurf, s: L.s, q: L.q, r: L.r, schub: S.gewinn, bogen: S.bogen, glueht: S.glueht }); S.gewinn = 0; }
    function ende(S, grund, wo) { if (S.aus) return; S.aus = true; S.grund = grund; zahlen(S); melde(S, "ende", { grund, ...wo }); }
    const zahlen = (S) => { S.punkte = Math.floor(S.strecke * K.PKT_STRECKE) + S.bonus; };
    // So viele Punkte je Sekunde (Zeit im Spiel: nahe am Loch läuft sie langsamer) verliert der Zähler einer Gegend.
    const uhrTakt = (g) => { const von = vonG(g), bis = vonG(g + 1); return K.UHR * K.LAHM * tempoVon(g, (von + bis) / 2) / (bis - von); };
    const schieben = (S, k) => { const vor = S.schub; S.schub = Math.min(K.SCHUB_MAX, S.schub + k); S.gewinn += S.schub - vor; };

    // Die Flamme einer Sonne: wie weit sie draussen ist (0 bis 1) und wo ihre
    // Punkte liegen. Ein Loch in der Nähe biegt sie zu sich.
    const FLAMME = 9;
    function flammeStand(F, zeit) { const u = zeit / F.dauer + F.phase, p = u - Math.floor(u); return { p, aus: p < 0.34 ? 0.14 * weich(p / 0.34) : p < 0.46 ? 0.14 + 0.86 * weich((p - 0.34) / 0.12) : p < 0.74 ? 1 : p < 0.9 ? 1 - weich((p - 0.74) / 0.16) : 0 }; }
    function flamme(F, zeit, L, raus) {
      const { aus, p } = flammeStand(F, zeit), sg = F.q < 0 ? 1 : -1;
      const bs = F.s + F.neig * 0.3, bq = F.q + sg * F.r * 0.93; let ts = F.s + F.neig * aus, tq = bq + sg * F.lang * aus, ms = (bs + ts) / 2 - F.neig * 0.5 * aus, mq = (bq + tq) / 2, zug = 0;
      if (L.m > 0.05 && aus > 0.02) {
        const a = L.s - ts, b = L.q - tq, d = wurzel(a * a + b * b); zug = L.m * clamp(1.55 - d / 0.3, 0, 0.96); ts += a * zug; tq += b * zug;
        ms += (L.s - ms) * zug * 0.45; mq += (L.q - mq) * zug * 0.45;
      }
      for (let i = 0; i < FLAMME; i += 1) { const u = i / (FLAMME - 1), v = 1 - u; raus[i * 2] = v * v * bs + 2 * u * v * ms + u * u * ts; raus[i * 2 + 1] = v * v * bq + 2 * u * v * mq + u * u * tq; }
      raus.aus = aus; raus.p = p; raus.zug = zug; return raus;
    }
    const flPunkte = new Array(FLAMME * 2).fill(0);
    const strecke2 = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const t = l > 1e-9 ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; const x = px - ax - dx * t, y = py - ay - dy * t; return x * x + y * y; };

    // Der Strahl des Pulsars. Er endet im Loch, wenn eines nahe genug an ihm liegt.
    function strahl(F, zeit, L, k, raus) {
      const w = F.phase + F.dreh * zeit + k * PI, cs = cosinus(w), cq = sinus(w); raus.cs = cs; raus.cq = cq; raus.lang = F.lang; raus.gebogen = 0;
      if (L.m > 0.4) { const a = L.s - F.s, b = L.q - F.q, vor = a * cs + b * cq, quer = a * cq - b * cs, qq = quer < 0 ? -quer : quer; if (vor > 0.04 && vor < F.lang && qq < 0.2 + L.r) { raus.lang = vor; raus.gebogen = 1; raus.quer = quer; } }
      return raus;
    }
    const strahlRaus = {};

    function schritt(S) {
      if (S.aus) return; S.tick += 1; const L = S.loch;
      if (S.durch) return schrittDurch(S);
      // --- das Loch
      L.m += ((L.an ? 1 : 0) - L.m) * (L.an ? 0.2 : 0.16); if (!L.an && L.m < 0.03) L.m = 0;
      // Das Loch steht sofort offen, seine Kraft wächst erst an: Antippen trägt fast
      // nichts, wer herumschwingen will, muss halten.
      if (L.an) { const v = wurzel(S.vs * S.vs + S.vq * S.vq); L.u += DT * Math.max(1, v / K.FLINK); const k = weich(L.u / K.ANLAUF); L.k = k * wurzel(k); }
      if (L.an && (L.zs !== L.s || L.zq !== L.q)) {
        const a = L.zs - L.s, b = L.zq - L.q, d = wurzel(a * a + b * b), k = Math.min(1, K.FOLGT * DT, K.ZUGMAX * DT / Math.max(1e-6, d)); L.s += a * k; L.q += b * k;
      }
      let rx = L.s - S.s, ry = L.q - S.q, r = wurzel(rx * rx + ry * ry); L.d = L.m > 0 ? r : 9;
      // Nahe am Rand läuft die Zeit langsamer.
      const rand = r - L.r, sollZ = 1 - L.m * (mischt(K.ZEIT, K.ZEIT2, S.weitest / 80) + mischt(K.ZEIT_R, K.ZEIT_R2, S.weitest / 80) * (1 - weich((rand - 0.045) / 0.12))); S.z += (sollZ - S.z) * 0.25;
      const dt = DT * S.z; S.zeit += dt;
      if (L.an) { L.t += dt; L.r = Math.min(K.RMAX, K.R0 + K.WUCHS * mischt(0.5, 1.1, S.weitest / 35) * L.t + L.satt); }
      // --- das Schiff
      S.schub *= 1 - K.SCHUB_AB * dt; S.uhr = Math.max(0, S.uhr - uhrTakt(S.g) * dt);
      const vG = tempoVon(S.g, S.s), h = dt / 2, sog = K.SOG + L.t * mischt(K.SOG_T, K.SOG_T2, S.weitest / 60), altS = S.s, altQ = S.q;
      for (let i = 0; i < 2; i += 1) {
        let vv = S.vs * S.vs + S.vq * S.vq, v = wurzel(vv);
        if (L.k > 0) {
          rx = L.s - S.s; ry = L.q - S.q; r = wurzel(rx * rx + ry * ry); const rr = r < 0.02 ? 0.02 : r, w = rr / K.WEIT, w4 = w * w * w * w;
          const a = L.k * (sog + K.SOG_R * weich(rr / K.SOG_W)) * vv / rr / (1 + w4); // Quer zur Fahrt lenkt der Sog voll, längs nur zum Teil: So schwingt das Schiff,
          // statt auf das Loch zuzustürzen.
          let as = rx / rr * a, aq = ry / rr * a; const laengs = (as * S.vs + aq * S.vq) / vv * (1 - K.LAENGS); as -= S.vs * laengs; aq -= S.vq * laengs; S.vs += as * h; S.vq += aq * h;
          // Die Bahn rundet sich: Was aufs Loch zu oder von ihm weg führt, verliert sich.
          { const e = (S.vs * rx + S.vq * ry) / rr, w0 = wurzel(S.vs * S.vs + S.vq * S.vq), f = K.RUND * L.k * h * weich(1.6 - rr / 0.3); S.vs -= rx / rr * e * f; S.vq -= ry / rr * e * f; const w1 = wurzel(S.vs * S.vs + S.vq * S.vq) || 1; S.vs *= w0 / w1; S.vq *= w0 / w1; }
          // Enge Bahnen reissen das Schiff mit.
          if (L.an && r < K.NAH) { const schub = K.SCHUB * L.k * (K.NAH - r) / K.NAH; S.vs += S.vs / v * schub * h; S.vq += S.vq / v * schub * h; }
        }
        // Der Schub zieht nach vorn: Voll wirkt er nur, wer auch vorwärts zielt.
        vv = S.vs * S.vs + S.vq * S.vq; v = wurzel(vv); const vorn = clamp(S.vs / v, 0, 1), v0 = vG * (1 + S.schub * vorn); let soll = v;
        if (v > K.TEMPOMAX) soll = K.TEMPOMAX; else soll = v + (v0 - v) * h * (L.k > 0.3 ? (v > v0 * 1.75 ? 1.2 : v < v0 ? 1.4 : 0.12) : v < v0 ? 2.4 : vorn < 0.5 ? K.FALSCH : 1.1);
        S.vs *= soll / v; S.vq *= soll / v;
        // Und er richtet die Bahn aus: Wer schnell ist, fliegt gerader und treibt nicht so rasch ab.
        if (S.schub > 0.05 && S.vs > 0 && !L.an) { S.vq -= (S.vq * K.GERADE + S.q * K.MITTE) * S.schub * h; const w = wurzel(S.vs * S.vs + S.vq * S.vq); S.vs *= soll / w; S.vq *= soll / w; }
        S.s += S.vs * h; S.q += S.vq * h;
      }
      if (L.m > 0) {
        rx = L.s - S.s; ry = L.q - S.q; r = wurzel(rx * rx + ry * ry); L.d = r;
        if (L.an) {
          const ax = altS - L.s, ay = altQ - L.q, k = (ax * -ry - ay * -rx) / Math.max(1e-4, r * r); const kk = k < 0 ? -k : k, vor = S.bogen; S.bogen += kk; if (L.k > 0.5) S.wucht = Math.min(K.WUCHT_MAX, S.wucht + kk / K.WUCHT * (1 + 0.6 * clamp((K.NAH - r) / K.NAH, 0, 1)));
          // Einmal ganz herum: ein Stoss nach vorn, und der Schub hält an.
          if (Math.floor(S.bogen / TAU) > Math.floor(vor / TAU)) { schieben(S, K.UM_SCHUB); S.vs *= 1 + K.UM_STOSS; S.vq *= 1 + K.UM_STOSS; S.umlaeufe += 1; melde(S, "umlauf", { s: L.s, q: L.q, r }); }
          // Knapp am Rand: je näher, desto mehr. Antippen genügt nicht, das Loch muss ziehen.
          { const n = 1 - (r - L.r) / K.NAH_AB; if (n > 0 && L.k > 0.6) { const p = Math.min(K.NAH_MAX - S.streift, K.NAH_SCHUB * n * n * kk); S.streift += p; schieben(S, p); } }
        }
        if (L.m > 0.45 && r < L.r + 0.006) return ende(S, "loch");
      }
      // Die Wucht: lädt beim Schwingen, verebbt danach.
      if (!L.an && S.wucht > 0) S.wucht = Math.max(0, S.wucht - K.WUCHT_AB * dt); if (S.bricht > 0) { S.bricht -= dt; if (S.bricht <= 0) { S.bricht = 0; S.glueht = false; S.wucht = 0; } }
      if (!S.glueht && S.wucht >= 1) { S.glueht = true; melde(S, "glut", { s: S.s, q: S.q }); } else if (S.glueht && S.wucht < K.WUCHT_AUS) { S.glueht = false; S.wucht = 0; melde(S, "kalt", {}); }
      if (S.s > S.weitest) { const w = S.s - S.weitest; S.strecke += w; S.weitest = S.s; }
      if (S.q > K.RAND || S.q < -K.RAND) return ende(S, "seite");
      if (S.s < S.weitest - K.ZURUECK) return ende(S, "zurueck");
      if (S.g % 6 === 5) welle(S, dt); else S.front = -9;
      // --- die Welt
      laden(S); koerperSchritt(S, dt); if (S.aus) return undefined;
      festSchritt(S); if (S.aus) return undefined;
      // --- das Wurmloch am Ende des Gebiets
      if (S.s >= vonG(S.g + 1) - 0.1) { zu(S); L.m = 0; S.durch = 1; S.koerper = S.koerper.filter((b) => b.s > S.s + 0.6); S.fest = S.fest.filter((f) => f.s > S.s + 0.6); { const b = Math.floor(S.uhr); S.bonus += b; S.boni += 1; melde(S, "ring", { g: S.g + 1, bonus: b }); } }
      zahlen(S); return undefined;
    }
    // Die Druckwelle der Supernova: Sie kommt von hinten, holt einen ein und trägt
    // ein Stück weit mit. Wer auf ihr reitet, ist schnell – und muss schneller lenken.
    function welle(S, dt) {
      const G = gebiet(S.W, S.g);
      if (S.front < -8) { S.traegt = 0; if (S.wellen < 3 && S.weitest > G.von + 1.2 + S.wellen * 4.1) { S.wellen += 1; S.front = S.weitest - 1.7; S.wellenAb = S.weitest; melde(S, "welle", { nr: S.wellen }); } return; }
      const vor = S.front; S.front += 1.12 * dt; let d = S.s - S.front;
      if (d < 0.05 && !S.loch.an) S.front = S.s - 0.05, d = 0.05;
      if (d < 0.3 && d > -0.6) { if (!S.traegt) melde(S, "getragen", {}); S.traegt = 1; const v = S.vs; if (v < 1.02) S.vs += (1.02 - v) * 2.6 * dt; S.vq *= 1 - 0.5 * dt; }
      for (const b of S.koerper) if (b.s > vor && b.s <= S.front) { b.vs += 0.3; b.vq += b.q * 0.35; b.wd *= 2; }
      if (S.front > S.wellenAb + 2.6) { S.front = -9; S.traegt = 0; melde(S, "verebbt", {}); }
    }
    // Durchs Wurmloch: Das Schiff wird in die Mitte gezogen und fliegt gerade weiter.
    function schrittDurch(S) {
      S.durch += 1; S.z += (1 - S.z) * 0.2; S.zeit += DT; S.schub *= 0.96; /* jede Gegend beginnt ruhig */ const v = tempoVon(S.g + 1, S.s) * 0.95, k = 0.07;
      S.vs += (v - S.vs) * k; S.vq += (-S.q * 2.2 - S.vq) * k; S.s += S.vs * DT; S.q += S.vq * DT; if (S.s > S.weitest) { S.strecke += S.s - S.weitest; S.weitest = S.s; }
      laden(S);
      if (S.durch > K.DURCH) { S.durch = 0; S.g += 1; S.uhr = K.UHR; S.front = -9; S.wellen = 0; S.traegt = 0; const P = gebiet(S.W, S.g).pfad[1]; S.vq = (P.q > 0 ? -1 : 1) * (S.g < 3 ? 0.03 : 0.1); /* ein Schubs auf den ersten Brocken zu; in den ersten Gegenden kaum */ melde(S, "gebiet", { g: S.g }); }
      zahlen(S);
    }
    function trifft(S, r) { const a = r + K.SCHIFF; return a * a; }
    function koerperSchritt(S, dt) {
      const L = S.loch, B = S.koerper, hinten = Math.max(S.weitest - 1.35, S.front > -8 ? S.front - 0.1 : -9); let weg_ = false, schnelle = 0;
      for (let i = 0; i < B.length; i += 1) {
        const b = B[i]; b.t += dt;
        if (L.m > 0) {
          const a = L.s - b.s, c = L.q - b.q, d2 = a * a + c * c, d = wurzel(d2);
          if (d < 0.75) {
            const f = L.m * (b.wand ? 0.05 : b.leicht ? 0.17 : 0.02) * (0.6 + L.r * 8) / (d2 + 0.012); b.vs += a / d * f * dt; b.vq += c / d * f * dt; b.wd += (d < 0.2 ? 3 : 0) * dt;
            if (L.an && d < L.r + (b.leicht ? b.r * 0.5 + 0.022 : b.r * 0.2)) { schlucken(S, b); weg_ = true; continue; }
            // Grosses zerreisst, bevor es hineinfällt.
            if (L.an && !b.leicht && b.art === ART.FELS && d < L.r + b.r * 1.02 + 0.012 && (b.zerrt = (b.zerrt || 0) + dt) > 0.16 + Math.max(0, b.r - 0.08) * 4) { zerreisse(S, b, a, c, d); weg_ = true; continue; }
          }
        }
        if (b.art === ART.DROHNE) drohne(S, b, dt);
        const v2 = b.vs * b.vs + b.vq * b.vq; if (v2 > 1.7) { const k = wurzel(1.7 / v2); b.vs *= k; b.vq *= k; }
        if (b.vs || b.vq) { b.s += b.vs * dt; b.q += b.vq * dt; if (b.art !== ART.KOMET) { const br = 1 - 0.35 * dt; b.vs *= br; b.vq *= br; } }
        b.dreh += b.wd * dt; b.schnell = b.art === ART.KOMET || v2 > 0.06 ? 1 : 0; schnelle += b.schnell;
        if (b.s < hinten || b.q > 1.2 || b.q < -1.2) { b.tot = 1; weg_ = true; continue; }
        { const a = b.s - S.s, c = b.q - S.q; if (a * a + c * c < trifft(S, b.r * 0.86 + (S.glueht && b.leicht ? 0.012 : 0))) { if (S.glueht && b.leicht && b.art !== ART.KOMET) { durchbruch(S, b); weg_ = true; continue; } ende(S, b.art === ART.DROHNE ? "drohne" : b.art === ART.KOMET ? "komet" : "fels", { id: b.id }); return; } }
      }
      // Geschleudertes trifft anderes: Beide zerspringen.
      if (schnelle) for (let i = 0; i < B.length; i += 1) {
        const b = B[i]; if (b.tot || !b.schnell) continue;
        for (let j = 0; j < B.length; j += 1) {
          if (i === j) continue; const c = B[j]; if (c.tot || (c.schnell && j < i)) continue; if (b.stamm && b.stamm === c.stamm) continue;
          const x = b.s - c.s, y = b.q - c.q, m = (b.r + c.r) * 0.82; if (x * x + y * y > m * m) continue;
          const ux = b.vs - c.vs, uy = b.vq - c.vq; if (ux * ux + uy * uy < 0.05) continue;
          weg_ = true; const nah = c.s < S.weitest + 1.9; if (c.leicht || c.r < b.r * 1.8) c.tot = 1; else { c.vs += b.vs * 0.12; c.vq += b.vq * 0.12; } b.tot = 1;
          if (nah) melde(S, "bumm", { s: (b.s + c.s) / 2, q: (b.q + c.q) / 2, r: Math.max(b.r, c.r), drohne: c.art === ART.DROHNE || b.art === ART.DROHNE }); break;
        }
      }
      for (const f of S.fest) if (f.art === "wrack") for (const b of B) { if (b.tot || !b.schnell) continue; const m = f.r + b.r * 0.7; if (strecke2(b.s, b.q, f.s, f.q, f.s2, f.q2) < m * m) { b.tot = 1; weg_ = true; melde(S, "bumm", { s: b.s, q: b.q, r: b.r, drohne: b.art === ART.DROHNE }); } }
      if (weg_) S.koerper = B.filter((b) => !b.tot);
      if (S.neu && S.neu.length) { S.koerper.push(...S.neu); S.neu.length = 0; }
    }
    // Glühend durch den Fels: Der erste Treffer verbraucht die Wucht, sie reicht aber
    // noch für alles, was unmittelbar dahinter liegt. Was daneben steht, stiebt weg.
    function durchbruch(S, b) {
      b.tot = 1; const v = wurzel(S.vs * S.vs + S.vq * S.vq) || 1, es = S.vs / v, eq = S.vq / v, gross = b.wand || !b.leicht || b.art === ART.DROHNE;
      if (gross) { if (!S.bricht) { S.bricht = 0.34; S.brueche += 1; } } else S.wucht = Math.max(K.WUCHT_AUS + 0.05, S.wucht - 0.12);
      melde(S, "durchbruch", { s: b.s, q: b.q, r: b.r, gross, wand: !!b.wand && !b.offen, bild: b.bild, id: b.id, drohne: b.art === ART.DROHNE });
      if (gross) for (const c of S.koerper) { if (c.tot || c === b || (!c.leicht && c.art === ART.FELS)) continue; const x = c.s - S.s, y = c.q - S.q, d = wurzel(x * x + y * y); if (d > 0.26) continue; const f = (0.26 - d) / 0.26, u = x * -eq + y * es, sg = u < 0 ? -1 : 1; c.vs += (es * 0.9 + -eq * sg * 0.7) * f; c.vq += (eq * 0.9 + es * sg * 0.7) * f; c.wd += sg * 6 * f; }
    }
    function schlucken(S, b) {
      b.tot = 1; const L = S.loch; L.satt += b.r * 0.045; S.verschluckt += 1;
      melde(S, "schluck", { s: b.s, q: b.q, r: b.r, was: b.art, bild: b.bild, id: b.id });
    }
    function zerreisse(S, b, a, c, d) {
      b.tot = 1; S.zerrissen += 1; melde(S, "riss", { s: b.s, q: b.q, r: b.r, bild: b.bild, id: b.id });
      // Vier Brocken: zwei fallen hinein, zwei fliegen seitlich davon.
      S.neu ||= []; const ux = a / d, uy = c / d;
      for (let i = 0; i < 4; i += 1) { const k = i < 2 ? 0 : i === 2 ? 1 : -1, t = i === 0 ? 0.3 : i === 1 ? -0.3 : k; S.neu.push({ id: b.id * 10 + i + 1e6, stamm: b.id, art: ART.FELS, s: b.s - uy * t * b.r * 0.6, q: b.q + ux * t * b.r * 0.6, r: b.r * (i < 2 ? 0.34 : 0.42), vs: b.vs + (k ? -uy * k * 0.5 - ux * 0.12 : ux * 0.3), vq: b.vq + (k ? ux * k * 0.5 - uy * 0.12 : uy * 0.3), dreh: b.dreh + i, wd: 3 - i * 2, bild: b.bild + i + 1, t: 0, schnell: 1, leicht: 1 }); }
    }
    // Eine Wächterdrohne schläft, bis jemand nahe kommt; dann blinkt sie und jagt.
    function drohne(S, b, dt) {
      const a = S.s - b.s, c = S.q - b.q, d = wurzel(a * a + c * c);
      if (!b.wach) { if (d < 0.78) { b.wach = 0.01; melde(S, "wach", { s: b.s, q: b.q }); } return; }
      b.wach += dt; if (b.wach < 0.85) return;
      const L = S.loch; if (L.m > 0.3) { const x = L.s - b.s, y = L.q - b.q; if (x * x + y * y < 0.09) return; }
      const v = tempoVon(S.g, S.s) * 0.86, k = 1.9 * dt; b.vs += (a / d * v - b.vs) * k; b.vq += (c / d * v - b.vq) * k; if (b.wach > 7) { b.tot = 1; melde(S, "bumm", { s: b.s, q: b.q, r: b.r }); }
    }
    function festSchritt(S) {
      const L = S.loch, F = S.fest; let weg_ = false;
      for (const f of F) {
        if (f.s < S.weitest - 2) { weg_ = true; f.tot = 1; continue; }
        const nah = f.s - S.s < 1.9 && f.s - S.s > -1.9; if (!nah) continue;
        if (f.art === "wrack") { if (strecke2(S.s, S.q, f.s, f.q, f.s2, f.q2) < trifft(S, f.r * 0.92)) return ende(S, "wrack"); } else if (f.art === "sonne") {
          const a = S.s - f.s, c = S.q - f.q; if (a * a + c * c < trifft(S, f.r * 0.95)) return ende(S, "sonne");
          const P = flamme(f, S.zeit, L, flPunkte), dick = 0.012 + 0.018 * P.aus;
          if (P.aus > 0.2) for (let i = 0; i < FLAMME - 1; i += 1) if (strecke2(S.s, S.q, P[i * 2], P[i * 2 + 1], P[i * 2 + 2], P[i * 2 + 3]) < trifft(S, dick)) return ende(S, "flamme");
          if (P.zug > 0.75 && P.aus > 0.8 && !f.getrunken) { f.getrunken = 1; melde(S, "trunk", { s: L.s, q: L.q }); } if (P.aus < 0.05) f.getrunken = 0;
          if (P.aus > 0.2 && !f.laut) { f.laut = 1; melde(S, "flamme", { s: f.s, q: f.q }); } else if (P.aus < 0.05) f.laut = 0;
        } else if (f.art === "pulsar") {
          const a = S.s - f.s, c = S.q - f.q; if (a * a + c * c < trifft(S, f.r)) return ende(S, "pulsar");
          for (let k = 0; k < 2; k += 1) {
            const R = strahl(f, S.zeit, L, k, strahlRaus), vor = a * R.cs + c * R.cq; let quer = a * R.cq - c * R.cs; if (quer < 0) quer = -quer;
            if (vor > 0.05 && quer < 0.12 && !f.vorbei) { f.vorbei = 1; melde(S, "strahl", { s: S.s, q: S.q }); } else if (k === 1 && f.vorbei && quer > 0.3) f.vorbei = 0;
            if (vor > 0.05 && vor < R.lang && quer < 0.02 + K.SCHIFF) return ende(S, "strahl");
            if (R.gebogen && vor > 0 && quer < 0.16 && !f.getrunken) { f.getrunken = 1; melde(S, "trunk", { s: L.s, q: L.q, strahl: 1 }); } if (f.getrunken && !L.an) f.getrunken = 0;
          }
        }
      }
      if (weg_) S.fest = F.filter((f) => !f.tot); return undefined;
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: Er denkt ein Stück voraus und spielt mit einer Hand,
    // die sich verspätet und danebengreift – je nach Güte.
    // -----------------------------------------------------------------------
    const GUETE = {
      neuling: { hand: 0.06, takt: 0.13, spaet: 0.3, sinn: 9, mind: 0.2, voraus: 0.75, blick: 1.1, pause: 0.3 },
      geuebt: { hand: 0.03, takt: 0.065, spaet: 0.2, sinn: 6, mind: 0.2, voraus: 1.05, blick: 1.7, pause: 0.2 },
      koenner: { hand: 0.016, takt: 0.034, spaet: 0.12, sinn: 4, mind: 0.2, voraus: 1.1, blick: 1.8, pause: 0.12, eile: 2 },
      // Derselbe Könner, aber auf Tempo: Er sucht enge Bahnen und ganze Umdrehungen.
      flink: { hand: 0.016, takt: 0.034, spaet: 0.12, sinn: 4, mind: 0.2, voraus: 1.1, blick: 1.8, pause: 0.12, eile: 0.4, rasch: 0.6 },
      vorfuehrung: { hand: 0, takt: 0.01, spaet: 0.1, sinn: 4, mind: 0.12, voraus: 1.1, blick: 1.8, pause: 0.3, eile: 0.5, rasch: 0.4 },
      perfekt: { hand: 0, takt: 0, spaet: 0.02, sinn: 3, mind: 0.03, voraus: 1.3, blick: 2, pause: 0.06 },
    };
    function kopie(S, blick) { const L = S.loch; return { ...S, loch: { ...L }, koerper: S.koerper.filter((b) => b.s > S.s - 0.5 && b.s < S.s + blick).map((b) => ({ ...b })), fest: S.fest.filter((f) => f.s > S.s - 1.2 && f.s < S.s + blick + 0.4).map((f) => ({ ...f })), ereignis: [], neu: [], probe: true }; }
    function pilotNeu({ guete = "geuebt", saat = 1 } = {}) { const G = typeof guete === "string" ? { ...GUETE[guete] } : { ...GUETE.geuebt, ...guete }; return { G, z: wuerfel((saat * 7919 + 13) >>> 0), wart: 20, plan: null, haelt: 0 }; }
    const glocke = (z) => (z() + z() + z() - 1.5) * 1.15;
    // Ein Stück Zukunft: n Schritte weit, merkt sich in T.eng, wie nahe es an Fels vorbeigeht.
    function lauf(T, n) { for (let i = 0; i < n && !T.aus && !T.durch; i += 1) { schritt(T); T.ereignis.length = 0; { const x = T.q < 0 ? -T.q : T.q; if (x > T.aussen) T.aussen = x; } if (i % 4 === 0) for (const b of T.koerper) { if (T.glueht && b.leicht) continue; const x = b.s - T.s, y = b.q - T.q, d = wurzel(x * x + y * y) - b.r; if (d < T.eng) T.eng = d; } } }
    // Wie gut eine Zukunft T ist, die beim Stand S begann (n: Schritte bis hierher)
    function wert(S, T, G, ort, n) {
      if (T.aus) return -40 + n * 0.12 + (T.s - S.s);
      const Gb = gebiet(S.W, gVon(T.s)), ab = T.q - weg(Gb, T.s), v = wurzel(T.vs * T.vs + T.vq * T.vq), zq = T.q + T.vq / v * 0.3;
      // Wohin zeigt die Bahn, wenn man jetzt nichts mehr tut? Am nächsten Tor vorbei oder hindurch?
      let j = 1; while (j < Gb.pfad.length - 1 && Gb.pfad[j].s < T.s + 0.12) j += 1; const Z = Gb.pfad[j], fehlt = T.vs > 0.06 ? clamp(T.q + T.vq / T.vs * (Z.s - T.s) - Z.q, -0.7, 0.7) : 0.7, ziel = Z.wand ? 0 : (fehlt < 0 ? -fehlt : fehlt) * (G.ziel ?? 1.6);
      // Vor einer Wand zählt, ob das Schiff glüht.
      const wand = Z.wand && Z.s - T.s < 1.1 && T.vs > 0 && T.koerper.some((b) => b.wand && b.s > T.s) ? (T.glueht ? 1.6 : -2.6 * (1 - clamp((Z.s - T.s) / 1.1, 0, 1)) - 0.4 * (1 - T.wucht)) : 0;
      return (T.s - S.s) * 2.2 - ziel - Math.abs(ab) * (Z.wand ? 0.3 : 0.9) - Math.max(0, Math.abs(zq) - 0.36) * 6 + T.vs / v * 0.9 + (G.rasch /* Schub ist gewonnener Weg, jede Sekunde kostet */ ? ((T.schub - S.schub) / K.SCHUB_AB * 0.8 - (T.zeit - S.zeit)) * 2.2 * G.rasch * tempoVon(S.g, S.s) : 0) + wand - Math.max(0, (G.luft ?? 0.07) - T.eng) * 22 - Math.max(0, T.aussen - 0.54) * 10 - (ort ? G.faul ?? 1 : 0) - n / HZ * (G.eile ?? 1.2);
    }
    // Hält das Loch und schaut an jeder Stelle aus «halten» nach, was wird, wenn man
    // dort loslässt: ein Durchgang für alle Haltezeiten.
    function zweige(S, G, ort, halten, nach) {
      const T = kopie(S, G.blick); T.eng = 1; T.aussen = 0; if (ort) { T.loch.an = false; tu(T, TU.AUF, ort[0], ort[1]); } const raus = []; let n = 0;
      for (const h of halten) {
        const z = Math.round(h * HZ); lauf(T, z - n); n = z; if (T.aus || T.durch) { raus.push(wert(S, T, G, ort, n)); if (T.aus) break; continue; }
        const X = { ...T, loch: { ...T.loch }, koerper: T.koerper.filter((b) => !b.tot).map((b) => ({ ...b })), fest: T.fest.map((f) => ({ ...f })), ereignis: [], neu: [] }, m = Math.round(nach * HZ); if (X.loch.an) tu(X, TU.ZU); const t0 = X.tick; lauf(X, m); raus.push(wert(S, X, G, ort, n + X.tick - t0));
      }
      return raus;
    }
    const HALTEN = [0.55, 0.7, 1, 1.4, 1.9, 2.5], NOCH = [0, 0.08, 0.18, 0.32, 0.55, 0.9];
    // Gibt die Handlungen dieses Schritts zurück: [{ art, s, q }]
    function pilot(S, P) {
      const raus = [], G = P.G, z = P.z; if (S.aus || S.durch) { P.plan = null; P.haelt = 0; P.uhr = 0; P.wart = Math.max(P.wart, 6); return raus; }
      if (S.loch.an) {
        if (P.haelt > 0) { P.haelt -= 1; if (!P.haelt) { raus.push({ art: TU.ZU, s: 0, q: 0 }); P.wart = Math.round(G.pause * HZ * (0.7 + 0.6 * z())); } return raus; }
        P.uhr = (P.uhr || 0) + 1; if (P.uhr % G.sinn) return raus;
        const sp = Math.max(1, Math.round((G.spaet * 0.45 + G.takt * glocke(z)) * HZ)), rest = P.planH - S.tick / HZ + P.ab / HZ - sp / HZ, noch = rest > 0.4 ? [0, 0.1, 0.25, rest - 0.15, rest, rest + 0.15].sort((x, y) => x - y) : NOCH, w = zweige(S, G, null, G.hoechst ? [sp / HZ] : noch.map((h) => h + sp / HZ), G.voraus); let b = 0; for (let i = 1; i < w.length; i += 1) if (w[i] > w[b] + 0.02) b = i;
        if (b === 0 && P.uhr < 0 && w.slice(1).some((x) => x > w[0] - 1.2)) b = 1; if (b === 0) P.haelt = sp; return raus;
      }
      if (P.plan) { P.plan.in -= 1; if (P.plan.in <= 0) { const p = P.plan; P.plan = null; raus.push({ art: TU.AUF, s: Math.round((p.s + S.s) * RASTER), q: Math.round((p.q + S.q) * RASTER) }); P.haelt = p.halten; P.planH = p.h; P.ab = S.tick; P.uhr = -Math.round(Math.max(G.mind, p.h * 0.6 - G.spaet * 0.45) * HZ); } return raus; }
      if (P.wart > 0) { P.wart -= 1; return raus; }
      // Wo bin ich, wenn die Hand unten ist?
      const T = kopie(S, G.blick + 0.4), sp = Math.round(G.spaet * HZ); for (let i = 0; i < sp && !T.aus; i += 1) { schritt(T); T.ereignis.length = 0; }
      if (T.aus || T.durch) { P.wart = 2; if (T.durch) return raus; }
      const B = T.aus ? kopie(S, G.blick + 0.4) : T, v = wurzel(B.vs * B.vs + B.vq * B.vq), es = B.vs / v, eq = B.vq / v;
      let best = zweige(B, G, null, [0], G.voraus)[0], wahl = null; const hl = G.hoechst ? [G.hoechst * 0.7, G.hoechst] : HALTEN;
      for (const sg of [-1, 1]) for (const d of [0.13, 0.19, 0.27]) {
        const hs = -eq * sg * d + es * 0.035, hq = es * sg * d + eq * 0.035, w = zweige(B, G, [Math.round((B.s + hs) * RASTER), Math.round((B.q + hq) * RASTER)], hl, G.voraus);
        for (let i = 0; i < w.length; i += 1) if (w[i] > best + 0.05) { best = w[i]; wahl = { hs: B.s + hs - S.s, hq: B.q + hq - S.q, h: hl[i] }; }
      }
      if (!wahl) { P.wart = Math.max(3, G.sinn); return raus; }
      // Die Hand zielt auf einen Ort im Bild; das Schiff fliegt derweil weiter.
      P.plan = { in: Math.max(1, Math.round((G.spaet + G.takt * glocke(z)) * HZ)), s: wahl.hs + G.hand * glocke(z) + S.s, q: wahl.hq + G.hand * glocke(z) + S.q, halten: G.hoechst ? Math.max(3, Math.round(G.hoechst * HZ)) : 0, h: wahl.h, fest: true };
      return raus;
    }
    // Der Plan nennt den Ort in der Welt, nicht neben dem Schiff.
    function pilotSchritt(S, P) { const l = pilot(S, P); for (const e of l) if (e.art === TU.AUF) { e.s = Math.round(P.zielS * RASTER); e.q = Math.round(P.zielQ * RASTER); } if (P.plan && P.plan.fest) { P.zielS = P.plan.s; P.zielQ = P.plan.q; P.plan.fest = false; } return l; }

    // Für die ersten Schwünge: wo sich ein Loch jetzt lohnt, und wann man loslässt.
    const RATG = { voraus: 0.95, blick: 1.5, luft: 0.12 };
    function rat(S0) {
      if (S0.durch) return null; const S = kopie(S0, 1.8); for (let i = 0; i < 24 && !S.aus; i += 1) { schritt(S); S.ereignis.length = 0; } if (S.aus || S.durch) return null;
      const v = wurzel(S.vs * S.vs + S.vq * S.vq), es = S.vs / v, eq = S.vq / v; let best = zweige(S, RATG, null, [0], RATG.voraus)[0] + 0.1, wahl = null;
      for (const sg of [-1, 1]) for (const d of [0.16, 0.21]) { const s = S.s - eq * sg * d + es * 0.03, q = S.q + es * sg * d + eq * 0.03; if (q > 0.55 || q < -0.55) continue; const w = zweige(S, RATG, [Math.round(s * RASTER), Math.round(q * RASTER)], [0.45, 0.7, 1, 1.4], RATG.voraus); w.forEach((x, i) => { if (x > best) { best = x; wahl = { s, q, h: i }; } }); }
      return wahl;
    }
    // Vor einer Wand: wo man einmal ganz herumschwingt, um hindurchzubrechen.
    function wandRat(S0) {
      if (S0.durch || S0.glueht) return null; const wo = S0.koerper.find((b) => b.wand && !b.offen && b.s > S0.s); if (!wo || wo.s - S0.s > 1.3 || wo.s - S0.s < 0.25) return null;
      const S = kopie(S0, 1.8); for (let i = 0; i < 24 && !S.aus; i += 1) { schritt(S); S.ereignis.length = 0; } if (S.aus || S.durch) return null;
      const v = wurzel(S.vs * S.vs + S.vq * S.vq), es = S.vs / v, eq = S.vq / v; let best = -15, wahl = null;
      for (const sg of [-1, 1]) for (const d of [0.15, 0.2]) { const s = S.s - eq * sg * d + es * 0.03, q = S.q + es * sg * d + eq * 0.03; if (q > 0.5 || q < -0.5) continue; const w = zweige(S, RATG, [Math.round(s * RASTER), Math.round(q * RASTER)], [1.9, 2.2, 2.5], RATG.voraus); w.forEach((x) => { if (x > best) { best = x; wahl = { s, q, wand: true }; } }); }
      return wahl;
    }
    function loslassen(S, wand) { if (wand && (!S.glueht || S.vs < 0.5 * wurzel(S.vs * S.vs + S.vq * S.vq))) return false; const w = zweige(S, RATG, null, wand ? [0.22, 0.32, 0.44, 0.6, 0.9] : [0.12, 0.2, 0.32, 0.5, 0.8], RATG.voraus); let b = 0; for (let i = 1; i < w.length; i += 1) if (w[i] > w[b] + 0.03) b = i; return b === 0; }

    return { rat, wandRat, loslassen, K, TU, HZ, ART, ORTE, RASTER, FLAMME, GUETE, wuerfel, neueWelt, gebiet, weg, vonG, gVon, tempoVon, neuerLauf, tu, schritt, flamme, flammeStand, strahl, pilotNeu, pilot: pilotSchritt, zweige, kopie, sinus, cosinus, weich, clamp, ende };
  })();
  // KERN-ENDE

  const host = document.getElementById("swl-stage");
  if (document.body.dataset.page !== "schwarzes-loch" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ, ART } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("blackHole");
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Wie man durch eine geschlossene Kette kommt, steht da, bis es einmal geklappt hat.
  const KETTE = "lernapp.schwarzesLoch.kette"; let ketteKann = false; try { ketteKann = localStorage.getItem(KETTE) === "1"; } catch { /* ohne Speicher eben jedes Mal */ }
  function ketteGelernt() { if (ketteKann) return; ketteKann = true; try { localStorage.setItem(KETTE, "1"); } catch { /* ohne Speicher eben jedes Mal */ } }

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.schwarzesLoch", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Die Schauplätze: Name, Licht und Farben
  // ---------------------------------------------------------------------------
  // licht: Richtung (nach vorn, quer, zum Betrachter) und Farbe; davon zwei.
  const SCHAU = [
    { bild: "nebel", name: "Sternennebel", hell: 0.8, dunst: [0.95, 0.5, 0.3], schatten: [0.2, 0.27, 0.34], l1: [0.55, -0.7, 0.5], f1: [1.5, 1.22, 0.95], l2: [-0.7, 0.6, 0.25], f2: [0.7, 0.32, 0.2], staub: [1, 0.72, 0.5] },
    { bild: "mond", name: "Zerbrochener Mond", hell: 0.86, dunst: [0.35, 0.5, 0.8], schatten: [0.13, 0.17, 0.27], l1: [0.35, -0.8, 0.45], f1: [1.35, 1.6, 1.95], l2: [0.6, 0.7, 0.2], f2: [0.95, 0.36, 0.1], staub: [0.65, 0.8, 1] },
    { bild: "sonnen", name: "Zwillingssonnen", hell: 0.72, dunst: [0.85, 0.2, 0.45], schatten: [0.3, 0.13, 0.22], l1: [-0.85, -0.1, 0.35], f1: [1.9, 1.5, 1.0], l2: [0.9, 0.2, 0.25], f2: [1.5, 0.3, 0.12], staub: [1, 0.55, 0.6] },
    { bild: "friedhof", name: "Friedhof der Schiffe", hell: 0.74, dunst: [0.35, 0.85, 0.7], schatten: [0.13, 0.25, 0.22], l1: [-0.1, -0.85, 0.4], f1: [1.25, 1.75, 1.5], l2: [0.7, 0.6, 0.1], f2: [0.2, 0.45, 0.4], staub: [0.6, 1, 0.85] },
    { bild: "pulsar", name: "Pulsar", hell: 0.68, dunst: [0.35, 0.25, 0.95], schatten: [0.17, 0.13, 0.36], l1: [0.8, -0.35, 0.4], f1: [0.95, 1.45, 2.1], l2: [-0.6, 0.7, 0.2], f2: [0.95, 0.25, 0.95], staub: [0.7, 0.65, 1] },
    { bild: "nova", name: "Supernova", hell: 0.68, dunst: [0.9, 0.3, 0.18], schatten: [0.26, 0.13, 0.2], l1: [-0.92, 0.05, 0.4], f1: [2.2, 1.6, 1.15], l2: [0.4, -0.8, 0.2], f2: [0.2, 0.75, 0.75], staub: [1, 0.7, 0.45] },
  ];
  const schau = (g) => SCHAU[((g % 6) + 6) % 6];

  // Der Bogen mit allen kleinen Dingen (bogen.webp, 2048 × 2048): x, y, Breite, Höhe
  const BOGEN = { drohne: [1756, 420, 203, 230], drohneaus: [6, 1083, 204, 230], eis: [1668, 764, 250, 235], ente: [389, 1083, 190, 210], fels0: [6, 420, 338, 332], fels1: [448, 6, 302, 338], fels10: [1056, 420, 338, 321], fels11: [1476, 1083, 338, 193], fels12: [356, 420, 338, 332], fels13: [706, 764, 338, 268], fels14: [6, 764, 338, 307], fels15: [1678, 6, 338, 334], fels2: [706, 420, 338, 330], fels3: [762, 6, 309, 338], fels4: [904, 1083, 338, 205], fels5: [356, 764, 338, 275], fels6: [1406, 420, 338, 313], fels7: [1328, 6, 338, 334], fels8: [1056, 764, 338, 260], fels9: [1083, 6, 233, 338], kaese: [1254, 1083, 210, 195], schiff: [6, 6, 430, 402], schirm: [1826, 1083, 210, 165], socke: [222, 1083, 155, 210], stern: [1406, 764, 250, 247], stuhl: [591, 1083, 160, 210], tasse: [6, 1852, 210, 156], uhr: [763, 1083, 129, 210], wal: [228, 1852, 300, 145], wrack0: [1027, 1325, 1009, 165], wrack1: [6, 1681, 1009, 159], wrack2: [6, 1325, 1009, 168], wrack3: [6, 1505, 1009, 164], wrack4: [1027, 1681, 1009, 157], wrack5: [1027, 1505, 1009, 163] };
  // Kantige Brocken für die grossen Felsen, Schieferplatten nur fürs Streugut
  const BROCKEN = [0, 2, 3, 6, 7, 10, 12, 14, 15, 9], PLATTEN = [8, 4, 13, 5, 11, 1, 12, 7, 10, 3];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit; angesparte Zeit für den nächsten Schritt
    halt: 0, ruck: 0, blitz: 0, neuling: false, schwuenge: 0, rat: null, ratUhr: 0,
    ansage: null, autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, promptEl = null, ladeEl = null, bereit = false, gl = null, G = null, glWeg = false;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  // U: Bildpunkte (CSS) je Bildhöhe; hinten/vorn: wie viel vom Weg hinter und vor der Mitte zu sehen ist
  const view = { cssW: 0, cssH: 0, dpr: 1, quer: true, U: 300, lang: 2, hinten: 0.6, vorn: 1.4, breit: 0.62, stufe: 1, gross: false };
  const cam = { s: 0, q: 0, zoom: 1, fest: 0, neig: 0, wx: 0, wy: 0 };
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let klSog = null, klAll = null;
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  function kulissenAn() { kulissenAus(); klAll = klang()?.kulisse?.("schwarzesloch.all", { laut: 0.8 }) || null; klSog = klang()?.kulisse?.("schwarzesloch.sog", { laut: 0 }) || null; }
  function kulissenAus() { klSog?.stop?.(); klAll?.stop?.(); klSog = klAll = null; }
  function kulissenTakt(S) {
    if (!klSog || !S) return; const L = S.loch, nah = L.m > 0 ? clamp(1 - (L.d - L.r) / 0.22, 0, 1) : 0;
    klSog.setze(nah); klSog.laut(state.endet ? 0 : L.m * (0.35 + 0.65 * nah));
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Staub (nur fürs Bild)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 420; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 });
  let teilZ = 0;
  function teil(s, q, vs, vq, leben, gr, f, o) {
    const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.s = s; p.q = q; p.vs = vs; p.vq = vq; p.max = p.leben = leben; p.gr = gr; p.r = f[0]; p.g = f[1]; p.b = f[2]; p.art = o?.art || 0; p.zieh = o?.zieh ?? 1; p.bremse = o?.bremse ?? 1.2; p.waechst = o?.waechst || 0; p.a = o?.a ?? 1; return p;
  }
  function funken(s, q, n, v, f, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = v * (0.25 + Math.random()); teil(s, q, Math.cos(w) * t + (o.vs || 0), Math.sin(w) * t + (o.vq || 0), zufallig(0.35, 1) * (o.leben || 1), zufallig(0.5, 1.2) * (o.gr || 0.008), f, { art: 1, ...o }); } }
  const HEISS = [1, 0.62, 0.25], WEISS = [1, 0.95, 0.85], EIS = [0.55, 0.85, 1], ROT = [1, 0.16, 0.08], GRAU = [0.55, 0.5, 0.46];
  // Staub im Raum: Er zeigt die Fahrt, und er zeigt den Sog – was nahe am Loch ist, kreist hinein.
  const STAUB = []; for (let i = 0; i < 110; i += 1) STAUB.push({ a: 0, b: 0, va: 0, vb: 0, t: 0.75 + 0.9 * Math.random() ** 2, gr: 0.0022 + 0.004 * Math.random() ** 3, an: 0 });
  function staubNeu(p, ganz) { p.a = ganz ? zufallig(-view.hinten - 0.1, view.vorn + 0.1) : view.vorn + 0.12; p.b = zufallig(-0.72, 0.72); p.va = p.vb = 0; p.an = ganz ? 1 : 0; }
  // Wellen in der Raumzeit: biegen das Bild kurz ringförmig
  const WELLEN = [{ s: 0, q: 0, r: 0, a: 0 }, { s: 0, q: 0, r: 0, a: 0 }, { s: 0, q: 0, r: 0, a: 0 }]; let wellZ = 0;
  function welle(s, q, a) { const w = WELLEN[wellZ]; wellZ = (wellZ + 1) % 3; w.s = s; w.q = q; w.r = 0.03; w.a = ruhig() ? a * 0.4 : a; }
  const BROECKEL = [];   // Splitter einer durchbrochenen Wand (nur fürs Bild)
  const RINGE = [];   // geschlossene Umläufe: ein Ring, der einmal aufleuchtet
  const SPUR = []; for (let i = 0; i < 46; i += 1) SPUR.push({ s: 0, q: 0, a: 0, h: 0 });
  let spurN = 0, spurUhr = 0; const STUECKE = [];
  let camAlt = 0;
  function schauTakt(dt, S) {
    const L = S.loch, dz = dt * (state.halt > 0 ? 0.1 : 1), sog = L.m > 0.02;
    for (const p of TEILE) {
      if (p.leben <= 0) continue; p.leben -= dz; const br = Math.max(0, 1 - p.bremse * dz); p.vs *= br; p.vq *= br;
      if (sog && p.zieh) { const a = L.s - p.s, b = L.q - p.q, d2 = a * a + b * b, d = Math.sqrt(d2) + 1e-6; if (d < 0.5) { const f = p.zieh * L.m * 0.09 / (d2 + 0.006), c = f * 0.55; p.vs += (a / d * f - b / d * c) * dz; p.vq += (b / d * f + a / d * c) * dz; if (d < L.r * 1.05) p.leben = Math.min(p.leben, 0.05); } }
      p.s += p.vs * dz; p.q += p.vq * dz; p.gr += p.waechst * dz;
    }
    const fahrt = cam.s - camAlt; camAlt = cam.s;
    for (const p of STAUB) {
      p.a -= fahrt * p.t; p.an = Math.min(1, p.an + dt * 1.5);
      if (sog) { const a = L.s - cam.s - p.a, b = L.q - p.b, d2 = a * a + b * b, d = Math.sqrt(d2) + 1e-6; if (d < 0.6) { const f = L.m * 0.1 / (d2 + 0.01), c = f * 0.7; p.va += (a / d * f - b / d * c) * dz; p.vb += (b / d * f + a / d * c) * dz; if (d < L.r * 1.1) { p.b = 9; } } }
      const br = 1 - 1.4 * dz; p.va *= br; p.vb *= br; p.a += p.va * dz; p.b += p.vb * dz;
      if (p.a < -view.hinten - 0.15 || p.b > 0.8 || p.b < -0.8 || p.a > view.vorn + 0.5) staubNeu(p, false);
    }
    for (const w of WELLEN) if (w.a > 0) { w.r += dz * 1.5; w.a -= dz * w.a * 2.6 + dz * 0.004; if (w.a < 0.001) w.a = 0; }
    for (const p of STUECKE) { p.s += p.vs * dz; p.q += p.vq * dz; p.dreh += p.wd * dz; p.t += dz; }
    if (!state.endet) { spurUhr += dz; if (spurUhr > 0.016) { spurUhr = 0; spurN = (spurN + 1) % SPUR.length; const p = SPUR[spurN], v = Math.hypot(S.vs, S.vq) || 1; p.s = S.s - S.vs / v * 0.07; p.q = S.q - S.vq / v * 0.07; p.a = 1; p.h = Math.max(clamp((v - 0.42) / 0.7, 0, 1), clamp(S.wucht, 0, 1)); p.g = S.glueht ? 1 : 0; } }
    for (const p of SPUR) p.a = Math.max(0, p.a - dz * 1.45); if (!L.an) for (const r of RINGE) r.t += dz; for (const p of BROECKEL) if (p.t < p.max) { p.s += p.vs * dz; p.q += p.vq * dz; p.dreh += p.wd * dz; p.t += dz; } state.wurf = Math.max(0, (state.wurf || 0) - dt * 2.2);
    state.ruck = Math.max(0, state.ruck - dt * 2.6); state.blitz = Math.max(0, state.blitz - dt * 3.2);
    const L0 = schau(S.g); if (S.front > -8 && Math.random() < dt * 60) teil(S.front - Math.random() * 0.12, zufallig(-0.6, 0.6), 0.9, 0, 0.7, 0.007, L0.staub, { art: 1, zieh: 0.3, bremse: 0.2 });
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const ruck = (k) => { if (!ruhig()) state.ruck = Math.max(state.ruck, k); };
  function ereignisse(S) {
    if (!S.ereignis.length) return; const laut = (s) => clamp(1.15 - Math.abs(s - S.s) * 0.4, 0.25, 1);
    for (const e of S.ereignis) {
      if (e.art === "auf") { welle(e.s, e.q, 0.018); if (!state.stumm) { state.oeffnet = state.zeit; ton("schwarzesloch.auf", {}, 60); kids()?.vibrate?.(6); } }
      else if (e.art === "zu") { welle(e.s, e.q, 0.02 + 0.05 * clamp(e.r * 6, 0, 1)); ton("schwarzesloch.los", { laut: 0.5 + 0.5 * clamp(Math.hypot(S.vs, S.vq) - 0.4, 0, 1), hoehe: 0.85 + 0.35 * clamp(Math.hypot(S.vs, S.vq) - 0.4, 0, 1) }, 60); if (!state.stumm && !state.demo) state.schwuenge += 1;
        // Aus einer weiten oder ganz engen Bahn wird man geschleudert: ein Stoss nach hinten, das Bild gibt nach.
        if (e.wurf > 0.03 || e.schub > 0.1) { const k = clamp(Math.max(e.wurf / K.WURF, e.schub * 1.7), 0, 1), v = Math.hypot(S.vs, S.vq) || 1; ruck(0.25 + 0.3 * k); state.wurf = k; kids()?.vibrate?.(Math.round(8 + 14 * k)); for (let i = 0; i < 26 * k; i += 1) { const t = zufallig(-0.9, 0.2); teil(S.s - S.vs / v * 0.05, S.q - S.vq / v * 0.05, S.vs * t + zufallig(-0.12, 0.12), S.vq * t + zufallig(-0.12, 0.12), zufallig(0.3, 0.8), 0.008, S.glueht ? HEISS : EIS, { art: 1, zieh: 0.3 }); } } }
      else if (e.art === "umlauf") { RINGE.push({ s: e.s, q: e.q, r: Math.max(0.08, e.r), t: 0 }); if (RINGE.length > 4) RINGE.shift(); welle(e.s, e.q, 0.03); state.umlauf = state.zeit; ton("schwarzesloch.auf", { hoehe: 1.5, laut: 0.7 }, 120); kids()?.vibrate?.(12); }
      else if (e.art === "glut") { state.glut = state.zeit; funken(S.s, S.q, 24, 0.45, WEISS, { gr: 0.008, vs: S.vs * 0.5, vq: S.vq * 0.5 }); ton("schwarzesloch.flamme", { laut: 0.55, hoehe: 1.45 }, 120); }
      else if (e.art === "kalt") funken(S.s, S.q, 6, 0.12, GRAU, { gr: 0.012, vs: S.vs * 0.3, vq: S.vq * 0.3 });
      else if (e.art === "durchbruch") {
        funken(e.s, e.q, e.gross ? 34 : 14, 0.8, HEISS, { gr: 0.009, vs: S.vs * 0.5, vq: S.vq * 0.5 }); funken(e.s, e.q, e.gross ? 22 : 8, 0.45, GRAU, { gr: 0.014, vs: S.vs * 0.3, vq: S.vq * 0.3 });
        for (let i = 0; i < (e.gross ? 7 : 3); i += 1) { const w = Math.random() * TAU, t = zufallig(0.12, 0.6); BROECKEL.push({ s: e.s + Math.cos(w) * e.r * 0.5, q: e.q + Math.sin(w) * e.r * 0.5, vs: S.vs * zufallig(0.4, 1) + Math.cos(w) * t, vq: S.vq * zufallig(0.4, 1) + Math.sin(w) * t, dreh: w, wd: zufallig(-9, 9), t: 0, max: zufallig(0.7, 1.5), r: e.r * zufallig(0.2, 0.5), n: PLATTEN[Math.floor(Math.random() * PLATTEN.length)] }); if (BROECKEL.length > 60) BROECKEL.shift(); }
        if (e.gross && state.zeit - (state.bruch || -9) > 0.3) { state.bruch = state.zeit; teil(e.s, e.q, 0, 0, 0.32, 0.09, WEISS, { waechst: 0.7, zieh: 0 }); welle(e.s, e.q, 0.055); ruck(0.95); if (!state.stumm) state.halt = 0.075; if (!ruhig()) state.blitz = Math.max(state.blitz, 0.45); ton("schwarzesloch.riss", { laut: 1, hoehe: 0.85 }, 0); ton("schwarzesloch.bumm", { laut: 1, hoehe: 0.8 }, 0); kids()?.vibrate?.([20, 20, 30]); if (e.wand && state.phase === "spiel" && !state.autopilot) ketteGelernt(); }
        else ton("schwarzesloch.bumm", { laut: 0.5, hoehe: 1.3 }, 50);
      }
      else if (e.art === "schluck") { funken(e.s, e.q, 7 + e.r * 160, 0.25, e.was === ART.KOMET ? EIS : HEISS, { gr: 0.007 }); ton("schwarzesloch.schluck", { laut: clamp(0.35 + e.r * 9, 0.3, 1), hoehe: clamp(1.35 - e.r * 7, 0.7, 1.35) }, 45); }
      else if (e.art === "riss") { funken(e.s, e.q, 30, 0.6, HEISS, { gr: 0.009 }); funken(e.s, e.q, 16, 0.35, GRAU, { gr: 0.012 }); welle(e.s, e.q, 0.03); ruck(0.35); ton("schwarzesloch.riss", { laut: laut(e.s) }, 70); kids()?.vibrate?.(14); }
      else if (e.art === "bumm") { funken(e.s, e.q, 26, 0.7, e.drohne ? ROT : HEISS, { gr: 0.009 }); funken(e.s, e.q, 12, 0.3, GRAU, { gr: 0.014 }); teil(e.s, e.q, 0, 0, 0.35, 0.05 + e.r, WEISS, { waechst: 0.5, zieh: 0 }); if (Math.abs(e.s - S.s) < 0.9) ruck(e.drohne ? 0.5 : 0.25); ton("schwarzesloch.bumm", { laut: laut(e.s) * (e.drohne ? 1 : 0.6), hoehe: e.drohne ? 0.9 : 1.15 }, 60); }
      else if (e.art === "trunk") ton("schwarzesloch.schluck", { hoehe: 1.5, laut: 0.7 }, 60);
      else if (e.art === "flamme") ton("schwarzesloch.flamme", { laut: laut(e.s) }, 200);
      else if (e.art === "strahl") ton("schwarzesloch.strahl", {}, 250);
      else if (e.art === "wach") ton("schwarzesloch.drohne", { laut: laut(e.s) }, 120);
      else if (e.art === "welle") ton("schwarzesloch.welle", {}, 500);
      else if (e.art === "getragen") { ruck(0.5); kids()?.vibrate?.([12, 30, 40]); }
      else if (e.art === "ring") { state.gab = e.bonus; if (e.bonus) zahl(`+${e.bonus}`, S.s + 0.2, S.q, 1.5); ton("schwarzesloch.ring", {}, 500); kids()?.vibrate?.(20); }
      else if (e.art === "gebiet") { if (!state.stumm) ansagen(schau(S.g).name); for (const w of WELLEN) w.a = 0; }
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  const ENDE_S = { loch: 2.5, seite: 1.7, zurueck: 1.7, fels: 2.0, wrack: 2.0, drohne: 2.0, komet: 2.0, sonne: 1.9, flamme: 1.9, strahl: 1.9, pulsar: 1.9, zeit: 0.06 };
  function schluss(S, e) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick / HZ; state.grund = e.grund; state.rat = null; finger.id = null;
    const g = e.grund; state.fall = { s: S.s, q: S.q, vs: S.vs, vq: S.vq, w: Math.atan2(S.vq, S.vs) };
    if (state.stumm) return;
    if (g === "loch") { ton("schwarzesloch.sturz", {}, 0); welle(S.loch.s, S.loch.q, 0.03); }
    else if (g === "seite" || g === "zurueck") ton("schwarzesloch.verloren", {}, 0);
    else if (g === "fels" || g === "wrack" || g === "drohne" || g === "komet") {
      ton("schwarzesloch.aufprall", {}, 0); ruck(1); state.blitz = ruhig() ? 0 : 0.7; state.halt = 0.09; funken(S.s, S.q, 46, 0.8, HEISS, { gr: 0.01, vs: S.vs * 0.3, vq: S.vq * 0.3 }); funken(S.s, S.q, 20, 0.4, WEISS, { gr: 0.006 }); teil(S.s, S.q, 0, 0, 0.5, 0.08, HEISS, { waechst: 0.4, zieh: 0 }); welle(S.s, S.q, 0.035);
      STUECKE.length = 0; for (let i = 0; i < 9; i += 1) { const w = Math.random() * TAU, v = zufallig(0.1, 0.42); STUECKE.push({ i, s: S.s, q: S.q, vs: S.vs * 0.25 + Math.cos(w) * v, vq: S.vq * 0.25 + Math.sin(w) * v, dreh: state.fall.w, wd: zufallig(-5, 5), t: 0 }); }
    } else { ton("schwarzesloch.verglueht", {}, 0); ruck(0.6); funken(S.s, S.q, 40, 0.5, g === "strahl" || g === "pulsar" ? EIS : HEISS, { gr: 0.009, vs: S.vs * 0.4, vq: S.vq * 0.4 }); welle(S.s, S.q, 0.025); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * (ENDE_S[g] || 2));
  }

  // ---------------------------------------------------------------------------
  // Schrift im Raum: Namen und Zahlen stehen in der Welt und biegen sich mit
  // ---------------------------------------------------------------------------
  const TAFEL_W = 1024, TAFEL_H = 448, ZAHLEN = []; let tafelC = null, tafelNeu = false, zahlZ = 0, ansageB = 1;
  function tafel() { if (!tafelC) { tafelC = document.createElement("canvas"); tafelC.width = TAFEL_W; tafelC.height = TAFEL_H; } return tafelC.getContext("2d"); }
  const schriftArt = () => getComputedStyle(host).fontFamily || "system-ui, sans-serif";
  function ansagen(text) {
    const x = tafel(); x.clearRect(0, 0, TAFEL_W, 126); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; let gr = 78; const worte = text.toUpperCase();
    do { gr -= 2; x.font = `300 ${gr}px ${schriftArt()}`; if ("letterSpacing" in x) x.letterSpacing = `${Math.round(gr * 0.22)}px`; } while (x.measureText(worte).width > TAFEL_W - 30 && gr > 20);
    ansageB = clamp(x.measureText(worte).width / TAFEL_W, 0.2, 1); x.fillText(worte, TAFEL_W / 2 + gr * 0.11, 64); if ("letterSpacing" in x) x.letterSpacing = "0px"; tafelNeu = true; state.ansage = { seit: state.zeit };
  }
  function zahl(text, s, q, gr) {
    if (state.stumm || state.demo) return; const i = zahlZ; zahlZ = (zahlZ + 1) % 12; const x = tafel(), px = (i % 4) * 256, py = 128 + Math.floor(i / 4) * 64; x.clearRect(px, py, 256, 64); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.font = `600 46px ${schriftArt()}`; x.fillText(text, px + 128, py + 33); tafelNeu = true; ZAHLEN[i] = { i, s, q, gr, seit: state.zeit };
  }

  // ---------------------------------------------------------------------------
  // Die Schattenrechner (Shader)
  // ---------------------------------------------------------------------------
  /*
   * Eine Formel biegt alles: Ein Punkt im Abstand d vom Loch erscheint im Abstand
   * θ = (d + √(d² + 4E²)) / 2, E ist der Einsteinring. Der Hintergrund, unendlich
   * weit weg, rechnet sie rückwärts (d = θ − E²/θ) und mit voller Kraft. Schiff,
   * Trümmer und Strahlen sind dem Loch nahe und biegen sich schwächer – alle mit
   * demselben Mass, vorwärts, an jeder Ecke ihres Netzes. Darum passen Bild und
   * Trefferflächen zusammen: Was sich im Bild berührt, berührt sich im Kern, und
   * verschluckt wird, was den schwarzen Rand berührt (kern: L.r).
   */
  const LINSE = `
uniform mat2 uM; uniform vec2 uO; uniform vec4 uLoch;
vec2 biege(vec2 p, float seite) { if (uLoch.z < 1e-4) return p; vec2 d = p - uLoch.xy; float l = length(d) + 1e-6; float t = .5 * (l + seite * sqrt(l * l + 4. * uLoch.z * uLoch.z)); return uLoch.xy + d / l * t; }
vec4 bild(vec2 p) { return vec4(uM * p + uO, 0., 1.); }`;
  // Das Schiff selbst muss man auch dicht am Loch noch erkennen: Seine Mitte wandert
  // wie alles andere, es zerläuft aber nicht, sondern legt sich in die Rundung.
  const SCHMIEGT = `uniform vec2 uKern;
vec2 schmiegt(vec2 p) { vec2 q = p - uKern; if (uLoch.z < 1e-4) return p; vec2 d = uKern - uLoch.xy; float l = length(d) + 1e-5; vec2 n = d / l, t = vec2(-n.y, n.x); float r = .5 * (l + sqrt(l * l + 4. * uLoch.z * uLoch.z)), w = dot(q, t) / r, k = smoothstep(0., .1, uLoch.z) * smoothstep(.75, .3, l); vec2 rund = uLoch.xy + (n * cos(w) + t * sin(w)) * (r + dot(q, n)); return mix(uLoch.xy + n * r + q, rund, k); }`;
  const V_GRUND = `#version 300 es
precision highp float; layout(location=0) in vec2 e; uniform mat2 uMi; uniform vec2 uO; out vec2 p; void main() { gl_Position = vec4(e, 0., 1.); p = uMi * (e - uO); }`;
  const F_GRUND = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 p; out vec4 o;
uniform sampler2D uB0, uT0, uB1, uT1, uStern, uRausch;
uniform vec4 uLoch, uWurm, uW0, uW1, uW2, uFront, uLage0, uLage1, uFlug, uStim; uniform vec2 uMass, uHub; uniform vec3 uDunst0, uDunst1, uFarb0, uFarb1; uniform float uLod;
vec3 malerei(sampler2D B, sampler2D T, vec4 L, vec3 farb, vec2 q, float lod) {
  vec2 uv = vec2(q.x * uMass.x * L.z, q.y * uMass.y) + .5 + L.xy; float t = textureLod(T, uv, 0.).r; uv += (t - .45) * uHub * vec2(L.z, 1.);
  vec3 c = textureLod(B, uv, lod).rgb; return mix(c, c.brg, L.w) * farb;
}
vec3 himmel(vec2 q, float lod) {
  vec3 c = malerei(uB0, uT0, uLage0, uFarb0, q, lod);
  // Sterne in zwei Tiefen und ein Hauch Nebel davor: So sieht man die Fahrt.
  vec2 st = (q + uFlug.xy * .16) * uFlug.z, s2 = (q.yx * vec2(1., -1.) + vec2(uFlug.y, -uFlug.x) * .34) * uFlug.z * .72 + .37;
  c += texture(uStern, st).rgb * .75 + texture(uStern, s2).rgb * .95;
  vec2 n = (q + uFlug.xy * .55) * .42; float d = texture(uRausch, n * .31).r * .6 + texture(uRausch, n * .83 + .4).g * .4; d = smoothstep(.5, .95, d); c = mix(c, uDunst0 * (.14 + .5 * dot(c, vec3(.33))), d * .34);
  return c;
}
void woge(vec4 w, inout vec2 q, inout float licht) { if (w.w <= 0.) return; vec2 d = q - w.xy; float l = length(d) + 1e-5, f = (l - w.z) / .075, e = exp(-f * f); q -= d / l * e * w.w * 1.6; licht += e * w.w * 5.; }
void main() {
  vec2 q = p; float licht = 0.; woge(uW0, q, licht); woge(uW1, q, licht); woge(uW2, q, licht);
  float heiss = 0., rand = 0.;
  if (uFront.y > .001) { float f = q.x + .4 * q.y * q.y - uFront.x + .03 * texture(uRausch, vec2(q.y * .5, uFlug.w * .1)).r; q.x -= exp(-f * f * 90.) * .09 * uFront.y; heiss = f < 0. ? exp(f * 1.3) * uFront.y : 0.; rand = exp(-f * f * 5200.) * uFront.y; heiss += exp(-f * f * 160.) * .7 * uFront.y; }
  // Die Linse
  float l = length(q - uLoch.xy), E = uLoch.z, dunkel = 1.; vec2 d = q - uLoch.xy, r = q; float bunt = 0., seite = 0.; vec2 scher = vec2(0.);
  if (E > 1e-4) { float l2 = max(l * l, E * E * .06); float e2 = E * E / l2;
    // Ein echter Ring ist nie rund und gleichmässig: Die Raumzeit ist verzogen, das
    // Licht dahinter ungleich verteilt. Er zerfällt in Bögen, mit einer hellen Seite.
    scher = vec2(d.x * .5 + d.y * .866, d.x * .866 - d.y * .5) * .24 * min(e2, 1.6); r = uLoch.xy + d * (1. - e2) + scher;
    float w = atan(d.y, d.x); seite = .5 + .5 * cos(w - 2.5); seite = seite * seite * (.55 + .9 * texture(uRausch, vec2(w * .1592, uFlug.w * .012)).r); bunt = smoothstep(2.6 * E, 1.05 * E, l); dunkel = smoothstep(.49 * E, .53 * E, l) * mix(1., smoothstep(.45 * E, 1.05 * E, l), .4); }
  vec3 c;
  if (uWurm.z > .001) {
    // Das Wurmloch: eine Kugel, in der schon die nächste Gegend steht.
    vec2 k = r - uWurm.xy; float lk = length(k), x = lk / uWurm.z;
    if (x < 1.) {
      vec2 z = mix(vec2(uStim.w, 0.) + k / uWurm.z * (.62 + .36 * x * x * x * x), uWurm.xy + k, uWurm.w);
      c = malerei(uB1, uT1, uLage1, uFarb1, z, mix(uLod + 1.3, uLod, uWurm.w)); vec2 st = z * uFlug.z; c += texture(uStern, st).rgb * .8 * uWurm.w;
      c *= mix(1. - .75 * pow(x, 9.), 1., uWurm.w); c += uDunst1 * (pow(x, 5.) * .5 + pow(x, 40.) * 1.6) * (1. - .7 * uWurm.w); c *= 1.15;
    } else { c = himmel(uWurm.xy + k * (1. - .86 / (x * x)), uLod); float g = x - 1.; c += (uDunst1 * .9 + .25) * (exp(-g * 34.) * 1.3 + exp(-g * 4.5) * .3) * (1. - .8 * uWurm.w); c *= mix(smoothstep(0., .07, g), 1., .35); }
  } else {
    c = himmel(r, uLod);
    if (bunt > .01) {
      // Am Ring zerfällt das Licht in Farben, und er sammelt es.
      vec3 a = malerei(uB0, uT0, uLage0, uFarb0, uLoch.xy + d * (1. - E * E * 1.09 / max(l * l, E * E * .06)) + scher, uLod), b = malerei(uB0, uT0, uLage0, uFarb0, uLoch.xy + d * (1. - E * E * .91 / max(l * l, E * E * .06)) + scher, uLod);
      c.r = mix(c.r, a.r, bunt * .8); c.b = mix(c.b, b.b, bunt * .8); float v = E / max(l, 1e-4); v = v * v * v * v; float mu = min(1. / max(abs(1. - v), .16), 4.); c *= 1. + (mu - 1.) * (.12 + .85 * seite) * bunt; c += (c * 1.6 + vec3(1., .82, .6) * .5) * exp(-abs(l / E - 1.) * mix(34., 11., seite)) * seite * .6;
      float h = max(c.r, max(c.g, c.b)); if (h > .62) { c *= (.62 + (h - .62) / (1. + (h - .62) * 2.1)) / h; }
    }
  }
  c += licht * (.3 + c); c = mix(c, c * 1.4 + vec3(.85, .34, .1), clamp(heiss, 0., 1.) * .5) + vec3(1., .86, .7) * rand * 1.1; c *= dunkel;
  float gr = dot(c, vec3(.3, .59, .11)); c = mix(c, vec3(gr) * vec3(.82, .92, 1.12), uStim.x * .45); 
  c *= 1. - uStim.y * smoothstep(.3, 1.1, length(p - uLoch.xy)); c += uStim.z; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200.; o = vec4(c, 1.);
}`;
  // Dinge: ein Netz je Stück, durch die Linse gebogen, mit Relief beleuchtet
  const V_DING = `#version 300 es
precision highp float; layout(location=0) in vec2 e; layout(location=1) in vec4 iOrt; layout(location=2) in vec4 iUv; layout(location=3) in vec4 iFarbe; layout(location=4) in vec4 iArt; layout(location=5) in vec4 iZug;
${LINSE}
${SCHMIEGT}
out vec2 uv; out vec2 lok; out vec4 farbe; flat out vec4 art; out vec2 ort; flat out vec2 dr; out vec2 stelle;
void main() {
  vec2 v = e * iOrt.zw; vec2 q = vec2(v.x * iArt.x - v.y * iArt.y, v.x * iArt.y + v.y * iArt.x);
  if (iZug.z > 0.) { vec2 z = iZug.xy; float a = dot(q, z); vec2 s = q - z * a; q = z * a * (1. + iZug.z * 5.) + s / (1. + iZug.z * 2.2); }
  vec2 w = iOrt.xy + q; ort = w; vec2 b = biege(w, 1.); if (iZug.w > .5 && iZug.w < 1.5) b = schmiegt(w); if (iZug.w > 3.5) b = w; stelle = iZug.w > .5 ? vec2(1e3) : b;
  uv = mix(iUv.xy, iUv.zw, e + .5); lok = e * 2.; farbe = iFarbe; art = iArt; dr = iArt.xy; gl_Position = bild(b); if (iZug.w > 1.5 && iZug.w < 2.5) gl_Position = vec4(3., 3., 3., 1.);
}`;
  // Das Spiegelbild auf der anderen Seite des Lochs: Ein Netz risse dort, wo ein Ding über
  // die Mitte reicht. Darum deckt jedes Stück nur den Ring ab, und jeder Bildpunkt sucht
  // rückwärts durch die Linse, welche Stelle des Dings er zeigt.
  const V_SPIEGEL = `#version 300 es
precision highp float; layout(location=0) in vec2 e; layout(location=1) in vec4 iOrt; layout(location=2) in vec4 iUv; layout(location=3) in vec4 iFarbe; layout(location=4) in vec4 iArt; layout(location=5) in vec4 iZug;
uniform mat2 uM; uniform vec2 uO; uniform vec4 uLoch;
flat out vec4 gOrt, gUv, gZug; out vec4 farbe; flat out vec4 art; flat out vec2 dr; out vec2 stelle;
void main() {
  gOrt = iOrt; gUv = iUv; gZug = iZug; farbe = iFarbe; art = iArt; dr = iArt.xy; stelle = uLoch.xy + e * 2. * uLoch.z; gl_Position = vec4(uM * stelle + uO, 0., 1.);
  float weit = length(iOrt.zw) * .5 * (1. + 5. * max(iZug.z, 0.)) + uLoch.z * 1.1; if (length(iOrt.xy - uLoch.xy) > weit || (iZug.w > .5 && (iZug.w < 1.5 || iZug.w > 2.5))) gl_Position = vec4(3., 3., 3., 1.);
}`;
  const RUECKWAERTS = `vec2 bd = stelle - uLoch.xy; float w2 = max(dot(bd, bd), 1e-8), ferne = sqrt(w2) / uLoch.z; vec2 ort = uLoch.xy + bd * (1. - uLoch.z * uLoch.z / w2), bq = ort - gOrt.xy;
  if (gZug.z > 0.) { float ba = dot(bq, gZug.xy); bq = gZug.xy * (ba / (1. + gZug.z * 5.)) + (bq - gZug.xy * ba) * (1. + gZug.z * 2.2); }
  vec2 be = vec2(bq.x * dr.x + bq.y * dr.y, bq.y * dr.x - bq.x * dr.y) / gOrt.zw, uv = mix(gUv.xy, gUv.zw, be + .5); float ring = smoothstep(.6, .85, ferne) * smoothstep(1., .88, ferne) * .6;
  vec2 gx = dFdx(uv), gy = dFdy(uv); if (abs(be.x) > .5 || abs(be.y) > .5 || ring < .004) discard;`;
  const fDing = (spiegel) => `#version 300 es
precision highp float; ${spiegel ? "flat in vec4 gOrt, gUv, gZug;" : "in vec2 uv; in vec2 lok; in vec2 ort;"} in vec4 farbe; flat in vec4 art; flat in vec2 dr; in vec2 stelle; out vec4 o;
uniform sampler2D uBogen, uRelief, uTafel, uRausch; uniform vec4 uLoch; uniform vec3 uL1, uF1, uL2, uF2, uSchatten; uniform float uZeit;
void main() {
  ${spiegel ? RUECKWAERTS : ""}
  if (art.z > 3.5) { float a = ${spiegel ? "textureGrad(uTafel, uv, gx, gy).a * ring" : "texture(uTafel, uv).a"} * farbe.a; o = vec4(farbe.rgb * a, a * .25); return; }
  vec4 c = ${spiegel ? "textureGrad(uBogen, uv, gx, gy)" : "texture(uBogen, uv)"}; if (c.a < .01) discard; vec3 r = ${spiegel ? "textureGrad(uRelief, uv, gx, gy)" : "texture(uRelief, uv)"}.rgb; vec2 n0 = r.rg * 2. - 1.; vec3 n = vec3(n0.x * dr.x - n0.y * dr.y, n0.x * dr.y + n0.y * dr.x, 0.); n.z = sqrt(max(0., 1. - dot(n.xy, n.xy)));
  vec3 alb = c.rgb, licht = uSchatten + uF1 * max(dot(n, uL1), 0.) + uF2 * max(dot(n, uL2), 0.);
  // Das Loch leuchtet: Was ihm nahe kommt, bekommt warmes Licht von seiner Seite.
  if (uLoch.w > .01) { vec2 z = uLoch.xy - ort; float d2 = dot(z, z); licht += vec3(1.9, 1.05, .45) * uLoch.w * max(dot(n, normalize(vec3(z, .1))), 0.) * min(uLoch.z * uLoch.z * .55 / (d2 + .004), .62); }
  float saum = pow(1. - n.z, 2.5); vec3 f = alb * licht + (uF1 * max(dot(n.xy, uL1.xy), 0.) * .28 + uF2 * max(dot(n.xy, uL2.xy), 0.) * .22) * saum * c.a;
  f = f * farbe.rgb + alb * r.b * (1.5 + farbe.a * 0.) * (art.z > 1.5 ? 1.6 : 1.);
  // Glut: art.w > 0 verglüht das Ding von innen
  if (art.w > 0.) { float g = texture(uRausch, uv * 3.1).r * .65 + texture(uRausch, uv * 9.3).g * .35, k = art.w * 1.25 - g; float glut = smoothstep(-.35, 0., k); f = mix(f, vec3(3., 1.1, .25) * c.a, glut); float weg = smoothstep(.0, .12, k); f *= 1. - weg; c.a *= 1. - weg; }
  float a = farbe.a;
  // Der Ring des Lochs steht immer vor dem Fels, der dahinter liegt.
  ${spiegel ? "a *= ring;" : "if (uLoch.z > .004) a *= smoothstep(1., 1.5, length(stelle - uLoch.xy) / uLoch.z);"} o = vec4(f * a, c.a * a);
}`;
  // Licht: Glut, Funken, Ringe, Sonnen – ohne Bilder, alles gerechnet
  const V_LICHT = `#version 300 es
precision highp float; layout(location=0) in vec2 e; layout(location=1) in vec4 iOrt; layout(location=2) in vec4 iUv; layout(location=3) in vec4 iFarbe; layout(location=4) in vec4 iArt; layout(location=5) in vec4 iZug;
${LINSE}
${SCHMIEGT} out vec2 lok; out vec4 farbe; flat out vec4 art; out vec2 stelle;
void main() { vec2 v = e * iOrt.zw, q = vec2(v.x * iArt.x - v.y * iArt.y, v.x * iArt.y + v.y * iArt.x); lok = e * 2.; farbe = iFarbe; art = iArt; vec2 w = iOrt.xy + q; stelle = iZug.w > .5 ? schmiegt(w) : biege(w, 1.); gl_Position = bild(stelle); }`;
  const F_LICHT = `#version 300 es
precision highp float; in vec2 lok; in vec4 farbe; flat in vec4 art; in vec2 stelle; out vec4 o; uniform sampler2D uRausch; uniform float uZeit; uniform vec4 uLoch;
void main() {
  float l = length(lok), k = art.z; vec3 c; float a = 0.;
  if (k < .5) { float g = max(0., 1. - l); c = farbe.rgb * g * g * g * farbe.a; }
  else if (k < 1.5) { float g = exp(-lok.y * lok.y * 7.) * max(0., 1. - abs(lok.x)); c = mix(farbe.rgb, vec3(1.), g * g * .5) * g * farbe.a; }
  else if (k < 2.5) { float g = exp(-abs(l - .84) * 34.) + .22 * exp(-abs(l - .84) * 7.); c = farbe.rgb * g * farbe.a * smoothstep(1., .93, l); }
  else {
    // Eine Sonne: brodelnde Körner, heller Rand, Kranz. art.w: 0 golden, 1 rot, 2 ein Pulsar
    float R = .74, x = l / R; vec3 kalt = mix(vec3(1., .5, .12), vec3(.75, .1, .03), art.w), warm = mix(vec3(1., .93, .72), vec3(1., .5, .16), art.w); if (art.w > 1.5) { kalt = vec3(.12, .3, 1.); warm = vec3(.72, .9, 1.); }
    if (x < 1.) { float z = sqrt(1. - x * x); vec2 s = lok / R / (.45 + .75 * z); float t = uZeit * .02; float n = texture(uRausch, s * .9 + vec2(t, -t)).r * .5 + texture(uRausch, s * 2.3 - vec2(t, t * 1.7)).g * .3 + texture(uRausch, s * 6.1 + vec2(-t * 2., t)).b * .2; n = smoothstep(.22, .8, n); c = mix(kalt, warm, n) * (1.05 + .75 * n) + warm * pow(1. - z, 3.) * .9; a = smoothstep(1., .985, x); c *= a; }
    float w = atan(lok.y, lok.x), kr = texture(uRausch, vec2(w * .16 + uZeit * .006, .3)).r * .6 + texture(uRausch, vec2(w * .48 - uZeit * .01, .7)).g * .4, g = max(0., 1. - (l - R) / (1. - R)); c += (1. - a) * kalt * pow(g, 3.2 - 1.6 * kr) * (.5 + .9 * kr);
    if (uLoch.z > .004) { float d = smoothstep(1., 1.4, length(stelle - uLoch.xy) / uLoch.z); c *= d; a *= d; }
  }
  o = vec4(c, a);
}`;
  // Bänder: Spur des Schiffs, Flammen, Strahlen
  const V_BAND = `#version 300 es
precision highp float; layout(location=0) in vec4 iP; layout(location=1) in vec4 iF; ${LINSE} out vec3 u; out vec4 farbe; out vec2 stelle; uniform float uArt; void main() { u = vec3(iP.zw, uArt); farbe = iF; stelle = biege(iP.xy, 1.); gl_Position = bild(stelle); }`;
  const F_BAND = `#version 300 es
precision highp float; in vec3 u; in vec4 farbe; in vec2 stelle; out vec4 o; uniform sampler2D uRausch; uniform float uZeit; uniform vec4 uLoch;
void main() {
  float v = abs(u.y); vec3 c;
  if (u.z < .5) { float g = 1. - v; c = farbe.rgb * (g * g * .55 + pow(g, 9.) * 1.1); }
  else if (u.z < 1.5) { float n = texture(uRausch, vec2(u.x * .55 - uZeit * .22, u.y * .16 + .2)).r * .55 + texture(uRausch, vec2(u.x * 1.7 - uZeit * .5, u.y * .42 + .6)).g * .45, w = v + (n - .5) * 1.15, k = smoothstep(.95, .1, w); c = mix(farbe.rgb, vec3(1., .96, .82), pow(k, 5.) * .85) * k * (.75 + 1.3 * n); }
  else { float n = texture(uRausch, vec2(u.x * .7 - uZeit * 1.1, .35)).r; c = farbe.rgb * (exp(-v * v * 9.) * .5 * (.7 + .6 * n) + exp(-v * v * 160.) * 1.5) * smoothstep(1., .8, v); c += vec3(1.) * exp(-v * v * 420.) * .8; }
  // Was ins Loch läuft, endet an seinem Ring.
  if (uLoch.z > .004 && u.z > .5) c *= smoothstep(.9, 1.15, length(stelle - uLoch.xy) / uLoch.z);
  o = vec4(c * farbe.a, 0.);
}`;
  // Das Loch selbst: Scheibe aus glühendem Gas, ihr Bild über und unter dem Schatten, der Lichtring
  const V_LOCH = `#version 300 es
precision highp float; layout(location=0) in vec2 e; ${LINSE} out vec2 d; void main() { d = e * 5.6; gl_Position = bild(uLoch.xy + d * uLoch.z); }`;
  const F_LOCH = `#version 300 es
precision highp float; in vec2 d; out vec4 o; uniform sampler2D uRausch; uniform float uZeit; uniform vec4 uGlut; uniform vec2 uNeig; uniform vec4 uLoch; uniform vec3 uSchiff;
vec3 glut(float r, float w, float dop) {
  float s = smoothstep(1.35, 1.7, r) * smoothstep(3.75, 2.3, r); if (s <= 0.) return vec3(0.);
  // Innen läuft es schneller als aussen. Damit sich das Muster dabei nicht immer
  // feiner aufwickelt, lösen sich zwei Lagen ab, jede nur ein paar Sekunden alt.
  float n = 0., fest = uZeit * .07, scher = .16 / r - .07;
  for (int i = 0; i < 2; i += 1) { float p = fract(uZeit / 7. + float(i) * .5), t = fest + scher * (p - .3) * 7.; n += (1. - abs(2. * p - 1.)) * (texture(uRausch, vec2(w * .1592 + t * 1.1 + float(i) * .37, r * .16)).r * .55 + texture(uRausch, vec2(w * .3183 + t * 1.7, r * .43 + .3 + float(i) * .41)).g * .45); }
  n = n * n * 2.1;
  return mix(vec3(1., .36, .07), vec3(1., .92, .76), smoothstep(3.1, 1.5, r)) * s * (.28 + 1.25 * n) * dop;
}
void main() {
  vec2 e = d * 2.84; float lr = length(e), k = .23; e = vec2(uNeig.x * e.x - uNeig.y * e.y, uNeig.y * e.x + uNeig.x * e.y);
  float dop = 1. + .62 * (-e.x) / (1. + abs(e.x)); vec2 f = vec2(e.x, e.y / k); vec3 c = glut(length(f), atan(f.y, f.x), dop) * 1.65 * max(smoothstep(-.03, .03, e.y), smoothstep(1.25, 1.36, lr));
  c += glut(1.55 + (lr - 1.42) * 2.3, atan(e.y, e.x), dop) * smoothstep(1.3, 1.38, lr) * smoothstep(2.4, 1.7, lr) * 1.3;
  c += vec3(1., .93, .8) * exp(-abs(lr - 1.37) * 24.) * 1.05 + vec3(1., .5, .2) * exp(-lr * .55) * .2 * smoothstep(1.2, 1.5, lr);
  c = c * uGlut.x * mix(vec3(1.), uGlut.yzw, .5); c *= smoothstep(5.55, 3.6, length(d));
  // Um das Schiff herum wird das Gas dunkler, sonst verlöre man es vor der hellen Scheibe.
  { vec2 s = (d * uLoch.z - uSchiff.xy) / .085; c *= 1. - uSchiff.z * exp(-dot(s, s)); } o = vec4(c, 0.);
}`;

  // ---------------------------------------------------------------------------
  // Die Grafik aufbauen
  // ---------------------------------------------------------------------------
  const BILDER = new Map();   // Name → { img, fertig }
  function ladeBild(name) {
    let b = BILDER.get(name); if (b) return b.zusage; b = { img: new Image(), fertig: false }; BILDER.set(name, b);
    b.zusage = new Promise((gut) => {
      let versuch = 0; const los = () => { b.img.src = `${ORT}${name}.webp${STAND}`; };
      b.img.onload = async () => { try { await b.img.decode?.(); } catch { /* trotzdem */ } b.fertig = true; gut(true); };
      b.img.onerror = () => { versuch += 1; if (versuch < 5) window.setTimeout(los, 400 * versuch * versuch); else gut(false); };
      b.img.decoding = "async"; los();
    }); return b.zusage;
  }
  function schatten(art, text) { const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s); return s; }
  function programm(v, f) {
    const p = gl.createProgram(), a = schatten(gl.VERTEX_SHADER, v), b = schatten(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Shader: ${gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p)}`);
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i += 1) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } gl.deleteShader(a); gl.deleteShader(b); return { p, u };
  }
  function textur(einheit, quelle, o = {}) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + einheit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, Boolean(o.mal)); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (o.roh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, o.roh, o.roh, 0, gl.RGBA, gl.UNSIGNED_BYTE, quelle); else gl.texImage2D(gl.TEXTURE_2D, 0, o.alpha === false ? gl.RGB8 : gl.RGBA8, o.alpha === false ? gl.RGB : gl.RGBA, gl.UNSIGNED_BYTE, quelle);
    const w = o.wieder || gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (o.stufen) { if (o.stufen > 1) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, o.stufen); gl.generateMipmap(gl.TEXTURE_2D); } return t;
  }
  // Belegung der Bildplätze
  const P = { bogen: 0, relief: 1, tafel: 2, rausch: 3, stern: 4, b0: 5, t0: 6, b1: 7, t1: 8 };
  function sternKachel() {
    const n = 512, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, n, n); x.globalCompositeOperation = "lighter"; const z = kern.wuerfel(4711), FAR = ["255,255,255", "190,215,255", "255,225,190", "255,190,160", "170,240,255"];
    for (let i = 0; i < 150; i += 1) { const px = z() * n, py = z() * n, g = z(), r = 0.55 + 1.25 * g ** 8, a = 0.14 + 0.8 * g ** 4, f = FAR[Math.floor(z() * 5)]; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const qx = px + ox, qy = py + oy, R = r * 3; if (qx < -R || qy < -R || qx > n + R || qy > n + R) continue; const v = x.createRadialGradient(qx, qy, 0, qx, qy, R); v.addColorStop(0, `rgba(${f},${a})`); v.addColorStop(0.28, `rgba(${f},${a * 0.5})`); v.addColorStop(1, `rgba(${f},0)`); x.fillStyle = v; x.fillRect(qx - R, qy - R, 2 * R, 2 * R); } }
    return c;
  }
  const FL = 20;  // Zahlen je Stück im Puffer: Ort 4, Ausschnitt 4, Farbe 4, Art 4, Zug 4
  class Stapel {
    constructor(max, nx, ny) {
      this.f = new Float32Array(max * FL); this.n = 0; this.st = 0; this.max = max; const e = [], ix = [];
      for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1) e.push(i / nx - 0.5, j / ny - 0.5);
      for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
      this.zahl = ix.length; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(e), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
      this.puffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 5; i += 1) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, FL * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null);
    }
    leer() { this.n = 0; }
    // Ort und Mass in Bildhöhen (vom Bildmittelpunkt aus), Winkel als cos/sin
    dazu(a, b, w, h, c, s, u0, v0, u1, v1, r, g, bl, al, art, x, zx, zy, zk) { if (this.n >= this.max) return; const f = this.f, i = this.n * FL; this.n += 1; f[i] = a; f[i + 1] = b; f[i + 2] = w; f[i + 3] = h; f[i + 4] = u0; f[i + 5] = v0; f[i + 6] = u1; f[i + 7] = v1; f[i + 8] = r; f[i + 9] = g; f[i + 10] = bl; f[i + 11] = al; f[i + 12] = c; f[i + 13] = s; f[i + 14] = art; f[i + 15] = x; f[i + 16] = zx || 0; f[i + 17] = zy || 0; f[i + 18] = zk || 0; f[i + 19] = this.st; }
    hinauf() { if (!this.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * FL); }
    male() { if (!this.n) return; gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.zahl, gl.UNSIGNED_SHORT, 0, this.n); }
  }
  class Band {
    constructor(max) { this.f = new Float32Array(max * 16); this.n = 0; this.max = max; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.puffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 2; i += 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } gl.bindVertexArray(null); this.start = 0; }
    ecke(a, b, u, v, r, g, bl, al) { const f = this.f, i = this.n * 8; if (this.n >= this.max * 2) return; this.n += 1; f[i] = a; f[i + 1] = b; f[i + 2] = u; f[i + 3] = v; f[i + 4] = r; f[i + 5] = g; f[i + 6] = bl; f[i + 7] = al; }
    // Ein Punkt des Bandes: zwei Ecken links und rechts der Linie (t: Richtung, h: halbe Breite)
    punkt(a, b, ta, tb, h, u, r, g, bl, al) { const l = Math.hypot(ta, tb) || 1, na = -tb / l * h, nb = ta / l * h; this.ecke(a + na, b + nb, u, 1, r, g, bl, al); this.ecke(a - na, b - nb, u, -1, r, g, bl, al); }
    male(E, art) { const n = this.n; this.n = 0; if (n < 4) return; gl.useProgram(E.p); gl.uniform1f(E.u.uArt, art); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer); gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, n * 8); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n); }
  }
  function grafikBauen() {
    G = { grund: programm(V_GRUND, F_GRUND), ding: programm(V_DING, fDing(false)), spiegel: programm(V_SPIEGEL, fDing(true)), licht: programm(V_LICHT, F_LICHT), band: programm(V_BAND, F_BAND), loch: programm(V_LOCH, F_LOCH), gemaelde: new Map() };
    G.ecken = gl.createVertexArray(); gl.bindVertexArray(G.ecken); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    G.flaeche = gl.createVertexArray(); gl.bindVertexArray(G.flaeche); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    G.dinge = new Stapel(150, 16, 8); G.schrift = new Stapel(16, 24, 3); G.sonnen = new Stapel(8, 12, 12); G.lichter = new Stapel(620, 2, 2); G.baender = new Band(420);
    const z = kern.wuerfel(99), roh = new Uint8Array(256 * 256 * 4); for (let i = 0; i < roh.length; i += 1) roh[i] = Math.floor(z() * 256);
    // Ein weiches Rauschen: Jeder Kanal hat seine eigene Körnung
    const glatt = new Uint8Array(roh.length); for (let k = 0; k < 4; k += 1) { const R = [32, 32, 64, 128][k]; for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) { let s = 0, g = 0, amp = 1; for (let o = 0, n = R; o < 3 && n <= 256; o += 1, n *= 2) { const fx = x / 256 * n, fy = y / 256 * n, ix = Math.floor(fx), iy = Math.floor(fy), u = weich(fx - ix), v = weich(fy - iy), w = (a, b) => roh[((((b % n) * 7 + o * 53 + k * 31) & 255) * 256 + (((a % n) * 5 + o * 17 + k * 91) & 255)) * 4 + k]; s += amp * lerp(lerp(w(ix, iy), w(ix + 1, iy), u), lerp(w(ix, iy + 1), w(ix + 1, iy + 1), u), v); g += amp; amp *= 0.5; } glatt[(y * 256 + x) * 4 + k] = clamp((s / g - 128) * 1.35 + 128, 0, 255); } }
    G.rausch = textur(P.rausch, glatt, { roh: 256, wieder: gl.REPEAT }); G.stern = textur(P.stern, sternKachel(), { wieder: gl.REPEAT, stufen: 1, alpha: false }); tafel(); G.tafel = textur(P.tafel, tafelC, { mal: true }); tafelNeu = false;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    for (const n of BILDER.keys()) bildFertig(n);
  }
  const gemaeldeName = (n) => (view.gross ? `${n}-g` : n);
  function bildFertig(name) {
    const b = BILDER.get(name); if (!G || !b?.fertig || gl.isContextLost()) return;
    if (name === "bogen") G.bogen = textur(P.bogen, b.img, { mal: true, stufen: 3 }); else if (name === "relief") G.relief = textur(P.relief, b.img, { stufen: 3, alpha: false });
    else if (!G.gemaelde.has(name)) { G.gemaelde.set(name, textur(P.b1, b.img, { alpha: false, wieder: gl.MIRRORED_REPEAT, stufen: name.endsWith("-t") ? 0 : 1 })); }
  }
  // Nur die Gemälde behalten, die bald gebraucht werden – sie sind gross.
  async function holeSchau(g) { const n = schau(g).bild, l = [gemaeldeName(n), `${n}-t`]; await Promise.all(l.map(ladeBild)); if (G) l.forEach(bildFertig); }
  const hatSchau = (g) => { const n = schau(g).bild; return Boolean(G?.gemaelde.has(gemaeldeName(n)) && G.gemaelde.has(`${n}-t`)); };

  // ---------------------------------------------------------------------------
  // Blick: Masse, Kamera, Umrechnung
  // ---------------------------------------------------------------------------
  // Der Zähler der Gegend: wie sie heisst und was es am Wurmloch noch gibt.
  // Beim Durchflug steht dort, was man bekommen hat.
  let uhrEl = null, uhrName = null, uhrZahl = null, uhrG = -1, uhrText = "";
  function uhrBauen() { uhrEl = shell.el("div", "swl-uhr"); uhrEl.setAttribute("aria-hidden", "true"); uhrName = shell.el("span", "swl-uhr-name"); uhrZahl = shell.el("span", "swl-uhr-zahl"); uhrEl.append(uhrName, uhrZahl); uhrG = -1; uhrText = ""; return uhrEl; }
  function uhrZeigen(S) {
    if (!uhrEl) return; const text = S.durch ? `+${state.gab || 0}` : String(Math.ceil(S.uhr));
    if (uhrG !== S.g) { uhrG = S.g; uhrName.textContent = schau(S.g).name; }
    if (uhrText !== text) { uhrText = text; uhrZahl.textContent = text; uhrEl.dataset.stand = S.durch ? "bonus" : S.uhr > 0 ? "laeuft" : "leer"; }
  }
  function buildPlatz() {
    const platz = shell.el("div", "swl-platz"); feld = shell.el("div", "swl-feld");
    if (!canvas) {
      canvas = document.createElement("canvas"); canvas.className = "swl-canvas"; canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); glWeg = true; G = null; if (finger.id !== null) fingerAus(finger.id); /* Das Spiel wartet, bis das Bild wieder da ist; kommt es nicht, ist Schluss. */ if (state.phase === "spiel" && !state.endet) { clearStep(); stepTimer = window.setTimeout(() => { if (glWeg && state.phase === "spiel") finish(); }, 6000); } });
      canvas.addEventListener("webglcontextrestored", () => { glWeg = false; if (state.phase === "spiel" && !state.endet) clearStep(); grafikBauen(); view.dpr = 0; messen(); });
    }
    feld.append(canvas, uhrBauen()); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(200, feld.clientWidth), cssH = Math.max(200, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2.5) * view.stufe; if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    const neuesMass = cssW !== view.cssW || cssH !== view.cssH, quer = cssW >= cssH, kurz = Math.min(cssW, cssH), lang = Math.max(cssW, cssH), U = kurz / 1.24, l = lang / U;
    // Auf jedem Bildschirm sieht man gleich weit voraus; was übrig ist, liegt hinter dem Schiff.
    const vorn = Math.min(1.5, l * 0.73); Object.assign(view, { cssW, cssH, dpr, quer, U, lang: l, vorn, hinten: l - vorn, breit: 0.62 });
    const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    // Dreht jemand das Gerät, gilt der Finger als losgelassen. Wird das Bild nur gröber, hält er weiter.
    if (neuesMass) { if (finger.id !== null) fingerAus(finger.id); for (const p of STAUB) staubNeu(p, true); }
  }
  // Wird es zäh, wird es gröber statt langsamer.
  const guete = { n: 0, summe: 0 };
  function gueteTakt(roh) {
    if (state.phase === "ende" || roh > 0.25 || document.hidden) return; guete.n += 1; guete.summe += roh; if (guete.n < 45) return;
    const m = guete.summe / guete.n; guete.n = guete.summe = 0; if (m > 0.0215 && view.stufe > 0.5) { view.stufe = Math.max(0.5, view.stufe * (m > 0.032 ? 0.72 : 0.85)); guete.n = -20; }
  }
  // Vom Bildschirm in die Welt (Ort im Kern, Bildhöhen)
  function ortVon(x, y) {
    const a0 = (view.vorn - view.hinten) / 2; let a, b; if (view.quer) { a = x / view.U - view.hinten; b = (y - view.cssH / 2) / view.U; } else { a = (view.cssH - y) / view.U - view.hinten; b = (x - view.cssW / 2) / view.U; }
    return [cam.s + a0 + (a - a0) / cam.zoom, b / cam.zoom];
  }
  // Von der Welt auf den Bildschirm (für Prüfungen und den Satz vor dem Start)
  function aufSchirm(s, q) { const a0 = (view.vorn - view.hinten) / 2, a = a0 + (s - cam.s - a0) * cam.zoom, b = q * cam.zoom; return view.quer ? [(a + view.hinten) * view.U, view.cssH / 2 + b * view.U] : [view.cssW / 2 + b * view.U, view.cssH - (a + view.hinten) * view.U]; }
  function kameraTakt(dt, S) {
    // Solange das Loch offen ist, bleibt das Bild fast stehen: Es liegt unter dem
    // Finger, und das Schiff schwingt darum. Danach holt die Kamera das Schiff ein.
    const L = S.loch, fest = L.an ? 1 : 0; cam.fest += (fest - cam.fest) * Math.min(1, dt * (fest ? 9 : 3.2)); if (state.endet) { cam.zoom += ((ruhig() ? 1 : 1.1) - cam.zoom) * Math.min(1, dt * 1.2); return; }
    const soll = S.s + Math.hypot(S.vs, S.vq) * 0.1; cam.s += (soll - cam.s) * Math.min(1, dt * lerp(5.5, 0.35, cam.fest)); cam.s = clamp(cam.s, S.s - view.vorn * 0.42, S.s + Math.max(0.1, view.hinten - 0.12));
    cam.q += (S.q - cam.q) * Math.min(1, dt * 1.6); const dehn = clamp((1 - S.z) / 0.58, 0, 1); cam.zoom += (1 + (ruhig() ? 0 : 0.055 * dehn) - cam.zoom) * Math.min(1, dt * 5); cam.dehn = (cam.dehn || 0) + (dehn - (cam.dehn || 0)) * Math.min(1, dt * 7);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const M = new Float32Array(4), MI = new Float32Array(4), OV = new Float32Array(2), LO = new Float32Array(4), LN = new Float32Array(4), FLP = new Array(kern.FLAMME * 2).fill(0), STR = {};
  let obenC = 1, obenS = 0;   // was aufrecht steht, steht im Hochformat quer zur Fahrt
  const KERNORT = [0, 0];   // wo das Schiff im Bild steht
  const wurm = { a: 0, r: 0, auf: 0, b: 0 };
  function wurmStand(S, rest) {
    // Die Kugel am Ende der Gegend: Sie wächst, je näher man kommt, und verschluckt dann das ganze Bild.
    const ziel = kern.vonG(S.g + 1), d = ziel - S.s; wurm.r = 0; wurm.auf = 0; if (d > 3.4 && !S.durch) return;
    wurm.a = ziel - cam.s; wurm.b = 0; const atem = 1 + 0.02 * Math.sin(state.zeit * 2.3);
    if (!S.durch) { wurm.r = lerp(0.17, 0.25, weich(1 - d / 3)) * weich((3.4 - d) / 0.5) * atem; return; }
    const u = clamp((S.durch + rest) / K.DURCH, 0, 1), t = u * u * u; wurm.r = lerp(0.25, view.lang * 1.5 + 0.8, t); wurm.auf = weich((u - 0.16) / 0.46); wurm.a = lerp(ziel - cam.s, S.s - cam.s, weich(u * 1.6));
  }
  // Ein Bild aus dem Bogen: k ist das längere Mass in Bildhöhen
  function ding(name, a, b, k, w, al, art, x, o) {
    const B = BOGEN[name]; if (!B) return; const m = k / Math.max(B[2], B[3]), f = o?.farbe; G.dinge.dazu(a, b, B[2] * m * (o?.bx ?? 1), B[3] * m * (o?.by ?? 1), Math.cos(w), Math.sin(w), B[0] / 2048, B[1] / 2048, (B[0] + B[2]) / 2048, (B[1] + B[3]) / 2048, f ? f[0] : 1, f ? f[1] : 1, f ? f[2] : 1, al, art, x, o?.zx, o?.zy, o?.zk);
  }
  const licht = (a, b, w, h, c, s, f, al, art, x) => G.lichter.dazu(a, b, w, h, c, s, 0, 0, 1, 1, f[0], f[1], f[2], al, art, x || 0);
  const glanz = (a, b, r, f, al) => licht(a, b, r * 2, r * 2, 1, 0, f, al, 0);
  function gemeinsam(E, fern = false) { gl.useProgram(E.p); const u = E.u; if (u.uM) gl.uniformMatrix2fv(u.uM, false, M); if (u.uO) gl.uniform2fv(u.uO, OV); if (u.uLoch) gl.uniform4fv(u.uLoch, fern ? LO : LN); if (u.uKern) gl.uniform2f(u.uKern, KERNORT[0], KERNORT[1]); if (u.uZeit) gl.uniform1f(u.uZeit, state.zeit); if (u.uRausch) gl.uniform1i(u.uRausch, P.rausch); return u; }
  const well4 = (u, w) => gl.uniform4f(u, w.s - cam.s, w.q, w.r, w.a);
  function gemaelde(E, g, bild, tiefe, lage, farbe, e0, e1) {
    const X = schau(g), n = X.bild, runde = Math.floor(g / 6), B = G.gemaelde.get(gemaeldeName(n)), T = G.gemaelde.get(`${n}-t`); if (!B || !T) return false;
    gl.activeTexture(gl.TEXTURE0 + e0); gl.bindTexture(gl.TEXTURE_2D, B); gl.uniform1i(bild, e0); gl.activeTexture(gl.TEXTURE0 + e1); gl.bindTexture(gl.TEXTURE_2D, T); gl.uniform1i(tiefe, e1);
    // Beim zweiten Mal steht das Gemälde gespiegelt und in anderen Farben da.
    const von = kern.vonG(g), u = clamp((cam.s - von) / (kern.vonG(g + 1) - von), -0.05, 1.05), spielraum = Math.max(0, 1 - (view.lang + 0.34) * G.massS); const sp = runde % 2 ? -1 : 1;
    gl.uniform4f(lage, sp * (u - 0.5) * spielraum - (view.vorn - view.hinten) / 2 * G.massS * sp, 0, sp, runde % 3 === 0 ? 0 : 0.5 + 0.3 * (runde % 3)); gl.uniform3f(farbe, X.hell, X.hell, X.hell); return true;
  }
  function schriftMalen() {
    if (!G.schrift.n) return; const u = gemeinsam(G.ding); if (tafelNeu) { tafelNeu = false; gl.activeTexture(gl.TEXTURE0 + P.tafel); gl.bindTexture(gl.TEXTURE_2D, G.tafel); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, tafelC); } gl.uniform1i(u.uTafel, P.tafel); G.schrift.hinauf(); G.schrift.male(); G.schrift.leer();
  }
  function zeichnen() {
    if (!G || !gl || gl.isContextLost()) return; const S = lauf(); if (!S || !bereit || (state.phase === "bereit" && !state.demo)) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.02, 0.03, 0.05, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const L = S.loch, rest = state.phase === "spiel" || state.phase === "zuschauen" || state.demo ? clamp(state.demo ? state.demo.rest : state.rest, 0, 1) * S.z / HZ : 0, X = schau(S.g), mitte = (view.vorn - view.hinten) / 2, te = state.endet ? state.zeit - state.endet : 0;
    // --- Abbildung
    const z = cam.zoom, sx = 2 / view.lang * z, sy = 1 / view.breit * z, ru = state.ruck * state.ruck * 0.02, wx = Math.sin(state.zeit * 71) * ru, wy = Math.cos(state.zeit * 83) * ru;
    if (view.quer) { M[0] = sx; M[1] = 0; M[2] = 0; M[3] = -sy; OV[0] = -mitte * sx + wx; OV[1] = wy; } else { M[0] = 0; M[1] = sx; M[2] = sy; M[3] = 0; OV[0] = wx; OV[1] = -mitte * sx + wy; }
    const det = M[0] * M[3] - M[2] * M[1]; MI[0] = M[3] / det; MI[1] = -M[1] / det; MI[2] = -M[2] / det; MI[3] = M[0] / det; obenC = view.quer ? 1 : 0; obenS = view.quer ? 0 : 1;
    // --- das Loch: ein kleiner Schwung beim Öffnen; nach dem Sturz fällt es in sich zusammen
    let stark = L.m; if (L.an) { const t = state.zeit - (state.oeffnet || 0); if (t < 0.7) stark *= 1 + 0.5 * Math.exp(-t * 6.5) * Math.sin(Math.min(t, 0.62) * 15); } if (state.endet && state.grund === "loch") stark *= te < 1.25 ? 1 + 0.35 * weich(te / 1.1) : 1.35 * Math.max(0, 1 - ((te - 1.25) / 0.4) ** 2);
    LO[0] = L.s - cam.s; LO[1] = L.q; LO[3] = LN[3] = stark; LN[0] = LO[0]; LN[1] = LO[1];
    // Ring und Schatten wachsen mit der Haltezeit und mit allem, was hineinfällt.
    const voll = 0.2 + 0.15 * (1 - Math.exp(-L.t * 2.2)) + 0.075 * L.t + L.satt * 1.4, rand = Math.max(voll * 0.5, L.r * 1.06); LO[2] = stark > 0.02 ? voll * stark : 0; LN[2] = stark > 0.02 ? Math.sqrt(rand * (rand - L.r)) * stark : 0; wurmStand(S, rest * HZ);
    // --- Hintergrund
    gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); G.massQ = 1 / Math.max(1.52, (view.lang + 0.2) / 2.357); G.massS = G.massQ / 2.357;
    let u = gemeinsam(G.grund, true); gl.uniformMatrix2fv(u.uMi, false, MI); gl.uniform2f(u.uMass, G.massS, G.massQ); const uM = clamp((cam.s - kern.vonG(S.g)) / K.LANG, 0, 1); gl.uniform2f(u.uHub, (0.5 - uM) * 0.03 - 0.006 * (S.s - cam.s), -cam.q * 0.04);
    const da = gemaelde(G.grund, S.g, u.uB0, u.uT0, u.uLage0, u.uFarb0, P.b0, P.t0); if (!da) gl.uniform3f(u.uFarb0, 0, 0, 0);
    const naechste = wurm.r > 0 && hatSchau(S.g + 1); if (naechste) gemaelde(G.grund, S.g + 1, u.uB1, u.uT1, u.uLage1, u.uFarb1, P.b1, P.t1); else { gl.uniform1i(u.uB1, P.b0); gl.uniform1i(u.uT1, P.t0); }
    gl.uniform4f(u.uWurm, wurm.a, wurm.b, naechste ? wurm.r : 0, wurm.auf); const X1 = schau(S.g + 1); gl.uniform3fv(u.uDunst0, X.dunst); gl.uniform3fv(u.uDunst1, X1.dunst);
    gl.uniform1i(u.uStern, P.stern); gl.uniform4f(u.uFlug, cam.s % 1000, cam.q * 0.12, 1 / Math.min(0.95, 512 * 1.5 / (view.U * view.dpr)), state.zeit % 600); well4(u.uW0, WELLEN[0]); well4(u.uW1, WELLEN[1]); well4(u.uW2, WELLEN[2]);
    gl.uniform4f(u.uFront, S.front - cam.s, S.front > -8 ? clamp((S.wellenAb + 2.6 - S.front) / 0.5, 0, 1) : 0, 0, 0); gl.uniform1f(u.uLod, Math.max(0, Math.log2((view.gross ? 5120 : 2048) * G.massS / (view.U * view.dpr))));
    const dehn = cam.dehn || 0, aus = state.endet && state.grund !== "loch" ? weich(te / 1.4) * 0.4 : 0; gl.uniform4f(u.uStim, dehn, dehn * 0.34 + (state.endet && state.grund === "loch" ? weich(te) * 0.3 : 0), state.blitz * 0.5 - aus * 0, mitte); gl.bindVertexArray(G.ecken); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
    // --- Dinge sammeln
    G.schrift.leer(); nameMalen(); const D = G.dinge, H = G.lichter; D.leer(); H.leer(); D.st = H.st = 0; G.sonnen.leer(); const vonA = -view.hinten - 0.5, bisA = view.vorn + 0.6;
    feste(S, vonA, bisA); for (const b of S.koerper) koerper(S, b, rest, vonA, bisA); schiff(S, rest, te); teilchen(); zeichen(S);
    // --- Sonnen, Dinge, Spiegelbilder im Ring, Licht, Loch, Schrift
    if (G.sonnen.n) { gemeinsam(G.licht); G.sonnen.hinauf(); G.sonnen.male(); }
    if (LO[2] > 0) { u = gemeinsam(G.loch, true); const w = -0.24 + 0.05 * Math.sin(state.zeit * 0.7) - (view.quer ? 0 : Math.PI / 2); gl.uniform2f(u.uNeig, Math.cos(w), Math.sin(w)); const g = 0.74 + 0.5 * clamp(L.satt * 40, 0, 1) + 0.6 * Math.exp(-(state.zeit - (state.umlauf ?? -9)) * 5) + (state.endet && state.grund === "loch" ? 0.3 * Math.exp(-(((te - 0.95) / 0.25) ** 2)) : 0); gl.uniform4f(u.uGlut, g * Math.min(1, stark * 1.3), 1, 1, 1); { const da = S.s + S.vs * rest - L.s, db = S.q + S.vq * rest - L.q, d = Math.hypot(da, db) || 1e-4, k = (d / 2 + Math.sqrt(d * d / 4 + LN[2] * LN[2])) / d; gl.uniform3f(u.uSchiff, da * k, db * k, state.endet ? 0 : 0.86); } gl.bindVertexArray(G.flaeche); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    baender(S, vonA, bisA); spur(S);
    if (D.n && G.bogen && G.relief) {
      gl.activeTexture(gl.TEXTURE0 + P.bogen); gl.bindTexture(gl.TEXTURE_2D, G.bogen); gl.activeTexture(gl.TEXTURE0 + P.relief); gl.bindTexture(gl.TEXTURE_2D, G.relief); D.hinauf();
      const n1 = Math.hypot(X.l1[0], X.l1[1], X.l1[2]), n2 = Math.hypot(X.l2[0], X.l2[1], X.l2[2]);
      for (const E of LO[2] > 0 ? [G.spiegel, G.ding] : [G.ding]) {
        u = gemeinsam(E, E === G.spiegel); gl.uniform1i(u.uBogen, P.bogen); gl.uniform1i(u.uRelief, P.relief); gl.uniform1i(u.uTafel, P.tafel);
        gl.uniform3f(u.uL1, X.l1[0] / n1, X.l1[1] / n1, X.l1[2] / n1); gl.uniform3f(u.uL2, X.l2[0] / n2, X.l2[1] / n2, X.l2[2] / n2); gl.uniform3fv(u.uF1, X.f1); gl.uniform3fv(u.uF2, X.f2); gl.uniform3fv(u.uSchatten, X.schatten); D.male();
      }
    }
    if (H.n) { gemeinsam(G.licht); H.hinauf(); H.male(); }
    schriftMalen();
    gl.bindVertexArray(null);
  }

  // Was fest steht: Sonnen mit ihren Flammen, Wracks, Pulsare
  function feste(S, vonA, bisA) {
    const L = S.loch;
    for (const f of S.fest) {
      const a = f.s - cam.s; if (a < vonA - 0.9 || a > bisA + 0.9) continue;
      if (f.art === "wrack") {
        const da = f.s2 - f.s, db = f.q2 - f.q, w = Math.atan2(db, da), lang = 0.98, m = lang / 2 - 0.075; ding(`wrack${f.bild % 6}`, a + Math.cos(w) * m, f.q + Math.sin(w) * m, lang, w, 1, 1, 0);
      } else if (f.art === "sonne") {
        const rot = (f.bild >> 1) & 1, P9 = kern.flamme(f, S.zeit, L, FLP), aus = P9.aus, farbe = rot ? [1, 0.26, 0.08] : [1, 0.62, 0.2], R = f.r / 0.74; G.sonnen.dazu(a, f.q, R * 2, R * 2, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 3, rot); glanz(a, f.q, f.r * 2.3, farbe, 0.42);
        // Bevor die Flamme schlägt, glüht ihr Fuss auf.
        const vorher = P9.p < 0.34 ? weich(P9.p / 0.34) : 0; if (vorher > 0) glanz(P9[0] - cam.s, P9[1], 0.05 + 0.1 * vorher, [1, 0.85, 0.6], vorher * 0.9);
      } else if (f.art === "pulsar") {
        const puls = 0.75 + 0.25 * Math.sin(S.zeit * 19);
        const R = f.r / 0.74 * 1.05; G.sonnen.dazu(a, f.q, R * 2, R * 2, Math.cos(S.zeit * 3), Math.sin(S.zeit * 3), 0, 0, 1, 1, 1, 1, 1, 1, 3, 2); glanz(a, f.q, 0.24 * puls + 0.08, [0.45, 0.6, 1], 0.5); licht(a, f.q, 0.5 * puls, 0.018, 1, 0, [0.7, 0.85, 1], 0.9, 1); licht(a, f.q, 0.018, 0.34 * puls, 1, 0, [0.7, 0.85, 1], 0.5, 0);
      }
    }
  }
  // Bänder: die Flammen der Sonnen und die Strahlen der Pulsare. Was im Loch
  // endet, hört an seinem schwarzen Rand auf.
  function baender(S, vonA, bisA) {
    const L = S.loch, B = G.baender, imLoch = (x, y) => (LN[2] > 0 ? weich((Math.hypot(x - LO[0], y - LO[1]) / Math.max(1e-3, L.r) - 0.98) / 0.3) : 1);
    for (const f of S.fest) {
      const a = f.s - cam.s; if (a < vonA - 0.9 || a > bisA + 0.9) continue;
      if (f.art === "sonne") {
        const P9 = kern.flamme(f, S.zeit, L, FLP), aus = P9.aus; if (aus < 0.01) continue; const rot = (f.bild >> 1) & 1, fr = 1, fg = rot ? 0.24 : 0.56, fb = rot ? 0.07 : 0.16;
        for (let lage = 0; lage < 3; lage += 1) {
          const dick = lage === 0 ? 0.115 : lage === 1 ? 0.075 : 0.05, al = lage === 0 ? 0.55 : 1, dv = lage * 1.7; B.n = 0; const n = 30;
          for (let i = 0; i <= n; i += 1) {
            const k = i / n, t = k * 1.08 * (kern.FLAMME - 1), j = Math.min(kern.FLAMME - 2, Math.floor(t)), u = t - j, da = P9[j * 2 + 2] - P9[j * 2], db = P9[j * 2 + 3] - P9[j * 2 + 1], x = P9[j * 2] + da * u - cam.s, y = P9[j * 2 + 1] + db * u, sw = Math.sin(k * 7 + state.zeit * 3 + dv * 3) * (0.006 + 0.012 * lage) * k;
            B.punkt(x + sw, y + sw * 0.6, da, db, dick * (0.5 + 0.5 * aus) * (1.15 - 0.55 * k) * Math.sqrt(Math.max(0, 1 - k ** 5)) * (1 + 0.3 * Math.sin(k * 9 - state.zeit * 6 + dv)), k * f.lang * 2.4 + dv, fr, fg, fb, al * Math.min(1, aus * 2.4) * (1 - 0.3 * k) * imLoch(x, y));
          }
          gemeinsam(G.band); B.male(G.band, 1);
        }
      } else if (f.art === "pulsar") {
        const puls = 0.8 + 0.2 * Math.sin(S.zeit * 19);
        for (let k = 0; k < 2; k += 1) {
          const R = kern.strahl(f, S.zeit, L, k, STR); B.n = 0; const n = 40;
          for (let i = 0; i <= n; i += 1) { const t = i / n, d = t * R.lang; let x = a + R.cs * d, y = f.q + R.cq * d, s = 1 - Math.max(0, (t - 0.86) / 0.14); if (R.gebogen) { const z = t * t; x += (LO[0] - (a + R.cs * R.lang)) * z; y += (L.q - (f.q + R.cq * R.lang)) * z; s = imLoch(x, y); } B.punkt(x, y, R.cs, R.cq, 0.055 + 0.03 * t, d * 2, 0.45, 0.72, 1, s * puls); }
          gemeinsam(G.band); B.male(G.band, 2);
        }
      }
    }
  }
  function koerper(S, b, rest, vonA, bisA) {
    const a = b.s + b.vs * rest - cam.s, q = b.q + b.vq * rest; if (a < vonA || a > bisA) return; const L = S.loch, d = Math.hypot(L.s - b.s, L.q - b.q), heiss = LO[2] > 0 ? clamp(1 - (d - L.r) / 0.14, 0, 1) * L.m : 0, an = 1, X = schau(S.g);
    const zug = heiss > 0 ? { zx: (L.s - b.s) / (d || 1), zy: (L.q - b.q) / (d || 1), zk: heiss * heiss * 0.16 } : null;
    if (heiss > 0.25 && Math.random() < heiss * 0.6 && !state.endet) teil(b.s, b.q, b.vs + zufallig(-0.1, 0.1), b.vq + zufallig(-0.1, 0.1), 0.5, 0.005 + b.r * 0.08, HEISS, { art: 1, zieh: 2 });
    if (b.art === ART.FELS) {
      const klein = b.leicht || b.r < 0.05, n = klein ? PLATTEN[b.bild % PLATTEN.length] : BROCKEN[b.bild % BROCKEN.length], B = BOGEN[`fels${n}`]; if (!B) return;
      // Längliche Steine so gross, dass ihre Fläche der Trefferfläche entspricht
      const k = Math.sqrt(Math.max(B[2], B[3]) / Math.min(B[2], B[3])); ding(`fels${n}`, a, q, b.r * 2.06 * k, b.dreh, an, 1, 0, zug); if (b.schnell && b.vs * b.vs + b.vq * b.vq > 0.1 && Math.random() < 0.3) teil(b.s, b.q, 0, 0, 0.45, b.r * 0.5, X.staub, { a: 0.3, zieh: 0.4 });
    } else if (b.art === ART.DROHNE) {
      const wach = b.wach || 0, blinkt = wach > 0 && wach < 0.85 ? Math.floor(wach * 9) % 2 : wach > 0; ding(blinkt ? "drohne" : "drohneaus", a, q, b.r * 3, (view.quer ? 0 : Math.PI / 2) + clamp(b.vq * 0.7, -0.5, 0.5), an, 2, 0, zug);
      if (blinkt) { glanz(a, q, 0.1, ROT, 0.85); } if (wach > 0.85 && Math.random() < 0.7) teil(b.s, b.q, -b.vs * 0.2, -b.vq * 0.2, 0.4, 0.008, ROT, { zieh: 0.5 });
    } else if (b.art === ART.KOMET) { ding("eis", a, q, b.r * 2.4, b.dreh, an, 2, 0, zug); glanz(a, q, 0.13, EIS, 0.8); const v = Math.hypot(b.vs, b.vq) || 1; licht(a - b.vs / v * 0.2, q - b.vq / v * 0.2, 0.5, 0.05, b.vs / v, b.vq / v, EIS, 0.8, 1); if (!state.endet) for (let i = 0; i < 2; i += 1) teil(b.s + zufallig(-0.01, 0.01), b.q + zufallig(-0.01, 0.01), b.vs * 0.25 + zufallig(-0.04, 0.04), b.vq * 0.25 + zufallig(-0.04, 0.04), 0.9, 0.007, EIS, { zieh: 0.6 }); }
  }
  const GROSS = 0.155;      // so lang ist das Schiff
  const FAD0 = [0, 0, 0], FAD1 = [0, 0, 0];
  const SPURF = [0.42, 0.85, 1];
  function spur(S) {
    if (SPUR[spurN].a <= 0) return; const n = SPUR.length, B = G.baender; let vor = null; B.n = 0;
    for (let i = 0; i < n; i += 1) { const p = SPUR[(spurN - i + n) % n]; if (p.a <= 0.01) break; const da = vor ? vor.s - p.s : S.vs, db = vor ? vor.q - p.q : S.vq, k = p.a * p.a; B.punkt(p.s - cam.s, p.q, da || 1e-4, db, (0.007 + 0.024 * k) * (1 + 0.7 * (p.g || 0)), i, lerp(SPURF[0], 1, p.h), lerp(SPURF[1], 0.72, p.h), lerp(SPURF[2], 0.4, p.h), k * (0.55 + 0.6 * p.h)); vor = p; }
    gemeinsam(G.band); B.male(G.band, 0);
  }
  function schiff(S, rest, te) {
    const L = S.loch, v = Math.hypot(S.vs, S.vq) || 1; const gross = GROSS * (view.U < 340 ? 1.1 : 1); let a = S.s + S.vs * rest - cam.s, q = S.q + S.vq * rest, w = Math.atan2(S.vq, S.vs), al = 1, x = 0, k = gross, zug = null; const g = state.grund; KERNORT[0] = a; KERNORT[1] = q; G.dinge.st = state.endet ? (state.grund === "loch" ? 4 : 0) : 1; G.lichter.st = state.endet ? 0 : 1;
    if (state.endet) {
      const F = state.fall;
      if (g === "loch") {
        // Gestreckt, wie es sich gehört: Das Schiff legt sich als immer längerer Faden
        // um den Ring und läuft dann hinein. Gezeichnet in Scheiben, jede an ihrem Ort
        // der Bahn; die Spitze ist voraus.
        const B = BOGEN.schiff; if (!B || te > 2) return; const w0 = Math.atan2(F.q - L.q, F.s - L.s), sinn = Math.sign((F.s - L.s) * F.vq - (F.q - L.q) * F.vs) || 1, r0 = Math.max(L.r, Math.hypot(F.s - L.s, F.q - L.q)), v0 = Math.max(0.5, Math.hypot(F.vs, F.vq)), n = 76, dehnung = 1 + 3.4 * Math.min(1, te / 0.95) ** 1.4, hoch = gross * B[3] / B[2];
        const ort = (t, aus) => { if (t < 0) { aus[0] = F.s + F.vs * t; aus[1] = F.q + F.vq * t; aus[2] = r0; return; } const r = r0 + L.r * (0.42 * weich(t / 0.3) - 1.05 * weich((t - 0.55) / 0.8)), ph = w0 + sinn * (v0 / r0 * 0.62 * t + 2.4 * t * t); aus[0] = L.s + Math.cos(ph) * r; aus[1] = L.q + Math.sin(ph) * r; aus[2] = r; };
        // Der Faden selbst bleibt glatt: Nur seine Glieder wandern mit dem gebogenen Raum, sie zerlaufen nicht.
        const gebogen = (p) => { const x = p[0] - L.s, y = p[1] - L.q, r = Math.hypot(x, y) || 1e-4, k = 0.5 * (r + Math.sqrt(r * r + 4 * LN[2] * LN[2])) * Math.min(1, Math.max(0, r / (L.r * 1.1))) ** 0.6 / r; p[0] = L.s + x * k; p[1] = L.q + y * k; };
        for (let i = 0; i < n; i += 1) {
          const k0 = (i + 0.5) / n, t0 = te + gross / v0 * 0.5 - (1 - k0) * gross / v0 * dehnung, d = gross / v0 * dehnung / n * 0.62; ort(t0 - d, FAD0); ort(t0 + d, FAD1); gebogen(FAD0); gebogen(FAD1); const ds = FAD1[0] - FAD0[0], dq = FAD1[1] - FAD0[1], len = Math.hypot(ds, dq) || 1e-4, tief = clamp((FAD1[2] - L.r * 0.86) / (L.r * 0.16), 0, 1); if (tief <= 0) continue;
          const heiss = clamp(te * 1.1 - 0.35 - (1 - k0) * 0.5, 0, 1); G.dinge.dazu((FAD0[0] + FAD1[0]) / 2 - cam.s, (FAD0[1] + FAD1[1]) / 2, len, hoch / dehnung ** 0.95, ds / len, dq / len, (B[0] + B[2] * i / n) / 2048, B[1] / 2048, (B[0] + B[2] * (i + 1) / n) / 2048, (B[1] + B[3]) / 2048, 1 + heiss * 0.5, 1 - 0.35 * heiss, 1 - 0.75 * heiss, tief, 1, 0);
          if (i % 9 === 0 && Math.random() < heiss * 0.35) teil((FAD0[0] + FAD1[0]) / 2, (FAD0[1] + FAD1[1]) / 2, ds / len * 0.2, dq / len * 0.2, 0.35, 0.006, HEISS, { art: 1, zieh: 2.5 });
        }
        return;
      } else if (g === "seite" || g === "zurueck") { const t = te; a = F.s + F.vs * t * 0.75 - cam.s; q = F.q + F.vq * t * 0.75; w = F.w + t * 0.7; al = 1 - weich((te - 0.5) / 1.1); zug = { farbe: [0.6, 0.65, 0.8], zx: 1, zy: 0, zk: 0 }; }
      else if (g === "sonne" || g === "flamme" || g === "strahl" || g === "pulsar") { x = clamp(te / 0.95, 0.02, 1.2); a = F.s + F.vs * te * 0.18 - cam.s; q = F.q + F.vq * te * 0.18; if (x >= 1.15) return; if (Math.random() < 0.9 && te < 0.8) teil(a + cam.s + zufallig(-0.03, 0.03), q + zufallig(-0.03, 0.03), zufallig(-0.1, 0.1), zufallig(-0.1, 0.1), 0.8, 0.006, HEISS, { zieh: 0.2 }); }
      else if (g !== "zeit") {
        // Zerbrochen: neun Stücke des eigenen Bildes treiben auseinander.
        const B = BOGEN.schiff; if (!B) return; for (const p of STUECKE) { const i = p.i % 3, j = Math.floor(p.i / 3), w3 = B[2] / 3, h3 = B[3] / 3, m = gross / B[2], c = Math.cos(F.w), s = Math.sin(F.w), ox = (i - 1) * w3 * m, oy = (j - 1) * h3 * m; G.dinge.dazu(p.s - cam.s + ox * c - oy * s, p.q + ox * s + oy * c, w3 * m, h3 * m, Math.cos(p.dreh), Math.sin(p.dreh), (B[0] + i * w3) / 2048, (B[1] + j * h3) / 2048, (B[0] + (i + 1) * w3) / 2048, (B[1] + (j + 1) * h3) / 2048, 1, 1, 1, 1 - weich((p.t - 1.3) / 0.6), 1, p.t < 0.7 ? 0.28 * (1 - p.t / 0.7) : 0); }
        return;
      }
    } else {
      const nah = LO[2] > 0 ? clamp(1 - (L.d - L.r) / 0.13, 0, 1) * L.m : 0; if (nah > 0) { const d = Math.hypot(L.s - S.s, L.q - S.q) || 1; zug = { zx: (L.s - S.s) / d, zy: (L.q - S.q) / d, zk: 0.05 * nah * nah }; if (Math.random() < nah * 0.7) teil(S.s, S.q, S.vs * 0.4 + zufallig(-0.05, 0.05), S.vq * 0.4 + zufallig(-0.05, 0.05), 0.4, 0.006, HEISS, { zieh: 2.4 }); }
      const c = Math.cos(w), s = Math.sin(w), kraft = clamp(0.55 + (v - 0.4) * 1.1, 0.5, 1.5), fl = kraft * (0.9 + 0.2 * Math.random()); for (const o of [-0.1 * gross, 0.1 * gross]) { licht(a - c * gross * (0.48 + 0.25 * fl) - s * o, q - s * gross * (0.48 + 0.25 * fl) + c * o, gross * 0.76 * fl, 0.028, c, s, S.traegt ? [1, 0.75, 0.4] : [0.35, 0.8, 1], 1.1, 1); }
      // Der Scheinwerfer: Solange man herumschwingt, zeigt er, wohin es einen schleudern würde.
      if (L.an && L.k > 0.05) { const x = 0.62 * L.k; G.lichter.st = 0; licht(a + c * (gross * 0.45 + x / 2), q + s * (gross * 0.45 + x / 2), x, 0.045, c, s, [0.8, 0.93, 1], 0.42 * L.k, 1); G.lichter.st = 1; }
      // Die Wucht: Das Schiff wird heiss, und wenn es glüht, trägt es eine Haube aus Feuer.
      const hitze = clamp(S.wucht, 0, 1); if (hitze > 0.05) { const auf = Math.exp(-(state.zeit - (state.glut || -9)) * 5), h2 = hitze * hitze; glanz(a, q, 0.08 + 0.07 * h2 + 0.12 * auf, HEISS, 0.45 * h2 + auf); if (S.glueht) { const fl = 0.9 + 0.2 * Math.random(), matt = clamp((S.wucht - K.WUCHT_AUS) / 0.25, 0.25, 1); glanz(a + c * gross * 0.36, q + s * gross * 0.36, 0.075 * fl, WEISS, 0.95 * matt); for (const o of [-1, 1]) { const w2 = w + o * 0.42, c2 = Math.cos(w2), s2 = Math.sin(w2); licht(a + c * gross * 0.3 - c2 * 0.055, q + s * gross * 0.3 - s2 * 0.055, 0.21 * fl, 0.034, c2, s2, HEISS, 1.25 * matt, 1); } if (Math.random() < 0.8) teil(S.s - S.vs / v * 0.03, S.q - S.vq / v * 0.03, S.vs * 0.25 + zufallig(-0.07, 0.07), S.vq * 0.25 + zufallig(-0.07, 0.07), 0.55, 0.006, HEISS, { art: 1, zieh: 0.6 }); } }
      glanz(a - c * 0.045, q - s * 0.045, 0.05 + 0.03 * kraft, [0.3, 0.75, 1], 0.55); glanz(a, q, 0.11, schau(S.g).staub, 0.16);
    }
    ding("schiff", a, q, k, w, al, 1, x, state.endet ? zug : null);
    // Sein Spiegelbild auf der anderen Seite des Rings zerläuft; ganz nahe am Loch verschwindet es.
    if (!state.endet && LO[2] > 0) { const d = Math.hypot(a - LO[0], q - LO[1]), da = weich((d - 0.12) / 0.05); if (da > 0) { G.dinge.st = 2; ding("schiff", a, q, k, w, da, 1, x, null); } } G.dinge.st = G.lichter.st = 0;
    for (const p of BROECKEL) if (p.t < p.max) ding(`fels${p.n}`, p.s - cam.s, p.q, p.r * 2 * Math.min(1, (p.max - p.t) * 4), p.dreh, 1, 1, 0);
  }
  function teilchen() {
    const px = 1 / (view.U * view.dpr);
    for (const p of TEILE) { if (p.leben <= 0) continue; const a = p.s - cam.s, k = p.leben / p.max, al = p.a * Math.min(1, k * 1.6); if (p.art) { const v = Math.hypot(p.vs, p.vq), l = Math.max(p.gr * 2, v * 0.05); licht(a, p.q, l, Math.max(px * 2.2, p.gr * 0.7 * (0.4 + 0.6 * k)), v ? p.vs / v : 1, v ? p.vq / v : 0, [p.r, p.g, p.b], al, 1); } else glanz(a, p.q, Math.max(px * 2, p.gr * (0.5 + 0.8 * k)) * 1.6, [p.r, p.g, p.b], al); }
    const f = schau(lauf().g).staub, fahrt = Math.max(0, (cam.v || 0)); for (const p of STAUB) { const v = Math.hypot(p.va - fahrt * p.t, p.vb), gr = Math.max(px * 1.6, p.gr); licht(p.a, p.b, Math.max(gr * 2, v * 0.045), gr * 1.5, v ? (p.va - fahrt * p.t) / v : 1, v ? p.vb / v : 0, f, p.an * (0.22 + 0.3 * (p.t - 0.7)), 1); }
  }
  // Schrift und das Zeichen für die ersten Schwünge
  function schriftDazu(a, b, w, h, u0, v0, u1, v1, f, al) { G.schrift.dazu(a, b, w, h, obenC, obenS, u0 / TAFEL_W, v0 / TAFEL_H, u1 / TAFEL_W, v1 / TAFEL_H, f[0], f[1], f[2], al, 4, 0); }
  // Der Name der Gegend steht weit hinten: Alles fliegt davor vorbei.
  function nameMalen() {
    if (state.ansage) {
      const t = state.zeit - state.ansage.seit; if (t > 3.6) state.ansage = null; else if (t > 0) { const al = Math.min(weich(t / 0.6), 1 - weich((t - 2.5) / 1.1)), quer = view.quer ? view.lang : 2 * view.breit, b = Math.min(quer * 0.86 / ansageB, 1.55), h = b * 126 / TAFEL_W; schriftDazu(view.quer ? (view.vorn - view.hinten) / 2 : view.vorn * 0.5, view.quer ? 0.4 : 0, b * (1 + t * 0.012), h * (1 + t * 0.012), 0, 0, TAFEL_W, 126, [1, 0.97, 0.92], al * 0.92); }
    }
    schriftMalen();
  }
  function zeichen(S) {
    G.schrift.st = 4; for (const z of ZAHLEN) { if (!z) continue; const t = state.zeit - z.seit; if (t > 1.1) continue; const k = z.gr * 0.26 * (1 + 0.35 * Math.exp(-t * 9)), al = 1 - weich((t - 0.55) / 0.55), px = (z.i % 4) * 256, py = 128 + Math.floor(z.i / 4) * 64, hoch = 0.055 + 0.07 * t; schriftDazu(z.s - cam.s + (view.quer ? 0 : hoch), z.q - (view.quer ? hoch : 0), k, k / 4, px, py, px + 256, py + 64, [1, 0.86, 0.55], al); } G.schrift.st = 0;
    if (!S.loch.an) for (const r of RINGE) { if (r.t > 0.9) continue; const k = 1 - weich(r.t / 0.9), g = (r.r * (1 + 0.5 * weich(r.t / 0.9)) / 0.84) * 2; licht(r.s - cam.s, r.q, g, g, 1, 0, [1, 0.86, 0.6], 1.3 * k, 2); }
    const R = state.rat; if (R && !state.endet) {
      const t = state.zeit - R.seit, puls = (state.zeit * 1.15) % 1, a = R.s - cam.s; /* auf der Seite, wo das Schiff nicht ist, und dort bleibt es */ if (!R.oben) R.oben = view.quer ? (R.q > S.q && R.q < 0.36 || R.q < -0.36 ? 1 : -1) : R.s > S.s - 0.03 ? 1 : -1; const wort = (nr, s, q, x, ab) => { if (!state.worte) { const c = tafel(); c.clearRect(0, 320, TAFEL_W, 128); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = `500 42px ${schriftArt()}`; if ("letterSpacing" in c) c.letterSpacing = "5px"; c.fillText("HALTEN", 170, 353); c.fillText("LOSLASSEN", 512, 353); c.fillText("GANZ HERUM, BIS ES GLÜHT", 512, 417); if ("letterSpacing" in c) c.letterSpacing = "0px"; state.worte = true; tafelNeu = true; } const lang = nr === 2, h = 0.066, rand = view.quer ? view.lang : lang ? 0.14 : 0.44; let da = s - cam.s, dq = q; if (view.quer) dq += R.oben * ab; else { da += R.oben * ab; dq = clamp(dq, -rand, rand); } if (lang) schriftDazu(da, dq, h * 16, h, 0, 384, TAFEL_W, 448, [1, 0.93, 0.8], x); else schriftDazu(da, dq, h * 5.33, h, nr * 341.33, 320, nr * 341.33 + 341.33, 384, [1, 0.93, 0.8], x); };
      if (R.halten) { if (R.los) wort(1, S.loch.s, S.loch.q, 1, 0.07 + LO[2] * 1.05); return; } const al = Math.min(1, t * 3); wort(R.wand ? 2 : 0, R.s, R.q, al, 0.15); licht(a, R.q, 0.19, 0.19, 1, 0, [1, 0.8, 0.5], al * 0.95, 2); const r = 0.19 + 0.17 * (1 - puls); licht(a, R.q, r, r, 1, 0, [1, 0.8, 0.5], al * 0.6 * puls, 2); glanz(a, R.q, 0.05, [1, 0.85, 0.6], al * 0.8);
    }
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet wird, wann und wo ein Loch aufgeht, wohin es gezogen wird und
   * wann es zugeht. Ein Zug ist
   *   a   der Schritt, in dem er wirkt; im Multiplayer dazu 131072 × (Art + 8 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   der Ort im Raster (kern.RASTER): (s + 256) × 256 + q + 128; im
   *       Multiplayer dazu 2^24 × der Ort des vorigen
   *   c   laufende Nummer × 8 + Art (kern.TU)
   */
  let liveMs = -9; const STELLE = 131072, ORTE24 = 16777216, ortZahl = (s, q) => clamp(s + 256, 0, 65535) * 256 + clamp(q + 128, 0, 255);
  function meldeZug(art, s = 0, q = 0) {
    if (state.phase !== "spiel" || state.stumm) return; const T = state.S.tick, nr = state.zugNr, V = state.zugVor, o = ortZahl(s, q); state.zugNr += 1;
    const ort = { a: T, b: o, c: nr * 8 + art }; aufnahme?.zug(state.S.punkte, ort); state.zugVor = { a: T, art, o };
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = V && T - V.a <= 63, p = state.S.punkte, zug = { a: T + (mit ? STELLE * (V.art + 8 * (T - V.a)) : 0), b: o + (mit ? ORTE24 * V.o : 0), c: ort.c };
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(p, zug), 3); else { liveMs = ms; live.zug(p, zug); }
  }
  function nachSchritt(S) { ereignisse(S); if (!state.demo && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art, s = 0, q = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false; const ok = kern.tu(state.S, art, s, q); if (ok) meldeZug(art, s, q); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger und Maus
  // ---------------------------------------------------------------------------
  // Es gilt der Finger, der zuletzt aufgesetzt hat: Mit zwei Daumen lässt sich
  // im Wechsel ein Loch nach dem anderen setzen.
  const finger = { id: null, x0: 0, y0: 0, s0: 0, q0: 0, zs: 0, zq: 0, ms: 0 };
  const inRaster = (s, q) => [Math.round(s * K.RASTER), Math.round(q * K.RASTER)];
  function fingerAn(id, x, y) {
    const [s, q] = ortVon(x, y), [rs, rq] = inRaster(s, q); finger.id = id; finger.x0 = x; finger.y0 = y; finger.offen = true;
    if (handle(TU.AUF, rs, rq)) { const L = state.S.loch; finger.s0 = finger.zs = L.s; finger.q0 = finger.zq = L.q; finger.ms = performance.now(); if (state.rat) state.rat.halten = true; }
  }
  // Das Loch lässt sich ziehen, träge: gemeldet wird nur, was sich lohnt.
  function fingerZug(id, x, y) {
    if (finger.id !== id || !state.S?.loch.an) return; const dx = (x - finger.x0) / view.U / cam.zoom, dy = (y - finger.y0) / view.U / cam.zoom, s = finger.s0 + (view.quer ? dx : -dy), q = finger.q0 + (view.quer ? dy : dx), ms = performance.now();
    if (Math.hypot(s - finger.zs, q - finger.zq) < 0.035 || ms - finger.ms < 110) return; finger.ms = ms; finger.zs = s; finger.zq = q; handle(TU.ZIEH, ...inRaster(s, q));
  }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; handle(TU.ZU); }
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return; if (event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; try { host.setPointerCapture?.(event.pointerId); } catch { /* schon weg */ } fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => { if (finger.id === event.pointerId) fingerZug(event.pointerId, ...ortIm(event)); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => { if (finger.id !== null) fingerAus(finger.id); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  document.addEventListener("keydown", (event) => { if ((event.code !== "Space" && event.code !== "Enter") || event.repeat || state.phase !== "bereit" || shell.live || !bereit) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA" || tag === "A") return; event.preventDefault(); losGehts(); });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) { if (kern.tu(S, e.art, e.s, e.q)) meldeZug(e.art, e.s, e.q); }
      kern.schritt(S); nachSchritt(S);
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start fliegt das Schiff von selbst – nie vom Anfang an, sonst meint man, die eigene Runde laufe
  // schon. Zu sehen ist das zweite Gebiet. Den Piloten bis dahin vorauszurechnen dauert zu lange; darum
  // stehen hier seine Züge ([Schritt, Zug, s, q]) durchs erste, still nachgespielt. Ändert sich der Kern,
  // müssen sie neu her.
  const DEMO = [
    { saat: 3, zuege: [[46, 1, 61, -13], [74, 3, 0, 0], [229, 1, 234, 12], [257, 3, 0, 0], [305, 1, 302, -30], [458, 3, 0, 0]] },
    { saat: 4, zuege: [[46, 1, 61, -13], [74, 3, 0, 0], [228, 1, 233, 12], [255, 3, 0, 0], [309, 1, 306, -29], [459, 3, 0, 0]] },
    { saat: 6, zuege: [[45, 1, 61, 13], [72, 3, 0, 0], [261, 1, 264, 1], [419, 3, 0, 0]] },
    { saat: 7, zuege: [[45, 1, 61, 13], [73, 3, 0, 0], [227, 1, 232, -12], [255, 3, 0, 0], [374, 1, 369, 7], [540, 3, 0, 0]] }
  ], DEMO_S = 34; let demoNr = Math.floor(Math.random() * DEMO.length), demoDa = false;
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO.length; const { saat, zuege } = DEMO[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))); let i = 0;
    while (!S.aus && S.g < 1 && S.tick < 3000) { for (; i < zuege.length && zuege[i][0] === S.tick; i += 1) kern.tu(S, zuege[i][1], zuege[i][2], zuege[i][3]); kern.schritt(S); }
    S.ereignis.length = 0; state.demo = { S, P: kern.pilotNeu({ guete: "vorfuehrung", saat }), rest: 0, bis: S.tick + DEMO_S * HZ }; anfang(S);
  }
  function demoTakt(dt) {
    if (!demoDa) return; if (!state.demo || state.demo.S.g > 1 || state.demo.S.aus || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 8);
    while (D.rest >= 1) { D.rest -= 1; for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.s, e.q); kern.schritt(D.S); ereignisse(D.S); if (!state.demo) return; }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { cam.s = camAlt = S.s + 0.05; cam.q = S.q; cam.zoom = 1; cam.fest = 0; cam.dehn = 0; for (const p of TEILE) p.leben = 0; for (const w of WELLEN) w.a = 0; for (const p of SPUR) p.a = 0; for (const p of STAUB) staubNeu(p, true); STUECKE.length = 0; ZAHLEN.length = 0; RINGE.length = 0; BROECKEL.length = 0; state.wurf = 0; state.glut = -9; state.umlauf = -9; state.bruch = -9; }
  // Die ersten Schwünge zeigt ein Ring, wo man halten kann; später noch einmal vor der ersten geschlossenen Kette.
  function ratTakt(dt) {
    const S = state.S, wand = S.g > 0; if (state.phase !== "spiel" || state.endet || state.autopilot || S.durch || (wand ? ketteKann : !state.neuling || state.schwuenge >= 4)) { state.rat = null; return; }
    state.ratUhr -= dt; const R = state.rat;
    if (S.loch.an) { if (R) { R.halten = true; if (state.ratUhr <= 0) { state.ratUhr = 0.06; R.los = S.loch.t > 0.12 && kern.loslassen(S, R.wand); } } return; }
    if (R && (R.halten || S.s > R.s + 0.1)) { state.rat = null; state.ratUhr = 0.25; return; }
    if (!R && state.ratUhr <= 0) { state.ratUhr = wand ? 0.3 : 0.12; const n = wand ? kern.wandRat(S) : kern.rat(S); if (n) state.rat = { ...n, seit: state.zeit, halten: false, los: false }; }
  }
  function takt(dt) {
    state.zeit += dt; if (state.halt > 0) state.halt -= dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt); else if (state.phase === "spiel" && !state.endet && !glWeg) { spielTakt(dt); ratTakt(dt); }
    const S = lauf(); if (!S || !bereit) return; const vor = cam.s; kameraTakt(dt, S); cam.v = dt > 0 ? lerp(cam.v || 0, (cam.s - vor) / dt, 0.2) : 0; schauTakt(dt, S); if (!state.demo) { kulissenTakt(S); uhrZeigen(S); }
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const roh = (now - last) / 1000, dt = clamp(roh, 0, 0.1); last = now; gueteTakt(roh); messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Aus derselben Saat und denselben Handlungen entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8), art = z.c - nr * 8, a = z.a % STELLE, va = Math.floor(z.a / STELLE), b = z.b % ORTE24, vb = Math.floor(z.b / ORTE24), l = [], eins = (n, x, t, o) => ({ nr: n, art: x, a: t, s: Math.floor(o / 256) - 256, q: (o % 256) - 128, t: z.t });
    if (nr > zugErwartet && va) l.push(eins(nr - 1, va % 8, a - Math.floor(va / 8), vb)); if (nr >= zugErwartet) { l.push(eins(nr, art, a, b)); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art, e.s, e.q); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); kern.schritt(state.S); nachSchritt(state.S); }
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 40000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt(); if (!state.S.aus) zuegeAnwenden();
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return; if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); ansagen(schau(0).name); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit" || !bereit) return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; state.ansage = null; ladeEl?.remove(); ladeEl = null; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8); ansagen(schau(0).name); state.ansage.seit = 0.7;
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, halt: 0, ruck: 0, blitz: 0, schwuenge: 0, rat: null, ratUhr: 0.4, ansage: null, zugNr: 0, zugVor: null, stumm: false, oeffnet: -9 });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); finger.id = null; shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt swl-prompt", "Halte den Finger neben das Schiff: Dort entsteht ein schwarzes Loch, und das Schiff schwingt darum herum. Loslassen schleudert es weiter."); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    if (!demoDa) { ladeEl = shell.el("div", "swl-laden"); ladeEl.append(shell.el("div", "swl-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = !bereit; }
    messen(); if (!gl) { ladeEl?.replaceChildren(shell.el("p", "swl-fehlt", "Dieser Browser kann das Bild nicht zeichnen (WebGL 2 fehlt). Auf einem neueren Gerät klappt es.")); return; } if (!G && !glWeg) grafikBauen(); if (demoDa) demoNeu(); last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0, ersteBilder = null; function ladeStand(k) { ladeAnteil = k; ladeEl?.firstChild?.style.setProperty("--k", String(k)); }
  async function ladeErstes() {
    const l = ["bogen", "relief", gemaeldeName("nebel"), "nebel-t"]; let n = 0; await Promise.all(l.map((x) => ladeBild(x).then(() => { if (G) bildFertig(x); n += 1; ladeStand(n / l.length); }))); bereit = true; if (promptEl) promptEl.hidden = false;
    // Ab jetzt startet ein Tipp die Runde; die Vorführung wartet noch auf das Bild des zweiten Gebiets.
    (async () => {
      await holeSchau(1); demoDa = true; ladeEl?.remove(); ladeEl = null; if (state.phase === "bereit") demoNeu();
      for (let g = 2; g < 6; g += 1) await holeSchau(g); state.alles = true;
    })();
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  const GRUND = { loch: "Ins Loch gefallen", seite: "Ins Leere abgetrieben", zurueck: "Zurückgefallen", fels: "Mit einem Felsen zusammengestossen", wrack: "An einem Wrack zerschellt", drohne: "Von einer Drohne erwischt", komet: "Von einem Kometen getroffen", sonne: "In die Sonne geflogen", flamme: "Von einer Flamme erfasst", strahl: "Vom Strahl getroffen", pulsar: "In den Pulsar geflogen", zeit: "" };
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS); meldeZug(TU.SCHLUSS); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    state.phase = "ende"; const S = state.S, punkte = S.punkte; state.punkte = punkte; const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      rechnung: S.boni ? [{ was: "Strecke", punkte: punkte - S.bonus }, { was: S.boni > 1 ? `Zeitbonus, ${S.boni} Welten` : "Zeitbonus, 1 Welt", punkte: S.bonus }] : null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer || S.tick / HZ)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Schwarzes Loch", area: "geschwindigkeit", accent: "#E9A24B", accentDark: "#2b1a3f", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "blackHole", fassung: "z3", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "blackHole", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z3", zufall }) || null; }
  view.gross = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) >= 2300 && !window.matchMedia?.("(pointer: coarse)").matches;
  startRun(); if (gl && view.gross && gl.getParameter(gl.MAX_TEXTURE_SIZE) < 5120) view.gross = false;
  ersteBilder = gl ? ladeErstes() : Promise.resolve(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = kern.neueWelt(() => 0); W.saat = state.S.W.saat; const l = []; for (let g = 0; l.length < n; g += 1) { const X = kern.gebiet(W, g); for (const f of X.fest) l.push(`${f.art} ${f.s.toFixed(3)} ${f.q.toFixed(3)}`); for (const b of X.koerper) l.push(`${b.art} ${b.s.toFixed(3)} ${b.q.toFixed(3)} ${b.r.toFixed(3)}`); } return l.slice(0, n).join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSchwarzesLoch = {
    K, kern, state, view, cam, takt, zeichnen, losGehts, kursText, messen, fingerAn, fingerZug, fingerAus, ortVon, aufSchirm, anfang, guete,
    bereit: () => bereit, alles: () => Boolean(state.alles), hatSchau, schau, SCHAU,
    // Ein Bildpunkt lesen erzwingt das Zeichnen (für Zeitmessungen).
    fertigMalen: () => { const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; }, gl: () => gl,
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Mitten in eine Gegend springen (nur für Bilder und Prüfungen, nie im Spiel).
    springe(g, weiter = 0.02) { const S = state.S; Object.assign(S, { g, s: kern.vonG(g) + weiter, weitest: kern.vonG(g) + weiter, q: 0, vs: 0.5, vq: 0.1, koerper: [], fest: [], geladen: g - 1, naechst: 1e9, naechstF: 1e9, durch: 0, front: -9, wellen: 0 }); S.loch.an = false; S.loch.m = 0; anfang(S); },
  };
})();
