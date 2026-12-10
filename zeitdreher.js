/*
 * zeitdreher.js – Zeitdreher.
 * ---------------------------------------------------------------------------
 * Im Innern einer riesigen Turmuhr. Eine kleine Aufziehfigur aus Messing
 * läuft über den Laufsteg durchs Uhrwerk – von selbst, immer schneller, und
 * anhalten kann sie nicht. Eine Regel: Halten dreht die Zeit zurück. Das
 * ganze Werk läuft dann rückwärts – Pendel, Räder, Gatter, der Sand in der
 * Luft –, nur die Figur läuft weiter.
 *
 * Was zu früh geschah, lässt sich so zurückholen: Das Pendel, das gleich
 * durch den Steg schwingt, weicht zurück; das Gatter, das schon fällt, hebt
 * sich wieder. Was noch nicht geschehen ist, lässt sich nicht herbeispulen:
 * Der Steg, der erst ausfährt, fährt beim Spulen wieder ein.
 *
 * Gespult wird mit der Feder im Rücken der Figur: Sie reicht für zwei
 * Sekunden und zieht sich nur langsam wieder auf, solange niemand hält. Ist
 * sie leer, läuft die Zeit vorwärts, auch wenn der Finger liegt. Wer genau
 * so viel spult wie nötig, kommt weiter.
 *
 * Vier Dinge stehen im Weg, eins nach dem andern eingeführt:
 *
 *   Pendel   schwingt quer durch den Steg. Die meiste Zeit ist der Weg frei.
 *   Gatter   fällt, sobald die Figur auf die Platte davor tritt – und zwar
 *            schneller, als sie dort ist. Spulen hält es oben.
 *   Steg     über eine Lücke: Er fährt aus, sobald die Figur auf seine
 *            Platte tritt. Wer hier spult, zieht ihn unter den Füssen weg.
 *   Torrad   ein Rad quer über dem Steg mit einem einzigen Tor. Die meiste
 *            Zeit ist der Weg zu.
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
 * jedes Hindernis nach seiner eigenen Uhr: Sie beginnt, wenn es vor der
 * Figur auftaucht (Pendel, Torrad: SICHT voraus) oder wenn sie auf seine
 * Platte tritt (Gatter, Steg), und läuft von da an mit der Zeit des Werks –
 * vorwärts und rückwärts.
 *
 * Wo die Figur ist, hängt allein an der Spielzeit: Sie läuft immer gleich.
 * Gerechnet wird in festen Schritten (TAKT); wer zur selben Zeit hält und
 * loslässt, sieht denselben Lauf. Die Gegner (geist.js) laufen als Figuren
 * aus Licht mit – wen es erwischt, der bleibt zurück –, und die besten Läufe
 * lassen sich anschauen (?zuschauen=): Aufgezeichnet wird die Zeit des Werks
 * (a, in ms), die Feder (b) und in c, ob gespult wird (1) und woran der Lauf
 * endete (ab 2: Pendel, Gatter, Steg, Torrad).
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
      // So weit voraus beginnt die Uhr eines Pendels oder Torrads.
      SICHT: 240,
      // Was von der Figur zählt: der Leib, nicht Hutkrempe und Schlüssel.
      FIG_B: 3.2, FIG_H: 15,
      // Das Pendel: halbe Dicke – und wie nah der Mitte seines Schwungs es
      // im Steg steht (1 ist der Umkehrpunkt).
      PD_HALB: 4.5, PD_ZN: 0.34,
      // Das Torrad: halbe Dicke.
      RD_HALB: 3,
      // Das Gatter: halbe Dicke und wie hoch es offen hängt.
      GT_HALB: 3, GT_H: 46,
      // Der Steg: so viel schneller als die Figur fährt er aus, und so weit
      // darf ihr Fuss über seine Spitze hinaus.
      SG_TEMPO: 1.5, SG_ZEHE: 2, SG_DAUER: 0.46,
      // Die Härte wächst mit der Zeit: bis SANFT gar nicht, bei HART ist sie
      // voll da.
      SANFT: 12, HART: 84,
      ABSTAND: [3.2, 1.36],
      PD_TAKT: [3.4, 2.3], RD_TAKT: [3.3, 2.4], RD_AUF: [0.17, 0.105],
      GT_PREIS: [0.2, 0.38], RESERVE: [1.0, 0.3],
      // Ab wann (Sekunden) was dazukommt.
      STEG_AB: 24, RAD_AB: 34, PAAR_AB: 44, GS_AB: 51, SP_AB: 58,
      // So viel länger als nötig spult der Weg, um den die Strecke gebaut ist.
      EPS: 0.06,
      // So lange vor einem Hindernis ist er mit dem Spulen fertig, und so
      // lange nach einer Platte fängt er an.
      VORLAUF: 0.5, REAKTION: 0.2,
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
    // Das Werk: jedes Hindernis nach seiner eigenen Uhr u.
    // -----------------------------------------------------------------------
    // Das Pendel: wo es in seinem Schwung steht (0 im Steg, ±1 am Umkehrpunkt).
    const pendelZ = (h, u) => Math.sin((TAU * (u - h.c)) / h.P);
    // Das Torrad: wo sein Tor steht, in Umdrehungen von unten weg (−0,5 … 0,5).
    function radLage(h, u) {
      const p = (u - h.o) / h.P;
      return p - Math.round(p);
    }
    const radOffen = (h, u) => Math.abs(radLage(h, u)) < h.auf;
    // Das Gatter: wie hoch seine Unterkante hängt.
    function gatterHoehe(h, u) {
      if (u <= 0) return K.GT_H;
      const k = u / h.zu;
      return k >= 1 ? 0 : K.GT_H * (1 - k * k);
    }
    // Der Steg: wo seine Spitze ist.
    const stegSpitze = (h, u) => h.x0 + (h.x1 - h.x0) * clamp(u / h.e, 0, 1);

    // Wie lange vor und nach der Mitte eines Pendels der Weg zu ist, wenn die
    // Figur mit Tempo v hindurchläuft – und wie lange das Tor eines Rads um
    // seine Mitte herum reicht.
    const pendelZu = (P, v) => (P / TAU) * Math.asin(K.PD_ZN) + (K.PD_HALB + K.FIG_B) / v;
    const radAuf = (P, auf, v) => auf * P - (K.RD_HALB + K.FIG_B) / v;

    // -----------------------------------------------------------------------
    // Die Strecke
    // -----------------------------------------------------------------------
    // Erst der Weg, dann das Werk: T.halte sagt, wann der Weg spult; jedes
    // Hindernis wird so gestellt, dass er hindurchkommt. T.tAn ist, wann er
    // beim letzten war, T.frei, ab wann er wieder spulen darf, T.feder seine
    // Feder zur Zeit T.federT.
    const neueStrecke = (zahl) => ({ zahl, hind: [], halte: [], nr: 0, tAn: 0, frei: 0, feder: K.FEDER, federT: 0, da: {}, zuletzt: "" });
    const haerte = (t) => clamp((t - K.SANFT) / (K.HART - K.SANFT), 0, 1);
    const stufe = (paar, t) => lerp(paar[0], paar[1], haerte(t));
    const abstand = (t) => lerp(K.ABSTAND[0], K.ABSTAND[1], Math.pow(haerte(t), 0.6));

    function federBei(T, t) {
      return Math.min(K.FEDER, T.feder + K.LADEN * Math.max(0, t - T.federT));
    }
    function spule(T, a, b) {
      T.feder = federBei(T, a) - (b - a);
      T.federT = b;
      T.halte.push([a, b]);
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
      return h;
    }

    /*
     * Ein Pendel oder Torrad, an dem der Weg zur Zeit tAn ist.
     *   preis   so lange muss mindestens gespult werden (0: gar nicht)
     *   q       ohne Preis: wie viel Luft nach hinten bleibt (Sekunden des
     *           Werks) – wer mehr als q / 2 spult, holt das Vergangene zurück
     *   bis     der Weg spult spätestens bis hier (sonst VORLAUF vor tAn)
     */
    function periodisch(T, art, tAn, o = {}) {
      const x = xZurZeit(tAn);
      const v = tempo(x);
      const halb = art === "pendel" ? K.PD_HALB : K.RD_HALB;
      const tp = (halb + K.FIG_B) / v;
      const tAnker = zeitBei(x - K.SICHT);
      const P = (o.P ?? stufe(art === "pendel" ? K.PD_TAKT : K.RD_TAKT, tAn)) * (0.94 + 0.12 * T.zahl());
      const auf = o.auf ?? stufe(K.RD_AUF, tAn);
      const zu = pendelZu(P, v);
      const offen = radAuf(P, auf, v);
      let preis = o.preis || 0;
      if (art === "pendel") preis = Math.min(preis, zu - 0.05);
      let a = 0, b = 0;
      if (preis > 0) {
        const dauer = preis + K.EPS;
        const von = Math.max(T.frei + 0.15, tAnker + 0.05);
        b = Math.min(o.bis ?? tAn - tp - 0.2, Math.max(von + dauer, tAn - K.VORLAUF));
        a = b - dauer;
        if (a < von - 1e-9 || !reicht(T, a, dauer)) preis = 0;
      }
      // Die Uhr des Hindernisses, wenn der Weg ohne eigenes Spulen ankommt.
      const u0 = (tAn - tAnker) - schub(T, tAnker, preis > 0 ? a : tAn);
      const h = { art, x, xl: x - halb, xr: x + halb, xa: x - K.SICHT, P, preis };
      if (art === "pendel") {
        const frei = P / 2 - 2 * zu;
        if (preis > 0) h.c = u0 - SCHUB * preis + zu;
        else {
          const q = clamp(o.q ?? 0.16 + T.zahl() * (frei - 0.32), 0.1, frei - 0.14);
          h.c = u0 - zu - q;
        }
      } else {
        h.auf = auf;
        if (preis > 0) h.o = u0 - SCHUB * preis - offen;
        else {
          // q von der hinteren Kante des Tors weg.
          const q = clamp(o.q ?? 0.14 + T.zahl() * (2 * offen - 0.28), 0.1, 2 * offen - 0.14);
          h.o = u0 - q + offen;
        }
      }
      if (preis > 0) spule(T, a, b);
      h.preis = preis;
      T.frei = Math.max(T.frei, tAn + tp);
      T.tAn = tAn;
      return dazu(T, h);
    }

    /*
     * Ein Gatter: Die Platte liegt tau vor ihm. Ohne Spulen ist es zu, bevor
     * die Figur dort ist; der Weg spult gleich nach der Platte.
     */
    function gatter(T, tAn, preis, luft = null) {
      const dauer = preis + K.EPS;
      const tau = K.REAKTION + dauer + (luft ?? Math.max(0.25, preis));
      let tPlatte = tAn - tau;
      if (tPlatte < T.frei + 0.1) { tPlatte = T.frei + 0.1; tAn = tPlatte + tau; }
      const x = xZurZeit(tAn);
      const tp = (K.GT_HALB + K.FIG_B) / tempo(x);
      // Mit genau dem Preis ist die Figur eben durch, wenn es ihr auf den Hut käme.
      const durch = tau + tp - SCHUB * preis;
      const h = { art: "gatter", x, xl: x - K.GT_HALB, xr: x + K.GT_HALB, xa: xZurZeit(tPlatte), preis, zu: durch / Math.sqrt(1 - K.FIG_H / K.GT_H) };
      spule(T, tPlatte + K.REAKTION, tPlatte + K.REAKTION + dauer);
      T.frei = tAn + tp;
      T.tAn = tAn;
      return dazu(T, h);
    }

    /*
     * Ein Steg über eine Lücke: Die Platte liegt tau vor der Kante. Er fährt
     * schneller aus, als die Figur läuft – wer nicht spult, kommt hinüber.
     */
    function steg(T, tEin, tau) {
      let tPlatte = tEin - tau;
      if (tPlatte < T.frei + 0.1) { tPlatte = T.frei + 0.1; tEin = tPlatte + tau; }
      const x0 = xZurZeit(tEin);
      const x1 = xZurZeit(tEin + K.SG_DAUER);
      const h = { art: "steg", x: x0, x0, x1, xl: x0 + K.FIG_B, xr: x1 - K.FIG_B, xa: xZurZeit(tPlatte), preis: 0, e: (x1 - x0) / (K.SG_TEMPO * tempo(x0)), tau };
      T.frei = tEin + K.SG_DAUER + 0.05;
      T.tAn = tEin + K.SG_DAUER;
      return dazu(T, h);
    }

    // Was als Nächstes kommt: erst der feste Anfang, dann gewürfelt – und
    // jedes neue Ding beim ersten Mal allein und gutmütig.
    function einheit(T) {
      const z = T.zahl;
      const nr = T.nr;
      T.nr += 1;
      const t = T.tAn + abstand(T.tAn);
      const k = haerte(t);
      if (nr === 0) return periodisch(T, "pendel", 3.7, { preis: 0.24, P: 3.5 });
      if (nr === 1) return periodisch(T, "pendel", t, { preis: 0.18, P: 3.4 });
      if (nr === 2) return periodisch(T, "pendel", t, { q: 0.8, P: 3.4 });
      if (nr === 3) return gatter(T, t, 0.2, 0.42);
      const erst = (art, ab) => t >= ab && !T.da[art] && (T.da[art] = true);
      if (erst("steg", K.STEG_AB)) return steg(T, t, 0.85);
      if (erst("rad", K.RAD_AB)) return periodisch(T, "rad", t + 0.4, { preis: 0.22, P: 3.4, auf: 0.19 });
      const wahl = [["pendel", 3], ["gatter", 2 + k]];
      if (T.da.steg && T.zuletzt !== "steg") wahl.push(["steg", 1]);
      if (T.da.rad) wahl.push(["rad", 2.4 + k]);
      if (t >= K.PAAR_AB) wahl.push(["paar", 1.4 + 1.6 * k]);
      if (t >= K.GS_AB && T.zuletzt !== "gs") wahl.push(["gs", 1.2 + k]);
      if (t >= K.SP_AB && T.zuletzt !== "sp") wahl.push(["sp", 1.1 + k]);
      let r = z() * wahl.reduce((s, w) => s + w[1], 0);
      let art = wahl[wahl.length - 1][0];
      for (const w of wahl) { r -= w[1]; if (r < 0) { art = w[0]; break; } }
      T.zuletzt = art;
      const gtPreis = () => stufe(K.GT_PREIS, t) + (z() - 0.5) * 0.1;
      if (art === "pendel") return periodisch(T, "pendel", t, z() < 0.62 ? { preis: 0.1 + z() * 0.24 } : {});
      if (art === "rad") return periodisch(T, "rad", t, z() < 0.78 ? { preis: 0.12 + z() * 0.3 } : {});
      if (art === "gatter") {
        const preis = gtPreis();
        // Reicht die Feder des Wegs nicht, kommt ein Pendel ohne Preis.
        if (!reicht(T, t - 0.6, preis + K.EPS)) return periodisch(T, "pendel", t, {});
        return gatter(T, t, preis);
      }
      if (art === "steg") return steg(T, t, lerp(0.8, 0.45, k));
      if (art === "paar") {
        // Zwei dicht hintereinander: Einmal spulen muss für beide stimmen.
        const erstes = z() < 0.5 ? "pendel" : "rad";
        const zweites = z() < 0.5 ? "pendel" : "rad";
        const a = periodisch(T, erstes, t, { preis: 0.12 + z() * 0.22 });
        const d = lerp(0.8, 0.56, k) + z() * 0.12;
        const eng = lerp(0.36, 0.2, k);
        // Das zweite steht so, dass der Weg eben hindurchkommt: Wer viel
        // mehr spult als nötig, holt dort das Vergangene zurück.
        return periodisch(T, zweites, a.x === undefined ? t + d : T.tAn + d, zweites === "pendel" ? { q: eng } : { q: 2 * K.EPS + 0.06, auf: Math.max(stufe(K.RD_AUF, t), 0.13) });
      }
      if (art === "gs") {
        // Gatter und Steg ineinander: erst die Platte des Gatters, dann die
        // des Stegs, dann das Gatter, dann die Lücke. Gespult wird gleich –
        // wer zögert, spult dem Steg die Zeit weg.
        const preis = Math.min(gtPreis(), 0.34);
        if (!reicht(T, t - 0.6, preis + K.EPS)) return steg(T, t, lerp(0.8, 0.45, k));
        const g = gatter(T, t, preis, lerp(0.5, 0.42, k));
        const tG = T.tAn;
        T.frei = tG - lerp(0.32, 0.26, k) - 0.1;
        return steg(T, tG + lerp(0.3, 0.2, k), lerp(0.62, 0.46, k)) && g;
      }
      // sp: ein Steg, und gleich dahinter ein Pendel oder Torrad, das seinen
      // Preis hat – gespult wird vor der Platte.
      const tau = lerp(0.7, 0.45, k);
      const hinten = z() < 0.5 ? "pendel" : "rad";
      const tEin = Math.max(t, T.frei + 0.15 + 0.4 + tau);
      const tH = tEin + K.SG_DAUER + lerp(0.6, 0.42, k);
      const frei = T.frei;
      const h = periodisch(T, hinten, tH, { preis: 0.12 + z() * 0.2, bis: tEin - tau - 0.12 });
      T.frei = frei;
      steg(T, tEin, tau);
      T.frei = Math.max(T.frei, tH + 0.12);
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
        if (S.anker[i] === undefined && h.xa <= S.x) {
          S.anker[i] = ankerWert ? ankerWert(h) : S.w;
          if (h.art === "gatter" || h.art === "steg") S.ereignis.push({ art: "platte", i, was: h.art });
        }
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
        else zu = S.x > h.xl - K.FIG_B && S.x < h.xr + K.FIG_B && S.x > stegSpitze(h, S.anker[i] === undefined ? -1 : u) + K.SG_ZEHE;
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

    // Spult der Weg, um den die Strecke gebaut ist, im Schritt nach S.n?
    function wegHaelt(S) {
      const T = S.T;
      const t = (S.n + 0.5) * K.TAKT;
      while (S.ih < T.halte.length && T.halte[S.ih][1] <= t) S.ih += 1;
      const h = T.halte[S.ih];
      return Boolean(h && t >= h[0]);
    }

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
      pendelZ, radLage, radOffen, gatterHoehe, stegSpitze, pendelZu, radAuf,
      neueStrecke, streckeBis, federBei, schub, neuerLauf, uhrVon, voran, treffer, schritt, wegHaelt, kopie, kaeme,
    };
  }
  // --- Kern: Ende ---
})();
