/*
 * hackbrett.js – Hackbrett.
 * ---------------------------------------------------------------------------
 * Ein altes Appenzeller Hackbrett liegt auf dem Nussbaumtisch einer Stube,
 * unter der Lampe: der Rahmen mit der hellen Einlage, der Resonanzboden aus
 * Fichte mit den Rosetten, die Stege mit ihren Beinkappen, die Wirbel aus
 * Messing – und vier Saitenchöre, auf denen die Melodie herunterkommt.
 *
 * Jede Zeile hat genau eine leuchtende Saite: die nächste Note. Die Zeilen
 * rutschen dem Steg unten entgegen, und wer spielt, schlägt sie an – immer
 * die unterste, die noch fehlt, auf ihrem Chor (einer der vier Spalten).
 * Jeder Anschlag spielt die nächste Note der Melodie. Wer den falschen Chor
 * anschlägt (Fehlgriff) oder eine Note über den Steg rutschen lässt
 * (verpasst), hat das Stück zu Ende gespielt.
 *
 * Gespielt wird ein Medley gemeinfreier Stücke, immer in derselben Folge:
 * Morgenstimmung (Grieg), Wiegenlied (Brahms), Ode an die Freude
 * (Beethoven), Menuett G-Dur (Petzold), Für Elise (Beethoven), Eine kleine
 * Nachtmusik (Mozart), In der Halle des Bergkönigs (Grieg), Rondo alla turca
 * (Mozart) – danach von vorn, schneller.
 *
 * Die ersten zehn Zeilen kommen ruhig und gleichmässig (V0), dann zieht das
 * Tempo stetig an: je Sekunde um ZUG Zeilen je Sekunde schneller. Ab der
 * 25. Note gibt es lange Noten – dort, wo die Melodie einen Ton hält: Wer
 * sie gedrückt hält, bis sie durch ist, bekommt je Zeile einen Punkt dazu
 * (loslassen ist kein Fehler). Ab der 57. Note ist jede achte ein
 * Doppelgriff (zwei Chöre zugleich, die Terz darunter), ab der 161. jede
 * vierte. Alles kommt an festen Stellen; der Zufall (zufall.js; im Turnier
 * für alle derselbe) wählt nur die Chöre.
 *
 * Punkte: jede angeschlagene Saite einen, dazu die gehaltenen Zeilen.
 *
 * Steuerung: ein Finger irgendwo in der Spalte (die ganze Höhe zählt),
 * mehrere Finger zugleich für Doppelgriffe; am Rechner D F J K (oder 1 2 3
 * 4), gedrückt halten für lange Noten. Der Ton kommt sofort beim Tippen,
 * nicht erst mit dem nächsten Bild. Der erste Tipp startet nur.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS, acht je Probe der
 * Aufzeichnung); wer dieselben Anschläge zur selben Zeit gibt, spielt
 * dasselbe. Aufgezeichnet wird je 33 ms (geist.js): a die Zeile der
 * untersten offenen Note, b das Stück, c die Anschläge (je Chor der Schritt,
 * in dem er angeschlagen wurde, zur Basis 9, dazu das Loslassen der langen
 * Note) mal 8 und 4, sobald das Stück aus ist. Beim Zuschauen (?zuschauen=)
 * rechnet der Kern mit denselben Anschlägen alles neu. Die Gegner sind
 * Lichter am Rand des Bretts, dort, wo sie gerade spielen.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "hackbrett") return;

  const host = document.querySelector("#hbr-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Chöre, auf denen die Noten liegen. Funken und Staub
  // nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("dulcimer") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Noten auf den Saiten, die Bahn und die Schläge – ohne Bild
  // und ohne Ton.
  function kernBauen() {
    const K = {
      TAKT_MS: 33 / 8,      // ein Schritt (ms) – acht davon sind eine Probe der Aufzeichnung (33 ms)
      EIN: 8,               // so viele Schritte zwischen zwei Proben
      SPUREN: 4,            // vier Saitenchöre
      SICHT: 4.4,           // so viele Zeilen über dem Steg sieht man (und darf man anschlagen)
      GNADE: 0.8,           // so weit darf eine Note über den Steg hinaus, bevor sie verpasst ist
      START: -2.4,          // wo die Bahn beim ersten Tipp steht: die erste Note knapp 2½ Zeilen über dem Steg
      V0: 1.9,              // Zeilen je Sekunde am Anfang – ruhig und gleichmässig …
      RUHIG: 10,            // … die ersten zehn Zeilen lang
      ZUG: 0.16,            // dann wird sie je Sekunde um so viel schneller (Zeilen je Sekunde) …
      VMAX: 14,             // … bis hierhin
      LANG_AB: 24,          // ab dieser Note gibt es lange Noten (zum Halten)
      DOPPEL_AB: 56,        // ab dieser Note jede achte ein Doppelgriff …
      DICHT_AB: 160,        // … und ab dieser jede vierte
      GLEICH_AB: 40,        // ab dieser Note kann eine Note auf derselben Saite liegen wie die vorige
      PILOT_VOR: 0.45,      // so weit über dem Steg schlägt der Pilot an
    };

    // Die Stücke des Medleys – gemeinfrei, in der Reihenfolge, in der sie
    // kommen; nach dem letzten beginnt es von vorn. Je Note die Tonhöhe und,
    // nach dem Doppelpunkt, wie viele Zeilen sie lang ist (sonst eine). skala:
    // die Tonleiter (Tonklassen), aus der die Terz für einen Doppelgriff kommt.
    const STUECKE = [
      {
        titel: "Morgenstimmung", von: "Edvard Grieg", jahr: 1875, skala: [4, 6, 8, 9, 11, 1, 3],
        noten: "B4 G#4 F#4 E4 F#4 G#4 B4 G#4 F#4 E4 F#4 G#4 F#4 G#4 B4 G#4 B4 C#5 G#4 C#5 B4 G#4 F#4 E4:3",
      },
      {
        titel: "Wiegenlied", von: "Johannes Brahms", jahr: 1868, skala: [0, 2, 4, 5, 7, 9, 11],
        noten: "E4 E4 G4 E4 E4 G4:2 E4 G4 C5 B4 A4 A4 G4:2 D4 E4 F4 D4 D4 E4 F4:2 D4 F4 B4 A4 G4 B4 C5:3",
      },
      {
        titel: "Ode an die Freude", von: "Ludwig van Beethoven", jahr: 1824, skala: [2, 4, 6, 7, 9, 11, 1],
        noten: "F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 F#4 E4 E4:2 "
          + "F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 E4 D4 D4:2 "
          + "E4 E4 F#4 D4 E4 F#4 G4 F#4 D4 E4 F#4 G4 F#4 E4 D4 E4 A3:2 "
          + "F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 E4 D4 D4:3",
      },
      {
        titel: "Menuett G-Dur", von: "Christian Petzold", jahr: 1725, skala: [7, 9, 11, 0, 2, 4, 6],
        noten: "D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4 C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 F#4 G4 A4 B4 G4 A4:3 "
          + "D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4 C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 A4 B4 A4 G4 F#4 G4:3",
      },
      {
        titel: "Für Elise", von: "Ludwig van Beethoven", jahr: 1810, skala: [9, 11, 0, 2, 4, 5, 8],
        noten: "E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 C4 E4 A4 B4:2 E4 G#4 B4 C5:2 "
          + "E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 C4 E4 A4 B4:2 E4 C5 B4 A4:3",
      },
      {
        titel: "Eine kleine Nachtmusik", von: "Wolfgang Amadeus Mozart", jahr: 1787, skala: [7, 9, 11, 0, 2, 4, 6],
        noten: "G4 D4 G4 D4 G4 D4 G4 B4 D5:2 C5 A4 C5 A4 C5 A4 F#4 A4 D4:2",
      },
      {
        titel: "In der Halle des Bergkönigs", von: "Edvard Grieg", jahr: 1875, skala: [11, 1, 2, 4, 6, 7, 9],
        noten: "B3 C#4 D4 E4 F#4 D4 F#4:2 F4 C#4 F4:2 E4 C4 E4:2 B3 C#4 D4 E4 F#4 D4 F#4 B4 A4 F#4 D4 F#4 A4:3",
      },
      {
        titel: "Rondo alla turca", von: "Wolfgang Amadeus Mozart", jahr: 1783, skala: [9, 11, 0, 2, 4, 5, 8],
        noten: "B4 A4 G#4 A4 C5:2 D5 C5 B4 C5 E5:2 F5 E5 D#5 E5 B5 A5 G#5 A5 B5 A5 G#5 A5 C6:3",
      },
    ];
    const TON = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const NAME = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    // "F#4:2" → [66, 2]
    function lies(text) {
      return text.trim().split(/\s+/).map((wort) => {
        const m = /^([A-G])(#|b)?(\d)(?::(\d))?$/.exec(wort);
        if (!m) throw new Error(`Hackbrett: Note ${wort}?`);
        const midi = 12 * (Number(m[3]) + 1) + TON[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
        return [midi, Number(m[4] || 1)];
      });
    }
    STUECKE.forEach((st) => { st.liste = lies(st.noten); });
    const tonName = (midi) => `${NAME[midi % 12]}${Math.floor(midi / 12) - 1}`;

    // Die Terz unter einer Note, in der Tonleiter des Stücks – für den
    // Doppelgriff. Liegt die Note ausserhalb (chromatisch), die kleine oder
    // grosse Terz, die in der Tonleiter liegt, sonst die Oktave.
    function terzUnter(midi, skala) {
      const pc = midi % 12;
      const sortiert = [...skala].sort((a, b) => a - b);
      const i = sortiert.indexOf(pc);
      if (i >= 0) {
        const unten = sortiert[(i - 2 + 7) % 7];
        return midi - ((pc - unten + 12) % 12);
      }
      for (const iv of [3, 4]) if (skala.includes((pc - iv + 12) % 12)) return midi - iv;
      return midi - 12;
    }

    // Das Tempo: Zeilen je Sekunde, an der Stelle s der Bahn – erst ruhig,
    // dann zieht es gleichmässig an (in der Zeit gerechnet: je Sekunde um
    // ZUG schneller).
    function tempo(s) {
      const x = Math.max(0, s - K.RUHIG);
      return Math.min(K.VMAX, Math.sqrt(K.V0 * K.V0 + 2 * K.ZUG * x));
    }

    function neuerPlan(zahl) {
      return { zahl, noten: [], r: 0, n: 0, st: 0, i: 0, runde: 0, vor: [], vorL: 1, gleich: 0 };
    }

    // Die nächste Note des Medleys – mit ihrer Saite (oder zweien).
    function anhaengen(W) {
      const st = STUECKE[W.st];
      const [midi, lang] = st.liste[W.i];
      const n = W.n;
      const L = lang > 1 && n >= K.LANG_AB ? lang : 1;
      const doppel = L === 1 && n >= K.DOPPEL_AB && n % (n >= K.DICHT_AB ? 4 : 8) === 0;
      const alle = [0, 1, 2, 3];
      const andere = alle.filter((x) => !W.vor.includes(x));
      let zellen;
      if (doppel) {
        const a = andere.splice(Math.floor(W.zahl() * andere.length), 1)[0];
        const b = andere[Math.floor(W.zahl() * andere.length)];
        const [li, re] = a < b ? [a, b] : [b, a];
        zellen = [{ spur: li, midi: terzUnter(midi, st.skala) }, { spur: re, midi }];
        W.gleich = 0;
      } else {
        const p = n >= 120 ? 0.2 : 0.12;
        const gleich = n >= K.GLEICH_AB && W.vorL === 1 && W.vor.length === 1 && W.gleich < 1 && W.zahl() < p;
        const spur = gleich ? W.vor[0] : andere[Math.floor(W.zahl() * andere.length)];
        W.gleich = gleich ? W.gleich + 1 : 0;
        zellen = [{ spur, midi }];
      }
      zellen.forEach((z) => { z.ok = false; });
      const note = { n, r: W.r, L, zellen, st: W.st, runde: W.runde, i: W.i, fertig: false };
      W.noten.push(note);
      W.vor = zellen.map((z) => z.spur);
      W.vorL = L;
      W.r += L;
      W.n += 1;
      W.i += 1;
      if (W.i >= st.liste.length) {
        W.i = 0;
        W.st = (W.st + 1) % STUECKE.length;
        if (W.st === 0) W.runde += 1;
      }
      return note;
    }

    function planBis(W, r) {
      while (W.r <= r) anhaengen(W);
    }

    function neuerLauf(W) {
      planBis(W, K.SICHT + 8);
      return {
        W,
        tick: 0,
        ms: 0,
        s: K.START,
        aus: false,
        grund: "",
        punkte: 0,
        gespielt: 0,        // angeschlagene Saiten
        bonus: 0,           // Punkte fürs Halten
        offen: 0,           // die unterste Note, die noch fehlt
        halten: null,       // { note, spur, s0, bonus } – die lange Note, die gerade klingt
        fehlSpur: -1,
        ereignis: [],
      };
    }

    // Was ein Anschlag auf Saite spur bewirkt.
    function anschlag(S, spur) {
      const note = S.W.noten[S.offen];
      // Noch nichts in Sicht: Ein Tipp ins Leere tut nichts.
      if (!note || note.r >= S.s + K.SICHT - 0.15) return;
      const z = note.zellen.find((x) => x.spur === spur && !x.ok);
      if (!z) {
        S.aus = true;
        S.grund = "fehlgriff";
        S.fehlSpur = spur;
        S.ereignis.push({ art: "fehl", spur, note });
        return;
      }
      // Wer die nächste Note anschlägt, lässt die lange davor los.
      if (S.halten) {
        S.ereignis.push({ art: "los", note: S.halten.note, bonus: S.halten.bonus });
        S.halten = null;
      }
      z.ok = true;
      S.gespielt += 1;
      S.punkte += 1;
      S.ereignis.push({ art: "treffer", note, zelle: z });
      if (note.zellen.every((x) => x.ok)) {
        note.fertig = true;
        S.offen += 1;
        if (note.L > 1) S.halten = { note, spur, s0: S.s, bonus: 0 };
      }
    }

    // Ein Schritt. los: die lange Note wird losgelassen (zuerst – ein
    // Anschlag im selben Schritt beginnt vielleicht schon die nächste);
    // drueck: die Chöre, die in diesem Schritt angeschlagen werden (je
    // höchstens einmal, von links nach rechts).
    function schritt(S, drueck = null, los = false) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      S.s += tempo(S.s) * K.TAKT_MS / 1000;
      planBis(S.W, S.s + K.SICHT + 8);
      if (los && S.halten) {
        S.ereignis.push({ art: "los", note: S.halten.note, bonus: S.halten.bonus });
        S.halten = null;
      }
      if (drueck) {
        for (const spur of [...drueck].sort((a, b) => a - b)) {
          anschlag(S, spur);
          if (S.aus) return;
        }
      }
      // Die lange Note klingt, solange sie gehalten wird: je Zeile, die die
      // Bahn dabei weiterläuft, ein Punkt – bis sie ganz durch ist.
      if (S.halten) {
        const h = S.halten;
        const weit = Math.min(h.note.L - 1, S.s - h.s0);
        while (h.bonus + 1 <= weit + 1e-9) {
          h.bonus += 1;
          S.punkte += 1;
          S.bonus += 1;
          S.ereignis.push({ art: "halt", note: h.note, bonus: h.bonus });
        }
        if (h.bonus >= h.note.L - 1) {
          S.ereignis.push({ art: "voll", note: h.note });
          S.halten = null;
        }
      }
      // Über den Steg hinaus, ohne angeschlagen zu sein: verpasst.
      const note = S.W.noten[S.offen];
      if (note && S.s > note.r + K.GNADE) {
        S.aus = true;
        S.grund = "verpasst";
        S.ereignis.push({ art: "verpasst", note });
      }
    }

    // Der eingebaute Pilot: schlägt jede Note an, kurz bevor sie den Steg
    // erreicht, und hält jede lange bis zum Schluss.
    function pilot(S) {
      const note = S.W.noten[S.offen];
      if (!note || note.r - S.s > K.PILOT_VOR) return [];
      return note.zellen.filter((z) => !z.ok).map((z) => z.spur);
    }

    // Die Noten als Text – für die Prüfung «derselbe Lauf».
    function notenText(W, n) {
      while (W.noten.length < n) anhaengen(W);
      return W.noten.slice(0, n).map((note) => note.zellen.map((z) => `${z.spur}${tonName(z.midi)}`).join("+") + (note.L > 1 ? `~${note.L}` : "")).join(" ");
    }

    return { K, STUECKE, tonName, terzUnter, tempo, neuerPlan, anhaengen, planBis, neuerLauf, schritt, anschlag, pilot, notenText };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K, STUECKE } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1700;           // so lange sieht man den Fehler, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.hackbrett", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  const GOLD = [255, 196, 98];
  const HELL = [255, 240, 205];
  const ROT = [255, 78, 58];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der das Stück endete
    dauer: 0,               // die Spielzeit dazu
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    tipps: [],              // { spur, wer, t } und { los: true, wer, t } – warten auf ihren Schritt
    vorweg: new Set(),      // Saiten, die schon klingen, weil der Tipp sicher trifft
    halter: null,           // wer (Finger, Taste) die lange Note hält
    fenster: { wann: [0, 0, 0, 0], los: 0 },
    probe: { a: 0, b: 0, c: 0 },
    autopilot: false,
    neuling: false,
    gestimmt: new Set(),    // Tonhöhen, deren Saite schon gerechnet ist
    // Was nur das Bild braucht.
    getroffen: new Map(),   // Zelle → Zeit des Anschlags
    schwingt: [-9, -9, -9, -9],
    rot: -1,                // der Chor des Fehlgriffs
    gedrueckt: [-9, -9, -9, -9],
    funken: [],
    staub: [],
    blitze: [],
    hammer: [],
    tremolo: 0,             // wann der nächste Schlag des Tremolos fällig ist
    wirbel: 0,              // welcher Schlegel im Tremolo dran ist
    verpasst: null,         // { note, t0 } – die Note, die über den Steg rutschte
    zurueck: 0,             // so weit rollt die Bahn nach dem Verpassen zurück
    titel: { st: -1, t0: -9 },
    stoss: 0,
    geister: new Map(),
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let letzterStempel = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klOfen = null;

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
  function ton(id, o = {}, pause = 30) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  // Eine Saite – jeder Anschlag klingt, auch zwei im selben Augenblick.
  function saite(midi, laut = 0.72, verzoegerung = 0) {
    klang()?.ton?.("hackbrett.ton", { note: midi, laut, verzoegerung });
  }

  // Die Saiten der nächsten Noten vorweg rechnen (klang.js, stimmen): je Bild
  // höchstens eine, damit kein Anschlag auf seinen Ton wartet.
  function stimmen() {
    const S = state.S;
    const k = klang();
    if (!S || !k?.stimmen) return;
    for (let i = S.offen; i < S.offen + 16 && i < S.W.noten.length; i += 1) {
      for (const z of S.W.noten[i].zellen) {
        if (state.gestimmt.has(z.midi)) continue;
        state.gestimmt.add(z.midi);
        k.stimmen(z.midi);
        return;
      }
    }
  }

  function kulissenAn() {
    if (!klOfen) {
      klOfen = klang()?.kulisse?.("hackbrett.ofen", { laut: 0.35 }) || null;
      klOfen?.setze(0.1);
    }
  }

  function kulissenAus() {
    klOfen?.stop();
    klOfen = null;
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet
  // ---------------------------------------------------------------------------
  const HAMMER_LINKS = 0;
  const HAMMER_RECHTS = 1;
  const hammerFuer = (spur, andere = -1) => {
    if (andere >= 0 && (andere < 2) === (spur < 2)) return spur < andere ? HAMMER_LINKS : HAMMER_RECHTS;
    return spur < 2 ? HAMMER_LINKS : HAMMER_RECHTS;
  };

  function ereignisse(S, nurBild = false) {
    for (const e of S.ereignis) {
      if (e.art === "treffer") {
        const z = e.zelle;
        if (!z.klang) { z.klang = true; saite(z.midi); }
        state.getroffen.set(z, state.zeit);
        const andere = e.note.zellen.find((x) => x !== z);
        schlag(hammerFuer(z.spur, andere ? andere.spur : -1), z.spur, e.note.r - S.s + Math.min(0.5, e.note.L / 2));
        state.schwingt[z.spur] = state.zeit;
        funkenSpruehen(z.spur, e.note.r - S.s + 0.5, e.note.zellen.length > 1 ? 14 : 10);
        state.punkte = S.punkte;
        shell.setCount(S.punkte);
      } else if (e.art === "halt") {
        state.punkte = S.punkte;
        shell.setCount(S.punkte);
      } else if (e.art === "voll") {
        const note = e.note;
        funkenSpruehen(note.zellen[0].spur, note.r + note.L - S.s - 0.3, 16, true);
      } else if (e.art === "fehl") {
        const offen = e.note.zellen.find((x) => !x.ok) || e.note.zellen[0];
        ton("hackbrett.fehl", { note: offen.midi, laut: 0.9 }, 0);
        state.rot = e.spur;
        state.schwingt[e.spur] = state.zeit;
        schlag(hammerFuer(e.spur), e.spur, clamp(e.note.r - S.s + 0.5, 0.2, K.SICHT - 0.5));
        state.stoss = state.zeit;
        kids()?.vibrate?.([30, 40, 60]);
        ende(nurBild);
      } else if (e.art === "verpasst") {
        const offen = e.note.zellen.find((x) => !x.ok) || e.note.zellen[0];
        ton("hackbrett.fehl", { note: offen.midi, laut: 0.75 }, 0);
        state.verpasst = { note: e.note, t0: state.zeit };
        state.zurueck = S.s - (e.note.r - 0.15);
        kids()?.vibrate?.([30, 40, 60]);
        ende(nurBild);
      }
    }
  }

  // Ein Fehlgriff oder eine verpasste Note: Das Stück ist aus.
  function ende(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = S.grund || "verpasst";
    state.vorweg.clear();
    ton("hackbrett.aus", { laut: 0.7, verzoegerung: 0.3 }, 0);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Was die Aufzeichnung festhält (je Takt von 33 ms, acht Schritte):
  //   a  die Zeile der untersten offenen Note
  //   b  das Stück, in dem sie liegt
  //   c  die Anschläge in diesem Takt: je Chor eine Ziffer zur Basis 9 – 0
  //      keiner, 1 bis 8 im wievielten Schritt (Chor 0 ×1, 1 ×9, 2 ×81,
  //      3 ×729) –, dazu der Schritt, in dem die lange Note losgelassen
  //      wurde (×6561); das Ganze mal 8, und 4 dazu, sobald das Stück aus ist.
  // Die Anschläge stehen in c, weil geist.js c nie mittelt (a und b gleiten
  // zwischen zwei Proben).
  function probeSchreiben() {
    const S = state.S;
    const f = state.fenster;
    const note = S.W.noten[S.offen];
    const code = f.wann[0] + f.wann[1] * 9 + f.wann[2] * 81 + f.wann[3] * 729 + f.los * 6561;
    state.probe = { a: note ? note.r : 0, b: note ? note.st : 0, c: code * 8 + (S.aus ? 4 : 0) };
    state.fenster = { wann: [0, 0, 0, 0], los: 0 };
    gegner?.takt(state.punkte, state.probe);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 200);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const naechst = (S.tick + 1) * K.TAKT_MS;
      const j = (S.tick % K.EIN) + 1;
      const drueck = state.autopilot ? kern.pilot(S) : [];
      const wer = new Map();
      let los = false;
      // Die Tipps, deren Zeit da ist – jeder Chor höchstens einmal je Takt der
      // Aufzeichnung (33 ms); ein zweiter so knapp danach verfällt.
      for (let i = 0; i < state.tipps.length; i += 1) {
        const tp = state.tipps[i];
        if (tp.t > naechst + 1e-6) continue;
        state.tipps.splice(i, 1);
        i -= 1;
        if (tp.zelle) state.vorweg.delete(tp.zelle);
        if (tp.los) {
          if (S.halten && tp.wer === state.halter && !state.fenster.los && !los) los = true;
          continue;
        }
        if (!drueck.includes(tp.spur) && !state.fenster.wann[tp.spur]) {
          drueck.push(tp.spur);
          wer.set(tp.spur, tp.wer);
        }
      }
      for (const spur of drueck) state.fenster.wann[spur] = j;
      if (los) state.fenster.los = j;
      const vorher = S.halten;
      kern.schritt(S, drueck, los);
      if (S.halten && S.halten !== vorher) state.halter = wer.get(S.halten.spur) ?? null;
      ereignisse(S);
      if (S.aus) {
        // Der Takt der Aufzeichnung wird noch voll: Dort steht das Ende.
        while (S.tick % K.EIN) { S.tick += 1; S.ms = S.tick * K.TAKT_MS; }
        probeSchreiben();
        break;
      }
      if (S.tick % K.EIN === 0) probeSchreiben();
    }
    if (S.aus) { state.rest = 0; state.tipps.length = 0; }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende läuft die Uhr weiter: So sieht man es beim Zuschauen so
    // lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.ms += dt * 1000;
    tremolo();
    nebenbei(dt);
    stimmen();
  }

  // Die lange Note klingt, solange sie gehalten wird: ein Tremolo, wie es die
  // Spieler auf dem Hackbrett machen – beide Schlegel abwechselnd.
  function tremolo() {
    const S = state.S;
    const h = S?.halten;
    if (!h || state.endet || (state.phase !== "spiel" && state.phase !== "zuschauen")) { state.tremolo = 0; return; }
    if (!state.tremolo) state.tremolo = state.zeit + 0.11;
    const z = h.note.zellen[0];
    while (state.tremolo <= state.zeit + 0.05) {
      const warte = Math.max(0, state.tremolo - state.zeit);
      saite(z.midi, 0.3, warte);
      state.tremolo += 0.095;
      state.wirbel += 1;
      schlag(state.wirbel % 2, z.spur, h.note.r - S.s + 0.5);
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    // Tipps aus der Zeit des Bildes in die Spielzeit: Ein Tipp kam zwischen
    // dem letzten Bild und diesem – so weit nach dem letzten Stand der Uhr.
    if (state.phase === "spiel" && state.S && !state.endet) {
      for (const tp of state.tipps) {
        if (tp.stempel === undefined) continue;
        tp.t = state.S.ms + state.rest + clamp(tp.stempel - letzterStempel, 0, dt * 1000);
        delete tp.stempel;
      }
    }
    letzterStempel = now;
    takt(dt);
    zeichnen();
  }

  // Was nur das Bild bewegt: Funken, Blitze, Staub im Lampenlicht, Schlegel.
  function nebenbei(dt) {
    const t = state.zeit;
    const zug = Math.exp(-3.2 * dt);
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      if (t - f.t0 > f.leben) { state.funken.splice(i, 1); continue; }
      f.vx *= zug;
      f.vy = f.vy * zug + 30 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    for (let i = state.blitze.length - 1; i >= 0; i -= 1) if (t - state.blitze[i].t0 > 0.4) state.blitze.splice(i, 1);
    // Staub schwebt im Licht der Lampe.
    for (const s of state.staub) {
      s.x += (s.vx + Math.sin(t * 0.3 + s.ph) * 3) * dt;
      s.y += (s.vy + Math.cos(t * 0.23 + s.ph) * 2) * dt;
      if (s.x < -10) s.x += view.cssW + 20;
      if (s.x > view.cssW + 10) s.x -= view.cssW + 20;
      if (s.y < -10) s.y += view.cssH + 20;
      if (s.y > view.cssH + 10) s.y -= view.cssH + 20;
    }
    hammerFuehren(dt);
  }

  function funkenSpruehen(spur, h, n, voll = false) {
    if (!view.cssW) return;
    const x = xBei(spur, h);
    const y = yBei(h);
    const s = sk(h);
    const anzahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < anzahl; i += 1) {
      const w = Math.random() * TAU;
      const v = (60 + Math.random() * 170) * s * (voll ? 1.3 : 1);
      state.funken.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v * 0.7 - 40 * s, t0: state.zeit, leben: 0.3 + Math.random() * 0.35, gr: (3 + Math.random() * 4) * s, weiss: Math.random() < 0.35 });
    }
    if (state.funken.length > 220) state.funken.splice(0, state.funken.length - 220);
    state.blitze.push({ x, y, t0: state.zeit, gr: view.chor * s * (voll ? 1.7 : 1.2) });
    if (state.blitze.length > 10) state.blitze.shift();
  }

  // ---------------------------------------------------------------------------
  // Die Schlegel
  // ---------------------------------------------------------------------------
  // Zwei Schlegel, links und rechts. Sie schweben über der nächsten Note auf
  // ihrer Seite und schlagen zu, wenn sie angeschlagen wird.
  function hammerNeu(i) {
    return { i, x: 0, y: 0, lift: 0.7, t: -9, bereit: false };
  }

  function ruheOrt(i) {
    const h = -0.55;
    return { x: xBei(i ? 2.6 : 0.4, h), y: yBei(h), lift: 0.75 };
  }

  function schlag(i, spur, h) {
    const m = state.hammer[i];
    if (!m || !view.cssW) return;
    m.x = xBei(spur, h);
    m.y = yBei(h);
    m.lift = 0;
    m.t = state.zeit;
    m.bereit = true;
  }

  function hammerZiel(i) {
    const S = state.S;
    if (S && !state.endet && state.phase !== "ende") {
      const sAnz = sAnzeige();
      for (let k = S.offen; k < S.offen + 2 && k < S.W.noten.length; k += 1) {
        const note = S.W.noten[k];
        const h = note.r - sAnz + 0.5;
        if (h > 2.4) break;
        const offen = note.zellen.filter((z) => !z.ok);
        const andere = note.zellen.length > 1 ? note.zellen : null;
        const z = offen.find((x) => hammerFuer(x.spur, andere ? andere.find((y) => y !== x).spur : -1) === i);
        if (z) return { x: xBei(z.spur, h), y: yBei(h), lift: 0.55 };
        if (offen.length) break;
      }
    }
    return ruheOrt(i);
  }

  function hammerFuehren(dt) {
    if (!view.cssW) return;
    for (const m of state.hammer) {
      const z = hammerZiel(m.i);
      if (!m.bereit) { m.x = z.x; m.y = z.y; m.lift = z.lift; m.bereit = true; continue; }
      const seit = state.zeit - m.t;
      if (seit < 0.06) continue;
      const k = 1 - Math.exp(-dt * (seit < 0.2 ? 9 : 16));
      m.x = lerp(m.x, z.x, k);
      m.y = lerp(m.y, z.y, k);
      m.lift = lerp(m.lift, z.lift, 1 - Math.exp(-dt * 12));
    }
  }

  // ---------------------------------------------------------------------------
  // Die Fläche und die Perspektive
  // ---------------------------------------------------------------------------
  // Das Hackbrett liegt vor einem auf dem Tisch, leicht von oben gesehen. h
  // ist die Höhe über dem Steg in Zeilen (die Note der Zeile r steht bei
  // h = r − s), u quer in Chören (die vier Chöre bei −1.5, −0.5, 0.5, 1.5).
  // Was weiter weg ist, wird kleiner (TIEFE).
  const TIEFE = 0.1;
  const NAH = -1.55;                 // das vordere Ende des Hackbretts
  const FERN = K.SICHT + 1.25;       // das hintere
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, cx: 0, yS: 0, R: 100, chor: 80, hochkant: true, halb: 2.5 };

  function buildPlatz() {
    const platz = shell.el("div", "hbr-platz");
    feld = shell.el("div", "hbr-feld");
    canvas = document.createElement("canvas");
    canvas.className = "hbr-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let hintergrund = null;   // Tisch, Hackbrett, Saiten, Licht – vorgemalt
  const sprites = new Map();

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
    view.W = Math.round(cssW * dpr);
    view.H = Math.round(cssH * dpr);
    view.hochkant = cssH > cssW * 1.1;
    // Unten der Steg (dort, wo spätestens angeschlagen wird), darunter ein
    // Stück Brett und die Schlegel; oben muss die Note in SICHT Zeilen Höhe
    // noch ganz unter der Leiste der Bühne stehen.
    const unten = view.hochkant ? Math.max(96, cssH * 0.15) : Math.max(72, cssH * 0.14);
    view.yS = cssH - unten;
    const Ht = K.SICHT + 0.2;
    const oben = frei + 12;
    view.R = Math.max(40, (view.yS - oben) * (1 + TIEFE * Ht) / Ht);
    view.chor = Math.min(cssW * 0.92 / 4, view.R * 0.86);
    view.cx = cssW / 2;
    view.halb = view.hochkant ? Math.max(2.45, cssW / 2 / view.chor + 0.3) : clamp((cssW / 2 - 24) / view.chor, 2.45, 3.75);
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    hintergrund = null;
    sprites.clear();
    state.hammer.forEach((m) => { m.bereit = false; });
    if (!state.staub.length || state.staubFuer !== `${cssW}x${cssH}`) {
      state.staubFuer = `${cssW}x${cssH}`;
      const n = ruhig() ? 10 : 28;
      state.staub = Array.from({ length: n }, () => ({
        x: Math.random() * cssW, y: Math.random() * cssH, vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 4,
        ph: Math.random() * TAU, gr: 1.2 + Math.random() * 2.2,
      }));
    }
  }

  const sk = (h) => 1 / (1 + TIEFE * h);
  const yBei = (h) => view.yS - view.R * h * sk(h);
  const xU = (u, h) => view.cx + u * view.chor * sk(h);
  const xBei = (spur, h) => xU(spur - 1.5, h);
  const hBei = (y) => { const d = view.yS - y; return d / Math.max(1, view.R - TIEFE * d); };

  // Welchen Chor ein Finger bei (x, y) meint: die Spalte unter ihm – die
  // ganze Höhe zählt, auch unter dem Steg und neben dem Brett.
  function spurBei(x, y) {
    const h = clamp(hBei(y), NAH, FERN);
    return clamp(Math.floor((x - view.cx) / (view.chor * sk(h)) + 2), 0, 3);
  }

  // Wo die Bahn im Bild steht: zwischen zwei Schritten weitergerechnet, und
  // nach einer verpassten Note ein Stück zurück, damit man sie sieht.
  function sAnzeige() {
    const S = state.S;
    if (!S) return K.START;
    let s = S.s;
    if (!state.endet && (state.phase === "spiel" || state.phase === "zuschauen")) s += (state.rest / 1000) * kern.tempo(S.s);
    if (state.verpasst) {
      const k = clamp((state.zeit - state.verpasst.t0) / 0.35, 0, 1);
      s -= state.zurueck * (1 - (1 - k) * (1 - k));
    }
    return s;
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt
  // ---------------------------------------------------------------------------
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function rundesRechteck(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.arcTo(x + w, y, x + w, y + rr, rr);
    c.lineTo(x + w, y + h - rr);
    c.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    c.lineTo(x + rr, y + h);
    c.arcTo(x, y + h, x, y + h - rr, rr);
    c.lineTo(x, y + rr);
    c.arcTo(x, y, x + rr, y, rr);
    c.closePath();
  }

  // Ein weicher Lichtpunkt (Funken, Staub, Gegner).
  function leuchtpunkt(rgb, weich = false) {
    const key = `p${rgb.join(",")}${weich ? "w" : ""}`;
    let s = sprites.get(key);
    if (s) return s;
    s = leinwand(64, 64);
    const c = s.getContext("2d");
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (weich) {
      gr.addColorStop(0, rgba(rgb, 0.55));
      gr.addColorStop(0.4, rgba(rgb, 0.18));
      gr.addColorStop(1, rgba(rgb, 0));
    } else {
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.18, rgba(rgb, 0.95));
      gr.addColorStop(0.45, rgba(rgb, 0.3));
      gr.addColorStop(1, rgba(rgb, 0));
    }
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    sprites.set(key, s);
    return s;
  }

  // Eine leuchtende Saite: der Kern hell, rundherum das Glühen.
  const KAPSEL_W = 72;
  const KAPSEL_H = 168;
  const KAPSEL_RAND = 24;
  function kapsel(art) {
    let s = sprites.get(`k${art}`);
    if (s) return s;
    const farbe = art === "rot" ? ROT : art === "weiss" ? [255, 236, 190] : art === "matt" ? [190, 150, 90] : GOLD;
    const kernFarbe = art === "rot" ? [255, 210, 196] : art === "matt" ? [235, 214, 170] : HELL;
    s = leinwand(KAPSEL_W, KAPSEL_H);
    const c = s.getContext("2d");
    const x0 = KAPSEL_W / 2 - 15;
    const y0 = KAPSEL_RAND;
    const w = 30;
    const h = KAPSEL_H - 2 * KAPSEL_RAND;
    c.shadowColor = rgba(farbe, art === "matt" ? 0.5 : 0.95);
    c.shadowBlur = 20;
    c.fillStyle = rgba(farbe, art === "matt" ? 0.55 : 0.9);
    rundesRechteck(c, x0, y0, w, h, 14);
    c.fill();
    c.fill();
    c.shadowBlur = 0;
    const gr = c.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(0, rgba(farbe, 0.1));
    gr.addColorStop(0.5, rgba(kernFarbe, 1));
    gr.addColorStop(1, rgba(farbe, 0.1));
    c.fillStyle = gr;
    rundesRechteck(c, x0 + 3, y0 + 3, w - 6, h - 6, 11);
    c.fill();
    // Die drei Saiten des Chors, im Licht.
    c.strokeStyle = "rgba(255,255,255,0.85)";
    c.lineWidth = 1.4;
    for (const dx of [-6, 0, 6]) {
      c.beginPath();
      c.moveTo(KAPSEL_W / 2 + dx, y0 + 8);
      c.lineTo(KAPSEL_W / 2 + dx, y0 + h - 8);
      c.stroke();
    }
    sprites.set(`k${art}`, s);
    return s;
  }

  // Das Licht in einer Spalte, vom Steg hinauf (gedrückt; rot beim Fehlgriff).
  function spaltenLicht(rot) {
    const key = rot ? "sr" : "sg";
    let s = sprites.get(key);
    if (s) return s;
    s = leinwand(64, 256);
    const c = s.getContext("2d");
    const farbe = rot ? ROT : GOLD;
    const gr = c.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, rgba(farbe, 0.55));
    gr.addColorStop(0.35, rgba(farbe, 0.16));
    gr.addColorStop(1, rgba(farbe, 0));
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 256);
    const quer = c.createLinearGradient(0, 0, 64, 0);
    quer.addColorStop(0, "rgba(0,0,0,1)");
    quer.addColorStop(0.25, "rgba(0,0,0,0)");
    quer.addColorStop(0.75, "rgba(0,0,0,0)");
    quer.addColorStop(1, "rgba(0,0,0,1)");
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = quer;
    c.fillRect(0, 0, 64, 256);
    sprites.set(key, s);
    return s;
  }

  // Ein Stern aus Licht, wo der Schlegel trifft.
  function blitzSprite() {
    let s = sprites.get("blitz");
    if (s) return s;
    s = leinwand(128, 128);
    const c = s.getContext("2d");
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,250,230,0.95)");
    gr.addColorStop(0.15, "rgba(255,214,140,0.6)");
    gr.addColorStop(0.5, "rgba(255,170,80,0.12)");
    gr.addColorStop(1, "rgba(255,150,60,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i += 1) {
      c.save();
      c.translate(64, 64);
      c.rotate(i * Math.PI / 4);
      const st = c.createLinearGradient(-64, 0, 64, 0);
      st.addColorStop(0, "rgba(255,220,160,0)");
      st.addColorStop(0.5, `rgba(255,240,210,${i % 2 ? 0.35 : 0.6})`);
      st.addColorStop(1, "rgba(255,220,160,0)");
      c.fillStyle = st;
      c.fillRect(-64, -1.5, 128, 3);
      c.restore();
    }
    sprites.set("blitz", s);
    return s;
  }

  // Das Schild mit dem Stück, das gerade beginnt.
  function titelSchild(st) {
    const key = `t${st}`;
    let s = sprites.get(key);
    if (s) return s;
    const stueck = STUECKE[st];
    const dpr = view.dpr;
    const mess = leinwand(10, 10).getContext("2d");
    const schrift1 = `italic 600 ${15 * dpr}px Georgia, "Times New Roman", serif`;
    const schrift2 = `500 ${11 * dpr}px Georgia, "Times New Roman", serif`;
    mess.font = schrift1;
    const w1 = mess.measureText(stueck.titel).width;
    mess.font = schrift2;
    const zeile2 = `${stueck.von} · ${stueck.jahr}`;
    const w2 = mess.measureText(zeile2).width;
    const w = Math.ceil(Math.max(w1, w2) + 34 * dpr);
    const h = Math.ceil(46 * dpr);
    s = leinwand(w, h);
    const c = s.getContext("2d");
    c.fillStyle = "rgba(26,15,8,0.82)";
    rundesRechteck(c, 1 * dpr, 1 * dpr, w - 2 * dpr, h - 2 * dpr, 10 * dpr);
    c.fill();
    c.strokeStyle = "rgba(226,184,104,0.75)";
    c.lineWidth = 1.2 * dpr;
    c.stroke();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = schrift1;
    c.fillStyle = "#f4dfb0";
    c.fillText(stueck.titel, w / 2, h * 0.38);
    c.font = schrift2;
    c.fillStyle = "rgba(232,206,160,0.75)";
    c.fillText(zeile2, w / 2, h * 0.72);
    sprites.set(key, s);
    return s;
  }

  // Der Rand des Hackbretts (in Chören) bei Höhe h: hinten etwas schmaler –
  // die Trapezform.
  const randBei = (h) => view.halb * lerp(1, 0.9, (h - NAH) / (FERN - NAH));

  function trapez(c, h0, h1, innen) {
    const a = randBei(h0) - innen;
    const b = randBei(h1) - innen;
    c.beginPath();
    c.moveTo(xU(-a, h0), yBei(h0));
    c.lineTo(xU(a, h0), yBei(h0));
    c.lineTo(xU(b, h1), yBei(h1));
    c.lineTo(xU(-b, h1), yBei(h1));
    c.closePath();
  }

  // Die Chöre: die vier, auf denen gespielt wird, und daneben weitere bis
  // zum Rahmen. Je Chor drei Saiten.
  function choere() {
    const liste = [];
    const rand = randBei(FERN) - 0.3;
    for (let u = -1.5; u <= 1.5; u += 1) liste.push({ u, spiel: true });
    for (let u = 2.5; u <= rand; u += 1) { liste.push({ u, spiel: false }); liste.push({ u: -u, spiel: false }); }
    return liste;
  }
  const SAITE_AB = -1.25;           // die Anhängestifte vorne
  const SAITE_BIS = K.SICHT + 0.95; // die Wirbel hinten
  const SAITEN = [-0.085, 0, 0.085];

  function hintergrundMalen() {
    const b = leinwand(view.W, view.H);
    const c = b.getContext("2d");
    const dpr = view.dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = view.cssW;
    const h = view.cssH;

    // Der Tisch: Nussbaum, dunkel, mit Maserung quer.
    let gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#160c06");
    gr.addColorStop(0.45, "#2a170b");
    gr.addColorStop(1, "#1c0f07");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.lineCap = "round";
    for (let i = 0; i < 150; i += 1) {
      const y0 = hash01(i * 3.1) * (h + 40) - 20;
      const amp = 2 + hash01(i * 5.7) * 9;
      const f = 0.004 + hash01(i * 7.3) * 0.012;
      const ph = hash01(i * 1.9) * TAU;
      const hell = hash01(i * 2.3) < 0.5;
      c.strokeStyle = hell ? `rgba(120,72,36,${0.05 + hash01(i * 4.1) * 0.08})` : `rgba(6,3,1,${0.08 + hash01(i * 4.1) * 0.12})`;
      c.lineWidth = 0.6 + hash01(i * 8.8) * 2.2;
      c.beginPath();
      for (let x = -10; x <= w + 10; x += 14) {
        const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph * 1.7) * amp * 0.35;
        if (x === -10) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }

    // Quer: was auf dem Tisch neben dem Hackbrett liegt.
    if (!view.hochkant) tischMalen(c);

    // Der Schatten des Hackbretts, dann der Rahmen aus Nussbaum.
    c.save();
    c.shadowColor = "rgba(0,0,0,0.7)";
    c.shadowBlur = 34;
    c.shadowOffsetY = 16;
    trapez(c, NAH, FERN, 0);
    c.fillStyle = "#3b2312";
    c.fill();
    c.restore();
    gr = c.createLinearGradient(0, yBei(FERN), 0, yBei(NAH));
    gr.addColorStop(0, "#4a2b15");
    gr.addColorStop(0.6, "#5e3719");
    gr.addColorStop(1, "#6e4220");
    trapez(c, NAH, FERN, 0);
    c.fillStyle = gr;
    c.fill();
    // Kante vorne im Licht.
    c.strokeStyle = "rgba(255,200,140,0.25)";
    c.lineWidth = 1.5;
    trapez(c, NAH, FERN, 0.02);
    c.stroke();

    // Die Einlage im Rahmen: helles Ahorn, gesäumt von dunklem Holz, dazu
    // kleine Rauten.
    const RAHMEN = 0.3;
    for (const [innen, farbe, breite] of [[0.1, "rgba(20,10,4,0.75)", 2.4], [0.12, "rgba(236,210,154,0.85)", 1.3], [0.2, "rgba(236,210,154,0.6)", 0.9], [0.215, "rgba(20,10,4,0.6)", 1.6]]) {
      c.strokeStyle = farbe;
      c.lineWidth = breite;
      trapez(c, NAH + innen * 0.9, FERN - innen * 0.9, innen);
      c.stroke();
    }
    c.fillStyle = "rgba(236,210,154,0.7)";
    for (let k = 0; k < 40; k += 1) {
      const hh = lerp(NAH + 0.2, FERN - 0.2, (k + 0.5) / 40);
      for (const seite of [-1, 1]) {
        const u = seite * (randBei(hh) - 0.16);
        const x = xU(u, hh);
        const y = yBei(hh);
        const r = 2.2 * sk(hh);
        c.beginPath();
        c.moveTo(x, y - r * 1.6);
        c.lineTo(x + r, y);
        c.lineTo(x, y + r * 1.6);
        c.lineTo(x - r, y);
        c.closePath();
        c.fill();
      }
    }

    // Der Resonanzboden: Fichte, mit der Maserung entlang der Saiten.
    const h0 = NAH + RAHMEN;
    const h1 = FERN - RAHMEN;
    gr = c.createLinearGradient(0, yBei(h1), 0, yBei(h0));
    gr.addColorStop(0, "#3a230f");
    gr.addColorStop(0.5, "#57361a");
    gr.addColorStop(1, "#68421f");
    trapez(c, h0, h1, RAHMEN);
    c.fillStyle = gr;
    c.fill();
    c.save();
    trapez(c, h0, h1, RAHMEN);
    c.clip();
    for (let i = 0; i < 120; i += 1) {
      const u = (hash01(i * 9.1) * 2 - 1) * (view.halb - RAHMEN);
      const dunkel = hash01(i * 2.7) < 0.7;
      c.strokeStyle = dunkel ? `rgba(28,14,4,${0.08 + hash01(i * 3.3) * 0.14})` : `rgba(214,150,80,${0.05 + hash01(i * 3.3) * 0.08})`;
      c.lineWidth = 0.5 + hash01(i * 6.1) * 1.4;
      c.beginPath();
      for (let k = 0; k <= 12; k += 1) {
        const hh = lerp(h0, h1, k / 12);
        const x = xU(u + Math.sin(k * 0.9 + i) * 0.012, hh);
        if (k === 0) c.moveTo(x, yBei(hh)); else c.lineTo(x, yBei(hh));
      }
      c.stroke();
    }
    // Die vier Spielchöre: ein Hauch heller, wo die Noten kommen.
    for (let spur = 0; spur < 4; spur += 1) {
      const u = spur - 1.5;
      c.fillStyle = "rgba(255,206,140,0.07)";
      c.beginPath();
      c.moveTo(xU(u - 0.34, 0), yBei(0));
      c.lineTo(xU(u + 0.34, 0), yBei(0));
      c.lineTo(xU(u + 0.34, SAITE_BIS), yBei(SAITE_BIS));
      c.lineTo(xU(u - 0.34, SAITE_BIS), yBei(SAITE_BIS));
      c.closePath();
      c.fill();
    }
    c.restore();

    // Die Rosetten: geschnitzte Schalllöcher.
    const rosetten = view.hochkant ? [[0, K.SICHT * 0.6]] : [[0, K.SICHT * 0.6], [-(view.halb - 0.75), K.SICHT * 0.42], [view.halb - 0.75, K.SICHT * 0.42]];
    for (const [u, hh] of rosetten) rosetteMalen(c, xU(u, hh), yBei(hh), 0.27 * view.chor * sk(hh));

    // Die Saiten: zuerst ihre Schatten auf dem Boden, dann der Stahl (die
    // tiefen Chöre aussen links aus Messing).
    const alle = choere();
    const linie = (u, ha, hb) => { c.beginPath(); c.moveTo(xU(u, ha), yBei(ha)); c.lineTo(xU(u, hb), yBei(hb)); };
    for (const ch of alle) {
      for (const d of SAITEN) {
        c.strokeStyle = "rgba(30,14,4,0.42)";
        c.lineWidth = 1.6;
        c.save();
        c.translate(1.6, 2.4);
        linie(ch.u + d, SAITE_AB, SAITE_BIS);
        c.stroke();
        c.restore();
      }
    }
    // Die Stege – vorne der, an dem angeschlagen wird, hinten der zweite.
    stegMalen(c, 0, 0.14, view.halb - RAHMEN - 0.05);
    stegMalen(c, K.SICHT + 0.6, 0.1, randBei(K.SICHT + 0.6) - RAHMEN - 0.05);
    for (const ch of alle) {
      const messing = !ch.spiel && ch.u < 0;
      for (const d of SAITEN) {
        gr = c.createLinearGradient(0, yBei(SAITE_BIS), 0, yBei(SAITE_AB));
        if (messing) {
          gr.addColorStop(0, "rgba(150,110,56,0.5)");
          gr.addColorStop(1, "rgba(220,176,100,0.6)");
        } else {
          gr.addColorStop(0, ch.spiel ? "rgba(176,182,190,0.9)" : "rgba(120,124,130,0.45)");
          gr.addColorStop(1, ch.spiel ? "rgba(240,244,250,1)" : "rgba(170,176,184,0.55)");
        }
        c.strokeStyle = gr;
        c.lineWidth = ch.spiel ? 1.25 : 1;
        linie(ch.u + d, SAITE_AB, SAITE_BIS);
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.35)";
        c.lineWidth = 0.45;
        linie(ch.u + d - 0.004, SAITE_AB, SAITE_BIS);
        c.stroke();
      }
    }
    // Vorne die Anhängestifte, hinten die Wirbel aus Messing.
    for (const ch of alle) {
      for (const d of SAITEN) {
        stift(c, xU(ch.u + d, SAITE_AB), yBei(SAITE_AB), 1.7 * sk(SAITE_AB), "#cfd3d8");
        stift(c, xU(ch.u + d, SAITE_BIS), yBei(SAITE_BIS) - 1.5 * sk(SAITE_BIS), 3 * sk(SAITE_BIS), "#d9b061", true);
      }
    }

    // Das Licht der Lampe über dem Tisch, und die Ecken im Dunkeln.
    c.globalCompositeOperation = "lighter";
    const lx = view.cx;
    const ly = yBei(K.SICHT * 0.5);
    const rl = Math.max(w, h) * 0.75;
    gr = c.createRadialGradient(lx, ly, 0, lx, ly, rl);
    gr.addColorStop(0, "rgba(255,170,90,0.22)");
    gr.addColorStop(0.45, "rgba(255,140,60,0.08)");
    gr.addColorStop(1, "rgba(255,140,60,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "source-over";
    gr = c.createRadialGradient(lx, ly, Math.min(w, h) * 0.3, lx, ly, Math.max(w, h) * 0.85);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,0.6)");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    return b;
  }

  function stift(c, x, y, r, farbe, wirbel = false) {
    c.fillStyle = "rgba(10,5,2,0.5)";
    c.beginPath();
    c.arc(x + r * 0.6, y + r * 0.8, r, 0, TAU);
    c.fill();
    c.fillStyle = farbe;
    if (wirbel) {
      c.fillRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      c.fillStyle = "rgba(255,246,220,0.7)";
      c.fillRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 0.45);
    } else {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.7)";
      c.beginPath();
      c.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU);
      c.fill();
    }
  }

  // Ein Steg quer über die Saiten: dunkles Holz, oben eine Kappe aus Bein.
  function stegMalen(c, hh, dicke, halb) {
    const yo = yBei(hh);
    const yu = yBei(hh - dicke);
    const s = sk(hh);
    c.fillStyle = "rgba(20,10,3,0.45)";
    c.beginPath();
    c.moveTo(xU(-halb, hh) + 2, yo + 4);
    c.lineTo(xU(halb, hh) + 6, yo + 4);
    c.lineTo(xU(halb, hh - dicke * 2.2) + 6, yBei(hh - dicke * 2.2) + 6);
    c.lineTo(xU(-halb, hh - dicke * 2.2) + 2, yBei(hh - dicke * 2.2) + 6);
    c.closePath();
    c.fill();
    const gr = c.createLinearGradient(0, yo - 4 * s, 0, yu);
    gr.addColorStop(0, "#f3e8cc");
    gr.addColorStop(0.28, "#d9c79f");
    gr.addColorStop(0.35, "#5a3417");
    gr.addColorStop(1, "#2f1a0a");
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(xU(-halb, hh), yo - 4 * s);
    c.lineTo(xU(halb, hh), yo - 4 * s);
    c.lineTo(xU(halb, hh - dicke), yu);
    c.lineTo(xU(-halb, hh - dicke), yu);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(255,250,235,0.6)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(xU(-halb, hh), yo - 4 * s);
    c.lineTo(xU(halb, hh), yo - 4 * s);
    c.stroke();
  }

  // Eine Rosette: ein geschnitztes Schallloch mit Ring und Stern.
  function rosetteMalen(c, x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(1, 0.78);
    let gr = c.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, "#1b0d05");
    gr.addColorStop(0.8, "#24120a");
    gr.addColorStop(1, "#3a2210");
    c.fillStyle = gr;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    // Das Schnitzwerk: Blätter im Kreis, ein Stern, ein Kranz.
    c.fillStyle = "#c79a58";
    for (let i = 0; i < 12; i += 1) {
      c.save();
      c.rotate(i * TAU / 12);
      c.beginPath();
      c.ellipse(0, -r * 0.55, r * 0.11, r * 0.32, 0, 0, TAU);
      c.fill();
      c.restore();
    }
    c.strokeStyle = "#d8ad68";
    c.lineWidth = Math.max(0.8, r * 0.04);
    for (let i = 0; i < 6; i += 1) {
      const a = i * TAU / 6;
      c.beginPath();
      c.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      c.lineTo(Math.cos(a + TAU / 3) * r * 0.82, Math.sin(a + TAU / 3) * r * 0.82);
      c.stroke();
    }
    c.fillStyle = "#e0b872";
    c.beginPath();
    c.arc(0, 0, r * 0.14, 0, TAU);
    c.fill();
    gr = c.createLinearGradient(-r, -r, r, r);
    gr.addColorStop(0, "#f2d08a");
    gr.addColorStop(0.5, "#a97a34");
    gr.addColorStop(1, "#f0cf8c");
    c.strokeStyle = gr;
    c.lineWidth = Math.max(1.5, r * 0.09);
    c.beginPath();
    c.arc(0, 0, r * 0.97, 0, TAU);
    c.stroke();
    c.strokeStyle = "rgba(236,210,154,0.8)";
    c.lineWidth = Math.max(0.8, r * 0.035);
    c.beginPath();
    c.arc(0, 0, r * 1.12, 0, TAU);
    c.stroke();
    c.restore();
  }

  // Quer liegt neben dem Hackbrett, was zur Stube gehört: links ein
  // Notenblatt, rechts die Schlegel-Tasche und der Stimmschlüssel.
  function tischMalen(c) {
    const links = xU(-view.halb, 0);
    const rechts = xU(view.halb, 0);
    const platzL = links;
    const platzR = view.cssW - rechts;
    if (platzL > 90) {
      const bw = Math.min(platzL * 0.72, 190);
      const bh = bw * 1.35;
      const x = platzL * 0.5;
      const y = view.cssH * 0.52;
      c.save();
      c.translate(x, y);
      c.rotate(-0.12);
      c.shadowColor = "rgba(0,0,0,0.55)";
      c.shadowBlur = 16;
      c.shadowOffsetY = 6;
      c.fillStyle = "#d9c9a2";
      c.fillRect(-bw / 2, -bh / 2, bw, bh);
      c.shadowBlur = 0;
      const gr = c.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      gr.addColorStop(0, "rgba(120,80,30,0.18)");
      gr.addColorStop(0.5, "rgba(255,255,255,0.05)");
      gr.addColorStop(1, "rgba(120,80,30,0.22)");
      c.fillStyle = gr;
      c.fillRect(-bw / 2, -bh / 2, bw, bh);
      c.strokeStyle = "rgba(60,40,20,0.55)";
      c.lineWidth = 0.7;
      const rand = bw * 0.1;
      for (let z = 0; z < 6; z += 1) {
        const y0 = -bh / 2 + bh * 0.12 + z * bh * 0.14;
        for (let l = 0; l < 5; l += 1) {
          c.beginPath();
          c.moveTo(-bw / 2 + rand, y0 + l * bh * 0.016);
          c.lineTo(bw / 2 - rand, y0 + l * bh * 0.016);
          c.stroke();
        }
        c.fillStyle = "rgba(40,26,12,0.7)";
        for (let k = 0; k < 9; k += 1) {
          const nx = -bw / 2 + rand * 1.6 + k * (bw - rand * 3) / 9;
          const ny = y0 + (Math.floor(hash01(z * 31 + k) * 9)) * bh * 0.008;
          c.beginPath();
          c.ellipse(nx, ny, bw * 0.017, bw * 0.012, -0.4, 0, TAU);
          c.fill();
          c.fillRect(nx + bw * 0.014, ny - bh * 0.05, 0.8, bh * 0.05);
        }
      }
      c.restore();
    }
    if (platzR > 90) {
      // Ein Paar Ersatzschlegel und der Stimmschlüssel.
      const x = rechts + platzR * 0.5;
      const y = view.cssH * 0.55;
      const lang = Math.min(platzR * 0.8, 170);
      for (const [dx, dy, wink] of [[-10, 0, -1.25], [12, 8, -1.32]]) {
        c.save();
        c.translate(x + dx, y + dy);
        c.rotate(wink);
        c.shadowColor = "rgba(0,0,0,0.55)";
        c.shadowBlur = 8;
        c.shadowOffsetY = 4;
        c.fillStyle = "#7a4c26";
        c.beginPath();
        c.moveTo(-lang / 2, -2.6);
        c.lineTo(lang / 2 - 10, -1.4);
        c.lineTo(lang / 2 - 10, 1.4);
        c.lineTo(-lang / 2, 2.6);
        c.closePath();
        c.fill();
        c.shadowBlur = 0;
        c.fillStyle = "#e3d2ae";
        c.beginPath();
        c.ellipse(lang / 2 - 8, 0, 7, 4.2, 0, 0, TAU);
        c.fill();
        c.strokeStyle = "rgba(255,220,170,0.4)";
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(-lang / 2, -1.6);
        c.lineTo(lang / 2 - 12, -0.8);
        c.stroke();
        c.restore();
      }
      c.save();
      c.translate(x + 6, y + lang * 0.55);
      c.rotate(0.5);
      c.shadowColor = "rgba(0,0,0,0.5)";
      c.shadowBlur = 8;
      c.shadowOffsetY = 3;
      c.fillStyle = "#b98a3e";
      c.fillRect(-26, -4, 52, 8);
      c.fillRect(-4, -4, 8, 30);
      c.shadowBlur = 0;
      c.fillStyle = "rgba(255,236,190,0.5)";
      c.fillRect(-26, -4, 52, 2);
      c.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  // Eine leuchtende Saite von Höhe ha bis hb auf Chor spur – oben und unten
  // die runden Enden der Vorlage, dazwischen gestreckt.
  function kapselZeichnen(bild, spur, ha, hb, breite = 0.82) {
    const hm = (ha + hb) / 2;
    const w = view.chor * breite * sk(hm);
    const yu = yBei(ha);
    const yo = yBei(hb);
    const x = xBei(spur, hm) - w / 2;
    const rand = w * KAPSEL_RAND / KAPSEL_W;
    const top = yo - rand;
    const hoch = yu - yo + 2 * rand;
    const kappe = w * (KAPSEL_H / 2) / KAPSEL_W;
    if (hoch <= kappe * 2) {
      g.drawImage(bild, x, top, w, hoch);
      return;
    }
    g.drawImage(bild, 0, 0, KAPSEL_W, KAPSEL_H / 2, x, top, w, kappe);
    g.drawImage(bild, 0, KAPSEL_H / 2 - 1, KAPSEL_W, 2, x, top + kappe, w, hoch - 2 * kappe);
    g.drawImage(bild, 0, KAPSEL_H / 2, KAPSEL_W, KAPSEL_H / 2, x, top + hoch - kappe, w, kappe);
  }

  function zeichneSpalten() {
    const t = state.zeit;
    g.globalCompositeOperation = "lighter";
    for (let spur = 0; spur < 4; spur += 1) {
      const rot = state.endet && state.rot === spur;
      const a = rot ? 0.75 + 0.25 * Math.sin(t * 14) : clamp(1 - (t - state.gedrueckt[spur]) / 0.22, 0, 1) * 0.8;
      if (a <= 0.01) continue;
      const bild = spaltenLicht(rot);
      const hb = 2.6;
      const w = view.chor * 0.98;
      const yo = yBei(hb);
      g.globalAlpha = a;
      g.drawImage(bild, xBei(spur, 0) - w / 2, yo, w, yBei(-0.4) - yo);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneNoten(sAnz) {
    const S = state.S;
    if (!S) return;
    const t = state.zeit;
    const W = S.W;
    // Von der ersten Note an, die noch zu sehen sein könnte.
    let i0 = S.offen;
    while (i0 > 0 && W.noten[i0 - 1].r + W.noten[i0 - 1].L > sAnz - 1.2) i0 -= 1;
    const erstLang = W.noten.find((n) => n.L > 1);
    const erstDoppel = W.noten.find((n) => n.zellen.length > 1);
    for (let i = i0; i < W.noten.length; i += 1) {
      const note = W.noten[i];
      const ha = note.r - sAnz;
      if (ha > K.SICHT + 0.05) break;
      const hb = ha + note.L;
      // Ein neues Stück kommt in Sicht: sein Schild.
      if (note.i === 0 && note.n > 0 && ha < K.SICHT - 0.4 && state.titel.st !== note.st && state.phase !== "bereit") state.titel = { st: note.st, t0: t };
      // Oben blenden die Noten ein, wie sie ins Licht kommen.
      const ein = clamp((K.SICHT + 0.05 - ha) / 0.45, 0, 1);
      const verpasst = state.verpasst?.note === note;
      if (note.zellen.length > 1 && !note.fertig) {
        // Ein Doppelgriff: ein Bogen zwischen den beiden Saiten.
        const [a, b] = note.zellen;
        const hm = ha + 0.5;
        g.globalAlpha = 0.7 * ein;
        g.strokeStyle = "rgba(255,214,140,0.85)";
        g.lineWidth = 2.2 * sk(hm);
        g.beginPath();
        const ya = yBei(hm);
        g.moveTo(xBei(a.spur, hm), ya);
        g.quadraticCurveTo((xBei(a.spur, hm) + xBei(b.spur, hm)) / 2, ya - view.R * 0.16 * sk(hm), xBei(b.spur, hm), ya);
        g.stroke();
        g.globalAlpha = 1;
      }
      for (const z of note.zellen) {
        const getroffen = state.getroffen.get(z);
        if (z.ok && getroffen !== undefined) {
          const alter = t - getroffen;
          // Die lange Note leuchtet weiter, solange sie gehalten wird.
          const haelt = S.halten?.note === note;
          if (note.L > 1 && (haelt || alter < 0.05)) {
            kapselZeichnen(kapsel("matt"), z.spur, ha + 0.06, hb - 0.06);
            const voll = haelt ? clamp(1 + (S.s - S.halten.s0), 1, note.L) : 1;
            g.globalCompositeOperation = "lighter";
            kapselZeichnen(kapsel("weiss"), z.spur, ha + 0.06, ha + voll - 0.06, 0.9);
            g.globalCompositeOperation = "source-over";
            continue;
          }
          const k = note.L > 1 ? 0.45 : 0.28;
          if (alter > k) continue;
          g.globalAlpha = 1 - alter / k;
          g.globalCompositeOperation = "lighter";
          kapselZeichnen(kapsel("weiss"), z.spur, ha + 0.06, hb - 0.06, 0.82 + alter * 1.4);
          g.globalCompositeOperation = "source-over";
          g.globalAlpha = 1;
          continue;
        }
        if (z.ok) continue;
        let bild = kapsel("gold");
        let alpha = ein;
        if (verpasst) {
          bild = kapsel("rot");
          alpha = 0.55 + 0.45 * Math.sin((t - state.verpasst.t0) * 16);
        }
        g.globalAlpha = clamp(alpha, 0, 1);
        kapselZeichnen(bild, z.spur, ha + 0.06, hb - 0.06);
        g.globalAlpha = 1;
      }
      // Vor dem ersten Tipp pulsiert die erste Note.
      if (state.phase === "bereit" && i === 0) {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 5);
        kapselZeichnen(kapsel("gold"), note.zellen[0].spur, ha - 0.1, hb + 0.1, 1);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
      // Wer neu ist, bekommt die erste lange Note und den ersten Doppelgriff
      // erklärt.
      if (state.neuling && !note.fertig && ein > 0.5) {
        if (note === erstLang) schild("halten", xBei(note.zellen[0].spur, ha + 0.6) + view.chor * 0.42 * sk(ha), yBei(ha + 0.6), ein);
        if (note === erstDoppel) schild("beide zugleich", (xBei(note.zellen[0].spur, ha + 0.5) + xBei(note.zellen[1].spur, ha + 0.5)) / 2, yBei(ha + 0.5) - view.R * 0.22 * sk(ha), ein);
      }
    }
  }

  function schild(text, x, y, alpha) {
    g.font = "600 12px system-ui, -apple-system, Segoe UI, sans-serif";
    const w = g.measureText(text).width + 14;
    const xl = clamp(x - w / 2, 4, view.cssW - w - 4);
    g.globalAlpha = alpha;
    g.fillStyle = "rgba(26,15,8,0.82)";
    rundesRechteck(g, xl, y - 11, w, 22, 11);
    g.fill();
    g.strokeStyle = "rgba(226,184,104,0.7)";
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = "#f4dfb0";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, xl + w / 2, y + 0.5);
    g.globalAlpha = 1;
  }

  // Die angeschlagenen Saiten schwingen – eine stehende Welle zwischen
  // Anhängestift und Wirbel, die abklingt.
  function zeichneSchwingen() {
    const t = state.zeit;
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (let spur = 0; spur < 4; spur += 1) {
      const a = t - state.schwingt[spur];
      if (a > 0.9 || a < 0) continue;
      const rot = state.rot === spur && state.endet;
      const huelle = Math.exp(-a / (rot ? 0.35 : 0.22));
      const amp = (ruhig() ? 1.2 : 3.2) * huelle;
      const farbe = rot ? ROT : HELL;
      for (const [d, k] of SAITEN.map((x, j) => [x, j])) {
        for (const [breite, alpha] of [[4.5, 0.12], [1.4, 0.7]]) {
          g.strokeStyle = rgba(farbe, alpha * huelle);
          g.lineWidth = breite;
          g.beginPath();
          for (let n = 0; n <= 18; n += 1) {
            const q = n / 18;
            const hh = lerp(SAITE_AB, SAITE_BIS, q);
            const aus = amp * sk(hh) * Math.sin(Math.PI * q) * Math.sin(a * TAU * (13 + k * 1.7) + k * 2.1);
            const x = xBei(spur, hh) + (d * view.chor) * sk(hh) + aus;
            if (n === 0) g.moveTo(x, yBei(hh)); else g.lineTo(x, yBei(hh));
          }
          g.stroke();
        }
      }
    }
    g.globalCompositeOperation = "source-over";
  }

  function zeichneFunken() {
    const t = state.zeit;
    g.globalCompositeOperation = "lighter";
    const blitz = blitzSprite();
    for (const b of state.blitze) {
      const a = (t - b.t0) / 0.4;
      const d = b.gr * (0.6 + a * 0.9);
      g.globalAlpha = (1 - a) * (1 - a);
      g.drawImage(blitz, b.x - d / 2, b.y - d / 2, d, d);
    }
    const gold = leuchtpunkt(GOLD);
    const hell = leuchtpunkt(HELL);
    for (const f of state.funken) {
      const a = (t - f.t0) / f.leben;
      g.globalAlpha = 1 - a;
      const d = f.gr * (1.4 - a * 0.6) * 2;
      g.drawImage(f.weiss ? hell : gold, f.x - d / 2, f.y - d / 2, d, d);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneStaub() {
    const t = state.zeit;
    const bild = leuchtpunkt([255, 214, 160], true);
    g.globalCompositeOperation = "lighter";
    for (const s of state.staub) {
      g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 0.8 + s.ph);
      const d = s.gr * 5;
      g.drawImage(bild, s.x - d / 2, s.y - d / 2, d, d);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Ein Schlegel: der Stiel aus der Hand unten, vorne der Kopf mit Filz.
  // Der Schatten liegt auf dem Brett und trifft den Kopf, wenn er anschlägt.
  function zeichneSchlegel() {
    for (const m of state.hammer) {
      if (!m.bereit) continue;
      const seite = m.i ? 1 : -1;
      const hx = view.cx + seite * view.chor * 2.3;
      const hy = view.cssH + view.chor * 0.5;
      const heben = m.lift * view.R * 0.3;
      const kx = m.x;
      const ky = m.y - heben;
      const sx = m.x + m.lift * view.chor * 0.12;
      const sy = m.y + m.lift * view.R * 0.1;
      for (const schatten of [true, false]) {
        const ax = schatten ? hx + 14 : hx;
        const ay = schatten ? hy + 10 : hy;
        const bx = schatten ? sx : kx;
        const by = schatten ? sy : ky;
        const wink = Math.atan2(by - ay, bx - ax);
        const nx = -Math.sin(wink);
        const ny = Math.cos(wink);
        g.fillStyle = schatten ? "rgba(18,8,2,0.32)" : "#6d4422";
        g.beginPath();
        g.moveTo(ax + nx * 4.5, ay + ny * 4.5);
        g.lineTo(bx + nx * 1.6, by + ny * 1.6);
        g.lineTo(bx - nx * 1.6, by - ny * 1.6);
        g.lineTo(ax - nx * 4.5, ay - ny * 4.5);
        g.closePath();
        g.fill();
        if (!schatten) {
          g.strokeStyle = "rgba(214,160,100,0.55)";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(ax + nx * 2.2, ay + ny * 2.2);
          g.lineTo(bx + nx * 0.6, by + ny * 0.6);
          g.stroke();
        }
        // Der Kopf: quer zum Stiel, aussen Filz.
        g.save();
        g.translate(bx, by);
        g.rotate(wink + Math.PI / 2);
        const kl = view.chor * 0.24;
        if (schatten) {
          g.fillStyle = "rgba(18,8,2,0.3)";
          g.beginPath();
          g.ellipse(0, 0, kl * 0.6, kl * 0.28, 0, 0, TAU);
          g.fill();
        } else {
          g.fillStyle = "#5a3519";
          g.beginPath();
          g.ellipse(0, 0, kl * 0.6, kl * 0.28, 0, 0, TAU);
          g.fill();
          g.fillStyle = "#e6d6b4";
          g.beginPath();
          g.ellipse(-kl * 0.05, -kl * 0.06, kl * 0.5, kl * 0.18, 0, 0, TAU);
          g.fill();
        }
        g.restore();
      }
    }
  }

  // Die Gegner: Lichter am linken Rand des Bretts, auf der Zeile, bei der sie
  // gerade spielen. Wer weiter ist, steht oben am Rand, wer zurück ist, unten.
  function zeichneGeister(sAnz) {
    if (!gegner || state.phase !== "spiel") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    const namen = [];
    const andere = orte.filter((o) => !o.ziel);
    andere.forEach((o, i) => {
      if (o.ziel) return;
      const a = Math.round(o.a) || 0;
      const c = Math.max(0, Math.round(o.c) || 0);
      const aus = Boolean(c & 4);
      const hh = clamp(a + 0.5 - sAnz, -0.7, K.SICHT - 0.2) + (i % 3) * 0.04;
      const x = xU(-2.12 - (i % 2) * 0.1, hh);
      const y = yBei(hh);
      const rgb = farbeRgb(o.farbe);
      const s = sk(hh);
      g.globalAlpha = o.blass * (aus ? 0.45 : 1);
      g.globalCompositeOperation = "lighter";
      const d = 22 * s;
      g.drawImage(leuchtpunkt(rgb, true), x - d, y - d, d * 2, d * 2);
      g.drawImage(leuchtpunkt(aus ? [160, 160, 160] : rgb), x - d * 0.35, y - d * 0.35, d * 0.7, d * 0.7);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      namen.push({ ...o, sx: x, sy: y - 12 * s });
    });
    return namen;
  }

  const farben = new Map();
  function farbeRgb(farbe) {
    let rgb = farben.get(farbe);
    if (rgb) return rgb;
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(farbe || ""));
    rgb = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [220, 220, 255];
    farben.set(farbe, rgb);
    return rgb;
  }

  // Das Schild des Stücks, das gerade beginnt – drei Sekunden lang, oben.
  function zeichneTitel() {
    const { st, t0 } = state.titel;
    if (st < 0) return;
    const a = state.zeit - t0;
    if (a > 3.2 || a < 0) return;
    const bild = titelSchild(st);
    const w = bild.width / view.dpr;
    const h = bild.height / view.dpr;
    const ein = a < 0.35 ? a / 0.35 : a > 2.7 ? (3.2 - a) / 0.5 : 1;
    g.globalAlpha = clamp(ein, 0, 1);
    const y = view.frei + 8 + (1 - ein) * -6;
    g.drawImage(bild, view.cx - w / 2, y, w, h);
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g) return;
    if (!hintergrund) hintergrund = hintergrundMalen();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(hintergrund, 0, 0);
    const dpr = view.dpr;
    let dx = 0;
    let dy = 0;
    const st = state.zeit - state.stoss;
    if (state.stoss && st < 0.35 && !ruhig()) {
      const k = Math.exp(-st / 0.09) * 5;
      dx = Math.sin(st * 90) * k;
      dy = Math.cos(st * 70) * k * 0.5;
    }
    g.setTransform(dpr, 0, 0, dpr, dx * dpr, dy * dpr);
    const sAnz = sAnzeige();
    zeichneSpalten();
    zeichneNoten(sAnz);
    zeichneSchwingen();
    zeichneFunken();
    zeichneSchlegel();
    zeichneStaub();
    const namen = zeichneGeister(sAnz);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    zeichneTitel();
    if (namen.length) {
      window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf mit seiner eigenen Saat: dieselben Noten auf
  // denselben Chören, und die Anschläge auf den Schritt genau wie damals –
  // der Kern rechnet alles andere Schritt für Schritt neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    state.titel = { st: 0, t0: state.zeit };
    zuschauer.los();
    kulissenAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && (S.tick + K.EIN) * K.TAKT_MS <= t + 1e-6 && n < 60) {
      const o = lauf.ort((S.tick + K.EIN) * K.TAKT_MS) || { a: 0, b: 0, c: 0 };
      const c = Math.max(0, Math.round(o.c) || 0);
      const code = Math.floor(c / 8);
      const wann = [code % 9, Math.floor(code / 9) % 9, Math.floor(code / 81) % 9, Math.floor(code / 729) % 9];
      const losJ = Math.floor(code / 6561) % 9;
      for (let j = 1; j <= K.EIN && !S.aus; j += 1) {
        const drueck = [];
        for (let spur = 0; spur < 4; spur += 1) if (wann[spur] === j) { drueck.push(spur); state.gedrueckt[spur] = state.zeit; }
        kern.schritt(S, drueck, losJ === j);
        ereignisse(S, true);
      }
      n += 1;
      // Damals war hier Schluss (c, Bit 4) – auch wenn der Kern es anders
      // sähe (eine sehr lange Aufzeichnung ist dünner).
      if (!S.aus && (c & 4)) {
        S.aus = true;
        S.grund = S.grund || "verpasst";
        ende(true);
      }
    }
    if (state.endet) S.ms = Math.max(S.ms, t);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Finger und Tasten
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.tipps.length = 0;
    state.titel = { st: 0, t0: state.zeit };
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    kids()?.vibrate?.(8);
  }

  // Trifft ein Anschlag auf Chor spur jetzt? Dann die Zelle – mit den
  // Tipps, die schon unterwegs sind, aber noch auf ihren Schritt warten.
  function vorhersage(spur) {
    const S = state.S;
    if (!S || S.aus) return null;
    for (let i = S.offen; i < S.W.noten.length; i += 1) {
      const note = S.W.noten[i];
      const offen = note.zellen.filter((z) => !z.ok && !state.vorweg.has(z));
      if (!offen.length) continue;
      if (note.r >= S.s + K.SICHT - 0.15) return null;
      return offen.find((z) => z.spur === spur) || null;
    }
    return null;
  }

  // Ein Anschlag auf Chor spur. stempel: die Zeit des Ereignisses
  // (performance.now); ohne ihn gilt er jetzt. wer: der Finger oder die
  // Taste – zum Loslassen der langen Note.
  function druecken(spur, stempel = null, wer = "?") {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (shell.live) return;
      losGehts();
      return;
    }
    if (state.endet || !state.S) return;
    state.gedrueckt[spur] = state.zeit;
    const tp = { spur, wer, t: Infinity };
    // Trifft er, klingt die Saite sofort – nicht erst mit dem nächsten Bild.
    const z = vorhersage(spur);
    if (z) {
      z.klang = true;
      state.vorweg.add(z);
      tp.zelle = z;
      saite(z.midi);
    }
    if (stempel === null) tp.t = state.S.ms + state.rest;
    else tp.stempel = stempel;
    state.tipps.push(tp);
  }

  function loslassen(wer, stempel = null) {
    if (state.phase !== "spiel" || state.endet || !state.S) return;
    const tp = { los: true, wer, t: Infinity };
    if (stempel === null) tp.t = state.S.ms + state.rest;
    else tp.stempel = stempel;
    state.tipps.push(tp);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    kulissenAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neuerPlan(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.tipps = [];
    state.vorweg = new Set();
    state.halter = null;
    state.fenster = { wann: [0, 0, 0, 0], los: 0 };
    state.probe = { a: 0, b: 0, c: 0 };
    state.getroffen = new Map();
    state.schwingt = [-9, -9, -9, -9];
    state.rot = -1;
    state.gedrueckt = [-9, -9, -9, -9];
    state.funken = [];
    state.blitze = [];
    state.hammer = [hammerNeu(0), hammerNeu(1)];
    state.tremolo = 0;
    state.wirbel = 0;
    state.verpasst = null;
    state.zurueck = 0;
    state.titel = { st: -1, t0: -9 };
    state.stoss = 0;
    state.geister = new Map();
    state.neuling = !(Number(store.read()?.runs) >= 3);
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt hbr-prompt", "Schlag die leuchtende Saite an – immer die unterste, bevor sie über den Steg rutscht. Eine falsche Saite, und das Stück ist aus. Lange Noten halten, Doppelgriffe mit zwei Fingern. Am Rechner D F J K.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    letzterStempel = last;
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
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
    fehlgriff: "Falsche Saite angeschlagen",
    verpasst: "Eine Note verpasst",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulissenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const note = S.W.noten[Math.min(S.offen, S.W.noten.length - 1)];
    const sekunden = `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`;
    shell.showResult({
      label: "Deine Noten",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", note ? STUECKE[note.st].titel : "", sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Hackbrett",
    area: "geschwindigkeit",
    accent: "#E8B04B",
    accentDark: "#8a5a1c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "dulcimer", fassung: "h1", zufall, einheit: "Noten", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "dulcimer", host, art: "tempo", fassung: "h1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Finger irgendwo im Bild: Er meint den Chor, in dessen Spalte er
  // liegt – die ganze Höhe zählt. Mehrere Finger zugleich gehen.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    druecken(spurBei(event.clientX - r.left, event.clientY - r.top), event.timeStamp, `p${event.pointerId}`);
  });
  const fingerWeg = (event) => loslassen(`p${event.pointerId}`, event.timeStamp);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);

  // Am Rechner: D F J K (oder 1 2 3 4) – gedrückt halten für lange Noten.
  const TASTE = { d: 0, D: 0, f: 1, F: 1, j: 2, J: 2, k: 3, K: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
  document.addEventListener("keydown", (event) => {
    const spur = TASTE[event.key];
    if (spur === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken(spur, event.timeStamp, `t${spur}`);
  });
  document.addEventListener("keyup", (event) => {
    const spur = TASTE[event.key];
    if (spur === undefined) return;
    loslassen(`t${spur}`, event.timeStamp);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Noten als Text: je Note Chor und Ton (zwei beim Doppelgriff), lange
  // mit ihrer Länge – für die Prüfung «derselbe Lauf».
  function kursText(n = 30) {
    return kern.notenText(state.S.W, n);
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappHackbrett = {
    K, kern, state, view, takt, zeichnen, losGehts, druecken, loslassen, spurBei, kursText,
    X: (spur, h) => xBei(spur, h), Y: (h) => yBei(h),
    // Der eingebaute Pilot spielt (true) oder die Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
