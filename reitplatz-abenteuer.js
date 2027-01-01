/* =====================================================================
   Reitplatzferien – was alles geschieht

   Oben die Geschichte in Kapiteln (Reitplatz, Leuchtteich, Moosloch,
   Schlafen, Edelsteine, Rennen, Waffe, Grummoria, Fest), danach die
   Ereignisse, die in der freien Welt immer wieder kommen.

   Jedes Kapitel kennt sein Ziel; dorthin fliegen die Schmetterlinge.
   Nichts drängt: Man darf jederzeit etwas anderes machen.
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor } = Math;
  const P = W.P;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const O = R.ORTE;
  const st = () => R.stand;

  const A = { zeit: 0, uhr: [], ereignis: null, naechstes: 45, kap: null, ziel: null, wunsch: null, helfer: 0, beutel: [], rennen: null };
  W.abenteuer = A;
  const spaeter = (t, tu) => A.uhr.push({ t: W.zeit + t, tu });
  A.spaeter = spaeter;
  const held = () => W.helden[0];
  const nahe = (o, r) => W.helden.find((h) => hypot(h.a.x - o.x, h.a.y - o.y) < r);
  const sache = (o) => { W.sachen.push(o); return o; };
  const feuerwerk = (x, y, z) => { const f = wahl(R.BOGEN); klang("feuer", { laut: 0.6 }); for (let i = 0; i < 30; i++) { const w = (i / 30) * 6.28, v = rnd(150, 260); P.wurf({ x, y, z, vx: cos(w) * v, vz: sin(w) * v, g: 120, luft: 1.4, f: f[i % 2], s: rnd(18, 32), dauer: rnd(0.8, 1.4) }); } };
  A.feuerwerk = feuerwerk;

  /* ---------------------------------------------------------------- *
   *  Feste Dinge in der Welt
   * ---------------------------------------------------------------- */
  /* Stange: Pferde hüpfen von selbst darüber; wer selbst springt, bekommt mehr Glitzer */
  function stange(x, y, art = 1) {
    const s = { x, y, h: 128, art, wart: new Map(), wackel: 0 };
    s.tick = (dt) => {
      s.wackel = max(0, s.wackel - dt * 2);
      for (const h of [...W.helden, ...W.freunde]) {
        const k = h.a;
        if (!h.reitet || abs(k.y - y) > 76 || abs(k.x - x) > 74 || k.fliegt) continue;
        const zu = (x - k.x) * k.vx > 0;
        if (k.z < 26 && zu && abs(k.vx) > 60 && abs(k.x - x) < 72) { if (k.z < 2) klang("sprung", { laut: h.held === undefined ? 0.25 : 0.8 }); k.vz = max(k.vz, 470); k.z = max(k.z, 1); }
        if (h.held === undefined) continue;
        if (abs(k.x - x) < 26 && W.zeit > (s.wart.get(h) || 0)) {
          s.wart.set(h, W.zeit + 1.4);
          const selbst = k.gesprungen && W.zeit - k.gesprungen < 0.9;
          const n = selbst ? 3 : 1;
          W.streue(x, y - 10, n, { vz: 420 });
          P.stoss(x, y, 110, GOLD, selbst ? 26 : 10, selbst ? 260 : 150);
          if (selbst) { klang("juhu"); W.ringe.push({ x, y, t: 0, d: 0.6, r: 190, f: "#ffd76a" }); }
          if (A.kap && A.kap.stange) A.kap.stange(h, selbst);
        }
      }
    };
    s.malen = (B) => { B.norm(); B.bild(`stange-${art}`, x, y + 22, s.h, 0.5, 0.94); };
    s.riss = (B) => B.bild(`stange-${art}`, 0, 22, s.h, 0.5, 0.94);
    return sache(s);
  }

  function hufeisen() {
    const l = W.land;
    const z = R.zufall(l.art.saat * 31 + (st().tag || 0) * 7);
    const n = l.art.hufeisen;
    for (let i = 0; i < n; i++) {
      const id = `${l.id}-${st().tag || 0}-${i}`;
      const p = l.platz((x, y) => l.lage(0, x, y) < -60 && !(x > 900 && x < 2100 && y > 1700 && y < 2350) && !(l.id === "hof" && x < 700 && y > 1400 && y < 2100), z);
      if (st().hufeisen.includes(id)) continue;
      const s = { x: p.x, y: p.y, id, sicht: 0, hufeisen: true, h: 60 };
      s.tick = (dt) => {
        const h = W.naechsterHeld(s);
        const d = hypot(h.a.x - s.x, h.a.y - s.y);
        s.sicht = misch(s.sicht, d < 470 || s.gezeigt ? 1 : 0, 1 - Math.exp(-dt * 3));
        if (s.sicht > 0.5 && !s.klang) { s.klang = 1; klang("funkeln"); if (!st().merk.hufeisen) { st().merk.hufeisen = 1; sprich("hufeisen-1"); } }
        if (d < 60 && h.a.z < 90) { s.weg = true; st().hufeisen.push(id); R.verdiene(10, s.x, s.y - 100); klang("schatz"); P.stoss(s.x, s.y, 50, GOLD, 40, 340, "~funke", 28); sprich("hufeisen-2"); R.sichern(); }
      };
      s.malen = (B) => { if (s.sicht < 0.03) return; B.norm(); B.ton(null, s.sicht); B.bild("hufeisen", s.x, s.y - 34 - sin(W.zeit * 2.4) * 7, 62 * s.sicht, 0.5, 0.5, 0.4 + 0.6 * abs(cos(W.zeit * 1.3))); };
      s.glanz = (B) => { if (s.sicht < 0.03) return; B.ton("#ffd23e", 0.55 * s.sicht, 1); B.bild("~strahl", s.x, s.y + 4, 520, 0.5, 1, 0.5); B.ton("#fff3b8", 0.5 * s.sicht, 1); B.bild("~strahl", s.x, s.y + 4, 460, 0.5, 1, 0.22); if (Math.random() < 0.3 * s.sicht) P.wurf({ x: s.x + rnd(-30, 30), y: s.y, z: rnd(0, 60), vz: rnd(60, 160), f: "#ffe28a", s: rnd(12, 24), dauer: 1.2 }); };
      s.licht = (B, k) => { if (s.sicht > 0.03) B.schein(s.x, s.y - 60, 240, "#ffd76a", s.sicht * k); };
      sache(s);
    }
  }

  /* Flirrfeen am Leuchtteich: Magie lässt sie zwei Meter gross werden */
  function flirrfee(x, y, i) {
    const s = { x, y, z: 80, h: 74, r: 30, gr: 1, gross: 0, ph: i * 2, magie: true, vorrang: -260 };
    s.treff = () => { s.gross = 9; s.fertig = true; klang("wandel"); P.stoss(x, y, 120, ["#9ff5f0", "#ffb8e6", "#fff"], 40, 320, "~funke", 26); W.streue(x, y + 20, 4); if (!st().merk.fee) { st().merk.fee = 1; sprich("fee-1"); } };
    s.tick = (dt) => { if (s.gross > 0) { s.gross -= dt; if (s.gross <= 0) s.ruhe = 16; } else if (s.ruhe > 0) { s.ruhe -= dt; if (s.ruhe <= 0) s.fertig = false; } s.gr = misch(s.gr, s.gross > 0 ? 4.4 : 1, 1 - Math.exp(-dt * 4)); if (Math.random() < dt * 5) P.wurf({ x: x + rnd(-20, 20) * s.gr, y, z: s.z + rnd(-10, 30), vz: -20, f: wahl(["#9ff5f0", "#ffd0f0", "#fff"]), s: 14, dauer: 0.9 }); };
    s.malen = (B) => { const w = W.zeit * 1.6 + s.ph; B.norm(); B.bild("fee", x + sin(w) * 24, y - s.z * (0.8 + 0.1 * s.gr) + sin(w * 1.7) * 9, s.h * s.gr, 0.5, 0.5, sin(w * 0.5) > 0 ? 1 : -1, sin(W.zeit * 9) * 0.02 + sin(w) * 0.08); };
    s.licht = (B, k) => B.schein(x, y - s.z, 130 * (0.6 + s.gr * 0.5), "#9ff5f0", 0.8 * k);
    return sache(s);
  }

  /* ---- Wilde Einhörner: Wer still steht, dem kommen sie nahe ---- */
  const WILD = [["#ffffff", ["regenbogen"], "#ffd76a"], ["#f7e2c4", ["#8a4b2c", "#f2b263"], "#ffb84a"], ["#dfe9ff", ["#6f86d6", "#c7d6ff"], "#9fb4ff"], ["#ffe6ef", ["#e2679a", "#ffc1d8"], "#ff9ecb"], ["#4f4866", ["#a45be0", "#ff9ecb"], "#c79bff"]];
  function wildes(i, x, y) {
    const [fell, mane, licht] = WILD[i % WILD.length];
    const h = W.reiter("regenbogen", x, y, { ohne: true, horn: 1, fluegel: 0, wild: true, herz: 0, look: { fell, mane, licht, m: null }, K: { ...R.KIND.regenbogen, farbe: licht } });
    h.hornZ = 1;
    h.heim = [x, y];
    h.ki = (_, dt) => {
      const g = W.naechsterHeld(h.p);
      if (!g) return [0, 0];
      const dx = g.a.x - h.p.x, dy = g.a.y - h.p.y, d = hypot(dx, dy);
      if (h.freund > 0) { h.freund -= dt; if (d > 210) return [dx / d, dy / d]; return [0, 0]; }
      const ruhig = g.a.tempo < 0.12;
      if (d < 420 && ruhig && !h.kennt) {
        if (d > 130) return [(dx / d) * 0.45, (dy / d) * 0.45];
        h.herz += dt * 0.8;
        if (Math.random() < dt * 4) P.wurf({ x: h.p.x, y: h.p.y, z: 200, vx: rnd(-30, 30), vz: 70, form: "~herz", f: "#ff7fa8", s: rnd(18, 30), dauer: 1.2, licht: 0 });
        if (h.herz > 2.2) { h.kennt = true; h.freund = 90; klang("schatz"); P.stoss(h.p.x, h.p.y, 150, ["#ff7fa8", "#ffd0e0", "#fff"], 26, 260, "~herz", 26); R.verdiene(5, h.p.x, h.p.y - 200); sprich("wild-2"); st().wilde = (st().wilde || 0) + 1; R.sichern(); }
        return [0, 0];
      }
      if (d < 260 && g.a.tempo > 0.75 && !h.kennt) { h.p.scheu = W.zeit + 1; if (!st().merk.wild) { st().merk.wild = 1; sprich("wild-1"); } return [-dx / d, -dy / d]; }
      if ((h.wart = (h.wart || 0) - dt) < 0) { if (!h.zu) { const w = rnd(0, 6.28); h.zu = [h.heim[0] + cos(w) * 260, h.heim[1] + sin(w) * 150]; } const a = h.zu[0] - h.p.x, b = h.zu[1] - h.p.y, e = hypot(a, b); if (e < 30 || h.wart < -5) { h.zu = null; h.wart = rnd(1, 5); } else return [(a / e) * 0.35, (b / e) * 0.35]; }
      return [0, 0];
    };
    W.freunde.push(h);
    return h;
  }

  /* ---------------------------------------------------------------- *
   *  Freunde
   * ---------------------------------------------------------------- */
  const PLATZ = [[1330, 1560], [1800, 1850], [1010, 1960], [1010, 1700]];
  function freundKi(h) {
    return (_, dt) => {
      const p = h.p;
      if (h.renn) return h.renn(dt);
      if (h.folgt > 0) {
        h.folgt -= dt;
        const g = held().a;
        const w = (h.nr / 4) * PI + 0.5;
        const zx = g.x - cos(w) * 210 * g.dir * 0.8 + (h.nr - 1.5) * 50, zy = g.y + sin(w * 2.2) * 130;
        const d = hypot(zx - p.x, zy - p.y);
        if (d > 1500) { const s = R.B.breit / 2 / R.B.kam.z + 160; p.x = R.B.kam.x + (h.nr % 2 ? s : -s); p.y = g.y + rnd(-100, 100); W.bewege(p, 0.001, 0, 0, 0, {}); }
        h.schuss = max(0, h.schuss - dt);
        if (h.horn && h.schuss <= 0) {
          const z = W.zielListe().filter((a) => !a.nurHeld && !(a.finster && a.r > 80)).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0];
          if (z && hypot(z.x - p.x, z.y - p.y) < 620) { h.schuss = rnd(1.5, 2.3); h.glut = 1; p.dir = z.x > p.x ? 1 : -1; W.zauberBild(h.kind, p.x + p.dir * 78, p.y, p.z + 176, z.x, z.y, (z.z || 0) + (z.h || 80) * 0.45, () => W.treffe(z, h.kind, h)); }
        }
        if (d < 46) return [0, 0];
        const [a, b] = W.richtung(p, zx, zy);
        const v = min(1.25, d / 130);
        return [a * v, b * v];
      }
      if (W.land.id !== "hof") return [0, 0];
      if (!h.zu || h.wart > 0) { h.wart = (h.wart || 0) - dt; if (h.wart <= 0) { const q = PLATZ[h.nr % 4]; h.zu = Math.random() < 0.35 ? [wahl([1080, 1930]), wahl([1840, 2170])] : [q[0] + rnd(-150, 150), q[1] + rnd(-70, 70)]; } return [0, 0]; }
      const d = hypot(h.zu[0] - p.x, h.zu[1] - p.y);
      h.weg = (h.weg || 0) + dt;
      if (d < 40 || h.weg > 12) { h.zu = null; h.weg = 0; h.wart = rnd(1.5, 6); return [0, 0]; }
      const [a, b] = W.richtung(p, h.zu[0], h.zu[1]);
      return [a * 0.6, b * 0.6];
    };
  }
  A.freundeHolen = () => {
    W.freunde.length = 0;
    const da = st().kinder;
    let i = 0;
    for (const k of R.KINDER) {
      if (da.slice(0, st().zwei ? 2 : 1).includes(k.id)) continue;
      const [x, y] = PLATZ[i % 4];
      const h = W.reiter(k.id, x, y, { nr: i, horn: st().horn ? 1 : 0, fluegel: st().horn ? 1 : 0, tempoMax: 400 });
      h.hornZ = h.horn; h.flZ = h.fluegel;
      h.ki = freundKi(h);
      W.freunde.push(h);
      i += 1;
    }
  };
  const echte = () => W.freunde.filter((h) => !h.wild);
  /* Das Glöckchen: Drei Freunde kommen angaloppiert und zaubern mit */
  A.glocke = () => {
    klang("glocke");
    const h = held();
    const s = R.B.breit / 2 / R.B.kam.z + 130;
    const l = echte();
    if (!l.length) return;
    for (const f of l.slice(0, 3)) {
      if (hypot(f.p.x - h.a.x, f.p.y - h.a.y) > 900) { f.p.x = klemm(h.a.x + (f.nr % 2 ? s : -s), 120, W.land.breit - 120); f.p.y = klemm(h.a.y + (f.nr - 1) * 90, 150, W.land.hoch - 120); f.p.fliegt = W.land.lage(1, f.p.x, f.p.y) > 0; if (f.p.fliegt) f.p.z = 70; }
      f.folgt = max(f.folgt || 0, 45); f.schuss = rnd(1, 1.9);
    }
    P.stoss(h.a.x, h.a.y, 200, GOLD, 16, 200);
    if (A.hilfe) A.hilfeKommt();
    else if (A.kap && A.kap.glocke) A.kap.glocke();
    else if (A.ereignis && A.ereignis.glocke) A.ereignis.glocke();
    else sprich("glocke-1");
  };
  A.freundIn = (id, sek = 90) => { const f = echte().find((x) => x.kind === id); if (!f) return false; const h = held(); f.p.x = klemm(h.a.x + 420, 120, W.land.breit - 120); f.p.y = h.a.y + 30; f.folgt = sek; return true; };

  /* ---------------------------------------------------------------- *
   *  Löcher und Gräben
   * ---------------------------------------------------------------- */
  const HINAUS = { regenbogen: "aus-regenbogen", gewitter: "aus-gewitter", eis: "aus-eis", pflanzen: "aus-pflanzen", wasser: "aus-wasser" };
  function falleIn(h, o = {}) {
    if (h.imLoch || h.gefangen) return null;
    if (!h.reitet) { W.sitzt(h); h.p.x = h.m.x; h.p.y = h.m.y; }
    const p = h.p;
    p.fliegt = false; p.vx = p.vy = p.vz = 0; h.klebt = null;
    const s = { x: p.x, y: p.y, t: 0, gr: 0, moos: o.moos, farbe: o.farbe || null, tiefe: p.y - 30, zeigt: false, dreh: 0 };
    h.imLoch = s;
    h.ziel = null;
    s.frei = (magie, wer) => {
      if (s.loest) return;
      s.loest = magie; s.lt = 0;
      klang(`z-${magie}`);
      sprich(HINAUS[magie]);
      if (wer) wer.glut = 1;
    };
    s.tick = (dt) => {
      s.t += dt;
      s.gr = s.loest && s.lt > 1.5 ? max(0, s.gr - dt * 1.6) : min(1, s.gr + dt * 4);
      if (s.t < 0.5) p.z = 60 - s.t * 120 * (s.t * 2);
      if (!s.loest) return;
      s.lt += dt;
      const K = R.KIND[s.loest];
      if (Math.random() < dt * 40) P.wurf({ x: s.x + rnd(-110, 110), y: s.y + rnd(-30, 40), z: rnd(0, 60), vz: rnd(120, 300), f: wahl(K.farben), s: rnd(14, 30), dauer: 1 });
      if (s.lt > 0.55) { const u = klemm((s.lt - 0.55) / 0.95, 0, 1); p.x = s.x + u * 190 * p.dir; p.y = s.y + u * 34; s.hub = sin(u * PI * 0.75) * 150; s.dreh = s.loest === "gewitter" ? u * 6.28 * 2 : 0; if (s.loest === "gewitter") p.dirS = cos(s.dreh); if (u >= 1 && !s.draussen) { s.draussen = true; h.imLoch = null; p.z = 70; p.vz = 0; p.dirS = p.dir; W.ringe.push({ x: p.x, y: p.y, t: 0, d: 0.6, r: 200, f: K.farbe }); P.stoss(p.x, p.y, 60, K.farben, 26, 280); klang("juhu"); if (o.dann) spaeter(0.4, () => o.dann(h)); } }
      if (s.lt > 2.4) s.weg = true;
    };
    s.malen = (B) => {
      const g = s.gr * 1.05, x = s.x, y = s.y + 26;
      const rand = s.moos ? ["#4f7f3a", "#6a9c47", "#89b95a"] : ["#6b5a7e", "#8a78a0", "#a897bf"];
      B.norm();
      for (let i = 0; i < 3; i++) { B.ton(rand[i]); B.bild("~scheibe", x, y, (300 - i * 24) * g, 0.5, 0.5, 1.35, 0, 0.62); }
      B.ton("#1a1026"); B.bild("~scheibe", x, y, 226 * g, 0.5, 0.5, 1.35, 0, 0.62);
      B.ton("#2f2142"); B.bild("~scheibe", x, y + 10, 196 * g, 0.5, 0.5, 1.35, 0, 0.58);
      if (s.farbe) { B.ton(s.farbe, 0.5, 1); B.bild("~schein", x, y, 330 * g, 0.5, 0.5, 1.2, 0, 0.7); }
      const drin = h.imLoch === s;
      // Hilfsmittel der Magie
      if (s.loest) {
        const u = klemm(s.lt / 0.55, 0, 1), aus = klemm((2.2 - s.lt) / 0.5, 0, 1), d = p.dir;
        const pt = []; for (let i = 0; i <= 14; i++) { const v = (i / 14) * u; pt.push(s.x + (v * 250 - 40) * d, s.y + 34 - sin(v * PI * 0.8) * 150 + v * 26); }
        B.norm();
        if (s.loest === "regenbogen") { B.ton(null, aus); B.band(pt, 76, "~bogen", 0); }
        if (s.loest === "eis") for (let i = 1; i <= 7; i++) { const v = i / 7; if (v <= u) { B.ton(null, aus); B.bild("~eisplatte", pt[i * 4], pt[i * 4 + 1] + 8, 62, 0.5, 0.5, 1.2); } }
        if (s.loest === "pflanzen") { B.ton(null, aus); for (const q of [-16, 0, 16]) B.band(pt.map((v, i) => (i % 2 ? v + sin(i + q) * 10 + q * 0.6 : v)), 42, "~ranke", 80); }
        if (s.loest === "wasser") for (let i = 0; i < 3; i++) { B.ton(["#2f8fd0", "#5cc0e6", "#bdf0f6"][i], 0.95 * aus); B.bild("~welle", s.x + d * (60 + (s.lt - 0.4) * 130), s.y + 60, (260 - i * 50) * u, 0.5, 0.94, d); }
        if (s.loest === "gewitter") for (let i = 0; i < 7; i++) { B.ton(["#b9a6e8", "#e6dcff", "#8f78cc"][i % 3], 0.75 * aus); B.bild("~ring", p.x + sin(W.zeit * 9 + i) * 10, s.y + 30 - i * 40 * u, (90 + i * 26) * u, 0.5, 0.5, 1, 0, 0.32); }
      }
      s.zeigt = false;
      if (drin) { B.norm(); const alt = p.z; const zy = p.y; p.z = (s.hub || 0) - 46 + (s.t < 0.5 ? max(0, 60 - s.t * 240) : 0) + (s.loest ? 0 : abs(sin(s.t * 3)) * 6); W.maleReiter(B, h); p.z = alt; p.y = zy; }
      B.norm();
      if (!(s.hub > 40)) for (let i = 0; i < 9; i++) { const w = PI * (0.06 + 0.88 * (i / 8)); B.ton(rand[(i + 1) % 3]); B.bild("~scheibe", x + cos(w) * 172 * g, y + sin(w) * 80 * g + 14, 84 * g, 0.5, 0.5, 1, 0, 0.72); }
    };
    s.licht = (B, k) => B.schein(s.x, s.y, 300, s.farbe || "#c8ffb0", 0.7 * k);
    sache(s);
    klang("fall"); W.ruettel = 7;
    P.stoss(p.x, p.y, 30, s.moos ? ["#6a9c47", "#89b95a", "#4f7f3a"] : ["#a897bf", "#6b5a7e"], 24, 260, "~blatt", 26);
    R.hudNeu();
    return s;
  }
  A.lochZauber = (h, magie) => {
    const s = h.imLoch;
    if (!s) return;
    if (s.farbe) { if (W.zeit > (A.lochSagt || 0)) { A.lochSagt = W.zeit + 4; sprich("graben-2"); } klang("stumpf"); return; }
    s.frei(magie, h);
  };
  A.stumm = (h) => { if (W.zeit > (A.stummT || 0)) { A.stummT = W.zeit + 5; sprich(h.gefangen ? "ball-2" : "fessel-2"); } R.hudPuls("glocke"); };
  A.klebt = () => { if (W.zeit > (A.klebtT || 0)) { A.klebtT = W.zeit + 25; sprich("gommeli-1"); } };

  /* ---- Magiebälleli ---- */
  function ball(opfer, x, y, o = {}) {
    const s = { x, y, z: 60, h: 230, r: 70, magie: true, t: 0, gr: 0, zauber: new Set(), braucht: 3, vorrang: 120 };
    if (opfer) { opfer.gefangen = s; opfer.p.fliegt = false; opfer.ziel = null; }
    s.treff = (m, h) => {
      s.zuck = 1; klang("treffer");
      if (h && h.held !== undefined && s.zauber.size >= 1 && ![...s.zauber].some((q) => q !== m) && !o.leicht) { if (W.zeit > (A.ballT || 0)) { A.ballT = W.zeit + 6; sprich("ball-3"); } R.hudPuls("glocke"); }
      s.zauber.add(m);
      P.stoss(s.x, s.y, 120, R.KIND[m].farben, 18, 240);
      if (s.zauber.size >= (o.braucht || s.braucht)) s.platzt();
    };
    s.platzt = () => { if (s.weg) return; s.weg = true; s.fertig = true; if (opfer) { opfer.gefangen = null; opfer.p.z = 60; } klang("platz"); P.stoss(s.x, s.y, 120, ["#d58bff", "#ff9ecb", "#fff", "#8fd8ff"], 60, 460, ["~funke", "~schein"], 30); W.ringe.push({ x: s.x, y: s.y, t: 0, d: 0.8, r: 280, f: "#d58bff" }); W.streue(s.x, s.y, 5); if (o.dann) spaeter(0.6, o.dann); };
    s.tick = (dt) => { s.t += dt; s.gr = min(1, s.gr + dt * 2.4); s.zuck = max(0, (s.zuck || 0) - dt * 3); if (opfer) { s.x = opfer.p.x; s.y = opfer.p.y; } if (o.auto && s.t > o.auto) s.platzt(); };
    s.tiefe = undefined;
    s.malen = () => {};
    s.glanz = (B) => {
      const g = 270 * s.gr * (1 + sin(W.zeit * 3) * 0.02 + s.zuck * 0.08 * sin(W.zeit * 40));
      const y1 = s.y - 120 - (opfer ? opfer.p.z * 0.6 : 0);
      B.ton("#a34fe0", 0.30, 0.2); B.bild("~scheibe", s.x, y1, g, 0.5, 0.5);
      B.ton("#e6a8ff", 0.65, 0.7); B.bild("~ring", s.x, y1, g, 0.5, 0.5);
      B.ton("#ffffff", 0.75, 0.6); B.bild("~scheibe", s.x - g * 0.2, y1 - g * 0.24, g * 0.13, 0.5, 0.5, 1, 0.5, 0.6);
      for (let i = 0; i < 3; i++) { const an = i < s.zauber.size; B.norm(); B.ton(an ? R.KIND[[...s.zauber][i]].farbe : "#7a6b90", an ? 1 : 0.6); B.bild("~stern", s.x + (i - 1) * 42, y1 - g * 0.5 - 22, 38, 0.5, 0.5); }
      B.norm();
    };
    s.licht = (B, k) => B.schein(s.x, s.y - 110, 330, "#c77bff", 0.8 * k);
    klang("ball");
    return sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Ereignisse der freien Welt
   * ---------------------------------------------------------------- */
  const E = {};
  const kante = (x, y) => { const s = R.B.breit / 2 / R.B.kam.z + 60; const d = Math.random() < 0.5 ? -1 : 1; let a = klemm(x + d * s, 140, W.land.breit - 140); if (abs(a - x) < 380) a = klemm(x - d * s, 140, W.land.breit - 140); return [a, y + rnd(-160, 160)]; };
  const schwer = () => min(3, floor((st().siege || 0) / 4)); // wird ganz langsam etwas mehr

  /* Edelsteine: Ritter hämmern darauf herum */
  E.edel = {
    ort: () => ({ x: O.altar.x, y: O.altar.y + 60 }),
    start(e) {
      e.steine = [];
      const F = ["#ff5f6d", "#5ab0ff", "#ffd23e", "#6fdc8c", "#c08bff"];
      for (let i = 0; i < 5; i++) {
        const w = PI * (0.04 + 0.92 * (i / 4));
        const s = { x: e.x + cos(w) * 230, y: e.y + sin(w) * 90 + 30, h: 74, r: 24, risse: 0, wackel: 0, t: rnd(0, 6), f: F[i] };
        s.tick = (dt) => { s.wackel = max(0, s.wackel - dt * 3); if (e.fertig) { s.ende = (s.ende || 0) + dt; if (s.ende > 7) s.weg = true; } };
        s.malen = (B) => { const g = s.ende > 6 ? max(0.01, 7 - s.ende) : 1; B.norm(); B.ton("#000000", 0.18); B.bild("~scheibe", s.x, s.y, 62, 0.5, 0.5, 1, 0, 0.4); B.norm(); if (s.risse > 5) B.grau(0.8); B.bild(`edel-${i + 1}`, s.x + sin(W.zeit * 60) * 5 * s.wackel, s.y - 14 - sin(W.zeit * 2 + s.t) * 6, s.h * g, 0.5, 0.94, 1, sin(W.zeit * 50) * 0.1 * s.wackel); };
        s.glanz = (B) => { if (s.risse < 6 && !(s.ende > 6)) B.schein(s.x, s.y - 50, 90, s.f, 0.35); };
        s.schlag = () => { s.risse += 1; s.wackel = 1; klang("stein"); P.stoss(s.x, s.y, 50, [s.f, "#fff"], 8, 170, "~schnitz", 12); if (s.risse === 6) klang("stumpf"); };
        e.steine.push(sache(s));
      }
      const n = 3 + min(2, schwer());
      for (let i = 0; i < n; i++) spaeter(0.6 + i * 1.6, () => { if (e.weg) return; const [x, y] = kante(e.x, e.y); const f = W.feind(i === 3 ? "reiter" : "ritter", x, y); f.goal = () => { const s = e.steine.filter((q) => q.risse < 6).sort((a, b) => hypot(a.x - f.x, a.y - f.y) - hypot(b.x - f.x, b.y - f.y))[i % 2 ? 1 : 0] || e.steine[0]; return { x: s.x, y: s.y, nah: 52, schlag: () => s.schlag() }; }; e.feinde.push(f); });
      e.zahl = n;
      return "edel-1";
    },
    tick(e) { return e.t > 2 && e.feinde.length >= e.zahl && e.feinde.every((f) => f.tot || f.leben <= 0); },
    gut(e) { for (const s of e.steine) { s.risse = 0; P.stoss(s.x, s.y, 60, [s.f, "#fff"], 14, 200); } return "edel-2"; },
  };

  /* Fliegende Schurken stehlen die Glitzerkette */
  E.kette = {
    ort: () => ({ x: held().a.x, y: held().a.y }), hier: 1,
    start(e) {
      const h = held();
      const [x, y] = kante(h.a.x, h.a.y);
      const f = W.feind("flieger", x, y); f.schweb = 150; f.vorrang = 60;
      let hat = false, w = 0;
      f.goal = () => {
        if (!hat) { const k = held().a; if (hypot(k.x - f.x, k.y - f.y) < 90) { hat = true; f.kette = true; st().kette = false; R.hudNeu(); klang("klau"); f.v = 250; sprich("kette-1"); } return { x: k.x, y: k.y, nah: 10, direkt: 1 }; }
        w += 0.012; const k = held().a; return { x: k.x + cos(w) * 330, y: k.y + sin(w * 1.4) * 170, nah: 10, direkt: 1 };
      };
      f.leer = true;
      f.ende = () => { W.funkel.push({ x: f.x, y: f.y, z: 130, vx: 0, vy: 0, vz: 180, t: 0, art: "kette", f: "#ffd76a", malen: (B, q, z) => { B.norm(); W.maleKette(B, q.x, q.y - z - 10, 46); }, nimm: () => { st().kette = true; e.hat = true; R.hudNeu(); klang("schatz"); R.verdiene(5, f.x, f.y - 120); } }); };
      e.feinde.push(f);
      if (schwer() > 0) spaeter(2, () => { if (e.weg) return; const [a, b] = kante(h.a.x, h.a.y); const g = W.feind("flieger", a, b); g.schweb = 140; g.goal = () => { const k = held().a; w += 0.004; return { x: k.x - cos(w * 0.8) * 300, y: k.y - sin(w) * 160, nah: 10, direkt: 1 }; }; e.feinde.push(g); });
      return "kette-0";
    },
    ziel: () => W.funkel.find((q) => q.art === "kette") || null, // die Schmetterlinge zeigen, wo sie hinfiel
    tick(e) { return e.hat; },
    gut: () => "kette-2",
    weg() { st().kette = true; R.hudNeu(); },
  };

  /* Magiebälleli fängt eine Freundin … */
  E.ball = {
    ort: () => { const p = wahl([[2300, 2180], [1900, 2480], [2650, 1650], [1000, 2360]]); return { x: p[0], y: p[1] }; },
    start(e) { const f = wahl(echte()); f.folgt = 0; f.p.x = e.x; f.p.y = e.y; f.p.z = 0; e.f = f; e.ball = ball(f, e.x, e.y, { dann: () => { e.gutt = true; f.folgt = 30; } }); return `ball-${f.kind}`; },
    // Wer nicht weiterweiss, bekommt die Hilfe nach einer Weile von selbst
    tick: (e, dt) => { if (e.ball.zauber.size) { e.wart = (e.wart || 0) + dt; if (e.wart > 11 && !e.half) { e.half = 1; A.glocke(); } } return e.gutt; },
    glocke() { sprich("glocke-1"); for (const f of echte()) if (!f.gefangen) f.folgt = 40; },
    gut: () => "ball-4",
    weg(e) { if (e.ball && !e.ball.weg) e.ball.platzt(); },
  };
  /* … oder einen selbst: nur das Glöckchen hilft (zu zweit auch die andere) */
  E.selbst = {
    ort: () => ({ x: held().a.x, y: held().a.y }), hier: 1, darf: () => W.helden.every((h) => h.reitet && !h.p.fliegt && !h.imLoch),
    start(e) { const h = wahl(W.helden); e.h = h; e.ball = ball(h, h.p.x, h.p.y, { leicht: 1, dann: () => { e.gutt = true; } }); for (const f of echte()) f.folgt = 0; R.hudNeu(); spaeter(2.5, () => R.hudPuls("glocke")); return "selbst-1"; },
    tick: (e) => { if (e.t > 22 && !e.half) { e.half = 1; A.glocke(); } return e.gutt; },
    glocke() { sprich("glocke-1"); },
    gut: () => { R.hudNeu(); return "selbst-2"; },
    weg(e) { if (e.ball && !e.ball.weg) e.ball.platzt(); },
  };

  /* Trolle zertrampeln das Fest */
  E.fest = {
    ort: () => ({ x: O.fest.x, y: O.fest.y + 40 }),
    start(e) {
      e.tische = [];
      for (let i = 0; i < 5; i++) { const w = i / 5 * 6.28 + 0.3; const art = ["i-lichter", "i-wimpel", "i-blume", "i-stern", "i-herz"][i]; const s = { x: e.x + cos(w) * 230, y: e.y + sin(w) * 120, h: art === "i-blume" ? 100 : 74, um: 0, art }; s.tick = (dt) => { s.um = misch(s.um, e.fertig ? 0 : s.soll || 0, dt * 6); if (e.fertig && (s.ende = (s.ende || 0) + dt) > 12) s.weg = true; }; s.malen = (B) => { B.norm(); B.bild(art, s.x, s.y, s.h * (s.ende > 11 ? max(0.01, 12 - s.ende) : 1), 0.5, 0.95, 1, s.um * 1.4); }; s.schlag = () => { if (!s.soll) { s.soll = 1; klang("rempler"); P.stoss(s.x, s.y, 40, GOLD, 10, 200, "~schnitz", 14); } }; e.tische.push(sache(s)); }
      const wer = schwer() > 1 ? ["troll", "oger", "ritter"] : ["troll", "ritter", "ritter"];
      wer.forEach((a, i) => spaeter(0.5 + i * 1.4, () => { if (e.weg) return; const [x, y] = kante(e.x, e.y); const f = W.feind(a, x, y); f.goal = () => { const s = e.tische.find((q) => !q.soll) || e.tische[i]; return { x: s.x, y: s.y, nah: 60, schlag: () => s.schlag() }; }; e.feinde.push(f); }));
      e.zahl = wer.length;
      return "fest-1";
    },
    tick(e) { return e.t > 2 && e.feinde.length >= e.zahl && e.feinde.every((f) => f.tot || f.leben <= 0); },
    gut(e) { A.feier(e.x, e.y, 9); return "fest-2"; },
  };

  /* Schwarzes Loch -> Bombe -> Fledermaus, die das Licht wegsaugt */
  E.sauger = {
    ort: () => ({ x: held().a.x, y: held().a.y }), hier: 1,
    start(e) {
      const h = held();
      const x = klemm(h.a.x + h.a.dir * 260, 200, W.land.breit - 200), y = klemm(h.a.y - 60, 260, W.land.hoch - 200);
      const s = { x, y: y - 200, t: 0, boden: 1 };
      s.tick = (dt) => { s.t += dt; if (s.t > 1.5 && !s.bombe) { s.bombe = 1; klang("bumm"); W.ruettel = 12; P.stoss(x, y, 90, ["#2c1c40", "#6b4a9a", "#b28bff", "#111"], 50, 420, ["~wolke", "~funke"], 44); const f = W.feind("sauger", x, y); f.goal = () => { const k = held().a; const w = W.zeit * 0.7; return { x: k.x + cos(w) * 240, y: k.y + sin(w) * 120, nah: 14, direkt: 1 }; }; f.ende = () => { W.saug = 0; W.blitzlicht = 0.8; }; f.vorrang = 40; e.feinde.push(f); } if (s.t > 2.6) s.weg = true; };
      s.malen = (B) => { const g = min(1, s.t * 1.6) * (s.t > 1.7 ? max(0, 1 - (s.t - 1.7) * 1.4) : 1); B.norm(); B.bild("kugel", x, y - 40, 230 * g, 0.5, 0.5, 1, s.t * 4); };
      sache(s);
      return "sauger-1";
    },
    tick(e, dt) { const f = e.feinde[0]; if (!f) return false; if (f.tot || f.leben <= 0) { W.saug = 0; return true; } W.saug = min(0.62, W.saug + dt * 0.12); if (Math.random() < dt * 20) { const w = rnd(0, 6.28); P.wurf({ x: f.x + cos(w) * 260, y: f.y + sin(w) * 130, z: 130, vx: -cos(w) * 300, vy: -sin(w) * 150, f: "#fff2b0", s: 22, dauer: 0.8 }); } return false; },
    gut: () => "sauger-2",
    weg() { W.saug = 0; },
  };

  /* Etwas Schwieriges: ein farbiges, leuchtendes Ding lockt in einen Graben */
  E.graben = {
    ort: () => { const h = held().a; const p = W.land.platz((x, y) => { const d = hypot(x - h.x, y - h.y); return d > 420 && d < 900 && W.land.lage(0, x, y) < -30; }); return p; },
    start(e) {
      const andere = R.KINDER.filter((k) => !W.helden.some((h) => h.kind === k.id));
      const k = wahl(andere);
      e.magie = k.id;
      const s = { x: e.x, y: e.y, h: 40, t: 0 };
      s.tick = (dt) => { s.t += dt; const h = nahe(s, 66); if (h && h.a.z < 60 && !h.gefangen) { s.weg = true; e.h = h; e.loch = falleIn(h, { farbe: k.farbe, dann: () => { e.gutt = true; } }); sprich("graben-1", `graben-${k.id}`); spaeter(1.2, () => A.grabenWahl(e)); } };
      s.malen = (B) => { B.norm(); B.ton(k.farbe); B.bild("~stern", s.x, s.y - 60 - sin(s.t * 3) * 12, 58, 0.5, 0.5, 0.5 + 0.5 * abs(cos(s.t * 2)), s.t); };
      s.glanz = (B) => { B.schein(s.x, s.y - 60, 160, k.farbe, 0.8); if (Math.random() < 0.4) P.wurf({ x: s.x + rnd(-20, 20), y: s.y, z: 60 + rnd(-20, 20), vz: 70, f: wahl(k.farben), s: rnd(14, 26), dauer: 1 }); };
      s.licht = (B, q) => B.schein(s.x, s.y - 40, 260, k.farbe, q);
      sache(s);
      return "graben-0";
    },
    tick: (e) => e.gutt,
    gut: () => "graben-3",
    weg(e) { R.wahlZu(); if (e.loch && e.h && e.h.imLoch === e.loch) e.loch.frei(e.h.kind); },
  };
  A.grabenWahl = (e) => {
    if (!e.h || !e.h.imLoch || e.gutt) return;
    const rest = R.KINDER.filter((k) => k.id !== e.magie).map((k) => k.id).sort(() => Math.random() - 0.5).slice(0, 2);
    const l = [e.magie, ...rest].sort(() => Math.random() - 0.5);
    R.magieWahl(l, (id) => {
      if (id === e.magie) { sprich("graben-2"); klang("stumpf"); return false; }
      const f = echte().find((x) => x.kind === id);
      if (f) { f.p.x = klemm(e.h.p.x - 260, 120, W.land.breit - 120); f.p.y = e.h.p.y + 40; f.p.dir = 1; f.folgt = 12; f.schuss = 5; f.glut = 1; }
      spaeter(0.5, () => { if (e.h.imLoch) e.h.imLoch.frei(id, f); });
      return true;
    });
  };

  /* Gommelis kleben sich an die Einhörner */
  E.gommeli = {
    ort: () => ({ x: held().a.x, y: held().a.y }), hier: 1,
    start(e) { e.zahl = 3 + min(2, schwer()); for (let i = 0; i < e.zahl; i++) spaeter(0.3 + i * 1.1, () => { if (e.weg) return; const [x, y] = kante(held().a.x, held().a.y); e.feinde.push(W.feind("gommeli", x, y)); }); return "gommeli-0"; },
    tick: (e) => e.t > 2 && e.feinde.length >= e.zahl && e.feinde.every((f) => f.tot || f.leben <= 0),
    gut: () => "gommeli-2",
  };

  /* Regen: Wer will, geht in den Stall; die Krone kann ihn beenden */
  E.regen = {
    ort: () => O.stall, start() { W.regenZiel = 1; W.windZiel = 1; return "regen-1"; },
    tick: (e) => e.t > 32 || W.regenZiel === 0, gut: () => { W.regenZiel = 0; W.windZiel = 0.4; return null; }, still: 1, weg() { W.regenZiel = 0; W.windZiel = 0.4; },
  };
  E.moosloch = { ort: () => ({ x: held().a.x, y: held().a.y }), hier: 1, darf: () => W.helden.some((h) => h.a.z < 5 && !h.p.fliegt && h.a.tempo > 0.2 && W.land.lage(1, h.a.x, h.a.y) < -40), start(e) { const h = W.helden.find((q) => q.a.z < 5) || held(); e.loch = falleIn(h, { moos: 1, dann: () => { e.gutt = true; } }); e.h = h; return "moosloch-1"; }, tick: (e) => e.gutt, gut: () => null, weg(e) { if (e.loch && !e.gutt) e.loch.frei(e.h.kind); } };

  A.EREIGNISSE = E;
  A.starte = (art, ort) => {
    if (A.ereignis || A.rennen || !E[art]) return false;
    if (E[art].darf && !E[art].darf()) return false;
    const p = ort || E[art].ort();
    const e = { art, x: p.x, y: p.y, t: 0, feinde: [], def: E[art] };
    A.ereignis = e;
    const satz = E[art].start(e);
    if (satz) sprich(...[].concat(satz));
    klang("gong");
    return true;
  };
  A.beende = (gut) => {
    const e = A.ereignis;
    if (!e) return;
    A.ereignis = null; e.fertig = true;
    if (gut) {
      const s = e.def.gut(e);
      if (s) sprich(...[].concat(s));
      if (!e.def.still) { st().siege = (st().siege || 0) + 1; R.verdiene(5); klang("sieg"); for (const h of W.helden) P.konfetti(h.a.x, h.a.y, 200, R.KIND[h.kind].farben, 26); }
    } else { e.weg = true; if (e.def.weg) e.def.weg(e); for (const f of e.feinde) f.tot = true; }
    A.naechstes = rnd(38, 70);
    R.sichern();
  };

  /* Ein Fest: alle tanzen um den Festbaum, Feuerwerk, Glitzerregen */
  A.feier = (x, y, dauer = 16) => {
    A.fest = { x, y, t: 0, dauer };
    for (const f of echte()) { f.folgt = 0; f.tanz = dauer; const w = f.nr * 1.6; f.renn = () => { const u = W.zeit * 0.55 + w; const zx = x + cos(u) * 260, zy = y + 20 + sin(u) * 130; const dx = zx - f.p.x, dy = zy - f.p.y, d = hypot(dx, dy) || 1; if (d > 1200) { f.p.x = zx; f.p.y = zy; } const v = min(1.1, d / 60); if (f.p.z < 2 && Math.random() < 0.012) { f.p.vz = 420; f.p.z = 1; } return [(dx / d) * v, (dy / d) * v]; }; }
    R.musik("fest");
  };
  function tickFeier(dt) {
    const f = A.fest;
    if (!f) return;
    f.t += dt;
    if (Math.random() < dt * 1.5) feuerwerk(f.x + rnd(-420, 420), f.y - 200, rnd(260, 480));
    if (Math.random() < dt * 5) P.wurf({ x: f.x + rnd(-500, 500), y: f.y + rnd(-200, 200), z: 460, vz: -90, form: "~schnitz", f: wahl(wahl(R.BOGEN)), s: 14, vd: 5, dauer: 3.4, licht: 0, flatter: 1 });
    if (Math.random() < dt * 0.8) W.streue(f.x + rnd(-260, 260), f.y + rnd(-90, 130), 1);
    if (f.t > f.dauer) { A.fest = null; for (const q of echte()) q.renn = null; R.musik("hof"); if (f.dann) f.dann(); }
  }

  /* ---------------------------------------------------------------- *
   *  Das Rennen
   * ---------------------------------------------------------------- */
  const BAHN = R.rennbahn;
  const punkt = (u, spur) => { const w = PI / 2 - u * 2 * PI; return [BAHN.x + cos(w) * (BAHN.rx + spur), BAHN.y + sin(w) * (BAHN.ry + spur * 0.9)]; };
  const lageU = (x, y) => { const w = Math.atan2((y - BAHN.y) / BAHN.ry, (x - BAHN.x) / BAHN.rx); return ((((PI / 2 - w) / (2 * PI)) % 1) + 1) % 1; };
  A.rennenStart = (nurRennen) => {
    if (A.rennen) return;
    if (A.ereignis) A.beende(false);
    const r = { art: nurRennen ? "rennen" : "ueben", ziel: nurRennen ? 2 : 6, start: W.zeit + (nurRennen ? 4.6 : 2.4), laufer: [], t: 0, zeig: 0 };
    A.rennen = r;
    const alle = [...W.helden, ...(nurRennen ? echte().slice(0, 5 - W.helden.length) : [])];
    alle.forEach((h, i) => {
      if (!h.reitet) W.sitzt(h);
      const spur = (i - (alle.length - 1) / 2) * (alle.length > 3 ? 30 : 46);
      const [x, y] = punkt(-0.006 - (i % 2) * 0.008, spur);
      Object.assign(h.p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, dir: 1, fliegt: false });
      const q = { h, spur, u: 0, alt: lageU(x, y) > 0.5 ? lageU(x, y) - 1 : lageU(x, y), runden: 0, los: false };
      q.weg = q.alt;
      h.klebt = null; h.ziel = null; h.folgt = 0;
      r.laufer.push(q);
      if (h.held === undefined) h.renn = () => fahre(q, 1);
    });
    W.springKamera(BAHN.x, BAHN.y + BAHN.ry);
    W.lenken = (h, wx, wy, dt) => {
      const q = r.laufer.find((a) => a.h === h);
      if (!q || W.zeit < r.start || q.da) return [0, 0];
      const s = hypot(wx, wy);
      if (s < 0.12) { q.ruht = (q.ruht || 0) + dt; if (q.ruht > 4 && W.zeit > (r.sagt || 0)) { r.sagt = W.zeit + 9; sprich("rennen-halten"); } return [0, 0]; }
      q.ruht = 0;
      const [x1, y1] = punkt(q.u, 0), [x2, y2] = punkt(q.u + 0.01, 0);
      const tx = x2 - x1, ty = y2 - y1, l = hypot(tx, ty) || 1;
      const quer = (wx * -ty + wy * tx) / l; // links/rechts der Laufrichtung
      q.spur = klemm(q.spur + quer * 150 * dt, -56, 56);
      return fahre(q, 1);
    };
    R.musik("rennen");
    if (nurRennen) { sprich("rennen-2"); [3, 2, 1].forEach((n, i) => spaeter(1.6 + i, () => { R.gross(String(n)); klang("zaehl"); })); spaeter(4.6, () => { R.gross("Los!"); klang("los"); }); } else { sprich("rennen-1"); spaeter(2.4, () => { R.gross("Los!"); klang("los"); }); }
    R.zaehler(0, r.ziel, "hufeisen");
    R.hudNeu();
  };
  function fahre(q, v) {
    if (W.zeit < A.rennen.start || (q.da && q.h.held === undefined && q.nach > 1.2)) return [0, 0];
    const p = q.h.p;
    const [x, y] = punkt(q.u + 0.028, q.spur);
    const dx = x - p.x, dy = (y - p.y) / 0.88, d = hypot(dx, dy) || 1;
    return [(dx / d) * v, (dy / d) * v];
  }
  function tickRennen(dt) {
    const r = A.rennen;
    if (!r) return;
    r.t += dt;
    const helden = r.laufer.filter((q) => q.h.held !== undefined);
    for (const q of r.laufer) {
      const u = lageU(q.h.p.x, q.h.p.y);
      let d = u - (((q.alt % 1) + 1) % 1);
      if (d > 0.5) d -= 1; if (d < -0.5) d += 1;
      q.weg += d; q.alt = u; q.u = u;
      const n = floor(max(0, q.weg));
      if (n > q.runden) {
        q.runden = n;
        if (q.h.held !== undefined && !q.da) { klang(n >= r.ziel ? "sieg" : "runde"); P.stoss(q.h.p.x, q.h.p.y, 120, GOLD, 24, 260); if (q === helden[0] || helden.length === 1) R.zaehler(min(n, r.ziel), r.ziel, "hufeisen"); if (r.art === "ueben" && n < r.ziel && n > 0) { W.streue(q.h.p.x + 120, q.h.p.y, 2); if (n === 3) sprich("rennen-mitte"); } if (n === r.ziel - 1 && r.art === "rennen") sprich("rennen-letzte"); }
        if (n >= r.ziel && !q.da) { q.da = true; q.nach = 0; r.rang = (r.rang || 0) + 1; q.rang = r.rang; }
      }
      if (q.da) q.nach += dt;
      if (q.h.held === undefined) { // die Freunde bleiben in der Nähe; wer durchreitet, gewinnt
        const best = max(...helden.map((a) => a.weg));
        const vor = q.weg - best;
        const ende = best / r.ziel > 0.72;
        q.h.tempoMax = klemm(388 - vor * (ende ? 1500 : 700) + (ende ? -26 : 14) - q.h.nr * 5, 270, ende ? 392 : 430);
        if (r.t % 7 < dt && Math.random() < 0.4) q.spur = rnd(-50, 50);
      }
    }
    if (helden.every((q) => q.da) && !r.aus) {
      r.aus = true;
      spaeter(1.3, () => {
        if (r.art === "ueben") { st().merk.geuebt = 1; R.sichern(); rennenWeg(); sprich("rennen-geuebt"); spaeter(4.5, () => { if (!A.rennen && W.land.id === "hof" && !R.inStube()) A.rennenStart(true); }); return; }
        const rang = min(...helden.map((q) => q.rang));
        rennenWeg();
        st().schleifen.push(rang);
        if (st().schleifen.length > 12) st().schleifen.shift();
        if (rang === 1) {
          const neu = !st().pokal; st().pokal = (st().pokal || 0) + 1;
          R.verdiene(15); klang("fanfare"); sprich(neu ? "rennen-sieg" : "rennen-sieg2"); R.pokalZeigen(); for (let i = 0; i < 6; i++) spaeter(i * 0.5, () => feuerwerk(held().a.x + rnd(-300, 300), held().a.y - 100, rnd(260, 420)));
          if (A.kap && A.kap.pokal) spaeter(4.6, () => A.kap && A.kap.pokal && A.kap.pokal());
        } else { R.verdiene(8); klang("sieg"); sprich("rennen-platz"); }
        R.sichern();
      });
    }
  }
  function rennenWeg() { const r = A.rennen; A.rennen = null; W.lenken = null; for (const q of r.laufer) if (q.h.held === undefined) { q.h.renn = null; q.h.tempoMax = 400; q.h.wart = 2; q.h.zu = null; } R.zaehler(0, 0); R.musik("hof"); R.hudNeu(); A.naechstes = 40; }
  A.rennenWeg = () => { if (A.rennen) rennenWeg(); };

  /* ---------------------------------------------------------------- *
   *  Die Geschichte
   * ---------------------------------------------------------------- */
  const K = {
    springen: {
      ziel: () => { const s = W.sachen.filter((q) => q.art && q.wart && q.y < 2200); const n = A.kap.n || 0; return s[n % 3] || O.reitplatz; },
      start(k) { k.n = 0; sprich("start-1", "start-2"); R.zeigeHand(); R.zaehler(0, 5, "~stern"); },
      stange(h, selbst) { const k = A.kap; k.n += 1; if (k.n > 5) return; R.zaehler(min(5, k.n), 5, "~stern"); if (k.n === 1) { sprich("start-3"); st().knopf.sprung = 1; R.hudNeu(); R.hudPuls("sprung"); } if (selbst && !k.gelobt) { k.gelobt = 1; sprich("start-4"); } if (k.n === 5) { klang("sieg"); P.konfetti(h.a.x, h.a.y, 180, h.K.farben, 40); R.zaehler(0, 0); spaeter(1.2, () => weiter()); } },
    },
    teich: {
      ziel: () => O.teich, start() { sprich("teich-1", "teich-2"); },
      tick(k) {
        if (k.t0) return;
        const h = W.helden.find((q) => hypot(q.a.x - O.teich.x, (q.a.y - 1610) * 1.3) < 170 && q.a.z < 5);
        if (!h) return;
        k.t0 = 1; W.sperre = W.zeit + 9; W.zoomZiel = 1.34;
        W.helden.forEach((q, i) => { if (!q.reitet) W.sitzt(q); q.p.x = 4400 + i * 120; q.p.y = 1600; q.p.dir = i ? -1 : 1; q.ziel = null; spaeter(0.5, () => { q.beugt = true; klang("schluerf"); }); });
        sprich("teich-3");
        const s = sache({ x: 4400, y: 1500, t: 0, tick(dt) { s.t += dt; for (const q of W.helden) if (s.t > 0.7 && s.t < 5 && Math.random() < dt * 40) P.wurf({ x: q.p.x + rnd(-110, 110), y: q.p.y + 10, z: rnd(0, 40), vz: rnd(120, 320), f: wahl(["#9ff5f0", "#fff6c0", "#ffb8e6", ...q.K.farben]), s: rnd(14, 34), dauer: 1.3 }); if (s.t > 7) s.weg = true; }, glanz: (B) => { const g = klemm(s.t - 2.4, 0, 1) * klemm((6 - s.t) / 1.2, 0, 1); for (const q of W.helden) { B.ton("#dffcff", 0.4 * g, 1); B.bild("~strahl", q.p.x, q.p.y + 10, 700, 0.5, 1, 0.8); B.schein(q.p.x, q.p.y - 110, 330, "#c8fff6", 0.5 * g); } } });
        spaeter(3.2, () => { klang("verwandlung"); W.ruettel = 5; for (const q of W.helden) { q.beugt = false; q.horn = 1; q.fluegel = 1; q.p.vz = 420; q.p.z = 2; P.stoss(q.p.x, q.p.y, 180, [...GOLD, ...q.K.farben], 70, 520, ["~funke", "~stern"], 32); W.ringe.push({ x: q.p.x, y: q.p.y, t: 0, d: 1, r: 420, f: "#fff" }); } st().horn = true; for (const f of echte()) { f.horn = 1; f.fluegel = 1; } R.sichern(); });
        spaeter(3.9, () => sprich("teich-4", `magie-${h.kind}`));
        spaeter(8.6, () => { W.zoomZiel = 1; W.sperre = 0; st().knopf.magie = 1; R.hudNeu(); weiter(); });
      },
    },
    zaubern: {
      ziel: () => { const s = W.sachen.filter((q) => q.schlaf && !q.fertig); return s[0] || O.teich; },
      start(k) {
        k.n = 0; R.hudPuls("magie");
        sprich("zauber-1"); R.zaehler(0, 3, "kristall");
        for (const [x, y] of [[4130, 1690], [4730, 1700], [4440, 1860]]) {
          const s = { x, y, h: 150, r: 40, schlaf: 1, magie: true, wach: 0, t: 0 };
          s.treff = (m, h) => { s.fertig = true; k.n += 1; klang("wandel"); P.stoss(x, y, 80, [...R.KIND[m].farben, "#fff"], 40, 380, "~funke", 28); W.streue(x, y + 20, 3); R.zaehler(k.n, 3, "kristall"); if (k.n >= 3) { sprich("zauber-2", "flug-1"); for (let i = 0; i < 5; i++) spaeter(0.4 + i * 0.4, () => feuerwerk(4430 + rnd(-400, 400), 1500, rnd(260, 420))); spaeter(3.4, () => { R.zaehler(0, 0); weiter(); }); } if (h) h.glut = 1; };
          s.tick = (dt) => { s.t += dt; if (s.fertig) s.wach = min(1, s.wach + dt * 2); };
          s.malen = (B) => { B.norm(); B.grau(1 - s.wach); B.bild("kristall", x, y, s.h * (1 + 0.25 * sin(s.wach * PI) + 0.12 * s.wach), 0.5, 0.95, 1, s.fertig ? 0 : sin(s.t * 1.4) * 0.02); if (!s.fertig) { B.norm(); B.ton("#cfd6ff", 0.8); for (let i = 0; i < 2; i++) { const u = (s.t * 0.5 + i * 0.5) % 1; R.zeichenZ(B, x + 40 + u * 30, y - 130 - u * 60, 20 + u * 12, 1 - u); } } };
          s.riss = (B) => B.bild("kristall", 0, 0, s.h, 0.5, 0.95);
          s.licht = (B, q) => { if (s.wach) B.schein(x, y - 60, 340, "#c79bff", s.wach * q); };
          sache(s);
        }
      },
    },
    moosloch: {
      ziel: () => O.hof, start() { sprich("loch-1"); },
      tick(k) {
        if (k.fiel) return;
        const h = W.helden.find((q) => q.a.x < 3560 && q.a.z < 40 && W.land.lage(1, q.a.x, q.a.y) < -30) || (held().a.x < 3000 && held());
        if (!h) return;
        k.fiel = 1;
        falleIn(h, { moos: 1, dann: () => weiter() });
        sprich("loch-2", "loch-3"); spaeter(1, () => R.hudPuls("magie"));
      },
    },
    regen: {
      ziel: () => O.stall, start() { spaeter(1.4, () => { W.regenZiel = 1; W.windZiel = 1.1; klang("donner"); sprich("schlaf-1"); }); st().knopf.ab = 1; R.hudNeu(); },
      tick() { if (W.regenZiel < 1 && W.zeit > 3 && !W.abenteuer.kap.r) { A.kap.r = 1; spaeter(2, () => { if (A.kap && A.kap.id === "regen") W.regenZiel = 1; }); } },
      stube(n) { if (n === "stall" || n === "zimmer") { W.regenZiel = 0; W.windZiel = 0.4; A.kap.r = 0; return "schlafen"; } return null; },
    },
    krone: {
      ziel: () => (A.ereignis ? A.ereignis : O.altar), start(k) {
        W.regen = W.regenZiel = 0; W.windZiel = 0.4;
        st().knopf.krone = 1; W.helden.forEach((h, i) => { st().look[i].krone = 1; });
        P.stoss(held().a.x, held().a.y, 240, GOLD, 50, 340); klang("fanfare"); R.hudNeu(); R.hudPuls("krone");
        sprich("krone-1", "krone-2");
        spaeter(11, () => { k.los = 1; A.starte("edel"); });
      },
      gut() { st().knopf.stecher = 1; st().knopf.glocke = 1; R.hudNeu(); R.hudPuls("stecher"); spaeter(3.5, () => { sprich("stecher-1"); weiter(); }); },
      tick(k) { if (k.los && !A.ereignis && !k.fertig && W.zeit > (k.noch || 0)) { k.noch = W.zeit + 4; A.starte("edel"); } },
    },
    rennen: {
      ziel: () => (A.rennen ? null : O.rennen), start() { spaeter(6, () => sprich("rennen-0")); },
      tick(k, dt) { if (!A.rennen && !k.war && W.helden.some((h) => hypot(h.a.x - O.rennen.x, h.a.y - O.rennen.y) < 170)) { k.war = 1; A.rennenStart(Boolean(st().merk.geuebt)); } if (A.rennen) k.pause = 0; else if (k.war) { k.pause = (k.pause || 0) + dt; if (k.pause > 9) { k.war = 0; k.pause = 0; } } },
      pokal() { weiter(); },
    },
    waffe: {
      ziel: () => O.altar, start() { sprich("waffe-1"); },
      tick(k) {
        if (k.da || A.ereignis) return;
        const h = W.helden.find((q) => hypot(q.a.x - O.altar.x, q.a.y - O.altar.y) < 130);
        if (!h) return;
        k.da = 1; altarWaffen(() => weiter());
      },
    },
    grummoria: {
      ziel: () => (W.land.id === "hof" ? O.gang : grummZiel()), start() { sprich("gang-1"); },
    },
    fest: {
      ziel: () => (W.land.id === "hof" ? O.fest : W.land.dinge.find((d) => d.tor === "hof")), start() { sprich("fest-0"); },
      tick(k) { if (k.da || W.land.id !== "hof" || !nahe(O.fest, 240)) return; k.da = 1; if (A.ereignis) A.beende(false); sprich("fest-3"); klang("fanfare"); A.feier(O.fest.x, O.fest.y, 20); A.fest.dann = () => { weiter(); }; },
    },
    frei: { ziel: () => null, start() { if (!st().fertig.alles) sprich("frei-1"); st().fertig.geschichte = st().fertig.alles = 1; } },
  };
  // Die zweite Hälfte (ab «berge») steht in reitplatz-weite.js
  const REIHE = ["springen", "teich", "zaubern", "moosloch", "regen", "krone", "rennen", "waffe", "grummoria", "fest", "berge", "meer", "insel", "raeuber", "nacht", "pokal", "duester", "fest2", "bauernhof", "steintor", "schule", "show", "ferne", "kino", "himmel", "gras", "bus", "frei"]; // wer schon bei «frei» war, steht jetzt bei der Schule
  A.REIHE = REIHE;
  function weiter() { st().kapitel = min(REIHE.length - 1, st().kapitel + 1); R.sichern(); kapitel(); }
  A.weiter = weiter;
  // Aus den Stuben: «suppe» gekocht, «schicksal» geändert
  A.melde = (was, x) => { if (A.kap && A.kap.melde) A.kap.melde(was, x); };
  function kapitel() { const id = REIHE[st().kapitel]; A.kap = { ...K[id], id }; A.wunsch = null; R.hudNeu(); A.kap.start(A.kap); }
  A.kapitel = kapitel;

  /* Der Pokal steht auf dem Altar; aus seiner Energie wachsen zwei Dinge */
  function altarWaffen(dann) {
    const x = O.altar.x, y = O.altar.y - 60;
    klang("verwandlung"); sprich("waffe-2");
    const s = sache({ x, y: y + 4, t: 0, tick(dt) { s.t += dt; if (Math.random() < dt * 30) P.wurf({ x: x + rnd(-40, 40), y, z: 130 + rnd(0, 60), vz: rnd(80, 220), f: wahl(GOLD), s: rnd(12, 28), dauer: 1 }); if (s.nimmt) { s.nt = (s.nt || 0) + dt; if (s.nt > 5) s.weg = true; } }, malen: (B) => { B.norm(); B.bild("pokal", x, y - 96, 130 * min(1, s.t * 2), 0.5, 0.95); if (s.nimmt) return; for (const [a, w, g] of [["schwert", -1, 120], ["messer", 1, 100]]) { const u = klemm((s.t - 1) / 0.8, 0, 1); B.norm(); B.bild(a, x + w * 150 * u, y - 170 - sin(W.zeit * 2 + w) * 12, g * u, 0.5, 0.5, 1, w < 0 ? -0.2 : W.zeit); } }, glanz: (B) => { B.ton("#ffe28a", 0.4, 1); B.bild("~strahl", x, y - 130, 560, 0.5, 1, 0.7); if (!s.nimmt) for (const w of [-1, 1]) B.schein(x + w * 150, y - 170, 120, w < 0 ? "#ffd23e" : "#9fd8ff", 0.7); }, licht: (B, k) => B.schein(x, y - 100, 420, "#ffe28a", k) });
    spaeter(1.8, () => R.waffenWahl((w) => { st().waffe = w; s.nimmt = w; st().knopf.ab = 1; klang("fanfare"); for (const h of W.helden) if (h.reitet) W.steigAbAuf(h, true); P.stoss(held().a.x, held().a.y, 160, GOLD, 40, 340); sprich(w === "schwert" ? "waffe-schwert" : "waffe-messer", "waffe-3"); R.hudNeu(); R.hudPuls("ab"); R.sichern(); if (dann) spaeter(9, dann); }));
  }
  A.altarWaffen = altarWaffen;

  /* ---- Grummoria ---- */
  const G = { troll: null };
  function grummZiel() {
    const l = W.land;
    const h = held().a;
    const offen = l.dinge.filter((d) => d.id && d.id.startsWith("haus") && !d.befreit);
    if (offen.length) return offen.sort((a, b) => hypot(a.x - h.x, a.y - h.y) - hypot(b.x - h.x, b.y - h.y)).map((d) => ({ x: d.x, y: d.y + 110 }))[0];
    if (!st().fertig.troll) return { x: 2380, y: 1420 };
    if (!st().fertig.koenig) return { x: 3000, y: 1360 };
    return { x: 560, y: 1450 };
  }
  function grummoriaStart() {
    const l = W.land;
    G.koenig = null; G.troll = null; G.zahl = 0;
    for (const d of l.dinge) {
      if (d.id && d.id.startsWith("haus")) {
        if (st().haus.includes(d.id)) { d.befreit = true; d.finster = 0; d.art = d.hell; d.licht = "#ffcf8a"; l.befreie(d.x, d.y + 60, 610); }
        d.braucht = 3;
      }
      if (d.id === "burg") { d.braucht = 1; d.zu = () => !st().fertig.koenig; if (st().fertig.koenig) { d.befreit = true; d.finster = 0; d.art = d.hell; l.befreie(d.x, d.y, 900); } }
    }
    if (st().fertig.koenig) l.befreie(l.breit / 2, l.hoch / 2, 4000);
    R.B.maskeNeu();
    if (st().fertig.koenig) W.dunkelZiel = l.dunkel = 0; else W.dunkelZiel = l.dunkel;
    // Primsel, die kleine Hilfselfe, fliegt mit
    const e = { x: held().a.x + 120, y: held().a.y - 20, t: 0 };
    e.tick = (dt) => { e.t += dt; const h = held().a; e.x = misch(e.x, h.x - h.dir * 120, dt * 2.4); e.y = misch(e.y, h.y - 34, dt * 2.4); };
    e.malen = (B) => { B.norm(); B.bild("elfe", e.x, e.y - 74 - sin(e.t * 3) * 10, 92, 0.5, 0.5, held().a.x > e.x ? 1 : -1, sin(e.t * 2) * 0.06); };
    e.riss = (B) => B.bild("elfe", 30, -20, 80, 0.5, 1);
    e.licht = (B, k) => B.schein(e.x, e.y - 70, 200, "#c8ffb0", 0.7 * k);
    sache(e);
    if (!st().fertig.koenig) { if (!st().merk.grumm) { st().merk.grumm = 1; sprich("grumm-1", "grumm-2"); } else sprich("grumm-5"); } else sprich("grumm-frei");
    if (!st().fertig.koenig) [[2950, 1560], [3170, 1560], [3300, 1430]].forEach(([x, y], i) => { const h = wildes(i + 1, x, y); h.kennt = true; h.fest = true; h.ki = () => [0, 0]; h.fesseln = 1; h.gefesselt = true; });
  }
  A.hausFrei = (d) => {
    if (d.id === "burg") return;
    if (d.id && d.id.startsWith("dhaus")) { A.duesterHaus(d); return; }
    if (d.id && !st().haus.includes(d.id)) st().haus.push(d.id);
    R.sichern();
    const n = st().haus.length;
    if (n === 1) sprich("grumm-3"); else if (n === 6) sprich("grumm-4"); else klang("juhu");
    R.zaehler(n, 6, "h-rosen"); spaeter(3, () => R.zaehler(0, 0));
  };
  function grummoriaTick(dt) {
    const l = W.land;
    const h = held();
    // Ritter und Gommelis schauen aus den finstern Häusern
    G.uhr = (G.uhr || 3) - dt;
    const offen = l.dinge.filter((d) => d.id && d.id.startsWith("haus") && !d.befreit);
    if (G.uhr < 0 && offen.length && W.feinde.length < 3 && !h.imLoch) { G.uhr = rnd(5, 9); const d = offen.sort((a, b) => hypot(a.x - h.a.x, a.y - h.a.y) - hypot(b.x - h.a.x, b.y - h.a.y))[0]; if (hypot(d.x - h.a.x, d.y - h.a.y) < 800) { W.feind(st().merk.gommi ? wahl(["ritter", "gommeli", "ritter"]) : "gommeli", d.x + rnd(-60, 60), d.y + 70); st().merk.gommi = 1; } }
    if (!offen.length && !st().fertig.troll && !G.troll && h.a.x > 1750) { G.troll = [W.feind("troll", 2330, 1400), W.feind("oger", 2560, 1360)]; for (const f of G.troll) f.vorrang = 40; sprich("troll-1"); W.ruettel = 8; klang("bumm"); }
    if (G.troll && G.troll.every((f) => f.tot) && !st().fertig.troll) { st().fertig.troll = 1; sprich("troll-2"); R.sichern(); }
    if (st().fertig.troll && !st().fertig.koenig && !G.koenig && h.a.x > 2660) koenigKommt();
    if (G.phase) G.phase(dt);
  }
  function koenigKommt() {
    const h = held();
    G.koenig = W.feind("koenig", 3010, 1400, { leben: 5 }); const k = G.koenig;
    G.koenigin = W.feind("koenigin", 3200, 1390, { leben: 3 });
    k.leer = true; k.nur = []; G.koenigin.nur = [];
    k.goal = () => ({ x: 3000, y: 1420, nah: 40 }); G.koenigin.goal = () => ({ x: 3190 + sin(W.zeit) * 60, y: 1410, nah: 20 });
    W.zoomZiel = 1.12; W.sperre = W.zeit + 5.2;
    if (A.ereignis) A.beende(false);
    sprich("koenig-1", "koenig-2");
    W.saug = 0.2; klang("donner");
    spaeter(5, () => {
      klang("ball"); W.ruettel = 10; W.zoomZiel = 1;
      for (const q of W.helden) { if (!q.reitet) { W.sitzt(q); q.p.x = q.m.x; q.p.y = q.m.y; } q.entzaubert = 1; q.fesseln = 1; P.stoss(q.p.x, q.p.y, 140, ["#6b4a9a", "#2c1c40", "#b28bff"], 40, 300); }
      sprich("fessel-1"); st().knopf.glocke = 1; R.hudNeu(); spaeter(2.4, () => R.hudPuls("glocke"));
      A.kap = A.kap || {};
      let gerufen = false;
      A.kap.glocke = () => { if (gerufen) return; gerufen = true; sprich("glocke-1"); spaeter(3, () => { const fr = echte().slice(0, 3); fr.forEach((f, i) => spaeter(i * 0.7, () => { f.glut = 1; f.schuss = 4; const q = W.helden[i % W.helden.length]; W.zauberBild(f.kind, f.p.x + f.p.dir * 78, f.p.y, 176, q.p.x, q.p.y, 100, null); })); spaeter(2.8, () => { for (const q of W.helden) { q.entzaubert = 0; q.fesseln = 0; P.stoss(q.p.x, q.p.y, 140, GOLD, 50, 420); } klang("platz"); sprich("fessel-3"); k.nur = null; G.koenigin.nur = null; k.vorrang = 60; A.kap.glocke = null; W.saug = 0.1; R.hudNeu(); }); }); };
      G.phase = (dt) => { G.pt = (G.pt || 0) + dt; if (!gerufen && G.pt > 24) { A.glocke(); } if (k.tot && G.koenigin.tot) { G.phase = null; sieg(); } };
    });
    const sieg = () => {
      W.saug = 0; W.blitzlicht = 1; st().fertig.koenig = 1; R.sichern();
      klang("fanfare"); sprich("koenig-3");
      const b = W.land.dinge.find((d) => d.id === "burg");
      b.zu = null; spaeter(1, () => { b.treffer = 0; b.braucht = 1; b.leer = 1; W.treffe(b, held().kind, held()); W.dunkelZiel = W.land.dunkel = 0; });
      let r = 600; const s = sache({ x: 0, y: 0, tick(dt) { r += dt * 700; if (W.land.befreie(3010, 1300, r)) R.B.maskeNeu(); if (r > 3600) s.weg = true; } });
      spaeter(3.4, () => { for (const f of W.freunde) if (f.gefesselt) { f.fesseln = 0; f.gefesselt = false; f.freund = 60; f.kennt = true; f.fluegel = 1; f.ki = (_, dt) => { const g = held().a; const dx = g.x - f.p.x, dy = g.y - f.p.y, d = hypot(dx, dy); return d > 240 ? [dx / d, dy / d] : [0, 0]; }; P.stoss(f.p.x, f.p.y, 120, GOLD, 30, 320); } klang("platz"); sprich("koenig-4"); R.verdiene(30); for (let i = 0; i < 9; i++) spaeter(i * 0.4, () => feuerwerk(held().a.x + rnd(-400, 400), held().a.y - 100, rnd(260, 460))); });
      spaeter(9, () => { if (REIHE[st().kapitel] === "grummoria") weiter(); });
    };
  }

  /* ---------------------------------------------------------------- *
   *  Die drei Tunnel-Länder
   * ---------------------------------------------------------------- */
  const TOR = { wolken: 20, eis: 35, grau: 50 };
  A.TOR = TOR;
  const naechstes = (l) => { const h = held().a; return l.sort((a, b) => hypot(a.x - h.x, a.y - h.y) - hypot(b.x - h.x, b.y - h.y))[0] || null; };
  function wolkenStart() {
    const z = W.land.dinge.filter((d) => d.art === "wolke");
    const T = { n: 0 };
    z.slice(0, 10).forEach((d) => { W.funkel.push({ x: d.x, y: d.y - 4, z: 215, ruht: true, t: 1, art: "gold", f: "#ffd23e", malen: (B, f, h) => { B.schein(f.x, f.y - h, 90, "#ffd76a", 0.6); B.norm(); B.ton("#ffd23e"); B.bild("~stern", f.x, f.y - h, 66, 0.5, 0.5, 0.35 + 0.65 * abs(cos(W.zeit * 2 + f.x)), 0); }, nimm: () => { T.n += 1; R.verdiene(2); klang("juhu"); R.zaehler(T.n, 10, "~stern"); if (T.n === 10) landFertig("wolken"); } }); });
    R.zaehler(0, 10, "~stern"); sprich("wolken-1");
    T.ziel = () => naechstes(W.funkel.filter((f) => f.art === "gold" && f.nimm));
    T.tick = () => { for (const h of W.helden) { const k = h.a; if (k.z > 6 || k.fliegt || k.vz > 0) continue; W.land.umgebung(k.x, k.y, 90, (d) => { if (d.art === "wolke" && hypot(d.x - k.x, (d.y - k.y) * 1.3) < d.r + 38 && k.vz <= 0 && k.z < 6) { k.vz = 880; k.z = 2; d.vq = 9; klang("wolke"); P.stoss(d.x, d.y, 20, ["#fff", "#ffe3f0"], 10, 160, "~wolke", 30); } }); } };
    return T;
  }
  function eisStart() {
    const T = { n: 0 };
    const arten = [["hase", 66], ["fuchs", 88], ["reh", 128], ["igel", 52], ["eule", 80]];
    arten.forEach(([art, h], i) => {
      const p = [[900, 940], [1360, 760], [1660, 1270], [2050, 860], [1120, 1260]][i];
      const s = { x: p[0], y: p[1], h: 190, r: 46, magie: true, art, t: rnd(0, 6), braucht: 2, n: 0 };
      s.treff = (m) => { s.n += 1; s.zuck = 1; klang("eisknack"); P.stoss(s.x, s.y, 70, ["#e8fbff", "#a5e4fb", "#fff"], 18, 260, ["~schnitz", "~funke"], 22); if (s.n >= s.braucht) { s.fertig = s.weg = true; klang("platz"); T.n += 1; R.zaehler(T.n, 5, "reh"); const t = W.tier(art, s.x, s.y, h); t.v *= 1.5; t.hx = s.x; W.streue(s.x, s.y, 3); if (T.n === 5) landFertig("eis"); else if (T.n === 1) sprich("eis-2"); } };
      s.tick = (dt) => { s.t += dt; s.zuck = max(0, (s.zuck || 0) - dt * 3); };
      s.malen = (B) => { B.norm(); B.blitz("#9fd8f5", 0.45); B.bild(art, s.x, s.y - 14, h, 0.5, 0.96); B.norm(); B.ton(null, 0.62); B.bild("eiskristall", s.x + sin(W.zeit * 50) * 5 * s.zuck, s.y + 8, 210, 0.5, 0.96); };
      s.riss = (B) => B.bild("eiskristall", 0, 0, 200, 0.5, 0.96);
      s.licht = (B, k) => B.schein(s.x, s.y - 80, 260, "#9fe6ff", 0.9 * k);
      sache(s);
    });
    R.zaehler(0, 5, "reh"); sprich("eis-1");
    T.ziel = () => naechstes(W.sachen.filter((s) => s.art && s.braucht && !s.fertig));
    return T;
  }
  function grauStart() {
    const T = { n: 0 };
    sprich("grau-1"); R.zaehler(0, 5, "hase");
    W.land.befreie(held().a.x, held().a.y, 160); R.B.maskeNeu();
    T.ziel = () => naechstes(W.land.dinge.filter((d) => d.stein && !d.erloest));
    T.tick = () => {
      // Wo jemand reitet, kommt die Farbe zurück
      for (const h of W.helden) { const k = h.a; if (hypot(k.x - (h.farbX || 0), k.y - (h.farbY || 0)) > 36) { h.farbX = k.x; h.farbY = k.y; if (W.land.befreie(k.x, k.y, 195)) R.B.maskeNeu(); } }
      for (const d of W.land.dinge) if (d.stein && !d.erloest && W.land.frei(d.x, d.y) > 0.6) { d.erloest = true; d.weg = true; T.n += 1; klang("wandel"); P.stoss(d.x, d.y, 40, GOLD, 30, 300); const t = W.tier("hase", d.x, d.y, 66); t.hx = d.x; W.streue(d.x, d.y, 3); R.zaehler(T.n, 5, "hase"); if (T.n === 5) landFertig("grau"); else if (T.n === 1) sprich("grau-2"); }
    };
    return T;
  }
  function landFertig(id) {
    const neu = !st().fertig[id];
    st().fertig[id] = (st().fertig[id] || 0) + 1;
    klang("fanfare"); R.verdiene(neu ? 25 : 12); sprich(`${id}-gut`); R.sichern();
    if (id === "grau") { let r = 300; const h = held().a; const s = sache({ x: 0, y: 0, tick(dt) { r += dt * 800; if (W.land.befreie(h.x, h.y, r)) R.B.maskeNeu(); if (r > 3200) s.weg = true; } }); }
    for (let i = 0; i < 8; i++) spaeter(i * 0.4, () => feuerwerk(held().a.x + rnd(-380, 380), held().a.y - 100, rnd(260, 440)));
    spaeter(5, () => R.zaehler(0, 0));
    A.wunsch = { x: W.land.dinge.find((d) => d.tor === "hof").x, y: W.land.dinge.find((d) => d.tor === "hof").y + 60 };
  }

  /* ---------------------------------------------------------------- *
   *  Ein Land betreten
   * ---------------------------------------------------------------- */
  A.betrete = (id, x, y) => {
    if (A.ereignis) A.beende(false);
    if (A.rennen) rennenWeg();
    A.fest = null; A.welt = null; A.hilfe = null; A.nacht = null; A.abend = false; A.uhr.length = 0; W.sperre = 0; W.zoomZiel = 1; W.wegweiser = null; R.zaehler(0, 0); R.wahlZu();
    const l = R.baueLand(id);
    const raus = l.dinge.find((d) => d.tor === "hof");
    if (x === undefined) { if (raus) { x = raus.x + 90; y = raus.y + 120; } else { x = O.start.x; y = O.start.y; } }
    W.jahr = st().jahr || "sommer"; W.altJahr = W.jahr; W.welle.r = 99999;
    W.betrete(id, x, y);
    W.helden.forEach((h) => { h.horn = st().horn ? 1 : 0; h.fluegel = h.horn; h.hornZ = h.horn; h.flZ = h.fluegel; });
    A.freundeHolen();
    if (id !== "hof") W.freunde.forEach((f, i) => { f.fort = true; f.p.x = 200; f.p.y = 1000; f.ki = ((alt) => (h, dt) => (h.folgt > 0 || h.renn ? alt(h, dt) : [0, 0]))(f.ki); });
    for (const t of W.tueren) if (t.tor && TOR[t.tor]) { t.preis = () => (st().tore[t.tor] ? 0 : TOR[t.tor]); t.aus = () => st().kapitel < 5; } else if (t.tor === "grummoria") t.aus = () => st().kapitel < 8; else if (t.tor === "duester") t.aus = () => !st().ring; else if (t.stube === "dhaus") t.aus = () => Boolean(t.ding.befreit); else if (t.stube) t.aus = () => st().kapitel < 4;
    if (id === "hof") {
      stange(1240, 1960, 1); stange(1500, 2070, 2); stange(1760, 1960, 3);
      stange(1250, 2590, 2); stange(1660, 2590, 1); stange(1800, 3385, 3);
      if (st().horn) { flirrfee(4180, 1280, 0); flirrfee(4690, 1420, 1); flirrfee(4420, 1190, 2); }
      const n = st().fertig.koenig ? 4 : 2;
      for (let i = 0; i < n; i++) wildes(i, O.wild.x + cos(i * 2) * 260, O.wild.y + 120 + sin(i * 2) * 140);
    } else if (id === "grummoria") { grummoriaStart(); A.welt = { tick: grummoriaTick }; } else if (id === "wolken") A.welt = wolkenStart(); else if (id === "eis") A.welt = eisStart(); else if (id === "grau") A.welt = grauStart();
    A.betreteMehr(id);
    if (id !== "grau") hufeisen();
    R.musik(id === "hof" ? "hof" : id === "duester" ? (st().fertig.schatten ? "hof" : "finster") : id === "grummoria" ? (st().fertig.koenig ? "hof" : "finster") : id === "boese" ? (st().boese.fertig ? "hof" : "finster") : "wunder");
    A.naechstes = 30;
  };

  /* ---- Krone: Wetter und Jahreszeit ---- */
  A.wetter = (was) => {
    const h = held().a;
    if (was === "sonne" && W.nacht) { A.nachtEnde(); return; }
    if (was === "sonne") {
      W.regenZiel = 0; W.windZiel = 0.3; W.blitzlicht = 0.4; klang("sonne");
      P.stoss(h.x, h.y, 240, ["#ffd23e", "#fff3b8"], 40, 420);
      let n = 0;
      for (const t of W.tiere) { if (t.art === "kuh") continue; const dx = t.x - h.x, dy = t.y - h.y, d = hypot(dx, dy) || 1; t.flucht = [dx / d, dy / d]; t.fluchtT = 0; if (d < 1000) n += 1; }
      sprich(n ? "wetter-sonne" : "wetter-sonne2");
      spaeter(45, () => { if (W.land.id !== "hof") return; for (const [art, z, hh] of W.land.art.tiere) for (let i = W.tiere.filter((t) => t.art === art).length; i < z; i++) { const p = W.land.platz((x, y) => !R.B.sicht(x, y, 200)); W.tier(art, p.x, p.y, hh); } });
      if (A.ereignis && A.ereignis.art === "regen") A.beende(true);
    } else if (was === "regen") { W.regenZiel = 1; W.windZiel = 1; klang("donner"); sprich("wetter-regen"); spaeter(40, () => { if (W.regenZiel) { W.regenZiel = 0; W.windZiel = 0.4; } }); } else if (W.land.jahreszeiten) { st().jahr = was; W.jahreszeit(was, h.x, h.y); sprich(`jahr-${was}`); R.sichern(); }
  };

  /* ---- Was der Feldstecher zeigt ---- */
  A.vorschlaege = () => {
    const s = st();
    const l = [];
    const hof = W.land.id === "hof";
    if (!hof) { l.push({ id: "zurueck", bild: "h-hof", ort: () => { const d = W.land.dinge.find((q) => q.tor === "hof"); return { x: d.x, y: d.y + d.ry + 16 }; } }); if ((W.land.id === "grummoria" && !s.fertig.koenig) || (W.land.id === "duester" && REIHE[s.kapitel] === "duester") || W.land.id === "boese") l.unshift({ id: "weiter", bild: "~stern", geschichte: 1 }); if (s.kapitel >= 4 && W.land.dinge.some((q) => q.tor === "haus")) l.push({ id: "altestor", bild: "altes-tor", ort: () => { const d = W.land.dinge.find((q) => q.tor === "haus"); return { x: d.x, y: d.y + d.ry + 16 }; } }); return l; }
    if (REIHE[s.kapitel] !== "frei") l.push({ id: "weiter", bild: "~stern", geschichte: 1 });
    l.push({ id: "springen", bild: "stange-1", ort: () => O.reitplatz });
    if (s.kapitel >= 6) l.push({ id: "rennen", bild: "pokal", ort: () => O.rennen, tu: () => A.rennenStart(s.pokal > 0) });
    l.push({ id: "hufeisen", bild: "hufeisen", ort: () => { const h = held().a; const q = W.sachen.filter((x) => x.hufeisen).sort((a, b) => hypot(a.x - h.x, a.y - h.y) - hypot(b.x - h.x, b.y - h.y))[0]; if (q) q.gezeigt = 1; return q || null; }, gibt: () => W.sachen.some((x) => x.hufeisen) });
    l.push({ id: "boese", bild: "ritter-b", ort: () => null, tu: () => { const a = wahl(["edel", "kette", "fest", "gommeli", "sauger"]); if (A.ereignis) A.beende(false); A.starte(a); } });
    l.push({ id: "wild", bild: "i-statue", ort: () => O.wild });
    l.push({ id: "teich", bild: "fee", ort: () => O.teich });
    l.push({ id: "tunnel", bild: "t-wolken", ort: () => ({ x: O.insel.x, y: O.insel.y + 40 }) });
    if (s.kapitel >= 8) l.push({ id: "grummoria", bild: "d-burg", ort: () => O.gang });
    if (s.pokal) l.push({ id: "waffe", bild: "schwert", ort: () => O.altar, tu: () => altarWaffen(null) });
    l.push({ id: "zimmer", bild: "z-bett", ort: () => W.tueren.find((t) => t.stube === "zimmer") }, { id: "stall", bild: "h-stall", ort: () => O.stall }, { id: "kamera", bild: "z-kamera", ort: () => W.tueren.find((t) => t.stube === "kamera") }, { id: "malen", bild: "z-pinsel", ort: () => W.tueren.find((t) => t.stube === "malen") }, { id: "baeckerei", bild: "h-baecker", ort: () => W.tueren.find((t) => t.stube === "baeckerei") }, { id: "stern", bild: "h-stern", ort: () => W.tueren.find((t) => t.stube === "stern") }, { id: "feen", bild: "h-feen", ort: () => W.tueren.find((t) => t.stube === "feen") });
    if (s.fertig.koenig) l.push({ id: "fest", bild: "festbaum", ort: () => O.fest, tu: () => { A.feier(O.fest.x, O.fest.y, 18); sprich("fest-3"); } });
    A.vorschlaegeMehr(l);
    return l.filter((v) => !v.gibt || v.gibt());
  };
  A.waehle = (v) => { if (v.id === "zimmer" && A.zuerstStall("zimmer")) return; if (v.geschichte) { A.wunsch = null; const z = A.kap.ziel(); if (z) W.wegweiser = { x: z.x, y: z.y }; sprich(`will-${v.id}`); return; } const o = v.ort(); if (!o) { if (v.tu) v.tu(); return; } A.wunsch = { x: o.x, y: o.y, tu: v.tu, id: v.id }; sprich(`will-${v.id}`); };

  /* ---------------------------------------------------------------- *
   *  Takt
   * ---------------------------------------------------------------- */
  A.innen = { sache, nahe, echte, kante, schwer, wildes, flirrfee, held, K, E };
  A.tick = (dt) => {
    for (let i = A.uhr.length - 1; i >= 0; i--) if (W.zeit >= A.uhr[i].t) { const u = A.uhr.splice(i, 1)[0]; u.tu(); }
    if (A.kap && A.kap.tick && (W.land.id === "hof" || A.kap.id === "fest")) A.kap.tick(A.kap, dt);
    if (A.welt && A.welt.tick) A.welt.tick(dt);
    A.tickMehr(dt);
    tickRennen(dt); tickFeier(dt);
    const e = A.ereignis;
    if (e) {
      e.t += dt;
      if (e.def.tick(e, dt)) { const war = e.art; A.beende(!e.schade); if (A.kap && A.kap.id === "krone" && war === "edel" && !A.kap.fertig) { A.kap.fertig = 1; A.kap.gut(); } } else if (e.t > 100) A.beende(false);
    } else if (W.land.id === "hof" && st().kapitel >= 6 && !A.rennen && !A.fest && !A.nacht && !A.abend && !A.hilfe && !(A.kap && A.kap.still) && W.zeit > W.sperre && !R.redet() && !A.weitDraussen()) {
      A.naechstes -= dt;
      if (A.naechstes < 0) {
        if (!A.beutel.length) A.beutel = ["edel", "kette", "ball", "selbst", "fest", "sauger", "graben", "gommeli", "regen", "moosloch", ...(st().kapitel >= 9 ? ["horde", "blitze"] : []), ...(st().kapitel > REIHE.indexOf("raeuber") ? ["raeuber"] : [])].sort(() => Math.random() - 0.5);
        // Hinter den Bergen kommt nur, was überall geschehen kann
        const fern = held().a.x > 5300;
        const nr = fern ? A.beutel.findIndex((q) => E[q].hier) : A.beutel.length - 1;
        const a = nr < 0 ? null : A.beutel.splice(nr, 1)[0];
        if (!a) A.beutel.length = 0;
        if (!A.starte(a)) A.naechstes = 4;
      }
    }
    // Schmetterlinge: Ereignis vor Wunsch vor Geschichte
    let z = null;
    if (e && e.def.ziel && e.def.ziel(e)) z = e.def.ziel(e);
    else if (e && !e.def.hier && !e.def.still && e.t > 0.5) { const f = e.feinde.find((q) => !q.tot); z = hypot(held().a.x - e.x, held().a.y - e.y) > 420 ? e : f || null; if (e.art === "graben" && !e.h) z = e; } else if (A.zielMehr && A.zielMehr()) z = A.zielMehr(); else if (A.stallZiel()) z = A.stallZiel(); else if (A.futterZiel()) z = A.futterZiel(); else if (A.wunsch) z = A.wunsch;
    else if (A.nacht) z = A.nachtZiel();
    else if (A.welt && A.welt.ziel) z = A.welt.ziel();
    else if (A.kap && !A.rennen && !A.fest && !(e && e.def.hier) && (W.land.id === "hof" || A.kap.id === "grummoria" || A.kap.id === "duester" || A.kap.id.startsWith("fest"))) z = A.kap.ziel();
    if (A.wunsch && z === A.wunsch && nahe(A.wunsch, 130)) { const w = A.wunsch; A.wunsch = null; if (w.tu) w.tu(); }
    if (!z || W.helden.some((h) => h.imLoch) || (nahe(z, 120))) W.wegweiser = null;
    else if (!W.wegweiser || W.wegweiser.x !== z.x || W.wegweiser.y !== z.y) W.wegweiser = { x: z.x, y: z.y, neu: 0 };
  };
})();
