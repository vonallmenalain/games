/*
 * primadonna.js – Primadonna.
 * ---------------------------------------------------------------------------
 * Ein barockes Papiertheater. Links steht die Sängerin, gross wie die Bühne:
 * Ihr Rock ist ein Stufenrock, der sich mit der Tonhöhe ausfährt wie ein
 * Fernrohr. Der Finger ist die Stimme – halten heisst singen, hinauf und
 * hinunter ist die Tonhöhe, loslassen heisst Atem holen. Aus ihrem Mund läuft
 * die Stimme als Band über die Bühne (K.C Meter je Sekunde): Was sie eben
 * sang, ist weiter rechts noch unterwegs. Wer kurz antippt, schickt einen
 * kurzen Ton hinaus.
 *
 * Kristallgläser kommen ihr entgegen, jedes auf seiner Tonhöhe. Trifft die
 * Stimme ein Glas lange genug, zerspringt es (o.need); grosse Gläser
 * brauchen länger, Glöckchen zerspringt nur die Spitze eines neuen Tons
 * (K.SPITZE) – sie wollen angetippt sein. Zusammen ergeben die Gläser sieben
 * berühmte Melodien (ARIEN), von der Ode an die Freude bis zur Königin der
 * Nacht; danach beginnt es von vorn, schneller.
 *
 * Rotes darf die Stimme nicht treffen. Kohlköpfe aus dem Publikum wollen
 * weggesungen sein, Rosen durchgelassen. Jeder Fehler zerreisst eines der drei
 * Seile, an denen der Leuchter hängt (seilReisst); eine Arie ohne Fehler
 * knüpft eines wieder an. Reisst das dritte, kommt der Leuchter herunter.
 *
 * Punkte: 1 je Glas, 2 für ein grosses, 3 dazu für einen ganzen Lauf im
 * Bogen, 3 je Rose, 1 je Kohlkopf, 10 für eine Arie ohne Fehler.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten:
 * Dieselbe Saat (zufall.js) und derselbe Finger geben auf jedem Gerät
 * denselben Lauf. Der Finger zählt alle drei Schritte (33 ms, im Takt der
 * Aufzeichnung): c hält seine Tonhöhe in Promille mal 8, dazu 1 solange er
 * singt und 4, wenn hier Schluss war; a ist die Tonhöhe ihrer Stimme in
 * Zehnteln (0: sie schweigt), b sind die Seile. Wer einen Lauf anschaut,
 * sieht ihn daraus Schritt für Schritt neu entstehen.
 *
 * Das Bild (WebGL 2): Alles ist aus Papier – beim Laden einmal gemalt (malen
 * …) und dann als Blätter übereinandergelegt (blatt). Zwei Dinge rechnet die
 * Grafikkarte selbst: das Band der Stimme (BAND_FS) und das Glas (GLAS_FS),
 * das den Prospekt dahinter bricht wie echtes Kristall. Ohne WebGL 2 legt
 * dieselbe Funktion blatt() alles auf eine 2D-Leinwand.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "primadonna") return;

  const host = document.querySelector("#pri-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur was die Aufgabe entscheidet – wo Verbotenes hängt, wann
  // etwas fliegt. Scherben, Funken und Konfetti nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("primaDonna") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };


  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const { clamp, lerp, welle } = kern;
  const TAU = Math.PI * 2;
  const glattweg = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
  // Schwingt über das Ziel hinaus und zurück.
  const feder = (u) => { const x = clamp(u, 0, 1) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };

  const TOP_COUNT = 5;
  const STURZ_MS = 1250;          // so lange sieht man den Leuchter fallen, bevor die Tafel kommt
  const FALL_T = 0.36;            // so lange fällt er (s)
  const UMBAU_T = 1.5;            // so lange dauert der Umbau zwischen zwei Arien (s)
  const TASTE_TEMPO = 26;         // so schnell schieben die Pfeiltasten die Stimme (Halbtöne je s)
  const GESEHEN = "lernapp.primadonna.gesehen";
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.primadonna", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der das letzte Seil riss
    dauer: 0,
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    zielT: 500, drueck: 0,  // wohin der Finger zeigt (Promille), ob er singt
    ziel: { a: 0, b: 3, c: 0 },
    // Fürs Auge: die Sängerin (Höhe des Mundes in Halbtönen, Kiefer, Haar),
    // der Leuchter, das Rütteln.
    mund: 72, mundV: 0, kiefer: 0, haar: 0, haarV: 0, schiff: 0, schiffV: 0, blick: 0, schreck: 0, stolz: 0, arm: 0,
    leuchter: { y: 0, v: 0, w: 0, wv: 0, weg: 0 },
    stoss: 0, blitz: 0, rot: 0, kreuzBei: null, licht: 1,
    vib: new Float32Array(64), haltSeit: 0,
    buehne: 0, umbau: null, plakat: null, vorhang: 1, vorhangZiel: 0,
    hinweise: [], gesehen: {},
    letzteNote: 0, akkord: -1, plus: [], geister: [], wackelX: 0, wackelY: 0, demo: null, demoRest: 0, vorY: 72, vorhangT: 1.5,
    neuling: true, beruehrung: false,
    autopilot: null, autopilotArt: {},
  };

  let shell = null, feld = null, canvas = null, frame = null, last = 0, stepTimer = null;
  let gegner = null, zuschauer = null;
  let klStimme = null, klTenor = null;
  // Der Finger (oder die Maus), y in CSS-Pixeln der Leinwand. griff: «daumen»
  // (hochkant im Orchestergraben) oder «buehne» (eins zu eins).
  const zeiger = { da: false, schwebt: false, x: 0, y: 0, art: "touch", id: null, griff: "buehne", bewegt: false };
  const tasten = { an: false, hoch: false, runter: false, aktiv: false, st: 72 };
  // Auch wer zwischen zwei Proben antippt oder neu ansetzt, zählt.
  const rand = { letzte: 0, ab: false, auf: false };

  function gesehenLesen() { try { return JSON.parse(localStorage.getItem(GESEHEN) || "{}") || {}; } catch { return {}; } }
  function gesehenMerken() { try { localStorage.setItem(GESEHEN, JSON.stringify(state.gesehen)); } catch { /* ohne Speicher eben jedes Mal */ } }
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

  function kulisseAn() {
    kulisseAus();
    klStimme = klang()?.kulisse?.("primadonna.stimme", { laut: 1 }) || null;
    klStimme?.setze?.(0);
  }
  function kulisseAus() {
    klStimme?.stop(); klTenor?.stop();
    klStimme = null; klTenor = null;
  }

  // Welches Glas sie gerade ansingt – sein Ton zieht den ihren an, damit die
  // Arie stimmt, auch wenn der Finger ein wenig daneben liegt. Nur im Ohr:
  // Der Kern rechnet mit dem Finger, wie er ist.
  function glasImKlang(st) {
    let g = null;
    for (const o of state.S.da) if (o.art === "glas" && !o.weg && o.x < K.REICH + 0.4 && o.kt < 0.1 && (!g || o.x < g.x)) g = o;
    if (!g && state.S.t - state.letztT < 0.09) g = state.letztes;
    return g && Math.abs(st - g.y) < 2.4 ? g : null;
  }

  // Die Stimme folgt dem Finger sofort – nicht erst dem nächsten Schritt.
  function stimmeHoeren() {
    if (!klStimme) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const da = laeuft && !S.heiser && (state.phase === "zuschauen" || state.autopilot ? S.an : zeiger.da || tasten.an);
    if (!da) { klStimme.setze(0); return; }
    let st = state.phase === "zuschauen" || state.autopilot ? S.y : lerp(S.y, stVonFinger(), 0.7);
    const g = glasImKlang(st);
    if (g) st = g.st + (st - g.y) * 0.12;
    klStimme.setze(0.03 + (0.97 * (clamp(st, 59, 85) - 59)) / 26);
    klStimme.laut(clamp(0.55 + S.atem * 0.7, 0.55, 1));
  }

  // Der Tenor (Barcarole) singt eine Sexte tiefer mit.
  const DUR = [0, 2, 4, 5, 7, 9, 11];
  function sexteDarunter(st, grund) {
    const p = (((st - grund) % 12) + 12) % 12, i = DUR.indexOf(p);
    if (i < 0) return st - 9;
    const j = i - 5; return st - p + (j < 0 ? DUR[j + 7] - 12 : DUR[j]);
  }
  function tenorTakt() {
    const a = state.S.W.arien[state.S.arie];
    const singt = a?.wiegt && (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && state.S.t > a.T0 - 1.6 && state.S.t < a.T1;
    if (singt && !klTenor) { klTenor = klang()?.kulisse?.("primadonna.tenor", { laut: 0.6 }) || null; klTenor?.setze?.(0); }
    if (!klTenor) return;
    if (!singt) { klTenor.stop(); klTenor = null; return; }
    klTenor.setze(0.03 + (0.97 * (clamp(sexteDarunter(state.letzteNote || 74, 67) - 12, 43, 67) - 43)) / 24);
  }

  // Das Orchester zupft zu jedem angesungenen Glas einen Akkord, der zur Note
  // passt: möglichst denselben wie vorher, sonst Tonika, Dominante, Subdominante.
  const TONART = [[7, 0], [1, 0], [0, 1], [7, 0], [10, 0], [0, 0], [0, 0]];
  const STUFEN = [[[0, 4, 7], [7, 11, 2], [5, 9, 0], [9, 0, 4], [2, 5, 9]], [[0, 3, 7], [7, 11, 2], [5, 8, 0], [8, 0, 3], [2, 5, 8]]];
  function akkordFuer(st, n) {
    const [grund, moll] = TONART[n % 7], L = STUFEN[moll], p = (((st - grund) % 12) + 12) % 12;
    let i = state.akkord >= 0 && L[state.akkord].includes(p) ? state.akkord : L.findIndex((a) => a.includes(p));
    if (i < 0) i = 1;
    state.akkord = i;
    const [a, b, c] = L[i].map((x) => (x + grund) % 12);
    const lage = (x, von) => { let y = x; while (y < von) y += 12; return y; };
    return { bass: lage(state.zupf % 2 ? c : a, 40), noten: [lage(a, 55), lage(b, 57), lage(c, 59)] };
  }
  function zupfen(o) {
    const jetzt = state.S.t;
    if (jetzt - (state.zupfT || -9) < 0.2) return;
    state.zupfT = jetzt; state.zupf = (state.zupf || 0) + 1;
    ton("primadonna.zupf", { ...akkordFuer(o.st, o.n), laut: o.lang ? 1 : 0.8 }, 60);
    // Grosse Gläser: hm-ta-ta, bis sie springen.
    if (o.lang) for (let i = 1; i < 3; i += 1) klang()?.ton?.("primadonna.zupf", { ...akkordFuer(o.st, o.n), laut: 0.45, verzoegerung: i * o.dauer * 0.24 });
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Scherben, Funken, Blütenblätter – ein Vorrat, der nie wächst
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 260;
  const teile = Array.from({ length: TEILE_MAX }, () => ({ da: false, b: null, x: 0, y: 0, vx: 0, vy: 0, w: 0, dw: 0, t: 0, T: 1, g: 0, s: 10, add: 0, r: 1, gr: 1, bl: 1, boden: false, zieh: 0 }));
  let teilNaechstes = 0;
  // x, y in CSS-Pixeln, v in Halbton-Höhen je Sekunde (view.sp), s ebenso.
  function teil(b, x, y, vx, vy, T, s, { g = 0, add = 0, dw = 0, boden = false, zieh = 0, farbe = null } = {}) {
    const p = teile[teilNaechstes];
    teilNaechstes = (teilNaechstes + 1) % TEILE_MAX;
    p.da = true; p.b = b; p.x = x; p.y = y; p.vx = vx * view.sp; p.vy = vy * view.sp; p.t = 0; p.T = T; p.s = s * view.sp; p.g = g * view.sp; p.add = add; p.w = Math.random() * TAU; p.dw = dw * (Math.random() - 0.5) * 2; p.boden = boden; p.zieh = zieh;
    p.r = farbe ? farbe[0] : 1; p.gr = farbe ? farbe[1] : 1; p.bl = farbe ? farbe[2] : 1;
  }
  const streu = (k) => (Math.random() - 0.5) * 2 * k;
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  function teileTakt(dt) {
    const boden = view.boden - 2;
    for (const p of teile) {
      if (!p.da) continue;
      p.t += dt;
      if (p.t >= p.T) { p.da = false; continue; }
      if (p.zieh) { p.vx *= 1 - dt * p.zieh; p.vy *= 1 - dt * p.zieh; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.dw * dt;
      if (p.boden && p.y > boden && p.vy > 0) { p.y = boden; p.vy *= -0.34; p.vx *= 0.6; p.dw *= 0.5; if (p.vy > -view.sp * 3) p.vy = 0; }
    }
  }
  const GOLDEN = [1, 0.82, 0.4], EIS = [0.8, 0.93, 1], ROSA = [1, 0.62, 0.72], KOHLGRUEN = [0.6, 0.86, 0.42];
  function scherben(x, y, n, wucht, gross = 1) {
    for (let i = 0; i < wenige(n); i += 1) teil(B.scherbe[Math.floor(Math.random() * B.scherbe.length)], x + streu(0.6 * view.sp), y + streu(0.9 * view.sp), 6 + streu(16) * wucht + 6 * wucht, -10 * wucht + streu(16) * wucht, 0.8 + Math.random() * 0.7, (0.5 + Math.random() * 0.9) * gross, { g: 62, dw: 16, boden: true });
    for (let i = 0; i < wenige(Math.ceil(n * 0.7)); i += 1) teil(B.funke, x, y, streu(26) * wucht, streu(26) * wucht, 0.25 + Math.random() * 0.4, 0.7 + Math.random() * 1.2, { add: 1, zieh: 3.4, farbe: Math.random() < 0.5 ? EIS : GOLDEN });
    teil(B.schein, x, y, 0, 0, 0.22, 9 * gross, { add: 1, farbe: EIS });
    teil(B.ring, x, y, 0, 0, 0.34, 7 * gross, { add: 1, farbe: GOLDEN });
  }

  // Eine Zahl am Ort: «+2», «+10».
  function plusZeigen(x, y, p, gross = 1) {
    const b = B.plus[p];
    if (b) state.plus.push({ b, x: clamp(x, view.mx * 0.7, view.cssW - 30), y, t: 0, gross });
    if (state.plus.length > 14) state.plus.shift();
  }

  // Ein Hinweis, der mit dem Ding mitwandert – die ersten zwei Male, dass
  // dieses Gerät so etwas zeigt.
  function hinweis(art, o) {
    if ((state.gesehen[art] || 0) >= 2 || state.hinweise.some((h) => h.art === art) || !B.wort[art]) return;
    state.gesehen[art] = (state.gesehen[art] || 0) + 1;
    gesehenMerken();
    state.hinweise.push({ art, o, t: 0, dauer: art === "atem" ? 1.6 : 2.6 });
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  const xBild = (x) => view.mx + x * view.m;
  const yBild = (st) => view.y0 + (K.HOCH - st) * view.sp;
  function ereignisse(S) {
    for (const e of S.ereignis) {
      const o = e.o, x = o ? xBild(o.x) : 0, y = o ? yBild(o.y) : 0;
      if (e.art === "klirr") {
        state.letztes = o; state.letztT = S.t; state.letzteNote = o.st;
        const wild = e.wodurch === "hc";
        scherben(x, y, o.lang ? 20 : o.punkt ? 8 : 12, o.lang ? 1.25 : 1, o.lang ? 1.6 : 1);
        if (!wild) ton("primadonna.klirr", { note: o.st, gross: o.lang, laut: o.lang ? 1 : 0.62 }, 0);
        if (e.p > 1) plusZeigen(x, y - 2 * view.sp, e.p);
        if (o.lang) { state.stoss = Math.max(state.stoss, 0.3); kids()?.vibrate?.(14); }
        state.stolz = Math.min(1, state.stolz + (o.lang ? 0.5 : 0.12));
      } else if (e.art === "kontakt") {
        if (o.art === "glas") { state.letzteNote = o.st; zupfen(o); } else if (o.art === "tabu") ton("primadonna.warnung", { laut: 0.6 }, 120);
      } else if (e.art === "einsatz") {
        state.haltSeit = 0;
      } else if (e.art === "kommt") {
        if (o.art === "tabu") { ton("primadonna.warnung", { laut: 0.75 }, 200); hinweis("tabu", o); } else if (o.art === "rose") hinweis("rose", o); else if (o.art === "kohl") { ton("primadonna.wurf", { laut: 0.7 }, 100); hinweis("kohl", o); } else if (o.lang) hinweis("lang", o); else if (o.punkt) hinweis("punkt", o);
      } else if (e.art === "vorbei" || e.art === "geschont") {
        if (e.art === "vorbei") for (let i = 0; i < 4; i += 1) teil(B.funke, x, y, -8 + streu(8), streu(9), 0.3, 1, { add: 1, farbe: EIS });
      } else if (e.art === "bricht") {
        scherben(x, y, 9, 0.9, 0.8);
        for (let i = 0; i < wenige(9); i += 1) teil(B.funke, x, y, streu(22), streu(22), 0.5, 1.6, { add: 1, zieh: 3, farbe: [1, 0.25, 0.2] });
      } else if (e.art === "kohl") {
        for (let i = 0; i < wenige(12); i += 1) teil(B.kohlblatt, x, y, streu(20) + 5, -9 + streu(15), 1 + Math.random() * 0.5, 1.1 + Math.random(), { g: 44, dw: 9, boden: true });
        teil(B.ring, x, y, 0, 0, 0.3, 7, { add: 1, farbe: KOHLGRUEN });
        ton("primadonna.kohl", { laut: 0.9 }, 0);
      } else if (e.art === "klatsch") {
        for (let i = 0; i < wenige(16); i += 1) teil(B.kohlblatt, x, y, -4 + streu(16), -8 + streu(14), 1.2, 1.2 + Math.random(), { g: 44, dw: 9, boden: true });
        ton("primadonna.kohl", { laut: 1.2 }, 0);
      } else if (e.art === "rose") {
        plusZeigen(x + view.sp * 2, y - 2 * view.sp, e.p);
        for (let i = 0; i < wenige(8); i += 1) teil(B.bluete, x, y, streu(12) + 5, -6 + streu(9), 1.2, 0.9 + Math.random() * 0.5, { g: 13, dw: 5, zieh: 1.2 });
        ton("primadonna.wurf", { laut: 0.5 }, 0);
        state.stolz = 1;
      } else if (e.art === "zerpflueckt") {
        for (let i = 0; i < wenige(9); i += 1) teil(B.bluete, x, y, streu(16) + 6, -5 + streu(12), 1.3, 0.9 + Math.random() * 0.5, { g: 13, dw: 5, zieh: 1.2 });
      } else if (e.art === "platzt") {
        scherben(x, y, 6, 0.8, 0.8);
      } else if (e.art === "kippt") {
        ton("primadonna.kiekser", { note: S.y, laut: 1 }, 0);
        state.schreck = Math.max(state.schreck, 0.6);
        hinweis("atem", { x: 0.5, y: S.y, fest: true });
      } else if (e.art === "seil") {
        state.seilRiss = state.zeit; state.stoss = Math.max(state.stoss, 0.75); state.schreck = 1; state.rot = 1; state.kreuzBei = { x: o ? Math.max(view.mx, x) : view.mx, y: o ? y : yBild(S.y) };
        if (o) state.flug = { x: Math.max(view.mx, x), y, t: 0 };
        state.leuchter.v += 7; state.leuchter.wv += (e.seile === 2 ? 2.6 : -4);
        ton("primadonna.seil", { laut: 1 }, 0);
        kids()?.vibrate?.([25, 30, 45]);
        const L = leuchterOrt();
        for (let i = 0; i < wenige(10); i += 1) teil(B.funke, L.x + streu(4 * view.sp), L.y, streu(9), 4 + Math.random() * 12, 0.7, 1.1, { add: 1, g: 30, farbe: GOLDEN });
      } else if (e.art === "geknuepft") {
        state.leuchter.v -= 5; ton("primadonna.knoten", { laut: 1 }, 0); state.knoten = state.zeit;
      } else if (e.art === "hohesC") {
        ton("primadonna.kaskade", { laut: 1.1 }, 0);
        state.stoss = 1; state.blitz = 1; state.hohesC = state.zeit;
        kids()?.vibrate?.([40, 20, 60]);
        for (let i = 0; i < wenige(26); i += 1) teil(B.funke, view.mx + Math.random() * (view.cssW - view.mx), view.y0 + Math.random() * 24 * view.sp, streu(8), streu(8), 0.5 + Math.random() * 0.6, 1 + Math.random() * 1.6, { add: 1, farbe: Math.random() < 0.5 ? GOLDEN : EIS });
      } else if (e.art === "arie") arieBeginnt(e.n, e.gut);
      else if (e.art === "sturz") sturz();
    }
  }

  // Eine Arie ist gesungen: Applaus, und hinter ihr wird umgebaut.
  function arieBeginnt(n, gut) {
    if (gut) {
      plusZeigen(view.mx + 2.2 * view.m, view.y0 + 6 * view.sp, K.P_ARIE, 1.7);
      for (let i = 0; i < wenige(34); i += 1) teil(i % 3 ? B.bluete : B.konfetti, view.mx + Math.random() * (view.cssW - view.mx), view.frei + 20 + Math.random() * 40, streu(5), 3 + Math.random() * 6, 2.2, 0.8 + Math.random() * 0.7, { g: 5, dw: 6, zieh: 0.6, farbe: i % 3 ? null : GOLDEN });
      state.stolz = 1;
    }
    ton("primadonna.applaus", { laut: gut ? 1 : 0.5 }, 0);
    umbauen(n);
    plakatZeigen(n);
    state.akkord = -1;
  }

  // Das dritte Seil ist gerissen: Der Leuchter kommt.
  function sturz(nurBild = state.phase === "zuschauen") {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = S.verlust?.wie || "vorbei";
    state.kracht = false;
    state.schreck = 1;
    zeiger.da = false; tasten.an = false;
    stimmeHoeren();
    klTenor?.setze?.(0);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }
  function verlustTakt() {
    const t = state.zeit - state.endet;
    if (!state.kracht && t >= FALL_T) {
      state.kracht = true;
      state.stoss = 1.15; state.blitz = 0.4;
      ton("primadonna.sturz", { laut: 1.1 }, 0);
      kids()?.vibrate?.([60, 40, 90]);
      const x = view.mx - view.u * 0.34, y = yBild(state.mund) - view.u * 0.7;
      for (let i = 0; i < wenige(46); i += 1) teil(B.scherbe[i % B.scherbe.length], x + streu(view.u * 0.7), y + streu(view.u * 0.3), streu(26), -10 - Math.random() * 22, 1 + Math.random() * 0.6, 0.7 + Math.random() * 1.2, { g: 62, dw: 16, boden: true });
      for (let i = 0; i < wenige(22); i += 1) teil(B.funke, x + streu(view.u * 0.5), y, streu(30), streu(26), 0.3 + Math.random() * 0.4, 1.2 + Math.random() * 1.4, { add: 1, zieh: 3, farbe: i % 2 ? GOLDEN : EIS });
      teil(B.ring, x, y, 0, 0, 0.4, 16, { add: 1, farbe: GOLDEN });
      for (let i = 0; i < wenige(9); i += 1) teil(B.staub, x + streu(view.u), view.boden - view.u * 0.2, streu(16), -1 - Math.random() * 4, 0.9, 5 + Math.random() * 5, { zieh: 2 });
      for (let i = 0; i < wenige(9); i += 1) teil(B.locke, x + streu(view.u * 0.4), y - view.u * 0.5, streu(20), -14 - Math.random() * 16, 1.3, 1.6 + Math.random() * 1.6, { g: 52, dw: 9 });
      // Das Schiff geht von Bord.
      teil(B.schiff, x, y - view.u * 1.3, 9, -26, 1.4, 340 * 0.6 * (view.u / U) / view.sp, { g: 58, dw: 7 });
    }
    if (state.kracht && t >= 0.8) state.vorhangZiel = 1;
  }

  // --- Kern: Anfang ---
  // Der Kern: die Stimme, die Gläser und was sonst über die Bühne kommt –
  // ohne Bild und ohne Ton. Tonhöhen in Halbtönen (60 = c', 84 = das hohe C),
  // Wege in Metern vor ihrem Mund, Zeiten in Sekunden.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; alle EIN Schritte (33 ms) zählt der Finger,
      // im Takt der Aufzeichnung.
      TAKT_MS: 11, EIN: 3,
      // Die Bühne: WEITE Meter vom Mund bis zum rechten Rand, so weit trägt
      // die Stimme (REICH), und so schnell läuft sie (C, m/s).
      WEITE: 8, REICH: 5.9, C: 19,
      // Der Umfang des Fingers und die Töne darin.
      LO: 59, HI: 85, HOCH: 84,
      // Wie rasch die Stimme dem Finger folgt (Anteil je Schritt).
      GLEIT: 0.26,
      // Der Atem: so lange (s) reicht er, so rasch ist er wieder voll, und
      // was ein Einsatz kostet. Leer heisst: Die Stimme kippt, und erst
      // Loslassen hilft.
      ATEM: 3.1, HOLT: 0.75, EINSATZ: 0.012,
      // Die Gläser: halbe Höhe der Trefffläche (Halbtöne) in der ersten und
      // in der letzten Arie; genau in der Mitte zerspringen sie rascher.
      TOL0: 1.65, TOL1: 1.1, MITTE: 1.25, RANDW: 0.55,
      // Wie rasch ein halb gesungenes Glas sich wieder beruhigt (je s).
      RUHE: 0.45,
      // Glöckchen (Staccato) springen nur vom Anfang eines Tons: So viele
      // Schritte lang hat jeder neue Ton eine Spitze.
      SPITZE: 6,
      // Das Verbotene: halbe Höhe (Halbtöne), und wie lange (s) man es
      // streifen darf, bevor es bricht.
      TABU: 1.05, STREIF: 0.05,
      // Nach einem Schreck ist kurz Schonzeit – in der ersten Arie länger:
      // Wer die Stimme erst sucht, verliert nicht gleich alle drei Seile.
      SCHON: 0.9, SCHON0: 1.5, SEILE: 3,
      // Das hohe C.
      HC_T: 1.45, HC_ST: 83.2,
      // Punkte.
      P_LANG: 2, P_LAUF: 3, P_ROSE: 3, P_ARIE: 10,
      // Zwischen zwei Arien (s): vom letzten Glas bis zum nächsten.
      PAUSE: 2.1,
      // Mit jedem Durchgang (sieben Arien) wird alles um so viel schneller.
      DACAPO: 1.3,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000, CD = K.C * DT;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    // Eine Welle aus zwei Parabeln – fast ein Sinus, aber auf jedem Gerät
    // auf die letzte Stelle gleich. u in Umläufen.
    function welle(u) {
      const f = u - Math.floor(u);
      return f < 0.5 ? 16 * f * (0.5 - f) : -16 * (f - 0.5) * (1 - f);
    }

    // -------------------------------------------------------------------------
    // Die Arien
    // -------------------------------------------------------------------------
    // Alles gemeinfrei. noten: Tonhöhe:Schläge, dahinter L (langes Glas) oder
    // ( … ) für einen Lauf in einem Bogen, ' für ein Glöckchen (antippen). beat: Sekunden je Schlag; v: wie
    // schnell die Gläser kommen; roh: wie viel Verbotenes dazwischen hängt.
    const ARIEN = [
      { name: "Ode an die Freude", von: "Beethoven", v: 2.45, beat: 0.46, roh: 0, noten:
        "71:1 71:1 72:1 74:1 74:1 72:1 71:1 69:1 67:1 67:1 69:1 71:1 71:1.5 69:2.5L 69:1 71:1 67:1 69:1 (72:.5 71:.5 67:1) 69:1 71:1 62:2L" },
      { name: "La donna è mobile", von: "Verdi", v: 2.8, beat: 0.42, roh: 3, noten:
        "77:1 77:1 77:1 80:1.5 78:.5 75:2L 75:1 75:1 75:1 78:1.5 77:.5 73:2L 77:1 75:1 73:1 75:.75 73:.75 72:1.5 75:1 73:1 70:1 72:.75 70:.75 68:2L 80:1 82:1 80:4L" },
      { name: "Habanera", von: "Bizet", v: 2.75, beat: 0.62, roh: 4, noten:
        "(84:.5 83:.5 82:.5 81:.5 80:.5 79:1) 79:.5 78:.5 77:1 (75:.5 77:.5 75:.5 74:1) 84:.5 (83:.5 82:.5 81:.5 80:.5 79:1) 77:.5 75:.5 74:.75 (75:.5 74:.5 72:1.5) 69:1 72:1.5L 77:1 74:1.5L 67:1 79:2.5L" },
      { name: "Barcarole", von: "Offenbach", v: 2.7, beat: 0.52, roh: 3, wiegt: 1.5, noten:
        "74:1 76:.7 76:.8 78:.7 78:.8 79:.7 79:.8 78:.7 78:.8 76:.7 76:.8 74:2.2L 74:1 76:.7 76:.8 77:1 79:2.6L 74:.7 76:.7 77:.7 76:.7 74:.7 76:2.2L 81:2.6L" },
      { name: "O mio babbino caro", von: "Puccini", v: 3.0, beat: 0.6, roh: 5, rosen: 3, noten:
        "70:.6 70:.6 70:.6 74:1 69:.6 67:1.4L 65:1.4L 70:.6 72:.6 74:.6 70:.9 82:1 77:1.5L 77:.8 74:.6 77:1 72:.6 75:1 74:.6 70:1.6L 74:.6 70:.8 82:.9 77:1.2L 79:.6 82:1 79:.6 77:.9 75:.6 77:1.4 74:2L" },
      { name: "Wilhelm Tell", von: "Rossini", v: 3.3, beat: 0.5, roh: 3, kohl: 4, noten:
        "67:.5' 67:.5' 67:.75' 67:.5' 67:.5' 67:.75' (72:.5 74:.5 76:1.2) 67:.5' 67:.5' 67:.75' (72:.5 76:.5 74:.5 71:.5 67:1.2) 67:.5' 67:.5' 67:.75' 67:.5' 67:.5' 67:.75' (72:.5 74:.5 76:1.2) 72:.6 76:.6 79:1.8L (77:.5 76:.5 74:.5) 72:.6 76:.6 72:1 79:.5' 79:.5' 84:.7 79:.7 76:.7 72:2.2L" },
      { name: "Königin der Nacht", von: "Mozart", v: 3.9, beat: 0.5, roh: 6, noten:
        "(76:.4 74:.4 76:.4 77:.4) 79:.5' 79:.5' 79:.5' 79:.5' 79:.5' 79:.5' 72:1.8L (74:.4 72:.4 71:.4 72:.4 74:.4) 76:.5' 76:.5' 76:.5' 76:.5' 76:.5' 76:.5' 69:1.8L (71:.4 69:.4 67:.4 69:.4 71:.4) 72:.5' 72:.5' 72:.5' 67:.8 74:.5' 74:.5' 74:.5' 67:.8 76:.5' 72:.5' 76:.5' 79:.5' 84:.8' 79:.5' 81:.5' 77:.5' 79:.5' 72:.5' 76:.5' 79:.5' 84:.8' 79:.5' 81:.5' 77:.5' 79:1 72:1 84:3L" },
    ];
    for (const A of ARIEN) {
      let lauf = 0, drin = false;
      A.liste = A.noten.split(" ").map((s) => {
        if (s.startsWith("(")) { lauf += 1; drin = true; }
        const n = { st: 0, b: 0, lang: s.includes("L"), punkt: s.includes("'"), lauf: drin ? lauf : 0 };
        const [a, b] = s.replace(/[()L']/g, "").split(":");
        n.st = Number(a); n.b = Number(b);
        if (s.endsWith(")")) drin = false;
        return n;
      });
    }

    // Wie schwer die n-te Arie ist: 0 die erste, 1 die letzte des ersten
    // Durchgangs; danach weiter.
    const schwere = (n) => n / (ARIEN.length - 1);
    const TABU_ART = ["brille", "monokel", "spiegel", "hund"];

    function neueWelt(rnd) {
      const W = { rnd, arien: [], T: 0, dinge: [], nr: 0 };
      weltBis(W, 1);
      return W;
    }

    // Die nächste Arie: ihre Gläser, dann was dazwischen hängt und fliegt.
    // T ist die Zeit, zu der etwas bei ihrem Mund ankommt.
    function arieBauen(W, n) {
      const z = W.rnd, A = ARIEN[n % ARIEN.length], runde = Math.floor(n / ARIEN.length);
      const tempo = runde === 0 ? 1 : K.DACAPO * (1 + 0.3 * (runde - 1));
      const v = A.v * (1 + (tempo - 1) * 0.85), beat = A.beat / tempo, d = Math.min(1.6, schwere(n));
      const tol = lerp(K.TOL0, K.TOL1, Math.min(1.15, d));
      const kurz = lerp(0.14, 0.085, Math.min(1, d));
      const a = { n, name: A.name, von: A.von, runde, v, beat, d, wiegt: (A.wiegt || (runde && n % 3 === 0 ? 1.2 : 0)) * (runde ? 1.25 : 1), dinge: [], glaeser: 0, T0: 0, T1: 0, offen: 0, fehler: 0, hc: false, laeufe: {} };
      let T = n === 0 ? 3.0 : W.T + K.PAUSE / (runde ? 1.15 : 1);
      a.T0 = T;
      const gl = [];
      for (const no of A.liste) {
        const g = { art: "glas", nr: W.nr, n, st: no.st, y: no.st, T, v, x: 99, tol: no.lang ? tol * 1.1 : tol, punkt: no.punkt, need: no.lang ? clamp(no.b * beat * 0.5, 0.42, 1.0) : kurz, lang: no.lang, lauf: no.lauf, e: 0, weg: 0, i: -1, k: 0, kt: 9, dauer: no.b * beat, form: 0 };
        g.form = no.lang ? 3 + Math.floor(z() * 2) : no.punkt ? 5 : Math.floor(z() * 3);
        W.nr += 1;
        gl.push(g);
        if (no.lauf) a.laeufe[no.lauf] = (a.laeufe[no.lauf] || 0) + 1;
        T += no.b * beat;
      }
      a.T1 = gl[gl.length - 1].T;
      a.glaeser = gl.length; a.offen = gl.length;
      a.dinge.push(...gl);
      // Das Verbotene: in der zweiten Arie die erste Brille an fester Stelle,
      // danach sucht die Saat die Lücken.
      const tabu = [];
      const geht = (st, t, luft) => {
        if (st < 60.5 || st > 83.5) return false;
        for (const g of gl) {
          const weg = Math.abs(g.T - t) * v, h = Math.abs(g.st - st) - (g.tol + K.TABU) - a.wiegt;
          if (weg < 1.15 && h < 1.0) return false;
          // Auf derselben Höhe wie ein Glas: nur mit Abstand davor oder dahinter.
          if (h < 0.4 && Math.abs(g.T - t) < luft) return false;
        }
        for (const o of tabu) if (Math.abs(o.T - t) < 1.0) return false;
        return true;
      };
      const soll = Math.round(A.roh * (1 + 0.35 * runde)) + (runde ? 2 : 0), luft = lerp(1.0, 0.62, Math.min(1, d));
      const tabuDazu = (st, t, f) => { tabu.push({ art: "tabu", nr: W.nr, n, form: f, st, y: st, T: t, v, x: 99, tol: K.TABU, e: 0, weg: 0, i: -1, k: 0, kt: 9 }); W.nr += 1; };
      if (n === 1) tabuDazu(71.5, (gl[2].T + gl[3].T) / 2 - 0.1, 0);
      for (let v2 = 0; v2 < 160 && tabu.length < soll; v2 += 1) {
        const i = (n === 1 ? 6 : 1) + Math.floor(z() * (gl.length - (n === 1 ? 7 : 2)));
        const p = gl[i], q = gl[i + 1], w = z(), f = z(), u = z();
        // Am liebsten zwischen zwei Gläsern auf dem Weg; sonst knapp daneben.
        const st = v2 < 90 && Math.abs(p.st - q.st) >= 4 ? lerp(p.st, q.st, 0.35 + 0.3 * w) : p.st + (w < 0.5 ? -1 : 1) * (3.4 + 3 * u);
        const t = lerp(p.T, q.T, 0.3 + 0.5 * f);
        if (geht(st, t, luft)) tabuDazu(st, t, Math.floor(u * 3.999));
      }
      a.dinge.push(...tabu);
      // Rosen (durchlassen) und Kohlköpfe (wegsingen) aus dem Publikum.
      const wurf = (art, zahl, erst) => {
        const spanne = a.T1 - a.T0 - 2.5;
        for (let i = 0; i < zahl; i += 1) {
          let t = a.T0 + 1.2 + (spanne * (i + 0.15 + 0.7 * (i === 0 && !runde ? 0.3 : z()))) / zahl, st = 0;
          for (let v3 = 0; v3 < 40; v3 += 1) {
            st = 64 + 16 * z();
            let ok = true;
            for (const g of gl) if (Math.abs(g.T - t) * v < 1.0 && Math.abs(g.st - st) < g.tol + 2.6) ok = false;
            for (const o of tabu) if (Math.abs(o.T - t) < 0.5 && Math.abs(o.st - st) < 4) ok = false;
            if (ok) break;
            t += 0.05;
          }
          const vv = art === "kohl" ? v * 1.12 : v;
          a.dinge.push({ art, nr: W.nr, n, st, y: st, T: t, v: vv, x: 99, tol: art === "kohl" ? 1.6 : 1.3, bogen: art === "kohl" ? 7 : 4, e: 0, weg: 0, i: -1, k: 0, kt: 9, form: i % 2, erst: erst && i === 0 });
          W.nr += 1;
        }
      };
      const rosen = A.rosen || (runde ? 2 : 0), kohl = A.kohl || (runde ? 3 : 0);
      if (rosen) wurf("rose", rosen, !runde);
      if (kohl) wurf("kohl", kohl, !runde);
      a.dinge.sort((p, q) => (p.T - K.WEITE / p.v) - (q.T - K.WEITE / q.v) || p.nr - q.nr);
      W.T = a.T1;
      W.arien.push(a);
      W.dinge.push(...a.dinge);
      return a;
    }
    function weltBis(W, n) { while (W.arien.length <= n) arieBauen(W, W.arien.length); }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    const RING = 64;
    function neuerLauf(W) {
      return {
        W, tick: 0, ms: 0, t: 0, aus: false, verlust: null, ereignis: [],
        // Die Stimme: Höhe, ob sie klingt, der Atem, und die letzten Töne
        // auf ihrem Weg über die Bühne (Ring: Höhe, klingt, schon geschluckt).
        y: 72, an: false, atem: 1, heiser: false, still: 9, singt: 0, hc: 0,
        ry: new Float64Array(RING), ra: new Uint8Array(RING),
        naechst: 0, da: [], arie: 0, laufGut: {},
        seile: K.SEILE, schon: 0, fehler: [],
        punkte: 0, glaeser: 0, lange: 0, laeufe: 0, rosen: 0, arien: 0, kohl: 0, hohe: 0,
      };
    }

    const hoeheVon = (S, o, x) => {
      if (o.art === "glas") { const w = S.W.arien[o.n].wiegt; return w ? o.st + w * welle(S.t * 0.42 + x * 0.11) : o.st; }
      if (o.bogen) { const u = clamp(x / K.WEITE, 0, 1); return o.st - o.bogen * (2 * u - 0.5) * (2 * u - 0.5) + o.bogen * 0.25; }
      return o.st;
    };

    // Etwas ging schief: Ein Seil des Leuchters reisst.
    function seilReisst(S, wie, o) {
      const a = S.W.arien[o ? o.n : S.arie];
      if (a) a.fehler += 1;
      if (S.t < S.schon) { S.ereignis.push({ art: "geschont", wie, o }); return; }
      S.schon = S.t + (a && a.n === 0 ? K.SCHON0 : K.SCHON);
      S.seile -= 1;
      S.fehler.push(wie);
      S.ereignis.push({ art: "seil", wie, o, seile: S.seile });
      if (S.seile <= 0) {
        S.aus = true;
        S.verlust = { wie, o };
        S.ereignis.push({ art: "sturz", wie, o });
      }
    }

    function plus(S, n) { S.punkte += n; }

    // Ein Glas zerspringt.
    function klirrt(S, o, wodurch) {
      o.weg = 1;
      S.glaeser += 1;
      let p = o.lang ? K.P_LANG : 1;
      if (o.lang) S.lange += 1;
      const a = S.W.arien[o.n];
      if (o.lauf) {
        const key = `${o.n}:${o.lauf}`;
        S.laufGut[key] = (S.laufGut[key] || 0) + 1;
        if (S.laufGut[key] === a.laeufe[o.lauf]) { p += K.P_LAUF; S.laeufe += 1; }
      }
      plus(S, p);
      S.ereignis.push({ art: "klirr", o, p, wodurch });
      fertig(S, a);
    }
    // Ist die Arie zu Ende gesungen?
    function fertig(S, a) {
      a.offen -= 1;
      if (a.offen > 0) return;
      const gut = a.fehler === 0;
      if (gut) {
        plus(S, K.P_ARIE); S.arien += 1;
        if (S.seile < K.SEILE) { S.seile += 1; S.ereignis.push({ art: "geknuepft", seile: S.seile }); }
      }
      S.arie = a.n + 1;
      weltBis(S.W, S.arie + 1);
      S.ereignis.push({ art: "arie", n: S.arie, gut });
    }

    // Ein Schritt. ziel: wohin der Finger zeigt (Halbtöne); d: ob er singt.
    function schritt(S, ziel, d) {
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      S.t = S.ms / 1000;
      if (S.ereignis.length) S.ereignis = [];
      const t = S.t, n = S.tick;
      ziel = clamp(ziel, K.LO, K.HI);
      // --- Die Stimme ---
      if (!d) S.heiser = false;
      const an = Boolean(d) && !S.heiser && !S.aus;
      if (an) {
        if (!S.an) {
          // Ein neuer Einsatz sitzt sofort; nur wer kaum abgesetzt hat, gleitet.
          if (S.still > 0.05) S.y = ziel;
          S.atem -= K.EINSATZ;
          S.singt = 0;
          S.ereignis.push({ art: "einsatz" });
        }
        S.y += (ziel - S.y) * K.GLEIT;
        S.singt += DT;
        S.atem -= DT / K.ATEM;
        S.still = 0;
        if (S.atem <= 0) { S.atem = 0; S.heiser = true; S.ereignis.push({ art: "kippt" }); }
      } else {
        S.y += (ziel - S.y) * K.GLEIT;
        S.still += DT;
        if (S.still > 0.03 && !d) S.atem = Math.min(1, S.atem + DT / K.HOLT);
        S.singt = 0;
      }
      S.an = an && !S.heiser;
      const r = n % RING;
      S.ry[r] = S.y; S.ra[r] = S.an ? (S.singt <= K.SPITZE * DT + 1e-9 ? 3 : 1) : 0;
      if (S.aus) return;

      // --- Das hohe C ---
      if (S.an && S.y >= K.HC_ST) {
        S.hc += DT;
        const a = S.W.arien[S.arie];
        if (S.hc >= K.HC_T && !a.hc) {
          a.hc = true;
          S.hohe += 1;
          S.ereignis.push({ art: "hohesC" });
          for (const o of S.da) if (!o.weg && o.x < K.WEITE) { if (o.art === "glas") klirrt(S, o, "hc"); else if (o.art !== "rose") { o.weg = 1; S.ereignis.push({ art: "platzt", o }); } }
        }
      } else S.hc = 0;

      // --- Was auf die Bühne kommt ---
      const D = S.W.dinge;
      while (S.naechst < D.length && D[S.naechst].T - K.WEITE / D[S.naechst].v <= t) {
        const o = D[S.naechst];
        S.naechst += 1;
        o.x = o.v * (o.T - t); o.i = Math.floor(n - o.x / CD);
        S.da.push(o);
        S.ereignis.push({ art: "kommt", o });
      }
      // Nach Abstand ordnen: Das vordere schluckt die Stimme.
      const da = S.da;
      for (let i = 1; i < da.length; i += 1) {
        const o = da[i], xo = o.v * (o.T - t);
        let j = i - 1;
        while (j >= 0 && da[j].v * (da[j].T - t) > xo) { da[j + 1] = da[j]; j -= 1; }
        da[j + 1] = o;
      }
      let w = 0;
      for (let j = 0; j < da.length; j += 1) {
        const o = da[j];
        if (o.weg) continue;
        o.x = o.v * (o.T - t);
        o.y = hoeheVon(S, o, o.x);
        // Welche Stimmproben laufen in diesem Schritt an ihm vorbei?
        const bis = Math.floor(n - o.x / CD), von = Math.max(o.i, n - RING + 1);
        o.i = bis;
        let traf = 0, ab = 0, spitz = false;
        if (o.x <= K.REICH && o.x > 0) {
          for (let i = von + 1; i <= bis; i += 1) {
            const q = i % RING;
            if (S.ra[q] !== 1 && S.ra[q] !== 3) continue;
            const dy = Math.abs(S.ry[q] - o.y);
            if (dy < o.tol) { traf += 1; ab = dy; if (S.ra[q] === 3) spitz = true; if (o.art !== "rose") S.ra[q] = 2; }
          }
        }
        if (traf) {
          if (o.kt > 0.12) S.ereignis.push({ art: "kontakt", o });
          o.k = 1; o.kt = 0;
        } else { o.k = 0; o.kt += DT; }
        if (o.art === "glas") {
          if (traf && o.punkt) {
            if (spitz) {
              // Eine Spitze, ein Glöckchen: Der Rest des Einsatzes ist verbraucht.
              for (let i = bis + 1; i <= n; i += 1) { const q = i % RING; if (S.ra[q] === 3) S.ra[q] = 1; else break; }
              klirrt(S, o, ""); continue;
            }
            o.e = Math.min(0.6, o.e + DT * 3);
          } else if (traf) {
            o.e += (DT * (K.MITTE - K.RANDW * (ab / o.tol))) / o.need;
            if (o.e >= 1) { klirrt(S, o, ""); continue; }
          } else if (o.kt > 0.12) o.e = Math.max(0, o.e - DT * K.RUHE);
          if (o.x < 0.22) {
            o.weg = 2;
            S.ereignis.push({ art: "vorbei", o });
            const a = S.W.arien[o.n];
            seilReisst(S, "vorbei", o);
            if (S.aus) return;
            fertig(S, a);
          }
        } else if (o.art === "tabu") {
          if (traf) { o.e += DT; if (o.e >= K.STREIF) { o.weg = 2; S.ereignis.push({ art: "bricht", o }); seilReisst(S, TABU_ART[o.form], o); if (S.aus) return; } } else o.e = Math.max(0, o.e - DT * 0.3);
          if (o.x < 0) { o.weg = 1; }
        } else if (o.art === "rose") {
          if (traf) { o.e += DT; if (o.e >= 0.06) { o.weg = 2; S.ereignis.push({ art: "zerpflueckt", o }); } }
          if (o.x < 0.25 && !o.weg) { o.weg = 1; S.rosen += 1; plus(S, K.P_ROSE); S.ereignis.push({ art: "rose", o, p: K.P_ROSE }); }
        } else if (o.art === "kohl") {
          if (traf) { o.e += DT; if (o.e >= 0.045) { o.weg = 1; S.kohl += 1; plus(S, 1); S.ereignis.push({ art: "kohl", o, p: 1 }); } }
          if (o.x < 0.25 && !o.weg) { o.weg = 2; S.ereignis.push({ art: "klatsch", o }); seilReisst(S, "kohl", o); if (S.aus) return; }
        }
      }
      for (let j = 0; j < da.length; j += 1) if (!da[j].weg) { da[w] = da[j]; w += 1; }
      da.length = w;
    }
    // Wo die Stimmprobe i gerade ist, und ob es sie noch gibt.
    const probeX = (S, i) => (S.tick - i) * CD;

    return { K, DT, CD, RING, ARIEN, TABU_ART, clamp, lerp, welle, schwere, neueWelt, weltBis, neuerLauf, schritt, seilReisst, probeX, hoeheVon };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er singt das vorderste
  // Glas, das er erreicht, setzt ab, wo Verbotenes im Weg hängt, und holt
  // Atem, sobald es passt. spaet: erst singen, wenn ein Glas so nah ist (m).
  function pilotBauen(kern) {
    const K = kern.K;
    const pilotNeu = (o = {}) => ({ y: 72, warte: 0, spaet: K.REICH - 0.15, luft: false, ...o });
    function frei(S, y, xBis) {
      for (const o of S.da) {
        if (o.weg || (o.art !== "tabu" && o.art !== "rose")) continue;
        const x = o.x - o.v * 0.1;
        if (x > Math.min(K.REICH + 0.2, xBis + 0.9) || o.x < 0) continue;
        if (Math.abs(o.y - y) < o.tol + 0.35) return false;
      }
      return true;
    }
    function ziel(S, P) {
      let g = null;
      for (const o of S.da) if (!o.weg && (o.art === "glas" || o.art === "kohl") && o.x < P.spaet && (!g || o.x < g.x) && frei(S, o.y, o.x)) g = o;
      if (S.atem < 0.12) P.luft = true;
      if (S.atem > 0.75 || (S.atem > 0.4 && g && g.x < 1.6)) P.luft = false;
      if (!g) { let n = null; for (const o of S.da) if (!o.weg && o.art === "glas" && (!n || o.x < n.x)) n = o; if (n) P.y = n.y; return { y: P.y, d: 0 }; }
      P.y = g.y;
      if (g.punkt && S.an) { P.tipp = 2; }
      if (P.tipp > 0 && g.punkt) { P.tipp -= 1; return { y: P.y, d: 0 }; }
      // Weite Sprünge über Verbotenes hinweg: kurz absetzen.
      const weit = Math.abs(S.y - g.y) > 1.2 && !frei(S, (S.y + g.y) / 2, 9);
      return { y: P.y, d: P.luft || weit ? 0 : 1 };
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---
  // ---------------------------------------------------------------------------
  // Das Papier: alles einmal gemalt
  // ---------------------------------------------------------------------------
  const TINTE = "#33203f", CREME = "#fff4e0", GOLD = "#dca744", GOLDH = "#ffe6a0", GOLDD = "#94611f";
  function zufallVon(saat) { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function verlauf(q, x0, y0, x1, y1, stufen) { const v = q.createLinearGradient(x0, y0, x1, y1); stufen.forEach((s, i) => (Array.isArray(s) ? v.addColorStop(s[0], s[1]) : v.addColorStop(i / (stufen.length - 1), s))); return v; }
  function rund(q, x, y, r0, r1, stufen) { const v = q.createRadialGradient(x, y, r0, x, y, r1); stufen.forEach((s, i) => (Array.isArray(s) ? v.addColorStop(s[0], s[1]) : v.addColorStop(i / (stufen.length - 1), s))); return v; }
  // Ein ausgeschnittenes Stück Papier: Schatten, Fläche, helle Schnittkante.
  function papier(q, pfad, fuell, { kante = CREME, kb = 2.5, tief = 0.4, sb = 10, sy = 5 } = {}) {
    q.save(); q.beginPath(); pfad(q); if (tief) { q.shadowColor = `rgba(30,10,45,${tief})`; q.shadowBlur = sb; q.shadowOffsetY = sy; } q.fillStyle = fuell; q.fill(); q.restore();
    if (kb) { q.beginPath(); pfad(q); q.strokeStyle = kante; q.lineWidth = kb; q.lineJoin = "round"; q.stroke(); }
  }
  // Feines Korn wie auf Büttenpapier.
  function korn(q, w, h, n, rnd = Math.random) { for (let i = 0; i < n; i += 1) { q.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,.055)" : "rgba(30,0,40,.05)"; q.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 1 + rnd() * 1.4); } }
  const kreis = (q, x, y, r) => { q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); };
  // Eine barocke Schnecke: von (x, y) in Richtung w, r gross.
  function schnecke(q, x, y, r, w, s = 1) { q.save(); q.translate(x, y); q.rotate(w); q.scale(1, s); q.beginPath(); q.moveTo(-r * 1.9, r * 0.7); q.bezierCurveTo(-r, -r * 0.3, 0, -r, r * 0.62, -r * 0.5); for (let i = 0; i < 22; i += 1) { const a = -0.7 + i * 0.32, k = r * 0.62 * (1 - i / 25); q.lineTo(r * 0.36 + Math.cos(a) * k * 0.9, Math.sin(a) * k); } q.stroke(); q.restore(); }

  const B = { plus: {}, wort: {}, scherbe: [], glas: [], glasFlach: [], tabu: [] };
  const atlanten = [];
  function atlasNeu(w, h) { const c = leinwand(w, h); const A = { c, q: c.getContext("2d"), x: 2, y: 2, zeile: 0, tex: null, frisch: true, mip: true }; atlanten.push(A); return A; }
  function sprite(A, w, h, malen, ax = w / 2, ay = h / 2) {
    if (A.x + w + 2 > A.c.width) { A.x = 2; A.y += A.zeile + 4; A.zeile = 0; }
    const b = { A, x: A.x, y: A.y, w, h, ax, ay };
    A.q.save(); A.q.beginPath(); A.q.rect(b.x, b.y, w, h); A.q.clip(); A.q.translate(b.x, b.y); malen(A.q, w, h); A.q.restore();
    A.x += w + 4; A.zeile = Math.max(A.zeile, h);
    return b;
  }
  const ganz = (c) => ({ A: { c, tex: null, frisch: true, mip: false }, x: 0, y: 0, w: c.width, h: c.height, ax: 0, ay: 0 });

  // --- Das Glas -------------------------------------------------------------
  // Jedes Glas ist ein Drehkörper: halbe Breite r(v) je Höhe v (0 oben, 1
  // unten). Daraus entstehen die Neigung der Oberfläche (wie es bricht) und
  // seine Lichter – für die Grafikkarte als Karte, sonst fertig gemalt.
  const zwischen = (P) => (v) => { for (let i = 1; i < P.length; i += 1) if (v <= P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i], u = (v - a) / (b - a || 1); return x + (y - x) * u * u * (3 - 2 * u); } return P[P.length - 1][1]; };
  const GLASFORM = [
    { b: 0.66, bauch: 0.5, r: zwischen([[0, 0.74], [0.16, 0.92], [0.34, 0.86], [0.5, 0.12], [0.56, 0.17], [0.62, 0.1], [0.86, 0.1], [0.93, 0.5], [1, 0.66]]) },      // Kelch
    { b: 0.46, bauch: 0.62, r: zwischen([[0, 0.66], [0.25, 0.8], [0.5, 0.64], [0.63, 0.13], [0.67, 0.2], [0.72, 0.12], [0.88, 0.12], [0.94, 0.66], [1, 0.9]]) },      // Flöte
    { b: 0.84, bauch: 0.36, r: zwischen([[0, 0.96], [0.12, 0.98], [0.28, 0.66], [0.37, 0.08], [0.43, 0.13], [0.5, 0.07], [0.86, 0.07], [0.93, 0.36], [1, 0.52]]) },    // Schale
    { b: 0.86, bauch: 1, r: zwischen([[0, 0.05], [0.05, 0.2], [0.13, 0.22], [0.18, 0.09], [0.21, 0.3], [0.25, 0.32], [0.29, 0.2], [0.42, 0.24], [0.6, 0.86], [0.78, 0.98], [0.93, 0.78], [1, 0.7]]) }, // Karaffe
    { b: 0.92, bauch: 0.72, r: zwischen([[0, 0.04], [0.05, 0.12], [0.1, 0.07], [0.15, 0.4], [0.22, 0.82], [0.25, 0.95], [0.3, 0.94], [0.5, 0.95], [0.66, 0.6], [0.74, 0.16], [0.78, 0.26], [0.83, 0.16], [0.92, 0.5], [1, 0.72]]) }, // Pokal mit Deckel
    { b: 0.72, bauch: 0.8, r: zwischen([[0, 0.1], [0.05, 0.2], [0.11, 0.12], [0.15, 0.3], [0.3, 0.56], [0.62, 0.7], [0.78, 0.96], [0.84, 0.98], [0.85, 0.16], [0.97, 0.17], [1, 0.05]]) },   // Glöckchen
  ];
  const GLASH = 208;
  function glasMalen(karte, flach, f) {
    const W = Math.round(GLASH * f.b) + 8, H = GLASH + 8, M = karte.createImageData(W, H), F = flach.createImageData(W, H);
    for (let y = 0; y < H; y += 1) {
      const v = (y - 4) / GLASH, r = v < 0 || v > 1 ? 0 : (f.r(v) * GLASH * f.b) / 2, dr = v < 0.01 || v > 0.99 ? 0 : ((f.r(v + 0.01) - f.r(v - 0.01)) / 0.02) * f.b * 0.5;
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4, d = Math.abs(x + 0.5 - W / 2), a = clamp(r - d + 0.5, 0, 1);
        if (r < 0.5 || a <= 0) continue;
        const n = clamp((x + 0.5 - W / 2) / r, -1, 1), k = n * n * n, ny = clamp(-dr * (1 - n * n) * 0.8, -1, 1);
        const hohl = v < f.bauch, wand = Math.pow(Math.abs(n), 6);
        // Lichter: ein Fensterstreif links, ein schmaler rechts, geschliffene Rauten.
        let l = Math.max(0, 1 - Math.abs(n + 0.56) / 0.13) * (hohl ? 1 : 0.7) * clamp((v - 0.03) * 12, 0, 1) + Math.max(0, 1 - Math.abs(n - 0.72) / 0.07) * 0.55;
        if (hohl) { const u = Math.asin(n) * 3.2, s = v * 13 * (0.7 / f.b); const ra = Math.max(Math.abs(Math.sin((u + s) * 1.6)), Math.abs(Math.sin((u - s) * 1.6))); l += Math.max(0, ra - 0.965) * 13 * clamp((v / f.bauch - 0.3) * 4, 0, 1) * 0.6; }
        if (!hohl) l += Math.max(0, 1 - Math.abs(n) / 0.2) * 0.25;
        l = clamp(l, 0, 1);
        M.data[i] = 128 + 127 * k; M.data[i + 1] = 128 + 127 * ny; M.data[i + 2] = 255 * l; M.data[i + 3] = 255 * a;
        const dunkel = wand * 0.75, hell = 0.34 + 0.3 * (1 - v);
        F.data[i] = clamp(255 * (hell + 0.24 - dunkel * 0.42 + l), 0, 255); F.data[i + 1] = clamp(255 * (hell + 0.42 - dunkel * 0.44 + l), 0, 255); F.data[i + 2] = clamp(255 * (hell + 0.6 - dunkel * 0.36 + l), 0, 255); F.data[i + 3] = 255 * a * clamp(0.42 + dunkel + l, 0, 1);
      }
    }
    return [M, F, W, H];
  }
  // Der goldene Rand und die Zierde: liegen über dem Glas.
  function glasZier(q, W, H, k) {
    q.translate(4, 4); const f = GLASFORM[k], w = W - 8, h = GLASH, m = w / 2;
    const ring = (v, dick, ry = 0.13) => { const r = (f.r(v) * w) / 2; q.beginPath(); q.ellipse(m, v * h, Math.max(1, r), Math.max(1.5, r * ry), 0, 0, TAU); q.lineWidth = dick; q.strokeStyle = GOLDD; q.stroke(); q.lineWidth = dick * 0.55; q.strokeStyle = GOLDH; q.stroke(); };
    q.save(); q.beginPath(); for (let i = 0; i <= 60; i += 1) { const v = i / 60; q.lineTo(m + (f.r(v) * w) / 2, v * h); } for (let i = 60; i >= 0; i -= 1) { const v = i / 60; q.lineTo(m - (f.r(v) * w) / 2, v * h); } q.closePath(); q.lineWidth = 5; q.strokeStyle = "rgba(38,28,84,.85)"; q.stroke(); q.lineWidth = 2; q.strokeStyle = "rgba(255,255,255,.95)"; q.stroke(); q.restore();
    if (k < 3) { ring(0.015, 6); ring(0.97, 5, 0.16); }
    if (k === 3) { ring(0.25, 7, 0.25); ring(0.985, 6, 0.1); ring(0.6, 3.5, 0.1); }
    if (k === 4) { ring(0.255, 7, 0.1); ring(0.97, 6, 0.14); ring(0.78, 5, 0.3); q.beginPath(); kreis(q, m, 7, 7); q.fillStyle = GOLD; q.fill(); q.strokeStyle = GOLDD; q.lineWidth = 2; q.stroke(); }
    // Glöckchen: eine Schleife, unten ein leuchtender Punkt – das Staccato.
    if (k === 5) { ring(0.83, 7, 0.1); q.beginPath(); kreis(q, m, 0.92 * h, 12); q.fillStyle = "#ffd45e"; q.fill(); q.lineWidth = 3; q.strokeStyle = TINTE; q.stroke(); q.beginPath(); q.ellipse(m - 17, 9, 16, 8, 0.4, 0, TAU); q.ellipse(m + 17, 9, 16, 8, -0.4, 0, TAU); q.fillStyle = "#ff9ec0"; q.fill(); q.lineWidth = 2; q.strokeStyle = TINTE; q.stroke(); }
  }

  // --- Das Verbotene ----------------------------------------------------------
  function medaillon(q, w, h, zeichen) {
    const m = w / 2;
    q.beginPath(); for (let i = 0; i < 48; i += 1) { const a = (i / 48) * TAU, r = i % 2 ? 91 : 82; q.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } q.closePath();
    q.save(); q.shadowColor = "rgba(40,0,10,.6)"; q.shadowBlur = 8; q.shadowOffsetY = 4; q.fillStyle = "#fff2df"; q.fill(); q.restore();
    q.beginPath(); kreis(q, m, m, 77); q.fillStyle = rund(q, m - 20, m - 26, 6, 92, ["#ff6a4d", "#f0162c", "#a3001f"]); q.fill(); q.lineWidth = 5; q.strokeStyle = "#6d0016"; q.stroke();
    q.translate(m, m); q.lineCap = "round"; q.lineJoin = "round"; zeichen(q);
  }
  const TABU_BILD = [
    (q) => { // Die Brille des Dirigenten – mit erschrockenen Augen dahinter.
      for (const s of [-1, 1]) { q.beginPath(); kreis(q, s * 31, 2, 25); q.fillStyle = "#eaf7ff"; q.fill(); q.lineWidth = 8; q.strokeStyle = TINTE; q.stroke(); q.beginPath(); kreis(q, s * 31 + 5, 4, 8); q.fillStyle = TINTE; q.fill(); q.beginPath(); q.moveTo(s * 14, -34); q.lineTo(s * 48, -38 - 5); q.lineWidth = 7; q.stroke(); }
      q.beginPath(); q.moveTo(-8, -1); q.quadraticCurveTo(0, -9, 8, -1); q.lineWidth = 7; q.stroke();
    },
    (q) => { // Das Monokel an der Kette.
      q.beginPath(); kreis(q, -6, -8, 38); q.fillStyle = rund(q, -18, -22, 4, 52, ["#ffffff", "#cfeaff", "#8bb7e0"]); q.fill(); q.lineWidth = 9; q.strokeStyle = "#ffcf5a"; q.stroke(); q.lineWidth = 2.5; q.strokeStyle = TINTE; q.beginPath(); kreis(q, -6, -8, 43); q.stroke();
      q.beginPath(); q.moveTo(28, 14); q.bezierCurveTo(52, 34, 20, 44, 44, 58); q.lineWidth = 5; q.strokeStyle = "#ffcf5a"; q.setLineDash([3, 8]); q.stroke(); q.setLineDash([]); q.beginPath(); q.moveTo(-26, -8); q.lineTo(-10, -28); q.lineWidth = 6; q.strokeStyle = "#fff"; q.stroke();
    },
    (q) => { // Der Handspiegel.
      q.rotate(0.5); q.beginPath(); q.roundRect(-8, 26, 16, 40, 8); q.fillStyle = "#ffcf5a"; q.fill(); q.lineWidth = 3; q.strokeStyle = TINTE; q.stroke(); q.beginPath(); q.ellipse(0, -12, 34, 41, 0, 0, TAU); q.fillStyle = "#ffcf5a"; q.fill(); q.stroke(); q.beginPath(); q.ellipse(0, -12, 24, 31, 0, 0, TAU); q.fillStyle = verlauf(q, -20, -40, 20, 20, ["#ffffff", "#bfe0f5", "#7ba6cf"]); q.fill(); q.beginPath(); q.moveTo(-12, -8); q.lineTo(6, -34); q.lineWidth = 5; q.strokeStyle = "#fff"; q.stroke();
    },
    (q) => { // Der Schosshund der Gräfin.
      q.fillStyle = "#fffaf0"; q.strokeStyle = TINTE; q.lineWidth = 4; q.beginPath(); for (let i = 0; i < 11; i += 1) { const a = (i / 11) * TAU; q.moveTo(Math.cos(a) * 34 + 17, Math.sin(a) * 32 + 6); q.arc(Math.cos(a) * 34, Math.sin(a) * 32 + 6, 17, 0, TAU); } q.stroke(); q.fill(); q.beginPath(); kreis(q, 0, 4, 36); q.fill();
      for (const s of [-1, 1]) { q.beginPath(); q.ellipse(s * 38, 2, 14, 27, s * -0.25, 0, TAU); q.fillStyle = "#e9c9a8"; q.fill(); q.stroke(); q.beginPath(); kreis(q, s * 14, 0, 6.5); q.fillStyle = TINTE; q.fill(); }
      q.beginPath(); q.ellipse(0, 15, 9, 7, 0, 0, TAU); q.fill(); q.beginPath(); q.ellipse(0, 31, 8, 9, 0, 0, Math.PI); q.fillStyle = "#ff7f97"; q.fill(); q.beginPath(); q.moveTo(0, -30); q.lineTo(-19, -47); q.lineTo(-17, -24); q.closePath(); q.moveTo(0, -30); q.lineTo(19, -47); q.lineTo(17, -24); q.closePath(); q.fillStyle = "#7fd0ff"; q.fill(); q.lineWidth = 3; q.stroke();
    },
  ];

  // --- Die Sängerin -------------------------------------------------------------
  // Ein Gliederkopf aus Papier, von der Seite: Oberkopf, Kiefer am Scharnier,
  // Turmfrisur, Schiff. 256 Bildpunkte sind eine Kopflänge (view.u).
  const U = 256;
  function haut(q, x0, y0, x1, y1) { return verlauf(q, x0, y0, x1, y1, ["#fff0e2", "#fbd9c4", "#eab39f"]); }
  function kopfMalen(q) {
    const P = (c) => { c.moveTo(104, 262); c.bezierCurveTo(60, 214, 34, 150, 62, 92); c.bezierCurveTo(92, 34, 176, 16, 226, 56); c.bezierCurveTo(248, 76, 250, 104, 244, 122); c.bezierCurveTo(250, 138, 268, 154, 284, 170); c.bezierCurveTo(292, 184, 278, 192, 262, 190); c.bezierCurveTo(262, 200, 276, 204, 276, 214); c.bezierCurveTo(262, 224, 228, 216, 204, 220); c.bezierCurveTo(170, 226, 150, 244, 104, 262); c.closePath(); };
    papier(q, P, haut(q, 240, 60, 80, 260), { kb: 4, sb: 8, sy: 3 });
    q.save(); q.beginPath(); P(q); q.clip();
    q.fillStyle = rund(q, 184, 192, 4, 48, ["rgba(240,84,120,.85)", "rgba(240,84,120,.35)", "rgba(240,84,120,0)"]); q.fillRect(120, 130, 130, 120);
    q.fillStyle = "rgba(120,190,235,.55)"; q.beginPath(); q.ellipse(212, 112, 30, 17, -0.16, 0, TAU); q.fill();
    q.restore();
    // Oberlippe: ein halbes Herz.
    q.beginPath(); q.moveTo(212, 217); q.bezierCurveTo(232, 208, 250, 198, 262, 197); q.bezierCurveTo(276, 200, 282, 210, 276, 217); q.bezierCurveTo(256, 222, 232, 219, 212, 217); q.fillStyle = "#d8123f"; q.fill(); q.lineWidth = 2.5; q.strokeStyle = "#7d0a2c"; q.stroke();
    q.beginPath(); kreis(q, 214, 199, 4.5); q.fillStyle = TINTE; q.fill();
    q.beginPath(); q.arc(272, 180, 7, 0.4, 2.6); q.lineWidth = 3; q.strokeStyle = "rgba(150,70,70,.7)"; q.stroke();
    // Locken am Ohr, eine Perle.
    q.fillStyle = "#ffffff"; q.strokeStyle = "#8f86b5"; for (const [x, y, r] of [[92, 236, 22], [78, 204, 25], [70, 166, 27], [76, 126, 28], [98, 90, 30], [134, 62, 31], [176, 48, 28], [212, 52, 21]]) { q.beginPath(); kreis(q, x, y, r); q.fillStyle = rund(q, x - r * 0.3, y - r * 0.4, 1, r * 1.2, ["#ffffff", "#ece7f7", "#b9b0d8"]); q.fill(); q.lineWidth = 3; q.stroke(); q.beginPath(); for (let i = 0; i < 16; i += 1) { const a = i * 0.55, k = r * 0.72 * (1 - i / 17); q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } q.lineWidth = 2.4; q.stroke(); }
    q.beginPath(); q.ellipse(118, 238, 8, 12, 0, 0, TAU); q.fillStyle = "#fffdf6"; q.fill(); q.lineWidth = 2.5; q.strokeStyle = GOLDD; q.stroke();
  }
  function kieferMalen(q) {
    const P = (c) => { c.moveTo(122, 208); c.bezierCurveTo(160, 220, 208, 224, 236, 222); c.bezierCurveTo(258, 222, 272, 224, 270, 234); c.bezierCurveTo(268, 244, 254, 244, 256, 254); c.bezierCurveTo(266, 268, 256, 290, 234, 292); c.bezierCurveTo(212, 296, 206, 300, 190, 310); c.bezierCurveTo(160, 322, 116, 300, 100, 262); c.bezierCurveTo(92, 236, 100, 214, 122, 208); c.closePath(); };
    papier(q, P, haut(q, 250, 220, 120, 310), { kb: 4, sb: 6, sy: 3 });
    q.save(); q.beginPath(); P(q); q.clip(); q.fillStyle = rund(q, 178, 232, 2, 40, ["rgba(240,84,120,.5)", "rgba(240,84,120,0)"]); q.fillRect(120, 190, 110, 90); q.restore();
    q.beginPath(); q.moveTo(212, 223); q.bezierCurveTo(236, 220, 262, 220, 272, 226); q.bezierCurveTo(276, 240, 262, 247, 250, 245); q.bezierCurveTo(234, 242, 222, 234, 212, 223); q.fillStyle = "#e01a49"; q.fill(); q.lineWidth = 2.5; q.strokeStyle = "#7d0a2c"; q.stroke();
    q.beginPath(); q.moveTo(226, 288); q.quadraticCurveTo(186, 296, 168, 282); q.lineWidth = 3; q.strokeStyle = "rgba(170,90,80,.6)"; q.stroke();
  }
  function schlundMalen(q) { // Was man sieht, wenn sie den Mund aufreisst.
    const P = (c) => { c.moveTo(10, 14); c.lineTo(128, 4); c.quadraticCurveTo(140, 70, 110, 128); c.quadraticCurveTo(50, 108, 10, 14); c.closePath(); };
    q.beginPath(); P(q); q.fillStyle = verlauf(q, 0, 0, 0, 130, ["#4a0722", "#7e0f33"]); q.fill(); q.save(); q.beginPath(); P(q); q.clip();
    q.beginPath(); q.ellipse(86, 112, 44, 30, -0.4, 0, TAU); q.fillStyle = "#f2597c"; q.fill(); q.beginPath(); q.rect(66, 0, 62, 15); q.fillStyle = "#fffdf4"; q.fill(); q.beginPath(); q.ellipse(46, 34, 7, 14, 0, 0, TAU); q.fillStyle = "#c22b52"; q.fill(); q.restore();
  }
  function augeMalen(q, art) {
    q.translate(60, 50); q.lineCap = "round";
    if (art === 1) { // selig geschlossen
      q.beginPath(); q.moveTo(-26, 0); q.quadraticCurveTo(0, 22, 27, -2); q.lineWidth = 7; q.strokeStyle = TINTE; q.stroke(); q.lineWidth = 4; for (const [a, b, c, d] of [[-18, 8, -26, 20], [-4, 12, -7, 26], [12, 9, 15, 23], [24, 1, 32, 13]]) { q.beginPath(); q.moveTo(a, b); q.lineTo(c, d); q.stroke(); }
      return;
    }
    const g = art === 2 ? 1.35 : 1;
    q.beginPath(); q.ellipse(0, 0, 26 * (art === 2 ? 1.05 : 1), 15 * g, -0.08, 0, TAU); q.fillStyle = "#fffdf8"; q.fill(); q.lineWidth = 4; q.strokeStyle = TINTE; q.stroke();
    q.beginPath(); kreis(q, 9, 0, art === 2 ? 7 : 11); q.fillStyle = "#2467b8"; q.fill(); q.beginPath(); kreis(q, 10, 0, art === 2 ? 3.5 : 5.5); q.fillStyle = "#140a24"; q.fill(); q.beginPath(); kreis(q, 6, -4, 3); q.fillStyle = "#fff"; q.fill();
    q.beginPath(); q.moveTo(-30, -3); q.quadraticCurveTo(0, -24 * g, 31, -5); q.lineWidth = 7; q.stroke(); q.lineWidth = 4; for (const [a, b, c, d] of [[10, -17, 17, -30], [22, -12, 34, -23], [-4, -18, -4, -32]]) { q.beginPath(); q.moveTo(a, b * (g * 0.9)); q.lineTo(c, d * (g * 0.95)); q.stroke(); }
  }
  function haarMalen(q) { // Die Turmfrisur, Fuss in der Mitte unten.
    q.translate(200, 470);
    // Federn hinten.
    for (const [w, f, l] of [[-0.62, "#ff9fbd", 300], [-0.36, "#fff4e0", 340], [0.42, "#9fe0cd", 285]]) { q.save(); q.rotate(w); papier(q, (c) => { c.moveTo(0, -120); c.bezierCurveTo(-56, -200, -40, -l, 14, -l - 44); c.bezierCurveTo(56, -l + 10, 44, -190, 0, -120); c.closePath(); }, f, { kb: 3, sb: 6, sy: 2 }); q.strokeStyle = "rgba(90,60,110,.4)"; q.lineWidth = 2.5; q.beginPath(); q.moveTo(0, -130); q.quadraticCurveTo(-6, -l * 0.8, 12, -l - 20); for (let i = 0; i < 9; i += 1) { const y = -170 - i * ((l - 180) / 9); q.moveTo(-1, y); q.lineTo(-30, y - 26); q.moveTo(-1, y); q.lineTo(30, y - 24); } q.stroke(); q.restore(); }
    papier(q, (c) => { c.moveTo(-84, 4); c.bezierCurveTo(-150, -90, -116, -250, -72, -318); c.bezierCurveTo(-40, -350, 48, -352, 74, -316); c.bezierCurveTo(116, -246, 128, -96, 92, 0); c.closePath(); }, verlauf(q, -110, 0, 110, 0, ["#c3bbe0", "#fbf8ff", "#e4def4", "#a49ac9"]), { kb: 4, sb: 8, sy: 3 });
    q.strokeStyle = "rgba(120,108,170,.5)"; q.lineWidth = 3; for (let i = -4; i <= 4; i += 1) { q.beginPath(); q.moveTo(i * 20, -6); q.bezierCurveTo(i * 31, -110, i * 27, -240, i * 13, -326); q.stroke(); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i += 1) { const y = -28 - i * 58, x = s * (104 - i * 5 + (i === 1 || i === 2 ? 11 : 0)), r = 30 - i * 1.6; q.beginPath(); q.ellipse(x, y, r * 1.12, r, 0, 0, TAU); q.fillStyle = rund(q, x - 8, y - 11, 2, r * 1.3, ["#ffffff", "#ebe5f8", "#aaa0cf"]); q.fill(); q.lineWidth = 3.5; q.strokeStyle = "#8d82b6"; q.stroke(); q.beginPath(); for (let k = 0; k < 17; k += 1) { const a = k * 0.55 * s, m = r * 0.74 * (1 - k / 18); q.lineTo(x + Math.cos(a) * m, y + Math.sin(a) * m); } q.lineWidth = 2.6; q.stroke(); }
    // Perlenschnüre und Rosen.
    for (const [y0, tief] of [[-96, 34], [-190, 32], [-272, 26]]) for (let i = 0; i <= 14; i += 1) { const u = i / 14, x = -86 + 172 * u, y = y0 + tief * 4 * u * (1 - u); q.beginPath(); kreis(q, x, y, 6.5); q.fillStyle = "#fffaf0"; q.fill(); q.lineWidth = 2; q.strokeStyle = "#b08a4a"; q.stroke(); }
    for (const [x, y, r, f] of [[-52, -58, 24, "#ff7fa3"], [8, -148, 27, "#ff9ab6"], [54, -66, 20, "#8fdcc6"], [-30, -236, 20, "#8fdcc6"], [46, -232, 22, "#ff7fa3"]]) rosette(q, x, y, r, f);
    papier(q, (c) => { c.ellipse(0, -326, 82, 21, 0, 0, TAU); }, verlauf(q, -80, 0, 80, 0, [GOLDD, GOLDH, GOLD, GOLDD]), { kb: 2, sb: 4, sy: 2, kante: GOLDD });
  }
  function rosette(q, x, y, r, f) { q.save(); q.translate(x, y); for (let k = 0; k < 3; k += 1) { const n = 7 - k * 2, m = r * (1 - k * 0.3); q.beginPath(); for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU + k * 0.5; q.moveTo(Math.cos(a) * m * 0.55 + m * 0.5, Math.sin(a) * m * 0.55); q.arc(Math.cos(a) * m * 0.55, Math.sin(a) * m * 0.55, m * 0.5, 0, TAU); } q.fillStyle = k === 1 ? "rgba(255,255,255,.35)" : f; q.fill(); q.lineWidth = 2; q.strokeStyle = "rgba(80,20,60,.45)"; if (k !== 1) q.stroke(); } q.restore(); }
  function schiffMalen(q) { // Das Schiff obenauf, Kiel in der Mitte unten.
    q.translate(170, 262);
    q.strokeStyle = TINTE; q.lineWidth = 6; for (const [x, h] of [[-52, 180], [8, 226], [62, 166]]) { q.beginPath(); q.moveTo(x, -34); q.lineTo(x, -h); q.stroke(); papier(q, (c) => { c.moveTo(x, -h + 2); c.lineTo(x - 44, -h - 8); c.lineTo(x, -h - 22); c.closePath(); }, x === 8 ? "#ff7fa3" : "#7fd6bf", { kb: 2, sb: 2, sy: 1 }); }
    const segel = (x, y, w, h) => papier(q, (c) => { c.moveTo(x - w * 0.42, y); c.lineTo(x + w * 0.42, y); c.bezierCurveTo(x + w * 0.78, y + h * 0.4, x + w * 0.66, y + h * 0.8, x + w * 0.5, y + h); c.quadraticCurveTo(x + w * 0.1, y + h * 0.82, x - w * 0.5, y + h); c.bezierCurveTo(x - w * 0.2, y + h * 0.6, x - w * 0.24, y + h * 0.3, x - w * 0.42, y); c.closePath(); }, verlauf(q, x - w / 2, y, x + w / 2, y + h, ["#fffdf5", "#ffeccb", "#e9c8a4"]), { kb: 2.5, sb: 5, sy: 2, kante: "#c9995c" });
    segel(-52, -166, 50, 44); segel(-52, -118, 64, 58); segel(8, -212, 54, 52); segel(8, -154, 74, 66); segel(8, -84, 66, 34); segel(62, -152, 44, 40); segel(62, -108, 58, 52);
    papier(q, (c) => { c.moveTo(-108, -66); c.bezierCurveTo(-96, -40, -84, -8, -44, 0); c.lineTo(58, 0); c.bezierCurveTo(98, -8, 112, -44, 136, -76); c.lineTo(110, -58); c.lineTo(84, -40); c.lineTo(-62, -40); c.lineTo(-74, -66); c.closePath(); }, verlauf(q, 0, -70, 0, 4, [GOLDH, GOLD, "#9b5a22"]), { kb: 3, sb: 6, sy: 3 });
    q.fillStyle = TINTE; for (let i = 0; i < 6; i += 1) { q.beginPath(); kreis(q, -42 + i * 23, -21, 5.5); q.fill(); } q.strokeStyle = GOLDD; q.lineWidth = 3; q.beginPath(); q.moveTo(-84, -30); q.quadraticCurveTo(10, -6, 106, -36); q.stroke();
  }
  function bruststueckMalen(q) { // Hals, Dekolleté, Mieder. Hals oben bei (190, 30).
    papier(q, (c) => { c.moveTo(142, 0); c.bezierCurveTo(152, 60, 128, 84, 66, 108); c.bezierCurveTo(34, 130, 44, 176, 78, 190); c.lineTo(332, 200); c.bezierCurveTo(364, 178, 350, 140, 318, 122); c.bezierCurveTo(262, 100, 236, 70, 240, 0); c.closePath(); }, haut(q, 300, 40, 60, 200), { kb: 4, sb: 6, sy: 3 });
    q.strokeStyle = "rgba(190,110,95,.55)"; q.lineWidth = 4; q.beginPath(); q.moveTo(208, 190); q.quadraticCurveTo(216, 160, 210, 140); q.stroke(); q.beginPath(); q.moveTo(150, 74); q.quadraticCurveTo(190, 92, 232, 74); q.stroke();
    // Das Kollier.
    for (let i = 0; i <= 12; i += 1) { const u = i / 12, x = 122 + 160 * u, y = 92 + 40 * 4 * u * (1 - u) * 0.85; q.beginPath(); kreis(q, x, y, i === 6 ? 15 : 8.5); q.fillStyle = i === 6 ? rund(q, x - 4, y - 5, 1, 18, ["#e9fbff", "#59c7ef", "#1767a8"]) : i % 2 ? "#fffdf6" : "#9fe6f7"; q.fill(); q.lineWidth = 2.5; q.strokeStyle = GOLDD; q.stroke(); }
    papier(q, (c) => { c.moveTo(62, 172); c.bezierCurveTo(110, 142, 176, 160, 206, 186); c.bezierCurveTo(244, 158, 306, 158, 346, 184); c.bezierCurveTo(352, 250, 306, 300, 284, 392); c.lineTo(206, 430); c.lineTo(126, 392); c.bezierCurveTo(104, 300, 50, 250, 62, 172); c.closePath(); }, verlauf(q, 60, 0, 346, 0, ["#c95f86", "#f7a3bd", "#ffd3dd", "#ee8fae", "#b84d78"]), { kb: 4, sb: 8, sy: 4 });
    papier(q, (c) => { c.moveTo(160, 176); c.quadraticCurveTo(206, 206, 254, 176); c.lineTo(222, 398); c.lineTo(206, 412); c.lineTo(190, 398); c.closePath(); }, verlauf(q, 160, 0, 254, 0, ["#e8f8f0", "#fffdf4", "#bfe9da"]), { kb: 3, sb: 3, sy: 1, kante: GOLD });
    for (let i = 0; i < 4; i += 1) { const y = 216 + i * 46, w = 36 - i * 6; q.save(); q.translate(206, y); for (const s of [-1, 1]) { q.beginPath(); q.moveTo(0, 0); q.bezierCurveTo(s * w * 0.5, -22, s * w * 1.3, -20, s * w * 1.1, 0); q.bezierCurveTo(s * w * 1.3, 18, s * w * 0.5, 16, 0, 0); q.fillStyle = "#7fd6bf"; q.fill(); q.lineWidth = 2.5; q.strokeStyle = "#2f7a68"; q.stroke(); } q.beginPath(); kreis(q, 0, 0, 7); q.fillStyle = GOLDH; q.fill(); q.strokeStyle = GOLDD; q.stroke(); q.restore(); }
    // Spitze am Ausschnitt.
    q.fillStyle = "#fffdf6"; q.strokeStyle = "rgba(150,110,140,.6)"; q.lineWidth = 2; for (let i = 0; i <= 13; i += 1) { const u = i / 13, x = 64 + 280 * u, y = 176 - 20 * Math.sin(u * Math.PI * 2) * (u < 0.5 ? 1 : -1) + (Math.abs(u - 0.5) < 0.08 ? 10 : 0); q.beginPath(); kreis(q, x, y, 14); q.fill(); q.stroke(); }
  }
  function rockMalen(q, w, h, art) { // Eine Stufe des Rocks: oben schmal, unten Spitze.
    const F = [["#ffe9d2", "#fffaf0", "#e8c6a8"], ["#d9698f", "#ffb7ca", "#b3436f"], ["#66b9a3", "#c3f0e0", "#3f8c79"]][art], m = w / 2, o = m * 0.8, zahn = 13;
    const P = (c) => { c.moveTo(m - o, 14); c.quadraticCurveTo(m, 34, m + o, 14); c.bezierCurveTo(w - 26, 60, w - 12, 100, w - 10, h - 46); for (let i = zahn; i > 0; i -= 1) { const x1 = 10 + ((w - 20) * i) / zahn, x0 = 10 + ((w - 20) * (i - 1)) / zahn; c.quadraticCurveTo((x0 + x1) / 2, h - 46 + 34 + 12 * Math.sin((i / zahn) * Math.PI), x0, h - 46 + 12 * Math.sin(((i - 1) / zahn) * Math.PI)); } c.bezierCurveTo(12, 100, 26, 60, m - o, 14); c.closePath(); };
    papier(q, P, verlauf(q, 0, 0, w, 0, [[0, F[2]], [0.16, F[0]], [0.36, F[1]], [0.62, F[0]], [0.8, F[1]], [1, F[2]]]), { kb: 4, sb: 10, sy: 5 });
    q.save(); q.beginPath(); P(q); q.clip();
    q.lineWidth = 5; for (let i = 0; i < 17; i += 1) { const u = (i + 0.5) / 17 - 0.5; q.strokeStyle = i % 2 ? "rgba(80,20,70,.16)" : "rgba(255,255,255,.4)"; q.beginPath(); q.moveTo(m + u * o * 2, 8); q.quadraticCurveTo(m + u * w * 0.98, h * 0.5, m + u * (w - 14), h); q.stroke(); }
    q.fillStyle = verlauf(q, 0, 0, 0, 56, ["rgba(50,10,50,.45)", "rgba(50,10,50,0)"]); q.fillRect(0, 0, w, 56);
    q.restore();
    // Goldborte, Girlande, Schleifen.
    q.strokeStyle = GOLD; q.lineWidth = 7; q.beginPath(); q.moveTo(16, h - 62); q.quadraticCurveTo(m, h - 34, w - 16, h - 62); q.stroke(); q.strokeStyle = GOLDH; q.lineWidth = 2.5; q.stroke();
    for (let i = 0; i < 5; i += 1) { const x = w * (0.1 + 0.2 * i), y = h * 0.36 + 12 * Math.sin((x / w) * Math.PI); if (i < 4) { q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + w * 0.1, y + 52, x + w * 0.2, h * 0.36 + 12 * Math.sin(((x + w * 0.2) / w) * Math.PI)); q.strokeStyle = art === 1 ? "#fff4e0" : "#ff8fb0"; q.lineWidth = 11; q.stroke(); q.strokeStyle = "rgba(70,20,60,.3)"; q.lineWidth = 2; q.stroke(); } rosette(q, x, y, 17, art === 2 ? "#ffd977" : art === 1 ? "#8fdcc6" : "#ff7fa3"); }
  }
  function oberarmMalen(q) { papier(q, (c) => { c.moveTo(40, 20); c.bezierCurveTo(90, -6, 132, 40, 118, 96); c.bezierCurveTo(112, 128, 96, 150, 88, 176); c.lineTo(48, 176); c.bezierCurveTo(38, 146, 12, 128, 12, 88); c.bezierCurveTo(8, 56, 16, 30, 40, 20); c.closePath(); }, verlauf(q, 0, 0, 130, 60, ["#ffc3d2", "#f08fae", "#bf5480"]), { kb: 4, sb: 6, sy: 3 }); q.strokeStyle = "rgba(255,255,255,.55)"; q.lineWidth = 5; for (let i = 0; i < 4; i += 1) { q.beginPath(); q.moveTo(30 + i * 22, 26); q.quadraticCurveTo(14 + i * 28, 90, 50 + i * 12, 168); q.stroke(); } q.fillStyle = "#fffdf6"; q.strokeStyle = "rgba(150,110,140,.6)"; q.lineWidth = 2; for (let i = 0; i < 6; i += 1) { q.beginPath(); kreis(q, 34 + i * 13.5, 184 + (i % 2) * 6, 13); q.fill(); q.stroke(); } }
  function unterarmMalen(q) { // Von oben (Ellbogen) nach unten (Hand), kleiner Finger abgespreizt.
    papier(q, (c) => { c.moveTo(48, 6); c.bezierCurveTo(44, 60, 52, 110, 54, 150); c.bezierCurveTo(40, 168, 42, 194, 52, 214); c.bezierCurveTo(56, 230, 66, 232, 70, 216); c.bezierCurveTo(76, 234, 86, 232, 88, 212); c.bezierCurveTo(98, 222, 104, 210, 100, 196); c.bezierCurveTo(118, 208, 128, 200, 116, 184); c.bezierCurveTo(108, 168, 98, 160, 90, 150); c.bezierCurveTo(98, 104, 104, 60, 98, 6); c.closePath(); }, haut(q, 110, 0, 40, 220), { kb: 4, sb: 5, sy: 2 });
    q.beginPath(); q.ellipse(73, 138, 24, 8, 0, 0, TAU); q.fillStyle = GOLDH; q.fill(); q.lineWidth = 3; q.strokeStyle = GOLDD; q.stroke(); q.strokeStyle = "rgba(180,100,90,.6)"; q.lineWidth = 2.5; for (const x of [68, 86]) { q.beginPath(); q.moveTo(x, 212); q.lineTo(x - 1, 186); q.stroke(); }
  }
  function tuchMalen(q) { papier(q, (c) => { c.moveTo(60, 4); c.bezierCurveTo(90, 30, 116, 66, 104, 118); c.lineTo(84, 100); c.lineTo(72, 130); c.lineTo(52, 104); c.lineTo(30, 126); c.bezierCurveTo(16, 80, 36, 32, 60, 4); c.closePath(); }, "#fffdf6", { kb: 3, kante: "#d9c3dd", sb: 4, sy: 2 }); q.strokeStyle = "rgba(150,120,170,.5)"; q.lineWidth = 3; q.beginPath(); q.moveTo(60, 14); q.quadraticCurveTo(76, 60, 72, 118); q.moveTo(58, 14); q.quadraticCurveTo(44, 60, 40, 112); q.stroke(); }
  function faecherMalen(q) { q.translate(130, 170); for (let i = 0; i < 9; i += 1) { q.save(); q.rotate(-1.15 + i * 0.29); papier(q, (c) => { c.moveTo(0, 0); c.lineTo(-24, -140); c.quadraticCurveTo(0, -164, 24, -140); c.closePath(); }, i % 2 ? "#ffd3dd" : "#fff6e6", { kb: 2.5, sb: 3, sy: 1, kante: GOLD }); q.beginPath(); kreis(q, 0, -118, 8); q.fillStyle = i % 2 ? "#e2557f" : "#5fbca4"; q.fill(); q.restore(); } q.beginPath(); kreis(q, 0, 0, 10); q.fillStyle = GOLD; q.fill(); }

  function leuchterMalen(q) { // Oben in der Mitte der Ring (310, 24).
    q.translate(310, 0); q.lineCap = "round";
    const arm = (s, x, y, r) => { q.lineWidth = 16; q.strokeStyle = GOLDD; const Z = () => { q.beginPath(); q.moveTo(0, y + r); q.bezierCurveTo(s * x * 0.5, y + r * 1.9, s * x, y + r * 1.5, s * x, y); q.stroke(); }; Z(); q.lineWidth = 10; q.strokeStyle = GOLD; Z(); q.lineWidth = 3; q.strokeStyle = GOLDH; Z(); q.strokeStyle = GOLD; q.lineWidth = 6; schnecke(q, s * x * 0.55, y + r * 0.9, r * 0.36, s > 0 ? 0.4 : Math.PI - 0.4, s); };
    const tropfen = (x, y, l) => { for (let i = 0; i < l; i += 1) { q.beginPath(); const yy = y + i * 15; q.moveTo(x, yy); q.lineTo(x + 6, yy + 7); q.lineTo(x, yy + 15); q.lineTo(x - 6, yy + 7); q.closePath(); q.fillStyle = i % 2 ? "#e6fbff" : "#9fdcf2"; q.fill(); q.lineWidth = 1.6; q.strokeStyle = "#4b6fa0"; q.stroke(); } q.beginPath(); q.moveTo(x, y + l * 15); q.lineTo(x + 9, y + l * 15 + 14); q.lineTo(x, y + l * 15 + 32); q.lineTo(x - 9, y + l * 15 + 14); q.closePath(); q.fillStyle = "#ffffff"; q.fill(); q.stroke(); };
    q.beginPath(); kreis(q, 0, 24, 15); q.lineWidth = 9; q.strokeStyle = GOLD; q.stroke();
    const saeule = (c) => { c.moveTo(-12, 40); c.lineTo(12, 40); c.bezierCurveTo(44, 90, 14, 120, 18, 150); c.bezierCurveTo(60, 180, 44, 230, 16, 246); c.bezierCurveTo(40, 270, 30, 300, 0, 316); c.bezierCurveTo(-30, 300, -40, 270, -16, 246); c.bezierCurveTo(-44, 230, -60, 180, -18, 150); c.bezierCurveTo(-14, 120, -44, 90, -12, 40); c.closePath(); };
    for (const s of [-1, 1]) { arm(s, 122, 120, 62); }
    for (const s of [-1, 1]) { arm(s, 262, 186, 70); arm(s, 150, 212, 58); }
    papier(q, saeule, verlauf(q, -44, 0, 44, 0, [GOLDD, GOLDH, GOLD, GOLDD]), { kb: 3, kante: GOLDH, sb: 8, sy: 4 });
    const kerze = (x, y) => { q.beginPath(); q.ellipse(x, y, 25, 9, 0, 0, TAU); q.fillStyle = GOLD; q.fill(); q.lineWidth = 3; q.strokeStyle = GOLDD; q.stroke(); q.beginPath(); q.roundRect(x - 9, y - 52, 18, 52, 3); q.fillStyle = verlauf(q, x - 9, 0, x + 9, 0, ["#e6d3b0", "#fffdf4", "#d8bf98"]); q.fill(); q.lineWidth = 2; q.stroke(); };
    for (const [x, y] of B.kerzen) { kerze(x, y); tropfen(x, y + 12, 3); } for (const [x, y, l] of [[-206, 262, 3], [206, 262, 3], [-74, 268, 4], [74, 268, 4], [-66, 176, 3], [66, 176, 3], [0, 316, 4]]) tropfen(x, y, l);
  }

  function dingeMalen() {
    B.kerzen = [[-262, 184], [-150, 210], [-122, 118], [122, 118], [150, 210], [262, 184]];
    const A = atlasNeu(2048, 2048), a = 6;
    B.haar = sprite(A, 400, 480, haarMalen, 200, 466);
    B.brust = sprite(A, 412, 440, bruststueckMalen, 190, 30);
    B.leuchter = sprite(A, 620, 440, leuchterMalen, 310, 24);
    B.kopf = sprite(A, 300, 270, kopfMalen, 122, 208);
    B.schiff = sprite(A, 340, 296, schiffMalen, 170, 258);
    B.kiefer = sprite(A, 290, 330, kieferMalen, 122, 208);
    B.rock = [0, 1, 2].map((i) => sprite(A, 820, 210, (q, w, h) => rockMalen(q, w, h, i), 410, 24));
    B.oberarm = sprite(A, 140, 210, oberarmMalen, 66, 36);
    B.unterarm = sprite(A, 146, 240, unterarmMalen, 72, 14);
    B.tuch = sprite(A, 130, 136, tuchMalen, 60, 8);
    B.faecher = sprite(A, 270, 190, faecherMalen, 130, 172);
    B.schlund = sprite(A, 146, 136, schlundMalen, 10, 10);
    B.auge = [0, 1, 2].map((i) => sprite(A, 124, 92, (q) => augeMalen(q, i), 60, 50));
    B.braue = sprite(A, 90, 34, (q) => { q.beginPath(); q.moveTo(8, 26); q.quadraticCurveTo(44, -8, 82, 20); q.lineWidth = 9; q.lineCap = "round"; q.strokeStyle = "#6f5a92"; q.stroke(); }, 42, 18);
    B.tabu = TABU_BILD.map((f) => sprite(A, 190, 190, (q, w, h) => medaillon(q, w, h, f)));
    // Gläser: die Karte fürs Brechen, dieselbe Form flach, und das Gold darüber.
    const D = atlasNeu(1024, 512), G = atlasNeu(2048, 1024);
    D.roh = true; D.mip = true;
    B.glas = GLASFORM.map((f, i) => {
      const [M, F, w, h] = glasMalen(D.q, G.q, f);
      const karte = sprite(D, w, h, () => {}); D.q.putImageData(M, karte.x, karte.y);
      const flach = sprite(G, w, h, () => {}); G.q.putImageData(F, flach.x, flach.y);
      const zier = sprite(G, w, h, (q) => glasZier(q, w, h, i));
      return { karte, flach, zier, b: f.b };
    });
    // Lichter und Kleinkram.
    const licht = (r, stufen) => sprite(G, r * 2, r * 2, (q) => { q.fillStyle = rund(q, r, r, 0, r, stufen); q.fillRect(0, 0, r * 2, r * 2); });
    B.schein = licht(64, ["rgba(255,255,255,1)", "rgba(255,255,255,.42)", "rgba(255,255,255,.12)", "rgba(255,255,255,0)"]);
    B.funke = sprite(G, 64, 64, (q) => { q.fillStyle = rund(q, 32, 32, 0, 32, ["rgba(255,255,255,1)", "rgba(255,255,255,.3)", "rgba(255,255,255,0)"]); q.beginPath(); for (let i = 0; i < 8; i += 1) { const w = (i / 8) * TAU, r = i % 2 ? 6 : 32; q.lineTo(32 + Math.cos(w) * r, 32 + Math.sin(w) * r); } q.fill(); });
    B.ring = sprite(G, 128, 128, (q) => { q.beginPath(); kreis(q, 64, 64, 54); q.lineWidth = 6; q.strokeStyle = "#fff"; q.stroke(); q.lineWidth = 14; q.strokeStyle = "rgba(255,255,255,.25)"; q.stroke(); });
    B.flamme = sprite(G, 48, 80, (q) => { q.beginPath(); q.moveTo(24, 4); q.bezierCurveTo(40, 34, 42, 52, 24, 74); q.bezierCurveTo(6, 52, 8, 34, 24, 4); q.fillStyle = rund(q, 24, 52, 2, 46, ["#ffffff", "#fff2a8", "#ffb02e", "rgba(255,110,20,.85)"]); q.fill(); }, 24, 72);
    B.strich = sprite(G, 16, 16, (q) => { q.fillStyle = "#fff"; q.fillRect(0, 0, 16, 16); });
    B.staub = licht(48, ["rgba(255,246,228,.75)", "rgba(250,232,214,.35)", "rgba(250,232,214,0)"]);
    B.kegel = sprite(G, 256, 256, (q) => { const v = verlauf(q, 0, 0, 0, 256, ["rgba(255,255,255,.75)", "rgba(255,255,255,.28)", "rgba(255,255,255,0)"]); q.fillStyle = v; for (let i = 0; i < 9; i += 1) { q.globalAlpha = 0.16; const k = 1 - i / 10; q.beginPath(); q.moveTo(128 - 12 * k, 0); q.lineTo(128 + 12 * k, 0); q.lineTo(128 + 126 * k, 256); q.lineTo(128 - 126 * k, 256); q.closePath(); q.fill(); } }, 128, 0);
    B.scherbe = [[0, 0, 40, 10, 22, 44], [4, 30, 26, 0, 44, 40, 18, 46], [0, 10, 46, 0, 30, 30], [10, 0, 34, 14, 30, 46, 2, 34]].map((P, k) => sprite(G, 54, 54, (q) => { q.translate(4, 4); q.beginPath(); for (let i = 0; i < P.length; i += 2) q.lineTo(P[i], P[i + 1]); q.closePath(); q.fillStyle = verlauf(q, 0, 0, 44, 44, k % 2 ? ["#ffffff", "#a8dcff", "#7ea2ea"] : ["#fff6d8", "#ffffff", "#9fd0f5"]); q.fill(); q.lineWidth = 3; q.strokeStyle = "rgba(48,40,110,.75)"; q.lineJoin = "round"; q.stroke(); q.lineWidth = 1.4; q.strokeStyle = "#fff"; q.stroke(); }));
    B.bluete = sprite(G, 44, 44, (q) => { q.beginPath(); q.moveTo(22, 3); q.bezierCurveTo(46, 8, 42, 38, 22, 41); q.bezierCurveTo(2, 38, -2, 8, 22, 3); q.fillStyle = verlauf(q, 0, 0, 44, 44, ["#ffd0dc", "#ff7f9f", "#d63a68"]); q.fill(); });
    B.konfetti = sprite(G, 30, 22, (q) => { q.fillStyle = "#fff"; q.fillRect(2, 2, 26, 18); });
    B.kohlblatt = sprite(G, 48, 48, (q) => { q.beginPath(); q.moveTo(6, 24); q.bezierCurveTo(8, 0, 44, 2, 44, 26); q.bezierCurveTo(38, 48, 12, 46, 6, 24); q.fillStyle = verlauf(q, 0, 0, 48, 48, ["#d8f2a0", "#86bf4c", "#3f7f30"]); q.fill(); q.lineWidth = 2; q.strokeStyle = "#24511f"; q.stroke(); q.beginPath(); q.moveTo(8, 25); q.lineTo(40, 24); q.strokeStyle = "#e9f8c8"; q.stroke(); });
    B.locke = sprite(G, 60, 60, (q) => { q.beginPath(); kreis(q, 30, 30, 26); q.fillStyle = rund(q, 22, 20, 2, 32, ["#fff", "#e9e3f6", "#a89ecd"]); q.fill(); q.lineWidth = 3; q.strokeStyle = "#7f74aa"; q.stroke(); q.beginPath(); for (let k = 0; k < 17; k += 1) { const w = k * 0.55, m = 20 * (1 - k / 18); q.lineTo(30 + Math.cos(w) * m, 30 + Math.sin(w) * m); } q.stroke(); });
    B.kohl = sprite(G, 150, 150, (q) => { q.translate(75, 75); for (const [r, f, n] of [[68, ["#8fca55", "#4c8f38", "#245c22"], 7], [52, ["#c0e87e", "#76b548", "#3f7f30"], 6], [34, ["#ecfbbd", "#a9d869", "#6aa845"], 5]]) { q.beginPath(); for (let i = 0; i < n; i += 1) { const w = (i / n) * TAU; q.moveTo(Math.cos(w) * r * 0.4 + r * 0.62, Math.sin(w) * r * 0.4); q.arc(Math.cos(w) * r * 0.4, Math.sin(w) * r * 0.4, r * 0.62, 0, TAU); } q.lineWidth = 5; q.strokeStyle = "#163d18"; q.stroke(); q.fillStyle = rund(q, -14, -18, 2, r, f); q.fill(); } q.strokeStyle = "rgba(240,255,210,.8)"; q.lineWidth = 3; for (let i = 0; i < 6; i += 1) { q.beginPath(); const w = i * 1.05; q.moveTo(Math.cos(w) * 12, Math.sin(w) * 12); q.quadraticCurveTo(Math.cos(w + 0.3) * 34, Math.sin(w + 0.3) * 34, Math.cos(w) * 58, Math.sin(w) * 58); q.stroke(); } });
    B.rose = sprite(G, 150, 170, (q) => { q.lineCap = "round"; q.strokeStyle = "#2f7a48"; q.lineWidth = 9; q.beginPath(); q.moveTo(75, 80); q.quadraticCurveTo(84, 130, 60, 164); q.stroke(); q.beginPath(); q.ellipse(98, 124, 22, 10, -0.6, 0, TAU); q.fillStyle = "#56b070"; q.fill(); rosette(q, 75, 62, 58, "#ff6f98"); rosette(q, 75, 60, 32, "#ffa9c1"); q.beginPath(); kreis(q, 75, 60, 60); q.lineWidth = 3; q.strokeStyle = "rgba(255,240,240,.9)"; q.stroke(); }, 75, 66);
    // Eine Wolke an Schnüren, und was in der Partitur im Graben steht.
    B.wolke = sprite(G, 260, 150, (q) => { wolkeP(q, 130, 118, 74, verlauf(q, 0, 20, 0, 120, ["#ffffff", "#e9dcea"]), { kb: 3, sb: 8 }); q.strokeStyle = "rgba(150,120,170,.55)"; q.lineWidth = 3.5; schnecke(q, 96, 92, 22, -0.2); schnecke(q, 160, 88, 24, Math.PI + 0.3, -1); }, 130, 80);
    const kopfNote = (q, voll) => { q.save(); q.translate(30, 32); q.rotate(-0.42); q.beginPath(); q.ellipse(0, 0, 22, 16, 0, 0, TAU); if (voll) { q.fillStyle = "#fff"; q.fill(); } else { q.lineWidth = 9; q.strokeStyle = "#fff"; q.beginPath(); q.ellipse(0, 0, 18, 12, 0, 0, TAU); q.stroke(); } q.restore(); };
    B.note = sprite(G, 64, 64, (q) => kopfNote(q, true), 30, 32); B.halbe = sprite(G, 64, 64, (q) => { q.scale(1.05, 1.05); kopfNote(q, false); }, 31, 33);
    B.punkt = sprite(G, 40, 40, (q) => { q.beginPath(); kreis(q, 20, 20, 14); q.fillStyle = "#fff"; q.fill(); });
    B.kreuz = sprite(G, 64, 64, (q) => { q.beginPath(); kreis(q, 32, 32, 25); q.fillStyle = "#e0142c"; q.fill(); q.lineWidth = 4; q.strokeStyle = "#ffe2d2"; q.stroke(); q.lineCap = "round"; q.lineWidth = 7; q.beginPath(); q.moveTo(22, 22); q.lineTo(42, 42); q.moveTo(42, 22); q.lineTo(22, 42); q.stroke(); });
    B.rad = sprite(G, 200, 200, (q) => { q.translate(100, 100); q.beginPath(); for (let i = 0; i < 48; i += 1) { const w = (i / 48) * TAU, r = i % 4 < 2 ? 96 : 80; q.lineTo(Math.cos(w) * r, Math.sin(w) * r); } q.closePath(); kreis(q, 0, 0, 58); q.fillStyle = verlauf(q, -90, -90, 90, 90, ["#f3d08a", "#b8803c", "#6b4220"]); q.fill("evenodd"); q.lineWidth = 3; q.strokeStyle = "#4a2a18"; q.stroke(); q.lineWidth = 13; q.strokeStyle = "#a06a30"; for (let i = 0; i < 6; i += 1) { q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos((i / 6) * TAU) * 62, Math.sin((i / 6) * TAU) * 62); q.stroke(); } q.beginPath(); kreis(q, 0, 0, 18); q.fillStyle = "#e9c078"; q.fill(); });
    B.gondel = sprite(G, 460, 240, (q) => { // Der Tenor in der Gondel
      q.translate(200, 200); papier(q, (c) => { c.moveTo(-190, -60); c.bezierCurveTo(-170, -6, -110, 22, 20, 22); c.bezierCurveTo(140, 22, 200, -6, 224, -84); c.lineTo(206, -40); c.bezierCurveTo(150, -16, -90, -12, -150, -34); c.closePath(); }, verlauf(q, 0, -60, 0, 24, ["#4a3a6e", "#241638"]), { kb: 4, kante: GOLDH }); q.strokeStyle = GOLD; q.lineWidth = 5; q.beginPath(); q.moveTo(-150, -22); q.quadraticCurveTo(20, 14, 200, -34); q.stroke();
      papier(q, (c) => { c.moveTo(-46, -10); c.bezierCurveTo(-58, -90, -22, -112, 4, -112); c.bezierCurveTo(40, -110, 60, -70, 48, -10); c.closePath(); }, verlauf(q, -50, 0, 50, 0, ["#4fa5c8", "#9fe0ee", "#2d6f98"]), { kb: 3 }); papier(q, (c) => { kreis(c, 0, -136, 30); }, "#fbd9c4", { kb: 3 }); q.fillStyle = TINTE; q.beginPath(); q.ellipse(2, -164, 40, 9, 0, 0, TAU); q.fill(); q.beginPath(); q.ellipse(4, -172, 24, 13, 0, 0, TAU); q.fill(); q.beginPath(); q.moveTo(-26, -131); q.quadraticCurveTo(-12, -122, -4, -130); q.quadraticCurveTo(6, -122, 18, -131); q.lineWidth = 6; q.strokeStyle = TINTE; q.stroke(); q.beginPath(); q.ellipse(-8, -118, 8, 9, 0, 0, TAU); q.fillStyle = "#6d0f2c"; q.fill(); q.beginPath(); kreis(q, -13, -143, 3.5); kreis(q, 7, -143, 3.5); q.fillStyle = TINTE; q.fill(); q.strokeStyle = "#e7b27c"; q.lineWidth = 7; q.beginPath(); q.moveTo(70, -170); q.lineTo(118, 24); q.stroke(); }, 200, 200);
    // Zahlen und Wörter.
    const S = atlasNeu(1024, 512), schrift = 'Georgia, "Palatino Linotype", "Times New Roman", serif';
    for (const p of [2, 3, 4, 5, 10]) B.plus[p] = sprite(S, p === 10 ? 116 : 84, 64, (q, w, h) => { q.font = `italic 700 50px ${schrift}`; q.textAlign = "center"; q.textBaseline = "middle"; q.lineJoin = "round"; q.lineWidth = 10; q.strokeStyle = "rgba(51,24,63,.95)"; q.strokeText(`+${p}`, w / 2, h / 2); q.fillStyle = verlauf(q, 0, 8, 0, 56, ["#fff8dc", "#ffd566", "#ff9f3c"]); q.fillText(`+${p}`, w / 2, h / 2); });
    for (const [art, t] of [["tabu", "nicht treffen!"], ["punkt", "antippen!"], ["kohl", "wegsingen!"], ["rose", "vorbeilassen: +3"], ["lang", "länger halten"], ["atem", "loslassen: Luft holen"]]) {
      S.q.font = `italic 700 34px ${schrift}`; const w = Math.ceil(S.q.measureText(t).width) + 44;
      B.wort[art] = sprite(S, w, 58, (q, bw, h) => { q.beginPath(); q.roundRect(4, 4, bw - 8, h - 10, 23); q.fillStyle = art === "tabu" ? "#c40f2a" : "#fff6e2"; q.fill(); q.lineWidth = 3; q.strokeStyle = art === "tabu" ? "#fff2df" : GOLD; q.stroke(); q.font = `italic 700 34px ${schrift}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = art === "tabu" ? "#fff6e6" : TINTE; q.fillText(t, bw / 2, h / 2 - 1); });
    }
  }

  // ---------------------------------------------------------------------------
  // Die Bühnenbilder: je Arie ein Prospekt und drei bis vier Reihen davor
  // ---------------------------------------------------------------------------
  // farben: der Himmel von oben nach unten; licht: die Farbe des Scheinwerfers.
  const BUEHNEN = [
    { name: "Palast", himmel: ["#5d2f5e", "#a8567c", "#dd8f94", "#f2bd9c"], licht: [1, 0.86, 0.62] },
    { name: "Garten", himmel: ["#1f5f6b", "#3f998f", "#8cc7a4", "#e8d9a8"], licht: [1, 0.95, 0.7] },
    { name: "Sevilla", himmel: ["#123f5a", "#21788a", "#5fb0a2", "#efb986"], licht: [1, 0.84, 0.56] },
    { name: "Venedig", himmel: ["#141f55", "#22538c", "#3d93a8", "#8fd3c0"], licht: [0.7, 0.93, 1] },
    { name: "Sterne", himmel: ["#1b1450", "#43308c", "#8a56ac", "#db8fb5"], licht: [0.92, 0.84, 1] },
    { name: "Alpen", himmel: ["#2d3a80", "#7a5a9f", "#dc7f92", "#f9c08a"], licht: [1, 0.86, 0.7] },
    { name: "Nacht", himmel: ["#0d0a30", "#221659", "#4a1f6d", "#7d2a70"], licht: [0.86, 0.72, 1] },
  ];
  function wolkeP(q, x, y, s, fuell, o = {}) {
    papier(q, (c) => { c.moveTo(x - s * 1.5, y); for (const [dx, dy, r] of [[-1.12, -0.18, 0.4], [-0.62, -0.5, 0.5], [0.04, -0.72, 0.6], [0.7, -0.46, 0.5], [1.18, -0.16, 0.38]]) c.arc(x + dx * s, y + dy * s, r * s, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(x + s * 1.5, y); c.closePath(); }, fuell, { kb: 1.6, sb: 7, sy: 3, tief: 0.32, ...o });
  }
  function sternP(q, x, y, r, f, z = 5, innen = 0.42) { q.beginPath(); for (let i = 0; i < z * 2; i += 1) { const w = -Math.PI / 2 + (i / (z * 2)) * TAU, m = i % 2 ? r * innen : r; q.lineTo(x + Math.cos(w) * m, y + Math.sin(w) * m); } q.closePath(); q.fillStyle = f; q.fill(); }
  function strahlen(q, x, y, r, n, f1, f2) { for (let i = 0; i < n; i += 1) { const w = (i / n) * TAU, b = (TAU / n) * 0.27; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(w - b) * r, y + Math.sin(w - b) * r); q.lineTo(x + Math.cos(w + b) * r, y + Math.sin(w + b) * r); q.closePath(); q.fillStyle = i % 2 ? f1 : f2; q.fill(); } }
  function gesichtP(q, x, y, r, f) { q.strokeStyle = f; q.lineWidth = r * 0.05; q.lineCap = "round"; for (const s of [-1, 1]) { q.beginPath(); q.arc(x + s * r * 0.33, y - r * 0.1, r * 0.13, 0.15, Math.PI - 0.15); q.stroke(); q.beginPath(); q.arc(x + s * r * 0.33, y - r * 0.28, r * 0.2, Math.PI * 1.15, Math.PI * 1.85); q.stroke(); } q.beginPath(); q.moveTo(x, y - r * 0.1); q.quadraticCurveTo(x + r * 0.12, y + r * 0.16, x - r * 0.02, y + r * 0.18); q.stroke(); q.beginPath(); q.arc(x, y + r * 0.25, r * 0.24, 0.35, Math.PI - 0.35); q.stroke(); q.fillStyle = "rgba(230,90,110,.4)"; for (const s of [-1, 1]) { q.beginPath(); kreis(q, x + s * r * 0.55, y + r * 0.18, r * 0.14); q.fill(); } }
  // Eine Säulenhalle in Bögen, hintereinander gestaffelt.
  function bogenhalle(q, W, H, x0, x1, oben, unten, n, farben, spitz = 0) {
    const b = (x1 - x0) / n; papier(q, (c) => { c.rect(x0 - 40, oben, x1 - x0 + 80, unten - oben + 30); for (let i = 0; i < n; i += 1) { const a = x0 + b * (i + 0.17), e = x0 + b * (i + 0.83), m = (a + e) / 2, r = (e - a) / 2, k = oben + (unten - oben) * 0.17 + r; c.moveTo(a, unten + 40); c.lineTo(a, k); if (spitz) { c.bezierCurveTo(a - r * 0.2, k - r * 0.9, m - r * 0.2, k - r * 0.8, m, k - r * 1.45); c.bezierCurveTo(m + r * 0.2, k - r * 0.8, e + r * 0.2, k - r * 0.9, e, k); } else c.arc(m, k, r, Math.PI, 0); c.lineTo(e, unten + 40); c.closePath(); } }, farben[0], { kante: farben[1], kb: 1.8, sb: 9, sy: 4, tief: 0.35 });
    q.strokeStyle = farben[2]; for (let i = 0; i <= n; i += 1) { const x = x0 + b * i, l = b * 0.08; q.lineWidth = Math.max(1, b * 0.018); for (const d of [-1, 0, 1]) { q.beginPath(); q.moveTo(x + d * l, oben + (unten - oben) * 0.26); q.lineTo(x + d * l, unten); q.stroke(); } q.lineWidth = Math.max(1.4, b * 0.03); q.beginPath(); q.moveTo(x - b * 0.16, oben + (unten - oben) * 0.24); q.lineTo(x + b * 0.16, oben + (unten - oben) * 0.24); q.stroke(); }
    q.lineWidth = Math.max(2, (unten - oben) * 0.014); q.beginPath(); q.moveTo(x0 - 40, oben + (unten - oben) * 0.05); q.lineTo(x1 + 40, oben + (unten - oben) * 0.05); q.moveTo(x0 - 40, oben + (unten - oben) * 0.085); q.lineTo(x1 + 40, oben + (unten - oben) * 0.085); q.stroke();
  }
  function prospektMalen(q, W, H, n) {
    const rnd = zufallVon(911 + n * 37), F = BUEHNEN[n].himmel, mx = W * (W > H * 1.2 ? 0.6 : 0.62), k = Math.min(W, H * 0.8);
    q.fillStyle = verlauf(q, 0, 0, 0, H, F); q.fillRect(0, 0, W, H);
    if (n === 0) { // Palast: die goldene Glorie, davor Bogenhallen
      const y = H * 0.44; strahlen(q, mx, y, Math.max(W, H), 36, "rgba(255,214,140,.17)", "rgba(255,240,205,.09)"); q.fillStyle = rund(q, mx, y, 0, k * 0.52, ["rgba(255,236,180,.95)", "rgba(255,206,136,.45)", "rgba(255,190,130,0)"]); q.fillRect(0, 0, W, H);
      q.save(); strahlen(q, mx, y, k * 0.3, 24, "#f3c768", "#ffe9ae"); q.restore(); papier(q, (c) => kreis(c, mx, y, k * 0.15), rund(q, mx, y, 0, k * 0.16, ["#fff8dd", "#ffdf90", "#e8ab4c"]), { kb: 2, sb: 8, kante: GOLDH }); gesichtP(q, mx, y, k * 0.15, "#a5642a");
      for (const [x, yy, s] of [[mx - k * 0.42, H * 0.3, 0.1], [mx + k * 0.4, H * 0.36, 0.11], [mx - k * 0.32, H * 0.56, 0.09], [mx + k * 0.3, H * 0.6, 0.1]]) wolkeP(q, x, yy, k * s, verlauf(q, 0, yy - k * s, 0, yy, ["#fff0df", "#f0b5b4"]));
      bogenhalle(q, W, H, W * 0.02, W * 0.98, H * 0.62, H, W > H ? 11 : 6, ["#d58c97", "#ffe3cf", "rgba(120,50,90,.4)"]);
    } else if (n === 1) { // Garten: Schlösschen, Alleen aus gestutzten Bäumen
      q.fillStyle = rund(q, mx, H * 0.3, 0, k * 0.6, ["rgba(255,250,214,.8)", "rgba(255,240,190,.2)", "rgba(255,240,190,0)"]); q.fillRect(0, 0, W, H);
      for (const [x, y, s] of [[0.2, 0.2, 0.13], [0.86, 0.16, 0.12], [0.62, 0.3, 0.1], [0.42, 0.13, 0.08], [0.95, 0.42, 0.1]]) wolkeP(q, W * x, H * y, k * s, verlauf(q, 0, H * y - k * s, 0, H * y, ["#fffaf0", "#bfe3cf"]));
      const y = H * 0.76, b = k * 0.62; papier(q, (c) => { c.rect(mx - b / 2, y - b * 0.26, b, b * 0.3); c.rect(mx - b * 0.14, y - b * 0.4, b * 0.28, b * 0.4); c.moveTo(mx - b * 0.16, y - b * 0.4); c.bezierCurveTo(mx - b * 0.14, y - b * 0.62, mx + b * 0.14, y - b * 0.62, mx + b * 0.16, y - b * 0.4); c.closePath(); }, "#f6dcb8", { kb: 1.6, sb: 6 }); q.fillStyle = "#5fa69a"; for (let i = 0; i < 9; i += 1) { q.beginPath(); q.roundRect(mx - b * 0.46 + (b * 0.92 * i) / 9 + b * 0.025, y - b * 0.2, b * 0.05, b * 0.14, b * 0.025); q.fill(); }
      for (let r = 0; r < 4; r += 1) for (const s of [-1, 1]) { const u = r / 3, x = mx + s * k * (0.24 + u * u * 0.62), hh = k * (0.15 + 0.3 * u), yy = H * (0.79 + 0.15 * u); const G = ["#3f8a72", "#2f7a66", "#236a5c", "#185a52"][r]; papier(q, (c) => { if (r % 2) { kreis(c, x, yy - hh * 0.7, hh * 0.3); kreis(c, x, yy - hh * 0.25, hh * 0.2); } else { c.moveTo(x, yy - hh * 1.05); c.lineTo(x + hh * 0.3, yy); c.lineTo(x - hh * 0.3, yy); c.closePath(); } }, G, { kb: 1.6, sb: 6, kante: "rgba(230,250,215,.75)" }); }
    } else if (n === 2) { // Sevilla: ein Fächer als Sonne
      const y = H * 0.66, r = k * 0.56; q.fillStyle = rund(q, mx, y, r * 0.4, r * 1.7, ["rgba(255,205,140,.55)", "rgba(255,205,140,0)"]); q.fillRect(0, 0, W, H);
      for (let i = 0; i < 17; i += 1) { q.save(); q.translate(mx, y); q.rotate(-1.42 + (i * 2.84) / 16); papier(q, (c) => { c.moveTo(0, 0); c.lineTo(-r * 0.092, -r * 0.93); c.quadraticCurveTo(0, -r * 1.06, r * 0.092, -r * 0.93); c.closePath(); }, verlauf(q, 0, 0, 0, -r, i % 2 ? ["#b9764f", "#f3cf9a", "#fff1d2"] : ["#a35f52", "#eba98c", "#ffd9bd"]), { kb: 1.4, sb: 4, sy: 1, kante: GOLD }); q.fillStyle = i % 2 ? "rgba(40,130,130,.55)" : "rgba(255,250,235,.65)"; q.beginPath(); q.ellipse(0, -r * 0.8, r * 0.035, r * 0.06, 0, 0, TAU); q.fill(); q.beginPath(); q.arc(0, -r * 0.62, r * 0.022, 0, TAU); q.fill(); q.restore(); }
      bogenhalle(q, W, H, W * -0.02, W * 1.02, H * 0.64, H, W > H ? 9 : 5, ["#e9d2ac", "#fff6e2", "rgba(150,90,60,.4)"], 1);
      for (let s = 0; s < 2; s += 1) for (let i = 0; i <= 12; i += 1) { const u = i / 12, x = W * u, yy = H * (0.1 + s * 0.09) + H * 0.09 * 4 * u * (1 - u); if (i % 2 === s) { q.beginPath(); q.ellipse(x, yy + 7, 6, 8.5, 0, 0, TAU); q.fillStyle = ["#ffd98a", "#ffc2a6", "#bff0df"][i % 3]; q.fill(); } }
    } else if (n === 3) { // Venedig: Mond, Paläste, Spiegelung
      const y = H * 0.28, r = k * 0.15, x = W > H ? W * 0.72 : W * 0.68; q.fillStyle = rund(q, x, y, r * 0.5, r * 4, ["rgba(220,250,255,.65)", "rgba(180,230,255,.15)", "rgba(180,230,255,0)"]); q.fillRect(0, 0, W, H); papier(q, (c) => kreis(c, x, y, r), rund(q, x - r * 0.3, y - r * 0.3, 0, r * 1.4, ["#fffef2", "#f2efd0", "#b9d3cc"]), { kb: 2, sb: 10 }); gesichtP(q, x, y, r, "#5d7f92");
      for (let i = 0; i < 46; i += 1) sternP(q, rnd() * W, rnd() * H * 0.5, 1.4 + rnd() * 2.8, `rgba(255,252,225,${0.4 + rnd() * 0.5})`, 4, 0.3);
      let xx = -10, i = 0; while (xx < W) { const b = k * (0.1 + 0.08 * rnd()), h = k * (0.16 + 0.2 * rnd()), t = i % 4 === 2; const yb = H * 0.86; papier(q, (c) => { if (t) { c.rect(xx + b * 0.3, yb - h * 1.7, b * 0.4, h * 1.7); c.moveTo(xx + b * 0.24, yb - h * 1.7); c.lineTo(xx + b * 0.5, yb - h * 2.15); c.lineTo(xx + b * 0.76, yb - h * 1.7); c.closePath(); } else { c.rect(xx, yb - h, b, h); if (i % 3 === 0) { c.moveTo(xx + b, yb - h); c.arc(xx + b / 2, yb - h, b * 0.42, 0, Math.PI, true); } } }, ["#3c6f9a", "#2d5d8a", "#4c86a6", "#356a92"][i % 4], { kb: 1.4, kante: "rgba(190,235,240,.6)", sb: 6 }); q.fillStyle = "rgba(255,226,150,.8)"; if (!t) for (let a = 0; a < 3; a += 1) for (let c = 0; c < 2; c += 1) if (rnd() < 0.6) { q.beginPath(); q.roundRect(xx + b * (0.16 + a * 0.27), yb - h * (0.8 - c * 0.36), b * 0.12, h * 0.17, b * 0.06); q.fill(); } xx += b * 0.96; i += 1; }
    } else if (n === 4) { // Sterne an Schnüren, ein grosser Halbmond
      q.fillStyle = rund(q, mx, H * 0.36, 0, k * 0.75, ["rgba(255,205,235,.5)", "rgba(200,140,230,.16)", "rgba(200,140,230,0)"]); q.fillRect(0, 0, W, H);
      for (let j = 0; j < 90; j += 1) { q.fillStyle = `rgba(255,250,235,${0.25 + 0.5 * rnd()})`; q.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); }
      const r = k * 0.23, y = H * 0.36; papier(q, (c) => { c.arc(mx, y, r, 0.6, 5.1); c.arc(mx + r * 0.46, y - r * 0.12, r * 0.8, 4.75, 0.93, true); c.closePath(); }, verlauf(q, mx - r, y - r, mx + r, y + r, ["#fff6cf", "#ffd676", "#d9983c"]), { kb: 2, sb: 12, kante: "#fff7dc" });
      const z = W > H ? 17 : 10; for (let j = 0; j < z; j += 1) { const x = (W * (j + 0.5)) / z + (rnd() - 0.5) * 12, y1 = H * (0.1 + 0.52 * rnd()); q.strokeStyle = "rgba(255,240,215,.35)"; q.lineWidth = 1; q.beginPath(); q.moveTo(x, 0); q.lineTo(x, y1); q.stroke(); const s = k * (0.022 + 0.026 * rnd()); q.save(); q.shadowColor = "rgba(20,0,50,.5)"; q.shadowBlur = 5; q.shadowOffsetY = 2; sternP(q, x, y1, s, ["#ffe08c", "#fff3d1", "#ffc6dd"][j % 3], j % 2 ? 5 : 8, j % 2 ? 0.45 : 0.55); q.restore(); }
    } else if (n === 5) { // Alpen im Morgenrot
      q.fillStyle = rund(q, mx, H * 0.6, 0, k * 0.9, ["rgba(255,232,170,.85)", "rgba(255,190,150,.25)", "rgba(255,190,150,0)"]); q.fillRect(0, 0, W, H); strahlen(q, mx, H * 0.6, W, 30, "rgba(255,226,170,.12)", "rgba(255,240,210,.05)");
      const kette = (y, h, z, f, schnee) => { const P = [[-20, y]]; for (let j = 0; j <= z; j += 1) P.push([(W * j) / z + (rnd() - 0.5) * (W / z) * 0.35, y - h * (j % 2 ? 0.7 + 0.42 * rnd() : 0.16 + 0.2 * rnd())]); P.push([W + 20, y]); papier(q, (c) => { c.moveTo(-20, H + 20); for (const [a, b] of P) c.lineTo(a, b); c.lineTo(W + 20, H + 20); c.closePath(); }, f, { kb: 1.6, sb: 9, sy: -2, kante: "rgba(255,240,235,.7)" }); if (schnee) for (let j = 2; j < P.length - 1; j += 1) if (P[j][1] < P[j - 1][1] && P[j][1] < P[j + 1][1]) { const [a, b] = P[j], l = P[j - 1], m = P[j + 1], u = 0.36; q.beginPath(); q.moveTo(a, b); q.lineTo(a + (m[0] - a) * u, b + (m[1] - b) * u); q.lineTo(a + (m[0] - a) * u * 0.45, b + (m[1] - b) * u * 0.7); q.lineTo(a, b + h * 0.22); q.lineTo(a + (l[0] - a) * u * 0.5, b + (l[1] - b) * u * 0.7); q.lineTo(a + (l[0] - a) * u, b + (l[1] - b) * u); q.closePath(); q.fillStyle = "rgba(255,248,244,.92)"; q.fill(); } };
      const z = W > H ? 13 : 7; kette(H * 0.76, H * 0.4, z, verlauf(q, 0, H * 0.35, 0, H * 0.8, ["#8d7cc0", "#d991a8"]), true); kette(H * 0.88, H * 0.3, z + 2, verlauf(q, 0, H * 0.55, 0, H * 0.9, ["#5f5aa6", "#a8709f"]), true); kette(H * 0.97, H * 0.16, z * 2 + 1, "#3d4a8a", false);
    } else { // Die Sternenkuppel der Königin, unten Glut
      const y = H * 0.9; q.fillStyle = rund(q, mx, y, 0, H * 1.1, ["rgba(140,90,255,.7)", "rgba(90,50,190,.35)", "rgba(20,10,60,0)"]); q.fillRect(0, 0, W, H);
      const R = Math.hypot(Math.max(mx, W - mx), y); for (let j = 1; j <= 11; j += 1) { const r = (R * j) / 11, z = 25; for (let a = 0; a <= z; a += 1) { const w = Math.PI + (Math.PI * (a + (j % 2) * 0.5)) / z; const x = mx + Math.cos(w) * r, yy = y + Math.sin(w) * r; if (x > -5 && x < W + 5 && yy > -5) sternP(q, x, yy, k * (0.005 + 0.0016 * j), j % 3 ? "rgba(255,240,205,.92)" : "#ffd36b", 6, 0.35); } }
      q.strokeStyle = "rgba(190,150,255,.13)"; q.lineWidth = 1.5; for (let a = 0; a <= 25; a += 1) { const w = Math.PI + (Math.PI * a) / 25; q.beginPath(); q.moveTo(mx, y); q.lineTo(mx + Math.cos(w) * R, y + Math.sin(w) * R); q.stroke(); }
      const r = k * 0.32; papier(q, (c) => { c.arc(mx, y - r * 0.5, r, 0.12, Math.PI - 0.12); c.arc(mx, y - r * 0.78, r * 1.02, Math.PI - 0.42, 0.42, true); c.closePath(); }, verlauf(q, mx - r, 0, mx + r, 0, ["#c78cff", "#fff4d6", "#ffd98c", "#a86ae0"]), { kb: 2, sb: 14, kante: "#fff" });
    }
    korn(q, W, H, Math.round((W * H) / 300), rnd);
    // Oben und an den Seiten fällt das Licht ab – die Bühne hat Tiefe.
    q.fillStyle = verlauf(q, 0, 0, 0, H * 0.34, ["rgba(20,5,45,.5)", "rgba(20,5,45,0)"]); q.fillRect(0, 0, W, H * 0.34); q.fillStyle = verlauf(q, 0, 0, W, 0, [[0, "rgba(20,5,45,.5)"], [0.2, "rgba(20,5,45,0)"], [0.86, "rgba(20,5,45,0)"], [1, "rgba(20,5,45,.42)"]]); q.fillRect(0, 0, W, H); q.fillStyle = verlauf(q, 0, H * 0.75, 0, H, ["rgba(20,5,45,0)", "rgba(20,5,45,.3)"]); q.fillRect(0, H * 0.75, W, H * 0.25);
  }

  // Eine Reihe: ein langer Streifen Papier, der sich hin- und herschiebt.
  const REIHEN = [
    [["wolken", 0.24, "#f3bcb7", "#fff1e4", 0.8], ["draperie", 0.3, "#8fd0bd", "#4f9f8e", 0], ["balustrade", 0.13, "#ffe9d2", "#d9a78f", 0.25]],
    [["hecken", 0.26, "#4f9f82", "#d8f0c4", 0.7], ["hecken", 0.2, "#2f7f6c", "#bfe6bd", 1], ["blumen", 0.12, "#1f6457", "#ffb7c9", 0.5]],
    [["daecher", 0.24, "#d98f6d", "#ffe2bd", 0.5], ["orangen", 0.22, "#2f7f78", "#ffcf7a", 0.8], ["balustrade", 0.12, "#f9e3bd", "#b98a62", 0.2]],
    [["wellen", 0.27, "#8fd8cf", "#f4fffa", 1], ["wellen", 0.22, "#4fb0bd", "#dff9f5", -1.25], ["wellen", 0.17, "#2b7fa3", "#c4eef0", 1.5], ["wellen", 0.11, "#1b5684", "#a8e0ea", -1.8]],
    [["wolken", 0.26, "#b98ad0", "#ffe3f3", 0.9], ["wolken", 0.2, "#8a63b8", "#f3d2f0", -1.1], ["wolken", 0.13, "#5c4297", "#d9b8ea", 1.3]],
    [["tannen", 0.25, "#4a5f96", "#d8d3f0", 0.6], ["pferde", 0.24, "#fff0dc", "#7a3f5f", 3], ["tannen", 0.13, "#27396f", "#b9b6e2", -0.9]],
    [["flammen", 0.3, "#8a2a86", "#e08ae8", 0.8], ["flammen", 0.23, "#e0662a", "#ffd27a", -1.1], ["flammen", 0.15, "#ffb63d", "#fff3c0", 1.4]],
  ];
  function reiheMalen(q, w, h, art, f, k, rnd) {
    const P = (pfad, o = {}) => papier(q, pfad, verlauf(q, 0, 0, 0, h, [k, f, f]), { kante: k, kb: 1.8, sb: 8, sy: -2, tief: 0.35, ...o });
    if (art === "wellen") {
      const n = Math.max(6, Math.round(w / (h * 1.05))), b = w / n; P((c) => { c.moveTo(-10, h + 20); c.lineTo(-10, h * 0.55); for (let i = 0; i < n; i += 1) { const x = i * b; c.bezierCurveTo(x + b * 0.3, h * 0.6, x + b * 0.42, h * 0.1, x + b * 0.8, h * 0.13); c.bezierCurveTo(x + b * 1.02, h * 0.16, x + b * 0.94, h * 0.44, x + b * 0.74, h * 0.38); c.bezierCurveTo(x + b * 0.8, h * 0.5, x + b * 0.9, h * 0.55, x + b, h * 0.55); } c.lineTo(w + 10, h + 20); c.closePath(); });
      q.strokeStyle = k; q.lineWidth = 1.6; q.globalAlpha = 0.6; for (let i = 0; i < n; i += 1) for (let j = 1; j < 3; j += 1) { const x = i * b; q.beginPath(); q.moveTo(x + b * 0.1, h * (0.55 + j * 0.14)); q.bezierCurveTo(x + b * 0.4, h * (0.6 + j * 0.13), x + b * 0.5, h * (0.26 + j * 0.13), x + b * 0.78, h * (0.27 + j * 0.13)); q.stroke(); } q.globalAlpha = 1;
    } else if (art === "wolken") {
      const n = Math.max(5, Math.round(w / (h * 0.8))), b = w / n; P((c) => { c.moveTo(-10, h + 20); c.lineTo(-10, h * 0.6); for (let i = 0; i < n; i += 1) { const r = b * (0.42 + 0.22 * rnd()); c.arc(i * b + b / 2, h * 0.62, Math.min(r, h * 0.55), Math.PI, 0); } c.lineTo(w + 10, h + 20); c.closePath(); }); q.strokeStyle = k; q.globalAlpha = 0.55; q.lineWidth = Math.max(2, h * 0.02); for (let i = 0; i < n; i += 1) schnecke(q, i * b + b * 0.5, h * 0.62, b * 0.2, -0.3, i % 2 ? 1 : -1); q.globalAlpha = 1;
    } else if (art === "hecken") {
      const n = Math.max(5, Math.round(w / (h * 0.62))), b = w / n; P((c) => { c.rect(-10, h * 0.62, w + 20, h); for (let i = 0; i < n; i += 1) { const x = i * b + b / 2; if (i % 3 === 0) { c.moveTo(x - b * 0.3, h * 0.66); c.lineTo(x, h * 0.08); c.lineTo(x + b * 0.3, h * 0.66); } else if (i % 3 === 1) { kreis(c, x, h * 0.42, b * 0.29); } else { kreis(c, x, h * 0.55, b * 0.27); kreis(c, x, h * 0.25, b * 0.17); } } });
    } else if (art === "blumen") {
      P((c) => { c.moveTo(-10, h + 20); const n = Math.round(w / (h * 0.5)); for (let i = 0; i <= n; i += 1) c.arc((w * i) / n, h * 0.62, h * 0.32, Math.PI, 0); c.lineTo(w + 10, h + 20); c.closePath(); }); for (let i = 0; i < w / (h * 0.36); i += 1) rosette(q, i * h * 0.36 + rnd() * 6, h * (0.42 + 0.3 * rnd()), h * 0.13, [k, "#fff0c9", "#ffd36e"][i % 3]);
    } else if (art === "draperie") {
      return; // hängt oben am Portal (saalMalen)
    } else if (art === "balustrade") {
      const n = Math.round(w / (h * 0.42)), b = w / n; q.fillStyle = verlauf(q, 0, 0, 0, h, [f, k]); papier(q, (c) => { c.rect(-10, 2, w + 20, h * 0.17); c.rect(-10, h * 0.8, w + 20, h * 0.3); for (let i = 0; i < n; i += 1) { const x = i * b + b / 2; c.moveTo(x - b * 0.14, h * 0.17); c.bezierCurveTo(x - b * 0.5, h * 0.5, x - b * 0.4, h * 0.62, x - b * 0.12, h * 0.8); c.lineTo(x + b * 0.12, h * 0.8); c.bezierCurveTo(x + b * 0.4, h * 0.62, x + b * 0.5, h * 0.5, x + b * 0.14, h * 0.17); c.closePath(); } }, verlauf(q, 0, 0, 0, h, ["#fffaf0", f, k]), { kante: "#fffaf0", kb: 1.5, sb: 6 });
    } else if (art === "daecher") {
      let x = -10; P((c) => { c.rect(-10, h * 0.8, w + 20, h); while (x < w + 10) { const b = h * (0.4 + 0.3 * rnd()), y = h * (0.3 + 0.3 * rnd()); c.rect(x, y, b, h); if (rnd() < 0.4) { c.moveTo(x + b * 0.15, y); c.bezierCurveTo(x + b * 0.1, y - b * 0.45, x + b * 0.9, y - b * 0.45, x + b * 0.85, y); } else { c.moveTo(x - 4, y); c.lineTo(x + b / 2, y - b * 0.3); c.lineTo(x + b + 4, y); } x += b * 1.02; } });
      for (let i = 0; i < w / (h * 0.24); i += 1) { q.fillStyle = i % 3 ? "rgba(90,30,60,.4)" : "#ffe49a"; q.beginPath(); q.roundRect(i * h * 0.24 + 6, h * (0.62 + 0.18 * (i % 2)), h * 0.055, h * 0.11, h * 0.027); q.fill(); }
    } else if (art === "orangen") {
      const n = Math.max(5, Math.round(w / (h * 0.9))), b = w / n; for (let i = 0; i < n; i += 1) { const x = i * b + b / 2; P((c) => { c.rect(x - h * 0.03, h * 0.5, h * 0.06, h * 0.4); kreis(c, x, h * 0.36, h * 0.29); kreis(c, x - h * 0.2, h * 0.46, h * 0.16); kreis(c, x + h * 0.2, h * 0.46, h * 0.16); }, { kante: "rgba(210,245,220,.7)" }); papier(q, (c) => { c.moveTo(x - h * 0.14, h * 0.78); c.lineTo(x + h * 0.14, h * 0.78); c.lineTo(x + h * 0.1, h + 8); c.lineTo(x - h * 0.1, h + 8); c.closePath(); }, "#e59a6d", { kb: 1.4, sb: 4 }); q.fillStyle = "#ffa23c"; for (let j = 0; j < 7; j += 1) { q.beginPath(); kreis(q, x + (rnd() - 0.5) * h * 0.46, h * (0.18 + 0.36 * rnd()), h * 0.035); q.fill(); } }
    } else if (art === "tannen") {
      const n = Math.round(w / (h * 0.3)), b = w / n; P((c) => { c.rect(-10, h * 0.86, w + 20, h); for (let i = 0; i < n; i += 1) { const x = i * b + b / 2, y = h * (0.06 + 0.3 * rnd()), l = h * 0.9 - y; c.moveTo(x, y); for (let j = 1; j < 4; j += 1) { c.lineTo(x + b * (0.2 + 0.13 * j), y + (l * j) / 3.4); c.lineTo(x + b * (0.08 + 0.09 * j), y + (l * j) / 3.4); } c.lineTo(x + b * 0.5, h * 0.92); c.lineTo(x - b * 0.5, h * 0.92); for (let j = 3; j > 0; j -= 1) { c.lineTo(x - b * (0.08 + 0.09 * j), y + (l * j) / 3.4); c.lineTo(x - b * (0.2 + 0.13 * j), y + (l * j) / 3.4); } c.closePath(); } });
    } else if (art === "pferde") { // Karussellpferde im Galopp, an Stangen
      const n = Math.max(3, Math.round(w / (h * 1.5))), b = w / n; for (let i = 0; i < n; i += 1) { q.save(); q.translate(i * b + b / 2, h * (i % 2 ? 0.46 : 0.54)); const s = h * 0.0042; q.scale(-s, s); q.strokeStyle = GOLD; q.lineWidth = 7; q.beginPath(); q.moveTo(0, -200); q.lineTo(0, 200); q.stroke(); papier(q, (c) => { c.moveTo(-62, -22); c.bezierCurveTo(-20, -38, 26, -30, 48, -46); c.bezierCurveTo(56, -76, 70, -96, 92, -98); c.lineTo(98, -112); c.lineTo(106, -96); c.bezierCurveTo(122, -88, 134, -70, 136, -58); c.lineTo(120, -52); c.bezierCurveTo(108, -62, 100, -62, 94, -54); c.bezierCurveTo(88, -30, 82, -12, 66, 2); c.lineTo(104, 22); c.lineTo(120, 52); c.lineTo(108, 56); c.lineTo(92, 32); c.lineTo(48, 18); c.bezierCurveTo(10, 26, -20, 22, -44, 10); c.lineTo(-78, 34); c.lineTo(-108, 28); c.lineTo(-106, 40); c.lineTo(-74, 48); c.lineTo(-40, 32); c.lineTo(-62, 12); c.bezierCurveTo(-76, 0, -74, -14, -62, -22); c.closePath(); }, verlauf(q, 0, -100, 0, 60, ["#fffaf0", f, "#d9b08e"]), { kb: 4, kante: k, sb: 8 }); q.fillStyle = ["#5fc4ac", "#ff8fb0", "#7ab6e8"][i % 3]; q.beginPath(); q.ellipse(4, -30, 26, 12, 0.08, 0, TAU); q.fill(); q.strokeStyle = GOLD; q.lineWidth = 6; q.beginPath(); q.moveTo(88, -92); q.bezierCurveTo(62, -86, 52, -62, 38, -50); q.moveTo(-62, -20); q.bezierCurveTo(-96, -40, -104, -6, -124, 2); q.stroke(); q.fillStyle = TINTE; q.beginPath(); kreis(q, 108, -80, 4); q.fill(); q.restore(); }
    } else if (art === "flammen") {
      const n = Math.max(7, Math.round(w / (h * 0.42))), b = w / n; P((c) => { c.moveTo(-10, h + 20); c.lineTo(-10, h * 0.7); for (let i = 0; i < n; i += 1) { const x = i * b, t = h * (0.05 + 0.3 * rnd()); c.bezierCurveTo(x + b * 0.1, h * 0.55, x + b * 0.5, h * 0.5, x + b * 0.42, t); c.bezierCurveTo(x + b * 0.95, h * 0.35, x + b * 0.9, h * 0.6, x + b, h * 0.7); } c.lineTo(w + 10, h + 20); c.closePath(); }); q.globalAlpha = 0.4; q.fillStyle = k; for (let i = 0; i < n; i += 1) { const x = i * b + b * 0.5; q.beginPath(); q.moveTo(x - b * 0.2, h); q.bezierCurveTo(x - b * 0.24, h * 0.7, x + b * 0.1, h * 0.7, x, h * 0.46); q.bezierCurveTo(x + b * 0.3, h * 0.7, x + b * 0.24, h * 0.86, x + b * 0.18, h); q.fill(); } q.globalAlpha = 1;
    }
  }

  // Der Saal: Portal mit Vorhängen (hinten) und Rampe mit Graben (vorn) – in
  // der Auflösung des Bildes gemalt, je Bildschirmform eigens gesetzt.
  function samt(q, x0, x1, y0, y1, n, F = ["#6d1238", "#c23a68", "#f07f9f", "#8f1f4a"]) { const b = (x1 - x0) / n; for (let i = 0; i < n; i += 1) { q.fillStyle = verlauf(q, x0 + i * b, 0, x0 + (i + 1) * b, 0, F); q.fillRect(x0 + i * b, y0, b + 0.6, y1 - y0); } }
  function fransen(q, x0, x1, yVon, d) { const n = Math.max(2, Math.round((x1 - x0) / d)); for (let i = 0; i < n; i += 1) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n, y = yVon(x); q.fillStyle = i % 2 ? GOLDH : GOLD; q.beginPath(); q.moveTo(x - d * 0.42, y); q.lineTo(x + d * 0.42, y); q.lineTo(x + d * 0.3, y + d * 1.7); q.lineTo(x - d * 0.3, y + d * 1.7); q.fill(); } }
  function portalMalen(q) {
    const { cssW: W, frei, grube, boden, hoch } = view, H = grube - frei, sb = view.seite;
    // Der Bühnenboden: Bretter, die auf die Mitte zulaufen.
    const yB = boden - view.tiefe; q.save(); q.beginPath(); q.rect(0, yB, W, grube - yB + 20); q.clip(); q.fillStyle = verlauf(q, 0, yB, 0, grube, ["#7d4a4a", "#c08a68", "#efc593"]); q.fillRect(0, yB, W, grube - yB + 20); q.strokeStyle = "rgba(70,25,40,.35)"; q.lineWidth = 1.3; for (let i = -16; i <= 16; i += 1) { q.beginPath(); q.moveTo(W / 2 + i * W * 0.055, yB); q.lineTo(W / 2 + i * W * 0.085, grube + 10); q.stroke(); } q.fillStyle = "rgba(255,240,210,.28)"; q.fillRect(0, yB, W, 1.5); q.restore();
    // Die Vorhänge an den Seiten, mit Goldkordel gerafft.
    for (const s of [0, 1]) { q.save(); if (s) { q.translate(W, 0); q.scale(-1, 1); } q.beginPath(); q.moveTo(0, frei); q.lineTo(sb, frei); q.bezierCurveTo(sb * 0.98, frei + H * 0.3, sb * 0.94, frei + H * 0.46, sb * 0.5, frei + H * 0.62); q.bezierCurveTo(sb * 0.8, frei + H * 0.76, sb * 0.86, frei + H * 0.88, sb * 0.92, boden + 4); q.lineTo(0, boden + 4); q.closePath(); q.save(); q.shadowColor = "rgba(20,0,30,.7)"; q.shadowBlur = 14; q.shadowOffsetX = 5; q.fillStyle = "#8f1f4a"; q.fill(); q.restore(); q.clip(); samt(q, 0, sb, frei, boden + 4, Math.max(2, Math.round(sb / 24))); q.fillStyle = verlauf(q, 0, frei, 0, boden, ["rgba(30,0,40,.6)", "rgba(30,0,40,0)", "rgba(30,0,40,.25)"]); q.fillRect(0, frei, sb, H); q.restore(); q.save(); if (s) { q.translate(W, 0); q.scale(-1, 1); } q.strokeStyle = GOLD; q.lineWidth = Math.max(3, sb * 0.05); q.beginPath(); q.moveTo(0, frei + H * 0.58); q.quadraticCurveTo(sb * 0.3, frei + H * 0.655, sb * 0.53, frei + H * 0.62); q.stroke(); q.strokeStyle = GOLDH; q.lineWidth *= 0.35; q.stroke(); if (sb > 40) { papier(q, (c) => { c.ellipse(sb * 0.46, frei + H * 0.65, sb * 0.06, sb * 0.08, 0, 0, TAU); c.moveTo(sb * 0.4, frei + H * 0.66); c.lineTo(sb * 0.52, frei + H * 0.66); c.lineTo(sb * 0.55, frei + H * 0.66 + sb * 0.3); c.lineTo(sb * 0.37, frei + H * 0.66 + sb * 0.3); c.closePath(); }, GOLD, { kb: 1.5, kante: GOLDH, sb: 6 }); } q.restore(); }
    // Der Querbehang mit Bögen, Fransen und Kartusche.
    const lh = view.behang, n = hoch ? 4 : 7, b = W / n; if (frei > 0) { q.fillStyle = verlauf(q, 0, 0, 0, frei, ["#2a0a2e", "#5a1238"]); q.fillRect(0, 0, W, frei + 1); }
    const zug = (x) => { const u = (((x % b) + b) % b) / b; return frei + lh * (0.5 + 0.5 * 4 * u * (1 - u) * 0.95); };
    q.save(); q.beginPath(); q.moveTo(0, frei - 1); q.lineTo(W, frei - 1); for (let i = 60 * n; i >= 0; i -= 1) q.lineTo((W * i) / (60 * n), zug((W * i) / (60 * n) - 0.01)); q.closePath(); q.save(); q.shadowColor = "rgba(20,0,30,.75)"; q.shadowBlur = 14; q.shadowOffsetY = 6; q.fillStyle = "#a02854"; q.fill(); q.restore(); q.clip(); for (let i = 0; i < n; i += 1) { q.fillStyle = verlauf(q, 0, frei, 0, frei + lh, ["#d9587f", "#a02854", "#6d1238"]); q.fillRect(i * b, frei - 1, b + 1, lh + 2); q.strokeStyle = "rgba(255,190,205,.4)"; q.lineWidth = Math.max(1.4, lh * 0.035); for (let j = 1; j < 5; j += 1) { q.beginPath(); q.moveTo(i * b + b * 0.04 * j, frei); q.quadraticCurveTo(i * b + b / 2, frei + lh * (0.24 * j + 0.1), (i + 1) * b - b * 0.04 * j, frei); q.stroke(); } } q.restore();
    fransen(q, 0, W, zug, Math.max(3.2, lh * 0.1));
    q.fillStyle = verlauf(q, 0, frei - 1, 0, frei + lh * 0.16, [GOLDH, GOLD, GOLDD]); q.fillRect(0, frei - 1, W, lh * 0.13); q.fillStyle = "rgba(90,40,20,.6)"; q.fillRect(0, frei + lh * 0.13 - 1, W, 1.4);
    for (let i = 1; i < n; i += 1) papier(q, (c) => { c.moveTo(i * b - lh * 0.09, frei + lh * 0.06); c.lineTo(i * b + lh * 0.09, frei + lh * 0.06); c.lineTo(i * b + lh * 0.05, frei + lh * 0.62); c.lineTo(i * b, frei + lh * 0.84); c.lineTo(i * b - lh * 0.05, frei + lh * 0.62); c.closePath(); }, verlauf(q, i * b - 8, 0, i * b + 8, 0, [GOLDD, GOLDH, GOLD]), { kb: 1, kante: GOLDD, sb: 5 });
  }
  function grabenMalen(q, W, H) { // Ursprung: Oberkante der Rampe; H bis zum unteren Bildrand.
    const { hoch } = view, lip = view.rampe; const rnd = zufallVon(77);
    q.fillStyle = verlauf(q, 0, lip * 0.4, 0, H, ["#5a2150", "#331039", "#1c0826"]); q.fillRect(0, lip * 0.5, W, H);
    const kopf = (x, y, r, f, art) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, r * 0.8, r, 0, 0, TAU); q.fill(); q.beginPath(); for (const s of [-1, 1]) { kreis(q, x + s * r * 0.8, y + r * 0.3, r * 0.36); kreis(q, x + s * r * 0.82, y - r * 0.24, r * 0.34); } kreis(q, x, y - r * 0.55, r * 0.75); q.fill(); q.beginPath(); q.moveTo(x - r * 2, y + r * 3.4); q.bezierCurveTo(x - r * 1.9, y + r * 1.2, x - r * 0.5, y + r * 1.3, x, y + r * 1.1); q.bezierCurveTo(x + r * 0.5, y + r * 1.3, x + r * 1.9, y + r * 1.2, x + r * 2, y + r * 3.4); q.fill(); if (art === 1) { q.beginPath(); q.ellipse(x, y - r * 1.8, r * 0.7, r * 1.3, 0, 0, TAU); q.fill(); } };
    const licht = (x, y, r) => { q.fillStyle = rund(q, x, y, 0, r, ["rgba(255,214,140,.75)", "rgba(255,170,90,.22)", "rgba(255,160,80,0)"]); q.fillRect(x - r, y - r, r * 2, r * 2); };
    // Die Musiker: Pulte mit Lämpchen, Perücken, Geigenbögen, Bassschnecken.
    const r = hoch ? Math.min(W * 0.026, H * 0.05) : Math.min(H * 0.17, W * 0.014), n = Math.round(W / (r * 5.4)); const y1 = lip + r * (hoch ? 2.1 : 2.4);
    for (let i = 0; i < n; i += 1) { const x = ((i + 0.5) * W) / n; licht(x + r * 1.4, y1 + r * 0.6, r * 4); }
    for (let i = 0; i < n; i += 1) { const x = ((i + 0.5) * W) / n, f = ["#3d1544", "#47194c", "#371040"][i % 3]; if (i % 4 === 1) { q.strokeStyle = "#7a4a3c"; q.lineWidth = r * 0.36; q.beginPath(); q.moveTo(x + r * 1.7, y1 + r * 3); q.lineTo(x + r * 1.5, y1 - r * 1.7); q.stroke(); q.lineWidth = r * 0.2; schnecke(q, x + r * 1.5, y1 - r * 1.9, r * 0.45, 0.4); } kopf(x, y1 + (i % 2) * r * 0.5, r, f, 0); if (i % 4 !== 1) { q.strokeStyle = "#c08a55"; q.lineWidth = Math.max(1, r * 0.14); q.beginPath(); q.moveTo(x + r * 0.6, y1 + r * 2); q.lineTo(x + r * 2.7, y1 - r * 1.1); q.stroke(); } q.fillStyle = "#f4e3bf"; q.beginPath(); q.moveTo(x + r * 1.6, y1 + r * 1.7); q.lineTo(x + r * 3.2, y1 + r * 1.5); q.lineTo(x + r * 3.1, y1 + r * 2.7); q.lineTo(x + r * 1.7, y1 + r * 2.9); q.fill(); }
    if (hoch) { // Hochkant liegt im Graben die Partitur, aufgeschlagen für den Daumen.
      const D = view.daumen, o = view.blatt - view.grube, x0 = W * 0.025, x1 = W * 0.975, rand = 13;
      q.save(); q.beginPath(); q.moveTo(x0 + rand, o); q.quadraticCurveTo(W * 0.25, o - 5, W * 0.5, o + 5); q.quadraticCurveTo(W * 0.75, o - 5, x1 - rand, o); q.quadraticCurveTo(x1, o, x1, o + rand); q.lineTo(x1 + 3, H + 20); q.lineTo(x0 - 3, H + 20); q.lineTo(x0, o + rand); q.quadraticCurveTo(x0, o, x0 + rand, o); q.closePath(); q.shadowColor = "rgba(10,0,20,.8)"; q.shadowBlur = 16; q.shadowOffsetY = -2; q.fillStyle = verlauf(q, 0, o, 0, H, ["#fbe7c4", "#f0d0a4", "#d9a988", "#9c6573"]); q.fill(); q.shadowColor = "transparent"; q.clip();
      q.fillStyle = verlauf(q, 0, 0, W, 0, [[0, "rgba(90,30,60,.42)"], [0.12, "rgba(90,30,60,0)"], [0.47, "rgba(90,30,60,0)"], [0.5, "rgba(90,30,60,.17)"], [0.53, "rgba(90,30,60,0)"], [0.88, "rgba(90,30,60,0)"], [1, "rgba(90,30,60,.42)"]]); q.fillRect(0, o - 10, W, H); korn(q, W, H, 900, rnd);
      // Fünf Linien über den ganzen Umfang, ein Violinschlüssel, Taktstriche.
      const l0 = Math.max(o + W * 0.13, D.a - view.grube + 14), l1 = D.b - view.grube - 8, dl = (l1 - l0) / 4; q.strokeStyle = "rgba(74,28,50,.5)"; q.lineWidth = 1.3; for (let i = 0; i < 5; i += 1) { q.beginPath(); q.moveTo(x0 + 12, l0 + i * dl); q.lineTo(x1 - 12, l0 + i * dl); q.stroke(); }
      q.lineWidth = 1.6; for (const x of [x0 + 12, x1 - 12, x1 - 18]) { q.beginPath(); q.moveTo(x, l0); q.lineTo(x, l1); q.stroke(); }
      q.save(); q.translate(x0 + W * 0.09, l0 + dl * 3); const s = dl / 31; q.scale(s, s); q.strokeStyle = "rgba(74,28,50,.42)"; q.lineWidth = 5.4; q.lineCap = "round"; q.beginPath(); q.moveTo(2, 8); q.bezierCurveTo(-13, 6, -11, -13, 4, -13); q.bezierCurveTo(24, -12, 24, 22, 0, 23); q.bezierCurveTo(-32, 22, -32, -14, -8, -36); q.bezierCurveTo(10, -52, 18, -66, 13, -86); q.bezierCurveTo(6, -104, -8, -84, -5, -62); q.lineTo(9, 42); q.bezierCurveTo(10, 58, -12, 60, -12, 46); q.stroke(); q.beginPath(); kreis(q, -8, 46, 5); q.fillStyle = "rgba(74,28,50,.42)"; q.fill(); q.restore();
      q.restore();
    }
    // Die Rampe: Goldleiste, davor die Muscheln mit den Lichtern.
    q.fillStyle = verlauf(q, 0, 0, 0, lip, ["#fff0c0", "#e2ad52", "#8a5520", "#4a2410"]); q.fillRect(0, 0, W, lip); q.fillStyle = "rgba(255,255,255,.5)"; q.fillRect(0, 0, W, 1.4); q.fillStyle = verlauf(q, 0, lip, 0, lip + r * 1.6, ["rgba(10,0,20,.75)", "rgba(10,0,20,0)"]); q.fillRect(0, lip, W, r * 1.6);
    const z = view.muscheln; for (let i = 0; i < z; i += 1) { const x = ((i + 0.5) * W) / z, s = lip * 1.02; papier(q, (c) => { c.moveTo(x - s * 0.24, lip * 0.98); for (let j = 0; j <= 6; j += 1) { const w = Math.PI + (Math.PI * j) / 6; c.lineTo(x + Math.cos(w) * s * (j % 2 ? 0.86 : 0.98), lip * 0.86 + Math.sin(w) * s * (j % 2 ? 0.62 : 0.74)); } c.lineTo(x + s * 0.24, lip * 0.98); c.closePath(); }, verlauf(q, 0, 0, 0, lip, ["#fffaf0", "#ffd9c4", "#d98f8a"]), { kb: 1.2, kante: "#fffaf0", sb: 4, sy: 2 }); q.strokeStyle = "rgba(150,70,80,.5)"; q.lineWidth = 1; for (let j = 1; j < 6; j += 1) { const w = Math.PI + (Math.PI * j) / 6; q.beginPath(); q.moveTo(x, lip * 0.94); q.lineTo(x + Math.cos(w) * s * 0.8, lip * 0.86 + Math.sin(w) * s * 0.6); q.stroke(); } }
  }
  function vorhangMalen(q, W, H) { // Eine Hälfte des Vorhangs; die Kante liegt rechts.
    samt(q, 0, W, 0, H, 9); q.fillStyle = verlauf(q, 0, 0, 0, H, ["rgba(30,0,40,.55)", "rgba(30,0,40,0)", "rgba(30,0,40,.35)"]); q.fillRect(0, 0, W, H); q.fillStyle = verlauf(q, W - 16, 0, W, 0, [GOLDD, GOLDH, GOLD]); q.fillRect(W - 14, 0, 14, H); q.save(); q.translate(0, H - 26); q.fillStyle = GOLD; q.fillRect(0, 0, W, 8); fransen(q, 0, W, () => 8, 8); q.restore();
    q.strokeStyle = "rgba(255,214,140,.5)"; q.lineWidth = 5; for (const y of [0.3, 0.62]) { schnecke(q, W * 0.42, H * y, W * 0.12, 0, 1); schnecke(q, W * 0.62, H * y, W * 0.12, Math.PI, 1); }
  }

  // ---------------------------------------------------------------------------
  // Der Stapel: alles Papier liegt als Rechteck in EINEM Puffer je Bild
  // ---------------------------------------------------------------------------
  const VS = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 a_ort; layout(location=1) in vec2 a_uv; layout(location=2) in vec4 a_farbe; layout(location=3) in vec4 a_mehr;
    uniform vec2 u_mass; uniform vec4 u_stueck;
    out vec2 v_uv; out vec4 v_f; out vec4 v_x; out vec2 v_o;
    void main() { v_uv = a_uv; v_f = a_farbe; v_x = a_mehr; v_o = (a_ort - u_stueck.xy) / u_stueck.zw; gl_Position = vec4(a_ort.x * u_mass.x - 1.0, 1.0 - a_ort.y * u_mass.y, 0.0, 1.0); }`;
  const BLATT_FS = `#version 300 es
    precision mediump float;
    in highp vec2 v_uv; in vec4 v_f; in vec4 v_x; uniform sampler2D u_tex; out vec4 o;
    void main() { vec4 t = texture(u_tex, v_uv) * v_f; o = vec4(t.rgb, t.a * (1.0 - v_x.x)); }`;
  // Das Band der Stimme: quer (uv.y von -1 bis 1) ein heller Kern, seidene
  // Fäden, die mitlaufen, ein dunkler Saum (damit man es auch vor Hellem
  // sieht) und ein Schein, der nur Licht dazugibt.
  const BAND_FS = `#version 300 es
    precision highp float;
    in vec2 v_uv; in vec4 v_f; in vec4 v_x; out vec4 o;
    void main() {
      float v = v_uv.y, r = abs(v), s = v_uv.x;
      float dreh = 0.05 * sin(s * 1.5) + 0.03 * sin(s * 3.7);
      float faden = 0.5 + 0.5 * sin((v + dreh) * 46.0 + s * 0.7);
      float koerper = 1.0 - smoothstep(0.25, 0.29, r), saum = (1.0 - smoothstep(0.3, 0.38, r)) * (1.0 - koerper);
      float mitte = exp(-pow((v + dreh * 0.7) * 8.0, 2.0)), welle = 0.5 + 0.5 * sin(s * 2.6 - v * 6.0);
      vec3 c = v_f.rgb * (1.02 - 1.3 * r + 0.12 * faden + 0.12 * welle);
      c = mix(c, vec3(1.0, 0.99, 0.94), clamp(mitte * (0.86 + 0.14 * welle), 0.0, 1.0));
      float schein = pow(max(0.0, 1.0 - r), 2.6) * 0.62;
      vec3 aus = c * koerper + vec3(0.2, 0.04, 0.16) * saum * 0.5 + v_f.rgb * schein * (1.0 - koerper);
      o = vec4(aus, koerper + saum * 0.5) * v_f.a;
    }`;
  // Das Glas: u_tex sagt, wie die Wand geneigt ist (r, g) und wo sie glänzt
  // (b); u_grund ist der Prospekt, den es bricht – jede Farbe ein wenig anders.
  const GLAS_FS = `#version 300 es
    precision highp float;
    in vec2 v_uv; in vec4 v_f; in vec4 v_x; in vec2 v_o; uniform sampler2D u_tex, u_grund; uniform vec3 u_licht; uniform float u_zeit; out vec4 o;
    void main() {
      vec4 t = texture(u_tex, v_uv);
      if (t.a < 0.01) discard;
      vec2 n = t.rg * 2.0 - 1.0; float v = v_x.y, u = v_x.z, e = v_f.r;
      vec2 d = vec2(n.x * 0.17, n.y * 0.1 + 0.02);
      vec2 q = clamp(v_o - d, 0.01, 0.99);
      vec3 c = vec3(texture(u_grund, clamp(q - d * 0.16, 0.01, 0.99)).r, texture(u_grund, q).g, texture(u_grund, clamp(q + d * 0.2, 0.01, 0.99)).b);
      float rand = abs(n.x); rand *= rand;
      c = c * vec3(0.92, 1.02, 1.1) * (1.0 - 0.45 * rand) + vec3(0.27, 0.33, 0.4) * (1.0 - 0.7 * rand);
      c += vec3(0.62, 0.7, 0.85) * (1.0 - 0.6 * rand) * max(0.0, 0.72 - dot(c, vec3(0.33)));
      float hoehe = 1.06 - 1.12 * e + 0.018 * sin(u * 9.0 + u_zeit * 23.0);
      float voll = smoothstep(hoehe - 0.03, hoehe + 0.03, v) * step(0.004, e);
      vec3 gold = vec3(1.0, 0.76, 0.28) * (0.72 + 0.5 * (1.0 - rand)) + vec3(0.3, 0.22, 0.1) * smoothstep(0.05, 0.0, abs(v - hoehe - 0.03));
      c = mix(c, gold, voll * 0.86);
      c += t.b * mix(vec3(0.95), u_licht, 0.25) * (0.9 + 0.35 * sin(u_zeit * 3.0 + v_o.x * 40.0));
      float riss = abs(u - 0.5 + 0.2 * sin(v * 19.0) + 0.09 * sin(v * 43.0)), zwei = abs(v - 0.34 + 0.3 * (u - 0.5) + 0.07 * sin(u * 31.0));
      c += v_f.g * (smoothstep(0.045, 0.0, riss) + smoothstep(0.03, 0.0, zwei)) * vec3(1.0, 0.98, 0.9);
      o = vec4(c, 1.0) * t.a * v_f.b;
    }`;

  const ECKE = 24, BLATT_N = 3600;
  const stapel = { buf: new ArrayBuffer(BLATT_N * 4 * ECKE), n: 0, z: 0, zuege: Array.from({ length: 160 }, () => ({ p: null, A: null, von: 0, n: 0 })) };
  stapel.f = new Float32Array(stapel.buf); stapel.b = new Uint8Array(stapel.buf);
  const bild = { ok: false, prog: {}, vao: null, vbo: null };
  let gl = null, hud = null, g2 = null;

  // Eine kleine Rechenlade: Verschieben, Drehen, Strecken – wie bei einer
  // 2D-Leinwand, aber für den Stapel.
  const mat = new Float64Array(6), matLager = Array.from({ length: 14 }, () => new Float64Array(6));
  let matI = 0;
  const F = { r: 1, g: 1, b: 1, a: 1, add: 0 };
  const merk = () => { matLager[matI].set(mat); matI += 1; };
  const zurueck = () => { matI -= 1; mat.set(matLager[matI]); };
  const anfang = () => { mat[0] = 1; mat[1] = 0; mat[2] = 0; mat[3] = 1; mat[4] = state.wackelX; mat[5] = state.wackelY; };
  const schieb = (x, y) => { mat[4] += mat[0] * x + mat[2] * y; mat[5] += mat[1] * x + mat[3] * y; };
  const mass = (x, y = x) => { mat[0] *= x; mat[1] *= x; mat[2] *= y; mat[3] *= y; };
  const dreh = (w) => { const c = Math.cos(w), s = Math.sin(w), a = mat[0], b = mat[1], d = mat[2], e = mat[3]; mat[0] = a * c + d * s; mat[1] = b * c + e * s; mat[2] = d * c - a * s; mat[3] = e * c - b * s; };
  const farbe = (a = 1, add = 0, r = 1, g = 1, b = 1) => { F.a = a; F.add = add; F.r = r; F.g = g; F.b = b; };

  function zug(p, A) {
    let z = stapel.z ? stapel.zuege[stapel.z - 1] : null;
    if (!z || z.p !== p || z.A !== A) { if (stapel.z >= stapel.zuege.length) return null; z = stapel.zuege[stapel.z]; stapel.z += 1; z.p = p; z.A = A; z.von = stapel.n; z.n = 0; }
    return stapel.n < BLATT_N ? z : null;
  }
  function ecke(i, x, y, u, v, r, g, b, a, x0, x1, x2) {
    const f = i * 6, c = i * ECKE + 16, B8 = stapel.b;
    stapel.f[f] = x; stapel.f[f + 1] = y; stapel.f[f + 2] = u; stapel.f[f + 3] = v;
    B8[c] = r; B8[c + 1] = g; B8[c + 2] = b; B8[c + 3] = a; B8[c + 4] = x0; B8[c + 5] = x1; B8[c + 6] = x2; B8[c + 7] = 0;
  }
  // Ein Blatt an die Stelle der Rechenlade: Sein Anker (ax, ay) liegt auf ihr.
  // Ohne WebGL gibt es kein Einfärben beim Zeichnen: Kleine Blätter bekommen
  // je Farbton (sechs Stufen je Kanal) einmal eine gefärbte Abschrift.
  function gefaerbt(b) {
    const s = (v) => Math.round(Math.min(1, v) * 5), r = s(F.r), g = s(F.g), bl = s(F.b), key = r * 36 + g * 6 + bl;
    if (key === 215 || b.w * b.h > 70000) return null;
    const liste = b.farben || (b.farben = new Map());
    let c = liste.get(key);
    if (!c) {
      c = document.createElement("canvas"); c.width = b.w; c.height = b.h; const q = c.getContext("2d");
      q.drawImage(b.A.c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h); q.globalCompositeOperation = "multiply"; q.fillStyle = `rgb(${r * 51},${g * 51},${bl * 51})`; q.fillRect(0, 0, b.w, b.h);
      q.globalCompositeOperation = "destination-in"; q.drawImage(b.A.c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
      liste.set(key, c);
    }
    return c;
  }
  function blatt(b) {
    if (!b || F.a <= 0.003) return;
    if (!bild.ok) {
      g2.setTransform(mat[0] * view.sk, mat[1] * view.sk, mat[2] * view.sk, mat[3] * view.sk, mat[4] * view.sk, mat[5] * view.sk);
      g2.globalAlpha = Math.min(1, F.a); g2.globalCompositeOperation = F.add > 0.5 ? "lighter" : "source-over";
      const f = gefaerbt(b), k = b.k || 1;
      if (f) g2.drawImage(f, -b.ax, -b.ay, b.w * k, b.h * k); else g2.drawImage(b.A.c, b.x, b.y, b.w, b.h, -b.ax, -b.ay, b.w * k, b.h * k);
      return;
    }
    const z = zug("blatt", b.A); if (!z) return;
    const W = b.A.c.width, H = b.A.c.height, x0 = -b.ax, y0 = -b.ay, k = b.k || 1, x1 = x0 + b.w * k, y1 = y0 + b.h * k, i = stapel.n * 4, a = Math.min(1, F.a) * 255, r = Math.min(255, F.r * a), g = Math.min(255, F.g * a), bl = Math.min(255, F.b * a), ad = F.add * 255, [m0, m1, m2, m3, m4, m5] = mat;
    ecke(i, m0 * x0 + m2 * y0 + m4, m1 * x0 + m3 * y0 + m5, b.x / W, b.y / H, r, g, bl, a, ad, 0, 0);
    ecke(i + 1, m0 * x1 + m2 * y0 + m4, m1 * x1 + m3 * y0 + m5, (b.x + b.w) / W, b.y / H, r, g, bl, a, ad, 0, 0);
    ecke(i + 2, m0 * x1 + m2 * y1 + m4, m1 * x1 + m3 * y1 + m5, (b.x + b.w) / W, (b.y + b.h) / H, r, g, bl, a, ad, 0, 0);
    ecke(i + 3, m0 * x0 + m2 * y1 + m4, m1 * x0 + m3 * y1 + m5, b.x / W, (b.y + b.h) / H, r, g, bl, a, ad, 0, 0);
    stapel.n += 1; z.n += 1;
  }
  // Ein Blatt mitten auf (x, y), s mal so gross wie gemalt, um w gedreht.
  function legen(b, x, y, sx, sy, w) { anfang(); mat[4] += x; mat[5] += y; if (w) dreh(w); mass(sx, sy); blatt(b); }
  // Eine Linie aus einem gestreckten Strich.
  function linie(x0, y0, x1, y1, d) { const l = Math.hypot(x1 - x0, y1 - y0); if (l < 0.01) return; anfang(); mat[4] += (x0 + x1) / 2; mat[5] += (y0 + y1) / 2; dreh(Math.atan2(y1 - y0, x1 - x0)); mass(l / B.strich.w, d / B.strich.h); blatt(B.strich); }

  // Das Glas k: seine Mitte bei (x, y), h hoch; e: wie voll von Klang, riss.
  function glasLegen(k, x, y, h, w, e, riss, a) {
    const G = B.glas[k], s = h / GLASH;
    anfang(); mat[4] += x; mat[5] += y; dreh(w); mass(s);
    if (!bild.ok) { farbe(a); blatt(G.flach); if (e > 0.01) { farbe(e * 0.8 * a, 1); mass(1.2); blatt(G.flach); mass(1 / 1.2); } farbe(a); blatt(G.zier); return; }
    const b = G.karte, z = zug("glas", b.A); if (!z) return;
    const W = b.A.c.width, H = b.A.c.height, i = stapel.n * 4, x1 = b.w / 2, y1 = b.h / 2, [m0, m1, m2, m3, m4, m5] = mat, E = Math.min(255, e * 255), R = Math.min(255, riss * 255), AA = a * 255;
    ecke(i, -m0 * x1 - m2 * y1 + m4, -m1 * x1 - m3 * y1 + m5, b.x / W, b.y / H, E, R, AA, 0, 0, 0, 0);
    ecke(i + 1, m0 * x1 - m2 * y1 + m4, m1 * x1 - m3 * y1 + m5, (b.x + b.w) / W, b.y / H, E, R, AA, 0, 0, 0, 255);
    ecke(i + 2, m0 * x1 + m2 * y1 + m4, m1 * x1 + m3 * y1 + m5, (b.x + b.w) / W, (b.y + b.h) / H, E, R, AA, 0, 0, 255, 255);
    ecke(i + 3, -m0 * x1 + m2 * y1 + m4, -m1 * x1 + m3 * y1 + m5, b.x / W, (b.y + b.h) / H, E, R, AA, 0, 0, 255, 0);
    stapel.n += 1; z.n += 1;
  }

  // Das Band von Probe zu Probe. P: Punkte [x, y, s, Alpha, Dicke, Farbe …].
  const BP_N = 170, BP = new Float32Array(BP_N * 8);
  let bpN = 0;
  function bandPunkt(x, y, s, a, d, r, g, b) { if (bpN >= BP_N) return; BP.set([x, y, s, a, d, r, g, b], bpN * 8); bpN += 1; }
  // Vorn und hinten bekommt es eine runde Kappe (offen: am Mund keine).
  const BK = new Float32Array(BP_N * 8 + 80);
  function kappe(n, von, zu) { // schreibt vier Punkte über das Ende hinaus
    const p = von * 8, q = zu * 8, dx = BP[p] - BP[q], dy = BP[p + 1] - BP[q + 1], l = Math.hypot(dx, dy) || 1, d = BP[p + 4];
    for (let k = 1; k <= 4; k += 1) { const w = (k / 4.2) * (Math.PI / 2), j = (n + k - 1) * 8; for (let i = 0; i < 8; i += 1) BK[j + i] = BP[p + i]; BK[j] += (dx / l) * d * 0.62 * Math.sin(w); BK[j + 1] += (dy / l) * d * 0.62 * Math.sin(w); BK[j + 4] = d * Math.cos(w); }
    return n + 4;
  }
  function bandLegen(offen) {
    let n = bpN; bpN = 0; if (n < 1) return;
    if (n === 1) { BP.copyWithin(8, 0, 8); BP[8] += 1; n = 2; }
    if (n > BP_N - 9) n = BP_N - 9;
    let m = 0; if (!offen) { m = kappe(0, 0, 1); for (let k = 0; k < 2; k += 1) for (let i = 0; i < 8; i += 1) { const a = k * 8 + i, b = (3 - k) * 8 + i, v = BK[a]; BK[a] = BK[b]; BK[b] = v; } }
    BK.set(BP.subarray(0, n * 8), m * 8); m += n; m = kappe(m, n - 1, n - 2);
    BP.set(BK.subarray(0, m * 8)); n = m;
    if (!bild.ok) {
      g2.setTransform(view.sk, 0, 0, view.sk, 0, 0); g2.lineCap = "round"; g2.lineJoin = "round"; let dick = 0; for (let i = 0; i < n; i += 1) dick = Math.max(dick, BP[i * 8 + 4]);
      for (const [d, art] of [[0.72, 0], [0.54, 1], [0.2, 2]]) { g2.beginPath(); for (let i = 0; i < n; i += 1) g2.lineTo(BP[i * 8] + state.wackelX, BP[i * 8 + 1] + state.wackelY); g2.globalCompositeOperation = "source-over"; g2.globalAlpha = art ? 0.95 : 0.6; g2.lineWidth = dick * d; g2.strokeStyle = art === 0 ? "#2a0d33" : art === 1 ? `rgb(${BP[5] * 255},${BP[6] * 255},${BP[7] * 255})` : "#fffdf0"; g2.stroke(); }
      return;
    }
    const z = zug("band", null); if (!z) return;
    let ax = 0, ay = 0, bx = 0, by = 0;
    for (let i = 0; i < n; i += 1) {
      const p = i * 8, v = Math.max(0, i - 1) * 8, w = Math.min(n - 1, i + 1) * 8, dx = BP[w] - BP[v], dy = BP[w + 1] - BP[v + 1], l = Math.hypot(dx, dy) || 1, d = BP[p + 4];
      const nx = (-dy / l) * d, ny = (dx / l) * d, x = BP[p] + state.wackelX, y = BP[p + 1] + state.wackelY, cx = x - nx, cy = y - ny, ex = x + nx, ey = y + ny;
      if (i && stapel.n < BLATT_N) {
        const q = p - 8, j = stapel.n * 4; ecke(j, ax, ay, BP[q + 2], -1, BP[q + 5] * 255, BP[q + 6] * 255, BP[q + 7] * 255, BP[q + 3] * 255, 0, 0, 0); ecke(j + 1, cx, cy, BP[p + 2], -1, BP[p + 5] * 255, BP[p + 6] * 255, BP[p + 7] * 255, BP[p + 3] * 255, 0, 0, 0); ecke(j + 2, ex, ey, BP[p + 2], 1, BP[p + 5] * 255, BP[p + 6] * 255, BP[p + 7] * 255, BP[p + 3] * 255, 0, 0, 0); ecke(j + 3, bx, by, BP[q + 2], 1, BP[q + 5] * 255, BP[q + 6] * 255, BP[q + 7] * 255, BP[q + 3] * 255, 0, 0, 0); stapel.n += 1; z.n += 1;
      }
      ax = cx; ay = cy; bx = ex; by = ey;
    }
  }

  // --- Die Grafikkarte -------------------------------------------------------
  function programm(fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(art); gl.shaderSource(s, q.replace(/^\s+/gm, "")); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Primadonna, Schattierer: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Primadonna, Programm: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function grafikBauen() {
    bild.prog = { blatt: programm(BLATT_FS), band: programm(BAND_FS), glas: programm(GLAS_FS) };
    bild.vao = gl.createVertexArray(); bild.vbo = gl.createBuffer();
    const ibo = gl.createBuffer(), l = new Uint16Array(BLATT_N * 6);
    for (let i = 0; i < BLATT_N; i += 1) l.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindVertexArray(bild.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.vbo); gl.bufferData(gl.ARRAY_BUFFER, stapel.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, ECKE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, ECKE, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ECKE, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, ECKE, 20);
    gl.bindVertexArray(null);
    bild.ok = true;
  }
  function textur(A) {
    if (A.tex && !A.frisch) return A.tex;
    if (!A.tex) A.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, A.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !A.roh);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, A.c);
    if (A.mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, A.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    A.frisch = false;
    return A.tex;
  }
  function texturWeg(A) { if (A?.tex && gl) { gl.deleteTexture(A.tex); A.tex = null; } if (A) A.frisch = true; }
  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "pri-canvas"; canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas"); hud.className = "pri-hud"; hud.setAttribute("aria-hidden", "true");
    g2 = hud.getContext("2d");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); bild.ok = false; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; view.cssW = 0; });
    canvas.addEventListener("webglcontextrestored", () => {
      for (const A of alleTexturen()) { A.tex = null; A.frisch = true; }
      try { grafikBauen(); } catch (fehler) { console.warn(fehler); }
      view.cssW = 0;
    });
  }
  // Der ganze Stapel auf einmal: einmal hochladen, dann Zug um Zug zeichnen.
  function stapelMalen() {
    gl.viewport(0, 0, view.pw, view.ph);
    gl.clearColor(0.1, 0.03, 0.14, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);
    for (let i = 0; i < stapel.z; i += 1) if (stapel.zuege[i].A) textur(stapel.zuege[i].A);
    gl.bindVertexArray(bild.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bild.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, stapel.b, 0, stapel.n * 4 * ECKE);
    let p = "";
    for (let i = 0; i < stapel.z; i += 1) {
      const z = stapel.zuege[i]; if (!z.n) continue;
      const P = bild.prog[z.p];
      if (p !== z.p) {
        p = z.p; gl.useProgram(P.p);
        gl.uniform2f(P.u.u_mass, 2 / view.cssW, 2 / view.cssH);
        if (P.u.u_stueck) gl.uniform4f(P.u.u_stueck, 0, view.frei, view.cssW, view.grube - view.frei);
        if (P.u.u_tex) gl.uniform1i(P.u.u_tex, 0);
        if (z.p === "glas") { const L = BUEHNEN[state.buehne].licht; gl.uniform1i(P.u.u_grund, 1); gl.uniform1f(P.u.u_zeit, state.zeit % 600); gl.uniform3f(P.u.u_licht, L[0], L[1], L[2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textur(prospekt(state.buehne).A)); gl.activeTexture(gl.TEXTURE0); }
      }
      if (z.A) gl.bindTexture(gl.TEXTURE_2D, z.A.tex);
      gl.drawElements(gl.TRIANGLES, z.n * 6, gl.UNSIGNED_SHORT, z.von * 12);
    }
    gl.bindVertexArray(null);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Alles in CSS-Pixeln: mx, wo ihr Mund steht; m je Meter; y0, wo das hohe C
  // liegt; sp je Halbton; u, wie lang ihr Kopf ist; boden, wo sie steht;
  // grube, wo der Graben beginnt; daumen (hochkant): wo der Daumen für die
  // höchste (a) und die tiefste Note (b) liegt.
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, sk: 1, frei: 0, sicher: 0, hoch: false, mx: 100, m: 36, y0: 180, sp: 14, u: 84, boden: 560, grube: 566, tiefe: 30, rampe: 18, blatt: 600, behang: 50, seite: 40, muscheln: 7, daumen: null, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "pri-platz");
    feld = shell.el("div", "pri-feld");
    if (!canvas) { grafikStarten(); dingeMalen(); }
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }
  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(probe); sicherPx = probe.offsetHeight || 0; probe.remove();
    return sicherPx;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.round(Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0)), sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher });
    view.hoch = cssH - frei > cssW * 1.2;
    const H = cssH - frei, spanne = K.HI - K.LO;
    if (view.hoch) {
      // Unten der Graben, zugleich die Fläche für den Daumen: rund ein Drittel.
      const graben = Math.max(168, Math.min(H * 0.37, 330)) + sicher;
      view.grube = Math.round(cssH - graben); view.rampe = Math.round(clamp(cssW * 0.052, 15, 30));
      view.tiefe = Math.round(clamp(H * 0.05, 18, 52)); view.boden = view.grube - Math.round(view.tiefe * 0.3);
      const decke = clamp(H * 0.155, 66, 150);
      view.y0 = Math.round(frei + decke); view.sp = (view.boden - 4 - view.y0) / (K.HOCH - K.LO);
      view.mx = Math.round(cssW * 0.262); view.behang = Math.round(clamp(H * 0.075, 34, 84)); view.seite = Math.round(cssW * 0.1); view.muscheln = 7; view.blatt = view.grube + view.rampe + Math.round(cssW * 0.062);
      view.u = Math.min(view.mx * 0.9, view.sp * 6.6);
      const a = view.grube + 8, b = cssH - sicher - 16; view.daumen = { y0: view.grube - 4, a, b, proST: (b - a) / spanne };
    } else {
      view.daumen = null;
      const graben = clamp(cssH * 0.135, 40, 150);
      view.grube = Math.round(cssH - graben); view.rampe = Math.round(clamp(cssH * 0.034, 12, 34));
      view.tiefe = Math.round(clamp(H * 0.09, 24, 84)); view.boden = view.grube - Math.round(view.tiefe * 0.34);
      const decke = clamp(H * 0.17, 56, 165);
      view.y0 = Math.round(frei + decke); view.sp = (view.boden - 4 - view.y0) / (K.HOCH - K.LO);
      view.u = Math.min(cssW * 0.15, view.sp * 7.4); view.mx = Math.round(Math.max(cssW * 0.2, Math.min(cssW * 0.25, view.u * 1.75)));
      view.behang = Math.round(clamp(H * 0.12, 34, 120)); view.seite = Math.round(clamp(cssW * 0.085, 40, 150)); view.muscheln = Math.max(9, Math.round(cssW / 110));
    }
    view.m = (cssW - view.mx) / K.WEITE;
    flaecheSetzen();
    promptSetzen();
  }
  function flaecheSetzen() {
    view.pw = Math.max(2, Math.round(view.cssW * view.dpr * view.guete)); view.ph = Math.max(2, Math.round(view.cssH * view.dpr * view.guete));
    view.sk = bild.ok ? view.dpr : Math.min(1.5, view.dpr) * view.guete;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(view.cssW * view.sk), hh = Math.round(view.cssH * view.sk);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    state.hudLeer = false;
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird mit weniger
  // Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest) return;
    if (sekunden < 0.2) view.mittel += (sekunden - view.mittel) * 0.08;
    if (view.vorher && view.mittel < view.vorher.mittel * 0.85) view.vorher = null;
    if (sekunden > 0.027) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) {
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) { neu = view.vorher.guete; view.fest = true; } // Kleiner half nichts (Stromsparmodus).
      else { view.vorher = { guete: view.guete, mittel: view.mittel }; neu = Math.max(0.42, view.guete - (view.mittel > 0.045 ? 0.25 : 0.15)); view.decke = Math.min(view.decke, view.guete - 0.05); }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0;
    flaecheSetzen();
  }

  // ---------------------------------------------------------------------------
  // Die Malerei: was von der Bildschirmform abhängt
  // ---------------------------------------------------------------------------
  // Prospekt und Reihen aller sieben Bühnen, das Portal, der Graben, der
  // Vorhang. Zuerst, was man sofort braucht; der Rest entsteht nebenbei –
  // in Häppchen von wenigen Millisekunden je Bild (malenTakt).
  const kunst = { schluessel: "", seit: 0, will: "", prospekt: [], reihen: [], portal: null, graben: null, vorhang: null, arbeit: [], plakat: null, plakatNr: -1 };
  const alleTexturen = () => [...atlanten, ...kunst.prospekt, ...kunst.reihen.flat(), kunst.portal, kunst.graben, kunst.vorhang, kunst.plakat].map((x) => x?.A || x).filter(Boolean);
  const prospekt = (n) => { if (!kunst.prospekt[n]) prospektJetzt(n); return kunst.prospekt[n]; };
  // Ein Bild in CSS-Massen w × h, k Bildpunkte je CSS-Pixel fein gemalt.
  function gemalt(w, h, k, malen) { const c = leinwand(w * k, h * k), q = c.getContext("2d", { willReadFrequently: true }); q.scale(k, k); malen(q, w, h); const b = ganz(c); b.k = 1 / k; return b; }
  const feinheit = () => (view.hoch ? Math.min(view.dpr, 1.6) : Math.min(view.dpr, view.cssW > 1000 ? 1 : 1.5));
  function prospektJetzt(n) { kunst.prospekt[n] = gemalt(view.cssW, view.grube - view.frei, feinheit() * 0.85, (q, w, h) => prospektMalen(q, w, h, n)); }
  function reiheJetzt(n, i) {
    const [art, hoch, f, k, tempo] = REIHEN[n][i]; if (art === "draperie") return;
    const w = view.cssW * 1.24, h = (view.grube - view.frei) * hoch * (view.hoch ? 0.8 : 1), rnd = zufallVon(500 + n * 31 + i * 7);
    const b = gemalt(w, h + 14, feinheit(), (q) => { q.translate(0, 12); reiheMalen(q, w, h, art, f, k, rnd); });
    b.hoehe = h; b.tempo = tempo; b.art = art; kunst.reihen[n][i] = b;
  }
  function kunstNeu(sofort) {
    const key = `${view.cssW}x${view.cssH}:${view.frei}:${view.sicher}:${view.dpr}`;
    if (key === kunst.schluessel) return;
    // Dreht jemand das Gerät, ändert sich die Grösse ein paar Bilder lang:
    // Erst wenn sie steht, wird neu gemalt.
    if (!sofort && kunst.schluessel) { if (kunst.will !== key) { kunst.will = key; kunst.seit = performance.now(); } if (performance.now() - kunst.seit < 140) return; }
    kunst.schluessel = key;
    for (const x of [...kunst.prospekt, ...kunst.reihen.flat(), kunst.portal, kunst.graben, kunst.vorhang]) if (x) texturWeg(x.A);
    kunst.prospekt = []; kunst.reihen = BUEHNEN.map(() => []); kunst.arbeit = [];
    const n = state.buehne, W = view.cssW, k = view.hoch ? view.dpr : Math.min(view.dpr, W > 1000 ? 1.25 : 2);
    prospektJetzt(n); for (let i = 0; i < REIHEN[n].length; i += 1) reiheJetzt(n, i);
    kunst.portal = gemalt(W, view.grube + 12, k, (q) => portalMalen(q));
    kunst.graben = gemalt(W, view.cssH - view.grube, k, (q, w, h) => grabenMalen(q, w, h));
    kunst.vorhang = gemalt(W * 0.54, view.grube - view.frei + 6, Math.min(k, 1.25), (q, w, h) => vorhangMalen(q, w, h));
    // Vom Portal nur, wo etwas ist: Behang, zwei Vorhänge, Boden.
    const P = kunst.portal, stueck = (x, y, w, h) => ({ A: P.A, x: Math.round(x * k), y: Math.round(y * k), w: Math.round(w * k), h: Math.round(h * k), ax: 0, ay: 0, k: 1 / k, ox: Math.round(x * k) / k, oy: Math.round(y * k) / k });
    const yBeh = view.frei + view.behang * 1.35, yBod = view.boden - view.tiefe, sb = view.seite + 24;
    kunst.stuecke = [stueck(0, 0, W, yBeh), stueck(0, yBeh, sb, yBod - yBeh), stueck(W - sb, yBeh, sb, yBod - yBeh)]; kunst.boden = stueck(0, yBod, W, view.grube + 12 - yBod);
    for (let j = 1; j < 7; j += 1) { const b = (n + j) % 7; kunst.arbeit.push(() => prospektJetzt(b)); for (let i = 0; i < REIHEN[b].length; i += 1) kunst.arbeit.push(() => reiheJetzt(b, i)); }
  }
  // Ein Stück Arbeit je Bild; hochgeladen wird es im nächsten.
  let hochladen = null;
  function malenTakt() {
    if (hochladen) { if (bild.ok) textur(hochladen.A); hochladen = null; return; }
    const f = kunst.arbeit.shift(); if (!f) return;
    f(); hochladen = null;
  }
  function buehneFertig(n) { if (!kunst.prospekt[n]) prospektJetzt(n); for (let i = 0; i < REIHEN[n].length; i += 1) if (!kunst.reihen[n][i]) reiheJetzt(n, i); }
  function umbauen(n) { const b = n % 7; if (b === state.buehne) return; buehneFertig(b); state.umbau = { von: state.buehne, nach: b, t: 0 }; state.buehne = b; }

  // Das Programmschild am Graben: die wievielte Arie, wie sie heisst, von wem.
  const ROEMISCH = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI"];
  function plakatZeigen(n) {
    if (kunst.plakatNr === n && kunst.plakat && kunst.plakatHoch === view.hoch) return;
    kunst.plakatHoch = view.hoch;
    const a = kern.ARIEN[n % 7], w = 520, h = 104;
    if (!kunst.plakat) { const c = leinwand(w, h); kunst.plakat = ganz(c); kunst.plakat.A.mip = true; kunst.plakat.ax = w / 2; kunst.plakat.ay = h / 2; }
    const c = kunst.plakat.A.c, q = c.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h);
    if (!view.hoch) papier(q, (p) => { p.moveTo(34, 8); p.lineTo(w - 34, 8); p.quadraticCurveTo(w - 30, 26, w - 10, h / 2); p.quadraticCurveTo(w - 30, h - 26, w - 34, h - 12); p.lineTo(34, h - 12); p.quadraticCurveTo(30, h - 26, 10, h / 2); p.quadraticCurveTo(30, 26, 34, 8); p.closePath(); }, verlauf(q, 0, 0, 0, h, ["#fffaf0", "#f7e3c4"]), { kb: 4, kante: GOLD, sb: 6, sy: 3 });
    q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = TINTE;
    const s = 'Georgia, "Palatino Linotype", "Times New Roman", serif'; q.font = `italic 700 38px ${s}`; q.fillText(a.name, w / 2, 40, w - 96);
    q.font = `600 21px ${s}`; q.fillStyle = "#9b5a2a"; q.fillText(`${ROEMISCH[n] || n + 1}  ·  ${a.von}${n >= 7 ? "  ·  da capo" : ""}`, w / 2, 74, w - 96);
    kunst.plakat.A.frisch = true; kunst.plakatNr = n; state.plakatT = state.zeit;
  }

  // ---------------------------------------------------------------------------
  // Das Bild, von hinten nach vorn
  // ---------------------------------------------------------------------------
  // Vor dem ersten Ton singt sie sich ein: ein stummer Probelauf des Piloten.
  const szene = () => (state.phase === "bereit" && state.demo ? state.demo : state.S);
  const STIMMFARBE = [[1, 0.5, 0.42], [1, 0.74, 0.3], [1, 0.86, 0.5], [0.94, 0.82, 1], [0.66, 0.92, 1]];
  const sf = [1, 1, 1];
  function stimmFarbe(st) { const x = clamp((st - 60) / 24, 0, 1) * 4, i = Math.min(3, Math.floor(x)), u = x - i; for (let k = 0; k < 3; k += 1) sf[k] = lerp(STIMMFARBE[i][k], STIMMFARBE[i + 1][k], u); return sf; }

  function maleBuehne() {
    const H = view.grube - view.frei, W = view.cssW, t = state.zeit, U0 = state.umbau, n = state.buehne, ruhe = ruhig() ? 0.4 : 1;
    const auf = U0 ? glattweg(U0.t / (UMBAU_T * 0.72)) : 1, neu = U0 ? feder((U0.t - UMBAU_T * 0.3) / (UMBAU_T * 0.7)) : 1;
    farbe(1); legen(prospekt(n), 0, view.frei, 1, 1, 0);
    if (n === 6 && state.wetter > 0) { farbe(state.wetter * 0.5, 1, 0.7, 0.6, 1); legen(B.schein, W * 0.62, view.frei + H * 0.5, W / 90, H / 90, 0); }
    if (U0 && auf < 1) { farbe(1); legen(prospekt(U0.von), 0, view.frei - auf * (H + 20), 1, 1, 0); farbe(0.35 * (1 - auf), 0, 0.1, 0.02, 0.15); legen(B.strich, W / 2, view.frei + H - auf * (H + 20) + 5, W / 16, 0.9, 0); }
    // Wolken an Schnüren, die auf- und abfahren.
    const yBod = view.boden - view.tiefe, wo = [0.9, 0.55, 0.5, 0.62, 0.8, 0.7, 0.4][n];
    for (let i = 0; i < 3; i += 1) {
      const x = W * [0.45, 0.72, 0.93][i] + Math.sin(t * 0.17 + i * 2.1) * W * 0.05, y = view.frei + H * ([0.33, 0.2, 0.42][i] + 0.035 * Math.sin(t * (0.5 + i * 0.13) + i)) - (1 - neu) * H * 0.5, s = (view.hoch ? 0.42 : 0.62) * (0.8 + 0.2 * i) * Math.min(1.3, W / (view.hoch ? 390 : 1200));
      farbe(0.5, 0, 0.9, 0.8, 0.7); for (const d of [-60, 60]) linie(x + d * s, view.frei, x + d * s, y - 30 * s, 1);
      const F0 = BUEHNEN[n].licht; farbe(wo, 0, lerp(1, F0[0], 0.6), lerp(1, F0[1], 0.6), lerp(1, F0[2], 0.6)); legen(B.wolke, x, y, s, s, 0.03 * Math.sin(t * 0.8 + i));
    }
    // Zahnräder in der Kulisse: Hier wird alles von Hand gekurbelt.
    const rs = Math.min(0.62, W / 700) * (view.hoch ? 1.05 : 0.8);
    farbe(1, 0, 0.86, 0.72, 0.8); legen(B.rad, W - view.seite * 0.9, yBod - H * 0.2, rs, rs, t * 0.7); legen(B.rad, W - view.seite * 0.9 - 150 * rs, yBod - H * 0.2 + 88 * rs, rs * 0.7, rs * 0.7, -t); legen(B.rad, view.seite * 1.2, yBod - H * 0.3, rs * 0.9, rs * 0.9, -t * 0.8);
    // Die Papierreihen; beim Umbau versinken die alten, die neuen steigen auf.
    const reihen = (b, tief) => {
      const R = kunst.reihen[b], z = REIHEN[b].length;
      for (let i = 0; i < z; i += 1) {
        const r = R[i]; if (!r) continue;
        const frei = (z - 1 - i) * H * 0.062, wieg = r.art === "balustrade" ? 0 : Math.sin(t * (0.55 + 0.12 * i) * Math.sign(r.tempo || 1) + i * 1.7);
        const x = -W * 0.12 + wieg * W * 0.045 * Math.min(1.6, Math.abs(r.tempo)) * ruhe * (r.art === "pferde" ? 1.1 : 1), hub = r.art === "wellen" ? 5 : r.art === "flammen" ? 7 : r.art === "pferde" ? 9 : r.art === "wolken" ? 4 : 0;
        const y = yBod + 10 - r.hoehe - frei + Math.cos(t * (0.8 + 0.2 * i) + i * 2) * hub * ruhe + tief * (r.hoehe + frei + 20) * (1 + 0.2 * i);
        const sy = r.art === "flammen" ? 1 + 0.07 * Math.sin(t * 6 + i * 2) * ruhe : 1;
        farbe(1); anfang(); schieb(x, y + r.hoehe + 12); mass(1, sy); schieb(0, -r.hoehe - 12); blatt(r);
        // Zwischen den Wellen fährt die Gondel mit dem Tenor.
        if (b === 3 && i === 1) { const gs = (view.hoch ? 0.3 : 0.5) * Math.min(1.25, W / (view.hoch ? 390 : 1300)), a = szene().W.arien[szene().arie]; const u = a && a.wiegt ? (szene().t - a.T0 + 2) / (a.T1 - a.T0 + 3) : 0.5; farbe(1); legen(B.gondel, W * (1.06 - 0.5 * clamp(u, 0, 1)), y + r.hoehe * 0.2 + Math.sin(t * 1.5) * 4 + 30 * gs, -gs, gs, 0.05 * Math.sin(t * 1.5 + 1)); }
      }
    };
    if (U0 && auf < 1) reihen(U0.von, auf);
    reihen(n, U0 ? 1 - neu : 0);
    farbe(1); legen(kunst.boden, kunst.boden.ox, kunst.boden.oy, 1, 1, 0);
    // Das Licht der Rampe steigt von unten in die Bühne.
    const L = BUEHNEN[n].licht; farbe(0.3 + 0.03 * Math.sin(t * 9), 1, 1, 0.72, 0.42); legen(B.schein, W / 2, view.grube, W / 74, H / 330, 0);
    // Der Verfolger: ein Lichtkegel von rechts oben auf die Primadonna.
    const px = view.mx - view.u * 0.25, py = Math.min(yBild(state.mund), view.boden), qx = view.hoch ? W * 1.02 : W * 0.78, qy = view.frei - 10, l = Math.hypot(px - qx, py - qy);
    farbe(0.34 * state.licht, 1, L[0], L[1], L[2]); legen(B.kegel, qx, qy, (view.u * 3.4) / 252, (l * 1.25) / 256, Math.atan2(py - qy, px - qx) - Math.PI / 2);
    farbe(1); for (const s of kunst.stuecke) legen(s, s.ox, s.oy, 1, 1, 0);
  }

  // Der Leuchter: wo sein Ring hängt, wie gross er ist, wie schief.
  const LO_ = { x: 0, y: 0, s: 1, w: 0 };
  function leuchterOrt() {
    const W = view.cssW, L = state.leuchter; LO_.s = view.hoch ? Math.min(0.24, (view.y0 - view.frei) / 430) * (W / 390) ** 0.6 : Math.min((W * 0.2) / 620, (view.y0 - view.frei) / 260);
    LO_.x = W * (view.hoch ? 0.62 : 0.55); LO_.y = view.frei + view.behang * 0.42 + L.y * view.sp; LO_.w = L.w;
    return LO_;
  }
  const SEIL_AN = [[-150, 158], [0, 24], [150, 158]], REISST = [2, 0, 1];
  function maleLeuchter() {
    const S = szene(), L = leuchterOrt(), t = state.zeit; let { x, y, w } = L; const s = L.s, x0 = L.x;
    if (state.endet) {
      const u = clamp((t - state.endet) / FALL_T, 0, 1), zx = view.mx - view.u * 0.34, zy = state.kracht ? Math.max(yBild(state.mund) - view.u * 1.5, 0) : yBild(state.mund) - view.u * 1.6;
      x = lerp(x, zx, u * (2 - u) * 0.6 + u * u * 0.4); y = lerp(y, zy, u * u); w = lerp(w, state.kracht ? -0.18 : 0.5, u * u);
    }
    const c = Math.cos(w), si = Math.sin(w), da = state.endet ? 0 : S.seile;
    for (let i = 0; i < 3; i += 1) {
      const k = REISST.indexOf(i), hier = k >= 3 - da, [ax, ay] = SEIL_AN[i], ox = x0 + [-1, 0, 1][i] * 205 * s, oy = view.frei;
      if (hier) { const ex = x + (ax * c - (ay - 24) * si) * s, ey = y + (ax * si + (ay - 24) * c) * s; farbe(1, 0, 0.24, 0.1, 0.16); linie(ox, oy, ex, ey, 5); farbe(1, 0, 0.95, 0.72, 0.34); linie(ox, oy, ex, ey, 2.6); if (t - (state.knoten || -9) < 1.2 && k === 3 - da) { farbe(1 - (t - state.knoten) / 1.2, 1, 1, 0.9, 0.5); legen(B.ring, (ox + ex) / 2, (oy + ey) / 2, 0.3, 0.3, 0); } }
      else { const alt = state.endet && k === 2 ? t - state.endet : t - (state.seilRiss || -9), wild = Math.exp(-Math.min(6, alt) * 2.4), l = view.behang * (0.95 + 0.1 * k), w1 = 0.9 * wild * Math.sin(alt * 23 + i); let px = ox, py = oy; farbe(1, 0, 0.8, 0.5, 0.24); for (let j = 1; j <= 5; j += 1) { const a = w1 * (j / 3) + 0.1 * Math.sin(t * 1.3 + i), nx = px + Math.sin(a) * l * 0.25, ny = py + Math.cos(a) * l * 0.25; linie(px, py, nx, ny, 2.6); px = nx; py = ny; } for (const d of [-0.5, 0, 0.5]) linie(px, py, px + Math.sin(w1 + d) * 5, py + 5, 1.2); }
    }
    farbe(0.34 * (0.4 + 0.2 * da) * (1 + 0.08 * Math.sin(t * 11)), 1, 1, 0.82, 0.5); legen(B.schein, x, y + 160 * s, 9 * s, 8 * s, 0);
    farbe(1); legen(B.leuchter, x, y, s, s, w);
    for (let i = 0; i < 6; i += 1) {
      if (state.endet ? state.kracht : i >= da * 2) continue;
      const [kx, ky] = B.kerzen[[2, 3, 1, 4, 0, 5][i]], a = kx * s, b = (ky - 54 - 24) * s, fx = x + a * c - b * si, fy = y + a * si + b * c, f = 0.9 + 0.16 * Math.sin(t * 13 + i * 2.4);
      farbe(1, 0.35); legen(B.flamme, fx, fy, s * 0.8, s * 0.8 * f, -state.leuchter.wv * 0.06); farbe(0.5 * f, 1, 1, 0.75, 0.4); legen(B.schein, fx, fy - 20 * s, s * 0.75, s * 0.75, 0);
    }
  }

  // Die Primadonna. Ihr Mund steht genau auf der Tonhöhe; alles andere hängt
  // daran: Kopf und Turm, Mieder und Arme, der Rock, der sich ausfährt.
  function maleSaengerin() {
    const u = view.u, s = u / U, S = szene(), t = state.zeit, p = clamp((state.mund - K.LO) / (K.HOCH - K.LO), 0, 1.05), yM = yBild(state.mund), kf = state.kiefer * 0.66, sch = state.schreck, tot = state.kracht;
    const hw = 0.05 - 0.36 * p * p * (0.4 + 0.6 * state.arm) + 0.03 * Math.sin(t * 1.6) + sch * 0.1 * Math.sin(t * 40) * (ruhig() ? 0 : 1);
    const cw = Math.cos(hw), sw = Math.sin(hw), mw = hw + kf * 0.46, hx = view.mx - (Math.cos(mw) * 146 - Math.sin(mw) * 11) * s, hy = yM - (Math.sin(mw) * 146 + Math.cos(mw) * 11) * s;
    const nx = hx + (cw * 16 - sw * 44) * s, ny = hy + (sw * 16 + cw * 44) * s;
    const luft = szene().atem, bl = -0.09 * p + 0.02 * Math.sin(t * 1.1), voll = 0.94 + 0.12 * luft + 0.012 * Math.sin(t * 2.2), cb = Math.cos(bl), sb = Math.sin(bl);
    const wx = nx + (cb * 14 - sb * 366) * s, wy = ny + (sb * 14 + cb * 366) * s;
    const rot = 1 - 0.42 * (1 - luft) ** 2 - (S.heiser ? 0.12 : 0), haut3 = () => farbe(1, 0, 1, rot, rot * 0.98);
    // Ein weicher Schatten, der sie vom Prospekt löst.
    farbe(0.42, 0, 0.12, 0.02, 0.2); legen(B.schein, nx + 10, (ny + view.boden) / 2, u / 42, (view.boden - ny + u) / 105, 0);
    const arm = (seite) => {
      const ap = state.arm, ox = seite > 0 ? 126 : -108, sx = nx + (cb * ox * voll - sb * 118) * s, sy = ny + (sb * ox * voll + cb * 118) * s, k = s * 0.9;
      const w1 = seite > 0 ? -(0.3 + 1.62 * ap) + 0.05 * Math.sin(t * 2.1) : 0.34 + 1.45 * ap + 0.05 * Math.sin(t * 1.9 + 1), w2 = w1 + (seite > 0 ? -(0.42 + 0.5 * ap + sch * 0.5) : 0.5 + 0.55 * ap + sch * 0.5) + 0.06 * Math.sin(t * (S.an ? 9 : 2.4) + seite);
      const ex = sx + -Math.sin(w1) * 142 * k, ey = sy + Math.cos(w1) * 142 * k, hx2 = ex - Math.sin(w2) * 200 * k, hy2 = ey + Math.cos(w2) * 200 * k;
      farbe(1); if (seite > 0) legen(B.tuch, hx2, hy2, k, k, 0.25 * Math.sin(t * 3) - state.mundV * 0.006); else legen(B.faecher, hx2, hy2, k * 1.05, k * 1.05, w2 + Math.PI + 0.22 * Math.sin(t * 5));
      haut3(); legen(B.unterarm, ex, ey, k * seite, k, w2); farbe(1); legen(B.oberarm, sx, sy, k * seite, k, w1);
    };
    const platt = state.platt;
    arm(-1);
    farbe(1); anfang(); mat[4] += nx; mat[5] += ny; dreh(bl); mass(s * voll, s); blatt(B.brust);
    // Der Rock: vier Stufen, die unterste zuerst.
    const oben = Math.min(wy - 34 * s, view.boden - u * (0.5 - 0.2 * platt)), unten = view.boden + u * 0.05, hs = unten - oben, fx = view.mx - u * 0.56, streck = clamp(hs / (u * 4.6), 0, 1);
    for (let i = 3; i >= 0; i -= 1) {
      const a = i / 4, e = (i + 1) / 4, y0 = oben + hs * a, h = hs / 4, b = u * lerp(1.42, view.hoch ? 2.75 : 3.0, Math.pow(e, 0.8)) * (1 - 0.13 * streck + platt * 0.2), x = lerp(wx, fx, e) + Math.sin(t * 1.4 - i * 0.7) * u * 0.018 + state.rockV * (e * e) * u * 0.02;
      farbe(1); legen(B.rock[i % 3], x, y0, b / 820, (h * 1.42 + u * 0.05) / 186, state.rockV * 0.006 * e);
    }
    arm(1);
    // Der Kopf: Schlund, Kiefer, Oberkopf.
    const amGelenk = (w) => { anfang(); mat[4] += hx; mat[5] += hy; dreh(w); mass(s); };
    if (kf > 0.03) { farbe(1); amGelenk(hw); schieb(22, 5); mass(1.04, (150 * Math.sin(kf)) / 112); blatt(B.schlund); }
    haut3(); amGelenk(hw + kf); blatt(B.kiefer); amGelenk(hw); blatt(B.kopf);
    const zu = !sch && S.an && S.singt > 0.55 ? 1 : 0, art = tot || sch > 0.25 ? 2 : zu ? 1 : (t % 3.7) < 0.12 ? 1 : 0;
    farbe(1); amGelenk(hw); schieb(90, -96); blatt(B.auge[art]); schieb(4, -30 - 16 * state.kiefer * p - 14 * sch); dreh(-0.1 - 0.22 * p); blatt(B.braue);
    // Der Turm und das Schiff – nach dem Aufschlag fliegen beide davon.
    if (!tot) {
      const hs2 = s * (view.hoch ? 0.78 : 0.76), ky = 1 - 0.2 * clamp((p - 0.5) * 2, 0, 1) - state.mundV * 0.0012;
      amGelenk(hw); mat[0] /= s; mat[1] /= s; mat[2] /= s; mat[3] /= s; schieb(16 * s, -132 * s); dreh(-0.13 + state.haar); mass(hs2, hs2 * clamp(ky, 0.7, 1.18)); farbe(1); blatt(B.haar);
      schieb(0, -316); dreh(state.schiff + 0.05 * Math.sin(t * 1.8)); mass(0.74, 0.74); blatt(B.schiff);
    }
    // Sie ist stolz: Funkeln im Kollier.
    if (state.stolz > 0.05) { farbe(state.stolz * 0.8, 1, 1, 0.95, 0.8); legen(B.funke, nx + 14 * s, ny + 100 * s, s * 3 * state.stolz, s * 3 * state.stolz, t); }
  }

  // Wie weit die Stimme zwischen zwei Schritten schon weiter ist.
  const zwischenzeit = () => (state.phase === "zuschauen" || state.endet ? 0 : clamp((state.phase === "bereit" ? state.demoRest : state.rest) / K.TAKT_MS, 0, 1));
  function maleBand() {
    const S = szene(), f = zwischenzeit(), RINGN = kern.RING, d0 = view.sp * 2.35 * (0.62 + 0.38 * Math.min(1, S.atem * 2.2)), flackern = S.atem < 0.24 && S.an ? 0.72 + 0.28 * Math.sin(state.zeit * 47) : 1;
    let offen = false, amMund = S.an && !state.endet;
    const ende = () => { if (offen) bandLegen(amMund); offen = false; amMund = false; };
    if (S.an && !state.endet) { const c = stimmFarbe(S.y); bandPunkt(view.mx - view.u * 0.04, yBild(state.mund), S.tick * kern.CD, 0.95 * flackern, d0 * 0.42, c[0], c[1], c[2]); offen = true; }
    for (let k = 0; k < RINGN - 2 && k < S.tick; k += 1) {
      const i = S.tick - k, r = i % RINGN, a = S.ra[r];
      if (a !== 1 && a !== 3) { ende(); continue; }
      const x = (k + f) * kern.CD; if (x > K.WEITE + 0.4) break;
      const weit = 1 - clamp((x - K.REICH + 0.1) / 1.3, 0, 1); if (weit <= 0) { ende(); break; }
      // Ein Sprung wird im Bild zum Bogen: gemittelt über die Nachbarn, die klingen.
      let y = S.ry[r] * 2, z = 2; for (const q of [(r + 1) % RINGN, (r + RINGN - 1) % RINGN]) if ((q !== (S.tick + 1) % RINGN || k) && (S.ra[q] === 1 || S.ra[q] === 3) && Math.abs(S.ry[q] - S.ry[r]) < 9) { y += S.ry[q]; z += 1; } y /= z;
      const c = stimmFarbe(y);
      bandPunkt(xBild(x), yBild(y + state.vib[r]), i * kern.CD, weit * flackern, d0 * (0.5 + 0.5 * glattweg(x / 0.9)) * (0.45 + 0.55 * weit), c[0], c[1], c[2]);
      offen = true;
    }
    ende();
    // Schweigt sie, zeigen ein paar Punkte, auf welcher Höhe sie einsetzen würde.
    if (!S.an && !state.endet && state.phase !== "bereit") for (let i = 0; i < 7; i += 1) { const u = (i + ((state.zeit * 1.6) % 1)) / 7; farbe(0.5 * (1 - u), 0, 1, 0.95, 0.8); legen(B.punkt, view.mx + view.u * 0.12 + u * 2.6 * view.m, yBild(state.mund), view.sp / 90, view.sp / 90, 0); }
  }

  const glasHoehe = (o) => (1.15 + o.tol * 1.75) * view.sp * (o.lang ? 1.2 : o.punkt ? 0.92 : 1);
  const DUNKEL = [0, 0, 0, 1, 1, 0, 1];
  const REGENBOGEN = [[1, 0.25, 0.3], [1, 0.62, 0.2], [1, 0.95, 0.3], [0.3, 1, 0.5], [0.3, 0.7, 1], [0.7, 0.4, 1]];
  function maleDinge() {
    const S = szene(), t = state.zeit, f = zwischenzeit() * kern.DT;
    const xV = (o) => xBild(o.x - o.v * f);
    // Rote Bänder und Medaillons.
    for (const o of S.da) {
      if (o.weg || o.art !== "tabu") continue;
      const x = xV(o), y = yBild(o.y), r = o.tol * view.sp * 1.3, puls = 0.5 + 0.5 * Math.sin(t * 8), wk = 0.09 * Math.sin(t * 2.6 + o.nr);
      farbe(1, 0, 0.32, 0, 0.06); linie(x - 9 * wk, view.frei, x, y - r, 5.4); farbe(1, 0, 1, 0.12, 0.2); linie(x - 9 * wk, view.frei, x, y - r, 3.2);
      farbe(0.5 + 0.3 * puls, 1, 1, 0.12, 0.12); legen(B.schein, x, y, (r * (2.1 + 0.3 * puls)) / 64, (r * (2.1 + 0.3 * puls)) / 64, 0);
      const z = o.k ? 0.12 * Math.sin(t * 90) : 0; farbe(1); legen(B.tabu[o.form], x, y, r / 84, r / 84, wk + z);
      if (o.e > 0) { farbe(1, 1, 1, 0.3, 0.2); legen(B.ring, x, y, (r * 1.5) / 54, (r * 1.5) / 54, 0); }
    }
    // Die Gläser: zuerst der Schein, dann das Kristall, dann das Gold.
    for (const o of S.da) {
      if (o.weg || o.art !== "glas") continue;
      const x = xV(o), y = yBild(o.y), h = glasHoehe(o), nah = clamp((K.REICH + 0.6 - o.x) / 0.8, 0, 1);
      if (DUNKEL[state.buehne]) { farbe(0.3 + 0.2 * nah, 1, 0.62, 0.82, 1); legen(B.schein, x, y, h / 66, h / 58, 0); } else { farbe(0.2 + 0.2 * nah, 0, 0.1, 0.04, 0.24); legen(B.schein, x + 2, y + 4, h / 84, h / 74, 0); }
      if (o.e > 0) { farbe(0.35 + 0.65 * Math.min(1, o.e), 1, 1, 0.78, 0.36); legen(B.schein, x, y, (h * (0.9 + 0.8 * o.e)) / 64, (h * (0.9 + 0.8 * o.e)) / 64, 0); }
      if (o.lauf) { let q = null; for (const v of S.da) if (v !== o && !v.weg && v.n === o.n && v.lauf === o.lauf && v.T > o.T && (!q || v.T < q.T)) q = v; if (q) { farbe(0.9, 0, 0.3, 0.14, 0.05); const x1 = xV(q), y1 = yBild(q.y); linie(x, y, x1, y1, 4); farbe(1, 0, 1, 0.8, 0.36); linie(x, y, x1, y1, 2); } }
    }
    for (const o of S.da) {
      if (o.weg || o.art !== "glas") continue;
      const h = glasHoehe(o), wackel = o.e > 0.02 ? Math.min(1, o.e + 0.2) : 0, y = yBild(o.y) + wackel * Math.cos(t * 83 + o.nr) * h * 0.02, x = xV(o) + wackel * Math.sin(t * 97 + o.nr) * h * 0.05;
      // Das Glas zerlegt ihre Stimme in alle Farben.
      if (o.k) for (let i = 0; i < 6; i += 1) { const c = REGENBOGEN[i]; farbe(0.3 + 0.4 * Math.min(1, o.e) + 0.12 * Math.sin(t * 31 + i * 2), 1, c[0], c[1], c[2]); legen(B.kegel, x, y, (h * 0.55) / 252, (h * (1.9 + 0.7 * o.e)) / 256, -Math.PI / 2 + (i - 2.5) * 0.17 + 0.03 * Math.sin(t * 17)); }
      const w = 0.06 * Math.sin(t * 1.9 + o.nr * 1.3) + wackel * 0.09 * Math.sin(t * 71), k = o.form, e = clamp(o.e, 0, 1), riss = clamp((o.e - 0.42) * 1.7, 0, 1), sb = 1 + 0.06 * wackel;
      glasLegen(k, x, y, h * sb, w, e, riss, 1);
      if (bild.ok) { farbe(1); anfang(); mat[4] += x; mat[5] += y; dreh(w); mass((h * sb) / GLASH); blatt(B.glas[k].zier); }
      if (o.k) { farbe(0.9, 1, 1, 0.9, 0.6); legen(B.funke, x - h * 0.2, y + (S.y - o.y) * -view.sp * 0.6, h / 34, h / 34, t * 9); }
    }
    for (const o of S.da) {
      if (o.weg) continue;
      const x = xV(o), y = yBild(o.y);
      if (o.art === "rose") { const s = (view.sp * 4.1) / 150; farbe(0.5, 1, 1, 0.6, 0.75); legen(B.schein, x, y, s * 2.1, s * 2.1, 0); farbe(1); legen(B.rose, x, y, s, s, -0.5 + 0.5 * Math.sin(t * 1.4 + o.nr) + o.x * 0.1); }
      else if (o.art === "kohl") { const s = (view.sp * 4.2) / 150; farbe(0.55, 1, 0.5, 1, 0.4); legen(B.schein, x, y, s * 2.1, s * 2.1, 0); farbe(1); legen(B.kohl, x, y, s, s, -t * 5 + o.nr); }
    }
    // Gleich kommt Rotes: am rechten Rand blinkt es schon vorher.
    if (state.phase !== "bereit" && !state.endet) { const D = S.W.dinge; for (let i = S.naechst; i < D.length && i < S.naechst + 5; i += 1) { const o = D[i], in_ = o.T - K.WEITE / o.v - S.t; if (o.art !== "tabu" || in_ > 0.8) continue; const y = yBild(o.st), pu = 0.5 + 0.5 * Math.sin(t * 18), s = (view.sp * 1.15) / 84; farbe(0.5 + 0.5 * pu); legen(B.tabu[o.form], view.cssW - 4 - 40 * s, y, s * 0.62, s * 0.62, 0); farbe(0.8 * pu, 1, 1, 0.15, 0.15); legen(B.schein, view.cssW - 4, y, s * 2.4, s * 2.4, 0); } }
  }

  function maleTeile() {
    for (const p of teile) {
      if (!p.da || !p.b) continue;
      const u = p.t / p.T, b = p.b, s = p.s / b.w; let g = 1, a = u > 0.7 ? (1 - u) / 0.3 : 1;
      if (b === B.ring || b === B.schein) { g = b === B.ring ? 0.35 + 1.3 * (1 - (1 - u) * (1 - u)) : 1; a = 1 - u; } else if (b === B.staub) { g = 0.6 + u; a = 0.8 * (1 - u); } else if (b === B.funke) g = 1 - 0.6 * u;
      farbe(a, p.add, p.r, p.gr, p.bl); legen(b, p.x, p.y, s * g, s * g * (b === B.bluete || b === B.konfetti ? 0.45 + 0.55 * Math.abs(Math.sin(p.w * 1.7)) : 1), b === B.ring || b === B.schein ? 0 : p.w);
    }
    // Die Scherbe, die ein Seil zerschneidet.
    const Z = state.flug; if (Z) { const u = clamp(Z.t / 0.17, 0, 1), L = leuchterOrt(), x1 = L.x + 160 * L.s, y1 = view.frei + view.behang; const x = lerp(Z.x, x1, u), y = lerp(Z.y, y1, u) - Math.sin(u * Math.PI) * 20; farbe(0.9, 1, 1, 0.5, 0.4); linie(lerp(Z.x, x, 0.6), lerp(Z.y, y, 0.6), x, y, 3); farbe(1); legen(B.scherbe[0], x, y, view.sp / 24, view.sp / 24, Z.t * 60); }
  }

  // Vorn: Rampe, Graben, Programmschild – und hochkant die Partitur für den
  // Daumen: Was auf der Bühne kommt, zieht auch hier als Note vorbei, genau
  // auf der Höhe, auf der der Daumen es singt.
  const daumenY = (st) => view.daumen.a + (K.HI - st) * view.daumen.proST;
  function maleGraben() {
    const t = state.zeit, W = view.cssW, S = szene();
    farbe(1); legen(kunst.graben, 0, view.grube, 1, 1, 0);
    for (let i = 0; i < view.muscheln; i += 1) { const x = ((i + 0.5) * W) / view.muscheln, f = 0.9 + 0.1 * Math.sin(t * 12 + i * 1.9); farbe(0.75 * f, 1, 1, 0.74, 0.36); legen(B.schein, x, view.grube + view.rampe * 0.1, (view.rampe * 1.7) / 64, (view.rampe * 1.15) / 64, 0); }
    const P = kunst.plakat;
    if (P) { const alt = t - state.plakatT, dreht = alt < 0.5 ? Math.abs(Math.cos((alt / 0.5) * Math.PI)) : 1, br = view.hoch ? Math.min(W * 0.6, 300) : Math.min(W * 0.34, (view.cssH - view.grube - view.rampe) * 3.6, 430), y = view.hoch ? view.blatt + br * 0.085 + 6 : (view.grube + view.rampe + view.cssH) / 2, gr = br / 520 * (1 + 0.14 * Math.exp(-alt * 4)); // Auf dem Notenblatt tritt der Titel zurück, sobald die ersten Noten kommen.
      farbe(!view.hoch ? 1 : state.phase === "bereit" ? 0 : clamp(1 - (alt - 2.6) * 1.2, 0.13, 1)); legen(P, W / 2, y, gr, gr * dreht, 0); }
    if (view.daumen && state.phase !== "bereit") {
      const D = view.daumen, s = (D.proST * 3) / 64;
      for (const o of S.da) {
        if (o.weg) continue; const u = clamp(1.7 - o.x / K.WEITE, 0.5, 1), x = xBild(o.x), y = daumenY(o.y);
        if (o.art === "tabu") { farbe(u, 0); legen(B.kreuz, x, y, s * 0.95, s * 0.95, 0); continue; }
        if (o.e > 0) { farbe(u, 1, 1, 0.75, 0.3); legen(B.schein, x, y, s, s, 0); }
        // Die Note in Tinte, mit Hals; Glöckchen haben einen Punkt darüber.
        const st = o.art === "kohl" ? [0.12, 0.42, 0.12] : o.art === "rose" ? [0.86, 0.2, 0.42] : [0.24, 0.08, 0.26]; farbe(u, 0, st[0], st[1], st[2]);
        const auf = o.y < 72 ? -1 : 1; linie(x - auf * s * 17, y, x - auf * s * 17, y + auf * s * 70, Math.max(1.2, s * 5));
        legen(o.lang ? B.halbe : B.note, x, y, s, s, 0); if (o.punkt) legen(B.punkt, x, y - auf * s * 38, s * 0.42, s * 0.42, 0);
      }
      // Wo der Daumen steht.
      const st = zeiger.da && zeiger.griff === "daumen" ? stVonFinger() : S.y, y = daumenY(st), an = S.an, x = zeiger.da ? clamp(zeiger.x, 24, W - 24) : view.mx, c = stimmFarbe(st);
      farbe(an ? 0.9 : 0.5, 0, 0.78, 0.12, 0.34); linie(W * 0.05, y, W * 0.95, y, an ? 2.8 : 1.6);
      farbe(an ? 0.95 : 0.4, 0, c[0], c[1], c[2]); legen(B.schein, x, y, an ? 0.9 : 0.5, an ? 0.9 : 0.5, 0); farbe(an ? 1 : 0.7, 0, 0.62, 0.08, 0.3); legen(B.ring, x, y, 0.42, 0.42, 0);
      if (state.neuling && state.S.glaeser < 5 && !state.endet) { let g = null; for (const o of S.da) if (!o.weg && o.art === "glas" && (!g || o.x < g.x)) g = o; if (g) { const pu = (t * 1.5) % 1, zy = daumenY(g.y); farbe(1 - pu, 0, 0.1, 0.5, 0.42); legen(B.ring, x, zy, 0.35 + 0.4 * pu, 0.35 + 0.4 * pu, 0); farbe(0.95, 0, 0.1, 0.5, 0.42); legen(B.ring, x, zy, 0.36, 0.36, 0); } }
    }
  }

  function maleGeister() {
    if (!state.geister.length) return;
    for (const o of state.geister) {
      if (!(o.a > 500)) continue;
      const y = yBild(o.a / 10), c = o.rgb || (o.rgb = farbeLesen(o.farbe)); farbe(0.55 * (o.blass ?? 1), 0, c[0], c[1], c[2]); linie(view.mx + view.u * 0.1, y, view.mx + view.u * 0.1 + view.m * 1.3, y, view.sp * 0.5); legen(B.punkt, view.mx + view.u * 0.1, y, view.sp / 40, view.sp / 40, 0);
    }
  }
  const FARBEN = new Map();
  function farbeLesen(f) { if (!FARBEN.has(f)) { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(String(f || "")); FARBEN.set(f, m ? [1, 2, 3].map((i) => parseInt(m[i], 16) / 255) : [1, 1, 1]); } return FARBEN.get(f); }

  function maleSchilder() {
    for (const h of state.hinweise) {
      const b = B.wort[h.art], o = h.o, s = Math.min(view.hoch ? 0.42 : 0.5, (view.cssW * 0.5) / b.w) * feder(h.t / 0.25), a = clamp((h.dauer - h.t) / 0.4, 0, 1), x = clamp(xBild(o.x), view.mx + (b.w * s) / 2, view.cssW - (b.w * s) / 2 - 4), h0 = o.art === "glas" ? glasHoehe(o) * 0.5 : view.sp * 2;
      let y = yBild(o.y) - h0 - 16; if (y < view.frei + 18) y = yBild(o.y) + h0 + 16;
      farbe(a); legen(b, x, y, s, s, 0.03 * Math.sin(state.zeit * 5));
    }
    for (const p of state.plus) { const u = p.t / 0.95, s = p.gross * (view.hoch ? 0.5 : 0.62) * feder(p.t / 0.18); farbe(clamp((1 - u) * 3, 0, 1)); legen(p.b, p.x, p.y - u * view.sp * 2.6, s, s, 0); }
  }

  // Die anderen Läufe und ihre Namen (geist.js) – auf der oberen Leinwand.
  function maleNamen() {
    if (bild.ok && !state.hudLeer) { g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, hud.width, hud.height); state.hudLeer = true; }
    if (!state.geister.length) return;
    g2.setTransform(view.sk, 0, 0, view.sk, 0, 0); g2.globalAlpha = 1; g2.globalCompositeOperation = "source-over";
    window.LernappGeist.namen(g2, state.geister.map((o) => ({ ...o, sx: view.mx + view.u * 0.1 + view.m * 0.7, sy: yBild(o.a > 500 ? o.a / 10 : 63) - 12, weit: "" })), { breit: view.cssW, hoch: view.cssH });
    state.hudLeer = false;
  }

  function zeichnen() {
    if (!state.S || !view.cssW || !kunst.schluessel) return;
    stapel.n = 0; stapel.z = 0; matI = 0;
    const st = ruhig() ? 0 : Math.min(1, state.stoss * state.stoss) * Math.min(8, view.sp * 0.45); state.wackelX = st * Math.sin(state.zeit * 71); state.wackelY = st * Math.cos(state.zeit * 57);
    if (!bild.ok) { g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalAlpha = 1; g2.globalCompositeOperation = "source-over"; g2.fillStyle = "#1c0826"; g2.fillRect(0, 0, hud.width, hud.height); }
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((geist) => { if (geist.ziel) return; state.geister.push(geist); });
    maleBuehne();
    if (!state.endet) maleLeuchter();
    if (state.endet && !state.kracht) { const o = state.S.verlust?.o; if (o) { const u = ((state.zeit - state.endet) * 5) % 1; farbe(1, 1, 1, 0.2, 0.15); legen(B.ring, xBild(Math.max(0.2, o.x)), yBild(o.y), 0.6 + u, 0.6 + u, 0); } }
    maleSaengerin();
    if (state.endet) maleLeuchter();
    maleGeister(); maleDinge(); maleBand(); maleTeile();
    if (state.vorhang > 0.002) { const b = view.cssW * 0.54, z = (1 - state.vorhang) * b * 1.02, V = kunst.vorhang, wel = 1 + 0.012 * Math.sin(state.zeit * 3); farbe(1); anfang(); schieb(-z, view.frei); mass(wel, 1); blatt(V); anfang(); schieb(view.cssW + z, view.frei); mass(-wel, 1); blatt(V); const s = kunst.stuecke[0]; legen(s, s.ox, s.oy, 1, 1, 0); }
    maleGraben(); maleSchilder();
    // Ein Fehler ist rot: die ganze Bühne für einen Augenblick, und ein Kreuz
    // dort, wo es geschah.
    if (state.rot > 0.01) {
      const r = state.rot, X = state.kreuzBei; farbe(r * r * 0.5 * (ruhig() ? 0.5 : 1), 0, 0.86, 0.02, 0.12); legen(B.strich, view.cssW / 2, (view.frei + view.grube) / 2, view.cssW / 16, (view.grube - view.frei) / 16, 0);
      if (X) { const an = clamp((1 - r) * 9, 0, 1), g = (view.sp * 3.6 * (1.7 - 0.7 * an * (2 - an))) / 32; farbe(Math.min(1, r * 2.4)); legen(B.kreuz, X.x, X.y, g, g, 0); farbe(Math.min(1, r * 1.6), 1, 1, 0.2, 0.2); legen(B.ring, X.x, X.y, 0.5 + (1 - r) * 1.6, 0.5 + (1 - r) * 1.6, 0); }
    }
    if (state.blitz > 0.01) { farbe(state.blitz * 0.42 * (ruhig() ? 0.3 : 1), 1, 1, 0.93, 0.8); legen(B.strich, view.cssW / 2, view.cssH / 2, view.cssW / 16, view.cssH / 16, 0); }
    if (bild.ok && gl && !gl.isContextLost()) stapelMalen(); else { g2.globalAlpha = 1; g2.globalCompositeOperation = "source-over"; }
    maleNamen();
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  const stAus = (t) => K.LO + ((K.HI - K.LO) * t) / 1000;
  const promille = (st) => Math.round(clamp((st - K.LO) / (K.HI - K.LO), 0, 1) * 1000);
  // Auf der Bühne eins zu eins: Die Stimme steht auf der Höhe des Fingers. Im
  // Graben (hochkant) gestreckt auf die Fläche, die der Daumen erreicht.
  function stVonFinger() {
    if (tasten.aktiv) return tasten.st;
    if (zeiger.griff === "daumen" && view.daumen) return clamp(K.HI - (zeiger.y - view.daumen.a) / view.daumen.proST, K.LO, K.HI);
    return clamp(K.HOCH - (zeiger.y - view.y0) / view.sp, K.LO, K.HI);
  }
  function eingabe() {
    let t = state.zielT;
    if (tasten.aktiv || zeiger.da || zeiger.schwebt) t = promille(stVonFinger());
    // Auch wer zwischen zwei Proben kurz antippt, singt einen Ton; und wer
    // kurz absetzt, setzt neu ein.
    const unten = zeiger.da || tasten.an;
    let d = unten ? 1 : 0;
    if (!d && rand.ab) d = 1; else if (d && rand.auf && rand.letzte) d = 0;
    rand.ab = false; rand.auf = false; rand.letzte = d;
    return { t, d };
  }
  function fingerLesen() {
    const S = state.S;
    if (state.autopilot) { const z = pilot.ziel(S, state.autopilot); state.zielT = promille(z.y); state.drueck = z.d; } else { const z = eingabe(); state.zielT = z.t; state.drueck = z.d; }
    state.ziel = { a: S.an ? Math.round(S.y * 10) : 0, b: S.seile, c: state.zielT * 8 + state.drueck };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Ein Schritt des Kerns, und was das Auge sich dazu merkt: wie sehr die
  // Stimme bebt, wenn sie einen Ton hält.
  function schrittTun(S) {
    state.vorY = S.y;
    kern.schritt(S, stAus(state.zielT), state.drueck);
    vibratoMerken(S);
    ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  function vibratoMerken(S) {
    if (S.an) { state.haltSeit = Math.abs(S.y - state.vorY) < 0.03 ? state.haltSeit + kern.DT : Math.max(0, state.haltSeit - 0.05); } else state.haltSeit = 0;
    state.vib[S.tick % kern.RING] = S.an ? 0.34 * clamp((state.haltSeit - 0.18) * 3, 0, 1) * Math.sin(S.t * 36) : 0;
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      schrittTun(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Gezeigt wird stumm die dritte Arie.
  const DEMO_SAATEN = [1, 2, 3], DEMO_ARIE = 2, DEMO_S = 40;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoNeu(sofort = false) {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length;
    let a = DEMO_SAATEN[demoNr] * 7919; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }, S = kern.neuerLauf(kern.neueWelt(rnd));
    state.demo = S; state.demoPilot = pilot.pilotNeu(); state.demoRest = 0; state.demoZ = { y: 72, d: 0 };
    while (!S.aus && (S.arie < DEMO_ARIE || !S.da.length || !S.an)) demoSchritt(true);
    state.demoBis = S.t + DEMO_S; if (sofort) state.buehne = S.arie % 7; else demoBuehne();
  }
  function demoBuehne() { umbauen(state.demo.arie); plakatZeigen(state.demo.arie); }
  function demoSchritt(still) {
    const S = state.demo; state.vorY = S.y;
    if (S.tick % K.EIN === 0) state.demoZ = pilot.ziel(S, state.demoPilot);
    kern.schritt(S, state.demoZ.y, state.demoZ.d); vibratoMerken(S);
    if (!still) for (const e of S.ereignis) if (e.art === "arie") demoBuehne(); else if (e.art === "klirr") scherben(xBild(e.o.x), yBild(e.o.y), e.o.lang ? 16 : 10, e.o.lang ? 1.2 : 0.9, e.o.lang ? 1.5 : 1);
  }
  function demoTakt(dt) {
    if (!state.demo) return;
    state.demoRest += dt * 1000;
    while (state.demoRest >= K.TAKT_MS) { state.demoRest -= K.TAKT_MS; demoSchritt(false); }
    if (state.demo.t > state.demoBis || state.demo.aus) demoNeu();
  }

  function nebenbei(dt) {
    const S = szene(), t = state.zeit, L = state.leuchter, laeuft = !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 2.6); state.blitz = Math.max(0, state.blitz - dt * 3.2); state.rot = Math.max(0, state.rot - dt * (state.endet ? 4 : 1.7));
    state.schreck = Math.max(0, state.schreck - dt * 1.5); state.stolz = Math.max(0, state.stolz - dt * 0.7);
    teileTakt(dt);
    if (tasten.hoch || tasten.runter) tasten.st = clamp(tasten.st + (tasten.hoch ? 1 : -1) * TASTE_TEMPO * dt, K.LO, K.HI);
    // Der Mund steht auf der Stimme; nach dem Sturz sackt sie zusammen.
    const vor = state.mund;
    if (state.kracht) { state.platt = Math.min(1, state.platt + dt * 7); state.mund += (61.5 - state.mund) * Math.min(1, dt * 16); }
    else { const f = zwischenzeit(), ziel = lerp(state.vorY, S.y, state.phase === "zuschauen" || state.endet ? 1 : f) + (S.an ? state.vib[S.tick % kern.RING] : 0); state.mund += (ziel - state.mund) * (S.an ? 1 : Math.min(1, dt * 26)); }
    if (dt > 0) { const v = clamp((state.mund - vor) / dt, -160, 160); state.mundV += (v - state.mundV) * Math.min(1, dt * 30); }
    const p = clamp((state.mund - K.LO) / 25, 0, 1);
    state.kiefer += ((S.an && laeuft ? 0.42 + 0.58 * p : state.schreck > 0.3 ? 0.5 : 0.04) - state.kiefer) * Math.min(1, dt * 34);
    state.arm += ((S.an && laeuft ? 0.22 + 0.78 * p : 0.1 + 0.35 * state.stolz + (state.schreck > 0.3 ? 0.7 : 0)) - state.arm) * Math.min(1, dt * 9);
    // Turm, Schiff und Rock federn nach.
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i += 1) {
      state.haarV += ((-0.34 * p * p - state.haar) * 130 - state.haarV * 7 - state.mundV * 0.12) * h; state.haar = clamp(state.haar + state.haarV * h, -0.62, 0.4);
      state.schiffV += (-state.schiff * 90 - state.schiffV * 4.5 - state.haarV * 9) * h; state.schiff = clamp(state.schiff + state.schiffV * h, -0.6, 0.6);
      state.rockVV += (-state.rockV * 70 - state.rockVV * 5 + state.mundV * 0.6) * h; state.rockV = clamp(state.rockV + state.rockVV * h, -9, 9);
      const seile = S.seile, zy = (3 - seile) * 0.75, zw = seile === 2 ? 0.2 : seile === 1 ? 0.07 * Math.sin(t * 1.9) : 0.012 * Math.sin(t * 1.2);
      L.v += ((zy - L.y) * 95 - L.v * 6.5) * h; L.y += L.v * h; L.wv += ((zw - L.w) * 46 - L.wv * 2.6) * h; L.w = clamp(L.w + L.wv * h, -0.6, 0.6);
    }
    // Der Vorhang.
    const zv = state.vorhangZiel; state.vorhang += clamp(zv - state.vorhang, -dt / state.vorhangT, dt / 0.42);
    if (state.umbau) { state.umbau.t += dt; if (state.umbau.t >= UMBAU_T) state.umbau = null; }
    if (state.buehne === 6 && Math.random() < dt * 0.35) state.wetter = 1; state.wetter = Math.max(0, state.wetter - dt * 3);
    for (let i = state.hinweise.length - 1; i >= 0; i -= 1) { const x = state.hinweise[i]; x.t += dt; if (x.t > x.dauer || (x.o.weg && x.t > 0.6)) state.hinweise.splice(i, 1); }
    for (let i = state.plus.length - 1; i >= 0; i -= 1) { state.plus[i].t += dt; if (state.plus[i].t > 0.95) state.plus.splice(i, 1); }
    if (state.flug) { state.flug.t += dt; if (state.flug.t > 0.22) state.flug = null; }
    if (state.endet && state.phase !== "bereit") verlustTakt();
    if (!laeuft) return;
    // Wo die Stimme auf Glas trifft, sprüht es.
    for (const o of S.da) if (o.k && !o.weg && Math.random() < dt * (o.lang ? 46 : 30)) teil(B.funke, xBild(o.x) - glasHoehe(o) * 0.2, yBild(S.y), -6 + streu(12), streu(16), 0.3, 1 + Math.random(), { add: 1, zieh: 3, farbe: o.art === "tabu" ? [1, 0.25, 0.2] : Math.random() < 0.5 ? GOLDEN : EIS });
    // Ihr geht die Luft aus: Schweisstropfen.
    if (S.an && S.atem < 0.3 && Math.random() < dt * 14) teil(B.funke, view.mx - view.u * (0.5 + Math.random() * 0.5), yBild(state.mund) - view.u * 0.5, -6 + streu(6), -8, 0.6, 1.1, { g: 40, farbe: [0.6, 0.85, 1] });
    // Das hohe C kündigt sich an: Je länger sie es hält, desto mehr flirrt der Saal.
    if (S.hc > 0.25) { state.stoss = Math.max(state.stoss, 0.36 * clamp((S.hc - 0.25) / 1.1, 0, 1)); for (const o of S.da) if (!o.weg && Math.random() < dt * 20) teil(B.funke, xBild(o.x) + streu(10), yBild(o.y) + streu(16), streu(10), streu(10), 0.3, 1.2, { add: 1, farbe: EIS }); }
  }

  function klangTakt() {
    stimmeHoeren(); tenorTakt();
    const S = state.S, singt = S.an && !state.endet;
    if (state.sang && !singt && state.phase !== "bereit" && !S.heiser && S.atem < 0.66) ton("primadonna.atem", { laut: clamp(1.1 - S.atem, 0.35, 1) }, 260);
    state.sang = singt;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Sturz läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Stand fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 }); } else if (state.phase === "bereit") demoTakt(dt);
    nebenbei(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen(); kunstNeu(false); malenTakt();
    takt(dt);
    // Zuerst die Güte: Eine neue Auflösung leert die Leinwand – danach muss
    // im selben Bild noch gezeichnet werden, sonst blitzt es schwarz.
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Arien, und die Stimme
  // entsteht Schritt für Schritt neu – mit genau den Höhen von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    freigeben();
    startRun();
    state.phase = "zuschauen"; state.demo = null; state.buehne = 0; buehneFertig(0); plakatZeigen(0);
    shell.setPhase("play");
    state.vorhangZiel = 0;
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      if (S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        if (o) { const c = Math.round(o.c) || 0; state.zielT = c >> 3; state.drueck = c & 1; state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c }; }
        // Damals war hier Schluss – auch wenn sie hier noch singt (eine sehr
        // lange Aufzeichnung ist dünner).
        if (state.ziel.c & 4) { S.aus = true; S.verlust = S.verlust || { wie: "vorbei", o: null }; S.seile = 0; sturz(true); break; }
      }
      schrittTun(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Ton – oder im Live-Modus zum gemeinsamen
  // Start (game-shell.js, live.los). Der Finger zählt schon jetzt: Die erste
  // Probe der Aufzeichnung ist seine Höhe zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    // Was der Probelauf noch auf der Bühne hat, zerspringt mit dem ersten Ton.
    for (const o of state.demo?.da || []) if (!o.weg && o.art === "glas") scherben(xBild(o.x), yBild(o.y), 8, 1, 1);
    state.demo = null;
    // Die eigene Runde beginnt mit der ersten Arie: Hinter ihr wird umgebaut.
    umbauen(0); plakatZeigen(0);
    state.phase = "spiel"; state.rest = 0; state.vorhangZiel = 0; state.vorhangT = 0.5;
    state.S.y = state.vorY = zeiger.da || tasten.an ? stVonFinger() : 72;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
    stimmeHoeren();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const erste = !state.S;
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, zielT: promille(72), drueck: 0, ziel: { a: 0, b: 3, c: promille(72) * 8 },
      mund: 72, mundV: 0, kiefer: 0, haar: 0, haarV: 0, schiff: 0, schiffV: 0, schreck: 0, stolz: 0, arm: 0, platt: 0, rockV: 0, rockVV: 0, kracht: false, vorY: 72,
      stoss: 0, blitz: 0, rot: 0, kreuzBei: null, licht: 1, haltSeit: 0, umbau: null, wetter: 0, flug: null, sang: false, seilRiss: -9, knoten: -9, letztT: -9, letztes: null, letzteNote: 0, akkord: -1, zupfT: -9, zupf: 0,
      vorhangZiel: 0, vorhangT: erste ? 1.5 : 0.7, geister: [], hinweise: [], plus: [], hudLeer: false, gesehen: gesehenLesen(),
      neuling: !((Number(store.read()?.runs) || 0) >= 3),
    });
    state.vib.fill(0); Object.assign(state.leuchter, { y: 0, v: 0, w: 0, wv: erste ? 1.4 : 0.6 });
    for (const p of teile) p.da = false;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false; tasten.an = false; tasten.aktiv = false; tasten.st = 72; rand.ab = rand.auf = false; rand.letzte = 0;
    demoNeu(true);
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt pri-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; sicherPx = null;
    messen(); kunstNeu(true); buehneFertig(state.buehne);
    plakatZeigen(state.demo.arie);
    promptSetzen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Ton.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = !state.beruehrung
      ? "Maustaste halten: Sie singt, so hoch wie dein Zeiger steht. Loslassen heisst Luft holen. Zersing jedes Glas – und nie etwas Rotes!"
      : view.hoch
        ? "Halte den Daumen hier unten: Sie singt, so hoch wie er steht. Loslassen heisst Luft holen. Zersing jedes Glas – und nie etwas Rotes!"
        : "Halte den Finger links: Sie singt, so hoch wie er steht. Loslassen heisst Luft holen. Zersing jedes Glas – und nie etwas Rotes!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    const oben = view.hoch ? `${Math.round(view.grube + view.rampe + 14)}px` : "";
    if (promptEl.style.top !== oben) { promptEl.style.top = oben; promptEl.style.bottom = view.hoch ? "auto" : ""; }
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 6), start = performance.now();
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
    vorbei: "Ein Glas kam heil bei ihr an", brille: "Die Brille des Dirigenten zersungen", monokel: "Ein Monokel zersungen", spiegel: "Den Handspiegel zersungen", hund: "Den Schosshund der Gräfin angesungen", kohl: "Von einem Kohlkopf getroffen",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    freigeben();
    zeiger.da = false; tasten.an = false;
    const S = state.S, punkte = state.punkte;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + STURZ_MS); gegner?.takt(punkte, { ...state.ziel, c: state.ziel.c | 4 }); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    const kurz = S.glaeser - S.lange, a = S.W.arien[S.arie] || S.W.arien[0], s = Math.round((state.dauer || S.ms) / 1000);
    const zeile = (n, eins, viele, mal, p) => (n ? [{ was: `${n} ${n === 1 ? eins : viele}`, ...(mal > 1 ? { mal: `× ${mal}` } : {}), punkte: p }] : []);
    shell.showResult({
      label: "Deine Punkte", points: punkte,
      rechnung: [
        ...(kurz || !punkte ? [{ was: `${kurz} ${kurz === 1 ? "Glas" : "Gläser"}`, punkte: kurz }] : []),
        ...zeile(S.lange, "grosses Glas", "grosse Gläser", K.P_LANG, S.lange * K.P_LANG),
        ...zeile(S.laeufe, "ganzer Lauf", "ganze Läufe", K.P_LAUF, S.laeufe * K.P_LAUF),
        ...zeile(S.rosen, "Rose", "Rosen", K.P_ROSE, S.rosen * K.P_ROSE),
        ...zeile(S.kohl, "Kohlkopf", "Kohlköpfe", 1, S.kohl),
        ...zeile(S.arien, "Arie ohne Fehler", "Arien ohne Fehler", K.P_ARIE, S.arien * K.P_ARIE),
      ],
      detail: [GRUND_TEXT[S.verlust?.wie] || "", `«${a.name}»${a.runde ? " da capo" : ""}`, `${s} ${s === 1 ? "Sekunde" : "Sekunden"}`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Primadonna", area: "geschwindigkeit", accent: "#F2A3BC", accentDark: "#b4517a", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "primaDonna", fassung: "p1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "primaDonna", host, art: "tempo", fassung: "p1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: Die Höhe zählt, wo auch immer er liegt. Wo er
  // aufsetzt, entscheidet, wie er zählt: unten im Graben gestreckt, auf der
  // Bühne eins zu eins.
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left; zeiger.y = event.clientY - r.top; zeiger.art = event.pointerType || "touch";
    tasten.aktiv = false;
  }
  const griffWaehlen = () => { zeiger.griff = view.daumen && zeiger.y >= view.daumen.y0 ? "daumen" : "buehne"; };

  // Am Rechner fängt die Bühne die Maus ein (Pointer Lock), sobald sie in der
  // Runde singt: Der Zeiger kann nicht mehr aus dem Fenster wandern. Dann
  // zählt nur, wie weit die Maus sich bewegt; die Stimme bleibt an den Rändern
  // ihres Umfangs stehen. Escape gibt den Zeiger frei, nach der Runde kommt er
  // von selbst. skala: CSS-Pixel je Einheit von movementY (bei Zoom nicht
  // eins), gemessen an den freien Bewegungen davor.
  const fang = { an: false, skala: 1, cy: null, sc: 0, sm: 0, seit: 0 };
  const skalaNeu = () => { fang.cy = null; fang.sc = 0; fang.sm = 0; };
  function fangen() { if (fang.an || typeof host.requestPointerLock !== "function") return; try { host.requestPointerLock()?.catch?.(() => {}); } catch { /* dann eben ohne */ } }
  function freigeben() { if (document.pointerLockElement === host) { try { document.exitPointerLock?.(); } catch { /* war schon frei */ } } }
  document.addEventListener("pointerlockchange", () => { fang.an = document.pointerLockElement === host; fang.seit = performance.now(); skalaNeu(); if (fang.an) zeiger.schwebt = true; });
  function zeigerSchieben(event) {
    const dy = (Number(event.movementY) || 0) * fang.skala; if (!dy) return;
    const lo = view.y0 - (K.HI - K.HOCH) * view.sp, hi = view.y0 + (K.HOCH - K.LO) * view.sp;
    // Ein Satz über die halbe Höhe in einem Bild ist keine Hand, sondern ein
    // Aussetzer des Browsers beim Einfangen.
    if (performance.now() - fang.seit < 100 || Math.abs(dy) > Math.max(120, 0.45 * (hi - lo))) return;
    zeiger.y = clamp(zeiger.y + dy, lo, hi); zeiger.art = "mouse"; zeiger.schwebt = true; zeiger.griff = "buehne"; tasten.aktiv = false;
  }
  function skalaMessen(event) {
    if (document.pointerLockElement) { skalaNeu(); return; }
    const my = Number(event.movementY) || 0;
    if (fang.cy !== null && my) { fang.sc += event.clientY - fang.cy; fang.sm += my; if (Math.abs(fang.sm) >= 40) { const k = fang.sc / fang.sm; if (k > 0.25 && k < 4) fang.skala = Math.abs(k - 1) < 0.04 ? 1 : k; fang.sc = 0; fang.sm = 0; } }
    fang.cy = event.clientY;
  }

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType === "mouse" && event.button > 0) return;
    if (fang.an && event.pointerType === "mouse") zeiger.art = "mouse"; else { zeigerSetzen(event); griffWaehlen(); }
    zeiger.da = true; zeiger.id = event.pointerId; rand.ab = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
    stimmeHoeren();
    if (event.pointerType === "mouse" && state.phase === "spiel") fangen();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      if (state.phase === "zuschauen" || state.phase === "ende") return;
      if (fang.an) { zeigerSchieben(event); return; }
      skalaMessen(event); zeigerSetzen(event); if (!zeiger.da) griffWaehlen(); zeiger.schwebt = true;
      return;
    }
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    zeigerSetzen(event);
  });
  const fingerWeg = (event) => { if (event.pointerId === zeiger.id && zeiger.da) { zeiger.da = false; rand.auf = true; stimmeHoeren(); } };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => { if (event.pointerType !== "mouse" || fang.an) return; zeiger.schwebt = false; skalaNeu(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const allesLos = () => { zeiger.da = false; tasten.an = false; tasten.hoch = false; tasten.runter = false; klStimme?.setze?.(0); };
  window.addEventListener("blur", allesLos);
  document.addEventListener("visibilitychange", () => { if (document.hidden) allesLos(); });

  const AUF = new Set([" ", "Enter"]), HOCH = new Set(["ArrowUp", "w", "W"]), RUNTER = new Set(["ArrowDown", "s", "S"]);
  document.addEventListener("keydown", (event) => {
    const k = event.key;
    if (!AUF.has(k) && !HOCH.has(k) && !RUNTER.has(k)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (!tasten.aktiv) { tasten.st = state.phase === "bereit" ? 72 : stAus(state.zielT); tasten.aktiv = true; }
    if (HOCH.has(k)) tasten.hoch = true; else if (RUNTER.has(k)) tasten.runter = true;
    else { if (event.repeat) return; tasten.an = true; rand.ab = true; if (state.phase === "bereit" && !shell.live) losGehts(); stimmeHoeren(); }
  });
  document.addEventListener("keyup", (event) => { const k = event.key; if (HOCH.has(k)) tasten.hoch = false; else if (RUNTER.has(k)) tasten.runter = false; else if (AUF.has(k)) { if (tasten.an) rand.auf = true; tasten.an = false; stimmeHoeren(); } });

  window.addEventListener("resize", () => { sicherPx = null; });
  window.addEventListener("orientationchange", () => { sicherPx = null; });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); freigeben(); });

  // Die Welt als Text: die ersten n Arien – für die Prüfung «dieselbe Welt».
  function kursText(n = 4) {
    const W = state.S.W; kern.weltBis(W, n);
    const z = (v) => Math.round(v * 100) / 100;
    return W.arien.slice(0, n).map((a) => `${a.name} ${z(a.T0)}: ${a.dinge.map((o) => `${o.art === "glas" ? "" : o.art[0]}${o.form}${z(o.st)}@${z(o.T)}`).join(" ")}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappPrimadonna = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, stVonFinger,
    // Wo eine Tonhöhe im Bild liegt (CSS-Pixel, von oben) – auf der Bühne und,
    // hochkant, in der Daumenfläche.
    yVon: (st) => yBild(st), daumenVon: (st) => (view.daumen ? daumenY(st) : null),
    // Der eingebaute Pilot singt (true, oder { spaet: … }) oder der Finger (false).
    autopilot(an) { state.autopilotArt = an && typeof an === "object" ? an : {}; state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Bildgrösse festhalten (für Messungen); alles fertig malen.
    guete(wert) { view.guete = wert; view.fest = true; flaecheSetzen(); },
    fertigMalen() { while (kunst.arbeit.length || hochladen) malenTakt(); },
    farbbild: () => atlanten.map((A) => A.c.toDataURL()), kunst,
    bildlos: () => !bild.ok, gl: () => gl,
  };
})();
