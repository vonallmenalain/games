/*
 * glockenturm.js – Glockenturm (bis zum 30. November 2026: Glockenstuhl).
 * ---------------------------------------------------------------------------
 * Heiliger Abend, das Innere eines sehr hohen Kirchturms. Etage über Etage
 * hängen Glocken im hölzernen Glockenstuhl, und jede schwingt in ihrem
 * eigenen Takt. Von jeder hängt ein Seil herab, unten der farbige Wollgriff –
 * und der hebt und senkt sich mit der schwingenden Glocke. An einem Griff
 * hängt der Glöcknerjunge und fährt mit auf und ab.
 *
 * Eine Regel: Ein Tipp – er lässt los und springt zum nächsten Seil, das
 * immer höher hängt, mal links, mal rechts. Der Sprung nimmt die
 * Geschwindigkeit des Seils mit: Wer loslässt, während es hochzieht, fliegt
 * höher; wer loslässt, während es fällt, weniger hoch. Drüben greift er von
 * selbst zu, wenn seine Hände das Seil erreichen – aber nur der Wollgriff
 * hält. Darüber ist das Seil vereist, darunter ist nichts. Die Mitte des
 * Griffs ist «Perfekt».
 *
 * Das Können: zwei Bewegungen zugleich lesen – das eigene Seil (wann zieht
 * es hoch?) und den Griff drüben (wo ist er, wenn ich ankomme?).
 *
 * Warten ist erlaubt, aber nicht lange: Sobald er an einem Seil hängt,
 * schwingt dessen Glocke aus, und wer zu lange hängt, dem werden die Hände
 * kalt – er rutscht ab. Ein Ring aus Reif um die Hände sagt es an.
 *
 * Jedes gegriffene Seil schlägt seine Glocke an, und die Glocken sind so
 * gestimmt, dass sauberes Klettern «Stille Nacht» spielt (Franz Xaver Gruber,
 * 1818). Wer mehrmals in Folge perfekt greift, hört das volle Geläut.
 *
 * Gebaut wird der Turm aus dem Zufall (zufall.js): ohne Turnier jedes Mal
 * anders, im Turnier für alle im selben Versuch gleich. Er ist immer zu
 * schaffen, weil zuerst der Weg entsteht und dann die Seile um ihn herum
 * (seilNeu): Seil um Seil, wann er loslässt, und wie das nächste Seil
 * schwingen muss, damit sein Griff genau dann dort ist, wo er ankommt. Wer
 * bis zu e (luft) früher oder später loslässt, greift noch. Hinter dem
 * Fenster kommt keines mehr, bevor die Hände kalt sind – wer zu lange
 * wartet, ist draussen.
 *
 * Ab dem Einstieg fliegt manchmal eine Taube (oben eine Eule) quer durch
 * den Turm: Sie sitzt erst auf dem Sims, flattert, dann fliegt sie. Wer in
 * ihre Bahn springt, erschrickt und fällt. Sie ist so gelegt, dass der Weg
 * frei ist – nur wer zu früh springt, trifft sie.
 *
 * Alles hängt nur an der Saat und an der Spielzeit seit dem Start
 * (state.uhr): Wo ein Griff ist, ist eine Formel (seilY). Ein Tipp gilt zu
 * seiner Zeit, nicht erst im nächsten Bild (tippen, voraus).
 *
 * Das Bild: Die Mauer des Turms, die Aussicht durch die Schallöffnungen, die
 * Balken, Räder und Glocken sind einmal gemalt und werden nur noch
 * aufgelegt – auf dem iPhone rastert der Prozessor jede gemalte Fläche. Je
 * Bild kommen die Seile, der Junge, die Vögel und der Schnee dazu.
 *
 * Die Gegner (geist.js) klettern als Glöckner aus Licht mit, und die besten
 * Läufe lassen sich anschauen (?zuschauen=): im selben Turm, gebaut mit
 * derselben Saat, die Glocken zur Zeit der Aufzeichnung.
 *
 * x zählt nach rechts (die Mitte des Turms ist 0), y nach oben; der Griff
 * des ersten Seils hängt bei 0. Eine Einheit ist gut vier Zentimeter.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "glockenturm") return;

  const host = document.querySelector("#gt-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall. Nur der Weg, die Seile und die Vögel ziehen daraus. Schnee,
  // Funken und welche Fenster leuchten hängen an Math.random oder an festen
  // Zahlen.
  const zufall = window.LernappZufall?.fuer?.("bellTower") || {
    neu() {},
    zahl: () => Math.random(),
  };

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const XS = 56;                   // die Seile hängen bei ±XS …
  const XJ = 8;                    // … und so viel daneben
  const VX = 240;                  // so schnell fliegt er quer
  const SCHWERE = 560;             // so stark zieht es ihn hinunter
  const V0 = 262;                  // so kräftig stösst er sich nach oben ab
  const BOY_H = 34;                // von den Händen bis zu den Schuhen
  const MITTE = 15;                // dort ist sein Leib (unter den Händen)
  const LEIB = 11;                 // so dick ist er für die Vögel
  const PERFEKT = 2.4;             // so nah an der Mitte des Griffs ist «Perfekt»
  const KNAPP_ANTEIL = 0.74;       // darüber hinaus (vom halben Griff): «Knapp!»
  const SETTLE = 0.12;             // so lange braucht er, bis er nach dem Greifen fest hängt
  const L_SEIL = 96;               // vom Griff hinauf bis zur Achse der Glocke
  const RAD = 22;                  // das Rad an der Achse, an dem das Seil hängt
  const WAND = 120;                // die Innenseite der Turmmauer
  const MAUER = 18;                // so dick ist sie
  const BODEN_Y = -84;             // der Boden der Glockenstube
  const STURZ_MS = 1350;
  // Die Schwierigkeit nach dem Einstieg: alles mit dem Seil k.
  //
  // Im Einstieg (bis EINSTIEG) schwingen alle Glocken im Gleichtakt: derselbe
  // Takt, dieselbe Phase – alle Griffe heben und senken sich zusammen, und
  // der beste Moment zum Loslassen ist jedes Mal derselbe (wenn sein Seil
  // hochzieht). So lässt sich der Takt lesen. Danach geraten sie bis
  // SYNC_ENDE allmählich gegeneinander (VERSATZ wächst), erst dann gilt der
  // freie Bau mit gewünschtem Fenster (luftBei).
  const EINSTIEG = 9;
  const SYNC_ENDE = 16;
  const WEG = 13;                  // Seile, nach denen gut sechs Zehntel des Zuwachses da sind
  const T0 = 1.95;                 // Takt der Glocken im Einstieg (Sekunden je Schwung hin und her)
  const T1 = 2.05;
  const T_MIN = 1.05;
  const A0 = 22;                   // so weit hebt und senkt sich ein Griff
  const A1 = 30;
  const G0 = 12;                   // der halbe Griff
  const G_EIN = 10;                // … am Ende des Einstiegs
  const G1 = 7;
  const E_SYNC = 0.22;             // die Luft (Sekunden) im Einstieg mindestens …
  const E0 = 0.14;                 // … ab SYNC_ENDE …
  const E_MIN = 0.032;             // … nie weniger …
  const E_WEG = 8;                 // … und nach so vielen Seilen mehr gut ein Drittel davon
  const R0 = 1.5;                  // so lange nach dem Fenster halten die Hände noch
  const R1 = 0.3;
  const R_MIN = 0.18;
  const TAU0 = 4.6;                // so rasch schwingt eine Glocke aus, an der er hängt
  const TAU1 = 1.6;
  const DY_MIN = 44;               // so viel höher hängt das nächste Seil mindestens …
  const DY_MAX = 86;               // … höchstens …
  const DY_Z = 62;                 // … und am liebsten
  // Die Vögel: erst nach dem Einstieg, mit der Zeit öfter.
  const VOGEL_AB = 14;
  const VOGEL_R = 7;
  const EULE_AB = 35;
  // Woran es endet – in der Aufzeichnung als Zahl (ortC).
  const STURZ_ART = ["hoch", "tief", "taube", "eule", "lange"];
  const WARUM = {
    hoch: "Am vereisten Seil abgeglitten",
    tief: "Ins Leere gegriffen",
    taube: "Vor der Taube erschrocken",
    eule: "Vor der Eule erschrocken",
    lange: "Zu lange gehangen",
  };
  // «Stille Nacht» (Franz Xaver Gruber, 1818) – Schlagton je Glocke, als
  // MIDI-Note. Die zweite Strophe klingt einen Ton höher, die dritte eine
  // Quart.
  const MELODIE = [
    67, 69, 67, 64, 67, 69, 67, 64, 74, 74, 71, 72, 72, 67,
    69, 69, 72, 71, 69, 67, 69, 67, 64, 69, 69, 72, 71, 69, 67, 69, 67, 64,
    74, 74, 77, 74, 71, 72, 76, 72, 67, 64, 67, 65, 62, 60,
  ];
  const STROPHE = [0, 2, 5];
  const noteVon = (k) => MELODIE[k % MELODIE.length] + STROPHE[Math.floor(k / MELODIE.length) % STROPHE.length];
  // Die Wollgriffe, Seil um Seil: zwei Farben im Wechsel.
  const GRIFFE = [
    ["#c8202c", "#f4ecdc"], ["#1f4fa8", "#f4ecdc"], ["#2a7a3a", "#f0c44a"],
    ["#c8202c", "#1f4fa8"], ["#7a2a8a", "#f4ecdc"], ["#e07a1a", "#3a2416"],
  ];
  // Die Stimmung wechselt mit den Glocken.
  //   himmel   oben und unten am Himmel draussen
  //   licht    das Licht der Laternen drinnen (Staub, Ansage, Schein)
  //   ton      so werden Mauer, Balken und Glocken getönt (tonA: wie stark)
  //   schnee   wie dicht es schneit, sterne: wie hell die Sterne
  //   polar    das Polarlicht (0 … 1)
  const STIMMUNGEN = [
    { ab: 0, name: "Heiliger Abend", himmel: [[16, 22, 62], [92, 74, 132]], licht: [255, 190, 110], ton: [255, 160, 80], tonA: 0.05, schnee: 1, sterne: 0.5, polar: 0, fenster: 1 },
    { ab: 15, name: "Christmette", himmel: [[10, 12, 44], [58, 34, 92]], licht: [255, 140, 80], ton: [255, 130, 90], tonA: 0.05, schnee: 1.5, sterne: 0.6, polar: 0, fenster: 1 },
    { ab: 35, name: "Mitternacht", himmel: [[3, 6, 22], [18, 28, 70]], licht: [170, 190, 255], ton: [30, 50, 140], tonA: 0.3, schnee: 0.35, sterne: 1, polar: 0, fenster: 0.45 },
    { ab: 60, name: "Polarlicht", himmel: [[2, 10, 22], [10, 46, 58]], licht: [130, 255, 210], ton: [40, 140, 140], tonA: 0.14, schnee: 0.2, sterne: 1, polar: 1, fenster: 0.3 },
  ];

  const TOP_COUNT = 5;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.glockenturm", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Kleine Rechnungen
  // ---------------------------------------------------------------------------
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rgba = (c, alpha) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;

  const schwereBei = (k) => 1 - Math.exp(-Math.max(0, k - EINSTIEG) / WEG);
  const periodeBei = (k) => (k <= EINSTIEG ? T0 : lerp(T1, T_MIN, schwereBei(k)));
  const ampBei = (k) => (k <= EINSTIEG ? A0 : lerp(A0 + 1, A1, schwereBei(k)));
  const griffBei = (k) => (k <= EINSTIEG ? lerp(G0, G_EIN, k / EINSTIEG) : lerp(G_EIN, G1, schwereBei(k)));
  const luftBei = (k) => E_MIN + (E0 - E_MIN) * Math.exp(-Math.max(0, k - SYNC_ENDE) / E_WEG);
  // Wie weit die Phase des nächsten Seils höchstens von der des eigenen
  // abweicht: im Einstieg kaum, bis SYNC_ENDE bis zu einer halben Schwingung.
  const versatzBei = (k) => (k <= EINSTIEG ? 0.12 : Math.PI * clamp((k - EINSTIEG) / (SYNC_ENDE - EINSTIEG), 0, 1));
  const reserveBei = (k) => lerp(R0, R1, schwereBei(k));
  const tauBei = (k) => lerp(TAU0, TAU1, schwereBei(k));
  const vogelBei = (k) => (k < VOGEL_AB ? 0 : 0.12 + 0.3 * (1 - Math.exp(-(k - VOGEL_AB) / 30)));

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase:   "bereit" (die Glocken stehen), "spiel", "zuschauen", "ende"
  // haltung: "haengt", "flug", "sturz"
  const state = {
    phase: "bereit",
    haltung: "haengt",
    uhr: 0,                 // Spielzeit seit dem Start – sie allein bewegt die Glocken
    punkte: 0,
    k: 0,                   // an welchem Seil er hängt
    perfekte: 0,
    knappe: 0,
    serie: 0,
    serieBest: 0,
    seile: [],
    flug: null,             // der laufende Sprung
    sturz: null,
    greifT: 0,              // wann er zuletzt gegriffen hat (für das Nachfassen im Bild)
    greifDy: 0,             // um wie viel die Hände dabei nachrutschten
    teile: [],
    schriften: [],
    zeit: 0,
    camY: 0,
    stoss: 0,
    stimmung: 0,
    stimmungK: 1,           // 0 … 1: wie weit der Übergang zur Stimmung ist
    schauOrt: null,         // beim Zuschauen: der Ort aus der Aufzeichnung
    vogelGehoert: new Set(),
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let voraus = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let wind = null;

  const view = { s: 1, dpr: 1, cssW: 0, cssH: 0, w: 270, h: 480, frei: 0, quer: false };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  function klangAn() {
    wind = klang()?.kulisse("glockenturm.wind") || null;
    wind?.setze(0.35);
    wind?.laut(0.55);
  }

  function klangStellen() {
    if (!wind) return;
    // Je höher, desto mehr pfeift der Wind durch die Schallläden.
    wind.setze(clamp(0.3 + state.punkte / 90, 0.3, 0.85));
  }

  function klangAus() {
    wind?.stop();
    wind = null;
  }

  // Die Glocke von Seil k schlägt an – mit dem Ton der Melodie. Mit der
  // Serie klingt mehr mit: erst die Unteroktave, dann das volle Geläut.
  function glockeAn(k, serie = 0) {
    const n = noteVon(k);
    const K = klang();
    if (!K) return;
    K.ton("glockenturm.glocke", { note: n, laut: 0.95 });
    if (serie >= 3) K.ton("glockenturm.glocke", { note: n - 12, laut: 0.45, verzoegerung: 0.03 });
    if (serie >= 6) {
      K.ton("glockenturm.glocke", { note: n - 5, laut: 0.35, verzoegerung: 0.11 });
      K.ton("glockenturm.glocke", { note: n + 12, laut: 0.25, verzoegerung: 0.2 });
    }
  }

  // ---------------------------------------------------------------------------
  // Die Seile
  // ---------------------------------------------------------------------------
  /*
   * Zuerst der Weg, dann die Seile darum. Ein Seil S hängt bei S.x; sein
   * Griff (die Mitte des Wollgriffs) steht zur Zeit t bei
   *
   *     S.Y + a(t) · sin(S.w · t + S.ph)
   *
   * a ist der Hub: S.A, bis er planmässig ankommt (S.tin), danach schwingt
   * die Glocke aus (a fällt mit S.tau). Lässt er zur Zeit t los, fliegt er
   * mit VX quer und mit V0 plus der Geschwindigkeit des Seils hinauf; er
   * erreicht das nächste Seil nach tf = Abstand / VX, auf der Höhe
   * ankunft(A, t, tf). Er greift, wenn dort der Griff ist (abstand ≤ halber
   * Griff).
   *
   * seilNeu legt das nächste Seil B so, dass das passt: Es wählt den
   * Augenblick T, in dem er von A loslässt, und dazu Takt, Phase und Höhe von
   * B – so, dass B's Griff genau bei der Ankunft dort ist und die zwei Höhen
   * so schnell aneinander vorbeiziehen, dass das Fenster ±e breit ist (e:
   * luftBei). Gemessen wird das Fenster danach Stück für Stück ([lo, hi]).
   * Kommt danach noch eines, bevor die Hände kalt sind, gehört es dazu, oder
   * die Hände werden früher kalt (A.tend) – so kommt niemand später bei B an,
   * als B's eigenes Fenster es verträgt (B.spaetIn).
   */
  const amplitude = (S, t) => (t <= S.tin ? S.A : S.A * Math.exp(-(t - S.tin) / S.tau));
  const seilY = (S, t) => S.Y + amplitude(S, t) * Math.sin(S.w * t + S.ph);
  function seilV(S, t) {
    const a = amplitude(S, t);
    const w = S.w * t + S.ph;
    return (t <= S.tin ? 0 : -a / S.tau) * Math.sin(w) + a * S.w * Math.cos(w);
  }
  const flugZeit = (A, B) => Math.abs(B.x - A.x) / VX;
  const ankunft = (A, t, tf) => seilY(A, t) + (V0 + seilV(A, t)) * tf - (SCHWERE * tf * tf) / 2;
  const abstand = (A, B, t) => { const tf = flugZeit(A, B); return ankunft(A, t, tf) - seilY(B, t + tf); };

  function neuesSeil(werte) {
    return {
      k: 0, x: -XS, Y: 0, A: A0, w: TAU / T0, ph: 0, tin: 0, tau: TAU0, g: G0,
      T: Infinity, lo: 0, hi: 0, e: 0, r: 0, tend: Infinity, spaet: 0, spaetIn: 0, stufe: 0, vogel: null,
      note: 67, farbe: 0, laterne: false, ...werte,
    };
  }

  function seilNeu() {
    const S = state.seile;
    const k = S.length;
    // Je Seil immer dieselben Zahlen aus dem Zufall, gleich welcher Fall.
    const z = Array.from({ length: 15 }, () => zufall.zahl());
    if (!k) {
      S.push(neuesSeil({
        k: 0, x: -XS, Y: 0, A: ampBei(0), w: TAU / periodeBei(0), ph: z[0] * TAU, tin: 0, tau: tauBei(0), g: griffBei(0),
        note: noteVon(0), farbe: 0, laterne: true,
      }));
      return;
    }
    const A = S[k - 1];                       // A bekommt jetzt seinen Absprung
    const xb = -Math.sign(A.x) * (XS + (z[0] * 2 - 1) * XJ);
    const tf = Math.abs(xb - A.x) / VX;
    // Im Gleichtakt hat das nächste Seil genau den Takt des eigenen.
    const gleichtakt = k <= SYNC_ENDE;
    const wb = k <= EINSTIEG ? A.w : TAU / (periodeBei(k) * (gleichtakt ? 0.97 + 0.06 * z[1] : 0.92 + 0.16 * z[1]));
    const Ab0 = ampBei(k) * (0.9 + 0.2 * z[2]);
    const gb = griffBei(k);
    const et = luftBei(k - 1) * (0.9 + 0.2 * z[3]);
    const s = gb / et;
    const wmin = k === 1 ? 0.75 : SETTLE + A.spaetIn + et + 0.05;
    const frueh = A.tin + SETTLE + A.spaetIn;
    const rz = reserveBei(k - 1) * (0.85 + 0.3 * z[6]);
    // Stufen: erst wie geplant, dann mit mehr Spiel – bis es passt.
    const STUFEN = [
      { wPlus: k <= EINSTIEG ? 0.9 : 0.8, cMax: 0.92, dyMin: DY_MIN, dyMax: DY_MAX, aMal: 1, sMal: 1 },
      { wPlus: 2.0, cMax: 0.97, dyMin: DY_MIN - 8, dyMax: DY_MAX + 10, aMal: 1, sMal: 1 },
      { wPlus: 2.5, cMax: 0.97, dyMin: DY_MIN - 8, dyMax: DY_MAX + 10, aMal: 1.35, sMal: 0.8 },
      { wPlus: 3.5, cMax: 0.97, dyMin: 30, dyMax: 110, aMal: 1.8, sMal: 0.5 },
    ];
    let B = null;
    for (let stufe = 0; stufe < STUFEN.length && !B; stufe += 1) {
      const st = STUFEN[stufe];
      const Ab = Ab0 * st.aMal;
      const sx = s * st.sMal;
      const wmax = wmin + st.wPlus;
      const wz = wmin + z[4] * z[4] * (Math.min(wmax, wmin + 0.9) - wmin);
      const kand = [];
      if (gleichtakt && stufe < 2) {
        // Im Gleichtakt liegt die Phase des nächsten Seils fest (die des
        // eigenen, um höchstens versatzBei verschoben); gesucht wird der
        // Augenblick zum Loslassen – am liebsten, wenn sein Seil hochzieht
        // (die Mitte des Hubs auf dem Weg nach oben), und so, dass das
        // Fenster mindestens et breit ist. Die Höhe des Seils folgt daraus.
        const phB = A.ph + (z[14] * 2 - 1) * versatzBei(k);
        const etS = lerp(E_SYNC, E0, clamp((k - EINSTIEG) / (SYNC_ENDE - EINSTIEG), 0, 1));
        const span = Math.max(st.wPlus, (TAU / A.w) + 0.3);
        for (let t = A.tin + wmin; t <= A.tin + wmin + span; t += 0.01) {
          const Hs = ankunft(A, t, tf);
          const Hp = (ankunft(A, t + 1e-4, tf) - ankunft(A, t - 1e-4, tf)) / 2e-4;
          const th = wb * (t + tf) + phB;
          const Yb = Hs - Ab * Math.sin(th);
          const dY = Yb - A.Y;
          if (dY < st.dyMin || dY > st.dyMax) continue;
          const steil = Math.abs(Hp - Ab * wb * Math.cos(th));
          if (steil > gb / etS) continue;
          const pa = A.w * t + A.ph;
          kand.push({ t, th, Yb, dY, kosten: 0.5 * (1 - Math.cos(pa)) + 0.25 * (t - A.tin - wmin) + 0.004 * Math.abs(dY - DY_Z) });
        }
      }
      if (!kand.length) for (let t = A.tin + wmin; t <= A.tin + wmax; t += 0.01) {
        const Hs = ankunft(A, t, tf);
        const Hp = (ankunft(A, t + 1e-4, tf) - ankunft(A, t - 1e-4, tf)) / 2e-4;
        for (const sg of [1, -1]) {
          const c = (Hp - sg * sx) / (Ab * wb);
          if (Math.abs(c) > st.cMax) continue;
          for (const sg2 of [1, -1]) {
            const th = sg2 * Math.acos(c);
            const Yb = Hs - Ab * Math.sin(th);
            const dY = Yb - A.Y;
            if (dY < st.dyMin || dY > st.dyMax) continue;
            const art = (sg + sg2 + 2) / 4 === Math.round(z[5]) ? 0 : 1;
            kand.push({ t, th, Yb, dY, kosten: Math.abs(t - A.tin - wz) + 0.004 * Math.abs(dY - DY_Z) + 0.02 * art });
          }
        }
      }
      kand.sort((a, b) => a.kosten - b.kosten);
      for (let streng = 1; streng >= 0 && !B; streng -= 1) {
        for (const c of kand) {
          const ta = c.t + tf;
          const nb = neuesSeil({ k, x: xb, Y: c.Yb, A: Ab, w: wb, ph: c.th - wb * ta, tin: ta, tau: tauBei(k), g: gb });
          const ok = (t) => Math.abs(abstand(A, nb, t)) <= gb;
          let lo = c.t;
          while (lo > c.t - 1 && ok(lo - 0.001)) lo -= 0.001;
          let hi = c.t;
          while (hi < c.t + 1 && ok(hi + 0.001)) hi += 0.001;
          if (lo < frueh) continue;
          let ende = hi;
          let r = null;
          for (let runde = 0; runde < 6 && r === null; runde += 1) {
            // Das nächste Fenster nach ende: weit genug weg, oder es gehört dazu.
            let t = ende + 0.004;
            while (t < ende + rz + 0.08 && !ok(t)) t += 0.004;
            const luecke = t - ende;
            if (luecke >= rz + 0.06) r = rz;
            else if (luecke >= R_MIN + 0.06) r = luecke - 0.06;
            else {
              while (ok(t + 0.002) && t < ende + 3) t += 0.002;
              ende = t;
            }
          }
          if (r === null) continue;
          if (streng && ende - hi > 0.15) continue;
          A.T = c.t;
          A.lo = lo;
          A.hi = hi;
          A.e = Math.min(c.t - lo, hi - c.t);
          A.r = r;
          A.tend = ende + r;
          A.spaet = ende - c.t;
          A.stufe = stufe;
          nb.spaetIn = A.spaet;
          B = nb;
          break;
        }
      }
    }
    if (!B) {
      // Sollte nie geschehen (die letzte Stufe passt immer): ein gemütliches Seil.
      const t = A.tin + Math.max(0.6, SETTLE + A.spaetIn + 0.4);
      const ta = t + tf;
      B = neuesSeil({ k, x: xb, Y: ankunft(A, t, tf), A: 6, w: wb, ph: -wb * ta, tin: ta, tau: tauBei(k), g: G0 });
      A.T = t; A.lo = t - 0.2; A.hi = t + 0.2; A.e = 0.2; A.r = 1; A.tend = t + 1.2; A.spaet = 0.2;
      B.spaetIn = 0.2;
    }
    B.note = noteVon(k);
    B.farbe = Math.floor(z[7] * GRIFFE.length);
    B.laterne = z[8] < 0.34;
    A.vogel = vogelLegen(A, B, z.slice(9, 14));
    S.push(B);
  }

  // Seile bis k – und eines weiter (der Sprung von k braucht es).
  function planBis(k) {
    while (state.seile.length < k + 2) seilNeu();
  }

  function seilBei(k) {
    planBis(k);
    return state.seile[k];
  }

  function kursText(bis = 40) {
    planBis(bis);
    return state.seile.slice(0, bis).map((S) => `${S.x.toFixed(1)}/${S.Y.toFixed(2)}/${S.w.toFixed(3)}/${S.ph.toFixed(3)}/${S.T.toFixed(3)}/${S.tend.toFixed(3)}/${S.vogel ? S.vogel.t0.toFixed(2) : "-"}`).join(" ");
  }

  // ---------------------------------------------------------------------------
  // Der Sprung: wo er ist, wenn er zur Zeit tr von Seil A losgelassen hat
  // ---------------------------------------------------------------------------
  function bahn(A, B, tr) {
    const tf = flugZeit(A, B);
    return { tr, tf, x0: A.x, y0: seilY(A, tr), vy: V0 + seilV(A, tr), vx: Math.sign(B.x - A.x) * VX };
  }
  const bahnOrt = (b, u) => ({ x: b.x0 + b.vx * u, y: b.y0 + b.vy * u - (SCHWERE * u * u) / 2 });

  // ---------------------------------------------------------------------------
  // Die Vögel
  // ---------------------------------------------------------------------------
  /*
   * Ein Vogel fliegt quer durch den Turm, auf der Höhe, auf der der Weg die
   * Mitte überquert. Er ist so gelegt, dass jeder Sprung im Fenster frei ist
   * (bis ans Ende von A's Fenstern) – und dass ihn trifft, wer eine Viertel-
   * bis eine Drittelsekunde zu früh springt. Vorher sitzt er auf dem Sims
   * und flattert.
   */
  const VOGEL_VOR = 1.6;           // so lange sitzt er sichtbar auf dem Sims
  const vogelX = (v, t) => v.x0 + v.dir * v.v * (t - v.t0);
  const vogelY = (v, t) => v.y + Math.sin((t - v.t0) * 15) * 1.6;
  function vogelTrifft(v, A, B, tr, rand = 0) {
    if (!v) return null;
    const b = bahn(A, B, tr);
    const u0 = Math.max(0, v.t0 - tr);
    const u1 = Math.min(b.tf, v.t1 - tr);
    for (let u = u0; u <= u1; u += 1 / 120) {
      const t = tr + u;
      const p = bahnOrt(b, u);
      const dx = p.x - vogelX(v, t);
      const dy = p.y - MITTE - vogelY(v, t);
      if (dx * dx + dy * dy < (LEIB + VOGEL_R + rand) * (LEIB + VOGEL_R + rand)) return { t, x: p.x, y: p.y };
    }
    return null;
  }

  function vogelLegen(A, B, z) {
    if (A.k < VOGEL_AB - 1 || z[0] >= vogelBei(A.k)) return null;
    const mitte = bahnOrt(bahn(A, B, A.T), flugZeit(A, B) / 2);
    const dir = z[1] < 0.5 ? 1 : -1;
    const v = {
      art: A.k + 1 >= EULE_AB ? "eule" : "taube",
      dir, v: 230 + 70 * z[2], x0: -dir * (WAND - 6), y: mitte.y - MITTE, t0: 0, t1: 0,
    };
    const quer = (2 * (WAND - 6)) / v.v;
    // Sicher: das ganze Fenster und was dazugehört, mit etwas Rand.
    const sicherVon = A.lo - 0.03;
    const sicherBis = A.T + A.spaet + 0.03;
    const frei = (t0) => {
      v.t0 = t0;
      v.t1 = t0 + quer;
      for (let tr = sicherVon; tr <= sicherBis; tr += 0.01) if (vogelTrifft(v, A, B, tr, 3)) return false;
      return !vogelTrifft(v, A, B, sicherBis, 3);
    };
    const beisst = (t0) => {
      v.t0 = t0;
      v.t1 = t0 + quer;
      for (let tr = A.lo - 0.36; tr <= A.lo - 0.1; tr += 0.01) if (tr > A.tin + SETTLE && vogelTrifft(v, A, B, tr)) return true;
      return false;
    };
    const kand = [];
    for (let t0 = A.lo - 1.0; t0 <= A.T + 0.3; t0 += 0.02) {
      if (beisst(t0) && frei(t0)) kand.push(t0);
      if (kand.length >= 6) break;
    }
    if (!kand.length) return null;
    const t0 = kand[Math.min(kand.length - 1, Math.floor(z[3] * Math.min(kand.length, 6)))];
    v.t0 = t0;
    v.t1 = t0 + quer;
    return v;
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "gt-platz");
    feld = shell.el("div", "gt-feld");
    canvas = document.createElement("canvas");
    canvas.className = "gt-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");

    // Der Hinweis vor dem ersten Tipp: zwei Ringe, die aufgehen – tippen.
    const tipp = shell.el("span", "gt-tipp");
    tipp.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    ["gt-tipp-ring", "gt-tipp-ring is-spaet"].forEach((klasse) => {
      const kreis = document.createElementNS(ns, "circle");
      kreis.setAttribute("class", klasse);
      kreis.setAttribute("cx", "32");
      kreis.setAttribute("cy", "32");
      kreis.setAttribute("r", "14");
      kreis.setAttribute("fill", "none");
      kreis.setAttribute("stroke", "#ffffff");
      kreis.setAttribute("stroke-width", "4");
      svg.append(kreis);
    });
    const punkt = document.createElementNS(ns, "circle");
    punkt.setAttribute("cx", "32");
    punkt.setAttribute("cy", "32");
    punkt.setAttribute("r", "8");
    punkt.setAttribute("fill", "#ffffff");
    svg.append(punkt);
    tipp.append(svg);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.4, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.quer = cssW > cssH;
    // Hochkant füllt der Turm die Breite (mit einem Streifen Mauer);
    // quer ist die Höhe das Mass, und links und rechts liegt die Stadt.
    view.s = view.quer ? cssH / 360 : Math.min(cssW / 250, cssH / 400);
    view.w = cssW / view.s;
    view.h = cssH / view.s;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    spritesNeu();
  }

  // Die Kamera: x steht fest (die Mitte des Turms), y folgt den Händen.
  const bildX = (x) => view.cssW / 2 + x * view.s;
  const bildY = (y) => view.cssH / 2 - (y - state.camY) * view.s;
  const px = (x) => Math.round((view.cssW / 2 + x * view.s) * view.dpr);
  const py = (y) => Math.round((view.cssH / 2 - (y - state.camY) * view.s) * view.dpr);
  // Er hängt gut ein Drittel über dem unteren Rand – oben ist Platz für die
  // Seile, zu denen er will.
  const camYZiel = (y) => Math.max(y + view.h * (view.quer ? 0.13 : 0.17), BODEN_Y - 20 + view.h * 0.5);

  // Wo er ist – hängend, fliegend, stürzend.
  function seinOrt() {
    if (state.phase === "zuschauen" && state.schauOrt && state.haltung !== "haengt") return state.schauOrt;
    if (state.haltung === "flug" && state.flug) {
      const u = clamp(state.uhr - state.flug.b.tr, 0, state.flug.ende);
      return bahnOrt(state.flug.b, u);
    }
    if (state.sturz) return { x: state.sturz.x, y: state.sturz.y };
    const S = seilBei(state.k);
    const nach = Math.max(0, 1 - (state.uhr - state.greifT) / 0.14);
    return { x: S.x, y: seilY(S, state.uhr) + state.greifDy * nach * nach };
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt
  // ---------------------------------------------------------------------------
  /*
   * Alles, was sich nicht verformt, wird einmal je Massstab gemalt und dann
   * Punkt auf Punkt aufgelegt (an ganzen Bildpunkten, nie gestreckt):
   * die Aussicht (Himmel, Berge, Stadt, Wolken) je Stimmung, die Mauer des
   * Turms (drei Arten von Geschossen), die Mauerkanten, Balken, Räder,
   * Glocken und Laternen – je Stimmung getönt. Die Mauer hinten zieht
   * langsamer vorbei als die Glocken (FERN_Y) – sie steht weiter weg.
   */
  const FERN_Y = 0.82;
  const GESCHOSS = 420;            // so hoch ist ein Geschoss der Mauer
  const KANTE_H = 112;             // ein Stück Mauerkante
  let sp = null;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  function toenen(c, st) {
    if (!st.tonA) return c;
    const x = c.getContext("2d");
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "source-atop";
    x.fillStyle = rgba(st.ton, st.tonA);
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "source-over";
    return c;
  }

  function spritesNeu() {
    const f = view.s * view.dpr;
    sp = { f, stimmung: -1, aussicht: [], glocken: new Map() };
    spritesToenen();
  }

  function spritesToenen() {
    if (!sp || sp.stimmung === state.stimmung) return;
    const f = sp.f;
    const st = STIMMUNGEN[state.stimmung];
    // Die Aussicht der alten Stimmung bleibt für den Übergang.
    sp.aussichtAlt = sp.aussicht[sp.stimmung] || null;
    sp.stimmung = state.stimmung;
    if (!sp.aussicht[state.stimmung]) sp.aussicht[state.stimmung] = aussichtMalen(st);
    sp.geschosse = [0, 1, 2].map((art) => toenen(geschossMalen(f, art), st));
    sp.kanteL = toenen(kanteMalen(f, -1), st);
    sp.kanteR = toenen(kanteMalen(f, 1), st);
    sp.balkenL = toenen(balkenMalen(f, -1), st);
    sp.balkenR = toenen(balkenMalen(f, 1), st);
    sp.laterne = laterneMalen(f);
    sp.schein = scheinMalen(f, st.licht);
    sp.boden = toenen(bodenMalen(f), st);
    sp.glocken = new Map();
  }

  // --- Die Aussicht: Himmel, Berge, Stadt, Wolken -----------------------------
  // In Bildpunkten des Bildschirms gemalt: Der Himmel ist so gross wie das
  // Bild, Berge, Stadt und Wolken sind Streifen, so breit wie das Bild.
  function aussichtMalen(st) {
    const W = canvas.width;
    const H = canvas.height;
    const f = sp.f;
    const himmel = leinwand(W, H);
    let x = himmel.getContext("2d");
    const v = x.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, rgb(st.himmel[0]));
    v.addColorStop(0.7, rgb(mix3(st.himmel[0], st.himmel[1], 0.7)));
    v.addColorStop(1, rgb(st.himmel[1]));
    x.fillStyle = v;
    x.fillRect(0, 0, W, H);
    // Polarlicht: Vorhänge aus feinen Strichen, grün unten, violett oben.
    if (st.polar > 0) {
      for (let band = 0; band < 3; band += 1) {
        const y0 = H * (0.12 + band * 0.12);
        for (let i = 0; i < W; i += Math.max(1, Math.round(f * 0.7))) {
          const welle = Math.sin(i / W * 7 + band * 1.7) * H * 0.06 + Math.sin(i / W * 17 + band) * H * 0.02;
          const hoch = H * (0.16 + 0.12 * hash01(i * 0.13 + band * 7)) * (0.6 + 0.4 * Math.sin(i / W * 5 + band));
          const a = 0.05 + 0.1 * hash01(i * 0.71 + band);
          const gr = x.createLinearGradient(0, y0 + welle + hoch, 0, y0 + welle);
          gr.addColorStop(0, `rgba(90, 255, 170, ${a * 1.4 * st.polar})`);
          gr.addColorStop(0.55, `rgba(80, 220, 200, ${a * st.polar})`);
          gr.addColorStop(1, `rgba(180, 90, 255, 0)`);
          x.fillStyle = gr;
          x.fillRect(i, y0 + welle, Math.max(1, Math.round(f * 0.7)), hoch);
        }
      }
    }
    // Sterne
    const n = Math.round(260 * st.sterne * (W * H) / (900 * 1600));
    for (let i = 0; i < n; i += 1) {
      const sx = hash01(i * 3.1 + 1) * W;
      const sy = hash01(i * 7.7 + 2) * H * 0.8;
      const r = (0.4 + hash01(i * 1.3) * hash01(i * 5.9) * 1.6) * view.dpr;
      x.fillStyle = `rgba(255, 250, 235, ${0.35 + hash01(i * 9.1) * 0.6})`;
      x.beginPath();
      x.arc(sx, sy, r, 0, TAU);
      x.fill();
      if (r > 1.4 * view.dpr) {
        x.fillStyle = "rgba(255, 250, 235, 0.25)";
        x.fillRect(sx - r * 3, sy - 0.3, r * 6, 0.6);
        x.fillRect(sx - 0.3, sy - r * 3, 0.6, r * 6);
      }
    }
    // Der Mond mit seinem Hof.
    const mx = W * (view.quer ? 0.8 : 0.76);
    const my = H * (view.quer ? 0.2 : 0.14);
    const mr = 15 * view.dpr * Math.max(1, view.s * 0.7);
    const hof = x.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 7);
    hof.addColorStop(0, "rgba(255, 246, 220, 0.38)");
    hof.addColorStop(0.3, "rgba(220, 220, 255, 0.12)");
    hof.addColorStop(1, "rgba(200, 210, 255, 0)");
    x.fillStyle = hof;
    x.fillRect(mx - mr * 7, my - mr * 7, mr * 14, mr * 14);
    const scheibe = x.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    scheibe.addColorStop(0, "#fffdf2");
    scheibe.addColorStop(1, "#e8dfc0");
    x.fillStyle = scheibe;
    x.beginPath();
    x.arc(mx, my, mr, 0, TAU);
    x.fill();
    x.fillStyle = "rgba(170, 160, 130, 0.25)";
    [[0.3, -0.2, 0.22], [-0.25, 0.25, 0.16], [0.1, 0.4, 0.12]].forEach(([a, b, r]) => {
      x.beginPath();
      x.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU);
      x.fill();
    });

    // Die Berge in der Ferne: zwei Ketten, Schnee im Mondlicht.
    const bergH = Math.round(H * 0.42);
    const berge = leinwand(W, bergH);
    x = berge.getContext("2d");
    [[0.55, 0.62, 0.32, 11], [0.25, 0.42, 0.55, 23]].forEach(([oben, hell, dunkel, salz], kette) => {
      const farbe = mix3(st.himmel[1], [16, 20, 40], dunkel);
      x.fillStyle = rgb(farbe);
      x.beginPath();
      x.moveTo(0, bergH);
      const pts = [];
      for (let i = 0; i <= 40; i += 1) {
        const u = i / 40;
        const h = bergH * oben + Math.sin(u * 9 + salz) * bergH * 0.12 + (hash01(i * 3.3 + salz) - 0.5) * bergH * 0.22;
        pts.push([u * W, h]);
        x.lineTo(u * W, h);
      }
      x.lineTo(W, bergH);
      x.closePath();
      x.fill();
      // Schnee auf den Graten
      x.fillStyle = rgba(mix3([235, 240, 255], st.himmel[1], 0.25), 0.55 + 0.2 * kette);
      for (let i = 1; i < pts.length - 1; i += 1) {
        const [ax, ay] = pts[i];
        if (ay > pts[i - 1][1] || ay > pts[i + 1][1]) continue;
        x.beginPath();
        x.moveTo(ax, ay);
        x.lineTo(ax - W / 60, ay + bergH * 0.07);
        x.lineTo(ax - W / 160, ay + bergH * 0.05);
        x.lineTo(ax + W / 120, ay + bergH * 0.08);
        x.closePath();
        x.fill();
      }
      x.globalAlpha = hell * 0;
      x.globalAlpha = 1;
    });

    // Die Stadt: Dächer im Schnee, Fenster mit Licht, Kamine, der Baum auf
    // dem Platz und das Kirchenschiff.
    const stadtH = Math.round(H * 0.46);
    const stadt = leinwand(W, stadtH);
    x = stadt.getContext("2d");
    const u = Math.max(1, view.s * view.dpr);
    const hausFarbe = mix3([42, 34, 48], st.himmel[0], 0.3);
    for (let reihe = 0; reihe < 2; reihe += 1) {
      let hx = -20 * u * (reihe + 1);
      const basis = stadtH * (reihe ? 0.62 : 0.4);
      while (hx < W) {
        const b = (22 + hash01(hx * 0.013 + reihe * 9) * 26) * u;
        const h = (18 + hash01(hx * 0.021 + reihe * 5) * 30) * u * (reihe ? 1.1 : 0.85);
        const giebel = (10 + hash01(hx * 0.031) * 12) * u;
        const top = basis - h;
        x.fillStyle = rgb(mix3(hausFarbe, [0, 0, 0], reihe ? 0.15 : 0));
        x.beginPath();
        x.moveTo(hx, stadtH);
        x.lineTo(hx, top);
        x.lineTo(hx + b / 2, top - giebel);
        x.lineTo(hx + b, top);
        x.lineTo(hx + b, stadtH);
        x.closePath();
        x.fill();
        // Schnee auf dem Dach
        x.fillStyle = rgba([238, 242, 255], 0.85);
        x.beginPath();
        x.moveTo(hx - 1.5 * u, top + 1.5 * u);
        x.lineTo(hx + b / 2, top - giebel - 1 * u);
        x.lineTo(hx + b + 1.5 * u, top + 1.5 * u);
        x.lineTo(hx + b - 1 * u, top + 2.6 * u);
        x.lineTo(hx + b / 2, top - giebel + 2.4 * u);
        x.lineTo(hx + 1 * u, top + 2.6 * u);
        x.closePath();
        x.fill();
        // Kamin mit Rauch
        if (hash01(hx * 0.7 + reihe) > 0.55) {
          const kx = hx + b * 0.7;
          x.fillStyle = rgb(mix3(hausFarbe, [0, 0, 0], 0.3));
          x.fillRect(kx, top - giebel * 0.55 - 7 * u, 3.4 * u, 7 * u);
          x.fillStyle = "rgba(235, 240, 255, 0.9)";
          x.fillRect(kx - 0.4 * u, top - giebel * 0.55 - 7.6 * u, 4.2 * u, 1.4 * u);
          for (let r = 0; r < 5; r += 1) {
            x.fillStyle = `rgba(200, 205, 230, ${0.14 - r * 0.02})`;
            x.beginPath();
            x.arc(kx + 1.7 * u + r * 2.5 * u, top - giebel * 0.55 - 10 * u - r * 5 * u, (2.4 + r * 1.2) * u, 0, TAU);
            x.fill();
          }
        }
        // Fenster
        for (let fy = top + 5 * u; fy < stadtH - 6 * u; fy += 9 * u) {
          for (let fx = hx + 4 * u; fx < hx + b - 6 * u; fx += 8 * u) {
            const an = hash01(fx * 0.37 + fy * 0.11 + reihe) < 0.55 * st.fenster;
            x.fillStyle = an ? `rgba(255, ${200 + Math.round(hash01(fx) * 40)}, 120, 0.95)` : "rgba(20, 20, 36, 0.8)";
            x.fillRect(fx, fy, 3.6 * u, 4.6 * u);
            if (an) {
              x.fillStyle = "rgba(255, 210, 130, 0.12)";
              x.fillRect(fx - 2 * u, fy - 2 * u, 7.6 * u, 8.6 * u);
            }
          }
        }
        hx += b + (reihe ? 1 : 3) * u;
      }
    }
    // Der Christbaum auf dem Platz, voller Lichter.
    const bx = W * (view.quer ? 0.12 : 0.18);
    const bb = stadtH * 0.92;
    const bh = 52 * u;
    x.fillStyle = "#0f2a1c";
    for (let s = 0; s < 4; s += 1) {
      const sy = bb - bh * (0.2 + s * 0.22);
      const sw = (18 - s * 4) * u;
      x.beginPath();
      x.moveTo(bx - sw, sy + 10 * u);
      x.lineTo(bx, sy - 10 * u);
      x.lineTo(bx + sw, sy + 10 * u);
      x.closePath();
      x.fill();
    }
    for (let i = 0; i < 40; i += 1) {
      const k = hash01(i * 4.1);
      const sy = bb - bh * (0.1 + 0.85 * k);
      const sw = (19 - 16 * k) * u;
      const lx = bx + (hash01(i * 2.3) * 2 - 1) * sw * 0.85;
      const farbe = ["#ffd25a", "#ff5a6a", "#fff4d0", "#7ad0ff"][i % 4];
      x.fillStyle = farbe;
      x.beginPath();
      x.arc(lx, sy, 0.9 * u, 0, TAU);
      x.fill();
    }
    const stern = (cx, cy, r) => {
      x.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.45 : r;
        x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      x.closePath();
      x.fill();
    };
    x.fillStyle = "#ffe27a";
    stern(bx, bb - bh * 1.02, 3.4 * u);
    const baumSchein = x.createRadialGradient(bx, bb - bh * 0.5, 0, bx, bb - bh * 0.5, bh * 0.9);
    baumSchein.addColorStop(0, "rgba(255, 210, 120, 0.22)");
    baumSchein.addColorStop(1, "rgba(255, 200, 120, 0)");
    x.fillStyle = baumSchein;
    x.fillRect(bx - bh, bb - bh * 1.4, bh * 2, bh * 1.8);
    // Der Boden: Schnee auf dem Platz.
    const schnee = x.createLinearGradient(0, stadtH * 0.88, 0, stadtH);
    schnee.addColorStop(0, "rgba(215, 222, 245, 0.95)");
    schnee.addColorStop(1, "rgba(150, 160, 200, 1)");
    x.fillStyle = schnee;
    x.fillRect(0, stadtH * 0.9, W, stadtH * 0.1);

    // Die Wolken: ein Band, im Mondlicht von oben beschienen.
    const wolkH = Math.round(H * 0.55);
    const wolken = leinwand(W, wolkH);
    x = wolken.getContext("2d");
    for (let i = 0; i < 46; i += 1) {
      const cx = hash01(i * 3.7) * W * 1.1 - W * 0.05;
      const cy = wolkH * (0.25 + 0.5 * hash01(i * 5.3));
      const r = (26 + hash01(i * 1.9) * 40) * u;
      const w = x.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
      w.addColorStop(0, rgba(mix3([220, 225, 245], st.himmel[1], 0.35), 0.5));
      w.addColorStop(1, rgba(mix3([120, 130, 170], st.himmel[0], 0.5), 0));
      x.fillStyle = w;
      x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    return { himmel, berge, stadt, wolken };
  }

  // --- Ein Geschoss der Mauer --------------------------------------------------
  // Quader aus Sandstein, darin die Schallöffnungen mit ihren Läden (durch die
  // Lücken sieht man hinaus), das Gebälk des alten Glockenstuhls, Spinnweben.
  //   art 0: zwei hohe Schallarkaden
  //   art 1: die Rückseite des Zifferblatts der Turmuhr, im Mondlicht
  //   art 2: eine Rosette und zwei schmale Lanzettfenster
  const OEFFNUNGEN = [
    [{ x0: -88, x1: -36, y0: 150, y1: 300, bogen: true }, { x0: 36, x1: 88, y0: 150, y1: 300, bogen: true }],
    [{ x0: -100, x1: -70, y0: 40, y1: 110, bogen: true }, { x0: 70, x1: 100, y0: 40, y1: 110, bogen: true }],
    [{ x0: -96, x1: -68, y0: 90, y1: 220, bogen: true }, { x0: 68, x1: 96, y0: 90, y1: 220, bogen: true }, { x0: -36, x1: 36, y0: 262, y1: 334, rund: true }],
  ];

  function geschossMalen(f, art) {
    const c = leinwand(2 * WAND * f, GESCHOSS * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, WAND * f, GESCHOSS * f);   // Einheiten, y nach oben, 0 in der Mitte
    // Die Quader.
    const grund = x.createLinearGradient(-WAND, 0, WAND, 0);
    grund.addColorStop(0, "#221c1c");
    grund.addColorStop(0.5, "#40362f");
    grund.addColorStop(1, "#221c1c");
    x.fillStyle = grund;
    x.fillRect(-WAND, 0, 2 * WAND, GESCHOSS);
    for (let r = 0; r < GESCHOSS / 14; r += 1) {
      const versatz = r % 2 ? 15 : 0;
      for (let q = -WAND - 15; q < WAND; q += 30) {
        const n = hash01(art * 131 + r * 17.1 + q * 0.31);
        x.fillStyle = `rgba(${130 + n * 40}, ${112 + n * 32}, ${98 + n * 24}, ${0.1 + n * 0.1})`;
        x.fillRect(q + versatz + 0.8, r * 14 + 0.8, 28.4, 12.4);
        x.fillStyle = "rgba(255, 230, 190, 0.05)";
        x.fillRect(q + versatz + 0.8, r * 14 + 11.6, 28.4, 1.6);
      }
      x.fillStyle = "rgba(20, 14, 10, 0.35)";
      x.fillRect(-WAND, r * 14, 2 * WAND, 0.8);
    }
    // Das Licht der Laternen von unten, die Dunkelheit oben.
    const schatten = x.createLinearGradient(0, 0, 0, GESCHOSS);
    schatten.addColorStop(0, "rgba(10, 6, 4, 0.05)");
    schatten.addColorStop(1, "rgba(10, 6, 4, 0.3)");
    x.fillStyle = schatten;
    x.fillRect(-WAND, 0, 2 * WAND, GESCHOSS);

    const loch = (o) => {
      x.beginPath();
      if (o.rund) {
        const cx = (o.x0 + o.x1) / 2;
        const cy = (o.y0 + o.y1) / 2;
        x.arc(cx, cy, (o.x1 - o.x0) / 2, 0, TAU);
      } else {
        const r = (o.x1 - o.x0) / 2;
        x.moveTo(o.x0, o.y0);
        x.lineTo(o.x0, o.y1 - r);
        x.arc(o.x0 + r, o.y1 - r, r, Math.PI, 0, true);
        x.lineTo(o.x1, o.y0);
        x.closePath();
      }
    };
    // Die Laibung um jede Öffnung: hellere Steine, ein Rahmen.
    OEFFNUNGEN[art].forEach((o) => {
      x.save();
      x.translate(0, 0);
      x.strokeStyle = "#7d6b58";
      x.lineWidth = 7;
      loch(o);
      x.stroke();
      x.strokeStyle = "rgba(255, 230, 190, 0.18)";
      x.lineWidth = 1.2;
      loch(o);
      x.stroke();
      x.restore();
    });

    if (art === 1) {
      // Das Zifferblatt von innen: Milchglas, vom Mond beschienen, die
      // Ziffern spiegelverkehrt, die Zeiger als Schatten.
      const cx = 0;
      const cy = 260;
      const r = 72;
      const glas = x.createRadialGradient(cx - 12, cy + 18, 6, cx, cy, r);
      glas.addColorStop(0, "#e9eefc");
      glas.addColorStop(0.6, "#b7c0dc");
      glas.addColorStop(1, "#6d7394");
      x.fillStyle = "#2a2018";
      x.beginPath();
      x.arc(cx, cy, r + 7, 0, TAU);
      x.fill();
      x.fillStyle = glas;
      x.beginPath();
      x.arc(cx, cy, r, 0, TAU);
      x.fill();
      x.save();
      x.scale(1, -1);
      x.fillStyle = "rgba(40, 36, 52, 0.55)";
      x.font = "700 13px Georgia, serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((zahl, i) => {
        const a = -Math.PI / 2 - (i * TAU) / 12;   // spiegelverkehrt: andersherum
        x.save();
        x.translate(cx + Math.cos(a) * (r - 13), -(cy) + Math.sin(a) * (r - 13));
        x.scale(-1, 1);
        x.fillText(zahl, 0, 0);
        x.restore();
      });
      x.restore();
      // Die Zeiger (fast Mitternacht) und die Zeigerwelle.
      x.strokeStyle = "rgba(30, 26, 36, 0.7)";
      x.lineCap = "round";
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(Math.PI / 2 + 0.08) * (r - 26), cy + Math.sin(Math.PI / 2 + 0.08) * (r - 26));
      x.stroke();
      x.lineWidth = 3.2;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(Math.PI / 2 + 0.2) * (r - 12), cy + Math.sin(Math.PI / 2 + 0.2) * (r - 12));
      x.stroke();
      x.fillStyle = "#3a3026";
      x.beginPath();
      x.arc(cx, cy, 6, 0, TAU);
      x.fill();
      // Speichen aus Gusseisen
      x.strokeStyle = "#2a2018";
      x.lineWidth = 2.4;
      for (let i = 0; i < 12; i += 1) {
        const a = (i * TAU) / 12;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
        x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        x.stroke();
      }
      // Das Uhrwerk darunter: Welle, Zahnräder.
      x.fillStyle = "#4a3a2a";
      x.fillRect(-3, 120, 6, cy - 120);
      [[-26, 136, 16], [14, 128, 11], [34, 150, 8]].forEach(([zx, zy, zr]) => {
        x.fillStyle = "#6a5236";
        x.beginPath();
        for (let i = 0; i < 24; i += 1) {
          const a0 = (i / 24) * TAU;
          const rr = i % 2 ? zr : zr + 2;
          x.lineTo(zx + Math.cos(a0) * rr, zy + Math.sin(a0) * rr);
        }
        x.closePath();
        x.fill();
        x.fillStyle = "#2a2018";
        x.beginPath();
        x.arc(zx, zy, zr * 0.35, 0, TAU);
        x.fill();
      });
    }

    // Das alte Gebälk: zwei Ständer, Riegel, Streben.
    const holz = (x0, y0, x1, y1, d) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const l = Math.hypot(dx, dy);
      x.save();
      x.translate(x0, y0);
      x.rotate(Math.atan2(dy, dx));
      const h = x.createLinearGradient(0, -d / 2, 0, d / 2);
      h.addColorStop(0, "#5a3a22");
      h.addColorStop(0.45, "#3e2614");
      h.addColorStop(1, "#24160c");
      x.fillStyle = h;
      x.fillRect(0, -d / 2, l, d);
      x.fillStyle = "rgba(255, 210, 150, 0.08)";
      for (let i = 0; i < l; i += 7) x.fillRect(i, -d / 2 + 1 + hash01(i + x0) * (d - 2), 4 + hash01(i * 3) * 6, 0.5);
      x.restore();
    };
    holz(-WAND + 14, 0, -WAND + 14, GESCHOSS, 9);
    holz(WAND - 14, 0, WAND - 14, GESCHOSS, 9);
    holz(-WAND, 18, WAND, 18, 7);
    if (art !== 1) {
      holz(-WAND + 14, 30, -WAND + 34, 120, 5);
      holz(WAND - 14, 30, WAND - 34, 120, 5);
    }
    // Spinnweben in den Ecken.
    x.strokeStyle = "rgba(230, 230, 240, 0.18)";
    x.lineWidth = 0.4;
    [[-WAND + 18, 22, 1], [WAND - 18, 22, -1]].forEach(([wx, wy, s]) => {
      for (let i = 1; i <= 4; i += 1) {
        x.beginPath();
        x.arc(wx, wy, i * 5, s > 0 ? 0 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI);
        x.stroke();
      }
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 3) * (Math.PI / 2) + (s > 0 ? 0 : Math.PI / 2);
        x.beginPath();
        x.moveTo(wx, wy);
        x.lineTo(wx + Math.cos(a) * 22, wy + Math.sin(a) * 22);
        x.stroke();
      }
    });

    // Das Mondlicht fällt durch die Öffnungen schräg auf die Mauer.
    OEFFNUNGEN[art].forEach((o) => {
      const breit = o.x1 - o.x0;
      const lang = 150;
      const licht = x.createLinearGradient(0, o.y0, 0, o.y0 - lang);
      licht.addColorStop(0, "rgba(170, 190, 255, 0.16)");
      licht.addColorStop(1, "rgba(170, 190, 255, 0)");
      x.fillStyle = licht;
      x.beginPath();
      x.moveTo(o.x0, o.y0 + 10);
      x.lineTo(o.x1, o.y0 + 10);
      x.lineTo(o.x1 - lang * 0.35, o.y0 - lang);
      x.lineTo(o.x0 - lang * 0.35 - breit * 0.2, o.y0 - lang);
      x.closePath();
      x.fill();
    });
    // Die Öffnungen ausschneiden – dort sieht man hinaus. Davor die Läden.
    x.globalCompositeOperation = "destination-out";
    x.fillStyle = "#000";
    OEFFNUNGEN[art].forEach((o) => { loch(o); x.fill(); });
    x.globalCompositeOperation = "source-over";
    OEFFNUNGEN[art].forEach((o) => {
      x.save();
      loch(o);
      x.clip();
      if (o.rund) {
        // Masswerk der Rosette
        const cx = (o.x0 + o.x1) / 2;
        const cy = (o.y0 + o.y1) / 2;
        const r = (o.x1 - o.x0) / 2;
        x.strokeStyle = "#6e5c4a";
        x.lineWidth = 3;
        for (let i = 0; i < 8; i += 1) {
          const a = (i * TAU) / 8;
          x.beginPath();
          x.moveTo(cx, cy);
          x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          x.stroke();
        }
        x.beginPath();
        x.arc(cx, cy, r * 0.45, 0, TAU);
        x.stroke();
        x.beginPath();
        x.arc(cx, cy, r * 0.14, 0, TAU);
        x.fillStyle = "#6e5c4a";
        x.fill();
      } else {
        // Schallläden: schräge Bretter mit Lücken.
        const breit = o.x1 - o.x0;
        for (let y = o.y0 + 8; y < o.y1 - breit * 0.35; y += 30) {
          const brett = x.createLinearGradient(0, y, 0, y + 7);
          brett.addColorStop(0, "#4a3220");
          brett.addColorStop(0.5, "#2e1e10");
          brett.addColorStop(1, "#180e06");
          x.fillStyle = brett;
          x.beginPath();
          x.moveTo(o.x0 - 2, y);
          x.lineTo(o.x1 + 2, y);
          x.lineTo(o.x1 + 2, y + 7);
          x.lineTo(o.x0 - 2, y + 7);
          x.closePath();
          x.fill();
          x.fillStyle = "rgba(225, 235, 255, 0.55)";
          x.fillRect(o.x0, y + 6.4, breit, 0.8);   // Schnee auf dem Brett
        }
        // Ein Mittelpfosten
        x.fillStyle = "#4a3320";
        x.fillRect((o.x0 + o.x1) / 2 - 1.5, o.y0, 3, o.y1 - o.y0);
      }
      x.restore();
    });
    return c;
  }

  // --- Die Mauerkante: der Turm im Schnitt ------------------------------------
  function kanteMalen(f, seite) {
    const breit = MAUER + 14;
    const c = leinwand(breit * f, KANTE_H * f);
    const x = c.getContext("2d");
    // Innen (zum Turm) liegt bei 0 (links) oder bei breit (rechts).
    x.setTransform(seite < 0 ? -f : f, 0, 0, -f, seite < 0 ? breit * f : 0, KANTE_H * f);
    // Der Schatten auf der Innenseite
    const schatten = x.createLinearGradient(0, 0, 14, 0);
    schatten.addColorStop(0, "rgba(8, 4, 2, 0)");
    schatten.addColorStop(1, "rgba(8, 4, 2, 0.55)");
    x.fillStyle = schatten;
    x.fillRect(0, 0, 14, KANTE_H);
    // Der Schnitt durch die Mauer: Bruchstein, Mörtel, aussen Putz mit Schnee.
    x.fillStyle = "#2b231e";
    x.fillRect(14, 0, MAUER, KANTE_H);
    for (let r = 0; r < KANTE_H / 9; r += 1) {
      for (let q = 0; q < 3; q += 1) {
        const n = hash01(r * 5.3 + q * 1.7 + seite);
        x.fillStyle = `rgb(${86 + n * 40}, ${72 + n * 30}, ${60 + n * 26})`;
        x.beginPath();
        x.roundRect(14 + q * 6 + 0.6 + (r % 2) * 2, r * 9 + 0.8, 5 - (q === 2 ? 2 : 0), 7.4, 1.6);
        x.fill();
      }
    }
    x.fillStyle = "rgba(255, 230, 190, 0.12)";
    x.fillRect(14, 0, 1.4, KANTE_H);
    x.fillStyle = "#cfd6ea";
    x.fillRect(14 + MAUER - 2, 0, 2, KANTE_H);
    return c;
  }

  // --- Der Balken, auf dem eine Glocke hängt -----------------------------------
  const BALKEN_L = 84;
  function balkenMalen(f, seite) {
    const c = leinwand(BALKEN_L * f, 24 * f);
    const x = c.getContext("2d");
    x.setTransform(seite < 0 ? -f : f, 0, 0, f, seite < 0 ? BALKEN_L * f : 0, 0);
    // Vom Lager (bei 0) nach aussen zur Mauer.
    const h = x.createLinearGradient(0, 4, 0, 16);
    h.addColorStop(0, "#7a5230");
    h.addColorStop(0.4, "#58381e");
    h.addColorStop(1, "#2a180c");
    x.fillStyle = h;
    x.fillRect(-2, 5, BALKEN_L + 2, 11);
    x.fillStyle = "rgba(255, 220, 170, 0.1)";
    for (let i = 0; i < BALKEN_L; i += 6) x.fillRect(i, 7 + hash01(i * 1.7 + seite) * 6, 5, 0.6);
    x.fillStyle = "rgba(240, 244, 255, 0.85)";
    x.fillRect(-2, 4, BALKEN_L + 2, 1.6);       // Schnee obenauf
    // Eisenbänder und Nieten
    x.fillStyle = "#26201c";
    [10, 46].forEach((bx) => x.fillRect(bx, 5, 3.4, 11));
    // Das Lager
    x.fillStyle = "#2e2620";
    x.beginPath();
    x.roundRect(-4, 1, 12, 7, 2);
    x.fill();
    return c;
  }

  // --- Eine Glocke: je Ton eine Grösse (tiefer ist grösser) -------------------
  const glockeHoch = (note) => 30 + clamp(79 - note, 0, 22) * 1.25;
  // Als Pfade gemalt, je Bild, in Einheiten um die Achse (y nach unten):
  // Eine gedrehte Bildkopie kostete auf dem Prozessor ein Vielfaches – jeder
  // Punkt des umschliessenden Rechtecks wird dabei neu gemischt. Die
  // Verläufe sind je Glocke und Stimmung gemerkt (glockeFarben).
  function glockeFarben(note) {
    const key = Math.round(note);
    let fa = sp.glocken.get(key);
    if (fa) return fa;
    const st = STIMMUNGEN[sp.stimmung] || STIMMUNGEN[0];
    const tc = (c, a = 1) => rgba(mix3(c, st.ton, st.tonA), a);
    const h = glockeHoch(key);
    const b = h * 1.02;
    const bronze = g.createLinearGradient(-b * 0.5, 0, b * 0.5, 0);
    bronze.addColorStop(0, tc([58, 36, 16]));
    bronze.addColorStop(0.18, tc([176, 122, 50]));
    bronze.addColorStop(0.32, tc([244, 207, 124]));
    bronze.addColorStop(0.5, tc([168, 114, 44]));
    bronze.addColorStop(0.82, tc([92, 58, 22]));
    bronze.addColorStop(1, tc([42, 24, 10]));
    const joch = g.createLinearGradient(0, -6, 0, 6);
    joch.addColorStop(0, tc([106, 70, 38]));
    joch.addColorStop(1, tc([46, 28, 14]));
    fa = { h, b, bronze, joch, krone: tc([90, 64, 32]), band: "rgba(255, 230, 160, 0.4)", eisen: tc([38, 32, 28]), mund: tc([26, 14, 6]), kloeppel: tc([74, 58, 42]) };
    sp.glocken.set(key, fa);
    return fa;
  }

  function zeichneGlocke(cx, cy, w, note) {
    const fa = glockeFarben(note);
    const { h, b } = fa;
    const f = sp.f;
    const c = Math.cos(w) * f;
    const s = Math.sin(w) * f;
    g.setTransform(c, s, -s, c, cx, cy);
    // Das Joch (Holz) über der Glocke, mit Eisenbändern.
    g.fillStyle = fa.joch;
    g.fillRect(-b * 0.36, -5, b * 0.72, 9);
    g.fillStyle = fa.eisen;
    g.fillRect(-b * 0.2, -5, 2.4, 9);
    g.fillRect(b * 0.2 - 2.4, -5, 2.4, 9);
    g.fillStyle = fa.krone;
    g.fillRect(-b * 0.1, 3, b * 0.2, 5);
    // Der Leib: Schulter, Flanke, Schlagring.
    g.fillStyle = fa.bronze;
    g.beginPath();
    g.moveTo(-b * 0.23, 7);
    g.bezierCurveTo(-b * 0.3, 7, -b * 0.3, h * 0.32, -b * 0.31, h * 0.5);
    g.bezierCurveTo(-b * 0.33, h * 0.72, -b * 0.42, h * 0.84, -b * 0.5, h * 0.93);
    g.quadraticCurveTo(-b * 0.53, h + 1, -b * 0.44, h + 1.4);
    g.lineTo(b * 0.44, h + 1.4);
    g.quadraticCurveTo(b * 0.53, h + 1, b * 0.5, h * 0.93);
    g.bezierCurveTo(b * 0.42, h * 0.84, b * 0.33, h * 0.72, b * 0.31, h * 0.5);
    g.bezierCurveTo(b * 0.3, h * 0.32, b * 0.3, 7, b * 0.23, 7);
    g.closePath();
    g.fill();
    // Die Inschriftbänder und die Mündung mit dem Klöppel.
    g.strokeStyle = fa.band;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(-b * 0.3, h * 0.2);
    g.lineTo(b * 0.3, h * 0.2);
    g.moveTo(-b * 0.3, h * 0.25);
    g.lineTo(b * 0.3, h * 0.25);
    g.moveTo(-b * 0.42, h * 0.8);
    g.lineTo(b * 0.42, h * 0.8);
    g.stroke();
    g.fillStyle = fa.mund;
    g.beginPath();
    g.ellipse(0, h + 1, b * 0.44, 2.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = fa.kloeppel;
    g.beginPath();
    g.arc(0, h + 3.4, 2.6, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255, 250, 230, 0.42)";
    g.beginPath();
    g.ellipse(-b * 0.18, h * 0.55, 1.2, h * 0.22, 0.05, 0, TAU);
    g.fill();
  }

  // --- Ein Wollgriff: je Farbe und Länge einmal gemalt --------------------------
  function griffBild(farbe, halb) {
    const key = `${farbe}/${Math.round(halb * 4)}`;
    sp.griffe = sp.griffe || new Map();
    let c = sp.griffe.get(key);
    if (c) return c;
    const f = sp.f;
    const bw = 5.4;
    const hoch = 2 * halb;
    c = leinwand(bw * f + 2, hoch * f + 2);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, f, 1, 1);
    const [fa, fb] = GRIFFE[farbe];
    x.beginPath();
    x.roundRect(0, 0, bw, hoch, bw / 2);
    x.fillStyle = fa;
    x.fill();
    x.save();
    x.clip();
    x.strokeStyle = fb;
    x.lineWidth = 1.6;
    for (let y = -bw; y < hoch + bw; y += 4.2) {
      x.beginPath();
      x.moveTo(-bw / 2, y);
      x.lineTo(bw * 1.5, y + bw * 0.9);
      x.stroke();
    }
    const licht = x.createLinearGradient(0, 0, bw, 0);
    licht.addColorStop(0, "rgba(255, 255, 255, 0.3)");
    licht.addColorStop(0.45, "rgba(255, 255, 255, 0)");
    licht.addColorStop(1, "rgba(0, 0, 0, 0.35)");
    x.fillStyle = licht;
    x.fillRect(0, 0, bw, hoch);
    x.restore();
    sp.griffe.set(key, c);
    return c;
  }

  // --- Laterne und ihr Schein ---------------------------------------------------
  function laterneMalen(f) {
    const c = leinwand(14 * f, 26 * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, f, 7 * f, 0);
    x.strokeStyle = "#2a2420";
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, 8);
    x.stroke();
    x.fillStyle = "#2a2420";
    x.beginPath();
    x.moveTo(-5, 11);
    x.lineTo(0, 7.5);
    x.lineTo(5, 11);
    x.closePath();
    x.fill();
    const glas = x.createRadialGradient(0, 16, 0.5, 0, 16, 6);
    glas.addColorStop(0, "#fff6d0");
    glas.addColorStop(0.4, "#ffd27a");
    glas.addColorStop(1, "#c8782a");
    x.fillStyle = glas;
    x.fillRect(-3.8, 11, 7.6, 10);
    x.strokeStyle = "#2a2420";
    x.lineWidth = 0.9;
    x.strokeRect(-3.8, 11, 7.6, 10);
    x.beginPath();
    x.moveTo(0, 11);
    x.lineTo(0, 21);
    x.stroke();
    x.fillStyle = "#2a2420";
    x.fillRect(-4.6, 21, 9.2, 1.8);
    return c;
  }

  function scheinMalen(f, licht) {
    const r = 62;
    const c = leinwand(2 * r * f, 2 * r * f);
    const x = c.getContext("2d");
    const schein = x.createRadialGradient(r * f, r * f, 0, r * f, r * f, r * f);
    schein.addColorStop(0, rgba(licht, 0.5));
    schein.addColorStop(0.2, rgba(licht, 0.22));
    schein.addColorStop(0.55, rgba(licht, 0.06));
    schein.addColorStop(1, rgba(licht, 0));
    x.fillStyle = schein;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // --- Der Boden der Glockenstube ------------------------------------------------
  function bodenMalen(f) {
    const breit = 2 * (WAND + MAUER);
    const c = leinwand(breit * f, 40 * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, f, (WAND + MAUER) * f, 0);
    // Dielen, von vorn gesehen: eine Kante und darunter der Balken.
    const dielen = x.createLinearGradient(0, 0, 0, 10);
    dielen.addColorStop(0, "#8a5e36");
    dielen.addColorStop(1, "#4a2e16");
    x.fillStyle = dielen;
    x.fillRect(-WAND, 0, 2 * WAND, 10);
    for (let i = -WAND; i < WAND; i += 22) {
      x.fillStyle = "rgba(30, 16, 8, 0.6)";
      x.fillRect(i, 0, 0.8, 10);
    }
    x.fillStyle = "rgba(255, 230, 180, 0.25)";
    x.fillRect(-WAND, 0, 2 * WAND, 1.2);
    x.fillStyle = "#2a1a0e";
    x.fillRect(-WAND, 10, 2 * WAND, 30);
    // Die Falltür mit der Leiter
    x.fillStyle = "#1a0e06";
    x.fillRect(-14, 0, 28, 4);
    x.strokeStyle = "#6a4626";
    x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(-9, 0);
    x.lineTo(-9, 40);
    x.moveTo(9, 0);
    x.lineTo(9, 40);
    for (let y = 6; y < 40; y += 8) {
      x.moveTo(-9, y);
      x.lineTo(9, y);
    }
    x.stroke();
    // Eine Bank mit dem Gesangbuch und eine Kerze
    x.fillStyle = "#5a3a20";
    x.fillRect(48, -9, 34, 3);
    x.fillRect(50, -9, 2.4, 9);
    x.fillRect(78, -9, 2.4, 9);
    x.fillStyle = "#3a1a20";
    x.fillRect(56, -12, 9, 3);
    x.fillStyle = "#f4ecd8";
    x.fillRect(70, -16, 2.4, 7);
    x.fillStyle = "#ffd27a";
    x.beginPath();
    x.ellipse(71.2, -17.6, 1.1, 1.9, 0, 0, TAU);
    x.fill();
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function stimmungBei(punkte) {
    let i = 0;
    STIMMUNGEN.forEach((s, j) => { if (punkte >= s.ab) i = j; });
    return i;
  }

  function lichtJetzt() {
    const a = STIMMUNGEN[Math.max(0, state.stimmung - 1)];
    const b = STIMMUNGEN[state.stimmung];
    const k = state.stimmung ? glatt(state.stimmungK) : 1;
    return { licht: mix3(a.licht, b.licht, k), schnee: lerp(a.schnee, b.schnee, k) };
  }

  const geschossArt = (i) => (i <= 0 ? 0 : hash01(i * 7.31 + 2) < 0.18 ? 1 : hash01(i * 3.17 + 5) < 0.5 ? 2 : 0);

  // Die Aussicht in einem Rechteck des Bildes (Bildpunkte): Himmel, Berge,
  // Wolken, Stadt – alles 1:1 aufgelegt.
  function aussichtIn(x0, y0, x1, y1) {
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(canvas.width, Math.ceil(x1));
    y1 = Math.min(canvas.height, Math.ceil(y1));
    if (x1 <= x0 || y1 <= y0) return;
    const f = sp.f;
    const H = canvas.height;
    const streifen = (bild, top) => {
      const a = Math.max(y0, Math.round(top));
      const b = Math.min(y1, Math.round(top) + bild.height);
      if (b <= a || x1 > bild.width + 0.5) {
        if (b > a) g.drawImage(bild, x0, a - Math.round(top), Math.min(bild.width, x1) - x0, b - a, x0, a, Math.min(bild.width, x1) - x0, b - a);
        return;
      }
      g.drawImage(bild, x0, a - Math.round(top), x1 - x0, b - a, x0, a, x1 - x0, b - a);
    };
    const malen = (A) => {
      g.drawImage(A.himmel, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      streifen(A.berge, H * 0.5 + (state.camY - 120) * f * 0.1);
      streifen(A.wolken, H * 0.5 - (2150 - state.camY) * f * 0.62 - A.wolken.height / 2);
      streifen(A.stadt, H * 0.55 + (state.camY - 120) * f * 0.42);
    };
    const neu = sp.aussicht[sp.stimmung];
    if (sp.aussichtAlt && state.stimmungK < 1) {
      malen(sp.aussichtAlt);
      g.globalAlpha = glatt(state.stimmungK);
      malen(neu);
      g.globalAlpha = 1;
    } else malen(neu);
  }

  function geschossOben(i) {
    return Math.round(canvas.height / 2 - ((i + 1) * GESCHOSS - state.camY * FERN_Y) * sp.f);
  }

  function zeichneAussenUndMauer() {
    const W = canvas.width;
    const H = canvas.height;
    const f = sp.f;
    // Draussen, links und rechts des Turms.
    const links = px(-(WAND + MAUER)) + 1;
    const rechts = px(WAND + MAUER) - 1;
    if (links > 0) aussichtIn(0, 0, links, H);
    if (rechts < W) aussichtIn(rechts, 0, W, H);
    // Die Geschosse der Mauer, und durch ihre Öffnungen die Aussicht.
    const mitte = state.camY * FERN_Y;
    const halb = H / 2 / f;
    const i0 = Math.floor((mitte - halb) / GESCHOSS);
    const i1 = Math.floor((mitte + halb) / GESCHOSS);
    const x0 = px(-WAND);
    for (let i = i0; i <= i1; i += 1) {
      const oben = geschossOben(i);
      const art = geschossArt(i);
      OEFFNUNGEN[art].forEach((o) => {
        aussichtIn(px(o.x0) - 1, oben + (GESCHOSS - o.y1) * f - 1, px(o.x1) + 1, oben + (GESCHOSS - o.y0) * f + 1);
      });
      const bild = sp.geschosse[art];
      const a = Math.max(0, oben);
      const b = Math.min(H, oben + bild.height);
      if (b > a) g.drawImage(bild, 0, a - oben, bild.width, b - a, x0, a, bild.width, b - a);
    }
    // Unter dem Boden: Dunkel.
    const boden = py(BODEN_Y);
    if (boden < H) {
      g.fillStyle = "#0c0806";
      g.fillRect(x0, Math.max(0, boden), px(WAND) - x0, H - Math.max(0, boden));
    }
  }

  function zeichneKanten() {
    const H = canvas.height;
    const unten = state.camY - view.h / 2;
    const j0 = Math.floor(unten / KANTE_H);
    const j1 = Math.floor((state.camY + view.h / 2) / KANTE_H);
    const xl = px(-(WAND + MAUER));
    const xr = px(WAND - 14);
    for (let j = j0; j <= j1; j += 1) {
      const oben = py((j + 1) * KANTE_H);
      const a = Math.max(0, oben);
      const b = Math.min(H, oben + sp.kanteL.height);
      if (b <= a) continue;
      g.drawImage(sp.kanteL, 0, a - oben, sp.kanteL.width, b - a, xl, a, sp.kanteL.width, b - a);
      g.drawImage(sp.kanteR, 0, a - oben, sp.kanteR.width, b - a, xr, a, sp.kanteR.width, b - a);
    }
  }

  function zeichneBoden() {
    const oben = py(BODEN_Y) - Math.round(20 * sp.f);
    if (oben > canvas.height || oben + sp.boden.height < 0) return;
    g.drawImage(sp.boden, px(-(WAND + MAUER)), oben);
  }

  // Welche Seile im Bild sind (mit Glocke, Rad und Balken darüber).
  function seileImBild() {
    const unten = state.camY - view.h / 2 - L_SEIL - 70;
    const oben = state.camY + view.h / 2 + 40;
    const liste = [];
    planBis(state.k + 3);
    for (let k = Math.max(0, state.k - 6); ; k += 1) {
      planBis(k);
      const S = state.seile[k];
      if (S.Y - 60 > oben) break;
      if (S.Y + L_SEIL + 40 < unten) continue;
      liste.push(S);
      if (k > state.k + 40) break;
    }
    return liste;
  }

  const seilDreh = (S, t) => Math.sign(S.x) * ((seilY(S, t) - S.Y) / RAD);

  function zeichneGlockenstuhl(liste, t, licht) {
    const f = sp.f;
    const st = STIMMUNGEN[sp.stimmung] || STIMMUNGEN[0];
    const speichenFarbe = rgb(mix3([74, 46, 24], st.ton, st.tonA));
    const kranzFarbe = rgb(mix3([90, 58, 32], st.ton, st.tonA));
    g.save();
    g.beginPath();
    g.rect(px(-(WAND + 4)), 0, px(WAND + 4) - px(-(WAND + 4)), canvas.height);
    g.clip();
    liste.forEach((S) => {
      const sg = Math.sign(S.x);
      const axX = S.x + sg * RAD;
      const axY = S.Y + L_SEIL;
      // Nur, was im Bild ist: Die Glocke hängt bis gut 60 unter der Achse.
      if (axY < state.camY - view.h / 2 - 66 || axY > state.camY + view.h / 2 + 40) return;
      const w = seilDreh(S, t);
      g.setTransform(1, 0, 0, 1, 0, 0);
      // Der Balken bis in die Mauer.
      const balken = sg > 0 ? sp.balkenR : sp.balkenL;
      const by = py(axY) - Math.round(4 * f);
      if (sg > 0) g.drawImage(balken, px(axX - 2), by);
      else g.drawImage(balken, px(axX + 2) - balken.width, by);
      // Die Laterne am Balken, mit ihrem Schein.
      if (S.laterne) {
        const lx = (axX + sg * WAND) / 2;
        const ly = axY - 11;
        const flacker = 0.82 + 0.18 * Math.sin(state.zeit * 9 + S.k) * Math.sin(state.zeit * 13.7 + S.k * 2);
        g.globalAlpha = flacker * 0.85;
        g.drawImage(sp.schein, px(lx) - Math.round(sp.schein.width / 2), py(ly - 16) - Math.round(sp.schein.height / 2));
        g.globalAlpha = 1;
        g.drawImage(sp.laterne, px(lx) - Math.round(7 * f), py(ly));
      }
      // Die Glocke und das Rad drehen sich um die Achse.
      zeichneGlocke(px(axX), py(axY), w * 0.92, S.note);
      // Die Speichen drehen sich mit.
      const cx = px(axX);
      const cy = py(axY);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.strokeStyle = speichenFarbe;
      g.lineWidth = Math.max(1, 2.2 * f);
      g.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = w + (i * TAU) / 6;
        g.moveTo(cx + Math.cos(a) * 4 * f, cy + Math.sin(a) * 4 * f);
        g.lineTo(cx + Math.cos(a) * (RAD - 2) * f, cy + Math.sin(a) * (RAD - 2) * f);
      }
      g.stroke();
      // Der Kranz und die Nabe: Striche statt eines Bildes – ein Bild so
      // gross wie das Rad kostete auf dem Prozessor mehr als die Linie.
      g.strokeStyle = kranzFarbe;
      g.lineWidth = 3.4 * f;
      g.beginPath();
      g.arc(cx, cy, (RAD - 1.6) * f, 0, TAU);
      g.stroke();
      g.fillStyle = "#2a1e16";
      g.beginPath();
      g.arc(cx, cy, 4.6 * f, 0, TAU);
      g.fill();
      g.setTransform(1, 0, 0, 1, 0, 0);
    });
    g.restore();
    void licht;
  }

  // Der Klang einer Glocke als Ring, der sich von ihr ausbreitet.
  function zeichneWellen() {
    if (!state.wellen?.length) return;
    g.lineWidth = Math.max(1, view.s * 0.9);
    state.wellen.forEach((w) => {
      const k = 1 - w.leben / w.max;
      g.strokeStyle = `rgba(255, 236, 180, ${0.45 * (1 - k)})`;
      g.beginPath();
      g.arc(bildX(w.x), bildY(w.y), Math.max(0.5, (12 + k * 70) * view.s), 0, TAU);
      g.stroke();
    });
  }

  // Die Seile mit ihren Wollgriffen. Über dem Griff ist das Seil vereist.
  function zeichneSeile(liste, t) {
    const s = view.s;
    liste.forEach((S) => {
      const x = bildX(S.x);
      const yg = seilY(S, t);
      const oben = bildY(S.Y + L_SEIL);
      const griffOben = bildY(yg + S.g);
      const griffUnten = bildY(yg - S.g);
      g.strokeStyle = "#c9ad80";
      g.lineWidth = Math.max(1, 1.5 * s);
      g.beginPath();
      g.moveTo(x, oben);
      g.lineTo(x, griffOben);
      g.stroke();
      g.strokeStyle = "rgba(80, 56, 30, 0.6)";
      g.lineWidth = Math.max(0.5, 0.5 * s);
      g.beginPath();
      g.moveTo(x + 0.45 * s, oben);
      g.lineTo(x + 0.45 * s, griffOben);
      g.stroke();
      // Reif und Eis auf dem Seil
      g.fillStyle = "rgba(235, 245, 255, 0.85)";
      g.beginPath();
      for (let y = griffOben - 4 * s; y > oben + 2 * s; y -= 7 * s) {
        const n = Math.round((griffOben - y) / (7 * s));
        g.rect(x - 0.9 * s + (n % 2) * 0.8 * s, y, 1.1 * s, 1.4 * s);
      }
      g.fill();
      // Der Wollgriff (vorgemalt): gestreift, rund an den Enden, mit Quaste.
      const [fa] = GRIFFE[S.farbe];
      const bild = griffBild(S.farbe, S.g);
      g.setTransform(1, 0, 0, 1, 0, g.getTransform().f);
      g.drawImage(bild, Math.round(x * view.dpr - bild.width / 2), Math.round(griffOben * view.dpr));
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, g.getTransform().f);
      // Die Quaste darunter
      g.strokeStyle = fa;
      g.lineWidth = Math.max(0.6, 0.7 * s);
      g.beginPath();
      for (let i = -1; i <= 1; i += 1) {
        g.moveTo(x + i * 0.9 * s, griffUnten);
        g.lineTo(x + i * 1.4 * s, griffUnten + 3.2 * s);
      }
      g.stroke();
    });
  }

  // --- Der Glöcknerjunge ---------------------------------------------------
  /*
   * In Einheiten, die Hände bei (0, 0), y nach oben. Er hängt darunter:
   * Kopf zwischen den Armen, Mantel, Schal, Beine.
   *
   *   pose  "haengt" (pendel: Winkel), "flug" (k: 0 … 1 des Sprungs, dir),
   *         "sturz" (dreh)
   */
  function zeichneJunge(sx, sy, s, pose, wahl = {}) {
    const { geist = null, alpha = 1, pendel = 0, k = 0, dir = 1, dreh = 0, ohneMuetze = false } = wahl;
    const rot = geist || "#d0202e";
    const rotDunkel = geist || "#8a1220";
    const mantel = geist || "#2f5a3c";
    const mantelDunkel = geist || "#1d3a26";
    const haut = geist || "#f2cda8";
    const hose = geist || "#4a3424";
    const weiss = geist || "#f8f4ec";
    g.save();
    g.globalAlpha = alpha;
    g.translate(sx, sy);
    g.scale(s, -s);
    let w = pendel;
    if (pose === "flug") w = -dir * (0.35 - 0.6 * k);
    if (pose === "sturz") w = dreh;
    g.rotate(-w);
    g.lineCap = "round";
    g.lineJoin = "round";
    const glied = (x0, y0, x1, y1, x2, y2, dick, farbe) => {
      g.strokeStyle = farbe;
      g.lineWidth = dick;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    };
    // Im Flug zieht er die Knie an, im Sturz strampelt er.
    const anziehen = pose === "flug" ? Math.sin(Math.min(1, k * 1.4) * Math.PI) : 0;
    const zappel = pose === "sturz" ? Math.sin(state.zeit * 18) : 0;
    const schwing = pose === "haengt" ? Math.sin(state.zeit * 2.6) * 0.8 : 0;
    // Beine
    glied(-1.9, -21, -2.4 - anziehen * 3 + zappel, -27 + anziehen * 4, -2.2 + schwing - anziehen * 1, -32.5 + anziehen * 7, 3.2, hose);
    glied(1.9, -21, 2.6 + anziehen * 2 - zappel, -27 + anziehen * 5, 2.4 - schwing + anziehen * 3, -32.5 + anziehen * 8, 3.2, hose);
    g.fillStyle = geist || "#1a1210";
    [[-2.2 + schwing - anziehen, -33 + anziehen * 7], [2.4 - schwing + anziehen * 3, -33 + anziehen * 8]].forEach(([fx, fy]) => {
      g.beginPath();
      g.ellipse(fx + 0.6, fy, 2.2, 1.4, 0, 0, TAU);
      g.fill();
    });
    // Der Mantel
    g.fillStyle = mantel;
    g.beginPath();
    g.moveTo(-4.2, -8.6);
    g.lineTo(4.2, -8.6);
    g.quadraticCurveTo(5.2, -16, 4.8, -22.4);
    g.lineTo(-4.8, -22.4);
    g.quadraticCurveTo(-5.2, -16, -4.2, -8.6);
    g.closePath();
    g.fill();
    if (!geist) {
      g.fillStyle = mantelDunkel;
      g.fillRect(-0.5, -22.4, 1, 13.4);
      g.fillStyle = "#e8c070";
      for (let i = 0; i < 3; i += 1) {
        g.beginPath();
        g.arc(1.4, -12 - i * 3.4, 0.55, 0, TAU);
        g.fill();
      }
      g.fillStyle = "rgba(255, 220, 160, 0.16)";
      g.fillRect(-4.2, -22, 1.8, 13);
    }
    // Die Arme hinauf zu den Händen (im Flug nach vorn gestreckt).
    const reich = pose === "flug" ? 1 : 0;
    const arm = (seite) => {
      const hx = seite * (pose === "sturz" ? 5 + zappel * 2 : 1.3) + reich * dir * 1.5;
      const hy = pose === "sturz" ? -4 - seite * zappel * 2 : 0;
      glied(seite * 3.6, -9.4, seite * 3.4 + reich * dir, -4.6, hx, hy, 2.8, mantel);
      g.fillStyle = seite < 0 ? rot : weiss;
      g.beginPath();
      g.arc(hx, hy, 1.5, 0, TAU);
      g.fill();
    };
    arm(-1);
    arm(1);
    // Der Schal, im Flug flatternd.
    g.strokeStyle = rot;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-3.2, -9);
    g.lineTo(3.2, -9);
    g.stroke();
    const flattern = pose === "flug" || pose === "sturz" ? 1 : 0.25;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(-2.4, -9.4);
    g.quadraticCurveTo(-6 - flattern * 3 * dir, -11 + Math.sin(state.zeit * 14) * flattern, -9 - flattern * 5 * dir, -10 + Math.sin(state.zeit * 11) * flattern * 1.6);
    g.stroke();
    // Der Kopf zwischen den Armen
    g.fillStyle = haut;
    g.beginPath();
    g.arc(0, -5.6, 3.2, 0, TAU);
    g.fill();
    if (!geist) {
      g.fillStyle = "#2a1a10";
      g.beginPath();
      g.arc(-1.1, -5.2, 0.42, 0, TAU);
      g.arc(1.2, -5.2, 0.42, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(230, 110, 100, 0.55)";
      g.beginPath();
      g.arc(-2, -6.4, 0.8, 0, TAU);
      g.arc(2, -6.4, 0.8, 0, TAU);
      g.fill();
    }
    // Die Zipfelmütze
    if (!ohneMuetze) muetze(0, -2.8, 0, rot, rotDunkel, weiss, dir);
    g.restore();
  }

  function muetze(x, y, w, rot, rotDunkel, weiss, dir = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(w);
    g.fillStyle = rot;
    g.beginPath();
    g.moveTo(-3.4, -0.6);
    g.quadraticCurveTo(-1, 3.4, 2.6 * dir, 4.6);
    g.quadraticCurveTo(4.6 * dir, 4.2, 5.4 * dir, 2.2);
    g.quadraticCurveTo(2.6 * dir, 2.4, 3.4, -0.6);
    g.closePath();
    g.fill();
    g.fillStyle = weiss;
    g.beginPath();
    g.roundRect(-3.8, -1.4, 7.6, 1.8, 0.8);
    g.fill();
    g.beginPath();
    g.arc(5.6 * dir, 2, 1.3, 0, TAU);
    g.fill();
    g.fillStyle = rotDunkel;
    g.fillRect(-3.4, 0.4, 6.8, 0.5);
    g.restore();
  }

  function zeichneFigur() {
    const ort = seinOrt();
    const sx = bildX(ort.x);
    const sy = bildY(ort.y);
    if (state.sturz) {
      const f = state.sturz;
      zeichneJunge(sx, sy, view.s, "sturz", { dreh: f.dreh, ohneMuetze: true, dir: f.dir });
      if (f.hutY > -1e4) {
        g.save();
        g.translate(bildX(f.hutX), bildY(f.hutY));
        g.scale(view.s, -view.s);
        muetze(0, 0, f.hutDreh, "#d0202e", "#8a1220", "#f8f4ec", f.dir);
        g.restore();
      }
      return;
    }
    if (state.haltung === "flug") {
      const fl = state.flug;
      const dir = fl ? Math.sign(fl.b.vx) : flugRichtung();
      const k = fl ? clamp((state.uhr - fl.b.tr) / fl.b.tf, 0, 1) : 0.5;
      zeichneJunge(sx, sy, view.s, "flug", { k, dir });
      return;
    }
    // Er hängt: Das Seil schwingt, er pendelt leise mit.
    const S = seilBei(state.k);
    const a = seilV(S, state.uhr);
    zeichneJunge(sx, sy, view.s, "haengt", { pendel: Math.sin(state.zeit * 1.9) * 0.05 + clamp(a / 2000, -0.08, 0.08), dir: -Math.sign(S.x) || 1 });
  }

  function flugRichtung() {
    const A = seilBei(state.k);
    const B = seilBei(state.k + 1);
    return Math.sign(B.x - A.x) || 1;
  }

  // Die Gegner als Geist (geist.js): ein Glöckner aus Licht.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const namen = [];
    const mein = seinOrt();
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10;
      const y = o.b / 10;
      const sx = bildX(x);
      const sy = bildY(y);
      if (sy < -60 || sy > view.cssH + 80 || sx < -60 || sx > view.cssW + 60) return;
      const flug = (Math.round(o.c) & 1) === 1;
      zeichneJunge(sx, sy, view.s, flug ? "flug" : "haengt", { geist: o.farbe, alpha: 0.55 * o.blass, k: 0.5, dir: x < 0 ? 1 : -1 });
      // Wie viele Glocken er voraus ist: am Höhenunterschied gemessen.
      const glocken = Math.round((y - mein.y) / DY_Z);
      namen.push({ ...o, sx, sy: sy + 6 * view.s, weit: `${glocken > 0 ? "+" : ""}${glocken}` });
    });
    window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
  }

  // --- Die Vögel -------------------------------------------------------------
  function zeichneVoegel(liste, t) {
    liste.forEach((S) => {
      const v = S.vogel;
      if (!v || t < v.t0 - VOGEL_VOR || t > v.t1) return;
      const fliegt = t >= v.t0;
      const x = fliegt ? vogelX(v, t) : v.x0;
      const y = fliegt ? vogelY(v, t) : v.y;
      // Den Abflug hört man – einmal, und nur, wenn er im Bild ist.
      if (fliegt && state.phase !== "bereit" && !state.vogelGehoert.has(S.k)) {
        state.vogelGehoert.add(S.k);
        const sy = bildY(y);
        if (sy > -20 && sy < view.cssH + 20) klang()?.ton?.("glockenturm.taube");
      }
      const flattern = fliegt ? Math.sin(t * 34) : t > v.t0 - 0.45 ? Math.sin(t * 40) * 0.8 : -1;
      if (!fliegt) {
        // Der Sims, auf dem er sitzt.
        g.fillStyle = "#5a4a3c";
        g.fillRect(bildX(v.x0 - v.dir * 4) - 8 * view.s, bildY(y - VOGEL_R + 0.5), 16 * view.s, 2.6 * view.s);
      }
      zeichneVogel(bildX(x), bildY(y), view.s, v.art, v.dir, flattern, fliegt);
    });
  }

  function zeichneVogel(sx, sy, s, art, dir, flattern, fliegt) {
    g.save();
    g.translate(sx, sy);
    g.scale(s * dir, -s);
    const eule = art === "eule";
    const leib = eule ? "#7a5a3a" : "#8a92a8";
    const dunkel = eule ? "#4a321c" : "#5a6278";
    // Flügel
    const fl = flattern;
    g.fillStyle = dunkel;
    g.beginPath();
    g.moveTo(-1, 1);
    g.quadraticCurveTo(-4, 4 + fl * 7, -9, 1 + fl * 10);
    g.quadraticCurveTo(-4, 1 + fl * 3, 2, 0);
    g.closePath();
    g.fill();
    // Leib
    g.fillStyle = leib;
    g.beginPath();
    g.ellipse(0, 0, eule ? 5.4 : 6.2, eule ? 5.6 : 3.8, eule ? 0 : 0.1, 0, TAU);
    g.fill();
    if (!eule) {
      g.fillStyle = "#6a7a8a";
      g.beginPath();
      g.moveTo(-5, 0.6);
      g.lineTo(-9.5, 2.2);
      g.lineTo(-9.2, -0.6);
      g.closePath();
      g.fill();
      g.fillStyle = "#9aa6c0";
      g.beginPath();
      g.arc(5, 2.6, 2.6, 0, TAU);
      g.fill();
      g.fillStyle = "#6ad0a0";
      g.fillRect(3, 0.6, 3, 1.2);
      g.fillStyle = "#e8a060";
      g.beginPath();
      g.moveTo(7.4, 2.8);
      g.lineTo(9.2, 2.2);
      g.lineTo(7.4, 1.8);
      g.closePath();
      g.fill();
      g.fillStyle = "#1a1010";
      g.beginPath();
      g.arc(5.8, 3.2, 0.5, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = "#c8a878";
      g.beginPath();
      g.ellipse(0.8, -0.6, 3.2, 3.6, 0, 0, TAU);
      g.fill();
      g.fillStyle = leib;
      g.beginPath();
      g.moveTo(-3.6, 4.4);
      g.lineTo(-2.4, 7.2);
      g.lineTo(-1, 4.6);
      g.moveTo(3.6, 4.4);
      g.lineTo(2.4, 7.2);
      g.lineTo(1, 4.6);
      g.fill();
      ["#ffd24a", "#ffd24a"].forEach((farbe, i) => {
        const ex = i ? 2.2 : -1.2;
        g.fillStyle = "rgba(255, 220, 90, 0.35)";
        g.beginPath();
        g.arc(ex, 2.6, 2.2, 0, TAU);
        g.fill();
        g.fillStyle = farbe;
        g.beginPath();
        g.arc(ex, 2.6, 1.3, 0, TAU);
        g.fill();
        g.fillStyle = "#1a1010";
        g.beginPath();
        g.arc(ex, 2.6, 0.55, 0, TAU);
        g.fill();
      });
    }
    // Der vordere Flügel
    g.fillStyle = fliegt ? leib : dunkel;
    g.beginPath();
    g.moveTo(-1, 1.6);
    g.quadraticCurveTo(-2, 5 + fl * 9, -6, 3 + fl * 12);
    g.quadraticCurveTo(-1, 2 + fl * 4, 3, 1.2);
    g.closePath();
    g.fill();
    g.restore();
  }

  // --- Hinweise: der Reif um die Hände, der Bogen im Einstieg ----------------
  function zeichneReif() {
    if (state.haltung !== "haengt" || state.phase !== "spiel") return;
    const S = seilBei(state.k);
    const rest = S.tend - state.uhr;
    const VOR = 0.9;
    if (rest > VOR || rest < 0) return;
    const ort = seinOrt();
    const k = 1 - rest / VOR;
    const r = (9 + 2 * Math.sin(state.zeit * 20) * k) * view.s;
    g.lineWidth = Math.max(1.6, 1.8 * view.s);
    g.strokeStyle = `rgba(210, 235, 255, ${0.35 + 0.5 * k})`;
    g.beginPath();
    g.arc(bildX(ort.x), bildY(ort.y), r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k));
    g.stroke();
    g.fillStyle = `rgba(230, 245, 255, ${0.7 * k})`;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + state.zeit;
      g.fillRect(bildX(ort.x) + Math.cos(a) * r - 0.8, bildY(ort.y) + Math.sin(a) * r - 0.8, 1.6, 1.6);
    }
  }

  // Im Einstieg zeigt ein Bogen aus Punkten, wohin er jetzt flöge – grün,
  // wenn er drüben den Griff erwischt. Nach drei Glocken ist er weg.
  function zeichneVorschau() {
    if (state.haltung !== "haengt" || (state.phase !== "spiel" && state.phase !== "bereit")) return;
    const alpha = state.k <= 2 ? 1 : 0;
    if (alpha <= 0) return;
    const A = seilBei(state.k);
    const B = seilBei(state.k + 1);
    const t = state.uhr;
    const b = bahn(A, B, t);
    const d = abstand(A, B, t);
    const trifft = Math.abs(d) <= B.g;
    g.fillStyle = trifft ? `rgba(140, 255, 160, ${0.85 * alpha})` : `rgba(255, 255, 255, ${0.35 * alpha})`;
    for (let i = 1; i <= 12; i += 1) {
      const p = bahnOrt(b, (b.tf * i) / 12);
      g.beginPath();
      g.arc(bildX(p.x), bildY(p.y), Math.max(1.2, 1.1 * view.s), 0, TAU);
      g.fill();
    }
  }

  // --- Schnee, Funken, Schrift ---------------------------------------------
  const FLOCKEN = Array.from({ length: 70 }, (_, i) => ({
    x: hash01(i * 2.9 + 4), y: hash01(i * 6.1 + 7), r: 0.6 + hash01(i * 8.3) * 1.3, v: 0.03 + hash01(i * 4.7) * 0.05, w: hash01(i * 1.3) * 6,
  }));

  function zeichneSchnee(licht) {
    if (ruhig()) return;
    const W = view.cssW;
    const H = view.cssH;
    const n = Math.round(FLOCKEN.length * clamp(licht.schnee / 1.5, 0.15, 1));
    g.fillStyle = "rgba(245, 248, 255, 0.75)";
    g.beginPath();
    for (let i = 0; i < n; i += 1) {
      const fl = FLOCKEN[i];
      const y = ((fl.y + state.zeit * fl.v + (state.camY * view.s * 0.6) / H) % 1 + 1) % 1;
      const x = ((fl.x + state.zeit * 0.012 + Math.sin(state.zeit * 0.7 + fl.w) * 0.02) % 1 + 1) % 1;
      const r = fl.r * Math.max(1, view.s * 0.55);
      g.rect(x * W - r, y * H - r, 2 * r, 2 * r);
    }
    g.fill();
  }

  function zeichneTeile() {
    if (!state.teile.length) return;
    state.teile.forEach((t) => {
      const k = clamp(t.leben / t.max, 0, 1);
      g.globalAlpha = k;
      g.fillStyle = t.farbe;
      g.beginPath();
      g.arc(bildX(t.x), bildY(t.y), Math.max(0.6, t.r * view.s * (0.5 + 0.5 * k)), 0, TAU);
      g.fill();
    });
    g.globalAlpha = 1;
  }

  function zeichneSchriften() {
    if (!state.schriften.length) return;
    const ort = seinOrt();
    g.textAlign = "center";
    g.textBaseline = "middle";
    state.schriften.forEach((t) => {
      const k = clamp(t.leben / t.max, 0, 1);
      const gross = Math.round(clamp(t.gross * view.s * 0.42, 12, 30));
      g.font = `900 ${gross}px system-ui, sans-serif`;
      const halb = g.measureText(t.text).width / 2 + 8;
      let x;
      let y;
      if (t.oben) {
        x = view.cssW / 2;
        y = view.frei + 46 + (1 - k) * -6;
      } else {
        x = clamp(bildX(ort.x * 0.4), halb, view.cssW - halb);
        y = bildY(ort.y + 16) - (1 - k) * 12 * view.s;
      }
      g.globalAlpha = Math.min(1, k * 2.4);
      g.lineWidth = Math.max(3, gross * 0.22);
      g.strokeStyle = "rgba(14, 10, 24, 0.9)";
      g.strokeText(t.text, x, y);
      g.fillStyle = t.farbe;
      g.fillText(t.text, x, y);
    });
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !sp) return;
    const wackel = ruhig() ? 0 : Math.sin(state.zeit * 60) * 4 * state.stoss;
    const licht = lichtJetzt();
    const t = state.uhr;
    const liste = seileImBild();
    g.setTransform(1, 0, 0, 1, 0, Math.round(wackel * view.dpr));
    g.globalAlpha = 1;
    zeichneAussenUndMauer();
    zeichneGlockenstuhl(liste, t, licht);
    g.setTransform(1, 0, 0, 1, 0, Math.round(wackel * view.dpr));
    zeichneKanten();
    zeichneBoden();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, Math.round(wackel * view.dpr));
    zeichneWellen();
    zeichneSeile(liste, t);
    zeichneVorschau();
    zeichneVoegel(liste, t);
    zeichneGeister();
    zeichneFigur();
    zeichneReif();
    zeichneTeile();
    zeichneSchnee(licht);
    zeichneSchriften();
  }

  // ---------------------------------------------------------------------------
  // Was aufstiebt
  // ---------------------------------------------------------------------------
  function teile(art, x, y, n, kraft) {
    if (ruhig()) return;
    const farben = { funke: ["#fff2b8", "#ffd27a", "#ffe9a3"], stern: ["#fff8d8", "#ffe27a", "#ffffff"], feder: ["#c8cede", "#9aa6c0", "#eef0f8"], reif: ["#e8f4ff", "#cfe6ff", "#ffffff"] };
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU;
      const v = (10 + Math.random() * 30) * kraft;
      const leben = 0.35 + Math.random() * 0.5;
      const auswahl = farben[art] || farben.funke;
      state.teile.push({
        art, x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v + 12 * kraft,
        r: art === "feder" ? 1.4 + Math.random() * 1.2 : 0.6 + Math.random() * 0.7, leben, max: leben,
        farbe: auswahl[Math.floor(Math.random() * auswahl.length)],
      });
    }
    if (state.teile.length > 160) state.teile.splice(0, state.teile.length - 160);
  }

  function schrift(text, farbe, gross, oben = false) {
    const neu = { text, farbe, gross, oben, leben: oben ? 1.6 : 0.8, max: oben ? 1.6 : 0.8 };
    state.schriften = state.schriften.filter((s) => s.oben !== oben);
    state.schriften.push(neu);
  }

  function welle(S) {
    state.wellen = state.wellen || [];
    state.wellen.push({ x: S.x + Math.sign(S.x) * RAD, y: S.Y + L_SEIL - glockeHoch(S.note) * 0.6, leben: 0.9, max: 0.9 });
    if (state.wellen.length > 6) state.wellen.shift();
  }

  // ---------------------------------------------------------------------------
  // Loslassen, fliegen, greifen, stürzen
  // ---------------------------------------------------------------------------
  // Was in der Aufzeichnung steht (c): ob er gerade fliegt (1), woran er
  // gestürzt ist (2 × (Platz in STURZ_ART + 1)) und wie oft er perfekt
  // gegriffen hat (mal 16).
  function ortC(warum = "") {
    return (state.haltung === "flug" ? 1 : 0) + 2 * (STURZ_ART.indexOf(warum) + 1) + 16 * state.perfekte;
  }

  function melden(warum = "") {
    if (state.phase !== "spiel") return;
    const ort = seinOrt();
    gegner?.takt(state.punkte, { a: Math.round(ort.x * 10), b: Math.round(ort.y * 10), c: ortC(warum) });
  }

  // Wie ein Sprung zur Zeit t von Seil k ausginge: "" (er greift), "hoch",
  // "tief" oder der Vogel, und wann (ende, nach dem Loslassen).
  function sprungBei(k, t) {
    const A = seilBei(k);
    const B = seilBei(k + 1);
    const b = bahn(A, B, t);
    const d = abstand(A, B, t);
    let art = Math.abs(d) <= B.g ? "" : d > 0 ? "hoch" : "tief";
    let ende = b.tf;
    const treffer = vogelTrifft(A.vogel, A, B, t);
    if (treffer) {
      art = A.vogel.art;
      ende = treffer.t - t;
    }
    return { b, d, art, ende, g: B.g };
  }

  function loslassen(t) {
    const r = sprungBei(state.k, t);
    state.flug = { b: r.b, vonK: state.k, art: r.art, d: r.d, ende: r.ende, g: r.g };
    state.haltung = "flug";
    klang()?.ton?.("glockenturm.sprung");
    return r;
  }

  function greifen() {
    const fl = state.flug;
    const B = seilBei(fl.vonK + 1);
    const t = fl.b.tr + fl.b.tf;
    state.k = fl.vonK + 1;
    state.punkte += 1;
    shell.setCount(state.punkte);
    state.haltung = "haengt";
    state.flug = null;
    state.greifT = t;
    state.greifDy = fl.d;
    const ab = Math.abs(fl.d);
    if (ab <= PERFEKT) {
      state.perfekte += 1;
      state.serie += 1;
      state.serieBest = Math.max(state.serieBest, state.serie);
      schrift(state.serie >= 3 ? `Perfekt ×${state.serie}` : "Perfekt!", "#ffe08a", state.serie >= 3 ? 38 : 34);
      teile("stern", B.x, seilY(B, t), 12, 0.9);
      if (state.phase === "spiel") kids()?.vibrate?.(8);
    } else {
      state.serie = 0;
      if (ab > KNAPP_ANTEIL * fl.g) {
        state.knappe += 1;
        klang()?.ton?.("glockenturm.knapp");
        schrift("Knapp!", "#cfe6ff", 30);
      }
      teile("funke", B.x, seilY(B, t), 6, 0.6);
    }
    glockeAn(state.k, state.serie);
    welle(B);
    neueStimmung();
  }

  // Eine neue Stimmung im Turm – angesagt, mit einer Harfe.
  function neueStimmung() {
    const st = stimmungBei(state.punkte);
    if (st === state.stimmung) return;
    state.stimmung = st;
    state.stimmungK = 0;
    spritesToenen();
    klang()?.ton?.("glockenturm.stimmung");
    schrift(STIMMUNGEN[st].name, rgb(mix3(STIMMUNGEN[st].licht, [255, 255, 255], 0.45)), 40, true);
  }

  function flugTakt() {
    const fl = state.flug;
    if (state.haltung !== "flug" || !fl) return;
    if (state.uhr - fl.b.tr < fl.ende) return;
    if (!fl.art) {
      greifen();
      return;
    }
    const ort = bahnOrt(fl.b, fl.ende);
    sturz(fl.art, false, ort, { vx: fl.b.vx, vy: fl.b.vy - SCHWERE * fl.ende });
  }

  function sturz(warum, nurBild = false, ort = seinOrt(), tempo = null) {
    if (state.haltung === "sturz" && state.sturz) return;
    // In die Aufzeichnung: woran er gestürzt ist. Danach steht der Ort
    // still – geist.js schreibt ihn weiter, bis die Tafel kommt.
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(ort.x * 10), b: Math.round(ort.y * 10), c: ortC(warum) });
    const dir = tempo ? Math.sign(tempo.vx) || 1 : -Math.sign(ort.x) || 1;
    let vx = 0;
    let vy = 0;
    if (warum === "hoch") { vx = -dir * 34; vy = 30; }
    else if (warum === "tief") { vx = (tempo?.vx || 0) * 0.6; vy = Math.min(0, tempo?.vy || 0); }
    else if (warum === "taube" || warum === "eule") { vx = -dir * 26; vy = 46; }
    else { vx = -Math.sign(ort.x) * 6; vy = -6; }
    state.haltung = "sturz";
    state.flug = null;
    state.sturz = {
      warum, x: ort.x, y: ort.y, vx, vy, dir,
      dreh: 0, drehV: (warum === "lange" ? 1.6 : 4.2) * -dir,
      hutX: ort.x, hutY: ort.y - 3, hutVx: -dir * 18, hutVy: 60, hutDreh: 0, liegt: false,
    };
    state.stoss = 1;
    klangAus();
    klang()?.ton?.("glockenturm.sturz");
    klang()?.ton?.("glockenturm.fall", { verzoegerung: 0.12 });
    kids()?.vibrate?.([30, 40, 60]);
    if (warum === "taube" || warum === "eule") teile("feder", ort.x, ort.y - MITTE, 14, 1.1);
    else if (warum === "lange") teile("reif", ort.x, ort.y, 12, 0.7);
    else teile("funke", ort.x, ort.y, 10, 1);
    if (nurBild || state.phase === "zuschauen") return;
    stepTimer = window.setTimeout(finish, ruhig() ? 500 : STURZ_MS);
  }

  function sturzTakt(dt) {
    const f = state.sturz;
    if (!f) return;
    // Die Glocken schwingen weiter – nur zählt nichts mehr.
    state.uhr += dt;
    if (!f.liegt) {
      f.vy -= SCHWERE * 0.9 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.dreh += f.drehV * dt;
      f.x = clamp(f.x, -WAND + 8, WAND - 8);
      // Unten fängt ihn der Boden der Glockenstube.
      if (f.y - BOY_H < BODEN_Y) {
        f.y = BODEN_Y + BOY_H * 0.25;
        f.liegt = true;
        f.dreh = -f.dir * 1.45;
        state.stoss = 0.8;
      }
    }
    f.hutVy -= 300 * dt;
    f.hutX += f.hutVx * dt;
    f.hutY = Math.max(BODEN_Y + 2, f.hutY + f.hutVy * dt);
    f.hutDreh += 6 * dt;
  }

  // Die Spielzeit läuft. Was geschieht, hängt nur an ihr.
  function physik(dt) {
    if (state.haltung === "sturz") return;
    state.uhr += dt;
    if (state.haltung === "flug") {
      flugTakt();
      return;
    }
    // Er hängt: Werden ihm die Hände kalt?
    const S = seilBei(state.k);
    if (state.uhr > S.tend) sturz("lange");
  }

  // Der Tipp – zu der Zeit, zu der er geschah (jetzt, wie performance.now).
  function tippen(jetzt) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.haltung === "sturz") return;
    if (Number.isFinite(jetzt) && last) {
      const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
      if (mehr > 0) {
        physik(mehr);
        voraus += mehr;
      }
      if (state.haltung === "sturz") return;
    }
    // Im Flug zählt kein Tipp.
    if (state.haltung !== "haengt") return;
    loslassen(state.uhr);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  const schau = { erst: true, flug: false };

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    schau.erst = true;
    schau.flug = false;
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    if (state.haltung !== "sturz") {
      const c = Math.max(0, Math.round(s.c));
      const flug = (c & 1) === 1;
      const art = STURZ_ART[((c >> 1) & 7) - 1] || "";
      const perfekte = c >> 4;
      const erst = schau.erst;
      schau.erst = false;
      // Die Spielzeit der Aufzeichnung: Die Glocken schwingen, wie sie damals schwangen.
      state.uhr = Math.max(0, s.t / 1000);
      const ort = { x: s.a / 10, y: s.b / 10 };
      state.schauOrt = ort;
      const punkte = Math.max(0, Math.floor(s.punkte));
      if (punkte > state.punkte) {
        state.punkte = punkte;
        state.k = punkte;
        shell.setCount(punkte);
        if (perfekte > state.perfekte) {
          state.serie += 1;
          schrift(state.serie >= 3 ? `Perfekt ×${state.serie}` : "Perfekt!", "#ffe08a", 34);
        } else state.serie = 0;
        if (!erst) {
          glockeAn(state.k, state.serie);
          welle(seilBei(state.k));
        }
        neueStimmung();
      }
      state.k = punkte;
      state.perfekte = Math.max(state.perfekte, perfekte);
      if (flug && !schau.flug && !erst) klang()?.ton?.("glockenturm.sprung");
      schau.flug = flug;
      state.haltung = flug ? "flug" : "haengt";
      state.flug = null;
      state.greifT = -10;
      klangStellen();
      if (art) {
        // Hier ist er gestürzt: dort, wo die Aufzeichnung steht.
        const dir = flugRichtung();
        state.haltung = "haengt";
        sturz(art, true, ort, flug || art !== "lange" ? { vx: dir * VX, vy: 0 } : null);
      }
    }
    zuschauer.weiter();
    if (state.haltung !== "sturz" && zuschauer.fertig?.()) {
      if (zuschauer.live) klangAus();
      else sturz("lange", true, seinOrt());
    }
    if (state.haltung === "sturz") sturzTakt(dt);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function takt(dt, strecke = dt) {
    state.zeit += dt;
    if (state.stoss > 0) state.stoss = Math.max(0, state.stoss - dt * 3.2);
    if (state.stimmungK < 1) state.stimmungK = Math.min(1, state.stimmungK + dt / 1.6);

    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
    } else if (state.haltung === "sturz") {
      sturzTakt(dt);
    } else if (state.phase === "spiel") {
      if (strecke > 0) physik(strecke);
      klangStellen();
    }

    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.vy -= 90 * dt;
      t.vx *= 1 - 2 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.leben -= dt;
      if (t.leben <= 0) state.teile.splice(i, 1);
    }
    for (let i = state.schriften.length - 1; i >= 0; i -= 1) {
      state.schriften[i].leben -= dt;
      if (state.schriften[i].leben <= 0) state.schriften.splice(i, 1);
    }
    if (state.wellen) {
      for (let i = state.wellen.length - 1; i >= 0; i -= 1) {
        state.wellen[i].leben -= dt;
        if (state.wellen[i].leben <= 0) state.wellen.splice(i, 1);
      }
    }

    // Die Kamera folgt ihm weich – beim Sturz bleibt sie stehen.
    if (state.haltung !== "sturz") {
      const ort = seinOrt();
      const zy = camYZiel(ort.y);
      state.camY += (zy - state.camY) * (1 - Math.exp(-(state.phase === "bereit" ? 40 : 4.5) * dt));
    }

    if (state.phase === "spiel" && state.haltung !== "sturz") melden();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const strecke = Math.max(0, dt - voraus);
    voraus = 0;
    messen();
    takt(dt, strecke);
    zeichnen();
  }

  // Die Runde beginnt: mit dem ersten Tipp (die Glocken läuten los) – oder
  // im Live-Modus zum gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.uhr = 0;
    shell.setPhase("play");
    gegner?.los();
    klangAn();
    glockeAn(0);
    welle(seilBei(0));
    kids()?.vibrate?.(8);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    klangAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.phase = "bereit";
    state.haltung = "haengt";
    state.uhr = 0;
    state.punkte = 0;
    state.k = 0;
    state.perfekte = 0;
    state.knappe = 0;
    state.serie = 0;
    state.serieBest = 0;
    state.seile = [];
    state.flug = null;
    state.sturz = null;
    state.greifT = -10;
    state.greifDy = 0;
    state.teile = [];
    state.schriften = [];
    state.wellen = [];
    state.zeit = 0;
    state.stoss = 0;
    state.stimmung = 0;
    state.stimmungK = 1;
    state.schauOrt = null;
    state.vogelGehoert = new Set();
    if (sp) { sp.stimmung = -1; sp.aussichtAlt = null; }
    planBis(8);
    voraus = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt gt-prompt", "Tippen heisst loslassen und springen – zum nächsten Seil. Nur der Wollgriff hält. Der erste Tipp läutet los.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    spritesToenen();
    state.camY = camYZiel(seinOrt().y);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 160 + ziel * 10);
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

  function finish() {
    clearStep();
    stopLoop();
    klangAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    const vorher = Number(store.read()?.scores?.[0]) || 0;
    const rekord = punkte > vorher;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const warum = WARUM[state.sturz?.warum] || "";
    shell.showResult({
      label: "Deine Glocken",
      points: punkte,
      detail: rekord ? "Neuer Rekord!" : `${warum ? `${warum} · ` : ""}${state.perfekte} perfekt`,
      geist,
    });
    if (rekord) host.querySelector(".cm-result-detail")?.classList.add("gt-rekord");
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Glockenturm",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "bellTower", fassung: "t2", zufall, einheit: "Glocken", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    // Aufgezeichnet wird nach der Spielzeit (uhr): Beim Zuschauen schwingen
    // die Glocken nach ihr – auch wenn das Spiel einmal ruckelte.
    gegner = window.LernappGeist?.fuer?.({ spiel: "bellTower", host, art: "tempo", alle: true, zufall, fassung: "t2", uhr: () => state.uhr * 1000 }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Tipp irgendwo aufs Bild: Er lässt los. Nur Knöpfe bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const t = Math.abs(performance.now() - event.timeStamp) < 250 ? event.timeStamp : performance.now();
    tippen(t);
  });

  const TASTEN = new Set([" ", "Enter", "ArrowUp"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    tippen(performance.now());
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });

  // Für die Prüfskripte und die Vorführung.
  window.LernappGlockenturm = {
    XS, VX, SCHWERE, V0, BOY_H, PERFEKT, KNAPP_ANTEIL, EINSTIEG, SETTLE, VOGEL_AB, MELODIE, state, view,
    takt, tippen, losGehts, physik, planBis, seilBei, seilY, seilV, abstand, ankunft, flugZeit, bahn, bahnOrt, sprungBei,
    vogelTrifft, kursText, luftBei, periodeBei, noteVon, zeichnen,
  };
})();
