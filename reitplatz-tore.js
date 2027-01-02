/* =====================================================================
   Reitplatzferien – alte und steinerne Tore, Ninja und Sternenglanz

     Sternenglanz   Ein Druck auf den Stern, und das Einhorn ist ein
                    gewöhnliches Pferd: kein Horn, keine Flügel, und die
                    Bösen lassen es in Ruhe. Nochmals drücken: Einhorn.
     Ninja          Malvina verwandelt sich. Vom Bösewichthaus trägt der
                    Ninja den Sack mit den Sternen zum netten Haus; wen
                    ein Wächter anleuchtet, der ist kurz ein Busch.
     Altes Tor      Wer hindurchgeht, steht im eigenen Haus.
     Steinernes Tor Mit dem bösen Baum drauf. Dahinter liegt ein
                    Bösewichtland, und nach jedem befreiten kommt ein
                    neues (reitplatz-land.js, «boese»), immer weiter.
     Burg           Im Thronsaal sitzen der König, die Königin, drei
                    Prinzen und zwei Prinzessinnen und saugen die Magie
                    weg. Das Glöckchen holt sie zurück.

   Nichts davon kann man verlieren: Jeder Weg geht weiter oder heim.
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const P = W.P;
  const ST = R.ST;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor } = Math;
  const { held, sache, kante, wildes, K } = A.innen;
  const O = R.ORTE;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const spaeter = A.spaeter;
  const st = () => R.stand;
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const hof = () => W.land && W.land.id === "hof";
  const imBoesen = () => W.land && W.land.id === "boese";
  const vorTor = (d) => ({ x: d.x, y: d.y + d.ry + 20 });

  /* ---------------------------------------------------------------- *
   *  Sternenglanz: Einhorn – gewöhnliches Pferd – Einhorn
   * ---------------------------------------------------------------- */
  const STERN = ["#ffffff", "#fff3b8", "#ffd23e", "#bfe8ff"];
  A.sternTipp = (h) => {
    if (!h || !st().horn || A.rennen || (h.gefangen && !h.pferd)) return;
    const p = h.p;
    if (h.stall === 2) { klang("ab"); R.hudPuls("ab"); return; } // es steht im Stall: zuerst rufen
    if (!h.pferd && (p.z > 12 || p.fliegt || p.ueberWasser || p.ueberBerg)) { klang("stumpf"); return; } // ohne Flügel fiele es herunter
    h.pferd = !h.pferd; h.horn = h.fluegel = h.pferd ? 0 : 1;
    st().merk.sternKnopf = 1;
    klang(h.pferd ? "funkeln" : "verwandlung"); klang("wieher"); p.vz = 260; p.z = max(p.z, 1); h.glut = h.pferd ? 0 : 1;
    W.ringe.push({ x: p.x, y: p.y, t: 0, d: 0.7, r: 230, f: "#fff3b8" });
    // Der Sternenglanz rieselt von oben über das ganze Pferd
    W.effekte.push({ t: 0, dauer: 1.1, y: 0, tick(dt) { for (let i = 0; i < 4; i++) if (Math.random() < dt * 40) P.wurf({ x: p.x + rnd(-110, 110), y: p.y + rnd(-14, 14), z: p.z + 270 - this.t * 130, vz: -170, form: Math.random() < 0.5 ? "~stern" : "~funke", f: wahl(STERN), s: rnd(14, 32), vd: rnd(-3, 3), dauer: 0.9 }); }, licht(B) { B.schein(p.x, p.y - 120, 330, "#fff3b8", 0.9 * klemm(1.1 - this.t, 0, 1)); } });
    if (h.pferd) spaeter(0.7, () => einmal("pferd", "stern-1")); else spaeter(0.7, () => einmal("wiederEinhorn", "stern-2"));
    R.hudNeu();
  };
  /* Braucht das Ziel Flügel, blinkt der Stern */
  let flugT = 0;
  function tickPferd(dt) {
    const h = held();
    if (!h.pferd || !h.reitet || !W.wegweiser) { flugT = 0; return; }
    flugT += dt;
    if (flugT < 6) return;
    flugT = -24;
    if (W.strecke(h.a.x, h.a.y, W.wegweiser.x, W.wegweiser.y) > 1e8) { R.hudPuls("stern"); if (!R.redet()) einmal("sternFlug", "stern-3"); }
  }

  /* ---------------------------------------------------------------- *
   *  Der Ninja
   * ---------------------------------------------------------------- */
  const N = { ph: null, sackBis: 0, wachen: [] }; // ph: null · hin · schleichen
  const rauch = (x, y) => { klang("rauch"); for (let i = 0; i < 22; i++) P.wurf({ x: x + rnd(-44, 44), y: y + rnd(-10, 10), z: rnd(8, 120), vx: rnd(-110, 110), vz: rnd(10, 90), luft: 2, form: "~wolke", f: wahl(["#4a4460", "#6b6580", "#8f8aa4", "#c9c4d8"]), s: rnd(30, 62), sEnd: 90, dauer: rnd(0.6, 1.1), licht: 0, a: 0.85 }); P.stoss(x, y, 70, ["#ff9ecb", "#ffd23e", "#ffffff"], 12, 260); };
  A.ninjaDarf = (h) => Boolean(h && h.kind === "regenbogen" && st().horn && st().knopf.ab);
  A.ninjaTipp = (h) => {
    if (!A.ninjaDarf(h) || A.rennen || h.gefangen || h.imLoch || h.wartet || h.aufsteigen) return;
    if (h.ninja) { A.ninjaWeg(h, true); return; }
    if (h.reitet) {
      if (h.p.z > 10 || h.p.ueberWasser || h.p.ueberBerg) { klang("stumpf"); return; }
      W.steigAbAuf(h, true); if (h.reitet) return;
      Object.assign(h.m, { z: 0, vz: 0 });
    }
    h.ninja = A.dachDarf && A.dachDarf(h) ? "dach" : true; h.busch = 0; h.strick = false; h.ziel = null;
    st().merk.ninjaKnopf = 1;
    rauch(h.m.x, h.m.y); h.m.vz = 420; h.m.z = 2;
    if (hof() && !A.nacht && W.zeit > N.sackBis && h.m.x < 5300 && weit(h.m, O.versteck) < 3000) { N.ph = "hin"; spaeter(0.9, () => { if (!einmal("ninja", "ninja-1", "ninja-2") && h.ninja) sprich("ninja-2"); }); } else if (h.ninja === "dach") spaeter(0.9, () => { if (!einmal("dachNinja", "dach-1") && h.ninja && !R.redet()) sprich("dach-1"); }); else spaeter(0.9, () => einmal("ninja", "ninja-1"));
    R.hudNeu();
  };
  A.ninjaWeg = (h, zeigt) => {
    if (!h.ninja) return;
    h.ninja = false; h.busch = 0;
    if (zeigt) { rauch(h.m.x, h.m.y); klang("juhu"); }
    if (N.ph) { N.ph = null; N.sack = null; wachenWeg(); }
    R.hudNeu();
  };
  /* Flugsterne statt Zauber */
  A.ninjaWurf = (h, z) => {
    if (h.schuss > 0 || h.busch > 0) return false;
    h.schuss = 0.34; klang("wurf");
    const k = h.m, ziel = z || W.besteZiel(h, 640);
    let zx = k.dir, zy = 0;
    if (ziel) { const a = ziel.x - k.x, b = ziel.y - k.y, l = hypot(a, b) || 1; zx = a / l; zy = b / l; k.dir = zx >= 0 ? 1 : -1; }
    for (const s of ziel ? [0] : [-0.16, 0, 0.16]) {
      const wx = zx * cos(s) - zy * sin(s), wy = zx * sin(s) + zy * cos(s);
      const e = { t: 0, dauer: 1, x: k.x + wx * 30, y: k.y, tick(dt) {
        e.x += wx * 900 * dt; e.y += wy * 900 * dt;
        P.wurf({ x: e.x, y: e.y, z: 64, f: wahl(["#ffd23e", "#ffffff"]), s: 15, dauer: 0.35 });
        for (const f of W.zielListe()) if (hypot(f.x - e.x, (f.y - e.y) * 1.2) < (f.r || 40) + 28) { e.t = 9; W.treffe(f, h.kind, h, 1); P.stoss(e.x, e.y, 70, GOLD, 10, 220); return; }
      }, malen: (B) => { for (const [f, g] of [["#3a3550", 50], ["#dfe8ff", 42], ["#3a3550", 13]]) { B.norm(); B.ton(f); B.bild(g === 13 ? "~scheibe" : "~stern", e.x, e.y - 64, g, 0.5, 0.5, 1, e.t * 22); } B.norm(); } };
      W.effekte.push(e);
    }
    return true;
  };
  A.ninjaHoch = () => R.B.mass("steh-1").h * W.S * 1.06; // der Ninja ist so gross wie das Kind selber
  A.maleNinja = (B, h) => {
    const k = h.m, H = A.ninjaHoch(h), g = H / B.mass("ninja-1").h;
    const d = k.dirS || k.dir;
    B.norm();
    if (h.busch > 0) { const u = klemm((2.6 - h.busch) * 6, 0, 1); B.bild("ninjabusch", k.x, k.y, H * 0.86 * u, 0.5, 0.97, 1, sin(W.zeit * 26) * 0.03 * (h.busch > 1.9 ? 1 : 0)); return; }
    const wache = N.wachen.some((w) => weit(w, k) < 430);
    const b = k.z > 8 ? "ninja-4" : k.tempo > 0.12 ? (wache ? "ninja-3" : "ninja-2") : wache ? "ninja-3" : "ninja-1";
    const hoch = B.mass(b).h * g, hops = k.z > 8 ? 0 : abs(sin(k.gang)) * 7 * min(1, k.tempo * 3), nick = k.z > 8 ? 0 : sin(k.gang) * 0.05 * min(1, k.tempo * 3);
    if (N.sack === h) B.bild("beute", k.x - d * 34, k.y - k.z - H * 0.3 - hops, H * 0.66, 0.5, 0.5, d, -0.24 * d + nick);
    B.norm(); B.bild(b, k.x, k.y - k.z - hops, hoch, 0.5, 0.985, d, nick * d);
  };

  /* Die Wächter: Sie drehen ihre Runden mit der Laterne */
  const WEG = [[[1190, 720], [1390, 640]], [[1620, 660], [1820, 720]], [[1960, 810], [2130, 870]]];
  const wachenWeg = () => { for (const w of N.wachen) { w.weg = true; P.stoss(w.x, w.y, 80, ["#4a4460", "#8f8aa4", "#ffcf7a"], 16, 200, "~wolke", 30); } N.wachen = []; };
  function wache(pt) {
    const s = { x: pt[0][0], y: pt[0][1], h: 158, dir: 1, dirS: 1, nr: 1, gang: 0, wart: rnd(0.4, 1.6), blind: 0, staunt: 0, auf: 0 };
    s.tick = (dt) => {
      if ((W.starrBis || 0) > W.zeit) return; // der Pokal leuchtet: auch Wächter stehen still
      s.auf = min(1, s.auf + dt * 3); s.dirS = misch(s.dirS, s.dir, 1 - Math.exp(-dt * 7)); s.staunt = max(0, s.staunt - dt);
      const h = N.sack;
      if (h && h.ninja && !(h.busch > 0) && W.zeit > s.blind && !s.staunt) {
        const dx = (h.m.x - s.x) * s.dir, dy = abs(h.m.y - s.y), reich = max(110, 215 - N.mal * 35);
        if ((dx > 0 && dx < reich && dy < 34 + dx * 0.28) || hypot(dx, dy) < 52) { entdeckt(s, h); return; }
      }
      if (s.staunt > 0) return;
      s.wart -= dt;
      if (s.wart > 0) return;
      const [zx, zy] = pt[s.nr], dx = zx - s.x, dy = zy - s.y, d = hypot(dx, dy);
      if (d < 8) { s.nr = 1 - s.nr; s.wart = rnd(1, 2); return; }
      s.x += (dx / d) * 62 * dt; s.y += (dy / d) * 62 * dt; s.dir = dx > 0 ? 1 : -1; s.gang += dt * 7;
    };
    s.malen = (B) => { if (!B.sicht(s.x, s.y, 220)) return; B.norm(); B.bild("wache", s.x, s.y - abs(sin(s.gang)) * 6, s.h * s.auf, 0.5, 0.98, -s.dirS || -1, sin(s.gang) * 0.04); if (s.staunt > 0.3) { B.norm(); B.bild("~blase", s.x, s.y - s.h - 36, 84, 0.5, 0.5); B.bild("ninjabusch", s.x, s.y - s.h - 42, 46, 0.5, 0.5); } };
    s.riss = (B) => B.bild("wache", 0, 0, s.h, 0.5, 0.98, -s.dirS || -1);
    s.glanz = (B) => { const f = s.staunt > 0 ? "#ff9a5a" : "#ffe08a"; B.ton(f, 0.42, 1); B.bild("~strahl", s.x + s.dir * 30, s.y - 62, 290, 0.5, 1, 0.9, (PI / 2 + 0.2) * s.dir); B.schein(s.x + s.dir * 44, s.y - 60, 110, f, 0.7); B.norm(); };
    s.licht = (B, k) => B.schein(s.x + s.dir * 90, s.y - 30, 260, "#ffcf8a", 0.8 * k);
    N.wachen.push(sache(s));
    return s;
  }
  // Erwischt? Hui, schon steht da nur noch ein Busch. Verlieren kann man nicht.
  function entdeckt(s, h) {
    N.mal += 1; h.busch = 2.6; h.ziel = null; h.m.vx = h.m.vy = 0;
    s.staunt = 2.3; s.blind = W.zeit + 6.5; s.wart = 0.4;
    klang("schreck"); spaeter(0.1, () => klang("funkeln")); P.stoss(h.m.x, h.m.y, 60, ["#7fc76a", "#5a9a4a", "#b0e28c"], 18, 220, "~blatt", 20);
    spaeter(0.4, () => { if (!R.redet()) einmal("ninjabusch", "ninja-busch"); });
    spaeter(2.3, () => { s.dir = h.m.x > s.x ? -1 : 1; }); // und dreht sich wieder weg
  }
  /* Der Sack mit den gestohlenen Sternen vor dem Bösewichthaus */
  function sack() {
    const s = { x: O.versteck.x + 96, y: O.versteck.y + 6, da: 1 };
    s.tick = (dt) => {
      const bereit = W.zeit > N.sackBis && !N.sack && !W.nacht; s.da = misch(s.da, bereit ? 1 : 0, 1 - Math.exp(-dt * 6));
      if (!bereit) return;
      if (Math.random() < dt * 5) P.wurf({ x: s.x + rnd(-34, 34), y: s.y, z: rnd(40, 90), vz: 50, form: "~stern", f: wahl(GOLD), s: rnd(10, 20), dauer: 1 });
      const h = W.helden.find((q) => weit(q.a, s) < 100 && q.a.z < 60);
      if (!h) return;
      if (h.ninja) {
        N.ph = "schleichen"; N.sack = h; N.mal = 0; klang("schatz"); P.stoss(s.x, s.y, 70, GOLD, 26, 280); sprich("ninja-sack");
        spaeter(0.6, () => { if (N.sack) { klang("lach"); for (const pt of WEG) wache(pt); } });
      } else if (A.ninjaDarf(W.helden.find((q) => q.kind === "regenbogen")) && !R.redet()) { if (einmal("sackNinja", "ninja-nur")) R.hudPuls("ninja"); }
    };
    s.malen = (B) => { if (s.da < 0.03) return; B.norm(); B.bild("beute", s.x, s.y, 92 * s.da, 0.5, 0.98, 1, sin(W.zeit * 2) * 0.03); };
    s.riss = (B) => { if (s.da > 0.5) B.bild("beute", 0, 0, 92, 0.5, 0.98); };
    s.glanz = (B) => { if (s.da > 0.1) { B.ton("#ffd23e", 0.4 * s.da, 1); B.bild("~strahl", s.x, s.y, 380, 0.5, 1, 0.3); B.norm(); } };
    sache(s);
  }
  function tickNinja(dt) {
    for (const h of W.helden) { if (h.busch > 0) h.busch = max(0, h.busch - dt); if (h.ninja && (h.imLoch || h.gefangen || h.reitet)) A.ninjaWeg(h); }
    if (!N.ph) return;
    const h = N.sack;
    if (N.ph !== "schleichen" || !h || weit(h.m, O.nett) > 130) return;
    // Geschafft: Das nette Haus bekommt seine Sterne zurück
    N.ph = null; N.sack = null; N.sackBis = W.zeit + 75; wachenWeg();
    klang("fanfare"); R.verdiene(15, O.nett.x, O.nett.y - 220); P.konfetti(O.nett.x, O.nett.y, 200, [...GOLD, "#ff9ecb", "#ffffff"], 60);
    for (let i = 0; i < 14; i++) spaeter(i * 0.12, () => P.wurf({ x: O.nett.x + rnd(-130, 130), y: O.nett.y - 30, z: rnd(120, 260), vz: 90, form: i % 2 ? "~herz" : "~stern", f: wahl(["#ff7fa8", "#ffd23e", "#ffb3cf"]), s: rnd(24, 44), dauer: 1.6, licht: 0 }));
    st().ninja = (st().ninja || 0) + 1; R.sichern(); sprich(st().ninja === 1 ? "ninja-gut" : "ninja-gut2");
    ["kloetzli-1", "kloetzli-2", "burgerli"].forEach((b, i) => { const s = sache({ x: O.nett.x - 130 + i * 130, y: O.nett.y + 70, t: 0, tick(d) { s.t += d; if (s.t > 11) { s.weg = true; P.stoss(s.x, s.y, 60, GOLD, 8, 160); } }, malen: (B) => { B.norm(); B.bild(b, s.x, s.y - abs(sin(s.t * 6 + i)) * 26, 132 * min(1, s.t * 4), 0.5, 0.98, i < 2 ? 1 : -1, sin(s.t * 6 + i) * 0.06); }, riss: (B) => B.bild(b, 0, 0, 132, 0.5, 0.98) }); });
  }

  /* ---------------------------------------------------------------- *
   *  Altes Tor: hindurch – und schon ist man zu Hause
   * ---------------------------------------------------------------- */
  A.heimReise = () => {
    if (!hof()) A.betrete("hof", O.hof.x, O.hof.y + 120); else if (A.ereignis) A.beende(false);
    const t = W.tueren.find((q) => q.stube === "zimmer");
    W.helden.forEach((h, i) => {
      if (h.traegt) { const d = h.traegt; h.traegt = null; d.getragen = false; A.sacheWeg(d); }
      A.ninjaWeg(h); W.sitzt(h); h.ziel = null; h.klebt = null;
      for (const k of [h.p, h.m]) Object.assign(k, { x: t.x + (i ? 80 : -20), y: t.y + 80, z: 0, vx: 0, vy: 0, vz: 0, fliegt: false });
      if (h.pferd) { h.pferd = false; h.horn = h.fluegel = 1; }
    });
    A.ausDemHaus(); W.springKamera(t.x, t.y + 80); A.wunsch = null; A.stallZuerst = false;
    klang("verwandlung"); st().merk.altestor = 1;
    if (!st().merk.altesTorDurch) { st().merk.altesTorDurch = 1; sprich("altestor-1"); R.sichern(); }
  };

  /* ---------------------------------------------------------------- *
   *  Bösewichtländer
   * ---------------------------------------------------------------- */
  const BL = { uhr: 6, blitz: 5, offen: false, burg: null, weiter: null, zu: 0 };
  const stand = () => { const s = st(); if (!s.boese || typeof s.boese !== "object") s.boese = { nr: 0, auf: [], fertig: 0, siege: 0 }; s.boese.auf = s.boese.auf || []; return s.boese; };
  const offene = () => W.land.dinge.filter((d) => d.id && d.id.startsWith("aufgabe") && !d.befreit);
  const ZEICHEN = { baum: "g-baum", haus: "h-nett", einhorn: "einhorn", kristall: "kristall" };
  const zaehlen = () => { const b = stand(), L = W.land.art.boese; R.zaehler(b.auf.length, L.zahl, L.aufgabe === "einhorn" ? "i-gold" : ZEICHEN[L.aufgabe]); };
  // Vor der Reise: Ist das letzte Land befreit, wartet hinter dem Tor schon das nächste
  A.vorReise = (ziel) => { if (ziel !== "boese") return; const b = stand(); if (b.fertig) { b.nr += 1; b.fertig = 0; b.auf = []; } if (!b.auf.length) R.landNeu("boese"); R.sichern(); };
  function gefangen(d, i) { // ein Einhorn hinter dunklem Kristall
    const h = wildes(i, d.x + (i % 2 ? -150 : 150), d.y + 66);
    h.kennt = true; h.fest = true; h.ki = () => [0, 0]; h.fesseln = 1; h.gefesselt = true; h.p.dir = h.p.dirS = i % 2 ? 1 : -1;
    d.einhorn = h;
    return h;
  }
  function frei(h) {
    h.fesseln = 0; h.gefesselt = false; h.fest = false; h.freund = 1e6; h.fluegel = 1; h.p.vz = 480; h.p.z = 2; klang("wieher");
    P.stoss(h.p.x, h.p.y, 130, GOLD, 30, 320); const w = rnd(0, 6.28), r = rnd(190, 300);
    h.ki = () => { const g = held().a, dx = g.x + cos(w) * r - h.p.x, dy = g.y + sin(w) * r * 0.6 - h.p.y, d = hypot(dx, dy); if (d < 60 && Math.random() < 0.004 && h.p.z < 1) { h.p.vz = 380; h.p.z = 1; } return d > 60 ? [(dx / d) * min(1, d / 200), (dy / d) * min(1, d / 200)] : [0, 0]; };
  }
  function torwache(x, y, dir) { // Sie bewachen die Burg, bis alles befreit ist – dann rennen sie davon
    const s = { x, y, h: 176, dir, t: rnd(0, 6), flieht: 0 };
    s.tick = (dt) => { s.t += dt; if (!s.flieht) return; s.flieht += dt; s.x += s.dir * 330 * dt; if (s.flieht > 1.9) { s.weg = true; P.stoss(s.x, s.y, 70, ["#4a4460", "#8f8aa4"], 12, 180, "~wolke", 30); } };
    s.malen = (B) => { B.norm(); B.bild("wache", s.x, s.y - (s.flieht ? abs(sin(s.t * 13)) * 40 : abs(sin(s.t * 1.7)) * 3), s.h, 0.5, 0.98, -s.dir, s.flieht ? sin(s.t * 20) * 0.1 : 0); };
    s.riss = (B) => B.bild("wache", 0, 0, s.h, 0.5, 0.98, -s.dir); s.licht = (B, k) => B.schein(s.x + s.dir * 30, s.y - 60, 220, "#ffcf8a", 0.8 * k);
    return sache(s);
  }
  function boeseStart() {
    const l = W.land, b = stand(), L = l.art.boese;
    BL.uhr = 8; BL.blitz = 5; BL.zu = 0; BL.wachen = [];
    BL.burg = l.dinge.find((d) => d.id === "burg"); BL.weiter = l.dinge.find((d) => d.id === "weiter");
    l.dinge.filter((d) => d.id && d.id.startsWith("aufgabe")).forEach((d, i) => {
      d.einhorn = null;
      if (b.auf.includes(d.id) || b.fertig) { if (!d.befreit) { d.befreit = true; d.finster = 0; d.art = d.hell; d.licht = "#ffcf8a"; } l.befreie(d.x, d.y + 60, 610); } else if (L.aufgabe === "einhorn") gefangen(d, i);
    });
    BL.burg.zu = b.fertig ? null : () => true; // die Burg zaubert man nicht auf: Man geht hinein
    for (const t of W.tueren) if (t.ding === BL.burg) t.aus = () => !stand().fertig && offene().length > 0; else if (t.ding === BL.weiter) t.aus = () => !stand().fertig; else if (t.tor) t.aus = null;
    BL.offen = !offene().length;
    if (b.fertig) { Object.assign(BL.burg, { befreit: true, finster: 0, art: BL.burg.hell, licht: "#ffcf8a" }); if (BL.burg.h > 600) BL.burg.h = 560; l.befreie(l.breit / 2, l.hoch / 2, 5000); W.dunkel = W.dunkelZiel = l.dunkel = 0; } else {
      if (!BL.offen) { BL.wachen = [torwache(BL.burg.x - 240, BL.burg.y + 120, -1), torwache(BL.burg.x + 240, BL.burg.y + 120, 1)]; zaehlen(); }
      for (const [x, y] of L.kreuze) A.weite.kreuz(x, y);
      sprich(...(einmal0("boese1") ? ["boese-1"] : []), `boese-land-${L.thema}`, BL.offen ? "boese-burg" : `boese-${L.aufgabe}`);
    }
    R.B.maskeNeu();
  }
  const einmal0 = (was) => { if (st().merk[was]) return false; st().merk[was] = 1; return true; };
  function boeseTick(dt) {
    const b = stand(), L = W.land.art.boese, h = held();
    if (!b.fertig) BL.weiter.auf = 0; // das nächste steinerne Tor wächst erst, wenn das Land befreit ist
    if (b.fertig || !h) return;
    BL.uhr -= dt; BL.zu = max(0, BL.zu - dt);
    if (BL.uhr < 0 && W.feinde.length < (b.nr ? 3 : 2) && !h.imLoch && !A.hilfe && !R.redet()) {
      BL.uhr = rnd(7, 12) + (b.nr ? 0 : 3);
      const d = offene().sort((p, q) => weit(p, h.a) - weit(q, h.a))[0], art = wahl(L.feinde);
      if (d && weit(d, h.a) < 760) W.feind(art, d.x + rnd(-90, 90), d.y + 90); else { const [x, y] = kante(h.a.x, h.a.y); W.feind(art, x, y); }
    }
    // Im Gewitterland: farbige Blitze. Wo sie einschlagen, liegt Glitzer.
    if (L.blitze && (BL.blitz -= dt) < 0) { BL.blitz = rnd(4, 8); const x = klemm(h.a.x + rnd(-460, 460), 160, W.land.breit - 160), y = klemm(h.a.y + rnd(-260, 260), 300, W.land.hoch - 160); A.blitz(x, y, (q) => { q.a.vz = 420; q.a.z = max(q.a.z, 2); klang("schreck"); }); spaeter(1.3, () => { if (imBoesen() && W.land.lage(1, x, y) < -30) W.streue(x, y, 3); }); }
    if (!BL.offen && !BL.zu && weit(h.a, vorTor(BL.burg)) < 250 && !R.redet()) { BL.zu = 30; klang("stumpf"); sprich("boese-zu"); BL.burg.quetsch = 0.3; spaeter(0.3, () => { BL.burg.quetsch = 0; }); zaehlen(); }
  }
  const freiAlt = A.hausFrei;
  A.hausFrei = (d, h) => {
    if (!imBoesen()) { freiAlt(d, h); return; }
    if (!d.id || !d.id.startsWith("aufgabe")) return;
    const b = stand(), L = W.land.art.boese;
    if (!b.auf.includes(d.id)) b.auf.push(d.id);
    R.sichern(); zaehlen(); klang("juhu"); W.dunkelZiel = W.land.dunkel * (1 - 0.5 * (b.auf.length / L.zahl));
    R.verdiene(5, d.x, d.y - d.h * 0.7);
    if (d.einhorn) { const e = d.einhorn; d.einhorn = null; spaeter(0.5, () => frei(e)); }
    if (offene().length) { if (b.auf.length === 1) spaeter(0.6, () => sprich(L.aufgabe === "einhorn" ? "boese-frei1" : "boese-gut1")); return; }
    BL.offen = true; klang("steinrolle"); W.ruettel = 7;
    spaeter(1.2, () => { sprich("boese-burg"); klang("lach"); for (const w of BL.wachen) w.flieht = 0.01; BL.wachen = []; });
    spaeter(5, () => R.zaehler(0, 0));
  };
  function boeseZiel() {
    const h = held().a, l = offene();
    if (stand().fertig) return vorTor(BL.weiter);
    if (l.length) { const d = l.sort((a, b) => weit(a, h) - weit(b, h))[0]; return { x: d.x, y: d.y + d.ry + 30 }; }
    return { x: BL.burg.x, y: BL.burg.y + BL.burg.ry + 26 };
  }
  A.boeseSatz = () => (stand().fertig ? "boese-weiter" : offene().length ? `boese-${W.land.art.boese.aufgabe}` : "boese-burg");
  /* Die Königsfamilie ist davongehüpft: Das ganze Land wird schön */
  function gewonnen() {
    const b = stand(), B = BL.burg, l = W.land;
    if (b.fertig || !imBoesen()) return;
    b.fertig = 1; b.siege = (b.siege || 0) + 1; R.sichern();
    for (const f of W.feinde) { f.leben = 0; f.tot = true; }
    for (const s of W.sachen) if (s.kreuz) s.weg = true;
    W.saug = 0; W.blitzlicht = 1; W.dunkelZiel = l.dunkel = 0; R.zaehler(0, 0);
    klang("fanfare"); R.musik("fest"); sprich(b.siege === 1 ? "boese-frei" : "boese-frei2"); R.verdiene(30, held().a.x, held().a.y - 180);
    B.zu = null; B.leer = 1; B.treffer = 99; B.h = 500; W.treffe(B, held().kind, held()); B.h = 560;
    let r = 400; sache({ x: 0, y: 0, tick(dt) { r += dt * 800; if (l.befreie(B.x, B.y, r)) R.B.maskeNeu(); if (r > 4600) this.weg = true; } });
    for (let i = 0; i < 9; i++) spaeter(0.8 + i * 0.4, () => A.feuerwerk(held().a.x + rnd(-420, 420), held().a.y - 100, rnd(260, 460)));
    BL.weiter.auf = 0;
    spaeter(5, () => { klang("steinrolle"); W.ruettel = 6; W.streue(BL.weiter.x, BL.weiter.y + 90, 6); });
    spaeter(8, () => { if (imBoesen()) sprich("boese-weiter"); });
    spaeter(13, () => { if (imBoesen()) R.musik("hof"); if (A.kap && A.kap.id === "steintor") A.weiter(); });
  }
  K.steintor = { ziel: () => vorTor({ ...O.steintor, ry: -20 }), start() { sprich(imBoesen() ? "boese-weiter" : "steintor-0"); } };

  /* Auf dem steinernen Tor im Hof blüht für jedes befreite Land eine Blume */
  function torblumen() {
    const d = W.land.dinge.find((q) => q.id === "steintor"), n = min(24, stand().siege || 0);
    if (!d) return;
    const s = { x: d.x, y: d.y + 3, malen(B) { if (!n || !B.sicht(d.x, d.y - 180, 300)) return; for (let i = 0; i < n; i++) { const w = PI * (0.06 + 0.88 * ((i * 0.382) % 1)), r = 1 + 0.07 * sin(i * 5); B.norm(); B.ton(R.BOGEN[i % 7][0]); B.bild("~bluete", d.x - cos(w) * 128 * r, d.y - 92 - sin(w) * 132 * r, 34, 0.5, 0.5, 1, i + sin(W.zeit + i) * 0.1); B.ton("#fff6c2"); B.bild("~scheibe", d.x - cos(w) * 128 * r, d.y - 92 - sin(w) * 132 * r, 11, 0.5, 0.5); } B.norm(); } };
    sache(s);
  }

  /* ---------------------------------------------------------------- *
   *  Anschluss an die Welt
   * ---------------------------------------------------------------- */
  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id);
    N.ph = null; N.sack = null; N.wachen = []; N.sackBis = 0; hin = 0; flugT = 0;
    for (const t of W.tueren) if (t.tor === "haus") t.aus = () => st().kapitel < 4 || Boolean(A.nacht && A.nacht.phase === "schleichen"); else if (t.tor === "boese" && id === "hof") t.aus = () => !st().horn || Boolean(A.nacht && A.nacht.phase === "schleichen");
    if (id === "boese") { boeseStart(); A.welt = { tick: boeseTick, ziel: boeseZiel }; return; }
    if (id !== "hof") return;
    torblumen(); if (st().horn) sack();
  };
  const rausAlt = A.raus;
  A.raus = (grund) => { if (grund === "hofstaat") { gewonnen(); return; } rausAlt(grund); };
  const rennAlt = A.rennenStart;
  A.rennenStart = (...a) => { for (const h of W.helden) { A.ninjaWeg(h); if (h.pferd) { h.pferd = false; h.horn = h.fluegel = 1; } } return rennAlt(...a); };
  const stallAlt = A.inDenStall;
  A.inDenStall = () => { for (const h of W.helden) { A.ninjaWeg(h); if (h.pferd) { h.pferd = false; h.horn = h.fluegel = 1; } } return stallAlt(); };

  /* Neue Knöpfe werden je einmal erklärt, und nur, wenn es ruhig ist */
  let hin = 0;
  function tickHinweise(dt) {
    const h = held(), s = st();
    if (R.redet() || A.ereignis || A.nacht || A.abend || A.fest || A.rennen || A.hilfe || A.wunsch || N.ph || W.zeit < W.sperre || h.imLoch || h.gefangen) { hin = min(hin, 6); return; }
    for (const d of W.land.dinge) if (d.tor === "haus" && !s.merk.altestor && s.kapitel >= 4 && weit(d, h.a) < 430) { einmal("altestor", "altestor-0"); return; }
    hin += dt;
    if (hin < 16) return;
    hin = 0;
    if (!hof()) return;
    if (s.horn && s.kapitel >= 4 && !s.merk.sternKnopf) { einmal("sternKnopf", "stern-0"); R.hudPuls("stern"); } else if (s.merk.sternKnopf && !s.merk.ninjaKnopf && A.ninjaDarf(W.helden.find((q) => q.kind === "regenbogen"))) { einmal("ninjaKnopf", "ninja-0"); R.hudPuls("ninja"); }
  }
  const tickAlt = A.tickMehr;
  A.tickMehr = (dt) => { tickAlt(dt); if (!W.helden.length) return; tickNinja(dt); tickPferd(dt); tickHinweise(dt); };
  const zielAlt = A.zielMehr;
  const ZIELSACK = { x: O.versteck.x + 96, y: O.versteck.y + 30 };
  A.zielMehr = () => { if (hof()) { if (N.ph === "hin") return ZIELSACK; if (N.ph === "schleichen") return O.nett; } return zielAlt ? zielAlt() : null; };

  const mehrAlt = A.vorschlaegeMehr;
  A.vorschlaegeMehr = (l) => {
    mehrAlt(l);
    const s = st(), mal = W.helden.find((h) => h.kind === "regenbogen");
    if (s.horn) l.push({ id: "steintor", bild: "b-baum", ort: () => vorTor(W.land.dinge.find((d) => d.id === "steintor")) });
    if (s.kapitel >= 4) l.push({ id: "altestor", bild: "altes-tor", ort: () => { const h = held().a; return W.land.dinge.filter((d) => d.tor === "haus").sort((a, b) => weit(a, h) - weit(b, h)).map(vorTor)[0]; } });
    // Der Ninja springt mit einer Rauchwolke gleich zum Bösewichthaus
    if (A.ninjaDarf(mal)) l.push({ id: "ninja", bild: "ninja-3", ort: () => null, tu: () => { N.sackBis = 0; if (mal.ninja) A.ninjaWeg(mal); if (A.ereignis) A.beende(false); for (const h of W.helden) { if (!h.reitet) { W.ausDemStall(h); W.sitzt(h); } rauch(h.p.x, h.p.y); for (const k of [h.p, h.m]) Object.assign(k, { x: 700 + W.helden.indexOf(h) * 90, y: 1030, z: 0, vx: 0, vy: 0, vz: 0, fliegt: false, ueberWasser: false, ueberBerg: 0 }); } W.springKamera(700, 1000); A.ninjaTipp(mal); } });
  };

  /* ---------------------------------------------------------------- *
   *  Der Thronsaal der Königsfamilie
   * ---------------------------------------------------------------- */
  const { RAUM, SICHT, pfeil, schein, stoss, look } = ST.innen;
  const spaet = ST.innen.spaeter;
  Object.assign(SICHT, { hofstaat: [50, 70, 1500, 1080, 1260] });
  // Bild, Ort, Höhe, Farbe der Magiestrahlen: die Königin in der Mitte auf dem schönsten Thron
  const LEUTE = [["hof-7", 800, 842, 470, "#ffd23e"], ["hof-6", 540, 862, 322, "#c050ff"], ["hof-4", 1060, 862, 322, "#ff7fd0"], ["hof-3", 324, 922, 296, "#ff4a4a"], ["hof-1", 1276, 922, 296, "#6fdc6a"], ["hof-2", 148, 1006, 240, "#4aa6ff"], ["hof-5", 1452, 1006, 284, "#3fe0d0"]];
  // Im Hochformat rücken die Throne in drei Reihen zusammen: So sieht man alle sieben
  const HOCH = [[800, 842], [540, 880], [1060, 880], [372, 1080], [1236, 1080], [366, 1310], [1236, 1310]];
  const schatten = (B, x, y, b) => { B.norm(); B.ton("#1c1028", 0.34); B.bild("~scheibe", x, y, b, 0.5, 0.5, 1, 0, 0.26); B.norm(); };
  /* Das Glöckchen gibt die Magie nicht gleich zurück: Sie fliegt durch ein
     Türchen nach Hause in den Rösslipokal. Erst wer sie dort in seinem Zimmer
     herausnimmt (RAUM.zimmer mit «holt»), kommt mit ihr wieder in die Burg. */
  RAUM.hofstaat = {
    hausblatt: true, treppe() { return this.ph === 4; },
    auf(opt = {}) {
      this.tuer = 0; this.fern = 0; this.wartet = 0; this.wt = 0; this.ph = 0; this.t = 0; this.weg = 0; this.kugeln = []; this.da = 0; this.kling = 0; this.thron = 0; this.hops = 0;
      this.leute = LEUTE.map(([bild, x, y, h, f], i) => ({ bild, x, y, h, f, i, hat: 0, geht: 0, zuck: 0 }));
      this.ordne();
      R.zaehler(0, 0);
      const b = stand();
      if (b.fertig) { this.ph = 4; this.leute = []; this.thron = 1; R.musik("hof"); klang("funkeln"); R.sprich("hofstaat-leer"); return; }
      if (opt.holt || opt.magie) { // zurück aus dem eigenen Zimmer, mit oder noch ohne Magie
        this.ph = 2; this.weg = 1; this.tuer = 1; this.fern = 7; R.musik("finster"); klang("tuer");
        if (!opt.magie) { this.wartet = 1; R.sprich("hofstaat-tuer"); return; }
        R.sprich("hofstaat-da"); for (let i = 0; i < 7; i++) spaet(1 + i * 0.42, () => { const [x, y, h] = this.tuerOrt(); klang("wurf"); this.kugeln.push({ x, y: y - h * 0.5, f: LEUTE[i][4], t: 0, hoch: rnd(120, 260) }); });
        return;
      }
      R.musik("finster"); klang("donner");
      if (b.nr % 2) R.sprich("hofstaat-1b", "hofstaat-2b"); else R.sprich("hofstaat-1", "hofstaat-2");
    },
    zu() { R.musik(stand().fertig ? "hof" : "finster"); },
    // Wer steht wo? Das Einhorn auf dem roten Teppich, damit man die ganze Familie sieht
    ordne() {
      const hoch = this.hoch = R.B.breit < R.B.hoch * 0.8, zwei = st().zwei;
      ST.blick = hoch ? [240, 30, 1120, 1720] : null;
      this.gr = hoch ? (zwei ? 0.34 : 0.42) : zwei ? 0.33 : 0.37;
      this.glock = hoch ? [800, 1520] : [1186, 1030];
      this.leute.forEach((l) => { [l.x, l.y] = hoch ? HOCH[l.i] : LEUTE[l.i].slice(1, 3); });
    },
    tuerOrt() { return this.hoch ? [430, 1690, 380] : [st().zwei ? 300 : 400, 1144, 372]; },
    platz(n = 0) { return this.hoch ? (st().zwei ? [[660, 1290], [950, 1300]][n] : [800, 1300]) : st().zwei ? [[640, 1112], [930, 1124]][n] : [800, 1122]; },
    brust(n = 0) { const [x, y] = this.platz(n), k = this.gr / 0.47; return [x + 20 * k, y - 240 * k]; }, // hier sitzt die Magie
    saug() { // alle sieben auf einmal
      this.ph = 1; this.t = 0; this.weg = 1; klang("magieweg"); klang("saug"); W.ruettel = 0;
      for (const l of this.leute) { l.hat = 0.01; l.zuck = 1; }
      spaet(1.3, () => R.sprich("hofstaat-3"));
    },
    glocke() {
      if (this.ph !== 1) return;
      this.ph = 2; this.t = 0; this.kling = 2.6; klang("glocke"); spaet(0.6, () => klang("glocke")); spaet(1.2, () => klang("glocke"));
      stoss(this.glock[0], this.glock[1] - 90, GOLD, 50, 520); R.sprich("hofstaat-heim"); spaet(0.5, () => { const [x, y, h] = this.tuerOrt(); this.tuer = 0.01; klang("verwandlung"); stoss(x, y - h * 0.5, [...GOLD, "#ffffff"], 40, 460); });
      this.leute.forEach((l, i) => spaet(1.2 + i * 0.8, () => this.lassLos(l)));
    },
    lassLos(l) { // die Magie fliegt als leuchtende Kugel davon – durch das Türchen nach Hause
      if (!l.hat || this.ph !== 2) return;
      l.hat = 0; l.zuck = 1; klang("wurf"); stoss(l.x, l.y - l.h * 0.55, [l.f, "#ffffff"], 20, 340);
      this.kugeln.push({ x: l.x, y: l.y - l.h * 0.55, f: l.f, t: 0, hoch: rnd(160, 330), heim: 1 });
    },
    hinein() { klang("tuer"); klang("funkeln"); R.stube("zimmer", { holt: 1 }); },
    tick(dt) {
      this.ordne(); this.t += dt; this.kling = max(0, this.kling - dt); this.hops = max(0, this.hops - dt);
      for (const l of this.leute) { l.zuck = max(0, l.zuck - dt * 1.6); if (l.hat) l.hat = min(1, l.hat + dt); if (l.geht) l.geht += dt; }
      if (this.ph === 0 && this.t > 6.4) this.saug();
      if (this.ph === 1 && this.t < 2.4) { const [x, y] = this.brust(0); for (const l of this.leute) if (Math.random() < dt * 20) { const d = rnd(0.5, 0.9); P.wurf({ x: x + rnd(-70, 70), y: y + rnd(-80, 80), vx: (l.x - x) / d, vy: (l.y - l.h * 0.5 - y) / d, f: wahl(R.KIND[W.helden[0].kind].farben), s: rnd(16, 34), dauer: d }); } }
      if (this.ph === 1 && this.t > 22) this.glocke(); // läutet sonst von selbst
      const [zx, zy] = this.brust(0);
      if (this.tuer) this.tuer = min(1, this.tuer + dt * 2);
      if (this.wartet && !R.redet() && (this.wt += dt) > 12) { this.wt = 0; R.sprich("hofstaat-tuer"); }
      for (const k of this.kugeln) { k.t += dt / 0.95; if (k.t >= 1 && !k.da) { k.da = 1; if (k.heim) { const [x, y, h] = this.tuerOrt(); this.fern += 1; klang("ton", { hoehe: 8 - this.fern }); stoss(x, y - h * 0.5, [k.f, "#ffffff"], 18, 300); if (this.fern === 7) { this.wartet = 1; R.sprich("hofstaat-tuer"); } continue; } this.da += 1; klang("ton", { hoehe: this.da }); stoss(zx, zy, [k.f, "#ffffff"], 26, 420); if (this.da === 7) spaet(0.5, () => this.fort()); } }
      this.kugeln = this.kugeln.filter((k) => !k.da);
      if (this.ph === 2 && Math.random() < dt * 4) P.wurf({ x: rnd(200, 1400), y: rnd(200, 700), vy: 60, form: "~note", f: wahl(GOLD), s: rnd(30, 54), dauer: 1.3, licht: 0 });
      if (this.ph >= 3 && Math.random() < dt * 16) P.wurf({ x: rnd(100, 1500), y: rnd(150, 900), vy: rnd(-30, 60), form: wahl(["~stern", "~funke", "~bluete"]), f: wahl(wahl(R.BOGEN)), s: rnd(18, 40), vd: rnd(-2, 2), dauer: 1.6, licht: 0.3 });
    },
    fort() { // Alle Magie ist zurück: Die Königsfamilie hüpft davon, samt ihren Thronen
      if (this.ph !== 2) return;
      this.ph = 3; this.t = 0; this.weg = 0; this.hops = 5; klang("verwandlung"); klang("wieher"); R.musik("fest");
      const [x, y] = this.brust(0); stoss(x, y, [...GOLD, ...R.KIND[W.helden[0].kind].farben], 110, 820);
      R.sprich("hofstaat-5", "hofstaat-6");
      this.leute.forEach((l) => spaet(l.i ? 1.6 + l.i * 0.28 : 1.3, () => { l.geht = 0.01; klang(l.i % 2 ? "sprung" : "ab"); if (!l.i) { this.thron = 0.01; stoss(l.x, l.y - 180, ["#4a4460", "#8f8aa4", "#ffd23e"], 40, 380, "~wolke", 70); } }));
      spaet(9.5, () => { if (ST.an === "hofstaat") R.raus("hofstaat"); });
    },
    malen(B) {
      if (this.thron) this.thron = min(1, this.thron + 0.05);
      if (this.ph >= 3) { const n = min(1, this.ph === 4 ? 1 : this.t); B.ton("#ffe6b8", 0.24 * n, 1); B.kasten(-1600, -1200, 4800, 3600); schein(B, 800, 560, 620, "#ffd9f0", 0.5 * n); }
      if (this.thron) { schatten(B, 800, 840, 330); B.bild("thron-leer", 800, 846, 420 * (1.2 - 0.2 * this.thron), 0.5, 1); }
      for (const l of [...this.leute].sort((a, b) => a.y - b.y)) {
        const g = l.geht, seite = l.x < 800 ? -1 : 1, x = l.x + (g && l.i ? seite * g * 560 : 0), hub = g && l.i ? abs(sin(g * 8)) * 90 : 0;
        if (g > 2.6 || (g && !l.i)) continue;
        const wackel = l.zuck ? sin(ST.zeit * 46) * 9 * l.zuck : 0, klingelt = this.kling ? sin(ST.zeit * 38 + l.i) * 0.03 : 0;
        schatten(B, x, l.y - 4, l.h * 0.72); B.norm();
        B.bild(l.bild, x + wackel, l.y - hub, l.h, 0.5, 1, 1, sin(ST.zeit * 1.5 + l.i) * 0.008 + klingelt + (g ? sin(g * 8) * 0.08 * seite : 0), 1 - 0.02 * abs(sin(ST.zeit * 2 + l.i)));
        if (l.hat) { const r = 74 + 10 * sin(ST.zeit * 6 + l.i); schein(B, x, l.y - l.h * 0.55, r * 1.6, l.f, 0.7 * l.hat); B.ton(l.f, 0.9 * l.hat); B.bild("~scheibe", x, l.y - l.h * 0.55, r * 0.72, 0.5, 0.5); B.ton("#ffffff", 0.8 * l.hat, 1); B.bild("~funke", x, l.y - l.h * 0.55, r, 0.5, 0.5, 1, ST.zeit * 2); B.norm(); }
      }
      // Sieben Strahlen ziehen die Magie aus dem Einhorn
      if (this.ph === 1 && this.t < 2.4) { const [x, y] = this.brust(0), aus = klemm((2.4 - this.t) / 0.6, 0, 1), an = klemm(this.t / 0.35, 0, 1); for (const l of this.leute) { const pt = []; for (let i = 0; i <= 14; i++) { const v = (i / 14) * an; pt.push(misch(l.x, x, v) + sin(v * 13 - this.t * 16 + l.i) * 20 * v * (1 - v) * 4, misch(l.y - l.h * 0.55, y, v) - sin(v * PI) * 60); } B.ton(l.f, 0.5 * aus, 1); B.band(pt, 40); B.ton(l.f, aus); B.band(pt, 17); B.ton("#ffffff", 0.9 * aus); B.band(pt, 6); } B.norm(); }
      if (this.tuer && this.ph === 2) { // das Türchen nach Hause
        const [x, y, h] = this.tuerOrt(), u = this.tuer * (1.3 - 0.3 * this.tuer); schein(B, x, y - h * 0.5, h * 0.8, "#ffe6a8", 0.5 + 0.12 * sin(ST.zeit * 3)); schatten(B, x, y - 4, h * 0.8); B.bild("tuer-offen", x, y, h * u, 0.5, 1); schein(B, x, y - h * 0.48, h * 0.36, R.BOGEN[floor(ST.zeit * 2) % 7][0], 0.14); B.norm();
        if (this.wartet) { const a = y - h - 96 + sin(ST.zeit * 3) * 8; B.bild("~blase", x, a, 150, 0.5, 0.5); B.bild("pokal", x, a - 12, 84, 0.5, 0.5); B.norm(); pfeil(B, x + 132, y - h * 0.62, 110); }
      }
      // Man selber: ohne Magie ganz grau
      st().kinder.slice(0, st().zwei ? 2 : 1).forEach((_, n) => {
        const l = look(n), [x, y] = this.platz(n), froh = this.hops > 0 ? abs(sin(ST.zeit * 6 + n)) * 52 : 0;
        schatten(B, x, y - 8, 680 * this.gr); if (this.weg) B.grau(klemm(this.ph === 1 ? this.t * 1.2 : 1 - this.da / 7, 0, 1) * 0.9);
        R.einhorn(B, l, x, y, froh, this.gr, { dir: 1, horn: 1, fluegel: 1, zeit: ST.zeit + n * 2, hornlicht: this.weg ? this.da / 7 : 0.6, beuge: this.weg ? 0.42 * (1 - this.da / 7) : 0, blinzel: this.weg && this.da < 3 && (ST.zeit * 0.7) % 1 < 0.5, reiterin: l.m });
        B.grau(0);
      });
      for (const k of this.kugeln) { const q = this.tuerOrt(), [x, y] = k.heim ? [q[0], q[1] - q[2] * 0.5] : this.brust(0), u = k.t * k.t * (3 - 2 * k.t), a = misch(k.x, x, u), b = misch(k.y, y, u) - sin(u * PI) * k.hoch; schein(B, a, b, 130, k.f, 0.9); B.ton(k.f); B.bild("~scheibe", a, b, 64, 0.5, 0.5); B.ton("#ffffff", 0.9, 1); B.bild("~funke", a, b, 110, 0.5, 0.5, 1, ST.zeit * 5); B.norm(); if (Math.random() < 0.7) P.wurf({ x: a, y: b, vx: rnd(-40, 40), vy: rnd(-20, 60), f: k.f, s: rnd(14, 28), dauer: 0.6 }); }
      if (this.ph === 1 || (this.ph === 2 && this.kling)) { const [x, y] = this.glock, g = this.ph === 2 ? 0.34 : 0.14; schein(B, x, y, 190, "#ffe28a", 0.6 + 0.2 * sin(ST.zeit * 5)); B.bild("z-glocke", x, y, 240, 0.5, 0.5, 1, sin(ST.zeit * (this.ph === 2 ? 18 : 8)) * g); if (this.ph === 2) for (let i = 0; i < 3; i++) { const u = (ST.zeit * 1.1 + i / 3) % 1; B.ton("#fff3b8", 0.8 * (1 - u)); B.bild("~ring", x, y, 240 + u * 900, 0.5, 0.5); } B.norm(); if (this.ph === 1 && this.t > 1.3) pfeil(B, x, y - 130, 120); }
      // Wer will, hüpft auf dem goldenen Thron herum
      if (this.ph === 4 && this.sitzt) { const m = look(0).m; R.maedchen(B, m, 800, 742 - abs(sin(ST.zeit * 5)) * 60, 0, 0.44, { dir: 1, gang: ST.zeit * 9, tempo: 0.3, zeit: ST.zeit }); }
      B.norm();
    },
    nacht() {},
    tipp(x, y) {
      if (this.ph === 1) { if (hypot(x - this.glock[0], y - this.glock[1]) < 200) this.glocke(); else { klang("ab"); for (const l of this.leute) if (hypot(x - l.x, y - l.y + l.h * 0.5) < l.h * 0.5) { l.zuck = 1; klang("lach"); } if (this.t > 5) R.sprich("hofstaat-3"); } return; }
      if (this.ph === 2 && this.wartet) { const [a, b, h] = this.tuerOrt(); if (abs(x - a) < 240 && y > b - h - 190) this.hinein(); else klang("ab"); return; }
      if (this.ph === 2) { const l = this.leute.filter((q) => q.hat).sort((a, b) => hypot(a.x - x, a.y - a.h * 0.5 - y) - hypot(b.x - x, b.y - b.h * 0.5 - y))[0]; if (l && hypot(l.x - x, l.y - l.h * 0.5 - y) < 230) this.lassLos(l); return; }
      if (this.ph === 4 && hypot(x - 800, y - 640) < 230) { this.sitzt = !this.sitzt; klang(this.sitzt ? "juhu" : "ab"); stoss(800, 620, GOLD, 60, 620); return; }
      if (this.ph >= 3) stoss(x, y, ["#ff9ecb", "#ffd23e", "#c79bff"], 14, 300, "~bluete", 30);
    },
  };
  A.tore = { N, BL, stand, gewonnen };
})();
