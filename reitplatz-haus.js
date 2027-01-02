/* =====================================================================
   Reitplatzferien – die grossen Häuser

     stall      der grosse Stall: jedes Einhorn in seiner Box, mit Sattel,
                Zaumzeug und Futterkrippe; Glitzer verstreuen, färben
     basteln    Masken aus Papier: Form, Farbe, Glitzer
     kochen     im Bambushaus am Meer: alles in einen Topf, was man will
     bank       die Einhornbank hütet die Sterne
     palast     im Flirrfeen-Palast ändert eine Fee das Schicksal
     dhaus      ein finsteres Haus von innen: drei Lichtgläser suchen
     thron      der Thronsaal der Schattenkönigin

   Gerechnet wird wie in reitplatz-stuben.js in Bildpunkten des Bildes
   (1600 × 1200).
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const ST = R.ST;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor, round } = Math;
  const { RAUM, SICHT, spaeter, pfeil, schein, stoss, look, hat, nimm } = ST.innen;
  const P = ST.P;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const st = () => R.stand;
  const horn = () => (st().horn ? 1 : 0);
  const blinzelt = (v = 0) => (ST.zeit * 0.5 + v) % 2 < 0.06;
  const beuge = (t) => (t > 0 ? 0.8 * min(1, t * 2) : 0);
  Object.assign(SICHT, { stall: [60, 70, 1490, 1060, 1000], basteln: [60, 60, 1480, 1080, 960], kochen: [100, 90, 1400, 1080, 1080], bank: [70, 70, 1460, 1060, 1180], palast: [100, 70, 1400, 1080, 1160], dhaus: [160, 110, 1280, 1010, 1100], thron: [90, 80, 1420, 1080, 980] });
  /* Bogenflug eines Dings von a nach b; u 0..1 */
  const bogenflug = (a, b, u, hoch = 170) => [misch(a[0], b[0], u), misch(a[1], b[1], u) - sin(u * PI) * hoch];
  const schatten = (B, x, y, b) => { B.norm(); B.ton("#2a1a30", 0.24); B.bild("~scheibe", x, y, b, 0.5, 0.5, 1.5, 0, 0.3); B.norm(); };

  /* ---------------------------------------------------------------- *
   *  Der grosse Stall: Box an Box, seitwärts blättern
   * ---------------------------------------------------------------- */
  const BREIT = 1300; // so breit ist eine Box
  const LIESLI = { fell: "#dfe6ff", mane: ["#8fa6ff", "#ffffff"], licht: "#cfe0ff" };
  const mitte = (i) => 800 + BREIT * i;
  const HOCH = { sattel: 176, zaum: 214, strick: 200 }; // so gross hängt das Geschirr am Haken
  RAUM.stall = {
    auf(opt) {
      // Box an Box: die Einhörner der Kinder, gleich neben Gina Malvinas vier, hinten Liesli
      this.liste = R.KINDER.map((k) => k.id);
      if (R.hatDrei()) this.liste.splice(this.liste.indexOf("regenbogen") + 1, 0, ...Object.keys(R.DREI));
      if (st().merk.liesli) this.liste.push("liesli");
      this.zahl = this.liste.length;
      this.eigen = st().kinder.slice(0, st().zwei ? 2 : 1).map((k) => this.liste.indexOf(k));
      this.i = this.eigen[0]; this.pos = mitte(this.i) - 800;
      // Die Kinder laufen zu Fuss hinein; was sie tragen, schwebt mit
      this.bringt = W.land && W.land.id === "hof" ? A.inDenStall().map((q) => ({ ...q, t: -q.i * 0.8 })) : [];
      this.kinder = this.eigen.map((_, n) => ({ x: mitte(this.i) - 640 - n * 130, y: 1128 + n * 18, zx: mitte(this.i) - 236 - n * 150, zy: 1128 + n * 18, dir: 1, dirS: 1, gang: 0, tempo: 0 }));
      this.funkelt = {}; this.zauber = {}; this.zauberT = 5; this.fuehren = opt.schlafen; this.satteln = opt.satteln; this.streut = false; this.n = 0; this.box = 0; this.friss = {}; this.flug = []; this.gruss = {}; this.weiter = false;
      SICHT.stall[0] = 60 + this.pos;
      if (opt.schlafen) { ST.nacht = ST.nachtZiel = 0.35; R.sprich("schlaf-2", "schlaf-3"); } else if (opt.satteln) {
        ST.nacht = ST.nachtZiel = 0.42; const k = this.kind(), g = (st().geschirr[k] = st().geschirr[k] || {}); g.sattel = g.zaum = 0; R.sprich("sattel-1");
      } else {
        this.leiste("mane");
        const s = []; if (!st().merk.stall) { st().merk.stall = 1; s.push("stall-1"); } if (!this.bringt.length && !st().merk.stallStrick) { st().merk.stallStrick = 1; s.push("stall-strick"); }
        if (s.length) R.sprich(...s);
      }
    },
    kind(i = this.i) { const id = this.liste[i]; return R.KIND[id] ? id : null; },
    aus(i) { const k = this.kind(i); if (!k) return R.DREI[this.liste[i]] || LIESLI; const a = W.aussehen({ kind: k, K: R.KIND[k] }), h = W.helden[this.eigen.indexOf(i)]; if (a.strick) a.strick = h && h.strick ? 2 : 1; return a; },
    // Die Kinder laufen zu einer Stelle; zu zweit nebeneinander
    lauf(x, y = 1128) { this.kinder.forEach((m, n) => { m.zx = x - n * 150; m.zy = klemm(y + n * 18, 1100, 1160); }); },
    geh(v) { if (this.fuehren || this.satteln) return; const n = klemm(this.i + v, 0, this.zahl - 1); if (n === this.i) { klang("ab"); return; } this.i = n; klang("seite"); this.leiste(this.art || "mane"); this.lauf(mitte(n) - 236); this.zauberT = 2.2; const k = this.liste[n]; if (!this.gruss[n]) { this.gruss[n] = 1; spaeter(0.5, () => { if (this.i === n) { klang("wieher"); R.sprich(`box-${k}`); } }); } },
    leiste(art) {
      this.art = art;
      const id = this.kind();
      if (!id) { R.leisteZu(); return; }
      const l = (st().looks[id] = st().looks[id] || {}), jetzt = this.aus(this.i), k = R.KIND[id];
      const gleich = (a, b) => String(a) === String(b);
      const bunt = (m) => (m[0] === "regenbogen" ? R.BOGEN.map((f) => f[0]) : m);
      const e = art === "mane" ? R.MAEHNEN.map((m, n) => ({ id: n, farben: bunt(m), preis: gleich(m, k.mane) || hat(`mane-${m}`) ? 0 : m[0] === "regenbogen" ? 12 : 4, an: gleich(m, jetzt.mane) })) : R.FELLE.map((f, n) => ({ id: n, farben: [f], preis: f === k.fell || hat(`fell-${f}`) ? 0 : 4, an: jetzt.fell === f }));
      R.leiste(e, (x) => {
        const p = e[x.id].preis;
        if (art === "mane") { if (!nimm(`mane-${R.MAEHNEN[x.id]}`, p)) return; l.mane = R.MAEHNEN[x.id]; } else { if (!nimm(`fell-${R.FELLE[x.id]}`, p)) return; l.fell = R.FELLE[x.id]; }
        klang("kleid"); stoss(mitte(this.i) + 20, 720, GOLD, 26, 420); R.sichern(); this.leiste(art);
      }, { reiter: [{ id: "mane", farben: bunt(jetzt.mane), an: art === "mane" }, { id: "fell", farben: [jetzt.fell], an: art === "fell" }], wechsel: (r) => { klang("tipp"); this.leiste(r); } });
    },
    tick(dt) {
      this.box = max(0, this.box - dt * 2);
      for (const l of [this.friss, this.funkelt, this.zauber]) for (const i in l) l[i] = max(0, l[i] - dt);
      for (const m of this.kinder) {
        const dx = m.zx - m.x, dy = m.zy - m.y, d = hypot(dx, dy);
        if (d > 8) { const v = min(d, (d > 700 ? 1150 : 470) * dt); m.x += (dx / d) * v; m.y += (dy / d) * v; m.tempo = 0.8; m.gang += dt * 11; if (abs(dx) > 8) m.dir = dx > 0 ? 1 : -1; } else { m.tempo = 0; const n = this.kinder.indexOf(m), h = W.helden[n]; if (h && h.strick) m.dir = mitte(this.eigen[n]) + 222 > m.x ? 1 : -1; }
        m.dirS = misch(m.dirS, m.dir, 1 - Math.exp(-dt * 12));
      }
      for (const i in this.funkelt) if (this.funkelt[i] > 0 && Math.random() < dt * 30) P.wurf({ x: mitte(+i) + rnd(-230, 240), y: rnd(470, 960), vx: rnd(-20, 20), vy: rnd(-70, -10), form: wahl(["~stern", "~funke", "~scheibe"]), f: wahl(wahl(R.BOGEN)), s: rnd(18, 40), dauer: 1.1, licht: 0.5 });
      for (const q of this.bringt) { q.t += dt; if (q.t > 1.7 && !q.los) { q.los = 1; this.hinein(this.eigen[0], q.art, this.trage(q)); } }
      this.bringt = this.bringt.filter((q) => !q.los);
      // Malvinas vier zaubern auch in der Box
      if (R.DREI[this.liste[this.i]] && (this.zauberT -= dt) < 0) { this.zauberT = rnd(6, 9); this.zaubere(this.i); }
      this.pos = misch(this.pos, mitte(this.i) - 800, 1 - Math.exp(-dt * 6));
      SICHT.stall[0] = 60 + this.pos;
      for (const f of this.flug) { f.t += dt * f.v; if (f.t >= 1 && !f.da) { f.da = 1; f.dann(); } }
      this.flug = this.flug.filter((f) => !f.da);
      if (this.fuehren && this.n > 34 && !this.weiter) { this.weiter = true; klang("sieg"); R.sprich("schlaf-4"); spaeter(4.6, () => { if (ST.an === "stall") R.stube("zimmer", { schlafen: 1 }); }); }
    },
    trage(q) { const m = this.kinder[q.i] || this.kinder[0]; return [m.x + 120 * m.dirS, m.y - 330 + sin(ST.zeit * 3) * 10]; },
    // Ein Ding fliegt in die Krippe
    hinein(i, art, von) {
      const [kx, ky] = this.haken(i, "krippe");
      klang("spirale");
      this.flug.push({ a: von, b: [kx, ky - 70], t: 0, v: 1.2, hoch: 150, spirale: 1, bild: art, h: art === "glitzersack" ? 130 : 96, dann: () => {
        A.krippeRein(art); R.verdiene(2);
        if (art === "glitzersack") { klang("funkeln"); this.glitzern(kx, ky - 90, 60); if (!st().merk.futterglitzer) { st().merk.futterglitzer = 1; R.sprich("glitzer-krippe"); } } else { klang("auf"); stoss(kx, ky - 70, ["#f2872e", "#7fc24a", "#e8504f"], 16, 240, "~schnitz", 20); if (!st().merk.krippeStall) { st().merk.krippeStall = 1; R.sprich("krippe-stall"); } }
      } });
    },
    glitzern(x, y, n) { for (let k = 0; k < n; k++) P.wurf({ x: x + rnd(-90, 90), y: y + rnd(-30, 30), vx: rnd(-160, 160), vy: rnd(-330, -60), g: 420, form: wahl(["~stern", "~scheibe", "~funke"]), f: wahl(wahl(R.BOGEN)), s: rnd(12, 28), vd: 3, dauer: rnd(0.7, 1.4), licht: 0.3 }); },
    // Eine Schaufel Futterglitzer aus dem Sack in die Krippe
    schaufeln() {
      const i = this.i, [kx, ky] = this.haken(i, "krippe"), [sx, sy] = this.haken(i, "sack");
      if (this.flug.some((f) => f.schaufel)) return;
      st().merk.sack = 1; klang("wurf"); this.glitzern(sx, sy - 90, 14);
      this.flug.push({ a: [sx, sy - 110], b: [kx + 60, ky - 150], t: 0, v: 1.5, hoch: 90, schaufel: 1, bild: "schaufel", h: 150, dann: () => { if (A.krippenGlitzer() < 6) A.krippeRein("glitzersack"); klang("funkeln"); this.glitzern(kx, ky - 110, 50); if (!st().merk.futterglitzer) { st().merk.futterglitzer = 1; R.sprich("glitzer-krippe"); } } });
    },
    zaubere(i) {
      const id = this.liste[i]; if (this.zauber[i] > 0) return;
      this.zauber[i] = id === "carla" ? 4 : 3; this.zauberVon = ST.zeit; klang(id === "elio" || id === "emiliana" ? "verwandlung" : "wandel");
      stoss(mitte(i) + 20, 700, R.DREI[id].farben, 40, 420, id === "elio" ? "~scheibe" : "~funke", 26);
      if (id === "elio") spaeter(2.1, () => { klang("funkeln"); stoss(mitte(i) + 20, 700, R.DREI.elio.farben, 40, 420, "~scheibe", 26); });
      if (id === "emiliana") spaeter(2.25, () => { klang("wieher"); stoss(mitte(i) + 20, 760, R.DREI.emiliana.farben, 50, 520, "~stern", 34); });
    },
    // Der Knopf mit dem Horn: Führstrick anlegen und in die Hand nehmen
    strickTipp(n) {
      const h = W.helden[n], i = this.eigen[n]; if (!h) return;
      if (this.i !== i) { this.i = i; this.leiste(this.art || "mane"); }
      const id = this.kind(i), g = (st().geschirr[id] = st().geschirr[id] || {});
      if (this.flug.some((f) => f.was === "strick" && !f.da)) return;
      if (!g.strick) { this.anlegen("strick", () => this.strickTipp(n)); return; }
      h.strick = !h.strick; klang(h.strick ? "kleid" : "ab"); R.hudNeu();
      if (!h.strick) return;
      const m = this.kinder[n]; m.zx = mitte(i) + 330 - n * 30; m.zy = 1140; stoss(mitte(i) + 222, 666, ["#ff9ecb", "#fff0dc"], 14, 220);
      if (!st().merk.strickStall) { st().merk.strickStall = 1; R.sprich("strick-stall"); }
    },
    // Wo Sattel, Zaumzeug, Führstrick, Krippe und der Sack mit Futterglitzer hängen und stehen
    haken: (i, was) => (was === "strick" ? [mitte(i) - 330, 610] : was === "sack" ? [mitte(i) + 590, 1120] : was === "sattel" ? [mitte(i) - 500, 640] : was === "zaum" ? [mitte(i) + 512, 600] : [mitte(i) + 400, 1010]),
    malen(B) {
      const g = ST.sicht, von = (0 - g.x) / g.f, bis = (B.breit - g.x) / g.f;
      for (let i = floor((von - 195) / BREIT); i <= floor((bis - 195) / BREIT); i++) B.teil("#stube", 195 + BREIT * i, 0, BREIT + 1, 1200, 0, 1, -1, 2);
      for (let i = 0; i < this.zahl; i++) if (mitte(i) + 900 > von && mitte(i) - 900 < bis) this.maleBox(B, i);
      // verstreuter Glitzer bleibt als Schmuck
      const G = st().stall, ab = mitte(this.eigen[0]) - 800;
      for (let i = 0; i < G.length; i += 3) { const f = R.BOGEN[G[i + 2] % 7][floor(G[i + 2] / 7) % 2]; const s = 0.75 + 0.35 * sin(ST.zeit * 2.4 + i); B.ton(f); B.bild(G[i + 2] % 3 ? "~stern" : "~funke", ab + G[i], G[i + 1], 26 * s, 0.5, 0.5, 1, i); if (s > 1.02) { B.ton("#ffffff", 0.6, 1); B.bild("~funke", ab + G[i], G[i + 1], 40 * (s - 0.7), 0.5, 0.5); } }
      B.norm();
      for (const f of this.flug) { const [x, y] = bogenflug(f.a, f.b, f.t, f.hoch); if (f.spirale) for (let k = 0; k < 7; k++) { const w = ST.zeit * 9 + k * 0.9; B.ton(wahl(this.licht()), 0.9, 1); B.bild("~funke", x + cos(w) * (18 + k * 7), y + sin(w) * (12 + k * 4), 26, 0.5, 0.5); } B.norm(); B.bild(f.bild, x, y, f.h, 0.5, 0.5, 1, f.dreh ? f.t * f.dreh : 0); }
      // Die Kinder zu Fuss, der Führstrick in der Hand und was sie mitbringen
      for (const m of [...this.kinder].sort((a, b) => a.y - b.y)) {
        const n = this.kinder.indexOf(m), h = W.helden[n];
        schatten(B, m.x + 10, m.y, 170);
        R.maedchen(B, look(n).m, m.x, m.y, 0, 0.52, { dir: m.dirS, gang: m.gang, tempo: m.tempo, zeit: ST.zeit + n * 2 });
        if (h && h.strick && abs(mitte(this.eigen[n]) - m.x) < 620) {
          const x1 = m.x + m.dirS * 62, y1 = m.y - 148, x2 = mitte(this.eigen[n]) + 222, y2 = 672, pt = [], tief = klemm(90 - hypot(x2 - x1, y2 - y1) * 0.12, 12, 70);
          for (let i = 0; i <= 12; i++) { const u = i / 12; pt.push(misch(x1, x2, u), misch(y1, y2, u) + sin(u * PI) * tief); }
          B.norm(); R.strick(B, pt, 15);
        }
      }
      for (const q of this.bringt) { const [x, y] = this.trage(q); for (let k = 0; k < 6; k++) { const w = ST.zeit * 7 + k; B.ton(wahl(this.licht()), 0.8, 1); B.bild("~funke", x + cos(w) * 66, y + sin(w) * 46, 26, 0.5, 0.5); } B.norm(); B.bild(q.art, x, y, q.art === "glitzersack" ? 130 : 104, 0.5, 0.5); }
      // Blättern: Pfeile am Rand
      if (!this.fuehren && !this.satteln && this.zahl > 1) { const wipp = abs(sin(ST.zeit * 3)) * 12; const rand = min(110, (bis - von) * 0.09); if (this.i > 0) this.pfeilRand(B, max(von, 0) + rand - wipp, PI / 2); if (this.i < this.zahl - 1) this.pfeilRand(B, bis - rand + wipp, -PI / 2); }
    },
    licht() { const k = this.kind(), d = R.DREI[this.liste[this.i]]; return k ? R.KIND[k].farben : d ? d.farben : ["#cfe0ff", "#ffffff"]; },
    pfeilRand(B, x, w) { B.norm(); B.ton("#4a2f55", 0.35); B.bild("~scheibe", x + 4, 655, 132, 0.5, 0.5); B.ton("#fff6dc"); B.bild("~scheibe", x, 648, 124, 0.5, 0.5); B.ton("#f0a52e"); B.bild("~pfeil", x, 648, 84, 0.5, 0.5, 1, w); B.norm(); },
    maleBox(B, i) {
      const X = mitte(i), id = this.kind(i), g = (id && st().geschirr[id]) || {}, name = this.liste[i], D = R.DREI[name], magie = this.zauber[i] || 0;
      const eigen = this.eigen.includes(i), mued = this.fuehren || (ST.nacht > 0.2 && !eigen) ? 1 : 0;
      // Schild mit dem Zeichen der Magie
      B.norm();
      if (id || D) B.bild(id ? R.KIND[id].zeichen : D.zeichen, X, 262, 128 + (magie > 0 ? 14 * abs(sin(ST.zeit * 6)) : 0), 0.5, 0.5, 1, sin(ST.zeit + i) * 0.04); else { B.ton("#f0c95a"); B.bild("~scheibe", X, 262, 120, 0.5, 0.5); B.ton("#e7d3b2"); B.bild("~scheibe", X + 24, 250, 104, 0.5, 0.5); B.norm(); }
      // Haken mit Sattel, Zaumzeug und Führstrick
      if (id) for (const was of ["sattel", "zaum", "strick"]) {
        const [x, y] = this.haken(i, was);
        B.ton("#6b4426"); B.bild("~scheibe", x, y - 70, 30, 0.5, 0.5); B.ton("#a9744a"); B.bild("~scheibe", x - 2, y - 73, 22, 0.5, 0.5); B.norm();
        if (g[was] || this.flug.some((f) => f.was === was && f.i === i)) continue;
        B.bild(was, x, y, HOCH[was], 0.5, 0.5, 1, sin(ST.zeit * 1.3 + i) * 0.03);
        if (this.satteln && was !== "strick" && eigen && i === this.i) pfeil(B, x, y - 120, 100);
      }
      schatten(B, X + 20, 1006, 420);
      const f = this.friss[i] || 0;
      // Schneewittli wird unsichtbar, Elio zerfällt in Punkte
      const klar = magie > 0 && name === "schneewittli" ? klemm(abs(magie - 1.5) * 2.2 - 0.9, 0.07, 1) : magie > 0 && name === "elio" ? klemm(abs(magie - 1.5) * 3.4 - 3.2, 0, 1) : magie > 0.75 && magie < 2.4 && name === "emiliana" ? 0 : 1;
      if (klar < 1) B.deck(klar);
      // Emiliana springt durch einen Glitzerring: unten hinein, von oben wieder heraus
      if (magie > 0 && name === "emiliana") { const u = klemm(magie * 3, 0, 1) * klemm((3 - magie) * 3, 0, 1); for (const [k, f] of D.farben.entries()) { B.ton(f, 0.9 * u); B.bild("~ring", X, 1006, (560 - k * 74 + sin(ST.zeit * 6 + k) * 14) * u, 0.5, 0.5, 1, 0, 0.3); } for (let k = 0; k < 12; k++) { const w = ST.zeit * 3 + k * 0.52; B.ton(k % 2 ? "#ffffff" : "#ffd23e", u); B.bild("~stern", X + cos(w) * 290 * u, 1006 + sin(w) * 84 * u - abs(sin(ST.zeit * 4 + k)) * 60, 40, 0.5, 0.5, 1, w); } B.norm(); }
      R.einhorn(B, this.aus(i), X, 1006, name === "emiliana" && magie > 0 && magie <= 0.75 ? sin(magie / 0.75 * PI) * 90 : 0, 0.62, { dir: 1, horn: horn(), fluegel: horn(), zeit: ST.zeit + i * 1.7, blinzel: (ST.zeit * 0.5 + i * 0.3) % 2 < (mued ? 1.2 : 0.06), beuge: f > 0 ? beuge(f) : magie > 0 && name === "carla" ? 0.75 : mued * 0.25, hornlicht: ST.nacht });
      if (klar < 1) B.deck(1);
      if (magie > 0 && name === "elio") { const u = sin(klemm((3 - magie) / 3, 0, 1) * PI); R.UMRISS.forEach(([x, y, q], k) => { const w = k * 2.4 + ST.zeit * 2.6; B.ton(k % 3 ? [D.fell, D.mane[0], D.mane[1], "#ffd23e"][q] : D.farben[k % 6], min(1, u * 3)); B.bild("~scheibe", X + (x - 480) * 0.62 + cos(w) * u * (60 + (k % 7) * 34), 1006 + (y - 950) * 0.62 + sin(w * 1.3) * u * (40 + (k % 5) * 30), 16 + (k % 4) * 5, 0.5, 0.5); }); B.norm(); }
      if (magie > 0 && name === "carla") { const n = floor((4 - magie) * 6); for (let k = 0; k < min(n, 15); k++) { B.ton(D.farben[k % 3], min(1, magie)); B.bild("~huf", X + 250 - k * 50, 1050 + (k % 2) * 34, 40, 0.5, 0.5, 1, -PI / 2); } B.norm(); }
      if (mued) for (let k = 0; k < 2; k++) { const u = (ST.zeit * 0.4 + k / 2 + i * 0.3) % 1; R.zeichenZ(B, X + 250 + u * 50, 440 - u * 110, 26 + u * 20, 1 - u); }
      // Krippe mit Rüebli und Äpfeln
      const [kx, ky] = this.haken(i, "krippe");
      B.norm(); B.bild("krippe", kx, ky + 88, 210, 0.5, 1);
      const drin = A.krippe(), gl = A.krippenGlitzer();
      if (gl) { B.bild("glitzerhaufen", kx, ky - 34, 78 + min(4, gl) * 14, 0.5, 1); if (Math.random() < 0.1) P.wurf({ x: kx + rnd(-90, 90), y: ky - 80, vy: -70, form: "~stern", f: wahl(wahl(R.BOGEN)), s: rnd(12, 24), dauer: 1.1 }); }
      drin.filter((a) => a !== "glitzersack").slice(-5).forEach((a, k) => B.bild(a, kx - 74 + k * 36, ky - 72 + (k % 2) * 12, a === "ballen" || a === "fass" ? 84 : 66, 0.5, 0.5, 1, 0.5 - k * 0.24));
      // Der Sack mit Futterglitzer wird nie leer
      const [sx, sy] = this.haken(i, "sack");
      if (!this.satteln) { schatten(B, sx, sy, 130); B.bild("glitzersack", sx, sy, 176, 0.5, 1, 1, sin(ST.zeit * 1.2 + i) * 0.02); if (!st().merk.sack && !this.fuehren && i === this.i && !this.bringt.length) pfeil(B, sx, sy - 190, 90); }
      if (eigen && (!st().boxLeer || this.streut || this.fuehren)) this.kiste(B, X);
      else if (eigen) { B.norm(); B.bild("z-kiste", X - 470, 1100, 210, 0.5, 0.95); }
    },
    kiste(B, X) {
      const x = X - 470;
      B.norm(); B.bild("z-kiste", x, 1100 + sin(this.box * 20) * 8 * this.box, 230, 0.5, 0.95, 1, 0, 1 - this.box * 0.1);
      if (!st().boxLeer || this.streut) { schein(B, x, 980, 130, "#ffe28a", 0.5 + 0.2 * sin(ST.zeit * 4)); if (Math.random() < 0.2) P.wurf({ x: x + rnd(-90, 90), y: 970, vy: -120, f: wahl(GOLD), s: rnd(14, 28), dauer: 1 }); }
      if (this.fuehren && !this.streut) pfeil(B, x, 860, 110);
      if (this.fuehren && this.streut && this.n < 6) { const u = (ST.zeit * 0.5) % 1; B.norm(); B.bild("~hand", X - 80 + sin(u * 6.28) * 260, 420 + cos(u * 12.5) * 50, 130, 0.5, 0.1); }
    },
    nacht(B) { const X = mitte(this.i); for (const [x, y, r, s] of [[0, 440, 380, 0.4], [-622, 420, 230, 0.5], [678, 420, 230, 0.5]]) schein(B, X + x, y, r, "#ffc877", s); },
    streue(x, y) {
      const G = st().stall, f = floor(Math.random() * 14), ab = mitte(this.eigen[0]) - 800;
      for (let i = 0; i < 2; i++) { const a = klemm(x - ab + rnd(-46, 46), 190, 1420), b = klemm(y + rnd(-34, 34), 150, 1090); G.push(round(a), round(b), (f + i * 3) % 14); }
      while (G.length > 420) G.splice(0, 3);
      this.n += 1; stoss(x, y, wahl(R.BOGEN), 4, 160, "~funke", 26); if (this.n % 3 === 0) klang("glitzer", { laut: 0.35 });
    },
    aufKiste(x, y) { return this.eigen.includes(this.i) && hypot(x - (mitte(this.i) - 470), y - 1010) < 150; },
    ab(x, y) {
      this.gewischt = false;
      if (this.satteln || !this.aufKiste(x, y)) return;
      const a = mitte(this.i) - 470;
      this.streut = true; this.box = 1; klang("schatz"); stoss(a, 950, GOLD, 30, 420); if (!st().boxLeer) { st().boxLeer = true; R.verdiene(5); } this.lx = -9999;
    },
    zieh(x, y, g) {
      if (this.streut) { if (hypot(x - this.lx, y - (this.ly || 0)) > 34) { this.lx = x; this.ly = y; this.streue(x, y); } return; }
      if (!g || this.gewischt || abs(x - g.x) < 130) return;
      this.gewischt = true; this.geh(x < g.x ? 1 : -1);
    },
    anlegen(was, dann) {
      const i = this.i, id = this.kind(i); if (!id || (this.satteln && was === "strick")) return;
      const g = (st().geschirr[id] = st().geschirr[id] || {}), a = this.haken(i, was), auf = was === "sattel" ? [mitte(i) - 20, 660] : was === "strick" ? [mitte(i) + 200, 640] : [mitte(i) + 220, 520];
      if (this.flug.some((f) => f.was === was)) return;
      const an = !g[was];
      if (!an) { if (this.satteln) return; g[was] = 0; if (was === "strick") { const h = W.helden[this.eigen.indexOf(i)]; if (h) h.strick = false; R.hudNeu(); } }
      klang(an ? "auf" : "ab");
      this.flug.push({ a: an ? a : auf, b: an ? auf : a, t: 0, v: 1.7, hoch: 170, bild: was, h: HOCH[was], was, i, dann: () => {
        if (an) { g[was] = 1; klang("kleid"); stoss(auf[0], auf[1], GOLD, 22, 320); }
        R.sichern();
        if (!an) return;
        if (dann) dann();
        if (was === "strick") { klang("wieher"); return; }
        if (g.sattel && g.zaum) {
          klang("wieher"); stoss(mitte(i), 640, R.KIND[id].farben, 40, 460);
          if (this.satteln && !this.weiter) { this.weiter = true; st().kinder.slice(0, 2).forEach((k) => { st().geschirr[k] = { ...st().geschirr[k], sattel: 1, zaum: 1 }; }); R.sprich("sattel-3"); spaeter(2.6, () => { if (ST.an === "stall") R.raus("gesattelt"); }); } else if (!st().merk.sattel) { st().merk.sattel = 1; R.sprich("sattel-3"); }
        } else if (this.satteln) R.sprich(g.sattel ? "sattel-2" : "sattel-1");
      } });
    },
    fuettern() {
      const i = this.i, [kx, ky] = this.haken(i, "krippe");
      if (this.flug.some((f) => f.spirale)) return;
      const art = A.krippe()[A.krippe().length - 1];
      if (!art) { klang("stumpf"); R.sprich("futter-leer"); return; }
      const glitzer = art === "glitzersack";
      klang("spirale");
      this.flug.push({ a: [kx, ky - 80], b: [mitte(i) + 262, 640], t: 0, v: 0.95, hoch: 130, spirale: 1, bild: glitzer ? "glitzerhaufen" : art, h: glitzer ? 74 : 92, dreh: glitzer ? 0 : 6.28, dann: () => {
        A.krippeRaus(); this.friss[i] = 1.4; klang("mampf");
        if (glitzer) { klang("funkeln"); this.funkelt[i] = 30; this.glitzern(mitte(i) + 250, 640, 40); } else stoss(mitte(i) + 270, 660, ["#f2872e", "#7fc24a", "#e8504f"], 16, 260, "~schnitz", 20);
        for (let k = 0; k < 5; k++) P.wurf({ x: mitte(i) + 180 + rnd(-60, 60), y: 560, vx: rnd(-40, 40), vy: -120, form: "~herz", f: "#ff7fa8", s: rnd(24, 44), dauer: 1.2, licht: 0 });
        const h = W.helden[this.eigen.indexOf(i)] || A.alltag.drei[this.liste[i]];
        if (h) A.frisst(h, art);
        if (glitzer) { if (!st().merk.frissGlitzer || Math.random() < 0.3) { st().merk.frissGlitzer = 1; R.sprich("glitzer-friss"); } } else if (this.eigen.includes(i)) R.sprich("futter-2"); R.sichern();
      } });
    },
    tipp(x, y) {
      if (this.aufKiste(x, y) && !this.satteln) return;
      const X = mitte(this.i), nah = (was, r) => { const [a, b] = this.haken(this.i, was); return hypot(x - a, y - b) < r; };
      const g = ST.sicht, von = (0 - g.x) / g.f, bis = (R.B.breit - g.x) / g.f, rand = min(110, (bis - von) * 0.09);
      if (!this.fuehren && !this.satteln && abs(y - 648) < 130) { if (this.i > 0 && x < max(von, 0) + rand + 74) { this.geh(-1); return; } if (this.i < this.zahl - 1 && x > bis - rand - 74) { this.geh(1); return; } }
      if (x < X - 650) { this.geh(-1); return; } if (x > X + 650) { this.geh(1); return; }
      if (nah("sattel", 130)) { this.anlegen("sattel"); return; }
      if (nah("zaum", 130)) { this.anlegen("zaum"); return; }
      if (nah("strick", 110)) { this.anlegen("strick"); return; }
      if (!this.satteln && hypot(x - this.haken(this.i, "sack")[0], y - this.haken(this.i, "sack")[1] + 90) < 105) { this.schaufeln(); return; }
      if (!this.fuehren && nah("krippe", 150)) { this.fuettern(); return; }
      if (this.streut) { this.streue(x, y); if (!this.fuehren) this.lauf(x, y); return; }
      if (abs(x - X) < 280 && y > 400 && y < 1040) { if (R.DREI[this.liste[this.i]]) { this.zaubere(this.i); return; } const id = this.kind(), gs = (id && st().geschirr[id]) || {}; if (!this.satteln && gs.sattel && abs(x - X + 20) < 110 && y > 560 && y < 760) { this.anlegen("sattel"); return; } if (!this.satteln && gs.zaum && x > X + 150 && y < 640) { this.anlegen("zaum"); return; } klang("wieher"); for (let i = 0; i < 5; i++) P.wurf({ x: X + 180 + rnd(-60, 60), y: 560, vx: rnd(-40, 40), vy: -120, form: "~herz", f: "#ff7fa8", s: rnd(24, 44), dauer: 1.2, licht: 0 }); return; }
      if (y > 1020) this.lauf(x, y); // auf den Boden getippt: dorthin laufen
    },
    zu() { R.sichern(); },
  };

  /* ---------------------------------------------------------------- *
   *  Bastelhaus: Masken
   * ---------------------------------------------------------------- */
  const MFARBEN = ["#ffffff", "#ff8fc4", "#e8504f", "#ff9a3e", "#ffd23e", "#7ccf6a", "#38c8c0", "#5ab0e8", "#8a63d8", "#5a4a6a", "regenbogen"];
  RAUM.basteln = {
    auf() { this.m = { nr: 2, f: "regenbogen", stern: 0 }; this.pop = 0; this.fertig = 0; this.leiste("form"); if (!st().merk.basteln) { st().merk.basteln = 1; R.sprich("bastel-1", "bastel-2"); } else R.sprich("bastel-1"); },
    leiste(art) {
      this.art = art;
      const bunt = R.BOGEN.map((f) => f[0]);
      const e = art === "form" ? R.MASKEN.map((n) => ({ id: n, bild: `maske-${n}`, an: this.m.nr === n })) : MFARBEN.map((f) => ({ id: f, farben: f === "regenbogen" ? bunt : [f], an: this.m.f === f }));
      R.leiste(e, (x) => { if (this.fertig) return; if (art === "form") this.m.nr = x.id; else this.m.f = x.id; this.pop = 1; klang(art === "form" ? "seite" : "farbe"); stoss(800, 596, GOLD, 10, 300); this.leiste(art); }, {
        reiter: [{ id: "form", bild: `maske-${this.m.nr}`, an: art === "form" }, { id: "farbe", farben: this.m.f === "regenbogen" ? bunt : [this.m.f], an: art === "farbe" }, { id: "stern", bild: "~stern", an: this.m.stern }],
        wechsel: (r) => { if (this.fertig) return; if (r === "stern") { this.glitzer(); return; } klang("tipp"); this.leiste(r); }, fertig: () => this.machen(),
        wer: st().zwei ? [0, 1].map((n) => ({ id: n, el: R.kopfBild({ ...look(n).m, krone: 0 }, 110), an: n === ST.wer })) : null, werWechsel: (n) => { ST.wer = n; this.leiste(art); },
      });
    },
    glitzer() { this.m.stern = this.m.stern ? 0 : 1; this.pop = 1; klang(this.m.stern ? "funkeln" : "ab"); if (this.m.stern) stoss(800, 596, GOLD, 50, 460); this.leiste(this.art); },
    machen() {
      if (this.fertig) return;
      const m = { ...this.m }, l = st().masken;
      if (!l.some((q) => q.nr === m.nr && q.f === m.f && Boolean(q.stern) === Boolean(m.stern))) { l.push(m); if (l.length > 16) l.shift(); }
      this.fertig = 0.01; R.leisteZu(); klang("verwandlung"); R.sichern();
      spaeter(1.1, () => { st().look[ST.wer].maske = { ...m, an: 1 }; R.sichern(); klang("juhu"); stoss(430, 760, GOLD, 40, 480); R.sprich("bastel-4"); });
      spaeter(4.6, () => { this.fertig = 0; this.leiste(this.art); });
    },
    tick(dt) { this.pop = max(0, this.pop - dt * 3); if (this.fertig) this.fertig += dt; },
    malen(B) {
      const u = this.fertig ? klemm((this.fertig - 0.2) / 0.9, 0, 1) : 0;
      const x = misch(800, 440, u), y = misch(596, 800, u) - sin(u * PI) * 180, b = misch(400, 130, u) * (1 + 0.12 * sin(this.pop * PI));
      const huepf = this.fertig > 1.1 ? abs(sin(ST.zeit * 7)) * 60 : 0;
      const zeig = (i, a, c, s, h) => { schatten(B, a, c, 190); R.maedchen(B, look(i).m, a, c, h, s, { dir: a > 800 ? -1 : 1, zeit: ST.zeit + i * 2 }); };
      zeig(ST.wer, 430, 1110, 0.62, huepf); if (st().zwei) zeig(1 - ST.wer, 1190, 1110, 0.58, 0);
      if (u < 1) { if (!this.fertig) { B.ton("#6b5a7a", 0.22); B.bild("~scheibe", 806, 610, b * 0.9, 0.5, 0.5, 1.2, 0, 0.7); } B.norm(); R.maske(B, this.m, x, y, b, sin(ST.zeit * 1.4) * 0.03); }
    },
    tipp(x, y) { if (!this.fertig && hypot(x - 800, y - 596) < 250) this.glitzer(); else if (y > 700) { klang("juhu"); stoss(x, y, GOLD, 10, 240); } },
  };

  /* ---------------------------------------------------------------- *
   *  Kochen im Bambushaus: alles in den Topf, was man will
   * ---------------------------------------------------------------- */
  const ZUTAT = { "e-rueebli": ["#f2872e", 0], "e-apfel": ["#d8433f", 1], "e-fisch": ["#7fb0d0", 0], "e-kaese": ["#f6cf4a", 0], "e-erdbeer": ["#e23a52", 1], "e-banane": ["#f8dc4a", 1], "e-pilz": ["#c9523f", 0], "e-spaghetti": ["#f0dc9a", 0], "e-schoggi": ["#6b3f2a", 1], "e-socke": ["#8a63d8", 0], "e-broccoli": ["#5aa648", 0], "e-glace": ["#ffb3d1", 1] };
  const REGAL = [[232, 640], [232, 772], [232, 906], [392, 632], [392, 752], [392, 872], [1210, 632], [1210, 752], [1210, 872], [1372, 640], [1372, 772], [1372, 906]];
  const TOPF = [797, 700];
  RAUM.kochen = {
    auf() { this.drin = []; this.flug = []; this.koch = 0; this.ess = 0; this.farbe = "#cfe9f2"; this.hin = 0; this.wirk = null; R.sprich("koch-1"); },
    tick(dt) {
      for (const f of this.flug) { f.t += dt * 1.9; if (f.t >= 1 && !f.da) { f.da = 1; this.drin.push(f.id); klang("platsch"); stoss(TOPF[0], TOPF[1] - 10, [ZUTAT[f.id][0], "#ffffff", this.farbe], 16, 300, "~tropfen", 24); this.farbe = "#" + R.mischeFarbe(this.farbe, ZUTAT[f.id][0], 1 / (this.drin.length + 0.4)).map((v) => v.toString(16).padStart(2, "0")).join(""); if (this.drin.length === 3 && !this.koch) R.sprich("koch-2"); } }
      this.flug = this.flug.filter((f) => !f.da);
      if (this.koch > 0) {
        this.koch += dt;
        if (Math.random() < dt * 26) P.wurf({ x: TOPF[0] + rnd(-130, 130), y: TOPF[1] - 10, vy: rnd(-190, -80), form: "~wolke", f: wahl(["#ffffff", this.farbe]), s: rnd(26, 50), sEnd: 90, dauer: 1.4, licht: 0, a: 0.6 });
        if (floor(this.koch * 2) !== floor((this.koch - dt) * 2)) klang("blubber");
        if (this.koch > 3.2) { this.koch = 0; this.ess = 0.01; klang("gong"); }
      }
      this.hin = misch(this.hin, this.ess ? 1 : 0, 1 - Math.exp(-dt * 4));
      if (this.ess) {
        const v = this.ess; this.ess += dt;
        const ab = (t) => v < t && this.ess >= t;
        if (ab(0.9) || ab(1.5)) { klang("mampf"); stoss(TOPF[0] + (v < 1.2 ? -200 : 220), 700, [this.farbe, "#ffffff"], 10, 200, "~tropfen", 20); }
        if (ab(2.1)) this.schmeckt();
        if (this.ess > 9) { this.ess = 0; this.wirk = null; this.drin = []; this.farbe = "#cfe9f2"; }
      }
      const w = this.wirk; if (w) { w.t += dt; if (Math.random() < dt * w.dicht) P.wurf({ x: rnd(380, 1260), y: rnd(420, 900), vx: rnd(-60, 60), vy: w.vy || -120, form: w.form, f: wahl(w.f), s: rnd(26, 52), vd: rnd(-3, 3), dauer: 1.5, licht: w.licht || 0 }); }
    },
    schmeckt() {
      const l = this.drin, hatDrin = (n) => l.includes(`e-${n}`);
      const suess = l.filter((n) => ZUTAT[n][1]).length;
      const was = hatDrin("socke") ? "socke" : hatDrin("pilz") ? "pilz" : hatDrin("glace") && suess < l.length ? "glace" : hatDrin("rueebli") ? "rueebli" : suess >= l.length * 0.6 ? "suess" : "lecker";
      this.wirk = { was, t: 0, ...{ socke: { form: "~note", f: ["#8a63d8", "#ff8fc4", "#5ab0e8"], dicht: 9 }, pilz: { form: "~stern", f: GOLD, dicht: 10, licht: 1 }, glace: { form: "~flocke", f: ["#ffffff", "#bfe8ff"], dicht: 22, vy: 90 }, rueebli: { form: "~blitz", f: ["#ffd23e", "#ff9a3e"], dicht: 10 }, suess: { form: "~herz", f: ["#ff7fa8", "#ffb3d1", "#ffd23e"], dicht: 14 }, lecker: { form: "~stern", f: GOLD, dicht: 12, licht: 1 } }[was] };
      klang({ socke: "schreck", glace: "eisknack", pilz: "wandel" }[was] || "juhu"); R.sprich(`koch-${was}`);
      if (was === "rueebli") for (const h of W.helden) h.eile = max(h.eile || 0, 40);
      st().merk.suppe = (st().merk.suppe || 0) + 1; R.verdiene(3); A.melde("suppe");
    },
    malen(B) {
      // Zutaten im Regal
      Object.keys(ZUTAT).forEach((n, i) => { const [x, y] = REGAL[i]; B.norm(); B.ton("#1f3a1a", 0.25); B.bild("~scheibe", x + 5, y, 86, 0.5, 0.5, 1.2, 0, 0.26); B.norm(); B.bild(n, x, y + 4 - (this.tippt === n ? sin(min(1, (ST.zeit - this.tippT) * 5) * PI) * 24 : 0), 104, 0.5, 1, 1, sin(ST.zeit * 1.5 + i) * 0.03); });
      // Suppe
      const brodel = this.koch ? 1 : 0.25;
      B.ton(R.mischeFarbe(this.farbe, "#2a2030", 0.25)); B.bild("~scheibe", TOPF[0], TOPF[1] + 2, 352, 0.5, 0.5, 1, 0, 0.19);
      B.ton(this.farbe); B.bild("~scheibe", TOPF[0], TOPF[1] + 7, 330, 0.5, 0.5, 1, 0, 0.165);
      this.drin.slice(-6).forEach((n, i) => { const a = i * 2.1 + ST.zeit * (this.koch ? 2 : 0.4); B.norm(); B.bild(n, TOPF[0] + cos(a) * 104, TOPF[1] + 8 + sin(a) * 14 + sin(ST.zeit * 3 + i) * 4 * (1 + brodel), 62, 0.5, 0.72, 1, sin(ST.zeit * 2 + i) * 0.3); });
      B.ton("#ffffff", 0.35); for (let i = 0; i < 7; i++) { const u = (ST.zeit * (0.5 + brodel) + i * 0.37) % 1; B.bild("~ring", TOPF[0] + sin(i * 2.4) * 125, TOPF[1] + 8 + cos(i * 1.7) * 13, 10 + u * 30, 0.5, 0.5, 1, 0, 0.5); }
      schein(B, 800, 985, this.koch ? 270 : 170, "#ff9a3e", 0.5 + 0.2 * sin(ST.zeit * 11));
      if (this.koch) { B.norm(); const w = ST.zeit * 5; B.ton("#a9744a"); B.band([TOPF[0] + cos(w) * 60, TOPF[1] + sin(w) * 12, TOPF[0] + cos(w) * 40 + 70, TOPF[1] - 230], 22); B.norm(); }
      for (const f of this.flug) { const [x, y] = bogenflug(f.a, TOPF, f.t, 260); B.norm(); B.bild(f.id, x, y, 104, 0.5, 0.5, 1, f.t * 7); }
      if (this.drin.length > 2 && !this.koch && !this.ess) pfeil(B, TOPF[0], 640, 110);
      // Probieren: Kind und Einhorn kommen von der Seite
      const w = this.wirk ? this.wirk.was : "", t = this.wirk ? this.wirk.t : 0;
      const gr = w === "pilz" ? 1 + 0.55 * sin(min(1, t / 0.8) * 1.57) * klemm((6.5 - t) * 2, 0, 1) : 1;
      const wackel = w === "socke" ? sin(ST.zeit * 22) * 0.06 : w === "glace" ? sin(ST.zeit * 50) * 0.02 : 0;
      const hoch = w && w !== "glace" ? abs(sin(ST.zeit * (w === "rueebli" ? 11 : 6))) * 60 : 0;
      const kx = misch(566, 520, this.hin), ex = misch(1980, 1190, this.hin);
      schatten(B, kx, 1130, 180); R.maedchen(B, look(0).m, kx, 1130, hoch, 0.54 * gr, { dir: 1, zeit: ST.zeit, kipp: wackel, quetsch: this.ess > 0.9 && this.ess < 2 ? 0.2 * sin(ST.zeit * 24) : 0 });
      if (st().zwei) R.maedchen(B, look(1).m, misch(1036, 330, this.hin), 1120, hoch * 0.8, 0.5 * gr, { dir: this.hin > 0.5 ? 1 : -1, zeit: ST.zeit + 2, kipp: -wackel });
      if (this.hin > 0.02) { schatten(B, ex, 1140, 300); R.einhorn(B, look(0), ex, 1140, hoch * 0.7, 0.46 * gr, { dir: -1, horn: horn(), fluegel: horn(), zeit: ST.zeit, neig: 0, tempo: this.hin < 0.9 ? 1 : 0, gang: ST.zeit * 11, beuge: this.ess > 0.9 && this.ess < 2 ? 0.5 : 0, blinzel: blinzelt() }); }
      B.norm();
    },
    tipp(x, y) {
      if (this.koch || this.ess) return;
      if (hypot((x - TOPF[0]) / 1.2, y - 790) < 190) { if (this.drin.length > 2) { this.koch = 0.01; klang("feuer"); R.sprich("koch-3"); } else { klang("blubber"); R.sprich("koch-1"); } return; }
      let b = -1, d = 100; REGAL.forEach(([a, c], i) => { const q = hypot(x - a, y - c + 50); if (q < d) { d = q; b = i; } });
      if (b < 0) return;
      const id = Object.keys(ZUTAT)[b]; this.tippt = id; this.tippT = ST.zeit; klang("wurf");
      if (this.drin.length + this.flug.length < 14) this.flug.push({ id, a: [REGAL[b][0], REGAL[b][1] - 50], t: 0 });
    },
  };

  /* ---------------------------------------------------------------- *
   *  Einhornbank: Sterne abgeben, hüten lassen, wieder holen
   * ---------------------------------------------------------------- */
  const GLAS = [806, 620];
  const HAUFEN = (() => { const l = []; for (let r = 0; r < 9; r++) { const y = 150 - r * 31, b = Math.sqrt(max(0, 172 * 172 - y * y)) - 14, n = max(1, floor((b * 2) / 34)); for (let k = 0; k < n; k++) l.push([(k - (n - 1) / 2) * 34 + (r % 2 ? 8 : -4), y, (r * 7 + k * 3) % 11]); } return l; })();
  RAUM.bank = {
    auf() { this.flug = []; this.n = st().bank || 0; this.tuer = 0; this.nick = 0; R.sprich("bank-1"); const z = st().zins || 0; if (z && this.n) spaeter(3.4, () => { if (ST.an !== "bank") return; st().zins = 0; R.sprich("bank-4"); for (let i = 0; i < min(12, z); i++) spaeter(i * 0.12, () => this.wirf([371, 692], GLAS, () => { this.n += 1; })); st().bank += z; spaeter(2.4, () => { this.n = st().bank; }); klang("schatz"); R.sichern(); }); },
    wirf(a, b, dann) { this.flug.push({ a, b, t: 0, dann, w: rnd(0, 6) }); },
    tick(dt) { this.nick = max(0, this.nick - dt * 1.5); this.tuer = max(0, this.tuer - dt * 0.4); for (const f of this.flug) { f.t += dt * 1.7; if (f.t >= 1 && !f.da) { f.da = 1; f.dann(); klang("muenze"); stoss(f.b[0], f.b[1] - 100, GOLD, 3, 160); } } this.flug = this.flug.filter((f) => !f.da); },
    malen(B) {
      B.norm(); B.bild("bank-tier", 1206, 776 - sin(this.nick * PI) * 24, 236, 0.5, 1, 1, sin(ST.zeit * 1.6) * 0.03);
      B.ton("#8a5530"); B.kasten(1050, 762, 330, 26); B.ton("#a56a3e"); B.kasten(1050, 758, 330, 20);
      B.norm(); B.bild("z-glocke", 1352, 770, 132, 0.5, 1, 1, sin(ST.zeit * 30) * 0.2 * this.nick);
      const viel = min(HAUFEN.length, this.n <= 60 ? this.n : 60 + floor((this.n - 60) / 8));
      for (let i = 0; i < viel; i++) { const [x, y, d] = HAUFEN[i]; B.ton(["#ffd23e", "#ffe28a", "#ffb84a"][d % 3]); B.bild("~stern", GLAS[0] + x, GLAS[1] + y, 46, 0.5, 0.5, 1, d); }
      schein(B, GLAS[0], GLAS[1] + 60, 220, "#ffe28a", min(0.5, viel / 60));
      B.ton("#ffffff", 0.35); B.bild("~scheibe", GLAS[0] - 90, GLAS[1] - 90, 90, 0.5, 0.5, 0.5, 0.7); B.norm();
      // So viele Sterne liegen in der Kugel
      B.ton("#7a4f9a"); B.bild("~scheibe", GLAS[0], 962, 118, 0.5, 0.5, 1.5, 0, 0.8); B.ton("#fff6dc"); B.bild("~scheibe", GLAS[0], 960, 100, 0.5, 0.5, 1.55, 0, 0.8); R.zahl(B, this.n, GLAS[0], 960, 52, "#7a4f9a"); B.norm();
      if (this.tuer > 0) { schein(B, 371, 692, 220 * this.tuer + 60, "#ffd76a", this.tuer); }
      schatten(B, 560, 1110, 190); R.maedchen(B, look(0).m, 560, 1110, 0, 0.58, { dir: 1, zeit: ST.zeit }); if (st().zwei) R.maedchen(B, look(1).m, 370, 1100, 0, 0.55, { dir: 1, zeit: ST.zeit + 2 });
      for (const f of this.flug) { const [x, y] = bogenflug(f.a, f.b, f.t, 240); B.ton("#ffd23e"); B.bild("~stern", x, y, 58, 0.5, 0.5, 1, f.w + f.t * 6); }
      B.norm();
      if (!st().merk.bank) pfeil(B, GLAS[0], 400, 110);
    },
    tipp(x, y) {
      if (hypot(x - GLAS[0], y - GLAS[1]) < 230) {
        const n = min(5, st().glitzer); if (!n) { klang("stumpf"); R.sprich("zu-wenig"); return; }
        R.verdiene(-n); st().bank = (st().bank || 0) + n; for (let i = 0; i < n; i++) spaeter(i * 0.1, () => this.wirf([580, 860], GLAS, () => { this.n += 1; }));
        if (!st().merk.bank) { st().merk.bank = 1; R.sprich("bank-2"); } this.nick = 1; R.sichern(); return;
      }
      if (x > 1040 && x < 1400 && y > 520 && y < 1080) {
        klang("glocke"); this.nick = 1; const n = min(5, st().bank || 0); if (!n) { R.sprich("bank-2"); return; }
        st().bank -= n; for (let i = 0; i < n; i++) spaeter(0.2 + i * 0.1, () => { this.n = max(0, this.n - 1); this.wirf(GLAS, [580, 860], () => {}); }); spaeter(0.9, () => R.verdiene(n)); if (this.gesagt !== 1) { this.gesagt = 1; R.sprich("bank-3"); } return;
      }
      if (hypot(x - 371, y - 692) < 190) { // die Tresortür: einmal am Tag eine Überraschung
        const heute = `t${st().tag || 0}`;
        klang("tuer"); this.tuer = 1;
        if (st().merk.tresor !== heute) { st().merk.tresor = heute; for (let i = 0; i < 5; i++) spaeter(0.2 + i * 0.1, () => this.wirf([371, 692], [580, 860], () => {})); spaeter(0.9, () => R.verdiene(5)); R.sprich("bank-5"); R.sichern(); }
      }
    },
  };

  /* ---------------------------------------------------------------- *
   *  Flirrfeen-Palast: Eine Fee ändert das Schicksal
   * ---------------------------------------------------------------- */
  const BALKON = [[302, 456], [302, 682], [1308, 456], [1308, 692], [461, 640], [1155, 640]];
  RAUM.palast = {
    auf() { this.f = BALKON.map(([x, y], i) => ({ i, x, y, hx: x, hy: y, id: i < 5 ? R.KINDER[i].id : null })); this.wahl = null; this.tanz = 0; this.t = 0; R.sprich("palast-1", "palast-2"); },
    kind: () => st().kinder[ST.wer],
    magie() { return st().schicksal[this.kind()] || this.kind(); },
    tick(dt) {
      this.tanz = max(0, this.tanz - dt);
      for (const f of this.f) {
        let x = f.hx, y = f.hy;
        if (this.tanz > 0) { const w = ST.zeit * 1.6 + f.i * 1.047; x = 808 + cos(w) * 250; y = 518 + sin(w) * 210; }
        if (this.wahl && this.wahl.f === f) { const u = this.wahl.t; if (u < 1) { x = 800; y = 620; } else if (u < 3) { const w = u * 5; x = 800 + cos(w) * 210; y = 800 - (u - 1) * 60 + sin(w) * 60; } else { x = 930; y = 560; } }
        const v = 1 - Math.exp(-dt * 5); f.x = misch(f.x, x, v); f.y = misch(f.y, y, v);
        if (Math.random() < dt * (this.wahl && this.wahl.f === f ? 40 : 3)) P.wurf({ x: f.x + rnd(-24, 24), y: f.y - 30, vy: 50, f: wahl(f.id ? R.KIND[f.id].farben : GOLD), s: rnd(12, 26), dauer: 1.1 });
      }
      const w = this.wahl;
      if (w) {
        const v = w.t; w.t += dt;
        if (v < 3 && w.t >= 3) { const k = this.kind(), id = w.f.id; if (id === k) delete st().schicksal[k]; else st().schicksal[k] = id; R.sichern(); klang("verwandlung"); stoss(800, 780, [...R.KIND[id].farben, ...GOLD], 80, 620); R.sprich(`schick-${id}`); st().merk.schicksal = 1; }
        if (w.t > 6.5) { this.wahl = null; A.melde("schicksal"); }
      }
    },
    malen(B) {
      const m = this.magie(), K = R.KIND[m];
      schein(B, 808, 518, 230, K.farbe, 0.35 + 0.1 * sin(ST.zeit * 2)); B.norm(); B.bild(K.zeichen, 808, 518, 190, 0.5, 0.5, 1, sin(ST.zeit) * 0.05);
      const l = look(ST.wer), hell = this.wahl && this.wahl.t > 1 ? min(1, this.wahl.t - 1) : 0;
      if (st().zwei) { schatten(B, 380, 1060, 260); R.einhorn(B, look(1 - ST.wer), 380, 1060, 0, 0.36, { dir: 1, horn: 1, fluegel: 1, zeit: ST.zeit + 2, blinzel: blinzelt(0.6), reiterin: look(1 - ST.wer).m }); }
      schatten(B, 800, 1080, 300);
      const hoch = this.wahl && this.wahl.t > 1 && this.wahl.t < 3.4 ? sin(klemm((this.wahl.t - 1) / 2.4, 0, 1) * PI) * 130 : 0;
      if (hell) schein(B, 800, 830 - hoch, 330 * hell, this.wahl.t > 3 ? K.farbe : R.KIND[this.wahl.f.id].farbe, 0.6 * hell);
      R.einhorn(B, { ...l, licht: K.farbe }, 800, 1080, hoch, 0.42, { dir: 1, horn: 1, fluegel: 1, zeit: ST.zeit, luft: hoch > 10 ? 1 : 0, flug: hoch > 10 ? 1 : 0, schlag: sin(ST.zeit * 7) * 0.5, hornlicht: max(hell, 0.3), blinzel: blinzelt(), reiterin: l.m });
      for (const f of this.f) {
        const wipp = sin(ST.zeit * 2.2 + f.i * 1.3) * 9, gr = this.wahl && this.wahl.f === f ? 170 : 128;
        schein(B, f.x, f.y - 50 + wipp, 100, f.id ? R.KIND[f.id].farbe : "#ffe28a", 0.55); B.norm(); B.ton(R.mischeFarbe(f.id ? R.KIND[f.id].farbe : "#ffe28a", "#ffffff", 0.62)); B.bild("fee", f.x, f.y + 14 + wipp, gr, 0.5, 1, f.x > 800 ? -1 : 1, sin(ST.zeit * 5 + f.i) * 0.04);
        if (f.id && !this.wahl && this.tanz <= 0) { B.norm(); B.ton("#fffaf0"); B.bild("~scheibe", f.x + 62, f.y - 96 + wipp, 62, 0.5, 0.5); B.norm(); B.bild(R.KIND[f.id].zeichen, f.x + 62, f.y - 96 + wipp, 44, 0.5, 0.5); }
      }
      B.norm();
      if (!st().merk.schicksal && !this.wahl) pfeil(B, 461, 470, 80);
    },
    tipp(x, y) {
      if (this.wahl) return;
      let b = null, d = 130; for (const f of this.f) { const q = hypot(f.x - x, f.y - 50 - y); if (q < d) { d = q; b = f; } }
      if (b && b.id) { this.wahl = { f: b, t: 0 }; this.tanz = 0; klang("funkeln"); klang("ton", { hoehe: b.i }); return; }
      if (b || hypot(x - 808, y - 518) < 180) { this.tanz = 7; klang("wandel"); for (let i = 0; i < 6; i++) spaeter(i * 0.12, () => klang("ton", { hoehe: i })); if (b) R.sprich("palast-3"); return; }
      if (st().zwei && x < 560 && y > 760) { ST.wer = 1 - ST.wer; klang("wieher"); return; }
      if (y > 700 && abs(x - 800) < 260) klang("wieher");
    },
  };

  /* ---------------------------------------------------------------- *
   *  Ein finsteres Haus von innen: Wo sind die drei Lichtgläser?
   * ---------------------------------------------------------------- */
  const VERSTECK = [[316, 690, 190, "uhr"], [510, 660, 200, "schrank"], [802, 760, 150, "kamin"], [1024, 760, 150, "fass"], [1240, 800, 150, "treppe"], [1112, 410, 150, "fenster"]];
  const SCHRECK = ["kobold", "gommeli", "eule"];
  RAUM.dhaus = {
    treppe() { return this.n < 3; }, bleibt() { ST.nacht = ST.nachtZiel = [0.62, 0.42, 0.22, 0][this.n]; }, // wer nur die Treppe benützt, behält seine Lichtgläser
    auf(opt) { this.ding = opt.ding; this.n = 0; this.t = 0; const l = VERSTECK.map((v, i) => i).sort(() => Math.random() - 0.5); this.o = VERSTECK.map(([x, y, r, n], i) => ({ x, y, r, n, i, licht: l.indexOf(i) < 3, auf: 0, vq: 0 })); let s = 0; for (const o of this.o) if (!o.licht) { o.wer = SCHRECK[s % 3]; s += 1; } ST.nacht = ST.nachtZiel = 0.62; this.m = { x: 660, y: 1040 }; klang("knurr", { laut: 0.5 }); R.sprich("dhaus-1"); },
    tick(dt) {
      this.t += dt;
      for (const o of this.o) { if (o.auf) o.auf += dt; o.vq = max(0, o.vq - dt * 2); }
      if (Math.random() < dt * 8) P.wurf({ x: 802 + rnd(-50, 50), y: 780, vy: rnd(-160, -60), f: "#7dff8a", s: rnd(10, 22), dauer: 1.2 });
      if (floor(this.t) !== floor(this.t - dt) && this.n < 3) klang("ticktack", { laut: 0.5 });
    },
    malen(B) {
      for (const o of this.o) {
        if (!o.auf) { const u = (this.t * 0.35 + o.i * 0.37) % 1; schein(B, o.x, o.y, 90, "#c79bff", 0.12 + 0.3 * max(0, sin(u * 6.28))); continue; }
        const u = klemm(o.auf / 0.35, 0, 1);
        if (o.licht) continue;
        const weg = klemm((o.auf - 1.5) / 0.5, 0, 1), h = (o.wer === "eule" ? 130 : 210) * sin(u * 1.57) * (1 - weg);
        if (h > 4) { B.norm(); B.bild(o.wer, o.x, o.y + 70, h, 0.5, 1, o.x > 700 ? -1 : 1, sin(o.auf * 26) * 0.08); }
      }
      // Das Mädchen mit der Laterne, die Lichtgläser kreisen um es
      const m = this.m;
      schatten(B, m.x, m.y, 190);
      R.maedchen(B, look(0).m, m.x, m.y, 0, 0.56, { dir: 1, zeit: ST.zeit, quetsch: this.schreck > ST.zeit ? 0.3 * sin(ST.zeit * 40) : 0 }); if (st().zwei) R.maedchen(B, look(1).m, m.x - 190, m.y - 10, 0, 0.53, { dir: 1, zeit: ST.zeit + 2 });
      B.norm(); B.bild("handlaterne", m.x + 84, m.y - 78, 112, 0.5, 0.5, 1, sin(ST.zeit * 2) * 0.1);
      let k = 0; for (const o of this.o) if (o.auf && o.licht) { const u = klemm((o.auf - 0.5) / 0.9, 0, 1), w = ST.zeit * 1.3 + k * 2.094; k += 1; const x = misch(o.x, m.x + cos(w) * 250, u), y = misch(o.y - min(1, o.auf * 3) * 60, m.y - 500 + sin(w) * 70, u) - sin(u * PI) * 120; o.lx = x; o.ly = y; B.norm(); B.bild("lichtglas", x, y, 118, 0.5, 0.5, 1, sin(ST.zeit * 3 + k) * 0.1); }
      if (this.t > 5 && this.n < 3 && !this.o.some((o) => o.auf && o.auf < 3)) { const o = this.o.find((q) => q.licht && !q.auf); if (o && this.t - (this.letzt || 0) > 6) pfeil(B, o.x, o.y - 60, 90); }
      B.norm();
    },
    nacht(B) {
      schein(B, this.m.x + 84, this.m.y - 78, 330, "#ffcf7a", 0.75); schein(B, 802, 770, 200, "#7dff8a", 0.5);
      for (const o of this.o) if (o.auf && o.licht) { schein(B, o.lx || o.x, o.ly || o.y, 380, "#ffcf7a", 0.26); schein(B, o.lx || o.x, o.ly || o.y, 110, "#fff0b0", 0.45); }
    },
    tipp(x, y) {
      let b = null, d = 1; for (const o of this.o) { const q = hypot(o.x - x, o.y - y) / o.r; if (q < d) { d = q; b = o; } }
      if (!b || b.auf || this.n >= 3) return;
      b.auf = 0.01; this.letzt = this.t; klang("tuer");
      if (!b.licht) { klang("schreck"); this.schreck = ST.zeit + 0.7; stoss(b.x, b.y, ["#2c1c40", "#6b4a9a"], 16, 260, "~wolke", 30); if (!this.buh) { this.buh = 1; R.sprich("dhaus-2"); } return; }
      this.n += 1; klang("schatz"); klang("ton", { hoehe: this.n * 2 }); stoss(b.x, b.y - 40, GOLD, 30, 380); ST.nachtZiel = [0.62, 0.42, 0.22, 0][this.n]; R.verdiene(2);
      if (this.n === 3) { spaeter(1.4, () => { klang("wandel"); stoss(800, 600, [...GOLD, "#ffffff"], 90, 760); R.sprich("dhaus-3"); }); spaeter(4.2, () => { if (ST.an !== "dhaus") return; if (this.ding) A.hausOffen = this.ding; R.raus(); }); }
    },
  };

  /* ---------------------------------------------------------------- *
   *  Der Thronsaal der Schattenkönigin
   * ---------------------------------------------------------------- */
  const HELFER = [[330, 1010], [1300, 1010], [1130, 1130]];
  RAUM.thron = {
    treppe() { return this.ph === 3 && Boolean(st().fertig.schatten); },
    auf() {
      this.ph = 0; this.t = 0; this.weg = 0; this.zitter = 0; this.nett = 0; this.strahlen = [];
      const eigene = st().kinder.slice(0, st().zwei ? 2 : 1);
      this.h = R.KINDER.filter((k) => !eigene.includes(k.id)).slice(0, 3).map((k, i) => ({ k, da: 0, x: HELFER[i][0], y: HELFER[i][1], dir: HELFER[i][0] < 800 ? 1 : -1, tat: 0 }));
      if (st().fertig.schatten) { this.ph = 3; this.nett = 0.01; R.musik("fest"); klang("juhu"); R.sprich("thron-5"); return; } // Die Königin ist schon nett und freut sich über Besuch
      R.musik("finster"); klang("donner"); R.sprich("thron-1");
    },
    zu() { R.musik(st().fertig.schatten ? "hof" : "finster"); },
    strahl(a, b, K) { this.strahlen.push({ a, b, K, t: 0 }); },
    tick(dt) {
      this.t += dt; this.zitter = max(0, this.zitter - dt); if (this.nett) this.nett += dt;
      for (const s of this.strahlen) s.t += dt; this.strahlen = this.strahlen.filter((s) => s.t < 0.9);
      if (this.ph === 0 && this.t > 5) { this.ph = 1; this.t = 0; this.weg = 1; klang("magieweg"); const K = R.KIND[W.magieVon(W.helden[0])]; this.strahl([800, 560], [560, 860], { farben: ["#ff4a6a", "#c050ff", "#6b4a9a"] }); for (let i = 0; i < 60; i++) { const u = Math.random(); P.wurf({ x: misch(560, 800, u * 0.3) + rnd(-80, 80), y: 860 + rnd(-60, 60), vx: 240, vy: -300, f: wahl(K.farben), s: rnd(16, 34), dauer: rnd(0.6, 1.2) }); } spaeter(1.2, () => R.sprich("thron-2")); }
      if (this.ph === 1 && this.t > 20) this.glocke();
      if (this.ph >= 2) for (const h of this.h) { h.da = misch(h.da, 1, 1 - Math.exp(-dt * 3)); h.tat = h.tat ? h.tat + dt : 0; }
      if (this.ph === 2 && this.t > 16) { const h = this.h.find((q) => !q.tat); if (h) { this.t = 12; this.hilf(h); } }
      if (Math.random() < dt * 6 && !this.nett) P.wurf({ x: 798 + rnd(-160, 160), y: rnd(420, 760), vx: rnd(-30, 30), vy: -60, form: "~wolke", f: wahl(["#2c1c40", "#5a2a5a"]), s: rnd(26, 50), sEnd: 80, dauer: 1.6, licht: 0, a: 0.5 });
      if (this.nett && Math.random() < dt * 20) P.wurf({ x: rnd(300, 1300), y: rnd(200, 900), vy: rnd(-40, 60), form: wahl(["~herz", "~bluete", "~funke"]), f: wahl(["#ff9ecb", "#ffd23e", "#c79bff", "#ffffff"]), s: rnd(18, 40), vd: rnd(-2, 2), dauer: 1.8, licht: 0 });
    },
    glocke() { if (this.ph !== 1) return; this.ph = 2; this.t = 0; klang("glocke"); stoss(1130, 880, GOLD, 40, 420); spaeter(0.7, () => { klang("wieher"); R.sprich("thron-3"); }); },
    hilf(h) {
      if (h.tat || h.da < 0.6) return;
      h.tat = 0.01; klang(`z-${h.k.id}`); this.strahl([h.x + h.dir * 100, h.y - 260], [798, 560], h.k);
      spaeter(0.35, () => { klang("treffer"); this.zitter = 0.8; stoss(798, 560, h.k.farben, 40, 460); });
      if (this.h.every((q) => q.tat)) { this.ph = 3; spaeter(1.4, () => { this.nett = 0.01; this.weg = 0; klang("verwandlung"); R.musik("fest"); stoss(798, 560, [...GOLD, "#ffffff", "#ff9ecb"], 120, 820); R.sprich("thron-4"); }); spaeter(10.5, () => { if (ST.an === "thron") { st().fertig.schatten = 1; R.sichern(); R.raus("schatten"); } }); }
    },
    malen(B) {
      const n = this.nett ? min(1, this.nett) : 0, z = this.zitter ? sin(ST.zeit * 60) * 10 * this.zitter : 0;
      if (n) { B.ton("#ffe6b8", 0.28 * n, 1); B.kasten(-1600, -1200, 4800, 3600); schein(B, 798, 560, 560, "#ffd9f0", 0.6 * n); B.norm(); }
      if (n < 1) { B.norm(); B.ton(null, 1 - n); B.bild("schatten-thron", 798 + z, 800, 470, 0.5, 1); if (!n) for (const a of [-1, 1]) schein(B, 798 + z + a * 14, 446, 26, "#ff3a2a", 0.5 + 0.3 * sin(ST.zeit * 5)); }
      if (n > 0) { B.norm(); B.ton(null, n); B.blitz("#ffc4e6", 0.3); B.bild("schatten", 798, 826 - abs(sin(ST.zeit * 4)) * 14, 400, 0.5, 1, 1, sin(ST.zeit * 2) * 0.03); B.norm(); for (let i = 0; i < 5; i++) { B.ton(["#ff9ecb", "#ffd23e", "#ffffff", "#9fd8ff", "#c79bff"][i], n); B.bild("~bluete", 790 + (i - 2) * 24, 446 + abs(i - 2) * 8 - abs(sin(ST.zeit * 4)) * 14, 42, 0.5, 0.5, 1, i); } }
      // Die drei Helferinnen
      if (this.ph >= 2) this.h.forEach((h, i) => { const x = misch(h.dir > 0 ? -300 : 1900, h.x, h.da), a = W.aussehen({ kind: h.k.id, K: h.k }); schatten(B, x, h.y, 240); R.einhorn(B, a, x, h.y, n ? abs(sin(ST.zeit * 5 + i)) * 40 : 0, 0.36, { dir: h.dir, horn: 1, fluegel: 1, zeit: ST.zeit + i, tempo: h.da < 0.94 ? 1.5 : 0, gang: ST.zeit * 13, hornlicht: h.tat ? 1 : 0.3, reiterin: a.m }); if (this.ph === 2 && !h.tat && h.da > 0.7) pfeil(B, x + h.dir * 40, h.y - 420, 90); });
      // Man selber
      const l = look(0);
      if (st().zwei) { schatten(B, 330, 1130, 260); R.einhorn(B, look(1), 330, 1140, 0, 0.42, { dir: 1, horn: this.weg ? 0.001 : 1, fluegel: 1, zeit: ST.zeit + 2, reiterin: look(1).m, beuge: this.weg ? 0.35 : 0 }); }
      schatten(B, 580, 1130, 320); R.einhorn(B, l, 580, 1140, n ? abs(sin(ST.zeit * 6)) * 50 : 0, 0.48, { dir: 1, horn: 1, fluegel: 1, zeit: ST.zeit, hornlicht: this.weg ? 0 : 0.6, beuge: this.weg ? 0.4 : 0, blinzel: blinzelt() || this.weg > 0, reiterin: l.m });
      if (this.ph === 1) { schein(B, 1130, 880, 170, "#ffe28a", 0.6 + 0.2 * sin(ST.zeit * 5)); B.norm(); B.bild("z-glocke", 1130, 880, 210, 0.5, 0.5, 1, sin(ST.zeit * 9) * 0.16); if (this.t > 1.5) pfeil(B, 1130, 760, 120); }
      for (const s of this.strahlen) { const u = min(1, s.t / 0.3), aus = klemm((0.9 - s.t) / 0.4, 0, 1), pt = []; for (let i = 0; i <= 14; i++) { const v = (i / 14) * u; pt.push(misch(s.a[0], s.b[0], v) + sin(v * 14 - s.t * 20) * 26 * v, misch(s.a[1], s.b[1], v) - sin(v * PI) * 90 + cos(v * 14 - s.t * 20) * 18 * v); } s.K.farben.slice(0, 4).forEach((f, i) => { B.ton(f, 0.9 * aus, i ? 0.4 : 1); B.band(pt.map((v, k) => (k % 2 ? v + (i - 1.5) * 13 : v)), 22); }); B.norm(); }
      B.norm();
    },
    nacht() {},
    tipp(x, y) {
      if (this.ph === 1) { if (hypot(x - 1130, y - 880) < 190) this.glocke(); else { klang("ab"); if (this.t > 4) R.sprich("thron-2"); } return; }
      if (this.ph === 2) { let b = null, d = 260; for (const h of this.h) { const q = hypot(h.x - x, h.y - 180 - y); if (q < d && !h.tat) { d = q; b = h; } } if (b) this.hilf(b); return; }
      if (this.nett) stoss(x, y, ["#ff9ecb", "#ffd23e", "#c79bff"], 14, 300, "~bluete", 30);
    },
  };
})();
