/*
 * gepaeckkontrolle.js – Gepäckkontrolle
 * ---------------------------------------------------------------------------
 * Ein Koffer nach dem anderen fährt unter dem Röntgengerät durch. Ein Tipp auf
 * etwas, das nicht ins Flugzeug darf, reisst es heraus: 10 Punkte gleich hinter
 * dem ersten Bogen, 1 am Ende des Schirms (der Massstab steht am Rand). Ein
 * sauberer Koffer lässt sich weiterwischen: Er schiesst hinaus (3 bis 1 Punkte),
 * und das Band rückt rasch nach – so macht das Tempo, wer gut schaut. Acht
 * Griffe ohne Fehler vervielfachen alles Weitere, bis fünffach.
 *
 * Wer Harmloses antippt, sprengt den Koffer: Wäsche fliegt, das Band steht, die
 * Serie ist weg, und drei Leute mehr stehen an. Reicht die Schlange gut vier
 * Sekunden bis in die Tür, ist Schluss – und natürlich, wenn etwas Verbotenes
 * hinten hinausfährt.
 *
 * Mit der Zeit wird das Band schneller, und es liegt mehr in den Koffern; dazu
 * kommen Lebewesen (als Skelett, sie gehen im Koffer umher), Dinge, die sich
 * ähnlich sehen, Bleidecken, die erst unterwegs verrutschen, Leute mit ganz
 * eigenem Gepäck (Koch, Taucher, Ritter, der Tod …) und die Nacht, in der das
 * Gerät von Weiss auf Schwarz umschaltet.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 */
(() => {
  "use strict";

  // KERN-ANFANG (die Prüfungen lesen den Kern von hier bis KERN-ENDE und
  // rechnen damit ohne Browser)
  const kern = (() => {
    const TAKT_MS = 1000 / 60, HZ = 60, DT = 1 / HZ;
    const PI = 3.141592653589793, TAU = 2 * PI;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Die Handlungen (0 bis 7). START und SCHLUSS gehören dem Gerüst.
    //   TIPP    p = x · 256 + 4096 · (y · 256): ein Ort auf dem Band
    //   WEITER  p = Nummer des Koffers, der durchgewinkt wird
    //   FALSCH  p = Nummer des Koffers · 32 + Nummer des Dings darin: Ein Finger
    //           lag auf etwas Harmlosem und ging wieder hoch, ohne zu schieben
    const TU = { START: 0, TIPP: 1, WEITER: 2, FALSCH: 3, SCHLUSS: 7 };

    // -----------------------------------------------------------------------
    // Das Band. Eine Einheit ist etwa eine Handbreit. x zählt quer (0 bis
    // BREIT), y den Weg: Bei 0 kommt ein Koffer unter der Haube hervor, bei
    // LANG verschwindet er wieder. Wo ein Koffer ist, sagt seine Vorderkante.
    // -----------------------------------------------------------------------
    const K = {
      TAKT_MS, BREIT: 9.6, LANG: 12,
      LUFT: 0.7,             // Abstand zweier Koffer
      VORRAT: -8,            // so weit vor der Haube werden sie aufs Band gelegt
      DANACH: 9,             // so weit hinter dem Schirm sind sie aus der Welt
      SCHON: 5.7,            // weiter vorn eilt das Band nicht mehr
      EILE: 8.5,             // so viel schneller rückt es nach
      HALT: 78,              // so lange (Schritte) steht es nach einem falschen Tipp
      STUFE: 8, MAL: 5,      // so viele Griffe ohne Fehler je Stufe, und die höchste
      TUER: 12,              // so viele Wartende reichen bis zur Tür
      GEDULD: 270,           // so lange (Schritte) darf jemand in der Tür stehen
      DRAENGT: 3,            // so viele kommen bei jedem falschen Tipp dazu
      NAH: 0.42, WEIT: 0.95, // so nah am Verbotenen gilt der Tipp immer, so nah, wenn nichts Harmloses darunter liegt
    };

    // -----------------------------------------------------------------------
    // Was in den Koffern liegt. Masse in Zehnteln einer Einheit, der Länge nach
    // entlang x. v: 0 harmlos, 1 verboten, 2 lebt (auch verboten). s: Strecken
    // [x0, y0, x1, y1, Radius], aus denen die Trefferfläche besteht. ab: von
    // dieser Sekunde an kommt es vor.
    // -----------------------------------------------------------------------
    const DINGE = {
      messer: { v: 1, ab: 0, l: 46, b: 11, s: [[-19, 0, 20, 0, 4.5]] },
      schere: { v: 1, ab: 0, l: 38, b: 24, s: [[-16, 0, 2, 0, 4], [12, -6, 12, -6, 6], [12, 6, 12, 6, 6]] },
      axt: { v: 1, ab: 0, l: 46, b: 22, s: [[-14, 0, 21, 0, 2.8], [-16, -4, -16, 6, 6]] },
      saege: { v: 1, ab: 0, l: 52, b: 17, s: [[-22, -1, 8, 0, 5], [18, 1, 18, 1, 7]] },
      schwert: { v: 1, ab: 11, l: 64, b: 16, s: [[-29, 0, 28, 0, 3], [17, -5, 17, 5, 3]] },
      hackbeil: { v: 1, ab: 11, l: 42, b: 15, s: [[-13, 0, 3, 0, 7], [9, -3, 19, -3, 2.8]] },
      rakete: { v: 1, ab: 18, l: 58, b: 11, s: [[-22, 0, -4, 0, 5], [0, 0, 27, 0, 2.2]] },
      stern: { v: 1, ab: 22, l: 26, b: 26, s: [[0, 0, 0, 0, 9]] },
      dreizack: { v: 1, ab: 26, l: 60, b: 20, s: [[-26, -7, -16, -7, 2.6], [-26, 0, -16, 0, 2.6], [-26, 7, -16, 7, 2.6], [-14, 0, 28, 0, 2.5]] },
      kettensaege: { v: 1, ab: 30, l: 60, b: 23, s: [[-26, 2, -4, 2, 4.5], [7, 0, 18, 0, 9]] },
      sackmesser: { v: 1, ab: 36, l: 44, b: 26, s: [[-9, 4, 12, 4, 5], [-13, 1, -19, -9, 3], [0, -2, 6, -9, 3]] },
      sense: { v: 1, ab: 40, l: 62, b: 28, s: [[-26, 10, 28, 8, 2.6], [-26, 6, -18, -7, 3], [-18, -7, 6, -12, 3]] },
      kanister: { v: 1, ab: 46, l: 27, b: 32, s: [[-4, -4, -4, 8, 9], [4, -4, 4, 8, 9]] },
      morgenstern: { v: 1, ab: 52, l: 50, b: 22, s: [[-14, 0, -14, 0, 10], [-3, 2, 5, 3, 2], [7, 2, 24, -2, 2.8]] },
      dolch: { v: 1, ab: 56, l: 42, b: 17, s: [[-18, -4, -8, 2, 3.4], [-8, 2, 6, 2, 3.6], [8, 1, 19, -1, 3]] },
      falle: { v: 1, ab: 62, l: 40, b: 28, s: [[-4, 0, 4, 0, 12.5], [-16, 0, 16, 0, 4]] },
      blatt: { v: 1, ab: 68, l: 27, b: 27, s: [[0, 0, 0, 0, 12.5]] },

      huhn: { v: 2, ab: 20, l: 30, b: 32, lauf: 9, s: [[1, 2, 1, 2, 10], [-9, -10, -9, -10, 5]] },
      katze: { v: 2, ab: 34, l: 46, b: 28, lauf: 6, s: [[-8, 0, 10, 0, 8], [-17, -6, -17, -6, 6]] },
      schlange: { v: 2, ab: 48, l: 60, b: 20, lauf: 7, s: [[-26, 0, 26, 0, 6]] },
      pinguin: { v: 2, ab: 58, l: 24, b: 40, lauf: 6, s: [[0, -8, 0, 9, 9]] },
      krokodil: { v: 2, ab: 70, l: 72, b: 20, lauf: 3, s: [[-30, 0, 30, 0, 5], [-6, 0, 10, 0, 7]] },
      hase: { v: 2, ab: 999, l: 26, b: 30, lauf: 9, s: [[0, 3, 0, 3, 10], [-5, -9, -3, -12, 4]] },
      mannOben: { v: 2, ab: 999, l: 76, b: 40, lauf: 0, s: [[-27, 0, -27, 0, 8], [-14, 0, 30, 0, 12]] },
      mannUnten: { v: 2, ab: 999, l: 76, b: 36, lauf: 0, s: [[-30, 0, -20, 0, 10], [-18, -4, 26, -6, 7], [-18, 6, 26, 6, 7]] },

      teddy: { v: 0, l: 26, b: 32, s: [[0, 6, 0, 6, 8.5], [0, -8, 0, -8, 7.5]] },
      banane: { v: 0, l: 32, b: 15, s: [[-12, -3, -4, 3, 3.8], [-4, 3, 5, 3, 3.8], [5, 3, 13, -3, 3.4]] },
      buch: { v: 0, l: 24, b: 30, s: [[-5, -9, -5, 9, 6], [5, -9, 5, 9, 6]] },
      ente: { v: 0, l: 25, b: 24, s: [[2, 4, 2, 4, 8], [-5, -6, -5, -6, 5.5]] },
      kopfhoerer: { v: 0, l: 28, b: 28, s: [[-10, 6, -10, 6, 5], [10, 6, 10, 6, 5], [-9, -5, 0, -11, 2.5], [0, -11, 9, -5, 2.5]] },
      schuh: { v: 0, l: 34, b: 16, s: [[-10, 3, 11, 3, 5], [9, -3, 9, -3, 4.5]] },
      brezel: { v: 0, l: 26, b: 21, s: [[-5, 0, 5, 0, 8.5]] },
      kamera: { v: 0, l: 30, b: 22, s: [[-6, 0, 6, 0, 9]] },
      socke: { v: 0, l: 22, b: 27, s: [[-4, -10, -4, 5, 4.6], [-3, 7, 6, 7, 4.4]] },
      buegel: { v: 0, l: 44, b: 25, s: [[-19, 8, 19, 8, 2], [-19, 7, 0, -2, 2], [0, -2, 19, 7, 2], [0, -8, 0, -8, 3]] },
      foehn: { v: 0, l: 32, b: 28, s: [[-10, -5, 7, -5, 7], [8, 2, 9, 11, 3.6]] },
      ukulele: { v: 0, l: 58, b: 19, s: [[-19, 0, -8, 0, 8.5], [0, 0, 26, 0, 2.8]] },
      zahnbuerste: { v: 0, l: 34, b: 6, s: [[-15, 0, 15, 0, 2.4]] },
      brille: { v: 0, l: 32, b: 13, s: [[-8, 0, -8, 0, 5.5], [8, 0, 8, 0, 5.5]] },
      wecker: { v: 0, l: 24, b: 29, s: [[0, 2, 0, 2, 11]] },
      schirm: { v: 0, l: 60, b: 15, s: [[-22, 0, 10, 0, 4], [12, 0, 25, 1, 2.6]] },
      kamm: { v: 0, l: 38, b: 10, s: [[-16, 0, 16, 0, 4.4]] },
      lippenstift: { v: 0, l: 20, b: 7, s: [[-7, 0, 7, 0, 3]] },
      bumerang: { v: 0, l: 36, b: 20, s: [[-15, 7, 0, -6, 3.6], [0, -6, 15, 7, 3.6]] },
      kelle: { v: 0, l: 46, b: 15, s: [[-15, 0, -15, 0, 7], [-6, 0, 21, 0, 2]] },
      besen: { v: 0, l: 48, b: 14, s: [[-17, 0, -6, 0, 6], [2, 0, 21, 0, 2.6]] },
      pfanne: { v: 0, l: 54, b: 27, s: [[-13, 0, -13, 0, 12.5], [1, 0, 25, 0, 2.6]] },
      platte: { v: 0, l: 29, b: 29, s: [[0, 0, 0, 0, 13.5]] },
      lampe: { v: 0, l: 38, b: 13, s: [[-13, 0, -13, 0, 5.5], [-6, 0, 16, 0, 4]] },
      flipflop: { v: 0, l: 30, b: 13, s: [[-9, 0, 9, 0, 5.2]] },
      schlaeger: { v: 0, l: 62, b: 24, s: [[-22, 0, -14, 0, 10.5], [-2, 0, 28, 0, 2.5]] },
      wuerfel: { v: 0, l: 24, b: 16, s: [[-6, 1, -6, 1, 5.5], [6, -1, 6, -1, 5.5]] },
      laptop: { v: 0, l: 38, b: 27, s: [[-10, -5, 10, -5, 7], [-10, 5, 10, 5, 7]] },
      birne: { v: 0, l: 16, b: 25, s: [[0, -4, 0, -4, 7.5], [0, 7, 0, 7, 4]] },
      maske: { v: 0, l: 36, b: 28, s: [[-8, 3, 6, 3, 7.5], [14, -11, 15, 6, 2.5]] },
      flosse: { v: 0, l: 46, b: 19, s: [[-16, 0, 4, 0, 7], [14, 0, 14, 0, 5]] },
      trompete: { v: 0, l: 54, b: 19, s: [[-22, 0, -22, 0, 7], [-16, 0, 25, -1, 3], [-2, 3, 10, 3, 5]] },
      unterhose: { v: 0, l: 30, b: 23, s: [[-7, -3, 7, -3, 7], [-8, 6, -8, 6, 5], [8, 6, 8, 6, 5]] },
      zwerg: { v: 0, l: 21, b: 38, s: [[0, 6, 0, 8, 8.5], [0, -11, 0, -4, 4.5]] },
      gebiss: { v: 0, l: 24, b: 18, s: [[-3, 0, 3, 0, 8]] },
      kaese: { v: 0, l: 30, b: 20, s: [[-3, 3, 8, 3, 6.5], [8, -3, 8, -3, 5]] },
      hut: { v: 0, l: 32, b: 24, s: [[-13, 9, 13, 9, 2.6], [0, -5, 0, 3, 8]] },
      schluessel: { v: 0, l: 24, b: 24, s: [[0, -6, 0, -6, 5], [-3, 3, -6, 9, 3], [3, 3, 5, 9, 3]] },
      glocke: { v: 0, l: 26, b: 28, s: [[0, 3, 0, 3, 10], [0, -10, 0, -10, 3]] },
    };
    const NAMEN = Object.keys(DINGE), VERBOTEN = NAMEN.filter((n) => DINGE[n].v === 1), TIERE = NAMEN.filter((n) => DINGE[n].v === 2 && DINGE[n].ab < 900), HARMLOS = NAMEN.filter((n) => DINGE[n].v === 0);
    // Aus den Strecken werden Kreise, in Einheiten.
    NAMEN.forEach((n, nr) => {
      const D = DINGE[n]; D.nr = nr; D.k = []; D.flaeche = D.l * D.b / 100;
      for (const [x0, y0, x1, y1, r] of D.s) { const l = laenge(x1 - x0, y1 - y0), m = Math.max(0, Math.ceil(l / (r * 1.3))); for (let i = 0; i <= m; i += 1) { const t = m ? i / m : 0; D.k.push([lerp(x0, x1, t) / 10, lerp(y0, y1, t) / 10, r / 10]); } }
    });
    // Was einander auf den ersten Blick ähnlich sieht
    const AEHNLICH = {
      schwert: ["schirm", "schlaeger", "ukulele"], saege: ["kamm", "zahnbuerste"], blatt: ["platte"], dolch: ["banane", "bumerang"], rakete: ["lippenstift", "lampe", "zahnbuerste"], falle: ["gebiss", "platte"], schere: ["brille", "schluessel"],
      messer: ["zahnbuerste", "kelle", "flosse"], stern: ["schluessel", "wuerfel"], axt: ["ukulele", "pfanne"], hackbeil: ["flosse", "buch"], dreizack: ["besen", "kelle"], kettensaege: ["foehn", "trompete"], sackmesser: ["kamm", "schluessel"], sense: ["schirm", "bumerang", "buegel"],
      kanister: ["buch", "laptop"], morgenstern: ["glocke", "kelle", "besen"],
    };

    // Die Koffer: l Länge auf dem Band, b Breite quer, r Rundung, i Innenrand
    const ARTEN = {
      hart: { l: 5.5, b: 8.8, i: 0.38 }, tasche: { l: 5, b: 8.7, i: 0.45 }, rucksack: { l: 5.8, b: 7.6, i: 0.42 }, akten: { l: 4.6, b: 8.4, i: 0.3 }, korb: { l: 5.2, b: 8.2, i: 0.42 }, gross: { l: 6.6, b: 8.9, i: 0.34 },
    };
    const ARTNAMEN = Object.keys(ARTEN);
    // Wer ansteht, und was solche Leute einpacken. Die meisten sind einfach Leute (nr 0 bis 7).
    //   verboten: davon liegt so viel darin (von, bis); dazu: davon kommt Harmloses zuerst
    const LEUTE = {
      koch: { ab: 32, von: 2, bis: 3, verboten: ["messer", "hackbeil", "messer", "schere"], dazu: ["kelle", "besen", "pfanne", "kaese", "brezel"] },
      taucher: { ab: 44, von: 1, bis: 1, verboten: ["dreizack"], dazu: ["maske", "flosse", "flosse", "ente", "unterhose"] },
      musiker: { ab: 38, von: 0, bis: 0, verboten: [], dazu: ["trompete", "ukulele", "platte", "kopfhoerer", "glocke"] },
      zauberer: { ab: 54, von: 2, bis: 2, verboten: ["hase", "saege"], dazu: ["hut", "wuerfel", "hut", "wecker"] },
      tod: { ab: 60, von: 1, bis: 1, verboten: ["sense"], dazu: ["flipflop", "flipflop", "wecker", "ente", "brille", "unterhose"] },
      ritter: { ab: 68, von: 2, bis: 3, verboten: ["schwert", "morgenstern", "axt"], dazu: ["socke", "socke", "zahnbuerste", "teddy"] },
      gaertner: { ab: 76, von: 2, bis: 2, verboten: ["saege", "schere", "kettensaege", "axt"], dazu: ["zwerg", "zwerg", "schuh", "hut"] },
      paar: { ab: 84, von: 0, bis: 0, verboten: [], dazu: ["lippenstift", "buegel", "schuh"] },
    };
    const LEUTENAMEN = Object.keys(LEUTE);

    const linie = (P, t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i += 1) if (t <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return P[P.length - 1][1]; };
    // Über die Zeit (Sekunden)
    const KURVE = {
      // So schnell läuft das Band von selbst (Einheiten je Sekunde)
      band: [[0, 1.2], [8, 1.5], [14, 1.8], [25, 2.15], [40, 2.7], [55, 2.95], [70, 3.15], [100, 3.6], [140, 4.5], [190, 5.8], [260, 8]],
      // So viel liegt in einem Koffer
      dinge: [[0, 3.6], [14, 4.2], [28, 5], [45, 6], [70, 7.2], [100, 8.4], [140, 10], [200, 12]],
      // So viel mehr Leute kommen, als das Band von selbst abträgt (je Sekunde)
      andrang: [[0, 0], [22, 0], [45, 0.03], [70, 0.06], [110, 0.12], [170, 0.26], [260, 0.6]],
      // Anteil der Koffer, in denen etwas unter einer Bleidecke liegt
      decke: [[0, 0], [50, 0], [52, 0.16], [120, 0.24]],
    };

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), zl: wuerfel(W.saat ^ 0x5bd1e995), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        koffer: [], nr: 0, v: 1.2, halt: 0,
        serie: 0, mal: 1, hoechst: 1, griffe: 0, weiter: 0, fehler: 0, teile: { dinge: 0, weiter: 0 },
        leute: [], leuteNr: 0, kommt: 0, tuer: 0,
        stapel: { verboten: [], tiere: [], harmlos: [], leute: [] }, sauber: 0, tierAb: 20, leuteAb: 31, paar: null,
        was: null,
      };
      for (let i = 0; i < 4; i += 1) person(S, "");
      // Der erste Koffer liegt schon halb unter der Haube hervor: drei grosse Dinge, eines davon ein Messer.
      auflegen(S, 2.6); S.koffer[0].py = S.koffer[0].y; while (S.koffer[S.koffer.length - 1].y - S.koffer[S.koffer.length - 1].l > K.VORRAT) auflegen(S);
      S.ereignis.length = 0; return S;
    }
    // Der Nächste stellt sich in die Schlange. Wer es ist, steht dann schon fest.
    function person(S, art) {
      const t = S.tick / HZ, z = S.zl; let a = art;
      if (!a && t >= S.leuteAb && !S.paar) { S.leuteAb = t + 9 + 5 * z(); const offen = LEUTENAMEN.filter((n) => LEUTE[n].ab <= t); S.stapel.leute = S.stapel.leute.filter((n) => offen.includes(n)); if (!S.stapel.leute.length) S.stapel.leute = mische(offen, z); if (S.stapel.leute.length) a = S.stapel.leute.pop(); }
      const p = { nr: S.leuteNr, art: a || "leute", typ: Math.floor(z() * 8), da: S.tick }; S.leuteNr += 1; S.leute.push(p); return p;
    }
    function mische(l, z) { const r = [...l]; for (let i = r.length - 1; i > 0; i -= 1) { const j = Math.floor(z() * (i + 1)), x = r[i]; r[i] = r[j]; r[j] = x; } return r; }
    // Reihum und gemischt: Nichts kommt zweimal, bevor alles einmal da war. passt siebt aus.
    function zieh(S, art, liste, passt) {
      const t = S.tick / HZ; for (let runde = 0; runde < 2; runde += 1) { const l = S.stapel[art]; for (let i = l.length - 1; i >= 0; i -= 1) if ((DINGE[l[i]].ab || 0) <= t && passt(l[i])) return l.splice(i, 1)[0]; S.stapel[art] = [...mische(liste.filter((n) => (DINGE[n].ab || 0) <= t && !l.includes(n)), S.z), ...l]; } return null;
    }

    // ----- Ein Koffer wird gepackt ------------------------------------------
    const ANFANG = [["messer", "teddy", "banane"], ["buch", "schere", "ente"], ["schluessel", "brezel", "schuh"], ["kamera", "axt", "socke", "brille"], ["saege", "flipflop", "wecker", "banane"]];
    const ANFANG_ART = ["hart", "tasche", "rucksack", "hart", "korb"];
    function inhalt(S, p, paar) {
      const t = S.tick / HZ, z = S.z;
      if (S.nr < ANFANG.length) return { was: ANFANG[S.nr], art: ANFANG_ART[S.nr] };
      if (paar) return { was: [paar === 1 ? "mannOben" : "mannUnten", ...(paar === 1 ? ["lippenstift"] : ["socke"])], art: "gross" };
      const L = LEUTE[p.art], viele = Math.max(3, Math.floor(linie(KURVE.dinge, t) + (z() - 0.5) * 2.4 + 0.5)), was = []; let platz = 31, art = ARTNAMEN[Math.floor(z() * (t < 40 ? 5 : 6))];
      const dazu = (n) => { if (!n) return false; was.push(n); platz -= DINGE[n].flaeche * 0.62; return true; };
      // Das Verbotene zuerst: keines, eines, zwei, selten drei
      let soll; if (L) soll = L.von + Math.floor(z() * (L.bis - L.von + 1)); else { const q = z(), zwei = clamp((t - 24) / 90, 0, 0.34), drei = clamp((t - 70) / 300, 0, 0.14); soll = q < 0.32 && S.sauber < 2 ? 0 : q > 1 - drei ? 3 : q > 1 - drei - zwei ? 2 : 1; }
      if (L) { const l = [...L.verboten]; for (let i = 0; i < soll; i += 1) dazu(l.splice(p.art === "zauberer" ? 0 : Math.floor(z() * l.length), 1)[0]); }
      else {
        // Ein Tier: angekündigt, weil der Koffer schon auf dem Band ruckelt
        if (t >= S.tierAb) { const n = zieh(S, "tiere", TIERE, () => true); if (n) { dazu(n); S.tierAb = t + 13 + 7 * z(); soll -= 1; } }
        for (let i = 0; i < soll; i += 1) dazu(zieh(S, "verboten", VERBOTEN, (n) => !was.includes(n) && (DINGE[n].flaeche < 11 || was.length === 0)));
      }
      const V = was.length; S.sauber = V ? 0 : S.sauber + 1;
      // Dann das Harmlose. Später liegen gern Dinge dabei, die ähnlich aussehen.
      const taeuscht = clamp((t - 30) / 80, 0, 0.55), gern = L ? mische(L.dazu, z) : []; let n = 0;
      for (let versuch = 0; versuch < 40 && was.length < viele && platz > 1.5; versuch += 1) {
        let d = null; if (gern.length) d = gern.pop();
        else if (z() < taeuscht) { const vorbild = V && was[0] in AEHNLICH ? was[0] : VERBOTEN[Math.floor(z() * VERBOTEN.length)], l = (AEHNLICH[vorbild] || []).filter((x) => !was.includes(x)); if (l.length) d = l[Math.floor(z() * l.length)]; }
        if (!d) d = zieh(S, "harmlos", HARMLOS, (x) => !was.includes(x) && DINGE[x].flaeche * 0.62 < platz + 1.5); if (!d) break; if (DINGE[d].flaeche * 0.62 > platz + 2) continue; dazu(d); n += 1;
      }
      if (platz < 4) art = z() < 0.5 ? "gross" : "hart"; if (was.some((d) => DINGE[d].l > 58) && (art === "rucksack" || art === "korb")) art = "hart"; void n; return { was, art };
    }
    // Dinge in den Koffer legen: je Ding viele Orte versuchen, der beste bleibt.
    const PX = [], PY = [], PR = [];
    function packe(S, k, was, ruhig) {
      const z = S.z, A = ARTEN[k.art], halbB = A.b / 2 - A.i, halbL = A.l / 2 - A.i, folge = was.map((n, i) => i).sort((a, b) => DINGE[was[b]].flaeche - DINGE[was[a]].flaeche || a - b); let m = 0;
      for (const i of folge) {
        const D = DINGE[was[i]]; let gut = 1e9, best = null; const gewicht = D.v ? 1.8 : 1, steh = D.v === 2, lauf = (D.lauf || 0) / 10;
        for (let v = 0; v < 26; v += 1) {
          // Tiere stehen auf den Füssen, alles andere liegt, wie es liegt – am Anfang ziemlich gerade
          const w = steh ? 0 : ruhig ? (z() - 0.5) * 0.9 : D.l > 50 ? (z() - 0.5) * 1.5 + (z() < 0.5 ? PI : 0) : z() * TAU, sp = z() < 0.5 ? -1 : 1, c = cosinus(w), s = sinus(w);
          const x = (z() * 2 - 1) * halbB * (D.l > 50 ? 0.5 : 0.86), y = (z() * 2 - 1) * halbL * 0.8; let preis = 0;
          for (const q of D.k) {
            const qx = x + q[0] * sp * c - q[1] * s, qy = y + q[0] * sp * s + q[1] * c, r = q[2];
            preis += Math.max(0, Math.abs(qx) + r + lauf - halbB) * 9 + Math.max(0, Math.abs(qy) + r - halbL) * 9;
            for (let j = 0; j < m; j += 1) { const dx = qx - PX[j], dy = qy - PY[j], rr = r + PR[j]; if (dx * dx + dy * dy < rr * rr) preis += (rr - wurzel(dx * dx + dy * dy)) * gewicht; }
          }
          if (preis < gut) { gut = preis; best = { x, y, w, sp, preis }; if (preis < 1e-6) break; }
        }
        const c = cosinus(best.w), s = sinus(best.w), d = { i, was: was[i], v: D.v, x: best.x, y: best.y, w: best.w, sp: best.sp, k: [], raus: 0, falsch: 0, ph: z() * TAU, eng: Math.min(1.5, best.preis / D.k.length * 1.6) };
        for (const q of D.k) { const qx = q[0] * d.sp * c - q[1] * s, qy = q[0] * d.sp * s + q[1] * c; d.k.push([qx, qy, q[2]]); PX[m] = d.x + qx; PY[m] = d.y + qy; PR[m] = q[2]; m += 1; }
        k.dinge[i] = d;
      }
    }
    const wurzel = Math.sqrt;
    function auflegen(S, y = null) {
      const t = S.tick / HZ, z = S.z, vor = S.koffer[S.koffer.length - 1]; let paar = 0, p;
      if (S.paar) { p = S.paar; S.paar = null; paar = 2; } else { if (!S.leute.length) person(S, ""); p = S.leute.shift(); if (p.art === "paar") { S.paar = p; paar = 1; } }
      const I = inhalt(S, p, paar), A = ARTEN[I.art], k = { nr: S.nr, t: S.tick, art: I.art, l: A.l, b: A.b, x: K.BREIT / 2, y: 0, py: 0, wer: p, farbe: Math.floor(z() * 7), dinge: [], schub: 0, vs: 0, offen: 0, paar, decke: null, lebt: false, marke: z() };
      k.x += (z() - 0.5) * (K.BREIT - A.b - 0.3); k.y = k.py = y !== null ? y : Math.min(vor.y - vor.l - (paar === 2 ? 0.12 : K.LUFT + (t > 20 ? z() * 0.5 : 0)), K.VORRAT + 6);
      packe(S, k, I.was, S.nr < ANFANG.length); k.lebt = k.dinge.some((d) => d.v === 2);
      // Die Bleidecke: Sie rutscht erst unterwegs herunter.
      if (S.nr > 8 && !k.lebt && z() < linie(KURVE.decke, t)) { const b = 3.1 + z() * 1.1; k.decke = { x: (z() < 0.5 ? -1 : 1) * (A.b / 2 - A.i - b / 2), b, ab: 4.9 + A.l * 0.35 + z() * 0.9, weg: 0 }; }
      S.nr += 1; S.koffer.push(k); S.ereignis.push({ art: "neu", k }); return k;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // ----- Wo ist was? -------------------------------------------------------
    // Wo ein Ding gerade liegt: Tiere gehen in ihrem Koffer hin und her.
    const gang = (S, d) => (d.v === 2 && DINGE[d.was].lauf ? DINGE[d.was].lauf / 10 * sinus(S.tick * 0.021 + d.ph) : 0);
    const dingX = (S, k, d) => k.x + d.x + gang(S, d), dingY = (S, k, d) => k.y - k.l / 2 + d.y;
    const offen = (k) => { let n = 0; for (const d of k.dinge) if (d.v && !d.raus) n += 1; return n; };
    // Wie viel ein Griff an dieser Stelle des Bandes zählt: 10 gleich unter der Haube, 1 am Ende
    const wert = (y) => Math.round(clamp(10 - y * 9 / (K.LANG - 1), 1, 10)), wertWeiter = (y) => Math.round(clamp(4 - y * 3 / (K.LANG - 1), 1, 3));
    // Was liegt unter einem Tipp? { k, d, falsch } oder null. Der Finger sieht das Bild von
    // vorhin: Gemessen wird auch dort, wo das Ding einen Augenblick früher war.
    function treffer(S, x, y) {
      let gut = null, gd = 1e9, bad = null, bd = 1e9;
      for (const k of S.koffer) {
        if (k.y < 0 || k.y - k.l > K.LANG) continue; const v = k.schub ? k.vs : S.halt ? 0 : S.v, zurueck = Math.min(0.8, v * 0.075);
        for (const d of k.dinge) {
          if (d.raus) continue; const ux = dingX(S, k, d), uy = dingY(S, k, d); let e = 1e9;
          for (const q of d.k) { const qx = x - ux - q[0], qy = y - uy - q[1]; if (uy + q[1] + q[2] < 0) continue; const a = wurzel(qx * qx + qy * qy) - q[2], b = wurzel(qx * qx + (qy + zurueck) * (qy + zurueck)) - q[2]; e = Math.min(e, d.v ? Math.min(a, b) : (a + b) / 2); }
          if (e > 1e8) continue; if (d.v) { if (e < gd) { gd = e; gut = { k, d, falsch: false }; } } else if (e < bd) { bd = e; bad = { k, d, falsch: true }; }
        }
      }
      if (gut && (gd <= K.NAH || gd <= K.WEIT && bd > 0.12)) return gut;
      return bad && bd <= 0.22 ? bad : null;
    }

    // ----- Was die Hand tut --------------------------------------------------
    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.TIPP) { const y = Math.floor(p / 4096) / 256, x = (p % 4096) / 256, T = treffer(S, x, y); if (!T) return false; if (T.falsch) return daneben(S, T.k, T.d); heraus(S, T.k, T.d); return true; }
      if (art === TU.FALSCH) { const nr = Math.floor(p / 32); for (const k of S.koffer) if (k.nr === nr) { const d = k.dinge[p % 32]; return Boolean(d) && !d.v && daneben(S, k, d); } return false; }
      if (art === TU.WEITER) { for (const k of S.koffer) if (k.nr === p) return schieben(S, k); return false; }
      return false;
    }
    const tippP = (x, y) => Math.round(clamp(x, 0, 15.9) * 256) + 4096 * Math.round(clamp(y, 0, 15.9) * 256);
    function serieHoch(S) { S.serie += 1; const m = Math.min(K.MAL, 1 + Math.floor(S.serie / K.STUFE)); if (m > S.mal) { S.mal = m; S.hoechst = Math.max(S.hoechst, m); S.ereignis.push({ art: "mal", m }); } }
    // Etwas Verbotenes: heraus damit
    function heraus(S, k, d) {
      const x = dingX(S, k, d), y = dingY(S, k, d), w = wert(y), mal = S.mal, n = w * mal; d.raus = S.tick + 1; S.punkte += n; S.teile.dinge += n; S.griffe += 1;
      S.ereignis.push({ art: "heraus", k, d, x, y, wert: w, mal, punkte: n }); serieHoch(S);
    }
    // Etwas Harmloses: Der Koffer springt auf, das Band steht, und hinten drängen neue Leute nach.
    function daneben(S, k, d) {
      if (d.falsch || d.raus) return false; d.falsch = S.tick + 1; k.offen = S.tick + 1; S.halt = K.HALT; S.fehler += 1; const war = S.mal; S.serie = 0; S.mal = 1;
      for (let i = 0; i < K.DRAENGT; i += 1) person(S, ""); S.ereignis.push({ art: "daneben", k, d, x: dingX(S, k, d), y: dingY(S, k, d), war }); return true;
    }
    // Durchwinken: Der Koffer schiesst hinaus und schiebt mit, was vor ihm liegt.
    function schieben(S, k) {
      if (k.schub || k.y < 2.2 || S.halt > 0) return false; let erster = true;
      for (const u of S.koffer) {
        if (u.y < k.y || u.schub || u.y - u.l > K.LANG) continue; const ok = offen(u) === 0, mitte = Math.max(0, u.y - u.l / 2); u.schub = S.tick + 1; u.vs = 15; let n = 0, w = 0; const mal = S.mal;
        if (ok) { w = wertWeiter(mitte); n = w * mal; S.punkte += n; S.teile.weiter += n; S.weiter += 1; } S.ereignis.push({ art: "weiter", k: u, sauber: ok, wert: w, mal, punkte: n, x: u.x, y: mitte, erster }); erster = false; if (ok) serieHoch(S);
      }
      return true;
    }

    function schritt(S) {
      if (S.aus) return; S.tick += 1; const t = S.tick / HZ, F = S.koffer, v0 = linie(KURVE.band, t);
      // Das Band: Ist vorn leer, rückt es rasch nach.
      let vorn = -1e9; for (const k of F) if (!k.schub && k.y > vorn && k.y - k.l < K.LANG) vorn = k.y;
      if (S.halt > 0) { S.halt -= 1; S.v = Math.max(0, S.v - 60 * DT); } else { const ziel = v0 + K.EILE * clamp((K.SCHON - vorn) / 1.4, 0, 1); S.v = ziel > S.v ? Math.min(ziel, S.v + 34 * DT) : Math.max(ziel, S.v - 34 * DT); }
      for (const k of F) { k.py = k.y; if (k.schub) { k.vs = Math.min(34, k.vs + 70 * DT); k.y += k.vs * DT; } else k.y += S.v * DT; }
      // Die Bleidecke rutscht
      for (const k of F) if (k.decke && !k.decke.weg && k.y >= k.decke.ab) { k.decke.weg = S.tick; S.ereignis.push({ art: "decke", k }); }
      for (const k of F) if (k.lebt && !k.laut && k.y > -1.5) { k.laut = S.tick; S.ereignis.push({ art: "tier", k, was: k.dinge.find((d) => d.v === 2).was }); }
      // Kommt etwas Verbotenes hinten hinaus, ist Schluss.
      for (const k of F) for (const d of k.dinge) if (d.v && !d.raus && dingY(S, k, d) > K.LANG + 0.55) { S.was = { k, d, was: d.was }; ende(S, "durch"); return; }
      while (F.length && F[0].y - F[0].l > K.LANG + K.DANACH) F.shift();
      const l = F[F.length - 1]; if (!l || l.y - l.l > K.VORRAT) auflegen(S);
      // Die Schlange: Es kommen so viele, wie das Band von selbst abträgt, und mit der Zeit mehr.
      S.kommt += (v0 / 6.2 + linie(KURVE.andrang, t)) * DT; if (S.kommt >= 1) { S.kommt -= 1; person(S, ""); } else if (S.leute.length < 2) { S.kommt = Math.max(0, S.kommt - 0.5); person(S, ""); }
      if (S.leute.length > K.TUER) { S.tuer += 1; if (S.tuer === 1) S.ereignis.push({ art: "tuer" }); if (S.tuer >= K.GEDULD) ende(S, "schlange"); } else S.tuer = Math.max(0, S.tuer - 4);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let h = 0; for (const k of S.koffer) { h = (h * 31 + k.nr * 7 + Math.round(k.y * 1e4) + (k.schub ? 5 : 0)) % 1000003; for (const d of k.dinge) h = (h * 31 + DINGE[d.was].nr + (d.raus ? 101 : 0) + (d.falsch ? 53 : 0) + Math.round((d.x + d.y) * 1e4)) % 1000003; }
      return [S.tick, S.punkte, S.serie, S.nr, Math.round(S.v * 1e6), S.halt, S.leute.length, S.leuteNr, Math.round(S.kommt * 1e6), S.tuer, S.fehler, h < 0 ? h + 1000003 : h];
    }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und als nachgebildeter Mensch. Er schaut
    // ein Ding nach dem anderen an (liest: Schritte je Ding), zuerst im vordersten Koffer; was er
    // erkennt, tippt er nach seinem Verzug an. uebersieht, irrt: Anteile, mit Gedränge mehr.
    // winkt: wie oft er einen sauberen Koffer durchwinkt.
    const GUETE = {
      neuling: { liest: 23, verzug: 30, fehler: 0.34, uebersieht: 0.05, irrt: 0.02, winkt: 0.3 },
      geuebt: { liest: 15, verzug: 20, fehler: 0.24, uebersieht: 0.03, irrt: 0.012, winkt: 0.7 },
      koenner: { liest: 9.5, verzug: 14, fehler: 0.16, uebersieht: 0.011, irrt: 0.005, winkt: 0.95 },
      perfekt: { liest: 5.5, verzug: 9, fehler: 0.05, uebersieht: 0, irrt: 0, winkt: 1 },
    };
    const TAEUSCHT = {}; for (const [a, l] of Object.entries(AEHNLICH)) { for (const b of l) TAEUSCHT[b] = 1; void a; }
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), rest: 0, blick: null, urteil: new Map(), hand: [], ruhe: 0, will: new Map() }; }
    const verdeckt = (k, d) => Boolean(k.decke && !k.decke.weg && Math.abs(d.x - k.decke.x) < k.decke.b / 2 + 0.3);
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      const aus = [], z = P.z, key = (k, d) => k.nr * 32 + d.i, sicht = (k, d) => { const y = dingY(S, k, d); return y > 0.35 && y < K.LANG - 0.1 && !verdeckt(k, d); };
      // Der Blick
      if (P.blick) {
        P.rest -= 1; if (P.rest <= 0) {
          const { k, d, nochmal } = P.blick; P.blick = null; const enge = 1 + d.eng * 1.6;
          if (d.v && !d.raus) { const ueber = P.uebersieht * enge * (d.v === 2 ? 0.25 : 1); if (z() >= ueber) { P.urteil.set(key(k, d), 2); P.hand.push({ k, d, t: Math.round(P.verzug * (0.8 + 0.4 * z())) }); } else P.urteil.set(key(k, d), nochmal ? 3 : 1); }
          else if (!d.v) { const irr = P.irrt * enge * (TAEUSCHT[d.was] ? 2.5 : 0.7) * (nochmal ? 0.2 : 1); if (!d.falsch && z() < irr) { P.urteil.set(key(k, d), 2); P.hand.push({ k, d, t: Math.round(P.verzug * (0.8 + 0.4 * z())) }); } else P.urteil.set(key(k, d), nochmal ? 3 : 1); }
        }
      }
      if (!P.blick) {
        const F = S.koffer.filter((k) => !k.schub && k.y > 0.4 && k.y - k.l < K.LANG).sort((a, b) => b.y - a.y); let ziel = null;
        for (let stufe = 0; stufe < 2 && !ziel; stufe += 1) for (const k of F) { for (const d of k.dinge) { const u = P.urteil.get(key(k, d)) || 0; if (!d.raus && u === stufe && sicht(k, d)) { ziel = { k, d, nochmal: stufe === 1 }; break; } } if (ziel) break; }
        if (ziel) { P.blick = ziel; P.rest = P.liest * (0.7 + 0.6 * z()) * (1 + 0.5 * ziel.d.eng) * (ziel.d.v === 2 ? 0.6 : 1) * (P.vorher === ziel.k.nr ? 1 : 1.5); P.vorher = ziel.k.nr; }
      }
      // Die Hand
      if (P.ruhe > 0) P.ruhe -= 1;
      for (const h of P.hand) h.t -= 1;
      if (P.ruhe <= 0) {
        const i = P.hand.findIndex((h) => h.t <= 0); if (i >= 0) { const { k, d } = P.hand.splice(i, 1)[0]; if (S.koffer.includes(k) && !d.raus) {
          // Gezielt wird auf die Mitte des Dings, mit zittriger Hand
          const q = d.k[d.k.length >> 1]; aus.push({ art: TU.TIPP, p: tippP(dingX(S, k, d) + q[0] + (z() - 0.5) * 2 * P.fehler, dingY(S, k, d) + q[1] + (z() - 0.5) * 2 * P.fehler) }); P.ruhe = 8; P.urteil.set(key(k, d), 0); } }
        else if (!S.halt) {
          // Ist der vorderste Koffer ganz zu sehen und alles darin gelesen, winkt er ihn durch.
          let v = null; for (const k of S.koffer) if (!k.schub && k.y - k.l < K.LANG - 1 && (!v || k.y > v.y)) v = k;
          if (v && v.y - v.l > -0.2 && !P.hand.some((h) => h.k === v) && v.dinge.every((d) => d.raus || (P.urteil.get(key(v, d)) || 0) % 2 === 1)) {
            if (!P.will.has(v.nr)) P.will.set(v.nr, z() < P.winkt ? Math.round(P.verzug * 0.6) : -1); const w = P.will.get(v.nr);
            if (w > 0) P.will.set(v.nr, w - 1); else if (w === 0) { aus.push({ art: TU.WEITER, p: v.nr }); P.ruhe = 8; }
          }
        }
      }
      return aus;
    }

    return { K, DT, HZ, TU, GUETE, DINGE, NAMEN, VERBOTEN, TIERE, HARMLOS, AEHNLICH, ARTEN, LEUTE, KURVE, clamp, lerp, weich, linie, laenge, sinus, cosinus, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, treffer, tippP, dingX, dingY, gang, offen, wert, wertWeiter, verdeckt, person, auflegen, packe, heraus, daneben, schieben };
  })();
  // KERN-ENDE

  const host = document.getElementById("gpk-stage");
  if (document.body.dataset.page !== "gepaeckkontrolle" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("xrayBags");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.gepaeckkontrolle", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit in s; angesparte Schritte (0 bis 1: wie weit zum nächsten)
    ms: 0,                  // Spielzeit in ms (Uhr der Aufzeichnung)
    halt: 0, ruck: 0, blitz: 0, neuling: false,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let kulissen = [];
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Zwei Schleifen: die Rollen unter dem Band (so schnell, wie es läuft) und die Leute in der Halle (so
  // laut, wie viele anstehen). Dazwischen macht ab und zu jemand eine Durchsage, die niemand versteht.
  let kBand = null, kHalle = null, lautBand = -1, lautHalle = -1, tempoBand = -1, sageT = 9, tuerT = 0;
  function kulissenAn() { kulissenAus(); const k = klang(), an = (n) => k?.kulisse?.(n, { laut: 0 }) || null; kBand = an("gepaeckkontrolle.band"); kHalle = an("gepaeckkontrolle.halle"); kHalle?.setze?.(0); kulissen = [kBand, kHalle]; lautBand = lautHalle = tempoBand = -1; sageT = zufallig(7, 14); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  function kulissenTakt(S, dt) {
    if (!kulissen.length || !S) return; const steht = S.aus || S.v < 0.05, b = steht ? 0 : 0.3, v = Math.round(clamp((S.v - 0.6) / 4, 0, 1) * 20) / 20, h = Math.round((0.16 + Math.min(1, S.leute.length / 12) * 0.5) * 20) / 20;
    if (b !== lautBand) { lautBand = b; kBand?.laut?.(b); } if (v !== tempoBand) { tempoBand = v; kBand?.setze?.(v); } if (h !== lautHalle) { lautHalle = h; kHalle?.laut?.(h); }
    // Solange jemand in der Tür steht, stösst sie immer wieder an
    if (S.tuer > 0 && !S.aus) { tuerT += dt; if (tuerT > 1.15) { tuerT = 0; ton("gepaeckkontrolle.tuer", { hoehe: 1 }); } } else tuerT = 0;
    sageT -= dt; if (sageT < 0 && !S.aus) { sageT = zufallig(24, 42); ton("gepaeckkontrolle.durchsage"); }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Röntgenbilder: was in den Koffern liegt
  // ---------------------------------------------------------------------------
  /*
   * Ein Ding ist eine Liste von Schichten [Stoff, Deckung, Pfad, Strichbreite?],
   * in Zehnteln einer Einheit um seine Mitte. Stoffe wie am echten Gerät:
   *   o  Organisches (orange)   g  Gemischtes (grün)   b  Metall (blau)
   *   d  Dichtes (fast schwarz)   w  Glas und Folie (blass)   x  Loch
   * Jede Schicht ist in der Fläche durchscheinend und am Rand dichter, und wo
   * zwei übereinanderliegen, wird es dunkler. Tagsüber steht das Gerät auf Weiss,
   * nachts auf Schwarz – dann leuchten dieselben Stoffe.
   */
  const STOFF = [
    { o: "#f07c08", g: "#2f9638", b: "#164bd0", d: "#10183e", w: "#6fa9c4", k: "#33477f", mal: "multiply", grund: "#f4f6f1", haut: "#fbe3bd", naht: "#c9843c", linie: "#8d9aa8" },
    { o: "#ff9d2e", g: "#4fdc84", b: "#3d93ff", d: "#eef6ff", w: "#5fb4d8", k: "#cfe6ff", mal: "screen", grund: "#050914", haut: "#1c1710", naht: "#a8702a", linie: "#5a7288" },
  ];
  const kr = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`;
  const re = (x, y, w, h, r = 0) => (r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`);
  const reihe = (n, f) => { let s = ""; for (let i = 0; i < n; i += 1) s += f(i, n > 1 ? i / (n - 1) : 0); return s; };
  // Ein Pfad n-mal im Kreis um (x, y); oder verschoben und gedreht
  const kranz = (p, n, x = 0, y = 0) => { const P = new Path2D(), q = new Path2D(p); for (let i = 0; i < n; i += 1) P.addPath(q, new DOMMatrix().translate(x, y).rotate(360 * i / n)); return P; };
  const setz = (...l) => { const P = new Path2D(); for (const [p, x, y, w = 0, k = 1] of l) P.addPath(new Path2D(p), new DOMMatrix().translate(x, y).rotate(w).scale(k)); return P; };
  // Zähne entlang einer Geraden, mit Spitzen nach aussen (h) und etwas Neigung
  const zaehne = (x0, y0, x1, y1, n, h) => reihe(n, (i) => { const a = i / n, b = (i + 1) / n, ax = x0 + (x1 - x0) * a, ay = y0 + (y1 - y0) * a, bx = x0 + (x1 - x0) * b, by = y0 + (y1 - y0) * b; return `L${ax} ${ay}L${ax + (bx - ax) * 0.25} ${ay + h}`; }) + `L${x1} ${y1}`;
  const zacken = (x0, y0, dx, h, n) => `M${x0} ${y0}` + reihe(n, (i) => `l${dx} ${i % 2 ? -h : h}`);
  const KETTE = (x0, y0, x1, y1, n) => reihe(n, (i, t) => kr(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, i % 2 ? 1.5 : 1.9, i % 2 ? 0.7 : 1.3));
  const BART = `${kr(0, 0, 3)}${re(-0.8, 3, 1.6, 10)}${re(0.8, 8.2, 2.4, 1.5)}${re(0.8, 11, 1.8, 1.5)}`;

  let BILDER = null;
  const bilder = () => (BILDER ||= {
    // ----- verboten -----
    messer: [
      ["b", 0.66, "M7-5.2L7 5.4L-5 5.4Q-17 4.4-23-4.8Q-12-5.8 7-5.2Z"], ["b", 0.34, "M7 2.8L-6 2.8Q-14 2.2-20-3.2L-23-4.8Q-17 4.4-5 5.4L7 5.4Z"],
      ["o", 0.6, "M8-4.8L20-5Q24-4.8 23.4.8Q23 4.4 19.6 3.8L12.5 2.8Q9.5 2.6 8 4.2Z"], ["b", 0.55, "M7-2.8L20.6-3L20.4.4L7 1.6Z"], ["d", 0.7, re(5.8, -5.2, 2.4, 10, 0.8)], ["d", 0.9, kr(11.5, -0.9, 1.1) + kr(15.6, -1, 1.1) + kr(19.4, -1.1, 1.1)],
    ],
    schere: [
      ["b", 0.72, "M5 4.6L-3-2.6Q-12-5.8-19-6.2Q-11-1.4-3 2.4L4 7Z"], ["b", 0.72, "M5-4.6L-3 2.6Q-12 5.8-19 6.2Q-11 1.4-3-2.4L4-7Z"],
      ["o", 0.62, kr(12.6, 6.4, 6, 4.8), 2.8], ["o", 0.62, kr(12.6, -6.4, 6, 4.8), 2.8], ["b", 0.6, "M2 3.6L7.4 5.6" + kr(12.6, 6.4, 5.6, 4.4), 1], ["b", 0.6, "M2-3.6L7.4-5.6" + kr(12.6, -6.4, 5.6, 4.4), 1], ["d", 0.95, kr(-2.2, 0, 1.6)],
    ],
    axt: [
      ["o", 0.56, "M-20-2.2L13-1.8Q19-2 22.6-3.6Q24 0 22.6 4Q18 1.8 13 1.6L-20 1.8Z"], ["o", 0.4, "M-8-.6H16M-9 .8H12", 0.5],
      ["b", 0.74, "M-20.4-5.6L-10.6-5.6L-11 2Q-10.4 7-6 10.2Q-15 13.6-24 10.2Q-20 7-19.8 2Z"], ["b", 0.4, "M-6 10.2Q-15 13.6-24 10.2Q-22.2 8.8-21.2 7.2Q-15 9.6-8.8 7.2Q-7.8 8.8-6 10.2Z"], ["d", 0.5, re(-18.4, -3, 5.6, 5.4, 0.8)], ["d", 0.9, "M-15.6-2.6V2", 1],
    ],
    saege: [
      ["b", 0.6, `M10-7.4L-25-2.8L-26 2.4${zaehne(-26, 2.4, 10, 6.6, 15, 2.8)}Z`], ["b", 0.3, "M10 4L-25.6 0", 0.7],
      ["o", 0.6, "M8.6-8.4Q15-9.6 19-8Q25-6.4 25.8-1Q26 5.4 21 8.6Q14 10.4 9.4 8.2Q12 4 10.6 0Q8.8-4 8.6-8.4ZM14.6-3.6Q19-5 21.2-1.6Q22.2 3 18.8 5Q15.6 5.6 15 3Q15.8.6 14.6-3.6Z"], ["d", 0.9, kr(11.8, -5.4, 1.1) + kr(12.9, 5.4, 1.1)],
    ],
    schwert: [
      ["b", 0.68, "M14-2.8L-26-2.5L-32.4 0L-26 2.5L14 2.8Z"], ["b", 0.4, "M12 0H-25", 1.2], ["d", 0.8, "M13.4-8.4Q15.2-9.4 16.2-8L17.2-1.8V1.8L16.2 8Q15.2 9.4 13.4 8.4Q14.8 4 14.2 0Q14.8-4 13.4-8.4Z"],
      ["o", 0.62, re(17, -1.9, 10, 3.8, 1)], ["b", 0.6, reihe(6, (i) => `M${18.2 + i * 1.5}-1.9l1 3.8`), 0.6], ["d", 0.85, kr(29.2, 0, 2.8)],
    ],
    hackbeil: [
      ["b", 0.64, re(-21, -7.6, 24.4, 15, 1.4) + kr(-17.6, -4.2, 1.5)], ["b", 0.42, re(-21, 4.6, 24.4, 2.8, 0.8)], ["o", 0.6, "M3.4-6.4L17-6.6Q21-6.4 21-3.2Q21 0 17 .2L3.4-.2Z"], ["b", 0.5, "M3-4.8H18V-1.8H3Z"], ["d", 0.9, kr(7.6, -3.3, 1.1) + kr(12, -3.3, 1.1) + kr(16.4, -3.3, 1.1)],
    ],
    rakete: [
      ["o", 0.66, "M-29.6 0L-22.4-6L-22.4 6Z"], ["o", 0.4, re(-22.4, -5, 17.4, 10, 0.8)], ["d", 0.55, re(-20.8, -4, 8.6, 8, 0.6)], ["d", 0.9, reihe(12, (i) => kr(-19.6 + (i % 4) * 2.1, -2.6 + Math.floor(i / 4) * 2.6, 0.75))], ["g", 0.75, re(-11.4, -4, 3.2, 8)], ["b", 0.5, `M-22.4-3V-5M-17-5V5M-9-5V5`, 0.6],
      ["o", 0.66, re(-6, -1.1, 35, 2.2, 0.8)], ["g", 0.9, "M-5-3Q-1-8 3-5.4T8-7", 0.9],
    ],
    stern: [
      ["b", 0.72, "M0-12.6L3.3-3.3L12.6 0L3.3 3.3L0 12.6L-3.3 3.3L-12.6 0L-3.3-3.3Z"], ["d", 0.5, kranz("M0-12L0-3L3.2-3.2Z", 4)], ["b", 0.5, kr(0, 0, 4.6)], ["x", 1, kr(0, 0, 1.9)], ["d", 0.9, kr(0, 0, 2.4), 0.9],
    ],
    dreizack: [
      ["b", 0.6, re(-12, -1.3, 41, 2.6, 1)], ["b", 0.7, "M-15-8Q-10.6-8.4-10.6 0Q-10.6 8.4-15 8", 2.4], ["b", 0.82, setz(...[-8, 0, 8].map((y) => ["M-30 0L-24-3L-24.8-1.2H-12V1.2H-24.8L-24 3Z", 0, y]))], ["d", 0.75, re(-11.6, -2.2, 4, 4.4, 0.8) + re(25, -2, 4.6, 4, 0.8)], ["o", 0.6, "M29 0Q34-6 24-5.6T12-1.6", 1.2], ["o", 0.5, re(8, -1.9, 10, 3.8, 0.8)],
    ],
    kettensaege: [
      ["b", 0.5, "M-27-2.4Q-31 1.8-27 6L4 6.4V-3Z"], ["d", 0.85, "M3-3.4L-27-2.8Q-31.6 1.8-27 6.4L3 6.8", 1.9, [1.7, 1.1]], ["b", 0.5, "M-22 1.8H-4", 0.9],
      ["g", 0.5, "M0-7Q1-10.4 6-10.4L20-9.4Q25-8.4 25-3V7Q25 10.4 21 10.4H3Q0 10.4 0 6Z"], ["b", 0.62, kr(7.6, 2.4, 5) + kr(7.6, 2.4, 1.6)], ["b", 0.7, reihe(5, (i) => `M${13 + i * 1.7}-7.6V-1.2`), 0.9], ["o", 0.6, re(14.6, 1.6, 8.4, 6.6, 1.2)], ["d", 0.8, re(15, -4, 5, 3, 0.6)],
      ["g", 0.62, "M2-9Q3-15.4 11-15Q18-14.6 18.6-9.6", 2.5], ["g", 0.62, "M24.6-4.6Q30.6-5 30.6 2Q30.6 8.6 24.6 8.6", 2.6], ["d", 0.8, "M0-7.4L-3.6-11.4", 1.6],
    ],
    sackmesser: [
      ["b", 0.72, "M-10 2L-21.6-9.6Q-20.6-13-17.6-12.4L-5.6 0Z"], ["b", 0.66, "M-2.6 0L2-13Q6.4-14.6 7-11L3.4 0Z"], ["b", 0.7, "M8 0Q10.6-3 9-4.6T11.6-7.4T11-10.6T14-13", 1.3],
      ["o", 0.5, re(-15, -0.6, 32, 9.4, 4.6)], ["b", 0.5, re(-12.6, 1, 27.4, 1.5, 0.6) + re(-12.6, 3.6, 27.4, 1.5, 0.6) + re(-12.6, 6, 27.4, 1.3, 0.6)], ["d", 0.95, kr(-11.4, 4, 1.4) + kr(13.4, 4, 1.4)], ["d", 0.85, "M-1 1.9h2.6v1.7h1.7v2.4h-1.7v1.7h-2.6v-1.7h-1.7v-2.4h1.7z"], ["b", 0.7, kr(18, 4, 1.7), 0.9],
    ],
    sense: [
      ["b", 0.72, "M-29 12.6Q-31.4-6-12-11.4Q3-15 19-12.4Q2-9.4-11-4.8Q-21.4-.8-24.2 11.6Z"], ["b", 0.36, "M-26 6Q-24-5-10-9Q2-12 14-12", 0.9], ["o", 0.62, "M-28 11.2Q0 13.4 31 7.4", 2.9], ["o", 0.66, "M2 12L3.6 5.6M17 10L18.8 3.8", 2.4], ["d", 0.85, kr(-26.6, 11.2, 2.3) + kr(-22, 11.6, 1.1)],
    ],
    kanister: [
      ["g", 0.34, re(-12.4, -10.6, 24.8, 26.6, 2.6)], ["o", 0.6, "M-11.4 0Q-6-1.8 0 0T11.4 0V13.4Q11.4 15 9.8 15H-9.8Q-11.4 15-11.4 13.4Z"], ["g", 0.66, "M-9-7.4L9 12.6M9-7.4L-9 12.6" + re(-9.6, -8, 19.2, 21.2, 1), 1.3], ["g", 0.66, "M-9-10.6V-14.6H4V-10.6M-4.8-14V-10.8M-.4-14V-10.8", 1.6], ["d", 0.8, re(6, -15.6, 5.4, 5.4, 1)], ["b", 0.5, re(5, -11, 7.4, 1.6)],
    ],
    morgenstern: [
      ["d", 0.72, kr(-14, 0, 7)], ["b", 0.5, kr(-14, 0, 7.2)], ["b", 0.85, kranz("M-2.1-6.2L0-11.6L2.1-6.2Z", 10, -14, 0)], ["b", 0.5, kr(-14, 0, 3.6), 0.9], ["b", 0.85, KETTE(-5.6, 1, 6, 3.2, 6), 0.9], ["o", 0.64, "M7 1L24.6-4.4L25.8-.6L8 5Z"], ["d", 0.8, "M7 .8L9.4.2L10.6 4.2L8 5Z"], ["b", 0.6, "M14-1.4L15.2 2.8M19-3L20.2 1.2", 0.8],
    ],
    dolch: [
      ["b", 0.7, "M7-3Q-2-1.8-9-4Q-16-6-21.4-9.4Q-18.4 0-9 4.8Q-2 7.4 7 4.8Z"], ["b", 0.42, "M5 .8Q-8 1.4-17.6-6", 1], ["d", 0.82, "M5.8-6.4h2.8v13.6h-2.8z"], ["o", 0.66, "M8.6-2.2Q14-3.2 17-5.8Q21-8 21.8-4.4Q21.8-1 17.4 1.6Q13 4.2 8.6 4.2Z"], ["d", 0.9, kr(19.4, -4.4, 1.4) + kr(7.2, -4, 0.9) + kr(7.2, 5, 0.9)], ["b", 0.6, "M11-2.6L12 3.8M14-3.6L15.6 2.6", 0.8],
    ],
    falle: [
      ["b", 0.5, "M-8.6-3.4L-17-6Q-20 0-17 6L-8.6 3.4M8.6-3.4L17-6Q20 0 17 6L8.6 3.4", 1.9], ["b", 0.5, kr(0, 0, 3.6, 2.6)], ["b", 0.5, "M-13 0H13", 1.4], ["d", 0.55, "M-13.4-.8Q-12-12.8 0-12.8Q12-12.8 13.4-.8M-13.4.8Q-12 12.8 0 12.8Q12 12.8 13.4.8", 2.7],
      ["b", 0.9, setz(...[-9.4, -5, 0, 5, 9.4].map((x) => ["M-2.3 0L0 7.6L2.3 0Z", x, -12 + x * x * 0.062]))], ["b", 0.9, setz(...[-9.4, -5, 0, 5, 9.4].map((x) => ["M-2.3 0L0-7.6L2.3 0Z", x, 12 - x * x * 0.062]))], ["d", 0.9, kr(-13.6, 0, 1.9) + kr(13.6, 0, 1.9) + kr(0, 0, 1)],
    ],
    blatt: [
      ["b", 0.58, kr(0, 0, 11.2)], ["b", 0.88, kranz("M-2.2-10.6L1.8-14L2.1-10.4Z", 18)], ["x", 0.9, kranz("M0-11.4L1-7.4", 6), 0.7], ["b", 0.46, kr(0, 0, 4.6)], ["x", 1, kr(0, 0, 1.9)], ["d", 0.8, kr(0, 0, 2.2), 0.7], ["b", 0.5, kr(0, 0, 9), 0.5],
    ],
    // ----- harmlos -----
    teddy: [
      ["o", 0.4, kr(-6.4, -12.8, 3.4)], ["o", 0.4, kr(6.4, -12.8, 3.4)], ["o", 0.34, setz([kr(0, 0, 3.2, 6), -9, 5, 28], [kr(0, 0, 3.2, 6), 9, 5, -28])], ["o", 0.4, kr(-6.6, 13.6, 4.2, 3.6)], ["o", 0.4, kr(6.6, 13.6, 4.2, 3.6)], ["o", 0.42, kr(0, 7, 8.4, 8.6)], ["o", 0.46, kr(0, -7, 7.8, 7)],
      ["d", 0.95, kr(-2.9, -8.2, 1.1) + kr(2.9, -8.2, 1.1)], ["d", 0.7, kr(0, -4.8, 1.7, 1.2)], ["o", 0.7, "M0-3.8V-2.4Q-2-.8-3.4-2.2M0-2.4Q2-.8 3.4-2.2", 0.7], ["g", 0.7, kr(0, 7, 3.4)], ["g", 0.7, "M-2.4 6H2.4M-2.4 8H2.4", 0.6], ["b", 0.75, kr(-7.2, 2.4, 1.4) + kr(7.2, 2.4, 1.4) + kr(-5.4, 12.6, 1.4) + kr(5.4, 12.6, 1.4)],
    ],
    banane: [["o", 0.62, "M-16.4-5.8Q-15.2-7.6-13.4-6.4Q-9 2.4 1 2.8Q9.4 2.2 13.6-5.2Q16.2-7.4 16.4-4Q12.4 7.4 1 8Q-12 7.8-15.8-3.4Z"], ["o", 0.5, "M-14.4-4.4Q-8 5.4 1 5.6Q10 5 14.8-4", 0.9], ["d", 0.5, kr(-15.2, -6, 1.2) + kr(15.2, -5, 1.1)]],
    buch: [["o", 0.36, re(-12, -15, 24, 30, 1.4)], ["o", 0.36, re(-9, -13.4, 20, 26.8, 0.6)], ["o", 0.5, re(-12, -15, 3.2, 30, 1)], ["o", 0.5, reihe(8, (i) => `M-6 ${-4 + i * 2}H${i % 3 === 2 ? 3 : 8}`), 0.7], ["o", 0.55, re(-6, -10.6, 14, 3.4, 0.4)], ["g", 0.6, "M5-15V-17.4M5 15V18L3.6 16.6", 1]],
    ente: [["o", 0.46, "M-10.4 3Q-9.4-1.4-5-1.2Q5 0 11-6Q13.8-7 13 0Q12.6 7 8 10.4Q0 13-6.4 10.8Q-11 8.4-10.4 3Z"], ["o", 0.52, kr(-5, -6.4, 5.6)], ["o", 0.72, "M-10-7.6Q-14.6-6.8-14.4-5Q-12-3-9-3.8Z"], ["d", 0.95, kr(-6.8, -7.8, 1.1)], ["o", 0.5, "M-1 4.4Q5 7.6 9 1", 1], ["b", 0.6, kr(0.6, 10.2, 1.9)], ["o", 0.36, "M-7.6 4.4Q-6.6 9 0 9.4", 0.8]],
    kopfhoerer: [["g", 0.5, "M-10.8 3Q-12.6-13 0-13Q12.6-13 10.8 3", 3.2], ["b", 0.7, "M-10.8 3Q-12.6-13 0-13Q12.6-13 10.8 3", 1], ["o", 0.5, re(-9, 0, 4.4, 13, 2) + re(4.6, 0, 4.4, 13, 2)], ["g", 0.56, re(-14.4, -0.6, 7, 14, 3) + re(7.4, -0.6, 7, 14, 3)], ["d", 0.75, kr(-10.8, 6.4, 2.4) + kr(10.8, 6.4, 2.4)], ["b", 0.6, kr(-10.8, 6.4, 4), 0.7], ["b", 0.6, kr(10.8, 6.4, 4), 0.7]],
    schuh: [
      ["o", 0.46, "M-16.2 4.4Q-16.8-.8-11-1.8Q-5-2.8-1-7Q1-9.2 3.2-8Q8-5.4 13.6-8.6Q16-8.4 15.6-5Q15 0 15.8 4.4Z"], ["g", 0.6, "M-16.8 3.8H16.2Q17 7.8 14 8H-14Q-17.6 7.8-16.8 3.8Z"], ["g", 0.5, reihe(11, (i) => `M${-14 + i * 2.8} 8V6.2`), 0.7], ["b", 0.9, reihe(5, (i) => kr(-6.8 + i * 1.9, -2.6 - i * 1.15, 0.75))], ["o", 0.6, reihe(4, (i) => `M${-6.4 + i * 1.9} ${-2.4 - i * 1.15}l3 2.4`), 0.7], ["o", 0.4, "M10-6.6Q11.6-1 10.8 3.8H15.6Q15-1 15.6-6Z"], ["b", 0.55, "M-5 5.6H8", 1],
    ],
    brezel: [["o", 0.62, "M-5.6 7.6C-3.6 2.6 4-1 4.6-5C5-9 11.4-9 11.4-2.8C11.4 4.2 6 9 0 9C-6 9-11.4 4.2-11.4-2.8C-11.4-9-5-9-4.6-5C-4-1 3.6 2.6 5.6 7.6", 3.3], ["d", 0.8, [[-10.6, 2], [-7.4, 6.4], [-2, 8.6], [3, 8.8], [8, 6], [11, 1], [8.4, -7], [-8.6, -7], [0.4, 1.4]].map(([x, y]) => kr(x, y, 0.65)).join("")]],
    kamera: [["g", 0.46, re(-15, -7, 30, 18, 2.4)], ["g", 0.5, "M-6.4-6.6L-4-11.4H4L6.4-6.6Z"], ["b", 0.56, kr(0, 2, 7.4)], ["g", 0.5, kr(0, 2, 5)], ["d", 0.75, kr(0, 2, 2.5)], ["b", 0.8, kr(0, 2, 7.4), 1], ["d", 0.55, re(-13.6, -3, 4.2, 12.4, 0.8)], ["b", 0.75, re(8, -9.4, 4.4, 2.6, 0.8) + re(9.4, -4.8, 4, 3, 0.4)], ["g", 0.6, re(9.4, 1, 4.2, 8, 0.4)], ["b", 0.7, kr(-15.6, -4, 1.3) + kr(15.6, -4, 1.3), 0.8]],
    socke: [["o", 0.44, "M-9.8-13.6H1.8L1.6 1.6Q4 3.2 8 3.4Q12.2 5 10.8 9.8Q9 13.6 3 13.4Q-6 13.2-8.8 9.6Q-10.6 6-9.8-13.6Z"], ["o", 0.4, re(-10, -13.8, 12, 4.4, 0.8)], ["o", 0.4, "M6.4 3.2Q12.2 4.6 10.8 9.8Q9.4 13.4 5 13.4Q7.6 8 6.4 3.2Z"], ["o", 0.4, "M-9.6 4Q-4 6.6-5.6 12Q-10.6 10-9.6 4Z"], ["o", 0.5, "M-9.8-6.4H1.7M-9.8-3.6H1.7", 1]],
    buegel: [["b", 0.85, "M0-4.6V-7Q5-8.4 4-11.6Q1.6-14-1.8-12", 1.7], ["o", 0.6, "M0-5.6Q3-5 6-2.6L20.6 6.2Q23 8.4 20.8 10.2Q18.6 11 16.4 9.2L2-.2Q0-1.4-2-.2L-16.4 9.2Q-18.6 11-20.8 10.2Q-23 8.4-20.6 6.2L-6-2.6Q-3-5 0-5.6Z"], ["b", 0.8, "M-18 9.8H18", 1.5]],
    foehn: [["g", 0.42, "M-16-11.4L-4-12.8Q8-13.4 12-10Q15.4-6 12.8-1.6Q9 1.8-2 1L-16-.8Z"], ["g", 0.5, re(-16.6, -12, 3, 12, 0.6)], ["b", 0.85, zacken(-12.4, -9.6, 1.1, 6.8, 9), 0.9], ["b", 0.56, kr(6.6, -5.8, 4.8)], ["b", 0.7, kranz("M0 0Q2.4-2 1-4.6", 6, 6.6, -5.8), 0.8], ["d", 0.75, re(-1.4, -7.6, 4.6, 3.8, 0.6)], ["g", 0.5, "M3.4.6L11 .8L13.6 13Q13 15.6 9.6 15L7.2 14.4Z"], ["b", 0.75, re(7.6, 4, 2.6, 4, 0.6)], ["d", 0.5, "M11 15Q9 19 16 17.4", 1.1]],
    ukulele: [
      ["o", 0.42, "M-29 0Q-29-9.6-20.4-9.6Q-15.4-9.6-12.8-6.8Q-9.6-7.8-6.6-7.2Q-.8-5.8-.8 0Q-.8 5.8-6.6 7.2Q-9.6 7.8-12.8 6.8Q-15.4 9.6-20.4 9.6Q-29 9.6-29 0Z"], ["o", 0.6, kr(-10.8, 0, 3.1), 1.1], ["x", 0.6, kr(-10.8, 0, 2.6)], ["o", 0.66, re(-3, -1.7, 25, 3.4, 0.6)], ["o", 0.66, "M21.4-2.6L29-3.6V3.6L21.4 2.6Z"], ["b", 0.7, reihe(9, (i) => `M${-1 + i * 2.5}-1.6V1.6`), 0.5],
      ["b", 0.9, kr(24, -4.4, 1.2) + kr(27.4, -4.8, 1.2) + kr(24, 4.4, 1.2) + kr(27.4, 4.8, 1.2)], ["b", 0.5, "M-20-1.2H26M-20 0H26M-20 1.2H26", 0.35], ["o", 0.7, re(-21.4, -3.6, 2.2, 7.2, 0.6)], ["o", 0.3, "M-26-5L-15-6M-26 5L-15 6", 1],
    ],
    zahnbuerste: [["g", 0.6, "M-6-.6Q5-2.2 15-1.6Q17.6-1 17.2.8Q16.8 2.4 14 2.2Q4 2.2-6 1.4Z"], ["g", 0.6, re(-17, -0.8, 11.6, 2.4, 1.2)], ["o", 0.75, reihe(9, (i) => `M${-16 + i * 1.2}-.8V${i % 2 ? -4 : -4.6}`), 0.8], ["o", 0.5, "M4-.4H12", 1]],
    brille: [["w", 0.3, kr(-8, 0, 6, 5.2) + kr(8, 0, 6, 5.2)], ["b", 0.5, "M-14.6-2.4L11 5.4M14.6-2.4L-11 5.4", 0.9], ["b", 0.86, kr(-8, 0, 6, 5.2), 1.6], ["b", 0.86, kr(8, 0, 6, 5.2), 1.6], ["b", 0.86, "M-2.4-1.6Q0-3.8 2.4-1.6", 1.5], ["d", 0.9, kr(-14.4, -2, 1.2) + kr(14.4, -2, 1.2)]],
    wecker: [["g", 0.24, kr(0, 3, 10.4)], ["b", 0.8, kr(0, 3, 10.4), 1.9], ["b", 0.62, kranz("M-1-4.2L0-5.6L1-4.2Z", 9, -3, 5) ], ["b", 0.5, kr(-3, 5, 4.2), 1.2], ["b", 0.6, kranz("M-.8-2.9L0-4.1L.8-2.9Z", 7, 4, 1)], ["b", 0.5, kr(4, 1, 2.9), 1], ["d", 0.95, "M0 3V-4.6M0 3L5.4 6", 1.3], ["b", 0.72, "M-11.6-5.2Q-11.4-13-3.4-11.6L-11-4.6Z"], ["b", 0.72, "M11.6-5.2Q11.4-13 3.4-11.6L11-4.6Z"], ["d", 0.85, "M0-7.4V-12", 1], ["d", 0.85, kr(0, -12.8, 1.7)], ["b", 0.85, "M-6.8 11.4L-9.4 15.4M6.8 11.4L9.4 15.4", 2]],
    schirm: [["d", 0.85, "M-30.4 0H-25", 1.7], ["o", 0.42, "M-26.6-.8Q-12-7-.4-6.6Q8-7.4 9.4-5.4Q7.4-2 9.6 0Q7.4 2 9.4 5.4Q8 7.4-.4 6.6Q-12 7-26.6.8Z"], ["o", 0.5, "M-24-.4Q-6-5 8.4-4.4M-24 .4Q-6 5 8.4 4.4M-22 0Q-6-1.6 8.6-1.4", 0.8], ["b", 0.66, "M-25 0L7.4-5.4M-25 0L8-2.6M-25 0L8 2.6M-25 0L7.4 5.4", 0.55], ["b", 0.85, "M-26 0H16", 1.5], ["o", 0.68, "M14 0H23Q29 0 29 4.6Q28.6 8.4 24.4 7.4", 3]],
    kamm: [["o", 0.66, re(-19, -5, 38, 4, 1.8)], ["o", 0.66, reihe(20, (i) => `M${-17.4 + i * 1.83}-1.4V${i === 0 || i === 19 ? 4.6 : 5}`), 1]],
    lippenstift: [["b", 0.6, re(0, -3.4, 10, 6.8, 0.8)], ["b", 0.8, re(-3, -2.8, 3.4, 5.6, 0.4)], ["o", 0.8, "M-3-2.2H-7.4Q-10.2-1.4-10.2 2.2H-3Z"], ["b", 0.5, "M6-3.4V3.4", 0.7]],
    bumerang: [["o", 0.6, "M-17.8 9.8Q-19.2 7-16.8 4.8L-3.8-7.8Q0-11.2 3.8-7.8L16.8 4.8Q19.2 7 17.8 9.8Q15.6 11.2 13.2 9.2L2-.4Q0-2-2-.4L-13.2 9.2Q-15.6 11.2-17.8 9.8Z"], ["o", 0.55, "M-13 3.4L-10 6.6M-10.4.8L-7.4 4M13 3.4L10 6.6M10.4.8L7.4 4M-2.6-7.6L0-3L2.6-7.6", 0.9]],
    kelle: [["b", 0.5, kr(-15.6, 0, 7.4)], ["b", 0.4, kr(-15.6, 0, 5)], ["b", 0.8, kr(-15.6, 0, 7.4), 1.1], ["b", 0.76, "M-8.6-1.2H17Q20-1 20 0T17 1.2H-8.6Z"], ["b", 0.8, "M19 0Q24.4-3.6 22.8 2", 1.5], ["d", 0.8, kr(-9.4, 0, 1)]],
    besen: [["b", 0.8, "M1 0Q-8-7.4-18-7Q-24.4-5.4-24.4 0Q-24.4 5.4-18 7Q-8 7.4 1 0", 1], ["b", 0.8, "M1 0Q-8-4.6-17-4.2Q-22-3-22 0Q-22 3-17 4.2Q-8 4.6 1 0", 0.9], ["b", 0.8, "M1 0Q-8-2-16-1.8Q-19.6-1-19.6 0Q-19.6 1-16 1.8Q-8 2 1 0", 0.8], ["g", 0.6, re(1, -2.1, 21, 4.2, 1.8)], ["d", 0.8, re(0, -2.2, 3, 4.4, 0.5)], ["b", 0.8, kr(23, 0, 1.3), 0.8]],
    pfanne: [["b", 0.46, kr(-13.6, 0, 13.2)], ["b", 0.34, kr(-13.6, 0, 9.8)], ["b", 0.8, kr(-13.6, 0, 13.2), 1.3], ["g", 0.64, "M-.6-2.4L22-2Q26.6-2 26.6.3Q26.2 2.6 22 2.4L-.6 2.2Z"], ["b", 0.66, "M-1 0H12", 1.6], ["d", 0.9, kr(-2.4, -1.4, 0.8) + kr(-2.4, 1.4, 0.8)], ["x", 0.9, kr(23.4, 0.3, 1.1)]],
    platte: [["g", 0.42, kr(0, 0, 14.4)], ...[13, 11.8, 10.6, 9.4, 8.2, 7].map((r) => ["g", 0.5, kr(0, 0, r), 0.5]), ["o", 0.66, kr(0, 0, 4.8)], ["o", 0.5, "M-3-1.6H3M-2.4 1.8H2.4", 0.6], ["x", 1, kr(0, 0, 0.9)]],
    lampe: [["g", 0.46, "M-19-6.4L-8.6-4V4L-19 6.4Q-20.8 0-19-6.4Z"], ["b", 0.75, "M-18.4-5.2L-12-1.6V1.6L-18.4 5.2", 0.9], ["d", 0.9, kr(-13.4, 0, 1.5)], ["g", 0.42, re(-9, -4.2, 27.6, 8.4, 1.6)], ["d", 0.56, re(-7.4, -3, 11.2, 6, 0.8) + re(5.4, -3, 11.2, 6, 0.8)], ["b", 0.85, re(-8.6, -1.1, 1.2, 2.2) + re(4, -1.1, 1.4, 2.2)], ["b", 0.75, re(-5, -6, 5, 1.8, 0.6)]],
    flipflop: [["o", 0.5, "M-15.2 0Q-15.2-6.6-8-6.4Q-1-5.8 5-4.8Q15.2-5.2 15.2.4Q14.8 5.8 6 5Q-1 5.2-7.6 6.2Q-15.2 6.6-15.2 0Z"], ["g", 0.76, "M-9.8 0Q-3-5.8 3.6-5M-9.8 0Q-3 5.6 3.6 4.8", 2], ["d", 0.7, kr(-9.8, 0, 1.3)], ["o", 0.4, reihe(4, (i) => `M${4 + i * 2.6}-3V3`), 0.6]],
    schlaeger: [["b", 0.5, (() => { let s = ""; for (let x = -28; x < -8; x += 2.2) { const h = 10.2 * Math.sqrt(Math.max(0, 1 - ((x + 18.6) / 12) ** 2)); s += `M${x} ${-h}V${h}`; } for (let y = -8.8; y < 10; y += 2.2) { const b = 12 * Math.sqrt(Math.max(0, 1 - (y / 10.2) ** 2)); s += `M${-18.6 - b} ${y}H${-18.6 + b}`; } return s; })(), 0.35], ["o", 0.66, kr(-18.6, 0, 12.4, 10.6), 2.1], ["o", 0.6, "M-8-5.6L0-1.2M-8 5.6L0 1.2", 1.9], ["o", 0.6, re(-1, -1.7, 32, 3.4, 1.2)], ["o", 0.46, re(13, -2.4, 18, 4.8, 1.6)], ["o", 0.5, reihe(7, (i) => `M${14.6 + i * 2.3}-2.4l1.6 4.8`), 0.6]],
    wuerfel: [["o", 0.56, setz([re(-5.2, -5.2, 10.4, 10.4, 2), -6.2, 1.4, -12], [re(-5.2, -5.2, 10.4, 10.4, 2), 6.4, -1.4, 20])], ["d", 0.9, setz([kr(-2.8, -2.8, 1) + kr(2.8, -2.8, 1) + kr(0, 0, 1) + kr(-2.8, 2.8, 1) + kr(2.8, 2.8, 1), -6.2, 1.4, -12], [kr(-2.8, -2.8, 1) + kr(0, 0, 1) + kr(2.8, 2.8, 1), 6.4, -1.4, 20])]],
    laptop: [["g", 0.28, re(-19, -13.6, 38, 27.2, 2.2)], ["g", 0.4, re(-16.4, -11.4, 21, 12, 0.8)], ["d", 0.42, re(-16.4, 3, 32.8, 7.6, 1)], ["g", 0.6, "M-8.2 3V10.6M0 3V10.6M8.2 3V10.6", 0.7], ["b", 0.56, kr(11, -5.4, 4.8)], ["b", 0.7, kranz("M0 0Q2.2-2 1-4.6", 7, 11, -5.4), 0.7], ["d", 0.7, re(-12, -9, 5, 5, 0.4) + re(-4, -8, 3.4, 3.4, 0.3)], ["b", 0.6, "M-7-6.4H-4M-9.4-4V-1.6H2M-.6-6H2", 0.6], ["d", 0.85, kr(-17, -11.8, 0.7) + kr(17, -11.8, 0.7) + kr(-17, 11.8, 0.7) + kr(17, 11.8, 0.7)]],
    birne: [["w", 0.34, "M0-12.6Q8.2-12.6 8.2-5Q8.2-1 4.8 2Q3.8 3.6 3.8 6H-3.8Q-3.8 3.6-4.8 2Q-8.2-1-8.2-5Q-8.2-12.6 0-12.6Z"], ["b", 0.85, "M-2 6L-3.2-3.6L-1.6-6L0-3.8L1.6-6L3.2-3.6L2 6", 0.8], ["b", 0.72, re(-3.8, 5.6, 7.6, 5.8, 0.8)], ["d", 0.6, "M-3.8 7.4H3.8M-3.8 9.4H3.8", 0.7], ["d", 0.9, kr(0, 11.8, 1.4)]],
    maske: [["g", 0.5, "M-16.4-2Q-16.4-6.6-11-6.6H9Q14.4-6.6 14.4-2Q14.4 6.4 9 10Q3 11.4-.8 6.6Q-1-1-1.2 6.6Q-5 11.4-11 10Q-16.4 6.4-16.4-2Z"], ["w", 0.5, "M-13.8-2Q-13.8-4.4-11-4.4H-3V4Q-5.6 9-10.6 7.4Q-13.8 4.6-13.8-2Z"], ["w", 0.5, "M11.8-2Q11.8-4.4 9-4.4H1V4Q3.6 9 8.6 7.4Q11.8 4.6 11.8-2Z"], ["b", 0.6, "M-16-3Q-19-3-18.6 1M-13-6.6V-9H11V-6.6", 1], ["o", 0.5, "M16.4-14V4Q16 11.6 8.6 12.4", 3.4], ["g", 0.75, "M16.4-14V-9", 3.6], ["o", 0.75, re(5.6, 10.6, 4, 3.6, 1)]],
    flosse: [["g", 0.46, "M-23.4-9Q-10-7 3-3.8Q7-6.6 14-6.4Q22.4-5.8 22.4 0Q22.4 5.8 14 6.4Q7 6.6 3 3.8Q-10 7-23.4 9Q-20-0-23.4-9Z"], ["g", 0.6, "M-21-5.6L4-2M-20.6 0H4M-21 5.6L4 2", 1], ["g", 0.5, "M5-3.6Q9-4.8 14-4.6Q20-4 20 0Q20 4 14 4.6Q9 4.8 5 3.6Q7 0 5-3.6Z"], ["d", 0.6, kr(18, -4.6, 0.9) + kr(18, 4.6, 0.9)]],
    trompete: [["b", 0.6, "M-27-8.8Q-23-2.6-8-1.5V1.5Q-23 2.6-27 8.8Q-28.4 0-27-8.8Z"], ["b", 0.8, "M-9 0H23", 2.2], ["b", 0.72, "M-10-.4Q-15.4 7-6 7.2H12.4Q19 6.8 16.4.6", 1.9], ["b", 0.66, re(-2.4, -6, 3.4, 14, 1) + re(2.2, -6, 3.4, 14, 1) + re(6.8, -6, 3.4, 14, 1)], ["d", 0.8, re(-2, -8.6, 2.6, 2.6, 0.8) + re(2.6, -8.6, 2.6, 2.6, 0.8) + re(7.2, -8.6, 2.6, 2.6, 0.8)], ["d", 0.8, "M22.6-1.7L27-2.7V2.7L22.6 1.7Z"]],
    unterhose: [["o", 0.38, "M-14-8.4H14L15.4 10.8H3.4L0 2.6L-3.4 10.8H-15.4Z"], ["o", 0.6, re(-14.4, -11.6, 28.8, 4.2, 1)], ["o", 0.5, "M0-7.4V2.6M0-7.4Q4-2 1 1.6M-15-0M-15 8.4H-2.6M15 8.4H2.6", 0.8], ["o", 0.62, [[-9, -3], [-5, 3], [-11, 4], [6, -4], [10, 1], [6, 5], [11.6, 6]].map(([x, y]) => `M${x} ${y + 1.4}l-1.5-1.6q0-1.5 1.5-.7q1.5-.8 1.5.7z`).join("")]],
    zwerg: [["g", 0.5, "M-7 2.4Q-10.6 8-9.4 15H9.4Q10.6 8 7 2.4Z"], ["g", 0.62, "M-7-6Q-3-15 1.4-19.4Q5-13 7-6Q0-8-7-6Z"], ["g", 0.5, kr(0, -4.4, 5.2)], ["g", 0.5, "M-5.6-3.6Q-7.4 6 0 10Q7.4 6 5.6-3.6Q0 1-5.6-3.6Z"], ["d", 0.85, kr(-2.2, -5, 0.8) + kr(2.2, -5, 0.8)], ["g", 0.8, kr(0, -3, 1.6)], ["g", 0.7, kr(-4.6, 16.6, 4.6, 2.4) + kr(4.6, 16.6, 4.6, 2.4)], ["d", 0.6, re(-9, 9.6, 18, 1.9) + re(-1.6, 8.8, 3.4, 3.4)], ["g", 0.6, "M-8 4Q-11.6 8-8 11M8 4Q11.6 8 8 11", 2.4]],
    gebiss: [["o", 0.56, "M-12-.8Q-12.4-9.4 0-9.4Q12.4-9.4 12-.8Q8-5 0-5Q-8-5-12-.8Z"], ["o", 0.56, "M-11 2.6Q-11 9.6 0 9.6Q11 9.6 11 2.6Q7.4 6 0 6Q-7.4 6-11 2.6Z"], ["b", 0.72, setz(...[-9.8, -7.2, -4.4, -1.5, 1.5, 4.4, 7.2, 9.8].map((x) => [re(-1.35, -1.2, 2.7, 4.6, 1), x, -4.6 + x * x * 0.026, x * 1.6]))], ["b", 0.66, setz(...[-8.6, -5.9, -3, 0, 3, 5.9, 8.6].map((x) => [re(-1.3, -3, 2.6, 4.2, 1), x, 5.4 - x * x * 0.024, -x * 1.4]))]],
    kaese: [["o", 0.44, "M-15.4 1.6L8-9.6Q14.6-8.6 15.4-2.4Z"], ["o", 0.66, "M-15.4 1.6L15.4-2.4V7L-15.4 10.6Z"], ["x", 0.55, kr(-7, 5.8, 2.1) + kr(3.4, 4, 2.7) + kr(10.6, 3, 1.6) + kr(5, -4.6, 1.9, 1.1) + kr(-2, -1.4, 1.5, 0.8)], ["o", 0.7, kr(-7, 5.8, 2.1), 0.6], ["o", 0.7, kr(3.4, 4, 2.7), 0.6], ["o", 0.7, kr(10.6, 3, 1.6), 0.6]],
    hut: [["o", 0.56, kr(0, 9.2, 16.2, 2.9)], ["o", 0.42, "M-9 9L-10.4-11.6Q0-14 10.4-11.6L9 9Q0 11.6-9 9Z"], ["o", 0.5, "M-9.4 2.6Q0 5 9.4 2.6L9 8Q0 10.4-9 8Z"], ["o", 0.5, kr(0, -11.6, 10.4, 1.7), 0.8]],
    schluessel: [["b", 0.85, kr(0, -7, 4.8), 1.4], ["b", 0.76, setz([BART, -3.4, -1.4, 24, 0.95]), 1.2], ["b", 0.76, setz([BART, 2.6, -1, -16, 0.95]), 1.2], ["b", 0.6, setz([re(-0.6, 3, 1.2, 9), -3.4, -1.4, 24], [re(-0.6, 3, 1.2, 9), 2.6, -1, -16])], ["o", 0.6, setz([re(-2.4, 0, 4.8, 9, 1.6), 5, -6, -62])]],
    glocke: [["o", 0.6, re(-5, -14, 10, 6, 1.6) + re(-3, -12.4, 6, 4, 1)], ["b", 0.52, "M-8.4-9Q0-11.6 8.4-9L12.6 10.6Q0 15.4-12.6 10.6Z"], ["b", 0.8, "M-12.4 9.6Q0 14.4 12.4 9.6", 2], ["b", 0.5, "M-8.8-7L-12 9.4M8.8-7L12 9.4", 1.2], ["d", 0.8, "M0-8V6", 1], ["d", 0.88, kr(0, 7.8, 2.9)]],
  });
  // Die Umrisse als Path2D, einmal gebaut
  const PFADE = new Map();
  function schichten(n) { let l = PFADE.get(n); if (!l) { l = bilder()[n].map(([m, a, p, b, strich]) => ({ m, a, p: typeof p === "string" ? new Path2D(p) : p, b: b || 0, strich })); PFADE.set(n, l); } return l; }
  // Eine Schicht: flach, am Rand dichter
  function schicht(q, L, F) {
    if (L.m === "x") { q.globalCompositeOperation = "destination-out"; q.globalAlpha = L.a; q.fillStyle = q.strokeStyle = "#000"; if (L.b) { q.lineWidth = L.b; q.stroke(L.p); } else q.fill(L.p); q.globalCompositeOperation = F.mal; q.globalAlpha = 1; return; }
    q.fillStyle = q.strokeStyle = F[L.m]; q.lineCap = L.strich ? "butt" : "round"; q.lineJoin = "round"; if (L.strich) q.setLineDash(L.strich);
    if (L.b) { q.globalAlpha = L.a; q.lineWidth = L.b; q.stroke(L.p); } else { q.globalAlpha = L.a * 0.94; q.fill(L.p, "evenodd"); q.save(); q.clip(L.p, "evenodd"); q.globalAlpha = L.a * 0.62; q.lineWidth = 1.5; q.stroke(L.p); q.restore(); }
    if (L.strich) q.setLineDash([]); q.globalAlpha = 1;
  }
  // Ein Ding direkt malen; q steht auf seiner Mitte, eine Einheit ist eine Einheit
  function maleDing(q, n, modus) { const F = STOFF[modus]; q.save(); q.scale(0.1, 0.1); q.globalCompositeOperation = F.mal; for (const L of schichten(n)) schicht(q, L, F); q.restore(); }
  // … und als fertiges Bild in der nötigen Auflösung (px Bildpunkte je Einheit)
  const VORRAT = new Map(); let vorratPx = 0;
  function dingBild(n, modus, px) {
    if (px !== vorratPx) { VORRAT.clear(); vorratPx = px; } const s = `${n}${modus}`; let b = VORRAT.get(s); if (b) return b;
    const D = kern.DINGE[n], r = 0.35, w = D.l / 10 + 2 * r, h = D.b / 10 + 2 * r + 0.3, c = document.createElement("canvas"); c.width = Math.ceil(w * px); c.height = Math.ceil(h * px); const q = c.getContext("2d"); q.translate(c.width / 2, c.height / 2); q.scale(px, px); maleDing(q, n, modus);
    b = { c, w: c.width / px, h: c.height / px }; VORRAT.set(s, b); return b;
  }

  // ---------------------------------------------------------------------------
  // Was lebt: als Skelett mit durchscheinendem Leib, in jedem Bild neu, weil es
  // sich bewegt. q steht auf der Mitte, F sind die Stoffe, t die Zeit in Sekunden.
  // ---------------------------------------------------------------------------
  const fleisch = (q, f, a, p) => { q.globalAlpha = a; q.fillStyle = f; const P = typeof p === "string" ? pfad(p) : p; q.fill(P); q.globalAlpha = a * 0.8; q.strokeStyle = f; q.lineWidth = 0.7; q.stroke(P); q.globalAlpha = 1; };
  const PFAD2 = new Map(), pfad = (p) => { let P = PFAD2.get(p); if (!P) PFAD2.set(p, P = new Path2D(p)); return P; };
  // Ein Knochenzug von Gelenk zu Gelenk
  function knochen(q, b, ...p) { q.lineWidth = b; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); q.beginPath(); for (let i = 0; i < p.length; i += 2) { q.moveTo(p[i] + b * 0.85, p[i + 1]); q.arc(p[i], p[i + 1], b * 0.85, 0, TAU); } q.fill(); }
  // Wirbel entlang einer Bahn f(u) = [x, y]
  function wirbel(q, n, r, f) { q.beginPath(); for (let i = 0; i <= n; i += 1) { const [x, y] = f(i / n); q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); } q.fill(); }
  const bogen3 = (x0, y0, x1, y1, x2, y2) => (u) => { const v = 1 - u; return [v * v * x0 + 2 * u * v * x1 + u * u * x2, v * v * y0 + 2 * u * v * y1 + u * u * y2]; };
  const strichP = (q, b, p) => { q.lineWidth = b; q.stroke(pfad(p)); }, fleck = (q, x, y, r, ry = r) => { q.beginPath(); q.ellipse(x, y, r, ry, 0, 0, TAU); q.fill(); };
  const beine = (q, x, y, boden, w, weite = 4, b = 1) => { const s = Math.sin(w), h = Math.max(0, Math.cos(w)) * 2.4; knochen(q, b, x, y, x + s * weite * 0.4 + 1.6, (y + boden) / 2 + 0.6, x + s * weite, boden - h); return [x + s * weite, boden - h]; };
  function anfangTier(q, F) { q.scale(0.1, 0.1); q.globalCompositeOperation = F.mal; q.lineCap = q.lineJoin = "round"; q.strokeStyle = q.fillStyle = F.k; }
  const mitKnochen = (q, F, a = 0.86) => { q.strokeStyle = q.fillStyle = F.k; q.globalAlpha = a; };
  // Augenhöhlen sind Löcher im Knochen
  const auge = (q, F, ...l) => { q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; q.fillStyle = F.haut; for (const [x, y, r, ry] of l) fleck(q, x, y, r, ry || r); q.globalCompositeOperation = F.mal; };
  const TIERBILD = {
    // Das Huhn, mit Ei
    huhn(q, F, t) {
      anfangTier(q, F); const w = t * 7, nick = Math.sin(w) * 1.3, y = Math.abs(Math.sin(w)) * 0.7;
      q.translate(0, -y); fleisch(q, F.o, 0.4, "M-5-12Q-8.6-17-12.4-13Q-12-9-11.4-5Q-12 7-2 10.6Q8 12.4 12.4 4Q14-2 18-9.6Q11-10 8-4.6Q2-2.4-1-5Q-4-7-5-12Z"); fleisch(q, F.o, 0.5, "M-11-14.4Q-12.4-18-9.6-17Q-9-19.4-7.4-17Q-5-18-5.6-14.6Z");
      q.globalAlpha = 0.55; q.fillStyle = F.w; fleck(q, 3.6, 4.6, 3.6, 4.4); q.globalAlpha = 0.95; q.strokeStyle = F.d; q.lineWidth = 0.9; q.beginPath(); q.ellipse(3.6, 4.6, 3.6, 4.4, 0.2, 0, TAU); q.stroke();
      mitKnochen(q, F); wirbel(q, 6, 0.95, bogen3(-8.4 + nick, -10, -7.4, -4, -3.6, -1.6)); wirbel(q, 8, 1, bogen3(-3.6, -1.6, 4, -1, 13, -6)); strichP(q, 0.9, "M-3.6-1Q-8.6 3-5.4 8M-1.4-1Q-6 4-2.4 9M1-1Q-3 4 .4 9.4M3.4-1Q0 4 3 9.2"); strichP(q, 1.1, "M-7.6 3Q-4 11.4 4 9.4");
      for (const s of [0, 1]) { const [fx, fy] = beine(q, 1 + s * 2, 7.6, 15.6 + y, w + s * Math.PI, 4, 1); q.lineWidth = 0.9; q.beginPath(); q.moveTo(fx - 3.4, fy + 0.3); q.lineTo(fx + 1.6, fy + 0.3); q.moveTo(fx, fy); q.lineTo(fx - 2.6, fy - 1); q.stroke(); }
      const fl = Math.sin(t * 13) * Math.max(0, Math.sin(t * 1.9)) * 5; knochen(q, 1, -3, 0.6, 3.4, 2.4 - fl, 9.6, 0.4 - fl * 1.5); strichP(q, 0.6, "M4 3L7.6 5M6 2.6L9.6 4.2");
      q.translate(nick, 0); fleck(q, -9, -12.4, 3, 2.7); q.fillStyle = F.d; q.beginPath(); q.moveTo(-11.4, -13.6); q.lineTo(-16.4, -11.2); q.lineTo(-11.2, -10.6); q.fill(); auge(q, F, [-9.6, -12.8, 1]); 
    },
    katze(q, F, t) {
      anfangTier(q, F); const w = t * 5, s = Math.sin(t * 2.6); fleisch(q, F.o, 0.4, "M-23.4-7Q-23-12.4-22-14.6L-18.6-11.6H-15.4L-12-14.6Q-11-9.6-11.4-6Q2-10 13-5.6Q17.4-2 16.6 6Q15 10.6 11 8Q0 9-9 7Q-12.6 2-13-.6Q-22 1-23.4-7Z");
      q.globalAlpha = 0.42; q.strokeStyle = F.o; q.lineWidth = 3.4; q.beginPath(); q.moveTo(15.4, -3); q.quadraticCurveTo(24, -4 + s * 3, 21 + s * 3, -14); q.stroke();
      mitKnochen(q, F); wirbel(q, 11, 1.05, bogen3(-11, -4, 2, -9, 15, -3)); wirbel(q, 8, 0.7, bogen3(15.4, -3, 24, -4 + s * 3, 21 + s * 3, -14)); strichP(q, 0.9, "M-7.6-5.4Q-9.6 1-6 5M-5-6Q-7 1-3.2 5.4M-2.2-6.4Q-4.4 1-.4 5.6M.6-6.4Q-1.4 0 2.2 5M3.4-6Q1.6-1 4.4 3.4");
      for (const [x, p] of [[-8, 0], [-5.6, Math.PI], [11, Math.PI], [13.4, 0]]) beine(q, x, x > 0 ? -1.4 : 0, 13.4, w + p, 3.6, 1.05);
      fleck(q, -17.4, -6.4, 4.4, 4); strichP(q, 1, "M-21-10L-21.6-13L-19-10.4M-13.8-10L-13-13L-15.8-10.4"); q.fillStyle = F.d; q.globalAlpha = 0.9; q.beginPath(); for (const x of [-20.4, -18.6, -16.8]) { q.moveTo(x, -3.4); q.lineTo(x + 0.6, -1.2); q.lineTo(x + 1.3, -3.4); } q.fill(); auge(q, F, [-19.2, -7, 1.3, 1.5], [-15.6, -7, 1.3, 1.5]); 
      // Im Bauch: ein Fisch
      q.globalAlpha = 0.85; q.strokeStyle = F.b; strichP(q, 0.8, "M4.4 2H11.4M6 .4V3.6M7.8.2V3.8M9.6.6V3.4M11.4 2L13.4.4V3.6ZM4.4 2L2.6 1V3Z");
    },
    schlange(q, F, t) {
      anfangTier(q, F); const P = (u) => [-25 + 52 * u, Math.sin(u * 9.4 - t * 3.2) * (2 + 5 * Math.min(1, u * 3)) + (u < 0.1 ? 0 : 0)], n = 40; q.globalAlpha = 0.44; q.strokeStyle = F.o; for (const [b, von, bis] of [[7.4, 0, 0.72], [5.4, 0.7, 0.88], [3.2, 0.86, 1]]) { q.lineWidth = b; q.beginPath(); for (let i = Math.floor(von * n); i <= bis * n; i += 1) { const [x, y] = P(i / n); if (i === Math.floor(von * n)) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke(); }
      // Was sie zuletzt gegessen hat
      { const [x, y] = P(0.42); fleisch(q, F.o, 0.34, kugel(x, y, 7, 5.6)); q.globalAlpha = 0.8; q.strokeStyle = F.d; q.lineWidth = 0.9; q.beginPath(); q.ellipse(x, y, 4, 3, 0.3, 0, TAU); q.stroke(); }
      mitKnochen(q, F); wirbel(q, 34, 0.85, P); q.lineWidth = 0.6; q.beginPath(); for (let i = 3; i < 32; i += 1) { const [x, y] = P(i / 34), [xa, ya] = P((i + 0.5) / 34), l = Math.hypot(xa - x, ya - y) || 1, nx = -(ya - y) / l, ny = (xa - x) / l, r = i < 24 ? 2.9 : 2.9 - (i - 24) * 0.28; q.moveTo(x + nx * r + 1, y + ny * r); q.lineTo(x, y); q.lineTo(x - nx * r + 1, y - ny * r); } q.stroke();
      const [x, y] = P(0), zu = Math.max(0, Math.sin(t * 2.3)); fleisch(q, F.o, 0.4, kugel(x - 2, y, 5.4, 4)); mitKnochen(q, F); q.beginPath(); q.ellipse(x - 2.2, y - 1, 4.6, 2.2, 0.1, 0, TAU); q.fill(); knochen(q, 0.9, x + 1, y + 1, x - 6, y + 2 + zu * 1.6); auge(q, F, [x - 3, y - 1.4, 0.9]); 
      if (Math.sin(t * 7) > 0.1) { q.strokeStyle = F.o; q.globalAlpha = 0.9; q.lineWidth = 0.7; q.beginPath(); q.moveTo(x - 7, y + 0.6); q.lineTo(x - 11, y + 0.4); q.lineTo(x - 13, y - 1); q.moveTo(x - 11, y + 0.4); q.lineTo(x - 13, y + 1.6); q.stroke(); }
    },
    pinguin(q, F, t) {
      anfangTier(q, F); const w = Math.sin(t * 5.4); q.translate(0, 19); q.rotate(w * 0.13); q.translate(0, -19 - Math.abs(w) * 0.5); fleisch(q, F.o, 0.4, "M-3.4-19Q5-21.4 6.6-13Q11.4-6 11 6Q10.4 17 3 18H-5Q-11 16-10.4 4Q-9-5-6.4-11Q-7.4-17-3.4-19Z"); fleisch(q, F.o, 0.22, "M-4-9Q-9.6 0-7.6 11Q-4 17 1 15.6Q3 2-4-9Z");
      mitKnochen(q, F); wirbel(q, 13, 1.05, bogen3(1, -12, 4, 0, 1, 12)); strichP(q, 0.9, "M2.2-6Q-6-5-5.6 0M2.6-3.4Q-7-2-6 3M2.6-.6Q-7 1-5.6 6M2.4 2.2Q-6 4-4.6 9M2 5Q-4 7-3 11.4"); const fl = Math.sin(t * 10.8) * 2.6;
      knochen(q, 1.2, 3.4, -6, 9.6, 0 - fl, 12.4, 6 - fl * 1.5); knochen(q, 1.1, -4, -6.4, -10, 0 + fl, -12, 5 + fl * 1.5); for (const x of [-3.4, 4]) { knochen(q, 1.1, x * 0.5 + 1, 12, x, 18.4); knochen(q, 0.9, x, 18.6, x - 4, 19.4); knochen(q, 0.9, x, 18.6, x - 2.4, 20); }
      fleck(q, 0, -14.6, 4.4, 3.9); q.fillStyle = F.d; q.beginPath(); q.moveTo(-3.6, -16.4); q.quadraticCurveTo(-9, -15.4, -10.4, -12.6); q.lineTo(-3.6, -12.8); q.fill(); auge(q, F, [-1.4, -15.4, 1.2]); 
    },
    // Das Krokodil, mit Wecker
    krokodil(q, F, t) {
      anfangTier(q, F); const w = t * 3.4, auf = Math.max(0, Math.sin(t * 2.1)) * 0.3, sw = Math.sin(t * 2.7) * 2.4; fleisch(q, F.o, 0.42, `M-14-5.4Q-6-7.6 8-6.6Q20-6 36 ${-2 + sw}Q22 4 14 5Q0 8-10 6Q-15 3-14-5.4Z`); q.save(); q.translate(-13, 0); q.rotate(auf * 0.5); fleisch(q, F.o, 0.42, "M0-5.6Q-4-8-7-4.6L-22-3.4Q-24-2-22-.8L0 .6Z"); q.restore(); q.save(); q.translate(-13, 1); q.rotate(-auf * 0.7); fleisch(q, F.o, 0.42, "M0-1L-21.4 1Q-23 2.6-21 3.4L0 5Z"); q.restore();
      q.save(); q.translate(4, 0.4); q.scale(4.4, 4.4); maleDing(q, "wecker", F === STOFF[1] ? 1 : 0); q.restore(); q.globalCompositeOperation = F.mal; q.lineCap = q.lineJoin = "round";
      mitKnochen(q, F); wirbel(q, 21, 1.15, bogen3(-12, -3, 12, -6, 35, -1.6 + sw)); strichP(q, 0.9, "M-8.6-4Q-11 1-7.6 4.6M-5-4.6Q-7.4 1-4 5.4M-1.4-4.8Q-3.6 1-.4 5.6M10-4.6Q8 0 10.6 4.4M13.4-4.2Q11.6 0 13.8 3.8M16.8-3.8Q15.4 0 17 3"); strichP(q, 0.8, "M-10-6.6L-8-8.4L-6-7M-3-7.2L-1-9L1-7.2M4-7.2L6-9L8-7M11-6.6L13-8.2L15-6");
      for (const [x, p] of [[-8, 0], [-5, Math.PI], [12, Math.PI], [15, 0]]) beine(q, x, 2.6, 10, w + p, 2.6, 1.2);
      const zahn = (n, x, y, h) => { q.beginPath(); for (let i = 0; i < n; i += 1) { q.moveTo(x - i * 2.3, y); q.lineTo(x - 0.9 - i * 2.3, y + h); q.lineTo(x - 1.8 - i * 2.3, y); } q.fill(); };
      q.save(); q.translate(-13, 0); q.rotate(auf * 0.5); mitKnochen(q, F, 0.8); q.fill(pfad("M1-4.6Q-3-7-6.4-3.8L-21-2.8Q-22.4-2-21-1.2L1-.4Z")); q.fillStyle = F.d; zahn(8, -4, -1, 2.1); auge(q, F, [-3.4, -3.6, 1.2]); q.restore();
      q.save(); q.translate(-13, 1); q.rotate(-auf * 0.7); mitKnochen(q, F, 0.8); q.fill(pfad("M1 1L-20.6 1.4Q-21.6 2.4-20.4 2.8L1 3.8Z")); q.fillStyle = F.d; zahn(8, -3, 1.4, -1.9); q.restore();
    },
    hase(q, F, t) {
      anfangTier(q, F); const h = Math.abs(Math.sin(t * 4.4)), o = Math.sin(t * 9) * 0.06; q.translate(0, -h * 3.4); fleisch(q, F.o, 0.42, "M-10-5Q-11-10-5.4-11Q0-10.6 0-5Q9-5 11.4 4Q12.6 12-1 12.6Q-9 12-7 5Q-9.6 2-7.4-1Q-10-2-10-5Z"); fleisch(q, F.o, 0.5, kugel(12.4, 7.4, 2.8, 2.6));
      for (const [x, w] of [[-5.6, -0.16], [-2.8, 0.2]]) { q.save(); q.translate(x, -10); q.rotate(w + o); fleisch(q, F.o, 0.44, kugel(0, -6, 2.1, 6.6)); mitKnochen(q, F, 0.5); knochen(q, 0.7, 0, -1, 0, -10.4); q.restore(); }
      mitKnochen(q, F); wirbel(q, 9, 1.05, bogen3(-2, -4, 7, -4.6, 9.6, 6)); strichP(q, 0.9, "M-1-2.6Q-5.6 1-4 5.6M1.4-2.4Q-3 2-1 7M3.8-1.8Q0 3 1.6 7.6"); knochen(q, 1.2, 8, 5, 2.4, 8, 8.4, 11.6); knochen(q, 1.1, 8.4, 12, 0.4, 12.6 + h * 1.4); knochen(q, 1, -4, 3, -6.4, 7, -6, 12 + h); fleck(q, -5.6, -5.6, 4, 3.3); q.fillStyle = F.d; q.globalAlpha = 0.9; q.fillRect(-9, -3.6, 1.1, 2.4); q.fillRect(-7.7, -3.6, 1.1, 2.4); auge(q, F, [-6, -6.4, 1.3]); 
    },
    // Der Ehemann, auf zwei Koffer verteilt: Hier liegt er mit Brille, Krawatte und Uhr …
    mannOben(q, F, t) {
      anfangTier(q, F); const wink = Math.sin(t * 6) * (Math.sin(t * 0.9) > -0.2 ? 1 : 0.1); fleisch(q, F.o, 0.34, "M-36-1Q-36-9-27-9Q-20-8.6-19-4L-15-4.6Q-12-13-4-14Q10-13 38-10V10Q10 13-4 14Q-12 13-15 4.6L-19 4Q-20 8.6-27 9Q-36 8-36-1Z"); q.globalAlpha = 0.34; q.strokeStyle = F.o; q.lineWidth = 6; q.beginPath(); q.moveTo(-9, -12); q.lineTo(8, -17); q.lineTo(-8 + wink * 2, -18 + wink * 2); q.moveTo(-9, 12); q.lineTo(10, 15); q.lineTo(18, 2); q.stroke();
      mitKnochen(q, F); wirbel(q, 16, 1.5, (u) => [-18 + 56 * u, 0]); q.lineWidth = 1.5; for (let i = 0; i < 7; i += 1) { const x = -8 + i * 4.4, r = 8.6 + Math.sin((i + 1) * 0.5) * 2.4; q.beginPath(); q.moveTo(x, 0); q.quadraticCurveTo(x - 4, -r * 0.9, x + 3.4, -r); q.moveTo(x, 0); q.quadraticCurveTo(x - 4, r * 0.9, x + 3.4, r); q.stroke(); } knochen(q, 1.6, -13, -11, -12, 0, -13, 11);
      knochen(q, 1.7, -11, -12, 8, -17, -8 + wink * 2, -18 + wink * 2); for (let i = 0; i < 4; i += 1) knochen(q, 0.8, -8 + wink * 2, -18 + wink * 2, -14 + wink * 3, -21 + i * 2 + wink * 2.6); knochen(q, 1.7, -11, 12, 10, 15, 18, 2); for (let i = 0; i < 4; i += 1) knochen(q, 0.8, 18, 2, 21 + i * 0.9, -3.4 + i * 1.3);
      // Kopf mit Brille
      mitKnochen(q, F, 0.72); fleck(q, -28.4, 0, 6.6, 6.4); q.fillRect(-25, -3.6, 4, 7.2); auge(q, F, [-28, -2.7, 1.7, 1.5], [-28, 2.7, 1.7, 1.5]); q.beginPath(); q.moveTo(-25.6, 0); q.lineTo(-24, -1); q.lineTo(-24, 1); q.fill(); q.strokeStyle = F.d; q.globalAlpha = 0.95; q.lineWidth = 1; q.beginPath(); q.ellipse(-28, -3, 2.6, 2.4, 0, 0, TAU); q.ellipse(-28, 3, 2.6, 2.4, 0, 0, TAU); q.moveTo(-28, -0.7); q.lineTo(-28, 0.7); q.stroke(); q.lineWidth = 0.6; q.beginPath(); for (let i = 0; i < 6; i += 1) { q.moveTo(-22.8, -2.6 + i * 1.04); q.lineTo(-20.9, -2.6 + i * 1.04); } q.moveTo(-21.8, -3); q.lineTo(-21.8, 3); q.stroke();
      fleisch(q, F.g, 0.6, "M-16-1.6L-13.4-2V2L-16 1.6ZM-13.4-1.4L8-3.4L12 0L8 3.4L-13.4 1.4Z"); q.globalAlpha = 0.9; q.fillStyle = F.d; fleck(q, 13.2, 9.6, 2.4); q.strokeStyle = F.d; q.lineWidth = 1.3; q.beginPath(); q.moveTo(10.6, 12.4); q.lineTo(16, 7); q.stroke();
    },
    // … und hier mit Gürtel, Unterhose und Sockenhaltern
    mannUnten(q, F, t) {
      anfangTier(q, F); const z = Math.sin(t * 5) * 1.6; fleisch(q, F.o, 0.34, "M-38-10H-22Q-14-12 8-15Q14-15 13-9L-12-1L12 7Q15 13 8 14Q-14 12-22 10H-38Z"); q.globalAlpha = 0.34; q.strokeStyle = F.o; q.lineWidth = 7; q.beginPath(); q.moveTo(9, -11); q.lineTo(-6, -4); q.lineTo(26, -5 + z); q.moveTo(9, 11); q.lineTo(-4, 5); q.lineTo(26, 7 - z); q.stroke(); fleisch(q, F.o, 0.32, "M-34-10.6H-20L-8-13.6L-6-6L-18-1V1L-6 6L-8 13.6L-20 10.6H-34Z");
      q.globalAlpha = 0.8; q.fillStyle = F.o; for (const [x, y] of [[-26, -6], [-15, -9], [-27, 5], [-14, 9], [-20, -4], [-21, 5]]) q.fill(herz(x, y)); mitKnochen(q, F); wirbel(q, 3, 1.5, (u) => [-38 + 9 * u, 0]); q.beginPath(); q.ellipse(-25, -4.6, 3.6, 5, 0.5, 0, TAU); q.ellipse(-25, 4.6, 3.6, 5, -0.5, 0, TAU); q.fill();
      knochen(q, 2, -22, -7, 9, -11.4, -5, -4.6, 24, -5 + z); knochen(q, 2, -22, 7, 9, 11.4, -4, 5, 24, 7 - z); q.globalAlpha = 0.9; q.strokeStyle = F.d; q.lineWidth = 1.2; q.beginPath(); q.moveTo(-34, -10.6); q.lineTo(-34, 10.6); q.stroke(); q.strokeRect(-35.6, -2.4, 3.4, 4.8);
      for (const [y, s] of [[-5 + z, -1], [7 - z, 1]]) { fleisch(q, F.g, 0.34, `M12 ${y - 3}H25V${y + 3}H12Z`); q.strokeStyle = F.b; q.lineWidth = 0.9; q.globalAlpha = 0.8; q.beginPath(); q.moveTo(9.6, y - 3.4); q.lineTo(9.6, y + 3.4); q.moveTo(9.6, y); q.lineTo(13, y); q.stroke(); fleisch(q, F.o, 0.56, `M23 ${y - 3.6}H30L36.4 ${y - 3.6 + s * 2}V${y + 3.6 + s * 2}L28 ${y + 4}H23Z`); q.fillStyle = F.d; q.globalAlpha = 0.9; for (let i = 0; i < 4; i += 1) fleck(q, 26 + i * 2.6, y - 3 + i * 0.3 * s, 0.6); }
    },
  };
  const kugel = (x, y, r, ry) => { const P = new Path2D(); P.ellipse(x, y, r, ry, 0, 0, TAU); return P; };
  const herz = (x, y) => { const P = new Path2D(); P.moveTo(x, y + 1.7); P.bezierCurveTo(x - 3, y - 0.4, x - 1.4, y - 2.2, x, y - 0.8); P.bezierCurveTo(x + 1.4, y - 2.2, x + 3, y - 0.4, x, y + 1.7); return P; };

  // ---------------------------------------------------------------------------
  // Die Koffer: geschlossen in Farbe, unter dem Gerät als Hülle aus Stoff und
  // Schale, mit Rollen, Nähten und Beschlägen
  // ---------------------------------------------------------------------------
  const rund = (q, x, y, w, h, r) => { q.beginPath(); if (q.roundRect) q.roundRect(x, y, w, h, r); else { const k = Math.min(r, w / 2, h / 2); q.moveTo(x + k, y); q.arcTo(x + w, y, x + w, y + h, k); q.arcTo(x + w, y + h, x, y + h, k); q.arcTo(x, y + h, x, y, k); q.arcTo(x, y, x + w, y, k); q.closePath(); } };
  const kasten = (q, f, x, y, w, h, r = 0) => { q.fillStyle = f; if (r) { rund(q, x, y, w, h, r); q.fill(); } else q.fillRect(x, y, w, h); };
  const kreis = (q, f, x, y, r, ry = r) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, r, ry, 0, 0, TAU); q.fill(); };
  const zug = (q, f, b, ...p) => { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); };
  const vieleck = (q, f, ...p) => { q.fillStyle = f; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); q.fill(); };
  const verlauf = (q, x0, y0, x1, y1, ...f) => { const v = q.createLinearGradient(x0, y0, x1, y1); f.forEach((c, i) => v.addColorStop(f.length > 1 ? i / (f.length - 1) : 0, c)); return v; };
  const mischF = (a, b, t) => { const l = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), p = l(a), r = l(b); return `#${p.map((x, i) => Math.round(x + (r[i] - x) * t).toString(16).padStart(2, "0")).join("")}`; };
  const heller = (c, t) => mischF(c, "#ffffff", t), dunkler = (c, t) => mischF(c, "#0b0e1c", t);
  const KOFFERFARBE = ["#b8432f", "#2c7a78", "#d39a2e", "#3c5591", "#6f7f3f", "#8a4a72", "#50586a"];
  // Der Umriss je Art; u quer, v entlang dem Band, Mitte 0/0
  function umriss(q, A, art, k = 0) {
    const b = A.b / 2 - k, l = A.l / 2 - k; if (art === "rucksack") { q.beginPath(); q.moveTo(-b * 0.86, l); q.quadraticCurveTo(-b * 1.02, l, -b, l * 0.5); q.quadraticCurveTo(-b * 0.96, -l * 0.9, -b * 0.5, -l); q.lineTo(b * 0.5, -l); q.quadraticCurveTo(b * 0.96, -l * 0.9, b, l * 0.5); q.quadraticCurveTo(b * 1.02, l, b * 0.86, l); q.closePath(); return; }
    if (art === "tasche") { q.beginPath(); q.moveTo(-b + 0.5, -l + 0.25); q.quadraticCurveTo(0, -l - 0.12, b - 0.5, -l + 0.25); q.quadraticCurveTo(b, -l * 0.5, b, 0); q.quadraticCurveTo(b, l * 0.5, b - 0.5, l - 0.25); q.quadraticCurveTo(0, l + 0.12, -b + 0.5, l - 0.25); q.quadraticCurveTo(-b, l * 0.5, -b, 0); q.quadraticCurveTo(-b, -l * 0.5, -b + 0.5, -l + 0.25); q.closePath(); return; }
    rund(q, -b, -l, 2 * b, 2 * l, art === "hart" ? 0.85 - k : art === "korb" ? 0.7 - k : art === "gross" ? 0.28 : 0.34);
  }
  // Der geschlossene Koffer, von oben
  function kofferAussen(q, art, farbe) {
    const A = kern.ARTEN[art], b = A.b / 2, l = A.l / 2, leder = art === "akten" ? mischF(farbe, "#5a3a22", 0.6) : art === "korb" ? "#b98a4c" : farbe, D = dunkler(leder, 0.45), H = heller(leder, 0.28);
    q.save(); q.translate(0.1, 0.16); q.fillStyle = "rgba(4,6,14,.42)"; umriss(q, A, art); q.fill(); q.restore();
    // Griff an der Vorderkante, Rollen hinten
    if (art !== "rucksack") { q.strokeStyle = D; q.lineWidth = 0.26; q.lineJoin = "round"; q.beginPath(); q.moveTo(-1.1, l - 0.1); q.lineTo(-0.9, l + 0.24); q.lineTo(0.9, l + 0.24); q.lineTo(1.1, l - 0.1); q.stroke(); }
    if (art === "hart") for (const x of [-b + 0.9, b - 0.9]) kasten(q, "#14161f", x - 0.34, -l - 0.16, 0.68, 0.34, 0.12);
    q.fillStyle = verlauf(q, -b, -l, b * 0.4, l, H, leder, dunkler(leder, 0.24)); umriss(q, A, art); q.fill(); q.save(); umriss(q, A, art); q.clip();
    if (art === "hart") { for (let x = -b + 1; x < b - 0.6; x += 0.82) { kasten(q, "rgba(0,0,0,.2)", x, -l, 0.12, 2 * l); kasten(q, "rgba(255,255,255,.2)", x + 0.12, -l, 0.09, 2 * l); } kasten(q, "rgba(0,0,0,.3)", -b, -0.07, 2 * b, 0.14); }
    if (art === "tasche" || art === "rucksack") { kasten(q, "rgba(0,0,0,.28)", -b, -0.06, 2 * b, 0.12); for (const x of [-b * 0.48, b * 0.48]) { kasten(q, D, x - 0.28, -l, 0.56, 2 * l); kasten(q, "rgba(255,255,255,.18)", x - 0.2, -l, 0.05, 2 * l); kasten(q, "rgba(255,255,255,.18)", x + 0.15, -l, 0.05, 2 * l); } q.strokeStyle = "rgba(255,255,255,.22)"; q.lineWidth = 0.05; q.setLineDash([0.16, 0.12]); umriss(q, A, art, 0.22); q.stroke(); q.setLineDash([]); }
    if (art === "rucksack") { kasten(q, dunkler(leder, 0.2), -b * 0.6, 0.2, b * 1.2, l - 0.5, 0.4); kasten(q, "rgba(0,0,0,.35)", -b * 0.5, 0.55, b, 0.1); kasten(q, "#d8dde6", 0.5, 0.5, 0.22, 0.5, 0.08); }
    if (art === "korb") for (let y = -l; y < l; y += 0.42) for (let x = -b - 0.3; x < b; x += 0.84) { const v = Math.round((y + l) / 0.42) % 2; kasten(q, v ? "rgba(70,38,10,.32)" : "rgba(255,236,190,.26)", x + v * 0.42, y + 0.05, 0.38, 0.32, 0.12); }
    if (art === "akten") { q.strokeStyle = "rgba(255,230,190,.3)"; q.lineWidth = 0.06; umriss(q, A, art, 0.26); q.stroke(); for (const x of [-2.4, 2.4]) { kasten(q, "#e0b861", x - 0.4, l - 0.62, 0.8, 0.46, 0.06); kasten(q, "#8d6420", x - 0.12, l - 0.5, 0.24, 0.22); } }
    if (art === "gross") { for (const x of [-b * 0.5, b * 0.5]) kasten(q, "#5d3d22", x - 0.3, -l, 0.6, 2 * l); q.strokeStyle = "#d8b25e"; q.lineWidth = 0.2; umriss(q, A, art, 0.1); q.stroke(); for (const x of [-1, 1]) for (const y of [-1, 1]) kasten(q, "#d8b25e", x * (b - 0.5) - 0.5, y * (l - 0.5) - 0.5, 1, 1, 0.16); }
    q.restore();
    // Kleber von früheren Reisen
    if (art === "hart" || art === "gross") { q.save(); q.translate(-b * 0.5, l * 0.34); q.rotate(-0.3); kreis(q, "#f1e6c8", 0, 0, 0.62); kreis(q, "#2f6f8f", 0, 0, 0.48); vieleck(q, "#f6f3e6", -0.4, 0.2, -0.05, -0.3, 0.1, -0.08, 0.2, -0.2, 0.42, 0.2); q.restore(); q.save(); q.translate(b * 0.42, -l * 0.4); q.rotate(0.22); kasten(q, "#f4ead0", -0.72, -0.34, 1.44, 0.68, 0.06); kasten(q, "#c2452f", -0.64, -0.26, 1.28, 0.2); kasten(q, "#3a3f55", -0.5, 0.04, 1, 0.1); q.restore(); }
    // Der Anhänger am Griff
    q.save(); q.translate(0.5, l + 0.1); q.rotate(0.35); kasten(q, "#f3efe2", -0.14, 0, 0.5, 0.78, 0.06); kasten(q, "#8b93a5", -0.04, 0.2, 0.3, 0.06); kasten(q, "#8b93a5", -0.04, 0.36, 0.3, 0.06); q.restore();
  }
  // Die Hülle unter dem Gerät
  function kofferHuelle(q, art, modus) {
    const A = kern.ARTEN[art], F = STOFF[modus], b = A.b / 2, l = A.l / 2; q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; q.lineJoin = "round"; q.lineCap = "butt";
    if (art !== "rucksack") { q.strokeStyle = F.g; q.globalAlpha = 0.6; q.lineWidth = 0.22; q.beginPath(); q.moveTo(-1.1, l - 0.1); q.lineTo(-0.9, l + 0.22); q.lineTo(0.9, l + 0.22); q.lineTo(1.1, l - 0.1); q.stroke(); q.globalAlpha = 1; }
    q.fillStyle = F.haut; umriss(q, A, art); q.fill(); q.globalCompositeOperation = F.mal; q.save(); umriss(q, A, art); q.clip();
    const schale = art === "hart" ? F.g : F.naht; q.strokeStyle = schale; q.globalAlpha = 0.5; q.lineWidth = 0.5; umriss(q, A, art); q.stroke(); q.globalAlpha = 0.75; q.lineWidth = 0.12; umriss(q, A, art); q.stroke(); q.globalAlpha = 0.32; q.lineWidth = 0.06; umriss(q, A, art, 0.3); q.stroke();
    if (art === "hart") { q.globalAlpha = 0.14; q.fillStyle = F.g; for (let x = -b + 1; x < b - 0.6; x += 0.82) q.fillRect(x, -l, 0.14, 2 * l); q.globalAlpha = 0.34; q.strokeStyle = F.b; q.lineWidth = 0.1; for (const x of [-1.35, 1.35]) { q.beginPath(); q.moveTo(x, -l + 0.2); q.lineTo(x, l - 0.2); q.stroke(); } q.globalAlpha = 0.85; q.fillStyle = F.d; for (const x of [-b + 0.9, b - 0.9]) { rund(q, x - 0.3, -l + 0.02, 0.6, 0.26, 0.1); q.fill(); } }
    if (art === "tasche" || art === "rucksack") { q.globalAlpha = 0.16; q.fillStyle = F.o; for (const x of [-b * 0.48, b * 0.48]) q.fillRect(x - 0.28, -l, 0.56, 2 * l); q.globalAlpha = 0.6; q.fillStyle = F.b; for (let x = -b + 0.7; x < b - 0.6; x += 0.26) q.fillRect(x, -l + 0.16, 0.12, 0.1); }
    if (art === "rucksack") { q.globalAlpha = 0.3; q.strokeStyle = F.b; q.lineWidth = 0.14; q.beginPath(); q.moveTo(-1.6, -l + 0.3); q.lineTo(-1.9, l - 0.3); q.moveTo(1.6, -l + 0.3); q.lineTo(1.9, l - 0.3); q.stroke(); }
    if (art === "korb") { q.globalAlpha = 0.15; q.strokeStyle = F.o; q.lineWidth = 0.16; q.beginPath(); for (let y = -l; y < l; y += 0.42) { q.moveTo(-b, y); q.lineTo(b, y); } for (let x = -b; x < b; x += 0.84) { q.moveTo(x, -l); q.lineTo(x, l); } q.stroke(); }
    if (art === "akten" || art === "gross") { q.globalAlpha = 0.75; q.fillStyle = F.b; for (const x of [-2.4, 2.4]) { rund(q, x - 0.4, l - 0.56, 0.8, 0.4, 0.06); q.fill(); } } if (art === "gross") { q.globalAlpha = 0.5; for (const x of [-1, 1]) for (const y of [-1, 1]) { rund(q, x * (b - 0.4) - 0.4, y * (l - 0.4) - 0.4, 0.8, 0.8, 0.1); q.fill(); } q.globalAlpha = 0.14; q.fillStyle = F.o; for (const x of [-b * 0.5, b * 0.5]) q.fillRect(x - 0.3, -l, 0.6, 2 * l); }
    q.restore(); q.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Die Wäsche, die aus einem aufgesprungenen Koffer fliegt – in Farbe
  // ---------------------------------------------------------------------------
  const WAESCHE = [
    (q) => { const P = pfad("M-14-8.4H14L15.4 10.8H3.4L0 2.6L-3.4 10.8H-15.4Z"); q.fillStyle = "#f6f1e6"; q.fill(P); q.save(); q.clip(P); q.fillStyle = "#d2343a"; for (let y = -6; y < 12; y += 5) for (let x = -13; x < 16; x += 6) q.fill(herz(x + ((y + 6) % 10 ? 3 : 0), y)); kasten(q, "rgba(60,40,80,.16)", 4, -9, 14, 22); q.restore(); kasten(q, "#d2343a", -14.4, -11.4, 28.8, 4, 1); },
    (q) => { const P = pfad("M-14-8.4H14L15.4 10.8H3.4L0 2.6L-3.4 10.8H-15.4Z"); q.fillStyle = "#3f74b5"; q.fill(P); q.save(); q.clip(P); for (let x = -15; x < 16; x += 3.4) kasten(q, "#dfe9f5", x, -9, 1.3, 22); kasten(q, "rgba(20,20,60,.18)", 4, -9, 14, 22); q.restore(); kasten(q, "#22406e", -14.4, -11.4, 28.8, 4, 1); },
    (q) => { const P = pfad("M-9.8-13.6H1.8L1.6 1.6Q4 3.2 8 3.4Q12.2 5 10.8 9.8Q9 13.6 3 13.4Q-6 13.2-8.8 9.6Q-10.6 6-9.8-13.6Z"); q.fillStyle = "#e0a02c"; q.fill(P); q.save(); q.clip(P); for (let y = -13; y < 14; y += 5) kasten(q, "#7c3b2c", -12, y, 26, 2); q.restore(); },
    (q) => { const P = pfad("M-9-13H-5V-7Q0-3 5-7V-13H9Q9-6 12-3V14H-12V-3Q-9-6-9-13Z"); q.fillStyle = "#fbfaf4"; q.fill(P); q.save(); q.clip(P); kasten(q, "rgba(50,60,90,.14)", 3, -14, 12, 30); q.restore(); },
    (q) => { const P = pfad("M-9.8-13.6H1.8L1.6 1.6Q4 3.2 8 3.4Q12.2 5 10.8 9.8Q9 13.6 3 13.4Q-6 13.2-8.8 9.6Q-10.6 6-9.8-13.6Z"); q.fillStyle = "#3a6b52"; q.fill(P); q.fillStyle = "#e9e3cf"; for (const [x, y] of [[-6, -8], [-2, -3], [-6, 2], [-1, 7], [5, 8]]) { q.beginPath(); q.arc(x, y, 1.4, 0, TAU); q.fill(); } },
    (q) => { const P = pfad("M-16-4Q-8-12 0-3Q8-12 16-4L13 6Q5 9 1 2H-1Q-5 9-13 6Z"); q.fillStyle = "#b5427c"; q.fill(P); q.strokeStyle = "#f0c6da"; q.lineWidth = 0.9; q.stroke(pfad("M-13-3Q-7-8-2-1M13-3Q7-8 2-1")); },
  ];

  // ---------------------------------------------------------------------------
  // Die Leute in der Halle. Grösse 1, Füsse bei 0, sie schauen nach links.
  // pose: 0 steht, 1 und 2 geht, 3 wirft die Arme hoch
  // ---------------------------------------------------------------------------
  const ROCK = ["#3d4a63", "#7a3f4e", "#4a6a62", "#6b5a3c", "#55436e", "#37596e", "#70503f", "#495c45"];
  function glied(q, f, b, ...p) { q.strokeStyle = f; q.lineWidth = b; q.lineCap = q.lineJoin = "round"; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); }
  function mensch(q, art, typ, pose, v = 0) {
    const T = art === "leute" || art === "paar" ? typ : 8, kleid = art === "koch" ? "#e9e6dc" : art === "taucher" ? "#1f3440" : art === "musiker" ? "#1d2030" : art === "zauberer" ? "#2a1f3f" : art === "tod" ? "#171922" : art === "ritter" ? "#8a94a6" : art === "gaertner" ? "#56713e" : art === "paar" ? "#8c2f45" : ROCK[(typ + v * 3) % 8], haut = ["#e8b893", "#c98d62", "#f0c9a6", "#8b5b3d"][(typ * 3 + 1 + v * 2) % 4], hose = art === "koch" ? "#3b4253" : art === "taucher" ? "#1f3440" : art === "ritter" ? "#6d7789" : "#232838", hoch = pose === 3;
    const schritt = pose === 1 ? 0.1 : pose === 2 ? -0.1 : 0.035, rock = (art === "leute" && (typ === 1 || typ === 6)) || art === "paar";
    // Gepäck auf dem Rücken
    if (art === "musiker") { q.save(); q.translate(0.15, -0.52); q.rotate(0.12); kreis(q, "#4a2f24", 0, 0.16, 0.16, 0.2); kreis(q, "#4a2f24", 0, -0.08, 0.12, 0.15); kasten(q, "#4a2f24", -0.05, -0.44, 0.1, 0.3, 0.03); q.restore(); }
    if (art === "taucher") { kasten(q, "#d1a32f", 0.07, -0.74, 0.13, 0.36, 0.06); kasten(q, "#555f70", 0.1, -0.79, 0.07, 0.06); } if (typ === 2 && T < 8) kasten(q, "#8a5a33", 0.05, -0.76, 0.17, 0.32, 0.06);
    // Beine
    if (art === "tod") vieleck(q, kleid, -0.13, -0.5, -0.17, 0, 0.2, 0, 0.13, -0.5); else { glied(q, rock ? haut : dunkler(hose, 0.2), 0.085, 0.03, -0.42, 0.03 + schritt * 0.6, -0.2, 0.03 + schritt, -0.02); glied(q, rock ? haut : hose, 0.085, -0.03, -0.42, -0.03 - schritt * 0.6, -0.2, -0.03 - schritt, -0.02); for (const s of [schritt, -schritt]) kasten(q, art === "taucher" ? "#2c7a78" : "#12141d", s * 1 - (art === "taucher" ? 0.2 : 0.08), -0.035, art === "taucher" ? 0.24 : 0.12, 0.035, 0.015); }
    // Rumpf
    const P = new Path2D(rock ? "M-.1-.79Q-.15-.76-.14-.66L-.1-.56L-.19-.26H.18L.1-.56L.13-.68Q.13-.77.08-.79Z" : typ === 3 && T < 8 ? "M-.1-.79Q-.15-.76-.16-.66Q-.23-.5-.16-.36H.14L.14-.7Q.14-.77.08-.79Z" : "M-.1-.79Q-.15-.76-.14-.66L-.13-.38H.13L.14-.68Q.14-.77.08-.79Z"); q.fillStyle = kleid; q.fill(P); q.save(); q.clip(P); kasten(q, "rgba(255,246,222,.2)", -0.25, -0.8, 0.11, 0.6); kasten(q, "rgba(6,8,20,.24)", 0.04, -0.8, 0.2, 0.6); if (art === "koch") for (let i = 0; i < 4; i += 1) kreis(q, "#6a6f7d", -0.07, -0.72 + i * 0.08, 0.012); if (art === "ritter") for (let i = 0; i < 4; i += 1) kasten(q, "rgba(20,26,40,.35)", -0.2, -0.7 + i * 0.09, 0.4, 0.014); if (typ === 3 && T < 8) vieleck(q, "#c9a13b", -0.11, -0.77, -0.07, -0.77, -0.07, -0.5, -0.11, -0.47); q.restore();
    if (art === "zauberer") vieleck(q, "#7c1f38", 0.02, -0.79, 0.13, -0.78, 0.26, -0.12, 0.1, -0.14); if (art === "gaertner") kasten(q, "#a8743c", -0.13, -0.6, 0.24, 0.26, 0.02);
    // Kopf
    const ky = -0.885; if (art === "ritter") { kasten(q, "#a5afc0", -0.085, ky - 0.085, 0.17, 0.19, 0.06); kasten(q, "#151a26", -0.09, ky - 0.025, 0.11, 0.022); q.strokeStyle = "#b8362e"; q.lineWidth = 0.05; q.lineCap = "round"; q.beginPath(); q.moveTo(0, ky - 0.09); q.quadraticCurveTo(0.04, ky - 0.2, 0.17, ky - 0.1); q.stroke(); }
    else if (art === "tod") { q.fillStyle = kleid; q.beginPath(); q.moveTo(-0.11, ky + 0.13); q.quadraticCurveTo(-0.15, ky - 0.12, 0.01, ky - 0.15); q.quadraticCurveTo(0.14, ky - 0.1, 0.13, ky + 0.14); q.fill(); kreis(q, "#e8e6da", -0.05, ky + 0.01, 0.052, 0.064); kreis(q, kleid, -0.075, ky - 0.002, 0.014); kreis(q, kleid, -0.036, ky - 0.002, 0.014); kasten(q, kleid, -0.07, ky + 0.04, 0.04, 0.008); }
    else { kreis(q, haut, 0, ky, 0.078, 0.09); kreis(q, haut, -0.078, ky + 0.01, 0.018); const haar = ["#3a2a22", "#a4652c", "#22202a", "#8c8f9a"][(typ * 5 + 2 + v) % 4];
      if (art === "koch") { kasten(q, "#fbfaf3", -0.07, ky - 0.13, 0.15, 0.1); kreis(q, "#fbfaf3", -0.045, ky - 0.15, 0.06); kreis(q, "#fbfaf3", 0.05, ky - 0.15, 0.065); kreis(q, "#fbfaf3", 0, ky - 0.18, 0.06); kasten(q, "#2b2018", -0.085, ky + 0.025, 0.06, 0.015); }
      else if (art === "zauberer") { kasten(q, "#15131f", -0.13, ky - 0.085, 0.26, 0.025, 0.01); kasten(q, "#15131f", -0.075, ky - 0.24, 0.155, 0.17); kasten(q, "#a8303f", -0.075, ky - 0.115, 0.155, 0.03); vieleck(q, "#15131f", -0.07, ky + 0.06, -0.02, ky + 0.06, -0.045, ky + 0.14); }
      else if (art === "taucher") { kreis(q, "#1f3440", 0.015, ky - 0.01, 0.082, 0.094); kreis(q, haut, -0.035, ky + 0.01, 0.05, 0.065); kasten(q, "#2c7a78", -0.1, ky - 0.045, 0.1, 0.06, 0.02); glied(q, "#e07a2c", 0.022, 0.02, ky + 0.05, 0.07, ky - 0.02, 0.07, ky - 0.18); }
      else if (art === "gaertner") { kreis(q, "#e0c069", 0, ky - 0.05, 0.16, 0.028); kreis(q, "#e0c069", 0.005, ky - 0.085, 0.08, 0.055); }
      else if (art === "musiker") { kreis(q, "#2a2530", 0.03, ky - 0.03, 0.085, 0.085); kreis(q, "#2a2530", 0.07, ky + 0.04, 0.05, 0.08); kreis(q, haut, -0.03, ky + 0.01, 0.055, 0.07); }
      else if (art === "paar") { kreis(q, "#e9cf8a", 0.025, ky - 0.03, 0.085, 0.085); kreis(q, "#e9cf8a", 0.07, ky + 0.05, 0.05, 0.1); kreis(q, haut, -0.03, ky + 0.01, 0.053, 0.07); kasten(q, "#14131c", -0.1, ky - 0.03, 0.08, 0.04, 0.015); kreis(q, "#8c2f45", 0.0, ky - 0.1, 0.19, 0.025); kreis(q, "#8c2f45", 0.01, ky - 0.12, 0.085, 0.04); }
      else { kreis(q, haar, 0.018, ky - 0.035, 0.08, 0.072); if (typ === 0) { kreis(q, "#4b4038", 0, ky - 0.06, 0.125, 0.022); kasten(q, "#4b4038", -0.07, ky - 0.14, 0.145, 0.085, 0.03); } if (typ === 1) kreis(q, haar, 0.06, ky - 0.1, 0.045); if (typ === 4) kreis(q, haar, 0.06, ky + 0.05, 0.05, 0.11); if (typ === 5) { q.strokeStyle = "#d9603a"; q.lineWidth = 0.022; q.beginPath(); q.arc(0.01, ky, 0.095, -2.9, -0.3); q.stroke(); kreis(q, "#d9603a", 0.02, ky + 0.01, 0.028, 0.04); } if (typ === 6) { kreis(q, "#c9cbd2", 0.02, ky - 0.035, 0.085, 0.07); kreis(q, "#c9cbd2", 0.07, ky - 0.05, 0.035); } if (typ === 7) { kasten(q, "#2d6a8c", -0.09, ky - 0.1, 0.17, 0.06, 0.03); kasten(q, "#2d6a8c", -0.14, ky - 0.055, 0.1, 0.018, 0.008); } if (typ === 4) kasten(q, "#c98a2c", -0.08, ky + 0.085, 0.16, 0.045, 0.02); }
    }
    // Arme, und was sie in der Hand haben
    const arm = art === "tod" ? "#20232f" : dunkler(kleid, 0.16);
    if (hoch) { glied(q, arm, 0.06, 0.09, -0.72, 0.2, -0.84, 0.17, -1.02); glied(q, arm, 0.06, -0.08, -0.72, -0.21, -0.82, -0.2, -1.01); kreis(q, art === "tod" ? "#e8e6da" : haut, 0.17, -1.04, 0.028); kreis(q, art === "tod" ? "#e8e6da" : haut, -0.2, -1.03, 0.028); }
    else { const s = pose === 1 ? 0.07 : pose === 2 ? -0.07 : 0; glied(q, arm, 0.058, 0.03, -0.72, 0.07 + s * 0.5, -0.56, 0.02 + s, -0.44); kreis(q, art === "tod" ? "#e8e6da" : haut, 0.02 + s, -0.425, 0.026);
      if (art === "paar") { kasten(q, "#6d4a2c", 0.16, -0.34, 0.26, 0.34, 0.03); kasten(q, "#d8b25e", 0.16, -0.2, 0.26, 0.02); } if (T === 0) { kasten(q, "#a33b2c", 0.15, -0.3, 0.19, 0.27, 0.03); zug(q, "#8d95a5", 0.014, 0.16, -0.3, 0.06, -0.44); kreis(q, "#111", 0.18, -0.02, 0.02); kreis(q, "#111", 0.31, -0.02, 0.02); }
      if (T === 6) zug(q, "#6a4a2c", 0.018, -0.12, -0.42, -0.14, 0); if (T === 7) { kreis(q, "#e8b893", -0.15, -0.44, 0.055, 0.06); kasten(q, "#c85a3a", -0.2, -0.38, 0.11, 0.18, 0.03); zug(q, "#232838", 0.04, -0.17, -0.2, -0.17, -0.02); zug(q, "#232838", 0.04, -0.12, -0.2, -0.12, -0.02); } if (art === "gaertner") { kasten(q, "#7f8b98", -0.22, -0.42, 0.14, 0.13, 0.02); zug(q, "#7f8b98", 0.02, -0.22, -0.34, -0.31, -0.44); } if (T === 1) kasten(q, "#2f6f73", 0.05, -0.43, 0.15, 0.12, 0.02); }
  }

  // ---------------------------------------------------------------------------
  // Ein Mensch, wie ihn das Gerät sieht: Skelett mit Brille, Gürtel und Uhr.
  // Füsse bei 0/0, Grösse 1 im Mass der Aufrufer; pose: "rennt" oder "sitzt"
  // ---------------------------------------------------------------------------
  function gerippe(q, F, o) {
    const t = o.t, w = t * 11, r = o.pose === "rennt", hy = r ? -50 - Math.abs(Math.sin(w)) * 4 : -24, nei = r ? -9 : 0; q.save(); q.scale(0.01 * o.h * (o.dreh || 1), 0.01 * o.h); q.globalCompositeOperation = F.mal; q.lineCap = q.lineJoin = "round"; const X = (x, y) => [x, y];
    const sx = nei, sy = hy - 32, kx = nei * 1.5 + (o.blick || 0), ky = sy - 17; const leib = (a, b, ...p) => { q.globalAlpha = a; q.strokeStyle = o.stoff || F.o; q.lineWidth = b; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); };
    const bein = (s) => { if (!r) return [0, hy, -17, hy - 1 + s * 1.5, -18, -1 + s * 0.6]; const u = w + (s > 0 ? 0 : Math.PI), kn = Math.sin(u) * 16, fu = Math.sin(u - 0.9) * 22; return [0, hy, -5 - kn, hy + 20, -2 - fu, Math.min(-2, -4 - Math.max(0, Math.cos(u - 0.6)) * 18)]; };
    const arm = (s) => { const a = o.arm?.[s > 0 ? 1 : 0]; if (a) return [sx, sy + 3, a[0], a[1], a[2], a[3]]; if (o.hoch) return [sx, sy + 3, sx + s * 11, sy - 8, sx + s * 9 + Math.sin(t * 13 + s) * 3, sy - 25]; if (r) { const u = w + (s > 0 ? Math.PI : 0); return [sx, sy + 3, sx + 3 + Math.sin(u) * 12, sy + 15, sx - 6 + Math.sin(u) * 17, sy + 10 - Math.cos(u) * 5]; } return [sx, sy + 3, sx - 5, sy + 18, -17, hy - 7 + s * 2]; };
    const B = [bein(-1), bein(1)], A = [arm(-1), arm(1)]; leib(0.34, 22, 0, hy - 2, sx, sy + 4); for (const b of B) leib(0.28, 10, ...b); for (const a of A) leib(0.28, 7, ...a); q.globalAlpha = 0.3; q.fillStyle = F.o; fleck(q, kx, ky, 10.5, 12);
    mitKnochen(q, F); wirbel(q, 9, 1.7, (u) => X(sx * u + (1 - u) * 0, hy + (sy - 5 - hy) * u)); q.lineWidth = 1.7; q.beginPath(); for (let i = 0; i < 5; i += 1) { const y = sy + 2 + i * 4.6, x = sx * (1 - i * 0.14), b = 8.4 - Math.abs(i - 2) * 0.8; q.moveTo(x, y); q.quadraticCurveTo(x - b, y - 1, x - b + 1.6, y + 4.4); q.moveTo(x, y); q.quadraticCurveTo(x + b, y - 1, x + b - 1.6, y + 4.4); } q.stroke(); q.beginPath(); q.ellipse(-3.4, hy, 5, 4.2, 0.4, 0, TAU); q.ellipse(3.4, hy, 5, 4.2, -0.4, 0, TAU); q.fill();
    for (const b of B) { knochen(q, 2.4, ...b); knochen(q, 1.6, b[4], b[5], b[4] - 7, b[5] + 1); } for (const a of A) { knochen(q, 2, ...a); for (let i = 0; i < 3; i += 1) knochen(q, 0.9, a[4], a[5], a[4] - 3.6 + i * 1.6, a[5] - 3.4 + i * 0.7); }
    mitKnochen(q, F, 0.72); fleck(q, kx, ky - 1, 8.4, 8.8); q.fillRect(kx - 6, ky + 4, 9, 6.6); auge(q, F, [kx - 4.4, ky, 2.3, 2.6], [kx + 1.6, ky, 2.3, 2.6]); q.fillStyle = F.haut; q.globalCompositeOperation = "source-over"; q.fillRect(kx - 5.4, ky + 7.2, 8, 0.9); for (let i = 0; i < 4; i += 1) q.fillRect(kx - 4.6 + i * 2, ky + 5.4, 0.6, 4.4); q.globalCompositeOperation = F.mal; q.globalAlpha = 0.9; q.strokeStyle = q.fillStyle = F.d;
    if (o.was === 0) { q.lineWidth = 1.2; q.beginPath(); q.ellipse(kx - 4.6, ky, 3.6, 3.4, 0, 0, TAU); q.ellipse(kx + 2.6, ky, 3.6, 3.4, 0, 0, TAU); q.stroke(); } if (o.was === 1) { q.fillStyle = F.o; q.globalAlpha = 0.6; q.fillRect(kx - 15, ky - 8, 30, 2.6); q.fillRect(kx - 8.4, ky - 19, 17, 11); } if (o.was === 2) { q.strokeStyle = F.g; q.globalAlpha = 0.8; q.lineWidth = 2.4; q.beginPath(); q.arc(kx, ky, 11.4, -2.9, -0.2); q.stroke(); fleck(q, kx + 1, ky, 2.6, 3.6); } if (o.was === 3) { q.fillStyle = F.g; q.globalAlpha = 0.6; q.beginPath(); q.moveTo(sx - 2.4, sy + 1); q.lineTo(sx + 1, sy + 1); q.lineTo(sx * 0.6 + 2, hy - 8); q.lineTo(sx * 0.6 - 1, hy - 5); q.lineTo(sx * 0.6 - 4, hy - 8); q.fill(); }
    q.globalAlpha = 0.85; q.fillStyle = F.d; q.fillRect(-7, hy - 6.4, 14, 1.8); q.fillRect(-2.6, hy - 7.6, 5, 4.2); q.restore(); q.globalCompositeOperation = "source-over"; q.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  /*
   * Der Kern kennt nur Ort auf dem Band: x quer, y den Weg. Hochkant läuft das
   * Band von oben nach unten, quer von links nach rechts (das Bild ist dann um
   * eine Vierteldrehung gedreht, nicht gespiegelt). Der Schirm zeigt überall
   * dieselben BREIT mal LANG Einheiten. Darüber liegt die Halle mit den Leuten,
   * am Ende steht die Kiste mit der Beute.
   */
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false, halle: 100, schirm: { x: 0, y: 0, w: 0, h: 0 }, kiste: { x: 0, y: 0, w: 0, h: 0 }, px: 60, mensch: 50 };
  function buildPlatz() {
    const platz = shell.el("div", "gpk-platz"); feld = shell.el("div", "gpk-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "gpk-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  // oben: So weit verdecken die Leiste und die Schalter darunter das Bild.
  let messNr = 0, obenNeu = 56;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2); messNr += 1;
    if (cssW !== view.cssW || cssH !== view.cssH || messNr % 20 === 0) { const rand = feld.getBoundingClientRect().top; let frei = 0; for (const e of host.querySelectorAll(".cm-bar, .gs-leiste, .lv-leiste, .gz-leiste")) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top - rand < cssH * 0.3) frei = Math.max(frei, r.bottom - rand); } obenNeu = Math.round(clamp(frei || 56, 44, cssH * 0.34)); }
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && obenNeu === view.oben) return;
    view.oben = obenNeu; view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    planen(); vormalen(); satzLegen();
  }
  // Der Satz vor dem Start liegt in der Halle, wenn er dort Platz hat. Sonst verdeckte er, wo die Koffer hereinkommen:
  // Dann steht er quer rechts neben dem Gerät und hochkant ganz unten über der Kiste.
  function satzLegen() {
    const P = promptEl; if (!P?.isConnected) return; P.classList.remove("is-rechts", "is-unten"); const Z = view.schirm, hoch = () => P.getBoundingClientRect(); if (hoch().bottom - feld.getBoundingClientRect().top <= view.halle + 2) return;
    if (!view.quer) { P.classList.add("is-unten"); return; } P.classList.add("is-rechts"); P.style.setProperty("--gpk-b", `${Math.floor(view.cssW - Z.x - Z.w - 18)}px`); P.style.setProperty("--gpk-y", `${Math.round(Z.y + Math.max(8, (view.kiste.y - Z.y - hoch().height) / 2))}px`);
  }
  function planen() {
    const W = view.cssW, H = view.cssH, o = view.oben, B = K.BREIT, L = K.LANG;
    if (view.quer) {
      const hv = clamp(H * 0.115, 32, 130), s = Math.min((H - o - hv) / B, W * 0.66 / L); view.s = s; view.halle = H - B * s; view.ox = Math.round((W - L * s) * 0.47); view.oy = H; view.schirm = { x: view.ox, y: H - B * s, w: L * s, h: B * s };
      const kx = view.ox + L * s + 0.5 * s + 6, kh = clamp(B * s * 0.33, 74, 230); view.kiste = { x: kx, y: H - kh - 8, w: Math.max(70, W - kx - 10), h: kh };
    } else {
      const s = Math.min((W - 14) / B, (H - o - 118) / L), frei = H - o - L * s, vor = clamp(frei * 0.2, 24, 1.7 * s), kh = clamp(frei * 0.33, 46, 130); view.s = s; view.halle = H - L * s - vor - kh; view.ox = (W - B * s) / 2; view.oy = view.halle + vor; view.schirm = { x: view.ox, y: view.oy, w: B * s, h: L * s }; view.kiste = { x: 7, y: H - kh + 7, w: W - 14, h: kh - 11 };
    }
    view.px = Math.min(190, view.s * view.dpr); view.eins = view.px === view.s * view.dpr; view.mensch = clamp((view.halle - o) * 0.92, 34, 124);
  }
  const zuBild = (x, y) => (view.quer ? [view.ox + y * view.s, view.oy - x * view.s] : [view.ox + x * view.s, view.oy + y * view.s]);
  const zuWelt = (x, y) => (view.quer ? [(view.oy - y) / view.s, (x - view.ox) / view.s] : [(x - view.ox) / view.s, (y - view.oy) / view.s]);
  const VIERTEL = -Math.PI / 2, ganz = (v) => Math.round(v * view.dpr) / view.dpr;
  // q auf einen Ort des Bandes stellen: danach ist eine Einheit eine Einheit
  function aufBand(q, x, y, w = 0, k = 1) { const [bx, by] = zuBild(x, y); q.translate(bx, by); q.rotate((view.quer ? VIERTEL : 0) + w); q.scale(view.s * k, view.s * k); }
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Was stillsteht, einmal gemalt
  // ---------------------------------------------------------------------------
  const DICHT = { alpha: false };
  let grund = null, schirmBild = [], hallen = [], bogenBild = null, AUSSEN = new Map(), MENSCHEN = new Map(), KOFFERBILD = new WeakMap(), ROHLING = new Map(), flieger = null, haufen = null, STEMPEL = null, AUFKLEBER = new Map(), ANZEIGEN = new Map(), kisteBild = null, misch = null;
  function vormalen() {
    const d = view.dpr, W = view.cssW, H = view.cssH, Z = view.schirm, s = view.s; AUSSEN = new Map(); MENSCHEN = new Map(); KOFFERBILD = new WeakMap(); ROHLING = new Map(); AUFKLEBER = new Map(); ANZEIGEN = new Map(); ZAHLBILD.clear(); kisteBild = null; misch = null; STEMPEL = null;
    // Gehäuse und Band
    grund = leinwand(canvas.width, canvas.height); { const q = grund.getContext("2d", DICHT); q.scale(d, d); kasten(q, verlauf(q, 0, view.halle, 0, H, "#39434f", "#262e38", "#1a2029"), 0, 0, W, H); gehaeuseMalen(q, W, H, Z, s); }
    schirmBild = [0, 1].map((m) => { const c = leinwand(Z.w * d, Z.h * d), q = c.getContext("2d", DICHT); q.scale(d, d); schirmMalen(q, Z, s, m); return c; });
    hallen = [0, 1, 2].map((m) => { const c = leinwand(W * d, view.halle * d), q = c.getContext("2d", DICHT); q.scale(d, d); halleMalen(q, W, view.halle, m); return c; });
    { const dick = Math.max(11, 0.42 * s), lang = K.BREIT * s + 2 * Math.min(8, view.quer ? 0 : view.ox); const c = leinwand((view.quer ? dick * 2 : lang) * d, (view.quer ? lang : dick * 2) * d), q = c.getContext("2d"); q.scale(d, d); if (view.quer) { q.translate(0, lang); q.rotate(VIERTEL); } bogenMalen(q, lang, dick); bogenBild = { c, dick, lang }; }
    { const h = Math.max(26, view.mensch * 0.62), c = leinwand(h * 3.2 * d, h * 1.2 * d), q = c.getContext("2d"); q.scale(d * h, d * h); q.translate(1.6, 0.62); fliegerMalen(q); flieger = { c, w: h * 3.2, h: h * 1.2 }; }
    kisteNeu(); for (const n of beute.splice(0)) inKiste(n, true);
  }
  function gehaeuseMalen(q, W, H, Z, s) {
    const h0 = view.halle; // Das Band: Gummi, vor und nach dem Gerät zu sehen
    const bx = view.quer ? 0 : Z.x, by = view.quer ? Z.y : h0, bw = view.quer ? W : Z.w, bh = view.quer ? Z.h : H - h0; kasten(q, "#11151c", bx, by, bw, bh); kasten(q, view.quer ? verlauf(q, 0, by, 0, by + bh, "#2b323d", "#1b2029", "#242a34") : verlauf(q, bx, 0, bx + bw, 0, "#2b323d", "#1b2029", "#242a34"), bx + (view.quer ? 0 : 3), by + (view.quer ? 3 : 0), bw - (view.quer ? 0 : 6), bh - (view.quer ? 6 : 0));
    for (let i = 0; i < 260; i += 1) { q.fillStyle = i % 2 ? "rgba(255,255,255,.018)" : "rgba(0,0,0,.09)"; const a = (i * 0.618034) % 1; if (view.quer) q.fillRect(bx, by + a * bh, bw, 1); else q.fillRect(bx + a * bw, by, 1, bh); }
    // Kante zur Halle: der Tisch, an dem die Leute ihre Koffer auflegen
    kasten(q, verlauf(q, 0, h0 - 3, 0, h0 + 7, "#a9b6c2", "#5b6774", "#2a323c"), 0, h0 - 3, W, 9); kasten(q, "rgba(0,0,0,.35)", 0, h0 + 6, W, 5);
    if (!view.quer && Z.x > 12) for (const [x, w] of [[0, Z.x], [Z.x + Z.w, W - Z.x - Z.w]]) { kasten(q, verlauf(q, x, 0, x + w, 0, "#4a5563", "#323b47"), x, h0 + 9, w, H - h0); for (let y = h0 + 40; y < H; y += 120) kreis(q, "#1d232c", x + w / 2, y, 4); }
  }
  // Der Schirm: Weiss am Tag, Schwarz in der Nacht, mit feinen Zeilen und einem Massstab am Rand
  const RAND_X = 0.27;
  function schirmMalen(q, Z, s, m) {
    const F = STOFF[m], W = Z.w, H = Z.h; kasten(q, F.grund, 0, 0, W, H); const v = q.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72); v.addColorStop(0, m ? "rgba(40,80,140,.26)" : "rgba(255,255,255,.9)"); v.addColorStop(1, m ? "rgba(0,0,0,0)" : "rgba(150,176,196,.34)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
    q.fillStyle = m ? "rgba(120,190,255,.05)" : "rgba(40,80,120,.04)"; if (view.quer) for (let x = 0; x < W; x += 3) q.fillRect(x, 0, 1, H); else for (let y = 0; y < H; y += 3) q.fillRect(0, y, W, 1);
    let a = 7; const z = () => ((a = (a * 16807) % 2147483647) / 2147483647); for (let i = 0; i < W * H / 90; i += 1) { q.fillStyle = z() < 0.5 ? (m ? "rgba(140,200,255,.10)" : "rgba(30,60,100,.06)") : (m ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.5)"); q.fillRect(z() * W, z() * H, 1, 1); }
    // So viel zählt ein Griff an dieser Stelle
    q.fillStyle = q.strokeStyle = m ? "rgba(150,200,240,.62)" : "rgba(52,76,104,.6)"; q.lineWidth = 1; q.font = `700 ${Math.max(9, Math.round(s * 0.3))}px ${schriftArt()}`; q.textAlign = "center"; q.textBaseline = "middle";
    for (let w = 10; w >= 1; w -= 1) { const y = (10 - w) * 11 / 9 * s, yy = w === 10 ? 0.55 * s : y; q.beginPath(); if (view.quer) { q.moveTo(y + 0.61 * s, H); q.lineTo(y + 0.61 * s, H - 4); q.stroke(); q.fillText(String(w), yy, H - RAND_X * s - 1); } else { q.moveTo(0, y + 0.61 * s); q.lineTo(4, y + 0.61 * s); q.stroke(); q.fillText(String(w), RAND_X * s + 1, yy); } }
  }
  // Der Bogen mit dem Strahl, quer über dem Band; davor Koffer, dahinter ihr Inneres
  function bogenMalen(q, l, b) {
    kasten(q, "rgba(0,0,0,.28)", 0, b * 0.5, l, b * 1.15); kasten(q, verlauf(q, 0, 0, 0, b, "#77859a", "#48536a", "#2b3343", "#3a4456"), 0, 0, l, b, 2); kasten(q, "rgba(255,255,255,.4)", 2, 1, l - 4, 1); for (let x = 14; x < l; x += Math.max(60, l / 7)) kreis(q, "#1e2532", x, b * 0.42, 1.7);
    kasten(q, "#0c1220", 0, b * 0.72, l, b * 0.28); kasten(q, verlauf(q, 0, 0, l, 0, "#5fd8ff", "#eaffff", "#5fd8ff"), 3, b * 0.8, l - 6, Math.max(1.6, b * 0.12)); kasten(q, verlauf(q, 0, b, 0, b * 2, "rgba(90,215,255,.42)", "rgba(90,215,255,0)"), 0, b, l, b);
  }

  // ---------------------------------------------------------------------------
  // Die Halle: Fensterfront mit Vorfeld und Bergen. licht 0 Tag, 1 Abend, 2 Nacht
  // ---------------------------------------------------------------------------
  function halleMalen(q, W, H, m) {
    const sims = H - 6, hor = H - Math.max(15, (H - view.oben) * 0.3), him = [["#5fa7dc", "#a9d3ea", "#eef4ea"], ["#2f2a5c", "#b6536a", "#ffb765"], ["#040817", "#0d1838", "#26406e"]][m]; kasten(q, verlauf(q, 0, 0, 0, hor, ...him), 0, 0, W, hor);
    let a = 11; const z = () => ((a = (a * 16807) % 2147483647) / 2147483647);
    if (m === 2) for (let i = 0; i < W / 7; i += 1) kasten(q, `rgba(235,242,255,${0.25 + 0.6 * z()})`, z() * W, z() * hor * 0.8, 1.2, 1.2); if (m === 1) kreis(q, "#ffe2a0", W * 0.3, hor - 6, 13); if (m === 0) for (let i = 0; i < W / 150 + 2; i += 1) { const x = z() * W, y = hor * (0.3 + 0.35 * z()); for (let k = 0; k < 4; k += 1) kreis(q, "rgba(255,255,255,.55)", x + k * 15, y + (k % 2) * 3, 17, 5); }
    const berg = (y, h, n, f, schnee) => { const p = [[-10, y]]; for (let i = 0; i <= n; i += 1) p.push([W * i / n + (z() - 0.5) * W / n * 0.7, y - h * (0.35 + 0.65 * z()) * (i % 2 ? 1 : 0.55)]); p.push([W + 10, y]); q.fillStyle = f; q.beginPath(); p.forEach(([x, yy], i) => (i ? q.lineTo(x, yy) : q.moveTo(x, yy))); q.fill(); if (schnee) for (let i = 2; i < p.length - 2; i += 2) { const [x, yy] = p[i], t = h * 0.2; if (yy < p[i - 1][1] && yy < p[i + 1][1]) vieleck(q, schnee, x, yy, x + t * 0.9, yy + t, x + t * 0.25, yy + t * 0.7, x - t * 0.2, yy + t * 1.15, x - t * 0.8, yy + t * 0.9); } }, hv = Math.max(26, (H - view.oben) * 0.62), n = Math.max(7, Math.round(W / 62) | 1);
    berg(hor, hv, n, ["#7f9fb8", "#6a3f66", "#14213f"][m], ["#f4f8fb", "#f3a98f", "#31456d"][m]); berg(hor, hv * 0.42, n * 2 + 1, ["#4f7568", "#40304f", "#0b1429"][m]);
    // Vorfeld, Kontrollturm, Lichter
    kasten(q, verlauf(q, 0, hor, 0, sims, ...[["#98a4a8", "#7c898f"], ["#6b4f60", "#4a3c52"], ["#141c31", "#0e1526"]][m]), 0, hor, W, H - hor); const tx = W * (view.quer ? 0.77 : 0.8), th = hv * 0.95; kasten(q, ["#dfe4e2", "#8e6070", "#22304e"][m], tx - 4, hor - th, 8, th); vieleck(q, ["#c8d0d0", "#7c5265", "#1c2845"][m], tx - 12, hor - th - 9, tx + 12, hor - th - 9, tx + 8, hor - th + 3, tx - 8, hor - th + 3); kasten(q, ["#33526a", "#ffd58a", "#ffe09a"][m], tx - 10, hor - th - 7, 20, 5);
    if (m) for (let i = 0; i < W / 26; i += 1) kreis(q, ["", "#ffe9a8", i % 5 ? "#8fd0ff" : "#ffcf70"][m], 8 + i * 26, hor + 4 + (i % 2) * 4, 1.3);
    // Ein Flugzeug am Finger
    q.save(); const fk = Math.max(28, view.mensch * 0.85); q.translate(W * (view.quer ? 0.42 : 0.47), hor + 1); q.scale(fk, fk); if (m) q.globalAlpha = 0.95; fliegerMalen(q, m); q.restore();
    // Rahmen der Fensterfront, Boden
    const feld2 = Math.max(74, (H - view.oben) * 1.5), rah = ["#5b6b78", "#4b3c50", "#1a2236"][m]; for (let x = feld2 * 0.4; x < W; x += feld2) { kasten(q, rah, x - 2.5, 0, 5, H); kasten(q, "rgba(255,255,255,.2)", x - 2.5, 0, 1.2, H); } kasten(q, rah, 0, sims - 3, W, 9); kasten(q, "rgba(255,255,255,.25)", 0, sims - 3, W, 1); kasten(q, verlauf(q, 0, 0, 0, view.oben + 8, ["rgba(20,40,60,.62)", "rgba(24,14,40,.66)", "rgba(2,5,14,.7)"][m], "rgba(10,16,30,0)"), 0, 0, W, view.oben + 8);
    // Nachts brennt drinnen Licht: Die Leute stehen hell vor dem dunklen Vorfeld
    if (m) kasten(q, verlauf(q, 0, sims - view.mensch * 1.5, 0, sims, m === 2 ? "rgba(112,146,214,0)" : "rgba(255,206,160,0)", ["", "rgba(255,206,160,.16)", "rgba(112,146,214,.4)"][m]), 0, sims - view.mensch * 1.5, W, view.mensch * 1.5);
    for (let x = -H * 0.4; x < W; x += feld2 * 2) vieleck(q, ["rgba(255,255,255,.1)", "rgba(255,210,170,.08)", "rgba(150,190,255,.05)"][m], x + H * 0.5, 0, x + H * 0.5 + 26, 0, x + 26, H, x, H);
  }
  // Ein Flugzeug von der Seite, Nase links, Länge etwa 3, Räder bei 0
  function fliegerMalen(q, m = 0) {
    const weiss = ["#f5f7f8", "#e7b9a8", "#7f92b5"][m], schatten = ["#b9c4cc", "#9c6a78", "#45587e"][m]; q.fillStyle = verlauf(q, 0, -0.5, 0, -0.08, weiss, weiss, schatten); q.beginPath(); q.moveTo(-1.4, -0.24); q.quadraticCurveTo(-1.36, -0.42, -1.05, -0.45); q.lineTo(0.85, -0.45); q.quadraticCurveTo(1.2, -0.42, 1.46, -0.36); q.quadraticCurveTo(1.1, -0.14, 0.6, -0.1); q.lineTo(-1.1, -0.1); q.quadraticCurveTo(-1.36, -0.12, -1.4, -0.24); q.fill(); vieleck(q, ["#c33b32", "#b03a48", "#8a3044"][m], 0.95, -0.44, 1.28, -0.98, 1.48, -0.98, 1.36, -0.38); vieleck(q, schatten, 1.1, -0.36, 1.5, -0.44, 1.62, -0.44, 1.34, -0.3);
    for (let i = 0; i < 15; i += 1) kasten(q, m ? "#ffe2a0" : "#35506a", -1 + i * 0.125, -0.36, 0.05, 0.07, 0.02); kasten(q, m ? "#ffe2a0" : "#35506a", -1.3, -0.37, 0.13, 0.06, 0.02); vieleck(q, schatten, -0.25, -0.2, 0.2, -0.2, 0.75, 0.02, 0.58, 0.03); kasten(q, schatten, -0.14, -0.13, 0.3, 0.12, 0.06); for (const x of [-1, 0.14]) { kasten(q, "#2a3038", x - 0.01, -0.1, 0.03, 0.08); kreis(q, "#171b21", x, 0, 0.045); }
  }

  // ---------------------------------------------------------------------------
  // Tageszeit und Gerät: Nachts schaltet es auf Schwarz um, Koffer für Koffer
  // ---------------------------------------------------------------------------
  const nachtKoffer = (k) => { const t = (k.t / HZ) % 124; return t >= 60 && t < 118 ? 1 : 0; };
  // [Tag, Abend, Nacht], zusammen 1
  function licht(t) { const u = t % 124, p = [[0, 0], [30, 0], [46, 1], [54, 1], [70, 2], [110, 2], [124, 3]]; let x = 0; for (let i = 1; i < p.length; i += 1) if (u <= p[i][0]) { x = lerp(p[i - 1][1], p[i][1], weich((u - p[i - 1][0]) / (p[i][0] - p[i - 1][0]))); break; } return x; }

  // ---------------------------------------------------------------------------
  // Ein Koffer
  // ---------------------------------------------------------------------------
  // Auf eine Leinwand, die schon so steht wie das Band im Bild
  function kofferLeinwand(A, px, f) { const b = A.b + 0.6, l = A.l + 1, c = leinwand((view.quer ? l : b) * px, (view.quer ? b : l) * px), q = c.getContext("2d"); q.translate(c.width / 2, c.height / 2); if (view.quer) q.rotate(VIERTEL); q.scale(px, px); f(q); return { c, w: c.width / px, h: c.height / px }; }
  function aussen(k) { const s = `${k.art}${k.farbe}`; let b = AUSSEN.get(s); if (!b) { if (AUSSEN.size > 7) AUSSEN.delete(AUSSEN.keys().next().value); b = kofferLeinwand(kern.ARTEN[k.art], view.px, (q) => kofferAussen(q, k.art, KOFFERFARBE[k.farbe % 7])); AUSSEN.set(s, b); } return b; }
  // Was das Gerät zeigt: Hülle und alles, was darin liegt und nicht lebt. Das Bild entsteht Stück um Stück,
  // solange der Koffer noch geschlossen anrollt; wird etwas herausgeholt, wird nur diese Stelle neu gemalt.
  const aufBlatt = (b) => { const { q, c } = b; q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.translate(c.width / 2, c.height / 2); if (view.quer) q.rotate(VIERTEL); q.scale(view.px, view.px); };
  function blattDing(b, d) { const q = b.q, B = dingBild(d.was, b.m, view.px); q.save(); q.globalCompositeOperation = STOFF[b.m].mal; q.translate(d.x, d.y); q.rotate(d.w); q.scale(d.sp, 1); q.drawImage(B.c, -B.w / 2, -B.h / 2, B.w, B.h); q.restore(); }
  const schief = (d) => ((d.i * 37) % 10 - 5) * 0.06;
  function blattStempel(b, d) { const q = b.q, r = 1.25 * 0.86; q.save(); q.translate(d.x, d.y); q.rotate((view.quer ? -VIERTEL : 0) + schief(d)); q.globalAlpha = 0.94; q.drawImage(stempel()[0], -r, -r, 2 * r, 2 * r); q.restore(); }
  // Wie weit ein Ding auf dem Blatt reicht, in Bildpunkten
  function blattRand(b, d, r = 0) { const B = r ? { w: 0, h: 0 } : dingBild(d.was, b.m, view.px), co = Math.abs(Math.cos(d.w)), si = Math.abs(Math.sin(d.w)), u = r || (co * B.w + si * B.h) / 2, v = r || (si * B.w + co * B.h) / 2, px = view.px, [x, y, hx, hy] = view.quer ? [d.y, -d.x, v, u] : [d.x, d.y, u, v], x0 = Math.max(0, Math.floor(b.c.width / 2 + (x - hx) * px) - 1), y0 = Math.max(0, Math.floor(b.c.height / 2 + (y - hy) * px) - 1); return [x0, y0, Math.min(b.c.width, Math.ceil(b.c.width / 2 + (x + hx) * px) + 1) - x0, Math.min(b.c.height, Math.ceil(b.c.height / 2 + (y + hy) * px) + 1) - y0]; }
  function innen(k, stueck = 99) {
    let b = KOFFERBILD.get(k); const A = kern.ARTEN[k.art];
    if (!b) {
      const m = nachtKoffer(k), roh = `${k.art}${m}`; let h = ROHLING.get(roh); if (!h) { if (ROHLING.size > 6) ROHLING.delete(ROHLING.keys().next().value); h = kofferLeinwand(A, view.px, (q) => kofferHuelle(q, k.art, m)); ROHLING.set(roh, h); }
      const c = leinwand(h.c.width, h.c.height), q = c.getContext("2d"); q.drawImage(h.c, 0, 0); b = { c, q, w: h.w, h: h.h, m, roh: h.c, n: 0, da: 0, rot: 0 }; aufBlatt(b); KOFFERBILD.set(k, b); stueck -= 1;
    }
    for (; b.n < k.dinge.length && stueck > 0; b.n += 1) { const d = k.dinge[b.n]; if (d.raus || d.v === 2) continue; blattDing(b, d); b.da |= 1 << d.i; stueck -= 1; }
    for (const d of k.dinge) if (d.raus && b.da & (1 << d.i)) {
      b.da &= ~(1 << d.i); const q = b.q, [x, y, w, h] = blattRand(b, d), nah = (e, r) => { const [u, v, o, p] = blattRand(b, e, r); return u < x + w && u + o > x && v < y + h && v + p > y; }; q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.clearRect(x, y, w, h); q.drawImage(b.roh, x, y, w, h, x, y, w, h); aufBlatt(b); for (const e of k.dinge) if (b.da & (1 << e.i) && nah(e)) blattDing(b, e); for (const e of k.dinge) if (b.rot & (1 << e.i) && nah(e, 1.1)) blattStempel(b, e); q.restore();
    }
    return b;
  }
  // Ein trockener Stempel gehört zum Bild des Koffers (ausser er ragt darüber hinaus oder es lebt noch etwas darunter)
  function trocken(S, k, b, d, f) { const bit = 1 << d.i; if (b.rot & bit) return true; if ((S.tick - d.raus + f) / HZ < 0.12 || Math.abs(d.x) + 1.03 > k.b / 2 + 0.28 || Math.abs(d.y) + 1.03 > k.l / 2 + 0.48 || k.dinge.some((e) => e.v === 2 && !e.raus)) return false; blattStempel(b, d); b.rot |= bit; return true; }
  function trockenGruen(S, k, b, f) { if (b.gruen) return true; if ((S.tick - k.schub + f) / HZ < 0.12 || k.dinge.some((d) => d.falsch)) return false; const q = b.q, r = 1.25 * 1.35; q.save(); q.rotate((view.quer ? -VIERTEL : 0) - 0.22); q.globalAlpha = 0.94; q.drawImage(stempel()[1], -r, -r, 2 * r, 2 * r); q.restore(); return (b.gruen = true); }
  // Je Bild ein Stück vom nächsten Koffer, der noch nicht im Gerät ist – auch was herausfliegen wird
  function vorbereiten(S) { for (const k of S.koffer) { const b = KOFFERBILD.get(k); if (!b || b.n < k.dinge.length) { innen(k, 1); return; } for (const d of k.dinge) if (d.v && !d.raus && !AUFKLEBER.has(`${d.was}${view.px}`)) { aufkleber(d.was, view.px); return; } } }
  // Genau auf die Bildpunkte gelegt: ohne Umrechnen, also rasch und scharf
  let ruckX = 0, ruckY = 0; const inPunkten = () => { g.setTransform(1, 0, 0, 1, ruckX, ruckY); g.imageSmoothingEnabled = false; }, inMass = () => { g.setTransform(view.dpr, 0, 0, view.dpr, ruckX, ruckY); g.imageSmoothingEnabled = true; };
  function genau(c, x, y) { inPunkten(); g.drawImage(c, Math.round(x * view.dpr), Math.round(y * view.dpr)); inMass(); }
  function bildAuf(c, x, y, w, h) { if (view.eins) genau(c, x, y); else g.drawImage(c, x, y, w, h); }
  const kY = (k, f) => lerp(k.py, k.y, f);
  function legeKoffer(b, k, y, sx = 1, sy = 1) { const [x0, y0] = zuBild(k.x, y - k.l / 2), w = b.w * view.s, h = b.h * view.s; if (sx === 1 && sy === 1) bildAuf(b.c, x0 - w / 2, y0 - h / 2, w, h); else { g.save(); g.translate(x0, y0); g.scale(sx, sy); g.drawImage(b.c, -w / 2, -h / 2, w, h); g.restore(); } }
  // Wo ein Tier zu sehen ist. Quer stehen die kleinen trotzdem auf den Füssen.
  const steht = (d) => view.quer && kern.DINGE[d.was].l < 50;
  function tierOrt(S, k, d, y, f) { const gang = kern.DINGE[d.was].lauf ? kern.DINGE[d.was].lauf / 10 * Math.sin((S.tick - 1 + f) * 0.021 + d.ph) : 0, mitte = y - k.l / 2; return steht(d) ? [k.x + d.x, mitte + d.y * 0.35 + gang * 0.5, -VIERTEL] : [k.x + d.x + gang, mitte + d.y, 0]; }
  const blickTier = (S, d) => (Math.cos(S.tick * 0.021 + d.ph) > 0 ? -1 : 1) * (kern.DINGE[d.was].lauf ? 1 : -1);
  function maleTier(S, k, d, y, f) { const [x, yy, w] = tierOrt(S, k, d, y, f), F = STOFF[nachtKoffer(k)]; g.save(); aufBand(g, x, yy, w); g.scale(d.was.startsWith("mann") ? 1 : d.was === "krokodil" || d.was === "schlange" ? d.sp : blickTier(S, d), 1); TIERBILD[d.was](g, F, state.zeit + d.ph); g.restore(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }

  // Der Stempel: rot durchgestrichen für «darf nicht mit», grün abgehakt für «sauber»
  function stempel() {
    if (STEMPEL) return STEMPEL; const r = 1.25 * view.px; STEMPEL = [0, 1].map((art) => { const c = leinwand(2 * r, 2 * r), q = c.getContext("2d"); q.translate(r, r); q.scale(r, r); q.strokeStyle = art ? "#178a4a" : "#d3202c"; q.lineCap = "round"; q.lineJoin = "round"; q.lineWidth = 0.17; q.beginPath(); q.arc(0, 0, 0.8, 0, TAU); q.stroke(); q.lineWidth = 0.05; q.beginPath(); q.arc(0, 0, 0.95, 0, TAU); q.stroke(); q.lineWidth = art ? 0.2 : 0.17; q.beginPath(); if (art) { q.moveTo(-0.4, 0.02); q.lineTo(-0.1, 0.36); q.lineTo(0.46, -0.36); } else { q.moveTo(-0.56, -0.56); q.lineTo(0.56, 0.56); } q.stroke(); q.globalCompositeOperation = "destination-out"; let a = 5 + art; const z = () => ((a = (a * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 170; i += 1) { q.globalAlpha = 0.25 + 0.55 * z(); q.beginPath(); q.arc(z() * 2 - 1, z() * 2 - 1, 0.008 + 0.022 * z(), 0, TAU); q.fill(); } return c; }); return STEMPEL;
  }
  function druck(art, x, y, alter, w, k = 1, a = 1) { const c = stempel()[art], z = alter < 0.09 ? 1.9 - alter * 10 : 1, r = 1.25 * view.s * z * k, [bx, by] = zuBild(x, y); g.save(); g.translate(bx, by); g.rotate(w); g.globalAlpha = a * Math.min(0.94, 0.3 + alter * 9); g.drawImage(c, -r, -r, 2 * r, 2 * r); g.restore(); g.globalAlpha = 1; }

  function maleKoffer(S, k, f, o = {}) {
    const y = o.y ?? kY(k, f), m = nachtKoffer(k), F = STOFF[m]; const blass = o.a ?? 1; if (y < -0.1 || y - k.l > K.LANG + 0.2 || blass <= 0) return; g.globalAlpha = blass; const bild = innen(k), fest = new Set(); for (const d of k.dinge) if (d.raus && trocken(S, k, bild, d, f)) fest.add(d); legeKoffer(bild, k, y); g.globalAlpha = 1;
    for (const d of k.dinge) if (d.v === 2 && !d.raus && !o.ohne) maleTier(S, k, d, y, f);
    // Ein Fehlgriff: Das Harmlose zittert empört
    for (const d of k.dinge) if (d.falsch && !d.raus) { const a = (S.tick - d.falsch + f) / HZ; if (a < 0.9) { const B = dingBild(d.was, m, view.px); g.save(); aufBand(g, k.x + d.x, y - k.l / 2 + d.y, d.w + Math.sin(a * 42) * 0.12 * (1 - a), 1 + 0.16 * (1 - a)); g.scale(d.sp, 1); g.globalCompositeOperation = F.mal; g.drawImage(B.c, -B.w / 2, -B.h / 2, B.w, B.h); g.restore(); } }
    for (const d of k.dinge) if (d.raus && !fest.has(d)) druck(0, k.x + d.x, y - k.l / 2 + d.y, (S.tick - d.raus + f) / HZ, schief(d), 0.86, blass * (o.ohne ? blass : 1));
    // Die Bleidecke
    if (k.decke) { const a = k.decke.weg ? (S.tick - k.decke.weg + f) / HZ : 0; if (a < 0.55) { const D = k.decke, s = weich(a / 0.55), r = D.x < 0 ? -1 : 1; g.save(); aufBand(g, k.x + D.x + r * s * 3.4, y - k.l / 2, r * s * 0.5); g.globalAlpha = (1 - s * s) * blass; maleDecke(g, D.b, k.l + 0.5, m); g.restore(); g.globalAlpha = 1; } }
    if (k.schub && o.y === undefined) { const sauber = kern.offen(k) === 0; if (sauber && !trockenGruen(S, k, bild, f)) druck(1, k.x, y - k.l / 2, (S.tick - k.schub + f) / HZ, -0.22, 1.35); }
    // Aufgesprungen: Der Deckel klappt weg und nach einer Weile wieder zu
    if (k.offen) { const a = (S.tick - k.offen + f) / HZ, auf = a < 0.16 ? a / 0.16 : a < 1.05 ? 1 : clamp(1 - (a - 1.05) / 0.2, 0, 1); if (a < 1.3 && auf > 0.02) { const b = aussen(k), z = Math.cos(auf * 2.02), q = [k.x, y - k.l + k.l / 2 * z]; const [bx, by] = zuBild(q[0], q[1]); g.save(); g.translate(bx, by); g.scale(view.quer ? Math.abs(z) + 0.03 : 1, view.quer ? 1 : Math.abs(z) + 0.03); const w = b.w * view.s, h = b.h * view.s; g.drawImage(b.c, -w / 2, -h / 2, w, h); if (z < 0) { g.globalAlpha = 0.45; g.fillStyle = "#1a1420"; g.fillRect(-w / 2 + 0.3 * view.s, -h / 2 + 0.4 * view.s, w - 0.6 * view.s, h - 0.8 * view.s); } g.restore(); } }
  }
  function maleDecke(q, b, l, m) { const v = q.createLinearGradient(-b / 2, 0, b / 2, 0); if (m) { v.addColorStop(0, "#c6d6ea"); v.addColorStop(0.5, "#f2f8ff"); v.addColorStop(1, "#b9cbe2"); } else { v.addColorStop(0, "#0b1124"); v.addColorStop(0.5, "#1b2442"); v.addColorStop(1, "#080d1c"); } q.fillStyle = v; rund(q, -b / 2, -l / 2, b, l, 0.22); q.fill(); q.strokeStyle = m ? "rgba(70,100,140,.5)" : "rgba(130,160,220,.34)"; q.lineWidth = 0.06; q.setLineDash([0.2, 0.14]); rund(q, -b / 2 + 0.2, -l / 2 + 0.2, b - 0.4, l - 0.4, 0.14); q.stroke(); q.setLineDash([]); q.beginPath(); for (const x of [-0.24, 0.16]) { q.moveTo(x * b, -l / 2 + 0.3); q.quadraticCurveTo(x * b + 0.3, 0, x * b - 0.1, l / 2 - 0.3); } q.stroke(); }

  // ---------------------------------------------------------------------------
  // Was fliegt: Beschlagnahmtes in die Kiste, Wäsche in die Gegend
  // ---------------------------------------------------------------------------
  let beute = [], FLUG = [], LUMPEN = [], KISTENTIERE = [], kisteStoss = 0, hoehen = [], stapelNr = 0;
  // Ein Ausschnitt aus dem Röntgenbild, mit hellem Rand: lesbar auf jedem Grund
  function aufkleber(n, px) { const s = `${n}${px}`; let b = AUFKLEBER.get(s); if (b) return b; const B = (() => { const D = kern.DINGE[n], w = D.l / 10 + 1, h = D.b / 10 + 1.2, c = leinwand(w * px, h * px), q = c.getContext("2d"); q.translate(c.width / 2, c.height / 2); q.scale(px, px); if (D.v === 2) TIERBILD[n](q, STOFF[0], 0.4); else maleDing(q, n, 0); return c; })(), c = leinwand(B.width, B.height), q = c.getContext("2d"), r = Math.max(1.2, 0.13 * px); for (let i = 0; i < 12; i += 1) q.drawImage(B, Math.cos(i * TAU / 12) * r, Math.sin(i * TAU / 12) * r); for (let i = 0; i < 2; i += 1) q.drawImage(c, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = "#f3f7fb"; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = "multiply"; q.drawImage(B, 0, 0); b = { c, w: c.width / px, h: c.height / px }; AUFKLEBER.set(s, b); return b; }
  const kistePx = () => Math.min(view.s * 0.46, view.kiste.h * (view.quer ? 0.13 : 0.36));
  function kisteNeu() { const Z = view.kiste, d = view.dpr; hoehen = new Array(9).fill(0); haufen = { c: leinwand(Z.w * d, (Z.h + 24) * d), n: 0 }; }
  function inKiste(n, still) {
    const Z = view.kiste, d = view.dpr, q = haufen.c.getContext("2d"), k = kistePx(), B = aufkleber(n, Math.round(k * d)); stapelNr += 1; let best = 0; const s0 = (stapelNr * 5) % 9; for (let i = 0; i < 3; i += 1) { const j = (s0 + i * 3) % 9; if (hoehen[j] < hoehen[best] || i === 0) best = j; } const dick = Math.max(3, k * 0.42);
    if (hoehen[best] + dick > Z.h * (view.quer ? 0.8 : 0.72)) { const r = Math.round(dick * d); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "copy"; q.drawImage(haufen.c, 0, r); q.globalCompositeOperation = "source-over"; for (let i = 0; i < 9; i += 1) hoehen[i] = Math.max(0, hoehen[i] - dick); }
    const halb = B.w * k * 0.42, x = clamp((best + 0.5) / 9 * Z.w, halb, Z.w - halb), y = Z.h + 24 - 7 - hoehen[best] - k * 0.5; q.setTransform(d, 0, 0, d, 0, 0); q.globalCompositeOperation = "source-atop"; q.fillStyle = "rgba(10,16,30,.1)"; q.fillRect(0, 0, Z.w, Z.h + 24); q.globalCompositeOperation = "source-over"; q.translate(x, y); q.rotate((((stapelNr * 47) % 11) - 5) * 0.11); q.drawImage(B.c, -B.w * k / 2, -B.h * k / 2, B.w * k, B.h * k); beute.push(n); if (beute.length > 34) beute.shift(); for (let i = -1; i <= 1; i += 1) if (hoehen[best + i] !== undefined) hoehen[best + i] += i ? dick * 0.6 : dick; haufen.n += 1; if (!still) kisteStoss = 1;
  }
  function inKisteOderLos(e) { if (kern.DINGE[e.n].v === 2) { if (e.n !== "mannUnten") { KISTENTIERE.push({ n: e.n, x: 0.2 + 0.6 * ((stapelNr * 0.37) % 1), r: 1, ph: stapelNr }); stapelNr += 1; if (KISTENTIERE.length > 3) KISTENTIERE.shift(); } kisteStoss = 1; } else inKiste(e.n); }
  let kistenNr = 0;
  // Rückwand samt Haufen ist ein Bild, die vordere Wand ein zweites; neu gemalt nur, wenn etwas dazukam
  function kistenBild() {
    const Z = view.kiste, d = view.dpr, r = 7, o = 26; if (!kisteBild) { const c = leinwand((Z.w + 4) * d, (Z.h + o + 8) * d), v = leinwand(c.width, c.height), q = v.getContext("2d"); q.scale(d, d); q.translate(2, o); kasten(q, "rgba(150,185,215,.13)", 0, Z.h * 0.42, Z.w, Z.h * 0.58, r); q.strokeStyle = "rgba(190,215,235,.55)"; q.lineWidth = 2; rund(q, 1, 1, Z.w - 2, Z.h - 2, r); q.stroke(); kasten(q, "rgba(215,232,245,.5)", 8, 3, Z.w - 16, 1.4); kisteBild = { c, v, o, von: null, n: -1 }; }
    const B = kisteBild; if (B.von !== haufen || B.n !== haufen.n) { B.von = haufen; B.n = haufen.n; const q = B.c.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, B.c.width, B.c.height); q.setTransform(d, 0, 0, d, 2 * d, o * d); kasten(q, "rgba(0,0,0,.4)", -1, 5, Z.w + 2, Z.h, r); kasten(q, "rgba(34,46,62,.94)", 0, 0, Z.w, Z.h, r); kasten(q, "rgba(120,150,180,.16)", 4, 4, Z.w - 8, Z.h - 8, r - 2); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(haufen.c, Math.round(2 * d), Math.round((o - 24) * d)); } return B;
  }
  function maleKiste(t) {
    const Z = view.kiste, y0 = Z.y + Math.sin(kisteStoss * 9) * kisteStoss * 3, B = kistenBild(); genau(B.c, Z.x - 2, y0 - B.o);
    // Die Tiere in der Kiste: gehen in jedem Bild weiter, neu gezeichnet wird reihum eines
    if (KISTENTIERE.length) {
      g.save(); g.beginPath(); g.rect(ganz(Z.x), ganz(y0 - 24), ganz(Z.w), ganz(Z.h + 24)); g.clip(); const hm = hoehen.reduce((a, b) => a + b, 0) / 9, d = view.dpr; kistenNr = (kistenNr + 1) % KISTENTIERE.length;
      KISTENTIERE.forEach((T, i) => {
        const D = kern.DINGE[T.n], oben = T.n === "mannOben", k = kistePx() * (D.l > 50 ? 0.9 : 1.15), x = Z.x + Z.w * 0.5 + (T.x - 0.5) * (Z.w - D.l / 10 * k), yy = y0 + Z.h - 6 - Math.min(hm * 0.7, Z.h * 0.45) - D.b / 20 * k, neu = !T.c || T.px !== k * d; if (neu) { T.px = k * d; T.c = leinwand((D.l / 10 + 1.6) * T.px, (D.b / 10 + 2.2) * T.px); }
        if (neu || i === kistenNr) { const q = T.c.getContext("2d"), m = T.px * (oben ? 0.72 : 1); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, T.c.width, T.c.height); q.translate(T.c.width / 2, T.c.height / 2); q.scale(oben ? m : m * T.r, m); TIERBILD[T.n](q, STOFF[1], t + T.ph); }
        genau(T.c, x - T.c.width / d / 2, yy - T.c.height / d / 2);
      }); g.restore();
    }
    genau(B.v, Z.x - 2, y0 - B.o);
  }
  function maleFlug() {
    for (const e of FLUG) { const B = aufkleber(e.n, view.px), u = clamp((e.t - 0.085) / e.d, 0, 1), v = u * u * (1.6 - 0.6 * u), x = lerp(e.x0, e.x1, v), y = lerp(e.y0, e.y1, v) - Math.sin(u * Math.PI) * e.h, k = view.s * (u > 0 ? lerp(1.3, e.k, v) : 1.05 + e.t * 3); g.save(); g.translate(x, y); g.rotate(e.w + e.dreh * v); g.scale(e.sp, 1); g.drawImage(B.c, -B.w * k / 2, -B.h * k / 2, B.w * k, B.h * k); g.restore(); }
    for (const e of LUMPEN) { const a = Math.min(1, (1.5 - e.t) * 3.4); if (a <= 0) continue; g.save(); g.globalAlpha = a; g.translate(e.x, e.y); g.rotate(e.w); const k = view.s * 0.1 * e.k * Math.min(1, 0.35 + e.t * 7); g.scale(k, k * (0.72 + 0.28 * Math.cos(e.t * 9 + e.w))); WAESCHE[e.art](g); g.restore(); } g.globalAlpha = 1;
  }
  function flugTakt(dt) {
    for (let i = FLUG.length - 1; i >= 0; i -= 1) { const e = FLUG[i]; e.t += dt; if (e.t > e.d + 0.085) { FLUG.splice(i, 1); inKisteOderLos(e); if (!state.demo) landeTon(e.n); } }
    for (let i = LUMPEN.length - 1; i >= 0; i -= 1) { const e = LUMPEN[i]; e.t += dt; const b = Math.max(0, 1 - 2.6 * dt); e.vx *= b; e.vy = e.vy * b + view.s * 7 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.w += e.wd * dt; e.wd *= 1 - 0.8 * dt; if (e.t > 1.5) LUMPEN.splice(i, 1); }
    kisteStoss = Math.max(0, kisteStoss - dt * 3.2); for (const T of KISTENTIERE) { const v = (T.n === "mannOben" ? 0 : 0.11) * dt; T.x += v * (T.r > 0 ? -1 : 1); if (T.x < 0.03) T.r = -1; if (T.x > 0.97) T.r = 1; }
  }

  // ---------------------------------------------------------------------------
  // Die Schlange in der Halle
  // ---------------------------------------------------------------------------
  let STEHEN = new Map(), GEHEN = [], tuerAuf = 0, aufregung = 0;
  const abstand = () => Math.min((view.cssW - view.mensch * (view.quer ? 1.4 : 0.95)) / (K.TUER + 0.1), view.mensch * 0.82), platzX = (i) => view.mensch * 0.34 + i * abstand(), tuerX = () => platzX(K.TUER - 0.35);
  // Nie zweimal dieselbe Gestalt hintereinander
  function menschBild(p, pose) { const typ = (p.nr * 3) % 8, v = (p.nr >> 3) % 3, s = `${p.art}${p.art === "leute" ? `${typ}.${v}` : ""}/${pose}`; let b = MENSCHEN.get(s); if (b) return b; const px = view.mensch * view.dpr, c = leinwand(0.86 * px, 1.24 * px), q = c.getContext("2d"); q.scale(px, px); q.translate(0.4, 1.2); mensch(q, p.art, typ, pose, v); b = c; MENSCHEN.set(s, b); return b; }
  function leuteTakt(S, dt) {
    const da = new Set(), v = view.mensch * 2.3 * dt; aufregung = Math.max(0, aufregung - dt);
    // Hält sie nichts mehr, rennen alle los, einer nach dem anderen
    const rennt = (i) => state.endet && state.grund === "schlange" && S === state.S && state.zeit - state.endet > i * 0.13;
    S.leute.forEach((p, i) => { if (rennt(i)) return; da.add(p.nr); let q = STEHEN.get(p.nr); const ziel = platzX(i); if (!q) { q = { p, x: state.zeit < 0.05 ? ziel : Math.max(ziel, tuerX() + view.mensch * (0.5 + 0.4 * (STEHEN.size % 3))), geht: 0 }; STEHEN.set(p.nr, q); } const d = ziel - q.x; if (Math.abs(d) > 0.5) { q.x += Math.sign(d) * Math.min(Math.abs(d), v * (Math.abs(d) > view.mensch * 2 ? 1.7 : 1)); q.geht += dt * 8; } else { q.x = ziel; q.geht = 0; } });
    for (const [nr, q] of STEHEN) if (!da.has(nr)) { STEHEN.delete(nr); q.geht = Math.max(q.geht, 0.1); GEHEN.push(q); } for (let i = GEHEN.length - 1; i >= 0; i -= 1) { const q = GEHEN[i]; q.x -= v * 1.2; q.geht += dt * 9; if (q.x < -view.mensch) GEHEN.splice(i, 1); }
    let nah = S.tuer > 0; const tx = tuerX(); for (const q of STEHEN.values()) if (Math.abs(q.x - tx) < view.mensch * 0.75) nah = true; tuerAuf += clamp((nah ? 1 : 0) - tuerAuf, -dt * 2.4, dt * 4);
  }
  function maleLeute(S) {
    const h = view.mensch, fuss = view.halle - 4, tx = tuerX(), tb = h * 0.62, th = h * 1.12, lx = licht(S.tick / HZ);
    // Die Schiebetür: Je länger jemand darin steht, desto öfter will sie zu
    { const klemmt = S.tuer > 0 ? 0.16 * Math.max(0, Math.sin(S.tick * 0.16)) : 0, o = weich(tuerAuf) - klemmt; kasten(g, "rgba(12,18,32,.5)", tx - tb / 2 - 3, fuss - th - 4, tb + 6, th + 4, 2); kasten(g, verlauf(g, 0, fuss - th, 0, fuss, lx > 0.5 && lx < 2.6 ? "#20345c" : "#d9ecf4", lx > 0.5 && lx < 2.6 ? "#3d5378" : "#f4f8f2"), tx - tb / 2, fuss - th, tb, th); for (const r of [-1, 1]) { const bx = tx + (r < 0 ? -tb / 2 - o * tb * 0.4 : o * tb * 0.4); kasten(g, "rgba(140,190,215,.5)", bx, fuss - th, tb / 2, th); g.strokeStyle = "#8996a3"; g.lineWidth = 2; g.strokeRect(bx + 1, fuss - th, tb / 2 - 2, th); } kasten(g, "#5e6b78", tx - tb / 2 - 4, fuss - th - 7, tb + 8, 6, 2); }
    const alle = [...GEHEN, ...[...STEHEN.values()].reverse()]; for (const q of alle) { const i = S.leute.indexOf(q.p), unruhe = S.leute.length >= K.TUER - 2, hoch = (aufregung > 0 && i >= 0 && i < 5) || (S.tuer > 0 && Math.sin(state.zeit * 7 + q.p.nr * 2) > 0.5), pose = hoch ? 3 : q.geht ? (Math.sin(q.geht) > 0 ? 1 : 2) : 0, c = menschBild(q.p, pose), w = c.width / view.dpr, hh = c.height / view.dpr, wipp = q.geht ? Math.abs(Math.sin(q.geht)) * h * 0.02 : unruhe ? Math.abs(Math.sin(state.zeit * 6 + q.p.nr)) * h * 0.035 : 0; genau(c, q.x - w * 0.465, fuss - hh * 0.968 - wipp + (q.p.nr % 2) * 2); }
  }
  // Draussen rollt und startet immer wieder ein Flugzeug
  function maleFlieger(t) { const T = 13, u = (t % T) / T, W = view.cssW + flieger.w * 2, x = view.cssW + flieger.w * 0.5 - u * W, hor = view.halle - Math.max(15, (view.halle - view.oben) * 0.3), start = Math.floor(t / T) % 2, y = start ? hor - Math.max(0, u - 0.35) * view.halle * 1.1 : hor + 2; g.save(); g.translate(x, y); if (start && u > 0.35) g.rotate(Math.min(0.24, (u - 0.35) * 1.4)); g.globalAlpha = 0.85; if (start && u > 0.35) g.drawImage(flieger.c, -flieger.w / 2, -flieger.h * 0.52, flieger.w, flieger.h); g.restore(); if (!(start && u > 0.35)) { g.globalAlpha = 0.85; genau(flieger.c, x - flieger.w / 2, y - flieger.h * 0.52); } g.globalAlpha = 1; }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  // Eine Zahl fährt mit ihrem Koffer davon: So verdeckt sie nie, was als Nächstes kommt
  function zahl(text, x, y, farbe = "#fff", gr = 0.7, k = null) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, t: 0, k, dy: k ? y - k.y : 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.8) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  // Ruht ihre Grösse, ist eine Zahl ein fertiges Bild
  const ZAHLBILD = new Map();
  function schreibe(q, text, farbe, gr, px, x, y) { q.textAlign = "center"; q.textBaseline = "middle"; q.lineJoin = "round"; q.font = `800 ${px}px ${schriftArt()}`; q.lineWidth = Math.max(2, gr * view.s * 0.16); q.strokeStyle = "rgba(20,14,24,.65)"; q.strokeText(text, x, y); q.fillStyle = farbe; q.fillText(text, x, y); }
  function zahlBild(t, px) { const s = `${t.text}|${t.farbe}|${px}`; let c = ZAHLBILD.get(s); if (!c) { if (ZAHLBILD.size > 30) ZAHLBILD.delete(ZAHLBILD.keys().next().value); const d = view.dpr; c = leinwand((t.text.length * 0.68 + 0.6) * px * d, 1.5 * px * d); const q = c.getContext("2d"); q.scale(d, d); schreibe(q, t.text, t.farbe, t.gr, px, c.width / d / 2, c.height / d / 2); ZAHLBILD.set(s, c); } return c; }
  function maleZahlen(f) {
    for (const q of ZAHLEN) { const [bx, by] = zuBild(q.x, q.k ? Math.min(K.LANG - 0.8, kY(q.k, f) + q.dy) : q.y), x = clamp(bx, view.s, view.cssW - view.s), y = Math.max(view.halle + view.s * 0.6, by - (view.quer || !q.k ? weich(q.t * 1.6) * view.s * 0.7 : 0)), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1, px = Math.round(q.gr * view.s * k); g.globalAlpha = clamp((0.8 - q.t) * 4, 0, 1); if (k === 1) { const c = zahlBild(q, px); genau(c, x - c.width / view.dpr / 2, y - c.height / view.dpr / 2); } else schreibe(g, q.text, q.farbe, q.gr, px, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  let bandWeg = 0;
  // Hochkant: Was ohnehin ein Koffer verdeckt, wird darunter nicht gemalt (quer blieben nur schmale, hohe Streifen –
  // die kosten mehr als die ganze Fläche). DECKT: wie weit er von seiner Mitte aus sicher
  // dicht ist (nach hinten, nach vorn, seitlich); decken: dasselbe als Felder in Bildpunkten, der Länge nach (a) und quer (c).
  const DECKT = (k) => (k.art === "rucksack" ? [k.l * 0.27, k.l / 2 - 0.3, k.b * 0.41] : k.art === "tasche" ? [k.l / 2 - 0.35, k.l / 2 - 0.35, k.b / 2 - 0.6] : [k.l / 2 - 0.32, k.l / 2 - 0.32, k.b / 2 - 0.32]);
  function decken(S, f) {
    if (!view.eins || view.quer) return []; const e = view.s * view.dpr, D = [];
    for (const k of S.koffer) { const y = kY(k, f) - k.l / 2, [h, v, s] = DECKT(k), [x0, y0] = zuBild(k.x, y), a = (view.quer ? x0 : y0) * view.dpr, c = (view.quer ? y0 : x0) * view.dpr; D.push([Math.ceil(a - h * e) + 1, Math.floor(a + v * e) - 1, Math.ceil(c - s * e) + 1, Math.floor(c + s * e) - 1]); } return D.sort((p, q) => q[1] - p[1]);
  }
  // Ein Feld einer fertigen Ebene (sie beginnt bei ox/oy), ohne die Löcher D. Alles in Bildpunkten.
  function ebene(b, ox, oy, a0, a1, c0, c1, D) {
    const stueck = (p0, p1, q0, q1) => { const n = p1 - p0, m = q1 - q0; if (n <= 0 || m <= 0) return; if (view.quer) g.drawImage(b, p0 - ox, q0 - oy, n, m, p0, q0, n, m); else g.drawImage(b, q0 - ox, p0 - oy, m, n, q0, p0, m, n); };
    inPunkten(); let bis = a1; for (const [p0, p1, q0, q1] of D) { const u = Math.max(p0, a0), o = Math.min(p1, bis); if (o <= u) continue; stueck(o, bis, c0, c1); stueck(u, o, c0, Math.max(c0, q0)); stueck(u, o, Math.min(c1, q1), c1); bis = u; } stueck(a0, bis, c0, c1); inMass();
  }
  // Das Gehäuse, aber nur dort, wo es danach noch zu sehen ist
  function grundMalen(D) {
    const d = view.dpr, Z = view.schirm, W = canvas.width, H = canvas.height, x0 = Math.ceil(Z.x * d) + 2, x1 = Math.floor((Z.x + Z.w) * d) - 2, y0 = Math.ceil(Z.y * d) + 2, y1 = Math.floor((Z.y + Z.h) * d) - 2, h = Math.max(0, Math.floor(view.halle * d) - 8), frei = Math.ceil((view.halle + 5) * d) + 1, r = (a0, a1, c0, c1, L = []) => ebene(grund, 0, 0, a0, a1, c0, c1, L);
    if (view.quer) { r(0, W, h, y0); r(0, W, y1, H); r(0, x0, y0, y1, D); r(x1, W, y0, y1, D); } else { r(h, Math.min(frei, y0), 0, W); r(frei, y0, 0, W, D); r(y1, H, 0, W, D); r(y0, y1, 0, x0); r(y0, y1, x1, W); }
  }
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1);
    ruckX = ruckY = 0; inMass(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; const D = decken(S, f); grundMalen(D);
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0; ruckX = Math.round(Math.sin(state.zeit * 71) * wackel * view.dpr); ruckY = Math.round(Math.cos(state.zeit * 57) * wackel * view.dpr); inMass();
    maleWelt(S, f, D); maleTeile(); maleZahlen(f); vorbereiten(S);
  }
  // In der Dämmerung mischen sich zwei Hallen. Gemischt wird nur, wenn das Licht eine Stufe weiter ist.
  function halleBei(a, b, r) { const n = Math.round(r * 96); if (!n) return hallen[a]; if (n === 96) return hallen[b]; const was = `${a}/${n}`; if (!misch) misch = { c: leinwand(hallen[0].width, hallen[0].height), was: "" }; if (misch.was !== was) { const q = misch.c.getContext("2d", DICHT); q.globalAlpha = 1; q.drawImage(hallen[a], 0, 0); q.globalAlpha = n / 96; q.drawImage(hallen[b], 0, 0); misch.was = was; } return misch.c; }
  // Der Schirm: je Koffer hell oder dunkel, die Grenze liegt in der Lücke und wandert mit dem Band
  function maleSchirm(S, f, D) {
    const Z = view.schirm, d = view.dpr, e = view.s * d, X = Math.round(Z.x * d), Y = Math.round(Z.y * d), F = S.koffer, [A, C, n] = view.quer ? [X, Y, schirmBild[0].height] : [Y, X, schirmBild[0].width]; let von = view.quer ? schirmBild[0].width : schirmBild[0].height, m = -1;
    for (let i = 0; i <= F.length; i += 1) { const k = F[i]; if (k && m === -1) { m = nachtKoffer(k); continue; } const mk = k ? nachtKoffer(k) : 1 - m; if (mk === m && k) continue; const grenze = k ? Math.round(clamp((kY(k, f) + kY(F[i - 1], f) - F[i - 1].l) / 2, 0, K.LANG) * e) : 0; if (grenze < von) ebene(schirmBild[m === -1 ? 0 : m], X, Y, A + grenze, A + von, C, C + n, D); von = grenze; m = mk; }
  }
  function maleWelt(S, f, D) {
    const Z = view.schirm, W = view.cssW, t = S.tick / HZ, lx = licht(t), a = Math.floor(lx) % 3, b = (a + 1) % 3, r = lx - Math.floor(lx);
    // Die Halle
    genau(halleBei(a, b, r), 0, 0); maleFlieger(state.zeit + 5); maleLeute(S);
    // Das Band vor und nach dem Gerät
    { const s = view.s, n = ((bandWeg % 1.2) + 1.2) % 1.2; g.fillStyle = "rgba(0,0,0,.34)"; if (view.quer) for (let x = view.ox - 12 * s + n * s; x < W; x += 1.2 * s) { if (x > view.ox && x < view.ox + Z.w) continue; g.fillRect(x, Z.y + 3, 2, Z.h); } else for (let y = view.oy - 4.8 * s + n * s; y < view.cssH; y += 1.2 * s) if (y > view.halle + 7 && (y < view.oy || y > view.oy + Z.h)) g.fillRect(Z.x + 3, y, Z.w - 6, 2); }
    const E = S.aus && S === state.S && state.endet ? state.zeit - state.endet : 0;
    // Geschlossene Koffer: links und rechts vom Schirm (hochkant darüber und darunter)
    for (const k of S.koffer) { const y = kY(k, f), huepf = k.lebt && y < 1 ? Math.abs(Math.sin(state.zeit * 11)) * 0.09 * (Math.sin(state.zeit * 2.3) > -0.3 ? 1 : 0) : 0; if (y - k.l < 0.3 || y > K.LANG - 0.3) { if (view.quer ? y < -view.ox / view.s - 1 : y < -2.2) continue; g.save(); g.beginPath(); if (view.quer) { const links = y - k.l < 0.3; g.rect(links ? 0 : ganz(Z.x + Z.w), ganz(Z.y), links ? ganz(Z.x) : W, Z.h + 1); } else { const vorn = y - k.l < 0.3, y0 = ganz(vorn ? view.halle + 5 : Z.y + Z.h); g.rect(0, y0, W, vorn ? ganz(Z.y) - y0 : view.cssH); } g.clip(); legeKoffer(aussen(k), k, y + huepf); g.restore(); } }
    // Der Schirm: je Koffer hell oder dunkel, die Grenze wandert mit dem Band
    g.save(); g.beginPath(); g.rect(ganz(Z.x), ganz(Z.y), ganz(Z.w), ganz(Z.h)); g.clip(); maleSchirm(S, f, E ? [] : D);
    if (E && state.grund === "durch") maleMitflug(S, E); else if (E && state.grund === "schlange") { for (const k of S.koffer) maleKoffer(S, k, f, { a: Math.max(0.12, 1 - E * 1.6), y: k.y }); maleAnsturm(S, E); } else for (const k of S.koffer) maleKoffer(S, k, f);
    g.restore();
    // Die beiden Bögen
    { const B = bogenBild; for (const y of [0, K.LANG]) { const [x, yy] = zuBild(0, y); if (view.quer) genau(B.c, x - B.dick, Z.y); else genau(B.c, x - (B.lang - Z.w) / 2, yy - B.dick); } }
    maleAnzeige(S); maleHinweis(S, f); maleKiste(state.zeit); maleFlug();
  }
  // Am Gerät: womit gerade vervielfacht wird, und wie viele Griffe noch fehlen
  function maleAnzeige(S) {
    const h = clamp(view.s * 0.62, 19, 38), w = h * 2.9, Z = view.schirm, x = view.quer ? Z.x - w * 0.5 : Z.x + Z.w - w - 4, y = view.quer ? Z.y + 7 : Z.y - h - 1, m = S.mal, n = S.serie % K.STUFE, voll = m >= K.MAL, was = `${m}/${voll || n}`; let b = ANZEIGEN.get(was);
    if (!b) {
      b = leinwand((w + 4) * view.dpr, (h + 5) * view.dpr); const q = b.getContext("2d"); q.scale(view.dpr, view.dpr); q.translate(2, 1); kasten(q, "rgba(0,0,0,.4)", -1, 2, w + 2, h, 4); kasten(q, "#0a0f18", 0, 0, w, h, 4); q.strokeStyle = "#566276"; q.lineWidth = 1.4; rund(q, 0, 0, w, h, 4); q.stroke();
      q.font = `800 ${Math.round(h * 0.78)}px ${schriftArt()}`; q.textAlign = "left"; q.textBaseline = "middle"; q.fillStyle = m > 1 ? "#ffc24a" : "#8a6a3a"; q.fillText(`×${m}`, h * 0.24, h * 0.55); for (let i = 0; i < K.STUFE; i += 1) kreis(q, voll || i < n ? "#ffc24a" : "#2a2e38", h * 1.52 + (i % 4) * h * 0.33, h * (i < 4 ? 0.34 : 0.68), h * 0.1); ANZEIGEN.set(was, b);
    }
    genau(b, x - 2, y - 1);
  }
  // Einmal je Runde, beim ersten sauberen Koffer, und nur wer neu ist
  const maus = Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);
  function maleHinweis(S, f) {
    if (!state.neuling || state.phase !== "spiel" || S.weiter > 0) return; const k = S.koffer.find((x) => x.nr === 2); if (!k || k.schub) return; const y = kY(k, f); if (y - k.l < -0.2 || y > K.LANG + 1) return; const text = `${view.quer ? "Sauber? Nach rechts wischen" : "Sauber? Nach unten wischen"}${maus ? " oder Leertaste" : ""}`, gr = clamp(view.s * 0.46, 15, 26), [x, yy] = zuBild(K.BREIT / 2, Math.min(y + (view.quer ? 1 : 0.75), K.LANG - 0.7)); g.font = `700 ${gr}px ${schriftArt()}`; const w = g.measureText(text).width + gr * 1.4, xx = view.quer ? clamp(zuBild(0, y - k.l / 2)[0], view.schirm.x + w / 2, view.schirm.x + view.schirm.w - w / 2) : x, y3 = view.quer ? view.schirm.y + view.schirm.h - gr * 1.7 : yy; kasten(g, "rgba(14,20,34,.86)", xx - w / 2, y3 - gr * 0.85, w, gr * 1.7, gr * 0.85); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, xx, y3 + 1);
  }

  // ---------------------------------------------------------------------------
  // Das Ende
  // ---------------------------------------------------------------------------
  const SCHNEIDET = new Set(["messer", "saege", "kettensaege", "hackbeil", "axt", "schwert", "dolch", "sackmesser", "schere", "sense", "blatt"]);
  // Es ist durchgerutscht: Der Koffer fährt zurück, alles andere verblasst, und um
  // das Übersehene herum wird das Flugzeug sichtbar, in dem es jetzt mitfliegt.
  function maleMitflug(S, E) {
    const { k, d, was } = S.was, m = nachtKoffer(k), F = STOFF[m], Z = view.schirm, D = kern.DINGE[was], y0 = kern.dingY(S, k, d) - d.y + k.l / 2, a = weich(E / 0.45), ziel = K.LANG / 2 + k.l / 2 - d.y * 0.4, y = lerp(y0, ziel, a), weg = weich((E - 0.62) / 0.4), t = state.zeit;
    g.drawImage(schirmBild[m], Z.x, Z.y, Z.w, Z.h); for (const u of S.koffer) if (u !== k) maleKoffer(S, u, 1, { y: u.y - (y0 - y), a: Math.max(0, 1 - E * 3), ohne: true });
    if (weg < 1) maleKoffer(S, k, 1, { y, a: 1 - weg * weg, ohne: true }); const px = Z.x + Z.w / 2, py = Z.y + Z.h / 2, u = Math.min(Z.w / 9.6, Z.h / 9.4);
    if (weg > 0) { g.save(); g.globalAlpha = 1; maleKabine(g, F, px, py, u, weg, t, was); g.restore(); }
    // Das Ding selbst: die ganze Zeit zu sehen, immer deutlicher
    const T = D.v === 2, [bx, by] = zuBild(k.x + d.x, y - k.l / 2 + d.y), zk = view.s * lerp(1, T ? 1.15 : 1.12, weg), schn = SCHNEIDET.has(was), zx = px - u * (T ? (was.startsWith("mann") ? 0 : 0.2 + Math.sin(t * 0.8) * 1.6) : 1.5), zy = py + u * (T ? (was.startsWith("mann") ? 0.1 : 2.62 - D.b / 20 * 1.1) : schn ? 0.86 : -0.5), x = lerp(bx, zx, weg), yy = lerp(by, zy, weg), ss = schn && weg >= 1 ? Math.sin(t * (was === "kettensaege" ? 50 : 8)) * u * (was === "kettensaege" ? 0.05 : 0.42) : 0, band = view.quer ? VIERTEL : 0, w = T ? (was.startsWith("mann") ? lerp(band, 0, weg) : lerp(band, 0, weg)) : lerp(band + d.w, schn ? 0.14 : -0.3, weg);
    g.save(); g.translate(x + ss, yy + (was === "kettensaege" && weg >= 1 ? Math.sin(t * 61) * 1.5 : 0)); g.rotate(w); const puls = 1 + 0.14 * Math.sin(Math.min(1, E / 0.5) * Math.PI); g.scale(zk * puls, zk * puls); if (T) { g.scale(was.startsWith("mann") ? lerp(1, 0.9, weg) : d.sp, 1); TIERBILD[was](g, F, t); } else { g.scale(weg > 0.5 ? 1 : d.sp, 1); const B = dingBild(was, m, view.px); g.globalCompositeOperation = F.mal; g.drawImage(B.c, -B.w / 2, -B.h / 2, B.w, B.h); g.drawImage(B.c, -B.w / 2, -B.h / 2, B.w, B.h); } g.restore(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
  // Die Kabine von der Seite, durchleuchtet: Reihe um Reihe Passagiere
  function maleKabine(q, F, x, y, u, a, t, was) {
    q.translate(x, y); q.scale(u, u); q.globalCompositeOperation = F.mal; q.lineJoin = "round"; const tier = kern.DINGE[was].v === 2, b = view.schirm.w / u / 2 + 1, wank = Math.sin(t * 2.2) * 0.05; q.translate(0, wank);
    q.globalAlpha = 0.13 * a; q.fillStyle = F.g; q.fillRect(-b, -3.9, 2 * b, 7.5); q.globalAlpha = 0.75 * a; q.strokeStyle = F.b; q.lineWidth = 0.16; q.beginPath(); q.moveTo(-b, -3.9); q.lineTo(b, -3.9); q.moveTo(-b, 2.85); q.lineTo(b, 2.85); q.moveTo(-b, 3.6); q.lineTo(b, 3.6); q.stroke(); q.lineWidth = 0.05; q.beginPath(); for (let i = -7; i < 8; i += 1) { q.moveTo(i * 1.1, 2.85); q.lineTo(i * 1.1 + 0.55, 3.6); q.lineTo(i * 1.1 + 1.1, 2.85); } q.stroke();
    // Gepäckfächer, Fenster
    for (let i = -3; i <= 3; i += 1) { const gx = i * 2.6 - 0.6; q.globalAlpha = 0.34 * a; q.fillStyle = F.g; rund(q, gx - 1.2, -3.6, 2.4, 1, 0.2); q.fill(); q.globalAlpha = 0.6 * a; q.strokeStyle = F.b; q.lineWidth = 0.06; rund(q, gx - 1.2, -3.6, 2.4, 1, 0.2); q.stroke(); } for (let i = -6; i <= 6; i += 1) { q.globalAlpha = 0.3 * a; q.fillStyle = F.w; rund(q, i * 1.3 - 0.3, -1.95, 0.6, 0.86, 0.26); q.fill(); q.globalAlpha = 0.5 * a; q.strokeStyle = F.b; q.lineWidth = 0.05; q.stroke(); }
    // Sitze und Leute: Der in der Mitte hat es dabei, die anderen schauen
    for (let i = -2; i <= 2; i += 1) { const sx = i * 2.9 + 0.5; if (tier && was.startsWith("mann") && i === 0) continue; q.globalAlpha = 0.42 * a; q.strokeStyle = F.g; q.lineWidth = 0.42; q.lineCap = "round"; q.beginPath(); q.moveTo(sx + 0.72, -0.9); q.lineTo(sx + 0.5, 1.62); q.lineTo(sx - 0.7, 1.72); q.stroke(); q.globalAlpha = 0.7 * a; q.strokeStyle = F.b; q.lineWidth = 0.09; q.beginPath(); q.moveTo(sx + 0.3, 1.9); q.lineTo(sx + 0.5, 2.8); q.moveTo(sx - 0.5, 1.9); q.lineTo(sx - 0.7, 2.8); q.stroke();
      q.save(); q.translate(sx, 2.75); q.globalAlpha = a; const mitte = i === 0 && !tier; gerippe(q, F, { t: t + i, h: 3.5, pose: "sitzt", was: (i + 6) % 4, blick: i < 0 ? 3 : 0, hoch: !mitte && (tier ? Math.abs(i) < 2 : i === -1), arm: mitte ? [[-9, -40, -26, -40], [-12, -36, -30, -37]] : null }); q.restore(); q.globalCompositeOperation = F.mal; }
    // Was geschnitten wird, ist Brot
    if (SCHNEIDET.has(was)) { q.globalAlpha = 0.7 * a; q.strokeStyle = F.b; q.lineWidth = 0.1; q.beginPath(); q.moveTo(-3.3, 1.42); q.lineTo(-1, 1.42); q.stroke(); q.globalAlpha = 0.7 * a; q.fillStyle = F.o; rund(q, -2.9, 0.72, 1.5, 0.68, 0.3); q.fill(); for (let i = 0; i < 2; i += 1) { q.save(); q.translate(-3.05 - i * 0.26, 1.06); q.rotate(-0.3 - i * 0.2); rund(q, -0.07, -0.34, 0.14, 0.66, 0.06); q.fill(); q.restore(); } } if (was === "rakete") { q.globalCompositeOperation = "source-over"; for (let i = 0; i < 7; i += 1) kreis(q, i % 2 ? "#ffb02e" : "#e0452c", -1.1 + Math.sin(t * 31 + i * 2) * 0.3, -1 + Math.cos(t * 27 + i) * 0.3, 0.06); }
    q.globalCompositeOperation = "source-over"; q.globalAlpha = 1;
  }
  // Die Schlange war zu lang: Alle rennen gleichzeitig durch das Gerät.
  function maleAnsturm(S, E) {
    const Z = view.schirm, m = S.koffer.length ? nachtKoffer(S.koffer[0]) : 0, F = STOFF[m], h = Math.min(Z.h * 0.3, Z.w * 0.42), n = 13; for (let i = 0; i < n; i += 1) { const r = (i * 0.618) % 1, los = 0.1 + i * 0.12, u = E < los ? -1 : ((E - los) % 1.72) * (0.74 + 0.2 * r), x = Z.x + Z.w + h * 0.4 - u * (Z.w + h * 1.2), y = Z.y + Z.h * (0.36 + 0.62 * ((i * 0.382) % 1)); if (u < 0 || x < Z.x - h) continue; g.save(); g.translate(x, y); gerippe(g, F, { t: state.zeit + r * 3, h, pose: "rennt", was: i % 5, hoch: i % 4 === 1 }); if (i % 3 === 0) { g.globalCompositeOperation = F.mal; g.translate(-h * 0.1, -h * 0.28 + Math.sin(state.zeit * 11 + r * 3) * h * 0.03); g.scale(h * 0.05, h * 0.05); g.globalAlpha = 0.5; g.fillStyle = F.g; rund(g, -2.6, -1.6, 5.2, 3.6, 0.5); g.fill(); g.strokeStyle = F.b; g.lineWidth = 0.3; g.stroke(); } g.restore(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const METALL = new Set(["messer", "schere", "axt", "saege", "schwert", "hackbeil", "stern", "dreizack", "kettensaege", "sackmesser", "sense", "morgenstern", "dolch", "falle", "blatt"]);
  function landeTon(n) { ton(METALL.has(n) ? "gepaeckkontrolle.blech" : kern.DINGE[n].v === 2 ? "gepaeckkontrolle.sprung" : "gepaeckkontrolle.kiste", { hoehe: zufallig(0.9, 1.12) }, 40); }
  function tierTon(was) { const l = { huhn: "gepaeckkontrolle.gackern", katze: "gepaeckkontrolle.katze", schlange: "gepaeckkontrolle.zischen", krokodil: "gepaeckkontrolle.knurren", pinguin: "gepaeckkontrolle.troete", hase: "gepaeckkontrolle.klopfen", mannOben: "gepaeckkontrolle.raeuspern", mannUnten: "gepaeckkontrolle.klopfen" }[was]; if (l) ton(l, {}, 300); }
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "ende") { schluss(S, e); continue; } if (state.stumm) { if (e.art === "heraus") { if (kern.DINGE[e.d.was].v === 2) inKisteOderLos({ n: e.d.was }); else inKiste(e.d.was, true); } continue; }
      if (e.art === "heraus") {
        const [x0, y0] = zuBild(e.x, e.y), Z = view.kiste, weit = Math.hypot(Z.x + Z.w / 2 - x0, Z.y - y0); FLUG.push({ n: e.d.was, x0, y0, x1: clamp(x0, Z.x + Z.w * 0.2, Z.x + Z.w * 0.8), y1: Z.y + Z.h * 0.35, t: 0, d: 0.26 + Math.min(0.24, weit / view.s * 0.018), h: view.s * (view.quer ? 3.4 : 0.9), w: (view.quer ? VIERTEL : 0) + (e.d.v === 2 ? (steht(e.d) ? -VIERTEL : 0) : e.d.w), sp: e.d.sp, dreh: (e.nr || e.d.i) % 2 ? 3.6 : -3.6, k: kistePx() / view.s });
        zahl(e.mal > 1 ? `${e.wert} × ${e.mal}` : `${e.wert}`, e.x, e.y - 0.5, e.wert >= 8 ? "#ffd257" : "#fff", 0.72 + e.wert * 0.05 + (e.mal - 1) * 0.06, e.k); ruck(0.3); ton("gepaeckkontrolle.stempel", { hoehe: 1 + Math.min(8, S.serie % K.STUFE) * 0.035 }, 30); if (e.d.v === 2) tierTon(e.d.was); zittern(14);
        funken(e.x, e.y, 9, 5, nachtKoffer(e.k) ? "#cfeaff" : "#35548c", { leben: 0.35, r: 0.09, bremse: 5 });
      } else if (e.art === "weiter") {
        if (e.sauber) { zahl(e.mal > 1 ? `${e.wert} × ${e.mal}` : `${e.wert}`, e.erster ? e.x : e.x + (e.k.nr % 2 ? -2.6 : 2.6), Math.min(e.y, K.LANG - 1.4), "#8ff0b0", 0.66 + (e.mal - 1) * 0.05, e.k); } if (e.erster) { ton("gepaeckkontrolle.weiter", { hoehe: zufallig(0.95, 1.06) }, 40); zittern(8); }
      } else if (e.art === "daneben") {
        const [x0, y0] = zuBild(e.k.x, e.k.y - e.k.l / 2); for (let i = 0; i < 9; i += 1) { const w = i / 9 * TAU + Math.random() * 0.5, v = view.s * zufallig(7, 14); LUMPEN.push({ art: (i + e.k.nr) % WAESCHE.length, x: x0, y: y0, vx: Math.cos(w) * v, vy: Math.sin(w) * v - view.s * 3, w: Math.random() * TAU, wd: zufallig(-7, 7), k: zufallig(0.7, 1), t: -i * 0.012 }); }
        ruck(0.75); aufregung = 1.5; ton("gepaeckkontrolle.auf"); ton("gepaeckkontrolle.murren", {}, 300); zittern([20, 30, 40]);
      } else if (e.art === "mal") ton("gepaeckkontrolle.stufe", { hoehe: 0.84 + e.m * 0.12 });
      else if (e.art === "decke") { if (e.k.y < K.LANG) ton("gepaeckkontrolle.decke"); } else if (e.art === "tier") tierTon(e.was); else if (e.art === "tuer") { ton("gepaeckkontrolle.tuer"); ton("gepaeckkontrolle.murren", { hoehe: 0.9 }, 300); }
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, durch: 2.7, schlange: 2.3 }, ENDE_SONST = 1.7;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    ruck(0.9); ZAHLEN.length = 0; if (e.grund === "durch") { ton("gepaeckkontrolle.durch"); const was = S.was.was; if (kern.DINGE[was].v === 2) tierTon(was); } else if (e.grund === "schlange") ton("gepaeckkontrolle.ansturm");
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Die Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Ein Zug ist
   *   a   der Schritt, in dem er wirkt; im Multiplayer dazu 131072 × (Art + 8 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   p, eine ganze Zahl; im Multiplayer dazu 2^24 × das p des vorigen
   *   c   laufende Nummer × 8 + Art (kern.TU)
   */
  const STELLE = 131072, P24 = 16777216; let liveMs = -9;
  function meldeZug(art, p = 0) {
    if (state.phase !== "spiel" || state.stumm) return; const T = state.S.tick, nr = state.zugNr, V = state.zugVor; state.zugNr += 1;
    const ort = { a: T, b: p, c: nr * 8 + art }; aufnahme?.zug(state.S.punkte, ort); state.zugVor = { a: T, art, p };
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = V && T - V.a <= 63, punkte = state.S.punkte, zug = { a: T + (mit ? STELLE * (V.art + 8 * (T - V.a)) : 0), b: p + (mit ? P24 * V.p : 0), c: ort.c };
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, zug), 3); else { liveMs = ms; live.zug(punkte, zug); }
  }
  // Was die Hand tut: hier hinein, nie direkt in den Kern.
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) meldeZug(art, p); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  /*
   * Ein Finger auf etwas Verbotenem wirkt im selben Augenblick. Liegt er auf
   * etwas anderem, kann daraus noch ein Wisch werden: Schiebt er in Richtung des
   * Bandes, ist der Koffer durchgewinkt. Geht er wieder hoch (oder bleibt er
   * liegen), ohne zu schieben, war es ein Griff ins Harmlose.
   */
  const FINGER = new Map(), HALTEN_S = 0.26;
  const allesLos = () => { FINGER.clear(); wunsch = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Der Koffer unter einem Ort des Bandes, oder der nächste
  function kofferBei(S, y) { let best = null, b = 1.2; for (const k of S.koffer) { if (k.schub || k.y < 0 || k.y - k.l > K.LANG) continue; const e = y > k.y ? y - k.y : y < k.y - k.l ? k.y - k.l - y : 0; if (e < b) { b = e; best = k; } } return best; }
  function fingerAn(id, x, y) {
    const S = state.S; if (!S || state.phase !== "spiel" || state.endet) return; const [wx, wy] = zuWelt(x, y); if (wy < -0.4 || wy > K.LANG + 0.4 || wx < -0.6 || wx > K.BREIT + 0.6) return;
    const T = kern.treffer(S, wx, wy), F = { x, y, t: state.zeit, k: T ? T.k : kofferBei(S, wy), falsch: null, gut: false, fertig: false }; if (T && !T.falsch) { F.gut = handle(TU.TIPP, kern.tippP(wx, wy)); } else if (T) F.falsch = T; FINGER.set(id, F);
  }
  function fingerZug(id, x, y) {
    const F = FINGER.get(id); if (!F || F.fertig || !F.k) return; const entlang = view.quer ? x - F.x : y - F.y, quer = Math.abs(view.quer ? y - F.y : x - F.x), noetig = F.gut ? Math.max(40, view.s * 1.2) : Math.max(15, view.s * 0.42);
    if (entlang < noetig || quer > entlang * 1.3) return; F.fertig = true; winken(F.k.nr);
  }
  function fingerAus(id) { const F = FINGER.get(id); if (!F) return; FINGER.delete(id); if (!F.fertig && F.falsch) handle(TU.FALSCH, F.falsch.k.nr * 32 + F.falsch.d.i); }
  // Wer einen Augenblick zu früh wischt, soll nicht zweimal wischen müssen: Der Wunsch gilt noch kurz
  let wunsch = null;
  function winken(nr) { if (handle(TU.WEITER, nr)) { wunsch = null; return true; } const k = state.S.koffer.find((x) => x.nr === nr); wunsch = k && !k.schub ? { nr, bis: state.zeit + 0.6 } : null; return false; }
  function fingerTakt() {
    if (wunsch) { if (state.zeit > wunsch.bis || handle(TU.WEITER, wunsch.nr)) wunsch = null; }
    for (const F of FINGER.values()) if (!F.fertig && F.falsch && state.zeit - F.t > HALTEN_S) { F.fertig = true; handle(TU.FALSCH, F.falsch.k.nr * 32 + F.falsch.d.i); } }
  // Den vordersten Koffer durchwinken (Leertaste)
  function vordersten() { let v = null; for (const k of state.S.koffer) if (!k.schub && k.y - k.l < K.LANG && (!v || k.y > v.y)) v = k; return v ? winken(v.nr) : false; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => { if (FINGER.size) fingerZug(event.pointerId, ...ortIm(event)); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => FINGER.delete(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (!["Space", "Enter", "ArrowDown", "ArrowRight"].includes(event.code)) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); return; }
    if (state.phase === "spiel" && !state.endet) { event.preventDefault(); vordersten(); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); }
      if (!S.aus) kern.schritt(S); nachSchritt(S); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon: Hier ist es Nacht und das Gerät schwarz. Drei geprüfte Läufe, still vorgespult. Was lebt,
  // verrät die Vorführung nicht: Sie beginnt neu, bevor so ein Koffer hereinkommt.
  const DEMO_SAATEN = [[19, 4796], [148, 4789], [52, 4580]], DEMO_S = 15;
  const demoDa = (S, ab) => S.tick >= ab;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const [saat, ab] = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "koenner", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 12000 && !S.aus && !demoDa(S, ab); n += 1) { demoSchritt(D); S.ereignis.length = 0; }
    D.bis = S.tick + DEMO_S * HZ; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis || state.demo.S.koffer.some((k) => k.lebt && k.y > -2.4 && k.y - k.l < K.LANG)) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; beute = []; FLUG = []; LUMPEN = []; KISTENTIERE = []; stapelNr = 0; kisteStoss = 0; aufregung = 0; STEHEN = new Map(); GEHEN = []; tuerAuf = 0; if (!view.cssW || !S) return; kisteNeu();
    S.leute.forEach((p, i) => STEHEN.set(p.nr, { p, x: platzX(i), geht: 0 })); // Die Kiste ist so voll, wie es zum Lauf passt
    const z = kern.wuerfel(S.W.saat ^ 77), da = kern.VERBOTEN.filter((n) => kern.DINGE[n].ab < S.tick / HZ); for (let i = 0; i < Math.min(26, S.griffe) && da.length; i += 1) inKiste(da[Math.floor(z() * da.length)], true);
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    const S = lauf(); if (S) { if (!state.endet) { if (state.phase === "spiel") fingerTakt(); bandWeg += S.v * dt; } leuteTakt(S, state.endet && state.grund !== "schlange" ? 0 : dt); }
    teileTakt(dt); flugTakt(dt); if (!state.demo) kulissenTakt(state.S, dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Aus derselben Saat und denselben Handlungen entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8), art = z.c - nr * 8, a = z.a % STELLE, va = Math.floor(z.a / STELLE), l = [];
    if (nr > zugErwartet && va) l.push({ nr: nr - 1, art: va % 8, a: a - Math.floor(va / 8), p: Math.floor(z.b / P24), t: z.t }); if (nr >= zugErwartet) { l.push({ nr, art, a, p: z.b % P24, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art, e.p); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachSchritt(state.S); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Ging ein Zug verloren, bringt ihn erst der nächste mit.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt gpk-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tipp an, was nicht ins Flugzeug darf – je früher, desto mehr Punkte. Saubere Koffer wischst du weiter. Rutscht etwas durch, ist Schluss.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const MITFLUG = {
    messer: "Ein Küchenmesser flog mit", schere: "Eine Schere flog mit", axt: "Eine Axt flog mit", saege: "Auf 14C wurde gesägt", schwert: "Ein Schwert flog mit", hackbeil: "Ein Hackbeil flog mit", rakete: "Eine Feuerwerksrakete flog mit", stern: "Ein Wurfstern flog mit",
    dreizack: "Ein Dreizack flog mit", kettensaege: "Auf 14C lief eine Kettensäge", sackmesser: "Ein Sackmesser flog mit", sense: "Eine Sense flog mit", kanister: "Ein Benzinkanister flog mit", morgenstern: "Ein Morgenstern flog mit", dolch: "Ein Krummdolch flog mit", falle: "Eine Bärenfalle flog mit", blatt: "Ein Sägeblatt flog mit",
    huhn: "Das Huhn spazierte durch den Gang", katze: "Die Katze flog mit", schlange: "Die Schlange kroch durch den Gang", pinguin: "Ein Pinguin ist geflogen", krokodil: "Das Krokodil flog mit", hase: "Der Hase hoppelte durch den Gang", mannOben: "Der Ehemann flog als Handgepäck", mannUnten: "Der halbe Ehemann flog mit",
  };
  const grundText = (S) => (S.grund === "durch" ? MITFLUG[S.was.was] : S.grund === "schlange" ? "Die Schlange stand bis zur Tür hinaus" : "");
  function rechnung(S) {
    const l = [S.griffe ? { was: "Herausgeholt", mal: String(S.griffe), punkte: S.teile.dinge } : null, S.weiter ? { was: "Durchgewinkt", mal: String(S.weiter), punkte: S.teile.weiter } : null].filter(Boolean); return l.length > 1 ? l : null;
  }
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: rechnung(S),
      detail: [grundText(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Gepäckkontrolle", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "xrayBags", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "xrayBags", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 9) { const S = kern.neuerLauf(state.S.W), P = kern.pilotNeu({ guete: "perfekt", saat: 1 }), l = []; for (const k of S.koffer) l.push(k); while (!S.aus && S.nr < n) { for (const e of kern.pilot(S, P)) kern.tu(S, e.art, e.p); kern.schritt(S); for (const e of S.ereignis) if (e.art === "neu") l.push(e.k); S.ereignis.length = 0; } return l.map((k) => `${k.art}${k.farbe}: ${k.dinge.map((d) => `${d.was} ${d.x.toFixed(2)} ${d.y.toFixed(2)}`).join(", ")}`).join(" | "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappGepaeckkontrolle = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, FINGER, vordersten, grundText, nachtKoffer, dingBild, TIERBILD, MITFLUG, zuBild, zuWelt, anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
