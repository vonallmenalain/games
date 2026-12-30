/* =====================================================================
   Reitplatzferien – die Stuben

   Jede Stube ist ein aufgeklapptes Buch (ein Bild von 1600 × 1200) und
   dieselbe Zeichenfläche wie die Welt. Gerechnet wird in den Bildpunkten
   des Bildes; «sicht» sagt, welcher Ausschnitt gross gezeigt wird.

     zimmer     Bett, Kasten (Kleider, Frisuren, Haarfarben, Strähnen),
                Telefon, Tablet, eigene Sachen aufstellen
     stall      Glitzer aus der Box verstreuen, Mähne und Fell färben
     kamera     sechs Bildschirme: Kommen Böse?
     baeckerei  Guetzli backen, das Einhorn futtert sie
     stern      Sterne zum Einhorn verbinden
     feen       Nester antippen, die Flirrfeen singen
     malen      Ausmalbilder (eigene Leinwand im HTML)
     film       Einhorn-Filme auf dem Tablet
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const { rnd, wahl, klemm, misch, GOLD } = W;
  const { sin, cos, abs, min, max, hypot, PI, floor } = Math;
  const klang = (n, o) => R.klang && R.klang(n, o);
  const st = () => R.stand;

  const ST = { an: null, zeit: 0, P: R.schnipsel(), griff: null, wer: 0, blick: null, uhr: [] };
  R.ST = ST;
  const spaeter = (t, tu) => ST.uhr.push({ t: ST.zeit + t, tu });
  const P = ST.P;
  const look = (i) => W.aussehen(W.helden[i] || W.helden[0]);

  /* ---- Was man kaufen kann (Preis in Glitzer) ---- */
  const DINGE = [
    { id: "i-teppich", preis: 0, h: 150, boden: 1 }, { id: "i-baer", preis: 0, h: 190 }, { id: "i-wuerfel", preis: 4, h: 150 }, { id: "i-blume", preis: 4, h: 190 }, { id: "i-wimpel", preis: 5, h: 120, wand: 1 }, { id: "i-herz", preis: 5, h: 140, wand: 1 },
    { id: "i-kugel1", preis: 6, h: 160 }, { id: "i-stern", preis: 6, h: 140, wand: 1 }, { id: "i-statue", preis: 8, h: 230 }, { id: "i-lichter", preis: 8, h: 130, wand: 1 }, { id: "i-kugel2", preis: 10, h: 170 }, { id: "i-schaukel", preis: 12, h: 230 },
  ];
  const DING = Object.fromEntries(DINGE.map((d) => [d.id, d]));
  const KLEIDER = [[1, 0], [6, 0], [2, 8], [3, 10], [5, 16], [4, 20]];
  const HAARE = ["#d99a3e", "#3a2b52", "#f1dfae", "#33211c", "#c2562a", "#8a4b2c", "#ff8fc4", "#5ab0e8", "#7ccf6a", "#b07be0"];
  const STRAEHNEN = ["#ff7eb6", "#ffd23e", "#7fd4f2", "#7fd06a", "#38b8c9", "#ff6a4a", "#b07be0", "#ffffff"];
  const MAEHNEN = [["#5b3f9c", "#ffd23e"], ["#a9dcf2", "#4aa9dc"], ["#5aa648", "#f29ac0"], ["#2f8fc6", "#5fe0d2"], ["#e2679a", "#ffc1d8"], ["#f2a24a", "#ffe08a"], ["#e8504f", "#ffb84a"], ["#4a3a6a", "#c79bff"], ["#ffffff", "#ffd0e4"], ["regenbogen"]];
  const FELLE = ["#ffffff", "#e6def6", "#f2fbff", "#fff3dc", "#ffe1ec", "#dff3e2", "#f2d6b8", "#c9c2dc"];
  Object.assign(R, { DINGE, MAEHNEN });

  const hat = (id) => st().besitz.includes(id);
  function nimm(id, preis) { // kaufen, falls nötig; false = zu wenig Glitzer
    if (!preis || hat(id)) return true;
    if (st().glitzer < preis) { klang("stumpf"); R.sprich("zu-wenig"); return false; }
    R.verdiene(-preis); st().besitz.push(id); klang("kauf"); R.sichern(); return true;
  }

  /* ---------------------------------------------------------------- *
   *  Rahmen
   * ---------------------------------------------------------------- */
  const SICHT = { zimmer: [60, 90, 1480, 1060, 1180], stall: [60, 70, 1490, 1060, 1000], kamera: [100, 80, 1400, 1060, 1060], baeckerei: [90, 80, 1430, 1100, 1100], stern: [60, 60, 1500, 1110, 1000], feen: [0, 0, 1600, 1200, 1100], film: [0, 0, 1600, 1000, 1200], malen: [0, 0, 1600, 1200, 1200] };
  function abbildung() {
    const B = R.B;
    const [x, y, w, h, eng] = ST.blick || SICHT[ST.an];
    const unten = ST.leisteHoch || 0;
    const b = B.breit, ho = B.hoch - unten;
    const f = max(min(b / w, ho / h), min(b / (ST.blick ? w : eng), ho / h, 1.4));
    const g = ST.sicht || (ST.sicht = { f, x: b / 2 - (x + w / 2) * f, y: ho / 2 - (y + h / 2) * f, b, h: B.hoch });
    const v = g.b !== b || g.h !== B.hoch ? 1 : ST.weich || 1;
    g.b = b; g.h = B.hoch;
    g.f = misch(g.f, f, v); g.x = misch(g.x, b / 2 - (x + w / 2) * f, v); g.y = misch(g.y, ho / 2 - (y + h / 2) * f, v);
    return g;
  }
  const inRaum = (x, y) => { const g = ST.sicht || abbildung(); return [(x - g.x) / g.f, (y - g.y) / g.f]; };

  ST.auf = async (name, opt = {}) => {
    const bild = name === "malen" || name === "film" ? null : await R.lade(`s-${name}`);
    if (name !== "malen" && name !== "film" && !bild) return false;
    if (bild) R.B.stube(bild);
    ST.an = name; ST.opt = opt; ST.sicht = null; ST.blick = null; ST.weich = 1; ST.uhr.length = 0; ST.griff = null; ST.leisteHoch = 0; ST.wer = 0; ST.nacht = 0; ST.nachtZiel = 0;
    P.leer();
    R.leisteZu();
    RAUM[name].auf(opt);
    spaeter(0.3, () => { ST.weich = 0.1; });
    return true;
  };
  ST.zu = () => { const n = ST.an; if (n && RAUM[n].zu) RAUM[n].zu(); ST.an = null; R.leisteZu(); R.B.stube(null); R.sichern(); };
  ST.tick = (dt) => {
    ST.zeit += dt;
    for (let i = ST.uhr.length - 1; i >= 0; i--) if (ST.zeit >= ST.uhr[i].t) { const u = ST.uhr.splice(i, 1)[0]; u.tu(); if (!ST.an) return; }
    ST.nacht = misch(ST.nacht, ST.nachtZiel, 1 - Math.exp(-dt * 1.6));
    P.tick(dt);
    if (RAUM[ST.an].tick) RAUM[ST.an].tick(dt);
  };
  ST.malen = () => {
    const B = R.B;
    B.zeit = ST.zeit;
    B.leer("#1c1430");
    const g = abbildung();
    B.setz(g.f, 0, 0, g.f, g.x, g.y);
    B.norm();
    if (ST.an !== "film" && ST.an !== "malen") B.teil("#stube", 0, 0, 1600, 1200, -1, 2, -1, 2);
    if (ST.an === "feen") for (const x of [-1600, 1600]) B.teil("#stube", x, 0, 1600, 1200, 0, 1, 0, 1, true); // neben dem Pilz geht der Wald weiter
    RAUM[ST.an].malen(B);
    if (ST.nacht > 0.01) { B.toenen(R.mischeFarbe("#ffffff", "#5e5eae", ST.nacht)); if (RAUM[ST.an].nacht) RAUM[ST.an].nacht(B); }
    // Schnipsel leben hier in Raum-Bildpunkten: z = 0
    const alt = B.sicht; B.sicht = () => true; P.malen(B); B.sicht = alt;
    B.norm();
  };
  ST.zeiger = (art, x, y) => { if (!ST.an) return; const [a, b] = inRaum(x, y); const r = RAUM[ST.an]; if (art === "ab") ST.griff = { x: a, y: b, sx: x, sy: y, weit: 0 }; if (art === "zieh" && ST.griff) ST.griff.weit = max(ST.griff.weit, hypot(x - ST.griff.sx, y - ST.griff.sy)); if (art !== "auf" && r[art]) r[art](a, b, ST.griff); if (art === "auf") { if (ST.griff && ST.griff.weit < 14 && r.tipp) r.tipp(a, b); ST.griff = null; if (r.los) r.los(); } };
  const pfeil = (B, x, y, g = 90) => { B.norm(); B.ton("#ffc83a"); B.bild("~pfeil", x, y - abs(sin(ST.zeit * 3.4)) * 26, g, 0.5, 1); B.norm(); };
  const schein = (B, x, y, r, f, s) => { B.ton(f, s, 1); B.bild("~schein", x, y, r * 2, 0.5, 0.5); B.norm(); };
  const stoss = (x, y, f = GOLD, n = 24, v = 320, form = "~funke", g = 30) => { for (let i = 0; i < n; i++) { const w = rnd(0, 6.28), k = rnd(0.3, 1) * v; P.wurf({ x, y, vx: cos(w) * k, vy: sin(w) * k, luft: 2.2, form, f: wahl(f), s: rnd(0.5, 1.2) * g, vd: rnd(-6, 6), dauer: rnd(0.6, 1.4), licht: form === "~funke" ? 1 : 0 }); } };

  const RAUM = {};

  /* ---------------------------------------------------------------- *
   *  Das eigene Zimmer
   * ---------------------------------------------------------------- */
  RAUM.zimmer = {
    auf(opt) {
      this.m = { x: 860, y: 980, zx: 860, zy: 980, dir: 1, dirS: 1, gang: 0, tempo: 0 };
      this.besuch = null; this.kasten = false; this.schlaeft = 0; this.zieht = null; this.fuehren = opt.schlafen;
      if (opt.schlafen) { ST.nacht = ST.nachtZiel = 0.55; R.sprich("schlaf-5"); } else { this.leiste(); if (!st().merk.zimmer) { st().merk.zimmer = 1; R.sprich("zimmer-1"); } }
    },
    leiste() {
      R.leiste(DINGE.map((d) => ({ id: d.id, bild: d.id, preis: hat(d.id) ? 0 : d.preis, an: st().zimmer.some((z) => z.id === d.id) })), (e) => {
        const d = DING[e.id];
        const da = st().zimmer.findIndex((z) => z.id === e.id);
        if (da >= 0) { st().zimmer.splice(da, 1); klang("ab"); } else { if (!nimm(e.id, d.preis)) return; const p = d.boden ? [800, 1010] : this.frei(d); st().zimmer.push({ id: e.id, x: p[0], y: p[1] }); klang("auf"); stoss(p[0], p[1] - 60); }
        R.sichern(); this.leiste();
      });
    },
    // Neue Sachen kommen dorthin, wo noch am meisten Platz ist
    frei(d) {
      const da = st().zimmer.filter((z) => Boolean(DING[z.id].wand) === Boolean(d.wand) && !DING[z.id].boden);
      const fest = d.wand ? [[340, 330], [1010, 210], [590, 330], [1220, 290]] : [[this.m.x, this.m.y]];
      let gut = null, weit = -1;
      for (let i = 0; i < 50; i++) { const p = d.wand ? [rnd(440, 1140), rnd(150, 230)] : [rnd(260, 1330), rnd(930, 1060)]; const w = min(...[...fest, ...da.map((z) => [z.x, z.y])].map((q) => hypot(q[0] - p[0], (q[1] - p[1]) * 1.6)), 9999); if (w > weit) { weit = w; gut = p; } }
      return gut;
    },
    tick(dt) {
      const m = this.m;
      const dx = m.zx - m.x, dy = m.zy - m.y, d = hypot(dx, dy);
      if (d > 6 && !this.schlaeft) { const v = min(d, 420 * dt); m.x += (dx / d) * v; m.y += (dy / d) * v; m.tempo = 0.8; m.gang += dt * 11; if (abs(dx) > 8) m.dir = dx > 0 ? 1 : -1; } else { m.tempo = 0; if (m.dann) { const t = m.dann; m.dann = null; t(); } }
      m.dirS = misch(m.dirS, m.dir, 0.2);
      if (this.schlaeft) this.schlaeft += dt;
    },
    malen(B) {
      const z = [...st().zimmer].sort((a, b) => (DING[a.id].boden ? 0 : DING[a.id].wand ? 1 : 2) - (DING[b.id].boden ? 0 : DING[b.id].wand ? 1 : 2) || a.y - b.y);
      // Schleifen und Pokal an der Wand
      const s = st().schleifen.slice(-6);
      s.forEach((r, i) => { const x = 555 + (i % 2) * 74, y = 250 + floor(i / 2) * 92; const f = ["#ffcf3e", "#cfd6e6", "#e0935a", "#8fd0c0", "#c79bff"][min(4, r - 1)]; B.norm(); B.ton(R.mischeFarbe(f, "#000000", 0.12)); B.bild("~wimpel", x, y + 34, 52, 0.5, 0.5, 0.5); B.ton(f); B.bild("~bluete", x, y, 78, 0.5, 0.5, 1, i); R.zahl(B, r, x, y, 26, "#5a3b10"); });
      if (st().pokal) { B.norm(); B.bild("pokal", 1010, 268, 150, 0.5, 1); }
      B.norm(); B.bild("z-tablet", 340, 330, 150, 0.5, 0.5, 1, sin(ST.zeit * 2) * 0.03);
      const figuren = z.map((q) => ({ y: DING[q.id].boden ? -2 : DING[q.id].wand ? -1 : q.y, m: () => { const d = DING[q.id]; const f = d.wand ? 1 : 0.86 + (q.y - 900) / 700; B.norm(); if (!d.wand && !d.boden) { B.ton("#3a2a50", 0.18); B.bild("~scheibe", q.x + 10, q.y, d.h * 0.95 * f, 0.5, 0.5, 1.1, 0, 0.28); B.norm(); } B.bild(q.id, q.x, q.y, d.h * f * (this.zieht && this.zieht.q === q ? 1.12 : 1), 0.5, d.boden || d.wand ? 0.5 : 0.95); if (q.id === "i-lichter") for (let i = 0; i < 5; i++) schein(B, q.x - 80 + i * 40, q.y + sin(i) * 14, 44, "#ffd98a", 0.35 + 0.3 * sin(ST.zeit * 3 + i * 1.7)); if (q.id.startsWith("i-kugel") && Math.random() < 0.08) P.wurf({ x: q.x + rnd(-40, 40), y: q.y - 90, vy: 40, form: "~scheibe", f: "#ffffff", s: 8, dauer: 1, licht: 0 }); } }));
      const m = this.m;
      const zeig = (k, p, extra) => { B.norm(); B.ton("#3a2a50", 0.2); B.bild("~scheibe", p.x + 14, p.y, 190, 0.5, 0.5, 1.2, 0, 0.28); B.norm(); R.maedchen(B, k, p.x, p.y, 0, 0.56, { dir: p.dirS, gang: p.gang, tempo: p.tempo, zeit: ST.zeit + (extra || 0) }); };
      if (!this.schlaeft) figuren.push({ y: m.y, m: () => zeig(look(ST.wer).m, m) });
      if (this.besuch) figuren.push({ y: 1010, m: () => zeig(this.besuch, { x: 1170, y: 1010, dirS: -1, gang: 0, tempo: 0 }, 2) });
      figuren.sort((a, b) => a.y - b.y).forEach((f) => f.m());
      if (this.schlaeft) { B.norm(); R.kopfAllein(B, { ...look(ST.wer).m, krone: 0, schlaeft: 1 }, 560, 660, 0.36, -1.25); for (let i = 0; i < 3; i++) { const u = (ST.zeit * 0.4 + i / 3) % 1; R.zeichenZ(B, 520 + u * 90 + sin(u * 6) * 14, 520 - u * 220, 34 + u * 30, 1 - u); } }
      if (this.fuehren && !this.schlaeft) pfeil(B, 500, 560, 110);
      if (!st().merk.kasten && !this.fuehren && !this.kasten) pfeil(B, 1210, 410, 90);
    },
    nacht(B) { schein(B, 800, 488, 300, "#7f8fff", 0.25); },
    ab(x, y) {
      if (this.kasten || this.schlaeft) return;
      const l = [...st().zimmer].sort((a, b) => (DING[b.id].boden ? 0 : 1) - (DING[a.id].boden ? 0 : 1) || b.y - a.y);
      for (const q of l) { const d = DING[q.id]; const hy = d.wand || d.boden ? q.y : q.y - d.h * 0.45; const hw = d.boden ? 190 : d.h * 0.62; if (abs(x - q.x) < hw && abs(y - hy) < d.h * 0.6) { this.zieht = { q, dx: q.x - x, dy: q.y - y }; return; } }
    },
    zieh(x, y) { if (this.zieht) { const { q, dx, dy } = this.zieht; const d = DING[q.id]; q.x = klemm(x + dx, 170, 1430); q.y = d.wand ? klemm(y + dy, 150, 760) : klemm(y + dy, 880, 1080); } },
    tipp(x, y) {
      const z = this.zieht; this.zieht = null;
      if (this.kasten || this.schlaeft) return;
      if (x > 260 && x < 740 && y > 590 && y < 900) { this.insBett(); return; }
      if (this.fuehren) { klang("ab"); return; }
      if (hypot(x - 340, y - 330) < 100) { klang("tipp"); R.stube("film", { zurueck: "zimmer" }); return; }
      if (x > 910 && x < 1080 && y > 590 && y < 840) { this.telefon(); return; }
      if (x > 1070 && x < 1350 && y > 410 && y < 880) { const m = this.m; m.zx = 1120; m.zy = 950; m.dann = () => this.kleider(); return; }
      if (z) { klang("ab"); return; }
      if (y > 830) { this.m.zx = klemm(x, 180, 1420); this.m.zy = klemm(y, 900, 1080); }
    },
    los() { if (this.zieht) { this.zieht = null; R.sichern(); } },
    insBett() {
      if (this.schlaeft) return;
      klang("tipp"); this.m.zx = 640; this.m.zy = 930;
      this.m.dann = () => {
        this.schlaeft = 0.01; this.zieht = null; R.leisteZu(); ST.nachtZiel = 1; R.sprich("schlaf-6"); R.musik("schlaf");
        spaeter(6, () => { ST.nachtZiel = 0; klang("hahn"); R.musik("hof"); });
        spaeter(7.6, () => { this.schlaeft = 0; this.m.x = this.m.zx = 640; st().tag = (st().tag || 0) + 1; st().boxLeer = false; st().hufeisen.length = 0; R.sichern(); R.sprich("schlaf-7"); stoss(800, 480, GOLD, 40, 500); if (this.fuehren) { this.fuehren = false; spaeter(3.4, () => { if (ST.an === "zimmer") R.raus("schlafen"); }); } else this.leiste(); });
      };
    },
    kleider() { this.kasten = true; st().merk.kasten = 1; klang("tuer"); this.m.x = this.m.zx = 800; this.m.y = this.m.zy = 1010; this.m.dir = 1; ST.blick = [420, 380, 760, 680, 560]; kastenLeiste(this, "kleid"); if (!st().merk.kleid) { st().merk.kleid = 1; R.sprich("kasten-1"); } },
    kastenZu() { this.kasten = false; ST.blick = null; klang("tuer"); this.leiste(); },
    telefon() {
      klang("telefon");
      const l = R.KINDER.filter((k) => !st().kinder.slice(0, st().zwei ? 2 : 1).includes(k.id));
      R.freundWahl(l, (id) => {
        klang("tut");
        spaeter(1.6, () => { R.sprich(`tel-${id}`); const k = R.KIND[id]; spaeter(3.2, () => { if (ST.an !== "zimmer") return; klang("tuer"); this.besuch = { kopf: k.kopf, haar: k.haar, str: k.str, kleid: 1 }; stoss(1170, 860, k.farben, 26); ST.freund = id; }); });
      });
    },
    zu() { if (ST.freund) { const id = ST.freund; ST.freund = null; W.abenteuer.spaeter(0.5, () => W.abenteuer.freundIn(id)); } },
  };

  /* Kasten: vier Reiter – Kleid, Frisur, Haarfarbe, Strähne */
  function kastenLeiste(raum, art) {
    const i = ST.wer;
    const l = st().look[i];
    const k = W.helden[i].K;
    const jetzt = look(i).m;
    const kopf = (o) => ({ el: R.kopfBild({ ...jetzt, krone: 0, ...o }, 132) });
    const reiter = [{ id: "kleid", bild: "z-kleid", an: art === "kleid" }, { id: "kopf", ...kopf({}), an: art === "kopf" }, { id: "haar", farben: [jetzt.haar], an: art === "haar" }, { id: "str", farben: [jetzt.haar, jetzt.str], an: art === "str" }];
    let e, tu;
    if (art === "kleid") { e = KLEIDER.map(([n, p]) => ({ id: n, bild: `steh-${n}`, preis: hat(`kleid-${n}`) ? 0 : p, an: jetzt.kleid === n })); tu = (x) => { const p = KLEIDER.find((q) => q[0] === x.id)[1]; if (nimm(`kleid-${x.id}`, p)) l.kleid = x.id; }; } else if (art === "kopf") { e = [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, ...kopf({ kopf: n }), preis: n === k.kopf || hat(`kopf-${n}`) ? 0 : 6, an: jetzt.kopf === n })); tu = (x) => { if (nimm(`kopf-${x.id}`, x.id === k.kopf ? 0 : 6)) l.kopf = x.id; }; } else {
      const F = art === "haar" ? HAARE : STRAEHNEN;
      const eigen = art === "haar" ? k.haar : k.str;
      e = F.map((f, n) => ({ id: f, farben: [f], preis: f === eigen || hat(`${art}-${f}`) || n < 2 ? 0 : 3, an: jetzt[art] === f }));
      tu = (x) => { const y = e.find((q) => q.id === x.id); if (nimm(`${art}-${x.id}`, y.preis)) l[art] = x.id; };
    }
    R.leiste(e, (x) => { tu(x); klang("kleid"); stoss(raum.m.x, raum.m.y - 220, GOLD, 12, 260); R.sichern(); kastenLeiste(raum, art); }, { reiter, wechsel: (r) => { klang("tipp"); kastenLeiste(raum, r); }, fertig: () => raum.kastenZu(), wer: st().zwei ? [0, 1].map((n) => ({ id: n, el: R.kopfBild({ ...look(n).m, krone: 0 }, 110), an: n === i })) : null, werWechsel: (n) => { ST.wer = n; kastenLeiste(raum, art); } });
  }

  /* ---------------------------------------------------------------- *
   *  Der Stall
   * ---------------------------------------------------------------- */
  RAUM.stall = {
    auf(opt) {
      this.fuehren = opt.schlafen; this.streut = false; this.n = 0; this.t = 0; this.putz = null; this.box = 0; this.friss = 0;
      if (opt.schlafen) { ST.nacht = ST.nachtZiel = 0.35; R.sprich("schlaf-2", "schlaf-3"); } else { this.leiste("mane"); if (!st().merk.stall) { st().merk.stall = 1; R.sprich("stall-1"); } }
    },
    leiste(art) {
      const i = ST.wer, l = st().look[i], jetzt = look(i);
      const gleich = (a, b) => String(a) === String(b);
      const e = art === "mane" ? MAEHNEN.map((m, n) => ({ id: n, farben: m[0] === "regenbogen" ? R.BOGEN.map((f) => f[0]) : m, preis: gleich(m, W.helden[i].K.mane) || hat(`mane-${m}`) ? 0 : m[0] === "regenbogen" ? 12 : 4, an: gleich(m, jetzt.mane) })) : FELLE.map((f, n) => ({ id: n, farben: [f], preis: f === W.helden[i].K.fell || hat(`fell-${f}`) ? 0 : 4, an: jetzt.fell === f }));
      R.leiste(e, (x) => { const p = e[x.id].preis; if (art === "mane") { if (nimm(`mane-${MAEHNEN[x.id]}`, p)) l.mane = MAEHNEN[x.id]; else return; } else if (nimm(`fell-${FELLE[x.id]}`, p)) l.fell = FELLE[x.id]; else return; klang("kleid"); stoss(820, 720, GOLD, 26, 420); R.sichern(); this.leiste(art); }, { reiter: [{ id: "mane", farben: jetzt.mane[0] === "regenbogen" ? R.BOGEN.map((f) => f[0]) : jetzt.mane, an: art === "mane" }, { id: "fell", farben: [jetzt.fell], an: art === "fell" }], wechsel: (r) => { klang("tipp"); this.leiste(r); }, wer: st().zwei ? [0, 1].map((n) => ({ id: n, el: R.kopfBild({ ...look(n).m, krone: 0 }, 110), an: n === i })) : null, werWechsel: (n) => { ST.wer = n; this.leiste(art); } });
    },
    tick(dt) { this.t += dt; this.box = max(0, this.box - dt * 2); this.friss = max(0, this.friss - dt); if (this.fuehren && this.n > 34 && !this.weiter) { this.weiter = true; klang("sieg"); R.sprich("schlaf-4"); spaeter(4.6, () => { if (ST.an === "stall") R.stube("zimmer", { schlafen: 1 }); }); } },
    malen(B) {
      // verstreuter Glitzer bleibt als Schmuck im Stall
      const G = st().stall;
      const l = look(ST.wer);
      for (let i = 0; i < G.length; i += 3) { const f = R.BOGEN[G[i + 2] % 7][floor(G[i + 2] / 7) % 2]; const g = 0.75 + 0.35 * sin(ST.zeit * 2.4 + i); B.ton(f); B.bild(G[i + 2] % 3 ? "~stern" : "~funke", G[i], G[i + 1], 26 * g, 0.5, 0.5, 1, i); if (g > 1.02) { B.ton("#ffffff", 0.6, 1); B.bild("~funke", G[i], G[i + 1], 40 * (g - 0.7), 0.5, 0.5); } }
      B.norm();
      B.ton("#2a1a30", 0.25); B.bild("~scheibe", 830, 1010, 420, 0.5, 0.5, 1.5, 0, 0.3); B.norm();
      const mued = this.fuehren ? 1 : 0;
      R.einhorn(B, l, 800, 1010, 0, 0.62, { dir: 1, horn: st().horn ? 1 : 0, fluegel: st().horn ? 1 : 0, zeit: ST.zeit, blinzel: (ST.zeit * 0.5) % 2 < (mued ? 1.2 : 0.06), beuge: this.friss > 0 ? 0.8 * min(1, this.friss) : mued * 0.25, hornlicht: ST.nacht });
      if (st().zwei) R.einhorn(B, look(1 - ST.wer), 1210, 960, 0, 0.46, { dir: -1, horn: st().horn ? 1 : 0, fluegel: st().horn ? 1 : 0, zeit: ST.zeit + 3, blinzel: (ST.zeit * 0.5 + 0.7) % 2 < 0.06 });
      B.norm(); B.bild("z-kiste", 330, 1080 + sin(this.box * 20) * 8 * this.box, 250, 0.5, 0.95, 1, 0, 1 - this.box * 0.1);
      if (!st().boxLeer || this.streut) { schein(B, 330, 950, 130, "#ffe28a", 0.5 + 0.2 * sin(ST.zeit * 4)); if (Math.random() < 0.2) P.wurf({ x: 330 + rnd(-90, 90), y: 940, vy: -120, f: wahl(GOLD), s: rnd(14, 28), dauer: 1 }); }
      if (this.fuehren && !this.streut) pfeil(B, 330, 820, 110);
      if (this.fuehren && this.streut && this.n < 6) { const u = (ST.zeit * 0.5) % 1; B.norm(); B.bild("~hand", 420 + sin(u * 6.28) * 260 + 300, 420 + cos(u * 12.5) * 50, 130, 0.5, 0.1); }
    },
    nacht(B) { schein(B, 800, 560, 420, "#ffc877", 0.4); schein(B, 520, 540, 200, "#ffc877", 0.35); schein(B, 1080, 540, 200, "#ffc877", 0.35); },
    streue(x, y) { const G = st().stall; const f = floor(Math.random() * 14); for (let i = 0; i < 2; i++) { const a = klemm(x + rnd(-46, 46), 170, 1440), b = klemm(y + rnd(-34, 34), 150, 1090); G.push(Math.round(a), Math.round(b), (f + i * 3) % 14); } while (G.length > 420) G.splice(0, 3); this.n += 1; stoss(x, y, wahl(R.BOGEN), 4, 160, "~funke", 26); if (this.n % 3 === 0) klang("glitzer", { laut: 0.35 }); },
    ab(x, y) { if (hypot(x - 330, y - 980) < 170) { this.streut = true; this.box = 1; klang("schatz"); stoss(330, 930, GOLD, 30, 420); if (!st().boxLeer) { st().boxLeer = true; R.verdiene(5); } this.lx = -999; } },
    zieh(x, y) { if (this.streut && hypot(x - (this.lx || -999), y - (this.ly || 0)) > 34) { this.lx = x; this.ly = y; this.streue(x, y); } },
    tipp(x, y) {
      if (hypot(x - 330, y - 980) < 170) return;
      if (abs(x - 820) < 260 && y > 420 && y < 1040) { klang("wieher"); this.friss = 0; for (let i = 0; i < 5; i++) P.wurf({ x: 980 + rnd(-60, 60), y: 560, vx: rnd(-40, 40), vy: -120, form: "~herz", f: "#ff7fa8", s: rnd(24, 44), dauer: 1.2, licht: 0 }); return; }
      if (this.streut) { this.streue(x, y); return; }
      if (x > 1080 && y > 780) { this.friss = 2.4; klang("mampf"); }
    },
    zu() { R.sichern(); },
  };

  /* ---------------------------------------------------------------- *
   *  Kamera-Stube
   * ---------------------------------------------------------------- */
  const SCHIRME = [[345, 325, 300, 200], [660, 325, 290, 200], [965, 325, 288, 200], [345, 555, 300, 205], [660, 555, 290, 205], [965, 555, 288, 205]];
  const SZENEN = [["edel", "altar", "ritter"], ["fest", "festbaum", "troll"], ["gommeli", "baum-2", "gommeli"], ["kette", "h-hof", "flieger"], ["sauger", "laternenbaum", "sauger"], ["ball", "h-stall", "kugel"]];
  RAUM.kamera = {
    auf() { const l = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5); this.bilder = SZENEN.map((s, i) => ({ s, boese: st().kapitel >= 5 && l.indexOf(i) < 2, an: rnd(0.1, 0.9) })); R.sprich(this.bilder.some((b) => b.boese) ? "kamera-1" : "kamera-2"); },
    malen(B) {
      this.bilder.forEach((b, i) => {
        const [x, y, w, h] = SCHIRME[i];
        const u = klemm((ST.zeit - b.an) * 3, 0, 1);
        if (ST.zeit < b.an) b.an = min(b.an, ST.zeit + 0.9);
        const [, bild, wer] = b.s;
        B.norm(); B.ton(b.boese ? "#3a2c5c" : "#8fd0e8", u); B.kasten(x, y, w, h);
        B.ton(b.boese ? "#4b3f66" : "#86c26a", u); B.kasten(x, y + h * 0.62, w, h * 0.38);
        B.norm(); B.ton(null, u); B.bild(bild, x + w * 0.70, y + h * 0.86, h * 0.72, 0.5, 1);
        if (b.boese) { const t = ST.zeit * 0.5 + i; const px = x + w * (0.34 + 0.16 * sin(t)); const fl = wer === "flieger" || wer === "sauger" || wer === "kugel"; B.bild(wer, px, y + h * (fl ? 0.42 : 0.93), h * (fl ? 0.44 : 0.62), 0.5, fl ? 0.5 : 1, cos(t) > 0 ? -1 : 1, sin(ST.zeit * 5) * 0.06); if (sin(ST.zeit * 5) > 0) { B.ton("#ff4a4a"); B.bild("~scheibe", x + 24, y + 24, 26, 0.5, 0.5); } } else { const t = ST.zeit * 0.3 + i; B.bild(i % 2 ? "hase" : "reh", x + w * (0.3 + 0.12 * sin(t)), y + h * 0.95, h * (i % 2 ? 0.3 : 0.5), 0.5, 1, cos(t) > 0 ? 1 : -1); }
        B.ton("#ffffff", 0.05); for (let k = 0; k < 5; k++) B.kasten(x, y + ((ST.zeit * 30 + k * 44) % h), w, 3);
      });
      B.norm();
      R.maedchen(B, look(0).m, 800, 1090, 0, 0.5, { dir: 1, zeit: ST.zeit });
    },
    tipp(x, y) { SCHIRME.forEach(([a, b, w, h], i) => { if (x > a && x < a + w && y > b && y < b + h) { const s = this.bilder[i]; klang("tipp"); if (s.boese) { R.sprich("kamera-3"); const art = s.s[0]; spaeter(1.8, () => { R.raus(); W.abenteuer.spaeter(1.2, () => { if (W.abenteuer.ereignis) W.abenteuer.beende(false); W.abenteuer.starte(art); }); }); } else R.sprich("kamera-4"); } }); },
  };

  /* ---------------------------------------------------------------- *
   *  Bäckerei
   * ---------------------------------------------------------------- */
  RAUM.baeckerei = {
    auf() { this.g = []; this.ofen = 0; this.voll = 0; this.kaut = 0; for (let i = 0; i < 3; i++) this.neu(i); if (!st().merk.back) st().merk.back = 1; R.sprich("back-1"); },
    neu(i) { this.g.push({ x: 1010 + (i % 5) * 92, y: 735 + (i % 2) * 14, zx: 0, form: wahl(["~stern", "~herz", "~bluete", "~scheibe"]), f: wahl(wahl(R.BOGEN)), t: 0 }); },
    tick(dt) { this.kaut = max(0, this.kaut - dt); if (this.ofen > 0) { this.ofen -= dt; if (Math.random() < dt * 14) P.wurf({ x: 480 + rnd(-40, 40), y: 560, vy: -90, form: "~wolke", f: "#ffffff", s: rnd(30, 60), sEnd: 90, dauer: 1.3, licht: 0, a: 0.6 }); if (this.ofen <= 0) { klang("gong"); this.g = this.g.filter((q) => q.weg === undefined); for (let i = this.g.length; i < 5; i++) this.neu(i); this.g.forEach((q, i) => { q.x = 1010 + i * 92; }); stoss(480, 640, GOLD, 20); } } for (const q of this.g) { q.t += dt; if (q.weg !== undefined) { q.weg = min(1, q.weg + dt * 1.6); if (q.weg >= 1 && !q.fertig) { q.fertig = true; this.voll += 1; this.kaut = 0.8; klang("mampf"); stoss(700, 700, [q.f, "#e9b872"], 16, 240, "~schnitz", 18); if (this.voll === 3) { R.sprich("back-2"); for (const h of W.helden) h.eile = 40; stoss(560, 700, R.KIND.regenbogen.farben, 50, 520); } } } } this.g = this.g.filter((q) => !q.fertig); },
    malen(B) {
      R.einhorn(B, look(0), 470, 1110, 0, 0.56, { dir: 1, horn: st().horn ? 1 : 0, fluegel: st().horn ? 1 : 0, zeit: ST.zeit, beuge: this.kaut > 0 ? 0.12 + 0.1 * sin(ST.zeit * 24) : 0, blinzel: (ST.zeit * 0.4) % 2 < 0.06 || this.kaut > 0 });
      for (const q of this.g) { const u = q.weg || 0; const x = misch(q.x, 700, u), y = misch(q.y, 700, u) - sin(u * PI) * 170; const s = min(1, q.t * 4) * (1 - u * 0.4); B.norm(); B.ton("#dba259"); B.bild(q.form, x, y, 104 * s, 0.5, 0.5, 1, u * 6); B.ton(q.f); B.bild(q.form, x, y - 3, 74 * s, 0.5, 0.5, 1, u * 6); B.ton("#ffffff"); for (let i = 0; i < 4; i++) B.bild("~scheibe", x + cos(i * 1.6 + q.x) * 17 * s, y - 3 + sin(i * 1.6 + q.x) * 15 * s, 9 * s, 0.5, 0.5); }
      if (!this.g.length && this.ofen <= 0) pfeil(B, 480, 560, 100);
      if (this.ofen > 0) schein(B, 480, 640, 170, "#ff9a3e", 0.6 + 0.2 * sin(ST.zeit * 9));
      B.norm();
    },
    tipp(x, y) { for (const q of this.g) if (q.weg === undefined && hypot(x - q.x, y - q.y) < 62) { q.weg = 0; klang("wurf"); return; } if (x > 280 && x < 640 && y > 300 && y < 820 && this.ofen <= 0) { this.ofen = 2.2; klang("ofen"); } else if (x < 760 && y > 500) klang("wieher"); },
  };

  /* ---------------------------------------------------------------- *
   *  Sternwarte: Punkte verbinden, dann erscheint das Bild
   * ---------------------------------------------------------------- */
  const STERNE = [ // Einhorn, Herz, Krone (Anteile im Himmelsfenster)
    { bild: "i-statue", p: [[0.30, 0.92], [0.34, 0.62], [0.24, 0.40], [0.40, 0.46], [0.56, 0.44], [0.62, 0.24], [0.70, 0.02], [0.72, 0.20], [0.84, 0.32], [0.72, 0.40], [0.66, 0.62], [0.66, 0.92]] },
    { bild: "~herz", p: [[0.5, 0.95], [0.22, 0.58], [0.20, 0.28], [0.36, 0.12], [0.5, 0.30], [0.64, 0.12], [0.80, 0.28], [0.78, 0.58], [0.5, 0.95]] },
    { bild: "krone", p: [[0.22, 0.90], [0.16, 0.24], [0.34, 0.56], [0.50, 0.08], [0.66, 0.56], [0.84, 0.24], [0.78, 0.90], [0.22, 0.90]] },
  ];
  RAUM.stern = {
    auf() { this.nr = (st().sternbild || 0) % STERNE.length; this.n = 0; this.gut = 0; R.sprich("stern-1"); },
    ort(i) { const p = STERNE[this.nr].p[i]; return [470 + p[0] * 640, 130 + p[1] * 470]; },
    tick(dt) { if (this.gut) { this.gut += dt; if (this.gut > 6) { this.nr = (this.nr + 1) % STERNE.length; st().sternbild = this.nr; this.n = 0; this.gut = 0; } } },
    malen(B) {
      const p = STERNE[this.nr].p;
      B.norm();
      const li = []; for (let i = 0; i < this.n; i++) li.push(...this.ort(i));
      if (this.n > 1) { B.ton("#9fd8ff", 0.5, 1); B.band(li, 22); B.ton("#ffffff", 0.9, 0.5); B.band(li, 6); }
      if (this.gut) { const u = klemm(this.gut - 0.4, 0, 1) * klemm(6 - this.gut, 0, 1); schein(B, 790, 365, 380, "#8fb4ff", 0.5 * u); B.ton(this.nr === 1 ? "#ff8fb8" : null, u * 0.92); B.bild(STERNE[this.nr].bild, 790, 370, 460 * (0.9 + 0.1 * u), 0.5, 0.5); }
      for (let i = 0; i < p.length; i++) { const [x, y] = this.ort(i); const dran = i === this.n && !this.gut; const g = dran ? 86 + sin(ST.zeit * 5) * 16 : i < this.n ? 56 : 42; schein(B, x, y, g, i < this.n || dran ? "#ffe28a" : "#a9c4ff", dran ? 0.8 : 0.4); B.ton(i < this.n || dran ? "#ffd23e" : "#dfe8ff"); B.bild("~stern", x, y, g, 0.5, 0.5, 1, sin(ST.zeit + i) * 0.2); }
      B.norm(); R.maedchen(B, look(0).m, 960, 1070, 0, 0.44, { dir: -1, zeit: ST.zeit });
    },
    tipp(x, y) { this.zieh(x, y); },
    zieh(x, y) { if (this.gut || this.n >= STERNE[this.nr].p.length) return; const [a, b] = this.ort(this.n); if (hypot(a - x, b - y) < 76) { this.n += 1; klang("ton", { hoehe: this.n }); stoss(a, b, GOLD, 10, 200); if (this.n >= STERNE[this.nr].p.length) { this.gut = 0.01; klang("schatz"); stoss(790, 365, GOLD, 60, 600); R.verdiene(5); R.sprich("stern-2"); } } },
  };

  /* ---------------------------------------------------------------- *
   *  Feenhaus: jedes Nest ein Ton
   * ---------------------------------------------------------------- */
  const NESTER = [[495, 415], [1045, 405], [275, 590], [487, 770], [637, 705], [1150, 805], [362, 905], [1362, 590]];
  RAUM.feen = {
    auf() { this.w = NESTER.map(([x, y], i) => ({ x, y, i, wach: 0, an: false, gr: 1, spring: 0 })); this.riesig = 0; R.sprich("feen-1"); },
    tick(dt) { this.riesig = max(0, this.riesig - dt); for (const f of this.w) { f.wach = misch(f.wach, f.an ? 1 : 0, 1 - Math.exp(-dt * 5)); f.spring = max(0, f.spring - dt * 2); f.gr = misch(f.gr, this.riesig > 0 ? 2.5 : 1, 1 - Math.exp(-dt * 3)); if (f.an && Math.random() < dt * 5) P.wurf({ x: f.x + rnd(-40, 40), y: f.y - 100, vy: 60, f: wahl(R.BOGEN[f.i % 7]), s: 20, dauer: 1.1 }); } },
    malen(B) {
      if (Math.random() < 0.3) P.wurf({ x: 800 + rnd(-280, 280), y: 960 + rnd(-90, 90), vy: -60, f: "#9ff5f0", s: rnd(14, 30), dauer: 1.4 });
      for (const f of [...this.w].sort((a, b) => a.y - b.y)) { const t = ST.zeit * 1.8 + f.i; const h = 150 * f.gr; const y = f.y - f.wach * (90 + 20 * sin(t)) - sin(f.spring * PI) * 70; if (f.wach > 0.05) schein(B, f.x, y, 130 * f.gr * f.wach, R.BOGEN[f.i % 7][1], 0.7); B.norm(); B.ton(R.mischeFarbe(R.BOGEN[f.i % 7][1], "#ffffff", 0.72)); B.bild("fee", f.x + sin(t * 0.7) * 26 * f.wach, y, h * (0.55 + 0.45 * f.wach), 0.5, 0.6, f.i % 2 ? 1 : -1, f.wach < 0.4 ? 1.4 * (1 - f.wach) : sin(t * 5) * 0.03); if (f.wach < 0.2) { const u = (ST.zeit * 0.45 + f.i * 0.3) % 1; R.zeichenZ(B, f.x + 40 + u * 30, f.y - 40 - u * 70, 20 + u * 16, 1 - u); } }
    },
    tipp(x, y) {
      let b = null, bd = 130;
      for (const f of this.w) { const d = min(hypot(f.x - x, f.y - y), hypot(f.x - x, f.y - 100 - y)); if (d < bd) { bd = d; b = f; } }
      if (b) { b.an = true; b.spring = 1; klang("ton", { hoehe: b.i }); P.wurf({ x: b.x + 30, y: b.y - 150, vy: -120, vx: rnd(-40, 40), form: "~note", f: R.BOGEN[b.i % 7][0], s: 60, dauer: 1.3, licht: 0 }); if (this.w.every((f) => f.an) && !this.alle) { this.alle = 1; R.sprich("feen-2"); } return; }
      if (hypot((x - 800) / 340, (y - 960) / 130) < 1) { klang("strudel"); stoss(x, y, ["#9ff5f0", "#fff"], 30, 380, "~tropfen", 30); if (this.w.every((f) => f.an)) { this.riesig = 7; klang("wandel"); this.w.forEach((f, i) => spaeter(i * 0.09, () => klang("ton", { hoehe: i }))); R.verdiene(4); } }
    },
  };

  /* ---------------------------------------------------------------- *
   *  Einhorn-Filme auf dem Tablet
   * ---------------------------------------------------------------- */
  RAUM.film = {
    auf() { this.nr = 0; this.t = 0; R.sprich("film-1"); R.musik("fest"); },
    tick(dt) { this.t += dt; if (this.t > 16) this.naechster(); },
    naechster() { this.nr = (this.nr + 1) % 4; this.t = 0; klang("tipp"); R.musik(["fest", "wunder", "rennen", "hof"][this.nr]); },
    malen(B) {
      const t = this.t, k = R.KINDER;
      const x0 = 90, y0 = 60, w = 1420, h = 880;
      B.norm(); B.ton("#241c3a"); B.kasten(-1600, -1200, 4800, 3600);
      const N = this.nr;
      B.ton(["#a9e2f5", "#231a52", "#ffd9a8", "#ffd6ea"][N]); B.kasten(x0, y0, w, h);
      const berg = (v, y, g, f, n) => { for (let i = 0; i < n; i++) { const x = x0 + ((((i * 330 - t * v) % (w + 700)) + w + 700) % (w + 700)) - 330; B.ton(f); B.bild("~scheibe", x, y, g, 0.5, 0.5, 1.5, 0, 0.8); } };
      if (N === 0) { for (let i = 0; i < 6; i++) { B.ton(R.KIND.regenbogen.farben[i], 0.8); B.bild("~ring", 800, 760, 1300 - i * 74, 0.5, 0.5); } berg(60, 900, 520, "#8fd07a", 7); berg(150, 1010, 560, "#74b95f", 7); for (let i = 0; i < 5; i++) { const x = x0 + ((((i * 420 - t * 300) % (w + 400)) + w + 400) % (w + 400)) - 200; B.norm(); B.bild(i % 2 ? "baum-1" : "baum-2", x, 880, 330); } B.norm(); [0, 3].forEach((n, i) => R.einhorn(B, k[n], 560 + i * 430 + sin(t + i) * 50, 900 + i * 20, 0, 0.42, { tempo: 1.5, gang: t * 13 + i, horn: 1, fluegel: 1, zeit: t, schlag: sin(t * 6) * 0.3, flug: 0.5 })); }
      if (N === 1) { for (let i = 0; i < 40; i++) { const a = 0.5 + 0.5 * sin(t * 2 + i); B.ton("#fff6cc", a); B.bild("~funke", x0 + ((i * 197.3 - t * 40 + 9000) % w), y0 + ((i * 91.7) % (h * 0.8)), 20 + 18 * a, 0.5, 0.5); } B.ton("#fff0b8"); B.bild("~scheibe", 1230, 250, 210, 0.5, 0.5); berg(40, 960, 460, "#3b2f78", 7); B.norm(); [2, 1].forEach((n, i) => R.einhorn(B, k[n], 560 + i * 420, 640 + sin(t * 1.4 + i * 2) * 90 + 120, 0, 0.44, { luft: 1, flug: 1, horn: 1, fluegel: 1, hornlicht: 1, zeit: t + i, schlag: sin(t * 7 + i) * 0.6, neig: sin(t * 1.4 + i * 2 + 1.5) * -0.12 })); if (Math.random() < 0.5) P.wurf({ x: 470, y: 640 + sin(t * 1.4) * 90, vx: -200, f: wahl(GOLD), s: 34, dauer: 1.4 }); }
      if (N === 2) { berg(50, 920, 500, "#e9a25a", 7); berg(140, 1020, 540, "#cf8548", 7); for (let i = 0; i < 4; i++) { const x = x0 + ((((i * 520 - t * 360) % (w + 500)) + w + 500) % (w + 500)) - 250; B.norm(); B.bild(`stange-${1 + (i % 3)}`, x, 900, 190); } const u = (t * 360 / 520) % 1; const hz = max(0, sin((u * 6.28) + 0.6)) * 190; B.norm(); R.einhorn(B, k[4], 760, 900, hz, 0.46, { tempo: hz > 10 ? 0.6 : 1.5, luft: hz > 20 ? 1 : 0, neig: -cos(u * 6.28 + 0.6) * 0.14, gang: t * 13, horn: 1, fluegel: 1, zeit: t, reiterin: { kopf: 5, haar: "#c2562a", str: "#38b8c9", kleid: 1 } }); }
      if (N === 3) { berg(0, 960, 520, "#ffb8d8", 7); B.norm(); B.bild("festbaum", 800, 860, 620); for (let i = 0; i < 5; i++) { const a = t * 0.8 + (i / 5) * 6.28; const y = 850 + sin(a) * 70; R.einhorn(B, k[i], 800 + cos(a) * 480, y, abs(sin(t * 4 + i)) * 40, 0.30 + sin(a) * 0.04, { dir: sin(a) > 0 ? -1 : 1, tempo: 0.8, gang: t * 9 + i, horn: 1, fluegel: 1, zeit: t + i }); } if (Math.random() < 0.3) P.wurf({ x: rnd(x0, x0 + w), y: y0 + 20, vy: 160, form: "~schnitz", f: wahl(wahl(R.BOGEN)), s: 20, vd: 4, dauer: 4, licht: 0, flatter: 1 }); }
      // Tablet-Rahmen
      B.norm(); B.ton("#3a2f58"); B.kasten(x0 - 1300, y0 - 900, 1300, 2800); B.kasten(x0 + w, y0 - 900, 1300, 2800); B.kasten(x0 - 50, y0 - 900, w + 100, 900); B.kasten(x0 - 50, y0 + h, w + 100, 900);
      B.ton("#f2d9e6"); B.kasten(x0 - 34, y0 - 34, w + 68, 34); B.kasten(x0 - 34, y0 + h, w + 68, 34); B.kasten(x0 - 34, y0 - 34, 34, h + 68); B.kasten(x0 + w, y0 - 34, 34, h + 68);
      for (let i = 0; i < 4; i++) { B.ton(i === N ? "#ffd23e" : "#8a7aa8"); B.bild("~stern", 800 + (i - 1.5) * 60, y0 + h + 78, i === N ? 54 : 38, 0.5, 0.5); }
      B.norm();
    },
    tipp() { this.naechster(); },
    zu() { R.musik("hof"); },
  };

  /* ---------------------------------------------------------------- *
   *  Malstube: füllen, malen, Glitzerpinsel
   * ---------------------------------------------------------------- */
  RAUM.malen = {
    auf() { R.sprich("malen-1"); R.malbrett(); },
    malen() {}, tick() {}, zu() { R.malbrettZu(); },
  };

  R.zeichenZ = (B, x, y, g, a) => { B.norm(); B.ton("#e9e2ff", klemm(a, 0, 1)); const d = g * 0.2; B.kasten(x, y, g, d); B.kasten(x, y + g - d, g, d); B.band([x + g * 0.88, y + d * 0.6, x + g * 0.12, y + g - d * 0.6], d); B.norm(); };
})();
