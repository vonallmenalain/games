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
          f.vk = Math.min(erstesMal ? 3.4 : 2.35 * v, 5.9);
          f.stand = 5.1;
          f.wurf = f.T - (f.stand - K.R) / f.vk;
          f.holt = erstesMal ? 0.75 : klemm(0.62 * b, 0.26, 0.5);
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
