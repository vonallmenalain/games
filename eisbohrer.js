/*
 * eisbohrer.js – Eisbohrer.
 * ---------------------------------------------------------------------------
 * Ein Gletscher in einer klaren Nacht, seitlich aufgeschnitten: oben Sterne,
 * Mond und ein Bohrturm im Schnee, darunter Schicht um Schicht Eis – klar,
 * trüb, tiefblau, mit Luftblasen und eingefrorenen Funden. Der Bohrer steht
 * senkrecht und fest; die Schichten ziehen seitlich an ihm vorbei, jede mit
 * eigenem Tempo und eigener Richtung, und tragen Felsbrocken mit.
 *
 * Halten bohrt in die nächste Schicht. Ist sie durch, rastet der Bohrer kurz
 * an der Grenze – wer weiter hält, bohrt gleich in die nächste. Loslassen
 * zieht ihn zurück an die Grenze über der Schicht, in der die Spitze steckt;
 * was dort schon gebohrt war, ist verloren. Steckt die Spitze in einer
 * Schicht, wenn ein Brocken an den Bohrer kommt, bricht er. Und von oben
 * friert das Bohrloch nach: Der Frost kriecht immer schneller herab, nie mehr
 * als ABSTAND Meter über der Grenze. Holt er die Spitze ein, ist Schluss.
 *
 * Punkte: Jede Schicht zählt – die k-te in einem Zug k Punkte (höchstens
 * fünf). Wer mehrere Schichten am Stück bohrt, bekommt also mehr, steckt aber
 * auch länger in Schichten, deren Brocken er nur vorausahnen kann.
 *
 * Der Gletscher kommt aus dem Zufall (zufall.js – im Turnier für alle
 * derselbe), in einem festen Takt: zuerst Schnee, dann dünne, langsame
 * Schichten mit einem Brocken, die alle in dieselbe Richtung ziehen. Jede
 * achte Schicht ist eine Wasserader ohne Brocken – wer sie durchbohrt, taut
 * das Bohrloch auf, der Frost fängt wieder ganz oben an. Ab der neunten
 * Schicht wechseln die Richtungen, ab der 19. pendelt jede achte Schicht hin
 * und her (an den Enden sichtbar langsamer), ab der 30. zieht jede achte als
 * Moräne voller kleiner Steine schnell im gleichmässigen Takt vorbei. Tiefer
 * werden die Schichten dicker, schneller und voller. Zwischen zwei Brocken ist
 * immer genug Platz, um durchzukommen – erst grosszügig, dann knapp.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in Metern und Sekunden; die
 * Hand wird alle drei Schritte (33 ms) gelesen. Genau das hält die
 * Aufzeichnung fest (geist.js: a gehalten, b die Spitze in Zentimetern, c das
 * Ende). Beim Zuschauen (?zuschauen=) baut dieselbe Saat denselben Gletscher,
 * und der Bohrer läuft Schritt für Schritt neu. Die Gegner bohren als blasse
 * Spitzen mit, wenn sie denselben Gletscher hatten.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "eisbohrer") return;

  const host = document.querySelector("#ebo-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Gletscher. Späne, Splitter und Sterne nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("iceDrill") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Schichten, Bohrer, Frost und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); die Hand wird alle EIN Schritte
      // (33 ms) gelesen – so oft liegt auch eine Probe in der Aufzeichnung.
      TAKT_MS: 11, EIN: 3,
      // Der Bohrer: so breit (m), so schnell bohrt er und zieht er zurück
      // (m/s). So viel (m) am Rand eines Brockens streift ihn noch nicht.
      BREIT: 0.36, BOHR: 2, ZURUECK: 6, GNADE: 0.06,
      // So lange (s) rastet er nach jeder Schicht an der Grenze.
      RAST: 0.28,
      // Eine Schicht ist ein Band von RING Metern, das immer wieder vorbeizieht.
      RING: 14,
      // Die k-te Schicht eines Zugs zählt k Punkte – höchstens KETTE_MAX.
      KETTE_MAX: 5,
      // Der Frost: beginnt FROST0 m über dem Schnee und kriecht mit
      // FROST_V + FROST_A·t (m/s) herab – nie mehr als ABSTAND m über der Grenze.
      FROST0: -2.2, FROST_V: 0.3, FROST_A: 0.014, ABSTAND: 5.5,
      // Der Takt: Jede ADER-te Schicht ist eine Wasserader. Ab WECHSEL_AB
      // wechseln die Richtungen, ab PENDEL_AB pendelt jede ADER-te Schicht,
      // ab MORAENE_AB zieht jede ADER-te als Moräne vorbei.
      ADER: 8, WECHSEL_AB: 9, PENDEL_AB: 19, MORAENE_AB: 30,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const TAU = Math.PI * 2;
    const lerp = (a, b, k) => a + (b - a) * k;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const rampe = (n, a, b) => klemm((n - a) / (b - a), 0, 1);
    const ring = (v) => ((v % K.RING) + K.RING) % K.RING;

    // Ein eigener Würfel je Schicht: Wie viele Zahlen die eine braucht,
    // ändert nichts an der nächsten.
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

    // Was die Schicht nr ist: «schnee» (die oberste), «wasser» (die Ader),
    // «pendel» (pendelt hin und her), «moraene» (kleine Steine im Takt) oder
    // «eis».
    function art(nr) {
      if (nr === 0) return "schnee";
      if (nr % K.ADER === K.ADER - 1) return "wasser";
      if (nr >= K.PENDEL_AB && (nr - K.PENDEL_AB) % K.ADER === 0) return "pendel";
      if (nr >= K.MORAENE_AB && (nr - K.MORAENE_AB) % K.ADER === 0) return "moraene";
      return "eis";
    }

    // Wie dick (m) und schnell (m/s) eine Schicht in der Tiefe nr ist, wie
    // viele Brocken sie trägt und wie viel Platz (das Vielfache dessen, was
    // der Bohrer braucht) zwischen zwei Brocken mindestens bleibt.
    function plan(nr) {
      return {
        dick: Math.min(2.2, 0.75 + 0.6 * rampe(nr, 4, 30) + 0.5 * rampe(nr, 30, 80) + 0.3 * rampe(nr, 80, 150)),
        tempo: 0.7 + 0.7 * rampe(nr, 0, 20) + 0.8 * rampe(nr, 20, 60) + 0.6 * rampe(nr, 60, 120),
        zahl: nr < 1 ? 0 : nr < 3 ? 1 : nr < 6 ? 2 : nr < 12 ? 3 : nr < 24 ? 4 : 5,
        platz: lerp(2.6, 1.35, rampe(nr, 4, 40)) - 0.15 * rampe(nr, 40, 100),
      };
    }

    // Wie weit die Schicht zur Zeit t (s) verschoben ist (m).
    function versatz(s, t) {
      if (s.pendel) return s.u0 + s.pendel.A * Math.sin((TAU * t) / s.pendel.P + s.pendel.ph);
      return s.u0 + s.dir * s.v * t;
    }

    // Liegt zur Zeit t ein Brocken am Bohrer? rand macht ihn breiter (m),
    // fehler verschiebt die Schicht (wie sie einer falsch einschätzt).
    function blockiert(s, t, rand = 0, fehler = 0) {
      if (!s.steine.length) return false;
      const u = versatz(s, t) + fehler;
      const halb = K.BREIT / 2 - K.GNADE + rand;
      for (const st of s.steine) {
        let c = st.a + st.w / 2 + u;
        c -= K.RING * Math.round(c / K.RING);
        if (Math.abs(c) < st.w / 2 + halb) return true;
      }
      return false;
    }

    // Die längste Zeit (s) am Stück, in der kein Brocken am Bohrer liegt –
    // über eine ganze Runde der Schicht.
    function freiZeit(s) {
      if (!s.steine.length) return Infinity;
      const T = s.pendel ? s.pendel.P : K.RING / Math.max(0.05, s.v);
      const n = Math.ceil(T / 0.01);
      let lauf = 0, best = 0, erst = -1;
      for (let k = 0; k < n * 2; k += 1) {
        if (blockiert(s, (k % n) * 0.01)) {
          if (erst < 0) erst = k;
          lauf = 0;
        } else if (erst >= 0) {
          lauf += 1;
          best = Math.max(best, lauf);
        }
        if (erst >= 0 && k >= erst + n) break;
      }
      return erst < 0 ? Infinity : best * 0.01;
    }

    // Brocken in einer Reihe: so viele, wie mit dem nötigen Platz dazwischen
    // ins Band passen; der Rest verteilt sich (in der Moräne gleichmässig).
    function reihe(z, s, p) {
      const moraene = s.art === "moraene";
      const luecke = p.platz * s.v * (s.h / K.BOHR) + K.BREIT;
      const breiten = [];
      let rest = K.RING;
      const n = moraene ? 40 : p.zahl;
      for (let k = 0; k < n; k += 1) {
        const w = moraene ? 0.32 + 0.14 * z() : Math.min(1.8, Math.max(0.7, s.h * (0.6 + 0.45 * z())));
        if (rest - w - luecke < 0) break;
        breiten.push(w);
        rest -= w + luecke;
      }
      if (!breiten.length) return { steine: [], luecke };
      const anteil = breiten.map(() => (moraene ? 1 : 0.12 + z() * z()));
      const summe = anteil.reduce((a, b) => a + b, 0);
      let x = z() * K.RING;
      const steine = breiten.map((w, j) => {
        const st = { a: ring(x), w };
        x += w + luecke + (rest * anteil[j]) / summe;
        return st;
      });
      return { steine, luecke };
    }

    // Am Anfang soll kein Brocken gleich am Bohrer sein: Die Schicht steht so,
    // dass der Bohrer im grössten Spalt liegt, näher beim Brocken, der wegzieht.
    function ruhigStellen(s) {
      const st = s.steine.slice().sort((a, b) => a.a - b.a);
      let best = -1, wo = 0;
      st.forEach((r, j) => {
        const n = st[(j + 1) % st.length];
        const rechts = r.a + r.w;
        const links = n.a + (j + 1 === st.length ? K.RING : 0);
        if (links - rechts > best) {
          best = links - rechts;
          wo = s.dir > 0 ? rechts + (links - rechts) * 0.68 : links - (links - rechts) * 0.68;
        }
      });
      s.u0 = -wo;
    }

    function schichtBauen(nr, saat, top) {
      const z = wuerfel(saatFuer(saat, nr));
      const a = art(nr);
      const p = plan(nr);
      const s = { nr, art: a, top, h: 0, bot: 0, v: 0, dir: 1, u0: 0, steine: [], pendel: null, optik: Math.floor(z() * 3), luecke: 0 };
      if (a === "schnee") {
        s.h = 0.7;
      } else if (a === "wasser") {
        s.h = 0.45;
        s.v = 0.5 + 0.3 * z();
        s.dir = nr < K.WECHSEL_AB || z() < 0.5 ? 1 : -1;
        s.u0 = z() * K.RING;
      } else if (a === "pendel") {
        // Ein Brocken schwingt durch die Bohrlinie – ab der 43. zwei, links
        // und rechts der Mitte: Dann bleibt nur, an der Wende zu bohren, wo
        // die Schicht langsam wird. Zwei weitere aussen kommen nie an den Bohrer.
        s.h = p.dick * (0.92 + 0.16 * z());
        s.v = p.tempo;
        const A = 1.5 + 0.35 * z();
        s.pendel = { A, P: 5.4 - 1.4 * rampe(nr, 19, 90), ph: z() * TAU };
        const zwei = nr >= 43;
        const w1 = Math.min(1.6, 0.8 + 0.3 * z() + 0.2 * (s.h - 1));
        const mitte = (z() - 0.5) * A * (zwei ? 0.5 : 1);
        const innen = [];
        if (zwei) {
          const w2 = Math.min(1.6, 0.8 + 0.3 * z() + 0.2 * (s.h - 1));
          const m1 = -A * (0.24 + 0.08 * z()), m2 = A * (0.24 + 0.08 * z());
          innen.push({ a: m1 - w1 / 2, w: w1 }, { a: m2 - w2 / 2, w: w2 });
          const probe = { ...s, steine: innen };
          if (freiZeit(probe) < Math.max(1.35 * (s.h / K.BOHR), s.h / K.BOHR + 0.3)) innen.pop();
        } else innen.push({ a: mitte - w1 / 2, w: w1 });
        const weit = Math.max(A + K.BREIT / 2 + 0.6, ...innen.map((st) => Math.max(Math.abs(st.a), Math.abs(st.a + st.w)) + 0.6));
        const wl = 0.9 + 0.3 * z(), wr = 0.9 + 0.3 * z();
        s.steine = [
          ...innen.map((st) => ({ a: ring(st.a), w: st.w })),
          { a: ring(-weit - A - 0.2 - z() * 0.8 - wl), w: wl },
          { a: ring(weit + A + 0.2 + z() * 0.8), w: wr },
        ];
        s.u0 = 0;
      } else {
        s.h = a === "moraene" ? 0.55 : p.dick * (nr >= 4 ? 0.92 + 0.16 * z() : 1);
        s.v = p.tempo * (nr >= 4 ? 0.9 + 0.2 * z() : 1) * (a === "moraene" ? 1.3 : 1);
        s.dir = nr < K.WECHSEL_AB ? 1 : z() < 0.5 ? -1 : 1;
        const r = reihe(z, s, p);
        s.steine = r.steine;
        s.luecke = r.luecke;
        if (nr <= 2 && s.steine.length) ruhigStellen(s);
        else s.u0 = z() * K.RING;
      }
      s.bot = top + s.h;
      return s;
    }

    // Die Schicht nr – gebaut, sobald jemand nach ihr fragt.
    function schicht(S, nr) {
      while (S.schichten.length <= nr) {
        const n = S.schichten.length;
        S.schichten.push(schichtBauen(n, S.saat, n ? S.schichten[n - 1].bot : 0));
      }
      return S.schichten[nr];
    }

    // Die Schicht, in der die Tiefe y (m) liegt.
    function schichtBei(S, y) {
      if (y < 0) return schicht(S, 0);
      let nr = 0;
      while (schicht(S, nr).bot <= y) nr += 1;
      return S.schichten[nr];
    }

    function neuerLauf(saat) {
      const S = {
        saat: saat >>> 0, schichten: [], tick: 0, ms: 0, halt: 0, zug: false,
        y: 0, i: 0, rast: 0, kette: 0, frost: K.FROST0,
        fertig: 0, punkte: 0, bonus: 0, besteKette: 0, adern: 0,
        aus: false, grund: "", endeMs: 0, ereignis: [],
      };
      schicht(S, 8);
      return S;
    }

    function ende(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.endeMs = S.ms;
      S.ereignis.push({ art: "aus", grund });
    }

    // Die Hand: gehalten (1) oder nicht (0) – bis zur nächsten Probe.
    function eingabe(S, a) {
      S.halt = a ? 1 : 0;
    }

    function schritt(S) {
      S.ereignis = [];
      if (S.aus) return;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      const t = S.ms / 1000;
      let s = schicht(S, S.i);
      if (S.halt) {
        if (!S.zug) { S.zug = true; S.kette = 0; }
        if (S.rast > 0) S.rast -= DT;
        else {
          S.y += K.BOHR * DT;
          if (S.y >= s.bot - 1e-9) {
            // Durch: Die Schicht zählt, der Bohrer rastet an der Grenze.
            S.y = s.bot;
            S.kette += 1;
            const k = Math.min(S.kette, K.KETTE_MAX);
            S.fertig += 1;
            S.punkte += k;
            S.bonus += k - 1;
            S.besteKette = Math.max(S.besteKette, S.kette);
            S.i += 1;
            S.rast = K.RAST;
            if (s.art === "wasser") { S.frost = s.bot - K.ABSTAND; S.adern += 1; }
            S.ereignis.push({ art: "durch", nr: s.nr, kette: S.kette, punkte: k, wasser: s.art === "wasser" });
            s = schicht(S, S.i);
          }
        }
      } else {
        if (S.zug) {
          S.zug = false;
          S.kette = 0;
          S.rast = 0;
          if (S.y > s.top + 1e-9) S.ereignis.push({ art: "zurueck", tief: S.y - s.top });
        }
        if (S.y > s.top) S.y = Math.max(s.top, S.y - K.ZURUECK * DT);
      }
      // Der Frost kriecht herab – nie weiter als ABSTAND über der Grenze.
      S.frost = Math.max(S.frost + (K.FROST_V + K.FROST_A * t) * DT, s.top - K.ABSTAND);
      // Steckt die Spitze in der Schicht, wenn ein Brocken kommt, bricht er.
      if (S.y > s.top + 1e-9 && blockiert(s, t)) { ende(S, "fels"); return; }
      if (S.frost >= S.y) { S.frost = S.y; ende(S, "frost"); }
    }

    // Der Pilot: An der Grenze plant er einen Zug – so viele Schichten am
    // Stück (höchstens gier), wie er für frei hält, mit rand Sekunden Luft.
    // reakt: so lange (s) zwischen Entschluss und Halten; streu: so weit (m)
    // verschätzt er sich, wo die Brocken sind (je Schicht neu).
    const pilotNeu = (o = {}) => ({ reakt: 0, streu: 0, rand: 0.08, gier: K.KETTE_MAX, z: wuerfel(o.saat || 1), plan: null, fuer: -1, fehler: [], ...o });

    function frei(S, nr, t0, t1, fehler) {
      const s = schicht(S, nr);
      if (!s.steine.length) return true;
      for (let t = t0; t <= t1 + 1e-9; t += DT) if (blockiert(s, t, 0, fehler)) return false;
      return true;
    }

    function pilotZiel(S, P) {
      if (S.aus || P.nichts) return 0;
      if (P.blind) return 1;
      const t = S.ms / 1000;
      if (P.plan) {
        if (t < P.plan.aus - 1e-9) return t >= P.plan.los - 1e-9 ? 1 : 0;
        P.plan = null;
        return 0;
      }
      const s = schicht(S, S.i);
      if (S.y > s.top + 1e-9) return 0;
      if (P.fuer !== S.i) {
        P.fuer = S.i;
        P.fehler = [];
        for (let k = 0; k < K.KETTE_MAX; k += 1) P.fehler.push(P.streu ? (P.z() + P.z() + P.z() - 1.5) * P.streu : 0);
      }
      const los = t + P.reakt;
      let start = los, schluss = los, m = 0;
      for (let k = 0; k < Math.min(P.gier, K.KETTE_MAX); k += 1) {
        const sk = schicht(S, S.i + k);
        const dauer = sk.h / K.BOHR;
        if (!frei(S, S.i + k, start - P.rand, start + dauer + P.rand, P.fehler[k])) break;
        m += 1;
        schluss = start + dauer;
        start = schluss + K.RAST;
      }
      if (!m) return 0;
      P.plan = { los, aus: schluss + K.RAST * 0.5 };
      return t >= los - 1e-9 ? 1 : 0;
    }

    // Die Schicht als Text: für die Prüfung «dieselbe Welt».
    const r2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
    function schichtText(s) {
      const p = s.pendel ? ` P${r2(s.pendel.A)}/${r2(s.pendel.P)}/${r2(s.pendel.ph)}` : "";
      const st = s.steine.map((x) => `${r2(x.a)}+${r2(x.w)}`).join(",");
      return `${s.nr}:${s.art} h${r2(s.h)} v${r2(s.v)}${s.dir < 0 ? "<" : ">"} u${r2(s.u0)}${p} [${st}]`;
    }

    // Was die Aufzeichnung trägt: a gehalten, b die Spitze (cm), c das Ende
    // (1 am Felsbrocken zerbrochen, 2 eingefroren).
    const FLAGGE = { fels: 1, frost: 2 };
    const GRUND = { 1: "fels", 2: "frost" };

    return {
      K, wuerfel, saatFuer, art, plan, versatz, blockiert, freiZeit, schichtBauen, schicht, schichtBei,
      neuerLauf, eingabe, schritt, ende, pilotNeu, pilotZiel, frei, schichtText, FLAGGE, GRUND,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1300;          // so lange sieht man, wie der Bohrer bricht oder einfriert
  const SPALTE = 5.2;             // so weit (m) links und rechts vom Bohrer ist der Gletscher offen
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.eisbohrer", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der der Bohrer brach oder einfror
    dauer: 0,               // die Spielzeit, zu der es geschah
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    ziel: { a: 0, b: 0, c: 0 },
    kamY: -1, kamV: 0,      // welche Tiefe (m) im Bild am Anker steht und wie schnell es folgt
    dreh: 0,                // wie weit sich die Bohrkrone gedreht hat (Bild)
    glut: 0,                // wie warm die Krone glüht (die Kette)
    blitz: 0,               // ein kurzes Aufleuchten beim Durchbruch
    taue: 0,                // das warme Licht der Wasserader
    vereist: 0,             // wie weit der Bohrer am Ende eingefroren ist
    stoss: 0,
    spaene: [], splitter: [], tropfen: [], flocken: [], zahlen: [],
    neuling: false,
    beruehrung: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let promptEl = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klMotor = null;
  let klWind = null;
  let klEis = null;
  const zeiger = { da: false, id: null };
  const tasten = { unten: false };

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

  function kulisseAn() {
    if (!klMotor) klMotor = klang()?.kulisse?.("eisbohrer.motor", { laut: 0.2 }) || null;
    if (!klWind) klWind = klang()?.kulisse?.("eisbohrer.wind", { laut: 0.3 }) || null;
    if (!klEis) klEis = klang()?.kulisse?.("eisbohrer.eis", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klMotor?.stop();
    klWind?.stop();
    klEis?.stop();
    klMotor = null;
    klWind = null;
    klEis = null;
  }

  function klangTakt() {
    const S = state.S;
    const an = state.phase === "spiel" || state.phase === "zuschauen";
    const laeuft = an && !state.endet;
    const bohrt = laeuft && S.halt && S.rast <= 0;
    klMotor?.laut(laeuft ? (bohrt ? 0.5 : 0.2) : 0);
    klMotor?.setze(bohrt ? 0.85 : 0.2);
    klWind?.laut(an ? 0.3 * clamp(1 - state.kamY / 7, 0, 1) : 0);
    klEis?.laut(an ? 0.24 * clamp(state.kamY / 5, 0, 1) : 0);
  }

  // ---------------------------------------------------------------------------
  // Was im Gletscher geschieht
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    for (const e of S.ereignis) {
      if (e.art === "durch") durchbruch(e);
      else if (e.art === "zurueck") ton("eisbohrer.zurueck", { laut: clamp(0.18 + e.tief * 0.18, 0.18, 0.5) }, 80);
      else if (e.art === "aus") sturz(e.grund, state.phase !== "spiel");
    }
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Durch eine Schicht: Es knirscht, die Krone glüht auf, ab der zweiten
  // Schicht im Zug steht die Zahl daneben.
  function durchbruch(e) {
    const S = state.S;
    ton("eisbohrer.durch", { laut: 0.45, hoehe: 0.9 + Math.min(4, e.kette - 1) * 0.08 }, 30);
    if (e.punkte >= 2) {
      ton("eisbohrer.kette", { laut: 0.3, hoehe: 0.8 + e.punkte * 0.1 }, 30);
      state.zahlen.push({ text: `+${e.punkte}`, y: S.y, leben: 1.1 });
    }
    state.blitz = 1;
    kids()?.vibrate?.(5);
    if (!ruhig()) spanStoss(S.y, 10, 1.3);
    if (e.wasser) {
      ton("eisbohrer.wasser", { laut: 0.5 }, 0);
      state.taue = 1;
      if (!ruhig()) tropfenStoss(S.y, 16);
    }
  }

  // Das Ende: am Brocken zerbrochen oder eingefroren.
  function sturz(grund, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: kern.FLAGGE[grund] || 1 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = grund;
    if (grund === "fels") {
      ton("eisbohrer.bruch", { laut: 0.95 }, 0);
      state.stoss = 0.7;
      splitterStoss(S.y, 22);
      kids()?.vibrate?.([30, 40, 70]);
    } else {
      ton("eisbohrer.frost", { laut: 0.8 }, 0);
      state.stoss = 0.25;
      kids()?.vibrate?.([20, 30, 60]);
    }
    if (nurBild || state.phase !== "spiel") return;
    zeiger.da = false;
    tasten.unten = false;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Hand – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // a: gehalten (0/1), b: wo die Spitze ist (cm), c: das Ende (kern.FLAGGE).
  function handLesen() {
    const S = state.S;
    const ein = state.autopilot ? kern.pilotZiel(S, state.autopilot) : (zeiger.da || tasten.unten ? 1 : 0);
    kern.eingabe(S, ein);
    state.ziel = { a: ein, b: Math.round(S.y * 100), c: 0 };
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
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) handLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält das Ende
    // fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: kern.FLAGGE[state.grund] || 1 });
    }
    nebenbei(dt);
    kameraTakt(dt);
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

  // Die Bildzeit des Gletschers: Nach dem Ende steht er still.
  const weltZeit = () => (state.endet ? state.dauer : state.S.ms / 1000);

  // Was nur zum Bild gehört: die Krone dreht und glüht, Späne fliegen, der
  // Frost knistert, wenn er nah ist, Schnee fällt.
  function nebenbei(dt) {
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const bohrt = laeuft && S.halt && S.rast <= 0;
    state.dreh += dt * (bohrt ? 16 : laeuft && S.halt ? 5 : 0);
    state.glut += ((laeuft ? Math.min(S.kette, K.KETTE_MAX) / K.KETTE_MAX : 0) - state.glut) * Math.min(1, dt * 6);
    state.blitz = Math.max(0, state.blitz - dt * 4);
    state.taue = Math.max(0, state.taue - dt * 0.9);
    state.stoss = Math.max(0, state.stoss - dt * 2.5);
    if (state.endet && state.grund === "frost") state.vereist = Math.min(1, state.vereist + dt * 2.4);
    if (bohrt && !ruhig() && state.spaene.length < 90 && Math.random() < dt * 45) spanStoss(S.y, 1, 1);
    if (laeuft) {
      const d = S.y - S.frost;
      if (d < 1.8) ton("eisbohrer.knister", { laut: clamp(0.2 + (1.8 - d) * 0.35, 0.2, 0.8) }, 200 + d * 220);
    }
    teile(state.spaene, dt, 9);
    teile(state.splitter, dt, 14);
    teile(state.tropfen, dt, 8);
    // Schnee fällt, solange der Himmel im Bild ist.
    if (view.M && Ysc(0) > 0 && !ruhig() && state.flocken.length < 40 && Math.random() < dt * 14) {
      const oben = state.kamY - view.anker / view.M;
      state.flocken.push({ x: (Math.random() - 0.5) * (view.pw / view.M), y: oben - 0.2, vx: 0.25 + Math.random() * 0.3, vy: 0.35 + Math.random() * 0.35, leben: 14, max: 14, r: 0.02 + Math.random() * 0.03, g: 0 });
    }
    teile(state.flocken, dt, 0);
    state.flocken = state.flocken.filter((p) => p.y < 0);
    for (const z of state.zahlen) z.leben -= dt;
    state.zahlen = state.zahlen.filter((z) => z.leben > 0);
  }

  function teile(liste, dt, schwere) {
    let j = 0;
    for (let i = 0; i < liste.length; i += 1) {
      const p = liste[i];
      p.leben -= dt;
      if (p.leben <= 0) continue;
      p.vy += (p.g ?? schwere) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.dw) p.w += p.dw * dt;
      liste[j++] = p;
    }
    liste.length = j;
  }

  // Eissplitter an der Krone: Sie spritzen seitlich und fallen zurück.
  function spanStoss(y, n, kraft) {
    for (let k = 0; k < n; k += 1) {
      const seite = Math.random() < 0.5 ? -1 : 1;
      state.spaene.push({
        x: seite * K.BREIT * (0.3 + Math.random() * 0.25), y: y - Math.random() * 0.15,
        vx: seite * (0.4 + Math.random() * 1.2) * kraft, vy: -(0.8 + Math.random() * 1.6) * kraft,
        leben: 0.35 + Math.random() * 0.35, max: 0.7, r: 0.012 + Math.random() * 0.02,
      });
    }
  }

  // Der Bruch: Stücke der Krone, Funken und Steinsplitter.
  function splitterStoss(y, n) {
    for (let k = 0; k < n; k += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const v = 1.5 + Math.random() * 3.5;
      state.splitter.push({
        x: (Math.random() - 0.5) * K.BREIT, y: y - 0.1 - Math.random() * 0.2,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, leben: 0.5 + Math.random() * 0.7, max: 1.2,
        w: Math.random() * TAU, dw: (Math.random() - 0.5) * 20, l: 0.04 + Math.random() * 0.08,
        funke: k % 3 === 0,
      });
    }
  }

  // Die Wasserader: Es spritzt aus dem Bohrloch.
  function tropfenStoss(y, n) {
    for (let k = 0; k < n; k += 1) {
      const seite = Math.random() < 0.5 ? -1 : 1;
      state.tropfen.push({
        x: seite * K.BREIT * 0.4, y: y - 0.05,
        vx: seite * (0.3 + Math.random() * 1.4), vy: -(1.2 + Math.random() * 2.2),
        leben: 0.5 + Math.random() * 0.4, max: 0.9, r: 0.02 + Math.random() * 0.025,
      });
    }
  }

  // Das Bild folgt der Spitze – vor dem Start schaut es etwas höher, auf
  // den Bohrturm.
  function kameraTakt(dt, sofort = false) {
    const S = state.S;
    const ziel = state.phase === "bereit" ? -1 : Math.max(0, S.y);
    if (sofort) { state.kamY = ziel; state.kamV = 0; return; }
    const w = state.phase === "bereit" ? 5 : 7;
    const a = w * w * (ziel - state.kamY) - 2 * w * state.kamV;
    state.kamV += a * dt;
    state.kamY = Math.max(-1.2, state.kamY + state.kamV * dt);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // M: ein Meter in Bildpunkten, anker: wo die Spitze im Bild steht.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, M: 0, cx: 0, anker: 0, oben: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "ebo-platz");
    feld = shell.el("div", "ebo-feld");
    canvas = document.createElement("canvas");
    canvas.className = "ebo-canvas";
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
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    canvas.width = view.pw;
    canvas.height = view.ph;
    view.oben = Math.round(frei * dpr);
    view.M = Math.max(12, Math.min(view.pw / (2 * SPALTE), (view.ph - view.oben) / 12));
    view.cx = Math.round(view.pw / 2);
    view.anker = Math.round(view.oben + (view.ph - view.oben) * 0.36);
    bilder = null;
    streifen.clear();
  }

  // Wo ein Punkt des Gletschers im Bild steht: x (m, 0 der Bohrer), y (Tiefe, m).
  const Xsc = (x) => view.cx + x * view.M;
  const Ysc = (y) => view.anker + (y - state.kamY) * view.M;

  // ---------------------------------------------------------------------------
  // Vorgemalt: Himmel, Bohrturm, Lichter, Ränder – und jede Schicht als Band
  // ---------------------------------------------------------------------------
  let bilder = null;
  const streifen = new Map();

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  const bildWuerfel = (saat) => kern.wuerfel(saat);
  const rgba = (c, a = 1, k = 1) => `rgba(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))},${a})`;

  function alleBilder() {
    if (bilder) return bilder;
    bilder = {
      himmel: himmelBild(),
      turm: turmBild(),
      lampe: glutBild(1.6, [255, 196, 120], 0.55),
      krone: glutBild(1.1, [190, 230, 255], 0.5),
      kette: glutBild(0.8, [255, 170, 80], 0.75),
      rand: randBilder(),
      boden: bodenBild(),
    };
    return bilder;
  }

  // Die Nacht über dem Gletscher: Sterne, Mond, zwei Bergketten.
  function himmelBild() {
    const M = view.M;
    const w = view.pw, h = Math.round(view.anker + 1.6 * M);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const z = bildWuerfel(4711);
    const v = x.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, "#03060f");
    v.addColorStop(0.55, "#0a1530");
    v.addColorStop(0.85, "#18284e");
    v.addColorStop(1, "#2a3c68");
    x.fillStyle = v;
    x.fillRect(0, 0, w, h);
    // Sterne
    const n = Math.round((w * h) / (M * M) * 2.2);
    for (let k = 0; k < n; k += 1) {
      const sx = z() * w, sy = z() * h * 0.85;
      const hell = z();
      const r = Math.max(0.6, M * (0.008 + 0.018 * hell * hell));
      x.fillStyle = `rgba(${220 + Math.round(35 * z())},${225 + Math.round(30 * z())},255,${0.25 + 0.7 * hell * (1 - sy / h)})`;
      x.beginPath();
      x.arc(sx, sy, r, 0, TAU);
      x.fill();
    }
    // Ein Schleier Milchstrasse
    x.save();
    x.translate(w * 0.3, h * 0.1);
    x.rotate(0.5);
    for (let k = 0; k < 60; k += 1) {
      x.fillStyle = `rgba(170,190,255,${0.015 + 0.02 * z()})`;
      x.beginPath();
      x.ellipse((z() - 0.2) * w * 0.9, (z() - 0.5) * M * 1.4, M * (0.6 + z()), M * (0.25 + 0.3 * z()), 0, 0, TAU);
      x.fill();
    }
    x.restore();
    // Der Mond mit Hof
    const mx = w * 0.82, my = Math.max(M * 1.2, h - 5.6 * M), mr = M * 0.32;
    const hof = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
    hof.addColorStop(0, "rgba(210,225,255,0.22)");
    hof.addColorStop(1, "rgba(210,225,255,0)");
    x.fillStyle = hof;
    x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    x.fillStyle = "#eef3ff";
    x.beginPath();
    x.arc(mx, my, mr, 0, TAU);
    x.fill();
    x.fillStyle = "rgba(170,182,210,0.45)";
    [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.16], [-0.05, 0.35, 0.12], [0.35, -0.35, 0.09]].forEach(([dx, dy, r]) => {
      x.beginPath();
      x.arc(mx + dx * mr, my + dy * mr, r * mr, 0, TAU);
      x.fill();
    });
    // Zwei Bergketten, die vordere dunkler; der Mond beleuchtet die Grate.
    const grund = h - 1.6 * M;
    const kette = (hoch, farbe, licht, saat) => {
      const zz = bildWuerfel(saat);
      const pts = [];
      let px = -M;
      while (px < w + M) {
        pts.push([px, grund - hoch * M * (0.35 + 0.65 * zz())]);
        px += M * (0.8 + 1.6 * zz());
      }
      x.fillStyle = farbe;
      x.beginPath();
      x.moveTo(-M, h);
      pts.forEach(([a, b]) => x.lineTo(a, b));
      x.lineTo(w + M, h);
      x.closePath();
      x.fill();
      x.strokeStyle = licht;
      x.lineWidth = Math.max(1, M * 0.03);
      x.beginPath();
      for (let k = 1; k < pts.length; k += 1) {
        const [a0, b0] = pts[k - 1], [a1, b1] = pts[k];
        if (b1 < b0) continue;
        x.moveTo(a0, b0);
        x.lineTo(a0 + (a1 - a0) * 0.45, b0 + (b1 - b0) * 0.45);
      }
      x.stroke();
    };
    kette(3.2, "#1a2647", "rgba(200,215,250,0.35)", 31);
    kette(1.9, "#101a33", "rgba(200,215,250,0.28)", 57);
    // Der Gletscher am Horizont
    const eis = x.createLinearGradient(0, grund, 0, h);
    eis.addColorStop(0, "#2c3f68");
    eis.addColorStop(1, "#5a74a6");
    x.fillStyle = eis;
    x.fillRect(0, grund + 0.6 * M, w, h);
    return c;
  }

  // Der Bohrturm: ein Dreibein aus Stahl über einer Plattform, daneben der
  // Motor und ein Schlitten mit Kisten, die Arbeitslampe am linken Bein.
  // Der Ursprung ist der Bohrer an der Schneedecke.
  const TURM_HOCH = 3.3;
  function turmBild() {
    const M = view.M;
    const W = Math.round(5.6 * M), H = Math.round(4.3 * M);
    const c = leinwand(W, H);
    const x = c.getContext("2d");
    x.translate(W / 2, H - 0.6 * M);
    x.scale(M, M);
    x.lineJoin = "round";
    x.lineCap = "round";
    const fuss = 1.35;
    const bein = (hh, seite) => seite * (fuss - (fuss - 0.16) * (hh / TURM_HOCH));
    // Die Verstrebung
    x.strokeStyle = "#252d3d";
    x.lineWidth = 0.035;
    x.beginPath();
    const stufen = [0.45, 1.1, 1.75, 2.4, 2.95];
    stufen.forEach((hh, k) => {
      x.moveTo(bein(hh, -1), -hh);
      x.lineTo(bein(hh, 1), -hh);
      if (k + 1 < stufen.length) {
        const h2 = stufen[k + 1];
        x.moveTo(bein(hh, k % 2 ? 1 : -1), -hh);
        x.lineTo(bein(h2, k % 2 ? -1 : 1), -h2);
      }
    });
    x.stroke();
    // Die Beine, vom Mond rechts angeleuchtet
    for (const seite of [-1, 1]) {
      x.strokeStyle = "#323b50";
      x.lineWidth = 0.1;
      x.beginPath();
      x.moveTo(bein(0, seite), 0);
      x.lineTo(bein(TURM_HOCH, seite), -TURM_HOCH);
      x.stroke();
      x.strokeStyle = "rgba(170,190,230,0.55)";
      x.lineWidth = 0.025;
      x.beginPath();
      x.moveTo(bein(0, seite) + 0.035, -0.02);
      x.lineTo(bein(TURM_HOCH, seite) + 0.035, -TURM_HOCH);
      x.stroke();
    }
    // Der Rollenkopf oben
    x.fillStyle = "#2a3142";
    x.fillRect(-0.34, -TURM_HOCH - 0.22, 0.68, 0.24);
    x.fillStyle = "rgba(170,190,230,0.5)";
    x.fillRect(-0.34, -TURM_HOCH - 0.22, 0.68, 0.035);
    x.strokeStyle = "#8c9bb8";
    x.lineWidth = 0.03;
    x.beginPath();
    x.arc(0, -TURM_HOCH - 0.1, 0.12, 0, TAU);
    x.stroke();
    // Die Plattform aus Holz auf kurzen Stützen
    x.fillStyle = "#1f2431";
    x.fillRect(-0.85, -0.26, 0.08, 0.26);
    x.fillRect(0.77, -0.26, 0.08, 0.26);
    x.fillStyle = "#5a4330";
    x.fillRect(-1, -0.36, 2, 0.12);
    x.fillStyle = "rgba(235,242,255,0.9)";
    x.fillRect(-1, -0.385, 2, 0.04);
    // Der Motor rechts: ein roter Kasten mit Lüftungsschlitzen und Auspuff
    x.fillStyle = "#8f3a26";
    x.fillRect(0.55, -1.02, 1.05, 0.66);
    x.fillStyle = "#b5503a";
    x.fillRect(0.55, -1.02, 1.05, 0.12);
    x.fillStyle = "rgba(20,10,10,0.55)";
    for (let k = 0; k < 4; k += 1) x.fillRect(0.68 + k * 0.2, -0.8, 0.1, 0.3);
    x.fillStyle = "#2a2a30";
    x.fillRect(1.38, -1.5, 0.08, 0.5);
    x.fillStyle = "rgba(235,242,255,0.92)";
    x.fillRect(0.53, -1.05, 1.09, 0.05);
    // Der Schlitten mit Kisten links
    x.fillStyle = "#2a2420";
    x.fillRect(-2.55, -0.08, 1.2, 0.05);
    x.fillStyle = "#6b4a2e";
    x.fillRect(-2.45, -0.56, 0.6, 0.48);
    x.fillRect(-1.85, -0.4, 0.42, 0.32);
    x.strokeStyle = "rgba(30,18,10,0.6)";
    x.lineWidth = 0.02;
    x.strokeRect(-2.45, -0.56, 0.6, 0.48);
    x.strokeRect(-1.85, -0.4, 0.42, 0.32);
    x.fillStyle = "rgba(235,242,255,0.92)";
    x.fillRect(-2.47, -0.59, 0.64, 0.05);
    x.fillRect(-1.87, -0.43, 0.46, 0.05);
    // Die Lampe am linken Bein, ihr Licht auf dem Schnee
    const lx = bein(2.2, -1) - 0.12, ly = -2.2;
    const pool = x.createRadialGradient(-0.5, 0.05, 0.1, -0.5, 0.05, 2.4);
    pool.addColorStop(0, "rgba(255,200,130,0.32)");
    pool.addColorStop(1, "rgba(255,200,130,0)");
    x.fillStyle = pool;
    x.save();
    x.scale(1, 0.28);
    x.beginPath();
    x.arc(-0.5, 0.2, 2.4, 0, TAU);
    x.fill();
    x.restore();
    x.fillStyle = "#1c2130";
    x.fillRect(lx - 0.12, ly - 0.08, 0.2, 0.16);
    x.fillStyle = "#ffe6b0";
    x.fillRect(lx - 0.14, ly - 0.06, 0.05, 0.12);
    return c;
  }

  // Ein weiches Licht (vorgemalt), Durchmesser d Meter.
  function glutBild(d, farbe, a) {
    const r = Math.max(4, Math.round((d * view.M) / 2));
    const c = leinwand(r * 2, r * 2);
    const x = c.getContext("2d");
    const v = x.createRadialGradient(r, r, 0, r, r, r);
    v.addColorStop(0, rgba(farbe, a));
    v.addColorStop(0.35, rgba(farbe, a * 0.45));
    v.addColorStop(1, rgba(farbe, 0));
    x.fillStyle = v;
    x.fillRect(0, 0, r * 2, r * 2);
    return c;
  }

  // Die Ränder: Wo das Bild breiter ist als der offene Gletscher, liegt
  // er im Dunkeln – hoch und quer sieht man gleich viel.
  function randBilder() {
    const M = view.M;
    const kante = view.cx - SPALTE * M;
    if (kante < 4) return null;
    const w = Math.ceil(kante + 0.35 * M);
    const c = leinwand(w, 4);
    const x = c.getContext("2d");
    const v = x.createLinearGradient(w, 0, 0, 0);
    v.addColorStop(0, "rgba(3,7,16,0)");
    v.addColorStop(Math.min(0.9, (0.8 * M) / w), "rgba(3,7,16,0.9)");
    v.addColorStop(1, "rgba(3,7,16,0.94)");
    x.fillStyle = v;
    x.fillRect(0, 0, w, 4);
    const r = leinwand(w, 4);
    const rx = r.getContext("2d");
    rx.translate(w, 0);
    rx.scale(-1, 1);
    rx.drawImage(c, 0, 0);
    return { links: c, rechts: r, w };
  }

  // Ganz unten wird das Eis dunkel wie tiefes Wasser.
  function bodenBild() {
    const h = Math.round(view.ph * 0.22);
    const c = leinwand(4, h);
    const x = c.getContext("2d");
    const v = x.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, "rgba(2,10,26,0)");
    v.addColorStop(1, "rgba(2,10,26,0.72)");
    x.fillStyle = v;
    x.fillRect(0, 0, 4, h);
    return c;
  }

  // Die Farbe einer Schicht: klar, trüb oder tiefblau – tiefer dunkler.
  const FARBE = {
    schnee: [236, 243, 252],
    wasser: [14, 34, 66],
    moraene: [146, 154, 164],
    pendel: [112, 204, 210],
    eis: [[166, 212, 240], [196, 214, 230], [94, 158, 220]],
  };
  function grundFarbe(s) {
    const f = s.art === "eis" ? FARBE.eis[s.optik] : FARBE[s.art];
    if (s.art === "wasser" || s.art === "schnee") return f;
    const tief = clamp(s.top / 55, 0, 1);
    const k = 1 - 0.45 * tief;
    const blau = [16, 40, 84];
    return f.map((v, j) => Math.round(lerp(v * k, blau[j], 0.42 * tief)));
  }

  // Ein Band der Schicht: RING Meter breit, nahtlos, mit allem, was mitzieht.
  function streifenBild(s) {
    const M = view.M;
    const W = Math.max(8, Math.round(K.RING * M));
    const oben = s.art === "schnee" ? Math.round(0.3 * M) : 0;
    const hh = s.h * M;
    const H = Math.max(3, Math.round(hh) + 2 + oben);
    const c = leinwand(W, H);
    const x = c.getContext("2d");
    const z = bildWuerfel((state.S.saat ^ Math.imul(s.nr + 1, 2654435761)) >>> 0);
    const f = grundFarbe(s);
    // Etwas nahtlos malen: am Rand noch einmal auf der anderen Seite.
    const rund = (px, breite, malen) => {
      malen(px);
      if (px - breite < 0) malen(px + W);
      if (px + breite > W) malen(px - W);
    };
    const v = x.createLinearGradient(0, oben, 0, oben + hh);
    v.addColorStop(0, rgba(f, 1, 1.1));
    v.addColorStop(0.45, rgba(f));
    v.addColorStop(1, rgba(f, 1, 0.8));
    x.fillStyle = v;
    x.fillRect(0, oben, W, H - oben);

    if (s.art === "schnee") {
      // Die Schneedecke: sanfte Wehen, im Mondlicht bläulich schattiert.
      x.fillStyle = rgba(f);
      x.beginPath();
      x.moveTo(0, oben + 2);
      const n = 14;
      for (let k = 0; k <= n; k += 1) {
        const px = (k / n) * W;
        const py = oben - (0.05 + 0.18 * Math.abs(Math.sin(k * 1.7 + 0.4))) * M * (k === 0 || k === n ? 0.3 : 1);
        x.lineTo(px, py);
      }
      x.lineTo(W, oben + 2);
      x.closePath();
      x.fill();
      x.fillStyle = "rgba(120,150,210,0.18)";
      for (let k = 0; k < 10; k += 1) {
        rund(z() * W, M * 1.2, (px) => {
          x.beginPath();
          x.ellipse(px, oben + hh * (0.3 + 0.5 * z()), M * (0.6 + z()), M * 0.08, 0, 0, TAU);
          x.fill();
        });
      }
      x.fillStyle = "rgba(255,255,255,0.9)";
      for (let k = 0; k < 40; k += 1) x.fillRect(z() * W, oben + z() * hh, Math.max(1, M * 0.012), Math.max(1, M * 0.012));
    } else if (s.art === "wasser") {
      // Die Ader: dunkles Wasser, helle Strömungsfäden, Bläschen.
      x.strokeStyle = "rgba(120,180,240,0.22)";
      x.lineWidth = Math.max(1, M * 0.012);
      for (let k = 0; k < 18; k += 1) {
        const py = oben + hh * (0.15 + 0.7 * z()), l = M * (0.8 + 2 * z());
        rund(z() * W, l, (px) => {
          x.beginPath();
          x.moveTo(px, py);
          x.bezierCurveTo(px + l * 0.3, py - M * 0.04, px + l * 0.6, py + M * 0.04, px + l, py);
          x.stroke();
        });
      }
      x.fillStyle = "rgba(160,210,255,0.35)";
      for (let k = 0; k < 24; k += 1) {
        x.beginPath();
        x.arc(z() * W, oben + hh * (0.2 + 0.6 * z()), Math.max(1, M * (0.01 + 0.015 * z())), 0, TAU);
        x.fill();
      }
    } else {
      // Eis: Schlieren, Luftblasen, feine Risse.
      const trueb = s.art === "eis" && s.optik === 1;
      const tiefblau = s.art === "eis" && s.optik === 2;
      x.strokeStyle = "rgba(255,255,255,0.07)";
      x.lineWidth = Math.max(1, M * 0.01);
      for (let k = 0; k < 10; k += 1) {
        const py = oben + hh * z(), l = M * (1 + 3 * z());
        rund(z() * W, l, (px) => {
          x.beginPath();
          x.moveTo(px, py);
          x.lineTo(px + l, py + (z() - 0.5) * M * 0.06);
          x.stroke();
        });
      }
      if (s.art === "pendel") {
        // Gebänderte Wellen: Diese Schicht pendelt.
        x.strokeStyle = "rgba(230,255,255,0.22)";
        x.lineWidth = Math.max(1, M * 0.018);
        for (let b = 1; b <= 3; b += 1) {
          const py = oben + (hh * b) / 4;
          x.beginPath();
          for (let k = 0; k <= 56; k += 1) {
            const px = (k / 56) * W;
            const yy = py + Math.sin((k / 56) * TAU * 7) * M * 0.05;
            if (k) x.lineTo(px, yy); else x.moveTo(px, yy);
          }
          x.stroke();
        }
      }
      if (s.art === "moraene") {
        // Grus zwischen den Steinen
        for (let k = 0; k < 160; k += 1) {
          x.fillStyle = `rgba(${60 + Math.round(40 * z())},${55 + Math.round(30 * z())},${50 + Math.round(30 * z())},${0.25 + 0.3 * z()})`;
          const r = Math.max(1, M * (0.006 + 0.01 * z()));
          x.fillRect(z() * W, oben + hh * (0.1 + 0.8 * z()), r, r);
        }
      }
      const blasen = trueb ? 70 : tiefblau ? 10 : 22;
      for (let k = 0; k < blasen; k += 1) {
        const r = Math.max(1, M * (trueb ? 0.008 + 0.016 * z() : 0.015 + 0.045 * z() * z()));
        const py = oben + r + (hh - 2 * r) * z();
        rund(z() * W, r, (px) => {
          x.fillStyle = trueb ? "rgba(255,255,255,0.4)" : "rgba(235,248,255,0.16)";
          x.beginPath();
          x.arc(px, py, r, 0, TAU);
          x.fill();
          if (!trueb) {
            x.strokeStyle = "rgba(255,255,255,0.45)";
            x.lineWidth = Math.max(1, r * 0.25);
            x.beginPath();
            x.arc(px, py, r * 0.95, Math.PI * 1.05, Math.PI * 1.6);
            x.stroke();
          }
        });
      }
      if (trueb) {
        x.fillStyle = "rgba(255,255,255,0.07)";
        for (let k = 0; k < 8; k += 1) {
          rund(z() * W, M * 1.5, (px) => {
            x.beginPath();
            x.ellipse(px, oben + hh * (0.2 + 0.6 * z()), M * (0.8 + z()), hh * 0.25, 0, 0, TAU);
            x.fill();
          });
        }
      }
      if (tiefblau) {
        x.strokeStyle = "rgba(200,235,255,0.22)";
        x.lineWidth = Math.max(1, M * 0.01);
        for (let k = 0; k < 5; k += 1) {
          rund(z() * W, M, (px) => {
            let py = oben + hh * z();
            x.beginPath();
            x.moveTo(px, py);
            let qx = px;
            for (let j = 0; j < 4; j += 1) {
              qx += M * (0.1 + 0.2 * z());
              py += (z() - 0.5) * M * 0.25;
              x.lineTo(qx, py);
            }
            x.stroke();
          });
        }
      }
      // Ein Fund im Eis, ab und zu: ein Blatt, eine Feder, eine Muschel.
      if (s.art === "eis" && z() < 0.3) fundMalen(x, s, z, W, oben, hh, rund);
      // Ein dunkler Hof um die Brocken, dann die Brocken selbst.
      for (const st of s.steine) {
        const w = st.w * M;
        rund(st.a * M + w / 2, w, (px) => steinMalen(x, px - w / 2, oben, w, hh, z, s.art === "moraene"));
      }
    }
    // Die Grenze zur Schicht darüber: ein heller und ein dunkler Strich.
    if (s.art !== "schnee") {
      x.fillStyle = "rgba(255,255,255,0.3)";
      x.fillRect(0, oben, W, Math.max(1, Math.round(M * 0.02)));
      x.fillStyle = "rgba(8,16,34,0.28)";
      x.fillRect(0, oben + Math.max(1, Math.round(M * 0.02)), W, Math.max(1, Math.round(M * 0.018)));
    }
    return { bild: c, oben };
  }

  function fundMalen(x, s, z, W, oben, hh, rund) {
    // Nicht neben einem Brocken.
    let px = 0, ok = false;
    for (let k = 0; k < 6 && !ok; k += 1) {
      px = z() * W;
      const m = px / view.M;
      ok = s.steine.every((st) => {
        let d = m - (st.a + st.w / 2);
        d -= K.RING * Math.round(d / K.RING);
        return Math.abs(d) > st.w / 2 + 0.5;
      });
    }
    if (!ok) return;
    const M = view.M;
    const py = oben + hh * (0.3 + 0.4 * z());
    const art = Math.floor(z() * 3);
    const dreh = (z() - 0.5) * 1.6;
    rund(px, M * 0.4, (qx) => {
      x.save();
      x.translate(qx, py);
      x.rotate(dreh);
      x.scale(1.5, 1.5);
      x.globalAlpha = 0.75;
      if (art === 0) {
        // Ein Blatt
        x.fillStyle = "#8a7a3a";
        x.beginPath();
        x.ellipse(0, 0, M * 0.13, M * 0.06, 0, 0, TAU);
        x.fill();
        x.strokeStyle = "#5a4a20";
        x.lineWidth = Math.max(1, M * 0.008);
        x.beginPath();
        x.moveTo(-M * 0.17, 0);
        x.lineTo(M * 0.12, 0);
        x.stroke();
      } else if (art === 1) {
        // Eine Feder
        x.strokeStyle = "#e8e4dc";
        x.lineWidth = Math.max(1, M * 0.008);
        x.beginPath();
        x.moveTo(-M * 0.14, 0);
        x.lineTo(M * 0.14, 0);
        for (let k = -5; k <= 5; k += 1) {
          x.moveTo(k * M * 0.025, 0);
          x.lineTo(k * M * 0.025 + M * 0.03, -M * 0.05);
          x.moveTo(k * M * 0.025, 0);
          x.lineTo(k * M * 0.025 + M * 0.03, M * 0.05);
        }
        x.stroke();
      } else {
        // Eine Muschel
        x.fillStyle = "#d9c3a5";
        x.beginPath();
        x.moveTo(0, M * 0.05);
        x.arc(0, M * 0.05, M * 0.1, Math.PI * 1.1, Math.PI * 1.9);
        x.closePath();
        x.fill();
        x.strokeStyle = "#8f7656";
        x.lineWidth = Math.max(1, M * 0.006);
        x.beginPath();
        for (let k = 0; k < 5; k += 1) {
          const a = Math.PI * (1.15 + k * 0.17);
          x.moveTo(0, M * 0.05);
          x.lineTo(Math.cos(a) * M * 0.1, M * 0.05 + Math.sin(a) * M * 0.1);
        }
        x.stroke();
      }
      x.restore();
    });
  }

  // Ein Felsbrocken: unregelmässig, aber nie breiter als sein Kasten – so
  // sieht man genau, wann er den Bohrer streift.
  function steinMalen(x, x0, y0, w, h, z, klein) {
    const M = view.M;
    const rand = klein ? h * 0.1 : Math.max(1, h * 0.06);
    const cx = x0 + w / 2, cy = y0 + h / 2, rx = w / 2, ry = h / 2 - rand;
    const n = klein ? 10 : 16;
    const pk = klein ? 0.85 : 0.72;
    const pts = [];
    const schief = (z() - 0.5) * 0.5;
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * TAU + 0.2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Die breiteste Stelle reicht bis an den Kasten, sonst Kanten und Dellen.
      const f = Math.abs(ca) > 0.97 ? 1 : 1 - 0.16 * z();
      pts.push([cx + rx * Math.sign(ca) * Math.abs(ca) ** pk * f, cy + ry * Math.sign(sa) * Math.abs(sa) ** pk * f + schief * ca * ry * 0.3]);
    }
    const pfad = () => {
      x.beginPath();
      pts.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b)));
      x.closePath();
    };
    // Der Hof im Eis
    x.fillStyle = "rgba(6,14,30,0.2)";
    x.beginPath();
    x.ellipse(cx, cy, rx + M * 0.08, ry + M * 0.05, 0, 0, TAU);
    x.fill();
    const TOENE = [[92, 86, 84], [96, 82, 70], [70, 74, 84], [100, 84, 76], [84, 82, 72]];
    const ton = TOENE[Math.floor(z() * TOENE.length)];
    const v = x.createLinearGradient(cx - rx, cy - ry, cx + rx * 0.6, cy + ry);
    v.addColorStop(0, rgba(ton, 1, 1.4));
    v.addColorStop(0.5, rgba(ton));
    v.addColorStop(1, rgba(ton, 1, 0.45));
    x.fillStyle = v;
    pfad();
    x.fill();
    // Ein matter Glanz oben links
    x.save();
    pfad();
    x.clip();
    const glanz = x.createRadialGradient(cx - rx * 0.35, cy - ry * 0.4, 0, cx - rx * 0.35, cy - ry * 0.4, Math.max(rx, ry) * 0.9);
    glanz.addColorStop(0, "rgba(255,245,230,0.22)");
    glanz.addColorStop(1, "rgba(255,245,230,0)");
    x.fillStyle = glanz;
    x.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    // Schichtung im Gestein
    if (!klein) {
      x.strokeStyle = "rgba(20,14,12,0.18)";
      x.lineWidth = Math.max(1, M * 0.018);
      for (let k = 0; k < 3; k += 1) {
        const yy = cy - ry + ry * 2 * (0.25 + 0.25 * k) + (z() - 0.5) * ry * 0.2;
        x.beginPath();
        x.moveTo(cx - rx, yy + schief * rx * 0.3);
        x.lineTo(cx + rx, yy - schief * rx * 0.3);
        x.stroke();
      }
    }
    x.restore();
    // Körner und ein Riss
    for (let k = 0; k < (klein ? 4 : 14); k += 1) {
      x.fillStyle = z() < 0.5 ? "rgba(200,190,175,0.35)" : "rgba(20,16,14,0.35)";
      const r = Math.max(1, M * 0.012);
      x.fillRect(cx + (z() - 0.5) * rx * 1.3, cy + (z() - 0.5) * ry * 1.3, r, r);
    }
    if (!klein) {
      x.strokeStyle = "rgba(20,14,12,0.5)";
      x.lineWidth = Math.max(1, M * 0.012);
      x.beginPath();
      let qx = cx - rx * 0.4, qy = cy - ry * 0.5;
      x.moveTo(qx, qy);
      for (let k = 0; k < 3; k += 1) {
        qx += rx * 0.25;
        qy += ry * (0.2 + 0.25 * z());
        x.lineTo(qx, qy);
      }
      x.stroke();
    }
    x.lineWidth = Math.max(1, M * 0.02);
    x.strokeStyle = "rgba(16,12,12,0.75)";
    pfad();
    x.stroke();
    x.lineWidth = Math.max(1, M * 0.012);
    x.strokeStyle = "rgba(225,215,200,0.4)";
    x.beginPath();
    pts.slice(Math.round(n * 0.45), Math.round(n * 0.8)).forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.stroke();
  }

  function streifenFuer(s) {
    let b = streifen.get(s.nr);
    if (!b) {
      b = streifenBild(s);
      streifen.set(s.nr, b);
    }
    return b;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function zeichneSchichten(t, yOben, yUnten) {
    const S = state.S;
    let nr = kern.schichtBei(S, Math.max(0, yOben)).nr;
    // Was weit oben liegt, wird nicht mehr gebraucht.
    if (streifen.size > 40) for (const k of streifen.keys()) if (k < nr - 4) streifen.delete(k);
    const W = Math.round(K.RING * view.M);
    while (true) {
      const s = kern.schicht(S, nr);
      if (s.top > yUnten) break;
      const b = streifenFuer(s);
      const y0 = Math.round(Ysc(s.top)) - b.oben;
      const u = s.v || s.pendel ? kern.versatz(s, t) : 0;
      // Das Band wiederholt sich: von links nach rechts so oft wie nötig.
      let x0 = view.cx + u * view.M;
      x0 -= W * Math.ceil(x0 / W);
      for (let px = x0; px < view.pw; px += W) g.drawImage(b.bild, Math.round(px * 4) / 4, y0);
      nr += 1;
    }
  }

  function zeichneHimmel() {
    const B = bilder;
    const ys = Math.round(Ysc(0) + 0.5 * view.M);
    const y0 = ys - B.himmel.height;
    if (y0 > 0) {
      g.fillStyle = "#03060f";
      g.fillRect(0, 0, view.pw, y0 + 1);
    }
    g.drawImage(B.himmel, 0, y0);
    // Ein paar Sterne funkeln.
    if (!ruhig()) {
      for (let k = 0; k < 10; k += 1) {
        const sx = ((k * 0.6180339 + 0.13) % 1) * view.pw;
        const sy = y0 + (((k * 0.4142 + 0.31) % 1) * 0.6) * B.himmel.height;
        if (sy < -4 || sy > ys - view.M * 2) continue;
        const a = 0.5 + 0.5 * Math.sin(state.zeit * (1.3 + k * 0.37) + k * 2.1);
        const r = Math.max(1, view.M * 0.022) * (0.6 + a * 0.8);
        g.fillStyle = `rgba(235,242,255,${0.25 + 0.6 * a})`;
        g.fillRect(sx - r, sy - r * 0.18, r * 2, r * 0.36);
        g.fillRect(sx - r * 0.18, sy - r, r * 0.36, r * 2);
      }
    }
    // Schneeflocken
    g.fillStyle = "rgba(240,246,255,0.75)";
    for (const p of state.flocken) {
      const r = Math.max(1, p.r * view.M);
      g.fillRect(Xsc(p.x) - r / 2, Ysc(p.y) - r / 2, r, r);
    }
  }

  function zeichneTurm() {
    const B = bilder;
    const M = view.M;
    const x0 = Math.round(view.cx - B.turm.width / 2);
    const y0 = Math.round(Ysc(0) - B.turm.height + 0.6 * M);
    if (y0 > view.ph || y0 + B.turm.height < 0) return;
    g.drawImage(B.turm, x0, y0);
    // Das rote Licht oben blinkt, die Lampe brennt.
    const lx = Xsc(-(1.35 - (1.35 - 0.16) * (2.2 / TURM_HOCH)) - 0.13), ly = Ysc(-2.2);
    g.globalCompositeOperation = "lighter";
    g.drawImage(B.lampe, Math.round(lx - B.lampe.width / 2), Math.round(ly - B.lampe.height / 2));
    g.globalCompositeOperation = "source-over";
    if (Math.sin(state.zeit * 3.2) > 0.2) {
      g.fillStyle = "#ff5a4a";
      g.beginPath();
      g.arc(Xsc(0), Ysc(-TURM_HOCH - 0.28), Math.max(1.5, M * 0.05), 0, TAU);
      g.fill();
    }
  }

  // Das Bohrloch: verrohrt, wo die Schichten durch sind, offen in der
  // Schicht, in der die Spitze steckt. Darin das Gestänge und der Frost.
  function zeichneSchacht() {
    const S = state.S;
    const M = view.M;
    const s = kern.schicht(S, S.i);
    const halb = (K.BREIT / 2) * M;
    const yTop = Math.max(-4, Ysc(0));
    const yRohr = Ysc(s.top);
    const ySp = Ysc(S.y);
    const cx = view.cx;
    // Das offene Loch in der aktuellen Schicht
    if (ySp > yRohr + 0.5) {
      g.fillStyle = "#0c1626";
      g.fillRect(cx - halb, yRohr, halb * 2, ySp - yRohr);
    }
    // Das Rohr
    if (yRohr > yTop) {
      const a = Math.max(yTop, -4), b = Math.min(yRohr, view.ph + 4);
      if (b > a) {
        const wand = Math.max(2, M * 0.04);
        g.fillStyle = "#0a111f";
        g.fillRect(cx - halb, a, halb * 2, b - a);
        g.fillStyle = "#6d7a92";
        g.fillRect(cx - halb - wand, a, wand, b - a);
        g.fillRect(cx + halb, a, wand, b - a);
        g.fillStyle = "rgba(220,232,255,0.5)";
        g.fillRect(cx + halb, a, Math.max(1, wand * 0.35), b - a);
        // Flansche an den Grenzen
        g.fillStyle = "#8a96ac";
        const fl = Math.max(2, M * 0.05);
        for (let k = Math.max(1, kern.schichtBei(S, Math.max(0, state.kamY - view.anker / M)).nr); k <= S.i; k += 1) {
          const yy = Ysc(kern.schicht(S, k).top);
          if (yy < a - fl || yy > b + fl) continue;
          g.fillRect(cx - halb - wand * 2, yy - fl / 2, halb * 2 + wand * 4, fl);
        }
      }
    }
    // Der Frost im Bohrloch: von oben bis zur Front, mit Zapfen.
    const fy = Ysc(Math.min(S.frost, S.y));
    if (S.frost > 0 && fy > yTop) {
      const a = Math.max(yTop, -4);
      g.fillStyle = "rgba(205,228,250,0.16)";
      g.fillRect(cx - halb * 1.8, a, halb * 3.6, fy - a);
      g.fillStyle = "rgba(226,240,255,0.95)";
      g.fillRect(cx - halb, a, halb * 2, fy - a);
      g.beginPath();
      const n = 6;
      g.moveTo(cx - halb, fy);
      for (let k = 0; k < n; k += 1) {
        const x0 = cx - halb + (k / n) * halb * 2;
        g.lineTo(x0 + halb / n, fy + M * (0.08 + 0.09 * (((k * 7) % 3) / 2)));
        g.lineTo(x0 + (halb * 2) / n, fy);
      }
      g.closePath();
      g.fill();
    }
    // Die Bohrlinie: zwei feine Striche unter der Spitze zeigen, wo der
    // Bohrer durch die nächsten Schichten kommt.
    if (!state.endet) {
      const von = ySp + Math.max(2, M * 0.06), bis = Math.min(view.ph, ySp + 4.5 * M);
      const strich = Math.max(1, Math.round(M * 0.022)), stueck = Math.max(4, Math.round(M * 0.13));
      for (let yy = von; yy < bis; yy += stueck * 2) {
        g.globalAlpha = 0.5 * (1 - (yy - von) / (bis - von));
        g.fillStyle = "#ffe6b4";
        g.fillRect(cx - halb, yy, strich, stueck);
        g.fillRect(cx + halb - strich, yy, strich, stueck);
      }
      g.globalAlpha = 1;
    }
    // Das Gestänge vom Turm bis zur Krone
    const kopf = ySp - 0.34 * M;
    const ya = Math.max(-4, Ysc(-TURM_HOCH - 0.05));
    const st = Math.max(2, M * 0.11);
    if (kopf > ya) {
      g.fillStyle = "#4a5468";
      g.fillRect(cx - st / 2, ya, st, kopf - ya);
      g.fillStyle = "rgba(230,238,255,0.55)";
      g.fillRect(cx + st * 0.12, ya, Math.max(1, st * 0.2), kopf - ya);
      // Es dreht sich: schräge Marken wandern mit.
      g.fillStyle = "rgba(20,24,34,0.55)";
      const abst = 0.5 * M;
      const ph = ((state.dreh * 0.08) % 1) * abst;
      const von = Math.max(ya, 0), bis = Math.min(kopf, view.ph);
      for (let yy = von - ((von - ya + ph) % abst); yy < bis; yy += abst) {
        if (yy < ya) continue;
        g.fillRect(cx - st / 2, yy, st, Math.max(1, M * 0.03));
      }
      // Das Seil zum Rollenkopf
      if (Ysc(-TURM_HOCH) > -10) {
        g.strokeStyle = "rgba(150,160,180,0.7)";
        g.lineWidth = Math.max(1, M * 0.015);
        g.beginPath();
        g.moveTo(cx + M * 0.12, Ysc(-TURM_HOCH - 0.1));
        g.lineTo(cx + M * 0.12, Ysc(-0.4));
        g.stroke();
      }
    }
    zeichneKrone(cx, ySp);
  }

  // Die Bohrkrone: ein Stahlkörper mit Zähnen, die sich drehen; sie glüht
  // warm, je länger der Zug, und leuchtet das Eis um sich herum an.
  function zeichneKrone(cx, y) {
    const M = view.M;
    const B = bilder;
    const halb = (K.BREIT / 2) * M * 0.94;
    const hoch = 0.34 * M;
    if (y < -hoch || y > view.ph + hoch) return;
    g.globalCompositeOperation = "lighter";
    g.drawImage(B.krone, Math.round(cx - B.krone.width / 2), Math.round(y - hoch * 0.4 - B.krone.height / 2));
    if (state.glut > 0.05 && !state.endet) {
      g.globalAlpha = Math.min(1, state.glut * 1.2);
      g.drawImage(B.kette, Math.round(cx - B.kette.width / 2), Math.round(y - B.kette.height / 2));
      g.globalAlpha = 1;
    }
    if (state.blitz > 0.02) {
      g.globalAlpha = state.blitz * 0.8;
      g.drawImage(B.krone, Math.round(cx - B.krone.width / 2), Math.round(y - B.krone.height / 2));
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = "source-over";
    const gebrochen = state.endet && state.grund === "fels";
    // Der Körper
    g.fillStyle = gebrochen ? "#3a3f4c" : "#7f8aa0";
    g.fillRect(cx - halb, y - hoch, halb * 2, hoch * 0.62);
    g.fillStyle = "rgba(240,246,255,0.55)";
    g.fillRect(cx + halb * 0.35, y - hoch, Math.max(1, halb * 0.25), hoch * 0.62);
    g.fillStyle = "#3e4658";
    g.fillRect(cx - halb, y - hoch * 0.42, halb * 2, Math.max(1, hoch * 0.08));
    // Die Zähne – sie wandern, wenn er dreht.
    const zahn = (halb * 2) / 4;
    const ph = ((state.dreh % 1) + 1) % 1;
    g.save();
    g.beginPath();
    g.rect(cx - halb, y - hoch * 0.4, halb * 2, hoch * 0.42);
    g.clip();
    for (let k = -1; k <= 4; k += 1) {
      const x0 = cx - halb + (k + ph) * zahn;
      g.fillStyle = gebrochen && k % 2 ? "rgba(0,0,0,0)" : k % 2 ? "#d9b45a" : "#b8923e";
      g.beginPath();
      g.moveTo(x0, y - hoch * 0.38);
      g.lineTo(x0 + zahn, y - hoch * 0.38);
      g.lineTo(x0 + zahn * 0.5, y + (gebrochen ? -hoch * 0.15 : 0));
      g.closePath();
      g.fill();
    }
    g.restore();
    // Eingefroren: Reif auf der Krone.
    if (state.vereist > 0) {
      g.fillStyle = `rgba(232,244,255,${0.85 * state.vereist})`;
      g.fillRect(cx - halb * 1.15, y - hoch * (0.2 + 1.1 * state.vereist), halb * 2.3, hoch * (0.25 + 1.1 * state.vereist));
    }
  }

  function zeichneTeile() {
    const M = view.M;
    if (state.spaene.length) {
      g.fillStyle = "rgba(230,245,255,0.9)";
      for (const p of state.spaene) {
        const r = Math.max(1, p.r * M);
        g.globalAlpha = clamp(p.leben / p.max * 1.5, 0, 1);
        g.fillRect(Xsc(p.x) - r / 2, Ysc(p.y) - r / 2, r, r);
      }
      g.globalAlpha = 1;
    }
    if (state.tropfen.length) {
      g.fillStyle = "rgba(120,190,255,0.9)";
      for (const p of state.tropfen) {
        const r = Math.max(1, p.r * M);
        g.globalAlpha = clamp(p.leben / p.max * 1.5, 0, 1);
        g.beginPath();
        g.arc(Xsc(p.x), Ysc(p.y), r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    for (const p of state.splitter) {
      const a = clamp(p.leben / p.max * 1.4, 0, 1);
      if (p.funke) {
        g.fillStyle = `rgba(255,${Math.round(170 + 70 * a)},90,${a})`;
        const r = Math.max(1, M * 0.02);
        g.fillRect(Xsc(p.x) - r, Ysc(p.y) - r, r * 2, r * 2);
        continue;
      }
      g.save();
      g.translate(Xsc(p.x), Ysc(p.y));
      g.rotate(p.w);
      g.fillStyle = `rgba(120,128,146,${a})`;
      g.fillRect((-p.l * M) / 2, -M * 0.015, p.l * M, M * 0.03);
      g.restore();
    }
  }

  // Die Ränder: links und rechts im Dunkeln, ganz unten tiefes Blau.
  function zeichneRaender() {
    const B = bilder;
    const ys = Math.max(0, Math.round(Ysc(0)));
    if (B.rand && ys < view.ph) {
      const h = view.ph - ys;
      g.drawImage(B.rand.links, 0, 0, B.rand.w, 4, 0, ys, B.rand.w, h);
      g.drawImage(B.rand.rechts, 0, 0, B.rand.w, 4, view.pw - B.rand.w, ys, B.rand.w, h);
    }
    const yb = Math.max(ys, view.ph - B.boden.height);
    if (yb < view.ph) g.drawImage(B.boden, 0, yb - (view.ph - B.boden.height), 4, B.boden.height, 0, view.ph - B.boden.height, view.pw, B.boden.height);
  }

  // Am linken Rand die Tiefe in Metern.
  function zeichneSkala() {
    const M = view.M;
    const xl = Xsc(-SPALTE + 0.2);
    const yA = state.kamY - view.anker / M, yB = state.kamY + (view.ph - view.anker) / M;
    g.fillStyle = "rgba(235,244,255,0.45)";
    g.font = `600 ${Math.max(9, Math.round(M * 0.24))}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textBaseline = "middle";
    g.textAlign = "left";
    for (let m = Math.max(1, Math.ceil(yA)); m <= yB; m += 1) {
      const y = Math.round(Ysc(m));
      const lang = m % 5 === 0;
      g.fillRect(xl, y, (lang ? 0.32 : 0.14) * M, Math.max(1, Math.round(M * 0.018)));
      if (lang) g.fillText(`${m} m`, xl + 0.42 * M, y);
    }
  }

  // Rechts oben: wie nah der Frost ist – die Säule füllt sich von oben mit Reif.
  function zeichneFrost() {
    const S = state.S;
    const M = view.M;
    if (state.phase === "bereit") return;
    const w = Math.max(5, Math.round(M * 0.16));
    const h = Math.round(Math.min(view.ph * 0.26, 3.4 * M));
    const x = Math.round(Xsc(SPALTE - 0.45) - w / 2);
    const y = Math.round(view.oben + 0.75 * M);
    const voll = clamp(1 - (S.y - S.frost) / K.ABSTAND, 0, 1);
    g.fillStyle = "rgba(4,10,24,0.55)";
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    const nah = voll > 0.7 && !state.endet;
    const puls = nah ? 0.5 + 0.5 * Math.sin(state.zeit * 12) : 0;
    g.fillStyle = nah ? `rgba(255,${Math.round(235 - 90 * puls)},${Math.round(240 - 120 * puls)},0.95)` : "rgba(225,240,255,0.92)";
    g.fillRect(x, y, w, Math.round(h * voll));
    // Ein Eiskristall darüber
    const kx = x + w / 2, ky = y - 0.38 * M, r = 0.22 * M;
    g.strokeStyle = "rgba(225,240,255,0.9)";
    g.lineWidth = Math.max(1.5, M * 0.035);
    g.beginPath();
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI + Math.PI / 2;
      g.moveTo(kx - Math.cos(a) * r, ky - Math.sin(a) * r);
      g.lineTo(kx + Math.cos(a) * r, ky + Math.sin(a) * r);
    }
    g.stroke();
  }

  function zeichneZahlen() {
    if (!state.zahlen.length) return;
    const M = view.M;
    g.save();
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.font = `800 ${Math.round(M * 0.42)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    for (const p of state.zahlen) {
      const a = clamp((p.leben / 1.1) * 1.6, 0, 1);
      const x = Xsc(0.45), y = Ysc(p.y) - (1.1 - p.leben) * M * 0.9;
      g.lineWidth = Math.max(2, M * 0.06);
      g.strokeStyle = `rgba(30,14,4,${a * 0.8})`;
      g.strokeText(p.text, x, y);
      g.fillStyle = `rgba(255,206,120,${a})`;
      g.fillText(p.text, x, y);
    }
    g.restore();
  }

  // Die Gegner: blasse Spitzen neben dem Bohrloch, wo sie damals bohrten –
  // nur, wer denselben Gletscher hatte (dieselbe Saat, so im Turnier).
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const M = view.M;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (!Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      const y = Ysc((o.b || 0) / 100);
      if (y < -M || y > view.ph + M) return;
      const x = Xsc(0.62);
      g.globalAlpha = 0.55 * o.blass;
      g.fillStyle = o.farbe;
      g.beginPath();
      g.moveTo(x - 0.12 * M, y - 0.3 * M);
      g.lineTo(x + 0.12 * M, y - 0.3 * M);
      g.lineTo(x, y);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      zeigen.push({ ...o, sx: x / view.dpr, sy: (y - 0.4 * M) / view.dpr });
    });
    if (!zeigen.length) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Vor dem Start: Pfeile unter der Krone zeigen nach unten.
  function zeichneHinweis() {
    if (state.phase !== "bereit" || !state.neuling) return;
    const M = view.M;
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 5);
    g.save();
    g.strokeStyle = `rgba(255,226,150,${0.45 + 0.45 * puls})`;
    g.lineWidth = Math.max(2, M * 0.05);
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let k = 0; k < 3; k += 1) {
      const y = Ysc(0.35 + k * 0.32 + puls * 0.08);
      g.globalAlpha = 1 - k * 0.25;
      g.beginPath();
      g.moveTo(Xsc(-0.22), y - 0.12 * M);
      g.lineTo(Xsc(0), y);
      g.lineTo(Xsc(0.22), y - 0.12 * M);
      g.stroke();
    }
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    alleBilder();
    const M = view.M;
    const t = weltZeit();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const ruck = state.stoss > 0 && !ruhig() ? state.stoss * M * 0.08 : 0;
    if (ruck) g.setTransform(1, 0, 0, 1, (Math.random() - 0.5) * ruck, (Math.random() - 0.5) * ruck);
    const yOben = state.kamY - view.anker / M - 0.2;
    const yUnten = state.kamY + (view.ph - view.anker) / M + 0.2;
    if (Ysc(0) > -M) zeichneHimmel();
    zeichneSchichten(t, yOben, yUnten);
    // Die Wasserader taut: ein warmer Schein um die Krone.
    if (state.taue > 0.02) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = state.taue * 0.6;
      const b = bilder.lampe;
      g.drawImage(b, Math.round(view.cx - b.width / 2), Math.round(Ysc(state.S.y) - b.height / 2));
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    if (Ysc(0) > 0) zeichneTurm();
    zeichneSchacht();
    zeichneTeile();
    zeichneRaender();
    zeichneSkala();
    zeichneGeister();
    zeichneZahlen();
    zeichneFrost();
    zeichneHinweis();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Dieselbe Saat baut denselben Gletscher, und
  // der Bohrer läuft Schritt für Schritt neu – gehalten, wie damals.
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
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      if (S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        const c = Math.round(o?.c) || 0;
        // Damals war hier Schluss – auch wenn der Bohrer hier noch läuft
        // (eine sehr lange Aufzeichnung ist dünner).
        if (c && kern.GRUND[c]) { kern.ende(S, kern.GRUND[c]); sturz(kern.GRUND[c], true); break; }
        kern.eingabe(S, Math.round(o?.a) || 0);
      }
      kern.schritt(S);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Halten – oder im Live-Modus zum
  // gemeinsamen Start. Die erste Probe ist die Hand zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    handLesen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  // Der Satz vor dem ersten Halten: die ganze Regel.
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Finger halten" : "Maustaste (oder Leertaste) halten";
    const text = `${wie} bohrt in die nächste Schicht, loslassen zieht den Bohrer zurück. Kommt ein Felsbrocken an die Spitze, bricht er – und von oben friert das Bohrloch nach.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ziel = { a: 0, b: 0, c: 0 };
    state.dreh = 0;
    state.glut = 0;
    state.blitz = 0;
    state.taue = 0;
    state.vereist = 0;
    state.stoss = 0;
    state.spaene = [];
    state.splitter = [];
    state.tropfen = [];
    state.zahlen = [];
    zeiger.da = false;
    zeiger.id = null;
    tasten.unten = false;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    promptEl = shell.el("p", "cm-prompt ebo-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    promptSetzen();
    view.cssW = 0;
    view.cssH = 0;
    streifen.clear();
    messen();
    kameraTakt(0, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 8);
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
    fels: "Am Felsbrocken zerbrochen",
    frost: "Eingefroren",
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
    state.phase = "ende";
    zeiger.da = false;
    tasten.unten = false;
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Schichten und der Kettenbonus.
    const tiefe = Math.round(kern.schicht(S, S.i).top * 10) / 10;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.fertig} ${S.fertig === 1 ? "Schicht" : "Schichten"}`, punkte: S.fertig },
        { was: "Kettenbonus", punkte: S.bonus },
      ],
      detail: [GRUND_TEXT[state.grund] || "", `${tiefe.toLocaleString("de-CH")} m tief`, `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Eisbohrer",
    area: "geschwindigkeit",
    accent: "#58D2C8",
    accentDark: "#1d7f78",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "iceDrill", fassung: "e1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "iceDrill", host, art: "tempo", fassung: "e1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: irgendwo auf der Fläche halten.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.da = false; tasten.unten = false; });

  const TASTEN = new Set([" ", "Enter", "ArrowDown"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    tasten.unten = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    if (TASTEN.has(event.key)) tasten.unten = false;
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Gletscher als Text: die ersten n Schichten – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const S = state.S;
    const zeilen = [];
    for (let i = 0; i < n; i += 1) zeilen.push(kern.schichtText(kern.schicht(S, i)));
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappEisbohrer = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText,
    // Wo ein Punkt des Gletschers gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: Xsc(x) / view.dpr, y: Ysc(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { reakt, streu, rand, gier, blind, nichts }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
