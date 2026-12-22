/*
 * musketier.js – Musketier.
 * ---------------------------------------------------------------------------
 * Ein Fechter allein gegen die ganze Garde, gemalt wie ein Plakat: farbiges
 * Papier, eine riesige Sonne, schwarze Tusche. Auf zwei geschwungenen
 * Treppen kommen die Gegner von links und rechts auf ihn zu, und jeder
 * Treffer spritzt Farbe aufs Blatt – der Kampf malt das Bild.
 *
 * Zwei Eingaben: Links tippen (linke Bildhälfte, A, Pfeil links) sticht nach
 * links, rechts nach rechts. Ein Stich trifft nur, wer in Reichweite steht
 * (K.R; am Boden gezeichnet, der Gegner leuchtet auf). Wer ins Leere sticht,
 * stolpert und steht kurz offen – beim zweiten Mal kurz danach länger
 * (K.STOLPER). Wer einen zu lange in Reichweite lässt (frist), wird
 * getroffen: Ende. Ein Stich darf dem Gegner einen Hauch vorauseilen
 * (K.PUFFER).
 *
 * Punkte: jeder Stich, der trifft, einer; wer einen Gegner ganz an der
 * goldenen Spitze der Reichweite erwischt (K.TIP), bekommt zwei. Jeder
 * Streich im Duell einer, der letzte K.MEISTER dazu.
 *
 * Die Gegner, jeder an seiner Silhouette und seiner Farbe zu erkennen und
 * zuerst allein (NEU im Kern):
 *
 *   Gardist         blau    ein Stich
 *   Hauptmann       gold    gross, mit Federbusch: zwei Stiche
 *   Mantelträger    violett springt nach dem ersten Stich über den Musketier
 *                           auf die andere Seite
 *   Messerwerfer    grün    bleibt stehen und wirft: Das Messer im richtigen
 *                           Moment zurückschlagen, dann trifft es ihn selbst
 *   Schildträger    türkis  erst offen, wenn er ausholt
 *   Läufer          pink    doppelt so schnell wie die andern
 *
 * Nach den Gegnern eines Bogens (K.JE_BOGEN) kommt ein Duell mit einem
 * Meister: Klingen fallen links und rechts herab, in steigendem Takt, und
 * jede wird auf ihrer Seite pariert. Dann ein neues Blatt: Schlosshof,
 * Ballsaal, Dächer im Gewitter, Wehrgang, Nebelsee, das rote Blatt – und
 * wieder von vorn, immer schneller (beat).
 *
 * Der Fahrplan (wer wann von wo) kommt aus der Saat (zufall.js) und hängt nur
 * an der Spielzeit: Im Turnier haben alle denselben. Nie wird mehr als einer
 * zugleich fällig, und zwischen zweien bleibt immer Zeit für einen Stich.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS). Aufgezeichnet werden nur
 * die Tipps (geist.js: a wie viele, b im wievielten Schritt der letzte + 1,
 * c 1 links, 2 rechts, dazu 10, sobald er getroffen ist); beim Zuschauen
 * entsteht der Lauf aus der Saat und denselben Tipps Schritt für Schritt neu.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "musketier") return;

  const host = document.querySelector("#mus-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Fahrplan der Gegner. Kleckse, Funken und Federn
  // nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("musketeer") || {
    fest: false, neu() {}, zahl: Math.random,
  };


  // --- Kern: Anfang ---
  // Der Kern: der Fahrplan der Gegner, das Duell, der Musketier und der
  // Pilot – ohne Bild und ohne Ton. Alles hängt an Saat und Spielzeit.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); aufgezeichnet wird alle EIN Schritte
      // (33 ms – so oft liegt eine Probe, geist.js).
      TAKT_MS: 11, EIN: 3,
      // Die Reichweite der Klinge (m ab seinem Stand), davon die goldene
      // Spitze (TIP), und so nahe kommt einer höchstens heran.
      R: 2, TIP: 0.32, NAH: 1.05,
      // So weit sieht man sie kommen (m entlang des Wegs).
      SICHT: 9,
      // Zwischen zwei Stichen liegen SPERRE ms; ein Stich darf dem Gegner
      // PUFFER ms vorauseilen (im Duell PUFFER_D).
      SPERRE: 99, PUFFER: 80, PUFFER_D: 150,
      // Wer ins Leere sticht, steht so lange offen (ms) – beim zweiten,
      // dritten, vierten Mal innert KETTE ms immer länger.
      STOLPER: [360, 620, 950, 1300], KETTE: 3200,
      // Der Takt: B0 Sekunden zwischen zwei Gegnern am Anfang, gegen B1 hin,
      // mit der Zeitkonstante B_TAU (s).
      B0: 1.02, B1: 0.25, B_TAU: 56,
      // So viele Meter liegen zwischen zwei Gegnern im Takt.
      ABSTAND: 1.28,
      // So viele Sekunden liegen mindestens zwischen zwei Fälligkeiten.
      LUECKE: 0.165,
      // Der erste Gegner ist nach ERSTER Sekunden in Reichweite.
      ERSTER: 2.7,
      // Gegner je Bogen, und wie viele Streiche die Duelle haben.
      JE_BOGEN: [22, 24, 26, 28, 28, 30], STREICHE: [6, 8, 10, 11, 12, 13, 14],
      // Was der letzte Stich im Duell mehr zählt.
      MEISTER: 5,
      // Pausen (s): bis der Meister bereit ist, und nach dem Duell.
      AUFTRITT: 2.1, ATEM: 1.5, NEU: 1.9,
      ...Z,
    };
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const TICK = K.TAKT_MS / 1000;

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

    // Der Takt zur Spielzeit t (s), das Tempo der Gegner, wie lange einer in
    // Reichweite steht, bis er trifft (s).
    const beat = (t) => K.B1 + (K.B0 - K.B1) * Math.exp(-Math.max(0, t) / K.B_TAU);
    const tempo = (b) => K.ABSTAND / b;
    const frist = (b) => (K.R - K.NAH) / tempo(b) + 0.17 + 0.31 * b;

    // Die Arten – g Gardist, h Hauptmann, m Mantelträger, w Messerwerfer,
    // s Schildträger, l Läufer – und auf welchem Bogen (nr) an welcher Stelle
    // (i) jede zum ersten Mal kommt; auch das zweite Mal ist fest.
    const NEU = [
      { 6: "h", 10: "h", 14: "m", 18: "m" },
      { 3: "w", 7: "w", 12: "s", 17: "s" },
      { 3: "l", 7: "l" },
    ];
    const MISCHUNG = [
      { h: 2, m: 1 },
      { h: 3, m: 3, w: 2, s: 0 },
      { h: 3, m: 3, w: 3, s: 3, l: 2 },
      { h: 3, m: 3, w: 3, s: 3, l: 4 },
    ];
    const ANTEIL = [0.12, 0.26, 0.4, 0.5, 0.56, 0.6];
    // Die Figuren der Seiten: 0 dieselbe Seite wie der Anfang, 1 die andere.
    const FIGUREN = ["0101", "0011", "0001", "0110", "0010", "0100", "01011", "00110", "010010"];

    function neueWelt(saat) {
      return { saat: saat >>> 0, liste: [], bogen: [], bis: 0 };
    }

    // Ein Bogen: seine Gegner, sein Duell und wann der nächste beginnt.
    function bogenBauen(W) {
      const nr = W.bogen.length;
      const zz = wuerfel(W.saat ^ Math.imul(nr + 1, 0x9e3779b1));
      const t0 = W.bis;
      const anzahl = K.JE_BOGEN[Math.min(nr, K.JE_BOGEN.length - 1)];
      const B = { nr, t0, ab: W.liste.length, anzahl, duell: null, t1: 0 };
      let t = t0 + (nr === 0 ? K.ERSTER : K.NEU);
      let figur = "", fi = 0, erste = zz() < 0.5 ? -1 : 1;
      let vorige = null;      // der Gegner davor
      const frei = { "-1": 0, "1": 0 };   // ab wann eine Seite wieder frei ist
      const neu = NEU[nr] || {};
      const mischung = MISCHUNG[Math.min(nr, MISCHUNG.length - 1)];
      const anteil = ANTEIL[Math.min(nr, ANTEIL.length - 1)];
      let letztBesonders = -9;
      for (let i = 0; i < anzahl; i += 1) {
        // Wer kommt?
        let art = "g";
        const z = zz(), z2 = zz(), z3 = zz(), z4 = zz();
        if (neu[i]) art = neu[i];
        else if (i > 0 && i < anzahl - 1 && !neu[i + 1] && !neu[i - 1] && i > (nr < 3 ? 18 - nr * 5 : 0) && z < anteil && (nr >= 3 || i - letztBesonders > 1)) {
          let s = 0;
          for (const k in mischung) s += mischung[k];
          let y = z2 * s;
          for (const k in mischung) { y -= mischung[k]; if (y < 0) { art = k; break; } }
        }
        if (art !== "g") letztBesonders = i;
        const erstesMal = Boolean(neu[i]) && Object.values(neu).indexOf(neu[i]) === Object.keys(neu).indexOf(String(i));
        // Von welcher Seite?
        if (fi >= figur.length) {
          figur = FIGUREN[Math.floor(z3 * (nr === 0 && i < 8 ? 4 : FIGUREN.length))];
          fi = 0;
          erste = vorige && z4 < 0.7 ? -vorige.seite : z4 < 0.85 ? -1 : 1;
        }
        const seite = figur[fi] === "0" ? erste : -erste;
        fi += 1;
        // Wann?
        const b = beat(t);
        if (vorige) {
          // Der Abstand zum vorigen: ein Takt – bei Zwillingen ein halber,
          // nach manchen Arten mehr.
          let d = 1;
          const y = zz();
          if (vorige.art === "h") d = nr === 0 ? 1.5 : 1.2;
          else if (vorige.art === "m") d = vorige.neu ? 2.4 : nr < 2 ? 1.75 : 1.45;
          else if (art === "g" && vorige.art === "g" && nr >= 1 && i > 3 && y < 0.12 + nr * 0.05) d = nr < 2 ? 0.62 : 0.52;
          else if (y > 0.9) d = 1.4;
          if (erstesMal) d = Math.max(d, 1.5);
          if (vorige.neu) d = Math.max(d, 1.35);
          t = Math.max(t + Math.max(d * b, vorige.seite === seite ? 0.17 : 0.2), frei[seite]);
        }
        // Nie wird einer fällig, während ein anderer es eben wurde.
        const luecke = (z) => { for (let k = Math.max(B.ab, W.liste.length - 3); k < W.liste.length; k += 1) { const T = W.liste[k].T; if (Math.abs(z - T) < K.LUECKE) return luecke(T + K.LUECKE + 1e-6); } return z; };
        if (art !== "s") t = luecke(t);
        const v = tempo(b);
        const f = {
          id: W.liste.length, nr, i, art, seite, T: t, v, b, w: frist(b), neu: erstesMal,
          T0: t, ab: t - (K.SICHT - K.R) / v,
        };
        if (art === "s") {
          // Der Schild: er steht schon HALT Sekunden da, bevor er ausholt.
          f.halt = erstesMal ? 0.95 : klemm(1.05 * b, 0.42, 0.8);
          f.T = luecke(Math.max(t + (nr < 2 ? f.halt : f.halt * 0.6), frei[seite] + f.halt));
          f.T0 = f.T - f.halt;
          f.ab = f.T0 - (K.SICHT - K.R) / v;
          f.w = 0.2 + 0.52 * b;
          frei[seite] = f.T + 0.35 * b;
          if (nr < 2) t = f.T; else t = Math.max(t, f.T - 0.6 * b);
        } else if (art === "w") {
          // Das Messer: Der Werfer bleibt bei STAND stehen, holt aus, wirft.
          // Er holt so lange aus und wirft so langsam, dass man es kommen sieht.
          f.vk = erstesMal ? 3.2 : Math.min(2.1 * v, 4.7);
          f.stand = 5.1;
          f.wurf = f.T - (f.stand - K.R) / f.vk;
          f.holt = erstesMal ? 0.85 : klemm(0.8 * b, 0.45, 0.65);
          f.ab = f.wurf - f.holt - 0.15 - (K.SICHT - f.stand) / v;
          f.w = (K.R - 0.35) / f.vk;
        } else if (art === "l") {
          // Der Läufer: doppelt so schnell wie die andern.
          f.v = v * (erstesMal ? 1.7 : 1.95);
          f.ab = f.T - (K.SICHT - K.R) / f.v;
          f.w = (K.R - K.NAH) / f.v + 0.15 + 0.26 * b;
        } else if (art === "m") {
          // Der Mantel: So lange springt er, und so lange hat man dann.
          f.sprung = erstesMal ? 0.62 : klemm(0.62 * b, 0.27, 0.5);
          f.w2 = 0.2 + 0.6 * b;
          frei[-seite] = Math.max(frei[-seite], t + f.sprung + 0.5 * b);
        } else if (art === "h") {
          f.w2 = erstesMal ? 1.3 : 0.2 + 0.6 * b;
        }
        f.n = art === "h" || art === "m" ? 2 : 1;
        f.D = f.T + f.w;
        W.liste.push(f);
        vorige = f;
      }
      // Das Duell: Der Letzte ist weg, der Meister tritt auf. Eine Folge aus
      // links und rechts in steigendem Takt; der letzte Streich ist der Stich.
      const letzter = W.liste[W.liste.length - 1];
      const d0 = letzter.D + 0.35;
      const n = K.STREICHE[Math.min(nr, K.STREICHE.length - 1)];
      const b = beat(d0);
      const von = Math.max(0.27, 0.8 * b), zu = Math.max(0.185, 0.54 * b);
      const streiche = [];
      let td = d0 + K.AUFTRITT, seite = zz() < 0.5 ? -1 : 1, gleich = 1;
      for (let i = 0; i < n; i += 1) {
        const abstand = lerp(von, zu, i / (n - 1));
        streiche.push({ i, seite, T: td, w: 0.16 + 0.68 * abstand });
        td += lerp(von, zu, (i + 0.5) / (n - 1)) * (i === n - 2 ? 1.5 : 1);
        const wechsel = zz() < (gleich >= 2 ? 0.85 : gleich === 1 && nr === 0 ? 0.55 : 0.5);
        if (wechsel) { seite = -seite; gleich = 1; } else gleich += 1;
      }
      const ende = streiche[n - 1].T + streiche[n - 1].w;
      B.duell = { nr, t0: d0, streiche, ende };
      B.t1 = ende + K.ATEM;
      W.bis = B.t1;
      W.bogen.push(B);
      return B;
    }

    function weltBis(W, t) {
      while (W.bis <= t) bogenBauen(W);
    }

    function neuerLauf(W) {
      weltBis(W, 1);
      const S = {
        W,
        tick: 0, ms: 0,
        da: [],              // die Gegner, die gerade auf dem Weg oder dran sind
        naechster: 0,
        bogen: 0,            // der Bogen, auf dem gefochten wird
        duell: null,         // { D, i } solange der Meister da ist
        punkte: 0, gegner: 0, spitzen: 0, duelle: 0, streiche: 0, meister: 0,
        fehl: 0, fehlKette: 0, fehlZuletzt: -1e9,
        frei: 0,             // ab dann (ms) sticht er wieder
        offen: 0,            // bis dann (ms) steht er offen (Fehlstich)
        wartet: null,        // ein Stich, der dem Gegner vorauseilt: { f, bei }
        schlange: [],        // Tipps, die noch anstehen: Seite
        tipps: 0, letzterTipp: -1, letzteSeite: 0,
        aus: false, grund: "", vonSeite: 0,
        ereignis: [],
      };
      nachruecken(S, 0);
      return S;
    }

    // Wer bis zur Zeit t in Sicht gekommen ist, rückt auf den Weg.
    function nachruecken(S, t) {
      const W = S.W;
      while (S.naechster < W.liste.length && W.liste[S.naechster].T0 - 12 <= t) {
        S.da.push({ ...W.liste[S.naechster], stufe: 0, weg: false, getroffen: 0, landet: 0, sBei: 0 });
        S.naechster += 1;
      }
    }

    // Wo ein Gegner zur Zeit t (s) ist (m vom Stand des Musketiers).
    function ort(f, t) {
      if (f.stufe === 1 && f.art === "m") {
        const k = klemm((t - f.getroffen) / f.sprung, 0, 1);
        return lerp(f.sBei, -1.42, k);         // über ihn hinweg: am Ende drüben
      }
      if (f.art === "w") {
        if (t < f.wurf) return Math.max(f.stand, f.stand + (f.wurf - f.holt - 0.15 - t) * f.v);
        return f.stand - (t - f.wurf) * f.vk;  // das Messer
      }
      const nah = f.art === "s" ? K.NAH + 0.3 : K.NAH;
      return Math.max(nah, K.R + (f.T0 - t) * f.v);
    }

    // Trifft ein Stich ihn jetzt?
    const inReichweite = (f, t) => t >= f.T - 1e-9 && !f.weg && !(f.stufe === 1 && f.art === "m" && t < f.landet - 1e-9);
    const zuSchild = (f, t) => f.art === "s" && !f.weg && t >= f.T0 && t < f.T;

    // Der vorderste auf einer Seite, den ein Stich zur Zeit t trifft.
    function ziel(S, seite, t) {
      let best = null, d = 99;
      for (const f of S.da) {
        if (f.seite !== seite || !inReichweite(f, t)) continue;
        const s = Math.abs(ort(f, t));
        if (s < d) { d = s; best = f; }
      }
      return best;
    }

    function tippen(S, seite) {
      if (S.aus) return false;
      if (S.ms < S.offen) { S.ereignis.push({ art: "taub", seite }); return false; }
      if (S.schlange.length >= 2) return false;
      S.schlange.push(seite < 0 ? -1 : 1);
      return true;
    }

    function stolpern(S, seite, wie) {
      S.fehlKette = S.ms - S.fehlZuletzt < K.KETTE ? S.fehlKette + 1 : 1;
      S.fehlZuletzt = S.ms;
      S.fehl += 1;
      const dauer = K.STOLPER[Math.min(S.fehlKette, K.STOLPER.length) - 1];
      S.offen = S.ms + dauer;
      S.frei = S.offen;
      S.schlange.length = 0;
      S.ereignis.push({ art: "fehl", seite, wie, dauer });
    }

    function treffen(S, f) {
      const t = S.ms / 1000;
      const s = Math.abs(ort(f, t));
      S.frei = S.ms + K.SPERRE;
      let p = 1;
      if (!f.stufe) {
        // Ganz an der Spitze erwischt? Beim Schild: gleich, wenn er ausholt;
        // beim Messer zählt dieselbe Strecke.
        const spitze = f.art === "s" ? t - f.T <= 0.13 : s >= K.R - (f.art === "w" ? K.TIP * 1.5 : K.TIP) - 1e-6;
        if (spitze) { p = 2; S.spitzen += 1; }
      }
      f.stufe = (f.stufe || 0) + 1;
      f.getroffen = t;
      S.punkte += p;
      const fertig = f.stufe >= f.n;
      if (fertig) {
        f.weg = true;
        S.gegner += 1;
      } else if (f.art === "m") {
        f.sBei = s;
        f.landet = t + f.sprung;
        f.seite = -f.seite;
        f.D = f.landet + f.w2;
      } else {
        f.D = Math.max(f.D, t + f.w2);
      }
      S.ereignis.push({ art: "treffer", f, p, s, fertig, seite: S.letzteSeite });
    }

    // Ein Tipp wird zum Stich.
    function stechen(S, seite) {
      const t = S.ms / 1000;
      S.tipps += 1;
      S.letzterTipp = S.tick;
      S.letzteSeite = seite;
      if (S.duell) {
        const st = S.duell.D.streiche[S.duell.i];
        if (st && st.seite === seite && t >= st.T - K.PUFFER_D / 1000) parieren(S, st);
        else if (st && t < S.duell.D.streiche[0].T - 0.45) S.frei = S.ms + K.SPERRE;   // er grüsst noch
        else stolpern(S, seite, "duell");
        return;
      }
      const f = ziel(S, seite, t);
      if (f) { S.ereignis.push({ art: "stich", seite, f }); treffen(S, f); return; }
      let bald = null;
      for (const x of S.da) {
        if (x.seite !== seite || x.weg) continue;
        const T = x.stufe === 1 && x.art === "m" ? x.landet : x.T;
        if (T > t && T - t <= K.PUFFER / 1000 && (!bald || T < bald.T)) bald = { f: x, T };
      }
      if (bald) {
        S.wartet = { f: bald.f, T: bald.T };
        S.frei = S.ms + K.PUFFER + K.SPERRE;
        S.ereignis.push({ art: "stich", seite, f: bald.f });
        return;
      }
      // Zwischen Bogen und Duell ist niemand da: ein Streich in die Luft,
      // ohne Folgen.
      if (!S.da.some((x) => !x.weg)) { S.frei = S.ms + 200; S.ereignis.push({ art: "luft", seite }); return; }
      const zu = S.da.find((x) => x.seite === seite && zuSchild(x, t));
      stolpern(S, seite, zu ? "schild" : "leer");
      if (zu) S.ereignis[S.ereignis.length - 1].f = zu;
    }

    function parieren(S, st) {
      const D = S.duell.D;
      S.frei = S.ms + K.SPERRE * 0.7;
      S.duell.i += 1;
      S.streiche += 1;
      const letzter = S.duell.i >= D.streiche.length;
      const p = letzter ? 1 + K.MEISTER : 1;
      S.punkte += p;
      if (letzter) { S.duelle += 1; S.meister += K.MEISTER; }
      S.ereignis.push({ art: "parade", st, i: st.i, von: D.streiche.length, letzter, p, seite: st.seite });
      if (letzter) S.duell = null;
    }

    function enden(S, grund, seite) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.vonSeite = seite || 0;
      S.ereignis.push({ art: "sturz", grund, seite: S.vonSeite });
    }

    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      const t = S.ms / 1000;
      const W = S.W;
      weltBis(W, t + 12);
      // Neue kommen in Sicht, Erledigte gehen.
      nachruecken(S, t);
      for (let i = S.da.length - 1; i >= 0; i -= 1) if (S.da[i].weg && t - S.da[i].getroffen > 0.4) S.da.splice(i, 1);
      // Der Bogen und sein Duell.
      const B = W.bogen[S.bogen];
      if (!S.duell && S.duelle === S.bogen && t >= B.duell.t0) {
        S.duell = { D: B.duell, i: 0 };
        S.ereignis.push({ art: "duell", nr: B.nr });
      }
      if (t >= B.t1) {
        S.bogen += 1;
        S.ereignis.push({ art: "bogen", nr: S.bogen });
      }
      // Ein Stich, der vorauseilte, kommt an.
      if (S.wartet && t >= S.wartet.T - 1e-9) {
        const f = S.wartet.f;
        S.wartet = null;
        if (!f.weg) treffen(S, f);
      }
      if (S.schlange.length && S.ms >= S.frei && !S.wartet) stechen(S, S.schlange.shift());
      // Wer zu lange in Reichweite bleibt, trifft.
      for (const f of S.da) {
        if (f.weg || t < f.D) continue;
        if (f.stufe === 1 && f.art === "m" && t < f.landet) continue;
        enden(S, f.art, f.seite);
        return;
      }
      if (S.duell) {
        const st = S.duell.D.streiche[S.duell.i];
        if (st && t >= st.T + st.w) enden(S, "duell", st.seite);
      }
    }

    // Der eingebaute Pilot (Vorführung, Prüfung): sticht, sobald einer in
    // Reichweite kommt. spaet: so viele ms später.
    function pilot(S, spaet = 12) {
      if (S.aus || S.schlange.length || S.ms < S.frei || S.wartet) return 0;
      const t = S.ms / 1000 - spaet / 1000;
      if (S.duell) {
        const st = S.duell.D.streiche[S.duell.i];
        return st && t >= st.T ? st.seite : 0;
      }
      let best = null;
      for (const f of S.da) {
        if (f.weg || !inReichweite(f, t)) continue;
        if (f.stufe && t < f.getroffen + 0.02) continue;
        if (!best || f.D < best.D) best = f;
      }
      return best ? best.seite : 0;
    }

    return {
      K, beat, tempo, frist, wuerfel, neueWelt, weltBis, neuerLauf, ort, ziel, inReichweite, zuSchild,
      tippen, schritt, enden, pilot, klemm, lerp, TICK,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man ihn fallen, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.musketier", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };
  // Welche Gegner dieses Gerät schon wie oft gezeigt hat: Jede Art wird die
  // ersten zwei Male mit einem Satz vorgestellt.
  const GESEHEN = "lernapp.musketier.gesehen";
  function gesehenLesen() {
    try { return JSON.parse(localStorage.getItem(GESEHEN) || "{}") || {}; } catch { return {}; }
  }
  function gesehenMerken(g) {
    try { localStorage.setItem(GESEHEN, JSON.stringify(g)); } catch { /* ohne Speicher eben jedes Mal */ }
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der er getroffen wurde
    dauer: 0,
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom Bild noch nicht gerechnet ist (ms)
    ziel: { a: 0, b: 0, c: 0 },
    autopilot: null,
    // Was man sieht.
    blatt: 0,               // welcher Bogen gerade gemalt dasteht
    serie: 0,               // Treffer ohne Fehlstich – nur für die Tonleiter
    held: { x: 0, zu: 0, dir: 1, art: "garde", t0: -9, vor: 0, hocke: 0, dauer: 0 },
    kam: 0, ruck: 0, ruckX: 0, schwenk: 0, stoss: 0,
    flieger: [], dinge: [], kleckse: [], striche: [], zahlen: [], wellen: [],
    negativ: 0,             // bis dann (Bildzeit) ist das Blatt umgekehrt
    banner: null,
    hinweis: null,
    gesehen: {}, gezeigt: new Set(),
    druck: { l: -9, r: -9 },
    meister: null, taeter: null,
  };

  let shell = null, feld = null, canvas = null, g = null;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, zuschauer = null;
  let klWind = null;

  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  function kulisseAn() { if (!klWind) klWind = klang()?.kulisse?.("musketier.wind", { laut: 0.3 }) || null; }
  function kulisseAus() { klWind?.stop(); klWind = null; }
  // Die Tonleiter der Serie (d-Moll ohne Halbtöne): Mit jedem Treffer ohne
  // Fehlstich eine Stufe höher, oben pendelt sie.
  const LEITER = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 81, 86, 84, 79, 81, 77];
  const leiter = (n) => LEITER[n < 10 ? n : 6 + ((n - 10) % 10)] ?? 74;
  function klinge(n, laut = 1) {
    ton("musketier.stahl", { laut: 0.85 * laut, hoehe: 1 + 0.045 * Math.min(12, n) }, 30);
    // Die Klinge singt nach. Bewusst nicht die gerechnete Saite («hackbrett»):
    // Die rechnet jede neue Tonhöhe erst beim Stich und hielt das Bild an.
    ton("musketier.saite", { laut: 0.38 * laut, note: leiter(n) + 12 }, 30);
  }

  // ---------------------------------------------------------------------------
  // Farben: jedes Blatt ein Papier, eine Scheibe, drei Töne, eine Tusche
  // ---------------------------------------------------------------------------
  // papier/rand: das Blatt und sein dunklerer Rand; scheibe/raster: die Sonne
  // und ihre Punkte; fern, bau, tief: die drei Töne der Bauten von hell nach
  // dunkel; linie: das Licht auf den Kanten; tusche: die Figuren, die Gegner
  // ausser ihrer Farbe; hell: Kragen, Handschuhe, Klingen; rot/rot2: der
  // Umhang des Musketiers; gold: die Spitze der Reichweite; nacht: Figuren
  // hell auf dunkel (die Kleckse sind dann tiefer).
  const BLAETTER = [
    { name: "Der Schlosshof", papier: "#f3e3c3", rand: "#dfc393", scheibe: "#ffab25", raster: "#f2811d", fern: "#e2c08a", bau: "#bb8747", tief: "#6e4524", linie: "#f8e9c8", tusche: "#17110f", hell: "#fff4dc", rot: "#d81e36", rot2: "#8e0f24", gold: "#ffd84a", boden: "#a06f38", wasser: "#e9cf9c", leucht: "#ffe04a", ringe: "#17110f", schatten: "rgba(40,20,8,0.35)" },
    { name: "Der Ballsaal", papier: "#1f8f8e", rand: "#12666c", scheibe: "#ffe6a3", raster: "#f6c35c", fern: "#197b7f", bau: "#115961", tief: "#0a343d", linie: "#7fd8c8", tusche: "#041014", hell: "#fff6de", rot: "#f0273f", rot2: "#9c0f28", gold: "#ffd84a", boden: "#0e4a53", wasser: "#17757a", leucht: "#ffe04a", ringe: "#041014", schatten: "rgba(0,12,16,0.45)" },
    { name: "Die Dächer", papier: "#15132b", rand: "#0a0918", scheibe: "#4a34e8", raster: "#6d5bff", fern: "#221f44", bau: "#322d63", tief: "#0d0b1e", linie: "#8f84ff", tusche: "#f6f1e4", hell: "#1a1636", rot: "#ff2f47", rot2: "#a30f2b", gold: "#ffe14d", boden: "#29254f", wasser: "#1b1838", nacht: true, leucht: "#ffe14d", ringe: "#8f84ff", schatten: "rgba(0,0,0,0.45)" },
    { name: "Der Wehrgang", papier: "#ffc51f", rand: "#f29a12", scheibe: "#fff3d2", raster: "#ffd97a", fern: "#f79a1b", bau: "#cf5a14", tief: "#7a2410", linie: "#ffe49a", tusche: "#1c0b08", hell: "#fff6de", rot: "#d3142f", rot2: "#850a20", gold: "#ffffff", boden: "#b04a10", wasser: "#f7a91c", leucht: "#35f0dc", ringe: "#1c0b08", schatten: "rgba(60,14,4,0.4)" },
    { name: "Der Nebelsee", papier: "#dfe9e4", rand: "#b7cbc8", scheibe: "#ffffff", raster: "#cfdedb", fern: "#b4c9c7", bau: "#6f8f94", tief: "#2f4a52", linie: "#eef6f2", tusche: "#0f1a1e", hell: "#ffffff", rot: "#e3203a", rot2: "#960f26", gold: "#ffc92e", boden: "#5a7b82", wasser: "#c3d5d2", leucht: "#ffc92e", ringe: "#0f1a1e", schatten: "rgba(10,30,36,0.35)" },
    { name: "Das rote Blatt", papier: "#d4202c", rand: "#8f0d1c", scheibe: "#16080b", raster: "#3a0d14", fern: "#b5141f", bau: "#7d0b17", tief: "#2a060b", linie: "#ff7a5c", tusche: "#fff3dc", hell: "#2a060b", rot: "#ffc91f", rot2: "#c07c00", gold: "#ffe14d", boden: "#5e0812", wasser: "#a80f1b", nacht: true, leucht: "#ffe14d", ringe: "#2a060b", schatten: "rgba(20,0,4,0.45)" },
  ];
  const blattVon = (nr) => BLAETTER[nr % BLAETTER.length];
  // Die Farben der Gegner: auf hellen Blättern leuchtend, auf dunklen tiefer.
  const FARBE = { g: "#2f6bff", h: "#ffb400", m: "#8a35f5", w: "#0fae62", s: "#13b9d9", l: "#ff2f92", d: "#ff6a1a" };
  const FARBE_TIEF = { g: "#2347dd", h: "#c07a00", m: "#7424d8", w: "#0b8049", s: "#0c86a3", l: "#c81a6e", d: "#d24c0a" };
  // Das Messer hat auf jedem Blatt dasselbe grelle Grün mit dunklem Rand:
  // So sieht man es auf Papier wie auf Nacht.
  const GRELL = "#3dff94", GRELL_RAND = "#07140d";
  const farbeVon = (art, pal) => (pal.nacht ? FARBE_TIEF : FARBE)[art] || FARBE.g;

  // ---------------------------------------------------------------------------
  // Die Fläche und der Weg der Gegner
  // ---------------------------------------------------------------------------
  // m: Bildpunkte je Meter; cx, boden: wo der Musketier steht; hT: wie hoch
  // das Tor liegt, aus dem sie kommen; xE: wie weit aussen die Treppen
  // ausholen (alles in Metern); rand: so viel malen die Blätter über den Rand
  // hinaus, damit die Kamera mitgehen kann.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, m: 50, cx: 0, boden: 0, hoch: true, hT: 6, xE: 3, xT: 0.42, rand: 0, sicher: 0, unten: 3, sy: 3, sr: 2.6, halb: 3.6 };
  const XF = 2.12;                // bis hierhin ist der Boden flach
  const WEG_N = 180;
  const weg = { x: new Float32Array(WEG_N + 1), y: new Float32Array(WEG_N + 1), c: new Float32Array(WEG_N + 1) };
  const WEG_BIS = K.SICHT + 0.5;

  function buildPlatz() {
    const platz = shell.el("div", "mus-platz");
    feld = shell.el("div", "mus-feld");
    canvas = document.createElement("canvas");
    canvas.className = "mus-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d", { alpha: false });
    platz.append(feld);
    return platz;
  }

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
    const sicher = Math.min(40, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher, W: Math.round(cssW * dpr), H: Math.round(cssH * dpr) });
    view.hoch = cssH - frei > cssW * 1.15;
    let m, boden;
    if (view.hoch) {
      m = Math.min(cssW / 7.1, (cssH - frei) / 12.6);
      boden = frei + (cssH - frei) * 0.725;
      view.hT = clamp(((boden - frei) / m) * 0.66, 4.6, 8);
      view.xE = Math.min(cssW / 2 / m - 0.52, view.hT * 0.62);
    } else {
      m = Math.min((cssH - frei) / 7.3, cssW / 9.6);
      boden = cssH - Math.max(sicher, cssH * 0.19);
      view.hT = ((boden - frei) / m) * 0.6;
      view.xE = Math.min(cssW / 2 / m - 0.9, view.hT * 1.62);
    }
    view.m = m * dpr;
    view.cx = view.W / 2;
    view.boden = Math.round(boden * dpr);
    view.unten = (cssH - boden) / m;
    view.halb = cssW / 2 / m;
    view.rand = Math.round(0.34 * view.m);
    view.sr = view.hoch ? Math.min(view.xE * 0.93, view.hT * 0.46) : view.hT * 0.8;
    view.sy = view.hoch ? view.hT * 0.5 : view.hT * 0.66;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    wegBauen();
    blaetterLeeren();
  }

  // Der Weg: flach vor ihm, dann schwingt er nach aussen und hinauf und
  // hinten wieder zur Mitte, bis zum Tor. Nach hinten werden sie kleiner.
  function wegBauen() {
    const { hT, xE, xT } = view;
    const hE = hT * 0.42;
    const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; };
    const px = [], py = [], pc = [], len = [0];
    const M = 200;
    for (let i = 0; i <= M; i += 1) {
      const u = (i / M) * 2;
      const x = u <= 1 ? bez(XF, lerp(XF, xE, 0.62), xE, xE, u) : bez(xE, xE, lerp(xE, xT, 0.42), xT, u - 1);
      const y = u <= 1 ? bez(0, 0, hE * 0.42, hE, u) : bez(hE, hE * 1.62, hT, hT, u - 1);
      px.push(x); py.push(y);
      pc.push(1 - 0.5 * Math.pow(clamp(y / hT, 0, 1), 0.85));
      if (i) len.push(len[i - 1] + Math.hypot(x - px[i - 1], y - py[i - 1]) / (pc[i] * 0.5 + pc[i - 1] * 0.5));
    }
    let j = 0;
    for (let i = 0; i <= WEG_N; i += 1) {
      const ziel = (i / WEG_N) * len[M];
      while (j < M - 1 && len[j + 1] < ziel) j += 1;
      const k = clamp((ziel - len[j]) / Math.max(1e-6, len[j + 1] - len[j]), 0, 1);
      weg.x[i] = lerp(px[j], px[j + 1], k);
      weg.y[i] = lerp(py[j], py[j + 1], k);
      weg.c[i] = lerp(pc[j], pc[j + 1], k);
    }
    // Wo die Treppe am weitesten aussen ist (m entlang des Wegs).
    let aussen = 0;
    for (let i = 1; i <= WEG_N; i += 1) if (weg.x[i] > weg.x[aussen]) aussen = i;
    weg.kehre = XF + (aussen / WEG_N) * (WEG_BIS - XF);
  }
  // Wo einer steht, der s Meter weit weg ist (Betrag): x, y in Metern, c wie
  // gross.
  const wo = { x: 0, y: 0, c: 1 };
  function platz(s) {
    if (s <= XF) { wo.x = s; wo.y = 0; wo.c = 1; return wo; }
    const u = clamp((s - XF) / (WEG_BIS - XF), 0, 1) * WEG_N;
    const i = Math.min(WEG_N - 1, Math.floor(u)), k = u - i;
    wo.x = lerp(weg.x[i], weg.x[i + 1], k);
    wo.y = lerp(weg.y[i], weg.y[i + 1], k);
    wo.c = lerp(weg.c[i], weg.c[i + 1], k);
    return wo;
  }

  // ---------------------------------------------------------------------------
  // Pinsel, Raster, Papier – womit die Blätter gemalt werden
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function wuerfelBild(saat) { return kern.wuerfel(saat * 7919 + 17); }
  function eck(q, p, farbe) {
    q.beginPath();
    q.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]);
    q.closePath();
    if (farbe) { q.fillStyle = farbe; q.fill(); }
  }
  // Ein Pinselstrich durch die Punkte p (x, y, …): viele Borsten nebeneinander,
  // die verschieden früh trocken laufen.
  function pinsel(q, p, breite, farbe, r, borsten = 16, trocken = 0.35) {
    q.save();
    q.strokeStyle = farbe;
    q.lineCap = "round";
    const n = p.length / 2;
    for (let b = 0; b < borsten; b += 1) {
      const o = ((b + 0.5) / borsten - 0.5) * breite;
      const von = r() * r() * trocken * 0.6, bis = 1 - r() * r() * trocken;
      q.globalAlpha = 0.55 + r() * 0.45;
      q.lineWidth = (breite / borsten) * (1.1 + r() * 1.1);
      q.beginPath();
      let an = false;
      const M = 26;
      const wob = r() * 9, dw = (r() - 0.5) * breite * 0.08;
      for (let i = 0; i <= M; i += 1) {
        const u = lerp(von, bis, i / M) * (n - 1);
        const j = Math.min(n - 2, Math.floor(u)), k = u - j;
        const x0 = p[j * 2], y0 = p[j * 2 + 1], x1 = p[j * 2 + 2], y1 = p[j * 2 + 3];
        // Weich durch die Ecken (Catmull–Rom).
        const xa = j ? p[j * 2 - 2] : x0, ya = j ? p[j * 2 - 1] : y0;
        const xb = j < n - 2 ? p[j * 2 + 4] : x1, yb = j < n - 2 ? p[j * 2 + 5] : y1;
        const cr = (a, c, d, e) => 0.5 * (2 * c + (d - a) * k + (2 * a - 5 * c + 4 * d - e) * k * k + (3 * c - a - 3 * d + e) * k * k * k);
        const dr = (a, c, d, e) => 0.5 * ((d - a) + 2 * (2 * a - 5 * c + 4 * d - e) * k + 3 * (3 * c - a - 3 * d + e) * k * k);
        const x = cr(xa, x0, x1, xb), y = cr(ya, y0, y1, yb);
        const tx = dr(xa, x0, x1, xb), ty = dr(ya, y0, y1, yb);
        const l = Math.hypot(tx, ty) || 1;
        const oo = o + Math.sin(i * 0.7 + wob) * dw;
        const X = x - (ty / l) * oo, Y = y + (tx / l) * oo;
        if (an) q.lineTo(X, Y); else { q.moveTo(X, Y); an = true; }
      }
      q.stroke();
    }
    q.restore();
  }
  // Rasterpunkte wie im Druck: in einem Kreis oder Rechteck, gross(x, y) 0…1.
  function raster(q, x0, y0, x1, y1, schritt, farbe, gross) {
    q.fillStyle = farbe;
    q.beginPath();
    let z = 0;
    for (let y = y0; y <= y1; y += schritt * 0.87) {
      for (let x = x0 + (z % 2) * schritt * 0.5; x <= x1; x += schritt) {
        const r = gross(x, y) * schritt * 0.62;
        if (r > schritt * 0.05) { q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); }
      }
      z += 1;
    }
    q.fill();
  }
  let kornBild = null;
  function korn() {
    if (kornBild) return kornBild;
    const n = 256, c = leinwand(n, n), q = c.getContext("2d");
    const bild = q.createImageData(n, n), r = wuerfelBild(3);
    for (let i = 0; i < n * n; i += 1) {
      const v = r();
      const hell = v > 0.5;
      bild.data[i * 4] = bild.data[i * 4 + 1] = bild.data[i * 4 + 2] = hell ? 255 : 0;
      bild.data[i * 4 + 3] = Math.pow(Math.abs(v - 0.5) * 2, 4) * 15;
    }
    q.putImageData(bild, 0, 0);
    q.globalAlpha = 0.06;
    q.lineWidth = 0.7;
    for (let i = 0; i < 90; i += 1) {
      q.strokeStyle = r() < 0.5 ? "#fff" : "#000";
      q.beginPath();
      const x = r() * n, y = r() * n, a = r() * TAU, l = 6 + r() * 16;
      q.moveTo(x, y);
      q.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      q.stroke();
    }
    kornBild = c;
    return c;
  }

  // ---------------------------------------------------------------------------
  // Die Bauten auf den Blättern (in Metern, y nach oben, null ist der Boden)
  // ---------------------------------------------------------------------------
  function turm(q, x, y0, b, h, art, wand, dach, licht, r, e = 1) {
    q.fillStyle = wand;
    q.fillRect(x - b / 2, y0, b, h);
    const o = y0 + h;
    if (art === "spitz") {
      eck(q, [x - b * 0.68, o - 0.02 * e, x + b * 0.68, o - 0.02 * e, x + b * 0.1, o + b * 1.75, x, o + b * 2.1, x - b * 0.1, o + b * 1.75], dach);
      q.fillRect(x - 0.012 * e, o + b * 2, 0.024 * e, 0.42 * e);
      const d = r() < 0.5 ? -1 : 1;
      eck(q, [x, o + b * 2 + 0.42 * e, x + d * 0.4 * e, o + b * 2 + 0.33 * e, x + d * 0.24 * e, o + b * 2 + 0.28 * e, x + d * 0.36 * e, o + b * 2 + 0.2 * e, x, o + b * 2 + 0.22 * e], dach);
    } else if (art === "zinne") {
      const n = Math.max(3, Math.round(b / (0.17 * e)) | 1);
      q.fillRect(x - b * 0.6, o - 0.08 * e, b * 1.2, 0.16 * e);
      for (let i = 0; i < n; i += 2) q.fillRect(x - b * 0.6 + (i / n) * b * 1.2, o + 0.07 * e, (b * 1.2) / n, 0.13 * e);
    } else if (art === "mansarde") {
      eck(q, [x - b * 0.54, o, x + b * 0.54, o, x + b * 0.45, o + 0.42 * e, x + b * 0.3, o + 0.6 * e, x - b * 0.3, o + 0.6 * e, x - b * 0.45, o + 0.42 * e], dach);
    }
    if (!licht) return;
    q.fillStyle = licht;
    q.beginPath();
    const sp = Math.max(1, Math.round(b / (0.34 * e))), ze = Math.max(1, Math.round(h / (0.5 * e)));
    for (let i = 0; i < sp; i += 1) {
      for (let j = 0; j < ze; j += 1) {
        if (r() < 0.38) continue;
        const wx = x - b / 2 + ((i + 0.5) / sp) * b, wy = y0 + ((j + 0.42) / ze) * h, w = 0.055 * e;
        q.moveTo(wx - w, wy); q.lineTo(wx + w, wy); q.lineTo(wx + w, wy + 0.13 * e); q.arc(wx, wy + 0.13 * e, w, 0, Math.PI); q.closePath();
      }
    }
    q.fill();
  }

  // Wie hoch die Treppe oben bei x verläuft: Darauf (dahinter) stehen die
  // Bauten, ihr Fuss bleibt verdeckt.
  function stufeBei(x) {
    const a = Math.abs(x);
    if (a <= weg.x[WEG_N]) return view.hT;
    let i = WEG_N;
    while (i > 1 && weg.x[i] < a && weg.x[i - 1] >= weg.x[i]) i -= 1;
    return weg.x[i] >= a ? weg.y[i] : view.hT * 0.4;
  }
  const bau = (q, x, b, oben, art, wand, dach, licht, r, e) => {
    const y0 = Math.min(stufeBei(x - b / 2), stufeBei(x + b / 2)) - 0.2;
    turm(q, x, y0, b, Math.max(0.1, oben - y0), art, wand, dach, licht, r, e);
  };

  function zypresse(q, x, y, h, farbe, r) {
    q.fillStyle = farbe;
    q.beginPath();
    q.moveTo(x, y);
    const n = 9;
    for (let i = 0; i <= n; i += 1) { const u = i / n; q.lineTo(x + (Math.sin(u * Math.PI) ** 0.7 * h * 0.13 + 0.01) * (0.85 + r() * 0.3), y + u * h); }
    for (let i = n; i >= 0; i -= 1) { const u = i / n; q.lineTo(x - (Math.sin(u * Math.PI) ** 0.7 * h * 0.13 + 0.01) * (0.85 + r() * 0.3), y + u * h); }
    q.closePath();
    q.fill();
  }

  // Ein Bergzug von links nach rechts, unten bis yu.
  function berge(q, y, hoch, farbe, saat, yu, stufen = 26, zacken = 1) {
    const L = view.halb + 0.5;
    q.fillStyle = farbe;
    q.beginPath();
    q.moveTo(-L, yu);
    for (let i = 0; i <= stufen; i += 1) {
      const u = i / stufen;
      const n = 0.5 * Math.sin(u * 5.1 + saat) + 0.32 * Math.sin(u * 11.7 + saat * 2.3) + 0.18 * zacken * (hash01(i * 3.7 + saat) - 0.5) * 2;
      q.lineTo(-L + u * 2 * L, y + n * hoch);
    }
    q.lineTo(L, yu);
    q.closePath();
    q.fill();
  }

  // Die Scheibe hinter allem: Sonne, Mond, Kronleuchter – mit Rasterpunkten
  // und einem Ring aus einem einzigen Pinselzug.
  function scheibe(q, pal, r, { ring = pal.tief, ringA = 0.9, unten = true } = {}) {
    const { sy, sr } = view;
    q.fillStyle = pal.scheibe;
    q.beginPath();
    q.arc(0, sy, sr, 0, TAU);
    q.fill();
    q.save();
    q.beginPath();
    q.arc(0, sy, sr * 0.985, 0, TAU);
    q.clip();
    raster(q, -sr, sy - sr, sr, sy + sr, 0.155, pal.raster, (x, y) => {
      const u = unten ? (sy + sr * 0.25 - y) / (sr * 1.15) : (y - sy + sr * 0.1) / (sr * 1.05);
      return clamp(u + 0.12 * Math.sin(x * 2.1), 0, 1) ** 1.15;
    });
    q.restore();
    const p = [];
    const a0 = -2.2 + r() * 0.5;
    for (let i = 0; i <= 16; i += 1) { const a = a0 + (i / 16) * TAU * 0.93, R = sr * (1.075 + 0.018 * Math.sin(i * 0.9)); p.push(Math.cos(a) * R, sy + Math.sin(a) * R); }
    q.globalAlpha = ringA;
    pinsel(q, p, 0.17, ring, r, 13, 0.5);
    q.globalAlpha = 1;
  }

  // Das Papier: Grund mit dunklem Rand, ein paar breite, blasse Züge – als
  // Liste kleiner Schritte, damit das nächste Blatt nebenher entstehen kann.
  const STREIFEN = 5;
  function papier(q, pal, r) {
    const W = q.canvas.width, H = q.canvas.height, l = [];
    for (let i = 0; i < STREIFEN; i += 1) {
      l.push(() => {
        q.setTransform(1, 0, 0, 1, 0, 0);
        const gr = q.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.2, W / 2, H * 0.46, Math.hypot(W, H) * 0.56);
        gr.addColorStop(0, pal.papier);
        gr.addColorStop(0.55, pal.papier);
        gr.addColorStop(1, pal.rand);
        q.fillStyle = gr;
        const y0 = Math.floor((H * i) / STREIFEN);
        q.fillRect(0, y0, W, Math.floor((H * (i + 1)) / STREIFEN) - y0);
      });
    }
    const L = view.halb;
    for (let i = 0; i < 5; i += 1) {
      const y = lerp(0.4, view.boden / view.m, r()), x = (r() - 0.5) * L, br = 0.5 + r() * 0.7, d = r() * 0.5, e = r() * 0.4;
      l.push(() => {
        malT(q);
        q.globalAlpha = 0.16;
        pinsel(q, [x - L * 0.9, y - 0.3, x - L * 0.3, y + d, x + L * 0.4, y - e, x + L, y + 0.3], br, pal.rand, r, 18, 0.7);
        q.globalAlpha = 1;
      });
    }
    return l;
  }
  function koernen(q) {
    const H = q.canvas.height, l = [];
    for (let i = 0; i < STREIFEN; i += 1) {
      l.push(() => {
        q.setTransform(1, 0, 0, 1, 0, 0);
        q.globalCompositeOperation = "source-atop";
        q.fillStyle = q.createPattern(korn(), "repeat");
        const y0 = Math.floor((H * i) / STREIFEN);
        q.fillRect(0, y0, q.canvas.width, Math.floor((H * (i + 1)) / STREIFEN) - y0);
        q.globalCompositeOperation = "source-over";
      });
    }
    return l;
  }
  const malT = (q) => q.setTransform(view.m, 0, 0, -view.m, view.cx + view.rand, view.boden);

  // Eine der zwei Treppen, von hinten nach vorn gemalt. art: treppe, teppich,
  // dach, mauer, steg, zug.
  function treppe(q, seite, pal, art, r) {
    q.save();
    q.scale(seite, 1);
    const N = 92;
    const ix = [], iy = [], ax = [], ay = [], cc = [];
    for (let i = 0; i <= N; i += 1) {
      const u = (i / N) * WEG_N, a = Math.max(0, Math.floor(u) - 2), b = Math.min(WEG_N, Math.floor(u) + 3);
      const j = Math.min(WEG_N, Math.round(u));
      let tx = weg.x[b] - weg.x[a], ty = weg.y[b] - weg.y[a];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const c = weg.c[j], bx = -ty * 0.52 * c, by = tx * 0.2 * c;
      ix.push(weg.x[j] + bx); iy.push(weg.y[j] + by);
      ax.push(weg.x[j] - bx); ay.push(weg.y[j] - by);
      cc.push(c);
    }
    if (art === "zug") {
      const p = [];
      for (let i = 0; i <= N; i += 8) p.push((ix[i] + ax[i]) / 2, (iy[i] + ay[i]) / 2 - 0.02);
      pinsel(q, p.map((v, i) => (i % 2 ? v - 0.1 : v)), 0.62, pal.tief, r, 26, 0.12);
      pinsel(q, p, 0.4, pal.bau, r, 18, 0.25);
      q.restore();
      return;
    }
    // Pfeiler aussen, wo die Treppe frei steht.
    if (art !== "dach") {
      for (let i = N; i >= 0; i -= 1) {
        if (i % 13 !== 6 || ax[i] < view.sr * 0.9) continue;
        const c = cc[i], b = (art === "steg" ? 0.055 : 0.15) * c;
        q.fillStyle = pal.tief;
        q.fillRect((ax[i] + ix[i]) / 2 - b, -0.5, b * 2, iy[i] + 0.4);
      }
    }
    // Die Wand unter der Kante.
    const dick = art === "steg" ? 0.13 : art === "mauer" ? 0.62 : 0.36;
    q.fillStyle = pal.tief;
    for (let i = N; i > 0; i -= 1) {
      for (const [x, y] of [[ax, ay], [ix, iy]]) {
        q.beginPath();
        q.moveTo(x[i], y[i] + 0.01); q.lineTo(x[i - 1], y[i - 1] + 0.01);
        q.lineTo(x[i - 1], y[i - 1] - dick * cc[i - 1]); q.lineTo(x[i], y[i] - dick * cc[i]);
        q.closePath();
        q.fill();
      }
    }
    // Der Belag, Stufe um Stufe: das Licht liegt auf der Kante.
    for (let i = N; i > 0; i -= 1) {
      const k = i - 1;
      eck(q, [ix[i], iy[i], ax[i], ay[i], ax[k], ay[k], ix[k], iy[k]], art === "steg" ? (i % 2 ? pal.bau : pal.boden) : i % 2 ? pal.bau : pal.boden);
      q.strokeStyle = i % 2 ? pal.bau : pal.boden;
      q.lineWidth = 0.012;
      q.stroke();
    }
    if (art === "teppich") {
      for (let i = N; i > 0; i -= 1) {
        const k = i - 1, f = (x, y, u) => lerp(x, y, u);
        eck(q, [f(ix[i], ax[i], 0.26), f(iy[i], ay[i], 0.26), f(ix[i], ax[i], 0.74), f(iy[i], ay[i], 0.74), f(ix[k], ax[k], 0.74), f(iy[k], ay[k], 0.74), f(ix[k], ax[k], 0.26), f(iy[k], ay[k], 0.26)], i % 2 ? pal.scheibe : pal.raster);
      }
    }
    q.strokeStyle = pal.linie;
    q.lineCap = "round";
    if (art === "treppe" || art === "teppich" || art === "mauer") {
      for (let i = 1; i <= N; i += art === "mauer" ? 5 : 2) {
        q.globalAlpha = art === "mauer" ? 0.35 : 0.75;
        q.lineWidth = 0.028 * cc[i];
        q.beginPath(); q.moveTo(ix[i], iy[i]); q.lineTo(ax[i], ay[i]); q.stroke();
      }
    } else if (art === "dach") {
      // Ziegel: Reihen kleiner Bögen quer zum Weg.
      q.globalAlpha = 0.55;
      for (let i = 2; i <= N; i += 2) {
        q.lineWidth = 0.02 * cc[i];
        q.beginPath();
        for (let z = 0; z < 5; z += 1) {
          const u0 = (z + (i % 4 ? 0 : 0.5)) / 5, u1 = Math.min(1, u0 + 0.2);
          const x0 = lerp(ix[i], ax[i], u0), y0 = lerp(iy[i], ay[i], u0), x1 = lerp(ix[i], ax[i], u1), y1 = lerp(iy[i], ay[i], u1);
          q.moveTo(x0, y0); q.quadraticCurveTo((x0 + x1) / 2 + 0.03, (y0 + y1) / 2 - 0.05 * cc[i], x1, y1);
        }
        q.stroke();
      }
    } else if (art === "steg") {
      q.globalAlpha = 0.5;
      for (let i = 1; i <= N; i += 3) { q.lineWidth = 0.02 * cc[i]; q.beginPath(); q.moveTo(ix[i], iy[i]); q.lineTo(ax[i], ay[i]); q.stroke(); }
    }
    q.globalAlpha = 1;
    // Die Lichtkanten entlang des Wegs.
    for (const [x, y, a] of [[ix, iy, 0.9], [ax, ay, 0.6]]) {
      q.globalAlpha = a;
      q.lineWidth = 0.035;
      q.beginPath();
      q.moveTo(x[0], y[0]);
      for (let i = 1; i <= N; i += 1) q.lineTo(x[i], y[i]);
      q.stroke();
    }
    q.globalAlpha = 1;
    // Was am äusseren Rand steht: Balustrade, Zinnen, Pfosten mit Laternen.
    for (let i = N - 2; i >= 8; i -= 1) {
      const c = cc[i];
      if (art === "treppe" || art === "teppich") {
        if (i % 3 || ax[i] < 0) continue;
        if (ay[i] < iy[i] - 0.1 && ax[i] < view.xE * 0.97) continue;
        q.fillStyle = pal.tief;
        q.beginPath();
        q.ellipse(ax[i], ay[i] + 0.16 * c, 0.055 * c, 0.16 * c, 0, 0, TAU);
        q.fill();
        const j = Math.min(N, i + 3);
        q.strokeStyle = pal.tief; q.lineWidth = 0.075 * c;
        q.beginPath(); q.moveTo(ax[i], ay[i] + 0.36 * c); q.lineTo(ax[j], ay[j] + 0.36 * cc[j]); q.stroke();
        q.strokeStyle = pal.linie; q.lineWidth = 0.018 * c; q.globalAlpha = 0.6;
        q.beginPath(); q.moveTo(ax[i], ay[i] + 0.395 * c); q.lineTo(ax[j], ay[j] + 0.395 * cc[j]); q.stroke();
        q.globalAlpha = 1;
      } else if (art === "mauer") {
        if (i % 4 || (ay[i] < iy[i] - 0.1 && ax[i] < view.xE * 0.97)) continue;
        q.fillStyle = pal.tief;
        q.fillRect(ax[i] - 0.13 * c, ay[i] - 0.02, 0.26 * c, 0.42 * c);
        q.fillStyle = pal.linie; q.globalAlpha = 0.7;
        q.fillRect(ax[i] - 0.13 * c, ay[i] + 0.38 * c, 0.26 * c, 0.03 * c);
        q.globalAlpha = 1;
      } else if (art === "steg") {
        if (i % 16 !== 8) continue;
        q.fillStyle = pal.tief;
        q.fillRect(ax[i] - 0.03 * c, ay[i] - 0.2, 0.06 * c, 1.05 * c + 0.2);
        q.fillRect(ax[i] - 0.13 * c, ay[i] + 0.98 * c, 0.26 * c, 0.05 * c);
        q.fillStyle = pal.gold;
        q.beginPath(); q.ellipse(ax[i] - 0.09 * c, ay[i] + 0.8 * c, 0.09 * c, 0.13 * c, 0, 0, TAU); q.fill();
      } else if (art === "dach") {
        if (i % 22 !== 12) continue;
        const h = (0.75 + r() * 0.4) * c;
        q.fillStyle = pal.tief;
        q.fillRect(ax[i] - 0.14 * c, ay[i] - 0.1, 0.28 * c, h + 0.1);
        q.fillRect(ax[i] - 0.19 * c, ay[i] + h, 0.38 * c, 0.09 * c);
        q.fillStyle = pal.linie; q.globalAlpha = 0.6;
        q.fillRect(ax[i] - 0.19 * c, ay[i] + h + 0.075 * c, 0.38 * c, 0.02 * c);
        q.globalAlpha = 1;
      }
    }
    q.restore();
  }

  // Das Tor, aus dem sie kommen, auf dem Absatz zuoberst.
  function tor(q, pal, art) {
    const { hT, xT } = view;
    const b = xT + 0.36;
    if (art !== "zug") {
      q.fillStyle = pal.tief;
      q.fillRect(-b - 0.1, hT - 0.32, 2 * b + 0.2, 0.3);
      q.fillStyle = pal.bau;
      q.fillRect(-b, hT - 0.1, 2 * b, 0.22);
      q.fillStyle = pal.linie;
      q.fillRect(-b, hT + 0.1, 2 * b, 0.025);
    }
    const w = 0.5, h = 0.72, y = hT + 0.06;
    const bogen = (rand) => { q.beginPath(); q.moveTo(-w - rand, y); q.lineTo(-w - rand, y + h); q.arc(0, y + h, w + rand, Math.PI, 0, true); q.lineTo(w + rand, y); q.closePath(); };
    if (art === "haus") {
      eck(q, [-1.05, y, 1.05, y, 1.05, y + 1.15, 1.45, y + 1.1, 0.5, y + 1.75, 0, y + 2.15, -0.5, y + 1.75, -1.45, y + 1.1, -1.05, y + 1.15], pal.tief);
    }
    bogen(0.13);
    q.fillStyle = pal.tief; q.fill();
    bogen(0.05);
    q.fillStyle = pal.linie; q.fill();
    bogen(0);
    q.fillStyle = art === "zug" ? pal.scheibe : pal.nacht ? pal.gold : pal.hell; q.fill();
    if (art === "zug") return;
    // Das Licht dahinter in Punkten, oben das Fallgitter.
    q.save();
    q.clip();
    raster(q, -w, y, w, y + h + w, 0.075, pal.nacht ? pal.rot : pal.scheibe, (x, yy) => clamp(1 - (yy - y) / (h + w * 0.7), 0, 1) * 0.95);
    q.strokeStyle = pal.tief; q.lineWidth = 0.045;
    q.beginPath();
    for (let x = -0.36; x < 0.4; x += 0.18) { q.moveTo(x, y + h + w); q.lineTo(x, y + h + 0.06); }
    q.moveTo(-w, y + h + 0.2); q.lineTo(w, y + h + 0.2);
    q.stroke();
    q.fillStyle = pal.tief;
    for (let x = -0.36; x < 0.4; x += 0.18) { q.beginPath(); q.moveTo(x - 0.045, y + h + 0.08); q.lineTo(x + 0.045, y + h + 0.08); q.lineTo(x, y + h - 0.05); q.fill(); }
    q.restore();
  }

  // Der Boden unter dem Musketier und seine Reichweite.
  function buehne(q, pal, art, r) {
    const b = XF + 0.5;
    const kante = (dy, rx, ry) => { q.beginPath(); q.ellipse(0, dy, rx, ry, 0, 0, TAU); };
    if (art === "zug") {
      pinsel(q, [-b - 0.4, -0.08, -b * 0.4, -0.16, b * 0.4, -0.13, b + 0.4, -0.04], 0.6, pal.tief, r, 30, 0.12);
    } else {
      const t = art === "steg" ? 0.16 : art === "mauer" ? 0.62 : 0.42;
      q.fillStyle = pal.tief;
      q.beginPath();
      q.ellipse(0, -t, b, 0.27, 0, Math.PI, TAU);
      q.lineTo(b, 0); q.ellipse(0, 0, b, 0.27, 0, 0, Math.PI, true);
      q.closePath();
      q.fill();
      if (art !== "steg") {
        q.strokeStyle = pal.bau; q.lineWidth = 0.02; q.globalAlpha = 0.8;
        q.beginPath(); q.ellipse(0, -t * 0.5, b, 0.27, 0, Math.PI + 0.1, TAU - 0.1); q.stroke();
        for (let i = -6; i <= 6; i += 1) { const a = Math.PI * 1.5 + i * 0.21, x = Math.cos(a) * b, y = Math.sin(a) * 0.27; q.beginPath(); q.moveTo(x, y - (i % 2 ? 0 : t * 0.5)); q.lineTo(x, y - (i % 2 ? t * 0.5 : t)); q.stroke(); }
        q.globalAlpha = 1;
      }
      q.fillStyle = pal.boden;
      kante(0, b, 0.27); q.fill();
      q.strokeStyle = pal.linie; q.lineWidth = 0.035; q.globalAlpha = 0.85;
      kante(0, b, 0.27); q.stroke();
      q.globalAlpha = 1;
      if (art === "steg") {
        q.save(); kante(0, b, 0.27); q.clip();
        q.strokeStyle = pal.tief; q.lineWidth = 0.02; q.globalAlpha = 0.5;
        for (let x = -b; x < b; x += 0.24) { q.beginPath(); q.moveTo(x, -0.3); q.lineTo(x * 0.94, 0.3); q.stroke(); }
        q.restore();
      }
    }
    // Die Reichweite: ein heller Streifen nach links und nach rechts, an der
    // Spitze golden.
    for (const d of [-1, 1]) {
      streifen(q, d, 0.55, K.R - K.TIP, pal.nacht ? pal.tusche : pal.hell, pal.nacht ? 0.2 : 0.4);
      streifen(q, d, K.R - K.TIP, K.R, pal.leucht, 1);
      q.strokeStyle = pal.nacht ? "#120a10" : pal.tusche; q.lineWidth = 0.03;
      q.beginPath();
      for (let i = 0; i <= 8; i += 1) { const y = -0.15 + 0.3 * (i / 8), x = d * (K.R + 0.04 * Math.sin((i / 8) * Math.PI)); if (i) q.lineTo(x, y); else q.moveTo(x, y); }
      q.stroke();
    }
  }
  function streifen(q, d, a, b, farbe, alpha) {
    q.globalAlpha = alpha;
    q.fillStyle = farbe;
    q.beginPath();
    const w = 0.13;
    q.moveTo(d * a, -w * 0.7); q.lineTo(d * b, -w);
    q.quadraticCurveTo(d * (b + 0.05), 0, d * b, w); q.lineTo(d * a, w * 0.7);
    q.closePath();
    q.fill();
    q.globalAlpha = 1;
  }

  // Wasser vor der Bühne: ein Spiegel der Scheibe aus Pinselzügen, Wellen.
  function wasser(q, pal, r, spiegel = pal.scheibe) {
    const L = view.halb + 0.5, u = view.unten + 0.2;
    q.fillStyle = pal.wasser;
    q.fillRect(-L, -u, 2 * L, u - 0.18);
    // Der Widerschein: kurze, spitze Flecken, zur Mitte hin dichter.
    q.fillStyle = spiegel;
    q.globalAlpha = 0.9;
    q.beginPath();
    for (let z = 0, y = -0.52; y > -u; z += 1) {
      const k = clamp(-y / u, 0, 1), B0 = view.sr * (0.98 - 0.3 * k), d = 0.09 + 0.1 * k;
      for (let x = -B0 - r() * 0.5; x < B0;) {
        const l = (0.25 + r() * 0.95) * (1 - 0.55 * Math.abs(x) / B0), dick = d * (0.22 + 0.3 * r());
        if (r() > 0.2 + 0.45 * (Math.abs(x) / B0) ** 2) {
          q.moveTo(x, y); q.quadraticCurveTo(x + l * 0.5, y + dick, x + l, y + 0.01); q.quadraticCurveTo(x + l * 0.5, y - dick, x, y);
        }
        x += l + 0.05 + r() * 0.22;
      }
      y -= d * 1.15;
    }
    q.fill();
    q.globalAlpha = 0.5;
    q.strokeStyle = pal.linie;
    q.lineCap = "round";
    for (let i = 0; i < 46; i += 1) {
      const y = -0.4 - r() * (u - 0.4), x = (r() - 0.5) * 2 * L, l = 0.12 + r() * 0.4;
      q.lineWidth = 0.015 + r() * 0.02;
      q.beginPath(); q.moveTo(x - l, y); q.quadraticCurveTo(x, y + 0.05, x + l, y); q.stroke();
    }
    q.globalAlpha = 1;
  }

  // Schilf, Rosen, Blätter: dunkle Ecken im Vordergrund.
  function schilf(q, x, y, n, h, farbe, r) {
    q.strokeStyle = farbe; q.fillStyle = farbe; q.lineCap = "round";
    for (let i = 0; i < n; i += 1) {
      const x0 = x + (r() - 0.5) * 0.9, hh = h * (0.5 + r() * 0.6), b = (r() - 0.5) * 0.7;
      q.lineWidth = 0.02 + r() * 0.025;
      q.beginPath(); q.moveTo(x0, y); q.quadraticCurveTo(x0 + b * 0.2, y + hh * 0.6, x0 + b, y + hh); q.stroke();
      if (r() < 0.45) { q.save(); q.translate(x0 + b, y + hh); q.rotate(-b * 0.7); q.beginPath(); q.ellipse(0, -0.02, 0.035, 0.15, 0, 0, TAU); q.fill(); q.restore(); }
    }
  }
  // Ein Rosenstrauch: Zweige, spitze Blätter, ein paar Blüten.
  function busch(q, x, y, b, farbe, bluete, r) {
    q.fillStyle = farbe; q.strokeStyle = farbe; q.lineCap = "round";
    const blatt = (X, Y, w, l) => {
      const c = Math.cos(w), s = Math.sin(w), px = -s * l * 0.3, py = c * l * 0.3;
      q.moveTo(X, Y);
      q.quadraticCurveTo(X + c * l * 0.45 + px, Y + s * l * 0.45 + py, X + c * l, Y + s * l);
      q.quadraticCurveTo(X + c * l * 0.45 - px, Y + s * l * 0.45 - py, X, Y);
    };
    const enden = [];
    for (let i = 0; i < 11; i += 1) {
      const a0 = 0.12 + (i / 10) * (Math.PI - 0.24) + (r() - 0.5) * 0.2, L = b * (0.85 + r() * 0.55), bieg = (r() - 0.5) * 0.9;
      let X = x + (r() - 0.5) * b * 0.5, Y = y, w = a0;
      q.lineWidth = 0.028;
      q.beginPath(); q.moveTo(X, Y);
      const st = [];
      for (let k = 0; k < 7; k += 1) { w += bieg / 7; X += Math.cos(w) * L / 7 * 1.15; Y += Math.sin(w) * L / 7; q.lineTo(X, Y); st.push([X, Y, w]); }
      q.stroke();
      q.beginPath();
      for (const [k, [bx, by, bw]] of st.entries()) { const l = (0.2 + r() * 0.13) * (1 - k * 0.05); blatt(bx, by, bw + 0.75 + r() * 0.3, l); blatt(bx, by, bw - 0.75 - r() * 0.3, l); }
      blatt(X, Y, w, 0.26);
      q.fill();
      if (i % 2 === 0) enden.push([X, Y]);
    }
    if (!bluete) return;
    for (const [X, Y] of enden) {
      const R = 0.11 + r() * 0.05;
      q.fillStyle = bluete;
      q.beginPath();
      for (let k = 0; k <= 10; k += 1) { const a = (k / 10) * TAU, d = R * (k % 2 ? 1.08 : 0.9); q.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); }
      q.fill();
      q.strokeStyle = farbe; q.lineWidth = 0.018;
      q.beginPath();
      for (let k = 0; k <= 18; k += 1) { const a = k * 0.62, d = R * 0.8 * (1 - k / 19); q.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); }
      q.stroke();
    }
  }
  // Ein Blitz: gezackt, unten verästelt.
  function blitzPfad(q, x, y, x1, y1, r, b) {
    const n = 9, px = [], py = [];
    for (let i = 0; i <= n; i += 1) { const u = i / n; px.push(lerp(x, x1, u) + (i && i < n ? (r() - 0.5) * 0.75 : 0)); py.push(lerp(y, y1, u)); }
    q.beginPath();
    q.moveTo(px[0] - b, py[0]);
    for (let i = 1; i <= n; i += 1) q.lineTo(px[i] - b * (1 - i / n), py[i]);
    for (let i = n - 1; i >= 0; i -= 1) q.lineTo(px[i] + b * (1 - i / n), py[i]);
    q.closePath();
    return [px, py];
  }

  // Die sechs Blätter: Listen kleiner Arbeitsschritte für den Hintergrund (A)
  // und die Bühne davor (B).
  function blattPlan(nr) {
    const pal = blattVon(nr), r = wuerfelBild(nr % BLAETTER.length + 5);
    const { hT, sr, sy, halb } = view;
    const oben = view.boden / view.m, frei = oben - view.frei * view.dpr / view.m;
    const e = clamp((frei - hT) / 3.4, 0.55, 1.15);   // so gross sind die Bauten beim Tor
    const L = halb + 0.45;
    const beide = (q, art) => [() => { malT(q); treppe(q, -1, pal, art, r); }, () => { malT(q); treppe(q, 1, pal, art, r); }];
    const vorn = (q, art, tr = art) => [() => { malT(q); tor(q, pal, tr); }, () => { malT(q); buehne(q, pal, art, r); }];
    const i = nr % BLAETTER.length;
    if (i === 0) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => { malT(q); scheibe(q, pal, r); },
          () => {
            // Das Schloss hinter dem Tor.
            malT(q);
            const y = hT - 0.35;
            for (const d of [-1, 1]) {
              bau(q, d * 2.75 * e, 0.5 * e, y + 0.8 * e, "spitz", pal.fern, pal.bau, pal.hell, r, e);
              bau(q, d * 1.95 * e, 0.75 * e, y + 0.55 * e, "mansarde", pal.fern, pal.bau, pal.hell, r, e);
              bau(q, d * 1.28 * e, 0.56 * e, y + 1.55 * e, "spitz", pal.bau, pal.tief, pal.scheibe, r, e);
            }
            bau(q, 0, 2.1 * e, y + 1.75 * e, "mansarde", pal.bau, pal.tief, pal.scheibe, r, e);
            turm(q, 0, y + 1.75 * e, 0.5 * e, 0.55 * e, "spitz", pal.bau, pal.tief, pal.scheibe, r, e);
          },
          () => {
            malT(q);
            for (const d of [-1, 1]) for (let k = 0; k < 4; k += 1) { const x = view.xE + 0.1 + k * 0.75; if (x < L + 0.4) zypresse(q, d * (x + r() * 0.15), hT * 0.1, hT * (0.62 + r() * 0.2) * (k % 2 ? 0.8 : 1), k % 2 ? pal.bau : pal.fern, r); }
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => { malT(q); wasser(q, pal, r); },
          ...beide(q, "treppe"), ...vorn(q, "treppe"),
          () => { malT(q); for (const d of [-1, 1]) { busch(q, d * (halb - 0.1), -view.unten + 0.05, 0.85, pal.tusche, pal.rot, r); if (!view.hoch) busch(q, d * (halb - 1.3), -view.unten - 0.2, 0.7, pal.tief, pal.rot, r); } },
          ...koernen(q),
        ],
      };
    }
    if (i === 1) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => {
            // Hohe Bogenfenster, Vorhänge.
            malT(q);
            const n = Math.max(2, Math.floor(halb / 1.25));
            for (let k = 0; k < n; k += 1) {
              for (const d of [-1, 1]) {
                const x = d * (halb - 0.42 - k * 1.25), y0 = 0.5, h = oben - 2.1, b = 0.4;
                q.fillStyle = pal.fern;
                q.beginPath(); q.moveTo(x - b, y0); q.lineTo(x - b, y0 + h); q.arc(x, y0 + h, b, Math.PI, 0, true); q.lineTo(x + b, y0); q.closePath(); q.fill();
                q.fillStyle = pal.scheibe; q.globalAlpha = 0.42;
                q.beginPath(); q.moveTo(x - b * 0.78, y0 + 0.15); q.lineTo(x - b * 0.78, y0 + h); q.arc(x, y0 + h, b * 0.78, Math.PI, 0, true); q.lineTo(x + b * 0.78, y0 + 0.15); q.closePath(); q.fill();
                q.globalAlpha = 1; q.strokeStyle = pal.bau; q.lineWidth = 0.035;
                q.beginPath(); q.moveTo(x, y0); q.lineTo(x, y0 + h + b);
                for (let yy = y0 + 0.7; yy < y0 + h + 0.1; yy += 0.75) { q.moveTo(x - b * 0.8, yy); q.lineTo(x + b * 0.8, yy); }
                q.stroke();
              }
            }
          },
          () => { malT(q); scheibe(q, pal, r, { ring: pal.linie, unten: true }); },
          () => {
            malT(q);
            // Der Saal hinter dem Tor: Säulen und ein Giebel.
            const y = hT - 0.1;
            eck(q, [-1.9 * e, y + 1.55 * e, 1.9 * e, y + 1.55 * e, 0, y + 2.25 * e], pal.bau);
            q.fillStyle = pal.tief; q.fillRect(-2 * e, y + 1.42 * e, 4 * e, 0.16 * e);
            for (const x of [-1.7, -1.05, 1.05, 1.7]) { const y0 = stufeBei((Math.abs(x) + 0.11) * e) - 0.2, h = y + 1.45 * e - y0; q.fillStyle = pal.bau; q.fillRect((x - 0.11) * e, y0, 0.22 * e, h); q.fillStyle = pal.linie; q.globalAlpha = 0.5; q.fillRect((x - 0.09) * e, y0, 0.04 * e, h); q.globalAlpha = 1; }
            // Die Vorhänge an den Rändern.
            for (const d of [-1, 1]) {
              q.save(); q.scale(d, 1);
              for (let k = 0; k < 6; k += 1) {
                const x = L - k * 0.16, b = 0.22;
                q.fillStyle = k % 2 ? pal.rot2 : pal.rot;
                q.globalAlpha = 0.95;
                q.beginPath(); q.moveTo(x + b, oben + 0.2); q.lineTo(x - b, oben + 0.2);
                q.bezierCurveTo(x - b - k * 0.1, oben - 2, x - b * 0.4 + 0.1, hT * 0.7, x + 0.22, hT * 0.55 - k * 0.02);
                q.lineTo(x + b + 0.4, hT * 0.55); q.closePath(); q.fill();
              }
              q.restore();
            }
            q.globalAlpha = 1;
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => {
            // Der Boden davor: Schachbrett bis zum Rand.
            malT(q);
            const u = view.unten + 0.2;
            q.fillStyle = pal.wasser; q.fillRect(-L, -u, 2 * L, u - 0.05);
            const reihen = 7;
            for (let z = 0; z < reihen; z += 1) {
              const f = (v) => -0.05 - (u - 0.05) * Math.pow(v / reihen, 1.6), y0 = f(z), y1 = f(z + 1);
              const b0 = 0.55 * (1 + z * 0.3), b1 = 0.55 * (1 + (z + 1) * 0.3);
              for (let k = -14; k < 14; k += 1) if ((k + z) % 2 === 0) eck(q, [k * b0, y0, (k + 1) * b0, y0, (k + 1) * b1, y1, k * b1, y1], pal.tief);
            }
            // Das Parkett glänzt: der Widerschein der Scheibe in Punkten.
            raster(q, -sr, -u, sr, -0.5, 0.15, pal.scheibe, (x, y) => clamp(1.05 - Math.hypot(x / (sr * 0.95), (y + 0.4) / (u * 1.05)), 0, 1) * 0.62);
          },
          ...beide(q, "teppich"), ...vorn(q, "teppich"),
          ...koernen(q),
        ],
      };
    }
    if (i === 2) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => { malT(q); scheibe(q, pal, r, { ring: pal.linie, ringA: 1, unten: false }); },
          () => {
            // Wolken als breite Züge, ein Blitz.
            malT(q);
            for (let k = 0; k < 5; k += 1) { const y = lerp(hT * 0.95, oben, r()), x = (r() - 0.5) * 2 * halb; pinsel(q, [x - 2.2, y, x - 0.7, y + 0.18, x + 0.8, y - 0.1, x + 2.4, y + 0.08], 0.4 + r() * 0.4, k % 2 ? pal.fern : pal.rand, r, 18, 0.5); }
            for (const [x, x1] of [[-halb * 0.72, -halb * 0.5], [halb * 0.8, halb * 0.6]]) {
              const [px, py] = blitzPfad(q, x, oben + 0.2, x1, hT * 0.3, r, 0.07);
              q.fillStyle = pal.hell === "#1a1636" ? "#ffe14d" : pal.linie; q.fill();
              for (let k = 3; k < 7; k += 2) { blitzPfad(q, px[k], py[k], px[k] + (r() - 0.5) * 2, py[k] - 1.3, r, 0.03); q.fill(); }
            }
          },
          () => {
            // Die Stadt: Giebel um Giebel, ein paar Fenster brennen.
            malT(q);
            for (let z = 0; z < 2; z += 1) {
              for (let x = -L; x < L;) {
                const b = 0.55 + r() * 0.6, h = hT * (z ? 0.16 : 0.34) + r() * 0.7, f = z ? pal.tief : pal.fern;
                eck(q, [x, -0.6, x, h, x + b / 2, h + b * (0.5 + r() * 0.4), x + b, h, x + b, -0.6], f);
                if (r() < 0.6) { q.fillRect(x + b * 0.7, h, 0.1, b * 0.75); }
                q.fillStyle = "#ffe14d";
                for (let k = 0; k < 2; k += 1) if (r() < 0.4) q.fillRect(x + b * (0.25 + k * 0.35), h - 0.3 - r() * 0.4, 0.08, 0.12);
                x += b * 0.92;
              }
            }
            // Der Uhrturm hinter dem Tor.
            const y = hT - 0.3;
            for (const d of [-1, 1]) {
              bau(q, d * 1.75 * e, 0.8 * e, y + 0.75 * e, "", pal.fern, pal.tief, "#ffe14d", r, e);
              eck(q, [(d * 1.75 - 0.52) * e, y + 0.72 * e, (d * 1.75 + 0.52) * e, y + 0.72 * e, d * 1.75 * e, y + 1.5 * e], pal.tief);
            }
            const o = Math.max(y + 1.95 * e, hT + 1.22), u = o + 0.33 * e;
            bau(q, 0, 1.75 * e, o, "", pal.bau, pal.tief, "", r, e);
            eck(q, [-1.05 * e, o - 0.05 * e, 1.05 * e, o - 0.05 * e, 0.55 * e, o + 0.8 * e, 0.06, o + 1.55 * e, -0.06, o + 1.55 * e, -0.55 * e, o + 0.8 * e], pal.tief);
            // Die Uhr zeigt kurz vor Mitternacht.
            q.fillStyle = "#ffe14d"; q.beginPath(); q.arc(0, u, 0.27 * e, 0, TAU); q.fill();
            q.strokeStyle = pal.tief; q.lineWidth = 0.05 * e; q.lineCap = "round";
            q.beginPath(); q.moveTo(0, u); q.lineTo(-0.03 * e, u + 0.2 * e); q.moveTo(0, u); q.lineTo(-0.1 * e, u + 0.12 * e); q.stroke();
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => {
            // Vor der Bühne fällt das Dach ab: Ziegelreihen.
            malT(q);
            const u = view.unten + 0.2;
            q.fillStyle = pal.wasser; q.fillRect(-L, -u, 2 * L, u - 0.05);
            q.strokeStyle = pal.linie; q.globalAlpha = 0.4;
            let z = 0;
            for (let y = -0.12; y > -u; z += 1) {
              const b = 0.24 + z * 0.045;
              q.lineWidth = 0.018 + z * 0.002;
              q.beginPath();
              for (let x = -Math.ceil(L / b) * b + (z % 2) * b * 0.5; x < L; x += b) { q.moveTo(x, y); q.quadraticCurveTo(x + b / 2, y - b * 0.95, x + b, y); }
              q.stroke();
              y -= b * 0.55;
            }
            q.globalAlpha = 1;
          },
          ...beide(q, "dach"), ...vorn(q, "dach"),
          ...koernen(q),
        ],
      };
    }
    if (i === 3) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => {
            // Sonnenstrahlen über das ganze Blatt.
            malT(q);
            q.fillStyle = pal.fern;
            q.globalAlpha = 0.75;
            for (let k = 0; k < 18; k += 1) { const a = (k / 18) * TAU + 0.09, b = TAU / 72; q.beginPath(); q.moveTo(0, sy); q.lineTo(Math.cos(a - b) * 20, sy + Math.sin(a - b) * 20); q.lineTo(Math.cos(a + b) * 20, sy + Math.sin(a + b) * 20); q.closePath(); q.fill(); }
            q.globalAlpha = 1;
          },
          () => { malT(q); scheibe(q, pal, r, { ring: pal.tief }); },
          () => {
            malT(q);
            berge(q, hT * 0.42, 0.55, "#f3931c", 1.3, -1, 30);
            berge(q, hT * 0.27, 0.42, "#e4731a", 4.1, -1, 34);
            berge(q, hT * 0.13, 0.3, pal.bau, 7.7, -1, 38);
            const y = hT - 0.3;
            bau(q, 0, 1.9 * e, y + 1.7 * e, "zinne", pal.bau, pal.tief, "", r, e);
            for (const d of [-1, 1]) bau(q, d * 1.2 * e, 0.72 * e, y + 2.3 * e, "zinne", pal.tief, pal.tief, pal.scheibe, r, e);
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => {
            // Die Mauer vor der Bühne: Quader, unten Wolken.
            malT(q);
            const u = view.unten + 0.2;
            q.fillStyle = pal.boden; q.fillRect(-L, -u, 2 * L, u - 0.15);
            q.strokeStyle = pal.tief; q.lineWidth = 0.025; q.globalAlpha = 0.55;
            for (let y = -0.15, z = 0; y > -u; y -= 0.34, z += 1) {
              q.beginPath(); q.moveTo(-L, y); q.lineTo(L, y);
              for (let x = -L + (z % 2) * 0.35; x < L; x += 0.7) { q.moveTo(x, y); q.lineTo(x, y - 0.34); }
              q.stroke();
            }
            q.globalAlpha = 1;
            for (let k = 0; k < 3; k += 1) pinsel(q, [-L, -u + 0.15 + k * 0.3, -L * 0.3, -u + 0.35 + k * 0.28, L * 0.3, -u + 0.12 + k * 0.3, L, -u + 0.3 + k * 0.3], 0.5 - k * 0.13, k % 2 ? pal.papier : pal.scheibe, r, 20, 0.5);
          },
          ...beide(q, "mauer"), ...vorn(q, "mauer"),
          ...koernen(q),
        ],
      };
    }
    if (i === 4) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => { malT(q); scheibe(q, pal, r, { ring: pal.bau, ringA: 0.9 }); },
          () => {
            // Berge wie mit nassem Pinsel: oben dunkel, unten im Nebel.
            malT(q);
            for (const [y, h, f, s] of [[hT * 0.74, 0.9, "#c4d5d2", 2.2], [hT * 0.5, 0.75, "#a9c1c1", 5.3], [hT * 0.28, 0.5, "#8aa8ab", 8.8]]) {
              const gr = q.createLinearGradient(0, y + h, 0, y - 1.7);
              gr.addColorStop(0, f); gr.addColorStop(0.45, f); gr.addColorStop(1, "rgba(223,233,228,0)");
              berge(q, y, h, gr, s, y - 1.7, 40, 1.5);
            }
            for (const d of [-1, 1]) for (let k = 0; k < 7; k += 1) { const x = d * (view.xE * 0.9 + r() * (L - view.xE * 0.7)); zypresse(q, x, hT * 0.16 + r() * 0.2, 0.7 + r() * 0.9, k % 2 ? "#7d9da1" : "#5f8288", r); }
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => { malT(q); wasser(q, pal, r, "#ffffff"); },
          ...beide(q, "steg"), ...vorn(q, "steg", "haus"),
          () => { malT(q); for (const d of [-1, 1]) { schilf(q, d * (halb - 0.25), -view.unten - 0.1, 13, view.unten * 0.95 + 0.4, pal.tusche, r); if (!view.hoch) schilf(q, d * (halb - 1.2), -view.unten - 0.1, 9, view.unten * 0.7, pal.tief, r); } },
          ...koernen(q),
        ],
      };
    }
    return {
      A: (q) => [
        ...papier(q, pal, r),
        () => {
          malT(q);
          for (let k = 0; k < 4; k += 1) { const y = lerp(0, oben, (k + r()) / 4); pinsel(q, [-L, y, -L * 0.3, y + 0.4, L * 0.4, y - 0.3, L, y + 0.2], 0.9, pal.fern, r, 26, 0.6); }
          scheibe(q, pal, r, { ring: pal.tusche, unten: true });
        },
        ...koernen(q),
      ],
      B: (q) => [
        () => {
          malT(q);
          const u = view.unten + 0.2;
          for (let k = 0; k < 4; k += 1) pinsel(q, [-L, -0.6 - k * u * 0.24, 0, -0.75 - k * u * 0.24, L, -0.55 - k * u * 0.24], u * 0.3, k % 2 ? pal.bau : pal.tief, r, 24, 0.4);
        },
        ...beide(q, "zug"), ...vorn(q, "zug"),
        ...koernen(q),
      ],
    };
  }

  // Die gemalten Blätter: das aktuelle und das nächste. a, b wie oben; c ist
  // die Bühne, auf die die Kleckse kommen (eine Kopie von b).
  const blaetter = new Map();
  let arbeit = null;             // c, für das Blatt arbeitNr
  let arbeitNr = -1;
  function blaetterLeeren() { blaetter.clear(); arbeit = null; arbeitNr = -1; }
  function blattAnlegen(nr) {
    const k = nr % BLAETTER.length;
    if (blaetter.has(k)) return blaetter.get(k);
    const w = view.W + 2 * view.rand, h = view.H;
    const bl = { k, a: leinwand(w, h), b: leinwand(w, h), schritte: null, fertig: false };
    const plan = blattPlan(k);
    bl.schritte = [...plan.A(bl.a.getContext("2d", { alpha: false })), ...plan.B(bl.b.getContext("2d"))];
    blaetter.set(k, bl);
    return bl;
  }
  function blattWeiter(bl, budget) {
    const t0 = performance.now();
    while (bl.schritte.length) {
      bl.schritte.shift()();
      if (performance.now() - t0 > budget) break;
    }
    if (!bl.schritte.length) bl.fertig = true;
  }
  // Das Blatt nr fertig malen (falls nötig) und frisch auflegen.
  function blattAuflegen(nr) {
    const k = nr % BLAETTER.length;
    const bl = blattAnlegen(nr);
    if (!bl.fertig) blattWeiter(bl, 1e9);
    if (!arbeit) arbeit = leinwand(view.W + 2 * view.rand, view.H);
    const q = arbeit.getContext("2d");
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.globalCompositeOperation = "copy";
    q.drawImage(bl.b, 0, 0);
    q.globalCompositeOperation = "source-over";
    arbeitNr = nr;
    // Mehr als zwei Blätter braucht es nie zugleich (Blatt 0 für den Neustart
    // zählt mit).
    for (const j of [...blaetter.keys()]) if (j !== k && j !== (k + 1) % BLAETTER.length && j !== 0) blaetter.delete(j);
  }
  // Nebenher das nächste Blatt weitermalen: in jedem dritten Bild ein
  // kleiner Schritt, nie während eines Wechsels.
  let vorausBild = 0;
  function voraus() {
    vorausBild += 1;
    if (vorausBild % 3 || state.endet || state.phase === "ende") return;
    if (state.zeit < 1.2 || (state.S.bogen && state.S.ms / 1000 - state.S.W.bogen[state.S.bogen].t0 < 1)) return;
    const bl = blattAnlegen(state.blatt + 1);
    if (!bl.fertig) blattWeiter(bl, 0);
  }

  // ---------------------------------------------------------------------------
  // Die Figuren: ein Gerippe aus Winkeln, darüber Tusche
  // ---------------------------------------------------------------------------
  // Eine Haltung: 0 Hüfte vor (m), 1 wie hoch er springt (0: die Füsse stehen am Boden),
  // dann Winkel: 2 Rumpf nach vorn, 3 Kopf, 4 Arm vorn (0 hängt, 90 zeigt nach
  // vorn), 5 Ellbogen, 6 Arm hinten, 7 Ellbogen, 8 Bein vorn, 9 Knie (beugt
  // nach hinten), 10 Bein hinten, 11 Knie, 12 Klinge (0 waagrecht vor).
  const haltung = (hx, hy, ...grad) => Float32Array.from([hx, hy, ...grad.map((w) => (w * Math.PI) / 180)]);
  const H = {
    garde: haltung(0, 0, -5, 6, 52, 44, -112, -66, 40, 46, -32, 16, 9),
    garde2: haltung(0, 0, -2, 4, 58, 34, -108, -72, 43, 50, -33, 18, 5),
    ausfall: haltung(0.1, 0, 27, -18, 90, 0, -76, -6, 80, 84, -58, 2, 0),
    hoch: haltung(0.05, 0, 12, -4, 116, -4, -70, -40, 62, 58, -44, 6, 12),
    hieb: haltung(0.08, 0, 32, -14, 72, 6, -120, -30, 70, 68, -52, 4, -22),
    tief: haltung(0.05, 0, 42, -30, 92, 2, -112, 6, 98, 104, -28, 84, 5),
    sprung: haltung(0.1, 0.2, 20, -12, 94, 0, -100, -30, 96, 60, -62, 40, 0),
    parade: haltung(0, 0, -10, 14, 132, 26, -96, -50, 46, 50, -36, 20, 112),
    parade2: haltung(0, 0, 8, -2, 118, 34, -120, -40, 50, 56, -40, 18, 74),
    fehl: haltung(0.12, 0, 60, -30, 58, -18, -150, 24, 72, 40, -56, 26, -46),
    offen: haltung(0.02, 0, 30, -6, 24, 10, -52, 30, 40, 46, -30, 34, -58),
    gruss: haltung(0, 0, -3, 2, 58, 104, -26, 16, 10, 6, -14, 4, 84),
    getroffen: haltung(-0.05, 0, -36, -22, 128, 26, -146, -30, 46, 40, -18, 44, 70),
    knie: haltung(0, 0, 14, 30, 24, 20, -20, 20, 84, 96, -6, 88, -40),
    holen: haltung(-0.04, 0, -14, 10, 118, 66, -70, -30, 34, 34, -36, 14, 150),
    wurf: haltung(-0.04, 0, -18, 12, 148, 60, 52, 10, 40, 26, -34, 12, 0),
    geworfen: haltung(0.05, 0, 26, -10, 84, -8, -60, -20, 60, 54, -44, 6, 0),
    schild: haltung(0, 0, 8, -2, 62, 40, -30, 60, 36, 40, -30, 18, 30),
    flug: haltung(0, 0, -30, -30, 140, 24, -150, -40, 74, 60, 26, 70, 60),
    kauern: haltung(0, 0, 46, 24, 60, 70, -20, 70, 112, 118, 96, 122, 30),
  };
  const mischen = (aus, a, b, k) => { for (let i = 0; i < 13; i += 1) aus[i] = a[i] + (b[i] - a[i]) * k; return aus; };
  const nach = (aus, ziel, k) => { for (let i = 0; i < 13; i += 1) aus[i] += (ziel[i] - aus[i]) * k; return aus; };
  const P1 = new Float32Array(13), P2 = new Float32Array(13);
  const G = Math.PI / 180;
  // Laufen: phi ist, wie weit er im Schritt ist, vor wie sehr er sich vorlegt.
  function laufen(aus, phi, vor, stark) {
    const s = Math.sin(phi), c = Math.cos(phi);
    aus[0] = 0; aus[1] = 0;
    aus[2] = (8 + vor) * G; aus[3] = (-4 - vor * 0.5) * G;
    aus[4] = (44 - 10 * s) * G; aus[5] = 62 * G;
    aus[6] = (-24 + 34 * s * stark) * G; aus[7] = (50 + 14 * s) * G;
    aus[8] = (12 + 40 * s * stark) * G; aus[9] = (12 + 62 * Math.max(0, c) * stark) * G;
    aus[10] = (12 - 40 * s * stark) * G; aus[11] = (12 + 62 * Math.max(0, -c) * stark) * G;
    aus[12] = (38 + 6 * s) * G;
    return aus;
  }

  // Was die Arten unterscheidet. gross/breit: der Körper; hut, feder, klinge.
  const TYP = {
    held: { gross: 1.04, breit: 1, hut: "krempe", feder: "gross", klinge: 1.02, schaerpe: true, spitzbart: true },
    // Der Gegner in der Bestenliste: derselbe Fechter in einer einzigen Farbe.
    r: { gross: 1.04, breit: 1, hut: "krempe", feder: "gross", klinge: 1.02, umhang: 0.95 },
    g: { gross: 0.98, breit: 1, hut: "krempe", feder: "klein", klinge: 0.82, rock: true },
    h: { gross: 1.16, breit: 1.28, hut: "krempe", feder: "busch", klinge: 0.86, schaerpe: true, schultern: true, umhang: 0.62 },
    m: { gross: 1.05, breit: 1.05, hut: "schlapp", klinge: 0.8, mantel: true },
    w: { gross: 1, breit: 0.92, hut: "tuch", bandelier: true, klinge: 0 },
    s: { gross: 1.08, breit: 1.18, hut: "helm", schild: true, klinge: 0.7, rock: true },
    l: { gross: 0.96, breit: 0.88, hut: "zopf", klinge: 0.78, fahne: true },
    d: { gross: 1.2, breit: 1.1, hut: "krempe", feder: "doppel", klinge: 1.02, umhang: 1.05, schultern: true, schaerpe: true, spitzbart: true },
  };

  // Umriss: Ist eine Farbe gesetzt, wird alles in ihr und etwas dicker gemalt –
  // so leuchtet, wer in Reichweite ist.
  let umriss = null, umrissDick = 0.09;
  function fuell(q, farbe) {
    if (umriss) {
      q.fillStyle = umriss; q.strokeStyle = umriss; q.lineWidth = umrissDick; q.lineJoin = "round";
      q.fill(); q.stroke();
    } else { q.fillStyle = farbe; q.fill(); }
  }
  function glied(q, x1, y1, r1, x2, y2, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    q.moveTo(x1 + Math.cos(a + Math.PI / 2) * r1, y1 + Math.sin(a + Math.PI / 2) * r1);
    q.arc(x1, y1, r1, a + Math.PI / 2, a + Math.PI * 1.5);
    q.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
    q.closePath();
  }
  // Eine Feder: geschwungen, mit Kerben an der Unterseite.
  function feder(q, x, y, w0, len, breite, bieg, farbe) {
    const n = 8;
    q.beginPath();
    let X = x, Y = y, w = w0;
    const st = len / n;
    q.moveTo(X, Y);
    for (let i = 1; i <= n; i += 1) {
      w += bieg / n;
      X += Math.cos(w) * st; Y += Math.sin(w) * st;
      const u = i / n, b = breite * Math.sin(Math.PI * Math.pow(u, 0.65)) + 0.004;
      q.lineTo(X - Math.sin(w) * b, Y + Math.cos(w) * b);
    }
    for (let i = n; i >= 1; i -= 1) {
      const u = i / n, b = breite * Math.sin(Math.PI * Math.pow(u, 0.65)) * (i % 2 ? 1.05 : 0.6) + 0.004;
      q.lineTo(X + Math.sin(w) * b, Y - Math.cos(w) * b);
      X -= Math.cos(w) * st; Y -= Math.sin(w) * st;
      w -= bieg / n;
    }
    q.closePath();
    fuell(q, farbe);
  }

  // Wo die Schulter und die Klingenspitze der zuletzt gemalten Figur sind.
  const gelenk = { sx: 0, sy: 0, hx: 0, hy: 0, kx: 0, ky: 0, mx: 0, my: 0 };

  // Eine Figur, nach +x gewandt, der Boden bei y = 0. F: tusche, hell, akz
  // (ihre Farbe), akz2 (dunkler). o: wehen (0…1, wie schnell sie ist), ohneHut,
  // ohneKlinge, auf (Schild 0 zu … 1 offen), messer (hält eins).
  function figur(q, art, P, F, t, o) {
    const T = TYP[art], b = T.breit, tusche = F.tusche;
    const wehen = o.wehen || 0;
    const L1 = 0.46, L2 = 0.45;
    const kvx = L1 * Math.sin(P[8]), kvy = -L1 * Math.cos(P[8]), wv = P[8] - P[9];
    const khx = L1 * Math.sin(P[10]), khy = -L1 * Math.cos(P[10]), wh = P[10] - P[11];
    const fvx = kvx + L2 * Math.sin(wv), fvy = kvy - L2 * Math.cos(wv);
    const fhx = khx + L2 * Math.sin(wh), fhy = khy - L2 * Math.cos(wh);
    const hx = P[0], hy = 0.055 - Math.min(fvy, fhy) + P[1];
    const sr = Math.sin(P[2]), cr = Math.cos(P[2]);
    const nx = hx + 0.56 * sr, ny = hy + 0.56 * cr;          // Hals
    const sx = hx + 0.47 * sr, sy = hy + 0.47 * cr;          // Schultern
    gelenk.sx = sx; gelenk.sy = sy; gelenk.hx = hx; gelenk.hy = hy;
    const arm = (w, e, r) => { const ex = sx + 0.29 * Math.sin(w), ey = sy - 0.29 * Math.cos(w); return [ex, ey, ex + 0.27 * Math.sin(w + e), ey - 0.27 * Math.cos(w + e), r]; };
    const stiefel = (fx, fy, w, kx, ky) => {
      const r = hy + fy < 0.13 ? 0 : clamp(w * 0.75, -1.2, 0.5);
      glied(q, hx + fx, hy + fy, 0.05, hx + fx + 0.15 * Math.cos(r), hy + fy - 0.022 + 0.15 * Math.sin(r), 0.03);
      glied(q, hx + lerp(kx, fx, 0.12), hy + lerp(ky, fy, 0.12), 0.088 * b, hx + lerp(kx, fx, 0.4), hy + lerp(ky, fy, 0.4), 0.056);
    };

    // Der Umhang der Gegner weht hinter ihnen.
    if (T.umhang) umhangMalen(q, sx, sy, T.umhang, wehen, t, F, b);
    // Hinten: Arm und Bein.
    const [ex2, ey2, hx2, hy2] = arm(P[6], P[7]);
    q.beginPath();
    glied(q, sx - 0.02, sy, 0.068 * b, ex2, ey2, 0.05);
    glied(q, ex2, ey2, 0.05, hx2, hy2, 0.036);
    glied(q, hx, hy, 0.098 * b, hx + khx, hy + khy, 0.066);
    glied(q, hx + khx, hy + khy, 0.062, hx + fhx, hy + fhy, 0.044);
    stiefel(fhx, fhy, wh, khx, khy);
    fuell(q, tusche);
    q.beginPath();
    glied(q, lerp(ex2, hx2, 0.6), lerp(ey2, hy2, 0.6), 0.055, lerp(ex2, hx2, 0.82), lerp(ey2, hy2, 0.82), 0.042);
    fuell(q, F.hell);
    // Vorn: das Bein, der Rumpf mit Schössen.
    q.beginPath();
    glied(q, hx, hy, 0.1 * b, hx + kvx, hy + kvy, 0.068);
    glied(q, hx + kvx, hy + kvy, 0.064, hx + fvx, hy + fvy, 0.045);
    stiefel(fvx, fvy, wv, kvx, kvy);
    fuell(q, tusche);
    q.save();
    q.translate(hx, hy);
    q.rotate(-P[2]);
    const wipp = 0.02 * Math.sin(t * 9 + hx);
    q.beginPath();
    q.moveTo(-0.1 * b, 0.02);
    q.quadraticCurveTo(-0.15 * b, 0.26, -0.135 * b, 0.42);
    q.quadraticCurveTo(-0.1 * b, 0.52, -0.045, 0.57);
    q.lineTo(0.05, 0.57);
    q.quadraticCurveTo(0.15 * b, 0.48, 0.15 * b, 0.36);
    q.quadraticCurveTo(0.13 * b, 0.16, 0.1 * b, 0.02);
    q.lineTo(0.19 * b + wipp, -0.17);
    q.quadraticCurveTo(0.02, -0.12, -0.05, -0.15);
    q.lineTo((-0.2 - 0.1 * wehen) * b - wipp, -0.16 + 0.05 * wehen);
    q.closePath();
    fuell(q, tusche);
    if (T.rock) {
      // Der Waffenrock in seiner Farbe, mit einem hellen Streifen.
      q.beginPath();
      q.moveTo(-0.075 * b, 0.47); q.lineTo(0.08 * b, 0.47); q.quadraticCurveTo(0.13 * b, 0.25, 0.1 * b, 0.02);
      q.lineTo(0.15 * b + wipp, -0.18); q.lineTo((-0.13 - 0.12 * wehen) * b, -0.18 + 0.03 * wehen); q.quadraticCurveTo(-0.09 * b, 0.2, -0.075 * b, 0.47);
      fuell(q, F.akz);
      if (!umriss) { q.beginPath(); q.rect(-0.03 * b, 0.2, 0.085 * b, 0.035); q.rect(-0.005 * b, 0.12, 0.035 * b, 0.19); q.rect(-0.1 * b, 0.0, 0.2 * b, 0.032); fuell(q, F.hell); }
    }
    if (T.schaerpe || T.bandelier) {
      q.beginPath();
      q.moveTo(-0.12 * b, 0.46); q.lineTo(-0.06 * b, 0.52); q.lineTo(0.13 * b, 0.1); q.lineTo(0.1 * b, 0.03);
      q.closePath();
      fuell(q, F.akz);
      if (T.bandelier && !umriss) { q.beginPath(); for (let i = 0; i < 3; i += 1) q.rect(-0.06 * b + i * 0.05, 0.36 - i * 0.11, 0.022, 0.1); fuell(q, F.hell); }
    }
    if (T.schaerpe) { q.beginPath(); q.moveTo(-0.11 * b, 0.05); q.lineTo(-0.1 * b, -0.02); q.lineTo((-0.26 - 0.16 * wehen) * b, -0.2 + 0.16 * wehen + wipp); q.lineTo((-0.17 - 0.16 * wehen) * b, -0.24 + 0.16 * wehen - wipp); q.closePath(); fuell(q, F.akz); }
    // Der Kragen.
    q.beginPath(); q.moveTo(-0.085, 0.53); q.lineTo(-0.04, 0.6); q.lineTo(0.06, 0.6); q.lineTo(0.12, 0.5); q.lineTo(0.02, 0.535); q.closePath();
    fuell(q, F.hell);
    q.restore();
    if (T.fahne) {
      // Der Läufer zieht seine Schärpe wie eine Fahne nach.
      const l = 0.35 + 0.75 * wehen;
      q.beginPath(); q.moveTo(hx - 0.07, hy + 0.1); q.lineTo(hx - 0.05, hy + 0.01);
      q.quadraticCurveTo(hx - l * 0.6, hy - 0.12 + 0.07 * Math.sin(t * 13), hx - l, hy + 0.02 + 0.08 * Math.sin(t * 15 + 1));
      q.lineTo(hx - l * 0.93, hy + 0.12 + 0.08 * Math.sin(t * 15 + 1));
      q.quadraticCurveTo(hx - l * 0.55, hy + 0.02 + 0.07 * Math.sin(t * 13), hx - 0.07, hy + 0.1);
      fuell(q, F.akz);
    }

    // Der Kopf und was darauf sitzt.
    q.save();
    q.translate(nx, ny);
    q.rotate(-(P[2] * 0.35 + P[3]));
    q.translate(0.015, 0.125);
    if (T.hut !== "helm" && T.hut !== "tuch") {
      // Das Haar fällt auf den Kragen.
      q.beginPath(); q.moveTo(0.02, 0.08); q.quadraticCurveTo(-0.17, 0.1, -0.15 - 0.03 * wehen, -0.06); q.quadraticCurveTo(-0.17 - 0.07 * wehen, -0.13, -0.1 - 0.05 * wehen, -0.17); q.quadraticCurveTo(-0.02, -0.15, 0.0, -0.05); q.closePath();
      fuell(q, tusche);
    }
    q.beginPath();
    q.arc(0, 0, 0.102, 0, TAU);
    q.moveTo(0.085, 0.045); q.lineTo(0.148, -0.008); q.lineTo(0.09, -0.03); q.closePath();
    if (T.spitzbart) { q.moveTo(0.02, -0.08); q.lineTo(0.105, -0.055); q.lineTo(0.082, -0.165); q.closePath(); }
    fuell(q, tusche);
    if (!umriss) { q.beginPath(); q.moveTo(0.04, 0.012); q.lineTo(0.088, 0.02); q.lineTo(0.084, 0.0); q.closePath(); fuell(q, F.hell); }
    if (!o.ohneHut) hutMalen(q, T, F, t, wehen);
    q.restore();
    if (T.schultern) { q.beginPath(); q.ellipse(sx, sy + 0.03, 0.13 * b, 0.055, -P[2], 0, TAU); fuell(q, F.akz); }

    // Der Mantel hüllt ihn ein, nur Kopf und Klinge schauen heraus.
    if (T.mantel) {
      const w = wehen, r1 = 0.035 * Math.sin(t * 8), r2 = 0.04 * Math.sin(t * 8 + 2);
      q.beginPath();
      q.moveTo(nx + 0.09, ny - 0.02);
      q.quadraticCurveTo(sx + 0.2, sy - 0.2, hx + 0.24 - 0.05 * w, hy - 0.32 + r1);
      q.lineTo(hx + 0.1 - 0.1 * w, hy - 0.4 + r2); q.lineTo(hx - 0.02 - 0.12 * w, hy - 0.33 + r1); q.lineTo(hx - 0.18 - 0.22 * w, hy - 0.44 + 0.1 * w + r2);
      q.lineTo(hx - 0.34 - 0.34 * w, hy - 0.4 + 0.22 * w + r1);
      q.quadraticCurveTo(hx - 0.3 - 0.12 * w, sy - 0.25, nx - 0.13, ny + 0.0);
      q.quadraticCurveTo(nx - 0.12, ny + 0.12, nx - 0.02, ny + 0.06);
      q.closePath();
      fuell(q, F.akz);
      if (!umriss) {
        q.beginPath(); q.moveTo(nx - 0.04, ny - 0.02); q.quadraticCurveTo(sx - 0.02, sy - 0.3, hx - 0.18 - 0.22 * w, hy - 0.44 + 0.1 * w + r2); q.lineTo(hx - 0.34 - 0.34 * w, hy - 0.4 + 0.22 * w + r1); q.quadraticCurveTo(hx - 0.3 - 0.12 * w, sy - 0.25, nx - 0.13, ny); q.closePath();
        fuell(q, F.akz2);
      }
    }

    // Der Arm vorn mit der Klinge.
    const [ex, ey, hx1, hy1] = arm(P[4], P[5]);
    const kl = P[12], ck = Math.cos(kl), sk = Math.sin(kl);
    gelenk.kx = hx1 + ck * T.klinge; gelenk.ky = hy1 + sk * T.klinge;
    if (T.klinge && !o.ohneKlinge) {
      q.lineCap = "round";
      if (umriss) { q.strokeStyle = umriss; q.lineWidth = 0.05 + umrissDick; q.beginPath(); q.moveTo(hx1, hy1); q.lineTo(gelenk.kx, gelenk.ky); q.stroke(); }
      else {
        q.beginPath();
        q.moveTo(hx1 - sk * 0.03, hy1 + ck * 0.03); q.lineTo(gelenk.kx, gelenk.ky); q.lineTo(hx1 + sk * 0.03, hy1 - ck * 0.03); q.closePath();
        q.fillStyle = tusche; q.fill();
        q.strokeStyle = F.stahl || F.hell; q.lineWidth = 0.02; q.beginPath(); q.moveTo(hx1 + ck * 0.12, hy1 + sk * 0.12); q.lineTo(hx1 + ck * T.klinge * 0.95, hy1 + sk * T.klinge * 0.95); q.stroke();
        // Der Korb.
        q.fillStyle = tusche;
        q.beginPath(); q.ellipse(hx1 + ck * 0.055, hy1 + sk * 0.055, 0.032, 0.088, kl, 0, TAU); q.fill();
      }
    }
    gelenk.mx = hx1; gelenk.my = hy1;
    if (o.messer) {
      if (umriss) messerMalen(q, hx1, hy1, 1.9, F);
      else messerGrell(q, hx1, hy1, 1.9, 1.35);
    }
    q.beginPath();
    glied(q, sx, sy, 0.076 * b, ex, ey, 0.056);
    glied(q, ex, ey, 0.056, hx1, hy1, 0.038);
    q.moveTo(hx1 + 0.045, hy1); q.arc(hx1, hy1, 0.045, 0, TAU);
    fuell(q, tusche);
    q.beginPath();
    glied(q, lerp(ex, hx1, 0.55), lerp(ey, hy1, 0.55), 0.064, lerp(ex, hx1, 0.8), lerp(ey, hy1, 0.8), 0.045);
    fuell(q, F.hell);
    if (T.schild) {
      const a = o.auf || 0;
      q.save();
      q.translate(lerp(sx + 0.36, hx - 0.05, a), lerp(sy - 0.2, hy + 0.12, a));
      q.rotate(lerp(-0.05, 0.9, a));
      const schildPfad = (k) => { q.beginPath(); q.moveTo(-0.13 * k, 0.4 * k); q.quadraticCurveTo(0.09 * k, 0.5 * k, 0.17 * k, 0.32 * k); q.quadraticCurveTo(0.23 * k, -0.1 * k, 0.02 * k, -0.55 * k); q.quadraticCurveTo(-0.2 * k, -0.15 * k, -0.13 * k, 0.4 * k); };
      schildPfad(1.12); fuell(q, tusche);
      if (!umriss) {
        schildPfad(0.93); fuell(q, F.akz);
        q.beginPath(); q.moveTo(0.0, 0.33); q.lineTo(0.045, 0.33); q.lineTo(0.035, 0.1); q.lineTo(0.15, 0.1); q.lineTo(0.15, 0.03); q.lineTo(0.033, 0.03); q.lineTo(0.015, -0.33); q.lineTo(-0.02, 0.03); q.lineTo(-0.11, 0.03); q.lineTo(-0.11, 0.1); q.lineTo(-0.01, 0.1); q.closePath(); fuell(q, F.hell);
      }
      q.restore();
    }
  }

  function hutMalen(q, T, F, t, wehen) {
    const w = Math.sin(t * 5.3) * 0.05 + Math.sin(t * 11) * 0.04 * wehen;
    if (T.hut === "krempe" || T.hut === "schlapp") {
      const sch = T.hut === "schlapp";
      q.save();
      q.translate(-0.005, 0.045);
      if (T.feder === "gross") { feder(q, -0.03, 0.1, 2.35 + w, 0.58 + 0.06 * wehen, 0.075, 1.3 - 0.45 * wehen, F.akz); }
      else if (T.feder === "klein") { feder(q, -0.04, 0.1, 2.0 + w, 0.36, 0.05, 1.15 - 0.4 * wehen, F.akz); }
      else if (T.feder === "busch") {
        feder(q, 0.05, 0.12, 1.55 + w * 0.6, 0.5, 0.1, 1.0, F.akz);
        feder(q, -0.02, 0.12, 1.95 + w, 0.62, 0.11, 1.3 - 0.3 * wehen, F.akz);
        feder(q, -0.07, 0.1, 2.5 + w * 1.2, 0.56, 0.095, 1.3 - 0.4 * wehen, F.akz);
      } else if (T.feder === "doppel") {
        feder(q, -0.01, 0.12, 2.0 + w, 0.7, 0.085, 1.5 - 0.4 * wehen, F.akz);
        feder(q, -0.06, 0.1, 2.6 + w * 1.2, 0.62, 0.075, 1.4 - 0.4 * wehen, F.hell);
      }
      q.beginPath();
      if (sch) {
        q.moveTo(-0.32, -0.03); q.quadraticCurveTo(-0.2, 0.05, -0.12, 0.06); q.quadraticCurveTo(-0.1, 0.17, 0.0, 0.18); q.quadraticCurveTo(0.09, 0.17, 0.11, 0.06);
        q.quadraticCurveTo(0.2, 0.03, 0.28, -0.06); q.quadraticCurveTo(0.1, -0.01, -0.02, 0.0); q.quadraticCurveTo(-0.2, -0.01, -0.32, -0.03);
      } else {
        q.moveTo(-0.32, 0.12); q.quadraticCurveTo(-0.21, 0.03, -0.12, 0.06); q.lineTo(-0.1, 0.18); q.quadraticCurveTo(-0.01, 0.235, 0.085, 0.175); q.lineTo(0.115, 0.055);
        q.quadraticCurveTo(0.2, 0.05, 0.29, 0.0); q.quadraticCurveTo(0.14, -0.015, 0.0, -0.01); q.quadraticCurveTo(-0.2, -0.02, -0.32, 0.12);
      }
      q.closePath();
      fuell(q, F.tusche);
      if (!umriss) { q.beginPath(); q.moveTo(-0.117, 0.075); q.lineTo(-0.11, 0.11); q.quadraticCurveTo(0, 0.125, 0.098, 0.105); q.lineTo(0.106, 0.07); q.quadraticCurveTo(0, 0.088, -0.117, 0.075); fuell(q, F.akz); }
      q.restore();
    } else if (T.hut === "tuch") {
      q.beginPath(); q.moveTo(0.1, 0.025); q.quadraticCurveTo(0.1, 0.12, 0.0, 0.125); q.quadraticCurveTo(-0.12, 0.11, -0.112, 0.0); q.closePath(); fuell(q, F.akz);
      for (const k of [0, 1]) { q.beginPath(); q.moveTo(-0.1, 0.05); q.quadraticCurveTo(-0.22, 0.05 + w - k * 0.06, -0.33 - 0.05 * wehen, -0.06 - k * 0.09 + w * 2 + 0.1 * wehen); q.lineTo(-0.27, -0.09 - k * 0.09 + w * 2 + 0.08 * wehen); q.quadraticCurveTo(-0.18, -0.02 - k * 0.05, -0.1, 0.0); q.closePath(); fuell(q, F.akz); }
    } else if (T.hut === "helm") {
      q.beginPath(); q.moveTo(-0.24, 0.03); q.quadraticCurveTo(-0.14, 0.05, -0.12, 0.06); q.quadraticCurveTo(-0.1, 0.2, 0.0, 0.2); q.quadraticCurveTo(0.1, 0.2, 0.12, 0.05); q.quadraticCurveTo(0.17, 0.05, 0.25, 0.09); q.quadraticCurveTo(0.13, -0.01, 0.0, 0.0); q.quadraticCurveTo(-0.14, -0.01, -0.24, 0.03); q.closePath(); fuell(q, F.tusche);
      q.beginPath(); q.moveTo(-0.13, 0.14); q.quadraticCurveTo(-0.08, 0.33, 0.06, 0.27); q.quadraticCurveTo(0.12, 0.24, 0.1, 0.17); q.quadraticCurveTo(0.0, 0.24, -0.13, 0.14); fuell(q, F.akz);
    } else if (T.hut === "zopf") {
      q.beginPath(); q.moveTo(0.1, 0.03); q.quadraticCurveTo(0.09, 0.13, -0.01, 0.125); q.quadraticCurveTo(-0.13, 0.12, -0.12, 0.0); q.closePath(); fuell(q, F.tusche);
      q.beginPath(); q.moveTo(-0.09, 0.09); q.quadraticCurveTo(-0.28, 0.12 + w * 2, -0.42 - 0.08 * wehen, 0.02 + w * 3 + 0.05 * wehen); q.quadraticCurveTo(-0.26, 0.0 + w, -0.1, 0.02); q.closePath(); fuell(q, F.akz);
      q.beginPath(); q.moveTo(0.104, 0.045); q.lineTo(-0.115, 0.06); q.lineTo(-0.115, 0.025); q.lineTo(0.106, 0.01); q.closePath(); fuell(q, F.akz);
    }
  }

  function umhangMalen(q, sx, sy, len, wehen, t, F, b) {
    const w = 0.22 + 0.95 * wehen;
    const dx = -Math.sin(w), dy = -Math.cos(w), px = -dy, py = dx;     // px, py: quer, nach vorn-unten
    const r = (i) => 0.05 * Math.sin(t * 7 + i * 1.9);
    const X = sx + 0.02, Y = sy + 0.05;
    q.beginPath();
    q.moveTo(X + 0.06, Y);
    q.quadraticCurveTo(X + dx * len * 0.5 + px * 0.16, Y + dy * len * 0.5 + py * 0.16, X + dx * len + px * (0.2 + r(0)), Y + dy * len + py * (0.2 + r(0)));
    for (let i = 1; i <= 4; i += 1) { const u = lerp(0.2, -0.24, i / 4), l = len * (i % 2 ? 0.9 : 1.02) + r(i); q.lineTo(X + dx * l + px * u, Y + dy * l + py * u); }
    q.quadraticCurveTo(X + dx * len * 0.5 - px * 0.24 * b, Y + dy * len * 0.5 - py * 0.24 * b, X - 0.13 * b, Y + 0.03);
    q.closePath();
    fuell(q, F.akz2);
    if (!umriss) {
      q.beginPath();
      q.moveTo(X - 0.02, Y + 0.02);
      q.quadraticCurveTo(X + dx * len * 0.5 - px * 0.05, Y + dy * len * 0.5 - py * 0.05, X + dx * len - px * 0.02, Y + dy * len - py * 0.02);
      for (let i = 2; i <= 4; i += 1) { const u = lerp(0.2, -0.24, i / 4), l = len * (i % 2 ? 0.9 : 1.02) + r(i); q.lineTo(X + dx * l + px * u, Y + dy * l + py * u); }
      q.quadraticCurveTo(X + dx * len * 0.5 - px * 0.24 * b, Y + dy * len * 0.5 - py * 0.24 * b, X - 0.13 * b, Y + 0.03);
      q.closePath();
      fuell(q, F.akz);
    }
  }

  function messerMalen(q, x, y, w, F) {
    q.save(); q.translate(x, y); q.rotate(w);
    q.beginPath(); q.moveTo(0, 0.034); q.lineTo(0.26, 0.026); q.lineTo(0.36, 0); q.lineTo(0.26, -0.026); q.lineTo(0, -0.034); q.closePath();
    fuell(q, F.tusche);
    if (!umriss) { q.beginPath(); q.moveTo(0.02, 0.012); q.lineTo(0.31, 0.004); q.lineTo(0.02, -0.018); q.closePath(); fuell(q, F.hell); }
    q.beginPath(); q.rect(-0.03, -0.07, 0.035, 0.14); q.rect(-0.17, -0.03, 0.15, 0.06); fuell(q, F.akz);
    q.restore();
  }

  // Das Messer, das man sehen muss (in der erhobenen Hand und im Flug):
  // weisse Klinge, greller Griff, dunkler Rand – auf jedem Blatt gleich.
  const F_GRELL = { tusche: "#ffffff", hell: "#dfffee", akz: GRELL };
  function messerGrell(q, x, y, w, gr, da = null) {
    q.save(); q.translate(x, y); q.rotate(w); q.scale(gr, gr);
    if (da) { umriss = da; umrissDick = 0.22; messerMalen(q, -0.1, 0, 0, F_GRELL); }
    umriss = GRELL_RAND; umrissDick = 0.1; messerMalen(q, -0.1, 0, 0, F_GRELL);
    umriss = null; messerMalen(q, -0.1, 0, 0, F_GRELL);
    q.restore();
  }

  // ---------------------------------------------------------------------------
  // Farben der Figuren je Blatt (einmal gerechnet)
  // ---------------------------------------------------------------------------
  function dunkler(hex, k) {
    const z = (i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0");
    return `#${z(1)}${z(3)}${z(5)}`;
  }
  const farbenLager = new Map();
  // art: held, g, h, … ; wie: "" normal, "negativ" auf dem umgekehrten Blatt.
  function farben(nr, art, wie = "") {
    const k = nr % BLAETTER.length;
    let je = farbenLager.get(k);
    if (!je) { je = {}; farbenLager.set(k, je); }
    const s = art + wie;
    if (je[s]) return je[s];
    const pal = BLAETTER[k];
    const akz = art === "held" ? pal.rot : farbeVon(art, pal);
    je[s] = wie === "negativ"
      ? { tusche: pal.nacht ? pal.papier : pal.hell, hell: pal.nacht ? pal.tusche : pal.tusche, akz: art === "held" ? (k === 5 ? pal.hell : pal.leucht) : pal.nacht ? pal.papier : pal.hell, akz2: pal.nacht ? pal.rand : pal.papier, stahl: pal.tusche }
      : { tusche: pal.tusche, hell: pal.hell, akz, akz2: art === "held" ? pal.rot2 : dunkler(akz, 0.62), stahl: pal.hell };
    return je[s];
  }

  // ---------------------------------------------------------------------------
  // Was beim Treffer fliegt: Kleckse, Striche, Zahlen, Wellen, Funken
  // ---------------------------------------------------------------------------
  const TEILE_N = 130;
  const teile = Array.from({ length: TEILE_N }, () => ({ x: 0, y: 0, vx: 0, vy: 0, leben: 0, max: 1, r: 0, farbe: "", g: 9 }));
  let teilZeiger = 0;
  function teil(x, y, vx, vy, leben, r, farbe, g9 = 9) {
    const p = teile[teilZeiger];
    teilZeiger = (teilZeiger + 1) % TEILE_N;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = leben; p.max = leben; p.r = r; p.farbe = farbe; p.g = g9;
  }
  function spritzen(x, y, dir, n, farbe, kraft = 1) {
    if (ruhig()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i += 1) {
      const a = (Math.random() - 0.35) * 1.9, v = (1.6 + Math.random() * 4.6) * kraft;
      teil(x, y, dir * Math.cos(a) * v, Math.sin(a) * v + 1.6, 0.35 + Math.random() * 0.45, 0.025 + Math.random() * 0.055, farbe);
    }
  }
  function funken(x, y, dir, n, farbe) {
    if (ruhig()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU, v = 2 + Math.random() * 4;
      teil(x, y, Math.cos(a) * v + dir * 1.5, Math.sin(a) * v + 1, 0.16 + Math.random() * 0.2, 0.018 + Math.random() * 0.02, farbe, 4);
    }
  }
  function klecks(x, y, r, dx, dy, farbe) {
    if (state.kleckse.length > 30) state.kleckse.shift();
    state.kleckse.push({ x, y, r, dx, dy, farbe, saat: Math.floor(Math.random() * 1e6), t0: state.zeit, blatt: state.blatt });
  }
  // Ein Farbklecks: ein Kern mit Fingern in Flugrichtung, dazu Tropfen.
  function klecksMalen(q, k, gr) {
    const h = (i) => hash01(k.saat * 0.013 + i * 1.7);
    const w = Math.atan2(k.dy, k.dx), R = k.r * gr;
    q.fillStyle = k.farbe;
    q.beginPath();
    const n = 26;
    for (let i = 0; i <= n; i += 1) {
      const j = i % n, a = (j / n) * TAU, vor = Math.cos(a - w);
      let r = R * (0.62 + 0.24 * h(j));
      if (j % 3 === 0) r += R * (0.2 + 0.95 * h(j + 40)) * Math.max(0.12, vor * 0.75 + 0.3);
      const X = k.x + Math.cos(a) * r, Y = k.y + Math.sin(a) * r;
      if (i) q.lineTo(X, Y); else q.moveTo(X, Y);
    }
    q.closePath();
    for (let i = 0; i < 17; i += 1) {
      const a = w + (h(i + 80) - 0.5) * 2.1, d = R * (0.95 + 1.75 * h(i + 110) ** 1.4), r = R * (0.03 + 0.12 * h(i + 140) ** 2);
      const X = k.x + Math.cos(a) * d, Y = k.y + Math.sin(a) * d;
      q.moveTo(X + r * 1.7, Y);
      q.ellipse(X, Y, r * (1.2 + h(i) * 0.9), r, a, 0, TAU);
    }
    q.fill();
    // Nass glänzt er: ein heller Fleck im Kern.
    q.fillStyle = "rgba(255,255,255,0.28)";
    q.beginPath();
    q.ellipse(k.x - R * 0.2, k.y + R * 0.26, R * 0.2, R * 0.09, 0.5, 0, TAU);
    q.fill();
  }
  function strich(x0, y0, x1, y1, breite, farbe, dauer = 0.16) {
    if (state.striche.length > 14) state.striche.shift();
    state.striche.push({ x0, y0, x1, y1, breite, farbe, dauer, t0: state.zeit });
  }
  function zahl(text, x, y, gross, farbe) {
    if (state.zahlen.length > 8) state.zahlen.shift();
    state.zahlen.push({ text, x, y, gross, farbe, t0: state.zeit });
  }
  function welle(x, y, r0, r1, dick, farbe, dauer = 0.35) {
    if (state.wellen.length > 8) state.wellen.shift();
    state.wellen.push({ x, y, r0, r1, dick, farbe, dauer, t0: state.zeit });
  }
  function ding(art, x, y, vx, vy, farbeArt) {
    if (state.dinge.length > 14) state.dinge.shift();
    state.dinge.push({ art, x, y, vx, vy, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 22, t0: state.zeit, von: farbeArt });
  }

  // ---------------------------------------------------------------------------
  // Wo ein Gegner steht – für Bild und Wirkung
  // ---------------------------------------------------------------------------
  // Füllt G1: x, y (m), c (Grösse), dir (wohin er schaut), s.
  const G1 = { x: 0, y: 0, c: 1, dir: 1, s: 0, w: 0 };
  function lageVon(f, t) {
    const s = kern.ort(f, t);
    G1.w = 0;
    if (f.stufe === 1 && f.art === "m" && t < f.landet) {
      const k = clamp((t - f.getroffen) / f.sprung, 0, 1);
      G1.x = lerp(-f.seite * f.sBei, f.seite * 1.42, k);
      G1.y = 4 * (2.05 + 0.0) * k * (1 - k);
      G1.c = 1; G1.dir = f.seite; G1.w = k; G1.s = Math.abs(G1.x);
      return G1;
    }
    const p = platz(f.art === "w" ? Math.max(f.stand, s) : Math.abs(s));
    G1.x = f.seite * p.x; G1.y = p.y; G1.c = p.c; G1.s = Math.abs(s);
    // Oben, wo die Treppe nach aussen schwingt, schaut er auch dorthin.
    G1.dir = f.art !== "w" && Math.abs(s) > weg.kehre ? f.seite : -f.seite;
    return G1;
  }
  // Das Messer im Flug: geradeaus vom Werfer auf seine Brust.
  const M1 = { x: 0, y: 0, c: 1 };
  function messerLage(f, t) {
    const s = kern.ort(f, t), p = platz(f.stand);
    const u = clamp((f.stand - s) / (f.stand - K.R), 0, 1);
    M1.x = f.seite * (s > K.R ? lerp(p.x, K.R, u) : s);
    M1.y = s > K.R ? lerp(p.y + 1.25 * p.c, 1.12, u) : 1.12;
    M1.c = lerp(p.c, 1, u);
    return M1;
  }

  // Einer fliegt davon: Hut und Degen gehen eigene Wege, er selbst stürzt
  // vor der Bühne in die Tiefe. halt: so lange steckt die Klinge.
  function fliegen(art, x, y, c, dir, seite, halt, hieb, kraft = 1) {
    if (state.flieger.length > 9) state.flieger.shift();
    state.flieger.push({
      art, x, y, c, dir, seite, t0: state.zeit + halt, halt, hieb, los: false, nass: false,
      vx: seite * (2.2 + Math.random() * 2.2) * kraft, vy: (4.2 + Math.random() * 1.9) * kraft, w: 0, dw: -seite * (5 + Math.random() * 7), kraft,
    });
  }
  function abheben(f) {
    f.los = true;
    const F = farbeVon(f.art, blattVon(state.blatt));
    const cy = f.y + 1.05 * f.c;
    spritzen(f.x, cy, f.seite, f.art === "d" ? 34 : 15, F, 0.9 + 0.4 * f.kraft);
    klecks(clamp(f.x + f.seite * (0.2 + Math.random() * 1.7), -view.halb + 0.3, view.halb - 0.3), cy + 0.1 + Math.random() * 1.9, (f.art === "h" ? 0.52 : f.art === "d" ? 1.05 : 0.36) * (0.85 + Math.random() * 0.4) * lerp(0.75, 1, f.c), f.seite, 0.55 + Math.random() * 0.4, dunkler(F, f.art === "g" ? 0.74 + Math.random() * 0.26 : 0.94 + Math.random() * 0.06));
    if (f.art !== "h" && f.art !== "w") ding("hut", f.x, f.y + 1.75 * f.c, f.seite * (0.8 + Math.random() * 2), 4 + Math.random() * 2.5, f.art);
    if (f.art === "s") ding("schild", f.x - f.seite * 0.3, f.y + 1, f.seite * 3, 4.5, f.art);
    if (f.art !== "w") ding("degen", f.x - f.seite * 0.4, f.y + 1.2, f.seite * (1 + Math.random() * 3), 4 + Math.random() * 3, f.art);
    ton("musketier.tinte", { laut: 0.42, hoehe: 0.8 + Math.random() * 0.4 }, 60);
  }

  // ---------------------------------------------------------------------------
  // Der Musketier
  // ---------------------------------------------------------------------------
  const heldP = Float32Array.from(H.garde);
  const STICHE = ["ausfall", "hoch", "ausfall", "tief", "sprung", "hieb"];
  let stichNr = 0;
  function stoss(seite, s, art = "") {
    const h = state.held;
    if (!art) { stichNr += 1; art = STICHE[Math.floor(hash01(stichNr * 1.37) * STICHE.length)]; }
    h.vonX = h.x;
    h.dir = seite;
    h.art = art;
    h.t0 = state.zeit;
    h.ziel = seite * clamp(s - 1.55, 0.02, 0.75);
    h.dauer = 0.13;
    ton("musketier.hieb", { laut: 0.3 }, 45);
  }

  // Der Umhang: eine Kette von Punkten, die an der Schulter hängt.
  const UM_N = 9, UM_L = 0.135;
  const um = { x: new Float32Array(UM_N), y: new Float32Array(UM_N), px: new Float32Array(UM_N), py: new Float32Array(UM_N), da: false, rest: 0 };
  function schulter(aus) {
    const P = heldP;
    const fv = -0.46 * Math.cos(P[8]) - 0.45 * Math.cos(P[8] - P[9]), fh = -0.46 * Math.cos(P[10]) - 0.45 * Math.cos(P[10] - P[11]);
    const hy = 0.055 - Math.min(fv, fh) + P[1];
    const gr = TYP.held.gross;
    aus.x = state.held.x + state.held.dir * (P[0] + 0.45 * Math.sin(P[2]) - 0.05) * gr;
    aus.y = (hy + 0.53 * Math.cos(P[2])) * gr;
    return aus;
  }
  const SCH = { x: 0, y: 0 };
  function umhangTakt(dt) {
    schulter(SCH);
    if (!um.da) {
      um.da = true;
      for (let i = 0; i < UM_N; i += 1) { um.x[i] = um.px[i] = SCH.x - state.held.dir * i * 0.05; um.y[i] = um.py[i] = SCH.y - i * UM_L * 0.93; }
    }
    um.rest = Math.min(um.rest + dt, 0.05);
    const h = 1 / 120;
    const t = state.zeit;
    while (um.rest >= h) {
      um.rest -= h;
      for (let i = 1; i < UM_N; i += 1) {
        const vx = (um.x[i] - um.px[i]) * 0.965, vy = (um.y[i] - um.py[i]) * 0.965;
        um.px[i] = um.x[i]; um.py[i] = um.y[i];
        const wind = -state.held.dir * (3.4 + 2.2 * Math.sin(t * 2.1 + i * 0.6) + 1.2 * Math.sin(t * 5.3 + i));
        um.x[i] += vx + wind * h * h;
        um.y[i] += vy + (-9 + 1.8 * Math.sin(t * 3.3 + i * 0.9)) * h * h;
      }
      um.x[0] = SCH.x; um.y[0] = SCH.y;
      for (let k = 0; k < 3; k += 1) {
        for (let i = 1; i < UM_N; i += 1) {
          const dx = um.x[i] - um.x[i - 1], dy = um.y[i] - um.y[i - 1], d = Math.hypot(dx, dy) || 1e-4;
          const f = (d - UM_L) / d;
          if (i === 1) { um.x[i] -= dx * f; um.y[i] -= dy * f; } else { um.x[i] -= dx * f * 0.5; um.y[i] -= dy * f * 0.5; um.x[i - 1] += dx * f * 0.5; um.y[i - 1] += dy * f * 0.5; }
          if (um.y[i] < 0.05) um.y[i] = 0.05;
        }
        // Er will hinter ihm herabhängen und bleibt nie vor dem Körper.
        for (let i = 1; i < UM_N; i += 1) {
          const w = 0.5 + 0.16 * Math.sin(t * 2.3 + i * 0.5);
          um.x[i] += (SCH.x - state.held.dir * i * UM_L * Math.sin(w) - um.x[i]) * 0.014;
          um.y[i] += (SCH.y - i * UM_L * Math.cos(w) - um.y[i]) * 0.014;
          const vor = (um.x[i] - SCH.x) * state.held.dir + 0.03 * i;
          if (vor > 0) um.x[i] -= state.held.dir * vor * 0.16;
        }
        // Stoff knickt nicht: Der übernächste Punkt bleibt auf Abstand.
        for (let i = 2; i < UM_N; i += 1) {
          const dx = um.x[i] - um.x[i - 2], dy = um.y[i] - um.y[i - 2], d = Math.hypot(dx, dy) || 1e-4;
          if (d < UM_L * 1.94) { const f = ((UM_L * 1.94 - d) / d) * 0.6; um.x[i] += dx * f; um.y[i] += dy * f; }
        }
        um.x[0] = SCH.x; um.y[0] = SCH.y;
      }
    }
  }
  const UX = new Float32Array(UM_N * 2 + 8), UY = new Float32Array(UM_N * 2 + 8);
  function umhangHeld(q, F) {
    const N = UM_N, d = state.held.dir;
    // Die Ränder: vorn (Seite des Körpers) schmal, hinten weit.
    for (let i = 0; i < N; i += 1) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
      let tx = um.x[b] - um.x[a], ty = um.y[b] - um.y[a];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const w = 0.07 + 0.25 * Math.pow(i / (N - 1), 0.75) + 0.03 * Math.sin(state.zeit * 6 + i * 0.9);
      const v = 0.08 + 0.08 * (i / (N - 1));
      UX[i] = um.x[i] + ty * d * w; UY[i] = um.y[i] - tx * d * w;
      UX[N + i] = um.x[i] - ty * d * v; UY[N + i] = um.y[i] + tx * d * v;
    }
    const ex = um.x[N - 1] - um.x[N - 3], ey = um.y[N - 1] - um.y[N - 3];
    const v = Math.min(1, Math.hypot(um.x[N - 1] - um.px[N - 1], um.y[N - 1] - um.py[N - 1]) * 22);
    const zungen = 5;
    q.beginPath();
    q.moveTo(UX[0], UY[0]);
    for (let i = 1; i < N; i += 1) q.lineTo(UX[i], UY[i]);
    // Der Saum läuft aus wie ein trockener Pinsel.
    for (let z = 0; z < zungen; z += 1) {
      const u0 = z / zungen, u1 = (z + 0.55) / zungen, u2 = (z + 1) / zungen;
      const lang = (0.35 + 0.9 * hash01(z * 3.1)) * (0.5 + 0.75 * v);
      const x0 = lerp(UX[N - 1], UX[2 * N - 1], u1), y0 = lerp(UY[N - 1], UY[2 * N - 1], u1);
      q.lineTo(x0 + ex * lang, y0 + ey * lang);
      if (z < zungen - 1) { const x2 = lerp(UX[N - 1], UX[2 * N - 1], u2), y2 = lerp(UY[N - 1], UY[2 * N - 1], u2); q.lineTo(x2 + ex * 0.05, y2 + ey * 0.05); }
      void u0;
    }
    for (let i = N - 1; i >= 0; i -= 1) q.lineTo(UX[N + i], UY[N + i]);
    q.closePath();
    fuell(q, F.akz);
    if (umriss) return;
    // Das Futter: die vordere Falte, dunkel.
    q.beginPath();
    q.moveTo(UX[N], UY[N]);
    for (let i = 1; i < N; i += 1) q.lineTo(UX[N + i], UY[N + i]);
    q.lineTo(lerp(UX[2 * N - 1], UX[N - 1], 0.35) + ex * 0.2, lerp(UY[2 * N - 1], UY[N - 1], 0.35) + ey * 0.2);
    for (let i = N - 1; i >= 0; i -= 1) q.lineTo(lerp(UX[N + i], UX[i], 0.3), lerp(UY[N + i], UY[i], 0.3));
    q.closePath();
    q.fillStyle = F.akz2; q.fill();
    // Falten.
    q.strokeStyle = F.akz2; q.lineWidth = 0.022; q.lineCap = "round";
    for (const u of [0.52, 0.76]) { q.beginPath(); for (let i = 2; i < N; i += 1) { const x = lerp(UX[N + i], UX[i], u), y = lerp(UY[N + i], UY[i], u); if (i === 2) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke(); }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Klang, Farbe, Wucht
  // ---------------------------------------------------------------------------
  function hinweis(art) {
    if (state.gezeigt.has(art) || (state.gesehen[art] || 0) >= 2) return false;
    state.gezeigt.add(art);
    state.gesehen[art] = (state.gesehen[art] || 0) + 1;
    if (state.phase === "spiel" && !state.autopilot) gesehenMerken(state.gesehen);
    return true;
  }
  const rucken = (x, y) => { if (!ruhig()) { state.ruckX = x; state.ruck = y; } };

  function ereignisse(S) {
    const pal = blattVon(state.blatt);
    const t = S.ms / 1000;
    for (const e of S.ereignis) {
      if (e.art === "stich") {
        const s = Math.abs(kern.ort(e.f, Math.max(t, e.f.stufe ? t : e.f.T)));
        stoss(e.seite, e.f.art === "w" ? 1.6 : s, e.f.art === "w" ? "hieb" : e.f.art === "h" && !e.f.stufe ? "hoch" : "");
      } else if (e.art === "treffer") {
        const f = e.f, nurSchlag = !e.fertig;
        state.serie += 1;
        klinge(state.serie, nurSchlag ? 0.8 : 1);
        const alteSeite = f.art === "m" && nurSchlag ? -f.seite : f.seite;
        const seite = e.seite;
        let x, y, c = 1;
        if (f.art === "w") { const m = messerLage(f, t); x = m.x; y = m.y; }
        else { x = alteSeite * e.s; y = 1.15; }
        const spitze = e.p === 2;
        const hx = state.held.x + seite * 0.35;
        strich(hx, 1.2, x + seite * (spitze ? 1.7 : 1.05), y + 0.05, spitze ? 0.2 : 0.12, spitze ? pal.gold : pal.nacht ? pal.tusche : pal.hell, spitze ? 0.2 : 0.15);
        funken(x, y, seite, spitze ? 9 : 5, spitze ? pal.gold : pal.nacht ? pal.tusche : pal.hell);
        zahl(`+${e.p}`, x + seite * 0.1, 2.05 + (f.art === "h" ? 0.25 : 0), spitze ? 0.62 : 0.36, spitze ? pal.gold : pal.nacht ? pal.tusche : pal.hell);
        if (spitze) welle(x, y, 0.15, 0.95, 0.09, pal.gold, 0.28);
        rucken(seite * (spitze ? 0.09 : 0.055), 0.02);
        if (e.fertig) {
          if (f.art === "w") {
            // Das Messer fliegt zurück und wirft den Werfer um.
            const p = platz(f.stand);
            ding("messer", x, y, 0, 0, "w");
            const m = state.dinge[state.dinge.length - 1];
            m.rueck = { x0: x, y0: y, x1: f.seite * p.x, y1: p.y + 0.9 * p.c, t0: state.zeit, dauer: 0.2 };
            fliegen("w", f.seite * p.x, p.y, p.c, -f.seite, f.seite, 0.2, false, 0.9);
          } else {
            c = 1;
            fliegen(f.art, x, 0, c, -seite, seite, 0.055, spitze, f.art === "l" ? 1.2 : 1);
          }
        } else if (f.art === "h") {
          // Der Federbusch fliegt davon: Einer fehlt noch.
          f.ohneHut = true;
          ding("busch", x, 2.1, seite * 1.6, 5.2, "h");
          spritzen(x, 1.7, seite, 6, farbeVon("h", pal), 0.7);
        } else if (f.art === "m") {
          ton("musketier.mantel", { laut: 0.6 }, 0);
          spritzen(x, 1.1, seite, 5, farbeVon("m", pal), 0.6);
        }
        kids()?.vibrate?.(spitze ? 14 : 8);
      } else if (e.art === "fehl") {
        state.serie = 0;
        const h = state.held;
        h.dir = e.seite; h.art = "fehl"; h.t0 = state.zeit; h.ziel = e.seite * 0.62; h.dauer = 0.2;
        ton("musketier.hieb", { laut: 0.5 }, 0);
        if (e.wie === "schild") {
          ton("musketier.schild", { laut: 0.9 }, 0);
          funken(e.seite * 1.25, 1.1, -e.seite, 12, pal.gold);
          h.ziel = -e.seite * 0.35;
        } else ton("musketier.fehl", { laut: 0.6 }, 0);
        rucken(e.seite * 0.05, 0.03);
        for (let i = 0; i < 5; i += 1) teil(e.seite * (0.5 + Math.random() * 0.5), 0.06, e.seite * (0.5 + Math.random()), 0.6 + Math.random(), 0.35, 0.03 + Math.random() * 0.03, pal.linie, 5);
        kids()?.vibrate?.([10, 25, 10]);
      } else if (e.art === "luft") {
        stoss(e.seite, 1.7);
      } else if (e.art === "duell") {
        state.meister = { nr: e.nr, t0: state.zeit, x: 0, dir: 1 };
        const neu = hinweis("d");
        state.banner = { gross: "Duell", klein: neu ? "Tippen, wenn die Klinge im Ring ist" : MEISTER[e.nr % MEISTER.length], t0: state.zeit, dauer: neu ? 2.3 : 1.75 };
        ton("musketier.duell", { laut: 0.9 }, 0);
      } else if (e.art === "parade") {
        const h = state.held;
        state.serie += 1;
        h.dir = e.seite; h.art = e.i % 2 ? "parade" : "parade2"; h.t0 = state.zeit; h.ziel = e.seite * 0.08; h.dauer = 0.12;
        const x = e.seite * BAHN_X;
        klinge(3 + e.i, 1);
        funken(x, BAHN_Y, -e.seite, e.letzter ? 20 : 9, pal.gold);
        welle(x, BAHN_Y, 0.12, 0.62, 0.08, pal.gold, 0.24);
        strich(state.held.x + e.seite * 0.2, 1.7, x + e.seite * 0.5, BAHN_Y + 0.55, 0.13, pal.nacht ? pal.tusche : pal.hell, 0.14);
        rucken(e.seite * 0.05, 0.03);
        if (e.letzter) {
          h.art = "ausfall"; h.dauer = 0.3; h.ziel = e.seite * 0.5;
          const mx = e.seite * 1.75;
          strich(e.seite * 0.3, 1.15, mx + e.seite * 2.2, 1.2, 0.42, pal.gold, 0.34);
          fliegen("d", mx, 0, 1, -e.seite, e.seite, 0.1, true, 1.35);
          state.negativ = ruhig() ? 0 : state.zeit + 0.14;
          welle(mx, 1.2, 0.3, 3.4, 0.2, pal.gold, 0.55);
          zahl(`+${e.p}`, mx - e.seite * 0.2, 2.3, 0.95, pal.gold);
          state.meister = null;
          rucken(e.seite * 0.16, 0.08);
          ton("musketier.meister", { laut: 0.8 }, 0);
          kids()?.vibrate?.([20, 30, 40]);
        } else zahl("+1", x + e.seite * 0.42, BAHN_Y + 0.1, 0.3, pal.nacht ? pal.tusche : pal.hell);
      } else if (e.art === "bogen") {
        ton("musketier.blatt", { laut: 0.6 }, 0);
        state.blatt = e.nr;
        state.kleckse.length = 0;
        state.flieger.length = 0;
        state.dinge.length = 0;
      } else if (e.art === "sturz") sturz();
    }
  }
  const MEISTER = ["Der Weibel", "Die Gräfin", "Der Rabe", "Der Landvogt", "Der Schwan", "Der Scharlachrote"];
  function roemisch(n) {
    let s = "";
    for (const [w, z] of [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) while (n >= w) { s += z; n -= w; }
    return s;
  }

  // Getroffen: Das Blatt schlägt um, Hut und Degen fliegen, er sinkt hin.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    aufzeichnen();
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = S.grund;
    const h = state.held, seite = S.vonSeite || 1;
    for (const f of S.da) if (!f.weg && f.art === S.grund && f.seite === seite && (!state.taeter || f.D < state.taeter.D)) state.taeter = f;
    h.dir = seite; h.art = "tot"; h.t0 = state.zeit; h.ziel = -seite * 0.42; h.dauer = 9;
    state.negativ = ruhig() ? 0 : state.zeit + 0.24;
    const pal = blattVon(state.blatt);
    strich(seite * 1.5, S.grund === "duell" ? 2.2 : 1.35, -seite * 1.4, 1.05, 0.34, pal.nacht ? pal.tusche : pal.hell, 0.3);
    welle(0, 1.2, 0.2, 2.6, 0.16, pal.rot, 0.5);
    klecks(-seite * 0.7, 1.9, 0.62, -seite, 0.7, pal.rot);
    spritzen(0, 1.3, -seite, 18, pal.rot, 1);
    ding("heldhut", h.x, 1.85, -seite * 1.3, 4.6, "held");
    ding("degen", h.x + seite * 0.4, 1.3, -seite * 2.4, 5.4, "held");
    rucken(-seite * 0.2, 0.12);
    ton("musketier.getroffen", { laut: 0.95 }, 0);
    kids()?.vibrate?.([40, 40, 90]);
    klWind?.laut?.(0.1);
    if (nurBild || state.phase !== "spiel") return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // a: wie viele Tipps, b: im wievielten Schritt der letzte (+1), c: seine
  // Seite (1 links, 2 rechts), dazu 10, wenn es zu Ende ist.
  function aufzeichnen() {
    const S = state.S;
    state.ziel = { a: S.tipps, b: S.letzterTipp + 1, c: (S.letzteSeite < 0 ? 1 : S.letzteSeite > 0 ? 2 : 0) + (S.aus ? 10 : 0) };
    if (state.phase === "spiel") gegner?.takt(S.punkte, state.ziel);
  }
  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    // Der Werfer zieht das Messer und lässt es los: Beides hört man.
    // Und die Stiefel, wenn einer die letzten Stufen nimmt.
    const t = S.ms / 1000;
    for (const f of S.da) {
      if (f.art === "w") {
        if (!f.zieht && !f.weg && t >= f.wurf - f.holt) { f.zieht = true; ton("musketier.zieht", { laut: 0.6, hoehe: f.seite < 0 ? 0.94 : 1.06 }, 0); }
        if (!f.flog && t >= f.wurf) { f.flog = true; ton("musketier.messer", { laut: 0.95, hoehe: 1.1 }, 0); }
        continue;
      }
      if (f.weg || (f.tritt || 0) > 1 || t < f.T0 - (f.tritt ? 0.42 : 1.2) / f.v) continue;
      f.tritt = (f.tritt || 0) + 1;
      ton("musketier.schritt", { laut: f.art === "h" ? 0.3 : 0.18, hoehe: (f.seite < 0 ? 0.92 : 1.08) * (f.art === "h" ? 0.75 : 1) }, 45);
    }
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
      if (state.autopilot) {
        const d = kern.pilot(S, state.autopilot.spaet ?? 12);
        if (d) { kern.tippen(S, d); druckZeigen(d); }
      }
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }
  // Die Spielzeit fürs Bild (s): zwischen zwei Schritten weitergezählt.
  const bildzeit = () => (state.S.ms + (state.endet ? 0 : state.rest)) / 1000;

  function heldTakt(dt) {
    const h = state.held, S = state.S, e = state.zeit - h.t0;
    let ziel = H.garde, wie = 13, x = 0, wx = 7;
    if (h.art === "tot") {
      ziel = e < 0.26 ? H.getroffen : H.knie; wie = e < 0.26 ? 40 : 9; x = h.ziel; wx = 9;
    } else if (S && S.ms < S.offen) {
      ziel = e < 0.17 ? H.fehl : H.offen; wie = e < 0.17 ? 34 : 9; x = e < 0.2 ? h.ziel : h.ziel * 0.4; wx = 16;
    } else if (e < h.dauer && H[h.art]) {
      ziel = H[h.art]; wie = 52; x = h.ziel; wx = 42;
    } else if (h.art === "gruss" && e < 0.9) { ziel = H.gruss; wie = 11; }
    else { ziel = Math.sin(state.zeit * 2.6) > 0 ? H.garde : H.garde2; wie = e < 0.4 ? 15 : 4; }
    nach(heldP, ziel, 1 - Math.exp(-dt * wie));
    h.x += (x - h.x) * (1 - Math.exp(-dt * wx));
    umhangTakt(dt);
  }

  function nebenbei(dt) {
    heldTakt(dt);
    state.kam += (-state.held.x * 0.3 - state.kam) * (1 - Math.exp(-dt * 11));
    state.ruckX *= Math.exp(-dt * 16);
    state.ruck *= Math.exp(-dt * 14);
    for (const p of teile) {
      if (p.leben <= 0) continue;
      p.leben -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    const tiefe = -Math.min(view.unten - 0.35, 1.25);
    for (let i = state.flieger.length - 1; i >= 0; i -= 1) {
      const f = state.flieger[i];
      if (state.zeit < f.t0) continue;
      if (!f.los) abheben(f);
      f.vy -= 13 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt; f.w += f.dw * dt;
      if (f.y < tiefe && f.vy < 0) {
        const F = farbeVon(f.art, blattVon(state.blatt));
        for (let k = 0; k < (ruhig() ? 3 : 9); k += 1) teil(f.x, tiefe + 0.1, (Math.random() - 0.5) * 3, 2 + Math.random() * 2.6, 0.45, 0.03 + Math.random() * 0.05, k % 3 ? F : blattVon(state.blatt).linie);
        welle(f.x, tiefe, 0.1, 0.8, 0.05, blattVon(state.blatt).linie, 0.5);
        state.flieger.splice(i, 1);
      }
    }
    for (let i = state.dinge.length - 1; i >= 0; i -= 1) {
      const d = state.dinge[i];
      if (d.rueck) {
        const k = (state.zeit - d.rueck.t0) / d.rueck.dauer;
        d.x = lerp(d.rueck.x0, d.rueck.x1, k); d.y = lerp(d.rueck.y0, d.rueck.y1, k); d.w += 40 * dt;
        if (k >= 1) state.dinge.splice(i, 1);
        continue;
      }
      d.vy -= (d.art === "hut" || d.art === "heldhut" || d.art === "busch" ? 7.5 : 12) * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.w += d.dw * dt;
      if (d.y < tiefe - 0.3) state.dinge.splice(i, 1);
    }
    const weg = (l, dauer) => { for (let i = l.length - 1; i >= 0; i -= 1) if (state.zeit - l[i].t0 > (l[i].dauer || dauer)) l.splice(i, 1); };
    weg(state.striche); weg(state.wellen); weg(state.zahlen, 0.62);
    // Steht lange keiner vor ihm, schaut er dorthin, wo der Nächste kommt.
    const S = state.S;
    if (S && (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && !S.duell && state.zeit - state.held.t0 > 0.55) {
      const t = S.ms / 1000;
      let best = null, d = 4;
      for (const f of S.da) { if (f.weg || t < f.ab) continue; const s = Math.abs(kern.ort(f, t)); if (s < d) { d = s; best = f; } }
      if (best && !(best.stufe === 1 && best.art === "m")) state.held.dir = best.seite;
    }
    if (state.meister && S?.duell) meisterTakt(dt, S);
  }
  // Der Meister: springt immer auf die Seite, von der sein Streich kommt.
  function meisterTakt(dt, S) {
    const m = state.meister, t = bildzeit(), st = S.duell.D.streiche, i = S.duell.i;
    const jetzt = st[Math.min(i, st.length - 1)], vor = st[i - 1];
    const ab = vor ? Math.max(vor.T + 0.07, jetzt.T - 0.34) : -1e9;
    if (!vor) { m.seite = jetzt.seite; m.k = 1; }
    else {
      const k = clamp((t - ab) / Math.max(0.12, Math.min(0.24, jetzt.T - ab - 0.05)), 0, 1);
      m.k = k; m.seite = jetzt.seite; m.vor = vor.seite;
    }
    m.st = jetzt;
    void dt;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende läuft die Uhr weiter, und die Aufzeichnung hält es fest:
    // So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ziel);
    }
    nebenbei(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    voraus();
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const SCHRIFT = '"Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", "sans-serif-condensed", Inter, system-ui, sans-serif';
  const RAND = 0.34;              // so viele Meter geht die Kamera höchstens mit
  // Die Bahnen im Duell: hier werden die Klingen pariert (m).
  const BAHN_X = 1.02, BAHN_Y = 2.28;

  // Von Metern auf Bildpunkte, mit der Kamera; k: wie weit es von der Mitte
  // wegrückt (für alles, was nahe ist, 1).
  function welt(q) { q.setTransform(view.m, 0, 0, -view.m, view.cx + state.schwenk, view.boden + state.stoss); }

  function schrift(q, text, x, y, px, farbe, rand = "") {
    q.font = `italic 900 ${Math.round(px)}px ${SCHRIFT}`;
    q.textAlign = "center";
    q.textBaseline = "alphabetic";
    if (rand) { q.lineJoin = "round"; q.lineWidth = px * 0.2; q.strokeStyle = rand; q.strokeText(text, x, y); }
    q.fillStyle = farbe;
    q.fillText(text, x, y);
  }
  // Ein Pinselhieb als Fläche: gerade Kanten, ausgefranste Enden (Bildpunkte).
  function hieb(q, x0, x1, y, h, farbe, saat, schraeg = 0.12) {
    if (x1 - x0 < 1) return;
    const n = 7;
    q.beginPath();
    for (let i = 0; i <= n; i += 1) { const v = i / n; q.lineTo(x0 - h * (i % 2 ? 0.05 : 0.5) * (0.4 + hash01(saat + i)) - (v - 0.5) * h * schraeg, y - h / 2 + v * h); }
    for (let i = n; i >= 0; i -= 1) { const v = i / n; q.lineTo(x1 + h * (i % 2 ? 0.05 : 0.6) * (0.4 + hash01(saat + i + 20)) - (v - 0.5) * h * schraeg, y - h / 2 + v * h); }
    q.closePath();
    q.fillStyle = farbe;
    q.fill();
  }

  // Die Haltung eines Gegners zur Zeit t, dazu wie schnell er weht.
  let wehenJetzt = 0;
  function gegnerHaltung(f, t, s) {
    const b0 = Math.sin(state.zeit * 2.4 + f.id) * 0.5 + 0.5;
    wehenJetzt = 0;
    const lauf = clamp(f.v / 3, 0.7, 1.2);
    const phi = Math.abs(s) * (f.art === "l" ? 3.6 : 4.4) + f.id;
    if (f.stufe === 1 && f.art === "m") {
      if (t < f.landet) { wehenJetzt = 1; return mischen(P1, H.flug, H.kauern, clamp(G1.w * 2.4 - 1.2, 0, 1)); }
      const k = clamp((t - f.landet) / f.w2, 0, 1);
      wehenJetzt = 0.3 * (1 - k);
      mischen(P1, H.kauern, H.holen, clamp(k * 2.2, 0, 1));
      return k > 0.88 ? mischen(P1, P1, H.ausfall, (k - 0.88) / 0.12) : P1;
    }
    if (f.stufe === 1) {
      const e = t - f.getroffen, k = clamp(1 - (f.D - t) / Math.max(0.2, f.w2 * 0.7), 0, 1);
      mischen(P1, H.getroffen, H.holen, clamp((e - 0.09) / 0.16, 0, 1));
      return k > 0.85 ? mischen(P1, P1, H.ausfall, (k - 0.85) / 0.15) : P1;
    }
    if (f.art === "w") {
      const an = f.wurf - f.holt - 0.15;
      if (t < an) { wehenJetzt = clamp(f.v / 4, 0.25, 0.9); return laufen(P1, (Math.abs(s) - f.stand) * 4.4, f.v * 4, lauf); }
      if (t < f.wurf) return mischen(P1, H.garde, H.wurf, clamp((t - an) / (f.holt * 0.7), 0, 1));
      const e = t - f.wurf;
      return mischen(P1, H.geworfen, H.garde2, clamp((e - 0.2) / 0.3, 0, 1));
    }
    if (state.phase === "bereit") return mischen(P1, f.art === "s" ? H.schild : H.garde, f.art === "s" ? H.schild : H.garde2, b0);
    const nah = f.art === "s" ? K.NAH + 0.3 : K.NAH;
    const rennt = f.art === "s" ? t < f.T0 : s > nah + 0.01;
    if (rennt) { wehenJetzt = clamp(f.v / 4, 0.25, 1); laufen(P1, phi, clamp(f.v * 5, 5, f.art === "l" ? 30 : 22), lauf); }
    else mischen(P1, H.garde, H.garde2, b0);
    if (f.art === "s" && t < f.T) return rennt ? P1 : mischen(P1, P1, H.schild, clamp((t - f.T0) / 0.12, 0, 1));
    if (t < f.T) return P1;
    const k = clamp((t - f.T) / f.w, 0, 1);
    const h = clamp((k - 0.2) / 0.45, 0, 1);
    if (h > 0) mischen(P1, P1, H.holen, h * h * (3 - 2 * h));
    if (k > 0.9) mischen(P1, P1, H.ausfall, (k - 0.9) / 0.1);
    return P1;
  }

  const OPT = { wehen: 0, ohneHut: false, ohneKlinge: false, auf: 0, messer: false };
  function figurAn(x, y, c, dir, art, P, F, dreh = 0) {
    const m = view.m * c * TYP[art].gross;
    const X = view.cx + state.schwenk + x * view.m, Y = view.boden + state.stoss - y * view.m;
    if (dreh) {
      // Um die Mitte des Körpers gedreht.
      const co = Math.cos(dreh), si = Math.sin(dreh), h = 1.0 * m;
      g.setTransform(m * dir * co, -m * dir * si, -m * si, -m * co, X + h * si, Y - h + h * co);
    } else g.setTransform(m * dir, 0, 0, -m, X, Y);
    figur(g, art, P, F, state.zeit, OPT);
  }
  function schatten(x, y, c, pal, breit = 0.36) {
    g.fillStyle = pal.schatten;
    g.beginPath();
    g.ellipse(view.cx + state.schwenk + x * view.m, view.boden + state.stoss - (y - 0.02) * view.m, breit * c * view.m, 0.085 * c * view.m, 0, 0, TAU);
    g.fill();
  }

  // Leuchtet auf, wer gerade getroffen werden kann.
  function trifftJetzt(f, t) {
    return kern.inReichweite(f, t) && !(f.art === "w");
  }

  const sichtbar = [];
  function zeichneGegner(t, pal, wie) {
    const S = state.S;
    sichtbar.length = 0;
    for (const f of S.da) {
      if (f.weg || t < f.ab || f.nr > S.bogen) continue;
      sichtbar.push(f);
    }
    // Hinten zuerst – wer zum Wurf ausholt, steht vor allen.
    const tief = (f) => kern.ort(f, t) - (f.art === "w" && t < f.wurf + 0.15 && t > f.wurf - f.holt ? 20 : 0);
    sichtbar.sort((a, b) => tief(b) - tief(a));
    for (const f of sichtbar) {
      lageVon(f, t);
      const { x, y, c, dir, s, w } = G1;
      const F = farben(state.blatt, f.art, wie);
      if (y < 0.05 && !wie) schatten(x, 0, c, pal);
      const P = gegnerHaltung(f, t, kern.ort(f, t));
      OPT.wehen = wehenJetzt;
      OPT.ohneHut = Boolean(f.ohneHut);
      OPT.ohneKlinge = false;
      OPT.auf = f.art === "s" ? clamp((t - f.T) / 0.09, 0, 1) : 0;
      OPT.messer = f.art === "w" && t < f.wurf && t > f.wurf - f.holt - 0.15;
      const dreh = w > 0 && w < 1 ? -dir * w * TAU : 0;
      // Am Tor taucht er aus dem Licht auf.
      const da = f.art === "w" || state.phase === "bereit" ? 1 : clamp((K.SICHT - s) / 0.7, 0, 1);
      if (da < 1) g.globalAlpha = da;
      if (f === state.taeter && !wie) {
        // Wer ihn erwischt hat, bleibt rot umrandet.
        umriss = pal.rot; umrissDick = 0.12;
        figurAn(x, y, c, dir, f.art, P, F, dreh);
        umriss = null;
      } else if (!wie && !state.endet && trifftJetzt(f, t)) {
        const k = clamp((t - (f.stufe ? f.landet || f.getroffen : f.T)) / Math.max(0.1, f.D - (f.stufe ? f.landet || f.getroffen : f.T)), 0, 1);
        umriss = k > 0.62 && Math.floor(state.zeit * 14) % 2 ? pal.rot : pal.leucht;
        umrissDick = 0.13 / Math.max(0.6, c);
        figurAn(x, y, c, dir, f.art, P, F, dreh);
        umriss = null;
      }
      const holt = f.art === "w" && !wie && !state.endet && OPT.messer ? clamp((t - f.wurf + f.holt) / f.holt, 0, 1) : 0;
      if (holt > 0) {
        // Er holt aus: grell umrandet, und die Klinge blitzt in der Hand.
        umriss = GRELL_RAND; umrissDick = 0.24; figurAn(x, y, c, dir, f.art, P, F, dreh);
        umriss = GRELL; umrissDick = 0.13; figurAn(x, y, c, dir, f.art, P, F, dreh);
        umriss = null;
      }
      figurAn(x, y, c, dir, f.art, P, F, dreh);
      if (holt > 0) {
        const gr = c * TYP.w.gross;
        blitz(x + dir * gelenk.mx * gr, y + (gelenk.my + 0.3) * gr, (0.3 + 0.5 * Math.sin(Math.PI * clamp(holt * 1.25, 0, 1))) * c, state.zeit * 2.2);
      }
      if (da < 1) g.globalAlpha = 1;
    }
    OPT.wehen = 0; OPT.ohneHut = false; OPT.auf = 0; OPT.messer = false;
    // Die Messer in der Luft, über allen.
    for (const f of sichtbar) {
      if (f.art !== "w" || t < f.wurf) continue;
      const m = messerLage(f, t);
      const gr = view.m * m.c * 1.45;
      const w = t * 26 * -f.seite;
      const X = view.cx + state.schwenk + m.x * view.m, Y = view.boden + state.stoss - m.y * view.m;
      if (wie) {
        const co = Math.cos(w), si = Math.sin(w);
        g.setTransform(gr * co, -gr * si, -gr * si, -gr * co, X, Y);
        messerMalen(g, -0.1, 0, 0, farben(state.blatt, "w", wie));
        continue;
      }
      const da = f === state.taeter || (!state.endet && kern.inReichweite(f, t));
      const p = platz(f.stand);
      messerFlug(X, Y, view.cx + state.schwenk + f.seite * p.x * view.m, view.boden + state.stoss - (p.y + 1.25 * p.c) * view.m, view.m * m.c, w, !da ? null : Math.floor(state.zeit * 18) % 2 ? "#ffffff" : pal.leucht);
    }
  }

  // Ein Messer im Flug: hinter ihm die Bahn bis zum Werfer, um es herum die
  // wirbelnde Scheibe, darin die Klinge. da: Jetzt trifft ein Stich.
  function messerFlug(X, Y, X0, Y0, m, w, da) {
    const dx = X0 - X, dy = Y0 - Y, l = Math.hypot(dx, dy) || 1, ex = dx / l, ey = dy / l;
    const r = 0.44 * m;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const keil = (breit, lang) => { g.beginPath(); g.moveTo(X - ey * breit, Y + ex * breit); g.lineTo(X + ex * lang, Y + ey * lang); g.lineTo(X + ey * breit, Y - ex * breit); g.closePath(); g.fill(); };
    const lang = Math.min(l, 2.6 * m);
    g.fillStyle = GRELL_RAND; keil(r * 0.72, lang);
    g.fillStyle = da || GRELL; keil(r * 0.5, lang * 0.93);
    g.beginPath(); g.arc(X, Y, r, 0, TAU);
    g.fillStyle = GRELL_RAND; g.fill();
    g.lineWidth = 0.09 * m; g.strokeStyle = da || GRELL; g.stroke();
    g.strokeStyle = da || GRELL; g.lineWidth = 0.05 * m; g.lineCap = "round";
    for (const v of [0, Math.PI]) { g.beginPath(); g.arc(X, Y, r * 0.66, -w + v + 0.5, -w + v + 1.7); g.stroke(); }
    g.setTransform(m, 0, 0, -m, X, Y);
    messerGrell(g, 0, 0, w, 1.75, da);
  }
  // Ein Lichtblitz auf der Klinge: ein Stern mit vier Zacken.
  function blitz(x, y, r, w) {
    g.setTransform(view.m, 0, 0, -view.m, view.cx + state.schwenk + x * view.m, view.boden + state.stoss - y * view.m);
    for (const [k, farbe] of [[1.3, GRELL_RAND], [1, "#ffffff"]]) {
      g.beginPath();
      for (let i = 0; i < 8; i += 1) { const a = w + i * Math.PI / 4, q = r * k * (i % 2 ? 0.2 : 1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      g.closePath(); g.fillStyle = farbe; g.fill();
    }
  }

  function zeichneHeld(pal, wie) {
    const h = state.held;
    const F = farben(state.blatt, "held", wie);
    if (!wie) schatten(h.x, 0, 1.15, pal);
    welt(g);
    umhangHeld(g, F);
    OPT.wehen = clamp(Math.abs(h.x) * 0.8, 0, 0.7);
    OPT.ohneHut = h.art === "tot";
    OPT.ohneKlinge = h.art === "tot";
    figurAn(h.x, 0, 1, h.dir, "held", heldP, F);
    OPT.wehen = 0; OPT.ohneHut = false; OPT.ohneKlinge = false;
  }

  const FLIEG = new Float32Array(13);
  function zeichneFlieger(wie) {
    for (const f of state.flieger) {
      const F = farben(state.blatt, f.art, wie);
      const vorher = state.zeit < f.t0;
      // Zuerst steckt die Klinge in ihm: ein Augenblick Stillstand.
      mischen(FLIEG, H.getroffen, H.flug, vorher ? 0 : clamp((state.zeit - f.t0) / 0.16, 0, 1));
      OPT.wehen = vorher ? 0 : 1;
      OPT.ohneHut = !vorher && f.art !== "h" && f.art !== "w";
      OPT.ohneKlinge = !vorher;
      OPT.auf = 1;
      if (f.hieb && !vorher && state.zeit - f.t0 < 0.1 && !wie) { umriss = blattVon(state.blatt).leucht; umrissDick = 0.12; figurAn(f.x, f.y, f.c, f.dir, f.art, FLIEG, F, f.w); umriss = null; }
      figurAn(f.x, f.y, f.c, f.dir, f.art, FLIEG, F, f.w);
    }
    OPT.wehen = 0; OPT.ohneHut = false; OPT.ohneKlinge = false; OPT.auf = 0;
    for (const d of state.dinge) {
      const F = farben(state.blatt, d.von, wie);
      const m = view.m * 1.08, co = Math.cos(d.w), si = Math.sin(d.w);
      const flach = d.art === "hut" || d.art === "heldhut" || d.art === "busch";
      g.setTransform(m * co, -m * si, -m * si * (flach ? 0.8 : 1), -m * co * (flach ? 0.8 : 1), view.cx + state.schwenk + d.x * view.m, view.boden + state.stoss - d.y * view.m);
      if (d.art === "messer") messerMalen(g, 0, 0, 0, F);
      else if (d.art === "degen") {
        g.beginPath(); g.moveTo(-0.45, 0.025); g.lineTo(0.5, 0); g.lineTo(-0.45, -0.025); g.closePath(); g.fillStyle = F.tusche; g.fill();
        g.beginPath(); g.ellipse(-0.4, 0, 0.03, 0.09, 0, 0, TAU); g.fill();
        g.strokeStyle = F.stahl; g.lineWidth = 0.02; g.beginPath(); g.moveTo(-0.34, 0); g.lineTo(0.45, 0); g.stroke();
      } else if (d.art === "schild") {
        g.beginPath(); g.moveTo(-0.15, 0.42); g.quadraticCurveTo(0.09, 0.54, 0.2, 0.34); g.quadraticCurveTo(0.25, -0.1, 0.02, -0.6); g.quadraticCurveTo(-0.22, -0.15, -0.15, 0.42); g.fillStyle = F.akz; g.fill(); g.strokeStyle = F.tusche; g.lineWidth = 0.05; g.stroke();
      } else hutMalen(g, d.art === "busch" ? TYP.h : TYP[d.von] || TYP.g, F, state.zeit, 0.8);
    }
  }

  // Der Meister und seine Klingen.
  const MP = Float32Array.from(H.garde);
  function zeichneMeister(t, pal, wie) {
    const S = state.S, m = state.meister;
    if (!m || !S.duell) return;
    const D = S.duell.D, F = farben(state.blatt, "d", wie);
    const e = t - D.t0, erster = D.streiche[0].T;
    const bis = Math.min(1.05, erster - D.t0 - 0.6);
    // Er springt vom Tor herab auf die Bühne …
    const ein = clamp((e - 0.1) / bis, 0, 1);
    const seite = m.seite || D.streiche[0].seite;
    let x = seite * 1.78, y = 0, dreh = 0, c = 1;
    const auf = platz(K.SICHT);
    OPT.wehen = 0.25;
    if (ein < 1) {
      const k = ein;
      x = lerp(0, seite * 1.78, k); y = lerp(auf.y, 0, k * k) + 1.1 * Math.sin(Math.PI * Math.min(1, k * 1.25)) * (1 - k); c = lerp(0.5, 1, k);
      nach(MP, H.flug, 0.4); dreh = -seite * (1 - k) * 2.2; OPT.wehen = 1;
    } else if (e < bis + 0.55) nach(MP, H.gruss, 0.25);
    else {
      const st = m.st, k = st ? t - st.T : -1;
      if (m.vor && m.vor !== m.seite && m.k < 1) {
        // … und immer dorthin, woher der nächste Streich kommt.
        x = lerp(m.vor * 1.78, m.seite * 1.78, m.k); y = 4 * 2.3 * m.k * (1 - m.k); dreh = -m.seite * m.k * TAU; OPT.wehen = 1; nach(MP, H.flug, 0.6);
      } else nach(MP, k > -0.16 ? H.ausfall : H.holen, k > -0.16 ? 0.55 : 0.35);
    }
    if (y < 0.05 && !wie) schatten(x, 0, 1.3, pal);
    if (state.endet && !wie) { umriss = pal.rot; umrissDick = 0.11; figurAn(x, y, c, -seite, "d", MP, F, dreh); umriss = null; }
    figurAn(x, y, c, -seite, "d", MP, F, dreh);
    OPT.wehen = 0;
    if (e < 0.55 || wie) return;
    // Zwei Bahnen, zwei Ringe: Auf dem Ring wird pariert.
    const oben = Math.min(view.boden / view.m - view.frei * view.dpr / view.m - 0.1, BAHN_Y + 4.4);
    const v = (oben - BAHN_Y) / 1.3;
    const an = clamp((e - 0.55) / 0.35, 0, 1);
    welt(g);
    const jetzt = D.streiche[S.duell.i];
    for (const d of [-1, 1]) {
      const dran = jetzt && jetzt.seite === d && t > jetzt.T - 0.55;
      g.globalAlpha = 0.5 * an;
      g.strokeStyle = pal.ringe; g.lineWidth = 0.045; g.lineCap = "round";
      g.beginPath(); g.moveTo(d * BAHN_X, BAHN_Y + 0.42); g.lineTo(d * BAHN_X, lerp(BAHN_Y + 0.42, oben, an)); g.stroke();
      g.globalAlpha = an;
      g.fillStyle = pal.ringe;
      g.beginPath(); g.arc(d * BAHN_X, BAHN_Y, 0.4, 0, TAU); g.fill();
      g.fillStyle = dran ? pal.leucht : pal.papier;
      g.beginPath(); g.arc(d * BAHN_X, BAHN_Y, 0.33, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    for (let i = Math.min(D.streiche.length - 1, S.duell.i + 6); i >= S.duell.i; i -= 1) {
      const st = D.streiche[i], dt = st.T - t;
      const Y = dt > 0 ? BAHN_Y + dt * v : BAHN_Y - Math.min(0.5, -dt * 1.6);
      if (Y > oben + 0.6) continue;
      const letzter = i === D.streiche.length - 1;
      const gr = letzter ? 1.45 : i === S.duell.i ? 1.12 : 1;
      const zittern = dt < 0 ? Math.sin(state.zeit * 90) * 0.03 : 0;
      g.save();
      g.globalAlpha = clamp((oben + 0.6 - Y) / 0.7, 0, 1);
      g.translate(st.seite * BAHN_X + zittern, Y + 0.42 * gr);
      g.scale(gr * st.seite, gr);
      klingeMalen(g, letzter ? pal.leucht : F.akz, dt < 0 ? pal.rot : pal.nacht ? pal.hell : pal.tusche, pal.nacht ? pal.tusche : pal.hell);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  // Ein fallender Degen, die Spitze nach unten.
  function klingeMalen(q, farbe, dunkel, hell) {
    q.lineJoin = "round";
    const pfad = () => {
      q.beginPath();
      q.moveTo(0.07, 0.24); q.lineTo(0, -0.7); q.lineTo(-0.07, 0.24); q.closePath();
      q.moveTo(0.045, 0.3); q.lineTo(0.045, 0.58); q.lineTo(-0.045, 0.58); q.lineTo(-0.045, 0.3); q.closePath();
      q.moveTo(0.075, 0.62); q.arc(0, 0.62, 0.075, 0, TAU);
      q.moveTo(-0.26, 0.27); q.quadraticCurveTo(-0.2, 0.36, -0.1, 0.36); q.lineTo(0.1, 0.36); q.quadraticCurveTo(0.2, 0.36, 0.26, 0.27); q.quadraticCurveTo(0.12, 0.1, 0, 0.1); q.quadraticCurveTo(-0.12, 0.1, -0.26, 0.27);
    };
    pfad(); q.strokeStyle = dunkel; q.lineWidth = 0.13; q.stroke();
    q.fillStyle = farbe; q.fill();
    q.fillStyle = hell;
    q.beginPath(); q.moveTo(0.045, 0.08); q.lineTo(0, -0.62); q.lineTo(-0.005, 0.08); q.closePath(); q.fill();
  }

  // Die Reichweite lebt: Die Spitze wird hell, bevor einer sie erreicht.
  function zeichneReichweite(t, pal) {
    const S = state.S;
    if (state.phase === "bereit" || state.endet || S.duell) return;
    welt(g);
    for (const d of [-1, 1]) {
      let k = 0, da = false;
      for (const f of S.da) {
        if (f.weg || f.seite !== d) continue;
        if (kern.inReichweite(f, t)) { da = true; continue; }
        const T = f.stufe === 1 && f.art === "m" ? f.landet : f.T;
        if (T > t && T - t < 0.42) k = Math.max(k, 1 - (T - t) / 0.42);
      }
      if (da) streifen(g, d, 0.62, K.R, pal.leucht, 0.92);
      else if (k > 0) streifen(g, d, lerp(K.R, K.R - K.TIP, k), K.R + 0.02, pal.leucht, 1);
    }
  }

  // Die Gegner mit derselben Garde (Turnier, Bestmarke): Ihr Kampf läuft
  // nebenher neu, und vor der Bühne ficht jeder klein und in seiner Farbe mit
  // – so sieht man, wohin er gerade sticht und wann er stolpert oder fällt.
  let geisterLaeufe = new WeakMap();
  const geisterFarben = new Map();
  const still = (S) => { S.ereignis.length = 0; };
  const GEIST_X = [-1.05, 1.05, 0, -1.95, 1.95];
  const GP = new Float32Array(13);
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const ms = state.S.ms, zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (zeigen.length >= GEIST_X.length || !o.lauf?.ort || !Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      let Sg = geisterLaeufe.get(o.lauf);
      if (!Sg) { Sg = kern.neuerLauf(kern.neueWelt(state.S.W.saat)); geisterLaeufe.set(o.lauf, Sg); }
      nachspielen(Sg, o.lauf, Math.min(ms, o.lauf.dauer || ms), still, 4000);
      let F = geisterFarben.get(o.farbe);
      if (!F) { F = { tusche: o.farbe, hell: "#ffffff", akz: o.farbe, akz2: o.farbe, stahl: "#ffffff" }; geisterFarben.set(o.farbe, F); }
      const e = (Sg.ms - Sg.letzterTipp * K.TAKT_MS) / 1000;
      const x = GEIST_X[zeigen.length], y = -(view.hoch ? 2.05 : Math.min(1.5, view.unten * 0.93)), c = view.hoch ? 0.56 : 0.46;
      if (Sg.aus) mischen(GP, H.knie, H.knie, 0);
      else if (Sg.ms < Sg.offen) mischen(GP, H.fehl, H.offen, 0.5);
      else mischen(GP, H.ausfall, H.garde, Sg.tipps ? clamp((e - 0.09) / 0.14, 0, 1) : 1);
      g.globalAlpha = 0.8 * o.blass;
      figurAn(x, y, c, Sg.letzteSeite || 1, "r", GP, F);
      g.globalAlpha = 1;
      zeigen.push({ ...o, sx: (view.cx + state.schwenk + x * view.m) / view.dpr, sy: (view.boden - (y + 2.15 * c) * view.m) / view.dpr });
    });
    if (!zeigen.length) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
  }

  // Was auf dem Blatt lebt, auch wenn niemand ficht.
  function zeichneLeben(pal) {
    const i = state.blatt % BLAETTER.length, z = state.zeit;
    const L = view.halb, oben = view.boden / view.m;
    welt(g);
    g.lineCap = "round";
    if (i === 0 || i === 3 || i === 4) {
      // Ein Schwarm zieht über die Scheibe.
      g.strokeStyle = i === 4 ? pal.tief : pal.tusche;
      g.lineWidth = 0.035;
      g.beginPath();
      for (let k = 0; k < 9; k += 1) {
        const zug = ((z * 0.42 + 2.2 + k * 0.0) % (2 * L + 5)) - L - 2;
        const x = zug - Math.abs(k - 4) * 0.34 - hash01(k) * 0.12, y = view.sy + view.sr * 0.42 + (k - 4) * 0.17 + 0.12 * Math.sin(z * 0.9 + k) + x * 0.06;
        const f = 0.09 + 0.07 * Math.sin(z * 8 + k * 1.7), b = 0.15;
        g.moveTo(x - b, y + f); g.quadraticCurveTo(x - b * 0.4, y + f * 0.7, x, y); g.quadraticCurveTo(x + b * 0.4, y + f * 0.7, x + b, y + f);
      }
      g.stroke();
    }
    if (i === 2) {
      // Regen, schräg, und ab und zu Wetterleuchten in den Fenstern.
      g.strokeStyle = pal.linie; g.globalAlpha = 0.5; g.lineWidth = 0.02;
      g.beginPath();
      for (let k = 0; k < 46; k += 1) {
        const v = 7 + 4 * hash01(k + 0.5), y = oben - ((z * v + hash01(k) * 40) % (oben + view.unten + 1)), x = (hash01(k + 9.1) - 0.5) * 2.4 * L - (y - 2) * 0.12;
        g.moveTo(x, y); g.lineTo(x + 0.055, y + 0.46);
      }
      g.stroke();
      g.globalAlpha = 1;
    } else if (i === 1 || i === 5 || i === 0) {
      // Goldstaub im Saal, Funken auf dem roten Blatt, Rosenblätter im Hof.
      g.fillStyle = i === 1 ? pal.scheibe : i === 5 ? pal.rot : pal.rot;
      g.globalAlpha = 0.8;
      g.beginPath();
      for (let k = 0; k < 16; k += 1) {
        const v = 0.35 + 0.4 * hash01(k), h = oben + view.unten;
        const u = (z * v + hash01(k + 5) * 30) % h;
        const y = i === 0 ? oben - u : u - view.unten, x = (hash01(k + 2.2) - 0.5) * 2.1 * L + 0.4 * Math.sin(z * 0.8 + k * 2);
        const r = 0.03 + 0.045 * hash01(k + 7);
        g.moveTo(x + r, y); g.ellipse(x, y, r * 1.3, r * (0.35 + 0.65 * Math.abs(Math.sin(z * 2 + k))), z + k, 0, TAU);
      }
      g.fill();
      g.globalAlpha = 1;
    } else if (i === 4) {
      // Nebelschwaden: zwei vorgemalte Bänder, die gegeneinander ziehen.
      const n = nebel();
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (let k = 0; k < 2; k += 1) {
        const w = n.width, y = view.boden - (k ? 0.95 : view.hT * 0.55) * view.m - n.height / 2;
        const x = -((z * (k ? 26 : 15) * view.dpr + k * 300) % (w - view.W));
        g.drawImage(n, Math.round(k ? x : -(w - view.W) - x), Math.round(y));
      }
    }
  }
  let nebelBild = null;
  function nebel() {
    if (nebelBild && nebelBild.breit === view.W) return nebelBild;
    const w = view.W * 2, h = Math.round(1.5 * view.m), c = leinwand(w, h), q = c.getContext("2d"), r = wuerfelBild(11);
    for (let i = 0; i < 26; i += 1) {
      const x = r() * w, y = h * (0.35 + r() * 0.3), b = h * (0.7 + r()), gr = q.createRadialGradient(0, 0, 0, 0, 0, b);
      gr.addColorStop(0, "rgba(255,255,255,0.4)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      q.setTransform(1, 0, 0, 0.32, x, y);
      q.fillStyle = gr; q.fillRect(-b, -b, 2 * b, 2 * b);
    }
    c.breit = view.W;
    nebelBild = c;
    return c;
  }

  function zeichneKleckse() {
    if (!arbeit) return;
    const q = arbeit.getContext("2d");
    for (const k of state.kleckse) {
      if (k.drin) continue;
      const e = (state.zeit - k.t0) / 0.13;
      if (e >= 1) {
        // Trocken: Er gehört jetzt zum Blatt.
        malT(q);
        klecksMalen(q, k, 1);
        k.drin = true;
      }
      welt(g);
      klecksMalen(g, k, e >= 1 ? 1 : 0.45 + 0.55 * Math.sin(e * Math.PI * 0.5));
    }
  }

  function zeichneWirkung(pal) {
    welt(g);
    for (const w of state.wellen) {
      const k = (state.zeit - w.t0) / w.dauer;
      if (k < 0 || k > 1) continue;
      const e = 1 - (1 - k) * (1 - k);
      g.strokeStyle = w.farbe; g.lineWidth = w.dick * (1 - k) + 0.004;
      g.beginPath(); g.arc(w.x, w.y, lerp(w.r0, w.r1, e), 0, TAU); g.stroke();
    }
    // Die Hiebe: spitz zulaufende Streifen, die der Klinge nachziehen.
    for (const s of state.striche) {
      const k = (state.zeit - s.t0) / s.dauer;
      if (k < 0 || k > 1) continue;
      const a = lerp(s.x0, s.x1, k * k * 0.85), ay = lerp(s.y0, s.y1, k * k * 0.85), b = s.breite * (1 - k * k);
      const kopf = Math.min(1, k * 4 + 0.45);
      const X = lerp(s.x0, s.x1, kopf), Y = lerp(s.y0, s.y1, kopf);
      const dx = X - a, dy = Y - ay, l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      g.fillStyle = s.farbe;
      g.beginPath();
      g.moveTo(a, ay);
      g.quadraticCurveTo(lerp(a, X, 0.7) + nx * b, lerp(ay, Y, 0.7) + ny * b, X, Y);
      g.quadraticCurveTo(lerp(a, X, 0.7) - nx * b * 0.4, lerp(ay, Y, 0.7) - ny * b * 0.4, a, ay);
      g.fill();
    }
    for (const p of teile) {
      if (p.leben <= 0) continue;
      const k = p.leben / p.max, r = p.r * (0.35 + 0.65 * k), l = Math.hypot(p.vx, p.vy) || 1;
      const zug = Math.min(0.16, l * 0.02);
      g.fillStyle = p.farbe;
      g.beginPath();
      g.moveTo(p.x - (p.vx / l) * (r + zug), p.y - (p.vy / l) * (r + zug));
      const a = Math.atan2(p.vy, p.vx);
      g.arc(p.x, p.y, r, a - 1.7, a + 1.7);
      g.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const z of state.zahlen) {
      const k = (state.zeit - z.t0) / 0.62;
      if (k < 0 || k > 1) continue;
      const auf = k < 0.18 ? 0.6 + 0.62 * Math.sin((k / 0.18) * Math.PI * 0.62) : 1.17 - 0.17 * Math.min(1, (k - 0.18) * 6);
      g.globalAlpha = clamp((1 - k) * 3, 0, 1);
      schrift(g, z.text, view.cx + state.schwenk + z.x * view.m, view.boden - (z.y + 0.5 * k) * view.m, z.gross * view.m * auf, z.farbe, pal.nacht ? pal.hell : pal.tusche);
    }
    g.globalAlpha = 1;
  }

  // Unten links und rechts: zwei Klingen, die zeigen, wohin ein Tipp sticht.
  function zeichneKnoepfe(t, pal) {
    if (state.phase === "zuschauen") return;
    const S = state.S;
    const fr = clamp(S.gegner / 7, 0, 1);
    for (const d of [-1, 1]) {
      const e = state.zeit - (d < 0 ? state.druck.l : state.druck.r);
      const druck = e < 0.16 ? 1 - e / 0.16 : 0;
      let dran = 0;
      if (state.phase === "bereit") dran = 0.5 + 0.5 * Math.sin(state.zeit * 3.4 + (d > 0 ? Math.PI : 0));
      else if (state.neuling && S.gegner < 5 && !state.endet && kern.ziel(S, d, t)) dran = 1;
      const r = Math.min(34 * view.dpr, view.W * 0.075) * (1 + 0.25 * druck + 0.12 * dran);
      const X = view.cx + d * (view.W * 0.5 - Math.max(46 * view.dpr, view.W * (view.hoch ? 0.13 : 0.05)));
      const Y = view.H - (view.sicher + 44) * view.dpr;
      g.setTransform(r * d, 0, 0, r, X, Y);
      g.globalAlpha = Math.max(druck, dran, lerp(0.85, 0.34, fr));
      g.fillStyle = pal.nacht ? pal.hell : pal.tusche;
      g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
      g.strokeStyle = druck || dran > 0.6 ? pal.leucht : pal.nacht ? pal.tusche : pal.hell;
      g.lineWidth = 0.09;
      g.beginPath(); g.arc(0, 0, 0.86, 0, TAU); g.stroke();
      g.fillStyle = g.strokeStyle;
      g.beginPath(); g.moveTo(0.66, 0); g.lineTo(0.02, 0.4); g.lineTo(0.16, 0.09); g.lineTo(-0.58, 0.06); g.lineTo(-0.58, -0.06); g.lineTo(0.16, -0.09); g.lineTo(0.02, -0.4); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }

  const HINWEIS = {
    h: ["Hauptmann", "zweimal stechen"],
    m: ["Mantelträger", "springt auf die andere Seite"],
    w: ["Messerwerfer", "Messer zurückschlagen"],
    s: ["Schildträger", "warten, bis er ausholt"],
    l: ["Läufer", "doppelt so schnell"],
  };
  function hinweise(t) {
    const S = state.S;
    if (state.phase === "bereit" || state.endet) return;
    for (const f of S.da) {
      if (f.art === "g" || f.weg || f.nr > S.bogen || state.gezeigt.has(f.art)) continue;
      const s = kern.ort(f, t);
      if (s < (f.art === "l" ? 8.6 : 6.9) && s > K.R && t >= f.ab) {
        if (hinweis(f.art)) state.hinweis = { art: f.art, t0: state.zeit };
        else state.gezeigt.add(f.art);
      }
    }
  }
  function zeichneTafeln(pal) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const oben = view.frei * view.dpr, d = view.dpr;
    const breit = Math.min(view.W, 620 * d);
    const b = state.banner;
    if (b) {
      const k = (state.zeit - b.t0) / b.dauer;
      if (k > 1) state.banner = null;
      else if (k > 0) {
        const ein = clamp(k * 6, 0, 1), aus = clamp((k - 0.82) / 0.18, 0, 1);
        const px = breit * 0.15, y = oben + px * 1.35;
        const L = breit * (b.klein.length > 24 ? 0.86 : 0.72), e = 1 - (1 - ein) ** 3;
        const x0 = view.cx - L / 2 + L * aus * aus, x1 = view.cx - L / 2 + L * e;
        hieb(g, x0, x1, y, px * 1.5, pal.nacht ? pal.rot : pal.tusche, 3);
        if (ein >= 1 && aus < 0.5) {
          g.globalAlpha = 1 - aus * 2;
          schrift(g, b.gross, view.cx, y + px * 0.12, px * 0.92, pal.nacht ? pal.hell : pal.leucht);
          schrift(g, b.klein, view.cx, y + px * 0.56, px * (b.klein.length > 24 ? 0.29 : 0.36), pal.nacht ? pal.hell : "#fff4dc");
          g.globalAlpha = 1;
        }
      }
    }
    const h = state.hinweis;
    if (h) {
      const k = (state.zeit - h.t0) / 2.5;
      if (k > 1 || state.endet) state.hinweis = null;
      else {
        const [a, c] = HINWEIS[h.art];
        const px = Math.min(27 * d, breit * 0.062), y = oben + px * (view.hoch ? 1.7 : 1.5);
        const ein = clamp(k * 9, 0, 1), aus = clamp((k - 0.9) / 0.1, 0, 1), e = 1 - (1 - ein) ** 3;
        const L = px * Math.max(9, 2.2 + 0.42 * c.length);
        hieb(g, view.cx - L / 2 + L * aus, view.cx - L / 2 + L * e, y, px * 2.5, farbeVon(h.art, BLAETTER[0]), 8);
        if (ein > 0.5 && aus <= 0) {
          g.globalAlpha = ein * 2 - 1;
          schrift(g, a, view.cx, y - px * 0.12, px, h.art === "h" || h.art === "d" ? "#17110f" : "#ffffff");
          schrift(g, c, view.cx, y + px * 0.78, px * 0.74, h.art === "h" || h.art === "d" ? "#17110f" : "#ffffff");
          g.globalAlpha = 1;
        }
      }
    }
  }

  // Der Blattwechsel: ein Pinselhieb über den ganzen Schirm. e: wie weit er
  // ist (0…1); zu: er deckt zu, sonst gibt er das neue Blatt frei.
  function zeichneWechsel(e, zu, farbe) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const W = view.W, H0 = view.H, n = 9, sch = Math.min(H0, W) * 0.3;
    for (let lage = 0; lage < 2; lage += 1) {
      const vor = lage ? 0 : W * 0.15 * (1 - Math.abs(2 * e - 1) * 0.5);
      g.fillStyle = lage ? "#140c0d" : farbe;
      g.beginPath();
      const kante = (i, saat) => -0.2 * W + e * (W * 1.4 + sch) - (i / (2 * n)) * sch + W * 0.16 * (i % 2 ? 0.08 : hash01(i * 1.7 + saat));
      const aussen = zu ? -9 : W + 9;
      g.moveTo(aussen, 0);
      for (let i = 0; i <= 2 * n; i += 1) g.lineTo(kante(i, zu ? 2 : 7) + (zu ? vor : -vor), (i / (2 * n)) * H0);
      g.lineTo(aussen, H0);
      g.closePath();
      g.fill();
    }
  }
  // Auf der schwarzen Tusche dazwischen steht, was kommt.
  function zeichneTitel(nr, k) {
    const pal = blattVon(nr), px = Math.min(view.W * 0.3, view.H * 0.3), y = view.H * 0.47;
    const gr = 1 + 0.06 * k;
    g.fillStyle = pal.nacht ? pal.scheibe : pal.rot;
    if (nr % BLAETTER.length === 5) g.fillStyle = pal.papier;
    g.beginPath(); g.arc(view.cx, y - px * 0.3, px * 0.95 * gr, 0, TAU); g.fill();
    schrift(g, roemisch(nr + 1), view.cx, y, px * 0.86 * gr, "#fff4dc");
    schrift(g, blattVon(nr).name, view.cx, y + px * 1.08, px * 0.3, "#fff4dc");
  }

  function zeichnen() {
    if (!g || !state.S) return;
    const S = state.S;
    const pal = blattVon(state.blatt);
    if (arbeitNr !== state.blatt) {
      blattAuflegen(state.blatt);
      for (const k of state.kleckse) k.drin = false;
    }
    const t = bildzeit();
    state.schwenk = clamp(state.kam + state.ruckX, -RAND, RAND) * view.m;
    state.stoss = clamp(state.ruck, 0, 0.3) * view.m;
    hinweise(t);
    const bl = blaetter.get(state.blatt % BLAETTER.length);
    const neg = state.negativ > state.zeit;
    const wie = neg ? "negativ" : "";
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    if (neg) {
      // Das Blatt schlägt um: Tusche als Grund, eine einzige Farbe.
      g.fillStyle = pal.tusche;
      g.fillRect(0, 0, view.W, view.H);
      welt(g);
      g.fillStyle = pal.rot;
      g.beginPath(); g.arc(0, view.sy, view.sr * 1.12, 0, TAU); g.fill();
      g.fillStyle = pal.nacht ? pal.papier : pal.hell;
      g.beginPath(); g.ellipse(0, -0.02, XF + 0.5, 0.09, 0, 0, TAU); g.fill();
    } else {
      g.drawImage(bl.a, Math.round(-view.rand + state.schwenk * 0.4), 0);
      zeichneLeben(pal);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(arbeit, Math.round(-view.rand + state.schwenk), Math.round(state.stoss));
      zeichneKleckse();
      zeichneReichweite(t, pal);
      zeichneGeister();
    }
    zeichneGegner(t, pal, wie);
    zeichneMeister(t, pal, wie);
    zeichneHeld(pal, wie);
    zeichneFlieger(wie);
    if (!neg) zeichneWirkung(pal);
    zeichneKnoepfe(t, pal);
    zeichneTafeln(pal);
    // Der Wechsel zum nächsten Blatt, zur Spielzeit: zu, der Titel, auf.
    if (!state.endet) {
      const B = S.W.bogen[S.bogen];
      const bis = B ? B.t1 - t : 9, seit = B && S.bogen ? t - B.t0 : 9;
      if (state.ruhig) {
        // Ohne Bewegung: nur die schwarze Karte mit dem Titel.
        if (bis < 0.3 && bis > 0) { zeichneWechsel(1, true, pal.rot); zeichneTitel(S.bogen + 1, 0.3); }
        else if (seit < 0.3) { zeichneWechsel(0, false, pal.rot); zeichneTitel(S.bogen, 0.3); }
      } else if (bis < 0.62 && bis > 0) {
        zeichneWechsel(clamp((0.62 - bis) / 0.34, 0, 1), true, blattVon(S.bogen + 1).rot);
        if (bis < 0.3) zeichneTitel(S.bogen + 1, 0.3 - bis);
      } else if (seit < 0.3) {
        zeichneWechsel(0, false, pal.rot);
        zeichneTitel(S.bogen, 0.3 + seit);
      } else if (seit < 0.72) zeichneWechsel((seit - 0.3) / 0.42, false, pal.rot);
      else if (state.phase !== "zuschauen" && state.zeit < 0.55 && S.ms === 0) zeichneWechsel(0.1 + (state.zeit / 0.55) * 0.9, false, pal.rot);
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: dieselbe Garde, und jeder Stich fällt in den
  // Schritt, in dem er damals fiel.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  // Einen aufgezeichneten Lauf bis zur Zeit bis (ms) nachspielen: Vor jedem
  // Schritt schaut er in die Probe, die den Schritt enthält – zählt sie einen
  // Stich mehr, und fiel der letzte in diesen Schritt, wird hier gestochen.
  function nachspielen(S, lauf, bis, jeSchritt, max = 2000, zeigen = false) {
    const probe = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!S.aus && S.ms + K.TAKT_MS <= bis + 1e-6 && n < max) {
      if (S.tick > 0 && S.tick % K.EIN === 0 && Math.round(lauf.ort(S.ms)?.c || 0) >= 10) {
        // Damals war hier Schluss (die Zeit des Abends war um).
        S.ereignis.length = 0;
        kern.enden(S, "zeit", 0);
        jeSchritt(S);
        break;
      }
      const o = lauf.ort(probe * (Math.floor(S.tick / K.EIN) + 1));
      if (o && Math.round(o.a) > S.tipps && Math.round(o.b) === S.tick + 2) {
        const d = Math.round(o.c) % 10 === 1 ? -1 : 1;
        kern.tippen(S, d);
        if (zeigen) druckZeigen(d);
      }
      kern.schritt(S);
      jeSchritt(S);
      n += 1;
    }
  }

  function zuschauenTakt(dt) {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    if (!state.endet) {
      nachspielen(S, lauf, t, nachSchritt, 2000, true);
      state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    } else S.ms += dt * 1000;
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp (er zieht nur den Degen) – oder im
  // Live-Modus zum gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.held.art = "gruss";
    state.held.t0 = state.zeit;
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    ton("musketier.stahl", { laut: 0.7, hoehe: 1.4 }, 0);
    ton("musketier.hieb", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }
  function druckZeigen(d) { if (d < 0) state.druck.l = state.zeit; else state.druck.r = state.zeit; }

  // Ein Tipp: d −1 links, 1 rechts.
  function tippe(d) {
    if (state.phase === "bereit") {
      druckZeigen(d);
      state.held.dir = d;
      losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    druckZeigen(d);
    kern.tippen(state.S, d);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(Math.floor(zufall.zahl() * 4294967296)));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, blatt: 0, serie: 0,
      kam: 0, ruck: 0, ruckX: 0, schwenk: 0, stoss: 0, negativ: 0, banner: null, hinweis: null, meister: null, taeter: null,
    });
    state.ziel = { a: 0, b: 0, c: 0 };
    state.held = { x: 0, dir: 1, art: "garde", t0: -9, ziel: 0, dauer: 0 };
    state.druck = { l: -9, r: -9 };
    for (const l of ["flieger", "dinge", "kleckse", "striche", "zahlen", "wellen"]) state[l] = [];
    for (const p of teile) p.leben = 0;
    heldP.set(H.garde);
    um.da = false;
    geisterLaeufe = new WeakMap();
    state.gezeigt = new Set();
    state.ruhig = ruhig();
    state.gesehen = gesehenLesen();
    state.neuling = !(Number(store.read()?.runs) >= 3);
    if (arbeitNr >= 0) arbeitNr = -1;       // ein frisches Blatt, ohne Kleckse
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt mus-prompt", "Tippe links oder rechts, sobald ein Gegner in Reichweite ist. Wer ins Leere sticht, steht kurz ohne Deckung da.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
    const start = performance.now();
    zahlEl.textContent = "0";
    const lauf = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const GRUND_TEXT = {
    g: "Vom Gardisten getroffen",
    h: "Vom Hauptmann getroffen",
    m: "Vom Mantelträger getroffen",
    w: "Vom Messer getroffen",
    s: "Vom Schildträger getroffen",
    l: "Vom Läufer getroffen",
    duell: "Im Duell unterlegen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    const S = state.S;
    if (!state.endet) { state.dauer = S.ms / 1000; S.aus = true; aufzeichnen(); }
    state.phase = "ende";
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: jeder Stich, die an der Spitze
    // noch einmal, die gewonnenen Duelle.
    const stiche = punkte - S.spitzen - S.meister;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${stiche} ${stiche === 1 ? "Stich" : "Stiche"}`, punkte: stiche },
        { was: `${S.spitzen} mit der Spitze`, punkte: S.spitzen },
        ...(S.duelle ? [{ was: `${S.duelle} ${S.duelle === 1 ? "Duell" : "Duelle"}`, mal: `× ${K.MEISTER}`, punkte: S.meister }] : []),
      ],
      detail: [GRUND_TEXT[state.grund] || "", blattVon(state.blatt).name, `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Musketier",
    area: "geschwindigkeit",
    accent: "#D81E36",
    accentDark: "#8e0f24",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "musketeer", fassung: "m2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "musketeer", host, art: "tempo", fassung: "m2", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Tippen: Die linke Bildhälfte sticht links, die rechte rechts – mit so
  // vielen Fingern, wie man will.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, select, textarea, .cm-overlay")) return;
    if (event.button !== undefined && event.button > 0) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const r = host.getBoundingClientRect();
    tippe(event.clientX < r.left + r.width / 2 ? -1 : 1);
  });
  host.addEventListener("contextmenu", (event) => { if (event.target.closest(".mus-feld")) event.preventDefault(); });
  const TASTEN = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1, A: -1, D: 1 };
  document.addEventListener("keydown", (event) => {
    const d = TASTEN[event.key];
    if (!d) return;
    if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    tippe(d);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Fahrplan als Text: die ersten n Gegner – für «derselbe Lauf».
  function kursText(n = 20) {
    const W = kern.neueWelt(state.S.W.saat);
    for (let t = 1; W.liste.length < n; t += 20) kern.weltBis(W, t);
    return W.liste.slice(0, n).map((f) => `${f.seite < 0 ? "L" : "R"}${f.art}${f.T.toFixed(2)}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappMusketier = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, tippe,
    // Der eingebaute Pilot spielt (true, oder { spaet } ms) oder die Hand.
    autopilot(an) { state.autopilot = an ? (typeof an === "object" ? an : {}) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Wie lange jeder Malschritt der sechs Blätter braucht (ms).
    malzeit() {
      return BLAETTER.map((_, nr) => {
        const bl = { a: leinwand(view.W + 2 * view.rand, view.H), b: leinwand(view.W + 2 * view.rand, view.H) };
        const qa = bl.a.getContext("2d", { alpha: false }), qb = bl.b.getContext("2d"), plan = blattPlan(nr);
        return [...plan.A(qa).map((f) => [f, qa]), ...plan.B(qb).map((f) => [f, qb])].map(([f, q]) => { const t0 = performance.now(); f(); q.getImageData(0, 0, 1, 1); return Math.round(performance.now() - t0); });
      });
    },
  };
})();
