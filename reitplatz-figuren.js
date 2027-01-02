/* =====================================================================
   Reitplatzferien – die Papierpuppen

   Einhörner und Mädchen sind Gelenkpuppen aus einzelnen Papierteilen.
   Gerechnet wird in einem Kasten von 1000 × 1000 (Nase rechts, Hufe bei
   950); die Welt sieht davon nur die Grösse «s».
   ===================================================================== */

(function () {
  "use strict";

  const R = (window.Reitplatz = window.Reitplatz || {});
  const sin = Math.sin;
  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Fünf Mädchen, fünf Magien. «kopf» ist die Frisur, mit der sie kommen. */
  const KINDER = [
    { id: "regenbogen", name: "Malvina", pferd: "Gina", kopf: 1, haar: "#d99a3e", str: "#ff7eb6", haut: null, fell: "#ffffff", mane: ["regenbogen"], farbe: "#ff6fa8", farben: ["#f0564f", "#f79a3c", "#f8d648", "#6cc76a", "#4aa6e0", "#9a6ad0"], zeichen: "z-regenbogen" },
    { id: "gewitter", name: "Juna", pferd: "Donnerli", kopf: 3, haar: "#3a2b52", str: "#ffd23e", haut: null, fell: "#e6def6", mane: ["#5b3f9c", "#ffd23e"], farbe: "#8a63d8", farben: ["#ffe15a", "#fff6c2", "#b28bff", "#7a55d0"], zeichen: "z-gewitter" },
    { id: "eis", name: "Svea", pferd: "Flöckli", kopf: 6, haar: "#f1dfae", str: "#7fd4f2", haut: null, fell: "#f2fbff", mane: ["#a9dcf2", "#4aa9dc"], farbe: "#58b9e6", farben: ["#e8fbff", "#a5e4fb", "#5cc0ee", "#ffffff"], zeichen: "z-eis" },
    { id: "pflanzen", name: "Amaya", pferd: "Moosli", kopf: 4, haar: "#33211c", str: "#7fd06a", haut: "#c99a80", fell: "#fff3dc", mane: ["#5aa648", "#f29ac0"], farbe: "#66b34c", farben: ["#9ad36a", "#5aa648", "#ffb3d1", "#ffd76a"], zeichen: "z-pflanzen" },
    { id: "wasser", name: "Nela", pferd: "Tröpfli", kopf: 5, haar: "#c2562a", str: "#38b8c9", haut: null, fell: "#eafaf8", mane: ["#2f8fc6", "#5fe0d2"], farbe: "#2fa6c4", farben: ["#bdf3f2", "#5fd6e0", "#2f9fd0", "#ffffff"], zeichen: "z-wasser" },
  ];
  const KIND = Object.fromEntries(KINDER.map((k) => [k.id, k]));
  const BOGEN = [["#e8504f", "#f79a3c"], ["#f79a3c", "#f8d648"], ["#f4cf45", "#a6d95a"], ["#5fbf62", "#4ac0a8"], ["#45b0d8", "#7ad0f2"], ["#5a86e0", "#8a63d8"], ["#a765d6", "#f08ad0"]];

  /* Teil mit Ankerpunkt (in Bildpunkten des Teils) an einen Ort setzen und drehen */
  function gelenk(B, name, px, py, ax, ay, breite, w, spiegel = 1) {
    const q = B.mass(name);
    const f = breite / q.w;
    B.schieb(px, py);
    if (w) B.dreh(w);
    B.gross(f * spiegel, f);
    B.schieb(-ax * q.w, -ay * q.h);
  }

  function bein(B, art, x, y, w1, w2) {
    // Masse der Bogenbilder: vorn 228 breit, Knie (118,400); hinten 328 breit, Knie (215,430)
    const v = art === "v";
    const f = v ? 0.554 : 0.592;
    const kx = v ? 118 : 215, ky = v ? 400 : 430, r = v ? 72 : 78;
    const hx = v ? 114 : 168, hy = v ? 64 : 120;
    B.merk();
    B.schieb(x, y);
    B.dreh(w1);
    B.gross(f);
    B.schieb(kx - hx, ky - hy);
    const u = B.mass(`bein-${art}-u`), o = B.mass(`bein-${art}-o`);
    const W = v ? 228 : 328;
    B.merk();
    B.dreh(w2);
    const gu = W / u.w;
    B.gross(gu);
    B.schieb(-kx / gu, -(r + 1) / gu);
    B.roh(`bein-${art}-u`);
    B.zurueck();
    const go = W / o.w;
    B.gross(go);
    B.schieb(-kx / go, -ky / go);
    B.roh(`bein-${art}-o`);
    B.zurueck();
  }

  /* Mähne und Schweif: zwei Farben oder Regenbogen in Streifen */
  function haarteil(B, name, mane, quer) {
    if (mane[0] === "regenbogen") B.bogen(name, BOGEN, quer);
    else { B.haare(mane[0], mane[1]); B.roh(name); }
    B.keineHaare();
  }

  /* Zaumzeug: rote Lederriemen um Maul, Backe und Stirn, goldene Ringe, Zügel */
  function zaumzeug(B, gehalten) {
    const riemen = (pt, b = 17) => { B.ton("#8f1f2c"); B.band(pt.map((v, i) => (i % 2 ? v + 4 : v)), b); B.ton("#d63a45"); B.band(pt, b - 3); B.ton("#ffb3a8", 0.5); B.band(pt.map((v, i) => (i % 2 ? v - 4 : v)), 2.5); };
    riemen([700, 200, 712, 262, 748, 326, 800, 372, 838, 396]); // Backe
    riemen([700, 206, 752, 214, 806, 212, 838, 200], 15); // Stirn
    riemen([904, 340, 888, 362, 862, 388, 838, 402, 824, 432]); // Maul
    const zuegel = gehalten ? [838, 402, 790, 470, 720, 486, 650, 440, 612, 404] : [838, 402, 780, 500, 690, 540, 590, 500, 520, 452];
    riemen(zuegel, 12);
    for (const [x, y, g] of [[838, 400, 40], [702, 204, 26], [904, 342, 20]]) { B.ton("#b8791e"); B.bild("~ring", x, y + 2, g, 0.5, 0.5); B.ton("#ffd34e"); B.bild("~ring", x, y, g, 0.5, 0.5); }
    B.ton(null);
  }

  /* Der Führstrick: rosa und crème gedreht. pt sind Punkte [x, y, …] */
  function strick(B, pt, breite) {
    B.ton("#8e3560", 0.5); B.band(pt.map((v, i) => (i % 2 ? v + breite * 0.28 : v)), breite);
    B.ton("#e76aa0"); B.band(pt, breite);
    B.ton("#fff0dc");
    let rest = breite * 0.5;
    for (let i = 2; i < pt.length; i += 2) {
      const ax = pt[i - 2], ay = pt[i - 1], dx = pt[i] - ax, dy = pt[i + 1] - ay, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, b = breite * 0.46;
      for (; rest < l; rest += breite * 1.15) { const x = ax + ux * rest, y = ay + uy * rest; B.band([x - ux * b * 0.7 - uy * b, y - uy * b * 0.7 + ux * b, x + ux * b * 0.7 + uy * b, y + uy * b * 0.7 - ux * b], breite * 0.5); }
      rest -= l;
    }
    B.ton(null);
  }
  /* Halfter aus rosa Papier; hält niemand den Strick, hängt er über dem Hals */
  function halfter(B, f) {
    if (!f.zaum) {
      const riemen = (pt, b = 20) => { B.ton("#a33566"); B.band(pt.map((v, i) => (i % 2 ? v + 4 : v)), b); B.ton("#f07aae"); B.band(pt, b - 3); B.ton("#ffd3e4", 0.7); B.band(pt.map((v, i) => (i % 2 ? v - 4 : v)), 2.5); };
      riemen([700, 200, 712, 262, 748, 326, 800, 372, 838, 396]);
      riemen([904, 340, 888, 362, 862, 388, 838, 402, 824, 432]);
      for (const [x, y, g] of [[838, 400, 42], [702, 204, 28], [904, 342, 22]]) { B.ton("#b8791e"); B.bild("~ring", x, y + 2, g, 0.5, 0.5); B.ton("#ffd34e"); B.bild("~ring", x, y, g, 0.5, 0.5); }
    }
    if (f.strick === 1) strick(B, [838, 412, 822, 486, 776, 548, 716, 572, 654, 548, 610, 486, 590, 410], 22);
    B.ton(null);
  }

  /* Das Einhorn. o: { dir, gang (Schrittphase), tempo 0..2, luft 0..1, flug 0..1, horn 0..1, beuge 0..1, zeit, reiterin, … } */
  function einhorn(B, f, x, y, z, s, o) {
    const dir = o.dir === undefined ? 1 : o.dir;
    const t = o.tempo || 0;
    const g = o.gang || 0;
    const lu = o.luft || 0;
    const fl = o.flug || 0;
    const gal = klemm(t - 0.9, 0, 1); // Galopp
    const zeit = o.zeit || 0;
    const huepf = lu ? 0 : Math.abs(sin(g)) * (10 + 26 * gal) * Math.min(1, t * 1.6);
    const nick = (o.beuge || 0) * 0.30 + (lu ? (o.neig || 0) : sin(g * 2 + 0.6) * (0.018 + 0.05 * gal) * Math.min(1, t * 2)) + sin(zeit * 1.6) * 0.006;
    B.merk();
    B.mal(1, 0, 0, 1, x, y - z);
    B.gross(s * dir * (o.dreh === undefined ? 1 : o.dreh), s);
    if (o.quetsch) B.gross(1 + o.quetsch * 0.12, 1 - o.quetsch * 0.16);
    B.schieb(-480, -950 - huepf);
    // Körper dreht sich um den Punkt über den Vorderhufen
    B.merk();
    B.schieb(560, 700); B.dreh(nick); B.schieb(-560, -700);
    const fell = f.fell || "#ffffff";
    const dunkel = R.mischeFarbe(fell, "#8d84a8", 0.30);
    const schritt = (p, weit) => sin(g + p) * weit * Math.min(1, t * 1.5);
    const knick = (p, tief) => -Math.max(0, sin(g + p + 1.2)) * tief * Math.min(1, t * 1.5);
    const w = 0.42 + 0.3 * gal;
    // Beinwinkel: Schritt über Kreuz, im Galopp fast paarweise, in der Luft gestreckt bzw. angezogen
    const pv = [0, Math.PI * (1 - 0.8 * gal)], ph = [Math.PI * (1 - 0.25 * gal), Math.PI * (0 + 0.55 * gal)];
    const wv = (i) => (lu ? -0.75 * lu + sin(zeit * 3 + i) * 0.08 * fl : schritt(pv[i], -w)) + (o.beuge || 0) * (i ? -0.5 : 0.1);
    const kv = (i) => (lu ? 1.25 * lu + sin(zeit * 3 + i) * 0.1 : -knick(pv[i], 0.9));
    const wh = (i) => (lu ? 0.55 * lu + sin(zeit * 3 + i + 1) * 0.08 * fl : schritt(ph[i], -w));
    const kh = (i) => (lu ? -0.35 * lu : knick(ph[i], -0.7));
    const fluegel = o.fluegel || 0;
    const schlag = o.schlag === undefined ? sin(zeit * 2.2) * 0.04 : o.schlag;

    B.fell(dunkel);
    if (fluegel > 0.02) { B.merk(); B.schieb(560, 500); B.dreh(0.30 + schlag * 1.0); B.gross(0.62 * fluegel, (0.62 * (0.55 + 0.45 * fl)) * fluegel * (1 - schlag * 0.35)); B.schieb(-600 * 0.68, -575 * 0.68); B.gross(1); B.roh("fluegel"); B.zurueck(); }
    bein(B, "v", 716, 590, wv(1) - 0.03, kv(1));
    bein(B, "h", 402, 540, wh(1) - 0.02, kh(1));
    // Schweif
    B.merk();
    gelenk(B, "swf", 262, 470, 0.90, 0.08, 236, sin(zeit * 2.1 + g * 0.5) * 0.10 + 0.10 + t * 0.32 + lu * 0.35);
    B.scher(sin(zeit * 2.7) * 0.05);
    haarteil(B, "swf", f.mane, false);
    B.zurueck();
    // Körper
    B.fell(fell);
    const k = B.mass("koerper");
    B.merk(); B.schieb(212, 64); B.gross(760 / k.w); B.roh("koerper"); B.zurueck();
    if (o.blinzel) { B.ton(fell); B.keineHaare(); B.bild("~scheibe", 773, 285, 96, 0.5, 0.5, 1, 0, 1); B.ton("#4a3550"); B.band([738, 288, 755, 300, 774, 304, 793, 300, 808, 288], 9); B.ton(null); B.fell(fell); }
    bein(B, "h", 313, 566, wh(0), kh(0));
    bein(B, "v", 612, 612, wv(0), kv(0));
    B.keineHaare();
    if (f.sattel) { B.ton(null); B.bild("sattel", 440, 452, 300, 0.5, 0.14, -1, -0.02); }
    if (f.zaum) zaumzeug(B, Boolean(o.reiterin));
    if (f.strick) halfter(B, f); // 1: Strick über dem Hals, 2: jemand führt
    if (o.reiterin && !o.reiterinHinten) reiterin(B, o.reiterin, o, zeit, g, t);
    // naher Flügel
    if (fluegel > 0.02) {
      B.fell(fell);
      B.merk(); B.schieb(505, 505); B.dreh(0.05 - 0.55 * (1 - fl) + schlag); B.gross(0.88 * fluegel, 0.88 * fluegel * (0.62 + 0.38 * fl) * (1 - schlag * 0.3));
      B.schieb(-600 * 0.68, -575 * 0.68); B.roh("fluegel"); B.zurueck();
      B.keineHaare();
    }
    // Mähne, darüber das Horn
    B.merk();
    const m = B.mass("mhn");
    B.schieb(735, 150); B.dreh(sin(zeit * 1.9 + g * 0.4) * 0.018); B.scher(sin(zeit * 2.3) * 0.02 + t * 0.07); B.schieb(-735, -150);
    B.schieb(436, 92); B.gross(498 / m.w, 498 / m.w);
    haarteil(B, "mhn", f.mane, true);
    B.zurueck();
    if (o.horn > 0.02) {
      B.merk();
      if (o.hornlicht) { B.ton(f.licht || "#fff2b0", 0.5 * o.hornlicht, 1); B.bild("~schein", 868, 95, 330, 0.5, 0.5); B.ton(null); }
      gelenk(B, "horn", 836, 172, 0.5, 0.94, 84 * o.horn, 0.46);
      B.roh("horn");
      B.zurueck();
    }
    if (o.schmuck) { B.ton("#ff8fbf"); B.bild("~bluete", 690, 175, 92, 0.5, 0.5, 1, 0.3); B.ton("#ffd76a"); B.bild("~bluete", 640, 235, 72, 0.5, 0.5, 1, 1); B.ton(null); }
    B.zurueck();
    if (o.fesseln) { // Dunkelfesseln
      for (let i = 0; i < 9; i++) { const a = i / 8; B.bild("~glied", 250 + a * 480, 470 + sin(a * 3.1) * 210 + sin(zeit * 3 + i) * 6, 84, 0.5, 0.5, 1, 0.5 - a); }
      for (let i = 0; i < 7; i++) { const a = i / 6; B.bild("~glied", 300 + a * 330, 760 - sin(a * 3.1) * 120, 76, 0.5, 0.5, 1, -0.5 + a); }
    }
    B.zurueck();
  }

  /* Je Frisur: Hals unten (Anteil), Ausgleich der Gesichtsgrösse, Platz der Krone */
  const KOPF = { 1: [0.633, 0.735, 0.976, 0.62, 0.05], 2: [0.555, 0.965, 0.97, 0.47, 0.11], 3: [0.562, 0.965, 1.046, 0.52, 0.06], 4: [0.54, 0.97, 1.01, 0.5, 0.08], 5: [0.55, 0.86, 1.01, 0.54, 0.05], 6: [0.567, 0.975, 1.16, 0.64, 0.22] };
  /* Wo die Augen sind – zum Blinzeln und Schlafen */
  const AUGEN = { 1: [248, 180, 344, 170, 388, 437], 2: [288, 192, 373, 183, 496, 338], 3: [212, 178, 302, 168, 373, 326], 4: [234, 222, 325, 212, 431, 370], 5: [242, 184, 336, 174, 429, 383], 6: [206, 240, 296, 230, 347, 392] };
  /* Je Maske: Mitte zwischen den Augenlöchern und ihr Abstand (Anteile des Bildes) */
  const MASKEN = { 1: [0.5, 0.60, 0.40], 2: [0.505, 0.77, 0.43], 3: null, 4: [0.5, 0.55, 0.32], 5: [0.5, 0.59, 0.40], 6: [0.5, 0.52, 0.33], 7: [0.495, 0.58, 0.41], 8: [0.485, 0.56, 0.35] };
  R.MASKEN = Object.keys(MASKEN).map(Number);
  /* Eine gebastelte Maske: hellgraues Papier, das die gewählte Farbe annimmt */
  R.maske = (B, a, x, y, breite, w = 0, spiegel = 1) => {
    const n = `maske-${a.nr}`, q = B.mass(n);
    if (!q) return;
    B.merk(); B.schieb(x, y); if (w) B.dreh(w); const f = breite / q.w; B.gross(f * spiegel, f);
    const c = MASKEN[a.nr] || [0.5, 0.5, 0];
    B.schieb(-c[0] * q.w, -c[1] * q.h);
    if (a.f === "regenbogen") B.bogen(n, BOGEN, true); else { if (a.f && a.f !== "#ffffff") B.haare(a.f, a.f); B.roh(n); }
    B.keineHaare();
    if (a.stern) for (let i = 0; i < 9; i++) { const u = 0.14 + 0.72 * ((i * 0.618) % 1), v = 0.2 + 0.62 * ((i * 0.377 + 0.2) % 1); B.ton(["#fff6c2", "#ffd23e", "#ffffff"][i % 3]); B.bild(i % 2 ? "~stern" : "~funke", u * q.w, v * q.h, 30 + (i % 3) * 8, 0.5, 0.5, 1, i); }
    B.ton(null);
    B.zurueck();
  };
  /* gr = Vergrösserung gegenüber dem Bogenbild (1 = so gross wie gezeichnet) */
  function kopf(B, m, x, y, gr, w, blick) {
    const n = `kopf-${m.kopf}`;
    const q = B.mass(n);
    const [hx, hy, aus, kx, ky] = KOPF[m.kopf];
    B.merk();
    B.schieb(x, y);
    if (w) B.dreh(w);
    const f = (gr * aus) / 0.6;
    B.gross(f * (blick || 1), f);
    B.schieb(-hx * q.w, -hy * q.h);
    B.haare(m.haar, m.str || m.haar);
    B.roh(n);
    B.keineHaare();
    if (m.schlaeft || (B.zeit + m.kopf * 0.7) % 4.4 < 0.13) { const [ax, ay, bx, by, b, h] = AUGEN[m.kopf]; const u = q.w / b, v = q.h / h; B.bild("~lid", ax * u, ay * v, 66 * v, 0.5, 0.5, 1.04, -0.1); B.bild("~lid", bx * u, by * v, 58 * v, 0.5, 0.5, 0.7, -0.1); }
    if (m.maske) {
      const [ax, ay, bx, by, b, h] = AUGEN[m.kopf]; const u = q.w / b, v = q.h / h; const c = MASKEN[m.maske.nr];
      const w0 = Math.atan2((by - ay) * v, (bx - ax) * u);
      if (c) R.maske(B, m.maske, ((ax + bx) / 2) * u, ((ay + by) / 2) * v, ((bx - ax) * u) / c[2], w0); else R.maske(B, m.maske, ax * u - 30, ay * v - 118, 190, -0.35);
    }
    if (m.krone) { const k = B.mass("krone"); B.merk(); B.schieb(q.w * kx, q.h * ky); B.dreh(-0.08); B.gross(150 / aus / k.w); B.schieb(-k.w / 2, -k.h * 0.86); B.roh("krone"); B.zurueck(); }
    B.zurueck();
  }

  /* Dunkle Haut kommt vom Kopfbild 4; damit Hände und Beine passen, wird nur der Kopf gewählt – Kleider bedecken fast alles */
  function reiterin(B, m, o, zeit, g, t) {
    const k = m.kleid || 1;
    const n = `reit-${k}`;
    const q = B.mass(n);
    const wipp = sin(g * 2) * 5 * Math.min(1, t * 1.5);
    B.merk();
    // Sitzpunkt im Bild ungefähr (28 %, 66 %); Rock und Mantel sitzen etwas höher
    const sitz = { 1: [0.30, 0.66], 2: [0.32, 0.60], 3: [0.36, 0.58], 4: [0.42, 0.62], 5: [0.36, 0.52], 6: [0.30, 0.64], 7: [0.42, 0.56], 8: [0.42, 0.62], 9: [0.24, 0.54], 10: [0.42, 0.62], 11: [0.46, 0.56], 12: [0.44, 0.60] }[k];
    B.schieb(425, 478 - wipp);
    B.dreh(-0.02 + t * 0.03 + (o.luft || 0) * 0.08);
    const f = 0.62 / 0.6; // Bogenbild ist auf 60 % verkleinert
    B.gross(f);
    B.schieb(-sitz[0] * q.w, -sitz[1] * q.h);
    B.roh(n);
    const hals = { 1: 0.32, 2: 0.37, 3: 0.33, 4: 0.42, 5: 0.31, 6: 0.30, 7: 0.40, 8: 0.45, 9: 0.30, 10: 0.49, 11: 0.45, 12: 0.44 }[k];
    kopf(B, m, hals * q.w, 0.05 * q.h, 0.56 / f, sin(g * 2 + 1) * 0.03 * t + (o.schau || 0));
    B.zurueck();
  }

  /* Ein Mädchen zu Fuss: es wackelt wie eine Stabpuppe */
  function maedchen(B, m, x, y, z, s, o = {}) {
    const k = m.kleid || 1;
    const q = B.mass(`steh-${k}`);
    const t = o.tempo || 0;
    const g = o.gang || 0;
    const h = Math.abs(sin(g)) * 34 * Math.min(1, t * 1.5);
    B.merk();
    B.mal(1, 0, 0, 1, x, y - z);
    B.gross(s * (o.dir || 1), s);
    if (o.quetsch) B.gross(1 + o.quetsch * 0.12, 1 - o.quetsch * 0.16);
    B.schieb(0, -h);
    B.dreh(sin(g) * 0.10 * Math.min(1, t * 1.5) + sin((o.zeit || 0) * 1.4 + (m.kopf || 0)) * 0.012 + (o.kipp || 0));
    const f = 0.50 / 0.66;
    B.merk();
    B.gross(f);
    B.schieb(-q.w / 2, -q.h);
    B.roh(`steh-${k}`);
    if (o.waffe) { B.merk(); B.schieb(q.w * 0.86, q.h * (k === 5 ? 0.42 : 0.52)); B.dreh(o.schwung || 0); const w = B.mass(o.waffe); const wf = o.waffe === "schwert" ? 1.25 : 0.7; B.gross(wf); if (o.waffe === "schwert") { B.dreh(-0.2); B.schieb(-w.w * 0.12, -w.h * 0.9); } else B.schieb(-w.w * 0.5, -w.h * 0.5); B.roh(o.waffe); B.zurueck(); }
    B.zurueck();
    kopf(B, m, [0, -4, -5, 5, -2, 0, 5, -2, -2, -4, 0, -4, 0][k], -q.h * f + 22, 0.56, sin(g + 0.6) * -0.05 * t + sin((o.zeit || 0) * 1.1) * 0.02);
    B.zurueck();
  }

  R.mischeFarbe = (a, b, t) => { const p = R.farbe(a), q = R.farbe(b); return [0, 1, 2].map((i) => Math.round(p[i] + (q[i] - p[i]) * t)); };
  Object.assign(R, { KINDER, KIND, BOGEN, strick, einhorn, maedchen, reiterin, kopfAllein: kopf });
})();
