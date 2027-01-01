/* =====================================================================
   Reitplatzferien – Alltag auf der Einhorninsel

   Was immer weiterläuft, ohne dass jemand etwas einschaltet:

     · Nach dem Absteigen trabt das Einhorn mal in den Stall, mal kommt
       es mit. Ins Zimmer geht es erst, wenn das Einhorn im Stall ist.
     · Der Knopf mit dem Horn: Führstrick in die Hand – dann bleibt das
       Einhorn sicher dabei, auch bis in den Stall.
     · Futterglitzer und alles andere, was man aufhebt, kommt in die
       Krippe: draussen oder drinnen beim Einhorn.
     · Ein paar Böse streifen immer umher, nur nie dort, wo Kinder und
       Einhörner wohnen.
     · Abend und Nacht kommen von selbst, und die Nacht dauert.
     · Malvina hat vier weitere Einhörner ohne Kinder. Sie spielen
       allein: eines wird unsichtbar, eines liest Fährten, eines löst
       sich in Punkte auf, eines teleportiert durch Glitzerringe.
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const P = W.P;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI } = Math;
  const { held, sache } = A.innen;
  const O = R.ORTE;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const spaeter = A.spaeter;
  const st = () => R.stand;
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const hof = () => W.land && W.land.id === "hof";
  const tuer = (stube) => { const t = W.tueren.find((q) => q.stube === stube); return t ? { x: t.x, y: t.y } : null; };

  /* ---------------------------------------------------------------- *
   *  Das Einhorn: bei mir, am Strick oder im Stall
   * ---------------------------------------------------------------- */
  // Mal trabt es heim, mal kommt es mit – aber nie dreimal hintereinander dasselbe
  A.abgestiegen = (h) => {
    if (!hof() || A.rennen || A.fest || h.m.x > 5300 || weit(h.m, O.stall) > 3200) return;
    const l = (h.mal = h.mal || []);
    let heim = Math.random() < 0.5;
    if (A.stallZuerst || !st().merk.abHeim) heim = true; // will gerade ins Zimmer: dann gleich in den Stall
    else if (!st().merk.abMit) heim = false; else if (l.length > 1 && l[0] === l[1]) heim = !l[0];
    l.unshift(heim); l.length = min(l.length, 2);
    h.stall = heim ? 1 : 0; h.heimT = 0;
    if (heim) { klang("wieher"); spaeter(0.9, () => einmal("abHeim", "ab-heim")); } else spaeter(0.6, () => einmal("abMit", "ab-mit"));
  };
  // Der Knopf mit dem Horn: Führstrick in die Hand – oder wieder loslassen
  A.strickTipp = (h) => {
    if (!h || h.gefangen || h.imLoch || h.wartet || h.aufsteigen || A.rennen) return;
    const g = (st().geschirr[h.kind] = st().geschirr[h.kind] || {});
    if (h.strick) { h.strick = false; klang("ab"); return; }
    if (h.reitet) { if (h.p.z > 10) return; W.steigAbAuf(h, true); if (h.reitet) return; }
    W.ausDemStall(h);
    if (!g.strick) { g.strick = 1; P.stoss(h.p.x, h.p.y, 130, ["#ff7fb0", "#fff0dc", "#ffd34e"], 18, 200); }
    h.strick = true; klang("kleid"); W.ringe.push({ x: h.m.x, y: h.m.y, t: 0, d: 0.5, r: 150, f: "#ff9ecb" });
    einmal("strick", "strick-1"); R.sichern();
  };
  const draussen = (h) => h.reitet || h.stall !== 2;
  let stallT = 0;
  const insZimmer = () => { const t = tuer("zimmer"); if (!t || W.helden.some(draussen)) return; A.wunsch = { x: t.x, y: t.y, id: "zimmer" }; spaeter(0.5, () => sprich("zimmer-frei")); };
  // Trabt das Einhorn von selbst heim, zählt das auch. Und wer es sich anders überlegt, wird nicht ewig zum Stall geschickt.
  function tickStall(dt) {
    if (!A.stallZuerst) return;
    stallT += dt;
    if (!W.helden.some(draussen)) { A.stallZuerst = false; insZimmer(); } else if (stallT > 70) A.stallZuerst = false;
  }
  // Vor der Zimmertür: Steht das Einhorn noch draussen, geht es zuerst in den Stall
  A.zuerstStall = (stube) => {
    if (stube !== "zimmer" || !hof() || !W.helden.some(draussen)) return false;
    A.stallZuerst = true; A.wunsch = null; stallT = 0;
    klang("stumpf"); sprich("zimmer-stall");
    return true;
  };
  A.stallZiel = () => (A.stallZuerst && hof() && !A.ereignis && !A.rennen ? { x: O.stall.x, y: O.stall.y } : null);
  // In den Stall: absteigen, das Einhorn kommt in seine Box, und was man trägt, kommt mit
  A.inDenStall = () => {
    const bringt = [];
    W.helden.forEach((h, i) => {
      if (h.reitet) { Object.assign(h.m, { x: h.p.x, y: h.p.y, z: 0, vx: 0, vy: 0, vz: 0, dir: h.p.dir }); h.p.fliegt = false; h.reitet = false; }
      h.stall = 2; h.strick = false; h.aufsteigen = 0; h.ziel = null; h.klebt = null;
      const d = h.traegt;
      if (d) { bringt.push({ i, art: d.art }); h.traegt = null; d.getragen = false; weg(d); }
    });
    if (A.stallZuerst) { A.stallZuerst = false; A.zimmerFrei = true; }
    return bringt;
  };
  // Wieder draussen: zu Fuss vor der Tür; am Strick kommt das Einhorn mit
  A.ausDemStall = () => {
    W.helden.forEach((h) => { if (h.reitet) return; h.look = null; if (h.strick) { h.stall = 0; Object.assign(h.p, { x: h.m.x - 90 * (h.m.dir || 1), y: h.m.y - 6, z: 0, vx: 0, vy: 0, vz: 0, dir: h.m.dir || 1, fliegt: false }); } });
    if (A.zimmerFrei) { A.zimmerFrei = false; insZimmer(); }
  };
  // Nach dem Schlafen steht man zu Fuss vor dem Haus, das Einhorn ist noch im Stall
  A.ausDemHaus = () => { W.helden.forEach((h) => { h.reitet = false; h.stall = 2; h.strick = false; h.m.x = h.p.x; h.m.y = h.p.y; }); };

  let fussT = 0;
  function tickFuss(dt) {
    // Allein zu Fuss und weit zu gehen? Der Knopf mit dem Einhorn blinkt; gesagt wird es nur einmal.
    const h = held();
    if (h.reitet || h.stall !== 2 || h.wartet || !st().knopf.ab || A.stallZuerst) { fussT = 0; return; }
    const z = W.wegweiser;
    if (z && weit(z, h.a) < 700 && st().merk.pfiff) return;
    fussT += dt;
    if (fussT > 3.5 && !st().merk.pfiff && !R.redet()) { einmal("pfiff", "pfiff-1"); R.hudPuls("ab"); }
    if (fussT > 24) { fussT = 4; R.hudPuls("ab"); }
  }

  /* ---------------------------------------------------------------- *
   *  Die Krippe: Rüebli, Äpfel, Heu – und Futterglitzer
   * ---------------------------------------------------------------- */
  A.krippe = () => { const s = st(); if (!Array.isArray(s.krippe)) s.krippe = Array.from({ length: s.futter || 0 }, (_, i) => (i % 2 ? "e-apfel" : "e-rueebli")); return s.krippe; };
  A.krippeRein = (art) => { const l = A.krippe(); l.push(art); while (l.length > 24) l.shift(); st().futter = l.length; R.sichern(); };
  A.krippeRaus = () => { const l = A.krippe(), a = l.pop(); st().futter = l.length; R.sichern(); return a; }; // zuletzt hinein, zuerst gefressen
  A.krippenGlitzer = () => A.krippe().filter((a) => a === "glitzersack").length;
  // Ein Ding verschwindet und liegt nach einer Weile wieder an seinem Platz
  const weg = (d) => { d.weg = true; if (d.hx === undefined) { d.hx = d.x; d.hy = d.y; } spaeter(50, () => { W.land.versetze(d, d.hx, d.hy); d.weg = false; d.auf = 0; d.va = 0; }); };
  A.sacheWeg = weg;
  A.frisst = (h, art) => { h.eile = max(h.eile || 0, 40); if (art === "glitzersack") h.funkelt = 120; };

  /* ---------------------------------------------------------------- *
   *  Streuner: immer ein paar Böse auf der Insel
   * ---------------------------------------------------------------- */
  // Rund um Haus, Stall und Reitplatz ist es ruhig
  const RUHE = [[1180, 1560, 760, 400], [1500, 2020, 520, 270]];
  const ruhig = (x, y) => RUHE.some(([a, b, r, s]) => ((x - a) / r) ** 2 + ((y - b) / s) ** 2 < 1);
  const imDorn = (o) => ((o.x - 6640) / 720) ** 2 + ((o.y - 900) / 560) ** 2 < 1;
  const streuner = () => W.feinde.filter((f) => f.streuner && !f.tot);
  const wieviele = () => { const k = st().kapitel; return k < 3 ? 0 : k < 6 ? 2 : k < 9 ? 3 : 4; };
  const arten = () => { const k = st().kapitel; return k < 5 ? ["kobold", "ritter"] : k < 9 ? ["oger", "troll", "kobold", "ritter"] : ["oger", "troll", "ork", "kobold", "troll", "oger", "ritter", "reiter"]; };
  const friedlich = () => Boolean(A.rennen || A.fest || (A.nacht && A.nacht.phase === "schleichen"));
  let neuT = 4, letzte = "";
  function streunerZiel(f) {
    const h = W.naechsterHeld(f), d = h ? weit(h.a, f) : 1e9;
    const darf = h && !W.getarnt(h) && !h.imLoch && !h.gefangen && !h.wartet && !h.entzaubert && !friedlich() && !A.ereignis && !A.hilfe && W.zeit > W.sperre && !ruhig(h.a.x, h.a.y) && hypot(h.a.x - f.hx, h.a.y - f.hy) < 900;
    const weitere = W.feinde.filter((q) => q !== f && q.streuner && q.jagt).length;
    if (darf && (f.jagt ? d < 620 : d < (h.reitet ? 420 : 320) && weitere < (h.reitet ? 2 : 1))) {
      if (!f.jagt) { f.jagt = 1; f.vz = 260; f.z = 1; klang("knurr", { laut: 0.7 }); if (!R.redet()) einmal("streuner", "streuner-1"); }
      f.vorrang = 0;
      return { x: h.a.x, y: h.a.y, nah: 74, held: h, v: 0.92 };
    }
    if (f.jagt) { f.jagt = 0; f.zu = null; }
    f.vorrang = -170; f.schlagT = 1;
    if (!f.zu || weit(f.zu, f) < 44 || W.zeit > f.zuT) {
      if (f.zu && !(f.rast > W.zeit)) { f.rast = W.zeit + rnd(1, 3.4); f.zu = null; f.zuT = 0; }
      if (f.rast > W.zeit) return { x: f.x + (f.dirS || 1) * 4, y: f.y, nah: 60 };
      for (let i = 0; i < 9; i++) { const w = rnd(0, 6.28), r = rnd(120, 380), x = f.hx + cos(w) * r, y = f.hy + sin(w) * r * 0.7; if (W.land.lage(1, x, y) < -30 && W.land.lage(4, x, y) > 56 && !ruhig(x, y)) { f.zu = { x, y }; break; } }
      f.zu = f.zu || { x: f.hx, y: f.hy }; f.zuT = W.zeit + 9;
    }
    return { x: f.zu.x, y: f.zu.y, nah: 36, v: 0.5, direkt: true };
  }
  function tickStreuner(dt) {
    const h = held(), l = streuner();
    for (const f of l) if (!W.helden.some((q) => weit(q.a, f) < 2500) || (friedlich() && !R.B.sicht(f.x, f.y, 260)) || (A.rennen && hypot(f.x - R.rennbahn.x, f.y - R.rennbahn.y) < 1100) || (A.fest && weit(f, A.fest) < 700)) f.tot = true;
    if (friedlich() || A.hilfe || W.zeit < W.sperre || imDorn(h.a)) return;
    neuT -= dt;
    if (neuT > 0 || l.length >= wieviele()) return;
    neuT = 1.2;
    let p = null;
    for (let i = 0; i < 24 && !p; i++) {
      const w = rnd(0, 6.28), r = rnd(620, 1500), x = h.a.x + cos(w) * r, y = h.a.y + sin(w) * r * 0.8;
      if (x < 200 || y < 200 || x > W.land.breit - 200 || y > W.land.hoch - 200) continue;
      if (W.land.lage(4, x, y) > 56 && W.land.lage(1, x, y) < -50 && !ruhig(x, y) && !R.B.sicht(x, y - 80, 170) && !l.some((f) => hypot(f.x - x, f.y - y) < 380) && W.land.dinge.every((d) => !d.r || hypot(d.x - x, d.y - y) > d.r + 60)) p = [x, y];
    }
    if (!p) return;
    const welche = arten().filter((a) => a !== letzte);
    letzte = wahl(welche);
    const f = W.feind(letzte, p[0], p[1], { streuner: 1, leise: 1, hx: p[0], hy: p[1], vorrang: -170 });
    f.goal = () => streunerZiel(f);
    f.ende = () => { neuT = rnd(9, 20); };
  }

  /* ---------------------------------------------------------------- *
   *  Tag, Abend und Nacht wechseln von selbst
   * ---------------------------------------------------------------- */
  const TAG = 270, ABEND = 42, NACHT = 300; // Sekunden
  A.TAGESLAUF = { TAG, ABEND, NACHT };
  function tickTag(dt) {
    const s = st(), k = A.kap && A.kap.id;
    if (s.kapitel < 6) return;
    const n = A.nacht;
    if (n) {
      s.uhr = 0;
      if (n.phase === "schleichen") return;
      n.lang = (n.lang || 0) + dt;
      if (n.lang > NACHT - 22 && !n.graut) { n.graut = 1; W.dunkelZiel = 0.34; klang("lehrton"); sprich("nacht-graut"); }
      if (n.lang > NACHT && !R.redet()) A.nachtEnde();
      return;
    }
    if (k === "nacht" || A.abend) return;
    s.uhr = (s.uhr || 0) + dt; // die Sonne wandert auch, während etwas los ist; Abend wird es erst danach
    if (s.uhr < TAG || A.ereignis || A.rennen || A.fest || A.hilfe || (A.kap && A.kap.still) || W.zeit < W.sperre || W.helden.some((h) => h.imLoch || h.gefangen || h.entzaubert)) return;
    if (!R.redet()) { s.uhr = TAG - 6; if (A.starte("abend")) s.uhr = 0; }
  }

  /* ---------------------------------------------------------------- *
   *  Malvinas vier Einhörner ohne Kinder
   * ---------------------------------------------------------------- */
  const DREI = {
    schneewittli: { fell: "#ffffff", mane: ["#2b2036", "#e2394c"], licht: "#ffd9e2", zeichen: "m-nebel", farben: ["#ffffff", "#ffd9e2", "#e2394c", "#cfe4ff"] },
    carla: { fell: "#f7dfb6", mane: ["#9c4a24", "#f6b04a"], licht: "#ffc46a", zeichen: "m-faehrte", farben: ["#ffd34e", "#f6b04a", "#fff0b8", "#e07a3a"] },
    elio: { fell: "#d3e6fb", mane: ["#2c57b8", "#54d6c6"], licht: "#8fd0ff", zeichen: "m-punkte", farben: ["#ff6fa8", "#ffd23e", "#54d6c6", "#5a86e0", "#ff9a3e", "#9a6ad0"] },
    emiliana: { fell: "#f3e6ff", mane: ["#7a3fc4", "#ff8fd0"], licht: "#d9a6ff", zeichen: "m-teleport", farben: ["#c77dff", "#ff8fd0", "#8fd8ff", "#ffffff", "#ffd23e"] },
  };
  R.DREI = DREI;
  R.hatDrei = () => st().kinder.slice(0, st().zwei ? 2 : 1).includes("regenbogen");
  const drei = {};

  // Sein Zeichen schwebt über dem Einhorn, solange es zaubert
  function zeichenUeber(h, dauer = 3) {
    W.effekte.push({ t: 0, dauer, y: 0, malen(B) { const u = min(1, this.t * 4) * klemm((dauer - this.t) * 3, 0, 1); B.norm(); B.bild("~blase", h.p.x, h.p.y - h.p.z - 268 + sin(this.t * 3) * 6, 124 * u, 0.5, 0.5); B.bild(DREI[h.drei].zeichen, h.p.x, h.p.y - h.p.z - 276 + sin(this.t * 3) * 6, 84 * u, 0.5, 0.5); B.norm(); } });
  }
  const frei = (x, y) => x > 180 && y > 200 && x < W.land.breit - 180 && y < W.land.hoch - 160 && W.land.lage(4, x, y) > 56 && W.land.lage(1, x, y) < -40 && W.land.dinge.every((d) => !(d.r > 20) || hypot((d.x - x) / (d.r + 46), (d.y - y) / ((d.ry || d.r * 0.5) + 34)) > 1);
  // Ein freier Platz rund um eine Stelle
  function platzBei(o, von, bis) { for (let i = 0; i < 30; i++) { const w = rnd(0, 6.28), r = rnd(von, bis), x = o.x + cos(w) * r, y = o.y + sin(w) * r * 0.72; if (frei(x, y)) return { x, y }; } return null; }
  const geh = (h, z, v, nah = 40) => { const [dx, dy, d] = W.richtung(h.p, z.x, z.y, hypot(z.x - h.p.x, z.y - h.p.y) < 480, h.fluegel > 0.5); if (d < nah) return null; const s = min(1, d / 110 + 0.25) * v; return [dx * s, dy * s]; };

  /* Punkte: Umriss des Einhorns im 1000er-Kasten, [x, y, Farbe] */
  const UMRISS = (() => {
    const l = [], z = R.zufall(11);
    const strich = (pt, breit, n, f) => { for (let i = 0; i < n; i++) { const u = (i / n) * (pt.length / 2 - 1), k = Math.floor(u), v = u - k; l.push([misch(pt[k * 2], pt[k * 2 + 2], v) + (z() - 0.5) * breit, misch(pt[k * 2 + 1], pt[k * 2 + 3], v) + (z() - 0.5) * breit, f]); } };
    for (let i = 0; i < 44; i++) { const w = i * 2.4, r = Math.sqrt((i + 0.5) / 44); l.push([470 + cos(w) * r * 215, 500 + sin(w) * r * 125, i % 5 ? 0 : 3]); }
    strich([640, 460, 700, 340, 760, 250], 120, 14, 0); strich([740, 250, 820, 290, 890, 350], 90, 12, 0);
    for (const x of [330, 410, 620, 710]) strich([x, 600, x - 12, 760, x, 930], 34, 8, 0);
    strich([250, 460, 170, 560, 150, 740], 90, 14, 1); strich([760, 130, 640, 200, 570, 320, 530, 430], 96, 18, 2); strich([850, 150, 885, 60], 14, 5, 3);
    return l;
  })();
  R.UMRISS = UMRISS;
  // Elio löst sich auf, wirbelt als Punktewolke davon und setzt sich anderswo zusammen
  function punkte(h, ziel, dann) {
    const von = { x: h.p.x, y: h.p.y, d: h.p.dirS < 0 ? -1 : 1 }, nach = { x: ziel.x, y: ziel.y, d: ziel.x > h.p.x ? 1 : -1 };
    const L = DREI.elio, F = [L.fell, L.mane[0], L.mane[1], "#ffd23e"], g = W.S;
    h.weg_ = true; h.klar = 0;
    const teil = UMRISS.map(([x, y, f], i) => ({ x: (x - 480) * g, y: (950 - y) * g, f: i % 3 === 0 ? wahl(L.farben) : F[f], s: rnd(9, 17), v: rnd(0, 0.24), w: rnd(-1, 1), r: rnd(30, 150) }));
    klang("verwandlung"); W.ringe.push({ x: von.x, y: von.y, t: 0, d: 0.7, r: 220, f: L.licht });
    W.effekte.push({
      t: 0, dauer: 2.3, y: 0,
      tick() { if (this.t > 1.5 && !this.halb) { this.halb = 1; klang("funkeln"); } },
      malen(B) {
        for (const q of teil) {
          const u = klemm((this.t - 0.25 - q.v) / 1.4, 0, 1), e = u * u * (3 - 2 * u), bogen = sin(u * PI);
          const x = misch(von.x + q.x * von.d, nach.x + q.x * nach.d, e) + cos(this.t * 7 + q.w * 9) * q.r * bogen, y = misch(von.y, nach.y, e) - q.y - bogen * (110 + q.r) + sin(this.t * 6 + q.w * 7) * q.r * 0.5 * bogen;
          B.ton(q.f, klemm(this.t * 8, 0, 1)); B.bild("~scheibe", x, y, q.s * (1 + 0.5 * bogen), 0.5, 0.5);
        }
        B.norm();
      },
      licht(B) { const u = klemm((this.t - 0.3) / 1.5, 0, 1); B.schein(misch(von.x, nach.x, u), misch(von.y, nach.y, u) - 110, 300, L.licht, 0.7); },
      ende() { h.weg_ = false; h.klar = 1; Object.assign(h.p, { x: nach.x, y: nach.y, z: 0, vx: 0, vy: 0, vz: 260, dir: nach.d, dirS: nach.d, fliegt: false }); W.ringe.push({ x: nach.x, y: nach.y, t: 0, d: 0.6, r: 210, f: L.licht }); P.stoss(nach.x, nach.y, 110, L.farben, 22, 240, "~scheibe", 16); klang("wieher"); if (dann) dann(); },
    });
  }

  const MAGIE = {
    /* Schneewittli macht sich unsichtbar – und Malvina auch, wenn ihr jemand nachläuft */
    schneewittli(h, dt, m) {
      const jaeger = W.feinde.some((f) => f.leben > 0 && f.jagt && weit(f, m.a) < 480);
      h.schleier = max(0, (h.schleier || 0) - dt);
      if (jaeger && !h.schleier && !W.getarnt(m) && !m.imLoch && h.klar > 0.9 && weit(h.p, m.a) < 1400) {
        h.schleier = 34; m.unsichtbar = W.zeit + 10; h.glut = 1; zeichenUeber(h, 4); klang("funkeln");
        for (let i = 0; i < 26; i++) { const u = i / 26; P.wurf({ x: misch(h.p.x, m.a.x, u), y: misch(h.p.y, m.a.y, u), z: 150 + sin(u * PI) * 130, vx: rnd(-30, 30), vz: rnd(-30, 30), f: wahl(DREI.schneewittli.farben), s: rnd(12, 26), dauer: 0.7 + u * 0.8 }); }
        P.stoss(m.a.x, m.a.y, 100, ["#ffffff", "#cfe4ff"], 24, 220);
        if (!R.redet()) einmal("dreiSchleier", "drei-schleier");
      }
      if (h.nebelT > 0) { // unterwegs und nicht zu sehen: nur die Hufspuren verraten es
        h.nebelT -= dt;
        h.klar = misch(h.klar, 0.02, 1 - Math.exp(-dt * 3)); if (h.klar < 0.04) h.klar = 0.02;
        if (h.p.tempo > 0.1 && (h.spurT = (h.spurT || 0) + dt) > 0.13) { h.spurT = 0; h.spurN = (h.spurN || 0) + 1; W.spuren.push({ x: h.p.x + (h.spurN % 2 ? 12 : -12), y: h.p.y + (h.spurN % 2 ? 7 : -7), t: 0, d: 3.2, f: wahl(["#ffffff", "#ffd9e2", "#cfe4ff"]), a: 0.95, s: 24, glut: 0.4 }); }
        if (h.nebelT <= 0) { klang("funkeln"); P.stoss(h.p.x, h.p.y, 120, DREI.schneewittli.farben, 30, 260); h.p.vz = 300; h.p.z = 1; h.zeigtSich = 1; }
        return;
      }
      h.klar = misch(h.klar, 1, 1 - Math.exp(-dt * 4));
      if (h.mt <= 0) { h.mt = rnd(14, 24); h.nebelT = rnd(4, 6.5); h.zu = platzBei(m.a, 180, 420); zeichenUeber(h, 2.4); klang("wandel"); P.stoss(h.p.x, h.p.y, 120, ["#ffffff", "#ffd9e2", "#cfe4ff"], 24, 200); if (nahDran(h, m)) einmal("dreiNebel", "drei-nebel"); }
    },
    /* Carla liest Fährten: goldene Hufspuren führen zu etwas Verstecktem */
    carla(h, dt, m) {
      const f = h.fund;
      if (!f) {
        if (h.mt > 0) return;
        h.mt = rnd(26, 40);
        const eisen = W.sachen.filter((s) => s.hufeisen && !s.weg && weit(s, m.a) < 1700 && weit(s, m.a) > 200).sort((a, b) => weit(a, m.a) - weit(b, m.a))[0];
        const ort = eisen && Math.random() < 0.6 ? { x: eisen.x - 70, y: eisen.y + 10, eisen } : platzBei(m.a, 380, 760);
        if (!ort) return;
        h.fund = { ...ort, t: 0, da: 0 }; zeichenUeber(h, 3.4); klang("wandel"); if (nahDran(h, m)) einmal("dreiFaehrte", "drei-faehrte");
        const pt = W.pfad(h.p.x, h.p.y, ort.x, ort.y, 30); let n = 0;
        for (let i = 2; i < pt.length && n < 70; i += 2) { const dx = pt[i] - pt[i - 2], dy = pt[i + 1] - pt[i - 1], s = hypot(dx, dy); for (let q = 0; q < s && n < 70; q += 36) { const u = q / s; W.spuren.push({ x: pt[i - 2] + dx * u + (n % 2 ? 10 : -10), y: pt[i - 1] + dy * u, t: -0.4 - n * 0.06, d: 14, f: wahl(["#ffd34e", "#f6b04a", "#fff0b8"]), a: 0.95, s: 30, glut: 0.35 }); n += 1; } }
        return;
      }
      f.t += dt;
      if (f.t > 26) { h.fund = null; return; }
      if (!f.da) { h.zu = f; if (weit(h.p, f) < 62) { f.da = 0.01; h.beugt = 1; } return; }
      f.da += dt; h.zu = null; h.p.beuge = misch(h.p.beuge, f.da < 1.9 ? 1 : 0, 1 - Math.exp(-dt * 7));
      if (f.da < 1.9 && Math.random() < dt * 22) P.wurf({ x: h.p.x + h.p.dir * 70 + rnd(-20, 20), y: h.p.y + 4, z: 8, vx: rnd(-90, 90), vz: rnd(90, 210), g: 480, form: "~schnitz", f: wahl(["#a9744a", "#8a5a34", "#7fbf62"]), s: rnd(10, 18), vd: 4, dauer: 0.8, licht: 0 });
      if (f.da > 1.9 && !f.aus) {
        f.aus = 1; h.beugt = 0; h.p.vz = 320; h.p.z = 1; klang("schatz"); klang("wieher");
        if (f.eisen) { f.eisen.gezeigt = 1; P.stoss(f.eisen.x, f.eisen.y, 60, GOLD, 24, 240); } else W.streue(h.p.x + h.p.dir * 80, h.p.y + 10, 5);
        for (let i = 0; i < 5; i++) P.wurf({ x: h.p.x + rnd(-50, 50), y: h.p.y, z: 210, vx: rnd(-30, 30), vz: 80, form: "~herz", f: "#ff7fa8", s: rnd(20, 32), dauer: 1.2, licht: 0 });
      }
      if (f.da > 5) h.fund = null;
    },
    /* Elio löst sich in Punkte auf und ist plötzlich woanders – gern hinter einem Bösen */
    elio(h, dt, m) {
      if (h.mt > 0 || h.weg_) return;
      const b = W.feinde.find((f) => f.leben > 0 && f.jagt && !f.hart && weit(f, m.a) < 560);
      const z = b ? platzBei(b, 90, 170) : platzBei(m.a, 170, 400);
      if (!z) { h.mt = 2; return; }
      h.mt = b ? 12 : rnd(11, 19); zeichenUeber(h, 1); h.zu = null;
      if (nahDran(h, m)) einmal("dreiPunkte", "drei-punkte");
      punkte(h, z, () => { h.wart = rnd(1.5, 3); if (b && b.leben > 0) { b.lahm = 3; b.blitz = 1; b.jagt = 0; P.stoss(b.x, b.y, b.h * 0.6, DREI.elio.farben, 30, 260, "~scheibe", 18); klang("treffer"); } });
    },
  };
  /* ---- Emiliana teleportiert: hinein in den Glitzerring, heraus aus einem anderen ---- */
  // Ein Ring am Boden; «offen» wächst auf und fällt wieder zu
  function maleRing(B, x, y, u, dreh) {
    if (u < 0.02) return;
    B.schein(x, y, 170 * u, "#c77dff", 0.55); B.norm();
    B.ton("#4a2a78", 0.5 * u); B.bild("~scheibe", x, y, 190 * u, 0.5, 0.5, 1, 0, 0.5);
    DREI.emiliana.farben.forEach((f, i) => { B.ton(f, 0.9 * u); B.bild("~ring", x, y, (212 - i * 34 + sin(W.zeit * 5 + i) * 7) * u, 0.5, 0.5, 1, 0, 0.5); });
    for (let i = 0; i < 9; i++) { const w = W.zeit * 2.6 * dreh + i * 0.698, r = 104 * u; B.ton(i % 2 ? "#ffffff" : "#ffd23e", u); B.bild("~stern", x + cos(w) * r, y + sin(w) * r * 0.5 - abs(sin(W.zeit * 3 + i)) * 20, 24, 0.5, 0.5, 1, w); }
    B.norm();
  }
  const funken = (x, y) => { P.stoss(x, y, 110, DREI.emiliana.farben, 34, 330, "~stern", 24); W.ringe.push({ x, y, t: 0, d: 0.6, r: 230, f: "#d9a6ff" }); };
  // Sie selber verschwindet im Ring und steigt anderswo heraus
  function ringSprung(h, ziel, dann) {
    const von = { x: h.p.x, y: h.p.y };
    h.weg_ = true; h.p.vx = h.p.vy = 0; klang("verwandlung");
    W.effekte.push({
      t: 0, dauer: 2.2, y: 0, boden: true,
      tick() {
        if (this.t > 0.45 && !this.fort) { this.fort = 1; h.klar = 0; funken(von.x, von.y); }
        if (this.t > 1.25 && !this.da) { this.da = 1; h.weg_ = false; h.klar = 1; Object.assign(h.p, { x: ziel.x, y: ziel.y, z: 2, vx: 0, vy: 0, vz: 480, fliegt: false }); funken(ziel.x, ziel.y); klang("wieher"); if (dann) dann(); }
      },
      malen(B) { maleRing(B, von.x, von.y, min(1, this.t * 4) * klemm((1.2 - this.t) * 4, 0, 1), 1); maleRing(B, ziel.x, ziel.y, klemm((this.t - 0.7) * 4, 0, 1) * klemm((2.2 - this.t) * 3, 0, 1), -1); },
      ende() { h.weg_ = false; h.klar = 1; },
    });
  }
  // Wohin führt der grosse Ring? Dorthin, wo die Schmetterlinge hinwollen – oder an einen schönen Ort
  function ringZiel(m) {
    const z = W.wegweiser, x = [];
    if (z && weit(z, m.a) > 900) x.push(z);
    x.push(...["teich", "fest", "steintor", "bauernhof", "nett", "bambus", "palast", "wild2"].map((n) => O[n]).filter((o) => o && weit(o, m.a) > 900).sort(() => Math.random() - 0.5));
    for (const o of x) { const p = platzBei(o, 110, 330); if (p) return p; }
    return null;
  }
  let ringe = null;
  // Zwei Ringe, ungefähr eine halbe Minute offen: Wer in den einen geht, kommt beim anderen heraus
  function ringPaar(h, m) {
    const a = platzBei(m.a, 180, 300), b = a && ringZiel(m);
    if (!b) return false;
    if (ringe) ringe.weg = true;
    const s = ringe = { x: a.x, y: a.y, b, t: 0, tiefe: -1, ruh: 0 };
    s.tick = (dt) => {
      s.t += dt; s.ruh = max(0, s.ruh - dt);
      if (s.t > 30 || A.rennen || A.nacht) { s.weg = true; if (ringe === s) ringe = null; return; }
      for (const o of [a, b]) if (R.B.sicht(o.x, o.y, 100) && Math.random() < dt * 16) P.wurf({ x: o.x + rnd(-90, 90), y: o.y + rnd(-36, 36), vz: rnd(70, 190), form: wahl(["~stern", "~funke"]), f: wahl(DREI.emiliana.farben), s: rnd(12, 26), dauer: 1 });
      if (s.drin) { if (W.helden.every((w) => min(weit(w.a, a), weit(w.a, b)) > 120)) s.drin = 0; else s.ruh = max(s.ruh, 0.3); } // erst hinaus, dann wieder hinein
      if (s.ruh || s.t < 0.6 || blaetterZu()) return;
      for (const [o, z] of [[a, b], [b, a]]) {
        const q = W.helden.find((w) => weit(w.a, o) < 72 && w.a.z < 60 && !w.imLoch && !w.gefangen && !w.klebt && !w.aufsteigen);
        if (!q) continue;
        s.ruh = 1; s.drin = 1; s.t = min(s.t, 18); W.sperre = W.zeit + 0.5; W.blitzlicht = 0.8; klang("verwandlung"); funken(o.x, o.y);
        W.helden.forEach((w, i) => { w.ziel = null; for (const k of w.reitet || w.stall !== 2 ? [w.p, w.m] : [w.m]) Object.assign(k, { x: z.x + i * 90 + (k === w.p && !w.reitet ? -90 : 0), y: z.y + i * 20, z: 2, vx: 0, vy: 0, vz: 420, fliegt: false, ueberBerg: 0, ueberWasser: false }); });
        W.springKamera(z.x, z.y); funken(z.x, z.y); spaeter(0.3, () => klang("funkeln"));
        st().teleport = (st().teleport || 0) + 1;
        return;
      }
    };
    s.malen = (B) => { const u = min(1, s.t * 3) * klemm((30 - s.t) * 2, 0, 1); for (const [o, d] of [[a, 1], [b, -1]]) if (B.sicht(o.x, o.y, 200)) maleRing(B, o.x, o.y, u, d); };
    s.licht = (B, k) => { for (const o of [a, b]) B.schein(o.x, o.y, 300, "#c77dff", 0.9 * k); };
    sache(s); klang("verwandlung"); funken(a.x, a.y);
    return true;
  }
  const blaetterZu = () => W.still || W.zeit < W.sperre;
  // Auf Emiliana tippen: gleich geht ein Ring auf
  const tippVorher = A.tipp;
  A.tipp = (h, p) => {
    const e = drei.emiliana, m = W.helden.find((q) => q.kind === "regenbogen");
    if (e && m && !e.fort && !e.weg_ && !A.nacht && hypot(p.x - e.p.x, p.y - (e.p.y - 100)) < 84) { e.mt = 30; e.glut = 1; klang("wieher"); zeichenUeber(e, 2.6); if (ringPaar(e, m)) { st().merk.dreiRing = 1; if (!R.redet()) sprich("drei-ring"); } return true; }
    return tippVorher ? tippVorher(h, p) : false;
  };
  MAGIE.emiliana = (h, dt, m) => {
    if (h.mt > 0 || h.weg_) return;
    h.male = (h.male || 0) + 1;
    // Jedes dritte Mal macht sie einen Ring für alle; hat man ein Ziel, nur wenn es weit weg ist und der Ring hinführt
    const fern = W.wegweiser && weit(W.wegweiser, m.a) > 1500;
    if (!ringe && (fern || (!W.wegweiser && h.male % 3 === 1)) && m.a.tempo < 0.9 && !A.ereignis && ringPaar(h, m)) { h.mt = rnd(30, 44); h.glut = 1; zeichenUeber(h, 3); if (nahDran(h, m)) { if (!einmal("dreiRing", "drei-teleport")) einmal("dreiRing2", "drei-ring"); } return; }
    const z = platzBei(m.a, 170, 420);
    if (!z) { h.mt = 2; return; }
    h.mt = rnd(12, 20); h.zu = null; zeichenUeber(h, 1); ringSprung(h, z, () => { h.wart = rnd(1.5, 3); });
  };
  const nahDran = (h, m) => weit(h.p, m.a) < 620 && !R.redet() && !A.ereignis && R.B.sicht(h.p.x, h.p.y - 80, 0);

  function neuesDrei(id, i) {
    const L = DREI[id], m = W.helden.find((h) => h.kind === "regenbogen");
    const o = platzBei(m.a, 190, 420) || { x: m.a.x + 120 + i * 90, y: m.a.y + 90 };
    const h = W.reiter("regenbogen", o.x, o.y, { ohne: true, wild: true, drei: id, nr: 7 + i, horn: m.pferd ? 1 : m.horn, fluegel: m.pferd ? 1 : m.fluegel, look: { fell: L.fell, mane: L.mane, licht: L.licht, m: null }, K: { ...R.KIND.regenbogen, farbe: L.licht, farben: L.farben } });
    h.hornZ = h.horn; h.flZ = h.fluegel; h.mt = 7 + i * 6; h.wart = rnd(0.5, 3); h.tempoMax = 400;
    h.ki = (_, dt) => {
      const m2 = W.helden.find((q) => q.kind === "regenbogen");
      if (!m2) return [0, 0];
      h.horn = h.fluegel = m2.pferd ? 1 : m2.horn;
      const ruht = st().kapitel < 1 || A.rennen || A.fest || (A.kap && A.kap.id === "regen") || W.zeit < W.sperre;
      if (!ruht) h.mt -= dt;
      const d = weit(h.p, m2.a);
      if (d > 1500 && !h.weg_) { // zu weit weg: nachkommen, ohne dass es jemand sieht
        const s = R.B.breit / 2 / R.B.kam.z + 190, w = rnd(0, 6.28), x = m2.a.x + cos(w) * s, y = m2.a.y + sin(w) * s * 0.6;
        if (frei(x, y) || (h.fluegel && W.land.lage(4, x, y) > 56)) { h.p.x = x; h.p.y = y; h.p.vx = h.p.vy = 0; h.fund = null; h.zu = null; }
      }
      if (!ruht || h.nebelT > 0) MAGIE[id](h, dt, m2); else h.klar = h.weg_ ? 0 : misch(h.klar, 1, 0.1);
      if (h.weg_) return [0, 0];
      if (h.zu) { const g = geh(h, h.zu, h.fund ? 0.95 : h.nebelT > 0 ? 0.6 : 0.55); if (g) { h.zuT = (h.zuT || 0) + dt; if (h.zuT < 12) return g; } h.zu = null; h.zuT = 0; h.wart = rnd(1.5, 5); return [0, 0]; }
      if (h.fund) return [0, 0];
      if (d > 620) { const g = geh(h, m2.a, min(1, d / 900 + 0.3), 300); return g || [0, 0]; }
      h.wart -= dt;
      if (h.wart < 0 && !A.rennen) { h.zu = platzBei(m2.a, 180, 460); h.zuT = 0; if (!h.zu) h.wart = 1; }
      if (Math.random() < dt * 0.05 && h.p.z < 1) { h.p.vz = 380; h.p.z = 1; }
      return [0, 0];
    };
    W.freunde.push(h); drei[id] = h;
    return h;
  }

  /* ---------------------------------------------------------------- *
   *  Anschluss an die Welt
   * ---------------------------------------------------------------- */
  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id);
    for (const k of Object.keys(drei)) delete drei[k];
    ringe = null;
    neuT = 3; A.stallZuerst = false; A.zimmerFrei = false; fussT = 0;
    if (id === "hof" && R.hatDrei()) Object.keys(DREI).forEach((k, i) => neuesDrei(k, i));
  };
  // Rennen und Feste sind am Tag: Dann geht die Sonne auf, und alle sind wach
  for (const was of ["rennenStart", "feier"]) { const alt = A[was]; A[was] = (...a) => { if (A.nacht) A.nachtEnde(); return alt(...a); }; }
  const tickAlt = A.tickMehr;
  A.tickMehr = (dt) => {
    tickAlt(dt);
    for (const k in drei) drei[k].fort = Boolean(A.nacht && A.nacht.phase === "schleichen"); // die schlafen dann auch
    if (!hof() || !W.helden.length) return;
    tickStall(dt); tickFuss(dt); tickStreuner(dt); tickTag(dt);
  };
  A.vorschlaegeMehr = ((alt) => (l) => { alt(l); if (drei.emiliana && !A.nacht) l.push({ id: "emiliana", bild: "m-teleport", ort: () => null, tu: () => { const e = drei.emiliana, m = W.helden.find((q) => q.kind === "regenbogen"); e.mt = 40; const p = platzBei(m.a, 140, 240); if (p) ringSprung(e, p, () => { zeichenUeber(e, 2.6); ringPaar(e, m); }); } }); })(A.vorschlaegeMehr);
  A.alltag = { sache, ruhig, streuner, drei, punkte, ringPaar };
})();
