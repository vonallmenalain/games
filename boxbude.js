/*
 * boxbude.js – Boxbude.
 * ---------------------------------------------------------------------------
 * Jahrmarkt um 1900: Man steht selbst im Ring, schaut aus den eigenen Augen,
 * unten im Bild die eigenen roten Fäuste, vor sich ein Koloss von Gegner –
 * gemalt wie ein Plakat vom Lithografen: dicke Tuschränder, wenige Farben,
 * Schatten aus Kreidekorn, Gaslicht von unten.
 *
 * Zwei Gesten: Wischen weicht aus (links, rechts; nach unten duckt), Tippen
 * links oder rechts schlägt mit dieser Faust. Pfeile und A/D ebenso. Aus dem
 * Aufsetzen allein weiss man noch nicht, was es wird: Die Faust hebt sich
 * sofort, nach RUHIG schlägt sie los, und wird aus dem Tipp doch noch ein
 * Wischen, kommt sie nicht an (Eingaben 6 bis 8).
 *
 * Jeder Schlag ist angekündigt: erst die Eigenheit des Gegners, dann das
 * Zeichen – die Faust, die gleich kommt, leuchtet auf (Farbe, Strahlenkranz,
 * Schulter, Gesicht, Ruf) –, dann der Flug. Weg von der Faust, und sein Schwung
 * geht ins Leere: Er steht offen (Sterne kreisen), und jeder Schlag zählt.
 * Wer schlägt, solange er in Deckung ist, prallt ab und macht ihn hastig.
 *
 *   b Bäckermeister  wischt sich erst die Hand an der Schürze ab
 *   m Matrose        lässt den Arm kreisen, schlägt links und rechts
 *   t Turnlehrer     täuscht an; erst wenn der Schnauz zuckt, gilt es
 *   k Kraftmensch    holt tief Luft, dann der Rundschlag: ducken
 *   h Känguru        hüpft, hüpft – und tritt beim dritten Mal: zur Seite
 *   f feiner Herr    zieht den Hut; die Augen verraten die Reihenfolge
 *   a Box-Automat    ein Takt aus Schlägen, der immer schneller wird
 *
 * Erst alle sieben in dieser Reihe, danach aus der Saat gemischt und mit
 * jedem schneller (eile). Kein Lebensbalken: Beim ersten Treffer schwillt ein
 * Auge zu, beim zweiten das andere und das Bild schwankt, der dritte ist
 * der K. o.; wer einen Gegner umhaut, sieht wieder eine Stufe klarer.
 *
 * Punkte: ein Treffer 1, im letzten Moment des Fensters (K.GOLD, die Sterne
 * werden golden) 2, ein K. o. K.KO. Und wer genau dann schlägt, wenn der
 * andere losschlägt – ein einziger, sauberer Schlag –, trifft ihn im Schwung:
 * Kreuzkonter, er fliegt durch die Zeltwand (landen, K.KREUZ). Das Spiel sagt
 * es nirgends.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), alles Entscheidende hängt
 * an Saat und Schritt. Aufgezeichnet werden nur die Eingaben (geist.js: a
 * zählt die Proben, b der wievielte Gegner, c die Eingaben dreier Schritte
 * zur Basis 9, dazu 729 am Ende); beim Zuschauen entsteht der Kampf aus Saat
 * und Eingaben Schritt für Schritt neu.
 *
 * Aufbau: der Kern (ohne Bild), Handwerkszeug und Lithografie, die
 * Druckerpresse (WebGL 2, sonst dasselbe in 2D), Zelt und Teile der sieben
 * Figuren, ihre Haltungen, dann Klang, Ablauf, Zuschauen, Eingabe.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "boxbude") return;

  const host = document.querySelector("#box-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur, wer kommt und wie er schlägt. Sterne, Schweiss und
  // Zittern nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("boxingBooth") || { fest: false, neu() {}, zahl: Math.random };

  // --- Kern: Anfang ---
  // Der Kern: die Gegner, ihre Schläge, die eigenen Fäuste und der Pilot –
  // ohne Bild und ohne Ton. Alles hängt an Saat, Spielzeit und Eingabe; alle
  // Zeiten sind ganze Schritte.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); aufgezeichnet wird alle EIN Schritte
      // (33 ms – so oft liegt eine Probe, geist.js).
      TAKT_MS: 11, EIN: 3,
      // Die eigene Faust: SCHLAG Schritte bis sie ankommt; bis zum nächsten
      // Schlag mit der anderen (ANDERE) und mit derselben Faust (GLEICH). Ein
      // Tipp zu früh wartet höchstens PUFFER Schritte.
      SCHLAG: 8, ANDERE: 17, GLEICH: 27, PUFFER: 15,
      // Ausweichen: von AUS_AB bis AUS_BIS geht ein Schlag vorbei, bis
      // AUS_ENDE steht man wieder. Nach KETTE Schritten darf schon das
      // nächste Ausweichen oder ein Schlag folgen.
      AUS_AB: 4, AUS_BIS: 47, AUS_ENDE: 55, KETTE: 26,
      // Wer in die Deckung schlägt: so lange prallt die Faust ab (kein
      // Schlag), so lange klebt man fest (kein Ausweichen) – und er holt
      // sofort aus, um den Faktor HASTIG schneller.
      PRALL: 36, STARR: 16, HASTIG: 0.74,
      // Der letzte Schlag vor dem Schliessen (GOLD Schritte) zählt doppelt.
      GOLD: 20,
      // Nach einem Treffer: so lange taumelt man, so lange höhnt er.
      TAUMEL: 34, HOHN: 78,
      // Der Kreuzkonter: so genau (Schritte), und so lange davor kein Schlag.
      KREUZ: 5, SAUBER: 145,
      // So viele Treffer hält man aus; was ein K. o. bringt.
      LEBEN: 3, KO: 10,
      // Auftritt des Gegners, sein Fall (Schritte).
      AUFTRITT: 128, ERSTER: 96, FALL: 146, FLIEGT: 178,
      ...Z,
    };
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const T = (s) => Math.round((s * 1000) / K.TAKT_MS);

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

    // Die sieben, in der Reihenfolge ihres ersten Auftritts: Bäckermeister,
    // Matrose, Turnlehrer, Kraftmensch, Känguru, feiner Herr, Automat.
    // hp: so viele Treffer bis zum K. o.; offen, pause in Sekunden.
    const ARTEN = ["b", "m", "t", "k", "h", "f", "a"];
    const WER = {
      b: { hp: 9, offen: 1.5, pause: 0.75 },
      m: { hp: 11, offen: 1.45, pause: 0.65 },
      t: { hp: 11, offen: 1.35, pause: 0.55 },
      k: { hp: 14, offen: 1.8, pause: 0.6 },
      h: { hp: 12, offen: 1.3, pause: 0.45 },
      f: { hp: 13, offen: 1.4, pause: 0.5 },
      a: { hp: 16, offen: 1.8, pause: 0.45 },
    };

    // Wer als nr-ter kommt: erst alle der Reihe nach, dann in jedem weiteren
    // Durchgang gemischt, nie zweimal derselbe hintereinander.
    function reihe(saat, runde) {
      if (runde <= 0) return ARTEN;
      const zz = wuerfel(saat ^ Math.imul(runde + 77, 0x9e3779b1));
      const vor = runde === 1 ? "a" : reihe(saat, runde - 1)[6];
      const l = ARTEN.slice();
      for (let i = 6; i > 0; i -= 1) { const j = Math.floor(zz() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      if (l[0] === vor) [l[0], l[3]] = [l[3], l[0]];
      return l;
    }
    // Wie schnell er ist: im ersten Durchgang wie beschrieben, danach mit
    // jedem Gegner schneller.
    const eile = (nr) => (nr < 7 ? 1 - 0.035 * Math.max(0, nr - 1) : Math.max(0.4, 0.8 * 0.94 ** (nr - 7)));

    function gegnerBauen(saat, nr) {
      const runde = Math.floor(nr / 7);
      const art = reihe(saat, runde)[nr % 7];
      const w = WER[art], e = eile(nr);
      return { nr, art, runde, eile: e, hp: w.hp + Math.min(4, runde * 2), voll: w.hp + Math.min(4, runde * 2) };
    }

    // Ein Angriff: eine Folge von Schlägen. Jeder Schlag
    //   typ    -1 von links, 1 von rechts (weg davon ausweichen), 0 der
    //          Rundschlag (ducken), 2 der Tritt (zur Seite, egal welche)
    //   eigen  seine Eigenheit, bevor er ausholt (Schritte)
    //   z      das Zeichen: Die Faust leuchtet auf (Schritte)
    //   f      der Flug der Faust (Schritte)
    //   finte  angetäuscht: nach der Eigenheit kommt nichts
    // Er hängt nur an Saat, Gegner und der wievielte Angriff es ist (i).
    function angriffBauen(saat, G, i) {
      const zz = wuerfel(saat ^ Math.imul(G.nr + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b));
      const w = WER[G.art], neu = G.runde === 0, r = G.runde;
      // Wer lange braucht, bekommt es mit einem Ungeduldigen zu tun.
      const e = G.eile * Math.max(0.6, 0.97 ** Math.max(0, i - 1)), ee = Math.max(0.5, e);
      // Der Vorrat an Seiten: nie dreimal dieselbe.
      const seiten = wuerfel(saat ^ Math.imul(G.nr + 1, 0xc2b2ae35));
      let s = 1, gleich = 0;
      for (let k = 0; k <= i; k += 1) { const n = seiten() < 0.5 ? -1 : 1; if (n === s && gleich >= 1) { s = -n; gleich = 0; } else { gleich = n === s ? gleich + 1 : 0; s = n; } }
      const l = [];
      const A = { i, schlaege: l, ansage: 0, pause: T(w.pause * (0.35 + 0.65 * e) * (0.78 + 0.5 * zz())), offen: T(Math.max(0.62, w.offen * (0.3 + 0.7 * G.eile) * (1 - 0.02 * Math.min(8, i)))) };
      const dazu = (typ, eigen, z, f, finte = false) => l.push({ typ, eigen: T(eigen), z: T(z), f: T(f), finte });
      if (G.art === "b") {
        // Die ersten beiden Schwinger kommen besonders gemütlich.
        const g = neu && i < 2 ? 1.22 - 0.1 * i : 1;
        dazu(s, 0.62 * ee * g, 0.56 * e * g, 0.2 * ee * g);
        if (r > 0 && zz() < 0.5) dazu(-s, 0, 0.5 * e, 0.2 * ee);
      } else if (G.art === "m") {
        dazu(s, 0.5 * ee, 0.5 * e, 0.19 * ee);
        dazu(-s, 0, 0.5 * e, 0.19 * ee);
        if (neu ? i >= 3 && zz() < 0.6 : zz() < 0.7) dazu(s, 0, 0.44 * e, 0.18 * ee);
        if (r > 0 && zz() < 0.4) dazu(-s, 0, 0.42 * e, 0.18 * ee);
      } else if (G.art === "t") {
        const n = neu && i === 0 ? 1 : neu && i === 1 ? 0 : neu && i === 2 ? 1 : Math.floor(zz() * (r > 0 ? 3.6 : 3));
        for (let k = 0; k < n; k += 1) dazu(zz() < 0.5 ? -1 : 1, (0.5 - 0.05 * k) * ee, 0, 0, true);
        dazu(s, 0.46 * ee, 0.46 * e, 0.18 * ee);
      } else if (G.art === "k") {
        // Zweimal der Rundschlag, dann mischt er den Hammer von oben darunter.
        const rund = i < 2 || zz() < 0.55;
        if (rund) dazu(0, 0.55 * ee, 0.54 * e, 0.22 * ee); else dazu(s, 0.45 * ee, 0.5 * e, 0.2 * ee);
        if (i >= 3 && zz() < (neu ? 0.45 : 0.75)) dazu(rund ? s : 0, 0, 0.52 * e, 0.2 * ee);
      } else if (G.art === "h") {
        // Zwei Hüpfer, der dritte ist der Tritt: jedes Mal ein anderer Takt.
        const h = (i === 0 ? 0.46 : i === 1 ? 0.38 : 0.31 + 0.17 * zz()) * ee;
        dazu(2, 2 * h, h, 0.15 * ee);
        if (i >= 1 && zz() < (neu ? 0.5 : 0.8)) dazu(s, 0, 0.46 * e, 0.18 * ee);
      } else if (G.art === "f") {
        const n = i >= 3 && zz() < 0.4 + 0.2 * r ? 4 : 3;
        let vor = 0;
        for (let k = 0; k < n; k += 1) {
          let typ = zz() < 0.5 ? -1 : 1;
          if (i >= 1 && zz() < 0.3) typ = 0;
          if (k && typ === vor && zz() < 0.5) typ = typ ? -typ : 1;
          vor = typ;
          dazu(typ, 0, (0.47 - 0.022 * Math.min(4, i)) * e, 0.14 * ee);
        }
        A.ansage = T((i ? 0.34 : 0.4) * ee);
      } else {
        // Der Takt des Automaten: jeder Schlag ein wenig schneller.
        const n = Math.min(9, 4 + i + (r > 0 ? 1 : 0));
        let p = (0.66 - 0.02 * Math.min(4, i)) * e, vor = 9, zwei = 0;
        for (let k = 0; k < n; k += 1) {
          const y = zz();
          let typ = i === 0 ? (k % 2 ? 1 : -1) * s : y < 0.4 ? -1 : y < 0.8 ? 1 : 0;
          if (typ === vor) { zwei += 1; if (zwei >= 2) { typ = typ ? -typ : s; zwei = 0; } } else zwei = 0;
          vor = typ;
          dazu(typ, k ? 0 : 0.55 * ee, Math.max(0.2, p - 0.14 * ee), 0.14 * ee);
          p *= 0.965;
        }
      }
      return A;
    }

    function neuerLauf(saat) {
      const S = {
        saat: saat >>> 0, tick: 0, ms: 0,
        nr: 0, G: gegnerBauen(saat >>> 0, 0),
        // auftritt | pause | ansage | eigen | finte | zeichen | flug | offen |
        // hohn | fall
        phase: "auftritt", seit: 0, bis: K.ERSTER,
        A: null, ai: 0, bi: 0, B: null, hastig: false, kreuz: false,
        // Die eigenen Bewegungen.
        faust: null,             // { seite, t0, an } die Faust unterwegs
        letzte: { seite: 0, t0: -999, an: -999, vor: -999 },
        aus: null,               // { r, t0 } r: -1, 1, 0 (ducken)
        prall: 0, starr: 0,      // gesperrt bis zu diesem Schritt
        warte: null,             // ein Tipp, der einen Hauch zu früh kam
        schlange: [], code: 0,
        schaden: 0, treffer: 0, gold: 0, kos: 0, kreuze: 0, deckung: 0, gewichen: 0,
        punkte: 0, over: false, grund: "", gegen: "",
        ereignis: [],
      };
      return S;
    }

    // Die Eingabe: 1, 2 Schlag links, rechts; 3, 4 ausweichen nach links,
    // rechts; 5 ducken. 6, 7, 8 sind dasselbe wie 3, 4, 5, aber aus einem
    // Tipp geworden, der sich als Wischen herausstellt: Der klebt nie fest,
    // auch wenn seine Faust schon in der Deckung war. Je Schritt eine.
    function eingabe(S, code) {
      if (S.over || S.schlange.length >= 3) return false;
      S.schlange.push(code);
      return true;
    }

    const frei = (S) => S.tick >= S.starr;
    function losschlagen(S, seite) {
      const l = S.letzte;
      if (S.faust || S.tick < S.prall || !frei(S)) return false;
      if (S.tick < l.t0 + (l.seite === seite ? K.GLEICH : K.ANDERE)) return false;
      if (S.aus && S.tick - S.aus.t0 < K.KETTE) return false;
      if (S.aus && S.tick - S.aus.t0 < K.AUS_ENDE) S.aus = null;
      S.faust = { seite, t0: S.tick, an: S.tick + K.SCHLAG };
      l.vor = l.an; l.t0 = S.tick; l.seite = seite;
      S.ereignis.push({ art: "faust", seite });
      return true;
    }
    function weichen(S, r) {
      if (!frei(S)) return false;
      if (S.aus && S.tick - S.aus.t0 < K.KETTE) return false;
      // Ein Ausweichen bricht den Schlag ab, der noch nicht angekommen ist:
      // So wird aus einem Tipp, der zum Wischen wird, kein Schlag.
      if (S.faust) { S.faust = null; S.letzte.t0 = S.tick - K.GLEICH; S.letzte.an = S.letzte.vor; S.ereignis.push({ art: "zurueck" }); }
      S.aus = { r, t0: S.tick };
      S.ereignis.push({ art: "weichen", r });
      return true;
    }
    function tun(S, code0) {
      let code = code0;
      if (code > 5) { code -= 3; if (S.tick - S.letzte.an <= 24 && S.phase !== "hohn") S.starr = 0; }
      return code <= 2 ? losschlagen(S, code === 1 ? -1 : 1) : weichen(S, code === 3 ? -1 : code === 4 ? 1 : 0);
    }

    // Geht der Schlag typ jetzt vorbei?
    function vorbei(S, typ) {
      if (!S.aus) return false;
      const a = S.tick - S.aus.t0;
      if (a < K.AUS_AB || a > K.AUS_BIS) return false;
      return typ === 0 ? S.aus.r === 0 : typ === 2 ? S.aus.r !== 0 : S.aus.r === -typ;
    }

    function wechseln(S, phase, dauer) { S.phase = phase; S.seit = S.tick; S.bis = S.tick + Math.max(1, dauer); }
    const flott = (S, n) => (S.hastig ? Math.max(1, Math.round(n * K.HASTIG)) : n);

    function schlagBeginnen(S, i) {
      S.bi = i;
      S.B = S.A.schlaege[i];
      if (S.B.eigen) { wechseln(S, "eigen", flott(S, S.B.eigen)); S.ereignis.push({ art: "eigen", B: S.B, i }); } else zeichenGeben(S);
    }
    function zeichenGeben(S) {
      wechseln(S, "zeichen", flott(S, S.B.z));
      S.ereignis.push({ art: "zeichen", B: S.B, i: S.bi });
    }
    function angreifen(S) {
      S.A = angriffBauen(S.saat, S.G, S.ai);
      S.ai += 1;
      if (S.A.ansage) {
        wechseln(S, "ansage", flott(S, S.A.ansage) * S.A.schlaege.length);
        S.ereignis.push({ art: "ansage" });
      } else schlagBeginnen(S, 0);
    }
    function pausieren(S, dauer) {
      const A = angriffBauen(S.saat, S.G, S.ai);
      S.B = null; S.hastig = false;
      wechseln(S, "pause", dauer ?? A.pause);
    }

    // Seine Faust kommt an.
    function einschlagen(S) {
      const B = S.B;
      if (vorbei(S, B.typ)) {
        S.gewichen += 1;
        const mehr = S.bi + 1 < S.A.schlaege.length;
        S.ereignis.push({ art: "vorbei", B, mehr });
        if (mehr) schlagBeginnen(S, S.bi + 1);
        else { wechseln(S, "offen", S.A.offen); S.ereignis.push({ art: "offen" }); }
        return;
      }
      S.schaden += 1;
      S.faust = null; S.warte = null; S.aus = null;
      S.prall = S.starr = S.tick + K.TAUMEL;
      S.ereignis.push({ art: "getroffen", B, schaden: S.schaden });
      if (S.schaden >= K.LEBEN) { enden(S, S.G.art); return; }
      wechseln(S, "hohn", K.HOHN);
    }

    function enden(S, grund) {
      if (S.over) return;
      S.over = true; S.grund = grund; S.gegen = S.G.art;
      S.ereignis.push({ art: "aus", grund });
    }

    function umwerfen(S, kreuz) {
      S.kos += 1;
      S.punkte += K.KO;
      S.schaden = Math.max(0, S.schaden - 1);
      S.kreuz = kreuz;
      wechseln(S, "fall", kreuz ? K.FLIEGT : K.FALL);
      S.ereignis.push({ art: "ko", kreuz, p: K.KO });
    }

    // Die eigene Faust kommt an.
    function landen(S) {
      const seite = S.faust.seite, l = S.letzte;
      S.faust = null;
      l.an = S.tick;
      const p = S.phase;
      if (p === "offen") {
        const gold = S.bis - S.tick <= K.GOLD;
        S.treffer += 1;
        if (gold) S.gold += 1;
        S.punkte += gold ? 2 : 1;
        S.G.hp -= 1;
        const ko = S.G.hp <= 0;
        S.ereignis.push({ art: "treffer", seite, p: gold ? 2 : 1, gold, ko, rest: S.G.hp / S.G.voll });
        if (ko) umwerfen(S, false);
        else if (gold) { wechseln(S, "hohn", 24); }
        return;
      }
      if (p === "auftritt" || p === "fall" || p === "hohn") { S.ereignis.push({ art: "luft", seite }); return; }
      // Genau, wenn er losschlägt – und nur mit einem einzigen, sauberen Schlag.
      const los = !S.B || S.B.finte ? 99 : p === "zeichen" ? S.bis - S.tick : p === "flug" ? S.tick - S.seit : 99;
      if (los <= K.KREUZ && S.tick - l.vor > K.SAUBER) {
        S.treffer += 1; S.gold += 1; S.punkte += 2; S.kreuze += 1;
        S.G.hp = 0;
        S.ereignis.push({ art: "treffer", seite, p: 2, gold: true, ko: true, kreuz: true, rest: 0 });
        umwerfen(S, true);
        return;
      }
      S.deckung += 1;
      S.prall = S.tick + K.PRALL;
      S.starr = S.tick + K.STARR;
      S.warte = null;
      S.ereignis.push({ art: "deckung", seite });
      if (p === "pause") { S.hastig = true; S.bis = Math.min(S.bis, S.tick + 6); }
    }

    function schritt(S) {
      S.ereignis.length = 0;
      S.code = 0;
      if (S.over) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      // Was getippt wurde. Zu früh? Dann wartet es kurz.
      if (S.schlange.length) {
        const c = S.schlange.shift();
        S.code = c;
        S.warte = tun(S, c) ? null : { c, bis: S.tick + K.PUFFER };
      } else if (S.warte) {
        if (S.tick > S.warte.bis) S.warte = null;
        else if (tun(S, S.warte.c)) S.warte = null;
      }
      if (S.aus && S.tick - S.aus.t0 >= K.AUS_ENDE) S.aus = null;
      if (S.faust && S.tick >= S.faust.an) landen(S);
      if (S.over || S.tick < S.bis) return;
      const p = S.phase;
      if (p === "auftritt") pausieren(S, S.nr === 0 ? T(0.5) : T(0.35));
      else if (p === "pause") angreifen(S);
      else if (p === "ansage") schlagBeginnen(S, 0);
      else if (p === "eigen") {
        if (S.B.finte) { wechseln(S, "finte", T(0.2)); S.ereignis.push({ art: "finte", B: S.B }); } else zeichenGeben(S);
      } else if (p === "finte") schlagBeginnen(S, S.bi + 1);
      else if (p === "zeichen") { wechseln(S, "flug", flott(S, S.B.f)); S.ereignis.push({ art: "flug", B: S.B }); }
      else if (p === "flug") einschlagen(S);
      else if (p === "offen") { S.ereignis.push({ art: "zu" }); pausieren(S); }
      else if (p === "hohn") pausieren(S);
      else if (p === "fall") {
        S.nr += 1;
        S.G = gegnerBauen(S.saat, S.nr);
        S.ai = 0; S.A = null; S.B = null; S.kreuz = false; S.hastig = false;
        wechseln(S, "auftritt", K.AUFTRITT);
        S.ereignis.push({ art: "auftritt", nr: S.nr, wer: S.G.art });
      }
    }

    // Der eingebaute Pilot (Vorführung, Prüfung): weicht knapp vor dem
    // Einschlag aus und kontert, solange das Fenster offen ist – den letzten
    // Schlag spart er sich für den Schluss. kreuz: so oft (0 … 1, nach der
    // Zahl der Gegner) versucht er es mit dem Kreuzkonter.
    function pilot(S, o = {}) {
      if (S.over || S.schlange.length || S.warte || S.faust) return 0;
      const p = S.phase, B = S.B;
      if (p === "offen") {
        const rest = S.bis - S.tick, l = S.letzte;
        const seite = -l.seite || 1;
        if (S.tick < l.t0 + K.ANDERE || (S.aus && S.tick - S.aus.t0 < K.KETTE)) return 0;
        const an = rest - K.SCHLAG;
        if (an < 2) return 0;
        // Passt nach diesem noch einer in die goldenen Schritte?
        if (an > K.GOLD && an - K.ANDERE < 3 && S.G.hp > 1) return an <= K.GOLD - 2 ? (seite < 0 ? 1 : 2) : 0;
        return seite < 0 ? 1 : 2;
      }
      if (!B || B.finte) return 0;
      if (o.kreuz && S.nr % o.kreuz === o.kreuz - 1 && p === "zeichen" && S.bis - S.tick === K.SCHLAG && S.tick - S.letzte.an > K.SAUBER) return 2;
      const ein = p === "flug" ? S.bis - S.tick : p === "zeichen" ? S.bis - S.tick + flott(S, B.f) : 999;
      if (ein <= (o.vor ?? 15) && !(S.aus && S.tick - S.aus.t0 < K.KETTE) && !(S.aus && vorbei({ aus: S.aus, tick: S.tick + ein }, B.typ))) {
        return B.typ === 0 ? 5 : B.typ === 2 ? (S.nr % 2 ? 3 : 4) : B.typ < 0 ? 4 : 3;
      }
      return 0;
    }

    return { K, ARTEN, WER, T, klemm, lerp, wuerfel, reihe, eile, gegnerBauen, angriffBauen, neuerLauf, eingabe, schritt, enden, vorbei, pilot };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;
  const sanft = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const TOP_COUNT = 5;
  const ENDE_MS = 1180;           // so lange sieht man sich fallen, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.boxbude", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    punkte: 0, grund: "",
    endet: 0,               // die Bildzeit, zu der man zu Boden ging
    dauer: 0,
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom Bild noch nicht gerechnet ist (ms)
    ziel: { a: 0, b: 0, c: 0 },
    codes: 0, stelle: 1,    // die Eingaben der laufenden Probe
    autopilot: null, neuling: false, ruhig: false,
  };

  let shell = null, feld = null, canvas = null, hud = null, g = null;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, zuschauer = null;

  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Alles in Einheiten: Ein Gegner ist gut fünf hoch, die Hüfte liegt bei
  // HUEFTE über der Null; m sind die Bildpunkte je Einheit.
  const HUEFTE = 1.12;
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, m: 100, cx: 0, y0: 0, hoch: true, halb: 1.7, oben: 6, unten: -0.4 };
  function buildPlatz() {
    const platz = shell.el("div", "box-platz");
    feld = shell.el("div", "box-feld");
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    // Ohne WebGL rechnet der Prozessor: dann gröber.
    const dpr = shellApi.bildpunkte(cssW, cssH, flach ? 1 : 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    const gleich = cssW === view.cssW && cssH === view.cssH && frei === view.frei;
    Object.assign(view, { cssW, cssH, dpr, frei, W: Math.round(cssW * dpr), H: Math.round(cssH * dpr) });
    const m = Math.min(cssW / 3.36, (cssH - frei * 0.75) / 5.75);
    view.hoch = cssH > cssW * 1.15;
    view.m = m * dpr;
    view.cx = view.W / 2;
    // Hochkant bleibt oben Luft: Der Gegner steht etwas unter der Mitte.
    const luft = Math.max(0, (cssH - frei * 0.75) / m - 5.75);
    view.unten = -0.42 - luft * 0.42;
    view.y0 = view.H + view.unten * view.m;
    view.oben = view.y0 / view.m;
    view.halb = cssW / 2 / m;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    if (hud.width !== view.W) hud.width = view.W;
    if (hud.height !== view.H) hud.height = view.H;
    grafikMass(gleich);
  }

  // ---------------------------------------------------------------------------
  // Die Lithografie: Formen mit Tuschrand, Schatten aus Kreidekorn
  // ---------------------------------------------------------------------------
  const F = {
    tinte: "#1c1722", papier: "#f6e8c6", weiss: "#fbf3de", rot: "#d63d24", rotTief: "#8f1f16", ocker: "#e5a433", ockerTief: "#a8641c",
    gruen: "#1f5c4c", gruenTief: "#0f332d", haut: "#f3c79b", hautTief: "#b85c38", rosa: "#ec8a62", braun: "#6d3a1f", grau: "#8d8f86", nacht: "#1b2140",
    glut: "#ffd42a",
  };
  function leinwand(w, h, lesen = false) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return { c, q: c.getContext("2d", lesen ? { willReadFrequently: true } : undefined) };
  }
  // Eine weiche Kurve durch die Punkte [x, y, eck?].
  function pfad(p, zu = true, k = 1) {
    const P = new Path2D(), n = p.length, at = (i) => (zu ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
    P.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (zu ? n : n - 1); i += 1) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      const f = k / 6, bx = b[2] ? 0 : (c[0] - a[0]) * f, by = b[2] ? 0 : (c[1] - a[1]) * f, cx = c[2] ? 0 : (d[0] - b[0]) * f, cy = c[2] ? 0 : (d[1] - b[1]) * f;
      P.bezierCurveTo(b[0] + bx, b[1] + by, c[0] - cx, c[1] - cy, c[0], c[1]);
    }
    if (zu) P.closePath();
    return P;
  }
  // Die rechte Hälfte (von oben nach unten) gespiegelt zur ganzen Form.
  const spiegel = (r) => [...r, ...r.slice().reverse().filter((p) => Math.abs(p[0]) > 1e-3).map(([x, y, e]) => [-x, y, e])];
  const rund = (x, y, rx, ry = rx, w = 0) => { const P = new Path2D(); P.ellipse(x, y, rx, ry, w, 0, TAU); return P; };
  // Eine Form: Tusche ringsum, unten rechts dicker, darin die Farbe.
  function form(q, P, farbe, dick = 0.034) {
    q.lineJoin = "round"; q.lineCap = "round";
    q.fillStyle = F.tinte; q.strokeStyle = F.tinte;
    q.lineWidth = dick * 2; q.stroke(P);
    q.save(); q.translate(dick * 0.6, -dick * 0.6); q.lineWidth = dick * 1.1; q.stroke(P); q.fill(P); q.restore();
    if (farbe) { q.fillStyle = farbe; q.fill(P); }
  }
  // Ein Pinselstrich, in der Mitte am dicksten.
  function strich(q, p, breit, farbe = F.tinte, spitz = 0.65) {
    const X = [], n = p.length, at = (i) => p[clamp(i, 0, n - 1)];
    for (let i = 0; i < n - 1; i += 1) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      for (let k = 0; k < 8; k += 1) {
        const t = k / 8, t2 = t * t, t3 = t2 * t;
        X.push([0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]);
      }
    }
    X.push(p[n - 1]);
    const m = X.length, L = [], R = [];
    for (let i = 0; i < m; i += 1) {
      const a = X[Math.max(0, i - 1)], b = X[Math.min(m - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = breit * 0.5 * Math.max(0.06, Math.sin(Math.PI * clamp(i / (m - 1), 0.02, 0.98)) ** spitz);
      L.push([X[i][0] - ((b[1] - a[1]) / l) * w, X[i][1] + ((b[0] - a[0]) / l) * w]);
      R.push([X[i][0] + ((b[1] - a[1]) / l) * w, X[i][1] - ((b[0] - a[0]) / l) * w]);
    }
    q.fillStyle = farbe; q.beginPath(); q.moveTo(L[0][0], L[0][1]);
    for (const [x, y] of L) q.lineTo(x, y);
    for (let i = m - 1; i >= 0; i -= 1) q.lineTo(R[i][0], R[i][1]);
    q.closePath(); q.fill();
  }
  // Das Korn des Steins: ein Feld, in dem jeder Wert gleich oft vorkommt.
  const KORN = 256;
  let kornFeld = null;
  function korn() {
    if (kornFeld) return kornFeld;
    const r = kern.wuerfel(41), n = KORN * KORN, a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i += 1) a[i] = r();
    const at = (x, y) => a[((y + KORN) % KORN) * KORN + ((x + KORN) % KORN)];
    const G = 64, gr = Float32Array.from({ length: G * G }, () => r());
    const grob = (x, y) => { const u = x / 4, v = y / 4, x0 = Math.floor(u), y0 = Math.floor(v), fx = sanft(u - x0), fy = sanft(v - y0), h = (i, j) => gr[((j + G) % G) * G + ((i + G) % G)]; return lerp(lerp(h(x0, y0), h(x0 + 1, y0), fx), lerp(h(x0, y0 + 1), h(x0 + 1, y0 + 1), fx), fy); };
    for (let y = 0; y < KORN; y += 1) for (let x = 0; x < KORN; x += 1) b[y * KORN + x] = at(x, y) * 0.5 + (at(x + 1, y) + at(x, y + 1) + at(x - 1, y) + at(x, y - 1)) * 0.17 + grob(x, y) * 0.42;
    const h = new Uint32Array(2048); let lo = 9, hi = -9;
    for (const v of b) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const f = 2047 / (hi - lo);
    for (const v of b) h[Math.floor((v - lo) * f)] += 1;
    let s = 0; const k = new Float32Array(2048);
    for (let i = 0; i < 2048; i += 1) { s += h[i]; k[i] = s / n; }
    kornFeld = Uint8Array.from(b, (v) => Math.min(255, k[Math.floor((v - lo) * f)] * 255));
    return kornFeld;
  }
  // Ein Abzug vom Stein: malen() legt weiche Schatten als Deckkraft an, das
  // Korn macht harte Kreidepunkte daraus. q steht in Einheiten.
  // In Scheiben zu 96 Zeilen, damit das Malen eines Bogens nie ein Bild lang
  // aufhält: steinStueck() macht eine und sagt, ob noch etwas fehlt.
  const SCHEIBE = 96;
  let steinTmp = null, steinNeben = null;
  function steinAnfang(q, farbe, malen, wie, hart, neben) {
    const w = q.canvas.width, h = q.canvas.height;
    let T = neben ? steinNeben : steinTmp;
    if (!T || T.c.width < w || T.c.height < h) { T = leinwand(Math.max(w, T?.c.width || 0), Math.max(h, T?.c.height || 0), true); if (neben) steinNeben = T; else steinTmp = T; }
    const s = T.q;
    s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, w, h);
    s.setTransform(q.getTransform()); s.fillStyle = "#000"; s.globalAlpha = 1;
    malen(s);
    s.setTransform(1, 0, 0, 1, 0, 0);
    return { q, T, w, h, y: 0, wie, hart, r: parseInt(farbe.slice(1, 3), 16), g: parseInt(farbe.slice(3, 5), 16), b: parseInt(farbe.slice(5, 7), 16) };
  }
  function steinStueck(A) {
    const { q, T, w, h, hart, r, g: gr, b } = A, s = T.q, n = korn();
    if (A.y < h) {
      const hs = Math.min(SCHEIBE, h - A.y), D = s.getImageData(0, A.y, w, hs), d = D.data;
      let etwas = false;
      for (let y = 0, i = 3; y < hs; y += 1) {
        const zeile = ((y + A.y) & 255) << 8;
        for (let x = 0; x < w; x += 1, i += 4) {
          const a = d[i];
          if (!a) continue;
          etwas = true;
          const v = (a * 1.28 - n[zeile | (x & 255)]) * hart;
          d[i] = v < 0 ? 0 : v > 255 ? 255 : v; d[i - 3] = r; d[i - 2] = gr; d[i - 1] = b;
        }
      }
      if (etwas) s.putImageData(D, 0, A.y);
      A.y += hs;
      return true;
    }
    q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = A.wie;
    q.drawImage(T.c, 0, 0, w, h, 0, 0, w, h); q.restore();
    return false;
  }
  function stein(q, farbe, malen, wie = "source-atop", hart = 4) {
    if (q.liste) { q.liste.push([null, farbe, malen, wie, hart]); return; }
    const A = steinAnfang(q, farbe, malen, wie, hart, false);
    while (steinStueck(A));
  }
  // Ein Schreiber sieht für die Malfunktionen aus wie eine Leinwand, merkt
  // sich aber nur, was zu tun ist. abspielen() arbeitet es später ab, jedes
  // Mal nur bis zur Frist.
  const BEFEHLE = ["arc", "beginPath", "clip", "closePath", "drawImage", "ellipse", "fill", "fillRect", "fillText", "lineTo", "moveTo", "quadraticCurveTo", "restore", "rotate", "save", "scale", "setTransform", "stroke", "strokeRect", "strokeText", "transform", "translate", "rect", "bezierCurveTo"];
  const WERTE = ["fillStyle", "strokeStyle", "lineWidth", "lineCap", "lineJoin", "globalAlpha", "globalCompositeOperation", "font", "textAlign", "textBaseline"];
  const messQ = leinwand(4, 4).q;
  function schreiber() {
    const l = [], R = { liste: l };
    for (const n of BEFEHLE) R[n] = (...a) => { l.push([n, a]); };
    for (const n of ["measureText", "createLinearGradient", "createRadialGradient"]) R[n] = (...a) => messQ[n](...a);
    for (const n of WERTE) Object.defineProperty(R, n, { set(v) { l.push([n, v]); if (n === "font") messQ.font = v; } });
    return R;
  }
  const IST_WERT = new Set(WERTE);
  // stand: { q, liste, i, A }; gibt true, solange noch etwas fehlt.
  function abspielen(st, frist) {
    const { q, liste } = st;
    let n = 0;
    while (st.i < liste.length) {
      const b = liste[st.i];
      if (b[0] === null) {
        st.A ||= steinAnfang(q, b[1], b[2], b[3], b[4], true);
        if (steinStueck(st.A)) { if (performance.now() >= frist) return true; continue; }
        st.A = null;
        n = 15;
      } else if (IST_WERT.has(b[0])) q[b[0]] = b[1]; else q[b[0]](...b[1]);
      st.i += 1; n += 1;
      if ((n & 15) === 0 && performance.now() >= frist) return st.i < liste.length;
    }
    return false;
  }
  // Ein weicher Fleck Schatten (oder Licht) für den Stein.
  function fleck(s, x, y, rx, ry = rx, a = 1, w = 0, kern0 = 0) {
    s.save(); s.translate(x, y); s.rotate(w); s.scale(rx, ry);
    const v = s.createRadialGradient(0, 0, kern0, 0, 0, 1);
    v.addColorStop(0, `rgba(0,0,0,${a})`); v.addColorStop(0.5, `rgba(0,0,0,${a * 0.55})`); v.addColorStop(1, "rgba(0,0,0,0)");
    s.fillStyle = v; s.beginPath(); s.arc(0, 0, 1, 0, TAU); s.fill(); s.restore();
  }
  // Ein Schatten, der am Rand einer Form entlang nach innen ausläuft.
  function randSchatten(s, P, dx, dy, breit, a = 1) {
    s.save(); s.clip(P);
    for (let i = 5; i >= 1; i -= 1) {
      const k = i / 5;
      s.globalAlpha = a * 0.34; s.lineWidth = breit * 2 * k; s.strokeStyle = "#000";
      s.save(); s.translate(dx * k, dy * k); s.stroke(P); s.restore();
    }
    s.restore();
  }
  function schrift(q, text, x, y, hoehe, farbe, { rand = F.tinte, dick = 0.05, breit = 0, schraeg = 0, art = "900", bogen = 0 } = {}) {
    q.save(); q.translate(x, y); q.scale(1, -1); q.transform(1, 0, -schraeg, 1, 0, 0);
    q.font = `${art} 100px Georgia, "Times New Roman", "DejaVu Serif", serif`; q.textAlign = "center"; q.textBaseline = "alphabetic"; q.lineJoin = "round";
    const f = hoehe / 71, w = q.measureText(text).width * f, sx = breit && w > breit ? breit / w : breit && w < breit * 0.72 ? Math.min(1.25, (breit * 0.72) / w) : 1;
    q.scale(f * sx, f);
    const zeichen = (malen) => {
      if (!bogen) { malen(text, 0, 0); return; }
      const ganz = q.measureText(text).width; let u = -ganz / 2;
      for (const z of text) { const b = q.measureText(z).width, m = (u + b / 2) / (ganz / 2); q.save(); q.translate(u + b / 2, (m * m - 1) * bogen * 100 / 2 + bogen * 25); q.rotate(m * bogen * 0.42); malen(z, 0, 0); q.restore(); u += b; }
    };
    if (dick) {
      q.strokeStyle = rand; q.lineWidth = (dick * 2) / f; zeichen((z, a, b) => q.strokeText(z, a, b));
      q.fillStyle = rand; for (let i = 1; i <= 3; i += 1) { q.save(); q.translate((dick * 0.5 * i) / f, (dick * 0.5 * i) / f); q.lineWidth = dick / f; zeichen((z, a, b) => { q.strokeText(z, a, b); q.fillText(z, a, b); }); q.restore(); }
    }
    q.fillStyle = farbe; zeichen((z, a, b) => q.fillText(z, a, b));
    q.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Druckerpresse: WebGL, und ohne Grafikkarte dasselbe Bild in 2D
  // ---------------------------------------------------------------------------
  // Jede Figur ist in Teile zerlegt, einmal gemalt (der Bogen, ein Atlas) und
  // danach nur noch aufgelegt. Alle Ecken rechnet der Prozessor: Gestalt →
  // Dellen (jede Faust, die trifft, drückt das Netz ein) → Kamera. Die Karte
  // legt nur Bilder auf und dämpft Licht und Schärfe am Rand, wo das Auge
  // zuschwillt.
  let gl = null, flach = null;    // flach: der 2D-Pinsel, wenn es keine Karte gibt
  const gfx = { ok: false, sprite: null, grund: null, boegen: [null, null], gemein: null, steine: null, steinMass: null, neu: true };
  const SCHREIB = { vert: null, vertB: null, idx: null, n: 0, ni: 0 };
  const ECKEN = 16000, STRIDE = 24;
  const VS = `#version 300 es
  layout(location=0) in vec2 p; layout(location=1) in vec2 u; layout(location=2) in vec4 f; layout(location=3) in vec4 b;
  out vec2 vu; out vec4 vf; out vec4 vb;
  void main() { vu = u; vf = f; vb = b; gl_Position = vec4(p, 0.0, 1.0); }`;
  // Das Auge: links und rechts schwillt ein Lid zu, dahinter wird es unscharf.
  const AUGE = `
  uniform vec4 uAuge; uniform vec2 uGross; uniform vec3 uOben; uniform vec3 uUnten;
  float unscharf(vec2 p) { return uAuge.z * smoothstep(0.24, 0.62, length((p - vec2(0.5, 0.52)) * vec2(1.0, 0.86))) * 4.2; }
  vec3 sehen(vec3 c, float a, vec2 p) {
    c *= mix(uUnten, uOben, smoothstep(0.02, 0.95, p.y));
    float l = 1.0 - smoothstep(0.82, 1.06, length((p - vec2(-0.3, 0.66)) / vec2(0.26 + 0.29 * uAuge.x, 0.5 + 0.34 * uAuge.x)));
    float r = 1.0 - smoothstep(0.82, 1.06, length((p - vec2(1.3, 0.62)) / vec2(0.26 + 0.29 * uAuge.y, 0.5 + 0.34 * uAuge.y)));
    float o = max(l * step(0.001, uAuge.x), r * step(0.001, uAuge.y));
    c = mix(c, vec3(0.17, 0.05, 0.10) * a, o * 0.95);
    return c * (1.0 - uAuge.w * smoothstep(0.3, 0.85, length(p - 0.5)));
  }`;
  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D uT; in vec2 vu; in vec4 vf; in vec4 vb; out vec4 aus; ${AUGE}
  void main() {
    vec2 p = gl_FragCoord.xy / uGross;
    vec4 c = texture(uT, vu, unscharf(p) - 0.35);
    c.rgb = mix(c.rgb * vf.rgb, vb.rgb * c.a, vb.a);
    c.rgb = sehen(c.rgb, c.a, p);
    aus = c * vf.a;
  }`;
  // Der Hintergrund: drei Steine (Rot = Streifen, Grün = Schatten, Blau =
  // Tusche), hier erst mit den Farben des Gegners bedruckt – und bei jedem
  // Treffer verrutscht der Passer.
  const GS = `#version 300 es
  precision highp float;
  uniform sampler2D uT; uniform vec3 uPapier; uniform vec3 uStreif; uniform vec3 uSchatt; uniform vec3 uTinte; uniform vec4 uVersatz;
  in vec2 vu; in vec4 vf; in vec4 vb; out vec4 aus; ${AUGE}
  void main() {
    vec2 p = gl_FragCoord.xy / uGross; float s = unscharf(p) - 0.3;
    float a = texture(uT, vu + uVersatz.xy, s).r, b = texture(uT, vu + uVersatz.zw, s).g, t = texture(uT, vu, s).b;
    vec3 c = mix(uPapier, uStreif, a);
    c = mix(c, uSchatt, b * 0.9);
    c = mix(c, uTinte, t);
    aus = vec4(sehen(c, 1.0, p), 1.0);
  }`;
  function programm(vs, fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const o = {};
    for (const n of ["uT", "uAuge", "uGross", "uOben", "uUnten", "uPapier", "uStreif", "uSchatt", "uTinte", "uVersatz"]) o[n] = gl.getUniformLocation(p, n);
    return { p, o };
  }
  function grafikBauen() {
    gfx.sprite = programm(VS, FS); gfx.grund = programm(VS, GS);
    gfx.vao = gl.createVertexArray(); gl.bindVertexArray(gfx.vao);
    gfx.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gfx.vb); gl.bufferData(gl.ARRAY_BUFFER, ECKEN * STRIDE, gl.DYNAMIC_DRAW);
    gfx.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gfx.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ECKEN * 12, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 20);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gfx.boegen = [null, null]; gfx.gemein = null; gfx.steine = null; gfx.steinMass = null;
    gfx.ok = true;
  }
  function flaeche() {
    const c = document.createElement("canvas"); c.className = "box-canvas"; c.setAttribute("aria-hidden", "true");
    return c;
  }
  function flachWerden() {
    gfx.ok = false; gl = null;
    const neu = flaeche();
    canvas?.replaceWith(neu); canvas = neu;
    flach = canvas.getContext("2d", { alpha: false });
    gfx.boegen = [null, null]; gfx.gemein = null; gfx.steine = null; gfx.steinMass = null; gfx.neu = true;
    view.cssW = 0;
  }
  function leinwandBauen() {
    canvas = flaeche();
    hud = document.createElement("canvas"); hud.className = "box-hud"; hud.setAttribute("aria-hidden", "true"); g = hud.getContext("2d");
    SCHREIB.puffer = new ArrayBuffer(ECKEN * STRIDE); SCHREIB.f = new Float32Array(SCHREIB.puffer); SCHREIB.b = new Uint32Array(SCHREIB.puffer); SCHREIB.idx = new Uint16Array(ECKEN * 6);
    if (!/[?&]ohnegl\b/.test(window.location.search)) {
      try {
        gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
        if (gl) grafikBauen();
      } catch (fehler) { console.warn(fehler); gfx.ok = false; }
    }
    if (!gfx.ok) { flachWerden(); return; }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gfx.ok = false; gfx.verloren = state.zeit; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); gfx.neu = true; view.cssW = 0; } catch (fehler) { console.warn(fehler); } });
  }

  // ---- Die Bogen: Teile malen und auf eine Textur legen, Stück für Stück
  const BOGEN = 2048, SAUM = 12;
  // liste: [name, [x0, y0, x1, y1], malen(q), { nx, ny, d }] – d: feiner gemalt
  function bogenPlanen(liste, slot) {
    let d = clamp(view.m * 1.02, 96, 250), lage = null;
    for (; d > 40; d *= 0.95) {
      const l = liste.map((z, i) => ({ i, w: Math.ceil((z[1][2] - z[1][0]) * d * (z[3]?.d || 1)) + 2 * SAUM, h: Math.ceil((z[1][3] - z[1][1]) * d * (z[3]?.d || 1)) + 2 * SAUM })).sort((a, b) => b.h - a.h);
      let x = 0, y = 0, reihe = 0, passt = true;
      for (const t of l) {
        if (t.w > BOGEN) { passt = false; break; }
        if (x + t.w > BOGEN) { x = 0; y += reihe; reihe = 0; }
        t.x = x; t.y = y; x += t.w; reihe = Math.max(reihe, t.h);
      }
      if (passt && y + reihe <= BOGEN) { lage = l; break; }
    }
    const B = { d, teile: {}, tex: null, offen: [], fertig: false, slot };
    B.offen.push(() => {
      if (!gl) return;
      const alt = slot >= 0 && B.tex;
      B.tex = alt || gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, B.tex);
      if (!alt) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, BOGEN, BOGEN, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    for (const t of lage) {
      let st = null;
      // Ein Schritt gibt true zurück, solange er nicht fertig ist.
      B.offen.push((frist) => {
        const [name, box, malen, o = {}] = liste[t.i], dd = d * (o.d || 1);
        if (!st) {
          const { c, q } = leinwand(t.w, t.h, Boolean(gl)), R = schreiber();
          q.setTransform(dd, 0, 0, -dd, SAUM - box[0] * dd, SAUM + box[3] * dd);
          malen(R);
          st = { c, q, liste: R.liste, i: 0, A: null };
        }
        if (abspielen(st, frist)) return true;
        const c = st.c, T = { name, box, nx: o.nx || 3, ny: o.ny || 3, B, u0: (t.x + SAUM) / BOGEN, u1: (t.x + SAUM + (box[2] - box[0]) * dd) / BOGEN, v1: (t.y + SAUM) / BOGEN, v0: (t.y + SAUM + (box[3] - box[1]) * dd) / BOGEN, farbe: o.farbe || F.haut, c: null, dd };
        if (gl) { gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, t.x, t.y, gl.RGBA, gl.UNSIGNED_BYTE, c); } else T.c = c;
        B.teile[name] = T;
        st = null;
        return false;
      });
    }
    B.offen.push(() => {
      if (gl) { gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      B.fertig = true;
    });
    return B;
  }
  const bogenGanz = (B) => { while (B.offen.length) if (!B.offen[0](Infinity)) B.offen.shift(); return B; };
  // Der Bogen des Gegners art: im einen Fach liegt der jetzige, im andern
  // entsteht in den ruhigen Bildern schon der nächste.
  function bogenVon(art) {
    let B = gfx.boegen.find((b) => b?.art === art);
    if (!B) { B = bogenAnlegen(art, state.S ? state.S.nr % 2 : 0); }
    if (!B.fertig) bogenGanz(B);
    return B;
  }
  function bogenAnlegen(art, slot) {
    const alt = gfx.boegen[slot], B = bogenPlanen(KUNST[art].teile(), slot);
    B.art = art;
    gfx.boegen[slot] = Object.assign(B, { tex: alt?.tex || null });
    if (flach) B.offen.push(() => { flachGrund(KUNST[art].pal, slot); });
    return B;
  }
  function voraus(budget) {
    const S = state.S;
    if (!S || (!gl && !flach) || (gl && !gfx.ok)) return;
    const slot = (S.nr + 1) % 2, art = kern.gegnerBauen(S.saat, S.nr + 1).art, jetzt = gfx.boegen[S.nr % 2];
    if (!jetzt?.fertig || jetzt.art !== S.G.art) return;
    let B = gfx.boegen[slot];
    if (B?.art !== art) { if (S.phase === "auftritt" && S.nr) return; B = bogenAnlegen(art, slot); }
    const t0 = performance.now();
    while (B.offen.length && performance.now() - t0 < budget) if (!B.offen[0](t0 + budget)) B.offen.shift();
  }

  // Die Fläche hat ein neues Mass (gleich: nur gröber gemalt – dann bleiben die Bogen).
  function grafikMass(gleich) {
    if (!gfx.ok && !flach) return;
    if (!gleich || gfx.neu) { gfx.boegen = gfx.boegen.map((b) => (b ? { tex: b.tex, art: "", offen: [], fertig: false } : null)); gfx.neu = false; const alt = gfx.gemein; gfx.gemein = null; if (alt?.tex && gl) gl.deleteTexture(alt.tex); }
    if (!gfx.gemein) gfx.gemein = bogenGanz(bogenPlanen(GEMEIN(), -1));
    grundMalen();
  }
  function grundMalen() {
    const x0 = -view.halb - 1.0, x1 = view.halb + 1.0, y0 = view.unten - 0.75, y1 = view.oben + view.unten * 0 + 1.05;
    const mass = [x0, y0, x1, y1].map((v) => v.toFixed(2)).join();
    if (gfx.steine && gfx.steinMass?.text === mass) return;
    const d = Math.min(view.m, 2048 / (x1 - x0), 2048 / (y1 - y0), 210);
    const w = Math.round((x1 - x0) * d), h = Math.round((y1 - y0) * d);
    const lagen = [0, 1, 2].map(() => leinwand(w, h));
    for (const l of lagen) l.q.setTransform(d, 0, 0, -d, -x0 * d, y1 * d);
    zeltMalen(lagen[0].q, lagen[1].q, lagen[2].q, { x0, x1, y0, y1 });
    gfx.steinMass = { text: mass, x0, x1, y0, y1, lagen, w, h, d };
    if (gl) {
      const alle = leinwand(w, h);
      alle.q.fillStyle = "#000"; alle.q.fillRect(0, 0, w, h);
      lagen.forEach((l, i) => {
        l.q.setTransform(1, 0, 0, 1, 0, 0); l.q.globalCompositeOperation = "source-in"; l.q.fillStyle = ["#f00", "#0f0", "#00f"][i]; l.q.fillRect(0, 0, w, h);
        alle.q.globalCompositeOperation = "lighter"; alle.q.drawImage(l.c, 0, 0);
      });
      gfx.steine ||= gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, gfx.steine);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, alle.c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gfx.steinMass.lagen = null;
    } else { gfx.steine = {}; gfx.flachBild = []; }
  }

  // ---- Auflegen
  // M: Gestalt (in Einheiten), dann die Dellen, dann KAM (Einheiten → −1…1).
  const M = new Float64Array(6), STAPEL = []; let stapelN = 0;
  const KAM = new Float64Array(6);
  const heim = () => { M[0] = 1; M[1] = 0; M[2] = 0; M[3] = 1; M[4] = 0; M[5] = 0; stapelN = 0; };
  function merk() { const s = STAPEL[stapelN] ||= new Float64Array(6); s.set(M); stapelN += 1; }
  function zurueck() { stapelN -= 1; M.set(STAPEL[stapelN]); }
  function ruecken(x, y, w = 0, sx = 1, sy = sx) {
    const [a, b, c, d, e, f] = M, co = Math.cos(w), si = Math.sin(w);
    M[4] = a * x + c * y + e; M[5] = b * x + d * y + f;
    M[0] = (a * co + c * si) * sx; M[1] = (b * co + d * si) * sx; M[2] = (c * co - a * si) * sy; M[3] = (d * co - b * si) * sy;
  }
  // Farbe (0 … 1 je Kanal), Deckkraft und Blitz (eine Farbe, die alles übermalt).
  let farbWort = 0xffffffff, blitzWort = 0, deck = 1;
  const wort = (r, gr, b, a) => ((clamp(a, 0, 1) * 255) << 24 | (clamp(b, 0, 1) * 255) << 16 | (clamp(gr, 0, 1) * 255) << 8 | (clamp(r, 0, 1) * 255)) >>> 0;
  const rgb = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
  const farben = new Map();
  const rgbVon = (hex) => { let c = farben.get(hex); if (!c) { c = rgb(hex); farben.set(hex, c); } return c; };
  // tonHex, blitzHex, blitzK: dasselbe für den Prozessor (ohne WebGL).
  let tonHex = "", blitzHex = "", blitzK = 0;
  function decke(a) { deck = a; tonHex = ""; farbWort = wort(1, 1, 1, a); }
  function toenen(hex, a = 1) { const c = rgbVon(hex); deck = a; tonHex = hex === "#ffffff" ? "" : hex; farbWort = wort(c[0], c[1], c[2], a); }
  function blitzen(hex0, k0) { const hex = blitzFest || hex0, k = blitzFest ? 1 : k0; if (k <= 0.003) { blitzWort = 0; return; } const c = rgbVon(hex); blitzHex = hex; blitzK = k; blitzWort = wort(c[0], c[1], c[2], k); }
  // Eine Farbkopie eines Teils, einmal gemacht und behalten.
  function gefaerbt(T, hex, ganz) {
    const n = hex + (ganz ? "!" : ""), m = (T.kopien ||= new Map());
    let c = m.get(n);
    if (!c) {
      const l = leinwand(T.c.width, T.c.height);
      l.q.drawImage(T.c, 0, 0);
      if (!ganz) { l.q.globalCompositeOperation = "multiply"; l.q.fillStyle = hex; l.q.fillRect(0, 0, l.c.width, l.c.height); l.q.globalCompositeOperation = "destination-in"; l.q.drawImage(T.c, 0, 0); } else { l.q.globalCompositeOperation = "source-in"; l.q.fillStyle = hex; l.q.fillRect(0, 0, l.c.width, l.c.height); }
      m.set(n, c = l.c);
    }
    return c;
  }
  // Dellen: Ort, Radius, Stoss.
  const DELLEN = Array.from({ length: 5 }, () => ({ x: 0, y: 0, r: 1, dx: 0, dy: 0 })); let dellenN = 0;

  const abschnitte = []; let abN = 0;
  function abschnitt(B) {
    const a = abN ? abschnitte[abN - 1] : null;
    if (a && a.B === B) return;
    const n = abschnitte[abN] ||= { B: null, ab: 0 };
    n.B = B; n.ab = SCHREIB.ni; abN += 1;
  }
  function ecke(x, y, u, v) {
    let X = M[0] * x + M[2] * y + M[4], Y = M[1] * x + M[3] * y + M[5];
    for (let i = 0; i < dellenN; i += 1) {
      const d = DELLEN[i], ex = (X - d.x) / d.r, ey = (Y - d.y) / d.r, q = ex * ex + ey * ey;
      if (q < 5) { const k = Math.exp(-q * 1.4); X += d.dx * k; Y += d.dy * k; }
    }
    const n = SCHREIB.n * 6, V = SCHREIB.f;
    V[n] = KAM[0] * X + KAM[2] * Y + KAM[4]; V[n + 1] = KAM[1] * X + KAM[3] * Y + KAM[5]; V[n + 2] = u; V[n + 3] = v;
    SCHREIB.b[n + 4] = farbWort; SCHREIB.b[n + 5] = blitzWort;
    SCHREIB.n += 1;
  }
  function netz(n0, nx, ny) {
    const I = SCHREIB.idx; let k = SCHREIB.ni;
    for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
      const a = n0 + j * (nx + 1) + i, b = a + nx + 1;
      I[k] = a; I[k + 1] = a + 1; I[k + 2] = b; I[k + 3] = b; I[k + 4] = a + 1; I[k + 5] = b + 1; k += 6;
    }
    SCHREIB.ni = k;
  }
  const PX = new Float64Array(6);
  function flachMatrix(x, y, w, sx, sy) {
    merk(); ruecken(x, y, w, sx, -sy);
    // −1…1 → Bildpunkte
    const hx = view.W / 2, hy = view.H / 2, [a, b, c, d, e, f] = M;
    const A = (KAM[0] * a + KAM[2] * b) * hx, B = -(KAM[1] * a + KAM[3] * b) * hy, C = (KAM[0] * c + KAM[2] * d) * hx, D = -(KAM[1] * c + KAM[3] * d) * hy;
    PX[0] = A; PX[1] = B; PX[2] = C; PX[3] = D; PX[4] = (KAM[0] * e + KAM[2] * f + KAM[4] + 1) * hx; PX[5] = (1 - (KAM[1] * e + KAM[3] * f + KAM[5])) * hy;
    zurueck();
  }
  // Ein Teil auflegen: an (x, y), gedreht um w, gestreckt.
  function bild(T, x = 0, y = 0, w = 0, sx = 1, sy = sx) {
    if (!T || deck <= 0.004) return;
    if (flach) {
      flachMatrix(x, y, w, sx, sy);
      flach.setTransform(PX[0], PX[1], PX[2], PX[3], PX[4], PX[5]); flach.globalAlpha = deck;
      const r = SAUM / T.dd;
      const c = blitzWort && blitzK > 0.98 ? gefaerbt(T, blitzHex, true) : tonHex ? gefaerbt(T, tonHex, false) : T.c;
      flach.drawImage(c, T.box[0] - r, -T.box[3] - r, c.width / T.dd, c.height / T.dd);
      if (blitzWort && blitzK <= 0.98) { flach.globalAlpha = deck * blitzK; flach.drawImage(gefaerbt(T, blitzHex, true), T.box[0] - r, -T.box[3] - r, c.width / T.dd, c.height / T.dd); }
      return;
    }
    if (SCHREIB.n + (T.nx + 1) * (T.ny + 1) >= ECKEN) return;
    abschnitt(T.B);
    const n0 = SCHREIB.n, co = Math.cos(w), si = Math.sin(w), b = T.box;
    for (let j = 0; j <= T.ny; j += 1) {
      const fy = j / T.ny, ly = lerp(b[1], b[3], fy) * sy, v = lerp(T.v0, T.v1, fy);
      for (let i = 0; i <= T.nx; i += 1) {
        const fx = i / T.nx, lx = lerp(b[0], b[2], fx) * sx;
        ecke(x + lx * co - ly * si, y + lx * si + ly * co, lerp(T.u0, T.u1, fx), v);
      }
    }
    netz(n0, T.nx, T.ny);
  }
  // Ein Band (Arm, Schwanz) entlang einer Kurve: von (x0, y0) über (x1, y1)
  // nach (x2, y2), Breite b0 → b1. Das Teil liegt der Länge nach: oben der Anfang.
  function band(T, x0, y0, x1, y1, x2, y2, b0, b1, n = 10) {
    if (!T || deck <= 0.004) return;
    const kx = 2 * x1 - (x0 + x2) / 2, ky = 2 * y1 - (y0 + y2) / 2;
    if (flach) {
      flachMatrix(0, 0, 0, 1, 1);
      flach.setTransform(PX[0], PX[1], PX[2], PX[3], PX[4], PX[5]); flach.globalAlpha = deck; flach.lineCap = "round";
      for (const [f, d] of (blitzWort && blitzK > 0.98 ? [[blitzHex, 0.07]] : [[F.tinte, 0.07], [T.farbe, 0]])) { flach.strokeStyle = f; for (let i = 0; i < 5; i += 1) { const t0 = i / 5, t1 = (i + 1) / 5, at = (t, a, k, c) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * k + t * t * c; flach.lineWidth = lerp(b0, b1, t0 + 0.1) * 0.9 + d; flach.beginPath(); flach.moveTo(at(t0, x0, kx, x2), -at(t0, y0, ky, y2)); flach.lineTo(at(t1, x0, kx, x2), -at(t1, y0, ky, y2)); flach.stroke(); } }
      return;
    }
    if (SCHREIB.n + (n + 1) * 3 >= ECKEN) return;
    abschnitt(T.B);
    const n0 = SCHREIB.n;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n, s = 1 - t, X = s * s * x0 + 2 * t * s * kx + t * t * x2, Y = s * s * y0 + 2 * t * s * ky + t * t * y2;
      let dx = s * (kx - x0) + t * (x2 - kx), dy = s * (ky - y0) + t * (y2 - ky); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const b = lerp(b0, b1, t) / 2, v = lerp(T.v1, T.v0, t);
      ecke(X + dy * b, Y - dx * b, T.u0, v); ecke(X, Y, (T.u0 + T.u1) / 2, v); ecke(X - dy * b, Y + dx * b, T.u1, v);
    }
    netz(n0, 2, n);
  }
  const laden = () => { gl.bufferData(gl.ARRAY_BUFFER, SCHREIB.f, gl.STREAM_DRAW, 0, SCHREIB.n * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, SCHREIB.idx, gl.STREAM_DRAW, 0, SCHREIB.ni); };
  function lichtSetzen(o, L) {
    gl.uniform4f(o.uAuge, L.l, L.r, L.blur, L.dunkel); gl.uniform2f(o.uGross, view.W, view.H);
    gl.uniform3f(o.uOben, L.oben[0], L.oben[1], L.oben[2]); gl.uniform3f(o.uUnten, L.unten[0], L.unten[1], L.unten[2]);
  }
  // Der Hintergrund, so verschoben, wie die Kamera steht.
  // Ohne WebGL: das Zelt fertig eingefärbt, je Fach eines.
  function flachGrund(pal, slot) {
    const s = gfx.steinMass, alt = gfx.flachBild[slot];
    if (alt?.pal === pal.name) return alt.c;
    const b = alt || leinwand(s.w, s.h);
    b.q.globalCompositeOperation = "source-over"; b.q.fillStyle = pal.papierHex; b.q.fillRect(0, 0, s.w, s.h);
    s.lagen.forEach((l, i) => { l.q.setTransform(1, 0, 0, 1, 0, 0); l.q.globalCompositeOperation = "source-in"; l.q.fillStyle = [pal.streifHex, pal.schattHex, pal.tinteHex][i]; l.q.fillRect(0, 0, s.w, s.h); b.q.globalAlpha = i === 1 ? 0.8 : 1; b.q.drawImage(l.c, 0, 0); b.q.globalAlpha = 1; });
    b.pal = pal.name; gfx.flachBild[slot] = b;
    return b.c;
  }
  function grundLegen(pal, L, kx, ky, kw, zoom, versatz) {
    const s = gfx.steinMass;
    if (flach) {
      const bild0 = flachGrund(pal, state.S.nr % 2);
      flach.setTransform(1, 0, 0, 1, 0, 0); flach.globalAlpha = 1;
      const f = (view.m / s.d) * zoom;
      flach.translate(view.cx, view.H / 2); flach.rotate(kw);
      flach.drawImage(bild0, (s.x0 - kx) * view.m * zoom, -(s.y1 - ky - (view.y0 - view.H / 2) / view.m) * view.m * zoom, s.w * f, s.h * f);
      return;
    }
    const p = gfx.grund; gl.useProgram(p.p);
    gl.uniform1i(p.o.uT, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gfx.steine);
    gl.uniform3fv(p.o.uPapier, pal.papier); gl.uniform3fv(p.o.uStreif, pal.streif); gl.uniform3fv(p.o.uSchatt, pal.schatt); gl.uniform3fv(p.o.uTinte, pal.tinte);
    const bw = s.x1 - s.x0, bh = s.y1 - s.y0;
    gl.uniform4f(p.o.uVersatz, versatz[0] / bw, versatz[1] / bh, versatz[2] / bw, versatz[3] / bh);
    lichtSetzen(p.o, L);
    SCHREIB.n = 0; SCHREIB.ni = 0; const V = SCHREIB.f, co = Math.cos(kw), si = Math.sin(kw), my = (view.y0 - view.H / 2) / view.m;
    for (const [i, x, y] of [[0, -1, -1], [1, 1, -1], [2, -1, 1], [3, 1, 1]]) {
      const ex = (x * view.W) / 2 / view.m / zoom, ey = (y * view.H) / 2 / view.m / zoom, X = ex * co - ey * si + kx, Y = ex * si + ey * co + ky + my;
      V[i * 6] = x; V[i * 6 + 1] = y; V[i * 6 + 2] = (X - s.x0) / bw; V[i * 6 + 3] = (s.y1 - Y) / bh;
    }
    SCHREIB.n = 4; netz(0, 1, 1);
    gl.disable(gl.BLEND);
    laden();
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.BLEND);
    SCHREIB.n = 0; SCHREIB.ni = 0; abN = 0;
  }
  // Die Kamera: Einheiten → −1…1.
  function kamera(kx, ky, kw, zoom) {
    const f = (2 * view.m * zoom) / view.W, h = (2 * view.m * zoom) / view.H, co = Math.cos(kw), si = Math.sin(kw), my = (view.y0 - view.H / 2) / view.m;
    KAM[0] = co * f; KAM[2] = si * f; KAM[4] = -(kx * co + (ky + my) * si) * f;
    KAM[1] = -si * h; KAM[3] = co * h; KAM[5] = (kx * si - (ky + my) * co) * h;
  }
  // Ohne WebGL: die Lider als zwei weiche dunkle Ellipsen über allem.
  let lid = null;
  function lidLegen(L) {
    if (!lid) { lid = leinwand(128, 128); const v = lid.q.createRadialGradient(64, 64, 0, 64, 64, 64); v.addColorStop(0, "rgba(43,13,26,.95)"); v.addColorStop(0.74, "rgba(43,13,26,.95)"); v.addColorStop(1, "rgba(43,13,26,0)"); lid.q.fillStyle = v; lid.q.fillRect(0, 0, 128, 128); }
    flach.setTransform(1, 0, 0, 1, 0, 0); flach.globalAlpha = 1;
    for (const [z, x, y] of [[L.l, -0.3, 0.34], [L.r, 1.3, 0.38]]) { if (z < 0.01) continue; const rx = (0.26 + 0.29 * z) * 1.08 * view.W, ry = (0.5 + 0.34 * z) * 1.08 * view.H; flach.drawImage(lid.c, x * view.W - rx, y * view.H - ry, rx * 2, ry * 2); }
  }
  function drucken(L) {
    if (flach || !SCHREIB.ni) { abN = 0; return; }
    const p = gfx.sprite; gl.useProgram(p.p); gl.uniform1i(p.o.uT, 0); lichtSetzen(p.o, L);
    laden();
    for (let i = 0; i < abN; i += 1) {
      const a = abschnitte[i], bis = i + 1 < abN ? abschnitte[i + 1].ab : SCHREIB.ni;
      gl.bindTexture(gl.TEXTURE_2D, a.B.tex);
      gl.drawElements(gl.TRIANGLES, bis - a.ab, gl.UNSIGNED_SHORT, a.ab * 2);
    }
    SCHREIB.n = 0; SCHREIB.ni = 0; abN = 0;
  }

  // ---------------------------------------------------------------------------
  // Das Zelt: drei Steine – Streifen, Schatten, Tusche
  // ---------------------------------------------------------------------------
  const lampen = [];
  function zeltMalen(a, b, t, R) {
    const { x0, x1, y0, y1 } = R, r = kern.wuerfel(7), BODEN = 0.92, SPITZE = 11;
    const bei = (x, y) => x * (1 - (y - BODEN) / (SPITZE - BODEN) * 0.82);
    const W = 0.64, n = Math.ceil(Math.max(-x0, x1) / W * 1.9) + 1;
    t.lineCap = "round"; t.lineJoin = "round"; t.strokeStyle = "#fff"; t.fillStyle = "#fff"; a.fillStyle = "#fff";
    // Die Bahnen laufen nach oben zusammen und hängen ein wenig durch.
    const bahn = (q, x, breit) => { q.beginPath(); q.moveTo(bei(x, BODEN), BODEN); q.quadraticCurveTo(bei(x, 3.6) + 0.05 * Math.sin(x * 9), 3.6, bei(x, y1), y1); if (breit) { q.lineTo(bei(x + breit, y1), y1); q.quadraticCurveTo(bei(x + breit, 3.6) + 0.05 * Math.sin((x + breit) * 9), 3.6, bei(x + breit, BODEN), BODEN); q.closePath(); } };
    for (let i = -n; i <= n; i += 2) { bahn(a, i * W - W / 2, W); a.fill(); }
    stein(b, "#ffffff", (s) => {
      for (let i = -n; i <= n; i += 1) { const x = i * W - W / 2; for (let y = BODEN; y < y1; y += 0.5) fleck(s, bei(x, y) + 0.1, y, 0.24, 0.6, 0.34); }
      const v = s.createLinearGradient(0, y1, 0, BODEN); v.addColorStop(0, "rgba(0,0,0,.95)"); v.addColorStop(0.36, "rgba(0,0,0,.5)"); v.addColorStop(0.62, "rgba(0,0,0,.12)"); v.addColorStop(0.86, "rgba(0,0,0,.1)"); v.addColorStop(1, "rgba(0,0,0,.5)");
      s.fillStyle = v; s.fillRect(x0, BODEN, x1 - x0, y1 - BODEN);
      for (const x of [x0, x1]) fleck(s, x, 2.6, 1.7, 4.4, 0.75);
      const u = s.createLinearGradient(0, BODEN, 0, y0); u.addColorStop(0, "rgba(0,0,0,.55)"); u.addColorStop(0.2, "rgba(0,0,0,.16)"); u.addColorStop(1, "rgba(0,0,0,.62)");
      s.fillStyle = u; s.fillRect(x0, y0, x1 - x0, BODEN - y0);
    }, "source-over", 3);
    for (let i = -n; i <= n; i += 1) { t.lineWidth = 0.016 + 0.012 * r(); bahn(t, i * W - W / 2); t.stroke(); }
    // Der Boden: Bretter, die auf den Betrachter zulaufen.
    a.clearRect(x0, y0, x1 - x0, BODEN - y0);
    for (let i = -14; i <= 14; i += 1) {
      const x = i * 0.62, k = (BODEN - y0) / 2.6, xu = x * (1 + k * 1.5);
      if (i % 2 === 0) { a.beginPath(); a.moveTo(x, BODEN); a.lineTo(x + 0.62, BODEN); a.lineTo((x + 0.62) * (1 + k * 1.5), y0); a.lineTo(xu, y0); a.globalAlpha = 0.55; a.fill(); a.globalAlpha = 1; }
      t.lineWidth = 0.022; t.beginPath(); t.moveTo(x, BODEN); t.lineTo(xu, y0); t.stroke();
      for (let j = 0; j < 3; j += 1) { const y = BODEN - (0.12 + 0.6 * r() + j * 0.55), f = 1 + ((BODEN - y) / 2.6) * 1.5; t.lineWidth = 0.014; t.beginPath(); t.moveTo(x * f, y); t.lineTo((x + 0.62) * f, y); t.stroke(); t.beginPath(); t.arc((x + 0.08) * f, y - 0.05, 0.016, 0, TAU); t.arc((x + 0.54) * f, y - 0.05, 0.016, 0, TAU); t.fill(); }
    }
    t.lineWidth = 0.06; t.beginPath(); t.moveTo(x0, BODEN); t.lineTo(x1, BODEN); t.stroke();
    // Der Volant mit Quasten.
    const yv = Math.min(5.15, view.oben - view.frei / (view.m / view.dpr) * 0.6 - 0.35), B = 0.46, loesch = (P) => { for (const q of [a, b, t]) { q.save(); q.globalCompositeOperation = "destination-out"; q.fill(P); q.restore(); } };
    for (let i = -Math.ceil(-x0 / B) - 1; i * B < x1 + B; i += 1) {
      const x = i * B, P = new Path2D(); P.moveTo(x, y1); P.lineTo(x, yv); P.quadraticCurveTo(x + B * 0.08, yv - 0.42, x + B / 2, yv - 0.44); P.quadraticCurveTo(x + B * 0.92, yv - 0.42, x + B, yv); P.lineTo(x + B, y1); P.closePath();
      loesch(P);
      if (i % 2 === 0) { a.fill(P); }
      stein(b, "#ffffff", (s) => { s.save(); s.clip(P); const v = s.createLinearGradient(0, yv - 0.44, 0, yv + 1.2); v.addColorStop(0, "rgba(0,0,0,.05)"); v.addColorStop(0.4, "rgba(0,0,0,.45)"); v.addColorStop(1, "rgba(0,0,0,.95)"); s.fillStyle = v; s.fillRect(x, yv - 0.5, B, y1); fleck(s, x, yv + 0.2, 0.16, 0.9, 0.6); s.restore(); }, "source-over", 3);
      t.lineWidth = 0.045; t.stroke(P);
      t.lineWidth = 0.02; t.beginPath(); t.moveTo(x + 0.03, yv + 0.03); t.quadraticCurveTo(x + B * 0.12, yv - 0.34, x + B / 2, yv - 0.36); t.quadraticCurveTo(x + B * 0.88, yv - 0.34, x + B - 0.03, yv + 0.03); t.stroke();
      t.beginPath(); t.arc(x + B, yv - 0.06, 0.05, 0, TAU); t.fill();
      for (let k = -2; k <= 2; k += 1) { t.lineWidth = 0.02; t.beginPath(); t.moveTo(x + B, yv - 0.08); t.lineTo(x + B + k * 0.028, yv - 0.26); t.stroke(); }
    }
    // Die Gaslampen.
    lampen.length = 0;
    const lx = view.halb > 2.6 ? [1.95, 4.3] : [view.halb - 0.36];
    for (const s of [-1, 1]) for (const l of lx) {
      if (l > view.halb + 0.4) continue;
      const x = s * l, y = yv - 0.95; lampen.push([x, y]);
      const P = new Path2D(); P.arc(x, y, 0.17, 0, TAU); loesch(P);
      t.lineWidth = 0.035; t.stroke(P); t.beginPath(); t.moveTo(x, y + 0.17); t.lineTo(x, yv - 0.3); t.stroke();
      t.beginPath(); t.moveTo(x - 0.13, y + 0.16); t.lineTo(x + 0.13, y + 0.16); t.lineTo(x + 0.06, y + 0.27); t.lineTo(x - 0.06, y + 0.27); t.closePath(); t.fill();
      t.fillRect(x - 0.08, y - 0.24, 0.16, 0.07);
    }
    // Korn auch im Druck selbst: nirgends eine ganz satte Fläche.
    stein(a, "#ffffff", (s) => { s.globalAlpha = 0.13; s.fillRect(x0, y0, x1 - x0, y1 - y0); }, "destination-out", 3);
    stein(t, "#ffffff", (s) => { s.globalAlpha = 0.07; s.fillRect(x0, y0, x1 - x0, y1 - y0); }, "destination-out", 3);
  }

  // ---------------------------------------------------------------------------
  // Der gemeinsame Bogen: eigene Fäuste, Leute, Sterne, Wörter
  // ---------------------------------------------------------------------------
  function sternPfad(n, R, r, w0 = Math.PI / 2, zack = null) { const p = []; for (let i = 0; i < n * 2; i += 1) { const w = w0 + (i * Math.PI) / n, l = (i % 2 ? r : R) * (zack && i % 2 === 0 ? zack(i) : 1); p.push([Math.cos(w) * l, Math.sin(w) * l, 1]); } return pfad(p); }
  function leuteMalen(q, saat) {
    const r = kern.wuerfel(saat); q.fillStyle = "#fff"; q.strokeStyle = "#fff"; q.lineCap = "round";
    for (let i = 0; i < 6; i += 1) {
      const x = -1.5 + i * 0.6 + (r() - 0.5) * 0.12, y = 0.18 + (i % 2) * 0.12 + r() * 0.1, s = 0.86 + r() * 0.24, art = Math.floor(r() * 6);
      q.save(); q.translate(x, y); q.scale(s, s); q.rotate((r() - 0.5) * 0.16);
      q.fill(pfad([[-0.1, 0], [-0.17, 0.2], [-0.13, 0.4], [0, 0.45], [0.13, 0.4], [0.17, 0.2], [0.1, 0], [0.34, -0.12], [0.42, -0.7], [-0.42, -0.7], [-0.34, -0.12]]));
      if (r() < 0.5) q.fill(pfad([[0.12, 0.24, 1], [0.26, 0.17], [0.14, 0.12]]));   // eine Nase
      if (art === 0) { q.fill(pfad([[-0.2, 0.4, 1], [-0.16, 0.62], [0, 0.68], [0.16, 0.62], [0.2, 0.4, 1]])); q.lineWidth = 0.05; q.beginPath(); q.moveTo(-0.28, 0.41); q.quadraticCurveTo(0, 0.35, 0.28, 0.41); q.stroke(); }
      else if (art === 1) { q.fillRect(-0.15, 0.36, 0.3, 0.4); q.fillRect(-0.27, 0.35, 0.54, 0.05); }
      else if (art === 2) { q.fillRect(-0.17, 0.37, 0.34, 0.16); q.fillRect(-0.29, 0.35, 0.58, 0.045); }
      else if (art === 3) { q.fill(rund(0, 0.45, 0.38, 0.1, 0.12)); q.fill(rund(-0.05, 0.54, 0.18, 0.13)); strich(q, [[0.05, 0.5], [0.28, 0.8], [0.5, 0.74], [0.56, 0.56]], 0.14, "#fff"); }
      else if (art === 4) { q.fill(pfad([[-0.19, 0.36, 1], [-0.2, 0.52], [0.02, 0.6], [0.2, 0.5], [0.32, 0.38, 1]])); }
      else { q.fill(rund(0, 0.5, 0.1, 0.1)); q.fill(rund(0, 0.3, 0.2, 0.2)); }
      q.restore();
    }
    stein(q, "#ffffff", (s) => { s.globalAlpha = 0.16; s.fillRect(-2, -1, 4, 3); }, "destination-out", 3);
  }
  const wortTeil = (name, text, farbe, breit, h = 0.36) => [name, [-breit / 2 - 0.14, -0.26, breit / 2 + 0.16, h + 0.16], (q) => schrift(q, text, 0, 0, h, farbe, { breit, dick: 0.05, schraeg: 0.12 }), { nx: 1, ny: 1, d: 1.2 }];
  const GEMEIN = () => [
    ["faust", [-0.7, -0.74, 0.76, 0.72], (q) => {
      // Die eigene Linke, von hinten gesehen: der Daumen innen.
      const bund = pfad([[-0.3, -0.68, 1], [-0.34, -0.36], [0.3, -0.36], [0.27, -0.68, 1]], true, 0.5);
      form(q, bund, F.weiss, 0.035);
      stein(q, F.ockerTief, (s) => { fleck(s, -0.3, -0.5, 0.2, 0.3, 0.8); fleck(s, 0.3, -0.62, 0.25, 0.2, 0.6); });
      for (let i = 0; i < 3; i += 1) { strich(q, [[-0.13, -0.42 - i * 0.09], [0, -0.45 - i * 0.09], [0.13, -0.42 - i * 0.09]], 0.035); }
      const hand = pfad([[-0.3, -0.4], [-0.5, -0.12], [-0.55, 0.2], [-0.4, 0.5], [-0.08, 0.62], [0.24, 0.55], [0.44, 0.3], [0.45, 0], [0.32, -0.38], [0, -0.44]]);
      form(q, hand, F.rot, 0.042);
      stein(q, F.rotTief, (s) => { randSchatten(s, hand, 0.1, 0.08, 0.3, 1); fleck(s, -0.42, -0.1, 0.3, 0.5, 0.9); fleck(s, 0.1, -0.4, 0.5, 0.22, 0.9); });
      stein(q, "#ff9a62", (s) => { fleck(s, 0.02, 0.38, 0.34, 0.15, 0.95, -0.15); fleck(s, 0.24, 0.12, 0.12, 0.2, 0.6); });
      const daumen = pfad([[0.26, -0.3], [0.5, -0.26], [0.66, 0], [0.62, 0.26], [0.46, 0.3], [0.38, 0.1], [0.26, -0.04]]);
      form(q, daumen, F.rot, 0.04);
      stein(q, F.rotTief, (s) => { fleck(s, 0.36, -0.2, 0.22, 0.2, 0.9); }); stein(q, "#ff9a62", (s) => fleck(s, 0.55, 0.12, 0.08, 0.14, 0.9));
      strich(q, [[-0.36, 0.3], [-0.12, 0.42], [0.18, 0.4], [0.34, 0.24]], 0.03); strich(q, [[-0.4, -0.02], [-0.3, 0.12], [-0.28, 0.26]], 0.024);
    }, { nx: 4, ny: 4, d: 1.05 }],
    ["eigenarm", [-0.3, 0, 0.3, 1.3], (q) => { armMalen(q, 1.3, F.haut, F.papier, 0.4, F.gruen); }, { farbe: F.haut }],
    ["leute1", [-1.95, -0.55, 1.95, 1.25], (q) => leuteMalen(q, 3), { nx: 6, ny: 2, d: 0.8 }],
    ["leute2", [-1.95, -0.55, 1.95, 1.25], (q) => leuteMalen(q, 11), { nx: 6, ny: 2, d: 0.8 }],
    ["hutflug", [-0.34, -0.2, 0.34, 0.3], (q) => { q.fillStyle = "#fff"; q.fill(pfad([[-0.2, -0.06, 1], [-0.16, 0.18], [0, 0.25], [0.16, 0.18], [0.2, -0.06, 1]])); q.fill(rund(0, -0.06, 0.3, 0.05)); }, { nx: 1, ny: 1 }],
    ["seil", [-2, -0.09, 2, 0.09], (q) => { q.fillStyle = F.tinte; q.fillRect(-2.2, -0.075, 4.4, 0.15); q.fillStyle = F.weiss; q.fillRect(-2.2, -0.048, 4.4, 0.1); for (let i = -15; i < 16; i += 1) strich(q, [[i * 0.14, -0.05], [i * 0.14 + 0.06, 0], [i * 0.14 + 0.1, 0.05]], 0.026, F.rot, 0.3); stein(q, F.tinte, (s) => { const v = s.createLinearGradient(0, 0.05, 0, -0.05); v.addColorStop(0.4, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.8)"); s.fillStyle = v; s.fillRect(-2.2, -0.06, 4.4, 0.12); }); }, { nx: 1, ny: 1, d: 0.9 }],
    ["pfosten", [-0.26, -0.3, 0.26, 2.5], (q) => { form(q, pfad([[-0.13, -0.3, 1], [-0.13, 2.1, 1], [0.13, 2.1, 1], [0.13, -0.3, 1]]), F.gruen, 0.035); form(q, rund(0, 2.22, 0.17), F.ocker, 0.035); for (const y of [0.42, 1.02, 1.62]) form(q, pfad([[-0.2, y - 0.15, 1], [-0.2, y + 0.15, 1], [0.2, y + 0.15, 1], [0.2, y - 0.15, 1]], true, 0.4), F.rot, 0.03); stein(q, F.tinte, (s) => { fleck(s, 0.12, 1, 0.14, 1.6, 0.8); fleck(s, 0.08, 2.14, 0.14, 0.14, 0.8); }); }, { nx: 1, ny: 1, d: 0.9 }],
    ["stern", [-0.3, -0.3, 0.3, 0.3], (q) => { const P = sternPfad(5, 0.24, 0.105); form(q, P, F.glut, 0.026); stein(q, F.rot, (s) => fleck(s, 0.08, -0.12, 0.18, 0.12, 0.8)); }, { nx: 1, ny: 1 }],
    ["schein", [-1.1, -1.1, 1.1, 1.1], (q) => {
      const r = kern.wuerfel(5), z = () => 0.78 + 0.3 * r();
      q.fillStyle = F.tinte; q.fill(sternPfad(15, 1.0, 0.56, 0.2, () => 1)); q.save(); q.scale(0.93, 0.93); q.fillStyle = F.rot; q.fill(sternPfad(15, 1.0, 0.56, 0.2, () => 1)); q.restore();
      q.save(); q.scale(0.76, 0.76); q.fillStyle = F.glut; q.fill(sternPfad(15, 1.0, 0.62, 0.2, z)); q.restore();
      stein(q, "#fff6cf", (s) => fleck(s, 0, 0, 0.66, 0.66, 1));
    }, { nx: 1, ny: 1, d: 0.7 }],
    ["glanz", [-1, -1, 1, 1], (q) => stein(q, "#ffffff", (s) => fleck(s, 0, 0, 0.98, 0.98, 0.95), "source-over", 2.4), { nx: 1, ny: 1, d: 0.55 }],
    ["strahl", [0, -0.5, 1, 0.5], (q) => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, 0); q.lineTo(1.05, 0.47); q.lineTo(1.05, -0.47); q.closePath(); q.fill(); }, { nx: 1, ny: 1 }],
    ["weiss", [-0.1, -0.1, 0.1, 0.1], (q) => { q.fillStyle = "#fff"; q.fillRect(-1, -1, 2, 2); }, { nx: 1, ny: 1 }],
    ["rolle", [-1, -0.16, 1, 0.16], (q) => { q.fillStyle = F.tinte; q.fillRect(-2, -0.15, 4, 0.3); q.fillStyle = "#e9d3a0"; q.fillRect(-2, -0.115, 4, 0.24); stein(q, F.ockerTief, (s) => { const v = s.createLinearGradient(0, 0.13, 0, -0.13); v.addColorStop(0, "rgba(0,0,0,.5)"); v.addColorStop(0.35, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.95)"); s.fillStyle = v; s.fillRect(-2, -0.13, 4, 0.26); }); }, { nx: 4, ny: 1, d: 0.6 }],
    ["tropfen", [-0.1, -0.12, 0.1, 0.16], (q) => form(q, pfad([[0, 0.12, 1], [0.06, -0.02], [0, -0.075], [-0.06, -0.02]]), "#d9f0e6", 0.016), { nx: 1, ny: 1 }],
    ["staub", [-0.4, -0.4, 0.4, 0.4], (q) => stein(q, "#ffffff", (s) => { fleck(s, 0, 0, 0.38, 0.34, 0.9); fleck(s, 0.14, 0.1, 0.2, 0.2, 0.6); }, "source-over", 3), { nx: 1, ny: 1, d: 0.7 }],
    ["vogel", [-0.26, -0.2, 0.26, 0.24], (q) => { form(q, pfad([[-0.2, 0.02, 1], [-0.08, 0.02], [0.02, 0.12], [0.13, 0.1], [0.15, 0], [0.05, -0.1], [-0.1, -0.08]]), F.glut, 0.018); form(q, pfad([[0.15, 0.07, 1], [0.23, 0.03, 1], [0.15, 0, 1]]), F.rot, 0.012); q.fillStyle = F.tinte; q.fill(rund(0.09, 0.06, 0.018)); }, { nx: 1, ny: 1 }],
    ["fluegel", [-0.1, -0.03, 0.1, 0.2], (q) => form(q, pfad([[-0.05, 0], [-0.06, 0.1], [0, 0.17, 1], [0.05, 0.08], [0.04, 0]]), "#ffb52e", 0.016), { nx: 1, ny: 1 }],
    ["schlitz", [-0.7, -0.14, 0.7, 0.14], (q) => { q.fillStyle = "#fff"; q.fill(pfad([[-0.66, 0, 1], [0, 0.06], [0.66, 0, 1], [0, -0.06]])); }, { nx: 1, ny: 1 }],
    ["pfeil", [-0.5, -0.36, 0.56, 0.36], (q) => form(q, pfad([[0.48, 0, 1], [0.08, 0.28, 1], [0.1, 0.11, 1], [-0.42, 0.14, 1], [-0.32, 0, 1], [-0.42, -0.14, 1], [0.1, -0.11, 1], [0.08, -0.28, 1]]), F.glut, 0.045), { nx: 1, ny: 1 }],
    wortTeil("plus1", "+1", F.weiss, 0.44, 0.4), wortTeil("plus2", "+2", F.glut, 0.5, 0.46), wortTeil("plus10", "+10", F.glut, 1.0, 0.62),
    wortTeil("wWeg", "Weg da!", F.weiss, 1.2), wortTeil("wDuck", "Ducken!", F.weiss, 1.3), wortTeil("wHau", "Jetzt zuschlagen!", F.glut, 2.4), wortTeil("wErst", "Erst ausweichen!", F.weiss, 2.3), wortTeil("wKo", "K. o.!", F.glut, 1.7, 0.74),
    // Ein Schattenboxer für die Mitspieler: Deckung, Schlag, Ducken.
    ["mitDeck", [-0.4, -0.05, 0.45, 1.3], (q) => mitspieler(q, 0), { nx: 1, ny: 1, d: 0.8 }], ["mitHau", [-0.4, -0.05, 0.75, 1.3], (q) => mitspieler(q, 1), { nx: 1, ny: 1, d: 0.8 }], ["mitLiegt", [-0.75, -0.05, 0.75, 0.5], (q) => mitspieler(q, 2), { nx: 1, ny: 1, d: 0.8 }],
  ];
  function mitspieler(q, art) {
    q.fillStyle = "#fff"; q.strokeStyle = "#fff"; q.lineCap = "round"; q.lineJoin = "round";
    if (art === 2) { q.save(); q.rotate(-Math.PI / 2); q.translate(-0.18, -0.62); }
    q.fill(rund(0.03, 1.08, 0.13, 0.15)); q.fill(pfad([[-0.15, 0.9], [0.14, 0.9], [0.13, 0.5], [-0.12, 0.5]]));
    const l = (w, ...p) => { q.lineWidth = w; q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke(); };
    l(0.11, [-0.06, 0.52], [-0.16, 0.28], [-0.24, 0.04]); l(0.11, [0.07, 0.52], [0.18, 0.3], [0.13, 0.04]);
    if (art === 1) { l(0.09, [0.08, 0.84], [0.36, 0.86], [0.56, 0.9]); q.fill(rund(0.62, 0.91, 0.1)); } else { l(0.09, [0.08, 0.84], [0.26, 0.72], [0.28, 0.96]); q.fill(rund(0.29, 1.0, 0.1)); }
    l(0.09, [-0.08, 0.84], [-0.1, 0.64], [0.12, 0.78]); q.fill(rund(0.15, 0.82, 0.1));
    if (art === 2) q.restore();
  }

  // Ein Arm der Länge nach (oben die Schulter): Ärmel, dann Haut.
  function armMalen(q, lang, haut, aermel, bis, streif = "", o = {}) {
    const b = 0.255, yb = lang * (1 - bis);
    q.fillStyle = F.tinte; q.fillRect(-0.29, -0.2, 0.58, lang + 0.4);
    q.fillStyle = haut; q.fillRect(-b, -0.2, b * 2, lang + 0.4);
    stein(q, F.hautTief, (s) => { const v = s.createLinearGradient(-b, 0, b, 0); v.addColorStop(0, "rgba(0,0,0,.75)"); v.addColorStop(0.35, "rgba(0,0,0,.1)"); v.addColorStop(0.75, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.5)"); s.fillStyle = v; s.fillRect(-b, -0.2, b * 2, lang + 0.4); fleck(s, 0.05, yb - 0.06, 0.4, 0.16, 0.7); });
    if (o.haare !== false) for (let i = 0; i < 9; i += 1) { const y = 0.1 + (i % 5) * 0.12, x = -0.12 + (i * 0.37 % 1) * 0.26; strich(q, [[x, y], [x + 0.03, y - 0.05]], 0.012); }
    if (aermel) {
      q.fillStyle = aermel; q.fillRect(-b, yb, b * 2, lang);
      if (streif) { q.fillStyle = streif; for (let y = yb + 0.1; y < lang + 0.2; y += 0.17) q.fillRect(-b, y, b * 2, 0.075); }
      stein(q, o.tief || F.ockerTief, (s) => { const v = s.createLinearGradient(-b, 0, b, 0); v.addColorStop(0, "rgba(0,0,0,.7)"); v.addColorStop(0.4, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)"); s.fillStyle = v; s.fillRect(-b, yb, b * 2, lang); });
      q.fillStyle = F.tinte; q.fillRect(-0.3, yb - 0.02, 0.6, 0.045);
      strich(q, [[-0.2, yb + 0.12], [0, yb + 0.08], [0.16, yb + 0.14]], 0.025); strich(q, [[-0.1, yb + 0.28], [0.08, yb + 0.24], [0.2, yb + 0.3]], 0.022);
    }
  }
  // Der Handschuh eines Gegners von vorne (seine Rechte, auf dem Bild links).
  function handschuh(farbe, tief, hell, bund = F.weiss) {
    return ["hand", [-0.62, -0.68, 0.62, 0.6], (q) => {
      form(q, pfad([[-0.27, -0.6, 1], [-0.32, -0.28], [0.3, -0.28], [0.26, -0.6, 1]], true, 0.5), bund, 0.035);
      stein(q, tief, (s) => fleck(s, 0, -0.62, 0.4, 0.2, 0.7));
      strich(q, [[-0.24, -0.5], [0, -0.53], [0.24, -0.5]], 0.03);
      const P = pfad([[-0.34, -0.32], [-0.5, -0.02], [-0.46, 0.3], [-0.2, 0.48], [0.14, 0.48], [0.42, 0.32], [0.5, 0], [0.36, -0.32], [0, -0.4]]);
      form(q, P, farbe, 0.044);
      stein(q, tief, (s) => { randSchatten(s, P, -0.06, 0.1, 0.24, 0.95); fleck(s, 0.3, -0.2, 0.34, 0.3, 0.8); });
      const D = pfad([[0.12, -0.3], [0.42, -0.24], [0.52, 0.02], [0.4, 0.16], [0.14, 0.06], [0.02, -0.14]]);
      form(q, D, farbe, 0.036); stein(q, tief, (s) => fleck(s, 0.2, -0.26, 0.3, 0.14, 0.9));
      stein(q, hell, (s) => { fleck(s, -0.14, 0.24, 0.24, 0.13, 1, 0.3); fleck(s, 0.36, 0.06, 0.12, 0.07, 0.8); });
      strich(q, [[-0.36, 0.1], [-0.2, 0.2], [0.06, 0.22], [0.26, 0.18]], 0.028); strich(q, [[-0.4, -0.12], [-0.26, -0.04], [-0.1, -0.06]], 0.024);
    }, { nx: 4, ny: 4, d: 1.6 }];
  }
  // Die Gesichtsteile, die alle haben (haut: für die Lider).
  function gesicht(o = {}) {
    const zahn = (q, P, oben) => { q.save(); q.clip(P); q.fillStyle = F.weiss; q.fillRect(-0.4, oben, 0.8, 0.09); for (let i = -4; i <= 4; i += 1) { q.fillStyle = F.tinte; q.fillRect(i * 0.075 - 0.006, oben, 0.012, 0.09); } q.restore(); };
    return [
      ["auge", [-0.2, -0.22, 0.2, 0.22], (q) => { const P = rund(0, 0, 0.145, 0.165); form(q, P, F.weiss, 0.026); stein(q, o.lid || F.hautTief, (s) => fleck(s, 0, 0.17, 0.2, 0.12, 0.8)); }, { nx: 1, ny: 1, d: 1.2 }],
      ["pupille", [-0.09, -0.09, 0.09, 0.09], (q) => { q.fillStyle = F.tinte; q.fill(rund(0, 0, 0.066, 0.075)); q.fillStyle = "#fff"; q.fill(rund(-0.022, 0.026, 0.02)); }, { nx: 1, ny: 1, d: 1.2 }],
      ["zu", [-0.2, -0.2, 0.2, 0.2], (q) => { strich(q, [[-0.15, 0.12], [0.0, 0.04], [0.13, 0]], 0.055); strich(q, [[-0.15, -0.12], [0, -0.04], [0.13, 0]], 0.055); strich(q, [[-0.17, 0.02], [-0.06, 0], [0.02, 0]], 0.025); }, { nx: 1, ny: 1 }],
      ["wirr", [-0.2, -0.22, 0.2, 0.22], (q) => { form(q, rund(0, 0, 0.145, 0.165), F.weiss, 0.026); q.strokeStyle = F.tinte; q.lineWidth = 0.026; q.lineCap = "round"; q.beginPath(); for (let i = 0; i <= 40; i += 1) { const w = i * 0.42, r = 0.012 + i * 0.0027; q.lineTo(Math.cos(w) * r, Math.sin(w) * r * 1.12); } q.stroke(); }, { nx: 1, ny: 1, d: 1.2 }],
      ["mund0", [-0.36, -0.16, 0.36, 0.16], (q) => { strich(q, [[-0.26, 0.05], [-0.1, -0.04], [0.1, -0.05], [0.26, 0.04]], 0.05); strich(q, [[-0.1, -0.11], [0, -0.13], [0.1, -0.11]], 0.022); }, { nx: 1, ny: 1 }],
      ["mund1", [-0.36, -0.36, 0.36, 0.26], (q) => { const P = pfad([[-0.24, 0.12], [0, 0.18], [0.24, 0.12], [0.27, -0.06], [0.14, -0.27], [-0.14, -0.27], [-0.27, -0.06]]); form(q, P, "#5a1218", 0.03); q.save(); q.clip(P); q.fillStyle = F.rosa; q.fill(rund(0, -0.24, 0.16, 0.12)); q.restore(); zahn(q, P, 0.06); }, { nx: 1, ny: 1 }],
      ["mund2", [-0.36, -0.3, 0.36, 0.3], (q) => { const P = pfad([[-0.16, 0.12], [0.02, 0.17], [0.19, 0.1], [0.22, -0.05], [0.06, -0.17], [-0.12, -0.14], [-0.2, 0]]); form(q, P, "#5a1218", 0.034); zahn(q, P, 0.05); strich(q, [[0.24, 0.12], [0.3, 0.02], [0.27, -0.1]], 0.025); }, { nx: 2, ny: 2 }],
      ["mund3", [-0.42, -0.34, 0.42, 0.24], (q) => { const P = pfad([[-0.32, 0.14, 1], [0, 0.07], [0.32, 0.14, 1], [0.24, -0.12], [0, -0.24], [-0.24, -0.12]]); form(q, P, "#5a1218", 0.032); zahn(q, P, 0.02); }, { nx: 1, ny: 1 }],
      ["mund4", [-0.4, -0.34, 0.4, 0.2], (q) => { const Z = pfad([[0.02, -0.02], [0.2, -0.04], [0.2, -0.2], [0.1, -0.27], [0.01, -0.18]]); strich(q, [[-0.3, 0.02], [-0.18, 0.08], [-0.06, -0.02], [0.08, 0.06], [0.2, -0.02], [0.3, 0.06]], 0.05); form(q, Z, F.rosa, 0.026); strich(q, [[0.11, -0.06], [0.12, -0.18]], 0.02); }, { nx: 1, ny: 1 }],
    ];
  }
  // Das Plakat: Name in grossen Lettern, darunter, was ihn verrät.
  function plakatTeile(name1, name2, satz, farbe, farbe2) {
    return [
      ["name", [-1.62, -0.36, 1.62, 1.1], (q) => { schrift(q, name1, 0, 0.62, 0.3, farbe2, { breit: 2.2, dick: 0.035 }); schrift(q, name2, 0, 0.02, 0.5, farbe, { breit: 2.95, dick: 0.055, bogen: 0 }); }, { nx: 1, ny: 1, d: 0.9 }],
      ["satz", [-1.62, -0.24, 1.62, 0.36], (q) => { const P = pfad([[-1.54, 0.27, 1], [1.54, 0.27, 1], [1.44, 0.06, 1], [1.54, -0.15, 1], [-1.54, -0.15, 1], [-1.44, 0.06, 1]]); form(q, P, F.tinte, 0.02); schrift(q, satz, 0, -0.035, 0.19, F.weiss, { breit: 2.76, dick: 0, art: "italic 700" }); }, { nx: 1, ny: 1, d: 0.9 }],
    ];
  }

  // ---------------------------------------------------------------------------
  // Die Gegner: jeder ein Satz Teile, seine Masse und seine Farben
  // ---------------------------------------------------------------------------
  // mass: schulter, hals (Ansatz des Kopfs) in Einheiten über der Hüfte; der
  // Kopf misst ab dem Kinn. arm: Breite an Schulter und Hand. pal: die Farben
  // des Zelts, wenn er da ist.
  const KUNST = {};
  const palette = (name, papierHex, streifHex, schattHex, tinteHex, licht, o = {}) => ({ name, papierHex, streifHex, schattHex, tinteHex, papier: rgb(papierHex), streif: rgb(streifHex), schatt: rgb(schattHex), tinte: rgb(tinteHex), licht, leute: o.leute || schattHex, strahl: o.strahl || streifHex, blatt: o.blatt || papierHex, oben: o.oben || [0.84, 0.8, 0.84], unten: o.unten || [1.08, 1.03, 0.94] });

  // Der Bäckermeister: ein Berg aus Teig, die Hand an der Schürze.
  KUNST.b = {
    pal: palette("b", "#f7e6bb", "#e2ab52", "#a4541f", "#3a1f1b", "#ffe9a0", { strahl: "#d9532f", blatt: "#f7e6bb" }),
    mass: { schulter: [0.98, 1.42], hals: 1.62, arm: [0.56, 0.42], hand: 1, auge: [0.25, 0.84, 0.88], braue: [0.27, 1.1], nase: [0, 0.68], mund: [0, 0.14, 0.86], schnauz: [0, 0.46], hut: [0, 1.32] },
    name: ["Bäckermeister", "BÜRLI"], satz: "wischt sich erst die Hand ab", kulisse: (T, S) => wappenLegen(T, S),
    // Seine Eigenheit: Die Hand, mit der er gleich schlägt, reibt über die Schürze.
    eigen(m, k, B) { const sd = B.typ || 1, a = sd < 0 ? LX : RX, b = sd < 0 ? RX : LX, w = Math.sin(k * TAU * 2.5); Z[a] = sd * 0.42 + 0.26 * w; Z[a + 1] = HUEFTE + 0.5 + 0.06 * w; Z[a + 2] = 0.98; Z[a + 3] = sd * 2.2; Z[b] = -sd * 0.6; Z[LEHN] = -sd * 0.06; Z[KW] = sd * 0.14; Z[KY] = -0.06; Z[PUX] = sd * 0.8; Z[PUY] = -1; Z[BH] = 0.05; fig.mund = 0; },
    eigenTon(S, B) { ton("boxbude.eigen", { laut: 0.7, wer: "b", hoehe: seitenTon(B.typ) }, 0); },
    teile: () => {
      const rumpf = spiegel([[0, 1.86], [0.5, 1.82], [0.98, 1.6], [1.2, 1.2], [1.3, 0.7], [1.34, 0.2], [1.14, -0.24], [0.6, -0.42], [0, -0.46]]);
      const schuerze = spiegel([[0, 1.3], [0.5, 1.34, 1], [0.6, 0.86], [1.1, 0.42], [1.18, 0.1], [1.0, -0.3], [0.96, -1.0, 1], [0, -1.12]]);
      return [...gesicht(), handschuh(F.braun, "#321610", "#c98a4b"), ["arm", [-0.3, 0, 0.3, 1.5], (q) => armMalen(q, 1.5, F.haut, F.weiss, 0.44), { nx: 2, ny: 8, farbe: F.haut }],
        ["beine", [-1.35, -1.9, 1.35, 0.3], (q) => {
          for (const s of [-1, 1]) { const P = pfad([[s * 0.08, 0.2], [s * 1.12, 0.2], [s * 1.02, -0.8], [s * 0.86, -1.9, 1], [s * 0.2, -1.9, 1], [s * 0.1, -0.8]]); form(q, P, F.gruen, 0.04); q.save(); q.clip(P); q.strokeStyle = F.gruenTief; q.lineWidth = 0.045; for (let i = -8; i < 9; i += 1) { q.beginPath(); q.moveTo(i * 0.18, 0.3); q.lineTo(i * 0.18, -2); q.moveTo(-1.4, i * 0.18 - 0.9); q.lineTo(1.4, i * 0.18 - 0.9); q.stroke(); } q.restore(); }
          stein(q, F.tinte, (s) => { fleck(s, 0, -0.5, 0.5, 1.6, 0.9); fleck(s, 1.1, -1, 0.4, 1.4, 0.7); fleck(s, -1.1, -1, 0.3, 1.4, 0.5); });
        }, { nx: 2, ny: 3 }],
        ["rumpf", [-1.48, -1.24, 1.48, 2.0], (q) => {
          const P = pfad(rumpf), S = pfad(schuerze);
          form(q, P, F.papier, 0.045);
          q.save(); q.clip(P); q.strokeStyle = "#5d8f86"; q.lineWidth = 0.05; for (let i = -9; i < 10; i += 1) { q.beginPath(); q.moveTo(i * 0.15, 2); q.quadraticCurveTo(i * 0.21, 0.6, i * 0.15, -0.6); q.stroke(); } q.restore();
          stein(q, F.ockerTief, (s) => { randSchatten(s, P, 0.12, -0.04, 0.42, 0.95); fleck(s, 0, 1.8, 0.7, 0.3, 0.9); });
          strich(q, [[0.5, 1.32], [0.44, 1.6], [0.34, 1.84]], 0.12, F.weiss, 0.2); strich(q, [[-0.5, 1.32], [-0.44, 1.6], [-0.34, 1.84]], 0.12, F.weiss, 0.2);
          form(q, S, F.weiss, 0.036);
          stein(q, "#c79a5b", (s) => { randSchatten(s, S, 0.08, 0.02, 0.3, 0.9); fleck(s, 0, -0.4, 1.1, 0.3, 0.7); fleck(s, -0.7, 0.1, 0.4, 0.5, 0.5); });
          stein(q, F.braun, (s) => { fleck(s, -0.55, 0.05, 0.13, 0.2, 0.55, 0.4); fleck(s, 0.6, 0.12, 0.12, 0.2, 0.55, -0.4); });
          form(q, pfad([[-0.32, -0.42, 1], [0.32, -0.42, 1], [0.28, -0.8], [0, -0.86], [-0.28, -0.8]]), F.weiss, 0.022);
          strich(q, [[-1.06, 0.26], [-0.6, 0.42], [0, 0.46], [0.6, 0.42], [1.06, 0.26]], 0.03); strich(q, [[-0.2, 1.1], [-0.36, 0.86], [-0.3, 0.6]], 0.028); strich(q, [[0.3, 1.16], [0.42, 0.9], [0.34, 0.66]], 0.028);
          strich(q, [[-1.16, 0.0], [-0.98, -0.1], [-0.9, -0.24]], 0.03); strich(q, [[1.16, 0.0], [0.98, -0.1], [0.9, -0.24]], 0.03);
          const H = pfad([[-0.56, 1.88], [0, 1.72], [0.56, 1.88], [0.5, 1.66], [0.12, 1.5], [0.2, 1.24, 1], [0.02, 1.34], [-0.16, 1.2, 1], [-0.12, 1.5], [-0.5, 1.66]]);
          form(q, H, F.rot, 0.03); stein(q, F.rotTief, (s) => { fleck(s, 0, 1.84, 0.6, 0.14, 0.9); fleck(s, 0.1, 1.4, 0.2, 0.16, 0.7); });
          for (const [x, y] of [[-0.36, 1.74], [0.34, 1.76], [-0.02, 1.62], [0.06, 1.42]]) { q.fillStyle = F.weiss; q.fill(rund(x, y, 0.03)); }
        }, { nx: 10, ny: 10 }],
        ["kopf", [-0.96, -0.32, 0.96, 1.7], (q) => {
          for (const s of [-1, 1]) { const O = pfad([[s * 0.56, 1.0], [s * 0.78, 1.06], [s * 0.84, 0.84], [s * 0.7, 0.62], [s * 0.56, 0.62]]); form(q, O, F.haut, 0.034); stein(q, F.hautTief, (t) => fleck(t, s * 0.68, 0.82, 0.1, 0.14, 0.9)); }
          const P = pfad(spiegel([[0, 1.6], [0.42, 1.54], [0.6, 1.2], [0.62, 0.88], [0.82, 0.52], [0.78, 0.16], [0.5, -0.12], [0, -0.2]]));
          form(q, P, F.haut, 0.044);
          stein(q, F.hautTief, (s) => { randSchatten(s, P, 0.08, -0.05, 0.22, 0.85); fleck(s, 0, 1.3, 0.62, 0.24, 0.75); fleck(s, 0, -0.12, 0.6, 0.12, 0.7); fleck(s, 0.26, 0.98, 0.2, 0.1, 0.5); fleck(s, -0.26, 0.98, 0.2, 0.1, 0.5); });
          stein(q, F.rot, (s) => { fleck(s, -0.54, 0.4, 0.27, 0.24, 0.95); fleck(s, 0.54, 0.4, 0.27, 0.24, 0.95); });
          stein(q, "#fff1cf", (s) => { fleck(s, -0.58, 0.56, 0.13, 0.07, 0.95, 0.4); fleck(s, 0.5, 0.57, 0.13, 0.07, 0.95, -0.4); fleck(s, 0, 0.0, 0.2, 0.07, 0.8); });
          strich(q, [[-0.5, -0.02], [-0.2, -0.09], [0.2, -0.09], [0.5, -0.02]], 0.03); strich(q, [[-0.72, 0.18], [-0.6, 0.12], [-0.52, 0.2]], 0.026); strich(q, [[0.72, 0.18], [0.6, 0.12], [0.52, 0.2]], 0.026);
          for (const s of [-1, 1]) { strich(q, [[s * 0.12, 0.7], [s * 0.2, 0.64], [s * 0.34, 0.64]], 0.02); form(q, pfad([[s * 0.5, 1.36], [s * 0.64, 1.24], [s * 0.66, 0.98], [s * 0.6, 0.74, 1], [s * 0.54, 1.0]]), F.braun, 0.02); }
        }, { nx: 12, ny: 12, d: 1.1 }],
        ["nase", [-0.28, -0.24, 0.28, 0.26], (q) => { const P = pfad([[0, 0.2], [0.13, 0.12], [0.22, -0.04], [0.14, -0.17], [0, -0.19], [-0.14, -0.17], [-0.22, -0.04], [-0.13, 0.12]]); form(q, P, F.rosa, 0.03); stein(q, F.rot, (s) => fleck(s, 0.02, -0.08, 0.24, 0.18, 0.95)); stein(q, "#fff1cf", (s) => fleck(s, -0.07, 0.06, 0.08, 0.05, 1)); }, { nx: 3, ny: 3, d: 1.1 }],
        ["schnauz", [-0.76, -0.4, 0.76, 0.24], (q) => {
          const P = pfad(spiegel([[0, 0.06], [0.16, 0.13], [0.4, 0.06], [0.58, -0.1], [0.68, -0.3, 1], [0.5, -0.27], [0.36, -0.3], [0.18, -0.25], [0, -0.13]]));
          form(q, P, F.braun, 0.034); for (const s of [-1, 1]) { strich(q, [[s * 0.06, 0.0], [s * 0.26, 0.0], [s * 0.5, -0.16]], 0.03, "#c98a4b"); strich(q, [[s * 0.08, -0.08], [s * 0.26, -0.12], [s * 0.42, -0.22]], 0.026); strich(q, [[s * 0.2, 0.08], [s * 0.42, -0.02], [s * 0.58, -0.18]], 0.022); }
        }, { nx: 8, ny: 3, d: 1.1 }],
        ["braue", [-0.24, -0.12, 0.24, 0.14], (q) => { strich(q, [[-0.19, -0.02], [-0.04, 0.05], [0.18, 0]], 0.13, F.tinte, 0.4); strich(q, [[-0.15, -0.01], [-0.02, 0.05], [0.13, 0.01]], 0.07, F.braun, 0.4); }, { nx: 1, ny: 1 }],
        ["hut", [-0.96, -0.3, 0.96, 1.22], (q) => {
          const B = pfad(spiegel([[0, 1.02], [0.36, 1.08], [0.72, 0.92], [0.84, 0.62], [0.62, 0.36], [0.5, 0.2, 1], [0, 0.14]]));
          form(q, B, F.weiss, 0.042);
          stein(q, "#c79a5b", (s) => { randSchatten(s, B, 0.1, 0.04, 0.3, 0.9); fleck(s, 0, 0.3, 0.6, 0.2, 0.9); });
          for (const [a, b, c] of [[-0.28, -0.34, -0.42], [-0.08, -0.1, -0.12], [0.12, 0.14, 0.2], [0.32, 0.38, 0.5]]) strich(q, [[a, 0.28], [b, 0.5], [c, 0.78]], 0.034);
          const R = pfad([[-0.56, 0.3, 1], [0, 0.23], [0.56, 0.3, 1], [0.55, -0.06, 1], [0, -0.13], [-0.55, -0.06, 1]]); form(q, R, F.weiss, 0.036); stein(q, "#c79a5b", (s) => { fleck(s, -0.5, 0.1, 0.2, 0.3, 0.9); fleck(s, 0.5, 0.1, 0.2, 0.3, 0.9); });
          strich(q, [[-0.54, 0.02], [0, -0.05], [0.54, 0.02]], 0.05, F.rot, 0.2);
        }, { nx: 6, ny: 6 }],
        wappen(F.rot, F.rotTief, (q) => { for (const [d, c] of [[0.2, F.tinte], [0.13, F.ocker]]) strich(q, [[0.3, -0.42], [-0.16, -0.06], [-0.44, 0.22], [-0.2, 0.44], [0, 0.16], [0.2, 0.44], [0.44, 0.22], [0.16, -0.06], [-0.3, -0.42]], d, c); }),
        ...plakatTeile("Bäckermeister", "BÜRLI", "«Er wischt sich erst die Hand ab»", F.rot, "#f0b04a")];
    },
  };

  // Eine Form mit Schatten am Rand und einem Licht: spart viele Zeilen.
  function koerper(q, p, farbe, tief, o = {}) {
    const P = p instanceof Path2D ? p : pfad(p);
    form(q, P, farbe, o.dick ?? 0.038);
    if (tief) stein(q, tief, (s) => { randSchatten(s, P, o.dx ?? 0.08, o.dy ?? -0.04, o.breit ?? 0.24, o.a ?? 0.85); o.dunkel?.(s); });
    if (o.hell) stein(q, o.licht || "#fff1cf", o.hell);
    return P;
  }
  const beide = (tun) => { tun(-1); tun(1); };
  // Das Schild am Mast: ein Oval mit dem Zeichen des Gegners (nur, wo Platz ist).
  const wappen = (farbe, tief, malen) => ["wappen", [-0.86, -1.1, 0.86, 1.3], (q) => {
    strich(q, [[-0.3, 1.28], [-0.12, 1.0], [0, 0.9]], 0.05, F.tinte, 0.1); strich(q, [[0.3, 1.28], [0.12, 1.0], [0, 0.9]], 0.05, F.tinte, 0.1);
    koerper(q, rund(0, 0, 0.76, 0.94), farbe, tief, { dick: 0.05, breit: 0.3 }); q.strokeStyle = F.weiss; q.lineWidth = 0.035; q.stroke(rund(0, 0, 0.65, 0.83)); malen(q);
  }, { nx: 1, ny: 1, d: 0.7 }];
  const wappenLegen = (T, S) => { if (view.hoch || view.halb < 3.1) return; const w = 0.03 * Math.sin(state.zeit * 1.3 + S.nr); beide((s) => bild(T.wappen, s * Math.min(2.9, view.halb - 1.0), 3.45, w * s, 1)); };

  // ---- Der Matrose: schaukelt, dreht den Arm wie eine Windmühle, schlägt zweimal
  KUNST.m = {
    pal: palette("m", "#d7ead0", "#6bb3a0", "#1f6a66", "#0c2b31", "#fff3b8", { strahl: "#2f8f83", blatt: "#e6efd2", oben: [0.76, 0.84, 0.88], unten: [1.03, 1.05, 0.98] }),
    mass: { schulter: [1.02, 1.46], hals: 1.6, arm: [0.52, 0.44], hand: 1, auge: [0.2, 0.92, 0.84], braue: [0.23, 1.16], nase: [0, 0.76], mund: [0, 0.4, 0.72], hut: [0, 1.36] },
    kulisse: wappenLegen,
    deckung(m) { const w = Math.sin(fig.takt * 2.1); Z[HX] = 0.24 * w; Z[LEHN] = -0.13 * w; Z[KW] = 0.12 * w; Z[LX] += 0.2 * w; Z[RX] += 0.2 * w; },
    eigen(m, k, B) { const sd = B.typ || 1, a = sd < 0 ? LX : RX, w = k * TAU * 1.15 - 0.6; ausholen(m, sd, 0.35); Z[a] = sd * (1.02 + 0.2 * Math.sin(w)); Z[a + 1] = HUEFTE + 1.5 + 1.05 * Math.sin(w); Z[a + 2] = 1.1 + 0.15 * Math.cos(w); Z[a + 3] = -sd * w * 0.35; Z[HX] = sd * 0.14; fig.mund = 3; },
    eigenTon(S, B) { ton("boxbude.eigen", { laut: 0.7, wer: "m", hoehe: seitenTon(B.typ) }, 0); },
    vorn(T) { bild(T.pfeife, 0.2, 0.36, -0.12 + 0.05 * Math.sin(fig.takt * 5) + V[KW] * 0.03, 1); },
    teile: () => [...gesicht(), handschuh("#2d7a68", "#0f332d", "#a5dcc0"), ["arm", [-0.3, 0, 0.3, 1.5], (q) => { armMalen(q, 1.5, F.haut, F.weiss, 0.34, "#24506b", { tief: "#24506b" }); const T = "#1f6a66"; q.strokeStyle = T; q.lineWidth = 0.032; q.lineCap = "round"; q.beginPath(); q.moveTo(0, 0.78); q.lineTo(0, 0.5); q.moveTo(-0.07, 0.72); q.lineTo(0.07, 0.72); q.moveTo(-0.12, 0.6); q.quadraticCurveTo(-0.08, 0.49, 0, 0.49); q.quadraticCurveTo(0.08, 0.49, 0.12, 0.6); q.stroke(); q.beginPath(); q.arc(0, 0.81, 0.035, 0, TAU); q.stroke(); }, { nx: 2, ny: 8, farbe: F.haut }],
      ["beine", [-1.35, -1.9, 1.35, 0.3], (q) => { beide((s) => koerper(q, [[s * 0.04, 0.2], [s * 0.9, 0.2], [s * 0.86, -0.8], [s * 1.16, -1.9, 1], [s * 0.16, -1.9, 1], [s * 0.1, -0.8]], F.weiss, "#24506b", { breit: 0.32 })); form(q, pfad([[-0.9, 0.24, 1], [0.9, 0.24, 1], [0.9, 0.04, 1], [-0.9, 0.04, 1]]), "#24506b", 0.03); for (const x of [-0.5, -0.2, 0.2, 0.5]) form(q, rund(x, -0.12, 0.05), F.ocker, 0.018); }, { nx: 2, ny: 3 }],
      ["rumpf", [-1.48, -0.6, 1.48, 2.0], (q) => {
        const p = pfad(spiegel([[0, 1.84], [0.5, 1.82], [1.1, 1.62], [1.3, 1.2], [1.06, 0.5], [0.88, -0.05], [0.88, -0.44], [0, -0.5]]));
        form(q, p, F.weiss, 0.045); q.save(); q.clip(p); q.strokeStyle = "#24506b"; q.lineWidth = 0.115; for (let i = -3; i < 9; i += 1) { const y = i * 0.25 - 0.1; q.beginPath(); q.moveTo(-1.5, y + 0.12); q.quadraticCurveTo(-0.5, y - 0.1 + 0.05 * Math.sin(i), 0, y + 0.03); q.quadraticCurveTo(0.5, y - 0.1, 1.5, y + 0.12); q.stroke(); } q.restore();
        stein(q, "#12303f", (s) => { randSchatten(s, p, 0.12, -0.04, 0.36, 0.95); fleck(s, 0, 0.98, 0.16, 0.5, 0.6); fleck(s, 0.5, 0.86, 0.5, 0.14, 0.55); fleck(s, -0.5, 0.86, 0.5, 0.14, 0.55); });
        const K1 = pfad([[-0.62, 1.86], [-1.02, 1.66], [-0.6, 1.2], [0, 0.72, 1], [0.6, 1.2], [1.02, 1.66], [0.62, 1.86], [0.3, 1.5], [0, 1.18, 1], [-0.3, 1.5]]); koerper(q, K1, "#24506b", "#0c2b31", { breit: 0.14 });
        for (const d of [0.09, 0.15]) strich(q, [[-0.98 + d, 1.62], [-0.58, 1.2 + d], [0, 0.72 + d * 1.3], [0.58, 1.2 + d], [0.98 - d, 1.62]], 0.028, F.weiss, 0.05);
        koerper(q, [[-0.1, 0.84], [0.1, 0.84], [0.22, 0.3, 1], [0.02, 0.42], [-0.2, 0.26, 1]], F.rot, F.rotTief, { breit: 0.1, dick: 0.03 }); form(q, rund(0, 0.82, 0.12, 0.09), F.rot, 0.03);
      }, { nx: 10, ny: 10 }],
      ["kopf", [-0.95, -0.42, 0.95, 1.7], (q) => {
        beide((s) => { koerper(q, rund(s * 0.68, 0.86, 0.13, 0.17), F.haut, F.hautTief, { breit: 0.1, dick: 0.034 }); }); form(q, rund(-0.76, 0.66, 0.06), null, 0.02); q.strokeStyle = F.ocker; q.lineWidth = 0.035; q.stroke(rund(-0.76, 0.66, 0.055));
        const p = pfad(spiegel([[0, 1.6], [0.44, 1.56], [0.62, 1.24], [0.64, 0.8], [0.66, 0.4], [0.5, 0.05], [0, -0.05]]));
        form(q, p, F.haut, 0.044); stein(q, F.hautTief, (s) => { randSchatten(s, p, 0.08, -0.05, 0.2, 0.9); fleck(s, 0, 1.34, 0.62, 0.22, 0.8); beide((t) => fleck(s, t * 0.22, 1.05, 0.2, 0.1, 0.5)); }); stein(q, F.rot, (s) => beide((t) => fleck(s, t * 0.44, 0.7, 0.2, 0.14, 0.9))); stein(q, "#fff1cf", (s) => beide((t) => fleck(s, t * 0.46, 0.8, 0.1, 0.05, 0.9)));
        // Der Vollbart, in dem ein halbes Nest Platz hätte.
        const B = pfad([[-0.7, 1.0, 1], [-0.62, 0.72], [-0.4, 0.62], [-0.18, 0.66], [0, 0.6], [0.18, 0.66], [0.4, 0.62], [0.62, 0.72], [0.7, 1.0, 1], [0.82, 0.5], [0.7, 0.06], [0.5, -0.2, 1], [0.38, -0.16], [0.24, -0.34, 1], [0.08, -0.22], [-0.08, -0.36, 1], [-0.24, -0.2], [-0.42, -0.28, 1], [-0.62, -0.02], [-0.82, 0.46]]);
        koerper(q, B, "#c4552a", "#6b1f14", { breit: 0.24 });
        for (let i = -6; i <= 6; i += 1) { const x = i * 0.11; strich(q, [[x * 0.8, 0.26], [x * 1.05, 0.02], [x * 1.02, -0.2]], 0.026, i % 2 ? "#6b1f14" : "#ef9455"); } beide((s) => { strich(q, [[s * 0.66, 0.7], [s * 0.7, 0.44], [s * 0.6, 0.16]], 0.03, "#6b1f14"); strich(q, [[s * 0.12, 0.6], [s * 0.34, 0.56], [s * 0.5, 0.42]], 0.05, "#ef9455"); });
      }, { nx: 12, ny: 12, d: 1.1 }],
      ["nase", [-0.26, -0.2, 0.26, 0.3], (q) => koerper(q, [[-0.06, 0.24], [0.08, 0.24], [0.12, 0.06], [0.2, -0.06], [0.1, -0.15], [-0.08, -0.15], [-0.18, -0.05], [-0.1, 0.08]], F.haut, F.rot, { dick: 0.03, breit: 0.12, hell: (s) => fleck(s, -0.02, 0.04, 0.07, 0.09, 1) }), { nx: 3, ny: 3, d: 1.1 }],
      ["braue", [-0.24, -0.12, 0.24, 0.16], (q) => { strich(q, [[-0.19, -0.03], [-0.02, 0.06], [0.19, 0.03]], 0.15, F.tinte, 0.4); strich(q, [[-0.15, -0.02], [-0.01, 0.06], [0.15, 0.03]], 0.09, "#c4552a", 0.4); }, { nx: 1, ny: 1 }],
      ["pfeife", [-0.08, -0.3, 0.62, 0.3], (q) => { strich(q, [[-0.02, 0.0], [0.18, -0.08], [0.36, -0.14]], 0.08, F.tinte, 0.1); koerper(q, [[0.3, -0.22], [0.5, -0.2], [0.54, 0.1, 1], [0.28, 0.1, 1]], F.braun, "#321610", { breit: 0.1, dick: 0.028 }); stein(q, "#ff7a2a", (s) => fleck(s, 0.41, 0.1, 0.14, 0.06, 1)); }, { nx: 1, ny: 1 }],
      ["hut", [-0.95, -0.34, 1.05, 0.72], (q) => { strich(q, [[0.55, 0.02], [0.78, -0.1], [0.72, -0.3]], 0.1, F.tinte, 0.3); strich(q, [[0.55, 0.05], [0.9, 0.0], [0.96, -0.2]], 0.1, F.tinte, 0.3); const p = koerper(q, spiegel([[0, 0.5], [0.5, 0.5], [0.84, 0.36], [0.76, 0.14], [0.58, 0.06, 1], [0, 0.0]]), F.weiss, "#24506b", { breit: 0.2, dick: 0.042 }); void p; koerper(q, [[-0.6, 0.14, 1], [0, 0.06], [0.6, 0.14, 1], [0.6, -0.12, 1], [0, -0.2], [-0.6, -0.12, 1]], "#24506b", "#0c2b31", { breit: 0.1 }); schrift(q, "AHOI", 0, -0.13, 0.15, F.glut, { dick: 0.01 }); koerper(q, rund(0, 0.56, 0.12, 0.11), F.rot, F.rotTief, { breit: 0.1, dick: 0.03 }); }, { nx: 6, ny: 4 }],
      wappen("#24506b", "#0c2b31", (q) => { q.strokeStyle = F.glut; q.lineWidth = 0.11; q.lineCap = "round"; q.beginPath(); q.moveTo(0, 0.36); q.lineTo(0, -0.5); q.moveTo(-0.22, 0.16); q.lineTo(0.22, 0.16); q.moveTo(-0.42, -0.16); q.quadraticCurveTo(-0.32, -0.52, 0, -0.52); q.quadraticCurveTo(0.32, -0.52, 0.42, -0.16); q.stroke(); q.beginPath(); q.arc(0, 0.48, 0.1, 0, TAU); q.stroke(); }),
      ...plakatTeile("Matrose", "HEIN", "«Er schlägt immer zweimal»", "#ef6a3a", "#8fd0c0")],
  };

  // ---- Der Turnlehrer: täuscht an. Erst wenn der Schnauz zuckt, gilt es
  KUNST.t = {
    pal: palette("t", "#fbe3cd", "#ee9a78", "#b04a33", "#3a1418", "#fff0c0", { strahl: "#2f6f9a", blatt: "#fbe9cf", oben: [0.88, 0.8, 0.82] }),
    mass: { schulter: [0.8, 1.66], hals: 1.86, arm: [0.36, 0.3], hand: 0.96, lang: 1.75, auge: [0.19, 0.98, 0.8], braue: [0.21, 1.22], nase: [0, 0.8], mund: [0, 0.24, 0.66], schnauz: [0, 0.48], hut: [0, 1.3] },
    kulisse: wappenLegen,
    deckung(m) { const w = fig.takt * 6.2; Z[LX] = -0.42 + 0.17 * Math.cos(w); Z[LY] = HUEFTE + m.hals - 0.1 + 0.17 * Math.sin(w); Z[RX] = 0.5 + 0.17 * Math.cos(w + Math.PI); Z[RY] = HUEFTE + m.hals - 0.3 + 0.17 * Math.sin(w + Math.PI); Z[LEHN] = 0.05; Z[BH] = 0.05; },
    eigen(m, k, B) { ausholen(m, B.typ, 0.85 * sanft(k * 2)); fig.mund = 0; Z[BW] = 0.2; Z[BH] = 0.08; },
    zeichen(m, k, B) { ausholen(m, B.typ, 1); Z[E1] = 1.3 * Math.sin(fig.takt * 44); fig.mund = 1; },
    eigenTon() { ton("boxbude.eigen", { laut: 0.6, wer: "t" }, 0); },
    // Zuckt der Schnauz, blitzt er auch.
    kopf(T, m) { const S = state.S; if (S.phase === "zeichen" && S.G.art === "t") { toenen(F.glut, 0.95); bild(gfx.gemein.teile.glanz, m.schnauz[0], m.schnauz[1] + 0.06, 0, 1.05, 0.5); decke(1); } },
    teile: () => [...gesicht(), handschuh("#2f5f8a", "#122a44", "#a8cbe0"), ["arm", [-0.3, 0, 0.3, 1.7], (q) => armMalen(q, 1.7, F.haut, "", 0), { nx: 2, ny: 8, farbe: F.haut }],
      ["beine", [-1.0, -1.9, 1.0, 0.3], (q) => { beide((s) => { const P0 = koerper(q, [[s * 0.03, 0.2], [s * 0.66, 0.2], [s * 0.6, -0.8], [s * 0.54, -1.9, 1], [s * 0.14, -1.9, 1], [s * 0.1, -0.8]], "#2f5f8a", "#122a44", { breit: 0.2 }); void P0; strich(q, [[s * 0.6, 0.1], [s * 0.54, -0.8], [s * 0.48, -1.88]], 0.06, F.weiss, 0.05); }); }, { nx: 2, ny: 3 }],
      ["rumpf", [-1.0, -0.6, 1.0, 2.3], (q) => {
        const p = koerper(q, spiegel([[0, 2.16], [0.24, 2.12], [0.4, 1.96], [0.78, 1.84], [0.92, 1.62], [0.78, 1.1], [0.64, 0.4], [0.68, -0.1], [0.66, -0.44], [0, -0.5]]), F.haut, F.hautTief, { dick: 0.045, dunkel: (s) => fleck(s, 0, 1.9, 0.3, 0.3, 0.8) });
        void p; const W = koerper(q, [[-0.52, 1.9, 1], [-0.36, 1.94, 1], [-0.28, 1.46], [0, 1.3], [0.28, 1.46], [0.36, 1.94, 1], [0.52, 1.9, 1], [0.54, 1.5], [0.8, 1.14, 1], [0.64, 0.4], [0.68, -0.1], [0.66, -0.44, 1], [-0.66, -0.44, 1], [-0.68, -0.1], [-0.64, 0.4], [-0.8, 1.14, 1], [-0.54, 1.5]], F.weiss, "#c79a5b", { breit: 0.24, dick: 0.034 }); void W;
        strich(q, [[-0.36, 1.92], [-0.28, 1.46], [0, 1.29], [0.28, 1.46], [0.36, 1.92]], 0.06, F.rot, 0.1); strich(q, [[-0.55, 1.5], [-0.62, 1.34], [-0.79, 1.14]], 0.05, F.rot, 0.1); strich(q, [[0.55, 1.5], [0.62, 1.34], [0.79, 1.14]], 0.05, F.rot, 0.1);
        strich(q, [[-0.3, 1.1], [-0.36, 0.7], [-0.26, 0.3]], 0.028); strich(q, [[0.26, 1.0], [0.34, 0.66], [0.3, 0.3]], 0.028); form(q, pfad([[-0.7, -0.04, 1], [0.7, -0.04, 1], [0.7, -0.28, 1], [-0.7, -0.28, 1]]), F.rot, 0.03); form(q, pfad([[-0.13, 0, 1], [0.13, 0, 1], [0.13, -0.32, 1], [-0.13, -0.32, 1]]), F.ocker, 0.028);
        strich(q, [[-0.24, 1.98], [-0.14, 1.4], [0.02, 1.0]], 0.024); strich(q, [[0.24, 1.98], [0.16, 1.4], [0.02, 1.0]], 0.024); koerper(q, [[-0.1, 0.98], [0.06, 1.0], [0.24, 0.98, 1], [0.24, 0.88, 1], [0.08, 0.86], [0.02, 0.76], [-0.1, 0.8]], F.ocker, F.ockerTief, { breit: 0.08, dick: 0.026 });
        schrift(q, "TV", 0.0, 0.42, 0.22, F.rot, { dick: 0 });
      }, { nx: 8, ny: 10 }],
      ["kopf", [-0.78, -0.3, 0.78, 1.7], (q) => {
        beide((s) => koerper(q, [[s * 0.44, 1.12], [s * 0.66, 1.2], [s * 0.72, 0.96], [s * 0.58, 0.74], [s * 0.44, 0.74]], F.haut, F.hautTief, { breit: 0.1, dick: 0.032 }));
        const p = koerper(q, spiegel([[0, 1.6], [0.36, 1.52], [0.5, 1.2], [0.48, 0.8], [0.42, 0.36], [0.26, -0.06], [0.12, -0.16], [0, -0.17]]), F.haut, F.hautTief, { dick: 0.044, breit: 0.18, dunkel: (s) => { fleck(s, 0, 1.38, 0.5, 0.2, 0.6); beide((t) => { fleck(s, t * 0.2, 1.1, 0.18, 0.09, 0.55); fleck(s, t * 0.36, 0.56, 0.14, 0.3, 0.8); }); }, hell: (s) => { fleck(s, -0.14, 1.46, 0.16, 0.07, 1); fleck(s, 0, -0.04, 0.12, 0.06, 0.9); } }); void p;
        strich(q, [[-0.06, -0.02], [0, -0.06], [0.06, -0.02]], 0.03); beide((s) => { strich(q, [[s * 0.4, 0.8], [s * 0.3, 0.62], [s * 0.34, 0.42]], 0.026); strich(q, [[s * 0.06, 1.3], [s * 0.18, 1.33], [s * 0.3, 1.3]], 0.02); form(q, pfad([[s * 0.46, 1.36], [s * 0.56, 1.2], [s * 0.53, 0.94, 1], [s * 0.44, 1.1]]), F.tinte, 0.01); });
      }, { nx: 10, ny: 12, d: 1.1 }],
      ["nase", [-0.24, -0.24, 0.24, 0.32], (q) => koerper(q, [[-0.05, 0.28], [0.07, 0.28], [0.1, 0.04], [0.19, -0.12], [0.06, -0.2], [-0.08, -0.17], [-0.12, -0.04]], F.haut, F.hautTief, { dick: 0.028, breit: 0.1, hell: (s) => fleck(s, 0.03, 0.02, 0.05, 0.16, 1) }), { nx: 3, ny: 3, d: 1.1 }],
      ["schnauz", [-0.86, -0.3, 0.86, 0.5], (q) => { koerper(q, spiegel([[0, 0.07], [0.16, 0.12], [0.36, 0.03], [0.54, 0.02], [0.66, 0.16], [0.6, 0.3], [0.52, 0.26, 1], [0.6, 0.4], [0.76, 0.3], [0.76, 0.06], [0.58, -0.13], [0.34, -0.17], [0.14, -0.13], [0, -0.09]]), "#2a1a1c", "", { dick: 0.03 }); beide((s) => { strich(q, [[s * 0.08, 0.02], [s * 0.34, -0.06], [s * 0.6, -0.04]], 0.034, "#9a6a4a"); strich(q, [[s * 0.62, 0.34], [s * 0.72, 0.24], [s * 0.7, 0.08]], 0.026, "#9a6a4a"); }); }, { nx: 8, ny: 4, d: 1.1 }],
      ["braue", [-0.24, -0.12, 0.24, 0.16], (q) => strich(q, [[-0.18, -0.04], [-0.02, 0.06], [0.19, 0.05]], 0.085, F.tinte, 0.5), { nx: 1, ny: 1 }],
      // Die Haare sitzen lose: Nach ein paar Treffern weiss man, warum.
      ["hut", [-0.62, -0.36, 0.7, 0.5], (q) => { koerper(q, [[-0.54, -0.22, 1], [-0.56, 0.06], [-0.32, 0.32], [0.08, 0.38], [0.44, 0.24], [0.56, -0.02], [0.52, -0.24, 1], [0.4, -0.02], [0.14, 0.05], [-0.14, 0.0, 1], [-0.34, 0.02], [-0.44, -0.1]], "#2a1a1c", "", { dick: 0.03 }); strich(q, [[-0.14, 0.03], [-0.1, 0.2], [0.02, 0.34]], 0.04, F.haut); for (const [a, b] of [[0.02, 0.2], [0.14, 0.34], [-0.26, -0.44]]) strich(q, [[a, 0.12], [(a + b) / 2, 0.24], [b, 0.14]], 0.034, "#9a6a4a"); strich(q, [[0.3, 0.3], [0.5, 0.42], [0.6, 0.3]], 0.06); }, { nx: 4, ny: 3 }],
      wappen("#2f5f8a", "#122a44", (q) => { beide((s) => { q.save(); q.rotate(s * 0.6); koerper(q, [[-0.05, -0.5, 1], [0.05, -0.5, 1], [0.13, 0.24], [0.06, 0.5], [-0.06, 0.5], [-0.13, 0.24]], F.glut, F.ockerTief, { breit: 0.1, dick: 0.03 }); q.restore(); }); }),
      ...plakatTeile("Turnlehrer", "ZACK", "«Erst wenn der Schnauz zuckt»", F.rot, "#8fc0e6")],
  };

  // ---- Der Kraftmensch: holt tief Luft, dann der Rundschlag
  const leopard = (q, P0, n, r) => { q.save(); q.clip(P0); for (let i = 0; i < n; i += 1) { const x = (r() - 0.5) * 2.9, y = -0.6 + r() * 2.6, s = 0.05 + r() * 0.045; q.fillStyle = F.braun; q.fill(rund(x, y, s * 0.8, s * 0.6, r() * 3)); q.strokeStyle = F.tinte; q.lineWidth = 0.032; q.lineCap = "round"; const w = r() * 6; q.beginPath(); q.ellipse(x, y, s * 1.3, s * 1.1, 0, w, w + 2.2); q.stroke(); q.beginPath(); q.ellipse(x, y, s * 1.3, s * 1.1, 0, w + 3, w + 5); q.stroke(); } q.restore(); };
  KUNST.k = {
    pal: palette("k", "#f3cf7a", "#a8577a", "#4c2450", "#1d0f24", "#ffe9a0", { strahl: "#7b3a6a", blatt: "#f7dc96", oben: [0.78, 0.7, 0.84], unten: [1.1, 1.0, 0.9] }),
    mass: { schulter: [1.26, 1.46], hals: 1.6, arm: [0.7, 0.52], hand: 1.1, lang: 1.6, auge: [0.18, 0.72, 0.72], braue: [0.19, 0.92], nase: [0, 0.56], mund: [0, 0.16, 0.7], schnauz: [0, 0.34], hut: [0, 1.0] },
    kulisse: wappenLegen,
    deckung() { const s = Math.sin(fig.takt * 2.2); Z[LX] = -0.86; Z[RX] = 0.9; Z[QU] = 0.025 * s; Z[HX] = 0.08 * Math.sin(fig.takt * 1.1); Z[LY] -= 0.1; Z[RY] -= 0.1; },
    eigen(m, k, B) {
      const a = sanft(k * 1.5);
      if (B.typ === 0) { Z[QU] = -0.12 * a; Z[KY] = 0.14 * a; Z[KS] = 1 + 0.08 * a; Z[LX] = -lerp(0.8, 1.18, a); Z[RX] = -Z[LX]; Z[LY] = Z[RY] = HUEFTE + lerp(1.5, 1.0, a); Z[AUF] = 1.25; Z[BH] = 0.1 * a; fig.mund = 2; } else { ausholen(m, B.typ, 0.6 * a); fig.mund = 0; }
    },
    zeichen(m, k, B) { if (B.typ === 0) rundHolen(m, sanft(k * 2.4)); else { const a = B.typ < 0 ? LX : RX; ausholen(m, B.typ, 1); Z[a] = B.typ * 0.92; Z[a + 1] = HUEFTE + m.hals + 1.35; Z[a + 3] = -B.typ * 0.2; } },
    eigenTon(S, B) { if (B.typ === 0) ton("boxbude.eigen", { laut: 0.9, wer: "k" }, 0); },
    offen() { Z[HY] = -0.22; Z[QU] = 0.07 + 0.03 * Math.sin(fig.takt * 14); fig.mund = 4; },
    teile: () => {
      const r = kern.wuerfel(23);
      return [...gesicht(), handschuh("#7b2436", "#36101c", "#e08a7a"), ["arm", [-0.3, 0, 0.3, 1.5], (q) => { armMalen(q, 1.5, F.haut, "", 0); stein(q, F.hautTief, (s) => { fleck(s, 0.1, 0.9, 0.2, 0.3, 0.7); fleck(s, -0.05, 0.34, 0.3, 0.1, 0.6); }); q.fillStyle = F.rot; q.fill(pfad([[0, 0.92, 1], [0.12, 1.06], [0.06, 1.14], [0, 1.08, 1], [-0.06, 1.14], [-0.12, 1.06]])); q.save(); q.translate(0, 0.79); schrift(q, "MAMI", 0, 0, 0.085, F.gruenTief, { dick: 0 }); q.restore(); q.fillStyle = F.braun; q.fillRect(-0.3, 0.02, 0.6, 0.2); q.fillStyle = F.tinte; q.fillRect(-0.3, 0.21, 0.6, 0.03); for (const x of [-0.16, 0, 0.16]) { q.fillStyle = F.ocker; q.fill(rund(x, 0.12, 0.035)); } }, { nx: 2, ny: 8, farbe: F.haut }],
        ["beine", [-1.35, -1.9, 1.35, 0.3], (q) => { beide((s) => { koerper(q, [[s * 0.06, 0], [s * 0.86, 0], [s * 0.84, -0.7], [s * 0.6, -1.2], [s * 0.72, -1.9, 1], [s * 0.2, -1.9, 1], [s * 0.18, -1.0]], F.haut, F.hautTief, { breit: 0.26, dunkel: (t) => fleck(t, s * 0.5, -1.1, 0.4, 0.16, 0.8) }); koerper(q, [[s * 0.14, -1.42, 1], [s * 0.72, -1.42, 1], [s * 0.76, -1.95, 1], [s * 0.16, -1.95, 1]], F.rot, F.rotTief, { breit: 0.1 }); }); const H = pfad([[-0.92, 0.28, 1], [0.92, 0.28, 1], [0.98, -0.44], [0.7, -0.62, 1], [0.4, -0.5], [0.1, -0.66, 1], [-0.2, -0.48], [-0.5, -0.64, 1], [-0.98, -0.42]]); koerper(q, H, F.ocker, F.ockerTief, { breit: 0.2 }); q.save(); q.translate(0, -0.6); leopard(q, (() => { const Q = new Path2D(); Q.addPath(H, new DOMMatrix([1, 0, 0, 1, 0, 0.6])); return Q; })(), 34, r); q.restore(); }, { nx: 2, ny: 3 }],
        ["rumpf", [-1.62, -0.6, 1.62, 2.1], (q) => {
          const p = koerper(q, spiegel([[0, 1.86], [0.5, 1.94], [1.16, 1.86], [1.48, 1.5], [1.4, 1.0], [1.08, 0.5], [0.86, 0], [0.88, -0.44], [0, -0.5]]), F.haut, F.hautTief, { dick: 0.048, breit: 0.3, dunkel: (s) => { fleck(s, 0, 1.76, 0.6, 0.2, 0.8); beide((t) => { fleck(s, t * 0.55, 0.82, 0.62, 0.16, 0.95, t * 0.1); fleck(s, t * 0.8, 0.4, 0.2, 0.5, 0.6); }); fleck(s, 0, 0.9, 0.1, 0.6, 0.7); fleck(s, 0, 0.42, 0.5, 0.06, 0.6); fleck(s, 0, 0.12, 0.5, 0.06, 0.6); }, hell: (s) => beide((t) => fleck(s, t * 0.6, 1.4, 0.3, 0.14, 0.9)) });
          strich(q, [[-1.1, 0.98], [-0.6, 0.74], [-0.08, 0.9]], 0.05); strich(q, [[1.1, 0.98], [0.6, 0.74], [0.08, 0.9]], 0.05); strich(q, [[0, 1.5], [0.03, 0.8], [0, 0.1]], 0.035); for (const y of [0.46, 0.2]) beide((s) => strich(q, [[s * 0.06, y], [s * 0.26, y - 0.04], [s * 0.44, y + 0.03]], 0.032));
          for (let i = 0; i < 16; i += 1) { const x = (r() - 0.5) * 0.6, y = 1.0 + r() * 0.44; strich(q, [[x, y], [x + 0.04, y - 0.05], [x + 0.01, y - 0.1]], 0.018); }
          const L1 = pfad([[-1.28, 1.86], [-0.76, 1.98, 1], [-0.5, 1.5], [0.2, 0.86], [0.96, 0.36, 1], [0.9, -0.5, 1], [-0.9, -0.5, 1], [-0.9, 0.1], [-1.12, 0.62, 1], [-0.98, 1.2]]); q.save(); q.clip(p); koerper(q, L1, F.ocker, F.ockerTief, { breit: 0.24, dunkel: (s) => fleck(s, -0.2, 0.1, 0.8, 0.3, 0.4) }); leopard(q, L1, 60, r); q.restore();
          strich(q, [[-0.76, 1.96], [-0.5, 1.5], [0.2, 0.86], [0.95, 0.36]], 0.06); form(q, pfad([[-0.92, -0.06, 1], [0.92, -0.06, 1], [0.92, -0.34, 1], [-0.92, -0.34, 1]]), F.braun, 0.034); koerper(q, rund(0, -0.2, 0.25, 0.21), F.glut, F.ockerTief, { breit: 0.14, dick: 0.036 }); schrift(q, "H", 0, -0.29, 0.2, F.tinte, { dick: 0 });
        }, { nx: 12, ny: 10 }],
        ["kopf", [-0.8, -0.34, 0.8, 1.36], (q) => {
          beide((s) => koerper(q, rund(s * 0.5, 0.68, 0.12, 0.15), F.haut, F.hautTief, { breit: 0.1, dick: 0.032 }));
          koerper(q, spiegel([[0, 1.24], [0.32, 1.18], [0.46, 0.9], [0.48, 0.56], [0.6, 0.24], [0.52, -0.1], [0.3, -0.22], [0, -0.22]]), F.haut, F.hautTief, { dick: 0.044, breit: 0.18, dunkel: (s) => { fleck(s, 0, 1.06, 0.44, 0.14, 0.5); fleck(s, 0, -0.18, 0.5, 0.12, 0.8); beide((t) => fleck(s, t * 0.19, 0.82, 0.17, 0.08, 0.6)); }, hell: (s) => { fleck(s, -0.14, 1.12, 0.17, 0.07, 1); beide((t) => fleck(s, t * 0.38, 0.42, 0.1, 0.06, 0.9)); } });
          stein(q, F.rot, (s) => beide((t) => fleck(s, t * 0.4, 0.34, 0.2, 0.15, 0.8))); strich(q, [[-0.1, -0.12], [0, -0.04], [0.1, -0.12]], 0.035); beide((s) => strich(q, [[s * 0.46, 0.16], [s * 0.36, 0.06], [s * 0.3, 0.14]], 0.026)); strich(q, [[0.02, 1.2], [0.1, 1.34], [0.2, 1.26], [0.12, 1.2]], 0.045);
        }, { nx: 10, ny: 10, d: 1.15 }],
        ["nase", [-0.22, -0.18, 0.22, 0.24], (q) => koerper(q, [[-0.05, 0.18], [0.05, 0.18], [0.1, 0.02], [0.17, -0.06], [0.08, -0.13], [-0.08, -0.13], [-0.17, -0.06], [-0.1, 0.02]], F.haut, F.rot, { dick: 0.028, breit: 0.09, hell: (s) => fleck(s, 0, 0.0, 0.06, 0.07, 1) }), { nx: 3, ny: 3, d: 1.15 }],
        ["schnauz", [-0.56, -0.22, 0.56, 0.24], (q) => { koerper(q, spiegel([[0, 0.05], [0.12, 0.07], [0.28, -0.02], [0.4, 0.02], [0.44, 0.14], [0.5, 0.06], [0.44, -0.08], [0.28, -0.12], [0.1, -0.08], [0, -0.03]]), F.tinte, "", { dick: 0.022 }); }, { nx: 6, ny: 2, d: 1.15 }],
        ["braue", [-0.24, -0.12, 0.24, 0.16], (q) => strich(q, [[-0.18, 0.0], [0, 0.03], [0.17, -0.01]], 0.12, F.tinte, 0.35), { nx: 1, ny: 1 }],
        ["hut", [-0.66, -0.3, 0.66, 0.34], (q) => beide((s) => { strich(q, [[s * 0.06, 0.06], [s * 0.4, 0.02], [s * 0.54, -0.2]], 0.05, F.gruenTief, 0.2); for (let i = 0; i < 6; i += 1) { const x = s * (0.08 + i * 0.09), y = 0.07 - i * i * 0.007; q.save(); q.translate(x, y); q.rotate(s * (-0.2 - i * 0.16)); koerper(q, [[0, 0], [0.06, 0.1], [0, 0.22, 1], [-0.06, 0.1]], "#5da26b", F.gruenTief, { breit: 0.05, dick: 0.02 }); q.restore(); } }), { nx: 3, ny: 2 }],
        wappen("#7b3a6a", "#36101c", (q) => { q.strokeStyle = F.glut; q.lineWidth = 0.09; q.beginPath(); q.moveTo(-0.3, 0); q.lineTo(0.3, 0); q.stroke(); beide((s) => koerper(q, rund(s * 0.36, 0, 0.21), F.glut, F.ockerTief, { breit: 0.14, dick: 0.03 })); schrift(q, "200", 0, -0.55, 0.2, F.glut, { dick: 0 }); }),
        ...plakatTeile("Kraftmensch", "HERKULES", "«Holt er tief Luft: ducken!»", F.rot, "#e8a8c8")];
    },
  };

  // ---- Das Känguru: hüpft, hüpft – und beim dritten Mal kommt der Tritt
  const HUPF = { an: 0 };
  KUNST.h = {
    pal: palette("h", "#ffe0a3", "#f39a45", "#b8412a", "#3a1218", "#fff3b8", { strahl: "#e2632c", blatt: "#ffe9b8", oben: [0.9, 0.8, 0.76], unten: [1.08, 1.02, 0.9] }),
    mass: { schulter: [0.66, 1.5], hals: 1.72, arm: [0.4, 0.32], hand: 0.92, lang: 1.35, auge: [0.27, 0.92, 0.92], braue: [0.28, 1.17], nase: [0, 0.42], mund: [0, 0.1, 0.62], hut: [0, 1.28] },
    kulisse: wappenLegen,
    deckung(m) { const s = Math.abs(Math.sin(fig.takt * 5.6)); Z[HY] = 0.1 * s; Z[LX] = -0.5; Z[RX] = 0.54; Z[LY] = HUEFTE + m.hals - 0.12 + 0.1 * s; Z[RY] = HUEFTE + m.hals - 0.24 + 0.08 * s; Z[E2] = 0.1 * s; },
    eigen(m, k) { const u = (k * 2) % 1; Z[HY] = 2.6 * u * (1 - u); Z[QU] = u < 0.18 || u > 0.86 ? 0.14 : -0.06; Z[LX] = -0.74; Z[RX] = 0.74; Z[LY] = Z[RY] = HUEFTE + 1.2 + Z[HY] * 0.7; Z[KY] = u < 0.2 ? -0.14 : 0.06; Z[AUF] = 1.15; Z[BH] = 0.06; fig.mund = 0; },
    zeichen(m, k, B) {
      if (B.typ !== 2) { ausholen(m, B.typ, sanft(k * 2.6)); return; }
      Z[HY] = 1.0 * Math.sin(Math.PI * Math.min(0.62, k * 0.75)) + 0.1; Z[QU] = -0.05; Z[KY] = -0.05; Z[KS] = 0.96; Z[LX] = -1.0; Z[RX] = 1.0; Z[LY] = Z[RY] = HUEFTE + 1.75; Z[LS] = Z[RS] = 0.9; Z[LW] = 0.7; Z[RW] = -0.7; Z[BW] = 0.55; Z[BH] = -0.04; fig.mund = 1;
    },
    laeuft(S) { if (S.G.art !== "h") return; if (S.phase === "eigen" && (S.tick === S.seit + 1 || S.tick - S.seit === Math.round((S.bis - S.seit) / 2))) ton("boxbude.eigen", { wer: "h", laut: 0.8, hoehe: S.tick === S.seit + 1 ? 0.9 : 1.05 }, 0); if (S.phase === "zeichen" && S.B.typ === 2 && S.tick === S.seit + 1) ton("boxbude.eigen", { wer: "h", laut: 1, hoehe: 1.25 }, 0); },
    hinten(T) { const w = Math.sin(fig.takt * 3.1) * 0.16 + V[HX] * 0.05; merk(); ruecken(P[HX] * 0.6 + 0.5, HUEFTE - 0.5 + P[HY], w); bild(T.schwanz); zurueck(); },
    beineZiehen(T, m, S) {
      const tritt = S.phase === "zeichen" && S.B.typ === 2 ? sanft((S.tick - S.seit) / (S.bis - S.seit) * 1.8) : fig.tritt ? 1 : 0;
      HUPF.an = tritt;
      merk(); ruecken(P[HX] * 0.6, HUEFTE + P[HY] * 0.94, P[LEHN] * 0.2, 1, 1 - P[QU] * 0.8); if (tritt < 0.05) bild(T.beine); zurueck();
      return true;
    },
    rumpf(T) { bild(T.kleines, 0.02, -0.02 + 0.05 * Math.sin(fig.takt * 4.2) + clamp(-V[HY] * 0.03, -0.12, 0.12), 0.06 * Math.sin(fig.takt * 2.6)); bild(T.tasche); },
    // Die Sohlen: erst klein und leuchtend, dann füllen sie das Bild.
    davor(T, m, S) {
      const a = HUPF.an; if (a < 0.05) return;
      const q = fig.tritt ? fig.tritt - 1 : 0, y = HUEFTE + P[HY] * 0.6 + lerp(-0.5, -0.15, a) + Math.min(1, q) * 0.9, s = (lerp(0.55, 1, a) + 2.1 * Math.min(1, q)) + Math.max(0, q - 1) * 2.4, weg = Math.max(0, q - 1), al = 1 - weg * 0.9;
      const zittern = S.phase === "zeichen" ? 0.03 * Math.sin(state.zeit * 60) * a : 0;
      for (const sd of [-1, 1]) { const x = P[HX] + sd * lerp(0.5, 0.42, a) * s * (1 + weg) + zittern; if (q < 0.6) { decke(al); band(T.bein, P[HX] * 0.6 + sd * 0.55, HUEFTE + P[HY] * 0.94 - 0.1, P[HX] * 0.6 + sd * 1.0, HUEFTE + P[HY] * 0.94 - 0.5, x, y, 0.95, 0.5 * s, 8); } }
      if (q < 0.5) { decke(1); bild(gfx.gemein.teile.schein, P[HX], y + 0.1, state.zeit * 2.4, 1.35 * s * a); }
      for (const sd of [-1, 1]) { const x = P[HX] + sd * lerp(0.5, 0.42, a) * s * (1 + weg) + zittern; decke(al); blitzen("#ff5a1f", 0.42 + 0.18 * Math.sin(state.zeit * 26)); bild(T.sohle, x, y, -sd * 0.12, sd * s, s); }
      blitzen("#000000", 0); decke(1);
    },
    teile: () => {
      const FE = "#cf7f3e", FT = "#7d3a1c", FH = "#f6d9a4";
      return [...gesicht({ lid: FT }), handschuh("#23705a", "#0f332d", "#a8e0b8"), ["arm", [-0.3, 0, 0.3, 1.3], (q) => armMalen(q, 1.3, FE, "", 0, "", { tief: FT }), { nx: 2, ny: 8, farbe: FE }],
        ["bein", [-0.3, 0, 0.3, 1.3], (q) => armMalen(q, 1.3, FE, "", 0, "", { tief: FT }), { nx: 2, ny: 6, farbe: FE }],
        ["schwanz", [-0.5, -1.4, 1.7, 0.6], (q) => { koerper(q, [[-0.3, 0.4], [0.3, 0.36], [0.62, -0.3], [1.0, -0.72], [1.5, -0.66], [1.6, -0.86], [1.1, -1.12], [0.5, -0.96], [-0.1, -0.4]], FE, FT, { breit: 0.24 }); }, { nx: 3, ny: 3 }],
        ["beine", [-1.7, -1.95, 1.7, 0.5], (q) => beide((s) => {
          koerper(q, [[s * 0.14, 0.2], [s * 0.8, 0.44], [s * 1.36, 0.0], [s * 1.42, -0.6], [s * 1.02, -1.0], [s * 0.6, -1.12], [s * 0.36, -0.7]], FE, FT, { breit: 0.34, dick: 0.042, hell: (t) => fleck(t, s * 0.86, 0.02, 0.24, 0.2, 0.7) });
          koerper(q, [[s * 0.5, -0.98], [s * 0.98, -0.94], [s * 1.46, -1.4], [s * 1.6, -1.78], [s * 1.3, -1.92], [s * 0.7, -1.88], [s * 0.44, -1.6]], FE, FT, { breit: 0.22, dick: 0.042 });
          for (const x of [1.08, 1.28, 1.46]) strich(q, [[s * x, -1.62], [s * (x + 0.05), -1.84]], 0.04);
        }), { nx: 3, ny: 3 }],
        ["sohle", [-0.56, -0.86, 0.56, 0.86], (q) => {
          koerper(q, [[-0.3, -0.7], [0.28, -0.72], [0.42, -0.2], [0.46, 0.34], [0.34, 0.72], [0.14, 0.78], [0, 0.62, 1], [-0.12, 0.7], [-0.28, 0.62], [-0.36, 0.5, 1], [-0.44, 0.3], [-0.42, -0.2]], FE, FT, { breit: 0.24, dick: 0.05 });
          for (const [x, y, a, b] of [[0, -0.42, 0.24, 0.2], [0.02, 0.1, 0.28, 0.2], [0.23, 0.54, 0.1, 0.14], [-0.08, 0.48, 0.08, 0.1], [-0.28, 0.4, 0.07, 0.09]]) koerper(q, rund(x, y, a, b), "#f0a58c", F.rotTief, { breit: 0.08, dick: 0.026 });
        }, { nx: 3, ny: 4 }],
        ["rumpf", [-1.4, -0.7, 1.4, 2.0], (q) => {
          koerper(q, spiegel([[0, 1.92], [0.34, 1.86], [0.74, 1.64], [0.86, 1.2], [0.92, 0.7], [1.2, 0.16], [1.16, -0.32], [0.7, -0.6], [0, -0.64]]), FE, FT, { dick: 0.045, breit: 0.36 });
          koerper(q, spiegel([[0, 1.7], [0.36, 1.56], [0.52, 1.1], [0.6, 0.6], [0.78, 0.1], [0.6, -0.4], [0, -0.52]]), FH, FE, { dick: 0.024, breit: 0.2 });
          beide((s) => { for (let i = 0; i < 5; i += 1) strich(q, [[s * (0.72 + 0.03 * i), 1.3 - i * 0.22], [s * (0.8 + 0.04 * i), 1.22 - i * 0.22]], 0.026, FT); });
          // Die Schärpe des Champions.
          koerper(q, [[-0.74, 1.62, 1], [-0.5, 1.76, 1], [0.86, 0.62, 1], [0.88, 0.34, 1]], F.gruen, F.gruenTief, { dick: 0.032, breit: 0.1 }); koerper(q, rund(0.24, 1.0, 0.17), F.glut, F.ockerTief, { dick: 0.032, breit: 0.1 }); schrift(q, "1.", 0.24, 0.93, 0.17, F.tinte, { dick: 0 });
        }, { nx: 10, ny: 10 }],
        ["kleines", [-0.42, -0.3, 0.42, 0.86], (q) => { beide((s) => koerper(q, [[s * 0.1, 0.36], [s * 0.24, 0.8], [s * 0.32, 0.6], [s * 0.24, 0.3]], FE, FT, { breit: 0.08, dick: 0.026 })); koerper(q, spiegel([[0, 0.46], [0.22, 0.4], [0.28, 0.16], [0.18, -0.1], [0, -0.16]]), FE, FT, { breit: 0.12, dick: 0.03, hell: (s) => fleck(s, 0, 0.0, 0.14, 0.1, 1) }); beide((s) => { q.fillStyle = F.weiss; q.fill(rund(s * 0.1, 0.23, 0.062, 0.072)); q.fillStyle = F.tinte; q.fill(rund(s * 0.09, 0.22, 0.036, 0.046)); }); q.fillStyle = F.tinte; q.fill(rund(0, 0.06, 0.05, 0.036)); strich(q, [[-0.06, -0.03], [0, -0.06], [0.06, -0.03]], 0.02); }, { nx: 2, ny: 2 }],
        ["tasche", [-0.66, -0.6, 0.66, 0.3], (q) => { koerper(q, [[-0.54, 0.16, 1], [-0.24, 0.04], [0, 0.02], [0.24, 0.04], [0.54, 0.16, 1], [0.5, -0.2], [0.3, -0.44], [0, -0.5], [-0.3, -0.44], [-0.5, -0.2]], FH, FE, { breit: 0.16, dick: 0.034 }); strich(q, [[-0.46, 0.06], [-0.2, -0.05], [0.2, -0.05], [0.46, 0.06]], 0.02); }, { nx: 4, ny: 3 }],
        ["kopf", [-0.95, -0.34, 0.95, 2.36], (q) => {
          beide((s) => { koerper(q, [[s * 0.2, 1.2], [s * 0.34, 1.86], [s * 0.6, 2.28], [s * 0.8, 1.94], [s * 0.72, 1.44], [s * 0.5, 1.08]], FE, FT, { breit: 0.16, dick: 0.042 }); koerper(q, [[s * 0.38, 1.36], [s * 0.46, 1.8], [s * 0.6, 2.08], [s * 0.68, 1.84], [s * 0.6, 1.44]], "#f0a58c", F.rotTief, { breit: 0.1, dick: 0.022 }); });
          koerper(q, spiegel([[0, 1.46], [0.34, 1.4], [0.56, 1.12], [0.56, 0.78], [0.5, 0.5], [0.52, 0.2], [0.36, -0.12], [0, -0.22]]), FE, FT, { dick: 0.044, breit: 0.2, dunkel: (s) => fleck(s, 0, 1.24, 0.12, 0.3, 0.7) });
          koerper(q, spiegel([[0, 0.66], [0.26, 0.62], [0.44, 0.34], [0.4, 0.06], [0.24, -0.14], [0, -0.18]]), FH, FE, { dick: 0.024, breit: 0.12 });
          beide((s) => { for (const [x, y] of [[0.2, 0.26], [0.3, 0.2], [0.24, 0.12]]) { q.fillStyle = FT; q.fill(rund(s * x, y, 0.016)); } strich(q, [[s * 0.36, 0.24], [s * 0.6, 0.28], [s * 0.78, 0.24]], 0.014); strich(q, [[s * 0.36, 0.18], [s * 0.6, 0.16], [s * 0.76, 0.08]], 0.014); });
        }, { nx: 10, ny: 14, d: 1.1 }],
        ["nase", [-0.22, -0.16, 0.22, 0.18], (q) => { koerper(q, [[-0.16, 0.08], [0, 0.12], [0.16, 0.08], [0.1, -0.06], [0, -0.1], [-0.1, -0.06]], F.tinte, "", { dick: 0.02 }); stein(q, F.weiss, (s) => fleck(s, -0.05, 0.05, 0.06, 0.03, 1)); }, { nx: 2, ny: 2 }],
        ["braue", [-0.24, -0.12, 0.24, 0.16], (q) => strich(q, [[-0.17, -0.03], [0, 0.04], [0.17, 0.02]], 0.1, FT, 0.4), { nx: 1, ny: 1 }],
        ["hut", [-0.36, -0.2, 0.36, 0.8], (q) => { koerper(q, [[-0.26, 0, 1], [0.26, 0, 1], [0.03, 0.62], [-0.03, 0.62]], F.rot, F.rotTief, { breit: 0.12, dick: 0.034 }); for (const [y, b] of [[0.12, 0.2], [0.3, 0.13], [0.46, 0.07]]) strich(q, [[-b, y], [0, y - 0.04], [b, y]], 0.05, F.weiss, 0.05); koerper(q, rund(0, 0.64, 0.09), F.glut, F.ockerTief, { breit: 0.06, dick: 0.026 }); strich(q, [[-0.28, 0.0], [0, -0.06], [0.28, 0]], 0.07, F.weiss, 0.1); }, { nx: 2, ny: 3 }],
        wappen(F.gruen, F.gruenTief, (q) => { koerper(q, [[-0.24, -0.42], [0.24, -0.44], [0.34, 0.1], [0.26, 0.46], [0.08, 0.38], [-0.1, 0.46], [-0.26, 0.32], [-0.34, 0]], F.glut, F.ockerTief, { breit: 0.12, dick: 0.03 }); }),
        ...plakatTeile("Känguru", "HOPSA", "«Eins, zwei, drei – Tritt!»", F.rot, "#3fae84")];
    },
  };

  // ---- Der feine Herr: zieht den Hut, und seine Augen verraten die Reihenfolge
  KUNST.f = {
    pal: palette("f", "#b9cfb6", "#3d8270", "#174238", "#071816", "#fff0b0", { strahl: "#2a6656", blatt: "#cfe0c4", oben: [0.72, 0.78, 0.8], unten: [1.04, 1.04, 0.92] }),
    mass: { schulter: [0.84, 1.62], hals: 1.84, arm: [0.42, 0.34], hand: 0.92, lang: 1.7, auge: [0.21, 0.98, 1.0], braue: [0.22, 1.28], nase: [0, 0.76], mund: [0, 0.2, 0.62], schnauz: [0, 0.42], hut: [0, 1.34] },
    kulisse: wappenLegen,
    deckung(m) { const s = Math.sin(fig.takt * 2.2); Z[LEHN] = -0.04; Z[KW] = 0.05 + 0.03 * s; Z[LX] = -0.5; Z[RX] = 0.56; Z[LY] = HUEFTE + m.hals - 0.3 + 0.04 * s; Z[RY] = HUEFTE + m.hals - 0.1 - 0.04 * s; Z[AUF] = 0.72; Z[BH] = 0.05; },
    pose(m) { const w = Math.sin(fig.takt * 1.9); Z[RX] = 1.12; Z[RY] = HUEFTE + m.hals + 1.05 + 0.05 * w; Z[RW] = -0.2; Z[LX] = -0.66; Z[LY] = HUEFTE + 0.72; Z[LW] = 1.4; Z[KW] = 0.08 + 0.02 * w; Z[LEHN] = -0.05; Z[AUF] = 0.8; Z[BH] = 0.06; fig.mund = 3; },
    ansage(m, S, seit) {
      const l = S.A.schlaege, n = Math.min(l.length - 1, Math.floor(seit / ((S.bis - S.seit) / l.length))), typ = l[n].typ;
      Z[RX] = 1.18; Z[RY] = HUEFTE + m.hals + 1.2; Z[RW] = -0.3; Z[RS] = 1.02; Z[LX] = -0.5; Z[LY] = HUEFTE + 0.5; Z[LW] = 1.5;
      Z[AUF] = 1.2; Z[BH] = 0.13; Z[PUX] = typ * 1.0; Z[PUY] = typ ? 0.05 : -1.0; Z[KX] = typ * 0.13; Z[KW] = -typ * 0.12; Z[KY] = typ ? 0.02 : -0.16; Z[KS] = 1.06; fig.mund = 0;
    },
    hutHand: (S) => S.phase === "ansage" || (bs.plakat > 0.5 && state.phase === "bereit") || S.phase === "auftritt",
    auge(T, s, w) {
      if (s < 0 || fig.auge) return false;
      // Hinter dem Monokel ist alles doppelt so gross.
      const g = w[2] * 1.42, off = clamp(P[AUF] * 1.1, 0.2, 1.25);
      bild(T.auge, w[0], w[1], 0, g, g * Math.min(1, off)); bild(T.pupille, w[0] + clamp(P[PUX], -1, 1) * 0.078 * g, w[1] + clamp(P[PUY], -1, 1) * 0.08 * g, 0, g, g * Math.min(1, off));
      return true;
    },
    vorn(T, m) { const w = m.auge, S = state.S; bild(T.monokel, w[0], w[1], 0.03 * Math.sin(fig.takt * 4) + P[E1] * 0.1, 1); if (S.phase === "ansage" && S.G.art === "f") { const n = S.A.schlaege.length, t = (S.tick - S.seit) % Math.max(1, (S.bis - S.seit) / n); toenen("#ffffff", Math.max(0, 1 - t / 9)); bild(gfx.gemein.teile.glanz, w[0], w[1], 0, 0.5); decke(1); } },
    davor(T, m, S) { if (T.hut && !fig.hut && this.hutHand(S)) { merk(); ruecken(P[RX], P[RY], P[RW] - 0.24); bild(T.hut, -0.05, 0.4, 0, 0.96); zurueck(); } },
    teile: () => {
      const FR = "#2b2a3a", FRT = "#0e0c14";
      return [...gesicht(), handschuh("#f0e6cf", "#9a8a6a", "#ffffff", FR), ["arm", [-0.3, 0, 0.3, 1.7], (q) => { armMalen(q, 1.7, FR, "", 0, "", { tief: FRT }); q.fillStyle = F.weiss; q.fillRect(-0.3, 0, 0.6, 0.16); q.fillStyle = F.tinte; q.fillRect(-0.3, 0.16, 0.6, 0.035); q.fillStyle = F.glut; q.fill(rund(0.08, 0.08, 0.04)); }, { nx: 2, ny: 8, farbe: FR }],
        ["beine", [-1.1, -1.95, 1.1, 0.4], (q) => {
          beide((s) => koerper(q, [[s * 0.4, 0.3, 1], [s * 0.86, 0.3, 1], [s * 0.96, -0.6], [s * 0.88, -1.5, 1], [s * 0.6, -1.2], [s * 0.44, -0.4]], FR, FRT, { breit: 0.2 }));
          beide((s) => { const p = koerper(q, [[s * 0.03, 0.2], [s * 0.6, 0.2], [s * 0.54, -0.8], [s * 0.48, -1.95, 1], [s * 0.12, -1.95, 1], [s * 0.1, -0.8]], "#8d8f86", FRT, { breit: 0.2 }); q.save(); q.clip(p); for (let i = 0; i < 7; i += 1) strich(q, [[s * (0.06 + i * 0.08), 0.3], [s * (0.1 + i * 0.066), -2]], 0.022); q.restore(); });
        }, { nx: 2, ny: 3 }],
        ["rumpf", [-1.12, -0.7, 1.12, 2.24], (q) => {
          koerper(q, spiegel([[0, 1.98], [0.3, 1.96], [0.86, 1.78], [1.0, 1.4], [0.84, 0.8], [0.66, 0.24], [0.76, -0.2], [0.86, -0.56, 1], [0, -0.6]]), FR, FRT, { dick: 0.045, breit: 0.3, hell: (s) => beide((t) => fleck(s, t * 0.82, 1.56, 0.1, 0.12, 0.6)) });
          koerper(q, [[-0.42, 1.94, 1], [0.42, 1.94, 1], [0.34, 1.2], [0.0, 0.64, 1], [-0.34, 1.2]], F.weiss, "#b8a67a", { breit: 0.16, dick: 0.03 }); for (const y of [1.44, 1.18, 0.92]) { q.fillStyle = F.tinte; q.fill(rund(0, y, 0.032)); }
          koerper(q, [[-0.32, 1.1, 1], [0, 0.6, 1], [0.32, 1.1, 1], [0.44, 0.5], [0.34, -0.08, 1], [0.14, -0.24, 1], [0, -0.06, 1], [-0.14, -0.24, 1], [-0.34, -0.08, 1], [-0.44, 0.5]], "#8a2f3a", "#3a0f1a", { breit: 0.18, dick: 0.032 }); for (const y of [0.42, 0.2, 0]) koerper(q, rund(0, y, 0.045), F.glut, "", { dick: 0.018 });
          strich(q, [[0.08, 0.2], [0.24, 0.06], [0.42, 0.22]], 0.05); strich(q, [[0.08, 0.2], [0.24, 0.06], [0.42, 0.22]], 0.026, F.glut);
          beide((s) => koerper(q, [[s * 0.34, 1.98, 1], [s * 0.56, 1.9, 1], [s * 0.7, 1.34, 1], [s * 0.54, 1.24, 1], [s * 0.6, 1.1, 1], [s * 0.38, 0.5, 1], [s * 0.3, 1.1]], "#3d3b50", FRT, { breit: 0.1, dick: 0.03 }));
          beide((s) => koerper(q, [[0, 1.78, 1], [s * 0.3, 1.94], [s * 0.34, 1.76], [s * 0.28, 1.6]], F.weiss, "#b8a67a", { breit: 0.08, dick: 0.03 })); koerper(q, rund(0, 1.77, 0.07, 0.08), F.weiss, "", { dick: 0.028 });
          koerper(q, rund(-0.6, 1.42, 0.12), F.rot, F.rotTief, { breit: 0.08, dick: 0.026 }); strich(q, [[-0.65, 1.44], [-0.58, 1.47], [-0.56, 1.4]], 0.018);
        }, { nx: 8, ny: 10 }],
        ["kopf", [-0.74, -0.34, 0.74, 1.7], (q) => {
          beide((s) => koerper(q, [[s * 0.4, 1.1], [s * 0.6, 1.14], [s * 0.62, 0.86], [s * 0.42, 0.68]], F.haut, F.hautTief, { breit: 0.09, dick: 0.03 }));
          koerper(q, spiegel([[0, 1.62], [0.34, 1.56], [0.48, 1.24], [0.46, 0.8], [0.44, 0.44], [0.3, 0.04], [0.14, -0.2], [0, -0.22]]), "#f6d9b8", "#a8604a", { dick: 0.044, breit: 0.18, dunkel: (s) => { fleck(s, 0, 1.42, 0.44, 0.16, 0.6); beide((t) => { fleck(s, t * 0.34, 0.5, 0.12, 0.26, 0.9); fleck(s, t * 0.21, 1.14, 0.18, 0.08, 0.6); }); }, hell: (s) => fleck(s, 0, -0.06, 0.1, 0.06, 1) });
          beide((s) => { koerper(q, [[s * 0.1, 1.6], [s * 0.36, 1.58], [s * 0.54, 1.3], [s * 0.5, 0.92, 1], [s * 0.42, 1.2], [s * 0.24, 1.42]], "#d9dcd2", "#6a6f6a", { breit: 0.08, dick: 0.026 }); strich(q, [[s * 0.14, 0.6], [s * 0.26, 0.42], [s * 0.26, 0.24]], 0.024); });
          koerper(q, [[-0.1, 0.02], [0.1, 0.02], [0.06, -0.22], [0, -0.3, 1], [-0.06, -0.22]], "#d9dcd2", "#6a6f6a", { breit: 0.06, dick: 0.024 });
        }, { nx: 10, ny: 12, d: 1.15 }],
        ["nase", [-0.2, -0.26, 0.24, 0.32], (q) => koerper(q, [[-0.04, 0.28], [0.06, 0.28], [0.14, 0.06], [0.16, -0.14], [0.04, -0.22], [-0.08, -0.16], [-0.08, 0.0]], "#f6d9b8", "#a8604a", { dick: 0.028, breit: 0.08, hell: (s) => fleck(s, 0.03, 0.04, 0.04, 0.14, 1) }), { nx: 3, ny: 3, d: 1.15 }],
        ["schnauz", [-0.5, -0.1, 0.5, 0.26], (q) => { koerper(q, spiegel([[0, 0.05], [0.12, 0.05], [0.28, 0.02], [0.4, 0.1], [0.42, 0.2, 1], [0.34, -0.02], [0.14, -0.05], [0, -0.01]]), "#d9dcd2", "", { dick: 0.022 }); }, { nx: 6, ny: 2, d: 1.15 }],
        ["braue", [-0.24, -0.12, 0.24, 0.16], (q) => { strich(q, [[-0.16, -0.05], [0.0, 0.06], [0.17, 0.03]], 0.09, F.tinte, 0.4); strich(q, [[-0.14, -0.04], [0.0, 0.055], [0.15, 0.03]], 0.045, "#d9dcd2", 0.4); }, { nx: 1, ny: 1 }],
        ["monokel", [-0.3, -1.3, 0.5, 0.3], (q) => { q.fillStyle = "rgba(210,240,235,.18)"; q.fill(rund(0, 0, 0.235, 0.25)); q.strokeStyle = F.tinte; q.lineWidth = 0.065; q.stroke(rund(0, 0, 0.235, 0.25)); q.strokeStyle = F.glut; q.lineWidth = 0.032; q.stroke(rund(0, 0, 0.235, 0.25)); strich(q, [[-0.12, 0.12], [-0.04, 0.17], [0.03, 0.17]], 0.024, "#ffffff"); strich(q, [[0.24, -0.06], [0.36, -0.5], [0.3, -1.2]], 0.018); }, { nx: 1, ny: 2, d: 1.2 }],
        ["hut", [-0.86, -0.24, 0.86, 1.34], (q) => { const p = pfad([[-0.5, 0.06, 1], [-0.52, 0.6], [-0.6, 1.2, 1], [0, 1.27], [0.6, 1.2, 1], [0.52, 0.6], [0.5, 0.06, 1]]); koerper(q, p, FR, FRT, { breit: 0.24, dick: 0.042, hell: (s) => fleck(s, -0.26, 0.74, 0.07, 0.44, 0.9) }); koerper(q, [[-0.5, 0.3, 1], [0, 0.23], [0.5, 0.3, 1], [0.5, 0.06, 1], [0, 0.0], [-0.5, 0.06, 1]], "#8a2f3a", "#3a0f1a", { breit: 0.08, dick: 0.026 }); koerper(q, spiegel([[0, 0.08], [0.48, 0.13], [0.8, 0.2], [0.76, 0.02], [0.42, -0.1], [0, -0.13]]), FR, FRT, { breit: 0.08, dick: 0.036 }); }, { nx: 5, ny: 5 }],
        wappen("#174238", "#071816", (q) => { koerper(q, [[-0.4, 0.2, 1], [-0.22, 0.0], [0, 0.36, 1], [0.22, 0.0], [0.4, 0.2, 1], [0.32, -0.32, 1], [-0.32, -0.32, 1]], F.glut, F.ockerTief, { breit: 0.12, dick: 0.03 }); for (const x of [-0.4, 0, 0.4]) koerper(q, rund(x, x ? 0.24 : 0.4, 0.06), F.rot, "", { dick: 0.02 }); }),
        ...plakatTeile("Baron", "VON FEIN", "«Achte auf seine Augen»", F.glut, "#b9e0c0")];
    },
  };

  // ---- Der Box-Automat: ein Takt aus Zahnrädern, der immer schneller wird
  KUNST.a = {
    pal: palette("a", "#8ea0c8", "#3f4f8c", "#1c2450", "#080a1c", "#ffe08a", { strahl: "#c08a2c", blatt: "#2b3563", oben: [0.78, 0.78, 0.9], unten: [1.12, 1.0, 0.84] }),
    mass: { schulter: [1.18, 1.5], hals: 1.86, arm: [0.42, 0.36], hand: 1.06, lang: 1.7, knick: [0.9, 0.5], auge: [0.27, 0.86, 1], braue: [0.27, 1.16], nase: [0, 0.6], mund: [0, 0.2, 0.86], hut: [0, 1.24] },
    dampf: 0, dreh: 0, kulisse: wappenLegen,
    deckung(m) { const t = fig.takt * 3.2, r = Math.floor(t) + sanft((t % 1) * 3.2), w = Math.cos(r * Math.PI); Z[LX] = -0.7 - 0.08 * w; Z[RX] = 0.7 - 0.08 * w; Z[LY] = HUEFTE + m.hals + 0.02 + 0.14 * w; Z[RY] = HUEFTE + m.hals + 0.02 - 0.14 * w; Z[KW] = 0.06 * w; Z[HX] = 0.05 * w; Z[LEHN] = 0; Z[QU] = 0; Z[HY] = 0.02 * Math.sin(fig.takt * 40) * 0.4; },
    eigen(m, k, B) { ausholen(m, B.typ || 1, 0.3 * k); Z[HY] = 0.03 * Math.sin(fig.takt * 60); Z[KS] = 1 + 0.05 * k; fig.mund = 0; },
    laeuft(S) { if (S.G.art === "a" && S.phase === "zeichen" && S.tick === S.seit + 1) { this.dampf = 1; ton("boxbude.eigen", { wer: "a", laut: 0.7, hoehe: 0.9 + 0.05 * S.bi }, 0); } },
    nebenbei(dt, S) {
      const heiss = S.phase === "zeichen" || S.phase === "flug" ? 1 : S.phase === "offen" ? 0.5 : 0.3;
      this.tempo = (this.tempo || 1) + ((S.phase === "offen" ? 9 : S.phase === "zeichen" || S.phase === "flug" ? 5 + S.bi * 0.7 : 1.4) - (this.tempo || 1)) * Math.min(1, dt * 6); this.dreh += dt * this.tempo;
      this.dampf = Math.max(0, this.dampf - dt * 2);
      if (state.phase !== "bereit" && S.phase !== "fall" && Math.random() < dt * (10 * heiss + 40 * this.dampf)) { const o = kopfOrt(this.mass), sd = Math.random() < 0.5 ? -1 : 1; if (bs.plakat < 0.3) werfen("staub", P[HX] + sd * 0.92, HUEFTE + 2.12, sd * 0.5 + (Math.random() - 0.5), 1.6 + Math.random(), 0.5, 0.7, 0, "#eef0ff"); void o; }
    },
    // Statt Augen zwei Druckmesser: Die Nadel zeigt dorthin, wo es herkommt.
    auge(T, s, w) {
      const S = state.S, B = S.G.art === "a" && (S.phase === "zeichen" || S.phase === "flug") ? S.B : null, an = B && (B.typ === 0 || B.typ === s);
      if (an) blitzen("#ff5a1f", 0.45);
      bild(T.uhr, s * w[0], w[1], 0, w[2]); blitzen("#000000", 0);
      const zeigt = fig.auge ? fig.takt * 16 * s : B ? (B.typ === 0 ? Math.PI : -B.typ * 1.5) : 0.5 * Math.sin(fig.takt * 6.4 + s);
      bild(T.nadel, s * w[0], w[1], zeigt, w[2]);
      return true;
    },
    rumpf(T) { bild(T.rad, -0.2, 0.86, this.dreh, 1); bild(T.rad, 0.3, 0.52, -this.dreh * 1.6 + 0.3, 0.63); bild(T.glas, 0, 0.72); if (state.S.phase === "auftritt" && state.phase !== "bereit") { const S = state.S, e = (S.tick - S.seit) / (S.bis - S.seit); if (e > 0.5 && e < 0.8) { const u = (e - 0.5) / 0.3; bild(T.muenze, 0.76 + 0.7 * (1 - u), 0.1 + 0.9 * (1 - u) * (1 + 1.2 * u), u * 14, 1 - 0.4 * u); } if (e >= 0.8 && !this.klimper) { this.klimper = true; ton("boxbude.eigen", { wer: "a", laut: 0.9, hoehe: 1.5 }, 0); } } else this.klimper = false; },
    vorn(T) { const S = state.S, B = S.G.art === "a" && S.phase === "zeichen"; if (B && !fig.hut) { toenen("#ff5a1f", 0.7 + 0.3 * Math.sin(state.zeit * 30)); bild(gfx.gemein.teile.glanz, 0, 1.56, 0, 0.75); decke(1); } },
    teile: () => {
      const ME = "#e0a83c", MT = "#7a4414", EI = "#6f7d92", ET = "#2a3348", RO = "#a83a2a";
      const niete = (q, x, y, r = 0.045) => { koerper(q, rund(x, y, r), ME, "", { dick: 0.02 }); q.fillStyle = "#fff1cf"; q.fill(rund(x - r * 0.3, y + r * 0.3, r * 0.3)); };
      return [...gesicht(), handschuh("#b8472c", "#54180f", "#ffc18a", ME),
        // Der Arm: Stahlrohr mit Gelenkringen.
        ["arm", [-0.3, 0, 0.3, 1.7], (q) => { armMalen(q, 1.7, EI, "", 0, "", { tief: ET }); for (let i = 0; i < 9; i += 1) { q.fillStyle = F.tinte; q.fillRect(-0.3, i * 0.2 + 0.02, 0.6, 0.03); q.fillStyle = i % 2 ? ME : "#a9b6c6"; q.fillRect(-0.3, i * 0.2 + 0.05, 0.6, 0.05); } }, { nx: 2, ny: 8, farbe: EI }],
        ["beine", [-1.4, -1.95, 1.4, 0.4], (q) => { koerper(q, [[-1.02, 0.3, 1], [1.02, 0.3, 1], [1.1, -0.5, 1], [-1.1, -0.5, 1]], RO, "#4a120c", { breit: 0.24 }); schrift(q, "10 RAPPEN", 0, -0.26, 0.26, F.glut, { dick: 0.03, breit: 1.8 }); koerper(q, [[-0.9, -0.5, 1], [0.9, -0.5, 1], [0.7, -1.3, 1], [-0.7, -1.3, 1]], EI, ET, { breit: 0.24 }); for (let i = -3; i <= 3; i += 1) strich(q, [[i * 0.22, -0.54], [i * 0.18, -1.28]], 0.026); koerper(q, [[-1.2, -1.3, 1], [1.2, -1.3, 1], [1.3, -1.98, 1], [-1.3, -1.98, 1]], RO, "#4a120c", { breit: 0.24 }); beide((s) => { niete(q, s * 0.94, 0.14); niete(q, s * 1.02, -1.46, 0.055); }); }, { nx: 2, ny: 3 }],
        ["rumpf", [-1.5, -0.6, 1.5, 2.3], (q) => {
          beide((s) => { koerper(q, [[s * 0.8, 1.7, 1], [s * 1.04, 1.7, 1], [s * 1.02, 2.12, 1], [s * 0.82, 2.12, 1]], EI, ET, { breit: 0.08 }); koerper(q, [[s * 0.76, 2.08, 1], [s * 1.08, 2.08, 1], [s * 1.08, 2.2, 1], [s * 0.76, 2.2, 1]], ME, MT, { breit: 0.06, dick: 0.032 }); });
          koerper(q, spiegel([[0, 1.92, 1], [0.7, 1.88], [1.12, 1.7], [1.2, 1.3], [1.12, 0.4], [1.12, -0.5, 1], [0, -0.52, 1]]), ME, MT, { dick: 0.048, breit: 0.32, hell: (s) => { fleck(s, -0.8, 1.4, 0.1, 0.36, 1); fleck(s, 0, 1.74, 0.5, 0.06, 0.9); } });
          beide((s) => { koerper(q, rund(s * 1.16, 1.48, 0.3), EI, ET, { breit: 0.16 }); koerper(q, rund(s * 1.16, 1.48, 0.12), ME, MT, { breit: 0.08, dick: 0.026 }); });
          // Das Fenster, hinter dem die Räder laufen.
          koerper(q, rund(0, 0.72, 0.72, 0.7), F.tinte, "", { dick: 0.09 }); q.fillStyle = "#241c3a"; q.fill(rund(0, 0.72, 0.68, 0.66));
          for (let i = 0; i < 10; i += 1) { const w = (i / 10) * TAU; niete(q, Math.cos(w) * 0.8, 0.72 + Math.sin(w) * 0.78, 0.04); }
          schrift(q, "BOX-AUTOMAT", 0, 1.6, 0.17, RO, { dick: 0.012, breit: 1.3 });
          koerper(q, [[0.62, -0.02, 1], [0.94, -0.02, 1], [0.94, -0.4, 1], [0.62, -0.4, 1]], EI, ET, { breit: 0.08, dick: 0.03 }); q.fillStyle = F.tinte; q.fillRect(0.75, -0.33, 0.06, 0.24);
          strich(q, [[-0.9, -0.12], [-0.6, -0.2], [-0.3, -0.12]], 0.03); koerper(q, [[-0.96, -0.2, 1], [-0.2, -0.2, 1], [-0.2, -0.42, 1], [-0.96, -0.42, 1]], RO, "#4a120c", { breit: 0.06, dick: 0.028 }); schrift(q, "1900", -0.58, -0.375, 0.14, F.glut, { dick: 0 });
        }, { nx: 8, ny: 8 }],
        ["rad", [-0.54, -0.54, 0.54, 0.54], (q) => { const p = []; for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU, d = 0.09; for (const [a, r] of [[-d * 1.4, 0.36], [-d, 0.47], [d, 0.47], [d * 1.4, 0.36]]) p.push([Math.cos(w + a) * r, Math.sin(w + a) * r, 1]); } koerper(q, p, ME, MT, { breit: 0.14, dick: 0.034 }); for (let i = 0; i < 5; i += 1) { const w = (i / 5) * TAU; q.fillStyle = "#241c3a"; q.fill(rund(Math.cos(w) * 0.22, Math.sin(w) * 0.22, 0.075)); } koerper(q, rund(0, 0, 0.08), EI, "", { dick: 0.026 }); }, { nx: 1, ny: 1 }],
        ["glas", [-0.72, -0.72, 0.72, 0.72], (q) => { strich(q, [[-0.52, 0.12], [-0.42, 0.36], [-0.2, 0.52]], 0.07, "rgba(255,255,255,.75)"); strich(q, [[0.5, -0.2], [0.4, -0.36], [0.26, -0.46]], 0.04, "rgba(255,255,255,.4)"); q.strokeStyle = F.tinte; q.lineWidth = 0.05; q.stroke(rund(0, 0, 0.68, 0.66)); }, { nx: 1, ny: 1 }],
        ["muenze", [-0.24, -0.24, 0.24, 0.24], (q) => { koerper(q, rund(0, 0, 0.18), "#dfe4ea", ET, { breit: 0.08, dick: 0.03 }); schrift(q, "10", 0, -0.07, 0.18, F.tinte, { dick: 0 }); }, { nx: 1, ny: 1 }],
        ["kopf", [-0.94, -0.36, 0.94, 1.5], (q) => {
          beide((s) => { koerper(q, [[s * 0.6, 0.98, 1], [s * 0.84, 0.92, 1], [s * 0.84, 0.6, 1], [s * 0.6, 0.54, 1]], EI, ET, { breit: 0.1 }); });
          koerper(q, spiegel([[0, 1.38], [0.38, 1.32], [0.62, 1.1], [0.66, 0.8, 1], [0.66, 0.32, 1], [0, 0.3, 1]]), ME, MT, { dick: 0.046, breit: 0.22, hell: (s) => fleck(s, -0.3, 1.24, 0.18, 0.05, 1, 0.4) });
          // Der Kiefer wie bei einem Nussknacker.
          koerper(q, spiegel([[0, 0.5, 1], [0.6, 0.5, 1], [0.6, 0.0], [0.46, -0.24, 1], [0, -0.26, 1]]), RO, "#4a120c", { dick: 0.042, breit: 0.18 }); koerper(q, rund(0, 0.18, 0.4, 0.22), F.haut, F.hautTief, { dick: 0.03, breit: 0.1 });
          strich(q, [[-0.64, 1.02], [0, 1.08], [0.64, 1.02]], 0.03); beide((s) => { niete(q, s * 0.52, 0.42, 0.04); niete(q, s * 0.52, 1.14, 0.035); niete(q, s * 0.5, -0.1, 0.035); strich(q, [[s * 0.4, 0.48], [s * 0.42, 0.1], [s * 0.36, -0.22]], 0.026); });
        }, { nx: 6, ny: 8, d: 1.1 }],
        ["uhr", [-0.26, -0.26, 0.26, 0.26], (q) => { koerper(q, rund(0, 0, 0.215), EI, ET, { breit: 0.05, dick: 0.036 }); q.fillStyle = F.weiss; q.fill(rund(0, 0, 0.165)); q.strokeStyle = F.tinte; q.lineWidth = 0.02; q.stroke(rund(0, 0, 0.165)); for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU; strich(q, [[Math.cos(w) * 0.12, Math.sin(w) * 0.12], [Math.cos(w) * 0.155, Math.sin(w) * 0.155]], 0.016); } }, { nx: 1, ny: 1, d: 1.2 }],
        ["nadel", [-0.08, -0.08, 0.08, 0.18], (q) => { koerper(q, [[-0.035, -0.03, 1], [0.035, -0.03, 1], [0, 0.145, 1]], F.rot, "", { dick: 0.018 }); q.fillStyle = F.tinte; q.fill(rund(0, 0, 0.042)); }, { nx: 1, ny: 1, d: 1.2 }],
        ["nase", [-0.16, -0.14, 0.16, 0.16], (q) => { koerper(q, rund(0, 0, 0.1), F.rot, F.rotTief, { breit: 0.06, dick: 0.03 }); q.fillStyle = "#ffd9c0"; q.fill(rund(-0.03, 0.035, 0.022)); }, { nx: 1, ny: 1 }],
        ["braue", [-0.26, -0.1, 0.26, 0.12], (q) => koerper(q, [[-0.2, -0.05, 1], [0.2, -0.03, 1], [0.2, 0.05, 1], [-0.2, 0.03, 1]], EI, ET, { breit: 0.04, dick: 0.03 }), { nx: 1, ny: 1 }],
        ["hut", [-0.44, -0.1, 0.44, 0.66], (q) => { koerper(q, [[-0.34, 0.0, 1], [0.34, 0.0, 1], [0.3, 0.16, 1], [-0.3, 0.16, 1]], ME, MT, { breit: 0.06, dick: 0.03 }); koerper(q, [[-0.22, 0.16, 1], [-0.24, 0.36], [0, 0.54], [0.24, 0.36], [0.22, 0.16, 1]], "#ff8a4a", F.rotTief, { breit: 0.12, dick: 0.034, hell: (s) => fleck(s, -0.08, 0.38, 0.05, 0.08, 1) }); }, { nx: 1, ny: 1 }],
        wappen("#2b3563", "#080a1c", (q) => { const p = []; for (let i = 0; i < 9; i += 1) { const w = (i / 9) * TAU, d = 0.13; for (const [a, r] of [[-d * 1.4, 0.32], [-d, 0.46], [d, 0.46], [d * 1.4, 0.32]]) p.push([Math.cos(w + a) * r, Math.sin(w + a) * r, 1]); } koerper(q, p, F.glut, F.ockerTief, { breit: 0.14, dick: 0.03 }); q.fillStyle = "#2b3563"; q.fill(rund(0, 0, 0.13)); }),
        ...plakatTeile("Der", "BOX-AUTOMAT", "«Er wird immer schneller»", F.glut, "#ff9a5a")];
    },
  };

  // ---------------------------------------------------------------------------
  // Die Figur des Gegners: ein Satz Zahlen, jede an einer Feder
  // ---------------------------------------------------------------------------
  const HX = 0, HY = 1, LEHN = 2, QU = 3, KX = 4, KY = 5, KW = 6, KS = 7, LX = 8, LY = 9, LS = 10, LW = 11, RX = 12, RY = 13, RS = 14, RW = 15, BH = 16, BW = 17, AUF = 18, PUX = 19, PUY = 20, E1 = 21, E2 = 22, NP = 23;
  const P = new Float64Array(NP), V = new Float64Array(NP), Z = new Float64Array(NP);
  // bis: bis dann (Bildzeit) gilt der Mund und das Auge des Treffers.
  const fig = { mund: 0, auge: "", bis: 0, augeBis: 0, wirr: 0, takt: 0, dir: 1, durch: null, hut: 0, langsam: 1, omega: 12, zeta: 0.7, tritt: 0 };
  function ruhe(m) {
    // Die Deckung: beide Handschuhe vor dem Kinn, der Körper atmet.
    const t = fig.takt, k = Math.sin(t * 2.7), s = Math.sin(t * 5.4);
    Z.fill(0);
    Z[HX] = 0.05 * k; Z[HY] = 0.03 * s; Z[LEHN] = -0.025 * k; Z[QU] = 0.014 * Math.sin(t * 5.4 + 0.8);
    Z[KY] = 0.02 * Math.sin(t * 5.4 + 1.6); Z[KS] = 1; Z[KW] = 0.03 * k;
    Z[LX] = -0.62 + 0.05 * k; Z[LY] = HUEFTE + m.hals + 0.1 + 0.05 * s; Z[LS] = 0.98; Z[LW] = 0.12;
    Z[RX] = 0.66 + 0.05 * k; Z[RY] = HUEFTE + m.hals - 0.02 + 0.05 * Math.sin(t * 5.4 + 1.2); Z[RS] = 1.02; Z[RW] = -0.12;
    Z[AUF] = 1; Z[PUX] = 0.2 * Math.sin(t * 0.9); Z[PUY] = -0.2;
    fig.mund = 0; fig.auge = "";
  }
  // Eine Hand holt aus: sd −1 ist die auf dem Bild links.
  function ausholen(m, sd, k) {
    const a = sd < 0 ? LX : RX, b = sd < 0 ? RX : LX;
    Z[a] = sd * lerp(0.7, 1.13, k); Z[a + 1] = HUEFTE + m.hals + lerp(0.2, 0.95, k); Z[a + 2] = lerp(1, 1.42, k); Z[a + 3] = -sd * 0.5 * k;
    Z[b] = -sd * 0.42; Z[b + 1] = HUEFTE + m.hals - 0.1;
    Z[LEHN] = -sd * 0.15 * k; Z[HX] = sd * 0.12 * k; Z[KW] = sd * 0.1 * k; Z[KX] = -sd * 0.06 * k; Z[QU] = 0.03 * k;
    Z[BW] = 0.55; Z[BH] = -0.05; Z[PUX] = 0; Z[PUY] = -0.6;
    fig.mund = 1;
  }
  function rundHolen(m, k) {
    Z[LX] = -lerp(0.7, 1.3, k); Z[RX] = lerp(0.7, 1.3, k); Z[LY] = Z[RY] = HUEFTE + m.schulter[1] + lerp(0.1, 0.28, k); Z[LS] = Z[RS] = lerp(1, 1.3, k); Z[LW] = 0.8 * k; Z[RW] = -0.8 * k;
    Z[QU] = -0.07 * k; Z[KY] = 0.08 * k; Z[KS] = 1 + 0.03 * k; Z[BW] = 0.55; Z[PUY] = -0.5; fig.mund = 1;
  }
  // Offen: vom eigenen Schwung nach vorn gerissen, die Arme hängen.
  function offenStehen(m, k, rest) {
    const d = fig.dir, w = fig.takt * 7;
    Z[HX] = -d * 0.06 + 0.05 * Math.sin(w * 0.6); Z[HY] = -0.1; Z[LEHN] = 0.05 * Math.sin(w * 0.6); Z[QU] = 0.03;
    Z[KX] = 0.05 * Math.sin(w * 0.6 + 1); Z[KY] = -0.1; Z[KS] = 1.13; Z[KW] = 0.13 * Math.sin(w * 0.6 + 0.5);
    Z[LX] = -m.schulter[0] - 0.24; Z[RX] = m.schulter[0] + 0.24; Z[LY] = HUEFTE + 0.42 + 0.06 * Math.sin(w * 0.6); Z[RY] = HUEFTE + 0.42 - 0.06 * Math.sin(w * 0.6); Z[LS] = Z[RS] = 0.96; Z[LW] = 2.7; Z[RW] = -2.7;
    Z[BH] = 0.09; Z[BW] = -0.35; Z[PUY] = 0; Z[AUF] = 1.1; fig.mund = 4; fig.auge = "wirr";
    // Gleich fasst er sich: Die Hände kommen hoch, der Blick wird klar.
    if (rest < 0.3) { const z = 1 - rest / 0.3; fig.auge = ""; fig.mund = 0; Z[BW] = 0.3 * z; Z[LY] += 1.3 * z; Z[RY] += 1.3 * z; Z[LW] = lerp(2.7, 0.8, z); Z[RW] = -Z[LW]; }
    void k;
  }
  function hoehnen(m) {
    const w = fig.takt * 15;
    Z[HY] = 0.05 * Math.abs(Math.sin(w)); Z[LEHN] = -0.05; Z[KY] = 0.05 * Math.abs(Math.sin(w + 0.6)); Z[KW] = 0.12; Z[KS] = 1;
    Z[LX] = -m.schulter[0] - 0.1; Z[LY] = HUEFTE + 0.55; Z[LW] = 1.2; Z[RX] = m.schulter[0] - 0.05; Z[RY] = HUEFTE + m.hals + 0.9; Z[RS] = 1.1; Z[RW] = 0.2 * Math.sin(w * 0.7);
    Z[AUF] = 0.4; Z[BH] = 0.08; Z[BW] = 0.2; fig.mund = 3;
  }

  // Liegt man selbst, jubelt er – was auch immer er gerade tat.
  const phase = (S) => (state.endet && S.grund !== "zeit" ? "hohn" : S.phase);
  const faden = (S) => (state.endet ? 0 : state.rest / K.TAKT_MS);
  function figurTakt(dt, S) {
    const A = KUNST[S.G.art] || KUNST.b, m = A.mass, f = faden(S), ph = phase(S), seit = S.tick - S.seit + f, k = clamp(seit / (S.bis - S.seit), 0, 1), B = S.B;
    const d = dt * fig.langsam;
    fig.takt += d;
    let om = 11, ze = 0.72;
    ruhe(m); A.deckung?.(m, S);
    if (state.phase === "bereit" || (ph === "auftritt")) {
      // Auf dem Plakat: die Pose.
      if (A.pose) A.pose(m); else { const w = Math.sin(fig.takt * 2.2); Z[LX] = -m.schulter[0] - 0.2; Z[LY] = HUEFTE + 0.7; Z[LW] = 1.2; Z[RX] = m.schulter[0] + 0.12; Z[RY] = HUEFTE + m.hals + 0.86 + 0.06 * w; Z[RS] = 1.12; Z[RW] = -0.25 + 0.1 * w; Z[KW] = 0.07 + 0.03 * w; Z[LEHN] = -0.04; Z[BH] = 0.06; Z[BW] = 0.25; fig.mund = 3; }
      om = 12;
      if (state.phase !== "bereit" && k > 0.78) { ruhe(m); A.deckung?.(m, S); om = 16; }
    } else if (ph === "eigen") {
      if (A.eigen) A.eigen(m, k, B, seit); else ausholen(m, B.typ || 1, 0.4 * sanft(k));
      om = 17;
    } else if (ph === "ansage") { A.ansage?.(m, S, seit); om = 18; }
    else if (ph === "zeichen") {
      if (A.zeichen) A.zeichen(m, k, B, seit); else if (B.typ === 0) rundHolen(m, sanft(k * 2.6)); else if (B.typ !== 2) ausholen(m, B.typ, sanft(k * 2.6));
      om = 26; ze = 0.62;
    } else if (ph === "flug") {
      if (B.typ === 0) rundHolen(m, 1); else if (B.typ !== 2) ausholen(m, B.typ, 1);
      Z[KS] = 1.16; Z[QU] = -0.04; if (B.typ) { Z[LEHN] = B.typ * 0.2; Z[HX] = -B.typ * 0.1; Z[KW] = -B.typ * 0.12; }
      om = 34;
    } else if (ph === "offen") { offenStehen(m, k, ((S.bis - S.tick) * K.TAKT_MS) / 1000); A.offen?.(m, k); om = 15; ze = 0.5; }
    else if (ph === "hohn") { if (state.endet || S.bis - S.seit > 40) { hoehnen(m); om = 14; } }
    else if (ph === "fall") { offenStehen(m, 0, 9); Z[KS] = 1.05; fig.auge = "wirr"; om = 9; ze = 0.3; if (S.kreuz) { Z[LX] = -1.5; Z[RX] = 1.5; Z[LY] = HUEFTE + 2; Z[RY] = HUEFTE + 2.1; fig.mund = 1; } }
    if (state.zeit < fig.bis) { fig.mund = 2; }
    if (state.zeit < fig.augeBis) fig.auge = "zu";
    const n = Math.max(1, Math.ceil(d / 0.007)), h = d / n, om2 = om * om, c = 2 * ze * om;
    for (let j = 0; j < n; j += 1) for (let i = 0; i < NP; i += 1) { V[i] += ((Z[i] - P[i]) * om2 - V[i] * c) * h; P[i] += V[i] * h; }
    // Die Faust im Flug folgt keiner Feder: Sie ist genau dann da, wenn der
    // Kern sagt.
    fig.tritt = 0;
    if (ph === "flug") faustFlug(B, k, 0); else if (fig.durch) {
      const e = (state.zeit - fig.durch.t0) / 0.13;
      if (e < 1) faustFlug(fig.durch.B, 1, e); else {
        // Draussen: Sie taucht am Körper wieder auf, vom Schwung herumgerissen.
        const t = fig.durch.B.typ, a = (t || fig.durch.B.seite || -1) < 0 ? LX : RX; fig.durch = null;
        if (t !== 2) { P[a] = (a === LX ? -1 : 1) * 1.7; P[a + 1] = HUEFTE + 0.7; P[a + 2] = 1.5; V[a] = V[a + 1] = V[a + 2] = 0; }
      }
    }
    if (ph === "zeichen" && B.typ !== 2) { const z = 0.03 * k; const i = B.typ > 0 ? RX : LX; P[i] += (Math.random() - 0.5) * z; P[i + 1] += (Math.random() - 0.5) * z; }
  }
  // u: 0 … 1 bis zum Einschlag, e: danach an der Kamera vorbei.
  function faustFlug(B, u, e) {
    const q = u * u * (1.7 - 0.7 * u);
    if (B.typ === 2) { fig.tritt = 1 + q + e; return; }
    if (B.typ === 0) {
      const sd = B.seite || (B.seite = -1), a = sd < 0 ? LX : RX;
      P[a] = sd * lerp(1.7, 0.1, q) - sd * e * 4.6; P[a + 1] = lerp(HUEFTE + 1.8, 3.0, q) + e * 0.8; P[a + 2] = lerp(1.3, 3.5, q) + e * 0.6; P[a + 3] = sd * lerp(0.8, 1.5, q);
      return;
    }
    const sd = B.typ, a = sd < 0 ? LX : RX;
    P[a] = sd * lerp(1.13, 0.05, q) + sd * e * (1.5 + 2.4 * e); P[a + 1] = lerp(3.7, 2.3, q) - e * 1.4; P[a + 2] = lerp(1.42, 3.7, q) + e * 0.9; P[a + 3] = -sd * lerp(0.5, 0.1, q);
    V[a] = V[a + 1] = V[a + 2] = 0;
  }

  // ---- Zeichnen
  const an = { x: 0, y: 0 };
  function amRumpf(x, y) { const sx = 1 + P[QU] * 0.4, sy = 1 - P[QU], c = Math.cos(P[LEHN]), s = Math.sin(P[LEHN]); an.x = P[HX] + x * sx * c - y * sy * s; an.y = HUEFTE + P[HY] + x * sx * s + y * sy * c; return an; }
  function kopfOrt(m) { amRumpf(0, m.hals); an.x += P[KX]; an.y += P[KY]; return an; }
  function armZiehen(T, m, sd) {
    const a = sd < 0 ? LX : RX, x = P[a], y = P[a + 1], s = P[a + 2];
    amRumpf(sd * m.schulter[0], m.schulter[1]);
    const sx = an.x, sy = an.y, w = P[a + 3], hx = x + Math.sin(w) * 0.5 * s * m.hand, hy = y - Math.cos(w) * 0.5 * s * m.hand;
    const L = (m.lang || 1.5) * Math.max(1, s * 0.8), dd = Math.hypot(hx - sx, hy - sy), kn = Math.sqrt(Math.max(0.02, (L * L - dd * dd) / 4));
    const ex = (sx + hx) / 2 + sd * kn * (m.knick?.[0] ?? 0.8), ey = (sy + hy) / 2 - kn * (m.knick?.[1] ?? 0.62);
    band(T.arm, sx, sy, ex, ey, hx, hy, m.arm[0], m.arm[1] * Math.max(0.9, s * 0.86), 10);
  }
  function handLegen(T, m, sd) { const a = sd < 0 ? LX : RX, s = P[a + 2] * m.hand; bild(T.hand, P[a], P[a + 1], P[a + 3], -sd * s, s); }
  function gesichtLegen(T, A, m) {
    const w = m.auge, off = clamp(P[AUF], 0.12, 1.25);
    for (const s of [-1, 1]) {
      if (A.auge?.(T, s, w)) continue;
      if (fig.auge === "zu") bild(T.zu, s * w[0], w[1], 0, -s * w[2], w[2]);
      else if (fig.auge === "wirr") bild(T.wirr, s * w[0], w[1], s * fig.takt * 5, w[2] * 1.05);
      else { bild(T.auge, s * w[0], w[1], 0, w[2], w[2] * off); bild(T.pupille, s * w[0] + clamp(P[PUX], -1, 1) * 0.07 * w[2], w[1] + clamp(P[PUY], -1, 1) * 0.07 * w[2], 0, w[2], w[2] * Math.min(1, off)); }
    }
    if (m.mund) bild(T[`mund${fig.mund}`], m.mund[0], m.mund[1], 0, m.mund[2]);
    if (T.nase) bild(T.nase, m.nase[0], m.nase[1], 0, 1);
    if (T.schnauz) { const a = Math.sin(fig.takt * 9) * 0.02 + V[KW] * 0.012; bild(T.schnauz, m.schnauz[0], m.schnauz[1] + (fig.mund === 1 ? 0.05 : 0), a + P[E1] * 0.1, 1 + P[E1] * 0.1, 1 + P[E1] * 0.2); }
    for (const s of [-1, 1]) bild(T.braue, s * m.braue[0], m.braue[1] + P[BH] * 1.4, s * P[BW] * 0.8, s, 1);
  }
  function kopfLegen(T, A, m) {
    const o = kopfOrt(m);
    merk(); ruecken(o.x, o.y, P[KW] + P[LEHN] * 0.5, P[KS]);
    if (T.hinten) bild(T.hinten);
    bild(T.kopf);
    A.kopf?.(T, m);
    gesichtLegen(T, A, m);
    if (T.hut && !fig.hut && !A.hutHand?.(state.S)) bild(T.hut, m.hut[0], m.hut[1] + P[E2] * 0.3 + Math.max(0, V[KY] * 0.02), P[E2] * 0.3);
    A.vorn?.(T, m);
    zurueck();
  }
  function figurLegen(B0, S) {
    blitzen("#000000", 0);
    const A = KUNST[S.G.art] || KUNST.b, m = A.mass, T = B0.teile, ph = phase(S);
    const greift = (ph === "flug" || fig.durch) ? (ph === "flug" ? S.B : fig.durch.B) : null;
    const vorne = greift && greift.typ !== 2 ? (greift.typ || greift.seite || -1) : 0;
    A.hinten?.(T, m, S);
    if (!A.beineZiehen?.(T, m, S)) { merk(); ruecken(P[HX] * 0.6, HUEFTE + Math.min(0.04, P[HY]) , P[LEHN] * 0.2, 1, 1 + P[HY] * 0.1); bild(T.beine); zurueck(); }
    merk(); ruecken(P[HX], HUEFTE + P[HY], P[LEHN], 1 + P[QU] * 0.4, 1 - P[QU]); bild(T.rumpf); A.rumpf?.(T, m, S); zurueck();
    for (const sd of [-1, 1]) if (sd !== vorne) armZiehen(T, m, sd);
    kopfLegen(T, A, m);
    for (const sd of [-1, 1]) if (sd !== vorne) { signal(S, sd, m); handLegen(T, m, sd); }
    if (vorne) { armZiehen(T, m, vorne); signal(S, vorne, m); handLegen(T, m, vorne); }
    blitzen("#000000", 0);
    A.davor?.(T, m, S);
  }
  // Die Faust, die gleich kommt, leuchtet auf: ein Strahlenkranz dahinter.
  const holtAus = (S) => phase(S) === "zeichen" && S.B;
  function signal(S, sd, m) {
    blitzen("#000000", 0);
    const B = holtAus(S) || (phase(S) === "flug" ? S.B : null);
    if (!B || B.typ === 2 || (B.typ !== 0 && B.typ !== sd)) return;
    const a = sd < 0 ? LX : RX, k = S.phase === "flug" ? 1 : clamp((S.tick - S.seit + faden(S)) / 9, 0, 1), s = P[a + 2] * m.hand * (S.phase === "flug" ? 0.72 : 0.94 + 0.1 * Math.sin(state.zeit * 26)) * sanft(k);
    if (S.phase !== "flug" || P[a + 2] < 2.6) bild(gfx.gemein.teile.schein, P[a], P[a + 1], state.zeit * 2.4 * sd, s * 0.92);
    blitzen("#ff5a1f", 0.5 * k + 0.18 * Math.sin(state.zeit * 26));
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 30) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  let orgel = null;
  function kulisseAn() { if (!orgel) orgel = klang()?.kulisse?.("boxbude.orgel", { laut: 0.55 }) || null; orgelTempo(); }
  function kulisseAus() { orgel?.stop(); orgel = null; }
  // Die Drehorgel zieht mit jedem Gegner an.
  function orgelTempo() { const S = state.S; if (S) orgel?.setze?.(clamp(S.nr / 14 + S.ms / 400000, 0, 1)); }
  // Links klingt tief, rechts hoch, der Rundschlag dazwischen: So hört man die Seite.
  const seitenTon = (typ) => (typ === -1 ? 0.84 : typ === 1 ? 1.2 : 1);

  // ---------------------------------------------------------------------------
  // Was fliegt, wackelt und aufleuchtet
  // ---------------------------------------------------------------------------
  const kam = { x: 0, y: 0, w: 0, vx: 0, vy: 0, vw: 0, z: 1, sx: 0, sy: 0, sw: 0 };
  const eig = [0, 1].map(() => ({ x: 0, y: 0, s: 1, w: 0, vx: 0, vy: 0, vs: 0, vw: 0, t0: -9, hx: 0, hy: 0 }));
  const teilchen = Array.from({ length: 90 }, () => ({ T: "", x: 0, y: 0, vx: 0, vy: 0, w: 0, dw: 0, s: 1, l: 0, g: 9, ton: "" })); let teilN = 0;
  const zahlen = Array.from({ length: 8 }, () => ({ T: "", x: 0, y: 0, t0: -9, s: 1 })); let zahlN = 0;
  const beulen = Array.from({ length: 5 }, () => ({ x: 0, y: 0, r: 1, dx: 0, dy: 0, t0: -9, f: 5, d: 6 })); let beulN = 0;
  const auge = { l: 0, r: 0, blur: 0, dunkel: 0, puls: 0 };
  const bs = { jubel: 0.2, passer: 0, passerW: 0, blitz: -9, plakat: 1, wort: "", wortT: -9, wortD: 1, pfeil: 0, fallT: -9, fallD: 1, loch: null, eigHoch: 0, dreh: 0, deckT: -9, luftT: -9, hieb: 0, muenze: 0 };
  function werfen(T, x, y, vx, vy, s, leben, g = 9, farbe = "") { const p = teilchen[teilN = (teilN + 1) % teilchen.length]; p.T = T; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.s = s; p.l = leben; p.g = g; p.w = Math.random() * 6; p.dw = (Math.random() - 0.5) * 14; p.farbe = farbe; return p; }
  function streuen(T, x, y, n, kraft, s, g = 9, farbe = "") { const k = state.ruhig ? Math.ceil(n / 2) : n; for (let i = 0; i < k; i += 1) { const w = (i / k) * TAU + Math.random() * 0.7, v = kraft * (0.55 + Math.random() * 0.7); werfen(T, x, y, Math.cos(w) * v, Math.sin(w) * v + kraft * 0.25, s * (0.7 + Math.random() * 0.6), 0.4 + Math.random() * 0.35, g, farbe); } }
  function zahl(T, x, y, s = 1) { const z = zahlen[zahlN = (zahlN + 1) % zahlen.length]; z.T = T; z.x = x; z.y = y; z.s = s; z.t0 = state.zeit; }
  function beule(x, y, dx, dy, r, f = 5.5, d = 6) { const b = beulen[beulN = (beulN + 1) % beulen.length]; b.x = x; b.y = y; b.dx = dx; b.dy = dy; b.r = r; b.t0 = fig.takt; b.f = f; b.d = d; }
  function stossen(x, y, w = 0) { if (state.ruhig) return; kam.vx += x; kam.vy += y; kam.vw += w; }
  function verrutschen(k) { bs.passer = Math.max(bs.passer, state.ruhig ? k * 0.3 : k); bs.passerW = Math.random() * TAU; }
  function sagen(T, d = 1.1, pfeil = 0) { bs.wort = T; bs.wortT = state.zeit; bs.wortD = d; bs.pfeil = pfeil; }

  // Neulinge: beim ersten Mal steht da, was jetzt zu tun ist.
  const gezeigt = new Map();
  function hinweis(art, mal, tun) { if (!state.neuling || state.autopilot) return; const n = gezeigt.get(art) || 0; if (n >= mal) return; gezeigt.set(art, n + 1); tun(); }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Wucht, Klang, Papierfetzen
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    const A = KUNST[S.G.art] || KUNST.b, m = A.mass;
    for (const e of S.ereignis) {
      if (e.art === "faust") {
        const h = eig[e.seite < 0 ? 0 : 1];
        h.hx = h.x; h.hy = h.y; h.hs = h.s; h.t0 = -9;
        const o = kopfOrt(m), offen = S.phase === "offen";
        // Wohin: meist an die Backe, jeder dritte in den Bauch.
        bs.hieb += 1;
        h.bauch = offen && bs.hieb % 3 === 0;
        h.zx = offen ? (h.bauch ? P[HX] + e.seite * 0.22 : o.x + e.seite * 0.4) : e.seite * 0.3; h.zy = offen ? (h.bauch ? HUEFTE + 0.55 : o.y + 0.42) : HUEFTE + m.hals + 0.2;
        ton("boxbude.luft", { laut: 0.3, hoehe: 0.95 }, 0);
      } else if (e.art === "weichen") {
        ton("boxbude.luft", { laut: 0.6, hoehe: e.r ? 0.75 : 0.62 }, 0);
        if (e.r) { kam.vx += e.r * 9; kam.vw += -e.r * 0.8; } else kam.vy -= 9;
      } else if (e.art === "eigen") {
        fig.durch = null;
        A.eigenTon?.(S, e.B);
      } else if (e.art === "ansage") { bs.blick = -1; } else if (e.art === "zeichen") {
        if (S.G.art === "t") P[E1] = 1.6;
        ton("boxbude.hepp", { laut: 0.85, hoehe: seitenTon(e.B.typ), wer: S.G.art, typ: e.B.typ }, 0);
        const w = e.B.typ;
        hinweis(w === 0 ? "duck" : w === 2 ? "tritt" : "weg", w === 0 ? 2 : 3, () => sagen(w === 0 ? "wDuck" : "wWeg", 0.85, w === 0 ? 2 : w === 2 ? 1 : -w));
      } else if (e.art === "flug") {
        if (e.B.typ === 0) e.B.seite = S.bi % 2 ? 1 : -1;
        ton("boxbude.luft", { laut: 0.7, hoehe: 0.56 }, 0);
      } else if (e.art === "vorbei") {
        fig.durch = { B: e.B, t0: state.zeit }; fig.dir = e.B.typ || 1;
        ton("boxbude.luft", { laut: 1, hoehe: 0.5 }, 0);
        stossen(0, 0, e.B.typ * 0.5); bs.jubel = Math.max(bs.jubel, 0.5); bs.luftT = state.zeit; bs.luftTyp = e.B.typ;
      } else if (e.art === "offen") {
        V[KW] += fig.dir * 5; V[HX] -= fig.dir * 1.6; V[LEHN] -= fig.dir * 1.4;
        hinweis("hau", 2, () => sagen("wHau", 1.2));
      } else if (e.art === "treffer") trefferZeigen(S, e, m);
      else if (e.art === "deckung") {
        const h = eig[e.seite < 0 ? 0 : 1]; h.t0 = state.zeit; h.prall = true;
        ton("boxbude.deckung", { laut: 0.8 }, 0); bs.deckT = state.zeit;
        for (const i of [LX, RX]) V[i] += e.seite * -2; V[KY] += 0.8; V[LS] -= 2; V[RS] -= 2;
        beule(e.seite * 0.4, HUEFTE + m.hals, -e.seite * 0.04, 0.03, 0.5); streuen("staub", e.seite * 0.35, HUEFTE + m.hals + 0.25, 4, 1.6, 0.5, 0, "#fff3d6");
        stossen(e.seite * 0.6, 0.6, 0); if (S.phase !== "zeichen") fig.mund = 3;
        hinweis("erst", 2, () => sagen("wErst", 1.2));
      } else if (e.art === "luft") { eig[e.seite < 0 ? 0 : 1].t0 = state.zeit; } else if (e.art === "getroffen") getroffen(S, e);
      else if (e.art === "ko") {
        bs.fallT = state.zeit; bs.fallD = P[KX] >= 0 ? 1 : -1; fig.langsam = 0.25; bs.jubel = 1; bs.kreuz = e.kreuz; bs.aufschlag = false; bs.blitz = state.zeit;
        ton("boxbude.backe", { laut: 1.1, hoehe: 0.8, fest: true }, 0); ton("boxbude.jubel", { laut: 0.8, verzoegerung: 0.12 }, 0);
        zahl("plus10", 0.5 * -bs.fallD, HUEFTE + 1.15, 1); zahl("wKo", 0, HUEFTE + 0.25, 1.05);
        verrutschen(0.16); stossen(0, 2.6, 0); kids()?.vibrate?.([20, 40, 60]);
      } else if (e.art === "auftritt") {
        bs.plakat = 0; bs.plakatT = state.zeit; bs.loch = null; fig.langsam = 1; fig.hut = 0; fig.durch = null; bs.fallT = -9; bs.gong = false;
        P.fill(0); V.fill(0); P[KS] = 1; P[HY] = -5; P[LS] = P[RS] = 1; P[LY] = P[RY] = -4; P[AUF] = 1;
        ton("boxbude.plakat", { laut: 0.6 }, 0); orgelTempo();
      } else if (e.art === "aus") sturz();
    }
  }
  function trefferZeigen(S, e, m) {
    const h = eig[e.seite < 0 ? 0 : 1], s = e.seite, x = h.zx - s * 0.12, y = h.zy, fest = e.gold || e.ko;
    h.t0 = state.zeit; h.prall = false;
    bs.knallX = x; bs.knallY = y; bs.knallT = state.zeit; bs.knallS = fest ? 1.25 : 0.85; bs.knallW = Math.random() * 6;
    // Die Beule: Die Faust drückt das Netz ein, dann schwabbelt es nach.
    if (h.bauch) { beule(x, y, -s * 0.05, 0.26 * (fest ? 1.4 : 1), 0.72, 4.4, 4.5); V[QU] += 1.6; V[LEHN] += s * 0.6; V[KY] += 1.4; V[KS] += 1.6; }
    else { beule(x - s * 0.1, y - 0.05, -s * (fest ? 0.42 : 0.27), 0.05, 0.42, 5.2, 5); beule(-x * 0.6 + P[KX], y - 0.1, -s * 0.12, -0.02, 0.4, 5.2, 4.5); V[KW] += s * (fest ? 9 : 5.5); V[KX] -= s * (fest ? 6 : 3.6); V[KY] += 0.6; V[HX] -= s * 0.8; }
    V[E1] += s * 6; V[E2] += 9;
    fig.bis = state.zeit + (fest ? 0.42 : 0.2); fig.augeBis = state.zeit + (fest ? 0.36 : 0.16);
    if (!e.ko) ton(h.bauch ? "boxbude.bauch" : "boxbude.backe", { laut: fest ? 1.05 : 0.9, hoehe: 0.94 + Math.random() * 0.14, fest }, 0);
    streuen("stern", x, y, fest ? 9 : 4, fest ? 5.4 : 3.6, fest ? 0.95 : 0.62, 6); streuen("tropfen", x, y + 0.2, fest ? 7 : 3, 4.4, 0.8, 10);
    zahl(e.p === 2 ? "plus2" : "plus1", clamp(x + s * 0.5, -view.halb + 0.4, view.halb - 0.4), y + 0.55, e.p === 2 ? 1.15 : 0.9);
    stossen(-s * (fest ? 1.5 : 0.7), h.bauch ? 1 : 0.3, s * (fest ? 0.5 : 0.24)); verrutschen(fest ? 0.09 : 0.04);
    bs.jubel = Math.min(1, bs.jubel + (fest ? 0.4 : 0.14));
    // Der Hut fliegt, sobald er ein Drittel eingesteckt hat.
    if (!fig.hut && e.rest < 0.62 && KUNST[S.G.art]?.mass.hut) { fig.hut = 1; const o = kopfOrt(m); bs.hutWeg = { x: o.x + m.hut[0], y: o.y + m.hut[1], vx: -s * 2.4, vy: 6.4, w: 0, dw: -s * 7 }; }
    if (e.kreuz) { bs.jubel = 1; }
    kids()?.vibrate?.(fest ? 18 : 9);
  }
  function getroffen(S, e) {
    ton("boxbude.wumms", { laut: 1.1, hoehe: e.schaden > 2 ? 0.8 : 1 }, 0);
    const s = e.B.typ === 2 ? 0 : e.B.typ || e.B.seite || 1;
    kam.vx += s * 5; kam.vy += e.B.typ === 2 ? 5 : 2; kam.vw += s * 3.4;
    auge.puls = 1; verrutschen(0.2); bs.jubel = 1; bs.trafT = state.zeit;
    fig.durch = null; V[LS] = V[RS] = -8;
    for (const h of eig) { h.vy += 3; h.vx += s * 4; h.t0 = -9; }
    for (let i = 0; i < (state.ruhig ? 5 : 11); i += 1) { const w = Math.random() * TAU; werfen("stern", Math.cos(w) * 0.4, 2.9 + Math.sin(w) * 0.4, Math.cos(w) * 4.5, Math.sin(w) * 4.5 + 1, 0.9 + Math.random() * 0.6, 0.55 + Math.random() * 0.3, 3); }
    sagen("", 0);
    kids()?.vibrate?.([40, 30, 70]);
  }
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    aufzeichnen();
    state.endet = state.zeit || 1e-3; state.dauer = S.ms / 1000; state.grund = S.grund;
    if (S.grund !== "zeit") { ton("boxbude.jubel", { laut: 0.5, hoehe: 0.7, verzoegerung: 0.2 }, 0); }
    orgel?.laut?.(0.12);
    if (nurBild || state.phase !== "spiel") return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // c: die Eingaben der letzten drei Schritte, je eine Stelle zur Basis 9
  // (der erste Schritt zuunterst), dazu 729, sobald es aus ist. a zählt nur
  // mit, b ist der wievielte Gegner.
  function aufzeichnen() {
    const S = state.S;
    state.ziel = { a: Math.ceil(S.tick / K.EIN), b: S.nr, c: state.codes + (S.over ? 729 : 0) };
    if (S.tick % K.EIN === 0) { state.codes = 0; state.stelle = 1; }
    if (state.phase === "spiel") gegner?.takt(S.punkte, state.ziel);
  }
  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    KUNST[S.G.art]?.laeuft?.(S);
    if (S.phase === "ansage") { const n = Math.floor((S.tick - S.seit) / ((S.bis - S.seit) / S.A.schlaege.length)); if (n !== bs.blick && n < S.A.schlaege.length) { bs.blick = n; ton("boxbude.eigen", { laut: 0.7, wer: "f", hoehe: S.A.schlaege[n].typ ? seitenTon(S.A.schlaege[n].typ) : 0.6 }, 0); } }
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    zeigerTakt();
    while (state.rest >= K.TAKT_MS && !S.over) {
      state.rest -= K.TAKT_MS;
      if (state.autopilot) { const c = kern.pilot(S, state.autopilot); if (c) kern.eingabe(S, c); }
      kern.schritt(S);
      state.codes += S.code * state.stelle; state.stelle *= 9;
      nachSchritt(S);
      if (S.over) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.over) state.rest = 0;
  }

  const feder = (o, x, v, ziel, om, ze, dt) => { o[v] += ((ziel - o[x]) * om * om - 2 * ze * om * o[v]) * dt; o[x] += o[v] * dt; };
  function nebenbei(dt) {
    const S = state.S, A = KUNST[S.G.art] || KUNST.b, f = faden(S), an2 = state.phase !== "bereit";
    // Kopf und Schultern weichen aus: Die Kamera ist man selbst.
    let zx = 0, zy = 0, zw = 0;
    if (S.aus && !state.endet) { const a = S.tick - S.aus.t0 + f; if (a < K.AUS_BIS - 4) { if (S.aus.r) { zx = S.aus.r * 0.98; zw = -S.aus.r * 0.085; } else zy = -1.25; } }
    if (S.schaden >= 2 && !state.endet && !state.ruhig) { zx += Math.sin(state.zeit * 1.9) * 0.1; zw += Math.sin(state.zeit * 1.35) * 0.04; }
    if (state.endet && S.grund !== "zeit") { const e = state.zeit - state.endet; zy = -0.85 * sanft(e / 0.7); zw = 0.26 * sanft(e / 0.8); }
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let i = 0; i < n; i += 1) {
      const om = S.aus ? 30 : 19;
      feder(kam, "x", "vx", zx, om, 0.92, h); feder(kam, "y", "vy", zy, om, 0.92, h); feder(kam, "w", "vw", zw, 24, 0.7, h);
      for (let k = 0; k < 2; k += 1) {
        const e = eig[k], sd = k ? 1 : -1, w = state.zeit * 5.2 + k * 1.7;
        let gx = sd * (view.hoch ? 0.92 : 1.12), gy = view.unten + 0.74 + 0.05 * Math.sin(w), gs = 1, gw = -sd * 0.12;
        if (!an2 || bs.plakat > 0.4 || state.endet) gy = view.unten - 1.2;
        else if (S.aus) { gx += -S.aus.r * 0.1; gy += S.aus.r ? 0.1 : 0.55; gw += S.aus.r * 0.12; gx *= S.aus.r ? 1 : 0.62; }
        else if (S.phase === "offen") { gy += 0.12; gx *= 0.86; } else if (S.phase === "fall") gy -= 0.42;
        if (state.zeit < (e.vor || 0)) { gy -= 0.12; gs = 1.08; }
        if (state.zeit - bs.trafT < 0.4) { gx *= 1.35; gy -= 0.3; }
        feder(e, "x", "vx", gx, 21, 0.72, h); feder(e, "y", "vy", gy, 21, 0.72, h); feder(e, "s", "vs", gs, 24, 0.75, h); feder(e, "w", "vw", gw, 22, 0.7, h);
      }
    }
    for (let k = 0; k < 2; k += 1) {
      const e = eig[k], sd = k ? 1 : -1, fa = S.faust && (S.faust.seite < 0 ? 0 : 1) === k ? S.faust : null;
      if (fa) {
        const u = clamp((S.tick - fa.t0 + f) / K.SCHLAG, 0, 1), q = u * u * (1.6 - 0.6 * u), zx2 = e.zx - kam.x * 0.8;
        e.x = lerp(e.hx, zx2, q) + sd * 0.28 * Math.sin(Math.PI * u); e.y = lerp(e.hy, e.zy - 0.1 - kam.y * 0.8, q); e.s = lerp(1.12, 0.8, q); e.w = -sd * (0.12 + 0.5 * q);
        e.vx = 0; e.vy = 0; e.vs = 0; e.vw = 0;
      } else if (state.zeit - e.t0 < 0.075) { e.vx = 0; e.vy = e.prall ? -4 : 0; }
    }
    // Das Auge.
    const z1 = S.schaden >= 1 ? (S.schaden >= 3 ? 1.12 : 0.95) : 0, z2 = S.schaden >= 2 ? (S.schaden >= 3 ? 1.12 : 0.85) : 0, zu = 1 - Math.exp(-dt * 5);
    auge.l += (z1 - auge.l) * zu; auge.r += (z2 - auge.r) * zu; auge.puls *= Math.exp(-dt * 3.4);
    auge.blur = Math.min(1.4, S.schaden * 0.34 + auge.puls * 0.8); auge.dunkel = 0.24 + S.schaden * 0.16 + auge.puls * 0.5;
    if (state.endet && S.grund !== "zeit") { const e = Math.min(1.3, state.zeit - state.endet); auge.dunkel = 0.5 + 0.7 * sanft((e - 0.3) / 0.8); auge.blur = 0.5 + 0.9 * e; }
    bs.jubel += ((an2 ? 0.22 : 0.3) - bs.jubel) * (1 - Math.exp(-dt * 1.1)); bs.passer *= Math.exp(-dt * 7); bs.dreh += dt;
    kam.z += ((S.phase === "zeichen" || S.phase === "flug" ? 1.035 : S.phase === "offen" ? 1.02 : 1) - kam.z) * (1 - Math.exp(-dt * 8));
    // Das Plakat rollt sich ab und wieder auf.
    if (!an2) bs.plakat = 1;
    else if (S.phase === "auftritt") {
      const e = (S.tick - S.seit + f) / (S.bis - S.seit), erst = S.nr === 0;
      bs.plakat = erst ? 1 - sanft((e - 0.12) / 0.5) : e < 0.24 ? sanft(e / 0.24) : 1 - sanft((e - 0.74) / 0.24);
      if (!bs.gong && e > 0.8) { bs.gong = true; ton("boxbude.gong", { laut: 0.8 }, 0); }
    } else bs.plakat = 0;
    // K. o.: erst Zeitlupe, dann der Fall.
    if (S.phase === "fall") { const e = state.zeit - bs.fallT; fig.langsam = e < 0.34 ? 0.25 : 1; if (!bs.aufschlag && e > (bs.kreuz ? 0.98 : 1.02)) { bs.aufschlag = true; aufschlag(); } }
    figurTakt(dt, S);
    A.nebenbei?.(dt, S);
    for (const p of teilchen) { if (p.l <= 0) continue; p.l -= dt; p.vy -= p.g * dt; if (!p.g) { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; p.s += dt * 0.8; } p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.dw * dt; }
    if (bs.hutWeg) { const b = bs.hutWeg; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.w += b.dw * dt; if (b.y < -3) bs.hutWeg = null; }
  }
  function aufschlag() {
    if (bs.kreuz) { bs.loch = { x: bs.fallD * Math.min(0.95, view.halb * 0.56), y: 4.1, t0: state.zeit }; streuen("staub", bs.loch.x, bs.loch.y, 9, 2.6, 0.9, 0, "#fff3d6"); streuen("stern", bs.loch.x, bs.loch.y, 8, 4, 0.7, 5); ton("boxbude.bauch", { laut: 0.9, hoehe: 1.3 }, 0); } else {
      ton("boxbude.bauch", { laut: 1.2, hoehe: 0.62 }, 0); for (let i = 0; i < 9; i += 1) werfen("staub", (Math.random() - 0.5) * 2.6, 0.85, (Math.random() - 0.5) * 4, 0.6 + Math.random() * 1.4, 1, 0.6, 0, "#fff3d6");
    }
    stossen(0, -3, 0.4); verrutschen(0.08);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, state.ziel); }
    nebenbei(dt);
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    // Die Karte kommt nicht zurück? Dann malt der Prozessor weiter.
    if (!gfx.ok && !flach && (gfx.weg = (gfx.weg || 0) + dt) > 0.8) flachWerden(); else if (gfx.ok) gfx.weg = 0;
    messen();
    takt(dt);
    zeichnen();
    voraus(2.5);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const L = { l: 0, r: 0, blur: 0, dunkel: 0, oben: [1, 1, 1], unten: [1, 1, 1] };
  const VERS = [0, 0, 0, 0];
  const KO_PAL = palette("ko", "#d63d24", "#1c1722", "#8f1f16", "#f6e8c6", "#ffd42a");
  function flaecheLegen(x0, y0, x1, y1, hex, a = 1) { toenen(hex, a); if (flach) { flachMatrix(0, 0, 0, 1, 1); flach.setTransform(PX[0], PX[1], PX[2], PX[3], PX[4], PX[5]); flach.globalAlpha = a; flach.fillStyle = hex; flach.fillRect(x0, -y1, x1 - x0, y1 - y0); } else bild(gfx.gemein.teile.weiss, (x0 + x1) / 2, (y0 + y1) / 2, 0, (x1 - x0) / 0.2, (y1 - y0) / 0.2); decke(1); }

  function leuteLegen(pal) {
    const G = gfx.gemein.teile, j = bs.jubel, n = Math.ceil((view.halb + 1) / 3.5);
    for (const [T, y, tempo, a, s, versatz, hex] of [[G.leute2, 1.72, 5.4, 0.5, 1.12, 1.4, pal.leute], [G.leute1, 1.34, 6.6, 0.42, 1.2, 0, pal.tinteHex]]) {
      toenen(hex, a);
      for (let i = -n; i <= n; i += 1) { const w = state.zeit * tempo + i * 2.1; bild(T, i * 3.62 * s * 0.98 + versatz, y + (0.02 + 0.13 * j) * Math.abs(Math.sin(w)), 0.012 * Math.sin(w * 0.5), i % 2 ? -s : s, s); }
    }
    decke(1);
  }
  function seileLegen() {
    const G = gfx.gemein.teile, x = view.hoch ? view.halb + 0.1 : Math.min(3.5, view.halb - 0.7), wippe = 0.02 * Math.sin(state.zeit * 9) * bs.jubel;
    for (const y of [1.3, 1.9, 2.5]) for (let i = -1; i <= 1; i += 1) if (Math.abs(i) * 3.9 - 2 < x) bild(G.seil, i * 3.96, y + wippe, 0);
    if (!view.hoch) for (const s of [-1, 1]) { flaecheLegen(s * x, 1.22, s * (view.halb + 2), 2.58, "#000000", 0); bild(G.pfosten, s * x, 0.88, 0, s, 1); }
  }
  function plakatLegen(S, pal, k) {
    // Von oben her abgerollt bis yu; darunter schaut noch das Zelt hervor.
    const G = gfx.gemein.teile, o = view.oben + 0.4, u = view.unten - 0.4, yu = lerp(o, u, k), h = view.halb + 0.3;
    drucken(L);
    if (gl) { const py = clamp(Math.round((yu - view.unten) * view.m), 0, view.H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, py, view.W, view.H - py); } else { flach.save(); flach.setTransform(1, 0, 0, 1, 0, 0); flach.beginPath(); flach.rect(0, 0, view.W, view.H - (yu - view.unten) * view.m); flach.clip(); }
    flaecheLegen(-h, u, h, o, pal.blatt);
    toenen(pal.strahl, 1);
    const r = Math.hypot(h, 5) + 0.6;
    for (let i = 0; i < 14; i += 1) bild(G.strahl, 0, 2.9, (i / 14) * TAU + bs.dreh * 0.07, r, r * 0.236);
    // Ein heller Kranz hinter ihm und der Rahmen.
    toenen("#fff8de", 0.9); bild(G.glanz, 0, 3.0, 0, 2.5);
    const e = view.halb - 0.1, yo = view.oben - 0.1, ye = view.unten + 0.1;
    for (const [d, b, c] of [[0, 0.055, F.tinte], [0.1, 0.022, F.tinte]]) { flaecheLegen(-e + d, ye + d, -e + d + b, yo - d, c); flaecheLegen(e - d - b, ye + d, e - d, yo - d, c); flaecheLegen(-e + d, yo - d - b, e - d, yo - d, c); flaecheLegen(-e + d, ye + d, e - d, ye + d + b, c); }
    decke(1);
    drucken(L);
    if (gl) gl.disable(gl.SCISSOR_TEST); else flach.restore();
    if (k < 0.995) bild(G.rolle, 0, yu, 0, h, 1 + 0.6 * (1 - k));
  }
  function schriftLegen(T, k) {
    if (k <= 0 || !T.name) return;
    const breit = Math.min(1, (view.halb - 0.12) / 1.62), y = view.unten + (view.hoch ? 0.98 : 0.84), hoch = (1 - k) * -2.4;
    bild(T.name, 0, y + hoch, 0, breit * (view.hoch ? 1 : 1.12)); bild(T.satz, 0, y - 0.42 + hoch * 1.2, 0, breit * (view.hoch ? 1 : 1.12));
  }
  const liegt = () => Math.min(0.66, (view.halb * 2 - 0.1) / 5.4);
  function fallMatrix(S) {
    // Der Fall: kippt wie ein Baum – oder er fliegt durch die Zeltwand.
    const e = state.zeit - bs.fallT;
    if (S.phase !== "fall") return 1;
    if (bs.kreuz) {
      const u = clamp((e - 0.3) / 0.7, 0, 1), q = u * (2 - u), x = bs.fallD * Math.min(0.95, view.halb * 0.56) * q, y = lerp(2.9, 4.1, q) + Math.sin(Math.PI * u) * 0.5, s = lerp(1, 0.07, q);
      if (u >= 1) return 0;
      ruecken(x, y, -bs.fallD * u * 9, s); ruecken(0, -2.9); return 1;
    }
    const u = clamp((e - 0.36) / 0.66, 0, 1), q = u * u * (0.4 + 0.6 * u), nach = Math.max(0, e - 1.02), hopp = nach > 0 ? Math.abs(Math.sin(nach * 13)) * 0.24 * Math.exp(-nach * 7) : 0, s = lerp(1, liegt(), q);
    // Er kippt nach hinten in den Ring und liegt dann quer im Bild.
    ruecken(lerp(0, bs.fallD * -1.75 * s, q), lerp(0, 1.12, q) + hopp, -bs.fallD * 1.5 * q, s);
    return 1;
  }
  function vogelKreis(x, y, r, n = 3) {
    const G = gfx.gemein.teile;
    for (let i = 0; i < n * 2; i += 1) {
      const w = state.zeit * 4.4 + (i / (n * 2)) * TAU, X = x + Math.cos(w) * r, Y = y + Math.sin(w) * r * 0.3, s = 0.72 + 0.18 * -Math.sin(w), re = Math.sin(w) > 0 ? -1 : 1;
      if (i % 2) bild(G.stern, X, Y, w * 2, s * 0.72); else { bild(G.vogel, X, Y, 0, s * re, s); bild(G.fluegel, X - 0.04 * re, Y + 0.05, Math.sin(state.zeit * 30 + i) * 0.7, s * re, s); }
    }
  }
  function lochLegen(S, B) {
    const l = bs.loch; if (!l) return;
    // Sein Umriss in der Plane, dahinter die Nacht mit einem Stern.
    const G = gfx.gemein.teile, e = state.zeit - l.t0, s = 0.36 * (1 + 0.25 * Math.exp(-e * 12)), f = KUNST[S.G.art].mass;
    void f;
    for (const [hex, g] of [["#fff3d6", 1.13], ["#141a3a", 1]]) { merk(); ruecken(l.x, l.y, bs.fallD * -0.25, s * g); ruecken(0, -2.9); blitzFest = hex; figurLegen(B, S); blitzFest = ""; blitzWort = 0; zurueck(); }
    for (let i = 0; i < 6; i += 1) { toenen("#fff3c0", 0.5 + 0.5 * Math.sin(state.zeit * 6 + i * 2)); bild(G.stern, l.x + (hash01(i) - 0.5) * 0.6, l.y + (hash01(i + 9) - 0.5) * 1.1, 0, 0.14); }
    decke(1);
  }
  let blitzFest = "";

  function zeichnen() {
    if (!state.S || (!gfx.ok && !flach)) return;
    const S = state.S, B = bogenVon(S.G.art), A = KUNST[S.G.art] || KUNST.b, G = gfx.gemein.teile;
    const koBlitz = gl && state.zeit - bs.blitz < 0.09 && !state.ruhig, pal = koBlitz ? KO_PAL : A.pal;
    L.l = auge.l; L.r = auge.r; L.blur = auge.blur; L.dunkel = auge.dunkel;
    const fl = 1 + 0.025 * Math.sin(state.zeit * 11) + 0.02 * Math.sin(state.zeit * 17.3);
    for (let i = 0; i < 3; i += 1) { L.oben[i] = pal.oben[i]; L.unten[i] = pal.unten[i] * fl; }
    if (gl) gl.viewport(0, 0, view.W, view.H);
    const z = kam.z, plakatGanz = bs.plakat > 0.999;
    const p = 0.012 + bs.passer; VERS[0] = Math.cos(bs.passerW) * p; VERS[1] = Math.sin(bs.passerW) * p; VERS[2] = -Math.cos(bs.passerW + 0.8) * p * 0.7; VERS[3] = Math.sin(bs.passerW + 0.8) * p * 0.7;
    heim(); decke(1); blitzWort = 0; dellenN = 0;
    if (flach) flach.setTransform(1, 0, 0, 1, 0, 0);
    if (!plakatGanz) {
      grundLegen(pal, L, kam.x * 0.32, kam.y * 0.4, kam.w, z, VERS);
      kamera(kam.x * 0.32, kam.y * 0.4, kam.w, z);
      for (const [x, y] of lampen) { const w = Math.sin(state.zeit * 13 + x * 5) * Math.sin(state.zeit * 7.3 + x); toenen("#ffc94a", 0.62 + 0.14 * w); bild(G.glanz, x, y, 0, 0.86 + 0.05 * w); toenen("#fff0a8", 1); bild(G.glanz, x, y, 0, 0.36 + 0.02 * w); toenen("#ffffff", 1); bild(G.glanz, x, y - 0.02, 0, 0.17); }
      decke(1);
      lochLegen(S, B);
      A.kulisse?.(B.teile, S, pal);
      leuteLegen(pal);
      kamera(kam.x * 0.55, kam.y * 0.6, kam.w, z);
      seileLegen();
      if (gegner) mitspielerLegen();
    }
    if (bs.plakat > 0.001) { kamera(0, 0, 0, 1); plakatLegen(S, A.pal, bs.plakat); }
    // Der Gegner.
    const nah = lerp(1, 0.35, bs.plakat);
    kamera(kam.x * 0.92 * nah, kam.y * nah, kam.w, z * (1 + 0.02 * (z - 1)));
    for (const b of beulen) {
      const a = fig.takt - b.t0; if (a > 1.1 || a < 0) continue;
      const k = Math.exp(-a * b.d) * Math.cos(a * b.f * TAU) * Math.min(1, 0.55 + a * 14); const D = DELLEN[dellenN]; dellenN += 1;
      D.x = b.x; D.y = b.y; D.r = b.r; D.dx = b.dx * k; D.dy = b.dy * k;
    }
    merk();
    if (S.phase !== "fall" && bs.plakat < 0.5) { toenen("#000000", 0.42); bild(G.glanz, P[HX], -0.55, 0, 1.5, 0.3); decke(1); }
    if (fallMatrix(S)) {
      if (S.schaden >= 2 && !state.ruhig && bs.plakat < 0.01 && !flach) { decke(0.3); merk(); ruecken(0.1 * Math.sin(state.zeit * 2.3), 0.03); figurLegen(B, S); zurueck(); decke(1); }
      figurLegen(B, S);
    }
    zurueck(); dellenN = 0;
    if (bs.hutWeg && B.teile.hut) bild(B.teile.hut, bs.hutWeg.x, bs.hutWeg.y, bs.hutWeg.w);
    if (S.phase === "offen") { const o = kopfOrt(A.mass), rest = ((S.bis - S.tick) * K.TAKT_MS) / 1000; goldRing(S, o.x, o.y + (A.mass.hut && !fig.hut ? A.mass.hut[1] + 0.75 : 1.75), rest); }
    if (S.phase === "fall" && !bs.kreuz && state.zeit - bs.fallT > 1.05) vogelKreis(bs.fallD * 1.35 * liegt() / 0.62, 1.75, 0.5 + 0.2 * liegt());
    for (const t of teilchen) { if (t.l <= 0) continue; const a = Math.min(1, t.l * 5); if (t.farbe) toenen(t.farbe, a * 0.8); else decke(a); bild(G[t.T], t.x, t.y, t.T === "tropfen" ? Math.atan2(t.vy, t.vx) + Math.PI / 2 : t.w, t.s); }
    decke(1);
    for (const n of zahlen) { const e = state.zeit - n.t0; if (e > 0.75 || e < 0) continue; decke(Math.min(1, (0.75 - e) * 6)); const pop = e < 0.09 ? 0.6 + (e / 0.09) * 0.65 : 1 + 0.25 * Math.exp(-(e - 0.09) * 14); bild(G[n.T], n.x, n.y + e * 0.55, 0.04, n.s * pop); }
    decke(1);
    // Der Knall hinter der Faust, die eben getroffen hat.
    { const e = state.zeit - bs.knallT; if (e >= 0 && e < 0.15) { decke(Math.min(1, (0.15 - e) * 16)); bild(G.schein, bs.knallX, bs.knallY, bs.knallW, bs.knallS * (0.62 + 0.5 * sanft(e / 0.07))); decke(1); } }
    // Die eigenen Fäuste, ganz vorn.
    kamera(kam.x * 0.14, kam.y * 0.2, kam.w * 0.5, 1);
    for (let k = 0; k < 2; k += 1) { const e = eig[k], sd = k ? 1 : -1, hx = e.x + Math.sin(-e.w) * -0.5 * e.s, hy = e.y - 0.5 * e.s; if (e.y < view.unten - 1.0) continue; const sx = sd * (view.hoch ? 1.35 : 1.7), sy = view.unten - 1.1; band(G.eigenarm, sx, sy, (sx + hx) / 2 + sd * 0.12, (sy + hy) / 2, hx, hy, 0.72, 0.46 * e.s, 6); bild(G.faust, e.x, e.y, e.w, -sd * e.s, e.s); }
    if (bs.plakat > 0.001) { const e = S.phase === "auftritt" && state.phase !== "bereit" ? (S.tick - S.seit + faden(S)) / (S.bis - S.seit) : 0; schriftLegen(B.teile, state.phase === "bereit" ? 1 : S.nr === 0 ? 1 - sanft(e / 0.3) : e < 0.5 ? sanft((e - 0.06) / 0.2) : 1 - sanft((e - 0.72) / 0.18)); }
    kamera(0, 0, 0, 1);
    hinweisLegen();
    if (state.endet && S.grund !== "zeit") vogelKreis(0, view.hoch ? 3.1 : 2.9, Math.min(1.15, view.halb * 0.7), 4);
    drucken(L);
    if (flach) lidLegen(L);
    namenLegen();
  }
  // Solange er offen steht, kreisen Sterne; in den letzten Schritten ziehen
  // sie sich golden zusammen – wer dann noch trifft, zählt doppelt.
  function goldRing(S, x, y, rest) {
    const G = gfx.gemein.teile, gold = (K.GOLD * K.TAKT_MS) / 1000, nah = clamp((rest - gold * 0.4) / 0.5, 0, 1), r = lerp(0.24, 0.62, nah), hell = rest < gold;
    for (let i = 0; i < 5; i += 1) { const w = state.zeit * lerp(11, 5, nah) + (i / 5) * TAU; if (!hell) blitzen("#fff7dc", 0.35); bild(G.stern, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.34, w, hell ? 0.95 : 0.6); blitzWort = 0; }
    if (hell) { toenen(F.glut, 0.8); bild(G.glanz, x, y, 0, 0.6 + 0.12 * Math.sin(state.zeit * 40)); decke(1); }
  }
  function hinweisLegen() {
    const e = state.zeit - bs.wortT; if (!bs.wort || e > bs.wortD || state.endet) return;
    const G = gfx.gemein.teile, k = Math.min(1, e / 0.1, (bs.wortD - e) / 0.12), y = view.unten + (view.hoch ? 1.75 : 1.5), s = Math.min(1, (view.halb * 2 - 0.3) / 2.6) * (0.7 + 0.3 * k);
    decke(k); bild(G[bs.wort], 0, y, 0, s);
    if (bs.pfeil) { const w = 0.12 * Math.sin(state.zeit * 14); if (bs.pfeil === 2) bild(G.pfeil, 0, y - 0.55 - w, -Math.PI / 2, 0.95); else bild(G.pfeil, bs.pfeil * (0.95 + w), y - 0.55, bs.pfeil < 0 ? Math.PI : 0, 1.05); }
    decke(1);
  }

  // ---- Die Mitspieler: Schatten am Zelt, jeder boxt seinen eigenen Kampf
  let geister = new WeakMap(), namen = [], hudVoll = false;
  const still = (S) => { S.ereignis.length = 0; };
  function mitspielerLegen() {
    namen.length = 0;
    const orte = window.LernappGeist?.orte?.(gegner) || [], G = gfx.gemein.teile;
    if (state.phase === "bereit") return;
    orte.forEach((o) => {
      // Wem gerade zugeschaut wird, der steht nicht auch noch an der Wand.
      if (o.ziel) return;
      if (namen.length >= 4 || !o.lauf?.ort || !Number.isInteger(o.lauf?.saat)) return;
      let D = geister.get(o.lauf);
      if (!D) { D = kern.neuerLauf(o.lauf.saat); geister.set(o.lauf, D); }
      nachspielen(D, o.lauf, Math.min(state.S.ms, o.lauf.dauer || state.S.ms), still, 4000);
      const i = namen.length, sd = i % 2 ? 1 : -1, x = sd * (view.hoch ? view.halb - 0.45 : i > 1 ? 3.5 : 2.6), y = view.hoch ? 3.35 - (i > 1 ? 1.05 : 0) : 2.7;
      toenen(o.farbe, 0.85 * (o.blass ?? 1));
      const hau = D.tick - D.letzte.t0 < 14, r = D.aus && D.tick - D.aus.t0 < K.AUS_BIS ? D.aus : null;
      bild(D.over ? G.mitLiegt : hau ? G.mitHau : G.mitDeck, x + (r ? r.r * 0.16 : 0), y - (r && !r.r ? 0.16 : 0), r ? -r.r * 0.3 : 0, -sd * 0.62, 0.62);
      const X = KAM[0] * x + KAM[2] * (y + 0.86) + KAM[4], Y = KAM[1] * x + KAM[3] * (y + 0.86) + KAM[5];
      namen.push({ ...o, sx: ((X + 1) / 2) * view.cssW, sy: ((1 - Y) / 2) * view.cssH });
    });
    decke(1);
  }
  function namenLegen() {
    if (!namen.length && !hudVoll) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); hudVoll = namen.length > 0;
    if (!hudVoll) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
    if (state.phase === "ende" || bs.plakat > 0.5) namen.length = 0;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen: aus Saat und Eingaben Schritt für Schritt neu
  // ---------------------------------------------------------------------------
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function nachspielen(S, lauf, bis, jeSchritt, max = 2000) {
    const probe = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!S.over && S.ms + K.TAKT_MS <= bis + 1e-6 && n < max) {
      const v = S.tick % K.EIN;
      if (v === 0) S.schau = Math.round(lauf.ort(S.ms + probe)?.c || 0);
      if (v === 0 && S.tick > 0 && Math.round(lauf.ort(S.ms)?.c || 0) >= 729) {
        // Damals war hier Schluss (die Zeit des Abends war um).
        S.ereignis.length = 0; kern.enden(S, "zeit"); jeSchritt(S); break;
      }
      const c = Math.floor((S.schau % 729) / (v === 0 ? 1 : v === 1 ? 9 : 81)) % 9;
      if (c) { S.schlange.length = 0; kern.eingabe(S, c); }
      kern.schritt(S);
      jeSchritt(S);
      n += 1;
    }
  }
  function zuschauenTakt(dt) {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    if (!state.endet) { nachspielen(S, lauf, t, nachSchritt); state.rest = clamp(t - S.ms, 0, K.TAKT_MS); } else S.ms += dt * 1000;
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    ton("boxbude.plakat", { laut: 0.6 }, 0);
    kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    Object.assign(state, { phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, codes: 0, stelle: 1, ziel: { a: 0, b: 0, c: 0 } });
    state.ruhig = ruhig();
    state.neuling = !(Number(store.read()?.runs) >= 3);
    gezeigt.clear(); zeiger.clear(); geister = new WeakMap(); namen.length = 0;
    Object.assign(kam, { x: 0, y: 0, w: 0, vx: 0, vy: 0, vw: 0, z: 1 });
    Object.assign(auge, { l: 0, r: 0, blur: 0, dunkel: 0, puls: 0 });
    Object.assign(bs, { jubel: 0.3, passer: 0, passerW: 0.6, blitz: -9, plakat: 1, wort: "", wortT: -9, pfeil: 0, fallT: -9, loch: null, hutWeg: null, trafT: -9, knallX: 0, knallT: -9, hieb: 0, kreuz: false, gong: false, blick: -1 });
    Object.assign(fig, { mund: 0, auge: "", bis: -9, augeBis: -9, takt: 0, dir: 1, durch: null, hut: 0, langsam: 1 });
    for (const t of teilchen) t.l = 0; for (const z of zahlen) z.t0 = -9; for (const b of beulen) b.t0 = -9;
    for (const [k, e] of eig.entries()) Object.assign(e, { x: k ? 1 : -1, y: -3, s: 1, w: 0, vx: 0, vy: 0, vs: 0, vw: 0, t0: -9, vor: 0 });
    shell.setCount(0);
    gegner?.runde();
    shell.clear();
    const prompt = shell.el("p", "cm-prompt box-prompt", "Leuchtet eine Faust, wische von ihr weg. Dann tippe links und rechts und schlag zu!");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0; view.cssH = 0;
    messen();
    P.fill(0); V.fill(0); P[KS] = P[LS] = P[RS] = P[AUF] = 1; figurTakt(0.001, state.S); P.set(Z);
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now();
    zahlEl.textContent = "0";
    const lauf = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }
  const GRUND_TEXT = { b: "K. o. gegen den Bäckermeister", m: "K. o. gegen den Matrosen", t: "K. o. gegen den Turnlehrer", k: "K. o. gegen den Kraftmenschen", h: "K. o. gegen das Känguru", f: "K. o. gegen den Baron", a: "K. o. gegen den Box-Automaten", zeit: "" };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    const S = state.S;
    if (!state.endet) { state.dauer = S.ms / 1000; S.over = true; aufzeichnen(); }
    state.phase = "ende";
    const punkte = S.punkte;
    state.punkte = punkte;
    // Die Aufzeichnung reicht bis zur Tafel – auch wenn das Gerät am Schluss
    // kaum Bilder malte: Beim Zuschauen sieht man ihn gleich lange fallen.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer * 1000 + ENDE_MS); gegner?.takt(punkte, state.ziel); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Deine Punkte", points: punkte,
      rechnung: [
        { was: `${S.treffer} ${S.treffer === 1 ? "Treffer" : "Treffer"}`, punkte: S.treffer },
        { was: `${S.gold} im letzten Moment`, punkte: S.gold },
        ...(S.kos ? [{ was: `${S.kos} K. o.`, mal: `× ${K.KO}`, punkte: S.kos * K.KO }] : []),
      ],
      detail: [GRUND_TEXT[state.grund] || "", `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Aufsetzen hebt sofort die Faust dieser Seite. Bewegt sich der Finger um
  // WISCH Punkte, war es ein Wischen: Der Schlag wird zum Ausweichen, noch
  // bevor er ankommt. Bleibt er ruhig (RUHIG Sekunden) oder hebt ab, schlägt
  // die Faust zu.
  const WISCH = 11, RUHIG = 0.045;
  const zeiger = new Map();
  function schlagen(sd) { eig[sd < 0 ? 0 : 1].vor = 0; kern.eingabe(state.S, sd < 0 ? 1 : 2); }
  function zeigerTakt() { for (const z of zeiger.values()) if (z.art === "neu" && state.zeit - z.t0 >= RUHIG) { z.art = "schlag"; schlagen(z.sd); } }
  function zeigerAb(id, x, y, sd) {
    if (state.phase === "bereit") { losGehts(); return; }
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    zeiger.set(id, { x, y, sd, t0: state.zeit, art: "neu" });
    eig[sd < 0 ? 0 : 1].vor = state.zeit + 0.07;
  }
  function zeigerZu(id, x, y) {
    const z = zeiger.get(id);
    if (!z || z.art === "weg" || state.phase !== "spiel" || state.endet) return;
    const dx = x - z.x, dy = y - z.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < WISCH) return;
    const nach = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 3 : 4) : dy > 0 ? 5 : 0;
    if (!nach) return;                    // nach oben gewischt bleibt ein Schlag
    if (z.art === "schlag" && state.zeit - z.t0 > 0.4) { z.art = "weg"; return; }
    kern.eingabe(state.S, z.art === "schlag" ? nach + 3 : nach);
    z.art = "weg"; eig[z.sd < 0 ? 0 : 1].vor = 0;
  }
  function zeigerAuf(id) { const z = zeiger.get(id); if (z?.art === "neu" && state.phase === "spiel" && !state.endet) schlagen(z.sd); zeiger.delete(id); }

  leinwandBauen();
  shell = shellApi.mount({
    host, title: "Boxbude", area: "geschwindigkeit", accent: "#D63D24", accentDark: "#7c1f12", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "boxingBooth", fassung: "b1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "boxingBooth", host, art: "tempo", fassung: "b1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, select, textarea, .cm-overlay")) return;
    if (event.button !== undefined && event.button > 0) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const r = host.getBoundingClientRect();
    zeigerAb(event.pointerId, event.clientX, event.clientY, event.clientX < r.left + r.width / 2 ? -1 : 1);
  });
  window.addEventListener("pointermove", (event) => { if (zeiger.size) zeigerZu(event.pointerId, event.clientX, event.clientY); }, { passive: true });
  window.addEventListener("pointerup", (event) => zeigerAuf(event.pointerId));
  window.addEventListener("pointercancel", (event) => zeiger.delete(event.pointerId));
  host.addEventListener("contextmenu", (event) => { if (event.target.closest(".box-feld")) event.preventDefault(); });
  const TASTEN = { ArrowLeft: 3, ArrowRight: 4, ArrowDown: 5, a: 1, f: 1, d: 2, j: 2, A: 1, F: 1, D: 2, J: 2, s: 5, S: 5 };
  document.addEventListener("keydown", (event) => {
    const c = TASTEN[event.key];
    if (!c || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit") { losGehts(); return; }
    if (state.phase === "spiel" && !state.endet && !state.autopilot) kern.eingabe(state.S, c);
  });
  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Fahrplan als Text: wer kommt und wie er schlägt – für «derselbe Lauf».
  function kursText(n = 20) {
    const l = [];
    for (let nr = 0; l.length < n; nr += 1) { const G = kern.gegnerBauen(state.S.saat, nr); for (let i = 0; i < 2 && l.length < n; i += 1) l.push(G.art + kern.angriffBauen(state.S.saat, G, i).schlaege.map((b) => `${b.finte ? "x" : ""}${b.typ}`).join("") + kern.angriffBauen(state.S.saat, G, i).pause); }
    return l.join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappBoxbude = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, KUNST, bs, fig, gfx,
    autopilot(an) { state.autopilot = an ? (typeof an === "object" ? an : {}) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Einen bestimmten Gegner hinstellen (nur zum Ansehen): art, Phase, Anteil.
    zeige(nr) { const S = state.S; S.nr = nr - 1; S.phase = "fall"; S.bis = S.tick; kern.schritt(S); nachSchritt(S); },
    voraus, flachWerden, eig,
    // Wartet, bis wirklich alles auf dem Bild ist (zum Messen).
    fertig() { if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); else flach.getImageData(0, 0, 1, 1); },
  };
})();
