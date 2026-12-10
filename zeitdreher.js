/*
 * zeitdreher.js – Zeitdreher.
 * ---------------------------------------------------------------------------
 * Im Innern einer riesigen Turmuhr. Eine kleine Aufziehfigur aus Messing
 * läuft über den Laufsteg durchs Uhrwerk – von selbst, immer schneller, und
 * anhalten kann sie nicht. Eine Regel: Halten dreht die Zeit zurück. Das
 * ganze Werk läuft dann rückwärts – Pendel, Räder, Gatter, der Sand in der
 * Luft –, nur die Figur läuft weiter.
 *
 * Was zu früh kommt, lässt sich so zurückholen: Das Pendel, das gleich
 * durch den Steg schwingt, weicht zurück; das Gatter, das schon fällt, hebt
 * sich wieder; der Steg, der eben eingefahren ist, kommt zurück. Nur wer zu
 * viel spult, ist wieder zu früh – und zieht den Steg unter sich weg.
 *
 * Gespult wird mit der Feder im Rücken der Figur: Sie reicht für zwei
 * Sekunden und zieht sich nur langsam wieder auf, solange niemand hält. Ist
 * sie leer, läuft die Zeit vorwärts, auch wenn der Finger liegt. Wer genau
 * so viel spult wie nötig, kommt weiter.
 *
 * Vier Dinge stehen im Weg, alle im eigenen Takt, eins nach dem andern
 * eingeführt – jedes zuerst allein und mit viel Luft:
 *
 *   Pendel   eine schwere Kugel, die weit quer über den Steg schwingt. Ein
 *            roter Streifen auf den Planken zeigt, wo sie durchgeht.
 *   Gatter   ein Fallgitter: geht hoch, ruckt, kracht herunter und geht
 *            wieder hoch – alle zwei Sekunden, später schneller.
 *   Torrad   ein Rad quer über dem Steg mit einem einzigen Tor. Die meiste
 *            Zeit ist der Weg zu; später zwei hintereinander im Gegenlauf.
 *   Steg     über eine Lücke: Er fährt aus, liegt eine Weile drüben und
 *            fährt wieder ein. Wer zu früh kommt oder zu viel spult, tritt
 *            ins Leere.
 *
 * Eine Berührung beendet die Runde, ein Tritt ins Leere auch. Gezählt werden
 * die Meter.
 *
 * Die Strecke kommt aus dem Zufall (zufall.js): ohne Turnier jedes Mal eine
 * andere, im Turnier für alle im selben Versuch dieselbe. Sie ist immer zu
 * schaffen, weil zuerst ein Weg entsteht – wann er wie lange spult
 * (T.halte) – und dann das Werk um ihn herum: Jedes Hindernis ist so
 * gestellt, dass dieser Weg hindurchkommt und dass seine Feder reicht.
 *
 * Damit das für jeden gilt, wie auch immer er vorher gespult hat, läuft
 * jedes Hindernis nach seiner eigenen Uhr: Sie beginnt, wenn es SICHT voraus
 * vor der Figur auftaucht, und läuft von da an mit der Zeit des Werks –
 * vorwärts und rückwärts. Jede Sekunde Spulen verschiebt sie gegen die Figur
 * um zwei Sekunden (SCHUB).
 *
 * Wo die Figur ist, hängt allein an der Spielzeit: Sie läuft immer gleich.
 * Gerechnet wird in festen Schritten (TAKT); wer zur selben Zeit hält und
 * loslässt, sieht denselben Lauf. Die Gegner (geist.js) laufen als Figuren
 * aus Licht mit – wen es erwischt, der bleibt zurück –, und die besten Läufe
 * lassen sich anschauen (?zuschauen=): Aufgezeichnet wird, wo die Figur ist
 * (a), die Zeit des Werks (b, in ms) und in c, ob gespult wird (1), ob der
 * Finger liegt (2) und woran der Lauf endete (ab 4: Pendel, Gatter, Steg,
 * Torrad).
 *
 * Zehn Einheiten sind ein Meter. x zählt die Strecke entlang, y nach oben;
 * der Laufsteg liegt bei 0.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "zeitdreher") return;

  const host = document.querySelector("#zd-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Strecke – was wo steht und wie es geht. Funken und
  // Staub nehmen feste Zahlen oder Math.random.
  const zufall = window.LernappZufall?.fuer?.("clockRewind") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Strecke und das Werk, ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      TAKT: 1 / 120, METER: 10,
      // Das Tempo der Figur nach der Strecke: von V0 auf bald V1.
      V0: 62, V1: 90, V_WEG: 4800,
      // Beim Spulen läuft die Zeit des Werks so schnell rückwärts.
      ZURUECK: 1,
      // Die Feder: so viele Sekunden Spulen – und so viel davon kommt in
      // jeder Sekunde zurück, in der niemand hält.
      FEDER: 2, LADEN: 0.16,
      // So weit voraus beginnt die Uhr eines Hindernisses.
      SICHT: 240,
      // Was von der Figur zählt: der Leib, nicht Hutkrempe und Schlüssel.
      FIG_B: 3.2, FIG_H: 15,
      // Das Pendel: halbe Dicke der Kugel, wie weit sie quer über den Steg
      // hinaus schwingt – und wie nah der Mitte ihres Schwungs sie die Figur
      // streift (1 ist der Umkehrpunkt).
      PD_HALB: 6.5, PD_WEIT: 64, PD_ZN: 0.2,
      // Das Torrad: halbe Dicke.
      RD_HALB: 3,
      // Das Gatter: halbe Dicke, wie hoch es offen hängt, wie lange es zum
      // Hochziehen braucht, wie lange vor dem Fallen es ruckt (und wie tief)
      // und wie lange es fällt.
      GT_HALB: 3, GT_H: 46, GT_HOCH: 0.3, GT_RUCK: 0.2, GT_RUCK_H: 4, GT_FALL: 0.16,
      // Der Steg über eine Lücke: so lange fährt er aus und wieder ein, so
      // lange ist die Figur über der Lücke, und so weit darf ihr Fuss über
      // seine Spitze hinaus.
      SG_AUS: 0.22, SG_EIN: 0.3, SG_DAUER: 0.5, SG_ZEHE: 2,
      // Die Härte wächst mit der Zeit: bis SANFT gar nicht, bei HART ist sie
      // voll da.
      SANFT: 16, HART: 95,
      ABSTAND: [3.2, 1.36],
      // Der Takt jedes Hindernisses (Sekunden), anfangs und mit voller Härte –
      // und wie lange es offen ist: Torrad und Gatter als Teil des Takts vor
      // und nach seiner Mitte, der Steg als Fenster, in dem die Figur an die
      // Lücke kommen darf (Sekunden).
      PD_TAKT: [2.5, 1.7],
      RD_TAKT: [2.7, 1.8], RD_AUF: [0.2, 0.14],
      GT_TAKT: [1.9, 1.3], GT_AUF: [0.3, 0.24],
      SG_TAKT: [2.3, 1.6], SG_FENSTER: [0.95, 0.5],
      RESERVE: [1.0, 0.3],
      // Ab wann (Sekunden) was dazukommt: zwei dicht hintereinander, zwei
      // Torräder im Gegenlauf, ein Steg mit etwas gleich dahinter.
      PAAR_AB: 22, RR_AB: 27, SP_AB: 33,
      // So viel länger als nötig spult der Weg, um den die Strecke gebaut ist.
      EPS: 0.06,
      // So lange vor einem Hindernis ist er mit dem Spulen fertig.
      VORLAUF: 0.5,
      ...Z,
    };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const TAU = Math.PI * 2;
    const SCHUB = 1 + K.ZURUECK;        // so viel verschiebt eine Sekunde Spulen

    // -----------------------------------------------------------------------
    // Wo die Figur wann ist: nur eine Frage der Zeit.
    // -----------------------------------------------------------------------
    const tempo = (x) => K.V1 - (K.V1 - K.V0) * Math.exp(-x / K.V_WEG);
    const xs = [0];
    function xBei(n) {
      while (xs.length <= n) { const x = xs[xs.length - 1]; xs.push(x + tempo(x) * K.TAKT); }
      return xs[n];
    }
    // Der erste Schritt, an dem sie bei x oder weiter ist.
    function nBei(x) {
      if (x <= 0) return 0;
      while (xs[xs.length - 1] < x) xBei(xs.length + 600);
      let lo = 0, hi = xs.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m; else hi = m; }
      return hi;
    }
    function zeitBei(x) {
      if (x <= 0) return 0;
      const n = nBei(x);
      const a = xs[n - 1], b = xs[n];
      return (n - 1 + (x - a) / (b - a)) * K.TAKT;
    }
    function xZurZeit(t) {
      const f = Math.max(0, t) / K.TAKT;
      const n = Math.floor(f);
      const a = xBei(n), b = xBei(n + 1);
      return a + (b - a) * (f - n);
    }

    // -----------------------------------------------------------------------
    // Das Werk: jedes Hindernis nach seiner eigenen Uhr u, alle im eigenen
    // Takt h.P. h.o ist der Bezugspunkt an seiner Uhr: beim Pendel steht es
    // dann mitten im Steg, beim Torrad das Tor unten, beim Gatter und beim
    // Steg ist es die Mitte der Zeit, in der sie offen sind.
    // -----------------------------------------------------------------------
    // Wo im Takt (Sekunden, −P/2 … P/2) ein Hindernis zur Uhr u steht.
    function imTakt(h, u) {
      const p = (u - h.o) / h.P;
      return (p - Math.round(p)) * h.P;
    }
    // Das Pendel: wo es in seinem Schwung steht (0 im Steg, ±1 am Umkehrpunkt).
    const pendelZ = (h, u) => Math.sin((TAU * (u - h.o)) / h.P);
    // Das Torrad: wo sein Tor steht, in Umdrehungen von unten weg (−0,5 … 0,5).
    const radLage = (h, u) => imTakt(h, u) / h.P;
    const radOffen = (h, u) => Math.abs(radLage(h, u)) < h.auf;
    // Das Gatter: wie hoch seine Unterkante hängt. W = auf · P vor und nach
    // der Mitte steht es eben so hoch wie die Figur: davor wird es in GT_HOCH
    // hochgezogen, danach ruckt es (GT_RUCK vor dem Fallen) und fällt in
    // GT_FALL. Den Rest des Takts ist es zu.
    const GT_OBEN = K.GT_H - K.GT_RUCK_H;
    const GT_HOCH_FIG = (K.GT_HOCH * K.FIG_H) / K.GT_H;
    const GT_FALL_FIG = K.GT_FALL * Math.sqrt(1 - K.FIG_H / GT_OBEN);
    function gatterTakt(h) {
      const W = h.auf * h.P;
      const fall = W - GT_FALL_FIG;
      return { hoch: -W - GT_HOCH_FIG, ruck: fall - K.GT_RUCK, fall };
    }
    function gatterHoehe(h, u) {
      const s = imTakt(h, u);
      const g = gatterTakt(h);
      if (s >= g.fall) { const k = (s - g.fall) / K.GT_FALL; return k >= 1 ? 0 : GT_OBEN * (1 - k * k); }
      if (s >= g.ruck) return GT_OBEN + K.GT_RUCK_H * Math.max(0, 1 - (s - g.ruck) / 0.05);
      if (s >= g.hoch) return Math.min(K.GT_H, ((s - g.hoch) * K.GT_H) / K.GT_HOCH);
      return 0;
    }
    // Der Steg: wie weit er über die Lücke reicht (0 … 1). E vor und nach
    // der Mitte liegt er ganz drüben; davor fährt er in SG_AUS aus, danach
    // in SG_EIN wieder ein.
    function stegAus(h, u) {
      const s = imTakt(h, u);
      if (s < -h.E - K.SG_AUS || s > h.E + K.SG_EIN) return 0;
      if (s < -h.E) return (s + h.E + K.SG_AUS) / K.SG_AUS;
      if (s <= h.E) return 1;
      return 1 - (s - h.E) / K.SG_EIN;
    }
    const stegSpitze = (h, u) => h.x0 + (h.x1 - h.x0) * stegAus(h, u);

    // Wie lange vor und nach der Mitte eines Pendels der Weg zu ist, wenn die
    // Figur mit Tempo v hindurchläuft – und wie lange das Tor eines Rads um
    // seine Mitte herum reicht.
    const pendelZu = (P, v) => (P / TAU) * Math.asin(K.PD_ZN) + (K.PD_HALB + K.FIG_B) / v;
    const radAuf = (P, auf, v) => auf * P - (K.RD_HALB + K.FIG_B) / v;

    // Wann die Figur an einem Hindernis ankommen darf (an seiner Mitte, beim
    // Steg an der Kante der Lücke), wenn sie unterwegs nicht spult: an seiner
    // Uhr ab lo nach h.o für lang Sekunden. Danach ist zu Sekunden lang zu,
    // bis das nächste Fenster kommt (beim Pendel zweimal je Takt).
    function fenster(h, v) {
      if (h.art === "pendel") {
        const zu = pendelZu(h.P, v);
        return { lo: zu, lang: h.P / 2 - 2 * zu, zu: 2 * zu };
      }
      if (h.art === "rad") {
        const offen = radAuf(h.P, h.auf, v);
        return { lo: -offen, lang: 2 * offen, zu: h.P - 2 * offen };
      }
      if (h.art === "gatter") {
        const rand = h.auf * h.P - (K.GT_HALB + K.FIG_B) / v;
        return { lo: -rand, lang: 2 * rand, zu: h.P - 2 * rand };
      }
      // Der Steg: Fährt er eben aus, ist seine Spitze schneller als die
      // Figur; fährt er ein, muss sie drüben sein, bevor die Spitze sie
      // einholt.
      const lo = -h.E - K.SG_AUS - K.SG_ZEHE / v;
      const hi = h.E - K.SG_DAUER + (K.SG_ZEHE * K.SG_EIN) / (h.x1 - h.x0);
      return { lo, lang: hi - lo, zu: h.P - (hi - lo) };
    }

    // -----------------------------------------------------------------------
    // Die Strecke
    // -----------------------------------------------------------------------
    // Erst der Weg, dann das Werk: T.halte sagt, wann der Weg spult; jedes
    // Hindernis wird so gestellt, dass er hindurchkommt. T.tAn ist, wann er
    // beim letzten war, T.frei, ab wann er wieder spulen darf, T.feder seine
    // Feder zur Zeit T.federT.
    const neueStrecke = (zahl) => ({ zahl, hind: [], halte: [], nr: 0, tAn: 0, frei: 0, feder: K.FEDER, federT: 0, zuletzt: "" });
    const haerte = (t) => clamp((t - K.SANFT) / (K.HART - K.SANFT), 0, 1);
    const stufe = (paar, t) => lerp(paar[0], paar[1], haerte(t));
    const abstand = (t) => lerp(K.ABSTAND[0], K.ABSTAND[1], Math.pow(haerte(t), 0.6));

    function federBei(T, t) {
      return Math.min(K.FEDER, T.feder + K.LADEN * Math.max(0, t - T.federT));
    }
    // Ein Haltestück des Wegs. Das Hindernis, für das es gespult wird, trägt
    // dazu() nach (an dritter Stelle) – für den Hinweis an Neulinge.
    function spule(T, a, b) {
      T.feder = federBei(T, a) - (b - a);
      T.federT = b;
      T.halte.push([a, b, null]);
    }
    // Wie weit der Weg zwischen zwei Zeiten spult (in Sekunden des Werks).
    function schub(T, a, b) {
      let s = 0;
      for (let i = T.halte.length - 1; i >= 0; i -= 1) {
        const h = T.halte[i];
        if (h[1] <= a) break;
        s += Math.max(0, Math.min(b, h[1]) - Math.max(a, h[0]));
      }
      return s * SCHUB;
    }
    // Reicht die Feder des Wegs für h Sekunden ab der Zeit a?
    const reicht = (T, a, h) => federBei(T, a) - h >= stufe(K.RESERVE, a);

    function dazu(T, h) {
      h.i = T.hind.length;
      T.hind.push(h);
      const letztes = T.halte[T.halte.length - 1];
      if (letztes && letztes[2] === null) letztes[2] = h;
      return h;
    }

    const TAKT_VON = { pendel: "PD_TAKT", rad: "RD_TAKT", gatter: "GT_TAKT", steg: "SG_TAKT" };
    /*
     * Ein Hindernis, an dem der Weg zur Zeit tAn ist (beim Steg: an der
     * Kante der Lücke).
     *   preis   so lange muss mindestens gespult werden (0: gar nicht)
     *   q       ohne Preis: wie weit im Fenster die Figur ankommt (Sekunden
     *           an seiner Uhr) – wer mehr als q / 2 spult, holt das
     *           Vergangene zurück
     *   bis     der Weg spult spätestens bis hier (sonst VORLAUF vor tAn)
     *   P, auf, fenster, dir   Takt, Öffnung, Fenster des Stegs, Drehsinn
     */
    function periodisch(T, art, tAn, o = {}) {
      const x = xZurZeit(tAn);
      const v = tempo(x);
      const tAnker = zeitBei(x - K.SICHT);
      let P = (o.P ?? stufe(K[TAKT_VON[art]], tAn)) * (0.94 + 0.12 * T.zahl());
      const h = { art, x, xl: x, xr: x, xa: x - K.SICHT, P, o: 0, preis: 0 };
      // vor: so lange vor tAn ist die Figur schon im Weg, nach: so lange danach noch.
      let vor = 0, nach = 0;
      if (art === "steg") {
        h.x0 = x;
        h.x1 = xZurZeit(tAn + K.SG_DAUER);
        h.xl = h.x0 + K.FIG_B;
        h.xr = h.x1 - K.FIG_B;
        const lang = o.fenster ?? stufe(K.SG_FENSTER, tAn);
        h.E = Math.max(0.05, (lang - K.SG_AUS + K.SG_DAUER - K.SG_ZEHE / v - (K.SG_ZEHE * K.SG_EIN) / (h.x1 - h.x0)) / 2);
        // Eingefahren bleibt er wenigstens 0,3 s.
        h.P = P = Math.max(P, 2 * h.E + K.SG_AUS + K.SG_EIN + 0.3);
        nach = K.SG_DAUER;
      } else {
        const halb = { pendel: K.PD_HALB, rad: K.RD_HALB, gatter: K.GT_HALB }[art];
        h.xl = x - halb;
        h.xr = x + halb;
        vor = nach = (halb + K.FIG_B) / v;
        if (art === "rad") {
          h.auf = o.auf ?? stufe(K.RD_AUF, tAn);
          h.dir = o.dir ?? 1;
        } else if (art === "gatter") {
          // Oben bleibt es so lange, dass es ganz hochkommt, bevor es ruckt.
          h.auf = Math.max(o.auf ?? stufe(K.GT_AUF, tAn), (K.GT_HOCH + K.GT_RUCK + 0.1) / (2 * P));
        }
      }
      const f = fenster(h, v);
      let preis = Math.min(o.preis || 0, f.zu / SCHUB - 0.05);
      let a = 0, b = 0;
      if (preis > 0) {
        const dauer = preis + K.EPS;
        const von = Math.max(T.frei + 0.15, tAnker + 0.05);
        b = Math.min(o.bis ?? tAn - vor - 0.2, Math.max(von + dauer, tAn - K.VORLAUF));
        a = b - dauer;
        if (a < von - 1e-9 || !reicht(T, a, dauer)) preis = 0;
      }
      // Die Uhr des Hindernisses, wenn der Weg ohne eigenes Spulen ankommt.
      const u0 = (tAn - tAnker) - schub(T, tAnker, preis > 0 ? a : tAn);
      // Wo sein Fenster beginnt: Mit Preis endet es eben dort, wo der Weg
      // nach preis Sekunden Spulen ankäme; sonst kommt er q nach dem Beginn.
      let beginn;
      if (preis > 0) beginn = u0 - SCHUB * preis - f.lang;
      else beginn = u0 - clamp(o.q ?? 0.14 + T.zahl() * (f.lang - 0.28), 0.1, f.lang - 0.14);
      h.o = beginn - f.lo;
      if (preis > 0) spule(T, a, b);
      h.preis = preis;
      T.frei = Math.max(T.frei, tAn + nach);
      T.tAn = tAn + (art === "steg" ? K.SG_DAUER : 0);
      return dazu(T, h);
    }

    // Was als Nächstes kommt: erst jedes Ding einmal allein und gutmütig,
    // dann gewürfelt – und bald zu zweit.
    function einheit(T) {
      const z = T.zahl;
      const nr = T.nr;
      T.nr += 1;
      const t = T.tAn + abstand(T.tAn);
      const k = haerte(t);
      if (nr === 0) return periodisch(T, "pendel", 3.7, { preis: 0.24, P: 3 });
      if (nr === 1) return periodisch(T, "pendel", t, { preis: 0.18, P: 2.7 });
      if (nr === 2) return periodisch(T, "gatter", t, { preis: 0.24, P: 2, auf: 0.3 });
      if (nr === 3) return periodisch(T, "rad", t, { preis: 0.22, P: 2.8, auf: 0.23 });
      if (nr === 4) return periodisch(T, "steg", t, { preis: 0.22, P: 2.4, fenster: 1.1 });
      const wahl = [["pendel", 2.4], ["gatter", 2 + k], ["rad", 3 + k]];
      if (T.zuletzt !== "steg") wahl.push(["steg", 1.4]);
      if (t >= K.PAAR_AB) wahl.push(["paar", 1.4 + 1.6 * k]);
      if (t >= K.RR_AB && T.zuletzt !== "rr") wahl.push(["rr", 1.2 + 1.4 * k]);
      if (t >= K.SP_AB && T.zuletzt !== "sp") wahl.push(["sp", 1 + k]);
      let r = z() * wahl.reduce((s, w) => s + w[1], 0);
      let art = wahl[wahl.length - 1][0];
      for (const w of wahl) { r -= w[1]; if (r < 0) { art = w[0]; break; } }
      T.zuletzt = art;
      if (art === "pendel") return periodisch(T, "pendel", t, z() < 0.62 ? { preis: 0.1 + z() * 0.24 } : {});
      if (art === "rad") return periodisch(T, "rad", t, z() < 0.78 ? { preis: 0.12 + z() * 0.3, dir: z() < 0.5 ? 1 : -1 } : { dir: z() < 0.5 ? 1 : -1 });
      if (art === "gatter") return periodisch(T, "gatter", t, z() < 0.8 ? { preis: 0.12 + z() * 0.28 } : {});
      if (art === "steg") return periodisch(T, "steg", t, z() < 0.75 ? { preis: 0.12 + z() * 0.3 } : {});
      // Das zweite steht so, dass der Weg eben hindurchkommt: Wer viel mehr
      // spult als nötig, holt dort das Vergangene zurück.
      const zweit = (art2, tAn, extra = {}) => {
        const q = art2 === "pendel" ? lerp(0.5, 0.26, k) : art2 === "steg" ? lerp(0.46, 0.24, k) : lerp(0.36, 0.18, k);
        const auf = art2 === "rad" ? { auf: Math.max(stufe(K.RD_AUF, t), 0.13) } : {};
        return periodisch(T, art2, tAn, { q, ...auf, ...extra });
      };
      if (art === "paar") {
        // Zwei dicht hintereinander: Einmal spulen muss für beide stimmen.
        const erstes = ["pendel", "rad", "gatter"][Math.floor(z() * 3)];
        const zweites = ["pendel", "rad", "gatter", "steg"][Math.floor(z() * 4)];
        periodisch(T, erstes, t, { preis: 0.12 + z() * 0.22 });
        return zweit(zweites, T.tAn + lerp(0.8, 0.56, k) + z() * 0.12);
      }
      if (art === "rr") {
        // Zwei Torräder im Gegenlauf, das zweite im eigenen Takt: Wann
        // stehen beide Tore unten, wenn die Figur dort ist?
        const dir = z() < 0.5 ? 1 : -1;
        const P = stufe(K.RD_TAKT, t);
        periodisch(T, "rad", t, { preis: 0.12 + z() * 0.26, dir });
        const P2 = P * (0.8 + 0.4 * z());
        return periodisch(T, "rad", T.tAn + lerp(0.62, 0.44, k) + z() * 0.1, { q: lerp(0.3, 0.16, k) + z() * 0.12, P: P2, dir: -dir, auf: Math.max(stufe(K.RD_AUF, t), 0.13) });
      }
      // sp: ein Steg, und gleich dahinter ein Pendel, Gatter oder Torrad mit
      // Preis – gespult wird vor dem Steg, denn auf ihm wäre es zu spät.
      const hinten = ["pendel", "rad", "gatter"][Math.floor(z() * 3)];
      const tEin = Math.max(t, T.frei + 0.75);
      const tH = tEin + K.SG_DAUER + lerp(0.5, 0.36, k);
      const h = periodisch(T, hinten, tH, { preis: 0.12 + z() * 0.2, bis: tEin - 0.25 });
      const frei = T.frei;
      zweit("steg", tEin, { q: 0.12 + z() * 0.3 });
      T.frei = frei;
      T.tAn = tH;
      // In der Reihenfolge der Strecke: der Steg vor dem, was hinter ihm steht.
      const n = T.hind.length;
      [T.hind[n - 2], T.hind[n - 1]] = [T.hind[n - 1], T.hind[n - 2]];
      T.hind[n - 2].i = n - 2;
      T.hind[n - 1].i = n - 1;
      return h;
    }
    function streckeBis(T, x) {
      while (!T.hind.length || T.hind[T.hind.length - 1].x < x) einheit(T);
    }

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    const neuerLauf = (T) => ({ T, n: 0, t: 0, x: 0, w: 0, feder: K.FEDER, an: false, spult: false, anker: [], ie: 0, ih: 0, aus: null, ereignis: [] });
    // Die Uhr von Hindernis i. Vor ihrem Beginn steht sie.
    const uhrVon = (S, i) => (S.anker[i] === undefined ? 0 : S.w - S.anker[i]);

    // Die Figur ist einen Schritt weiter: Uhren beginnen, Hindernisse bleiben
    // zurück. ankerWert: beim Zuschauen die Zeit des Werks, als die Uhr begann.
    function voran(S, ankerWert = null) {
      const T = S.T;
      S.t = S.n * K.TAKT;
      S.x = xBei(S.n);
      streckeBis(T, S.x + K.SICHT + 80);
      for (let i = S.ie; i < T.hind.length; i += 1) {
        const h = T.hind[i];
        if (h.x - K.SICHT > S.x) break;
        if (S.anker[i] === undefined && h.xa <= S.x) S.anker[i] = ankerWert ? ankerWert(h) : S.w;
      }
      while (S.ie < T.hind.length && S.x > T.hind[S.ie].xr + K.FIG_B) {
        S.ereignis.push({ art: "durch", i: S.ie, was: T.hind[S.ie].art });
        S.ie += 1;
      }
    }

    // Steht der Figur etwas im Weg?
    function treffer(S) {
      const T = S.T;
      for (let i = S.ie; i < T.hind.length; i += 1) {
        const h = T.hind[i];
        if (h.xl - K.FIG_B > S.x) break;
        if (S.x > h.xr + K.FIG_B) continue;
        const u = uhrVon(S, i);
        let zu = false;
        if (h.art === "pendel") zu = Math.abs(pendelZ(h, u)) < K.PD_ZN;
        else if (h.art === "rad") zu = !radOffen(h, u);
        else if (h.art === "gatter") zu = gatterHoehe(h, u) < K.FIG_H;
        else zu = S.x > stegSpitze(h, u) + K.SG_ZEHE;
        if (zu) { S.aus = { art: h.art, i }; S.ereignis.push({ art: "aus", was: h.art, i }); return; }
      }
    }

    // Ein Schritt: an – liegt der Finger?
    function schritt(S, an) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const dt = K.TAKT;
      const spult = Boolean(an) && S.feder > 0;
      if (spult) {
        S.w -= K.ZURUECK * dt;
        S.feder -= dt;
        if (S.feder <= 0) { S.feder = 0; S.ereignis.push({ art: "leer" }); }
      } else {
        S.w += dt;
        if (!an) S.feder = Math.min(K.FEDER, S.feder + K.LADEN * dt);
      }
      S.an = Boolean(an);
      S.spult = spult;
      S.n += 1;
      voran(S);
      treffer(S);
    }

    // Spult der Weg, um den die Strecke gebaut ist, im Schritt nach S.n? Dann
    // das Haltestück [von, bis, Hindernis], sonst null.
    function wegStueck(S) {
      const T = S.T;
      const t = (S.n + 0.5) * K.TAKT;
      while (S.ih < T.halte.length && T.halte[S.ih][1] <= t) S.ih += 1;
      const h = T.halte[S.ih];
      return h && t >= h[0] ? h : null;
    }
    const wegHaelt = (S) => Boolean(wegStueck(S));

    const kopie = (S) => ({ ...S, anker: S.anker.slice(), aus: S.aus, ereignis: [] });
    // Käme die Figur ohne weiteres Spulen durch die nächsten sek Sekunden?
    // Sonst: woran sie scheitert.
    function kaeme(S, sek, an = null) {
      const Z = kopie(S);
      const bis = Z.n + Math.round(sek / K.TAKT);
      while (Z.n < bis && !Z.aus) schritt(Z, an ? an(Z) : false);
      return Z.aus;
    }

    return {
      K, tempo, xBei, nBei, zeitBei, xZurZeit, haerte, abstand, stufe,
      imTakt, pendelZ, radLage, radOffen, gatterTakt, gatterHoehe, stegAus, stegSpitze, pendelZu, radAuf, fenster,
      neueStrecke, streckeBis, federBei, schub, neuerLauf, uhrVon, voran, treffer, schritt, wegStueck, wegHaelt, kopie, kaeme,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1350;          // so lange sieht man den Sturz, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.zeitdreher", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Das Bild ist ein wenig von vorn gesehen: Was hinter der Mitte des Stegs
  // liegt (zb > 0), rückt nach rechts oben. So sieht man, was quer zum Steg
  // geschieht – das Pendel, das hindurchschwingt, das Rad, das sich dreht.
  const STEG_T = 11;              // der Laufsteg reicht so weit nach vorn und hinten
  const KX = 0.5;
  const KY = 0.3;
  // Das Pendel: aufgehängt bei PIV, so lang, so weit quer (PD_WEIT), so
  // dick die Kugel – eine schwere Abrissbirne, die weit über den Steg
  // hinaus schwingt. Sein Weg im Kern (pendelZ, PD_ZN) passt dazu: Im Weg
  // ist es, solange die Kugel die Figur streifen kann.
  const PIV = 112;
  const PL = 100;
  const PA = K.PD_WEIT;
  const PR = 10;
  // Das Torrad: Mitte und Halbmesser. Sein Tor reicht von RT_INNEN bis fast
  // an den Rand; offen ist der Weg, solange das Tor die Figur umschliesst.
  const RY = 36;
  const RR = 42;
  const RT_INNEN = 15;
  const RT_ZUGABE = Math.atan(K.FIG_B / (RY - K.FIG_H));
  // Woran der Lauf endete – in der Aufzeichnung (c ab 4).
  const NR_ART = ["", "pendel", "gatter", "steg", "rad"];
  const ART_NR = { pendel: 1, gatter: 2, steg: 3, rad: 4 };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    uhr: 0,                 // die Spielzeit – läuft im Sturz weiter (geist.js)
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb
    kam: 0,                 // die Strecke am linken Bildrand
    schluessel: 0,          // wie weit der Schlüssel im Rücken gedreht ist
    spultBild: 0,           // 0…1: wie sehr das Bild gerade zurückläuft (weich)
    sturz: null,            // die Figur nach dem Ende: { art, x, y, vx, vy, dreh, om }
    gesperrt: false,        // der Finger, der die Runde begann, spult noch nicht
    neuling: false,
    gezeigt: { pendel: 0, gatter: 0, rad: 0, steg: 0 },
    hinweis: null,          // "halten" | "los" | null
    hinweisFuer: null,
    hinweisAb: 0,
    funken: [],             // an der Zeit des Werks: zurückgespult fliegen sie zurück
    teile: [],              // nach dem Sturz: Federn und Schrauben, in Echtzeit
    gatterH: new Map(),     // Hindernis → Höhe des Gatters im letzten Bild
    pendelZ: new Map(),     // Hindernis → Lage des Pendels im letzten Bild
    stegF: new Map(),       // Hindernis → wie weit der Steg im letzten Bild draussen war
    tick: null,             // die letzte halbe Sekunde des Werks, die getickt hat
    leerBild: -9,           // wann die Feder zuletzt leer wurde (Bildzeit)
    autopilot: false,       // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let schleier = null;
  let schleierDeckt = "";
  let frame = null;
  let last = 0;
  let voraus = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klSpulen = null;
  const finger = new Set();
  let taste = false;

  const haelt = () => taste || finger.size > 0;
  // Was die Figur in diesem Schritt tut: Der Pilot folgt dem Weg, um den die
  // Strecke gebaut ist; sonst zählt der Finger – ausser dem, der die Runde
  // begann, bis er einmal losgelassen hat.
  const haltenJetzt = () => (state.autopilot ? kern.wegHaelt(state.S) : haelt() && !state.gesperrt);

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // Die Zeit des Werks, wie sie im Bild steht: Nach dem Ende läuft es weiter.
  const wBild = () => (state.S ? state.S.w + (state.endet ? Math.max(0, state.uhr - state.S.t) : 0) : 0);
  // Die Uhr eines Hindernisses im Bild. Vor ihrem Beginn steht sie.
  const uhrBild = (i) => (state.S.anker[i] === undefined ? 0 : wBild() - state.S.anker[i]);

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

  // Die Ratsche: Man hört sie, solange zurückgespult wird.
  function spulenAn() {
    klSpulen = klang()?.kulisse?.("zeitdreher.spulen", { laut: 0 }) || null;
  }

  function spulenAus() {
    klSpulen?.stop();
    klSpulen = null;
  }

  // ---------------------------------------------------------------------------
  // Funken: an der Zeit des Werks. Wird zurückgespult, fliegen sie zurück in
  // den Stein, aus dem sie kamen – und was nie geschah, ist wieder weg.
  // ---------------------------------------------------------------------------
  function funke(x, y, zb, vx, vy, leben, farbe = 0) {
    if (state.funken.length > (ruhig() ? 30 : 140)) return;
    state.funken.push({ x, y, zb, vx, vy, w0: wBild(), leben, farbe });
  }

  function funkenStoss(x, y, zb, n, tempo, farbe = 0, hinauf = 0) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU;
      const v = tempo * (0.35 + Math.random() * 0.65);
      funke(x, y, zb + (Math.random() - 0.5) * 6, Math.cos(w) * v, Math.sin(w) * v * 0.8 + hinauf, 0.3 + Math.random() * 0.45, farbe);
    }
  }

  // Teile, die nach dem Sturz aus der Figur fliegen: in Echtzeit.
  function teileStoss(x, y, n) {
    if (ruhig()) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i += 1) {
      const w = Math.PI * (0.15 + Math.random() * 0.7);
      const v = 50 + Math.random() * 80;
      state.teile.push({ x, y, vx: Math.cos(w) * v * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(w) * v, dreh: Math.random() * TAU, om: (Math.random() - 0.5) * 20, leben: 1.2, art: i % 3 });
    }
  }

  // ---------------------------------------------------------------------------
  // Was im Werk geschieht
  // ---------------------------------------------------------------------------
  function ereignis(e) {
    const S = state.S;
    const h = e.i !== undefined && e.i >= 0 ? S.T.hind[e.i] : null;
    if (e.art === "durch" && h) {
      // Geschafft: ein Pling, wo es auf das Spulen ankam.
      if (h.preis > 0) ton("zeitdreher.durch", { laut: 0.55, hoehe: 1 + (e.i % 5) * 0.05 }, 80);
    } else if (e.art === "leer") {
      state.leerBild = state.zeit;
      ton("zeitdreher.leer", { laut: 0.8 }, 300);
      kids()?.vibrate?.(12);
    } else if (e.art === "aus") sturz();
  }

  function meterSetzen() {
    const meter = Math.floor(state.S.x / K.METER);
    if (meter !== state.punkte) {
      state.punkte = meter;
      shell.setCount(meter);
    }
  }

  // Was die Aufzeichnung ausser dem Ort festhält: ob gespult wird (1), ob
  // der Finger liegt (2) und woran der Lauf endete (ab 4).
  const ortC = () => {
    const S = state.S;
    return (S.spult ? 1 : 0) + (S.an ? 2 : 0) + (S.aus ? 4 * (ART_NR[S.aus.art] || 1) : 0);
  };

  // Aus: Das Werk hat die Figur erwischt – oder sie tritt ins Leere.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    const art = S.aus?.art || "pendel";
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(S.x), b: Math.round(S.w * 1000), c: ortC() });
    state.endet = state.zeit || 1e-3;
    state.grund = art;
    const v = kern.tempo(S.x);
    if (art === "steg") {
      state.sturz = { art, x: S.x, y: 0, vx: v * 0.55, vy: 10, dreh: 0, om: -2.6 };
      ton("zeitdreher.fall", { laut: 0.9 }, 0);
    } else {
      state.sturz = { art, x: S.x, y: 0, vx: -v * 0.5, vy: 70, dreh: 0, om: 4.5 };
      ton("zeitdreher.aus", { laut: 1 }, 0);
      funkenStoss(S.x + K.FIG_B, 9, 0, 18, 90, 0, 30);
      teileStoss(S.x, 9, 6);
    }
    spulenAus();
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    allesLos();
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // Ist die Figur über einer Lücke (oder tritt gleich hinein)?
  function ueberLuecke(S) {
    for (let i = S.ie; i < S.T.hind.length && S.T.hind[i].x < S.x + 20; i += 1) {
      const h = S.T.hind[i];
      if (h.art === "steg" && S.x > h.x0 - 8 && S.x < h.x1) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Der Hinweis für Neulinge: Die ersten zwei Male jeder Art zeigt das Bild,
  // wann zu halten ist – kurz vorher, damit Zeit bleibt.
  // ---------------------------------------------------------------------------
  let hinweisNr = 0;
  function hinweisTakt() {
    state.hinweis = null;
    const S = state.S;
    if (!state.neuling || state.autopilot || state.phase !== "spiel" || state.endet) return;
    const T = S.T;
    const t = S.t;
    while (hinweisNr < T.halte.length && T.halte[hinweisNr][1] <= t) hinweisNr += 1;
    const st = T.halte[hinweisNr];
    if (st && st[2] && t >= st[0] - 0.4) {
      const art = st[2].art;
      if (state.hinweisFuer !== st) {
        if (!(art in state.gezeigt) || state.gezeigt[art] >= 2) return;
        state.gezeigt[art] += 1;
        state.hinweisFuer = st;
        state.hinweisAb = state.zeit;
      }
      state.hinweis = "halten";
      return;
    }
    // Über der Lücke ist Spulen gefährlich: Es holt den Steg zurück, auf
    // dem die Figur gerade steht.
    if (haelt() && S.feder > 0 && ueberLuecke(S)) state.hinweis = "los";
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      kern.schritt(S, haltenJetzt());
      for (const e of S.ereignis) ereignis(e);
    }
    if (S.aus) state.rest = 0;
    state.uhr = S.t;
    meterSetzen();
  }

  // Drücken und Loslassen gelten zu der Zeit, zu der sie geschahen: Die
  // Rechnung läuft bis dorthin voraus, das nächste Bild rechnet nur den Rest.
  function vorholen(jetzt) {
    if (state.phase !== "spiel" || state.endet || !last || !Number.isFinite(jetzt)) return;
    const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
    if (mehr > 0) {
      spielTakt(mehr);
      voraus += mehr;
    }
  }

  // Was sich nebenbei bewegt: die Schwelle zum Rückwärts-Bild, der
  // Schlüssel, Gatter, Pendel und Steg (für Ton und Funken), die Teile.
  function nebenbei(dt) {
    const S = state.S;
    const spult = state.phase !== "bereit" && !state.endet && S.spult;
    state.spultBild += ((spult ? 1 : 0) - state.spultBild) * (1 - Math.exp(-dt * (spult ? 16 : 7)));
    const deckt = (state.spultBild * 0.9).toFixed(2);
    if (schleier && deckt !== schleierDeckt) { schleier.style.opacity = deckt; schleierDeckt = deckt; }
    klSpulen?.laut(state.spultBild * 0.85);
    // Der Schlüssel: Beim Spulen dreht er schnell zurück, sonst zieht die
    // Feder ihn langsam wieder auf.
    if (!state.endet && state.phase !== "bereit") {
      if (S.spult) state.schluessel -= dt * 14;
      else if (!S.an && S.feder < K.FEDER) state.schluessel += dt * 3;
    }
    const w = wBild();
    // Das Tick-Tack des Werks: jede halbe Sekunde, vorwärts wie rückwärts.
    const tick = Math.floor(w * 2);
    if (state.tick !== null && tick !== state.tick && state.phase !== "bereit") {
      ton("zeitdreher.tick", { laut: 0.22, hoehe: tick % 2 ? 1.15 : 0.92 }, 120);
    }
    state.tick = tick;
    const vorwaerts = !S.spult || state.endet;
    const fx = figurX();
    const von = state.kam - 60, bis = state.kam + view.w + 80;
    for (let i = Math.max(0, S.ie - 6); i < S.T.hind.length; i += 1) {
      const h = S.T.hind[i];
      if (h.x < von) continue;
      if (h.x > bis) break;
      if (S.anker[i] === undefined) continue;
      const u = uhrBild(i);
      // Zu hören ist, was gleich kommt oder eben war – je näher, desto lauter.
      const nah = h.x > fx - 50 && h.x < fx + 170;
      const laut = clamp(1 - Math.abs(h.x - fx) / 200, 0.25, 1);
      if (h.art === "gatter") {
        const hoch = kern.gatterHoehe(h, u);
        const vor = state.gatterH.get(i);
        if (vor !== undefined && vorwaerts && nah) {
          // Der Ruck kündigt an, dass es gleich fällt: ein Klacken.
          if (vor >= K.GT_H - 0.01 && hoch < K.GT_H - 0.01) ton("zeitdreher.ruck", { laut: 0.75 * laut }, 60);
          if (vor > 0 && hoch <= 0) {
            ton("zeitdreher.gatter", { laut: 0.85 * laut }, 60);
            funkenStoss(h.x, 1, -STEG_T * 0.5, 7, 60, 1, 20);
            funkenStoss(h.x, 1, STEG_T * 0.5, 7, 60, 1, 20);
            state.stoss = Math.max(state.stoss || 0, Math.abs(h.x - fx) < 120 ? 0.5 : 0.2);
          }
        }
        state.gatterH.set(i, hoch);
      } else if (h.art === "pendel") {
        const z = kern.pendelZ(h, u);
        const vor = state.pendelZ.get(i);
        if (vor !== undefined && Math.sign(vor) !== Math.sign(z) && Math.abs(h.x - fx) < 110) {
          ton("zeitdreher.pendel", { laut: clamp(1 - Math.abs(h.x - fx) / 110, 0.25, 0.95), hoehe: 0.82 + (i % 3) * 0.06 }, 140);
        }
        state.pendelZ.set(i, z);
      } else if (h.art === "steg") {
        const f = kern.stegAus(h, u);
        const vor = state.stegF.get(i);
        if (vor !== undefined && vorwaerts && nah) {
          // Drüben rastet er ein – und wenn er wieder einfährt, klackt es.
          if (vor < 1 && f >= 1) ton("zeitdreher.steg", { laut: 0.6 * laut }, 60);
          else if (vor >= 1 && f < 1) ton("zeitdreher.ruck", { laut: 0.6 * laut, hoehe: 0.8 }, 60);
        }
        state.stegF.set(i, f);
      }
    }
    // Funken an der Zeit des Werks.
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      const tau = w - f.w0;
      if (tau < 0 || tau > f.leben) state.funken.splice(i, 1);
    }
    // Teile in Echtzeit.
    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const p = state.teile[i];
      p.leben -= dt;
      p.vy -= 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.dreh += p.om * dt;
      if (p.y < 0 && p.vy < 0 && Math.abs(p.x - state.sturz?.x) < 400) { p.y = 0; p.vy *= -0.35; p.vx *= 0.6; p.om *= 0.5; }
      if (p.leben <= 0) state.teile.splice(i, 1);
    }
    // Der Sturz der Figur.
    const st = state.sturz;
    if (st) {
      st.vy -= (st.art === "steg" ? 520 : 360) * dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.vx *= Math.exp(-dt * (st.art === "steg" ? 0.6 : 2.2));
      st.dreh += st.om * dt;
      if (st.art !== "steg" && st.y < 0) {
        st.y = 0;
        st.vy = Math.abs(st.vy) > 40 ? -st.vy * 0.3 : 0;
        st.om *= 0.4;
        st.dreh = lerp(st.dreh, Math.PI / 2, 0.25);
      }
    }
    state.stoss = Math.max(0, (state.stoss || 0) - dt * 3);
  }

  const figurX = () => (state.sturz ? state.sturz.x : state.S.x);

  // Die Kamera: fest an der Figur, so dass voraus nie mehr zu sehen ist, als
  // die Uhren der Pendel und Räder schon laufen (SICHT). Beim Sturz bleibt sie.
  function kameraTakt() {
    if (state.endet) return;
    state.kam = state.S.x - view.vorn;
  }

  function takt(dt, rechnen = dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(rechnen);
    // Nach dem Ende läuft die Uhr weiter: Die Aufzeichnung hält den letzten
    // Ort fest, und das Werk dreht sich weiter, bis die Tafel kommt.
    if (state.endet) state.uhr += dt;
    hinweisTakt();
    kameraTakt();
    nebenbei(dt);
    if (state.phase === "spiel" && !state.endet) {
      const S = state.S;
      gegner?.takt(state.punkte, { a: Math.round(S.x), b: Math.round(S.w * 1000), c: ortC() });
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const rechnen = Math.max(0, dt - voraus);
    voraus = 0;
    messen();
    takt(dt, rechnen);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // So viel Strecke ist vor der Figur zu sehen – nie mehr, als die Uhren der
  // Pendel und Räder schon laufen (sonst sähe man eines stehen und dann
  // plötzlich anlaufen): quer VORAUS, hochkant etwas weniger, damit die
  // Figur nicht zu klein wird. Auch dann sind es bei vollem Tempo noch fast
  // zwei Sekunden.
  const VORAUS = K.SICHT - 34;
  const VORAUS_HOCH = 170;
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, s: 1, m: 1, w: 300, h: 300, vorn: 70, y0: 0, x0: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "zd-platz");
    feld = shell.el("div", "zd-feld");
    canvas = document.createElement("canvas");
    canvas.className = "zd-canvas";
    canvas.setAttribute("aria-hidden", "true");
    // Beim Spulen färbt sich der Rand kühl: ein Schleier über dem Bild, den
    // der Browser selbst überblendet – keine Fläche, die jedes Bild gemalt wird.
    schleier = shell.el("div", "zd-schleier");
    schleierDeckt = "";
    schleier.setAttribute("aria-hidden", "true");
    feld.append(canvas, schleier);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let bilder = {};
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    // Der Massstab: Was voraus zu sehen ist, füllt das Bild rechts von der
    // Figur. Ist das Bild so flach, dass das Werk über dem Steg nicht mehr
    // hineinpasst, wird es kleiner – und die Figur rückt nach rechts, damit
    // voraus nicht mehr zu sehen ist.
    const hoch = cssH - frei;
    const quer = clamp((cssW / hoch - 0.6) / 0.6, 0, 1);
    const voraus = lerp(VORAUS_HOCH, VORAUS, quer);
    const hinten = lerp(0.18, 0.24, quer);
    let s = (cssW * (1 - hinten)) / voraus;
    if (hoch / s < 118) s = hoch / 118;
    view.s = s;
    view.m = s * dpr;
    view.w = cssW / s;
    view.h = hoch / s;
    view.vorn = Math.max(view.w * hinten, view.w - voraus);
    // Wo der Steg im Bild liegt: hochkant etwas unter der Mitte, darüber das
    // Zifferblatt; flach weiter unten.
    const k = clamp((view.h - 140) / 260, 0, 1);
    view.y0 = Math.round((frei + hoch * lerp(0.76, 0.62, k)) * dpr);
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    bilder = {};
  }

  // Von der Welt ins Bild (Bildpunkte der Leinwand). wx, wy: das Beben.
  let wx = 0;
  let wy = 0;
  const X = (x, zb = 0) => (x - state.kam + zb * KX) * view.m + wx;
  const Y = (y, zb = 0) => view.y0 - (y + zb * KY) * view.m + wy;

  // ---------------------------------------------------------------------------
  // Vorgemaltes: einmal gemalt, dann nur noch aufgelegt. Auf dem iPhone
  // rastert der Prozessor jede Fläche – Verläufe über das ganze Bild in jedem
  // Bild wären zu teuer.
  // ---------------------------------------------------------------------------
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // Der Grund: das Dunkel im Turm, warm von unten und vom Zifferblatt her.
  function grundBild() {
    if (bilder.grund) return bilder.grund;
    const pw = canvas.width, ph = canvas.height;
    const c = leinwand(pw, ph);
    const q = c.getContext("2d");
    const v = q.createLinearGradient(0, 0, 0, ph);
    v.addColorStop(0, "#0d0806");
    v.addColorStop(0.45, "#1d120a");
    v.addColorStop(Math.min(0.99, view.y0 / ph), "#24160b");
    v.addColorStop(1, "#070403");
    q.fillStyle = v;
    q.fillRect(0, 0, pw, ph);
    const u = uhrLage();
    const r = q.createRadialGradient(u.x, u.y, u.r * 0.2, u.x, u.y, u.r * 1.7);
    r.addColorStop(0, "rgba(255, 178, 92, 0.16)");
    r.addColorStop(1, "rgba(255, 178, 92, 0)");
    q.fillStyle = r;
    q.fillRect(0, 0, pw, ph);
    // Die Mauer des Turms: ganz schwache Steinlagen.
    q.globalAlpha = 0.05;
    q.fillStyle = "#000";
    const lage = Math.max(8, Math.round(22 * view.m));
    for (let y = view.y0 % lage; y < ph; y += lage) q.fillRect(0, y, pw, Math.max(1, Math.round(view.dpr)));
    q.globalAlpha = 1;
    bilder.grund = c;
    return c;
  }

  // Wo das grosse Zifferblatt hängt: hochkant über dem Steg, quer rechts oben.
  function uhrLage() {
    const pw = canvas.width, ph = canvas.height;
    const oben = view.frei * view.dpr;
    const hochkant = ph > pw * 1.15;
    if (hochkant) {
      const r = Math.min(pw * 0.44, (view.y0 - oben) * 0.42);
      return { x: pw * 0.5, y: oben + (view.y0 - oben) * 0.4, r };
    }
    const r = Math.min(ph * 0.55, pw * 0.3);
    return { x: pw * 0.73, y: oben + r * 0.55, r };
  }

  function zifferBild() {
    if (bilder.ziffer) return bilder.ziffer;
    const { r } = uhrLage();
    const c = leinwand(r * 2 + 4, r * 2 + 4);
    const q = c.getContext("2d");
    q.translate(r + 2, r + 2);
    const ring = q.createRadialGradient(0, 0, r * 0.86, 0, 0, r);
    ring.addColorStop(0, "#5c3d17");
    ring.addColorStop(0.5, "#b88a3e");
    ring.addColorStop(1, "#3c260e");
    q.fillStyle = ring;
    q.beginPath();
    q.arc(0, 0, r, 0, TAU);
    q.fill();
    q.fillStyle = "rgba(24, 15, 9, 0.92)";
    q.beginPath();
    q.arc(0, 0, r * 0.88, 0, TAU);
    q.fill();
    // Ein Skelett-Zifferblatt: innen sieht man ins Werk.
    q.strokeStyle = "rgba(184, 138, 62, 0.55)";
    q.lineWidth = Math.max(1, r * 0.012);
    q.beginPath();
    q.arc(0, 0, r * 0.6, 0, TAU);
    q.stroke();
    q.beginPath();
    q.arc(0, 0, r * 0.82, 0, TAU);
    q.stroke();
    for (let i = 0; i < 60; i += 1) {
      const a = (i / 60) * TAU;
      const lang = i % 5 === 0 ? 0.07 : 0.03;
      q.lineWidth = Math.max(1, r * (i % 5 === 0 ? 0.012 : 0.006));
      q.beginPath();
      q.moveTo(Math.sin(a) * r * 0.86, -Math.cos(a) * r * 0.86);
      q.lineTo(Math.sin(a) * r * (0.86 - lang), -Math.cos(a) * r * (0.86 - lang));
      q.stroke();
    }
    const ZIFFERN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    q.fillStyle = "rgba(214, 170, 92, 0.8)";
    q.font = `600 ${Math.round(r * 0.1)}px Georgia, "Times New Roman", serif`;
    q.textAlign = "center";
    q.textBaseline = "middle";
    ZIFFERN.forEach((z, i) => {
      const a = (i / 12) * TAU;
      q.save();
      q.translate(Math.sin(a) * r * 0.71, -Math.cos(a) * r * 0.71);
      q.rotate(a);
      q.fillText(z, 0, 0);
      q.restore();
    });
    // Innen: Speichen des Werks dahinter.
    q.strokeStyle = "rgba(120, 84, 36, 0.5)";
    q.lineWidth = Math.max(1, r * 0.02);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + 0.3;
      q.beginPath();
      q.moveTo(Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1);
      q.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
      q.stroke();
    }
    bilder.ziffer = c;
    return c;
  }

  // Ein Zahnrad, einmal gemalt: r Bildpunkte, n Zähne, in drei Tönen.
  function radBild(r, n, toene, speichen) {
    const key = `rad${Math.round(r)}-${n}-${toene[1]}-${speichen}`;
    if (bilder[key]) return bilder[key];
    const c = leinwand(r * 2 + 4, r * 2 + 4);
    const q = c.getContext("2d");
    q.translate(r + 2, r + 2);
    const zahn = r * 0.13;
    const innen = r - zahn;
    q.beginPath();
    for (let i = 0; i < n; i += 1) {
      const a0 = (i / n) * TAU;
      const d = TAU / n;
      q.lineTo(Math.cos(a0) * innen, Math.sin(a0) * innen);
      q.lineTo(Math.cos(a0 + d * 0.18) * r, Math.sin(a0 + d * 0.18) * r);
      q.lineTo(Math.cos(a0 + d * 0.48) * r, Math.sin(a0 + d * 0.48) * r);
      q.lineTo(Math.cos(a0 + d * 0.66) * innen, Math.sin(a0 + d * 0.66) * innen);
    }
    q.closePath();
    const verlauf = q.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    verlauf.addColorStop(0, toene[2]);
    verlauf.addColorStop(0.6, toene[1]);
    verlauf.addColorStop(1, toene[0]);
    q.fillStyle = verlauf;
    q.fill();
    // Ausgespart: zwischen den Speichen sieht man durch.
    q.globalCompositeOperation = "destination-out";
    for (let i = 0; i < speichen; i += 1) {
      const a = (i / speichen) * TAU;
      const d = TAU / speichen;
      q.beginPath();
      q.arc(0, 0, innen * 0.8, a + 0.16, a + d - 0.16);
      q.arc(0, 0, innen * 0.34, a + d - 0.3, a + 0.3, true);
      q.closePath();
      q.fill();
    }
    q.globalCompositeOperation = "source-over";
    q.strokeStyle = toene[0];
    q.lineWidth = Math.max(1, r * 0.04);
    q.beginPath();
    q.arc(0, 0, innen * 0.8, 0, TAU);
    q.stroke();
    q.fillStyle = toene[0];
    q.beginPath();
    q.arc(0, 0, r * 0.14, 0, TAU);
    q.fill();
    q.fillStyle = toene[2];
    q.beginPath();
    q.arc(0, 0, r * 0.06, 0, TAU);
    q.fill();
    bilder[key] = c;
    return c;
  }

  // Die Kugel des Pendels: eine schwere Eisenkugel mit Messingband, dunklem
  // Rand und einem Glanzlicht – hell genug vor dem dunklen Werk.
  function kugelBild() {
    if (bilder.kugel) return bilder.kugel;
    const r = PR * view.m;
    const rand = Math.max(1, r * 0.09);
    const c = leinwand(r * 2 + 2 * rand + 2, r * 2 + 2 * rand + 2);
    const q = c.getContext("2d");
    const m = r + rand + 1;
    // Der dunkle Rand: Sie hebt sich von allem dahinter ab.
    q.fillStyle = "#0b0705";
    q.beginPath();
    q.arc(m, m, r + rand, 0, TAU);
    q.fill();
    const v = q.createRadialGradient(m - r * 0.38, m - r * 0.42, r * 0.06, m, m, r);
    v.addColorStop(0, "#f4efe4");
    v.addColorStop(0.22, "#a9a39a");
    v.addColorStop(0.62, "#4d4842");
    v.addColorStop(1, "#1a1613");
    q.fillStyle = v;
    q.beginPath();
    q.arc(m, m, r, 0, TAU);
    q.fill();
    // Das Messingband um den Bauch, ein wenig geneigt.
    q.save();
    q.beginPath();
    q.arc(m, m, r, 0, TAU);
    q.clip();
    q.strokeStyle = "#c8913a";
    q.lineWidth = r * 0.22;
    q.beginPath();
    q.ellipse(m, m + r * 0.08, r * 1.02, r * 0.3, -0.18, 0, Math.PI);
    q.stroke();
    q.strokeStyle = "rgba(255, 226, 150, 0.7)";
    q.lineWidth = r * 0.06;
    q.beginPath();
    q.ellipse(m, m + r * 0.02, r * 1.02, r * 0.3, -0.18, 0.15, Math.PI - 0.15);
    q.stroke();
    q.restore();
    // Das Glanzlicht.
    q.fillStyle = "rgba(255, 255, 255, 0.85)";
    q.beginPath();
    q.ellipse(m - r * 0.36, m - r * 0.44, r * 0.18, r * 0.11, -0.6, 0, TAU);
    q.fill();
    bilder.kugel = c;
    return c;
  }

  // Ein weiches Licht: für Funken, Lampen und Geister.
  function lichtBild() {
    if (bilder.licht) return bilder.licht;
    const c = leinwand(64, 64);
    const q = c.getContext("2d");
    const v = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    v.addColorStop(0, "rgba(255,255,255,1)");
    v.addColorStop(0.3, "rgba(255,255,255,0.45)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    q.fillStyle = v;
    q.fillRect(0, 0, 64, 64);
    bilder.licht = c;
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: das Werk im Hintergrund
  // ---------------------------------------------------------------------------
  // Die Räder hinten: in Reihen, die langsamer vorbeiziehen als der Steg, und
  // jedes dreht sich mit der Zeit des Werks – rückwärts, wenn sie zurückläuft.
  const EBENEN = [
    { zug: 0.22, abstand: 150, rMin: 38, rMax: 88, yMin: -80, yMax: 260, toene: ["#1b1109", "#36230f", "#5a3c18"], dichte: 0.8, saat: 11 },
    { zug: 0.5, abstand: 118, rMin: 16, rMax: 38, yMin: -60, yMax: 170, toene: ["#2c1c0c", "#5e3f17", "#9a7130"], dichte: 0.72, saat: 37 },
  ];

  function zeichneUhr(w) {
    const u = uhrLage();
    const bild = zifferBild();
    g.globalAlpha = 0.62;
    g.drawImage(bild, Math.round(u.x - bild.width / 2), Math.round(u.y - bild.height / 2));
    g.globalAlpha = 1;
    // Die Zeiger laufen mit der Zeit des Werks – beim Spulen rückwärts.
    const zeiger = (a, lang, breit, farbe) => {
      g.strokeStyle = farbe;
      g.lineWidth = Math.max(1, breit * u.r);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(u.x - Math.sin(a) * u.r * 0.1, u.y + Math.cos(a) * u.r * 0.1);
      g.lineTo(u.x + Math.sin(a) * u.r * lang, u.y - Math.cos(a) * u.r * lang);
      g.stroke();
    };
    zeiger((w / 120) * TAU + 1.1, 0.45, 0.035, "rgba(190, 140, 64, 0.85)");
    zeiger((w / 10) * TAU, 0.66, 0.022, "rgba(214, 170, 92, 0.9)");
    // Der Sekundenzeiger springt im Takt des Ticks.
    zeiger((Math.floor(w * 2) / 24) * TAU, 0.78, 0.008, state.spultBild > 0.3 ? "rgba(150, 230, 255, 0.95)" : "rgba(255, 120, 80, 0.9)");
    g.fillStyle = "#c9993f";
    g.beginPath();
    g.arc(u.x, u.y, Math.max(2, u.r * 0.035), 0, TAU);
    g.fill();
  }

  function zeichneRaeder(w) {
    const m = view.m;
    for (const e of EBENEN) {
      const links = state.kam * e.zug - e.rMax - 40;
      const rechts = links + view.w + 2 * e.rMax + 80;
      for (let i = Math.floor(links / e.abstand); i <= Math.floor(rechts / e.abstand); i += 1) {
        const h1 = hash01(i * 7.3 + e.saat);
        if (h1 > e.dichte) continue;
        const h2 = hash01(i * 3.1 + e.saat * 2);
        const h3 = hash01(i * 5.7 + e.saat * 3);
        // Wenige Grössen: Jede wird einmal gemalt.
        const stufe = Math.floor(h2 * 3);
        const r = lerp(e.rMin, e.rMax, stufe / 2);
        const n = Math.round(r * 0.32) + 8;
        const sx = (i * e.abstand + h3 * e.abstand * 0.5 - state.kam * e.zug) * m;
        const sy = view.y0 - lerp(e.yMin, e.yMax, hash01(i * 9.9 + e.saat)) * m;
        const bild = radBild(r * m, n, e.toene, 4 + (stufe % 2) * 2);
        const dir = i % 2 ? 1 : -1;
        const a = dir * w * (26 / r) + h1 * TAU;
        const c = Math.cos(a), s = Math.sin(a);
        g.setTransform(c, s, -s, c, sx, sy);
        g.drawImage(bild, -bild.width / 2, -bild.height / 2);
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Säulen und Sanduhren zwischen den Rädern und dem Steg. Der Sand fällt mit
  // der Zeit des Werks – und steigt, wenn sie zurückläuft.
  const SAEULE_ZUG = 0.75;
  const SAEULE_AB = 260;
  function saeulen(mach) {
    const ab = SAEULE_AB;
    const links = state.kam * SAEULE_ZUG - 30;
    for (let i = Math.floor(links / ab); i <= Math.floor((links + view.w + 60) / ab); i += 1) {
      mach(i, Math.round((i * ab + 40 - state.kam * SAEULE_ZUG) * view.m));
    }
  }

  // Die Säulen stehen hinter dem Zifferblatt.
  function zeichneSaeulen() {
    const m = view.m, ph = canvas.height;
    const breit = Math.max(3, Math.round(9 * m));
    saeulen((i, sx) => {
      g.fillStyle = "#1a1009";
      g.fillRect(sx - breit / 2, 0, breit, ph);
      g.fillStyle = "rgba(160, 110, 50, 0.22)";
      g.fillRect(sx - breit / 2, 0, Math.max(1, Math.round(1.5 * m)), ph);
    });
  }

  // Das Pendel der Turmuhr selbst: gross, hinter dem Steg, im Takt des Ticks
  // – beim Spulen schwingt es zurück. Gedämpft, damit es nicht mit den
  // Pendeln am Steg verwechselt wird.
  function zeichneHauptpendel(w) {
    const u = uhrLage();
    const ph = canvas.height;
    const lang = Math.max(u.r * 1.3, ph - u.y - Math.max(40 * view.dpr, (ph - view.y0) * 0.22));
    const a = Math.sin(w * Math.PI) * 0.16;
    const ex = u.x + Math.sin(a) * lang, ey = u.y + Math.cos(a) * lang;
    g.globalAlpha = 0.45;
    g.strokeStyle = "#2d1d0d";
    g.lineWidth = Math.max(2, u.r * 0.035);
    g.beginPath();
    g.moveTo(u.x, u.y);
    g.lineTo(ex, ey);
    g.stroke();
    const bild = pendelscheibeBild(Math.max(10, u.r * 0.2));
    g.drawImage(bild, ex - bild.width / 2, ey - bild.height / 2);
    g.globalAlpha = 1;
  }

  function pendelscheibeBild(r) {
    const key = `scheibe${Math.round(r)}`;
    if (bilder[key]) return bilder[key];
    const c = leinwand(r * 2 + 4, r * 2 + 4);
    const q = c.getContext("2d");
    const v = q.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r + 2, r + 2, r);
    v.addColorStop(0, "#7a5a2c");
    v.addColorStop(0.6, "#4a3216");
    v.addColorStop(1, "#24170a");
    q.fillStyle = v;
    q.beginPath();
    q.arc(r + 2, r + 2, r, 0, TAU);
    q.fill();
    q.strokeStyle = "rgba(214, 170, 92, 0.45)";
    q.lineWidth = Math.max(1, r * 0.06);
    q.beginPath();
    q.arc(r + 2, r + 2, r * 0.82, 0, TAU);
    q.stroke();
    bilder[key] = c;
    return c;
  }

  // Sanduhren an jeder zweiten Säule. Der Sand fällt mit der Zeit des Werks –
  // und steigt, wenn sie zurückläuft.
  function zeichneSanduhren(w) {
    const m = view.m;
    saeulen((i, sx) => {
      if (i % 2) return;
      const yo = view.y0 - 150 * m, yu = view.y0 - 70 * m;
      const bx = sx + 22 * m;
      g.strokeStyle = "rgba(200, 150, 70, 0.55)";
      g.lineWidth = Math.max(1, 1.2 * m);
      g.beginPath();
      g.moveTo(bx - 10 * m, yo);
      g.lineTo(bx + 10 * m, yo);
      g.lineTo(bx + 1.2 * m, (yo + yu) / 2);
      g.lineTo(bx + 10 * m, yu);
      g.lineTo(bx - 10 * m, yu);
      g.lineTo(bx - 1.2 * m, (yo + yu) / 2);
      g.closePath();
      g.stroke();
      g.fillStyle = "rgba(214, 160, 80, 0.5)";
      // Oben der Rest, unten der Haufen – nach der Zeit des Werks.
      const k = ((w * 0.05 + i * 0.37) % 1 + 1) % 1;
      const hO = (1 - k) * 0.42, hU = k * 0.42;
      const yMitte = (yo + yu) / 2;
      g.beginPath();
      g.moveTo(bx - 10 * m * hO * 2.2, yMitte - (yMitte - yo) * hO * 2.1);
      g.lineTo(bx + 10 * m * hO * 2.2, yMitte - (yMitte - yo) * hO * 2.1);
      g.lineTo(bx, yMitte);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(bx - 10 * m * Math.min(1, hU * 2.4), yu);
      g.lineTo(bx + 10 * m * Math.min(1, hU * 2.4), yu);
      g.lineTo(bx, yu - (yu - yMitte) * hU * 2.1);
      g.closePath();
      g.fill();
      // Der Faden: Körner fallen – oder steigen.
      g.fillStyle = "rgba(240, 196, 120, 0.8)";
      const koerner = 7;
      for (let j = 0; j < koerner; j += 1) {
        const f = ((w * 1.6 + j / koerner) % 1 + 1) % 1;
        g.fillRect(bx - 0.4 * m, yMitte + f * (yu - yMitte - 2 * m), Math.max(1, 0.8 * m), Math.max(1, 0.8 * m));
      }
      // Die Halter an der Säule.
      g.fillStyle = "#3a2611";
      g.fillRect(sx, yo - 1.5 * m, bx + 11 * m - sx, Math.max(2, 2 * m));
      g.fillRect(sx, yu - 0.5 * m, bx + 11 * m - sx, Math.max(2, 2 * m));
    });
  }

  // Staub in der Luft: an der Zeit des Werks – er sinkt, oder er steigt.
  function zeichneStaub(w) {
    const pw = canvas.width, ph = canvas.height;
    const bild = lichtBild();
    g.globalCompositeOperation = "lighter";
    const n = ruhig() ? 12 : 34;
    for (let i = 0; i < n; i += 1) {
      const h1 = hash01(i * 1.7), h2 = hash01(i * 2.9), h3 = hash01(i * 4.3);
      const x = (((h1 * 1.3 * pw - state.kam * view.m * (0.4 + h3 * 0.5) + Math.sin(w * (0.4 + h2) + i) * 14 * view.m) % (pw * 1.3)) + pw * 1.3) % (pw * 1.3) - pw * 0.15;
      const y = (((h2 * ph + w * (6 + h3 * 10) * view.m) % ph) + ph) % ph;
      const r = (0.8 + h3 * 1.6) * view.m;
      g.globalAlpha = 0.1 + 0.18 * h1;
      g.drawImage(bild, x - r * 2, y - r * 2, r * 4, r * 4);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: der Steg
  // ---------------------------------------------------------------------------
  // Die Lücken der Stege im sichtbaren Stück.
  function luecken(von, bis) {
    const S = state.S;
    const liste = [];
    for (let i = Math.max(0, S.ie - 6); i < S.T.hind.length; i += 1) {
      const h = S.T.hind[i];
      if (h.x > bis + 60) break;
      if (h.art === "steg" && h.x1 > von) liste.push(h);
    }
    return liste;
  }

  function polygon(punkte) {
    g.beginPath();
    g.moveTo(punkte[0], punkte[1]);
    for (let i = 2; i < punkte.length; i += 2) g.lineTo(punkte[i], punkte[i + 1]);
    g.closePath();
  }

  // Ein Stück Laufsteg von a bis b: oben die Planken, vorn die Wange mit
  // Nieten, hinten ein Geländer.
  function stegStueck(a, b, hell = 0) {
    const m = view.m;
    const T = STEG_T;
    polygon([X(a, -T), Y(0, -T), X(b, -T), Y(0, -T), X(b, T), Y(0, T), X(a, T), Y(0, T)]);
    g.fillStyle = hell ? "#a07c42" : "#7d5d30";
    g.fill();
    // Fugen quer über die Planken – fest an der Strecke.
    g.strokeStyle = "rgba(30, 18, 8, 0.45)";
    g.lineWidth = Math.max(1, 0.5 * m);
    g.beginPath();
    for (let x = Math.ceil(a / 9) * 9; x < b; x += 9) {
      g.moveTo(X(x, -T), Y(0, -T));
      g.lineTo(X(x, T), Y(0, T));
    }
    g.stroke();
    // Die Wange vorn.
    polygon([X(a, -T), Y(0, -T), X(b, -T), Y(0, -T), X(b, -T), Y(-6, -T), X(a, -T), Y(-6, -T)]);
    g.fillStyle = "#3f2810";
    g.fill();
    g.fillStyle = "#e2bb6c";
    g.fillRect(X(a, -T), Y(0, -T) - Math.max(1, 0.7 * m), X(b, -T) - X(a, -T), Math.max(1, 0.9 * m));
    g.fillStyle = "#b38a47";
    for (let x = Math.ceil(a / 12) * 12; x < b; x += 12) {
      g.beginPath();
      g.arc(X(x, -T), Y(-3, -T), Math.max(1, 0.75 * m), 0, TAU);
      g.fill();
    }
    // Hinten: die Kante.
    g.strokeStyle = "rgba(230, 190, 110, 0.45)";
    g.lineWidth = Math.max(1, 0.6 * m);
    g.beginPath();
    g.moveTo(X(a, T), Y(0, T));
    g.lineTo(X(b, T), Y(0, T));
    g.stroke();
  }

  function zeichneSteg() {
    const S = state.S, m = view.m;
    const von = state.kam - 30;
    const bis = state.kam + view.w + 30;
    const gaps = luecken(von, bis);
    // Das Geländer hinten: Pfosten und Handlauf (hinter allem).
    g.strokeStyle = "rgba(150, 108, 52, 0.7)";
    g.lineWidth = Math.max(1, 0.8 * m);
    g.beginPath();
    let a = von;
    const stuecke = [];
    for (const h of gaps) {
      if (h.x0 > a) stuecke.push([a, h.x0]);
      a = Math.max(a, h.x1);
    }
    if (a < bis) stuecke.push([a, bis]);
    for (const [s0, s1] of stuecke) {
      g.moveTo(X(s0, STEG_T), Y(13, STEG_T));
      g.lineTo(X(s1, STEG_T), Y(13, STEG_T));
      for (let x = Math.ceil(s0 / 30) * 30; x < s1; x += 30) {
        g.moveTo(X(x, STEG_T), Y(0, STEG_T));
        g.lineTo(X(x, STEG_T), Y(13, STEG_T));
      }
    }
    g.stroke();
    // Unter dem Steg: Streben.
    g.strokeStyle = "#1e130a";
    g.lineWidth = Math.max(1, 2.2 * m);
    g.beginPath();
    for (const [s0, s1] of stuecke) {
      for (let x = Math.ceil(s0 / 60) * 60; x < s1; x += 60) {
        g.moveTo(X(x, 0), Y(-6, -STEG_T));
        g.lineTo(X(x - 26, 0), Y(-60, -STEG_T));
      }
    }
    g.stroke();
    for (const [s0, s1] of stuecke) stegStueck(s0, s1);
    // Die Lücken: ein Loch ins Dunkel. Drüben sieht man die Stirn der
    // Planken, so dick wie der Steg, darunter nichts.
    for (const h of gaps) {
      polygon([X(h.x0, -STEG_T), Y(0, -STEG_T), X(h.x1, -STEG_T), Y(0, -STEG_T), X(h.x1, STEG_T), Y(0, STEG_T), X(h.x0, STEG_T), Y(0, STEG_T)]);
      g.fillStyle = "rgba(4, 2, 1, 0.82)";
      g.fill();
      polygon([X(h.x1, -STEG_T), Y(0, -STEG_T), X(h.x1, STEG_T), Y(0, STEG_T), X(h.x1, STEG_T), Y(-6, STEG_T), X(h.x1, -STEG_T), Y(-6, -STEG_T)]);
      g.fillStyle = "#2e1d0c";
      g.fill();
    }
    // Die Stege über den Lücken: Sie fahren im eigenen Takt aus und wieder
    // ein. Vorn an der Spitze ein gelb-schwarzes Band, an der Kante ein
    // Zahnrad, das ihn schiebt, und hinten eine Lampe: grün, solange er
    // drüben liegt, gelb, solange er fährt, rot, solange er weg ist.
    for (const h of gaps) {
      const f = S.anker[h.i] === undefined ? 0 : kern.stegAus(h, uhrBild(h.i));
      const spitze = h.x0 + (h.x1 - h.x0) * f;
      if (spitze > h.x0 + 0.5) {
        stegStueck(h.x0, spitze, 1);
        const band = Math.min(3, spitze - h.x0);
        polygon([X(spitze - band, -STEG_T), Y(0.3, -STEG_T), X(spitze, -STEG_T), Y(0.3, -STEG_T), X(spitze, STEG_T), Y(0.3, STEG_T), X(spitze - band, STEG_T), Y(0.3, STEG_T)]);
        g.fillStyle = "#f2c230";
        g.fill();
        g.fillStyle = "#1a1208";
        for (let k = -STEG_T; k < STEG_T; k += 5.5) {
          polygon([X(spitze - band, k), Y(0.35, k), X(spitze - band, k + 2.2), Y(0.35, k + 2.2), X(spitze, k + 3.4), Y(0.35, k + 3.4), X(spitze, k + 1.2), Y(0.35, k + 1.2)]);
          g.fill();
        }
        // Die Kante der Spitze, vorn.
        polygon([X(spitze, -STEG_T), Y(0.3, -STEG_T), X(spitze, -STEG_T), Y(-6, -STEG_T), X(spitze - 0.8, -STEG_T), Y(-6, -STEG_T), X(spitze - 0.8, -STEG_T), Y(0.3, -STEG_T)]);
        g.fillStyle = "#f2c230";
        g.fill();
      }
      // Das Zahnrad an der Kante: Es dreht sich, während der Steg fährt.
      const zr = radBild(4.2 * m, 10, ["#2a1a0b", "#7a5524", "#c39448"], 4);
      const dreh = f * 5.2;
      const c = Math.cos(dreh), sn = Math.sin(dreh);
      g.setTransform(c, sn, -sn, c, X(h.x0 - 3, -STEG_T), Y(-3.5, -STEG_T));
      g.drawImage(zr, -zr.width / 2, -zr.height / 2);
      g.setTransform(1, 0, 0, 1, 0, 0);
      // Die Kante drüben leuchtet, solange der Steg nicht dort ist.
      g.fillStyle = f >= 1 ? "rgba(255, 210, 120, 0.25)" : "rgba(255, 120, 60, 0.6)";
      polygon([X(h.x1, -STEG_T), Y(0, -STEG_T), X(h.x1 + 1.2, -STEG_T), Y(0, -STEG_T), X(h.x1 + 1.2, STEG_T), Y(0, STEG_T), X(h.x1, STEG_T), Y(0, STEG_T)]);
      g.fill();
      lampe(h.x0 - 1.5, 16, STEG_T, f >= 1 ? 0 : f > 0 ? 1 : 2);
    }
  }

  // Eine Lampe an einem Pfosten: grün (0), gelb (1), rot (2) – gelb blinkt.
  const LAMPE = ["#8dffb0", "#ffc040", "#ff5a3a"];
  function lampe(x, y, zb, stand, blink = false, pfosten = true) {
    const m = view.m;
    if (pfosten) {
      g.strokeStyle = "rgba(150, 108, 52, 0.85)";
      g.lineWidth = Math.max(1, 0.8 * m);
      g.beginPath();
      g.moveTo(X(x, zb), Y(y - 1, zb));
      g.lineTo(X(x, zb), Y(0, zb));
      g.stroke();
    }
    const an = !blink || Math.floor(state.zeit * 12) % 2 === 0;
    g.fillStyle = an ? LAMPE[stand] : "#3a2a18";
    g.beginPath();
    g.arc(X(x, zb), Y(y, zb), Math.max(1.5, 1.7 * m), 0, TAU);
    g.fill();
    if (!an) return;
    const r = 7 * m;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.55;
    g.drawImage(lampenLicht(stand), X(x, zb) - r, Y(y, zb) - r, r * 2, r * 2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Der Schein einer Lampe, je Farbe einmal gemalt.
  function lampenLicht(stand) {
    const key = `lampe${stand}`;
    if (bilder[key]) return bilder[key];
    const c = leinwand(48, 48);
    const q = c.getContext("2d");
    const v = q.createRadialGradient(24, 24, 0, 24, 24, 24);
    v.addColorStop(0, LAMPE[stand]);
    v.addColorStop(1, "rgba(0, 0, 0, 0)");
    q.fillStyle = v;
    q.fillRect(0, 0, 48, 48);
    bilder[key] = c;
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Hindernisse
  // ---------------------------------------------------------------------------
  // In der Ebene quer zum Steg bei x: Koordinaten (zb, y), y nach oben.
  function querEbene(x) {
    const m = view.m;
    g.setTransform(KX * m, -KY * m, 0, -m, X(x, 0), Y(0, 0));
  }

  // Das Pendel hängt an einem schweren Träger quer über dem Steg. Hinten
  // gestrichelt der Bogen, den die Kugel schlägt – so sieht man auf einen
  // Blick, wie weit sie ausholt.
  const PD_BOGEN = Math.asin(Math.min(1, PA / PL));
  function zeichnePendelBalken(h) {
    const m = view.m;
    querEbene(h.x);
    g.fillStyle = "#24170b";
    g.fillRect(-PA - 16, PIV + 1, 2 * PA + 32, 7);
    g.fillStyle = "#b48a44";
    g.fillRect(-PA - 16, PIV + 7.2, 2 * PA + 32, 0.9);
    g.fillStyle = "#8a6a36";
    for (let zb = -PA - 12; zb <= PA + 12; zb += 12) {
      g.beginPath();
      g.arc(zb, PIV + 4.5, 0.9, 0, TAU);
      g.fill();
    }
    if (!ruhig()) {
      g.strokeStyle = "rgba(255, 196, 120, 0.16)";
      g.lineWidth = 1.2;
      g.setLineDash([3, 4]);
      g.beginPath();
      g.arc(0, PIV, PL, -Math.PI / 2 - PD_BOGEN, -Math.PI / 2 + PD_BOGEN);
      g.stroke();
      g.setLineDash([]);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Das Lager.
    g.fillStyle = "#1a1008";
    g.beginPath();
    g.arc(X(h.x, 0), Y(PIV, 0), Math.max(2, 3.4 * m), 0, TAU);
    g.fill();
    g.fillStyle = "#d6a650";
    g.beginPath();
    g.arc(X(h.x, 0), Y(PIV, 0), Math.max(1.2, 1.8 * m), 0, TAU);
    g.fill();
  }

  function pendelLage(h, u) {
    const z = kern.pendelZ(h, u);
    const zb = PA * z;
    const th = Math.asin(clamp(zb / PL, -1, 1));
    return { zb, y: PIV - PL * Math.cos(th), z };
  }

  function zeichnePendelKugel(h) {
    const m = view.m;
    const u = uhrBild(h.i);
    const p = pendelLage(h, u);
    const bild = kugelBild();
    // Der Schleier: wo sie eben war – beim Spulen kommt sie von der andern
    // Seite. Je schneller, desto länger.
    if (!ruhig()) {
      const richtung = state.S.spult && !state.endet ? -1 : 1;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      for (let k = 0; k <= 6; k += 1) {
        const q = k ? pendelLage(h, u - richtung * 0.016 * k) : p;
        if (k) g.lineTo(X(h.x, q.zb), Y(q.y, q.zb)); else g.moveTo(X(h.x, q.zb), Y(q.y, q.zb));
      }
      g.strokeStyle = "rgba(190, 180, 165, 0.2)";
      g.lineWidth = 1.8 * PR * m;
      g.stroke();
      g.strokeStyle = "rgba(255, 236, 200, 0.14)";
      g.lineWidth = 0.9 * PR * m;
      g.stroke();
    }
    // Die Stange: dunkel umrandet, mit Glanz.
    g.lineCap = "round";
    const sx = X(h.x, p.zb), sy = Y(p.y, p.zb);
    g.beginPath();
    g.moveTo(X(h.x, 0), Y(PIV, 0));
    g.lineTo(sx, sy);
    g.strokeStyle = "#120b06";
    g.lineWidth = Math.max(2, 3 * m);
    g.stroke();
    g.strokeStyle = "#9a7542";
    g.lineWidth = Math.max(1, 1.7 * m);
    g.stroke();
    g.strokeStyle = "rgba(255, 222, 150, 0.55)";
    g.lineWidth = Math.max(1, 0.5 * m);
    g.stroke();
    g.lineCap = "butt";
    g.drawImage(bild, sx - bild.width / 2, sy - bild.height / 2);
  }

  // Auf dem Steg: der Streifen, durch den die Kugel schlägt. Er glüht auf,
  // je näher sie der Mitte kommt, und unter ihr liegt ihr Schatten.
  function zeichnePendelSchatten(h) {
    const p = pendelLage(h, uhrBild(h.i));
    const m = view.m;
    const gefahr = clamp(1 - (Math.abs(p.z) - K.PD_ZN) / 0.6, 0, 1);
    const a = h.x - K.PD_HALB, b = h.x + K.PD_HALB;
    polygon([X(a, -STEG_T), Y(0.25, -STEG_T), X(b, -STEG_T), Y(0.25, -STEG_T), X(b, STEG_T), Y(0.25, STEG_T), X(a, STEG_T), Y(0.25, STEG_T)]);
    g.fillStyle = `rgba(255, 70, 36, ${(0.1 + 0.38 * gefahr * gefahr).toFixed(3)})`;
    g.fill();
    g.strokeStyle = "rgba(255, 140, 70, 0.45)";
    g.lineWidth = Math.max(1, 0.45 * m);
    g.beginPath();
    g.moveTo(X(a, -STEG_T), Y(0.25, -STEG_T));
    g.lineTo(X(a, STEG_T), Y(0.25, STEG_T));
    g.moveTo(X(b, -STEG_T), Y(0.25, -STEG_T));
    g.lineTo(X(b, STEG_T), Y(0.25, STEG_T));
    g.stroke();
    const weit = STEG_T + PR * 1.6;
    if (Math.abs(p.zb) > weit) return;
    const k = (1 - Math.abs(p.zb) / weit) * clamp(1 - (p.y - PR) / 30, 0.3, 1);
    g.fillStyle = `rgba(0, 0, 0, ${(0.5 * k).toFixed(3)})`;
    g.beginPath();
    g.ellipse(X(h.x, clamp(p.zb, -STEG_T, STEG_T)), Y(0.3, clamp(p.zb, -STEG_T, STEG_T)), PR * m * 1.1, PR * m * 0.34, 0, 0, TAU);
    g.fill();
  }

  // Das Torrad: eine Scheibe quer über dem Steg, mit einem Tor. Steht das Tor
  // unten, ist der Weg frei – dann leuchtet sein Rand.
  function zeichneRad(h) {
    const u = uhrBild(h.i);
    const lage = kern.radLage(h, u);
    const offen = kern.radOffen(h, u);
    // Zwei Räder hintereinander drehen gegeneinander (dir).
    const a = -Math.PI / 2 + (h.dir || 1) * lage * TAU;
    const halb = h.auf * TAU + RT_ZUGABE;
    querEbene(h.x);
    // Der Rahmen: ein Bogen, der das Rad hält.
    g.strokeStyle = "#3a2510";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, RY, RR + 5, -0.25, Math.PI + 0.25);
    g.stroke();
    // Die Scheibe mit dem Tor.
    g.beginPath();
    g.arc(0, RY, RR, 0, TAU);
    g.moveTo(Math.cos(a - halb) * (RR - 4), RY + Math.sin(a - halb) * (RR - 4));
    g.arc(0, RY, RR - 4, a - halb, a + halb);
    g.arc(0, RY, RT_INNEN, a + halb, a - halb, true);
    g.closePath();
    g.fillStyle = "#8a6430";
    g.fill("evenodd");
    g.strokeStyle = "#e3b862";
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, RY, RR, 0, TAU);
    g.stroke();
    // Nieten im Kreis: Man sieht es drehen.
    g.fillStyle = "#3e2a12";
    for (let i = 0; i < 10; i += 1) {
      const b = a + halb + ((i + 0.5) / 10) * (TAU - 2 * halb);
      g.beginPath();
      g.arc(Math.cos(b) * (RR - 9), RY + Math.sin(b) * (RR - 9), 1.6, 0, TAU);
      g.fill();
    }
    // Der Rand des Tors.
    g.strokeStyle = offen ? "#9dffd0" : "#ffb35c";
    g.lineWidth = offen ? 2.4 : 1.4;
    g.beginPath();
    g.arc(0, RY, RR - 4, a - halb, a + halb);
    g.arc(0, RY, RT_INNEN, a + halb, a - halb, true);
    g.closePath();
    g.stroke();
    // Die Nabe.
    g.fillStyle = "#c79a45";
    g.beginPath();
    g.arc(0, RY, 6, 0, TAU);
    g.fill();
    g.fillStyle = "#4a3214";
    g.beginPath();
    g.arc(0, RY, 2.4, 0, TAU);
    g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Das Gatter: ein schweres Fallgitter quer über dem Steg, mit Zähnen
  // unten, an zwei Ketten von einer Winde im Kasten. Es geht im eigenen Takt
  // auf und zu; bevor es fällt, ruckt es (und zittert) – und die Lampe auf
  // dem Kasten blinkt gelb.
  function zeichneGatter(h) {
    const u = uhrBild(h.i);
    const unten = kern.gatterHoehe(h, u);
    const s = kern.imTakt(h, u);
    const gt = kern.gatterTakt(h);
    const ruckt = s >= gt.ruck && s < gt.fall + K.GT_FALL && unten > 0;
    const T = STEG_T + 2;
    const oben = K.GT_H + 14;
    const B = K.GT_HALB - 0.4;
    // Der Pfosten hinten, als Kasten aus Eisen.
    kiste(h.x - B, h.x + B, -6, oben, T, T + 3.5, GATTER_TOENE);
    querEbene(h.x);
    // Der Schlitz im Boden.
    g.fillStyle = "#0a0604";
    g.fillRect(-T, -0.5, 2 * T, 1);
    // Das Gitter, so weit es aus dem Kasten hängt – beim Ruck zittert es.
    const zit = ruckt && !ruhig() ? Math.sin(state.zeit * 90) * 0.45 : 0;
    const bisOben = oben - 2;
    if (unten < bisOben) {
      g.save();
      g.beginPath();
      g.rect(-T, unten - 6, 2 * T, bisOben - unten + 6);
      g.clip();
      g.translate(zit, 0);
      // Die Stäbe.
      g.lineCap = "butt";
      g.strokeStyle = "#55555f";
      g.lineWidth = 2;
      g.beginPath();
      for (let zb = -T + 1.6; zb <= T - 1; zb += 3.6) {
        g.moveTo(zb, unten);
        g.lineTo(zb, unten + K.GT_H + 16);
      }
      g.stroke();
      g.strokeStyle = "rgba(200, 200, 215, 0.55)";
      g.lineWidth = 0.5;
      g.beginPath();
      for (let zb = -T + 1.6; zb <= T - 1; zb += 3.6) {
        g.moveTo(zb - 0.5, unten + 1);
        g.lineTo(zb - 0.5, unten + K.GT_H + 16);
      }
      g.stroke();
      // Die Querbänder mit Nieten.
      g.fillStyle = "#3c3c46";
      for (let y = unten + 3; y < unten + K.GT_H + 16; y += 11) g.fillRect(-T, y, 2 * T, 2.4);
      // Die Zähne unten.
      g.fillStyle = "#dadae6";
      g.strokeStyle = "#202026";
      g.lineWidth = 0.4;
      for (let zb = -T + 1.6; zb <= T - 1; zb += 3.6) {
        g.beginPath();
        g.moveTo(zb - 1.4, unten + 2);
        g.lineTo(zb, unten - 4.5);
        g.lineTo(zb + 1.4, unten + 2);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    }
    // Die Ketten: von der Winde zum untersten Querband.
    g.strokeStyle = "#a0a0ae";
    g.lineWidth = 0.9;
    g.setLineDash([1.6, 1.1]);
    g.beginPath();
    for (const seite of [-1, 1]) {
      g.moveTo(seite * 3 + zit, oben - 2);
      g.lineTo(seite * (T - 1.5) + zit, Math.min(oben - 2, unten + 4));
    }
    g.stroke();
    g.setLineDash([]);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Der Pfosten vorn und der Kasten oben, quer über den Steg.
    kiste(h.x - B, h.x + B, -6, oben, -T - 3.5, -T, GATTER_TOENE);
    kiste(h.x - B - 0.8, h.x + B + 0.8, oben - 2, oben + 10, -T - 5, T + 5, GATTER_TOENE);
    // Die Winde vorn am Kasten dreht sich mit.
    const m = view.m;
    const dreh = (K.GT_H - unten) * 0.35;
    const wx = X(h.x, -T - 5), wy = Y(oben + 4, -T - 5);
    g.fillStyle = "#6a6a78";
    g.beginPath();
    g.arc(wx, wy, 2.6 * m, 0, TAU);
    g.fill();
    g.strokeStyle = "#1b1b20";
    g.lineWidth = Math.max(1, 0.6 * m);
    g.beginPath();
    for (let i = 0; i < 3; i += 1) {
      const w = dreh + (i * Math.PI) / 3;
      g.moveTo(wx - Math.cos(w) * 2.4 * m, wy - Math.sin(w) * 2.4 * m);
      g.lineTo(wx + Math.cos(w) * 2.4 * m, wy + Math.sin(w) * 2.4 * m);
    }
    g.stroke();
    // Die Lampe auf dem Kasten: grün offen, gelb blinkend beim Ruck, rot zu.
    const stand = unten <= 0.01 ? 2 : ruckt ? 1 : unten >= K.FIG_H ? 0 : 1;
    lampe(h.x, oben + 12.5, 0, stand, ruckt, false);
  }

  // Ein Kasten in der Welt: x0…x1, y0…y1, zb0…zb1. Zu sehen sind vorn, oben
  // und die rechte Seite – in drei Tönen (Seite, oben, vorn) und einer Kante.
  const GATTER_TOENE = ["#18181d", "#4a4a56", "#2c2c34", "#8a8a9a"];
  function kiste(x0, x1, y0, y1, z0, z1, toene) {
    polygon([X(x1, z0), Y(y0, z0), X(x1, z1), Y(y0, z1), X(x1, z1), Y(y1, z1), X(x1, z0), Y(y1, z0)]);
    g.fillStyle = toene[0];
    g.fill();
    polygon([X(x0, z0), Y(y1, z0), X(x1, z0), Y(y1, z0), X(x1, z1), Y(y1, z1), X(x0, z1), Y(y1, z1)]);
    g.fillStyle = toene[1];
    g.fill();
    g.fillStyle = toene[2];
    g.fillRect(X(x0, z0), Y(y1, z0), X(x1, z0) - X(x0, z0), Y(y0, z0) - Y(y1, z0));
    g.fillStyle = toene[3];
    g.fillRect(X(x0, z0), Y(y1, z0), Math.max(1, 0.6 * view.m), Y(y0, z0) - Y(y1, z0));
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Figur
  // ---------------------------------------------------------------------------
  // Die Aufziehfigur aus Messing: Füsse bei (x, y, zb), Blick nach rechts.
  // phase: der Schritt (0…1); dreh: wie weit sie kippt; schl: der Schlüssel.
  // farbe: als Figur aus Licht (Gegner), dann in einer Farbe. um: so hoch
  // über den Füssen liegt der Punkt, um den sie sich dreht.
  // Gemalt wird sie etwas grösser, als sie zählt (FIG_H): Hut und Kopf
  // ragen über die Kante, an der ein Gatter sie erwischt.
  const FIG_BILD = 1.12;
  function zeichneFigur(x, y, zb, phase, dreh = 0, schl = 0, farbe = null, alpha = 1, um = 0) {
    const m = view.m * FIG_BILD;
    g.save();
    g.translate(X(x, zb), Y(y + um, zb));
    g.rotate(dreh);
    g.scale(m, m);
    g.translate(0, um / FIG_BILD);
    g.globalAlpha = alpha;
    g.lineCap = "round";
    g.lineJoin = "round";
    const f = (c) => farbe || c;
    const schwung = Math.sin(phase * TAU);
    // Beine: das hintere dunkler.
    const bein = (w, c) => {
      g.strokeStyle = f(c);
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(0, -6.3);
      const kx = Math.sin(w) * 3.4, ky = -6.3 + Math.cos(w) * 3.3;
      g.lineTo(kx, ky);
      g.lineTo(kx + Math.sin(w * 0.5) * 3, -0.3);
      g.stroke();
      g.fillStyle = f("#2a1a0c");
      g.fillRect(kx + Math.sin(w * 0.5) * 3 - 0.6, -1.1, 2.6, 1.1);
    };
    bein(-schwung * 0.6, "#6e4a20");
    // Der Arm hinten.
    g.strokeStyle = f("#7a5326");
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -11.5);
    g.lineTo(Math.sin(schwung * 0.7) * 3.2, -8);
    g.stroke();
    // Der Schlüssel im Rücken: Er dreht sich um seinen Schaft.
    const kq = Math.cos(schl);
    g.strokeStyle = f("#8a6a2e");
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(-3.4, -10);
    g.lineTo(-5.6, -10);
    g.stroke();
    g.fillStyle = f("#e2bd62");
    g.beginPath();
    g.ellipse(-6.3, -12, 1.1, 2.1 * Math.abs(kq) + 0.25, 0, 0, TAU);
    g.ellipse(-6.3, -8, 1.1, 2.1 * Math.abs(kq) + 0.25, 0, 0, TAU);
    g.fill();
    // Der Leib: ein Fass aus Kupfer mit Messingband.
    g.fillStyle = f("#b06a2a");
    g.beginPath();
    g.moveTo(-3.3, -6.2);
    g.quadraticCurveTo(-4.2, -9.8, -3.2, -13.4);
    g.lineTo(3.2, -13.4);
    g.quadraticCurveTo(4.4, -9.8, 3.3, -6.2);
    g.closePath();
    g.fill();
    if (!farbe) {
      g.fillStyle = "#e7a458";
      g.fillRect(-1.2, -13, 2.6, 6.4);
      g.fillStyle = "#d9b25a";
      g.fillRect(-3.8, -9.6, 7.8, 1.1);
    }
    bein(schwung * 0.6, "#8c5e2a");
    // Der Arm vorn.
    g.strokeStyle = f("#c07a34");
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0.4, -11.8);
    g.lineTo(-Math.sin(schwung * 0.7) * 3.4 + 0.4, -8.2);
    g.stroke();
    // Der Kopf aus Blech, mit Hut.
    g.fillStyle = f("#eadcbc");
    g.beginPath();
    g.arc(0.5, -15.9, 2.8, 0, TAU);
    g.fill();
    if (!farbe) {
      g.fillStyle = "#2b1a0e";
      g.beginPath();
      g.arc(1.8, -16.3, 0.45, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(220, 90, 70, 0.55)";
      g.beginPath();
      g.arc(1.6, -15, 0.7, 0, TAU);
      g.fill();
    }
    g.fillStyle = f("#1c140e");
    g.fillRect(-3.2, -18.6, 7.2, 1.1);
    g.fillRect(-1.8, -22, 4.4, 3.6);
    if (!farbe) {
      g.fillStyle = "#c79a45";
      g.fillRect(-1.8, -19.4, 4.4, 0.8);
    }
    g.restore();
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return [];
    g.globalCompositeOperation = "lighter";
    orte.forEach((o, n) => {
      // Wem im Live-Modus zugeschaut wird, der ist die Figur selbst.
      if (o.ziel) return;
      // Wer lebt, ist dort, wo die Figur ist – alle laufen gleich schnell.
      // Darum gehen sie auf dem Steg neben ihr, vorn und hinten.
      const zb = [9, -8, 10, -10, 6, -5][n % 6];
      o.zb = zb;
      const tot = (Math.round(o.c) || 0) >= 4;
      zeichneFigur(o.a, 0, zb, (o.a / 9.5) % 1, tot ? -0.5 : 0, 0, o.farbe, 0.4 * o.blass);
    });
    g.globalCompositeOperation = "source-over";
    return orte;
  }

  function zeichneGeisterNamen(orte) {
    if (!orte.length || !window.LernappGeist?.namen) return;
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => ({
      ...o,
      sx: X(o.a, o.zb || 0) / dpr,
      sy: Y(26, o.zb || 0) / dpr,
      weit: `${Math.floor(o.a / K.METER)} m`,
    })), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  const FUNKEN_FARBE = ["#ffe2a0", "#ffb070", "#b8f2ff"];
  function zeichneFunken() {
    if (!state.funken.length) return;
    const w = wBild();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const f of state.funken) {
      const tau = w - f.w0;
      if (tau < 0 || tau > f.leben) continue;
      const x = f.x + f.vx * tau;
      const y = f.y + f.vy * tau - 130 * tau * tau;
      const vy = f.vy - 260 * tau;
      g.globalAlpha = clamp(1 - tau / f.leben, 0, 1);
      g.strokeStyle = FUNKEN_FARBE[f.farbe] || FUNKEN_FARBE[0];
      g.lineWidth = Math.max(1, 0.5 * view.m);
      g.beginPath();
      g.moveTo(X(x, f.zb), Y(y, f.zb));
      g.lineTo(X(x - f.vx * 0.025, f.zb), Y(y - vy * 0.025, f.zb));
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneTeile() {
    if (!state.teile.length) return;
    const m = view.m;
    for (const p of state.teile) {
      g.save();
      g.translate(X(p.x, -2), Y(p.y, -2));
      g.rotate(p.dreh);
      g.globalAlpha = clamp(p.leben * 2, 0, 1);
      if (p.art === 0) {
        // Eine Feder.
        g.strokeStyle = "#d6d0c0";
        g.lineWidth = Math.max(1, 0.4 * m);
        g.beginPath();
        for (let k = 0; k <= 12; k += 1) g.lineTo((k - 6) * 0.35 * m, Math.sin(k * 1.6) * 0.9 * m);
        g.stroke();
      } else {
        // Ein Rädchen oder eine Schraube.
        g.fillStyle = p.art === 1 ? "#d9a548" : "#9a9aa4";
        g.beginPath();
        g.arc(0, 0, (p.art === 1 ? 1.3 : 0.8) * m, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // Die Feder als Anzeige: ein Messingstab gleich unter dem Steg, bei der
  // Figur – dort, wo der Blick ist, und über dem Daumen.
  function zeichneFeder() {
    const S = state.S;
    const dpr = view.dpr;
    const breit = Math.min(170, view.cssW * 0.4) * dpr;
    const hoch = 8 * dpr;
    const x0 = Math.round(Math.max(34 * dpr, view.vorn * view.m - 22 * dpr));
    const y0 = Math.round(Math.min(canvas.height - 16 * dpr, view.y0 + (6 + STEG_T * KY) * view.m + 14 * dpr));
    const k = clamp(S.feder / K.FEDER, 0, 1);
    const knapp = k < 0.22;
    const leer = state.zeit - state.leerBild < 0.6;
    g.fillStyle = "rgba(12, 7, 4, 0.7)";
    g.beginPath();
    g.roundRect?.(x0 - 3 * dpr, y0 - 3 * dpr, breit + 6 * dpr, hoch + 6 * dpr, 6 * dpr);
    if (!g.roundRect) g.rect(x0 - 3 * dpr, y0 - 3 * dpr, breit + 6 * dpr, hoch + 6 * dpr);
    g.fill();
    const blink = leer && Math.floor(state.zeit * 10) % 2;
    g.fillStyle = blink ? "#ff5a3a" : knapp ? "#ff9a4a" : state.spultBild > 0.3 ? "#9fe6ff" : "#e0b45c";
    g.fillRect(x0, y0, Math.round(breit * k), hoch);
    // Striche: eine Viertelsekunde je Abschnitt.
    g.fillStyle = "rgba(0, 0, 0, 0.35)";
    for (let i = 1; i < K.FEDER * 4; i += 1) g.fillRect(Math.round(x0 + (breit * i) / (K.FEDER * 4)), y0, Math.max(1, dpr), hoch);
    // Der Schlüssel als Zeichen links davor.
    const sx = x0 - 16 * dpr, sy = y0 + hoch / 2;
    g.save();
    g.translate(sx, sy);
    g.fillStyle = "#e0b45c";
    const kq = Math.abs(Math.cos(state.schluessel));
    g.beginPath();
    g.ellipse(-4 * dpr, -3 * dpr, 2.6 * dpr * (0.3 + 0.7 * kq), 3 * dpr, 0, 0, TAU);
    g.ellipse(-4 * dpr, 3 * dpr, 2.6 * dpr * (0.3 + 0.7 * kq), 3 * dpr, 0, 0, TAU);
    g.fill();
    g.fillRect(-2 * dpr, -1 * dpr, 9 * dpr, 2 * dpr);
    g.restore();
  }

  // Der Hinweis an Neulinge: ein pulsierender Ring mit «Halten» – oder
  // «Lass los» auf dem Steg.
  function zeichneHinweis() {
    if (!state.hinweis) return;
    const dpr = view.dpr;
    const los = state.hinweis === "los";
    const cx = X(figurX() + 26, 0);
    const cy = Y(42, 0);
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 9);
    const r = (22 + puls * 5) * dpr;
    g.save();
    g.globalAlpha = 0.9;
    g.strokeStyle = los ? "#ff9a6a" : "#9fe6ff";
    g.lineWidth = 3 * dpr;
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.stroke();
    g.fillStyle = "rgba(10, 8, 6, 0.65)";
    g.beginPath();
    g.arc(cx, cy, 20 * dpr, 0, TAU);
    g.fill();
    g.fillStyle = "#fff";
    g.font = `700 ${Math.round((los ? 10 : 11) * dpr)}px system-ui, -apple-system, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(los ? "Lass los" : "Halten", cx, cy);
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.m) return;
    const S = state.S;
    const w = wBild();
    // Fällt ein Gatter nah bei der Figur, bebt der Steg – nicht der Turm.
    const wackel = ruhig() ? 0 : (state.stoss || 0) * 2 * view.dpr;
    wx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    wy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    const zurueck = () => g.setTransform(1, 0, 0, 1, 0, 0);
    zurueck();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(grundBild(), 0, 0);
    zeichneSaeulen();
    zeichneUhr(w);
    zeichneHauptpendel(w);
    zeichneRaeder(w);
    zeichneSanduhren(w);
    zeichneStaub(w);

    const von = state.kam - 60, bis = state.kam + view.w + 70;
    const fx = figurX();
    const sichtbar = [];
    for (let i = Math.max(0, S.ie - 6); i < S.T.hind.length; i += 1) {
      const h = S.T.hind[i];
      if (h.x > bis) break;
      if (h.x < von) continue;
      sichtbar.push(h);
    }
    // Hinten: die Balken der Pendel, dann der Steg.
    for (const h of sichtbar) if (h.art === "pendel") zeichnePendelBalken(h);
    zurueck();
    zeichneSteg();
    for (const h of sichtbar) if (h.art === "pendel") zeichnePendelSchatten(h);
    // Was hinter der Figur liegt: Pendelkugeln hinten, Räder und Gatter, an
    // denen sie schon vorbei ist.
    const hinten = (h) => (h.art === "pendel" ? pendelLage(h, uhrBild(h.i)).zb > 0 : h.x < fx - K.FIG_B);
    const male = (h) => {
      if (h.art === "pendel") zeichnePendelKugel(h);
      else if (h.art === "rad") zeichneRad(h);
      else if (h.art === "gatter") zeichneGatter(h);
      zurueck();
    };
    for (const h of sichtbar) if (h.art !== "steg" && hinten(h)) male(h);
    const orte = zeichneGeister();
    // Die Figur – oder was von ihr nach dem Sturz zu sehen ist.
    const st = state.sturz;
    if (st) {
      if (st.art !== "steg" || st.y > -160) zeichneFigur(st.x, st.y, 0, 0.25, -st.dreh, state.schluessel, null, 1, 9 - 6 * Math.abs(Math.sin(st.dreh)));
    } else {
      const laeuft = state.phase !== "bereit";
      zeichneFigur(S.x, 0, 0, laeuft ? (S.x / 9.5) % 1 : 0, 0, state.schluessel);
    }
    for (const h of sichtbar) if (h.art !== "steg" && !hinten(h)) male(h);
    zeichneTeile();
    zeichneFunken();
    zurueck();
    // Vorn: dunkle Räder, ganz nah, die schnell vorbeiziehen.
    zeichneVorn(w);
    g.setTransform(1, 0, 0, 1, 0, 0);
    zeichneGeisterNamen(orte);
    zeichneFeder();
    zeichneHinweis();
  }

  // Ganz vorn, unter dem Steg: grosse dunkle Räder, unscharf vor dem Bild.
  function zeichneVorn(w) {
    if (ruhig()) return;
    const m = view.m;
    const zug = 1.35, ab = 340;
    const links = state.kam * zug - 120;
    for (let i = Math.floor(links / ab); i <= Math.floor((links + view.w + 240) / ab); i += 1) {
      if (hash01(i * 4.4 + 2) > 0.55) continue;
      const r = 54;
      const sx = (i * ab + hash01(i * 1.9) * 120 - state.kam * zug) * m;
      const sy = view.y0 + (r + 26) * m;
      const bild = radBild(r * m, 26, ["#050302", "#0e0804", "#1d1208"], 6);
      const a = (i % 2 ? 1 : -1) * w * 0.5;
      const c = Math.cos(a), s = Math.sin(a);
      g.setTransform(c, s, -s, c, sx, sy);
      g.drawImage(bild, -bild.width / 2, -bild.height / 2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Strecke: Der Zufall hält die
  // Saat, startRun baut damit dieselbe Strecke. Wo die Figur ist, folgt aus
  // der Zeit; das Werk aus der aufgezeichneten Zeit des Werks (b) – die Uhr
  // jedes Hindernisses beginnt dort, wo es damals vor der Figur auftauchte
  // (SICHT voraus).
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    spulenAn();
  }

  function zuschauenTakt() {
    const s = zuschauer.stand();
    if (!s) return;
    // Die allererste Probe ist leer (geist.js schreibt sie vor dem ersten
    // Ort): Bis die zweite da ist, steht die Figur am Start.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const tVor = S.t, xVor = S.x, wVor = S.w;
    const n = Math.max(S.n, Math.round(s.t / 1000 / K.TAKT));
    const xNeu = kern.xBei(n);
    const wNeu = (Number(s.b) || 0) / 1000;
    const c = Math.round(s.c) || 0;
    S.n = n;
    S.w = wNeu;
    S.spult = Boolean(c & 1);
    S.an = Boolean(c & 2);
    S.ereignis.length = 0;
    // Wann ein Hindernis auftauchte, liegt zwischen den beiden Bildern.
    kern.voran(S, (h) => (xNeu > xVor ? wVor + (wNeu - wVor) * clamp((h.xa - xVor) / (xNeu - xVor), 0, 1) : wNeu));
    for (const e of S.ereignis) ereignis(e);
    const d = Math.max(0, S.t - tVor);
    S.feder = S.spult ? Math.max(0, S.feder - d) : S.an ? S.feder : Math.min(K.FEDER, S.feder + K.LADEN * d);
    state.uhr = S.t;
    meterSetzen();
    const grund = c >> 2;
    if (grund) {
      S.aus = { art: NR_ART[grund] || "pendel", i: -1 };
      sturz(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) spulenAus();
  }

  // ---------------------------------------------------------------------------
  // Der Finger
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    voraus = 0;
    last = performance.now();
    shell.setPhase("play");
    gegner?.los();
    spulenAn();
    kids()?.vibrate?.(8);
  }

  function druecken(kennung, jetzt = performance.now()) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (kennung === "taste") taste = true; else finger.add(kennung);
      if (!shell.live) {
        // Der Druck, der die Runde beginnt, spult nicht.
        state.gesperrt = true;
        losGehts();
      }
      return;
    }
    vorholen(jetzt);
    if (kennung === "taste") taste = true; else finger.add(kennung);
  }

  function loslassen(kennung, jetzt = performance.now()) {
    vorholen(jetzt);
    if (kennung === "taste") taste = false; else finger.delete(kennung);
    if (!haelt()) state.gesperrt = false;
  }

  function allesLos() {
    finger.clear();
    taste = false;
    state.gesperrt = false;
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    spulenAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueStrecke(() => zufall.zahl()));
    kern.voran(state.S);
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.uhr = 0;
    state.zeit = 0;
    state.rest = 0;
    state.schluessel = 0;
    state.spultBild = 0;
    state.sturz = null;
    state.stoss = 0;
    state.hinweis = null;
    state.hinweisFuer = null;
    state.gezeigt = { pendel: 0, gatter: 0, rad: 0, steg: 0 };
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.funken = [];
    state.teile = [];
    state.gatterH = new Map();
    state.pendelZ = new Map();
    state.stegF = new Map();
    state.tick = null;
    state.leerBild = -9;
    hinweisNr = 0;
    voraus = 0;
    allesLos();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt zd-prompt", "Halten dreht die Zeit zurück. Die Figur läuft weiter.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    kameraTakt();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 250 + ziel * 2);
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
    pendel: "Das Pendel hat dich erwischt",
    gatter: "Das Gatter war zu",
    steg: "Ins Leere getreten",
    rad: "Das Torrad war zu",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    spulenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    allesLos();
    if (schleier) { schleier.style.opacity = "0"; schleierDeckt = "0.00"; }
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.S.t)} Sekunden`;
    shell.showResult({
      label: "Deine Meter",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Zeitdreher",
    area: "geschwindigkeit",
    accent: "#D9A441",
    accentDark: "#9c6f22",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: false },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "clockRewind", fassung: "t2", zufall, einheit: "Meter", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "clockRewind", host, art: "tempo", fassung: "t2", alle: true, zufall, uhr: () => state.uhr * 1000 }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Halten: irgendwo aufs Bild, oder die Leertaste.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    druecken(event.pointerId, event.timeStamp);
  });
  const fingerWeg = (event) => { if (finger.has(event.pointerId)) loslassen(event.pointerId, event.timeStamp); };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  // Wer das Fenster verlässt, lässt los.
  window.addEventListener("blur", () => { if (haelt()) loslassen("taste"); allesLos(); });

  const TASTEN = new Set([" ", "Spacebar", "ArrowUp", "ArrowDown"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken("taste", event.timeStamp);
  });
  document.addEventListener("keyup", (event) => {
    if (TASTEN.has(event.key) && taste) loslassen("taste", event.timeStamp);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); spulenAus(); });

  // Die Strecke als Text: die ersten n Hindernisse – für die Prüfung
  // «derselbe Lauf».
  function kursText(n = 30) {
    const T = state.S.T;
    while (T.hind.length < n) kern.streckeBis(T, (T.hind[T.hind.length - 1]?.x || 0) + 200);
    const z = (v) => Math.round(v * 10) / 10;
    return T.hind.slice(0, n).map((h) => `${h.art[0]}${z(h.x)}${h.preis ? `*${z(h.preis * 100)}` : ""}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappZeitdreher = {
    K, kern, state, view, takt, zeichnen, druecken, loslassen, allesLos, losGehts, kursText, wBild, uhrBild,
    haelt: () => haelt(),
    // Der eingebaute Pilot folgt dem Weg, um den die Strecke gebaut ist (true),
    // oder der Finger zählt (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
