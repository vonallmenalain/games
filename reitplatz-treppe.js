/* =====================================================================
   Reitplatzferien – Treppen, Keller, Dachstock und die Schlittelpiste

     Treppe     In jedem Haus gibt es einen Treppenknopf. Drückt man ihn,
                fährt eine Treppe herunter; darauf zwei Knöpfe: Pfeil nach
                oben = hinaufgehen, Pfeil nach unten = hinuntergehen. Im
                Treppenhaus läuft man von selber. An jedem Ende steht eine
                Tür, und daneben hängt das goldene Einhorndöschen: Wer es
                drückt, öffnet sie.
     Keller     Ski, Schlitten und Schneeteller: antippen und losfahren
     Dachstock  Truhe, Schaukelpferd, Spieldose, Bett
     Piste      den Berg hinunter; tippen = hüpfen. Hinfallen gibt es nicht.

   Alle Häuser teilen sich Keller und Dachstock; «von» merkt sich, aus
   welcher Stube man kam, und dorthin führt die Treppe auch zurück. Die
   Knöpfe selber (HTML) stehen in reitplatzferien.js.
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const ST = R.ST;
  const P = ST.P;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor, round } = Math;
  const { RAUM, SICHT, spaeter, pfeil, schein, stoss, look } = ST.innen;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const st = () => R.stand;
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const hochkant = () => R.B.breit < R.B.hoch * 0.85;
  const schatten = (B, x, y, b, a = 0.24) => { B.norm(); B.ton("#2a1a30", a); B.bild("~scheibe", x, y, b, 0.5, 0.5, 1.2, 0, 0.26); B.norm(); };
  Object.assign(SICHT, { treppe: [0, -50, 1600, 1230, 1500], keller: [110, 90, 1420, 1100, 980], oben: [60, 70, 1500, 1120, 1000], piste: [0, 60, 1600, 1100, 1050] });

  /* ---------------------------------------------------------------- *
   *  Wo gibt es eine Treppe, und wohin führt sie?
   * ---------------------------------------------------------------- */
  const OHNE = { film: 1, bus: 1, piste: 1, show: 1, treppe: 1 };
  A.treppeDarf = () => { const n = ST.an, r = RAUM[n]; return Boolean(n && !OHNE[n] && !ST.opt.schlafen && !ST.opt.ausNacht && !ST.opt.satteln && (!r.treppe || r.treppe())); };
  const ebene = () => (ST.an === "keller" ? -1 : ST.an === "oben" ? 1 : 0);
  A.treppenWege = () => (ST.an === "treppe" ? { hoch: true, runter: true } : { hoch: ebene() < 1, runter: ebene() > -1 });
  A.treppeGeh = (hoch) => {
    if (ST.an === "treppe") { RAUM.treppe.lauf(hoch); return; }
    const e = ebene(), von = e ? ST.opt.von : { name: ST.an, opt: ST.opt };
    if (hoch ? e > 0 : e < 0) return;
    R.stube("treppe", { von, e: hoch ? e : e - 1, hoch });
  };

  /* Kinder zu Fuss in einer Stube: eines geht voraus, zu zweit kommt das andere nach */
  function gaenger(x, y, o = {}) {
    const dir = o.dir || 1, ab = o.ab || 150, [x0, x1, y0, y1] = o.boden || [150, 1450, 980, 1130];
    const l = Array.from({ length: st().zwei ? 2 : 1 }, (_, i) => ({ i, x: x - i * ab * dir, y: y - i * 16, zx: x - i * ab * dir, zy: y - i * 16, dir, dirS: dir, gang: 0, tempo: 0, z: 0, vz: 0 }));
    const G = {
      l, gr: o.gr || 0.5, froh: 0,
      geh(zx, zy, dann) { const m = l[0]; m.zx = klemm(zx, x0, x1); m.zy = klemm(zy, y0, y1); m.dann = dann || null; if (l[1]) { const s = m.zx > (x0 + x1) / 2 ? -1 : 1; l[1].zx = klemm(m.zx + s * ab, x0, x1); l[1].zy = klemm(m.zy - 16, y0, y1); } klang("tipp"); },
      huepf(v = 420) { for (const m of l) if (!m.z) { m.vz = v; m.z = 0.1; } },
      tick(dt) {
        G.froh = max(0, G.froh - dt);
        for (const m of l) {
          const dx = m.zx - m.x, dy = m.zy - m.y, d = hypot(dx, dy);
          if (d > 6) { const v = min(d, 460 * dt); m.x += (dx / d) * v; m.y += (dy / d) * v; m.tempo = 0.8; m.gang += dt * 11; if (abs(dx) > 8) m.dir = dx > 0 ? 1 : -1; } else { m.tempo = 0; if (m.dann) { const t = m.dann; m.dann = null; t(); } }
          if (G.froh && !m.z && !m.tempo) { m.vz = 380; m.z = 0.1; }
          if (m.z > 0) { m.vz -= 1700 * dt; m.z = max(0, m.z + m.vz * dt); }
          m.dirS = misch(m.dirS, m.dir, 1 - Math.exp(-dt * 12));
        }
      },
      // zum Einreihen nach der Tiefe: [{ y, m }]
      figuren: (B, mehr) => l.filter((m) => !m.weg).map((m) => ({ y: m.y, m: () => { schatten(B, m.x + 8, m.y, 150); R.maedchen(B, { ...look(m.i).m, ...mehr }, m.x, m.y, m.z, G.gr, { dir: m.dirS, gang: m.gang, tempo: m.tempo, zeit: ST.zeit + m.i * 3 }); B.norm(); } })),
    };
    return G;
  }
  const tiefe = (l) => l.sort((a, b) => a.y - b.y).forEach((f) => f.m());
  // Sitzend (auf Schlitten, Schaukelpferd …): x, y ist der Sitz
  const sitzt = (B, m, x, y, s, dreh = 0, zeit = 0) => { B.merk(); B.mal(1, 0, 0, 1, x, y); B.dreh(dreh); B.gross(s); B.schieb(-425, -478); R.reiterin(B, m, {}, zeit, 0, 0); B.zurueck(); B.norm(); };
  Object.assign(ST.innen, { gaenger, tiefe, sitzt, hochkant, schatten });

  /* ---------------------------------------------------------------- *
   *  Das Treppenhaus
   * ---------------------------------------------------------------- */
  const STUFEN = 12, SX = 395, SY = 1085, LANG = 73.2, HOCH = 55.9; // erste Stufe und Mass einer Stufe im Bild
  // Der Weg von der unteren Tür (0) bis zur oberen (1), in Bildpunkten
  const X0 = 230, X1 = 1440;
  const wegY = (x) => { if (x < SX - 40) return 1100; const i = (x - SX + LANG / 2) / LANG; if (i >= STUFEN) return 408; const s = max(0, floor(i)), u = i - s; return (i < 0 ? 1100 : SY - s * HOCH) - (u > 0.55 && s < STUFEN - 1 ? ((u - 0.55) / 0.45) * HOCH : s === STUFEN - 1 && u > 0.55 ? ((u - 0.55) / 0.45) * 60 : 0); };
  const TUER = [{ x: X0, y: 1060, h: 352, dose: [446, 742] }, { x: X1, y: 392, h: 332, dose: [1168, 176] }];
  const GANG = 330; // so schnell geht man, Bildpunkte in der Sekunde
  RAUM.treppe = {
    hausblatt: true,
    auf(opt) {
      const a = opt.hoch ? 0 : 1; // hier kommt man herein
      this.e = opt.e; this.von = opt.von || { name: "zimmer", opt: {} }; this.t = 0; this.stufe = -1; this.fort = 0; this.drueck = [0, 0]; this.offen = [0, 0]; this.offen[a] = 1; this.hinein = null; this.zu_ = 0.9;
      const zwei = st().zwei ? 2 : 1;
      this.l = Array.from({ length: zwei }, (_, i) => ({ i, x: TUER[a].x, warte: 0.5 + i * 0.55, dirS: opt.hoch ? 1 : -1, gang: 0, tempo: 0 }));
      this.ziel = opt.hoch ? 1 : 0; this.da = false;
      this.blick(1); klang("tuer");
      st().merk.treppen = (st().merk.treppen || 0) + 1; R.sichern();
    },
    zielX(i) { return TUER[this.ziel].x + (this.ziel ? -1 : 1) * i * 96; },
    lauf(hoch) { const z = hoch ? 1 : 0; if (this.fort) return; klang("tipp"); this.hinein = null; if (this.ziel === z && this.da) { this.drueck[z] = 0.3; if (!R.redet()) sprich("treppe-dose"); return; } this.ziel = z; this.da = false; },
    blick(sofort) { // im Hochformat geht das Bild mit
      if (!hochkant()) { ST.blick = null; return; }
      const b = 900, x = klemm(this.l[0].x - b / 2, 0, 1600 - b); ST.blick = [x, -50, b, 1250]; if (sofort) ST.sicht = null;
    },
    tick(dt) {
      this.t += dt; this.blick();
      if (this.zu_ > 0 && (this.zu_ -= dt) <= 0) { klang("tuer"); this.offen[this.ziel ? 0 : 1] = 0; }
      for (let i = 0; i < 2; i++) this.drueck[i] = max(0, this.drueck[i] - dt * 2);
      let alle = true;
      for (const m of this.l) {
        if (m.warte > 0) { m.warte -= dt; alle = false; continue; }
        const zx = this.fort ? TUER[this.ziel].x : this.zielX(m.i), dx = zx - m.x;
        if (abs(dx) > 4) {
          const v = min(abs(dx), GANG * dt) * Math.sign(dx); m.x += v; m.tempo = 0.7; m.gang += dt * 10; m.dir = dx > 0 ? 1 : -1; alle = false;
          if (!m.i) { const s = klemm(floor((m.x - SX + LANG / 2) / LANG), -1, STUFEN); if (s !== this.stufe) { this.stufe = s; klang("stufe", { hoehe: klemm(s, 0, STUFEN) }); P.wurf({ x: m.x, y: wegY(m.x), vy: -30, vx: -v * 20, form: "~wolke", f: "#e6d3b8", s: 20, sEnd: 36, dauer: 0.5, licht: 0, a: 0.6 }); } }
        } else m.tempo = 0;
        m.dirS = misch(m.dirS, m.dir || this.l[0].dirS, 1 - Math.exp(-dt * 12));
      }
      if (this.fort) { this.fort += dt; if (this.fort > 0.9 && !this.weg) { this.weg = true; this.hinter(); } return; }
      this.weg = false;
      if (alle && !this.da) {
        this.da = true; this.wartet = 0;
        if (this.hinein === this.ziel) { this.oeffne(this.ziel); return; }
        if ((st().merk.treppen || 0) <= 3) sprich("treppe-dose"); else klang("funkeln", { laut: 0.6 });
      }
      if (this.da) { this.wartet += dt; if (this.wartet > 14) { this.wartet = 0; sprich("treppe-dose"); } }
    },
    oeffne(i) { // das Döschen ist gedrückt: Die Tür geht auf, und man geht hinein
      this.hinein = null; this.drueck[i] = 1; klang("runde"); const d = TUER[i].dose; stoss(d[0], d[1], [...GOLD, "#ff9ecb", "#c79bff"], 30, 420);
      spaeter(0.28, () => { if (ST.an !== "treppe" || this.fort) return; klang("tuer"); this.offen[i] = 1; stoss(TUER[i].x, TUER[i].y - 160, GOLD, 24, 340); spaeter(0.3, () => { this.fort = 0.01; }); });
    },
    hinter() { // wohin führt diese Tür?
      const e = this.e + this.ziel, von = this.von;
      if (e === 0) R.stube(von.name, { ...von.opt, vonTreppe: 1 }); else R.stube(e < 0 ? "keller" : "oben", { von });
    },
    malen(B) {
      for (let i = 0; i < 2; i++) {
        const t = TUER[i];
        if (this.offen[i]) schein(B, t.x + 30, t.y - t.h * 0.5, 240, "#ffe2a0", 0.55);
        B.norm(); B.bild(this.offen[i] ? "tuer-offen" : "tuer-zu", t.x, t.y, t.h, 0.5, 1);
        // Das Einhorndöschen: der Türknopf
        const [x, y] = t.dose, dran = this.da && this.ziel === i && !this.fort, g = 128 * (1 - 0.18 * this.drueck[i]) * (dran ? 1 + 0.07 * sin(ST.zeit * 6) : 1);
        if (dran) { schein(B, x, y, 150, "#ffe28a", 0.7 + 0.2 * sin(ST.zeit * 5)); const u = (ST.zeit * 0.9) % 1; B.ton("#ffd76a", 0.9 * (1 - u)); B.bild("~ring", x, y, 120 + u * 130, 0.5, 0.5); B.norm(); }
        B.ton("#4a3460", 0.3); B.bild("~scheibe", x + 5, y + 10, g * 0.98, 0.5, 0.5); B.norm(); B.bild("doeschen", x, y, g, 0.5, 0.5, 1, dran ? sin(ST.zeit * 3) * 0.06 : 0);
        if (dran) pfeil(B, x, y - 78, 96);
      }
      B.norm();
      for (const m of [...this.l].reverse()) {
        if (m.warte > 0.3) continue;
        const weg = this.fort ? klemm(1 - (this.fort - 0.25) / 0.55, 0, 1) : 1; if (weg <= 0) continue;
        const y = wegY(m.x); schatten(B, m.x + 4, y, 120 * weg, 0.2 * weg);
        R.maedchen(B, look(m.i).m, m.x, y, 0, 0.42 * (0.86 + 0.14 * weg), { dir: m.dirS, gang: m.gang, tempo: m.tempo, zeit: ST.zeit + m.i * 2 }); B.norm();
      }
    },
    nacht() {},
    tipp(x, y) {
      if (this.fort) return;
      for (let i = 0; i < 2; i++) {
        const t = TUER[i], [a, b] = t.dose, dose = hypot(x - a, y - b) < 125, tuer = abs(x - t.x) < 170 && y > t.y - t.h - 30 && y < t.y + 60;
        if (!dose && !tuer) continue;
        if (this.ziel === i && this.da) { if (dose) this.oeffne(i); else { klang("stumpf"); this.drueck[i] = 0.4; if (!R.redet()) sprich("treppe-dose"); } return; }
        this.ziel = i; this.da = false; if (dose) this.hinein = i; klang("tipp"); return; // erst hinlaufen, dann öffnen
      }
      // sonst: auf die Treppe getippt – dorthin, wo der Finger ist
      this.lauf(y < wegY(this.l[0].x) - 120);
    },
  };

  /* ---------------------------------------------------------------- *
   *  Der Keller: Ski, Schlitten und Schneeteller
   * ---------------------------------------------------------------- */
  const FAHRZEUG = [["ski-paar", 556, 968, 340, "ski"], ["schlitten", 792, 1010, 168, "schlitten"], ["bob", 1016, 1010, 190, "bob"]];
  RAUM.keller = {
    hausblatt: true,
    auf(opt) {
      this.g = gaenger(420, 1110, { boden: [300, 1330, 1040, 1150], gr: 0.5 }); this.licht = 1; this.ap = []; this.fass = 0; this.t = 0; this.nimmt = null; this.schwing = 0;
      R.musik("hof");
      if (opt.zurueck) { this.g.l.forEach((m, i) => { m.x = m.zx = 760 - i * 150; }); this.g.froh = 2; return; }
      if (!einmal("keller", "keller-1")) spaeter(5, () => { if (ST.an === "keller" && !R.redet() && !this.nimmt) sprich("keller-2"); });
    },
    tick(dt) {
      this.t += dt; this.g.tick(dt); this.fass = max(0, this.fass - dt); this.schwing = max(0, this.schwing - dt * 0.4);
      ST.nachtZiel = this.licht ? 0 : 0.6;
      for (const a of this.ap) { a.t += dt * 1.5; if (a.t >= 1 && !a.da) { a.da = 1; klang("mampf"); stoss(a.b[0], a.b[1], ["#e8504f", "#ffe28a"], 10, 180, "~schnitz", 18); if (this.ap.filter((q) => q.da).length === 1) R.verdiene(1); } }
      if (Math.random() < dt * 5) P.wurf({ x: rnd(680, 900), y: rnd(330, 420), vy: 26, vx: rnd(-8, 8), form: "~flocke", f: "#ffffff", s: rnd(8, 16), dauer: 1.6, licht: 0 });
    },
    malen(B) {
      const l = this.g.figuren(B);
      for (const [bild, x, y, h] of FAHRZEUG) {
        const n = this.nimmt === bild ? abs(sin(ST.zeit * 9)) * 30 : 0;
        l.push({ y: y - 40, m: () => { schatten(B, x, y - 4, B.mass(bild).w * (h / B.mass(bild).h) * 0.9); if (!this.nimmt) schein(B, x, y - h * 0.5, h * 0.75, "#fff2c0", 0.22 + 0.16 * sin(ST.zeit * 3 + x)); B.norm(); B.bild(bild, x, y - n, h, 0.5, 1, 1, sin(ST.zeit * 1.7 + x) * 0.014); } });
      }
      if (this.fass) { const u = sin(min(1, this.fass / 0.5, (3 - this.fass) / 0.4) * PI * 0.5); B.bild("igeli", 1055, 742 - u * 74, 96, 0.5, 0.5, 1, sin(ST.zeit * 7) * 0.06); B.teil("#stube", 0, 0, 1600, 1200, 980 / 1600, 1150 / 1600, 748 / 1200, 960 / 1200); B.norm(); }
      tiefe(l);
      for (const a of this.ap) if (!a.da) { const u = a.t; B.bild("e-apfel", misch(a.a[0], a.b[0], u), misch(a.a[1], a.b[1], u) - sin(u * PI) * 160, 78, 0.5, 0.5, 1, u * 7); }
      B.norm();
      if (!this.nimmt && this.t > 2.5 && (this.t % 9 < 5 || !st().merk.piste)) { const f = FAHRZEUG[floor(this.t / 3) % 3]; pfeil(B, f[1], f[2] - f[3] - 24, 96); }
    },
    nacht(B) { schein(B, 800, 240, 330, "#ffd08a", this.licht ? 0.7 : 0.12); schein(B, 800, 420, 300, "#9fc4ff", 0.35); for (const f of FAHRZEUG) schein(B, f[1], f[2] - f[3] * 0.5, 190, "#9fb4ff", 0.3); },
    tipp(x, y) {
      if (this.nimmt) return;
      for (const [bild, fx, fy, h, art] of FAHRZEUG) if (abs(x - fx) < 118 && y > fy - h - 40 && y < fy + 60) { this.nimm_(bild, art, fx); return; }
      if (hypot(x - 800, y - 240) < 150) { this.licht = this.licht ? 0 : 1; klang("tipp"); this.schwing = 1; return; }
      if (x < 460 && y < 960) { const a = { a: [330, klemm(y, 430, 900)], b: [this.g.l[0].x + 20, this.g.l[0].y - 170], t: 0 }; this.ap.push(a); klang("wurf"); return; }
      if (x > 950 && y > 640 && y < 980) { if (!this.fass) { this.fass = 3; klang("klapp"); klang("piep"); einmal("kellerIgel", "keller-igel"); } return; }
      if (y > 960) this.g.geh(x, y); else stoss(x, y, GOLD, 8, 200);
    },
    nimm_(bild, art, x) { this.nimmt = bild; this.g.geh(x - 20, 1090, () => { klang("juhu"); this.g.froh = 1.4; stoss(x, 860, ["#ffffff", "#bfe8ff", "#9fd8f5"], 40, 480, "~flocke", 30); spaeter(0.9, () => { if (ST.an === "keller") R.stube("piste", { von: ST.opt.von, art }); }); }); },
  };

  /* ---------------------------------------------------------------- *
   *  Der Dachstock
   * ---------------------------------------------------------------- */
  const SCHAETZE = ["i-baer", "lachstern", "ballon", "drachen", "krone", "herzballon", "falter", "i-karussell", "kissen"];
  const LIED = [[0, 4], [0.5, 2], [1, 2], [1.5, 3], [2, 1], [2.5, 1], [3, 0], [3.35, 1], [3.7, 2], [4.05, 3], [4.4, 4], [4.8, 4], [5.2, 4]];
  RAUM.oben = {
    hausblatt: true,
    auf() {
      this.g = gaenger(1180, 1100, { dir: -1, boden: [250, 1420, 1010, 1150], gr: 0.5 }); this.truhe = 0; this.raus = []; this.ritt = 0; this.dose = 0; this.bett = 0; this.stern = 0; this.t = 0; this.n = 0;
      const h = (this.von = ST.opt.von ? ST.opt.von.name : ""); this.stall = h === "stall" || h === "rossstall"; this.duester = h === "dhaus" || h === "versteck";
      ST.nacht = ST.nachtZiel = this.duester ? 0.3 : 0;
      einmal("dachstock", "oben-1");
    },
    zu() { ST.nacht = ST.nachtZiel = 0; },
    tick(dt) {
      this.t += dt; this.g.tick(dt); this.bett = max(0, this.bett - dt); if (this.stern) this.stern = this.stern > 2 ? 0 : this.stern + dt;
      if (this.ritt) { this.ritt = max(0, this.ritt - dt); if (floor(this.ritt * 1.6) !== floor((this.ritt + dt) * 1.6)) klang("huf"); if (!this.ritt) this.g.l[0].weg = false; }
      if (this.dose) { const v = this.dose; this.dose += dt; for (const [t, h] of LIED) if (v <= t + 0.3 && this.dose > t + 0.3) { klang("ton", { hoehe: h + 2 }); P.wurf({ x: 1130 + rnd(-30, 30), y: 760, vx: rnd(-60, 60), vy: -110, form: "~note", f: wahl(wahl(R.BOGEN)), s: rnd(34, 54), dauer: 1.5, licht: 0 }); } if (this.dose > 6.4) this.dose = 0; }
      for (const q of this.raus) { if (q.t < 1) { q.t = min(1, q.t + dt * 1.3); if (q.t === 1) { klang("ab"); stoss(q.b[0], q.b[1] - 30, GOLD, 10, 200); } } }
      if (this.truhe) this.truhe += dt;
    },
    malen(B) {
      const l = this.g.figuren(B, { });
      if (this.stern) { const u = this.stern / 1.4; if (u < 1) { const x = 690 + u * 250, y = 420 + u * 190; for (let i = 0; i < 7; i++) { B.ton("#fff3b8", 1 - i / 7); B.bild("~funke", x - i * 20, y - i * 15, 46 - i * 5, 0.5, 0.5); } B.norm(); } }
      const truhe = [470, 1080], ross = [1290, 1128], dose = [1130, 905];
      l.push({ y: truhe[1] - 20, m: () => { schatten(B, truhe[0], truhe[1] - 6, 300); if (this.truhe) schein(B, truhe[0] + 20, truhe[1] - 130, 190, "#ffe28a", 0.6); else if (!this.raus.length) schein(B, truhe[0], truhe[1] - 90, 170, "#ffe9b0", 0.25 + 0.15 * sin(ST.zeit * 3)); const wackel = !this.truhe && this.t % 5 < 0.6 && !this.raus.length ? sin(ST.zeit * 34) * 0.02 : 0; B.norm(); B.bild(this.truhe ? "truhe-auf" : "truhe-zu", truhe[0], truhe[1], this.truhe ? 232 : 178, 0.5, 1, 1, wackel); } });
      l.push({ y: ross[1], m: () => { const k = this.ritt ? sin(ST.zeit * 7) * 0.16 : sin(ST.zeit * 1.2) * 0.02; schatten(B, ross[0], ross[1] - 4, 270); B.norm(); B.bild("schaukelpferd", ross[0], ross[1], 262, 0.5, 1, -1, k); if (this.ritt) { B.merk(); B.mal(-1, 0, 0, 1, ross[0] * 2, 0); sitzt(B, look(0).m, ross[0] + 16 + k * 130, ross[1] - 150, 0.46, k, ST.zeit); B.zurueck(); } } });
      l.push({ y: dose[1], m: () => { B.norm(); B.ton("#8a5a34"); B.kasten(dose[0] - 74, dose[1] - 6, 148, 20); B.ton("#6e4526"); B.kasten(dose[0] - 58, dose[1] + 12, 18, 74); B.kasten(dose[0] + 40, dose[1] + 12, 18, 74); B.norm(); if (this.dose) schein(B, dose[0], dose[1] - 90, 150, "#ffd0e8", 0.6); B.bild("spieldose", dose[0], dose[1], 196, 0.5, 1, 1, this.dose ? sin(ST.zeit * 4) * 0.05 : 0); } });
      if (this.stall) for (const [x, y, h] of [[760, 1010, 150], [900, 1030, 160]]) l.push({ y: y - 30, m: () => { schatten(B, x, y - 4, 190); B.bild("strohballen", x, y, h, 0.5, 1); } });
      for (const q of this.raus) l.push({ y: q.t < 1 ? 1300 : q.b[1], m: () => { const u = q.t, x = misch(truhe[0] + 20, q.b[0], u), y = misch(truhe[1] - 120, q.b[1], u) - sin(u * PI) * 330, b = B.mass(q.bild); if (u === 1) schatten(B, q.b[0], q.b[1] - 3, 90); B.norm(); B.bild(q.bild, x, y - (q.hoch ? 130 + sin(ST.zeit * 1.5 + q.b[0]) * 16 : 0) * u, min(q.hoch ? 190 : 124, 190 * (b.h / b.w)), 0.5, 1, 1, u < 1 ? u * 6.28 : sin(ST.zeit * 2 + q.b[0]) * 0.05); } });
      if (this.bett) { const m = this.g.l[0]; m.weg = true; R.maedchen(B, look(0).m, 330, 850 - abs(sin(ST.zeit * 5)) * 120, 0, 0.44, { dir: 1, zeit: ST.zeit, gang: ST.zeit * 8, tempo: 0.3 }); B.norm(); } else if (!this.ritt) this.g.l[0].weg = false;
      tiefe(l);
      if (!this.truhe && !this.raus.length && this.t > 2) pfeil(B, truhe[0], truhe[1] - 200, 96);
      B.norm();
    },
    nacht(B) { schein(B, 800, 510, 330, "#9fb4ff", 0.4); schein(B, 800, 260, 420, "#ffd98a", 0.5); schein(B, 470, 1000, 200, "#ffd98a", 0.4); },
    tipp(x, y) {
      if (this.ritt) { this.ritt = min(this.ritt, 0.4); return; }
      this.bett = 0;
      if (abs(x - 470) < 170 && y > 850 && y < 1120) { this.g.geh(660, 1110, () => this.truheAuf()); return; }
      if (abs(x - 1290) < 170 && y > 850) { this.g.geh(1130, 1120, () => { this.ritt = 7; this.g.l[0].weg = true; klang("wieher"); klang("juhu"); }); return; }
      if (abs(x - 1130) < 110 && y > 680 && y < 960) { this.dose = 0.01; klang("klapp"); this.g.froh = 5.5; einmal("dachDose", "oben-dose"); return; }
      if (x < 480 && y > 640 && y < 900) { this.g.geh(520, 1020, () => { this.bett = 4.5; klang("juhu"); klang("sprung"); }); return; }
      if (hypot(x - 800, y - 510) < 240) { this.stern = 0.01; klang("funkeln"); return; }
      const t = this.raus.find((q) => q.t === 1 && hypot(x - q.b[0], y - q.b[1] + (q.hoch ? 190 : 60)) < 90); if (t) { t.t = 0.5; klang("auf"); return; }
      if (y > 960) this.g.geh(x, y); else stoss(x, y, GOLD, 8, 200);
    },
    truheAuf() {
      klang("tuer"); this.truhe = 0.01; klang("schatz"); stoss(490, 950, [...GOLD, "#ff9ecb", "#9fe6ff"], 50, 560);
      const heute = `t${st().tag || 0}`; if (st().merk.truhe !== heute) { st().merk.truhe = heute; R.verdiene(5); R.sichern(); }
      if (this.raus.length >= 5) { this.raus.length = 0; klang("puff"); }
      const da = this.raus.map((q) => q.bild), bild = wahl(SCHAETZE.filter((b) => !da.includes(b)));
      this.raus.push({ bild, t: 0, hoch: bild === "ballon" || bild === "herzballon" || bild === "drachen" || bild === "falter", b: [[690, 1130], [850, 1090], [1000, 1140], [780, 1150], [930, 1140]][this.raus.length] });
      if (!this.gesagt) { this.gesagt = 1; spaeter(0.6, () => sprich("oben-truhe")); }
      spaeter(2.4, () => { if (ST.an === "oben") { this.truhe = 0; klang("klapp"); } });
    },
  };

  /* ---------------------------------------------------------------- *
   *  Die Piste: von selber den Berg hinunter, tippen = hüpfen
   * ---------------------------------------------------------------- */
  const LAENGE = 17600, BEIN = 560; // Länge der Abfahrt, Ort der Fahrerin im Bild
  const TEMPO = 590;
  RAUM.piste = {
    hausblatt: true,
    auf(opt) {
      this.art = opt.art || "schlitten"; this.x = 0; this.v = 120; this.t = 0; this.n = 0; this.ziel = 0; this.ruhe = 0;
      this.f = Array.from({ length: st().zwei ? 2 : 1 }, (_, i) => ({ i, ab: i * 230, z: 0, vz: 0, dreh: 0, dz: 0, puff: 0 }));
      this.schanze = []; this.dinge = []; this.baum = [];
      for (let x = 1500, k = 0; x < LAENGE - 1500; k++) {
        const was = k % 4;
        if (was === 1) { this.schanze.push(x); for (let i = 0; i < 5; i++) this.dinge.push({ art: "stern", x: x + 120 + i * 120, z: 170 + sin((i / 4) * PI) * 110 }); x += 1250; } else if (was === 3) { this.dinge.push({ art: "mann", x: x + 200, z: 0 }); for (let i = 0; i < 3; i++) this.dinge.push({ art: "stern", x: x + 90 + i * 110, z: 210 }); x += 950; } else { const hoch = was === 2 ? 190 : 60; for (let i = 0; i < 5; i++) this.dinge.push({ art: "stern", x: x + i * 130, z: hoch + (was === 2 ? sin((i / 4) * PI) * 40 : 0) }); x += 1100; }
      }
      for (let x = -400; x < LAENGE + 2600; x += rnd(150, 330)) this.baum.push({ x, t: floor(rnd(1, 4.99)), h: rnd(250, 400), y: rnd(-60, -14) });
      for (const [x, was] of [[3300, "reh"], [6900, "hase"], [9900, "schaf"], [13200, "fuchs"]]) this.baum.push({ x, tier: was, h: was === "reh" ? 190 : 110, y: 0 });
      this.baum.sort((a, b) => a.y - b.y);
      R.musik("rennen"); klang("pfiff"); if (!einmal("piste", "piste-1")) sprich("piste-2");
    },
    zu() { R.musik("hof"); },
    // Höhe des Schnees: wx = Ort auf der Piste, sx = Ort im Bild
    schnee(wx, sx) { let y = 800 + (sx - BEIN) * 0.2 + 42 * sin(wx / 430) + 17 * sin(wx / 150 + 1); for (const s of this.schanze) if (abs(wx - s) < 330) y -= 92 * Math.exp(-(((wx - s) / 120) ** 2)); return y; },
    neig(wx) { return Math.atan(0.2 + (42 / 430) * cos(wx / 430) + (17 / 150) * cos(wx / 150 + 1)); },
    tick(dt) {
      this.t += dt; this.ruhe = max(0, this.ruhe - dt);
      const rest = LAENGE - this.x, soll = this.ziel ? 0 : this.ruhe ? 260 : TEMPO + 130 * sin(this.x / 2400);
      this.v = misch(this.v, soll, 1 - Math.exp(-dt * (this.ziel ? 1.3 : 1.1))); this.x += this.v * dt;
      for (const f of this.f) {
        const x = this.x + f.ab; f.puff = max(0, f.puff - dt);
        if (f.z > 0 || f.vz > 0) { f.vz -= 1350 * dt; f.z += f.vz * dt; if (f.dz) f.dreh += dt * f.dz; if (f.z <= 0) { f.z = 0; f.vz = 0; f.dreh = 0; f.dz = 0; klang("platsch", { laut: 0.25 }); for (let i = 0; i < 12; i++) this.flocke(f, 260); } } else {
          for (const s of this.schanze) if (x - this.v * dt < s && x >= s && !this.ziel) { f.vz = 760; f.z = 1; klang("sprung"); klang("juhu"); }
          if (this.v > 200 && Math.random() < dt * 26) this.flocke(f, 90);
          if (this.ziel && Math.random() < dt * 1.6) f.vz = 420;
        }
        for (const d of this.dinge) {
          if (d.weg || abs(d.x - x) > 62) continue;
          if (d.art === "stern" && abs(f.z + 110 - d.z) < 128) { d.weg = 1; this.n += 1; klang("glitzer"); const p = this.ort(d.x, d.z); stoss(p[0], p[1], GOLD, 8, 260); }
          if (d.art === "mann" && f.z < 120) { d.weg = 1; f.puff = 1; this.ruhe = 0.8; klang("puff"); klang("lach", { laut: 0.3 }); const p = this.ort(d.x, 90); stoss(p[0], p[1], ["#ffffff", "#e3f1fb", "#cfe4f5"], 46, 620, "~wolke", 60); stoss(p[0], p[1], ["#ff8a3e", "#4a3550"], 5, 420, "~schnitz", 24); }
        }
      }
      if (rest < 0 && !this.ziel) {
        this.ziel = 1; klang("fanfare"); R.musik("fest"); R.verdiene(klemm(round(this.n / 3), 2, 14)); stoss(BEIN + 100, 520, [...GOLD, "#ff9ecb", "#9fe6ff"], 90, 800); sprich("piste-gut"); st().merk.pisteGut = 1; R.sichern();
        spaeter(6, () => { if (ST.an === "piste") this.heim(); });
      }
      if (Math.random() < dt * 9) P.wurf({ x: rnd(0, 1900), y: rnd(-200, 500), vx: -this.v * 0.5, vy: rnd(60, 130), form: "~flocke", f: "#ffffff", s: rnd(12, 26), vd: rnd(-2, 2), dauer: 2.4, licht: 0 });
    },
    heim() { R.stube("keller", { von: ST.opt.von, zurueck: 1 }); },
    flocke(f, v) { const x = BEIN + f.ab, y = this.schnee(this.x + f.ab, x); P.wurf({ x: x - 50, y: y - 4, vx: -this.v * 0.6 + rnd(-v, v * 0.4), vy: -rnd(20, v), g: 500, form: "~scheibe", f: wahl(["#ffffff", "#e3f1fb"]), s: rnd(8, 20), dauer: rnd(0.4, 0.8), licht: 0 }); },
    ort(wx, z) { const sx = BEIN + wx - this.x; return [sx, this.schnee(wx, sx) - z]; },
    malen(B) {
      // Himmel, Sonne, Berge, ferner Wald
      for (let i = 0; i < 40; i++) { B.ton(R.mischeFarbe("#79c0ec", "#eef9fe", i / 39)); B.kasten(-2400, i ? 20 + i * 18 : -2400, 6400, i ? 20 : 2440); } B.norm();
      B.bild("z-sonne", 1290, 190, 190, 0.5, 0.5, 1, ST.zeit * 0.1);
      for (let i = -1; i < 7; i++) { const x = ((i * 420 - this.x * 0.05) % 2940 + 2940) % 2940 - 700; B.norm(); B.blitz("#f2f9ff", 0.45); B.bild(i % 2 ? "berg-1" : "berg-2", x, 800, i % 2 ? 520 : 400, 0.5, 1); }
      const huegel = (fak, y0, farbe, a) => { const p = []; for (let sx = -1400; sx <= 3000; sx += 100) p.push(sx, y0 + sx * 0.06 + sin((sx + this.x * fak) / 360) * a + 200); B.norm(); B.ton(farbe); B.band(p, 400); B.kasten(-1400, y0 + 440, 4400, 1600); B.norm(); };
      huegel(0.14, 660, "#d9ecf8", 40);
      for (let i = 0; i < 16; i++) { const x = ((i * 260 - this.x * 0.22) % 3120 + 3120) % 3120 - 700; B.norm(); B.blitz("#eaf5ff", 0.55); B.bild(`tanne-${(i % 4) + 1}`, x, 740 + x * 0.06 + (i % 3) * 22, 170 + (i % 4) * 24, 0.5, 1); }
      huegel(0.22, 720, "#e6f3fc", 26);
      // Bäume und Tiere gleich hinter der Piste
      for (const b of this.baum) { const sx = BEIN + b.x - this.x; if (sx < -900 || sx > 2500) continue; const y = this.schnee(b.x, sx) + b.y; B.norm(); if (b.tier) { B.bild(b.tier, sx, y - abs(sin(ST.zeit * 5 + b.x)) * 20, b.h, 0.5, 1, b.tier === "fuchs" || b.tier === "schaf" ? 1 : -1); } else { B.blitz("#f4faff", 0.34); B.bild(`tanne-${b.t}`, sx, y + 20, b.h, 0.5, 1); } }
      B.norm();
      // Das Ziel: zwei Fahnen, Wimpel und ein Häuschen
      const zx = BEIN + LAENGE - this.x;
      if (zx < 2600) { const y = (q) => this.schnee(LAENGE + q, zx + q); B.blitz("#ffffff", 0.12); B.bild("dorf-5", zx + 520, y(520) + 16, 380, 0.5, 1); B.norm(); for (const q of [-150, 230]) B.bild("fahne", zx + q, y(q) + 12, 420, 0.5, 1); B.bild("i-wimpel", zx + 40, y(0) - 330, 150, 0.5, 0.5); }
      // Der Schnee
      const o = []; for (let sx = -1400; sx <= 3000; sx += 40) o.push(sx, this.schnee(this.x + sx - BEIN, sx));
      B.norm(); B.ton("#fbfeff"); B.band(o.map((v, i) => (i % 2 ? v + 38 : v)), 80); B.ton("#eef7fd"); B.band(o.map((v, i) => (i % 2 ? v + 190 : v)), 260); B.ton("#dfeefa"); B.band(o.map((v, i) => (i % 2 ? v + 420 : v)), 260); B.kasten(-1400, 1180, 4400, 2400); B.norm();
      for (let i = 0; i < 26; i++) { const wx = (i * 197.3 - this.x % 5129.8 + 5129.8) % 5129.8 - 1000, d = 70 + (i * 61) % 320; B.ton("#ffffff", 0.9); B.bild("~funke", wx, this.schnee(this.x + wx - BEIN, wx) + d, 18 + 16 * abs(sin(ST.zeit * 3 + i)), 0.5, 0.5); } B.norm();
      // Spuren
      for (const f of this.f) { const p = []; for (let sx = -1000; sx <= BEIN + f.ab - 30; sx += 40) p.push(sx, this.schnee(this.x + sx - BEIN, sx) + 10); if (p.length > 4) { B.ton("#bcd6ea", 0.8); B.band(p, 6); B.band(p.map((v, i) => (i % 2 ? v + 14 : v)), 6); } } B.norm();
      for (const d of this.dinge) { if (d.weg) continue; const [x, y] = this.ort(d.x, d.z); if (x < -700 || x > 2300) continue; if (d.art === "stern") { schein(B, x, y, 56, "#ffe28a", 0.5); B.ton("#ffb81f"); B.bild("~stern", x, y, 76, 0.5, 0.5, 1, sin(ST.zeit * 3 + d.x) * 0.3); B.ton("#ffe07a"); B.bild("~stern", x, y, 54, 0.5, 0.5, 1, sin(ST.zeit * 3 + d.x) * 0.3); B.norm(); } else B.bild("schneemann", x, y + 12, 210, 0.5, 1, 1, sin(ST.zeit * 2) * 0.05); }
      for (const f of [...this.f].reverse()) this.fahrerin(B, f);
    },
    fahrerin(B, f) {
      const x = BEIN + f.ab, wx = this.x + f.ab, y = this.schnee(wx, x) - f.z, w = (f.z > 4 ? 0.02 : this.neig(wx)) + f.dreh, m = look(f.i).m, zeit = ST.zeit + f.i;
      B.norm(); B.ton("#7fa4c4", 0.3 * klemm(1 - f.z / 400, 0.2, 1)); B.bild("~scheibe", x, y + f.z + 6, 210, 0.5, 0.5, 1, 0, 0.2); B.norm();
      B.merk(); B.mal(1, 0, 0, 1, x, y - 60); B.dreh(w); B.schieb(0, 60);
      if (this.art === "ski") { B.bild("ski", 10, 6, 44, 0.5, 1); R.maedchen(B, m, -6, -14, 0, 0.47, { dir: 1, zeit, tempo: 0, gang: 0, kipp: 0.12 + (f.z ? 0.1 : sin(zeit * 9) * 0.02), quetsch: f.z ? 0 : 0.35 }); } else if (this.art === "bob") { B.merk(); B.gross(1, 0.42); B.bild("bob", 0, 24, 250, 0.5, 1); B.zurueck(); B.norm(); sitzt(B, m, -6, -62, 0.5, -0.06, zeit); } else { B.bild("schlitten", 0, 8, 128, 0.5, 1); sitzt(B, m, -16, -108, 0.5, -0.08, zeit); }
      B.norm(); B.zurueck();
      if (f.puff) { B.ton("#ffffff", min(1, f.puff)); for (let i = 0; i < 6; i++) B.bild("~scheibe", x - 60 + i * 26, y - 120 - (i % 3) * 60, 34, 0.5, 0.5); B.norm(); }
    },
    tipp() {},
    ab(x) { // schon beim Drücken, nicht erst beim Loslassen
      const f = this.f[this.f.length > 1 && x > 800 ? 1 : 0]; // wie draussen: links das eine Kind, rechts das andere
      if (this.ziel) { f.vz = 560; f.z = max(1, f.z); klang("juhu"); return; }
      if (f.z <= 0) { f.vz = 660; f.z = 1; klang("sprung"); } else if (!f.dz && f.z > 40) { f.dz = 9.2; klang("pfiff"); } // in der Luft nochmals: ein Salto
    },
  };
})();
