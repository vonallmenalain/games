/* =====================================================================
   Reitplatzferien – die Schule und der Bus

     Schule    Immer wieder läutet die Glocke auf dem Schulhaus. Dann
               müssen wirklich alle ins Klassenzimmer, von jeder Insel:
               Die Freundinnen laufen los, man selber hat etwas Zeit, um
               hinzureiten – wer dann noch draussen ist, den trägt der
               Schulwind hinüber. Nach der Stunde steht man wieder dort,
               wo man war. Zuerst wird an der Tafel gerechnet, dann lernt
               man, was gefährlich ist, oder etwas über Einhornbabys.
     Rechnen   Zählen, Zusammenzählen, Wegnehmen, «Wo sind mehr?». Jede
               Aufgabe wird vorgelesen; was auf der Tafel klebt, lässt
               sich antippen und zählt dabei mit. Mit jeder Schulstunde
               werden die Zahlen etwas grösser, höchstens bis zehn.
     Bus       Drei Haltestellen und das eigene Zuhause, ausserhalb der
               Einhornwelt. Übers Meer fliegt er, denn er hat ein Horn.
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
  const { held, echte, sache, K } = A.innen;
  const O = R.ORTE;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const sprich = (...a) => R.sprich(...a);
  const spaeter = A.spaeter;
  const st = () => R.stand;
  const weit = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const einmal = (was, ...saetze) => { if (st().merk[was]) return false; st().merk[was] = 1; sprich(...saetze); R.sichern(); return true; };
  const hof = () => W.land && W.land.id === "hof";
  const { RAUM, SICHT, pfeil, schein, stoss, look } = ST.innen;
  const spaet = ST.innen.spaeter;

  /* ---------------------------------------------------------------- *
   *  Die Glocke draussen
   * ---------------------------------------------------------------- */
  const S = { uhr: 150, ruft: 0, kling: 0, drin: 0, holt: 0, PAUSE: 270, WARTET: 36 };
  const abKapitel = () => st().kapitel >= A.REIHE.indexOf("schule");
  const frei = () => hof() && !A.ereignis && !A.nacht && !A.abend && !W.nacht && !A.fest && !A.rennen && !A.hilfe && W.zeit > W.sperre && !(A.tore && A.tore.N.ph) && !W.helden.some((h) => h.imLoch || h.gefangen || h.entzaubert);
  const turm = () => { const d = W.land.dinge.find((q) => q.id === "schule"); return d ? { x: d.x, y: d.y, h: d.h } : null; };
  function glockenschlag() {
    S.kling = 2.4; for (let i = 0; i < 3; i++) spaeter(i * 0.75, () => klang("glocke", { laut: 0.9 }));
  }
  // Alle Freundinnen traben zur Schule und verschwinden in der Tür
  function alleHinein() {
    for (const f of echte()) {
      if (f.schulKi || f.renn) continue;
      f.folgt = 0;
      f.schulKi = f.ki;
      f.ki = (q) => { const dx = O.schule.x - q.p.x, dy = O.schule.y - q.p.y, d = hypot(dx, dy) || 1; if (d > 900 && !R.B.sicht(q.p.x, q.p.y, 260)) { q.p.x = O.schule.x + (q.p.x < O.schule.x ? -620 : 620); q.p.y = O.schule.y + rnd(60, 160); } if (d < 60) { if (!q.fort) { q.fort = true; if (R.B.sicht(q.p.x, q.p.y, 100)) klang("tuer"); } return [0, 0]; } return [dx / d, dy / d]; };
    }
  }
  function alleHeraus() {
    echte().forEach((f, i) => { if (!f.schulKi) return; f.ki = f.schulKi; f.schulKi = null; if (f.fort) { f.fort = false; f.p.x = O.schule.x + (i - 1.5) * 90; f.p.y = O.schule.y + 30; f.p.vz = 300; f.p.z = 1; } });
  }
  // Wer noch draussen ist, den holt der Schulwind: Alle müssen hinein
  function schulwind() {
    S.holt = 1; W.sperre = W.zeit + 3; klang("wind"); klang("funkeln"); sprich("schule-holt");
    for (const h of W.helden) {
      h.ziel = null;
      W.effekte.push({ t: 0, dauer: 2.8, y: 0, tick() { for (let i = 0; i < 3; i++) { const w = this.t * 7 + i * 2.1, u = rnd(0, 1), r = 130 - u * 50; P.wurf({ x: h.a.x + cos(w) * r, y: h.a.y + sin(w) * r * 0.3, z: 10 + u * 230, vx: -sin(w) * 190, vz: 70, form: wahl(["~funke", "~note", "~blatt"]), f: wahl(wahl(R.BOGEN)), s: rnd(18, 38), vd: 4, dauer: 0.8, licht: 0.4 }); } } });
    }
    spaeter(2.7, () => { S.holt = 0; if (S.ruft && hof() && !ST.an) R.stube("schule", { geholt: 1 }); });
  }
  A.schuleLaeuten = () => { S.ruft = 0.01; S.mahnt = 0; S.uhr = S.PAUSE; glockenschlag(); sprich("schule-laeutet"); alleHinein(); };
  function tickSchule(dt) {
    S.kling = max(0, S.kling - dt);
    const t = turm();
    if (t && S.kling && Math.random() < dt * 9) P.wurf({ x: t.x + rnd(-50, 50), y: t.y, z: t.h * 0.86 + rnd(-10, 30), vx: rnd(-90, 90), vz: rnd(20, 90), form: "~note", f: wahl(GOLD), s: rnd(24, 44), dauer: 1.5, licht: 0 });
    if (S.ruft) {
      S.ruft += dt; A.naechstes = max(A.naechstes, 12);
      if (!hof() || W.nacht || A.nacht || S.ruft > 400) { S.ruft = 0; S.uhr = S.PAUSE; alleHeraus(); return; } // in der Nacht ist keine Schule
      const n = floor(S.ruft / 15); if (n !== S.mahnt) { S.mahnt = n; if (frei() && !S.holt) { glockenschlag(); if (n === 1 && !R.redet()) sprich("schule-warte"); } }
      if (S.ruft > S.WARTET && !S.holt && frei()) schulwind();
      return;
    }
    if (!abKapitel() || !frei() || (A.kap && A.kap.id === "show")) return;
    S.uhr -= dt;
    if (S.uhr < 0 && !R.redet() && !A.wunsch) A.schuleLaeuten();
  }

  /* ---------------------------------------------------------------- *
   *  Aufgaben
   * ---------------------------------------------------------------- */
  const SACHEN = ["e-apfel", "e-erdbeer", "hufeisen", "kueken", "e-rueebli", "ei", "i-stern", "falter"];
  const mische = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const zahlen = (n) => { const l = new Set([n]); while (l.size < 3) { const m = n + wahl([-2, -1, 1, 2, 3]); if (m > 0 && m <= 10) l.add(m); } return [...l].sort((a, b) => a - b).map((z) => ({ zahl: z, gut: z === n })); };
  function rechnung(art) {
    const gross = min(10, 4 + (st().schule || 0)), bild = wahl(SACHEN);
    if (art === "zaehlen") { const n = floor(rnd(2, gross + 0.99)); return { art, bild, a: n, b: 0, satz: "rechnen-zaehlen", wahl: zahlen(n), n }; }
    if (art === "plus") { const n = floor(rnd(3, gross + 0.99)), a = floor(rnd(1, n - 0.01)); return { art, bild, a, b: n - a, satz: "rechnen-plus", wahl: zahlen(n), n }; }
    if (art === "minus") { const a = floor(rnd(3, gross + 0.99)), b = floor(rnd(1, min(a - 1, 4) + 0.99)); return { art, bild, a, b, satz: "rechnen-minus", wahl: zahlen(a - b), n: a - b }; }
    const a = floor(rnd(2, gross + 0.99)); let b = a; while (b === a) b = floor(rnd(1, gross + 0.99));
    return { art: "mehr", bild, bild2: wahl(SACHEN.filter((q) => q !== bild)), a, b, satz: "rechnen-mehr", wahl: [], n: max(a, b) };
  }
  // Bild an der Tafel, Frage, richtige Karte, falsche Karte – der Satz danach erklärt, warum
  const GEFAHR = [
    { id: "gewitter", bild: ["gewitterwolke", 270], gut: "h-hof", nein: "baum-1" }, { id: "fremde", bild: ["raeuber", 290, "e-glace"], gut: "lehrerin-1", nein: "raeuber" },
    { id: "feuer", bild: ["feuer", 270], gut: "lehrerin-2", nein: "feuer" }, { id: "eis", bild: ["eisloch", 190], gut: "schneemann", nein: "eisloch" },
    { id: "pilz", bild: ["giftpilz", 270], gut: "e-apfel", nein: "giftpilz" }, { id: "strasse", bild: ["bus", 260], gut: "h-halt", nein: "bus" },
    { id: "wasser", bild: ["delfin", 210], gut: "lehrerin-1", nein: "seerose" }, { id: "moos", bild: ["kopf-4", 250], gut: "einhorn", nein: "kopf-4" },
  ];
  const BABY = [
    { id: "milch", bild: ["baby-1", 270], gut: "flasche", nein: "popcorn" }, { id: "schlaf", bild: ["baby-2", 270], gut: "strohbett", nein: "eisloch" }, { id: "kalt", bild: ["baby-3", 270], gut: "decke", nein: "e-glace" },
    { id: "mama", bild: ["baby-1", 270], gut: "einhorn", nein: "frosch" }, { id: "fell", bild: ["baby-2", 270], gut: "buerste", nein: "messer" }, { id: "horn", bild: ["baby-3", 270], gut: "horn", nein: "drachen" },
  ];
  const kartenbild = (id) => (id === "moos" ? "moos" : id);

  /* ---------------------------------------------------------------- *
   *  Das Klassenzimmer
   * ---------------------------------------------------------------- */
  SICHT.schule = [150, 120, 1300, 1060, 960];
  const TAFEL = [436, 318, 720, 400]; // x, y, breit, hoch
  RAUM.schule = {
    treppe() { return !this.pflicht && !this.ende; }, // hat die Glocke geläutet, geht zuerst der Unterricht vor
    bleibt() { S.drin = 1; R.musik("wunder"); if (this.nr < 0 || this.fertig || !this.auf_) this.weiter(); else this.sag(this.auf_.satz); },
    auf(opt = {}) {
      this.pflicht = Boolean(S.ruft || opt.geholt); S.ruft = 0; S.uhr = S.PAUSE; S.drin = 1; R.musik("wunder");
      this.hoch = R.B.breit < R.B.hoch * 0.8; ST.blick = this.hoch ? [330, 110, 940, 1210] : null;
      this.t = 0; this.nr = -1; this.auf_ = null; this.jubel = 0; this.redet = 0; this.kling = 2.2; this.ende = 0; this.medaille = 0; this.gezaehlt = []; this.idle = 0;
      const s = st().schule || 0;
      this.plan = [["zaehlen"], [s % 2 ? "mehr" : "plus"], [s < 1 ? "mehr" : "minus"]].map(([a]) => () => rechnung(a));
      klang("glocke"); this.sag(...(st().merk.schule1 ? ["schule-2"] : ["schule-1", "schule-3"])); st().merk.schule1 = 1;
      spaet(st().merk.schule2 ? 3.4 : 8.5, () => this.weiter()); st().merk.schule2 = 1;
    },
    zu() { S.drin = 0; alleHeraus(); R.musik("hof"); },
    sag(...s) { this.redet = 2.5; sprich(...s); },
    weiter() {
      if (ST.an !== "schule" || this.ende) return;
      this.nr += 1; this.gezaehlt = []; this.idle = 0; this.tr = 0; this.hilft = 0; this.fertig = false;
      if (this.nr < 3) { this.auf_ = this.plan[this.nr](); this.sag(this.auf_.satz); klang("seite"); return; }
      if (this.nr === 3) { this.auf_ = { art: "wahl", satz: "schule-wahl", wahl: [{ bild: "gewitterwolke", thema: "gefahr" }, { bild: "baby-1", thema: "baby" }] }; this.sag("schule-wahl"); klang("seite"); return; }
      if (this.nr < 7) { this.frage(); return; }
      this.schluss();
    },
    frage() {
      const l = this.thema === "baby" ? BABY : GEFAHR, k = `schule_${this.thema}`, i = (st().merk[k] || 0) % l.length, q = l[i];
      st().merk[k] = i + 1;
      this.auf_ = { art: this.thema, q, satz: `${this.thema}-${q.id}`, wahl: mische([{ bild: q.gut, gut: true }, { bild: q.nein }]) };
      this.sag(`${this.thema}-${q.id}`); klang("seite");
    },
    schluss() {
      this.ende = 1; this.auf_ = null; st().schule = (st().schule || 0) + 1; st().merk.schuleGut = 1; R.verdiene(12); R.sichern();
      klang("fanfare"); this.jubel = 6; this.medaille = 0.01; stoss(800, 520, [...GOLD, "#ff9ecb", "#9fe6ff"], 70, 620); this.sag("schule-aus");
      spaet(3.5, () => klang("glocke")); spaet(7.5, () => { if (ST.an === "schule") R.raus("schule"); });
    },
    // Wo klebt was an der Tafel?
    orte(a) {
      const [x, y, b, h] = TAFEL, reihe = (n, x0, x1, y0, y1) => { const sp = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5, z = Math.ceil(n / sp); return Array.from({ length: n }, (_, i) => { const r = floor(i / sp), m = r === z - 1 ? n - r * sp : sp; return [x0 + ((i % sp) + 0.5 + (sp - m) / 2) * ((x1 - x0) / sp), y0 + (r + 0.5) * ((y1 - y0) / z)]; }); };
      const o = y + 24, u = y + h - 20;
      if (a.art === "plus") return [...reihe(a.a, x + 24, x + b / 2 - 44, o, u), ...reihe(a.b, x + b / 2 + 44, x + b - 24, o, u)];
      if (a.art === "mehr") return [...reihe(a.a, x + 24, x + b / 2 - 24, o, u), ...reihe(a.b, x + b / 2 + 24, x + b - 24, o, u)];
      return reihe(a.a, x + 50, x + b - 50, o, u);
    },
    gr(a) { const n = a.art === "plus" || a.art === "mehr" ? max(a.a, a.b) : a.a * 0.62; return n > 6 ? 74 : n > 4 ? 88 : n > 2 ? 108 : 132; },
    scheiben() { // die Antworten: runde Karten unter der Tafel
      const a = this.auf_; if (!a) return [];
      const n = a.wahl.length, r = n === 2 ? 128 : 104, ab = n === 2 ? 320 : 244;
      return a.wahl.map((w, i) => ({ w, x: (st().zwei ? 820 : 862) + (i - (n - 1) / 2) * ab, y: 868, r }));
    },
    tick(dt) {
      this.t += dt; this.redet = max(0, this.redet - dt); this.jubel = max(0, this.jubel - dt); this.kling = max(0, this.kling - dt); this.tr = (this.tr || 0) + dt; if (this.medaille) this.medaille += dt;
      if (R.redet()) this.redet = max(this.redet, 0.2);
      for (const g of this.gezaehlt) g.t += dt;
      const a = this.auf_;
      if (a) { for (const w of a.wahl) w.zuck = max(0, (w.zuck || 0) - dt * 2); if (!R.redet() && !this.fertig) this.idle += dt; if (this.idle > 15 && !this.fertig) { this.idle = -9; this.sag(a.satz); this.hilft = min(1, this.hilft + 0.5); } }
      if (a && a.art === "minus" && this.tr > 3.4 && !a.fort) { a.fort = 0.01; klang("sprung"); }
      if (a && a.fort) a.fort += dt;
      if (this.ende && Math.random() < dt * 14) P.wurf({ x: rnd(300, 1300), y: 140, vy: rnd(120, 220), vx: rnd(-40, 40), form: wahl(["~schnitz", "~stern"]), f: wahl(wahl(R.BOGEN)), s: rnd(16, 30), vd: rnd(-5, 5), dauer: 4, licht: 0, flatter: 1 });
    },
    richtig(x, y) {
      const a = this.auf_; this.fertig = true; this.jubel = 2.2; klang("sieg"); stoss(x, y, [...GOLD, "#8fe07a"], 46, 520);
      if (a.art === "gefahr" || a.art === "baby") { this.sag(`${a.art}-${a.q.id}-gut`); this.warteDann(); } else if (a.art === "mehr") { this.sag("rechnen-mehr-gut"); this.warteDann(); } else { this.sag(`zahl-${a.n}`); this.warteDann(); }
    },
    warteDann() { const los = ST.zeit; const schau = () => { if (ST.an !== "schule") return; if (ST.zeit - los > 2.6 && (!R.redet() || ST.zeit - los > 12)) this.weiter(); else spaet(0.4, schau); }; spaet(2.6, schau); },
    // Falsch gibt es nicht: Man zählt zusammen nach
    nochmal(w) {
      w.zuck = 1; w.weg = true; klang("stumpf"); const a = this.auf_;
      if (a.art === "gefahr") { this.sag("gefahr-nein"); return; }
      if (a.art === "baby") { this.sag("baby-nein"); return; }
      if (!this.zaehlt) { this.zaehlt = true; this.sag("rechnen-nochmal"); this.gezaehlt = []; const l = this.sichtbar(); l.forEach((i, k) => spaet(1.5 + k * 0.62, () => { if (this.auf_ === a && !this.fertig) this.zaehle(i); })); spaet(1.5 + l.length * 0.62, () => { this.zaehlt = false; }); }
    },
    sichtbar() { const a = this.auf_, n = a.art === "plus" ? a.a + a.b : a.art === "minus" ? a.a - a.b : a.a; return Array.from({ length: n }, (_, i) => i); },
    zaehle(i) { const a = this.auf_, da = this.gezaehlt.find((g) => g.i === i); if (da || (a.art === "minus" && i >= a.a - a.b)) { if (da) { da.t = 0; klang("tipp"); } return; } this.gezaehlt.push({ i, n: this.gezaehlt.length + 1, t: 0 }); klang("ton", { hoehe: this.gezaehlt.length }); const [x, y] = this.orte(a)[i]; stoss(x, y, GOLD, 8, 200); },
    tipp(x, y) {
      const a = this.auf_;
      if (hypot(x - 320, y - 440) < 130) { this.kling = 1.6; klang("glocke"); return; }
      if (!a) { stoss(x, y, GOLD, 12, 260); return; }
      if (this.fertig) { stoss(x, y, GOLD, 10, 240); return; }
      for (const s of this.scheiben()) if (hypot(x - s.x, y - s.y) < s.r + 26) {
        if (s.w.weg) { s.w.zuck = 1; klang("stumpf"); return; }
        if (a.art === "wahl") { this.thema = s.w.thema; this.fertig = true; klang("funkeln"); stoss(s.x, s.y, GOLD, 30, 420); this.nr = 3; spaet(0.8, () => { this.fertig = false; this.weiter(); }); return; }
        if (s.w.gut) this.richtig(s.x, s.y); else this.nochmal(s.w);
        return;
      }
      if (a.a && x > TAFEL[0] && x < TAFEL[0] + TAFEL[2] && y > TAFEL[1] && y < TAFEL[1] + TAFEL[3]) {
        if (a.art === "mehr") { const links = x < TAFEL[0] + TAFEL[2] / 2; if (links === a.a > a.b) this.richtig(x, y); else { klang("stumpf"); a.zuck = 1; spaet(0.5, () => { a.zuck = 0; }); this.sag("rechnen-mehr-nein"); this.hilft = 1; } return; }
        const o = this.orte(a); let b = -1, bd = 90; o.forEach(([p, q], i) => { const d = hypot(p - x, q - y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) this.zaehle(b);
        return;
      }
      stoss(x, y, GOLD, 8, 200);
    },
    zahl(B, n, x, y, h, f) { R.zahl(B, n, x, y, h, f); B.norm(); },
    malen(B) {
      const a = this.auf_, [tx, ty, tb, th] = TAFEL, mitte = tx + tb / 2;
      // Die Glocke links schwingt: nur ihr Schein, sie ist Teil des Bildes
      if (this.kling) { schein(B, 320, 440, 170, "#ffe28a", 0.5 * min(1, this.kling)); for (let i = 0; i < 2; i++) { const u = (ST.zeit * 1.3 + i * 0.5) % 1; B.ton("#ffd76a", 0.7 * (1 - u)); B.bild("~ring", 320, 440, 130 + u * 260, 0.5, 0.5); } B.norm(); }
      // Lehrerin und Kinder
      const r = this.redet > 0 ? abs(sin(ST.zeit * 9)) * 7 : 0;
      B.ton("#3a2418", 0.25); B.bild("~scheibe", 296, 1010, 190, 0.5, 0.5, 1, 0, 0.2); B.norm(); B.bild("lehrerin-1", 296, 1014 - r, 470, 0.5, 0.98, 1, sin(ST.zeit * 1.3) * 0.014 + (this.redet > 0 ? sin(ST.zeit * 5) * 0.02 : 0));
      this.kinder(B);
      if (a) {
        if (a.a) {
          const o = this.orte(a), g = this.gr(a);
          if (a.art === "plus") { B.ton("#fff8ea", 0.95); B.kasten(mitte - 30, ty + th / 2 - 6, 60, 12); B.kasten(mitte - 6, ty + th / 2 - 30, 12, 60); B.norm(); }
          if (a.art === "mehr") { B.ton("#fff8ea", 0.8); for (let i = 0; i < 9; i++) B.kasten(mitte - 4, ty + 26 + i * 40, 8, 24); B.norm(); if (this.hilft && !this.fertig) schein(B, a.a > a.b ? tx + tb * 0.25 : tx + tb * 0.75, ty + th / 2, 190, "#ffe28a", 0.35 + 0.2 * sin(ST.zeit * 4)); }
          o.forEach(([x, y], i) => {
            const u = klemm((this.tr - i * 0.07) * 4, 0, 1), z = this.gezaehlt.find((q) => q.i === i), weg = a.art === "minus" && i >= a.a - a.b && a.fort ? klemm((a.fort - (a.a - i) * 0.18) * 0.9, 0, 1) : 0;
            if (weg >= 1) return;
            const bild = a.art === "mehr" && i >= a.a ? a.bild2 : a.bild, hub = weg ? -sin(weg * PI * 0.5) * 360 : z ? -max(0, 1 - z.t * 2.4) * 26 : sin(ST.zeit * 2 + i) * 3, sch = a.zuck ? sin(ST.zeit * 40) * 6 : 0;
            B.norm(); if (weg) B.deck(1 - weg * weg); B.bild(bild, x + weg * 220 + sch, y + hub, g * u * (z ? 1.08 : 1), 0.5, 0.5, 1, weg * 3); if (weg) B.deck(1);
            if (z) { B.ton("#ffffff", 0.95); B.bild("~scheibe", x + g * 0.42, y - g * 0.4, 46, 0.5, 0.5); this.zahl(B, z.n, x + g * 0.42, y - g * 0.4, 25, "#5a3b10"); }
          });
        }
        if (a.q) { // Gefahr oder Einhornbaby: gross an der Tafel
          const [bild, h, dazu] = a.q.bild, y = ty + th * 0.52, w = a.art === "baby" ? abs(sin(ST.zeit * 2.2)) * 10 : 0;
          if (a.q.id === "gewitter" && (ST.zeit * 0.7) % 1 < 0.09) { B.ton("#fff6c2", 0.4, 1); B.kasten(tx, ty, tb, th); }
          if (a.q.id === "moos") { B.ton("#7fb84a"); B.bild("~scheibe", mitte, y + 70, 520, 0.5, 0.5, 1, 0, 0.3); B.ton("#5f9a3a"); B.bild("~scheibe", mitte, y + 76, 380, 0.5, 0.5, 1, 0, 0.26); B.norm(); }
          if (a.q.id === "wasser") { B.ton("#4aa9c6"); B.kasten(tx + 20, y + 40, tb - 40, 120); for (let i = 0; i < 6; i++) { B.ton("#a6dce8"); B.bild("~welle", tx + 90 + i * 110, y + 66 + sin(ST.zeit * 2 + i) * 6, 64, 0.5, 0.94); } B.norm(); }
          B.bild(bild, mitte, y - w - (a.q.id === "moos" ? 30 : 0), h * min(1, this.tr * 3), 0.5, 0.5, 1, sin(ST.zeit * 1.6) * 0.03); if (dazu) B.bild(dazu, mitte + 150, y + 20 + sin(ST.zeit * 3) * 8, 150, 0.5, 0.5, 1, 0.1);
          if (a.q.id === "feuer") schein(B, mitte, y, 240, "#ffb04a", 0.4 + 0.1 * sin(ST.zeit * 9));
          if (a.q.id === "kalt") for (let i = 0; i < 9; i++) { const u = (ST.zeit * 0.3 + i / 9) % 1; B.ton("#ffffff", 0.9 * (1 - abs(u - 0.5) * 1.6)); B.bild("~flocke", tx + 60 + ((i * 173) % (tb - 120)), ty + 20 + u * (th - 40), 32, 0.5, 0.5, 1, ST.zeit + i); } B.norm();
        }
        if (a.art === "wahl") { B.bild("schulsack", mitte, ty + th * 0.5, 250, 0.5, 0.5, 1, sin(ST.zeit * 1.5) * 0.04); }
        for (const s of this.scheiben()) {
          const u = klemm(this.tr * 3 - 0.6, 0, 1), sch = s.w.zuck ? sin(ST.zeit * 42) * 10 * s.w.zuck : 0, an = this.fertig && s.w.gut, rr = s.r * u * (an ? 1.1 + 0.05 * sin(ST.zeit * 8) : 1), hilft = this.hilft >= 1 && s.w.gut && !this.fertig;
          if (hilft || an) schein(B, s.x, s.y, s.r * 1.8, an ? "#a8ff8a" : "#ffe28a", 0.5 + 0.2 * sin(ST.zeit * 4));
          B.ton("#4a3550", 0.28); B.bild("~scheibe", s.x + sch + 3, s.y + 9, rr * 2, 0.5, 0.5); B.ton(an ? "#7fd06a" : s.w.weg ? "#cfc6c8" : a.art === "gefahr" ? "#ffb04a" : a.art === "baby" ? "#ff9ecb" : "#ffc83a"); B.bild("~scheibe", s.x + sch, s.y, rr * 2, 0.5, 0.5); B.ton(s.w.weg ? "#e6dfe0" : "#fffaf0"); B.bild("~scheibe", s.x + sch, s.y, rr * 1.78, 0.5, 0.5); B.norm();
          if (u < 0.5) continue;
          if (s.w.zahl) { this.zahl(B, s.w.zahl, s.x + sch, s.y - 24, 84, s.w.weg ? "#a79aa0" : "#4a2f6b"); const n = s.w.zahl, sp = min(5, n); B.ton(s.w.weg ? "#b9adb2" : "#e8504f"); for (let i = 0; i < n; i++) B.bild("~scheibe", s.x + sch + ((i % 5) - (min(sp, n - floor(i / 5) * 5) - 1) / 2) * 20, s.y + 44 + floor(i / 5) * 19, 16, 0.5, 0.5); B.norm(); } else this.karte(B, s.w.bild, s.x + sch, s.y, s.r * 1.24, s.w.weg);
        }
      }
      if (this.medaille) { const u = min(1, this.medaille * 2); schein(B, 800, 520, 330, "#ffe28a", 0.8 * u); B.bild("medaille", 800, 520 + sin(ST.zeit * 2) * 8, 330 * u * (1 + 0.14 * sin(min(1, this.medaille) * PI)), 0.5, 0.5, 1, sin(ST.zeit * 1.6) * 0.07); B.norm(); }
    },
    karte(B, bild, x, y, g, grau) {
      if (grau) B.grau(0.85);
      if (bild === "einhorn") R.einhorn(B, look(0), x + 6, y + g * 0.42, 0, g * 0.00125, { dir: 1, horn: 1, fluegel: 1, flug: 0.6, zeit: ST.zeit }); else { const q = B.mass(bild), f = g / max(q.w, q.h); B.bild(bild, x, y, q.h * f, 0.5, 0.5); }
      B.grau(0); B.norm();
    },
    // Die Freundinnen stehen rechts, man selber vorne auf dem Teppich
    kinder(B) {
      const da = st().kinder.slice(0, st().zwei ? 2 : 1), andere = R.KINDER.filter((k) => !da.includes(k.id)).slice(0, 4), froh = this.jubel > 0 ? 1 : 0;
      andere.forEach((k, i) => { const x = (da.length > 1 ? 1310 : 1268) + (i % 2) * 130 - floor(i / 2) * 40, y = 930 + floor(i / 2) * 130 + (i % 2) * 20, hub = froh * abs(sin(ST.zeit * 6 + i)) * 40; B.ton("#3a2418", 0.25); B.bild("~scheibe", x, y, 90, 0.5, 0.5, 1, 0, 0.2); B.norm(); R.maedchen(B, { kopf: k.kopf, haar: k.haar, str: k.str, kleid: 1 }, x, y, hub, 0.42, { dir: -1, zeit: ST.zeit + i, tempo: 0, gang: 0 }); });
      da.forEach((_, n) => { const m = look(n).m, x = n ? 1212 : 446, y = 1112, hub = froh * abs(sin(ST.zeit * 6.6 + n)) * 52; B.ton("#3a2418", 0.25); B.bild("~scheibe", x, y, 110, 0.5, 0.5, 1, 0, 0.2); B.norm(); R.maedchen(B, m, x, y, hub, 0.46, { dir: n ? -1 : 1, zeit: ST.zeit + n, tempo: 0, gang: 0 }); });
    },
    nacht() {},
  };

  /* ---------------------------------------------------------------- *
   *  Der Bus
   * ---------------------------------------------------------------- */
  // Kulisse, Himmel, fliegt er dorthin?
  const ZIELE = { haus: ["f-stadt", 0], halt1: ["f-wiese", 0], halt2: ["f-meer", 1], halt3: ["f-meer", 1] };
  const FENSTER = [[0.13, 0.4], [0.275, 0.4], [0.43, 0.4]]; // wo die Köpfe aus dem Bus schauen
  const FAHRT = 13;
  RAUM.bus = {
    filmblatt: true,
    auf(opt) {
      this.von = opt.von || (opt.ding && opt.ding.halt) || "halt1"; this.ziel = null; this.t = 0; this.hupt = 0; this.koepfe = [0, 0, 0]; this.weg = 0;
      ST.blick = R.B.breit < R.B.hoch * 0.8 ? [330, -140, 940, 1300] : [60, 90, 1480, 900]; R.musik("fest");
      klang("auf"); sprich(...(st().merk.bus1 ? ["bus-wohin"] : ["bus-1", "bus-wohin"])); st().merk.bus1 = 1;
      spaet(0.5, () => this.frag());
    },
    frag() { R.busWahl(Object.keys(ZIELE).filter((z) => z !== this.von), (z) => this.los_(z), () => { if (ST.an === "bus" && !this.ziel) { if (this.von === "haus") R.stube("daheim", { wieder: 1 }); else R.raus("bus"); } }); },
    los_(z) { this.ziel = z; this.t = 0; klang("tut"); klang("wieher"); spaet(0.7, () => sprich(`bus-nach-${z}`)); },
    zu() { R.musik("hof"); },
    fliegt() { return this.ziel && (ZIELE[this.ziel][1] || ZIELE[this.von][1]) ? klemm(min(this.t - 2, FAHRT - 1.4 - this.t) / 1.6, 0, 1) : 0; },
    tick(dt) {
      this.t += dt; this.hupt = max(0, this.hupt - dt); this.koepfe = this.koepfe.map((k) => max(0, k - dt));
      if (!this.ziel) return;
      const v = klemm(min(this.t, FAHRT - this.t) / 1.6, 0, 1); this.weg += dt * 430 * v;
      const f = this.fliegt();
      if (f > 0.1 && Math.random() < dt * 40) P.wurf({ x: 420, y: 690 - f * 120 + rnd(-60, 60), vx: -320, form: wahl(["~stern", "~funke"]), f: wahl(wahl(R.BOGEN)), s: rnd(18, 40), dauer: 1.1 });
      if (!f && v > 0.5 && Math.random() < dt * 12) P.wurf({ x: 420, y: 880, vx: -160, vy: -30, form: "~wolke", f: "#efe6da", s: rnd(26, 50), sEnd: 80, dauer: 0.8, licht: 0, a: 0.7 });
      if (this.t > FAHRT && !this.da) { this.da = 1; klang("tut"); klang("auf"); this.da = 0; const z = this.ziel; this.ziel = null; this.t = -99; if (z === "haus") R.stube("daheim"); else { A.busAn = z; R.raus("bus"); } }
    },
    tipp(x, y) {
      for (let i = 0; i < 3; i++) { const [a, b] = this.ort(i); if (hypot(x - a, y - b) < 90) { this.koepfe[i] = 1; klang("juhu"); stoss(a, b - 40, GOLD, 12, 260); return; } }
      klang("tut"); this.hupt = 0.5; for (let i = 0; i < 4; i++) P.wurf({ x: 1180, y: 600, vx: rnd(60, 240), vy: rnd(-160, -40), form: "~note", f: wahl(GOLD), s: rnd(30, 54), dauer: 1.1, licht: 0 });
      if (!this.ziel && !R.wahlOffen()) this.frag();
    },
    bus() { const f = this.fliegt(), fahrt = this.ziel ? 1 : 0; return { h: 520, x: 800, y: 900 - f * 190 + abs(sin(ST.zeit * 9)) * -5 * fahrt * (1 - f) + sin(ST.zeit * 2) * 14 * f, neig: -f * 0.05 + sin(ST.zeit * 2 + 1) * 0.02 * f }; },
    ort(i) { const b = this.bus(), q = R.B.mass("bus"), w = b.h * q.w / q.h; return [b.x + (FENSTER[i][0] - 0.5) * w, b.y - b.h + FENSTER[i][1] * b.h]; },
    malen(B) {
      const u = this.ziel ? klemm((this.t / FAHRT - 0.42) / 0.16, 0, 1) : 0, x0 = -700, br = 3000, f = this.fliegt(), y0 = 40, h = 860, b = h * 16 / 9;
      const kulisse = (name, a) => { if (a <= 0) return; const s = (this.weg * 0.55) % (b * 2); B.ton(null, a); for (let i = -1; i < 4; i++) { const x = x0 - s + i * b; if (x < 2300 && x + b > -700) B.teil(name, x, y0 - 200, b + 1, h + 200, 0, 1, 0, 1, i % 2 !== 0); } B.norm(); };
      B.ton("#d9ecf6"); B.kasten(-2000, -1600, 5200, 4000);
      B.norm(); kulisse(ZIELE[this.von][0], 1); if (this.ziel) kulisse(ZIELE[this.ziel][0], u);
      // Strasse oder, unter dem fliegenden Bus, das Meer
      const strasse = (a) => { if (a <= 0) return; B.ton("#8d8796", a); B.kasten(x0 - 1000, 830, br + 2000, 900); B.ton("#a49eac", a); B.kasten(x0 - 1000, 830, br + 2000, 14); B.ton("#fff3cf", a); for (let i = 0; i < 16; i++) B.kasten(x0 + i * 260 - (this.weg % 260), 938, 130, 14); B.norm(); };
      strasse(1); if (f > 0) { B.ton("#3f9fc4", f); B.kasten(x0 - 1000, 820, br + 2000, 900); for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { B.ton(["#a6dce8", "#7cc6dc", "#5bb2d0"][r], f); B.bild("~welle", x0 + i * 200 - ((this.weg * (0.7 + r * 0.2)) % 200) + r * 70, 860 + r * 60 + sin(ST.zeit * 2 + i) * 8, 90, 0.5, 0.94); } B.norm(); }
      const q = this.bus();
      B.ton("#2a2030", 0.26 * (1 - f * 0.6)); B.bild("~scheibe", q.x, 906, 700 * (1 - f * 0.3), 0.5, 0.5, 1, 0, 0.12); B.norm();
      if (f > 0.05) for (const s of [-1, 1]) { B.ton(null, 0.95); B.bild("falter", q.x - 40 + s * 20, q.y - 420, 430 * f, 0.5, 0.5, s * (0.5 + 0.5 * abs(sin(ST.zeit * 8))), -0.3 * s); B.norm(); }
      const da = st().kinder.slice(0, st().zwei ? 2 : 1), wer = [...da.map((_, n) => look(n).m), ...R.KINDER.filter((k) => !da.includes(k.id)).map((k) => ({ kopf: k.kopf, haar: k.haar, str: k.str }))];
      for (let i = 0; i < 3; i++) { const n = 2 - i, m = wer[n]; if (!m || (n >= da.length)) continue; const [x, y] = this.ort(i); R.kopfAllein(B, m, x, y + 92 - this.koepfe[i] * 16, 0.3, sin(ST.zeit * 2 + i) * 0.05); B.norm(); }
      B.bild("bus", q.x, q.y, q.h * (1 + this.hupt * 0.05), 0.5, 1, 1, q.neig); B.norm();
    },
    nacht() {},
  };
  /* Wer ausgestiegen ist, steht an der Haltestelle, für die man die Karte nahm */
  const rausAlt = A.raus;
  A.raus = (grund) => {
    rausAlt(grund);
    const z = A.busAn; A.busAn = null;
    if (grund === "bus" && z && hof()) {
      const o = O[z];
      W.helden.forEach((h, i) => { A.ninjaWeg(h); if (h.stall === 2) h.stall = 0; W.sitzt(h); h.ziel = null; for (const k of [h.p, h.m]) Object.assign(k, { x: o.x + i * 90, y: o.y + 20, z: 0, vx: 0, vy: 0, vz: 0, fliegt: false, ueberWasser: false, ueberBerg: 0 }); });
      for (const f of echte()) if (!f.schulKi) { f.p.x = o.x + rnd(-200, 200); f.p.y = o.y + rnd(60, 160); }
      W.springKamera(o.x, o.y); A.wunsch = null; for (const t of W.tueren) if (t.stube === "bus") t.ruhe = true;
      spaeter(0.5, () => sprich(`bus-da-${z}`));
    }
    if (grund === "schule") { for (const t of W.tueren) if (t.stube === "schule") t.ruhe = true; }
  };

  /* ---------------------------------------------------------------- *
   *  Daheim: das eigene Zuhause, ganz ohne Einhörner
   * ---------------------------------------------------------------- */
  SICHT.daheim = [40, 180, 1520, 1000, 1000];
  // Ort zum Hingehen, Mitte und Halbmass zum Antippen
  const PLATZ = { guetzli: [430, 1120, 214, 1040, 160, 130], sofa: [500, 1040, 330, 860, 240, 180], fenster: [830, 960, 833, 520, 190, 210], bett: [1040, 1010, 1140, 860, 230, 110], regal: [1120, 1010, 1180, 470, 100, 100], lampe: [1000, 1000, 1213, 590, 60, 60], tuer: [1440, 1090, 1478, 680, 80, 390] };
  RAUM.daheim = {
    auf(opt) {
      this.m = { x: opt.wieder ? 1400 : 1420, y: 1080, zx: 900, zy: 1080, dir: -1, dirS: -1, gang: 0, tempo: 0, z: 0 }; this.was = null; this.schlaf = 0; this.t = 0; this.sitzt = 0; this.licht = 0; this.plaudert = 0;
      ST.blick = R.B.breit < R.B.hoch * 0.8 ? [300, 120, 1220, 1120] : null;
      R.musik("hof"); klang("tuer"); st().merk.daheim = 1; R.sichern(); if (!opt.wieder) sprich(...(st().merk.daheim1 ? ["daheim-1"] : ["daheim-1", "daheim-2"])); st().merk.daheim1 = 1;
    },
    zu() { ST.nacht = ST.nachtZiel = 0; },
    tick(dt) {
      this.t += dt; const m = this.m, dx = m.zx - m.x, dy = m.zy - m.y, d = hypot(dx, dy);
      if (this.schlaf) { this.schlaf += dt; if (Math.random() < dt * 1.5) klang("zaehl", { laut: 0.05 }); if (this.schlaf > 9) { this.schlaf = 0; ST.nachtZiel = 0; klang("hahn"); m.x = 1040; m.y = 1010; m.zx = 960; m.zy = 1080; sprich("daheim-wach"); } return; }
      if (d > 6) { const v = min(d, 440 * dt); m.x += (dx / d) * v; m.y += (dy / d) * v; m.tempo = 0.8; m.gang += dt * 11; if (abs(dx) > 8) m.dir = dx > 0 ? 1 : -1; } else { m.tempo = 0; if (m.dann) { const t = m.dann; m.dann = null; t(); } }
      m.dirS = misch(m.dirS, m.dir, 0.2); this.sitzt = max(0, this.sitzt - dt); this.plaudert = max(0, this.plaudert - dt);
    },
    geh(was, dann) { const [x, y] = PLATZ[was]; Object.assign(this.m, { zx: x, zy: y, dann }); klang("tipp"); },
    tipp(x, y) {
      if (this.schlaf) { this.schlaf = 8.9; return; }
      for (const [was, p] of Object.entries(PLATZ)) if (abs(x - p[2]) < p[4] && abs(y - p[3]) < p[5]) { this.sitzt = 0; this.geh(was, () => this.tu(was)); return; }
      this.sitzt = 0; Object.assign(this.m, { zx: klemm(x, 380, 1420), zy: klemm(y, 1000, 1140), dann: null }); klang("tipp");
    },
    tu(was) {
      const m = this.m;
      if (was === "tuer") { klang("tuer"); R.stube("bus", { von: "haus" }); return; }
      if (was === "guetzli") { m.dir = -1; klang("mampf"); stoss(260, 980, ["#d9a05a", "#8a5a34", "#fff3cf"], 14, 220, "~scheibe", 12); this.mampft = ST.zeit + 2; if (!R.redet()) sprich("daheim-guetzli"); return; }
      if (was === "sofa") { this.sitzt = 8; m.dir = 1; klang("sprung"); klang("juhu"); if (!R.redet()) einmal("daheimSofa", "daheim-sofa"); return; }
      if (was === "bett") { this.schlaf = 0.01; ST.nachtZiel = 0.62; klang("lehrton"); sprich("daheim-bett"); return; }
      if (was === "fenster") { klang("pfiff"); this.vogel = ST.zeit; if (!R.redet()) einmal("daheimFenster", "daheim-fenster"); return; }
      if (was === "lampe") { this.licht = this.licht ? 0 : 1; klang("tipp"); ST.nachtZiel = this.licht ? 0.45 : 0; return; }
      if (was === "regal") { this.spielt = ST.zeit; klang("funkeln"); klang("wieher", { laut: 0.5 }); stoss(1180, 470, ["#ff9ecb", "#ffd23e"], 20, 260, "~herz", 26); if (!R.redet()) einmal("daheimRegal", "daheim-regal"); }
    },
    malen(B) {
      const m = this.m, zwei = st().zwei;
      // Draussen vor dem Fenster fliegt ein Vogel vorbei
      if (this.vogel && ST.zeit - this.vogel < 4) { const u = (ST.zeit - this.vogel) / 4; B.bild("vogel", 690 + u * 290, 470 + sin(u * 12) * 20, 60, 0.5, 0.5, -1); B.norm(); }
      B.bild("i-baer", 1318, 392 + (this.spielt && ST.zeit - this.spielt < 1.5 ? -abs(sin((ST.zeit - this.spielt) * 8)) * 26 : 0), 84, 0.5, 1); B.norm();
      const schatten = (x, y, b) => { B.ton("#3a2418", 0.24); B.bild("~scheibe", x, y, b, 0.5, 0.5, 1, 0, 0.2); B.norm(); };
      const zieh = (n, x, y, z, o) => R.maedchen(B, { ...look(n).m, krone: 0 }, x, y, z, 0.5, { zeit: ST.zeit + n * 3, tempo: 0, gang: 0, dir: 1, ...o });
      if (this.schlaf) { R.kopfAllein(B, { ...look(0).m, krone: 0, schlaeft: 1, maske: null }, 1262, 842, 0.25, 1.15); for (let i = 0; i < 3; i++) { const u = (ST.zeit * 0.4 + i / 3) % 1; R.zeichenZ(B, 1330 + u * 70, 760 - u * 130, 30 + u * 30, 1 - u); } } else if (this.sitzt) { const h = abs(sin(ST.zeit * 5)) * 46; zieh(0, 340, 930 - h, 0, { dir: 1 }); } else { schatten(m.x, m.y, 120); zieh(0, m.x, m.y, 0, { dir: m.dirS, gang: m.gang, tempo: m.tempo }); if (this.mampft > ST.zeit) { B.bild("e-schoggi", m.x - 46, m.y - 150, 44, 0.5, 0.5); B.norm(); } }
      if (zwei) { schatten(760, 1120, 120); zieh(1, 760, 1120, 0, { dir: 1 }); }
      if (this.licht) schein(B, 1213, 590, 300, "#ffd98a", 0.5);
      if (this.t > 9 && !this.schlaf) pfeil(B, 1478, 320, 96);
    },
    nacht(B) { schein(B, 1213, 590, 330, "#ffd98a", 0.7); schein(B, 833, 500, 260, "#c9d6ff", 0.3); },
  };

  /* ---------------------------------------------------------------- *
   *  Kapitel und Anschluss
   * ---------------------------------------------------------------- */
  K.schule = {
    ziel: () => O.schule,
    start(k) { if (st().merk.schuleGut) return; spaeter(3, () => { k.los = 1; if (hof()) { glockenschlag(); sprich("schule-0"); alleHinein(); S.ruft = 0.01; S.mahnt = 0; } }); },
    tick(k) { S.uhr = max(S.uhr, 60); if (st().merk.schuleGut && !k.gut) { k.gut = 1; spaeter(2.5, () => A.weiter()); } else if (k.los && !S.ruft && !k.gut && frei()) { S.ruft = 0.01; S.mahnt = 0; alleHinein(); } },
  };
  K.bus = { ziel: () => { const a = held().a; return ["halt1", "halt2", "halt3"].map((z) => O[z]).sort((p, q) => weit(p, a) - weit(q, a))[0]; }, start() { if (!st().merk.daheim) sprich("bus-0"); }, tick(k) { if (st().merk.daheim && !k.gut) { k.gut = 1; spaeter(2, () => A.weiter()); } } };

  const betreteAlt = A.betreteMehr;
  A.betreteMehr = (id) => {
    betreteAlt(id);
    S.ruft = 0; S.kling = 0; if (S.uhr < 30) S.uhr = 30;
    if (id !== "hof") return;
    const zuFrueh = () => st().kapitel < 4 || Boolean(A.nacht && A.nacht.phase === "schleichen");
    for (const t of W.tueren) if (t.stube === "schule" || t.stube === "bus") t.aus = zuFrueh;
  };
  const tickAlt = A.tickMehr;
  let hinT = 0;
  A.tickMehr = (dt) => {
    tickAlt(dt);
    if (!W.helden.length || !hof()) return;
    tickSchule(dt);
    hinT += dt; if (hinT < 1) return; hinT = 0;
    if (st().kapitel >= 4 && !st().merk.bus1 && !R.redet() && frei() && !A.wunsch && !S.ruft && ["halt1", "halt2", "halt3"].some((z) => weit(O[z], held().a) < 260)) einmal("busHinweis", "bus-halt");
  };
  const zielAlt = A.zielMehr;
  A.zielMehr = () => { if (hof() && S.ruft && !A.wunsch && frei()) return O.schule; return zielAlt ? zielAlt() : null; };
  const mehrAlt = A.vorschlaegeMehr;
  A.vorschlaegeMehr = (l) => {
    mehrAlt(l);
    if (st().kapitel < 4) return;
    l.push({ id: "schule", fern: 2, bild: "h-schule", ort: () => O.schule }, { id: "bus", fern: 2, bild: "bus", ort: () => { const a = held().a; return ["halt1", "halt2", "halt3"].map((z) => O[z]).sort((p, q) => weit(p, a) - weit(q, a))[0]; } });
  };
  A.schule = { S, rechnung, GEFAHR, BABY };
})();
