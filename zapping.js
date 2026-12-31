// Zapping
// =======
// Grosis alter Röhrenfernseher schaltet von selbst um. Alle paar Sekunden
// läuft ein anderer Kanal, und jeder stellt eine Aufgabe in einem Wort:
// SPRING! BAU! WISCH! FINGER WEG! Geschafft – weiter. Nicht geschafft – eine
// von drei Sicherungen brennt durch. Nach sechs Kanälen ist Sendepause, dann
// läuft alles schneller; nach zwölf kommt ein Spielfilm mit mehreren Hürden am
// Stück, der eine Sicherung zurückbringt.
//
// Jeder Kanal hat seinen eigenen Stil: Pixelgrafik, Film noir, Holzschnitt,
// Tusche, Neon, Scherenschnitt, Wetterkarte … Zusammen hält sie das Röhrenbild.
//
// Aufbau:
//   kernBauen()   die Regel, ohne Bild und Ton: das Programm aus der Saat, die
//                 21 Kanäle (KANAL), Punkte, Sicherungen, Tempo
//   pilotBauen()  der eingebaute Spieler (Vorführung, Prüfungen, Simulation)
//   BILD          je Kanal der vorgemalte Hintergrund und das bewegte Bild
//   Stube         Zimmer, Gerät, Kater, Licht: eigene Ebenen, nur bei Bedarf
//                 neu gemalt
//   Lauf          Eingabe, Takt, Aufzeichnung, Klang, Tafel
//
// Ein neuer Kanal braucht: KANAL.<id> im Kern (neu, schritt, ende, pilot) und
// BILD.<id> (licht, hg, mal). Alles andere kommt von selbst.
(() => {
  "use strict";
  const host = document.getElementById("zap-stage") || document.querySelector("[data-spiel=channelZap]");
  if (!host || document.body.dataset.page !== "zapping") return;

  // Der Zufall der Runde: gestellt vom Spiel, damit Gegner und Aufzeichnungen
  // dasselbe Programm sehen.
  const zufall = window.LernappZufall?.fuer?.("channelZap") || { fest: false, neu() {}, zahl: Math.random };

  // --- Kern: Anfang ---
  // Der Kern: Programm, Kanäle, Sicherungen und Pilot – ohne Bild und ohne Ton.
  // Alle Masse in Bildeinheiten: Der Bildschirm ist K.B breit und K.H hoch, y
  // wächst nach unten.
  function kernBauen(Z0 = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); EIN Schritte (33 ms) liegen in einer
      // Probe der Aufzeichnung. Tippen zählt auf den Schritt genau.
      TAKT_MS: 11, EIN: 3,
      B: 100, H: 90,
      // Drei Sicherungen; nach BLOCK Kanälen die Sendepause, nach FILM ein Spielfilm.
      SICHER: 3, BLOCK: 6, FILM: 12,
      // Das Tempo: im ersten Block 1, dann je Block T_PLUS schneller; ab dem
      // T_KNICK. Block kommt je Block um T_MEHR anders viel dazu: Es zieht
      // rasch an und steigt danach flacher weiter.
      T_PLUS: 0.65, T_KNICK: 2, T_MEHR: -0.42,
      // Ab diesem Kanal (von 0 gezählt) gilt Stufe 2 und Stufe 3.
      STUFE2: 4, STUFE3: 8,
      // Punkte: je Kanal PUNKTE, dazu 0 bis BONUS für Genauigkeit oder Mut; im
      // Film je Hürde FILM_STUECK und fürs Durchhalten FILM_GANZ.
      PUNKTE: 10, BONUS: 5, FILM_STUECK: 5, FILM_GANZ: 20,
      // Umschalten, Nachspiel (geschafft / durchgebrannt), Sendepause, Vorspann (s).
      VOR: 0.72, VOR_MIN: 0.46, NACH: 0.46, NACH_AUS: 0.85, PAUSE: 1.75, VORSPANN: 1.5,
      ...Z0,
    };
    const DT = K.TAKT_MS / 1000;
    const TAU = Math.PI * 2;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;

    // Ein eigener Würfel je Kanal: Wie viele Zahlen der eine braucht, ändert
    // nichts am nächsten.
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

    // Geschafft (mit 0 bis 5 Punkten dazu) oder durchgebrannt (mit Grund).
    const gut = (Z, bonus) => { if (!Z.aus) { Z.aus = 1; Z.bonus = Math.round(klemm(bonus, 0, K.BONUS)); } };
    const weg = (Z, grund) => { if (!Z.aus) { Z.aus = -1; Z.grund = grund; } };
    // Genauigkeit: 5 in der Mitte, 0 am Rand des Erlaubten.
    const genau = (d, grenze) => 5.4 * (1 - Math.abs(d) / grenze);
    const wink = (a) => { let w = a % TAU; if (w > Math.PI) w -= TAU; if (w < -Math.PI) w += TAU; return w; };

    // Ein Wisch: Was der Finger zieht, sammelt sich und verebbt; über WISCH
    // Einheiten in einer Richtung ist es ein Wisch. Er verebbt in echter Zeit:
    // Die Hand wird nicht schneller, wenn das Programm schneller läuft. Danach
    // zählt erst der nächste Ansatz: Finger weg oder kurz still.
    const WISCH = 9;
    function wischen(Z, dt, E) {
      const W = Z.wi || (Z.wi = { x: 0, y: 0, zu: false });
      if (W.zu) {
        // Erst wenn die Hand ruht oder neu ansetzt, zählt der nächste Wischer.
        if (E.neu || (E.probe && Math.abs(E.dx) + Math.abs(E.dy) < 0.3)) { W.zu = false; W.x = 0; W.y = 0; }
        else return "";
      }
      const k = Math.exp(-DT / 0.16);
      W.x = W.x * k + E.dx;
      W.y = W.y * k + E.dy;
      const ax = Math.abs(W.x), ay = Math.abs(W.y);
      if (Math.max(ax, ay) < WISCH || Math.max(ax, ay) < 1.35 * Math.min(ax, ay)) return "";
      const wo = ax > ay ? (W.x > 0 ? "re" : "li") : (W.y > 0 ? "ru" : "ho");
      W.zu = true;
      return wo;
    }

    // -------------------------------------------------------------------------
    // Die Kanäle
    // -------------------------------------------------------------------------
    // wort: die Aufgabe; geste: tipp, halten, seiten (links/rechts), hoch,
    // runter, wisch, saege, senk, waag, warten, nichts. hoch10: So stark zieht
    // das Tempo die Zeit des Kanals mit (1 ganz; wo die Reaktion zählt, weniger).
    // neu(Z, st, r, n): die Aufgabe auf Stufe st (1 bis 3), r der Würfel; n
    // die Zahl der Hürden im Spielfilm. schritt(Z, dt, E): einen Schritt weiter.
    // pilot(Z, p, A): was der eingebaute Spieler tut (A.an, A.li, A.re, A.zx,
    // A.zy); p.v wie viel später er etwas sieht (s), p.s wie sehr er in der
    // Zeit streut, p.f wie sehr im Ort, p.lese ab wann er weiss, worum es geht.
    const KANAL = {};

    // --- Kaminfeger: rechtzeitig an die andere Wand springen --------------------
    KANAL.kamin = {
      titel: "Kaminfeger", wort: "SPRING!", geste: "tipp", hoch10: 1, weich: ["t", "weg", "px"], leicht: 2,
      hinweis: "Tippen: hinüber an die andere Wand",
      neu(Z, st, r, n) {
        Z.v = 46; Z.weg = 0; Z.seite = r() < 0.5 ? 0 : 1; Z.start = Z.seite; Z.luft = -1; Z.px = Z.seite;
        Z.spruenge = 0; Z.mut = 0;
        const film = n > 0;
        const zahl = film ? n : st;
        const ab = film ? 0.86 : [0, 0, 0.86, 0.68][st];
        // Hürden: Balkone, Blumenkisten, Laternen – abwechselnd links und rechts.
        const h = [];
        let t = film ? 1.7 : [0, 1.75, 1.45, 1.3][st];
        t += r() * 0.35;
        let s = Z.seite;
        if (!film && st === 1) h.push({ s: 1 - s, t: t - 1.02 - r() * 0.1, art: 0 });
        else if (t > 1.2) h.push({ s: 1 - s, t: t - 0.72, art: 1 });
        for (let i = 0; i < zahl; i += 1) {
          h.push({ s, t, art: Math.floor(r() * 3) });
          s = 1 - s;
          t += film ? Math.max(0.6, ab - i * 0.045) + r() * 0.12 : ab + r() * 0.16;
        }
        Z.h = h.map((o) => ({ ...o, y: o.t * Z.v, hoch: 4.2 }));
        Z.letzte = Z.h[Z.h.length - 1];
        Z.soll = zahl;
        Z.dauer = Z.letzte.t + 0.42;
        Z.stueck = 0;
      },
      // Der Feger steht auf Y0; eine Hürde ist bei Y0 - (y - weg).
      schritt(Z, dt, E) {
        Z.weg += Z.v * dt;
        if (Z.luft < 0) {
          if (E.neu) {
            Z.luft = 0; Z.spruenge += 1;
            // Mut: Wie knapp vor der Hürde auf der eigenen Seite?
            const nah = Z.h.find((o) => o.s === Z.seite && o.y > Z.weg);
            if (nah && !nah.gezaehlt) { nah.gezaehlt = true; Z.mut += klemm(5.6 - ((nah.y - Z.weg - 9) / Z.v) * 9.5, 0, 5); }
            Z.ev = "sprung";
          }
        } else {
          Z.luft += dt / 0.25;
          if (Z.luft >= 1) { Z.luft = -1; Z.seite = 1 - Z.seite; Z.px = Z.seite; Z.ev = "wand"; }
          else { const k = Z.luft; Z.px = Z.seite ? 1 - k : k; }
        }
        for (const o of Z.h) {
          const d = o.y - Z.weg;
          if (d < -14 || d > 30) continue;
          const nahe = o.s ? Z.px > 0.7 : Z.px < 0.3;
          if (nahe && Math.abs(d) < o.hoch + 3.8) { weg(Z, ["am Blumenkistchen", "an der Laterne", "am Balkon"][o.art]); return; }
          if (d < -8.5 && !o.vorbei) { o.vorbei = true; if (o.gezaehlt) { Z.stueck += 1; Z.ev = Z.ev || "vorbei"; } }
        }
        if (Z.weg > Z.letzte.y + 9) gut(Z, Z.mut / Z.soll);
      },
      pilot(Z, p, A) {
        A.an = false;
        if (Z.luft >= 0) { p.lead = null; return; }
        if (p.lead == null) p.lead = 0.24 + p.v * 0.5 + p.n(p.s) * Z.f;
        const nah = Z.h.find((o) => o.s === Z.seite && o.y > Z.weg - 4);
        if (!nah || Z.t < p.lese * Z.f) return;
        const tti = (nah.y - Z.weg - 8) / Z.v;
        // Drüben frei?
        const dort = Z.h.some((o) => o.s !== Z.seite && Math.abs(o.y - (Z.weg + 0.2 * Z.v)) < 13);
        if (tti < p.lead && (!dort || tti < 0.06)) A.an = true;
        else if (tti < p.lead + 0.5 && !dort && tti > 0.2 && Z.h.some((o) => o.s !== Z.seite && o.y > Z.weg && o.y < nah.y + 12 && (nah.y - Z.weg) / Z.v < 0.6)) A.an = true;
      },
    };

    // --- Turmbau: den Block im richtigen Moment absetzen -------------------------
    KANAL.turm = {
      titel: "Turmbau", wort: "ABSETZEN!", geste: "tipp", hoch10: 0.85, weich: ["t"], leicht: 2,
      hinweis: "Tippen, wenn der Block über dem Turm hängt",
      neu(Z, st, r) {
        Z.bw = [0, 27, 22, 18.5][st];
        Z.per = [0, 2.7, 2.2, 1.85][st];
        Z.von = r() < 0.5 ? -1 : 1;
        Z.x0 = 50 + (r() - 0.5) * [0, 10, 18, 22][st];
        Z.still = [0, 0.55, 0.35, 0.25][st];
        Z.dauer = Z.still + Z.per * 1.12;
        Z.fall = -1; Z.fx = 0; Z.stock = 3 + Math.floor(r() * 3); Z.farbe = Math.floor(r() * 4);
        Z.dx = 0;
      },
      ort(Z, t) { return 50 + Z.von * 35 * Math.cos((TAU * Math.max(0, t - Z.still)) / Z.per); },
      schritt(Z, dt, E) {
        if (Z.fall < 0) {
          if (E.neu) { Z.fall = 0; Z.fx = KANAL.turm.ort(Z, Z.t); Z.ev = "los"; Z.dauer = Z.t + 2; Z.uhr = false; }
          return;
        }
        Z.fall += dt / 0.3;
        if (Z.fall >= 1) {
          Z.fall = 1;
          Z.dx = Z.fx - Z.x0;
          const g = Z.bw * 0.55;
          if (Math.abs(Z.dx) <= g) gut(Z, genau(Z.dx, g)); else weg(Z, "neben den Turm gesetzt");
        }
      },
      ende: (Z) => weg(Z, "Block nie abgesetzt"),
      pilot(Z, p, A) {
        // Die nächste Mitte nach dem Lesen, mit eigenem Zielfehler.
        if (p.ziel == null) {
          const ab = Math.max(p.lese * Z.f, 0.05);
          let best = 0;
          for (let t = ab + 0.02; t < Z.dauer; t += 0.01) {
            const a = KANAL.turm.ort(Z, t - 0.01) - Z.x0, b = KANAL.turm.ort(Z, t) - Z.x0;
            if (a * b <= 0) { best = t; break; }
          }
          p.ziel = (best || Z.dauer - 0.1) + p.n(p.s) * Z.f;
        }
        A.an = Z.t >= p.ziel && Z.fall < 0;
      },
    };

    // --- Tresor: tippen, wenn der Zeiger auf der Kerbe steht ----------------------
    KANAL.tresor = {
      titel: "Tresor", wort: "KNACK IHN!", geste: "tipp", hoch10: 0.8, weich: ["t", "w"], leicht: 1,
      hinweis: "Tippen, wenn der Zeiger auf der Kerbe steht",
      neu(Z, st, r) {
        Z.n = st; Z.i = 0;
        Z.om = [0, 2.9, 3.3, 3.5][st];
        Z.hw = [0, 0.38, 0.35, 0.33][st];
        Z.ri = r() < 0.5 ? -1 : 1;
        Z.w = r() * TAU;
        Z.kerbe = Z.w + Z.ri * Z.om * ([0, 1.25, 1.05, 0.9][st] + r() * 0.35);
        Z.weiter = Array.from({ length: 3 }, () => 0.72 + r() * 0.4);
        Z.summe = 0;
        Z.dauer = [0, 3.6, 3.9, 4.2][st];
        Z.klick = -9;
      },
      schritt(Z, dt, E) {
        Z.w += Z.ri * Z.om * dt;
        if (!E.neu) return;
        const d = wink(Z.w - Z.kerbe);
        if (Math.abs(d) > Z.hw) { weg(Z, "neben der Kerbe"); return; }
        Z.summe += genau(d, Z.hw);
        Z.i += 1; Z.klick = Z.t; Z.ev = "klick";
        if (Z.i >= Z.n) { gut(Z, Z.summe / Z.n); return; }
        // Der Zeiger kehrt um, die nächste Kerbe kommt.
        Z.ri = -Z.ri;
        Z.kerbe = Z.w + Z.ri * Z.om * Z.weiter[Z.i];
      },
      ende: (Z) => weg(Z, "der Tresor blieb zu"),
      pilot(Z, p, A) {
        if (p.i !== Z.i) { p.i = Z.i; p.err = p.n(p.s) * Z.f; }
        A.an = false;
        if (Z.t < p.lese * Z.f || Z.t - Z.klick < 0.12) return;
        const d = wink(Z.w - Z.kerbe) * Z.ri + p.err * -Z.om;
        if (d >= 0 && d < 0.3 + Math.abs(p.err) * Z.om) A.an = true;
      },
    };

    // --- Drehscheibe: der Pfeil fliegt, die goldene Ecke kommt --------------------
    KANAL.scheibe = {
      titel: "Drehscheibe", wort: "WIRF!", geste: "tipp", hoch10: 1, weich: ["t", "w"], leicht: 1,
      hinweis: "Tippen: Der Pfeil muss ins goldene Feld",
      neu(Z, st, r) {
        Z.om = [0, 2.5, 3.1, 3.4][st] * (r() < 0.5 ? -1 : 1);
        Z.hw = [0, 0.44, 0.38, 0.35][st];
        // w: der Winkel des goldenen Feldes; getroffen wird unten (PI / 2).
        Z.w = Math.PI / 2 - Z.om * ([0, 1.3, 1.05, 0.95][st] + r() * 0.5);
        Z.wechsel = st === 3 ? 1.9 : 99;
        Z.flug = -1; Z.dauer = [0, 4.0, 3.6, 3.7][st];
        Z.pfeile = Array.from({ length: st }, (_, i) => Math.PI / 2 + Z.hw * 2.2 + (i + r()) * 1.5);
        Z.dw = 0;
      },
      schritt(Z, dt, E) {
        const o = Z.t > Z.wechsel ? -Z.om : Z.om;
        Z.w += o * dt;
        if (Z.flug < 0) { if (E.neu) { Z.flug = 0; Z.ev = "wurf"; Z.dauer = 99; Z.uhr = false; } return; }
        Z.flug += dt / 0.13;
        if (Z.flug < 1) return;
        Z.flug = 1;
        const d = wink(Z.w - Math.PI / 2);
        Z.dw = d;
        if (Math.abs(d) <= Z.hw) gut(Z, genau(d, Z.hw)); else weg(Z, "neben das goldene Feld");
      },
      ende: (Z) => weg(Z, "der Pfeil blieb in der Hand"),
      pilot(Z, p, A) {
        if (p.err == null) p.err = p.n(p.s * 1.1) * Z.f;
        A.an = false;
        if (Z.flug >= 0 || Z.t < p.lese * Z.f) return;
        const o = Z.t > Z.wechsel ? -Z.om : Z.om;
        const d = wink(Z.w + o * (0.135 - p.err) - Math.PI / 2) * Math.sign(o);
        if (d >= 0 && d < 0.35) A.an = true;
      },
    };

    // --- Dachläufer: springen, je länger gehalten, desto weiter ----------------------
    KANAL.dach = {
      titel: "Dachläufer", wort: "DRÜBER!", geste: "halten", hoch10: 1, weich: ["t", "x", "y"], leicht: 1,
      hinweis: "Halten: Je länger, desto weiter der Sprung",
      XS: 27,
      neu(Z, st, r, n) {
        Z.v = 45; Z.x = 0; Z.y = 0; Z.vy = 0; Z.luft = false; Z.halt = 0; Z.puffer = -9; Z.kante = -9; Z.w = 0;
        const film = n > 0;
        const zahl = film ? n : [0, 1, 2, 2][st];
        // Dächer: a von, b bis, h Höhe (nach oben).
        const D = [];
        let bis = Z.v * (film ? 1.6 : [0, 1.6, 1.3, 1.1][st]) + r() * 12;
        let h = 0;
        D.push({ a: -40, b: bis, h, art: 0 });
        for (let i = 0; i < zahl; i += 1) {
          const q = film ? i / (n - 1) : (st - 1) / 2;
          const luecke = lerp(23, 30, klemm(q * 0.6 + r() * 0.4, 0, 1));
          const dh = (film ? i > 1 : st > 1) ? (r() - 0.5) * lerp(6, 11, q) : 0;
          h = klemm(h + dh, -8, 7);
          const a = bis + luecke;
          const lang = i === zahl - 1 ? 140 : lerp(46, 34, q) + r() * 8;
          bis = a + lang;
          D.push({ a, b: bis, h, art: 1 + Math.floor(r() * 3) });
        }
        Z.D = D; Z.i = 0; Z.mut = 0; Z.stueck = 0; Z.soll = zahl;
        Z.ziel = D[D.length - 1].a + 14;
        Z.dauer = Z.ziel / Z.v + 0.2;
      },
      schritt(Z, dt, E) {
        Z.x += Z.v * dt;
        if (E.neu) Z.puffer = Z.t;
        const da = Z.D.find((d) => Z.x >= d.a - 1.2 && Z.x <= d.b + 1.2);
        if (!Z.luft) {
          if (da) { Z.kante = Z.t; Z.y = da.h; }
          // Knapp über die Kante hinaus zählt noch.
          if (Z.t - Z.puffer < 0.1 && Z.t - Z.kante < 0.05) {
            const vorn = Z.D.find((d) => d.b > Z.x - 4);
            if (vorn && !vorn.mut) { vorn.mut = true; Z.mut += klemm(5.7 - (vorn.b - Z.x) / 2.3, 0, 5); }
            Z.luft = true; Z.vy = 71; Z.halt = 0.42; Z.puffer = -9; Z.ev = "sprung";
          } else if (!da) { Z.luft = true; Z.vy = 0; Z.halt = 0; }
        }
        if (Z.luft) {
          const haelt = E.an && Z.halt > 0;
          if (haelt) Z.halt -= dt; else Z.halt = 0;
          Z.vy -= (haelt ? 118 : 335) * dt;
          Z.y += Z.vy * dt;
          if (da && Z.vy <= 0 && Z.y <= da.h) {
            if (Z.y < da.h - 6.5) { weg(Z, "an der Hauswand"); return; }
            Z.y = da.h; Z.vy = 0; Z.luft = false; Z.kante = Z.t; Z.ev = "land";
            const i = Z.D.indexOf(da);
            if (i > Z.i) { Z.i = i; Z.stueck = i; }
          } else if (da && Z.y < da.h - 6.5) { weg(Z, "an der Hauswand"); return; }
          if (Z.y < -34) { weg(Z, "in die Lücke gefallen"); return; }
        }
        if (!Z.luft && Z.x >= Z.ziel) gut(Z, Z.mut / Z.soll);
      },
      ende() {},
      pilot(Z, p, A) {
        if (Z.luft) {
          if (p.halt == null) { A.an = false; return; }
          // Halten, bis der Sprung ohne weiteres Halten reicht.
          const D = Z.D.find((d) => d.a > p.von);
          let x = Z.x, y = Z.y, vy = Z.vy;
          while (!(vy < 0 && y <= D.h) && x < D.a + 40) { vy -= 335 * DT; y += vy * DT; x += Z.v * DT; }
          if (p.halt > 0 && x > D.a + 5 + p.halt) p.halt = 0;
          A.an = p.halt > 0;
          return;
        }
        A.an = false;
        const d = Z.D.find((o) => Z.x <= o.b);
        if (p.lead == null) p.lead = 2.2 + p.v * 9 + p.n(p.s) * Z.f * Z.v;
        if (!d || d === Z.D[Z.D.length - 1] || Z.t < p.lese * Z.f) return;
        if (d.b - Z.x <= p.lead) { A.an = true; p.von = d.b; p.halt = 0.01 + Math.abs(p.n(p.s)) * 45; p.lead = null; }
      },
    };

    // --- Brückenbauer: den Balken wachsen lassen, bis er passt ----------------------
    KANAL.bruecke = {
      titel: "Brückenbauer", wort: "BAU!", geste: "halten", hoch10: 1, weich: ["t", "l", "kipp"], leicht: 2,
      hinweis: "Halten: Der Balken wächst – loslassen, wenn er reicht",
      neu(Z, st, r) {
        Z.luecke = [0, 30, 27, 25][st] + r() * [0, 14, 22, 30][st];
        Z.breit = [0, 15, 12, 9.5][st];
        Z.rate = [0, 35, 45, 54][st];
        Z.l = 0; Z.kipp = 0; Z.lage = 0; // 0 wartet, 1 wächst, 2 fällt
        Z.dauer = [0, 3.5, 3.0, 2.8][st];
        Z.dx = 0;
      },
      schritt(Z, dt, E) {
        if (Z.lage === 0) { if (E.neu) { Z.lage = 1; Z.ev = "wachs"; } return; }
        if (Z.lage === 1) {
          Z.l += Z.rate * dt;
          if (!E.an || Z.l > 62) { Z.lage = 2; Z.ev = "kippt"; Z.dauer = 99; Z.uhr = false; }
          return;
        }
        Z.kipp = Math.min(1, Z.kipp + dt / 0.34 * (0.35 + 1.4 * Z.kipp));
        if (Z.kipp < 1) return;
        Z.dx = Z.l - (Z.luecke + Z.breit / 2);
        if (Math.abs(Z.dx) <= Z.breit / 2 + 0.6) gut(Z, genau(Z.dx, Z.breit / 2 + 0.6));
        else weg(Z, Z.dx < 0 ? "der Balken war zu kurz" : "der Balken war zu lang");
      },
      ende(Z) { if (Z.lage === 1) { Z.lage = 2; Z.dauer = 99; Z.uhr = false; } else weg(Z, "keine Brücke gebaut"); },
      pilot(Z, p, A) {
        if (p.ziel == null) p.ziel = Z.luecke + Z.breit / 2 + p.n(p.s) * Z.f * Z.rate + p.n(p.f * 0.6);
        A.an = Z.lage === 0 ? Z.t >= Math.max(0.05, p.lese * Z.f * 0.8) : Z.lage === 1 && Z.l < p.ziel;
      },
    };

    // --- Liftboy: bündig anhalten -----------------------------------------------------
    KANAL.lift = {
      titel: "Liftboy", wort: "BÜNDIG!", geste: "halten", hoch10: 1, weich: ["t", "y", "tuer"], leicht: 1,
      hinweis: "Halten: Der Lift fährt – auf der Höhe loslassen",
      neu(Z, st, r) {
        Z.ziel = 38 + r() * [0, 14, 22, 24][st];
        Z.vmax = [0, 36, 47, 57][st];
        Z.an_ = 95; Z.brems = [0, 150, 135, 120][st];
        Z.tol = [0, 4.8, 4.0, 3.4][st];
        Z.y = 0; Z.vy = 0; Z.ruhe = 0; Z.fuhr = false; Z.tuer = 0;
        Z.dauer = [0, 4.2, 3.8, 3.6][st];
      },
      schritt(Z, dt, E) {
        if (E.an) { if (!Z.fuhr) Z.ev = "fahrt"; Z.fuhr = true; Z.vy = Math.min(Z.vmax, Z.vy + Z.an_ * dt); Z.ruhe = 0; Z.tuer = 0; }
        else Z.vy = Math.max(0, Z.vy - Z.brems * dt);
        Z.y += Z.vy * dt;
        const d = Z.y - Z.ziel;
        if (d > Z.tol + 3) { weg(Z, "am Stockwerk vorbeigefahren"); return; }
        if (Z.fuhr && Z.vy === 0) {
          Z.ruhe += dt;
          if (Math.abs(d) <= Z.tol) Z.tuer = Math.min(1, Z.ruhe / 0.2);
          else if (d > 0) { weg(Z, "am Stockwerk vorbeigefahren"); return; }
          if (Z.ruhe > 0.2 && Math.abs(d) <= Z.tol) gut(Z, genau(d, Z.tol));
        }
      },
      ende: (Z) => weg(Z, Z.fuhr ? "zwischen zwei Stockwerken" : "der Lift stand still"),
      pilot(Z, p, A) {
        const brems = (Z.vy * Z.vy) / (2 * Z.brems);
        if (p.err == null) p.err = p.n(p.s) * Z.f * Z.vmax + p.n(p.f * 0.5);
        if (Z.fuhr && Z.vy === 0 && Z.y < Z.ziel - Z.tol) {
          // Zu früh los: noch einmal antippen, nach dem Hinsehen.
          p.warte = (p.warte || 0) + DT;
          if (p.warte > p.v + 0.1) { A.an = true; p.err = p.n(p.f * 0.4); p.warte = 0; }
          return;
        }
        A.an = Z.t >= p.lese * Z.f * 0.8 && !(Z.fuhr && Z.vy === 0) && Z.y + brems + Z.vy * DT < Z.ziel + p.err;
      },
    };

    // --- Skispringen: gehockt anfahren, an der Kante loslassen --------------------------
    KANAL.schanze = {
      titel: "Skispringen", wort: "ABSPRUNG!", geste: "halten", hoch10: 1, weich: ["t", "s"], leicht: 0,
      hinweis: "Halten in der Anfahrt – an der Kante loslassen",
      neu(Z, st, r) {
        Z.tk = [0, 2.1, 1.85, 1.7][st] + r() * 0.45;   // dann ist er an der Kante
        Z.fenster = [0, 0.34, 0.27, 0.22][st];
        Z.s = 0; Z.hocke = false; Z.sprung = -1; Z.dauer = Z.tk + 0.4; Z.wind = r();
        Z.ab = 0;
      },
      // Der Weg auf der Schanze, 0 oben bis 1 an der Kante – immer schneller.
      ort: (Z, t) => { const k = klemm(t / Z.tk, 0, 1.2); return 0.18 * k + 0.82 * k * k; },
      schritt(Z, dt, E) {
        Z.s = KANAL.schanze.ort(Z, Z.t);
        if (E.neu) { Z.hocke = true; Z.ev = "hocke"; }
        if (Z.hocke && !E.an) {
          const rest = Z.tk - Z.t;
          Z.ab = rest;
          if (rest > Z.fenster) { weg(Z, "zu früh abgesprungen"); return; }
          gut(Z, 5.5 - (rest / Z.fenster) * 6);
          Z.ev = "sprung";
          return;
        }
        if (Z.t > Z.tk + 0.05) weg(Z, Z.hocke ? "über die Kante gerutscht" : "nicht abgesprungen");
      },
      pilot(Z, p, A) {
        if (p.los == null) p.los = Z.tk - 0.05 - (p.v ? Z.fenster * 0.3 : 0) + p.n(p.s) * Z.f;
        A.an = Z.t >= Math.min(p.lese * Z.f * 0.7, Z.tk - 0.4) && Z.t < p.los;
      },
    };

    // --- Slalom: links und rechts durch die Tore ------------------------------------------
    KANAL.slalom = {
      titel: "Slalom", wort: "SLALOM!", geste: "seiten", hoch10: 1, weich: ["t", "x", "y", "vx"], leicht: 2,
      hinweis: "Links oder rechts halten: durch die Tore",
      YS: 30,
      neu(Z, st, r, n) {
        const film = n > 0;
        const zahl = film ? n : [0, 2, 3, 4][st];
        Z.v = 42; Z.x = 50; Z.vx = 0; Z.y = 0; Z.tore = []; Z.i = 0; Z.eng = 0; Z.stueck = 0;
        let t = film ? 1.6 : [0, 1.5, 1.25, 1.1][st];
        let s = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < zahl; i += 1) {
          const q = film ? i / (n - 1) : (st - 1) / 2;
          const w = lerp(12.5, 9, q);
          const x = klemm(50 + s * (lerp(11, 15, q) + r() * 5), 20, 80);
          Z.tore.push({ y: t * Z.v, x, w });
          s = r() < (st === 3 && !film ? 0.2 : 0.06) ? s : -s;
          t += lerp(1.0, 0.72, q) + r() * 0.08;
        }
        Z.letztes = Z.tore[zahl - 1];
        Z.soll = zahl;
        Z.dauer = Z.letztes.y / Z.v + 0.3;
      },
      schritt(Z, dt, E) {
        const will = (E.re ? 1 : 0) - (E.li ? 1 : 0);
        const ziel = will * 62;
        const a = (will ? 420 : 240) * dt;
        Z.vx += klemm(ziel - Z.vx, -a, a);
        Z.x = klemm(Z.x + Z.vx * dt, 5, 95);
        Z.y += Z.v * dt;
        const T = Z.tore[Z.i];
        if (T && Z.y >= T.y) {
          const d = Z.x - T.x;
          if (Math.abs(d) > T.w + 0.6) { T.aus = true; weg(Z, "am Tor vorbei"); return; }
          Z.eng += klemm(6.2 - (T.w - Math.abs(d)) * 0.85, 0, 5);
          T.ok = true; Z.i += 1; Z.stueck = Z.i; Z.ev = "tor";
        }
        if (Z.i >= Z.soll && Z.y > Z.letztes.y + 5) gut(Z, Z.eng / Z.soll);
      },
      ende() {},
      pilot(Z, p, A) {
        A.li = false; A.re = false;
        const T = Z.tore[Z.i];
        if (!T || Z.t < p.lese * Z.f) return;
        if (p.i !== Z.i) { p.i = Z.i; p.e = p.n(p.f * 1.4) - Math.sign(T.x - Z.x) * T.w * (p.v ? 0.5 : 0.72); p.seh = Z.t + p.v * Z.f * 0.4; }
        if (Z.t < p.seh) return;
        // Wohin er rutschte, wenn er jetzt losliesse.
        const weit = Z.x + (Z.vx * Math.abs(Z.vx)) / 480;
        const d = T.x + p.e - weit;
        if (Math.abs(d) < 1.6 + p.f * 0.5) return;
        if (d < 0) A.li = true; else A.re = true;
      },
    };

    // --- Penalty: der Goalie hechtet in die richtige Ecke ------------------------------------
    KANAL.goalie = {
      titel: "Penalty", wort: "HECHTE!", geste: "seiten", hoch10: 0.5, weich: ["t"], leicht: 1,
      hinweis: "Schau, wohin er schiesst – dann links oder rechts",
      neu(Z, st, r) {
        Z.ecke = r() < 0.5 ? -1 : 1;
        Z.ts = 1.35 + r() * 0.8;                      // der Schuss
        Z.vorher = [0, 0.34, 0.24, 0.16][st];         // so lange vorher verrät er die Ecke
        Z.flug = [0, 0.74, 0.66, 0.6][st];
        Z.finte = st === 3 && r() < 0.6;               // erst in die andere Richtung angetäuscht
        Z.hoehe = r(); Z.hecht = 0; Z.th = -1;
        Z.dauer = Z.ts + Z.flug + 0.02;
      },
      schritt(Z, dt, E) {
        if (!Z.hecht && (E.liN || E.reN)) {
          Z.hecht = E.liN ? -1 : 1; Z.th = Z.t; Z.ev = "hecht";
          // Zu früh: Der Schütze sieht es und nimmt die andere Ecke.
          if (Z.t < Z.ts - Z.vorher - 0.02) { Z.ecke = -Z.hecht; Z.zufrueh = true; }
        }
        if (Z.t < Z.ts + Z.flug - DT) return;
        const rest = Z.ts + Z.flug - Z.th;
        if (!Z.hecht) weg(Z, "stehen geblieben");
        else if (Z.hecht !== Z.ecke) weg(Z, Z.zufrueh ? "zu früh gehechtet" : "in die falsche Ecke");
        else if (rest < 0.17) weg(Z, "zu spät gehechtet");
        else gut(Z, 5.4 - Math.max(0, Z.th - Z.ts) * 11);
      },
      ende() {},
      pilot(Z, p, A) {
        if (p.wann == null) {
          p.wann = Z.ts - Z.vorher + (Z.finte ? Z.vorher * 0.6 : 0) + 0.03 + (p.v ? p.v + Math.abs(p.n(p.s)) + 0.07 : 0) * Z.f;
          p.falsch = p.v && p.rnd() < p.irr;
        }
        const jetzt = Z.t >= p.wann && !Z.hecht;
        const ri = p.falsch ? -Z.ecke : Z.ecke;
        A.li = jetzt && ri < 0; A.re = jetzt && ri > 0;
      },
    };

    // --- Quiz: links oder rechts --------------------------------------------------------------
    KANAL.quiz = {
      titel: "Quizshow", wort: "RECHNE!", geste: "seiten", hoch10: 0.5, weich: ["t"], leicht: 0,
      hinweis: "Welche Antwort stimmt? Links oder rechts",
      neu(Z, st, r) {
        const z = (a, b) => a + Math.floor(r() * (b - a + 1));
        let a, b, e, f;
        if (st === 1) { a = z(6, 9); b = z(5, 9); e = a + b; f = `${a} + ${b}`; }
        else if (st === 2) {
          if (r() < 0.6) { a = z(3, 9); b = z(6, 9); e = a * b; f = `${a} × ${b}`; }
          else { a = z(13, 28); b = z(14, 29); e = a + b; f = `${a} + ${b}`; }
        } else if (r() < 0.4) { a = z(12, 17); b = z(3, 7); e = a * b; f = `${a} × ${b}`; }
        else if (r() < 0.5) { a = z(41, 94); b = z(15, 38); e = a - b; f = `${a} − ${b}`; }
        else { a = z(6, 9); b = z(6, 9); e = a * b; f = `${a} × ${b}`; }
        const daneben = st === 1 ? [1, -1, 2] : st === 2 ? [2, -2, 10, -10, 4] : [10, -10, 2, -2, 6, -4];
        let x = e + daneben[Math.floor(r() * daneben.length)];
        if (x <= 0) x = e + 2;
        Z.frage = f; Z.recht = r() < 0.5 ? -1 : 1;
        Z.links = Z.recht < 0 ? e : x; Z.rechts = Z.recht > 0 ? e : x;
        Z.dauer = [0, 3.6, 3.7, 4.0][st];
        Z.wahl = 0; Z.schwer = [0, 0.75, 1.15, 1.7][st];
      },
      schritt(Z, dt, E) {
        if (!(E.liN || E.reN)) return;
        Z.wahl = E.liN ? -1 : 1; Z.ev = "wahl";
        if (Z.wahl === Z.recht) gut(Z, 7.4 * (1 - Z.t / Z.dauer) + 0.3); else weg(Z, "falsch gerechnet");
      },
      ende: (Z) => weg(Z, "keine Antwort"),
      pilot(Z, p, A) {
        if (p.wann == null) { p.wann = p.v ? (p.lese * 0.5 + Z.schwer * p.denk * (0.75 + p.rnd() * 0.7)) * Z.f : 0.4; p.falsch = p.v && p.rnd() < p.irr; }
        const jetzt = Z.t >= p.wann;
        const ri = p.falsch ? -Z.recht : Z.recht;
        A.li = jetzt && ri < 0; A.re = jetzt && ri > 0;
      },
    };

    // --- Seiltänzer: im Gleichgewicht bleiben -------------------------------------------------
    KANAL.seil = {
      titel: "Seiltänzer", wort: "BALANCE!", geste: "seiten", hoch10: 0.42, weich: ["t", "w", "vw"], leicht: 0,
      hinweis: "Er kippt? Auf der anderen Seite drücken",
      GRENZE: 0.66,
      neu(Z, st, r) {
        Z.k = [0, 4, 4.1, 4.3][st]; Z.kraft = [0, 4.6, 5.2, 5.7][st];
        Z.w = 0; Z.vw = 0; Z.erst = (r() < 0.5 ? -1 : 1) * [0, 0.6, 0.66, 0.72][st];
        Z.boeen = st > 1 ? [{ t: 1.9 + r() * 0.5, a: (r() < 0.5 ? -1 : 1) * [0, 0, 0.48, 0.55][st] }] : [];
        if (st > 2) Z.boeen.push({ t: 2.9 + r() * 0.3, a: (r() < 0.5 ? -1 : 1) * 0.6 });
        Z.dauer = [0, 3.3, 3.5, 3.8][st]; Z.summe = 0; Z.weg = 0;
      },
      schritt(Z, dt, E) {
        // Ein erster Schubs nach einer halben Sekunde; dann kippt er von selbst weiter.
        if (Z.t > 0.55 && Z.t - dt <= 0.55) Z.vw += Z.erst;
        for (const b of Z.boeen) if (Z.t > b.t && Z.t - dt <= b.t) { Z.vw += b.a; Z.ev = "boe"; }
        const u = (E.re ? 1 : 0) - (E.li ? 1 : 0);
        Z.vw += (Z.k * Math.sin(Z.w) + u * Z.kraft) * dt;
        Z.vw *= 1 - 1.1 * dt;
        Z.w += Z.vw * dt;
        Z.summe += Math.abs(Z.w) * dt;
        Z.weg += dt * 8;
        if (Math.abs(Z.w) > KANAL.seil.GRENZE) weg(Z, "vom Seil gefallen");
      },
      ende: (Z) => gut(Z, 6.4 - (Z.summe / Z.dauer) * 24),
      pilot(Z, p, A) {
        A.li = false; A.re = false;
        // Was er sieht, ist um p.v alt.
        p.buch = p.buch || [];
        p.buch.push(Z.w, Z.vw);
        const alt = Math.round(p.v / DT) * 2;
        const i = p.buch.length - 2 - alt;
        if (i < 0 || Z.t < Math.min(0.5, p.lese) * Z.f) return;
        // … und er rechnet ein wenig voraus.
        const w = p.buch[i] + p.buch[i + 1] * (0.16 + p.v * Z.f * 0.85) + p.e0(p.f * 0.012);
        const tot = 0.035 + p.f * 0.012;
        if (w > tot) A.li = true; else if (w < -tot) A.re = true;
      },
    };

    // --- Holzfäller: hin und her sägen -----------------------------------------------------------
    KANAL.holz = {
      titel: "Holzfäller", wort: "SÄGEN!", geste: "saege", hoch10: 0.5, weich: ["t", "tief", "zug"], leicht: 2,
      hinweis: "Hin und her ziehen, so schnell es geht",
      neu(Z, st, r) {
        Z.soll = [0, 290, 390, 480][st]; Z.tief = 0; Z.zug = 0; Z.ri = 0; Z.hub = 0; Z.dauer = [0, 3.7, 3.6, 3.5][st];
        Z.ringe = r(); Z.huebe = 0;
      },
      schritt(Z, dt, E) {
        const d = E.dx;
        if (d) {
          const ri = Math.sign(d);
          if (ri !== Z.ri) { if (Z.hub > 6) { Z.huebe += 1; Z.ev = "zug"; } Z.ri = ri; Z.hub = 0; }
          // Ein Zug bringt höchstens 34 Einheiten: Das Sägeblatt ist nicht länger.
          const n = Math.min(Math.abs(d), Math.max(0, 34 - Z.hub));
          Z.hub += Math.abs(d);
          Z.tief += n;
          Z.zug = klemm(Z.zug + d, -17, 17);
        }
        if (Z.tief >= Z.soll) gut(Z, 9.5 * (1 - Z.t / Z.dauer) + 0.4);
      },
      ende: (Z) => weg(Z, Z.tief > 0 ? "nicht durch den Stamm gekommen" : "nicht gesägt"),
      pilot(Z, p, A) {
        if (Z.t < p.lese * Z.f * 0.8) return;
        // Züge von 26 Einheiten; p.kraft Einheiten je Sekunde.
        const v = p.kraft * DT;
        p.ri = p.ri || 1;
        p.hub = (p.hub || 0) + v;
        A.an = true;
        A.zx += p.ri * v;
        if (p.hub > 26) { p.ri = -p.ri; p.hub = 0; }
      },
    };

    // --- Fallschirm: so tief wie möglich, aber über Rot --------------------------------------------
    KANAL.schirm = {
      titel: "Fallschirm", wort: "ZIEH!", geste: "runter", hoch10: 1, weich: ["t"], leicht: 0,
      hinweis: "Im grünen Bereich nach unten ziehen",
      neu(Z, st, r) {
        Z.t0 = [0, 1.55, 1.35, 1.2][st] + r() * 0.75;   // ab hier grün …
        Z.fenster = Math.max([0, 0.62, 0.46, 0.33][st], 0.2 * Z.f);   // … so lange, nie unter 0,2 s
        Z.dauer = Z.t0 + Z.fenster + 0.01; Z.hoch = 4000 - Math.floor(r() * 5) * 200; Z.offen = false; Z.zeit = 0;
        Z.wolken = Array.from({ length: 5 }, () => [r() * 100, r(), 0.6 + r() * 0.8]);
      },
      schritt(Z, dt, E) {
        const w = wischen(Z, dt, E);
        if (w !== "ru") return;
        const k = (Z.t - Z.t0) / Z.fenster;
        Z.offen = true; Z.zeit = Z.t;
        if (k < 0) weg(Z, "viel zu früh gezogen"); else gut(Z, 5.6 * k + 0.2);
      },
      ende: (Z) => weg(Z, "zu spät gezogen"),
      pilot(Z, p, A) {
        if (p.wann == null) p.wann = Z.t0 + Z.fenster * (p.v ? 0.45 : 0.7) + p.n(p.s) * Z.f - 0.05 * Z.f;
        A.an = Z.t >= p.wann && Z.t < p.wann + 0.25 * Z.f;
        if (A.an) A.zy += 160 * DT;
      },
    };

    // --- Kochsendung: die Rösti wenden, wenn sie goldbraun ist ------------------------------------------
    KANAL.roesti = {
      titel: "Kochsendung", wort: "WENDEN!", geste: "hoch", hoch10: 1, weich: ["t", "braun"], leicht: 2,
      hinweis: "Goldbraun? Nach oben wischen",
      neu(Z, st, r) {
        // Bräune: 0 roh, 1 goldbraun, ab 1 + tol verbrannt.
        Z.tempo = 1 / ([0, 2.05, 1.8, 1.6][st] + r() * 0.5);
        Z.tol = Math.max([0, 0.17, 0.13, 0.1][st], 0.08 * Z.f * Z.tempo);   // nie unter 0,08 s
        Z.braun = 0; Z.flamme = 1; Z.auf = st > 1 ? [0.5 + r() * 0.5, 1.7 + r() * 0.35] : null;
        Z.dauer = 9; Z.uhr = false; Z.flug = -1;
      },
      schritt(Z, dt, E) {
        // Ab Stufe 2 flackert das Gas kurz auf: Dann bräunt es schneller.
        Z.flamme = Z.auf && Z.t > Z.auf[0] && Z.t < Z.auf[0] + 0.4 ? Z.auf[1] : 1;
        Z.braun += Z.tempo * Z.flamme * dt;
        const w = wischen(Z, dt, E);
        const d = Z.braun - 1;
        if (w === "ho") {
          Z.flug = 0;
          if (d < -Z.tol) weg(Z, "die Rösti war noch blass"); else gut(Z, genau(d, Z.tol));
          return;
        }
        if (d > Z.tol) weg(Z, "die Rösti ist verbrannt");
      },
      pilot(Z, p, A) {
        if (p.err == null) p.err = p.n(p.s) * Z.f;
        const rest = (1 - Z.braun) / (Z.tempo * Z.flamme) + p.err - 0.055 * Z.f;
        A.an = rest <= 0 && Z.t > p.lese * Z.f * 0.6;
        if (A.an) A.zy -= 160 * DT;
      },
    };

    // --- Wetterkarte: die Wolken in Pfeilrichtung wegwischen -----------------------------------------------
    KANAL.wetter = {
      titel: "Wetterbericht", wort: "WISCH!", geste: "wisch", hoch10: 0.55, weich: ["t"], leicht: 1,
      hinweis: "Die Wolke dorthin wischen, wohin der Pfeil zeigt",
      neu(Z, st, r) {
        const n = [0, 2, 3, 4][st];
        const R = ["li", "re", "ho", "ru"];
        Z.wolken = [];
        let vor = "";
        for (let i = 0; i < n; i += 1) {
          let ri = R[Math.floor(r() * (i === 0 && st === 1 ? 2 : 4))];
          if (ri === vor) ri = R[(R.indexOf(ri) + 1 + Math.floor(r() * 3)) % 4];
          vor = ri;
          Z.wolken.push({ ri, x: 30 + r() * 40, y: 34 + r() * 20, weg: -1 });
        }
        Z.i = 0; Z.seit = 0; Z.dauer = [0, 3.8, 4.0, 4.1][st]; Z.gehoben = true;
      },
      schritt(Z, dt, E) {
        const w = wischen(Z, dt, E);
        if (!E.an) Z.gehoben = true;
        for (const o of Z.wolken) if (o.weg >= 0) o.weg += dt;
        if (!w) return;
        const o = Z.wolken[Z.i];
        if (!o) return;
        // Ohne abzusetzen zurückgewischt: Das zählt nicht als Fehler.
        if (w !== o.ri && !Z.gehoben) return;
        if (w !== o.ri) { weg(Z, "in die falsche Richtung gewischt"); return; }
        Z.gehoben = !E.an;
        o.weg = 0; Z.i += 1; Z.seit = Z.t; Z.ev = "wisch";
        if (Z.i >= Z.wolken.length) gut(Z, 7 * (1 - 1.6 * Z.t / Z.dauer));
      },
      ende: (Z) => weg(Z, "die Stadt liegt noch im Regen"),
      pilot(Z, p, A) {
        const o = Z.wolken[Z.i];
        if (!o) return;
        if (p.i !== Z.i) {
          p.i = Z.i;
          p.wann = Z.t + (p.v ? (Z.i ? p.v + 0.13 : p.lese) + Math.abs(p.n(p.s * 1.6)) : 0.12) * Z.f;
          p.ri = p.v && p.rnd() < p.irr * 0.5 ? { li: "re", re: "li", ho: "ru", ru: "ho" }[o.ri] : o.ri;
        }
        // Zwischen zwei Wischern hebt er den Finger.
        A.an = Z.t >= p.wann;
        if (!A.an) return;
        const d = 170 * DT;
        if (p.ri === "li") A.zx -= d; else if (p.ri === "re") A.zx += d; else if (p.ri === "ho") A.zy -= d; else A.zy += d;
      },
    };

    // --- Heisser Draht: den Ring dem Draht nach führen, ohne zu berühren --------------------------------------
    KANAL.draht = {
      titel: "Heisser Draht", wort: "FOLGE!", geste: "senk", hoch10: 0.7, weich: ["t", "x", "y"], leicht: 0,
      hinweis: "Hinauf und hinunter ziehen: Der Ring folgt dem Draht",
      neu(Z, st, r) {
        Z.rad = [0, 9.4, 8.4, 7.6][st];
        Z.x0 = 14; Z.x1 = 88;
        const n = [0, 3, 4, 5][st];
        const hub = [0, 13, 14, 14][st];
        Z.pkt = [[-4, 47], [Z.x0, 47], [Z.x0 + 10, 47]];
        let s = r() < 0.5 ? -1 : 1;
        for (let i = 1; i <= n; i += 1) {
          const x = lerp(Z.x0 + 10, Z.x1 + 4, i / n);
          Z.pkt.push([x, 47 + s * hub * (0.55 + 0.45 * r())]);
          s = -s;
        }
        Z.pkt.push([110, 47]);
        Z.x = Z.x0; Z.y = 47; Z.will = 47; Z.ab = [0, 0.85, 0.7, 0.6][st]; Z.v = (Z.x1 - Z.x0) / [0, 2.75, 2.6, 2.5][st];
        Z.dauer = Z.ab + (Z.x1 - Z.x0) / Z.v + 0.05; Z.summe = 0; Z.nah = 0;
      },
      drahtY(Z, x) {
        const P = Z.pkt;
        let i = 1;
        while (i < P.length - 1 && P[i][0] < x) i += 1;
        const a = P[i - 1], b = P[i];
        const k = klemm((x - a[0]) / (b[0] - a[0]), 0, 1);
        return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k);
      },
      schritt(Z, dt, E) {
        Z.will = klemm(Z.will + E.dy, 12, 80);
        Z.y += (Z.will - Z.y) * (1 - Math.exp(-dt / (0.03 * Z.f)));
        if (Z.t > Z.ab) Z.x += Z.v * dt;
        const d = Z.y - KANAL.draht.drahtY(Z, Z.x);
        Z.nah = Math.abs(d) / Z.rad;
        Z.summe += Math.abs(d) * dt;
        if (Math.abs(d) > Z.rad - 1) { weg(Z, "den Draht berührt"); return; }
        if (Z.x >= Z.x1) gut(Z, 5.6 - (Z.summe / Z.dauer / Z.rad) * 13);
      },
      ende() {},
      pilot(Z, p, A) {
        // Er schaut voraus; je grösser p.v, desto mehr hinkt er nach.
        const x = Z.x + Z.v * (0.035 - p.v * 0.12) * Z.f;
        const ziel = KANAL.draht.drahtY(Z, x) + p.e0(p.f);
        A.an = true;
        A.zy += klemm(ziel - Z.will, -260 * DT, 260 * DT) * 0.6;
      },
    };

    // --- Blitzfänger: unter die Wolke, bevor es einschlägt --------------------------------------------------------
    KANAL.blitz = {
      titel: "Blitzfänger", wort: "DRUNTER!", geste: "waag", hoch10: 0.7, weich: ["t", "x"], leicht: 1,
      hinweis: "Den Blitzableiter unter die Wolke ziehen",
      neu(Z, st, r) {
        Z.tol = [0, 11, 8.5, 6][st];
        const n = [0, 1, 2, 2][st];
        const vor = [0, 0.95, 0.78, 0.66][st];
        Z.weg = [{ t: 0, x: 50 + (r() < 0.5 ? -1 : 1) * (10 + r() * 12) }];
        Z.schlag = [];
        let t = [0, 1.3, 1.0, 0.85][st];
        let x = Z.weg[0].x;
        for (let i = 0; i < n; i += 1) {
          Z.weg.push({ t, x });
          let neu = x;
          do { neu = 14 + r() * 72; } while (Math.abs(neu - x) < 24 || Math.abs(neu - 50) < Z.tol + 5);
          // Ein Satz in 0,3 s, dann steht sie und lädt sich auf.
          Z.weg.push({ t: t + 0.3, x: neu });
          Z.schlag.push({ t: t + 0.3 + vor, x: neu });
          x = neu;
          t += 0.3 + vor + 0.12;
        }
        Z.weg.push({ t: 99, x });
        Z.x = 50; Z.will = 50; Z.i = 0; Z.summe = 0; Z.fang = -9;
        Z.dauer = Z.schlag[n - 1].t + 0.1;
      },
      wolkeX(Z, t) {
        const P = Z.weg;
        let i = 1;
        while (i < P.length - 1 && P[i].t < t) i += 1;
        const a = P[i - 1], b = P[i];
        const k = klemm((t - a.t) / (b.t - a.t), 0, 1);
        return a.x + (b.x - a.x) * k * k * (3 - 2 * k) + Math.sin(t * 5) * 0.8;
      },
      schritt(Z, dt, E) {
        Z.will = klemm(Z.will + E.dx, 6, 94);
        Z.x += (Z.will - Z.x) * (1 - Math.exp(-dt / (0.035 * Z.f)));
        const s = Z.schlag[Z.i];
        if (!s || Z.t < s.t) return;
        const d = Z.x - s.x;
        s.d = d;
        if (Math.abs(d) > Z.tol) { weg(Z, "der Blitz schlug daneben ein"); return; }
        Z.summe += genau(d, Z.tol); Z.i += 1; Z.fang = Z.t; Z.ev = "blitz";
        if (Z.i >= Z.schlag.length) gut(Z, Z.summe / Z.schlag.length);
      },
      ende() {},
      pilot(Z, p, A) {
        const t = Z.t - p.v * Z.f;
        if (Z.t < p.lese * Z.f * 0.7) return;
        if (p.i !== Z.i) { p.i = Z.i; p.err = p.n(p.f * 1.1); }
        const ziel = KANAL.blitz.wolkeX(Z, Math.max(0, t)) + p.err;
        A.an = true;
        A.zx += klemm((ziel - Z.will) * 0.25, -190 * DT, 190 * DT);
      },
    };

    // --- Western: erst beim Glockenschlag ziehen -----------------------------------------------------------------------
    KANAL.western = {
      titel: "Western", wort: "WARTE …", geste: "warten", hoch10: 0.3, weich: ["t"], leicht: 0,
      hinweis: "Erst tippen, wenn die Glocke schlägt",
      neu(Z, st, r) {
        Z.ts = 1.5 + r() * [0, 1.1, 1.5, 1.9][st];
        Z.frist = [0, 0.66, 0.54, 0.46][st];
        Z.dauer = Z.ts + Z.frist; Z.schuss = -1; Z.uhr = false;
        // Ein Steppenläufer, eine Krähe: Das ist noch nicht die Glocke.
        Z.stoer = st > 1 ? 0.7 + r() * (Z.ts - 1.1) : -9;
        Z.stoerArt = r() < 0.5 ? 0 : 1;
      },
      schritt(Z, dt, E) {
        if (Z.t >= Z.ts && Z.t - dt < Z.ts) Z.ev = "glocke";
        if (Z.stoer > 0 && Z.t >= Z.stoer && Z.t - dt < Z.stoer) Z.ev = "stoer";
        if (!E.neu) return;
        Z.schuss = Z.t;
        if (Z.t < Z.ts) weg(Z, "zu früh gezogen");
        else gut(Z, 5.6 - ((Z.t - Z.ts) / Z.f - 0.2) * 19);
      },
      ende: (Z) => weg(Z, "der andere war schneller"),
      pilot(Z, p, A) {
        if (p.wann == null) { p.wann = Z.ts + (p.v ? p.v + p.n(p.s) : 0.05) * Z.f; if (p.v && Z.stoer > 0 && p.rnd() < p.irr) p.wann = Z.stoer + p.v * Z.f; }
        A.an = Z.t >= p.wann;
      },
    };

    // --- Tagesschau: die Fliege erwischen, wenn sie sitzt ----------------------------------------------------------------------
    KANAL.fliege = {
      titel: "Tagesschau", wort: "KLATSCH!", geste: "tipp", hoch10: 0.45, weich: ["t"], leicht: 1,
      hinweis: "Erst tippen, wenn die Fliege sitzt",
      neu(Z, st, r) {
        const PL = [[50, 30], [31, 61], [70, 62], [61, 45], [44, 19]];
        // Halte: a von, b bis, Platz x, y. Dazwischen fliegt sie.
        Z.sitz = [];
        let t = [0, 1.1, 1.0, 0.9][st] + r() * 0.5;
        const lang = [0, 0.92, 0.7, 0.52][st];
        let letzt = -1;
        for (let i = 0; i < 2; i += 1) {
          let k = Math.floor(r() * PL.length);
          if (k === letzt) k = (k + 1) % PL.length;
          letzt = k;
          Z.sitz.push({ a: t, b: t + lang, x: PL[k][0], y: PL[k][1] });
          t += lang + 0.75 + r() * 0.25;
        }
        if (st > 1) Z.sitz.length = 1;
        Z.phase1 = r() * 9; Z.phase2 = r() * 9; Z.klatsch = -1;
        Z.dauer = Z.sitz[Z.sitz.length - 1].b + 0.1; Z.uhr = false; Z.hx = 0; Z.hy = 0;
      },
      // Wo die Fliege ist: Zwischen den Halten Schlaufen, die am Platz enden.
      ort(Z, t, o = {}) {
        const wx = 50 + 34 * Math.sin(t * 3.7 + Z.phase1) * Math.cos(t * 1.3 + Z.phase2);
        const wy = 34 + 22 * Math.sin(t * 4.9 + Z.phase2);
        let x = wx, y = wy, sitzt = false;
        for (const s of Z.sitz) {
          if (t >= s.a && t <= s.b) { x = s.x; y = s.y; sitzt = true; break; }
          const vor = klemm(1 - (s.a - t) / 0.42, 0, 1), nach = klemm(1 - (t - s.b) / 0.42, 0, 1);
          const k = t < s.a ? vor : nach;
          if (k > 0) { const m = k * k * (3 - 2 * k); x = lerp(wx, s.x, m); y = lerp(wy, s.y, m); }
        }
        o.x = x; o.y = y; o.sitzt = sitzt;
        return o;
      },
      schritt(Z, dt, E) {
        if (!E.neu) return;
        const o = KANAL.fliege.ort(Z, Z.t);
        Z.klatsch = Z.t; Z.hx = o.x; Z.hy = o.y; Z.ev = "klatsch";
        const s = Z.sitz.find((q) => Z.t >= q.a - 0.03 && Z.t <= q.b + 0.02);
        if (s) gut(Z, 6.4 - ((Z.t - s.a) / Z.f - 0.2) * 12); else weg(Z, "die Fliege war noch in der Luft");
      },
      ende: (Z) => weg(Z, "die Fliege ist entwischt"),
      pilot(Z, p, A) {
        if (p.wann == null) {
          const s = Z.sitz.find((q) => q.a >= p.lese * Z.f * 0.7) || Z.sitz[Z.sitz.length - 1];
          p.wann = s.a + (p.v ? p.v + 0.05 + p.n(p.s) : 0.05) * Z.f;
        }
        A.an = Z.t >= p.wann;
      },
    };

    // --- Der rote Knopf: nichts tun -------------------------------------------------------------------------------------------------
    KANAL.knopf = {
      titel: "Roter Knopf", wort: "FINGER WEG!", geste: "nichts", hoch10: 0.4, weich: ["t"], leicht: 0,
      hinweis: "Nicht drücken. Wirklich nicht.",
      neu(Z, st, r) { Z.dauer = [0, 2.5, 2.7, 2.9][st]; Z.versuch = Math.floor(r() * 3); },
      schritt(Z, dt, E) { if (E.neu || E.liN || E.reN) weg(Z, "doch auf den Knopf gedrückt"); },
      ende: (Z) => gut(Z, 0),
      pilot(Z, p, A) { A.an = false; A.li = false; A.re = false; },
    };

    // Die Spielfilme: dieselbe Hand, mehr Hürden am Stück.
    const FILME = [
      { id: "kamin", titel: "Der Kaminfeger", n: 6, genre: "Ein Abenteuer über den Dächern" },
      { id: "dach", titel: "Die Verfolgung", n: 5, genre: "Ein Krimi in fünf Sprüngen" },
      { id: "slalom", titel: "Die Lawine", n: 7, genre: "Ein Drama am Berg" },
    ];

    const IDS = Object.keys(KANAL);
    IDS.forEach((id) => { KANAL[id].id = id; });

    // -------------------------------------------------------------------------
    // Das Programm: welcher Kanal wann
    // -------------------------------------------------------------------------
    // Zuerst sechs leichte, vertraute (leicht 1 oder 2, die erste mit 2), dann
    // alle übrigen, dann neu gemischt. Nie zweimal dieselbe Geste hintereinander.
    function programm(saat) {
      return { saat: saat >>> 0, r: wuerfel(saatFuer(saat, 1)), kanaele: [], punkte: [] };
    }
    const mische = (l, r) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function reihe(l, r, vor) {
      let best = null, bestN = 99;
      for (let v = 0; v < 60 && bestN > 0; v += 1) {
        const a = mische(l, r);
        let n = 0;
        a.forEach((id, i) => {
          const g = i ? a[i - 1] : vor[vor.length - 1];
          if (g && KANAL[g].geste === KANAL[id].geste) n += 1;
          if (i < 6 && vor.slice(-8 + i).includes(id)) n += 2;
        });
        if (n < bestN) { best = a; bestN = n; }
      }
      return best;
    }
    function kanaeleBis(P, n) {
      const L = P.kanaele;
      while (L.length <= n) {
        if (!L.length) {
          const eins = mische(IDS.filter((id) => KANAL[id].leicht === 2), P.r);
          const rest = mische([...eins.slice(2), ...IDS.filter((id) => KANAL[id].leicht === 1)], P.r).slice(0, K.BLOCK - 2);
          // Der allererste ist einer der leichtesten.
          const block = [eins[0], ...reihe([eins[1], ...rest], P.r, [eins[0]])];
          L.push(...block, ...reihe(IDS.filter((id) => !block.includes(id)), P.r, block));
        } else L.push(...reihe(IDS, P.r, L));
      }
      return L;
    }
    const tempoVon = (b) => 1 + K.T_PLUS * b + K.T_MEHR * Math.max(0, b - K.T_KNICK);
    const stufeVon = (k) => (k < K.STUFE2 ? 1 : k < K.STUFE3 ? 2 : 3);
    // Der Punkt nr des Programms: Kanal, Sendepause oder Spielfilm.
    function punkt(P, nr) {
      const L = P.punkte;
      while (L.length <= nr) {
        const v = L[L.length - 1];
        const k = v ? v.k + (v.art === "kanal" ? 1 : 0) : 0;   // so viele Kanäle liegen davor
        const block = Math.floor(k / K.BLOCK);
        const T = tempoVon(block), stufe = stufeVon(k);
        const anfang = k > 0 && k % K.BLOCK === 0;
        if (anfang && v.art === "kanal") L.push({ art: "pause", k, block, T, stufe });
        else if (anfang && v.art === "pause" && k % K.FILM === 0) {
          const F = FILME[(k / K.FILM - 1) % FILME.length];
          L.push({ art: "film", k, block, T, stufe: 3, id: F.id, film: F });
        } else L.push({ art: "kanal", k, block, T, stufe, id: kanaeleBis(P, k)[k] });
      }
      return L[nr];
    }

    // Die Aufgabe eines Programmpunkts.
    function aufgabe(P, nr) {
      const p = punkt(P, nr);
      if (p.art === "pause") return null;
      const k = KANAL[p.id];
      const Z = { id: p.id, st: p.stufe, film: p.art === "film" ? p.film : null, t: 0, f: 1, dauer: 3, uhr: true, aus: 0, bonus: 0, grund: "", ev: "" };
      Z.f = p.art === "film" ? p.T ** 0.62 : p.T ** k.hoch10;
      k.neu(Z, p.stufe, wuerfel(saatFuer(P.saat, 100 + nr)), p.art === "film" ? p.film.n : 0);
      return Z;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    // phase: vor (Umschalten, das Wort steht schon da), kanal, nach, pause
    // (Testbild) und vorspann (vor dem Spielfilm). pt: Zeit in der Phase (s).
    function neuerLauf(saat) {
      const S = {
        saat: saat >>> 0, P: programm(saat), tick: 0, ms: 0, nr: 0, pkt: null, phase: "vor", pt: 0, pd: 0, Z: null, T: 1,
        sicher: K.SICHER, punkte: 0, kanaele: 0, bonus: 0, filme: 0, filmPunkte: 0, gesehen: 0, plus: 0,
        aus: false, grund: "", zuletzt: "", ereignis: [], sperre: false,
        E: { an: false, li: false, re: false, neu: false, liN: false, reN: false, dx: 0, dy: 0, probe: false, zx: null, zy: null, anV: false, liV: false, reV: false },
      };
      beginne(S, 0, true);
      return S;
    }
    const vorZeit = (T) => Math.max(K.VOR_MIN, K.VOR / T ** 0.6);
    function beginne(S, nr, erster = false) {
      S.nr = nr;
      S.pkt = punkt(S.P, nr);
      S.T = S.pkt.T;
      S.pt = 0;
      S.Z = aufgabe(S.P, nr);
      if (S.pkt.art === "pause") { S.phase = "pause"; S.pd = K.PAUSE; S.ereignis.push({ art: "pause" }); return; }
      if (S.pkt.art === "film") { S.phase = "vorspann"; S.pd = K.VORSPANN; S.ereignis.push({ art: "vorspann" }); } else {
        S.phase = "vor"; S.pd = erster ? 1.05 : vorZeit(S.T); S.ereignis.push({ art: "schalten" });
      }
      // Wer noch vom letzten Kanal her drückt, muss erst loslassen.
      S.sperre = true;
    }

    // ein: { an, li, re, zx, zy, probe } – gedrückt, Seiten, gezogen (Summe).
    function schritt(S, ein) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const E = S.E;
      E.dx = E.zx === null ? 0 : ein.zx - E.zx;
      E.dy = E.zy === null ? 0 : ein.zy - E.zy;
      E.zx = ein.zx; E.zy = ein.zy;
      E.probe = Boolean(ein.probe);
      if (S.sperre && !ein.an) S.sperre = false;
      E.an = Boolean(ein.an) && !S.sperre;
      E.li = Boolean(ein.li); E.re = Boolean(ein.re);
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      S.pt += DT;
      if (S.phase !== "kanal") {
        E.anV = E.an; E.liV = E.li; E.reV = E.re;
        if (S.pt < S.pd) return;
        if (S.phase === "nach" && S.sicher <= 0) { S.aus = true; S.ereignis.push({ art: "aus" }); return; }
        if (S.phase === "nach" || S.phase === "pause") { beginne(S, S.nr + 1); return; }
        S.phase = "kanal"; S.pt = 0; S.gesehen += 1;
        // Beim Halten zählt, wer schon im Umschalten gedrückt hat; ein Tipp
        // muss im Kanal selbst kommen.
        if (KANAL[S.Z.id].geste === "halten") E.anV = false;
        S.ereignis.push({ art: "kanal", id: S.Z.id });
        return;
      }
      E.neu = E.an && !E.anV; E.liN = E.li && !E.liV; E.reN = E.re && !E.reV;
      E.anV = E.an; E.liV = E.li; E.reV = E.re;
      const Z = S.Z, k = KANAL[Z.id];
      const dt = DT * Z.f;
      Z.t += dt;
      Z.ev = "";
      const vorher = Z.stueck || 0;
      k.schritt(Z, dt, E);
      if (!Z.aus && Z.t >= Z.dauer) k.ende?.(Z);
      if (Z.ev) S.ereignis.push({ art: "ev", id: Z.id, was: Z.ev });
      if (Z.film && (Z.stueck || 0) > vorher) {
        S.punkte += K.FILM_STUECK; S.filmPunkte += K.FILM_STUECK;
        S.ereignis.push({ art: "stueck", plus: K.FILM_STUECK });
      }
      if (Z.aus) fertig(S, Z);
    }

    function fertig(S, Z) {
      const k = KANAL[Z.id];
      S.phase = "nach"; S.pt = 0;
      S.zuletzt = Z.film ? Z.film.titel : k.titel;
      if (Z.aus > 0) {
        S.pd = K.NACH / S.T ** 0.4;
        if (Z.film) {
          S.plus = K.FILM_GANZ; S.filme += 1; S.filmPunkte += K.FILM_GANZ; S.pd = 1.15;
          Z.neueSicherung = S.sicher < K.SICHER;
          if (Z.neueSicherung) S.sicher += 1;
        } else { S.plus = K.PUNKTE + Z.bonus; S.kanaele += 1; S.bonus += Z.bonus; }
        S.punkte += S.plus;
        S.ereignis.push({ art: "gut", id: Z.id, plus: S.plus, bonus: Z.bonus, film: Boolean(Z.film), sicherung: Boolean(Z.neueSicherung) });
      } else {
        S.pd = K.NACH_AUS / S.T ** 0.3;
        S.plus = 0; S.sicher -= 1; S.grund = Z.grund;
        S.ereignis.push({ art: "weg", id: Z.id, grund: Z.grund, sicher: S.sicher, film: Boolean(Z.film) });
      }
    }

    return { K, KANAL, FILME, IDS, DT, wuerfel, saatFuer, programm, punkt, aufgabe, tempoVon, stufeVon, vorZeit, neuerLauf, schritt, wink };
  }

  // Der eingebaute Spieler: für die Vorführung und die Prüfungen. Ohne Angaben
  // spielt er fehlerlos; mit v (s: so viel später sieht er alles), s (s: so
  // sehr streut er in der Zeit), f (Einheiten: so sehr im Ort), lese (s: so
  // lange liest er einen neuen Kanal, beim zweiten Mal kürzer), irr (Anteil
  // Verwechslungen), kraft (Sägen, Einheiten je Sekunde) und denk (Kopfrechnen)
  // wird er zum nachgebildeten Menschen.
  function pilotBauen(kern) {
    function pilotNeu(art = {}) {
      const rnd = kern.wuerfel((art.saat || 12345) >>> 0);
      return { art, rnd, kennt: new Map(), nr: -1, p: null, A: { an: false, li: false, re: false, zx: 0, zy: 0 } };
    }
    function neuerKanal(P, S) {
      const a = P.art, rnd = P.rnd;
      const mal = P.kennt.get(S.Z.id) || (a.erfahren ? 2 : 0);
      P.kennt.set(S.Z.id, mal + 1);
      const gauss = () => { let u = 0; for (let i = 0; i < 6; i += 1) u += rnd(); return (u - 3) / 0.7071; };
      let e = 0, ez = 0, n = 0;
      // Neues verlangt mehr Zeit und gelingt weniger genau.
      const neu = mal === 0 ? 1.35 : mal === 1 ? 1.12 : 1;
      const lese = a.lese ? Math.max(0.12, a.lese * (mal === 0 ? 1 : mal === 1 ? 0.7 : 0.5) - kern.vorZeit(S.T) * 0.75) : 0;
      return {
        v: a.v || 0, s: (a.s || 0) * neu, f: (a.f || 0) * neu, lese, irr: a.irr || 0, kraft: a.kraft || 260, denk: a.denk || 1, rnd,
        n: (s) => (s ? gauss() * s : 0),
        // Ein Fehler, der langsam wandert.
        e0: (s) => { if (!s) return 0; n += 1; if (n % 14 === 1) ez = gauss(); e += (ez - e) * 0.1; return e * s; },
      };
    }
    // Was er in diesem Schritt drückt und zieht.
    function ein(P, S) {
      const A = P.A;
      if (S.phase !== "kanal") { A.an = false; A.li = false; A.re = false; return A; }
      if (P.nr !== S.nr) { P.nr = S.nr; P.p = neuerKanal(P, S); }
      kern.KANAL[S.Z.id].pilot(S.Z, P.p, A);
      return A;
    }
    return { pilotNeu, ein };
  }
  // --- Kern: Ende ---

  // ---------------------------------------------------------------------------
  // Malen: kleine Helfer
  // ---------------------------------------------------------------------------
  // Der Fernseher malt in Bildeinheiten (100 × 90); bau.u ist die Zahl der
  // Bildpunkte je Einheit.
  const kern = kernBauen();
  const pilot = pilotBauen(kern);
  const { K, KANAL } = kern;
  const B = K.B, H = K.H;
  const TAU = Math.PI * 2;
  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const weich = (k) => { const x = klemm(k, 0, 1); return x * x * (3 - 2 * x); };
  const aus3 = (k) => 1 - (1 - klemm(k, 0, 1)) ** 3;
  const federn = (k) => { const x = klemm(k, 0, 1); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
  const ruhig = () => Boolean(window.LernappKids?.prefersReducedMotion?.());

  const FETT = '"Arial Black", "Avenir Next", "Helvetica Neue", system-ui, sans-serif';
  const NORMAL = '"Avenir Next", "Helvetica Neue", system-ui, -apple-system, "Segoe UI", sans-serif';
  const SERIF = 'Georgia, "Times New Roman", serif';
  const TIPP = '"Courier New", Courier, monospace';

  const bau = { u: 4, b: 400, h: 360 };
  const flaeche = (w, h) => {
    const k = document.createElement("canvas");
    k.width = Math.max(1, Math.ceil(w)); k.height = Math.max(1, Math.ceil(h));
    return k;
  };

  // Formen. Farbe zuletzt; ohne Farbe bleibt der Pfad stehen.
  function re(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
  function kr(c, x, y, r, f) { c.beginPath(); c.arc(x, y, r, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } }
  function ell(c, x, y, rx, ry, f, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } }
  function rundPfad(c, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    c.moveTo(x + q, y);
    c.arcTo(x + w, y, x + w, y + h, q); c.arcTo(x + w, y + h, x, y + h, q);
    c.arcTo(x, y + h, x, y, q); c.arcTo(x, y, x + w, y, q); c.closePath();
  }
  function rd(c, x, y, w, h, r, f) { c.beginPath(); rundPfad(c, x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } }
  // Vieleck aus einer flachen Liste x, y, x, y …
  function vl(c, p, f) {
    c.beginPath(); c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath(); if (f) { c.fillStyle = f; c.fill(); }
  }
  function st(c, f, b, kappe = "round") { c.strokeStyle = f; c.lineWidth = b; c.lineCap = kappe; c.lineJoin = "round"; c.stroke(); }
  // Ein Strich von a nach b; mit Knick (Ellbogen, Knie), wenn mx, my angegeben sind.
  function str(c, x0, y0, x1, y1, f, b, mx, my) {
    c.beginPath(); c.moveTo(x0, y0);
    if (mx !== undefined) c.lineTo(mx, my);
    c.lineTo(x1, y1); st(c, f, b);
  }
  function grad(c, x0, y0, x1, y1, ...s) { const g = c.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]); return g; }
  function rgrad(c, x, y, r0, r1, ...s) { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]); return g; }
  function text(c, t, x, y, gr, f, schrift = FETT, wo = "center", dick = 900) {
    c.font = `${dick} ${gr}px ${schrift}`; c.textAlign = wo; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(t, x, y);
  }

  // Der Vorrat: einmal gemalte Teile, je Kanal unter «id:name». Was nicht mehr
  // läuft, wird beim Umschalten weggeräumt.
  const lager = new Map();
  function vorrat(name, w, h, mal, mass = 1) {
    let k = lager.get(name);
    if (!k || k.u !== bau.u) {
      k = flaeche(w * bau.u * mass, h * bau.u * mass);
      const c = k.getContext("2d");
      c.scale(bau.u * mass, bau.u * mass);
      mal(c, w, h);
      k.u = bau.u; k.w = w; k.h = h;
      lager.set(name, k);
    }
    return k;
  }
  function aufraeumen(a, b) {
    for (const [name, k] of lager) {
      const id = name.slice(0, name.indexOf(":"));
      if (id !== a && id !== b && id !== "alle") { k.width = 1; k.height = 1; lager.delete(name); }
    }
  }
  const leg = (c, k, x, y) => c.drawImage(k, x, y, k.w, k.h);
  function dreh(c, k, x, y, rot = 0, sx = 1, sy = sx) {
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    c.drawImage(k, -k.w / 2, -k.h / 2, k.w, k.h); c.restore();
  }
  // Ein weicher Lichtfleck, einmal je Farbe gemalt.
  const licht = (farbe) => vorrat(`alle:licht${farbe}`, 20, 20, (c) => {
    c.fillStyle = rgrad(c, 10, 10, 0, 10, 0, `rgba(${farbe},1)`, 0.25, `rgba(${farbe},.55)`, 0.6, `rgba(${farbe},.14)`, 1, `rgba(${farbe},0)`);
    c.fillRect(0, 0, 20, 20);
  }, 0.5);
  function schein(c, farbe, x, y, r, a = 1) { c.globalAlpha = a; c.drawImage(licht(farbe), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
  // Farbe zwischen zwei Tönen [r, g, b].
  const misch = (a, b, k) => `rgb(${Math.round(lerp(a[0], b[0], k))},${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))})`;
  // Ein fester Würfel für alles Gemalte: Dieselbe Szene sieht immer gleich aus.
  const malWuerfel = (n) => kern.wuerfel(0x5a99 + n * 977);

  // Laufende Beine und Arme: Winkel je Takt, für alle Figuren gleich.
  function glied(c, x, y, l1, w1, l2, w2, f, b) {
    const mx = x + Math.sin(w1) * l1, my = y + Math.cos(w1) * l1;
    str(c, x, y, mx + Math.sin(w2) * l2, my + Math.cos(w2) * l2, f, b, mx, my);
  }

  // ---------------------------------------------------------------------------
  // Die Bilder der Kanäle
  // ---------------------------------------------------------------------------
  // licht: So färbt der Kanal die Stube. hg(c, Z, r): der ruhende Grund, einmal
  // beim Umschalten gemalt. mal(c, Z, V): alles Bewegte, in jedem Bild. V.z ist
  // die Zeit seit dem Umschalten (s), V.nach die Zeit seit dem Ergebnis (−1:
  // läuft noch), V.gut und V.weg sagen, wie es ausging.
  const BILD = {};

  // --- Kaminfeger: Bilderbuch bei Nacht ----------------------------------------
  BILD.kamin = {
    licht: [96, 128, 235], lichtFilm: [255, 135, 120],
    hg(c, Z) {
      const film = Boolean(Z.film);
      c.fillStyle = film ? grad(c, 0, 0, 0, H, 0, "#2b1230", 0.5, "#8c2f4b", 1, "#f08a4b") : grad(c, 0, 0, 0, H, 0, "#0b1440", 0.55, "#27408f", 1, "#5a7fd0");
      c.fillRect(0, 0, B, H);
      const r = malWuerfel(1);
      for (let i = 0; i < 34; i += 1) kr(c, 24 + r() * 52, r() * 60, 0.18 + r() * 0.3, `rgba(255,250,225,${0.35 + r() * 0.6})`);
      c.fillStyle = rgrad(c, 52, 32, 12, 34, 0, film ? "rgba(255,214,140,.65)" : "rgba(214,228,255,.5)", 1, "rgba(200,220,255,0)"); c.fillRect(16, 0, 72, 70);
      kr(c, 52, 32, 15, film ? "#ffe2a6" : "#f6f1d8");
      [[46, 27, 3.2], [57, 36, 2.4], [55, 25, 1.5], [47, 39, 1.8], [61, 29, 1.2]].forEach((m) => kr(c, m[0], m[1], m[2], film ? "#f7cd84" : "#e2dcbf"));
      // Dächer in der Ferne
      const fern = film ? "#5b1f3f" : "#1d2f70", nah = film ? "#36122e" : "#13204f";
      [[20, 74, 12, 9], [31, 70, 9, 7], [41, 75, 12, 9], [53, 71, 10, 7], [63, 76, 14, 10]].forEach((d) => { re(c, d[0], d[1], d[2], 30, fern); vl(c, [d[0] - 1, d[1], d[0] + d[2] / 2, d[1] - d[3], d[0] + d[2] + 1, d[1]], fern); });
      [[22, 82, 16, 9], [44, 84, 13, 8], [59, 81, 18, 10]].forEach((d) => { re(c, d[0], d[1], d[2], 20, nah); vl(c, [d[0] - 1, d[1], d[0] + d[2] / 2, d[1] - d[3], d[0] + d[2] + 1, d[1]], nah); re(c, d[0] + 3, d[1] + 2, 2, 2.6, "#ffd27a"); re(c, d[0] + 8, d[1] + 2, 2, 2.6, "#ffb95a"); });
    },
    // Eine Hauswand von 60 Einheiten Höhe, die sich oben und unten schliesst.
    wand: (seite, film) => vorrat(`kamin:wand${seite}${film}`, 25, 60, (c) => {
      const F = film ? ["#4a1f33", "#5d2a3d", "#3a1629", "#ffb25a"] : [["#2c3f86", "#37509f", "#223170", "#ffcf6b"], ["#48367c", "#574596", "#372763", "#ffcf6b"]][seite];
      re(c, 0, 0, 25, 60, F[0]);
      const r = malWuerfel(seite + 3);
      for (let y = 0; y < 60; y += 3) for (let x = (y / 3) % 2 ? -2 : 0; x < 25; x += 5) if (r() < 0.36) rd(c, x + 0.3, y + 0.3, 4.4, 2.4, 0.4, r() < 0.5 ? F[1] : F[2]);
      const kante = seite ? 0 : 23.6;
      re(c, kante, 0, 1.4, 60, F[1]);
      for (let y = 0; y < 60; y += 6) rd(c, seite ? 0 : 21.8, y + 0.4, 3.2, 2.8, 0.4, F[1]);
      const fenster = (x, y, an) => {
        re(c, x - 0.9, y - 0.9, 9.8, 13.4, F[2]);
        c.fillStyle = an ? grad(c, 0, y, 0, y + 11.5, 0, "#fff1b8", 1, "#ff9d3c") : "#14204a"; c.fillRect(x, y, 8, 11.5);
        re(c, x + 3.6, y, 0.8, 11.5, F[2]); re(c, x, y + 5, 8, 0.8, F[2]);
        re(c, x - 3, y - 0.4, 2, 12.3, film ? "#7d2f3a" : "#3d8a86"); re(c, x + 9, y - 0.4, 2, 12.3, film ? "#7d2f3a" : "#3d8a86");
        for (let i = 0; i < 6; i += 1) { re(c, x - 2.7, y + 0.5 + i * 2, 1.4, 0.5, "rgba(0,0,0,.22)"); re(c, x + 9.3, y + 0.5 + i * 2, 1.4, 0.5, "rgba(0,0,0,.22)"); }
        re(c, x - 1.4, y + 12, 10.8, 1.3, "#dfe3f2");
      };
      fenster(seite ? 9 : 7, 6, true); fenster(seite ? 9 : 7, 36, seite === 1);
      if (!seite) { ell(c, 11, 44.5, 2.2, 1.6, "#0a1233"); }
    }),
    huerde: (art, s) => vorrat(`kamin:h${art}${s}`, 18, 15, (c) => {
      // Gemalt für die linke Wand; rechts gespiegelt.
      c.save(); if (s) { c.translate(18, 0); c.scale(-1, 1); }
      if (art === 0) { // Blumenkistchen
        re(c, 1, 11.4, 3, 1.2, "#20120d"); vl(c, [1, 14, 2.4, 14, 10, 11, 8, 11], "#20120d");
        rd(c, 1, 6.6, 13.5, 5, 0.8, "#a8492c"); re(c, 1, 6.6, 13.5, 1.2, "#cf6a3e");
        [[2.6, 5], [5, 3.6], [7.6, 4.8], [10, 3.4], [12.8, 5]].forEach((b, i) => { kr(c, b[0], b[1] + 1.4, 1.9, "#3f9a56"); kr(c, b[0], b[1], 1.7, i % 2 ? "#ff5d6c" : "#ffd84d"); kr(c, b[0], b[1], 0.6, "#fff4d0"); });
      } else if (art === 1) { // Laterne
        re(c, 0.6, 3, 1.2, 9, "#120d18"); re(c, 0.6, 3.4, 9.4, 1.1, "#120d18"); str(c, 1.6, 9, 7, 4.4, "#120d18", 0.7);
        vl(c, [7, 5.6, 13, 5.6, 12, 11.6, 8, 11.6], "#ffe59a"); vl(c, [6.4, 5.8, 13.6, 5.8, 10, 2.6], "#120d18"); re(c, 7.6, 11.4, 4.8, 1.1, "#120d18"); re(c, 9.6, 5.6, 0.7, 6, "#7a5a2a");
      } else { // Balkon
        re(c, 0, 10.4, 15, 1.9, "#e8ecfa"); re(c, 0, 12.3, 14, 0.8, "#8d9ac6");
        re(c, 0, 4.2, 15, 1, "#0f1530"); for (let x = 1; x < 15; x += 2.1) re(c, x, 4.6, 0.6, 6, "#0f1530");
        kr(c, 13, 3.2, 1.6, "#ff7d9b"); kr(c, 10.8, 3.6, 1.3, "#4bb06a");
      }
      c.restore();
    }),
    vorher(Z) { for (let s = 0; s < 2; s += 1) { BILD.kamin.wand(s, Boolean(Z.film)); for (let a = 0; a < 3; a += 1) BILD.kamin.huerde(a, s); } },
    mal(c, Z, V) {
      const Y0 = 62, film = Boolean(Z.film);
      const zurueck = Z.aus < 0 ? -((V.nach * 62) * V.nach) : 0;
      const weg = Z.weg + (Z.aus > 0 ? V.nach * 46 * 0.6 : 0) + (V.vorlauf ? (V.vorlauf - 1) * 10 : 0);
      for (let s = 0; s < 2; s += 1) {
        const k = BILD.kamin.wand(s, film), o = ((weg + s * 17) % 60 + 60) % 60;
        for (let y = o - 60; y < H; y += 60) leg(c, k, s ? 75 : 0, y);
      }
      for (const h of Z.h) {
        const y = Y0 - (h.y - weg);
        if (y < -12 || y > H + 12) continue;
        if (h.art === 1) schein(c, "255,214,120", h.s ? 66 : 34, y - 0.5, 12, 0.75);
        leg(c, BILD.kamin.huerde(h.art, h.s), h.s ? 58.5 : 23.5, y - 8.6);
      }
      // Der Kaminfeger
      const k = Z.luft >= 0 ? Z.luft : 0, flug = Z.luft >= 0;
      const x = lerp(29.4, 70.6, Z.px), y = Y0 - (flug ? Math.sin(k * Math.PI) * 5 : 0) - zurueck * 1.1;
      const blick = Z.seite ? 1 : -1;               // die Wand, an der er klettert
      c.save(); c.translate(x, y);
      if (Z.aus < 0) c.rotate(V.nach * 7 * -blick);
      else if (flug) c.rotate((Z.seite ? -1 : 1) * Math.sin(k * Math.PI) * 0.45);
      c.scale(blick, 1);
      const a = Math.sin(weg * 0.42) * (flug ? 0 : 1), S0 = "#0d0c16", S1 = "#262338";
      // Schal
      c.beginPath(); c.moveTo(-0.5, -3.6); c.quadraticCurveTo(-5, -2.4 + Math.sin(V.z * 9) * 1.4, -9.5, -1.4 + Math.sin(V.z * 9 + 1) * 2); st(c, "#e8364c", 1.7);
      str(c, -3.6, 6.5, -4.6, -8.5, "#7d5a38", 0.8); ell(c, -4.7, -9.2, 2.9, 1.5, "#1a1512"); // Besen
      glied(c, -0.6, 2.6, 3.4, flug ? -0.9 : 0.75 + a * 0.5, 3.6, flug ? -1.4 : 0.05 + a * 0.35, S0, 2);
      glied(c, 0, 2.6, 3.4, flug ? 0.6 : 0.75 - a * 0.5, 3.6, flug ? 0.1 : 0.05 - a * 0.35, S1, 2);
      rd(c, -2.9, -4.4, 5.6, 8, 2.3, S1); re(c, -2.6, 0.4, 5, 0.9, "#c9a14a");
      glied(c, 0.8, -3, 3, flug ? 2.6 : 2 - a * 0.5, 3, flug ? 2.9 : 2.5 - a * 0.3, S1, 1.7);
      kr(c, 0.6, -6.9, 2.7, "#f3c9a5"); re(c, 1.6, -7.5, 0.9, 1.1, "#1a1020"); kr(c, 3, -6.3, 0.55, "#e8a583");
      rd(c, -2.9, -9.8, 7, 1.2, 0.5, S0); rd(c, -1.8, -13.6, 4.8, 4.3, 0.5, S0); re(c, -1.8, -10.7, 4.8, 0.9, "#e8364c");
      c.restore();
    },
  };

  // --- Turmbau: Pixelgrafik -----------------------------------------------------
  // Gemalt auf 100 × 90 grosse Punkte und hart vergrössert.
  const pixelBild = flaeche(100, 90), pixelGrund = flaeche(100, 90);
  BILD.turm = {
    licht: [110, 200, 235],
    hg(c, Z) {
      const p = pixelGrund.getContext("2d");
      const S0 = ["#1b2a6b", "#2c4a9e", "#3f7ac4", "#62aede", "#9ad7ec", "#d6f1ee"];
      S0.forEach((f, i) => re(p, 0, i * 12, 100, 13, f));
      for (let i = 1; i < 6; i += 1) for (let x = 0; x < 100; x += 2) { re(p, x + (i % 2), i * 12 - 1, 1, 1, S0[i]); re(p, x + ((i + 1) % 2), i * 12, 1, 1, S0[i - 1]); }
      const wolke = (x, y) => { re(p, x, y + 2, 17, 3, "#fff"); re(p, x + 3, y, 7, 3, "#fff"); re(p, x + 9, y + 1, 5, 2, "#fff"); re(p, x + 1, y + 5, 15, 1, "#b7dff0"); };
      wolke(6, 33); wolke(76, 26); wolke(64, 48);
      const r = malWuerfel(7);
      for (let x = 0; x < 100;) { const w = 6 + Math.floor(r() * 7), h = 10 + Math.floor(r() * 20); re(p, x, 82 - h, w, h, "#4a72b0"); for (let y = 84 - h; y < 80; y += 3) for (let q = x + 1; q < x + w - 1; q += 2) if (r() < 0.45) re(p, q, y, 1, 1, "#86b8df"); x += w; }
      for (let x = -2; x < 100;) { const w = 7 + Math.floor(r() * 9), h = 5 + Math.floor(r() * 11); re(p, x, 82 - h, w, h, "#2c4680"); for (let y = 84 - h; y < 80; y += 3) for (let q = x + 1; q < x + w - 1; q += 3) if (r() < 0.6) re(p, q, y, 1, 1, "#ffd95a"); x += w + 1; }
      re(p, 0, 82, 100, 8, "#5fb548"); re(p, 0, 82, 100, 1, "#a5e06a"); for (let x = 0; x < 100; x += 3) re(p, x, 83 + (x % 2), 1, 1, "#3f8a38"); re(p, 0, 86, 100, 4, "#8a5a34");
      // Der Kran
      for (let x = 0; x < 100; x += 4) { re(p, x, 14, 4, 1, "#ffcf33"); re(p, x, 18, 4, 1, "#e0a21c"); for (let q = 0; q < 3; q += 1) re(p, x + (x % 8 ? q : 3 - q), 15 + q, 1, 1, "#e0a21c"); }
      re(p, 0, 19, 100, 1, "#8a5f10");
      c.imageSmoothingEnabled = false; c.drawImage(pixelGrund, 0, 0, B, H); c.imageSmoothingEnabled = true;
      void Z;
    },
    F: [["#ff6b5e", "#c43d3c", "#ffa593"], ["#ffc93c", "#d19216", "#ffe88f"], ["#4fc3a1", "#2b8c74", "#94ead0"], ["#a678e8", "#6f47b4", "#d0b2ff"]],
    block(p, x, y, w, n) {
      const f = BILD.turm.F[n % 4];
      const X = Math.round(x - w / 2), W = Math.round(w), Y = Math.round(y);
      re(p, X, Y, W, 11, "#14183c"); re(p, X + 1, Y + 1, W - 2, 9, f[0]); re(p, X + 1, Y + 1, W - 2, 1, f[2]); re(p, X + 1, Y + 9, W - 2, 1, f[1]); re(p, X + W - 2, Y + 1, 1, 9, f[1]);
      for (let q = X + 3; q < X + W - 4; q += 5) { re(p, q, Y + 3, 3, 4, "#14183c"); re(p, q, Y + 3, 3, 3, "#bff3ff"); re(p, q, Y + 3, 1, 1, "#fff"); }
    },
    eigen: true,                                    // malt seinen Grund selbst
    mal(c, Z, V) {
      const p = pixelBild.getContext("2d");
      p.drawImage(pixelGrund, 0, 0);
      const oben = 82 - Z.stock * 11, T = BILD.turm;
      for (let i = 0; i < Z.stock; i += 1) T.block(p, Z.x0 + ((i * 7 + Z.farbe) % 3 - 1) * (i === Z.stock - 1 ? 0 : 1), 82 - (i + 1) * 11, Z.bw, Z.farbe + i);
      // Bauarbeiter
      const jubel = Z.aus > 0 ? Math.floor(V.nach * 9) % 2 : 0;
      const mann = (x, f) => { re(p, x, 77 - jubel * 2, 3, 4, f); re(p, x, 73 - jubel * 2, 3, 3, "#ffce9e"); re(p, x - 1, 73 - jubel * 2, 5, 1, "#ffcf33"); re(p, x, 72 - jubel * 2, 3, 1, "#ffcf33"); re(p, x, 81 - jubel * 2, 1, 1, "#14183c"); re(p, x + 2, 81 - jubel * 2, 1, 1, "#14183c"); if (Z.aus > 0) { re(p, x - 1, 74 - jubel * 2, 1, 3, f); re(p, x + 3, 74 - jubel * 2, 1, 3, f); } };
      mann(9, "#3c6fe0"); mann(86, "#e04f7a"); mann(92, "#3c6fe0");
      const x = Z.fall < 0 ? KANAL.turm.ort(Z, Z.t) : Z.fx;
      const wagen = Z.fall < 0 ? x : KANAL.turm.ort(Z, Z.t);
      re(p, Math.round(wagen) - 5, 15, 10, 5, "#14183c"); re(p, Math.round(wagen) - 4, 16, 8, 3, "#e85a4f");
      if (Z.fall < 0) { re(p, Math.round(wagen), 20, 1, 6, "#14183c"); re(p, Math.round(x) - 4, 25, 9, 1, "#14183c"); T.block(p, x, 26, Z.bw, Z.farbe + Z.stock); } else {
        re(p, Math.round(wagen), 20, 1, 4, "#14183c");
        let y = 26 + (oben - 11 - 26) * Math.min(1, Z.fall) ** 2;
        let fx = Z.fx;
        if (Z.aus < 0) { y += V.nach * V.nach * 210; fx += Math.sign(Z.fx - Z.x0) * V.nach * 26; }
        T.block(p, fx, y, Z.bw, Z.farbe + Z.stock);
        if (Z.aus > 0) for (let i = 0; i < 10; i += 1) { const w = i * 2.4, d = 5 + V.nach * 60; re(p, Math.round(Z.fx + Math.cos(w) * d * 1.1), Math.round(oben - 6 + Math.sin(w) * d * 0.6), 2, 2, i % 2 ? "#fff" : "#ffcf33"); }
        else if (Z.fall > 0 && Z.fall < 1) for (let i = 0; i < 3; i += 1) re(p, Math.round(Z.fx - Z.bw / 2 + 2 + i * (Z.bw / 2 - 2)), Math.round(y) - 7, 1, 5, "#ffffff");
      }
      c.imageSmoothingEnabled = false; c.drawImage(pixelBild, 0, 0, B, H); c.imageSmoothingEnabled = true;
    },
  };

  // --- Tresor: Film noir ----------------------------------------------------------
  BILD.tresor = {
    licht: [200, 205, 215],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, B, H, 0, "#15161a", 0.5, "#3a3c44", 1, "#0a0a0d"); c.fillRect(0, 0, B, H);
      // Licht durch die Jalousie
      c.save(); c.beginPath(); c.moveTo(8, 0); c.lineTo(88, 0); c.lineTo(100, 76); c.lineTo(26, 90); c.closePath(); c.clip();
      for (let i = 0; i < 15; i += 1) { c.fillStyle = `rgba(232,234,242,${0.3 - Math.abs(i - 6) * 0.022})`; vl(c, [0, i * 7 - 10, 100, i * 7 - 22, 100, i * 7 - 18.4, 0, i * 7 - 6.4]); c.fill(); }
      c.restore();
      // Der Schatten des Panzerknackers
      c.save(); c.globalAlpha = 0.86;
      vl(c, [-2, 90, -2, 60, 6, 53, 15, 51, 22, 55, 28, 66, 30, 90], "#050506"); ell(c, 14, 44, 6.4, 8, "#050506"); ell(c, 14.5, 38.4, 12, 2.3, "#050506", -0.08); rd(c, 7.4, 28, 13.4, 10.5, 3, "#050506"); vl(c, [20, 45, 24, 47.4, 19.6, 49], "#050506");
      c.restore();
      // Die Tür
      const x = 56, y = 49;
      c.fillStyle = rgrad(c, x + 5, y + 7, 28, 43, 0, "rgba(0,0,0,.8)", 1, "rgba(0,0,0,0)"); c.fillRect(8, 2, 92, 88);
      kr(c, x, y, 37, "#24262b"); c.fillStyle = grad(c, x - 30, y - 30, x + 30, y + 30, 0, "#e6e8ee", 0.32, "#8b8f99", 0.55, "#40434b", 0.75, "#9ca0aa", 1, "#2a2c31"); kr(c, x, y, 36); c.fill();
      c.fillStyle = grad(c, x - 26, y - 26, x + 26, y + 26, 0, "#3a3d44", 0.5, "#7f838d", 1, "#1c1d21"); kr(c, x, y, 32); c.fill();
      for (let i = 0; i < 16; i += 1) { const w = (i / 16) * TAU; kr(c, x + Math.cos(w) * 34, y + Math.sin(w) * 34, 1.1, "#17181b"); kr(c, x + Math.cos(w) * 34 - 0.3, y + Math.sin(w) * 34 - 0.3, 0.6, "#d8dbe2"); }
      kr(c, x, y, 29.5, "#0c0d0f"); c.fillStyle = grad(c, x, y - 28, x, y + 28, 0, "#f2f3f6", 0.5, "#c4c7ce", 1, "#7c8089"); kr(c, x, y, 28.6); c.fill();
      for (let i = 0; i < 60; i += 1) { const w = (i / 60) * TAU, l = i % 5 ? 1.6 : 3.2; c.beginPath(); c.moveTo(x + Math.cos(w) * 28, y + Math.sin(w) * 28); c.lineTo(x + Math.cos(w) * (28 - l), y + Math.sin(w) * (28 - l)); st(c, "#1a1b1f", i % 5 ? 0.35 : 0.7, "butt"); }
      for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU - Math.PI / 2; text(c, String(i * 5), x + Math.cos(w) * 21.4, y + Math.sin(w) * 21.4, 3.4, "#24262b", SERIF, "center", 700); }
    },
    griff: () => vorrat("tresor:griff", 34, 34, (c) => {
      const x = 17, y = 17;
      kr(c, x + 1, y + 1.6, 13.4, "rgba(0,0,0,.35)"); c.fillStyle = grad(c, 5, 5, 29, 29, 0, "#fff", 0.4, "#aeb2bb", 0.6, "#5b5e67", 1, "#c5c8d0"); kr(c, x, y, 13); c.fill();
      for (let i = 0; i < 36; i += 1) { const w = (i / 36) * TAU; str(c, x + Math.cos(w) * 11.4, y + Math.sin(w) * 11.4, x + Math.cos(w) * 12.8, y + Math.sin(w) * 12.8, "#33353b", 0.6); }
      c.fillStyle = grad(c, 8, 8, 26, 26, 0, "#4a4d55", 1, "#121316"); kr(c, x, y, 9.6); c.fill(); c.fillStyle = grad(c, 10, 10, 24, 24, 0, "#eceef2", 1, "#62656e"); kr(c, x, y, 5); c.fill();
    }),
    vorher() { BILD.tresor.griff(); },
    mal(c, Z, V) {
      const x = 56, y = 49;
      const auf = Z.aus > 0 ? aus3(V.nach / 0.4) : 0;
      // Die Kerbe, die einzige Farbe im Bild
      if (!auf) {
        const puls = 0.75 + 0.25 * Math.sin(V.z * 8);
        schein(c, "255,196,60", x + Math.cos(Z.kerbe) * 25, y + Math.sin(Z.kerbe) * 25, 15, 0.55 * puls);
        c.beginPath(); c.arc(x, y, 25.4, Z.kerbe - Z.hw, Z.kerbe + Z.hw); st(c, "#a86a00", 7.4, "butt");
        c.beginPath(); c.arc(x, y, 25.4, Z.kerbe - Z.hw + 0.02, Z.kerbe + Z.hw - 0.02); st(c, "#ffc935", 6, "butt");
        c.beginPath(); c.arc(x, y, 27.2, Z.kerbe - Z.hw + 0.05, Z.kerbe + Z.hw - 0.05); st(c, "#fff0b0", 1, "butt");
      }
      dreh(c, BILD.tresor.griff(), x, y, Z.w + auf * 3);
      c.save(); c.translate(x, y); c.rotate(Z.w + auf * 3);
      vl(c, [3, -2.2, 26.5, -0.55, 29, 0, 26.5, 0.55, 3, 2.2], Z.aus < 0 ? "#ff3b30" : "#101114"); vl(c, [4, -0.9, 26, -0.25, 26, 0, 4, 0], "rgba(255,255,255,.5)");
      c.restore(); kr(c, x, y, 2.4, "#101114"); kr(c, x - 0.6, y - 0.6, 1, "#e6e8ee");
      const t = Z.t - Z.klick;
      if (Z.klick > 0 && t < 0.25 && !auf) { c.globalAlpha = 1 - t / 0.25; c.beginPath(); c.arc(x, y, 14 + t * 90, 0, TAU); st(c, "#ffd873", 1.4); c.globalAlpha = 1; }
      for (let i = 0; i < Z.n; i += 1) { const q = x - (Z.n - 1) * 3.4 + i * 6.8; kr(c, q, 87, 2, "#0c0d0f"); kr(c, q, 87, 1.4, i < Z.i ? "#ffc935" : "#44474f"); }
      if (auf) {
        // Die Tür schwingt auf: Gold dahinter
        c.globalAlpha = auf; schein(c, "255,206,90", x, y, 52, auf);
        c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.clip();
        re(c, -30, -30, 60, 60, "#3b2300"); c.globalAlpha = 1;
        for (let r = 0; r < 5; r += 1) for (let i = 0; i < 6 - r; i += 1) { const bx = -26 + i * 9.4 + r * 4.7, by = 22 - r * 7; vl(c, [bx, by, bx + 8.6, by, bx + 7, by - 5.4, bx + 1.6, by - 5.4], r % 2 ? "#ffd34d" : "#ffc02a"); vl(c, [bx + 1.6, by - 5.4, bx + 7, by - 5.4, bx + 6.4, by - 6.6, bx + 2.2, by - 6.6], "#fff0ad"); }
        c.scale(1 - auf * 0.94, 1); c.translate(-30 * auf * 8, 0); kr(c, 0, 0, 31, "#9a9ea8"); kr(c, 0, 0, 27, "#6a6e78");
        c.restore();
      }
    },
  };

  // --- Drehscheibe: die grosse Samstagabendshow, 1974 --------------------------------
  BILD.scheibe = {
    licht: [255, 160, 60],
    hg(c) {
      re(c, 0, 0, B, H, "#5a1f0d");
      const F = ["#e2622a", "#f2a13b", "#7a2b12", "#f5d08a"];
      for (let i = 0; i < 32; i += 1) { const a = (i / 32) * TAU, b = ((i + 1) / 32) * TAU; vl(c, [50, 40, 50 + Math.cos(a) * 90, 40 + Math.sin(a) * 90, 50 + Math.cos(b) * 90, 40 + Math.sin(b) * 90], F[i % 4]); }
      c.fillStyle = rgrad(c, 50, 40, 20, 78, 0, "rgba(255,226,150,.5)", 0.45, "rgba(120,30,0,0)", 1, "rgba(40,6,0,.75)"); c.fillRect(0, 0, B, H);
      // Showtreppe und Vorhang
      for (let i = 0; i < 4; i += 1) { re(c, 0, 74 + i * 4, B, 4, ["#8e2f14", "#a53a18", "#bd481d", "#d65a26"][i]); re(c, 0, 74 + i * 4, B, 0.7, "#ffd27a"); }
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(100, 0); c.scale(-1, 1); } for (let i = 0; i < 5; i += 1) { c.fillStyle = grad(c, i * 3.4, 0, i * 3.4 + 3.6, 0, 0, "#5e0f1c", 0.5, "#c22a3c", 1, "#5e0f1c"); c.beginPath(); c.moveTo(i * 3.4, 0); c.lineTo(i * 3.4 + 3.6, 0); c.quadraticCurveTo(i * 3 + 2, 50, i * 1.6 + 2.6, 90); c.lineTo(i * 1.6, 90); c.quadraticCurveTo(i * 3 - 1, 50, i * 3.4, 0); c.fill(); } c.restore(); }
      kr(c, 51, 42, 32, "rgba(40,8,0,.45)"); kr(c, 50, 40, 31.6, "#7a4a12"); c.fillStyle = grad(c, 20, 10, 80, 70, 0, "#ffe7a3", 0.5, "#c98a26", 1, "#7a4a12"); kr(c, 50, 40, 31); c.fill(); kr(c, 50, 40, 27.4, "#3a1206");
    },
    scheibe: (hw) => vorrat(`scheibe:s${hw}`, 54, 54, (c) => {
      const F = ["#f7ead0", "#1f8a8c", "#e2622a", "#7a2b12"];
      const n = 11, frei = TAU - 2 * hw;
      for (let i = 0; i < n; i += 1) { const a = hw + (i / n) * frei, b = hw + ((i + 1) / n) * frei; c.beginPath(); c.moveTo(27, 27); c.arc(27, 27, 26.6, a, b); c.closePath(); c.fillStyle = F[i % 4]; c.fill(); c.strokeStyle = "#3a1206"; c.lineWidth = 0.5; c.stroke(); }
      c.beginPath(); c.moveTo(27, 27); c.arc(27, 27, 26.6, -hw, hw); c.closePath(); c.fillStyle = rgrad(c, 27, 27, 4, 27, 0, "#fff6c9", 0.6, "#ffcf33", 1, "#f0a10a"); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 0.9; c.stroke();
      c.save(); c.translate(27, 27); c.translate(18, 0); c.beginPath(); for (let i = 0; i < 10; i += 1) { const w = (i / 10) * TAU, r = i % 2 ? 2 : 4.8; c.lineTo(Math.cos(w) * r, Math.sin(w) * r); } c.closePath(); c.fillStyle = "#c2410c"; c.fill(); c.restore();
      kr(c, 27, 27, 6.4, "#3a1206"); c.fillStyle = rgrad(c, 25.5, 25.5, 0, 6, 0, "#fff2c4", 1, "#c98a26"); kr(c, 27, 27, 5.2); c.fill();
    }),
    pfeil(c, x, y, rot, f = "#d11f3f") {
      c.save(); c.translate(x, y); if (rot) c.rotate(rot);
      vl(c, [-0.45, 0, 0.45, 0, 0, -3.4], "#dfe5ee"); re(c, -0.7, -0.2, 1.4, 5, "#c9a14a"); re(c, -0.35, 4.6, 0.7, 6, "#2a1a10");
      vl(c, [0, 6.6, 2.9, 9.4, 2.9, 13.6, 0, 11], f); vl(c, [0, 6.6, -2.9, 9.4, -2.9, 13.6, 0, 11], "#ff5872"); c.restore();
    },
    vorher(Z) { BILD.scheibe.scheibe(Z.hw); schein(document.createElement("canvas").getContext("2d"), "255,220,130", 0, 0, 1); },
    mal(c, Z, V) {
      const S = BILD.scheibe;
      const nachlauf = V.nach > 0 ? Z.om * 0.5 * (1 - Math.exp(-V.nach * 3)) : 0;
      const w = Z.w + nachlauf;
      dreh(c, S.scheibe(Z.hw), 50, 40, w);
      for (let i = 0; i < Z.pfeile.length; i += 1) { const a = w + Z.pfeile[i]; S.pfeil(c, 50 + Math.cos(a) * 23, 40 + Math.sin(a) * 23, a - Math.PI / 2, "#1d5e86"); }
      const takt = Math.floor(V.z * (Z.aus > 0 ? 12 : 5));
      for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU; const an = (i + takt) % 3 === 0; kr(c, 50 + Math.cos(a) * 29.2, 40 + Math.sin(a) * 29.2, 1.05, an ? "#fffbe6" : "#a8701a"); if (an) schein(c, "255,220,130", 50 + Math.cos(a) * 29.2, 40 + Math.sin(a) * 29.2, 3.6, 0.7); }
      if (Z.flug < 1 || !Z.aus) {
        const k = Math.max(0, Z.flug);
        const y = lerp(73 + Math.sin(V.z * 7) * 0.6, 63, k);
        if (k > 0) for (let i = 0; i < 3; i += 1) re(c, 49 + i, y + 12, 0.35, 8, "rgba(255,255,255,.6)");
        S.pfeil(c, 50, y, 0);
      } else { const a = Math.PI / 2 + nachlauf; if (Z.aus > 0 || V.nach < 0.12) S.pfeil(c, 50 + Math.cos(a) * 23, 40 + Math.sin(a) * 23, a - Math.PI / 2); else S.pfeil(c, 50 + V.nach * 26, 63 + V.nach * V.nach * 130, V.nach * 9); }
      if (Z.aus > 0) konfetti(c, V.nach, 50, 40, 1);
    },
  };
  // Konfetti aus dem Nichts: 26 Schnipsel, allein aus der Zeit gerechnet.
  const KONFETTI = ["#ffcf33", "#ff5d6c", "#41c7c7", "#fff6d8", "#8f6bff"];
  function konfetti(c, t, x, y, kraft) {
    for (let i = 0; i < 26; i += 1) {
      const w = i * 2.399, v = (26 + (i * 37) % 34) * kraft;
      const px = x + Math.cos(w) * v * t * 1.5, py = y + Math.sin(w) * v * t * 1.2 - 16 * t + 62 * t * t;
      c.save(); c.translate(px, py); c.rotate(t * 9 + i); re(c, -1, -0.6 * Math.cos(t * 13 + i), 2, 1.3 * Math.abs(Math.cos(t * 13 + i)) + 0.2, KONFETTI[i % 5]); c.restore();
    }
  }

  // --- Dachläufer: Neonstadt, Videokassette 1986 ------------------------------------------
  BILD.dach = {
    licht: [255, 70, 190], lichtFilm: [60, 225, 205],
    hg(c, Z) {
      const film = Boolean(Z.film);
      c.fillStyle = film ? grad(c, 0, 0, 0, 66, 0, "#04121f", 0.5, "#0b4a5c", 1, "#41d3b8") : grad(c, 0, 0, 0, 66, 0, "#12063a", 0.45, "#5b1280", 0.8, "#e0308c", 1, "#ff9a56"); c.fillRect(0, 0, B, H);
      const r = malWuerfel(11);
      for (let i = 0; i < 40; i += 1) kr(c, r() * 100, r() * 34, 0.15 + r() * 0.25, "rgba(255,255,255,.75)");
      // Die gestreifte Sonne
      c.save(); kr(c, 64, 40, 20); c.clip();
      c.fillStyle = film ? grad(c, 0, 20, 0, 60, 0, "#eafff4", 1, "#1fb7c4") : grad(c, 0, 20, 0, 60, 0, "#fff27a", 0.5, "#ff9a3d", 1, "#ff2e8a"); c.fillRect(40, 18, 50, 44); c.restore();
      c.save(); kr(c, 64, 40, 20.4); c.clip(); for (let i = 0; i < 7; i += 1) re(c, 40, 37 + i * 3.4, 50, 0.5 + i * 0.33, film ? "#0d5766" : "#a01c86"); c.restore();
      c.fillStyle = rgrad(c, 64, 40, 18, 44, 0, film ? "rgba(90,255,220,.3)" : "rgba(255,110,180,.42)", 1, "rgba(255,90,170,0)"); c.fillRect(14, 0, 86, 86);
    },
    reihe: (i, film) => vorrat(`dach:reihe${i}${film}`, 80, 46, (c) => {
      const r = malWuerfel(20 + i), f = film ? ["#0a3a49", "#062531"][i] : ["#4a1470", "#250a48"][i], licht0 = film ? ["#3fd2c0", "#c8fff0"][i] : ["#ff6ab0", "#ffd36a"][i];
      for (let x = 0; x < 80;) {
        const w = Math.min(80 - x, 6 + Math.floor(r() * 8)), h = (i ? 12 : 22) + r() * (i ? 14 : 20);
        re(c, x, 46 - h, w + 0.2, h, f);
        if (r() < 0.4) re(c, x + w / 2 - 0.2, 46 - h - 4, 0.4, 4, f);
        for (let y = 48 - h; y < 45; y += 2.4) for (let q = x + 1; q < x + w - 1; q += 1.9) if (r() < 0.28) re(c, q, y, 0.9, 1.1, licht0);
        x += w;
      }
    }),
    haus: (art, film) => vorrat(`dach:haus${art}${film}`, 40, 52, (c) => {
      const N = film ? ["#58ffe0", "#8affc1", "#58ffe0", "#e4ff7a"] : ["#38f2ff", "#ff4fd0", "#8f7bff", "#ffd94a"], n = N[art];
      c.fillStyle = grad(c, 0, 0, 0, 52, 0, film ? "#0b2430" : "#1c0d3e", 1, "#05020f"); c.fillRect(0, 0, 40, 52);
      const r = malWuerfel(30 + art);
      for (let y = 6; y < 50; y += 5.4) for (let x = 2.4; x < 38; x += 4.6) { const an = r(); if (an < 0.34) re(c, x, y, 2.6, 3.2, an < 0.12 ? n : film ? "#2a7d80" : "#7a3ba8"); else re(c, x, y, 2.6, 3.2, "rgba(255,255,255,.05)"); }
      c.fillStyle = n; c.globalAlpha = 0.25; c.fillRect(0, 0, 40, 2.6); c.globalAlpha = 1; c.fillRect(0, 0, 40, 0.9);
    }),
    laeufer(c, x, y, takt, luft, f, f2) {
      c.save(); c.translate(x, y);
      const a = luft ? 0.95 : Math.sin(takt), b = luft ? -0.75 : -Math.sin(takt), q = luft ? 0 : Math.abs(Math.cos(takt)) * 0.8;
      c.translate(0, -q); c.rotate(luft ? -0.06 : 0.1);
      glied(c, -0.3, -6, 3.3, b * 0.95 + 0.25, 3.3, Math.min(0.1, b) * 1.4 - 0.25, f2, 1.75);
      glied(c, 0.1, -10.6, 2.5, a * 1.1 - 0.2, 2.5, a * 0.9 + 0.8, f2, 1.4);
      str(c, 0, -6.2, 0.9, -11, f, 3.5);
      glied(c, 0.1, -6, 3.3, a * 0.95 + 0.25, 3.3, Math.min(0.1, a) * 1.4 - 0.25, f, 1.85);
      kr(c, 1.7, -14, 2.15, f); vl(c, [0.8, -15.8, -3.8, -15.6 + Math.sin(takt * 0.7), -3, -14, 0.4, -13.6], f);
      glied(c, 0.6, -10.8, 2.5, b * 1.1 - 0.1, 2.5, b * 0.9 + 0.9, f, 1.5);
      c.restore();
    },
    vorher(Z) { const f = Boolean(Z.film); for (let i = 0; i < 2; i += 1) BILD.dach.reihe(i, f); for (let i = 0; i < 4; i += 1) BILD.dach.haus(i, f); },
    mal(c, Z, V) {
      const D = BILD.dach, film = Boolean(Z.film), XS = KANAL.dach.XS, G = 61;
      const x = Z.x + (Z.aus > 0 ? V.nach * 45 : Z.aus < 0 ? 0 : 0) - (V.vorlauf ? (1 - V.vorlauf) * 14 : 0);
      for (let i = 0; i < 2; i += 1) { const k = D.reihe(i, film), o = (x * [0.14, 0.34][i]) % 80; for (let q = -o; q < B; q += 80) leg(c, k, q, i ? 40 : 28); }
      for (const d of Z.D) {
        const a = d.a - x + XS, b = d.b - x + XS, y = G - d.h;
        if (b < 0 || a > B) continue;
        const k = D.haus(d.art, film);
        for (let q = a; q < Math.min(b, B); q += 40) { const w = Math.min(40, b - q); if (q + w < 0) continue; c.drawImage(k, 0, 0, (w / 40) * k.width, k.height, q, y, w + 0.05, 52); }
        const n = film ? "#58ffe0" : ["#38f2ff", "#ff4fd0", "#8f7bff", "#ffd94a"][d.art];
        re(c, a, y, 0.7, 40, n); re(c, b - 0.7, y, 0.7, 40, n);
      }
      let y = G - Z.y, dx = XS;
      let dy = 0, rot = 0;
      if (Z.aus < 0) { dy = V.nach * V.nach * 120 - V.nach * 14; rot = V.nach * 6; }
      const takt = Z.x * 0.3 + V.nach * 13;
      if (Z.aus < 0) { c.save(); c.translate(dx, y - 8 + dy); c.rotate(-rot); D.laeufer(c, 0, 8, 1, true, "#fff", "#ff4fd0"); c.restore(); return; }
      // Leuchtspur
      for (let i = 4; i > 0; i -= 1) { c.globalAlpha = 0.09 * (5 - i); const vy = Z.luft ? Z.vy * i * 0.02 : 0; D.laeufer(c, dx - i * 2.3, y + vy, takt - i * 0.35, Z.luft, film ? "#58ffe0" : "#ff4fd0", film ? "#58ffe0" : "#38f2ff"); }
      c.globalAlpha = 1;
      schein(c, film ? "90,255,220" : "255,90,210", dx, y - 8, 13, 0.4);
      D.laeufer(c, dx, y, takt, Z.luft, "#ffffff", film ? "#9dfbe6" : "#ffc2ee");
    },
  };

  // --- Brückenbauer: Bastelsendung aus Papier -------------------------------------------------
  // Papier mit Schatten: nur beim Vormalen.
  function papier(c, mal, f, tief = 1) {
    c.save(); c.shadowColor = "rgba(40,20,30,.38)"; c.shadowBlur = 1.8 * tief * bau.u; c.shadowOffsetY = 0.9 * tief * bau.u; c.shadowOffsetX = 0.4 * tief * bau.u;
    c.fillStyle = f; c.beginPath(); mal(c); c.fill(); c.restore();
  }
  BILD.bruecke = {
    licht: [255, 220, 170], X0: 20, Y0: 64,
    hg(c, Z) {
      const S = BILD.bruecke, xr = S.X0 + Z.luecke;
      re(c, 0, 0, B, H, "#f6c9a4");
      const r = malWuerfel(41);
      papier(c, () => kr(c, 78, 22, 11), "#fff0b3"); papier(c, () => kr(c, 78, 22, 7.4), "#ffc94a", 0.6);
      papier(c, () => { c.moveTo(-2, 52); for (let x = -2; x <= 102; x += 13) c.lineTo(x + 6.5, 31 + r() * 14), c.lineTo(x + 13, 46 + r() * 8); c.lineTo(102, 92); c.lineTo(-2, 92); }, "#e59a8a");
      papier(c, () => { c.moveTo(-2, 60); for (let x = -2; x <= 102; x += 17) c.quadraticCurveTo(x + 8.5, 43 + r() * 9, x + 17, 56 + r() * 5); c.lineTo(102, 92); c.lineTo(-2, 92); }, "#b9758c");
      for (let i = 0; i < 9; i += 1) { const x = 4 + i * 12 + r() * 5; papier(c, () => { c.moveTo(x, 68); c.lineTo(x + 3, 52 - r() * 4); c.lineTo(x + 6, 68); }, i % 2 ? "#5d8a6e" : "#73a27c", 0.6); }
      // Ufer links, Pfeiler rechts
      papier(c, () => { c.moveTo(-3, S.Y0); c.lineTo(S.X0, S.Y0); c.lineTo(S.X0 - 2, 74); c.lineTo(S.X0 - 0.5, 92); c.lineTo(-3, 92); }, "#8a5a44");
      papier(c, () => { c.moveTo(-3, S.Y0 - 0.2); c.lineTo(S.X0 + 0.6, S.Y0 - 0.2); c.lineTo(S.X0 + 0.2, S.Y0 + 2.8); for (let x = S.X0 - 2; x > -4; x -= 3) c.lineTo(x, S.Y0 + (x % 2 ? 4.4 : 2.6)); c.lineTo(-3, S.Y0 + 3); }, "#7cb35f", 0.5);
      papier(c, () => { c.moveTo(xr, S.Y0); c.lineTo(xr + Z.breit, S.Y0); c.lineTo(xr + Z.breit + 1.4, 92); c.lineTo(xr - 1.4, 92); }, "#a56a4c");
      papier(c, () => c.rect(xr - 0.8, S.Y0 - 0.2, Z.breit + 1.6, 3), "#7cb35f", 0.5);
      // Rote Mitte des Pfeilers: Da sitzt der Balken am besten.
      re(c, xr + Z.breit / 2 - 1.3, S.Y0 - 0.2, 2.6, 3, "#e8464f");
      papier(c, () => { c.moveTo(xr + Z.breit / 2, S.Y0 - 0.4); c.lineTo(xr + Z.breit / 2 + 0.7, S.Y0 - 0.4); c.lineTo(xr + Z.breit / 2 + 0.7, S.Y0 - 13); c.lineTo(xr + Z.breit / 2 + 7.5, S.Y0 - 10.4); c.lineTo(xr + Z.breit / 2, S.Y0 - 7.8); }, "#e8464f", 0.5);
    },
    ziege: () => vorrat("bruecke:ziege", 17, 16, (c) => {
      papier(c, () => { c.moveTo(4, 13.6); c.lineTo(4, 8); c.lineTo(11, 7.4); c.lineTo(11.6, 13.6); c.lineTo(10.2, 13.6); c.lineTo(9.6, 10.6); c.lineTo(5.8, 10.6); c.lineTo(5.4, 13.6); }, "#fff7ea", 0.4);
      papier(c, () => { c.moveTo(10, 8.6); c.lineTo(11, 4); c.lineTo(14.6, 5); c.lineTo(15.4, 7); c.lineTo(12.4, 7.6); c.lineTo(11.6, 9.4); }, "#fff7ea", 0.4);
      c.beginPath(); c.moveTo(11.4, 4.3); c.quadraticCurveTo(10.4, 1.4, 8.2, 1.2); st(c, "#8a5a44", 0.9); c.beginPath(); c.moveTo(12.4, 4.2); c.quadraticCurveTo(12, 1.2, 10, 0.7); st(c, "#8a5a44", 0.9);
      kr(c, 13, 5.6, 0.45, "#2a1a1a"); vl(c, [13.6, 7.4, 14.6, 7.2, 13.8, 9.2], "#e6d8c4"); vl(c, [4, 8, 2.4, 6.6, 4.4, 8.8], "#fff7ea"); re(c, 11.1, 8, 1.6, 0.9, "#e8464f"); kr(c, 12, 9.4, 0.7, "#ffc94a");
    }),
    wasser: (i) => vorrat(`bruecke:w${i}`, 120, 18, (c) => papier(c, () => { c.moveTo(0, 6); for (let x = 0; x < 120; x += 6) c.quadraticCurveTo(x + 3, i ? 2 : 1, x + 6, 6); c.lineTo(120, 19); c.lineTo(0, 19); }, ["#4aa5b8", "#2f7f9c"][i], 0.7)),
    vorher() { BILD.bruecke.ziege(); BILD.bruecke.wasser(0); BILD.bruecke.wasser(1); },
    mal(c, Z, V) {
      const S = BILD.bruecke, x0 = S.X0, y0 = S.Y0;
      const wk = vorrat("bruecke:wolke", 24, 14, (q) => papier(q, () => { q.arc(7, 8, 4.4, 0, TAU); q.arc(13, 6.4, 5, 0, TAU); q.arc(18, 8.6, 3.6, 0, TAU); q.rect(6, 8, 13, 4.2); }, "#fffaf0", 0.7));
      for (let i = 0; i < 2; i += 1) { const x = [22, 52][i] + Math.sin(V.z * 1.6 + i * 2) * 2.4; re(c, x + 11.6, 0, 0.25, [13, 6][i], "rgba(90,50,40,.6)"); leg(c, wk, x, [11, 4][i]); }
      leg(c, S.wasser(0), -10 + Math.sin(V.z * 1.5) * 3, 74);
      // Der Balken
      const zuKurz = Z.aus < 0;
      const w = Z.kipp * Math.PI / 2 + (zuKurz ? V.nach * 1.7 : 0);
      if (Z.l > 0) {
        c.save(); c.translate(x0, y0 - 0.4 + (zuKurz ? V.nach * V.nach * 95 : 0)); c.rotate(w);
        re(c, 0.5, -Z.l + 0.4, 2.7, Z.l, "rgba(40,20,30,.28)");
        re(c, -1.5, -Z.l, 3, Z.l, "#d99a55"); re(c, -1.5, -Z.l, 0.9, Z.l, "#efbd7d");
        for (let y = 5; y < Z.l; y += 5) re(c, -1.5, -y, y % 10 ? 1.2 : 2.2, 0.35, "#8a5a2c");
        c.restore();
      }
      // Die Ziege wartet und geht dann hinüber
      const drueben = Z.aus > 0 ? aus3(V.nach / 0.5) : 0;
      const zx = lerp(1.5, x0 + Z.luecke - 4 + Z.breit / 2 - 5, drueben), zy = y0 - 14.2 - (drueben > 0 && drueben < 1 ? Math.abs(Math.sin(drueben * 12)) * 3 : 0) - (Z.lage === 1 ? Math.abs(Math.sin(V.z * 14)) * 0.5 : 0);
      leg(c, S.ziege(), zx, zy);
      leg(c, S.wasser(1), -14 - Math.sin(V.z * 1.9) * 3, 79);
      if (zuKurz && V.nach > 0.4) for (let i = 0; i < 9; i += 1) { const t = V.nach - 0.4, q = (i - 4) * 5; kr(c, x0 + Z.l * 0.55 + q * (0.6 + t * 2), 79 - t * 46 + t * t * 130 + Math.abs(q) * 0.3, 1.2, "#bfe9f2"); }
    },
  };

  // --- Liftboy: Hotelquerschnitt, 1958 -------------------------------------------------------------
  BILD.lift = {
    licht: [120, 215, 190], YB: 80,
    hg(c, Z) {
      const yz = 80 - Z.ziel;
      re(c, 0, 0, B, H, "#1c3a40");
      const F = [["#f2c14e", "#d99b2b"], ["#e4643e", "#b8472a"], ["#3f9c95", "#2b7772"], ["#f3e3c3", "#d6bf95"]];
      const boeden = [yz - 42, yz - 21, yz, yz + 21, yz + 42, yz + 63].filter((y) => y < 78 && y > -4); boeden.push(80);
      boeden.sort((a, b) => a - b);
      let vor = -4;
      const r = malWuerfel(51 + Math.round(Z.ziel));
      boeden.forEach((y, i) => {
        const h = y - vor, ziel = Math.abs(y - yz) < 0.01, f = ziel ? F[3] : F[i % 3], halle = y === 80;
        for (const s of [0, 1]) {
          const x = s ? 65 : 0;
          re(c, x, vor, 35, h, f[0]);
          for (let q = x + 1.6; q < x + 35; q += 4) re(c, q, vor, 0.9, h, f[1]);
          re(c, x, y - 4.6, 35, 0.5, "rgba(255,255,255,.4)"); re(c, x, y - 4.1, 35, 4.1, "rgba(30,20,20,.2)");
          if (h > 13) {
            const bx = s ? 88 : 12;
            if (halle && !s) { rd(c, 4, y - 9, 20, 9, 1, "#5b2f22"); re(c, 3, y - 10, 22, 1.4, "#c98a4a"); kr(c, 9, y - 12, 1.6, "#ffd76a"); }
            else if (halle) { ell(c, 86, y - 5, 5, 6, "#2f7a4d"); re(c, 84, y - 3, 4, 3, "#a8492c"); } else if (i % 2 === s) { rd(c, bx - 6, y - h + 5, 12, 6.5, 0.6, "#2b1d16"); re(c, bx - 5.2, y - h + 5.8, 10.4, 4.9, r() < 0.5 ? "#7fc8d8" : "#ffe3a3"); vl(c, [bx - 5.2, y - h + 10.7, bx - 1, y - h + 7.4, bx + 1.6, y - h + 9.2, bx + 3.4, y - h + 8, bx + 5.2, y - h + 10.7], "#3f7d63"); } else {
              re(c, bx - 5, y - 13, 10, 13, "#7b3f28"); re(c, bx - 4, y - 12, 8, 12, "#9c5535"); kr(c, bx + 2.6, y - 6, 0.6, "#ffd76a"); text(c, String(200 + i * 100 + 4), bx, y - 9.6, 2.4, "#ffe9b0", SERIF);
            }
          }
        }
        vor = y;
      });
      boeden.forEach((y) => { for (const x of [0, 65]) { re(c, x, y, 35, 1.8, "#2b1d16"); re(c, x, y, 35, 0.6, "#8a5a3a"); } });
      // Der Schacht
      c.fillStyle = grad(c, 35, 0, 65, 0, 0, "#0c1a1e", 0.5, "#1f3e45", 1, "#0c1a1e"); c.fillRect(35, 0, 30, H);
      for (let y = 2; y < H; y += 6) re(c, 35, y, 30, 0.4, "rgba(255,255,255,.05)");
      for (const x of [35, 62.6]) { c.fillStyle = grad(c, x, 0, x + 2.4, 0, 0, "#7d8d92", 0.5, "#e6eef0", 1, "#5d6c70"); c.fillRect(x, 0, 2.4, H); }
      // Die Marke auf der Höhe des Stockwerks, so breit wie erlaubt
      re(c, 31, yz - Z.tol, 4, Z.tol * 2, "#167a4c"); re(c, 65, yz - Z.tol, 4, Z.tol * 2, "#167a4c"); re(c, 31, yz - 0.7, 38, 1.4, "#3bff9c"); vl(c, [27.4, yz - 3, 33, yz, 27.4, yz + 3], "#3bff9c"); vl(c, [72.6, yz - 3, 67, yz, 72.6, yz + 3], "#3bff9c");
      // Die Dame mit Koffer
      const x = 77;
      ell(c, x, yz - 0.2, 5, 0.8, "rgba(0,0,0,.25)"); vl(c, [x - 3.6, yz - 3, x + 3.6, yz - 3, x + 2, yz - 10, x - 2, yz - 10], "#c8324a"); re(c, x - 1.4, yz - 3.2, 0.9, 3, "#f0c39c"); re(c, x + 0.6, yz - 3.2, 0.9, 3, "#f0c39c"); kr(c, x, yz - 12.2, 2.1, "#f0c39c"); ell(c, x + 0.3, yz - 13.3, 3.6, 1.2, "#c8324a"); kr(c, x + 1.7, yz - 12, 1.4, "#3a1d12"); str(c, x - 1.6, yz - 9, x - 4, yz - 5.2, "#f0c39c", 1); rd(c, x - 8, yz - 4.8, 5.6, 4.6, 0.6, "#7b4a22"); re(c, x - 6.2, yz - 5.6, 2, 0.8, "#3a1d12");
    },
    kabine: () => vorrat("lift:kabine", 26, 20, (c) => {
      rd(c, 0.4, 0.4, 25.2, 19.4, 1.4, "#7a4a12"); c.fillStyle = grad(c, 0, 1, 0, 18, 0, "#fff3c9", 1, "#e8b65a"); rd(c, 1.6, 1.8, 22.8, 16.6, 0.8); c.fill();
      for (let x = 3; x < 24; x += 3.6) re(c, x, 1.8, 0.4, 16.6, "rgba(140,80,20,.35)");
      re(c, 0.4, 18.2, 25.2, 1.6, "#c98a26"); ell(c, 13, 2.4, 3.4, 1.2, "#fff");
      // Der Liftboy
      re(c, 11, 13.6, 1.6, 4.6, "#2a2438"); re(c, 13.6, 13.6, 1.6, 4.6, "#2a2438"); rd(c, 10, 8, 6.2, 6.6, 1.4, "#c8324a"); for (let i = 0; i < 3; i += 1) { kr(c, 12, 9.4 + i * 1.7, 0.4, "#ffd76a"); kr(c, 14.2, 9.4 + i * 1.7, 0.4, "#ffd76a"); }
      kr(c, 13.1, 6.2, 2.1, "#f3c9a5"); rd(c, 11, 2.9, 4.2, 2, 0.5, "#c8324a"); re(c, 11, 4.4, 4.2, 0.5, "#ffd76a"); kr(c, 12.5, 6.2, 0.3, "#2a1a1a"); kr(c, 13.9, 6.2, 0.3, "#2a1a1a"); str(c, 15.6, 9, 18, 6.4, "#c8324a", 1.4); re(c, 18.6, 7.6, 0.9, 3.6, "#7a4a12"); kr(c, 19, 7.4, 0.9, "#c8324a");
    }),
    vorher() { BILD.lift.kabine(); },
    mal(c, Z, V) {
      const S = BILD.lift, sturz = Z.aus < 0 && Z.y > Z.ziel ? V.nach * 60 : 0;
      const y = S.YB - Z.y - sturz + (Z.vy > 0 ? Math.sin(V.z * 60) * 0.12 : 0);
      re(c, 47, 0, 0.7, Math.max(0, y - 18), "#0a0f11"); re(c, 52.4, 0, 0.7, Math.max(0, y - 18), "#0a0f11");
      const k = (Z.y * 2.4) % 6; for (let q = k - 6; q < y - 18; q += 6) re(c, 46.8, q, 1.1, 1.6, "#59686c");
      schein(c, "255,226,150", 50, y - 9, 24, 0.5);
      leg(c, S.kabine(), 37, y - 18.4);
      // Türflügel: zu während der Fahrt, auf beim Halt
      const zu = 1 - (Z.aus > 0 ? aus3(V.nach / 0.25) : Z.tuer * 0.5);
      if (Z.fuhr || Z.aus) { c.globalAlpha = 0.9; for (const s of [0, 1]) { const w = 11.2 * zu; c.fillStyle = "#b98336"; c.fillRect(s ? 61.4 - w : 38.6, y - 16.6, w, 16.4); re(c, s ? 61.4 - w : 38.6 + w - 0.7, y - 16.6, 0.7, 16.4, "#ffe3a3"); for (let q = 1; q < 4; q += 1) re(c, s ? 61.4 - w + q * 2.6 * zu : 38.6 + q * 2.6 * zu, y - 15, 0.4, 13, "#8a5a1c"); } c.globalAlpha = 1; }
      if (Z.aus > 0) schein(c, "90,255,170", 50, S.YB - Z.ziel, 26, 0.6 * (1 - V.nach));
    },
  };

  // --- Skispringen: Steindruck-Plakat ------------------------------------------------
  BILD.schanze = {
    licht: [240, 235, 215],
    // Ein Punkt auf der Schanze (k: 0 oben, 1 an der Kante) und ihre Neigung.
    x: (k) => 7 + 61 * k, y: (k) => 62 - 44 * Math.max(0, 1 - k) ** 1.75 - (k > 1 ? (k - 1) * 8 : 0),
    winkel(k) { const S = BILD.schanze; return Math.atan2(S.y(k + 0.02) - S.y(k - 0.02), 61 * 0.04); },
    hg(c, Z) {
      const S = BILD.schanze, r = malWuerfel(61);
      re(c, 0, 0, B, H, "#f3e4c4");
      // Die rote Sonne mit Strahlen
      for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU, b = a + 0.13; vl(c, [76, 24, 76 + Math.cos(a) * 120, 24 + Math.sin(a) * 120, 76 + Math.cos(b) * 120, 24 + Math.sin(b) * 120], "#f7d9a0"); }
      kr(c, 76, 24, 12, "#e4482f");
      vl(c, [22, 62, 40, 27, 47, 36, 58, 17, 72, 40, 80, 33, 100, 58, 100, 70, 22, 70], "#7fb0c9"); vl(c, [40, 27, 47, 36, 45, 41, 41, 37, 37, 42, 34, 38.5], "#fdf6e4"); vl(c, [58, 17, 66, 30, 62, 33, 58, 28, 53, 33, 51, 28], "#fdf6e4"); vl(c, [80, 33, 88, 43, 83, 43, 80, 40, 77, 42, 75.5, 37], "#fdf6e4");
      vl(c, [10, 72, 30, 52, 48, 60, 66, 50, 84, 60, 100, 52, 100, 80, 10, 80], "#1f4e74");
      for (let i = 0; i < 26; i += 1) { const x = 20 + r() * 82, y = 66 + r() * 7, h = 5 + r() * 6; vl(c, [x - h * 0.3, y, x, y - h, x + h * 0.3, y], "#143651"); }
      // Auslauf mit Publikum
      c.beginPath(); c.moveTo(60, 74); c.bezierCurveTo(80, 68, 84, 88, 102, 88); c.lineTo(102, 92); c.lineTo(0, 92); c.lineTo(0, 84); c.lineTo(60, 80); c.closePath(); c.fillStyle = "#fdf6e4"; c.fill();
      for (let i = 0; i < 46; i += 1) { const x = 74 + r() * 28, y = 66 + r() * 9 + (x - 74) * 0.26; kr(c, x, y, 1.05, ["#e4482f", "#143651", "#f0a83a"][i % 3]); kr(c, x, y - 1.3, 0.62, "#f3d9b8"); }
      // Der Turm und die Spur
      c.beginPath(); c.moveTo(0, S.y(-0.12)); for (let k = -0.12; k <= 1.001; k += 0.04) c.lineTo(S.x(k), S.y(k)); c.lineTo(68, 72); c.lineTo(63, 92); c.lineTo(0, 92); c.closePath(); c.fillStyle = "#e4482f"; c.fill();
      c.save(); c.clip(); for (let i = -2; i < 16; i += 1) { c.beginPath(); c.moveTo(i * 9, 92); c.lineTo(i * 9 + 26, 20); st(c, "#b9301d", 1.1); c.beginPath(); c.moveTo(i * 9 + 26, 92); c.lineTo(i * 9, 20); st(c, "#b9301d", 1.1); } c.restore();
      const spur = (a, b, f, br, d) => { c.beginPath(); for (let k = a; k <= b + 0.001; k += 0.01) c.lineTo(S.x(k), S.y(k) + d); st(c, f, br, "butt"); };
      spur(-0.12, 1, "#fdf6e4", 3.4, 0.6); spur(-0.12, 1, "#143651", 0.5, 2.5);
      // Die Zone: Hier wird abgesprungen.
      const von = KANAL.schanze.ort(Z, Z.tk - Z.fenster); spur(von, 1, "#ffb32c", 3.4, 0.6);
      re(c, 67.4, 48, 0.9, 15, "#143651"); vl(c, [68.3, 48, 77, 50.4, 68.3, 53], "#e4482f"); re(c, S.x(von) - 0.4, S.y(von) - 9, 0.7, 9, "#143651"); vl(c, [S.x(von) - 0.4, S.y(von) - 9, S.x(von) - 6, S.y(von) - 7.2, S.x(von) - 0.4, S.y(von) - 5.4], "#ffb32c");
      text(c, "GRAND PRIX", 23, 80, 5.6, "#fdf6e4", FETT); text(c, "SKISPRINGEN · 1936", 23, 85.2, 2.8, "#fdf6e4", NORMAL, "center", 700);
      for (let i = 0; i < 500; i += 1) kr(c, r() * 100, r() * 90, 0.12 + r() * 0.16, r() < 0.5 ? "rgba(255,255,255,.35)" : "rgba(60,30,10,.13)");
    },
    springer(c, art) {
      const N = "#143651", R = "#fdf6e4";
      if (art === "flug") { str(c, -7, 2.6, 8.6, -1.2, "#e4482f", 0.9); str(c, -6, 4, 9, 1.6, "#ffb32c", 0.9); str(c, -1.4, 1.4, 4.6, -4.6, N, 2.3); str(c, 4.4, -4.4, 7.6, -7.4, N, 3); str(c, 6.4, -6.4, 1.4, -5.4, N, 1.3); kr(c, 9.2, -9, 1.9, "#ffb32c"); kr(c, 10.2, -8.8, 0.9, R); return; }
      str(c, -6.4, 0, 6.8, 0, "#e4482f", 1); str(c, 6.6, 0, 8, -0.9, "#e4482f", 0.9);
      if (art === "hocke") { str(c, 0.4, -0.8, -1.8, -4.4, N, 2.3, 2.6, -3.4); str(c, -1.8, -4.6, 3.6, -6, N, 3.2); str(c, 2.8, -5.6, -3.6, -5.6, N, 1.2); kr(c, 5.6, -6.8, 1.9, "#ffb32c"); kr(c, 6.6, -6.4, 0.9, R); } else { str(c, 0, -0.8, 0.4, -6, N, 2.2); str(c, 0.4, -6, 1, -10, N, 3); str(c, 1, -9.6, 3.6, -6.4, N, 1.2); kr(c, 1.6, -13, 1.9, "#ffb32c"); kr(c, 2.6, -12.8, 0.9, R); }
    },
    mal(c, Z, V) {
      const S = BILD.schanze;
      let x, y, w, art = Z.hocke ? "hocke" : "steh";
      if (Z.aus > 0) { const t = V.nach + 0.02; x = 68 + t * 52; y = 60 - t * 26 + t * t * 34; w = -0.12 + t * 0.3; art = "flug"; for (let i = 0; i < 4; i += 1) { c.globalAlpha = 0.5; str(c, x - 12 - i * 5, y + 1 + i * 1.6, x - 17 - i * 6, y + 2.4 + i * 2, "#fdf6e4", 0.7); c.globalAlpha = 1; } } else if (Z.aus < 0) { const t = V.nach; x = S.x(Z.s) + t * 26; y = S.y(Math.min(1, Z.s)) - t * 30 + t * t * 85; w = t * 9; } else { x = S.x(Z.s); y = S.y(Z.s) - 1.4; w = S.winkel(Z.s); }
      if (!Z.aus && Z.s > 0.15) for (let i = 1; i < 5; i += 1) { const k = Z.s - i * 0.035; kr(c, S.x(k), S.y(k) - 1.6 - (i * 7 + V.z * 40) % 3, 0.7 + i * 0.14, "rgba(255,255,255,.85)"); }
      c.save(); c.translate(x, y); c.rotate(w); S.springer(c, art); c.restore();
      if (Z.aus > 0) text(c, `${Math.round(108 + Z.bonus * 5.5)} m`, 44, 15, 9, "#143651", FETT);
    },
  };

  // --- Slalom: Direktübertragung, hinter dem Fahrer her ---------------------------------
  BILD.slalom = {
    licht: [190, 210, 255], HO: 27,
    hg(c, Z) {
      const film = Boolean(Z.film);
      c.fillStyle = film ? grad(c, 0, 0, 0, 30, 0, "#22304d", 1, "#8fa3c4") : grad(c, 0, 0, 0, 30, 0, "#3f6fd1", 0.6, "#a9b9ef", 1, "#ffd9c4"); c.fillRect(0, 0, B, 40);
      vl(c, [-2, 30, 8, 13, 15, 19, 26, 5, 35, 17, 42, 12, 54, 27, 62, 15, 70, 21, 81, 7, 92, 19, 102, 12, 102, 34, -2, 34], film ? "#5d6f94" : "#7d8fd0");
      const l = film ? "#dfe7f5" : "#ffe3d8"; vl(c, [26, 5, 35, 17, 31, 21, 27, 14, 22, 20, 19, 13], l); vl(c, [81, 7, 92, 19, 86, 21, 81, 14, 76, 20, 74.5, 15], l); vl(c, [8, 13, 15, 19, 12, 23, 8, 18, 4, 22, 3.4, 19.4], l); vl(c, [62, 15, 70, 21, 65, 22, 62, 19, 58, 23, 57.4, 21], l);
      c.fillStyle = grad(c, 0, 27, 0, H, 0, film ? "#c3d0e6" : "#d7e2ff", 0.4, film ? "#e6edf8" : "#f4f8ff", 1, "#ffffff"); c.fillRect(0, 27, B, H);
      c.fillStyle = "rgba(120,150,220,.20)"; vl(c, [0, 27, 40, 27, 0, 58]); c.fill(); vl(c, [100, 27, 60, 27, 100, 58]); c.fill();
      // Wald am Pistenrand
      const r = malWuerfel(71);
      for (let i = 0; i < 26; i += 1) { const s = i % 2, x = s ? 60 + r() * 42 : 40 - r() * 42, y = 27.6 + Math.abs(x - 50) * 0.05, h = 3 + Math.abs(x - 50) * 0.13; vl(c, [x - h * 0.32, y, x, y - h, x + h * 0.32, y], i % 3 ? "#2b4a78" : "#3a5c8c"); }
    },
    tanne: () => vorrat("slalom:tanne", 26, 40, (c) => {
      re(c, 11.4, 34, 3.2, 6, "#4a2f2a");
      for (let i = 0; i < 4; i += 1) { const y = 2 + i * 8, w = 5 + i * 2.6; vl(c, [13 - w, y + 13, 13, y - 1, 13 + w, y + 13], i % 2 ? "#1f4a52" : "#245860"); vl(c, [13 - w, y + 13, 13, y - 1, 13 - w * 0.3, y + 11.6], "#eef5ff"); }
    }),
    tor: (i) => vorrat(`slalom:tor${i}`, 10, 22, (c) => { const f = i ? "#1d62e0" : "#e8283c"; re(c, 1, 1, 1.2, 21, f); re(c, 7.8, 1, 1.2, 21, f); rd(c, 1.6, 3, 6.8, 8.4, 0.5, f); rd(c, 2.4, 3.8, 5.2, 6.8, 0.4, i ? "#4f8bff" : "#ff5a68"); re(c, 2.4, 6.4, 5.2, 1.6, "#fff"); }),
    lawine: () => vorrat("slalom:lawine", 130, 26, (c) => { const r = malWuerfel(77); for (let i = 0; i < 90; i += 1) { const x = r() * 130, y = 12 + r() * 14, q = 5 + r() * 6; c.fillStyle = rgrad(c, x, y, 0, q, 0, "rgba(255,255,255,.95)", 0.7, "rgba(235,242,255,.75)", 1, "rgba(220,232,255,0)"); c.fillRect(x - q, y - q, 2 * q, 2 * q); } }),
    vorher(Z) { const S = BILD.slalom; S.tanne(); S.tor(0); S.tor(1); if (Z.film) S.lawine(); },
    mal(c, Z, V) {
      const S = BILD.slalom, HO = S.HO, Y0 = 72;
      const y = Z.y + (Z.aus > 0 ? V.nach * 42 * 0.8 : 0) - (V.vorlauf ? (1 - V.vorlauf) * 12 : 0);
      const tief = (d) => 1 / (1 + Math.max(-0.35, d / 42) * 1.55);
      // Rillen der Piste: Sie ziehen vorbei und zeigen das Tempo.
      for (let i = 0; i < 12; i += 1) { const d = i * 12 - (y % 12), s = tief(d), yy = HO + (Y0 - HO) * s; if (yy > H) continue; c.globalAlpha = Math.min(0.5, s * 0.5); c.beginPath(); c.moveTo(50 - 62 * s, yy); c.quadraticCurveTo(50, yy + 2.4 * s, 50 + 62 * s, yy); st(c, "#a9c0ee", 0.9 * s, "butt"); c.globalAlpha = 1; }
      const tn = S.tanne();
      for (let i = 9; i >= 0; i -= 1) for (let q = 0; q < 2; q += 1) { const n = Math.floor(y / 26) + i, d = n * 26 + q * 13 - y + 8; if (d < -18) continue; const s = tief(d), x = 50 + (q ? 1 : -1) * (58 + ((n * 37 + q * 11) % 9)) * s, yy = HO + (Y0 - HO) * s; c.drawImage(tn, x - 13 * s, yy - 38 * s, 26 * s, 40 * s); }
      let gemalt = false;
      const fahrer = () => {
        gemalt = true;
        const kipp = klemm(Z.vx / 62, -1, 1);
        c.save(); c.translate(Z.x, Y0);
        if (Z.aus < 0) { c.translate(V.nach * 8 * Math.sign(Z.vx || 1), -Math.sin(Math.min(1, V.nach * 1.6) * Math.PI) * 6); c.rotate(V.nach * 8 * Math.sign(Z.vx || 1)); }
        ell(c, 0, 1, 7, 1.4, "rgba(60,90,160,.35)");
        // Pulverschnee
        if (Math.abs(kipp) > 0.15 && !Z.aus) for (let i = 0; i < 9; i += 1) { const t = (V.z * 3 + i * 0.111) % 1; kr(c, -Math.sign(kipp) * (3 + t * 13), 1 - Math.sin(t * Math.PI) * (4 + i % 3 * 2), 0.6 + t * 1.6, `rgba(255,255,255,${(1 - t) * 0.95})`); }
        c.rotate(kipp * 0.42);
        for (const s of [-1, 1]) { c.save(); c.translate(s * 2.1, 0.6); c.rotate(kipp * 0.2); rd(c, -0.75, -5.4, 1.5, 9.4, 0.7, "#111a3a"); rd(c, -0.45, -5, 0.9, 8.6, 0.4, "#ffce3a"); c.restore(); }
        str(c, -2.1, -0.6, -1.5, -7, "#16224f", 2.7, -2.9, -3.8); str(c, 2.1, -0.6, 1.5, -7, "#16224f", 2.7, 2.9, -3.8);
        rd(c, -3.3, -13.4, 6.6, 7.8, 2.6, "#e8283c"); rd(c, -2.1, -12.4, 4.2, 5, 0.6, "#fff"); text(c, "7", 0, -9.8, 4.6, "#16224f");
        str(c, -3, -11.8, -5.6, -6.4, "#e8283c", 1.8, -6, -9.6); str(c, 3, -11.8, 5.6, -6.4, "#e8283c", 1.8, 6, -9.6); str(c, -5.6, -6.4, -7.6, 1, "#8d99b8", 0.45); str(c, 5.6, -6.4, 7.6, 1, "#8d99b8", 0.45);
        kr(c, 0, -15.7, 2.6, "#ffce3a"); re(c, -2.6, -16, 5.2, 0.9, "#16224f");
        c.restore();
      };
      for (let i = Z.tore.length - 1; i >= 0; i -= 1) {
        const T = Z.tore[i], d = T.y - y;
        if (d > 190) continue;
        if (d < 0 && !gemalt) fahrer();
        if (d < -16) continue;
        const s = tief(d), yy = HO + (Y0 - HO) * s, g = S.tor(i % 2), naechst = i === Z.i && !Z.aus;
        const xl = 50 + (T.x - T.w - 50) * s, xr = 50 + (T.x + T.w - 50) * s;
        if (naechst) { c.globalAlpha = 0.34; vl(c, [xl, yy, xr, yy, xr + 1.6 * s, yy + 2.6 * s, xl - 1.6 * s, yy + 2.6 * s], i % 2 ? "#1d62e0" : "#e8283c"); c.globalAlpha = 1; }
        const um = T.ok || T.aus ? 0 : 0;
        c.drawImage(g, xl - 9 * s, yy - 21 * s + um, 10 * s, 22 * s); c.drawImage(g, xr - 1 * s, yy - 21 * s, 10 * s, 22 * s);
      }
      if (!gemalt) fahrer();
      if (Z.film) { const a = 0.5 + 0.5 * Math.sin(V.z * 2.1); leg(c, S.lawine(), -15 + Math.sin(V.z * 6) * 4, 76 - a * 4); leg(c, S.lawine(), -20 - Math.sin(V.z * 4.4) * 5, 83 - a * 3); }
    },
  };

  // --- Penalty: Flutlicht, Sicht hinter dem Goalie ----------------------------------------
  BILD.goalie = {
    licht: [130, 235, 150],
    hg(c) {
      re(c, 0, 0, B, H, "#070d1c");
      const r = malWuerfel(81);
      for (let i = 0; i < 420; i += 1) { const y = 7 + r() * 21; kr(c, r() * 100, y, 0.5 + r() * 0.55, ["#26345c", "#3b2d57", "#1d4a5e", "#6b3a4c", "#58618a", "#a98f6a"][Math.floor(r() * 6)]); }
      re(c, 0, 26, B, 4.4, "#101a38"); ["#e8283c", "#ffce3a", "#2f8df0", "#fff", "#38c172"].forEach((f, i) => { rd(c, 2 + i * 20, 26.6, 17, 3.2, 0.3, f); text(c, ["RÖSTI", "GROSI-TV", "BADI", "ZÜNDER", "CHÄS"][i], 10.5 + i * 20, 28.3, 2.3, i === 1 || i === 3 ? "#101a38" : "#fff", FETT); });
      for (let i = 0; i < 9; i += 1) { const a = 30.4 + 60 * (i / 9) ** 1.7, b = 30.4 + 60 * ((i + 1) / 9) ** 1.7; re(c, 0, a, B, b - a + 0.2, i % 2 ? "#2f9a48" : "#38ad52"); }
      c.fillStyle = grad(c, 0, 30, 0, H, 0, "rgba(255,255,220,.25)", 0.5, "rgba(0,0,0,0)", 1, "rgba(0,20,10,.45)"); c.fillRect(0, 30, B, 60);
      c.beginPath(); c.moveTo(12, 90); c.lineTo(27, 41); c.lineTo(73, 41); c.lineTo(88, 90); st(c, "rgba(255,255,255,.75)", 0.7); ell(c, 50, 42.8, 1.2, 0.5, "#fff");
      for (const x of [10, 90]) { re(c, x - 0.6, 0, 1.2, 9, "#1a2340"); rd(c, x - 7, 1, 14, 6, 0.6, "#cfd8ee"); for (let i = 0; i < 8; i += 1) kr(c, x - 5.2 + (i % 4) * 3.5, 2.6 + Math.floor(i / 4) * 2.7, 1.1, "#fff"); c.fillStyle = rgrad(c, x, 4, 2, 34, 0, "rgba(235,245,255,.7)", 0.3, "rgba(200,220,255,.2)", 1, "rgba(200,220,255,0)"); c.fillRect(x - 34, -30, 68, 68); }
      // Das Netz und die Pfosten, ganz nah
      c.globalAlpha = 0.17; for (let x = 4; x < 100; x += 5.2) str(c, x, 12, x + (x - 50) * 0.1, 90, "#fff", 0.35); for (let y = 16; y < 90; y += 5.2) str(c, 4, y, 96, y, "#fff", 0.35); c.globalAlpha = 1;
      for (const s of [0, 1]) { const x = s ? 94 : 2; c.fillStyle = grad(c, x, 0, x + 4, 0, 0, "#c3cbe0", 0.4, "#fff", 1, "#8d99b8"); c.fillRect(x, 10, 4, 80); } c.fillStyle = grad(c, 0, 9, 0, 13, 0, "#fff", 1, "#9aa5c2"); c.fillRect(2, 9, 96, 4);
    },
    goalie: () => vorrat("goalie:g", 36, 36, (c) => {
      // Von hinten, die Arme gestreckt nach oben: So hechtet er.
      str(c, 15, 25, 12.6, 33, "#101a38", 3); str(c, 21, 25, 23.4, 33, "#101a38", 3); rd(c, 10, 32, 5, 3, 1.4, "#ff5a28"); rd(c, 21, 32, 5, 3, 1.4, "#ff5a28");
      rd(c, 12, 11, 12, 15, 4, "#ffd21f"); re(c, 12, 23, 12, 3.4, "#101a38"); text(c, "1", 18, 18, 8, "#101a38");
      str(c, 13.4, 13.6, 10.4, 4.4, "#ffd21f", 3.3, 9.4, 9.6); str(c, 22.6, 13.6, 25.6, 4.4, "#ffd21f", 3.3, 26.6, 9.6); rd(c, 7.6, 0.6, 5.6, 5.4, 2, "#ff5a28"); rd(c, 22.8, 0.6, 5.6, 5.4, 2, "#ff5a28");
      kr(c, 18, 9, 3.7, "#5a3418"); kr(c, 18, 10.6, 2.6, "#f0c39c"); kr(c, 18, 8.4, 3.5, "#5a3418");
    }),
    bereit: () => vorrat("goalie:b", 36, 32, (c) => {
      str(c, 15, 20, 11, 29, "#101a38", 3.1, 11.4, 24); str(c, 21, 20, 25, 29, "#101a38", 3.1, 24.6, 24); rd(c, 8, 28, 5, 3, 1.4, "#ff5a28"); rd(c, 23, 28, 5, 3, 1.4, "#ff5a28");
      rd(c, 11.6, 6.6, 12.8, 14.6, 4, "#ffd21f"); re(c, 11.6, 18, 12.8, 3.4, "#101a38"); text(c, "1", 18, 13, 8, "#101a38");
      str(c, 12.8, 9, 5.4, 12.6, "#ffd21f", 3.3, 7.4, 8); str(c, 23.2, 9, 30.6, 12.6, "#ffd21f", 3.3, 28.6, 8); rd(c, 2, 11.4, 5.4, 5.6, 2, "#ff5a28"); rd(c, 28.6, 11.4, 5.4, 5.6, 2, "#ff5a28");
      kr(c, 18, 4.6, 3.7, "#5a3418"); kr(c, 18, 6.2, 2.4, "#f0c39c"); kr(c, 18, 4, 3.5, "#5a3418");
    }),
    ball: () => vorrat("goalie:ball", 12, 12, (c) => { c.fillStyle = rgrad(c, 4.6, 4, 0, 6, 0, "#fff", 0.7, "#e6eaf4", 1, "#a9b3cc"); kr(c, 6, 6, 5.6); c.fill(); for (let i = 0; i < 5; i += 1) { const w = (i / 5) * TAU - 0.3; kr(c, 6 + Math.cos(w) * 4.1, 6 + Math.sin(w) * 4.1, 1.2, "#1a2340"); } kr(c, 6, 6, 1.6, "#1a2340"); }),
    vorher() { const S = BILD.goalie; S.goalie(); S.bereit(); S.ball(); },
    mal(c, Z, V) {
      const S = BILD.goalie, t = Z.t + (Z.aus ? V.nach : 0);
      // Der Schütze: läuft an, lehnt sich in die Ecke, schiesst.
      const an = klemm(t / Z.ts, 0, 1), vor = klemm((t - (Z.ts - Z.vorher)) / (Z.vorher * 0.7), 0, 1);
      const sx = 50 - Z.ecke * 0 + lerp(-7, -2.6, an), sy = lerp(33, 41.4, an);
      let neig = 0;
      if (vor > 0) { neig = Z.ecke * 0.55 * vor; if (Z.finte && vor < 0.55) neig = -Z.ecke * 0.42 * Math.sin(vor * Math.PI / 0.55); }
      ell(c, sx, sy + 0.5, 4, 0.8, "rgba(0,30,10,.4)");
      c.save(); c.translate(sx, sy); c.scale(0.92, 0.92);
      const lauf = an < 1 ? Math.sin(t * 15) : 0, tritt = klemm((t - Z.ts + 0.12) / 0.2, 0, 1);
      glied(c, -1.2, -7, 3.6, lauf * 0.7, 3.8, lauf * 0.6 - 0.2, "#fff", 2.1); glied(c, 1.2, -7, 3.6, tritt ? lerp(-0.7, 0.9, tritt) * (Z.ecke || 1) : -lauf * 0.7, 3.8, tritt ? lerp(-1.2, 1.2, tritt) * (Z.ecke || 1) : -lauf * 0.6, "#fff", 2.1);
      c.translate(0, -7); c.rotate(neig);
      rd(c, -3, -8.4, 6, 9, 2, "#e8283c"); str(c, -2.6, -7, -6.4, -3.6 + lauf * 2, "#e8283c", 1.9); str(c, 2.6, -7, 6.4, -3.6 - lauf * 2, "#e8283c", 1.9); kr(c, 0, -11, 2.5, "#e9b88e"); kr(c, 0, -12, 2.4, "#1a1210"); re(c, -1.6, -0.8, 3.2, 1.6, "#fff"); c.restore();
      // Der Ball
      const f = klemm((t - Z.ts) / Z.flug, 0, 1);
      const zx = 50 + Z.ecke * 29, zy = 40 + Z.hoehe * 9;
      let bx = lerp(50, zx, f), by = lerp(42.4, zy, f) - Math.sin(f * Math.PI) * 5, br = lerp(1.1, 5.4, f * f);
      // Der Goalie
      const h = Z.hecht ? klemm((t - Z.th) / 0.3, 0, 1) : 0;
      const gx = 50 + (Z.hecht || 0) * 21 * aus3(h), gy = 70 - Math.sin(h * Math.PI * 0.62) * 13;
      ell(c, gx, 86, 12, 2, "rgba(0,20,8,.45)");
      const gehalten = Z.aus > 0;
      if (gehalten) { bx = gx + Z.hecht * 13.6; by = gy - 8.6; br = 5; }
      if (!gehalten && f > 0 && f < 1) for (let i = 1; i < 4; i += 1) { c.globalAlpha = 0.2; const q = Math.max(0, f - i * 0.05); kr(c, lerp(50, zx, q), lerp(42.4, zy, q) - Math.sin(q * Math.PI) * 5, lerp(1.1, 5.4, q * q) * 0.8, "#fff"); c.globalAlpha = 1; }
      const drin = Z.aus < 0 && t > Z.ts + Z.flug;
      if (drin) { const q = t - Z.ts - Z.flug; br = 5.4 - q * 2; by += q * 60; }
      const ball = () => dreh(c, S.ball(), bx, by, t * 14, Math.max(0.1, br / 5.6));
      if (!gehalten) ball();
      if (!Z.hecht) leg(c, S.bereit(), 50 - 18 + Math.sin(t * 6) * 1.4, 56 + Math.abs(Math.sin(t * 6)) * -1); else dreh(c, S.goalie(), gx, gy, Z.hecht * lerp(0.3, 1.22, aus3(h)));
      if (gehalten) { ball(); }
    },
  };

  // --- Quizshow: Samstagabend 1987 --------------------------------------------------------------
  BILD.quiz = {
    licht: [190, 90, 255],
    hg(c, Z) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#1a0840", 0.6, "#3a0f74", 1, "#12042c"); c.fillRect(0, 0, B, H);
      for (let i = 0; i < 9; i += 1) { c.globalAlpha = 0.1; vl(c, [50, -14, i * 14 - 12, 90, i * 14 - 5, 90], i % 2 ? "#4ff0ff" : "#ff5ad0"); c.globalAlpha = 1; }
      const r = malWuerfel(91); for (let i = 0; i < 60; i += 1) kr(c, r() * 100, r() * 60, 0.15 + r() * 0.3, ["#fff", "#ffd94a", "#4ff0ff"][i % 3]);
      // Boden mit Leuchtgitter
      re(c, 0, 72, B, 18, "#0c0320"); for (let i = -8; i < 9; i += 1) str(c, 50 + i * 7, 72, 50 + i * 17, 90, i % 2 ? "#ff5ad0" : "#7d3dff", 0.3); for (let i = 0; i < 5; i += 1) str(c, 0, 72 + i * i * 1.1, 100, 72 + i * i * 1.1, "#7d3dff", 0.3);
      // Die Tafel
      for (const [x, y, w, h, f] of [[17, 13, 66, 27, "#4ff0ff"]]) { rd(c, x - 1.6, y - 1.6, w + 3.2, h + 3.2, 4, "rgba(79,240,255,.22)"); rd(c, x, y, w, h, 3, f); c.fillStyle = grad(c, 0, y, 0, y + h, 0, "#1b2f86", 1, "#0a1244"); rd(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, 2.4); c.fill(); }
      text(c, Z.frage, 50, 27.4, 17, "#fff"); text(c, Z.frage, 50, 27, 17, "#fff7c8");
      // Der Quizmaster
      str(c, 47, 79, 46, 88, "#12042c", 2.6); str(c, 53, 79, 54, 88, "#12042c", 2.6); vl(c, [43, 62, 57, 62, 56, 80, 44, 80], "#d92c9c"); for (let i = 0; i < 26; i += 1) kr(c, 44 + r() * 12, 63 + r() * 16, 0.3, "#ffd9f4"); vl(c, [48, 62, 52, 62, 50, 70], "#fff"); vl(c, [48.4, 63, 51.6, 63, 51.6, 65, 48.4, 65], "#ffd94a");
      kr(c, 50, 56.6, 4.6, "#f0c39c"); c.beginPath(); c.arc(50, 55.4, 5, Math.PI * 0.95, TAU * 1.02); c.fillStyle = "#6b3a12"; c.fill(); ell(c, 50, 51.4, 5.4, 2.4, "#6b3a12"); kr(c, 48.3, 56.4, 0.55, "#1a1020"); kr(c, 51.7, 56.4, 0.55, "#1a1020"); c.beginPath(); c.arc(50, 57.8, 1.9, 0.1, Math.PI - 0.1); c.closePath(); c.fillStyle = "#fff"; c.fill(); str(c, 47.4, 51, 45.4, 55, "#6b3a12", 1.6); str(c, 52.6, 51, 54.6, 55, "#6b3a12", 1.6);
      str(c, 44, 64, 47.4, 66, "#d92c9c", 2.4, 41.4, 69); str(c, 47.4, 66, 48.6, 61.6, "#1a1020", 0.9); kr(c, 48.7, 61, 1, "#c9ced9");
    },
    knopf: (s, an, zahl) => vorrat(`quiz:k${s}${an}${zahl}`, 40, 27, (c) => {
      const F = an === 1 ? ["#3bff9c", "#0f8f4e", "#04502a"] : an === 2 ? ["#ff5a4a", "#a8161c", "#5a0710"] : s < 0 ? ["#ffd94a", "#d98a10", "#7a3d00"] : ["#ff6ad4", "#b01e8a", "#5a0750"];
      rd(c, 0.6, 1.4, 38.8, 25, 5, "rgba(0,0,0,.4)"); rd(c, 0.6, 0.6, 38.8, 24.6, 5, F[0]); c.fillStyle = grad(c, 0, 2, 0, 24, 0, F[1], 1, F[2]); rd(c, 1.8, 1.8, 36.4, 22.2, 4); c.fill(); rd(c, 3.4, 2.8, 33.2, 7, 3, "rgba(255,255,255,.2)"); text(c, zahl, 20, 13.8, 15.5, "#fff");
    }),
    vorher(Z) { const S = BILD.quiz; S.knopf(-1, 0, String(Z.links)); S.knopf(1, 0, String(Z.rechts)); },
    mal(c, Z, V) {
      const S = BILD.quiz;
      for (let i = 0; i < 26; i += 1) { const oben = i < 13, x = 20 + (i % 13) * 5; const an = (i + Math.floor(V.z * 7)) % 3 === 0; kr(c, x, oben ? 11 : 42, 0.8, an ? "#fffbe0" : "#7a5bd0"); }
      for (const s of [-1, 1]) {
        const zahl = String(s < 0 ? Z.links : Z.rechts), gewaehlt = Z.wahl === s;
        const art = Z.aus && s === Z.recht ? 1 : gewaehlt ? 2 : 0;
        const x = s < 0 ? 1 : 59, y = 45 + (gewaehlt ? 1.2 : 0) + (Z.aus ? 0 : Math.sin(V.z * 4 + s) * 0.35);
        if (art === 1 && Math.floor(V.nach * 12) % 2) schein(c, "90,255,170", x + 20, y + 13, 28, 0.6);
        leg(c, S.knopf(s, art, zahl), x, y);
      }
      if (Z.aus > 0) konfetti(c, V.nach, 50, 40, 1.1);
    },
  };

  // --- Seiltänzer: Zirkusplakat --------------------------------------------------------------------
  BILD.seil = {
    licht: [255, 120, 80], SY: 66,
    hg(c) {
      for (let i = 0; i < 26; i += 1) { const a = Math.PI + (i / 26) * Math.PI, b = Math.PI + ((i + 1) / 26) * Math.PI; vl(c, [50, -26, 50 - Math.cos(a) * 170, -26 - Math.sin(a) * 170, 50 - Math.cos(b) * 170, -26 - Math.sin(b) * 170], i % 2 ? "#c42b2b" : "#f3dfb6"); }
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "rgba(60,8,20,.15)", 0.55, "rgba(70,8,24,.55)", 1, "rgba(30,2,14,.95)"); c.fillRect(0, 0, B, H);
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(100, 0); c.scale(-1, 1); } c.globalAlpha = 0.2; vl(c, [-4, -4, 4, -8, 74, 80, 30, 84], "#fff4cf"); c.globalAlpha = 1; c.restore(); }
      for (let i = 0; i < 9; i += 1) { const x = i * 12.5; vl(c, [x - 6.3, -1, x + 6.3, -1, x, 9], i % 2 ? "#f2b632" : "#1f6f78"); kr(c, x, 9.4, 1, "#f2b632"); }
      const r = malWuerfel(101); for (let q = 0; q < 3; q += 1) for (let i = 0; i < 20; i += 1) { const x = i * 5.4 + (q % 2) * 2.7 - 1, y = 80 + q * 4 + r(); kr(c, x, y, 2, ["#3b0a1c", "#2a0614", "#1b030c"][q]); re(c, x - 2.4, y + 1.6, 4.8, 6, ["#3b0a1c", "#2a0614", "#1b030c"][q]); }
      for (const x of [3, 97]) { re(c, x - 1.6, 58, 3.2, 40, "#7a3d12"); re(c, x - 1.6, 58, 1, 40, "#c98a3a"); re(c, x - 5, 64.6, 10, 1.6, "#f2b632"); }
    },
    taenzer: () => vorrat("seil:t", 78, 40, (c) => {
      // Füsse bei (39, 37)
      str(c, 38.4, 25, 38.8, 36.4, "#f3dfb6", 2.4, 36.8, 31); str(c, 39.8, 25, 40.6, 36.4, "#fff3d6", 2.4, 42, 31); rd(c, 36.6, 35.8, 5.6, 1.4, 0.7, "#c42b2b");
      vl(c, [33, 26, 46, 26, 43.6, 21, 35.4, 21], "#1f6f78"); vl(c, [32, 27, 35, 24, 38, 27, 41, 24, 44, 27, 47, 25, 45, 22, 34, 22], "#2f97a0");
      vl(c, [35.6, 22, 43.6, 22, 42.6, 13.4, 36.6, 13.4], "#c42b2b"); for (let i = 0; i < 3; i += 1) kr(c, 39.6, 15.4 + i * 2.2, 0.45, "#f2b632");
      str(c, 36.6, 14.6, 30, 18.6, "#f0c39c", 1.7, 32.6, 14.4); str(c, 42.6, 14.6, 49, 18.6, "#f0c39c", 1.7, 46.6, 14.4);
      kr(c, 39.6, 9.4, 3, "#f0c39c"); c.beginPath(); c.arc(39.6, 8.8, 3.2, Math.PI, TAU); c.fillStyle = "#2a0a14"; c.fill(); kr(c, 39.6, 4.6, 1.7, "#2a0a14"); vl(c, [38, 5.4, 41.2, 5.4, 39.6, 1.4], "#f2b632"); kr(c, 38.4, 9.8, 0.4, "#2a0a14"); kr(c, 40.8, 9.8, 0.4, "#2a0a14"); str(c, 38.8, 11, 40.4, 11, "#c42b2b", 0.5);
      str(c, 2, 20.4, 76, 20.4, "#5a2d0c", 1.3); str(c, 2, 20, 76, 20, "#f2b632", 0.7); for (const x of [2.4, 75.6]) { kr(c, x, 20.4, 2.2, "#c42b2b"); kr(c, x - 0.6, 19.8, 0.8, "#ff8a7a"); }
    }),
    vorher() { BILD.seil.taenzer(); },
    mal(c, Z, V) {
      const S = BILD.seil, SY = S.SY, w = Z.w;
      // Das Seil hängt unter dem Tänzer durch
      c.beginPath(); c.moveTo(0, SY - 0.6); c.quadraticCurveTo(50, SY + 3.6, 100, SY - 0.6); st(c, "#2a0a14", 1.7); c.beginPath(); c.moveTo(0, SY - 1); c.quadraticCurveTo(50, SY + 3.2, 100, SY - 1); st(c, "#f3dfb6", 0.9);
      schein(c, "255,240,200", 50, 46, 34, 0.45);
      let rot = w, y = SY + 1.2, x = 50;
      if (Z.aus < 0) { const t = V.nach; rot = w + Math.sign(w) * t * 3; x += Math.sign(w) * t * 26; y += t * t * 110; }
      if (Z.aus > 0) { y -= Math.abs(Math.sin(V.nach * 9)) * 3; rot = w * (1 - weich(V.nach * 4)); }
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(0.96, 0.96); c.drawImage(S.taenzer(), -39, -37, 78, 40); c.restore();
      // Wie nah am Fallen: der Bogen über dem Kopf
      if (!Z.aus) {
        const g = KANAL.seil.GRENZE;
        c.beginPath(); c.arc(50, SY, 47, -Math.PI / 2 - g, -Math.PI / 2 + g); st(c, "rgba(255,244,207,.5)", 0.8, "butt");
        for (const s of [-1, 1]) { c.beginPath(); c.arc(50, SY, 47, -Math.PI / 2 + s * g - 0.05, -Math.PI / 2 + s * g + 0.05); st(c, "#ff4a3a", 3, "butt"); }
        const q = -Math.PI / 2 + w; kr(c, 50 + Math.cos(q) * 47, SY + Math.sin(q) * 47, 2, Math.abs(w) > g * 0.55 ? "#ff4a3a" : "#ffd94a");
      }
      for (const b of Z.boeen || []) { const t = Z.t - b.t; if (t > -0.25 && t < 0.35) { const s = Math.sign(b.a); for (let i = 0; i < 5; i += 1) { const q = (t + 0.25) * 170 - i * 9; c.globalAlpha = 0.7; str(c, 50 + s * (q - 60), 26 + i * 7, 50 + s * (q - 42), 26 + i * 7, "#fff", 0.7); c.globalAlpha = 1; } } }
    },
  };

  // --- Holzfäller: Holzschnitt ------------------------------------------------------------------------
  BILD.holz = {
    licht: [235, 215, 180],
    hg(c) {
      re(c, 0, 0, B, H, "#efe2c6");
      const r = malWuerfel(111), N = "#1a1512";
      // Himmel aus Schnittlinien, die um die Sonne laufen
      kr(c, 50, 20, 9, "#d93a22"); for (let i = 0; i < 15; i += 1) { c.beginPath(); c.arc(50, 20, 11.4 + i * 3.4, 0, TAU); c.setLineDash([3 + r() * 9, 0.8 + r() * 1.6]); st(c, N, 0.35 + i * 0.05, "butt"); } c.setLineDash([]);
      vl(c, [0, 62, 0, 42, 12, 33, 24, 44, 33, 36, 46, 48, 60, 38, 72, 46, 84, 34, 100, 45, 100, 62], "#efe2c6"); vl(c, [0, 62, 0, 44, 12, 35, 24, 46, 33, 38, 46, 50, 60, 40, 72, 48, 84, 36, 100, 47, 100, 62], N);
      for (let i = 0; i < 46; i += 1) { const x = r() * 100, y = 47 + r() * 12; str(c, x, y, x + 2 + r() * 3, y + 3 + r() * 3, "#efe2c6", 0.4); }
      for (let i = 0; i < 17; i += 1) { const x = i * 6.4 - 2 + r() * 2, y = 68 + r() * 3, h = 15 + r() * 11; for (let q = 0; q < 5; q += 1) vl(c, [x - (q + 1) * 0.9, y - h + (q + 1) * h * 0.2, x, y - h + q * h * 0.17, x + (q + 1) * 0.9, y - h + (q + 1) * h * 0.2], N); for (let q = 1; q < 5; q += 1) str(c, x - q * 0.7, y - h + q * h * 0.2 + 0.4, x + q * 0.3, y - h + q * h * 0.18, "#efe2c6", 0.35); }
      re(c, 0, 69, B, 21, N); for (let i = 0; i < 90; i += 1) { const x = r() * 100, y = 70 + r() * 19; str(c, x, y, x + 2 + r() * 7, y - 0.3, "#efe2c6", 0.25 + r() * 0.35); }
      // Der Bock
      str(c, 30, 88, 42, 64, N, 3.4); str(c, 70, 88, 58, 64, N, 3.4); str(c, 30.4, 88, 42, 65, "#efe2c6", 0.6); str(c, 69.6, 88, 58, 65, "#efe2c6", 0.6);
    },
    stamm: (n) => vorrat(`holz:stamm${n}`, 52, 52, (c) => {
      const x = 26, y = 26, N = "#1a1512", r = malWuerfel(113 + n);
      c.beginPath(); for (let i = 0; i <= 60; i += 1) { const w = (i / 60) * TAU, q = 25 + Math.sin(w * 7) * 0.4 + r() * 0.5; c.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); } c.closePath(); c.fillStyle = N; c.fill();
      kr(c, x, y, 21.6, "#f7ecd3"); for (let q = 2.2; q < 21; q += 1.9) { c.beginPath(); for (let i = 0; i <= 50; i += 1) { const w = (i / 50) * TAU, z = q + Math.sin(w * 3 + n) * 0.5 + Math.sin(w * 5) * 0.25; c.lineTo(x + 1.6 * (1 - q / 21) + Math.cos(w) * z, y - 1 * (1 - q / 21) + Math.sin(w) * z); } c.closePath(); st(c, N, 0.35 + (q % 3.8 < 1.9 ? 0.4 : 0)); }
      str(c, x + 1, y - 1, x + 15, y - 14, N, 0.5); str(c, x + 1, y - 1, x - 17, y - 9, N, 0.45); str(c, x, y, x + 4, y + 20, N, 0.4);
    }),
    blatt: () => vorrat("holz:blatt", 96, 14, (c) => {
      const N = "#1a1512"; c.beginPath(); c.moveTo(8, 3); c.quadraticCurveTo(48, 0.5, 88, 3); c.lineTo(88, 7); for (let x = 88; x > 8; x -= 2.5) { c.lineTo(x - 1.25, 10.4); c.lineTo(x - 2.5, 7.4); } c.closePath(); c.fillStyle = "#d93a22"; c.fill(); st(c, N, 0.8); str(c, 12, 4.6, 84, 4.6, "#f7ecd3", 0.5);
      rd(c, 3, 0.4, 3.6, 13, 1.4, N); rd(c, 89.4, 0.4, 3.6, 13, 1.4, N);
    }),
    mann: (s) => vorrat(`holz:mann${s}`, 26, 46, (c) => {
      c.save(); if (s) { c.translate(26, 0); c.scale(-1, 1); } const N = "#1a1512", P = "#efe2c6";
      str(c, 8, 28, 5, 44, N, 5, 6, 36); str(c, 11, 28, 15, 44, N, 5, 15, 35); rd(c, 1.6, 42, 8, 4, 1.4, N); rd(c, 12, 42, 9, 4, 1.4, N);
      vl(c, [4, 30, 15, 30, 16, 13, 9, 10, 3, 15], "#d93a22"); for (let i = 0; i < 4; i += 1) { str(c, 4, 14 + i * 4.4, 15.6, 14 + i * 4.4, N, 0.7); str(c, 5 + i * 3.2, 12.6, 5 + i * 3, 30, N, 0.7); } str(c, 6, 13, 5.6, 30, N, 0.9); str(c, 12.6, 13, 13, 30, N, 0.9);
      kr(c, 11.4, 6.6, 4.2, P); vl(c, [8, 7.6, 16, 7.4, 14.6, 15, 9.6, 14.4], N); for (let i = 0; i < 3; i += 1) str(c, 10 + i * 1.8, 9.4, 10.6 + i * 1.6, 13, P, 0.3); re(c, 6.8, 1.4, 9, 3.4, "#d93a22"); re(c, 6.8, 4.2, 9.4, 1.1, N); kr(c, 13.4, 6.2, 0.5, N);
      str(c, 10, 14.6, 24, 21, N, 4.6, 16, 21); str(c, 10, 14.6, 24, 21, "#d93a22", 3.2, 16, 21); kr(c, 24, 21, 1.9, P); c.restore();
    }),
    vorher(Z) { const S = BILD.holz; S.stamm(Math.floor(Z.ringe * 3)); S.blatt(); S.mann(0); S.mann(1); },
    mal(c, Z, V) {
      const S = BILD.holz, x = 50, y = 46, R = 24, n = Math.floor(Z.ringe * 3);
      const q = klemm(Z.tief / Z.soll, 0, 1), sy = lerp(y - R - 1, y + R - 2, q), k = S.stamm(n);
      if (Z.aus > 0) {
        // Durch: Die zwei Hälften kippen auseinander
        const t = V.nach, u = k.width / 52;
        for (const s of [-1, 1]) { c.save(); c.translate(x + s * (3 + t * 46), y + t * t * 60); c.rotate(s * t * 1.7); c.drawImage(k, s < 0 ? 0 : 26 * u, 0, 26 * u, 52 * u, s < 0 ? -26 : 0, -26, 26, 52); c.restore(); }
      } else {
        leg(c, k, x - 26, y - 26);
        if (q > 0) { re(c, x - 1.1, y - R - 2, 2.2, sy - y + R + 3, "#1a1512"); re(c, x - 0.5, y - R - 2, 1, sy - y + R + 2, "#efe2c6"); }
        // Bis hierhin noch
        c.setLineDash([1.6, 1.6]); str(c, x, sy + 5, x, y + R - 2, "#d93a22", 0.9); c.setLineDash([]);
      }
      const zug = Z.zug, by = Z.aus > 0 ? y + R + 1 : sy;
      leg(c, S.mann(0), -4 + zug * 0.7, 42); leg(c, S.mann(1), 78 + zug * 0.7, 42);
      c.save(); c.translate(x + zug, by); c.rotate(zug * 0.004); c.scale(0.68, 1); leg(c, S.blatt(), -48, -9); c.restore();
      // Späne
      const an = Z.ri && !Z.aus ? 1 : Z.aus > 0 ? 1 - V.nach * 2 : 0;
      if (an > 0 && Z.tief > 0) for (let i = 0; i < 14; i += 1) { const t = (V.z * 2.3 + i * 0.0714) % 1, s = i % 2 ? 1 : -1; const px = x + s * (2 + t * (8 + i)), py = by + 1 + t * t * 30 - t * 7; re(c, px, py, 1.1, 0.7, i % 3 ? "#1a1512" : "#d93a22"); }
    },
  };

  // --- Fallschirm: Dokumentarfilm aus der Luft ---------------------------------------------------------------
  BILD.schirm = {
    licht: [130, 215, 160],
    hg() {}, eigen: true,
    land: () => vorrat("schirm:land", 130, 117, (c) => {
      const r = malWuerfel(121), F = ["#8fb84f", "#6fa545", "#c9b85a", "#a7c763", "#5b8f3f", "#dcc873", "#7fae5a", "#b58f4e"];
      re(c, 0, 0, 130, 117, "#6fa545");
      // Felder: ein verdrehtes Gitter, jedes mit eigenen Furchen
      c.save(); c.translate(65, 58); c.rotate(0.22);
      for (let y = -90; y < 90;) { const h = 9 + r() * 9; for (let x = -100; x < 100;) { const w = 8 + r() * 17; const f = F[Math.floor(r() * F.length)]; re(c, x, y, w - 0.5, h - 0.5, f); c.globalAlpha = 0.16; if (r() < 0.6) for (let q = 1; q < (r() < 0.5 ? w : h); q += 1.3) { if (r() < 0.02) break; if (w > h) re(c, x, y + (q % h), w - 0.5, 0.45, "#22400f"); else re(c, x + (q % w), y, 0.45, h - 0.5, "#22400f"); } c.globalAlpha = 1; x += w; } y += h; }
      c.restore();
      for (let i = 0; i < 9; i += 1) { const x = r() * 130, y = r() * 117; for (let q = 0; q < 26; q += 1) { const a = r() * TAU, d = r() * 7; kr(c, x + Math.cos(a) * d + 0.3, y + Math.sin(a) * d * 0.8 + 0.4, 1.2, "#1c3d1a"); kr(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 1.1, q % 3 ? "#2f6330" : "#3f7a3a"); } }
      c.beginPath(); c.moveTo(-5, 26); c.bezierCurveTo(30, 12, 32, 62, 60, 66); c.bezierCurveTo(92, 72, 90, 104, 136, 98); st(c, "#d8cfa0", 5.4); st(c, "#3f8fb8", 4.2); c.beginPath(); c.moveTo(-5, 25.4); c.bezierCurveTo(30, 11.4, 32, 61.4, 60, 65.4); st(c, "#7cc3dd", 0.8);
      c.beginPath(); c.moveTo(20, -4); c.bezierCurveTo(44, 40, 76, 30, 82, 60); c.bezierCurveTo(88, 90, 60, 100, 62, 124); st(c, "#efe6d0", 1.5); st(c, "#8a8276", 0.8);
      // Der Bauernhof und das Zielkreuz
      for (const [x, y, w, h, f] of [[72, 40, 8, 5, "#b4412c"], [82, 44, 5, 8, "#8f3323"], [73, 48, 5, 4, "#c9583c"]]) { re(c, x + 0.6, y + 0.8, w, h, "rgba(20,40,10,.5)"); re(c, x, y, w, h / 2, f); re(c, x, y + h / 2, w, h / 2, "#7a2a1c"); }
      kr(c, 62, 54, 5.4, "#f7f3e2"); kr(c, 62, 54, 3.8, "#e4382c"); kr(c, 62, 54, 2, "#f7f3e2");
    }, 0.8),
    wolke: () => vorrat("schirm:wolke", 40, 26, (c) => { const r = malWuerfel(127); for (let i = 0; i < 24; i += 1) { const x = 9 + r() * 22, y = 8 + r() * 10, q = 4 + r() * 5; c.fillStyle = rgrad(c, x, y, 0, q, 0, "rgba(255,255,255,.62)", 0.6, "rgba(255,255,255,.34)", 1, "rgba(255,255,255,0)"); c.fillRect(x - q, y - q, 2 * q, 2 * q); } }, 0.6),
    springer: () => vorrat("schirm:s", 34, 34, (c) => {
      const O = "#ff6a1f", D = "#b83c08";
      str(c, 15, 21, 8, 30, D, 3.6, 9.6, 24); str(c, 19, 21, 26, 30, D, 3.6, 24.4, 24); rd(c, 5.4, 28, 4.4, 4.6, 1.4, "#26211f"); rd(c, 24.2, 28, 4.4, 4.6, 1.4, "#26211f");
      str(c, 13.6, 13, 7, 4.6, O, 3.2, 6.6, 11.4); str(c, 20.4, 13, 27, 4.6, O, 3.2, 27.4, 11.4); kr(c, 7, 3.8, 1.6, "#f0c39c"); kr(c, 27, 3.8, 1.6, "#f0c39c");
      rd(c, 12, 10, 10, 13.4, 3.6, O); rd(c, 13, 11.6, 8, 9.6, 1.6, "#2456a8"); rd(c, 14, 12.6, 6, 3, 0.7, "#4f86dd"); str(c, 13.4, 21, 20.6, 21, "#ffd21f", 0.8); kr(c, 17, 7, 3.7, "#f4f6fa"); kr(c, 17, 7, 2.7, "#e4382c"); re(c, 14.2, 5, 5.6, 1.5, "#26211f");
    }),
    kappe: () => vorrat("schirm:kappe", 74, 74, (c) => {
      const F = ["#e4382c", "#fff4d6", "#ffb21f", "#fff4d6"]; kr(c, 38, 39, 34, "rgba(10,30,10,.35)");
      for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU; c.beginPath(); c.moveTo(37, 37); c.lineTo(37 + Math.cos(a) * 34, 37 + Math.sin(a) * 34); c.quadraticCurveTo(37 + Math.cos((a + b) / 2) * 37, 37 + Math.sin((a + b) / 2) * 37, 37 + Math.cos(b) * 34, 37 + Math.sin(b) * 34); c.closePath(); c.fillStyle = F[i % 4]; c.fill(); st(c, "rgba(90,20,0,.35)", 0.35); }
      c.fillStyle = rgrad(c, 29, 27, 2, 42, 0, "rgba(255,255,255,.5)", 0.5, "rgba(255,255,255,0)", 1, "rgba(60,10,0,.35)"); kr(c, 37, 37, 35); c.fill(); kr(c, 37, 37, 3, "#5a1408");
    }),
    vorher() { const S = BILD.schirm; S.land(); S.wolke(); S.springer(); S.kappe(); },
    mal(c, Z, V) {
      const S = BILD.schirm, ende = Z.t0 + Z.fenster;
      const zt = Z.t + (Z.aus > 0 ? V.nach * 0.1 : Z.aus < 0 ? V.nach * 0.8 : 0), q = zt / ende;
      // Die Erde kommt näher
      const m = 1.16 * Math.exp(Math.min(1.35, q) * 1.02), w = zt * 0.06 + 0.15, k = S.land();
      c.save(); c.translate(48, 45); c.rotate(w); c.scale(m, m); c.drawImage(k, -62, -54, 130, 117); c.restore();
      const wk = S.wolke();
      for (let i = 0; i < Z.wolken.length; i += 1) { const o = Z.wolken[i], t = ((o[1] + zt * 0.55 * o[2]) % 1), g = 0.5 + t * t * 4.4; c.globalAlpha = Math.min(1, t * 4) * (1 - t) * 1.2 * (1 - klemm(q - 0.5, 0, 0.5)); if (c.globalAlpha > 0.02) c.drawImage(wk, 48 + (o[0] - 50) * g * 0.7 - 20 * g, 45 + ((o[0] * 7) % 60 - 30) * g * 0.8 - 13 * g, 40 * g, 26 * g); c.globalAlpha = 1; }
      // Der Springer
      const zit = Z.aus ? 0 : 0.35;
      const auf = Z.aus > 0 ? federn(V.nach / 0.34) : 0;
      const sx = 46 + Math.sin(V.z * 31) * zit, sy = 47 + Math.sin(V.z * 27) * zit, g = 1.05 - auf * 0.35;
      if (Z.aus < 0 && Z.grund === "zu spät gezogen") { const t = V.nach; if (t < 0.22) dreh(c, S.springer(), sx, sy, 0, g * (1 - t * 3.4)); else { for (let i = 0; i < 14; i += 1) { const a = i * 0.449, d = (t - 0.2) * 60; kr(c, 48 + Math.cos(a) * d, 47 + Math.sin(a) * d, Math.max(0.2, 5 - t * 4), i % 2 ? "#b59a5c" : "#e6d8a8"); } kr(c, 48, 47, 5, "#4a3a1a"); } } else {
        dreh(c, S.springer(), sx, sy, Math.sin(V.z * 3) * 0.06, g);
        if (auf) dreh(c, S.kappe(), sx, sy - 1, 0.1, auf * 0.95); else if (Z.aus < 0) dreh(c, S.kappe(), sx, sy, V.nach, 0.26, 0.4);
      }
      // Der Höhenmesser: grün ist gut, rot ist zu spät
      const x = 84, y0 = 15, h = 64, yv = (t) => y0 + h * klemm(t / ende, 0, 1.06);
      rd(c, x - 1.6, y0 - 3, 14, h + 9, 2, "rgba(12,20,16,.78)"); re(c, x, y0, 6.6, h, "#39443e"); re(c, x, yv(Z.t0), 6.6, yv(ende) - yv(Z.t0), "#34e07a"); re(c, x, y0 + h, 6.6, 4, "#ff3b2f");
      for (let i = 0; i < 9; i += 1) re(c, x + 7.4, y0 + i * 8, i % 2 ? 2 : 3.4, 0.5, "#dfe8e0");
      const ny = yv(Z.t); vl(c, [x - 4, ny - 2.4, x + 1.2, ny, x - 4, ny + 2.4], "#fff"); re(c, x, ny - 0.5, 6.6, 1, "#fff");
      if (Z.t > Z.t0 && !Z.aus && Math.floor(V.z * 12) % 2) { rd(c, x - 1.6, y0 - 3, 14, h + 9, 2); st(c, "#34e07a", 1.2); }
      rd(c, 5, 70, 27, 8.6, 1.4, "rgba(12,20,16,.78)"); text(c, `${Math.max(0, Math.round((Z.hoch * (1 - Math.min(1, Z.t / (ende * 1.02)))) / 10) * 10)} m`, 18.5, 74.6, 5.4, "#fff", TIPP, "center", 700);
    },
  };

  // --- Kochsendung: die Rösti in der Pfanne ------------------------------------------------
  BILD.roesti = {
    licht: [255, 190, 110], X: 44, Y: 49, R: 26,
    hg(c) {
      // Kachelwand, Herdplatte, Tuch
      re(c, 0, 0, B, H, "#dfe9e2"); const r = malWuerfel(131);
      for (let y = 0; y < 90; y += 11) for (let x = 0; x < 100; x += 11) { rd(c, x + 0.4, y + 0.4, 10.2, 10.2, 0.8, ["#f4f7f0", "#eaf2ea", "#f8f5e6"][Math.floor(r() * 3)]); if (r() < 0.16) { kr(c, x + 5.5, y + 5.5, 2.6, "#e88a3a"); kr(c, x + 5.5, y + 5.5, 1.2, "#f4f7f0"); for (let i = 0; i < 4; i += 1) kr(c, x + 5.5 + Math.cos(i * 1.571) * 2.6, y + 5.5 + Math.sin(i * 1.571) * 2.6, 1.1, "#3f8f7d"); } }
      c.fillStyle = grad(c, 0, 8, 0, 90, 0, "#4a4d55", 0.5, "#2c2e34", 1, "#17181c"); rd(c, 3, 10, 82, 90, 4); c.fill(); rd(c, 4, 11, 80, 1, 0.5, "rgba(255,255,255,.35)");
      for (let i = 0; i < 4; i += 1) { const w = i * Math.PI / 2 + 0.785; str(c, 44 + Math.cos(w) * 20, 49 + Math.sin(w) * 20, 44 + Math.cos(w) * 37, 49 + Math.sin(w) * 37, "#0a0b0d", 3.2); str(c, 44 + Math.cos(w) * 20, 48.4 + Math.sin(w) * 20, 44 + Math.cos(w) * 37, 48.4 + Math.sin(w) * 37, "#5a5e68", 0.7); }
      c.fillStyle = rgrad(c, 44, 50, 26, 40, 0, "rgba(60,140,255,.75)", 0.35, "rgba(50,110,255,.3)", 1, "rgba(30,80,255,0)"); c.fillRect(0, 6, 90, 90);
    },
    pfanne: () => vorrat("roesti:pfanne", 74, 70, (c) => {
      // Mitte bei (33, 33)
      c.save(); c.translate(33, 33); c.rotate(0.72); rd(c, 26, -3.4, 24, 6.8, 3, "#15161a"); rd(c, 27, -2.8, 21, 1.6, 0.8, "#4b4f58"); kr(c, 46, 0, 1.4, "#2c2e34"); c.restore();
      kr(c, 34, 35, 31.4, "rgba(0,0,0,.45)"); c.fillStyle = grad(c, 8, 6, 58, 60, 0, "#6a6e78", 0.4, "#24262b", 1, "#0b0c0e"); kr(c, 33, 33, 31); c.fill(); c.fillStyle = rgrad(c, 30, 30, 6, 30, 0, "#3b3530", 0.75, "#26231f", 1, "#131210"); kr(c, 33, 33, 28); c.fill();
      c.beginPath(); c.arc(33, 33, 29.6, Math.PI * 1.02, Math.PI * 1.6); st(c, "rgba(255,255,255,.42)", 0.9);
      c.fillStyle = rgrad(c, 24, 24, 0, 16, 0, "rgba(255,226,140,.3)", 1, "rgba(255,226,140,0)"); kr(c, 33, 33, 27.6); c.fill();
    }),
    // Vier Bräunungen derselben Rösti, dazwischen wird überblendet.
    roesti: (n) => vorrat(`roesti:r${n}`, 54, 54, (c) => {
      const F = [["#efdc9a", "#f8edbf", "#d9bf70", "#c8aa58"], ["#e9b344", "#f6cf6e", "#c98a22", "#a86a14"], ["#c06a1c", "#de8f35", "#8f4710", "#5f2c08"], ["#3a2012", "#55301a", "#1f0f08", "#0d0604"]][n];
      const r = malWuerfel(137);
      c.beginPath(); for (let i = 0; i <= 80; i += 1) { const w = (i / 80) * TAU, q = 23.6 + Math.sin(w * 9) * 0.5 + r() * 1.1; c.lineTo(27 + Math.cos(w) * q, 27 + Math.sin(w) * q); } c.closePath(); c.fillStyle = F[3]; c.fill();
      kr(c, 27, 26.4, 22.6, F[0]);
      for (let i = 0; i < 420; i += 1) { const w = r() * TAU, d = Math.sqrt(r()) * 21.6, a = r() * Math.PI, l = 1.6 + r() * 2.6, x = 27 + Math.cos(w) * d, y = 26.4 + Math.sin(w) * d; const f = r(); str(c, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, f < 0.36 ? F[1] : f < 0.72 ? F[2] : d > 17 ? F[3] : F[0], 0.75); }
      c.fillStyle = rgrad(c, 19, 17, 2, 30, 0, "rgba(255,246,210,.38)", 0.55, "rgba(255,240,200,0)", 1, "rgba(50,20,0,.4)"); kr(c, 27, 26.4, 23); c.fill();
    }),
    dampf: () => vorrat("roesti:dampf", 20, 20, (c) => { c.fillStyle = rgrad(c, 10, 10, 0, 10, 0, "rgba(255,255,255,.5)", 0.5, "rgba(255,255,255,.2)", 1, "rgba(255,255,255,0)"); c.fillRect(0, 0, 20, 20); }, 0.4),
    vorher() { const S = BILD.roesti; S.pfanne(); for (let i = 0; i < 4; i += 1) S.roesti(i); S.dampf(); },
    // Von roh (0) über goldbraun (1) bis verbrannt (1,35)
    scheibe(c, x, y, b, sx, sy, rot) {
      const S = BILD.roesti, k = b < 1 ? b : 1 + (b - 1) * 4.4, i = Math.min(2, Math.floor(k)), q = klemm(k - i, 0, 1);
      dreh(c, S.roesti(i), x, y, rot, sx, sy); if (q > 0.02) { c.globalAlpha = q; dreh(c, S.roesti(i + 1), x, y, rot, sx, sy); c.globalAlpha = 1; }
    },
    mal(c, Z, V) {
      const S = BILD.roesti, X = S.X, Y = S.Y, stark = Z.flamme > 1;
      for (let i = 0; i < 28; i += 1) { const w = (i / 28) * TAU, l = (stark ? 7.5 : 4) + Math.sin(V.z * 23 + i * 2.1) * 1.3; c.save(); c.translate(X + Math.cos(w) * 30.4, Y + Math.sin(w) * 30.4); c.rotate(w); vl(c, [0, -1.8, l, 0, 0, 1.8], stark ? "#ffb13a" : "#4fa3ff"); vl(c, [0, -1, l * 0.55, 0, 0, 1], "#dff0ff"); c.restore(); }
      leg(c, S.pfanne(), X - 33, Y - 33);
      const zit = Z.aus ? 0 : 0.3;
      const flug = Z.aus && Z.flug >= 0;
      if (!flug) {
        for (let i = 0; i < 16; i += 1) { const t = (V.z * (1.6 + (i % 5) * 0.3) + i * 0.37) % 1, w = i * 2.4 + Math.floor(V.z * 1.6 + i * 0.37) * 1.3; c.globalAlpha = 1 - t; kr(c, X + Math.cos(w) * 25.2, Y + Math.sin(w) * 25.2, 0.5 + t * 1.3); st(c, "#ffe9a8", 0.4); c.globalAlpha = 1; }
        S.scheibe(c, X + Math.sin(V.z * 41) * zit, Y + Math.cos(V.z * 37) * zit, Z.braun, 0.98, 0.98, 0.3);
        if (Z.aus < 0) for (let i = 0; i < 5; i += 1) { c.globalAlpha = 0.8; c.fillStyle = "#26211f"; schein(c, "30,26,24", X - 12 + i * 6, Y - 6 - V.nach * 40 - i * 4, 14 + V.nach * 16, 0.8); }
      } else {
        const t = V.nach / 0.42, y = Y - Math.sin(Math.min(1, t) * Math.PI) * 30, dr = Math.cos(Math.min(1, t) * Math.PI);
        ell(c, X, Y, 20 - 6 * Math.sin(Math.min(1, t) * Math.PI), 19, "rgba(0,0,0,.35)");
        S.scheibe(c, X, y, dr > 0 ? 0.1 : Z.braun, 1 + (Y - y) * 0.006, Math.max(0.06, Math.abs(dr)), 0.3);
      }
      // Dampf
      const dk = S.dampf(); for (let i = 0; i < 6; i += 1) { const t = (V.z * 0.7 + i / 6) % 1; c.globalAlpha = Math.sin(t * Math.PI) * 0.8 * klemm(Z.braun * 1.6, 0, 1); const g = 9 + t * 15; c.drawImage(dk, X - 16 + i * 6 + Math.sin(V.z * 2 + i) * 3 - g / 2, Y - 2 - t * 40 - g / 2, g, g); c.globalAlpha = 1; }
      // Die Bräunungstafel: Der Zeiger steigt, golden ist die Mitte.
      const x = 88, y0 = 80, h = 62, v = (b) => y0 - klemm(b / 1.32, 0, 1) * h;
      rd(c, x - 2, y0 - h - 3, 11, h + 6, 2, "#fff8e6"); rd(c, x - 1.2, y0 - h - 2.2, 9.4, h + 4.4, 1.4, "#b98336");
      re(c, x, y0 - h, 7, h, "#3a2012"); re(c, x, v(1 - Z.tol), 7, y0 - v(1 - Z.tol), "#f3e2a4"); re(c, x, v(0.5), 7, v(0.0) - v(0.5), "#f8f0cd"); re(c, x, v(1 + Z.tol), 7, v(1 - Z.tol) - v(1 + Z.tol), "#ffb21f"); re(c, x, v(1) - 0.5, 7, 1, "#fff6c9");
      const n = v(Z.braun); vl(c, [x - 5.4, n - 2.8, x + 0.8, n, x - 5.4, n + 2.8], "#d9301f"); re(c, x, n - 0.45, 7, 0.9, "#d9301f");
      if (Math.abs(Z.braun - 1) < Z.tol && !Z.aus) { rd(c, x - 2, y0 - h - 3, 11, h + 6, 2); st(c, "#ff7a1f", 1.3); }
    },
  };

  // --- Wetterbericht: Computergrafik von 1992 ----------------------------------------------------
  const SCHWEIZ = [6, 57, 9, 50, 14, 47, 17, 41, 24, 36, 27, 30, 34, 27, 38, 22, 45, 24, 47, 20, 53, 18, 57, 21, 63, 20, 70, 23, 75, 27, 74, 34, 78, 39, 86, 39, 90, 43, 87, 49, 83, 48, 81, 53, 76, 52, 73, 58, 70, 55, 66, 58, 66, 66, 62, 70, 59, 63, 55, 60, 52, 55, 46, 60, 42, 66, 35, 69, 27, 66, 22, 58, 17, 56, 12, 60];
  BILD.wetter = {
    licht: [90, 170, 255],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#0d2f8c", 0.6, "#1b63c9", 1, "#0a2466"); c.fillRect(0, 0, B, H);
      for (let i = 0; i < 12; i += 1) { re(c, 0, i * 8, B, 0.25, "rgba(255,255,255,.12)"); re(c, i * 9, 0, 0.25, H, "rgba(255,255,255,.12)"); }
      for (let i = 5; i > 0; i -= 1) { c.save(); c.translate(i * 0.45, i * 0.6); vl(c, SCHWEIZ, i === 5 ? "rgba(0,10,50,.5)" : "#1f6b2c"); c.restore(); }
      c.fillStyle = grad(c, 0, 18, 0, 70, 0, "#7bd35a", 0.55, "#4fae45", 1, "#2f8a4a"); vl(c, SCHWEIZ); c.fill(); st(c, "#c9f5a0", 0.6);
      // Berge und Seen, grob gerastert
      c.save(); vl(c, SCHWEIZ); c.clip(); const r = malWuerfel(141); for (let i = 0; i < 60; i += 1) { const x = 24 + r() * 62, y = 46 + r() * 20 - Math.abs(x - 50) * 0.08, h = 2 + r() * 3; vl(c, [x - h, y, x, y - h * 1.5, x + h, y], "#7d8f6a"); vl(c, [x - h * 0.4, y - h * 0.9, x, y - h * 1.5, x + h * 0.4, y - h * 0.9], "#fff"); } ell(c, 13, 57, 6, 1.6, "#3a9bf0", -0.4); ell(c, 60, 25, 3.6, 0.9, "#3a9bf0", 0.4); ell(c, 48, 38, 2.6, 1, "#3a9bf0", 0.6); c.restore();
      for (const [n, x, y] of [["Basel", 33, 25], ["Zürich", 57, 29], ["Bern", 37, 43], ["Genf", 10, 63], ["Chur", 76, 44], ["Lugano", 64, 73]]) { re(c, x - 0.8, y - 0.8, 1.6, 1.6, "#ffe14a"); text(c, n, x + 1.8, y + 0.2, 3, "#fff", NORMAL, "left", 800); }
      re(c, 0, 79, B, 11, "#ffcf1f"); re(c, 0, 79, B, 0.8, "#fff"); text(c, "WETTER", 4, 85, 6, "#0d2f8c", FETT, "left"); text(c, "MORGEN SONNIG?", 96, 85, 4, "#0d2f8c", NORMAL, "right", 800);
      // Der Wetterfrosch vom Studio
      const x = 91; rd(c, x - 6, 62, 12, 18, 3, "#6b2f86"); vl(c, [x - 2, 62, x + 2, 62, x, 69], "#fff"); vl(c, [x - 0.7, 63, x + 0.7, 63, x + 0.9, 70, x, 71.4, x - 0.9, 70], "#ffcf1f"); kr(c, x, 56.6, 4.6, "#f0c39c"); c.beginPath(); c.arc(x, 55.4, 4.9, Math.PI, TAU); c.fillStyle = "#c9b38a"; c.fill(); rd(c, x - 3.7, 55.4, 3.2, 2.5, 0.8); st(c, "#2a1a30", 0.5); rd(c, x + 0.5, 55.4, 3.2, 2.5, 0.8); st(c, "#2a1a30", 0.5); kr(c, x - 2.1, 56.7, 0.5, "#1a1020"); kr(c, x + 2.1, 56.7, 0.5, "#1a1020"); ell(c, x, 59.2, 2, 0.6, "#8a5a3a"); str(c, x - 5, 65, x - 13, 58, "#6b2f86", 2.6, x - 11, 66); kr(c, x - 13, 57.4, 1.4, "#f0c39c");
    },
    wolke: (ri) => vorrat(`wetter:w${ri}`, 46, 36, (c) => {
      const form = (f, dx, dy) => { c.beginPath(); c.arc(12 + dx, 17 + dy, 8, 0, TAU); c.arc(23 + dx, 12 + dy, 10.6, 0, TAU); c.arc(34 + dx, 17 + dy, 8.4, 0, TAU); c.rect(12 + dx, 14 + dy, 22, 11); c.fillStyle = f; c.fill(); };
      form("rgba(0,10,50,.45)", 1.2, 1.6); form("#5a6a92", 0, 0.8); form("#8c9cc4", 0, 0); c.save(); c.beginPath(); c.arc(22, 10, 8, 0, TAU); c.arc(12, 15, 5.4, 0, TAU); c.fillStyle = "#b5c2e2"; c.fill(); c.restore();
      const w = { re: 0, ru: Math.PI / 2, li: Math.PI, ho: -Math.PI / 2 }[ri];
      c.save(); c.translate(23, 15.6); c.rotate(w); vl(c, [-8.6, -3.4, 0.6, -3.4, 0.6, -8, 10, 0, 0.6, 8, 0.6, 3.4, -8.6, 3.4], "#0a1e5e"); vl(c, [-7.6, -2.3, 1.7, -2.3, 1.7, -5.7, 8.3, 0, 1.7, 5.7, 1.7, 2.3, -7.6, 2.3], "#ffe14a"); c.restore();
    }),
    sonne: () => vorrat("wetter:sonne", 30, 30, (c) => { for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU; vl(c, [15 + Math.cos(w - 0.13) * 9, 15 + Math.sin(w - 0.13) * 9, 15 + Math.cos(w) * 14, 15 + Math.sin(w) * 14, 15 + Math.cos(w + 0.13) * 9, 15 + Math.sin(w + 0.13) * 9], "#ffb01f"); } c.fillStyle = rgrad(c, 12, 12, 1, 9, 0, "#fff6b0", 1, "#ffcf1f"); kr(c, 15, 15, 8.4); c.fill(); }),
    vorher(Z) { for (const o of Z.wolken) BILD.wetter.wolke(o.ri); BILD.wetter.sonne(); },
    mal(c, Z, V) {
      const S = BILD.wetter;
      const letzte = Z.wolken[Math.max(0, Z.i - 1)];
      if (Z.i >= Z.wolken.length || Z.aus > 0) dreh(c, S.sonne(), letzte.x, letzte.y + 2, V.nach * 2, federn(V.nach / 0.3) * 1.2);
      // Wartende Wolken schimmern dahinter
      for (let i = Z.wolken.length - 1; i >= 0; i -= 1) {
        const o = Z.wolken[i], k = S.wolke(o.ri);
        if (o.weg >= 0) { const t = o.weg + (Z.aus ? V.nach : 0); if (t > 0.35) continue; const d = t * 260; c.globalAlpha = 1 - t / 0.35; leg(c, k, o.x - 23 + (o.ri === "re" ? d : o.ri === "li" ? -d : 0), o.y - 16 + (o.ri === "ru" ? d : o.ri === "ho" ? -d : 0)); c.globalAlpha = 1; continue; }
        if (i > Z.i + 1) continue;
        const dran = i === Z.i;
        if (!dran) { c.globalAlpha = 0.32; dreh(c, k, o.x, o.y + 2, 0, 0.62); c.globalAlpha = 1; continue; }
        const auf = Z.i ? klemm((Z.t - Z.seit) / 0.12, 0, 1) : 1, g = 0.72 + 0.28 * auf, wb = Math.sin(V.z * 7) * 0.7;
        for (let q = 0; q < 12; q += 1) { const t = (V.z * 1.9 + q * 0.083) % 1; str(c, o.x - 13 + (q * 7) % 27, o.y + 9 + t * 13, o.x - 14 + (q * 7) % 27, o.y + 12 + t * 13, `rgba(120,200,255,${1 - t})`, 0.7); }
        const nase = Z.aus < 0 ? Math.sin(V.nach * 40) * 2 * Math.max(0, 1 - V.nach * 2) : 0;
        dreh(c, k, o.x + nase + (o.ri === "re" ? wb : o.ri === "li" ? -wb : 0), o.y + 2 + (o.ri === "ru" ? wb : o.ri === "ho" ? -wb : 0), 0, g);
      }
    },
  };

  // --- Heisser Draht: Schulfernsehen am Oszilloskop -------------------------------------------------
  BILD.draht = {
    licht: [80, 255, 150],
    hg(c, Z) {
      c.fillStyle = rgrad(c, 50, 45, 10, 70, 0, "#0b3322", 0.7, "#052015", 1, "#020c08"); c.fillRect(0, 0, B, H);
      for (let i = 0; i <= 10; i += 1) { re(c, i * 10 - 0.1, 0, 0.25, H, "rgba(110,255,180,.14)"); re(c, 0, i * 9 - 0.1, B, 0.25, "rgba(110,255,180,.14)"); }
      for (let i = 0; i < 50; i += 1) re(c, i * 2, 44.6, 0.2, 0.9, "rgba(110,255,180,.3)");
      const zug = () => { c.beginPath(); for (let x = -2; x <= 102; x += 0.8) c.lineTo(x, KANAL.draht.drahtY(Z, x)); };
      zug(); st(c, "rgba(70,255,150,.07)", 13); zug(); st(c, "rgba(70,255,150,.13)", 7); zug(); st(c, "rgba(90,255,170,.4)", 3); zug(); st(c, "#d8ffe8", 1.1);
      const xz = Z.x1; c.setLineDash([1.6, 1.6]); str(c, xz, 14, xz, 80, "rgba(140,255,200,.8)", 0.6); c.setLineDash([]); text(c, "ZIEL", xz, 84, 3.6, "#8affc0", TIPP, "center", 700);
      text(c, "VERSUCH 7 · 5000 V", 6, 84, 3.4, "rgba(140,255,200,.75)", TIPP, "left", 700);
    },
    mal(c, Z, V) {
      const x = Z.x, y = Z.y, nah = Z.nah, r = Z.rad;
      const f = Z.aus < 0 ? "#ffffff" : nah > 0.62 ? "#fff27a" : "#c8ffe0";
      // Der durchlaufene Draht glüht heller
      c.beginPath(); for (let q = Math.max(0, x - 26); q <= x; q += 1.6) c.lineTo(q, KANAL.draht.drahtY(Z, q)); st(c, "rgba(170,255,210,.5)", 2.2);
      schein(c, nah > 0.62 ? "255,230,90" : "90,255,170", x, y, r * 2.3, 0.55);
      // Hinterer und vorderer Bogen des Rings
      c.beginPath(); c.ellipse(x, y, r * 0.42, r, 0, 0, TAU); st(c, "rgba(90,255,170,.3)", 3.6); c.beginPath(); c.ellipse(x, y, r * 0.42, r, 0, 0, TAU); st(c, f, 1.4);
      str(c, x, y + r, x, y + r + 13, "rgba(90,255,170,.35)", 4); str(c, x, y + r, x, y + r + 13, f, 1.6); kr(c, x, y + r + 14, 1.8, f);
      if ((nah > 0.55 || Z.aus < 0)) {
        const dy = KANAL.draht.drahtY(Z, x), o = Math.sign(dy - y) || 1, n = Z.aus < 0 ? 9 : 2;
        for (let i = 0; i < n; i += 1) { let px = x, py = dy; c.beginPath(); c.moveTo(px, py); const w = o * Math.PI / 2 + (i - n / 2) * 0.6; for (let q = 0; q < 4; q += 1) { px += Math.cos(w) * 2.4 + Math.sin(V.z * 90 + i * 7 + q * 5) * 1.9; py += Math.sin(w) * 2.4 + Math.cos(V.z * 77 + i * 5 + q * 3) * 1.6; c.lineTo(px, py); } st(c, Z.aus < 0 ? "#fff" : "#fff6b0", 0.7); }
        if (Z.aus < 0) schein(c, "220,255,235", x, dy, 40, Math.max(0, 1 - V.nach * 2.4));
      }
      if (Z.aus > 0) for (let i = 0; i < 3; i += 1) { const t = V.nach * 1.8 - i * 0.16; if (t > 0 && t < 1) { c.globalAlpha = 1 - t; kr(c, x, y, 6 + t * 40); st(c, "#8affc0", 0.8); c.globalAlpha = 1; } }
    },
  };

  // --- Blitzfänger: Tusche auf Reispapier -----------------------------------------------------------------
  BILD.blitz = {
    licht: [225, 225, 215],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#d9d5c6", 0.5, "#efece0", 1, "#e2dccb"); c.fillRect(0, 0, B, H);
      const r = malWuerfel(151);
      for (let i = 0; i < 340; i += 1) { const x = r() * 100, y = r() * 90; str(c, x, y, x + r() * 3 - 1.5, y + r() * 1.4 - 0.7, "rgba(120,110,80,.12)", 0.18); }
      const berg = (yb, hoch, f, a, n) => { c.save(); c.globalAlpha = a; for (let q = 0; q < 3; q += 1) { const g = grad(c, 0, yb - hoch, 0, yb + 6, 0, f, 0.55, f, 1, "rgba(60,64,72,0)"); c.beginPath(); c.moveTo(-4, yb + 8); let x = -4; const w = malWuerfel(n); while (x < 104) { const b = 14 + w() * 16, h = hoch * (0.4 + w() * 0.6); c.quadraticCurveTo(x + b * 0.4 + q * 0.4, yb - h - q * 0.6, x + b, yb - h * 0.2 + w() * 3); x += b; } c.lineTo(104, yb + 8); c.closePath(); c.fillStyle = g; c.fill(); } c.restore(); };
      berg(56, 34, "#8d94a0", 0.16, 152); berg(64, 26, "#5a616e", 0.2, 153); berg(72, 17, "#30353f", 0.26, 154);
      // Boden mit breitem Pinsel, Kiefer am Rand
      c.save(); c.globalAlpha = 0.88; for (let i = 0; i < 9; i += 1) { c.beginPath(); c.moveTo(-3, 79.6 + i * 0.4); c.bezierCurveTo(26, 78 + r() * 2, 66, 81 + r() * 2, 103, 78.6 + r() * 1.6); st(c, `rgba(22,24,30,${0.24})`, 1.6 + r() * 1.6); } c.restore();
      const g = grad(c, 0, 80, 0, 90, 0, "rgba(40,44,52,.45)", 1, "rgba(40,44,52,.08)"); c.fillStyle = g; c.fillRect(0, 80, B, 10);
      c.beginPath(); c.moveTo(4, 80); c.bezierCurveTo(9, 68, 2, 60, 9, 48); st(c, "#1c1f26", 1.9); for (const [x, y, w] of [[4, 47, 9], [11, 52, 8], [2, 58, 7], [9, 43, 6]]) for (let i = 0; i < 16; i += 1) { const a = Math.PI + (i / 15) * Math.PI; str(c, x + w / 2, y, x + w / 2 + Math.cos(a) * w * 0.62, y + Math.sin(a) * w * 0.34, "rgba(24,30,34,.75)", 0.35); }
      rd(c, 91, 8, 6, 17, 0.5); c.fillStyle = "#c8281e"; c.fill(); text(c, "雷", 94, 13, 5, "#efece0", SERIF, "center", 700); text(c, "電", 94, 20, 5, "#efece0", SERIF, "center", 700);
    },
    wolke: () => vorrat("blitz:wolke", 56, 30, (c) => {
      const r = malWuerfel(157);
      for (let i = 0; i < 60; i += 1) { const w = r() * TAU, d = Math.sqrt(r()), x = 28 + Math.cos(w) * d * 19, y = 13 + Math.sin(w) * d * 6.4, q = 3.4 + r() * 5; c.fillStyle = rgrad(c, x, y, q * 0.2, q, 0, `rgba(26,29,38,${0.12 + r() * 0.24})`, 0.8, "rgba(30,34,44,.15)", 1, "rgba(30,34,44,0)"); c.fillRect(x - q, y - q, q * 2, q * 2); }
      for (let i = 0; i < 7; i += 1) { const x = 11 + i * 5.6; c.beginPath(); c.arc(x, 14 - Math.sin(i * 0.55) * 5.4, 4.2 + (i % 3), Math.PI * 0.9, Math.PI * 1.9); st(c, "rgba(16,18,24,.85)", 0.9); }
      c.beginPath(); c.moveTo(8, 19); c.bezierCurveTo(16, 23, 24, 19, 28, 24); c.bezierCurveTo(33, 19, 42, 23, 49, 18.4); st(c, "rgba(16,18,24,.9)", 1.3);
    }),
    moench: () => vorrat("blitz:m", 22, 50, (c) => {
      // Der Stab ist 36 hoch, die Spitze bei (11, 10)
      str(c, 11, 14, 11, 46, "#2a2c33", 1); for (let i = 0; i < 5; i += 1) re(c, 10, 18 + i * 5.4, 2, 0.5, "#efece0"); vl(c, [9.4, 15.4, 12.6, 15.4, 11, 10], "#c8281e"); str(c, 11, 16, 14.6, 20.4, "#c8281e", 0.7); str(c, 11, 16, 13.6, 22, "#c8281e", 0.5);
      vl(c, [2, 48, 13.4, 48, 10.4, 30.6, 5.4, 30.6], "#1a1c23"); str(c, 4.6, 46, 7, 32, "rgba(239,236,224,.5)", 0.4); str(c, 8.4, 47, 8.6, 34, "rgba(239,236,224,.35)", 0.4); str(c, 8, 33, 11, 34.6, "#1a1c23", 2.2, 10.6, 37.6); kr(c, 11, 34.6, 1, "#e6cfa8"); re(c, 3.4, 39, 8.6, 1.2, "#c8281e");
      kr(c, 7.8, 28.2, 2.3, "#e6cfa8"); vl(c, [1.4, 28.4, 14.2, 28.4, 7.8, 22.6], "#2a2c33"); vl(c, [2.6, 28, 7.8, 23.6, 7, 28], "rgba(239,236,224,.25)");
    }),
    vorher() { BILD.blitz.wolke(); BILD.blitz.moench(); },
    mal(c, Z, V) {
      const S = BILD.blitz, s = Z.schlag[Math.min(Z.i, Z.schlag.length - 1)];
      const wx = KANAL.blitz.wolkeX(Z, Z.t), vorZeit = s ? s.t - Z.t : 9, lad = Z.aus ? 0 : klemm(1 - vorZeit / 1, 0, 1);
      // Regen als feine Striche
      for (let i = 0; i < 26; i += 1) { const t = (V.z * 2.1 + i * 0.0385) % 1, x = (i * 37.7) % 104; str(c, x - t * 6, t * 96 - 6, x - t * 6 - 0.8, t * 96, "rgba(40,46,58,.28)", 0.3); }
      ell(c, wx, 80.4, Z.tol, 1.5, `rgba(200,40,30,${0.12 + lad * 0.4})`);
      leg(c, S.moench(), Z.x - 11, 33.4 + (Math.abs(Z.will - Z.x) > 1 ? Math.abs(Math.sin(V.z * 22)) * -0.9 : 0));
      if (lad > 0.1) schein(c, "200,40,30", wx, 24, 11 + lad * 10, lad * 0.6);
      leg(c, S.wolke(), wx - 28 + (lad > 0.6 ? Math.sin(V.z * 70) * 0.5 : 0), 5);
      const t = Z.aus ? V.nach : Z.t - Z.fang;
      if (t >= 0 && t < 0.42 && (Z.aus || Z.fang > 0)) {
        const o = Z.schlag[Z.aus < 0 ? Z.i : Z.i - 1] || s, fehl = Z.aus < 0;
        const bx = o.x, zx = fehl ? o.x : Z.x, zy = fehl ? 80 : 44;
        if (t < 0.06) { c.globalAlpha = 0.75; re(c, 0, 0, B, H, "#fffdf4"); c.globalAlpha = 1; }
        c.globalAlpha = 1 - t / 0.42; const L = [bx, 25], n = fehl ? 9 : 6; for (let i = 1; i <= n; i += 1) { const k = i / n, q = i < n ? (i % 2 ? 1 : -1) * (2.6 + Math.sin(i * 12.9 + bx) * 1.5) : 0; L.push(lerp(bx, zx, k) + q, lerp(25, zy, k) - (i % 2 && i < n ? 2.2 : 0)); }
        c.lineJoin = "miter"; const zug = (P, w, f) => { c.beginPath(); c.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) c.lineTo(P[i], P[i + 1]); c.strokeStyle = f; c.lineWidth = w; c.lineCap = "round"; c.stroke(); };
        const ast = (i, s) => [L[i], L[i + 1], L[i] + s * 5, L[i + 1] + 4, L[i] + s * 4, L[i + 1] + 7, L[i] + s * 10, L[i + 1] + 13]; for (const [w, f] of [[3.2, "#15171d"], [1.5, "#c8281e"], [0.5, "#fff6e0"]]) { zug(L, w, f); if (w > 1) { zug(ast(4, 1), w * 0.5, f); zug(ast(6, -1), w * 0.45, f); } } c.lineJoin = "round";
        if (!fehl) for (let i = 0; i < 9; i += 1) { const w = i * 0.7; str(c, zx + Math.cos(w) * (3 + t * 14), zy + Math.sin(w) * (3 + t * 14), zx + Math.cos(w) * (6 + t * 30), zy + Math.sin(w) * (6 + t * 30), "#c8281e", 0.8); } else for (let i = 0; i < 10; i += 1) { const q = (i - 4.5) * 2; kr(c, bx + q * (1 + t * 5), 79 - t * (60 - Math.abs(q) * 4) + t * t * 160, 1.5, "#1a1c23"); }
        c.globalAlpha = 1;
      }
    },
  };

  // --- Western: Stummfilm in Sepia -----------------------------------------------------------------------------
  BILD.western = {
    licht: [255, 200, 130],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, 62, 0, "#8a5a2c", 0.5, "#d9a45c", 1, "#f7dca0"); c.fillRect(0, 0, B, H);
      c.fillStyle = rgrad(c, 50, 47, 3, 40, 0, "#fff6d6", 0.25, "rgba(255,238,190,.7)", 1, "rgba(255,220,150,0)"); c.fillRect(0, 0, B, 80);
      vl(c, [0, 56, 10, 50, 10, 44, 20, 44, 21, 50, 34, 54, 44, 53, 60, 55, 74, 51, 75, 41, 87, 41, 88, 50, 100, 54, 100, 60, 0, 60], "#a9743a");
      c.fillStyle = grad(c, 0, 57, 0, H, 0, "#e8bd78", 1, "#8a5626"); c.fillRect(0, 57, B, 34);
      const r = malWuerfel(161); for (let i = 0; i < 60; i += 1) { const y = 59 + r() * 30; str(c, 50 + (r() - 0.5) * y * 1.5, y, 50 + (r() - 0.5) * y * 1.7, y + 0.6, "rgba(90,50,18,.35)", 0.4); }
      // Die Strasse: Häuser im Fluchtpunkt
      const haus = (s, x0, x1, h0, h1, f, name) => { const X = (x) => (s ? 100 - x : x); vl(c, [X(x0), 90 - x0 * 0.4 + 2, X(x0), h0, X(x1), h1, X(x1), 58 + (30 - x1) * 0.5], f); c.save(); if (name) { c.translate(X((x0 + x1) / 2), (h0 + h1) / 2 + 9); c.transform(1, (s ? -1 : 1) * (h1 - h0) / (x1 - x0) * 0.9, 0, 1, 0, 0); rd(c, -(x1 - x0) * 0.42, -3, (x1 - x0) * 0.84, 6, 0.4, "#e8c890"); text(c, name, 0, 0.2, 4.2, "#3a200c", SERIF, "center", 700); } c.restore(); for (let i = 0; i < 2; i += 1) { const a = lerp(x0, x1, 0.14 + i * 0.46), b = lerp(x0, x1, 0.42 + i * 0.44), ya = lerp(h0, h1, 0.2 + i * 0.44) + 19, yb = lerp(h0, h1, 0.44 + i * 0.44) + 18; vl(c, [X(a), ya, X(b), yb, X(b), yb + 12 - i * 4, X(a), ya + 14 - i * 4], "#2a1608"); vl(c, [X(a) + (s ? -0.6 : 0.6), ya + 1, X(b) + (s ? 0.6 : -0.6), yb + 1, X(b) + (s ? 0.6 : -0.6), yb + 5 - i, X(a) + (s ? -0.6 : 0.6), ya + 6 - i], "#ffd98a"); } };
      haus(0, 0, 17, 4, 21, "#5f3714", "SALOON"); haus(0, 17, 28, 27, 37, "#7a4a1e", ""); haus(1, 0, 17, 7, 23, "#54300f", "BANK"); haus(1, 17, 28, 25, 36, "#744418", "");
      vl(c, [0, 47, 17, 47.6, 17, 49.4, 0, 50], "#3a200c"); vl(c, [100, 49, 83, 48.6, 83, 50.4, 100, 52], "#3a200c"); for (const x of [2, 15, 98, 85]) re(c, x - 0.6, 48, 1.2, 36 - Math.abs(50 - Math.abs(x - 50)) * 0.2, "#3a200c");
      // Der Glockenturm in der Mitte
      re(c, 41.6, 22, 1.8, 34, "#5f3714"); re(c, 56.6, 22, 1.8, 34, "#5f3714"); vl(c, [38, 23, 62, 23, 50, 10], "#4a2a0e"); vl(c, [40.6, 22, 59.4, 22, 50, 12.4], "#7a4a1e"); re(c, 39.6, 41, 20.8, 2, "#4a2a0e"); re(c, 41, 43, 18, 14, "#8a5726"); re(c, 41, 43, 18, 0.6, "#c98f4e");
    },
    glocke: () => vorrat("western:glocke", 14, 16, (c) => { re(c, 6.2, 0, 1.6, 3, "#3a200c"); kr(c, 7, 13.4, 1.5, "#3a200c"); c.beginPath(); c.moveTo(1.4, 12.6); c.quadraticCurveTo(3.4, 10.4, 3.4, 6.4); c.quadraticCurveTo(3.6, 2.2, 7, 2.2); c.quadraticCurveTo(10.4, 2.2, 10.6, 6.4); c.quadraticCurveTo(10.6, 10.4, 12.6, 12.6); c.closePath(); c.fillStyle = grad(c, 2, 0, 12, 0, 0, "#7a4a12", 0.35, "#ffe3a0", 1, "#7a4a12"); c.fill(); st(c, "#3a200c", 0.5); }),
    gegner: (hut) => vorrat(`western:geg${hut}`, 22, 28, (c) => { const N = "#2a1406"; str(c, 9.4, 17, 7.4, 26, N, 2.2); str(c, 12.6, 17, 14.6, 26, N, 2.2); vl(c, [6.6, 8.6, 15.4, 8.6, 16.6, 21.6, 5.4, 21.6], N); str(c, 7.4, 9.6, 4.6, 16.6, N, 1.8, 3.6, 13); str(c, 14.6, 9.6, 17.4, 16.6, N, 1.8, 18.4, 13); kr(c, 11, 6, 2.2, "#7a4a1e"); if (hut) { rd(c, 5.4, 3.8, 11.2, 1.2, 0.6, N); rd(c, 8, 0.6, 6, 3.8, 1, N); } }),
    hut: () => vorrat("western:hut", 14, 6, (c) => { rd(c, 0.6, 3.8, 12.8, 1.4, 0.6, "#2a1406"); rd(c, 3.6, 0.4, 6.8, 4, 1, "#2a1406"); }),
    huefte: (gezogen) => vorrat(`western:h${gezogen}`, 46, 72, (c) => {
      c.translate(0, 20);
      // Vorne gross: der eigene Gurt mit der Hand darüber
      const N = "#1c0d04"; vl(c, [16, 52, 12, 24, 15, 5, 22, -7, 34, -15, 46, -19, 46, 52], N); vl(c, [22, -7, 34, -15, 46, -19, 46, -15, 33, -10, 24, -3], "#5a3312"); vl(c, [17, 52, 13.4, 26, 46, 22, 46, 52], "#38200c");
      vl(c, [12.6, 17, 46, 12, 46, 19, 13, 24], "#6b3d16"); for (let i = 0; i < 8; i += 1) { rd(c, 25 + i * 2.7, 14.6 - i * 0.42, 1.7, 5.4, 0.7, "#e8c27a"); }
      vl(c, [14, 22, 24, 20.6, 24.6, 38, 17, 40], "#7a4a1e"); st(c, "#2a1406", 0.6);
      if (gezogen) { str(c, 34, -6, 11, 16, "#4a2a10", 7.4, 16, 3); vl(c, [2, 12.4, 13, 12.4, 13, 15.6, 2, 15.6], "#c9b18a"); rd(c, 7.4, 11.4, 5.4, 5.4, 1, "#8f7a56"); vl(c, [10, 15, 15, 15, 17, 22, 12.6, 23], "#4a2a10"); kr(c, 13, 17, 3.2, "#d9a56a"); } else { vl(c, [15.6, 14.4, 20.6, 13.4, 22.6, 20.6, 17.4, 21.4], "#c9b18a"); str(c, 35, -7, 15, 9, "#4a2a10", 7.4, 20, 0); for (let i = 0; i < 4; i += 1) str(c, 13.6 + i * 2.2, 10, 12.4 + i * 2.6, 15.4, "#d9a56a", 1.9); kr(c, 15.6, 9.4, 3.2, "#d9a56a"); }
    }),
    vorher() { const S = BILD.western; S.glocke(); S.gegner(0); S.gegner(1); S.hut(); S.huefte(0); S.huefte(1); },
    wort: (Z) => (Z.t >= Z.ts || Z.aus ? "ZIEH!" : null),
    mal(c, Z, V) {
      const S = BILD.western, seit = Z.t - Z.ts, laeutet = seit >= 0;
      if (laeutet && !Z.aus) { for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU + V.z; c.globalAlpha = 0.8; vl(c, [50 + Math.cos(w - 0.07) * 10, 30 + Math.sin(w - 0.07) * 10, 50 + Math.cos(w) * 32, 30 + Math.sin(w) * 32, 50 + Math.cos(w + 0.07) * 10, 30 + Math.sin(w + 0.07) * 10], "#fff6d6"); c.globalAlpha = 1; } }
      const gl = laeutet ? Math.sin(seit * 22) * 0.75 : Math.sin(V.z * 1.4) * 0.03;
      c.save(); c.translate(50, 23.6); c.rotate(gl); leg(c, S.glocke(), -7, 0); c.restore();
      if (Z.stoer > 0) { const t = Z.t - Z.stoer; if (t > 0 && t < 1.7) { const x = -8 + t * 70, y = 67 - Math.abs(Math.sin(t * 7)) * 6; if (Z.stoerArt) { c.save(); c.translate(x, y); c.rotate(t * 11); for (let i = 0; i < 9; i += 1) { c.beginPath(); c.ellipse(0, 0, 4.6, 2 + (i % 4) * 0.9, i * 0.7, 0, TAU); st(c, "#5f3714", 0.45); } c.restore(); } else { const ky = 17 + Math.sin(t * 5) * 4, f = Math.sin(t * 24) * 3; c.beginPath(); c.moveTo(x - 5, ky - f); c.quadraticCurveTo(x - 2, ky - 1, x, ky); c.quadraticCurveTo(x + 2, ky - 1, x + 5, ky - f); st(c, "#1c0d04", 1.2); ell(c, x, ky + 0.3, 2, 0.8, "#1c0d04"); } } }
      ell(c, 50, 71.6, 8, 1.2, "rgba(40,20,6,.45)");
      const ohne = Z.aus > 0; leg(c, S.gegner(ohne ? 0 : 1), 39, 45);
      if (ohne) dreh(c, S.hut(), 50 + V.nach * 22, 47 - V.nach * 62 + V.nach * V.nach * 110, V.nach * 12);
      const jetzt = Z.aus > 0 || (Z.aus < 0 && Z.schuss > 0);
      leg(c, S.huefte(jetzt ? 1 : 0), 60 + (jetzt ? 0 : Math.sin(V.z * 2.4) * 0.5), 20);
      if (jetzt && V.nach < 0.12) { schein(c, "255,240,190", 61, 54, 17, 1); vl(c, [62, 54, 52, 50, 57, 54, 50, 56, 57, 56.6, 54, 62, 61, 57], "#fff6d6"); }
      if (Z.aus < 0 && Z.schuss < 0) { if (V.nach < 0.12) schein(c, "255,240,190", 45, 60, 13, 1); text(c, "PENG!", 30, 36, 9, "#fff6d6"); }
      // Kratzer im Film
      const kx = (Math.floor(V.z * 11) * 37.3) % 100; re(c, kx, 0, 0.22, H, "rgba(255,246,214,.5)"); if (Math.floor(V.z * 9) % 4 === 0) kr(c, (kx * 3) % 100, (kx * 7) % 90, 0.7, "rgba(40,20,6,.6)");
    },
  };

  // --- Tagesschau: die Fliege im Studio ----------------------------------------------------------------------------
  BILD.fliege = {
    licht: [110, 160, 235],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#12306e", 1, "#3f78b8"); c.fillRect(0, 0, B, H);
      c.save(); c.globalAlpha = 0.5; for (const k of [[4, 22, 18, 12, 24, 22, 20, 34, 13, 40, 10, 30], [17, 42, 25, 44, 24, 56, 19, 66, 15, 52], [66, 18, 76, 12, 96, 14, 99, 26, 90, 34, 82, 30, 74, 32, 68, 26], [70, 36, 80, 37, 82, 50, 76, 60, 70, 46], [88, 50, 97, 49, 98, 57, 90, 58]]) vl(c, k, "#7fb2e6"); c.restore();
      for (let i = 0; i < 12; i += 1) re(c, 0, i * 7.5, B, 0.25, "rgba(255,255,255,.14)"); for (let i = 1; i < 10; i += 1) re(c, i * 10, 0, 0.25, H, "rgba(255,255,255,.14)");
      rd(c, 70, 9, 25, 9, 0.6, "#0d1f4c"); text(c, "19:30", 82.5, 13.8, 6.6, "#fff", TIPP, "center", 700);
      // Der Sprecher: Anzug, Krawatte, Schnauz
      c.beginPath(); c.moveTo(14, 84); c.bezierCurveTo(16, 62, 30, 58, 42, 55); c.lineTo(58, 55); c.bezierCurveTo(70, 58, 84, 62, 86, 84); c.closePath(); c.fillStyle = grad(c, 0, 55, 0, 84, 0, "#5b4a3c", 1, "#3a2d24"); c.fill();
      vl(c, [42, 55, 50, 73, 58, 55, 54, 50, 46, 50], "#f6f4ec"); vl(c, [48.4, 57, 51.6, 57, 53.6, 74, 50, 78, 46.4, 74], "#b8322c"); for (let i = 0; i < 4; i += 1) str(c, 47.6, 62 + i * 4, 52.4, 60 + i * 4, "#ffcf6b", 0.8); vl(c, [42, 55, 34, 60, 47.6, 80, 50, 76], "#6b584a"); vl(c, [58, 55, 66, 60, 52.4, 80, 50, 76], "#6b584a");
      re(c, 45, 45, 10, 9, "#d9a883"); ell(c, 36.6, 37, 2.4, 3.6, "#e3b38c"); ell(c, 63.4, 37, 2.4, 3.6, "#e3b38c"); c.beginPath(); c.ellipse(50, 35.6, 13.4, 16, 0, 0, TAU); c.fillStyle = rgrad(c, 45, 29, 3, 22, 0, "#f8d6b4", 1, "#dda983"); c.fill();
      c.beginPath(); c.moveTo(36.4, 33); c.bezierCurveTo(34, 14, 46, 14.6, 52, 15.4); c.bezierCurveTo(64, 14, 67, 24, 63.8, 34); c.bezierCurveTo(63, 26, 58, 23.6, 52, 24); c.bezierCurveTo(44, 24.6, 38, 25, 36.4, 33); c.fillStyle = "#4a2c17"; c.fill(); str(c, 41, 21, 55, 18, "rgba(255,220,170,.28)", 1.2);
      ell(c, 50, 40, 1.9, 2.5, "#d39a72"); c.beginPath(); c.moveTo(42.4, 45.4); c.quadraticCurveTo(46, 41, 50, 42.8); c.quadraticCurveTo(54, 41, 57.6, 45.4); c.quadraticCurveTo(50, 46, 42.4, 45.4); c.fillStyle = "#4a2c17"; c.fill();
      // Das Pult mit den Blättern
      re(c, 0, 79, B, 11, "#0d1f4c"); re(c, 0, 79, B, 1, "#e8eefc"); vl(c, [38, 79.6, 60, 79.6, 63, 86, 35, 86], "#f6f4ec"); for (let i = 0; i < 3; i += 1) re(c, 39, 81.2 + i * 1.6, 20, 0.4, "#9aa3b8");
    },
    patsche: () => vorrat("fliege:p", 26, 50, (c) => { re(c, 12.3, 20, 1.4, 30, "#d8dde8"); rd(c, 2, 1, 22, 21, 3, "#ff5a28"); rd(c, 4, 3, 18, 17, 2, "#ff7d4a"); for (let i = 0; i < 6; i += 1) { re(c, 4, 4.6 + i * 2.8, 18, 0.7, "#c23c10"); re(c, 5 + i * 3, 3, 0.7, 17, "#c23c10"); } }),
    vorher() { BILD.fliege.patsche(); },
    mal(c, Z, V) {
      const S = BILD.fliege, o = KANAL.fliege.ort(Z, Z.t, S.o || (S.o = {}));
      // Augen und Brille folgen der Fliege
      const zu = Z.aus > 0 && V.nach < 0.3 && Math.hypot(Z.hx - 50, Z.hy - 34) < 20;
      for (const s of [-1, 1]) { const x = 50 + s * 6; ell(c, x, 35.4, 3.7, zu ? 0.5 : 2.9, "#fff"); if (!zu) { const w = Math.atan2(o.y - 35.4, o.x - x), d = Math.min(1.5, Math.hypot(o.x - x, o.y - 35.4) * 0.14); kr(c, x + Math.cos(w) * d, 35.4 + Math.sin(w) * d, 1.4, "#2a1a10"); } rd(c, x - 4.9, 31.4, 9.8, 8, 2); st(c, "#2a1a10", 1); str(c, x - 4, 28.4 - (o.sitzt ? 1.4 : 0), x + 4, 28.2 - (o.sitzt ? 1 : 0), "#4a2c17", 1.4); }
      str(c, 48.9, 34.6, 51.1, 34.6, "#2a1a10", 1);
      ell(c, 50, 47.9, 2.2 + Math.sin(V.z * 13) * 0.6, Z.aus ? 2.4 : 0.8 + Math.abs(Math.sin(V.z * 9)) * 1.1, "#7a2a22");
      // Die Fliege
      const weg0 = Z.aus > 0;
      if (!weg0) {
        const x = o.x, y = o.y - (Z.aus < 0 ? V.nach * 60 : 0);
        if (o.sitzt && !Z.aus) { const p = 1 + Math.sin(V.z * 20) * 0.08; c.beginPath(); c.arc(x, y, 7.4 * p, 0, TAU); st(c, "#fff27a", 1.1); }
        c.save(); c.translate(x, y); c.rotate(o.sitzt ? 0 : Math.sin(V.z * 6) * 0.5); c.scale(1.25, 1.25);
        const f = o.sitzt ? 0.35 : Math.abs(Math.sin(V.z * 70));
        c.globalAlpha = 0.75; ell(c, -2.3, -1.4, 2.7, 0.8 + f * 1.3, "#e6f2ff", 0.6); ell(c, 2.3, -1.4, 2.7, 0.8 + f * 1.3, "#e6f2ff", -0.6); c.globalAlpha = 1;
        ell(c, 0, 0.6, 1.7, 2.6, "#1d2430"); kr(c, 0, -2, 1.4, "#1d2430"); kr(c, -0.8, -2.4, 0.7, "#d9332c"); kr(c, 0.8, -2.4, 0.7, "#d9332c"); if (o.sitzt) for (const s of [-1, 1]) { str(c, s, 0, s * 3, 1.6, "#1d2430", 0.35); str(c, s, 1.4, s * 2.8, 3.6, "#1d2430", 0.35); } c.restore();
        if (!o.sitzt) for (let i = 1; i < 5; i += 1) { const q = KANAL.fliege.ort(Z, Math.max(0, Z.t - i * 0.05), S.q || (S.q = {})); kr(c, q.x, q.y, 0.35, "rgba(255,255,255,.7)"); }
      }
      if (Z.aus && Z.klatsch >= 0) {
        const t = V.nach, k = t < 0.07 ? 1.5 - t * 7 : 1, y = Z.hy + (t > 0.32 ? (t - 0.32) * 160 : 0);
        dreh(c, S.patsche(), Z.hx, y + 13 * k, 0, k); if (t < 0.25) for (let i = 0; i < 8; i += 1) { const w = i * 0.785; str(c, Z.hx + Math.cos(w) * 15, Z.hy + Math.sin(w) * 14, Z.hx + Math.cos(w) * (17 + t * 40), Z.hy + Math.sin(w) * (16 + t * 40), "#fff", 1.2); }
      }
    },
  };

  // --- Der rote Knopf: Hochglanz ------------------------------------------------------------------------------------
  BILD.knopf = {
    licht: [255, 80, 70],
    hg(c, Z) {
      c.fillStyle = rgrad(c, 50, 40, 6, 72, 0, "#ffe9d6", 0.4, "#ffb79a", 1, "#8a1f3a"); c.fillRect(0, 0, B, H);
      for (let i = 0; i < 18; i += 1) { c.globalAlpha = 0.16; const a = (i / 18) * TAU; vl(c, [50, 48, 50 + Math.cos(a) * 100, 48 + Math.sin(a) * 100, 50 + Math.cos(a + 0.17) * 100, 48 + Math.sin(a + 0.17) * 100], "#fff"); c.globalAlpha = 1; }
      // Das Pult mit Warnstreifen
      ell(c, 50, 82, 47, 7, "rgba(60,0,20,.35)"); vl(c, [13, 82, 87, 82, 79, 60, 21, 60], "#2a2d38"); vl(c, [21, 60, 79, 60, 77.4, 56.6, 22.6, 56.6], "#565b6c"); c.save(); vl(c, [13, 82, 87, 82, 84.6, 75, 15.4, 75]); c.clip(); for (let i = 0; i < 16; i += 1) vl(c, [8 + i * 6, 84, 11 + i * 6, 84, 15 + i * 6, 74, 12 + i * 6, 74], "#ffcf1f"); c.restore(); vl(c, [13, 82, 87, 82, 86, 87, 14, 87], "#1a1c24");
      ell(c, 50, 60, 27.5, 8.4, "#14161d"); c.fillStyle = grad(c, 22, 0, 78, 0, 0, "#7d8396", 0.3, "#f2f5fb", 0.7, "#8d93a6", 1, "#3b3f4e"); ell(c, 50, 58.6, 26, 7.6); c.fill(); ell(c, 50, 58.4, 23, 6.4, "#23252f");
      const T = ["DRÜCK MICH!", "NUR EIN MAL!", "MERKT KEINER!"][Z.versuch];
      void T;
    },
    kuppel: () => vorrat("knopf:k", 46, 36, (c) => {
      c.beginPath(); c.moveTo(1.6, 26); c.bezierCurveTo(1.6, 6, 12, 1, 23, 1); c.bezierCurveTo(34, 1, 44.4, 6, 44.4, 26); c.bezierCurveTo(44, 32.6, 34, 34.6, 23, 34.6); c.bezierCurveTo(12, 34.6, 2, 32.6, 1.6, 26); c.closePath();
      c.fillStyle = rgrad(c, 16, 10, 1, 34, 0, "#ff9a8a", 0.25, "#f5302c", 0.7, "#b3091a", 1, "#5e0010"); c.fill();
      c.beginPath(); c.ellipse(16.4, 8.6, 9, 4.6, -0.4, 0, TAU); c.fillStyle = "rgba(255,255,255,.72)"; c.fill(); ell(c, 31, 6.8, 2.2, 1.2, "rgba(255,255,255,.6)", 0.4); c.beginPath(); c.arc(23, 19, 18.4, 0.35, 1.5); st(c, "rgba(255,190,170,.4)", 1.4);
    }),
    schild: (n) => vorrat(`knopf:s${n}`, 60, 20, (c) => { rd(c, 1.4, 2, 57.2, 13, 5, "rgba(90,0,30,.35)"); rd(c, 1, 1, 57.2, 13, 5, "#fff"); vl(c, [26, 13, 34, 13, 30, 19], "#fff"); text(c, ["DRÜCK MICH!", "NUR EIN MAL!", "MERKT KEINER!"][n], 29.6, 7.9, 6.6, "#d3122a"); }),
    vorher(Z) { BILD.knopf.kuppel(); BILD.knopf.schild(Z.versuch); },
    mal(c, Z, V) {
      const S = BILD.knopf, puls = Math.sin(V.z * 6), tief = Z.aus < 0 ? 7 * klemm(1 - Math.abs(V.nach - 0.06) * 4, 0.35, 1) : 0;
      schein(c, "255,70,50", 50, 46, 40, 0.35 + 0.18 * puls);
      dreh(c, S.kuppel(), 50, 43.4 + tief + puls * 0.3, 0, 1 + puls * 0.012, 1 - puls * 0.012 - tief * 0.03);
      const w = klemm(V.z * 3 - 1.4, 0, 1); if (!Z.aus && w > 0) dreh(c, S.schild(Z.versuch), 50, 18 + Math.sin(V.z * 5) * 0.8, Math.sin(V.z * 9) * 0.03, federn(w));
      // Eine Hand, die lockt
      if (!Z.aus) { const y = 26 + Math.abs(Math.sin(V.z * 5)) * -5; c.save(); c.translate(80, y + 12); c.rotate(-0.9); str(c, 0, 0, 0, 9, "#f0c39c", 3.4); rd(c, -4.6, 8, 11, 9, 3.6, "#f0c39c"); for (let i = 0; i < 3; i += 1) str(c, 1.4 + i * 2, 9.4, 1.4 + i * 2, 12.4, "#d99f76", 0.6); rd(c, -5.4, 16, 12.6, 9, 1.4, "#2456a8"); re(c, -5.4, 16, 12.6, 1.8, "#fff"); c.restore(); }
      if (Z.aus < 0) { for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU, d = 24 + V.nach * 60; vl(c, [50 + Math.cos(a - 0.1) * d * 0.7, 44 + Math.sin(a - 0.1) * d * 0.6, 50 + Math.cos(a) * d * 1.3, 44 + Math.sin(a) * d * 1.1, 50 + Math.cos(a + 0.1) * d * 0.7, 44 + Math.sin(a + 0.1) * d * 0.6], i % 2 ? "#ffcf1f" : "#fff"); } text(c, "BUMM!", 50, 24, 13, "#fff"); }
    },
  };

  // ---------------------------------------------------------------------------
  // Bildschirm: Schnee, Schrift, Zeichen
  // ---------------------------------------------------------------------------
  // Das Rauschen: einmal gewürfelt, in jedem Bild anders hingelegt.
  let rauschBild = null;
  function rauschen(c, b, h, a = 1) {
    if (!rauschBild) {
      rauschBild = flaeche(256, 256);
      const q = rauschBild.getContext("2d"), d = q.createImageData(256, 256), r = malWuerfel(200);
      for (let i = 0; i < d.data.length; i += 4) { const v = r() < 0.5 ? r() * 70 : 90 + r() * 165; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = Math.min(255, v * 1.08 + 8); d.data[i + 3] = 255; }
      q.putImageData(d, 0, 0);
    }
    const m = Math.max(1.6, b / 240), s = 256 * m;
    c.globalAlpha = a; c.imageSmoothingEnabled = false;
    const ox = -Math.random() * s, oy = -Math.random() * s;
    for (let y = oy; y < h; y += s) for (let x = ox; x < b; x += s) c.drawImage(rauschBild, x, y, s, s);
    c.imageSmoothingEnabled = true; c.globalAlpha = 1;
  }

  // Ein Wort im Bild, wie vom Schriftgenerator: weiss, dunkler Rand, ein
  // Farbsaum wie bei einer alten Röhre. Einmal gemalt, dann nur gelegt.
  const wortBreite = (t) => { const c = messBild; c.font = `900 17px ${FETT}`; return Math.min(84, c.measureText(t).width); };
  const messBild = flaeche(2, 2).getContext("2d");
  const wortBild = (t) => vorrat(`alle:wort${t}`, 92, 22, (c) => {
    let gr = 17;
    c.font = `900 ${gr}px ${FETT}`;
    const b = c.measureText(t).width; if (b > 84) gr *= 84 / b;
    c.font = `900 ${gr}px ${FETT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.lineWidth = gr * 0.3; c.strokeStyle = "rgba(8,6,20,.92)"; c.strokeText(t, 46, 11.6);
    c.fillStyle = "rgba(255,40,80,.85)"; c.fillText(t, 45.3, 11.6); c.fillStyle = "rgba(40,220,255,.85)"; c.fillText(t, 46.7, 11.6);
    c.fillStyle = "#fffef4"; c.fillText(t, 46, 11.4);
  });

  // Die Zeichen der Gesten: eine Hand und ein Pfeil, 26 × 20 gross.
  function handZeichen(c, x, y, g = 1, w = 0) {
    c.save(); c.translate(x, y); c.rotate(w); c.scale(g, g);
    const F = () => { c.beginPath(); rundPfad(c, -1.5, 0, 3, 8, 1.5); rundPfad(c, -3.6, 5.6, 8.8, 6.6, 2.6); rundPfad(c, -5.6, 5, 2.8, 5, 1.4); };
    F(); st(c, "rgba(8,6,20,.92)", 2.2); F(); c.fillStyle = "#fffef4"; c.fill(); for (let i = 0; i < 2; i += 1) str(c, 1.4 + i * 1.9, 6, 1.4 + i * 1.9, 8.4, "rgba(20,16,40,.45)", 0.4); c.restore();
  }
  const pfeil2 = (c, x, y, w, g, f = "#ffe14a") => { c.save(); c.translate(x, y); c.rotate(w); c.scale(g, g); const p = [-5, -1.5, 1, -1.5, 1, -4.6, 6, 0, 1, 4.6, 1, 1.5, -5, 1.5]; vl(c, p); st(c, "rgba(8,6,20,.92)", 2); vl(c, p, f); c.restore(); };
  // k: 0 bis 1, der Lauf der Geste.
  const ZEICHEN = {
    tipp(c, k) { const d = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) : 0; if (d > 0.3) for (let i = 0; i < 5; i += 1) { const w = -Math.PI + i * Math.PI / 4; str(c, Math.cos(w) * 4, -6 + Math.sin(w) * 4, Math.cos(w) * 7, -6 + Math.sin(w) * 7, "#ffe14a", 1.2); } handZeichen(c, 0, -5 + (1 - d) * 2.4); },
    halten(c, k) { kr(c, 0, -4.4, 6); st(c, "rgba(8,6,20,.92)", 3.4); kr(c, 0, -4.4, 6); st(c, "rgba(255,255,255,.35)", 1.7); c.beginPath(); c.arc(0, -4.4, 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k * 1.25)); st(c, "#ffe14a", 1.9, "butt"); handZeichen(c, 0, -4.8 + (k > 0.85 ? 2.4 : 0)); },
    seiten(c, k) { const l = k < 0.5; pfeil2(c, -9, 0, Math.PI, l ? 1.5 : 1.1, l ? "#ffe14a" : "#fffef4"); pfeil2(c, 9, 0, 0, l ? 1.1 : 1.5, l ? "#fffef4" : "#ffe14a"); },
    hoch(c, k) { pfeil2(c, 7, -1, -Math.PI / 2, 1.4); handZeichen(c, -3, 3 - weich(k * 1.5) * 11); },
    runter(c, k) { pfeil2(c, 7, -1, Math.PI / 2, 1.4); handZeichen(c, -3, -9 + weich(k * 1.5) * 11); },
    wisch(c, k) { for (let i = 0; i < 4; i += 1) { const w = i * Math.PI / 2; pfeil2(c, Math.cos(w) * 8, Math.sin(w) * 6.6, w, 0.85, Math.floor(k * 4) === i ? "#ffe14a" : "#fffef4"); } handZeichen(c, 0, -4, 0.8); },
    saege(c, k) { pfeil2(c, -9.6, 3, Math.PI, 1.1); pfeil2(c, 9.6, 3, 0, 1.1); handZeichen(c, Math.sin(k * TAU * 2) * 6, -6); },
    senk(c, k) { pfeil2(c, 8, -5.4, -Math.PI / 2, 1); pfeil2(c, 8, 5.4, Math.PI / 2, 1); handZeichen(c, -2, -5 + Math.sin(k * TAU) * 5); },
    waag(c, k) { pfeil2(c, -10, 3, Math.PI, 1); pfeil2(c, 10, 3, 0, 1); handZeichen(c, Math.sin(k * TAU) * 6, -6); },
    warten(c, k) { const p = 1 - Math.abs(Math.sin(k * TAU)) * 0.1; kr(c, 0, 0, 8 * p); st(c, "rgba(8,6,20,.92)", 3.6); kr(c, 0, 0, 8 * p); st(c, "#ffe14a", 1.9); re(c, -3.2, -3.8, 2.2, 7.6, "#fffef4"); re(c, 1, -3.8, 2.2, 7.6, "#fffef4"); },
    nichts(c, k) { handZeichen(c, 0, -5, 0.95); kr(c, 0, 0, 8.8); st(c, "rgba(8,6,20,.92)", 3.6); kr(c, 0, 0, 8.8); st(c, "#ff4a3a", 2.1); str(c, -6.2, -6.2, 6.2, 6.2, "#ff4a3a", 2.1 + Math.sin(k * TAU) * 0.2); },
  };

  // Das Testbild der Sendepause. n: Nummer des nächsten Blocks.
  function testbildMalen(c, n, titel) {
    re(c, 0, 0, B, H, "#7d7d7d");
    for (let i = 0; i <= 14; i += 1) { re(c, i * 7.15 - 0.2, 0, 0.4, H, "#e8e8e8"); re(c, 0, i * 7.15 - 0.2, B, 0.4, "#e8e8e8"); }
    for (let i = 0; i < 14; i += 1) { if (i % 2) { re(c, i * 7.15, 0, 7.15, 3.4, "#fff"); re(c, i * 7.15, 86.6, 7.15, 3.4, "#fff"); } else { re(c, i * 7.15, 0, 7.15, 3.4, "#111"); re(c, i * 7.15, 86.6, 7.15, 3.4, "#111"); } }
    c.save(); kr(c, 50, 45, 40); c.clip();
    re(c, 0, 0, B, H, "#111"); re(c, 0, 5, B, 9, "#f4f4f4"); ["#d8d23a", "#38cfd0", "#3bc24a", "#cf3fc6", "#d3382f", "#2f45c9"].forEach((f, i) => re(c, 10 + i * 13.4, 14, 13.5, 17, f)); for (let i = 0; i < 8; i += 1) { const v = Math.round((i / 7) * 255); re(c, 10 + i * 10, 62, 10.1, 9, `rgb(${v},${v},${v})`); } for (let i = 0; i < 40; i += 1) re(c, 12 + i * 1.95, 71, 0.95, 6, i % 2 ? "#fff" : "#111"); re(c, 0, 77, B, 14, "#d8d23a"); re(c, 42, 77, 16, 14, "#d3382f");
    c.restore(); kr(c, 50, 45, 40); st(c, "#fff", 0.9);
    text(c, "GROSI-TV", 50, 9.6, 5.6, "#111"); text(c, titel, 50, 39.4, 9.4, "#fff"); text(c, `TEMPO ${n + 1}`, 43, 50.4, 10.8, "#ffe14a");
  }

  // ---------------------------------------------------------------------------
  // Die Stube
  // ---------------------------------------------------------------------------
  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, hoch: true, T: null };
  const ebene = {};                                 // die Leinwände der Stube

  // Wo alles steht (CSS-Pixel). Hochkant füllt das Gerät die Breite, quer
  // steht es in der Mitte der Stube, das Bedienfeld rechts vom Bild.
  function aufteilen(w, h, frei) {
    const hoch = h - frei > w * 1.05;
    const L = { hoch, w, h, frei };
    if (hoch) {
      const platz = h - frei;
      let gw = Math.min(w - Math.max(10, w * 0.03), 760);
      const mass = (g) => { const bz = g * 0.042, sw = g - bz * 2, sh = sw * 0.9, ph = klemm(g * 0.19, 46, 120), kh = g * 0.25; return { bz, sw, sh, ph, kh, gh: bz + sh + bz * 0.7 + ph + bz * 0.7 }; };
      let m = mass(gw);
      while (m.kh * 0.86 + m.gh + Math.max(54, h * 0.12) > platz && gw > 160) { gw -= 4; m = mass(gw); }
      const rest = platz - (m.kh * 0.86 + m.gh);
      L.gx = (w - gw) / 2; L.gy = frei + m.kh * 0.86 + Math.min(rest * 0.2, 46); L.gw = gw; L.gh = m.gh; L.bz = m.bz;
      L.sx = L.gx + m.bz; L.sy = L.gy + m.bz; L.sw = m.sw; L.sh = m.sh;
      L.px = L.sx; L.py = L.sy + m.sh + m.bz * 0.7; L.pw = m.sw; L.ph = m.ph;
      L.kh = m.kh;
    } else {
      // Ganz flach (Telefon quer): Der Kater darf neben die Schildchen oben.
      const flach = h < 480, unten = Math.max(20, h * (flach ? 0.09 : 0.15));
      let sh = (h - frei * (flach ? 0.5 : 1) - unten) / 1.3;
      sh = Math.min(sh, (w * 0.86) / 1.44);
      const sw = sh / 0.9, bz = sh * 0.046, pw = sw * 0.2;
      L.gw = bz * 3 + sw + pw; L.gh = sh + bz * 2; L.kh = sh * 0.25; L.bz = bz;
      L.gx = (w - L.gw) / 2; L.gy = h - unten - L.gh - sh * 0.02;
      L.sx = L.gx + bz; L.sy = L.gy + bz; L.sw = sw; L.sh = sh;
      L.px = L.sx + sw + bz; L.py = L.sy; L.pw = pw; L.ph = sh;
    }
    L.kw = L.kh * 1.75; L.kx = L.gx + L.gw * (hoch ? 0.5 : h < 480 ? 0.84 : 0.52) - L.kw * 0.5; L.ky = L.gy - L.kh * 0.86;
    L.boden = L.gy + L.gh + L.gw * 0.018;            // Oberkante des Möbels
    // Das Fenster: hochkant hinter dem Kater, quer links an der Wand.
    if (hoch) { const fw = Math.min(w * 0.5, 330); L.fx = w * 0.07; L.fw = fw; L.fy = -20; L.fh = L.gy - 6 - L.fy - L.kh * 0.1; } else { L.fw = Math.max(40, Math.min(L.gx - w * 0.045, h * 0.36)); L.fx = (L.gx - L.fw) / 2 - w * 0.006; L.fy = Math.max(h * 0.1, 40); L.fh = h * 0.46; }
    return L;
  }

  // Holz: Grundton, Maserung, ein paar Astlöcher.
  function holz(c, x, y, w, h, saat, F, quer = true) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    re(c, x, y, w, h, F[0]);
    const r = malWuerfel(saat), lang = quer ? w : h, breit = quer ? h : w;
    for (let q = 0; q < breit; q += 1.4 + r() * 2.6) {
      const f = r() < 0.55 ? F[1] : F[2]; c.globalAlpha = 0.1 + r() * 0.28; c.beginPath();
      const a = r() * 9, b = 1 + r() * 3.4;
      for (let i = 0; i <= 14; i += 1) { const l = (i / 14) * lang, v = q + Math.sin(i * 0.5 + a) * b + Math.sin(i * 0.17 + a * 2) * b * 1.6; if (quer) c.lineTo(x + l, y + v); else c.lineTo(x + v, y + l); }
      c.strokeStyle = f; c.lineWidth = 0.6 + r() * 1.5; c.stroke();
    }
    c.globalAlpha = 1; c.restore();
  }
  const TEAK = ["#8a4b23", "#5d2c10", "#b26a35"], NUSS = ["#5e3317", "#3a1c0a", "#834c25"];

  function tapete(c, w, h, L) {
    // Siebzigerjahre: Ogee-Muster in Braun, Orange und Senf
    const g = Math.max(44, Math.min(w, h) * 0.125), k = flaeche(g * view.dpr, g * 1.5 * view.dpr), q = k.getContext("2d");
    q.scale(k.width / g, k.height / (g * 1.5));
    re(q, 0, 0, g, g * 1.5, "#8c4a1c");
    const tropfen = (x, y, s, f) => { q.beginPath(); q.moveTo(x, y - 0.75 * g * s); q.bezierCurveTo(x + 0.18 * g * s, y - 0.42 * g * s, x + 0.5 * g * s, y - 0.4 * g * s, x + 0.5 * g * s, y); q.bezierCurveTo(x + 0.5 * g * s, y + 0.4 * g * s, x + 0.18 * g * s, y + 0.42 * g * s, x, y + 0.75 * g * s); q.bezierCurveTo(x - 0.18 * g * s, y + 0.42 * g * s, x - 0.5 * g * s, y + 0.4 * g * s, x - 0.5 * g * s, y); q.bezierCurveTo(x - 0.5 * g * s, y - 0.4 * g * s, x - 0.18 * g * s, y - 0.42 * g * s, x, y - 0.75 * g * s); q.fillStyle = f; q.fill(); };
    for (const [x, y] of [[0, 0], [g, 0], [0, g * 1.5], [g, g * 1.5], [g / 2, g * 0.75]]) { tropfen(x, y, 0.95, "#c96a24"); tropfen(x, y, 0.72, "#e39a35"); tropfen(x, y, 0.52, "#8c4a1c"); tropfen(x, y, 0.32, "#f0c26a"); tropfen(x, y, 0.15, "#7a3512"); }
    c.save(); c.fillStyle = c.createPattern(k, "repeat"); c.scale(1 / view.dpr, 1 / view.dpr); c.fillRect(0, 0, w * view.dpr, h * view.dpr); c.restore();
    // Abendschatten: oben und aussen dunkler
    const mx = L.gx + L.gw / 2, my = L.gy + L.gh * 0.4;
    c.fillStyle = rgrad(c, mx, my, L.gw * 0.3, Math.max(w, h) * 0.8, 0, "rgba(40,14,10,.32)", 0.5, "rgba(36,12,14,.62)", 1, "rgba(20,6,14,.88)"); c.fillRect(0, 0, w, h);
  }

  // Der Himmel im Fenster, je Block ein anderer.
  const HIMMEL = [
    ["#5f79b8", "#f2a65e", "#ffdf9a", "#7a5a78", "abend"], ["#35386f", "#c0506a", "#ff9f5a", "#4b2f52", "rot"], ["#121b4a", "#3b4f96", "#8f86b8", "#1d2147", "blau"],
    ["#060a24", "#12204f", "#2a3d78", "#0c1230", "nacht"], ["#151a2c", "#2f3a55", "#54607c", "#12172a", "schnee"], ["#04101f", "#0b3242", "#1f6a62", "#071722", "licht"], ["#2a1c4a", "#a04a78", "#ffc08a", "#33203f", "morgen"],
  ];
  function himmelMalen(k, n) {
    const c = k.getContext("2d"), w = k.width, h = k.height, F = HIMMEL[n % HIMMEL.length], r = malWuerfel(300 + n);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = grad(c, 0, 0, 0, h, 0, F[0], 0.62, F[1], 0.85, F[2]); c.fillRect(0, 0, w, h);
    if (n % 7 >= 2) for (let i = 0; i < 46; i += 1) kr(c, r() * w, r() * h * 0.7, (0.4 + r() * 1.1) * w / 220, `rgba(255,250,230,${0.3 + r() * 0.6})`);
    if (F[4] === "abend") { c.fillStyle = rgrad(c, w * 0.62, h * 0.7, 2, w * 0.7, 0, "rgba(255,244,190,1)", 0.12, "rgba(255,214,120,.8)", 1, "rgba(255,180,90,0)"); c.fillRect(0, 0, w, h); }
    if (F[4] === "nacht" || F[4] === "blau") { const g = w * (F[4] === "nacht" ? 0.13 : 0.07), mx = w * 0.66, my = h * 0.42; c.fillStyle = rgrad(c, mx, my, g * 0.6, g * 3.4, 0, "rgba(230,236,255,.5)", 1, "rgba(200,215,255,0)"); c.fillRect(0, 0, w, h); kr(c, mx, my, g, "#f7f2da"); kr(c, mx - g * 0.3, my - g * 0.2, g * 0.22, "#e3dcc0"); kr(c, mx + g * 0.3, my + g * 0.3, g * 0.16, "#e3dcc0"); }
    if (F[4] === "licht") for (let i = 0; i < 26; i += 1) { const x = (i / 26) * w; c.fillStyle = grad(c, 0, h * 0.1, 0, h * 0.7, 0, "rgba(90,255,190,0)", 0.6, `rgba(90,255,190,${0.16 + 0.12 * Math.sin(i * 0.7)})`, 1, "rgba(90,255,190,0)"); c.fillRect(x, h * (0.12 + 0.08 * Math.sin(i * 0.5)), w / 20, h * 0.56); }
    // Dächer und Hügel draussen
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.84); c.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.55, h * 0.84); c.quadraticCurveTo(w * 0.8, h * 0.76, w, h * 0.86); c.lineTo(w, h); c.closePath(); c.fillStyle = F[3]; c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1;
    for (let i = 0; i < 6; i += 1) { const x = (i / 6) * w - 4, b = w * 0.19, y = h * (0.9 + (i % 3) * 0.02); vl(c, [x, h, x, y, x + b / 2, y - b * 0.42, x + b, y, x + b, h], F[3]); if (n % 7 >= 1) { re(c, x + b * 0.28, y + b * 0.1, b * 0.13, b * 0.16, "#ffd27a"); if (i % 2) re(c, x + b * 0.58, y + b * 0.1, b * 0.13, b * 0.16, "#ffb95a"); } if (F[4] === "schnee") vl(c, [x - 2, y, x + b / 2, y - b * 0.46, x + b + 2, y, x + b * 0.86, y, x + b / 2, y - b * 0.3, x + b * 0.14, y], "#eef3ff"); }
    if (F[4] === "schnee") for (let i = 0; i < 90; i += 1) kr(c, r() * w, r() * h, (0.7 + r() * 1.7) * w / 220, `rgba(255,255,255,${0.5 + r() * 0.5})`);
  }

  function blume(c, x, y, g) {
    // Ein Gummibaum: grosse, glänzende Blätter
    const B0 = [[0, -1.02, -0.15, 0.4], [-0.32, -0.8, -0.9, 0.42], [0.34, -0.76, 0.85, 0.42], [-0.42, -0.45, -1.35, 0.4], [0.44, -0.42, 1.3, 0.42], [-0.14, -0.66, -0.5, 0.34], [0.16, -0.6, 0.45, 0.34], [-0.2, -0.28, -1.7, 0.3], [0.22, -0.24, 1.75, 0.3]];
    c.save(); c.translate(x, y); c.scale(g, g);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.05, -0.5, 0, -0.95); st(c, "#3a2412", 0.05);
    for (const [bx, by, w, l] of B0) { c.save(); c.translate(bx * 0.4, by + 0.1); c.rotate(w); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(0.2, -l * 0.3, 0.19, -l * 0.85, 0, -l * 1.15); c.bezierCurveTo(-0.19, -l * 0.85, -0.2, -l * 0.3, 0, 0); c.fillStyle = grad(c, -0.15, 0, 0.17, 0, 0, "#0f3a26", 0.49, "#2f7d4a", 0.51, "#1d5a35", 1, "#4da869"); c.fill(); c.restore(); }
    c.restore();
  }

  function stubeMalen(L) {
    const k = ebene.grund, w = L.w, h = L.h, d = view.dpr;
    k.width = Math.round(w * d); k.height = Math.round(h * d);
    const c = k.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0);
    tapete(c, w, h, L);
    const hoch = L.hoch, m = L.gw / 400;
    // --- Fenster mit Vorhang -------------------------------------------------------
    const F = [L.fx, L.fy, L.fw, L.fh], fr = Math.max(5, L.fw * 0.045);
    re(c, F[0] - fr * 1.7 + 3, F[1] - fr + 5, F[2] + fr * 3.4, F[3] + fr * 2.4, "rgba(0,0,0,.4)");
    re(c, F[0] - fr * 1.7, F[1] - fr * 1.7, F[2] + fr * 3.4, F[3] + fr * 3.4, "#e9dcc2"); re(c, F[0] - fr * 0.7, F[1] - fr * 0.7, F[2] + fr * 1.4, F[3] + fr * 1.4, "#c8b690");
    c.clearRect(F[0], F[1], F[2], F[3]);
    re(c, F[0] + F[2] / 2 - fr * 0.45, F[1], fr * 0.9, F[3], "#e9dcc2"); re(c, F[0], F[1] + F[3] * 0.36, F[2], fr * 0.7, "#e9dcc2");
    re(c, F[0] - fr * 2.6, F[1] + F[3] + fr * 0.9, F[2] + fr * 5.2, fr * 1.5, "#f3e8d0"); re(c, F[0] - fr * 2.6, F[1] + F[3] + fr * 2.1, F[2] + fr * 5.2, fr * 0.5, "rgba(0,0,0,.35)");
    // Geranien auf dem Sims
    if (!hoch) for (let i = 0; i < 3; i += 1) { const x = F[0] + F[2] * (0.2 + i * 0.3), y = F[1] + F[3] + fr * 0.9; vl(c, [x - fr * 1.5, y - fr * 2.4, x + fr * 1.5, y - fr * 2.4, x + fr * 1.1, y, x - fr * 1.1, y], "#a8492c"); const r = malWuerfel(320 + i); for (let q = 0; q < 12; q += 1) kr(c, x + (r() - 0.5) * fr * 4, y - fr * 3 - r() * fr * 2.4, fr * 0.7, "#2f6b3a"); for (let q = 0; q < 9; q += 1) kr(c, x + (r() - 0.5) * fr * 3.6, y - fr * 4 - r() * fr * 2.4, fr * 0.6, r() < 0.5 ? "#e8364c" : "#ff6a6a"); }
    const vorhang = (x, b, s) => { for (let i = 0; i < 7; i += 1) { const q = b / 7, x0 = x + i * q; c.fillStyle = grad(c, x0, 0, x0 + q, 0, 0, "#6e2a1e", 0.45, "#c25a34", 1, "#5c2018"); c.beginPath(); c.moveTo(x0, F[1] - fr * 3); c.lineTo(x0 + q + 0.5, F[1] - fr * 3); c.quadraticCurveTo(x0 + q * 0.5 + (s ? 4 : -4), F[1] + F[3] * 0.6, x0 + q + (s ? 3 : -3), F[1] + F[3] + fr * 4); c.lineTo(x0 + (s ? 3 : -3), F[1] + F[3] + fr * 4); c.quadraticCurveTo(x0 - q * 0.5 + (s ? 4 : -4), F[1] + F[3] * 0.6, x0, F[1] - fr * 3); c.fill(); } };
    vorhang(F[0] - fr * 3.2, F[2] * 0.2, 0); vorhang(F[0] + F[2] * 0.86, F[2] * 0.2, 1); if (!hoch) { re(c, F[0] - fr * 4.4, F[1] - fr * 4, F[2] + fr * 8.8, fr * 1.2, "#3a1c0a"); kr(c, F[0] - fr * 4.6, F[1] - fr * 3.4, fr * 1.1, "#c98a3a"); kr(c, F[0] + F[2] + fr * 4.6, F[1] - fr * 3.4, fr * 1.1, "#c98a3a"); }
    // --- Bilder und die Kuckucksuhr ---------------------------------------------------
    const rahmen = (x, y, b, hh, n) => { re(c, x + 3, y + 4, b, hh, "rgba(0,0,0,.45)"); holz(c, x, y, b, hh, 330 + n, NUSS); re(c, x + b * 0.09, y + b * 0.09, b * 0.82, hh - b * 0.18, "#f0e6cf"); c.save(); c.beginPath(); c.rect(x + b * 0.16, y + b * 0.16, b * 0.68, hh - b * 0.32); c.clip(); const ix = x + b * 0.16, iy = y + b * 0.16, iw = b * 0.68, ih = hh - b * 0.32;
      if (n === 0) { c.fillStyle = grad(c, 0, iy, 0, iy + ih, 0, "#9ec9e2", 1, "#e9f1ea"); c.fillRect(ix, iy, iw, ih); vl(c, [ix, iy + ih * 0.8, ix + iw * 0.3, iy + ih * 0.42, ix + iw * 0.44, iy + ih * 0.56, ix + iw * 0.62, iy + ih * 0.16, ix + iw * 0.76, iy + ih * 0.42, ix + iw, iy + ih * 0.62, ix + iw, iy + ih, ix, iy + ih], "#6f8296"); vl(c, [ix + iw * 0.62, iy + ih * 0.16, ix + iw * 0.7, iy + ih * 0.31, ix + iw * 0.62, iy + ih * 0.36, ix + iw * 0.54, iy + ih * 0.32], "#fff"); re(c, ix, iy + ih * 0.78, iw, ih * 0.3, "#5b8a4a"); } else { re(c, ix, iy, iw, ih, "#b9a27e"); const gx = ix + iw / 2, gy = iy + ih * 0.42, g = iw * 0.21; c.fillStyle = rgrad(c, gx, gy, g * 0.4, iw * 0.7, 0, "#d9c39c", 1, "#94805c"); c.fillRect(ix, iy, iw, ih); c.beginPath(); c.moveTo(ix + iw * 0.06, iy + ih); c.quadraticCurveTo(ix + iw * 0.14, iy + ih * 0.7, gx, iy + ih * 0.66); c.quadraticCurveTo(ix + iw * 0.86, iy + ih * 0.7, ix + iw * 0.94, iy + ih); c.closePath(); c.fillStyle = "#5a3f52"; c.fill(); for (let i = 0; i < 5; i += 1) kr(c, gx - g * 0.7 + i * g * 0.35, iy + ih * 0.7 + Math.abs(i - 2) * -g * 0.08 + g * 0.16, g * 0.13, "#fdf6e4"); kr(c, gx, gy - g * 1.18, g * 0.52, "#e9e4da"); kr(c, gx, gy - g * 0.2, g * 1.22, "#f1ede4"); ell(c, gx, gy + g * 0.12, g * 0.92, g * 1.06, "#ecc9a2"); c.beginPath(); c.moveTo(gx - g * 0.96, gy); c.quadraticCurveTo(gx - g * 0.6, gy - g * 0.75, gx, gy - g * 0.62); c.quadraticCurveTo(gx + g * 0.6, gy - g * 0.75, gx + g * 0.96, gy); c.quadraticCurveTo(gx + g * 0.9, gy - g * 1.25, gx, gy - g * 1.3); c.quadraticCurveTo(gx - g * 0.9, gy - g * 1.25, gx - g * 0.96, gy); c.fillStyle = "#f7f3ea"; c.fill(); for (const q of [-1, 1]) { kr(c, gx + q * g * 0.37, gy + g * 0.02, g * 0.29, "rgba(255,255,255,.5)"); kr(c, gx + q * g * 0.37, gy + g * 0.02, g * 0.29); st(c, "#4a3222", Math.max(0.7, g * 0.08)); kr(c, gx + q * g * 0.37, gy + g * 0.04, g * 0.08, "#2a1a10"); ell(c, gx + q * g * 0.52, gy + g * 0.46, g * 0.2, g * 0.13, "rgba(226,120,100,.5)"); } str(c, gx - g * 0.09, gy, gx + g * 0.09, gy, "#4a3222", Math.max(0.6, g * 0.07)); c.beginPath(); c.arc(gx, gy + g * 0.42, g * 0.34, 0.25, Math.PI - 0.25); st(c, "#a4483c", Math.max(0.8, g * 0.1)); }
      c.restore(); };
    const uhr = (x, y, g) => { c.save(); c.translate(x, y); c.scale(g, g); re(c, -0.42, 0.7, 0.03, 1.1, "#c9a14a"); re(c, 0.36, 0.7, 0.03, 0.8, "#c9a14a"); ell(c, -0.4, 1.9, 0.08, 0.17, "#7a4a1e"); ell(c, 0.38, 1.6, 0.08, 0.17, "#7a4a1e"); re(c, -0.02, 0.7, 0.04, 0.5, "#c9a14a"); kr(c, 0, 1.25, 0.11, "#d9b04a"); vl(c, [-0.62, 0.78, -0.62, -0.1, 0.62, -0.1, 0.62, 0.78], "#6b3a18"); vl(c, [-0.86, 0.02, 0, -0.8, 0.86, 0.02, 0.72, 0.14, 0, -0.56, -0.72, 0.14], "#3f200c"); for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) ell(c, s * (0.25 + i * 0.18), -0.6 + i * 0.18, 0.13, 0.07, "#2f6b3a", s * 0.8); kr(c, 0, 0.36, 0.33, "#f4e8cc"); kr(c, 0, 0.36, 0.33); st(c, "#3f200c", 0.05); for (let i = 0; i < 12; i += 1) { const w = i * TAU / 12; kr(c, Math.cos(w) * 0.26, 0.36 + Math.sin(w) * 0.26, 0.022, "#3f200c"); } str(c, 0, 0.36, 0.05, 0.14, "#1a0d05", 0.035); str(c, 0, 0.36, 0.17, 0.42, "#1a0d05", 0.045); rd(c, -0.14, -0.32, 0.28, 0.3, 0.12, "#1a0d05"); c.restore(); };
    if (hoch) { const x = w * 0.72, y = Math.max(L.frei - 6, 40), b = w * 0.2; rahmen(x, y + 4, b, b * 1.12, 1); } else {
      const rx = L.gx + L.gw + (w - L.gx - L.gw) * 0.5, b = Math.min(w * 0.085, h * 0.17);
      uhr(rx + b * 0.62, h * 0.24, b * 0.42); rahmen(rx - b * 1.32, h * 0.14, b, b * 1.2, 1); rahmen(rx - b * 1.44, h * 0.14 + b * 1.42, b * 1.24, b * 0.94, 0);
    }
    // --- Das Möbel ------------------------------------------------------------------------
    const y0 = L.boden, tief = h - y0, mx0 = hoch ? 0 : Math.max(0, L.gx - L.gw * 0.16), mw = hoch ? w : Math.min(w, L.gw * 1.32);
    const boden = hoch ? h : h - Math.max(8, h * 0.035);
    if (!hoch) { holz(c, 0, h - h * 0.075, w, h * 0.075, 341, ["#4a2712", "#2a1206", "#6b3c1c"]); re(c, 0, h - h * 0.075, w, 2, "rgba(255,200,140,.2)"); re(c, 0, h - h * 0.095, w, h * 0.02, "#3a1c0a"); }
    if (!hoch) { re(c, mx0 + mw * 0.04, boden - 4, mw * 0.03, h - boden + 4, "#241005"); re(c, mx0 + mw * 0.93, boden - 4, mw * 0.03, h - boden + 4, "#241005"); }
    holz(c, mx0, y0, mw, boden - y0, 342, TEAK); c.fillStyle = grad(c, 0, y0, 0, boden, 0, "rgba(255,210,150,.12)", 0.12, "rgba(0,0,0,.1)", 1, "rgba(10,2,0,.62)"); c.fillRect(mx0, y0, mw, boden - y0);
    const platte = Math.max(9, tief * 0.1); re(c, mx0, y0 + platte, mw, 2.4, "rgba(0,0,0,.5)"); re(c, mx0, y0, mw, 1.6, "rgba(255,220,170,.55)");
    // Schubladen mit Knöpfen
    const n = hoch ? 2 : 3, th = boden - y0 - platte - 8; if (th > 26) for (let i = 0; i < n; i += 1) { const b = mw / n, x = mx0 + i * b + b * 0.04; re(c, x, y0 + platte + 7, b * 0.92, th - 4, "rgba(0,0,0,.28)"); holz(c, x + 2, y0 + platte + 8, b * 0.92 - 4, th - 7, 344 + i, TEAK); c.fillStyle = grad(c, 0, y0 + platte, 0, boden, 0, "rgba(0,0,0,.12)", 1, "rgba(10,2,0,.6)"); c.fillRect(x + 2, y0 + platte + 8, b * 0.92 - 4, th - 7); re(c, x + 2, y0 + platte + 8, b * 0.92 - 4, 1.4, "rgba(255,210,160,.3)"); const kx = x + b * 0.46, ky = y0 + platte + 8 + Math.min(th * 0.42, 60); kr(c, kx + 1.5, ky + 2.5, 7 * m + 2, "rgba(0,0,0,.45)"); c.fillStyle = rgrad(c, kx - 2, ky - 3, 1, 8 * m + 2, 0, "#fff0c0", 0.4, "#c98a3a", 1, "#5f3510"); kr(c, kx, ky, 6 * m + 2); c.fill(); }
    // --- Häkeldeckli unter dem Gerät ----------------------------------------------------------
    const dx = L.gx + L.gw * 0.03, dw = L.gw * 0.94, z = 13, zb = dw / z, zh = Math.min(zb * 0.9, tief * 0.44);
    c.save(); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 5 * d; c.shadowOffsetY = 2 * d; c.beginPath(); c.moveTo(dx, y0 - 1.5); for (let i = 0; i < z; i += 1) c.arc(dx + zb * (i + 0.5), y0 + zh * 0.42, zb / 2, Math.PI, 0, true); c.lineTo(dx + dw, y0 - 1.5); c.closePath(); c.fillStyle = "#f7f0df"; c.fill(); c.restore();
    for (let i = 0; i < z; i += 1) { const x = dx + zb * (i + 0.5), y = y0 + zh * 0.42; for (let q = 0; q < 7; q += 1) { const w0 = q * Math.PI / 6; ell(c, x + Math.cos(w0) * zb * 0.32, y + Math.sin(w0) * zb * 0.32, zb * 0.055, zb * 0.075, "#8a5a34", w0 + Math.PI / 2); } kr(c, x, y + zb * 0.05, zb * 0.1, "#8a5a34"); kr(c, x, y + zb * 0.05, zb * 0.045, "#f7f0df"); } for (let i = 0; i < z * 2; i += 1) kr(c, dx + zb * 0.5 * (i + 0.5), y0 + zh * 0.12, zb * 0.06, "#8a5a34");
    // --- Der Fernseher ----------------------------------------------------------------------------
    const G = [L.gx, L.gy, L.gw, L.gh], rad = L.gw * 0.035;
    c.save(); c.shadowColor = "rgba(0,0,0,.7)"; c.shadowBlur = 26 * d; c.shadowOffsetY = 8 * d; rd(c, G[0], G[1], G[2], G[3], rad, "#2a1206"); c.restore();
    for (const s of [0.12, 0.88]) vl(c, [G[0] + G[2] * s - 9 * m, G[1] + G[3] - 2, G[0] + G[2] * s + 9 * m, G[1] + G[3] - 2, G[0] + G[2] * s + 6 * m, y0 + 1, G[0] + G[2] * s - 6 * m, y0 + 1], "#1a0a03");
    c.save(); rd(c, G[0], G[1], G[2], G[3], rad); c.clip(); holz(c, G[0], G[1], G[2], G[3], 350, ["#a5602c", "#6b3210", "#cf8a4a"]); c.fillStyle = grad(c, 0, G[1], 0, G[1] + G[3], 0, "rgba(255,226,170,.34)", 0.06, "rgba(255,220,160,0)", 0.7, "rgba(0,0,0,.12)", 1, "rgba(0,0,0,.5)"); c.fillRect(G[0], G[1], G[2], G[3]); c.restore();
    rd(c, G[0] + 0.8, G[1] + 0.8, G[2] - 1.6, G[3] - 1.6, rad); st(c, "rgba(255,220,160,.35)", 1.4);
    // Chromrahmen und schwarze Maske
    const S = [L.sx, L.sy, L.sw, L.sh], cr = L.bz * 0.42, sr = L.sw * 0.075;
    rd(c, S[0] - cr, S[1] - cr, S[2] + cr * 2, S[3] + cr * 2, sr + cr, "#1a0a03"); c.fillStyle = grad(c, S[0], S[1], S[0] + S[2] * 0.4, S[1] + S[3], 0, "#fff6e0", 0.3, "#9a8c78", 0.55, "#f3e6cc", 0.8, "#6b5d4a", 1, "#d8c7a6"); rd(c, S[0] - cr * 0.86, S[1] - cr * 0.86, S[2] + cr * 1.72, S[3] + cr * 1.72, sr + cr * 0.8); c.fill(); rd(c, S[0] - cr * 0.34, S[1] - cr * 0.34, S[2] + cr * 0.68, S[3] + cr * 0.68, sr + cr * 0.3, "#0b0a0c");
    pultMalen(c, L);
    // --- Links und rechts vom Gerät -----------------------------------------------------------------
    if (hoch) { if (tief > 70) { const g = Math.min(tief * 0.9, w * 0.42); blume(c, w * 1.0, y0 + tief * 0.55 + g * 0.3, g); } } else {
      const g = Math.min(h * 0.4, L.gx * 1.0); const px = L.gx * 0.34, py = h * 0.93; blume(c, px, py - g * 0.3, g); vl(c, [px - g * 0.22, py - g * 0.34, px + g * 0.22, py - g * 0.34, px + g * 0.16, py, px - g * 0.16, py], "#d98a2a"); re(c, px - g * 0.24, py - g * 0.37, g * 0.48, g * 0.06, "#f0a63c"); for (let i = 0; i < 4; i += 1) kr(c, px - g * 0.13 + i * g * 0.087, py - g * 0.17, g * 0.03, "#7a3512");
      // Stehlampe rechts
      const lx = L.gx + L.gw + (w - L.gx - L.gw) * 0.64, ly = h * 0.95, lh = h * 0.42, lb = Math.min(h * 0.115, (w - L.gx - L.gw) * 0.3); c.fillStyle = rgrad(c, lx, ly - lh, 4, lb * 3.4, 0, "rgba(255,206,120,.62)", 0.4, "rgba(255,180,90,.22)", 1, "rgba(255,170,80,0)"); c.fillRect(lx - lb * 3.4, ly - lh - lb * 3.4, lb * 6.8, lb * 6.8); re(c, lx - 2.4, ly - lh, 5, lh, "#c98a3a"); ell(c, lx, ly, lb * 0.5, lb * 0.12, "#8a5a24"); c.fillStyle = grad(c, 0, ly - lh - lb * 0.72, 0, ly - lh + lb * 0.42, 0, "#ffb85a", 0.5, "#fff0bd", 1, "#ffb14a"); vl(c, [lx - lb * 0.56, ly - lh - lb * 0.72, lx + lb * 0.56, ly - lh - lb * 0.72, lx + lb, ly - lh + lb * 0.42, lx - lb, ly - lh + lb * 0.42]); c.fill(); for (let i = -3; i < 4; i += 1) str(c, lx + i * lb * 0.17, ly - lh - lb * 0.7, lx + i * lb * 0.29, ly - lh + lb * 0.4, "rgba(180,90,20,.35)", 1); for (let i = 0; i < 17; i += 1) { const x = lx - lb + (i / 16) * lb * 2; re(c, x - 0.8, ly - lh + lb * 0.42, 1.6, lb * 0.13, "#c9672a"); }
    }
  }

  // Das Bedienfeld ohne Lichter: Fassungen, Drehknöpfe, Lautsprecher.
  function pultMalen(c, L) {
    const { px, py, pw, ph, hoch } = L, r = Math.min(pw, ph) * 0.09;
    rd(c, px, py, pw, ph, r, "#1a120d"); c.fillStyle = grad(c, 0, py, 0, py + ph, 0, "#3b2c22", 0.5, "#271b14", 1, "#17100b"); rd(c, px + 1.4, py + 1.4, pw - 2.8, ph - 2.8, r); c.fill(); rd(c, px + 1, py + 1, pw - 2, ph - 2, r); st(c, "rgba(232,200,140,.4)", 1.2);
    const P = pultMasse(L);
    // LED-Fenster
    rd(c, P.lx - 3, P.ly - 3, P.lw + 6, P.lh + 6, 5, "#c9b48a"); rd(c, P.lx - 1.4, P.ly - 1.4, P.lw + 2.8, P.lh + 2.8, 4, "#050805");
    // Fassungen der Sicherungen
    for (let i = 0; i < 3; i += 1) { const x = P.sx + (hoch ? i * P.sd : 0), y = P.sy + (hoch ? 0 : i * P.sd); rd(c, x - P.sw / 2 - 2, y - P.sh / 2 - 2, P.sw + 4, P.sh + 4, 5, "#0b0705"); }
    text(c, "SICHERUNGEN", hoch ? P.sx + P.sd : P.sx, hoch ? P.sy + P.sh / 2 + ph * 0.13 : P.sy - P.sh / 2 - pw * 0.13, hoch ? ph * 0.115 : pw * 0.092, "#d9bf8a", NORMAL, "center", 800);
    // Drehknöpfe
    for (const [x, y, g] of P.k) { kr(c, x + 1.6, y + 3, g, "rgba(0,0,0,.6)"); c.fillStyle = grad(c, x - g, y - g, x + g, y + g, 0, "#fff3d6", 0.35, "#b39a70", 0.6, "#6b5636", 1, "#d9c08e"); kr(c, x, y, g); c.fill(); for (let i = 0; i < 26; i += 1) { const w = i * TAU / 26; str(c, x + Math.cos(w) * g * 0.84, y + Math.sin(w) * g * 0.84, x + Math.cos(w) * g * 0.98, y + Math.sin(w) * g * 0.98, "rgba(50,30,10,.5)", 1); } c.fillStyle = grad(c, x - g * 0.6, y - g * 0.6, x + g * 0.6, y + g * 0.6, 0, "#8d7850", 1, "#f3e3bd"); kr(c, x, y, g * 0.66); c.fill(); str(c, x, y, x + g * 0.36, y - g * 0.46, "#2a1a0a", Math.max(1.6, g * 0.13)); }
    // Lautsprecher
    if (P.g) { const [gx, gy, gw, gh] = P.g; for (let y = gy; y < gy + gh; y += Math.max(3.4, gh / 14)) { rd(c, gx, y, gw, Math.max(1.6, gh / 34), 1, "#080503"); re(c, gx, y + Math.max(1.6, gh / 34), gw, 0.6, "rgba(232,200,140,.25)"); } }
    text(c, "GROSI COLOR", hoch ? P.k[0][0] - ph * 0 + (P.k[1][0] - P.k[0][0]) / 2 : px + pw / 2, hoch ? py + ph * 0.87 : py + ph * 0.965, hoch ? ph * 0.115 : pw * 0.092, "#d9bf8a", SERIF, "center", 700);
  }
  function pultMasse(L) {
    const { px, py, pw, ph, hoch } = L;
    if (hoch) return { lx: px + ph * 0.18, ly: py + ph * 0.22, lw: ph * 0.98, lh: ph * 0.56, sx: px + pw * 0.44, sy: py + ph * 0.42, sd: ph * 0.44, sw: ph * 0.26, sh: ph * 0.52, k: [[px + pw - ph * 1.12, py + ph * 0.43, ph * 0.27], [px + pw - ph * 0.44, py + ph * 0.43, ph * 0.27]], g: null };
    return { lx: px + pw * 0.12, ly: py + pw * 0.14, lw: pw * 0.76, lh: pw * 0.44, sx: px + pw * 0.5, sy: py + ph * 0.32, sd: ph * 0.085, sw: pw * 0.66, sh: ph * 0.062, k: [[px + pw * 0.5, py + ph * 0.625, pw * 0.22]], g: [px + pw * 0.14, py + ph * 0.735, pw * 0.72, ph * 0.19] };
  }

  // Was am Bedienfeld leuchtet: die Kanalnummer und die drei Sicherungen.
  const SEG = ["1110111", "0010010", "1011101", "1011011", "0111010", "1101011", "1101111", "1010010", "1111111", "1111011"];
  function ziffer(c, n, x, y, b, h) {
    const d = b * 0.17, s = SEG[n], T = [[x + d, y, b - 2 * d, d], [x, y + d * 0.7, d, h / 2 - d], [x + b - d, y + d * 0.7, d, h / 2 - d], [x + d, y + h / 2 - d / 2, b - 2 * d, d], [x, y + h / 2 + d * 0.3, d, h / 2 - d], [x + b - d, y + h / 2 + d * 0.3, d, h / 2 - d], [x + d, y + h - d, b - 2 * d, d]];
    T.forEach((t, i) => rd(c, t[0], t[1], t[2], t[3], d * 0.4, s[i] === "1" ? "#5dff7a" : "rgba(70,255,110,.09)"));
  }
  const pult = { bild: "", neu: true };
  function pultLichter(L, nr, sicher, blitz) {
    // Nur wenn sich etwas ändert: Die glühenden Drähte flackern nicht je Bild.
    const zeichen = `${nr}|${sicher}|${blitz > 0 ? Math.ceil(blitz * 8) : 0}`;
    if (!pult.neu && pult.bild === zeichen) return;
    pult.bild = zeichen; pult.neu = false;
    const k = ebene.pult, c = k.getContext("2d"), d = view.dpr, P = pultMasse(L);
    c.setTransform(d, 0, 0, d, -L.px * d, -L.py * d); c.clearRect(L.px, L.py, L.pw, L.ph);
    c.fillStyle = rgrad(c, P.lx + P.lw / 2, P.ly + P.lh / 2, 2, P.lw * 0.75, 0, "rgba(70,255,110,.3)", 1, "rgba(70,255,110,0)"); c.fillRect(P.lx, P.ly, P.lw, P.lh);
    const zh = P.lh * 0.74, zb = zh * 0.52, x0 = P.lx + P.lw / 2 - zb * 1.12, t = String(nr % 100).padStart(2, "0");
    if (nr > 0) { ziffer(c, Number(t[0]), x0, P.ly + (P.lh - zh) / 2, zb, zh); ziffer(c, Number(t[1]), x0 + zb * 1.24, P.ly + (P.lh - zh) / 2, zb, zh); } else { rd(c, x0 + zb * 0.1, P.ly + P.lh * 0.46, zb * 0.8, zb * 0.17, 1, "#5dff7a"); rd(c, x0 + zb * 1.34, P.ly + P.lh * 0.46, zb * 0.8, zb * 0.17, 1, "#5dff7a"); }
    for (let i = 0; i < 3; i += 1) {
      const x = P.sx + (L.hoch ? i * P.sd : 0), y = P.sy + (L.hoch ? 0 : i * P.sd), an = i < sicher, w = P.sw, h = P.sh, bricht = i === sicher && blitz > 0;
      c.save(); c.translate(x, y); if (!L.hoch) c.rotate(-Math.PI / 2); const b = L.hoch ? w : h, l = L.hoch ? h : w;
      if (an || bricht) { const f = bricht ? "255,255,240" : "255,180,70"; c.fillStyle = rgrad(c, 0, 0, 1, l * 0.8, 0, `rgba(${f},.75)`, 1, `rgba(${f},0)`); c.fillRect(-l * 0.8, -l * 0.8, l * 1.6, l * 1.6); }
      c.fillStyle = an ? grad(c, -b / 2, 0, b / 2, 0, 0, "#ffb74a", 0.4, "#fff3c4", 1, "#ff9a2a") : grad(c, -b / 2, 0, b / 2, 0, 0, "#2b2523", 0.4, "#5a504b", 1, "#171312"); rd(c, -b / 2, -l * 0.32, b, l * 0.64, b * 0.2); c.fill();
      if (an) { c.beginPath(); c.moveTo(0, -l * 0.3); for (let q = -3; q <= 3; q += 1) c.lineTo((q % 2 ? 1 : -1) * b * 0.14, q * l * 0.08); c.lineTo(0, l * 0.3); st(c, "#c2410c", Math.max(1.2, b * 0.1)); } else { str(c, 0, -l * 0.3, -b * 0.12, -l * 0.1, "#0b0807", b * 0.12); str(c, 0, l * 0.3, b * 0.1, l * 0.12, "#0b0807", b * 0.12); ell(c, 0, 0, b * 0.4, l * 0.2, "rgba(0,0,0,.6)"); }
      for (const s of [-1, 1]) { c.fillStyle = grad(c, -b / 2, 0, b / 2, 0, 0, "#8d8a86", 0.35, "#fff", 1, "#6b6763"); rd(c, -b * 0.56, s < 0 ? -l / 2 : l * 0.3, b * 1.12, l * 0.2, b * 0.08); c.fill(); }
      re(c, -b * 0.26, -l * 0.26, b * 0.12, l * 0.5, "rgba(255,255,255,.55)"); c.restore();
    }
  }

  // Das Glas: Wölbung, Zeilen, dunkle Ecken, eine Spiegelung vom Fenster –
  // einmal gemalt und als eigene Ebene über das Bild gelegt.
  function glasMalen(L) {
    const k = ebene.glas, d = view.dpr, w = L.sw, h = L.sh; k.width = Math.round(w * d); k.height = Math.round(h * d);
    const c = k.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0);
    // Zeilen: jede zweite etwas dunkler, in ganzen Bildpunkten
    const z = Math.max(2, Math.round(h * d / 150)); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "rgba(4,2,16,.11)"; for (let y = 0; y < k.height; y += z * 2) c.fillRect(0, y, k.width, z); c.setTransform(d, 0, 0, d, 0, 0);
    c.save(); c.scale(1, h / w); c.fillStyle = rgrad(c, w / 2, w / 2, w * 0.36, w * 0.74, 0, "rgba(0,0,0,0)", 0.6, "rgba(4,0,12,.22)", 1, "rgba(2,0,8,.78)"); c.fillRect(0, 0, w, w); c.restore();
    // Spiegelung
    c.save(); c.globalAlpha = 0.11; c.fillStyle = "#fff"; vl(c, [w * 0.07, h * 0.1, w * 0.25, h * 0.055, w * 0.24, h * 0.3, w * 0.075, h * 0.33]); c.fill(); c.restore();
    c.beginPath(); c.moveTo(w * 0.05, h * 0.07); c.bezierCurveTo(w * 0.3, h * 0.018, w * 0.7, h * 0.018, w * 0.95, h * 0.07); c.bezierCurveTo(w * 0.7, h * 0.05, w * 0.3, h * 0.05, w * 0.05, h * 0.07); c.fillStyle = "rgba(255,255,255,.22)"; c.fill();
    // Die Maske: Ecken rund, Seiten leicht gewölbt; ausserhalb schwarz
    const e = w * 0.012, r = w * 0.075; c.beginPath(); c.rect(-1, -1, w + 2, h + 2); c.moveTo(r, e); c.quadraticCurveTo(w / 2, -e * 0.4, w - r, e); c.quadraticCurveTo(w - e, e, w - e, r); c.quadraticCurveTo(w + e * 0.4, h / 2, w - e, h - r); c.quadraticCurveTo(w - e, h - e, w - r, h - e); c.quadraticCurveTo(w / 2, h + e * 0.4, r, h - e); c.quadraticCurveTo(e, h - e, e, h - r); c.quadraticCurveTo(-e * 0.4, h / 2, e, r); c.quadraticCurveTo(e, e, r, e); c.closePath(); c.fillStyle = "#0b0a0c"; c.fill("evenodd");
  }

  // Das Licht des Fernsehers in der Stube: ein kleines Bild, das der Browser
  // weich vergrössert. Neu gemalt nur beim Umschalten.
  let lichtJetzt = "";
  function lichtMalen(L, f, stark) {
    const zeichen = `${f}|${stark}`; if (zeichen === lichtJetzt) return; lichtJetzt = zeichen;
    const k = ebene.licht, w = k.width, h = k.height, c = k.getContext("2d"), sx = w / L.w, sy = h / L.h, mx = (L.sx + L.sw / 2) * sx, my = (L.sy + L.sh / 2) * sy, ry = (L.hoch ? L.sw * 1.15 : L.sh * 1.45) * sy, rx = (L.hoch ? L.sw * 1.0 : L.sw * 1.3) * sx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.save(); c.translate(mx, my); c.scale(rx, ry); const q = f.join(","); c.fillStyle = rgrad(c, 0, 0, 0.3, 1, 0, `rgba(${q},${0.62 * stark})`, 0.35, `rgba(${q},${0.34 * stark})`, 0.7, `rgba(${q},${0.1 * stark})`, 1, `rgba(${q},0)`); c.fillRect(-1, -1, 2, 2); c.restore();
  }

  // ---------------------------------------------------------------------------
  // Der Kater
  // ---------------------------------------------------------------------------
  // Q: laune (ruhig, froh, schreck, wach), seit (s), z (Zeit), licht [r,g,b].
  // Er malt auf 175 × 100; das Gerät beginnt bei y = 86.
  const FELL = ["#e08a3a", "#b8621c", "#f7c07a", "#fff3e0"];
  function katerMalen(c, Q) {
    const t = Q.z, schreck = Q.laune === "schreck" ? klemm(1 - (Q.seit - 0.5) / 0.4, 0, 1) : 0, froh = Q.laune === "froh" ? klemm(1 - (Q.seit - 0.5) / 0.3, 0, 1) : 0;
    const hops = schreck ? Math.sin(klemm(Q.seit / 0.34, 0, 1) * Math.PI) * 15 : froh ? Math.abs(Math.sin(Q.seit * 10)) * 2 * froh : 0, atem = Math.sin(t * 2.1) * 0.8;
    ell(c, 88, 87, 54 - hops * 0.8, 3.4, "rgba(0,0,0,.4)");
    // Schwanz: hängt vor dem Gerät herunter und pendelt; vor Schreck steht er auf
    const sw = Math.sin(t * 1.7) * 6 + Math.sin(t * 0.6) * 4;
    c.beginPath(); if (schreck > 0.1) { c.moveTo(130, 76 - hops); c.bezierCurveTo(152, 70 - hops, 146, 40 - hops, 152, 12 - hops * 0.4); st(c, FELL[1], 15); c.beginPath(); c.moveTo(130, 76 - hops); c.bezierCurveTo(152, 70 - hops, 146, 40 - hops, 152, 12 - hops * 0.4); st(c, FELL[0], 12); for (let i = 0; i < 9; i += 1) { const y = 16 + i * 6 - hops * 0.6; str(c, 142, y + 2, 138, y - 2, FELL[1], 2); str(c, 156, y + 2, 160, y - 2, FELL[1], 2); } } else { c.moveTo(128, 78); c.bezierCurveTo(150, 80, 152, 88, 150 + sw * 0.3, 99); st(c, FELL[1], 11); c.beginPath(); c.moveTo(128, 78); c.bezierCurveTo(150, 80, 152, 88, 150 + sw * 0.3, 99); st(c, FELL[0], 8.6); }
    // Körper
    const hoch = schreck * 13; c.save(); c.translate(0, -hops);
    if (schreck > 0.15) for (const x of [66, 78, 112, 124]) str(c, x, 70, x + (x < 90 ? -2 : 3), 86, FELL[x % 4 ? 0 : 1], 8.4);
    c.beginPath(); c.moveTo(54, 86 - hoch * 0.6); c.bezierCurveTo(46, 58 - hoch, 66, 45 - hoch - atem, 92, 46 - hoch * 1.5 - atem); c.bezierCurveTo(122, 46 - hoch * 1.3, 140, 60 - hoch, 137, 86 - hoch * 0.6); c.closePath(); c.fillStyle = grad(c, 0, 40, 0, 88, 0, FELL[0], 1, FELL[1]); c.fill();
    c.save(); c.clip(); for (let i = 0; i < 5; i += 1) { c.beginPath(); c.moveTo(94 + i * 9.4, 42 - hoch); c.quadraticCurveTo(101 + i * 9.4, 56 - hoch, 95 + i * 10, 68 - hoch); st(c, FELL[1], 3.6); } ell(c, 66, 84, 16, 17, FELL[3]); c.restore();
    if (schreck > 0.15) for (let i = 0; i < 11; i += 1) { const x = 70 + i * 6, y = 46 - hoch * 1.35 + Math.abs(i - 4) * 0.9; vl(c, [x - 3, y + 3, x + 1.6, y - 7 * schreck, x + 4, y + 3], FELL[0]); }
    if (schreck < 0.15) { rd(c, 55, 79, 17, 8.4, 4.2, FELL[3]); rd(c, 74, 79.6, 16, 8, 4, FELL[3]); for (const x of [60, 65, 79, 84]) str(c, x, 82, x, 86, "rgba(120,60,20,.4)", 0.9); }
    // Kopf
    const nick = Q.laune === "ruhig" ? Math.sin(t * 0.9) * 1 : 0, kx = 66 + (Q.blick || 0) * 2, ky = 47 - hoch * 0.9 + nick;
    c.save(); c.translate(kx, ky); c.rotate((Q.blick || 0) * 0.06 + (froh ? Math.sin(Q.seit * 10) * 0.07 : 0));
    for (const s of [-1, 1]) { const zuck = Q.laune === "wach" && Math.sin(t * 5 + s) > 0.86 ? 0.2 : 0; c.save(); c.translate(s * 13, -14); c.rotate(s * (0.12 + zuck + schreck * 0.5)); vl(c, [-8, 9, 0, -12, 8, 8], FELL[0]); vl(c, [-4, 7, 0, -6, 4.4, 6], "#f2a08a"); c.restore(); }
    c.beginPath(); c.ellipse(0, 0, 23, 19.4, 0, 0, TAU); c.fillStyle = rgrad(c, -5, -8, 3, 28, 0, FELL[2], 0.7, FELL[0], 1, FELL[1]); c.fill();
    for (const x of [-5, 0, 5]) str(c, x, -18.4, x * 0.8, -11, FELL[1], 2.6); for (const s of [-1, 1]) { str(c, s * 22, -1, s * 14.6, 0, FELL[1], 2.4); str(c, s * 21, 5, s * 15, 4.6, FELL[1], 2.2); }
    ell(c, -4.6, 7.6, 7.4, 5.8, FELL[3]); ell(c, 4.6, 7.6, 7.4, 5.8, FELL[3]); ell(c, 0, 12.4, 5, 3.6, FELL[3]);
    const blinz = Q.laune === "ruhig" && (t % 4.3) < 0.13; for (const s of [-1, 1]) { const x = s * 9;
      if (froh > 0.2 || blinz) { c.beginPath(); c.arc(x, froh > 0.2 ? -0.4 : -2.6, 4.4, Math.PI * (froh > 0.2 ? 1.12 : 0.12), Math.PI * (froh > 0.2 ? 1.88 : 0.88)); st(c, "#3a1c0a", 1.9); } else { const g = 5 + schreck * 2.6; ell(c, x, -2.4, g, g * 1.02, "#fdf6c8"); ell(c, x, -2.4, g * 0.86, g * 0.9, schreck > 0.2 ? "#fff" : "#a9d14a"); ell(c, x + (Q.blick || 0) * 1.4, -2.4 + (schreck > 0.2 ? 0 : 0.9), schreck > 0.2 ? 1.5 : 2.2 + Q.weit * 1.4, schreck > 0.2 ? 1.5 : 4, "#1a0d05"); kr(c, x - 1.4, -4.4, 1.1, "#fff"); } }
    vl(c, [-2.6, 4, 2.6, 4, 0, 6.8], "#d9626a"); if (schreck > 0.2) ell(c, 0, 11, 3, 3.8 * schreck, "#7a2a22"); else { c.beginPath(); c.moveTo(-4.6, 9); c.quadraticCurveTo(-2, 11.4, 0, 8.4); c.quadraticCurveTo(2, 11.4, 4.6, 9); st(c, "#5a2a14", 1.1); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) str(c, s * 9, 7 + i * 1.8, s * (26 + i), 3 + i * 4.4 - schreck * 4, "rgba(255,250,235,.75)", 0.6);
    c.restore(); rd(c, 52, 63 - hoch * 0.8, 27, 4.6, 2.3, "#c8324a"); kr(c, 65, 69 - hoch * 0.8, 3.1, "#ffd24a"); c.restore();
    // Das Licht des Bildes von unten
    c.globalCompositeOperation = "source-atop"; c.fillStyle = grad(c, 0, 92, 0, 40, 0, `rgba(${Q.licht.join(",")},.55)`, 1, `rgba(${Q.licht.join(",")},0)`); c.fillRect(0, 0, 175, 100); if (Q.dunkel) { c.fillStyle = `rgba(16,10,36,${Q.dunkel})`; c.fillRect(0, 0, 175, 100); } c.globalCompositeOperation = "source-over";
    if (Q.dunkel > 0.5) for (const s of [-1, 1]) { ell(c, kx + s * 9, ky - 2.4 - hops, 4, 4, "#e6ff8a"); ell(c, kx + s * 9, ky - 2.4 - hops, 1.4, 3.6, "#1a0d05"); }
  }

  // ---------------------------------------------------------------------------
  // Der Stand
  // ---------------------------------------------------------------------------
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  const kids = () => window.LernappKids;
  const klang = () => window.ArcadeKlang;
  const store = cloudApi.register({ key: "lernapp.zapping", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(5) });

  let shell = null, gegner = null, zuschauer = null;
  let feld = null, canvas = null, g = null, frame = 0, last = 0, stepTimer = 0;
  const state = {
    phase: "bereit", S: null, punkte: 0, grund: "", endet: 0, zeit: 0, rest: 0, neuling: true, beruehrung: false,
    autopilot: null, autopilotArt: null,
    schau: null,                                    // vor dem Start zappt das Gerät für sich
    bildZeit: 0, seitEnde: 0, blitz: 0, stoss: 0, laune: "ruhig", launeSeit: 9, tag: 0,
    plus: null,                                     // «+13» im Bild
    letzte: { nr: 0 },
  };
  const V = { z: 0, nach: 0, vorlauf: 0 };
  // Wofür es die Punkte über zehn gibt, je Kanal.
  const FUER = {
    kamin: "MUT", turm: "GENAU", tresor: "GENAU", scheibe: "GENAU", dach: "MUT", bruecke: "GENAU", lift: "GENAU", schanze: "MUT", slalom: "ENG", goalie: "SCHNELL", quiz: "SCHNELL",
    seil: "RUHIG", holz: "SCHNELL", schirm: "MUT", roesti: "GENAU", wetter: "SCHNELL", draht: "RUHIG", blitz: "GENAU", western: "SCHNELL", fliege: "SCHNELL", knopf: "",
  };
  // Diese Kanäle haben eine Uhr am unteren Bildrand.
  const MIT_UHR = new Set(["turm", "tresor", "scheibe", "bruecke", "lift", "quiz", "holz", "wetter"]);

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  let summen = null;
  function ton(id, o = {}, pause = 45) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  function kulisseAn() { kulisseAus(); summen = klang()?.kulisse?.("zapping.summen", { laut: 0.16 }) || null; musik.an = true; musik.i = 0; musik.bis = 0; }
  function kulisseAus() { summen?.stop(); summen = null; musik.an = false; }

  // Die Musikschleife: sechzehn Achtel, Bass, Holz und Hackbrett. Mit jedem
  // Block läuft sie schneller und einen Halbton höher; im Film steht sie in
  // Moll, in der Sendepause schweigt sie.
  const musik = { an: false, i: 0, bis: 0 };
  const WEISE = [
    [60, 0, 67, 0, 64, 67, 72, 0, 65, 0, 69, 0, 67, 64, 62, 0],
    [72, 0, 71, 72, 0, 67, 64, 0, 69, 0, 67, 69, 0, 65, 62, 0],
    [60, 64, 67, 72, 0, 67, 64, 0, 62, 65, 69, 74, 0, 69, 65, 0],
  ];
  const FILMWEISE = [57, 0, 60, 57, 64, 0, 60, 0, 56, 0, 59, 56, 64, 63, 62, 59];
  const BASS = [1, 0, 0, 0, 0.75, 0, 0, 0, 0.9, 0, 0, 0.7, 0.75, 0, 0.8, 0];
  function klangTakt(dt) {
    const S = state.S;
    if (!musik.an || !S || state.endet || S.aus) return;
    if (S.phase === "pause" || S.phase === "vorspann") { musik.bis = 0; musik.i = 0; return; }
    const achtel = 60 / (118 * S.T ** 0.62) / 2;
    if (musik.bis <= 0) musik.bis = 0.001;
    musik.bis -= dt;
    // Bis zu 60 ms voraus, damit der Takt nicht am Bildtakt hängt.
    for (let n = 0; musik.bis < 0.06 && n < 4; n += 1) {
      const wann = Math.max(0, musik.bis), i = musik.i % 16, film = S.pkt.art === "film", b = S.pkt.block;
      const w = film ? FILMWEISE : WEISE[(b + Math.floor(musik.i / 32)) % WEISE.length], o = { verzoegerung: wann };
      if (BASS[i]) klang()?.ton?.("zapping.bass", { ...o, laut: 0.34, hoehe: film ? 0.8 : BASS[i] + 0.25 });
      if (i % 2) klang()?.ton?.("zapping.takt", { ...o, laut: i % 4 === 3 ? 0.17 : 0.1, hoehe: 1.1 });
      if (w[i]) klang()?.ton?.("zapping.melodie", { ...o, laut: 0.2, note: w[i] + Math.min(9, b) });
      musik.i += 1;
      musik.bis += achtel;
    }
  }

  // Was im Kern geschah, wird hier Klang und Bild.
  const PUNKT_TON = { sprung: 1, wand: 0.7, land: 0.65, los: 0.9, klick: 1.3, wurf: 1.2, wachs: 0.8, kippt: 0.7, fahrt: 0.8, hocke: 0.7, tor: 1.35, zug: 0.75, wisch: 1.2, hecht: 1, wahl: 1.1 };
  function ereignisse(S, still) {
    for (const e of S.ereignis) {
      if (e.art === "schalten" || e.art === "vorspann" || e.art === "pause") umgeschaltet(S, e.art);
      if (still) continue;
      if (e.art === "schalten") { ton("zapping.klack", { laut: 0.6 }); ton("zapping.schnee", { laut: 0.24 }); laune("wach"); } else if (e.art === "vorspann") { ton("zapping.klack", { laut: 0.6 }); ton("zapping.film", { laut: 0.5 }); laune("wach"); } else if (e.art === "pause") { ton("zapping.klack", { laut: 0.5 }); ton("zapping.pause", { laut: 0.5 }); laune("ruhig"); tagWechsel(S.pkt.block); } else if (e.art === "ev") {
        if (e.was === "glocke") ton("zapping.glocke", { laut: 0.75, note: 76 }); else if (e.was === "blitz") ton("zapping.klatsch", { laut: 0.7, hoehe: 0.5 }); else if (e.was === "klatsch") ton("zapping.klatsch", { laut: 0.7, hoehe: 0.8 }); else if (e.was === "stoer" || e.was === "boe") ton("zapping.schnee", { laut: 0.35 }); else if (PUNKT_TON[e.was]) ton("zapping.tipp", { laut: 0.5, hoehe: PUNKT_TON[e.was] });
      } else if (e.art === "stueck") { ton("zapping.tipp", { laut: 0.7, hoehe: 1.5 }); plusZeigen(`+${e.plus}`, "", 0.5); } else if (e.art === "gut") {
        ton("zapping.gut", { laut: 0.5, note: 79 + (e.bonus || 0) }); if (e.film) ton("zapping.sieg", { laut: 0.6 });
        const z = FUER[e.id];
        plusZeigen(`+${e.plus}`, e.film ? (e.sicherung ? "FILM GANZ + SICHERUNG" : "FILM GANZ") : e.bonus ? `10 + ${e.bonus} ${z}` : "", e.film ? 1.1 : 0.62);
        laune("froh"); kids()?.vibrate?.(8);
      } else if (e.art === "weg") {
        ton("zapping.weg", { laut: 0.75 }, 0); ton("zapping.fauch", { laut: 0.35 }); laune("schreck"); state.blitz = 1; if (!ruhig()) state.stoss = 1; kids()?.vibrate?.(e.sicher ? 40 : [60, 40, 90]);
      } else if (e.art === "aus") { ton("zapping.aus", { laut: 0.7 }, 0); }
    }
  }
  const laune = (l) => { state.laune = l; state.launeSeit = 0; };
  function plusZeigen(t, unten, lang) { state.plus = { t, unten, seit: 0, lang }; }

  // ---------------------------------------------------------------------------
  // Die Hand: Finger, Maus und Tasten werden zu einer Eingabe je Schritt
  // ---------------------------------------------------------------------------
  // Gezogen wird überall und immer relativ; tippen und halten geht ebenfalls
  // überall. Links und rechts ist die Seite, auf der zuletzt gedrückt wurde.
  // Alles wird in Achteln einer Einheit gerechnet: So steht es auch in der
  // Aufzeichnung (a, b), und der Lauf lässt sich genau nachrechnen.
  const hand = { finger: new Map(), oben: null, x: 0, y: 0, mx: null, tipp: false, tippLi: false, tippRe: false, puls: false, lauf: 0, taste: { an: false, li: false, re: false, ho: false, ru: false }, schub: { x: 0, y: 0 } };
  const ein = { an: false, li: false, re: false, zx: 0, zy: 0, probe: false };
  function handLeer() {
    hand.finger.clear(); hand.oben = null; hand.tipp = false; hand.tippLi = false; hand.tippRe = false; hand.puls = false; hand.lauf = 0; hand.x = 0; hand.y = 0; hand.schub.x = 0; hand.schub.y = 0;
    for (const k of Object.keys(hand.taste)) hand.taste[k] = false;
    ein.an = false; ein.li = false; ein.re = false; ein.zx = 0; ein.zy = 0; ein.probe = false;
  }
  const geste = () => (state.S?.Z ? KANAL[state.S.Z.id].geste : "");
  const seiteVon = (x) => (x < view.T.sx + view.T.sw / 2 ? "li" : "re");

  // Ein Rechenschritt der Hand. probe: Beginn einer neuen Aufzeichnungsprobe –
  // nur dann gelten neue Züge.
  function handSchritt(probe) {
    const T = hand.taste, art = geste();
    if (probe) {
      const s = (K.EIN * K.TAKT_MS) / 1000;
      // Führen mit den Pfeilen: erst sachte, gehalten schneller.
      const fuehrt = (art === "waag" && T.li !== T.re) || (art === "senk" && T.ho !== T.ru);
      hand.lauf = fuehrt ? hand.lauf + s : 0;
      const q = Math.min(1, hand.lauf / 0.2);
      if (fuehrt && art === "waag") hand.x += (T.re ? 1 : -1) * lerp(90, 170, q) * s;
      if (fuehrt && art === "senk") hand.y += (T.ru ? 1 : -1) * lerp(52, 140, q) * s;
      // Ein Tastendruck ist ein ganzer Wisch oder ein Zug der Säge.
      const sx = klemm(hand.schub.x, -11, 11), sy = klemm(hand.schub.y, -11, 11);
      hand.x += sx; hand.y += sy; hand.schub.x -= sx; hand.schub.y -= sy;
      ein.zx = Math.round(hand.x * 8) / 8; ein.zy = Math.round(hand.y * 8) / 8;
    }
    ein.probe = probe;
    const gedrueckt = hand.finger.size > 0 || T.an;
    ein.an = (gedrueckt || hand.tipp) && !hand.puls;
    const f = hand.oben;
    ein.li = T.li || hand.tippLi || Boolean(f && f.seite === "li"); ein.re = T.re || hand.tippRe || Boolean(f && f.seite === "re");
    if (ein.li && ein.re && f) { ein.li = f.seite === "li"; ein.re = !ein.li; }
    if (hand.puls) hand.puls = false; else { hand.tipp = false; hand.tippLi = false; hand.tippRe = false; }
    return ein;
  }

  // Die Aufzeichnung: je Probe (33 ms) a und b, wie weit gezogen war, und in c
  // je Schritt drei Bits – gedrückt, links, rechts. Bit 9: Hier war Schluss.
  let bits = 0;
  function probeSchreiben(S, ende) {
    gegner?.takt(state.punkte, { a: Math.round(ein.zx * 8), b: Math.round(ein.zy * 8), c: bits | (ende ? 512 : 0) });
    bits = 0;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Werte vor dem letzten Schritt: Dazwischen wird gemalt.
  const vorher = new Map();
  function merkeVor(S) {
    vorher.clear();
    const Z = S.Z; if (!Z || S.phase !== "kanal") return;
    for (const f of KANAL[Z.id].weich) vorher.set(f, Z[f]);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const i = S.tick % K.EIN;
      handSchritt(i === 0);
      if (state.autopilot) {
        const A = pilot.ein(state.autopilot, S);
        if (i === 0) { ein.zx = Math.round(A.zx * 8) / 8; ein.zy = Math.round(A.zy * 8) / 8; }
        ein.an = A.an; ein.li = A.li; ein.re = A.re;
      }
      bits |= ((ein.an ? 1 : 0) | (ein.li ? 2 : 0) | (ein.re ? 4 : 0)) << (i * 3);
      merkeVor(S);
      kern.schritt(S, ein);
      nachSchritt(S);
      if (S.aus) { const fehlt = (K.EIN - (S.tick % K.EIN)) % K.EIN; S.ms += fehlt * K.TAKT_MS; probeSchreiben(S, true); } else if (S.tick % K.EIN === 0) probeSchreiben(S, false);
    }
    if (S.aus) state.rest = 0;
  }

  function nachSchritt(S) {
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(S.punkte); }
    ereignisse(S, false);
    if (S.aus && !state.endet) {
      state.endet = 1; state.grund = S.grund; state.seitEnde = 0;
      summen?.setze?.(0); musik.an = false;
      if (state.phase === "spiel") stepTimer = window.setTimeout(finish, 620);
    }
  }

  // Zuschauen: Dieselbe Saat, dieselbe Eingabe – der Kern rechnet den Lauf neu.
  const damals = { a: 0, b: 0, c: 0 };
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      const i = S.tick % K.EIN;
      if (i === 0) {
        const bis = (S.tick + K.EIN) * K.TAKT_MS;
        if (bis > lauf.dauer + 1e-6) break;
        const o = lauf.ort(bis);
        if (o) { damals.a = Math.round(o.a); damals.b = Math.round(o.b); damals.c = Math.round(o.c) || 0; }
      }
      const q = (damals.c >> (i * 3)) & 7;
      ein.an = Boolean(q & 1); ein.li = Boolean(q & 2); ein.re = Boolean(q & 4); ein.zx = damals.a / 8; ein.zy = damals.b / 8; ein.probe = i === 0;
      merkeVor(S);
      kern.schritt(S, ein);
      nachSchritt(S);
      n += 1;
    }
    state.rest = klemm(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Vor dem Start zappt das Gerät für sich: Der Pilot spielt, ohne Ton.
  function schauTakt(dt) {
    const A = state.schau; if (!A) return;
    A.rest = Math.min(A.rest + dt * 1000, 60);
    while (A.rest >= K.TAKT_MS) {
      A.rest -= K.TAKT_MS;
      merkeVor(A.S);
      schauSchritt(A);
      ereignisse(A.S, true);
      if (A.S.aus || A.S.phase === "pause") { schauNeu(); break; }
    }
  }
  // Nie vom Anfang an, sonst meint man, die eigene Runde laufe schon: Der Kater
  // zappt seit Stunden, draussen ist es Nacht. Still vorgespult.
  const SCHAU_AB = 15, SCHAU_TAG = 2;
  function schauSchritt(A) { const e = pilot.ein(A.P, A.S); A.ein.an = e.an; A.ein.li = e.li; A.ein.re = e.re; A.ein.zx = e.zx; A.ein.zy = e.zy; A.ein.probe = true; kern.schritt(A.S, A.ein); }
  function schauNeu() {
    let S;
    for (let versuch = 0; versuch < 8; versuch += 1) {
      S = kern.neuerLauf(Math.floor(Math.random() * 4294967296));
      state.schau = { S, P: pilot.pilotNeu({}), ein: { an: false, li: false, re: false, zx: 0, zy: 0, probe: true }, rest: 0 };
      for (let n = 0; n < 9000 && !S.aus && S.nr < SCHAU_AB; n += 1) schauSchritt(state.schau);
      S.ereignis.length = 0;
      if (!S.aus) break;
    }
    buehne.fuer = null; umgeschaltet(S, "schalten");
  }

  function takt(dt) {
    state.zeit += dt; state.bildZeit += dt; state.launeSeit += dt;
    state.blitz = Math.max(0, state.blitz - dt * 1.9); state.stoss = Math.max(0, state.stoss - dt * 3.2);
    if (state.plus) { state.plus.seit += dt; if (state.plus.seit > state.plus.lang + 0.15) state.plus = null; }
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist das Gerät aus, läuft die Uhr der Aufzeichnung weiter: So sieht man
    // das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, { a: Math.round(ein.zx * 8), b: Math.round(ein.zy * 8), c: 512 }); } else if (state.phase === "bereit") schauTakt(dt);
    if (state.endet) state.seitEnde += dt;
    klangTakt(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = klemm((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }
  const stopLoop = () => { window.cancelAnimationFrame(frame); frame = 0; };
  const clearStep = () => { window.clearTimeout(stepTimer); stepTimer = 0; };

  // ---------------------------------------------------------------------------
  // Flächen
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "zap-platz");
    feld = shell.el("div", "zap-feld");
    const neu = (name, klasse) => { const k = document.createElement("canvas"); k.className = klasse; k.setAttribute("aria-hidden", "true"); ebene[name] = k; feld.append(k); return k; };
    neu("himmelA", "zap-ebene"); neu("himmelB", "zap-ebene zap-blende"); neu("grund", "zap-ebene");
    ebene.nacht = shell.el("div", "zap-nacht"); feld.append(ebene.nacht);
    neu("licht", "zap-ebene"); ebene.licht.width = 60; ebene.licht.height = 60;
    canvas = neu("bild", "zap-ebene zap-canvas"); neu("glas", "zap-ebene"); neu("pult", "zap-ebene"); neu("kater", "zap-ebene");
    g = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }
  const setzen = (k, x, y, w, h) => { k.style.left = `${x}px`; k.style.top = `${y}px`; k.style.width = `${w}px`; k.style.height = `${h}px`; };

  // Höchstens so viele Bildpunkte je Bildeinheit: Mehr sieht man einer Röhre
  // nicht an, und das iPhone dankt es.
  const U_MAX = 9.6;
  function messen() {
    if (!feld) return;
    const w = Math.max(120, feld.clientWidth), h = Math.max(120, feld.clientHeight);
    const frei = Math.min(h * 0.3, shell?.frei?.(feld) || 0);
    if (w !== view.cssW || h !== view.cssH || Math.abs(frei - view.frei) > 1) {
      view.cssW = w; view.cssH = h; view.frei = frei; view.dpr = Math.min(2, shellApi.bildpunkte(w, h, 2)); view.u = 0;
      const T = aufteilen(w, h, frei); view.T = T; view.hoch = T.hoch;
      setzen(ebene.grund, 0, 0, w, h); setzen(ebene.licht, 0, 0, w, h); setzen(canvas, T.sx, T.sy, T.sw, T.sh); setzen(ebene.glas, T.sx, T.sy, T.sw, T.sh); setzen(ebene.pult, T.px, T.py, T.pw, T.ph); setzen(ebene.kater, T.kx, T.ky, T.kw, T.kh);
      for (const n of ["himmelA", "himmelB"]) { setzen(ebene[n], T.fx, T.fy, T.fw, T.fh); ebene[n].width = Math.round(T.fw * view.dpr); ebene[n].height = Math.round(T.fh * view.dpr); }
      ebene.pult.width = Math.round(T.pw * view.dpr); ebene.pult.height = Math.round(T.ph * view.dpr); ebene.kater.width = Math.round(T.kw * view.dpr); ebene.kater.height = Math.round(T.kh * view.dpr);
      { const r = `${T.sw * 0.075}px`; canvas.style.borderRadius = r; ebene.glas.style.borderRadius = r; }
      stubeMalen(T); glasMalen(T); himmelMalen(ebene.himmelA, state.tag); himmelMalen(ebene.himmelB, state.tag); pult.neu = true; lichtJetzt = "";
      promptSetzen();
    }
    const u = Math.min(U_MAX, (shellApi.bildpunkte(w, h, 2.5) * view.T.sw) / B);
    if (Math.abs(u - (view.u || 0)) > 0.05) {
      view.u = u; bau.u = u; bau.b = Math.round(B * u); bau.h = Math.round(H * u);
      canvas.width = bau.b; canvas.height = bau.h;
      for (const k of buehne.grund) { k.width = bau.b; k.height = bau.h; }
      buehne.letztes.width = bau.b; buehne.letztes.height = bau.h; buehne.fuer = null; lager.clear();
    }
  }

  // Tageszeit: In jeder Sendepause wird es draussen später.
  let himmelOben = false;
  function tagWechsel(n) {
    if (state.tag === n) return;
    state.tag = n; himmelOben = !himmelOben;
    himmelMalen(himmelOben ? ebene.himmelB : ebene.himmelA, n);
    ebene.himmelB.style.opacity = himmelOben ? "1" : "0";
    nachtSetzen(n);
  }
  const NACHT = [0.06, 0.2, 0.36, 0.5, 0.42, 0.52, 0.24];
  function nachtSetzen(n) { ebene.nacht.style.opacity = String(NACHT[n % NACHT.length]); }

  // ---------------------------------------------------------------------------
  // Das Bild der Röhre
  // ---------------------------------------------------------------------------
  // buehne: der gemalte Grund des laufenden Kanals und das letzte Bild des
  // vorigen (es fällt beim Umschalten zu einem Strich zusammen).
  const buehne = { grund: [flaeche(4, 4)], letztes: flaeche(4, 4), fuer: null, nr: -1, stand: 0 };
  function umgeschaltet(S, art) {
    state.bildZeit = 0; buehne.fuer = null; buehne.art = art;
    const c = buehne.letztes.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(canvas, 0, 0);
  }
  // Der nächste Kanal entsteht, solange das alte Bild zusammenfällt und das
  // Schneegestöber läuft: in jedem Bild ein Häppchen – erst der Grund, dann
  // die Figuren, dann einmal alles antippen, damit der Browser es wirklich
  // rastert. So ruckt nichts, wenn das neue Bild erscheint.
  function vorarbeiten(S) {
    if (buehne.fuer !== S || buehne.nr !== S.nr) { buehne.fuer = S; buehne.nr = S.nr; buehne.stand = 0; }
    const k = buehne.grund[0], p = S.pkt, n = buehne.stand;
    if (n < 0) return;
    buehne.stand += 1;
    if (n === 0) {
      const c = k.getContext("2d");
      c.setTransform(bau.u, 0, 0, bau.u, 0, 0); c.globalAlpha = 1;
      if (p.art === "pause") { testbildMalen(c, p.block, "SENDEPAUSE"); return; }
      aufraeumen(S.Z.id, "");
      BILD[S.Z.id].hg(c, S.Z, malWuerfel(1));
    } else if (n === 1) { g.drawImage(k, 0, 0, 1, 1, 0, 0, 1, 1); if (p.art !== "pause") wortBild(KANAL[S.Z.id].wort); } else if (n === 2) { if (p.art !== "pause") BILD[S.Z.id].vorher?.(S.Z); } else {
      const L = [...lager.values()], von = (n - 3) * 3;
      if (von >= L.length) { buehne.stand = -1; return; }
      for (const q of L.slice(von, von + 3)) g.drawImage(q, 0, 0, 1, 1, 0, 0, 1, 1);
    }
  }
  function grundHolen(S) {
    if (buehne.fuer !== S || buehne.nr !== S.nr) { buehne.fuer = S; buehne.nr = S.nr; buehne.stand = 0; }
    while (buehne.stand >= 0 && buehne.stand < 3) vorarbeiten(S);
  }

  const einheiten = (c) => c.setTransform(bau.u, 0, 0, bau.u, 0, 0);

  // Die Szene eines Kanals, zwischen zwei Rechenschritten gemittelt.
  function szene(c, S, rest) {
    const Z = S.Z, art = KANAL[Z.id], bild = BILD[Z.id];
    einheiten(c);
    if (!bild.eigen) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(buehne.grund[0], 0, 0); einheiten(c); }
    V.z = state.bildZeit; V.nach = S.phase === "nach" ? S.pt + rest / 1000 : 0;
    V.vorlauf = S.phase === "vor" || S.phase === "vorspann" ? Math.max(0.001, klemm(S.pt / S.pd, 0, 1)) : 0;
    const a = S.phase === "kanal" && vorher.size ? klemm(rest / K.TAKT_MS, 0, 1) : 1;
    if (a < 1) {
      for (const f of art.weich) { const v = vorher.get(f), j = Z[f]; echt[f] = j; if (typeof v === "number" && typeof j === "number" && Math.abs(j - v) < 40) Z[f] = v + (j - v) * a; }
      bild.mal(c, Z, V);
      for (const f of art.weich) Z[f] = echt[f];
    } else bild.mal(c, Z, V);
    einheiten(c); c.globalAlpha = 1;
  }
  const echt = {};

  function bildMalen() {
    const A = state.phase === "bereit" ? state.schau : null, S = A ? A.S : state.S, rest = A ? A.rest : state.rest;
    if (!S || !bau.b) return;
    const c = g; c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0);
    // --- Gerät aus -------------------------------------------------------------------
    if (state.endet) {
      const t = state.seitEnde; c.fillStyle = "#040308"; c.fillRect(0, 0, bau.b, bau.h);
      if (t < 0.13) { const k = 1 - t / 0.13; c.drawImage(buehne.letztes, 0, bau.h * (0.5 - k * 0.5), bau.b, Math.max(2, bau.h * k)); c.globalAlpha = 1 - k; c.fillStyle = "#fff"; c.fillRect(0, bau.h * (0.5 - k * 0.5), bau.b, Math.max(3, bau.h * k)); } else if (t < 0.5) { const k = 1 - (t - 0.13) / 0.37, w = bau.b * k ** 3; einheiten(c); schein(c, "210,230,255", 50, 45, 6 + 16 * k, k); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#fff"; c.fillRect((bau.b - w) / 2, bau.h / 2 - 1.5 * bau.u * 0.3, w, bau.u * 0.9); }
      c.globalAlpha = 1; return;
    }
    const vor = S.phase === "vor" || S.phase === "vorspann" || S.phase === "pause", t = S.pt + rest / 1000;
    const strich = 0.085, schnee = strich + Math.min(0.17, S.pd * 0.3);
    if (vor && t < schnee) {
      vorarbeiten(S);
      if (t < strich) {
        const k = 1 - t / strich; c.fillStyle = "#050409"; c.fillRect(0, 0, bau.b, bau.h);
        const hh = Math.max(bau.u * 0.8, bau.h * k * k); c.drawImage(buehne.letztes, 0, (bau.h - hh) / 2, bau.b, hh); c.globalAlpha = 0.25 + 0.75 * (1 - k); c.fillStyle = "#eef6ff"; c.fillRect(0, (bau.h - hh) / 2, bau.b, hh); c.globalAlpha = 1;
      } else rauschen(c, bau.b, bau.h);
      einheiten(c); schaltAnzeige(c, S, t); return;
    }
    grundHolen(S);
    if (S.phase === "pause") pausenBild(c, S, t); else {
      if (S.phase === "vorspann" && t < S.pd * 0.72) vorspannBild(c, S, t); else szene(c, S, rest);
      if (S.pkt.art === "film") filmRand(c);
    }
    // Das Bild fängt sich: noch etwas Schnee und ein Ruck
    if (vor && t < schnee + 0.16) { const k = 1 - (t - schnee) / 0.16; c.setTransform(1, 0, 0, 1, 0, 0); rauschen(c, bau.b, bau.h, k * 0.75); if (!ruhig() && k > 0.4) { const v = Math.round(bau.h * 0.22 * (k - 0.4)); c.drawImage(canvas, 0, v, bau.b, bau.h - v, 0, 0, bau.b, bau.h - v); } }
    if (S.phase === "nach" && S.Z.aus < 0) stoerung(c, S, t);
    einheiten(c); anzeige(c, S, t); zeichneGeister(c);
  }

  // Eine Sicherung ist durch: Das Bild reisst in Streifen und flackert.
  function stoerung(c, S, t) {
    const k = klemm(1 - t / 0.42, 0, 1); if (k <= 0) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!ruhig()) for (let i = 0; i < 6; i += 1) { const y = Math.floor(((i * 0.173 + Math.floor(t * 30) * 0.37) % 1) * bau.h), h = Math.round(bau.h * 0.07), dx = Math.round(Math.sin(i * 7 + Math.floor(t * 30) * 3) * bau.b * 0.14 * k); c.drawImage(canvas, 0, y, bau.b, Math.min(h, bau.h - y), dx, y, bau.b, Math.min(h, bau.h - y)); }
    if (t < 0.05) { c.fillStyle = ruhig() ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.8)"; c.fillRect(0, 0, bau.b, bau.h); } else { c.globalAlpha = 0.34 * k; c.fillStyle = "#ff2a2a"; c.fillRect(0, 0, bau.b, bau.h); c.globalAlpha = 1; if (k > 0.3 && !ruhig() && Math.floor(t * 26) % 3 === 0) rauschen(c, bau.b, bau.h, 0.55); }
    if (S.sicher <= 0 && t > 0.12) { c.globalAlpha = klemm((t - 0.12) * 1.8, 0, 0.72); c.fillStyle = "#040308"; c.fillRect(0, 0, bau.b, bau.h); c.globalAlpha = 1; }
  }

  function filmRand(c) {
    re(c, 0, 0, B, 5.6, "#050407"); re(c, 0, 84.4, B, 5.6, "#050407");
    const x = (Math.floor(state.bildZeit * 13) * 41.7) % 100; re(c, x, 5.6, 0.2, 78.8, "rgba(255,255,255,.3)");
    kr(c, (x * 3.3) % 100, (x * 7.1) % 88, 0.5, "rgba(255,255,255,.4)");
  }

  // Der Vorspann: der Zähler, der im Kreis läuft, dann der Titel.
  function vorspannBild(c, S, t) {
    einheiten(c); const k = t / (S.pd * 0.72), F = S.Z.film;
    re(c, 0, 0, B, H, "#cfc4a4"); c.beginPath(); c.moveTo(50, 45); c.arc(50, 45, 80, -Math.PI / 2, -Math.PI / 2 + TAU * ((k * 1.6) % 1)); c.closePath(); c.fillStyle = "#a99e80"; c.fill();
    re(c, 0, 44.6, B, 0.8, "#1c1712"); re(c, 49.6, 0, 0.8, H, "#1c1712"); for (const r of [33, 29]) { kr(c, 50, 45, r); st(c, "#1c1712", 0.8); }
    kr(c, 50, 45, 28.6, "rgba(207,196,164,.9)"); text(c, "SPIELFILM", 50, 29, 4.4, "#1c1712", NORMAL, "center", 800);
    c.save(); c.translate(50, 43.6); const q = 0.9 + 0.1 * federn(k * 4); c.scale(q, q); const w = F.titel.split(" "); w.forEach((o, i) => text(c, o.toUpperCase(), 0, (i - (w.length - 1) / 2) * 10, o.length > 9 ? 7.4 : 9, "#1c1712", SERIF, "center", 700)); c.restore();
    text(c, `${F.n} ${F.id === "slalom" ? "Tore" : "Sprünge"} am Stück`, 50, 61, 4.2, "#1c1712", NORMAL, "center", 700);
  }

  function pausenBild(c, S, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(buehne.grund[0], 0, 0); einheiten(c);
    const k = klemm((t - 0.3) / Math.max(0.1, S.pd - 0.45), 0, 1);
    for (let i = 0; i < 12; i += 1) re(c, 24 + i * 4.4, 55.6, 3.6, 3.6, i < k * 12.4 ? "#ffe14a" : "rgba(255,255,255,.2)");
    if (Math.floor(t * 7) % 2) { for (let i = 0; i < 3; i += 1) vl(c, [71.4 + i * 3.7, 46.8, 74.9 + i * 3.7, 50.3, 71.4 + i * 3.7, 53.8], "#ffe14a"); }
  }

  // Kanalnummer im Schnee, dazu schon das nächste Wort.
  function schaltAnzeige(c, S, t) {
    if (S.pkt.art === "kanal") { c.globalAlpha = 0.92; rd(c, 77, 8, 17, 12, 2, "rgba(4,10,6,.75)"); text(c, String(S.pkt.k + 1).padStart(2, "0"), 85.5, 14.4, 9.6, "#5dff7a", TIPP, "center", 700); c.globalAlpha = 1; wortMalen(c, S, t - 0.05, false); }
  }

  // Wer mitspielt (Live-Runde, Geister): je Person ein Lämpchen am unteren
  // Bildrand – es leuchtet auf, wenn sie drückt, und erlischt mit ihrem Gerät.
  function zeichneGeister(c) {
    if (!gegner || state.phase !== "spiel") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    let n = 0;
    orte.forEach((o) => {
      if (o.ziel) return;
      const q = Math.round(o.c) || 0, aus = Boolean(q & 512), x = 11 + n * 4.2; n += 1;
      if (n > 18) return;
      kr(c, x, 82, 1.7, "rgba(8,6,20,.7)"); c.globalAlpha = aus ? 0.35 : (o.blass ?? 1); kr(c, x, 82, q & 73 ? 1.6 : 1.1, aus ? "#8a8a92" : o.farbe || "#d9c7ff"); c.globalAlpha = 1;
    });
  }

  // Das Wort: erst gross in der Mitte mit dem Zeichen der Geste, dann klein
  // oben links.
  function wortMalen(c, S, t, laeuft) {
    const Z = S.Z; if (!Z) return;
    const eigen = BILD[Z.id].wort?.(Z), w = eigen && laeuft ? eigen : KANAL[Z.id].wort, k = wortBild(w), art = KANAL[Z.id].geste;
    // Kurz vor dem Beginn fliegt es weg: Dann ist das Bild frei.
    const bis = laeuft ? t : S.phase === "vor" ? S.pt - S.pd : -9;
    const weg = weich((bis + (Z.st === 1 ? 0.08 : 0.15)) / 0.22), auf = laeuft ? 1 : federn(t / 0.16);
    if (auf <= 0.02) return;
    const neu = eigen && laeuft ? 1 + 0.5 * klemm(1 - (Z.t - (Z.ts || 0)) / 0.2, 0, 1) : 1;
    const wb = wortBreite(w) * 0.42, g0 = lerp(1, 0.42, weg) * auf, x = lerp(50, 9 + wb / 2, weg), y = lerp(37, 9.4, weg);
    c.save(); c.translate(x, y); c.scale(g0 * neu, g0 * neu * (S.phase === "vor" && t < 0.12 ? 1.25 : 1)); c.drawImage(k, -46, -11, 92, 22); c.restore();
    // Das Zeichen
    const zx = lerp(50, (art === "seiten" || art === "saege" || art === "waag" ? 21.5 : art === "senk" ? 20 : 18) + wb, weg), zy = lerp(59, 9.6, weg), zg = lerp(1.35, 0.5, weg) * auf;
    c.save(); c.translate(zx, zy); c.scale(zg, zg); ZEICHEN[art](c, (state.bildZeit * 1.25) % 1); c.restore();
  }

  const klein = (t, f = "#fff") => vorrat(`alle:klein${f}${t}`, 96, 8, (c) => { let gr = 4.7; c.font = `800 ${gr}px ${NORMAL}`; const b = c.measureText(t).width; if (b > 90) gr *= 90 / b; const w = Math.min(94, c.measureText(t).width * (gr / 4.7) + 5); rd(c, 48 - w / 2, 0.4, w, 7.2, 1.6, "rgba(8,6,20,.82)"); text(c, t, 48, 4.1, gr, f, NORMAL, "center", 800); });

  function anzeige(c, S, t) {
    const Z = S.Z;
    if (S.phase === "vor") { schaltAnzeigeKlein(c, S); wortMalen(c, S, t - 0.05, false); }
    if (S.phase === "vorspann" && t > S.pd * 0.72) wortMalen(c, S, t - S.pd * 0.72, false);
    if (S.phase === "kanal") {
      wortMalen(c, S, S.pt, true);
      // Links/rechts: zwei Tasten am Bildrand, die beim Drücken leuchten.
      const art = KANAL[Z.id].geste;
      if (art === "seiten") { const E = S.E; for (const s of [-1, 1]) { const an = s < 0 ? E.li : E.re; c.globalAlpha = an ? 1 : 0.55 * klemm(1.6 - S.pt * 0.6, 0.32, 1); pfeil2(c, 50 + s * 43.6, 80.6, s < 0 ? Math.PI : 0, an ? 1.15 : 0.95, an ? "#ffe14a" : "#fffef4"); c.globalAlpha = 1; } }
      if (Z.uhr && MIT_UHR.has(Z.id)) { const k = klemm(1 - Z.t / Z.dauer, 0, 1), n = Math.ceil(k * 16); for (let i = 0; i < 16; i += 1) re(c, 9.4 + i * 5.1, 85, 4.3, 2.4, i < n ? (n < 5 ? "#ff5a3a" : "#5dff7a") : "rgba(0,0,0,.4)"); }
      if (state.neuling && S.pkt.k < K.FILM && state.phase !== "bereit" && S.pt > 0.3) leg(c, klein(KANAL[Z.id].hinweis), 2, MIT_UHR.has(Z.id) ? 75.6 : 79);
    }
    if (S.phase === "nach" && Z.aus < 0 && t > 0.08) leg(c, klein(Z.grund.toUpperCase(), "#ff8a7a"), 2, 77 + Math.max(0, 0.18 - t) * 50);
    const p = state.plus;
    if (p && state.phase !== "bereit") {
      const k = klemm(p.seit / 0.13, 0, 1), aus = klemm((p.lang + 0.15 - p.seit) / 0.15, 0, 1), y = 30 - p.seit * 7, q = lerp(1.7, 1, aus3(k)) * (p.t.length > 3 ? 1 : 0.72);
      c.globalAlpha = aus; c.save(); c.translate(50, y); c.scale(q, q); c.drawImage(plusBild(p.t), -30, -13, 60, 26); c.restore(); if (p.unten) leg(c, klein(p.unten, "#ffe14a"), 2, y + 12); c.globalAlpha = 1;
    }
  }
  const plusBild = (t) => vorrat(`alle:plus${t}`, 60, 26, (c) => { c.font = `900 21px ${FETT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 5.6; c.strokeStyle = "rgba(8,6,20,.92)"; c.strokeText(t, 30, 13.6); c.fillStyle = "#1c9b46"; c.fillText(t, 30.7, 14.2); c.fillStyle = "#8affa6"; c.fillText(t, 30, 13.4); });
  function schaltAnzeigeKlein(c, S) { if (S.pkt.art !== "kanal") return; rd(c, 77, 8, 17, 12, 2, "rgba(4,10,6,.75)"); text(c, String(S.pkt.k + 1).padStart(2, "0"), 85.5, 14.4, 9.6, "#5dff7a", TIPP, "center", 700); }

  // ---------------------------------------------------------------------------
  // Alles zusammen
  // ---------------------------------------------------------------------------
  const QK = { laune: "ruhig", seit: 9, z: 0, licht: [200, 200, 220], blick: 0, weit: 0.4, dunkel: 0 };
  let katerBei = -1;
  function zeichnen() {
    const T = view.T; if (!T || !g) return;
    bildMalen();
    const S = state.phase === "bereit" ? state.schau?.S : state.S; if (!S) return;
    // Wackeln: Das Bild und das Glas bewegt der Browser, nicht die Stube.
    const wackel = state.stoss > 0.02 && !ruhig() ? `translate(${(Math.sin(state.zeit * 97) * state.stoss * 5).toFixed(1)}px,${(Math.cos(state.zeit * 83) * state.stoss * 3).toFixed(1)}px)` : "";
    if (feld.dataset.w !== wackel) { feld.dataset.w = wackel; feld.style.transform = wackel; }
    const vorne = S.phase === "vor" && S.pt < 0.2, f = state.endet ? LICHT_AUS : S.phase === "nach" && S.Z.aus < 0 && S.pt < 0.3 ? LICHT_ROT : vorne || S.phase === "pause" ? LICHT_WEISS : S.Z ? (S.Z.film && BILD[S.Z.id].lichtFilm) || BILD[S.Z.id].licht : LICHT_WEISS;
    lichtMalen(T, f, state.endet ? 0.12 : 1);
    pultLichter(T, state.endet ? 0 : S.pkt.k + (S.pkt.art === "pause" ? 0 : 1), state.phase === "bereit" ? 3 : S.sicher, state.blitz);
    // Der Kater, jedes zweite Bild
    if (state.zeit - katerBei > 0.026 || state.launeSeit < 0.4) {
      katerBei = state.zeit;
      const k = ebene.kater, c = k.getContext("2d"), q = k.width / 175; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, k.width, k.height); c.setTransform(q, 0, 0, q, 0, 0);
      QK.laune = state.launeSeit < 0.95 || state.laune === "wach" ? state.laune : "ruhig"; if (state.laune === "wach" && state.launeSeit > 1.6) QK.laune = "ruhig"; if (state.endet) { QK.laune = "ruhig"; QK.seit = 9; }
      QK.seit = state.launeSeit; QK.z = state.zeit; QK.licht = f; QK.blick = Math.sin(state.zeit * 1.3) * 0.8; QK.weit = state.endet ? 1 : 0.4; QK.dunkel = state.endet ? klemm(state.seitEnde * 2, 0, 0.72) : NACHT[state.tag % NACHT.length] * 0.45;
      katerMalen(c, QK);
    }
  }
  const LICHT_AUS = [30, 30, 50], LICHT_ROT = [255, 50, 30], LICHT_WEISS = [205, 215, 235];

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel"; state.schau = null; state.rest = 0; bits = 0; state.plus = null; tagWechsel(0);
    vorher.clear(); umgeschaltet(state.S, "schalten"); handLeer();
    shell.setPhase("play");
    gegner?.los();
    kulisseAn(); laune("wach");
    ton("zapping.klack", { laut: 0.7 }, 0); ton("zapping.schnee", { laut: 0.3 }, 0);
    kids()?.vibrate?.(8);
  }

  function neueRunde() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    Object.assign(state, { phase: "bereit", punkte: 0, grund: "", endet: 0, seitEnde: 0, zeit: 0, bildZeit: 0, rest: 0, blitz: 0, stoss: 0, plus: null, tag: SCHAU_TAG });
    laune("ruhig"); state.launeSeit = 9; bits = 0; vorher.clear(); himmelOben = false; handLeer();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilotArt) state.autopilot = pilot.pilotNeu(state.autopilotArt);
    shell.setCount(0);
    gegner?.runde();
    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt zap-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.cssH = 0; pult.neu = true; lichtJetzt = ""; katerBei = -1;
    messen(); nachtSetzen(SCHAU_TAG); promptSetzen();
    schauNeu();
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Tipp: hochkant auf dem Möbel unter dem Gerät.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl || !view.T) return;
    const t = state.beruehrung ? "Tippen startet. Mach auf jedem Kanal, was das Wort verlangt – drei Fehler, und das Gerät ist aus." : "Klick oder Leertaste startet. Mach auf jedem Kanal, was das Wort verlangt (Maus oder Leertaste und Pfeile).";
    if (promptEl.textContent !== t) promptEl.textContent = t;
    const T = view.T, frei = T.h - T.boden, hh = promptEl.offsetHeight || 60, y = Math.round(Math.min(T.h - hh - 10, T.boden + Math.max(8, (frei - hh) * 0.55)));
    promptEl.style.top = `${y}px`;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score"); if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahl.textContent = "0";
    const lauf = (now) => { if (!zahl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(lauf); };
    window.requestAnimationFrame(lauf);
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende"; handLeer();
    const S = state.S, punkte = state.punkte, geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, 5) }));
    const teile = [
      { was: `${S.kanaele} ${S.kanaele === 1 ? "Kanal" : "Kanäle"}`, mal: `× ${K.PUNKTE}`, punkte: S.kanaele * K.PUNKTE },
      S.bonus ? { was: "Genau, mutig, schnell", punkte: S.bonus } : null,
      S.filmPunkte ? { was: S.filme === 1 ? "1 Spielfilm" : S.filme ? `${S.filme} Spielfilme` : "Spielfilm, ein Stück weit", punkte: S.filmPunkte } : null,
    ].filter(Boolean);
    shell.showResult({
      label: "Deine Punkte", points: punkte, rechnung: teile.length > 1 ? teile : null,
      detail: [S.grund ? `${S.zuletzt}: ${S.grund}` : "", `${Math.round((S.tick * K.TAKT_MS) / 1000)} s`, S.pkt.block ? `Tempo ${S.pkt.block + 1}` : ""].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    neueRunde();
    state.phase = "zuschauen"; state.schau = null; state.rest = 0; state.autopilot = null; tagWechsel(0);
    umgeschaltet(state.S, "schalten");
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Zapping", area: "geschwindigkeit", accent: "#FF9A3C", accentDark: "#a34a12", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : neueRunde()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "channelZap", fassung: "z1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "channelZap", host, art: "tempo", fassung: "z1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  neueRunde();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const ort = (event) => { const r = feld?.getBoundingClientRect(); return r ? { x: event.clientX - r.left, y: event.clientY - r.top } : { x: 0, y: 0 }; };
  // Eine Bildbreite Weg sind 100 Einheiten, auf kleinen Schirmen etwas mehr.
  const zugFaktor = (art) => (B / Math.max(120, view.T.sw)) * (art === "mouse" ? 1.05 : view.T.sw < 420 ? 1.2 : 1.05);
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.button > 0) return;
    event.preventDefault();
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    const p = ort(event), f = { x: p.x, y: p.y, seite: seiteVon(p.x), art: event.pointerType };
    // Ein zweiter Finger, während der erste noch liegt: Das ist ein neuer Druck.
    if (hand.finger.size) hand.puls = true;
    hand.finger.set(event.pointerId, f); hand.oben = f; hand.tipp = true; hand[f.seite === "li" ? "tippLi" : "tippRe"] = true;
  });
  window.addEventListener("pointermove", (event) => {
    const f = hand.finger.get(event.pointerId);
    if (state.phase !== "spiel" || !view.T) return;
    const p = ort(event);
    if (f) {
      if (f === hand.oben) { const k = zugFaktor(f.art); hand.x += (p.x - f.x) * k; hand.y += (p.y - f.y) * k; }
      f.x = p.x; f.y = p.y; f.seite = seiteVon(p.x); return;
    }
    // Die Maus führt Ring, Blitzableiter und Säge auch ohne Taste.
    if (event.pointerType === "mouse") { const a = geste(); if (hand.mx !== null && (a === "senk" || a === "waag" || a === "saege")) { const k = zugFaktor("mouse"); hand.x += (p.x - hand.mx) * k; hand.y += (p.y - hand.my) * k; } hand.mx = p.x; hand.my = p.y; }
  });
  const fingerWeg = (event) => { const f = hand.finger.get(event.pointerId); if (!f) return; hand.finger.delete(event.pointerId); if (event.pointerType === "mouse") { hand.mx = f.x; hand.my = f.y; } if (hand.oben === f) hand.oben = [...hand.finger.values()].pop() || null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { hand.finger.clear(); hand.oben = null; for (const k of Object.keys(hand.taste)) hand.taste[k] = false; });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("button, a, input")) event.preventDefault(); });

  const TASTE = { " ": "an", Enter: "an", ArrowLeft: "li", ArrowRight: "re", ArrowUp: "ho", ArrowDown: "ru", a: "li", d: "re", w: "ho", s: "ru", A: "li", D: "re", W: "ho", S: "ru" };
  document.addEventListener("keydown", (event) => {
    const k = TASTE[event.key];
    if (!k || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    const a = geste(); hand.taste[k] = true;
    if (k === "an" || (k !== "an" && (a === "tipp" || a === "halten" || a === "warten"))) { hand.taste.an = true; hand.tipp = true; }
    if (k === "li") hand.tippLi = true; if (k === "re") hand.tippRe = true;
    if (a === "saege" && (k === "li" || k === "re")) hand.schub.x = k === "re" ? 32 : -32;
    if (a === "hoch" || a === "runter" || a === "wisch") { if (k === "li" || k === "re") { hand.schub.x = k === "re" ? 20 : -20; hand.schub.y = 0; } else if (k !== "an") { hand.schub.y = k === "ru" ? 20 : -20; hand.schub.x = 0; } else if (a !== "wisch") hand.schub.y = a === "hoch" ? -20 : 20; }
  });
  document.addEventListener("keyup", (event) => {
    const k = TASTE[event.key]; if (!k) return;
    hand.taste[k] = false; const T = hand.taste; if (k !== "an" && !T.li && !T.re && !T.ho && !T.ru) T.an = false; else if (k === "an") T.an = false;
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { hand.finger.clear(); hand.oben = null; } last = performance.now(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Programm als Text: die ersten n Punkte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const P = state.S.P, z = (v) => Math.round(v * 100) / 100, zeilen = [];
    for (let i = 0; i < n; i += 1) {
      const p = kern.punkt(P, i), Z = kern.aufgabe(P, i);
      zeilen.push([i, p.art, p.id || "", p.stufe, z(p.T), Z ? Object.keys(Z).filter((k) => typeof Z[k] === "number").map((k) => z(Z[k])).join("/") : ""].join(" "));
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappZapping = {
    K, kern, pilot, state, view, hand, takt, zeichnen, losGehts, kursText, BILD,
    autopilot(an) { state.autopilotArt = an ? (typeof an === "object" ? an : {}) : null; state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Ein Schritt mit fester Eingabe (Prüfungen).
    eingabe: ein,
  };
})();
