/* =====================================================================
   Reitplatzferien – die Welt

   Hier leben die Körper (Reiterinnen, Freunde, Böse, Tiere), die Magie,
   der Glitzer und das Wetter. Was wann geschieht, steht in
   reitplatz-abenteuer.js; gezeichnet wird mit reitplatz-bild.js.

   Zwei Grundsätze:
     · Nichts kann für immer verloren gehen und niemand scheidet aus.
     · Wasser hält nur Pferde und Fussgängerinnen auf – ein Einhorn
       breitet dort von selbst die Flügel aus.
   ===================================================================== */

(function () {
  "use strict";

  const R = (window.Reitplatz = window.Reitplatz || {});
  const { sin, cos, abs, min, max, hypot, PI, floor, round, exp } = Math;
  const klemm = (v, a, b) => max(a, min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wahl = (a) => a[floor(Math.random() * a.length)];
  const misch = (a, b, t) => a + (b - a) * t;
  const S = 0.2; // Grösse der Puppen: 1000er-Kasten -> Welt
  const GOLD = ["#ffd76a", "#fff0b8", "#ffb84a", "#ff9ecb", "#9fe6ff"];

  const W = {
    land: null, jahr: "sommer", zeit: 0, helden: [], freunde: [], feinde: [], tiere: [], effekte: [], funkel: [], sachen: [], spuren: [], ringe: [],
    P: R.schnipsel(), dunkel: 0, dunkelZiel: 0, saug: 0, regen: 0, regenZiel: 0, wind: 0.4, windZiel: 0.4, ruettel: 0, zoom: 1, zoomZiel: 1, welle: { x: 0, y: 0, r: 99999, v: 0 }, altJahr: "sommer",
    kamZiel: null, still: false, sperre: 0, wegweiser: null, blitzlicht: 0, tueren: [], abenteuer: null, marken: [],
  };
  R.W = W;
  const P = W.P;
  const klang = (n, o) => R.klang && R.klang(n, o);

  /* ---------------------------------------------------------------- *
   *  Körper
   * ---------------------------------------------------------------- */
  const koerper = (x, y, o = {}) => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0, dir: 1, dirS: 1, gang: rnd(0, 6), tempo: 0, luft: 0, flug: 0, schlag: 0, r: 30, quetsch: 0, vq: 0, phase: rnd(0, 6), blinzel: rnd(1, 4), beuge: 0, ...o });

  function hindernis(k, o) {
    const l = W.land;
    if (l.berge && !o.geist) l.umgebung(k.x, k.y, 330, (d) => { // über die Bergkette geht es nur mit Flügeln
      if (!d.berg) return;
      const a = d.r + 80, b = d.ry + 96, dx = (k.x - d.x) / a, dy = (k.y - d.y) / b, q = hypot(dx, dy);
      if (q >= 1) return;
      if (o.fliegt) k.ueberBerg = max(k.ueberBerg, d.h * 0.66);
      else if (k.z > 58) { k.x += dx * 14; k.y += dy * 14; }
    });
    if ((k.z > 58 && !l.art.zaeh) || k.ueberBerg || o.geist) return randSchub(k); // durch hohes Gras kommt man auch springend nicht
    l.umgebung(k.x, k.y, 210, (d) => {
      if (!d.r || d.auf < 0.3 || d === o.ausser) return;
      const a = d.r + k.r * 0.8, b = d.ry + k.r * 0.55;
      const dx = (k.x - d.x) / a, dy = (k.y - d.y) / b;
      const q = hypot(dx, dy);
      if (q < 1 && q > 0.001) { const f = (1 - q) / q; k.x += dx * f * a * 0.7; k.y += dy * f * b * 0.7; k.stoss = 0.2; }
    });
    const w = l.lage(1, k.x, k.y);
    if (w > 2) {
      if (o.fliegt) k.ueberWasser = true;
      else { const gx = l.lage(1, k.x + 12, k.y) - l.lage(1, k.x - 12, k.y), gy = l.lage(1, k.x, k.y + 12) - l.lage(1, k.x, k.y - 12); const g = hypot(gx, gy) || 1; k.x -= (gx / g) * min(14, w - 1); k.y -= (gy / g) * min(14, w - 1); k.stoss = 0.2; }
    }
    randSchub(k);
  }
  function randSchub(k) {
    const l = W.land;
    const w = l.lage(4, k.x, k.y);
    if (w < 40) { const gx = l.lage(4, k.x + 14, k.y) - l.lage(4, k.x - 14, k.y), gy = l.lage(4, k.x, k.y + 14) - l.lage(4, k.x, k.y - 14); const g = hypot(gx, gy); if (g > 0.5) { k.x += (gx / g) * min(16, 40 - w); k.y += (gy / g) * min(16, 40 - w); } }
    k.x = klemm(k.x, 90, l.breit - 90); k.y = klemm(k.y, 110, l.hoch - 70);
  }

  /* wx, wy: Wunschrichtung (Länge 0..1), v: Höchsttempo */
  function bewege(k, dt, wx, wy, v, o = {}) {
    const a = 1 - exp(-dt * (o.glatt || 9));
    k.vx += (wx * v - k.vx) * a;
    k.vy += (wy * v * 0.88 - k.vy) * a;
    k.x += k.vx * dt; k.y += k.vy * dt;
    const t = hypot(k.vx, k.vy) / 430;
    k.tempo = t < 0.03 ? 0 : t * (o.eile || 1);
    if (k.tempo) k.gang += dt * (4.4 + 8.2 * min(1.4, k.tempo)) * (o.takt || 1);
    if (abs(k.vx) > 26) k.dir = k.vx > 0 ? 1 : -1;
    k.dirS += (k.dir - k.dirS) * (1 - exp(-dt * 13));
    // Höhe
    k.ueberWasser = false; k.ueberBerg = 0;
    hindernis(k, o);
    if (o.fliegt && (k.ueberWasser || k.ueberBerg) && !k.fliegt) { k.fliegt = true; if (k.z < 5) { k.vz = 260; klang("fluegel"); } }
    if (k.fliegt) {
      const soll = max(o.hoch || (k.ueberWasser || W.land.lage(1, k.x, k.y) > 2 ? 64 : 0), k.ueberBerg);
      if (soll) { k.vz += ((soll - k.z) * (soll > 200 ? 15 : 26) - k.vz * 8) * dt; k.z += k.vz * dt; } else { k.vz = misch(k.vz, -230, 1 - exp(-dt * 6)); k.z += k.vz * dt; }
      if (k.z <= 0 && !k.ueberWasser && !k.ueberBerg) { k.z = 0; k.vz = 0; k.fliegt = false; k.vq = 5; aufsetzen(k); }
      k.schlagT = (k.schlagT || 0) + dt * (soll ? 11 : 5);
      k.schlag = sin(k.schlagT) * 0.55;
    } else if (k.z > 0 || k.vz > 0) {
      k.vz -= 1350 * dt; k.z += k.vz * dt;
      if (k.z <= 0) { k.z = 0; k.vz = 0; k.vq = 5; aufsetzen(k); }
      k.schlag *= exp(-dt * 5);
    } else k.schlag = misch(k.schlag, 0, 1 - exp(-dt * 6));
    k.flug = misch(k.flug, k.fliegt ? 1 : 0, 1 - exp(-dt * 7));
    k.luft = misch(k.luft, k.z > 8 ? 1 : 0, 1 - exp(-dt * 12));
    k.vq += (-k.quetsch * 260 - k.vq * 16) * dt; k.quetsch += k.vq * dt;
    k.stoss = max(0, (k.stoss || 0) - dt);
    k.blinzel -= dt; if (k.blinzel < -0.13) k.blinzel = rnd(2, 5.5);
  }
  function aufsetzen(k) {
    klang("huf", { laut: 0.6 });
    if (W.land.lage(1, k.x, k.y) > 0) return;
    for (let i = 0; i < 7; i++) P.wurf({ x: k.x + rnd(-40, 40), y: k.y + rnd(-6, 8), z: 4, vx: rnd(-110, 110), vz: rnd(20, 90), g: 160, form: "~scheibe", f: "#f4e6cc", s: rnd(8, 17), a: 0.8, licht: 0, dauer: rnd(0.3, 0.6) });
  }

  /* ---------------------------------------------------------------- *
   *  Wegsuche: Abstandsfeld vom Ziel her (Schmetterlinge, Freunde)
   * ---------------------------------------------------------------- */
  const Z = 64;
  let feldLand = null, frei = null, fb = 0, fh = 0;
  function gitterBauen() {
    const l = W.land;
    feldLand = l; fb = Math.ceil(l.breit / Z); fh = Math.ceil(l.hoch / Z);
    frei = new Uint8Array(fb * fh);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fb; i++) { const x = (i + 0.5) * Z, y = (j + 0.5) * Z; frei[j * fb + i] = l.lage(4, x, y) <= 34 ? 0 : l.lage(1, x, y) < -8 ? 1 : 2; } // 2: nur mit Flügeln
    for (const d of [...l.dinge].sort((a, b) => (b.berg || 0) - (a.berg || 0))) if (d.r > 60 && !d.weg) for (let j = floor((d.y - d.ry - 20) / Z); j <= floor((d.y + d.ry + 14) / Z); j++) for (let i = floor((d.x - d.r - 14) / Z); i <= floor((d.x + d.r + 14) / Z); i++) { const x = (i + 0.5) * Z, y = (j + 0.5) * Z; if (((x - d.x) / (d.r + 24)) ** 2 + ((y - d.y) / (d.ry + 24)) ** 2 < 1 && frei[j * fb + i] !== undefined) frei[j * fb + i] = d.berg ? (frei[j * fb + i] ? 2 : 0) : 0; }
  }
  const felder = new Map();
  function feld(x, y, fliegt) {
    const geht = fliegt ? 1 : 2; // ab welchem Wert ein Kästchen zu ist
    const offen = (p) => frei[p] === 1 || (fliegt && frei[p] === 2);
    if (feldLand !== W.land) { gitterBauen(); felder.clear(); }
    let ci = klemm(floor(x / Z), 0, fb - 1), cj = klemm(floor(y / Z), 0, fh - 1);
    const key = (cj * fb + ci) * 2 + (geht === 1 ? 1 : 0);
    if (felder.has(key)) return felder.get(key);
    if (felder.size > 14) felder.clear();
    if (!offen(cj * fb + ci)) { let b = 1e9, bi = ci, bj = cj; for (let j = max(0, cj - 4); j <= min(fh - 1, cj + 4); j++) for (let i = max(0, ci - 4); i <= min(fb - 1, ci + 4); i++) if (offen(j * fb + i)) { const d = hypot(i - ci, j - cj - 0.4); if (d < b) { b = d; bi = i; bj = j; } } ci = bi; cj = bj; }
    const d = new Float32Array(fb * fh).fill(1e9);
    let q = [cj * fb + ci];
    d[q[0]] = 0;
    while (q.length) {
      const nq = [];
      for (const o of q) {
        const i = o % fb, j = (o - i) / fb;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          if (!a && !b) continue;
          const ni = i + a, nj = j + b;
          if (ni < 0 || nj < 0 || ni >= fb || nj >= fh) continue;
          const p = nj * fb + ni;
          if (!offen(p) || (a && b && (!offen(j * fb + ni) || !offen(nj * fb + i)))) continue;
          const v = d[o] + (a && b ? 1.414 : 1) * (frei[p] === 2 ? 2.6 : 1);
          if (v < d[p] - 0.001) { d[p] = v; nq.push(p); }
        }
      }
      q = nq;
    }
    const f = { d, x, y, fliegt };
    felder.set(key, f);
    return f;
  }
  /* nächster Punkt auf dem Weg zum Ziel */
  function naechster(f, x, y) {
    if (hypot(x - f.x, y - f.y) < Z * 1.7) return { x: f.x, y: f.y, da: true };
    const ci = klemm(floor(x / Z), 0, fb - 1), cj = klemm(floor(y / Z), 0, fh - 1);
    let b = 1e9, bi = ci, bj = cj;
    for (let r = 1; r <= 4 && b >= 1e8; r++) for (let j = max(0, cj - r); j <= min(fh - 1, cj + r); j++) for (let i = max(0, ci - r); i <= min(fb - 1, ci + r); i++) { const v = f.d[j * fb + i] + hypot(i - ci, j - cj) * 0.4; if (v < b) { b = v; bi = i; bj = j; } }
    if (b >= 1e8) return { x: f.x, y: f.y };
    return { x: (bi + 0.5) * Z, y: (bj + 0.5) * Z };
  }
  const mitFluegeln = () => Boolean(W.helden[0] && W.helden[0].fluegel > 0.5);
  W.pfad = (x, y, zx, zy, stueck = 9) => { const f = feld(zx, zy, mitFluegeln()); const a = [x, y]; for (let i = 0; i < stueck; i++) { const n = naechster(f, x, y); x = n.x; y = n.y; a.push(x, y); if (n.da) break; } return a; };
  W.strecke = (x, y, zx, zy) => { const f = feld(zx, zy, mitFluegeln()); const n = naechster(f, x, y); const v = f.d[floor(n.y / Z) * fb + floor(n.x / Z)]; return v > 1e8 ? 1e9 : v * Z; };
  function richtung(k, zx, zy, direkt, fliegt) {
    let x = zx, y = zy;
    if (!direkt && hypot(zx - k.x, zy - k.y) > 130) { const n = naechster(feld(zx, zy, fliegt), k.x, k.y); x = n.x; y = n.y; }
    const dx = x - k.x, dy = y - k.y, l = hypot(dx, dy) || 1;
    return [dx / l, dy / l, hypot(zx - k.x, zy - k.y)];
  }

  /* ---------------------------------------------------------------- *
   *  Heldinnen und Freunde
   * ---------------------------------------------------------------- */
  function reiter(kindId, x, y, o = {}) {
    const k = R.KIND[kindId];
    return { kind: kindId, K: k, p: koerper(x, y), m: koerper(x, y, { r: 20 }), reitet: true, horn: 0, fluegel: 0, hornZ: 0, taste: { x: 0, y: 0, sprung: false, sprungT: 0 }, ziel: null, zauberT: 0, schuss: 0, klebt: null, traegt: null, glut: 0, stall: 0, strick: false, klar: 1, unsichtbar: 0, funkelt: 0, winkel: 0, aussehen: null, ...o, get a() { return this.reitet ? this.p : this.m; } };
  }
  W.reiter = reiter;
  /* Unsichtbar, als Ninja oder als gewöhnliches Pferd: dann merken die Bösen nichts */
  W.getarnt = (h) => h.unsichtbar > W.zeit || Boolean(h.ninja) || Boolean(h.pferd);
  /* Sattel und Zaumzeug hängen in der Box; was angelegt ist, trägt das Einhorn auch draussen */
  const geschirr = (kind) => { const g = (R.stand && R.stand.geschirr && R.stand.geschirr[kind]) || {}; return { sattel: g.sattel, zaum: g.zaum, strick: g.strick }; };
  W.geschirr = geschirr;
  /* Eine Fee kann das Schicksal eines Einhorns ändern: dann zaubert es eine andere Magie */
  const magieVon = (h) => (h.held !== undefined && R.stand && R.stand.schicksal && R.stand.schicksal[h.kind]) || h.kind;
  W.magieVon = magieVon;
  const PFERD = { regenbogen: ["#c98a4e", ["#f3dfb4", "#dcb878"]], gewitter: ["#7a5136", ["#2f2320", "#4a362c"]], eis: ["#d9d4cc", ["#8f8a86", "#bdb7b0"]], pflanzen: ["#a8693c", ["#3a2a22", "#5a4030"]], wasser: ["#5a4a48", ["#1f1a1e", "#3a3036"]] };
  W.PFERD = PFERD;
  function aussehen(h) {
    const k = h.K;
    const s = (R.stand && R.stand.looks[h.kind]) || {};
    const pferd = h.pferd && PFERD[h.kind]; // ohne Sternenglanz: das Fell eines gewöhnlichen Pferdes
    return {
      fell: pferd ? pferd[0] : s.fell || k.fell, mane: pferd ? pferd[1] : s.mane || k.mane, licht: k.farbe, ...geschirr(h.kind),
      m: { kopf: s.kopf || k.kopf, haar: s.haar || k.haar, str: s.str || k.str, kleid: W.nacht ? 9 : s.kleid || (W.regen > 0.4 ? 6 : W.jahr === "winter" ? 3 : 1), krone: h.held !== undefined && !W.nacht && !(s.maske && s.maske.an) ? s.krone : 0, maske: h.held !== undefined && s.maske && s.maske.an ? s.maske : null },
    };
  }

  W.springe = (h) => {
    const k = h.a;
    if (h.gefangen || h.imLoch || (h.ninja === "dach" && W.abenteuer.dachSprung(h))) return;
    if (k.z < 6 && !k.fliegt) { k.vz = h.reitet ? 560 : 430; k.z = 1; k.gesprungen = W.zeit; k.vq = -4; klang("sprung"); }
  };
  /* Im Sattel: Wo das Einhorn vorher war – bei mir, am Strick oder im Stall –, zählt nicht mehr */
  W.sitzt = (h) => { if (h.ninja && W.abenteuer.ninjaWeg) W.abenteuer.ninjaWeg(h); h.reitet = true; h.aufsteigen = 0; h.stall = 0; h.strick = false; };
  /* Das Einhorn aus dem Stall holen: Es kommt von dort angetrabt */
  W.ausDemStall = (h) => {
    if (h.stall !== 2) { h.stall = 0; return; }
    const k = h.a, o = R.ORTE.stall, dx = o.x - k.x, dy = o.y - k.y, d = hypot(dx, dy) || 1, w = min(d, 720);
    Object.assign(h.p, { x: k.x + (dx / d) * w, y: k.y + (dy / d) * w, z: 0, vx: 0, vy: 0, vz: 0, fliegt: false, dir: dx > 0 ? -1 : 1 });
    h.stall = 0; klang("wieher");
  };
  /* h.stall: 0 = das Einhorn ist draussen, 1 = es trabt heim, 2 = es steht im Stall */
  W.steigAbAuf = (h, bleib) => {
    if (h.gefangen || h.imLoch || h.wartet) return;
    if (h.reitet) {
      if (h.p.z > 10 && !h.mFlug) return;
      h.reitet = false; Object.assign(h.m, { x: h.p.x + 66 * h.p.dir, y: h.p.y + 22, z: h.mFlug ? h.p.z + 30 : 50, fliegt: Boolean(h.mFlug), vz: 90, vx: 0, vy: 0, dir: h.p.dir, dirS: h.p.dir });
      klang("ab"); h.p.vx = h.p.vy = 0; h.stall = 0; h.strick = false;
      if (!bleib && W.abenteuer && W.abenteuer.abgestiegen) W.abenteuer.abgestiegen(h);
    } else {
      klang("pfiff"); W.ausDemStall(h); h.strick = false; h.aufsteigen = 0.001;
    }
  };

  function tickReiter(h, dt) {
    h.zauberT = max(0, h.zauberT - dt); h.schuss = max(0, h.schuss - dt); h.glut = max(0, h.glut - dt * 1.4); h.leucht = max(0, (h.leucht || 0) - dt);
    h.hornZ = misch(h.hornZ, h.horn, 1 - exp(-dt * 4)); h.flZ = misch(h.flZ || 0, h.fluegel, 1 - exp(-dt * 4));
    const k = h.a;
    if (h.held !== undefined) h.klar = misch(h.klar, h.unsichtbar > W.zeit ? 0.34 : 1, 1 - exp(-dt * 5));
    if (h.funkelt > 0) { // hat Futterglitzer gefressen
      h.funkelt -= dt;
      if (h.stall !== 2 && Math.random() < dt * 34) P.wurf({ x: h.p.x + rnd(-90, 90), y: h.p.y + rnd(-10, 10), z: h.p.z + rnd(30, 190), vx: -h.p.vx * 0.15, vz: rnd(-20, 50), form: wahl(["~stern", "~funke", "~scheibe"]), f: wahl(wahl(R.BOGEN)), s: rnd(9, 22), dauer: 1, licht: 0.5 });
      if (h.stall !== 2 && h.p.tempo > 0.3 && Math.random() < dt * 12) W.spuren.push({ x: h.p.x + rnd(-24, 24), y: h.p.y + rnd(-8, 8), t: 0, d: 4, f: wahl(wahl(R.BOGEN)), a: 0.9, s: 24, glut: 0.3 });
    }
    if (h.imLoch) { for (const q of [h.p, h.m]) { q.vx = q.vy = 0; q.z = 0; q.tempo = 0; q.dirS += (q.dir - q.dirS) * 0.2; q.blinzel -= dt; if (q.blinzel < -0.13) q.blinzel = rnd(1, 3); } return; }
    if (h.gefangen) { const q = h.p; q.vx *= 0.9; q.vy *= 0.9; q.z = misch(q.z, 46 + sin(W.zeit * 2) * 10, 0.05); q.luft = misch(q.luft, 0.7, 0.1); q.tempo = 0; q.gang += dt * 3; q.blinzel -= dt; if (q.blinzel < -0.13) q.blinzel = 2; return; }
    const zu = W.zeit < W.sperre;
    let wx = zu ? 0 : h.taste.x, wy = zu ? 0 : h.taste.y;
    if (h.ki) [wx, wy] = h.ki(h, dt) || [0, 0];
    else if (hypot(wx, wy) > 0.12) h.ziel = null;
    else if (h.ziel) {
      const [dx, dy, d] = richtung(k, h.ziel.x, h.ziel.y, false, h.reitet && h.fluegel > 0.5);
      if (d < (h.ziel.r || 26)) { const z = h.ziel; h.ziel = null; if (z.dann) z.dann(); } else { const v = min(1, d / 90 + 0.25); wx = dx * v; wy = dy * v; h.ziel.t = (h.ziel.t || 0) + dt; if (h.ziel.t > 30) h.ziel = null; }
    }
    if (W.lenken && h.held !== undefined) [wx, wy] = W.lenken(h, wx, wy, dt);
    const eis = W.land.id === "eis" ? 1.5 : 9;
    let v = h.reitet ? h.tempoMax || 410 : h.busch > 0 ? 0 : h.ninja ? 345 : 270;
    if (h.klebt) v *= 0.45;
    if (h.eile > 0) { h.eile -= dt; v *= 1.35; if (Math.random() < dt * 30) P.wurf({ x: k.x - k.dir * 60, y: k.y, z: 40 + rnd(-30, 40) + k.z, vx: -k.vx * 0.2, f: wahl(R.KIND.regenbogen.farben), s: 26, dauer: 0.7 }); }
    if (h.reitet) {
      const kann = h.fluegel > 0.5;
      if (h.taste.sprung) h.taste.sprungT += dt; else h.taste.sprungT = 0;
      const hoch = kann && h.taste.sprung && h.taste.sprungT > 0.2;
      if (hoch && !k.fliegt) { k.fliegt = true; klang("fluegel"); }
      bewege(k, dt, wx, wy, k.fliegt ? v * 1.12 : v, { glatt: k.fliegt ? 5 : eis, fliegt: kann, hoch: hoch ? (h.mFlug ? 300 : 165) : h.hoch || 0 });
      if (hoch || (k.fliegt && k.ueberWasser)) { h.flT = (h.flT || 0) + dt; if (h.flT > 0.55) { h.flT = 0; klang("fluegel", { laut: 0.45 }); } }
      k.beuge = misch(k.beuge, h.beugt ? 1 : 0, 1 - exp(-dt * 6));
      if (k.tempo > 0.3 && k.z < 4) { h.hufT = (h.hufT || 0) + dt * (0.6 + k.tempo); if (h.hufT > 0.23) { h.hufT = 0; if (h.held !== undefined) klang("huf", { laut: 0.32 }); if (W.jahr === "winter" || W.land.lage(2, k.x, k.y) > 0) W.spuren.push({ x: k.x + rnd(-20, 20), y: k.y + rnd(-6, 6), t: 0, d: 3.5, f: "#8a6d4a", a: 0.16 }); } }
      h.m.x = k.x; h.m.y = k.y;
    } else {
      if (h.mFlug) { bewege(k, dt, wx, wy, 430, { glatt: 4.5, fliegt: true, hoch: h.taste.sprung ? 300 : h.hoch || 110 }); } else if (!(h.ninja === "dach" && W.abenteuer.dachTakt(h, dt, wx, wy))) bewege(k, dt, wx, wy, v, { glatt: 11, eile: 1.5, takt: 1.1 }); // über den Wolken fliegt auch, wer abgestiegen ist
      const p = h.p;
      const d = hypot(p.x - k.x, p.y - k.y);
      if (h.aufsteigen) {
        h.aufsteigen += dt;
        const [a, b] = richtung(p, k.x, k.y, false, h.fluegel > 0.5);
        bewege(p, dt, a, b, 520, { fliegt: h.fluegel > 0.5 });
        if (d < 74 || h.aufsteigen > 2.2) { W.sitzt(h); p.x = k.x; p.y = k.y; if (h.mFlug) { p.z = k.z; p.fliegt = true; } p.vq = 5; klang("auf"); P.stoss(p.x, p.y, 90, h.K.farben, 10, 150); }
      } else if (h.wartet || h.stall === 2) bewege(p, dt, 0, 0, 0, {}); else if (h.stall === 1) { // trabt allein zum Stall
        const o = R.ORTE.stall, [a, b, e] = richtung(p, o.x, o.y, false, h.fluegel > 0.5);
        h.heimT = (h.heimT || 0) + dt;
        bewege(p, dt, a, b, 400, { fliegt: h.fluegel > 0.5 });
        if (e < 54 || h.heimT > 18 || (h.heimT > 2 && !R.B.sicht(p.x, p.y - 90, 180))) { h.stall = 2; h.heimT = 0; if (R.B.sicht(p.x, p.y, 200)) { klang("tuer"); P.stoss(p.x, p.y, 60, GOLD, 10, 140); } }
      } else if (h.strick) { // am Führstrick: dicht dabei, mit der Nase zur Hand
        if (d > 128) { const [a, b] = richtung(p, k.x, k.y, false, h.fluegel > 0.5), g = min(1, (d - 112) / 70); bewege(p, dt, a * g, b * g, d > 300 ? 520 : 400, { fliegt: h.fluegel > 0.5 }); } else { bewege(p, dt, 0, 0, 0, { fliegt: h.fluegel > 0.5 }); if (abs(k.x - p.x) > 24) p.dir = k.x > p.x ? 1 : -1; }
      } else if (d > 240) { const [a, b] = richtung(p, k.x, k.y, false, h.fluegel > 0.5); bewege(p, dt, a * min(1, (d - 200) / 120), b * min(1, (d - 200) / 120), 380, { fliegt: h.fluegel > 0.5 }); } else bewege(p, dt, 0, 0, 0, { fliegt: h.fluegel > 0.5 });
    }
    if (h.traegt) { const t = h.traegt; t.zx = misch(t.zx, k.x + k.dir * 70, 1 - exp(-dt * 7)); t.zy = misch(t.zy, k.y + 6, 1 - exp(-dt * 7)); t.hz = misch(t.hz, 120 + sin(W.zeit * 3) * 8 + k.z, 1 - exp(-dt * 7)); if (Math.random() < dt * 14) P.wurf({ x: t.zx + rnd(-30, 30), y: t.zy, z: t.hz + rnd(-10, 50), vz: 30, f: "#c79bff", s: 15, dauer: 0.6 }); }
  }

  /* Der Führstrick von der Hand zum Halfter: Er hängt durch, solange das Einhorn nahe ist */
  function maleStrick(B, h) {
    const m = h.m, p = h.p, q = B.mass("steh-1"), g = S * (h.gross || 1);
    const s = p.x + 70 * p.dirS > m.x ? 1 : -1;
    const x1 = m.x + s * q.w * 0.26 * S * 0.76, y1 = m.y - m.z - q.h * 0.46 * S * 0.76, x2 = p.x + 358 * g * p.dirS, y2 = p.y - p.z - 540 * g;
    const d = hypot(x2 - x1, y2 - y1), tief = klemm(70 - d * 0.28, 6, 46), pt = [];
    if (d > 330) return;
    for (let i = 0; i <= 10; i++) { const u = i / 10; pt.push(misch(x1, x2, u), misch(y1, y2, u) + sin(u * PI) * tief); }
    B.norm(); R.strick(B, pt, 6.5);
    B.ton("#ffd34e"); B.bild("~scheibe", x1, y1, 9, 0.5, 0.5); B.norm();
  }
  function maleReiter(B, h, nur) {
    const l = h.held !== undefined || !h.look ? aussehen(h) : h.look;
    if (h.held === undefined) h.look = l;
    const p = h.p;
    const r = h.reitet && !h.ohne ? l.m : null;
    B.norm();
    if (h.stall === 2 && !h.reitet) { maleKind(B, h, l); return; } // das Einhorn steht im Stall
    if (h.klar < 0.03) return;
    const matt = h.klar < 0.99;
    if (matt) B.deck(h.klar);
    if (l.strick) l.strick = h.strick ? 2 : 1;
    if (h.entzaubert) B.grau(0.75);
    R.einhorn(B, l, p.x, p.y, p.z, S * (h.gross || 1), { dir: p.dirS, gang: p.gang, tempo: p.tempo, luft: p.luft, flug: p.flug, schlag: p.schlag, horn: h.hornZ, fluegel: h.flZ, zeit: W.zeit + p.phase, blinzel: p.blinzel < 0, beuge: p.beuge, quetsch: p.quetsch * 0.5, reiterin: r, hornlicht: nur ? 0 : max(h.glut, W.dunkel * 0.5) * h.hornZ, fesseln: h.fesseln });
    if (!h.reitet && !h.ohne) { maleKind(B, h, l); if (h.strick && !h.aufsteigen) maleStrick(B, h); }
    if (matt) B.deck(1);
  }
  function maleKind(B, h, l) {
    const m = h.m;
    if (h.dach) return; // der Ninja auf dem Dach kommt für sich, vor seinem Haus
    if (h.ninja) { W.abenteuer.maleNinja(B, h); return; }
    if (h.mFlug) { const s = 0.62 + 0.38 * abs(sin(W.zeit * 9)); for (const [x, a] of [[-26, 0.9], [-4, 1]]) { B.ton(null, a); B.bild("falter", m.x + x * m.dirS, m.y - m.z - 96, 168, 0.5, 0.5, -m.dirS * s, -0.25 * m.dirS); } B.norm(); } // Flügel aus Papier
    R.maedchen(B, l.m, m.x, m.y, m.z, S, { dir: m.dirS, gang: m.gang, tempo: m.tempo, zeit: W.zeit + m.phase, quetsch: m.quetsch * 0.5, waffe: h.held !== undefined && R.stand.waffe && !h.strick ? R.stand.waffe : null, schwung: h.schwung || 0 });
  }

  /* ---------------------------------------------------------------- *
   *  Glitzer und andere Fundsachen
   * ---------------------------------------------------------------- */
  W.streue = (x, y, zahl, o = {}) => { for (let i = 0; i < zahl; i++) { const w = rnd(0, 6.28); W.funkel.push({ x, y, z: 30, vx: cos(w) * rnd(60, 200), vy: sin(w) * rnd(40, 130), vz: rnd(200, 380), art: "glitzer", wert: 1, t: 0, f: wahl(GOLD), ...o }); } };
  function tickFunkel(dt) {
    for (let i = W.funkel.length - 1; i >= 0; i--) {
      const f = W.funkel[i];
      f.t += dt;
      if (f.vz !== undefined && !f.ruht) {
        f.vz -= 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        if (f.z <= 10) { f.z = 10; if (abs(f.vz) < 70) f.ruht = true; f.vz *= -0.45; f.vx *= 0.55; f.vy *= 0.55; }
      }
      if (f.t < 0.35) continue;
      for (const h of W.helden) {
        const k = h.a;
        const d = hypot(k.x - f.x, (k.y - f.y) * 1.2);
        const zug = f.art === "glitzer" ? 150 : 90;
        if (d < zug && (f.z < 60 || true)) { f.x += (k.x - f.x) * min(1, dt * 9); f.y += (k.y - f.y) * min(1, dt * 9); f.z += (k.z + 60 - f.z) * min(1, dt * 9); }
        if (d < 44) {
          W.funkel.splice(i, 1);
          if (f.nimm) f.nimm(h); else { R.verdiene(f.wert || 1, k.x, k.y - k.z - 120); klang("glitzer"); }
          P.stoss(f.x, f.y, f.z, [f.f || "#ffd76a", "#fff6d8"], 5, 100, "~funke", 14);
          if (f.fest !== undefined) W.leereStellen.push({ t: W.zeit + rnd(40, 80), x: f.fx, y: f.fy });
          break;
        }
      }
    }
    for (let i = W.leereStellen.length - 1; i >= 0; i--) { const l = W.leereStellen[i]; if (W.zeit > l.t && !W.helden.some((h) => hypot(h.a.x - l.x, h.a.y - l.y) < 700)) { W.leereStellen.splice(i, 1); legGlitzer(l.x, l.y); } }
  }
  W.leereStellen = [];
  const legGlitzer = (x, y) => W.funkel.push({ x, y, z: 26, fx: x, fy: y, fest: 1, ruht: true, art: "glitzer", wert: 1, t: 1, f: wahl(GOLD) });

  /* ---------------------------------------------------------------- *
   *  Magie
   * ---------------------------------------------------------------- */
  const zauberKlang = { regenbogen: "z-regenbogen", gewitter: "z-gewitter", eis: "z-eis", pflanzen: "z-pflanzen", wasser: "z-wasser" };
  function zauberBild(magie, x1, y1, z1, x2, y2, z2, treffer) {
    const K = R.KIND[magie];
    const d = hypot(x2 - x1, y2 - y1);
    const e = { t: 0, dauer: 1.1, y: max(y1, y2) + 30, magie, x: x2, ytief: y2, getroffen: false, treffT: 0.34 };
    const n = 18;
    const saat = Math.random() * 9;
    e.tick = (dt) => {
      if (!e.getroffen && e.t > e.treffT) { e.getroffen = true; if (treffer) treffer(); P.stoss(x2, y2, z2, K.farben, 16, 240); W.ringe.push({ x: x2, y: y2, t: 0, d: 0.6, r: 150, f: K.farbe }); }
      if (magie === "eis" && Math.random() < dt * 60) { const a = min(1, e.t / 0.34); P.wurf({ x: misch(x1, x2, a) + rnd(-30, 30), y: misch(y1, y2, a), z: rnd(20, 120), vz: -30, form: "~flocke", f: wahl(K.farben), s: rnd(14, 30), vd: 3, dauer: 0.8, licht: 0.4 }); }
      if (magie === "wasser" && Math.random() < dt * 70) { const a = min(1, e.t / 0.4); P.wurf({ x: misch(x1, x2, a) + rnd(-30, 30), y: misch(y1, y2, a), z: rnd(10, 60), vx: rnd(-60, 60), vz: rnd(80, 220), g: 500, form: "~tropfen", f: wahl(K.farben), s: rnd(10, 20), dauer: 0.7, licht: 0.25 }); }
      if (magie === "pflanzen" && Math.random() < dt * 40) { const a = min(1, e.t / 0.34); P.wurf({ x: misch(x1, x2, a) + rnd(-30, 30), y: misch(y1, y2, a), z: rnd(10, 60), vz: 60, form: wahl(["~blatt", "~bluete"]), f: wahl(K.farben), s: rnd(14, 24), vd: 3, dauer: 0.9, licht: 0 }); }
      if (magie === "regenbogen" && Math.random() < dt * 50) { const a = min(1, e.t / 0.34); P.wurf({ x: misch(x1, x2, a), y: misch(y1, y2, a), z: misch(z1, z2, a) + sin(a * PI) * (90 + d * 0.16), vx: rnd(-40, 40), vz: -40, f: wahl(K.farben), s: rnd(14, 28), dauer: 0.8 }); }
    };
    e.malen = (B) => {
      const t = e.t;
      const aus = klemm((1.05 - t) / 0.4, 0, 1);
      if (magie === "regenbogen") {
        const a = klemm((t - 0.42) / 0.55, 0, 1), b = klemm(t / 0.34, 0, 1);
        const pt = [];
        for (let i = 0; i <= n; i++) { const u = a + (b - a) * (i / n); pt.push(misch(x1, x2, u), misch(y1 - z1, y2 - z2, u) - sin(u * PI) * (90 + d * 0.16)); }
        if (b > a + 0.01) { B.ton(null, 0.95, 0.15); B.band(pt, 52, "~bogen", 0, 6); }
      } else if (magie === "gewitter") {
        const g = min(1, t / 0.2) * aus;
        B.ton("#4c3f73", g * 0.96); B.bild("~wolke", x2, y2 - z2 - 150, 120 * g, 0.5, 0.5);
        B.ton("#6d5aa0", g); B.bild("~wolke", x2 + 24, y2 - z2 - 172, 84 * g, 0.5, 0.5);
        if (t > 0.26 && t < 0.72 && (t * 20) % 2 < 1.5) {
          const pt = [];
          for (let i = 0; i <= 8; i++) pt.push(x2 + (i && i < 8 ? sin(i * 7.3 + floor(t * 14) * 3 + saat) * 26 : 0), y2 - z2 - 130 + (z2 + 130) * (i / 8));
          B.ton("#ffe15a", 0.9, 0.7); B.band(pt, 26); B.ton("#ffffff", 1, 0.4); B.band(pt, 9);
        }
      } else if (magie === "eis") {
        const m = max(3, min(8, floor(d / 60)));
        for (let i = 1; i <= m; i++) { const u = i / m; const s = klemm((t - u * 0.28) / 0.16, 0, 1) * klemm((1.02 - t) / 0.24, 0, 1); if (s > 0.02) { B.norm(); B.bild("eiskristall", misch(x1, x2, u) + sin(i * 5 + saat) * 16, misch(y1, y2, u) + 6, (56 + 62 * u) * (1 + sin(s * PI) * 0.2), 0.5, 0.94, i % 2 ? 1 : -1, 0, s); } }
      } else if (magie === "pflanzen") {
        const b = klemm(t / 0.34, 0, 1), a = klemm((t - 0.7) / 0.35, 0, 1);
        const qx = -(y2 - y1) / (d || 1), qy = (x2 - x1) / (d || 1);
        for (const s of [1, -1]) { const pt = []; for (let i = 0; i <= n; i++) { const u = a + (b - a) * (i / n); const w = sin(u * d * 0.035 + saat) * 26 * s * sin(u * PI); pt.push(misch(x1, x2, u) + qx * w, misch(y1, y2, u) + qy * w - 6); } if (b > a + 0.01) { B.ton(null); B.band(pt, 30, "~ranke", 70, 5); } }
        if (t > 0.3) for (let i = 0; i < 5; i++) { const s = klemm((t - 0.3 - i * 0.05) / 0.15, 0, 1) * aus; const w = (i / 5) * 6.28; B.ton(K.farben[2 + (i % 2)], 1); B.bild(i % 2 ? "~bluete" : "~margrite", x2 + cos(w) * 60, y2 - 20 + sin(w) * 26 - z2 * 0.5, 50 * s, 0.5, 0.5, 1, w); }
      } else {
        const b = klemm(t / 0.42, 0, 1);
        for (let i = 2; i >= 0; i--) { const u = klemm(b * 1.15 - i * 0.16, 0, 1); const s = sin(klemm(u, 0.06, 1) * PI * 0.5) * aus; if (s > 0.02) { B.ton(K.farben[2 - i], 0.96); B.bild("~welle", misch(x1, x2, u), misch(y1, y2, u) + 14 - i * 9, (118 + 30 * u - i * 16) * s, 0.5, 0.94, x2 >= x1 ? 1 : -1, sin(t * 9 + i) * 0.05); } }
        if (t > 0.36) { const q = klemm((t - 0.36) / 0.3, 0, 1); B.ton(K.farben[1], 1 - q); B.bild("~ring", x2, y2, 60 + 170 * q, 0.5, 0.5, 1, 0, 0.45); }
      }
    };
    e.licht = (B) => { const u = klemm(e.t / 0.34, 0, 1); B.schein(misch(x1, x2, u), misch(y1, y2, u) - 60, 260 * klemm((1.1 - e.t) / 0.5, 0, 1), K.farbe, 0.9); };
    W.effekte.push(e);
    klang(zauberKlang[magie]);
    return e;
  }
  W.zauberBild = zauberBild;

  /* Alles, worauf Magie wirkt: Böse, verwunschene Häuser, Käfige … */
  function zielListe() {
    const a = [];
    for (const f of W.feinde) if (f.leben > 0) a.push(f);
    for (const s of W.sachen) if (s.magie && !s.fertig) a.push(s);
    for (const d of W.land.dinge) if (d.finster && d.r > 80 && !d.befreit && !(d.tuer && d.zu && d.zu())) a.push(d); // eine Burg mit Tür betritt man
    for (const h of [...W.helden, ...W.freunde]) if (h.klebt && !a.includes(h.klebt)) a.push(h.klebt);
    return a;
  }
  W.zielListe = zielListe;
  function besteZiel(h, reich = 560) {
    const k = h.a;
    let b = null, bw = 1e9;
    for (const z of zielListe()) {
      const dx = z.x - k.x, dy = z.y - k.y;
      const d = hypot(dx, dy);
      if (d > reich + (z.r || 0)) continue;
      const w = d * (dx * k.dir < -40 ? 1.35 : 1) - (z.vorrang || 0);
      if (w < bw) { bw = w; b = z; }
    }
    return b;
  }
  W.besteZiel = besteZiel;
  W.zaubere = (h, z) => {
    if (W.land.art.zaeh && !h.imLoch && !h.gefangen) return W.abenteuer.grasWurf(h, z); // im Grasland fliegen immer die Messer
    if (h.zauberT > 0) return false;
    if (h.ninja && !h.imLoch && !h.gefangen && W.abenteuer.ninjaWurf) return W.abenteuer.ninjaWurf(h, z);
    if (h.pferd && W.abenteuer.sternTipp) W.abenteuer.sternTipp(h); // zum Zaubern wird es wieder ein Einhorn
    if (h.gefangen || h.entzaubert) { klang("stumpf"); h.zauberT = 0.5; if (W.abenteuer && W.abenteuer.stumm) W.abenteuer.stumm(h); return false; }
    if (!h.reitet && h.held !== undefined && R.stand.waffe && !h.imLoch) return W.waffe(h, z);
    h.zauberT = 0.62;
    h.glut = 1;
    const k = h.reitet ? h.a : h.p;
    const mag = magieVon(h);
    h.leucht = 7; // jeder Zauber macht eine Weile hell
    if (h.imLoch) { if (W.abenteuer && W.abenteuer.lochZauber) W.abenteuer.lochZauber(h, mag); return true; }
    z = z || besteZiel(h);
    const x1 = k.x + k.dir * 78, y1 = k.y, z1 = k.z + 176;
    if (z) {
      if (abs(z.x - k.x) > 20) k.dir = z.x > k.x ? 1 : -1;
      zauberBild(mag, k.x + k.dir * 78, y1, z1, z.x, z.y, (z.z || 0) + (z.mitte || (z.h || 80) * 0.45), () => treffe(z, mag, h));
    } else {
      const l = W.land;
      const wx = k.x + k.dir * 300, wy = k.y - 10;
      let ort = null;
      for (let r = 60; r < 360 && !ort; r += 40) for (const [a, b] of [[k.dir, 0], [k.dir * 0.7, 0.7], [k.dir * 0.7, -0.7], [0, 1], [0, -1]]) if (l.lage(1, k.x + a * r, k.y + b * r) > 34) { ort = [k.x + a * r, k.y + b * r]; break; }
      if (ort) zauberBild(mag, x1, y1, z1, ort[0], ort[1], 0, () => strudel(ort[0], ort[1], h));
      else zauberBild(mag, x1, y1, z1, wx, wy, 20, () => { bluehe(wx, wy, mag); if (W.land.befreie && W.land.befreie(wx, wy, 250)) R.B.maskeNeu(); if (W.abenteuer && W.abenteuer.leerZauber) W.abenteuer.leerZauber(h, wx, wy); });
      if (l.befreie && l.befreie(k.x + k.dir * 150, k.y, 190)) R.B.maskeNeu();
    }
    return true;
  };
  function strudel(x, y, h) { // Wettermagie: ein Strudel im Wasser, der Glitzer heraufholt
    const e = { t: 0, dauer: 3.4, y: y - 400, boden: true, tick: () => { if (!e.w && e.t > 0.9) { e.w = 1; if (W.zeit > (W.strudelT || 0)) { W.strudelT = W.zeit + 6; const k = h.a; for (let i = 0; i < 3; i++) W.funkel.push({ x, y, z: 20, vx: (k.x - x) * rnd(0.7, 1), vy: (k.y - y) * rnd(0.7, 1), vz: rnd(420, 520), art: "glitzer", wert: 1, t: -0.4, f: wahl(GOLD) }); } } } };
    e.malen = (B) => { const s = klemm(e.t / 0.5, 0, 1) * klemm((3.4 - e.t) / 0.7, 0, 1); for (let i = 0; i < 5; i++) { const r = (150 - i * 27) * s; B.ton(["#d9fbff", "#8fe0ee", "#4fb9d8", "#2f8fc0", "#1c5f94"][i]); B.merk(); B.schieb(x, y); B.gross(1, 0.5); B.dreh(e.t * (2 + i * 0.7) + i); B.bild("~scheibe", 0, 0, r * 1.3, 0.5 + 0.03 * i, 0.5); B.ton("#ffffff", 0.7); B.bild("~ring", 0, 0, r * 1.2, 0.54, 0.5); B.zurueck(); } };
    W.effekte.push(e); klang("strudel");
  }
  function bluehe(x, y, magie) { const K = R.KIND[magie]; for (let i = 0; i < 7; i++) W.spuren.push({ x: x + rnd(-90, 90), y: y + rnd(-46, 46), t: -i * 0.05, d: 9, blume: wahl(["~bluete", "~margrite"]), f: wahl(K.farben), a: 1, s: rnd(20, 36), w: rnd(0, 6) }); }
  W.bluehe = bluehe;

  /* kraft: Magie 1 · bei harten Bösen zählen Messer 1.2 und Schwert 2 (von 6): also 6-, 5- oder 3-mal treffen */
  function treffe(z, magie, h, kraft = 1) {
    if (z.treff) { z.treff(magie, h); return; }
    if (z.finster) { trefferHaus(z, magie, h); return; }
    if (z.leben === undefined || z.leben <= 0) return;
    if (z.nur && !z.nur.includes(magie)) return;
    if (z.starr) kraft = 99; // vom Pokal erstarrt: ein einziger Treffer genügt
    z.leben -= kraft; z.blitz = 1; z.vq = 6; z.lahm = z.hart ? 0.45 : 0.7;
    if (z.leben < 0.01) z.leben = 0;
    if (z.getroffen) z.getroffen(h);
    const d = hypot(z.x - h.a.x, z.y - h.a.y) || 1;
    if (!z.fest) { z.vx += ((z.x - h.a.x) / d) * 260; z.vy += ((z.y - h.a.y) / d) * 180; }
    klang("treffer"); if (z.hart && z.leben > 0) klang("knurr", { laut: 0.6 });
    if (z.leben <= 0) verpuffe(z);
  }
  W.treffe = treffe;
  function verpuffe(f) {
    f.tot = true;
    const farben = f.farben || ["#b28bff", "#ffd76a", "#ff9ecb", "#9fe6ff"];
    P.stoss(f.x, f.y, (f.z || 0) + f.h * 0.4, farben, 34, 330, ["~funke", "~stern"], 26);
    P.konfetti(f.x, f.y, (f.z || 0) + 40, farben, 16);
    W.ringe.push({ x: f.x, y: f.y, t: 0, d: 0.7, r: 190, f: "#fff2c0" });
    klang("puff");
    if (!f.leer) W.streue(f.x, f.y, f.beute || 3);
    if (FEINDE[f.art] && FEINDE[f.art].nett && !f.faellt) nettGemacht(f, FEINDE[f.art].nett);
    if (f.klebtAn) { f.klebtAn.klebt = null; f.klebtAn = null; }
    if (f.ende) f.ende(f);
  }
  /* Die Magie macht Böse wieder nett: Was darunter steckte, hüpft fröhlich davon */
  function nettGemacht(f, [art, hoch]) {
    const h = naechsterHeld(f); const weg = h && h.a.x > f.x ? -1 : 1;
    W.ringe.push({ x: f.x, y: f.y, t: 0, d: 0.9, r: 260, f: "#ff9ecb" });
    const e = { t: 0, dauer: 4.2, x: f.x, y: f.y, boden: false, tick: (dt) => { if (e.t > 1.1) { e.x += weg * 190 * dt; e.y -= 22 * dt; } if (Math.random() < dt * 5) P.wurf({ x: e.x + rnd(-30, 30), y: e.y, z: hoch * 0.8, vz: 70, form: "~herz", f: "#ff7fa8", s: rnd(16, 28), dauer: 1, licht: 0 }); } };
    e.malen = (B) => { const g = klemm(e.t * 3, 0, 1) * klemm((4.2 - e.t) * 1.6, 0.01, 1); const hue = abs(sin(e.t * 7)) * (e.t > 1.1 ? 30 : 16); B.norm(); if (e.t < 0.5) B.blitz("#ffffff", 1 - e.t * 2); B.bild(art, e.x, e.y - hue, hoch * g, 0.5, 0.98, e.t > 1.1 ? -weg : weg, sin(e.t * 8) * 0.06); };
    W.effekte.push(e);
  }
  function trefferHaus(d, magie, h) {
    if (d.zu && d.zu()) { klang("stumpf"); return; }
    d.treffer = (d.treffer || 0) + 1; d.vq = 5; d.blitz = 1; klang("treffer");
    W.ruettel = max(W.ruettel, 5);
    const n = d.braucht || 3;
    if (d.treffer < n) { P.stoss(d.x, d.y, d.h * 0.5, R.KIND[magie].farben, 16, 230); return; }
    d.befreit = true; d.auf = 0; d.va = 0; d.finster = 0; d.art = d.hell; d.h *= d.hell === "h-hof" ? 1 : 1.12;
    klang("wandel"); P.konfetti(d.x, d.y, 160, R.KIND[magie].farben, 40); P.stoss(d.x, d.y, 160, GOLD, 40, 420, "~funke", 30);
    if (!d.leer) W.streue(d.x, d.y + 70, 5);
    d.licht = "#ffcf8a"; d.wachs = 0.01; // der Farbkreis wächst im Takt
    if (W.abenteuer && W.abenteuer.hausFrei) W.abenteuer.hausFrei(d, h);
  }
  const HELLES = { kristall: "#c79bff", laternenbaum: "#ffd98a", sternbaum: "#a9b4ff", "pilz-blau": "#7fd8ff", "pilz-gelb": "#ffd76a", "i-brunnen": "#9fe6ff" }; // was nach der Befreiung selber leuchtet
  function tickHaeuser(dt) {
    let neu = false;
    for (const d of W.land.dinge) {
      if (d.blitz) d.blitz = max(0, d.blitz - dt * 4);
      if (d.wachs && d.wachs < 1) { d.wachs = min(1, d.wachs + dt * 0.9); if (W.land.befreie) neu = W.land.befreie(d.x, d.y + 60, 90 + 520 * (1 - (1 - d.wachs) ** 2)) || neu; }
      if ((d.finster || d.farblos) && d.r <= 80 && !d.befreit && W.land.frei(d.x, d.y) > 0.5) { d.befreit = true; d.finster = 0; if (d.hell) { d.art = d.hell; if (d.licht || HELLES[d.hell]) d.licht = HELLES[d.hell] || null; } d.auf = 0.35; d.va = 0; P.stoss(d.x, d.y, d.h * 0.5, GOLD, 6, 120); }
    }
    if (neu) R.B.maskeNeu();
  }

  /* ---- Waffen aus der Energie des Pokals (nur zu Fuss) ---- */
  W.waffe = (h, z) => {
    if (h.schuss > 0) return false;
    const k = h.m;
    const dir = k.dir;
    if (R.stand.waffe === "schwert") {
      h.schuss = 0.8; h.schwungT = 0.35; klang("schwert");
      const l = W.land;
      const r = { x: k.x + dir * 70, y: k.y, dir, t: 0, d: 4.5, len: 0, zack: Array.from({ length: 12 }, () => rnd(-1, 1)) };
      const e = { t: 0, dauer: 4.5, boden: true, y: 0, tick: (dt) => {
        r.len = min(430, r.len + dt * 1300);
        if (e.t < 0.4) { W.ruettel = max(W.ruettel, 4); P.wurf({ x: r.x + dir * r.len, y: r.y, z: 6, vx: rnd(-80, 80), vz: rnd(120, 260), g: 600, form: "~schnitz", f: wahl(["#a7835c", "#7fb765", "#ffd76a"]), s: rnd(12, 24), vd: 6, dauer: 0.8, licht: 0 }); }
        if (e.t < 3.6) for (const f of W.feinde) if (!f.faellt && f.leben > 0 && !(f.z > 40) && !f.fest && (f.x - r.x) * dir > -20 && (f.x - r.x) * dir < r.len && abs(f.y - r.y) < 52) { if (f.hart) { if (!e.traf) { e.traf = 1; treffe(f, h.kind, h, 2); f.z = 1; f.vz = 320; } } else { f.faellt = 0.01; klang("fall"); } }
        if (e.t < 0.4) l.umgebung(r.x + dir * r.len, r.y, 60, (d) => { if (d.finster && d.r > 80 && !d.befreit && !e.haus) { e.haus = true; trefferHaus(d, h.kind, h); } });
      } };
      e.malen = (B) => { const zu = klemm((4.5 - e.t) / 0.5, 0, 1); const pt = []; const m = 11; for (let i = 0; i <= m; i++) pt.push(r.x + dir * r.len * (i / m), r.y + r.zack[i] * 9); B.ton("#ffd76a", zu * 0.9, 0.4); B.band(pt, 74 * zu, "~weiss", 0, 4); B.ton("#5b4632", 1); B.band(pt, 60 * zu, "~weiss", 0, 4); B.ton("#1c1028", 1); B.band(pt, 42 * zu, "~weiss", 0, 4); };
      W.effekte.push(e);
    } else {
      h.schuss = 0.42; h.schwungT = 0.3; klang("wurf");
      let zx = dir, zy = 0;
      const ziel = z || besteZiel(h, 620) || naherBaum(k, dir);
      if (ziel) { const a = ziel.x - k.x, b = ziel.y - k.y, l = hypot(a, b) || 1; zx = a / l; zy = b / l; k.dir = zx >= 0 ? 1 : -1; }
      const e = { t: 0, dauer: 1.1, x: k.x, y: k.y, tick: (dt) => {
        e.x += zx * 780 * dt; e.y += zy * 780 * dt;
        P.wurf({ x: e.x, y: e.y, z: 60, f: "#cfe8ff", s: 14, dauer: 0.35 });
        for (const f of zielListe()) if (hypot(f.x - e.x, (f.y - e.y) * 1.2) < (f.r || 40) + 26) { e.t = 9; treffe(f, h.kind, h, f.hart ? 1.2 : 1); return; }
        W.land.umgebung(e.x, e.y, 60, (d) => { if (e.t < 5 && d.baum && !d.faellt && hypot(d.x - e.x, (d.y - e.y) * 1.4) < d.r + 24) { e.t = 9; d.faellt = 0.01; d.fallDir = zx >= 0 ? 1 : -1; klang("baum"); } });
      }, malen: (B) => { B.norm(); B.bild("messer", e.x, e.y - 62, 58, 0.5, 0.5, zx >= 0 ? 1 : -1, e.t * 16); } };
      W.effekte.push(e);
    }
    return true;
  };
  function naherBaum(k, dir) { let b = null, bd = 420; W.land.umgebung(k.x + dir * 160, k.y, 260, (d) => { if (d.baum && !d.faellt && (d.x - k.x) * dir > 0) { const e = hypot(d.x - k.x, (d.y - k.y) * 1.6); if (e < bd) { bd = e; b = d; } } }); return b; }
  function tickFallend(dt) {
    for (const d of W.land.dinge) if (d.faellt) {
      const alt = d.faellt;
      d.faellt = min(1, d.faellt + dt * (0.7 + d.faellt * 3));
      if (d.faellt >= 1 && alt < 1) { W.ruettel = max(W.ruettel, 9); klang("bumm"); P.stoss(d.x + d.fallDir * d.h * 0.6, d.y, 20, ["#8dc26d", "#5f9f52", "#ffd76a"], 20, 200, "~blatt", 24); for (const f of W.feinde) if (f.leben > 0 && !(f.z > 60) && abs(f.y - d.y) < 60 && (f.x - d.x) * d.fallDir > -20 && (f.x - d.x) * d.fallDir < d.h) { if (f.hart) treffe(f, "pflanzen", W.helden[0], 2); else { f.leben = 0; verpuffe(f); } } d.liegt = W.zeit; }
      if (d.liegt && W.zeit - d.liegt > 7) { d.faellt = 0; d.liegt = 0; d.auf = 0; d.va = 0; } // der Baum klappt wieder auf
    }
  }

  /* ---- Aufheben mit der Spirale ---- */
  W.nahHeb = (h) => { // steht man bei der Kuh, gibt es Milch – und nicht den Apfel, der daneben liegt
    const d = W.nahDing(h), kuh = W.abenteuer.nahKuh ? W.abenteuer.nahKuh(h) : null;
    return kuh && (!d || hypot(kuh.x - h.a.x, kuh.y - h.a.y) < hypot(d.x - h.a.x, d.y - h.a.y) + 90) ? kuh : d;
  };
  W.nahDing = (h) => { let b = null, bd = 130; const k = h.a; W.land.umgebung(k.x, k.y, 150, (d) => { if (d.heb && !d.getragen && !d.weg) { const e = hypot(d.x - k.x, d.y - k.y); if (e < bd) { bd = e; b = d; } } }); return b; };
  W.hebe = (h) => {
    if (h.traegt) { const d = h.traegt; h.traegt = null; d.getragen = false; W.land.versetze(d, d.zx, d.zy); d.faellZ = d.hz; d.fz = 0; klang("ab"); if (W.abenteuer && W.abenteuer.abgelegt) W.abenteuer.abgelegt(d, h); return true; }
    let d = W.nahHeb(h);
    if (d && d.milch) d = W.abenteuer.melken(h, d); // die Kuh gibt Milch, die Kanne schwebt gleich mit
    if (!d) return false;
    d.getragen = true; d.zx = d.x; d.zy = d.y; d.hz = 0; h.traegt = d; klang("spirale"); P.stoss(d.x, d.y, 30, ["#c79bff", "#fff"], 12, 120);
    return true;
  };

  /* ---------------------------------------------------------------- *
   *  Böse
   * ---------------------------------------------------------------- */
  const FEINDE = {
    // bild: so gruselig sehen sie aus · nett: was nach dem Zauber übrig bleibt
    ritter: { h: 158, leben: 1, v: 118, r: 32, beute: 3, bild: "ritter-b", nett: ["ritter", 120] }, reiter: { h: 210, leben: 2, v: 205, r: 46, beute: 5, bild: "reiter-b", nett: ["reiter", 160] },
    troll: { h: 250, leben: 3, v: 84, r: 58, beute: 8, bild: "troll-b", nett: ["troll", 190] }, oger: { h: 262, leben: 4, v: 78, r: 60, beute: 8, bild: "oger-b", nett: ["oger", 195] },
    ork: { h: 222, leben: 3, v: 112, r: 50, beute: 7, bild: "ork", nett: ["kuh", 125] }, kobold: { h: 134, leben: 1, v: 190, r: 28, beute: 3, bild: "kobold", nett: ["hase", 70] },
    raeuber: { h: 212, leben: 6, v: 128, r: 40, beute: 14, bild: "raeuber", nett: ["frosch", 86], hart: 1 }, raeuberin: { h: 212, leben: 6, v: 140, r: 40, beute: 14, bild: "raeuberin", nett: ["frosch", 86], hart: 1 },
    gommeli: { h: 92, leben: 1, v: 125, r: 28, beute: 3, farben: ["#ff7fb0", "#ffb3d1", "#fff"] }, flieger: { h: 142, leben: 2, v: 245, r: 38, beute: 5, z: 130, bild: "flieger-b", nett: ["falter", 60] }, sauger: { h: 138, leben: 3, v: 130, r: 42, beute: 8, z: 130, bild: "sauger-b", nett: ["falter", 70] },
    koenig: { h: 225, leben: 5, v: 40, r: 50, beute: 15, fest: 1 }, koenigin: { h: 235, leben: 4, v: 60, r: 46, beute: 15, fest: 1 },
  };
  W.feind = (art, x, y, o = {}) => { const v = FEINDE[art]; const f = koerper(x, y, { art, bild: v.bild || art, hart: v.hart, h: v.h, leben: v.leben, voll: o.leben || v.leben, v: v.v, r: v.r, beute: v.beute, farben: v.farben, z: v.z || 0, schweb: v.z || 0, fest: v.fest, mitte: v.h * 0.5, da: 0, dir: -1, dirS: -1, schlagT: 1, ...o }); W.feinde.push(f); P.stoss(x, y, f.z + 40, ["#6b4a9a", "#2c1c40", "#b28bff"], 14, 180); if (v.bild && !o.leise) klang("knurr"); return f; };
  function tickFeind(f, dt) {
    f.da = min(1, f.da + dt * 2.2); f.blitz = max(0, (f.blitz || 0) - dt * 4); f.lahm = max(0, (f.lahm || 0) - dt);
    if (f.faellt) { f.faellt += dt; f.z = -f.faellt * f.faellt * 500; if (f.faellt > 0.7) { f.leben = 0; f.z = 0; verpuffe(f); } return; }
    if (f.klebtAn) { const p = f.klebtAn.p; f.x = p.x - p.dir * 20; f.y = p.y + 3; f.z = p.z + 84 + sin(W.zeit * 7) * 4; f.dirS = p.dirS; return; }
    if ((W.starrBis || 0) > W.zeit && f.da >= 1) { // der Pokal leuchtet am Himmel: Kein Böser kann sich rühren
      if (!f.starr) { f.starr = W.zeit + 0.001; P.stoss(f.x, f.y, f.z + f.h * 0.5, ["#dff3ff", "#ffe28a", "#ffffff"], 14, 190); }
      f.vx = f.vy = 0; f.tempo = 0; f.schlagT = 1; f.hieb = 0; if (!f.schweb) f.z = 0;
      if (Math.random() < dt * 5) P.wurf({ x: f.x + rnd(-f.r, f.r), y: f.y + 4, z: f.z + rnd(10, f.h), vz: 20, form: "~stern", f: wahl(["#dff3ff", "#ffe28a"]), s: rnd(10, 20), dauer: 0.8 });
      return;
    }
    f.starr = 0;
    // dunkler Rauch steigt aus den Bösen; schwere Schritte lassen den Boden zittern
    if (f.bild !== f.art || f.hart) { if (Math.random() < dt * 9) P.wurf({ x: f.x + rnd(-f.r, f.r), y: f.y + 2, z: f.z + rnd(0, f.h * 0.5), vz: rnd(30, 80), vx: rnd(-20, 20), form: "~wolke", f: wahl(["#2c1c40", "#1a1026", "#4a2f6e"]), s: rnd(20, 44), sEnd: 6, dauer: 1, a: 0.5, licht: 0 }); if (f.r > 55 && f.tempo > 0.05) { const g = floor(f.gang / PI); if (g !== f.tritt) { f.tritt = g; if (R.B.sicht(f.x, f.y, 0)) { W.ruettel = max(W.ruettel, 2.6); klang("stampf", { laut: 0.5 }); } } } }
    if (f.tick && f.tick(f, dt) === false) return;
    const w = W.helden[0] && naechsterHeld(f);
    let zx = 0, zy = 0;
    const g = f.goal ? f.goal(f) : w && (W.getarnt(w) ? { x: f.x + sin(W.zeit * 0.9 + f.phase) * 120, y: f.y + cos(W.zeit * 0.7 + f.phase) * 70, v: 0.5 } : { x: w.a.x, y: w.a.y, nah: 74, held: w });
    const v = f.v * ((g && g.v) || 1);
    if (g && !f.lahm) {
      const [dx, dy, d] = richtung(f, g.x, g.y, f.schweb || g.direkt);
      const nah = g.nah || 60;
      if (d > nah) { const s = min(1, (d - nah) / 40 + 0.2); zx = dx * s; zy = dy * s; } else {
        f.dir = g.x > f.x ? 1 : -1; f.schlagT -= dt;
        if (f.schlagT <= 0) { f.schlagT = f.art === "troll" || f.art === "oger" ? 1.6 : 1.15; f.hieb = 1; if (g.held) schubse(g.held, f); else if (g.schlag) g.schlag(f); }
      }
      if (f.steckt === undefined) { f.steckt = 0; f.ox = f.x; f.oy = f.y; }
      f.steckt += dt; if (f.steckt > 1.5) { if (d > nah && hypot(f.x - f.ox, f.y - f.oy) < 30) f.quer = f.quer ? -f.quer : 1; else f.quer = 0; f.steckt = 0; f.ox = f.x; f.oy = f.y; }
      if (f.quer) { const a = zx; zx = zx * 0.4 - zy * f.quer; zy = zy * 0.4 + a * f.quer; }
    }
    f.hieb = max(0, (f.hieb || 0) - dt * 3);
    const zz = f.schweb;
    bewege(f, dt, zx, zy, v, { glatt: 6, takt: 0.8, geist: zz, eile: 1.6 });
    if (zz) { f.z = zz + sin(W.zeit * 2.4 + f.phase) * 18; f.luft = 0; }
    for (const a of W.feinde) if (a !== f && !a.klebtAn) { const dx = f.x - a.x, dy = f.y - a.y, d = hypot(dx, dy); if (d < 62 && d > 0.1) { f.x += (dx / d) * (62 - d) * 0.12; f.y += (dy / d) * (62 - d) * 0.12; } }
  }
  const naechsterHeld = (f) => W.helden.reduce((b, h) => (!b || hypot(h.a.x - f.x, h.a.y - f.y) < hypot(b.a.x - f.x, b.a.y - f.y) ? h : b), null);
  W.naechsterHeld = naechsterHeld;
  /* Ein Rempler: etwas Glitzer fliegt heraus und kann wieder eingesammelt werden */
  function schubse(h, f) {
    if ((h.schutz || 0) > W.zeit || h.a.z > 60 || h.imLoch || h.gefangen || W.getarnt(h)) return;
    h.schutz = W.zeit + 2.6;
    const k = h.a;
    if (f.stiehlt && W.abenteuer && W.abenteuer.magieWeg && !h.entzaubert) { f.stiehlt(h); return; }
    if (f.art === "gommeli" && h.reitet && !h.klebt) { f.klebtAn = h; h.klebt = f; f.vorrang = 999; klang("klatsch"); if (W.abenteuer && W.abenteuer.klebt) W.abenteuer.klebt(h); return; }
    const d = hypot(k.x - f.x, k.y - f.y) || 1;
    k.vx += ((k.x - f.x) / d) * 430; k.vy += ((k.y - f.y) / d) * 300; k.vq = 7;
    klang("rempler");
    const n = min(2, R.stand.glitzer);
    if (n) { R.verdiene(-n); W.streue(k.x, k.y, n); }
  }
  function maleFeind(B, f) {
    const zt = f.starr || W.zeit;
    const s = f.da < 1 ? 1 - (1 - f.da) ** 3 : 1;
    B.norm();
    if (f.blitz) B.blitz("#ffffff", f.blitz * 0.7); else if (f.starr) B.blitz("#bfe2ff", 0.5);
    if (f.art === "sauger") { B.merk(); B.schieb(f.x, f.y - f.z); B.gross(-f.dirS, 1); const fl = sin(zt * 9 + f.phase); B.bild(f.bild, 0, 0, f.h * s, 0.5, 0.5, 1, fl * 0.06, 1 + fl * 0.1); B.zurueck(); pips(B, f); return; }
    if (f.art === "flieger") { B.bild(f.bild, f.x, f.y - f.z, f.h * s, 0.5, 0.5, -f.dirS, sin(zt * 3 + f.phase) * 0.1); if (f.kette) maleKette(B, f.x - f.dirS * 10, f.y - f.z + 46, 46); pips(B, f); return; }
    const t = min(1, f.tempo * 1.5);
    const h = f.art === "gommeli" ? abs(sin(zt * 5 + f.phase)) * 26 * (f.klebtAn ? 0.2 : 1) : abs(sin(f.gang)) * 12 * t;
    const kipp = sin(f.gang) * 0.09 * t - (f.hieb || 0) * 0.35 * f.dirS + sin(zt * 1.7 + f.phase) * 0.02;
    const q = f.art === "gommeli" ? sin(zt * 10 + f.phase) * 0.08 : f.quetsch * -0.3;
    if (f.faellt) { B.bild(f.bild, f.x, f.y - f.z * 0.2, f.h * max(0.05, 1 - f.faellt * 1.4), 0.5, 1, -f.dirS, f.faellt * 4); return; }
    B.bild(f.bild, f.x, f.y - f.z - h, f.h * s, 0.5, 0.98, -f.dirS || -1, kipp, 1 + q);
    pips(B, f);
  }
  function pips(B, f) { // so viele Zauber braucht es noch
    if (f.voll < 2 || f.da < 1) return;
    const y = f.y - f.z - f.h * (f.schweb ? 0.62 : 1.06) - 14;
    for (let i = 0; i < f.voll; i++) { B.norm(); B.ton(i < f.leben ? "#ffd23e" : "#7a6b90", i < f.leben ? 1 : 0.55); B.bild("~stern", f.x + (i - (f.voll - 1) / 2) * 25, y, 25, 0.5, 0.5); }
    B.norm();
  }
  function maleKette(B, x, y, g) { for (let i = 0; i < 9; i++) { const a = PI * (0.08 + 0.84 * (i / 8)); B.ton(i === 4 ? "#ff6fa8" : i % 2 ? "#ffd76a" : "#fff3c4"); B.bild(i === 4 ? "~herz" : "~scheibe", x + cos(a) * g, y + sin(a) * g * 0.8, i === 4 ? g * 0.5 : g * 0.24, 0.5, 0.5); } B.norm(); }
  W.maleKette = maleKette;

  /* ---------------------------------------------------------------- *
   *  Tiere: grasen, schauen, laufen weg, wenn die Krone Sonne macht
   * ---------------------------------------------------------------- */
  function tickTier(t, dt) {
    t.wart -= dt;
    let vx = 0, vy = 0, v = t.v;
    if (t.flucht) { vx = t.flucht[0]; vy = t.flucht[1]; v = t.v * 2.6; t.fluchtT += dt; if (t.fluchtT > 4 || W.land.lage(4, t.x, t.y) < 60) t.fort = true; } else if (t.wart < 0) { if (!t.zu) { const w = rnd(0, 6.28); t.zu = [t.hx + cos(w) * 160, t.hy + sin(w) * 90]; } const dx = t.zu[0] - t.x, dy = t.zu[1] - t.y, d = hypot(dx, dy); if (d < 14 || t.wart < -6) { t.zu = null; t.wart = rnd(1.5, 6); } else { vx = dx / d; vy = dy / d; } }
    bewege(t, dt, vx, vy, v, { takt: t.hops ? 1.4 : 1 });
  }
  function maleTier(B, t) {
    B.norm();
    if (t.versteinert) B.grau(1);
    const h = t.hops ? abs(sin(t.gang)) * 24 * min(1, t.tempo * 6) : abs(sin(t.gang)) * 5 * min(1, t.tempo * 4);
    const nick = t.wart > 0 && t.tempo < 0.05 ? max(0, sin(W.zeit * 0.9 + t.phase)) * 0.05 : 0;
    B.bild(t.art, t.x, t.y - h, t.h * t.da, 0.5, 0.98, -t.dirS * t.seite, nick * t.dirS, 1 - t.quetsch * 0.2);
  }
  W.tier = (art, x, y, h, o = {}) => { const t = koerper(x, y, { art, h, hx: x, hy: y, wart: rnd(0, 4), v: art === "igel" ? 34 : art === "hase" ? 130 : 70, hops: art === "hase", r: 14, da: 1, seite: art === "kuh" || art === "reh" || art === "fuchs" ? -1 : 1, ...o }); W.tiere.push(t); return t; };

  /* ---------------------------------------------------------------- *
   *  Land betreten
   * ---------------------------------------------------------------- */
  W.betrete = (id, x, y) => {
    const l = R.baueLand(id);
    W.land = l;
    R.B.land(l);
    for (const a of ["feinde", "tiere", "effekte", "funkel", "sachen", "spuren", "ringe", "leereStellen", "marken"]) W[a].length = 0;
    P.leer(); felder.clear(); feldLand = null; W.saug = 0;
    W.regen = W.regenZiel = 0; W.dunkel = W.dunkelZiel = l.dunkel;
    for (const d of l.dinge) { d.auf = 0; d.va = 0; d.phase = d.phase || rnd(0, 6); if (d.getragen) d.getragen = false; }
    for (let i = 0; i < l.art.glitzer; i++) { const p = l.platz(); const n = id === "wolken" ? 1 : floor(rnd(1, 4)); for (let j = 0; j < n; j++) { const gx = p.x + j * 46 - (n - 1) * 23, gy = p.y + sin(j) * 8; if (l.lage(1, gx, gy) < -10) legGlitzer(gx, gy); } }
    for (const [art, n, h] of l.art.tiere) for (let i = 0; i < n; i++) { const p = l.platz((a, b) => (art === "eule" ? l.lage(3, a, b) > 10 : l.lage(0, a, b) < -30)); W.tier(art, p.x, p.y, h); }
    W.helden.forEach((h, i) => { for (const k of [h.p, h.m]) Object.assign(k, { x: x + i * 90, y: y + i * 20, z: 0, vx: 0, vy: 0, vz: 0, fliegt: false }); h.ziel = null; h.klebt = null; h.gefangen = null; h.imLoch = null; h.fesseln = 0; h.entzaubert = 0; h.traegt = null; W.sitzt(h); h.wartet = false; h.leucht = 0; h.look = null; h.unsichtbar = 0; h.klar = 1; h.pferd = false; h.ninja = false; h.busch = 0; });
    W.nacht = 0; for (const d of l.dinge) if (d.heb) { if (d.hx === undefined) { d.hx = d.x; d.hy = d.y; } else if (d.weg) l.versetze(d, d.hx, d.hy); d.weg = false; }
    W.kam = { x, y, z: 1 };
    W.tueren = [];
    for (const d of l.dinge) { if (d.tuer) W.tueren.push({ x: d.x, y: d.y + d.ry + 26, stube: d.tuer, h: d.h, ding: d, oben: d.y - d.h }); if (d.neben) W.tueren.push({ x: d.x + 190, y: d.y + d.ry + 26, stube: d.neben, h: d.h, ding: d, oben: d.y - d.h * 0.66 }); if (d.tor) W.tueren.push({ x: d.x, y: d.y + d.ry + 16, tor: d.tor, ding: d, oben: d.y - d.h }); }
  };

  /* Jahreszeit: die neuen Farben breiten sich wie eine Welle aus */
  W.jahreszeit = (j, x, y) => {
    if (j === W.jahr) return;
    W.altJahr = W.jahr; W.jahr = j; W.welle = { x, y, r: 0, v: 1000 };
    klang("jahr");
  };

  /* ---------------------------------------------------------------- *
   *  Takt der Welt
   * ---------------------------------------------------------------- */
  W.tick = (dt) => {
    W.zeit += dt;
    const l = W.land;
    if (W.welle.r < 20000) W.welle.r += W.welle.v * dt;
    for (const h of W.helden) { tickReiter(h, dt); if (h.schwungT > 0) { h.schwungT -= dt; h.schwung = sin(klemm(h.schwungT / 0.35, 0, 1) * PI) * 1.3; } else h.schwung = 0; }
    for (const h of W.freunde) tickReiter(h, dt);
    for (let i = W.feinde.length - 1; i >= 0; i--) { const f = W.feinde[i]; if (f.tot) { W.feinde.splice(i, 1); continue; } if (f.leben > 0) tickFeind(f, dt); }
    for (let i = W.tiere.length - 1; i >= 0; i--) { const t = W.tiere[i]; if (t.fort) { t.da -= dt * 2; if (t.da <= 0.05) { W.tiere.splice(i, 1); continue; } } if (R.B.sicht(t.x, t.y, 700)) tickTier(t, dt); }
    for (let i = W.effekte.length - 1; i >= 0; i--) { const e = W.effekte[i]; e.t += dt; if (e.t < e.dauer && e.tick) e.tick(dt); if (e.t >= e.dauer) { W.effekte.splice(i, 1); if (e.ende) e.ende(); } }
    for (let i = W.sachen.length - 1; i >= 0; i--) { const s = W.sachen[i]; if (s.tick) s.tick(dt); if (s.weg) W.sachen.splice(i, 1); }
    for (const a of ["spuren", "ringe"]) for (let i = W[a].length - 1; i >= 0; i--) { W[a][i].t += dt; if (W[a][i].t > W[a][i].d) W[a].splice(i, 1); }
    tickFunkel(dt); tickHaeuser(dt); tickFallend(dt); P.tick(dt);
    if (W.helden.length === 2) { // zusammenbleiben: wer zu weit zurück ist, wird sanft mitgezogen
      const [a, b] = W.helden.map((h) => h.a);
      const mx = (R.B.breit / R.B.kam.z) * 0.80, my = (R.B.hoch / R.B.kam.z) * 0.70;
      for (const [d, k, m] of [[a.x - b.x, "x", mx], [a.y - b.y, "y", my]]) if (abs(d) > m) { const z = (abs(d) - m) / 2 * Math.sign(d); a[k] -= z; b[k] += z; }
    }
    // Aufklappen: was in die Nähe kommt, springt auf wie im Bilderbuch
    for (const d of l.dinge) {
      if (d.weg) continue;
      const nah = R.B.sicht(d.x, d.y - d.h * 0.3, 40);
      if (nah && !d.offen) { d.offen = true; d.wartet = rnd(0, 0.18); if (d.r > 60 && W.zeit > 1 && !W.leise) klang("klapp", { laut: 0.35 }); }
      if (!nah && d.offen && !R.B.sicht(d.x, d.y, 420)) { d.offen = false; d.auf = 0; d.va = 0; }
      if (d.offen) { if (d.wartet > 0) d.wartet -= dt; else { d.va += ((1 - d.auf) * 150 - d.va * 13) * dt; d.auf += d.va * dt; } }
      if (d.vq !== undefined) { d.vq += (-(d.quetsch || 0) * 300 - d.vq * 14) * dt; d.quetsch = (d.quetsch || 0) + d.vq * dt; }
      if (d.faellZ > 0) { d.fz += 1500 * dt; d.faellZ -= d.fz * dt; if (d.faellZ <= 0) { d.faellZ = 0; d.vq = 6; klang("bumm", { laut: 0.5 }); for (const f of W.feinde) if (f.leben > 0 && hypot(f.x - d.x, f.y - d.y) < 80 && !(f.z > 40)) { if (f.hart) treffe(f, "pflanzen", W.helden[0], 2); else { f.leben = 0; verpuffe(f); } } } }
    }
    // Wetter und Licht
    W.regen = misch(W.regen, W.regenZiel, 1 - exp(-dt * 0.9)); W.wind = misch(W.wind, W.windZiel, 1 - exp(-dt * 0.8));
    const k = W.kam;
    const wald = l.id === "hof" ? klemm((l.lage(3, k.x, k.y + 40) + 20) / 70, 0, 1) * 0.62 : l.dunkel;
    W.dunkel = misch(W.dunkel, klemm(max(wald, W.dunkelZiel) + W.saug, 0, 0.93), 1 - exp(-dt * 1.7));
    W.blitzlicht = max(0, W.blitzlicht - dt * 3);
    if (W.abenteuer) W.abenteuer.tick(dt);
    kamera(dt);
  };

  function kamera(dt) {
    const B = R.B, k = W.kam;
    const grund = klemm(min(B.hoch / 830, B.breit / 1000), 0.52, 1.35);
    let x = 0, y = 0, z = grund * W.zoomZiel;
    if (W.kamZiel) { x = W.kamZiel.x; y = W.kamZiel.y; if (W.kamZiel.z) z *= W.kamZiel.z; } else if (W.helden.length) {
      for (const h of W.helden) { x += h.a.x + h.a.vx * 0.22; y += h.a.y - 70 - h.a.z * 0.45 + h.a.vy * 0.16; }
      x /= W.helden.length; y /= W.helden.length;
      if (W.helden.length === 2) { const [a, b] = W.helden.map((h) => h.a); const n = max((abs(a.x - b.x) + 420) / (B.breit / grund), (abs(a.y - b.y) + 420) / (B.hoch / grund)); z *= klemm(1 / n, 0.66, 1); }
      z *= 1 - klemm((max(...W.helden.map((h) => h.a.z)) - 120) / 800, 0, 0.24); // hoch oben sieht man weiter
    }
    const g = 1 - exp(-dt * (W.kamZiel ? 2.6 : 5));
    k.x = misch(k.x, x, g); k.y = misch(k.y, y, g); k.z = misch(k.z || grund, z, 1 - exp(-dt * 2.4));
    const l = W.land, rb = B.breit / 2 / k.z - 90, rh = B.hoch / 2 / k.z - 90;
    const gx = rb * 2 > l.breit ? l.breit / 2 : klemm(k.x, rb, l.breit - rb), gy = rh * 2 > l.hoch ? l.hoch / 2 : klemm(k.y, rh, l.hoch - rh);
    W.ruettel = max(0, W.ruettel - dt * 22);
    B.kam = { x: gx + rnd(-1, 1) * W.ruettel, y: gy + rnd(-1, 1) * W.ruettel, z: k.z };
    k.x = gx; k.y = gy;
  }
  W.springKamera = (x, y) => { W.kam.x = x; W.kam.y = y; };

  /* ---------------------------------------------------------------- *
   *  Zeichnen
   * ---------------------------------------------------------------- */
  const dingBild = (d) => (d.jahr ? `${d.art}-${W.welle.r > hypot(d.x - W.welle.x, d.y - W.welle.y) ? R.JAHRESZEIT[W.jahr] : R.JAHRESZEIT[W.altJahr]}` : d.art);
  function maleDing(B, d) {
    B.norm();
    const h = d.h;
    const l = W.land;
    let a = 1;
    if (h > 150 && !d.faellt) for (const x of W.helden) { const k = x.a; if (x.imLoch && d.y > k.y - 30 && d.y < k.y + 260 && abs(d.x - k.x) < 200) a = 0.16; else if (d.y > k.y + 4 && d.y - h * 0.9 < k.y - 20 && abs(d.x - k.x) < h * 0.42) a = 0.5; }
    d.a = misch(d.a === undefined ? 1 : d.a, a, 0.14);
    if (d.a < 0.98) B.ton(null, d.a);
    if (d.farblos) B.grau(1 - l.frei(d.x, d.y));
    if (d.stein && !d.erloest) B.grau(1);
    if (d.blitz) B.blitz("#ffffff", d.blitz * 0.6);
    const sch = d.still || d.r > 60 ? 0 : sin(W.zeit * (1.1 + W.wind) + d.phase + d.x * 0.004) * (0.010 + 0.035 * W.wind) - 0.03 * W.wind;
    const x = d.getragen ? d.zx : d.x, y = d.getragen ? d.zy - d.hz : d.y - (d.faellZ || 0);
    const auf = max(0.01, d.auf);
    const dreh = d.faellt ? d.fallDir * (d.faellt ** 2) * 1.5 : d.getragen ? sin(W.zeit * 2) * 0.1 : 0;
    B.bild(dingBild(d), x, y + h * 0.02, h, 0.5, 0.985, d.sp || 1, dreh, auf * (1 - (d.quetsch || 0) * 0.12), sch);
    if (d.finster && d.r > 80 && (d.treffer || d.zeigt) && !d.befreit) { const n = d.braucht || 3; for (let i = 0; i < n; i++) { B.norm(); B.ton(i >= (d.treffer || 0) ? "#ffd23e" : "#7a6b90"); B.bild("~stern", d.x + (i - (n - 1) / 2) * 34, d.y - h - 24, 32, 0.5, 0.5); } }
  }
  const lichtKraft = () => klemm(W.dunkel * 1.5, 0, 1);

  W.malen = () => {
    const B = R.B, l = W.land, k = B.kam;
    B.zeit = W.zeit;
    const liste = [];
    for (const d of l.dinge) if (!d.weg && d.auf > 0.01 && (B.sicht(d.x, d.y - d.h * 0.5, d.h * 0.75 + 20) || d.getragen)) liste.push(d);
    const zu = (o, y, m) => { o.zy_ = y; o.zm_ = m; liste.push(o); };
    for (const h of [...W.freunde, ...W.helden]) if (B.sicht(h.p.x, h.p.y - 100, 260) || B.sicht(h.m.x, h.m.y, 200)) { if ((h.imLoch && !h.imLoch.zeigt) || (h.fort && !(h.folgt > 0)) || h.klar < 0.03) continue; zu(h, h.reitet ? h.p.y + (h.p.z > 110 ? h.p.z : 0) : max(h.p.y, 0), maleReiter); if (h.dach) { h.dach.h = h; zu(h.dach, h.m.y, (B, o) => W.abenteuer.maleNinja(B, o.h)); } }
    for (const f of W.feinde) if (B.sicht(f.x, f.y - f.z, 240)) zu(f, f.klebtAn ? f.klebtAn.p.y + 2 : f.y, maleFeind);
    for (const t of W.tiere) if (B.sicht(t.x, t.y, 160)) zu(t, t.y, maleTier);
    for (const s of W.sachen) if (s.malen) zu(s, s.tiefe === undefined ? s.y : s.tiefe, s.malen);
    liste.sort((a, b) => (a.zm_ ? a.zy_ : a.getragen ? a.zy + 4 : a.y) - (b.zm_ ? b.zy_ : b.getragen ? b.zy + 4 : b.y));
    const punkt = [k.x, k.y];

    // 1. Schatten
    B.schattenBild(() => {
      B.riss(true);
      const riss = (x, y, z, tu) => { B.merk(); B.mal(1, 0, -0.52, 0.34, x + z * 0.4, y - z * 0.1); tu(); B.zurueck(); };
      for (const o of liste) {
        if (!o.zm_) { if (o.faellt > 0.5) continue; const x = o.getragen ? o.zx : o.x, y = o.getragen ? o.zy : o.y; riss(x, y, o.getragen ? o.hz : 0, () => B.bild(dingBild(o), 0, 4, o.h, 0.5, 0.985, o.sp || 1, 0, max(0.01, o.auf))); } else if (o.zm_ === maleReiter) {
          if (o.imLoch || o.klar < 0.5) continue;
          const p = o.p; if (o.reitet || o.stall !== 2) riss(p.x, p.y, p.z, () => { const m = o.look || aussehen(o); R.einhorn(B, m, 0, 0, 0, S * (o.gross || 1), { dir: p.dirS, gang: p.gang, tempo: p.tempo, luft: p.luft, flug: p.flug, schlag: p.schlag, horn: o.hornZ, fluegel: o.flZ, zeit: W.zeit + p.phase, beuge: p.beuge, reiterin: o.reitet && !o.ohne ? m.m : null }); });
          if (!o.reitet && !o.ohne) riss(o.m.x, o.m.y, o.m.z, () => o.ninja ? B.bild("ninja-1", 0, 0, W.abenteuer.ninjaHoch(o), 0.5, 0.98, o.m.dirS) : R.maedchen(B, (o.look || aussehen(o)).m, 0, 0, 0, S, { dir: o.m.dirS, gang: o.m.gang, tempo: o.m.tempo, zeit: W.zeit }));
        } else if (o.zm_ === maleFeind) { if (!o.faellt && !o.klebtAn) riss(o.x, o.y, o.z, () => B.bild(o.bild, 0, 0, o.h * o.da, 0.5, 0.98, -o.dirS || -1)); } else if (o.zm_ === maleTier) riss(o.x, o.y, 0, () => B.bild(o.art, 0, 0, o.h * o.da, 0.5, 0.98, -o.dirS * o.seite)); else if (o.riss) riss(o.x, o.y, o.z || 0, () => o.riss(B));
      }
      B.riss(false);
    });
    // 2. Licht
    const nacht = W.dunkel > 0.02 || W.regen > 0.05;
    const kraft = lichtKraft();
    const lampen = [];
    if (nacht) {
      const d = W.dunkel, r = W.regen * 0.22;
      const g = [1 - d * 0.90 - r, 1 - d * 0.80 - r * 0.85, 1 - d * 0.52 - r * 0.5].map((v) => klemm(v + W.blitzlicht * 0.7, 0.03, 1));
      const auf = W.saug > 0.05 ? 0.35 : 1;
      B.lichtBild(g, () => {
        for (const o of l.dinge) if (o.licht && !o.weg && B.sicht(o.x, o.y - o.h * 0.5, 420)) { const f = 0.92 + sin(W.zeit * 2.1 + o.phase) * 0.08; B.schein(o.x, o.y - o.h * 0.55, o.h * 1.15 * f, o.licht, 0.62 * kraft * auf); lampen.push(o); }
        for (const h of [...W.freunde, ...W.helden]) if (h.klar < 0.03) continue; else if (h.hornZ > 0.1 && !h.entzaubert && (h.reitet || h.stall !== 2)) B.schein(h.p.x + h.p.dir * 60, h.p.y - h.p.z - 120, 330 + h.glut * 160, h.K.farbe, 0.42 * kraft); else if (h.held !== undefined) B.schein(h.a.x, h.a.y - 80, 300, "#ffe6c0", 0.5 * kraft);
        for (const h of [...W.freunde, ...W.helden]) if (h.leucht > 0 && !h.entzaubert && (h.reitet || h.stall !== 2)) { const g = min(1, h.leucht / 1.5), m = W.saug > 0.2 ? 1 : 0.6; const K = R.KIND[magieVon(h)]; B.schein(h.p.x, h.p.y - h.p.z - 60, 560 * g, "#fff3d8", 0.55 * m * kraft); if (magieVon(h) === "regenbogen") for (let i = 0; i < 5; i++) { const w = i * 1.257 + W.zeit * 0.7; B.schein(h.p.x + cos(w) * 190, h.p.y - 60 + sin(w) * 110, 330 * g, K.farben[i], 0.34 * m * kraft); } else B.schein(h.p.x, h.p.y - 60, 420 * g, K.farbe, 0.4 * m * kraft); }
        for (const e of W.effekte) if (e.licht) e.licht(B);
        for (const s of W.sachen) if (s.licht) s.licht(B, kraft);
        for (const f of W.funkel) if (B.sicht(f.x, f.y, 80)) B.schein(f.x, f.y - f.z, 70, f.f || "#ffd76a", 0.4 * kraft);
        if (l.id === "hof" && B.sicht(4430, 1370, 600)) B.schein(4430, 1370, 560, "#58e6e0", 0.55 * kraft * auf);
        if (l.id === "hof") for (const [x, y] of [[830, 1560], [1450, 1200], [2080, 1330], [2520, 1260], [2930, 1000], [3950, 920], [2700, 1860], [2560, 2440], [6790, 2330], [8650, 2560], [8650, 2300], [3700, 2230], [1150, 3900], [2900, 1980], [11590, 2250], [14420, 2740]]) if (B.sicht(x, y, 420)) B.schein(x, y, 330, "#ffcf8a", 0.5 * kraft);
      });
    }
    // 3. Boden
    const F = l.jahreszeiten ? [R.FARBEN[W.jahr], R.FARBEN[W.altJahr]] : [l.farben, l.farbenBoese || l.farben];
    const teichNah = l.id === "hof" ? klemm(1.4 - hypot(k.x - 4430, k.y - 1370) / 900, 0, 1) : l.id === "eis" ? 0.4 : 0;
    B.boden(F[0], F[1], W.welle, { maske: l.maske ? l.maskeArt : 0, leuchten: teichNah, tuch: l.tuch, schatten: 0.34 * (1 - W.dunkel * 0.4) * (1 - W.regen * 0.5) });
    B.kamera(); B.norm();
    maleBoden(B, l);
    for (const e of W.effekte) if (e.boden) { B.norm(); e.malen(B); }
    // 4. Figuren
    for (const o of liste) { if (o.zm_) o.zm_(B, o); else maleDing(B, o); }
    for (const o of liste) o.zm_ = undefined;
    B.norm();
    for (const f of W.funkel) if (B.sicht(f.x, f.y, 40)) {
      const w = W.zeit * 2.6 + f.x * 0.02;
      const z = f.z + (f.ruht ? sin(W.zeit * 3 + f.x) * 5 : 0);
      if (f.malen) { f.malen(B, f, z); continue; }
      B.ton("#000000", 0.16); B.bild("~scheibe", f.x, f.y, 20, 0.5, 0.5, 1, 0, 0.4);
      B.ton(f.f); B.bild("~stern", f.x, f.y - z, 34, 0.5, 0.5, 0.35 + 0.65 * abs(cos(w)), sin(w * 0.7) * 0.2);
    }
    B.norm();
    for (const e of W.effekte) if (!e.boden && e.malen) { B.norm(); e.malen(B); }
    B.norm();
    if (nacht) B.lichtAuflegen();
    // 5. Glanz
    B.kamera(); B.norm();
    if (kraft > 0.05) for (const o of lampen) B.schein(o.x, o.y - o.h * 0.58, o.h * 0.5, o.licht, (0.16 + 0.04 * sin(W.zeit * 2.3 + o.phase)) * kraft);
    for (const f of W.funkel) if (B.sicht(f.x, f.y, 40)) { const g = max(0, sin(W.zeit * 3.1 + f.x * 0.3)) ** 6; if (g > 0.05) { B.ton("#ffffff", g, 1); B.bild("~funke", f.x + 8, f.y - f.z - 10, 34 * g, 0.5, 0.5); } }
    if (kraft > 0.25 && l.id === "hof") falterFunken(B, k, kraft);
    for (const s of W.sachen) if (s.glanz) { B.norm(); s.glanz(B); }
    P.malen(B);
    for (const h of W.helden) if (h.a.z > 200) punkt[0] = 0;
    if (W.wegweiser) maleWegweiser(B);
    maleTueren(B);
    for (const m of W.marken) { B.norm(); m.malen(B); }
    // 6. Wetter liegt vor allem
    B.schirm(); if (l.art.rahmen) { W.abenteuer.grasRahmen(B); B.norm(); } wetter(B);
    B.norm();
  };

  /* Funkenfalter im Glimmerwald: ziehen Bögen und sprühen Farben */
  function falterFunken(B, k, kraft) {
    for (let i = 0; i < 16; i++) {
      const bx = 3700 + ((i * 397) % 1500), by = 820 + ((i * 611) % 1250);
      const t = W.zeit * 0.35 + i * 2.1;
      const x = bx + sin(t) * 190 + sin(t * 2.7) * 40, y = by + cos(t * 0.8) * 120;
      if (!B.sicht(x, y, 120)) continue;
      const z = 110 + sin(t * 3) * 30;
      const f = R.BOGEN[i % R.BOGEN.length][i % 2];
      B.ton(f, 0.5 * kraft, 1); B.bild("~schein", x, y - z, 90, 0.5, 0.5);
      B.norm(); B.ton(R.mischeFarbe(f, "#ffffff", 0.55)); B.bild("falter", x, y - z, 34, 0.5, 0.5, 0.35 + 0.65 * abs(sin(W.zeit * 9 + i)), sin(t) * 0.4);
      if (Math.random() < 0.10) P.wurf({ x, y, z, vx: rnd(-20, 20), vy: rnd(-10, 10), vz: rnd(-40, 10), f, s: rnd(9, 20), dauer: rnd(0.7, 1.6) });
    }
    B.norm();
  }

  const GRAS = { fruehling: ["#8ccb68", "#7dbd5c", "#a3d97d"], sommer: ["#7fbf62", "#6cad55", "#93cd74"], herbst: ["#d9ae56", "#c4984a", "#e0bd6c"], winter: ["#e6f1f6", "#d3e5ee", "#f4fafc"] };
  const BLUMEN = { fruehling: ["#ffd9ea", "#fff6a8", "#ffffff", "#d8c8ff", "#ffc0d8"], sommer: ["#ff9db0", "#ffe36b", "#ffffff", "#b9a2f5", "#ff8a70"], herbst: ["#f59a4a", "#f7d070", "#e27a5a", "#f2e2c0", "#c77ab0"], winter: ["#ffffff", "#d8efff", "#e9f7ff", "#cfe6ff", "#ffffff"] };
  function maleBoden(B, l) {
    for (const [x1, y1, x2, y2, br] of l.art.bruecken || []) { // Bretter quer über den Steg
      const n = round((x2 - x1) / 30);
      for (let i = 0; i <= n; i++) { const u = i / n, x = x1 + (x2 - x1) * u, y = y1 + (y2 - y1) * u; if (!B.sicht(x, y, 90)) continue; const kipp = sin(i * 7.7) * 0.05, h = br * (1 - 0.05 * abs(sin(i * 3.1))); B.merk(); B.schieb(x, y); B.dreh(kipp); B.ton("#3a2415", 0.35); B.kasten(-13, -h / 2 + 9, 28, h); B.ton(["#c08a52", "#b47d46", "#cf9a60"][i % 3]); B.kasten(-13, -h / 2, 26, h); B.ton("#fff0d0", 0.22); B.kasten(-13, -h / 2, 26, 7); B.zurueck(); }
      for (const s of [-1, 1]) { const pt = []; for (let i = 0; i <= n / 4; i++) { const u = i / (n / 4), x = x1 + (x2 - x1) * u, y = y1 + (y2 - y1) * u + s * br * 0.47; if (!B.sicht(x, y, 200)) continue; pt.push(x, y - 44 + abs(sin(i * PI / 2)) * 8); B.ton("#7a4f2a"); B.kasten(x - 6, y - 54, 12, 60); B.ton("#9c6a3a"); B.kasten(x - 6, y - 54, 5, 60); } if (pt.length > 3) { B.ton("#e6d2a4"); B.band(pt, 8); } }
      B.norm();
    }
    for (const o of l.klein) {
      if (!B.sicht(o.x, o.y, 40)) continue;
      const g = l.maske ? 1 - l.frei(o.x, o.y) : 0;
      if (g > 0.6 && l.maskeArt > 1 && o.c !== 0 && o.c !== 4) continue;
      B.norm();
      const j = l.jahreszeiten ? W.jahr : l.id === "eis" ? "winter" : l.id === "wolken" ? "fruehling" : "sommer";
      if (o.c === 5) { if (j === "winter") continue; B.bild(o.f, o.x, o.y + sin(W.zeit + o.x) * 2, o.h, 0.5, 0.5, 1, 0); continue; }
      const f = o.c === 0 ? (l.id === "wolken" ? "#ffffff" : GRAS[j][o.i]) : o.c === 1 ? ["#3f9f8c", "#2f8a86", "#57b59a"][o.i] : o.c === 2 ? BLUMEN[j][o.i] : o.c === 3 ? ["#7fe6ff", "#c79bff", "#8ff0c8", "#ffb0e6", "#fff0a0"][o.i] : null;
      B.ton(f && g > 0.02 ? R.mischeFarbe(f, l.art.grasFarbe || (l.maskeArt === 2 ? "#4b3f66" : "#b4b1b8"), g) : f);
      B.bild(o.f, o.x, o.y, o.h, 0.5, o.d === undefined ? 0.94 : 0.5, 1, o.d || 0, 1, o.f === "~gras" ? sin(W.zeit * 1.8 + o.x * 0.01) * 0.08 * (0.4 + W.wind) : 0);
    }
    for (const s of W.spuren) if (s.t > 0 && B.sicht(s.x, s.y, 40)) { const u = s.t / s.d; const a = s.a * min(1, s.t * 8) * min(1, (1 - u) * 4); if (s.blume) { B.ton(s.f, min(1, a)); B.bild(s.blume, s.x, s.y, s.s * min(1, s.t * 6), 0.5, 0.5, 1, s.w); } else { B.ton(s.f, a, s.glut || 0); B.bild("~huf", s.x, s.y, s.s || 20, 0.5, 0.5, 1, 0, 0.6); } }
    // Ein Ring in der eigenen Farbe zeigt, wen man lenkt
    if (!W.kamZiel) for (const h of W.helden) if (!h.imLoch) { const k = h.a; const g = (h.reitet ? 200 : 112) * (1 + sin(W.zeit * 3) * 0.025); B.ton(h.K.farbe, 0.85 * klemm(1 - k.z / 260, 0.25, 1), 0.25); B.bild("~ring", k.x, k.y, g, 0.5, 0.5, 1, 0, 0.42); B.ton("#ffffff", 0.5, 0.25); B.bild("~ring", k.x, k.y, g * 0.9, 0.5, 0.5, 1, 0, 0.42); }
    for (const r of W.ringe) { const u = r.t / r.d; B.ton(r.f, (1 - u) * 0.8, 0.5); B.bild("~ring", r.x, r.y, r.r * (0.3 + 0.7 * (1 - (1 - u) ** 2)), 0.5, 0.5, 1, 0, 0.5); }
    B.norm();
  }

  /* Schmetterlinge fliegen dem Weg entlang voraus */
  function maleWegweiser(B) {
    const w = W.wegweiser;
    const h = W.helden[0].a;
    if (!w.pt || W.zeit > w.neu) { w.neu = W.zeit + 0.5; w.pt = W.pfad(h.x, h.y, w.x, w.y, 10); }
    const pt = w.pt;
    const len = [0];
    for (let i = 2; i < pt.length; i += 2) len.push(len[len.length - 1] + hypot(pt[i] - pt[i - 2], pt[i + 1] - pt[i - 1]));
    const L = len[len.length - 1];
    if (L < 60) return;
    const strecke = min(L, 520);
    for (let i = 0; i < 6; i++) {
      const u = ((W.zeit * 0.34 + i / 6) % 1);
      const s = u * strecke;
      let j = 1;
      while (j < len.length - 1 && len[j] < s) j++;
      const f = klemm((s - len[j - 1]) / (len[j] - len[j - 1] || 1), 0, 1);
      const x = misch(pt[j * 2 - 2], pt[j * 2], f) + sin(W.zeit * 3 + i * 2) * 16, y = misch(pt[j * 2 - 1], pt[j * 2 + 1], f);
      const z = 96 + sin(W.zeit * 4 + i * 1.7) * 14;
      const a = min(1, u * 5) * min(1, (1 - u) * 5);
      B.ton("#ffe9a8", a * 0.5, 1); B.bild("~schein", x, y - z, 74, 0.5, 0.5);
      B.norm(); B.ton(R.mischeFarbe(R.BOGEN[i][0], "#ffffff", 0.3), a);
      B.bild("falter", x, y - z, 42, 0.5, 0.5, 0.3 + 0.7 * abs(sin(W.zeit * 10 + i)), 0.1);
      if (Math.random() < 0.06) P.wurf({ x, y, z, vz: -30, f: R.BOGEN[i][1], s: 13, dauer: 0.9 });
    }
    B.norm();
  }

  const TUERBILD = { bauer: "baeuerin", rossstall: "hufeisen", glace: "e-glace", musik: "~note", blumen: "sonnenblumen", tierhaus: "hund", laternen: "laterne", fische: "delfin", versteck: "raeuber", nett: "e-schoggi", hofstaat: "krone", stall: "ballen", zimmer: "z-bett", kamera: "z-kamera", baeckerei: "~herz", malen: "z-pinsel", stern: "i-stern", feen: "fee", bank: "bank-tier", basteln: "maske-1", kochen: "e-spaghetti", palast: "fee", dhaus: "lichtglas", thron: "krone", schule: "schulsack", show: "k-stern", kino: "filmrolle", internet: "filmrolle", bus: "bus" };
  function maleTueren(B) {
    for (const t of W.tueren) {
      const n = W.helden.reduce((b, h) => min(b, hypot(h.a.x - t.x, h.a.y - t.y)), 1e9);
      t.zeig = misch(t.zeig || 0, n < 330 && !W.still && !(t.aus && t.aus()) ? 1 : 0, 0.12);
      if (t.zeig < 0.03) continue;
      const x = t.x, y = t.y - 190 + sin(W.zeit * 2.6 + t.x) * 6;
      B.norm(); B.ton(null, 1); B.bild("~blase", x, y, 118 * t.zeig, 0.5, 0.5);
      const preis = t.preis && t.preis();
      if (preis) { B.ton("#ffc83a"); B.bild("~stern", x, y - 10, 62 * t.zeig, 0.5, 0.5); R.zahl(B, preis, x, y - 8, 30 * t.zeig, "#5a3b10"); B.norm(); } else if (t.stube) { if (t.stube === "baeckerei") { B.ton("#e9a45a"); B.bild("h-baecker", x, y - 10, 62 * t.zeig, 0.5, 0.5); B.norm(); } else { B.norm(); if (TUERBILD[t.stube][0] === "~") B.ton("#4f8fe0"); B.bild(TUERBILD[t.stube], x, y - 9, 60 * t.zeig, 0.5, 0.5); B.norm(); } } else if (t.tor === "haus" || t.tor === "boese") { B.norm(); B.bild(t.tor === "haus" ? "z-bett" : "b-baum", x, y - 9, 64 * t.zeig, 0.5, 0.5); } else if (W.land.id === "hof" && (t.tor === "gras" || t.tor === "himmel")) { B.norm(); B.bild(t.tor === "gras" ? "gras-1" : "blumenring", x, y - 9, 62 * t.zeig, 0.5, 0.5); } else { B.ton("#8a63d8"); B.bild("~pfeil", x, y - 8, 46 * t.zeig, 0.5, 0.5, 1, PI); }
    }
    B.norm();
  }

  /* Ziffern aus Papier: einmal gemalt, dann als Muster aus Balken */
  const ZIFF = ["1110111", "0010010", "1011101", "1011011", "0111010", "1101011", "1101111", "1010010", "1111111", "1111011"];
  R.zahl = (B, n, x, y, h, f) => {
    const s = String(n);
    const b = h * 0.56, d = h * 0.16, ab = b + h * 0.2;
    let o = x - (s.length * ab - h * 0.2) / 2;
    B.ton(f);
    for (const c of s) {
      const z = ZIFF[+c];
      const t = y - h / 2;
      if (z[0] === "1") B.kasten(o, t, b, d); if (z[1] === "1") B.kasten(o, t, d, h / 2); if (z[2] === "1") B.kasten(o + b - d, t, d, h / 2);
      if (z[3] === "1") B.kasten(o, t + h / 2 - d / 2, b, d); if (z[4] === "1") B.kasten(o, t + h / 2, d, h / 2); if (z[5] === "1") B.kasten(o + b - d, t + h / 2, d, h / 2); if (z[6] === "1") B.kasten(o, t + h - d, b, d);
      o += ab;
    }
  };

  function wetter(B) {
    const b = B.breit, h = B.hoch, t = W.zeit;
    const teile = (n, tu) => { for (let i = 0; i < n; i++) { const a = (i * 0.754877 + 0.31) % 1, c = (i * 0.56984 + 0.13) % 1; tu(i, a, c); } };
    const l = W.land;
    const kx = W.kam.x * 0.6, ky = W.kam.y * 0.6;
    const um = (v, m) => ((v % m) + m) % m;
    if (W.regen > 0.03 && W.jahr !== "winter") {
      const n = round(150 * W.regen);
      teile(n, (i, a, c) => { const v = 900 + a * 500; const y = um(c * h * 1.4 + t * v - ky, h + 160) - 80; const x = um(a * b * 1.3 - y * 0.22 - kx, b + 80) - 40; B.ton(i % 3 ? "#cfe9f7" : "#9fd0ea", 0.55); B.bild("~tropfen", x, y, 20 + a * 16, 0.5, 0.5, 0.55, 0.22); });
    }
    if (l.id === "hof" || l.id === "eis") {
      const j = l.id === "eis" ? "winter" : W.jahr;
      const n = j === "winter" ? 60 + 70 * W.regen : j === "herbst" ? 22 : j === "fruehling" ? 20 : 0;
      if (n && W.welle.r > 700) teile(n, (i, a, c) => {
        const g = 0.5 + a * 0.9; const v = (j === "winter" ? 70 : 60) * g; const y = um(c * h * 1.5 + t * v - ky * g, h + 60) - 30; const x = um(a * b * 1.7 + sin(t * 0.9 + i) * 34 + t * W.wind * 60 * g - kx * g, b + 60) - 30;
        if (j === "winter") { B.ton("#ffffff", 0.9); B.bild(i % 3 ? "~scheibe" : "~flocke", x, y, (i % 3 ? 8 : 20) * g, 0.5, 0.5, 1, t * 0.5 + i); } else { B.ton(j === "herbst" ? ["#e8743a", "#f0a83e", "#c9502f", "#dcb64a"][i % 4] : ["#ffc4da", "#ffe3ee", "#ffd0e2"][i % 3]); B.bild(j === "herbst" ? (i % 2 ? "~ahorn" : "~blatt") : "~blatt", x, y, (j === "herbst" ? 24 : 15) * g, 0.5, 0.5, max(0.2, abs(cos(t * 1.7 + i))), t * 0.8 + i); }
      });
    }
    if (W.wind > 0.75) teile(9, (i, a, c) => { const x = um(a * b * 2 + t * (700 + 300 * c), b + 700) - 350; B.ton("#ffffff", 0.22 * (W.wind - 0.6)); B.bild("~streif", x, c * h + sin(t + i) * 20, 300, 0.5, 0.5, 0.5, -PI / 2); });
    // Buchseiten-Rand: ganz leicht dunklere Ecken halten den Blick in der Mitte
    B.norm();
  }

  Object.assign(W, { koerper, bewege, richtung, maleReiter, aussehen, verpuffe, rnd, wahl, misch, klemm, GOLD, legGlitzer, schubse, S, FEINDE });
})();
