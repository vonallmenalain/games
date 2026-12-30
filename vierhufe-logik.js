/*
 * vierhufe-logik.js – Vier Hufe: das Spiel ohne Bild.
 * ---------------------------------------------------------------------------
 * Ein Pferd, vier Beine, jedes Kind steuert eines: Platz 0 und 1 die
 * Vorderbeine (Tablet a), Platz 2 und 3 die Hinterbeine (Tablet b).
 *
 *   Halten      Der Huf hebt sich und schwingt nach vorn, je länger, desto
 *               weiter – bis die Reichweite aus ist.
 *   Loslassen   Er setzt ab, genau dort, wo er gerade ist.
 *
 * Der Körper folgt dem Mittel der vier Hufe, aber nie weiter, als das
 * hinterste Bein reicht: Wer nicht geht, hält das ganze Pferd auf. Sind beide
 * Vorder- oder beide Hinterbeine zu lange in der Luft, plumpst es auf den Po.
 * Alle vier zugleich sind ein Hüpfer.
 *
 * Wer den Huf hat, bestimmt, wo er ist: Jedes Tablet rechnet die Hufe seiner
 * Kinder selbst (fuss) und schickt nur [r, n, x, h, g] – darum setzt der Huf
 * dort ab, wo ihn das Kind sieht, auch wenn die Leitung träge ist. n zählt
 * Heben und Absetzen (ungerade: in der Luft), g sagt, worauf er getreten ist
 * (die Nummer im Weg, von 1 an; ein Fehltritt hat ihn schon zurückgestellt).
 * Plumpst das Pferd, erhöht die Welt r, und die Hufe fangen neu an.
 *
 * Längen in «Zentimetern»: Das Bein ist etwa 100 lang. x zeigt nach rechts,
 * dorthin geht das Pferd.
 *
 * Läuft im Browser und in Node (scripts/pruefen.mjs): kein document, kein
 * Zufall ausser dem aus der Saat.
 */
(() => {
  "use strict";
  const K = window.LernappVierKern;
  const { klemm } = K;

  const R = 70;                              // so weit reicht ein Bein nach vorn und nach hinten
  const VERSATZ = [66, 54, -54, -66];        // wo die Hüften sitzen, von der Körpermitte aus
  const HUF = 11;                            // halbe Breite eines Hufs
  const SITZEN = 1.35;                       // so lange sitzt das Pferd nach einem Plumps
  const HOPP = 0.75;                         // so lange dürfen alle vier in der Luft sein
  const START = 0;
  const paar = (p) => (p < 2 ? p ^ 1 : 5 - p);
  const spurVon = (p) => p % 2;              // 0 die nahe Spur, 1 die ferne
  const inLuft = (f) => f[1] % 2 === 1;

  // ---------------------------------------------------------------------------
  // Der Weg: Hindernisse der Reihe nach. s: 0 nahe Spur, 1 ferne, 2 beide
  // ---------------------------------------------------------------------------
  /*
   * a (Art)  pf Pfütze · wa Wasser · lu Lücke in der Brücke · ka Katze ·
   *          ig Igel – dort darf kein Huf stehen (x ± b)
   *          st Stange (h: so hoch) – der Huf muss darüber
   *          sw Schaukelstein – nur, solange er oben ist
   *          bl Blume für einen Platz (p) – mit dem richtigen Huf darauf treten
   *          ku Kugel – rollt heran, sobald das Pferd dort ist (v)
   */
  function bauer(rnd) {
    const o = [];
    let c = 150;
    const w = {
      o,
      frei: (d) => { c += d; return w; },
      zone: (a, b, s = 2, mehr = {}) => { o.push({ a, x: c + b / 2, b: b / 2, s, ...mehr }); c += b; return w; },
      // Etwas, das nur in einer Spur liegt: Die andere Spur läuft daneben durch.
      neben: (a, b, s, dx = 0, mehr = {}) => { o.push({ a, x: c + dx + b / 2, b: b / 2, s, ...mehr }); return w; },
      stange: (h) => { o.push({ a: "st", x: c, b: 7, s: 2, h }); return w; },
      // Vier Blumen, für jeden Huf eine. Vorn und hinten liegen sie in
      // derselben Spur hintereinander, damit nie eine auf der anderen steht.
      blumen: (weit = 66, folge = K.mischen([0, 1, 2, 3], rnd)) => { folge.forEach((p, i) => o.push({ a: "bl", x: c + i * weit, b: 15, s: spurVon(p), p })); c += (folge.length - 1) * weit; return w; },
      blume: (p, dx = 0) => { o.push({ a: "bl", x: c + dx, b: 15, s: spurVon(p), p }); return w; },
      kugel: (v, dx = 0) => { o.push({ a: "ku", x: c + dx, b: 0, s: 2, v }); return w; },
      // Trittsteine: Wasser mit Steinen darin. b die Breite der Steine.
      bach: (steine, stein, luecke, schaukel = []) => {
        for (let i = 0; i <= steine; i += 1) {
          w.zone("wa", luecke);
          if (i < steine) { if (schaukel.includes(i)) o.push({ a: "sw", x: c + stein / 2, b: stein / 2, s: 2, ph: Math.round(rnd() * 100) / 100 }); else o.push({ a: "sn", x: c + stein / 2, b: stein / 2, s: 2 }); c += stein; }
        }
        return w;
      },
      hier: () => c,
    };
    return w;
  }

  const eins = (rnd) => (rnd() < 0.5 ? 0 : 1);
  const WEGE = {
    // 1 Gehen lernen: Blumen zeigen, wo ein Huf hin könnte.
    wiese(b) { b.frei(150).blumen(70).frei(230).zone("pf", 34).frei(200).blumen(62).frei(190).zone("pf", 40).frei(180).blumen(60).frei(150).zone("pf", 44).frei(100).zone("pf", 44).frei(170).blumen(58).frei(200); },
    pfuetzen(b, rnd) {
      const s = eins(rnd);
      b.frei(40).zone("pf", 44).frei(150).neben("pf", 60, s).frei(150).neben("pf", 60, 1 - s).frei(170).blumen(62).frei(120).zone("pf", 62);
      b.frei(110).zone("pf", 46).frei(66).zone("pf", 46).frei(150).neben("pf", 74, s).neben("pf", 60, 1 - s, 110).frei(270).blumen(58).frei(110).zone("pf", 70).frei(78).zone("pf", 52);
      b.frei(130).neben("pf", 66, 1 - s).neben("pf", 66, s, 105).neben("pf", 66, 1 - s, 210).frei(370).blumen(56).frei(110).zone("pf", 40).frei(56).zone("pf", 40).frei(56).zone("pf", 40).frei(160);
    },
    stangen(b, rnd) {
      const s = eins(rnd);
      b.frei(40).stange(24).frei(120).stange(24).frei(130).neben("ka", 46, s).frei(180).stange(50).frei(150).blumen(60).frei(120).stange(26).frei(84).stange(26).frei(84).stange(26);
      b.frei(150).neben("ka", 46, 1 - s).frei(150).stange(58).frei(130).zone("pf", 50).frei(90).stange(40).frei(170).blumen(56).frei(120).stange(62);
      b.frei(150).stange(24).frei(60).zone("pf", 44).frei(60).stange(24).frei(140).neben("ka", 46, s).frei(140).blumen(56).frei(110).stange(30).frei(80).stange(48).frei(80).stange(64).frei(170);
    },
    zauber(b, rnd) {
      for (let i = 0; i < 6; i += 1) { b.frei(i ? 110 : 30).blumen(64 - i * 2); if (i % 2 === 0) b.frei(110).zone("pf", 40 + i * 5); else if (i < 5) b.frei(100).neben(i === 1 ? "ig" : "pf", 40, eins(rnd)).frei(50); }
      b.frei(160);
    },
    bach(b, rnd) {
      b.frei(50).bach(2, 46, 44).frei(150).blumen(60).frei(120).bach(4, 44, 40, [1]).frei(170).neben("pf", 60, eins(rnd)).frei(170).bach(5, 42, 42, [1, 3]).frei(150).blumen(60).frei(130).bach(3, 40, 46, [0, 1, 2]).frei(170);
    },
    kugeln(b) {
      b.frei(30).kugel(1).frei(260).kugel(1).frei(200).zone("pf", 48).frei(190).kugel(-1).frei(260).blumen(60).frei(110).kugel(1).frei(170).kugel(-1).frei(230).stange(28).frei(180);
      b.kugel(1).kugel(1, 90).frei(300).blumen(58).frei(120).kugel(-1).kugel(1, 60).frei(330);
    },
    nebel(b, rnd) {
      const s = eins(rnd);
      b.frei(60).zone("pf", 50).frei(130).neben("ig", 36, s).frei(150).zone("pf", 60).frei(120).blumen(62).frei(110).zone("pf", 46).frei(80).zone("pf", 46).frei(140).neben("pf", 70, 1 - s).frei(150);
      b.stange(30).frei(130).blumen(58).frei(110).neben("ig", 36, 1 - s).frei(140).zone("pf", 62).frei(130).blumen(60).frei(120).bach(3, 46, 40).frei(140).neben("ig", 36, s).frei(130).zone("pf", 54).frei(170);
    },
    turm(b, rnd) {
      b.frei(40);
      const s = eins(rnd);
      for (let i = 0; i < 18; i += 1) {
        b.o.push({ a: "tr", x: b.hier(), b: 0, s: 2, h: 21 });
        if (i === 3 || i === 13) b.neben("ig", 30, i === 3 ? s : 1 - s, 40);
        if (i === 7) b.neben("ka", 40, s, 34);
        b.frei(i === 9 ? 384 : 96);
        if (i === 9) FOLGE_TURM.forEach((p, k) => b.o.push({ a: "bl", x: b.hier() - 336 + k * 62, b: 15, s: spurVon(p), p }));
      }
      b.frei(120).blumen(58).frei(110);
      b.o.push({ a: "ru", x: b.hier(), b: 0, s: 2, h: 18 * 21, l: 1350 });
      b.frei(1350 + 170).zone("pf", 60).frei(150);
    },
    nacht(b, rnd) {
      const s = eins(rnd);
      b.frei(60).zone("pf", 46).frei(130).blumen(62).frei(120).stange(34).frei(120).neben("ka", 44, s).frei(150).bach(3, 46, 42, [1]).frei(150);
      b.neben("ig", 36, 1 - s).frei(140).blumen(60).frei(110).zone("pf", 60).frei(84).zone("pf", 44).frei(150).stange(52).frei(140).bach(2, 44, 44, [0]).frei(140).neben("ig", 36, s).frei(130).blumen(58).frei(110).stange(40).frei(100).zone("pf", 54).frei(170);
    },
  };
  const FOLGE_TURM = [2, 1, 0, 3];

  /*
   * t3, t2: so lange brauchen die Schildkröte und die Schnecke bis ins Ziel
   * (Sekunden). Wer vor der Schildkröte dort ist, holt drei Sterne, wer die
   * Schnecke schlägt, zwei. Jede getroffene Blume lässt beide kurz schnuppern.
   */
  const etappen = [
    { name: "Wiese", symbol: "\u{1F331}", weg: "wiese", t3: 36, t2: 72, satz: "e-wiese", bild: "tag" },
    { name: "Pfützen", symbol: "\u{1F4A7}", weg: "pfuetzen", t3: 56, t2: 100, satz: "e-pfuetzen", bild: "tag" },
    { name: "Stangen", symbol: "\u{1F6A7}", weg: "stangen", t3: 53, t2: 94, satz: "e-stangen", bild: "tag" },
    { name: "Zauberblumen", symbol: "\u{1F338}", weg: "zauber", t3: 54, t2: 100, satz: "e-zauber", bild: "tag", zauber: true },
    { name: "Bach", symbol: "\u{1F30A}", weg: "bach", t3: 71, t2: 121, satz: "e-bach", bild: "wald" },
    { name: "Kürbisse", symbol: "\u{1F383}", weg: "kugeln", t3: 60, t2: 103, satz: "e-kugeln", bild: "tag" },
    { name: "Nebelwald", symbol: "\u{1F32B}\uFE0F", weg: "nebel", t3: 70, t2: 117, satz: "e-nebel", bild: "wald", nebel: true },
    { name: "Turm", symbol: "\u{1F3F0}", weg: "turm", t3: 50, t2: 92, satz: "e-turm", bild: "tag" },
    { name: "Nachtritt", symbol: "\u{1F319}", weg: "nacht", t3: 73, t2: 122, satz: "e-nacht", bild: "nacht", nacht: true },
    { name: "Hufetanz", symbol: "\u{1F3AA}", tanz: true, satz: "e-tanz", bild: "zirkus" },
  ];
  const saetze = {
    "e-wiese": "Haltet euren Huf hoch, dann macht er einen Schritt!",
    "e-pfuetzen": "Steigt über die Pfützen, jede mit ihrem Huf!",
    "e-stangen": "Hohe Stange? Haltet den Huf länger oben!",
    "e-zauber": "Eure Blumen sehen nur die anderen. Ruft es ihnen zu!",
    "e-bach": "Tretet auf die Steine, sonst macht es platsch!",
    "e-kugeln": "Kürbis kommt! Hebt schnell eure Hufe!",
    "e-nebel": "Im Nebel sieht man nichts. Sagt es einander!",
    "e-turm": "Hinauf auf den Turm! Was ist wohl oben?",
    "e-nacht": "Es ist dunkel! Ihr leuchtet für das andere Tablet.",
    "e-tanz": "Das grosse Fest! Tippt im Takt, dann tanzt das Pferd!",
  };

  // ---------------------------------------------------------------------------
  // Der Tanz: «Bruder Jakob». Jeder Huf spielt seine eigenen Töne – das Lied
  // entsteht nur, wenn alle vier mitmachen.
  // ---------------------------------------------------------------------------
  const SCHLAG = 0.56;
  const LIED = [ // [Schlag, Ton (Halbtöne über c), Länge]
    [0, 0, 1], [1, 2, 1], [2, 4, 1], [3, 0, 1], [4, 0, 1], [5, 2, 1], [6, 4, 1], [7, 0, 1],
    [8, 4, 1], [9, 5, 1], [10, 7, 2], [12, 4, 1], [13, 5, 1], [14, 7, 2],
    [16, 7, 0.5], [16.5, 9, 0.5], [17, 7, 0.5], [17.5, 5, 0.5], [18, 4, 1], [19, 0, 1],
    [20, 7, 0.5], [20.5, 9, 0.5], [21, 7, 0.5], [21.5, 5, 0.5], [22, 4, 1], [23, 0, 1],
    [24, 0, 1], [25, -5, 1], [26, 0, 2], [28, 0, 1], [29, -5, 1], [30, 0, 2],
  ];
  function tanzPlan(leute, rnd) {
    const noten = [];           // { t, p, ton, voll } – voll: Akkord (alle vier), l: so lange halten
    const reihe = K.mischen([0, 1, 2, 3], rnd);
    // Vorn und hinten abwechselnd, damit an jedem Tablet immer etwas läuft.
    const folge = [reihe[0], (reihe[0] + 2) % 4, reihe[0] ^ 1, ((reihe[0] ^ 1) + 2) % 4];
    let n = 0;
    const setz = (schlag, ton, laenge = 1, p = folge[n % 4]) => { noten.push({ t: schlag * SCHLAG, p, ton, l: laenge * SCHLAG }); n += 1; };
    const alle = (schlag, laenge, nr) => { [0, 4, 7, 12].forEach((ton, p) => noten.push({ t: schlag * SCHLAG, p, ton, l: laenge * SCHLAG, a: nr })); };
    // Vorspiel: jede einmal, dann alle zusammen.
    [0, 4, 7, 12].forEach((ton, i) => setz(4 + i * 2, ton));
    alle(12, 1.6, 0);
    LIED.forEach(([s, ton, l]) => setz(16 + s, ton, l));
    alle(50, 1.6, 1);
    // Zweites Mal als Kanon: Die zweite Stimme setzt zwei Takte später ein.
    n += 1;
    const kanon = [...LIED.map(([s, ton, l]) => [s, ton, l]), ...LIED.filter(([s]) => s < 24).map(([s, ton, l]) => [s + 8, ton - 12, l])].sort((x, y) => x[0] - y[0] || y[1] - x[1]);
    kanon.forEach(([s, ton, l]) => setz(54 + s, ton, l));
    alle(88, 0.8, 2);
    alle(89.5, 0.8, 3);
    alle(91, 4, 4);
    // Was zu dicht käme, spielt die Musik von allein: Kinder sollen treffen, nicht rasen.
    const letzte = [-9, -9, -9, -9];
    noten.sort((x, y) => x.t - y.t);
    noten.forEach((x) => {
      const abstand = (leute[x.p].stufe ? 0.95 : 1.6) * SCHLAG;
      if (x.a === undefined && (x.t - letzte[x.p] < abstand || noten.some((y) => y.a !== undefined && y.p === x.p && y.t > x.t && y.t - x.t < abstand))) x.frei = 1; else letzte[x.p] = x.t;
    });
    return { noten, dauer: 96.5 * SCHLAG, schlag: SCHLAG };
  }

  // ---------------------------------------------------------------------------
  // Der Plan und die Welt
  // ---------------------------------------------------------------------------
  function plan({ etappe, saat, leute }) {
    const e = etappen[etappe];
    const rnd = K.zufall(saat);
    const p = { etappe, saat, leute, stufen: leute.map((x) => x.stufe || 0), o: [], ziel: 0 };
    if (e.tanz) { p.tanz = tanzPlan(leute, rnd); return p; }
    const b = bauer(rnd);
    WEGE[e.weg](b, rnd);
    p.o = b.o;
    p.ziel = b.hier();
    p.o.forEach((o, i) => { o.i = i; });
    p.stufe = p.o.filter((o) => o.a === "tr");
    p.rutsche = p.o.find((o) => o.a === "ru") || null;
    p.sperren = p.o.filter((o) => "pf wa lu ka ig sw".includes(o.a));
    p.latten = p.o.filter((o) => o.a === "st" || o.a === "tr");
    p.blumen = p.o.filter((o) => o.a === "bl");
    p.kugeln = p.o.filter((o) => o.a === "ku");
    // Glocken an der Rutsche: für jeden Huf zwei, sie läuten beim Vorbeisausen.
    if (p.rutsche) K.mischen([0, 1, 2, 3], rnd).concat(K.mischen([0, 1, 2, 3], rnd)).forEach((platz, i) => { p.o.push({ a: "gl", x: p.rutsche.x + 190 + i * ((p.rutsche.l - 330) / 7), b: 0, s: 2, p: platz, i: p.o.length }); });
    p.glocken = p.o.filter((o) => o.a === "gl");
    p.t3 = e.t3;
    p.t2 = e.t2;
    return p;
  }
  // So hoch ist der Boden dort (Treppe, Rutsche).
  function hoehe(p, x) {
    let h = 0;
    for (const s of p.stufe || []) { if (x < s.x) break; h += s.h; }
    const r = p.rutsche;
    if (r && x > r.x) h = x > r.x + r.l ? 0 : r.h * (1 - rutschForm((x - r.x) / r.l));
    return h;
  }
  const rutschForm = (f) => f * f * (3 - 2 * f);

  const neu = (p) => {
    const w = {
      z: p.saat, x: START, v: 0,
      f: VERSATZ.map((d) => [0, 0, START + d, 0, START + d]),   // r, n, x, h, wo er zuletzt stand
      wv: 0, wh: 0, si: 0, tr: 0, ho: 0,
      sk: START - 90, sn: START - 150, sp: 0,
      bl: 0, ka: 0, ku: [], ru: 0, hi: -1, st: 0, sx: START,
    };
    if (p.tanz) { w.da = [[0, -1], [0, -1], [0, -1], [0, -1]]; w.ak = [0, 0, 0, 0, 0]; }
    return w;
  };
  // 31 Blumen und Katzen haben in einer Zahl Platz; mehr hat keine Etappe.
  const hat = (maske, liste, o) => Boolean(maske & (1 << liste.indexOf(o)));

  // Worauf träte dieser Huf dort? Das Hindernis – oder null, wenn er stehen kann.
  const obenAuf = (o, ms) => Math.sin(((ms / 1000) / 3.4 + (o.ph || 0)) * Math.PI * 2) > -0.35;
  function boden(p, w, platz, x, ms = w.t) {
    const spur = spurVon(platz);
    for (const o of p.sperren || []) {
      if (o.s !== 2 && o.s !== spur) continue;
      if (Math.abs(x - o.x) >= o.b) continue;
      if (o.a === "ka" && hat(w.ka, p.sperren, o)) continue;
      if (o.a === "sw" && obenAuf(o, ms)) continue;
      return o;
    }
    for (const o of p.latten || []) if (o.a === "st" && Math.abs(x - o.x) < o.b) return o;
    return null;
  }

  // ---------------------------------------------------------------------------
  // Ein Huf: rechnet das Tablet, an dem das Kind sitzt (und Robi für sich)
  // ---------------------------------------------------------------------------
  const HUB = 38;
  const hub = (t) => (t < 0.24 ? HUB * Math.sin((t / 0.24) * Math.PI * 0.5) : HUB + Math.min(44, (t - 0.24) * 62));
  function fussNeu(w, platz) {
    const [r, n, x, h, an] = w.f[platz];
    return { r, n, x, h, an, t: inLuft(w.f[platz]) ? 0.24 : 0, g: 0, pan: 0, halt: false, lift: 0, streift: 0 };
  }
  const sFuss = (f) => [f.r, f.n, Math.round(f.x * 10) / 10, Math.round(f.h), f.g];
  /*
   * halt: Drückt das Kind gerade? Zurück kommt, was eben geschah: null, "hoch",
   * "ab" (gut aufgesetzt), "fehl" (f.o: worauf) oder "blume" (f.o).
   */
  function fuss(p, w, platz, f, halt, dt) {
    const soll = w.f[platz];
    if (soll[0] > f.r) { f.r = soll[0]; f.n = Math.max(f.n + (f.n % 2), soll[1]); f.x = soll[2]; f.an = soll[4]; f.h = 0; f.g = 0; f.muss = halt; }
    if (!halt) f.muss = false;
    f.pan = Math.max(0, f.pan - dt);
    const will = halt && !f.muss;
    if (p.tanz) {
      f.t = will ? f.t + dt : 0;
      const was = will && f.n % 2 === 0 ? "hoch" : !will && f.n % 2 ? "ab" : null;
      if (was) f.n += 1;
      f.h = will ? Math.min(46, hub(f.t) * 1.15) : 0;
      return was;
    }
    if (w.si > 0 || w.ru === 1) { f.h = will && w.ru === 1 ? 26 : 0; if (will && w.si > 0) f.muss = true; return null; }
    const leicht = !p.stufen[platz];
    if (f.n % 2 === 0) {
      f.h = 0;
      if (!will || f.pan > 0) return null;
      f.n += 1;
      f.t = 0;
      f.g = 0;
      f.an = f.x;
      return "hoch";
    }
    // In der Luft: zuerst hinauf, dann nach vorn, bis die Reichweite aus ist.
    f.t += dt;
    f.h = hub(f.t);
    f.streift = Math.max(0, f.streift - dt);
    if (will) {
      const v = (leicht ? 138 : 164) * (1 + 0.32 * w.tr) * Math.min(1, 0.25 + f.t / 0.16);
      const weit = Math.max(f.x, w.x + VERSATZ[platz] + R);
      let x = Math.min(weit, f.x + v * dt);
      const unten = hoehe(p, f.an);
      for (const o of p.latten) {
        if (o.x - o.b <= f.x || o.x - o.b > x) continue;
        const muss = o.a === "tr" ? hoehe(p, o.x + 1) + 6 : unten + o.h;
        if (unten + f.h < muss) { x = Math.max(f.x, o.x - o.b); f.streift = 0.12; }
      }
      f.x = x;
      return null;
    }
    // Loslassen: absetzen. Knapp daneben rückt er selbst zurecht.
    f.n += 1;
    f.t = 0;
    f.h = 0;
    f.lift = 0;
    const nah = leicht ? 15 : 6;
    for (const o of p.stufe) if (Math.abs(f.x - o.x) < HUF) f.x = f.x < o.x ? Math.max(f.an, o.x - HUF) : o.x + HUF;
    const bl = p.blumen.find((o) => o.p === platz && Math.abs(o.x - f.x) <= o.b + (leicht ? 7 : 0) && !hat(w.bl, p.blumen, o));
    if (bl) { f.an = f.x; f.g = bl.i + 1; f.o = bl; return "blume"; }
    let o = boden(p, w, platz, f.x);
    if (o) {
      const [links, rechts] = [o.x - o.b - 0.5, o.x + o.b + 0.5];
      for (const x of f.x - links < rechts - f.x ? [links, rechts] : [rechts, links]) {
        if (Math.abs(x - f.x) <= nah && x >= f.an && x <= Math.max(f.x, w.x + VERSATZ[platz] + R) && !boden(p, w, platz, x)) { f.x = x; o = null; break; }
      }
    }
    if (!o) { f.an = f.x; return "ab"; }
    f.g = o.i + 1;
    f.o = o;
    f.fehl = f.x;
    f.x = f.an;
    f.pan = 0.3;
    return "fehl";
  }

  // --- Kugeln: Wo ist sie? Trifft sie diesen Huf? ------------------------------
  // w.ku: [Nummer in p.kugeln, Beginn (ms), x dort, Richtung, getroffen um]
  const KUGEL_V = 215;
  const kugelX = (k, ms) => k[2] + (k[3] * KUGEL_V * (ms - k[1])) / 1000;
  function kugelTrifft(p, w, platz, f) {
    if (w.si > 0) return -1;
    for (const k of w.ku) if (!k[4] && Math.abs(kugelX(k, w.t) - f.x) < 17 && f.h < 15) return k[0];
    return -1;
  }

  // ---------------------------------------------------------------------------
  // Ereignisse (einmal, sicher angekommen)
  // ---------------------------------------------------------------------------
  function ereignis(p, w, platz, art, [a, b]) {
    if (art === "treff") {
      const k = w.ku.find((x) => x[0] === a && !x[4]);
      if (!k || w.si > 0) return;
      k[4] = Math.max(1, Math.round(w.t));
      K.effekt(w, "boing", platz, Math.round(kugelX(k, w.t)));
      setzen(w, 0.8);
    } else if (art === "glocke") {
      const o = p.glocken[a];
      if (!o || o.p !== platz || w.bl & (1 << a)) return;
      w.bl |= 1 << a;
      w.sp += 1.2;
      K.effekt(w, "glocke", platz, a);
    } else if (art === "ton") {
      const n = p.tanz?.noten[a];
      if (!n || n.p !== platz || n.frei || a <= w.da[platz][1]) return;
      w.da[platz] = [w.da[platz][0] + 1, a];
      K.effekt(w, "ton", platz, a, b ? 1 : 0);
      if (n.a !== undefined) {
        w.ak[n.a] |= 1 << platz;
        if (w.ak[n.a] === 15) K.effekt(w, "alle", n.a);
      }
    }
  }
  // Alle Hufe herunter: Wer noch drückt, muss neu ansetzen.
  function setzen(w, dauer) {
    w.si = dauer;
    w.wv = 0;
    w.wh = 0;
    w.tr = 0;
    w.ho = 0;
    w.v = 0;
    w.f = w.f.map(([r, n, , , an]) => [r + 1, n + (n % 2), an, 0, an]);
  }

  // ---------------------------------------------------------------------------
  // Ein Schritt der Welt
  // ---------------------------------------------------------------------------
  function schritt(p, w, ein, dt) {
    for (let i = 0; i < 4; i += 1) hufNehmen(p, w, i, ein[i]);
    if (p.tanz) { tanzSchritt(p, w); return; }
    const f = w.f;
    if (w.ru === 1) { rutschen(p, w, dt); laeufer(p, w, dt); return; }
    if (w.si > 0) { w.si = Math.max(0, w.si - dt); laeufer(p, w, dt); return; }

    // Gleichgewicht: ein Paar darf nur kurz in der Luft sein. Alle vier
    // zugleich sind ein Hüpfer – der hält ein bisschen länger.
    const auf = f.map(inLuft);
    const vorn = auf[0] && auf[1];
    const hinten = auf[2] && auf[3];
    if (vorn && hinten) {
      if (!w.ho) { w.ho = 0.001; w.wv = 0; w.wh = 0; K.effekt(w, "hopp", Math.round(w.x)); if (w.sp < 0.8) w.sp = 0.8; }
      w.ho += dt;
    } else if (!vorn && !hinten) w.ho = 0;
    const grenze = (i) => (p.stufen[i] ? 0.62 : 0.9);
    const kippen = (an, wert, i) => (an && !(w.ho && w.ho < HOPP) ? wert + dt / ((grenze(i) + grenze(i + 1)) / 2) : Math.max(0, wert - dt * 3.2));
    w.wv = kippen(vorn, w.wv, 0);
    w.wh = kippen(hinten, w.wh, 2);
    if (w.wv >= 1 || w.wh >= 1) {
      K.effekt(w, "plumps", w.wv >= 1 ? 0 : 1);
      setzen(w, SITZEN);
      return;
    }

    // Der Körper: dem Mittel der Hufe nach, aber nicht weiter, als das
    // hinterste Bein reicht.
    let mitte = 0;
    let weit = Infinity;
    for (let i = 0; i < 4; i += 1) { mitte += (f[i][2] - VERSATZ[i]) / 4; weit = Math.min(weit, f[i][4] - VERSATZ[i] + R); }
    // Geht es nicht weiter, lehnt es sich vor: So kommt jeder Huf über alles hinweg.
    const ziel = Math.min(mitte + 7 + klemm((w.st - 0.9) * 22, 0, 28), weit);
    const v = klemm((ziel - w.x) * 5.5, 0, 260);
    w.v += (v - w.v) * Math.min(1, dt * 12);
    w.x = Math.min(Math.max(w.x, weit), w.x + w.v * dt);
    w.tr = Math.max(0, w.tr - dt * 0.05);

    // Steht das Pferd, zeigt es, auf welchen Huf es wartet.
    if (w.x > w.sx + 14) { w.sx = w.x; w.st = 0; w.hi = -1; } else {
      w.st += dt;
      if (w.st > 2.4) { let i = 0; for (let j = 1; j < 4; j += 1) if (f[j][4] - VERSATZ[j] < f[i][4] - VERSATZ[i] - 4) i = j; w.hi = i; }
    }

    p.kugeln.forEach((o, i) => {
      if (w.x < o.x || w.kn > i) return;
      w.kn = i + 1;
      w.ku.push([i, Math.round(w.t), Math.round(w.x - o.v * 470 - (o.v > 0 ? 0 : 0)), o.v, 0]);
      K.effekt(w, "kugel", o.v);
    });
    if (w.ku.length) w.ku = w.ku.filter((k) => Math.abs(kugelX(k, w.t) - w.x) < 760);

    if (p.rutsche && !w.ru && w.x >= p.rutsche.x - 40) { w.ru = 1; setzen(w, 0); w.v = 60; K.effekt(w, "rutsch"); return; }
    laeufer(p, w, dt);
    if (w.x >= p.ziel) {
      const sterne = w.sk < p.ziel ? 3 : w.sn < p.ziel ? 2 : 1;
      K.effekt(w, "ziel", sterne);
      w.ende = { sterne, punkte: Math.round(w.t / 1000), warte: 2600 };
    }
  }
  function laeufer(p, w, dt) {
    if (w.sp > 0) { w.sp = Math.max(0, w.sp - dt); return; }
    w.sk = Math.min(p.ziel + 30, w.sk + ((p.ziel + 90) / p.t3) * dt);
    w.sn = Math.min(p.ziel + 10, w.sn + ((p.ziel + 150) / p.t2) * dt);
  }
  function rutschen(p, w, dt) {
    w.v = Math.min(330, w.v + 300 * dt);
    w.x += w.v * dt;
    w.f = w.f.map(([r, n, , h], i) => [r, n, w.x + VERSATZ[i], h, w.x + VERSATZ[i]]);
    if (w.x > p.rutsche.x + p.rutsche.l + 70) {
      w.ru = 2;
      setzen(w, 0.7);
      w.sx = w.x;
      K.effekt(w, "platschgross", Math.round(w.x));
    }
  }

  // Was ein Tablet (oder Robi) von einem Huf meldet, kommt in die Welt.
  function hufNehmen(p, w, i, e) {
    if (!Array.isArray(e)) return;
    const f = w.f[i];
    const [r, n, x, h, g] = e;
    if (r !== f[0]) return;
    if (p.tanz || w.ru === 1) { f[1] = Math.max(f[1], n || 0); f[3] = klemm(Number(h) || 0, 0, 60); return; }
    if (w.si > 0 || !(n >= f[1])) return;
    const vorher = inLuft(f);
    const luft = n % 2 === 1;
    const neuerX = klemm(Number(x) || 0, f[4], Math.max(f[4], w.x + VERSATZ[i] + R + 34));
    if (luft && (!vorher || n > f[1])) hebt(w, i);
    if (!luft && n > f[1]) {
      f[4] = neuerX;
      K.effekt(w, "tritt", i, Math.round(neuerX), g || 0);
      const o = g ? p.o[g - 1] : null;
      if (o?.a === "bl" && o.p === i && !hat(w.bl, p.blumen, o)) { w.bl |= 1 << p.blumen.indexOf(o); w.sp += 1.2; K.effekt(w, "blume", i, o.i); }
      if (o?.a === "ka" && !hat(w.ka, p.sperren, o)) { w.ka |= 1 << p.sperren.indexOf(o); }
    }
    f[1] = n;
    f[2] = neuerX;
    f[3] = klemm(Number(h) || 0, 0, 90);
  }
  // Heben sich vorn und hinten zwei Hufe fast zugleich, trabt das Pferd: Dann
  // geht es schneller, und es glitzert.
  function hebt(w, i) {
    w.lh = w.lh || [-9999, -9999];
    const seite = i < 2 ? 0 : 1;
    const dort = w.lh[1 - seite];
    if (w.t - dort < 330 && dort > 0) { w.tr = Math.min(1, w.tr + 0.28); w.lh[1 - seite] = -9999; w.lh[seite] = -9999; } else w.lh[seite] = Math.round(w.t);
  }

  // --- Der Tanz -------------------------------------------------------------------
  const FENSTER = [0.3, 0.2];
  // Welche Note meint dieser Tipp? Ihre Nummer oder -1. bis: die letzte schon gespielte.
  function note(p, platz, sekunden, bis) {
    let beste = -1;
    let nah = FENSTER[p.stufen[platz]];
    p.tanz.noten.forEach((n, i) => { if (n.p === platz && !n.frei && i > bis && Math.abs(n.t - sekunden) < nah) { nah = Math.abs(n.t - sekunden); beste = i; } });
    return beste;
  }
  function tanzWert(p, w) {
    const zahl = [0, 0, 0, 0];
    p.tanz.noten.forEach((n) => { if (!n.frei) zahl[n.p] += 1; });
    const teile = w.da.map(([x], i) => Math.min(1, x / zahl[i]));
    return 0.5 * (teile[0] + teile[1] + teile[2] + teile[3]) / 4 + 0.5 * Math.min(...teile);
  }
  function tanzSchritt(p, w) {
    if (w.t / 1000 < p.tanz.dauer || w.ende) return;
    const wert = tanzWert(p, w);
    w.ende = { sterne: wert >= 0.8 ? 3 : wert >= 0.55 ? 2 : 1, punkte: Math.round(wert * 100), warte: 1500 };
    K.effekt(w, "ziel", w.ende.sterne);
  }

  // ---------------------------------------------------------------------------
  // Robi: sieht, was ein Kind sieht, braucht einen Augenblick und zielt nicht genau
  // ---------------------------------------------------------------------------
  function computer(p, w, platz, m, dt) {
    if (!m.f) { m.f = fussNeu(w, platz); m.z = (p.saat * 31 + platz * 7 + 1) >>> 0; m.wart = 0.2 + platz * 0.3; m.halt = false; }
    const rnd = () => K.wuerfel(m);
    const gut = p.stufen[platz];
    const raus = [];
    if (p.tanz) {
      const t = w.t / 1000;
      if (m.noch === undefined) m.noch = 0;
      m.noch = Math.max(0, m.noch - dt);
      const i = p.tanz.noten.findIndex((n, j) => n.p === platz && !n.frei && j > (m.bis ?? -1) && n.t <= t + dt * 0.5);
      if (i >= 0) {
        m.bis = i;
        if (rnd() < (gut ? 0.9 : 0.86)) { raus.push(["ton", i, 1]); m.noch = Math.max(0.16, p.tanz.noten[i].l * 0.7); }
      }
      fuss(p, w, platz, m.f, m.noch > 0, dt);
      return { s: sFuss(m.f), e: raus };
    }
    const f = m.f;
    if (w.ru === 1) {
      p.glocken.forEach((o, i) => { if (o.p === platz && Math.abs(o.x - w.x) < 30 && !(m.gl & (1 << i))) { m.gl |= 1 << i; if (rnd() < 0.75) raus.push(["glocke", i]); } });
      fuss(p, w, platz, f, true, dt);
      return { s: sFuss(f), e: raus };
    }
    m.wart = Math.max(0, m.wart - dt);
    if (w.si > 0) m.wart = Math.max(m.wart, 0.1 + rnd() * 0.7);
    const weit = w.x + VERSATZ[platz] + R;
    const mate = w.f[paar(platz)];
    // Kommt eine Kugel, hebt er den Huf – kurz bevor sie da ist.
    let kugel = false;
    for (const k of w.ku) {
      if (k[4]) continue;
      const rest = ((f.x - kugelX(k, w.t)) * k[3]) / KUGEL_V;
      if (m.kn !== k[0] && rest < 0.7 && rest > 0) { m.kn = k[0]; m.spaet = rnd() < (gut ? 0.07 : 0.14) ? 0.6 : rnd() * 0.12; }
      if (rest < 0.3 - m.spaet && rest > -0.16) kugel = true;
      else if (rest > 0 && rest < 0.62) m.wart = Math.max(m.wart, 0.05);
    }
    if (f.n % 2 === 0) {
      m.halt = false;
      if (kugel) { m.halt = true; m.ziel = f.x; } else if (m.wart <= 0 && w.si <= 0 && f.pan <= 0) {
        const ich = f.an - VERSATZ[platz];
        const du = mate[4] - VERSATZ[paar(platz)];
        const stoert = inLuft(mate) && rnd() > dt * (gut ? 0.12 : 0.25);
        if (!stoert && ich <= du + 8 && weit - f.x > 34) {
          m.ziel = zielSuchen(p, w, platz, f, weit);
          if (m.ziel) { m.halt = true; m.ziel += (rnd() + rnd() - 1) * (gut ? 9 : 17); m.lang = 0; }
        }
      }
    } else {
      m.lang = (m.lang || 0) + dt;
      if (!kugel && (f.x >= m.ziel || (m.lang > 0.95 && !boden(p, w, platz, f.x)) || m.lang > 1.6)) m.halt = false;
    }
    const was = fuss(p, w, platz, f, m.halt, dt);
    if (was === "ab" || was === "blume") m.wart = (gut ? 0.1 : 0.18) + rnd() * (gut ? 0.16 : 0.26);
    if (was === "fehl") m.wart = 0.35 + rnd() * 0.3;
    const k = kugelTrifft(p, w, platz, f);
    if (k >= 0 && m.kt !== k) { m.kt = k; raus.push(["treff", k]); }
    return { s: sFuss(f), e: raus };
  }
  function zielSuchen(p, w, platz, f, weit) {
    const bl = p.blumen.find((o) => o.p === platz && o.x > f.x + 6 && o.x <= weit - 2 && !hat(w.bl, p.blumen, o));
    if (bl) return bl.x;
    // Liegt die eigene Blume gleich dahinter, macht er einen kleineren Schritt davor.
    for (let x = weit - 5; x > f.x + 14; x -= 4) {
      if (!boden(p, w, platz, x, w.t + 450) && !boden(p, w, platz, x + 6, w.t + 450) && !boden(p, w, platz, x - 6, w.t + 450)) return x;
    }
    return 0;
  }

  // Am Tablet b: die Welt zwischen zwei Ständen.
  function mische(p, a, b, f) {
    const m = (x, y) => x + (y - x) * f;
    const w = { ...(f >= 0.5 ? b : a) };
    w.t = m(a.t, b.t);
    w.x = m(a.x, b.x);
    if (!p.tanz) { w.sk = m(a.sk, b.sk); w.sn = m(a.sn, b.sn); w.wv = m(a.wv, b.wv); w.wh = m(a.wh, b.wh); }
    w.f = b.f.map((y, i) => { const x = a.f[i]; return [y[0], f >= 0.5 ? y[1] : x[1], m(x[2], y[2]), m(x[3], y[3]), f >= 0.5 ? y[4] : x[4]]; });
    if (a.f.some((x, i) => x[0] !== b.f[i][0])) w.f = (f >= 0.5 ? b : a).f;
    return w;
  }

  window.LernappVierLogik = {
    id: "vierhufe", titel: "Vier Hufe", seite: "vierhufe", etappen, saetze, takt: 1 / 30, plan, neu, schritt, ereignis, computer, mische,
    // Für das Bild (vierhufe.js)
    R, VERSATZ, SITZEN, HOPP, KUGEL_V, spurVon, inLuft, hoehe, obenAuf, boden, hat, fuss, fussNeu, sFuss, kugelX, kugelTrifft, note,
  };
})();
