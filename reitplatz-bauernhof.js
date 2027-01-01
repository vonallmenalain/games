/* =====================================================================
   Reitplatzferien – der Bauernhof gleich neben dem Einhornstall

     Hühner       gackern, flattern auf und legen Eier in die Nester. Mit
                  der Spirale hebt man ein Ei auf und bringt es zum Korb.
                  Bleibt ein Ei lange liegen, schlüpft ein Küken.
     Kühe         Spirale neben einer Kuh: Sie gibt Milch, und die Kanne
                  schwebt gleich mit.
     Fohlen       Die drei Baby-Einhörnchen Samira, Anja und Samandra hüpfen
                  herum, kommen zu Besuch und trinken die Milch. In der Nacht
                  schlafen sie.

   Ei und Kanne sind gewöhnliche Dinge zum Aufheben (reitplatz-land.js):
   Man darf sie auch in die Krippe im Stall legen oder einfach abstellen.
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const P = W.P;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI } = Math;
  const { held, sache, K } = A.innen;
  const O = R.ORTE;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const spaeter = A.spaeter;
  const st = () => R.stand;
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const hof = () => W.land && W.land.id === "hof";
  const F = { babys: [], kueken: 0, schlupf: 0 }; // was auf dem Bauernhof gerade lebt
  const korb = () => W.land.dinge.find((d) => d.id === "korb");
  const kannen = () => W.land.dinge.filter((d) => d.kanne !== undefined);
  const eier = () => W.land.dinge.filter((d) => d.ei !== undefined);
  const herzen = (x, y, z, n) => { for (let i = 0; i < n; i++) P.wurf({ x: x + rnd(-36, 36), y, z: z + rnd(-10, 30), vx: rnd(-30, 30), vz: rnd(60, 110), form: "~herz", f: wahl(["#ff7fa8", "#ffb3cf", "#ffffff"]), s: rnd(16, 28), dauer: 1.2, licht: 0 }); };

  /* ---------------------------------------------------------------- *
   *  Hühner und Küken
   * ---------------------------------------------------------------- */
  function huhn(art, x, y, h) {
    const s = { x, y, hx: x, hy: y, h, art, huhn: 1, r: 14, dir: -1, dirS: -1, gang: rnd(0, 6), wart: rnd(0, 3), pick: 0, hub: 0, vh: 0, gackT: 0 };
    s.gack = () => { if (s.hub > 2) return; s.vh = 260; s.gackT = 2.5; klang(art === "kueken" ? "piep" : "gack"); P.stoss(s.x, s.y, 50, ["#ffffff", "#ffe6c8", "#f2c9a0"], 7, 130, "~blatt", 16); };
    s.tick = (dt) => {
      s.dirS = misch(s.dirS, s.dir, 1 - Math.exp(-dt * 9)); s.gackT = max(0, s.gackT - dt);
      if (s.hub > 0 || s.vh > 0) { s.vh -= 760 * dt; s.hub = max(0, s.hub + s.vh * dt); if (!s.hub) s.vh = 0; }
      if (W.nacht) return;
      const g = W.naechsterHeld(s);
      if (g && weit(g.a, s) < 90 && g.a.tempo > 0.2 && g.a.z < 60 && !s.gackT) { s.gack(); const w = Math.atan2(s.y - g.a.y, s.x - g.a.x); s.zu = [klemm(s.x + cos(w) * 130, 120, 600), klemm(s.y + sin(w) * 90, 1560, 2120)]; s.eilig = 1; }
      s.wart -= dt;
      if (s.wart > 0 && !s.eilig) { s.pick = max(0, sin(W.zeit * 5 + s.hx)); return; }
      s.pick = 0;
      if (!s.zu) s.zu = [s.hx + rnd(-90, 90), s.hy + rnd(-50, 50)];
      const dx = s.zu[0] - s.x, dy = s.zu[1] - s.y, d = hypot(dx, dy), v = (s.eilig ? 170 : 46) * dt;
      if (d < 8 || s.wart < -6) { s.zu = null; s.eilig = 0; s.wart = rnd(1.5, 5); return; }
      s.x += (dx / d) * v; s.y += (dy / d) * v; s.gang += dt * (s.eilig ? 22 : 11); if (abs(dx) > 5) s.dir = dx > 0 ? 1 : -1;
    };
    s.malen = (B) => { if (!B.sicht(s.x, s.y, 120)) return; B.norm(); B.bild(art, s.x, s.y - s.hub - abs(sin(s.gang)) * 4, h, 0.5, 0.98, -s.dirS || -1, s.pick * 0.16 * -s.dir + (s.hub > 2 ? sin(W.zeit * 40) * 0.08 : 0), W.nacht ? 0.86 : 1); if (W.nacht) { const u = (W.zeit * 0.4 + s.hx * 0.01) % 1; R.zeichenZ(B, s.x + 12 + u * 20, s.y - h - u * 40, 13 + u * 9, 1 - u); } };
    s.riss = (B) => B.bild(art, 0, 0, h, 0.5, 0.98, -s.dirS || -1);
    return sache(s);
  }
  /* Ein vergessenes Ei wackelt, und heraus kommt ein Küken */
  function schluepfen(d) {
    if (!d || d.getragen || d.weg) return;
    const x = d.x, y = d.y;
    W.effekte.push({ t: 0, dauer: 1.6, y: 0, tick() { d.quetsch = abs(sin(this.t * 22)) * 0.5; }, ende() {
      d.quetsch = 0; if (d.getragen || d.weg) return;
      A.sacheWeg(d); klang("eisknack"); P.stoss(x, y, 24, ["#fff6e6", "#ffe9c8"], 14, 190, "~schnitz", 15);
      if (F.kueken < 4) { F.kueken += 1; huhn("kueken", x, y + 6, 44).gack(); }
      if (B_nah(x, y)) einmal("kueken", "farm-kueken");
    } });
  }
  const B_nah = (x, y) => R.B.sicht(x, y, 0) && !R.redet();

  /* ---------------------------------------------------------------- *
   *  Milch von den Kühen
   * ---------------------------------------------------------------- */
  A.nahKuh = (h) => {
    if (!hof() || W.nacht || h.traegt || h.ninja) return null;
    const k = h.a; let b = null, bd = 190;
    W.land.umgebung(k.x, k.y, 210, (d) => { if (d.milch && !(d.leerBis > W.zeit)) { const e = hypot(d.x - k.x, d.y - k.y); if (e < bd) { bd = e; b = d; } } });
    return b;
  };
  // Die Spirale an der Kuh: Die Kanne füllt sich – und wird gleich getragen
  A.melken = (h, kuh) => {
    const k = kannen().find((d) => d.weg) || kannen().filter((d) => !d.getragen).sort((a, b) => weit(b, h.a) - weit(a, h.a))[0];
    if (!k) return null;
    kuh.leerBis = W.zeit + 14; kuh.quetsch = 0.8; spaeter(0.35, () => { kuh.quetsch = 0; });
    k.weg = false; k.auf = 1; k.va = 0; W.land.versetze(k, kuh.x + (h.a.x > kuh.x ? 62 : -62), kuh.y + 26);
    klang("muh"); spaeter(0.3, () => klang("platsch", { laut: 0.5 }));
    P.stoss(k.x, k.y, 40, ["#ffffff", "#eaf6ff"], 18, 180, "~tropfen", 16);
    spaeter(0.5, () => { if (!einmal("milch", "farm-milch") && !st().merk.babymilch) sprich("farm-baby"); });
    return k;
  };

  /* ---------------------------------------------------------------- *
   *  Drei Baby-Einhörnchen: Samira (blau), Anja (violett) und
   *  Samandra (türkis mit Weiss, sie schimmert)
   * ---------------------------------------------------------------- */
  const FOHLEN = [
    { name: "farm-samira", trinkt: "farm-samiramilch" },
    { name: "farm-anja", trinkt: "farm-anjamilch" },
    { name: "farm-samandra", trinkt: "farm-samandramilch", schimmer: ["#7ff0ea", "#c9fffb", "#ffffff"] },
  ];
  const HEIM = [[330, 1780], [430, 1740], [250, 1830]];
  function baby(i) {
    const [x, y] = HEIM[i];
    const s = { x, y, h: 104, r: 30, baby: i + 1, dir: 1, dirS: 1, hub: 0, vh: 0, wart: rnd(0, 2), satt: 0, lieb: 0, trinkt: 0, kommt: 0, quetsch: 0 };
    s.hops = (v = 240) => { if (s.hub > 1 || s.vh > 0) return; s.vh = v; };
    s.freut = () => { s.lieb = 2.2; s.hops(380); klang("wieher", { laut: 0.6, hoehe: 1.5 }); herzen(s.x, s.y, 120, 6); };
    // Antippen: Es sagt jedes Mal, wie es heisst – nur nicht bei jedem Tipp von vorn
    s.heisst = () => { st().merk[`fohlen${i}`] = 1; if (W.zeit < (s.rede || 0)) return; s.rede = W.zeit + 5; sprich(FOHLEN[i].name); };
    s.tick = (dt) => {
      const f = FOHLEN[i].schimmer;
      if (f && Math.random() < dt * (W.nacht ? 3 : 7)) P.wurf({ x: s.x + rnd(-44, 44), y: s.y + 3, z: s.hub + rnd(8, W.nacht ? 60 : 104), vz: rnd(6, 26), form: "~funke", f: wahl(f), s: rnd(13, 27), sEnd: 2, vd: rnd(-2, 2), dauer: rnd(0.6, 1.1), licht: 0.6 });
      s.dirS = misch(s.dirS, s.dir, 1 - Math.exp(-dt * 10)); s.satt = max(0, s.satt - dt); s.lieb = max(0, s.lieb - dt); s.quetsch = max(0, s.quetsch - dt * 5);
      if (s.hub > 0 || s.vh > 0) { s.vh -= 1150 * dt; s.hub += s.vh * dt; if (s.hub <= 0) { s.hub = 0; s.vh = 0; s.quetsch = 1; } }
      if (W.nacht) { const [a, b] = [HEIM[i][0], HEIM[i][1]]; s.x = misch(s.x, a, dt); s.y = misch(s.y, b, dt); return; }
      if (s.trinkt > 0) { // die Milch schmeckt
        s.trinkt -= dt; if (Math.random() < dt * 9) P.wurf({ x: s.x + s.dir * 44 + rnd(-10, 10), y: s.y + 4, z: 40, vx: rnd(-40, 40), vz: rnd(50, 120), g: 320, form: "~tropfen", f: "#ffffff", s: rnd(8, 15), dauer: 0.6, licht: 0 });
        if (s.trinkt <= 0) { s.satt = 70; s.freut(); }
        return;
      }
      if (s.lieb > 0) { s.hops(300); return; }
      const g = W.naechsterHeld(s), d = g ? weit(g.a, s) : 1e9, daheim = hypot(s.x - O.bauernhof.x, s.y - O.bauernhof.y - 200);
      const milch = W.helden.find((h) => h.traegt && h.traegt.kanne !== undefined && weit(h.a, s) < 620);
      s.kommt = max(0, s.kommt - dt);
      let zu = null, nah = 110;
      if (milch && !s.satt) { zu = milch.a; nah = 90; } else if (d < 430 && !s.kommt && !g.imLoch && !(s.ruh > W.zeit)) { s.kommt = 9; if (B_nah(s.x, s.y)) einmal("fohlen", "farm-fohlen"); }
      if (!zu && s.kommt > 0 && g && daheim < 760) { zu = g.a; nah = 120 + i * 34; if (d < nah + 30 && g.a.tempo < 0.15) { s.beisammen = (s.beisammen || 0) + dt; if (s.beisammen > 1.6) { s.beisammen = 0; s.kommt = 0; s.ruh = W.zeit + rnd(7, 13); s.freut(); if (!R.redet()) { einmal("fohlen", "farm-fohlen"); einmal(`fohlen${i}`, FOHLEN[i].name); } if (!s.kennt) { s.kennt = 1; R.verdiene(2, s.x, s.y - 120); } } } }
      if (!zu) {
        s.wart -= dt;
        if (s.wart > 0) { if (Math.random() < dt * 0.35) s.hops(230); return; }
        if (!s.ort) s.ort = daheim > 420 ? { x: HEIM[i][0], y: HEIM[i][1] } : { x: klemm(s.x + rnd(-200, 200), 150, 560), y: klemm(s.y + rnd(-130, 130), 1700, 2100) };
        if (weit(s, s.ort) < 24 || s.wart < -7) { s.ort = null; s.wart = rnd(1, 4.5); return; }
        zu = s.ort; nah = 10;
      }
      const dx = zu.x - s.x, dy = zu.y - s.y, e = hypot(dx, dy);
      if (abs(dx) > 8) s.dir = dx > 0 ? 1 : -1;
      if (e < nah) return;
      s.hops(250); const v = min(e, (zu === s.ort ? 120 : 250) * dt);
      const nx = s.x + (dx / e) * v, ny = s.y + (dy / e) * v;
      if (W.land.lage(1, nx, ny) < -24) { s.x = nx; s.y = ny; } else s.ort = null;
      // nicht durch Haus und Krippe hindurch
      W.land.umgebung(s.x, s.y, 180, (q) => { if (q.r < 40 || q.heb) return; const a = (s.x - q.x) / (q.r + 26), b = (s.y - q.y) / ((q.ry || q.r * 0.5) + 22), w = hypot(a, b); if (w < 1 && w > 0.01) { s.x += (a / w) * (1 - w) * (q.r + 26); s.y += (b / w) * (1 - w) * ((q.ry || q.r * 0.5) + 22); } });
    };
    s.malen = (B) => {
      if (!B.sicht(s.x, s.y, 160)) return;
      B.norm();
      if (W.nacht) { B.bild(`babyschlaf-${s.baby}`, s.x, s.y, 66 + sin(W.zeit * 1.6 + i) * 2, 0.5, 0.98); const u = (W.zeit * 0.4 + i * 0.3) % 1; R.zeichenZ(B, s.x - 30 - u * 20, s.y - 70 - u * 50, 15 + u * 12, 1 - u); return; }
      if (s.trinkt > 0) { B.bild("milchkanne", s.x + s.dir * 62, s.y + 6, 74, 0.5, 0.98); B.norm(); }
      B.bild(`baby-${s.baby}`, s.x, s.y - s.hub, s.h, 0.5, 0.98, s.dirS || 1, (s.trinkt > 0 ? 0.24 + sin(W.zeit * 9) * 0.05 : -klemm(s.vh / 1600, -0.16, 0.16)) * s.dir, 1 - s.quetsch * 0.1);
      if (s.satt <= 0 && !s.trinkt && W.helden.some((h) => h.traegt && h.traegt.kanne !== undefined)) { const y0 = s.y - s.hub - s.h - 34 + sin(W.zeit * 4 + i) * 5; B.norm(); B.bild("~blase", s.x, y0, 62, 0.5, 0.5); B.bild("milchkanne", s.x, y0 - 4, 38, 0.5, 0.5); }
    };
    s.riss = (B) => { if (!W.nacht) B.bild(`baby-${s.baby}`, 0, -s.hub, s.h, 0.5, 0.98, s.dirS || 1); else B.bild(`babyschlaf-${s.baby}`, 0, 0, 66, 0.5, 0.98); };
    F.babys.push(sache(s));
    return s;
  }

  /* ---------------------------------------------------------------- *
   *  Abliefern: das Ei in den Korb, die Milch zu einem Baby
   * ---------------------------------------------------------------- */
  const hungrig = (p) => F.babys.filter((b) => !b.satt && b.trinkt <= 0).sort((a, b) => weit(a, p) - weit(b, p))[0] || null;
  function loslassen(h) { const d = h.traegt; h.traegt = null; d.getragen = false; R.hudNeu(); return d; }
  function inDenKorb(h) {
    const d = loslassen(h), k = korb(), von = { x: d.zx, y: d.zy, z: d.hz };
    d.weg = true; const ei = d.ei !== undefined; if (ei) A.sacheWeg(d);
    W.effekte.push({ t: 0, dauer: 0.5, y: 0, malen(B) { const u = min(1, this.t / 0.5); B.norm(); B.bild(d.art, misch(von.x, k.x, u), misch(von.y, k.y, u) - misch(von.z, 46, u) - sin(u * PI) * 70, d.h, 0.5, 0.5); }, ende() {
      k.quetsch = 1; spaeter(0.2, () => { k.quetsch = 0; }); klang("schatz"); P.stoss(k.x, k.y, 60, GOLD, 22, 260); R.verdiene(4, k.x, k.y - 100);
      st().ernte = (st().ernte || 0) + 1; einmal("eikorb", "farm-korb"); F.ei = 1;
    } });
  }
  function fuettern(h, b) {
    const d = loslassen(h); d.weg = true;
    b.trinkt = 3.2; b.kommt = 0; b.ort = null; b.dir = h.a.x > b.x ? 1 : -1; klang("schluerf");
    R.verdiene(5, b.x, b.y - 130); F.milch = 1;
    st().merk.babymilch = 1; spaeter(1, () => einmal(`fohlenmilch${b.baby - 1}`, FOHLEN[b.baby - 1].trinkt));
  }
  function tickTragen(h) {
    const d = h.traegt; if (!d) return;
    if (d.ei !== undefined) { const k = korb(); if (k && weit(h.a, k) < 130) inDenKorb(h); else einmal("eitragen", "farm-ei"); } else if (d.kanne !== undefined) { const b = hungrig(h.a); if (b && weit(h.a, b) < 120 && h.a.z < 60) fuettern(h, b); else if (!b && weit(h.a, korb()) < 130) inDenKorb(h); }
  }
  // Wohin die Schmetterlinge fliegen, solange man etwas vom Bauernhof trägt
  const zielAlt = A.zielMehr;
  A.zielMehr = () => {
    if (hof() && !W.nacht) for (const h of W.helden) if (h.traegt) { if (h.traegt.ei !== undefined) { const k = korb(); return { x: k.x, y: k.y + 40 }; } if (h.traegt.kanne !== undefined) { const b = hungrig(h.a); if (!b) return { x: korb().x, y: korb().y + 40 }; F.z = F.z && weit(F.z, b) < 160 ? F.z : { x: b.x, y: b.y }; return F.z; } }
    return zielAlt ? zielAlt() : null;
  };

  /* Antippen: Huhn, Baby, Kuh oder Ei */
  const tippAlt = A.tipp;
  A.tipp = (h, p) => {
    if (hof() && !W.nacht) {
      const triff = (o, hoch, r) => hypot(p.x - o.x, p.y - (o.y - (o.hub || 0) - hoch * 0.45)) < r;
      const geh = (o, r, dann) => { h.ziel = { x: o.x, y: o.y + 24, r, dann }; W.ringe.push({ x: o.x, y: o.y, t: 0, d: 0.5, r: 90, f: "#fff6d8" }); klang("tipp", { laut: 0.5 }); return true; };
      const weg = (q) => hypot(p.x - q.x, p.y - (q.y - q.hub - q.h * 0.45)), b = F.babys.filter((q) => weg(q) < 62).sort((q, r) => weg(q) - weg(r))[0];
      if (b) { if (h.traegt && h.traegt.kanne !== undefined) return geh(b, 100); b.freut(); b.heisst(); if (weit(b, h.a) > 260) return geh(b, 130); return true; }
      if (!h.traegt) {
        const g = W.sachen.find((q) => q.huhn && triff(q, q.h, 44)); if (g) { g.gack(); return true; }
        if (st().horn) {
          const e = eier().find((q) => !q.weg && !q.getragen && hypot(p.x - q.x, p.y - q.y + 18) < 44); if (e) return geh(e, 90, () => { if (!h.traegt) W.hebe(h); R.hudNeu(); });
          const k = W.land.dinge.find((q) => q.milch && triff(q, q.h, 72)); if (k) { if (A.nahKuh(h) === k) { W.hebe(h); R.hudNeu(); return true; } return geh(k, 140, () => { if (!h.traegt && A.nahKuh(h)) W.hebe(h); R.hudNeu(); }); }
        }
      } else if (korb() && hypot(p.x - korb().x, p.y - korb().y + 40) < 70) return geh(korb(), 110);
    }
    return tippAlt ? tippAlt(h, p) : false;
  };

  /* ---------------------------------------------------------------- *
   *  Das Kapitel: ein Ei, eine Kanne Milch
   * ---------------------------------------------------------------- */
  K.bauernhof = {
    ziel: () => {
      const k = A.kap, h = held();
      if (!k.da) return O.bauernhof;
      if (!F.ei) { const e = eier().filter((d) => !d.weg).sort((a, b) => weit(a, h.a) - weit(b, h.a))[0]; return e ? { x: e.x, y: e.y } : O.bauernhof; }
      if (!F.milch) { const c = W.land.dinge.filter((d) => d.milch).sort((a, b) => weit(a, O.bauernhof) - weit(b, O.bauernhof))[0]; return { x: c.x + 96, y: c.y + 20 }; }
      return null;
    },
    start() { F.ei = F.milch = 0; F.z = null; sprich("farm-0"); },
    tick(k, dt) {
      if (k.fertig || W.nacht) return;
      if (!k.da) { if (W.helden.some((h) => weit(h.a, O.bauernhof) < 300)) { k.da = 1; klang("muh"); sprich("farm-1"); } return; }
      if (F.ei && !k.kuh) { k.kuh = 1; spaeter(1.6, () => sprich("farm-kuh")); }
      if (F.ei && F.milch) { k.fertig = 1; spaeter(4.5, () => { klang("sieg"); R.verdiene(15, held().a.x, held().a.y - 180); for (const b of F.babys) b.freut(); sprich("farm-gut"); }); spaeter(10, () => { if (A.kap === k) A.weiter(); }); }
      k.t = (k.t || 0) + dt;
    },
  };
  // Was erinnern() sagt, wenn es nicht weitergeht
  A.farmSatz = () => (!A.kap.da ? "farm-0" : !F.ei ? "farm-1" : "farm-kuh");

  /* ---------------------------------------------------------------- *
   *  Anschluss an die Welt
   * ---------------------------------------------------------------- */
  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id);
    F.babys = []; F.kueken = 0; F.schlupf = rnd(60, 90);
    if (id !== "hof") return;
    for (const d of kannen()) d.weg = true; // voll werden sie erst bei der Kuh
    huhn("huhn-1", 230, 1600, 74); huhn("huhn-2", 300, 1690, 68); huhn("huhn-1", 120, 1660, 70); huhn("huhn-2", 400, 1640, 66);
    for (let i = 0; i < 3; i++) baby(i);
  };
  const tickAlt = A.tickMehr;
  A.tickMehr = (dt) => {
    tickAlt(dt);
    if (!hof() || !W.helden.length) return;
    for (const h of W.helden) tickTragen(h);
    if (W.nacht || weit(held().a, O.bauernhof) > 1500) return;
    F.schlupf -= dt;
    if (F.schlupf < 0) { F.schlupf = rnd(80, 130); if (!A.ereignis) schluepfen(wahl(eier().filter((d) => !d.weg && !d.getragen).concat(null))); }
  };
  const mehrAlt = A.vorschlaegeMehr;
  A.vorschlaegeMehr = (l) => { mehrAlt(l); l.push({ id: "bauernhof", bild: "h-bauer", ort: () => O.bauernhof }); };
  A.bauernhof = F;
})();
