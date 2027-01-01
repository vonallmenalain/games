/* =====================================================================
   Reitplatzferien – die weite Welt

   Alles, was mit der grossen Landschaft dazukam: Magieräuber, Orks und
   Kobolde, die Einhornkreuzchen und die runden Platten, farbige Blitze,
   die Lehrerinnen, die Nacht, die acht Töggel, Meer und Insel, der
   goldene Ring und das Düsterland – und die Kapitel, die dorthin führen.

   Wer die Magie verliert, läutet das Glöckchen: Drei Einhornmagien
   bringen sie zurück. Nach einer Weile kommt die Hilfe von selbst.
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const P = W.P;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor } = Math;
  const { sache, nahe, echte, kante, schwer, wildes, flirrfee, held, K, E } = A.innen;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const spaeter = A.spaeter;
  const O = R.ORTE;
  const st = () => R.stand;
  const RAUCH = ["#2c1c40", "#6b4a9a", "#1a1026", "#ff4a3a"];
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const kapitelNr = (id) => A.REIHE.indexOf(id);
  const kapitelSchon = (id) => st().kapitel > kapitelNr(id);

  /* ---------------------------------------------------------------- *
   *  Magie weg – und wieder da
   * ---------------------------------------------------------------- */
  A.magieWeg = (h, satz) => {
    if (h.entzaubert || h.imLoch || h.gefangen || h.ninja || h.pferd) return; // ein gewöhnliches Pferd hat keine Magie zu stehlen
    h.entzaubert = 1; h.leucht = 0; h.halt = false;
    const k = h.a;
    klang("magieweg"); W.ruettel = 8;
    W.ringe.push({ x: k.x, y: k.y, t: 0, d: 0.8, r: 320, f: "#ff4a6a" });
    for (let i = 0; i < 44; i++) P.wurf({ x: k.x + rnd(-60, 60), y: k.y, z: k.z + rnd(20, 200), vx: rnd(-160, 160), vz: rnd(160, 460), f: wahl(h.K.farben), s: rnd(14, 32), dauer: rnd(0.7, 1.6) });
    sprich(satz || "weg-1");
    st().knopf.glocke = 1; R.hudNeu();
    spaeter(1.6, () => { if (A.hilfe) R.hudPuls("glocke"); });
    if (!A.hilfe) A.hilfe = { t: 0, gerufen: false };
  };
  A.hilfeKommt = () => {
    const q = A.hilfe;
    if (!q || q.gerufen) return;
    q.gerufen = true;
    sprich("glocke-1");
    spaeter(2.4, () => {
      const l = echte().slice(0, 3);
      l.forEach((f, i) => spaeter(i * 0.65, () => {
        const z = W.helden.find((h) => h.entzaubert) || held();
        f.glut = 1; f.schuss = 5; f.p.dir = z.a.x > f.p.x ? 1 : -1;
        W.zauberBild(f.kind, f.p.x + f.p.dir * 78, f.p.y, f.p.z + 176, z.a.x, z.a.y, z.a.z + 100, () => { klang("treffer"); W.ringe.push({ x: z.a.x, y: z.a.y, t: 0, d: 0.7, r: 230, f: f.K.farbe }); });
      }));
      spaeter(3, () => {
        for (const h of W.helden) if (h.entzaubert) { h.entzaubert = 0; h.schutz = W.zeit + 5; h.leucht = 7; h.glut = 1; P.stoss(h.a.x, h.a.y, 140, [...GOLD, ...h.K.farben], 60, 460, "~funke", 30); W.ringe.push({ x: h.a.x, y: h.a.y, t: 0, d: 0.9, r: 380, f: "#ffffff" }); }
        klang("verwandlung"); sprich("weg-2"); A.hilfe = null; R.hudNeu();
      });
    });
  };

  /* ---------------------------------------------------------------- *
   *  Magieräuber: sechsmal Magie, fünfmal Messer oder dreimal Schwert
   * ---------------------------------------------------------------- */
  function raeuber(art, x, y, heim) {
    const f = W.feind(art, x, y);
    const seite = art === "raeuberin" ? 1 : -1;
    f.vorrang = 50;
    f.stiehlt = (h) => { f.flucht = W.zeit + 4; klang("lach"); A.magieWeg(h); };
    f.goal = () => {
      const h = W.naechsterHeld(f), k = h.a;
      if (heim && hypot(k.x - heim[0], k.y - heim[1]) > heim[2]) return { x: heim[0] + seite * 120, y: heim[1] + 40, nah: 50 };
      if (h.entzaubert || f.flucht > W.zeit) { const w = W.zeit * 0.5 * seite + (seite > 0 ? 0 : PI); return { x: k.x + cos(w) * 430, y: k.y + sin(w) * 230, nah: 20 }; }
      return { x: k.x, y: k.y, nah: 76, held: h };
    };
    return f;
  }

  /* Ein Lichtwegsauger, der um die Heldin kreist */
  A.sauger = (x, y, o = {}) => {
    const f = W.feind("sauger", x, y, o.leben ? { leben: o.leben } : {});
    f.vorrang = 40;
    const staerke = o.staerke || 0.6;
    f.goal = () => { const k = W.naechsterHeld(f).a; const w = W.zeit * 0.8; return { x: k.x + cos(w) * 230, y: k.y + sin(w) * 120, nah: 14, direkt: 1 }; };
    f.tick = (_, dt) => {
      if (weit(W.naechsterHeld(f).a, f) > 1900) { f.tot = true; W.saug = 0; return false; }
      W.saug = min(staerke, W.saug + dt * 0.22);
      if (Math.random() < dt * 20) { const w = rnd(0, 6.28); P.wurf({ x: f.x + cos(w) * 260, y: f.y + sin(w) * 130, z: 130, vx: -cos(w) * 300, vy: -sin(w) * 150, f: "#fff2b0", s: 22, dauer: 0.8 }); }
      return undefined;
    };
    f.ende = () => { W.saug = 0; W.blitzlicht = 0.9; if (o.dann) o.dann(); };
    klang("saug");
    return f;
  };

  /* ---------------------------------------------------------------- *
   *  Einhornkreuzchen: Strahlen schiessen hoch und nehmen die Magie
   * ---------------------------------------------------------------- */
  function kreuz(x, y) {
    const s = { x, y, tiefe: y - 70, ruhe: 0, strahl: 0, kreuz: 1 };
    s.tick = (dt) => {
      s.ruhe = max(0, s.ruhe - dt);
      if (s.strahl) {
        s.strahl += dt;
        if (Math.random() < dt * 50) P.wurf({ x: x + rnd(-90, 90), y: y + rnd(-30, 30), vz: rnd(260, 620), f: wahl(["#ff4a6a", "#ff8a5a", "#c050ff"]), s: rnd(14, 30), dauer: 0.9 });
        if (s.strahl > 0.55 && !s.traf) { s.traf = 1; for (const h of W.helden) if (hypot(h.a.x - x, (h.a.y - y) * 1.3) < 130 && h.a.z < 160) A.magieWeg(h, "kreuz-1"); }
        if (s.strahl > 2.6) { s.strahl = 0; s.ruhe = 12; }
        return;
      }
      if (s.ruhe || A.hilfe || W.zeit < W.sperre) return;
      const h = W.helden.find((q) => hypot(q.a.x - x, (q.a.y - y) * 1.3) < 68 && q.a.z < 24 && !W.getarnt(q) && !q.entzaubert && !q.imLoch && !q.gefangen);
      if (h) { s.strahl = 0.01; s.traf = 0; klang("strahlen"); W.ruettel = 5; }
    };
    s.malen = (B) => { if (!B.sicht(x, y, 160)) return; B.norm(); B.ton("#000000", 0.22); B.bild("~scheibe", x + 8, y + 14, 150, 0.5, 0.5, 1.1, 0, 0.42); B.norm(); if (s.ruhe) B.ton(null, 1, 0); B.bild("kreuz", x, y + 48, 112, 0.5, 0.95); };
    s.glanz = (B) => {
      if (!B.sicht(x, y, 500)) return;
      B.schein(x, y + 8, 130, "#ff3a2a", (s.ruhe ? 0.15 : 0.45 + 0.2 * sin(W.zeit * 4 + x)));
      if (!s.strahl) return;
      const u = klemm(s.strahl / 0.4, 0, 1) * klemm((2.6 - s.strahl) / 0.7, 0, 1);
      [[-78, 14, "#ff4a6a"], [78, 14, "#ff8a3a"], [-40, -18, "#c050ff"], [40, -18, "#ff4a6a"], [0, 26, "#ffb84a"]].forEach(([a, b, f], i) => { B.norm(); B.ton(f, 0.6 * u, 0.6); B.bild("~strahl", x + a, y + b, 820 * u, 0.5, 1, 0.2 + 0.05 * sin(W.zeit * 20 + i)); B.ton("#fff0f0", 0.3 * u, 1); B.bild("~strahl", x + a, y + b, 760 * u, 0.5, 1, 0.05); });
      B.norm();
    };
    s.licht = (B, k) => B.schein(x, y, s.strahl ? 420 : 170, "#ff4a3a", (s.strahl ? 1 : 0.6) * k);
    return sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Runde Platten: Wer draufsteht, weckt eine Statue – und die spuckt
   *  einen Lichtwegsauger aus
   * ---------------------------------------------------------------- */
  function platte(x, y) {
    const s = { x, y, tiefe: y - 80, phase: 0, t: 0, druck: 0, platte: 1 };
    const statue = sache({ x, y: y + 6, hub: 0, h: 260, malen: (B) => { if (statue.hub < 0.02) return; B.norm(); if (s.phase === 3) B.ton(null, 1); B.bild("statue", x, y + 30, statue.h, 0.5, 0.98, 1, s.phase === 1 ? sin(W.zeit * 40) * 0.012 : 0, max(0.02, statue.hub)); }, riss: (B) => { if (statue.hub > 0.02) B.bild("statue", 0, 20, statue.h * statue.hub, 0.5, 0.98); }, glanz: (B) => { if (statue.hub > 0.6 && s.phase < 3) for (const a of [-16, 14]) B.schein(x + a, y - 160, 46, "#ff3a2a", 0.9); }, licht: (B, k) => { if (statue.hub > 0.5) B.schein(x, y - 130, 260, "#ff4a3a", 0.6 * k); } });
    s.tick = (dt) => {
      const drauf = W.helden.find((h) => hypot(h.a.x - x, (h.a.y - y) * 1.3) < 82 && h.a.z < 24 && !h.imLoch && !h.gefangen);
      s.druck = misch(s.druck, drauf && s.phase === 0 ? 1 : 0, 1 - Math.exp(-dt * 10));
      s.t += dt;
      if (s.phase === 0) { if (drauf && W.zeit > W.sperre && !A.hilfe && !W.feinde.some((f) => f.art === "sauger")) { s.phase = 1; s.t = 0; klang("steinrolle"); W.ruettel = 7; einmal("platte", "platte-1"); } } else if (s.phase === 1) {
        if (Math.random() < dt * 30) P.wurf({ x: x + rnd(-90, 90), y: y + rnd(-30, 30), vz: rnd(40, 160), form: "~wolke", f: wahl(["#a7a2a8", "#7f7a84"]), s: rnd(20, 40), sEnd: 60, dauer: 0.9, licht: 0, a: 0.6 });
        statue.hub = klemm((s.t - 0.5) / 0.8, 0, 1) * (1 + 0.12 * sin(klemm((s.t - 0.5) / 0.8, 0, 1) * PI));
        if (s.t > 0.5 && !s.weg1) { s.weg1 = 1; for (const h of W.helden) if (hypot(h.a.x - x, h.a.y - y) < 110) { h.a.vy = 420; h.a.vq = 6; h.ziel = { x: h.a.x + (h.a.x < x ? -60 : 60), y: y + 190, r: 14 }; } }
        if (s.t > 2) { s.phase = 2; s.t = 0; s.weg1 = 0; klang("bumm"); W.ruettel = 10; P.stoss(x, y, 170, RAUCH, 46, 420, ["~wolke", "~funke"], 40); s.f = A.sauger(x, y - 60, { dann: () => { sprich("sauger-2"); } }); einmal("platte2", "platte-2"); }
      } else if (s.phase === 2) { if (!s.f || s.f.tot || s.f.leben <= 0) { s.phase = 3; s.t = 0; if (s.f && s.f.leben <= 0) { P.konfetti(x, y, 180, GOLD, 40); W.streue(x, y + 50, 8); klang("sieg"); } } } else if (s.phase === 3) { statue.hub = max(0, 1 - max(0, s.t - 1.2) * 0.8); if (s.t > 60 && !drauf) { s.phase = 0; s.t = 0; } }
    };
    s.malen = (B) => { if (!B.sicht(x, y, 160)) return; B.norm(); B.ton("#000000", 0.2); B.bild("~scheibe", x + 8, y + 12, 196, 0.5, 0.5, 1.05, 0, 0.5); B.norm(); B.bild("platte", x, y + 6 + s.druck * 8, 118, 0.5, 0.5); };
    s.glanz = (B) => { if (B.sicht(x, y, 200) && s.phase === 0) B.schein(x, y, 100, "#b28bff", 0.3 + 0.2 * sin(W.zeit * 2 + x)); };
    s.licht = (B, k) => B.schein(x, y, 150, "#b28bff", 0.6 * k);
    return sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Farbige Blitze
   * ---------------------------------------------------------------- */
  function blitz(x, y, traf) {
    const f = wahl(R.BOGEN)[0];
    const pt = []; let a = x + rnd(-160, 160);
    for (let i = 0; i <= 9; i++) { const u = i / 9; pt.push(misch(a, x, u ** 1.5) + (i && i < 9 ? rnd(-54, 54) : 0), y - 980 * (1 - u)); }
    const kreis = { t: 0, dauer: 1.75, boden: true, malen: (B) => {
      const u = klemm(kreis.t / 1.15, 0, 1), aus = klemm((1.75 - kreis.t) / 0.5, 0, 1);
      B.ton(f, 0.30 * aus); B.bild("~scheibe", x, y, 230 * u, 0.5, 0.5, 1.25, 0, 0.6);
      B.ton(f, 0.95 * aus); B.bild("~ring", x, y, 236, 0.5, 0.5, 1.25, 0, 0.6);
      B.ton("#ffffff", 0.8 * aus); B.bild("~blitz", x, y, 70 * (0.8 + 0.2 * sin(kreis.t * 18)), 0.5, 0.5);
      if (kreis.t > 1.15) { B.ton("#2c1c40", 0.35 * aus); B.bild("~scheibe", x, y, 150, 0.5, 0.5, 1.25, 0, 0.6); }
    } };
    kreis.tick = () => {
      if (kreis.t < 1.15 || kreis.da) return;
      kreis.da = 1; klang("blitz"); W.blitzlicht = 0.55; W.ruettel = 9;
      P.stoss(x, y, 20, [f, "#ffffff", ...GOLD], 34, 460, "~funke", 28);
      const e = { t: 0, dauer: 0.42, malen: (B) => { const g = klemm((0.42 - e.t) / 0.3, 0, 1); B.ton(f, 0.9 * g, 1); B.band(pt, 74); B.ton(f, g); B.band(pt, 30); B.ton("#ffffff", g); B.band(pt, 12); }, licht: (B) => { B.schein(x, y - 120, 700, f, 1); } };
      W.effekte.push(e);
      const h = W.helden.find((q) => hypot(q.a.x - x, (q.a.y - y) * 1.5) < 120 && !q.imLoch && !q.gefangen);
      if (h && traf) traf(h);
    };
    W.effekte.push(kreis);
  }
  A.blitz = blitz;
  A.weite = { kreuz };
  const hierOrt = () => ({ x: held().a.x, y: held().a.y });
  E.blitze = {
    ort: hierOrt, hier: 1, darf: () => W.land.id === "hof" && !W.nacht,
    start(e) { e.n = 0; e.uhr = 3.2; W.dunkelZiel = 0.34; W.windZiel = 1.3; klang("donner"); return "blitze-1"; },
    tick(e, dt) {
      if (!e.traf) {
        e.uhr -= dt;
        if (e.uhr < 0 && e.n < 15) { e.uhr = rnd(0.7, 1.5); e.n += 1; const k = wahl(W.helden).a; blitz(klemm(k.x + k.vx * 0.9 + rnd(-90, 90), 120, W.land.breit - 120), klemm(k.y + k.vy * 0.9 + rnd(-60, 60), 160, W.land.hoch - 100), (h) => { if (!e.traf && !e.fertig) getroffen(e, h); }); if (e.n % 2) blitz(k.x + rnd(-700, 700), k.y + rnd(-380, 380), (h) => { if (!e.traf && !e.fertig) getroffen(e, h); }); }
        return e.n >= 15 && e.uhr < -1.4;
      }
      e.traf += dt;
      const f = e.feinde[0];
      if (f && (f.tot || f.leben <= 0)) return true;
      if (e.traf > 1 && W.helden.some((h) => weit(h.a, e.haus) < 190)) return true;
      return e.traf > 60;
    },
    ziel: (e) => (e.traf ? e.haus : null),
    gut: (e) => { for (const f of e.feinde) if (!f.tot && f.leben > 0) { f.tot = true; P.stoss(f.x, f.y, f.z, RAUCH, 20, 220); } blitzeWeg(); return e.traf ? "blitze-3" : "blitze-4"; },
    weg: () => blitzeWeg(),
  };
  function blitzeWeg() { W.saug = 0; W.dunkelZiel = W.land.dunkel; W.windZiel = 0.4; W.blitzlicht = 0.7; }
  function getroffen(e, h) {
    e.traf = 0.01;
    // Der nächste sichere Ort: der Stall – oder hinter den Bergen das Bambushaus
    e.haus = h.a.x > 5400 ? (weit(h.a, O.palast) < 900 ? O.palast : O.bambus) : { x: O.stall.x, y: O.stall.y };
    h.a.vq = 9; if (h.a.z < 2) { h.a.vz = 380; h.a.z = 2; }
    h.eile = 14; P.stoss(h.a.x, h.a.y, 120, h.K.farben, 40, 420);
    klang("rempler"); sprich("blitze-2", "blitze-5");
    e.feinde.push(A.sauger(klemm(h.a.x + 320, 200, W.land.breit - 200), h.a.y - 120, { leben: 7, staerke: 0.84 }));
    spaeter(1.4, () => R.hudPuls("magie"));
  }

  /* Orks und Kobolde kommen in einer ganzen Horde */
  E.horde = {
    ort: hierOrt, hier: 1,
    start(e) { const l = ["ork", "kobold", "kobold", "ork", "kobold", "oger"].slice(0, 4 + min(2, schwer())); e.zahl = l.length; l.forEach((a, i) => spaeter(0.4 + i * 1.1, () => { if (e.weg) return; const [x, y] = kante(held().a.x, held().a.y); e.feinde.push(W.feind(a, x, y)); })); return "horde-1"; },
    tick: (e) => e.t > 2 && e.feinde.length >= e.zahl && e.feinde.every((f) => f.tot || f.leben <= 0),
    gut: () => "horde-2",
  };
  /* Ein Magieräuber schleicht um den Hof */
  E.raeuber = {
    ort: hierOrt, hier: 1,
    start(e) { const wer = schwer() > 1 ? ["raeuber", "raeuberin"] : [wahl(["raeuber", "raeuberin"])]; e.zahl = wer.length; wer.forEach((a, i) => spaeter(0.6 + i * 2, () => { if (e.weg) return; const [x, y] = kante(held().a.x, held().a.y); e.feinde.push(raeuber(a, x, y)); })); return "raeuber-5"; },
    tick: (e) => e.t > 2 && e.feinde.length >= e.zahl && e.feinde.every((f) => f.tot || f.leben <= 0),
    glocke() { sprich("glocke-1"); },
    gut: () => "raeuber-4",
  };
  /* Es wird Abend, und die Lehrerin ruft: ab ins Bett – oder heimlich hinaus. Wer draussen bleibt, erlebt die Nacht */
  E.abend = {
    ort: () => ({ x: held().a.x, y: held().a.y }), still: 1, hier: 1, darf: () => W.land.id === "hof" && !W.nacht && !A.weitDraussen(),
    start() { abendAn(); return st().merk.abend ? "abend-1" : ((st().merk.abend = 1), ["abend-1", "abend-2"]); },
    ziel: () => (A.stallZuerst ? O.stall : zimmerTuer()), tick: (e) => e.t > A.TAGESLAUF.ABEND,
    gut: () => { abendAus(); A.nachtStart("reiten"); return null; }, weg() { abendAus(); },
  };
  function abendAn() { A.abend = true; W.dunkelZiel = 0.36; klang("lehrton"); }
  function abendAus() { A.abend = false; if (!W.nacht) W.dunkelZiel = W.land.dunkel; }
  const zimmerTuer = () => { const t = W.tueren.find((q) => q.stube === "zimmer"); return t ? { x: t.x, y: t.y } : null; };

  /* ---------------------------------------------------------------- *
   *  Die beiden Lehrerinnen
   * ---------------------------------------------------------------- */
  const LEHR = [
    { bild: "lehrerin-1", h: 205, tag: [[1090, 1650], [1330, 1660]], nacht: [[1000, 1500], [1390, 1500]], saetze: ["lehr-1a", "lehr-1b", "lehr-1c", "lehr-1d"] },
    { bild: "lehrerin-2", h: 200, tag: [[1890, 1700], [2090, 1800]], nacht: [[900, 1640], [1330, 1640]], saetze: ["lehr-2a", "lehr-2b", "lehr-2c", "lehr-2d"] },
  ];
  function lehrerin(i) {
    const L = LEHR[i];
    const s = { x: L.tag[0][0], y: L.tag[0][1], h: L.h, dir: -1, dirS: -1, nr: 0, gang: rnd(0, 6), wart: rnd(1, 4), redet: 0, lehrerin: i, schlaf: 0 };
    let zu = 1, satz = floor(rnd(0, 4));
    s.nachts = () => Boolean(A.nacht && A.nacht.phase === "schleichen");
    s.da = () => !W.nacht || s.nachts();
    s.tick = (dt) => {
      if (!s.da()) return;
      const p = s.nachts() ? L.nacht : L.tag;
      s.redet = max(0, s.redet - dt);
      s.dirS = misch(s.dirS, s.dir, 1 - Math.exp(-dt * 7));
      const h = W.naechsterHeld(s), d = h ? weit(h.a, s) : 1e9;
      if (s.schlaf > 0) return;
      if (s.nachts()) {
        // Im Lichtkegel der Laterne oder ganz nah: entdeckt
        const dx = (h.a.x - s.x) * s.dir, dy = abs(h.a.y - s.y);
        const reich = max(120, 250 - A.nacht.erwischt * 45);
        if (A.nacht.t > 2.5 && ((dx > 0 && dx < reich && dy < 40 + dx * 0.3) || d < 62)) { entdeckt(s); return; }
      } else {
        if (d < 230 && !h.imLoch) { s.dir = h.a.x > s.x ? 1 : -1; if (!s.redet && !s.ruhe && !R.redet() && !A.ereignis && !A.rennen && !W.still && st().kapitel > 0) { s.redet = 3.4; s.ruhe = 34; klang("lehrton"); sprich(L.saetze[satz % 4]); satz += 1; } }
        s.ruhe = max(0, (s.ruhe || 0) - dt);
        if (d < 230) { s.gang += dt * (s.redet ? 5 : 0); return; }
      }
      s.wart -= dt;
      if (s.wart > 0) { if (s.nachts() && s.wart < 0.8 && s.wart + dt >= 0.8) s.dir = p[zu][0] > s.x ? 1 : -1; return; }
      const zx = p[zu][0] - s.x, zy = p[zu][1] - s.y, z = hypot(zx, zy), v = s.nachts() ? 82 : 70;
      if (z < 8) { zu = 1 - zu; s.wart = s.nachts() ? rnd(1.2, 2.4) : rnd(2, 6); return; }
      s.x += (zx / z) * v * dt; s.y += (zy / z) * v * dt; if (abs(zx) > 6) s.dir = zx > 0 ? 1 : -1; s.gang += dt * 7;
    };
    s.malen = (B) => { if (!s.da() || !B.sicht(s.x, s.y, 220)) return; B.norm(); const b = s.nachts() ? `${L.bild}n` : L.bild; B.bild(b, s.x, s.y - abs(sin(s.gang)) * 6, s.h, 0.5, 0.98, -s.dirS || -1, sin(s.gang) * 0.035 + (s.schlaf ? 0.12 : 0)); if (s.redet > 0.2) { B.norm(); B.bild("~blase", s.x + s.dir * 66, s.y - s.h - 30, 92, 0.5, 0.5); B.ton("#e2679a"); B.bild("~note", s.x + s.dir * 66, s.y - s.h - 38 + sin(W.zeit * 9) * 4, 46, 0.5, 0.5); B.norm(); } if (s.schlaf) for (let k = 0; k < 3; k++) { const u = (W.zeit * 0.45 + k / 3) % 1; R.zeichenZ(B, s.x + 20 + u * 40, s.y - s.h - 10 - u * 80, 20 + u * 16, 1 - u); } };
    s.riss = (B) => { if (s.da()) B.bild(L.bild, 0, 0, s.h, 0.5, 0.98, -s.dirS || -1); };
    s.glanz = (B) => { if (!s.nachts() || s.schlaf) return; B.ton("#ffd98a", 0.34, 1); const w = [s.x + s.dir * 30, s.y - 70]; B.bild("~strahl", w[0], w[1], 330, 0.5, 1, 0.9, (PI / 2 + 0.2) * s.dir); B.schein(s.x + s.dir * 44, s.y - 66, 120, "#ffcf7a", 0.7); };
    s.licht = (B, k) => { if (s.nachts()) { B.schein(s.x + s.dir * 60, s.y - 50, 260, "#ffcf8a", 0.8 * k); B.schein(s.x + s.dir * 170, s.y, 240, "#ffcf8a", 0.6 * k); } };
    return sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Die Nacht
   * ---------------------------------------------------------------- */
  const MONDSTERNE = [[1480, 2060], [2130, 2560], [1470, 3390], [720, 3010], [760, 2330]];
  A.nachtStart = (art) => {
    if (A.ereignis) A.beende(false);
    if (A.nacht || W.land.id !== "hof") return;
    A.abend = false; A.wunsch = null; A.hilfe = null;
    W.nacht = 1; W.dunkelZiel = art === "schleichen" ? 0.56 : 0.68; W.regenZiel = 0; W.windZiel = 0.2;
    R.musik("schlaf"); klang("eule");
    A.nacht = { phase: art === "schleichen" ? "schleichen" : "reiten", t: 0, n: 0, erwischt: 0 };
    for (const f of echte()) { f.fort = true; f.folgt = 0; f.ki = ((alt) => (h, dt) => (h.folgt > 0 || h.renn ? alt(h, dt) : [0, 0]))(f.ki); }
    for (const t of W.tiere) if (t.art !== "eule" && t.art !== "igel" && t.art !== "fuchs" && t.art !== "krebs") { t.zu = null; t.wart = 1e9; }
    if (art === "schleichen") {
      anDieTuer();
      sprich("schleich-1");
      spaeter(4, () => { if (A.nacht && A.nacht.phase === "schleichen") sprich("schleich-2"); });
    } else { mondsterne(true); if (!einmal("nachtVonSelbst", "nacht-frei2") && !R.redet()) sprich("nacht-da"); }
    R.hudNeu();
  };
  function anDieTuer() {
    const t = zimmerTuer() || O.hof;
    W.helden.forEach((h, i) => { h.reitet = false; h.stall = 2; h.strick = false; h.wartet = true; h.ziel = null; h.aufsteigen = 0; h.taste.x = h.taste.y = 0; Object.assign(h.m, { x: t.x + (i ? 70 : -30), y: t.y + 70, z: 0, vx: 0, vy: 0, vz: 0, dir: -1 }); Object.assign(h.p, { x: O.stall.x - 60 + i * 130, y: O.stall.y - 70, z: 0, vx: 0, vy: 0, vz: 0, fliegt: false }); });
    A.nacht.t = 0;
    for (const w of W.tueren) if (hypot(w.x - t.x, w.y - t.y) < 200) w.ruhe = true;
  }
  function entdeckt(s) {
    const n = A.nacht;
    n.t = -3; n.erwischt += 1;
    klang("lehrton"); s.redet = 3; s.dir = held().a.x > s.x ? 1 : -1;
    W.sperre = W.zeit + 2.4; W.ringe.push({ x: held().a.x, y: held().a.y, t: 0, d: 0.7, r: 220, f: "#ffcf7a" });
    if (n.erwischt >= 3) { // Dreimal ist genug: Da schlafen die beiden selber ein
      sprich("schleich-4"); for (const q of W.sachen) if (q.lehrerin !== undefined) q.schlaf = 1; return;
    }
    sprich(s.lehrerin ? "schleich-3b" : "schleich-3a");
    spaeter(2.3, () => { if (!A.nacht || A.nacht.phase !== "schleichen") return; const alt = A.nacht.erwischt; anDieTuer(); A.nacht.erwischt = alt; P.stoss(held().a.x, held().a.y, 60, GOLD, 12, 140); });
  }
  /* Fünf freie Plätze rund um die Reiterin, auf ihrer Seite der Berge */
  function sternplaetze() {
    const h = held().a, l = W.land, west = h.x < 5250, aus = [];
    for (let v = 0; v < 400 && aus.length < 5; v++) {
      const w = rnd(0, 6.28), r = rnd(460, 1700), x = h.x + cos(w) * r, y = h.y + sin(w) * r * 0.85;
      if (x < 240 || y < 300 || x > l.breit - 240 || y > l.hoch - 240 || (x < 5250) !== west) continue;
      if (l.lage(4, x, y) < 56 || l.lage(1, x, y) > -50 || aus.some((q) => hypot(q[0] - x, q[1] - y) < 430)) continue;
      if (l.dinge.some((d) => d.r > 20 && hypot(d.x - x, d.y - y) < d.r + 70)) continue;
      aus.push([x, y]);
    }
    return aus.length === 5 ? aus : MONDSTERNE;
  }
  function mondsterne(nah) {
    const n = A.nacht;
    n.n = 0; n.runde = (n.runde || 0) + 1;
    R.zaehler(0, 5, "~stern");
    (nah ? sternplaetze() : MONDSTERNE).forEach(([x, y], i) => {
      const s = { x, y, t: i, mondstern: 1, hoch: nah ? 900 + i * 260 : 0 };
      s.tick = (dt) => {
        s.t += dt;
        if (s.hoch > 0) { // ein neuer Mondstern fällt vom Himmel
          s.hoch = max(0, s.hoch - dt * 640);
          if (s.hoch < 900 && Math.random() < dt * 26) P.wurf({ x: x + s.hoch * 0.3 + rnd(-14, 14), y, z: 70 + s.hoch, vz: 60, f: wahl(["#fff6c2", "#bcd2ff", "#ffffff"]), s: rnd(14, 30), dauer: 0.9, licht: 0.25 });
          if (!s.hoch) { klang("ton", { hoehe: i + 2, laut: 0.6 }); W.ringe.push({ x, y, t: 0, d: 0.9, r: 260, f: "#bcd2ff" }); P.stoss(x, y, 60, ["#fff6c2", "#bcd2ff"], 16, 240); }
          return;
        }
        if (Math.random() < dt * 9) P.wurf({ x: x + rnd(-40, 40), y, z: rnd(20, 130), vz: rnd(20, 90), f: wahl(["#fff6c2", "#bcd2ff", "#ffffff"]), s: rnd(12, 24), dauer: 1.3 });
        if (!nahe(s, 86) || W.nacht !== 1) return;
        s.weg = true; n.n += 1; klang("ton", { hoehe: n.n + 1 }); klang("schatz"); R.zaehler(n.n, 5, "~stern"); W.streue(x, y, 3); W.ringe.push({ x, y, t: 0, d: 0.9, r: 340, f: "#bcd2ff" });
        P.stoss(x, y, 90, ["#fff6c2", "#bcd2ff", "#ffffff"], 40, 380, "~funke", 30);
        if (n.n === 1 && !n.liesli && W.land.id === "hof") { n.liesli = 1; st().merk.liesli = 1; liesli(); }
        if (n.n === 5) { const heim = A.kap && A.kap.id === "nacht" && n.runde === 1; if (heim) n.phase = "heim"; else spaeter(11, () => { if (A.nacht === n && n.phase === "reiten" && !n.graut) mondsterne(true); }); R.verdiene(15, x, y - 160); for (let k = 0; k < 7; k++) spaeter(k * 0.35, () => A.feuerwerk(held().a.x + rnd(-380, 380), held().a.y - 120, rnd(280, 460))); if (heim) sprich("nacht-5"); else if (n.runde === 1) sprich("nacht-mehr"); spaeter(5, () => R.zaehler(0, 0)); }
      };
      s.malen = (B) => { B.norm(); B.ton("#fff3b0"); B.bild("~stern", x + s.hoch * 0.3, y - 70 - s.hoch - sin(s.t * 2) * 10, 92, 0.5, 0.5, 0.55 + 0.45 * abs(cos(s.t * 1.2)), sin(s.t) * 0.15); };
      s.glanz = (B) => { B.schein(x + s.hoch * 0.3, y - 70 - s.hoch, 170, "#cfe0ff", s.hoch > 0 ? 0.5 : 0.34); if (s.hoch > 0) return; B.ton("#dfe8ff", 0.4, 1); B.bild("~strahl", x, y, 620, 0.5, 1, 0.4); };
      s.licht = (B, k) => B.schein(x, y - 60, 420, "#cfe0ff", k);
      sache(s);
    });
  }
  /* Liesli, das Mondeinhorn, galoppiert nachts mit */
  function liesli() {
    const h = held().a, s = R.B.breit / 2 / R.B.kam.z + 140;
    const e = wildes(2, klemm(h.x + s, 160, 5000), h.y + 60);
    e.look = { fell: "#dfe6ff", mane: ["#8fa6ff", "#ffffff"], licht: "#cfe0ff", m: null }; e.kennt = true; e.fluegel = 1; e.flZ = 1; e.freund = 1e6; e.gross = 0.86; e.leucht = 1e6; e.tempoMax = 470; e.liesli = 1;
    e.ki = () => { const g = held().a; const dx = g.x - g.dir * 190 - e.p.x, dy = g.y + 70 - e.p.y, d = hypot(dx, dy) || 1; if (Math.random() < 0.3) P.wurf({ x: e.p.x + rnd(-60, 60), y: e.p.y, z: rnd(20, 160), f: wahl(["#cfe0ff", "#ffffff", "#fff6c2"]), s: rnd(10, 22), dauer: 1 }); return d > 60 ? [(dx / d) * min(1.2, d / 130), (dy / d) * min(1.2, d / 130)] : [0, 0]; };
    klang("wieher"); sprich("nacht-4");
  }
  A.nachtEnde = () => {
    if (!W.nacht) return;
    const erlebt = A.nacht && (A.nacht.lang > 60 || A.nacht.n > 0); // oder gleich wieder Tag gezaubert?
    W.nacht = 0; A.nacht = null; W.dunkelZiel = W.land.dunkel; W.blitzlicht = 0.7; R.zaehler(0, 0); R.musik("hof"); klang("hahn");
    for (const h of W.helden) { h.wartet = false; h.look = null; } // wer zu Fuss ist, bleibt zu Fuss
    st().uhr = 0;
    for (const s of W.sachen) if (s.mondstern) s.weg = true;
    for (let i = W.freunde.length - 1; i >= 0; i--) if (W.freunde[i].liesli) W.freunde.splice(i, 1);
    for (const f of echte()) f.fort = false;
    for (const t of W.tiere) if (t.wart > 1e6) t.wart = rnd(0, 4);
    sprich("nacht-tag"); R.hudNeu();
    const k = A.kap; if (k && k.id === "nacht" && erlebt) spaeter(3.6, () => { if (A.kap === k) A.weiter(); });
  };
  A.nachtZiel = () => {
    const n = A.nacht;
    if (n.phase === "schleichen") return { x: O.stall.x, y: O.stall.y };
    if (n.phase === "heim") return A.stallZuerst ? O.stall : zimmerTuer();
    const h = held().a; return W.sachen.filter((s) => s.mondstern && !s.weg).sort((a, b) => weit(a, h) - weit(b, h))[0] || null;
  };
  /* Welche Stube öffnet sich wie? (gefragt, bevor man eintritt) */
  A.stubeWunsch = (name) => {
    if (A.nacht) {
      if (A.nacht.phase === "schleichen" && name === "stall") return { satteln: 1 };
      if (name === "zimmer") return { schlafen: 1, ausNacht: 1 };
    }
    if (A.abend && name === "zimmer") return { abend: 1 };
    return null;
  };
  /* Wieder draussen: was in der Stube geschah, wirkt jetzt */
  A.raus = (grund) => {
    if (grund === "hinaus") { A.nachtStart("schleichen"); return; }
    if (grund === "gesattelt" && A.nacht) {
      A.nacht.phase = "reiten"; W.dunkelZiel = 0.68;
      W.helden.forEach((h, i) => { W.sitzt(h); h.wartet = false; h.look = null; Object.assign(h.p, { x: O.stall.x + i * 110, y: O.stall.y + 60, z: 0, vx: 0, vy: 0, dir: 1 }); h.p.vz = 300; });
      klang("wieher"); sprich("nacht-3"); mondsterne(); R.hudNeu(); return;
    }
    if (grund === "schatten") { schattenFrei(); return; }
    if (A.hausOffen) { const d = A.hausOffen; A.hausOffen = null; spaeter(0.3, () => { d.zu = null; d.treffer = 99; W.treffe(d, held().kind, held()); }); }
  };

  /* ---------------------------------------------------------------- *
   *  Die acht Töggel hinter den Bergen
   * ---------------------------------------------------------------- */
  const TOEGGEL = [
    ["kloetzli-1", 6040, 1640, 150], ["kloetzli-2", 6230, 1700, 165], ["zopfine", 5880, 2640, 178], ["froschprinz", 6640, 3830, 160],
    ["winterin", 8960, 1010, 195], ["herbstin", 8700, 1090, 188], ["tiger", 6660, 3240, 178], ["burgerli", 7180, 1980, 170],
  ];
  const TANZ = { "kloetzli-1": ["~schnitz", ["#e8504f", "#4a8fe0", "#f8d648", "#6fcf6a"]], "kloetzli-2": ["~schnitz", ["#ff8fc4", "#7fd4f2", "#f8d648", "#b07be0"]], zopfine: ["~bluete", ["#ffd23e", "#ff9ecb", "#ffffff"]], froschprinz: ["~herz", ["#6fcf6a", "#ff7fa8", "#ffd23e"]], winterin: ["~flocke", ["#ffffff", "#bfe8ff", "#9fd8f5"]], herbstin: ["~ahorn", ["#e8703a", "#f2b23e", "#c8452f"]], tiger: ["~herz", ["#ff9a3e", "#ff7fa8", "#ffffff"]], burgerli: ["~schnitz", ["#e8a04a", "#7fc24a", "#e8504f", "#ffd23e"]] };
  function toeggel([id, x, y, h], tanzt) {
    const s = { x, y, h, dir: -1, dirS: -1, t: rnd(0, 6), hz: 0, vz: 0, freut: 0, ruhe: 0, toeggel: id };
    const da = () => (st().toeggel = st().toeggel || []);
    s.tick = (dt) => {
      s.t += dt; s.ruhe = max(0, s.ruhe - dt); s.freut = max(0, s.freut - dt);
      s.dirS = misch(s.dirS, s.dir, 1 - Math.exp(-dt * 8));
      if (s.hz > 0 || s.vz > 0) { s.vz -= 1500 * dt; s.hz += s.vz * dt; if (s.hz <= 0) { s.hz = 0; s.vz = 0; } }
      if (tanzt) { s.freut = 1; if (!s.hz && Math.random() < dt * 2) { s.vz = 420; s.hz = 1; } return; }
      const q = W.naechsterHeld(s); if (!q || !R.B.sicht(x, y, 500)) return;
      const d = weit(q.a, s);
      if (d < 420) s.dir = q.a.x > x ? 1 : -1;
      if (s.freut > 0) { if (!s.hz) { s.vz = 460; s.hz = 1; } if (Math.random() < dt * 16) P.wurf({ x: x + rnd(-110, 110), y: y + rnd(-20, 30), z: rnd(60, 260), vx: rnd(-60, 60), vz: rnd(-30, 160), g: 160, form: TANZ[id][0], f: wahl(TANZ[id][1]), s: rnd(18, 34), vd: rnd(-4, 4), dauer: 1.6, licht: 0, flatter: 1 }); }
      if (d < 170 && !s.ruhe && !A.hilfe) {
        s.ruhe = 26; s.freut = 3.2; klang("juhu"); sprich(`toeg-${id}`);
        if (!da().includes(id)) { da().push(id); R.verdiene(5, x, y - h); W.streue(x, y + 30, 4); R.zaehler(da().length, 8, "kloetzli-1"); spaeter(4, () => R.zaehler(0, 0)); R.sichern(); if (da().length === 8) spaeter(4.5, () => { sprich("toeg-alle"); klang("fanfare"); R.verdiene(30, x, y - h - 40); for (let i = 0; i < 8; i++) spaeter(i * 0.4, () => A.feuerwerk(held().a.x + rnd(-380, 380), held().a.y - 100, rnd(260, 440))); }); }
      }
    };
    s.malen = (B) => { if (!B.sicht(s.x, s.y, 240)) return; const atem = sin(s.t * 2.2) * 0.012, q = s.hz ? 0.04 : s.freut ? sin(s.t * 14) * 0.03 : 0; B.norm(); B.bild(id, s.x, s.y - s.hz, h, 0.5, 0.98, s.dirS || 1, sin(s.t * (s.freut ? 9 : 1.3)) * (s.freut ? 0.08 : 0.02), 1 + atem + q); if (!tanzt && !da().includes(id)) { B.norm(); B.ton("#ffd23e"); B.bild("~stern", s.x, s.y - h - 40 - sin(s.t * 3) * 8, 44, 0.5, 0.5, 0.4 + 0.6 * abs(cos(s.t * 2))); } };
    s.riss = (B) => B.bild(id, 0, -s.hz * 0.3, h, 0.5, 0.98, s.dirS || 1);
    return sache(s);
  }

  /* Der Delfin springt, wo gerade jemand hinschaut */
  function delfin() {
    const s = { x: 0, y: 0, t: -2, d: 1 };
    s.tick = (dt) => {
      s.t += dt;
      if (s.t > 2.1) s.t = -rnd(1.6, 4.5);
      if (s.t < 0 && s.t + dt >= 0) { const k = R.B.kam; for (let i = 0; i < 12; i++) { const x = k.x + rnd(-620, 620), y = k.y + rnd(-120, 330); s.d = Math.random() < 0.5 ? -1 : 1; if ([0, 160, 320].every((a) => W.land.lage(1, x + a * s.d, y) > 70)) { s.x = x; s.y = y; spritz(x, y); return; } } s.t = -1.5; s.x = 0; }
      if (s.x && s.t > 1.5 && s.t - dt <= 1.5) spritz(s.x + 320 * s.d, s.y);
    };
    const spritz = (x, y) => { klang("platsch", { laut: 0.6 }); for (let i = 0; i < 22; i++) P.wurf({ x: x + rnd(-40, 40), y, z: 6, vx: rnd(-120, 120), vz: rnd(160, 420), g: 900, form: "~tropfen", f: wahl(["#dff8ff", "#8fdcf0", "#ffffff"]), s: rnd(12, 24), dauer: 0.9, licht: 0 }); W.ringe.push({ x, y, t: 0, d: 0.9, r: 180, f: "#dff8ff" }); };
    s.tiefe = 1e5;
    s.malen = (B) => { if (!s.x || s.t < 0 || s.t > 1.5) return; const u = s.t / 1.5; const z = sin(u * PI) * 190; B.norm(); B.bild("delfin", s.x + 320 * u * s.d, s.y - z, 150, 0.5, 0.5, s.d, (u - 0.5) * 1.7 * s.d); };
    return sache(s);
  }

  /* Rüebli und Äpfel: mit der Spirale aufheben, zur Krippe tragen */
  A.abgelegt = (d, h) => { if (weit(d, O.krippe) < 230) inKrippe(d, h); };
  function inKrippe(d, h) {
    d.getragen = false; if (h.traegt === d) h.traegt = null;
    A.sacheWeg(d); A.krippeRein(d.art); R.verdiene(2, O.krippe.x, O.krippe.y - 90);
    if (d.art === "glitzersack") { klang("funkeln"); P.stoss(O.krippe.x, O.krippe.y - 60, 60, R.BOGEN.map((f) => f[0]), 46, 330, ["~stern", "~scheibe", "~funke"], 18); h.funkelt = max(h.funkelt, 45); einmal("futterglitzer", "glitzer-krippe"); } else { klang("mampf"); P.stoss(O.krippe.x, O.krippe.y - 60, 40, ["#f2872e", "#7fc24a", "#e8504f"], 18, 260, "~schnitz", 18); einmal("futter", "futter-1"); }
    h.eile = max(h.eile || 0, 16); R.hudNeu();
  }
  function krippenInhalt() {
    const s = { x: O.krippe.x, y: O.krippe.y + 1, tiefe: O.krippe.y + 1 };
    s.malen = (B) => {
      const g = A.krippenGlitzer(), l = A.krippe().filter((a) => a !== "glitzersack").slice(-7);
      if (g) { B.norm(); B.bild("glitzerhaufen", O.krippe.x, O.krippe.y - 104, 30 + min(4, g) * 7, 0.5, 1); }
      l.forEach((a, i) => { B.norm(); B.bild(a, O.krippe.x - 54 + i * 18, O.krippe.y - 128 + (i % 2) * 9, 44, 0.5, 0.5, 1, 0.5 - i * 0.2); });
      if (g && Math.random() < 0.12 && R.B.sicht(O.krippe.x, O.krippe.y, 0)) P.wurf({ x: O.krippe.x + rnd(-60, 60), y: O.krippe.y, z: 120, vz: 50, f: wahl(wahl(R.BOGEN)), s: rnd(10, 20), dauer: 1 });
    };
    return sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Der goldene Ring
   * ---------------------------------------------------------------- */
  function ring() {
    const m = { x: 640, y: 1970 };
    const s = { x: m.x, y: 2121, tiefe: 2119, auf: st().ring ? 1 : 0, gesagt: 0 };
    s.tick = (dt) => {
      s.auf = misch(s.auf, st().ring ? 1 : 0, 1 - Math.exp(-dt * 1.6)); s.gesagt = max(0, s.gesagt - dt);
      if (st().ring && Math.random() < dt * 14 && R.B.sicht(m.x, m.y, 300)) { const w = rnd(0, 6.28); P.wurf({ x: m.x + cos(w) * 90, y: 2122, z: 150 + sin(w) * 90, vx: -cos(w) * 90, vz: -sin(w) * 90, f: wahl(["#c79bff", "#ff9ecb", "#ffd76a"]), s: rnd(14, 28), dauer: 0.9 }); }
      if (!st().ring && !s.gesagt && nahe(O.ring, 150) && (!A.kap || A.kap.id !== "pokal")) { s.gesagt = 60; sprich("ring-0"); }
    };
    s.malen = (B) => { if (s.auf < 0.02 || !B.sicht(m.x, m.y, 260)) return; for (let i = 0; i < 5; i++) { B.norm(); B.ton(["#2a1747", "#4a2a80", "#7a4fc0", "#c06fd0", "#ffb8e6"][i], s.auf); B.bild("~scheibe", m.x + cos(W.zeit * 1.4 + i) * i * 2.4, m.y + 6 + sin(W.zeit * 1.4 + i) * i * 2.4, (196 - i * 38) * s.auf, 0.5, 0.5); } B.norm(); };
    s.glanz = (B) => { if (s.auf > 0.05 && B.sicht(m.x, m.y, 260)) B.schein(m.x, m.y, 200, "#c79bff", 0.45 * s.auf); };
    s.licht = (B, k) => B.schein(m.x, m.y, 330, s.auf > 0.5 ? "#c79bff" : "#ffd76a", 0.8 * k);
    return sache(s);
  }
  function ringOeffnen(dann) {
    const h = held().a, s = { x: h.x, y: h.y, t: 0 };
    klang("verwandlung"); sprich("pokal-2"); W.sperre = W.zeit + 4.4; W.zoomZiel = 1.2;
    s.tick = (dt) => { s.t += dt; const u = klemm((s.t - 0.6) / 2, 0, 1); s.u = u * u * (3 - 2 * u); if (Math.random() < dt * 50) P.wurf({ x: misch(h.x, 640, s.u) + rnd(-30, 30), y: 2140, z: misch(200, 150, s.u) + sin(s.u * PI) * 160 + (2140 - misch(h.y, 2140, s.u)), vz: rnd(-60, 60), f: wahl(GOLD), s: rnd(14, 28), dauer: 1 }); if (s.t > 2.7) { s.weg = true; st().ring = 1; R.sichern(); klang("fanfare"); W.ruettel = 10; W.blitzlicht = 0.6; W.ringe.push({ x: 640, y: 2130, t: 0, d: 1, r: 480, f: "#c79bff" }); P.stoss(640, 2130, 150, ["#c79bff", "#ff9ecb", ...GOLD], 70, 560, ["~funke", "~stern"], 32); W.helden.forEach((q, i) => { q.ziel = { x: 640 + i * 90, y: 2390, r: 14 }; }); spaeter(2.2, () => { W.zoomZiel = 1; W.sperre = 0; dann(); }); } };
    s.tiefe = 1e5;
    s.malen = (B) => { B.norm(); B.bild("pokal", misch(h.x, 640, s.u || 0), misch(h.y - 240, 1980, s.u || 0) - sin((s.u || 0) * PI) * 160, 150 * min(1, s.t * 3), 0.5, 0.5, 1, sin(s.t * 6) * 0.1); };
    s.licht = (B, k) => B.schein(misch(h.x, 640, s.u || 0), misch(h.y - 200, 1980, s.u || 0), 380, "#ffe28a", k);
    sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Das Düsterland
   * ---------------------------------------------------------------- */
  const D = { uhr: 6, wache: 0 };
  const dhaeuser = () => W.land.dinge.filter((d) => d.id && d.id.startsWith("dhaus"));
  function duesterStart() {
    const l = W.land, frei = st().fertig.schatten;
    st().dhaus = st().dhaus || [];
    D.uhr = 7; D.wache = 0;
    for (const d of dhaeuser()) { d.braucht = 5; if (st().dhaus.includes(d.id)) { d.befreit = true; d.finster = 0; d.art = d.hell; d.licht = "#ffcf8a"; l.befreie(d.x, d.y + 60, 610); } }
    const b = l.dinge.find((d) => d.id === "burg");
    b.zu = () => !st().fertig.schatten;
    if (frei) { b.befreit = true; b.finster = 0; b.art = b.hell; b.licht = "#ffcf8a"; l.befreie(l.breit / 2, l.hoch / 2, 5000); W.dunkelZiel = l.dunkel = 0; } else { for (const t of W.tueren) if (t.ding === b) t.aus = () => st().dhaus.length < 5; } if (!frei) W.dunkelZiel = l.dunkel = 0.42;
    R.B.maskeNeu();
    if (!frei) {
      for (const [x, y] of [[2330, 2480], [3620, 2470], [4330, 2060], [1330, 2110]]) kreuz(x, y);
      for (const [x, y] of [[1720, 2540], [3330, 2560], [2330, 1960]]) platte(x, y);
      if (!st().merk.duester) { st().merk.duester = 1; sprich("duester-1", "duester-2"); } else sprich("duester-5");
      spaeter(9, () => einmal("duester2", "duester-3"));
    } else { sprich("duester-frei"); for (let i = 0; i < 3; i++) wildes(i, 1700 + i * 700, 2500 + i * 90); }
  }
  function duesterTick(dt) {
    if (st().fertig.schatten) return;
    const h = held(), offen = dhaeuser().filter((d) => !d.befreit);
    D.uhr -= dt;
    if (D.uhr < 0 && W.feinde.length < 3 && !h.imLoch && !A.hilfe) {
      D.uhr = rnd(6, 11);
      const d = offen.sort((a, b) => weit(a, h.a) - weit(b, h.a))[0];
      if (d && weit(d, h.a) < 800) W.feind(wahl(["kobold", "ritter", "kobold", "gommeli", "ork"]), d.x + rnd(-60, 60), d.y + 80);
      else { const [x, y] = kante(h.a.x, h.a.y); const a = wahl(["ork", "kobold", "raeuber", "reiter", "flieger"]); if (a === "raeuber") raeuber(wahl(["raeuber", "raeuberin"]), x, y); else W.feind(a, x, y); }
    }
    if (!D.wache && h.a.x > 3520 && h.a.y < 2700) { D.wache = 1; for (const [a, x, y] of [["ork", 3930, 1950], ["ork", 4330, 1950], ["oger", 4130, 2020]]) W.feind(a, x, y); einmal("duesterburg", "duester-6"); W.ruettel = 8; klang("donner"); }
  }
  A.duesterHaus = (d) => {
    st().dhaus = st().dhaus || [];
    if (!st().dhaus.includes(d.id)) st().dhaus.push(d.id);
    R.sichern();
    const n = st().dhaus.length;
    sprich(n === 5 ? "duester-4" : n === 1 ? "duester-h1" : null);
    klang("juhu"); R.zaehler(n, 5, "h-rosen"); spaeter(3, () => R.zaehler(0, 0));
  };
  function duesterZiel() {
    const h = held().a, offen = dhaeuser().filter((d) => !d.befreit);
    if (st().fertig.schatten) return tor();
    if (offen.length) { const d = offen.sort((a, b) => weit(a, h) - weit(b, h))[0]; return { x: d.x, y: d.y + d.ry + 26 }; }
    const b = W.land.dinge.find((d) => d.id === "burg"); return { x: b.x, y: b.y + b.ry + 26 };
  }
  const tor = () => { const d = W.land.dinge.find((q) => q.tor === "hof"); return { x: d.x, y: d.y + d.ry + 30 }; };
  /* Die Schattenkönigin ist wieder nett: Farbe über das ganze Land */
  function schattenFrei() {
    const b = W.land.dinge.find((d) => d.id === "burg");
    for (const f of W.feinde) { f.leben = 0; f.tot = true; }
    for (const s of W.sachen) if (s.kreuz || s.platte) s.weg = true;
    W.saug = 0; W.blitzlicht = 1; W.dunkelZiel = W.land.dunkel = 0;
    klang("fanfare"); sprich("duester-gut"); R.verdiene(40);
    b.zu = null; b.leer = 1; b.treffer = 99; W.treffe(b, held().kind, held());
    let r = 500; sache({ x: 0, y: 0, tick(dt) { r += dt * 900; if (W.land.befreie(b.x, b.y, r)) R.B.maskeNeu(); if (r > 5400) this.weg = true; } });
    const n = { x: b.x + 190, y: b.y + 190, t: 0 };
    n.tick = (dt) => { n.t += dt; if (Math.random() < dt * 4) P.wurf({ x: n.x + rnd(-60, 60), y: n.y, z: 200, vz: 70, form: "~herz", f: wahl(["#ff7fa8", "#c79bff"]), s: rnd(18, 32), dauer: 1.3, licht: 0 }); };
    n.malen = (B) => { B.norm(); B.blitz("#ffc4e6", 0.3); B.bild("schatten", n.x, n.y, 250, 0.5, 0.98, 1, sin(n.t * 1.6) * 0.03); B.norm(); for (let i = 0; i < 5; i++) { B.ton(wahl0(i)); B.bild("~bluete", n.x - 26 + i * 13 + 14, n.y - 246 + abs(i - 2) * 5, 26, 0.5, 0.5, 1, i); } B.norm(); };
    n.riss = (B) => B.bild("schatten", 0, 0, 250, 0.5, 0.98);
    sache(n);
    for (let i = 0; i < 10; i++) spaeter(1 + i * 0.4, () => A.feuerwerk(held().a.x + rnd(-420, 420), held().a.y - 100, rnd(260, 460)));
    R.musik("fest"); spaeter(14, () => R.musik("hof"));
    spaeter(11, () => { if (A.kap && A.kap.id === "duester") A.weiter(); });
  }
  const wahl0 = (i) => ["#ff9ecb", "#ffd23e", "#ffffff", "#9fd8ff", "#c79bff"][i];

  /* ---------------------------------------------------------------- *
   *  Die neuen Kapitel
   * ---------------------------------------------------------------- */
  const hinuebergeritten = () => W.helden.some((h) => h.a.x > 5690 && h.a.x < 9600);
  K.berge = {
    ziel: () => O.berge, start() { sprich("berge-1", "berge-2"); R.hudPuls("sprung"); },
    tick(k) { if (k.da || !hinuebergeritten()) return; k.da = 1; klang("fanfare"); W.zoomZiel = 0.62; R.verdiene(15); sprich("berge-3", "berge-4"); for (let i = 0; i < 5; i++) spaeter(i * 0.4, () => A.feuerwerk(held().a.x + rnd(-300, 500), held().a.y - 100, rnd(300, 480))); spaeter(5.5, () => { W.zoomZiel = 1; }); spaeter(12, () => A.weiter()); },
  };
  K.meer = {
    ziel: () => O.bambus, start() { sprich("meer-1"); },
    melde(was) { const k = A.kap; if (was !== "suppe" || k.da) return; k.da = 1; spaeter(1.2, () => A.weiter()); },
  };
  K.insel = {
    ziel: () => (held().a.x < 7050 && !A.kap.br ? O.bruecke : O.palast), start() { sprich("insel-1", "insel-2"); },
    tick(k) { if (!k.br && W.helden.some((h) => weit(h.a, O.bruecke) < 190)) { k.br = 1; sprich("insel-3"); R.hudPuls("sprung"); } if (!k.in && W.helden.some((h) => weit(h.a, O.palast) < 420)) { k.in = 1; klang("wandel"); sprich("insel-4"); } },
    melde(was) { const k = A.kap; if (was !== "schicksal" || k.da) return; k.da = 1; spaeter(1.5, () => A.weiter()); },
  };
  K.raeuber = {
    still: 1, ziel: () => { const f = (A.kap.f || []).find((q) => !q.tot && q.leben > 0); return f && !A.hilfe ? f : O.dornen; }, start() { sprich("raeuber-1"); },
    tick(k) {
      if (!k.f) { if (W.helden.some((h) => weit(h.a, O.dornen) < 520)) { k.f = [raeuber("raeuber", O.dornen.x - 260, O.dornen.y - 160, [O.dornen.x, O.dornen.y, 1100]), raeuber("raeuberin", O.dornen.x + 330, O.dornen.y - 120, [O.dornen.x, O.dornen.y, 1100])]; W.ruettel = 8; klang("lach"); sprich("raeuber-2", "raeuber-3"); } return; }
      if (!k.da && k.f.every((f) => f.tot || f.leben <= 0)) { k.da = 1; klang("sieg"); R.verdiene(20, held().a.x, held().a.y - 180); sprich("raeuber-4"); spaeter(5, () => A.weiter()); }
    },
  };
  K.nacht = {
    ziel: () => (A.stallZuerst ? O.stall : zimmerTuer()), start(k) { if (A.ereignis) A.beende(false); spaeter(2.5, () => { if (A.kap !== k) return; k.los = 1; k.t = 0; abendAn(); sprich("nacht-1", "nacht-2"); }); },
    tick(k, dt) { if (A.abend && !A.nacht && (k.t = (k.t || 0) + dt) > 80 && !R.redet()) { k.los = 0; k.t = 0; abendAus(); A.nachtStart("reiten"); return; } if (k.los && !A.abend && !A.nacht) { k.los = 0; spaeter(20, () => { if (A.kap === k && !A.nacht) { k.los = 1; abendAn(); sprich("nacht-1"); } }); } },
  };
  K.pokal = {
    ziel: () => O.ring, start() { sprich("pokal-1"); },
    tick(k) { if (k.da || !W.helden.some((h) => weit(h.a, O.ring) < 150)) return; k.da = 1; if (A.ereignis) A.beende(false); ringOeffnen(() => A.weiter()); },
  };
  K.duester = { ziel: () => (W.land.id === "duester" ? duesterZiel() : O.ring), start() { sprich("duester-0"); } };
  K.fest2 = {
    ziel: () => (W.land.id === "hof" ? O.fest : tor()), start() { sprich("fest2-0"); },
    tick(k) {
      if (k.da || W.land.id !== "hof" || !nahe(O.fest, 240)) return;
      k.da = 1; if (A.ereignis) A.beende(false);
      sprich("fest2-1"); klang("fanfare");
      const gast = TOEGGEL.map(([id, , , h], i) => { const w = (i / 8) * 6.28 + 0.4; const s = toeggel([id, O.fest.x + cos(w) * 400, O.fest.y + 60 + sin(w) * 220, h], true); s.dir = s.x < O.fest.x ? 1 : -1; return s; });
      A.feier(O.fest.x, O.fest.y, 24); A.fest.dann = () => { for (const g of gast) { g.weg = true; P.stoss(g.x, g.y, 80, GOLD, 12, 200); } A.weiter(); };
    },
  };

  /* ---------------------------------------------------------------- *
   *  Ein Land betreten und der Takt dazu
   * ---------------------------------------------------------------- */
  A.betreteMehr = (id) => {
    if (id === "duester") { duesterStart(); A.welt = { tick: duesterTick }; return; }
    if (id !== "hof") return;
    lehrerin(0); lehrerin(1); krippenInhalt(); ring(); delfin();
    for (const t of TOEGGEL) toeggel(t);
    for (const [x, y] of [[6380, 860], [6900, 760], [6500, 620], [7020, 1010]]) kreuz(x, y);
    for (const [x, y] of [[6660, 760], [6250, 1060], [7900, 1010]]) platte(x, y);
    if (st().horn) [[8420, 2660], [8860, 2790], [8560, 2920], [8780, 2560], [8330, 2790], [8960, 2880]].forEach(([x, y], i) => flirrfee(x, y, i + 3));
    for (let i = 0; i < 2; i++) wildes(i + 2, O.wild2.x + cos(i * 2) * 240, O.wild2.y + 130 + sin(i * 2) * 110);
    for (const [x, y] of [[7240, 2520], [7180, 2980], [7060, 3300], [7560, 2010], [8480, 2930]]) W.tier("krebs", x, y, 46, { v: 74, seite: 1 });
    A.wache = 5;
  };
  // Wer ein Rüebli trägt, dem zeigen die Schmetterlinge die Krippe
  A.futterZiel = () => (W.land.id === "hof" && W.helden.some((h) => h.traegt && h.traegt.futter) ? O.krippe : null);
  const imDorn = (o) => ((o.x - 6640) / 720) ** 2 + ((o.y - 900) / 560) ** 2 < 1;
  A.tickMehr = (dt) => {
    if (A.hilfe && !A.hilfe.gerufen) { A.hilfe.t += dt; if (A.hilfe.t > 20) A.glocke(); }
    if (A.nacht) {
      A.nacht.t += dt;
      const k = R.B.kam;
      if (Math.random() < dt * 7) P.wurf({ x: k.x + rnd(-700, 700), y: k.y + rnd(-420, 420), z: rnd(20, 120), vx: rnd(-30, 30), vz: rnd(-14, 24), f: wahl(["#d8ff9a", "#fff6c2"]), s: rnd(12, 22), dauer: 2.4 });
    }
    if (W.land.id !== "hof" || !W.helden.length) return;
    // Rüebli zur Krippe
    for (const h of W.helden) if (h.traegt && h.traegt.futter) { if (weit(h.a, O.krippe) < 150) inKrippe(h.traegt, h); if (h.traegt && h.traegt.art === "glitzersack") einmal("glitzersack", "glitzer-futter"); else einmal("krippe", "futter-0"); }
    // Im Dornenwald hausen die Bösen
    const h = held();
    if (imDorn(h.a) && !(A.kap && A.kap.id === "raeuber") && !A.ereignis && !A.hilfe && !A.nacht) {
      einmal("dorn", "dorn-1");
      A.wache -= dt;
      if (A.wache < 0 && W.feinde.filter((f) => !f.streuner).length < 3) { A.wache = rnd(6, 11); const [x, y] = kante(h.a.x, h.a.y); const a = wahl(kapitelSchon("raeuber") ? ["kobold", "ork", "raeuber", "raeuberin", "kobold", "reiter"] : ["kobold", "ork", "kobold", "ritter"]); if (a.startsWith("raeuber")) raeuber(a, x, y, [6640, 900, 1000]); else W.feind(a, x, y); }
    }
    if (!A.meerT && W.land.lage(1, h.a.x, h.a.y) > 60 && h.a.x > 7000) { A.meerT = 1; einmal("meer", "meer-2"); }
  };

  /* ---- Was der Feldstecher zusätzlich zeigt; «fern» liegt hinter den Bergen ---- */
  A.vorschlaegeMehr = (l) => {
    const s = st(), t = (n) => () => W.tueren.find((q) => q.stube === n);
    if (s.kapitel >= 4) l.push({ id: "basteln", bild: "h-basteln", ort: t("basteln") }, { id: "bank", bild: "h-bank", ort: t("bank") }, { id: "futter", bild: "e-rueebli", ort: () => O.beet });
    if (s.kapitel >= 6) l.push({ id: "nacht", bild: "handlaterne", ort: () => null, tu: () => { sprich("will-nacht"); A.nachtStart("reiten"); }, gibt: () => !W.nacht });
    if (s.horn) {
      l.push({ id: "landschaft", fern: 1, bild: "berg-1", ort: () => O.berge }, { id: "kochen", fern: 1, bild: "h-bambus", ort: t("kochen") }, { id: "meer", fern: 1, bild: "delfin", ort: () => O.bruecke }, { id: "palast", fern: 1, bild: "h-palast", ort: t("palast") });
      l.push({ id: "toeggel", fern: 1, bild: "kloetzli-1", ort: () => { const h = held().a, da = s.toeggel || []; const q = W.sachen.filter((x) => x.toeggel).sort((a, b) => (da.includes(a.toeggel) ? 1e6 : 0) + weit(a, h) - (da.includes(b.toeggel) ? 1e6 : 0) - weit(b, h))[0]; return q ? { x: q.x, y: q.y + 60 } : null; } });
      l.push({ id: "dornen", fern: 1, bild: "dorn-baum", ort: () => O.dornen }, { id: "wild2", fern: 1, bild: "i-gold", ort: () => O.wild2 });
    }
    if (s.ring) l.push({ id: "duester", fern: 1, bild: "t-duester", ort: () => O.ring });
  };
})();
