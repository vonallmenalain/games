/* =====================================================================
   Reitplatzferien – Einhornshow, Einhornkino, Internethaus

     Plakat      «Und manchmal gibt es eine Einhornshow»: Eine Uhr zeigt,
                 wie viele Minuten es noch dauert, und wer davorsteht,
                 bekommt es vorgelesen. Wer schon zur Bühne reitet, wartet
                 nie länger als ein paar Atemzüge.
     Show        Mithelfen (Vorhang, Lampen, Blumenring, Konfettikanone)
                 oder ganz vorne sitzen und zuschauen. Was man nicht
                 antippt, geschieht nach kurzer Zeit von selbst. Und immer
                 regnet es Glitzer zum Fangen.
     Kino        Drei lange Filme, in einem purzeln die Ritter den Berg
                 hinunter.
     Internet    Ein Riesenfernseher: Der Film besteht aus sechs grossen
                 Teilen, jedes setzt man zuerst aus Kacheln zusammen.
     Staub       Beim Filmschauen rieselt Glitzerstaub auf den Boden. Mit
                 dem Finger wischt man ihn zusammen: Das gibt Glitzer und
                 Futterglitzer für die Krippe.

   Gefilmt wird in einem eigenen Raum von 1600 × 900; «hinten» legt ihn
   hinter die ausgeschnittene Leinwand des Stubenbildes.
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
  const { held, sache, K } = A.innen;
  const O = R.ORTE;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const spaeter = A.spaeter;
  const st = () => R.stand;
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const hof = () => W.land && W.land.id === "hof";
  const { RAUM, SICHT, pfeil, schein, stoss, look } = ST.innen;
  const SP = ST.P, spaet = ST.innen.spaeter;
  const hochkant = () => R.B.breit < R.B.hoch * 0.8;
  const koepfe = () => { const da = st().kinder.slice(0, st().zwei ? 2 : 1); return [...da.map((_, n) => look(n).m), ...R.KINDER.filter((k) => !da.includes(k.id)).map((k) => ({ kopf: k.kopf, haar: k.haar, str: k.str }))]; };

  /* ---------------------------------------------------------------- *
   *  Die Uhr der Show und das Plakat
   * ---------------------------------------------------------------- */
  const U = { bis: 150, offen: 0, PAUSE: 285, AUF: 100, gelesen: -99, gleich: -99, sek: 0 };
  const frei = () => hof() && !A.ereignis && !A.nacht && !A.abend && !W.nacht && !A.fest && !A.rennen && !A.hilfe && W.zeit > W.sperre && !W.helden.some((h) => h.imLoch || h.gefangen);
  const minuten = () => max(1, Math.ceil(U.bis / 60));
  function tickUhr(dt) {
    const S = A.schule && A.schule.S, h = held().a;
    if (U.offen > 0) {
      U.offen -= dt; if (S) S.uhr = max(S.uhr, 60);
      if (U.offen <= 0) { U.offen = 0; U.bis = U.PAUSE; return; }
    } else {
      if (st().kapitel < 4 || (S && S.ruft) || !frei()) return; // wenn gerade etwas anderes los ist, wartet die Show
      if (weit(h, O.show) < 420) { U.bis = min(U.bis, 16); if (!R.redet() && W.zeit - U.gleich > 50) { U.gleich = W.zeit; sprich("show-gleich"); } }
      U.bis -= dt;
      const s = Math.ceil(U.bis); if (s !== U.sek && s <= 10 && s > 0 && weit(h, O.show) < 900) klang("zaehl", { laut: 0.6 }); U.sek = s;
      if (U.bis <= 0) { U.offen = U.AUF; if (h.x < 5600) { klang("fanfare"); if (!R.redet()) sprich("show-jetzt"); A.feuerwerk(O.show.x - 200, O.show.y - 120, 380); spaeter(0.6, () => A.feuerwerk(O.show.x + 200, O.show.y - 120, 320)); } }
    }
    // Wer vor dem Plakat steht, bekommt es vorgelesen
    if (!R.redet() && W.zeit - U.gelesen > 40 && frei() && W.land.dinge.some((d) => d.art === "plakat" && weit(d, h) < 230)) {
      U.gelesen = W.zeit; st().merk.plakat = 1; klang("seite"); sprich("plakat-1", U.offen ? "plakat-jetzt" : `plakat-min-${klemm(minuten(), 1, 5)}`);
    }
  }
  // Uhr auf dem Plakat und der Countdown über der Bühne
  function uhr(B, x, y, r, pinnt) {
    const k = min(1, U.bis / U.PAUSE), zu = U.offen > 0;
    B.ton("#4a3550"); B.bild("~scheibe", x, y, r * 2.16, 0.5, 0.5); B.ton(zu ? "#ffd23e" : "#fffaf0"); B.bild("~scheibe", x, y, r * 1.9, 0.5, 0.5);
    if (zu) { B.ton("#ff6fa8"); B.bild("~stern", x, y, r * (1.5 + 0.2 * sin(W.zeit * 6)), 0.5, 0.5, 1, W.zeit); } else {
      const n = 20, v = Math.ceil(k * n); B.ton("#ff9ecb"); for (let i = 0; i < v; i++) { const w = -PI / 2 + ((i + 0.5) / n) * 2 * PI; B.bild("~scheibe", x + cos(w) * r * 0.76, y + sin(w) * r * 0.76, r * 0.26, 0.5, 0.5); }
      B.norm(); R.zahl(B, pinnt ? max(1, Math.ceil(U.bis)) : minuten(), x, y, r * 0.95, "#4a2f6b");
    }
    B.norm();
  }
  function schilder() {
    for (const d of W.land.dinge.filter((q) => q.art === "plakat")) {
      const s = sache({ x: d.x, y: d.y, tiefe: d.y + 3, gross: 0 });
      s.tick = (dt) => { s.gross = misch(s.gross, weit(held().a, d) < 300 ? 1 : 0, 1 - Math.exp(-dt * 6)); };
      s.malen = (B) => { if (B.sicht(d.x, d.y - 100, 260)) uhr(B, d.x + 6, d.y - d.h * 0.345, 24); };
      s.glanz = (B) => { if (s.gross > 0.03 && B.sicht(d.x, d.y - 200, 300)) uhr(B, d.x, d.y - d.h - 70 * s.gross + sin(W.zeit * 2) * 6, 74 * s.gross); };
    }
    const b = W.land.dinge.find((q) => q.id === "buehne"), s = b && sache({ x: b.x, y: b.y, tiefe: b.y + 3 });
    if (s) s.glanz = (B) => {
      if (!B.sicht(b.x, b.y - 200, 600)) return;
      if (U.offen) for (let i = 0; i < 6; i++) { const w = W.zeit * 0.5 + i; B.ton(R.BOGEN[i][0], 0.34, 1); B.bild("~strahl", b.x + (i - 2.5) * 70, b.y - 60, 620, 0.5, 1, 0.5, sin(w) * 0.5); }
      B.norm(); if (!U.offen && U.bis < 11 && weit(held().a, b) < 1000) uhr(B, b.x, b.y - b.h - 50, 78, true);
    };
  }

  /* ---------------------------------------------------------------- *
   *  Die Einhornshow
   * ---------------------------------------------------------------- */
  const KAPLA = [{ fell: "#fff3dc", mane: ["#ffd23e", "#ff9a3e"] }, { fell: "#ffe1ec", mane: ["#e2679a", "#ffc1d8"] }, { fell: "#e9f6ff", mane: ["#4aa9dc", "#8a63d8"] }];
  const ross = (B, k, x, y, z, g, o) => { B.norm(); R.einhorn(B, k, x, y, z, g, { horn: 1, fluegel: 1, dir: 1, tempo: 0, gang: 0, zeit: ST.zeit, ...o }); B.norm(); };
  SICHT.show = [120, 30, 1360, 1150, 1000];
  // Wie die Nummern heissen und wo der Helferknopf schwebt: Bild, x, y
  const NUMMERN = [
    { id: "vorhang", dauer: 6, knopf: ["~pfeil", 800, 560] }, { id: "tanz", dauer: 15 }, { id: "lampe", dauer: 13, knopf: ["lampe", 1180, 560] }, { id: "ring", dauer: 15, knopf: ["blumenring", 800, 470] },
    { id: "babys", dauer: 14 }, { id: "finale", dauer: 16, knopf: ["kanone", 530, 880] },
  ];
  RAUM.show = {
    auf() {
      ST.blick = hochkant() ? [330, 60, 940, 1130] : null; R.musik("fest");
      this.hilft = null; this.nr = -1; this.t = 0; this.getan = 0; this.tat = -1; this.vorhang = 0; this.licht = 0; this.glitzer = []; this.regen = 0; this.sprung = null; this.menge = 0; this.hops = 0; this.aus = 0;
      sprich("show-wahl"); spaet(0.6, () => R.showWahl((w) => this.los_(w), () => this.los_("zuschauen")));
    },
    zu() { R.musik("hof"); if (this.nr >= 2) { U.offen = 0; U.bis = U.PAUSE; } },
    los_(w) { if (ST.an !== "show" || this.hilft !== null) return; this.hilft = w === "mithelfen"; klang("fanfare"); sprich(this.hilft ? "show-hilf" : "show-schau"); spaet(3.2, () => this.weiter()); },
    weiter() {
      if (ST.an !== "show") return;
      this.nr += 1; this.t = 0; this.getan = 0; this.tat = -1; const n = NUMMERN[this.nr];
      if (!n) { this.schluss(); return; }
      if (n.id === "lampe") this.licht = -1;
      sprich(this.hilft && n.knopf ? `show-${n.id}-hilf` : `show-${n.id}`);
    },
    schluss() {
      this.aus = 1; st().merk.showGut = 1; st().fertig.show = (st().fertig.show || 0) + 1; R.verdiene(20); A.krippeRein("glitzersack"); klang("juhu"); klang("fanfare"); sprich(this.hilft ? "show-aus-hilf" : "show-aus"); A.himmelAuf(); R.sichern();
      spaet(8.5, () => { if (ST.an === "show") R.raus("show"); });
    },
    tu() { // der Helferknopf – oder die Uhr, wenn niemand drückt
      const n = NUMMERN[this.nr]; if (!n || !n.knopf) return;
      if (n.id === "ring") { if (!this.sprung) { this.sprung = { t: 0 }; this.getan += 1; klang("sprung"); } return; }
      if (this.getan) return;
      this.getan = 1; this.tat = this.t;
      if (n.id === "vorhang") { klang("fluegel"); klang("wurf"); } else if (n.id === "lampe") { this.licht = 1; klang("funkeln"); klang("verwandlung"); stoss(800, 560, GOLD, 40, 620); } else { this.knall(); }
    },
    knall() { klang("feuer"); klang("juhu"); ST.ruck = 1; this.regen = 13; for (let i = 0; i < 90; i++) SP.wurf({ x: 400, y: 830, vx: rnd(60, 900), vy: rnd(-900, -260), luft: 1.3, form: wahl(["~schnitz", "~schnitz", "~stern"]), f: wahl(wahl(R.BOGEN)), s: rnd(18, 34), vd: rnd(-8, 8), dauer: rnd(1.8, 3.4), licht: 0, flatter: 1 }); },
    wirf(x, y, vx = 0, vy = 0) { if (this.glitzer.length < 46) this.glitzer.push({ x, y, vx, vy, t: rnd(0, 6), s: rnd(40, 62), art: wahl(["edel-1", "edel-2", "edel-3", "edel-4", "edel-5", "~stern"]), liegt: 0 }); },
    fang(x, y, r = 86) {
      let n = 0;
      for (let i = this.glitzer.length - 1; i >= 0; i--) { const g = this.glitzer[i]; if (hypot(g.x - x, g.y - y) > r) continue; this.glitzer.splice(i, 1); n += 1; this.menge += 1; stoss(g.x, g.y, GOLD, 7, 220); }
      if (n) { R.verdiene(n); klang("ton", { hoehe: this.menge % 12 }); } return n;
    },
    tick(dt) {
      this.t += dt; const n = NUMMERN[this.nr];
      this.hops = max(0, this.hops - dt);
      if (n) {
        const warte = this.hilft ? 8 : n.id === "finale" ? 3.4 : 2.6;
        if (n.knopf && !this.getan && this.t > warte) this.tu();
        if (n.id === "ring" && this.getan && !this.sprung && this.t - this.zuletzt > 3.6 && this.getan < 4) this.tu();
        if (n.id === "vorhang" && this.getan) this.vorhang = klemm((this.t - this.tat) / 1.7, 0, 1);
        const ende = n.knopf && n.id !== "ring" ? this.getan && this.t - this.tat > (n.id === "vorhang" ? 2.2 : n.dauer - 3) : n.id === "ring" ? this.getan >= 3 && !this.sprung && this.t > 11 : this.t > n.dauer;
        if (ende && (!R.redet() || this.t > n.dauer + 9)) this.weiter();
        // Die Einhörner streuen die ganze Zeit Glitzer
        if (this.vorhang >= 1 && Math.random() < dt * (this.regen > 0 ? 9 : 1.9)) { if (this.regen > 0) this.wirf(rnd(230, 1370), 150, rnd(-20, 20), rnd(60, 160)); else this.wirf(rnd(420, 1180), rnd(560, 760), rnd(-260, 260), rnd(-420, -240)); }
      }
      if (this.sprung) { this.sprung.t += dt / 1.25; if (this.sprung.t > 0.45 && !this.sprung.da) { this.sprung.da = 1; klang("glitzer"); klang("juhu"); stoss(800, 520, ["#ff9ecb", "#ffd23e", "#9fe6ff"], 34, 460, "~bluete", 32); for (let i = 0; i < 4; i++) this.wirf(800 + rnd(-60, 60), 500, rnd(-320, 320), rnd(-300, -80)); } if (this.sprung.t >= 1) { this.sprung = null; this.zuletzt = this.t; } }
      if (this.regen > 0) { this.regen -= dt; if (Math.random() < dt * 20) SP.wurf({ x: rnd(200, 1400), y: 130, vy: rnd(110, 210), vx: rnd(-40, 40), form: "~schnitz", f: wahl(wahl(R.BOGEN)), s: rnd(14, 28), vd: rnd(-5, 5), dauer: 4.4, licht: 0, flatter: 1 }); if (this.regen < 11.5 && !this.regenSatz) { this.regenSatz = 1; if (!R.redet()) sprich("show-regen"); } }
      for (const g of this.glitzer) { g.t += dt; if (g.liegt) { g.liegt += dt; continue; } g.vy += 420 * dt; g.vy = min(g.vy, 210); g.vx *= 1 - dt * 0.8; g.x = klemm(g.x + g.vx * dt, 170, 1430); g.y += g.vy * dt; if (g.y > 1000 + (g.s % 9) * 12) g.liegt = 0.01; }
      this.glitzer = this.glitzer.filter((g) => g.liegt < 14);
      if (this.licht > 0 && n && n.id === "finale") this.licht = 1;
    },
    tipp(x, y) {
      if (this.fang(x, y, 100)) return;
      const n = NUMMERN[this.nr];
      if (this.hilft && n && n.knopf && (n.id === "ring" || !this.getan) && y < 1000) { this.tu(); return; }
      if (y > 400 && y < 980 && this.vorhang >= 1) { this.hops = 0.7; klang("wieher", { laut: 0.6 }); for (let i = 0; i < 2; i++) this.wirf(x, y - 60, rnd(-220, 220), rnd(-320, -160)); }
      stoss(x, y, GOLD, 9, 240);
    },
    zieh(x, y) { this.fang(x, y); },
    malen(B) {
      const t = this.t, n = NUMMERN[this.nr], id = n ? n.id : this.aus ? "aus" : "";
      const dunkel = id === "lampe" && this.licht < 0 ? min(0.72, t * 0.6) : id === "lampe" ? 0.5 : 0, hop = this.hops ? sin((this.hops / 0.7) * PI) * 70 : 0;
      if (this.vorhang > 0) {
        if (id === "vorhang") KAPLA.forEach((k, i) => ross(B, k, 520 + i * 280, 900 + (i % 2) * 20, 0, 0.4, { dir: i < 1 ? 1 : -1 }));
        if (id === "tanz") KAPLA.forEach((k, i) => { const a = t * 0.9 + (i / 3) * 2 * PI, h = t > 11 ? 0 : abs(sin(t * 4 + i)) * 46; if (t > 11) ross(B, k, 520 + i * 280, 905, hop, 0.4, { dir: 1, neig: 0.16 * sin(min(1, (t - 11) * 1.2) * PI * 0.5) }); else ross(B, k, 800 + cos(a) * 350, 880 + sin(a) * 52, h + hop, 0.38 + sin(a) * 0.04, { dir: sin(a) > 0 ? -1 : 1, tempo: 0.9, gang: t * 9 + i, luft: h > 26 ? 1 : 0, flug: 0.4 }); });
        if (id === "lampe") { if (dunkel) { B.ton("#120c30", dunkel); B.kasten(-400, 60, 2400, 900); B.norm(); } const a = t * 0.8; KAPLA.forEach((k, i) => { const w = a + i * 2.1, x = 800 + cos(w) * 330, y = 760 + sin(w * 1.3) * 110; ross(B, k, x, y, hop, 0.36, { dir: sin(w) > 0 ? -1 : 1, luft: 1, flug: 1, schlag: sin(t * 7 + i) * 0.6, hornlicht: 1 }); if (this.licht > 0) { B.ton(R.BOGEN[(i * 2 + floor(t)) % 7][0], 0.26, 1); const dx = x - (400 + i * 400), dy = y - 150; B.bild("~strahl", 400 + i * 400, 110, hypot(dx, dy) * 1.5, 0.5, 1, 1.1, Math.atan2(dy, dx) + PI / 2); schein(B, x, y - 60, 240, "#fff0c0", 0.18); } }); }
        if (id === "ring") this.ringNummer(B, t, hop);
        if (id === "babys") { ["baby-1", "baby-2", "baby-3"].forEach((b, i) => { const u = klemm((t - i * 0.7) / 2.2, 0, 1), x = misch(250, 560 + i * 240, u), roll = i === 1 && t > 6 && t < 7.6 ? ((t - 6) / 1.6) * 2 * PI : 0, h = abs(sin(t * 5 + i * 1.1)) * (u < 1 ? 46 : t > 8 ? 90 : 26) + hop; B.ton("#3a2418", 0.25); B.bild("~scheibe", x, 916, 150, 0.5, 0.5, 1, 0, 0.18); B.norm(); B.deck(min(1, u * 5)); B.bild(b, x, 916 - h, 210, 0.5, roll ? 0.6 : 1, 1, roll || sin(t * 5 + i) * 0.06); B.deck(1); }); B.norm(); ross(B, KAPLA[1], 1230, 900, 0, 0.4, { dir: -1 }); }
        if (id === "finale" || id === "aus") { for (let i = 0; i < 7; i++) { B.ton(R.BOGEN[i][0], 0.24, 1); B.bild("~strahl", 320 + i * 160, 960, 900, 0.5, 1, 0.5, sin(ST.zeit * 0.9 + i * 1.3) * 0.5); } B.norm(); KAPLA.forEach((k, i) => { const h = this.regen > 0 || id === "aus" ? abs(sin(ST.zeit * 4.4 + i)) * 70 : 0; ross(B, k, 560 + i * 250, 900 + (i % 2) * 18, h + hop, 0.4, { dir: i < 1 ? 1 : -1, luft: h > 30 ? 1 : 0, flug: 0.6, hornlicht: 1 }); }); ["baby-1", "baby-3"].forEach((b, i) => B.bild(b, 430 + i * 750, 935 - abs(sin(ST.zeit * 6 + i)) * 30, 150, 0.5, 1, i ? -1 : 1)); B.norm(); }
      }
      // Der geschlossene Vorhang: lauter Falten, die zur Seite rücken
      if (this.vorhang < 1) { const u = this.vorhang * this.vorhang * (3 - 2 * this.vorhang); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const br = 56 * (1 - u * 0.86), x = s < 0 ? 170 + i * br : 1430 - (i + 1) * br, w = sin(ST.zeit * 1.4 + i * 0.9) * 3, rand = s < 0 ? x + br / 2 : 1600 - x - br / 2, oben = max(150, 143 + (347 - rand) * 0.9); B.ton(i % 2 ? "#a8242f" : "#c0323c"); B.kasten(x - 1, oben, br + 2, 950 - oben + w); B.ton("#7d1a26", 0.5); B.kasten(x + br * 0.82, oben, br * 0.18, 950 - oben + w); B.ton("#f0c04a"); B.kasten(x - 1, 934 + w, br + 2, 22); } B.norm(); }
      // Helferknopf
      if (this.hilft && n && n.knopf && (!this.getan || (n.id === "ring" && !this.sprung && this.t - (this.zuletzt || 0) > 0.6))) {
        const [b, x, y0] = n.knopf, y = n.id === "ring" ? 850 : y0, g = 1 + 0.06 * sin(ST.zeit * 5);
        schein(B, x, y, 210, "#ffe28a", 0.6); B.ton("#4a3550", 0.3); B.bild("~scheibe", x + 3, y + 10, 210 * g, 0.5, 0.5); B.ton("#ffc83a"); B.bild("~scheibe", x, y, 210 * g, 0.5, 0.5); B.ton("#fffaf0"); B.bild("~scheibe", x, y, 184 * g, 0.5, 0.5); B.norm();
        if (b === "~pfeil") for (const s of [-1, 1]) { B.ton("#e8504f"); B.bild("~pfeil", x + s * 74, y, 74, 0.5, 1, 1, s * -PI / 2); B.norm(); } else B.bild(b, x, y, 130, 0.5, 0.5, 1, sin(ST.zeit * 3) * 0.08);
        pfeil(B, x, y - 128, 64);
      } else if (id === "finale") { B.bild("kanone", 380, 960, 190, 0.5, 1, 1, this.getan && t - this.tat < 0.4 ? -0.2 : 0); B.norm(); }
      for (const g of this.glitzer) { B.deck(g.liegt > 11 ? max(0, (14 - g.liegt) / 3) : 1); if (g.art === "~stern") B.ton("#ffd23e"); else B.norm(); B.bild(g.art, g.x, g.y + (g.liegt ? sin(g.t * 3) * 3 : 0), g.s, 0.5, 0.5, 1, g.liegt ? 0 : g.t * 2); B.deck(1); } B.norm();
      // Vorne: wer hilft, steht neben der Bühne; wer zuschaut, sitzt ganz nah davor
      const l = koepfe(), da = st().zwei ? 2 : 1, froh = this.regen > 0 || this.aus ? 1 : 0;
      if (this.hilft) for (let i = 0; i < da; i++) { const x = i ? 1290 : 300; B.ton("#1d2a1a", 0.3); B.bild("~scheibe", x, 1130, 120, 0.5, 0.5, 1, 0, 0.2); B.norm(); R.maedchen(B, l[i], x, 1130, froh * abs(sin(ST.zeit * 6 + i)) * 40, 0.48, { dir: i ? -1 : 1, zeit: ST.zeit + i, tempo: 0, gang: 0 }); B.norm(); }
      const rang = l.slice(this.hilft ? da : 0), mitte = (rang.length - 1) / 2;
      rang.forEach((m, i) => { const x = 800 + (i - mitte) * 170, y = 1216 - froh * abs(sin(ST.zeit * 6 + i * 1.3)) * 34 - (i % 2) * 14; R.kopfAllein(B, m, x, y, 0.3, sin(ST.zeit * 1.6 + i) * 0.06); B.norm(); if (!this.hilft && i < da) { B.bild("popcorn", x + 84, y + 6, 96, 0.5, 0.9, 1, 0.1); } }); B.norm();
    },
    ringNummer(B, t, hop) {
      const s = this.sprung, u = s ? s.t : 0, hin = this.getan % 2 === 1, x0 = hin ? 400 : 1200, x1 = hin ? 1200 : 400, x = s ? misch(x0, x1, u) : this.getan ? (this.getan % 2 ? 1200 : 400) : misch(200, 400, klemm(t / 1.5, 0, 1)), z = s ? sin(u * PI) * 270 : hop, dir = s ? (hin ? 1 : -1) : this.getan % 2 ? -1 : 1;
      const ringY = 560 + sin(t * 1.4) * 8, vorn = () => { B.norm(); B.teil("blumenring", 650, ringY - 150, 300, 300, 0, 0.5, 0, 1); }, hinten = () => { B.norm(); B.teil("blumenring", 650, ringY - 150, 300, 300, 0.5, 1, 0, 1); };
      ross(B, KAPLA[0], 1290, 870, 0, 0.34, { dir: -1 }); hinten(); ross(B, KAPLA[2], x, 900, z, 0.38, { dir, luft: s ? 1 : 0, flug: s ? 1 : 0.2, neig: s ? -cos(u * PI) * 0.3 * 1 : 0, tempo: !s && t < 1.5 ? 1 : 0, gang: t * 12 }); vorn();
      for (const q of [-1, 1]) { B.ton("#fff0b8", 0.8); B.kasten(800 + q * 128 - 2, 120, 4, ringY - 210); } B.norm();
    },
    nacht() {},
  };

  /* ---------------------------------------------------------------- *
   *  Filme: 1600 × 900, jede Szene mit einem Satz
   * ---------------------------------------------------------------- */
  const GS = { fell: "#fff3dc", mane: ["#ffd23e", "#ff9a3e"] }, LU = { fell: "#e9f6ff", mane: ["#4aa9dc", "#ff8fc4"] }, MA = { fell: "#ffe1ec", mane: ["#b07be0", "#ffc1d8"] };
  const HANG = [[400, 40], [640, 285], [960, 530], [1200, 745], [1350, 800]]; // der Weg den Berg hinunter, bis ins Heu
  const hang = (u) => { const k = klemm(u, 0, 1) * (HANG.length - 1), i = min(HANG.length - 2, floor(k)), v = k - i; return [misch(HANG[i][0], HANG[i + 1][0], v), misch(HANG[i][1], HANG[i + 1][1], v)]; };
  const bis = (t, a, b) => klemm((t - a) / (b - a), 0, 1);
  const weich = (u) => u * u * (3 - 2 * u);
  const fig = (B, n, x, y, h, o = {}) => { if (!o.ohne) { B.ton("#2a2030", 0.22); B.bild("~scheibe", x, y, h * 0.62, 0.5, 0.5, 1, 0, 0.16); } B.norm(); B.bild(n, x, y - (o.z || 0), h, 0.5, o.ay || 1, (o.dir || 1) * (n === "film-drache" ? -1 : 1), o.dreh || 0); B.norm(); }; // der Drache schaut auf seinem Bild nach links
  const geht = (B, n, x, y, h, t, o = {}) => fig(B, n, x, y, h, { z: abs(sin(t * 7)) * h * 0.07, dreh: sin(t * 7) * 0.05, ...o });
  const pf = (B, k, x, y, z, g, o) => { B.ton("#2a2030", 0.2); B.bild("~scheibe", x, y, 900 * g * 0.5, 0.5, 0.5, 1, 0, 0.14); ross(B, k, x, y, z, g, o); };
  const flug = (B, k, x, y, g, t, o = {}) => ross(B, k, x, y + sin(t * 1.7) * 22, 0, g, { luft: 1, flug: 1, schlag: sin(t * 7) * 0.6, neig: sin(t * 1.7 + 1.5) * -0.08, ...o });
  const sternchen = (B, t, n = 30, a = 1) => { for (let i = 0; i < n; i++) { const q = 0.5 + 0.5 * sin(t * 2 + i); B.ton("#fff6cc", q * a); B.bild("~funke", (i * 197.3) % 1600, (i * 91.7) % 620, 18 + 18 * q, 0.5, 0.5); } B.norm(); };
  const streusel = (B, t, n, y1 = 900) => { for (let i = 0; i < n; i++) { const u = (t * (0.16 + (i % 5) * 0.03) + i * 0.137) % 1; B.ton(R.BOGEN[i % 7][i % 2]); B.bild(i % 3 ? "~schnitz" : "~stern", (i * 173.7 + sin(t + i) * 30) % 1600, u * y1, 26, 0.5, 0.5, 1, t * 2 + i); } B.norm(); };
  const nachts = (B, a = 0.4) => { B.ton("#1a1446", a); B.kasten(0, 0, 1600, 900); B.norm(); };
  const wasser = (B, t, y = 640) => { for (let r = 0; r < 3; r++) for (let i = -1; i < 10; i++) { B.ton(["#8fd0da", "#5bb0c4", "#3f94ad"][r]); B.bild("~welle", i * 190 + ((t * (30 + r * 20)) % 190) + r * 80, y + r * 62 + sin(t * 2 + i) * 7, 96, 0.5, 0.94); } B.norm(); };
  const schiff = (B, x, y, t, o = {}) => { const d = sin(t * 1.6) * (o.w || 0.05), ho = sin(t * 2) * 10; B.norm(); for (const [k, dx] of o.gaeste || []) ross(B, k, x + dx, y - 96 + ho, 0, 0.2, { dir: 1, neig: d }); B.bild("film-schiff", x, y + ho, 400, 0.5, 1, 1, d); B.norm(); };
  const S = (s, b, m, o = {}) => ({ s, b, m, d: 8, ...o });
  const FILME = {
    ritter: { bild: "film-ritter", grund: "#cfe6f5", szenen: [
      S("ritter-1", "f-saal", (B, t) => { pf(B, GS, 800, 800, abs(sin(t * 2)) * 14, 0.5, { dir: sin(t * 0.7) > 0 ? 1 : -1, hornlicht: 1 }); }),
      S("ritter-2", "f-saal", (B, t) => { pf(B, GS, 1260, 800, 0, 0.44, { dir: -1 }); for (let i = 0; i < 3; i++) geht(B, "film-ritter", misch(-160, 330 + i * 230, bis(t, i * 0.5, 3.4 + i * 0.5)), 820, 270 - i * 18, t < 3.4 + i * 0.5 ? t + i : 0); }, { k: [[0.4, "klirr"], [1.4, "klirr"], [2.4, "klirr"]] }),
      S("ritter-3", "f-wiese", (B, t) => { for (let i = 0; i < 3; i++) geht(B, "film-ritter", misch(-100, 1500, t / 11) - i * 210 + 200, 790 + (i % 2) * 20, 250, t + i * 0.4); fig(B, "hase", 1250, 800, 110, { z: abs(sin(t * 6)) * 40, dir: -1 }); }, { k: [[0.6, "klirr"], [2, "klirr"], [3.6, "klirr"], [5, "klirr"]] }),
      S("ritter-15", "f-wiese", (B, t) => { for (let i = 0; i < 3; i++) fig(B, "film-ritter", 260 + i * 190, 800 + (i % 2) * 20, 240, { dreh: sin(t * 1.6 + i) * 0.03 }); const h = abs(sin(t * 5)); fig(B, "fuchs", 1120, 820, 210, { z: h * 40, dir: -1, dreh: sin(t * 10) * 0.09 }); for (let i = 0; i < 4; i++) { const u = (t * 0.6 + i / 4) % 1; B.ton("#ff9a3e", 1 - u); B.bild("~note", 1040 - u * 120 + sin(i * 2) * 60, 560 - u * 200, 50, 0.5, 0.5, 1, sin(t * 4 + i) * 0.3); } B.norm(); }, { k: [[0.4, "lach"], [2.6, "lach"], [5, "klirr"]] }),
      S("ritter-4", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) { const [x, y] = hang(1.05 - t * 0.085 + i * 0.16); geht(B, "film-ritter", x, y + 30, 170, t + i, { dir: -1, ohne: 1 }); } }, { k: [[1, "klirr"], [3, "klirr"], [5, "klirr"]] }),
      S("ritter-16", "f-berg", (B, t) => { const bissen = floor(bis(t, 1, 7) * 5); for (let i = 0; i < 3; i++) fig(B, "film-sitz", [860, 1350, 1500][i], 840, 220, { dir: i ? -1 : 1, z: abs(sin(t * 5 + i)) * 6 }); fig(B, "e-apfel", 1110, 840, 330 - bissen * 44, { ohne: 1, dreh: sin(t * 2) * 0.04 }); for (let i = 0; i < 7; i++) { const u = (t * 0.8 + i / 7) % 1; B.ton(i % 2 ? "#fff3cf" : "#e2504a", 1 - u); B.bild("~schnitz", 1050 - u * 120 + i * 20, 660 - sin(u * PI) * 90 + u * 120, 22, 0.5, 0.5, 1, t * 4 + i); } B.norm(); }, { k: [[1, "mampf"], [2.6, "mampf"], [4.2, "mampf"], [5.8, "mampf"]] }),
      S("ritter-5", "f-berg", (B, t) => { const [x, y] = hang(0.05), ab = bis(t, 4.6, 5.6); for (let i = 1; i < 3; i++) { const [a, b] = hang(0.28 + i * 0.16); fig(B, "film-ritter", a, b + 30, 170, { dir: -1, ohne: 1 }); } if (ab) fig(B, "film-fall", x + ab * 60, y + 60 - sin(ab * PI) * 60, 190, { ohne: 1, ay: 0.6, dreh: ab * 2 }); else fig(B, "film-ritter", x, y + 66, 190, { ohne: 1, z: t < 3.6 ? abs(sin(t * 6)) * 24 : 0, dreh: t > 3.6 ? sin(t * 16) * 0.14 : 0 }); }, { k: [[0.5, "juhu"], [4.6, "sprung"]] }),
      S("ritter-6", "f-berg", (B, t) => { const u = bis(t, 0.4, 5), [x, y] = hang(u * 0.96); if (u < 1) fig(B, "film-kugel", x, y - 24 - abs(sin(u * 15)) * 70 * (1 - u * 0.5), 180, { ohne: 1, ay: 0.5, dreh: u * 26 }); else { fig(B, "film-sitz", 1350, 800, 200, { ohne: 1, z: max(0, sin((t - 5) * 5)) * 46 * max(0, 1 - (t - 5)) }); for (let i = 0; i < 12; i++) { const v = t - 5, w = i * 0.55; if (v < 1.6) { B.ton("#e6b84e", 1 - v / 1.6); B.bild("~schnitz", 1350 + cos(w) * v * 260, 700 - sin(w) * v * 240 + v * v * 190, 34, 0.5, 0.5, 1, v * 6 + i); } } B.norm(); } }, { k: [[0.5, "wurf"], [1.6, "ab"], [2.8, "ab"], [4, "ab"], [5, "treffer"]] }),
      S("ritter-7", "f-berg", (B, t) => { fig(B, "film-sitz", 1400, 810, 170, { ohne: 1 }); const u = bis(t, 2.6, 6.6), [x, y] = hang(0.18 + u * 0.76); if (!u) geht(B, "film-ritter", misch(440, 530, t / 2.6), 190 + t * 22, 180, t, { ohne: 1 }); else if (u < 1) fig(B, "film-fall", x, y - 20 - abs(sin(u * 11)) * 90, 200, { ohne: 1, ay: 0.55, dreh: u * 17 }); else fig(B, "film-sitz", 1230, 800, 180, { ohne: 1, dir: -1 }); const [a, b] = hang(0.1); if (t < 99) fig(B, "film-ritter", a - 30, b + 40, 150, { ohne: 1, dir: 1 }); }, { d: 9, k: [[2.6, "sprung"], [3.8, "ab"], [5, "ab"], [6.6, "treffer"]] }),
      S("ritter-8", "f-berg", (B, t) => { fig(B, "film-sitz", 1420, 810, 170, { ohne: 1 }); fig(B, "film-sitz", 1240, 820, 170, { ohne: 1, dir: -1 }); const u = bis(t, 0.8, 5.4), [x, y] = hang(u * 0.84); fig(B, "film-sitz", x, y + 30 - abs(sin(u * 20)) * 16, 180, { ohne: 1, dreh: u < 1 ? 0.5 + sin(t * 20) * 0.05 : 0 }); if (u > 0 && u < 1) for (let i = 1; i < 5; i++) { const [a, b] = hang(max(0, u * 0.84 - i * 0.04)); B.ton("#efe6da", 0.7 - i * 0.14); B.bild("~wolke", a, b, 60 + i * 16, 0.5, 0.6); } B.norm(); }, { k: [[0.8, "wurf"], [2, "fluegel"], [5.4, "treffer"]] }),
      S("ritter-9", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) { fig(B, "film-sitz", 960 + i * 210, 820, 230, { dir: i === 1 ? -1 : 1, dreh: sin(t * 1.6 + i) * 0.05 }); for (let q = 0; q < 4; q++) { const w = t * 2.4 + q * 1.57; B.ton("#ffd23e"); B.bild("~stern", 960 + i * 210 + cos(w) * 76, 575 + sin(w) * 20, 34, 0.5, 0.5, 1, w); } } B.norm(); }, { k: [[0.5, "funkeln"], [3, "lach"]] }),
      S("ritter-17", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) { const [x, y] = hang(0.98 - t * 0.105 + i * 0.13); geht(B, "film-ritter", x, y + 30, 180, t * 1.3 + i, { dir: -1, ohne: 1 }); } }, { k: [[0.4, "juhu"], [1.4, "klirr"], [3, "klirr"], [4.6, "klirr"], [6.2, "klirr"]] }),
      S("ritter-18", "f-berg", (B, t) => { const wackel = bis(t, 3, 7); for (let i = 0; i < 3; i++) fig(B, "film-ritter", 300 + i * 105, 110 + i * 62, 190, { ohne: 1, dreh: sin(t * 9 + i * 0.5) * 0.17 * wackel, z: -20 }); B.ton("#ffe28a", 0.8); for (let i = 0; i < 2; i++) B.bild("~funke", 352 + i * 105, 44 + i * 62 + 20, 44 + 10 * sin(t * 6), 0.5, 0.5); B.norm(); }, { k: [[3.4, "wind"], [5.4, "klirr"], [6.4, "klirr"], [7.2, "klirr"]] }),
      S("ritter-19", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) { const u = bis(t, 0.3 + i * 0.35, 6 + i * 0.5), [x, y] = hang(0.04 + u * 0.94); if (u < 1) fig(B, ["film-kugel", "film-fall", "film-sitz"][i], x, y - 30 - abs(sin(u * 14 + i)) * 80 * (1 - u * 0.4), 180, { ohne: 1, ay: 0.55, dreh: i === 2 ? 0.5 + sin(t * 18) * 0.06 : u * (22 - i * 4) }); else fig(B, "film-sitz", 1390 - i * 170, 820, 190, { ohne: 1, dir: i ? -1 : 1 }); } B.norm(); }, { d: 9, k: [[0.4, "sprung"], [1.4, "ab"], [2.4, "ab"], [3.4, "ab"], [4.6, "ab"], [6, "treffer"], [6.9, "treffer"]] }),
      S("ritter-20", "f-meer", (B, t) => { for (let i = 0; i < 3; i++) { const u = bis(t, 0.3 + i * 1.2, 2 + i * 1.2), x = misch(-100, 560 + i * 260, u), v = t - 2 - i * 1.2; if (u < 1) fig(B, i % 2 ? "film-fall" : "film-kugel", x, misch(420, 780, u * u) - sin(u * PI) * 190, 190, { ohne: 1, ay: 0.55, dreh: u * 12 }); else { fig(B, "film-sitz", x, 850 + sin(t * 3 + i) * 12 + max(0, 1 - v) * 90, 190, { ohne: 1, dreh: sin(t * 2 + i) * 0.08 }); if (v < 1) for (let q = 0; q < 9; q++) { B.ton("#bdeaf2", 1 - v); B.bild("~tropfen", x + (q - 4) * v * 84, 770 - sin(v * PI) * (150 + (q % 3) * 60), 42, 0.5, 0.5); } } } wasser(B, t, 770); }, { k: [[0.3, "wurf"], [2, "platsch"], [3.2, "platsch"], [4.4, "platsch"]] }),
      S("ritter-21", "f-meer", (B, t) => { for (let i = 0; i < 3; i++) { const x = misch(-120, 1240, t / 9) - i * 330 + 260, h = sin(t * 2.2 + i) * 34, d = cos(t * 2.2 + i) * -0.12; fig(B, "film-sitz", x - 10, 640 + h, 170, { ohne: 1, dreh: d }); fig(B, "delfin", x, 760 + h, 210, { ohne: 1, ay: 0.6, dreh: d }); } wasser(B, t, 770); }, { k: [[0.6, "platsch"], [2.4, "juhu"], [5, "platsch"]] }),
      S("ritter-10", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) fig(B, "film-sitz", 1030 + i * 190, 830, 200, { dir: -1 }); flug(B, GS, misch(-200, 720, weich(bis(t, 0, 4.5))), misch(300, 620, weich(bis(t, 0, 4.5))), 0.42, t, { hornlicht: 1 }); }, { k: [[0.3, "fluegel"], [2, "wieher"]] }),
      S("ritter-11", "f-berg", (B, t) => { const u = weich(bis(t, 3, 8)), x = misch(880, 480, u), y = misch(790, 330, u); for (let i = 0; i < 2; i++) fig(B, "film-sitz", 1150 + i * 200, 830, 200, { dir: -1 }); ross(B, GS, x, y + sin(t * 2) * 8, 0, 0.42, { dir: -1, luft: u ? 1 : 0, flug: u ? 1 : 0.2, schlag: sin(t * 7) * 0.5 }); fig(B, "film-sitz", x + 10, y - 190 + sin(t * 2) * 8, 150, { ohne: 1, dir: -1 }); }, { k: [[1, "sprung"], [3, "fluegel"]] }),
      S("ritter-12", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) { const x = ((t * 190 + i * 620) % 2200) - 300, y = 420 + i * 90; flug(B, [GS, LU, MA][i], x, y, 0.3, t + i); fig(B, "film-sitz", x - 6, y - 128 + sin((t + i) * 1.7) * 22, 110, { ohne: 1 }); } }, { k: [[0.2, "fluegel"], [3, "juhu"]] }),
      S("ritter-22", "f-meer", (B, t) => { for (let i = 0; i < 3; i++) { const x = 420 + i * 380 + sin(t * 0.5 + i) * 60, y = 330 + (i % 2) * 130; flug(B, [GS, LU, MA][i], x, y, 0.3, t + i); fig(B, "film-sitz", x - 6, y - 128 + sin((t + i) * 1.7) * 22, 110, { ohne: 1 }); } for (let i = 0; i < 4; i++) { B.ton("#ffffff", 0.7); B.bild("~wolke", 1700 - ((t * 110 + i * 470) % 2000), 520 + (i % 2) * 130, 150, 0.5, 0.5); } B.norm(); schiff(B, misch(200, 900, t / 9), 830, t * 0.8); wasser(B, t, 790); }, { k: [[0.3, "fluegel"], [3, "fluegel"], [5.6, "juhu"]] }),
      S("ritter-13", "f-wiese", (B, t) => { B.ton("#8f9aa0"); B.bild("~scheibe", 800, 960, 1500, 0.5, 0.5, 1, 0, 0.5); B.norm(); fig(B, "fahne", 800, 640, 360, { dreh: sin(t * 2) * 0.03, ohne: 1 }); for (let i = 0; i < 3; i++) { const x = 480 + i * 220 + (i ? 120 : 0); fig(B, "film-sitz", x, 790, 220, { dir: i ? -1 : 1, z: abs(sin(t * 3 + i)) * 8 }); fig(B, "e-schoggi", x + (i ? -70 : 70), 700 + sin(t * 4 + i) * 10, 80, { ohne: 1, ay: 0.5 }); } pf(B, GS, 1300, 800, 0, 0.4, { dir: -1 }); }, { k: [[1, "mampf"], [3, "mampf"], [5, "mampf"]] }),
      S("ritter-23", "f-berg", (B, t) => { for (let i = 0; i < 3; i++) { const u = bis(t, 0.6 + i * 1.3, 4.6 + i * 1.3), [x, y] = hang(0.03 + u * (0.93 - i * 0.12)); if (t < 0.6 + i * 1.3) continue; B.norm(); B.ton(["#e2504a", "#4aa9dc", "#ffc83a"][i]); B.bild("~scheibe", x, y + 26, 170, 0.5, 0.5, 1, 0.5 * (u < 1 ? 1 : 0), 0.3); B.norm(); fig(B, "film-sitz", x, y + 22 - (u < 1 ? abs(sin(t * 12)) * 8 : 0), 180, { ohne: 1, dreh: u < 1 ? 0.42 + sin(t * 14) * 0.04 : 0 }); if (u < 1) for (let q = 1; q < 6; q++) { B.ton(R.BOGEN[(q + i) % 7][0], 0.9 - q * 0.14); B.bild("~stern", x - q * 34, y - q * 26 + sin(t * 9 + q) * 10, 34 - q * 3, 0.5, 0.5, 1, t * 3); } } B.norm(); }, { d: 9, k: [[0.6, "wurf"], [1.9, "juhu"], [3.2, "wurf"], [4.6, "schatz"], [5.9, "schatz"], [7.2, "juhu"]] }),
      S("ritter-24", "f-wiese", (B, t) => { const x = misch(200, 1500, t / 10); pf(B, GS, x, 800, 0, 0.42, { tempo: 0.7, gang: t * 7 }); for (let i = 0; i < 3; i++) geht(B, "film-ritter", x - 240 - i * 170, 800 + (i % 2) * 20, 220, t + i * 0.4); for (let i = 0; i < 5; i++) { const u = (t * 0.3 + i / 5) % 1; B.ton(R.BOGEN[i][0], 1 - u); B.bild("~note", x - 300 + i * 90 - u * 80, 480 - u * 220, 56, 0.5, 0.5, 1, sin(t * 3 + i) * 0.3); } B.norm(); }, { k: [[0.4, "klirr"], [2, "wieher"], [4, "klirr"], [6, "klirr"]] }),
      S("ritter-14", "f-saal", (B, t) => { for (let i = 0; i < 3; i++) fig(B, "film-ritter", 420 + i * 200, 820, 250, { z: abs(sin(t * 5 + i)) * 60, dir: i % 2 ? -1 : 1, dreh: sin(t * 5 + i) * 0.1 }); pf(B, GS, 1180, 810, abs(sin(t * 4)) * 40, 0.46, { dir: -1, hornlicht: 1 }); streusel(B, t, 46); }, { d: 9, k: [[0.3, "fanfare"], [4, "juhu"]] }),
    ] },
    mond: { bild: "mond", grund: "#4a4488", szenen: [
      S("mond-1", "f-wald", (B, t) => { pf(B, MA, 960, 800, 0, 0.46, { dir: -1 }); fig(B, "baby-1", 620, 810, 180, { z: abs(sin(t * 4)) * 18 }); }),
      S("mond-2", "f-wald", (B, t) => { fig(B, "mond", 946, 168, 250, { ohne: 1, ay: 0.5, dreh: sin(t) * 0.04 }); fig(B, "baby-1", 560, 810, 220, { dreh: -0.1 + sin(t * 2) * 0.03 }); sternchen(B, t, 24); }),
      S("mond-3", "f-wald", (B, t) => { fig(B, "mond", 946, 168, 250, { ohne: 1, ay: 0.5 }); const h = abs(sin(t * 2.6)); fig(B, "baby-1", 600 + t * 30, 810, 210, { z: h * 200 }); sternchen(B, t, 24); }, { k: [[0.2, "sprung"], [1.4, "sprung"], [2.6, "sprung"], [3.8, "sprung"]] }),
      S("mond-15", "f-wald", (B, t) => { fig(B, "mond", 946, 168, 250, { ohne: 1, ay: 0.5 }); fig(B, "stumpf", 720, 820, 300); const u = weich(bis(t, 1.2, 2.4)), s = bis(t, 3, 4); fig(B, "baby-1", misch(420, 720, u), misch(810, 560, u), 210 + s * 46 * (0.6 + 0.4 * sin(t * 3)), { ohne: 1, z: sin(u * PI) * 130, dreh: -0.14 * s }); sternchen(B, t, 24); }, { k: [[1.2, "sprung"], [3, "funkeln"]] }),
      S("mond-16", "f-wald", (B, t) => { const an = bis(t, 4.4, 5); fig(B, "mond", 946, 168, 250 + 26 * an * abs(sin(t * 4)), { ohne: 1, ay: 0.5, dreh: sin(t * 5) * 0.06 * an }); if (an) schein(B, 946, 168, 300, "#ffd9ec", 0.5 * an); fig(B, "baby-1", 560, 810, 220, { dreh: -0.1 }); for (let i = 0; i < 3; i++) { const u = bis(t, 1 + i * 0.7, 4 + i * 0.7); if (u > 0 && u < 1) { B.ton("#ff7fb5"); B.bild("~herz", misch(620, 930, u), misch(650, 190, u) - sin(u * PI) * 60, 66, 0.5, 0.5, 1, sin(t * 4 + i) * 0.2); } } B.norm(); sternchen(B, t, 24); }, { k: [[1, "funkeln"], [1.7, "funkeln"], [2.4, "funkeln"], [4.4, "verwandlung"]] }),
      S("mond-4", "f-wald", (B, t) => { fig(B, "eule", 1060, 520, 230, { ohne: 1, dreh: sin(t * 2) * 0.06 }); fig(B, "stumpf", 1060, 800, 300); fig(B, "baby-1", 640, 810, 200, { z: abs(sin(t * 3)) * 10 }); }, { k: [[0.4, "eule"], [4, "eule"]] }),
      S("mond-17", "f-wald", (B, t) => { const u = t / 8 * 2 * PI, x = 800 + cos(u) * 420, y = 330 + sin(u) * 120; fig(B, "eule", x, y, 240, { ohne: 1, ay: 0.5, dir: sin(u) > 0 ? -1 : 1, dreh: sin(t * 8) * 0.16 }); for (let i = 1; i < 6; i++) { B.ton("#fff6cc", 0.7 - i * 0.12); B.bild("~funke", 800 + cos(u - i * 0.16) * 420, 330 + sin(u - i * 0.16) * 120, 46, 0.5, 0.5); } B.norm(); fig(B, "baby-1", 780, 820, 210, { dir: cos(u) > 0 ? 1 : -1, z: abs(sin(t * 3)) * 12 }); }, { k: [[0.3, "eule"], [1, "fluegel"], [3, "fluegel"], [5, "fluegel"]] }),
      S("mond-5", "f-wiese", (B, t) => { const u = (t % 3.4) / 3.4, z = u < 0.6 ? sin((u / 0.6) * PI) * 180 : 0; fig(B, "baby-1", 400 + t * 80, 800, 210, { z, dreh: u > 0.4 && u < 0.75 ? 0.5 : sin(t * 16) * 0.08 * (z > 20 ? 1 : 0) }); if (u > 0.6 && u < 0.85) { B.ton("#8fd07a"); for (let i = 0; i < 7; i++) B.bild("~blatt", 400 + t * 80 + (i - 3) * 34, 780 - (u - 0.6) * 300 * (1 + (i % 3)), 34, 0.5, 0.5, 1, i); B.norm(); } }, { k: [[0.2, "fluegel"], [2, "ab"], [3.6, "fluegel"], [5.4, "ab"]] }),
      S("mond-18", "f-wiese", (B, t) => { [["baby-2", 1180, 0.4], ["baby-3", 1420, 1]].forEach(([n, x, a], i) => { const u = weich(bis(t, a, a + 2.4)); fig(B, n, misch(1800, x - 250, u), 810, 200, { dir: -1, z: abs(sin(t * 6 + i)) * (t > 3.6 ? 90 : 36) }); }); fig(B, "baby-1", 480, 810, 210, { z: abs(sin(t * 6)) * (t > 3.6 ? 90 : 14) }); }, { k: [[0.4, "wieher"], [3.6, "juhu"], [5, "fluegel"]] }),
      S("mond-19", "f-wiese", (B, t) => { fig(B, "ballen", 420, 830, 320); for (let i = 0; i < 3; i++) { const a = 0.6 + i * 1.9, u = bis(t, a, a + 1.9), x = misch(420, 820 + i * 240, u), y = misch(540, 820, u * u) - sin(u * PI) * 170; if (!u) fig(B, `baby-${i + 1}`, 190 - (i - 1) * 50 + (t > a - 0.6 ? 180 : 0), t > a - 0.6 ? 560 : 830, 180, { ohne: 1, z: abs(sin(t * 5 + i)) * 20 }); else fig(B, `baby-${i + 1}`, x, y, 200, { ohne: u < 1 ? 1 : 0, dreh: u < 1 ? sin(t * 18) * 0.12 : 0, z: u < 1 ? 0 : abs(sin(t * 5 + i)) * 30 }); } }, { d: 9, k: [[0.6, "sprung"], [2.5, "sprung"], [4.4, "sprung"], [6.6, "juhu"]] }),
      S("mond-6", "f-wiese", (B, t) => { fig(B, "baby-1", 800, 800, 220, { z: 20 + abs(sin(t * 5)) * 40 }); for (let i = 0; i < 7; i++) { const w = t * 1.1 + i * 0.9; B.norm(); B.bild("falter", 800 + cos(w) * (300 + i * 20), 480 + sin(w * 1.3) * 190, 90, 0.5, 0.5, 0.4 + 0.6 * abs(sin(t * 9 + i)), sin(w) * 0.3); } B.norm(); }),
      S("mond-7", "f-wiese", (B, t) => { const u = weich(bis(t, 0.5, 5)); fig(B, "baby-1", misch(240, 1300, t / 9), 800, 220, { z: u * 360 + sin(t * 3) * 20 * u, dreh: -0.16 * u }); for (let i = 0; i < 12; i++) { B.ton(R.BOGEN[i % 7][1]); B.bild("~bluete", 80 + i * 130, 830 + (i % 2) * 24, 62, 0.5, 0.5, 1, sin(t + i) * 0.2); } B.norm(); }, { k: [[0.5, "fluegel"], [1.4, "juhu"]] }),
      S("mond-20", "f-wiese", (B, t) => { fig(B, "baby-1", misch(200, 1400, t / 9), 300 + sin(t * 2) * 30, 200, { ohne: 1, dreh: sin(t * 2) * 0.1 }); [["hase", 420, 170], ["igel", 760, 110], ["reh", 1100, 250]].forEach(([n, x, h], i) => fig(B, n, x, 830, h, { z: abs(sin(t * 5 + i)) * 46, dir: misch(200, 1400, t / 9) > x ? 1 : -1 })); }, { k: [[0.3, "fluegel"], [1.6, "juhu"], [4.4, "fluegel"]] }),
      S("mond-8", "f-meer", (B, t) => { fig(B, "baby-1", misch(-100, 1500, t / 9), 420 - sin(bis(t, 1, 8) * PI) * 200, 220, { ohne: 1, dreh: sin(t * 2) * 0.1 }); fig(B, "delfin", 1100, 800 - max(0, sin(t * 1.8)) * 230, 170, { ohne: 1, dreh: cos(t * 1.8) * -0.6 }); }, { k: [[0.3, "fluegel"], [1.6, "platsch"], [5, "platsch"]] }),
      S("mond-21", "f-meer", (B, t) => { nachts(B, 0.18); const h = sin(t * 2) * 16; fig(B, "delfin", 560, 780 + h, 250, { ohne: 1, ay: 0.6, dreh: -0.4 + sin(t * 2) * 0.05 }); fig(B, "baby-1", 1000, 560 + sin(t * 2.4) * 24, 220, { ohne: 1, dir: -1 }); if (t > 3.6) { const u = bis(t, 3.6, 4.3); B.ton("#fffaf0", u); B.bild("~blase", 1180, 330, 220 * u, 0.5, 0.5); B.norm(); B.deck(u); B.bild("mond", 1180, 325, 150 * u, 0.5, 0.5); B.deck(1); } B.norm(); wasser(B, t, 770); }, { k: [[0.4, "platsch"], [3.6, "funkeln"]] }),
      S("mond-22", "f-wald", (B, t) => { nachts(B, 0.5); sternchen(B, t, 40); for (let i = 0; i < 5; i++) { const an = bis(t, 0.8 + i * 1.1, 1.4 + i * 1.1), x = 240 + i * 280, y = 420 + (i % 2) * 130 + sin(t * 2 + i) * 20; if (an) { schein(B, x, y, 260, ["#ffe28a", "#ff9ecb", "#9fe6ff", "#c9a2ff", "#a6f0b0"][i], 0.75 * an); B.norm(); } fig(B, i % 2 ? "fee" : "elfe", x, y, 170, { ohne: 1, ay: 0.5, dir: i > 2 ? -1 : 1 }); } fig(B, "baby-1", 800, 840, 200, { z: abs(sin(t * 3)) * 14 }); }, { k: [[0.8, "ton"], [1.9, "ton"], [3, "ton"], [4.1, "ton"], [5.2, "funkeln"]] }),
      S("mond-9", "f-wald", (B, t) => { nachts(B, 0.5); B.ton("#1c1650"); B.kasten(0, 0, 1600, 900); sternchen(B, t, 60); for (let i = 0; i < 8; i++) { B.ton("#8f88c9", 0.5); B.bild("~wolke", (i * 260) % 1700, ((i * 190 + t * 130) % 1100) - 80, 170, 0.5, 0.5); } B.norm(); fig(B, "baby-1", 800 + sin(t) * 120, 560, 230, { ohne: 1, dreh: -0.3 }); fig(B, "lachstern", 380, ((t * 120) % 1100) - 100, 110, { ohne: 1 }); fig(B, "lachstern", 1230, ((t * 120 + 500) % 1100) - 100, 90, { ohne: 1 }); }, { k: [[0.3, "fluegel"], [3, "funkeln"]] }),
      S("mond-23", "f-wald", (B, t) => { B.ton("#1c1650"); B.kasten(0, 0, 1600, 900); sternchen(B, t, 60); const h = sin(t * 1.4) * 14; B.ton("#8f88c9", 0.6); B.bild("~wolke", 300, 250 + h, 260, 0.5, 0.5); B.bild("~wolke", 1330, 690 - h, 300, 0.5, 0.5); B.norm(); const u = weich(bis(t, 0, 2)); fig(B, "baby-1", 790, misch(200, 640, u) + h, 230, { ohne: 1, dreh: u < 1 ? 0.1 : sin(t * 1.4) * 0.03 }); B.ton("#f4efff"); B.bild("~wolke", 800, 700 + h + bis(t, 1.8, 2.2) * 24, 620, 0.5, 0.5); B.norm(); }, { k: [[0.3, "fluegel"], [2, "ab"], [4, "funkeln"]] }),
      S("mond-10", "f-wald", (B, t) => { B.ton("#1c1650"); B.kasten(0, 0, 1600, 900); sternchen(B, t, 60); fig(B, "mond", 950, 480, 640, { ohne: 1, ay: 0.5, dreh: sin(t * 0.8) * 0.03 }); fig(B, "baby-1", misch(100, 480, weich(bis(t, 0, 4))), 600, 200, { ohne: 1 }); }, { k: [[1, "verwandlung"]] }),
      S("mond-11", "f-wald", (B, t) => { B.ton("#1c1650"); B.kasten(0, 0, 1600, 900); sternchen(B, t, 60); fig(B, "mond", 950, 480, 640, { ohne: 1, ay: 0.5, dreh: sin(t * 9) * 0.03 * bis(t, 3, 3.4) }); fig(B, "baby-1", 560 + sin(t * 5) * 14, 600, 210, { ohne: 1 }); for (let i = 0; i < 6; i++) { const u = (t * 0.4 + i / 6) % 1; B.ton("#ff9ecb", 1 - u); B.bild("~herz", 640 + sin(i * 2) * 80, 420 - u * 260, 60, 0.5, 0.5); } B.norm(); }, { k: [[3, "lach"]] }),
      S("mond-24", "f-wald", (B, t) => { B.ton("#1c1650"); B.kasten(0, 0, 1600, 900); sternchen(B, t, 60); const g = [330, 800, 1270][floor(t / 1.9) % 3], u = (t % 1.9) / 1.9, z = sin(u * PI); fig(B, "mond", 800, 230 + sin(t) * 10, 300, { ohne: 1, ay: 0.5, dreh: (g - 800) / 3000 }); fig(B, "baby-1", g, 800 - z * 190, 210, { ohne: 1, dreh: sin(t * 9) * 0.05 }); for (const [i, x] of [330, 800, 1270].entries()) { B.ton(i % 2 ? "#e9e2ff" : "#d8d0f8"); B.bild("~wolke", x, 770 + sin(t * 1.5 + i) * 8, 430, 0.5, 0.5); } B.norm(); }, { d: 9, k: [[0.3, "lach"], [2.2, "juhu"], [4.1, "lach"], [6, "juhu"]] }),
      S("mond-25", "f-wald", (B, t) => { B.ton("#1c1650"); B.kasten(0, 0, 1600, 900); sternchen(B, t, 60); fig(B, "mond", 950, 480, 640, { ohne: 1, ay: 0.5, dreh: sin(t * 0.8) * 0.03 }); const w = t > 3.2; fig(B, w ? "babyschlaf-1" : "baby-1", w ? 800 : 560, w ? 400 : 620, w ? 170 : 210, { ohne: 1, dreh: w ? 0 : sin(t * 1.5) * 0.08 }); if (w) for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; R.zeichenZ(B, 890 + u * 110, 250 - u * 170, 40 + u * 40, 1 - u); } B.norm(); }, { k: [[1, "funkeln"]] }),
      S("mond-12", "f-wald", (B, t) => { nachts(B, 0.25); const u = weich(bis(t, 0, 7)), x = misch(1300, 620, u), y = misch(120, 640, u); for (let i = 1; i < 9; i++) { B.ton("#ffe28a", 0.6 - i * 0.06, 1); B.bild("~funke", x + i * 46 * (1 - u * 0.5), y - i * 34, 60, 0.5, 0.5); } B.norm(); fig(B, "lachstern", x, y, 230, { ohne: 1, ay: 0.5, dreh: sin(t) * 0.1 }); fig(B, "babyschlaf-1", x, y - 70, 130, { ohne: 1 }); }, { k: [[0.4, "funkeln"]] }),
      S("mond-13", "f-wald", (B, t) => { nachts(B, 0.2); fig(B, "strohbett", 640, 830, 200); fig(B, "babyschlaf-1", 640, 770, 150, { ohne: 1 }); pf(B, MA, 1000, 810, 0, 0.46, { dir: -1, neig: 0.1 + sin(t) * 0.04 }); const u = (t * 0.3) % 1; B.ton("#ff9ecb", 1 - u); B.bild("~herz", 780, 560 - u * 180, 70, 0.5, 0.5); B.norm(); }),
      S("mond-14", "f-wald", (B, t) => { nachts(B, 0.3); fig(B, "mond", 946, 168, 250, { ohne: 1, ay: 0.5 }); fig(B, "strohbett", 640, 830, 200); fig(B, "babyschlaf-1", 640, 770, 150, { ohne: 1 }); for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; R.zeichenZ(B, 720 + u * 110, 620 - u * 190, 40 + u * 40, 1 - u); } sternchen(B, t, 30); }, { d: 9 }),
    ] },
    drache: { bild: "film-drache", grund: "#cfeed6", szenen: [
      S("drache-1", "f-meer", (B, t) => { schiff(B, misch(200, 860, t / 9), 790, t, { gaeste: [[LU, -60], [MA, 80]] }); wasser(B, t, 760); }, { k: [[0.6, "platsch"]] }),
      S("drache-2", "f-meer", (B, t) => { schiff(B, 800, 800, t, { gaeste: [[LU, -110], [MA, 130]] }); schein(B, 810, 590, 190, "#ffe28a", 0.6); fig(B, "glitzersack", 810, 690 + sin(t * 2) * 10, 190, { ohne: 1 }); wasser(B, t, 770); }, { k: [[0.6, "funkeln"]] }),
      S("drache-15", "f-meer", (B, t) => { schiff(B, 760, 800, t, { gaeste: [[LU, -60], [MA, 80]] }); for (let i = 0; i < 6; i++) { const u = (t * 0.28 + i / 6) % 1; B.ton(R.BOGEN[i][0], 1 - u); B.bild("~note", 820 + sin(i * 2.4) * 240, 440 - u * 320, 70, 0.5, 0.5, 1, sin(t * 3 + i) * 0.3); } B.norm(); for (let i = 0; i < 3; i++) { const q = (t * 0.4 + i / 3) % 1; if (q < 0.6) fig(B, "e-fisch", 260 + i * 520 + q * 120, 830 - sin((q / 0.6) * PI) * 240, 100, { ohne: 1, ay: 0.5, dir: -1, dreh: (q / 0.6 - 0.5) * 1.6 }); } wasser(B, t, 770); }, { k: [[0.3, "ton"], [1, "ton"], [1.7, "ton"], [2.4, "ton"], [3.6, "platsch"], [5.6, "platsch"]] }),
      S("drache-3", "f-meer", (B, t) => { schiff(B, 560, 800, t, { gaeste: [[LU, -60], [MA, 80]] }); wasser(B, t, 770); const u = weich(bis(t, 1, 5)); fig(B, "film-drache", misch(1800, 1180, u), 480 + sin(t * 3) * 26, 330, { ohne: 1, dir: -1, dreh: sin(t * 3) * 0.05 }); }, { k: [[1, "fluegel"], [2, "fluegel"], [3, "fluegel"]] }),
      S("drache-4", "f-meer", (B, t) => { const n = bis(t, 2.4, 2.7), w = n ? 0.3 : 0.05; schiff(B, 560 - n * 60, 800, t * (n ? 2 : 1), { w, gaeste: [[LU, -60], [MA, 80]] }); wasser(B, t, 770); fig(B, "film-drache", 1180, 480, 340, { ohne: 1, dir: -1, dreh: t < 2.4 ? 0.2 * bis(t, 0.8, 2.3) : -0.18 }); if (n) for (let i = 0; i < 10; i++) { const u = ((t - 2.4) * 0.9 + i * 0.09) % 1; B.ton("#ffffff", 0.8 * (1 - u)); B.bild("~wolke", 1040 - u * 520, 400 + sin(i * 3) * 60 + u * 130, 60 + u * 110, 0.5, 0.5); } B.norm(); }, { k: [[2.4, "wurf"], [2.6, "feuer"]] }),
      S("drache-5", "f-meer", (B, t) => { schiff(B, 560, 800, t * 1.3, { w: 0.14, gaeste: [[LU, -60], [MA, 80]] }); const u = bis(t, 0.8, 2.6); if (u < 1) fig(B, "glitzersack", misch(640, 900, u), misch(560, 800, u * u) - sin(u * PI) * 160, 140, { ohne: 1, ay: 0.5, dreh: u * 5 }); wasser(B, t, 770); if (u >= 1) { const v = t - 2.6; for (let i = 0; i < 9; i++) { B.ton("#bdeaf2", max(0, 1 - v)); B.bild("~tropfen", 900 + (i - 4) * v * 90, 770 - sin(min(1, v) * PI) * (160 + (i % 3) * 60), 44, 0.5, 0.5); } } B.norm(); }, { k: [[0.8, "wurf"], [2.6, "platsch"]] }),
      S("drache-6", "f-meer", (B, t) => { wasser(B, t, 700); fig(B, "wolkeninsel", 900, 740, 260, { ohne: 1 }); fig(B, "film-drache", 900, 640, 420, { ohne: 1, dir: -1, dreh: 0.08 + sin(t * 1.4) * 0.03 }); for (let i = 0; i < 2; i++) { const u = (t * 0.7 + i * 0.5) % 1; B.ton("#8fd6ee", 1 - u); B.bild("~tropfen", 750 - i * 20, 400 + u * 260, 46, 0.5, 0.5); } B.norm(); }),
      S("drache-16", "f-meer", (B, t) => { wasser(B, t, 700 - bis(t, 1, 8) * 60); fig(B, "wolkeninsel", 900, 740, 260, { ohne: 1 }); fig(B, "film-drache", 900, 640, 420, { ohne: 1, dir: -1, dreh: 0.12 + sin(t * 5) * 0.03 }); for (let i = 0; i < 7; i++) { const u = (t * 0.7 + i / 7) % 1; B.ton("#8fd6ee", 1 - u * 0.6); B.bild("~tropfen", 750 - (i % 4) * 26, 390 + u * 330, 62, 0.5, 0.5); } B.norm(); }, { k: [[1, "platsch"], [3, "platsch"], [5, "platsch"]] }),
      S("drache-7", "f-meer", (B, t) => { schiff(B, 480, 800, t, { gaeste: [[LU, -60], [MA, 80]] }); wasser(B, t, 770); fig(B, "film-drache", 1180, 560 + sin(t * 3) * 20, 360, { ohne: 1, dir: -1 }); for (let i = 0; i < 4; i++) { const u = (t * 0.35 + i / 4) % 1; B.ton("#ff9ecb", 1 - u); B.bild("~herz", 830 + sin(i * 2) * 60, 560 - u * 260, 54, 0.5, 0.5); } B.norm(); }, { k: [[4, "juhu"]] }),
      S("drache-17", "f-meer", (B, t) => { schiff(B, 420, 800, t, { gaeste: [[LU, -60], [MA, 80]] }); wasser(B, t, 770); const u = bis(t, 3.4, 4.6), x = 1100, y = misch(820, 380, weich(u)); fig(B, "film-drache", x, misch(700, 520, u) + sin(t * 3) * 14, 360, { ohne: 1, dir: -1, dreh: 0.3 * (1 - u) }); if (u) { fig(B, "e-socke", x - 230, y, 150, { ohne: 1, ay: 0.5, dreh: sin(t * 3) * 0.14 }); for (let i = 0; i < 4; i++) { const v = (t * 0.9 + i / 4) % 1; B.ton("#bdeaf2", 1 - v); B.bild("~tropfen", x - 260 + i * 22, y + 70 + v * 300, 30, 0.5, 0.5); } } B.norm(); }, { k: [[1, "platsch"], [3.4, "platsch"], [5, "lach"]] }),
      S("drache-18", "f-meer", (B, t) => { fig(B, "film-drache", 1130, 520 + sin(t * 3) * 16, 360, { ohne: 1, dir: -1, dreh: 0.1 }); for (let i = 0; i < 5; i++) fig(B, "e-fisch", 260 + i * 150, 740 + sin(t * 2.4 + i * 0.8) * 40, 110, { ohne: 1, ay: 0.5, dir: t > 3.6 ? -1 : 1, dreh: sin(t * 5 + i) * 0.14 }); if (t > 3.6) { B.ton("#ffc83a"); B.bild("~pfeil", 560 + abs(sin(t * 4)) * 60, 520, 120, 0.5, 0.5, 1, -PI / 2); } B.norm(); wasser(B, t, 800); }, { k: [[0.5, "platsch"], [3.6, "ton"]] }),
      S("drache-8", "f-meer", (B, t) => { const u = (t % 3) / 3, z = sin(u * PI); fig(B, "delfin", misch(420, 1180, u), 830 - z * 430, 260, { ohne: 1, ay: 0.5, dreh: (u - 0.5) * 1.5 }); fig(B, "glitzersack", misch(420, 1180, u) + 130, 790 - z * 430 + (u - 0.5) * 160, 120, { ohne: 1, ay: 0.5 }); wasser(B, t, 740); }, { k: [[0.2, "platsch"], [3.1, "platsch"], [6.1, "platsch"]] }),
      S("drache-9", "f-meer", (B, t) => { const u = weich(bis(t, 2, 6)), y = misch(620, 330, u); fig(B, "glitzersack", 820, y + 250, 170, { ohne: 1 }); fig(B, "film-drache", 860, y, 380, { ohne: 1, dir: -1, ay: 0.6, dreh: sin(t * 4) * 0.04 }); wasser(B, t, 750); for (let i = 0; i < 6; i++) { const v = (t * 0.9 + i / 6) % 1; B.ton("#bdeaf2", (1 - v) * (u > 0 ? 1 : 0)); B.bild("~tropfen", 760 + i * 24, y + 270 + v * 220, 30, 0.5, 0.5); } B.norm(); }, { k: [[2, "fluegel"], [3.4, "fluegel"]] }),
      S("drache-19", "f-meer", (B, t) => { const u = bis(t, 2.4, 8), x = misch(700, 1500, u * u); schiff(B, x, 800, t * (u ? 2 : 1), { w: u ? 0.1 : 0.05, gaeste: [[LU, -110], [MA, 130]] }); schein(B, x + 10, 640, 150, "#ffe28a", 0.5); wasser(B, t * (1 + u * 2), 770); const dx = x - 560; fig(B, "film-drache", dx, 520 + sin(t * 3) * 16, 340, { ohne: 1, dreh: u ? 0.1 : -0.2 * bis(t, 1, 2.3) }); if (u) for (let i = 0; i < 10; i++) { const v = (t * 1.4 + i / 10) % 1; B.ton("#ffffff", 0.8 * (1 - v)); B.bild("~wolke", dx + 190 + v * 330, 450 + sin(i * 3) * 50, 50 + v * 90, 0.5, 0.5); } B.norm(); }, { k: [[2.4, "wind"], [4, "wind"], [5.6, "juhu"]] }),
      S("drache-10", "f-wiese", (B, t) => { const x = misch(1700, 500, t / 9); fig(B, "film-drache", x, 420 + sin(t * 3) * 20, 340, { ohne: 1, dir: -1, ay: 0.6 }); flug(B, LU, x + 330, 420, 0.32, t, { dir: -1 }); flug(B, MA, x + 560, 560, 0.32, t + 1, { dir: -1 }); }, { k: [[0.3, "fluegel"], [2.6, "fluegel"]] }),
      S("drache-20", "f-wiese", (B, t) => { const n = bis(t, 2.4, 2.7); fig(B, "film-drache", 1180, 460 + sin(t * 3) * 16, 360, { ohne: 1, dir: -1, ay: 0.6, dreh: t < 2.4 ? 0.2 * bis(t, 0.8, 2.3) : -0.16 * n * max(0, 1 - (t - 2.7)) }); flug(B, LU, 250, 300, 0.26, t); flug(B, MA, 420, 640, 0.26, t + 1); if (n) for (let i = 0; i < 22; i++) { const v = (t - 2.4) * 0.28 - (i % 11) * 0.03; if (v < 0 || v > 1) continue; B.ton(R.BOGEN[i % 7][1], 0.85 * (1 - v * v)); B.bild("~blase", 1010 - v * (500 + (i % 5) * 120), 420 + sin(i * 2.3 + t) * (60 + v * 260), 60 + (i % 4) * 22, 0.5, 0.5); } B.norm(); }, { k: [[2.4, "wurf"], [3, "funkeln"], [5, "juhu"]] }),
      S("drache-11", "f-wiese", (B, t) => { [["film-ritter", 250], ["hase", 120], ["fuchs", 140], ["igel", 90]].forEach(([n, h], i) => fig(B, n, 330 + i * 230, 810, h, { z: abs(sin(t * 5 + i)) * 40, dir: 1 })); fig(B, "film-drache", misch(1700, 1280, weich(bis(t, 1, 4))), 810, 360, { dir: -1 }); }, { k: [[0.5, "juhu"], [3, "juhu"]] }),
      S("drache-12", "f-saal", (B, t) => { fig(B, "film-drache", 800 + sin(t * 0.8) * 300, 420 + sin(t * 3) * 20, 380, { ohne: 1, dir: cos(t * 0.8) > 0 ? 1 : -1, ay: 0.6 }); for (let i = 0; i < 40; i++) { const u = (t * 0.3 + i * 0.137) % 1; B.ton(GOLD[i % GOLD.length]); B.bild(i % 2 ? "~stern" : "~funke", 800 + sin(t * 0.8 - u) * 300 + sin(i * 9) * 260 * u, 480 + u * 380, 34, 0.5, 0.5, 1, i + t); } B.norm(); [["hase", 120], ["fuchs", 140], ["igel", 90]].forEach(([n, h], i) => fig(B, n, 420 + i * 340, 840, h, { z: abs(sin(t * 6 + i)) * 50 })); }, { k: [[0.5, "funkeln"], [3, "funkeln"], [5, "schatz"]] }),
      S("drache-21", "f-saal", (B, t) => { const n = t > 3 && t < 3.5 ? 1 : 0; fig(B, "hase", 760, 830, 380, { dreh: t < 3 ? -0.14 * bis(t, 1.4, 2.9) : n * 0.2, z: n * 40 }); for (let i = 0; i < 24; i++) { const u = (t * 0.25 + i * 0.137) % 1; B.ton(GOLD[i % GOLD.length]); B.bild(i % 2 ? "~stern" : "~funke", (i * 173) % 1600, u * 800, 30, 0.5, 0.5, 1, i + t); } if (t > 3) for (let i = 0; i < 16; i++) { const v = (t - 3) * 0.9, w = i * 0.39; if (v < 1) { B.ton("#ffd23e", 1 - v); B.bild("~stern", 820 + cos(w) * v * 420, 560 - sin(w) * v * 300, 44, 0.5, 0.5, 1, v * 6); } } B.norm(); fig(B, "igel", 1180, 840, 170, { dir: -1, z: t > 3.2 ? abs(sin(t * 6)) * 30 : 0 }); fig(B, "fuchs", 400, 840, 230, { z: t > 3.2 ? abs(sin(t * 6 + 1)) * 30 : 0 }); }, { k: [[3, "wurf"], [3.6, "lach"], [5.4, "lach"]] }),
      S("drache-22", "f-saal", (B, t) => { [["fuchs", 210, 330], ["igel", 150, 560], ["hase", 190, 800]].forEach(([n, h, x], i) => fig(B, n, x, 840, h, { z: abs(sin(t * 3 + i)) * 8 })); fig(B, "film-drache", 1210, 830, 400, { dir: -1, z: abs(sin(t * 2)) * 10 }); ["e-glace", "e-erdbeer", "e-banane", "e-spaghetti"].forEach((n, i) => { const u = (t * 0.25 + i / 4) % 1; fig(B, n, misch(430, 1010, u), 640 - sin(u * PI) * 230, 110, { ohne: 1, ay: 0.5, dreh: u * 3 }); }); }, { k: [[0.8, "mampf"], [2.6, "mampf"], [4.4, "mampf"], [6.2, "mampf"]] }),
      S("drache-13", "f-saal", (B, t) => { fig(B, "film-drache", 800, 820, 400, { z: abs(sin(t * 4)) * 60, dir: floor(t) % 2 ? -1 : 1, dreh: sin(t * 4) * 0.12 }); pf(B, LU, 360, 820, abs(sin(t * 4 + 1)) * 50, 0.38, { dir: 1 }); pf(B, MA, 1260, 820, abs(sin(t * 4 + 2)) * 50, 0.38, { dir: -1 }); streusel(B, t, 30); }, { k: [[0.3, "juhu"], [4, "juhu"]] }),
      S("drache-23", "f-wiese", (B, t) => { nachts(B, 0.5); sternchen(B, t, 40); fig(B, "film-drache", 820, 830, 380, { dreh: 0.03 * sin(t) }); [["hase", 120, 560], ["igel", 84, 1060], ["fuchs", 140, 1180]].forEach(([n, h, x], i) => fig(B, n, x, 840, h, { dir: x < 800 ? 1 : -1, z: abs(sin(t * 2 + i)) * 4 })); for (let i = 0; i < 3; i++) { const v = (t * 0.45 + i / 3) % 1, x = 380 + i * 420, y = 300 - (i % 2) * 90; if (v < 0.25) { B.ton("#fff6cc"); B.bild("~funke", x, 800 - (v / 0.25) * (800 - y), 40, 0.5, 0.5); } else for (let q = 0; q < 14; q++) { const w = q * 0.449, r = (v - 0.25) * 300; B.ton(R.BOGEN[(q + i) % 7][0], 1 - (v - 0.25) / 0.75, 1); B.bild("~stern", x + cos(w) * r, y + sin(w) * r, 40, 0.5, 0.5); } } B.norm(); }, { d: 9, k: [[0.5, "wurf"], [1.1, "feuer"], [2.7, "feuer"], [4.2, "juhu"], [5.6, "feuer"]] }),
      S("drache-14", "f-meer", (B, t) => { const x = misch(300, 1150, t / 10); fig(B, "film-drache", x + 20, 560 + sin(t * 2) * 10, 220, { ohne: 1 }); schiff(B, x, 790, t, { gaeste: [[LU, -110], [MA, 130]] }); wasser(B, t, 760); streusel(B, t, 20, 600); }, { d: 9, k: [[0.3, "fanfare"]] }),
    ] },
    riesen: { bild: "h-internet", grund: "#bfe3f2", teile: [0, 4, 8, 12, 16, 20], szenen: [
      S("riesen-1", "f-stadt", (B, t) => { pf(B, LU, misch(-100, 900, t / 9), 830, 0, 0.44, { tempo: 1, gang: t * 9 }); }, { k: [[0.3, "wieher"]] }),
      S("riesen-2", "f-stadt", (B, t) => { [["burgerli", 360], ["zopfine", 800], ["kloetzli-1", 1220]].forEach(([n, x], i) => fig(B, n, x, 760, 190, { z: abs(sin(t * 5 + i)) * 24, dreh: sin(t * 6 + i) * 0.06 })); pf(B, LU, misch(500, 1200, t / 9), 860, 0, 0.42, { tempo: 0.8, gang: t * 8 }); }, { k: [[0.6, "juhu"]] }),
      S("riesen-13", "f-stadt", (B, t) => { const u = bis(t, 2, 7), x = misch(620, 1300, u); pf(B, LU, x - 330, 850, 0, 0.44, { tempo: u && u < 1 ? 0.8 : 0, gang: t * 8 }); fig(B, "kloetzli-2", x, 840, 200, { z: u && u < 1 ? abs(sin(t * 8)) * 24 : 0, dreh: u ? 0 : sin(t * 3) * 0.06 }); if (t > 0.8) { B.ton("#ffc83a"); B.bild("~pfeil", x + 120 + abs(sin(t * 4)) * 40, 620, 110, 0.5, 0.5, 1, -PI / 2); } B.norm(); }, { k: [[0.8, "ton"], [2, "wieher"]] }),
      S("riesen-14", "f-stadt", (B, t) => { pf(B, LU, 520, 850, 0, 0.5, { neig: 0.1 + sin(t * 6) * 0.05 }); fig(B, "zopfine", 1180, 850, 230, { dir: -1, z: abs(sin(t * 3)) * 10 }); ["e-rueebli", "e-apfel", "e-erdbeer"].forEach((n, i) => { const u = bis(t, 0.8 + i * 2.2, 2.4 + i * 2.2); if (u > 0 && u < 1) fig(B, n, misch(1090, 700, u), misch(690, 560, u) - sin(u * PI) * 150, 120, { ohne: 1, ay: 0.5, dreh: -u * 3 }); }); }, { k: [[0.8, "wurf"], [2.4, "mampf"], [3, "wurf"], [4.6, "mampf"], [5.2, "wurf"], [6.8, "mampf"]] }),
      S("riesen-3", "f-wiese", (B, t) => { pf(B, LU, 420, 810, 0, 0.44, {}); [["hase", 130], ["reh", 220], ["igel", 100]].forEach(([n, h], i) => fig(B, n, misch(1750, 820 + i * 230, weich(bis(t, i * 0.6, 3 + i * 0.6))), 820, h, { z: abs(sin(t * 7 + i)) * 26, dir: -1 })); }),
      S("riesen-4", "f-wiese", (B, t) => { const q = t * 105; pf(B, LU, 40 + q * 1.1, 760, 0, 0.36, { tempo: 1.5, gang: t * 13 }); fig(B, "hase", 200 + q, 820, 120, { z: abs(sin(t * 9)) * 50 }); fig(B, "reh", 90 + q * 1.05, 800, 200, { z: abs(sin(t * 7)) * 40 }); fig(B, "igel", 200 + q * 1.45, 860, 96, { z: abs(sin(t * 14)) * 10 }); }, { k: [[0.4, "fanfare"], [6, "juhu"]] }),
      S("riesen-15", "f-wiese", (B, t) => { const w = t * 1.15, pos = (a) => [800 + cos(w - a) * 540, 740 + sin(w - a) * 80]; const l = [["hase", 130, 0], ["igel", 100, 1.5], ["reh", 220, 0.8]].map(([n, h, a]) => [n, h, ...pos(a), w - a]); const [x, y] = pos(2.5); const m = () => pf(B, LU, x, y, 0, 0.34, { tempo: 1.4, gang: t * 13, dir: sin(w - 2.5) > 0 ? -1 : 1 }); const alle = [...l.map(([n, h, a, b, v]) => [b, () => fig(B, n, a, b, h, { z: abs(sin(t * 9 + h)) * 34, dir: sin(v) > 0 ? -1 : 1 })]), [y, m]]; alle.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]()); }, { k: [[0.3, "juhu"], [2.6, "wieher"], [5, "lach"]] }),
      S("riesen-16", "f-wiese", (B, t) => { pf(B, LU, 420, 820, 0, 0.5, { neig: 0.08 }); [["hase", 150, 860], ["reh", 250, 1080], ["igel", 110, 1310]].forEach(([n, h, x], i) => fig(B, n, x, 830, h, { dir: -1, z: abs(sin(t * 3 + i)) * 12 })); const u = weich(bis(t, 1.4, 4)), a = misch(820, 560, u), b = misch(640, 380, u) - sin(u * PI) * 120; schein(B, a, b, 200, "#ffd9ec", 0.5); B.ton("#ff7fb5"); B.bild("~bluete", a, b, 120, 0.5, 0.5, 1, t); B.ton("#ffd23e"); B.bild("~scheibe", a, b, 34, 0.5, 0.5); B.norm(); }, { k: [[1.4, "funkeln"], [4, "schatz"]] }),
      S("riesen-5", "f-berg", (B, t) => { const u = bis(t, 3.6, 7.6), [x, y] = hang(u * 0.8); flug(B, LU, 1180, 330, 0.34, t, { dir: -1 }); if (!u) fig(B, "film-ritter", 420, 110, 190, { ohne: 1, dreh: t > 2.6 ? sin(t * 16) * 0.16 : 0, z: -40 }); else fig(B, u > 0.5 ? "film-kugel" : "film-fall", x, y - 20 - abs(sin(u * 13)) * 80, 190, { ohne: 1, ay: 0.55, dreh: u * 20 }); }, { d: 8, k: [[0.4, "wind"], [3.6, "sprung"], [5, "ab"], [6.4, "ab"]] }),
      S("riesen-6", "f-berg", (B, t) => { const u = weich(bis(t, 1.4, 6)), x = misch(1060, 700, u), y = misch(760, 400, u); flug(B, LU, t < 1.4 ? misch(1500, 1060, t / 1.4) : x, t < 1.4 ? misch(400, 760, t / 1.4) : y, 0.42, t, { dir: -1 }); if (t < 1.4) fig(B, "film-fall", misch(1150, 1070, t / 1.4), misch(520, 600, t / 1.4), 180, { ohne: 1, ay: 0.55, dreh: t * 4 }); else fig(B, "film-sitz", x + 10, y - 190 + sin(t * 1.7) * 22, 150, { ohne: 1, dir: -1 }); }, { k: [[1.4, "schatz"], [2, "juhu"]] }),
      S("riesen-17", "f-berg", (B, t) => { pf(B, LU, 1330, 820, abs(sin(t * 3)) * 16, 0.42, { dir: -1 }); fig(B, "film-ritter", 980 + sin(t * 2.4) * 120, 820, 220, { z: abs(sin(t * 6)) * 60, dir: floor(t * 1.2) % 2 ? -1 : 1, dreh: sin(t * 6) * 0.16 }); for (let i = 0; i < 5; i++) { const u = (t * 0.4 + i / 5) % 1; B.ton(R.BOGEN[i][0], 1 - u); B.bild("~note", 900 + i * 90, 560 - u * 230, 54, 0.5, 0.5, 1, sin(t * 3 + i) * 0.3); } B.norm(); }, { k: [[0.3, "klirr"], [1.4, "klirr"], [2.5, "klirr"], [3.6, "juhu"], [5, "klirr"]] }),
      S("riesen-18", "f-berg", (B, t) => { flug(B, LU, misch(1500, 420, weich(bis(t, 0, 6))), misch(620, 190, weich(bis(t, 0, 6))), 0.34, t, { dir: -1 }); for (let i = 0; i < 3; i++) { B.norm(); B.bild("vogel", misch(1700, 560, weich(bis(t, 0, 6.5))) + i * 110, 210 + i * 70 + sin(t * 3 + i) * 20, 90, 0.5, 0.5, -1, sin(t * 7 + i) * 0.1); } for (let i = 0; i < 5; i++) { B.ton("#ffffff", 0.75); B.bild("~wolke", ((t * 60 + i * 400) % 2000) - 200, 620 + (i % 3) * 90, 190, 0.5, 0.5); } B.norm(); }, { k: [[0.3, "fluegel"], [2.4, "wind"], [5, "fluegel"]] }),
      S("riesen-7", "f-meer", (B, t) => { flug(B, LU, misch(100, 1300, t / 9), 330, 0.38, t); for (let i = 0; i < 3; i++) { const q = (t * 0.45 + i / 3) % 1; fig(B, "delfin", 340 + i * 420 + q * 160, 850 - sin(q * PI) * 330, 190, { ohne: 1, ay: 0.5, dreh: (q - 0.5) * 1.5 }); } wasser(B, t, 760); }, { k: [[0.8, "platsch"], [3, "platsch"], [5, "platsch"]] }),
      S("riesen-8", "f-meer", (B, t) => { const d = sin(t * 1.6) * 0.05; fig(B, "tiger", 840, 640 + sin(t * 2) * 10, 250, { ohne: 1, dir: 1, dreh: d }); B.ton("#8a5a34"); B.band([930, 530, 1180, 380], 9); B.ton("#ffffff", 0.9); B.band([1180, 380, 1180, 760 + sin(t * 3) * 20], 3); B.norm(); schiff(B, 800, 800, t); wasser(B, t, 770); flug(B, LU, 330, 380, 0.32, t); fig(B, "e-fisch", 1180, 700 - bis(t, 5, 7) * 240, 80, { ohne: 1, ay: 0.5, dreh: sin(t * 8) * 0.3 }); }, { k: [[5, "platsch"], [6, "lach"]] }),
      S("riesen-19", "f-meer", (B, t) => { const x = misch(200, 1100, t / 9); fig(B, "film-drache", x + 440, 420 + sin(t * 2.6) * 30, 330, { ohne: 1, ay: 0.6 }); flug(B, LU, x, 430, 0.36, t); schiff(B, 360, 830, t, { gaeste: [[MA, 80]] }); wasser(B, t, 780); }, { k: [[0.4, "fluegel"], [2.4, "wieher"], [5, "fluegel"]] }),
      S("riesen-20", "f-meer", (B, t) => { const u = bis(t, 0, 8), y = misch(330, 700, u); B.ton("#ff8a4a", 0.16 + u * 0.22); B.kasten(0, 0, 1600, 900); schein(B, 980, y, 620, "#ffc46a", 0.7); B.ton("#ffb13e"); B.bild("~scheibe", 980, y, 230, 0.5, 0.5); B.norm(); wasser(B, t, 700); for (let i = 0; i < 12; i++) { B.ton("#ffe2a0", 0.5 + 0.4 * sin(t * 4 + i)); B.bild("~funke", 980 + sin(i * 5) * 190, 740 + i * 12, 60, 0.5, 0.5); } B.norm(); flug(B, LU, misch(200, 620, t / 8), 330, 0.34, t); }, { k: [[1, "funkeln"], [4, "fluegel"]] }),
      S("riesen-9", "f-wald", (B, t) => { pf(B, LU, misch(100, 560, weich(bis(t, 0, 5))), 820, 0, 0.44, { tempo: t < 5 ? 0.7 : 0, gang: t * 7, hornlicht: 1 }); fig(B, "stumpf", 1120, 810, 280); fig(B, "eule", 1120, 560, 220, { ohne: 1, dreh: sin(t * 3) * 0.1 }); for (let i = 0; i < 4; i++) { const u = (t * 0.35 + i / 4) % 1; B.ton("#ffe28a", 1 - u); B.bild("~note", 1010 - u * 240, 440 - u * 160 + sin(u * 9) * 24, 64, 0.5, 0.5); } B.norm(); }, { k: [[1, "eule"], [4, "eule"]] }),
      S("riesen-10", "f-wald", (B, t) => { B.ton("#1c1650", 0.7); B.kasten(0, 0, 1600, 900); sternchen(B, t, 50); fig(B, "mond", 800, 430, 330, { ohne: 1, ay: 0.5 }); for (let i = 0; i < 5; i++) { const w = t * 0.9 + i * 1.26; if (!i) flug(B, LU, 800 + cos(w) * 480, 560 + sin(w) * 190, 0.28, t, { dir: sin(w) > 0 ? -1 : 1 }); else fig(B, i % 2 ? "fee" : "elfe", 800 + cos(w) * 480, 460 + sin(w) * 220, 150, { ohne: 1, ay: 0.5, dir: sin(w) > 0 ? -1 : 1 }); } }, { k: [[0.6, "funkeln"], [3.4, "funkeln"]] }),
      S("riesen-21", "f-wald", (B, t) => { B.ton("#1c1650", 0.8); B.kasten(0, 0, 1600, 900); sternchen(B, t, 50); fig(B, "lachstern", 980, 470 + sin(t * 1.4) * 14, 340, { ohne: 1, ay: 0.5, dreh: sin(t) * 0.05 }); fig(B, "babyschlaf-2", 980, 340 + sin(t * 1.4) * 14, 180, { ohne: 1 }); for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; R.zeichenZ(B, 1070 + u * 110, 200 - u * 150, 36 + u * 36, 1 - u); } flug(B, LU, misch(-200, 480, weich(bis(t, 0, 4))), 560, 0.38, t * 0.7); }, { k: [[0.3, "fluegel"], [3.4, "funkeln"]] }),
      S("riesen-22", "f-wald", (B, t) => { nachts(B, 0.45); sternchen(B, t, 40); pf(B, LU, 800, 820, 0, 0.48, { dir: -1, hornlicht: 1, neig: 0.06 + sin(t) * 0.03 }); [["reh", 210, 330, 1], ["fuchs", 120, 1220, -1], ["igel", 80, 1380, -1]].forEach(([n, h, x, d]) => fig(B, n, x, 830, h, { dir: d, dreh: 0.05 * d + sin(t * 1.2) * 0.02 })); for (let i = 0; i < 9; i++) { const q = 0.5 + 0.5 * sin(t * 2 + i * 1.3); B.ton("#f5ff9a", q, 1); B.bild("~schein", 160 + i * 170 + sin(t + i) * 40, 620 + cos(t * 0.8 + i * 2) * 120, 60, 0.5, 0.5); } B.norm(); }, { k: [[1, "funkeln"], [4, "eule"]] }),
      S("riesen-11", "f-saal", (B, t) => { fig(B, "koenig", 1020, 820, 320); fig(B, "koenigin", 1260, 820, 320); pf(B, LU, misch(-150, 560, weich(bis(t, 0, 5))), 820, 0, 0.46, { tempo: t < 5 ? 0.7 : 0, gang: t * 7, neig: t > 5.5 ? 0.12 : 0 }); }, { k: [[0.3, "fanfare"]] }),
      S("riesen-23", "f-saal", (B, t) => { pf(B, LU, 640, 820, 0, 0.56, { neig: 0.1 }); fig(B, "koenigin", 1120, 820, 330, { dir: -1, dreh: -0.05 * bis(t, 1, 2) }); fig(B, "koenig", 1360, 820, 320, { dir: -1, z: abs(sin(t * 3)) * 8 }); const u = weich(bis(t, 1.4, 4)), a = misch(1010, 800, u), b = misch(560, 372, u) - sin(u * PI) * 70; schein(B, a, b - 20, 190, "#ffe28a", 0.7); B.norm(); B.bild("krone", a, b, 100, 0.5, 1, 1, 0.1 * u); if (u === 1) for (let i = 0; i < 6; i++) { const w = t * 1.6 + i; B.ton("#ffd23e"); B.bild("~stern", a + cos(w) * 130, b - 30 + sin(w) * 70, 34, 0.5, 0.5, 1, w); } B.norm(); }, { k: [[1.4, "funkeln"], [4, "schatz"], [4.6, "fanfare"]] }),
      S("riesen-24", "f-saal", (B, t) => { pf(B, LU, 340, 820, 0, 0.44, { neig: sin(t * 3) * 0.05 }); fig(B, "koenigin", 1170, 830, 290, { dir: -1 }); fig(B, "koenig", 1380, 830, 290, { dir: -1 }); const n = ["igel", "film-ritter", "tiger", "mond"][min(3, floor(t / 2.1))], u = bis(t % 2.1, 0, 0.35) * (t > 8.2 ? 1 : 1 - bis(t % 2.1, 1.85, 2.1)); B.ton("#fffaf0"); B.bild("~wolke", 740, 330, 520, 0.5, 0.5); B.bild("~scheibe", 540, 520, 44, 0.5, 0.5); B.bild("~scheibe", 500, 590, 28, 0.5, 0.5); B.norm(); B.bild(n, 740, 340, 200 * u, 0.5, 0.5, 1, sin(t * 4) * 0.05); B.norm(); }, { d: 8.4, k: [[0.1, "funkeln"], [2.1, "klirr"], [4.2, "platsch"], [6.3, "funkeln"]] }),
      S("riesen-12", "f-saal", (B, t) => { [["koenig", 300, 290], ["film-ritter", 480, 230], ["tiger", 680, 220], ["hase", 840, 120], ["igel", 950, 90], ["koenigin", 1360, 290]].forEach(([n, x, h], i) => fig(B, n, x, 830, h, { z: abs(sin(t * 5 + i)) * 50, dreh: sin(t * 5 + i) * 0.07 })); pf(B, LU, 1140, 830, abs(sin(t * 4)) * 60, 0.4, { dir: -1, hornlicht: 1 }); streusel(B, t, 60); }, { d: 10, k: [[0.3, "fanfare"], [3, "juhu"], [6, "juhu"]] }),
    ] },
  };

  /* Der Vorführer: spielt eine Szene nach der andern */
  const V = { film: null, nr: 0, t: 0, halt: false, fertig: null };
  const spiele = (name, fertig) => { V.film = FILME[name]; V.name = name; V.nr = -1; V.fertig = fertig; V.halt = false; naechste(); };
  function naechste() {
    V.nr += 1; V.t = 0; const s = V.film.szenen[V.nr];
    if (!s) { const f = V.fertig; V.film = null; V.fertig = null; if (f) f(); return; }
    if (V.film.teile && V.film.teile.includes(V.nr) && !V.gelegt) { V.halt = true; raetsel(V.film.teile.indexOf(V.nr), s.b); return; }
    V.gelegt = false; sprich(s.s);
  }
  function tickFilm(dt) {
    if (!V.film || V.halt) return;
    const s = V.film.szenen[V.nr], t0 = V.t; V.t += dt;
    for (const [t, n] of s.k || []) if (t0 < t && V.t >= t) klang(n, { laut: 0.55 });
    if ((V.t > s.d && !R.redet()) || V.t > s.d + 9) naechste();
  }
  function maleFilm(B, x, y, b, h) {
    const f = max(b / 1600, h / 900);
    B.norm(); B.ton("#15102a"); B.kasten(x - 20, y - 20, b + 40, h + 40); B.norm();
    if (!V.film) { B.bild("filmrolle", x + b / 2, y + h / 2, h * 0.5, 0.5, 0.5, 1, sin(ST.zeit * 0.8) * 0.3); B.norm(); return; }
    B.merk(); B.mal(f, 0, 0, f, x + (b - 1600 * f) / 2, y + (h - 900 * f) / 2);
    const s = V.film.szenen[V.nr];
    if (s && !V.halt) {
      const z = 1 + min(V.t, 14) * 0.0035; B.norm(); B.teil(s.b, 800 - 800 * z, 450 - 450 * z, 1600 * z, 900 * z, 0, 1, 0, 1);
      s.m(B, V.t, s.d); B.norm();
      const a = max(0, 1 - V.t * 2.4); if (a) { B.ton("#15102a", a); B.kasten(0, 0, 1600, 900); } B.norm();
    }
    B.zurueck(); B.norm();
  }

  /* ---------------------------------------------------------------- *
   *  Glitzerstaub zum Zusammenwischen
   * ---------------------------------------------------------------- */
  const G = { l: [], n: 0, besen: null, feld: null, sack: null, t: 0 };
  const staubNeu = (feld, sack) => { G.l = []; G.n = 0; G.besen = null; G.feld = feld; G.sack = sack; G.t = 0; };
  function tickStaub(dt, an) {
    const [x0, y0, x1, y1] = G.feld; G.t += dt;
    if (an && G.l.length < 80 && Math.random() < dt * 3.2) G.l.push({ x: rnd(x0, x1), y: y0 - rnd(260, 420), ziel: rnd(y0, y1), s: rnd(20, 42), f: wahl([...GOLD, "#ff9ecb", "#9fe6ff", "#c79bff"]), t: rnd(0, 6), weg: 0 });
    for (const g of G.l) { g.t += dt; if (g.weg) { g.weg += dt * 1.9; g.x = misch(g.wx, G.sack[0], weich(min(1, g.weg))); g.y = misch(g.wy, G.sack[1] - 90, weich(min(1, g.weg))) - sin(min(1, g.weg) * PI) * 120; } else if (g.y < g.ziel) { g.y = min(g.ziel, g.y + 120 * dt); g.x += sin(g.t * 2) * 20 * dt; } }
    for (let i = G.l.length - 1; i >= 0; i--) if (G.l[i].weg >= 1) {
      G.l.splice(i, 1); G.n += 1; G.puls = 1;
      if (G.n % 3 === 0) { R.verdiene(1); klang("glitzer", { laut: 0.5 }); }
      if (G.n % 24 === 0) { A.krippeRein("glitzersack"); klang("schatz"); stoss(G.sack[0], G.sack[1] - 80, GOLD, 34, 460); G.futter = 1; if (!st().merk.staubFutter && !R.redet()) einmal("staubFutter", "staub-futter"); }
    }
    G.puls = max(0, (G.puls || 0) - dt * 4); G.futter = max(0, (G.futter || 0) - dt * 0.5);
    if (G.besen && ST.zeit - G.besen.z > 0.7) G.besen = null;
  }
  function wische(x, y, r = 100) {
    let n = 0; for (const g of G.l) if (!g.weg && hypot(g.x - x, (g.y - y) * 1.1) < r && g.y > g.ziel - 200) { g.weg = 0.01; g.wx = g.x; g.wy = g.y; n += 1; }
    const auf = y > G.feld[1] - 90; if (auf || n) { G.besen = { x, y, z: ST.zeit, d: G.besen ? klemm((x - G.besen.x) * 0.02, -0.5, 0.5) : 0 }; st().merk.staub = 1; }
    if (n && !(G.ton > ST.zeit)) { G.ton = ST.zeit + 0.09; klang("ton", { hoehe: G.n % 12, laut: 0.5 }); } return n || auf;
  }
  function maleStaub(B) {
    for (const g of G.l) { const a = 0.75 + 0.25 * sin(g.t * 5); B.ton(g.f, a); B.bild(g.s > 32 ? "~stern" : "~funke", g.x, g.y, g.s, 0.5, 0.5, 1, g.t); if (g.s > 34) { B.ton(g.f, 0.35 * a, 1); B.bild("~schein", g.x, g.y, g.s * 2.4, 0.5, 0.5); } } B.norm();
    const [x, y] = G.sack, k = 1 + G.puls * 0.08 + G.futter * 0.2 * abs(sin(ST.zeit * 9)); B.ton("#1d1430", 0.3); B.bild("~scheibe", x, y, 150, 0.5, 0.5, 1, 0, 0.2); B.norm(); B.bild("glitzersack", x, y, 150 * k, 0.5, 1);
    if (G.besen) { B.norm(); B.bild("besen", G.besen.x + 20, G.besen.y + 26, 250, 0.5, 1, 1, 0.24 + G.besen.d); } B.norm();
  }

  /* ---------------------------------------------------------------- *
   *  Das Einhornkino
   * ---------------------------------------------------------------- */
  SICHT.kino = [150, 120, 1300, 1080, 1000];
  RAUM.kino = {
    filmblatt: true, treppe() { return !V.film && !this.laeuft; },
    auf() {
      ST.blick = hochkant() ? [330, 130, 940, 1080] : null; this.biss = 0; this.koerner = 0; this.laeuft = 0; this.dunkel = 0;
      staubNeu([390, 905, 1210, 1010], [1290, 1030]); V.film = null; R.musik("wunder");
      sprich(...(st().merk.kino1 ? ["kino-2"] : ["kino-1", "staub-1", "kino-2"])); st().merk.kino1 = 1;
      spaet(1, () => this.frag());
    },
    frag() { if (ST.an !== "kino" || this.laeuft) return; R.filmWahl(["ritter", "mond", "drache"].map((n) => [n, FILME[n]]), (n) => this.los_(n), () => R.raus("kino")); },
    los_(n) { if (ST.an !== "kino") return; this.laeuft = 1; klang("glocke"); R.musik("fest"); ST.blick = hochkant() ? [360, 300, 880, 830] : [330, 290, 940, 830]; spaet(0.9, () => { if (ST.an === "kino") spiele(n, () => this.ende(n)); }); },
    ende(n) {
      this.laeuft = 0; ST.blick = hochkant() ? [330, 130, 940, 1080] : null; filmPreis(15, 1); st().fertig[`film-${n}`] = (st().fertig[`film-${n}`] || 0) + 1; klang("juhu"); sprich("kino-gut"); R.sichern(); R.musik("wunder");
      spaet(9, () => { if (ST.an === "kino" && !this.laeuft) { sprich("kino-2"); this.frag(); } });
    },
    zu() { V.film = null; G.l = []; R.musik("hof"); },
    tick(dt) { tickFilm(dt); tickStaub(dt, Boolean(V.film)); this.biss = max(0, this.biss - dt); this.dunkel = misch(this.dunkel, V.film ? 1 : 0, 1 - Math.exp(-dt * 2)); },
    hinten(B) { maleFilm(B, 375, 326, 852, 552); },
    tipp(x, y) {
      if (hypot(x - 500, y - 1060) < 110) { this.biss = 0.6; klang("mampf"); for (let i = 0; i < 10; i++) SP.wurf({ x: 500, y: 1010, vx: rnd(-160, 160), vy: rnd(-460, -200), g: 700, form: "~scheibe", f: wahl(["#fff6d8", "#ffe9a8", "#ffffff"]), s: rnd(12, 24), dauer: 1.1, licht: 0 }); return; }
      if (wische(x, y, 130)) return;
      if (!V.film && !this.laeuft && !R.wahlOffen()) { this.frag(); return; } stoss(x, y, GOLD, 10, 240);
    },
    zieh(x, y) { wische(x, y); },
    malen(B) {
      B.norm(); if (hochkant()) { B.ton("#4b3a5c"); B.kasten(-400, -1400, 2400, 1402); B.norm(); }
      if (this.dunkel > 0.02) { B.ton("#140d28", 0.42 * this.dunkel); for (const q of [[-900, -900, 1275, 3000], [1227, -900, 1300, 3000], [375, -900, 852, 1226], [375, 878, 852, 1300]]) B.kasten(...q); B.norm(); const s = V.film ? 0.3 + 0.06 * sin(ST.zeit * 7) : 0; schein(B, 800, 620, 760, "#cfe0ff", s * 0.5); }
      maleStaub(B);
      // In den Sesseln: man selber ganz in der Mitte, daneben die Freundinnen
      const l = koepfe(), plan = [800, 640, 960, 480 - 120, 1120 + 120];
      l.slice(0, 5).forEach((m, i) => { const jub = V.film ? 0 : abs(sin(ST.zeit * 5 + i)) * 10 * (this.laeuft ? 0 : 1); R.kopfAllein(B, m, plan[i], 1128 - jub, 0.26, sin(ST.zeit * 1.2 + i * 2) * 0.05); B.norm(); });
      plan.forEach((x) => { B.ton("#a3222f"); B.bild("~scheibe", x, 1190, 176, 0.5, 0.5, 1, 0, 0.9); B.ton("#c5323f"); B.bild("~scheibe", x, 1198, 156, 0.5, 0.5, 1, 0, 0.9); B.norm(); });
      B.bild("popcorn", 500, 1130 - this.biss * 20, 150, 0.5, 1, 1, sin(ST.zeit * 1.4) * 0.03); B.norm();
      if (!st().merk.staub && G.l.length > 16 && ST.zeit % 26 < 7) pfeil(B, 800, 915, 58);
    },
    nacht() {},
  };
  function filmPreis(n, saecke) { st().merk.filmGut = 1; R.verdiene(n); for (let i = 0; i < saecke; i++) A.krippeRein("glitzersack"); klang("fanfare"); stoss(800, 560, [...GOLD, "#ff9ecb", "#9fe6ff"], 70, 680); for (let i = 0; i < 26; i++) spaet(i * 0.08, () => G.feld && G.l.push({ x: rnd(G.feld[0], G.feld[2]), y: G.feld[1] - rnd(200, 420), ziel: rnd(G.feld[1], G.feld[3]), s: rnd(24, 44), f: wahl(GOLD), t: rnd(0, 6), weg: 0 })); A.himmelAuf(); }

  /* ---------------------------------------------------------------- *
   *  Das Internethaus: ein Riesenfilm aus sechs grossen Teilen
   * ---------------------------------------------------------------- */
  const LOCH = [319, 245, 962, 559], KACH = [3, 2];
  const PU = { an: false, teile: [], t: 0, bild: null, nr: 0 };
  const LAGER = [[176, 1000], [1424, 1000], [420, 1056], [1180, 1060], [670, 1036], [930, 1050]]; // hier liegen die Kacheln bereit
  const lagerplatz = (i) => (hochkant() ? [[300, 960], [800, 980], [1300, 960], [300, 1230], [800, 1250], [1300, 1230]][i] : LAGER[i]);
  function raetsel(nr, bild) {
    PU.an = true; PU.t = 0; PU.bild = bild; PU.nr = nr; const m = LAGER.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
    PU.teile = m.map((p, i) => ({ i, lager: p, t: 0, liegt: false, da: 0, dreh: rnd(-0.14, 0.14) })); klang("seite"); sprich(nr ? `internet-teil-${nr + 1}` : "internet-teil");
  }
  const heim = (i) => { const w = LOCH[2] / KACH[0], h = LOCH[3] / KACH[1]; return [LOCH[0] + (i % 3) * w + w / 2, LOCH[1] + floor(i / 3) * h + h / 2, w, h]; };
  function legt(k) { if (k.liegt) return; k.liegt = true; k.t = 0; klang("wurf", { laut: 0.5 }); PU.t = 0; }
  function tickRaetsel(dt) {
    if (!PU.an) return;
    PU.t += dt; for (const k of PU.teile) { k.da = min(1, k.da + dt * 2); if (k.liegt && k.t < 1) { k.t = min(1, k.t + dt * 1.9); if (k.t >= 1) { const [x, y] = heim(k.i); klang("klapp"); klang("ton", { hoehe: PU.teile.filter((q) => q.liegt && q.t >= 1).length * 2 }); stoss(x, y, GOLD, 14, 300); } } }
    if (PU.t > (PU.nr ? 6 : 9) && !R.redet()) { const k = PU.teile.find((q) => !q.liegt); if (k) { legt(k); PU.t = 3.4; } }
    if (PU.teile.every((k) => k.t >= 1)) { PU.an = false; V.gelegt = true; klang("schatz"); stoss(800, 520, GOLD, 50, 620); spaet(0.7, () => { V.halt = false; if (ST.an === "internet" && V.film) { V.nr -= 1; naechste(); } }); } // der Film hält an, bis alle Teile liegen
  }
  SICHT.internet = [150, 140, 1300, 1040, 1060];
  RAUM.internet = {
    filmblatt: true, treppe() { return !V.film; },
    auf() {
      ST.blick = hochkant() ? [170, 130, 1260, 1240] : null; this.fertig = 0; staubNeu([330, 1000, 1290, 1160], [1380, 1175]); V.film = null; PU.an = false; R.musik("wunder");
      sprich(...(st().merk.internet1 ? ["internet-2"] : ["internet-1", "internet-2"])); this.warte = st().merk.internet1 ? 3.6 : 7.5; st().merk.internet1 = 1;
      spaet(this.warte, () => this.los_());
    },
    los_() { if (ST.an !== "internet" || V.film) return; R.musik("fest"); V.gelegt = false; spiele("riesen", () => this.ende()); },
    ende() { this.fertig = 1; filmPreis(25, 2); st().fertig.riesenfilm = (st().fertig.riesenfilm || 0) + 1; klang("juhu"); sprich("internet-gut"); R.sichern(); R.musik("wunder"); },
    zu() { V.film = null; PU.an = false; G.l = []; R.musik("hof"); },
    tick(dt) { if (V.halt && PU.an) V.t = 0; tickFilm(dt); tickRaetsel(dt); tickStaub(dt, Boolean(V.film)); },
    hinten(B) { maleFilm(B, ...LOCH); },
    tipp(x, y) {
      if (PU.an) { let b = null, bd = 150; for (const k of PU.teile) { if (k.liegt) continue; const [p, q] = lagerplatz(k.lager), d = hypot(x - p, y - q); if (d < bd) { bd = d; b = k; } } if (b) { legt(b); return; } if (x > LOCH[0] && x < LOCH[0] + LOCH[2] && y > LOCH[1] && y < LOCH[1] + LOCH[3]) { const k = PU.teile.find((q) => !q.liegt && hypot(heim(q.i)[0] - x, heim(q.i)[1] - y) < 190) || PU.teile.find((q) => !q.liegt); if (k) { legt(k); return; } } }
      if (wische(x, y, 130)) return;
      if (this.fertig && y < 860) { this.fertig = 0; sprich("internet-2"); spaet(2.5, () => this.los_()); return; }
      stoss(x, y, GOLD, 10, 240);
    },
    zieh(x, y) { if (!PU.an || y > 1000) wische(x, y); },
    malen(B) {
      if (hochkant()) { B.ton("#2c7f9a"); B.kasten(-400, -1400, 2400, 1402); B.norm(); }
      if (V.film && !V.halt) schein(B, 800, 520, 820, "#bfe3ff", 0.16 + 0.03 * sin(ST.zeit * 7));
      // Wie weit ist der Film? Sechs Sterne unter dem Bildschirm
      const teil = V.film ? V.film.teile.filter((n) => n <= V.nr).length - 1 : this.fertig ? 6 : 0; for (let i = 0; i < 6; i++) { B.ton(i < teil ? "#ffd23e" : i === teil && V.film ? "#ff9ecb" : "#1c3550", i <= teil ? 1 : 0.6); B.bild("~stern", 800 + (i - 2.5) * 62, 856, i === teil ? 54 + 6 * sin(ST.zeit * 4) : 44, 0.5, 0.5); } B.norm();
      maleStaub(B);
      const l = koepfe(), da = st().zwei ? 2 : 1; for (let i = 0; i < da; i++) { const x = i ? 1230 : 250; if (PU.an && !hochkant()) break; B.ton("#3a2418", 0.25); B.bild("~scheibe", x, 1130, 120, 0.5, 0.5, 1, 0, 0.2); B.norm(); R.maedchen(B, l[i], x, 1130, this.fertig ? abs(sin(ST.zeit * 6)) * 40 : 0, 0.46, { dir: i ? -1 : 1, zeit: ST.zeit + i, tempo: 0, gang: 0 }); B.norm(); }
      if (PU.an) {
        const [a, b] = KACH; B.ton("#ffffff", 0.14); for (let i = 1; i < a; i++) B.kasten(LOCH[0] + (i * LOCH[2]) / a - 2, LOCH[1], 4, LOCH[3]); B.kasten(LOCH[0], LOCH[1] + LOCH[3] / 2 - 2, LOCH[2], 4); B.norm();
        for (const k of [...PU.teile].sort((p, q) => (p.liegt ? p.t : 2) - (q.liegt ? q.t : 2))) {
          const [hx, hy, w, h] = heim(k.i), [lx, ly] = lagerplatz(k.lager), u = k.liegt ? weich(k.t) : 0, kl = hochkant() ? 0.86 : 0.66, s = misch(kl, 1, u) * (k.da < 1 ? k.da : 1), x = misch(lx, hx, u), y = misch(ly, hy, u) - sin(u * PI) * 120 + (k.liegt ? 0 : sin(ST.zeit * 2.2 + k.i) * 7), d = k.dreh * (1 - u);
          B.merk(); B.mal(cos(d) * s, sin(d) * s, -sin(d) * s, cos(d) * s, x, y);
          if (u < 1) { B.ton("#10182a", 0.35); B.kasten(-w / 2 + 6, -h / 2 + 14, w, h); B.ton("#fffaf0"); B.kasten(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18); } B.norm(); B.teil(PU.bild, -w / 2 - (k.i % 3) * w, -h / 2 - floor(k.i / 3) * h, w * 3, h * 2, (k.i % 3) / 3, ((k.i % 3) + 1) / 3, floor(k.i / 3) / 2, (floor(k.i / 3) + 1) / 2);
          B.zurueck();
        } B.norm();
        const w = PU.teile.find((q) => !q.liegt); if (w && PU.t > 2.6) { const [x, y] = lagerplatz(w.lager); pfeil(B, x, y - 110, 80); }
      } else if (!st().merk.staub && G.l.length > 16 && ST.zeit % 26 < 7) pfeil(B, 800, 1010, 80);
    },
    nacht() {},
  };

  /* ---------------------------------------------------------------- *
   *  Kapitel und Anschluss
   * ---------------------------------------------------------------- */
  K.show = {
    ziel: () => (U.offen || st().merk.plakat ? O.show : O.plakat),
    start() { if (!st().merk.showGut) { U.bis = min(U.bis, 110); sprich("show-0"); } },
    tick(k) { if (st().merk.showGut) { if (!k.gut) { k.gut = 1; spaeter(2.5, () => A.weiter()); } } else if (!U.offen && st().merk.plakat) U.bis = min(U.bis, 40); },
  };
  K.kino = { ziel: () => O.kino, start() { if (!st().merk.filmGut) sprich("kino-0"); }, tick(k) { if (st().merk.filmGut && !k.gut) { k.gut = 1; spaeter(st().merk.himmel1 ? 1.5 : 7, () => A.weiter()); } } };
  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id);
    if (id !== "hof") return;
    schilder();
    const schleicht = () => Boolean(A.nacht && A.nacht.phase === "schleichen");
    for (const t of W.tueren) if (t.stube === "show") t.aus = () => !(U.offen > 0) || schleicht(); else if (t.stube === "kino" || t.stube === "internet") t.aus = schleicht;
  };
  const tickAlt = A.tickMehr;
  A.tickMehr = (dt) => { tickAlt(dt); if (W.helden.length && hof()) tickUhr(dt); };
  const zielAlt = A.zielMehr;
  A.zielMehr = () => { if (hof() && U.offen > 0 && !A.wunsch && frei() && held().a.x < 5600 && !(A.schule && A.schule.S.ruft) && !(A.kap && A.kap.id === "ferne")) return O.show; return zielAlt ? zielAlt() : null; };
  const mehrAlt = A.vorschlaegeMehr;
  A.vorschlaegeMehr = (l) => {
    mehrAlt(l);
    if (st().kapitel < 4) return;
    l.push({ id: "show", fern: 2, bild: "h-buehne", ort: () => { U.bis = min(U.bis, 30); return O.show; } });
    l.push({ id: "kino", fern: 2, bild: "h-kino", ort: () => O.kino }, { id: "internet", fern: 2, bild: "h-internet", ort: () => O.internet });
  };
  A.show = { U, FILME, V, G, PU, NUMMERN };
})();
