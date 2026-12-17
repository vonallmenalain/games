/*
 * huetehund.js – Hütehund.
 * ---------------------------------------------------------------------------
 * Eine Alp im Abendlicht. Am Rechner rennt der Hund dorthin, wo die Maus
 * zeigt. Am Handy führt ihn der Finger wie auf einem Touchpad: Er kann
 * irgendwo liegen, der Hund geht seine Bewegung genau mit, gleich weit und
 * gleich schnell – so verdeckt der Finger nichts. Die Schafe weichen dem
 * Hund aus – sie fliehen, sobald er ihnen zu nahe kommt, bleiben aber
 * beieinander. So treibt man die Herde den Hang hinauf, durch Gatter um
 * Gatter, und hinter jedem wartet ein neues Schaf.
 *
 * Unterwegs gehen Schafe verloren: über die Felskante, im Bach (nur an der
 * Furt geht es hinüber, und dort reisst die Strömung bachab), an die Wölfe,
 * an den Adler, an den Abendschatten, der von unten nachsteigt. Ein
 * verlorenes Schaf fehlt ab da – die Runde endet erst, wenn keines mehr in
 * der Herde ist.
 *
 * Punkte gibt es an jedem Gatter: je Schaf, das mit der Herde durchkommt,
 * zwei – eine grosse Herde zählt also viel. Dazu das Tempo: Mit jedem Gatter
 * beginnt oben eine Uhr bei 10, steht kurz still und zählt dann auf null –
 * was sie zeigt, wenn das letzte Schaf durch ist, zählt. Zieht die Herde
 * dicht beisammen hindurch (der Ring um sie wird golden), gibt es bis zu fünf
 * Punkte mehr. Oben links steht, wie viele Schafe noch dabei sind.
 *
 * Die Gefahren:
 *  - Der Wolf lauert am Waldrand und jagt dann aufs nächste Schaf. Vertreiben
 *    lässt er sich nur mit Ausdauer: Solange der Hund nah ist, füllt sich
 *    sein Balken, und erst wenn er voll ist, flieht er. Bedrängt, schlägt er
 *    einen Haken um den Hund. Später kommen zwei, drei von beiden Seiten –
 *    alle zugleich vertreibt keiner.
 *  - Der Adler kreist über der Herde, fasst das Schaf ins Auge, das am
 *    weitesten weg steht, und stösst herab; sein Schatten zieht sich um das
 *    Schaf zusammen, kurz davor schreit er. Abwehren kann ihn nur, wer im
 *    letzten Augenblick dazukommt – zu früh, und er nimmt ein anderes. Er
 *    bleibt, bis die Herde durchs Gatter ist.
 *  - Der Bach ist breit, die Strömung schon am ersten stark und später sehr
 *    stark: Treibgut und Schaum zeigen, wie sehr.
 *  - Der Abendschatten steigt langsam, aber immer schneller nach. Wen er
 *    einholt, den nimmt er – eines nach dem andern, nie alle auf einmal.
 *
 * Die Alp führt eins nach dem andern ein, jedes zuerst allein und immer an
 * derselben Stelle: ein Fels auf der ersten Weide, dahinter ein Lamm, das
 * hinterherzottelt, und der erste Wolf; dann die Kante mit einem schwarzen
 * Schaf, das ab und zu bockt, der Bach, der Adler, zwei Wölfe zugleich, dann
 * Paare. Ab dem neunten Gatter würfelt der Zufall (zufall.js – im Turnier für
 * alle dieselbe Alp), dicht: Immer kommt ein Wolf oder der Adler, oft
 * mehrere Wölfe; die Gatter und Furten werden schmaler, die Strömung
 * stärker, die Wölfe zäher.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in eigenen Einheiten: Die
 * Alp ist 100 breit, y zeigt den Hang hinauf. Der Kern rechnet nur mit
 * Grundrechenarten und Wurzeln – so gibt derselbe Finger auf jedem Gerät
 * dieselbe Herde. Der Finger zählt alle drei Schritte (33 ms, im Takt der
 * Aufzeichnung): Die Aufzeichnung (geist.js) hält genau diese Punkte fest,
 * und wer einen Lauf anschaut, sieht die Herde Schritt für Schritt wieder so
 * laufen wie damals.
 *
 * Die Gegner (geist.js) laufen als Hunde aus Licht mit (a, b: wohin ihr Hund
 * wollte, in halben Einheiten; c: 1 solange der Finger lag, 4 sobald das
 * letzte Schaf verloren war).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "huetehund") return;

  const host = document.querySelector("#hh-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Alp – wo die Gatter, Felsen, Kanten und Bäche liegen
  // und wo die neuen Schafe grasen. Gras, Blumen und Staub nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("sheepDog") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Alp, die Schafe, der Hund und der Schatten – ohne Bild und
  // ohne Ton. Nur Grundrechenarten und Wurzeln (die rechnet jeder Browser
  // gleich): dieselbe Saat und derselbe Finger geben dieselbe Herde.
  function kernBauen(Z = {}) {
    const K = {
      W: 100, L: 115, R: 2,
      // Ein Schritt dauert 11 ms; der Finger zählt alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Der Hund: so gross ist er, und so schnell rennt er höchstens (Einheiten
      // je Sekunde – schneller, als ein Finger auf dem Bild je zieht).
      R_HUND: 2.4, V_HUND: 400,
      // Die Schafe: Fluchtdistanz und -kraft, Tempo in Ruhe und auf der Flucht.
      R_FLUCHT: 22, K_FLUCHT: 230, V_FLUCHT: 28, V_RUHE: 6,
      R_NACHBAR: 14, K_ZUSAMMEN: 2, K_ZUSAMMEN_ANGST: 5, K_GLEICH: 1.8,
      ABSTAND: 4.6, K_ABSTAND: 260,
      REIB_RUHE: 3.5, REIB_ANGST: 0.8, ANGST_ZERFALL: 0.8, ANGST_ANSTECKUNG: 0.75,
      WANDERN: 2.2,
      // Ränder: Wald und Mauern stossen sanft ab, Kante und Bach nur wenig –
      // ein Schaf zögert dort, aber wer es hinüberjagt, verliert es.
      WAND: 3.5, K_WAND: 140, WARN: 6, K_KANTE: 70, K_WASSER: 80,
      // Der Abendschatten: wo er beginnt, wie schnell er steigt (Einheiten je
      // Sekunde, und je Sekunde schneller), und wie weit er höchstens unter
      // dem untersten Schaf zurückbleibt. Holt er ein Schaf, weicht er um
      // SCH_RUECK zurück – er nimmt sich eines nach dem anderen, nie alle.
      SCH_START: -12, SCH_V0: 3, SCH_A: 0.02, SCH_VMAX: 7, SCH_FERN: 70, SCH_RUECK: 15,
      // Die Gatter: die Öffnung des ersten, um so viel schmaler je Gatter,
      // höchstens so schmal.
      GATTER_B0: 46, GATTER_ZUG: 2.6, GATTER_MIN: 18, PFOSTEN: 1.1,
      // Der Bach: halbe Breite, die Furt anfangs und zuletzt. In der Furt
      // trägt die Strömung, was im Wasser steht, bachab mit (Einheiten je
      // Sekunde): schon am ersten Bach kräftig, je Gatter danach stärker. Den
      // Hund nur ein wenig – er schwimmt kräftig.
      BACH_HALB: 8.5, FURT0: 50, FURT_MIN: 24,
      STROM0: 6.5, STROM_ZUG: 0.5, STROM_MAX: 13, STROM_HUND: 0.35,
      // So weit voraus grasen die neuen Schafe schon.
      VORAUS: 300,
      // Das Tempo: Mit jedem Gatter beginnt eine Uhr bei TEMPO_MAX. Sie
      // steht erst still (TEMPO_FRIST ihrer Dauer), dann zählt sie auf null –
      // in TEMPO_D0 Sekunden am ersten Gatter, je Gatter TEMPO_ZUG mehr,
      // höchstens TEMPO_DMAX. Was sie zeigt, wenn das letzte Schaf durch ist,
      // zählt.
      TEMPO_MAX: 10, TEMPO_D0: 14, TEMPO_ZUG: 1.1, TEMPO_DMAX: 25, TEMPO_FRIST: 0.3,
      // Die dichte Herde: Wie weit die Schafe im Mittel von ihrer Mitte weg
      // sind, solange sie durchs Gatter ziehen (geteilt durch die Wurzel ihrer
      // Zahl – eine grössere Herde braucht mehr Platz). Bis DICHT_GUT gibt es
      // DICHT_MAX Punkte dazu, ab DICHT_LOSE keinen.
      DICHT_MAX: 5, DICHT_GUT: 1.75, DICHT_LOSE: 2.6,
      // Das schwarze Schaf: Nachdem es eine Weile getrieben wurde (TROTZ_NACH
      // bis TROTZ_NACH + TROTZ_STREU ms, solange der Hund näher als TROTZ_NAH
      // ist), bleibt es stehen und bimmelt (TROTZ_ANK ms) – dann rennt es
      // TROTZ_AUS ms lang mit TROTZ_V davon, weg vom Gatter.
      TROTZ_NACH: 6000, TROTZ_STREU: 4000, TROTZ_NAH: 30, TROTZ_ANK: 550, TROTZ_AUS: 1100, TROTZ_V: 15,
      // Das Lamm: so viel langsamer als die Grossen.
      LAMM_V: 0.7,
      // Der Wolf: Er lauert WOLF_LAUER ms am Waldrand (die Augen leuchten),
      // dann jagt er aufs nächste Schaf zu; jeder weitere lauert WOLF_LAUER2
      // ms länger. Erreicht er ein Schaf (WOLF_BISS), reisst er es und
      // schleppt es in den Wald. Vertreiben
      // geht nur mit Ausdauer: Solange der Hund näher als WOLF_NAH ist, füllt
      // sich sein Balken – in WOLF_VOLL0 Sekunden beim ersten Wolf, je
      // Abschnitt danach WOLF_VOLL_ZUG mehr, höchstens WOLF_VOLL_MAX –, und
      // erst wenn er voll ist, flieht der Wolf. Ist der Hund weg, sinkt er um
      // WOLF_SINK je Sekunde. Bedrängt ihn der Hund (näher als WOLF_AUS),
      // weicht er aus und sucht einen Weg um ihn herum.
      // Die Schafe fliehen vor ihm, wenn er näher als R_WOLF ist.
      WOLF_LAUER: 1500, WOLF_LAUER2: 300, WOLF_V: 31, WOLF_A: 90, WOLF_BISS: 3.4, WOLF_FLUCHT: 42,
      WOLF_NAH: 9, WOLF_VOLL0: 1.1, WOLF_VOLL_ZUG: 0.15, WOLF_VOLL_MAX: 2.4, WOLF_SINK: 0.3, WOLF_AUS: 13,
      R_WOLF: 15, K_WOLF: 190,
      // Der Adler: Er fliegt herbei (ADLER_KOMMT ms) und kreist über der
      // Herde (ADLER_R weit, ADLER_W rad je Sekunde), ADLER_KREIS0 ms beim
      // ersten, später nur noch ADLER_KREIS1. Dann nimmt er das Schaf ins
      // Auge, das am weitesten von der Herde weg ist – es duckt sich und
      // bleibt stehen – und stösst nach ADLER_WARN0 ms herab (später
      // ADLER_WARN1); ADLER_SCHREI ms vorher schreit er. Abwehren lässt er
      // sich nur im letzten Augenblick: Kommt der Hund in den letzten
      // ADLER_FENSTER ms näher als ADLER_SCHUTZ ans Schaf, dreht er ab,
      // kreist ADLER_PAUSE ms und versucht es noch einmal – immer wieder,
      // bis die Herde durchs Gatter ist; erst dann zieht er davon
      // (ADLER_ZIEHT ms). Kommt der Hund zu früh, nimmt er ein anderes Schaf
      // ins Auge und stösst schon nach ADLER_NOCHMAL ms herab. Wen er packt,
      // den trägt er davon.
      ADLER_KOMMT: 900, ADLER_R: 20, ADLER_W: 1.5, ADLER_KREIS0: 2600, ADLER_KREIS1: 1700,
      ADLER_WARN0: 2000, ADLER_WARN1: 1400, ADLER_SCHREI: 550, ADLER_FENSTER: 300, ADLER_SCHUTZ: 7.5,
      ADLER_NOCHMAL: 700, ADLER_PAUSE: 1300, ADLER_ZIEHT: 1600,
      // Je Schaf, das mit der Herde durchs Gatter kommt, so viele Punkte.
      SCHAF_PUNKTE: 2,
      ...Z,
    };
    const { W, L, R } = K;
    const DT = K.TAKT_MS / 1000;
    const r2 = (v) => Math.round(v * 64) / 64;

    // Ein Rauschen aus ganzen Zahlen: für das Grasen der Schafe.
    function rauschen(a, b) {
      let h = (a * 374761393 + b * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }

    // -------------------------------------------------------------------------
    // Die Alp: Abschnitt s reicht von s·L bis (s+1)·L, oben steht Gatter s+1.
    // -------------------------------------------------------------------------
    const neueWelt = (zahl) => ({ zahl, ab: [] });
    function weltBis(Wt, s) {
      while (Wt.ab.length <= s) Wt.ab.push(abschnittBauen(Wt, Wt.ab.length));
      return Wt;
    }
    const abschnittBei = (Wt, y) => {
      const s = Math.max(0, Math.floor(y / L));
      weltBis(Wt, s);
      return Wt.ab[s];
    };

    // Die Felskante: u ist der Abstand von der Wand ihrer Seite; was näher an
    // der Wand liegt als die Kante, ist Abgrund.
    function kanteU(ka, y) {
      if (!ka || y <= ka.ya || y >= ka.yb) return -1;
      const p = ka.p;
      for (let i = 1; i < p.length; i += 1) {
        if (y <= p[i].y) {
          const k = (y - p[i - 1].y) / (p[i].y - p[i - 1].y);
          return p[i - 1].u + (p[i].u - p[i - 1].u) * k;
        }
      }
      return -1;
    }
    const uVon = (ka, x) => (ka.seite < 0 ? x : W - x);
    const bachY = (b, x) => b.ym + b.k * (x - 50);
    const inFurt = (b, x) => x > b.fa && x < b.fb;

    function frei(a, x, y, rand) {
      if (x < rand + 3 || x > W - rand - 3) return false;
      if (a.kante) {
        const u = kanteU(a.kante, y);
        if (u >= 0 && uVon(a.kante, x) < u + rand + 12) return false;
        // Auch knapp vor und nach der Kante nicht – dort führt der Weg vorbei.
        if (y > a.kante.ya - rand - 6 && y < a.kante.yb + rand + 6 && uVon(a.kante, x) < a.kante.tief + rand + 10) return false;
      }
      if (a.bach) {
        const d = Math.abs(y - bachY(a.bach, x));
        if (d < a.bach.halb + rand + 9) return false;
        if (x > a.bach.fa - rand - 10 && x < a.bach.fb + rand + 10 && d < a.bach.halb + rand + 22) return false;
      }
      for (const st of a.steine) {
        const dx = st.x - x, dy = st.y - y;
        if (dx * dx + dy * dy < (st.r + rand + 14) * (st.r + rand + 14)) return false;
      }
      return true;
    }

    function abschnittBauen(Wt, s) {
      const z = Wt.zahl;
      const y0 = s * L, y1 = y0 + L, g = s + 1;
      const vor = s > 0 ? Wt.ab[s - 1] : null;
      // Was hier vorkommt – die ersten Abschnitte führen eins nach dem andern
      // ein, jedes zuerst allein: ein Fels auf der ersten Weide, nach dem
      // ersten Gatter der Wolf, dann die Kante, der Bach, der Adler; dann
      // zwei Wölfe zugleich und Paare. Ab dem neunten Gatter würfelt die
      // Alp, und dicht: Immer kommt ein Wolf oder der Adler, oft beide, oft
      // zwei oder drei Wölfe. wolf: wie viele Wölfe.
      let felsen = 0, kante = false, bach = false, wolf = 0, adler = false;
      if (s === 0) felsen = 1;
      else if (s === 1) wolf = 1;
      else if (s === 2) kante = true;
      else if (s === 3) bach = true;
      else if (s === 4) adler = true;
      else if (s === 5) wolf = 2;
      else if (s === 6) { bach = true; adler = true; }
      else if (s === 7) { kante = true; wolf = 1; felsen = 1; }
      else if (s === 8) { bach = true; wolf = 2; }
      else {
        // Kante oder Bach gibt es fast immer; neben zwei oder drei Wölfen
        // keine Kante.
        const w = z(), zw = z(), za = z(), z2 = z(), z3 = z();
        wolf = zw < 0.65 ? 1 + (z2 < (s >= 11 ? 0.6 : 0.35) ? 1 : 0) : 0;
        if (wolf === 2 && s >= 12 && z3 < 0.5) wolf = 3;
        adler = !wolf || (wolf === 1 && za < 0.5) || (wolf === 2 && s >= 13 && za < 0.25);
        kante = wolf < 2 && w < 0.6;
        bach = w > 0.35;
        felsen = z() < 0.6 ? 1 : 0;
        if (s >= 12 && z() < 0.5) felsen += 1;
      }
      const a = { s, y0, y1, g, steine: [], kante: null, bach: null, woelfe: [], adler: null, neu: [], gatter: null };

      if (kante) {
        // Die Kante liegt gegenüber dem Gatter, durch das die Herde
        // hereinkommt – das nächste Gatter aber auf ihrer Seite.
        const seite = vor.gatter.mitte < 50 ? 1 : -1;
        const tief = r2(s === 2 ? 15 : s === 7 ? 18 : 16 + z() * 10);
        const ya = y0 + (bach ? 6 : 14), yb = y1 - 12;
        const p = [{ y: ya, u: 0 }];
        for (let y = ya + 9; y < yb - 8; y += 9) p.push({ y: r2(y), u: r2(tief + (z() - 0.5) * 5) });
        p.push({ y: yb, u: 0 });
        a.kante = { seite, tief, ya, yb, p, tiefst: Math.max(...p.map((q) => q.u)) };
      }

      // Das Gatter oben: die Öffnung im Wechsel links und rechts, immer
      // schmaler und weiter weg von der Mitte.
      const breite = Math.max(K.GATTER_MIN, K.GATTER_B0 - K.GATTER_ZUG * (g - 1));
      let mitte;
      if (g === 1) mitte = 50;
      else if (g === 2) mitte = 36;
      else if (g === 3) mitte = 64;
      else {
        const seite = vor.gatter.mitte < 50 ? 1 : -1;
        mitte = 50 + seite * Math.min(32, 6 + 2 * g) * (0.45 + 0.55 * z());
      }
      let lo = breite / 2 + 4, hi = W - breite / 2 - 4;
      if (a.kante) {
        if (a.kante.seite < 0) lo = Math.max(lo, breite / 2 + a.kante.tief * 0.6);
        else hi = Math.min(hi, W - breite / 2 - a.kante.tief * 0.6);
      }
      mitte = r2(Math.max(lo, Math.min(hi, mitte)));
      a.gatter = { y: y1, mitte, a: r2(mitte - breite / 2), b: r2(mitte + breite / 2), breite };

      if (bach) {
        const fb = Math.max(K.FURT_MIN, K.FURT0 - 2 * Math.max(0, g - 5));
        const ym = r2(y0 + 42 + z() * (L - 84));
        const k = r2((z() - 0.5) * 0.32);
        let flo = fb / 2 + 7, fhi = W - fb / 2 - 7;
        if (a.kante) {
          if (a.kante.seite < 0) flo = Math.max(flo, a.kante.tiefst + 7 + fb / 2);
          else fhi = Math.min(fhi, W - a.kante.tiefst - 7 - fb / 2);
        }
        const f = r2(flo + z() * Math.max(0, fhi - flo));
        // Er fliesst bergab – und über die Kante, wo eine ist. Die Strömung
        // folgt seinem Lauf (sx, sy: Einheiten je Sekunde).
        const fl = a.kante ? a.kante.seite : k > 0 ? -1 : 1;
        const strom = r2(Math.min(K.STROM_MAX, K.STROM0 + K.STROM_ZUG * Math.max(0, g - 5)));
        const n = Math.sqrt(1 + k * k);
        a.bach = { ym, k, halb: K.BACH_HALB, fa: r2(f - fb / 2), fb: r2(f + fb / 2), f, fl, strom, sx: (fl * strom) / n, sy: (fl * strom * k) / n };
      }
      if (wolf) {
        // Wann er kommt: sobald die Herde im Mittel so weit ist – liegt ein
        // Bach im Abschnitt, erst wenn sie drüben ist (oder, ist der Bach weit
        // oben, lange davor). Von welcher Seite, würfelt die Alp; ein zweiter
        // kommt von der anderen, ein dritter wieder von der ersten, weiter
        // vorn – und jeder lauert etwas länger.
        let ya = y0 + 30 + z() * 24;
        if (a.bach) ya = a.bach.ym + a.bach.halb + 18 < y1 - 30 ? a.bach.ym + a.bach.halb + 18 : y0 + 22;
        const seite = z() < 0.5 ? -1 : 1;
        for (let k = 0; k < wolf; k += 1) a.woelfe.push({ seite: k === 1 ? -seite : seite, ya: r2(ya), lauer: K.WOLF_LAUER + K.WOLF_LAUER2 * k, dy: k === 2 ? 14 : k * 5 });
      }
      if (adler) {
        // Wann er kommt: Liegt ein Bach im Abschnitt, kreist er schon, wenn
        // die Herde darauf zuzieht – sonst irgendwo unterwegs.
        let ya = y0 + 18 + z() * 30;
        if (a.bach) ya = Math.max(y0 + 8, a.bach.ym - a.bach.halb - 26);
        a.adler = { ya: r2(ya) };
      }

      for (let n = 0; n < felsen; n += 1) {
        for (let v = 0; v < 20; v += 1) {
          const r = r2(4.5 + z() * 2.5);
          const x = r2(18 + z() * 64), y = r2(s === 0 ? 60 + z() * 26 : y0 + 26 + z() * (L - 52));
          if (!frei(a, x, y, r)) continue;
          a.steine.push({ x, y, r });
          break;
        }
      }

      // Die Schafe: unten die Herde, in jedem weiteren Abschnitt eines, das
      // schon grast – erst nah am Gatter, dann abseits. Alle sind weiss;
      // hinter dem ersten Gatter wartet ein Lamm, hinter dem zweiten und dem
      // sechsten ein schwarzes Schaf, danach würfelt die Alp.
      if (s === 0) {
        const muster = [[0, 0], [-6, 3], [6, 2], [-3, -5], [4, -6]];
        for (const [dx, dy] of muster) a.neu.push({ x: r2(50 + dx + (z() - 0.5) * 2), y: r2(34 + dy + (z() - 0.5) * 2), art: 0 });
      } else {
        const zahl = 1;
        for (let n = 0; n < zahl; n += 1) {
          let art = s === 1 ? 2 : s === 2 || s === 6 ? 1 : 0;
          if (s >= 9) {
            const w = z();
            art = w < 0.2 ? 1 : w < 0.3 ? 2 : 0;
          }
          let platz = null;
          for (let v = 0; v < 16 && !platz; v += 1) {
            const seitlich = s >= 4;
            const x = r2(seitlich ? 50 + (z() < 0.5 ? -1 : 1) * (16 + z() * 18) : vor.gatter.mitte + (z() - 0.5) * 16);
            const y = r2(y0 + 16 + z() * 20 + n * 6);
            if (frei(a, x, y, R + 4)) platz = { x, y };
          }
          // Nichts gefunden: der erste freie Platz von unten her – nie an
          // der Kante oder im Bach.
          for (let y = y0 + 16 + n * 6; y < y1 - 14 && !platz; y += 7) {
            for (const x of [50, 34, 66, 20, 80]) if (!platz && frei(a, x, y, R + 4)) platz = { x, y };
          }
          a.neu.push({ ...(platz || { x: vor.gatter.mitte, y: y0 + 6 + n * 4 }), art });
        }
      }
      return a;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    // punkte: Tempo und dichte Herde zusammen. uhrAb: wann die Uhr des
    // nächsten Gatters zu laufen begann (ms). zug: die Herde, die gerade
    // durchs Gatter zieht. woelfe: die Wölfe, solange sie da sind; wolfAb:
    // in welchem Abschnitt sie zuletzt kamen, wolfZahl: wie viele es bisher
    // waren. adler: der Adler, solange er da ist; adlerAb wie beim Wolf.
    function neuerLauf(Wt) {
      weltBis(Wt, 1);
      const S = {
        W: Wt, tick: 0, ms: 0,
        hund: { x: 50, y: 12, vx: 0, vy: 0, tx: 50, ty: 12 },
        schafe: [], schafeBis: -1,
        schatten: K.SCH_START, gatter: 0, aus: false, verlust: null, ereignis: [],
        punkte: 0, tempo: 0, dicht: 0, uhrAb: 0, zug: null,
        woelfe: [], wolfAb: -1, wolfZahl: 0, verjagt: 0, adler: null, adlerAb: -1, abgewehrt: 0,
        // Die verlorenen Schafe, und woran; durch: wie viele Schafe mit der
        // Herde durch die Gatter kamen, herde: die Punkte dafür.
        verloren: [], weg: { wolf: 0, adler: 0, bach: 0, kante: 0, schatten: 0 }, durch: 0, herde: 0,
      };
      neueSchafe(S);
      return S;
    }

    // Ein Schaf: art 0 weiss, 1 schwarz, 2 Lamm; gt das letzte Gatter, durch
    // das es ist (die neuen grasen schon hinter dem ihres Abschnitts); dabei,
    // ob es schon zur Herde gehört (die neuen, sobald die Herde ihr Gatter
    // durchquert hat); zug,
    // mit welchem Gatter es zuletzt durchzog. Das schwarze zählt, wie lange es
    // getrieben wurde (tMs), bis es bockt (tBei); ankBis und ausBis: bis wann
    // es bimmelt und davonrennt, ex und ey wohin.
    function neueSchafe(S) {
      for (;;) {
        const s = S.schafeBis + 1;
        weltBis(S.W, s);
        const a = S.W.ab[s];
        if (a.y0 > S.schatten + K.VORAUS) return;
        for (const p of a.neu) {
          const id = S.schafe.length + 1;
          S.schafe.push({
            id, art: p.art || 0, x: p.x, y: p.y, vx: 0, vy: 0, angst: 0, fx: 0, fy: 0, neu: 0, gt: s, zug: 0, dabei: s <= S.gatter,
            tMs: 0, tN: 0, tBei: trotzBei(id, 0), ankBis: 0, ausBis: 0, ex: 0, ey: 0,
          });
        }
        S.schafeBis = s;
      }
    }
    const trotzBei = (id, n) => K.TROTZ_NACH + Math.round(rauschen(id * 13 + 5, n) * K.TROTZ_STREU);

    // Die Uhr des nächsten Gatters: wie lange sie läuft (ms), was sie zeigt.
    const uhrDauer = (g) => Math.min(K.TEMPO_DMAX, K.TEMPO_D0 + K.TEMPO_ZUG * (g - 1)) * 1000;
    function tempoRest(S) {
      const d = uhrDauer(S.gatter + 1), frist = d * K.TEMPO_FRIST;
      const t = S.ms - S.uhrAb;
      if (t <= frist) return K.TEMPO_MAX;
      const k = 1 - (t - frist) / (d - frist);
      return k > 0 ? K.TEMPO_MAX * k : 0;
    }
    const tempoPunkte = (S) => Math.ceil(tempoRest(S));

    // Wie dicht die Herde ist: Mitte, mittlerer Abstand davon (r) und das
    // Mass dafür (k, r geteilt durch die Wurzel der Zahl). Die Herde ist,
    // was gerade durchs Gatter zieht – sonst, was noch davor steht.
    function dichte(S) {
      let n = 0, cx = 0, cy = 0;
      const zg = S.zug ? S.zug.g : 0;
      for (const a of S.schafe) {
        if (zg ? a.zug !== zg : a.gt !== S.gatter) continue;
        n += 1; cx += a.x; cy += a.y;
      }
      if (!n) return { n: 0, x: 0, y: 0, r: 0, k: 0 };
      cx /= n; cy /= n;
      let q = 0;
      for (const a of S.schafe) {
        if (zg ? a.zug !== zg : a.gt !== S.gatter) continue;
        q += (a.x - cx) * (a.x - cx) + (a.y - cy) * (a.y - cy);
      }
      const r = Math.sqrt(q / n);
      return { n, x: cx, y: cy, r, k: r / Math.sqrt(n) };
    }
    function dichtPunkte(k) {
      const t = (K.DICHT_LOSE - k) / (K.DICHT_LOSE - K.DICHT_GUT);
      return Math.round(K.DICHT_MAX * (t < 0 ? 0 : t > 1 ? 1 : t));
    }

    // Wie weit ein Punkt von der Kante, vom Wasser, von der Wand ist – für
    // das sanfte Zurückweichen der Schafe und die Warnung im Bild.
    function randKraft(S, a, out) {
      out.x = 0; out.y = 0;
      if (a.x < R + K.WAND) out.x += K.K_WAND * (R + K.WAND - a.x) / K.WAND;
      if (a.x > W - R - K.WAND) out.x -= K.K_WAND * (a.x - (W - R - K.WAND)) / K.WAND;
      const ab = abschnittBei(S.W, a.y);
      if (ab.kante) {
        const u = kanteU(ab.kante, a.y);
        if (u >= 0) {
          const abst = uVon(ab.kante, a.x) - u;
          if (abst < K.WARN) out.x += (ab.kante.seite < 0 ? 1 : -1) * K.K_KANTE * (K.WARN - Math.max(0, abst)) / K.WARN;
        }
      }
      if (ab.bach && !inFurt(ab.bach, a.x)) {
        const d = a.y - bachY(ab.bach, a.x);
        const ad = d < 0 ? -d : d;
        if (ad < ab.bach.halb + K.WARN) out.y += (d < 0 ? -1 : 1) * K.K_WASSER * (ab.bach.halb + K.WARN - ad) / K.WARN;
      }
    }

    const tmp = { x: 0, y: 0 };
    // Im Wasser des Bachs? (Auch an der Furt – dort trägt die Strömung.)
    function imBach(ab, x, y) {
      if (!ab.bach) return false;
      const d = y - bachY(ab.bach, x);
      return d > -ab.bach.halb && d < ab.bach.halb;
    }

    // Die Herde (ohne die Schafe, die noch vorn grasen): wie viele, wo im
    // Mittel.
    function herdeIn(S) {
      let n = 0, mx = 0, my = 0;
      for (const a of S.schafe) if (a.dabei) { n += 1; mx += a.x; my += a.y; }
      if (!n) return { n: 0, x: W / 2, y: S.gatter * L, ganz: false };
      return { n, x: mx / n, y: my / n, ganz: true };
    }

    // Die Wölfe: Kommt die Herde in ihrem Abschnitt so weit, lauern sie am
    // Waldrand ein Stück vor ihr; dann jagen sie aufs nächste Schaf zu. Der
    // Hund vertreibt einen nur mit Ausdauer: Solange er nah ist, füllt sich
    // der Balken des Wolfs – auch schon, solange er lauert –, und erst wenn
    // er voll ist, flieht der Wolf. Bedrängt, weicht er dem Hund aus und
    // sucht einen Weg um ihn herum.
    function wolfSchritt(S, dt) {
      const H = S.hund;
      const s = S.gatter;
      if (s > S.wolfAb) {
        weltBis(S.W, s);
        const ab = S.W.ab[s];
        if (ab.woelfe.length) {
          const hd = herdeIn(S);
          if (hd.ganz && hd.y >= ab.woelfe[0].ya) {
            S.wolfAb = s;
            const y = Math.max(ab.y0 + 10, Math.min(ab.y1 - 12, hd.y + 12));
            const voll = Math.min(K.WOLF_VOLL_MAX, K.WOLF_VOLL0 + K.WOLF_VOLL_ZUG * Math.max(0, s - 1));
            ab.woelfe.forEach((wf) => {
              S.wolfZahl += 1;
              S.woelfe.push({
                id: S.wolfZahl, art: "lauert", s, seite: wf.seite, x: wf.seite < 0 ? -2.2 : W + 2.2, y: Math.min(ab.y1 - 6, y + (wf.dy || 0)), vx: 0, vy: 0,
                ab: S.ms, lauer: wf.lauer, balken: 0, voll, nah: false,
              });
              S.ereignis.push({ art: "wolf", wie: "lauert", id: S.wolfZahl });
            });
          }
        }
      }
      for (let k = S.woelfe.length - 1; k >= 0; k -= 1) {
        const w = S.woelfe[k];
        const hx = w.x - H.x, hy = w.y - H.y;
        const hd = Math.sqrt(hx * hx + hy * hy) + 1e-9;
        if (w.art !== "flieht") {
          w.nah = hd < K.WOLF_NAH;
          if (w.nah) w.balken += dt / w.voll;
          else w.balken = Math.max(0, w.balken - K.WOLF_SINK * dt);
          if (w.balken >= 1) {
            w.balken = 1;
            w.nah = false;
            w.art = "flieht";
            S.verjagt += 1;
            S.ereignis.push({ art: "wolf", wie: "flieht", id: w.id });
          }
        }
        if (w.art === "lauert") {
          if (S.ms - w.ab >= w.lauer) { w.art = "jagt"; S.ereignis.push({ art: "wolf", wie: "jagt", id: w.id }); }
          continue;
        }
        if (w.art === "flieht") {
          // Zurück in den Wald, so schnell er kann – vom Hund weg.
          let ux = w.seite + (hx / hd) * 0.6, uy = (hy / hd) * 0.6;
          const ul = Math.sqrt(ux * ux + uy * uy) + 1e-9;
          ux /= ul; uy /= ul;
          w.vx += (ux * K.WOLF_FLUCHT - w.vx) * 8 * dt;
          w.vy += (uy * K.WOLF_FLUCHT - w.vy) * 8 * dt;
          w.x += w.vx * dt; w.y += w.vy * dt;
          if (w.x < -14 || w.x > W + 14) S.woelfe.splice(k, 1);
          continue;
        }
        // Er jagt: aufs nächste Schaf der Herde zu.
        let a = null, bd = Infinity;
        for (const b of S.schafe) {
          if (!b.dabei) continue;
          const d = (b.x - w.x) * (b.x - w.x) + (b.y - w.y) * (b.y - w.y);
          if (d < bd) { bd = d; a = b; }
        }
        if (!a) continue;
        const dx = a.x - w.x, dy = a.y - w.y, d = Math.sqrt(dx * dx + dy * dy) + 1e-9;
        let ux = dx / d, uy = dy / d, v = K.WOLF_V;
        if (hd < K.WOLF_AUS) {
          // Der Hund ist ihm im Weg: weg von ihm und seitlich um ihn herum –
          // auf der Seite, auf der das Schaf liegt. Er duckt sich und wird
          // langsamer.
          const q = 1 - hd / K.WOLF_AUS;
          let px = -hy / hd, py = hx / hd;
          if (px * dx + py * dy < 0) { px = -px; py = -py; }
          ux += (hx / hd) * 1.5 * q + px * 1.3 * q;
          uy += (hy / hd) * 1.5 * q + py * 1.3 * q;
          const ul = Math.sqrt(ux * ux + uy * uy) + 1e-9;
          ux /= ul; uy /= ul;
          v *= 1 - 0.3 * q;
        }
        let ax = ux * v - w.vx, ay = uy * v - w.vy;
        const am = Math.sqrt(ax * ax + ay * ay), lim = K.WOLF_A * dt;
        if (am > lim) { ax *= lim / am; ay *= lim / am; }
        w.vx += ax; w.vy += ay;
        w.x += w.vx * dt; w.y += w.vy * dt;
        if (w.x < -6) { w.x = -6; if (w.vx < 0) w.vx = 0; }
        if (w.x > W + 6) { w.x = W + 6; if (w.vx > 0) w.vx = 0; }
      }
    }

    // Der Adler. Er kommt, sobald die Herde in seinem Abschnitt so weit ist,
    // und kreist über ihr; dann nimmt er das Schaf ins Auge, das am weitesten
    // von ihr weg ist, und stösst herab – sein Schatten zieht sich um das
    // Schaf zusammen. Steht dann der Hund dabei, dreht er ab. Gedreht wird
    // ohne Winkelfunktionen: ein Schritt quer, dann wieder auf Länge eins.
    // hoch: wie hoch er fliegt (1 kreisend, 0 beim Zugriff) – fürs Bild.
    const adlerStufe = (s) => Math.max(0, Math.min(1, (s - 4) / 10));
    function drehe(A, w) {
      const ux = A.ux - A.uy * w, uy = A.uy + A.ux * w;
      const l = Math.sqrt(ux * ux + uy * uy);
      A.ux = ux / l; A.uy = uy / l;
    }
    // Wen er ins Auge fasst: wer am weitesten von der Herde weg ist (nach
    // einem Wechsel nur, wer weit genug vom Hund weg ist). Solange ein Schaf
    // der Herde am Bach oder im Wasser steht, stösst er nicht herab (null) –
    // er kreist weiter, bis alle drüben sind.
    function amWasser(S, a) {
      const ab = abschnittBei(S.W, a.y);
      if (!ab.bach) return false;
      const d = a.y - bachY(ab.bach, a.x);
      return d > -ab.bach.halb - 8 && d < ab.bach.halb + 3;
    }
    function adlerZiel(S, ohne = null) {
      const hd = herdeIn(S);
      const H = S.hund, frei = K.ADLER_SCHUTZ + 6;
      let best = null, bd = -1;
      for (const a of S.schafe) if (a.dabei && amWasser(S, a)) return null;
      for (const a of S.schafe) {
        if (a === ohne || !a.dabei) continue;
        if (ohne && (a.x - H.x) * (a.x - H.x) + (a.y - H.y) * (a.y - H.y) < frei * frei) continue;
        const d = (a.x - hd.x) * (a.x - hd.x) + (a.y - hd.y) * (a.y - hd.y);
        if (d > bd) { bd = d; best = a; }
      }
      return best;
    }
    // Er fasst ein Schaf ins Auge: Von dort, wo er gerade ist, zieht sich der
    // Kreis darum zusammen.
    function adlerZielt(S, A, a, warn) {
      A.art = "zielt";
      A.ziel = a;
      A.ab = S.ms;
      A.warn = warn;
      A.schrie = false;
      A.frueh = false;
      const ex = A.x - a.x, ey = A.y - a.y, el = Math.sqrt(ex * ex + ey * ey);
      if (el > 1e-6) { A.ux = ex / el; A.uy = ey / el; }
      A.r0 = el < K.ADLER_R ? K.ADLER_R : el;
      A.r = A.r0;
    }
    function adlerSchritt(S, dt) {
      const s = S.gatter;
      if (!S.adler && s > S.adlerAb) {
        weltBis(S.W, s);
        const ab = S.W.ab[s];
        if (ab.adler) {
          const hd = herdeIn(S);
          if (hd.ganz && hd.y >= ab.adler.ya) {
            S.adlerAb = s;
            const st = adlerStufe(s);
            S.adler = {
              art: "kommt", s, ab: S.ms, x: hd.x + 30, y: hd.y + 70, ux: -1, uy: 0, cx: hd.x, cy: hd.y, r: K.ADLER_R, r0: K.ADLER_R, hoch: 1,
              versuch: 0, ziel: null, schrie: false, warn0: K.ADLER_WARN0 + (K.ADLER_WARN1 - K.ADLER_WARN0) * st, warn: 0,
              kreis: K.ADLER_KREIS0 + (K.ADLER_KREIS1 - K.ADLER_KREIS0) * st,
            };
            S.ereignis.push({ art: "adler", wie: "kommt" });
          }
        }
      }
      const A = S.adler;
      if (!A) return;
      // Wen er packen wollte, ist im selben Augenblick anders verloren
      // gegangen: Er zieht ab.
      if (A.art === "packt") { A.art = "zieht"; A.ab = S.ms; A.ziel = null; }
      const t = S.ms - A.ab;
      const hd = herdeIn(S);
      const kz = 3 * dt > 1 ? 1 : 3 * dt;
      if (hd.n) { A.cx += (hd.x - A.cx) * kz; A.cy += (hd.y - A.cy) * kz; }
      // Wen er im Auge hatte, ist anders verloren gegangen: wieder kreisen.
      if (A.art === "zielt" && !S.schafe.includes(A.ziel)) { A.art = "kreist"; A.ab = S.ms; A.ziel = null; return; }
      if (A.art === "kommt" || A.art === "kreist") {
        // Die Herde ist durchs Gatter: Er gibt auf.
        if (S.gatter > A.s) { A.art = "zieht"; A.ab = S.ms; S.ereignis.push({ art: "adler", wie: "zieht" }); return; }
        drehe(A, K.ADLER_W * dt);
        const tx = A.cx + A.ux * K.ADLER_R, ty = A.cy + A.uy * K.ADLER_R;
        const k = A.art === "kommt" ? (4 * dt > 1 ? 1 : 4 * dt) : (6 * dt > 1 ? 1 : 6 * dt);
        A.x += (tx - A.x) * k; A.y += (ty - A.y) * k;
        A.hoch += (1 - A.hoch) * kz;
        if (A.art === "kommt" && t >= K.ADLER_KOMMT) { A.art = "kreist"; A.ab = S.ms; }
        else if (A.art === "kreist" && t >= (A.versuch ? K.ADLER_PAUSE : A.kreis)) {
          const a = adlerZiel(S);
          if (!a) return;
          adlerZielt(S, A, a, A.warn0);
          S.ereignis.push({ art: "adler", wie: "zielt", schaf: a });
        }
        return;
      }
      if (A.art === "zielt") {
        const a = A.ziel;
        const k = t / A.warn > 1 ? 1 : t / A.warn;
        drehe(A, K.ADLER_W * 1.6 * dt);
        A.r = A.r0 * (1 - k);
        A.x = a.x + A.ux * A.r; A.y = a.y + A.uy * A.r;
        A.hoch = 1 - 0.85 * k;
        if (!A.schrie && t >= A.warn - K.ADLER_SCHREI) { A.schrie = true; S.ereignis.push({ art: "adler", wie: "schrei", schaf: a }); }
        const H = S.hund;
        const dx = H.x - a.x, dy = H.y - a.y;
        const nah = dx * dx + dy * dy < K.ADLER_SCHUTZ * K.ADLER_SCHUTZ;
        if (!nah) A.frueh = false;
        if (nah && t < A.warn - K.ADLER_FENSTER) {
          // Zu früh: Er nimmt ein anderes ins Auge und stösst gleich herab.
          // Gibt es keines weit genug vom Hund, bleibt er bei diesem – und
          // lässt sich von einem Hund, der schon dasteht, nicht schrecken:
          // Abwehren kann ihn nur, wer im letzten Augenblick dazukommt.
          const b = adlerZiel(S, a);
          if (b) {
            adlerZielt(S, A, b, K.ADLER_NOCHMAL);
            S.ereignis.push({ art: "adler", wie: "wechselt", schaf: b, vorher: a });
            return;
          }
          A.frueh = true;
        } else if (nah && !A.frueh) {
          // Im letzten Augenblick dazugekommen: Er dreht ab.
          A.versuch += 1;
          S.abgewehrt += 1;
          A.ziel = null;
          A.ab = S.ms;
          A.art = "kreist";
          S.ereignis.push({ art: "adler", wie: "abgewehrt", schaf: a });
          return;
        }
        if (k >= 1) {
          A.art = "packt";
          S.ereignis.push({ art: "adler", wie: "packt", schaf: a });
        }
        return;
      }
      if (A.art === "zieht") {
        // Davon, hoch und hangauf.
        A.hoch += (1.6 - A.hoch) * kz;
        drehe(A, K.ADLER_W * 0.5 * dt);
        A.x += A.ux * 20 * dt; A.y += 45 * dt;
        if (t >= K.ADLER_ZIEHT) S.adler = null;
      }
    }

    // Das schwarze Schaf bockt: wohin es davonrennt – weg vom Gatter und zur
    // Seite, aber nie zur Kante hin und nicht in die Wand.
    function trotzRichtung(S, a) {
      weltBis(S.W, S.gatter);
      const ab = S.W.ab[S.gatter];
      const gt = ab.gatter;
      let ux = a.x - gt.mitte, uy = a.y - gt.y;
      const ul = Math.sqrt(ux * ux + uy * uy) + 1e-9;
      ux /= ul; uy /= ul;
      let sg = a.x < 50 ? -1 : 1;
      if (rauschen(a.id * 7 + 3, a.tN) < 0.35) sg = -sg;
      const hier = abschnittBei(S.W, a.y);
      if (hier.kante && hier.kante.seite === sg) sg = -sg;
      if (a.x < 16) sg = 1; else if (a.x > W - 16) sg = -1;
      let ex = sg + ux * 0.7, ey = uy * 0.7;
      const el = Math.sqrt(ex * ex + ey * ey) + 1e-9;
      a.ex = ex / el; a.ey = ey / el;
    }

    // Ein Schritt. tx, ty: wohin der Hund will (nur an den Zählpunkten des
    // Fingers – sonst bleibt das alte Ziel).
    function schritt(S, tx, ty) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const dt = DT;
      const H = S.hund;
      if (tx !== undefined) { H.tx = tx; H.ty = ty; }

      // Der Hund folgt dem Ziel auf dem Fuss: Bis der Finger das nächste Mal
      // zählt (in EIN Schritten), ist er dort – genau so schnell, wie der
      // Finger zog, gleichmässig, höchstens V_HUND. Kein Anlauf, kein
      // Nachlaufen: Der Finger soll nicht nachgreifen müssen.
      {
        const dx = H.tx - H.x, dy = H.ty - H.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const bis = (K.EIN - (S.tick % K.EIN)) * dt;
        const will = d < 1e-6 ? 0 : Math.min(K.V_HUND, d / bis) / d;
        H.vx = dx * will; H.vy = dy * will;
        H.x += H.vx * dt; H.y += H.vy * dt;
        const ab = abschnittBei(S.W, H.y);
        // Im Bach treibt ihn die Strömung ein wenig ab.
        if (imBach(ab, H.x, H.y)) { H.x += ab.bach.sx * K.STROM_HUND * dt; H.y += ab.bach.sy * K.STROM_HUND * dt; }
        if (H.x < K.R_HUND) { H.x = K.R_HUND; H.vx = 0; }
        if (H.x > W - K.R_HUND) { H.x = W - K.R_HUND; H.vx = 0; }
        // Über den Abgrund springt er nicht.
        if (ab.kante) {
          const u = kanteU(ab.kante, H.y);
          if (u >= 0 && uVon(ab.kante, H.x) < u + K.R_HUND) {
            H.x = ab.kante.seite < 0 ? u + K.R_HUND : W - u - K.R_HUND;
            H.vx = 0;
          }
        }
      }

      neueSchafe(S);
      wolfSchritt(S, dt);
      adlerSchritt(S, dt);
      const sch = S.schafe, N = sch.length;
      const RN2 = K.R_NACHBAR * K.R_NACHBAR;
      const jaeger = S.woelfe.filter((w) => w.art === "jagt");
      const geduckt = S.adler && S.adler.art === "zielt" ? S.adler.ziel : null;
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        let fx = 0, fy = 0, angst = 0;
        // Hat der Adler es im Auge, duckt es sich und bleibt stehen – es hört
        // weder auf den Hund noch auf die Herde.
        if (a === geduckt) {
          randKraft(S, a, tmp);
          a.fx = -a.vx * 10 + tmp.x; a.fy = -a.vy * 10 + tmp.y;
          a.neu = 1;
          continue;
        }
        // Bockt das schwarze Schaf, hört es weder auf den Hund noch auf die
        // Herde: Erst steht es und bimmelt, dann rennt es davon.
        if (a.ankBis > S.ms || a.ausBis > S.ms) {
          const v = a.ankBis > S.ms ? 0 : K.TROTZ_V;
          fx = (a.ex * v - a.vx) * 8;
          fy = (a.ey * v - a.vy) * 8;
          randKraft(S, a, tmp);
          a.fx = fx + tmp.x; a.fy = fy + tmp.y;
          a.neu = Math.max(0, a.angst - K.ANGST_ZERFALL * dt);
          continue;
        }
        const hx = a.x - H.x, hy = a.y - H.y;
        const hd = Math.sqrt(hx * hx + hy * hy) + 1e-9;
        if (hd < K.R_FLUCHT) {
          angst = 1 - hd / K.R_FLUCHT;
          fx += (hx / hd) * K.K_FLUCHT * angst;
          fy += (hy / hd) * K.K_FLUCHT * angst;
        }
        // Vor dem Wolf fliehen sie auch – erst, wenn er nah ist.
        for (const wolf of jaeger) {
          const wx = a.x - wolf.x, wy = a.y - wolf.y;
          const wd = Math.sqrt(wx * wx + wy * wy) + 1e-9;
          if (wd < K.R_WOLF) {
            const k = 1 - wd / K.R_WOLF;
            fx += (wx / wd) * K.K_WOLF * k;
            fy += (wy / wd) * K.K_WOLF * k;
            if (k > angst) angst = k;
          }
        }
        let n = 0, cx = 0, cy = 0, vx = 0, vy = 0, sx = 0, sy = 0, nAngst = 0;
        for (let j = 0; j < N; j += 1) {
          if (j === i) continue;
          const b = sch[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > RN2) continue;
          const d = Math.sqrt(d2) + 1e-9;
          n += 1; cx += b.x; cy += b.y; vx += b.vx; vy += b.vy;
          if (b.angst > nAngst) nAngst = b.angst;
          if (d < K.ABSTAND) {
            const f = K.K_ABSTAND * (1 - d / K.ABSTAND);
            sx -= (dx / d) * f; sy -= (dy / d) * f;
          }
        }
        const A = a.angst > angst ? a.angst : angst;
        if (n) {
          cx /= n; cy /= n; vx /= n; vy /= n;
          const kz = K.K_ZUSAMMEN + K.K_ZUSAMMEN_ANGST * A;
          fx += (cx - a.x) * kz; fy += (cy - a.y) * kz;
          const kg = K.K_GLEICH * (0.3 + A);
          fx += (vx - a.vx) * kg; fy += (vy - a.vy) * kg;
        }
        fx += sx; fy += sy;
        // In Ruhe grast es und schlendert ein wenig.
        const k = Math.floor(S.tick / 64);
        const ruhe = 1 - (A > 1 ? 1 : A);
        fx += (rauschen(a.id, k) * 2 - 1) * K.WANDERN * ruhe;
        fy += (rauschen(a.id + 7919, k) * 2 - 1) * K.WANDERN * ruhe;
        randKraft(S, a, tmp);
        fx += tmp.x; fy += tmp.y;
        a.fx = fx; a.fy = fy;
        a.neu = Math.max(angst, a.angst - K.ANGST_ZERFALL * dt, nAngst * K.ANGST_ANSTECKUNG);
      }
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        const schreck = a.neu > 0.45 && a.angst <= 0.45;
        a.angst = a.neu;
        if (schreck) S.ereignis.push({ art: "schreck", schaf: a });
        a.vx += a.fx * dt; a.vy += a.fy * dt;
        const st = a.angst * 2 > 1 ? 1 : a.angst * 2;
        const reib = K.REIB_RUHE + (K.REIB_ANGST - K.REIB_RUHE) * st;
        const bockt = a.ankBis > S.ms || a.ausBis > S.ms;
        if (!bockt && a !== geduckt) { a.vx *= 1 - reib * dt; a.vy *= 1 - reib * dt; }
        const ab = abschnittBei(S.W, a.y);
        let vmax = bockt ? K.TROTZ_V : K.V_RUHE + (K.V_FLUCHT - K.V_RUHE) * (a.angst * 2.2 > 1 ? 1 : a.angst * 2.2);
        if (a.art === 2) vmax *= K.LAMM_V;
        const nass = imBach(ab, a.x, a.y);
        if (ab.bach && inFurt(ab.bach, a.x) && Math.abs(a.y - bachY(ab.bach, a.x)) < ab.bach.halb + 1) vmax *= 0.85;
        const v = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
        if (v > vmax) { a.vx *= vmax / v; a.vy *= vmax / v; }
        a.x += a.vx * dt; a.y += a.vy * dt;
        // Im Wasser trägt die Strömung es bachab.
        if (nass) { a.x += ab.bach.sx * dt; a.y += ab.bach.sy * dt; }
      }
      // Sie drängen sich, aber sie überlappen nicht.
      const D2 = 2 * R * 0.92;
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        for (let j = i + 1; j < N; j += 1) {
          const b = sch[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= D2 * D2) continue;
          const d = Math.sqrt(d2) + 1e-9;
          const sch2 = (D2 - d) / 2;
          a.x -= (dx / d) * sch2; a.y -= (dy / d) * sch2;
          b.x += (dx / d) * sch2; b.y += (dy / d) * sch2;
        }
      }
      // Wände, Felsen und Zäune.
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        if (a.x < R) { a.x = R; if (a.vx < 0) a.vx = 0; }
        if (a.x > W - R) { a.x = W - R; if (a.vx > 0) a.vx = 0; }
        const s0 = Math.max(0, Math.floor(a.y / L));
        for (let s = Math.max(0, s0 - 1); s <= s0 + 1; s += 1) {
          weltBis(S.W, s);
          const ab = S.W.ab[s];
          for (const st of ab.steine) {
            const dx = a.x - st.x, dy = a.y - st.y;
            const min = st.r + R;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2) + 1e-9;
            a.x = st.x + (dx / d) * min; a.y = st.y + (dy / d) * min;
            const vn = (a.vx * dx + a.vy * dy) / d;
            if (vn < 0) { a.vx -= (vn * dx) / d; a.vy -= (vn * dy) / d; }
          }
          zaun(S, a, ab.gatter, ab.g);
        }
      }
      // Durchs Gatter: Wer als Erstes der Herde durch ist, beginnt den Zug –
      // ab da wird gemessen, wie dicht sie hindurchzieht. (Ein neues Schaf,
      // das hinter einem offenen Gatter hinunterschlendert, gehört wieder
      // zur Herde davor.)
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        if (a.y > (a.gt + 1) * L) {
          if (a.gt === S.gatter && !S.zug) {
            S.zug = { g: S.gatter + 1, n: 0, summe: 0 };
            for (const b of sch) if (b.gt === S.gatter) b.zug = S.zug.g;
          }
          a.gt += 1;
        } else if (a.gt > S.gatter && a.y < a.gt * L) a.gt -= 1;
      }
      if (S.zug) {
        const d = dichte(S);
        S.zug.n += 1;
        S.zug.summe += d.k;
      }
      // Das schwarze Schaf: Wird es getrieben, bockt es nach einer Weile –
      // nie im Wasser, nie nah an einer Gefahr, und es hört auf, sobald es
      // einer zu nahe kommt.
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        if (a.art !== 1) continue;
        if (a.ausBis > S.ms) {
          if (a.ankBis <= S.ms && gefahrVon(S, a) > 0.25) a.ausBis = S.ms;
          continue;
        }
        const hx = a.x - H.x, hy = a.y - H.y;
        if (a.gt !== S.gatter || hx * hx + hy * hy > K.TROTZ_NAH * K.TROTZ_NAH) continue;
        if (imBach(abschnittBei(S.W, a.y), a.x, a.y) || gefahrVon(S, a) > 0.1) continue;
        a.tMs += K.TAKT_MS;
        if (a.tMs < a.tBei) continue;
        trotzRichtung(S, a);
        a.tMs = 0;
        a.tN += 1;
        a.tBei = trotzBei(a.id, a.tN);
        a.ankBis = S.ms + K.TROTZ_ANK;
        a.ausBis = a.ankBis + K.TROTZ_AUS;
        S.ereignis.push({ art: "trotz", schaf: a });
      }
      // Verloren? Wer verloren ist, fehlt ab jetzt – die Runde geht weiter,
      // solange noch eines in der Herde ist. Ein Wolf schleppt seines in den
      // Wald, der Adler trägt seines davon: Beide sind danach fort.
      let tief = Infinity, nahm = false;
      for (let i = N - 1; i >= 0; i -= 1) {
        const a = sch[i];
        const ab = abschnittBei(S.W, a.y);
        let art = "";
        if (ab.kante) {
          const u = kanteU(ab.kante, a.y);
          if (u >= 0 && uVon(ab.kante, a.x) < u - 1.2) art = "kante";
        }
        if (!art && ab.bach && !inFurt(ab.bach, a.x) && Math.abs(a.y - bachY(ab.bach, a.x)) < ab.bach.halb - 1.2) art = "bach";
        if (!art && a.y < S.schatten) {
          // Der Schatten nimmt sich nur eines auf einmal.
          if (nahm) { if (a.y < tief) tief = a.y; continue; }
          art = "schatten";
          nahm = true;
        }
        let wolf = null;
        for (const w of a.dabei ? jaeger : []) {
          if (art) break;
          const dx = a.x - w.x, dy = a.y - w.y;
          if (dx * dx + dy * dy < K.WOLF_BISS * K.WOLF_BISS) { art = "wolf"; wolf = w; }
        }
        if (!art && S.adler && S.adler.art === "packt" && S.adler.ziel === a) art = "adler";
        if (!art) { if (a.y < tief) tief = a.y; continue; }
        sch.splice(i, 1);
        const v = { art, schaf: a, x: a.x, y: a.y, vx: a.vx, vy: a.vy, ms: S.ms, wolf: wolf ? { x: wolf.x, y: wolf.y, seite: wolf.seite, id: wolf.id } : null, adler: null };
        if (wolf) jaeger.splice(jaeger.indexOf(wolf), 1), S.woelfe.splice(S.woelfe.indexOf(wolf), 1);
        if (art === "adler") { v.adler = { x: S.adler.x, y: S.adler.y, ux: S.adler.ux, uy: S.adler.uy }; S.adler = null; }
        S.verloren.push(v);
        S.weg[art] += 1;
        S.ereignis.push({ art: "verlust", wie: art, v });
      }
      if (nahm) S.schatten -= K.SCH_RUECK;
      // Vorbei ist es, wenn keines mehr in der Herde ist.
      if (S.verloren.length && !sch.some((a) => a.dabei)) {
        S.aus = true;
        S.verlust = S.verloren[S.verloren.length - 1];
        S.ereignis.push({ art: "aus", wie: S.verlust.art });
      }
      // Ein Gatter ist geschafft, sobald das letzte Schaf der Herde durch ist
      // – dann fällt es hinter ihr zu. Es zählt, wie viele Schafe es sind,
      // was die Uhr zeigt, und dazu die dichte Herde. Die Schafe, die hinter
      // dem Gatter grasen, gehören nun dazu.
      while (!S.aus && tief > (S.gatter + 1) * L + R + 0.5) {
        const g = S.gatter + 1;
        const tempo = tempoPunkte(S);
        const k = S.zug && S.zug.g === g && S.zug.n ? S.zug.summe / S.zug.n : K.DICHT_LOSE;
        const dicht = dichtPunkte(k);
        let n = 0;
        for (const a of sch) if (a.dabei) n += 1;
        const herde = n * K.SCHAF_PUNKTE;
        S.gatter = g;
        S.punkte += tempo + dicht + herde;
        S.tempo += tempo;
        S.dicht += dicht;
        S.herde += herde;
        S.durch += n;
        S.uhrAb = S.ms;
        S.zug = null;
        for (const a of sch) if (a.gt <= g) a.dabei = true;
        S.ereignis.push({ art: "gatter", g, tempo, dicht, k, schafe: n, herde });
      }
      const t = S.ms / 1000;
      const v = Math.min(K.SCH_VMAX, K.SCH_V0 + K.SCH_A * t);
      S.schatten = Math.max(S.schatten + v * dt, tief - K.SCH_FERN);
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
    }

    // Der Zaun mit dem Gatter: Durch die Öffnung geht es, solange das Gatter
    // offen ist; die Pfosten runden die Ecken.
    function zaun(S, a, gt, g) {
      const offen = g > S.gatter;
      const dy = a.y - gt.y;
      const lim = R + 0.5;
      if (dy > -lim - 1 && dy < lim + 1 && offen) {
        for (const px of [gt.a, gt.b]) {
          const ex = a.x - px, ey = dy;
          const min = K.PFOSTEN + R;
          const d2 = ex * ex + ey * ey;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) + 1e-9;
            a.x = px + (ex / d) * min; a.y = gt.y + (ey / d) * min;
            const vn = (a.vx * ex + a.vy * ey) / d;
            if (vn < 0) { a.vx -= (vn * ex) / d; a.vy -= (vn * ey) / d; }
          }
        }
      }
      const dy2 = a.y - gt.y;
      if (dy2 <= -lim || dy2 >= lim) return;
      if (offen && a.x > gt.a && a.x < gt.b) return;
      // Von welcher Seite kam es?
      const vorher = a.y - a.vy * DT;
      const hart = a.vy < 0 ? -a.vy : a.vy;
      if (vorher < gt.y) { a.y = gt.y - lim; if (a.vy > 0) a.vy = 0; } else { a.y = gt.y + lim; if (a.vy < 0) a.vy = 0; }
      if (hart > 10) S.ereignis.push({ art: "zaun", x: a.x, y: gt.y, v: hart });
    }

    // Wie nah ein Schaf an einer Gefahr ist: 0 sicher, 1 gleich verloren – für
    // die Warnung im Bild.
    function gefahrVon(S, a) {
      let g = Math.max(0, 1 - (a.y - S.schatten) / 14);
      const ab = abschnittBei(S.W, a.y);
      if (ab.kante) {
        const u = kanteU(ab.kante, a.y);
        if (u >= 0) g = Math.max(g, 1 - (uVon(ab.kante, a.x) - u) / 7);
      }
      if (ab.bach && !inFurt(ab.bach, a.x)) g = Math.max(g, 1 - (Math.abs(a.y - bachY(ab.bach, a.x)) - ab.bach.halb) / 6);
      // In der Furt: je näher die Strömung es an ihren Rand trägt.
      else if (imBach(ab, a.x, a.y)) g = Math.max(g, 1 - Math.min(a.x - ab.bach.fa, ab.bach.fb - a.x) / 5);
      for (const w of S.woelfe) {
        if (w.art === "jagt") g = Math.max(g, 1 - (Math.sqrt((a.x - w.x) * (a.x - w.x) + (a.y - w.y) * (a.y - w.y)) - K.WOLF_BISS) / 14);
      }
      const A = S.adler;
      if (A && A.art === "zielt" && A.ziel === a) g = Math.max(g, 0.3 + 0.7 * Math.min(1, (S.ms - A.ab) / A.warn));
      return Math.max(0, Math.min(1, g));
    }

    return {
      K, DT, neueWelt, weltBis, abschnittBei, neuerLauf, schritt, kanteU, uVon, bachY, inFurt, imBach, gefahrVon, rauschen,
      dichte, dichtPunkte, tempoRest, tempoPunkte, uhrDauer, herdeIn,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der Pilot: ein Hütehund, der weiss, was er tut. Er sammelt ein, was
  // abseits steht, und treibt die Herde von hinten aufs nächste Ziel – das
  // Gatter, die Furt, um Felsen herum, und an der Kante von der Kante weg.
  // Für die Vorführung und die Prüfskripte.
  function pilotBauen(kern, o = {}) {
    const NAH = o.nah ?? 0.75, RAND = o.rand ?? 0.3;
    const O = o;
    const { K } = kern;
    const { W, L } = K;
    const pilotNeu = (o = {}) => ({ ...o });
    function ziel(S) {
      const sch = S.schafe;
      const g = S.gatter + 1;
      const gy = g * L;
      kern.weltBis(S.W, g);
      const ab = S.W.ab[g - 1];
      // Die Wölfe: der drängendste zuerst (wer schon halb vertrieben ist,
      // wird fertig vertrieben) – sofort hin, solange er lauert, dorthin, wo
      // er aus dem Wald kommt, und dranbleiben, bis sein Balken voll ist.
      let wolf = null, wt = Infinity;
      for (const w of S.woelfe) {
        if (w.art === "flieht") continue;
        let dmin = Infinity;
        for (const a of sch) dmin = Math.min(dmin, Math.hypot(a.x - w.x, a.y - w.y));
        let t = ((dmin - K.WOLF_BISS) / K.WOLF_V) * 1000 - w.balken * 1500;
        if (w.art === "lauert") t += w.lauer - (S.ms - w.ab);
        if (t < wt) { wt = t; wolf = w; }
      }
      // Der Adler hat ein Schaf im Auge (es duckt sich und bleibt stehen):
      // Der Hund wartet draussen vor dem Kreis und kommt erst im letzten
      // Augenblick dazu (zu früh nimmt er ein anderes) – vor dem Wolf, wenn
      // er gleich zustösst.
      const A = S.adler;
      if (A && A.art === "zielt") {
        const rest = A.warn - (S.ms - A.ab);
        if (!wolf || rest < 900 || rest < wt) {
          // Von der Seite her, auf der der Hund schon ist – nie mitten
          // durch den Kreis.
          const a = A.ziel, H = S.hund;
          let ux = H.x - a.x, uy = H.y - a.y;
          const l = Math.hypot(ux, uy);
          if (l < 1) { ux = 0; uy = -1; } else { ux /= l; uy /= l; }
          const weit = rest <= (O.adlerLos ?? K.ADLER_FENSTER - 60) ? 3.5 : K.ADLER_SCHUTZ + 5;
          return { x: Math.max(1, Math.min(W - 1, a.x + ux * weit)), y: a.y + uy * weit };
        }
      }
      if (wolf) return { x: Math.max(1, Math.min(W - 1, wolf.x)), y: wolf.y };
      const herde = sch.filter((a) => a.y < gy + 3);
      if (!herde.length) return { x: S.hund.x, y: S.hund.y };
      let gx = 0, gyy = 0;
      for (const a of herde) { gx += a.x; gyy += a.y; }
      gx /= herde.length; gyy /= herde.length;
      // Wohin die Herde soll – und wie sanft (vor der Furt und im Gatter
      // drängt er weniger, damit niemand seitlich ausweicht).
      let T = { x: ab.gatter.mitte, y: gy + 16 };
      let sanft = 0;
      if (gyy < gy - 24) T = { x: ab.gatter.mitte, y: gy - 6 };
      else sanft = 0.3;
      const b = ab.bach;
      if (b) {
        const unten = herde.filter((a) => a.y < kern.bachY(b, a.x) + b.halb + 2);
        if (unten.length) {
          const yc = kern.bachY(b, b.f);
          const uy = unten.reduce((s, a) => s + a.y, 0) / unten.length;
          const ux = unten.reduce((s, a) => s + a.x, 0) / unten.length;
          // Die Strömung trägt bachab: Er setzt ein Stück bachauf an und
          // treibt die Herde zügig schräg gegen die Strömung hinüber.
          const fw = b.fb - b.fa;
          const fx = b.f - b.fl * Math.min(fw * (O.furtAuf ?? 0.25), b.strom * (O.stromAuf ?? 1.4));
          if (uy < yc - 16 || Math.abs(ux - fx) > fw * 0.3) {
            T = { x: fx, y: Math.min(yc - 12, uy + 30) };
            sanft = uy > yc - 36 ? 0.6 : 0;
          } else {
            T = { x: fx - b.fl * b.strom * (O.quer ?? 0), y: yc + b.halb + 18 };
            sanft = O.sanft ?? 1;
          }
        }
      }
      if (ab.kante && gyy < ab.kante.yb - 4) {
        const rand = ab.kante.tiefst + 18;
        if (ab.kante.seite < 0) T.x = Math.max(T.x, rand); else T.x = Math.min(T.x, W - rand);
      }
      // Ein Fels im Weg: daneben vorbei.
      for (const st of ab.steine) {
        const dx = T.x - gx, dy = T.y - gyy;
        const l2 = dx * dx + dy * dy || 1;
        const k = Math.max(0, Math.min(1, ((st.x - gx) * dx + (st.y - gyy) * dy) / l2));
        const px = gx + dx * k, py = gyy + dy * k;
        if (Math.hypot(st.x - px, st.y - py) < st.r + 9 && k > 0.05 && k < 0.95) {
          const seite = st.x > 50 ? -1 : 1;
          T = { x: st.x + seite * (st.r + 14), y: st.y };
        }
      }
      // Wer ist am weitesten weg, wer in Gefahr?
      const n = herde.length;
      const fN = K.R * 2.3 * Math.sqrt(n) + 5;
      let weit = null, wd = 0, not = null, nd = 0;
      for (const a of herde) {
        const d = Math.hypot(a.x - gx, a.y - gyy);
        if (d > wd) { wd = d; weit = a; }
        const gef = kern.gefahrVon(S, a);
        if (gef > nd) { nd = gef; not = a; }
      }
      // Wer steht am Zaun, aber nicht vor der Öffnung? Der Äusserste zuerst.
      let stau = null, sd = 0;
      for (const a of herde) {
        if (a.y > gy - 9 && a.y < gy && (a.x < ab.gatter.a + 1 || a.x > ab.gatter.b - 1)) {
          const d = Math.abs(a.x - ab.gatter.mitte);
          if (d > sd) { sd = d; stau = a; }
        }
      }
      const H = S.hund;
      let ziel;
      if (not && nd > 0.35) {
        // Zwischen das Schaf und die Gefahr.
        const ab2 = kern.abschnittBei(S.W, not.y);
        let ux = gx - not.x, uy = gyy - not.y;
        if (not.y - S.schatten < 14) { ux = 0; uy = 1; } else if (ab2.kante && kern.kanteU(ab2.kante, not.y) >= 0) { ux = ab2.kante.seite < 0 ? 1 : -1; uy = 0.3; } else if (ab2.bach) { uy = not.y < kern.bachY(ab2.bach, not.x) ? -1 : 1; ux = (ab2.bach.f - not.x) * 0.02; }
        const l = Math.hypot(ux, uy) || 1;
        ziel = { x: not.x - (ux / l) * K.R_FLUCHT * 0.55, y: not.y - (uy / l) * K.R_FLUCHT * 0.55 };
      } else if (stau) {
        // Am Zaun neben der Öffnung: von aussen her zur Öffnung schieben.
        const sg = stau.x > ab.gatter.mitte ? 1 : -1;
        ziel = { x: stau.x + sg * 11, y: stau.y - 5 };
      } else if (wd > fN) {
        const ux = weit.x - gx, uy = weit.y - gyy, l = Math.hypot(ux, uy) || 1;
        ziel = { x: weit.x + (ux / l) * K.R_FLUCHT * 0.5, y: weit.y + (uy / l) * K.R_FLUCHT * 0.5 };
      } else {
        const ux = gx - T.x, uy = gyy - T.y, l = Math.hypot(ux, uy) || 1;
        const abst = Math.min(wd, fN) * NAH + K.R_FLUCHT * (RAND + 0.22 * sanft);
        ziel = { x: gx + (ux / l) * abst, y: gyy + (uy / l) * abst };
      }
      // Nicht mitten durch die Herde: aussen herum.
      const rad = Math.min(wd, fN) + 5;
      const hx = H.x - gx, hy = H.y - gyy, zx = ziel.x - gx, zy = ziel.y - gyy;
      const hl = Math.hypot(hx, hy), zl = Math.hypot(zx, zy);
      if (hl > 1 && zl > 1) {
        const cos = (hx * zx + hy * zy) / (hl * zl);
        if (cos < 0.2) {
          const w = Math.atan2(hy, hx);
          const kreuz = hx * zy - hy * zx;
          const w2 = w + (kreuz > 0 ? 1 : -1) * 0.9;
          const r = Math.max(rad + 6, Math.min(hl, rad + 14));
          ziel = { x: gx + Math.cos(w2) * r, y: gyy + Math.sin(w2) * r };
        }
      }
      return { x: Math.max(1, Math.min(W - 1, ziel.x)), y: ziel.y };
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const { W, L, R } = K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1600;          // so lange sieht man das letzte Schaf gehen, bevor die Tafel kommt
  // Der Finger als Touchpad: So viel weiter als der Finger auf dem Bild zieht
  // das Ziel des Hundes – eins zu eins: Der Hund geht genau so weit und so
  // schnell wie der Finger. (1,5 liess den Hund davonziehen, und der Finger
  // musste nachgreifen.) Die Maus bleibt, wo sie zeigt.
  const TOUCHPAD = 1;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.huetehund", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns: Alp, Herde, Hund, Schatten
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der das letzte Schaf verloren ging
    dauer: 0,               // die Spielzeit (ms), zu der es verloren ging
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    kam: 0,                 // der untere Bildrand auf der Alp
    // Wohin der Hund will, wie die Aufzeichnung es hält: halbe Einheiten, c 1
    // solange der Finger liegt.
    ziel: { a: 100, b: 24, c: 0 },
    zu: [],                 // je Gatter: wann es zufiel (Bildzeit)
    klappe: [],             // je Gatter: ob es schon eingeschnappt ist
    anzeigen: [],           // über dem Gatter: was es gebracht hat (Tempo, dichte Herde)
    herdeBild: { x: 50, y: 30, r: 8, t: 0, sicht: 0 },  // der Ring um die Herde, weich nachgeführt
    woelfeBild: new Map(),  // je Wolf: Blickrichtung, Schritt, Balken, seit wann er lauert (Bildzeit)
    adlerBild: { schlag: 0, w: 0, px: 0, py: 0, schrei: -9 },  // der Adler: Flügelschlag, Flugrichtung, wann er schrie
    zaehler: { n: 0, weniger: -9, mehr: -9 },  // die Herde oben links: wie viele, wann sie kleiner, wann grösser wurde
    worte: [],              // kurze Worte im Bild: «zu früh», «abgewehrt», «verjagt»
    uhrZuletzt: 10,         // was die Uhr zuletzt zeigte – sie zuckt, wenn sie springt
    uhrZuck: -9,
    losZeit: 0,             // wann die Runde losging (Bildzeit) – die Uhr blendet sich ein
    band: 0,                // wie sichtbar «verbunden» ist (Finger liegt, Maus im Bild): 0 bis 1
    teile: [],             // Gischt, Nebel, Kies, Staub, Funken, Rauch
    stoss: 0,
    verluste: [],           // die verlorenen Schafe und wie sie gehen – nur fürs Bild
    bild: new Map(),        // je Schaf: Blickrichtung, Schritt, Nicken – nur fürs Bild
    hund: { w: Math.PI / 2, lauf: 0, tempo: 0 },
    neuling: true,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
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
  let klAlp = null;
  let klBach = null;
  // Der Finger (oder die Maus): wo er liegt, in CSS-Pixeln der Leinwand; zx,
  // zh: wohin er den Hund gezogen hat (nur bei Berührung) – zx quer auf der
  // Alp, zh über dem unteren Bildrand (Einheiten). Das Ziel hängt so am Bild,
  // nicht an der Alp: Steigt die Kamera mit der Herde, steigt der Hund unter
  // dem ruhenden Finger mit, und der Finger muss nicht hinterher.
  const zeiger = { da: false, x: 0, y: 0, art: "touch", id: null, zx: 0, zh: 0 };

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

  // Die Grillen am Abend, und der Bach, sobald einer im Bild ist.
  function kulisseAn() {
    kulisseAus();
    klAlp = klang()?.kulisse?.("huetehund.alp", { laut: 0.3 }) || null;
    klBach = klang()?.kulisse?.("huetehund.bach", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klAlp?.stop();
    klBach?.stop();
    klAlp = null;
    klBach = null;
  }

  // Jedes Schaf trägt eine Glocke um den Hals; erschrickt es, blitzt sie
  // kurz auf. Zu hören ist sie nicht – das Gebimmel hat auf Dauer genervt.
  function glocke(a) {
    const v = state.bild.get(a.id);
    if (v) v.glocke = state.zeit;
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Gischt am Bach, Nebel am Fall, Kies an der Kante, Staub, Funken
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r) {
    if (state.teile.length > (ruhig() ? 50 : 180)) return;
    state.teile.push({ art, x, y, vx, vy, leben, max: leben, r });
  }

  function funkenStoss(x, y, n) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU;
      const v = 6 + Math.random() * 14;
      teil("funke", x + (Math.random() - 0.5) * 6, y, Math.cos(w) * v, Math.sin(w) * v + 8, 0.5 + Math.random() * 0.5, 0.25 + Math.random() * 0.25);
    }
  }

  // In welche Richtung der Bach fliesst: bergab – und über die Kante, wo eine
  // ist (der Kern kennt sie, abschnittBauen).
  const flussRichtung = (ab) => ab.bach.fl;

  // Wo der Bach über die Kante fällt (oder null).
  const faelle = new Map();
  function fallVon(ab) {
    if (!ab.bach || !ab.kante) return null;
    if (faelle.has(ab.s)) return faelle.get(ab.s);
    const b = ab.bach, ka = ab.kante;
    // Von der Mitte zur Wand hin: wo der Bach den Abgrund erreicht.
    let fall = null;
    for (let i = 0; i <= 200; i += 1) {
      const x = ka.seite < 0 ? 50 - i * 0.25 : 50 + i * 0.25;
      const y = kern.bachY(b, x);
      const u = kern.kanteU(ka, y);
      if (u >= 0 && kern.uVon(ka, x) <= u) { fall = { x, y }; break; }
    }
    faelle.set(ab.s, fall);
    return fall;
  }

  // ---------------------------------------------------------------------------
  // Was auf der Alp geschieht
  // ---------------------------------------------------------------------------
  // Ein Gatter ist geschafft: Es klingt (je schneller, desto heller), es
  // funkelt, über dem Gatter steht, was es gebracht hat – und es fällt zu.
  function gatterGeschafft(e) {
    const S = state.S, nr = e.g;
    state.punkte = S.punkte;
    shell.setCount(S.punkte);
    state.zu[nr] = state.zeit;
    ton("huetehund.gatter", { laut: 0.55 + e.tempo * 0.03, hoehe: 0.88 + e.tempo * 0.03 }, 0);
    if (e.dicht > 0) ton("huetehund.dicht", { laut: 0.35 + e.dicht * 0.1, verzoegerung: 0.16 }, 0);
    kids()?.vibrate?.(12);
    const gt = kern.abschnittBei(S.W, nr * L - 1).gatter;
    funkenStoss(gt.mitte, gt.y, 4 + e.tempo + e.dicht * 2 + Math.min(8, e.schafe));
    state.anzeigen.push({ x: gt.mitte, y: gt.y + 3, t0: state.zeit, tempo: e.tempo, dicht: e.dicht, herde: e.herde, schafe: e.schafe });
  }

  // Ein kurzes Wort im Bild, das aufsteigt und verblasst.
  function wort(x, y, text, farbe = "#fff4dc") {
    state.worte.push({ x, y, text, farbe, t0: state.zeit });
  }

  function wolfBildVon(id) {
    let b = state.woelfeBild.get(id);
    if (!b) { b = { w: 0, lauf: 0, tempo: 0, seit: state.zeit, balken: 0 }; state.woelfeBild.set(id, b); }
    return b;
  }

  // Der Adler: Flügel, wenn er kommt und wenn er zielt; ein Schrei kurz vor
  // dem Stoss; bellt der Hund ihn im letzten Augenblick weg, stieben Federn.
  function adlerEreignis(S, e) {
    const A = S.adler;
    if (e.wie === "kommt") {
      ton("huetehund.fluegel", { laut: 0.55 }, 0);
      ton("huetehund.adler", { laut: 0.4, hoehe: 0.85, verzoegerung: 0.3 }, 0);
    } else if (e.wie === "zielt") ton("huetehund.fluegel", { laut: 0.35, hoehe: 1.1 }, 200);
    else if (e.wie === "wechselt") {
      ton("huetehund.fluegel", { laut: 0.45, hoehe: 1.2 }, 200);
      wort(e.vorher.x, e.vorher.y + 4.5, "zu früh", "#ffb38a");
    } else if (e.wie === "schrei") {
      state.adlerBild.schrei = state.zeit;
      ton("huetehund.adler", { laut: 0.95 }, 0);
      kids()?.vibrate?.(14);
    } else if (e.wie === "abgewehrt") {
      ton("huetehund.wuff", { laut: 0.6 }, 0);
      ton("huetehund.fluegel", { laut: 0.75, hoehe: 0.85 }, 0);
      wort(e.schaf.x, e.schaf.y + 4.5, "abgewehrt", "#ffe08a");
      if (A) for (let i = 0; i < (ruhig() ? 3 : 9); i += 1) teil("feder", A.x + (Math.random() - 0.5) * 3, A.y + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 10, 3 + Math.random() * 8, 0.9 + Math.random() * 0.6, 0.6 + Math.random() * 0.4);
      kids()?.vibrate?.(10);
    } else if (e.wie === "zieht") ton("huetehund.fluegel", { laut: 0.4, hoehe: 0.8 }, 0);
  }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schreck") glocke(e.schaf);
      else if (e.art === "zaun") ton("huetehund.holz", { laut: clamp(e.v / 40, 0.2, 0.6), hoehe: 1.2 }, 140);
      else if (e.art === "gatter") gatterGeschafft(e);
      else if (e.art === "trotz") {
        // Das schwarze Schaf bockt: Der Hund bellt es an, kurz und gedämpft –
        // höchstens alle drei Sekunden einmal.
        const v = state.bild.get(e.schaf.id);
        if (v) { v.trotz = state.zeit; v.glocke = state.zeit; }
        ton("huetehund.wuff", { laut: 0.45 }, 3000);
      } else if (e.art === "wolf") {
        if (e.wie === "lauert") { wolfBildVon(e.id).seit = state.zeit; ton("huetehund.wolf", { laut: 0.9 }, 150); kids()?.vibrate?.([10, 30, 10]); }
        else if (e.wie === "jagt") ton("huetehund.wolf", { laut: 0.6, hoehe: 0.8 }, 150);
        else if (e.wie === "flieht") {
          ton("huetehund.verjagt", { laut: 0.7 }, 0);
          ton("huetehund.wuff", { laut: 0.5, verzoegerung: 0.05 }, 3000);
          const w = S.woelfe.find((x) => x.id === e.id);
          if (w) { funkenStoss(w.x, w.y, 6); wort(Math.max(8, Math.min(W - 8, w.x)), w.y + 7, "verjagt", "#ffe08a"); }
        }
      } else if (e.art === "adler") adlerEreignis(S, e);
      else if (e.art === "verlust") verlustBild(e.v);
      else if (e.art === "aus") ende(state.phase === "zuschauen");
    }
  }

  // Ein Schaf ist verloren: über die Kante, in den Bach, vom Wolf gerissen,
  // vom Adler geholt, im Schatten. Die Runde geht weiter, solange noch eines
  // in der Herde ist – das Bild zeigt, wie es geht.
  function verlustBild(v) {
    const S = state.S;
    const ab = kern.abschnittBei(S.W, v.y);
    const bildA = state.bild.get(v.schaf.id);
    state.verluste.push({ ...v, t0: state.zeit, ab, bild: bildA ? { ...bildA } : null });
    wort(v.x, v.y + 5, "−1", "#ff8a6a");
    if (v.art === "kante") {
      state.stoss = 0.8;
      ton("huetehund.fall", { laut: 0.9 }, 0);
      ton("huetehund.kies", { laut: 0.8 }, 0);
      const aus = ab.kante ? ab.kante.seite : -1;
      for (let i = 0; i < (ruhig() ? 4 : 12); i += 1) teil("kies", v.x, v.y + (Math.random() - 0.5) * 3, aus * (2 + Math.random() * 6), (Math.random() - 0.5) * 3, 0.6 + Math.random() * 0.5, 0.2 + Math.random() * 0.2);
    } else if (v.art === "bach") {
      state.stoss = 0.5;
      ton("huetehund.platsch", { laut: 1 }, 0);
      for (let i = 0; i < (ruhig() ? 5 : 18); i += 1) {
        const w = Math.random() * TAU;
        teil("gischt", v.x, v.y, Math.cos(w) * (4 + Math.random() * 8), Math.sin(w) * (4 + Math.random() * 8), 0.4 + Math.random() * 0.4, 0.25 + Math.random() * 0.2);
      }
    } else if (v.art === "wolf") {
      state.stoss = 0.6;
      ton("huetehund.riss", { laut: 1 }, 0);
      for (let i = 0; i < (ruhig() ? 4 : 12); i += 1) {
        const w = Math.random() * TAU;
        teil("wolle", v.x, v.y, Math.cos(w) * (3 + Math.random() * 6), Math.sin(w) * (3 + Math.random() * 6), 0.7 + Math.random() * 0.5, 0.3 + Math.random() * 0.25);
      }
    } else if (v.art === "adler") {
      state.stoss = 0.5;
      ton("huetehund.adler", { laut: 0.85, hoehe: 1.15 }, 0);
      ton("huetehund.fluegel", { laut: 0.9 }, 0);
      for (let i = 0; i < (ruhig() ? 3 : 8); i += 1) {
        const w = Math.random() * TAU;
        teil("wolle", v.x, v.y, Math.cos(w) * (2 + Math.random() * 5), Math.sin(w) * (2 + Math.random() * 5), 0.6 + Math.random() * 0.4, 0.25 + Math.random() * 0.2);
      }
    } else {
      ton("huetehund.schatten", { laut: 0.9 }, 0);
    }
    if (bildA) bildA.glocke = state.zeit;
    kids()?.vibrate?.([30, 40, 60]);
  }

  // Das letzte Schaf der Herde ist fort: Schluss. Man sieht es noch gehen,
  // dann kommt die Tafel.
  function ende(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = S.verlust ? S.verlust.art : "schatten";
    if (nurBild) return;
    zeiger.da = false;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // Wo auf der Alp ein Punkt der Leinwand liegt (CSS-Pixel).
  function weltVon(cx, cy) {
    const m = view.m, dpr = view.dpr;
    const basis = view.ph + Math.round(state.kam * m);
    return { x: (cx * dpr - view.feldX0) / m - RAND, y: (basis - cy * dpr) / m };
  }

  // Der Finger zählt alle drei Schritte (33 ms): Dort wird er gelesen und
  // aufgezeichnet – genau zur Spielzeit des Takts, so steht in der
  // Aufzeichnung jeder Punkt, den der Hund je bekam. Die Maus gibt den Ort,
  // ein Finger das Ziel, das er gezogen hat; der Kern bekommt so oder so nur
  // einen Punkt.
  function fingerLesen() {
    const S = state.S;
    let { a, b } = state.ziel;
    let c = 0;
    if (state.autopilot) {
      const z = pilot.ziel(S);
      a = Math.round(clamp(z.x, 0, W) * 2);
      b = Math.round(z.y * 2);
      c = 1;
    } else if (zeiger.da) {
      const p = zeiger.art === "mouse" ? weltVon(zeiger.x, zeiger.y) : { x: zeiger.zx, y: state.kam + zeiger.zh };
      a = Math.round(clamp(p.x, 0, W) * 2);
      b = Math.round(p.y * 2);
      c = 1;
    }
    state.ziel = { a, b, c };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      kern.schritt(S, state.ziel.a / 2, state.ziel.b / 2);
      ereignisse(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    const S = state.S;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    const verbunden = state.ziel.c & 1 && !state.endet && (state.phase === "spiel" || state.phase === "zuschauen") && !state.autopilot ? 1 : 0;
    state.band += (verbunden - state.band) * Math.min(1, dt * 12);
    // Blickrichtung, Schritt und Nicken der Schafe.
    for (const a of S.schafe) {
      let v = state.bild.get(a.id);
      if (!v) {
        v = { w: Math.PI / 2 + (kern.rauschen(a.id, 3) - 0.5) * 1.6, lauf: kern.rauschen(a.id, 5) * TAU, gras: kern.rauschen(a.id, 9) * 6, nick: 0, tempo: 0, glocke: -9 };
        state.bild.set(a.id, v);
      }
      const sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
      v.tempo = sp;
      if (sp > 1.2) {
        let d = Math.atan2(a.vy, a.vx) - v.w;
        d = (((d + Math.PI) % TAU) + TAU) % TAU - Math.PI;
        v.w += d * Math.min(1, dt * (2 + sp * 0.5));
      }
      v.lauf += sp * dt * 1.7;
      v.gras += dt;
      v.nick = sp < 1.5 ? Math.sin(v.gras * 2.1 + a.id) * 0.16 - 0.12 : 0.1;
    }
    // Der Hund: Er schaut, wohin er rennt – steht er, zur Herde.
    {
      const H = S.hund, h = state.hund;
      const sp = Math.sqrt(H.vx * H.vx + H.vy * H.vy);
      h.tempo = sp;
      let ziel = h.w;
      if (sp > 4) ziel = Math.atan2(H.vy, H.vx);
      else if (S.schafe.length) {
        let best = null, bd = Infinity;
        for (const a of S.schafe) {
          const d = (a.x - H.x) ** 2 + (a.y - H.y) ** 2;
          if (d < bd) { bd = d; best = a; }
        }
        ziel = Math.atan2(best.y - H.y, best.x - H.x);
      }
      let d = ziel - h.w;
      d = (((d + Math.PI) % TAU) + TAU) % TAU - Math.PI;
      h.w += d * Math.min(1, dt * (sp > 4 ? 10 : 4));
      h.lauf += sp * dt * 0.9;
    }
    // Die Wölfe: Sie schauen, wohin sie rennen; lauern sie, aufs Feld. Der
    // Balken folgt dem Kern weich.
    for (const w of S.woelfe) {
      const wb = wolfBildVon(w.id);
      const sp = Math.sqrt(w.vx * w.vx + w.vy * w.vy);
      wb.tempo = sp;
      if (w.art === "lauert") wb.w = w.seite < 0 ? 0 : Math.PI;
      else if (sp > 2) {
        let d = Math.atan2(w.vy, w.vx) - wb.w;
        d = (((d + Math.PI) % TAU) + TAU) % TAU - Math.PI;
        wb.w += d * Math.min(1, dt * 10);
      }
      wb.lauf += sp * dt * 0.8;
      wb.balken += (w.balken - wb.balken) * Math.min(1, dt * 16);
    }
    // Der Adler: Er schaut, wohin er fliegt; mit den Flügeln schlägt er,
    // wenn er kommt und abzieht – kreisend nur ab und zu, im Sturz gar nicht.
    if (S.adler) {
      const A = S.adler, ab = state.adlerBild;
      const ddx = A.x - ab.px, ddy = A.y - ab.py;
      if (ddx * ddx + ddy * ddy > 1e-4 && ddx * ddx + ddy * ddy < 100) {
        let d = Math.atan2(ddy, ddx) - ab.w;
        d = (((d + Math.PI) % TAU) + TAU) % TAU - Math.PI;
        ab.w += d * Math.min(1, dt * 8);
      }
      ab.px = A.x; ab.py = A.y;
      const schnell = A.art === "kommt" || A.art === "zieht";
      const takt = A.art === "zielt" ? 0 : schnell ? 11 : (state.zeit % 2.6 < 0.7 ? 9 : 0);
      ab.schlag += dt * takt;
    }
    // Die Herde oben links: Zählt sie weniger, zuckt die Zahl, zählt sie
    // mehr, leuchtet sie auf.
    {
      let n = 0;
      for (const a of S.schafe) if (a.dabei) n += 1;
      const z = state.zaehler;
      if (n < z.n) z.weniger = state.zeit;
      else if (n > z.n) z.mehr = state.zeit;
      z.n = n;
    }
    // Der Ring um die Herde folgt ihr weich – golden, wenn sie dicht ist.
    {
      const d = kern.dichte(S), hb = state.herdeBild;
      const gy = (S.gatter + 1) * L;
      let sicht = 0;
      if (d.n >= 2 && state.phase !== "bereit" && !state.endet) sicht = S.zug ? 1 : clamp(1 - (gy - d.y - 22) / 26, 0, 1);
      const gold = clamp((K.DICHT_LOSE - d.k) / (K.DICHT_LOSE - K.DICHT_GUT), 0, 1);
      const k = hb.sicht > 0.02 ? Math.min(1, dt * 8) : 1;
      if (d.n) {
        hb.x += (d.x - hb.x) * k;
        hb.y += (d.y - hb.y) * k;
        hb.r += (d.r * 1.5 + R + 1 - hb.r) * k;
      }
      hb.t += (gold - hb.t) * Math.min(1, dt * 6);
      hb.sicht += (sicht - hb.sicht) * Math.min(1, dt * 5);
    }
    // Die Teilchen.
    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.leben -= dt;
      if (t.leben <= 0) { state.teile.splice(i, 1); continue; }
      if (t.art === "funke") t.vy -= 30 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
    }
    // Was gerade im Bild ist: Bäche, Fälle, die Hütte.
    const unten = state.kam, oben = state.kam + view.ph / view.m;
    const xL = -view.feldX0 / view.m - RAND, xR = (view.pw - view.feldX0) / view.m - RAND;
    const viel = ruhig() ? 0.3 : 1;
    for (let s = Math.max(-1, Math.floor(unten / L)); s <= Math.floor(oben / L); s += 1) {
      if (s < 0) {
        // Rauch aus dem Kamin der Hütte.
        if (Math.random() < dt * 3 * viel) teil("rauch", 29 + Math.random(), -11, 1.5 + Math.random(), 2.5 + Math.random() * 2, 2.2, 0.8);
        continue;
      }
      const ab = kern.abschnittBei(S.W, s * L + 1);
      if (!ab.bach) continue;
      const b = ab.bach, fl = flussRichtung(ab);
      if (Math.random() < dt * (4 + b.strom) * viel) {
        const furt = Math.random() < 0.45;
        const x = furt ? b.fa + Math.random() * (b.fb - b.fa) : xL + Math.random() * (xR - xL);
        const y = kern.bachY(b, x) + (furt ? (Math.random() - 0.5) * b.halb * 1.6 : (Math.random() < 0.5 ? 1 : -1) * (b.halb - 0.4));
        teil("gischt", x, y, fl * b.strom * (0.8 + Math.random() * 0.6), (Math.random() - 0.5) * 2 + 2, 0.4 + Math.random() * 0.5, 0.16 + Math.random() * 0.16);
      }
      const fall = fallVon(ab);
      if (fall && Math.random() < dt * 8 * viel) {
        teil("nebel", fall.x + fl * Math.random() * 2, fall.y + (Math.random() - 0.5) * b.halb * 2, fl * (3 + Math.random() * 5), (Math.random() - 0.5) * 3, 1 + Math.random() * 0.6, 1 + Math.random());
      }
    }
    // An der Kante bröckelt es, wo ein Schaf zu nah steht.
    if (state.phase !== "bereit" && !state.endet) {
      for (const a of S.schafe) {
        const ab = kern.abschnittBei(S.W, a.y);
        if (!ab.kante) continue;
        const u = kern.kanteU(ab.kante, a.y);
        if (u < 0 || kern.uVon(ab.kante, a.x) - u > 3.2) continue;
        if (Math.random() < dt * 7 * viel) {
          const x = ab.kante.seite < 0 ? u : W - u;
          teil("kies", x, a.y + (Math.random() - 0.5) * 3, ab.kante.seite * (1.5 + Math.random() * 3), (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 0.4, 0.16 + Math.random() * 0.14);
          ton("huetehund.kies", { laut: 0.35 }, 260);
        }
      }
      // Wer davonstiebt, wirbelt Staub auf; wer durchs Wasser watet, zieht
      // eine Spur bachab.
      for (const a of S.schafe) {
        if (a.vx * a.vx + a.vy * a.vy > 220 && Math.random() < dt * 5 * viel) teil("staub", a.x - a.vx * 0.06, a.y - a.vy * 0.06, -a.vx * 0.1, -a.vy * 0.1, 0.6, 0.7);
        const ab = kern.abschnittBei(S.W, a.y);
        if (kern.imBach(ab, a.x, a.y) && Math.random() < dt * 14 * viel) {
          teil("gischt", a.x + ab.bach.fl * (1 + Math.random()), a.y + (Math.random() - 0.5) * 2, ab.bach.sx * 1.6, ab.bach.sy * 1.6 + (Math.random() - 0.5), 0.5 + Math.random() * 0.3, 0.2 + Math.random() * 0.15);
        }
      }
    }
    // Ein Gatter schnappt ein.
    state.zu.forEach((t, nr) => {
      if (t === undefined || state.klappe[nr] || state.zeit - t < 0.42) return;
      state.klappe[nr] = true;
      ton("huetehund.holz", { laut: 0.65 }, 0);
      const gt = kern.abschnittBei(S.W, nr * L - 1).gatter;
      for (let i = 0; i < (ruhig() ? 2 : 6); i += 1) teil("staub", gt.mitte + (Math.random() - 0.5) * gt.breite * 0.6, gt.y, (Math.random() - 0.5) * 4, 1 + Math.random() * 2, 0.7, 0.8);
    });
  }

  // Das Bild folgt der Herde: Sie steht gut im unteren Drittel, das
  // hinterste Schaf bleibt im Bild – und nach unten nie weiter als bis knapp
  // unter den Abendschatten.
  function kameraZiel() {
    const S = state.S;
    const sicht = view.sicht || 170;
    const gy = (S.gatter + 1) * L + 3;
    let n = 0, sy = 0, tief = Infinity;
    for (const a of S.schafe) {
      if (a.y < tief) tief = a.y;
      if (a.y < gy) { n += 1; sy += a.y; }
    }
    const mitte = n ? sy / n : S.hund.y + 20;
    // Hochkant bleibt so unter dem Hund meist ein Streifen für den Daumen
    // frei. Die Herde höher zu stellen (0,40 statt 0,36) liess das nächste
    // Gatter seltener sehen und den Streifen nicht öfter frei: Dort, wo der
    // Hund unten liegt, hält den Blick der Abendschatten fest.
    return Math.max(Math.min(tief - 14, mitte - sicht * 0.36), S.schatten - 10);
  }

  function kameraTakt(dt, sofort = false) {
    if (state.endet && !sofort) return;
    const ziel = kameraZiel();
    state.kam = sofort ? ziel : state.kam + (ziel - state.kam) * (1 - Math.exp(-dt * 3));
  }

  function klangTakt() {
    if (!klAlp && !klBach) return;
    const still = state.phase === "bereit" || state.phase === "ende";
    klAlp?.laut(still ? 0 : 0.3);
    // Der Bach: lauter, je näher er der Mitte des Bildes ist.
    let nah = 0;
    if (!still && state.S) {
      const mitte = state.kam + (view.sicht || 170) * 0.45;
      for (let s = Math.max(0, Math.floor((mitte - 150) / L)); s <= Math.floor((mitte + 150) / L); s += 1) {
        const ab = kern.abschnittBei(state.S.W, s * L + 1);
        if (ab.bach) nah = Math.max(nah, 1 - Math.abs(ab.bach.ym - mitte) / 130);
      }
    }
    klBach?.laut(clamp(nah, 0, 1) * 0.55);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist ein Schaf verloren, läuft die Uhr weiter, und die Aufzeichnung hält
    // den letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    }
    nebenbei(dt);
    kameraTakt(dt);
    kachelVoraus();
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
  const RAND = 4;                  // links und rechts: Mauer und Waldrand (Einheiten)
  const FELD_B = W + 2 * RAND;
  const SICHT_MIN = 122;           // so viel Alp ist in der Höhe mindestens zu sehen
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, s: 4, m: 4, TH: 460, feldPx: 0, feldX0: 0, pw: 0, ph: 0, sicht: 170 };

  function buildPlatz() {
    const platz = shell.el("div", "hh-platz");
    feld = shell.el("div", "hh-feld");
    canvas = document.createElement("canvas");
    canvas.className = "hh-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    // Bis zur doppelten Pixeldichte: Wolle und Gras sind weich gemalt.
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    // Der Massstab: Die Alp füllt die Breite – ausser das Bild ist so flach,
    // dass man das nächste Gatter nicht mehr sähe. Ein Abschnitt ist eine
    // ganze Zahl Bildpunkte hoch: So liegen die vorgemalten Kacheln ohne Naht
    // aufeinander.
    const s0 = Math.min(cssW / FELD_B, (cssH - frei) / SICHT_MIN);
    view.TH = Math.max(60, Math.round(L * s0 * dpr));
    view.m = view.TH / L;
    view.s = view.m / dpr;
    view.feldPx = Math.round(FELD_B * view.m);
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.feldX0 = Math.round((view.pw - view.feldPx) / 2);
    view.sicht = (cssH - frei) / view.s;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    kacheln.clear();
    bilder.clear();
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Was sich nie ändert, wird einmal gemalt und dann nur noch
  // aufgelegt – je Abschnitt eine Kachel über die ganze Breite, dazu Schafe,
  // Hund und Schatten als kleine Bilder. Auf dem iPhone rastert der
  // Prozessor jede Fläche; Verläufe und tausend Halme in jedem Bild wären zu
  // teuer.
  // ---------------------------------------------------------------------------
  // Ein eigener Zufall fürs Bild (je Abschnitt immer derselbe) – der Zufall
  // der Alp bleibt unberührt.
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

  // Die Wolle: Alle Schafe sind weiss – bis auf die schwarzen, die nicht
  // immer gehorchen. Das Lamm ist noch heller (und kleiner gemalt).
  const WOLLE = [
    ["#fdf8ee", "#e9e1d0", "#bdb19b"],
    ["#3b3431", "#221d1b", "#0c0a09"],
    ["#fffcf5", "#efe8da", "#c9bea9"],
  ];
  const artVon = (a) => a.art || 0;
  function schafBild(art) {
    const u = view.m;
    return bild(`schaf${art}`, 6.4 * u, 6.4 * u, (q, w) => {
      const c = w / 2, f = WOLLE[art];
      const r = zufallVon(art * 31 + 7);
      // Der Rand: eine Wolke aus Locken.
      q.fillStyle = f[2];
      for (let i = 0; i < 14; i += 1) {
        const t = (i / 14) * TAU;
        q.beginPath(); q.arc(c + Math.cos(t) * 1.5 * u, c + Math.sin(t) * 0.98 * u, 0.8 * u, 0, TAU); q.fill();
      }
      q.fillStyle = f[1];
      for (let i = 0; i < 14; i += 1) {
        const t = (i / 14) * TAU + 0.22;
        q.beginPath(); q.arc(c + Math.cos(t) * 1.42 * u, c + Math.sin(t) * 0.92 * u, 0.72 * u, 0, TAU); q.fill();
      }
      q.beginPath(); q.ellipse(c, c, 1.75 * u, 1.2 * u, 0, 0, TAU); q.fill();
      // Licht auf dem Rücken.
      const v = q.createRadialGradient(c - 0.2 * u, c, 0, c - 0.2 * u, c, 2.1 * u);
      v.addColorStop(0, `${f[0]}ff`);
      v.addColorStop(0.55, `${f[0]}aa`);
      v.addColorStop(1, `${f[0]}00`);
      q.fillStyle = v;
      q.beginPath(); q.ellipse(c, c, 2.2 * u, 1.65 * u, 0, 0, TAU); q.fill();
      // Locken.
      q.lineWidth = 0.12 * u;
      for (let i = 0; i < 30; i += 1) {
        const t = r() * TAU, d = Math.sqrt(r());
        const x = c + Math.cos(t) * d * 1.8 * u, y = c + Math.sin(t) * d * 1.25 * u;
        q.strokeStyle = r() < 0.6 ? (art === 1 ? "rgba(0,0,0,0.35)" : "rgba(90,70,50,0.22)") : art === 1 ? "rgba(255,240,225,0.13)" : "rgba(255,255,255,0.35)";
        q.beginPath(); q.arc(x, y, (0.2 + r() * 0.18) * u, r() * TAU, r() * TAU + 2.4); q.stroke();
      }
    });
  }

  // Ein Border Collie, von oben: schwarz, mit weissem Kragen und weisser Blesse.
  function hundBild() {
    const u = view.m;
    return bild("hund", 7 * u, 7 * u, (q, w) => {
      const c = w / 2;
      const ell = (x, y, rx, ry, f, rot = 0) => {
        q.fillStyle = f;
        q.beginPath(); q.ellipse(c + x * u, c + y * u, rx * u, ry * u, rot, 0, TAU); q.fill();
      };
      ell(-0.25, 0, 1.75, 0.8, "#1c1a19");
      ell(0.95, 0, 0.5, 0.86, "#f2eee6");
      ell(-1.15, 0, 0.5, 0.55, "#2a2624");
      ell(1.95, 0, 0.68, 0.6, "#1c1a19");
      ell(2.3, 0, 0.44, 0.12, "#f2eee6");
      ell(2.62, 0, 0.27, 0.25, "#f2eee6");
      ell(2.85, 0, 0.1, 0.11, "#0b0a0a");
      ell(1.62, -0.56, 0.36, 0.17, "#2d2826", -0.5);
      ell(1.62, 0.56, 0.36, 0.17, "#2d2826", 0.5);
      ell(-0.35, -0.3, 1.1, 0.26, "rgba(255,235,200,0.12)");
    });
  }

  // Der lange Abendschatten unter einem Schaf, einem Hund, einem Pfosten.
  function schattenBild() {
    const u = view.m;
    return bild("schatten", 8 * u, 5 * u, (q, w, h) => {
      q.save();
      q.translate(w / 2, h / 2);
      q.scale(1, h / w);
      const v = q.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      v.addColorStop(0, "rgba(30,22,52,0.42)");
      v.addColorStop(0.55, "rgba(30,22,52,0.26)");
      v.addColorStop(1, "rgba(30,22,52,0)");
      q.fillStyle = v;
      q.beginPath(); q.arc(0, 0, w / 2, 0, TAU); q.fill();
      q.restore();
    });
  }

  // Das warme Licht der Abendsonne auf der Wolle – immer von rechts oben.
  function glanzBild() {
    const u = view.m;
    return bild("glanz", 3.4 * u, 3.4 * u, (q, w) => {
      const v = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      v.addColorStop(0, "rgba(255,214,150,0.55)");
      v.addColorStop(1, "rgba(255,214,150,0)");
      q.fillStyle = v;
      q.fillRect(0, 0, w, w);
    });
  }

  // Ein weicher Lichtkreis je Farbe – die Hunde der Gegner sind aus Licht.
  function scheinBild(farbe) {
    return bild(`schein${farbe}`, 64, 64, (q) => {
      const v = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      v.addColorStop(0, `${farbe}dd`);
      v.addColorStop(0.4, `${farbe}66`);
      v.addColorStop(1, `${farbe}00`);
      q.fillStyle = v;
      q.fillRect(0, 0, 64, 64);
    });
  }

  // Die Kante des Abendschattens: weich, dann dunkelblau.
  const NACHT = "rgba(24,22,54,0.8)";
  function abendBild() {
    return bild("abend", view.pw, 18 * view.m, (q, w, h) => {
      const v = q.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, "rgba(24,22,54,0)");
      v.addColorStop(0.45, "rgba(30,26,66,0.3)");
      v.addColorStop(0.85, "rgba(24,22,54,0.72)");
      v.addColorStop(1, NACHT);
      q.fillStyle = v;
      q.fillRect(0, 0, w, h);
    });
  }

  // --- Die Kacheln -----------------------------------------------------------
  // Das Kleine je Abschnitt (in Einheiten der Alp): Flecken, Halme, Blumen,
  // Kiesel, die Steine der Mauern, die Bäume des Waldes. Jede Kachel malt
  // auch, was vom Nachbarn herüberragt – so gibt es keine Nähte.
  const dekore = new Map();
  function dekor(s) {
    let d = dekore.get(s);
    if (d) return d;
    const r = zufallVon(s * 7919 + 101);
    const y0 = s * L;
    d = { flecken: [], halme: [[], [], [], []], blumen: [], kiesel: [], mauer: [], baeume: [], buesche: [] };
    for (let i = 0; i < 10; i += 1) d.flecken.push({ x: -8 + r() * 116, y: y0 + r() * L, r: 12 + r() * 24, hell: r() < 0.55, a: 0.08 + r() * 0.1 });
    for (let i = 0; i < 700; i += 1) {
      const x = -3 + r() * 106, y = y0 + r() * L;
      d.halme[Math.floor(r() * 4)].push({ x, y, l: 0.7 + r() * 1.3, w: (r() - 0.5) * 0.9 });
    }
    for (let k = 0; k < 9; k += 1) {
      const cx = 4 + r() * 92, cy = y0 + r() * L, f = Math.floor(r() * 5);
      const n = 3 + Math.floor(r() * 5);
      for (let i = 0; i < n; i += 1) d.blumen.push({ x: cx + (r() - 0.5) * 7, y: cy + (r() - 0.5) * 6, f: r() < 0.8 ? f : Math.floor(r() * 5), r: 0.28 + r() * 0.16 });
    }
    for (let i = 0; i < 14; i += 1) d.kiesel.push({ x: 2 + r() * 96, y: y0 + r() * L, r: 0.3 + r() * 0.4, f: r() });
    for (const seite of [-1, 1]) {
      for (let y = y0 + r() * 0.5; y < y0 + L; y += 0.9 + r() * 0.3) {
        for (let j = 0; j < 2; j += 1) {
          const u = 0.6 + j * 1.2 + (r() - 0.5) * 0.4;
          d.mauer.push({ x: seite < 0 ? -u : W + u, y: y + (r() - 0.5) * 0.3, rx: 0.55 + r() * 0.3, ry: 0.4 + r() * 0.15, f: r() });
        }
      }
      for (let i = 0; i < 150; i += 1) {
        const rr = 2.2 + r() * 1.9;
        const u = 3.2 + rr * 0.55 + r() * 64;
        d.baeume.push({ x: seite < 0 ? -u : W + u, y: y0 + r() * L, r: rr, f: r() });
      }
    }
    d.baeume.sort((p, q) => q.y - p.y);
    // Alpenrosen, meist nah an den Mauern.
    for (let i = 0; i < 5; i += 1) {
      const rand = r() < 0.75;
      const x = rand ? (r() < 0.5 ? 1.5 + r() * 6 : W - 1.5 - r() * 6) : 10 + r() * 80;
      d.buesche.push({ x, y: y0 + r() * L, r: 1.3 + r() * 1.1, n: 4 + Math.floor(r() * 4), saat: Math.floor(r() * 1e6) });
    }
    dekore.set(s, d);
    return d;
  }

  const kacheln = new Map();
  const BLUMEN = ["#f6f2e6", "#f2cf4a", "#9b7bd3", "#3b62cc", "#e98fb2"];
  const HALME = ["#7f9a3c", "#5d7a2b", "#a7a84c", "#4a622a"];
  function kachel(s) {
    let k = kacheln.get(s);
    if (k) return k;
    k = kachelMalen(s);
    kacheln.set(s, k);
    // Was weit unter dem Bild liegt, braucht niemand mehr.
    for (const alt of kacheln.keys()) if (alt < s - 3) kacheln.delete(alt);
    return k;
  }

  // Die nächste Kachel schon malen, bevor sie ins Bild kommt – eine je Bild.
  function kachelVoraus() {
    if (!view.TH || !state.S) return;
    const s = Math.floor((state.kam + view.ph / view.m) / L) + 1;
    if (!kacheln.has(s)) kachel(s);
  }

  function kachelMalen(s) {
    const S = state.S, m = view.m;
    const c = document.createElement("canvas");
    c.width = view.pw;
    c.height = view.TH;
    const q = c.getContext("2d");
    const y0 = s * L, y1 = y0 + L;
    const X = (x) => view.feldX0 + (x + RAND) * m;
    const Y = (y) => (y1 - y) * m;
    const ab = s >= 0 ? kern.abschnittBei(S.W, y0 + 1) : null;
    const xL = -view.feldX0 / m - RAND - 2, xR = (view.pw - view.feldX0) / m - RAND + 2;
    const r = zufallVon(s * 104729 + 17);
    // Der Grund: Wald aussen, die Wiese im Abendlicht – rechts golden.
    q.fillStyle = "#16241a";
    q.fillRect(0, 0, c.width, c.height);
    const v = q.createLinearGradient(X(-3), 0, X(W + 3), 0);
    v.addColorStop(0, "#3a4f25");
    v.addColorStop(0.12, "#52692b");
    v.addColorStop(0.55, "#6a8433");
    v.addColorStop(0.92, "#8a943f");
    v.addColorStop(1, "#7d8538");
    q.fillStyle = v;
    q.fillRect(X(-3), 0, X(W + 3) - X(-3), c.height);
    const nachbarn = [s - 1, s, s + 1].map(dekor);
    const drin = (y, rand) => y + rand > y0 && y - rand < y1;
    // Flecken: hier mehr Licht, dort mehr Schatten.
    for (const d of nachbarn) {
      for (const f of d.flecken) {
        if (!drin(f.y, f.r)) continue;
        const farbe = f.hell ? "255,226,150" : "28,40,20";
        const w = q.createRadialGradient(X(f.x), Y(f.y), 0, X(f.x), Y(f.y), f.r * m);
        w.addColorStop(0, `rgba(${farbe},${f.a})`);
        w.addColorStop(1, `rgba(${farbe},0)`);
        q.fillStyle = w;
        q.fillRect(X(f.x - f.r), Y(f.y + f.r), 2 * f.r * m, 2 * f.r * m);
      }
    }
    // Halme, je Farbe ein Strich.
    q.lineCap = "round";
    q.lineWidth = 0.2 * m;
    for (let f = 0; f < 4; f += 1) {
      q.strokeStyle = HALME[f];
      q.beginPath();
      for (const d of nachbarn) {
        for (const h of d.halme[f]) {
          if (!drin(h.y, 2.5)) continue;
          q.moveTo(X(h.x), Y(h.y));
          q.lineTo(X(h.x + h.w * h.l * 0.5), Y(h.y + h.l));
        }
      }
      q.stroke();
    }
    // Blumen und Kiesel.
    for (const d of nachbarn) {
      for (const b of d.blumen) {
        if (!drin(b.y, 1)) continue;
        q.fillStyle = BLUMEN[b.f];
        q.beginPath(); q.arc(X(b.x), Y(b.y), b.r * m, 0, TAU); q.fill();
        q.fillStyle = b.f === 1 ? "#c98a1e" : "#f5d76a";
        q.beginPath(); q.arc(X(b.x), Y(b.y), b.r * 0.35 * m, 0, TAU); q.fill();
      }
      for (const k of d.kiesel) {
        if (!drin(k.y, 1)) continue;
        q.fillStyle = "rgba(30,26,40,0.3)";
        q.beginPath(); q.ellipse(X(k.x - 0.25), Y(k.y - 0.18), k.r * 1.1 * m, k.r * 0.8 * m, 0, 0, TAU); q.fill();
        q.fillStyle = k.f < 0.5 ? "#a49d8e" : "#8c8678";
        q.beginPath(); q.ellipse(X(k.x), Y(k.y), k.r * m, k.r * 0.8 * m, 0, 0, TAU); q.fill();
      }
    }
    for (const d of nachbarn) {
      for (const bu of d.buesche) {
        if (!drin(bu.y, bu.r + 2)) continue;
        const z = zufallVon(bu.saat);
        q.fillStyle = "rgba(24,18,40,0.32)";
        q.beginPath(); q.ellipse(X(bu.x - bu.r * 0.5), Y(bu.y - bu.r * 0.35), bu.r * 1.25 * m, bu.r * 0.9 * m, 0, 0, TAU); q.fill();
        for (const [farbe, k, dx] of [["#24401f", 1, 0], ["#36592b", 0.72, 0.22]]) {
          q.fillStyle = farbe;
          for (let i = 0; i < bu.n; i += 1) {
            const w = (i / bu.n) * TAU;
            q.beginPath(); q.arc(X(bu.x + Math.cos(w) * bu.r * 0.45 + dx), Y(bu.y + Math.sin(w) * bu.r * 0.45 + dx), bu.r * 0.62 * k * m, 0, TAU); q.fill();
          }
        }
        q.fillStyle = "#e0577f";
        for (let i = 0; i < 9; i += 1) {
          q.beginPath(); q.arc(X(bu.x + (z() - 0.5) * bu.r * 1.6), Y(bu.y + (z() - 0.5) * bu.r * 1.4), 0.2 * m, 0, TAU); q.fill();
        }
      }
    }
    // Die Trockenmauern an beiden Rändern.
    q.fillStyle = "#3f3b33";
    q.fillRect(X(-2.6), 0, 2.6 * m, c.height);
    q.fillRect(X(W), 0, 2.6 * m, c.height);
    const STEIN = ["#8f8a7c", "#a59f90", "#79736a", "#b5ae9c"];
    for (const d of nachbarn) {
      for (const st of d.mauer) {
        if (!drin(st.y, 1)) continue;
        q.fillStyle = STEIN[Math.floor(st.f * 4)];
        q.beginPath(); q.ellipse(X(st.x), Y(st.y), st.rx * m, st.ry * m, 0, 0, TAU); q.fill();
      }
    }
    // Der Wald: von oben gesehen dunkle Kronen, im Abendlicht oben rechts warm.
    for (const d of nachbarn) {
      for (const t of d.baeume) {
        if (!drin(t.y, t.r + 2) || X(t.x + t.r) < 0 || X(t.x - t.r) > c.width) continue;
        q.fillStyle = "rgba(8,14,10,0.45)";
        q.beginPath(); q.ellipse(X(t.x - t.r * 0.45), Y(t.y - t.r * 0.3), t.r * 1.15 * m, t.r * 0.95 * m, 0, 0, TAU); q.fill();
        q.fillStyle = t.f < 0.5 ? "#1c3420" : "#213a22";
        q.beginPath(); q.arc(X(t.x), Y(t.y), t.r * m, 0, TAU); q.fill();
        q.fillStyle = "#2b4a2b";
        q.beginPath(); q.arc(X(t.x + t.r * 0.18), Y(t.y + t.r * 0.18), t.r * 0.72 * m, 0, TAU); q.fill();
        q.fillStyle = "#4a6634";
        q.beginPath(); q.arc(X(t.x + t.r * 0.36), Y(t.y + t.r * 0.36), t.r * 0.34 * m, 0, TAU); q.fill();
      }
    }
    if (s < 0) huetteMalen(q, X, Y);
    if (ab?.bach) bachMalen(q, X, Y, ab, xL, xR, r);
    if (ab?.kante) kanteMalen(q, X, Y, ab, xL, xR, r, c);
    if (ab) for (const [i, st] of ab.steine.entries()) felsMalen(q, X, Y, st, zufallVon(s * 31 + i * 7 + 3));
    return c;
  }

  // Die Alphütte unten, von wo die Herde aufbricht: Steinplatten auf dem
  // Dach, der Kamin, daneben der Brunnentrog.
  function huetteMalen(q, X, Y) {
    const m = view.m;
    const r = zufallVon(4242);
    q.fillStyle = "rgba(18,14,32,0.45)";
    q.beginPath();
    q.moveTo(X(12), Y(-6)); q.lineTo(X(36), Y(-6)); q.lineTo(X(32), Y(-25)); q.lineTo(X(8), Y(-25));
    q.fill();
    const platten = (ya, yb, hell) => {
      q.fillStyle = hell ? "#8b8478" : "#5c564d";
      q.fillRect(X(14), Y(yb), 22 * m, (yb - ya) * m);
      for (let y = ya; y < yb; y += 1.6) {
        for (let x = 14 + (Math.round(y * 10) % 2) * 0.9; x < 35.6; x += 1.8) {
          const f = r();
          q.fillStyle = hell ? (f < 0.33 ? "#a29a8b" : f < 0.66 ? "#948c7e" : "#b2aa98") : (f < 0.5 ? "#6a635a" : "#524c44");
          q.fillRect(X(x), Y(y + 1.45), 1.65 * m, 1.35 * m);
        }
      }
    };
    platten(-21, -13.6, false);
    platten(-13.6, -6.2, true);
    q.fillStyle = "#3d3833";
    q.fillRect(X(14), Y(-13.3), 22 * m, 0.6 * m);
    q.fillStyle = "#4b453e";
    q.fillRect(X(28.5), Y(-10), 2.2 * m, 2.2 * m);
    q.fillStyle = "#1c1916";
    q.fillRect(X(29), Y(-10.5), 1.2 * m, 1.2 * m);
    // Der Trog: ein ausgehöhlter Stamm, darin Wasser.
    q.fillStyle = "rgba(18,14,32,0.4)";
    q.fillRect(X(59), Y(-11.2), 11 * m, 2.6 * m);
    q.fillStyle = "#6b4a2c";
    q.fillRect(X(60), Y(-8), 10 * m, 2.6 * m);
    q.fillStyle = "#4f8ea0";
    q.fillRect(X(60.6), Y(-8.6), 8.8 * m, 1.4 * m);
    q.fillStyle = "rgba(255,220,170,0.5)";
    q.fillRect(X(61), Y(-8.9), 4 * m, 0.25 * m);
    q.fillStyle = "#5a3d24";
    q.fillRect(X(70), Y(-7.6), 1.4 * m, 1.8 * m);
  }

  // Der Bach: quer über die Alp, leicht schräg. Gemalt in einem schrägen
  // Raum, in dem er waagrecht liegt – so ist er überall gleich breit.
  function bachMalen(q, X, Y, ab, xL, xR, r) {
    const m = view.m, b = ab.bach;
    const yc = Y(b.ym);
    q.save();
    q.setTransform(1, -b.k, 0, 1, 0, b.k * X(50));
    const wackel = (x, k) => 0.35 * Math.sin(x * 0.7 + k) + 0.22 * Math.sin(x * 1.9 + 2 * k);
    const band = (rand, k1, k2) => {
      q.beginPath();
      for (let x = xL; x <= xR + 2; x += 2) q.lineTo(X(x), yc - (b.halb + rand + wackel(x, k1)) * m);
      for (let x = xR + 2; x >= xL - 2; x -= 2) q.lineTo(X(x), yc + (b.halb + rand + wackel(x, k2)) * m);
      q.closePath();
    };
    // Das nasse Ufer, Steine darin.
    q.fillStyle = "#4a3f2e";
    band(1.2, 1, 4);
    q.fill();
    for (let x = xL; x < xR; x += 1.1 + r() * 1.2) {
      for (const sg of [-1, 1]) {
        q.fillStyle = r() < 0.5 ? "#8a8273" : "#6f685c";
        q.beginPath(); q.ellipse(X(x), yc + sg * (b.halb + 0.5 + r() * 0.5) * m, (0.4 + r() * 0.35) * m, (0.3 + r() * 0.2) * m, 0, 0, TAU); q.fill();
      }
    }
    // Das Wasser: tief in der Mitte, hell an den Rändern.
    const w = q.createLinearGradient(0, yc - b.halb * m, 0, yc + b.halb * m);
    w.addColorStop(0, "#8ec7c4");
    w.addColorStop(0.22, "#3f8597");
    w.addColorStop(0.5, "#1d5468");
    w.addColorStop(0.78, "#3f8597");
    w.addColorStop(1, "#7fbbb6");
    q.fillStyle = w;
    band(0, 1.7, 4.6);
    q.fill();
    q.save();
    band(0, 1.7, 4.6);
    q.clip();
    // Die Furt: flach, Kies am Grund, Trittsteine.
    const fw = q.createLinearGradient(X(b.fa - 1), 0, X(b.fb + 1), 0);
    const fk = 1 / (b.fb - b.fa + 2);
    fw.addColorStop(0, "rgba(200,222,196,0)");
    fw.addColorStop(2 * fk, "rgba(200,222,196,0.45)");
    fw.addColorStop(1 - 2 * fk, "rgba(200,222,196,0.45)");
    fw.addColorStop(1, "rgba(200,222,196,0)");
    q.fillStyle = fw;
    q.fillRect(X(b.fa - 1), yc - (b.halb + 1) * m, (b.fb - b.fa + 2) * m, (2 * b.halb + 2) * m);
    for (let i = 0; i < 70; i += 1) {
      q.fillStyle = r() < 0.5 ? "rgba(222,210,176,0.75)" : "rgba(170,160,130,0.7)";
      q.beginPath(); q.arc(X(b.fa + r() * (b.fb - b.fa)), yc + (r() - 0.5) * 2 * b.halb * m, (0.15 + r() * 0.22) * m, 0, TAU); q.fill();
    }
    const n = Math.max(3, Math.round((b.fb - b.fa) / 5));
    for (let i = 0; i < n; i += 1) {
      const x = b.fa + ((i + 0.5) / n) * (b.fb - b.fa) + (r() - 0.5) * 1.5;
      const y = (r() - 0.5) * b.halb * 1.2;
      q.fillStyle = "rgba(20,30,40,0.3)";
      q.beginPath(); q.ellipse(X(x - 0.3), yc + (-y + 0.25) * m, 1.25 * m, 0.85 * m, 0, 0, TAU); q.fill();
      q.fillStyle = "#a29a88";
      q.beginPath(); q.ellipse(X(x), yc - y * m, 1.2 * m, 0.8 * m, 0, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,226,180,0.45)";
      q.beginPath(); q.ellipse(X(x + 0.25), yc - (y + 0.22) * m, 0.6 * m, 0.3 * m, 0, 0, TAU); q.fill();
    }
    // Wellen, der Abendhimmel darin, Schaum an den Rändern.
    q.lineCap = "round";
    q.lineWidth = 0.18 * m;
    q.strokeStyle = "rgba(235,250,250,0.25)";
    q.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const x = xL + r() * (xR - xL), y = yc + (r() - 0.5) * 1.6 * b.halb * m;
      q.moveTo(X(x), y); q.lineTo(X(x + 1 + r() * 1.8), y);
    }
    q.stroke();
    q.strokeStyle = "rgba(255,196,130,0.2)";
    q.lineWidth = 0.5 * m;
    q.beginPath();
    for (let i = 0; i < 14; i += 1) {
      const x = xL + r() * (xR - xL), y = yc + (r() - 0.5) * 0.8 * b.halb * m;
      q.moveTo(X(x), y); q.lineTo(X(x + 3 + r() * 5), y);
    }
    q.stroke();
    q.fillStyle = "rgba(245,250,245,0.45)";
    for (let x = xL; x < xR; x += 0.5 + r() * 0.9) {
      for (const sg of [-1, 1]) {
        q.beginPath(); q.arc(X(x), yc + sg * (b.halb - 0.15 + wackel(x, sg < 0 ? 1.7 : 4.6)) * m, (0.12 + r() * 0.16) * m, 0, TAU); q.fill();
      }
    }
    q.restore();
    // Pfähle an beiden Ufern zeigen, wo die Furt ist.
    for (const x of [b.fa, b.fb]) {
      for (const sg of [-1, 1]) {
        const y = yc + sg * (b.halb + 1.4) * m;
        q.fillStyle = "rgba(24,18,40,0.35)";
        q.beginPath(); q.ellipse(X(x - 0.5), y + 0.35 * m, 0.75 * m, 0.55 * m, 0, 0, TAU); q.fill();
        q.fillStyle = "#4e3521";
        q.beginPath(); q.arc(X(x), y, 0.62 * m, 0, TAU); q.fill();
        q.fillStyle = "#a07a52";
        q.beginPath(); q.arc(X(x + 0.12), y - 0.12 * m, 0.36 * m, 0, TAU); q.fill();
      }
    }
    q.restore();
  }

  // Die Felskante: dahinter der Abgrund, tief unten das Tal im Abenddunst –
  // ein See, die Lichter eines Dorfes.
  function kanteMalen(q, X, Y, ab, xL, xR, r, c) {
    const m = view.m, ka = ab.kante, sg = ka.seite;
    const xVon = (u) => (sg < 0 ? u : W - u);
    const fern = sg < 0 ? xL - 4 : xR + 4;
    const pfad = () => {
      q.beginPath();
      q.moveTo(X(fern), Y(ka.ya));
      for (const p of ka.p) q.lineTo(X(xVon(p.u)), Y(p.y));
      q.lineTo(X(fern), Y(ka.yb));
      q.closePath();
    };
    const rand = () => {
      q.beginPath();
      q.moveTo(X(fern), Y(ka.ya));
      for (const p of ka.p) q.lineTo(X(xVon(p.u)), Y(p.y));
      q.lineTo(X(fern), Y(ka.yb));
    };
    q.save();
    pfad();
    q.clip();
    // Das Tal, tief unten: Wiesen und Wald im Abenddunst, ein Fluss, ein
    // Dorf mit den ersten Lichtern.
    const tief = xVon(ka.tiefst);
    const v = q.createLinearGradient(X(tief), 0, X(fern), 0);
    v.addColorStop(0, "#1f2a2a");
    v.addColorStop(0.4, "#2c3a35");
    v.addColorStop(1, "#3d4a44");
    q.fillStyle = v;
    q.fillRect(0, Y(ka.yb) - 2, c.width, (ka.yb - ka.ya) * m + 4);
    const weg = (k) => tief + sg * (2 + k * (Math.abs(fern - tief) - 2));
    // Weit unten: Äcker und Wiesen als kleines Flickwerk, Waldstücke.
    const AECKER = ["rgba(98,116,74,0.55)", "rgba(126,122,78,0.45)", "rgba(72,98,72,0.55)", "rgba(138,128,88,0.38)", "rgba(84,104,92,0.5)"];
    for (let i = 0; i < 34; i += 1) {
      const x = weg(r()), y = ka.ya + r() * (ka.yb - ka.ya);
      q.save();
      q.translate(X(x), Y(y));
      q.rotate((r() - 0.5) * 0.7);
      q.fillStyle = AECKER[Math.floor(r() * AECKER.length)];
      q.fillRect(0, 0, (1.6 + r() * 3.6) * m, (1.2 + r() * 2.6) * m);
      q.restore();
    }
    q.fillStyle = "rgba(14,26,22,0.78)";
    for (let i = 0; i < 9; i += 1) {
      const x0 = weg(r()), y0 = ka.ya + r() * (ka.yb - ka.ya);
      for (let k = 0; k < 16; k += 1) {
        q.beginPath();
        q.arc(X(x0 + (r() - 0.5) * 6), Y(y0 + (r() - 0.5) * 5), (0.3 + r() * 0.35) * m, 0, TAU);
        q.fill();
      }
    }
    const flussX = weg(0.3 + r() * 0.4);
    q.lineCap = "round";
    q.lineJoin = "round";
    for (const [breit, farbe] of [[1.2, "rgba(40,58,54,0.7)"], [0.5, "rgba(160,186,214,0.55)"]]) {
      q.strokeStyle = farbe;
      q.lineWidth = breit * m;
      q.beginPath();
      for (let y = ka.ya - 2; y <= ka.yb + 2; y += 2) q.lineTo(X(flussX + Math.sin(y * 0.11) * 2.5), Y(y));
      q.stroke();
    }
    q.strokeStyle = "rgba(206,192,160,0.3)";
    q.lineWidth = 0.22 * m;
    q.beginPath();
    for (let y = ka.ya - 2; y <= ka.yb + 2; y += 2) q.lineTo(X(flussX + sg * 2.6 + Math.sin(y * 0.07 + 1) * 3.2), Y(y));
    q.stroke();
    const dorfY = ka.ya + (0.3 + r() * 0.4) * (ka.yb - ka.ya);
    for (let i = 0; i < 11; i += 1) {
      const x = flussX + (r() - 0.5) * 7, y = dorfY + (r() - 0.5) * 9;
      const w = q.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 1.1 * m);
      w.addColorStop(0, "rgba(255,210,140,0.95)");
      w.addColorStop(0.22, "rgba(255,190,110,0.4)");
      w.addColorStop(1, "rgba(255,190,110,0)");
      q.fillStyle = w;
      q.fillRect(X(x) - 1.1 * m, Y(y) - 1.1 * m, 2.2 * m, 2.2 * m);
    }
    // Dunst über dem Tal, bläulich im Abend.
    q.fillStyle = "rgba(112,124,168,0.26)";
    q.fillRect(0, 0, c.width, c.height);
    // Die Wand fällt unter der Kante weg: ein weicher Schatten, der gegen
    // das Tal hin ausläuft, senkrecht gefurcht, Felsrippen im letzten Licht.
    q.lineJoin = "round";
    q.strokeStyle = "rgba(6,8,14,0.17)";
    for (let k = 0; k < 10; k += 1) {
      q.lineWidth = (15 - k * 1.4) * m;
      rand(); q.stroke();
    }
    q.lineCap = "round";
    for (let i = 1; i < ka.p.length; i += 1) {
      const a = ka.p[i - 1], b = ka.p[i];
      for (let k = 0; k < 9; k += 1) {
        const t = r(), y = a.y + (b.y - a.y) * t, u = a.u + (b.u - a.u) * t;
        const x = xVon(u), lang = 1 + r() * 3.6, dy = (r() - 0.5) * 0.8;
        q.strokeStyle = "rgba(4,6,10,0.55)";
        q.lineWidth = (0.28 + r() * 0.3) * m;
        q.beginPath(); q.moveTo(X(x), Y(y)); q.lineTo(X(x + sg * lang), Y(y + dy)); q.stroke();
        if (r() < 0.6) {
          q.strokeStyle = "rgba(150,128,104,0.32)";
          q.lineWidth = 0.18 * m;
          q.beginPath(); q.moveTo(X(x), Y(y - 0.35)); q.lineTo(X(x + sg * lang * 0.7), Y(y - 0.35 + dy)); q.stroke();
        }
      }
    }
    q.restore();
    // Die Kante selbst: Fels, oben im letzten Licht, Kies davor.
    q.lineJoin = "round";
    q.lineCap = "round";
    q.strokeStyle = "#6e6555";
    q.lineWidth = 1.5 * m;
    rand(); q.stroke();
    q.save();
    q.translate(-sg * 0.45 * m, -0.2 * m);
    q.strokeStyle = "#d4bf94";
    q.lineWidth = 0.4 * m;
    rand(); q.stroke();
    q.restore();
    for (let i = 1; i < ka.p.length; i += 1) {
      const a = ka.p[i - 1], b = ka.p[i];
      for (let k = 0; k < 6; k += 1) {
        const t = r(), y = a.y + (b.y - a.y) * t, u = a.u + (b.u - a.u) * t;
        const x = xVon(u) - sg * (0.9 + r() * 2.4);
        q.fillStyle = r() < 0.5 ? "#9b9384" : "#7b7468";
        q.beginPath(); q.arc(X(x), Y(y), (0.18 + r() * 0.25) * m, 0, TAU); q.fill();
      }
    }
    // Der Wasserfall: wo der Bach über die Kante stürzt.
    const fall = fallVon(ab);
    if (fall) {
      const b = ab.bach;
      for (let i = 0; i < 16; i += 1) {
        q.fillStyle = `rgba(245,250,250,${0.35 + r() * 0.4})`;
        q.beginPath(); q.arc(X(fall.x - sg * r() * 1.5), Y(fall.y + (r() - 0.5) * b.halb * 2), (0.4 + r() * 0.6) * m, 0, TAU); q.fill();
      }
      const w = q.createLinearGradient(X(fall.x), 0, X(fall.x + sg * 8), 0);
      w.addColorStop(0, "rgba(230,245,250,0.7)");
      w.addColorStop(1, "rgba(230,245,250,0)");
      q.fillStyle = w;
      q.fillRect(Math.min(X(fall.x), X(fall.x + sg * 8)), Y(fall.y + b.halb), 8 * m, 2 * b.halb * m);
    }
  }

  // Ein Felsbrocken: im Licht oben rechts, mit Flechten und langem Schatten.
  function felsMalen(q, X, Y, st, r) {
    const m = view.m;
    const n = 9;
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      const t = (i / n) * TAU + r() * 0.3;
      const rr = st.r * (0.9 + r() * 0.16);
      pts.push([st.x + Math.cos(t) * rr, st.y + Math.sin(t) * rr]);
    }
    const form = (dx, dy, k = 1) => {
      q.beginPath();
      pts.forEach(([x, y], i) => {
        const px = X(st.x + (x - st.x) * k + dx), py = Y(st.y + (y - st.y) * k + dy);
        if (i) q.lineTo(px, py); else q.moveTo(px, py);
      });
      q.closePath();
    };
    q.fillStyle = "rgba(22,16,40,0.38)";
    form(-st.r * 0.55, -st.r * 0.35, 1.08);
    q.fill();
    const v = q.createLinearGradient(X(st.x + st.r), Y(st.y + st.r), X(st.x - st.r), Y(st.y - st.r));
    v.addColorStop(0, "#c2b8a2");
    v.addColorStop(0.45, "#8e877a");
    v.addColorStop(1, "#4f4a44");
    q.fillStyle = v;
    form(0, 0);
    q.fill();
    q.strokeStyle = "rgba(40,34,30,0.55)";
    q.lineWidth = 0.25 * m;
    q.stroke();
    q.save();
    form(0, 0);
    q.clip();
    for (let i = 0; i < 9; i += 1) {
      q.fillStyle = r() < 0.6 ? "rgba(206,186,96,0.5)" : "rgba(150,166,110,0.45)";
      q.beginPath(); q.arc(X(st.x + (r() - 0.5) * st.r * 1.5), Y(st.y + (r() - 0.5) * st.r * 1.5), (0.3 + r() * 0.5) * m, 0, TAU); q.fill();
    }
    q.strokeStyle = "rgba(255,222,170,0.55)";
    q.lineWidth = 0.4 * m;
    form(0.15, 0.15, 0.92);
    q.stroke();
    q.restore();
  }

  // ---------------------------------------------------------------------------
  // Zeichnen – alles in Bildpunkten der Leinwand
  // ---------------------------------------------------------------------------
  let X = (x) => x;
  let Y = (y) => y;

  // Der Zaun oben am Abschnitt, mit dem Gatter: offen, solange die Herde
  // nicht durch ist – dann fällt es zu.
  function zeichneZaun(s) {
    const S = state.S, m = view.m;
    const ab = kern.abschnittBei(S.W, s * L + 1);
    const gt = ab.gatter, gy = gt.y, nr = s + 1;
    if (Y(gy) < -6 * m || Y(gy) > view.ph + 6 * m) return;
    let k = 0;
    if (nr <= S.gatter) k = state.zu[nr] === undefined ? 1 : clamp((state.zeit - state.zu[nr]) / 0.42, 0, 1);
    const offen = 1.32 * (1 - k * k);
    const xa = -RAND - 2, xb = W + RAND + 2;
    g.lineCap = "round";
    // Der Schatten der Latten, dann die Latten.
    g.strokeStyle = "rgba(24,18,40,0.3)";
    g.lineWidth = 0.55 * m;
    g.beginPath();
    g.moveTo(X(xa - 0.6), Y(gy - 0.5)); g.lineTo(X(gt.a - 0.6), Y(gy - 0.5));
    g.moveTo(X(gt.b - 0.6), Y(gy - 0.5)); g.lineTo(X(xb - 0.6), Y(gy - 0.5));
    g.stroke();
    for (const [dy, farbe] of [[0, "#6a4a2e"], [0.55, "#8c6640"]]) {
      g.strokeStyle = farbe;
      g.lineWidth = 0.36 * m;
      g.beginPath();
      g.moveTo(X(xa), Y(gy + dy)); g.lineTo(X(gt.a), Y(gy + dy));
      g.moveTo(X(gt.b), Y(gy + dy)); g.lineTo(X(xb), Y(gy + dy));
      g.stroke();
    }
    g.fillStyle = "#4e3521";
    for (let x = -RAND + 1; x < W + RAND; x += 6) {
      if (x > gt.a - 2 && x < gt.b + 2) continue;
      g.fillRect(X(x) - 0.45 * m, Y(gy + 0.9), 0.9 * m, 1.3 * m);
    }
    // Die Flügel des Gatters.
    const l = (gt.b - gt.a) / 2 - 0.15;
    const fluegel = (hx, rx) => {
      const ex = hx + rx * Math.cos(offen) * l, ey = gy + Math.sin(offen) * l;
      g.strokeStyle = "rgba(24,18,40,0.3)";
      g.lineWidth = 0.7 * m;
      g.beginPath(); g.moveTo(X(hx - 0.6), Y(gy - 0.45)); g.lineTo(X(ex - 0.6), Y(ey - 0.45)); g.stroke();
      g.strokeStyle = "#7a5534";
      g.lineWidth = 0.75 * m;
      g.beginPath(); g.moveTo(X(hx), Y(gy)); g.lineTo(X(ex), Y(ey)); g.stroke();
      g.strokeStyle = "#b8895a";
      g.lineWidth = 0.28 * m;
      g.beginPath(); g.moveTo(X(hx), Y(gy + 0.12)); g.lineTo(X(ex), Y(ey + 0.12)); g.stroke();
    };
    fluegel(gt.a, 1);
    fluegel(gt.b, -1);
    // Die Gatterpfosten auf ihren Steinen, links das Schild mit der Nummer.
    for (const x of [gt.a, gt.b]) {
      g.fillStyle = "#77706a";
      g.beginPath(); g.arc(X(x), Y(gy), 1.15 * m, 0, TAU); g.fill();
      g.fillStyle = "#3e2a1a";
      g.fillRect(X(x) - 0.65 * m, Y(gy + 0.65), 1.3 * m, 1.3 * m);
      g.fillStyle = "#9a7350";
      g.fillRect(X(x) - 0.65 * m, Y(gy + 0.65), 1.3 * m, 0.35 * m);
    }
    const bx = X(gt.a - 3.4), by = Y(gy + 3.2);
    g.fillStyle = "rgba(24,18,40,0.3)";
    g.fillRect(bx - 0.5 * m, by + 0.4 * m, 3.2 * m, 2.2 * m);
    g.fillStyle = nr <= S.gatter ? "#8f6a43" : "#6d4c2e";
    g.fillRect(bx, by, 3.2 * m, 2.2 * m);
    g.fillStyle = nr <= S.gatter ? "#ffe3a3" : "#f2e6cf";
    g.fillText(String(nr), bx + 1.6 * m, by + 1.2 * m);
  }

  // Ein Schaf: Beine (wenn es rennt), Wolle, Glocke, der schwarze Kopf. Das
  // Lamm ist kleiner; das schwarze Schaf schüttelt den Kopf, wenn es bockt.
  function zeichneSchaf(a, v, sc = 1, alpha = 1) {
    const m = view.m;
    const art = artVon(a);
    if (art === 2) sc *= 0.72;
    const px = X(a.x), py = Y(a.y);
    const bockt = art === 1 && a.ankBis > (state.S?.ms ?? 0);
    const w = bockt ? v.w + Math.sin(state.zeit * 38) * 0.32 : v.w;
    const cw = Math.cos(w) * sc, sw = Math.sin(w) * sc;
    g.globalAlpha = alpha;
    g.setTransform(cw, -sw, sw, cw, px, py);
    const kopf = art === 1 ? "#0e0b0a" : "#1d1815";
    if (v.tempo > 2.5) {
      const b = Math.sin(v.lauf) * 0.5 * m;
      g.fillStyle = kopf;
      for (const [lx, ly, s] of [[1.25, -1.05, 1], [1.25, 1.05, -1], [-1.3, -1.0, -1], [-1.3, 1.0, 1]]) {
        g.beginPath(); g.ellipse(lx * m + s * b, ly * m, 0.32 * m, 0.22 * m, 0, 0, TAU); g.fill();
      }
    }
    const b = schafBild(art);
    g.drawImage(b, -b.width / 2, -b.height / 2);
    const kx = (2.25 + v.nick) * m;
    const klingt = state.zeit - v.glocke < 0.35;
    g.fillStyle = klingt ? "#ffe08a" : "#c9a24c";
    g.beginPath(); g.arc(1.7 * m, 0, (klingt ? 0.42 : 0.32) * m, 0, TAU); g.fill();
    g.fillStyle = kopf;
    g.beginPath(); g.ellipse(kx, 0, 0.8 * m, 0.56 * m, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(kx - 0.35 * m, -0.68 * m, 0.42 * m, 0.17 * m, -0.6, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(kx - 0.35 * m, 0.68 * m, 0.42 * m, 0.17 * m, 0.6, 0, TAU); g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const gl = glanzBild();
    g.globalAlpha = alpha * (art === 1 ? 0.4 : 0.7);
    g.drawImage(gl, px + 0.6 * m * sc - gl.width / 2, py - 0.5 * m * sc - gl.height / 2);
    g.globalAlpha = 1;
  }

  function zeichneHund(x, y, w, lauf, tempo, alpha = 1) {
    const m = view.m;
    const cw = Math.cos(w), sw = Math.sin(w);
    g.globalAlpha = alpha;
    g.setTransform(cw, -sw, sw, cw, X(x), Y(y));
    g.fillStyle = "#1c1a19";
    if (tempo > 3) {
      const b = Math.sin(lauf * 2.2) * 0.55 * m;
      for (const [lx, ly, s] of [[1.0, -0.72, 1], [1.0, 0.72, -1], [-1.2, -0.68, -1], [-1.2, 0.68, 1]]) {
        g.beginPath(); g.ellipse(lx * m + s * b, ly * m, 0.3 * m, 0.2 * m, 0, 0, TAU); g.fill();
      }
    }
    // Der Schwanz wedelt – beim Rennen liegt er flach.
    const wedel = Math.sin(state.zeit * (tempo > 3 ? 6 : 11)) * (tempo > 3 ? 0.3 : 0.75);
    g.strokeStyle = "#1c1a19";
    g.lineWidth = 0.42 * m;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-1.8 * m, 0);
    g.quadraticCurveTo(-2.5 * m, wedel * 0.5 * m, -3.1 * m, wedel * m);
    g.stroke();
    g.fillStyle = "#f2eee6";
    g.beginPath(); g.arc(-3.1 * m, wedel * m, 0.24 * m, 0, TAU); g.fill();
    const b = hundBild();
    g.drawImage(b, -b.width / 2, -b.height / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const m = view.m;
    orte.forEach((o) => {
      // Wem im Live-Modus zugeschaut wird, der ist der Hund selbst – kein
      // Geist dazu, nur sein Name (geist.js, namen).
      if (o.ziel) return;
      const x = o.a / 2, y = o.b / 2;
      const w = Math.abs(o.da) + Math.abs(o.db) > 0.5 ? Math.atan2(o.db, o.da) : Math.PI / 2;
      const sch = scheinBild(o.farbe);
      g.globalAlpha = 0.5 * o.blass;
      g.globalCompositeOperation = "lighter";
      g.drawImage(sch, X(x) - 4 * m, Y(y) - 4 * m, 8 * m, 8 * m);
      g.globalCompositeOperation = "source-over";
      zeichneHund(x, y, w, state.zeit * 8, 0, 0.42 * o.blass);
    });
    const dpr = view.dpr, S = state.S;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const dg = Math.floor(o.b / 2 / L) - Math.floor(S.hund.y / L);
      return { ...o, sx: X(o.a / 2) / dpr, sy: Y(o.b / 2 + 3.2) / dpr, weit: dg ? `${dg > 0 ? "+" : ""}${dg}` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  function zeichneTeile() {
    const m = view.m;
    for (const t of state.teile) {
      const k = t.leben / t.max;
      if (t.art === "funke") {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = clamp(k * 1.4, 0, 1);
        g.fillStyle = "#ffd98c";
        g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * m, 0, TAU); g.fill();
        g.globalCompositeOperation = "source-over";
      } else if (t.art === "gischt") {
        g.globalAlpha = clamp(k * 1.5, 0, 0.85);
        g.fillStyle = "#f3fbfb";
        g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * m, 0, TAU); g.fill();
      } else if (t.art === "feder") {
        g.globalAlpha = clamp(k * 1.5, 0, 0.9);
        g.fillStyle = "#6b4a2b";
        g.beginPath(); g.ellipse(X(t.x), Y(t.y), t.r * m, t.r * 0.35 * m, t.r * 9 + state.zeit * 2.5, 0, TAU); g.fill();
      } else if (t.art === "wolle") {
        g.globalAlpha = clamp(k * 1.4, 0, 0.9);
        g.fillStyle = "#f4efe4";
        g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * (0.6 + 0.6 * (1 - k)) * m, 0, TAU); g.fill();
      } else if (t.art === "nebel" || t.art === "rauch" || t.art === "staub") {
        const a = t.art === "nebel" ? 0.22 : t.art === "rauch" ? 0.2 : 0.22;
        g.globalAlpha = a * Math.sin(k * Math.PI);
        g.fillStyle = t.art === "staub" ? "#d9c49a" : "#eef0f4";
        g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * (2.2 - k) * m, 0, TAU); g.fill();
      } else if (t.art === "kies") {
        g.globalAlpha = clamp(k * 1.3, 0, 1);
        g.fillStyle = "#8f877a";
        g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * (0.3 + 0.7 * k) * m, 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  // Die verlorenen Schafe: Eines stürzt in den Abgrund, treibt den Bach
  // hinab, wird in den Wald geschleppt, vom Adler davongetragen oder
  // verschwindet im Schatten.
  function zeichneVerluste() {
    for (let i = state.verluste.length - 1; i >= 0; i -= 1) {
      const v = state.verluste[i];
      const t = state.zeit - v.t0;
      if (t > 2.6) { state.verluste.splice(i, 1); continue; }
      zeichneVerlust(v, t);
    }
  }

  function zeichneVerlust(v, t) {
    const a = v.schaf;
    const bildA = v.bild || { w: Math.PI / 2, lauf: 0, nick: 0, tempo: 0, glocke: -9 };
    // Ein roter Ring, der sich weitet: Das da ist verloren.
    const ring = (x, y) => {
      const k = clamp(1 - t / 1.4, 0, 1);
      if (k <= 0) return;
      g.globalAlpha = k * (0.7 + 0.3 * Math.sin(t * 14));
      g.strokeStyle = "#ff6a3d";
      g.lineWidth = 0.36 * view.m;
      g.beginPath(); g.arc(X(x), Y(y), (3 + t * 2.5) * view.m, 0, TAU); g.stroke();
      g.globalAlpha = 1;
    };
    if (v.art === "kante") {
      const k = clamp(t / 0.95, 0, 1);
      const aus = v.ab.kante ? v.ab.kante.seite : -1;
      const p = { id: a.id, art: a.art, x: v.x + aus * k * k * 10 + v.vx * 0.15 * k, y: v.y + v.vy * 0.15 * k - k * 2 };
      zeichneSchaf(p, { ...bildA, w: bildA.w + aus * k * 3, tempo: 6 }, 1 - 0.7 * k, 1 - k * k);
      ring(v.x, v.y);
    } else if (v.art === "bach" && v.ab.bach) {
      const fl = flussRichtung(v.ab);
      const x = v.x + fl * 16 * Math.min(t, 1.6);
      const p = { id: a.id, art: a.art, x, y: kern.bachY(v.ab.bach, x) + Math.sin(t * 9) * 0.5 };
      const sinkt = clamp((t - 0.6) / 0.9, 0, 1);
      zeichneSchaf(p, { ...bildA, w: bildA.w + Math.sin(t * 5) * 0.6, tempo: 0 }, 1 - 0.25 * sinkt, 1 - sinkt);
      ring(p.x, p.y);
    } else if (v.art === "wolf" && v.wolf) {
      // Der Wolf schleppt es in den Wald.
      const k = clamp((t - 0.25) / 1.3, 0, 1), e = k * k;
      const sg = v.wolf.seite, ziel = sg < 0 ? -10 : W + 10;
      const wx = v.wolf.x + (ziel - v.wolf.x) * e, wy = v.wolf.y + Math.sin(k * 3) * 1.5;
      const p = { id: a.id, art: a.art, x: wx - sg * 3.2, y: wy };
      const weg = clamp((k - 0.6) / 0.4, 0, 1);
      zeichneSchaf(p, { ...bildA, w: sg < 0 ? Math.PI : 0, tempo: 0 }, 1, 1 - weg);
      zeichneWolf(wx, wy, sg < 0 ? Math.PI : 0, state.zeit * 14, k > 0 ? 20 : 0, 1 - weg * 0.6);
      ring(v.x, v.y);
    } else if (v.art === "adler" && v.adler) {
      // Der Adler trägt es davon: hoch und hangauf. Das Schaf hängt in
      // seinen Fängen, sein Schatten bleibt am Boden zurück und verblasst.
      const k = clamp(t / 1.5, 0, 1), e = k * k;
      const sx = v.adler.ux < 0 ? -1 : 1;
      const gx = v.x + sx * 16 * e, gy = v.y + 34 * e;
      const hoch = 0.12 + 1.4 * k;
      const weg = clamp((k - 0.75) / 0.25, 0, 1);
      const sch = schattenBild();
      g.globalAlpha = (1 - k) * 0.8;
      g.drawImage(sch, X(gx - 1.7) - sch.width / 2, Y(gy - 1.0) - sch.height / 2);
      g.globalAlpha = 1;
      const ox = hoch * 5, oy = hoch * 8;
      zeichneSchaf({ id: a.id, art: a.art, x: gx + ox, y: gy + oy - 1.4 }, { ...bildA, w: Math.atan2(34, sx * 16) + Math.sin(t * 9) * 0.25, tempo: 0, nick: 0.2 }, 1 + 0.3 * hoch, 1 - weg);
      zeichneAdler(gx, gy, Math.atan2(34, sx * 16), state.adlerBild.schlag + t * 13, hoch, 1 - weg, 1);
      ring(v.x, v.y);
    } else {
      zeichneSchaf(a, bildA, 1, clamp(1 - t / 1.1, 0, 1));
      ring(v.x, v.y);
    }
  }

  // Wer in Gefahr ist, bekommt einen roten Ring – je näher, desto kräftiger.
  function zeichneGefahr() {
    const S = state.S, m = view.m;
    if (state.endet) return;
    g.lineWidth = 0.32 * m;
    for (const a of S.schafe) {
      const gef = kern.gefahrVon(S, a);
      if (gef < 0.3) continue;
      const k = (gef - 0.3) / 0.7;
      g.globalAlpha = clamp(k * (0.65 + 0.35 * Math.sin(state.zeit * 14)), 0, 1);
      g.strokeStyle = "#ff6a3d";
      g.beginPath(); g.arc(X(a.x), Y(a.y), (3.2 - k * 0.6) * m, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Der Wolf, von oben: grau, ein dunkler Sattel, die Halskrause, spitze
  // Ohren. Beine und Rute kommen beim Zeichnen dazu.
  function wolfBild() {
    const u = view.m;
    return bild("wolf", 8 * u, 8 * u, (q, w) => {
      const c = w / 2;
      const ell = (x, y, rx, ry, f, rot = 0) => {
        q.fillStyle = f;
        q.beginPath(); q.ellipse(c + x * u, c + y * u, rx * u, ry * u, rot, 0, TAU); q.fill();
      };
      ell(-0.2, 0, 2.15, 0.95, "#6f675d");
      ell(-0.55, 0, 1.5, 0.52, "#47413a");
      ell(0.9, 0, 0.78, 1.02, "#7d7468");
      ell(2.0, 0, 0.74, 0.62, "#695f55");
      ell(2.72, 0, 0.48, 0.27, "#8a8070");
      ell(3.12, 0, 0.13, 0.13, "#0f0d0c");
      q.fillStyle = "#3b3631";
      for (const sg of [-1, 1]) {
        q.beginPath();
        q.moveTo(c + 1.95 * u, c + sg * 0.25 * u);
        q.lineTo(c + 1.35 * u, c + sg * 0.95 * u);
        q.lineTo(c + 1.6 * u, c + sg * 0.3 * u);
        q.closePath();
        q.fill();
      }
      ell(-0.4, -0.38, 1.5, 0.24, "rgba(255,232,196,0.14)");
    });
  }

  // w: Blickrichtung, lauf: Schritt, tempo: wie schnell (für die Beine).
  function zeichneWolf(x, y, w, lauf, tempo, alpha = 1) {
    const m = view.m;
    const cw = Math.cos(w), sw = Math.sin(w);
    g.globalAlpha = alpha;
    // Sein Schatten.
    const sch = schattenBild();
    g.drawImage(sch, X(x - 1.8) - sch.width * 0.55, Y(y - 1.1) - sch.height * 0.45, sch.width * 1.1, sch.height * 0.9);
    g.setTransform(cw, -sw, sw, cw, X(x), Y(y));
    g.fillStyle = "#3b3631";
    if (tempo > 3) {
      const b = Math.sin(lauf) * 0.7 * m;
      for (const [lx, ly, s] of [[1.2, -0.85, 1], [1.2, 0.85, -1], [-1.5, -0.8, -1], [-1.5, 0.8, 1]]) {
        g.beginPath(); g.ellipse(lx * m + s * b, ly * m, 0.38 * m, 0.24 * m, 0, 0, TAU); g.fill();
      }
    }
    // Die Rute: buschig, die Spitze dunkel – beim Rennen gestreckt.
    const wedel = Math.sin(state.zeit * 7) * (tempo > 3 ? 0.25 : 0.5);
    g.lineCap = "round";
    g.strokeStyle = "#5f574e";
    g.lineWidth = 0.75 * m;
    g.beginPath(); g.moveTo(-2.1 * m, 0); g.quadraticCurveTo(-3 * m, wedel * 0.5 * m, -3.8 * m, wedel * m); g.stroke();
    g.fillStyle = "#2a2622";
    g.beginPath(); g.arc(-3.9 * m, wedel * m, 0.36 * m, 0, TAU); g.fill();
    const b = wolfBild();
    g.drawImage(b, -b.width / 2, -b.height / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
  }

  // Er lauert: Am Waldrand zittern die Büsche, zwei Augen leuchten – und an
  // der Mauer glüht es rot, damit man es auch aus dem Augenwinkel sieht.
  function zeichneWolfLauert(w) {
    const m = view.m, sg = w.seite;
    const t = state.zeit - wolfBildVon(w.id).seit;
    const rand = sg < 0 ? 0 : W;
    const ein = clamp(t * 3, 0, 1);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = ein * (0.42 + 0.24 * Math.sin(state.zeit * 9));
    const sch = scheinBild("#ff6a3d");
    g.drawImage(sch, X(rand - sg * 1.5) - 9 * m, Y(w.y) - 11 * m, 18 * m, 22 * m);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    // Es raschelt auf der Mauer …
    for (let i = 0; i < 7; i += 1) {
      const zit = Math.sin(state.zeit * 31 + i * 1.7) * 0.45;
      const bx = rand + sg * (0.9 + (i % 3) * 0.9) + zit, by = w.y + (i - 3) * 1.15;
      g.fillStyle = i % 2 ? "#1d3720" : "#28452a";
      g.beginPath(); g.arc(X(bx), Y(by), (1.3 + (i % 3) * 0.22) * m, 0, TAU); g.fill();
    }
    // Wellen laufen vom Rascheln weg: Dort ist etwas.
    g.strokeStyle = "#ffb347";
    g.lineWidth = 0.3 * m;
    for (let i = 0; i < 2; i += 1) {
      const p = ((t * 0.9 + i * 0.5) % 1 + 1) % 1;
      g.globalAlpha = ein * (1 - p) * 0.75;
      g.beginPath(); g.arc(X(rand), Y(w.y), (2.5 + p * 8) * m, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
    // … und ein grauer Kopf schiebt sich vor und zurück.
    const vor = ein * (0.55 + 0.45 * Math.sin(t * 2.4));
    const kx = rand + sg * (0.8 - 1.8 * vor);
    g.fillStyle = "#3a3532";
    for (const dy of [-1, 1]) {
      g.beginPath(); g.ellipse(X(kx + sg * 0.7), Y(w.y + dy), 0.7 * m, 0.48 * m, 0, 0, TAU); g.fill();
    }
    g.fillStyle = "#57514c";
    g.beginPath(); g.ellipse(X(kx), Y(w.y), 1.7 * m, 1.35 * m, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(X(kx - sg * 1.5), Y(w.y), 0.9 * m, 0.6 * m, 0, 0, TAU); g.fill();
    g.fillStyle = "#151211";
    g.beginPath(); g.arc(X(kx - sg * 2.25), Y(w.y), 0.3 * m, 0, TAU); g.fill();
    // Die Augen blinzeln ab und zu.
    const zu = (state.zeit * 1.3) % 1 > 0.92;
    if (!zu) {
      for (const dy of [-0.55, 0.55]) {
        const ex = X(kx - sg * 0.7), ey = Y(w.y + dy);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.7 * ein;
        const gl = scheinBild("#ffd84a");
        g.drawImage(gl, ex - 1.6 * m, ey - 1.6 * m, 3.2 * m, 3.2 * m);
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
        g.fillStyle = "#ffe46a";
        g.beginPath(); g.ellipse(ex, ey, 0.4 * m, 0.27 * m, 0, 0, TAU); g.fill();
      }
    }
  }

  function zeichneWoelfe() {
    for (const w of state.S.woelfe) {
      if (w.art === "lauert") { zeichneWolfLauert(w); continue; }
      const wb = wolfBildVon(w.id);
      const ab = w.art === "flieht" ? clamp((Math.abs(w.x - 50) - 50) / 12, 0, 1) : 0;
      zeichneWolf(w.x, w.y, wb.w, wb.lauf, wb.tempo, 1 - ab);
    }
  }

  // Über jedem Wolf sein Balken: Er füllt sich nur, solange der Hund nah
  // ist (der Kreis um den Wolf zeigt, wie nah) – erst wenn er voll ist,
  // flieht der Wolf. Beim ersten Wolf steht dabei, was zu tun ist.
  function zeichneBalken() {
    const S = state.S, m = view.m;
    if (state.endet) return;
    for (const w of S.woelfe) {
      if (w.art === "flieht") continue;
      const wb = wolfBildVon(w.id);
      const ein = clamp((state.zeit - wb.seit) * 3, 0, 1);
      const x = clamp(w.x, 9, W - 9), y = w.y;
      // Der Kreis: so nah muss der Hund.
      g.globalAlpha = ein * (w.nah ? 0.55 + 0.25 * Math.sin(state.zeit * 16) : 0.28);
      g.strokeStyle = w.nah ? "#ffd25a" : "#fff4dc";
      g.lineWidth = (w.nah ? 0.34 : 0.22) * m;
      g.setLineDash(w.nah ? [] : [0.9 * m, 1.1 * m]);
      g.beginPath(); g.arc(X(clamp(w.x, -1, W + 1)), Y(y), K.WOLF_NAH * m, 0, TAU); g.stroke();
      g.setLineDash([]);
      // Der Balken.
      const bw = 12, bh = 1.7, bx = x - bw / 2, by = y + 5.6;
      const k = clamp(wb.balken, 0, 1);
      g.globalAlpha = ein * 0.85;
      g.fillStyle = "rgba(20,14,10,0.78)";
      g.beginPath(); g.roundRect(X(bx) - 0.3 * m, Y(by + bh / 2) - 0.3 * m, (bw + 0.6) * m, (bh + 0.6) * m, (bh / 2 + 0.3) * m); g.fill();
      if (k > 0.005) {
        g.globalAlpha = ein;
        g.fillStyle = k > 0.8 ? "#ffe08a" : w.nah ? "#ffb347" : "#d9824a";
        g.beginPath(); g.roundRect(X(bx), Y(by + bh / 2), Math.max(bh, bw * k) * m, bh * m, (bh / 2) * m); g.fill();
        if (w.nah) {
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = ein * (0.3 + 0.2 * Math.sin(state.zeit * 16));
          g.drawImage(scheinBild("#ffb347"), X(bx + bw * k) - 2.2 * m, Y(by) - 2.2 * m, 4.4 * m, 4.4 * m);
          g.globalCompositeOperation = "source-over";
        }
      }
      if (w.id === 1 && S.gatter <= 1) {
        g.globalAlpha = ein * 0.95;
        g.font = `800 ${Math.round(2.3 * m)}px system-ui, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineJoin = "round";
        g.lineWidth = 0.5 * m;
        g.strokeStyle = "rgba(30,18,10,0.85)";
        const text = w.nah ? "dranbleiben!" : "Hund hin – vertreiben";
        const tx = clamp(x, 14, W - 14);
        g.strokeText(text, X(tx), Y(by + 3.4));
        g.fillStyle = "#fff4dc";
        g.fillText(text, X(tx), Y(by + 3.4));
      }
    }
    g.globalAlpha = 1;
  }

  // Der Adler, von oben: breite Schwingen mit gespreizten Fingern, der
  // helle Kopf, der Fächer des Schwanzes. spann: wie weit die Flügel offen
  // sind (beim Schlag und im Sturz kürzer).
  function adlerPfad(spann) {
    const m = view.m;
    g.beginPath();
    for (const sg of [-1, 1]) {
      const s = 6.4 * spann;
      g.moveTo(0.9 * m, sg * 0.6 * m);
      g.quadraticCurveTo(0.9 * m, sg * s * 0.55 * m, 0.1 * m, sg * s * m);
      for (let f = 0; f < 4; f += 1) {
        const fx = 0.1 - f * 0.42, fy = s - f * 0.18;
        g.lineTo((fx - 0.3) * m, sg * (fy + 0.35) * m);
        g.lineTo((fx - 0.5) * m, sg * (fy - 0.15) * m);
      }
      g.quadraticCurveTo(-1.6 * m, sg * s * 0.5 * m, -0.9 * m, sg * 0.5 * m);
      g.closePath();
    }
  }

  // Der Adler mit seinem Schatten: x, y der Punkt am Boden unter ihm; hoch
  // (0 am Boden, 1 kreisend) hebt ihn vom Schatten ab und macht ihn grösser.
  function zeichneAdler(x, y, w, schlag, hoch, alpha = 1, falte = 0) {
    const m = view.m, GROSS = 1.45;
    const spann = (0.78 + 0.22 * Math.cos(schlag)) * (1 - 0.42 * falte);
    const cw = Math.cos(w), sw = Math.sin(w);
    // Der Schatten am Boden: je höher, desto blasser und weicher.
    g.globalAlpha = alpha * (0.42 - 0.2 * clamp(hoch, 0, 1.4));
    g.fillStyle = "#0b0d16";
    const sc0 = GROSS * (1 + 0.15 * hoch);
    g.setTransform(cw * sc0, -sw * sc0, sw * sc0, cw * sc0, X(x), Y(y));
    adlerPfad(spann);
    g.fill();
    g.beginPath(); g.ellipse(0, 0, 2.3 * m, 0.75 * m, 0, 0, TAU); g.fill();
    // Der Vogel selbst, über dem Schatten.
    const sc = GROSS * (1 + 0.34 * hoch);
    g.setTransform(cw * sc, -sw * sc, sw * sc, cw * sc, X(x + hoch * 5), Y(y + hoch * 8));
    g.globalAlpha = alpha;
    g.fillStyle = "#4a3220";
    adlerPfad(spann);
    g.fill();
    // Die Deckfedern heller, ein Glanz der Abendsonne.
    g.fillStyle = "#7a5634";
    for (const sg of [-1, 1]) {
      g.beginPath(); g.ellipse(0.25 * m, sg * 2.2 * spann * m, 0.7 * m, 1.9 * spann * m, sg * 0.12, 0, TAU); g.fill();
    }
    g.fillStyle = "#5b3d24";
    g.beginPath(); g.moveTo(-1.6 * m, -0.5 * m); g.lineTo(-3.5 * m, -1.25 * m); g.lineTo(-3.75 * m, 0); g.lineTo(-3.5 * m, 1.25 * m); g.lineTo(-1.6 * m, 0.5 * m); g.closePath(); g.fill();
    g.fillStyle = "#3d2817";
    g.beginPath(); g.ellipse(-0.2 * m, 0, 2.2 * m, 0.82 * m, 0, 0, TAU); g.fill();
    g.fillStyle = "#d9b26a";
    g.beginPath(); g.ellipse(1.75 * m, 0, 0.78 * m, 0.62 * m, 0, 0, TAU); g.fill();
    g.fillStyle = "#f2c94c";
    g.beginPath(); g.moveTo(2.4 * m, -0.28 * m); g.lineTo(3.05 * m, 0); g.lineTo(2.4 * m, 0.28 * m); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,214,150,0.18)";
    g.beginPath(); g.ellipse(0.2 * m, -1.6 * spann * m, 0.5 * m, 2.6 * spann * m, -0.1, 0, TAU); g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
  }

  // Der Adler hat ein Schaf im Auge: Ein Kreis zieht sich um das Schaf
  // zusammen, so schnell wie er herabstösst – ist er geschlossen, packt er
  // zu. Kurz davor schreit er.
  function zeichneAdlerZiel() {
    const S = state.S, A = S.adler, m = view.m;
    if (!A || A.art !== "zielt" || state.endet) return;
    const a = A.ziel;
    const t = S.ms - A.ab, k = clamp(t / A.warn, 0, 1);
    const r = 1.2 + A.r;
    const rot = Math.round(255), gr = Math.round(190 - 120 * k), bl = Math.round(90 - 50 * k);
    g.globalAlpha = 0.5 + 0.45 * k;
    g.strokeStyle = `rgb(${rot},${gr},${bl})`;
    g.lineWidth = (0.3 + 0.25 * k) * m;
    g.setLineDash([1.6 * m, 1 * m]);
    g.lineDashOffset = -state.zeit * 6 * m;
    g.beginPath(); g.arc(X(a.x), Y(a.y), r * m, 0, TAU); g.stroke();
    g.setLineDash([]);
    g.lineDashOffset = 0;
    // Der Schrei: Ein Ausrufezeichen springt über dem Schaf auf.
    const ts = state.zeit - state.adlerBild.schrei;
    if (A.schrie && ts < 0.8) {
      const hupf = ts < 0.12 ? ts / 0.12 : 1;
      g.globalAlpha = 1;
      g.font = `900 ${Math.round(3.2 * m * (0.6 + 0.4 * hupf))}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = 0.5 * m;
      g.strokeStyle = "rgba(30,18,10,0.85)";
      g.strokeText("!", X(a.x), Y(a.y + 5.5));
      g.fillStyle = "#ff8a5a";
      g.fillText("!", X(a.x), Y(a.y + 5.5));
    }
    if (A.frueh) {
      g.globalAlpha = 0.9;
      g.font = `800 ${Math.round(1.8 * m)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = 0.45 * m;
      g.strokeStyle = "rgba(30,18,10,0.85)";
      g.strokeText("zu früh – kurz weg", X(a.x), Y(a.y - 5));
      g.fillStyle = "#ffb38a";
      g.fillText("zu früh – kurz weg", X(a.x), Y(a.y - 5));
    }
    g.globalAlpha = 1;
  }

  function zeichneAdlerImBild() {
    const A = state.S.adler;
    if (!A) return;
    const ab = state.adlerBild;
    const t = state.S.ms - A.ab;
    const falte = A.art === "zielt" ? clamp(t / A.warn, 0, 1) : 0;
    const weg = A.art === "zieht" ? clamp(t / K.ADLER_ZIEHT, 0, 1) : 0;
    const ein = A.art === "kommt" ? clamp(t / 400, 0, 1) : 1;
    zeichneAdler(A.x, A.y, ab.w, ab.schlag, A.hoch, ein * (1 - weg * weg), falte);
  }

  // Die Herde, als Ring um sie: golden, wenn sie dicht beisammen ist – so
  // sieht man, ob sie die Punkte für die dichte Herde holt. Er zeigt sich,
  // wenn sie dem Gatter nahe kommt, und solange sie hindurchzieht.
  function zeichneHerde() {
    const hb = state.herdeBild;
    if (!hb || hb.sicht <= 0.02 || state.endet || state.phase === "bereit") return;
    const m = view.m;
    const gold = hb.t;
    const rr = Math.round(232 + (255 - 232) * gold), gg = Math.round(232 + (208 - 232) * gold), bb = Math.round(240 + (96 - 240) * gold);
    g.globalAlpha = hb.sicht * (0.2 + 0.5 * gold);
    g.strokeStyle = `rgb(${rr},${gg},${bb})`;
    g.lineWidth = (0.26 + 0.14 * gold) * m;
    g.setLineDash(gold > 0.97 ? [] : [1.4 * m, 1.1 * m]);
    g.lineDashOffset = -state.zeit * 2 * m;
    g.beginPath(); g.arc(X(hb.x), Y(hb.y), hb.r * m, 0, TAU); g.stroke();
    g.setLineDash([]);
    g.lineDashOffset = 0;
    g.globalAlpha = 1;
  }

  // Bockt ein schwarzes Schaf, steht ein Ausrufezeichen über ihm: hüpfend,
  // solange es den Kopf schüttelt, und leiser, solange es davonläuft.
  function zeichneTrotz() {
    const S = state.S, m = view.m;
    if (state.endet) return;
    for (const a of S.schafe) {
      if (a.art !== 1) continue;
      const ank = a.ankBis > S.ms;
      if (!ank && !(a.ausBis > S.ms)) continue;
      const k = ank ? 1 - (a.ankBis - S.ms) / K.TROTZ_ANK : 1;
      const hupf = ank ? Math.abs(Math.sin(k * Math.PI * 2)) * 0.8 : 0;
      const x = X(a.x), y = Y(a.y + 5 + hupf);
      const sc = k < 0.18 ? 0.5 + k / 0.18 * 0.5 : ank ? 1 : 0.8;
      g.globalAlpha = ank ? 0.45 : 0.2;
      g.drawImage(scheinBild("#ff9a3c"), x - 3.4 * m, y - 3.4 * m, 6.8 * m, 6.8 * m);
      g.globalAlpha = ank ? 1 : 0.8;
      g.fillStyle = "rgba(24,16,12,0.85)";
      g.beginPath(); g.arc(x, y, 1.8 * m * sc, 0, TAU); g.fill();
      g.strokeStyle = "#ffb347";
      g.lineWidth = 0.3 * m;
      g.stroke();
      g.fillStyle = "#ffc062";
      g.fillRect(x - 0.24 * m * sc, y - 1.15 * m * sc, 0.48 * m * sc, 1.4 * m * sc);
      g.beginPath(); g.arc(x, y + 0.82 * m * sc, 0.27 * m * sc, 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
  }

  // Über dem Gatter, was es gebracht hat: die Punkte fürs Tempo, darunter
  // die für die dichte Herde. Sie steigen auf und verblassen.
  function zeichneAnzeigen() {
    const m = view.m;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let i = state.anzeigen.length - 1; i >= 0; i -= 1) {
      const a = state.anzeigen[i];
      const t = state.zeit - a.t0;
      if (t > 1.8) { state.anzeigen.splice(i, 1); continue; }
      const k = t / 1.8;
      const y = a.y + 2 + t * 4;
      const sc = t < 0.15 ? 0.6 + t / 0.15 * 0.4 : 1;
      g.globalAlpha = 1 - k * k;
      g.lineJoin = "round";
      g.font = `900 ${Math.round(3.4 * m * sc)}px system-ui, sans-serif`;
      g.lineWidth = 0.5 * m;
      g.strokeStyle = "rgba(30,18,10,0.85)";
      const text = `+${a.tempo + a.dicht + a.herde}`;
      g.strokeText(text, X(a.x), Y(y));
      g.fillStyle = a.tempo >= 7 ? "#ffe08a" : a.tempo >= 4 ? "#ffd2a0" : "#e8dccb";
      g.fillText(text, X(a.x), Y(y));
      g.font = `800 ${Math.round(2 * m * sc)}px system-ui, sans-serif`;
      const z = [`${a.schafe} ${a.schafe === 1 ? "Schaf" : "Schafe"}`];
      if (a.dicht > 0) z.push(`+${a.dicht} dicht`);
      z.forEach((d, i) => {
        g.strokeText(d, X(a.x), Y(y - 3.2 - i * 2.6));
        g.fillStyle = i ? "#ffd46a" : "#f4efe4";
        g.fillText(d, X(a.x), Y(y - 3.2 - i * 2.6));
      });
    }
    g.globalAlpha = 1;
  }

  // Kurze Worte im Bild: Sie springen auf, steigen und verblassen.
  function zeichneWorte() {
    const m = view.m;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    for (let i = state.worte.length - 1; i >= 0; i -= 1) {
      const w = state.worte[i];
      const t = state.zeit - w.t0;
      if (t > 1.1) { state.worte.splice(i, 1); continue; }
      const sc = t < 0.12 ? 0.6 + t / 0.12 * 0.4 : 1;
      g.globalAlpha = 1 - (t / 1.1) ** 2;
      g.font = `900 ${Math.round(2.8 * m * sc)}px system-ui, sans-serif`;
      g.lineWidth = 0.5 * m;
      g.strokeStyle = "rgba(30,18,10,0.85)";
      g.strokeText(w.text, X(w.x), Y(w.y + t * 3));
      g.fillStyle = w.farbe;
      g.fillText(w.text, X(w.x), Y(w.y + t * 3));
    }
    g.globalAlpha = 1;
  }

  // Die Herde, oben links: So viele Schafe sind noch dabei – jedes bringt
  // an jedem Gatter Punkte, und ist keines mehr da, ist Schluss. Verliert
  // sie eines, zuckt die Zahl rot; kommt eines dazu, leuchtet sie auf.
  function zeichneHerdeZahl() {
    const S = state.S;
    if (!S || state.phase === "bereit") return;
    const ein = clamp((state.zeit - state.losZeit) / 0.35, 0, 1);
    if (ein <= 0) return;
    const z = state.zaehler, dpr = view.dpr;
    const weniger = clamp(1 - (state.zeit - z.weniger) / 0.7, 0, 1);
    const mehr = clamp(1 - (state.zeit - z.mehr) / 0.7, 0, 1);
    const zuck = weniger > 0 ? Math.sin(state.zeit * 70) * 3 * weniger : 0;
    const x = 12 + zuck, y = (view.frei || 0) + 16, h = 30, w = 64;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = (state.endet ? 0.6 : 1) * ein;
    g.fillStyle = weniger > 0 ? `rgba(${Math.round(18 + 120 * weniger)},13,20,0.7)` : "rgba(18,13,28,0.62)";
    g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
    // Ein Schäfchen von der Seite: Beine, Wolle, der schwarze Kopf.
    g.fillStyle = "#1d1815";
    for (const lx of [10.5, 13.5, 18.5, 21.5]) g.fillRect(x + lx, y + 16, 1.7, 8);
    g.fillStyle = "#f4efe4";
    for (const [dx, dy, r] of [[11.5, 13.5, 3.6], [15.5, 11, 3.8], [19.5, 11.5, 3.6], [22, 14.5, 3.2], [16.5, 15.5, 3.8], [12.5, 16, 2.8]]) {
      g.beginPath(); g.arc(x + dx, y + dy, r, 0, TAU); g.fill();
    }
    g.fillStyle = "#5a5049";
    g.beginPath(); g.ellipse(x + 27, y + 11.5, 3.1, 2.2, 0.45, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(x + 24.6, y + 9.6, 1.7, 0.75, -0.6, 0, TAU); g.fill();
    g.font = `900 ${Math.round(17 * (1 + 0.25 * mehr))}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = weniger > 0.05 ? "#ff8a6a" : mehr > 0.05 ? "#ffe08a" : "#fff4dc";
    g.fillText(String(z.n), x + 46, y + h / 2 + 1);
    g.restore();
    g.globalAlpha = 1;
  }

  // Die Uhr des nächsten Gatters, oben in der Mitte: Sie zeigt, wie viele
  // Punkte das Tempo jetzt noch bringt. Der Ring läuft mit, innen ein feiner
  // zweiter, solange sie noch stillsteht. Vor dem ersten Tipp steht dort der
  // Hinweis – die Uhr blendet sich erst mit dem Start ein.
  function zeichneUhr() {
    const S = state.S;
    if (!S || state.phase === "bereit") return;
    const ein = clamp((state.zeit - state.losZeit) / 0.35, 0, 1);
    if (ein <= 0) return;
    const dpr = view.dpr;
    const rest = kern.tempoRest(S);
    const zahl = Math.ceil(rest);
    if (zahl < state.uhrZuletzt && !state.endet) state.uhrZuck = state.zeit;
    state.uhrZuletzt = zahl;
    const r = 21, cx = view.cssW / 2, cy = (view.frei || 0) + 10 + r;
    const zuck = clamp(1 - (state.zeit - state.uhrZuck) / 0.28, 0, 1);
    const sc = 1 + 0.14 * zuck;
    g.save();
    g.setTransform(dpr * sc, 0, 0, dpr * sc, cx * dpr, cy * dpr);
    g.globalAlpha = (state.endet ? 0.5 : 1) * ein;
    g.fillStyle = "rgba(18,13,28,0.62)";
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.14)";
    g.lineWidth = 4;
    g.beginPath(); g.arc(0, 0, r - 3.5, 0, TAU); g.stroke();
    const farbe = zahl >= 7 ? "#ffd27a" : zahl >= 4 ? "#ffa04a" : zahl >= 1 ? "#ff5f3d" : "#8a8494";
    g.strokeStyle = farbe;
    g.lineCap = "round";
    if (rest > 0.01) {
      g.beginPath(); g.arc(0, 0, r - 3.5, -Math.PI / 2, -Math.PI / 2 + TAU * (rest / K.TEMPO_MAX)); g.stroke();
    }
    // Die Frist: solange die Uhr noch stillsteht, ein feiner Ring innen.
    const d = kern.uhrDauer(S.gatter + 1), frist = d * K.TEMPO_FRIST, t = S.ms - S.uhrAb;
    if (t < frist) {
      g.strokeStyle = "rgba(255,244,220,0.55)";
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, r - 8, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - t / frist)); g.stroke();
    }
    g.fillStyle = farbe;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "900 19px system-ui, sans-serif";
    g.fillText(String(zahl), 0, 1);
    g.font = "800 9px system-ui, sans-serif";
    g.fillStyle = "rgba(255,244,220,0.8)";
    g.fillText("TEMPO", 0, r + 9);
    g.restore();
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !state.S || !view.feldPx) return;
    const S = state.S, m = view.m;
    const pw = canvas.width, ph = canvas.height;
    const wackel = ruhig() ? 0 : state.stoss * 1.4 * view.dpr;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (dx || dy) { g.fillStyle = "#16241a"; g.fillRect(0, 0, pw, ph); }
    const basis = ph + Math.round(state.kam * m) + dy;
    const x0 = view.feldX0 + dx;
    X = (x) => x0 + (x + RAND) * m;
    Y = (y) => basis - y * m;
    const von = Math.max(-1, Math.floor(state.kam / L));
    const bis = Math.floor((state.kam + ph / m) / L);
    for (let s = von; s <= bis; s += 1) g.drawImage(kachel(s), dx, basis - (s + 1) * view.TH);
    // Die Strömung: Striche ziehen mit dem Bach, so schnell wie er (und je
    // stärker er ist, desto länger). Über der Furt wandern Pfeilspitzen
    // bachab – dorthin treibt es, wer hinüberwatet.
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let s = Math.max(0, von); s <= bis; s += 1) {
      const ab = kern.abschnittBei(S.W, s * L + 1);
      if (!ab.bach) continue;
      const b = ab.bach, fl = b.fl, sp = b.strom;
      const xL = -view.feldX0 / m - RAND, span = pw / m;
      g.strokeStyle = "rgba(240,252,255,0.6)";
      g.lineWidth = 0.16 * m;
      g.beginPath();
      for (let i = 0; i < 26; i += 1) {
        const x = xL + ((((i * 0.618) % 1) * span + state.zeit * fl * sp * (1.3 + (i % 4) * 0.3)) % span + span) % span;
        const y = kern.bachY(b, x) + (((i * 0.37) % 1) - 0.5) * b.halb * 1.5;
        const l = 0.6 + (i % 3) * 0.4 + sp * 0.18;
        g.moveTo(X(x), Y(y)); g.lineTo(X(x + fl * l), Y(y + b.k * fl * l));
      }
      g.stroke();
      // Treibgut: Äste und Laub ziehen so schnell wie die Strömung vorbei –
      // daran sieht man, wie stark sie ist.
      for (let i = 0; i < 8; i += 1) {
        const x = xL + ((((i * 0.383 + s * 0.171) % 1) * span + state.zeit * fl * sp * (0.85 + (i % 3) * 0.12)) % span + span) % span;
        const y = kern.bachY(b, x) + ((((i * 0.53 + s * 0.29) % 1) - 0.5) * b.halb * 1.4);
        if (i % 3 === 0) {
          const w = Math.atan2(b.k, 1) + Math.sin(state.zeit * 1.3 + i) * 0.4;
          const cw = Math.cos(w) * 1.5, sw = Math.sin(w) * 1.5;
          g.strokeStyle = "#5a4026";
          g.lineWidth = 0.32 * m;
          g.beginPath(); g.moveTo(X(x - cw), Y(y - sw)); g.lineTo(X(x + cw), Y(y + sw));
          g.moveTo(X(x + cw * 0.2), Y(y + sw * 0.2)); g.lineTo(X(x + cw * 0.5 - sw * 0.5), Y(y + sw * 0.5 + cw * 0.5));
          g.stroke();
        } else {
          g.fillStyle = i % 3 === 1 ? "#8fae4a" : "#d4a23c";
          g.beginPath(); g.ellipse(X(x), Y(y), 0.55 * m, 0.32 * m, state.zeit * (1 + i * 0.3) + i, 0, TAU); g.fill();
        }
      }
      const fw = b.fb - b.fa, n = Math.max(3, Math.round(fw / 8));
      g.strokeStyle = "rgba(236,250,255,0.75)";
      g.lineWidth = 0.22 * m;
      for (const [reihe, versatz] of [[-0.45, 0.5], [0, 0], [0.45, 0.25]]) {
        for (let i = 0; i < n; i += 1) {
          const u = (((i + versatz) / n + state.zeit * sp * 0.9 / fw) % 1 + 1) % 1;
          const x = b.fa + u * fw, y = kern.bachY(b, x) + reihe * b.halb;
          g.globalAlpha = Math.sin(u * Math.PI) * 0.6;
          g.beginPath();
          g.moveTo(X(x - fl * 0.9), Y(y + 0.75)); g.lineTo(X(x), Y(y)); g.lineTo(X(x - fl * 0.9), Y(y - 0.75));
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
    // Die Zäune mit ihren Gattern.
    g.font = `800 ${Math.round(1.5 * m)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let s = Math.max(0, von - 1); s <= bis; s += 1) zeichneZaun(s);
    // Die Schatten, dann die Schafe – die hinteren zuerst.
    const sch = schattenBild();
    const reihe = S.schafe.slice().sort((a, b) => b.y - a.y);
    for (const a of reihe) g.drawImage(sch, X(a.x - 1.7) - sch.width / 2, Y(a.y - 1.0) - sch.height / 2);
    const H = S.hund;
    g.globalAlpha = 0.85;
    g.drawImage(sch, X(H.x - 1.5) - sch.width * 0.4, Y(H.y - 0.9) - sch.height * 0.35, sch.width * 0.8, sch.height * 0.7);
    g.globalAlpha = 1;
    zeichneGeister();
    zeichneHerde();
    zeichneAdlerZiel();
    for (const a of reihe) {
      if (a.y < state.kam - 6 || a.y > state.kam + ph / m + 6) continue;
      zeichneSchaf(a, state.bild.get(a.id) || { w: Math.PI / 2, lauf: 0, nick: 0, tempo: 0, glocke: -9 });
    }
    zeichneWoelfe();
    zeichneVerluste();
    // Der Fluchtkreis des Hundes: so nah, und die Schafe weichen.
    const neu = state.neuling && S.gatter === 0;
    if (state.phase === "bereit" || ((state.phase === "spiel" || state.phase === "zuschauen") && state.ziel.c & 1 && !state.endet)) {
      const puls = state.phase === "bereit" ? 0.3 + 0.18 * Math.sin(state.zeit * 3.4) : neu ? 0.22 : 0.12;
      g.globalAlpha = puls;
      g.strokeStyle = "#fff4dc";
      g.lineWidth = 0.3 * m;
      g.setLineDash([1.2 * m, 1.4 * m]);
      g.beginPath(); g.arc(X(H.x), Y(H.y), K.R_FLUCHT * m, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }
    // Verbunden: Solange ein Finger liegt (oder die Maus im Bild ist),
    // leuchtet, wohin der Hund will, und ein feiner Ring liegt um ihn – wie
    // der Zeiger auf einem Touchpad. Hebt der Finger ab, verblasst beides.
    const band = state.band;
    if (band > 0.02) {
      const zx = state.ziel.a / 2, zy = state.ziel.b / 2;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.55 * band;
      g.drawImage(scheinBild("#ffcf8a"), X(zx) - 2.6 * m, Y(zy) - 2.6 * m, 5.2 * m, 5.2 * m);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 0.9 * band;
      g.fillStyle = "#fff4dc";
      g.beginPath(); g.arc(X(zx), Y(zy), 0.42 * m, 0, TAU); g.fill();
      g.globalAlpha = 0.5 * band;
      g.strokeStyle = "#fff4dc";
      g.lineWidth = 0.24 * m;
      g.beginPath(); g.arc(X(zx), Y(zy), 1.3 * m, 0, TAU); g.stroke();
      g.globalAlpha = 0.75 * band;
      g.strokeStyle = "#ffe0ad";
      g.lineWidth = 0.26 * m;
      g.beginPath(); g.arc(X(H.x), Y(H.y), (3.1 + 0.25 * Math.sin(state.zeit * 5)) * m, 0, TAU); g.stroke();
      g.globalAlpha = 1;
    }
    zeichneHund(H.x, H.y, state.hund.w, state.hund.lauf, state.hund.tempo);
    zeichneTeile();
    // Der Abendschatten.
    const ab = abendBild();
    const yS = Math.round(Y(S.schatten - 2));
    if (yS - ab.height < ph) {
      g.drawImage(ab, dx, yS - ab.height);
      if (yS < ph) { g.fillStyle = NACHT; g.fillRect(0, yS, pw, ph - yS); }
    }
    zeichneAdlerImBild();
    zeichneGefahr();
    zeichneBalken();
    zeichneTrotz();
    zeichneAnzeigen();
    zeichneWorte();
    // Für Neue: Pfeile ins erste Gatter.
    if (neu && !state.endet && state.phase !== "zuschauen") {
      const gt = kern.abschnittBei(S.W, L - 1).gatter;
      g.strokeStyle = "#ffe3a3";
      g.lineWidth = 0.6 * m;
      g.lineJoin = "round";
      for (let i = 0; i < 3; i += 1) {
        const k = ((state.zeit * 0.9 + i / 3) % 1);
        g.globalAlpha = Math.sin(k * Math.PI) * 0.8;
        const y = gt.y - 14 + k * 16;
        g.beginPath();
        g.moveTo(X(gt.mitte - 3), Y(y - 2)); g.lineTo(X(gt.mitte), Y(y)); g.lineTo(X(gt.mitte + 3), Y(y - 2));
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    zeichneUhr();
    zeichneHerdeZahl();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Alp: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselbe Alp, und die Herde
  // läuft Schritt für Schritt neu – mit genau den Punkten, die der Hund
  // damals bekam. So steht sie am Ende dort, wo sie damals stand.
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
        // Damals war hier Schluss (c, Bit 4) – auch wenn die Herde hier noch
        // steht (eine sehr lange Aufzeichnung ist dünner).
        if (state.ziel.c & 4) { verlorenNach(S); break; }
      }
      kern.schritt(S, state.ziel.a / 2, state.ziel.b / 2);
      ereignisse(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Damals war hier Schluss, die Herde steht aber noch (eine sehr lange
  // Aufzeichnung ist dünner): Wer noch dabei ist, geht an die Gefahr, der es
  // am nächsten ist.
  function verlorenNach(S) {
    if (state.endet) return;
    for (const a of S.schafe.filter((b) => b.dabei)) {
      const ab = kern.abschnittBei(S.W, a.y);
      let art = "schatten", wolf = null;
      for (const w of S.woelfe) if (w.art === "jagt" && Math.hypot(a.x - w.x, a.y - w.y) < 16) { art = "wolf"; wolf = w; }
      if (!wolf) {
        if (S.adler && S.adler.ziel === a) art = "adler";
        else if (ab.kante && kern.kanteU(ab.kante, a.y) >= 0) art = "kante";
        else if (ab.bach && Math.abs(a.y - kern.bachY(ab.bach, a.x)) < ab.bach.halb + 6) art = "bach";
      }
      const A = S.adler;
      const v = {
        art, schaf: a, x: a.x, y: a.y, vx: a.vx, vy: a.vy, ms: S.ms,
        wolf: wolf ? { x: wolf.x, y: wolf.y, seite: wolf.seite, id: wolf.id } : null,
        adler: art === "adler" ? { x: A.x, y: A.y, ux: A.ux, uy: A.uy } : null,
      };
      S.schafe.splice(S.schafe.indexOf(a), 1);
      S.verloren.push(v);
      S.weg[art] += 1;
      verlustBild(v);
    }
    S.aus = true;
    S.verlust = S.verloren[S.verloren.length - 1] || null;
    ende(true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon jetzt:
  // Die erste Probe der Aufzeichnung ist sein Ort zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.losZeit = state.zeit;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
    ton("huetehund.pfiff", { laut: 0.55 }, 0);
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
    kern.weltBis(state.S.W, 3);
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.zu = [];
    state.klappe = [];
    state.anzeigen = [];
    state.herdeBild = { x: 50, y: 30, r: 8, t: 0, sicht: 0 };
    state.woelfeBild = new Map();
    state.adlerBild = { schlag: 0, w: 0, px: 0, py: 0, schrei: -9 };
    state.zaehler = { n: state.S.schafe.filter((a) => a.dabei).length, weniger: -9, mehr: -9 };
    state.worte = [];
    state.uhrZuletzt = K.TEMPO_MAX;
    state.uhrZuck = -9;
    state.losZeit = 0;
    state.band = 0;
    state.teile = [];
    state.stoss = 0;
    state.verluste = [];
    state.bild = new Map();
    state.hund = { w: Math.PI / 2, lauf: 0, tempo: 0 };
    state.ziel = { a: Math.round(state.S.hund.x * 2), b: Math.round(state.S.hund.y * 2), c: 0 };
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu();
    zeiger.da = false;
    kacheln.clear();
    dekore.clear();
    faelle.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    // Am Handy wischt man irgendwo (wie auf einem Touchpad), am Rechner zeigt die Maus.
    const beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const prompt = shell.el("p", "cm-prompt hh-prompt", beruehrung
      ? "Wisch irgendwo – der Hund folgt deiner Bewegung. Bring so viele Schafe wie möglich durch die Gatter!"
      : "Der Hund läuft zur Maus – bring so viele Schafe wie möglich durch Gatter um Gatter.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    nebenbei(0);
    kameraTakt(0, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 200 + ziel * 40);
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

  // Woran die Schafe verloren gingen – in dieser Reihenfolge auf der Tafel.
  const WEG_TEXT = [["wolf", "Wolf"], ["adler", "Adler"], ["bach", "Bach"], ["kante", "Kante"], ["schatten", "Abendschatten"]];
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    zeiger.da = false;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Darunter, woran die Schafe verloren gingen, und wie die Punkte
    // zustande kamen: Gatter, Schafe, Tempo, dichte Herde.
    const S = state.S;
    const sekunden = `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`;
    const weg = WEG_TEXT.filter(([k]) => S.weg[k]).map(([k, n]) => `${n} ${S.weg[k]}`);
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [weg.length ? `Verloren: ${weg.join(", ")}` : "", `${S.gatter} Gatter`, `Schafe ${S.herde}`, `Tempo ${S.tempo}`, `dichte Herde ${S.dicht}`, sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Hütehund",
    area: "geschwindigkeit",
    accent: "#E8A33D",
    accentDark: "#a8701f",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "sheepDog", fassung: "t4", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "sheepDog", host, art: "tempo", fassung: "t4", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Die Maus: Wo sie im Bild ist, rennt der Hund hin. Der Finger (und der
  // Stift) wie auf einem Touchpad: Er kann irgendwo liegen – meist unten im
  // Bild –, und der Hund geht mit seiner Bewegung mit, genau so weit
  // (TOUCHPAD) und so schnell. Aufsetzen packt den Hund dort, wo er ist;
  // Absetzen und neu Ansetzen verschiebt nichts. Hinaus aus der Alp und aus
  // dem Bild zieht er ihn nicht (war er schon draussen, springt er nicht
  // herein – er kommt nur nicht weiter hinaus).
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
  }
  const grenze = (v, d, lo, hi) => {
    const n = v + d;
    if (n > hi) return Math.max(hi, Math.min(v, n));
    if (n < lo) return Math.min(lo, Math.max(v, n));
    return n;
  };
  function fingerZieht(event) {
    if (!canvas || !view.s) return;
    const r = canvas.getBoundingClientRect();
    const x = event.clientX - r.left, y = event.clientY - r.top;
    const k = TOUCHPAD / view.s;
    zeiger.zx = grenze(zeiger.zx, (x - zeiger.x) * k, 0, W);
    zeiger.zh = grenze(zeiger.zh, -(y - zeiger.y) * k, 2, (view.sicht || 170) - 2);
    zeiger.x = x;
    zeiger.y = y;
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeigerSetzen(event);
    // Der Finger packt den Hund dort, wo er ist (nicht, wo er hin wollte –
    // stand er an der Kante, ginge sonst die erste Bewegung ins Leere).
    if (zeiger.art !== "mouse" && state.S) { zeiger.zx = state.S.hund.x; zeiger.zh = state.S.hund.y - state.kam; }
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      if (state.phase === "zuschauen" || state.phase === "ende") return;
      zeigerSetzen(event);
      zeiger.da = true;
      return;
    }
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    fingerZieht(event);
  });
  const fingerWeg = (event) => {
    if (event.pointerType !== "mouse" && event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") zeiger.da = false; });
  window.addEventListener("blur", () => { zeiger.da = false; });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Alp als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    kern.weltBis(Wt, n);
    const z = (v) => Math.round(v * 10) / 10;
    return Wt.ab.slice(0, n + 1).map((a) => [
      a.s,
      `G${z(a.gatter.a)}-${z(a.gatter.b)}`,
      a.kante ? `K${a.kante.seite < 0 ? "L" : "R"}${z(a.kante.tief)}` : "",
      a.bach ? `B${z(a.bach.ym)}/${z(a.bach.k * 100)}/${z(a.bach.fa)}-${z(a.bach.fb)}~${z(a.bach.strom * a.bach.fl)}` : "",
      a.woelfe.length ? `W${a.woelfe.map((w) => (w.seite < 0 ? "L" : "R")).join("")}${z(a.woelfe[0].ya)}` : "",
      a.adler ? `A${z(a.adler.ya)}` : "",
      a.steine.map((st) => `s${z(st.x)}/${z(st.y)}`).join(","),
      a.neu.map((p) => `n${z(p.x)}/${z(p.y)}${["", "s", "l"][p.art]}`).join(","),
    ].filter((t) => t !== "").join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappHuetehund = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, weltVon, TOUCHPAD,
    // Wo ein Punkt der Alp gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({
      x: (view.feldX0 + (x + RAND) * view.m) / view.dpr,
      y: (view.ph + Math.round(state.kam * view.m) - y * view.m) / view.dpr,
    }),
    // Der eingebaute Pilot spielt (true) oder der Finger (false).
    autopilot(an) { state.autopilot = an ? pilot.pilotNeu() : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
