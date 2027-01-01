/* =====================================================================
   Reitplatzferien – was ganz weit weg liegt

     Pokal         Er schiesst in den Himmel. Dort gehen Lichter los, und
                   alle Bösen erstarren eine Minute lang: Ein Treffer
                   genügt. Danach lädt er eine Weile auf.
     Inseln        Hinter dem Strand stehen neue Berge, dahinter liegt die
                   Grasinsel; hinter den nächsten Bergen die Häuserinsel.
     Dach-Ninja    Wer ganz weit übers Wasser geflogen ist, verwandelt sich
                   auf der Häuserinsel in einen Ninja mit Maske und springt
                   von Haus zu Haus. Auf jedem Dach wartet ein Stern.
     Grasland      Alles voll Gras, auch oben und an den Seiten. Der
                   Zauberknopf wirft Flugmesser: So wird der Weg frei.
     Wolkenflug    Den schaltet frei, wer eine Show oder einen Film
                   gesehen hat. Ringe, Ballone, Sterne, der Mond – und wer
                   absteigt, fliegt selber.

   Karten und Wege stehen in reitplatz-land.js («hof», «gras», «himmel»).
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
  const KUESTE = 9700, HAEUSER = 13050; // ab hier das grosse Meer, ab hier die Häuserinsel
  const aufHaeusern = (k) => hof() && k.x > HAEUSER;
  A.weitDraussen = () => hof() && W.helden.length > 0 && held().a.x > KUESTE; // auf dem Titelbild reitet noch niemand
  const ruhig = () => !R.redet() && !A.ereignis && !A.nacht && !A.abend && !A.fest && !A.rennen && !A.hilfe && !A.wunsch && W.zeit > W.sperre;
  const preis = (x, y, n = 7) => { klang("fanfare"); P.konfetti(x, y, 200, [...GOLD, "#ff9ecb", "#9fe6ff"], 60); for (let i = 0; i < n; i++) spaeter(0.3 + i * 0.35, () => A.feuerwerk(held().a.x + rnd(-380, 380), held().a.y - 80, rnd(260, 440))); };

  /* ---------------------------------------------------------------- *
   *  Der Pokal schiesst in den Himmel
   * ---------------------------------------------------------------- */
  const PO = { bis: 0, voll: 0, LANG: 60, LADEN: 100 };
  A.pokalDarf = () => st().pokal > 0;
  A.pokalStand = () => (W.zeit < PO.bis ? { an: 1, teil: (PO.bis - W.zeit) / PO.LANG } : { an: 0, teil: klemm(1 - (PO.voll - W.zeit) / (PO.LADEN - PO.LANG), 0, 1) });
  A.pokalSchuss = () => {
    if (!A.pokalDarf() || A.rennen || W.zeit < W.sperre) return;
    if (W.zeit < PO.voll) { klang("stumpf"); if (W.zeit > PO.bis && !R.redet()) einmal("pokalLaedt", "pokal-laedt"); return; }
    st().merk.pokalKnopf = 1; PO.voll = W.zeit + PO.LADEN; PO.bis = W.zeit + PO.LANG + 1.1;
    klang("wurf"); klang("fluegel"); const h = held().a; h.vq = 6; P.stoss(h.x, h.y, 120, GOLD, 30, 320);
    amHimmel(0);
    spaeter(1.1, () => {
      W.starrBis = W.zeit + PO.LANG; W.blitzlicht = 1; W.ruettel = 7; klang("feuer"); klang("verwandlung");
      const boese = W.feinde.some((f) => f.leben > 0);
      if (!einmal("pokalHimmel", "pokal-himmel", "pokal-starr") && !R.redet()) sprich(boese ? "pokal-starr" : "pokal-himmel");
    });
  };
  // Der Pokal hängt oben am Himmel und zieht mit; t zählt ab dem Schuss
  function amHimmel(t0) {
    const s = sache({ x: held().a.x, y: held().a.y, t: t0, fw: 0 });
    const ort = () => { const k = R.B.kam, u = klemm(s.t / 1.1, 0, 1), e = u * u * (3 - 2 * u); return [misch(s.x, k.x, e), misch(s.y - 160, k.y - (R.B.hoch / k.z) * 0.33, e) + sin(W.zeit * 1.6) * 8 * e]; };
    const kraft = () => klemm(s.t - 1.1, 0, 1) * klemm((PO.LANG + 1.1 - s.t) / 2.5, 0, 1);
    s.tick = (dt) => {
      s.t += dt; if (s.t > PO.LANG + 1.1) { s.weg = true; klang("funkeln"); return; }
      if (s.t < 1.1) { const [x, y] = ort(); for (let i = 0; i < 2; i++) P.wurf({ x: x + rnd(-20, 20), y: y + 60, vx: rnd(-50, 50), vy: rnd(60, 180), f: wahl([...GOLD, "#ff9ecb"]), s: rnd(18, 36), dauer: 0.7 }); return; }
      s.fw -= dt; if (s.fw < 0) { s.fw = rnd(1.6, 3); A.feuerwerk(R.B.kam.x + rnd(-480, 480), R.B.kam.y - 60, rnd(140, 330)); }
      if (Math.random() < dt * 12) { const [x, y] = ort(); P.wurf({ x: x + rnd(-500, 500), y: y + rnd(-60, 200), vy: 70, form: wahl(["~stern", "~funke"]), f: wahl(wahl(R.BOGEN)), s: rnd(14, 34), vd: rnd(-2, 2), dauer: 1.8 }); }
    };
    s.licht = (B) => { const [x, y] = ort(); B.schein(x, y + 200, 900, "#ffe9b0", 0.25 * kraft()); };
    s.glanz = (B) => {
      const g = kraft() * misch(0.42, 1, klemm((9 - s.t) / 3, 0, 1)), [x, y] = ort(); // zuerst blendet es, dann sieht man wieder, wen man besiegen kann
      if (g > 0) {
        B.norm(); B.ton("#1d1650", 0.5 * g); B.kasten(R.B.kam.x - 3000, R.B.kam.y - 3000, 6000, 6000);
        for (let i = 0; i < 14; i++) { const w = (i / 14) * 2 * PI + W.zeit * 0.22 * (i % 2 ? 1 : -0.7); B.ton(R.BOGEN[i % 7][0], (0.15 + 0.08 * sin(W.zeit * 2.3 + i * 1.7)) * g, 1); B.bild("~strahl", x, y, 1000 + 160 * sin(W.zeit + i), 0.5, 1, 0.9, w); }
        for (let i = 0; i < 7; i++) { const w = W.zeit * 0.5 + i * 0.9; B.schein(x + cos(w) * 420, y + 110 + sin(w * 1.3) * 130, 210, R.BOGEN[i][0], 0.2 * g); }
        B.schein(x, y, 200, "#fff0b0", 0.5 * g);
      }
      B.norm(); B.bild("pokal", x, y, 150, 0.5, 0.5, s.t > 1.1 ? (cos(W.zeit * 1.4) < 0 ? -1 : 1) * max(0.35, abs(cos(W.zeit * 1.4))) : 1, s.t < 1.1 ? s.t * 11 : 0); B.norm();
    };
  }

  /* ---------------------------------------------------------------- *
   *  Dach-Ninja: von Haus zu Haus
   * ---------------------------------------------------------------- */
  const NI = { sterne: new Map(), n: 0, gesagt: 0 };
  const ninjaDarfAlt = A.ninjaDarf;
  A.dachDarf = (h) => Boolean(h && st().dachninja && st().horn && st().knopf.ab && aufHaeusern(h.a));
  A.ninjaDarf = (h) => ninjaDarfAlt(h) || A.dachDarf(h);
  const daecher = () => (hof() ? W.land.dinge.filter((d) => d.dach) : []);
  const first = (d) => ({ x: d.x, y: d.y + d.ry + 24, z: d.h * d.dach + d.ry + 24 }); // der Ort auf dem First, vor dem Haus gezeichnet
  function spring(h, nach, haus) {
    const k = h.m, d = hypot(nach.x - k.x, (nach.y - nach.z) - (k.y - k.z));
    h.ziel = null; h.dach = { haus, von: { x: k.x, y: k.y, z: k.z }, nach, t: 0, dauer: klemm(0.34 + d / 1500, 0.45, 0.95), hoch: 90 + d * 0.16, ruhe: 0.22, seit: 0 };
    if (abs(nach.x - k.x) > 20) k.dir = nach.x > k.x ? 1 : -1;
    klang("sprung"); for (let i = 0; i < 7; i++) P.wurf({ x: k.x + rnd(-26, 26), y: k.y, z: k.z + rnd(0, 16), vx: rnd(-60, 60), vz: rnd(0, 40), form: "~wolke", f: wahl(["#c9c4d8", "#ffb3d6"]), s: rnd(18, 34), dauer: 0.5, licht: 0 });
  }
  const aufsDach = (h, d) => spring(h, first(d), d);
  // Der Springen-Knopf: vom Boden aufs nächste Dach, vom Dach aufs nächste Haus, auf dem man noch nicht war
  A.dachSprung = (h) => {
    const k = h.m, D = h.dach;
    if (D && D.t < 1) return true;
    const l = daecher().filter((d) => !D || d !== D.haus);
    if (!D) { const d = l.sort((a, b) => weit(a, k) - weit(b, k))[0]; if (!d || weit(d, k) > 640) return false; aufsDach(h, d); return true; }
    const d = l.filter((q) => weit(q, k) < 1150).sort((a, b) => weit(a, k) + (NI.sterne.has(a) ? 0 : 900) - weit(b, k) - (NI.sterne.has(b) ? 0 : 900))[0];
    if (d) aufsDach(h, d); return true;
  };
  A.dachTakt = (h, dt, wx, wy) => {
    const D = h.dach, k = h.m;
    if (!D) return false;
    k.vx = k.vy = k.vz = 0; k.tempo = 0; k.dirS = misch(k.dirS, k.dir, 1 - Math.exp(-dt * 13));
    if (D.t < 1) {
      D.t = min(1, D.t + dt / D.dauer); const u = D.t;
      k.x = misch(D.von.x, D.nach.x, u); k.y = misch(D.von.y, D.nach.y, u); k.z = misch(D.von.z, D.nach.z, u) + sin(u * PI) * D.hoch;
      P.wurf({ x: k.x - k.dir * 20, y: k.y, z: k.z + 60, f: wahl(["#ff8ac0", "#8a63d8", "#ffd23e"]), s: 20, dauer: 0.45 });
      if (D.t >= 1) landen(h, D);
      return true;
    }
    D.seit += dt; D.ruhe -= dt;
    if (!D.haus) { h.dach = null; return false; }
    Object.assign(k, first(D.haus));
    if (D.ruhe < 0 && hypot(wx, wy) > 0.35) {
      const l = hypot(wx, wy); let gut = null, gw = 1e9;
      for (const d of daecher()) { if (d === D.haus) continue; const dx = d.x - D.haus.x, dy = d.y - D.haus.y, e = hypot(dx, dy), c = (dx * wx + dy * wy) / e / l; if (e > 1150 || c < 0.55) continue; const w = e * (1.8 - c); if (w < gw) { gw = w; gut = d; } }
      if (gut) aufsDach(h, gut); else if (wy / l > 0.6) spring(h, { x: k.x + (wx / l) * 160, y: D.haus.y + D.haus.ry + 130, z: 0 }, null); else { D.ruhe = 0.5; k.dir = wx >= 0 ? 1 : -1; klang("ab"); }
    }
    return true;
  };
  function landen(h, D) {
    klang("ab"); h.m.vq = 5; P.stoss(h.m.x, h.m.y, h.m.z, ["#ffffff", "#ffb3d6", "#c9c4d8"], 10, 150, "~scheibe", 14);
    if (!D.haus) { h.dach = null; h.m.z = 0; return; }
    const s = NI.sterne.get(D.haus);
    if (!s) return;
    NI.sterne.delete(D.haus); s.weg = true; NI.n += 1;
    klang("ton", { hoehe: NI.n }); klang("schatz"); P.stoss(s.x, s.y, s.z, GOLD, 26, 340, ["~stern", "~funke"], 24); R.verdiene(3, s.x, s.y - s.z);
    R.zaehler(NI.n, 8, "~stern");
    if (A.kap && A.kap.id === "ferne" && NI.n === 3) A.kap.gut = 1;
    if (NI.sterne.size) return;
    st().daecher = (st().daecher || 0) + 1; R.verdiene(25, s.x, s.y - s.z); preis(s.x, s.y); sprich("dach-alle"); R.sichern();
    spaeter(6, () => { R.zaehler(0, 0); NI.n = 0; }); spaeter(40, () => { if (hof()) sterneAufs(); });
  }
  function sterneAufs() {
    for (const s of NI.sterne.values()) s.weg = true;
    NI.sterne.clear(); NI.n = 0;
    for (const d of daecher()) {
      const f = first(d), s = sache({ x: f.x, y: f.y, z: f.z + 86, t: rnd(0, 6), tiefe: f.y + 4 });
      s.tick = (dt) => { s.t += dt; };
      s.malen = (B) => { if (!st().dachninja || !B.sicht(s.x, s.y - s.z, 120)) return; B.norm(); B.bild("lachstern", s.x, s.y - s.z + sin(s.t * 2) * 8, 74, 0.5, 0.5, 0.4 + 0.6 * abs(cos(s.t * 1.3))); };
      s.glanz = (B) => { if (st().dachninja && B.sicht(s.x, s.y - s.z, 160)) { B.schein(s.x, s.y - s.z, 110, "#ffd76a", 0.6); B.norm(); } };
      NI.sterne.set(d, s);
    }
  }
  const maleNinjaAlt = A.maleNinja;
  A.maleNinja = (B, h) => {
    if (h.ninja !== "dach") { maleNinjaAlt(B, h); return; }
    const k = h.m, D = h.dach, H = B.mass("steh-1").h * W.S * (D ? 1.3 : 1.02), g = H / B.mass("dach-1").h, d = k.dirS || k.dir;
    const luft = D ? D.t < 1 : k.z > 8, b = luft ? (D && D.t > 0.86 ? "dach-4" : "dach-3") : D ? (D.seit < 0.24 ? "dach-4" : "dach-1") : k.tempo > 0.12 ? "dach-2" : "dach-1";
    const hops = !luft && !D ? abs(sin(k.gang)) * 8 * min(1, k.tempo * 3) : 0;
    B.norm(); B.bild(b, k.x, k.y - k.z - hops, B.mass(b).h * g, 0.5, 0.985, d, luft && D ? (D.t - 0.5) * 0.5 * d : sin(k.gang) * 0.05 * min(1, k.tempo * 3) * d, 1 + (luft ? 0 : sin(W.zeit * 2.6) * 0.015));
  };
  const ninjaWegAlt = A.ninjaWeg;
  A.ninjaWeg = (h, zeigt) => { h.dach = null; if (h.ninja === "dach") R.zaehler(0, 0); ninjaWegAlt(h, zeigt); };

  /* Wie weit ging es schon übers Meer? */
  let meerT = 0;
  function tickMeer(dt) {
    const h = held(), s = st();
    const nass = (k) => W.land.lage(1, k.x, k.y) > 2;
    if (h.reitet && h.p.x > KUESTE && nass(h.p)) s.meerweit = (s.meerweit || 0) + hypot(h.p.vx, h.p.vy) * dt;
    if (s.horn && !s.dachninja && aufHaeusern(h.a) && !nass(h.a) && ((s.meerweit || 0) > 1000 || (A.kap && A.kap.id === "ferne"))) { s.dachninja = 1; klang("fanfare"); sprich("dach-frei"); R.sichern(); R.hudNeu(); R.hudPuls("ninja"); return; }
    for (const q of W.helden) if (q.ninja === "dach" && !aufHaeusern(q.a) && !q.dach) A.ninjaWeg(q, true);
    meerT += dt;
    if (meerT < 3) return;
    meerT = 0;
    if (!ruhig()) return;
    if (weit(h.a, O.grasinsel) < 620) { if (!(A.kap && A.kap.id === "ferne")) einmal("grasinsel", "ferne-1"); } else if (aufHaeusern(h.a)) { if (!s.dachninja) einmal("dachHinweis", "dach-weit"); else if (!s.merk.dachKnopf && !h.ninja) { s.merk.dachKnopf = 1; sprich("dach-knopf"); R.hudPuls("ninja"); } }
  }

  /* ---------------------------------------------------------------- *
   *  Grasland
   * ---------------------------------------------------------------- */
  const GR = { n: 0, schnitt: 0 };
  const TIERLI = [["hase", 72], ["igel", 58], ["fuchs", 92], ["frosch", 74], ["reh", 132], ["kueken", 62]];
  function schneide(d) {
    if (d.weg) return;
    d.weg = true; GR.schnitt += 1;
    P.stoss(d.x, d.y, 50, ["#4e9443", "#7cc25a", "#a6dc7a", "#2f6b38"], 9, 240, "~blatt", 24);
    if (GR.schnitt % 3 === 0) klang("klapp", { laut: 0.5 });
    if (Math.random() < 0.13) W.streue(d.x, d.y, 1);
  }
  const maehe = (x, y, r) => W.land.umgebung(x, y, r + 30, (d) => { if (d.halm && hypot(d.x - x, (d.y - y) * 1.25) < r) schneide(d); });
  A.grasWurf = (h, ziel) => {
    if (h.schuss > 0) return false;
    h.schuss = 0.36; h.schwungT = 0.3; klang("wurf");
    const k = h.a, t = hypot(h.taste.x, h.taste.y) > 0.2 ? [h.taste.x, h.taste.y] : ziel ? [ziel.x - k.x, ziel.y - k.y] : hypot(k.vx, k.vy) > 60 ? [k.vx, k.vy] : W.wegweiser && weit(W.wegweiser, k) > 60 ? wohin(k) : [k.dir, 0];
    const l = hypot(t[0], t[1]) || 1, zx = t[0] / l, zy = t[1] / l;
    if (abs(zx) > 0.2) k.dir = zx > 0 ? 1 : -1;
    maehe(k.x + zx * 50, k.y + zy * 40, 92);
    for (const s of [-34, 34]) { // zwei Messer nebeneinander: Der Weg wird breit genug für ein Einhorn
      const e = { t: 0, dauer: 0.78, x: k.x - zy * s, y: k.y + zx * s * 0.8, tick(dt) { e.x += zx * 860 * dt; e.y += zy * 860 * dt; P.wurf({ x: e.x, y: e.y, z: 60, f: "#cfe8ff", s: 15, dauer: 0.35 }); maehe(e.x, e.y, 64); }, malen: (B) => { B.norm(); B.bild("messer", e.x, e.y - 62, 62, 0.5, 0.5, zx >= 0 ? 1 : -1, e.t * 17); } };
      W.effekte.push(e);
    }
    return true;
  };
  const wohin = (k) => { const a = W.wegweiser.x - k.x, b = W.wegweiser.y - k.y; return [a, b]; };
  function grasStart() {
    GR.n = 0; GR.schnitt = 0;
    for (const h of W.helden) { h.fluegel = 0; h.flZ = 0; }
    const T = { such: [] };
    W.land.art.orte.forEach(([x, y], i) => {
      const [art, h] = TIERLI[i], s = sache({ x, y, t: rnd(0, 6), da: 0, hub: 0 });
      s.tick = (dt) => {
        s.t += dt;
        if (s.da) { s.da += dt; s.hub = abs(sin(s.da * 7)) * 46 * klemm((5 - s.da) / 4, 0.3, 1); if (s.da > 1.6) { s.x += s.dir * 190 * dt; if (s.da > 7) { s.weg = true; P.stoss(s.x, s.y, 50, GOLD, 8, 160); } } return; }
        if (Math.random() < dt * 5) P.wurf({ x: x + rnd(-40, 40), y: y + 30, z: rnd(110, 180), vz: 60, form: wahl(["~stern", "~funke"]), f: wahl(GOLD), s: rnd(14, 28), dauer: 1.1 });
        const q = W.helden.find((p) => weit(p.a, s) < 112);
        if (!q) return;
        s.da = 0.01; s.dir = q.a.x < x ? 1 : -1; s.gefunden = true; GR.n += 1; maehe(x, y, 150);
        klang("juhu"); klang("schatz"); P.stoss(x, y, 70, [...GOLD, "#ff9ecb"], 30, 340, ["~stern", "~funke"], 26); W.streue(x, y, 5);
        R.zaehler(GR.n, 6, "hase");
        if (GR.n === 1) einmal("grasTier", "gras-tier"); if (GR.n === 3 && A.kap && A.kap.id === "gras") st().merk.grasGut = 1;
        if (GR.n === 6) fertigGras();
      };
      s.malen = (B) => { if (!B.sicht(s.x, s.y, 160)) return; B.norm(); const z = s.da ? 1 : 0.9 + 0.05 * sin(s.t * 5); B.bild(art, s.x, s.y - s.hub, h * z, 0.5, 0.98, s.da > 1.6 ? -s.dir : 1, s.da ? sin(s.da * 7) * 0.08 : 0); };
      s.glanz = (B) => { if (!s.da) { B.schein(x, y - 50, 150 + 20 * sin(s.t * 3), "#ffe28a", 0.55); B.norm(); } };
      T.such.push(s);
    });
    R.zaehler(0, 6, "hase"); sprich(...(st().merk.gras1 ? ["gras-1"] : ["gras-1", "gras-2"])); st().merk.gras1 = 1;
    R.hudPuls("magie"); maehe(held().a.x, held().a.y, 120);
    T.ziel = () => { const h = held().a; return T.such.filter((s) => !s.gefunden).sort((a, b) => weit(a, h) - weit(b, h))[0] || null; };
    return T;
  }
  function fertigGras() {
    st().merk.grasGut = 1; st().fertig.gras = (st().fertig.gras || 0) + 1; A.krippeRein("glitzersack"); A.krippeRein("glitzersack"); R.verdiene(25, held().a.x, held().a.y - 120); R.sichern();
    preis(held().a.x, held().a.y); spaeter(1.2, () => sprich("gras-gut")); spaeter(6, () => R.zaehler(0, 0));
    const d = W.land.dinge.find((q) => q.tor === "hof"); A.wunsch = { x: d.x, y: d.y + 90 };
  }
  // Oben und an den Seiten hängt das Gras ins Bild
  A.grasRahmen = (B) => {
    const b = B.breit, h = B.hoch, g = klemm(min(b, h) * 0.2, 74, 170), w = (x, i) => sin(W.zeit * 1.3 + i * 1.9 + x * 0.01) * 0.07;
    B.norm();
    for (let r = 0; r < 2; r++) {
      const s = g * (r ? 1 : 1.3); if (!r) B.ton("#8fb58a"); else B.norm();
      for (let i = 0, x = -s * 0.3 + r * s * 0.3; x < b + s * 0.5; x += s * 0.62, i++) B.bild(i % 3 ? "gras-1" : "gras-2", x, -s * 0.16, s, 0.5, 1, i % 2 ? 1 : -1, PI + w(x, i));
      for (let i = 0, y = g * 0.4; y < h + s * 0.4; y += s * 0.66, i++) { const k = s * 0.74; B.bild("gras-1", -k * 0.2, y, k, 0.5, 1, 1, PI * 0.5 + w(y, i + 3)); B.bild("gras-1", b + k * 0.2, y + k * 0.3, k, 0.5, 1, -1, -PI * 0.5 + w(y, i + 7)); }
    }
  };

  /* ---------------------------------------------------------------- *
   *  Flug über die Wolken
   * ---------------------------------------------------------------- */
  const HI = { n: 0, ringe: [], schoen: [], runde: 0, ab: 0 };
  // Bild, Höhe, wie viele, Glitzer, Satz beim ersten Mal
  const SCHOEN = [["mond", 260, 1, 10, "himmel-mond"], ["lachstern", 104, 8, 2], ["herzballon", 150, 7, 2], ["drachen", 170, 5, 3], ["vogel", 110, 6, 2], ["ballon", 330, 4, 4, "himmel-ballon"]];
  const ausserhalb = () => { for (let v = 0; v < 30; v++) { const x = rnd(350, W.land.breit - 350), y = rnd(420, W.land.hoch - 300); if (!R.B.sicht(x, y - 150, 300) && HI.schoen.every((s) => hypot(s.x - x, s.y - y) > 330)) return [x, y]; } return [rnd(350, W.land.breit - 350), rnd(420, W.land.hoch - 300)]; };
  function schoenes([bild, h, , wert, satz]) {
    const [x, y] = bild === "mond" ? [3050, 620] : ausserhalb(), s = sache({ x, y, z: rnd(70, 220), h, t: rnd(0, 9), weg_: 0, r: h * 0.34 + 44, dir: Math.random() < 0.5 ? 1 : -1 });
    const lebt = bild === "vogel" || bild === "drachen", gross = bild === "mond" || bild === "ballon";
    s.tick = (dt) => {
      s.t += dt;
      if (s.fang) { s.fang += dt; if (s.fang > (gross ? 6 : 16)) { s.fang = 0; if (!gross) [s.x, s.y] = ausserhalb(); } return; }
      if (lebt) { s.x += s.dir * (bild === "vogel" ? 130 : 50) * dt; s.y += sin(s.t * 0.9) * 40 * dt; if (s.x < 200 || s.x > W.land.breit - 200) s.dir = s.x < 200 ? 1 : -1; } else if (bild === "ballon") s.x += sin(s.t * 0.2) * 14 * dt;
      const q = W.helden.find((p) => hypot(p.a.x - s.x, p.a.y - s.y) < s.r + 40);
      if (!q) return;
      s.fang = 0.01; klang(gross ? "schatz" : "funkeln"); klang(bild === "vogel" ? "pfiff" : "juhu"); R.verdiene(wert, s.x, s.y - s.z - h * 0.4);
      P.stoss(s.x, s.y, s.z, [...wahl(R.BOGEN), ...GOLD], 30, 360, ["~stern", "~funke", "~herz"], 26);
      if (satz && !R.redet()) einmal(satz, satz);
    };
    s.malen = (B) => { if (!B.sicht(s.x, s.y - s.z, h)) return; const u = s.fang ? (gross ? 1 + 0.16 * sin(s.fang * 14) * max(0, 1 - s.fang) : max(0, 1 - s.fang * 3)) : 1; if (u <= 0) return; B.norm(); B.bild(bild, s.x, s.y - s.z + sin(s.t * 1.7) * 12, h * u, 0.5, 0.5, bild === "vogel" ? -s.dir : 1, bild === "vogel" ? sin(s.t * 6) * 0.1 : sin(s.t * 1.1) * 0.07); };
    s.riss = (B) => { if (!s.fang || gross) B.bild(bild, 0, 0, h * 0.6, 0.5, 0.9); };
    if (bild === "mond" || bild === "lachstern") s.glanz = (B) => { if (!s.fang || gross) { B.schein(s.x, s.y - s.z, h * 0.9, "#fff0b0", 0.45); B.norm(); } };
    HI.schoen.push(s);
  }
  function ringe() { // zwölf Blumenringe auf einer grossen Schlaufe
    HI.n = 0; HI.runde += 1; HI.ringe = [];
    const um = HI.runde % 2 ? 1 : -1, z0 = rnd(0, 1.5);
    for (let i = 0; i < 12; i++) {
      const x = 1050 + i * 395 + rnd(-40, 40), y = 1500 + um * sin(z0 + i * 0.8) * 860, s = sache({ x, y, z: 90 + 110 * (0.5 + 0.5 * sin(i * 1.9)), t: rnd(0, 6), nr: i });
      s.tick = (dt) => {
        s.t += dt;
        if (s.durch) { s.durch += dt; if (s.durch > 0.8) s.weg = true; return; }
        const q = W.helden.find((p) => hypot(p.a.x - x, p.a.y - y) < 108);
        if (!q) return;
        s.durch = 0.01; HI.n += 1; klang("ton", { hoehe: HI.n }); klang("glitzer"); R.verdiene(2, x, y - s.z - 100); q.a.vq = 4; q.eile = 1;
        P.stoss(x, y, s.z + 60, ["#ff9ecb", "#ffd23e", "#9fe6ff", "#c79bff"], 34, 420, ["~bluete", "~stern"], 30); W.ringe.push({ x, y, t: 0, d: 0.7, r: 260, f: "#ffd0e8" });
        R.zaehler(HI.n, 12, "blumenring"); if (HI.n >= 6) st().merk.himmelRinge = 1;
        if (HI.n === 12) { st().fertig.himmel = (st().fertig.himmel || 0) + 1; R.verdiene(25, x, y - 200); A.krippeRein("glitzersack"); A.krippeRein("glitzersack"); preis(x, y); sprich("himmel-gut"); R.sichern(); if (A.kap && A.kap.id === "himmel") spaeter(5, () => { const d = W.land.id === "himmel" && W.land.dinge.find((q) => q.tor === "hof"); if (d) A.wunsch = { x: d.x, y: d.y + 90 }; }); spaeter(9, () => { if (W.land.id === "himmel") { ringe(); R.zaehler(0, 12, "blumenring"); } }); }
      };
      s.malen = (B) => { if (!B.sicht(x, y - s.z, 200)) return; B.norm(); const u = s.durch ? 1 + s.durch * 1.4 : 1; if (s.durch) B.deck(max(0, 1 - s.durch * 1.3)); B.bild("blumenring", x, y - s.z - 60 + sin(s.t * 1.6) * 8, 250 * u, 0.5, 0.5, 1, sin(s.t) * 0.06); if (s.durch) B.deck(1); };
      s.tiefe = y - 30; s.riss = (B) => { if (!s.durch) B.bild("blumenring", 0, 0, 160, 0.5, 0.9); };
      HI.ringe.push(s);
    }
  }
  function himmelStart() {
    HI.runde = 0; HI.schoen = []; HI.ab = 0;
    W.helden.forEach((h) => { h.mFlug = true; h.hoch = 110; W.sitzt(h); for (const k of [h.p, h.m]) Object.assign(k, { fliegt: true, z: 60 }); });
    for (const q of SCHOEN) for (let i = 0; i < q[2]; i++) schoenes(q);
    // Ein Wolkenmeer zieht langsam unter allen vorbei
    const meer = Array.from({ length: 90 }, (_, i) => ({ x: rnd(0, W.land.breit), y: rnd(60, W.land.hoch), h: rnd(150, 330), v: rnd(8, 26), d: i % 2 ? 1 : -1, a: rnd(0.72, 0.96) })).sort((p, q) => p.y - q.y);
    W.effekte.push({ t: 0, dauer: 1e9, boden: true, tick(dt) { for (const q of meer) { q.x += q.v * dt; if (q.x > W.land.breit + 400) q.x = -400; } }, malen(B) { for (const q of meer) if (B.sicht(q.x, q.y, q.h * 1.3)) { B.deck(q.a); B.bild("wolke", q.x, q.y + sin(W.zeit * 0.6 + q.x * 0.004) * 6, q.h, 0.5, 0.6, q.d); } B.deck(1); B.norm(); } });
    ringe(); R.zaehler(0, 12, "blumenring");
    sprich("himmel-1"); st().merk.himmel1 = 1;
    return { tick: himmelTick, ziel: () => { const h = held().a; return HI.ringe.filter((s) => !s.durch).sort((a, b) => weit(a, h) - weit(b, h))[0] || null; } };
  }
  function himmelTick(dt) {
    const alles = [...HI.ringe.filter((s) => !s.durch), ...HI.schoen.filter((s) => !s.fang)];
    for (const h of W.helden) { // man steigt und sinkt von selbst auf die Höhe dessen, was vor einem schwebt
      const k = h.a; let b = null, bd = 420; for (const s of alles) { const d = weit(s, k); if (d < bd) { bd = d; b = s; } }
      h.hoch = misch(h.hoch || 110, b ? b.z : 110 + sin(W.zeit * 0.7) * 16, 1 - Math.exp(-dt * 3));
      for (const q of [h.p, h.m]) if (!q.fliegt) { q.fliegt = true; q.z = max(q.z, 20); }
      if (!h.reitet && Math.random() < dt * 16) P.wurf({ x: k.x - k.dir * 30 + rnd(-16, 16), y: k.y, z: k.z + rnd(20, 90), vz: -40, form: wahl(["~stern", "~funke"]), f: wahl(wahl(R.BOGEN)), s: rnd(10, 22), dauer: 0.9 });
      if (!h.reitet && !h.aufsteigen) { if (!R.redet()) einmal("selberFliegen", "himmel-3"); HI.ab = -1e9; }
    }
    HI.ab += dt;
    if (HI.ab > 24 && !R.redet()) { HI.ab = -1e9; if (einmal("himmelAb", "himmel-2")) R.hudPuls("ab"); }
  }
  /* Nach der Show oder einem Film steht das Wolkentor offen */
  A.himmelAuf = () => {
    if (st().himmel) return false;
    st().himmel = 1; R.sichern(); spaeter(1.2, () => { klang("fanfare"); sprich("himmel-auf"); const d = naechstesTor("himmel"); if (d && !(A.kap && A.kap.id === "himmel")) A.wunsch = vorTor(d); }); return true;
  };
  const vorTor = (d) => ({ x: d.x, y: d.y + d.ry + 20 });
  const naechstesTor = (tor) => (hof() ? W.land.dinge.filter((d) => d.tor === tor).sort((a, b) => weit(a, held().a) - weit(b, held().a))[0] : null);

  /* ---------------------------------------------------------------- *
   *  Kapitel
   * ---------------------------------------------------------------- */
  K.ferne = {
    ziel: () => { const k = A.kap, h = held(); return !k.gras && h.a.x < 11900 ? O.grasinsel : !aufHaeusern(h.a) ? O.hausinsel : h.ninja === "dach" && !h.dach ? daecher().sort((a, b) => weit(a, h.a) - weit(b, h.a)).map((d) => ({ x: d.x, y: d.y + 130 }))[0] : null; },
    start() { sprich("ferne-0"); },
    tick(k) {
      const h = held();
      if (!k.gras && weit(h.a, O.grasinsel) < 560) { k.gras = 1; st().merk.grasinsel = 1; sprich("ferne-1"); }
      if (k.gut && !k.fertig) { k.fertig = 1; spaeter(1.5, () => sprich("dach-gut")); spaeter(6, () => A.weiter()); }
    },
  };
  A.ferneSatz = () => { const k = A.kap || {}, h = held(); return k.fertig ? null : aufHaeusern(h.a) ? (h.ninja === "dach" ? "dach-1" : "dach-knopf") : k.gras ? "ferne-1" : "ferne-0"; };
  K.himmel = { ziel: () => { const d = naechstesTor("himmel"); return d ? vorTor(d) : null; }, start() { st().himmel = 1; if (!st().merk.himmelRinge) sprich("himmel-0"); }, tick(k) { if (st().merk.himmelRinge && !k.gut) { k.gut = 1; spaeter(1, () => A.weiter()); } } };
  K.gras = { ziel: () => { const d = naechstesTor("gras"); return d ? vorTor(d) : null; }, start() { if (!st().merk.grasGut) sprich("gras-0"); }, tick(k) { if (st().merk.grasGut && !k.gut) { k.gut = 1; spaeter(1, () => A.weiter()); } } };

  /* ---------------------------------------------------------------- *
   *  Anschluss
   * ---------------------------------------------------------------- */
  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id);
    for (const h of W.helden) { h.mFlug = false; h.hoch = 0; h.dach = null; }
    NI.sterne.clear(); NI.n = 0; meerT = 0;
    if (W.zeit < PO.bis) amHimmel(PO.LANG + 1.1 - (PO.bis - W.zeit));
    if (id === "hof") {
      sterneAufs();
      for (const t of W.tueren) if (t.tor === "himmel") t.aus = () => !st().himmel || !st().horn; else if (t.tor === "gras") t.aus = () => st().kapitel < 4;
    } else if (id === "gras") A.welt = grasStart(); else if (id === "himmel") A.welt = himmelStart();
  };
  const reiseAlt = A.vorReise;
  A.vorReise = (ziel) => { reiseAlt(ziel); if (ziel === "gras") R.landNeu("gras"); }; // das Gras ist nachgewachsen
  const tickAlt = A.tickMehr;
  let wolkT = 0, pokT = 0;
  A.tickMehr = (dt) => {
    tickAlt(dt);
    if (!W.helden.length || !hof()) return;
    tickMeer(dt);
    // Das Wolkentor ist noch zu: einmal sagen, wie es aufgeht
    wolkT += dt; if (wolkT > 1) { wolkT = 0; if (!st().himmel && ruhig() && st().kapitel >= 4) { const d = naechstesTor("himmel"); if (d && weit(d, held().a) < 300) einmal("himmelZu", "himmel-zu"); } }
    if (st().pokal && !st().merk.pokalKnopf && ruhig()) { pokT += dt; if (pokT > 20) { pokT = -40; if (einmal("pokalHinweis", "pokal-knopf")) R.hudPuls("pokal"); } }
  };
  const tippAlt = A.tipp;
  A.tipp = (h, p) => {
    if (W.land.id === "gras") { // dorthin fliegen die Messer, und man reitet gleich nach
      const k = h.a; A.grasWurf(h, p); h.ziel = { x: p.x, y: p.y, r: 30 };
      for (let i = 1; i < 4; i++) spaeter(i * 0.4, () => { if (h.ziel && weit(k, p) > 110) { h.schuss = 0; A.grasWurf(h, p); } });
      return true;
    }
    if (h.ninja === "dach") {
      if (h.dach && h.dach.t < 1) return true;
      const tuer = W.tueren.find((t) => t.stube && abs(p.x - t.x) < 84 && p.y > t.y - t.h * 0.4 && p.y < t.y + 34); // auf eine Haustür getippt: hinunter und hinein
      if (tuer) { if (!h.dach) return false; spring(h, { x: tuer.x, y: tuer.y + 130, z: 0 }, null); spaeter(1.2, () => { if (h.ninja && !h.dach) { tuer.ruhe = false; h.ziel = { x: tuer.x, y: tuer.y, r: 24 }; } }); return true; }
      const d = daecher().find((q) => abs(p.x - q.x) < q.r + 20 && p.y < q.y + 30 && p.y > q.y - q.h);
      if (d && !(h.dach && h.dach.haus === d)) { if (weit(d, h.m) < 1250) { aufsDach(h, d); return true; } } else if (d) { A.dachSprung(h); return true; }
      if (h.dach) { const x = klemm(p.x, h.m.x - 420, h.m.x + 420), y = klemm(p.y, h.dach.haus.y + 110, h.dach.haus.y + 420); spring(h, { x, y, z: 0 }, null); return true; }
    }
    return tippAlt ? tippAlt(h, p) : false;
  };
  const mehrAlt = A.vorschlaegeMehr;
  A.vorschlaegeMehr = (l) => {
    mehrAlt(l);
    const s = st();
    if (s.kapitel < 4) return;
    l.push({ id: "gras", fern: 2, bild: "t-gras", ort: () => vorTor(naechstesTor("gras")) });
    if (s.himmel) l.push({ id: "himmel", fern: 2, bild: "t-himmel", ort: () => vorTor(naechstesTor("himmel")) });
    l.push({ id: "grasinsel", fern: 2, bild: "ballon", ort: () => O.grasinsel }, { id: "hausinsel", fern: 2, bild: "dorf-3", ort: () => O.hausinsel });
    if (s.dachninja && aufHaeusern(held().a)) l.push({ id: "dach", fern: 2, bild: "dach-3", ort: () => null, tu: () => { const h = held(); if (!h.ninja) A.ninjaTipp(h); else A.dachSprung(h); } });
  };
  A.ferne = { PO, NI, GR, HI, daecher, aufsDach };
})();
