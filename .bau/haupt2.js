
  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1250;          // so lange sieht man den Sturz, bevor die Tafel kommt
  const AUS = 64;                 // in der Aufzeichnung: hier war Schluss
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.klavierzuegler", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    probe: 0,               // die Bits der laufenden Probe
    vor: { yl: 0, yr: 0, x: 0, kipp: 0 },             // einen Schritt zuvor – fürs Bild dazwischen
    orte: { y: K.Y0, n: 0, x: 0, kipp: 0 },           // was das Bild gerade zeigt
    roll: 0,                // wie weit sich ein rundes Stück gedreht hat
    mann: [{ zug: 0, angst: 0, hub: 0 }, { zug: 0, angst: 0, hub: 0 }],
    schilder: [],           // «+24», das aufsteigt
    stoss: 0,               // Rütteln
    feder: 0, federV: 0,    // der Balken federt nach (nur im Bild)
    verlust: null,          // wie es endete, fürs Bild
    taubeWeg: null,         // Tauben auf und davon
    hakenWeg: 0,
    krach: 0, krachX: 0, krachY: 0,
    schwenkX: 0, schwenkY: 0,
    blitz: 0, blitzT: 4,
    windBild: 0,
    geister: [],
    einflug: 0,             // beim ersten Laden: Das Bild gleitet am Haus herunter (s)
    neuling: true,
    beruehrung: false,      // Finger (true) oder Tasten – für den Satz vor dem Start
    fuge: 0,                // über welche Fuge des Balkens es zuletzt rollte
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let gl = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  let klRollen = null;
  let ersteRunde = true;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Steuerung: zwei Seiten, beliebig viele Finger, dazu die Tasten
  // ---------------------------------------------------------------------------
  const finger = new Map();
  const tasten = { links: false, rechts: false };
  // Ein kurzer Tipp, der zwischen zwei Schritten beginnt und endet, zählt
  // trotzdem einen Schritt lang.
  const tipp = { links: false, rechts: false };
  const haelt = (seite) => {
    if (tasten[seite]) return true;
    for (const s of finger.values()) if (s === seite) return true;
    return false;
  };
  function druecken(seite, kennung = "taste") {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (kennung === "taste") tasten[seite] = true; else finger.set(kennung, seite);
    tipp[seite] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function loslassen(seite, kennung = "taste") {
    if (kennung !== "taste") finger.delete(kennung);
    else if (seite) tasten[seite] = false;
    else { tasten.links = false; tasten.rechts = false; }
  }
  function allesLos() {
    finger.clear();
    tasten.links = false; tasten.rechts = false; tipp.links = false; tipp.rechts = false;
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Der Balken ist die Klaviatur: links tief, rechts hoch, fünf Töne je
  // Oktave – so klingt auch wildes Rollen wie ein Lauf.
  const LEITER = [0, 2, 4, 7, 9];
  function noteBei(x) {
    const i = clamp(Math.round((x / K.LH) * 7) + 7, 0, 14);
    return 50 + LEITER[i % 5] + 12 * Math.floor(i / 5);
  }
  // Was ein Ruck aus dem Stück holt.
  function klimpern(S, laut) {
    const h = 1 + 0.35 * (S.x / K.LH);
    if (S.stueck === "fluegel") ton("klavierzuegler.klimpern", { laut: laut * 1.2, note: noteBei(S.x) }, 55);
    else if (S.stueck === "wanne") ton("klavierzuegler.schwappen", { laut: laut * 0.8, hoehe: 0.8 + 0.2 * h }, 120);
    else if (S.stueck === "uhr") ton("klavierzuegler.glocke", { laut: laut * 0.7, hoehe: h }, 90);
    else ton("klavierzuegler.poltern", { laut: laut * 0.9, hoehe: S.stueck === "fass" ? 0.6 * h : 1.1 * h }, 70);
  }
  // Der Absturz: Krach – und beim Flügel alle Saiten auf einmal, tief unten
  // zuerst, dann nachklingend nach oben.
  const AKKORD = [36, 43, 48, 55, 60, 63, 67, 74, 75, 86];
  function schlussakkord(art) {
    const K1 = klang();
    ton("klavierzuegler.krach", { laut: 1 }, 0);
    if (art === "wanne") ton("klavierzuegler.schwappen", { laut: 1, hoehe: 0.8 }, 0);
    AKKORD.forEach((h, i) => { if (art === "fluegel" || i % 3 === 0) window.setTimeout(() => K1?.ton?.("klavierzuegler.klimpern", { laut: 1 - i * 0.05, note: h }), i * 24 + (i > 5 ? i * 22 : 0)); });
  }
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("klavierzuegler.wind", { laut: 0 }) || null;
    klRollen = klang()?.kulisse?.("klavierzuegler.rollen", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klWind?.stop(); klRollen?.stop();
    klWind = null; klRollen = null;
  }
  function klangTakt() {
    if (!klWind && !klRollen) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const w = clamp(0.2 + S.hoch / 260 + Math.abs(state.windBild) * 0.7, 0, 1);
    klWind?.setze?.(laeuft ? w : 0); klWind?.laut?.(laeuft ? 0.14 + 0.4 * w : 0);
    const v = laeuft && !S.lieferung ? clamp(Math.abs(S.v) / 3, 0, 1) : 0;
    klRollen?.setze?.(v); klRollen?.laut?.(v < 0.04 ? 0 : 0.15 + 0.6 * v);
  }

  // ---------------------------------------------------------------------------
  // Was es zu sehen gibt, wenn etwas geschieht
  // ---------------------------------------------------------------------------
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  const NOTE = ["#ffe08a", "#ffffff", "#ffc3a0", "#c6f1ff"];
  function staub(x, y, z, n, kraft = 1, c = "#e8d8c0") { for (let i = 0; i < wenige(n); i += 1) teil(2, x + streu(0.3 * kraft), y + Math.random() * 0.15, z + streu(0.2), streu(1.4 * kraft), 0.3 + Math.random() * 0.9 * kraft, streu(0.4) + 0.2, 0.5 + Math.random() * 0.6, 0.12 + 0.12 * kraft * Math.random(), c, { luft: 2.4, dreh: streu(1.5), a: 0.55 }); }
  function noten(x, y, n, kraft = 1) { for (let i = 0; i < wenige(n); i += 1) teil(Math.random() < 0.6 ? 4 : 13, x + streu(0.5), y + 0.8 + Math.random() * 0.5, 1.2, streu(1.1 * kraft), 1.2 + Math.random() * 1.6 * kraft, 0.2, 0.7 + Math.random() * 0.5, 0.13 + Math.random() * 0.07, NOTE[Math.floor(Math.random() * 4)], { luft: 1, fest: streu(0.4), dreh: streu(1) }); }
  function konfetti(x, y, z, n) { for (let i = 0; i < wenige(n); i += 1) teil(10, x + streu(0.8), y + streu(0.6), z, streu(3.6), 2 + Math.random() * 4, 0.4 + Math.random() * 1.4, 1 + Math.random() * 0.8, 0.045 + Math.random() * 0.04, ["#e63946", "#ffd23f", "#2a9d8f", "#ff9ec4", "#6fb7ff"][i % 5], { fall: 6, luft: 1.6, dreh: streu(9) }); }
  function funkeln(x, y, z, n, c = "#ffe49a", kraft = 1) { for (let i = 0; i < wenige(n); i += 1) teil(1, x + streu(0.7 * kraft), y + streu(0.7 * kraft), z, streu(1.2 * kraft), streu(1.2 * kraft) + 0.4, 0.2, 0.3 + Math.random() * 0.6, 0.1 + Math.random() * 0.16, c, { luft: 1.4, add: 1, dreh: streu(3) }); }
  const TRUEMMER = { fluegel: ["#fffdf4", "#15121c", "#e0a63a"], fass: ["#a8683a", "#7a4526", "#565262"], wanne: ["#fbfbff", "#cfe6f4", "#e2b04a"], uhr: ["#7a3f1e", "#5a2c14", "#e2b04a"], kaese: ["#ffd447", "#eab22c", "#ffe27a"] };
  // Der Krach: Trümmer, Tasten und Noten, Staub, ein Lichtblitz.
  function zerschellen(art, x, y, z, vor) {
    const c = TRUEMMER[art];
    for (let i = 0; i < wenige(26); i += 1) teil(art === "fluegel" && i % 3 === 0 ? 11 : 12, x + streu(0.5), y + Math.random() * 0.4, z, streu(3.6) + (vor ? 0 : x > 0 ? -1.5 : 1.5), 4 + Math.random() * 7, vor ? 1.5 + Math.random() * 3 : 0.4 + Math.random(), 1.2 + Math.random() * 0.5, 0.1 + Math.random() * 0.15, c[i % 3], { fall: 12, dreh: streu(12) });
    if (art === "wanne") for (let i = 0; i < wenige(18); i += 1) teil(14, x + streu(0.5), y, z, streu(4), 3 + Math.random() * 6, 1, 0.9 + Math.random() * 0.4, 0.09 + Math.random() * 0.08, "#8fe3ff", { fall: 12, fest: 0 });
    noten(x, y, art === "fluegel" ? 14 : 4, 2.4);
    staub(x, y, z, 14, 2.6);
    state.krach = ruhig() ? 0.3 : 0.72; state.krachX = x; state.krachY = y;
    state.stoss = 1;
  }

  function ereignisse(S) {
    for (let i = 0; i < S.ereignis.length; i += 1) {
      const e = S.ereignis[i];
      if (e.art === "zieht") {
        // Jeder Zug gibt dem Balken einen Ruck, und das Stück klimpert.
        state.mann[e.s < 0 ? 0 : 1].hub = 1;
        handTakt(e.s < 0 ? "links" : "rechts");
        klimpern(S, 0.34);
      } else if (e.art === "waagrecht") {
        ton("klavierzuegler.poltern", { laut: 0.22, hoehe: 1.5 }, 60);
      } else if (e.art === "stock") {
        if (e.k > 1 && e.k % K.TERR === 1) { ton("klavierzuegler.glocke", { laut: 0.6 }, 0); funkeln(0, kern.mitte(S) + 2.5, 0.8, 10, "#ffe9b0", 3); }
      } else if (e.art === "taubeAn") ton("klavierzuegler.tauben", { laut: 0.5 }, 0);
      else if (e.art === "taubeDa") { ton("klavierzuegler.tauben", { laut: 0.35, hoehe: 0.8 }, 0); state.federV -= 0.6; state.feder += 0; }
      else if (e.art === "taubeWeg") {
        state.taubeWeg = { s: e.s, weg: 0 };
        ton("klavierzuegler.tauben", { laut: 0.6, hoehe: 1.15 }, 0);
        const x = e.s * 3, y = kern.hoeheBei(S, x);
        for (let n = 0; n < wenige(9); n += 1) teil(3, x + streu(0.4), y + 0.3, BZ + 0.4, streu(1.2), 0.8 + Math.random(), 0.3, 1 + Math.random() * 0.7, 0.09 + Math.random() * 0.05, "#e6ebf5", { fall: 1.4, luft: 1.6, dreh: streu(3) });
      } else if (e.art === "boeeAn") ton("klavierzuegler.boee", { laut: 0.65 }, 0);
      else if (e.art === "ruckAn") ton("klavierzuegler.knarren", { laut: 0.75 }, 0);
      else if (e.art === "ruckDa") {
        ton("klavierzuegler.aufsetzen", { laut: 0.8, hoehe: 0.8 }, 0); klimpern(S, 0.7);
        state.stoss = Math.max(state.stoss, 0.45); kids()?.vibrate?.(20);
        const x = e.s * 3.86, y = kern.hoeheBei(S, x) + 1.6;
        for (let n = 0; n < wenige(12); n += 1) teil(9, x, y + streu(0.5), BZ + 0.25, streu(1.8), streu(1.8), 0.4, 0.4 + Math.random() * 0.4, 0.12, "#e9cf9a", { luft: 2, dreh: streu(9) });
      } else if (e.art === "lieferung") {
        const L = S.lieferung;
        state.schilder.push({ text: `+${e.tg}`, x: e.F.x, y: e.F.y0 + 1.7, l: 1.5, max: 1.5 });
        ton("klavierzuegler.lieferung", { laut: 0.85 }, 0);
        konfetti(e.F.x, e.F.y0 + 1.1, 0.3, 34); funkeln(e.F.x, e.F.y0 + 1, 0.5, 14, "#ffe08a", 1.4); noten(L.x, L.y, 5);
        state.krach = ruhig() ? 0.15 : 0.4; state.krachX = e.F.x; state.krachY = e.F.y0 + 1;
        kids()?.vibrate?.([12, 30, 18]);
        state.roll = 0;
      } else if (e.art === "aufgesetzt") {
        state.hakenWeg = 0.7; state.federV = -1.5; state.roll = 0;
        ton("klavierzuegler.aufsetzen", { laut: 0.7 }, 0); klimpern(S, 0.6);
        staub(0, kern.mitte(S), BZ + 0.3, 8, 1.1);
        kids()?.vibrate?.(16);
      } else if (e.art === "sturz") sturz(e.wie, e.F);
    }
  }

  // Beim Rollen: an jeder Fuge ein Ton, beim Umkehren ein Ruck.
  function rollenHoeren(S, vVor) {
    if (S.lieferung) return;
    const f = Math.round(S.x / 0.45);
    if (f !== state.fuge) { state.fuge = f; if (Math.abs(S.v) > 0.25) klimpern(S, clamp(0.1 + Math.abs(S.v) * 0.16, 0, 0.6)); }
    const d = S.v - vVor;
    if (vVor * S.v < 0 && Math.abs(d) > 0.02) state.fuge = f;
    const R = S.stueck === "fass" ? FASS_R : KAESE_R;
    state.roll += (S.v * kern.DT) / R;
    // Funken aus den Rollen, wenn es schnell geht.
    if (Math.abs(S.v) > 2.1 && !ruhig() && Math.random() < 0.3) teil(9, S.x - Math.sign(S.v) * 0.6, kern.hoeheBei(S, S.x) + 0.04, BZ + 0.38, -S.v * 0.5 + streu(0.5), 0.6 + Math.random(), 0.2, 0.2 + Math.random() * 0.2, 0.08, "#ffcf70", { add: 1, fall: 6, fest: 0 });
    if (S.stueck === "wanne" && Math.abs(S.wq) > 0.075 && Math.random() < 0.25) teil(14, S.x + Math.sign(S.wq) * 0.7, kern.hoeheBei(S, S.x) + 0.85, BZ + streu(0.2), Math.sign(S.wq) * (0.6 + Math.random()), 1.4 + Math.random(), 0.2, 0.6, 0.05 + Math.random() * 0.04, "#a8ecff", { fall: 8, fest: 0 });
  }

  // Es ist aus: über das Ende hinaus, in ein offenes Fenster – oder die
  // Standuhr ist gekippt.
  function sturz(wie, F) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war.
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...ortVon(S), c: state.probe | AUS });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    const o = S.verlust || { x: S.x, y: kern.hoeheBei(S, S.x), v: S.v, n: kern.neigung(S) };
    const fenster = wie === "offen" || wie === "laden";
    state.verlust = { wie: fenster ? "fenster" : wie === "uhr" ? "uhr" : "rand", F, t: 0, weg: fenster ? 0.42 : 9, x: o.x, y: o.y, z: BZ, vx: o.v, vy: fenster ? 0 : wie === "uhr" ? 1.2 : 0.4, vz: wie === "uhr" ? 1.4 : 0, rz: Math.atan(o.n) - S.kipp * 0.5, rx: 0, dz: 0, geknallt: false };
    ton("klavierzuegler.fall", { laut: 0.7 }, 0); klimpern(S, 0.8);
    kids()?.vibrate?.([20, 60, 90]);
    if (fenster && bild.ok) {
      // Das Licht geht an, und der Schläfer steht im Bett.
      if (bild.zimmer) weg(bild.zimmer.B);
      const N = netzNeu(700), Z = ZIMMER[F.wer ?? 0];
      raum(N, F.x, K.SIMS, 1, Z.wand, F.leben >> 4, 0.015); MOEBEL.lampe(N, F.x + 0.3, K.SIMS, Z);
      papier(N, 9, F.x > 0 ? F.x - 0.28 : F.x + 0.28, K.SIMS + 0.12, -1.35, 1.5, 1, 0.9);
      bild.zimmer = { k: F.k, B: hoch(N) };
    }
    if (state.phase === "zuschauen") return;
    allesLos();
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  function verlustTakt(dt) {
    const V = state.verlust, S = state.S;
    if (!V) return;
    V.t += dt;
    if (V.wie === "fenster") {
      // Es kippt über das Sims nach hinten hinein.
      const u = clamp(V.t / 0.4, 0, 1), w = u * u;
      V.x += (V.F.x - V.x) * Math.min(1, dt * 14); V.z = BZ - 1.75 * w; V.rx = -1.5 * w; V.rz *= 1 - Math.min(1, dt * 8); V.y += dt * (u < 0.35 ? 0.9 : -0.6);
      if (!V.geknallt && V.t > 0.36) { V.geknallt = true; schlussakkord(S.stueck); zerschellen(S.stueck, V.F.x, V.F.y0 + 0.5, 0.25, true); kids()?.vibrate?.(60); }
      return;
    }
    const auf = V.wie === "uhr" && V.t < 0.3;
    if (auf) { V.rz += (V.rz >= 0 ? 1 : -1) * dt * 4; V.x += V.vx * dt; return; }
    // Dicht am Ende hinunter, damit es im Bild bleibt.
    V.vx *= Math.exp(-dt * 3.5); if (V.wie === "rand" && Math.abs(V.x) > 3.75) V.x += (Math.sign(V.x) * 3.75 - V.x) * Math.min(1, dt * 6);
    V.vy -= 21 * dt; V.x += V.vx * dt; V.y += V.vy * dt; V.z += (0.8 + V.vz) * dt;
    V.rz -= Math.sign(V.vx || 1) * dt * 3.4; V.rx += dt * 1.6;
    // Unten – auf der Strasse oder unter dem Bildrand – kracht es.
    const boden = Math.max(cam.unten + state.schwenkY - 0.3, 0);
    if (!V.geknallt && V.y < boden) { V.geknallt = true; V.weg = 0; schlussakkord(S.stueck); zerschellen(S.stueck, clamp(V.x, cam.wx - cam.breit / 2 + 0.6, cam.wx + cam.breit / 2 - 0.6), boden + 0.3, 1.4, false); kids()?.vibrate?.(80); }
  }
