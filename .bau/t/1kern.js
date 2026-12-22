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
      // Das Tempo: im ersten Block 1, dann je Block T_PLUS schneller, ab dem
      // T_KNICK. Block noch einmal T_MEHR je Block dazu.
      T_PLUS: 0.38, T_KNICK: 4, T_MEHR: 0.14,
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
    // Einheiten in einer Richtung ist es ein Wisch. Danach zählt erst der
    // nächste Ansatz: Finger weg oder kurz still.
    const WISCH = 9;
    function wischen(Z, dt, E) {
      const W = Z.wi || (Z.wi = { x: 0, y: 0, zu: false });
      if (W.zu) {
        // Erst wenn die Hand ruht oder neu ansetzt, zählt der nächste Wischer.
        if (E.neu || (E.probe && Math.abs(E.dx) + Math.abs(E.dy) < 0.3)) { W.zu = false; W.x = 0; W.y = 0; }
        else return "";
      }
      const k = Math.exp(-dt / 0.16);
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
        Z.fenster = [0, 0.62, 0.5, 0.41][st];        // … so lange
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
        Z.tol = [0, 0.17, 0.14, 0.12][st];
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
        Z.tol = [0, 11, 9, 7.5][st];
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
        const lang = [0, 0.92, 0.72, 0.6][st];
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
    const stufeVon = (b) => (b < 1 ? 1 : b < 2 ? 2 : 3);
    // Der Punkt nr des Programms: Kanal, Sendepause oder Spielfilm.
    function punkt(P, nr) {
      const L = P.punkte;
      while (L.length <= nr) {
        const v = L[L.length - 1];
        const k = v ? v.k + (v.art === "kanal" ? 1 : 0) : 0;   // so viele Kanäle liegen davor
        const block = Math.floor(k / K.BLOCK);
        const T = tempoVon(block), stufe = stufeVon(block);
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
