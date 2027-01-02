/*
 * burgbelagerung.js – Burgbelagerung.
 * ---------------------------------------------------------------------------
 * Eine Buchseite, die lebt: eine mittelalterliche Bilderhandschrift mit
 * Rautenhimmel, Initialen, Ranken und Blattgold, das im Kerzenlicht
 * schimmert. Das Heer – Hasen mit Spiessen, Ritter auf Schnecken und was die
 * Mönche sonst noch an den Rand malten – kommt von rechts gegen die Burg.
 *
 * Gesteuert wird mit einem Finger, einer Taste: drücken (das Gegengewicht
 * fällt, der Arm schwingt), loslassen (die Schlinge geht auf). Früh
 * losgelassen (K.N0 … K.N1) fliegt der Stein in hohem Bogen und landet umso
 * weiter, je später; danach (bis K.N2) flach und hart: Er rollt und mäht.
 * Ein Wurf dauert 0,2 bis 0,9 s, das Nachladen K.LADEN Schritte; wer schon
 * drückt, schwingt, sobald der Stein liegt. Weil alle weiterlaufen, muss man
 * vorhalten.
 *
 * Wer die Mauer erreicht, bricht sie; erreicht danach noch jemand das Tor,
 * ist die Runde vorbei. Auf jeder neuen Seite steht die Mauer wieder. Punkte:
 * Der erste Angreifer eines Steins zählt 1, der zweite 2, der dritte 3 …;
 * ein gekippter Turm gibt K.TURM dazu, und wen er begräbt, zählt mit; der
 * Drache gibt K.DRACHE dazu. Zweimal fast gleich losgelassen (K.GLEICH), und
 * die Hasen kennen den Wurf schon: Sie hüpfen davor weg, bis sie ihn
 * vergessen haben (K.MERKT) – blind im Takt werfen bringt nichts.
 *
 * Was auf welcher Seite neu ist, steht fest (NEU): Hasen – Schnecke (nur von
 * oben: Flach prallt der Stein ab) und Leiter – Turm (oben treffen, dann
 * kippt er nach hinten) und Schildkröte (nur flach unten durch) – Schleuder
 * (schiesst zurück; ihr Stein lässt sich abschiessen) und Storch mit Bombe –
 * Rammbock – der Drache aus der Initiale. Nach je etwa K.SONDER Treffern
 * liegt etwas Besonderes in der Schlinge: eine Kuh, ein Fass Bienen, Pech.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in Ellen, nur mit
 * Grundrechenarten und Wurzeln. Dieselbe Saat (zufall.js – im Turnier für alle
 * dieselbe) und dieselben Griffe geben auf jedem Gerät denselben Lauf.
 * Aufgezeichnet wird alle drei Schritte (33 ms, geist.js): a, wo der Stein auf
 * seinem Kreis steht (Grad), b, der Schritt des Schwungs, c, in welchem der
 * drei Schritte gedrückt (1 … 3) und losgelassen (· 4) wurde, 16 nach dem
 * Ende. Beim Zuschauen rechnet das Spiel aus Saat und Griffen neu.
 *
 * Das Bild: Jede Seite wird einmal gemalt (seiteMalen, in kleinen Stücken,
 * während die vorige noch gespielt wird), alle Figuren liegen in Teilen auf
 * einem Bogen (BILD, atlasBauen) und werden wie Gelenkpuppen zusammengesetzt.
 * Zusammengefügt wird mit WebGL (malerGL): Dort schimmert das Gold, und nach
 * jeder Seite rollt sich das Pergament ab. Ohne WebGL oder wenn es verloren
 * geht, malt maler2D mit denselben Aufrufen dasselbe Bild.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "burgbelagerung") return;

  const host = document.querySelector("#bur-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur, wer wann kommt. Staub und Splitter nehmen Math.random,
  // die gemalten Seiten eigene feste Saaten.
  const zufall = window.LernappZufall?.fuer?.("castleSiege") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Schwung, Flug, Heer und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); aufgezeichnet wird alle EIN Schritte.
      TAKT_MS: 11, EIN: 3,
      // Die Schleuder: wo der Arm dreht, wie weit draussen der Stein kreist (Ellen).
      PX: 1.15, PY: 3.9, RHO: 2.35,
      // Der Schwung in Schritten: Vor N0 öffnet die Schlinge nicht richtig;
      // N0 … N1 der hohe Bogen (Landung von L0 bis L1, Winkel W0 bis W1);
      // N1 … N2 flach und hart (Winkel bis W2, Tempo bis V2); N3 der Anschlag;
      // danach schwingt der Arm zurück, nach N4 Schritten fällt der Stein herunter.
      N0: 20, N1: 52, N2: 82, N3: 92, N4: 40,
      L0: 4.9, L1: 14.4, W0: 74, W1: 40, W2: -52, V2: 17,
      // Nachladen (Schritte); wer in den letzten LADEN_F drückt, darf schon.
      LADEN: 46, LADEN_F: 10,
      // Der Stein: Fallen (Ellen/s²), Halbmesser, was beim Aufprall bleibt.
      G: 14, R: 0.36, RK: 0.8, ROLL: 7, HOCH_AB: 0.36, TEMPO0: 1.45, DICHT: 0.6, SANFT: 0.56,
      // Die Burg: die Mauer davor, das Tor, die Glocke.
      MAUER: 4.05, TOR: 2.75, GX: -0.62, GY: 6.35, GR: 0.62,
      // Wo das Heer auftritt, wie weit das Feld reicht.
      START: 16.8, RAND: 18.5,
      // Punkte dazu: Turm, Drache.
      TURM: 5, DRACHE: 10,
      // Nach so vielen Treffern liegt etwas Besonderes in der Schlinge.
      SONDER0: 14, SONDER: 22,
      // Verwirrt (Schritte), wenn die eigene Glocke schlägt.
      GLOCKE: 182,
      // Die Schwierigkeit: Tempo und Abstände je Seite.
      TEMPO: 0.05, TEMPO1: 0.07, ENGER: 0.06,
      // Was ein Treffer den Stein kostet, wie weit der Aufschlag daneben noch trifft.
      BREMS: 0.8, BREMS0: 0.6, WUCHT: 3.4, STEIL: 1.15, NEBEN: 0.16,
      // Zweimal gleich geworfen: Was höchstens GLEICH Schritte neben einem Wurf
      // losgelassen wird, der vor weniger als MERKT Schritten einschlug, kennen
      // die Hasen schon – sie hüpfen darüber hinweg.
      GLEICH: 4, MERKT: 250, HOPP: 34,
      // Auf jeder wievielten Seite steht die Mauer wieder.
      MAUER_NEU: 1,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const wurzel = Math.sqrt;
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const PI = Math.PI;
    const betrag = (v) => (v < 0 ? -v : v);

    // Sinus nur mit Grundrechenarten: auf jedem Gerät dieselbe Zahl.
    function sinus(x) {
      while (x > PI) x -= 2 * PI;
      while (x < -PI) x += 2 * PI;
      if (x > PI / 2) x = PI - x;
      if (x < -PI / 2) x = -PI - x;
      const y = x * x;
      return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156))))));
    }
    const cosinus = (x) => sinus(x + PI / 2);

    // Ein eigener Würfel je Seite: Wie viele Zahlen die eine braucht, ändert
    // nichts an der nächsten.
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

    // -------------------------------------------------------------------------
    // Der Schwung: je Schritt ein Winkel des Arms und der Wurf, der daraus wird
    // -------------------------------------------------------------------------
    // be: wo der Stein auf seinem Kreis steht (Grad, 215 hinten unten, 90
    // zuoberst); w: wohin er fliegt, wenn die Schlinge jetzt aufgeht (be − 90).
    const WURF = [];
    (() => {
      let v1 = 0;
      for (let n = 0; n <= K.N3; n += 1) {
        let w, v;
        if (n < K.N0) { const u = n / K.N0; w = 125 - (125 - K.W0) * u * u * (1.6 - 0.6 * u); } else if (n <= K.N1) {
          const u = (n - K.N0) / (K.N1 - K.N0);
          w = K.W0 + (K.W1 - K.W0) * u;
        } else {
          const u = (n - K.N1) / (K.N2 - K.N1);
          w = K.W1 + (K.W2 - K.W1) * u;
        }
        const be = (w + 90) * PI / 180, wr = w * PI / 180;
        const c = cosinus(wr), s = sinus(wr);
        const x = K.PX + K.RHO * cosinus(be), y = K.PY + K.RHO * sinus(be);
        if (n < K.N0) v = 3.2 + 2.2 * n / K.N0;
        else if (n <= K.N1) {
          // So schnell, dass er genau dort landet, wo der Zeitpunkt es sagt.
          const u = (n - K.N0) / (K.N1 - K.N0), dx = K.L0 + (K.L1 - K.L0) * u - x;
          v = wurzel(K.G * dx * dx / (2 * c * c * (dx * s / c + y - K.R)));
          v1 = v;
        } else { const u = klemm((n - K.N1) / 14, 0, 1); v = v1 + (K.V2 - v1) * u * (2 - u); }
        // So viele Schritte fliegt er, bis er aufschlägt.
        const vx = c * v, vy = s * v, flug = Math.max(1, Math.round((vy + wurzel(Math.max(0, vy * vy + 2 * K.G * (y - K.R)))) / K.G / DT));
        WURF.push({ n, w, be, x, y, vx, vy, v, flug });
      }
    })();
    // Der Arm nach dem Anschlag: Er schwingt zurück (und wirft dann verkehrt herum).
    function zurueck(n) {
      const u = klemm(n / K.N4, 0, 1);
      const w = lerp(WURF[K.N3].w, 26, u * (2 - u));
      const be = (w + 90) * PI / 180, v = 8.4 * (0.55 + 0.45 * sinus(PI * klemm(u * 1.15, 0, 1)));
      return { n, w, be, x: K.PX + K.RHO * cosinus(be), y: K.PY + K.RHO * sinus(be), vx: -v * sinus(be), vy: v * cosinus(be), v };
    }

    // -------------------------------------------------------------------------
    // Das Heer
    // -------------------------------------------------------------------------
    // b: halbe Breite, h: Höhe, v: Tempo (Ellen/s), n: wie viele es sind,
    // hp: Treffer, fern: bleibt draussen stehen, luft: fliegt in dieser Höhe.
    const ART = {
      hase: { b: 0.36, h: 1.45, v: 1.12, n: 1, hp: 1 },
      schnecke: { b: 1.05, h: 2.1, v: 0.74, n: 1, hp: 1 },
      leiter: { b: 1.05, h: 1.6, v: 2.35, n: 2, hp: 1 },
      turm: { b: 1.0, h: 5.3, v: 0.72, n: 1, hp: 1 },
      kroete: { b: 1.45, h: 1.6, v: 0.9, n: 4, hp: 1 },
      schleuder: { b: 1.0, h: 2.2, v: 1.5, n: 1, hp: 1, fern: 12.7 },
      storch: { b: 0.95, h: 1.7, v: 1.35, n: 1, hp: 1, luft: 5.6 },
      ramme: { b: 1.75, h: 2.3, v: 0.92, n: 1, hp: 3 },
      drache: { b: 2.0, h: 2.6, v: 0.95, n: 1, hp: 4, luft: 3.4 },
    };
    // Was auf welcher Seite neu ist – fest, damit man es lernen kann.
    const NEU = [["hase"], ["schnecke", "leiter"], ["turm", "kroete"], ["schleuder", "storch"], ["ramme"], ["drache"]];

    // Eine Seite des Buchs: die Gruppen der Reihe nach, je mit dem Abstand
    // (s) zur vorigen. Ist das Feld leer, kommt die nächste sofort.
    function seiteBauen(W, k) {
      const rnd = wuerfel(W.saaten(k));
      const S = { k, neu: NEU[k] || [], gruppen: [], tempo: K.TEMPO0 * (1 + K.TEMPO * Math.min(k, 6) + K.TEMPO1 * Math.max(0, k - 6)) };
      const enger = K.DICHT / (1 + K.ENGER * k);
      const leg = (t, art, o = {}) => { S.gruppen.push({ t: t * enger, art, n: o.n || 1, ab: o.ab || 1.0, v: (o.v || 1) * (0.96 + rnd() * 0.08), x: o.x || 0, mit: o.mit || 0, hoch: o.hoch || 0 }); };
      const hasen = (t, n, o = {}) => leg(t, "hase", { n, ab: o.ab || 0.92 + rnd() * 0.22, ...o });
      if (k === 0) {
        // Der Einstieg: einer allein, dann zwei, dann Reihen – die ersten stehen schon im Bild.
        hasen(0, 1, { x: -5.4, v: K.SANFT });
        hasen(2.4, 2, { x: -3.6, v: K.SANFT + 0.04 });
        hasen(3.0, 3, { x: -2.2, v: K.SANFT + 0.1 });
        hasen(3.0, 4, { x: -1, v: K.SANFT + 0.16 });
      } else if (k === 1) {
        leg(0, "schnecke", { x: -4.0, v: 0.9 });
        hasen(3.4, 3, { v: 0.84 });
        leg(2.8, "schnecke");
        hasen(2.0, 4, { v: 0.9 });
        leg(3.0, "leiter", { v: 0.72 });
        hasen(2.4, 4);
        leg(2.2, "schnecke"); leg(1.6, "leiter", { v: 0.9 });
        hasen(1.8, 4);
      } else if (k === 2) {
        leg(0, "turm", { x: -2.6, mit: 3 });
        hasen(3.8, 4);
        leg(2.4, "leiter");
        hasen(2.0, 4);
        leg(3.0, "kroete", { v: 0.85 });
        hasen(3.0, 4);
        leg(2.2, "schnecke"); leg(1.8, "turm", { mit: 4 });
        leg(2.6, "kroete"); hasen(2.4, 4);
      } else if (k === 3) {
        leg(0, "schleuder", { x: -1.4 });
        hasen(2.8, 4);
        leg(2.2, "schnecke"); leg(2.0, "leiter");
        hasen(2.0, 5);
        leg(2.8, "storch", { v: 0.85 });
        hasen(2.6, 4);
        leg(2.0, "turm", { mit: 4 }); leg(2.4, "schleuder");
        leg(1.8, "storch", { hoch: 0.6 }); hasen(1.6, 5);
      } else if (k === 4) {
        leg(0, "ramme", { x: -2 });
        hasen(3.0, 5);
        leg(2.0, "kroete"); leg(2.2, "storch"); leg(1.6, "leiter");
        hasen(2.0, 5);
        leg(2.2, "schleuder"); leg(1.4, "schnecke"); leg(2.0, "ramme");
        hasen(2.0, 5); leg(1.8, "leiter"); leg(1.6, "storch", { hoch: 0.9 }); hasen(1.6, 5);
      } else {
        // Der Drache kommt auf jeder vierten Seite wieder; sonst alles
        // durcheinander, mit immer grösserem Vorrat.
        // Zuerst kriecht er aus der Initiale und fliegt aussen herum (reines Bild).
        if (k % 4 === 1) { leg(0, "drache", { x: 3.4 }); hasen(2.8, 5); }
        const alle = ["schnecke", "turm", "leiter", "kroete", "schleuder", "storch", "ramme"];
        const wert = { hase: 1, schnecke: 1, turm: 1.8, leiter: 1, kroete: 1.2, schleuder: 1.4, storch: 1.2, ramme: 1.6 };
        let vorrat = 11 + (k - 5) * 1.2, letzte = "";
        while (vorrat > 0) {
          let art = rnd() < 0.36 ? "hase" : alle[Math.floor(rnd() * alle.length)];
          if (art === letzte && art !== "hase") art = "hase";
          letzte = art;
          const t = S.gruppen.length ? 1.9 + rnd() * 0.9 : 0;
          if (art === "hase") hasen(t, 4 + Math.floor(rnd() * 3), { ab: 0.86 + rnd() * 0.2 });
          else leg(t, art, { mit: art === "turm" ? 3 : 0, hoch: rnd() * 1.2 });
          vorrat -= wert[art];
        }
      }
      return S;
    }

    function neueWelt(zahl) {
      let saat = 0;
      if (typeof zahl === "function") saat = Math.floor(zahl() * 4294967296) >>> 0; else saat = Number(zahl) >>> 0;
      return { saat, saaten: (k) => (Math.imul(saat ^ (k * 2654435761), 1597334677) + k * 40503) >>> 0, seiten: [] };
    }
    function seite(W, k) { while (W.seiten.length <= k) W.seiten.push(seiteBauen(W, W.seiten.length)); return W.seiten[k]; }

    // -------------------------------------------------------------------------
    // Ein Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, tick: 0, ms: 0,
        k: 0, A: seite(W, 0), gruppe: 0, seit: 0,          // die Seite, die nächste Gruppe, Schritte seit der letzten
        haelt: false, arm: "bereit", n: 0,                  // bereit | schwung | rueck | laden – und seit wie vielen Schritten
        kugel: "stein", bisSonder: K.SONDER0, sonderNr: 0,  // was in der Schlinge liegt
        feinde: [], steine: [], zonen: [], fremde: [], weiten: [],
        nr: 0, wnr: 0, mauer: 1, mauerSeit: -999, verwirrt: 0, glockeSeite: -1,
        punkte: 0, treffer: 0, mehr: 0, tuerme: 0, drachen: 0, wuerfe: 0, grund: "",
        aus: false, ereignis: [],
      };
    }

    function stelle(S, g) {
      const A = ART[g.art];
      for (let i = 0; i < g.n; i += 1) {
        const f = {
          id: S.nr, art: g.art, x: K.START + g.x + i * g.ab, y: 0, b: A.b, h: A.h, hp: A.hp, n: A.n,
          v: A.v * g.v * S.A.tempo, ph: S.nr * 1.7, steht: 0, kipp: 0, kv: 0, faellt: 0, alt: 0, fern: A.fern || 0, luft: 0, lade: 0, weg: false, wurf: null, tat: 0, stockt: 0, hopp: -99, weich: 0,
        };
        if (A.luft) { f.luft = A.luft + g.hoch; f.y = f.luft; }
        S.nr += 1;
        S.feinde.push(f);
        S.ereignis.push({ art: "kommt", f, erster: i === 0 });
      }
      // Hinter dem Turm rücken Hasen nach – dorthin fällt er.
      if (g.mit) for (let i = 0; i < g.mit; i += 1) {
        S.feinde.push({ id: S.nr, art: "hase", x: K.START + g.x + 1.7 + i * 0.95, y: 0, b: ART.hase.b, h: ART.hase.h, hp: 1, n: 1, v: A.v * g.v * S.A.tempo, ph: S.nr * 1.7, steht: 0, kipp: 0, kv: 0, faellt: 0, alt: 0, fern: 0, luft: 0, lade: 0, weg: false, wurf: null, tat: 0, stockt: 0, hopp: -99, weich: 0 });
        S.nr += 1;
      }
    }

    // Ein Angreifer ist erledigt: Der n-te mit demselben Wurf gibt n Punkte.
    function erledigt(S, f, w, wie, vx = 0, vy = 0) {
      if (f.weg) return;
      f.weg = true;
      let plus = 0;
      for (let i = 0; i < f.n; i += 1) { w.n += 1; plus += w.n; S.mehr += w.n - 1; }
      S.treffer += f.n;
      if (f.art === "turm") { plus += K.TURM; S.tuerme += 1; }
      if (f.art === "drache") { plus += K.DRACHE; S.drachen += 1; }
      S.punkte += plus;
      S.bisSonder -= f.n;
      S.ereignis.push({ art: "treffer", f, wie, plus, n: w.n, x: f.x, y: f.y + f.h * 0.5, vx, vy });
      // Der Storch lässt seine Bombe fallen – dorthin, wo er getroffen wurde.
      if (f.art === "storch") S.fremde.push({ art: "bombe", x: f.x, y: f.y, vx: -0.6, vy: 0, w, r: 0.35, alt: 0 });
      // Der Drache stürzt auf die, die unter ihm laufen.
      if (f.art === "drache") S.fremde.push({ art: "sturz", x: f.x, y: f.y, vx: 1.2, vy: 1, w, r: 1.0, alt: 0 });
    }

    function schluss(S, grund) {
      if (S.aus) return;
      S.aus = true; S.grund = grund;
      S.ereignis.push({ art: "aus", grund });
    }

    // Etwas erreicht die Burg: Zuerst fällt die Mauer, dann ist es vorbei.
    function bresche(S, grund, x) {
      if (S.aus) return;
      if (S.mauer) {
        S.mauer = 0; S.mauerSeit = S.tick;
        S.ereignis.push({ art: "mauer", grund, x });
        // Die Trümmer begraben, wer davor steht – ohne Punkte –, die andern stocken.
        for (const f of S.feinde) {
          if (f.weg || f.luft || f.fern) continue;
          if (f.x - f.b < K.MAUER + 1.5 && f.art !== "turm") { f.weg = true; S.ereignis.push({ art: "begraben", f }); } else f.steht = Math.max(f.steht, 45);
        }
        return;
      }
      schluss(S, grund);
    }

    // --- Der Arm -------------------------------------------------------------
    // Kennen die Hasen diesen Wurf schon? Dann muss bei seiner Ankunft ein fast
    // gleicher eben erst eingeschlagen haben.
    function bekannt(S, n, los = S.tick) {
      if (n < K.N0 || n > K.N3) return false;
      const an = los + WURF[n].flug;
      for (const q of S.weiten) if (betrag(q.n - n) <= K.GLEICH && q.ab < an && an < q.ab + K.MERKT) return true;
      return false;
    }
    function werfen(S, P, wie) {
      const art = S.kugel;
      const st = { nr: S.wnr, art, x: P.x, y: P.y, vx: P.vx, vy: P.vy, r: art === "kuh" ? K.RK : K.R, w: { n: 0 }, wie, alt: 0, boden: 0, dreh: 0, tabu: -1, tabuBis: 0, n: P.n, bekannt: wie !== "verkehrt" && wie !== "matt" && art === "stein" && bekannt(S, P.n) };
      if (wie === "hoch" || wie === "flach") { S.weiten.push({ n: P.n, ab: S.tick + P.flug }); if (S.weiten.length > 6) S.weiten.shift(); }
      S.wnr += 1; S.wuerfe += 1;
      S.steine.push(st);
      S.arm = "laden"; S.n = 0; S.armVon = P.be;
      S.kugel = "stein";
      if (S.bisSonder <= 0) { S.kugel = ["kuh", "bienen", "pech"][S.sonderNr % 3]; S.sonderNr += 1; S.bisSonder += K.SONDER; if (S.bisSonder < 6) S.bisSonder = 6; }
      S.ereignis.push({ art: "wurf", st, wie });
    }
    function armTakt(S) {
      if (S.arm === "bereit" || (S.arm === "laden" && S.n >= K.LADEN - K.LADEN_F)) {
        if (S.haelt) { S.arm = "schwung"; S.n = 0; S.ereignis.push({ art: "schwung" }); return; }
      }
      S.n += 1;
      if (S.arm === "schwung") {
        if (!S.haelt) { const P = WURF[Math.min(S.n, K.N3)]; werfen(S, P, S.n < K.N0 ? "matt" : S.n <= K.N1 ? "hoch" : "flach"); return; }
        if (S.n >= K.N3) { S.arm = "rueck"; S.n = 0; S.ereignis.push({ art: "anschlag" }); }
      } else if (S.arm === "rueck") {
        if (!S.haelt || S.n >= K.N4) { const P = zurueck(S.n); if (S.n >= K.N4) { P.vx = 1.2; P.vy = 0.5; } werfen(S, P, S.n >= K.N4 ? "matt" : "verkehrt"); }
      } else if (S.arm === "laden" && S.n >= K.LADEN) { S.arm = "bereit"; S.n = 0; S.ereignis.push({ art: "geladen" }); }
    }

    // --- Steine --------------------------------------------------------------
    // Trifft der Stein diesen Angreifer? Was dann geschieht, hängt von der Art ab.
    // Ein Abpraller hält auf – aber nur die ersten zwei Male.
    const stocken = (f, n) => { f.stockt += 1; if (f.stockt <= 2) f.steht = Math.max(f.steht, n); };
    function trifft(S, st, f) {
      if (f.faellt) return;
      const dx = st.x - f.x;
      if (st.bekannt && (f.art === "hase" || f.art === "leiter")) {
        // Den kennen sie: über den flachen hinweg, vor dem steilen zur Seite.
        const flach = st.boden > 0 || -st.vy < betrag(st.vx);
        if (S.tick - f.hopp > K.HOPP && st.y < (flach ? 1.9 : 3.6) && betrag(dx + st.vx * 0.1) < 1.3) { f.hopp = S.tick; f.weich = flach ? 0 : dx < 0 ? 1 : -1; S.ereignis.push({ art: "hopp", f }); }
        return;
      }
      if (dx > f.b + st.r * 0.8 || dx < -f.b - st.r * 0.8) return;
      if (f.luft) {
        const dy = st.y - f.y;
        if (dy > f.h * 0.5 + st.r || dy < -f.h * 0.5 - st.r) return;
      } else if (st.y - st.r > f.h) return;
      if (st.tabu === f.id && S.tick < st.tabuBis) return;
      const wucht = wurzel(st.vx * st.vx + st.vy * st.vy);
      if (wucht < K.WUCHT) return;
      const steil = st.vy < 0 && -st.vy > betrag(st.vx) * K.STEIL;
      const stark = st.art === "kuh";
      st.tabu = f.id; st.tabuBis = S.tick + 40;
      const prall = (wie, vx, vy) => { st.vx = vx; st.vy = vy; S.ereignis.push({ art: "prallt", st, f, wie, x: st.x, y: st.y, wucht }); };
      if (st.art === "bienen" || st.art === "pech") { platzen(S, st); return; }
      const bremsen = () => { if (stark) { st.vx *= 0.97; return; } st.vx = st.vx * K.BREMS - (st.vx > 0 ? K.BREMS0 : -K.BREMS0); if (st.boden === 0 && st.vy < 0) st.vy *= 0.8; };
      if (f.art === "schnecke") {
        // Nur von oben: Flach prallt der Stein vom Haus ab.
        if (stark || steil) { erledigt(S, f, st.w, "panzer", st.vx, st.vy); bremsen(); } else { stocken(f, 28); prall("schale", -betrag(st.vx) * 0.3 - 0.6, 4.2); }
      } else if (f.art === "kroete") {
        // Nur unten durch: Von oben und von vorne halten die Schilde.
        if (stark || (st.y < 0.86 && !steil)) { erledigt(S, f, st.w, "schilde", st.vx, st.vy); bremsen(); } else { stocken(f, 34); prall("schild", st.vx * 0.55 - 1.6, betrag(st.vy) * 0.35 + 2.4); }
      } else if (f.art === "turm") {
        const hoehe = klemm(st.y / f.h, 0.1, 1);
        f.kv += (betrag(st.vx) + 0.62 * betrag(st.vy)) * hoehe * (stark ? 0.3 : 0.125);
        f.wurf = st.w; stocken(f, 20);
        if (stark) { S.ereignis.push({ art: "prallt", st, f, wie: "turm", x: st.x, y: st.y, wucht }); st.vx *= 0.6; } else prall("turm", -betrag(st.vx) * 0.16 - 0.4, st.y > f.h * 0.9 ? 2.2 : 1.2);
      } else if (f.art === "ramme" || f.art === "drache") {
        f.hp -= stark ? 3 : f.art === "ramme" && wucht > 13 && !steil ? 2 : 1;
        if (f.hp <= 0) { erledigt(S, f, st.w, f.art, st.vx, st.vy); bremsen(); } else {
          f.x += f.art === "ramme" ? 0.8 : 1.5; f.steht = Math.max(f.steht, f.art === "ramme" ? 30 : 55); f.lade = 0;
          prall(f.art, -betrag(st.vx) * 0.22 - 0.5, 2.6);
        }
      } else { erledigt(S, f, st.w, st.boden ? "roll" : "flug", st.vx, st.vy); bremsen(); }
    }
    // Das Fass mit den Bienen, der Pechtopf: Sie platzen beim ersten Aufprall.
    function platzen(S, st) {
      st.weg = true;
      S.zonen.push({ art: st.art, x: st.x, b: st.art === "bienen" ? 2.5 : 1.7, bis: S.tick + (st.art === "bienen" ? 130 : 330), ab: S.tick, w: st.w });
      S.ereignis.push({ art: "platzt", st, was: st.art, x: st.x, y: st.y });
    }
    // Was beim ersten Aufschlag vom Tempo nach vorne bleibt: flach viel, steil wenig.
    const abprall = (vx, auf, kuh) => (kuh ? 0.75 : klemm(1.25 * betrag(vx) / Math.max(1, auf) - 0.25, K.HOCH_AB, 0.88));
    function steinTakt(S) {
      for (const st of S.steine) {
        st.alt += 1;
        const y0 = st.y;
        if (st.boden < 2) st.vy -= K.G * DT;
        st.x += st.vx * DT; st.y += st.vy * DT;
        st.dreh -= st.vx * DT / st.r;
        // Verkehrt herum geworfen: die eigene Glocke.
        if (st.wie === "verkehrt") {
          const dx = st.x - K.GX, dy = st.y - K.GY, R = K.GR + st.r;
          if (dx * dx + dy * dy < R * R) {
            st.weg = true;
            const wirkt = S.glockeSeite !== S.k;
            if (wirkt) { S.verwirrt = K.GLOCKE; S.glockeSeite = S.k; }
            S.ereignis.push({ art: "glocke", wirkt, x: st.x, y: st.y });
            continue;
          }
          if (st.x < -4 || st.y < 1.6) { st.weg = true; S.ereignis.push({ art: "vorbei", st }); }
          continue;
        }
        // Matt heruntergefallen: Er bleibt vor den eigenen Füssen liegen.
        if (st.wie === "matt") {
          if (st.x < K.TOR + 0.4 ? st.y < 2.4 : st.y < st.r) { st.weg = true; S.ereignis.push({ art: "plumps", st, x: st.x, y: st.y }); }
          continue;
        }
        for (const f of S.feinde) { if (!f.weg) trifft(S, st, f); if (st.weg) break; }
        if (st.weg) continue;
        // Fremde Steine in der Luft lassen sich abschiessen.
        for (const g of S.fremde) {
          if (g.art !== "stein") continue;
          const dx = st.x - g.x, dy = st.y - g.y, R = st.r + g.r + 0.25;
          if (dx * dx + dy * dy < R * R) { g.weg = true; st.w.n += 1; S.punkte += st.w.n; S.treffer += 1; S.mehr += st.w.n - 1; S.ereignis.push({ art: "abgefangen", x: g.x, y: g.y, plus: st.w.n }); }
        }
        if (st.y <= st.r) {
          if (st.art === "bienen" || st.art === "pech") { platzen(S, st); continue; }
          const auf = -st.vy;
          st.y = st.r;
          if (st.boden === 0) {
            const flach = betrag(st.vx) > auf * 0.55;
            S.ereignis.push({ art: "erde", st, x: st.x, wucht: wurzel(st.vx * st.vx + auf * auf), flach });
            // Der erste Aufschlag trifft auch, wer dicht daneben steht.
            for (const f of S.feinde) {
              if (f.weg || f.luft || st.bekannt || (f.art !== "hase" && f.art !== "leiter")) continue;
              if (betrag(f.x - st.x) < f.b + st.r + K.NEBEN && st.tabu !== f.id) { st.tabu = f.id; st.tabuBis = S.tick + 40; erledigt(S, f, st.w, "schlag", st.vx, 6); }
            }
            st.vx *= abprall(st.vx, auf, st.art === "kuh");
          }
          st.boden = auf > 2.2 ? 1 : 2;
          st.vy = st.boden === 1 ? Math.min(auf * (st.art === "kuh" ? 0.42 : 0.26), st.art === "kuh" ? 5.5 : 3.2) : 0;
        }
        if (st.boden) { const br = K.ROLL * DT * (st.art === "kuh" ? 0.7 : 1); st.vx = st.vx > br ? st.vx - br : st.vx < -br ? st.vx + br : 0; }
        if (st.x > K.RAND || (st.x < K.MAUER + 0.3 && st.vx < 0 && st.y < 3) || (st.boden && betrag(st.vx) < 0.9)) { st.weg = true; S.ereignis.push({ art: "liegt", st, x: st.x, y: st.y }); }
      }
      raeumen(S.steine);
    }
    function raeumen(l) { for (let i = l.length - 1; i >= 0; i -= 1) if (l[i].weg) l.splice(i, 1); }

    // --- Was brennt und sticht -----------------------------------------------
    function zonenTakt(S) {
      for (const z of S.zonen) {
        if (S.tick >= z.bis) { z.weg = true; continue; }
        for (const f of S.feinde) {
          if (f.weg || f.luft || f.faellt) continue;
          if (betrag(f.x - z.x) > z.b + f.b * 0.4) continue;
          if (z.art === "bienen") {
            if (f.art === "hase" || f.art === "leiter") erledigt(S, f, z.w, "bienen", f.x > z.x ? 3 : -1, 7); else f.steht = Math.max(f.steht, 60);
          } else if (f.art === "turm") { f.tat += 1; if (f.tat > 60 && !f.faellt) { f.wurf = z.w; f.kipp = 0.3; f.kv = 0.4; f.faellt = 1; S.ereignis.push({ art: "kippt", f }); } } else if (f.art === "ramme") { f.tat += 1; if (f.tat > 90) erledigt(S, f, z.w, "pech", 0, 4); } else erledigt(S, f, z.w, "pech", 1, 7);
        }
      }
      raeumen(S.zonen);
    }

    // --- Fremde Geschosse, Bomben, der stürzende Drache ----------------------
    function fremdTakt(S) {
      for (const g of S.fremde) {
        g.alt += 1;
        if (g.art === "stein") {
          const u = g.alt / g.T;
          g.x = lerp(g.x0, g.x1, u); g.y = lerp(g.y0, g.y1, u) + 4 * g.H * u * (1 - u);
          if (u >= 1) { g.weg = true; S.ereignis.push({ art: "einschlag", x: g.x, y: g.y }); bresche(S, "schleuder", g.x); }
          continue;
        }
        g.vy -= K.G * 0.8 * DT; g.x += g.vx * DT; g.y += g.vy * DT;
        if (g.y <= 0.3) {
          g.weg = true;
          const R = g.art === "bombe" ? 1.9 : 2.4;
          S.ereignis.push({ art: g.art === "bombe" ? "knall" : "drachenfall", x: g.x, y: 0 });
          if (g.w) { for (const f of S.feinde) if (!f.weg && !f.luft && !f.faellt && f.art !== "turm" && betrag(f.x - g.x) < R + f.b * 0.4) erledigt(S, f, g.w, "knall", f.x > g.x ? 4 : -2, 8); } else bresche(S, "storch", g.x);
        }
      }
      raeumen(S.fremde);
    }

    // --- Das Heer rückt vor --------------------------------------------------
    function heerTakt(S) {
      const still = S.verwirrt > 0;
      if (still) { S.verwirrt -= 1; if (!S.verwirrt) S.ereignis.push({ art: "klar" }); }
      for (const f of S.feinde) {
        if (f.weg) continue;
        f.alt += 1;
        if (f.faellt) {
          // Der Turm kippt um seinen hinteren Fuss, immer schneller.
          f.faellt += 1;
          f.kv += 7.5 * sinus(Math.min(f.kipp, 1.5)) * DT; f.kipp += f.kv * DT;
          if (f.kipp >= 1.5) {
            const w = f.wurf || { n: 0 }, von = f.x + f.b, bis = von + f.h * 0.98;
            erledigt(S, f, w, "gekippt", 0, 0);
            S.ereignis.push({ art: "liegtTurm", f, x: von, bis });
            for (const o of S.feinde) if (!o.weg && !o.luft && !o.faellt && o.art !== "turm" && o.x + o.b > von - 0.4 && o.x - o.b < bis) erledigt(S, o, w, "begraben", 2, 5);
          }
          continue;
        }
        if (f.art === "turm" && (f.kv || f.kipp)) {
          f.kv += (-20 * f.kipp - 2.4 * f.kv) * DT; f.kipp += f.kv * DT;
          if (f.kipp > 0.235) { f.faellt = 1; f.kv = Math.max(f.kv, 0.35); S.ereignis.push({ art: "kippt", f }); continue; }
          if (betrag(f.kipp) < 0.002 && betrag(f.kv) < 0.01) { f.kipp = 0; f.kv = 0; }
        }
        if (still && !f.luft) continue;
        if (f.steht > 0) { f.steht -= 1; if (f.luft) f.y = f.luft + 0.45 * sinus(f.alt * 0.021 + f.ph); continue; }
        if (f.fern) {
          if (f.x > f.fern) { f.x -= f.v * DT; continue; }
          // Die feindliche Schleuder: spannen, dann in hohem Bogen.
          f.lade += 1;
          if (f.lade === 1) S.ereignis.push({ art: "spannt", f });
          if (f.lade >= 150) {
            f.lade = -90;
            const T = Math.round(250 / Math.min(1.35, S.A.tempo));
            S.fremde.push({ art: "stein", x: f.x, y: 2.4, x0: f.x - 0.5, y0: 2.6, x1: S.mauer ? K.MAUER : K.TOR - 0.5, y1: 1.3, H: 5.4, T, alt: 0, r: 0.4 });
            S.ereignis.push({ art: "schiesst", f });
          }
          continue;
        }
        if (f.luft) f.y = f.luft + 0.45 * sinus(f.alt * 0.021 + f.ph);
        const ziel = S.mauer ? K.MAUER : K.TOR;
        if (f.art === "storch") {
          f.x -= f.v * DT;
          if (f.x <= ziel + 0.5 && !f.tat) { f.tat = 1; S.fremde.push({ art: "bombe", x: f.x, y: f.y - 0.7, vx: -0.4, vy: 0, w: null, r: 0.35, alt: 0 }); S.ereignis.push({ art: "bombe", f }); }
          if (f.x < -3) f.weg = true;
          continue;
        }
        if (f.art === "drache") {
          if (f.x > ziel + 3.4) { f.x -= f.v * DT; continue; }
          f.lade += 1;
          if (f.lade === 1) S.ereignis.push({ art: "holtLuft", f });
          if (f.lade >= 130) { f.lade = -120; S.ereignis.push({ art: "feuer", f }); bresche(S, "drache", ziel); }
          continue;
        }
        f.x -= f.v * DT;
        if (f.x - f.b <= ziel) {
          if (!S.mauer) { S.ereignis.push({ art: "amTor", f }); schluss(S, f.art); return; }
          bresche(S, f.art, f.x);
          if (!f.weg) f.x = ziel + f.b + 0.05;
          if (f.art === "turm") { f.steht = 160; }
        }
      }
      raeumen(S.feinde);
    }

    // --- Die Seiten ----------------------------------------------------------
    function ablauf(S) {
      S.seit += 1;
      const G = S.A.gruppen;
      const leer = !S.feinde.length;
      if (S.gruppe < G.length) {
        const g = G[S.gruppe];
        if (S.seit * DT >= g.t || (leer && S.gruppe > 0 && S.seit > 40)) { S.gruppe += 1; S.seit = 0; stelle(S, g); }
        return;
      }
      if (!leer || S.zonen.length > 0 || S.fremde.length) return;
      // Alle erledigt: umblättern. Der Stein in der Luft fliegt weiter, der Arm schwingt weiter.
      S.k += 1; S.A = seite(S.W, S.k); S.gruppe = 0; S.seit = -30;
      if (S.k % K.MAUER_NEU === 0) S.mauer = 1;
      S.ereignis.push({ art: "seite", k: S.k, A: S.A });
    }

    // Ein Schritt. ein: Bit 1 gedrückt, Bit 2 losgelassen (in dieser Reihenfolge),
    // Bit 4: zuerst losgelassen, dann gedrückt.
    function schritt(S, ein = 0) {
      S.ereignis.length = 0;
      if (S.aus) return;
      if (ein & 1) S.haelt = true;
      if (ein & 2) S.haelt = false;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      armTakt(S);
      steinTakt(S);
      zonenTakt(S);
      fremdTakt(S);
      if (S.aus) return;
      heerTakt(S);
      if (S.aus) return;
      ablauf(S);
    }
    // Wo der Stein gerade auf seinem Kreis steht (rad) – für Bild und Aufzeichnung.
    function armBei(S, n = S.n) {
      if (S.arm === "schwung") { const i = Math.floor(n), a = WURF[klemm(i, 0, K.N3)], b = WURF[klemm(i + 1, 0, K.N3)]; return lerp(a.be, b.be, n - i); }
      if (S.arm === "rueck") return zurueck(n).be;
      return WURF[0].be;
    }

    return { K, DT, ART, NEU, WURF, zurueck, abprall, sinus, cosinus, klemm, lerp, wuerfel, neueWelt, seite, neuerLauf, schritt, armBei, bekannt };
  }

  // ---------------------------------------------------------------------------
  // Der Pilot: für Vorführung und Prüfung – und, mit Fehlern, als Spieler
  // ---------------------------------------------------------------------------
  function pilotBauen(kern) {
    const { K, DT, WURF, ART } = kern;
    // hand: Streuung beim Loslassen (s); gefuehl: wie falsch er die Weite
    // anfangs einschätzt (s, wird mit jedem Wurf kleiner, lernt); sicht: so
    // lange (s) braucht er, bis er Neues beachtet; pause: Bedenkzeit nach
    // jedem Wurf (s); neu: zusätzlich beim ersten Mal; flach: ob er den
    // flachen Wurf schon kennt (0 … 1); weiss: ob er weiss, dass sie über den
    // gleichen Wurf hüpfen.
    function pilotNeu(art = {}) {
      const p = { hand: 0, gefuehl: 0, lernt: 14, sicht: 0, pause: 0.05, neu: 0, flach: 1, klug: 1, weiss: 1, saat: 1, ...art };
      return { ...p, rnd: kern.wuerfel(Math.imul(p.saat, 2654435761) >>> 0), plan: null, bereit: 0, wuerfe: 0, kennt: new Set(), vergeben: new Map() };
    }
    const norm = (p) => { const u = Math.max(1e-9, p.rnd()), v = p.rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); };

    // Was bringt ein Wurf, der jetzt beginnt und nach n Schritten losgelassen
    // wird? Der Stein fliegt gegen Angreifer, die so weiterlaufen wie jetzt.
    function wert(S, n, da, p) {
      const P = WURF[n], kennen = p.weiss && S.kugel === "stein" && kern.bekannt(S, n, S.tick + n);
      let x = P.x, y = P.y, vx = P.vx, vy = P.vy, boden = 0, anzahl = 0, gut = 0;
      const ids = []; let spaet = 0;
      const r = S.kugel === "kuh" ? K.RK : K.R, tot = new Set();
      const klar = S.kugel === "stein" || S.kugel === "kuh";
      for (let t = n + 1; t < n + 330; t += 1) {
        if (boden < 2) vy -= K.G * DT;
        x += vx * DT; y += vy * DT;
        let landet = false;
        if (y <= r) {
          const auf = -vy; y = r;
          if (!boden) { landet = true; vx *= kern.abprall(vx, auf, S.kugel === "kuh"); }
          boden = auf > 2.2 ? 1 : 2; vy = boden === 1 ? Math.min(auf * 0.26, 3.2) : 0;
        }
        if (boden) vx = Math.max(0, vx - K.ROLL * DT);
        if (boden && vx < 0.9 || x > 15.6) { if (!landet) break; }
        const wucht2 = vx * vx + vy * vy;
        for (const f of da) {
          if (tot.has(f.id) || (kennen && (f.art === "hase" || f.art === "leiter"))) continue;
          const steht = Math.max(f.steht, S.verwirrt);
          const lauf = f.fern ? Math.max(f.fern, f.x - f.v * DT * t) : f.x - f.v * DT * Math.max(0, t - steht);
          const dx = x - lauf;
          let R = f.b + r * 0.75;
          if (landet && (f.art === "hase" || f.art === "leiter")) R += K.NEBEN;
          if (dx > R || dx < -R) continue;
          if (f.luft) { if (Math.abs(y - f.y) > f.h * 0.5 + r - 0.25) continue; } else if (y - r > f.h - 0.08) continue;
          if (wucht2 < K.WUCHT * K.WUCHT) continue;
          const steil = vy < 0 && -vy > Math.abs(vx) * K.STEIL;
          // Je näher an der Mauer, desto dringender.
          const eil = 1 + Math.max(0, (9 - lauf) / 3.2) * (f.luft ? 0.7 : 1);
          if (!klar) { for (const o of da) { const l = o.x - o.v * DT * t; if (Math.abs(l - x) < (S.kugel === "bienen" ? 2.4 : 1.6)) { gut += 1.2 + Math.max(0, (8 - l) / 4); anzahl += 1; } } return { gut, anzahl, ids, t: spaet }; }
          tot.add(f.id); ids.push(f.id); spaet = t;
          let wirkt = true, haelt = false;
          if (S.kugel !== "kuh") {
            if (f.art === "schnecke") { wirkt = steil; haelt = !wirkt; }
            if (f.art === "kroete") { wirkt = y < 0.8 && !steil; haelt = !wirkt; }
            if (f.art === "turm") { wirkt = (Math.abs(vx) + 0.62 * Math.abs(vy)) * Math.min(1, y / f.h) * 0.125 + f.kv > 1.5; haelt = true; }
            if (f.art === "ramme" || f.art === "drache") { haelt = f.hp > 1; }
          }
          if (wirkt) { for (let i = 0; i < f.n; i += 1) { anzahl += 1; gut += (0.75 + 0.25 * anzahl) * eil; } if (f.art === "turm") gut += 5; if (f.fern) gut += 4; if (f.luft) gut += 1.5; } else gut += 0.15;
          if (haelt) return { gut, anzahl, ids, t: spaet };
          if (S.kugel !== "kuh") vx = vx * K.BREMS - K.BREMS0;
        }
        if (landet && !klar) { for (const o of da) { const l = o.x - o.v * DT * t; if (Math.abs(l - x) < 2) { gut += 1; anzahl += 1; } } return { gut, anzahl, ids, t: spaet }; }
      }
      return { gut, anzahl, ids, t: spaet };
    }

    // In jedem Schritt: 0, 1 (drücken) oder 2 (loslassen).
    function hand(S, p) {
      if (p.plan) {
        if (S.arm === "schwung" && S.haelt && S.n + 1 >= p.plan.n) { p.plan = null; p.bereit = S.tick + Math.round(p.pause * (0.7 + 0.6 * p.rnd()) / DT); return 2; }
        if (S.arm === "schwung" || S.haelt) return 0;
        p.plan = null;
      }
      if (S.haelt) return 2;
      if (S.arm !== "bereit" && !(S.arm === "laden" && S.n >= K.LADEN - K.LADEN_F)) return 0;
      if (S.tick < p.bereit) return 0;
      const da = S.feinde.filter((f) => !f.weg && !f.faellt && f.x < 15.2 && f.alt * DT > p.sicht && !(p.vergeben.get(f.id) > S.tick));
      if (!da.length) return 0;
      if (p.neu) for (const f of da) if (!p.kennt.has(f.art)) { p.kennt.add(f.art); p.bereit = S.tick + Math.round(p.neu / DT); return 0; }
      let best = null;
      for (let n = K.N0; n <= K.N2 + 2; n += 1) {
        if (n > K.N1 + 4 && p.flach < 1 && p.rnd() > p.flach) continue;
        // Geübte wählen nicht die messerscharfe Stelle, sondern die Mitte.
        let w = wert(S, n, da, p).gut;
        if (p.klug && p.hand) w = (w * 2 + wert(S, Math.max(K.N0, n - 2), da, p).gut + wert(S, Math.min(K.N3 - 1, n + 2), da, p).gut) / 4;
        if (p.klug) w /= 0.55 + (n + K.LADEN) * DT;
        if (w > 0.15 && (!best || w > best.w)) best = { w, n };
      }
      // Steht gerade nichts günstig, wartet er einen Augenblick.
      if (!best) { p.bereit = S.tick + 6; return 0; }
      const falsch = p.gefuehl * Math.exp(-p.wuerfe / p.lernt);
      p.wuerfe += 1;
      const ab = (p.hand ? norm(p) * p.hand : 0) + (falsch ? norm(p) * falsch : 0);
      p.plan = { n: Math.max(1, Math.round(best.n + ab / DT)) };
      // Was dieser Stein treffen soll, braucht so lange keinen zweiten.
      const B = wert(S, best.n, da, p);
      for (const id of B.ids) p.vergeben.set(id, S.tick + B.t + 12);
      return 1;
    }
    return { pilotNeu, hand, wert };
  }
  // --- Kern: Ende ---

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const kern = kernBauen();
  const K = kern.K, DT = kern.DT;
  const pilot = pilotBauen(kern);
  const { klemm, lerp } = kern;
  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man den Schluss, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.burgbelagerung", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write(data) { return data; }, update(fn) { return fn(this.read()); }, onChange() { return () => {}; } };

  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    demo: null,             // vor dem Start: ein Lauf, der sich selbst vorführt
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0,                // die Bildzeit (s) – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    lupe: 0,                // so lange (s) steht das Bild noch still
    folge: [],              // Griffe, die auf ihren Schritt warten: 1 drücken, 2 loslassen
    haelt: false,           // ob der Finger liegt
    probe: 0, schauC: 0, ort: { a: 215, b: 0, c: 0 },
    seite: 0, titel: false, wende: null, drachenflug: null, rubrik: null, gesehen: new Set(), ring: null,
    ranke: 0, neu: 0, mauerDa: 1, torAuf: 0, duck: 1,
    pendel: 0, pendelV: 0, glocke: 0, glockeV: 0, stoss: 0, schein: 0, blitz: 0, eile: 0.1,
    neuling: true, beruehrung: false, autopilot: null, autopilotArt: {},
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);

  let shell = null, feld = null, canvas = null, frame = null, last = 0, stepTimer = null, gegner = null, zuschauer = null, erstesMal = true, schild = null, finger = null, taste = false;
  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Die Feder: Deckfarbe, Tintenlinie, Weisshöhung
  // ---------------------------------------------------------------------------
  // Alles wird in Ellen gemalt, y nach oben. Blattgold ist eine einzige Farbe
  // (GOLD), die sonst nirgends vorkommt: Daran erkennt sie der Shader und
  // lässt sie im Kerzenlicht schimmern.
  const TINTE = "#2b1a10";
  const GOLD = "#e2a41f";
  let goldStil = GOLD;            // ohne WebGL: ein vorgemalter Verlauf
  const F = {
    haut: "#efe0c2", zinnober: "#c9351f", zinnoberL: "#e8765a", lapis: "#22449a", lapisL: "#5f86d0", blassblau: "#b3c8e6", gruen: "#3f7d48", gruenL: "#8dba72",
    weiss: "#f8f2e2", grau: "#9aa3ad", grauD: "#5f6872", fell: "#d8bd94", fellD: "#a9835a", rosa: "#dc9a92", violett: "#6d4c8c", holz: "#a8784c", holzD: "#744c2e", schwarz: "#33262a", ocker: "#d9b06c",
  };
  const TAU = Math.PI * 2;
  function eckig(c, p, zu = true) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (zu) c.closePath(); }
  function weich(c, p, zu = true) {
    const n = p.length / 2, X = (i) => p[((i + n) % n) * 2], Y = (i) => p[((i + n) % n) * 2 + 1];
    c.beginPath();
    if (zu) { c.moveTo((X(-1) + X(0)) / 2, (Y(-1) + Y(0)) / 2); for (let i = 0; i < n; i += 1) c.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2); c.closePath(); } else {
      c.moveTo(X(0), Y(0)); for (let i = 1; i < n - 1; i += 1) c.quadraticCurveTo(X(i), Y(i), i === n - 2 ? X(n - 1) : (X(i) + X(i + 1)) / 2, i === n - 2 ? Y(n - 1) : (Y(i) + Y(i + 1)) / 2);
      if (n === 2) c.lineTo(X(1), Y(1));
    }
  }
  const stil = (f) => (f === GOLD ? goldStil : f);
  // Füllen und mit der Feder umfahren: zwei Striche, die nicht ganz aufeinanderliegen.
  function rand(c, b = 0.05, farbe = TINTE) {
    if (!b) return;
    c.strokeStyle = farbe; c.lineJoin = "round"; c.lineCap = "round"; c.lineWidth = b; c.stroke();
  }
  function form(c, farbe, p, b = 0.05) { weich(c, p); if (farbe) { c.fillStyle = stil(farbe); c.fill(); } rand(c, b); }
  function eck(c, farbe, p, b = 0.05) { eckig(c, p); if (farbe) { c.fillStyle = stil(farbe); c.fill(); } rand(c, b); }
  function kreis(c, farbe, x, y, r, r2 = r, b = 0.05, w = 0) { c.beginPath(); c.ellipse(x, y, r, r2, w, 0, TAU); if (farbe) { c.fillStyle = stil(farbe); c.fill(); } rand(c, b); }
  function strich(c, farbe, b, p, rundlich = false) { if (rundlich) weich(c, p, false); else eckig(c, p, false); c.strokeStyle = stil(farbe); c.lineWidth = b; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(); }
  const hell = (c, p, b = 0.028, r = true) => strich(c, "rgba(255,250,235,.85)", b, p, r);
  const dunkel = (c, p, b = 0.03, r = true) => strich(c, "rgba(43,26,16,.55)", b, p, r);

  // ---------------------------------------------------------------------------
  // Die Schrift: Textura, mit der breiten Feder geschrieben
  // ---------------------------------------------------------------------------
  // Je Buchstabe die Breite und die Züge der Feder; die Feder steht schräg
  // (40°), darum werden senkrechte Züge dick und schräge dünn.
  const BUCH = {
    a: [0.78, [0.2, 0.84, 0.4, 0.96, 0.56, 0.82, 0.56, 0.18, 0.68, 0.06], [0.56, 0.56, 0.24, 0.46, 0.2, 0.2, 0.34, 0.05, 0.56, 0.2]],
    b: [0.76, [0.2, 1.52, 0.2, 0.18, 0.38, 0.04, 0.6, 0.22, 0.6, 0.76, 0.42, 0.94, 0.2, 0.72]],
    c: [0.66, [0.56, 0.82, 0.42, 0.95, 0.2, 0.76, 0.2, 0.2, 0.36, 0.05, 0.56, 0.17]],
    d: [0.78, [0.14, 1.42, 0.6, 0.84, 0.6, 0.2, 0.42, 0.05, 0.2, 0.2, 0.2, 0.7, 0.42, 0.92, 0.58, 0.8]],
    e: [0.66, [0.22, 0.44, 0.56, 0.62, 0.54, 0.84, 0.4, 0.95, 0.2, 0.76, 0.2, 0.2, 0.36, 0.05, 0.56, 0.18]],
    f: [0.56, [0.56, 1.36, 0.42, 1.5, 0.25, 1.3, 0.25, 0.04], [0.08, 0.88, 0.5, 0.88]],
    g: [0.78, [0.6, 0.86, 0.4, 0.95, 0.2, 0.76, 0.2, 0.34, 0.38, 0.18, 0.6, 0.34], [0.6, 0.92, 0.6, -0.26, 0.4, -0.45, 0.16, -0.3]],
    h: [0.78, [0.2, 1.52, 0.2, 0.18, 0.3, 0.06], [0.2, 0.72, 0.42, 0.94, 0.6, 0.78, 0.6, 0.2, 0.46, -0.16]],
    i: [0.42, [0.1, 0.9, 0.22, 0.8, 0.22, 0.2, 0.34, 0.06], [0.24, 1.28, 0.3, 1.34]],
    j: [0.42, [0.1, 0.9, 0.22, 0.8, 0.22, -0.3, 0.06, -0.45], [0.24, 1.28, 0.3, 1.34]],
    k: [0.74, [0.2, 1.52, 0.2, 0.06], [0.2, 0.56, 0.46, 0.94, 0.56, 0.78, 0.3, 0.54, 0.64, 0.06]],
    l: [0.42, [0.2, 1.52, 0.2, 0.2, 0.34, 0.06]],
    m: [1.16, [0.1, 0.9, 0.2, 0.8, 0.2, 0.18, 0.3, 0.06], [0.2, 0.74, 0.42, 0.95, 0.58, 0.8, 0.58, 0.18, 0.68, 0.06], [0.58, 0.74, 0.8, 0.95, 0.96, 0.8, 0.96, 0.18, 1.08, 0.06]],
    n: [0.8, [0.1, 0.9, 0.2, 0.8, 0.2, 0.18, 0.3, 0.06], [0.2, 0.74, 0.42, 0.95, 0.6, 0.8, 0.6, 0.18, 0.72, 0.06]],
    o: [0.78, [0.4, 0.95, 0.2, 0.76, 0.2, 0.22, 0.4, 0.05, 0.6, 0.22, 0.6, 0.76, 0.4, 0.95]],
    p: [0.78, [0.1, 0.9, 0.2, 0.8, 0.2, -0.45], [0.2, 0.74, 0.42, 0.95, 0.6, 0.78, 0.6, 0.22, 0.42, 0.05, 0.2, 0.2]],
    q: [0.78, [0.6, 0.86, 0.6, -0.45], [0.6, 0.78, 0.4, 0.95, 0.2, 0.76, 0.2, 0.22, 0.38, 0.05, 0.6, 0.22]],
    r: [0.56, [0.1, 0.9, 0.2, 0.8, 0.2, 0.18, 0.3, 0.06], [0.24, 0.78, 0.38, 0.95, 0.54, 0.82]],
    s: [0.66, [0.56, 0.84, 0.4, 0.95, 0.22, 0.78, 0.56, 0.3, 0.4, 0.05, 0.16, 0.16]],
    t: [0.56, [0.26, 1.22, 0.26, 0.2, 0.4, 0.05, 0.54, 0.16], [0.08, 0.88, 0.5, 0.88]],
    u: [0.8, [0.1, 0.9, 0.2, 0.8, 0.2, 0.2, 0.36, 0.05, 0.58, 0.24], [0.48, 0.9, 0.58, 0.8, 0.58, 0.18, 0.7, 0.06]],
    v: [0.76, [0.1, 0.96, 0.22, 0.78, 0.22, 0.2, 0.4, 0.04, 0.6, 0.24, 0.6, 0.76, 0.46, 0.95]],
    w: [1.12, [0.1, 0.96, 0.22, 0.78, 0.22, 0.2, 0.38, 0.05, 0.58, 0.22], [0.48, 0.9, 0.58, 0.8, 0.58, 0.2, 0.76, 0.04, 0.96, 0.24, 0.96, 0.76, 0.82, 0.95]],
    x: [0.7, [0.12, 0.9, 0.58, 0.1], [0.58, 0.9, 0.12, 0.1], [0.2, 0.5, 0.52, 0.5]],
    y: [0.78, [0.1, 0.9, 0.2, 0.8, 0.2, 0.2, 0.36, 0.05, 0.58, 0.24], [0.48, 0.9, 0.58, 0.8, 0.58, -0.1, 0.24, -0.45]],
    z: [0.7, [0.14, 0.88, 0.58, 0.88, 0.18, 0.1, 0.62, 0.1]],
    A: [1.05, [0.1, 0.1, 0.24, 0.06, 0.3, 1.2, 0.52, 1.46, 0.82, 1.24, 0.82, 0.2, 0.96, 0.06], [0.3, 0.72, 0.82, 0.72]],
    B: [1.0, [0.24, 1.42, 0.24, 0.06], [0.08, 1.36, 0.6, 1.44, 0.82, 1.14, 0.56, 0.8, 0.26, 0.78], [0.56, 0.8, 0.88, 0.48, 0.66, 0.08, 0.08, 0.1]],
    D: [1.08, [0.3, 1.38, 0.3, 0.1], [0.06, 1.3, 0.62, 1.46, 0.94, 1.08, 0.94, 0.42, 0.62, 0.02, 0.06, 0.12]],
    E: [0.95, [0.8, 1.28, 0.54, 1.44, 0.2, 1.06, 0.2, 0.42, 0.5, 0.02, 0.84, 0.2], [0.2, 0.76, 0.68, 0.8]],
    H: [1.14, [0.1, 1.38, 0.28, 1.46, 0.28, 0.16, 0.14, 0.04], [0.7, 1.4, 0.9, 1.48, 0.86, 1.3, 0.86, 0.18, 1.02, 0.06], [0.28, 0.76, 0.58, 0.88, 0.86, 0.76]],
    K: [1.0, [0.26, 1.46, 0.26, 0.06], [0.08, 1.4, 0.4, 1.46], [0.26, 0.7, 0.72, 1.42], [0.4, 0.86, 0.9, 0.06]],
    L: [0.92, [0.26, 1.46, 0.26, 0.16, 0.5, 0.06, 0.84, 0.22], [0.08, 1.4, 0.4, 1.46]],
    R: [1.0, [0.26, 1.42, 0.26, 0.06], [0.08, 1.34, 0.6, 1.46, 0.84, 1.14, 0.6, 0.76, 0.28, 0.74], [0.5, 0.74, 0.92, 0.06]],
    S: [0.95, [0.8, 1.28, 0.5, 1.46, 0.22, 1.16, 0.8, 0.42, 0.5, 0.02, 0.12, 0.2]],
    T: [1.0, [0.08, 1.24, 0.24, 1.42, 0.86, 1.36, 0.94, 1.46], [0.54, 1.38, 0.54, 0.24, 0.72, 0.04, 0.92, 0.2]],
    U: [1.02, [0.1, 1.42, 0.26, 1.28, 0.26, 0.28, 0.52, 0.03, 0.8, 0.28], [0.7, 1.44, 0.8, 1.32, 0.8, 0.18, 0.94, 0.06]],
    I: [0.62, [0.14, 1.3, 0.34, 1.42, 0.34, 0.16, 0.5, 0.06, 0.1, 0.1]],
    J: [0.7, [0.14, 1.3, 0.42, 1.42, 0.42, 0.0, 0.2, -0.3, 0.04, -0.16]],
    F: [0.9, [0.3, 1.36, 0.3, -0.1], [0.08, 1.3, 0.4, 1.46, 0.86, 1.36], [0.3, 0.78, 0.7, 0.82]],
    M: [1.36, [0.1, 0.08, 0.24, 0.1, 0.24, 1.2, 0.42, 1.44, 0.66, 1.2, 0.66, 0.1], [0.66, 1.2, 0.88, 1.44, 1.1, 1.2, 1.1, 0.18, 1.26, 0.06]],
    N: [1.1, [0.1, 0.08, 0.24, 0.1, 0.24, 1.2, 0.46, 1.44, 0.82, 1.2, 0.82, 0.18, 0.98, 0.06]],
    V: [1.02, [0.1, 1.44, 0.26, 1.28, 0.26, 0.36, 0.54, 0.02, 0.84, 0.36, 0.84, 1.2, 0.66, 1.44]],
    W: [1.4, [0.1, 1.44, 0.24, 1.28, 0.24, 0.3, 0.46, 0.03, 0.7, 0.28], [0.58, 1.42, 0.7, 1.28, 0.7, 0.28, 0.94, 0.02, 1.2, 0.34, 1.2, 1.2, 1.02, 1.44]],
    Z: [0.92, [0.12, 1.34, 0.8, 1.34, 0.14, 0.12, 0.84, 0.14], [0.26, 0.72, 0.7, 0.72]],
    " ": [0.42], ".": [0.34, [0.14, 0.1, 0.2, 0.16]], ",": [0.34, [0.2, 0.14, 0.12, -0.12]], "–": [0.7, [0.1, 0.5, 0.56, 0.5]], "-": [0.6, [0.12, 0.5, 0.46, 0.56]], "!": [0.4, [0.22, 1.46, 0.2, 0.4], [0.17, 0.08, 0.23, 0.14]],
  };
  const UML = { ä: "a", ö: "o", ü: "u" };
  const schriftBreite = (t) => { let b = 0; for (const z of t) b += (BUCH[UML[z] || z] || BUCH[" "])[0]; return b; };
  // Schreibt t ab (x, y) mit der Höhe h (Mittelhöhe) in dieser Farbe.
  function schreibe(c, t, x, y, h, farbe = TINTE, dick = 0.2) {
    const nx = Math.cos(0.7) * dick * 0.5 * h, ny = Math.sin(0.7) * dick * 0.5 * h;
    c.fillStyle = stil(farbe); c.strokeStyle = stil(farbe); c.lineWidth = 0.035 * h; c.lineJoin = "round"; c.lineCap = "round";
    for (const z of t) {
      const g = BUCH[UML[z] || z] || BUCH[" "];
      c.beginPath();
      const zuege = UML[z] ? [...g.slice(1), [0.22, 1.24, 0.27, 1.3], [0.5, 1.24, 0.55, 1.3]] : g.slice(1);
      for (const p of zuege) for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = x + p[i] * h, ay = y + p[i + 1] * h, bx = x + p[i + 2] * h, by = y + p[i + 3] * h;
        // Immer im selben Drehsinn, sonst löschen sich überlappende Züge aus.
        const kreuz = (bx - ax) * ny - (by - ay) * nx;
        if (kreuz < 0) { c.moveTo(ax - nx, ay - ny); c.lineTo(ax + nx, ay + ny); c.lineTo(bx + nx, by + ny); c.lineTo(bx - nx, by - ny); } else { c.moveTo(ax + nx, ay + ny); c.lineTo(ax - nx, ay - ny); c.lineTo(bx - nx, by - ny); c.lineTo(bx + nx, by + ny); }
        c.closePath();
      }
      c.fill(); if (h > 0.4) c.stroke();
      x += g[0] * h;
    }
    return x;
  }

  // ---------------------------------------------------------------------------
  // Die Figuren: Teile, aus denen sich alles zusammensetzt wie Gelenkpuppen
  // ---------------------------------------------------------------------------
  // Je Teil: der Kasten in Ellen um den Drehpunkt (x0, y0, x1, y1) und wie es
  // gemalt wird. Alle schauen nach links, zur Burg.
  const BILD = {};
  const bild = (name, x0, y0, x1, y1, mal, k = 1) => { BILD[name] = { x0, y0, x1, y1, mal, k }; };

  // --- Hasen ---
  const ROCK = [["rot", F.zinnober, F.zinnoberL], ["blau", F.lapis, F.lapisL], ["gruen", F.gruen, F.gruenL]];
  bild("bein", -0.32, -0.66, 0.24, 0.12, (c) => {
    form(c, F.fell, [-0.1, 0.06, 0.12, 0.06, 0.15, -0.2, 0.07, -0.42, 0.12, -0.6, -0.26, -0.62, -0.28, -0.52, -0.06, -0.46, -0.04, -0.28, -0.13, -0.12], 0.045);
    hell(c, [-0.02, 0, 0.0, -0.2], 0.03);
  });
  for (const [n, f, l] of ROCK) bild(`rock-${n}`, -0.34, -0.2, 0.46, 0.78, (c) => {
    kreis(c, F.weiss, 0.31, 0.02, 0.11, 0.1, 0.04);
    form(c, f, [-0.27, -0.14, -0.2, 0.2, -0.14, 0.62, -0.02, 0.72, 0.12, 0.64, 0.2, 0.25, 0.3, -0.13, 0.02, -0.18], 0.05);
    dunkel(c, [-0.08, 0.1, -0.12, -0.12]); dunkel(c, [0.1, 0.12, 0.14, -0.12]);
    strich(c, l, 0.05, [0.13, 0.55, 0.19, 0.2]);
    strich(c, TINTE, 0.13, [-0.2, 0.17, 0.0, 0.13, 0.23, 0.18], true); strich(c, GOLD, 0.075, [-0.19, 0.17, 0.0, 0.13, 0.22, 0.18], true);
    hell(c, [-0.13, 0.55, -0.17, 0.25]);
  });
  const hasenkopf = (c, helm) => {
    // Die Ohren
    form(c, F.fell, [0.02, 0.28, 0.0, 0.62, 0.1, 0.92, 0.2, 0.84, 0.18, 0.5, 0.14, 0.26], 0.045);
    form(c, F.rosa, [0.06, 0.36, 0.05, 0.62, 0.11, 0.8, 0.14, 0.66, 0.12, 0.4], 0);
    form(c, F.fell, [0.1, 0.26, 0.2, 0.56, 0.4, 0.8, 0.46, 0.68, 0.34, 0.4, 0.2, 0.2], 0.045);
    form(c, F.fell, [-0.34, 0.12, -0.24, 0.27, -0.06, 0.38, 0.16, 0.34, 0.24, 0.16, 0.14, 0.0, -0.1, -0.04, -0.3, 0.0], 0.05);
    form(c, F.weiss, [-0.32, 0.1, -0.2, 0.12, -0.12, 0.02, -0.24, -0.02, -0.33, 0.02], 0);
    kreis(c, TINTE, -0.09, 0.2, 0.034, 0.042, 0); kreis(c, F.weiss, -0.1, 0.215, 0.012, 0.012, 0);
    kreis(c, F.zinnober, -0.33, 0.1, 0.03, 0.026, 0.02);
    strich(c, TINTE, 0.028, [-0.3, 0.03, -0.18, 0.03, -0.12, 0.07], true);
    strich(c, F.weiss, 0.05, [-0.25, -0.01, -0.25, -0.07]);
    strich(c, TINTE, 0.016, [-0.24, 0.08, -0.42, 0.13]); strich(c, TINTE, 0.016, [-0.24, 0.06, -0.42, 0.05]);
    kreis(c, "rgba(201,53,31,.35)", -0.03, 0.1, 0.06, 0.045, 0);
    if (helm) {
      form(c, F.grau, [-0.17, 0.26, -0.13, 0.42, 0.04, 0.5, 0.2, 0.42, 0.25, 0.24, 0.04, 0.3], 0.045);
      strich(c, TINTE, 0.09, [-0.22, 0.27, 0.03, 0.31, 0.29, 0.24], true); strich(c, GOLD, 0.045, [-0.21, 0.27, 0.03, 0.31, 0.28, 0.24], true);
      hell(c, [-0.06, 0.42, 0.06, 0.44]);
    }
  };
  bild("kopf", -0.48, -0.14, 0.52, 0.98, (c) => hasenkopf(c, false));
  bild("kopf-helm", -0.48, -0.14, 0.52, 0.98, (c) => hasenkopf(c, true));
  bild("speer", -1.12, -0.16, 0.86, 0.34, (c) => {
    strich(c, TINTE, 0.085, [0.8, -0.05, -0.75, 0.06]); strich(c, F.ocker, 0.045, [0.8, -0.05, -0.75, 0.06]);
    eck(c, F.zinnober, [-0.62, 0.06, -0.3, 0.3, -0.24, 0.04], 0.035);
    eck(c, "#dfe6ec", [-1.08, 0.08, -0.84, 0.15, -0.74, 0.06, -0.84, -0.03], 0.04);
    strich(c, TINTE, 0.02, [-1.04, 0.08, -0.78, 0.06]);
  });
  bild("arm", -0.42, -0.2, 0.14, 0.16, (c) => { form(c, F.fell, [0.08, 0.08, 0.06, -0.08, -0.16, -0.12, -0.36, -0.06, -0.38, 0.05, -0.18, 0.04, -0.06, 0.1], 0.042); });
  bild("rundschild", -0.36, -0.36, 0.36, 0.36, (c) => {
    kreis(c, F.lapis, 0, 0, 0.3, 0.3, 0.06); kreis(c, null, 0, 0, 0.24, 0.24, 0.025);
    strich(c, GOLD, 0.075, [0, -0.2, 0, 0.2]); strich(c, GOLD, 0.075, [-0.2, 0, 0.2, 0]); kreis(c, F.weiss, 0, 0, 0.05, 0.05, 0.025);
  });
  bild("leiter", -1.75, -0.22, 1.75, 0.22, (c) => {
    for (let x = -1.45; x < 1.6; x += 0.36) { strich(c, TINTE, 0.09, [x, -0.13, x, 0.13]); strich(c, F.ocker, 0.045, [x, -0.13, x, 0.13]); }
    for (const y of [-0.13, 0.13]) { strich(c, TINTE, 0.12, [-1.68, y, 1.68, y]); strich(c, F.holz, 0.07, [-1.68, y, 1.68, y]); }
  });

  // --- Ritter auf Schnecke ---
  bild("schnecke", -1.5, -0.08, 1.5, 1.42, (c) => {
    form(c, "#dcb493", [1.42, 0.02, 0.9, 0.28, 0.4, 0.42, -0.5, 0.42, -0.8, 0.62, -0.86, 0.92, -1.04, 1.02, -1.28, 0.9, -1.3, 0.62, -1.14, 0.36, -1.18, 0.12, -1.0, 0.0, 0.4, -0.03], 0.055);
    strich(c, TINTE, 0.05, [-1.02, 0.96, -0.98, 1.3]); strich(c, TINTE, 0.05, [-1.18, 0.94, -1.26, 1.26]);
    kreis(c, F.weiss, -0.97, 1.32, 0.065, 0.065, 0.035); kreis(c, F.weiss, -1.27, 1.28, 0.065, 0.065, 0.035); kreis(c, TINTE, -0.99, 1.32, 0.025, 0.025, 0); kreis(c, TINTE, -1.29, 1.28, 0.025, 0.025, 0);
    strich(c, TINTE, 0.03, [-1.27, 0.68, -1.14, 0.66]);
    for (let i = 0; i < 9; i += 1) dunkel(c, [-0.9 + i * 0.24, 0.02, -0.82 + i * 0.24, 0.14], 0.028);
    hell(c, [-0.98, 0.86, -0.95, 0.6, -0.8, 0.34], 0.035);
  });
  bild("haus", -0.98, -0.92, 0.98, 0.92, (c) => {
    kreis(c, F.lapis, 0, 0, 0.88, 0.82, 0.07);
    // Die Windungen, mit Gold belegt.
    const wind = (b, f) => { c.beginPath(); for (let i = 0; i <= 90; i += 1) { const u = i / 90, w = 0.3 - u * 15.4, r = 0.8 * (1 - u) ** 0.9; const x = Math.cos(w) * r, y = Math.sin(w) * r * 0.93; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = stil(f); c.lineWidth = b; c.lineCap = "round"; c.stroke(); };
    wind(0.17, TINTE); wind(0.11, GOLD);
    for (let i = 0; i < 16; i += 1) { const w = i / 16 * TAU; kreis(c, F.weiss, Math.cos(w) * 0.66, Math.sin(w) * 0.61, 0.028, 0.028, 0); }
    hell(c, [-0.6, 0.42, -0.3, 0.68, 0.1, 0.74], 0.04);
  });
  bild("ritter", -1.35, -0.42, 0.55, 1.12, (c) => {
    // Lanze, Bein, Rumpf, Topfhelm, Schild
    strich(c, TINTE, 0.1, [0.4, 0.2, -1.05, 0.42]); strich(c, F.weiss, 0.055, [0.4, 0.2, -1.05, 0.42]); eck(c, "#dfe6ec", [-1.32, 0.46, -1.08, 0.49, -1.0, 0.41, -1.08, 0.36], 0.035);
    form(c, F.grauD, [-0.06, 0.1, 0.16, 0.05, 0.06, -0.24, -0.16, -0.36, -0.2, -0.26, -0.02, -0.16], 0.045);
    form(c, F.weiss, [-0.24, 0.0, -0.2, 0.42, -0.06, 0.56, 0.16, 0.54, 0.26, 0.3, 0.3, -0.04, 0.04, -0.06], 0.05);
    strich(c, F.zinnober, 0.085, [0.04, 0.0, 0.03, 0.5]); strich(c, F.zinnober, 0.085, [-0.17, 0.26, 0.24, 0.26]);
    form(c, F.grau, [-0.24, 0.54, -0.25, 0.86, -0.06, 0.96, 0.18, 0.92, 0.22, 0.58, 0.0, 0.5], 0.055);
    strich(c, TINTE, 0.05, [-0.23, 0.76, 0.05, 0.76]); strich(c, GOLD, 0.045, [-0.03, 0.55, -0.03, 0.92]);
    for (let i = 0; i < 3; i += 1) kreis(c, TINTE, -0.14, 0.6 + i * 0.05, 0.012, 0.012, 0);
    form(c, F.zinnober, [0.02, 0.94, 0.12, 1.08, 0.34, 1.06, 0.5, 0.86, 0.3, 0.9, 0.16, 0.88], 0.04);
    form(c, F.zinnober, [-0.5, 0.5, -0.32, 0.44, -0.14, 0.5, -0.14, 0.24, -0.32, -0.02, -0.5, 0.24], 0.05);
    strich(c, GOLD, 0.07, [-0.45, 0.4, -0.2, 0.14]); strich(c, GOLD, 0.07, [-0.2, 0.4, -0.45, 0.14]);
  });

  // --- Belagerungsturm ---
  bild("rad", -0.46, -0.46, 0.46, 0.46, (c) => {
    kreis(c, F.holzD, 0, 0, 0.4, 0.4, 0.07); kreis(c, F.ocker, 0, 0, 0.29, 0.29, 0.04);
    for (let i = 0; i < 4; i += 1) { const w = i * Math.PI / 4; strich(c, F.holzD, 0.06, [Math.cos(w) * 0.3, Math.sin(w) * 0.3, -Math.cos(w) * 0.3, -Math.sin(w) * 0.3]); }
    kreis(c, F.zinnober, 0, 0, 0.09, 0.09, 0.04);
  });
  bild("turm", -1.55, 0.2, 1.3, 5.62, (c) => {
    // Das Gerüst: Bohlen, darüber rote Häute gegen Feuer.
    eck(c, F.holz, [-0.98, 0.34, -0.84, 4.5, 0.84, 4.5, 0.98, 0.34], 0.07);
    for (let i = 1; i < 9; i += 1) { const y = 0.34 + i * 0.46; dunkel(c, [-0.95 + i * 0.012, y, 0.95 - i * 0.012, y + (i % 2 ? 0.03 : -0.03)], 0.035, false); }
    for (let i = 0; i < 14; i += 1) { const y = 0.5 + (i * 0.29) % 4, x = ((i * 0.61) % 1.5) - 0.75; kreis(c, TINTE, x, y, 0.018, 0.018, 0); }
    strich(c, TINTE, 0.12, [-0.9, 0.5, 0.86, 2.3]); strich(c, F.holzD, 0.07, [-0.9, 0.5, 0.86, 2.3]); strich(c, TINTE, 0.12, [0.9, 0.5, -0.86, 2.3]); strich(c, F.holzD, 0.07, [0.9, 0.5, -0.86, 2.3]);
    eck(c, F.zinnober, [-0.92, 2.32, -0.86, 4.1, 0.86, 4.1, 0.92, 2.32, 0.7, 2.14, 0.46, 2.34, 0.2, 2.12, -0.06, 2.34, -0.34, 2.12, -0.62, 2.34], 0.06);
    for (let j = 0; j < 4; j += 1) for (let i = 0; i < 5; i += 1) { const x = -0.68 + i * 0.34 + (j % 2) * 0.12, y = 2.62 + j * 0.36; if (x < 0.8) { strich(c, GOLD, 0.05, [x - 0.06, y, x, y + 0.06, x + 0.06, y, x, y - 0.06, x - 0.06, y]); } }
    // Die Fenster, aus denen sie schauen.
    for (const [x, y] of [[-0.4, 3.2], [0.36, 3.2]]) { form(c, "#3a2418", [x - 0.2, y - 0.24, x - 0.2, y + 0.16, x, y + 0.36, x + 0.2, y + 0.16, x + 0.2, y - 0.24], 0.05); }
    form(c, "#3a2418", [-0.28, 1.06, -0.28, 1.56, 0, 1.8, 0.28, 1.56, 0.28, 1.06], 0.05);
    // Die Zugbrücke, hochgeklappt, und die Zinnen.
    eck(c, F.ocker, [-1.08, 3.96, -1.44, 5.1, -1.28, 5.16, -0.92, 4.02], 0.055); strich(c, TINTE, 0.03, [-1.36, 5.06, -0.7, 4.9]);
    eck(c, F.lapis, [-1.06, 4.42, -1.06, 5.16, -0.76, 5.16, -0.76, 4.92, -0.44, 4.92, -0.44, 5.16, -0.14, 5.16, -0.14, 4.92, 0.16, 4.92, 0.16, 5.16, 0.46, 5.16, 0.46, 4.92, 0.76, 4.92, 0.76, 5.16, 1.06, 5.16, 1.06, 4.42], 0.065);
    strich(c, GOLD, 0.07, [-0.98, 4.62, 0.98, 4.62]); for (let i = 0; i < 7; i += 1) kreis(c, F.weiss, -0.84 + i * 0.28, 4.77, 0.035, 0.035, 0);
    hell(c, [-0.88, 0.8, -0.78, 2.1], 0.04, false);
  });
  bild("wimpel", -0.08, -0.04, 0.98, 1.02, (c) => { strich(c, TINTE, 0.07, [0, 0, 0, 0.96]); form(c, F.zinnober, [0.03, 0.92, 0.4, 0.86, 0.9, 0.72, 0.5, 0.6, 0.03, 0.5], 0.045); strich(c, GOLD, 0.05, [0.08, 0.72, 0.5, 0.73]); });

  // --- Schildkröte aus Schilden ---
  bild("schilde", -1.72, 0.55, 1.7, 1.94, (c) => {
    strich(c, TINTE, 0.05, [-1.2, 1.3, -1.6, 1.86]); strich(c, TINTE, 0.05, [0.3, 1.5, 0.05, 1.9]); strich(c, TINTE, 0.05, [1.2, 1.4, 1.06, 1.9]);
    eck(c, "#4a3020", [-1.3, 0.72, -1.2, 1.24, 1.32, 1.24, 1.42, 0.72], 0);
    const wappen = [[F.gruen, 0], [F.zinnober, 1], [F.weiss, 2], [F.lapis, 3]];
    for (let i = 3; i >= 0; i -= 1) {
      const x = -1.02 + i * 0.69, [f, w] = wappen[i];
      c.save(); c.translate(x, 1.16); c.rotate(0.13 - i * 0.05);
      form(c, f, [-0.52, -0.1, -0.5, 0.2, -0.22, 0.46, 0.18, 0.46, 0.5, 0.2, 0.54, -0.12, 0, -0.2], 0.065);
      c.save(); weich(c, [-0.52, -0.1, -0.5, 0.2, -0.22, 0.46, 0.18, 0.46, 0.5, 0.2, 0.54, -0.12, 0, -0.2]); c.clip();
      if (w === 0) strich(c, F.weiss, 0.12, [-0.5, -0.16, 0, 0.32, 0.5, -0.16]); else if (w === 1) { strich(c, GOLD, 0.12, [0, -0.3, 0, 0.5]); strich(c, GOLD, 0.12, [-0.6, 0.13, 0.6, 0.13]); } else if (w === 2) for (let j = -2; j < 3; j += 1) strich(c, F.zinnober, 0.09, [j * 0.22, -0.3, j * 0.22, 0.5]); else for (const [a, b] of [[-0.25, 0.02], [0.05, 0.24], [0.3, 0.0]]) kreis(c, GOLD, a, b, 0.075, 0.075, 0.02);
      c.restore();
      kreis(c, F.grau, 0, 0.13, 0.075, 0.075, 0.035); hell(c, [-0.4, 0.2, -0.2, 0.36, 0.1, 0.38], 0.035);
      c.restore();
    }
    // Der Schild ganz vorne.
    form(c, F.lapis, [-1.5, 0.74, -1.64, 1.1, -1.52, 1.46, -1.26, 1.5, -1.16, 1.12, -1.24, 0.74, -1.38, 0.62], 0.065); strich(c, GOLD, 0.08, [-1.4, 0.76, -1.42, 1.4]); strich(c, GOLD, 0.08, [-1.56, 1.14, -1.24, 1.14]);
  });

  // --- Feindliche Schleuder ---
  bild("wagen", -1.1, 0.1, 1.1, 1.75, (c) => {
    strich(c, TINTE, 0.17, [-0.6, 0.5, 0.05, 1.6, 0.6, 0.5]); strich(c, F.holz, 0.1, [-0.6, 0.5, 0.05, 1.6, 0.6, 0.5]);
    eck(c, F.holzD, [-1.02, 0.36, -1.02, 0.6, 1.02, 0.6, 1.02, 0.36], 0.06); hell(c, [-0.9, 0.54, 0.9, 0.54], 0.025, false);
    kreis(c, F.zinnober, 0.05, 1.56, 0.1, 0.1, 0.045);
  });
  bild("loeffel", -1.45, -0.28, 0.72, 0.28, (c) => {
    strich(c, TINTE, 0.15, [0.5, 0, -1.1, 0]); strich(c, F.ocker, 0.085, [0.5, 0, -1.1, 0]);
    form(c, F.holzD, [-1.0, 0.1, -1.1, 0.2, -1.38, 0.18, -1.42, -0.02, -1.3, -0.12, -1.06, -0.1], 0.05);
    eck(c, F.grauD, [0.42, -0.22, 0.42, 0.22, 0.68, 0.22, 0.68, -0.22], 0.05);
  });
  bild("glutstein", -0.52, -0.52, 0.52, 0.52, (c) => {
    // Fremde Steine brennen: Man soll sie von Weitem kommen sehen.
    for (let i = 0; i < 9; i += 1) { const w = i / 9 * TAU; form(c, i % 2 ? F.zinnober : "#ee7a2c", [Math.cos(w - 0.3) * 0.28, Math.sin(w - 0.3) * 0.28, Math.cos(w) * 0.5, Math.sin(w) * 0.5, Math.cos(w + 0.3) * 0.28, Math.sin(w + 0.3) * 0.28], 0.03); }
    kreis(c, F.schwarz, 0, 0, 0.3, 0.3, 0.05); kreis(c, "#ee7a2c", 0.04, -0.03, 0.12, 0.09, 0); hell(c, [-0.18, 0.1, -0.05, 0.2], 0.04);
  });

  // --- Storch mit Bombe ---
  bild("storch", -1.55, -0.62, 1.3, 0.62, (c) => {
    strich(c, TINTE, 0.09, [0.5, -0.05, 0.9, -0.2, 1.24, -0.3], true); strich(c, F.zinnober, 0.045, [0.5, -0.05, 0.9, -0.2, 1.24, -0.3], true); strich(c, TINTE, 0.09, [0.5, 0.0, 0.95, -0.08, 1.26, -0.14], true); strich(c, F.zinnober, 0.045, [0.5, 0.0, 0.95, -0.08, 1.26, -0.14], true);
    form(c, F.weiss, [0.85, 0.02, 0.5, 0.24, 0.0, 0.26, -0.4, 0.16, -0.66, 0.24, -0.92, 0.44, -1.1, 0.38, -1.08, 0.2, -0.84, 0.12, -0.6, -0.06, -0.2, -0.24, 0.4, -0.2], 0.055);
    form(c, F.schwarz, [0.5, 0.2, 0.96, 0.12, 1.02, -0.02, 0.6, -0.04], 0.04);
    eck(c, F.zinnober, [-1.08, 0.34, -1.5, 0.1, -1.06, 0.22], 0.04); kreis(c, TINTE, -0.96, 0.33, 0.032, 0.032, 0);
    dunkel(c, [-0.2, 0.05, 0.1, -0.06, 0.4, 0.02], 0.03); hell(c, [-0.3, 0.12, 0.1, 0.18], 0.04);
  });
  bild("fluegel", -0.32, -0.12, 1.05, 1.32, (c) => {
    form(c, F.weiss, [-0.2, 0, 0.0, 0.5, 0.3, 0.95, 0.72, 1.22, 0.62, 0.8, 0.5, 0.3, 0.34, -0.02, 0.05, -0.06], 0.05);
    for (let i = 0; i < 5; i += 1) form(c, F.schwarz, [0.26 + i * 0.05, 0.86 - i * 0.16, 0.72 + i * 0.03, 1.26 - i * 0.2, 0.98 - i * 0.04, 1.08 - i * 0.21, 0.42 + i * 0.03, 0.62 - i * 0.12], 0.035);
    dunkel(c, [0.0, 0.1, 0.24, 0.62]);
  });
  bild("affe", -0.42, -0.3, 0.52, 0.86, (c) => {
    strich(c, TINTE, 0.09, [0.2, -0.1, 0.42, 0.05, 0.4, 0.36, 0.28, 0.4], true); strich(c, F.fellD, 0.045, [0.2, -0.1, 0.42, 0.05, 0.4, 0.36, 0.28, 0.4], true);
    form(c, F.fellD, [-0.2, -0.2, -0.16, 0.2, 0.0, 0.36, 0.18, 0.24, 0.24, -0.1, 0.1, -0.26], 0.05); form(c, F.gruen, [-0.18, 0.0, -0.14, 0.24, 0.02, 0.36, 0.17, 0.24, 0.2, 0.02], 0.045);
    kreis(c, F.fellD, -0.03, 0.54, 0.2, 0.19, 0.05); kreis(c, F.fellD, 0.17, 0.56, 0.07, 0.07, 0.04); form(c, F.haut, [-0.2, 0.54, -0.1, 0.62, 0.02, 0.56, 0.0, 0.42, -0.18, 0.4], 0.03);
    kreis(c, TINTE, -0.1, 0.55, 0.026, 0.03, 0); strich(c, TINTE, 0.025, [-0.18, 0.45, -0.08, 0.43]);
    eck(c, F.zinnober, [-0.16, 0.68, -0.02, 0.84, 0.14, 0.7], 0.04); kreis(c, GOLD, -0.02, 0.83, 0.04, 0.04, 0.02);
  });
  bild("bombe", -0.4, -0.42, 0.42, 0.6, (c) => { kreis(c, F.schwarz, 0, 0, 0.33, 0.33, 0.05); eck(c, F.grauD, [-0.1, 0.28, -0.08, 0.4, 0.1, 0.4, 0.12, 0.28], 0.04); strich(c, F.ocker, 0.05, [0, 0.4, 0.08, 0.5, 0.2, 0.52], true); hell(c, [-0.2, 0.08, -0.1, 0.2], 0.06); });
  bild("funke", -0.3, -0.3, 0.3, 0.3, (c) => { c.beginPath(); for (let i = 0; i < 16; i += 1) { const w = i / 16 * TAU, r = i % 2 ? 0.1 : 0.27; c.lineTo(Math.cos(w) * r, Math.sin(w) * r); } c.closePath(); c.fillStyle = "#ffd98a"; c.fill(); rand(c, 0.03, F.zinnober); });

  // --- Rammbock ---
  bild("balken", -2.35, -0.36, 1.5, 0.36, (c) => {
    strich(c, TINTE, 0.32, [-1.6, 0, 1.4, 0]); strich(c, F.holz, 0.24, [-1.6, 0, 1.4, 0]); for (const x of [-1.2, -0.4, 0.4, 1.1]) { strich(c, TINTE, 0.05, [x, -0.14, x, 0.14]); }
    form(c, GOLD, [-1.55, 0.22, -1.85, 0.3, -2.2, 0.12, -2.3, -0.06, -2.12, -0.2, -1.8, -0.14, -1.55, -0.2], 0.06);
    strich(c, TINTE, 0.13, [-1.72, 0.2, -1.5, 0.3, -1.44, 0.08, -1.62, -0.02, -1.72, 0.08], true); strich(c, F.ocker, 0.07, [-1.72, 0.2, -1.5, 0.3, -1.44, 0.08, -1.62, -0.02, -1.72, 0.08], true);
    kreis(c, TINTE, -1.96, 0.1, 0.035, 0.035, 0); strich(c, TINTE, 0.03, [-2.26, -0.04, -2.12, -0.06]);
  });
  const daecher = (c, kaputt) => {
    strich(c, TINTE, 0.14, [-1.3, 0.4, -1.3, 1.5]); strich(c, F.holz, 0.08, [-1.3, 0.4, -1.3, 1.5]); strich(c, TINTE, 0.14, [1.3, 0.4, 1.3, 1.5]); strich(c, F.holz, 0.08, [1.3, 0.4, 1.3, 1.5]);
    eck(c, F.holzD, [-1.55, 0.36, -1.55, 0.56, 1.55, 0.56, 1.55, 0.36], 0.06);
    if (kaputt) {
      eck(c, F.lapis, [-1.72, 1.4, -1.3, 1.9, -0.9, 1.7, -0.7, 2.0, -0.4, 1.62, -0.5, 1.36], 0.06); eck(c, F.lapis, [0.3, 1.38, 0.5, 1.76, 0.8, 1.6, 1.1, 2.1, 1.44, 1.86, 1.72, 1.4], 0.06);
      strich(c, TINTE, 0.08, [-0.3, 1.4, 0.1, 1.9]); strich(c, F.ocker, 0.04, [-0.3, 1.4, 0.1, 1.9]);
      return;
    }
    eck(c, F.lapis, [-1.76, 1.38, -1.3, 2.26, 1.3, 2.26, 1.76, 1.38], 0.07);
    c.save(); eckig(c, [-1.76, 1.38, -1.3, 2.26, 1.3, 2.26, 1.76, 1.38]); c.clip();
    for (let j = 0; j < 4; j += 1) for (let i = -6; i < 7; i += 1) { c.beginPath(); c.arc(i * 0.3 + (j % 2) * 0.15, 1.62 + j * 0.22, 0.15, Math.PI, TAU); c.strokeStyle = "rgba(240,244,255,.55)"; c.lineWidth = 0.03; c.stroke(); }
    c.restore(); strich(c, TINTE, 0.12, [-1.34, 2.26, 1.34, 2.26]); strich(c, GOLD, 0.065, [-1.34, 2.26, 1.34, 2.26]);
  };
  bild("dach", -1.85, 0.25, 1.85, 2.4, (c) => daecher(c, false));
  bild("dach-kaputt", -1.85, 0.25, 1.85, 2.4, (c) => daecher(c, true));

  // --- Drache ---
  bild("drachenkopf", -1.35, -0.62, 0.5, 0.92, (c) => {
    form(c, F.gruenL, [0.1, 0.3, 0.34, 0.86, 0.1, 0.72, -0.08, 0.4], 0.045); form(c, F.gruenL, [-0.12, 0.34, -0.02, 0.8, -0.24, 0.62, -0.3, 0.36], 0.045);
    form(c, F.gruen, [0.4, -0.3, 0.42, 0.2, 0.1, 0.44, -0.4, 0.4, -0.86, 0.34, -1.24, 0.3, -1.3, 0.12, -1.0, 0.04, -0.5, 0.0, -0.3, -0.12, 0.05, -0.36], 0.06);
    form(c, F.gruen, [0.1, -0.3, -0.3, -0.16, -0.76, -0.2, -1.06, -0.34, -1.0, -0.48, -0.5, -0.46, 0.0, -0.5], 0.055);
    form(c, F.zinnober, [-0.3, -0.12, -0.66, -0.06, -1.0, -0.1, -0.9, -0.18, -0.5, -0.2], 0.03);
    for (let i = 0; i < 5; i += 1) { const x = -1.12 + i * 0.16; eck(c, F.weiss, [x, 0.08 - i * 0.012, x + 0.05, -0.06, x + 0.1, 0.07 - i * 0.012], 0.025); }
    kreis(c, F.weiss, -0.24, 0.25, 0.1, 0.085, 0.045); kreis(c, F.zinnober, -0.27, 0.24, 0.045, 0.06, 0.02); strich(c, TINTE, 0.06, [-0.42, 0.36, -0.12, 0.42], true);
    kreis(c, TINTE, -1.18, 0.23, 0.03, 0.025, 0); for (let i = 0; i < 4; i += 1) kreis(c, GOLD, 0.02 + i * 0.09, 0.14 - i * 0.1, 0.045, 0.045, 0.02);
    hell(c, [-1.0, 0.24, -0.5, 0.28], 0.035);
  });
  bild("hals", -0.42, -0.42, 0.42, 0.52, (c) => { eck(c, F.zinnober, [-0.12, 0.3, 0.04, 0.5, 0.18, 0.28], 0.035); kreis(c, F.gruen, 0, 0, 0.35, 0.33, 0.055); form(c, F.ocker, [-0.3, -0.1, -0.1, -0.02, 0.14, -0.12, 0.16, -0.28, -0.06, -0.33, -0.26, -0.24], 0.03); kreis(c, GOLD, 0.1, 0.1, 0.05, 0.05, 0.02); hell(c, [-0.18, 0.16, 0, 0.24], 0.035); });
  bild("rumpf", -1.35, -1.25, 1.35, 1.0, (c) => {
    for (const x of [-0.6, 0.5]) { form(c, F.gruen, [x - 0.2, -0.3, x + 0.24, -0.3, x + 0.2, -0.76, x + 0.06, -1.0, x - 0.28, -1.0, x - 0.06, -0.82, x - 0.2, -0.6], 0.05); for (let i = 0; i < 3; i += 1) eck(c, F.weiss, [x - 0.28 + i * 0.13, -0.98, x - 0.34 + i * 0.13, -1.18, x - 0.18 + i * 0.13, -1.0], 0.025); }
    for (let i = 0; i < 6; i += 1) eck(c, F.zinnober, [-0.86 + i * 0.32, 0.5 + 0.12 * Math.sin(i * 0.6), -0.7 + i * 0.32, 0.92 - Math.abs(i - 2.5) * 0.07, -0.58 + i * 0.32, 0.5 + 0.1 * Math.sin(i * 0.6)], 0.04);
    form(c, F.gruen, [-1.22, 0.1, -0.86, 0.56, -0.2, 0.68, 0.5, 0.6, 1.22, 0.2, 1.1, -0.26, 0.4, -0.56, -0.5, -0.56, -1.1, -0.3], 0.065);
    form(c, F.ocker, [-1.1, -0.1, -0.5, -0.24, 0.3, -0.26, 0.86, -0.22, 0.4, -0.5, -0.5, -0.5, -1.0, -0.3], 0.04); for (let i = 0; i < 6; i += 1) dunkel(c, [-0.8 + i * 0.27, -0.22, -0.76 + i * 0.27, -0.48], 0.03);
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 7; i += 1) kreis(c, GOLD, -0.84 + i * 0.27 + (j % 2) * 0.13, 0.02 + j * 0.18, 0.05, 0.05, 0.02);
    hell(c, [-0.8, 0.46, -0.2, 0.58, 0.4, 0.52], 0.04);
  });
  bild("drachenfluegel", -0.35, -0.25, 2.35, 2.25, (c) => {
    form(c, F.zinnober, [-0.1, 0, 0.1, 0.9, 0.5, 1.7, 1.1, 2.12, 1.5, 1.5, 1.7, 1.55, 1.96, 1.0, 2.2, 0.96, 2.0, 0.36, 1.5, 0.3, 1.2, 0.02, 0.7, 0.2, 0.4, -0.08], 0.06);
    for (const p of [[0, 0.02, 0.5, 0.9, 1.08, 2.02], [0, 0.02, 0.8, 0.8, 1.68, 1.5], [0, 0.02, 0.9, 0.5, 2.12, 0.94]]) { strich(c, TINTE, 0.12, p, true); strich(c, F.gruen, 0.07, p, true); }
    for (let i = 0; i < 6; i += 1) kreis(c, GOLD, 0.55 + (i % 3) * 0.42, 0.46 + Math.floor(i / 3) * 0.5 + (i % 3) * 0.13, 0.06, 0.06, 0.02);
  });
  bild("schwanz", -0.2, -0.36, 0.95, 0.36, (c) => { form(c, F.gruen, [-0.1, 0.16, 0.4, 0.1, 0.62, 0.04, 0.62, -0.04, 0.4, -0.1, -0.1, -0.18], 0.05); form(c, F.zinnober, [0.5, 0, 0.66, 0.3, 0.92, 0, 0.66, -0.3], 0.045); });
  bild("flamme", -0.42, -0.1, 0.42, 1.05, (c) => { form(c, F.zinnober, [-0.34, 0, -0.38, 0.36, -0.16, 0.56, -0.18, 0.98, 0.1, 0.7, 0.14, 0.86, 0.36, 0.44, 0.34, 0.04, 0, -0.08], 0.04); form(c, "#ee8a34", [-0.22, 0.02, -0.22, 0.3, -0.04, 0.46, 0.0, 0.7, 0.14, 0.44, 0.22, 0.26, 0.2, 0.02], 0); form(c, "#ffdf9a", [-0.1, 0.02, -0.1, 0.2, 0.02, 0.36, 0.1, 0.18, 0.08, 0.02], 0); });

  // --- Die Burg: was sich bewegt ---
  bild("arm-gross", -1.95, -0.3, 1.1, 0.3, (c) => {
    // Der Wurfarm, von der Achse nach links (lang) und rechts (kurz).
    eck(c, F.holz, [-1.86, 0.06, -1.86, -0.06, 0, -0.15, 0.95, -0.15, 0.95, 0.15, 0, 0.15], 0.06);
    for (const x of [-1.5, -1.1, -0.7, -0.3, 0.4, 0.7]) { strich(c, TINTE, 0.1, [x, -0.13, x, 0.13]); strich(c, F.weiss, 0.05, [x, -0.12, x, 0.12]); }
    hell(c, [-1.7, 0.03, 0.2, 0.08], 0.03, false); kreis(c, GOLD, 0, 0, 0.13, 0.13, 0.05); kreis(c, TINTE, 0, 0, 0.04, 0.04, 0);
  });
  bild("gewicht", -0.6, -1.08, 0.6, 0.1, (c) => {
    strich(c, TINTE, 0.07, [0, 0, -0.32, -0.36]); strich(c, TINTE, 0.07, [0, 0, 0.32, -0.36]);
    eck(c, F.zinnober, [-0.48, -0.32, -0.4, -1.0, 0.4, -1.0, 0.48, -0.32], 0.065); strich(c, GOLD, 0.07, [-0.4, -0.5, 0.4, -0.5]); strich(c, GOLD, 0.07, [-0.36, -0.84, 0.36, -0.84]); kreis(c, GOLD, 0, -0.67, 0.08, 0.08, 0.03);
    form(c, F.grau, [-0.4, -0.3, -0.28, -0.16, -0.05, -0.22, 0.18, -0.12, 0.4, -0.3], 0.045);
  });
  bild("bock", -1.35, 0, 1.35, 2.1, (c) => {
    // Das Gestell: zwei Beine, Streben, die Wippe.
    for (const [f, b] of [[TINTE, 0.24], [F.holz, 0.16]]) { strich(c, f, b, [-0.95, 0.06, 0, 1.66, 0.95, 0.06]); strich(c, f, b * 0.7, [-0.55, 0.72, 0.55, 0.72]); strich(c, f, b, [-1.22, 0.08, 1.22, 0.08]); }
    kreis(c, F.zinnober, 0, 1.66, 0.17, 0.17, 0.05); hell(c, [-0.82, 0.3, -0.12, 1.46], 0.03, false);
  });
  bild("schlinge", -0.3, -0.16, 0.3, 0.2, (c) => { form(c, F.fellD, [-0.26, 0.12, -0.2, -0.1, 0, -0.14, 0.2, -0.1, 0.26, 0.12, 0, 0.0], 0.045); });
  bild("glocke", -0.5, -0.78, 0.5, 0.14, (c) => {
    kreis(c, TINTE, 0, -0.66, 0.08, 0.08, 0.02);
    form(c, GOLD, [-0.1, 0.04, -0.24, -0.1, -0.28, -0.36, -0.46, -0.58, -0.4, -0.64, 0, -0.62, 0.4, -0.64, 0.46, -0.58, 0.28, -0.36, 0.24, -0.1, 0.1, 0.04], 0.055);
    strich(c, TINTE, 0.03, [-0.3, -0.48, 0.3, -0.48]); hell(c, [-0.14, -0.1, -0.18, -0.36], 0.05);
  });
  bild("knecht", -0.34, -0.02, 0.36, 1.12, (c) => {
    form(c, F.lapis, [-0.18, 0.06, -0.16, 0.5, -0.06, 0.74, 0.1, 0.74, 0.18, 0.5, 0.22, 0.06], 0.045); strich(c, TINTE, 0.07, [-0.08, 0.08, -0.12, 0.0]); strich(c, TINTE, 0.07, [0.1, 0.08, 0.1, 0.0]);
    form(c, F.haut, [-0.14, 0.78, -0.12, 0.94, 0.06, 0.98, 0.14, 0.84, 0.02, 0.7], 0.04); form(c, F.zinnober, [-0.12, 0.9, 0.02, 1.08, 0.2, 0.96, 0.32, 0.7, 0.14, 0.72, 0.08, 0.86], 0.04); kreis(c, TINTE, -0.07, 0.86, 0.018, 0.018, 0);
    strich(c, TINTE, 0.1, [0.02, 0.6, -0.26, 0.52]); strich(c, F.lapisL, 0.055, [0.02, 0.6, -0.26, 0.52]);
  });
  const quader = (c, x0, y0, x1, y1, f, l, saat = 1) => {
    // Mauerwerk: Lagen von Quadern in zwei Tönen, mit Tinte gefugt.
    c.fillStyle = f; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    let n = saat * 7;
    for (let y = y0, j = 0; y < y1 - 0.02; y += 0.27, j += 1) for (let x = x0 - (j % 2) * 0.22; x < x1; x += 0.44) {
      n = (n * 73 + 19) % 101;
      const a = Math.max(x0, x), b = Math.min(x1, x + 0.44), h = Math.min(0.27, y1 - y);
      if (n % 3 === 0 && b > a) { c.fillStyle = l; c.fillRect(a, y, b - a, h); }
      if (b - a > 0.06) { c.strokeStyle = "rgba(43,26,16,.42)"; c.lineWidth = 0.022; c.strokeRect(a, y, b - a, h); }
    }
  };
  bild("mauer", -0.62, -0.1, 0.62, 2.55, (c) => {
    quader(c, -0.42, 0, 0.42, 1.8, "#d9c3b4", "#ecdccb", 3); eckig(c, [-0.42, 0, -0.42, 1.8, 0.42, 1.8, 0.42, 0], true); rand(c, 0.07);
    eck(c, "#ecdccb", [-0.54, 1.72, -0.54, 2.3, -0.28, 2.3, -0.28, 2.06, -0.13, 2.06, -0.13, 2.3, 0.13, 2.3, 0.13, 2.06, 0.28, 2.06, 0.28, 2.3, 0.54, 2.3, 0.54, 1.72], 0.065);
    strich(c, F.zinnober, 0.06, [-0.46, 1.86, 0.46, 1.86]); form(c, "#3a2418", [-0.08, 0.9, -0.08, 1.24, 0, 1.36, 0.08, 1.24, 0.08, 0.9], 0.03);
    form(c, F.gruen, [-0.6, -0.04, -0.52, 0.14, -0.4, 0.04, -0.26, 0.16, -0.12, -0.04], 0.035); form(c, F.gruen, [0.18, -0.04, 0.32, 0.18, 0.44, 0.04, 0.58, 0.12, 0.6, -0.04], 0.035);
  });
  bild("truemmer", -1.1, -0.1, 1.1, 0.72, (c) => {
    for (const [x, y, w, h, r] of [[-0.8, 0, 0.42, 0.26, 0.1], [-0.36, 0, 0.44, 0.3, -0.14], [0.1, 0, 0.42, 0.28, 0.08], [0.55, 0, 0.42, 0.26, -0.1], [-0.55, 0.26, 0.4, 0.24, 0.3], [-0.05, 0.28, 0.42, 0.24, -0.22], [0.34, 0.25, 0.36, 0.22, 0.2]]) { c.save(); c.translate(x, y); c.rotate(r); eck(c, (x * 10) % 2 > 0 ? "#ecdccb" : "#d9c3b4", [0, 0, w, 0, w, h, 0, h], 0.05); c.restore(); }
  });
  bild("brocken", -0.28, -0.2, 0.28, 0.2, (c) => { eck(c, "#ecdccb", [-0.22, -0.13, -0.2, 0.13, 0.22, 0.12, 0.2, -0.14], 0.05); });
  bild("tor", -0.12, -0.05, 1.32, 2.35, (c) => {
    // Das Tor, von der Seite gesehen und doch von vorn, wie es sich gehört.
    form(c, "#3a2418", [0.02, 0, 0.02, 1.3, 0.6, 2.2, 1.18, 1.3, 1.18, 0], 0.07);
    for (let i = 0; i < 4; i += 1) { strich(c, TINTE, 0.12, [0.2 + i * 0.27, 0.06, 0.2 + i * 0.27, 1.62 + (i === 1 || i === 2 ? 0.16 : 0)]); strich(c, F.holz, 0.07, [0.2 + i * 0.27, 0.06, 0.2 + i * 0.27, 1.62 + (i === 1 || i === 2 ? 0.16 : 0)]); }
    for (const y of [0.4, 0.85, 1.3]) { strich(c, TINTE, 0.1, [0.1, y, 1.1, y]); strich(c, F.grau, 0.055, [0.1, y, 1.1, y]); }
  });

  // --- Was fliegt ---
  bild("stein", -0.46, -0.46, 0.46, 0.46, (c) => {
    form(c, "#7d8aa0", [-0.4, 0.06, -0.3, 0.32, 0, 0.42, 0.3, 0.3, 0.42, 0.02, 0.3, -0.3, 0.02, -0.41, -0.3, -0.3], 0.07);
    form(c, "#b3c0d2", [-0.28, 0.1, -0.16, 0.28, 0.08, 0.3, 0.12, 0.12, -0.1, 0.04], 0); strich(c, TINTE, 0.035, [0.08, -0.05, 0.22, -0.14, 0.18, -0.26]); strich(c, TINTE, 0.03, [-0.2, -0.12, -0.08, -0.2]); hell(c, [-0.24, 0.18, -0.08, 0.3], 0.04);
  });
  bild("kuh", -1.25, -0.9, 1.15, 0.95, (c) => {
    strich(c, TINTE, 0.07, [0.9, 0.3, 1.08, 0.5, 1.02, 0.8], true);
    for (const x of [-0.5, -0.24, 0.42, 0.7]) form(c, F.weiss, [x - 0.1, -0.1, x + 0.12, -0.1, x + 0.1, -0.74, x + 0.02, -0.84, x - 0.12, -0.82, x - 0.08, -0.7], 0.05);
    form(c, F.weiss, [-0.66, 0.3, -0.3, 0.5, 0.4, 0.48, 0.94, 0.4, 0.98, 0.0, 0.8, -0.3, 0.1, -0.38, -0.5, -0.32, -0.7, 0.0], 0.065);
    form(c, F.zinnober, [-0.2, 0.46, 0.2, 0.5, 0.26, 0.16, 0.0, 0.0, -0.26, 0.16], 0.03); form(c, F.zinnober, [0.5, 0.44, 0.94, 0.36, 0.9, 0.04, 0.6, 0.0], 0.03); form(c, F.zinnober, [-0.1, -0.2, 0.24, -0.16, 0.2, -0.36, -0.1, -0.36], 0.03);
    form(c, F.rosa, [0.1, -0.3, 0.4, -0.3, 0.34, -0.52, 0.16, -0.52], 0.04);
    form(c, F.weiss, [-0.6, 0.34, -0.62, 0.62, -0.84, 0.66, -1.12, 0.4, -1.16, 0.18, -0.96, 0.08, -0.7, 0.14], 0.06); form(c, F.rosa, [-1.18, 0.3, -1.02, 0.34, -0.94, 0.16, -1.06, 0.06, -1.2, 0.14], 0.04); kreis(c, F.weiss, -0.86, 0.46, 0.09, 0.1, 0.035); kreis(c, TINTE, -0.87, 0.46, 0.035, 0.04, 0);
    strich(c, TINTE, 0.09, [-0.7, 0.64, -0.62, 0.86, -0.74, 0.92], true); form(c, F.zinnober, [-0.6, 0.52, -0.38, 0.62, -0.42, 0.44], 0.04); kreis(c, GOLD, -0.62, 0.02, 0.12, 0.12, 0.04);
  });
  bild("fass", -0.52, -0.52, 0.52, 0.52, (c) => {
    form(c, F.ocker, [-0.34, 0.4, 0.34, 0.4, 0.46, 0.0, 0.34, -0.4, -0.34, -0.4, -0.46, 0.0], 0.06); for (const x of [-0.18, 0, 0.18]) dunkel(c, [x, 0.4, x * 1.3, 0, x, -0.4], 0.03);
    for (const y of [0.22, -0.22]) { strich(c, TINTE, 0.12, [-0.41, y, 0.41, y]); strich(c, F.grau, 0.06, [-0.41, y, 0.41, y]); } kreis(c, "#3a2418", 0, 0, 0.09, 0.09, 0.03);
  });
  bild("pech", -0.52, -0.5, 0.52, 0.66, (c) => { form(c, F.zinnober, [-0.2, 0.3, -0.22, 0.5, 0, 0.64, 0.12, 0.5, 0.22, 0.56, 0.24, 0.3], 0.03); form(c, F.schwarz, [-0.36, 0.3, -0.46, 0, -0.3, -0.34, 0.3, -0.34, 0.46, 0, 0.36, 0.3], 0.06); strich(c, TINTE, 0.12, [-0.38, 0.3, 0.38, 0.3]); strich(c, "#ee7a2c", 0.06, [-0.34, 0.3, 0.34, 0.3]); hell(c, [-0.3, 0.1, -0.28, -0.1], 0.05); });
  bild("biene", -0.2, -0.16, 0.2, 0.2, (c) => { kreis(c, "rgba(248,242,226,.9)", 0.02, 0.1, 0.07, 0.09, 0.02); form(c, "#e9b64a", [-0.15, 0, -0.06, 0.08, 0.1, 0.06, 0.16, 0, 0.1, -0.07, -0.06, -0.08], 0.03); strich(c, TINTE, 0.03, [-0.02, -0.06, -0.02, 0.06]); strich(c, TINTE, 0.03, [0.07, -0.05, 0.07, 0.05]); });
  // --- Wirkung ---
  bild("wolke", -0.62, -0.42, 0.62, 0.52, (c) => {
    // Staub, wie ihn die Mönche malten: eingerollte Kringel.
    form(c, "#efe1c3", [-0.5, -0.2, -0.56, 0.1, -0.3, 0.2, -0.2, 0.42, 0.12, 0.44, 0.24, 0.22, 0.52, 0.16, 0.54, -0.18, 0.2, -0.3, -0.24, -0.32], 0.05);
    strich(c, TINTE, 0.035, [-0.34, 0.0, -0.2, 0.1, -0.12, -0.02, -0.22, -0.1, -0.28, -0.04], true); strich(c, TINTE, 0.035, [0.0, 0.12, 0.12, 0.26, 0.24, 0.14, 0.14, 0.04, 0.08, 0.1], true); strich(c, TINTE, 0.035, [0.16, -0.12, 0.3, -0.02, 0.42, -0.1, 0.32, -0.18], true);
  });
  bild("krater", -1.0, -0.3, 1.0, 0.34, (c) => {
    c.fillStyle = "rgba(43,26,16,.82)"; weich(c, [-0.6, 0.02, -0.4, 0.13, -0.1, 0.1, 0.2, 0.15, 0.5, 0.08, 0.66, -0.02, 0.4, -0.12, 0.05, -0.1, -0.3, -0.15]); c.fill();
    for (const [x, y, r] of [[-0.84, 0.05, 0.05], [-0.72, -0.12, 0.035], [0.82, 0.04, 0.05], [0.74, -0.14, 0.04], [0.92, 0.16, 0.03], [-0.5, 0.24, 0.035], [0.3, 0.27, 0.04], [-0.1, -0.24, 0.03], [-0.93, 0.18, 0.025]]) { c.beginPath(); c.ellipse(x, y, r * 1.5, r, 0, 0, TAU); c.fill(); }
    for (const [a, b, d, e] of [[-0.5, 0.06, -0.8, 0.2], [0.5, 0.06, 0.8, 0.22], [0.1, 0.12, 0.16, 0.3]]) strich(c, "rgba(43,26,16,.8)", 0.035, [a, b, d, e]);
  });
  bild("tropfen", -0.12, -0.12, 0.12, 0.12, (c) => { c.fillStyle = TINTE; c.beginPath(); c.arc(0, 0, 0.09, 0, TAU); c.fill(); });
  bild("splitter", -0.3, -0.1, 0.3, 0.1, (c) => { eck(c, F.ocker, [-0.26, 0.0, -0.1, 0.06, 0.26, 0.03, 0.14, -0.05, -0.12, -0.05], 0.03); });
  bild("stern", -0.62, -0.62, 0.62, 0.62, (c) => { c.beginPath(); for (let i = 0; i < 24; i += 1) { const w = i / 24 * TAU, r = i % 2 ? 0.26 : i % 4 ? 0.44 : 0.58; c.lineTo(Math.cos(w) * r, Math.sin(w) * r); } c.closePath(); c.fillStyle = F.weiss; c.fill(); rand(c, 0.045, F.zinnober); });
  bild("schweif", 0, -0.32, 3.2, 0.32, (c) => { const v = c.createLinearGradient(0, 0, 3.2, 0); v.addColorStop(0, "rgba(43,26,16,.55)"); v.addColorStop(1, "rgba(43,26,16,0)"); c.strokeStyle = v; c.lineCap = "round"; for (const [y, b, l] of [[0, 0.1, 3.1], [0.17, 0.05, 2.2], [-0.17, 0.05, 2.5]]) { c.lineWidth = b; c.beginPath(); c.moveTo(0.1, y); c.lineTo(l, y); c.stroke(); } });
  bild("feuerschweif", 0, -0.32, 2.6, 0.32, (c) => { const v = c.createLinearGradient(0, 0, 2.6, 0); v.addColorStop(0, "rgba(214,60,24,.95)"); v.addColorStop(0.5, "rgba(238,122,44,.6)"); v.addColorStop(1, "rgba(238,122,44,0)"); c.fillStyle = v; c.beginPath(); c.moveTo(0, 0.28); c.lineTo(2.6, 0); c.lineTo(0, -0.28); c.closePath(); c.fill(); });
  bild("punkt", -0.12, -0.12, 0.12, 0.12, (c) => { c.fillStyle = F.weiss; c.beginPath(); c.arc(0, 0, 0.08, 0, TAU); c.fill(); rand(c, 0.03); });
  bild("tinte", 0, -0.5, 1, 0.5, (c) => { c.fillStyle = TINTE; c.fillRect(-0.2, -0.7, 1.4, 1.4); }, 0.12);
  bild("seil", 0, -0.5, 1, 0.5, (c) => { c.fillStyle = "#5a3a22"; c.fillRect(-0.2, -0.7, 1.4, 1.4); }, 0.12);
  bild("schatten", -1, -0.16, 1, 0.16, (c) => { c.save(); c.scale(1, 0.15); const v = c.createRadialGradient(0, 0, 0.1, 0, 0, 1); v.addColorStop(0, "rgba(30,16,10,.42)"); v.addColorStop(1, "rgba(30,16,10,0)"); c.fillStyle = v; c.fillRect(-1, -1, 2, 2); c.restore(); });
  bild("falz", 0, 0, 1, 1, (c) => { const v = c.createLinearGradient(0, 0, 1, 0); v.addColorStop(0, "rgba(20,10,4,.55)"); v.addColorStop(1, "rgba(20,10,4,0)"); c.fillStyle = v; c.fillRect(0, 0, 1, 1); });
  for (let i = 0; i < 3; i += 1) bild(`blatt-${i}`, -0.42, -0.1, 0.42, 0.72, (c) => {
    // Rankenblatt: Lapis, Zinnober oder Gold.
    const f = [F.lapis, F.zinnober, GOLD][i];
    form(c, f, [0, 0, -0.16, 0.14, -0.36, 0.16, -0.24, 0.3, -0.34, 0.46, -0.14, 0.46, 0, 0.68, 0.14, 0.46, 0.34, 0.46, 0.24, 0.3, 0.36, 0.16, 0.16, 0.14], 0.045);
    if (i < 2) { hell(c, [0, 0.08, 0, 0.5], 0.03); hell(c, [0, 0.24, -0.18, 0.34], 0.022); hell(c, [0, 0.24, 0.18, 0.34], 0.022); } else { strich(c, TINTE, 0.025, [0, 0.06, 0, 0.5]); }
  });
  bild("stiel", 0, -0.5, 1, 0.5, (c) => { c.fillStyle = "#3f7d48"; c.fillRect(-0.2, -0.7, 1.4, 1.4); }, 0.12);
  bild("ring", -1.3, -1.3, 1.3, 1.3, (c) => {
    // Mit roter Tinte eingekreist: daran lag es.
    for (const [f, b] of [[F.weiss, 0.2], [F.zinnober, 0.11]]) { c.beginPath(); for (let i = 0; i <= 60; i += 1) { const w = 0.6 + i / 60 * 7.1, r = 1.02 + 0.09 * Math.sin(i * 0.11) - i * 0.0016; c.lineTo(Math.cos(w) * r, Math.sin(w) * r * 0.96); } c.strokeStyle = f; c.lineWidth = b; c.lineCap = "round"; c.stroke(); }
  }, 0.8);
  bild("glut", -1, -1, 1, 1, (c) => { const v = c.createRadialGradient(0, 0, 0.05, 0, 0, 1); v.addColorStop(0, "rgba(255,196,110,.85)"); v.addColorStop(0.4, "rgba(240,120,40,.4)"); v.addColorStop(1, "rgba(240,90,20,0)"); c.fillStyle = v; c.fillRect(-1, -1, 2, 2); }, 0.5);
  bild("fahne", -0.08, -0.04, 1.3, 1.9, (c) => { strich(c, TINTE, 0.09, [0, 0, 0, 1.8]); form(c, F.weiss, [0.04, 1.76, 0.5, 1.84, 1.22, 1.66, 1.1, 1.3, 1.24, 0.98, 0.5, 1.1, 0.04, 0.98], 0.05); form(c, F.fell, [0.5, 1.2, 0.42, 1.42, 0.5, 1.68, 0.58, 1.45, 0.66, 1.45, 0.76, 1.66, 0.82, 1.42, 0.76, 1.2], 0.035); kreis(c, TINTE, 0.56, 1.33, 0.025, 0.03, 0); kreis(c, TINTE, 0.69, 1.33, 0.025, 0.03, 0); });
  bild("beere", -0.12, -0.12, 0.12, 0.12, (c) => { kreis(c, GOLD, 0, 0, 0.085, 0.085, 0.03); });

  // --- Zahlen und Überschriften ---
  const ZIFFER = "+0123456789";
  for (const z of ZIFFER) bild(`z${z}`, -0.42, -0.14, 0.42, 0.98, (c) => {
    c.save(); c.scale(1, -1); c.font = "900 1.12px Georgia, 'Times New Roman', serif"; c.textAlign = "center"; c.lineJoin = "round";
    c.strokeStyle = F.weiss; c.lineWidth = 0.2; c.strokeText(z, 0, 0); c.strokeStyle = TINTE; c.lineWidth = 0.09; c.strokeText(z, 0, 0); c.fillStyle = F.zinnober; c.fillText(z, 0, 0); c.restore();
  });
  // Was neu ist, steht als Rubrik im Bild: Name und Rat.
  const RUBRIK = {
    hase: ["Die Hasen", ""], schnecke: ["Die Schnecke", "Flach prallt ab: von oben!"], leiter: ["Die Leiter", "Sie rennen!"], turm: ["Der Turm", "Oben treffen, dann kippt er"],
    kroete: ["Die Schildkröte", "Flach unten durch!"], schleuder: ["Die Schleuder", "Sie schiesst zurück"], storch: ["Der Storch", "Er bringt eine Bombe"], ramme: ["Der Rammbock", "Mehrmals treffen!"], drache: ["Der Drache", "Vier Treffer: +10"],
    hopp: ["Sie hüpfen!", "Zweimal derselbe Wurf!"],
  };
  for (const [k, [name, rat]] of Object.entries(RUBRIK)) bild(`rubrik-${k}`, -4.6, -1.2, 4.6, 1.75, (c) => {
    // Ein Schriftband aus Pergament, darauf die Rubrik.
    const h = 0.86, b = schriftBreite(name) * h, w = Math.max(b * 0.5 + 0.5, rat.length * 0.128 + 0.35), u = rat ? -0.92 : -0.28;
    eck(c, "#cdb488", [-w - 0.1, u + 0.2, -w - 0.62, u + 0.08, -w - 0.42, 0.55, -w - 0.62, 1.2, -w - 0.1, 1.28], 0.05); eck(c, "#cdb488", [w + 0.1, u + 0.2, w + 0.62, u + 0.08, w + 0.42, 0.55, w + 0.62, 1.2, w + 0.1, 1.28], 0.05);
    form(c, "#f6ead0", [-w - 0.2, u, -w - 0.2, 1.5, -w, 1.52, 0, 1.6, w, 1.52, w + 0.2, 1.5, w + 0.2, u, w, u - 0.02, 0, u + 0.06, -w, u - 0.02], 0.055);
    schreibe(c, name, -b / 2, 0.02, h, F.zinnober, 0.21);
    if (rat) { c.save(); c.scale(1, -1); c.font = "italic 700 0.5px Georgia, 'Times New Roman', serif"; c.textAlign = "center"; c.fillStyle = TINTE; c.fillText(rat, 0, 0.62); c.restore(); }
  }, 0.8);

  // ---------------------------------------------------------------------------
  // Der Bogen: alle Teile auf einer Leinwand
  // ---------------------------------------------------------------------------
  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  const ATLAS = { c: null, B: 2048, s: 0, fuer: 0 };
  function atlasBauen(massstab) {
    if (ATLAS.c && ATLAS.fuer === massstab && ATLAS.stil === goldStil) return false;
    ATLAS.fuer = massstab; ATLAS.stil = goldStil;
    const B = ATLAS.B, L = Object.values(BILD);
    // So gross, wie es auf 2048 × 2048 Platz hat – nie grösser als im Bild.
    let s = Math.min(massstab, 112);
    const packen = () => {
      let x = 2, y = 2, reihe = 0;
      for (const b of L.sort((p, q) => (q.y1 - q.y0) * q.k - (p.y1 - p.y0) * p.k)) {
        const w = Math.ceil((b.x1 - b.x0) * s * b.k) + 2, h = Math.ceil((b.y1 - b.y0) * s * b.k) + 2;
        if (x + w + 2 > B) { x = 2; y += reihe + 2; reihe = 0; }
        if (y + h + 2 > B || w + 4 > B) return false;
        b.px = x; b.py = y; b.pw = w; b.ph = h; x += w + 2; reihe = Math.max(reihe, h);
      }
      return true;
    };
    while (!packen()) s *= 0.94;
    ATLAS.s = s;
    const c = ATLAS.c = leinwand(B, B), g = c.getContext("2d");
    for (const b of L) {
      const m = s * b.k;
      g.save(); g.beginPath(); g.rect(b.px, b.py, b.pw, b.ph); g.clip();
      g.setTransform(m, 0, 0, -m, b.px + 1 - b.x0 * m, b.py + 1 + b.y1 * m);
      b.mal(g); g.restore();
      // Der Kasten in Ellen samt dem Rand von einem Bildpunkt.
      b.ex0 = b.x0 - 1 / m; b.ey1 = b.y1 + 1 / m; b.ex1 = b.ex0 + b.pw / m; b.ey0 = b.ey1 - b.ph / m;
      b.u0 = b.px / B; b.v0 = b.py / B; b.u1 = (b.px + b.pw) / B; b.v1 = (b.py + b.ph) / B;
    }
    return true;
  }

  // Der Stapel der Lagen: eine 2×3-Matrix je Ebene, von Ellen in Bildpunkte.
  const STAPEL = Array.from({ length: 12 }, () => new Float64Array(6));
  let tief = 0, M = STAPEL[0];
  function grund(a, b, c, d, e, f) { tief = 0; M = STAPEL[0]; M[0] = a; M[1] = b; M[2] = c; M[3] = d; M[4] = e; M[5] = f; }
  // Eine Ebene tiefer: verschoben, gedreht, gestreckt (kx, ky).
  function rein(x, y, w = 0, kx = 1, ky = 1) {
    const A = M; tief += 1; M = STAPEL[tief];
    const c = Math.cos(w), s = Math.sin(w), a0 = c * kx, a1 = s * kx, a2 = -s * ky, a3 = c * ky;
    M[0] = A[0] * a0 + A[2] * a1; M[1] = A[1] * a0 + A[3] * a1; M[2] = A[0] * a2 + A[2] * a3; M[3] = A[1] * a2 + A[3] * a3;
    M[4] = A[0] * x + A[2] * y + A[4]; M[5] = A[1] * x + A[3] * y + A[5];
  }
  function raus() { tief -= 1; M = STAPEL[tief]; }

  // ---------------------------------------------------------------------------
  // Der Maler: WebGL – und, wo es das nicht gibt, dieselben Aufrufe in 2D
  // ---------------------------------------------------------------------------
  // Beide können: seite(Leinwand) auflegen, alt(…) merken, lege (über
  // M) ein Teil des Bogens, wende(k) die alte Seite umblättern.
  const VIEL = 1400;
  const SCHIMMER = `
    uniform vec4 uL; uniform vec2 uH;
    vec3 schein(vec3 c, vec2 q, vec3 n) {
      vec2 d = q - uL.xy;
      float hell = uH.x - uH.y * dot(d, d);
      float m = 1. / (c.r + .004), b = c.b * m, g = c.g * m;
      float go = smoothstep(.3, .2, b) * smoothstep(.62, .69, g) * smoothstep(.82, .76, g) * smoothstep(.5, .7, c.r);
      vec2 e = d * vec2(1.7, 1.25) + (n.xy - .5) * .72;
      float gl = max(0., 1. - dot(e, e) * 1.15); gl *= gl;
      vec2 e2 = d * vec2(1.7, 1.25) + vec2(.95, -.7) + (n.yx - .5) * .9;
      float g2 = max(0., 1. - dot(e2, e2) * 2.4);
      vec3 gold = vec3(.72, .465, .11) + vec3(.12, .09, .035) * n.z + gl * vec3(.34, .36, .27) + g2 * vec3(.12, .1, .05);
      gold += pow(gl, 5.) * vec3(.26, .3, .4) * uL.w;
      return mix(c * hell * (.94 + .1 * n.z), gold * min(1.08, hell + .12), go);
    }`;
  function malerGL(canvas) {
    let gl = null;
    try { gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false }); } catch { gl = null; }
    if (!gl) return null;
    const praez = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
    const programm = (v, f) => {
      const p = gl.createProgram();
      for (const [art, q] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, praez + f]]) {
        const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader");
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "t"); gl.bindAttribLocation(p, 2, "a");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Programm");
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i += 1) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    let P1, P2, P3;
    try {
      // Die Seite: Bild, Pergamentkorn, Kerzenschein.
      P1 = programm("attribute vec2 p; varying vec2 v, q, k; uniform vec2 uA; uniform vec2 uK; void main() { v = vec2(p.x, 1. - p.y); q = p * uA; k = p * uK; gl_Position = vec4(p * 2. - 1., 0., 1.); }",
        `varying vec2 v, q, k; uniform sampler2D T, N; ${SCHIMMER} void main() { gl_FragColor = vec4(schein(texture2D(T, v).rgb, q, texture2D(N, k).rgb), 1.); }`);
      // Die Teile: vormultipliziert, mit demselben Schein.
      P2 = programm("attribute vec2 p, t; attribute float a; varying vec2 v, q, k; varying float al; uniform vec2 uP, uA, uK; void main() { vec2 z = p * uP; v = t; al = a; vec2 y = vec2(z.x, 1. - z.y); q = y * uA; k = y * uK; gl_Position = vec4(z.x * 2. - 1., 1. - z.y * 2., 0., 1.); }",
        `varying vec2 v, q, k; varying float al; uniform sampler2D T, N; ${SCHIMMER} void main() { vec4 c = texture2D(T, v); if (c.a < .004) discard; vec3 f = schein(c.rgb / c.a, q, texture2D(N, k).rgb); gl_FragColor = vec4(f * c.a, c.a) * al; }`);
      // Das umblätternde Pergament: ein Netz, um einen Zylinder gerollt.
      P3 = programm(`attribute vec2 p; varying vec2 v; varying float w; uniform vec4 uF; uniform float uV;
        void main() {
          float s = p.x + (p.y - .5) * uF.z, d = s - uF.x, x = p.x, z = 0.; w = 0.;
          if (d > 0.) { w = min(d / uF.y, 3.14159); float ab = max(0., d - 3.14159 * uF.y); x = p.x - d + uF.y * sin(w) - ab; z = uF.y * (1. - cos(w)); }
          v = vec2(p.x, p.y);
          float gr = 1. + z * .34;
          vec2 m = (vec2(x, p.y) - .5) * gr + .5;
          gl_Position = vec4(m * 2. - 1., 0., 1.);
        }`,
        `varying vec2 v; varying float w; uniform sampler2D T, N; uniform vec2 uK; void main() {
          vec3 c = texture2D(T, v).rgb; float n = texture2D(N, v * uK).b;
          float s = cos(w);
          if (w > 1.5708) { c = mix(vec3(.93, .86, .7), c, .13) * (.9 + .14 * n); c *= .66 + .36 * -s; c += .1 * pow(max(0., sin(w) * -s * 2.), 3.); }
          else c *= .55 + .45 * s + .2 * pow(max(0., sin(w * 1.6)), 6.);
          gl_FragColor = vec4(c, 1.);
        }`);
    } catch (e) { console.warn("Burgbelagerung: ohne WebGL –", e.message); return null; }
    const textur = (wrap, fil) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fil); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // Knitter und Korn: rg die Neigung des Blattgolds, b die Helligkeit.
    const N = 256, korn = new Uint8Array(N * N * 4), feld = (n, saat) => { const r = kern.wuerfel(saat), l = new Float32Array(n * n); for (let i = 0; i < l.length; i += 1) l[i] = r(); return (x, y) => { const fx = x * n / N, fy = y * n / N, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, g = (a, b) => l[((b % n) * n) + (a % n)], su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return (g(i, j) * (1 - su) + g(i + 1, j) * su) * (1 - sv) + (g(i, j + 1) * (1 - su) + g(i + 1, j + 1) * su) * sv; }; };
    const f1 = feld(9, 3), f2 = feld(9, 5), f3 = feld(37, 7), f4 = feld(37, 9), f5 = feld(96, 11), f6 = feld(18, 13), f7 = feld(96, 17);
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
      const i = (y * N + x) * 4, fein = f5(x, y);
      korn[i] = 255 * (f1(x, y) * 0.34 + f3(x, y) * 0.3 + fein * 0.36); korn[i + 1] = 255 * (f2(x, y) * 0.34 + f4(x, y) * 0.3 + f7(x, y) * 0.36);
      korn[i + 2] = 255 * (fein * 0.45 + f6(x, y) * 0.55); korn[i + 3] = 255;
    }
    const tN = textur(gl.REPEAT, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, korn);
    const tA = textur(gl.CLAMP_TO_EDGE, gl.LINEAR);
    const seiten = new Map();     // Leinwand → { t, z (Zeilen geladen), h }
    let tAlt = null, fbo = null, altW = 0, altH = 0;
    // Die Netze
    const eins = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, eins); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const NX = 64, NY = 2, netz = new Float32Array((NX + 1) * (NY + 1) * 2), nIdx = new Uint16Array(NX * NY * 6);
    for (let i = 0, n = 0; i <= NX; i += 1) for (let j = 0; j <= NY; j += 1) { netz[n] = i / NX; netz[n + 1] = j / NY; n += 2; }
    for (let i = 0, n = 0; i < NX; i += 1) for (let j = 0; j < NY; j += 1) { const a = i * (NY + 1) + j, b = a + NY + 1; nIdx.set([a, b, a + 1, a + 1, b, b + 1], n); n += 6; }
    const bNetz = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bNetz); gl.bufferData(gl.ARRAY_BUFFER, netz, gl.STATIC_DRAW);
    const iNetz = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iNetz); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nIdx, gl.STATIC_DRAW);
    const daten = new Float32Array(VIEL * 4 * 5), bTeile = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bTeile); gl.bufferData(gl.ARRAY_BUFFER, daten.byteLength, gl.DYNAMIC_DRAW);
    const idx = new Uint16Array(VIEL * 6); for (let i = 0; i < VIEL; i += 1) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    const iTeile = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iTeile); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    let n = 0, pw = 1, ph = 1;
    const L = new Float32Array(4), H = new Float32Array(2);
    const schein = (P) => { gl.uniform4fv(P.u.uL, L); gl.uniform2fv(P.u.uH, H); gl.uniform2f(P.u.uA, pw / ph, 1); gl.uniform2f(P.u.uK, pw / 420, ph / 420); gl.uniform1i(P.u.T, 0); gl.uniform1i(P.u.N, 1); };
    const nurOrt = () => { gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); };
    const G = {
      art: "gl", gl,
      // Ändert sich nur die Auflösung (behalten), bleiben die gemalten Seiten: Sie werden gestreckt.
      groesse(w, h, behalten = false) { pw = w; ph = h; if (behalten) return; for (const s of seiten.values()) gl.deleteTexture(s.t); seiten.clear(); },
      bogen() { gl.bindTexture(gl.TEXTURE_2D, tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ATLAS.c); },
      // Eine gemalte Seite hinüberreichen, in Streifen: Auf einmal hielte es das Bild an.
      lade(c, alles = false) {
        let s = seiten.get(c);
        if (!s) { s = { t: textur(gl.CLAMP_TO_EDGE, gl.LINEAR), z: 0 }; seiten.set(c, s); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, c.width, c.height, 0, gl.RGB, gl.UNSIGNED_BYTE, null); if (!alles) return false; }
        if (s.z >= c.height) return true;
        gl.bindTexture(gl.TEXTURE_2D, s.t);
        if (alles) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); s.z = c.height; return true; }
        const h = Math.min(160, c.height - s.z);
        if (!G.stueck || G.stueck.width !== c.width) { G.stueck = leinwand(c.width, 160); G.stueck.getContext("2d", { alpha: false, willReadFrequently: true }); }
        G.stueck.getContext("2d").drawImage(c, 0, -s.z);
        // Der letzte Streifen reicht über den Rand hinaus: von unten her anlegen.
        const oben = Math.max(0, Math.min(s.z, c.height - 160));
        if (oben !== s.z) G.stueck.getContext("2d").drawImage(c, 0, -oben);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, oben, gl.RGB, gl.UNSIGNED_BYTE, G.stueck);
        s.z += h;
        return s.z >= c.height;
      },
      vergiss(c) { const s = seiten.get(c); if (s) { gl.deleteTexture(s.t); seiten.delete(c); } },
      beginn(lx, ly, stark, hell, dunkel) { L[0] = lx * pw / ph; L[1] = ly; L[2] = 0; L[3] = stark; H[0] = hell; H[1] = dunkel; n = 0; gl.viewport(0, 0, pw, ph); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tN); gl.activeTexture(gl.TEXTURE0); },
      seite(c) {
        if (!(seiten.get(c)?.z >= c.height)) G.lade(c, true);
        gl.disable(gl.BLEND); gl.useProgram(P1.p); schein(P1); nurOrt();
        gl.bindTexture(gl.TEXTURE_2D, seiten.get(c).t);
        gl.bindBuffer(gl.ARRAY_BUFFER, eins); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      lege(b, a) {
        if (n >= VIEL) G.aus();
        const o = n * 20, D = daten, x0 = b.ex0, x1 = b.ex1, y0 = b.ey0, y1 = b.ey1;
        D[o] = M[0] * x0 + M[2] * y1 + M[4]; D[o + 1] = M[1] * x0 + M[3] * y1 + M[5]; D[o + 2] = b.u0; D[o + 3] = b.v0; D[o + 4] = a;
        D[o + 5] = M[0] * x1 + M[2] * y1 + M[4]; D[o + 6] = M[1] * x1 + M[3] * y1 + M[5]; D[o + 7] = b.u1; D[o + 8] = b.v0; D[o + 9] = a;
        D[o + 10] = M[0] * x0 + M[2] * y0 + M[4]; D[o + 11] = M[1] * x0 + M[3] * y0 + M[5]; D[o + 12] = b.u0; D[o + 13] = b.v1; D[o + 14] = a;
        D[o + 15] = M[0] * x1 + M[2] * y0 + M[4]; D[o + 16] = M[1] * x1 + M[3] * y0 + M[5]; D[o + 17] = b.u1; D[o + 18] = b.v1; D[o + 19] = a;
        n += 1;
      },
      aus() {
        if (!n) return;
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P2.p); schein(P2); gl.uniform2f(P2.u.uP, 1 / pw, 1 / ph);
        gl.bindTexture(gl.TEXTURE_2D, tA); gl.bindBuffer(gl.ARRAY_BUFFER, bTeile); gl.bufferSubData(gl.ARRAY_BUFFER, 0, n * 20 < daten.length ? daten.subarray(0, n * 20) : daten);
        gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iTeile); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); n = 0;
      },
      // Was «malen» zeichnet, wird zur alten Seite – die dann umblättert.
      alt(malen) {
        if (!tAlt || altW !== pw || altH !== ph) { if (tAlt) gl.deleteTexture(tAlt); tAlt = textur(gl.CLAMP_TO_EDGE, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, pw, ph, 0, gl.RGB, gl.UNSIGNED_BYTE, null); fbo ||= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tAlt, 0); altW = pw; altH = ph; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); malen(); G.aus(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },
      wende(f, r, schraeg) {
        if (!tAlt) return;
        G.aus(); gl.disable(gl.BLEND); gl.useProgram(P3.p); gl.uniform4f(P3.u.uF, f, r, schraeg, 0); gl.uniform2f(P3.u.uK, pw / 420, ph / 420); gl.uniform1i(P3.u.T, 0); gl.uniform1i(P3.u.N, 1); nurOrt();
        gl.bindTexture(gl.TEXTURE_2D, tAlt); gl.bindBuffer(gl.ARRAY_BUFFER, bNetz); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iNetz); gl.drawElements(gl.TRIANGLES, nIdx.length, gl.UNSIGNED_SHORT, 0);
      },
      schluss() { G.aus(); },
    };
    return G;
  }

  function maler2D(canvas) {
    const g = canvas.getContext("2d", { alpha: false });
    if (!g) return null;
    let alt = null, pw = 1, ph = 1;
    const G = {
      art: "2d", g,
      groesse(w, h) { pw = w; ph = h; alt = null; }, bogen() {}, lade: () => true, vergiss() {}, beginn() {}, aus() {}, schluss() { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; },
      seite(c) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(c, 0, 0, pw, ph); },
      lege(b, a) { g.globalAlpha = a < 0 ? 0 : a > 1 ? 1 : a; g.setTransform(M[0], M[1], -M[2], -M[3], M[4], M[5]); g.drawImage(ATLAS.c, b.px, b.py, b.pw, b.ph, b.ex0, -b.ey1, b.ex1 - b.ex0, b.ey1 - b.ey0); },
      alt(malen) { malen(); alt ||= leinwand(pw, ph); G.schluss(); alt.getContext("2d").drawImage(canvas, 0, 0); },
      wende(f, r) {
        if (!alt) return;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
        const x = Math.round(f * pw), b = Math.max(0, Math.round((1 - f) * pw * 0.5) + Math.round(r * pw));
        if (x > 0) g.drawImage(alt, 0, 0, x, ph, 0, 0, x, ph);
        g.fillStyle = "#e6d6b2"; g.fillRect(x - b, 0, b, ph); g.fillStyle = "#c9b48a"; g.fillRect(x - Math.min(b, 14), 0, Math.min(b, 14), ph); g.fillStyle = "#f6ecd2"; g.fillRect(x - b, 0, 5, ph);
        g.fillStyle = "rgba(20,10,4,.3)"; g.fillRect(x, 0, 12, ph);
      },
    };
    return G;
  }
  let maler = null;
  function lege(name, x = 0, y = 0, w = 0, kx = 1, ky = kx, a = 1) {
    const b = BILD[name];
    if (!b || a <= 0.004) return;
    rein(x, y, w, kx, ky); maler.lege(b, a); raus();
  }
  // Ein Seil oder Stab von (ax, ay) nach (bx, by).
  function seil(name, ax, ay, bx, by, b, a = 1) { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (l > 0.001) lege(name, ax, ay, Math.atan2(dy, dx), l, b, a); }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Gerechnet wird überall in Ellen; das Feld reicht von FELD_L bis FELD_R.
  // m: CSS-Bildpunkte je Elle, ox, oy: wo (0, 0) liegt; L, R, O, U: was zu
  // sehen ist (Ellen); R1 … der Rahmen der Miniatur; text: wo geschrieben wird.
  const FELD_L = -1.48, HOCH = 10.4;
  let FELD_R = 14.5;
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, pw: 0, ph: 0, hoch: false, m: 1, ox: 0, oy: 0, L: 0, R: 0, O: 0, U: 0, rahmen: null };

  function rechnen() {
    const { cssW, cssH, frei, sicher } = view;
    view.hoch = cssH - frei > cssW * 1.05;
    let m, oy;
    // Hochkant ist jede Elle Breite kostbar: Rechts genügt es, wo das Heer eben erst auftritt.
    FELD_R = view.hoch ? 13.7 : 14.5;
    if (view.hoch) {
      // Hochkant trägt die Breite das Feld; darunter steht die Schrift, dort liegt der Finger.
      m = Math.min(cssW / (FELD_R - FELD_L), (cssH - frei - sicher) / (HOCH + 5.6));
      oy = Math.max(frei + (HOCH + 0.4) * m, Math.min(frei + (HOCH + 3.4) * m, (cssH - sicher) * 0.62));
    } else {
      m = Math.min((cssH - frei - sicher) / (HOCH + 2.6), cssW / (FELD_R - FELD_L + 1.2));
      oy = cssH - sicher - 2.2 * m;
    }
    const breit = cssW / m, rest = breit - (FELD_R - FELD_L);
    view.m = m; view.oy = oy; view.ox = (-FELD_L + rest * 0.5) * m;
    view.L = -view.ox / m; view.R = view.L + breit; view.O = oy / m; view.U = -(cssH - oy) / m;
    const zu = view.hoch ? Math.min(0.9, rest * 0.5) : Math.max(0, Math.min(3.4, rest * 0.5 - 1.5)), rand = view.hoch ? 0.17 : 0.2;
    view.rahmen = { x0: Math.max(view.L + rand, FELD_L - zu), x1: Math.min(view.R - rand, FELD_R + zu), y0: -1.12, y1: Math.min(view.O - frei / m - 0.32, view.hoch ? HOCH + 3 : HOCH + 0.4) };
  }

  // ---------------------------------------------------------------------------
  // Die Seiten: jede in ihren eigenen Deckfarben
  // ---------------------------------------------------------------------------
  const SEITEN = [
    { himmel: "gold", huegel: ["#8dba72", "#5f9a5a", "#3f7d48"], boden: "#7fae62", gras: "#3f7d48", baum: ["#3f7d48", "#8dba72"], stadt: true, vers: ["Es zogen einst die Hasen aus", "mit Spiess und Schild vor unser Haus.", "Der Jäger war es lange satt,", "nun jagt der Hase durch die Stadt."] },
    { himmel: "schach", grund: "#c9351f", zweit: "#a82a1c", huegel: ["#6f9f86", "#4a7f70", "#2f6159"], boden: "#86b08c", gras: "#2f6159", baum: ["#2f6159", "#6f9f86"], stadt: true, vers: ["Auf Schnecken ritt die Ritterschaft,", "gemächlich, doch mit grosser Kraft.", "Ihr Haus aus Horn hält manches aus,", "nur nicht den Stein aufs Dach hinaus."] },
    { himmel: "nacht", grund: "#152a62", zweit: "#1d387c", huegel: ["#3d5f8c", "#2c4a76", "#1f385e"], boden: "#4a6d92", gras: "#1f385e", baum: ["#1f385e", "#4a7f86"], stadt: true, licht: true, vers: ["Ein Turm aus Holz auf Rädern steht,", "der knarrend seine Strasse geht.", "Wer hoch ihn trifft, der wirft ihn um,", "und hinter ihm wird alles stumm."] },
    { himmel: "winter", grund: "#aebfd6", zweit: "#c4d2e4", huegel: ["#f4f2ec", "#dfe5ec", "#c3cfdd"], boden: "#f1efe8", gras: "#9fb0c4", baum: ["#5f6872", "#f8f2e2"], schnee: true, muehle: true, vers: ["Vom Himmel kommt der Storch geflogen", "mit einer Bombe, wohlgewogen.", "Und drüben steht ein Schleudermann,", "der schiesst so gut, wie er nur kann."] },
    { himmel: "raute", grund: "#22449a", zweit: "#3057b4", huegel: ["#d9b06c", "#c58f4e", "#a8784c"], boden: "#dfbd7c", gras: "#a8784c", baum: ["#b5612c", "#e0a04e"], muehle: true, vers: ["Der Widder klopft an unser Tor,", "er kam schon gestern zweimal vor.", "Drum, Meister, spann die Schleuder an", "und triff, was man noch treffen kann."] },
    { himmel: "hoelle", grund: "#321420", zweit: "#4a1a26", huegel: ["#7a2c2a", "#5a2026", "#3f1820"], boden: "#8f4434", gras: "#3f1820", baum: ["#241016", "#c9351f"], kahl: true, vers: ["Da kroch aus diesem D heraus", "der Drache und sah hungrig aus.", "Er frass die Zeile, die hier stand,", "und sengte noch den Seitenrand."] },
    { himmel: "damast", grund: "#2f6a5e", zweit: "#3c8070", huegel: ["#dc9a92", "#c67a78", "#a05c66"], boden: "#e0aca0", gras: "#a05c66", baum: ["#6d4c8c", "#dc9a92"], muehle: true, vers: ["Wer jetzt noch steht, der steht nicht lang,", "dem Schreiber wird die Feder bang.", "Es fehlt an Tinte, fehlt an Licht,", "doch an den Hasen fehlt es nicht."] },
  ];
  const seitenArt = (k) => (k < SEITEN.length ? k : k % 4 === 1 ? 5 : [0, 2, 4, 6, 1, 3][(k * 5 + 1) % 6]);

  // Ein Teil aus dem Bogen direkt auf die Seite malen.
  function hinmalen(c, name, x, y, w = 0, kx = 1, ky = kx) { c.save(); c.translate(x, y); c.rotate(w); c.scale(kx, ky); BILD[name].mal(c); c.restore(); }

  function* seiteMalen(c, k) {
    const S = SEITEN[seitenArt(k)], r = kern.wuerfel(k * 977 + 5), A = view, R = A.rahmen, m = A.m * A.dpr;
    const B = A.R - A.L, HH = A.O - A.U;
    c.setTransform(m, 0, 0, -m, A.ox * A.dpr, A.oy * A.dpr);
    // --- Das Pergament
    c.fillStyle = "#ecdcb8"; c.fillRect(A.L, A.U, B, HH);
    for (let i = 0; i < 26; i += 1) {
      const x = A.L + r() * B, y = A.U + r() * HH, w = 1 + r() * 4, g = c.createRadialGradient(x, y, 0, x, y, w), h = r() < 0.5;
      g.addColorStop(0, h ? "rgba(255,248,226,.5)" : "rgba(186,146,88,.2)"); g.addColorStop(1, "rgba(220,190,140,0)"); c.fillStyle = g; c.fillRect(x - w, y - w, w * 2, w * 2);
      if (i % 4 === 0) yield;
    }
    yield;
    for (let i = 0; i < 420; i += 1) { c.fillStyle = r() < 0.6 ? "rgba(120,84,44,.13)" : "rgba(255,250,232,.4)"; c.fillRect(A.L + r() * B, A.U + r() * HH, 0.02 + r() * 0.12, 0.015 + r() * 0.03); }
    for (let i = 0; i < 5; i += 1) { const x = A.L + r() * B, y = A.U + r() * HH, w = 0.3 + r() * 0.8; c.strokeStyle = "rgba(140,96,48,.12)"; c.lineWidth = 0.07; c.beginPath(); c.ellipse(x, y, w, w * (0.7 + r() * 0.3), r() * 3, 0, TAU); c.stroke(); }
    // Der Rand der Seite, nachgedunkelt.
    for (const [x0, y0, x1, y1, w, h] of [[A.L, 0, A.L + 0.9, 0, 0.9, 0], [A.R, 0, A.R - 0.9, 0, -0.9, 0]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(112,70,30,.4)"); g.addColorStop(1, "rgba(150,104,56,0)"); c.fillStyle = g; c.fillRect(Math.min(x0, x0 + w), A.U, Math.abs(w), HH); }
    { const g = c.createLinearGradient(0, A.U, 0, A.U + 1.2); g.addColorStop(0, "rgba(112,70,30,.4)"); g.addColorStop(1, "rgba(150,104,56,0)"); c.fillStyle = g; c.fillRect(A.L, A.U, B, 1.2); }
    yield;
    // --- Die Miniatur
    c.save(); c.beginPath(); c.rect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); c.clip();
    yield* himmelMalen(c, S, R, r);
    yield* landMalen(c, S, R, r, k);
    c.restore();
    yield* burgMalen(c, S, R);
    yield* rahmenMalen(c, S, R, r);
    yield* randMalen(c, S, R, r, k);
  }

  function* himmelMalen(c, S, R, r) {
    const w = R.x1 - R.x0, y0 = 0, y1 = R.y1, cx = (R.x0 + R.x1) / 2;
    const stern8 = (x, y, a, f = GOLD, ink = true) => { c.beginPath(); for (let i = 0; i < 16; i += 1) { const q = i / 16 * TAU, l = i % 2 ? a * 0.36 : a; c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } c.closePath(); c.fillStyle = stil(f); c.fill(); if (ink) rand(c, 0.035); };
    if (S.himmel === "gold") {
      c.fillStyle = stil(GOLD); c.fillRect(R.x0, y0, w, y1);
      // Gepunzt: ein Rautennetz, in jeder Raute eine kleine Blüte.
      const sonneX = 9.6, sonneY = Math.min(y1 - 1.9, 7.6);
      c.strokeStyle = "rgba(96,48,4,.62)"; c.lineWidth = 0.034; c.beginPath();
      for (let x = R.x0 - y1; x < R.x1; x += 0.92) { c.moveTo(x, y0); c.lineTo(x + y1 * 0.7, y1); c.moveTo(x + y1 * 0.7, y0); c.lineTo(x, y1); }
      c.stroke(); yield;
      c.fillStyle = "rgba(96,48,4,.66)"; c.beginPath();
      const dx = 0.92, dy = dx / 0.7;
      for (let j = 0; j < y1 / dy * 2 + 2; j += 1) for (let i = -2; i < w / dx + 2; i += 1) {
        const x = R.x0 - y1 + Math.ceil(y1 / dx) * dx + i * dx + (j % 2 ? dx / 2 : 0), y = j * dy / 2;
        for (let q = 0; q < 4; q += 1) { const a = x + Math.cos(q * Math.PI / 2) * 0.09, b = y + Math.sin(q * Math.PI / 2) * 0.09; c.moveTo(a + 0.03, b); c.arc(a, b, 0.03, 0, TAU); }
      }
      c.fill(); yield;
      // Die Sonne: ein Gesicht mit Flammenstrahlen.
      c.beginPath(); for (let i = 0; i < 32; i += 1) { const q = i / 32 * TAU, l = i % 2 ? 0.92 : i % 4 ? 1.75 : 1.4; c.lineTo(sonneX + Math.cos(q) * l, sonneY + Math.sin(q) * l); } c.closePath(); c.fillStyle = F.zinnober; c.fill(); rand(c, 0.055);
      kreis(c, F.ocker, sonneX, sonneY, 0.86, 0.86, 0.06); kreis(c, "#efc98c", sonneX - 0.08, sonneY + 0.06, 0.66, 0.66, 0);
      gesicht(c, sonneX, sonneY, 0.8);
    } else if (S.himmel === "raute" || S.himmel === "damast") {
      c.fillStyle = S.grund; c.fillRect(R.x0, y0, w, y1);
      const d = S.himmel === "raute" ? 1.12 : 1.5; let n = 0;
      for (let j = 0; j * d * 0.62 < y1 + d; j += 1) {
        for (let i = -1; i * d < w + d; i += 1) {
          const x = R.x0 + i * d + (j % 2) * d / 2, y = j * d * 0.62;
          if (j % 2) { eckig(c, [x, y - d * 0.62, x + d / 2, y, x, y + d * 0.62, x - d / 2, y]); c.fillStyle = S.zweit; c.fill(); }
          n += 1;
          if (S.himmel === "damast") { c.save(); c.translate(x, y); c.scale(0.62, 0.62); form(c, GOLD, [0, 0.5, -0.2, 0.2, -0.46, 0.1, -0.2, -0.06, -0.1, -0.4, 0, -0.26, 0.1, -0.4, 0.2, -0.06, 0.46, 0.1, 0.2, 0.2], 0.04); c.restore(); } else if (j % 2) stern8(x, y, 0.17, GOLD, false); else { c.fillStyle = "rgba(248,242,226,.85)"; for (let q = 0; q < 4; q += 1) { c.beginPath(); c.arc(x + Math.cos(q * 1.5708) * 0.1, y + Math.sin(q * 1.5708) * 0.1, 0.038, 0, TAU); c.fill(); } }
        }
        if (j % 4 === 3) yield;
      }
      c.strokeStyle = stil(GOLD); c.lineWidth = 0.055; c.beginPath(); const sx = d / 2, sy = d * 0.62;
      if (S.himmel === "raute") { for (let x = -Math.ceil(y1 / sy) - 1; x * d < w + d; x += 1) { const a = R.x0 + x * d, st = Math.ceil(y1 / sy) + 1; c.moveTo(a, 0); c.lineTo(a + st * sx, st * sy); c.moveTo(a + st * sx, 0); c.lineTo(a, st * sy); } c.stroke(); }
    } else if (S.himmel === "schach") {
      const d = 0.74;
      for (let j = 0; j * d < y1; j += 1) {
        for (let i = 0; i * d < w + d; i += 1) {
          const x = R.x0 + i * d, y = j * d, a = (i + j) % 2;
          c.fillStyle = a ? stil(GOLD) : S.grund; c.fillRect(x, y, d, d);
          if (a) { c.strokeStyle = "rgba(96,52,8,.6)"; c.lineWidth = 0.03; c.strokeRect(x + 0.1, y + 0.1, d - 0.2, d - 0.2); c.fillStyle = "rgba(96,52,8,.5)"; c.beginPath(); c.arc(x + d / 2, y + d / 2, 0.06, 0, TAU); c.fill(); } else { c.strokeStyle = "rgba(255,238,214,.7)"; c.lineWidth = 0.03; c.beginPath(); c.moveTo(x + d / 2, y + 0.12); c.lineTo(x + d - 0.12, y + d / 2); c.lineTo(x + d / 2, y + d - 0.12); c.lineTo(x + 0.12, y + d / 2); c.closePath(); c.stroke(); }
        }
        if (j % 4 === 3) yield;
      }
      c.strokeStyle = TINTE; c.lineWidth = 0.025; c.beginPath(); for (let i = 0; i * d < w + d; i += 1) { c.moveTo(R.x0 + i * d, 0); c.lineTo(R.x0 + i * d, y1); } for (let j = 0; j * d < y1; j += 1) { c.moveTo(R.x0, j * d); c.lineTo(R.x1, j * d); } c.stroke();
    } else if (S.himmel === "winter") {
      c.fillStyle = S.grund; c.fillRect(R.x0, y0, w, y1);
      // Wolkenbänder in Kringeln, wie auf alten Himmelsbildern.
      for (let j = 0; j < 4; j += 1) { const y = y1 - 0.9 - j * 2.0; for (let x = R.x0 - 0.4 + (j % 2) * 0.7; x < R.x1 + 1; x += 1.5) { if (r() < 0.3) continue; form(c, j % 2 ? S.zweit : F.weiss, [x - 0.7, y - 0.14, x - 0.6, y + 0.26, x - 0.2, y + 0.24, x, y + 0.56, x + 0.42, y + 0.36, x + 0.76, y + 0.2, x + 0.7, y - 0.16], 0.045); strich(c, F.lapisL, 0.04, [x - 0.3, y + 0.04, x - 0.1, y + 0.22, x + 0.14, y + 0.12, x + 0.02, y - 0.02], true); } yield; }
      for (let i = 0; i < 70; i += 1) { const x = R.x0 + r() * w, y = 1.5 + r() * (y1 - 1.5); if (i % 3) { c.fillStyle = F.weiss; c.beginPath(); c.arc(x, y, 0.05 + r() * 0.04, 0, TAU); c.fill(); } else stern8(x, y, 0.13, GOLD, false); }
    } else if (S.himmel === "nacht") {
      c.fillStyle = S.grund; c.fillRect(R.x0, y0, w, y1);
      for (let j = 0; j < 3; j += 1) { c.strokeStyle = S.zweit; c.lineWidth = 0.5; c.beginPath(); c.arc(cx + 2, -3, 6.5 + j * 2.4, 0, Math.PI); c.stroke(); }
      yield;
      for (let j = 0; j < 9; j += 1) for (let i = 0; i < w / 1.5; i += 1) stern8(R.x0 + 0.5 + i * 1.5 + (j % 2) * 0.75, 1.5 + j * 1.5, i * 7 % 3 ? 0.16 : 0.27, GOLD, false);
      yield;
      const mx = 9.4, my = Math.min(y1 - 1.7, 7.9);
      c.fillStyle = S.grund; c.beginPath(); c.arc(mx, my, 1.7, 0, TAU); c.fill(); c.strokeStyle = stil(GOLD); c.lineWidth = 0.05; for (let i = 0; i < 28; i += 1) { const q = i / 28 * TAU; c.beginPath(); c.moveTo(mx + Math.cos(q) * 1.3, my + Math.sin(q) * 1.3); c.lineTo(mx + Math.cos(q) * (i % 2 ? 1.5 : 1.68), my + Math.sin(q) * (i % 2 ? 1.5 : 1.68)); c.stroke(); }
      kreis(c, GOLD, mx, my, 1.16, 1.16, 0.06); gesicht(c, mx, my, 1.0);
    } else {
      c.fillStyle = S.grund; c.fillRect(R.x0, y0, w, y1);
      for (let j = 0; j < 5; j += 1) { const y = 0.4 + j * 1.75; for (let i = -1; i < w / 1.3 + 1; i += 1) { const x = R.x0 + i * 1.3 + (j % 2) * 0.65, h = (2.5 - j * 0.28) * (0.8 + r() * 0.4); form(c, [F.zinnober, "#a82a1c", "#7a2028", "#5c1a28", "#451826"][j], [x - 0.6, y - 0.3, x - 0.62, y + h * 0.3, x - 0.2, y + h * 0.55, x - 0.1, y + h, x + 0.26, y + h * 0.5, x + 0.6, y + h * 0.34, x + 0.62, y - 0.3], 0.045); if (j < 2) strich(c, GOLD, 0.055, [x - 0.3, y, x - 0.2, y + h * 0.3, x, y + h * 0.6], true); } yield; }
      for (let i = 0; i < 40; i += 1) { c.fillStyle = stil(GOLD); c.beginPath(); c.arc(R.x0 + r() * w, 3 + r() * y1, 0.04 + r() * 0.05, 0, TAU); c.fill(); }
    }
    yield;
  }
  function gesicht(c, x, y, s) {
    for (const q of [-0.3, 0.3]) { form(c, F.weiss, [x + (q - 0.15) * s, y + 0.12 * s, x + q * s, y + 0.24 * s, x + (q + 0.15) * s, y + 0.12 * s, x + q * s, y + 0.05 * s], 0.04); kreis(c, TINTE, x + (q - 0.05) * s, y + 0.13 * s, 0.05 * s, 0.06 * s, 0); strich(c, TINTE, 0.05, [x + (q - 0.17) * s, y + 0.3 * s, x + q * s, y + 0.38 * s, x + (q + 0.17) * s, y + 0.3 * s], true); }
    strich(c, TINTE, 0.045, [x + 0.02 * s, y + 0.14 * s, x - 0.08 * s, y - 0.16 * s, x + 0.05 * s, y - 0.18 * s], true); strich(c, F.zinnober, 0.08, [x - 0.24 * s, y - 0.34 * s, x, y - 0.46 * s, x + 0.24 * s, y - 0.34 * s], true); strich(c, TINTE, 0.03, [x - 0.26 * s, y - 0.33 * s, x, y - 0.38 * s, x + 0.26 * s, y - 0.33 * s], true);
  }

  function baum(c, x, y, h, S, r) {
    strich(c, TINTE, 0.15 * h, [x, y, x + 0.04, y + h * 0.5], true); strich(c, "#8a5f3c", 0.09 * h, [x, y, x + 0.04, y + h * 0.5], true);
    if (S.kahl) { for (const [a, b] of [[-0.4, 0.9], [0.05, 1.1], [0.45, 0.85]]) { strich(c, TINTE, 0.09 * h, [x + 0.03, y + h * 0.4, x + a * 0.5 * h, y + b * 0.7 * h, x + a * h, y + b * h], true); } return; }
    const n = 5;
    for (let i = 0; i < n; i += 1) { const q = i / n * TAU + 0.3, bx = x + Math.cos(q) * 0.26 * h, by = y + h * 0.78 + Math.sin(q) * 0.22 * h; kreis(c, S.baum[0], bx, by, 0.24 * h, 0.22 * h, 0.045); }
    kreis(c, S.baum[0], x, y + h * 0.78, 0.28 * h, 0.26 * h, 0);
    for (let i = 0; i < 9; i += 1) { const q = r() * TAU, l = r() * 0.34 * h; strich(c, S.baum[1], 0.035, [x + Math.cos(q) * l - 0.05, y + h * 0.78 + Math.sin(q) * l * 0.9, x + Math.cos(q) * l, y + h * 0.78 + Math.sin(q) * l * 0.9 + 0.05, x + Math.cos(q) * l + 0.05, y + h * 0.78 + Math.sin(q) * l * 0.9], true); }
    if (S.schnee) form(c, F.weiss, [x - 0.42 * h, y + 0.86 * h, x - 0.24 * h, y + 1.06 * h, x + 0.06 * h, y + 1.12 * h, x + 0.36 * h, y + 0.98 * h, x + 0.42 * h, y + 0.84 * h, x + 0.1 * h, y + 0.94 * h, x - 0.14 * h, y + 0.88 * h], 0.03);
  }
  function stadt(c, x, y, s, S) {
    // Eine Stadt aus dem Lehrbuch: Mauern, Türme, viel zu grosse Fenster.
    c.save(); c.translate(x, y); c.scale(s, s);
    const turm = (a, b, h, f, d) => { eck(c, f, [a, 0, a, h, a + b, h, a + b, 0], 0.05); eck(c, d, [a - 0.07, h, a + b / 2, h + b * 1.25, a + b + 0.07, h], 0.05); kreis(c, GOLD, a + b / 2, h + b * 1.25 + 0.05, 0.05, 0.05, 0.02); form(c, S.licht ? GOLD : "#3a2418", [a + b * 0.32, h * 0.55, a + b * 0.32, h * 0.74, a + b / 2, h * 0.84, a + b * 0.68, h * 0.74, a + b * 0.68, h * 0.55], 0.025); };
    const D = S.schnee ? F.weiss : F.lapis;
    turm(0.95, 0.42, 1.9, "#efd9cd", F.zinnober); turm(-0.1, 0.5, 1.5, "#f3e6cf", D); turm(1.75, 0.5, 1.4, "#f3e6cf", D); turm(0.5, 0.36, 1.2, "#e6c7c0", F.zinnober); turm(1.4, 0.34, 1.15, "#e6c7c0", F.gruen);
    eck(c, "#ecdccb", [-0.4, -0.1, -0.4, 0.66, 2.6, 0.66, 2.6, -0.1], 0.05);
    for (let i = 0; i < 8; i += 1) eck(c, "#ecdccb", [-0.4 + i * 0.4, 0.64, -0.4 + i * 0.4, 0.82, -0.2 + i * 0.4, 0.82, -0.2 + i * 0.4, 0.64], 0.035);
    form(c, "#3a2418", [0.94, -0.1, 0.94, 0.26, 1.12, 0.46, 1.3, 0.26, 1.3, -0.1], 0.04);
    c.restore();
  }
  function muehle(c, x, y, s, S) {
    c.save(); c.translate(x, y); c.scale(s, s);
    eck(c, "#ecdccb", [-0.42, 0, -0.3, 1.3, 0.3, 1.3, 0.42, 0], 0.055); eck(c, S.schnee ? F.weiss : F.zinnober, [-0.4, 1.28, 0, 1.85, 0.4, 1.28], 0.055); form(c, "#3a2418", [-0.12, 0, -0.12, 0.36, 0, 0.5, 0.12, 0.36, 0.12, 0], 0.03);
    for (let i = 0; i < 4; i += 1) { c.save(); c.translate(0, 1.36); c.rotate(i * Math.PI / 2 + 0.4); eck(c, F.weiss, [0.08, 0.16, 1.1, 0.24, 1.1, 0, 0.08, 0], 0.04); for (let j = 1; j < 5; j += 1) strich(c, TINTE, 0.02, [0.08 + j * 0.2, 0, 0.08 + j * 0.2, 0.2]); strich(c, TINTE, 0.05, [0, 0, 1.14, 0]); c.restore(); }
    kreis(c, GOLD, 0, 1.36, 0.09, 0.09, 0.035); c.restore();
  }
  function* landMalen(c, S, R, r, k) {
    // Drei Hügelreihen, hintereinander gestapelt statt verkürzt.
    const reihe = [[2.7, 0.9, 5.2], [1.75, 0.7, 4.1], [0.75, 0.55, 3.2]];
    for (let j = 0; j < 3; j += 1) {
      const [hoehe, hub, weit] = reihe[j], n = Math.ceil((R.x1 - R.x0) / weit) + 2, ver = r() * weit;
      for (let i = 0; i < n; i += 1) {
        const x = R.x0 - ver + i * weit, h = hoehe + (r() - 0.3) * hub;
        // Was auf dem Hügel steht, zuerst: Der Hügel verdeckt den Fuss.
        if (j === 0 && S.stadt && i === 2) stadt(c, x - 1.1, h - 0.2, 0.92, S);
        if (j === 0 && S.muehle && i === 2) muehle(c, x + 0.2, h - 0.12, 1.0, S);
        if (j < 2 && !(j === 0 && i === 2)) { const z = 1 + Math.floor(r() * 3); for (let q = 0; q < z; q += 1) baum(c, x + (q - (z - 1) / 2) * 0.95 + (r() - 0.5) * 0.3, h - 0.18 - Math.abs(q - (z - 1) / 2) * 0.2, 1.0 + r() * 0.5, S, r); }
        form(c, S.huegel[j], [x - weit * 0.72, -0.6, x - weit * 0.5, h * 0.55, x - weit * 0.2, h * 0.98, x + weit * 0.12, h * 1.04, x + weit * 0.5, h * 0.6, x + weit * 0.72, -0.6], 0.06);
        // Weisshöhung und Schraffur längs der Wölbung.
        c.save(); c.globalAlpha = 0.5; for (let q = 0; q < 3; q += 1) strich(c, S.schnee ? F.blassblau : "rgba(255,250,225,.75)", 0.045, [x - weit * (0.4 - q * 0.06), h * (0.5 - q * 0.12), x - weit * (0.18 - q * 0.03), h * (0.84 - q * 0.14), x + weit * 0.08, h * (0.92 - q * 0.14)], true); c.restore();
        for (let q = 0; q < 4; q += 1) { const a = x + (r() - 0.5) * weit * 0.8, b = h * (0.25 + r() * 0.4); strich(c, S.gras, 0.035, [a - 0.09, b + 0.13, a, b, a + 0.02, b + 0.17]); strich(c, S.gras, 0.035, [a, b, a + 0.11, b + 0.12]); }
      }
      yield;
    }
    // Der Boden, auf dem alle laufen.
    c.fillStyle = S.boden; c.fillRect(R.x0, -2, R.x1 - R.x0, 2.02); strich(c, TINTE, 0.05, [R.x0, 0.02, R.x1, 0.02]);
    for (let i = 0; i < (R.x1 - R.x0) * 2.4; i += 1) {
      const x = R.x0 + r() * (R.x1 - R.x0), y = -0.12 - r() * 0.85; strich(c, S.gras, 0.035, [x - 0.1, y + 0.15, x, y, x + 0.02, y + 0.2]); strich(c, S.gras, 0.035, [x, y, x + 0.12, y + 0.14]);
      if (i % 6 === 0 && !S.kahl) { const f = [F.zinnober, F.weiss, F.lapis][i % 3]; for (let q = 0; q < 5; q += 1) { c.fillStyle = f; c.beginPath(); c.arc(x + 0.3 + Math.cos(q * 1.257) * 0.06, y + 0.1 + Math.sin(q * 1.257) * 0.06, 0.045, 0, TAU); c.fill(); } c.fillStyle = stil(GOLD); c.beginPath(); c.arc(x + 0.3, y + 0.1, 0.035, 0, TAU); c.fill(); }
    }
    yield;
  }

  // Die Burg: Glockenturm, Bergfried, die Bastion mit der Schleuder, das Torhaus.
  function* burgMalen(c, S, R) {
    c.save(); c.beginPath(); c.rect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); c.clip();
    const dach = S.schnee ? F.weiss : F.lapis;
    const zinnen = (x0, x1, y, n, f) => { const w = (x1 - x0) / (n * 2 - 1); eck(c, f, [x0 - 0.06, y - 0.16, x0 - 0.06, y, x1 + 0.06, y, x1 + 0.06, y - 0.16], 0.045); for (let i = 0; i < n; i += 1) eck(c, f, [x0 + i * 2 * w, y, x0 + i * 2 * w, y + 0.32, x0 + (i * 2 + 1) * w, y + 0.32, x0 + (i * 2 + 1) * w, y], 0.05); };
    // Weiter links, wo es breit genug ist: noch ein Turm und ein Haus.
    if (R.x0 < -2.2) { quader(c, -3.4, 0, -2.1, 4.4, "#e2c3b8", "#eed8cc", 5); eckig(c, [-3.4, 0, -3.4, 4.4, -2.1, 4.4, -2.1, 0]); rand(c, 0.07); zinnen(-3.45, -2.05, 4.5, 3, "#eed8cc"); form(c, "#3a2418", [-2.95, 2.6, -2.95, 3.2, -2.75, 3.5, -2.55, 3.2, -2.55, 2.6], 0.05); }
    if (R.x0 < -3.6) { quader(c, -5.2, 0, -3.3, 2.9, "#d9c3b4", "#ecdccb", 7); eckig(c, [-5.2, 0, -5.2, 2.9, -3.3, 2.9, -3.3, 0]); rand(c, 0.07); zinnen(-5.3, -3.25, 3.0, 4, "#ecdccb"); }
    // Der Glockenturm: Die Glocke hängt offen (und lässt sich treffen).
    quader(c, -1.42, 0, 0.18, 5.4, "#ecdccb", "#f6ebdc", 2); eckig(c, [-1.42, 0, -1.42, 5.4, 0.18, 5.4, 0.18, 0]); rand(c, 0.075);
    c.fillStyle = S.zweit || "#8a5f1c"; c.fillRect(-1.34, 5.4, 1.44, 1.7); if (S.himmel === "gold") { c.fillStyle = stil(GOLD); c.fillRect(-1.34, 5.4, 1.44, 1.7); }
    eck(c, "#f6ebdc", [-1.5, 5.3, -1.5, 5.56, 0.26, 5.56, 0.26, 5.3], 0.055); for (const x of [-1.36, 0.0]) eck(c, "#f6ebdc", [x, 5.56, x, 7.0, x + 0.13, 7.0, x + 0.13, 5.56], 0.05);
    eck(c, "#f6ebdc", [-1.5, 6.98, -1.5, 7.2, 0.26, 7.2, 0.26, 6.98], 0.055); strich(c, TINTE, 0.09, [-1.3, 6.92, 0.06, 6.92]);
    eck(c, dach, [-1.6, 7.2, -0.62, 8.9, 0.36, 7.2], 0.075); c.save(); eckig(c, [-1.6, 7.2, -0.62, 8.9, 0.36, 7.2]); c.clip(); for (let j = 0; j < 6; j += 1) for (let i = 0; i < 9; i += 1) { c.strokeStyle = S.schnee ? "rgba(95,134,208,.5)" : "rgba(220,232,255,.6)"; c.lineWidth = 0.03; c.beginPath(); c.arc(-1.7 + i * 0.28 + (j % 2) * 0.14, 7.42 + j * 0.24, 0.14, Math.PI, TAU); c.stroke(); } c.restore();
    kreis(c, GOLD, -0.62, 8.98, 0.12, 0.12, 0.045); strich(c, TINTE, 0.05, [-0.62, 9.08, -0.62, 9.5]);
    for (const y of [3.4, 4.5]) form(c, S.licht ? GOLD : "#3a2418", [-0.82, y, -0.82, y + 0.42, -0.62, y + 0.62, -0.42, y + 0.42, -0.42, y], 0.05); strich(c, F.zinnober, 0.09, [-1.4, 5.06, 0.16, 5.06]); strich(c, F.zinnober, 0.05, [-1.4, 3.0, 0.16, 3.0]);
    yield;
    // Die Bastion.
    quader(c, -1.6, -0.02, 2.72, 2.1, "#d9c3b4", "#ecdccb", 4); eckig(c, [-1.6, 0, -1.6, 2.1, 2.72, 2.1, 2.72, 0]); rand(c, 0.08); strich(c, F.lapis, 0.1, [-1.56, 1.86, 2.68, 1.86]); strich(c, GOLD, 0.04, [-1.56, 1.86, 2.68, 1.86]);
    for (const x of [-0.7, 0.6]) form(c, "#3a2418", [x - 0.07, 0.7, x - 0.07, 1.3, x + 0.07, 1.3, x + 0.07, 0.7], 0.035);
    eck(c, "#f6ebdc", [-1.66, 2.02, -1.66, 2.24, 2.84, 2.24, 2.84, 2.02], 0.06);
    if (S.schnee) form(c, F.weiss, [-1.66, 2.22, -1.0, 2.36, 0, 2.3, 1.2, 2.38, 2.4, 2.32, 2.86, 2.22, 2.6, 2.14, -1.5, 2.14], 0.03);
    // Ein Wappen über dem Tor.
    form(c, F.zinnober, [1.35, 1.5, 1.35, 0.95, 1.65, 0.6, 1.95, 0.95, 1.95, 1.5, 1.65, 1.56], 0.055); strich(c, GOLD, 0.09, [1.44, 1.0, 1.65, 1.36, 1.86, 1.0]);
    c.restore(); yield;
  }

  function* rahmenMalen(c, S, R) {
    const d = 0.26, leiste = (x0, y0, x1, y1) => {
      const w = x1 - x0, h = y1 - y0, quer = w > h, l = quer ? w : h, n = Math.max(2, Math.round(l / 1.7));
      c.fillStyle = stil(GOLD); c.fillRect(x0, y0, w, h);
      for (let i = 0; i < n; i += 1) {
        const a = l / n * i, b = l / n, q = 0.055, x = quer ? x0 + a + q : x0 + q, y = quer ? y0 + q : y0 + a + q, W = quer ? b - q * 2 : w - q * 2, H = quer ? h - q * 2 : b - q * 2;
        c.fillStyle = i % 2 ? F.lapis : F.zinnober; c.fillRect(x, y, W, H);
        c.strokeStyle = "rgba(255,246,228,.85)"; c.lineWidth = 0.028; c.beginPath();
        for (let z = 0.12; z < b - 0.2; z += 0.22) { const s = Math.floor(z / 0.22) % 2 ? 0.045 : -0.045; if (quer) { c.moveTo(x + z, y + H / 2 - s); c.lineTo(x + z + 0.11, y + H / 2 + s); c.lineTo(x + z + 0.22, y + H / 2 - s); } else { c.moveTo(x + W / 2 - s, y + z); c.lineTo(x + W / 2 + s, y + z + 0.11); c.lineTo(x + W / 2 - s, y + z + 0.22); } }
        c.stroke();
      }
      c.strokeStyle = TINTE; c.lineWidth = 0.045; c.strokeRect(x0, y0, w, h);
    };
    leiste(R.x0 - d / 2, R.y0 - d, R.x1 + d / 2, R.y0); leiste(R.x0 - d / 2, R.y1, R.x1 + d / 2, R.y1 + d); yield;
    leiste(R.x0 - d / 2 - 0.02, R.y0, R.x0 + d / 2 - 0.02, R.y1); leiste(R.x1 - d / 2 + 0.02, R.y0, R.x1 + d / 2 + 0.02, R.y1);
    for (const [x, y] of [[R.x0, R.y0 - d / 2], [R.x1, R.y0 - d / 2], [R.x0, R.y1 + d / 2], [R.x1, R.y1 + d / 2]]) { kreis(c, GOLD, x, y, 0.36, 0.36, 0.055); kreis(c, F.lapis, x, y, 0.23, 0.23, 0.035); for (let i = 0; i < 4; i += 1) { c.save(); c.translate(x, y); c.rotate(i * 1.5708); form(c, F.weiss, [0, 0.03, -0.07, 0.11, 0, 0.2, 0.07, 0.11], 0.015); c.restore(); } }
    yield;
  }

  // Eine Ranke: ein geschwungener Stiel, an jedem Bogen eine Spirale mit Blatt.
  function* ranke(c, x0, y0, x1, y1, breit, r, saat = 0) {
    const l = Math.hypot(x1 - x0, y1 - y0), w = Math.atan2(y1 - y0, x1 - x0), n = Math.max(1, Math.round(l / (breit * 1.9)));
    c.save(); c.translate(x0, y0); c.rotate(w);
    const s = l / n, a = breit * 0.24;
    for (const [f, b] of [[TINTE, 0.13], [F.gruen, 0.07]]) { c.beginPath(); c.moveTo(0, 0); for (let i = 0; i < n; i += 1) { const v = i % 2 ? -1 : 1; c.bezierCurveTo(s * (i + 0.33), a * v * 1.6, s * (i + 0.66), a * v * 1.6, s * (i + 1), 0); } c.strokeStyle = f; c.lineWidth = b; c.lineCap = "round"; c.stroke(); }
    for (let i = 0; i < n; i += 1) {
      const v = i % 2 ? -1 : 1, x = s * (i + 0.42), y = a * v * 1.15, R = breit * 0.27;
      for (const [f, b] of [[TINTE, 0.11], [F.gruen, 0.055]]) { c.beginPath(); c.moveTo(x, y); for (let q = 0; q <= 22; q += 1) { const u = q / 22, h = -v * (Math.PI * 0.5 + u * 5.2), k = R * (1 - u * 0.72); c.lineTo(x + s * 0.3 + Math.cos(h) * k, y - v * R * 0.94 * 1 + Math.sin(h) * k * 1 + 0 * u); } c.strokeStyle = f; c.lineWidth = b; c.stroke(); }
      hinmalen(c, `blatt-${(i + saat) % 3}`, x + s * 0.3, y - v * R * 1.12, r() * 6, breit * 0.32);
      hinmalen(c, `blatt-${(i + saat + 1) % 2}`, x + s * 0.02, y + v * 0.03, v > 0 ? 0.5 : Math.PI - 0.5, breit * 0.26);
      for (let q = 0; q < 3; q += 1) { const px = x + s * (0.62 + q * 0.12), py = y + v * (0.1 + q * 0.09) * breit; strich(c, TINTE, 0.022, [x + s * 0.5, y * 0.8, px, py], true); kreis(c, GOLD, px, py, 0.075, 0.075, 0.028); }
      if (i % 2) yield;
    }
    c.restore();
  }

  function* randMalen(c, S, R, r, k) {
    const A = view, vers = S.vers;
    if (A.hoch) {
      // Unter dem Bild der Vers mit seiner Initiale, darunter das Randgeschehen.
      const x0 = R.x0 + 0.1, x1 = R.x1 - 0.1, oben = R.y0 - 1.35, platz = oben - (A.U + A.sicher / A.m) - 0.5;
      if (platz < 1.6) return;
      const zeilen = Math.min(vers.length, Math.max(2, Math.floor((platz - 0.2) / 1.0))), E = Math.min(2.7, platz * 0.8), breit = Math.max(...vers.map(schriftBreite));
      const h = Math.min(0.5, (x1 - x0 - E - 0.75) / breit), ab = Math.min(1.08, h * 2.15);
      initiale(c, vers[0][0], x0, oben - E, E, k, r); yield;
      for (let i = 0; i < zeilen; i += 1) {
        const y = oben - 0.62 * ab - i * ab - h * 0.6, x = x0 + E + 0.35;
        c.strokeStyle = "rgba(176,72,48,.32)"; c.lineWidth = 0.022; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y); c.moveTo(x, y + h); c.lineTo(x1, y + h); c.stroke();
        schreibe(c, i ? vers[i] : vers[0].slice(1), x, y, h, i % 2 ? "#5a2a18" : TINTE, 0.21); yield;
      }
      const unten = oben - Math.max(E, zeilen * ab) - 0.35, rest = unten - (A.U + A.sicher / A.m);
      if (rest > 2.4) {
        // Randgeschehen: Was die Mönche malten, wenn der Abt nicht hinsah.
        // Was übrig ist, füllt das Szenchen: so gross, wie es passt.
        const g = Math.min(1.75, Math.max(1, (rest - 0.9) / 2.7)), y = A.U + A.sicher / A.m + Math.max(0.75, (rest - 2.7 * g) * 0.62), mitte = (x0 + x1) / 2;
        yield* ranke(c, x0 + 0.2, y - 0.1, x1 - 0.2, y - 0.1, 0.72, r, k);
        c.save(); c.translate(mitte, y + 0.12); c.scale(g, g); szenchen(c, 0, 0, k); c.restore(); yield;
        if (rest > 7.4) { yield* ranke(c, x0 + 0.3, y + 2.5, x0 + 4.4, unten - 0.75, 0.8, r, k + 1); yield* ranke(c, x1 - 0.3, y + 2.5, x1 - 4.4, unten - 0.75, 0.8, r, k + 2); }
      }
      return;
    }
    // Quer: Ranken links und rechts, und wo Platz ist, der Vers in halben Zeilen.
    const links = R.x0 - A.L, rechts = A.R - R.x1;
    const spalte = (x0, x1, seite) => {
      const w = x1 - x0;
      return (function* f() {
        if (w > 4.2) {
          const halb = []; for (const z of (seite ? vers.slice(2) : vers.slice(0, 2))) { const t = z.split(" "), h = Math.ceil(t.length / 2); halb.push(t.slice(0, h).join(" "), t.slice(h).join(" ")); }
          const h = Math.min(0.46, (w - 0.7) / Math.max(...halb.map(schriftBreite))), E = seite ? 0 : 2.1;
          if (E) initiale(c, halb[0][0], x0 + 0.35, R.y1 - E, E, k, r);
          for (let i = 0; i < halb.length; i += 1) { schreibe(c, !seite && !i ? halb[i].slice(1) : halb[i], x0 + 0.35 + (E && !i ? 0.0 : 0), R.y1 - E - 0.95 - i * h * 2.3, h, i % 2 ? "#5a2a18" : TINTE, 0.21); yield; }
          yield* ranke(c, (x0 + x1) / 2, R.y0 + 0.2, (x0 + x1) / 2, R.y1 - E - 1.4 - halb.length * h * 2.3, Math.min(1.5, w * 0.4), r, k);
        } else if (w > 0.75) yield* ranke(c, (x0 + x1) / 2, R.y0 + 0.1, (x0 + x1) / 2, R.y1 - 0.1, Math.min(1.6, w * 0.82), r, k + seite);
      })();
    };
    yield* spalte(A.L + 0.12, R.x0 - 0.2, 0); yield* spalte(R.x1 + 0.2, A.R - 0.12, 1);
  }
  function initiale(c, z, x, y, e, k, r) {
    view.initiale = { x: x + e / 2, y: y + e / 2, e };
    // Die Initiale: Gold auf Lapis oder Zinnober, mit weissem Filigran.
    const f = k % 2 ? [F.zinnober, F.lapis] : [F.lapis, F.zinnober];
    eck(c, GOLD, [x, y, x, y + e, x + e, y + e, x + e, y], 0.06); eck(c, f[0], [x + 0.13, y + 0.13, x + 0.13, y + e - 0.13, x + e - 0.13, y + e - 0.13, x + e - 0.13, y + 0.13], 0.045);
    c.save(); c.beginPath(); c.rect(x + 0.13, y + 0.13, e - 0.26, e - 0.26); c.clip();
    for (let i = 0; i < 4; i += 1) { const a = x + e * (i % 2 ? 0.78 : 0.22), b = y + e * (i > 1 ? 0.76 : 0.24); c.strokeStyle = "rgba(255,246,228,.7)"; c.lineWidth = 0.03; c.beginPath(); for (let q = 0; q <= 30; q += 1) { const u = q / 30, w = u * 9 + i, l = e * 0.24 * (1 - u); c.lineTo(a + Math.cos(w) * l, b + Math.sin(w) * l); } c.stroke(); kreis(c, f[1], a, b, 0.07, 0.07, 0.02); }
    c.restore();
    const h = e * 0.52, b = schriftBreite(z) * h;
    schreibe(c, z, x + e / 2 - b / 2 + 0.03, y + e * 0.13 - 0.03, h, TINTE, 0.42); schreibe(c, z, x + e / 2 - b / 2, y + e * 0.13, h, GOLD, 0.34);
  }
  function szenchen(c, x, y, k) {
    const hase = (a, farbe, s = 1, dreh = 0) => { c.save(); c.translate(a, y); c.scale(s, 1); c.rotate(dreh); hinmalen(c, "bein", 0.06, 0.6, 0.35); hinmalen(c, "bein", -0.04, 0.6, -0.35); hinmalen(c, `rock-${farbe}`, 0, 0.6); hinmalen(c, "kopf", 0, 1.22); hinmalen(c, "speer", -0.1, 0.95, 0.06); hinmalen(c, "arm", 0, 1.0); c.restore(); };
    const schnecke = (a, s) => { c.save(); c.translate(a, y); c.scale(s, 1); hinmalen(c, "schnecke", 0, 0); hinmalen(c, "haus", 0.12, 0.92); hinmalen(c, "ritter", 0.1, 1.6); c.restore(); };
    const w = k % 5;
    if (w === 0) { schnecke(-2 + x, -1); hase(2.2 + x, "rot"); hase(3.4 + x, "blau"); } else if (w === 1) { hinmalen(c, "kuh", x - 1.6, y + 0.95); hase(x + 0.6, "gruen"); hase(x + 1.8, "rot"); hase(x + 3.0, "blau"); } else if (w === 2) { hinmalen(c, "storch", x, y + 1.5); hinmalen(c, "fluegel", x + 0.1, y + 1.6, 0.1); hase(x - 3, "blau", -1); hase(x + 3, "rot"); } else if (w === 3) { schnecke(x - 2.2, -1); schnecke(x + 2.2, 1); } else { hinmalen(c, "rumpf", x + 0.8, y + 1.15); hinmalen(c, "drachenfluegel", x + 1.0, y + 1.5); hinmalen(c, "hals", x - 0.6, y + 1.45); hinmalen(c, "drachenkopf", x - 1.1, y + 1.75); hase(x - 3.6, "rot", -1); }
  }

  // --- Der Vorrat: Die nächste Seite trocknet, bevor sie gebraucht wird ----
  const vorrat = new Map();     // Seite → { c, gang, fertig, oben }
  function seiteHolen(k, sofort = false) {
    let b = vorrat.get(k);
    if (!b) { const c = leinwand(view.pw, view.ph), g = c.getContext("2d", { alpha: false, willReadFrequently: maler.art === "gl" }); b = { c, g, gang: seiteMalen(g, k), fertig: false, oben: false }; vorrat.set(k, b); }
    if (sofort) { while (!b.fertig) if (b.gang.next().done) { b.fertig = true; b.gang = null; } if (!b.oben) { maler.lade(b.c, true); b.oben = true; } }
    return b;
  }
  function vorratLeeren() { for (const b of vorrat.values()) maler?.vergiss(b.c); vorrat.clear(); }
  // Der Browser merkt sich Striche nur und zöge sie alle erst beim ersten
  // Hinsehen – ein Ruck. Ein abgelesener Bildpunkt lässt ihn sofort malen.
  function trocknen(b) { if (maler.art === "gl") b.g.getImageData(0, 0, 1, 1); }
  function malTakt(ms = 3) {
    if (!view.rahmen || !maler) return;
    const k = state.seite, t0 = performance.now();
    for (const q of state.phase === "bereit" ? [k, 0, k + 1] : [k, k + 1]) {
      const b = seiteHolen(q);
      if (!b.fertig) { do { const zu = b.gang.next().done; trocknen(b); if (zu) { b.fertig = true; b.gang = null; break; } } while (performance.now() - t0 < ms); return; }
      if (!b.oben) { b.oben = maler.lade(b.c); return; }
    }
    for (const q of vorrat.keys()) if (q !== k && q !== k + 1 && q !== 0) { maler.vergiss(vorrat.get(q).c); vorrat.delete(q); }
  }

  // ---------------------------------------------------------------------------
  // Wirkung: Staub, Splitter, Fliegende, Zahlen
  // ---------------------------------------------------------------------------
  const wuerfele = Math.random;     // nur fürs Auge
  const zw = (a, b) => a + (b - a) * wuerfele();
  // Alles in festen Vorräten: Im Spiel entsteht nichts Neues.
  const vorratVon = (n, neu) => ({ l: Array.from({ length: n }, neu), i: 0 });
  const TEILE = vorratVon(260, () => ({ an: false, bild: "", x: 0, y: 0, vx: 0, vy: 0, g: 0, w: 0, vw: 0, s: 1, s1: 1, alt: 0, dauer: 1, a: 1, boden: false }));
  const FLIEGER = vorratVon(34, () => ({ an: false, bild: "", farbe: "rot", x: 0, y: 0, vx: 0, vy: 0, w: 0, vw: 0, s: 1, vs: 0, alt: 0, y0: 0 }));
  const ZAHLEN = vorratVon(12, () => ({ an: false, text: "", x: 0, y: 0, alt: 0, s: 1 }));
  const KRATER = vorratVon(26, () => ({ an: false, x: 0, y: 0, s: 1, alt: 0, w: 0 }));
  const naechstes = (V) => { V.i = (V.i + 1) % V.l.length; const t = V.l[V.i]; t.an = true; t.alt = 0; return t; };
  const leeren = (V) => { for (const t of V.l) t.an = false; };

  function teil(bild, x, y, vx, vy, s = 1, dauer = 0.6, g = 0, s1 = s, vw = 0, boden = false) {
    const t = naechstes(TEILE);
    t.bild = bild; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.g = g; t.s = s; t.s1 = s1; t.dauer = dauer; t.vw = vw; t.w = vw || bild === "wolke" ? zw(-0.6, 0.6) : 0; t.a = 1; t.boden = boden;
    return t;
  }
  function staub(x, y, n, k = 1) { for (let i = 0; i < n; i += 1) { const w = zw(0, Math.PI), v = zw(0.6, 2.6) * k; teil("wolke", x + zw(-0.3, 0.3) * k, y + zw(0, 0.25) * k, Math.cos(w) * v, Math.sin(w) * v * 0.7, 0.25 * k, zw(0.35, 0.7), -0.6, zw(0.55, 1.0) * k, zw(-1, 1)); } }
  function spritzer(bild, x, y, n, v, g = 14, s = 1) { for (let i = 0; i < n; i += 1) { const w = zw(0.15, Math.PI - 0.15), q = zw(0.4, 1) * v; teil(bild, x, y, Math.cos(w) * q, Math.sin(w) * q, zw(0.6, 1.2) * s, zw(0.5, 0.9), g, zw(0.6, 1) * s, zw(-14, 14), true); } }
  function flieger(bild, x, y, vx, vy, vs = 0, farbe = "rot") {
    const p = naechstes(FLIEGER);
    p.bild = bild; p.farbe = farbe; p.x = x; p.y = y; p.y0 = y; p.vx = vx; p.vy = vy; p.w = 0; p.vw = zw(5, 12) * (wuerfele() < 0.5 ? -1 : 1); p.s = 1; p.vs = vs;
    return p;
  }
  function zahl(plus, x, y) {
    // Was dicht nebeneinander steht, rückt auseinander.
    for (const o of ZAHLEN.l) if (o.an && o.alt < 0.35 && Math.abs(o.x - x) < 1.3 && Math.abs(o.y - y) < 1) y = o.y + 0.95;
    const z = naechstes(ZAHLEN); z.text = `+${plus}`; z.x = klemm(x, view.L + 0.9, view.R - 0.9); z.y = klemm(y, 1.6, view.O - 1.4); z.s = 0.78 + Math.min(1.1, plus * 0.075);
  }
  function wirkungTakt(dt) {
    for (const t of TEILE.l) {
      if (!t.an) continue;
      t.alt += dt; if (t.alt >= t.dauer) { t.an = false; continue; }
      t.vy -= t.g * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.w += t.vw * dt;
      if (t.g <= 0) { t.vx *= 1 - 2.6 * dt; t.vy *= 1 - 2 * dt; }
      if (t.boden && t.y < 0.05 && t.vy < 0) { t.y = 0.05; t.vy *= -0.3; t.vx *= 0.5; t.vw *= 0.4; }
    }
    for (const p of FLIEGER.l) {
      if (!p.an) continue;
      p.alt += dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt; p.s += p.vs * dt;
      if (p.y < view.U - 2 * p.s || p.alt > 5) p.an = false;
    }
    for (const z of ZAHLEN.l) if (z.an) { z.alt += dt; if (z.alt > 1.0) z.an = false; }
    for (const k of KRATER.l) if (k.an) k.alt += dt;
  }
  function wirkungLeeren() { leeren(TEILE); leeren(FLIEGER); leeren(ZAHLEN); leeren(KRATER); }

  // ---------------------------------------------------------------------------
  // Die Figuren zusammensetzen
  // ---------------------------------------------------------------------------
  const FARBEN = ["rot", "blau", "gruen"];
  const farbeVon = (id) => FARBEN[(id * 7 + 1) % 3];
  const sin = Math.sin, cos = Math.cos;

  // Ein Hase, die Füsse bei (x, y). ph: der Schritt; pose: marsch, traegt,
  // freut, wirr.
  function hase(x, y, ph, farbe, pose, helm, a = 1, kx = 1) {
    const s = sin(ph), hops = pose === "freut" ? Math.abs(sin(ph * 1.3)) * 0.55 : Math.abs(cos(ph)) * 0.07;
    rein(x, y + hops, pose === "wirr" ? sin(ph) * 0.13 : 0.03 * s, kx, 1);
    lege("bein", 0.07, 0.6, pose === "freut" ? 0.3 : s * 0.62, 1, 1, a);
    if (pose === "traegt") lege("arm", 0.06, 1.0, -1.25, 1, 1, a);
    lege(farbe === "rot" ? "rock-rot" : farbe === "blau" ? "rock-blau" : "rock-gruen", 0, 0.6, 0, 1, 1, a);
    lege("bein", -0.05, 0.6, pose === "freut" ? -0.3 : -s * 0.62, 1, 1, a);
    lege(helm ? "kopf-helm" : "kopf", 0, 1.2, pose === "wirr" ? sin(ph * 0.7) * 0.4 : 0.09 * sin(ph + 0.8), 1, 1, a);
    if (pose === "marsch" || pose === "wirr") lege("speer", -0.08, 0.94, pose === "wirr" ? 0.9 + 0.3 * s : 0.07 + 0.06 * cos(ph), 1, 1, a);
    if (pose === "freut") { lege("speer", -0.22, 1.35, 1.2 + 0.3 * s, 1, 1, a); lege("arm", 0.02, 1.02, -1.0 + 0.3 * s, 1, 1, a); } else lege("arm", 0.02, 1.0, pose === "traegt" ? -1.4 : 0.1 * s, 1, 1, a);
    raus();
  }
  // Dasselbe im Flug: alle viere von sich, und die Augen auch.
  function haseFliegt(p) {
    const q = p.alt * 24;
    rein(p.x, p.y, p.w, p.s, p.s);
    lege("bein", 0.07, -0.1, 1.0 + 0.5 * sin(q)); lege("arm", 0.04, 0.3, -1.6 + 0.6 * sin(q * 0.8));
    lege(p.farbe === "rot" ? "rock-rot" : p.farbe === "blau" ? "rock-blau" : "rock-gruen", 0, -0.1);
    lege("bein", -0.05, -0.1, -1.1 + 0.5 * cos(q)); lege("kopf", 0, 0.5, 0.3 * sin(q * 0.6)); lege("arm", 0.0, 0.3, 0.9 + 0.6 * cos(q));
    raus();
  }

  function feind(f, S, a) {
    const x = f.x, wirr = S.verwirrt > 0 && !f.luft, steht = f.steht > 0;
    const ph = wirr ? state.zeit * 5 + f.ph : x * 4.6 + f.ph, zitt = steht ? sin(state.zeit * 55) * 0.03 : 0;
    const freut = state.endet && !f.luft;
    if (!f.luft) lege("schatten", x, 0, 0, f.b * 1.25, 1.1, a);
    switch (f.art) {
      case "hase":
        if (S.tick - f.hopp < K.HOPP) { const h = sin((S.tick - f.hopp) / K.HOPP * Math.PI); hase(x + f.weich * 0.95 * h, (f.weich ? 0.75 : 1.35) * h, 0.9 + h * 0.5, farbeVon(f.id), "marsch", f.id % 3 === 0, a); } else if (freut) hase(x, 0, state.zeit * 9 + f.ph, farbeVon(f.id), "freut", f.id % 3 === 0, a);
        else hase(x, 0, ph, farbeVon(f.id), wirr ? "wirr" : "marsch", f.id % 3 === 0, a, wirr && sin(state.zeit * 3 + f.ph) > 0 ? -1 : 1);
        break;
      case "schnecke": {
        const z = 1 + 0.045 * sin(x * 5 + f.ph);
        rein(x, 0, 0, z, 2 - z); lege("schnecke", 0, 0, 0, 1, 1, a); raus();
        lege("haus", 0.14 + x + zitt * 2, 0.86, 0.05 * sin(x * 5) + zitt, 0.95, 0.95, a); lege("ritter", x + 0.12, 1.56 + zitt, 0.06 * sin(x * 5 + 1) + (wirr ? 0.3 * sin(ph) : 0), 0.86, 0.86, a);
        break;
      }
      case "leiter":
        {
          const h = S.tick - f.hopp < K.HOPP ? sin((S.tick - f.hopp) / K.HOPP * Math.PI) : 0, X = x + f.weich * 0.95 * h, Y = (f.weich ? 0.75 : 1.35) * h;
          hase(X + 0.72, Y, ph * 0.8 + 1.5, farbeVon(f.id), "traegt", false, a); hase(X - 0.72, Y, ph * 0.8, farbeVon(f.id + 1), "traegt", true, a);
          lege("leiter", X, Y + 1.5 + 0.05 * sin(ph), 0.03 * sin(ph * 0.5), 1, 1, a);
        }
        break;
      case "turm": {
        // Kippt um den hinteren Fuss.
        rein(x + f.b, 0, -f.kipp); rein(-f.b, 0.02 * Math.abs(sin(x * 6)), 0.012 * sin(x * 4) + zitt * 0.4);
        const h = f.faellt ? 0.25 * sin(state.zeit * 40) : 0.08 * sin(state.zeit * 5 + f.ph);
        if (f.faellt) { hase(0.3, 4.5, state.zeit * 14, "gruen", "freut", false, a); hase(-0.45, 4.5, state.zeit * 13, "rot", "freut", true, a); } else { lege("speer", 0.1, 5.35, 0.5, 1, 1, a); lege("kopf", 0.42, 5.12, h, 0.95, 0.95, a); lege("kopf-helm", -0.36, 5.12, -h, 0.95, 0.95, a); }
        lege("turm", 0, 0, 0, 1, 1, a); lege("wimpel", 0.72, 5.1, 0.06 * sin(state.zeit * 6), 1, 1, a);
        rein(0.36, 3.02, h, 0.62, 0.62); lege("kopf", 0, 0, 0, 1, 1, a); raus(); rein(-0.38, 3.0, -h, 0.62, 0.62); lege("kopf-helm", 0, 0, 0, 1, 1, a); raus();
        lege("rad", -0.6, 0.42, x / 0.42, 1, 1, a); lege("rad", 0.62, 0.42, x / 0.42 + 1, 1, 1, a);
        raus(); raus();
        break;
      }
      case "kroete": {
        for (let i = 0; i < 4; i += 1) { const q = ph * 1.2 + i * 1.4, X = x - 1.02 + i * 0.68; lege("bein", X + 0.12, 0.62, sin(q) * 0.5, 1, 1, a); lege("bein", X, 0.62, -sin(q) * 0.5, 1, 1, a); lege(`rock-${FARBEN[i % 3]}`, X, 0.62, 0, 1, 0.8, a); }
        const auf = wirr ? 0.25 + 0.1 * sin(ph) : 0; for (let i = 0; i < 4 && wirr; i += 1) lege("kopf", x - 1.02 + i * 0.68, 1.12, 0, 0.9, 0.9, a);
        lege("schilde", x, 0.05 * sin(ph * 1.2) + auf + zitt, zitt * 0.5, 1, 1, a);
        break;
      }
      case "schleuder": {
        // Spannen: Der Löffel geht nach hinten hinunter, dann schnellt er vor.
        const u = f.lade > 0 ? f.lade / 150 : 0, w = f.lade > 0 ? 1.5 - 1.95 * Math.min(1, u * 1.15) ** 0.8 : f.lade < 0 ? 1.5 + 0.6 * Math.exp((-90 - f.lade) * 0.06 * -1) * 0 + 0.5 * Math.max(0, (-60 - f.lade) / 30) : 1.5;
        hase(x + 1.35, 0, f.lade ? state.zeit * 6 : ph, farbeVon(f.id), f.lade < 0 ? "freut" : "traegt", true, a);
        rein(x + zitt, 0); rein(0.05, 1.56, w, -1, 1); lege("loeffel", 0, 0, 0, 1, 1, a); if (f.lade > 40) { const g = klemm((f.lade - 40) / 30, 0, 1); lege("glut", -1.24, 0.22, 0, 0.9 * g, 0.9 * g, a * (0.7 + 0.3 * sin(state.zeit * 30))); lege("glutstein", -1.24, 0.28, state.zeit * 3, 0.8 * g, 0.8 * g, a); } raus();
        lege("wagen", 0, 0, 0, 1, 1, a); lege("rad", -0.7, 0.36, x / 0.4, 0.85, 0.85, a); lege("rad", 0.7, 0.36, x / 0.4, 0.85, 0.85, a); raus();
        break;
      }
      case "storch": {
        const q = state.zeit * 9 + f.ph, w = 0.25 + 0.75 * sin(q);
        rein(x, f.y - 0.05 * cos(q), 0.05 * sin(q * 0.5));
        lege("fluegel", 0.05, 0.12, 0.35 + w * 0.5, 0.9, w < 0 ? -0.8 : 0.95, a * 0.8);
        if (!f.tat) { seil("seil", -0.05, -0.1, -0.12, -0.62, 0.05, a); lege("bombe", -0.12, -0.98, 0.12 * sin(q * 0.4), 1, 1, a); lege("funke", 0.08, -0.46, state.zeit * 9, 0.7 + 0.3 * sin(state.zeit * 40), 0.7, a); }
        lege("storch", 0, 0, 0, 1, 1, a); lege("affe", 0.12, 0.34, 0.1 * sin(q * 0.5), 0.92, 0.92, a);
        lege("fluegel", 0.0, 0.05, 0.05 + w * 0.6, 1, w < 0 ? -0.85 : 1, a);
        raus();
        break;
      }
      case "ramme": {
        for (let i = 0; i < 3; i += 1) { const q = ph + i * 2, X = x - 0.8 + i * 0.8; lege("bein", X + 0.1, 0.6, sin(q) * 0.55, 1, 1, a); lege(`rock-${FARBEN[i]}`, X, 0.6, 0, 1, 1, a); lege("bein", X, 0.6, -sin(q) * 0.55, 1, 1, a); }
        const st = 0.18 * sin(state.zeit * 5.5);
        seil("seil", x - 0.9, 1.5, x - 0.9 + st, 1.05, 0.06, a); seil("seil", x + 0.9, 1.5, x + 0.9 + st, 1.05, 0.06, a);
        lege("balken", x + st, 1.02, 0.02 * sin(state.zeit * 5.5), 1, 1, a);
        lege(f.hp <= 1 ? "dach-kaputt" : "dach", x + zitt, zitt, zitt * 0.6, 1, 1, a); if (f.hp === 2) lege("krater", x + 0.3, 1.9, 0.4, 0.45, 1.1, a);
        lege("rad", x - 1.15, 0.4, x / 0.4, 0.95, 0.95, a); lege("rad", x + 1.15, 0.4, x / 0.4 + 1, 0.95, 0.95, a);
        break;
      }
      case "drache": drache(x, f.y, f, a, 1); break;
      default:
    }
    if (wirr) for (let i = 0; i < 3; i += 1) { const w = state.zeit * 6 + i * 2.1; lege("stern", x + cos(w) * 0.5, f.h + 0.35 + sin(w) * 0.12, w, 0.3); }
  }

  function drache(x, y, f, a, s, blick = 0) {
    const t = state.zeit, u = f && f.lade > 0 ? f.lade / 130 : 0, zeigt = f && f.steht > 0 ? sin(t * 50) * 0.1 : 0, sp = f && f.lade < 0 && f.lade > -118 && f.lade < -70 ? 1 : 0;
    rein(x, y, zeigt * 0.4 + blick, s, s);
    const schlag = sin(t * 5.2);
    lege("drachenfluegel", 0.5, 0.35, -0.2 + 0.45 * schlag, 0.85, 0.85, a * 0.85);
    // Der Schwanz, der Rumpf, der Hals: alles schlängelt.
    let px = 1.1, py = 0, w = 0; for (let i = 0; i < 5; i += 1) { w = 0.35 * sin(t * 3 - i * 0.9) - 0.1; if (i < 4) lege("hals", px, py, 0, 0.92 - i * 0.14, 0.92 - i * 0.14, a); else lege("schwanz", px - 0.1, py, w, 0.95, 0.95, a); px += cos(w) * (0.42 - i * 0.03); py += sin(w) * 0.42; }
    lege("rumpf", 0.35, 0, 0.05 * schlag, 0.88, 0.88, a);
    // Holt er Luft, zieht er den Kopf zurück und glüht; dann schnellt er vor.
    const kx = -1.5 + 0.55 * u - 0.4 * sp, ky = 0.95 + 0.35 * u - 0.5 * sp + 0.1 * sin(t * 2.6);
    for (let i = 0; i < 6; i += 1) { const q = i / 5, X = lerp(-0.7, kx + 0.3, q), Y = lerp(0.1, ky - 0.1, q) + 0.22 * sin(q * 3.1 + t * 2.6) * (1 - q); lege("hals", X, Y, 0, 0.95 - q * 0.18, 0.95 - q * 0.18, a); if (u > 0.2 && Math.abs(q - (u * 1.6 % 1)) < 0.2) lege("glut", X, Y, 0, 0.55, 0.55, a); }
    if (u > 0.1) lege("glut", kx - 0.7, ky - 0.1, 0, 0.5 + u, 0.5 + u, a * u);
    lege("drachenkopf", kx, ky, 0.12 * sin(t * 2.6 + 1) - 0.25 * u + 0.35 * sp, 1, 1 + 0.12 * u, a);
    lege("drachenfluegel", 0.2, 0.3, 0.1 + 0.5 * schlag, 1, 1, a);
    raus();
  }

  // Der getroffene Angreifer: seine Teile fliegen in hohem Bogen von der Seite.
  function zerlegen(f, e) {
    const v = klemm(Math.hypot(e.vx || 0, e.vy || 0) / 15, 0.35, 1.1), r = (e.vx || 0) >= 0 ? 1 : -1;
    const wurf = (bild, x, y, k = 1, farbe = "rot") => flieger(bild, x, y, r * zw(1.2, 5.4) * v + zw(-0.8, 0.8), zw(8.5, 14) * (0.62 + 0.38 * v) * k, wuerfele() < 0.32 ? (bild === "hase" || bild === "ritter" ? zw(0.7, 1.5) : zw(0.1, 0.4)) : zw(-0.05, 0.2), farbe);
    const y = f.y;
    switch (f.art) {
      case "hase": wurf("hase", f.x, 0.8, 1, farbeVon(f.id)); if (wuerfele() < 0.6) wurf("speer", f.x, 1, 0.8); break;
      case "leiter": wurf("hase", f.x - 0.7, 0.8, 1, farbeVon(f.id + 1)); wurf("hase", f.x + 0.7, 0.8, 0.9, farbeVon(f.id)); wurf("leiter", f.x, 1.5, 0.8); break;
      case "schnecke": wurf("ritter", f.x, 1.7, 1.05); wurf("haus", f.x, 0.9, 0.75); wurf("schnecke", f.x, 0.4, 0.55).vw *= 0.5; break;
      case "kroete": for (let i = 0; i < 4; i += 1) { const w = FARBEN[i % 3]; wurf("hase", f.x - 1 + i * 0.7, 0.7, zw(0.75, 1.1), w); } wurf("schilde", f.x, 1.2, 0.85).vw *= 0.4; wurf("rundschild", f.x + 1, 1.1); break;
      case "schleuder": wurf("hase", f.x + 1.3, 0.8, 1, farbeVon(f.id)); wurf("wagen", f.x, 0.5, 0.6).vw *= 0.5; wurf("loeffel", f.x, 1.6, 1); wurf("rad", f.x - 0.7, 0.4, 0.9); spritzer("splitter", f.x, 1, 10, 9); break;
      case "storch": { const p = wurf("storch", f.x, y, 0.45); p.vw *= 0.5; wurf("affe", f.x, y + 0.4, 0.75); for (let i = 0; i < 8; i += 1) teil("wolke", f.x + zw(-0.6, 0.6), y + zw(-0.4, 0.4), zw(-2, 2), zw(-0.5, 2), 0.2, zw(0.5, 1), 0.6, 0.4, 2); break; }
      case "ramme": for (let i = 0; i < 3; i += 1) wurf("hase", f.x - 0.8 + i * 0.8, 0.8, zw(0.8, 1.1), FARBEN[i]); wurf("dach-kaputt", f.x, 1.2, 0.7).vw *= 0.35; wurf("balken", f.x, 1, 0.85).vw *= 0.4; wurf("rad", f.x - 1, 0.4); wurf("rad", f.x + 1, 0.4); spritzer("splitter", f.x, 1, 16, 11); break;
      case "turm": spritzer("splitter", f.x + 3.4, 0.6, 18, 10); for (let i = 0; i < 4; i += 1) wurf("hase", f.x + zw(3.5, 5.6), 0.6, zw(0.6, 0.9), FARBEN[i % 3]); wurf("rad", f.x + 1, 0.6, 0.8); wurf("rad", f.x + 1.6, 0.6, 0.6); staub(f.x + 2, 0.2, 5, 1.6); staub(f.x + 4.6, 0.2, 7, 1.9); break;
      default:
    }
  }

  // ---------------------------------------------------------------------------
  // Die Burg bewegt sich
  // ---------------------------------------------------------------------------
  const ARM = { w: 0, st: 0, seilw: 0 };
  function schleuder(S, rest) {
    const n = S.n + rest, ruhe = kern.WURF[0].be;
    // st: wo der Stein auf seinem Kreis ist; w: wohin der Arm zeigt (er eilt voraus).
    let st, voraus, liegt = 1;
    if (S.arm === "schwung") { st = kern.armBei(S, Math.min(n, K.N3)); voraus = 0.4 * (1 - klemm((n - 18) / 40, 0, 1.25)); } else if (S.arm === "rueck") { st = kern.zurueck(n).be; voraus = -0.1 + 0.3 * klemm(n / 30, 0, 1); } else if (S.arm === "laden") {
      // Nach dem Wurf wippt der Arm aus und wird wieder heruntergezogen.
      const u = klemm(n / K.LADEN, 0, 1), von = S.armVon - 0.35 * sin(Math.min(1, u * 3.4) * Math.PI) * (1 - u), k = klemm((u - 0.16) / 0.74, 0, 1);
      st = lerp(von, ruhe, k * k * (3 - 2 * k)); voraus = 0.4 * k; liegt = klemm((u - 0.62) / 0.3, 0, 1);
    } else { st = ruhe; voraus = 0.4; }
    if (S.arm === "bereit" && state.phase !== "ende") st += 0.012 * sin(state.zeit * 2.1);
    const w = st - voraus, C = cos(w), N = sin(w), L = 1.84;
    ARM.w = w; ARM.st = st;
    const sx = K.PX + K.RHO * cos(st), sy = K.PY + K.RHO * sin(st), tx = K.PX + C * L, ty = K.PY + N * L;
    const boden = K.PY - 1.66;
    // Das Gewicht hängt am kurzen Ende und pendelt nach.
    const gx = K.PX - C * 0.88, gy = K.PY - N * 0.88;
    lege("bock", K.PX + 0.09, boden + 0.05, 0, 0.97, 1, 0.75);
    lege("gewicht", gx, gy, state.pendel, 0.92);
    lege("arm-gross", K.PX, K.PY, w + Math.PI, 1);
    lege("bock", K.PX, boden);
    // Die Schlinge: zwei Seile und der Stein darin.
    const leer = S.arm === "laden";
    if (!leer) { seil("seil", tx, ty, sx - 0.2 * cos(st + 1.57), sy - 0.2 * sin(st + 1.57), 0.05); seil("seil", tx, ty, sx + 0.2 * cos(st + 1.57), sy + 0.2 * sin(st + 1.57), 0.05); kugelBild(S.kugel, sx, sy, st, 1); lege("schlinge", sx, sy - 0.12, st - ruhe, 1.1); } else {
      const q = K.PX + K.RHO * cos(ruhe), z = K.PY + K.RHO * sin(ruhe), wx = tx - 0.42 * cos(w + 0.5), wy = ty - 0.55;
      const ex = lerp(wx, q, liegt), ey = lerp(wy, z, liegt); seil("seil", tx, ty, ex, ey, 0.05); lege("schlinge", ex, ey - 0.1, 0, 0.9);
      if (liegt > 0) { const b = 1 - liegt; kugelBild(S.kugel, q - 0.55 * b, z + 0.75 * b, b * 3, 0.55 + 0.45 * liegt); }
    }
    // Der Knecht: duckt sich, wenn es saust, sonst rollt er Steine heran.
    const duck = S.arm === "schwung" ? 0.6 : 1, h = Math.abs(sin(state.zeit * 3)) * 0.04;
    lege("knecht", -1.18, boden + 0.02 + h, S.arm === "laden" ? -0.18 * sin(klemm(n / K.LADEN, 0, 1) * 3.14) : 0, 0.92, 0.92 * (state.duck = lerp(state.duck ?? 1, duck, 0.35)));
  }
  function kugelBild(art, x, y, w, s, a = 1) {
    if (art === "stein") lege("stein", x, y, w, s, s, a);
    else if (art === "kuh") lege("kuh", x, y, w * 0.5, 0.95 * s, 0.95 * s, a);
    else if (art === "bienen") { lege("fass", x, y, w, s, s, a); for (let i = 0; i < 4; i += 1) { const q = state.zeit * 7 + i * 1.6; lege("biene", x + cos(q) * 0.6, y + sin(q * 1.3) * 0.5, 0, sin(q) > 0 ? 1 : -1, 1, a); } } else { lege("glut", x, y + 0.2, 0, 0.9 * s, 0.9 * s, a * 0.8); lege("pech", x, y, w * 0.25, s, s, a); }
  }

  // Der Anfänger sieht ein Stück der Bahn: Punkte, die aus der Schlinge laufen.
  function bahnZeigen(S) {
    if (!state.neuling || S.arm !== "schwung" || state.demo || state.phase === "zuschauen") return;
    const n = Math.round(S.n);
    if (n < K.N0 - 4) return;
    const P = kern.WURF[klemm(n, K.N0, K.N3)];
    for (let i = 1; i <= 11; i += 1) { const t = i * 0.075, x = P.x + P.vx * t, y = P.y + P.vy * t - K.G * 0.5 * t * t; if (y < 0.1) break; lege("punkt", x, y, 0, 2.1 - i * 0.09, 2.1 - i * 0.09, 1 - i * 0.06); }
  }

  // ---------------------------------------------------------------------------
  // Die Szene
  // ---------------------------------------------------------------------------
  function szene(S, rest) {
    const R = view.rahmen, t = state.zeit, dtr = rest * DT;
    // Tintenkrater
    for (const k of KRATER.l) if (k.an) { const q = klemm(k.alt / 0.09, 0, 1); lege("krater", k.x, k.y, k.w, k.s * (0.4 + 0.6 * q), k.s * (0.4 + 0.6 * q), 0.92); }
    rankeZeigen(R);
    // --- Die Burg
    lege("glocke", K.GX, K.GY + 0.5, state.glocke, 1.02);
    schleuder(S, rest);
    if (state.endet) { const u = state.zeit - state.endet; if (u > 0.3) { const q = klemm((u - 0.3) / 0.25, 0, 1); lege("fahne", 2.2, 2.2, (1 - q) * -1.2 + 0.05 * sin(t * 7), 1, q); } }
    if (state.torAuf < 1) lege("tor", 1.5, 0, 0, 1, 1); if (state.torAuf > 0) lege("truemmer", 2.1, 0, 0, 0.7, 0.7);
    // Die Mauer: steht, wackelt, stürzt ein, wächst auf der neuen Seite nach.
    if (S.mauer) { const q = klemm(state.mauerDa, 0, 1); rein(K.MAUER - 0.45, 0, 0, 1, q < 1 ? q * (1.25 - 0.25 * q) : 1); lege("mauer"); raus(); } else {
      const u = (S.tick - S.mauerSeit) * DT;
      if (u < 0.45) { const q = u / 0.45; rein(K.MAUER - 0.45, 0, 0.5 * q * q, 1 + 0.2 * q, 1 - 0.85 * q * q); lege("mauer"); raus(); }
      lege("truemmer", K.MAUER - 0.5, 0, 0, 1, klemm(u / 0.3, 0, 1));
    }
    // --- Was brennt und sticht
    for (const z of S.zonen) {
      const rst = klemm((z.bis - S.tick) / 40, 0, 1), auf = klemm((S.tick - z.ab) / 14, 0, 1);
      if (z.art === "pech") { lege("krater", z.x, 0.02, 0, 1.7 * auf, 1.3); for (let i = 0; i < 9; i += 1) { const u = (i - 4) / 4, h = (0.75 + 0.35 * sin(t * 13 + i * 2.2)) * rst * auf * (1.25 - 0.5 * Math.abs(u)); lege("flamme", z.x + u * z.b, 0, 0.14 * sin(t * 9 + i), i % 2 ? 1 : -1, h * 1.35); } lege("glut", z.x, 0.6, 0, 2.3, 1.4, 0.5 * rst); }
    }
    // --- Das Heer: die Grossen zuerst, damit niemand hinter ihnen verschwindet
    for (let p = 0; p < 2; p += 1) for (const f of S.feinde) {
      if (f.weg || (f.art === "turm" || f.art === "drache" || f.art === "ramme") !== (p === 0)) continue;
      const a = Math.min(1, f.alt * DT / 0.3, klemm((R.x1 + 0.5 - f.x + f.b * 0.5) / 1.1, 0, 1));
      if (a > 0) feind(f, S, f.faellt ? 1 : a);
    }
    if (state.drachenflug) {
      // Der Drache kriecht aus der Initiale, wächst und fliegt aussen herum davon.
      const D = state.drachenflug, u = (t - D.t0) / 2.6;
      if (u >= 1) state.drachenflug = null; else if (u > 0) { const I = view.initiale || { x: view.L + 2, y: view.U + 2 }, q = u * u * (3 - 2 * u), hoch = view.hoch ? view.U * 0.35 : view.O + 0.5, x = (1 - q) * (1 - q) * I.x + 2 * q * (1 - q) * 6 + q * q * (view.R + 4), y = (1 - q) * (1 - q) * I.y + 2 * q * (1 - q) * hoch + q * q * 3.4; rein(x, y, 0, -1, 1); drache(0, 0, null, klemm(u * 8, 0, 1), 0.3 + 0.75 * q, 0.2 * sin(u * 6)); raus(); }
    }
    // --- Steine
    for (const st of S.steine) {
      const x = st.x + st.vx * dtr, y = Math.max(st.boden ? st.r : -9, st.y + st.vy * dtr), v = Math.hypot(st.vx, st.vy);
      if (y < 2.5) lege("schatten", x, 0, 0, 0.6, 1, 0.8);
      if (v > 5 && !st.boden) lege(st.art === "pech" ? "feuerschweif" : "schweif", x, y, Math.atan2(-st.vy, -st.vx), klemm(v / 17, 0.3, 1), st.art === "kuh" ? 1.8 : 1, klemm((v - 5) / 7, 0, 0.85));
      kugelBild(st.art, x, y, st.dreh, 1);
    }
    for (const g of S.fremde) {
      if (g.art === "stein") {
        const u = Math.min(1, (g.alt + rest) / g.T), x = lerp(g.x0, g.x1, u), y = lerp(g.y0, g.y1, u) + 4 * g.H * u * (1 - u), vx = g.x1 - g.x0, vy = g.y1 - g.y0 + 4 * g.H * (1 - 2 * u);
        lege("glut", x, y, 0, 1.0, 1.0, 0.8); lege("feuerschweif", x, y, Math.atan2(-vy, -vx), 1, 1.2); lege("glutstein", x, y, t * 6, 1.05);
        // Wo er einschlägt, zittert der Boden schon.
        if (Math.sin(t * 16) > -0.2) lege("ring", g.x1, g.y1, t, 0.35 + 0.5 * (1 - u), 0.35 + 0.5 * (1 - u), 0.8);
      } else if (g.art === "bombe") { lege("bombe", g.x, g.y, g.alt * 0.05); lege("funke", g.x + 0.1, g.y + 0.5, t * 9, 1); } else drache(g.x, g.y + 0.6, null, 1, 1, -g.alt * 0.02);
    }
    for (const z of S.zonen) if (z.art === "bienen") { const rst = klemm((z.bis - S.tick) / 40, 0, 1); for (let i = 0; i < 22; i += 1) { const q = t * (5 + (i % 5)) + i * 2.4; lege("biene", z.x + sin(q * 0.7 + i) * z.b * (0.4 + 0.6 * ((i * 37 % 100) / 100)), 0.9 + sin(q * 1.1) * 0.8 + (i % 4) * 0.2, 0.3 * sin(q), cos(q) > 0 ? 1.2 : -1.2, 1.2, rst); } }
    bahnZeigen(S);
    // --- Wirkung, zuvorderst
    for (const p of TEILE.l) if (p.an) { const u = p.alt / p.dauer, s = lerp(p.s, p.s1, Math.min(1, u * 1.6)); lege(p.bild, p.x, p.y, p.w, s, s, u > 0.55 ? (1 - u) / 0.45 : 1); }
    for (const p of FLIEGER.l) if (p.an) { if (p.bild === "hase") haseFliegt(p); else lege(p.bild, p.x, p.y, p.w, p.s, p.s); }
    if (state.endet && state.ring) { const u = klemm((t - state.endet - 0.12) / 0.16, 0, 1); if (u > 0) lege("ring", state.ring.x, state.ring.y, 0, state.ring.s * (1.7 - 0.7 * u), state.ring.s * (1.7 - 0.7 * u), u); }
    for (const z of ZAHLEN.l) if (z.an) { const u = z.alt, s = z.s * (u < 0.09 ? 0.4 + 0.9 * u / 0.09 : u < 0.17 ? 1.3 - 0.3 * (u - 0.09) / 0.08 : 1), y = z.y + 1.1 * (1 - (1 - Math.min(1, u)) ** 3), n = z.text.length; for (let i = 0; i < n; i += 1) lege(`z${z.text[i]}`, z.x + (i - (n - 1) / 2) * 0.6 * s, y, 0, s, s, u > 0.72 ? (1 - u) / 0.28 : 1); }
    if (state.rubrik) {
      const u = t - state.rubrik.t0, D = 2.5;
      if (u >= D) state.rubrik = null; else { const q = u < 0.22 ? 1 - (1 - u / 0.22) ** 3 : u > D - 0.2 ? (D - u) / 0.2 : 1, s = view.hoch ? 1 : 0.92; lege(`rubrik-${state.rubrik.art}`, view.hoch ? 7.1 : 7.6, view.rahmen.y1 - (view.hoch ? 1.75 : 1.5), 0.012 * sin(t * 2), q * s, s * (0.9 + 0.1 * q), Math.min(1, q * 1.5)); }
    }
  }

  // Die Ranke wächst mit jedem Treffer ein Blatt weiter um das Bild.
  function rankeZeigen(R) {
    const n = Math.min(state.ranke, 64), w = R.x1 - R.x0, h = R.y1 - R.y0, um = 2 * (w + h), je = Math.min(0.62, um / 64);
    let ax = 0, ay = 0;
    for (let i = 0; i <= Math.ceil(n); i += 1) {
      let s = i * je, x, y, wi, nx, ny; const wel = 0.12 * sin(i * 1.7);
      if (s < w) { x = R.x0 + s; y = R.y0 - 0.13; nx = 0; ny = 1; wi = 0; } else if ((s -= w) < h) { x = R.x1; y = R.y0 + s; nx = 1; ny = 0; wi = 1.57; } else if ((s -= h) < w) { x = R.x1 - s; y = R.y1 + 0.13; nx = 0; ny = 1; wi = 3.14; } else { s -= w; x = R.x0; y = R.y1 - s; nx = 1; ny = 0; wi = 4.71; }
      x += nx * wel; y += ny * wel;
      if (i && i <= n) seil("stiel", ax, ay, x, y, 0.09);
      ax = x; ay = y;
      const da = klemm(n - i + 1, 0, 1);
      if (i < n + 1 && da > 0) { const g = da < 1 ? da * (1.4 - 0.4 * da) : 1; lege(`blatt-${i % 5 === 4 ? 2 : i % 2}`, x, y, wi + (i % 2 ? 0.5 : -2.6), 0.62 * g); if (i % 3 === 2) lege("beere", x + 0.2 * nx, y + 0.22 * ny, 0, 1.2 * g); }
    }
  }

  // --- Das Bild ------------------------------------------------------------
  function zeichnen() {
    if (!maler || !view.rahmen) return;
    const S = lauf(), m = view.m * view.dpr;
    const seite = titelLiegt() ? titelHolen() : seiteHolen(state.seite, true).c;
    // Der Schein: eine Kerze links oben, die flackert und dem Stein nachschaut.
    const fl = 0.012 * sin(state.zeit * 9.1) + 0.008 * sin(state.zeit * 14.7), kx = 0.5 + 0.34 * sin(state.zeit * 0.55) + state.schein * 0.2, ky = 0.36 + 0.1 * sin(state.zeit * 0.83);
    maler.beginn(kx, ky, 1 + state.blitz, 1.06 + fl + 0.12 * state.blitz, view.hoch ? 0.22 : 0.17);
    maler.seite(seite);
    grund(m, 0, 0, -m, view.ox * view.dpr, view.oy * view.dpr);
    if (!titelLiegt()) szene(S, state.rest / K.TAKT_MS);
    maler.aus();
    if (state.wende) {
      const u = klemm((state.zeit - state.wende.t0) / state.wende.dauer, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u), r = 0.1;
      const f = 1.12 - 1.5 * e;
      maler.wende(f, r, view.hoch ? 0.22 * (1 - e) : 0.12 * (1 - e));
      if (u >= 1) state.wende = null;
    }
    maler.schluss();
    zeichneGeister();
  }

  // Die Gegner: Jeder steht mit seiner kleinen Schleuder auf einer Wolke oben
  // im Bild und wirft, wie er damals geworfen hat – in seiner Farbe, mit
  // Namen, auf einem eigenen Blatt über dem Bild (nur da, wenn es sie gibt).
  const WOLKEN = [[5.6, 0], [10.6, 0.15], [8.1, -0.1], [12.6, -0.05], [4.5, 1.65], [9.4, 1.75], [6.9, 1.6], [11.8, 1.7]];
  function zeichneGeister() {
    const orte = gegner && state.phase === "spiel" && !state.endet ? window.LernappGeist?.orte?.(gegner) || [] : [];
    if (!orte.length && !schild) return;
    if (!schild) { schild = document.createElement("canvas"); schild.className = "bur-schild"; schild.setAttribute("aria-hidden", "true"); feld.append(schild); }
    const d = Math.min(2, view.dpr), w = Math.round(view.cssW * d), h = Math.round(view.cssH * d), g = schild.getContext("2d");
    if (schild.width !== w || schild.height !== h) { schild.width = w; schild.height = h; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); }
    const zeigen = [], m = view.m, oben = view.rahmen.y1 - 1.75, k = view.hoch ? 0.62 : 0.56, da = state.rubrik ? 0 : 1;
    g.lineJoin = g.lineCap = "round";
    orte.forEach((o) => {
      // Wem zugeschaut wird, der steht schon gross in der Burg.
      if (o.ziel) return;
      if (zeigen.length >= WOLKEN.length) return;
      const [x, t] = WOLKEN[zeigen.length], y = oben - t + 0.05 * sin(state.zeit * 1.3 + x), a = o.a * Math.PI / 180 - 0.25, C = cos(a), N = sin(a);
      g.setTransform(m * d * k, 0, 0, -m * d * k, (view.ox + x * m) * d, (view.oy - y * m) * d);
      g.globalAlpha = 0.8 * da * o.blass;
      g.strokeStyle = TINTE; g.lineWidth = 0.1; g.fillStyle = "#f8eed6";
      g.beginPath(); g.moveTo(-1.2, -0.1); g.quadraticCurveTo(-1.5, -0.6, -0.8, -0.6); g.quadraticCurveTo(-0.3, -0.95, 0.2, -0.62); g.quadraticCurveTo(0.9, -0.9, 1.1, -0.5); g.quadraticCurveTo(1.6, -0.3, 1.2, -0.1); g.closePath(); g.fill(); g.stroke();
      const zug = (dick, l) => { for (const [f, b] of [[TINTE, dick + 0.14], [o.farbe || "#d9c7ff", dick]]) { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); for (let i = 0; i < l.length; i += 4) { g.moveTo(l[i], l[i + 1]); g.lineTo(l[i + 2], l[i + 3]); } g.stroke(); } };
      zug(0.13, [-0.55, 0, 0, 0.95, 0.55, 0, 0, 0.95, -0.4, 0.22, 0.4, 0.22]);
      zug(0.12, [-C * 0.5, 0.95 - N * 0.5, C * 1.15, 0.95 + N * 1.15]);
      g.fillStyle = o.farbe || "#d9c7ff"; g.strokeStyle = TINTE; g.lineWidth = 0.08;
      g.beginPath(); g.rect(-C * 0.5 - 0.2, 0.95 - N * 0.5 - 0.42, 0.4, 0.4); g.fill(); g.stroke();
      g.beginPath(); g.arc(C * 1.3, 0.95 + N * 1.3, 0.17, 0, TAU); g.fill(); g.stroke();
      zeigen.push({ ...o, blass: o.blass * da, weit: "", sx: view.ox + x * m, sy: view.oy - (y - 1.05 * k) * m + 13 });
    });
    g.globalAlpha = 1;
    if (!zeigen.length) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
  }
  // Die Seite wenden: Was jetzt zu sehen ist, wird Pergament und rollt sich nach links ab.
  function umblaettern(k, dauer = 0.95) {
    if (maler && view.rahmen) {
      const alt = state.wende; state.wende = null;
      const zeit = maler.alt;
      zeit(() => { state.wende = null; zeichnen(); });
      state.wende = { t0: state.zeit, dauer: ruhig() ? 0.5 : dauer };
      if (alt) state.wende.dauer *= 0.8;
    }
    state.seite = k; state.ranke = 0; leeren(KRATER); state.mauerDa = 0;
  }

  // Die Titelseite: das Buch, bevor es aufgeschlagen wird.
  let titel = null;
  const titelLiegt = () => state.titel;
  function titelHolen() {
    if (titel) return titel;
    titel = leinwand(view.pw, view.ph);
    const c = titel.getContext("2d", { alpha: false }), A = view, m = A.m * A.dpr, r = kern.wuerfel(77), B = A.R - A.L, H = A.O - A.U;
    c.setTransform(m, 0, 0, -m, A.ox * A.dpr, A.oy * A.dpr);
    // Der Einband: rotes Leder, goldene Beschläge.
    c.fillStyle = "#6e1a18"; c.fillRect(A.L, A.U, B, H);
    for (let i = 0; i < 700; i += 1) { c.fillStyle = r() < 0.5 ? "rgba(30,4,4,.16)" : "rgba(210,90,70,.10)"; c.beginPath(); c.ellipse(A.L + r() * B, A.U + r() * H, 0.06 + r() * 0.2, 0.04 + r() * 0.1, r() * 3, 0, TAU); c.fill(); }
    const oben = A.O - A.frei / A.m, mx = (A.L + A.R) / 2, my = (oben + A.U) / 2, tm = my + (oben - A.U) * (A.hoch ? 0.13 : 0.04), w = Math.min(B, 24) / 2 - 0.6, h = (oben - A.U) / 2 - 0.6;
    for (const [q, b] of [[0, 0.16], [0.42, 0.05]]) { c.strokeStyle = TINTE; c.lineWidth = b + 0.09; c.strokeRect(mx - w + q, my - h + q, 2 * (w - q), 2 * (h - q)); c.strokeStyle = stil(GOLD); c.lineWidth = b; c.strokeRect(mx - w + q, my - h + q, 2 * (w - q), 2 * (h - q)); }
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.save(); c.translate(mx + a * w, my + b * h); c.scale(-a, -b); form(c, GOLD, [-0.3, -0.3, 2.2, -0.24, 1.7, 0.5, 1.0, 0.6, 1.3, 1.3, 0.6, 1.0, 0.5, 1.7, -0.24, 2.2], 0.09); kreis(c, F.lapis, 0.52, 0.52, 0.3, 0.3, 0.07); c.restore(); }
    const g = [...ranke(c, mx - w + 1, my - h * 0.62, mx + w - 1, my - h * 0.62, 1.5, r, 0), ...ranke(c, mx - w + 1, my + h * 0.62, mx + w - 1, my + h * 0.62, 1.5, r, 1)]; void g;
    const br = schriftBreite("Burg-"), hh = Math.min(1.9, (w * 2 - 2.4) / schriftBreite("belagerung"));
    schreibe(c, "Burg-", mx - br * hh * 0.7, tm + hh * 0.5, hh * 1.4, TINTE, 0.3); schreibe(c, "Burg-", mx - br * hh * 0.7, tm + hh * 0.5, hh * 1.4, GOLD, 0.24);
    const b2 = schriftBreite("belagerung"); schreibe(c, "belagerung", mx - b2 * hh * 0.5, tm - hh * 1.5, hh, TINTE, 0.32); schreibe(c, "belagerung", mx - b2 * hh * 0.5, tm - hh * 1.5, hh, GOLD, 0.24);
    maler.vergiss(titel);
    return titel;
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const TON = {
    schwung: "burgbelagerung.schwung", schlinge: "burgbelagerung.schlinge", erde: "burgbelagerung.erde", holz: "burgbelagerung.holz",
    panzer: "burgbelagerung.panzer", hase: "burgbelagerung.hase", mauer: "burgbelagerung.mauer", glocke: "burgbelagerung.glocke",
    kuh: "burgbelagerung.kuh", blatt: "burgbelagerung.blatt", horn: "burgbelagerung.horn", gefahr: "burgbelagerung.gefahr",
    feuer: "burgbelagerung.feuer",
  };
  const zuletzt = new Map();
  function ton(name, o = {}, pause = 45) {
    if (state.demo) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(name) ?? -1e9) < pause) return;
    zuletzt.set(name, ms);
    klang()?.ton?.(TON[name], o);
  }
  let leier = null;
  function kulisseAn() { kulisseAus(); leier = klang()?.kulisse?.("burgbelagerung.leier", { laut: 0.6 }) || null; }
  function kulisseAus() { leier?.stop(); leier = null; }
  function klangTakt() {
    if (!leier) return;
    // Die Drehleier: Je dichter das Heer, je näher es ist, desto eiliger dreht sie.
    const S = state.S;
    let nah = 0;
    for (const f of S.feinde) if (!f.weg && !f.fern) nah = Math.max(nah, 1 - (f.x - K.TOR) / 9);
    state.eile = lerp(state.eile, klemm(0.12 + S.k * 0.07 + nah * 0.42 + (S.mauer ? 0 : 0.18), 0, 1), 0.04);
    leier.setze(state.eile);
    leier.laut(state.endet ? 0 : 0.55 + 0.25 * state.eile);
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  const stoss = (k) => { state.stoss = Math.min(1.2, Math.max(state.stoss, k)); };
  function krater(x, y, s) { const k = naechstes(KRATER); k.x = x; k.y = y; k.s = s; k.w = zw(-0.12, 0.12); }
  function ereignisse(S) {
    for (const e of S.ereignis) {
      switch (e.art) {
        case "schwung": ton("schwung", { laut: 0.8 }, 0); state.pendelV -= 1.5; break;
        case "anschlag": ton("holz", { laut: 0.5, hoehe: 0.7 }); stoss(0.2); state.pendelV += 5; break;
        case "wurf": wurfBild(e); break;
        case "geladen": break;
        case "kommt": kommt(e, S); break;
        case "treffer": trefferBild(e, S); break;
        case "prallt": {
          teil("stern", e.x, e.y, 0, 0, 0.5, 0.16, 0, 1.2, 4);
          if (e.wie === "turm" || e.wie === "ramme") { ton("holz", { laut: klemm(e.wucht / 14, 0.5, 1) }, 0); spritzer("splitter", e.x, e.y, 7, 7); stoss(0.3); } else if (e.wie === "drache") { ton("holz", { laut: 0.9, hoehe: 0.6 }, 0); spritzer("beere", e.x, e.y, 9, 9, 14, 1.6); stoss(0.35); } else { ton("panzer", { laut: 0.9, hoehe: e.wie === "schild" ? 0.8 : 1.15 }, 0); spritzer("beere", e.x, e.y, 3, 5); }
          break;
        }
        case "erde": {
          const k = klemm(e.wucht / 15, 0.35, 1.1), kuh = e.st.art === "kuh";
          krater(e.x, zw(-0.05, 0.03), (kuh ? 1.5 : 0.95) * (0.7 + 0.4 * k)); staub(e.x, 0.1, kuh ? 8 : 4, kuh ? 1.5 : 0.95); spritzer("tropfen", e.x, 0.1, 8, 8 * k, 16, 1.1);
          ton("erde", { laut: 0.55 + 0.5 * k, hoehe: kuh ? 0.6 : 1 }, 0); if (kuh) ton("kuh", { laut: 0.8, hoehe: 1.15 }, 0); stoss((kuh ? 0.8 : 0.28) * k);
          break;
        }
        case "liegt": if (e.x < view.R + 1) teil(e.st.art === "kuh" ? "kuh" : "stein", e.x, e.y, 0, 0, 1, 0.5); break;
        case "hopp":
          // Den Wurf kennen sie: ein Quieken, etwas Staub – und einmal je Runde steht da, warum.
          ton("hase", { laut: 0.35, hoehe: 1.5 + zw(-0.08, 0.08) }, 70); staub(e.f.x, 0.05, 1, 0.8);
          if (!state.demo && !state.rubrik && !state.gesehen.has("hopp")) { state.gesehen.add("hopp"); state.rubrik = { art: "hopp", t0: state.zeit + 0.1 }; }
          break;
        case "plumps": staub(e.x, e.y, 3, 0.7); ton("erde", { laut: 0.5, hoehe: 1.3 }, 0); teil("stein", e.x, e.y, 0, 0, 1, 0.5); break;
        case "platzt":
          stoss(0.4); spritzer("splitter", e.x, e.y, 14, 9); ton("holz", { laut: 1 }, 0);
          if (e.was === "pech") { ton("feuer", { laut: 0.9 }, 0); for (let i = 0; i < 10; i += 1) teil("flamme", e.x + zw(-1, 1), e.y + zw(0, 0.4), zw(-3, 3), zw(1, 6), 1, zw(0.3, 0.6), 6, 0.3, zw(-3, 3)); }
          break;
        case "glocke":
          ton("glocke", { laut: 1 }, 0); state.glockeV += 9; stoss(0.3); for (let i = 0; i < 6; i += 1) teil("stern", e.x, e.y, zw(-6, 6), zw(-2, 6), 0.3, 0.5, 6, 0.7, 6); flieger("stein", e.x, e.y, 3, 4, 0);
          if (e.wirkt) for (const f of S.feinde) if (!f.luft) teil("stern", f.x, f.h + 0.4, 0, 2, 0.3, 0.4, 0, 0.9, 8);
          break;
        case "kippt": ton("schwung", { laut: 1, hoehe: 0.55 }, 0); ton("hase", { laut: 0.7, hoehe: 1.25 }, 0); break;
        case "liegtTurm": stoss(1); ton("mauer", { laut: 0.9, hoehe: 1.15 }, 0); for (let x = e.x; x < e.bis; x += 0.5) staub(x, 0.1, 2, 1.4); krater((e.x + e.bis) / 2, 0, 2.2); kids()?.vibrate?.(30); break;
        case "begraben": staub(e.f.x, 0.4, 3, 1); break;
        case "mauer":
          stoss(1.1); ton("mauer", { laut: 1 }, 0); if (!state.demo) kids()?.vibrate?.([40, 30, 60]);
          for (let i = 0; i < 26; i += 1) teil("brocken", K.MAUER - 0.4 + zw(-0.5, 0.5), zw(0.2, 2.4), zw(-1, 6), zw(2, 10), zw(0.7, 1.4), zw(0.8, 1.4), 16, 1, zw(-12, 12), true);
          staub(K.MAUER, 0.6, 14, 1.9);
          break;
        case "spannt": ton("gefahr", { laut: 0.55, hoehe: 0.8 }, 300); break;
        case "schiesst": ton("schlinge", { laut: 0.8, hoehe: 0.7 }, 0); break;
        case "abgefangen": ton("panzer", { laut: 1, hoehe: 0.8 }, 0); ton("feuer", { laut: 0.5 }, 0); zahl(e.plus, e.x, e.y + 0.4); state.neu += 1; stoss(0.4); teil("stern", e.x, e.y, 0, 0, 0.8, 0.25, 0, 2.4, 3); spritzer("splitter", e.x, e.y, 8, 9); for (let i = 0; i < 9; i += 1) teil("flamme", e.x, e.y, zw(-6, 6), zw(-3, 6), 0.8, 0.45, 8, 0.2, zw(-6, 6)); break;
        case "einschlag": stoss(0.7); ton("erde", { laut: 1, hoehe: 0.8 }, 0); ton("feuer", { laut: 0.6 }, 0); for (let i = 0; i < 9; i += 1) teil("flamme", e.x, e.y, zw(-5, 5), zw(1, 7), 1, 0.5, 9, 0.3, zw(-5, 5)); break;
        case "bombe": ton("gefahr", { laut: 0.8, hoehe: 1.3 }, 0); break;
        case "knall": stoss(0.9); ton("feuer", { laut: 1 }, 0); krater(e.x, 0, 1.9); teil("stern", e.x, 0.8, 0, 0, 1.4, 0.2, 0, 4.4, 2); teil("glut", e.x, 0.8, 0, 0, 2, 0.35, 0, 4); staub(e.x, 0.4, 10, 1.7); for (let i = 0; i < 10; i += 1) teil("flamme", e.x, 0.5, zw(-6, 6), zw(2, 9), 1.1, 0.5, 9, 0.3, zw(-6, 6)); break;
        case "drachenfall": stoss(1); ton("mauer", { laut: 1, hoehe: 0.8 }, 0); staub(e.x, 0.3, 14, 2); krater(e.x, 0, 2.4); for (const [b, k] of [["rumpf", 0.7], ["drachenkopf", 1], ["drachenfluegel", 0.9], ["hals", 1], ["hals", 0.8], ["schwanz", 1.05]]) flieger(b, e.x + zw(-0.8, 0.8), 1, zw(-2, 5), zw(9, 13) * k, zw(0, 0.5)); spritzer("beere", e.x, 0.6, 24, 13, 14, 2); break;
        case "holtLuft": ton("gefahr", { laut: 1, hoehe: 0.5 }, 0); break;
        case "feuer": ton("feuer", { laut: 1, hoehe: 0.8 }, 0); stoss(0.6); { const x = e.f.x - 2.2, y = e.f.y + 0.6, zx = K.MAUER - 0.5, zy = 1; for (let i = 0; i < 34; i += 1) { const q = zw(0.6, 1.5); teil("flamme", x, y, (zx - x) * 2.4 * q + zw(-1, 1), (zy - y) * 2.4 * q + zw(-1, 1), 0.6, zw(0.35, 0.6), 0, 1.7, zw(-4, 4)); } } break;
        case "seite":
          ton("blatt", { laut: 1 }, 0); umblaettern(e.k);
          if (e.k >= 5 && e.k % 4 === 1) { state.drachenflug = { t0: state.zeit + 0.25 }; ton("horn", { laut: 0.8, hoehe: 0.6 }, 0); }
          break;
        case "aus": schlussBild(S, e.grund, state.phase === "zuschauen"); break;
        default:
      }
      if (!state.S) return;
    }
  }
  function wurfBild(e) {
    const st = e.st;
    state.pendelV += e.wie === "flach" ? 9 : 5;
    if (e.wie === "matt") { ton("schlinge", { laut: 0.3, hoehe: 0.6 }, 0); return; }
    ton("schlinge", { laut: 0.9, hoehe: e.wie === "flach" ? 1.2 : 0.95 }, 0);
    if (st.art === "kuh") ton("kuh", { laut: 1 }, 0);
    stoss(e.wie === "flach" ? 0.16 : 0.08);
    for (let i = 0; i < 3; i += 1) teil("wolke", st.x, st.y, st.vx * zw(0.05, 0.25), st.vy * zw(0.05, 0.25), 0.18, 0.3, 0, 0.45, 2);
  }
  function kommt(e, S) {
    if (!e.erster || state.gesehen.has(e.f.art)) return;
    state.gesehen.add(e.f.art);
    if (!state.demo && state.phase !== "bereit" && !(e.f.art === "hase" && !state.neuling)) state.rubrik = { art: e.f.art, t0: state.zeit + (S.k ? 0.35 : 0.15) };
    if (e.f.art !== "hase") ton("horn", { laut: 0.9 }, 0);
  }
  function trefferBild(e, S) {
    const f = e.f, y = f.y + Math.min(f.h, 2.4) + 0.5;
    zerlegen(f, e);
    zahl(e.plus, f.art === "turm" ? f.x + 1.5 : f.x, y);
    state.neu += f.n;
    teil("stern", f.x, f.y + f.h * 0.5, 0, 0, 0.5, 0.16, 0, 1.1 + 0.25 * Math.min(5, e.n), 3);
    ton("hase", { laut: 0.75, hoehe: 0.9 + 0.09 * Math.min(8, e.n) + zw(-0.04, 0.04) }, 25);
    if (f.art === "schnecke") ton("panzer", { laut: 1, hoehe: 0.75 }, 0);
    if (f.art === "kroete" || f.art === "schleuder" || f.art === "ramme" || f.art === "leiter") ton("holz", { laut: 1 }, 30);
    stoss(0.12 + 0.07 * Math.min(6, e.n));
    if (f.art === "ramme" || f.art === "schleuder") { staub(f.x, 0.3, 8, 1.6); stoss(0.6); }
    // Ab drei mit einem Stein stockt das Bild einen Wimpernschlag – nur, wenn gerade niemand zielt.
    if (e.n >= 3 && !S.haelt && !ruhig()) state.lupe = 0.05;
    if (!state.demo && e.n >= 3) kids()?.vibrate?.(12);
  }

  const RING = { hase: 0.95, schnecke: 1.6, leiter: 1.6, turm: 2.6, kroete: 1.6, schleuder: 1.4, storch: 1.5, ramme: 2, drache: 2.2 };
  // Die Runde ist aus: Das Tor birst, alle jubeln, und mit roter Tinte ist
  // eingekreist, wer es war.
  function schlussBild(S, grund, nurBild = false) {
    if (state.demo) { demoNeu(); return; }
    if (state.endet) return;
    if (state.phase === "spiel") { state.ort = { ...state.ort, c: state.probe | 16 }; gegner?.takt(state.punkte, state.ort); }
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = grund;
    state.rubrik = null;
    state.haelt = false;
    let nah = null;
    for (const f of S.feinde) if (!f.weg && f.art === grund && (!nah || f.x < nah.x)) nah = f;
    state.ring = !grund ? null : grund === "schleuder" || grund === "storch" || !nah ? { x: K.TOR - 0.4, y: 1.1, s: 1.5 } : { x: nah.x - (grund === "drache" ? 1 : 0), y: nah.y + (nah.luft ? 0.3 : nah.h * 0.5), s: RING[grund] || 1.2 };
    if (grund) {
      state.torAuf = 1; stoss(1.2);
      for (let i = 0; i < 20; i += 1) teil(i % 3 ? "splitter" : "brocken", 2.1 + zw(-0.5, 0.5), zw(0.2, 2), zw(-4, 5), zw(2, 10), zw(0.8, 1.5), zw(0.7, 1.2), 15, 1, zw(-12, 12), true);
      staub(2.3, 0.6, 12, 1.7);
      ton("mauer", { laut: 1, hoehe: 0.85 }, 0); ton("horn", { laut: 0.9, hoehe: 0.75, verzoegerung: 0.3 }, 0);
    }
    if (nurBild) return;
    kids()?.vibrate?.([40, 40, 80]);
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Leinwand
  // ---------------------------------------------------------------------------
  let nur2D = false;
  function leinwandNeu() {
    const neu = document.createElement("canvas");
    neu.className = "bur-canvas";
    neu.setAttribute("aria-hidden", "true");
    if (canvas?.isConnected) canvas.replaceWith(neu); else feld.append(neu);
    canvas = neu;
    maler = nur2D ? null : malerGL(canvas);
    if (maler) {
      goldStil = GOLD;
      canvas.addEventListener("webglcontextlost", (event) => {
        // Verloren ist verloren: ab jetzt in 2D, mitten im Spiel.
        event.preventDefault();
        if (nur2D) return;
        nur2D = true; vorrat.clear(); titel = null; state.wende = null;
        leinwandNeu(); view.cssW = 0; messen();
      });
      return;
    }
    if (!nur2D) { nur2D = true; leinwandNeu(); return; }
    maler = maler2D(canvas);
    // Ohne Schimmer liegt das Gold in schrägen Bahnen, hell und dunkel.
    const v = canvas.getContext("2d").createLinearGradient(-6, -6, 14, 10);
    for (let i = 0; i <= 26; i += 1) v.addColorStop(i / 26, ["#c98a1c", "#f0c052", "#e2a41f", "#ffe59a"][i % 4]);
    goldStil = v;
  }
  function buildPlatz() {
    const platz = shell.el("div", "bur-platz");
    feld = shell.el("div", "bur-feld");
    schild = null;
    platz.append(feld);
    if (canvas && maler) feld.append(canvas); else leinwandNeu();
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
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    let dpr = shellApi.bildpunkte(cssW, cssH, 2.5);
    dpr = Math.round(Math.max(1, Math.min(dpr, Math.sqrt(3.2e6 / (cssW * cssH)))) * 100) / 100;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0), sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    // Drosselt der Rahmen mitten im Spiel die Auflösung, wird nichts neu gemalt – das stockte erst recht.
    const nurDpr = cssW === view.cssW && cssH === view.cssH && frei === view.frei && sicher === view.sicher && dpr < view.dpr && dpr > ATLAS.s / view.m * 0.5;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher, pw: Math.round(cssW * dpr), ph: Math.round(cssH * dpr) });
    canvas.width = view.pw; canvas.height = view.ph;
    if (nurDpr) { maler.groesse(view.pw, view.ph, true); return; }
    rechnen();
    vorratLeeren();
    state.wende = null; titel = null;
    maler.groesse(view.pw, view.ph);
    if (atlasBauen(view.m * view.dpr) || maler.bogenFuer !== ATLAS.c) { maler.bogen(); maler.bogenFuer = ATLAS.c; }
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Der Griff für einen Schritt. In drei Schritten hat je ein Drücken und ein
  // Loslassen Platz – so viel fasst die Aufzeichnung.
  function griff(S) {
    if (state.autopilot) {
      const h = pilot.hand(S, state.autopilot);
      if (h && !state.folge.length) state.folge.push(h);
    }
    const w = state.folge[0];
    if (!w || (w === 1 ? state.probe & 3 : state.probe & 12)) return 0;
    state.folge.shift();
    const v = S.tick % K.EIN + 1;
    state.probe |= w === 1 ? v : v << 2;
    return w;
  }
  function druecken() { if (!state.haelt) { state.haelt = true; state.folge.push(1); } }
  function loslassen() { if (state.haelt) { state.haelt = false; state.folge.push(2); } }

  function aufzeichnen() {
    state.ort = { a: Math.round(ARM.st * 180 / Math.PI), b: state.S.n, c: state.probe };
    state.probe = 0;
    gegner?.takt(state.punkte, state.ort);
  }
  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  function spielTakt(dt) {
    const S = state.S;
    if (state.lupe > 0) { state.lupe -= dt; if (!S.haelt && !state.folge.length) return; state.lupe = 0; }
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      kern.schritt(S, griff(S));
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }

  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Aufgeschlagen ist schon die dritte Seite, die Nacht.
  const DEMO_SAATEN = [3, 4, 5], DEMO_S = 34, demoDa = (S) => S.k >= 2 && S.feinde.length > 1;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length;
    const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(saat * 7919)), p = pilot.pilotNeu({ pause: 0.35, hand: 0.02, sicht: 0.4, saat });
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) kern.schritt(S, pilot.hand(S, p));
    S.ereignis.length = 0;
    if (state.demo) umblaettern(S.k); else state.seite = S.k;
    state.demo = { S, p, rest: 0, bis: S.tick + DEMO_S * 1000 / K.TAKT_MS, pause: state.demo ? 0.5 : 0 };
    state.gesehen.clear(); state.mauerDa = 1; state.ranke = 0; state.neu = 0;
  }
  function demoTakt(dt) {
    const D = state.demo;
    if (!D) { demoNeu(); return; }
    if (state.titel) return;
    if (D.pause > 0) { D.pause -= dt; return; }
    D.rest = Math.min(D.rest + dt * 1000, 200);
    while (D.rest >= K.TAKT_MS) {
      D.rest -= K.TAKT_MS;
      kern.schritt(D.S, pilot.hand(D.S, D.p));
      if (D.S.tick > D.bis) { demoNeu(); return; }
      ereignisse(D.S);
      if (state.demo !== D) return;
    }
  }

  function nebenbei(dt) {
    const S = lauf();
    state.stoss = Math.max(0, state.stoss - dt * 2.8);
    state.blitz = Math.max(0, state.blitz - dt * 2);
    // Das Gewicht pendelt, die Glocke schwingt aus.
    state.pendelV += (-60 * state.pendel - 3.4 * state.pendelV) * dt; state.pendel = klemm(state.pendel + state.pendelV * dt, -0.9, 0.9);
    state.glockeV += (-46 * state.glocke - 0.9 * state.glockeV) * dt; state.glocke += state.glockeV * dt;
    if (S.mauer) state.mauerDa = Math.min(1, state.mauerDa + dt / 0.45);
    if (state.ranke < state.neu) state.ranke = Math.min(state.neu, state.ranke + dt * Math.max(5, (state.neu - state.ranke) * 4));
    const st = S.steine[S.steine.length - 1];
    state.schein = lerp(state.schein, st ? klemm((st.x - 6) / 9, -1, 1) : 0, Math.min(1, dt * 3));
    wirkungTakt(state.lupe > 0 ? dt * 0.15 : dt);
    // Der Stoss rüttelt die ganze Seite.
    const r = ruhig() ? 0 : state.stoss * state.stoss * 7, x = r > 0.15 ? Math.round((wuerfele() - 0.5) * 2 * r * 10) / 10 : 0, y = r > 0.15 ? Math.round((wuerfele() - 0.5) * 2 * r * 10) / 10 : 0;
    const w = x || y ? `translate(${x}px, ${y}px) scale(1.012)` : "";
    if (canvas && canvas.style.transform !== w) canvas.style.transform = w;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") {
      if (state.titel && state.zeit > 0.75) { umblaettern(state.seite, 1.15); state.titel = false; ton("blatt", { laut: 0.7 }, 0); }
      demoTakt(dt);
    } else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, state.ort); }
    nebenbei(dt);
    klangTakt();
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = klemm((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    malTakt();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und jeder Griff fällt in denselben Schritt wie damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.demo = null; state.titel = false; state.wende = null; state.seite = 0;
    wirkungLeeren(); state.gesehen.clear(); state.ranke = 0; state.neu = 0; state.mauerDa = 1;
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const L = zuschauer?.lauf, S = state.S;
    if (!L?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), L.dauer), breit = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const v = S.tick % K.EIN;
      if (v === 0) {
        // Damals war hier Schluss.
        if (state.schauC & 16) { S.aus = true; schlussBild(S, "", true); break; }
        // Die Probe am Ende dieser drei Schritte sagt, was in ihnen geschah.
        const o = L.ort(S.ms + breit);
        state.schauC = o ? Math.round(o.c) || 0 : 0;
      }
      const c = state.schauC;
      kern.schritt(S, ((c & 3) === v + 1 ? 1 : 0) | (((c >> 2) & 3) === v + 1 ? 2 : 0));
      nachSchritt(S);
      n += 1;
    }
    state.rest = state.endet ? 0 : klemm(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald man drückt (der erste Schwung zählt schon) –
  // oder im Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    // Der eigene Lauf beginnt auf der ersten Seite: Es wird zurückgeblättert.
    if (state.titel || state.seite) { umblaettern(0, 0.6); state.titel = false; }
    wirkungLeeren();
    state.phase = "spiel";
    state.demo = null;
    state.rest = 0; state.probe = 0; state.folge.length = 0;
    state.gesehen.clear(); state.ranke = 0; state.neu = 0; state.mauerDa = 1;
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, lupe: 0, haelt: false, probe: 0, schauC: 0,
      ort: { a: 215, b: 0, c: 0 }, seite: 0, titel: false, wende: null, drachenflug: null, rubrik: null, ring: null, ranke: 0, neu: 0, mauerDa: 1, torAuf: 0, duck: 1,
      pendel: 0, pendelV: 0, glocke: 0, glockeV: 0, stoss: 0, schein: 0, blitz: 0, eile: 0.1,
    });
    state.folge.length = 0; state.gesehen.clear();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    finger = null; taste = false;
    wirkungLeeren();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt bur-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.cssH = 0; sicherPx = null;
    messen();
    promptSetzen();
    // Beim allerersten Mal liegt das Buch noch zu da – dann schlägt es sich auf.
    state.titel = erstesMal && !ruhig();
    erstesMal = false;
    demoNeu();
    seiteHolen(state.seite, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Gedrückt halten: Der Arm schwingt. Loslassen wirft – früh nah und steil, spät weit und flach."
      : "Maus oder Leertaste gedrückt halten: Der Arm schwingt. Loslassen wirft – früh nah und steil, spät weit und flach.";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    promptEl.classList.toggle("bur-unten", !view.hoch);
    const oben = view.hoch ? `${Math.round(Math.min(view.oy + 1.9 * view.m, view.cssH - promptEl.offsetHeight - 14))}px` : "";
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now();
    zahlEl.textContent = "0";
    const weiter = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(weiter);
    };
    window.requestAnimationFrame(weiter);
  }

  const GRUND_TEXT = {
    hase: "Die Hasen sind im Tor", schnecke: "Die Schnecke kroch durchs Tor", leiter: "Mit der Leiter überrannt", turm: "Der Turm steht im Tor", kroete: "Die Schildkröte kam durch",
    schleuder: "Von der Schleuder getroffen", storch: "Der Storch warf seine Bombe", ramme: "Der Rammbock brach das Tor", drache: "Der Drache hat alles verbrannt",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    finger = null; taste = false;
    if (canvas) canvas.style.transform = "";
    const punkte = state.punkte, S = state.S;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + ENDE_MS); gegner?.takt(punkte, state.ort); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    // Unter der Zahl, wie sie zustande kam – wenn mehr dabei war als einzelne Treffer.
    const mehr = S.mehr > 0 || S.tuerme > 0 || S.drachen > 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: mehr ? [
        { was: `${S.treffer} Angreifer`, punkte: S.treffer },
        S.mehr ? { was: "mehrere mit einem Stein", punkte: S.mehr } : null,
        S.tuerme ? { was: S.tuerme === 1 ? "1 Turm gekippt" : `${S.tuerme} Türme gekippt`, mal: `× ${K.TURM}`, punkte: S.tuerme * K.TURM } : null,
        S.drachen ? { was: S.drachen === 1 ? "1 Drache" : `${S.drachen} Drachen`, mal: `× ${K.DRACHE}`, punkte: S.drachen * K.DRACHE } : null,
      ].filter(Boolean) : null,
      detail: [GRUND_TEXT[state.grund] || "", `${S.wuerfe} ${S.wuerfe === 1 ? "Wurf" : "Würfe"}`, `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Burgbelagerung",
    area: "geschwindigkeit",
    accent: "#C9351F",
    accentDark: "#22449a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "castleSiege", fassung: "b1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "castleSiege", host, art: "tempo", fassung: "b1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const spielbar = () => state.phase !== "zuschauen" && state.phase !== "ende" && !state.endet;
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || !spielbar()) return;
    // Setzt ein zweiter Finger auf, bevor der erste weg ist, gilt der neue.
    if (finger !== null) loslassen();
    finger = event.pointerId;
    if (state.phase === "bereit") { if (shell.live) return; losGehts(); }
    druecken();
  });
  const ab = (event) => { if (event.pointerId !== finger) return; finger = null; if (!taste) loslassen(); };
  window.addEventListener("pointerup", ab);
  window.addEventListener("pointercancel", ab);
  window.addEventListener("blur", () => { finger = null; taste = false; loslassen(); });
  document.addEventListener("keydown", (event) => {
    const k = event.key;
    if (k !== " " && k !== "Enter" && k !== "ArrowUp" && k !== "ArrowRight") return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (!spielbar() || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat || taste) return;
    if (state.phase === "bereit") { if (shell.live) return; losGehts(); }
    taste = k; druecken();
  });
  document.addEventListener("keyup", (event) => { if (event.key !== taste) return; taste = false; if (finger === null) loslassen(); });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Seiten – für die Prüfung «dieselbe Welt».
  function kursText(n = 12) {
    const z = (v) => Math.round(v * 100) / 100, raus = [];
    for (let k = 0; k <= n; k += 1) { const A = kern.seite(state.S.W, k); raus.push([k, z(A.tempo), A.gruppen.map((g) => `${g.art}${g.n}@${z(g.t)}/${z(g.v)}/${z(g.ab)}/${z(g.hoch)}`).join(",")].join(" ")); }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappBurgbelagerung = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, malTakt, wirkungLeeren, umblaettern, seiten: SEITEN,
    maler: () => maler?.art, ohneGL: () => { nur2D = true; vorrat.clear(); titel = null; state.wende = null; leinwandNeu(); view.cssW = 0; messen(); },
    // Der eingebaute Pilot spielt (true, oder { hand, sicht, pause, … saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
