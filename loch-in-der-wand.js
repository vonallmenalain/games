/*
 * loch-in-der-wand.js – Loch in der Wand
 * ---------------------------------------------------------------------------
 * Eine Fernsehshow: Eine Wand rollt heran, darin ein Loch in Menschenform. Wer
 * antippt, wo Hände und Füsse hinmüssen, passt durch, und zwar sofort: Stimmt
 * die Haltung, schiesst die Wand heran, und die nächste kommt. Wer nicht passt,
 * klebt an der Wand und fällt ins Becken. Dann ist Schluss.
 *
 * Punkte je Wand: 5, je Runde 2 mehr, dazu bis zu 10, je früher es passt.
 *
 * Eine Runde hat fünf Wände, dazwischen fällt der Vorhang. Jede bringt genau
 * eine neue Regel und eine eigene Kulisse: Aufwärmen, Kippwände (sie drehen sich
 * erst unterwegs gerade), Klappwände (sie klappen einmal um, dann gilt ein
 * anderes Loch), Kopfüber am Seil, Schwarzlicht, zu zweit, Finale. Danach
 * mischen die Zugaben alles, und jede Wand ist etwas schneller als die davor.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 */
(() => {
  "use strict";

  // KERN-ANFANG (die Prüfungen lesen den Kern von hier bis KERN-ENDE und
  // rechnen damit ohne Browser)
  const kern = (() => {
    const TAKT_MS = 1000 / 60, HZ = 60, DT = 1 / HZ;
    const PI = 3.141592653589793, TAU = 2 * PI;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const wurzel = Math.sqrt;
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Der Winkel eines Pfeils (wie atan2), auf etwa 0,0001 genau, überall gleich.
    function winkel(y, x) {
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; if (ax + ay === 0) return 0;
      const q = ax > ay ? ay / ax : ax / ay, s = q * q;
      let w = q * (0.99997726 + s * (-0.33262347 + s * (0.19354346 + s * (-0.11643287 + s * (0.05265332 - 0.01172120 * s)))));
      if (ay > ax) w = PI / 2 - w; if (x < 0) w = PI - w; return y < 0 ? -w : w;
    }
    // Der Unterschied zweier Winkel, −PI bis PI
    const dreh = (a, b) => { const d = a - b; return d - TAU * Math.floor(d / TAU + 0.5); };
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Die Handlungen (0 bis 7). START und SCHLUSS gehören dem Gerüst.
    // GLIED: p = Figur × 32 + Glied × 8 + Stellung.
    const TU = { START: 0, GLIED: 1, SCHLUSS: 7 };
    const GRAD = PI / 180;
    /*
     * Masse in Einheiten der Figur, Nullpunkt in ihrer Mitte, y nach unten.
     * Glieder: 0 linker Arm, 1 rechter Arm, 2 linkes Bein, 3 rechtes Bein
     * (man sieht die Figur von hinten: ihr links ist links im Bild).
     * Stellungen, Arme: 0 unten, 1 schräg unten, 2 quer, 3 schräg oben, 4 oben;
     * Beine: 0 unten, 1 schräg, 2 quer.
     */
    const K = {
      TAKT_MS, RUNDE: 5, PAUSE: 132, NACHSICHT: 5, KLAPPT: 9, MAX: [5, 5, 3, 3],
      ARM: [100 * GRAD, 140 * GRAD, 180 * GRAD, 222 * GRAD, 262 * GRAD], BEIN: [97 * GRAD, 128 * GRAD, 172 * GRAD],
      ANSATZ: [[-15, -42], [15, -42], [-9, 14], [9, 14]], LANG: [56, 56, 66, 66],
    };
    const richtung = (i, p) => { const w = i < 2 ? K.ARM[p] : K.BEIN[p]; return i % 2 ? PI - w : w; };
    // Wo Hand oder Fuss in jeder Stellung hinkommt
    const ZIEL = K.ANSATZ.map((a, i) => Array.from({ length: K.MAX[i] }, (_, p) => ({ x: a[0] + cosinus(richtung(i, p)) * K.LANG[i], y: a[1] + sinus(richtung(i, p)) * K.LANG[i] })));

    // Wie lange die n-te Wand braucht (Schritte): erst zügig, dann immer langsamer kürzer, nie Schluss damit.
    const dauer = (n) => HZ * (0.62 + 5.6 / (1 + n / 9.5) - n * 0.0011);
    // So viele Glieder stehen bei der nächsten Wand anders.
    function wechsel(S, n) {
      if (n < 1) return 1; if (n < 5) return 2;
      const u = S.z(); return n < 10 ? (u < 0.6 ? 2 : 3) : n < 22 ? (u < 0.3 ? 2 : u < 0.9 ? 3 : 4) : n < 45 ? (u < 0.65 ? 3 : 4) : u < 0.35 ? 3 : 4;
    }

    // Die Runden der Show: jede bringt genau eine neue Regel, ab der siebten mischt es sich.
    const LEER = { kipp: 0, klapp: 0, kopf: false, dunkel: false, duo: false };
    const RUNDEN = [
      { ...LEER, thema: 0 }, { ...LEER, kipp: 1, thema: 1 }, { ...LEER, klapp: 1, thema: 2 }, { ...LEER, kopf: true, thema: 3 },
      { ...LEER, dunkel: true, kipp: 0.4, thema: 4 }, { ...LEER, duo: true, thema: 5 }, { ...LEER, kipp: 0.5, klapp: 0.5, thema: 6 },
    ];
    function neueRunde(S) {
      S.vorher = S.R; S.runde += 1;
      if (S.runde <= RUNDEN.length) { S.R = RUNDEN[S.runde - 1]; return; }
      let art; do { art = Math.floor(S.z() * 4); } while (art === S.zugabe); S.zugabe = art;
      const k = Math.min(0.75, 0.45 + (S.runde - 8) * 0.03);
      S.R = { ...LEER, kipp: art === 2 ? 0 : k, klapp: art === 2 ? 0.4 : k * 0.8, kopf: art === 0, dunkel: art === 1, duo: art === 2, thema: [3, 4, 5, 6][art] };
    }
    // Aus einer Haltung wird die nächste: so viele Glieder anders, nie nur ein Zucken am Anfang.
    function andere(S, z, anzahl, figuren, weit) {
      const neu = z.slice(), l = []; for (let i = 0; i < 4 * figuren; i += 1) l.push(i);
      for (let k = 0; k < anzahl; k += 1) {
        const j = k + Math.floor(S.z() * (l.length - k)), i = l[j]; l[j] = l[k]; l[k] = i;
        const g = i % 4, m = K.MAX[g]; let p; do { p = Math.floor(S.z() * m); } while (p === z[i] || (weit && g < 2 && p - z[i] < 2 && z[i] - p < 2)); neu[i] = p;
      }
      return neu;
    }
    function neueWand(S) {
      const R = S.R, n = S.n, figuren = R.duo ? 2 : 1;
      if (!R.duo) for (let i = 4; i < 8; i += 1) S.soll[i] = S.pose[i] = i < 6 ? 1 : 0;
      const anzahl = n < 1 ? 1 : R.duo ? Math.min(7, 3 + Math.floor(S.z() * 2) + (n > 45 ? 1 : 0)) : wechsel(S, n);
      // Die allererste Wand will nur einen Arm.
      let z; do { z = andere(S, S.soll, anzahl, figuren, n < 3); } while (n < 1 && z[0] === 1 && z[1] === 1);
      const kipp = S.z() < R.kipp ? (S.z() < 0.5 ? -1 : 1) * (S.z() < Math.min(0.6, (n - 6) * 0.04) ? 2 : 1) : 0;
      const klapp = !kipp && S.z() < R.klapp; let zwei = null, D = dauer(n);
      if (klapp) { D *= 1.32; zwei = andere(S, z, n < 30 || S.z() < 0.5 ? 1 : 2, figuren, false); }
      if (kipp) D *= 1.1; if (R.kopf) D *= 1.1; if (R.dunkel) D *= 1.05; if (R.duo) D *= 1.3;
      // Die erste Wand mit einer neuen Regel lässt etwas mehr Zeit.
      if (S.runde > 1 && n % K.RUNDE === 0) D *= 1.18;
      S.wand = { nr: n, z, zwei, seite: 0, kipp, klapp: klapp ? Math.round(D * 0.4) : 0, figuren, dauer: Math.max(24, Math.round(D)), t: 0, u: 0, pu: 0, v: 0, passt: 0, rest: 0 };
      S.soll = (zwei || z).slice();
    }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        n: 0, runde: 0, R: null, vorher: null, zugabe: -1, pause: 0,
        pose: [1, 1, 0, 0, 1, 1, 0, 0], soll: [1, 1, 0, 0, 1, 1, 0, 0], wand: null,
        grundpunkte: 0, tempo: 0, falsch: 0,
      };
      neueRunde(S); S.vorher = S.R; neueWand(S); return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Das Loch, das gerade gilt, und welche Glieder nicht hineinpassen (als Bits)
    const loch = (w) => (w.seite ? w.zwei : w.z);
    function falsche(S) { const w = S.wand, z = loch(w); let m = 0; for (let i = 0; i < 4 * w.figuren; i += 1) if (S.pose[i] !== z[i]) m |= 1 << i; return m; }
    const klappt = (w) => w.klapp > 0 && !w.passt && w.t > w.klapp - K.KLAPPT && w.t < w.klapp + K.KLAPPT;

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art !== TU.GLIED) return false;
      const f = p >> 5, i = (p >> 3) & 3, stellung = p & 7, w = S.wand;
      if (f >= w.figuren || stellung >= K.MAX[i] || S.pose[f * 4 + i] === stellung) return false;
      // Wer passt, ist schon unterwegs durchs Loch.
      if (w.passt) return false;
      S.pose[f * 4 + i] = stellung; S.ereignis.push({ art: "glied", f, i, p: stellung, recht: loch(w)[f * 4 + i] === stellung }); return true;
    }
    function durch(S) {
      const w = S.wand, fest = 5 + 2 * (S.runde - 1), tempo = Math.round(10 * w.rest);
      S.grundpunkte += fest; S.tempo += tempo; S.punkte += fest + tempo; S.n += 1; S.ereignis.push({ art: "durch", wand: w, punkte: fest + tempo });
      if (weiter(S)) { S.pause = K.PAUSE; S.ereignis.push({ art: "runde", runde: S.runde }); }
    }
    // Die nächste Wand, nach jeder fünften mit einer neuen Runde
    function weiter(S) { S.vorher = S.R; const neu = S.n % K.RUNDE === 0; if (neu) neueRunde(S); neueWand(S); return neu; }
    // Die ersten Wände einer Welt: Sie hängen nur an der Saat, nicht daran, wie gespielt wird.
    function vorschau(W, wieViele) { const S = neuerLauf(W), l = []; for (let i = 0; i < wieViele; i += 1) { l.push({ ...S.wand, runde: S.runde, R: S.R }); S.pose = S.soll.slice(); S.n += 1; weiter(S); } return l; }
    function schritt(S) {
      if (S.aus) return; S.tick += 1;
      if (S.pause > 0) { S.pause -= 1; if (S.pause === 0) S.ereignis.push({ art: "wand" }); return; }
      const w = S.wand; w.pu = w.u; w.t += 1;
      // Passt die Haltung, schiesst die Wand heran.
      if (w.passt) { w.v *= 1.24; w.u += w.v; if (w.u >= 1) durch(S); return; }
      w.u += 1 / w.dauer;
      if (w.klapp) { if (w.t === w.klapp - K.KLAPPT) S.ereignis.push({ art: "klapp" }); if (w.t === w.klapp) w.seite = 1; }
      const m = falsche(S);
      if (m === 0) { if (!klappt(w)) { w.passt = w.t; w.rest = Math.max(0, 1 - w.u); w.v = Math.max(1 / w.dauer, 0.005); S.ereignis.push({ art: "passt" }); } return; }
      if (w.t >= w.dauer + K.NACHSICHT) { S.falsch = m; ende(S, "wand"); }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => [S.tick, S.punkte, S.n, S.pose.reduce((a, b) => a * 5 + b, 0), loch(S.wand).reduce((a, b) => a * 5 + b, 0), Math.round(S.wand.u * 1e6), S.pause, S.falsch, S.wand.dauer];

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. verzug: bis er das Loch gelesen
    // hat, tipp: von einem Glied zum nächsten (Schritte), fehler: Anteil der
    // Tipper, die danebengehen; er merkt es erst nach einem neuen Blick.
    const GUETE = {
      neuling: { verzug: 52, tipp: 34, fehler: 0.17 }, geuebt: { verzug: 32, tipp: 20, fehler: 0.1 },
      koenner: { verzug: 22, tipp: 13, fehler: 0.06 }, perfekt: { verzug: 15, tipp: 9, fehler: 0.015 },
    };
    function pilotNeu(o = {}) { const G = GUETE[o.guete] || GUETE.koenner; return { ...G, fehler: o.fehler ?? G.fehler, z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, sieht: -1 }; }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      const w = S.wand; if (S.pause > 0 || w.passt || klappt(w)) return [];
      const sieht = w.nr * 2 + w.seite, schwer = (w.kipp ? 1.25 : 1) * (S.R.kopf ? 1.25 : 1) * (S.R.dunkel ? 1.1 : 1) * (S.R.duo ? 1.2 : 1);
      if (P.sieht !== sieht) { P.sieht = sieht; P.warte = Math.round(P.verzug * (w.seite ? 0.8 : 1) * schwer * (0.75 + 0.5 * P.z())); }
      if (P.warte > 0) { P.warte -= 1; return []; }
      const m = falsche(S), l = []; for (let i = 0; i < 8; i += 1) if (m & (1 << i)) l.push(i); if (!l.length) return [];
      const i = l[Math.floor(P.z() * l.length)], g = i % 4, soll = loch(w)[i]; let p = soll; P.warte = Math.round(P.tipp * (0.75 + 0.5 * P.z()) * (S.R.kopf ? 1.12 : 1));
      if (P.z() < P.fehler) { p = clamp(soll + (P.z() < 0.5 ? -1 : 1), 0, K.MAX[g] - 1); P.warte += Math.round(P.verzug * 0.6); }
      return [{ art: TU.GLIED, p: (i >> 2) * 32 + g * 8 + p }];
    }

    return { K, DT, HZ, TU, GUETE, RUNDEN, ZIEL, richtung, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, vorschau, loch, falsche, klappt, dauer };
  })();
  // KERN-ENDE

  const host = document.getElementById("liw-stage");
  if (document.body.dataset.page !== "loch-in-der-wand" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("wallPose");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.lochInDerWand", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit in s; angesparte Schritte (0 bis 1: wie weit zum nächsten)
    ms: 0,                  // Spielzeit in ms (Uhr der Aufzeichnung)
    halt: 0, ruck: 0, blitz: 0, neuling: false,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let kulissen = [];
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Schleifen (Wind, Publikum …): hier anstellen, in kulissenTakt nachführen
  function kulissenAn() { kulissenAus(); if (state.stumm) return; const k = klang()?.kulisse?.("lochwand.raenge", { laut: 0 }); if (k) { k.setze?.(0.2); k.laut?.(0.34); kulissen.push(k); } }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Das Publikum murmelt und jubelt; kommt die Wand näher und es passt noch nicht, schlägt die Trommel.
  const SCHLAEGE = [0.5, 0.64, 0.75, 0.84, 0.91, 0.96]; let raengeNoch = 0;
  function kulissenTakt(S) {
    if (!S || state.stumm) return; const w = S.wand, k = kulissen[0]; if (k && (raengeNoch -= 1) <= 0) { raengeNoch = 8; k.setze?.(state.endet ? 0.1 : bild.jubel > 0 ? 0.85 : 0.18); }
    if (S.aus || S.pause > 0 || w.passt || w.u < SCHLAEGE[0]) { bild.trommel = 0; return; }
    if (bild.trommel < SCHLAEGE.length && w.u >= SCHLAEGE[bild.trommel]) { bild.trommel += 1; ton("lochwand.trommel", { hoehe: 1 + bild.trommel * 0.04, laut: 0.5 + bild.trommel * 0.08 }, 30); }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Figur; ox, oy: wo die Mitte der Figur
  // liegt; V: so hoch über ihr liegt der Fluchtpunkt der Bühne.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 1.5, ox: 0, oy: 0, V: 326, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "liw-platz"); feld = shell.el("div", "liw-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "liw-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Die Bühne steht in echter Perspektive: Ein Ding in der Tiefe d (1 = bei der
  // Figur, D0 = wo die Wände herkommen) ist d mal so gross und rückt zum Fluchtpunkt.
  let D0 = 0.38, DH = 0.33; const BODEN = 94, MITTE = -11, HALB = 107, NEBEN = 88;
  const tiefe = (u) => D0 / (D0 + (1 - u) * (1 - D0));
  const blicke = [null, null]; // der Ausschnitt allein und zu zweit
  function planen() {
    const nutz = view.cssH - view.oben, UNTER = view.quer ? 140 : 150, V0 = view.quer ? 240 : 326; D0 = view.quer ? 0.42 : 0.38; DH = view.quer ? 0.36 : 0.33;
    const hoch = (V) => V * (1 - D0) + D0 * 118 + 12;
    // Auf hohen Schirmen kommt die Wand von weiter hinten, den Rest bekommen Himmel und Becken.
    [252, 358].forEach((breit, i) => { const s = Math.min(view.cssW / breit, nutz / (hoch(V0) + UNTER)), V = V0 + clamp((nutz / s - hoch(V0) - UNTER) * 0.5, 0, 90), frei = nutz - (hoch(V) + UNTER) * s; blicke[i] = { s, V, ox: view.cssW / 2, oy: view.oben + hoch(V) * s + frei * 0.66 }; });
    blickAuf(0);
  }
  function blickAuf(k) { const [a, b] = blicke; view.s = lerp(a.s, b.s, k); view.ox = a.ox; view.oy = lerp(a.oy, b.oy, k); view.V = lerp(a.V, b.V, k); }
  const zuBild = (x, y, d = 1) => [view.ox + view.s * d * x, view.oy + view.s * (d * (y + view.V) - view.V)];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const verlauf = (q, y0, y1, ...farben) => { const v = q.createLinearGradient(0, y0, 0, y1); farben.forEach((f, i) => v.addColorStop(i / Math.max(1, farben.length - 1), f)); return v; };
  let grund = null, grundArt = "", vorhang = null, tafeln = [], plaetze = [];

  // ---------------------------------------------------------------------------
  // Die Kulissen: je Thema Farben, was hinten steht und wie die Wände aussehen
  // ---------------------------------------------------------------------------
  const THEMEN = [
    { name: "abend", himmel: ["#1d1140", "#4a1f78", "#8a3594"], boden: ["#4b2c7c", "#7a4bb0"], kante: "#ff9f3f", birne: "#ffe6a0", leute: ["#2a1850", "#38206a", "#472a82"], haut: "#8f5fb0", wand: ["#ff7b3d", "#18b3a6", "#f4c033"], muster: "kacheln", licht: "#fff6da", front: "#2a1650" },
    { name: "jahrmarkt", himmel: ["#273a72", "#b5597c", "#f3a86a"], boden: ["#8c4a3e", "#c97a55"], kante: "#fff0c8", birne: "#ffd76a", leute: ["#4d2a45", "#603450", "#74405a"], haut: "#b8776a", wand: ["#e2433f", "#2f8fc0", "#f2b233"], muster: "streifen", licht: "#fff7e0", front: "#5a2a35" },
    { name: "western", himmel: ["#c2583f", "#f0904f", "#ffd08a"], boden: ["#8a5430", "#c18550"], kante: "#5b341d", birne: "#ffe2a0", leute: ["#5e3222", "#73402a", "#885034"], haut: "#c58a5e", wand: ["#c67f3f", "#8f5a36", "#d8a050"], muster: "bretter", licht: "#fff3cf", front: "#4d2a18" },
    { name: "zirkus", himmel: ["#5c1226", "#a8242f", "#d9503f"], boden: ["#c08a4a", "#ecc27c"], kante: "#d8323a", birne: "#fff0b8", leute: ["#4a1424", "#5e1b2d", "#752638"], haut: "#c07a62", wand: ["#2c61b8", "#f0b63a", "#1f9a78"], muster: "sterne", licht: "#fffbe8", front: "#5a1420" },
    { name: "schwarzlicht", himmel: ["#05040d", "#0d0a24", "#1c1040"], boden: ["#0b0920", "#19123c"], kante: "#39ffd0", birne: "#ff5ac8", leute: ["#0c0a1e", "#120e2a", "#181236"], haut: "#2a2050", wand: ["#191539", "#1d1040", "#0f1d3c"], muster: "neon", licht: "#3a2f8e", front: "#0a0818" },
    { name: "alpen", himmel: ["#4f9fdc", "#9fd2ee", "#e4f3ee"], boden: ["#5f9c46", "#93c763"], kante: "#fffdf0", birne: "#ffd94d", leute: ["#3c6a48", "#477a52", "#558a5e"], haut: "#d8a07c", wand: ["#d8493f", "#3f7fc4", "#e7a93c"], muster: "chalet", licht: "#fffef2", front: "#6b4326" },
    { name: "finale", himmel: ["#2b0a2e", "#7a1440", "#c22f4c"], boden: ["#3a0f33", "#8c2a55"], kante: "#ffd45e", birne: "#fff2b0", leute: ["#33102e", "#45163a", "#581d46"], haut: "#a8606a", wand: ["#f2bc36", "#e13d5f", "#25b9ae"], muster: "rauten", licht: "#fffbe6", front: "#30102c" },
  ];
  // Was hinten auf der Bühne steht. e: Bildpunkte je Einheit, x0: Mitte, y0: wo der Boden anfängt.
  const HINTEN = {
    abend(q, W, x0, y0, e) {
      q.lineCap = "butt"; ["#ff4f8f", "#ff9a3d", "#ffd84f", "#2fc7b8", "#5f7bff"].forEach((f, i) => { q.globalAlpha = 0.5; q.strokeStyle = f; q.lineWidth = 7 * e; q.beginPath(); q.arc(x0, y0, (128 - i * 10) * e, Math.PI, 0); q.stroke(); });
      q.globalAlpha = 1; q.fillStyle = "#fff0bf"; for (let i = 0; i <= 26; i += 1) { const a = Math.PI * i / 26; q.beginPath(); q.arc(x0 - Math.cos(a) * 136 * e, y0 - Math.sin(a) * 136 * e, 1.7 * e, 0, TAU); q.fill(); }
      for (const m of [-1, 1]) for (let i = 0; i < 3; i += 1) { const x = x0 + m * (165 + i * 46) * e; q.fillStyle = verlauf(q, y0 - 150 * e, y0, "#ff7bb055", "#5f7bff22"); q.beginPath(); q.moveTo(x - 13 * e, y0); q.lineTo(x - 13 * e, y0 - (120 - i * 20) * e); q.arc(x, y0 - (120 - i * 20) * e, 13 * e, Math.PI, 0); q.lineTo(x + 13 * e, y0); q.fill(); }
    },
    jahrmarkt(q, W, x0, y0, e) {
      const rx = x0 + 92 * e, ry = y0 - 78 * e, r = 62 * e; q.strokeStyle = "#2b2550"; q.lineWidth = 4 * e; q.beginPath(); q.moveTo(rx - 26 * e, y0); q.lineTo(rx, ry); q.lineTo(rx + 26 * e, y0); q.stroke();
      q.lineWidth = 2.6 * e; q.beginPath(); q.arc(rx, ry, r, 0, TAU); q.stroke(); q.lineWidth = 1.2 * e; for (let i = 0; i < 12; i += 1) { const a = i * TAU / 12, x = rx + Math.cos(a) * r, y = ry + Math.sin(a) * r; q.beginPath(); q.moveTo(rx, ry); q.lineTo(x, y); q.stroke(); q.fillStyle = ["#e2433f", "#f2b233", "#2f8fc0"][i % 3]; q.beginPath(); q.arc(x, y + 5 * e, 6 * e, 0, Math.PI); q.fill(); q.fillStyle = "#ffe9a8"; q.beginPath(); q.arc(x, y, 1.6 * e, 0, TAU); q.fill(); }
      for (const [dx, b, h, f] of [[-104, 38, 66, "#e2433f"], [-176, 44, 84, "#2f8fc0"], [184, 40, 72, "#e2433f"], [-250, 40, 60, "#f2b233"], [262, 46, 88, "#2f8fc0"]]) {
        const x = x0 + dx * e; for (let i = 0; i < 6; i += 1) { q.fillStyle = i % 2 ? "#f8ead0" : f; q.beginPath(); q.moveTo(x, y0 - h * e); q.lineTo(x + (-b + i * b / 3) * e, y0 - h * 0.55 * e); q.lineTo(x + (-b * 0.85 + i * b * 0.283) * e, y0); q.lineTo(x + (-b * 0.85 + (i + 1) * b * 0.283) * e, y0); q.lineTo(x + (-b + (i + 1) * b / 3) * e, y0 - h * 0.55 * e); q.fill(); }
        q.fillStyle = f; q.beginPath(); q.moveTo(x, y0 - (h + 14) * e); q.lineTo(x + 12 * e, y0 - (h + 9) * e); q.lineTo(x, y0 - (h + 4) * e); q.fill();
      }
      for (let k = 0; k < 3; k += 1) for (let i = 0; i <= 18; i += 1) { const u = i / 18, x = W * u, y = y0 - (150 + k * 26) * e + Math.sin(u * Math.PI) * (34 - k * 8) * e; q.fillStyle = ["#ffd76a", "#ff8f6a", "#8fe0ff"][(i + k) % 3]; q.beginPath(); q.arc(x, y, 1.9 * e, 0, TAU); q.fill(); }
    },
    western(q, W, x0, y0, e) {
      q.fillStyle = "#fff0b8"; q.beginPath(); q.arc(x0 + 46 * e, y0 - 96 * e, 24 * e, 0, TAU); q.fill();
      q.fillStyle = "#c9623f"; for (const [dx, b, h] of [[-150, 60, 90], [70, 50, 62], [210, 70, 100], [-40, 36, 48], [-280, 60, 70]]) { const x = x0 + dx * e; q.beginPath(); q.moveTo(x - b * e, y0); q.lineTo(x - b * 0.72 * e, y0 - h * e); q.lineTo(x + b * 0.6 * e, y0 - h * e); q.lineTo(x + b * e, y0); q.fill(); }
      for (const [dx, b, h, f, t] of [[-108, 34, 84, "#7a4a2c", "SALOON"], [110, 34, 74, "#8f5a36", "BANK"], [-190, 40, 96, "#6b3d25", ""], [196, 42, 90, "#7a4a2c", ""], [-280, 42, 80, "#8f5a36", ""], [286, 42, 100, "#6b3d25", ""]]) {
        const x = x0 + dx * e; q.fillStyle = f; q.fillRect(x - b * e, y0 - h * e, 2 * b * e, h * e); q.fillStyle = "#00000022"; for (let i = 1; i < 8; i += 1) q.fillRect(x - b * e, y0 - h * e + i * h * e / 8, 2 * b * e, 1.2 * e);
        q.fillStyle = "#4d2a18"; q.fillRect(x - (b + 3) * e, y0 - (h + 4) * e, (2 * b + 6) * e, 5 * e); q.fillRect(x - 9 * e, y0 - 30 * e, 18 * e, 30 * e); q.fillStyle = "#ffd98a"; q.fillRect(x - 25 * e, y0 - 46 * e, 12 * e, 14 * e); q.fillRect(x + 13 * e, y0 - 46 * e, 12 * e, 14 * e);
        if (t) { q.fillStyle = "#f4dcae"; q.fillRect(x - 25 * e, y0 - (h - 8) * e, 50 * e, 13 * e); q.fillStyle = "#5b341d"; q.font = `800 ${9 * e}px serif`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(t, x, y0 - (h - 15) * e); }
      }
    },
    zirkus(q, W, x0, y0, e) {
      const y = y0 - 330 * e; for (let i = -13; i < 13; i += 1) { q.fillStyle = i % 2 ? "#e8d9b8" : "#b32a34"; q.globalAlpha = 0.62; q.beginPath(); q.moveTo(x0, y); q.lineTo(x0 + i * 46 * e, y0); q.lineTo(x0 + (i + 1) * 46 * e, y0); q.fill(); }
      q.globalAlpha = 1; q.fillStyle = verlauf(q, y, y0, "#3a0a18dd", "#3a0a1833"); q.fillRect(0, 0, W, y0);
      for (let k = 0; k < 2; k += 1) for (let i = 0; i < 22; i += 1) { const u = (i + 0.5) / 22, x = W * u, yy = y0 - (118 + k * 40) * e + Math.sin(u * Math.PI * 2 + k) * 5 * e + Math.sin(u * Math.PI) * 22 * e; q.fillStyle = ["#f0b63a", "#2c61b8", "#fff4d8", "#1f9a78"][(i + k) % 4]; q.beginPath(); q.moveTo(x - 6 * e, yy); q.lineTo(x + 6 * e, yy); q.lineTo(x, yy + 13 * e); q.fill(); }
      q.fillStyle = "#d8323a"; q.fillRect(0, y0 - 15 * e, W, 15 * e); q.fillStyle = "#fff0b8"; for (let i = 0; i < W / (22 * e); i += 1) { q.beginPath(); q.arc((i + 0.5) * 22 * e, y0 - 7.5 * e, 3.4 * e, 0, TAU); q.fill(); }
    },
    schwarzlicht(q, W, x0, y0, e) {
      q.lineWidth = 1.1 * e; for (let i = -14; i <= 14; i += 1) { q.strokeStyle = i % 2 ? "#ff5ac833" : "#39ffd02e"; q.beginPath(); q.moveTo(x0 + i * 22 * e, y0); q.lineTo(x0 + i * 60 * e, 0); q.stroke(); }
      for (let i = 1; i < 8; i += 1) { q.strokeStyle = "#7a5cff33"; q.beginPath(); q.moveTo(0, y0 - i * i * 6.5 * e); q.lineTo(W, y0 - i * i * 6.5 * e); q.stroke(); }
      for (const m of [-1, 1]) for (let i = 0; i < 4; i += 1) { const x = x0 + m * (82 + i * 50) * e, h = (74 - i * 8) * e; q.strokeStyle = ["#39ffd0", "#ff5ac8", "#faff5a", "#5aa8ff"][i]; q.globalAlpha = 0.2; q.lineWidth = 8 * e; q.strokeRect(x - 11 * e, y0 - h - 12 * e, 22 * e, h); q.globalAlpha = 0.85; q.lineWidth = 1.8 * e; q.strokeRect(x - 11 * e, y0 - h - 12 * e, 22 * e, h); q.globalAlpha = 1; }
    },
    alpen(q, W, x0, y0, e) {
      q.fillStyle = "#ffe27a"; q.beginPath(); q.arc(x0 - 74 * e, y0 - 128 * e, 17 * e, 0, TAU); q.fill();
      for (const [dx, b, h, f] of [[-70, 110, 104, "#7fa6c4"], [96, 120, 132, "#6f97b8"], [230, 120, 100, "#7fa6c4"], [-220, 130, 124, "#6f97b8"]]) {
        const x = x0 + dx * e; q.fillStyle = f; q.beginPath(); q.moveTo(x - b * e, y0); q.lineTo(x - 8 * e, y0 - h * 0.94 * e); q.lineTo(x + 6 * e, y0 - h * e); q.lineTo(x + b * e, y0); q.fill();
        q.fillStyle = "#fbfdff"; q.beginPath(); q.moveTo(x + 6 * e, y0 - h * e); q.lineTo(x - 8 * e, y0 - h * 0.94 * e); q.lineTo(x - b * 0.36 * e, y0 - h * 0.62 * e); q.lineTo(x - b * 0.16 * e, y0 - h * 0.7 * e); q.lineTo(x + b * 0.02 * e, y0 - h * 0.58 * e); q.lineTo(x + b * 0.2 * e, y0 - h * 0.68 * e); q.lineTo(x + b * 0.36 * e, y0 - h * 0.62 * e); q.fill();
      }
      q.fillStyle = "#78b155"; q.beginPath(); q.moveTo(0, y0); for (let i = 0; i <= 24; i += 1) q.lineTo(W * i / 24, y0 - (24 + Math.sin(i * 1.1) * 9 + Math.sin(i * 0.43) * 10) * e); q.lineTo(W, y0); q.fill();
      for (const dx of [-112, 126, 250, -250]) { const x = x0 + dx * e, y = y0 - 6 * e; q.fillStyle = "#6b4326"; q.fillRect(x - 21 * e, y - 26 * e, 42 * e, 28 * e); q.fillStyle = "#fff6df"; q.fillRect(x - 14 * e, y - 18 * e, 9 * e, 9 * e); q.fillRect(x + 5 * e, y - 18 * e, 9 * e, 9 * e); q.fillStyle = "#d8493f"; q.fillRect(x - 15 * e, y - 9 * e, 11 * e, 3 * e); q.fillRect(x + 4 * e, y - 9 * e, 11 * e, 3 * e); q.fillStyle = "#4a2c18"; q.beginPath(); q.moveTo(x - 28 * e, y - 24 * e); q.lineTo(x, y - 44 * e); q.lineTo(x + 28 * e, y - 24 * e); q.lineTo(x + 28 * e, y - 20 * e); q.lineTo(x - 28 * e, y - 20 * e); q.fill(); }
    },
    finale(q, W, x0, y0, e) {
      const n = Math.ceil(W / (26 * e)); for (let i = 0; i < n; i += 1) { const x = i * 26 * e, v = q.createLinearGradient(x, 0, x + 26 * e, 0); v.addColorStop(0, "#7a1230"); v.addColorStop(0.45, "#d83a52"); v.addColorStop(1, "#6a0f2a"); q.fillStyle = v; q.fillRect(x, 0, 26 * e + 1, y0); }
      q.fillStyle = verlauf(q, 0, y0, "#2b0a2ecc", "#2b0a2e11"); q.fillRect(0, 0, W, y0);
      for (let i = 0; i < 7; i += 1) { const b = (150 - i * 13) * e, y = y0 - i * 8 * e; q.fillStyle = i % 2 ? "#e8b13c" : "#ffdc7a"; q.fillRect(x0 - b, y - 8 * e, 2 * b, 8 * e); q.fillStyle = "#fffbe0"; for (let k = 0; k <= 14; k += 1) { q.beginPath(); q.arc(x0 - b + 2 * b * k / 14, y - 3 * e, 1.3 * e, 0, TAU); q.fill(); } }
      q.fillStyle = "#ffdf80"; for (let i = 0; i < 26; i += 1) { const x = ((i * 137) % 101) / 101 * W, y = y0 - (70 + ((i * 53) % 97) * 1.7) * e; stern(q, x, y, (3 + i % 3 * 1.6) * e); }
    },
  };
  function stern(q, x, y, r, zacken = 5) { q.beginPath(); for (let i = 0; i < zacken * 2; i += 1) { const a = -Math.PI / 2 + i * Math.PI / zacken, k = i % 2 ? r * 0.45 : r; q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } q.fill(); }

  // Hintergrund, Ränge, Boden, Bühnenkante und Becken: einmal je Kulisse
  function malKulisse(nr, zuZweit) {
    const T = THEMEN[nr], alt = { ...view }; blickAuf(zuZweit ? 1 : 0);
    if (!grund || grund.width !== canvas.width || grund.height !== canvas.height) grund = leinwand(canvas.width, canvas.height);
    const q = grund.getContext("2d"), W = view.cssW, H = view.cssH, e = view.s, y0 = zuBild(0, BODEN, DH)[1]; q.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    q.fillStyle = verlauf(q, 0, y0, ...T.himmel); q.fillRect(0, 0, W, H); HINTEN[T.name](q, W, view.ox, y0, e); q.globalAlpha = 1;
    // Der Studioboden neben dem Steg
    q.fillStyle = verlauf(q, y0, H, T.leute[0], T.front); q.fillRect(0, y0, W, H - y0);
    // Die Ränge: hinten und aussen zuerst
    plaetze = []; let z = 7; const wurf = () => (z = (z * 16807) % 2147483647) / 2147483647;
    for (let r = 9; r >= 0; r -= 1) for (const m of [-1, 1]) {
      const x = 158 + r * 29, y = BODEN - 8 - r * 19; q.fillStyle = T.leute[0]; q.beginPath(); [[x - 14, y + 26, DH], [x - 14, y + 4, DH], [x + 16, y + 4, DH], [x + 16, y + 4, 1.3], [x - 14, y + 4, 1.3], [x - 14, y + 26, 1.3]].forEach(([a, b, d]) => q.lineTo(...zuBild(m * a, b, d))); q.fill();
      for (let j = 15; j >= 0; j -= 1) {
        const d = 1 / (0.78 + j * 0.15 + wurf() * 0.04), [px, py] = zuBild(m * (x + (wurf() - 0.5) * 8), y + (wurf() - 0.5) * 5, d), k = e * d; if (px < -20 * k || px > W + 20 * k || py < 0) continue;
        q.fillStyle = T.leute[1 + (j + r) % 2]; q.beginPath(); q.ellipse(px, py + 2 * k, 11 * k, 13 * k, 0, Math.PI, 0); q.fill(); q.fillStyle = T.haut; q.globalAlpha = 0.55 + 0.3 * wurf(); q.beginPath(); q.arc(px, py - 15 * k, 6 * k, 0, TAU); q.fill(); q.globalAlpha = 1; q.fillStyle = T.leute[1 + (j + r + 1) % 2]; q.beginPath(); q.arc(px, py - 16.5 * k, 6.2 * k, Math.PI * 0.95, TAU * 1.02); q.fill();
        if (py > view.oben) plaetze.push([px, py - 15 * k, k]);
      }
    }
    // Der Steg, auf dem die Wände heranrollen
    const eck = (x, d) => zuBild(x, BODEN, d); q.fillStyle = verlauf(q, y0, eck(0, 1.05)[1], ...T.boden); q.beginPath(); for (const p of [eck(-134, DH), eck(134, DH), eck(134, 1.05), eck(-134, 1.05)]) q.lineTo(...p); q.fill();
    q.strokeStyle = nr === 4 ? "#39ffd055" : "#ffffff26"; q.lineWidth = Math.max(1, 1.3 * e); for (let i = 0; i < 12; i += 1) { const d = 1 / (0.97 + i * 0.19); if (d < DH) break; q.beginPath(); q.moveTo(...eck(-134, d)); q.lineTo(...eck(134, d)); q.stroke(); }
    for (const x of [-60, 60]) { q.strokeStyle = "#00000040"; q.lineWidth = 2.4 * e; q.beginPath(); q.moveTo(...eck(x, DH)); q.lineTo(...eck(x, 1.05)); q.stroke(); }
    for (const m of [-1, 1]) { q.fillStyle = T.kante; q.beginPath(); for (const p of [eck(m * 134, DH), eck(m * 141, DH), eck(m * 141, 1.05), eck(m * 134, 1.05)]) q.lineTo(...p); q.fill(); q.fillStyle = T.birne; for (let i = 0; i < 11; i += 1) { const d = 1 / (0.99 + i * 0.2), [x, y] = eck(m * 137.5, d); if (d > DH) { q.beginPath(); q.arc(x, y, 2.6 * e * d, 0, TAU); q.fill(); } } }
    // Bühnenkante und Becken
    const yk = eck(0, 1.05)[1], yw = wasserLinie(); q.fillStyle = verlauf(q, yk, yw, T.front, "#00000088"); q.fillStyle = T.front; q.fillRect(0, yk, W, yw - yk); q.fillStyle = T.kante; q.fillRect(0, yk, W, Math.max(1.5, 2 * e));
    q.fillStyle = verlauf(q, yw, Math.max(H, yw + 40 * e), nr === 4 ? "#1b2a6a" : "#2aa3d6", nr === 4 ? "#0b0f30" : "#0d5c97"); q.fillRect(0, yw, W, H - yw + 1);
    // Abdunkeln zum Rand: Der Blick gehört der Mitte.
    const v = q.createRadialGradient(view.ox, view.oy - 60 * e, 120 * e, view.ox, view.oy - 60 * e, Math.max(W, H) * 0.85); v.addColorStop(0, "#00000000"); v.addColorStop(1, "#0000005c"); q.fillStyle = v; q.fillRect(0, 0, W, H);
    Object.assign(view, { s: alt.s, ox: alt.ox, oy: alt.oy, V: alt.V });
    // Die Wände dieser Kulisse, in drei Farben
    tafeln = T.wand.map((f) => malTafel(T, f, zuZweit ? HALB + NEBEN - 8 : HALB, blicke[zuZweit ? 1 : 0].s * view.dpr));
  }
  const wasserLinie = () => zuBild(0, BODEN, 1.05)[1] + 11 * view.s;
  function malTafel(T, farbe, halb, k) {
    const c = leinwand(2 * halb * k, 2 * HALB * k), q = c.getContext("2d"), w = 2 * halb, h = 2 * HALB; q.scale(k, k); q.beginPath(); q.roundRect(0, 0, w, h, 9); q.clip(); q.fillStyle = farbe; q.fillRect(0, 0, w, h);
    if (T.muster === "kacheln") { q.fillStyle = "#ffffff20"; for (let y = 0; y < 8; y += 1) for (let x = 0; x < w / 26; x += 1) if ((x + y) % 2) q.fillRect(x * 26.75, y * 26.75, 26.75, 26.75); }
    if (T.muster === "streifen") { q.fillStyle = "#fff3d83d"; for (let x = 0; x < w; x += 40) q.fillRect(x, 0, 20, h); }
    if (T.muster === "bretter" || T.muster === "chalet") { for (let i = 0; i < 9; i += 1) { q.fillStyle = i % 2 ? "#0000000f" : "#ffffff14"; q.fillRect(0, i * h / 9, w, h / 9); q.fillStyle = "#00000038"; q.fillRect(0, i * h / 9, w, 1.4); q.fillStyle = "#00000014"; for (let j = 0; j < 5; j += 1) q.fillRect(((i * 71 + j * 97) % w), i * h / 9 + 5 + (j * 7) % 13, 38, 1); } }
    if (T.muster === "chalet") { q.fillStyle = "#ffffff38"; for (let x = 14; x < w; x += 31) for (const y of [15, h - 15]) stern(q, x, y, 8, 6); }
    if (T.muster === "sterne") { q.fillStyle = "#ffffff30"; for (let y = 0; y < 6; y += 1) for (let x = 0; x < w / 36; x += 1) stern(q, 18 + x * 36 + (y % 2) * 18, 18 + y * 36, 8); }
    if (T.muster === "rauten") { q.fillStyle = "#ffffff24"; for (let y = 0; y < 6; y += 1) for (let x = 0; x < w / 34 + 1; x += 1) { const a = x * 34 + (y % 2) * 17, b = 18 + y * 36; q.beginPath(); q.moveTo(a, b - 15); q.lineTo(a + 11, b); q.lineTo(a, b + 15); q.lineTo(a - 11, b); q.fill(); } }
    if (T.muster === "neon") { q.strokeStyle = "#7a5cff2e"; q.lineWidth = 1; for (let i = 0; i < w / 21; i += 1) { q.beginPath(); q.moveTo(i * 21.4, 0); q.lineTo(i * 21.4, h); q.stroke(); } for (let i = 0; i < 10; i += 1) { q.beginPath(); q.moveTo(0, i * 21.4); q.lineTo(w, i * 21.4); q.stroke(); } }
    q.fillStyle = verlauf(q, 0, h, "#ffffff2e", "#ffffff00", "#00000030"); q.fillRect(0, 0, w, h);
    q.strokeStyle = T.muster === "neon" ? "#39ffd0" : "#ffffff66"; q.lineWidth = T.muster === "neon" ? 4 : 5; q.beginPath(); q.roundRect(3, 3, w - 6, h - 6, 7); q.stroke(); q.strokeStyle = "#00000040"; q.lineWidth = 1.4; q.beginPath(); q.roundRect(6.5, 6.5, w - 13, h - 13, 5); q.stroke();
    return c;
  }
  // Der Vorhang, eine Hälfte: Samt in Falten mit goldener Borte
  function malVorhang() {
    const w = view.cssW / 2 + 12, y1 = zuBild(0, BODEN, 0.97)[1], h = y1 + 20 * view.s, k = view.dpr; vorhang = { c: leinwand(w * k, h * k), w, h }; const q = vorhang.c.getContext("2d"); q.scale(k, k);
    const n = Math.max(5, Math.round(w / (24 * view.s))), f = w / n; q.beginPath(); q.moveTo(0, 0); q.lineTo(w, 0); q.lineTo(w, y1); for (let i = n; i > 0; i -= 1) q.quadraticCurveTo((i - 0.5) * f, y1 + 9 * view.s, (i - 1) * f, y1); q.closePath(); q.clip();
    for (let i = 0; i < n; i += 1) { const v = q.createLinearGradient(i * f, 0, (i + 1) * f, 0); v.addColorStop(0, "#5e0d1c"); v.addColorStop(0.4, "#c3263a"); v.addColorStop(0.62, "#a81d31"); v.addColorStop(1, "#5e0d1c"); q.fillStyle = v; q.fillRect(i * f, 0, f + 1, h); }
    q.fillStyle = verlauf(q, 0, y1, "#1a0408aa", "#1a040800", "#1a040833"); q.fillRect(0, 0, w, h); q.fillStyle = "#e3b04b"; q.fillRect(0, y1 - 9 * view.s, w, 3.4 * view.s); q.fillRect(0, y1 - 3.4 * view.s, w, 1.6 * view.s);
  }
  function vormalen() { grundArt = ""; malVorhang(); }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Figur)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function konfetti(n) {
    const m = ruhig() ? n * 0.3 : n, [x0, y0] = zuWelt(0, view.oben), [x1] = zuWelt(view.cssW, 0);
    for (let i = 0; i < m; i += 1) teil(zufallig(x0, x1), y0 - zufallig(0, 90), zufallig(-30, 30), zufallig(60, 150), zufallig(1.4, 2.4), zufallig(2.4, 4), ["#ffd45e", "#ff6b8a", "#4fd0c0", "#fff6da", "#6f8bff"][i % 5], { fall: 60, bremse: 0.6, eckig: true, w: i, wd: zufallig(-8, 8) });
  }
  function spritzer(x, y, n, wucht) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const a = -Math.PI / 2 + zufallig(-0.9, 0.9), v = wucht * zufallig(0.35, 1); teil(x + zufallig(-26, 26), y, Math.cos(a) * v, Math.sin(a) * v, zufallig(0.5, 1), zufallig(2, 5.5), ["#eafaff", "#9fdcf5", "#4db4e4"][i % 3], { fall: 620, bremse: 0.2 }); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 24) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.95) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 5);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.scale(1, Math.cos(p.w * 1.7)); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y - weich(q.t * 1.6) * 26), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.95 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.18); g.strokeStyle = "rgba(20,14,40,.75)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Die Figuren
  // ---------------------------------------------------------------------------
  // Man sieht sie von hinten, wie sie der Wand entgegenschauen: ihr links ist
  // links im Bild. o: front (0 von hinten … 1 von vorn), blick (−1 … 1, Schulterblick),
  // schnauz (wie weit er hängt), ohne (Glieder ohne Handschuh oder Schuh, als Bits).
  const ANZUG = [
    { stoff: "#26488f", hell: "#4470c8", naht: "#ff9a3d", helm: "#ff8526", glanz: "#ffc07a", haut: "#f2c39b", haar: "#5a3520", hand: "#ffc636", schuh: "#e4482e", rand: "#121a33", nr: "7" },
    { stoff: "#a32358", hell: "#d4487f", naht: "#fff0c0", helm: "#23a596", glanz: "#8fe6d9", haut: "#e6b08a", haar: "#f0b83c", hand: "#ffc636", schuh: "#2a6fc0", rand: "#2a0c1e", nr: "8" },
  ];
  const NEON = [
    { stoff: "#2a2358", hell: "#40368a", naht: "#39ffd0", helm: "#ff9d2e", glanz: "#ffe0a8", haut: "#5a4a90", haar: "#f4f0ff", hand: "#f6ff4d", schuh: "#ff5ac8", rand: "#070514", nr: "7" },
    { stoff: "#3a1c4c", hell: "#5c2f78", naht: "#ff5ac8", helm: "#39ffd0", glanz: "#d8fff4", haut: "#5a4a90", haar: "#f6ff4d", hand: "#f6ff4d", schuh: "#5aa8ff", rand: "#070514", nr: "8" },
  ];
  function maleKopf(q, typ, F, kd, o) {
    const vorn = kd < 0, br = Math.max(0.2, Math.abs(kd)), zeit = state.zeit, hang = o.schnauz || 0, zuck = Math.sin(zeit * 23) * (o.angst || 0) * 1.6;
    q.save(); q.scale(br, 1);
    // Der Schnauz ragt auch von hinten links und rechts hervor, die Zöpfe ebenso.
    const schnauz = () => { q.lineCap = "round"; for (const [f, b] of [[F.rand, 4.6], [F.haar, 0]]) for (const m of [-1, 1]) { const y = hang * 9, z = zuck * 0.7; q.fillStyle = f; q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.moveTo(0, 5); q.bezierCurveTo(m * 9, 1.5, m * 19, 4 + y * 0.5, m * 28, 1 + y + z); q.bezierCurveTo(m * 34, -1 + y * 1.6 + z, m * 36, (-8 + y * 3) + z, m * 31, (-10 + y * 3) + z); q.bezierCurveTo(m * 33, (-5 + y * 2.6) + z, m * 30, (-3 + y * 2) + z, m * 27, -2 + y + z); q.bezierCurveTo(m * 24, 10 + y, m * 9, 14 + y * 0.3, 0, 10); q.closePath(); if (b) q.stroke(); q.fill(); } };
    const zoepfe = () => { q.lineCap = "round"; for (const m of [-1, 1]) for (const [f, b] of [[F.rand, 10.4], [F.haar, 6.8]]) { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.moveTo(m * 14, 6); q.quadraticCurveTo(m * 27, 8 + zuck, m * (29 - hang * 8), 20 + hang * 10 + zuck + Math.sin(zeit * 5 + m) * 1.5); q.stroke(); } };
    if (typ) zoepfe(); else if (!vorn) { q.save(); q.translate(0, 1); q.scale(1.14, 1.05); schnauz(); q.restore(); }
    q.fillStyle = F.rand; for (const m of [-1, 1]) { q.beginPath(); q.arc(m * 17, 2, 6, 0, TAU); q.fill(); } q.beginPath(); q.arc(0, 0, 19, 0, TAU); q.fill();
    q.fillStyle = F.haut; for (const m of [-1, 1]) { q.beginPath(); q.arc(m * 17, 2, 3.8, 0, TAU); q.fill(); } q.beginPath(); q.arc(0, 0, 16.7, 0, TAU); q.fill();
    if (!vorn) {
      q.fillStyle = F.haar; q.beginPath(); q.arc(0, 0, 16.7, 0.05, 0.75); q.quadraticCurveTo(0, 14.5, -12.2, 11.4); q.arc(0, 0, 16.7, Math.PI - 0.75, Math.PI - 0.05); q.closePath(); q.fill(); q.strokeStyle = "#00000022"; q.lineWidth = 1.6; q.beginPath(); q.moveTo(-4, 14.2); q.lineTo(4, 14.2); q.stroke();
      const b = o.blick || 0; if (Math.abs(b) > 0.05) { const m = b < 0 ? -1 : 1, k = Math.abs(b); q.fillStyle = F.haut; q.beginPath(); q.ellipse(m * 12, 3, 6 * k, 10, 0, 0, TAU); q.fill(); q.beginPath(); q.arc(m * 18.5 * k, 5, 3.6 * k, 0, TAU); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(m * 13.4, 0.5, 4.4 * k, 0, TAU); q.fill(); q.fillStyle = "#1a1420"; q.beginPath(); q.arc(m * 14.8, 0.8, 2 * k, 0, TAU); q.fill(); }
    } else {
      const bx = o.schau?.[0] || 0, by = o.schau?.[1] || 0; for (const m of [-1, 1]) { q.fillStyle = "#fff"; q.beginPath(); q.ellipse(m * 6.2, 0.5, 4.6, o.zu ? 0.9 : 5.2, 0, 0, TAU); q.fill(); if (!o.zu) { q.fillStyle = "#1a1420"; q.beginPath(); q.arc(m * 6.2 + bx * 1.8, 1 + by * 2, 2.2, 0, TAU); q.fill(); } q.strokeStyle = F.haar; q.lineWidth = 2.4; q.beginPath(); q.moveTo(m * 2.6, -5.5 - (o.angst ? 1 : 0)); q.lineTo(m * 10, -6.2 + (o.angst ? 2 : 0)); q.stroke(); }
      if (typ) { q.strokeStyle = F.rand; q.lineWidth = 1.5; for (const m of [-1, 1]) { q.beginPath(); q.arc(m * 6.2, 0.6, 6, 0, TAU); q.stroke(); } }
      q.fillStyle = "#7a2230"; q.beginPath(); if (o.mund) q.ellipse(0, 11.5, 3.6, 4, 0, 0, TAU); else q.ellipse(0, 10, 5, 3.4, 0, 0, Math.PI); q.fill(); if (!typ) schnauz();
    }
    // Der Helm
    q.beginPath(); q.arc(0, -2, 20.4, Math.PI * 0.97, TAU * 1.015); q.quadraticCurveTo(0, vorn ? -10 : 11, -20, -0.4); q.closePath(); q.fillStyle = F.rand; q.fill();
    q.beginPath(); q.arc(0, -2.6, 18.2, Math.PI * 0.98, TAU * 1.01); q.quadraticCurveTo(0, vorn ? -12 : 7.6, -18, -2); q.closePath(); q.fillStyle = F.helm; q.fill();
    q.strokeStyle = F.glanz; q.lineWidth = 3; q.lineCap = "round"; q.beginPath(); q.arc(0, -2.6, 13.4, Math.PI * 1.13, Math.PI * 1.42); q.stroke(); q.lineWidth = 3.4; q.strokeStyle = F.naht === F.helm ? "#fff" : "#fff8e6"; q.beginPath(); q.moveTo(0, -20.4); q.lineTo(0, vorn ? -8 : 2.4); q.stroke();
    q.restore();
  }
  function maleFigur(q, typ, w, o = {}) {
    const F = (o.dunkel ? NEON : ANZUG)[typ], kd = Math.cos((o.front || 0) * Math.PI), vorn = kd < 0, br = Math.max(0.35, Math.abs(kd)), ohne = o.ohne || 0;
    const A = K.ANSATZ, E = A.map((a, i) => [a[0] + Math.cos(w[i]) * K.LANG[i], a[1] + Math.sin(w[i]) * K.LANG[i]]), auf = (i, t) => [lerp(A[i][0], E[i][0], t), lerp(A[i][1], E[i][1], t)];
    q.lineCap = "round"; q.lineJoin = "round";
    const alle = (l) => { q.beginPath(); for (const i of l) { q.moveTo(...A[i]); q.lineTo(...E[i]); } q.stroke(); };
    const rumpf = () => { q.beginPath(); q.moveTo(-14, -52); q.quadraticCurveTo(-24, -51, -22, -38); q.lineTo(-16, 12); q.quadraticCurveTo(-15, 22, -7, 22); q.lineTo(7, 22); q.quadraticCurveTo(15, 22, 16, 12); q.lineTo(22, -38); q.quadraticCurveTo(24, -51, 14, -52); q.closePath(); };
    // Zuerst der Umriss von allem, dann die Farben darüber
    q.strokeStyle = F.rand; q.fillStyle = F.rand; q.lineWidth = 20; alle([0, 1, 2, 3]); q.lineWidth = 5; rumpf(); q.stroke();
    for (let i = 0; i < 4; i += 1) { q.beginPath(); q.arc(E[i][0], E[i][1], i < 2 ? 11.4 : 12, 0, TAU); q.fill(); }
    const glied = (i) => {
      const l = K.LANG[i], cx = Math.cos(w[i]), cy = Math.sin(w[i]), bein = i > 1, m = i % 2 ? 1 : -1; q.strokeStyle = F.stoff; q.lineWidth = 15; q.beginPath(); q.moveTo(...A[i]); q.lineTo(...auf(i, 0.93)); q.stroke();
      // Seitenstreifen und Licht
      const nx = -cy * m * 4.6, ny = cx * m * 4.6; q.strokeStyle = F.naht; q.lineWidth = 2.2; q.beginPath(); q.moveTo(A[i][0] + cx * 12 - nx * (bein ? -1 : 1), A[i][1] + cy * 12 - ny * (bein ? -1 : 1)); q.lineTo(E[i][0] - cx * 11 - nx * (bein ? -1 : 1), E[i][1] - cy * 11 - ny * (bein ? -1 : 1)); q.stroke();
      // Ellbogen- und Knieschoner
      const [px, py] = auf(i, bein ? 0.5 : 0.52); q.save(); q.translate(px, py); q.rotate(w[i]); q.fillStyle = F.rand; q.beginPath(); q.roundRect(-8, -9.6, 16, 19.2, 6); q.fill(); q.fillStyle = o.dunkel ? F.hell : "#e9edf5"; q.beginPath(); q.roundRect(-5.8, -7.4, 11.6, 14.8, 4.6); q.fill(); q.fillStyle = o.dunkel ? F.stoff : "#b9c2d4"; q.beginPath(); q.roundRect(-5.8, 1.4, 11.6, 6, 3.6); q.fill(); q.restore();
      const [ex, ey] = E[i], fehlt = ohne & (1 << i);
      if (!bein) { q.fillStyle = fehlt ? F.haut : F.hand; q.beginPath(); q.arc(ex, ey, fehlt ? 6.6 : 9, 0, TAU); q.fill(); if (!fehlt) { q.beginPath(); q.arc(ex - cx * 2 + cy * m * 8, ey - cy * 2 - cx * m * 8, 3.6, 0, TAU); q.fill(); q.strokeStyle = F.naht; q.lineWidth = 3; q.beginPath(); q.moveTo(ex - cx * 8.4 - cy * 6.4, ey - cy * 8.4 + cx * 6.4); q.lineTo(ex - cx * 8.4 + cy * 6.4, ey - cy * 8.4 - cx * 6.4); q.stroke(); } }
      else { q.save(); q.translate(ex, ey); q.rotate(w[i]); q.fillStyle = fehlt ? "#f4f4ea" : F.schuh; q.beginPath(); q.roundRect(-8, -8.4, 17, 16.8, 7); q.fill(); if (!fehlt) { q.fillStyle = "#fff6e2"; q.beginPath(); q.roundRect(5.4, -8, 4.2, 16, 2); q.fill(); } q.restore(); }
      void l;
    };
    if (o.dunkel) { q.globalAlpha = 0.2; for (let i = 0; i < 4; i += 1) if (!(ohne & (1 << i))) { q.fillStyle = i < 2 ? F.hand : F.schuh; q.beginPath(); q.arc(E[i][0], E[i][1], 17, 0, TAU); q.fill(); } q.globalAlpha = 1; }
    glied(2); glied(3);
    q.save(); q.scale(br * 0.4 + 0.6, 1); rumpf(); q.fillStyle = F.stoff; q.fill(); q.fillStyle = F.hell; q.beginPath(); q.moveTo(-19, -46); q.lineTo(-6, -50); q.lineTo(-4, 16); q.lineTo(-13, 15); q.closePath(); q.globalAlpha = 0.45; q.fill(); q.globalAlpha = 1;
    q.fillStyle = F.rand; q.fillRect(-16, 3, 32, 7); q.fillStyle = F.naht; q.fillRect(-4.5, 2.4, 9, 8.2);
    if (vorn) { q.strokeStyle = F.naht; q.lineWidth = 2; q.beginPath(); q.moveTo(0, -50); q.lineTo(0, 2); q.stroke(); }
    q.fillStyle = "#fffdf4"; q.beginPath(); q.arc(vorn ? 10 : 0, vorn ? -32 : -24, vorn ? 6 : 13, 0, TAU); q.fill(); q.fillStyle = F.rand; q.font = `800 ${vorn ? 9 : 20}px ${schriftArt()}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(F.nr, vorn ? 10 : 0, vorn ? -31.6 : -23.2);
    q.restore();
    glied(0); glied(1);
    q.save(); q.translate(0, -76); q.rotate(o.neig || 0); maleKopf(q, typ, F, kd, o); q.restore();
  }

  // Der Moderator: Glitzerjackett, Tolle, Mikrofon. laune: 0 plaudert, 1 jubelt, −1 kann nicht hinsehen
  function maleModerator(q, laune, dunkel) {
    const t = state.zeit, r = dunkel ? "#070514" : "#171226", jacke = dunkel ? "#5a2fa8" : "#c9308a", w = Math.sin(t * 2.1) * 0.04;
    q.save(); q.rotate(w); q.lineCap = "round"; q.strokeStyle = r; q.lineWidth = 15; q.beginPath(); q.moveTo(-7, 0); q.lineTo(-8, 48); q.moveTo(7, 0); q.lineTo(8, 48); q.stroke(); q.fillStyle = "#f4f0ff"; q.fillRect(-15, 47, 13, 6); q.fillRect(3, 47, 13, 6);
    q.fillStyle = r; q.beginPath(); q.roundRect(-21, -53, 42, 62, 11); q.fill(); q.fillStyle = jacke; q.beginPath(); q.roundRect(-18.6, -50.6, 37.2, 57, 9); q.fill();
    q.fillStyle = "#fff"; q.beginPath(); q.moveTo(-7, -51); q.lineTo(7, -51); q.lineTo(0, -24); q.fill(); q.fillStyle = "#ffd45e"; q.beginPath(); q.moveTo(0, -46); q.lineTo(-7, -50); q.lineTo(-7, -42); q.lineTo(7, -50); q.lineTo(7, -42); q.fill();
    q.fillStyle = "#ffffffb8"; for (let i = 0; i < 9; i += 1) if (Math.sin(t * 5 + i * 2.3) > 0.2) q.fillRect(-15 + (i * 37 % 29), -44 + (i * 23 % 46), 2.4, 2.4);
    q.fillStyle = r; q.beginPath(); q.arc(0, -69, 17, 0, TAU); q.fill(); q.fillStyle = dunkel ? "#6a58a8" : "#f0bd94"; q.beginPath(); q.arc(0, -69, 14.6, 0, TAU); q.fill();
    q.fillStyle = dunkel ? "#f4f0ff" : "#2a1a22"; q.beginPath(); q.moveTo(-16, -70); q.quadraticCurveTo(-20, -96, 6, -96); q.quadraticCurveTo(25, -94, 15, -72); q.quadraticCurveTo(10, -84, -6, -80); q.quadraticCurveTo(-13, -79, -16, -70); q.fill();
    q.fillStyle = "#1a1420"; q.beginPath(); q.arc(-5, -68, 2, 0, TAU); q.arc(6, -68, 2, 0, TAU); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(0.6, -62.5, 5.6, 0, Math.PI); q.fill();
    // Rechts das Mikrofon, links die freie Hand
    const arm = (x0, y0, x1, y1, x2, y2) => { for (const [f, b] of [[r, 14], [jacke, 9.6]]) { q.strokeStyle = f; q.lineWidth = b; q.lineJoin = "round"; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.lineTo(x2, y2); q.stroke(); } q.fillStyle = r; q.beginPath(); q.arc(x2, y2, 7.4, 0, TAU); q.fill(); q.fillStyle = dunkel ? "#6a58a8" : "#f0bd94"; q.beginPath(); q.arc(x2, y2, 5.2, 0, TAU); q.fill(); };
    q.strokeStyle = r; q.lineWidth = 5; q.beginPath(); q.moveTo(14, -46); q.lineTo(11, -58); q.stroke(); q.fillStyle = "#8a90a8"; q.beginPath(); q.arc(10.4, -60.5, 5, 0, TAU); q.fill(); arm(17, -40, 30, -28, 15, -44);
    if (laune > 0) arm(-17, -40, -32, -56, -30 + Math.sin(t * 16) * 5, -84); else if (laune < 0) arm(-17, -40, -28, -52, -3, -69); else arm(-17, -40, -31, -24, -38 + Math.sin(t * 3) * 4, -40 + Math.cos(t * 2.3) * 4);
    q.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Wand
  // ---------------------------------------------------------------------------
  // Der Umriss einer Haltung, dick gestrichen: so wird das Loch ausgeschnitten.
  function umriss(q, z, dick, kopf, farbe) {
    q.strokeStyle = farbe; q.fillStyle = farbe; q.lineCap = "round"; q.lineJoin = "round"; q.lineWidth = dick; q.beginPath(); for (let i = 0; i < 4; i += 1) { q.moveTo(...K.ANSATZ[i]); q.lineTo(kern.ZIEL[i][z[i]].x, kern.ZIEL[i][z[i]].y); } q.stroke();
    q.lineWidth = dick + 8; q.beginPath(); q.moveTo(-8, -38); q.lineTo(8, -38); q.lineTo(5, 12); q.lineTo(-5, 12); q.closePath(); q.stroke(); q.fill(); q.beginPath(); q.arc(0, -76, kopf, 0, TAU); q.fill();
  }
  const DREHPUNKT = -3; // Um diesen Punkt steht die Figur kopf.
  const kopfueber = (q, k) => { if (k) { q.translate(0, DREHPUNKT); q.rotate(k * Math.PI); q.translate(0, -DREHPUNKT); } };
  // Für jede Figur im Loch: f(q, Nummer) in ihren Einheiten
  function jeFigur(q, S, w, f) { const kopf = S.R.kopf ? 1 : 0; for (let n = 0; n < w.figuren; n += 1) { q.save(); if (w.figuren > 1) q.translate(n ? NEBEN : -NEBEN, 0); kopfueber(q, kopf); f(q, n); q.restore(); } }
  const wandFarbe = (w) => (w.nr + (w.seite ? 1 : 0)) % 3;
  function maleWand(S, w, u, offen = 1) {
    const d = tiefe(u), T = THEMEN[S.R.thema], dunkel = S.R.dunkel, halb = w.figuren > 1 ? HALB + NEBEN - 8 : HALB, [cx, cy] = zuBild(0, MITTE, d), k = view.s * d, schief = w.kipp * Math.PI / 2 * (1 - weich(u / 0.62));
    // Der Wagen, der sie heranrollt, und ihr Schatten am Boden
    const [, by] = zuBild(0, BODEN, d); g.fillStyle = "#00000050"; g.beginPath(); g.ellipse(cx, by + 3 * k, halb * 1.02 * k, 11 * k, 0, 0, TAU); g.fill();
    g.save(); g.translate(cx, cy); g.scale(k, k);
    g.fillStyle = dunkel ? "#0a0818" : "#3b3346"; g.fillRect(-halb + 12, HALB - 2, 2 * halb - 24, 9); g.fillRect(-5, -10, 10, HALB); g.fillStyle = dunkel ? "#39ffd0" : "#15121c"; for (const m of [-1, 1]) { g.beginPath(); g.arc(m * (halb - 34), HALB + 7, 7, 0, TAU); g.fill(); }
    // Beim Kippen hebt der Wagen sie an, damit keine Ecke am Boden streift.
    if (schief) { const q = Math.abs(Math.sin(2 * schief)); g.translate(0, -34 * q); g.rotate(schief); }
    let sx = 1; if (w.klapp && !w.passt) { const t = w.t - w.klapp; if (t > -kern.K.KLAPPT * 3 && t < -kern.K.KLAPPT) g.rotate(Math.sin(state.zeit * 60) * 0.022); else if (t >= -kern.K.KLAPPT && t < kern.K.KLAPPT) sx = Math.max(0.03, Math.abs(Math.sin(t / kern.K.KLAPPT * Math.PI / 2))); }
    // Dicke, Platte, Schatten der Figur, Loch
    g.scale(sx, 1); g.fillStyle = dunkel ? "#05030f" : "#241c30"; g.beginPath(); g.roundRect(-halb + 1, -HALB - 7, 2 * halb - 2, 2 * HALB + 6, 9); g.fill();
    const tafel = tafeln[wandFarbe(w)]; if (tafel) g.drawImage(tafel, -halb, -HALB, 2 * halb, 2 * HALB);
    if (w.klapp) maleKlappzeichen(halb, w.seite || w.passt);
    g.translate(0, -MITTE); const z = kern.loch(w);
    jeFigur(g, S, w, (q, n) => {
      const zf = z.slice(n * 4, n * 4 + 4);
      // Der Schatten fällt dorthin, wo die Glieder jetzt sind: Liegt er neben dem Loch, passt es nicht.
      q.strokeStyle = dunkel ? "#f6ff4d4a" : "#0a061466"; q.lineCap = "round"; q.lineWidth = 19; q.beginPath(); for (let i = 0; i < 4; i += 1) { const a = K.ANSATZ[i], v = bild.glieder[n * 4 + i].w; q.moveTo(a[0], a[1]); q.lineTo(a[0] + Math.cos(v) * K.LANG[i], a[1] + Math.sin(v) * K.LANG[i]); } q.stroke();
      if (dunkel) { umriss(q, zf, 42, 28, "#39ffd020"); umriss(q, zf, 35, 25, "#39ffd04a"); umriss(q, zf, 30, 22.6, "#8affe6"); umriss(q, zf, 25, 20, "#2f2676"); umriss(q, zf, 14, 14, "#453aa0"); }
      else { umriss(q, zf, 32, 24, "#ffffff70"); umriss(q, zf, 28.5, 22, "#2a1c33"); q.save(); q.translate(0.9, 1.7); umriss(q, zf, 25, 20, T.licht); q.restore(); }
    });
    if (w.passt) { g.globalAlpha = 0.5 * clamp(1 - (w.t - w.passt) / 14, 0, 1); jeFigur(g, S, w, (q, n) => umriss(q, z.slice(n * 4, n * 4 + 4), 25, 20, "#fff")); g.globalAlpha = 1; }
    g.restore(); void offen;
  }
  // Zwei Bänder und ein Pfeil im Kreis: Diese Wand klappt noch um.
  function maleKlappzeichen(halb, vorbei) {
    g.fillStyle = "#00000055"; g.fillRect(-4, -HALB - 9, 8, 14); g.fillRect(-4, HALB - 5, 8, 12);
    if (vorbei) return; for (const m of [-1, 1]) { g.save(); g.translate(m * (halb - 22), -HALB + 22); g.scale(m, 1); g.fillStyle = "#fffdf0"; g.beginPath(); g.arc(0, 0, 14.5, 0, TAU); g.fill(); g.strokeStyle = "#2a1c33"; g.lineWidth = 3.6; g.lineCap = "butt"; g.beginPath(); g.arc(0, 0, 7.4, -2.5, 1.6); g.stroke(); g.fillStyle = "#2a1c33"; g.beginPath(); g.moveTo(-6.4, 7.8); g.lineTo(2.4, 1.8); g.lineTo(2.4, 13.4); g.fill(); g.restore(); }
  }
  // Wer durch ist, sieht die Wand an sich vorbeifliegen – mit einem echten Loch darin.
  function vorbeiMalen(S, w) {
    const halb = w.figuren > 1 ? HALB + NEBEN - 8 : HALB, k = 1.6, c = leinwand(2 * halb * k, 2 * HALB * k), q = c.getContext("2d"), z = kern.loch(w); q.scale(k, k); const t = tafeln[wandFarbe(w)]; if (t) q.drawImage(t, 0, 0, 2 * halb, 2 * HALB);
    q.translate(halb, HALB - MITTE); jeFigur(q, S, w, (p, n) => umriss(p, z.slice(n * 4, n * 4 + 4), 30, 22.6, S.R.dunkel ? "#8affe6" : "#2a1c33")); q.globalCompositeOperation = "destination-out"; jeFigur(q, S, w, (p, n) => umriss(p, z.slice(n * 4, n * 4 + 4), 25, 20, "#000")); return { c, halb };
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Was nur im Bild lebt: die Glieder federn der Haltung nach, die letzte Wand
  // fliegt vorbei, das Publikum freut sich.
  const bild = { glieder: Array.from({ length: 8 }, () => ({ w: 0, v: 0 })), vorbei: null, sprite: null, hopp: 9, jubel: 0, griffe: [], blitze: [], trommel: 0, platsch: false };
  // Sekunden seit Beginn der Pause zwischen zwei Runden (Vorhang), sonst Infinity
  const pausenZeit = (S, f) => (S.pause > 0 ? (K.PAUSE - S.pause + f) / HZ : Infinity);
  const VORHANG = { zu: 0.12, dicht: 0.45, um: 0.48, auf: 1.66, offen: 2.02 };
  const vorhangZu = (p) => (p === Infinity || p < VORHANG.zu ? 0 : p < VORHANG.dicht ? weich((p - VORHANG.zu) / (VORHANG.dicht - VORHANG.zu)) : p < VORHANG.auf ? 1 : 1 - weich((p - VORHANG.auf) / (VORHANG.offen - VORHANG.auf)));
  function bildTakt(dt) {
    const S = lauf(); if (!S) return;
    if (!S.aus) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < 8; i += 1) { const G = bild.glieder[i], ziel = kern.richtung(i % 4, S.pose[i]); for (let k = 0; k < n; k += 1) { G.v += ((ziel - G.w) * 1500 - G.v * 50) * h; G.w += G.v * h; } } }
    if (bild.vorbei && (bild.vorbei.t += dt) > 0.3) bild.vorbei = null;
    bild.hopp += dt; bild.jubel = Math.max(0, bild.jubel - dt);
    for (const l of [bild.griffe, bild.blitze]) for (let i = l.length - 1; i >= 0; i -= 1) if ((l[i].t += dt) > l[i].bis) l.splice(i, 1);
    // Kameras im Publikum
    if (!state.stumm && plaetze.length && bild.blitze.length < 7 && Math.random() < dt * (bild.jubel > 0 ? 26 : 0.9)) { const [x, y, k] = plaetze[Math.floor(Math.random() * plaetze.length)]; bild.blitze.push({ x, y, k, t: 0, bis: 0.16 }); }
    if (S === state.S && state.endet) unfallTakt();
  }
  const seitEnde = () => (state.endet ? state.zeit - state.endet : 0);

  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), p = pausenZeit(S, f), R = p < VORHANG.um ? S.vorher : S.R, art = `${R.thema}|${R.duo}`;
    if (art !== grundArt) { grundArt = art; malKulisse(R.thema, R.duo); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(grund, 0, 0);
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0; g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    blickFuer(S, p); maleWelt(S, f, p, R); maleTeile(); maleZahlen();
  }
  // Zu zweit braucht es mehr Platz: Der Ausschnitt weitet sich hinter dem Vorhang.
  const anteil = (S, p, was) => { const b = S.R[was] ? 1 : 0; return p === Infinity ? b : lerp(S.vorher[was] ? 1 : 0, b, weich((p - 0.5) / 0.55)); };
  const blickFuer = (S, p) => blickAuf(anteil(S, p, "duo"));

  function maleWelt(S, f, p, R) {
    const w = S.wand, u = clamp(lerp(w.pu, w.u, f), 0, 1), e = seitEnde(), zu = vorhangZu(p), dunkel = R.dunkel, e1 = view.s;
    maleLicht(R);
    // Der Moderator steht neben dem Steg.
    if (zu < 1) { const d = 0.56, [mx, my] = zuBild(-Math.min(196, view.cssW / 2 / view.s / d - 41), BODEN - 53, d); g.save(); g.translate(mx, my); g.scale(e1 * d, e1 * d); maleModerator(g, S.aus && S === state.S && e > 0.05 ? -1 : bild.jubel > 0 ? 1 : 0, dunkel); g.restore(); }
    if (p === Infinity || p > VORHANG.auf - 0.1) maleWand(S, w, u);
    if (zu > 0) maleVorhang(S, zu, p, dunkel);
    maleLeute(S, u, f, p, e, dunkel);
    if (bild.vorbei) { const V = bild.vorbei, d = 1 + V.t * V.t * 24 + V.t * 2.4, [x, y] = zuBild(0, MITTE, d), k = view.s * d; g.globalAlpha = clamp(1.15 - V.t / 0.26, 0, 1); g.drawImage(V.c, x - V.halb * k, y - HALB * k, 2 * V.halb * k, 2 * HALB * k); g.globalAlpha = 1; }
    maleBecken(S, e, dunkel, p);
    if (S.aus && S === state.S && e > ENDE.auf) for (let n = 0; n < w.figuren; n += 1) if ((S.falsch >> (n * 4)) & 15) maleKopfImWasser(n, w.figuren > 1 ? (n ? NEBEN : -NEBEN) : 0, e, dunkel);
  }
  // Zwei Verfolger streichen durch die Halle, dazu die Blitze im Publikum.
  function maleLicht(R) {
    const t = state.zeit, W = view.cssW, y1 = zuBild(0, BODEN, 0.8)[1]; g.save(); g.globalCompositeOperation = "lighter";
    for (const m of [-1, 1]) { const x = view.ox + m * W * 0.3 + Math.sin(t * 0.5 + m) * W * 0.12, b = 60 * view.s; g.fillStyle = verlauf(g, 0, y1, R.dunkel ? (m < 0 ? "#ff5ac83a" : "#39ffd036") : "#fff2c82e", "#fff2c800"); g.beginPath(); g.moveTo(view.ox + m * W * 0.52, -10); g.lineTo(x - b, y1); g.lineTo(x + b, y1); g.fill(); }
    if (R.dunkel) { g.fillStyle = "#b8a4ff30"; for (let i = 0; i < 16; i += 1) { const a = i * 2.4 + t * 0.35, r = (60 + (i * 47) % 260) * view.s; g.beginPath(); g.ellipse(view.ox + Math.cos(a) * r, view.oy - 90 * view.s + Math.sin(a * 1.3) * r * 0.5, 5 * view.s, 3 * view.s, 0, 0, TAU); g.fill(); } }
    g.fillStyle = "#fff"; for (const b of bild.blitze) { const k = Math.sin(b.t / b.bis * Math.PI); g.globalAlpha = k; stern(g, b.x, b.y, 13 * b.k * k, 4); } g.restore();
  }
  function maleVorhang(S, zu, p, dunkel) {
    const y = zuBild(0, BODEN, 0.97)[1], h = Math.max(y + 20 * view.s, vorhang.h), w = vorhang.w * lerp(0.12, 1, zu), v = Math.sin(state.zeit * 3) * 1.5 * view.s;
    g.drawImage(vorhang.c, v * (1 - zu), y + 20 * view.s - h, w, h); g.save(); g.translate(view.cssW, 0); g.scale(-1, 1); g.drawImage(vorhang.c, v * (1 - zu), y + 20 * view.s - h, w, h); g.restore();
    if (zu < 1) return; if (dunkel) { g.fillStyle = "#05040d7a"; g.fillRect(0, 0, view.cssW, y + 10 * view.s); }
    // Hochformat: über dem Kopf. Querformat: links neben den Kandidaten.
    const [kopf, satz] = ansage(S.runde), k = weich((p - VORHANG.dicht) / 0.16) * (1 - weich((p - VORHANG.auf + 0.12) / 0.12)), neben = view.quer, frei = view.cssW / 2 - (S.R.duo || S.vorher.duo ? 176 : 92) * view.s, breite = Math.min(frei - 32, 520);
    const mx = neben ? frei - 16 - breite / 2 : view.ox, breit = neben ? breite : view.cssW - 28, oben = view.oben + (neben ? 0 : 8), unten = neben ? zuBild(0, 60)[1] : zuBild(0, -112)[1], m = (oben + unten) / 2;
    const gross = Math.min(unten - oben, neben ? 330 : 210 * view.s) * 0.27; g.globalAlpha = k; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = dunkel ? "#39ffd0" : "#ffd97a";
    const passend = (text, px, art) => { g.font = `${art} ${px}px ${schriftArt()}`; const b = g.measureText(text).width; return b > breit ? px * breit / b : px; };
    const kz = passend(kopf, gross, 850), rz = Math.max(14, kz * 0.42); g.font = `700 ${rz}px ${schriftArt()}`; g.fillText(`Runde ${S.runde}`, mx, m - kz * 0.95);
    g.font = `850 ${kz}px ${schriftArt()}`; g.fillStyle = "#fff"; g.fillText(kopf, mx, m - kz * 0.12);
    const px = clamp(kz * 0.34, 14, 24); g.font = `600 ${px}px ${schriftArt()}`; g.fillStyle = "#ffe9c4"; umbruch(satz, breit).forEach((z, i) => g.fillText(z, mx, m + kz * 0.42 + px * (0.85 + i * 1.28))); g.globalAlpha = 1;
  }
  // Zeilen, die alle etwa gleich lang sind: kein einzelnes Wort am Schluss
  function umbruch(text, breit) { const ganz = g.measureText(text).width, n = Math.ceil(ganz / breit); for (let b = Math.max(ganz / n, breit * 0.4); ; b = Math.min(breit, b * 1.05)) { const l = [""]; for (const wort of text.split(" ")) { const v = l[l.length - 1] ? `${l[l.length - 1]} ${wort}` : wort; if (g.measureText(v).width > b && l[l.length - 1]) l.push(wort); else l[l.length - 1] = v; } if (l.length <= n || b >= breit) return l; } }
  const ANSAGEN = [null, ["Aufwärmen", ""], ["Kippwände", "Sie kommen schief und drehen sich erst unterwegs gerade."], ["Klappwände", "Unterwegs klappen sie einmal um. Wer vorher passt, ist durch."], ["Kopfüber", "Arme unten, Beine oben."], ["Schwarzlicht", "Das Licht ist aus, der Rest leuchtet."], ["Zu zweit", "Zwei Löcher, und du stellst beide."], ["Finale", "Kippen und Klappen durcheinander."]];
  const ansage = (r) => ANSAGEN[r] || [r === 8 ? "Zugabe" : `Zugabe ${r - 7}`, "Das Publikum hat noch nicht genug."];

  // Trampolin, Seil und die Kandidaten
  function maleLeute(S, u, f, p, e, dunkel) {
    const kopf = anteil(S, p, "kopf"), duo = anteil(S, p, "duo"), w = S.wand, m = kern.falsche(S), zeigt = p === Infinity && !w.passt, angst = zeigt && m ? clamp((u - 0.5) * 2.6, 0, 1) : 0, dreh = p === Infinity ? 0 : weich((p - 0.34) / 0.2) * (1 - weich((p - 1.4) / 0.22)), t = state.zeit;
    const aus = S.aus && S === state.S && S.grund === "wand";
    for (let n = 1; n >= 0; n -= 1) {
      if (n && duo < 0.02) continue; const x = n ? lerp(250, NEBEN, duo) : lerp(0, -NEBEN, duo), falsch = aus ? (S.falsch >> (n * 4)) & 15 : 0;
      const winkel = bild.glieder.slice(n * 4, n * 4 + 4).map((q) => q.w); let y = 0, sx = 1, sy = 1, rot = kopf * Math.PI, dx = 0; const o = { dunkel, front: dreh, angst, ohne: 0, blick: 0, mund: false };
      if (n && duo < 1) y -= Math.abs(Math.sin(duo * 9)) * 34;
      if (p !== Infinity && !kopf) y -= Math.abs(Math.sin(p * 6.5)) * 11 * dreh; if (bild.hopp < 0.34 && !aus) y -= Math.sin(bild.hopp / 0.34 * Math.PI) * 13 * (kopf ? 0.4 : 1);
      if (!aus) { const blickt = angst > 0.15 ? Math.sin(t * 5 + n) : Math.max(0, Math.sin(t * 0.9 + n * 2) - 0.86) * 7; o.blick = Math.abs(blickt) > 0.35 ? clamp(blickt * 1.5, -1, 1) : 0; if (angst) dx += Math.sin(t * 47) * angst * 0.9; }
      if (falsch) {
        const q = weich(e / 0.05), r = Math.max(0, e - ENDE.fall); dx += Math.sin(e * 70) * 3 * Math.exp(-e * 7); sx = 1 + 0.09 * q; sy = 1 - 0.07 * q; y += Math.max(0, Math.min(e, ENDE.fall) - 0.45) * 12 + 640 * r * r; o.blick = e > 0.25 ? (falsch & 0b1010 ? 1 : -1) : 0; o.angst = 1;
        if (r > 0) { sx = sy = 1; o.front = weich(r / 0.12); o.mund = true; o.ohne = falsch; rot += (n ? -1 : 1) * r * 0.9; for (let i = 0; i < 4; i += 1) winkel[i] += Math.sin(t * 26 + i * 2) * 0.5; }
      } else if (aus && e > 0.4) { o.blick = n ? -1 : 1; }
      // Das Trampolin, auf dem er steht; kopfüber hält ihn das Seil.
      if (kopf < 0.5) maleTrampolin(x, falsch ? 0 : y, dunkel);
      if (kopf > 0) { g.globalAlpha = kopf * 0.8; g.strokeStyle = dunkel ? "#8affe6" : "#4a2418"; g.lineWidth = Math.max(1, 1.7 * view.s); g.beginPath(); g.moveTo(...zuBild(x, -view.V - 80)); g.lineTo(...zuBild(x + dx * 0.5, -58)); for (const m2 of [-13, 13]) { g.moveTo(...zuBild(x + dx * 0.5, -58)); g.lineTo(...zuBild(x + m2 + (falsch ? 0 : dx), -12)); } g.stroke(); g.globalAlpha = 1; }
      if (falsch && e > 0) maleKlebt(S, n, x, falsch, e, dunkel);
      if (y > 210) continue;
      g.save(); if (falsch && e > ENDE.fall) { g.beginPath(); g.rect(0, 0, view.cssW, wasserLinie()); g.clip(); }
      const [px, py] = zuBild(x + dx, y); g.translate(px, py); g.scale(view.s, view.s); if (rot) { g.translate(0, DREHPUNKT); g.rotate(rot); g.translate(0, -DREHPUNKT); } g.scale(sx, sy);
      maleFigur(g, n, winkel, o); g.restore();
    }
    if (!aus) maleHilfe(S, p); for (const q of bild.griffe) { const k = q.t / q.bis, [x, y] = zuBild(q.x, q.y); g.globalAlpha = (1 - k) * (state.demo ? 0.95 : 0.6); g.strokeStyle = "#fff"; g.lineWidth = 2.4 * view.s; g.beginPath(); g.arc(x, y, (10 + 14 * k) * view.s, 0, TAU); g.stroke(); if (state.demo) { g.fillStyle = "#ffffffa0"; g.beginPath(); g.arc(x, y, 9 * view.s, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  }
  function maleTrampolin(x, y, dunkel) {
    const [cx, cy] = zuBild(x, BODEN + 1), k = view.s, tief = clamp(4 + y * 0.2, 0, 5); g.fillStyle = "#00000045"; g.beginPath(); g.ellipse(cx, cy + 5 * k, 48 * k, 9 * k, 0, 0, TAU); g.fill();
    g.strokeStyle = dunkel ? "#ff5ac8" : "#e8ecf4"; g.lineWidth = 3.4 * k; g.fillStyle = dunkel ? "#120e2a" : "#2a2f48"; g.beginPath(); g.ellipse(cx, cy, 42 * k, 7.4 * k, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#00000050"; g.beginPath(); g.ellipse(cx, cy + 0.6 * k, 24 * k, tief * 0.8 * k, 0, 0, TAU); g.fill();
  }
  // Am Ende: Was nicht passte, klebt neben dem Loch an der Wand – und bleibt dort kleben.
  function maleKlebt(S, n, x0, falsch, e, dunkel) {
    const F = (dunkel ? NEON : ANZUG)[n], los = e > ENDE.fall; g.save(); g.translate(...zuBild(x0, 0)); g.scale(view.s, view.s); kopfueber(g, S.R.kopf ? 1 : 0);
    for (let i = 0; i < 4; i += 1) if (falsch & (1 << i)) {
      const w = bild.glieder[n * 4 + i].w, x = K.ANSATZ[i][0] + Math.cos(w) * K.LANG[i], yy = K.ANSATZ[i][1] + Math.sin(w) * K.LANG[i], a = weich(e / 0.07); g.strokeStyle = dunkel ? "#f6ff4d" : "#1a1226"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); for (let k = 0; k < 9; k += 1) { const b = w - 1.9 + k * 0.475, r0 = 15.5, r1 = 15.5 + (k % 2 ? 7 : 13) * a; g.moveTo(x + Math.cos(b) * r0, yy + Math.sin(b) * r0); g.lineTo(x + Math.cos(b) * r1, yy + Math.sin(b) * r1); } g.stroke();
      if (los) { g.fillStyle = F.rand; g.beginPath(); g.arc(x, yy, 11.6, 0, TAU); g.fill(); g.fillStyle = i < 2 ? F.hand : F.schuh; g.beginPath(); g.arc(x, yy, 9, 0, TAU); g.fill(); if (i < 2) for (let k = -1; k < 3; k += 1) { const b = w + (k - 0.5) * 0.5; g.beginPath(); g.arc(x + Math.cos(b) * 9, yy + Math.sin(b) * 9, 3.6, 0, TAU); g.fill(); } }
    }
    g.restore();
  }
  function maleKopfImWasser(n, x, e, dunkel) {
    const F = (dunkel ? NEON : ANZUG)[n], q = weich((e - ENDE.auf) / 0.22), yw = wasserLinie(), k = view.s, [px] = zuBild(x + (n ? -8 : 8), 0); g.save(); g.beginPath(); g.rect(0, 0, view.cssW, yw + 3 * k); g.clip(); g.translate(px, yw + (36 - 50 * q) * k + Math.sin(state.zeit * 5) * 1.6 * k); g.scale(k * 1.05, k * 1.05); g.rotate(Math.sin(state.zeit * 3) * 0.06); maleKopf(g, n, F, -1, { schnauz: 1, zu: Math.sin(e * 9) > 0.7, schau: [0, -1], angst: 0.4 }); g.restore();
  }
  function maleBecken(S, e, dunkel, p) {
    const T = THEMEN[(p < VORHANG.um ? S.vorher : S.R).thema], W = view.cssW, k = view.s, yk = zuBild(0, BODEN, 1.05)[1], yw = wasserLinie(), t = state.zeit;
    // Solange der Ausschnitt sich weitet, stimmt die gemalte Kante nicht: Sie kommt hier neu darüber.
    if (p !== Infinity) { g.fillStyle = T.front; g.fillRect(0, yk, W, yw - yk); g.fillStyle = T.kante; g.fillRect(0, yk, W, Math.max(1.5, 2 * k)); g.fillStyle = verlauf(g, yw, view.cssH, dunkel ? "#1b2a6a" : "#2aa3d6", dunkel ? "#0b0f30" : "#0d5c97"); g.fillRect(0, yw, W, view.cssH - yw + 1); }
    // Fünf Lampen zählen die Wände bis zur nächsten Runde.
    const an = p < VORHANG.auf ? K.RUNDE : S.n % K.RUNDE; for (let i = 0; i < K.RUNDE; i += 1) { const x = view.ox + (i - 2) * 17 * k, y = (yk + yw) / 2 + k; g.fillStyle = "#00000070"; g.beginPath(); g.arc(x, y, 4.1 * k, 0, TAU); g.fill(); g.fillStyle = i < an ? T.birne : "#ffffff22"; g.beginPath(); g.arc(x, y, 2.9 * k, 0, TAU); g.fill(); if (i < an) { g.globalAlpha = 0.25; g.beginPath(); g.arc(x, y, 7 * k, 0, TAU); g.fill(); g.globalAlpha = 1; } }
    const wucht = S.aus && e > ENDE.platsch ? Math.exp(-(e - ENDE.platsch) * 2.4) : 0; g.lineCap = "round";
    for (let j = 0; j < 4; j += 1) { const y = yw + (2 + j * 9) * k; if (y > view.cssH) break; g.strokeStyle = j ? "#ffffff2e" : "#ffffff96"; g.lineWidth = (j ? 1.6 : 2.4) * k; g.beginPath(); const n = Math.ceil(W / (15 * k)); for (let i = 0; i <= n; i += 1) { const x = i * 15 * k, yy = y + (Math.sin(i * 0.9 + t * (1.7 + j * 0.3) + j) * 1.2 + Math.sin(i * 0.8 - t * 14) * 5 * wucht) * k; if (i) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke(); }
  }
  // Den ersten Wänden hilft ein blasses Glied: So müsste es stehen.
  const maus = window.matchMedia?.("(hover: hover) and (pointer: fine)");
  function maleHilfe(S, p) {
    const w = S.wand; if (p !== Infinity) return;
    if ((state.demo || (state.neuling && state.phase === "spiel")) && S.n < 2 && !w.passt) {
      const m = kern.falsche(S), k = 0.5 + 0.5 * Math.sin(state.zeit * 6); g.save(); g.translate(...zuBild(0, 0)); g.scale(view.s, view.s); g.lineCap = "round";
      for (let i = 0; i < 4; i += 1) if (m & (1 << i)) { const z = kern.ZIEL[i][w.z[i]]; g.globalAlpha = 0.34; g.strokeStyle = "#fff"; g.lineWidth = 14; g.setLineDash([1, 19]); g.beginPath(); g.moveTo(...K.ANSATZ[i]); g.lineTo(z.x, z.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.strokeStyle = "#16122699"; g.lineWidth = 6.4; g.beginPath(); g.arc(z.x, z.y, 13 + 4 * k, 0, TAU); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(z.x, z.y, 13 + 4 * k, 0, TAU); g.stroke(); break; }
      g.restore();
    }
    // Am Computer: welche Tasten was tun
    if (!maus?.matches || !(state.phase === "bereit" || (state.phase === "spiel" && state.neuling && S.n < 1 && !tasten.benutzt))) return;
    for (const [t, x, y] of [["Q", -99, -62], ["A", -99, -36], ["E", 99, -62], ["D", 99, -36], ["Y", -62, 88], ["C", 62, 88]]) { const [px, py] = zuBild(x, y), r = 10.5 * view.s; g.fillStyle = "#120c24c0"; g.beginPath(); g.roundRect(px - r, py - r, 2 * r, 2 * r, 3.4 * view.s); g.fill(); g.strokeStyle = "#ffffff80"; g.lineWidth = 1.2 * view.s; g.stroke(); g.fillStyle = "#fff"; g.font = `700 ${12 * view.s}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, px, py + 0.6 * view.s); }
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Wo Hand oder Fuss (Figur n, Glied i, Stellung p) im Bild ist, in Einheiten
  function ortVon(S, n, i, p) { const z = kern.ZIEL[i][p], x0 = S.wand.figuren > 1 ? (n ? NEBEN : -NEBEN) : 0; return S.R.kopf ? [x0 - z.x, 2 * DREHPUNKT - z.y] : [x0 + z.x, z.y]; }
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "glied") {
        if (!state.stumm) { const [x, y] = ortVon(S, e.f, e.i, e.p); if (state.demo || state.phase === "zuschauen" || state.autopilot) bild.griffe.push({ x, y, t: 0, bis: 0.36 }); }
        ton("lochwand.glied", { hoehe: (e.i < 2 ? 1.12 : 0.86) * (1 + e.p * 0.05), laut: e.recht ? 1 : 0.6 }, 20);
      } else if (e.art === "passt") { if (!state.stumm) bild.sprite = vorbeiMalen(S, S.wand); ton("lochwand.passt", { hoehe: 0.9 + 0.35 * S.wand.rest }); }
      else if (e.art === "klapp") ton("lochwand.klapp");
      else if (e.art === "durch") {
        if (state.stumm) continue; bild.vorbei = bild.sprite ? { ...bild.sprite, t: 0 } : null; bild.sprite = null; bild.hopp = 0; bild.jubel = Math.max(bild.jubel, 0.45); ton("lochwand.durch"); zittern(12);
        // Neben dem Kopf, nicht vor dem nächsten Loch, und nie zwei übereinander
        ZAHLEN.length = 0; zahl(`+${e.punkte}`, e.wand.figuren > 1 ? 0 : 82, e.wand.figuren > 1 ? -20 : -112, "#fff", e.punkte > 14 ? 30 : 25);
      } else if (e.art === "runde") { if (state.stumm) continue; bild.jubel = 1.7; konfetti(48); ton("lochwand.vorhang"); ton("lochwand.applaus", { laut: 0.9 }); if (state.phase !== "bereit") window.setTimeout(() => ton("lochwand.tusch"), 420); }
      else if (e.art === "wand") ton("lochwand.rollen");
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // fall: Er löst sich von der Wand; platsch: im Wasser; auf: Der Kopf taucht auf.
  const ENDE = { fall: 0.82, platsch: 1.26, auf: 1.5 };
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.25;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos(); bild.platsch = 0;
    if (state.stumm) return;
    if (e.grund === "wand") { ruck(1); ton("lochwand.aufprall"); ton("lochwand.raunen", { laut: 0.8 }); bild.vorbei = null; }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function unfallTakt() {
    const S = state.S, e = seitEnde(); if (S.grund !== "wand" || state.stumm) return;
    if (bild.platsch === 0 && e > ENDE.fall - 0.3) { bild.platsch = 1; ton("lochwand.rutsch"); }
    if (bild.platsch === 1 && e > ENDE.platsch) { bild.platsch = 2; ton("lochwand.platsch"); const y = zuWelt(0, wasserLinie())[1]; for (let n = 0; n < S.wand.figuren; n += 1) if ((S.falsch >> (n * 4)) & 15) spritzer(S.wand.figuren > 1 ? (n ? NEBEN : -NEBEN) : 0, y, 44, 330); }
    if (bild.platsch === 2 && e > ENDE.auf + 0.12) { bild.platsch = 3; ton("lochwand.prusten"); }
  }
  // Woran es lag, in Worten: was man an der Wand kleben sieht. Seine linke Seite ist links im Bild, solange er steht.
  function woran(S) {
    if (S.grund !== "wand") return ""; const namen = ["Der linke Arm", "Der rechte Arm", "Das linke Bein", "Das rechte Bein"];
    const einer = (m) => { const l = [0, 1, 2, 3].filter((i) => m & (1 << i)), arme = l.filter((i) => i < 2).length, beine = l.length - arme; if (l.length === 1) return S.R.kopf ? (arme ? "Ein Arm passte nicht" : "Ein Bein passte nicht") : `${namen[l[0]]} passte nicht`; if (!beine) return "Beide Arme passten nicht"; if (!arme) return "Beide Beine passten nicht"; return l.length === 2 ? "Ein Arm und ein Bein passten nicht" : arme === 2 ? (beine === 2 ? "Gar nichts passte" : "Beide Arme und ein Bein passten nicht") : "Beide Beine und ein Arm passten nicht"; };
    const a = S.falsch & 15, b = S.falsch >> 4; if (S.wand.figuren < 2) return einer(a); return a && b ? "Beide passten nicht" : `${b ? "Rechts" : "Links"}: ${einer(a || b).replace(/^(Der|Das|Ein|Beide|Gar)/, (x) => x.toLowerCase())}`;
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Die Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Ein Zug ist
   *   a   der Schritt, in dem er wirkt; im Multiplayer dazu 131072 × (Art + 8 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   p, eine ganze Zahl; im Multiplayer dazu 2^24 × das p des vorigen
   *   c   laufende Nummer × 8 + Art (kern.TU)
   */
  const STELLE = 131072, P24 = 16777216; let liveMs = -9;
  function meldeZug(art, p = 0) {
    if (state.phase !== "spiel" || state.stumm) return; const T = state.S.tick, nr = state.zugNr, V = state.zugVor; state.zugNr += 1;
    const ort = { a: T, b: p, c: nr * 8 + art }; aufnahme?.zug(state.S.punkte, ort); state.zugVor = { a: T, art, p };
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = V && T - V.a <= 63, punkte = state.S.punkte, zug = { a: T + (mit ? STELLE * (V.art + 8 * (T - V.a)) : 0), b: p + (mit ? P24 * V.p : 0), c: ort.c };
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, zug), 3); else { liveMs = ms; live.zug(punkte, zug); }
  }
  // Was die Hand tut: hier hinein, nie direkt in den Kern.
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) meldeZug(art, p); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  /*
   * Antippen, wo Hand oder Fuss hinsoll: Der nächste Ort, an den eine Hand oder
   * ein Fuss dieser Seite kommt, sagt, welches Glied gemeint ist. Wer den Finger
   * liegen lässt und zieht, behält dieses Glied; jeder Finger hat sein eigenes.
   */
  const finger = new Map(), nachher = []; // Nummer des Zeigers → { n, i }; was während des Durchflugs getippt wurde
  const allesLos = () => { finger.clear(); nachher.length = 0; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function naechstesGlied(x, y) { const s = x < 0 ? 0 : 1; let b = s, bd = Infinity; for (const i of [s, s + 2]) for (const z of kern.ZIEL[i]) { const d = Math.hypot(z.x - x, z.y - y); if (d < bd) { bd = d; b = i; } } return b; }
  function naechsteStellung(i, x, y) { const [ax, ay] = K.ANSATZ[i], w = Math.atan2(y - ay, x - ax); let b = 0, bd = 9; for (let p = 0; p < K.MAX[i]; p += 1) { const d = Math.abs(kern.dreh(w, kern.richtung(i, p))); if (d < bd) { bd = d; b = p; } } return b; }
  function greif(id, x, y, neu) {
    const S = state.S; if (state.phase !== "spiel" || state.endet || !S) return; blickFuer(S, pausenZeit(S, 0));
    let F = finger.get(id); if (!neu && !F) return; let [wx, wy] = zuWelt(x, y); const zwei = S.wand.figuren > 1, n = neu ? (zwei && wx > 0 ? 1 : 0) : F.n; if (zwei) wx -= n ? NEBEN : -NEBEN; if (S.R.kopf) { wx = -wx; wy = 2 * DREHPUNKT - wy; }
    if (neu) { F = { n, i: naechstesGlied(wx, wy) }; finger.set(id, F); }
    stelle(n, F.i, naechsteStellung(F.i, wx, wy), neu);
  }
  // Während er durchs Loch fliegt, wartet ein Tipp, bis er drüben ist.
  function stelle(n, i, p, neu = true) { if (n >= state.S.wand.figuren) return; const zug = n * 32 + i * 8 + p; if (state.S.wand.passt && state.S.pause === 0) { if (neu) nachher.push(zug); return; } handle(TU.GLIED, zug); }
  function nachholen() { if (!nachher.length || state.S.wand.passt) return; for (const p of nachher.splice(0)) handle(TU.GLIED, p); }
  const fingerAn = (id, x, y) => greif(id, x, y, true), fingerZug = (id, x, y) => greif(id, x, y, false);
  function fingerAus(id) { finger.delete(id); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => { if (finger.has(event.pointerId)) fingerZug(event.pointerId, ...ortIm(event)); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  /*
   * Tasten nach ihrem Ort (event.code; KeyZ ist auf unserer Tastatur das Y):
   * Q/A heben und senken den Arm links im Bild, E/D den rechten, Y und C stellen
   * die Beine der Reihe nach. Zu zweit hat die rechte Figur U/J, O/L, M und Punkt.
   */
  const TASTEN = { KeyQ: [0, 0, 1], KeyA: [0, 0, -1], KeyE: [0, 1, 1], KeyD: [0, 1, -1], KeyZ: [0, 2, 0], KeyC: [0, 3, 0], KeyU: [1, 0, 1], KeyJ: [1, 0, -1], KeyO: [1, 1, 1], KeyL: [1, 1, -1], KeyM: [1, 2, 0], Period: [1, 3, 0] };
  const tasten = { benutzt: false };
  function taste(code) {
    const [f, links, auf] = TASTEN[code], S = state.S, n = S.wand.figuren > 1 ? f : 0, i = S.R.kopf ? links ^ 1 : links, jetzt = S.pose[n * 4 + i]; tasten.benutzt = true;
    stelle(n, i, auf ? clamp(jetzt + (S.R.kopf ? -auf : auf), 0, 4) : (jetzt + 1) % 3);
  }
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    const da = Boolean(TASTEN[event.code]); if (!da && event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
    if (state.phase === "spiel") { event.preventDefault(); if (da && !state.endet) taste(event.code); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); }
      if (!S.aus) kern.schritt(S); nachSchritt(S); nachholen(); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst in der dritten Runde.
  const DEMO_SAATEN = [6, 7, 12], DEMO_S = 30, demoDa = (S) => S.n >= 11;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "geuebt", saat, fehler: 0 }), rest: 0, bis: 0 };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S = lauf()) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; Object.assign(bild, { vorbei: null, sprite: null, hopp: 9, jubel: 0, griffe: [], blitze: [], platsch: 0 }); if (S) for (let i = 0; i < 8; i += 1) bild.glieder[i] = { w: kern.richtung(i % 4, S.pose[i]), v: 0 }; }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    teileTakt(dt); bildTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Aus derselben Saat und denselben Handlungen entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8), art = z.c - nr * 8, a = z.a % STELLE, va = Math.floor(z.a / STELLE), l = [];
    if (nr > zugErwartet && va) l.push({ nr: nr - 1, art: va % 8, a: a - Math.floor(va / 8), p: Math.floor(z.b / P24), t: z.t }); if (nr >= zugErwartet) { l.push({ nr, art, a, p: z.b % P24, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art, e.p); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachSchritt(state.S); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    // Live gut eine Sekunde hinterher: Geht ein Zug verloren, bringt ihn der nächste mit – vorher
    // sähe man den anderen kurz an der Wand kleben, obwohl er längst durch ist.
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt liw-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tippe dorthin, wo Hände und Füsse hinmüssen, damit du durchs Loch passt. Je früher du passt, desto mehr Punkte.";
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: S.n ? [{ was: S.n === 1 ? "1 Wand" : `${S.n} Wände`, punkte: S.grundpunkte }, S.tempo ? { was: "Tempo", punkte: S.tempo } : null].filter(Boolean) : null,
      detail: [woran(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Loch in der Wand", area: "geschwindigkeit", accent: "#3FB6C9", accentDark: "#3b1f5c", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "wallPose", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "wallPose", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  const kursText = (n = 14) => kern.vorschau(state.S.W, n).map((w) => `${w.z.join("")}${w.zwei ? `>${w.zwei.join("")}` : ""}/${w.kipp}/${w.dauer}`).join(" ");

  // Für die Prüfskripte und die Vorführung.
  window.LernappLochWand = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, taste, zuBild, zuWelt, ortVon, tiefe, wasserLinie, blickFuer, pausenZeit, woran, anfang, schluss, bild, plaetze: () => plaetze,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
