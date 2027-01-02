/* =====================================================================
   Reitplatzferien – in alle Häuser kann man hineingehen

     bauer      Bauernhaus: Bäuerin und Bauer, Milch und Znüni vom Tisch
     rossstall  die rote Scheune: zwei Rössli und zwei grosse, erwachsene
                Einhörner füttern, bürsten, streicheln
     glace      Glace so hoch türmen, wie man will, und aufschlecken
     musik      alles klingt: Xylofon, Klavier, Trommel, Schellen, Gitarre
     blumen     Töpfe giessen, bis die Blumen blühen
     tierhaus   jedes Tier zeigt, was es gern frisst
     laternen   Papierlampen anzünden und umfärben
     fische     hinter dem Glas schwimmen Fische, sie kommen zum Finger
     versteck   das Bösewichthaus: Der Räuber schläft – drei Schätze suchen
     nett       das nette Haus: Guetzli, Tee und eine kleine Geschichte

   Jede Stube läuft über «haus()»: Kinder zu Fuss, Leute, die reden, und
   Dinge, die fliegen. Scheitern kann man nirgends. Die Türen dazu setzt
   «tuer» in reitplatz-land.js; befreite Bösewichthäuser bekommen ihre
   Stube nach dem Bild, das sie dann haben (HELL).
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const ST = R.ST;
  const P = ST.P;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor } = Math;
  const { RAUM, SICHT, spaeter, pfeil, schein, stoss, look, gaenger, tiefe, hochkant, schatten } = ST.innen;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const st = () => R.stand;
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  // einmal am Tag gibt es in jedem Haus etwas Glitzer
  const taeglich = (was, n) => { const heute = `t${st().tag || 0}`; if (st().merk[`lohn_${was}`] === heute) return; st().merk[`lohn_${was}`] = heute; R.verdiene(n); R.sichern(); };
  const mische = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const nah = (x, y, a, b, r) => hypot(x - a, y - b) < r;
  const HERZ = ["#ff7fa8", "#ffb3cf", "#ffffff"];

  function haus(name, sicht, d) {
    SICHT[name] = sicht;
    RAUM[name] = {
      hausblatt: true, bodenY: 960,
      auf(opt) {
        this.t = 0; this.flug = []; this.hups = {}; this.red = null; this.getan = false; this.hoch = hochkant();
        this.g = gaenger(...(this.start || [760, 1110, {}]));
        if (this.neu) this.neu(opt);
        if (!einmal(`haus_${name}`, `${name}-1`)) sprich(`${name}-2`);
      },
      sag(wer, ...s) { this.red = wer; sprich(...s); },
      wirf(o) { this.flug.push({ t: 0, v: 1.5, hoch: 150, h: 80, dreh: 5, ...o }); },
      tick(dt) {
        this.t += dt; this.g.tick(dt);
        for (const k in this.hups) this.hups[k] = max(0, this.hups[k] - dt * 1.8);
        for (const f of this.flug) { f.t += dt * f.v; if (f.t >= 1 && !f.da) { f.da = 1; if (f.dann) f.dann(f); } }
        this.flug = this.flug.filter((f) => !f.da);
        if (this.takt) this.takt(dt);
      },
      // Leute wippen, wenn sie reden, und hüpfen, wenn man sie antippt
      figur(l, B, bild, x, y, h, spiegel = 1, o = {}) { l.push({ y: o.y || y, m: () => { const q = B.mass(bild), r = this.red === bild && R.redet() ? abs(sin(ST.zeit * 9)) * 7 : 0, hub = sin((this.hups[bild] || 0) * PI) * 60; if (!o.ohne) schatten(B, x, y - 4, q.w * (h / q.h) * 0.95); B.norm(); B.bild(bild, x, y - r - hub, h, 0.5, 1, spiegel, sin(ST.zeit * 1.4 + x) * 0.012 + (r ? sin(ST.zeit * 5) * 0.02 : 0)); } }); },
      malen(B) {
        if (this.hinter) this.hinter(B);
        const l = this.g.figuren(B); if (this.teile) this.teile(B, l); tiefe(l); B.norm();
        if (this.vorne) { this.vorne(B); B.norm(); }
        for (const f of this.flug) { const u = f.t; B.norm(); if (f.f) B.ton(f.f); B.bild(f.bild, misch(f.a[0], f.b[0], u), misch(f.a[1], f.b[1], u) - sin(u * PI) * f.hoch, f.h * (f.klein ? 1 - u * f.klein : 1), 0.5, 0.5, 1, u * f.dreh); } B.norm();
        if (this.zeig && !this.getan && this.t > 2.5) { const z = this.zeig(); if (z) pfeil(B, z[0], z[1], 100); }
      },
      mund() { const m = this.g.l[0]; return [m.x + 16 * m.dir, m.y - 190]; },
      isst(bild, a, o = {}) { this.getan = true; this.wirf({ bild, a, b: this.mund(), klein: 0.5, dreh: o.trinkt ? 0.6 : 5, h: 92, ...o, dann: () => { klang(o.trinkt ? "schluerf" : "mampf"); this.g.huepf(300); const [x, y] = this.mund(); stoss(x, y, HERZ, 8, 200, "~herz", 26); } }); },
      tipp(x, y) { if (this.tippe(x, y)) { this.getan = true; return; } if (y > this.bodenY) this.g.geh(x, y); else stoss(x, y, GOLD, 8, 200); },
      nacht() {},
      ...d,
    };
  }
  const weghups = (r, wer) => { r.hups[wer] = 1; klang("sprung"); };

  /* ---------------------------------------------------------------- *
   *  Das Bauernhaus
   * ---------------------------------------------------------------- */
  haus("bauer", [80, 80, 1440, 1110, 1050], {
    start: [760, 1130, { boden: [160, 1440, 1060, 1160] }], bodenY: 1040,
    neu() { this.tisch = [["milchglas", 560, 118, 1], ["e-kaese", 680, 74], ["ei", 790, 66], ["e-apfel", 890, 74], ["milchglas", 1010, 118, 1]].map(([bild, x, h, trinkt]) => ({ bild, x, h, trinkt, weg: 0 })); this.dampf = 0; },
    takt(dt) { for (const q of this.tisch) if (q.weg && (q.weg = max(0, q.weg - dt)) === 0) stoss(q.x, 720, GOLD, 6, 160); this.dampf = max(0, this.dampf - dt); if (Math.random() < dt * (this.dampf ? 16 : 2.5)) P.wurf({ x: 345 + rnd(-30, 30), y: 590, vy: -rnd(60, 110), form: "~wolke", f: "#ffffff", s: 20, sEnd: 62, dauer: 1.6, licht: 0, a: 0.5 }); },
    teile(B, l) {
      l.push({ y: 1000, m: () => { for (const q of this.tisch) if (!q.weg) { B.ton("#3a2418", 0.22); B.bild("~scheibe", q.x, 768, q.h * 0.8, 0.5, 0.5, 1, 0, 0.25); B.norm(); B.bild(q.bild, q.x, 770, q.h, 0.5, 1, 1, sin(ST.zeit * 1.5 + q.x) * 0.02); } } });
      this.figur(l, B, "bauer", 330, 1085, 430); this.figur(l, B, "baeuerin", 1240, 1085, 400, -1); this.figur(l, B, "hund", 1420, 1150, 150, -1);
    },
    zeig() { return [680, 660]; },
    tippe(x, y) {
      for (const q of this.tisch) if (!q.weg && nah(x, y, q.x, 720, 62)) { q.weg = 7; klang("wurf"); this.isst(q.bild, [q.x, 720], { trinkt: q.trinkt, h: q.h }); taeglich("bauer", 3); if (q.trinkt) spaeter(1.2, () => { if (!R.redet()) { this.red = "baeuerin"; einmal("bauerMilch", "bauer-milch"); } }); return true; }
      if (abs(x - 330) < 120 && y > 640 && y < 1100) { weghups(this, "bauer"); if (!R.redet()) this.sag("bauer", "bauer-mann"); return true; }
      if (abs(x - 1240) < 120 && y > 670 && y < 1100) { weghups(this, "baeuerin"); if (!R.redet()) this.sag("baeuerin", "bauer-frau"); return true; }
      if (nah(x, y, 1420, 1080, 90)) { this.hups.hund = 1; klang("wuff"); stoss(1420, 980, HERZ, 7, 180, "~herz", 26); return true; }
      if (x < 450 && y > 540 && y < 900) { this.dampf = 3; klang("ofen"); if (!R.redet()) this.sag("baeuerin", "bauer-ofen"); return true; }
      if (x > 590 && x < 1010 && y > 300 && y < 640) { klang("muh"); return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Die rote Scheune: Rössli und grosse, erwachsene Einhörner
   * ---------------------------------------------------------------- */
  const TIERE = [
    { f: { fell: "#b9814f", mane: ["#4d2f1e", "#7a4a2c"], licht: "#ffe28a" }, horn: 0, x: 600, y: 950, s: 0.36, dir: 1, satz: "ross-1" },
    { f: { fell: "#c6ccd8", mane: ["#5f677a", "#98a2b6"], licht: "#dfe8ff" }, horn: 0, x: 1010, y: 950, s: 0.36, dir: -1, satz: "ross-2" },
    { f: { fell: "#fffaf0", mane: ["#f0a92e", "#ffe08a"], licht: "#ffe28a" }, horn: 1, x: 268, y: 1120, s: 0.49, dir: 1, satz: "ross-3", hoch: [500, 1310] },
    { f: { fell: "#f3ecff", mane: ["regenbogen"], licht: "#ffd0f0" }, horn: 1, x: 1332, y: 1120, s: 0.49, dir: -1, satz: "ross-4", hoch: [1110, 1310] },
  ];
  const WERKE = [["e-rueebli", "futter"], ["buerste", "putzen"], ["e-apfel", "futter"]];
  haus("rossstall", [30, 110, 1540, 1080, 1480], {
    bodenY: 1130, ohneBlick: false,
    neu() {
      const h = this.hoch; ST.blick = h ? [220, 330, 1160, 1380] : null; this.wy = h ? 1600 : 1138;
      this.g = gaenger(800, h ? 1440 : 1068, { boden: h ? [560, 1040, 1400, 1480] : [640, 980, 1040, 1090], ab: 120, gr: 0.42 });
      this.tiere = TIERE.map((q, i) => ({ ...q, i, x: h ? (q.hoch ? q.hoch[0] : q.x) : q.x, y: h && q.hoch ? q.hoch[1] : q.y, frisst: 0, putz: 0, lieb: 0, nennt: 0, z: 0, vz: 0 }));
      this.werk = 0;
    },
    takt(dt) {
      for (const q of this.tiere) {
        q.frisst = max(0, q.frisst - dt); q.lieb = max(0, q.lieb - dt); q.putz = max(0, q.putz - dt);
        if (q.vz || q.z) { q.vz -= 1500 * dt; q.z = max(0, q.z + q.vz * dt); if (!q.z) { q.vz = 0; klang("huf"); } }
        if (q.putz && Math.random() < dt * 26) P.wurf({ x: q.x + rnd(-200, 200) * q.s * 2, y: q.y - rnd(300, 620) * q.s, vy: -40, form: wahl(["~funke", "~stern"]), f: wahl(q.horn ? wahl(R.BOGEN) : GOLD), s: rnd(16, 34), dauer: 1, licht: 0.6 });
        if (q.horn && Math.random() < dt * 2.4) P.wurf({ x: q.x + q.dir * 250 * q.s, y: q.y - 1010 * q.s, vy: -20, f: q.f.licht, s: rnd(14, 26), dauer: 0.9 });
      }
    },
    teile(B, l) {
      for (const q of this.tiere) l.push({ y: q.y, m: () => {
        schatten(B, q.x, q.y - 6, 760 * q.s);
        R.einhorn(B, q.f, q.x, q.y, q.z, q.s, { dir: q.dir, horn: q.horn, fluegel: q.horn, zeit: ST.zeit + q.i * 1.7, beuge: q.frisst > 0 ? min(1, q.frisst * 2) * 0.9 : 0, hornlicht: q.horn ? 0.4 + (q.lieb ? 0.5 : 0) : 0, blinzel: (ST.zeit * 0.5 + q.i * 0.3) % 2 < 0.07 || q.lieb > 0.6, quetsch: q.putz ? 0.16 * sin(ST.zeit * 9) : 0 }); B.norm();
        if (q.putz) B.bild("buerste", q.x + sin(ST.zeit * 7) * 170 * q.s * 2, q.y - 560 * q.s + cos(ST.zeit * 7) * 40, 92, 0.5, 0.5, 1, sin(ST.zeit * 7) * 0.4);
      } });
      this.figur(l, B, "strohballen", 800, 910, 130);
    },
    vorne(B) { // was man in der Hand hat: drei runde Karten
      WERKE.forEach(([bild], i) => { const x = 800 + (i - 1) * 176, an = this.werk === i, g = an ? 142 + sin(ST.zeit * 5) * 5 : 116, q = B.mass(bild), y = this.wy; if (an) schein(B, x, y, 130, "#ffe28a", 0.7); B.ton("#3a2418", 0.3); B.bild("~scheibe", x + 3, y + 8, g, 0.5, 0.5); B.ton(an ? "#ffc83a" : "#ffffff"); B.bild("~scheibe", x, y, g, 0.5, 0.5); B.ton("#fff6e2"); B.bild("~scheibe", x, y, g * 0.86, 0.5, 0.5); B.norm(); B.bild(bild, x, y, q.h * (g * 0.62 / max(q.w, q.h)), 0.5, 0.5); }); B.norm();
    },
    zeig() { const q = this.tiere[2]; return [q.x + 90, q.y - 540]; },
    tippe(x, y) {
      for (let i = 0; i < 3; i++) if (nah(x, y, 800 + (i - 1) * 176, this.wy, 84)) { this.werk = i; klang("tipp"); klang("auf"); if (!this.gesagt) { this.gesagt = 1; if (!R.redet()) sprich("ross-werk"); } return true; }
      const t = [...this.tiere].sort((a, b) => b.y - a.y).find((q) => abs(x - q.x) < 440 * q.s && y > q.y - 960 * q.s && y < q.y + 20);
      if (!t) return false;
      taeglich("rossstall", 3);
      const [bild, was] = WERKE[this.werk];
      if (was === "futter") { const m = this.g.l[0]; m.dir = t.x > m.x ? 1 : -1; klang("wurf"); this.wirf({ bild, a: [m.x, m.y - 130], b: [t.x + t.dir * 300 * t.s, t.y - 330 * t.s], h: 84, klein: 0.3, dann: () => { t.frisst = 2; klang("mampf"); spaeter(0.9, () => klang("mampf")); spaeter(1.9, () => this.freut(t)); } }); } else { t.putz = 2.2; klang("wind", { laut: 0.3 }); klang("funkeln"); spaeter(2.1, () => this.freut(t)); }
      if (ST.zeit > t.nennt) { t.nennt = ST.zeit + 14; spaeter(0.5, () => { if (!R.redet()) sprich(t.satz); }); }
      return true;
    },
    freut(t) { if (ST.an !== "rossstall") return; t.lieb = 2; t.vz = 420; t.z = 1; klang("wieher"); stoss(t.x + t.dir * 180 * t.s, t.y - 900 * t.s, HERZ, 12, 240, "~herz", 32); this.g.froh = 1.2; },
  });

  /* ---------------------------------------------------------------- *
   *  Glace
   * ---------------------------------------------------------------- */
  const SORTEN = [["#ff9ecb", 210], ["#fff2b8", 372], ["#8a5a38", 534], ["#a6de8c", 1120], ["#8fd4f5", 1270], ["#b48be2", 1420]];
  const kugelY = (i) => 742 - i * 84;
  haus("glace", [70, 110, 1460, 1080, 1180], {
    start: [360, 1172, { boden: [150, 1450, 1150, 1185], gr: 0.46, ab: 140 }], bodenY: 1120,
    neu() { this.turm = []; this.ess = 0; this.streu = 0; },
    takt(dt) {
      this.streu = max(0, this.streu - dt);
      if (this.ess) { this.ess += dt; if (this.ess > 0.55 && this.turm.length) { this.ess = 0.01; const k = this.turm.pop(); klang("mampf"); stoss(800, kugelY(this.turm.length), [k.f, "#ffffff"], 18, 300, "~scheibe", 22); this.g.huepf(260); if (!this.turm.length) { this.ess = 0; taeglich("glace", 4); stoss(800, 640, HERZ, 22, 360, "~herz", 34); klang("juhu"); if (!R.redet()) sprich("glace-fein"); this.g.froh = 2; } } }
    },
    teile(B, l) {
      l.push({ y: 700, m: () => { const r = this.red === "glacemann" && R.redet() ? abs(sin(ST.zeit * 9)) * 7 : 0; B.norm(); B.bild("glacemann", 975, 978 - r - sin((this.hups.glacemann || 0) * PI) * 50, 450, 0.5, 1, 1, sin(ST.zeit * 1.4) * 0.015); B.teil("#stube", 0, 0, 1600, 1200, 90 / 1600, 1510 / 1600, 796 / 1200, 1118 / 1200); B.norm(); } });
      l.push({ y: 1100, m: () => {
        for (const [f, x] of SORTEN) { B.ton("#7a4a5a", 0.25); B.bild("~scheibe", x, 812, 130, 0.5, 0.5, 1, 0, 0.22); B.norm(); B.ton(f); B.bild("glacekugel", x, 818, 118, 0.5, 1, 1, sin(ST.zeit * 2 + x) * 0.03); } B.norm();
        B.bild("waffel", 800, 1112, 352, 0.5, 1);
        this.turm.forEach((k, i) => { const u = min(1, (ST.zeit - k.t) * 5), w = sin(ST.zeit * 1.8 + i * 0.5) * i * 3.4; B.norm(); B.ton(k.f); B.bild("glacekugel", 800 + w, kugelY(i) + 78, 158 * (1.14 - 0.14 * u), 0.5, 1, i % 2 ? -1 : 1, w * 0.004); if (k.s) for (let j = 0; j < 9; j++) { B.ton(R.BOGEN[j % 7][0]); B.bild("~schnitz", 800 + w + ((j * 37) % 130) - 64, kugelY(i) - 30 + ((j * 53) % 70), 17, 0.5, 0.5, 1, j); } }); B.norm();
      } });
    },
    vorne(B) { if (this.turm.length >= 3 && !this.ess) pfeil(B, 800, kugelY(this.turm.length - 1) - 110, 96); },
    zeig() { return [534, 670]; },
    tippe(x, y) {
      for (const [f, kx] of SORTEN) if (abs(x - kx) < 78 && y > 680 && y < 900) {
        if (this.ess) return true;
        if (this.turm.length + this.flug.length >= 6) { klang("stumpf"); if (!R.redet()) this.sag("glacemann", "glace-hoch"); return true; }
        klang("wurf"); this.wirf({ bild: "glacekugel", f, a: [kx, 760], b: [800, kugelY(this.turm.length + this.flug.length)], h: 130, v: 2, dreh: 0, dann: () => { this.turm.push({ f, t: ST.zeit }); klang("ton", { hoehe: this.turm.length }); stoss(800, kugelY(this.turm.length - 1), [f, "#ffffff"], 8, 180); if (this.turm.length === 5) this.sag("glacemann", "glace-hoch"); } });
        return true;
      }
      if (abs(x - 800) < 130 && y > 300 && y < 1110) { if (this.turm.length && !this.ess) { this.ess = 0.5; klang("schluerf"); } else if (!this.turm.length) klang("klapp"); return true; }
      if (x > 860 && x < 1540 && y > 260 && y < 660) { if (abs(x - 975) < 100 && y > 540) { weghups(this, "glacemann"); return true; } klang("funkeln"); for (const k of this.turm) k.s = 1; for (let i = 0; i < 40; i++) P.wurf({ x: 800 + rnd(-110, 110), y: rnd(180, 300), vy: rnd(300, 520), form: "~schnitz", f: wahl(wahl(R.BOGEN)), s: 20, vd: rnd(-5, 5), dauer: 1, licht: 0 }); return true; } // Streusel
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Das Musikhaus
   * ---------------------------------------------------------------- */
  const LIED = [4, 2, 2, 3, 1, 1, 0, 1, 2, 3, 4, 4, 4, 4, 2, 2, 3, 1, 1, 0, 2, 4, 4, 0];
  haus("musik", [40, 130, 1520, 1060, 1260], {
    start: [860, 1030, { boden: [330, 1330, 1000, 1060], gr: 0.44 }], bodenY: 980,
    neu() { this.an = {}; this.lied = 0; },
    zu() { for (const k in this.an) delete this.an[k]; },
    note(x, y, f) { P.wurf({ x: x + rnd(-20, 20), y, vx: rnd(-50, 50), vy: -rnd(90, 150), form: "~note", f: f || wahl(wahl(R.BOGEN)), s: rnd(36, 60), vd: rnd(-1, 1), dauer: 1.6, licht: 0 }); },
    takt(dt) {
      for (const k in this.an) this.an[k] = max(0, this.an[k] - dt * 3);
      if (this.lied) { const v = this.lied; this.lied += dt; const a = floor((v - 0.4) / 0.42), b = floor((this.lied - 0.4) / 0.42); if (b !== a && b >= 0) { if (b < LIED.length) { klang("orgel", { hoehe: LIED[b] }); this.note(1100, 640); if (b % 2) klang("trommel", { laut: 0.4 }); } else { this.lied = 0; klang("juhu"); } } this.g.froh = this.lied ? 0.4 : 0; }
    },
    teile(B, l) {
      const w = (k) => (this.an[k] ? sin(ST.zeit * 46) * 0.04 * this.an[k] : 0), ding = (bild, x, y, h, k = bild) => l.push({ y, m: () => { const q = B.mass(bild); schatten(B, x, y - 4, q.w * (h / q.h)); B.norm(); B.bild(bild, x, y, h * (1 + 0.05 * (this.an[k] || 0)), 0.5, 1, 1, w(k)); } });
      ding("klavier", 520, 960, 330); ding("trommel", 1330, 1130, 190); ding("schellen", 270, 1120, 140); ding("xylofon", 760, 1180, 218);
      this.figur(l, B, "musikopa", 1100, 975, 410);
    },
    zeig() { return [760, 930]; },
    tippe(x, y) {
      if (x > 560 && x < 960 && y > 960 && y < 1200) { const i = klemm(floor((x - 600) / 46), 0, 6); this.an.xylofon = 1; klang("ton", { hoehe: i }); this.note(x, 990, R.BOGEN[min(6, i)][0]); this.g.huepf(220); taeglich("musik", 3); return true; }
      if (x > 360 && x < 680 && y > 620 && y < 970) { const i = klemm(floor((x - 380) / 36), 0, 7); this.an.klavier = 1; klang("klavier", { hoehe: i }); this.note(x, 690); this.g.huepf(220); return true; }
      if (nah(x, y, 1330, 1050, 130)) { this.an.trommel = 1; klang("trommel"); this.note(1330, 930, "#e8504f"); this.g.huepf(300); return true; }
      if (nah(x, y, 270, 1060, 120)) { this.an.schellen = 1; klang("schellen"); this.note(270, 960, "#ffd23e"); this.g.huepf(260); return true; }
      if (x > 1310 && x < 1450 && y > 240 && y < 720) { klang("gitarre"); this.note(1385, 480); return true; }
      if (x >= 1450 && y > 280 && y < 640) { klang("trompete"); this.note(1500, 400); return true; }
      if (x > 1330 && y > 700 && y < 960) { klang("funkeln"); this.lied = this.lied || 0.01; return true; }
      if (abs(x - 1100) < 130 && y > 560 && y < 1000) { weghups(this, "musikopa"); if (!this.lied) { this.lied = 0.01; if (!R.redet()) this.sag("musikopa", "musik-lied"); } return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Das Blumenhaus
   * ---------------------------------------------------------------- */
  const TOPF = [230, 480, 730, 980, 1230], BLUETEN = ["rose", "glockenblume", "tulpe"];
  haus("blumen", [60, 130, 1480, 1060, 1260], {
    start: [355, 1190, { boden: [120, 1480, 1175, 1195], gr: 0.44, ab: 220 }], bodenY: 1110,
    neu() { this.topf = TOPF.map((x, i) => ({ x, i, g: 0, soll: 0, art: BLUETEN[(i + (st().tag || 0)) % 3], regen: 0 })); this.falter = []; this.alle = 0; },
    takt(dt) {
      for (const q of this.topf) {
        if (q.regen) { q.regen = max(0, q.regen - dt); if (Math.random() < dt * 44) P.wurf({ x: q.x + rnd(-52, 52), y: 640, vy: 420, form: "~tropfen", f: "#7fc8f2", s: rnd(14, 24), dauer: 0.5, licht: 0 }); if (!q.regen) { q.soll = min(3, q.soll + 1); klang("z-pflanzen"); } }
        const v = q.g; q.g = misch(q.g, q.soll, 1 - Math.exp(-dt * 3));
        if (v < 2.7 && q.g >= 2.7) { klang("funkeln"); stoss(q.x, 660, [...GOLD, "#ff9ecb", "#a8e68a"], 24, 320, "~bluete", 30); if (this.falter.length < 6) this.falter.push({ x: rnd(0, 1600), y: 200, i: q.i, f: wahl(R.BOGEN)[0] }); }
      }
      if (!this.alle && this.topf.every((q) => q.g > 2.7)) { this.alle = 1; taeglich("blumen", 6); this.g.froh = 3; klang("sieg"); this.sag("gaertnerin", "blumen-alle"); }
      for (const f of this.falter) { const q = this.topf[f.i], w = ST.zeit * 0.9 + f.i * 2; f.x = misch(f.x, q.x + cos(w) * 110, dt * 1.5); f.y = misch(f.y, 640 + sin(w * 1.7) * 90, dt * 1.5); }
    },
    teile(B, l) {
      l.push({ y: 800, m: () => { const r = this.red === "gaertnerin" && R.redet() ? abs(sin(ST.zeit * 9)) * 7 : 0; B.norm(); B.bild("gaertnerin", 856, 1120 - r - sin((this.hups.gaertnerin || 0) * PI) * 50, 500, 0.5, 1, 1, sin(ST.zeit * 1.4) * 0.014); B.teil("#stube", 0, 0, 1600, 1200, 210 / 1600, 1390 / 1600, 928 / 1200, 1); B.norm(); } });
      l.push({ y: 1000, m: () => { for (const q of this.topf) {
        B.ton("#3a2418", 0.25); B.bild("~scheibe", q.x + 6, 984, 150, 0.5, 0.5, 1, 0, 0.24); B.norm();
        if (q.g > 1.02) { const u = klemm((q.g - 1) / 2, 0, 1); B.bild(q.art, q.x, 872, 70 + 210 * u, 0.5, 1, 1, sin(ST.zeit * 1.6 + q.i) * 0.05); }
        B.bild("topf", q.x, 988, 158 * (1 + 0.03 * sin(q.g * 6)), 0.5, 1); B.norm();
        if (q.regen) { B.ton("#a9bdd6"); B.bild("wolke", q.x, 590 + sin(ST.zeit * 5) * 6, 96 * min(1, q.regen * 5), 0.5, 0.5); B.norm(); } else if (q.soll < 3 && this.t > 1) { const y = 760 - (q.g > 1 ? 130 : 0) + sin(ST.zeit * 3 + q.i) * 6; B.bild("~blase", q.x + 6, y, 70, 0.5, 0.5); B.ton("#58b4ea"); B.bild("~tropfen", q.x + 6, y - 5, 38, 0.5, 0.5); B.norm(); }
      } } });
    },
    vorne(B) { for (const f of this.falter) { B.ton(f.f); B.bild("falter", f.x, f.y, 62, 0.5, 0.5, 0.35 + 0.65 * abs(sin(ST.zeit * 9 + f.i)), 0.1); } B.norm(); },
    zeig() { return [730, 690]; },
    tippe(x, y) {
      const q = this.topf.find((k) => abs(x - k.x) < 112 && y > 560 && y < 1010);
      if (q) { if (q.regen) return true; if (q.soll < 3) { q.regen = 1.1; klang("platsch", { laut: 0.6 }); return true; } if (q.g > 2.7) { klang("juhu"); this.wirf({ bild: q.art, a: [q.x, 720], b: this.mund(), h: 190, klein: 0.6, dreh: 1, dann: () => { const [a, b] = this.mund(); stoss(a, b, HERZ, 14, 240, "~bluete", 30); } }); q.soll = q.g = 0; this.alle = 0; } return true; } // pflücken, dann wächst wieder eine
      if (abs(x - 856) < 120 && y > 600 && y < 930) { weghups(this, "gaertnerin"); if (!R.redet()) this.sag("gaertnerin", "blumen-2"); return true; }
      if (x > 560 && x < 980 && y > 660 && y < 880) { klang("klapp"); return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Das Tierhaus: Was hätte jedes gern?
   * ---------------------------------------------------------------- */
  const FRESSEN = ["milchglas", "e-rueebli", "e-apfel", "napf"];
  const TIER = [["katze", 560, 990, 176, 1, "miau"], ["haesli", 800, 1012, 156, -1, "sprung"], ["igeli", 1030, 980, 124, -1, "piep"], ["entli", 1240, 1012, 138, 1, "quak"]];
  haus("tierhaus", [70, 120, 1460, 1070, 1160], {
    start: [400, 1130, { boden: [150, 1450, 1090, 1150], gr: 0.44, ab: -170 }], bodenY: 1060,
    neu() { const w = mische(FRESSEN); this.tier = TIER.map(([bild, x, y, h, dir, laut], i) => ({ bild, x, y, h, dir, laut, i, will: w[i], satt: 0, frisst: 0, z: 0, vz: 0 })); this.fertig = 0; },
    takt(dt) {
      for (const q of this.tier) { if (q.vz || q.z) { q.vz -= 1500 * dt; q.z = max(0, q.z + q.vz * dt); if (!q.z) q.vz = 0; } else if (q.satt && Math.random() < dt * (this.fertig ? 2.4 : 0.5)) { q.vz = 380; q.z = 1; } q.frisst = max(0, q.frisst - dt); }
      if (this.fertig && (this.fertig += dt) > 9) { this.fertig = 0; const w = mische(FRESSEN); this.tier.forEach((q, i) => { q.satt = 0; q.will = w[i]; }); klang("auf"); }
    },
    teile(B, l) {
      this.figur(l, B, "tierfrau", 230, 1090, 410);
      for (const q of this.tier) l.push({ y: q.y, m: () => {
        schatten(B, q.x, q.y - 3, q.h * 1.1); B.norm(); B.bild(q.bild, q.x, q.y - q.z, q.h, 0.5, 1, 1, q.frisst ? 0.1 * sin(ST.zeit * 14) : sin(ST.zeit * 1.8 + q.i) * 0.02, 1 - 0.015 * sin(ST.zeit * 2.4 + q.i));
        if (q.frisst) { const m = B.mass(q.will); B.bild(q.will, q.x + q.dir * q.h * 0.62, q.y + 6, 62 * (m.h / max(m.w, m.h)) * 1.1, 0.5, 1); } else if (!q.satt) { const y = q.y - q.h - 74 + sin(ST.zeit * 2.6 + q.i) * 6, m = B.mass(q.will); B.bild("~blase", q.x, y, 138, 0.5, 0.5); B.bild(q.will, q.x, y - 9, m.h * (70 / max(m.w, m.h)), 0.5, 0.5); }
        B.norm();
      } });
    },
    vorne(B) { FRESSEN.forEach((bild, i) => { const x = 620 + i * 170, y = 1130, m = B.mass(bild), fehlt = this.tier.some((q) => q.will === bild && !q.satt && !q.frisst); B.ton("#6a4a3a", 0.26); B.bild("~scheibe", x + 3, y + 8, 136, 0.5, 0.5); B.ton("#ffffff"); B.bild("~scheibe", x, y, 136, 0.5, 0.5); B.ton(fehlt ? "#fff0c2" : "#eee6e0"); B.bild("~scheibe", x, y, 118, 0.5, 0.5); B.norm(); if (!fehlt) B.deck(0.45); B.bild(bild, x, y, m.h * (82 / max(m.w, m.h)), 0.5, 0.5, 1, fehlt ? sin(ST.zeit * 3 + i) * 0.06 : 0); B.deck(1); }); B.norm(); },
    zeig() { return [620, 1050]; },
    gib(q) { // das Richtige fliegt von selber zum richtigen Tier
      const i = FRESSEN.indexOf(q.will); klang("wurf"); q.frisst = 0.01; this.wirf({ bild: q.will, a: [620 + i * 170, 1120], b: [q.x + q.dir * q.h * 0.5, q.y - 30], h: 92, dreh: 0, klein: 0.3, dann: () => { q.frisst = 1.6; klang(q.will === "milchglas" ? "schluerf" : "mampf"); spaeter(1.6, () => { if (ST.an !== "tierhaus") return; q.satt = 1; klang(q.laut); stoss(q.x, q.y - q.h, HERZ, 12, 220, "~herz", 30); q.vz = 420; q.z = 1; if (this.tier.every((k) => k.satt) && !this.fertig) { this.fertig = 0.01; taeglich("tierhaus", 6); klang("sieg"); this.g.froh = 2.5; this.sag("tierfrau", "tierhaus-satt"); } }); } });
    },
    tippe(x, y) {
      for (let i = 0; i < 4; i++) if (nah(x, y, 620 + i * 170, 1130, 82)) { const q = this.tier.find((k) => k.will === FRESSEN[i] && !k.satt && !k.frisst); if (q) this.gib(q); else klang("stumpf"); return true; }
      const q = this.tier.find((k) => abs(x - k.x) < 105 && y > k.y - k.h - 150 && y < k.y + 16);
      if (q) { if (q.z < 1) { q.vz = 360; q.z = 1; } klang(q.laut); stoss(q.x, q.y - q.h, HERZ, 5, 160, "~herz", 24); return true; }
      if (abs(x - 230) < 110 && y > 660 && y < 1100) { weghups(this, "tierfrau"); if (!R.redet()) this.sag("tierfrau", "tierhaus-1"); return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Das Laternenhaus
   * ---------------------------------------------------------------- */
  const LAMPE = [[262, 430, 190], [448, 520, 210], [650, 410, 200], [890, 500, 215], [1095, 400, 195], [1290, 500, 205]];
  const LICHT = ["#ffcf5a", "#ff8fc4", "#8fd8ff", "#a6e88a", "#c9a0ff", "#ffa05a"];
  haus("laternen", [60, 120, 1480, 1070, 1200], {
    start: [700, 1130, { boden: [480, 1120, 1030, 1160] }], bodenY: 940,
    neu() { this.lampe = LAMPE.map(([x, y, h], i) => ({ x, y, h, i, an: 0, hell: 0, f: i, w: 0 })); this.alle = 0; this.reh = 0; ST.nacht = ST.nachtZiel = 0.66; },
    zu() { ST.nacht = ST.nachtZiel = 0; },
    takt(dt) {
      let n = 0; for (const q of this.lampe) { q.hell = misch(q.hell, q.an, 1 - Math.exp(-dt * 5)); q.w = max(0, q.w - dt * 0.7); n += q.an; } ST.nachtZiel = 0.66 - n * 0.085;
      if (this.reh) this.reh = this.reh > 7 ? 0 : this.reh + dt;
      if (n === 6 && !this.alle) { this.alle = 1; taeglich("laternen", 5); R.musik("wunder"); klang("wandel"); this.g.froh = 2; this.sag("lampenmeister", "laternen-alle"); }
      if (this.alle && Math.random() < dt * 8) P.wurf({ x: rnd(150, 1450), y: rnd(560, 1060), vx: rnd(-50, 50), vy: rnd(-50, 10), f: wahl(["#fff3a0", "#d8ff9a"]), s: rnd(16, 30), dauer: rnd(1.4, 2.6), flatter: 1 });
    },
    hinter(B) { if (this.reh) { const u = this.reh / 7, x = 480 + u * 640; if (x > 560 && x < 1040) { B.ton("#4a3a6a", 0.55 * min(1, (x - 560) / 40, (1040 - x) / 40)); B.bild("reh", x, 820 - abs(sin(this.reh * 6)) * 16, 250, 0.5, 1); B.norm(); } } },
    teile(B, l) {
      this.figur(l, B, "lampenmeister", 330, 1095, 430);
      l.push({ y: 1, m: () => { for (const q of this.lampe) {
        const w = sin(ST.zeit * 1.3 + q.i) * 0.03 + sin(ST.zeit * 7) * 0.12 * q.w, x = q.x + w * 260; B.ton("#3a2a4a", 0.9); B.band([q.x, 150, x, q.y - q.h * 0.46], 4); B.norm();
        const f = LICHT[q.f]; B.ton(R.mischeFarbe("#a99cc0", f, q.hell)); B.bild("papierlampe", x, q.y, q.h, 0.5, 0.5, 1, w); B.norm(); q.lx = x;
      } } });
    },
    vorne(B) { for (const q of this.lampe) if (q.hell > 0.02) { schein(B, q.lx, q.y - 12, 130, LICHT[q.f], 0.16 * q.hell); } },
    nacht(B) { for (const q of this.lampe) if (q.hell > 0.02) { schein(B, q.lx, q.y, 300, LICHT[q.f], 0.3 * q.hell); schein(B, q.lx, q.y - 12, 90, "#fff6d8", 0.22 * q.hell); } schein(B, 800, 620, 330, "#ffe9c0", 0.3); schein(B, 168, 580, 130, "#a9c0ff", 0.35); schein(B, 330, 760, 170, "#a9a0ff", 0.25); },
    zeig() { const q = this.lampe[2]; return [q.x, q.y - 130]; },
    tippe(x, y) {
      const q = this.lampe.slice().sort((a, b) => hypot(x - a.x, y - a.y) - hypot(x - b.x, y - b.y))[0];
      if (nah(x, y, q.x, q.y, 130)) { if (q.an) q.f = (q.f + 1) % LICHT.length; q.an = 1; q.w = 1; klang("feuer", { laut: 0.5 }); klang("ton", { hoehe: q.i + 1 }); stoss(q.x, q.y, [LICHT[q.f], "#fff6d8"], 22, 300); return true; }
      if (x > 540 && x < 1060 && y > 400 && y < 940) { if (!this.reh) { this.reh = 0.01; klang("funkeln"); } return true; }
      if (abs(x - 330) < 120 && y > 660 && y < 1100) { weghups(this, "lampenmeister"); if (!R.redet()) this.sag("lampenmeister", this.alle ? "laternen-alle" : "laternen-2"); return true; }
      if (nah(x, y, 168, 580, 150)) { klang("eule"); return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Das Fischhaus
   * ---------------------------------------------------------------- */
  const BECKEN = [350, 290, 1250, 740];
  const FISCH = [["fisch-1", 96, 1, 120], ["fisch-2", 104, -1, 100], ["seepferd", 132, -1, 60], ["schildkroete", 124, 1, 70], ["krake", 142, 1, 50], ["fisch-1", 66, 1, 150], ["fisch-2", 70, -1, 140]];
  haus("fische", [80, 130, 1440, 1060, 1120], {
    start: [500, 1160, { boden: [380, 1440, 1100, 1170], gr: 0.44 }], bodenY: 1030,
    neu() { this.fisch = FISCH.map(([bild, h, schaut, v], i) => ({ bild, h, schaut, v, i, x: rnd(BECKEN[0], BECKEN[2]), y: rnd(BECKEN[1], BECKEN[3]), dir: i % 2 ? 1 : -1, dirS: 1, dreh: 0, froh: 0, zu: null })); this.ruf = null; this.futter = []; this.rad = 0; },
    takt(dt) {
      if (this.ruf && (this.ruf.t -= dt) < 0) this.ruf = null;
      for (const q of this.futter) { q.y += 46 * dt; q.x += sin(ST.zeit * 2 + q.w) * 14 * dt; if (q.y > 790) q.weg = 1; }
      for (const f of this.fisch) {
        f.dreh = max(0, f.dreh - dt); f.froh = max(0, f.froh - dt);
        const nahr = this.futter.filter((q) => !q.weg).sort((a, b) => hypot(a.x - f.x, a.y - f.y) - hypot(b.x - f.x, b.y - f.y))[0];
        if (!f.zu || hypot(f.zu[0] - f.x, f.zu[1] - f.y) < 24) f.zu = [rnd(BECKEN[0], BECKEN[2]), rnd(BECKEN[1], f.bild === "krake" ? 700 : BECKEN[3])];
        const w = f.i * 0.9, z = nahr ? [nahr.x, nahr.y] : this.ruf ? [klemm(this.ruf.x + cos(w) * 130, BECKEN[0], BECKEN[2]), klemm(this.ruf.y + sin(w) * 90, BECKEN[1], BECKEN[3])] : f.zu;
        const dx = z[0] - f.x, dy = z[1] - f.y, d = hypot(dx, dy) || 1, v = f.v * (nahr || this.ruf ? 2.3 : 0.7) * dt; if (d > 6) { f.x += (dx / d) * min(d, v); f.y += (dy / d) * min(d, v); if (abs(dx) > 12) f.dir = dx > 0 ? 1 : -1; } f.dirS = misch(f.dirS, f.dir, 1 - Math.exp(-dt * 7));
        if (nahr && hypot(nahr.x - f.x, nahr.y - f.y) < 46) { nahr.weg = 1; f.froh = 1.4; klang("blubber", { laut: 0.6 }); P.wurf({ x: f.x, y: f.y - 50, vy: -50, form: "~herz", f: wahl(HERZ), s: 30, dauer: 1, licht: 0 }); }
        if (Math.random() < dt * 0.5) P.wurf({ x: f.x, y: f.y - 20, vy: -90, vx: rnd(-8, 8), form: "~ring", f: "#dff6ff", s: rnd(10, 22), dauer: 1.4, licht: 0, a: 0.8 });
      }
      this.futter = this.futter.filter((q) => !q.weg);
    },
    hinter(B) {
      for (const q of this.futter) { B.ton(q.f); B.bild("~scheibe", q.x, q.y, 15, 0.5, 0.5); } B.norm();
      for (const f of [...this.fisch].sort((a, b) => a.h - b.h)) B.bild(f.bild, f.x, f.y + sin(ST.zeit * 2.4 + f.i) * 9, f.h * (1 + 0.08 * sin(f.froh * 9)), 0.5, 0.5, f.bild === "krake" ? 1 : f.dirS * f.schaut || 1, f.dreh ? f.dreh * 12.57 : sin(ST.zeit * 5 + f.i) * (f.bild === "krake" ? 0.1 : 0.05)); B.norm();
      B.ton("#ffffff", 0.1); for (const x of [470, 560, 1120]) B.band([x, 262, x - 150, 850], x === 560 ? 60 : 24); B.norm(); // das Glas glänzt
    },
    teile(B, l) { this.figur(l, B, "kapitaen", 240, 1150, 430); },
    zeig() { return [800, 420]; },
    tippe(x, y) {
      if (x > 320 && x < 1285 && y > 250 && y < 860) {
        const f = this.fisch.slice().reverse().find((q) => nah(x, y, q.x, q.y, q.h * 0.62 + 14)); taeglich("fische", 3);
        if (f) { f.dreh = 0.5; f.froh = 1.5; klang("blubber"); stoss(f.x, f.y, ["#dff6ff", "#ffffff"], 12, 220, "~ring", 22); if (f.bild === "krake" && !R.redet()) this.sag("kapitaen", "fische-krake"); return true; }
        klang("platsch", { laut: 0.5 }); this.ruf = { x, y, t: 3.5 }; for (let i = 0; i < 6; i++) this.futter.push({ x: klemm(x + rnd(-60, 60), 350, 1250), y: max(275, y - 90 + rnd(-30, 30)), f: wahl(["#ffb04a", "#ff8a5a", "#ffe28a"]), w: rnd(0, 6) }); return true;
      }
      if (x > 1380 && y > 320 && y < 700) { klang("steinrolle", { laut: 0.5 }); klang("platsch"); this.ruf = { x: 1150, y: 480, t: 3 }; return true; }
      if (x > 1380 || (x < 230 && y < 700)) { klang("stein"); stoss(x, y, ["#ffe6d8", "#ffffff"], 8, 160); return true; }
      if (abs(x - 240) < 120 && y > 720) { weghups(this, "kapitaen"); if (!R.redet()) this.sag("kapitaen", "fische-1"); return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Das Bösewichthaus: leise, der Räuber schläft
   * ---------------------------------------------------------------- */
  const ECKEN = [[300, 740, 150, "geldsack", 150], [1230, 640, 140, "krone", 110], [1255, 890, 110, "edel-1", 120]];
  haus("versteck", [60, 120, 1480, 1070, 1180], {
    start: [1230, 1120, { dir: -1, ab: -150, boden: [330, 1400, 1010, 1160] }], bodenY: 990,
    neu() { this.ecke = ECKEN.map(([x, y, r, bild, h], i) => ({ x, y, r, bild, h, i, auf: 0 })); this.wach = 0; this.zuck = 0; this.letzt = 0; ST.nacht = ST.nachtZiel = 0.3; },
    zu() { ST.nacht = ST.nachtZiel = 0; },
    takt(dt) { this.zuck = max(0, this.zuck - dt); for (const e of this.ecke) if (e.auf) e.auf += dt; if (this.wach) this.wach += dt; },
    teile(B, l) {
      l.push({ y: 1060, m: () => {
        if (!this.wach) { schatten(B, 610, 1066, 330); B.bild("bandit-schlaf", 610, 1070, 300, 0.5, 1, 1, this.zuck ? sin(ST.zeit * 30) * 0.03 : 0, 1 + 0.018 * sin(ST.zeit * 1.9)); for (let i = 0; i < 3; i++) { const u = (ST.zeit * 0.36 + i / 3) % 1; R.zeichenZ(B, 560 - u * 70 + sin(u * 6) * 12, 760 - u * 150, 26 + u * 30, 1 - u); } } else { const h = this.wach < 1.2 ? abs(sin(this.wach * 8)) * 60 : abs(sin(ST.zeit * 4.4)) * 26; schatten(B, 610, 1066, 250); B.norm(); B.bild("bandit", 610, 1070 - h, 380, 0.5, 1, 1, sin(ST.zeit * 4.4) * 0.05); } B.norm();
      } });
      const n = this.ecke.filter((e) => e.auf);
      n.sort((a, b) => b.auf - a.auf).forEach((e, k) => { const u = klemm((e.auf - 0.2) / 0.9, 0, 1), zx = 800 + k * 140, zy = 1060; l.push({ y: u < 1 ? 1300 : zy, m: () => { const x = misch(e.x, zx, u), y = misch(e.y, zy, u) - sin(u * PI) * 200; if (u === 1) schatten(B, zx, zy - 3, 130); schein(B, x, y - e.h * 0.5, 110, "#ffe28a", 0.5); B.norm(); B.bild(e.bild, x, y, e.h, 0.5, 1, 1, sin(ST.zeit * 2 + k) * 0.03); } }); });
    },
    vorne(B) { for (const e of this.ecke) if (!e.auf) { const u = max(0, sin(ST.zeit * 2.2 + e.i * 2)); schein(B, e.x, e.y, 110, "#ffe28a", 0.2 + 0.35 * u); B.ton("#fff6cc", u); B.bild("~funke", e.x + 30, e.y - 40, 70, 0.5, 0.5, 1, ST.zeit); B.norm(); } if (this.t - this.letzt > 7 && !this.wach) { const e = this.ecke.find((q) => !q.auf); if (e) pfeil(B, e.x, e.y - 90, 96); } },
    nacht(B) { schein(B, 232, 490, 200, "#ffb86a", 0.7); schein(B, 1206, 490, 200, "#ffb86a", 0.7); schein(B, 1000, 500, 260, "#8dffb0", 0.35); for (const e of this.ecke) if (!e.auf) schein(B, e.x, e.y, 130, "#ffe28a", 0.4); schein(B, this.g.l[0].x, this.g.l[0].y - 130, 260, "#c9b0ff", 0.4); },
    tippe(x, y) {
      const e = this.ecke.slice().sort((a, b) => hypot(x - a.x, y - a.y) - hypot(x - b.x, y - b.y)).find((q) => !q.auf && nah(x, y, q.x, q.y, q.r));
      if (e) { e.auf = 0.01; this.letzt = this.t; klang("schatz"); klang("ton", { hoehe: this.ecke.filter((q) => q.auf).length * 2 }); stoss(e.x, e.y, GOLD, 26, 340); this.zuck = 1; if (this.ecke.every((q) => q.auf)) spaeter(1.7, () => this.wacht()); return true; }
      if (nah(x, y, 610, 920, 190)) { if (this.wach) { klang("lach", { laut: 0.5 }); stoss(610, 720, HERZ, 9, 220, "~herz", 30); } else { this.zuck = 0.8; klang("knurr", { laut: 0.35 }); } return true; }
      if (x > 400 && x < 860 && y > 300 && y < 780) { klang("klapp"); return true; }
      return false;
    },
    wacht() { if (ST.an !== "versteck") return; this.wach = 0.01; ST.nachtZiel = 0; klang("schreck"); stoss(610, 820, ["#ffffff", "#2b2638"], 24, 400, "~wolke", 40); this.sag("bandit", "versteck-wach", "versteck-gut"); taeglich("versteck", 8); spaeter(1, () => { this.g.froh = 2.5; klang("sieg"); }); },
  });

  /* ---------------------------------------------------------------- *
   *  Das nette Haus
   * ---------------------------------------------------------------- */
  haus("nett", [70, 110, 1460, 1080, 1130], {
    start: [560, 1110, { boden: [200, 1400, 1010, 1160] }], bodenY: 980,
    neu() { this.katze = 0; this.glut = 0; this.tee = 0; this.gesch = floor(rnd(0, 2.99)); },
    takt(dt) {
      this.glut = max(0, this.glut - dt); this.tee = max(0, this.tee - dt); if (this.katze) this.katze = this.katze > 9 ? 0 : this.katze + dt;
      if (Math.random() < dt * (this.glut ? 30 : 5)) P.wurf({ x: 388 + rnd(-50, 50), y: 720, vy: -rnd(70, 190), vx: rnd(-20, 20), f: wahl(["#ffb04a", "#ffe28a", "#ff7a3a"]), s: rnd(10, 22), dauer: rnd(0.5, 1.1) });
      if (Math.random() < dt * 4) P.wurf({ x: 850, y: 630, vy: -50, form: "~wolke", f: "#ffffff", s: 14, sEnd: 40, dauer: 1.3, licht: 0, a: 0.5 });
    },
    teile(B, l) {
      l.push({ y: 700, m: () => { B.bild("teekanne", 790, 738 - (this.tee ? abs(sin(ST.zeit * 8)) * 10 : 0), 116, 0.5, 1, 1, this.tee ? -0.34 * min(1, this.tee) : sin(ST.zeit * 1.6) * 0.015); B.norm(); } });
      this.figur(l, B, "oma", 1010, 1075, 410);
      if (this.katze) { const t = this.katze, x = 1420 - min(1, t / 2.4) * 640 + (t > 7 ? (t - 7) * 340 : 0), lauf = t < 2.4 || t > 7; l.push({ y: 1140, m: () => { schatten(B, x, 1140, 170); B.norm(); B.bild("katze", x, 1142 - (lauf ? abs(sin(t * 12)) * 16 : abs(sin(t * 4)) * 8), 170, 0.5, 1, t > 7 ? 1 : -1, lauf ? 0 : sin(t * 5) * 0.06); B.ton("#ff8fb4"); B.bild("~scheibe", x - 130 + sin(t * 4) * 34, 1122, 52, 0.5, 0.5); B.ton("#ffc1d6"); B.bild("~ring", x - 130 + sin(t * 4) * 34, 1122, 40, 0.5, 0.5); B.norm(); } }); }
    },
    vorne(B) { schein(B, 388, 760, 240, "#ffb060", 0.24 + 0.06 * sin(ST.zeit * 7) + (this.glut ? 0.25 : 0)); },
    zeig() { return [1010, 620]; },
    tippe(x, y) {
      if (abs(x - 1010) < 120 && y > 650 && y < 1090) { // jedes Mal ein Guetzli, und danach erzählt sie etwas
        weghups(this, "oma"); this.isst("e-schoggi", [930, 860], { h: 74 }); taeglich("nett", 4);
        if (!R.redet()) { this.sag("oma", `nett-gesch-${this.gesch + 1}`); this.gesch = (this.gesch + 1) % 3; } return true;
      }
      if (nah(x, y, 800, 690, 120)) { this.tee = 1.2; klang("blubber"); this.g.geh(660, 1040, () => { klang("schluerf"); const [a, b] = this.mund(); stoss(a, b, HERZ, 10, 200, "~herz", 28); }); return true; }
      if (nah(x, y, 388, 740, 190)) { this.glut = 1.6; klang("feuer"); return true; }
      if (nah(x, y, 1375, 890, 130)) { if (!this.katze) { this.katze = 0.01; klang("miau"); einmal("nettKatze", "nett-katze"); } return true; }
      if (nah(x, y, 800, 410, 190)) { klang("funkeln"); stoss(800, 410, ["#ff7fa8", "#ffb3cf", "#ffe28a"], 24, 320, "~herz", 36); return true; }
      if (nah(x, y, 1190, 700, 170)) { this.g.geh(1190, 1010, () => { this.g.froh = 1.4; klang("juhu"); }); return true; }
      if (nah(x, y, 395, 450, 90)) { klang("ticktack"); klang("glocke", { laut: 0.5 }); return true; }
      return false;
    },
  });

  /* ---------------------------------------------------------------- *
   *  Draussen auf dem Bauernhof: Bäuerin, Bauer, Hund, Schwein, Schaf
   *  und die Weide mit einem Rössli und zwei erwachsenen Einhörnern
   * ---------------------------------------------------------------- */
  const { held, sache } = A.innen;
  const O = R.ORTE;
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const hof = () => W.land && W.land.id === "hof";
  const H = { leute: [], gruss: 0 };
  const herzen = (x, y, z, n) => { for (let i = 0; i < n; i++) W.P.wurf({ x: x + rnd(-40, 40), y, z: z + rnd(-10, 30), vx: rnd(-30, 30), vz: rnd(60, 110), form: "~herz", f: wahl(HERZ), s: rnd(18, 32), dauer: 1.3, licht: 0 }); };
  // wer auf dem Hof lebt: spaziert in seinem Viereck, bleibt stehen, schaut zu den Kindern
  function laeufer(o) {
    const s = { dirS: o.dir || 1, dir: 1, wart: rnd(1, 4), gang: 0, tempo: 0, hub: 0, vh: 0, redet: 0, r: 30, hz: 0, ...o };
    s.hops = (v = 300) => { if (!s.hub && !s.vh) s.vh = v; };
    s.tick = (dt) => {
      s.redet = max(0, s.redet - dt); s.dirS = misch(s.dirS, s.dir, 1 - Math.exp(-dt * 8)); s.hz = max(0, s.hz - dt);
      if (s.hub || s.vh) { s.vh -= 1100 * dt; s.hub = max(0, s.hub + s.vh * dt); if (!s.hub) s.vh = 0; }
      const g = W.naechsterHeld(s), nah = g && weit(g.a, s) < (s.nah || 230);
      if (nah || W.nacht || s.redet) { s.tempo = misch(s.tempo, 0, dt * 8); if (g && nah && abs(g.a.x - s.x) > 20) s.dir = g.a.x > s.x ? 1 : -1; if (s.treff && nah && !W.nacht) s.treff(g); return; }
      s.wart -= dt; if (s.wart > 0) { s.tempo = misch(s.tempo, 0, dt * 6); return; }
      if (!s.ort) s.ort = { x: rnd(s.feld[0], s.feld[2]), y: rnd(s.feld[1], s.feld[3]) };
      const dx = s.ort.x - s.x, dy = s.ort.y - s.y, d = hypot(dx, dy), v = min(d, s.v * dt);
      if (d < 10 || s.wart < -8) { s.ort = null; s.wart = rnd(2, 6); return; }
      s.tempo = misch(s.tempo, 0.4, dt * 5); s.gang += dt * 7; if (abs(dx) > 8) s.dir = dx > 0 ? 1 : -1;
      const x = s.x + (dx / d) * v, y = s.y + (dy / d) * v; let frei = true;
      W.land.umgebung(x, y, 160, (q) => { if (q.r > 18 && !q.heb && hypot((x - q.x) / (q.r + 34), (y - q.y) / ((q.ry || q.r * 0.5) + 24)) < 1 && hypot((s.x - q.x) / (q.r + 34), (s.y - q.y) / ((q.ry || q.r * 0.5) + 24)) >= 1) frei = false; });
      if (frei) { s.x = x; s.y = y; } else s.ort = null;
    };
    const bild = (B, x, y) => B.bild(s.bild, x, y, s.h, 0.5, 0.98, (s.dirS || 1) * (s.schaut || 1), sin(s.gang) * 0.04 * (s.tempo * 2.5) + (s.redet ? sin(W.zeit * 7) * 0.03 : 0), 1);
    s.malen = s.male || ((B) => { if (!B.sicht(s.x, s.y, 240)) return; B.norm(); bild(B, s.x, s.y - s.hub - abs(sin(s.gang)) * 8 * s.tempo - (s.redet ? abs(sin(W.zeit * 9)) * 5 : 0)); });
    s.riss = s.risse || ((B) => bild(B, 0, -s.hub));
    H.leute.push(sache(s)); return s;
  }
  // Ein Tier von der Weide: dieselbe Puppe wie im Stall. Erwachsene sind deutlich grösser als das eigene Einhorn
  function weidetier(i, x, y) {
    const q = TIERE[i], s0 = W.S * (q.horn ? 1.34 : 1.12);
    const mal = (B, s, px, py) => R.einhorn(B, q.f, px, py, s.hub, s0, { dir: s.dirS || 1, horn: q.horn, fluegel: q.horn, gang: s.gang, tempo: s.tempo, zeit: W.zeit + i * 1.9, beuge: s.tempo < 0.1 && !s.hz && !W.nacht && (W.zeit * 0.13 + i * 0.37) % 1 > 0.55 ? 0.9 : 0, blinzel: Boolean(W.nacht) || (W.zeit * 0.5 + i * 0.4) % 2 < 0.06 || s.hz > 0.5 });
    const s = laeufer({ x, y, h: 1000 * s0, weide: 1, feld: [110, 2930, 540, 3330], v: 70, nah: 260, satz: q.satz, laut: "wieher", male: (B) => { if (!B.sicht(s.x, s.y, 360)) return; B.norm(); mal(B, s, s.x, s.y); B.norm(); if (q.horn && Math.random() < 0.05) W.P.wurf({ x: s.x + rnd(-90, 90), y: s.y + 4, z: rnd(60, 220), vz: 20, f: q.f.licht, s: rnd(12, 24), dauer: 1 }); }, risse: (B) => mal(B, s, 0, 0) });
    return s;
  }
  function hofleute() {
    laeufer({ bild: "baeuerin", x: 480, y: 1660, h: 200, schaut: 1, feld: [300, 1620, 560, 1900], v: 60, satz: "bauer-gruss", winkt: 1 });
    laeufer({ bild: "bauer", x: 360, y: 2390, h: 216, schaut: 1, feld: [290, 2230, 500, 2480], v: 55, satz: "bauer-feld", winkt: 1 });
    laeufer({ bild: "hund", x: 430, y: 1690, h: 92, schaut: 1, feld: [180, 1600, 600, 2300], v: 190, laut: "wuff", nah: 120 });
    laeufer({ bild: "schwein", x: 460, y: 2590, h: 110, schaut: 1, feld: [440, 2420, 620, 2760], v: 46, laut: "grunz", nah: 90 });
    laeufer({ bild: "schaf", x: 250, y: 2930, h: 124, schaut: 1, feld: [130, 2860, 500, 3040], v: 40, laut: "maeh", nah: 90 });
    weidetier(0, 430, 3200); weidetier(2, 240, 3180); weidetier(3, 420, 3320);
  }
  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id); H.leute = []; tuerT = 0;
    if (id !== "hof") return;
    hofleute();
    // Solange der Ninja schleicht, bleiben die beiden Türen zu: Er soll ja den Sack tragen
    for (const t of W.tueren) if (t.stube === "versteck" || t.stube === "nett") { const alt = t.aus; t.aus = () => Boolean((alt && alt()) || A.tore.N.ph || (A.nacht && A.nacht.phase === "schleichen")); }
  };
  const tippAlt = A.tipp;
  A.tipp = (h, p) => {
    if (hof() && !W.nacht && !(h.traegt && h.traegt.ei !== undefined)) {
      const q = H.leute.filter((s) => abs(p.x - s.x) < s.h * 0.42 && p.y < s.y + 14 && p.y > s.y - s.h * 1.02).sort((a, b) => b.y - a.y)[0];
      if (q) {
        q.hops(); q.hz = 1.6; q.redet = q.satz ? 2.5 : 0; klang(q.laut || "juhu"); herzen(q.x, q.y, q.h * 0.9, 6); if (weit(h.a, q) > 20) q.dir = h.a.x > q.x ? 1 : -1;
        if (q.satz && !R.redet()) sprich(q.satz);
        if (weit(h.a, q) > 300) { h.ziel = { x: q.x + (h.a.x > q.x ? 130 : -130), y: q.y + 30, r: 50 }; W.ringe.push({ x: q.x, y: q.y, t: 0, d: 0.5, r: 90, f: "#fff6d8" }); }
        return true;
      }
    }
    return tippAlt ? tippAlt(h, p) : false;
  };

  /* ---------------------------------------------------------------- *
   *  Befreite Häuser: Wo Licht brennt, kann man auch hinein
   * ---------------------------------------------------------------- */
  A.HELL = { "h-rosen": "blumen", "h-basteln": "basteln", "h-baecker": "baeckerei", "h-bambus": "kochen", "h-feen": "feen", "h-nett": "nett", "h-hof": "musik", "h-stern": "laternen", "h-palast": "palast" };
  let tuerT = 0;
  function befreiteTueren() {
    for (const d of W.land.dinge) {
      if (!d.befreit || !A.HELL[d.hell] || d.hausTuer) continue;
      const t = W.tueren.find((q) => q.ding === d);
      d.hausTuer = 1;
      if (t && t.stube !== "dhaus") continue; // Thronsäle behalten ihre Tür
      const neu = t || { x: d.x, y: d.y + d.ry + 26, h: d.h, ding: d, oben: d.y - d.h };
      neu.stube = A.HELL[d.hell]; neu.aus = null; neu.ruhe = true; if (!t) W.tueren.push(neu);
    }
  }
  const tickAlt = A.tickMehr;
  A.tickMehr = (dt) => {
    tickAlt(dt);
    tuerT -= dt; if (tuerT < 0) { tuerT = 0.5; if (!hof()) befreiteTueren(); }
    if (!hof() || W.nacht || !W.helden.length || R.redet() || A.nacht) return;
    const q = H.leute.find((s) => s.winkt && weit(s, held().a) < 240); if (q && einmal(`gruss_${q.bild}`, q.satz)) { q.redet = 3; q.hops(); }
  };

  const mehrAlt = A.vorschlaegeMehr;
  A.vorschlaegeMehr = (l) => {
    mehrAlt(l); if (st().kapitel < 4) return;
    const t = (stube) => () => W.tueren.find((q) => q.stube === stube) || null;
    l.push({ id: "rossstall", bild: "scheune", ort: () => O.scheune }, { id: "bauer", bild: "baeuerin", ort: t("bauer") }, { id: "weide", bild: "apfelbaum", ort: () => O.weide }, { id: "nett", bild: "h-nett", ort: t("nett") }, { id: "versteck", bild: "h-versteck", ort: t("versteck") });
    for (const [id, bild] of [["glace", "dorf-1"], ["musik", "dorf-2"], ["blumen", "dorf-3"], ["tierhaus", "dorf-4"], ["laternen", "dorf-5"], ["fische", "dorf-6"]]) l.push({ id, fern: 2, bild, ort: t(id) });
  };
})();
