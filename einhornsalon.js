/*
 * einhornsalon.js – Einhornsalon: Bild und Finger. Die Regeln stehen in
 * einhornsalon-logik.js, der Rahmen in vier.js.
 * ---------------------------------------------------------------------------
 * Jede Hälfte des Tablets ist eine Station mit einem Einhorn. Oben hängt die
 * Rufkarte: was sich das Einhorn GEGENÜBER, am anderen Tablet, wünscht.
 * Unten das Tablett mit Flaschen, Töpfen oder Schmuck.
 *
 * Die Bilder (bilder/einhornsalon/): je Art vier Felder zu 900 × 840 – oben
 * links der Körper, daneben Mähne und Schweif, unten die Hufe und das Fell,
 * alle drei grau. Hier bekommen sie ihre Farbe (schicht). dinge.webp:
 * Werkzeug und Schmuck, 5 × 5 zu 320.
 *
 * Am Tablet b ist die Welt ein wenig alt. Damit jeder Strich trotzdem sofort
 * wirkt, rechnet sicht() die eigenen Taten, die noch unterwegs sind, gleich
 * selbst darauf. Was neu fertig ist, merkt merken() am Unterschied zum
 * letzten Bild – so stimmt es auf beiden Tablets.
 */
(() => {
  "use strict";
  const STAND = "?v=1";
  const L = window.LernappVierLogik;
  if (document.body?.dataset?.page !== "einhornsalon" || !L || !window.LernappVier) return;
  const W = window.LernappVierWerk;
  const K = window.LernappVierKern;
  const { FERTIG } = L;

  const FW = 900;
  const FH = 840;
  const DUNKEL = "#4a2c4f";
  const ARTEN = ["einhorn", "fohlen", "drache", "zebra"];
  // Erdbeere, Orange, Zitrone, Apfel, Heidelbeere, Traube
  const FARBE = ["#ff5c9e", "#ff9430", "#ffd62e", "#58c948", "#3f9dff", "#9a5cf0"];
  const FELL = ["#ffb9d6", "#ffd0a0", "#fff09a", "#bdeeae", "#aed6ff", "#d6bdff"];
  const DING = Object.fromEntries(["schlamm1", "schlamm2", "schaum", "schwamm", "brause", "flasche", "kamm", "topf", "pinsel", "hammer", "huf", "eisen", "stein", "tuch", "glocke", "schleife", "blume", "stern", "krone", "falter", "herz", "brille", "partyhut", "kerze", "sprachrohr"].map((n, i) => [n, i]));
  const SCHMUCK = ["schleife", "blume", "stern", "krone", "falter", "herz", "brille", "partyhut"];

  // Wo an jeder Art was ist – in Punkten eines Feldes von 450 × 420.
  const ORTE = [
    {
      horn: [[352, 92], [361, 68], [370, 46], [378, 26]], nase: [415, 195], kopf: [308, 58], brille: [376, 146], schnitt: 145, hufe: [[125, 397], [173, 387], [283, 401], [327, 388]],
      schmuck: [[305, 74], [318, 240], [178, 200], [92, 212]], mitte: [215, 270],
      schlamm: [[150, 240], [248, 292], [322, 268], [178, 315], [312, 196], [208, 252], [128, 330], [285, 345], [238, 330], [330, 325], [182, 276], [290, 240], [150, 285], [262, 256]],
      knoten: [[250, 130], [58, 300], [232, 195], [352, 92], [78, 235], [266, 166], [52, 352]],
      faden: [[365, 95], [325, 84], [272, 112], [250, 160], [236, 194], [222, 226], [82, 222], [48, 292], [52, 350]],
    },
    {
      horn: [[336, 148], [342, 130], [348, 112], [353, 96]], nase: [380, 243], kopf: [292, 124], brille: [345, 210], schnitt: 168, hufe: [[147, 398], [190, 391], [268, 402], [305, 393]],
      schmuck: [[290, 138], [298, 288], [185, 238], [118, 248]], mitte: [220, 300],
      schlamm: [[160, 272], [240, 312], [292, 292], [182, 330], [285, 240], [206, 285], [146, 350], [262, 352], [226, 334], [300, 340], [178, 300], [262, 270], [150, 310], [242, 286]],
      knoten: [[248, 168], [95, 262], [236, 212], [338, 152], [84, 300], [292, 130], [100, 330]],
      faden: [[350, 156], [316, 134], [286, 130], [248, 178], [238, 208], [230, 236], [118, 248], [92, 286], [88, 330]],
    },
    {
      horn: [[352, 92], [361, 74], [369, 56], [377, 40]], nase: [425, 165], kopf: [298, 76], brille: [374, 152], schnitt: 165, hufe: [[163, 403], [210, 390], [290, 404], [340, 395]],
      schmuck: [[300, 88], [330, 268], [152, 246], [104, 342]], mitte: [240, 310],
      schlamm: [[170, 300], [215, 320], [300, 330], [150, 345], [312, 215], [240, 285], [205, 360], [285, 372], [255, 345], [335, 312], [110, 292], [270, 300], [340, 352], [190, 280]],
      knoten: [[290, 112], [60, 364], [264, 180], [366, 108], [92, 346], [270, 222], [40, 388]],
      faden: [[366, 108], [306, 104], [280, 136], [266, 184], [270, 214], [246, 246], [100, 345], [62, 360], [42, 390]],
    },
    {
      horn: [[354, 90], [363, 68], [372, 46], [380, 24]], nase: [405, 190], kopf: [306, 64], brille: [370, 148], schnitt: 110, hufe: [[122, 394], [175, 384], [268, 401], [316, 386]],
      schmuck: [[306, 76], [322, 240], [172, 206], [96, 214]], mitte: [215, 280],
      schlamm: [[150, 240], [248, 292], [312, 268], [168, 315], [308, 192], [208, 252], [122, 330], [275, 345], [230, 330], [318, 325], [182, 276], [290, 240], [140, 285], [262, 256]],
      knoten: [[250, 130], [58, 290], [238, 182], [330, 72], [78, 232], [288, 88], [52, 338]],
      faden: [[326, 70], [372, 90], [302, 76], [252, 126], [242, 164], [236, 200], [82, 220], [56, 280], [46, 335]],
    },
  ];
  // Das längste Einhorn: vorne der Kopf mit vier Stellen für Schmuck, hinten
  // der Schweif mit drei Streifen.
  const LANG = {
    schnitt: 199, schmuck: [[305, 74], [318, 240], [252, 292], [402, 226]],
    knoten: [[86, 222], [62, 250], [48, 282], [62, 310], [44, 334], [62, 352], [28, 356]],
    faden: [[92, 216], [66, 224], [54, 246], [58, 272], [42, 290], [60, 312], [46, 330], [58, 350], [26, 358]],
    baender: [260, 318],
  };
  const pseudo = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const weich = (t) => { const x = K.klemm(t, 0, 1); return x * x * (3 - 2 * x); };
  const feder = (t) => (t >= 1 ? 1 : 1 - Math.cos(t * 9) * Math.exp(-t * 5));

  // ---------------------------------------------------------------------------
  // Bilder: laden, einfärben, liegen lassen
  // ---------------------------------------------------------------------------
  const da = {};
  const lade = (name) => W.bild(`einhornsalon/${name}`, STAND).then((b) => { if (b) da[name] = b; return b; });
  // Eine graue Schicht in ihrer Farbe. feld: 1 Mähne, 2 Hufe, 3 Fell; kasten in
  // Punkten von 450 × 420; blende: [von, bis] lässt sie dazwischen auslaufen.
  const schichten = new Map();
  function schicht(art, feld, farbe, kasten, blende = null) {
    const key = `${art}|${feld}|${farbe}|${kasten.join()}|${blende || ""}`;
    if (schichten.has(key)) return schichten.get(key);
    const b = da[ARTEN[art]];
    if (!b) return null;
    const [x, y, w, h] = kasten;
    const c = W.leinwand(w * 2, h * 2);
    const g = c.getContext("2d");
    const sx = (feld % 2) * FW + x * 2;
    const sy = Math.floor(feld / 2) * FH + y * 2;
    g.drawImage(b, sx, sy, w * 2, h * 2, 0, 0, w * 2, h * 2);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = farbe;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(b, sx, sy, w * 2, h * 2, 0, 0, w * 2, h * 2);
    if (blende) {
      const v = g.createLinearGradient(0, (blende[0] - y) * 2, 0, (blende[1] - y) * 2);
      v.addColorStop(0, blende[2] ? "#000" : "transparent");
      v.addColorStop(1, blende[2] ? "transparent" : "#000");
      g.fillStyle = v;
      g.fillRect(0, 0, c.width, c.height);
    }
    const s = { c, x, y, w, h };
    if (schichten.size > 14) { const [k, alt] = schichten.entries().next().value; alt.c.width = 0; schichten.delete(k); }
    schichten.set(key, s);
    return s;
  }
  const HAAR = [170, 0, 280, 300];
  const SCHWEIF = [0, 170, 200, 250];
  const HUFE = [90, 340, 280, 80];
  const FELLK = [0, 0, 450, 420];

  // Ein Ding vom Blatt, die Mitte bei x, y.
  function ding(g, name, x, y, gross, { dreh = 0, farbe = "", spiegel = false, alpha = 1 } = {}) {
    const b = farbe ? gefaerbt(name, farbe) : da.dinge;
    if (!b) return;
    const i = DING[name];
    g.save();
    g.translate(x, y);
    if (dreh) g.rotate(dreh);
    if (spiegel) g.scale(-1, 1);
    if (alpha !== 1) g.globalAlpha *= alpha;
    if (farbe) g.drawImage(b, -gross / 2, -gross / 2, gross, gross);
    else g.drawImage(b, (i % 5) * 320, Math.floor(i / 5) * 320, 320, 320, -gross / 2, -gross / 2, gross, gross);
    g.restore();
  }
  const bunte = new Map();
  function gefaerbt(name, farbe) {
    const key = `${name}|${farbe}`;
    if (bunte.has(key)) return bunte.get(key);
    if (!da.dinge) return null;
    const i = DING[name];
    const c = W.leinwand(320, 320);
    const g = c.getContext("2d");
    const teil = (h) => h.drawImage(da.dinge, (i % 5) * 320, Math.floor(i / 5) * 320, 320, 320, 0, 0, 320, 320);
    teil(g);
    if (name === "pinsel") {
      // Nur die Borsten nehmen Farbe an.
      const t = W.leinwand(320, 320);
      const h = t.getContext("2d");
      teil(h);
      h.globalCompositeOperation = "source-atop";
      h.fillStyle = farbe;
      h.globalAlpha = 0.86;
      h.beginPath(); h.moveTo(0, 196); h.lineTo(118, 196); h.lineTo(176, 232); h.lineTo(176, 320); h.lineTo(0, 320); h.fill();
      g.drawImage(t, 0, 0);
    } else {
      g.globalCompositeOperation = "multiply";
      g.fillStyle = farbe;
      g.fillRect(0, 0, 320, 320);
      g.globalCompositeOperation = "destination-in";
      teil(g);
    }
    if (bunte.size > 60) bunte.delete(bunte.keys().next().value);
    bunte.set(key, c);
    return c;
  }
  // Ein Knoten im Haar: ein Knäuel mit Halm und Blatt.
  let knaeuel = null;
  function knotenBild() {
    if (knaeuel) return knaeuel;
    knaeuel = W.leinwand(160, 160);
    const g = knaeuel.getContext("2d");
    g.translate(80, 80);
    g.lineCap = "round";
    const wirr = (n, r) => { g.beginPath(); for (let i = 0; i <= 90; i += 1) { const a = i * 0.42 + n; const q = r * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.31 + n * 2))); g.lineTo(Math.cos(a) * q * 1.12, Math.sin(a) * q * 0.86); } g.stroke(); };
    g.strokeStyle = DUNKEL; g.lineWidth = 10; wirr(0, 50);
    g.strokeStyle = "#a98d6e"; g.lineWidth = 6.5; wirr(0, 50);
    g.strokeStyle = "#cdb595"; g.lineWidth = 3; wirr(0.25, 46);
    g.strokeStyle = DUNKEL; g.lineWidth = 8; g.beginPath(); g.moveTo(-58, 34); g.lineTo(52, -44); g.stroke();
    g.strokeStyle = "#d9a441"; g.lineWidth = 4.5; g.stroke();
    g.fillStyle = "#6fae4a"; g.strokeStyle = DUNKEL; g.lineWidth = 3;
    g.beginPath(); g.moveTo(30, 18); g.quadraticCurveTo(44, -8, 68, 8); g.quadraticCurveTo(54, 32, 30, 18); g.fill(); g.stroke();
    return knaeuel;
  }

  // ---------------------------------------------------------------------------
  // Das Einhorn
  // ---------------------------------------------------------------------------
  // In Feldpunkten (450 × 420) zeichnen; wer ruft, hat schon verschoben und
  // vergrössert. was: { fell, haar: [3] } sind Deckungen 0 … 1.
  function koerperMalen(g, t, was) {
    const tr = g.getTransform();
    const bild = tierBild(t, was, Math.hypot(tr.c, tr.d));
    if (bild) g.drawImage(bild, 0, 0, 450, 420);
  }
  // Das gefärbte Tier liegt fertig da und wird nur neu gemalt, wenn sich an
  // ihm etwas ändert.
  const tiere = new Map();
  let tierePunkte = 0;
  const STUFEN = [0.3, 0.6, 1, 1.4, 2];
  function tierBild(t, was = {}, scharf = 1) {
    const art = t.v ? 0 : t.a;
    if (!da[ARTEN[art]]) return null;
    const m = STUFEN.find((x) => x >= scharf * 0.94) || 2;
    const rund = (x) => Math.round((x ?? 1) * 16);
    const key = [art, m, t.f, t.m, t.h, was.fellFarbe ?? "", rund(was.fell), (was.haar || [1, 1, 1]).map(rund), was.band ? 1 : 0].join();
    let c = tiere.get(key);
    if (c) { tiere.delete(key); tiere.set(key, c); return c; }
    c = W.leinwand(450 * m, 420 * m);
    const g = c.getContext("2d");
    g.scale(m, m);
    koerperRoh(g, t, was);
    tiere.set(key, c);
    tierePunkte += c.width * c.height;
    for (const [k, alt] of tiere) {
      if (tierePunkte < 9e6 || k === key) break;
      tierePunkte -= alt.width * alt.height;
      alt.width = 0;
      tiere.delete(k);
    }
    return c;
  }
  function koerperRoh(g, t, was) {
    const art = t.v ? 0 : t.a;
    const b = da[ARTEN[art]];
    g.drawImage(b, 0, 0, FW, FH, 0, 0, 450, 420);
    const lege = (s, a) => { if (!s || a <= 0) return; const alt = g.globalAlpha; g.globalAlpha = alt * Math.min(1, a); g.drawImage(s.c, s.x, s.y, s.w, s.h); g.globalAlpha = alt; };
    const fell = was.fellFarbe ?? t.f;
    if (fell >= 0) lege(schicht(art, 3, FELL[fell], FELLK), was.fell ?? 1);
    const y = ORTE[art].schnitt;
    const [m0, m1, m2] = t.m;
    const d = was.haar || [1, 1, 1];
    if (m0 >= 0 && m0 === m1 && d[0] === d[1]) lege(schicht(art, 1, FARBE[m0], HAAR), d[0]);
    else {
      if (m0 >= 0) lege(schicht(art, 1, FARBE[m0], HAAR, [y - 14, y + 14, 1]), d[0]);
      if (m1 >= 0) lege(schicht(art, 1, FARBE[m1], HAAR, [y - 14, y + 14, 0]), d[1]);
    }
    if (was.band) {
      const [b1, b2] = LANG.baender;
      if (m0 >= 0) lege(schicht(art, 1, FARBE[m0], SCHWEIF, [b1 - 10, b1 + 10, 1]), d[0]);
      if (m1 >= 0) { g.save(); g.beginPath(); g.rect(0, b1 - 2, 200, b2 - b1 + 4); g.clip(); lege(schicht(art, 1, FARBE[m1], SCHWEIF), d[1]); g.restore(); }
      if (m2 >= 0) lege(schicht(art, 1, FARBE[m2], SCHWEIF, [b2 - 10, b2 + 10, 0]), d[2]);
    } else if (m2 >= 0) lege(schicht(art, 1, FARBE[m2], SCHWEIF), d[2]);
    if (t.h >= 0) lege(schicht(art, 2, FARBE[t.h], HUFE), 1);
  }
  function schmuckMalen(g, t, orte, gross = 1) {
    const art = t.v ? 0 : t.a;
    t.d.forEach((d, ort) => { if (d >= 0) schmuckTeil(g, d, ort, art, orte, gross); });
  }
  function schmuckTeil(g, d, ort, art, orte = null, gross = 1, alpha = 1) {
    const O = ORTE[art];
    const name = SCHMUCK[d];
    let [x, y] = (orte || O.schmuck)[ort];
    let s = [104, 96, 100, 92][ort];
    let dreh = [-0.12, 0.1, -0.05, 0.3][ort];
    if (ort === 0) {
      if (name === "brille") { [x, y] = O.brille; s = 100; dreh = 0.05; } else if (name === "krone") { [x, y] = O.kopf; s = 104; dreh = -0.16; } else if (name === "partyhut") { [x, y] = O.kopf; y -= 22; s = 108; dreh = -0.24; }
    }
    if (ort === 2 && (name === "krone" || name === "partyhut")) y -= name === "krone" ? 22 : 40;
    ding(g, name, x, y, s * gross, { dreh, alpha });
  }

  // =============================================================================
  function buehne(ctx) {
    const { wirt, plan, meine } = ctx;
    const e = L.etappen[plan.etappe];
    const riese = plan.riese;
    let M = null;                 // die Masse des Bildes
    let grund = null;             // der vorgemalte Raum
    let steg = null;              // der vorgemalte Laufsteg
    let nachtBild = null;
    let welt = null;              // was zuletzt gezeigt wurde
    let uhr = 0;                  // Sekunden, seit die Bühne steht
    const funken = W.glitzer();
    const s = W.szene(wirt, { beiGroesse: () => { M = null; grund = null; steg = null; nachtBild = null; } });
    const bilder = new Set(["dinge", `raum-${ctx.sitz}`, "laufsteg", "einhorn", ...plan.art.map((a) => ARTEN[a])]);
    bilder.forEach((n) => { if (!da[n]) lade(n).then(() => { grund = null; steg = null; }); });
    W.klangLaden("einhorninsel/m-fest");

    // Je eigenem Platz, was nur das Bild angeht.
    const ich = {};
    meine.forEach((p) => {
      ich[p] = {
        p, halb: meine.indexOf(p), vorher: null, reib: {}, huepf: -9, schuettel: -9, kicher: -9, schrittAb: 0, zuletzt: 0, hammer: -9, ding: null, lampe: null, nase: null, spritzer: -9, knick: 0, gezeigt: {}, hinweis: 0, poliert: -9, zug: 0, falschFarbe: -1, gerufen: false,
      };
    });
    const tierIdx = (p, r) => L.tierAn(plan, p, r);

    // --- Masse ---------------------------------------------------------------------
    function masse() {
      if (M) return M;
      const { b, h } = s;
      const hb = b / 2;
      const flach = h < 480;
      const eng = hb < 330;
      const karteH = flach ? 72 : K.klemm(h * 0.155, 92, 150);
      const karteB = flach ? 150 : Math.min(hb - (eng ? 62 : 120), 330);
      const karteY = flach ? 50 : 66;
      const karteX = flach ? 8 : (hb - karteB) / 2;
      const reihen = !flach && hb < 460 ? 2 : 1;
      const feldG = flach ? 58 : K.klemm(Math.min((hb - 30) / (reihen === 2 ? 3.3 : 6.2), h * 0.115), 64, 104);
      const tablettH = reihen * feldG + (reihen + 1) * (flach ? 4 : 8);
      const tablettY = h - tablettH - (flach ? 4 : 10);
      const obenT = flach ? 46 : karteY + karteH + 6;
      const hoeheT = Math.min(tablettY - obenT - (flach ? 0 : 8), (hb * (flach ? 0.7 : 1.0)) * (FH / FW), h * 0.56);
      const breiteT = hoeheT * (FW / FH);
      const fussT = flach ? tablettY + 4 : Math.min(tablettY - 14, obenT + hoeheT + (tablettY - obenT - hoeheT) * 0.62);
      const mitteT = flach ? hb - breiteT / 2 - 2 : hb / 2;
      M = { b, h, hb, flach, eng, karteH, karteB, karteX, karteY, reihen, feldG, tablettH, tablettY, breiteT, hoeheT, fussT, mitteT };
      return M;
    }
    const links = (p) => ich[p].halb * masse().hb;

    // --- Wo das Einhorn steht ----------------------------------------------------------
    // Gibt { x, y, m, spiegel }: Feldpunkt (0,0) liegt bei x, y, m Punkte je
    // Feldpunkt.
    function stand(p, w) {
      const m = masse();
      if (riese) {
        const vorne = (ctx.sitz === "b") !== (w.r % 2 === 1);
        const k = (m.breiteT * (m.flach ? 1 : 0.96)) / 450;
        const sp = w.r % 2 === 1;
        // vorne: der Kopf rechts aussen; hinten: der Schweif links aussen
        const x = vorne ? m.b - 446 * k - (m.flach ? 2 : 10) : m.flach ? 2 : 8;
        return { x, y: m.fussT - 412 * k, m: k, sp, vorne };
      }
      const k = m.breiteT / 450;
      let x = links(p) + m.mitteT - 225 * k;
      let y = m.fussT - 412 * k;
      const i = tierIdx(p, w.r);
      const t = w.ti[i];
      if (t && t.a === 1 && !t.v && w.ph === 0 && w.st[p].s !== FERTIG) {
        // Ponybabys halten nicht still.
        const zeit = (w.t || 0) / 1000 + i * 1.7;
        x += Math.sin(zeit * 0.9) * m.hb * 0.1;
        y -= Math.abs(Math.sin(zeit * 2.6)) * 20 * (Math.sin(zeit * 0.9 + 1) > -0.2 ? 1 : 0);
      }
      return { x, y, m: k, sp: false };
    }
    const punkt = (st, [x, y]) => { const px = st.x + x * st.m; return [st.sp ? masse().b - px : px, st.y + y * st.m]; };
    const arbeitAn = (p, w) => L.arbeit(plan, p, w.r);
    const orteVon = (w, p) => { const t = w.ti[tierIdx(p, w.r)]; return ORTE[t.v ? 0 : t.a]; };
    function lupe(p) {
      const m = masse();
      const r = m.flach ? Math.min(m.hb * 0.26, m.h * 0.27) : Math.min(m.hb * 0.36, m.h * 0.2, 190);
      return m.flach ? { x: links(p) + m.hb * 0.34, y: m.tablettY - r - 2, r } : { x: links(p) + m.hb * 0.42, y: Math.min(m.tablettY - r - 6, m.fussT - r * 0.55), r };
    }
    const lupeOrt = (p, x, y) => { const l = lupe(p); return [l.x + x * l.r, l.y + y * l.r]; };
    const NAEGEL = [[-0.45, -0.12], [0.45, -0.12], [-0.36, 0.34], [0.36, 0.34]];
    const STEINE = [[-0.24, 0.2], [0.28, 0.02], [0.04, 0.42], [-0.3, -0.2], [0.24, 0.36]];
    // Wo die Zellen des jetzigen Schrittes sind.
    function zellOrte(w, p) {
      const st = w.st[p];
      const j = arbeitAn(p, w);
      const S = stand(p, w);
      const O = orteVon(w, p);
      if (j === 0) return riese ? st.z.map((_, i) => bauchOrt(p, i, st.z.length)) : O.schlamm.slice(0, st.z.length).map((q) => punkt(S, q));
      if (j === 1) {
        if (st.s === 0) return (riese ? LANG : O).knoten.slice(0, st.z.length).map((q) => punkt(S, q));
        const f = (riese ? LANG : O).faden;
        const n = st.z.length / 3;
        return Array.from({ length: st.z.length }, (_, i) => punkt(S, f[n === 1 ? [1, 4, 7][i] : n === 2 ? [0, 2, 4, 6, 7, 8][i] : i]));
      }
      if (j === 2) {
        if (st.s === 0) return STEINE.slice(0, st.z.length).map(([x, y]) => lupeOrt(p, x, y));
        if (st.s === 1) return NAEGEL.slice(0, st.z.length).map(([x, y]) => lupeOrt(p, x, y));
        return Array.from({ length: st.z.length }, (_, i) => { const a = Math.PI * (0.12 + (i / (st.z.length - 1)) * 0.76); return lupeOrt(p, Math.cos(a) * 0.66, Math.sin(a) * 0.62); });
      }
      return O.horn.slice(0, st.z.length || 4).map((q) => punkt(S, q));
    }
    // Der lange Bauch: drei Reihen Schlamm über die halbe Scheibe.
    function bauchOrt(p, i, n) {
      const m = masse();
      const S = stand(p, welt || { r: 0, ph: 0, st: [], ti: [] });
      const spalten = Math.ceil(n / 3);
      const x = links(p) + m.hb * (0.12 + ((Math.floor(i / 3) + 0.5 + ((i % 3) - 1) * 0.22) / spalten) * 0.76);
      return [x, S.y + (235 + (i % 3) * 40) * S.m];
    }
    function radius(w, p) {
      const j = arbeitAn(p, w);
      const k = stand(p, w).m;
      if (j === 0) return Math.max(40, 44 * k);
      if (j === 1) return Math.max(36, 36 * k);
      if (j === 2) return lupe(p).r * 0.3;
      return Math.max(38, 26 * k);
    }
    function schmuckOrte(w, p) { const S = stand(p, w); return (riese ? LANG.schmuck : orteVon(w, p).schmuck).map((q) => punkt(S, q)); }
    const nasenOrt = (w, p) => punkt(stand(p, w), orteVon(w, p).nase);

    // --- Das Tablett unten ----------------------------------------------------------------
    // Es gehört q: sonst dem eigenen Platz, in der verkehrten Welt der Nachbarin.
    function tablett(w, p) {
      const m = masse();
      const q = L.fuerWen(plan, p);
      const j = arbeitAn(q, w);
      const wahl = plan.laden[w.r][q];
      const n = wahl.length;
      const spalten = m.reihen === 2 && n > 4 ? 3 : m.reihen === 2 ? 2 : n;
      const reihen = Math.ceil(n / spalten);
      const luft = m.flach ? 4 : 8;
      const breit = spalten * m.feldG + (spalten + 1) * luft;
      const x0 = links(p) + (m.hb - breit) / 2;
      const hoch = reihen * m.feldG + (reihen + 1) * luft;
      const y0 = m.h - hoch - (m.flach ? 4 : 10);
      return {
        q, j, wahl, x: x0, y: y0, b: breit, h: hoch, g: m.feldG,
        felder: wahl.map((c, i) => ({ c, x: x0 + luft + (i % spalten) * (m.feldG + luft) + m.feldG / 2, y: y0 + luft + Math.floor(i / spalten) * (m.feldG + luft) + m.feldG / 2 })),
        offen: w.ph === 0 && L.brauchtWahl(plan, w, q),
        // Ein Tablett ist nur da, wo es bald etwas zu nehmen gibt.
        da: w.ph === 0 && w.st[q].s !== FERTIG && !(j === 0 && w.st[q].s === 2),
      };
    }

    // --- Was dieses Tablet schon weiss ------------------------------------------------------
    function sicht(w) {
      if (ctx.gastgeber) return w;
      const offen = ctx.offen();
      if (!offen.length || w.ph !== 0) return w;
      const c = JSON.parse(JSON.stringify(w));
      offen.forEach((x) => L.ereignis(plan, c, x.platz, x.art, x.daten));
      return c;
    }

    // --- Finger -------------------------------------------------------------------------------
    const klangZeit = {};
    function leise(name, art, opt, abstand = 70) { const j = performance.now(); if (j - (klangZeit[name] || 0) < abstand) return; klangZeit[name] = j; ctx.klang(art, opt); }
    const abstand = (ax, ay, bx, by, px, py) => { const dx = bx - ax; const dy = by - ay; const l = dx * dx + dy * dy; const t = l ? K.klemm(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(ax + dx * t - px, ay + dy * t - py); };

    const finger = W.finger(wirt, {
      ab(f) {
        const p = meine[f.halb];
        const I = ich[p];
        const w = welt;
        f.lx = f.x;
        f.ly = f.y;
        f.modus = "";
        if (!w || !ctx.laeuft()) return;
        I.zuletzt = uhr;
        I.lampe = [f.x, f.y];
        if (plan.leute[p].art !== "kind") return;
        if (w.ph === 3) { werfen(f.x, f.y, p); return; }
        if (w.ph === 4) { f.modus = "seil"; ctx.setze(p, 1); ctx.klang("nimm", { hoehe: 1 + p * 0.1 }); return; }
        if (w.ph !== 0) return;
        const st = w.st[p];
        if (st.k) { f.modus = "wisch"; reiben(f, p, true); return; }
        const m = masse();
        // Die Rufkarte: Arbeitet drüben Robi, ruft man ihm mit einem Tipp zu.
        const q = L.ansager(p);
        const kx = links(p) + m.karteX;
        if (plan.leute[q].art === "computer" && !w.st[q].w && w.st[q].s !== FERTIG && f.x > kx && f.x < kx + m.karteB && f.y > m.karteY && f.y < m.karteY + m.karteH) {
          ctx.ereignis(p, "w");
          ctx.klang("bereit");
          funken.streu({ x: f.x, y: f.y, zahl: 14, form: ["stern", "funke"] });
          I.gerufen = true;
          return;
        }
        const T = tablett(w, p);
        if (T.da && f.y > T.y - 8 && f.x > T.x - 6 && f.x < T.x + T.b + 6) {
          const feld = T.felder.reduce((a, x) => (Math.hypot(x.x - f.x, x.y - f.y) < Math.hypot(a.x - f.x, a.y - f.y) ? x : a));
          if (!T.offen || w.st[T.q].o > 0) { ctx.klang("runter", { laut: 0.5 }); I.knick = uhr; return; }
          ctx.ereignis(p, "g", feld.c);
          ctx.klang("nimm", { hoehe: 0.9 + feld.c * 0.06 });
          if (T.j === 3 && T.q === p) { f.modus = "trag"; f.ding = feld.c; }
          return;
        }
        if (Math.hypot(...minus([f.x, f.y], nasenOrt(w, p))) < Math.max(46, 34 * stand(p, w).m) && st.s !== FERTIG) { f.modus = "nase"; f.seitNase = uhr; I.nase = f; ctx.klang("tipp", { hoehe: 0.7 }); return; }
        if (st.o > 0) return;
        const j = arbeitAn(p, w);
        if (st.s === FERTIG) { f.modus = "politur"; polieren(f, p); return; }
        if (j === 3 && st.s === 1) {
          if (st.g < 0) return;
          f.modus = "trag";
          f.ding = st.g;
          return;
        }
        if (j === 2 && st.s === 1) {
          const l = lupe(p);
          if (Math.hypot(f.x - l.x, f.y - l.y) < l.r * 1.25) haemmern(p);
          return;
        }
        f.modus = "reib";
        reiben(f, p, true);
      },
      zieh(f) {
        const p = meine[f.halb];
        ich[p].zuletzt = uhr;
        ich[p].lampe = [f.x, f.y];
        if (!welt || welt.ph !== 0) return;
        if (f.modus === "reib" || f.modus === "wisch") reiben(f, p, false);
        else if (f.modus === "politur") polieren(f, p);
      },
      auf(f) {
        const p = meine[f.halb];
        if (f.modus === "seil") { ctx.setze(p, finger.alle().some((x) => x !== f && x.modus === "seil" && x.halb === f.halb) ? 1 : 0); return; }
        if (ich[p].nase === f) ich[p].nase = null;
        if (f.modus === "trag" && welt && welt.ph === 0) {
          const orte = schmuckOrte(welt, p);
          let bester = -1;
          let nah = Math.max(74, 62 * stand(p, welt).m);
          orte.forEach(([x, y], i) => { const d = Math.hypot(x - f.x, y - f.y - 10); if (d < nah) { nah = d; bester = i; } });
          if (bester >= 0) ctx.ereignis(p, "d", bester);
        }
      },
    });
    const minus = ([a, b], [c, d]) => [a - c, b - d];

    function reiben(f, p, erste) {
      const w = welt;
      const st = w.st[p];
      const I = ich[p];
      const wisch = f.modus === "wisch";
      if (wisch && !st.k) { f.modus = "reib"; return; }
      if (!wisch && (st.o > 0 || st.s === FERTIG)) return;
      const j = arbeitAn(p, w);
      if (!wisch && ((j === 0 && st.s === 1) || (j === 3 && st.s === 1) || (j === 2 && st.s === 1))) return;
      // Pinsel ohne Farbe: Es braucht zuerst einen Topf.
      if (!wisch && L.brauchtWahl(plan, w, p) && st.g < 0) { if (erste) { I.knick = uhr; ctx.klang("runter", { laut: 0.5 }); } return; }
      const orte = wisch ? spritzerOrte(p) : zellOrte(w, p);
      const rest = wisch ? st.k : st.z;
      const R = wisch ? masse().hb * 0.17 : radius(w, p);
      const weg = Math.hypot(f.x - f.lx, f.y - f.ly);
      const brauch = R * (wisch ? 0.5 : j === 0 && st.s === 2 ? 0.8 : 1);
      const treffer = [];
      let sofort = erste;
      orte.forEach(([x, y], i) => {
        if (!(rest[i] > 0)) return;
        if (abstand(f.lx, f.ly, f.x, f.y, x, y) > R) return;
        const k = `${wisch ? "k" : st.s}${i}`;
        I.reib[k] = (I.reib[k] || 0) + (sofort ? brauch : Math.min(weg, R * 1.6));
        sofort = false;
        if (I.reib[k] >= brauch) { I.reib[k] = 0; treffer.push(i); }
      });
      f.lx = f.x;
      f.ly = f.y;
      if (!treffer.length) return;
      // Welche Strähne gemeint ist, entscheidet die Stelle, die am nächsten liegt.
      if (!wisch && j === 1 && st.s === 1 && treffer.length > 1 && L.halbeStraehne(st) < 0) {
        const weitWeg = (i) => Math.hypot(orte[i][0] - f.x, orte[i][1] - f.y);
        treffer.splice(0, treffer.length, treffer.reduce((a, i) => (weitWeg(i) < weitWeg(a) ? i : a)));
      }
      ctx.ereignis(p, wisch ? "k" : "r", treffer);
      const [x, y] = orte[treffer[0]];
      if (wisch || j === 0) {
        const nass = !wisch && st.s === 2;
        leise(`r${p}`, nass || wisch ? "platsch" : "plopp", { hoehe: 0.8 + Math.random() * 0.8, laut: 0.55 });
        funken.streu({ x, y, zahl: nass ? 5 : 4, form: nass ? "tropfen" : "blase", farben: nass ? ["#9fdcff", "#ffffff", "#c8ecff"] : ["#ffffff", "#e8e2ff", "#d6f1ff"], tempo: 120, gross: nass ? 5 : 8, schwer: nass ? 420 : -60, dauer: 0.7 });
      } else if (j === 1 && st.s === 0) { leise(`r${p}`, "tick", { hoehe: 0.7 + (4 - rest[treffer[0]]) * 0.18 }, 50); funken.streu({ x, y, zahl: 2, form: "stern", farben: ["#cdb595", "#7fbb55"], tempo: 90, gross: 5 }); } else if (j === 1 || j === 2 && st.s === 2) { leise(`r${p}`, "plopp", { hoehe: 0.7 + (st.g || 0) * 0.09, laut: 0.6 }); funken.streu({ x, y, zahl: 4, form: "kreis", farben: [FARBE[st.g] || "#fff", "#ffffff"], tempo: 110, gross: 5 }); } else if (j === 2) { leise(`r${p}`, "huf", { hoehe: 1.3 }); funken.streu({ x, y, zahl: 3, form: "kreis", farben: ["#9a93a0", "#c9c2b4"], tempo: 130, gross: 4 }); } else { leise(`r${p}`, "stern", { hoehe: 0.8 + treffer[0] * 0.12, laut: 0.5 }); funken.streu({ x, y, zahl: 4, tempo: 110, gross: 6 }); }
    }
    function polieren(f, p) {
      const w = welt;
      const st = w.st[p];
      if (st.s !== FERTIG || w.ph !== 0) return;
      const [x, y] = polierOrt(w, p);
      if (abstand(f.lx, f.ly, f.x, f.y, x, y) < Math.max(52, 40 * stand(p, w).m) && uhr - ich[p].poliert > 0.35) {
        ich[p].poliert = uhr;
        ctx.ereignis(p, "p");
        ctx.klang("stern", { hoehe: 0.75 + (st.p % 8) * 0.11 });
        funken.streu({ x, y, zahl: 16, form: ["funke", "stern"], tempo: 210, gross: 9 });
        if (st.p % 4 === 3) { ich[p].huepf = uhr; ctx.klang("kicher"); }
      }
      f.lx = f.x;
      f.ly = f.y;
    }
    function polierOrt(w, p) {
      const n = w.st[p].p + p * 17 + w.r * 5;
      const S = stand(p, w);
      if (riese) return [links(p) + masse().hb * (0.2 + pseudo(n) * 0.6), S.y + (225 + pseudo(n + 50) * 100) * S.m];
      const O = orteVon(w, p);
      return punkt(S, O.schlamm[Math.floor(pseudo(n) * O.schlamm.length)]);
    }
    const TAKT_S = 0.9;
    const nagelPhase = (I) => ((uhr - I.schrittAb) % TAKT_S) / TAKT_S;
    function haemmern(p) {
      const I = ich[p];
      if (uhr - I.hammer < 0.2) return;
      I.hammer = uhr;
      const st = welt.st[p];
      const i = st.z.findIndex((x) => x > 0);
      if (i < 0) return;
      const gut = Math.abs(nagelPhase(I) - 0.8) < (plan.leute[p].stufe ? 0.15 : 0.2);
      ctx.ereignis(p, "n", gut ? 1 : 0);
      const [x, y] = zellOrte(welt, p)[i];
      ctx.klang("klick", { hoehe: gut ? 1.5 : 0.8, laut: 2 });
      ctx.klang(gut ? "glocke" : "huf", { hoehe: gut ? 1.4 : 1, laut: gut ? 0.45 : 1 });
      funken.streu({ x, y, zahl: gut ? 16 : 4, tempo: gut ? 230 : 100, form: gut ? ["funke", "stern"] : "kreis", farben: gut ? ["#ffe27a", "#fff", "#ffb347"] : ["#c9b9a4"], gross: gut ? 8 : 4 });
    }
    const wuerfe = [];
    function werfen(x, y, p) {
      const O = [["blume", "herz", "stern", "falter"][p]];
      if (wuerfe.length < 40) wuerfe.push({ name: O[0], x, y: masse().h + 10, zx: x + (Math.random() - 0.5) * 60, zy: Math.min(y, masse().h * 0.62), t: 0, dreh: (Math.random() - 0.5) * 8 });
      funken.streu({ x, y, zahl: 8, form: ["herz", "stern"], farben: [W.FARBEN[plan.leute[p].farbe].farbe, "#fff", "#ffe27a"] });
      ctx.klang("huepf", { hoehe: 1 + Math.random() * 0.6, laut: 0.5 });
    }

    // --- Was ist neu seit dem letzten Bild? -----------------------------------------------------
    const gesagt = {};
    function merken(w) {
      if (w.ph === 0 && w.k < 13 && !gesagt.kerze) { gesagt.kerze = true; ctx.sprich("kerze"); }
      for (const p of meine) {
        const I = ich[p];
        const st = w.st[p];
        const v = I.vorher;
        const S = stand(p, w);
        const [mx, my] = riese ? [links(p) + masse().hb / 2, S.y + 270 * S.m] : punkt(S, orteVon(w, p).mitte);
        if (v && v.r === w.r && w.ph === 0) {
          if (v.s !== st.s) {
            I.schrittAb = uhr;
            I.reib = {};
            if (st.s === FERTIG) { I.huepf = uhr; ctx.klang("fertig"); funken.streu({ x: mx, y: my, zahl: 40, form: ["stern", "herz", "funke"], tempo: 330, breit: 160, gross: 10, dauer: 1.2 }); } else if (st.s > v.s) { ctx.klang("richtig"); funken.streu({ x: mx, y: my, zahl: 18, tempo: 240, breit: 180 }); I.huepf = uhr - 0.12; }
          }
          if (st.o > 0 && v.o <= 0) {
            I.schuettel = uhr;
            I.falschFarbe = v.g >= 0 ? v.g : -1;
            ctx.klang("boing");
            const c = arbeitAn(p, w) === 3 ? ["#c9b9d9", "#fff"] : [FARBE[Math.max(0, v.g)], "#ffffff"];
            funken.streu({ x: mx, y: my - 40, zahl: 34, form: ["tropfen", "kreis"], farben: c, tempo: 380, gross: 8, schwer: 520 });
          }
          if (st.e.filter((x) => x !== null).length > v.e) { ctx.klang("glitzer"); }
          if (st.k && !v.k) { I.spritzer = uhr; ctx.klang("wusch", { laut: 2 }); ctx.klang("platsch", { laut: 1.6 }); ctx.klang("plumps"); I.schuettel = uhr; }
          if (!st.k && v.k) ctx.klang("richtig");
          if (v.n > 0 && st.n <= 0 && !st.k) { I.kicher = uhr; ctx.klang("kicher"); const [nx, ny] = nasenOrt(w, p); funken.streu({ x: nx, y: ny, zahl: 20, form: "herz", farben: ["#ff7eb0", "#ffd3e5"] }); }
          // Drüben kitzelt es: Das sieht nur, wer hier sitzt.
          const n = w.st[L.ansager(p)].n;
          if (n > 0 && !(v.kitzel > 0)) { ctx.klang("piep"); if (!gesagt.nase) { gesagt.nase = true; ctx.sprich("nase", { hier: true }); } }
        }
        if (!v || v.r !== w.r) { I.schrittAb = uhr; I.reib = {}; I.zuletzt = uhr; I.gerufen = false; }
        I.vorher = { r: w.r, s: st.s, o: st.o, g: st.g, k: Boolean(st.k), n: st.n, e: st.e.filter((x) => x !== null).length, kitzel: w.st[L.ansager(p)].n };
      }
    }

    // ===========================================================================================
    // Malen
    // ===========================================================================================
    const PI2 = Math.PI * 2;
    function tafel(g, x, y, b, h, r, fuell, rand, dick = 4) {
      g.fillStyle = "rgba(40, 20, 50, 0.28)";
      W.rund(g, x + 1, y + 5, b, h, r); g.fill();
      g.fillStyle = rand;
      W.rund(g, x, y, b, h, r); g.fill();
      g.fillStyle = fuell;
      W.rund(g, x + dick, y + dick, b - 2 * dick, h - 2 * dick, Math.max(2, r - dick)); g.fill();
    }
    function text(g, t, x, y, gross, farbe = DUNKEL, dick = 800, richtung = "center") {
      g.font = `${dick} ${gross}px "Baloo 2", system-ui, sans-serif`;
      g.textAlign = richtung;
      g.textBaseline = "middle";
      g.fillStyle = farbe;
      g.fillText(t, x, y);
    }

    function grundMalen() {
      const m = masse();
      const c = W.leinwand(m.b * s.dpr, m.h * s.dpr);
      const g = c.getContext("2d");
      const b = da[`raum-${ctx.sitz}`];
      if (!b) { g.fillStyle = "#d9cbb8"; g.fillRect(0, 0, c.width, c.height); return c; }
      const bw = b.naturalWidth;
      const bh = b.naturalHeight;
      const teil = (sx, sw, x, w2) => { const k = Math.max(w2 / sw, c.height / bh); const q = w2 / k; const hh = c.height / k; g.drawImage(b, sx + (sw - q) / 2, (bh - hh) * 0.72, q, hh, x, 0, w2, c.height); };
      if (riese) teil(0, bw, 0, c.width);
      else {
        teil(0, bw * 0.485, 0, c.width / 2);
        teil(bw * 0.515, bw * 0.485, c.width / 2, c.width / 2);
      }
      // Damit die Figuren davor klar stehen: der Raum ein wenig heller.
      g.fillStyle = plan.nacht ? "rgba(30, 24, 80, 0.35)" : "rgba(255, 250, 240, 0.2)";
      g.fillRect(0, 0, c.width, c.height);
      if (!riese) {
        const q = 5 * s.dpr;
        g.fillStyle = "#5d3a2a"; g.fillRect(c.width / 2 - q, 0, q * 2, c.height);
        g.fillStyle = "#a9744a"; g.fillRect(c.width / 2 - q * 0.55, 0, q * 1.1, c.height);
      }
      return c;
    }

    // Das Einhorn einer Station mit allem, was gerade darauf klebt.
    function tierMalen(g, w, p, S, { st = null, j = -1, i = tierIdx(p, w.r), I = null, dx = 0, hoch = 0, dreht = 1 } = {}) {
      const t = w.ti[i];
      const O = ORTE[t.v ? 0 : t.a];
      const jetzt = uhr;
      let kipp = 0;
      let quetsch = Math.sin(jetzt * 2.3 + i * 1.4) * 0.008;
      let auf = hoch;
      if (I) {
        const h = jetzt - I.huepf;
        if (h < 0.55) { auf += Math.sin((h / 0.55) * Math.PI) * 44; quetsch += Math.sin((h / 0.55) * PI2) * -0.05; }
        const c = jetzt - I.schuettel;
        if (c < 0.9) kipp += Math.sin(c * 34) * 0.05 * (1 - c / 0.9);
        const l = jetzt - I.kicher;
        if (l < 0.7) { quetsch += Math.sin(l * 40) * 0.02; }
        if (I.nase && jetzt - I.nase.seitNase > 0.1) quetsch += 0.012;
        // Wird gerieben, wippt es mit.
        if (finger.alle().some((f) => f.halb === I.halb && f.modus === "reib" && jetzt - I.zuletzt < 0.12)) kipp += Math.sin(jetzt * 17) * 0.007;
      }
      const geist = plan.geist.includes(i);
      g.save();
      if (S.sp) { g.translate(masse().b, 0); g.scale(-1, 1); }
      g.translate(S.x + dx, S.y);
      g.scale(S.m, S.m);
      // Schatten
      g.fillStyle = "rgba(50, 28, 60, 0.2)";
      g.beginPath(); g.ellipse(225, 404, 150 * (1 - auf / 260), 15 * (1 - auf / 260), 0, 0, PI2); g.fill();
      g.translate(225, 412 - auf / S.m);
      if (geist) { g.translate(0, -10 - Math.sin(jetzt * 1.6) * 7); g.globalAlpha = 0.62 + Math.sin(jetzt * 2.1) * 0.12; }
      g.rotate(kipp);
      g.scale((1 - quetsch * 0.7) * (Math.abs(dreht) < 0.08 ? 0.08 : dreht), 1 + quetsch);
      g.translate(-225, -412);
      const was = {};
      if (st && st.z.length) {
        const teil = (a, b, n) => 1 - st.z.slice(a, b).reduce((q, x) => q + x, 0) / (n * (b - a));
        if (j === 0 && st.s === 2) { was.fellFarbe = st.e[0]; was.fell = teil(0, st.z.length, 2); }
        if (j === 1 && st.s === 1) { was.haar = [1, 1, 1]; const n = st.z.length / 3; L.straehnen(n).forEach((zonen, k) => zonen.forEach((zo) => { was.haar[zo] = 0.4 + 0.6 * teil(k * 3, k * 3 + 3, 2); })); }
      }
      koerperMalen(g, t, was);
      auflage(g, t, O, i, st, j);
      schmuckMalen(g, t, null);
      g.restore();
      return t;
    }
    // Schlamm, Schaum, Knoten und mattes Horn – in Feldpunkten.
    function auflage(g, t, O, i, st, j) {
      if (t.o[0]) {
        const n = st && j === 0 && st.z.length ? st.z.length : 10;
        for (let q = 0; q < n; q += 1) {
          const [x, y] = O.schlamm[q];
          let schlamm = 1;
          let schaum = 0;
          if (st && j === 0) {
            const z = st.z[q];
            if (st.s === 0) { schlamm = z / 3; schaum = 1 - schlamm; } else if (st.s === 1) { schlamm = 0; schaum = 1; } else { schlamm = 0; schaum = z / 2; }
          }
          const dreh = pseudo(q + i * 9) * 1.4 - 0.7;
          if (schlamm > 0) ding(g, q % 2 ? "schlamm2" : "schlamm1", x, y, 84 * (0.72 + 0.28 * schlamm) * (t.v ? 1.25 : 1), { dreh: dreh * 0.5, alpha: 0.35 + 0.62 * schlamm });
          if (schaum > 0) ding(g, "schaum", x, y + Math.sin(uhr * 2 + q) * 1.5, 92 * (0.4 + 0.6 * schaum), { dreh: dreh * 0.4, alpha: 0.96, spiegel: q % 2 === 1, farbe: st.s > 0 && st.e.length ? FELL[st.e[0]] : "" });
        }
      }
      if (t.o[1]) {
        const k = knotenBild();
        const n = st && j === 1 ? st.z.length : 6;
        for (let q = 0; q < n; q += 1) {
          const z = st && j === 1 ? st.z[q] / 4 : 1;
          if (z <= 0) continue;
          const [x, y] = O.knoten[q];
          const r = 58 * (0.5 + 0.5 * z);
          g.drawImage(k, x - r / 2 + (z < 1 ? Math.sin(uhr * 30 + q) * 1.5 : 0), y - r / 2, r, r);
        }
      }
      if (t.o[3]) {
        O.horn.forEach(([x, y], q) => { const z = st && j === 3 ? (st.z[q] || 0) / 6 : 1; if (z > 0) ding(g, q % 2 ? "schlamm1" : "schlamm2", x, y, (40 - q * 6) * (0.6 + 0.4 * z), { dreh: q, alpha: 0.75 * z + 0.2 }); });
      } else if (Math.sin(uhr * 2.2 + i) > 0.86) {
        const [x, y] = O.horn[3];
        g.fillStyle = "#fffbe0"; g.save(); g.translate(x, y); g.rotate(uhr); W.FORMEN.funke(g, 13); g.restore();
      }
    }

    // Der endlose Bauch: eine schmale Spalte, weit gezogen. In vielen Stücken,
    // damit eine Welle hindurchlaufen kann.
    function rumpf(g, kahl, x0, x1, y, k, welle) {
      const q = kahl.width / 450;
      const n = Math.ceil((x1 - x0) / 24);
      const b = (x1 - x0) / n;
      for (let i = 0; i < n; i += 1) {
        const x = x0 + (i + 0.5) * b;
        const rand = Math.min(1, (x - x0) / (90 * k), (x1 - x) / (90 * k));
        g.drawImage(kahl, Math.round(LANG.schnitt * q), 0, 1, 360 * q, x - b / 2 - 0.5, y + Math.sin(x * 0.014 - uhr * 3.4) * welle * rand, b + 1, 360 * k);
      }
    }

    // Das längste Einhorn der Welt.
    function langMalen(g, w, { dx = 0, hoch = 0, halbe = true } = {}) {
      const m = masse();
      const S = stand(meine[0], w);
      const t = w.ti[0];
      const c = LANG.schnitt;
      const was = { band: true };
      const st1 = [0, 1, 2, 3].map((p) => [p, w.st[p], arbeitAn(p, w)]);
      const farbig = st1.find(([, , j]) => j === 1)?.[1];
      if (halbe && farbig && farbig.s === 1) was.haar = [0, 1, 2].map((k) => 0.4 + 0.6 * (1 - farbig.z.slice(k * 3, k * 3 + 3).reduce((a, x) => a + x, 0) / 6));
      const wasch = st1.find(([, , j]) => j === 0)?.[1];
      if (halbe && wasch && wasch.s === 2 && wasch.z.length) { was.fellFarbe = wasch.e[0]; was.fell = 1 - wasch.z.reduce((a, x) => a + x, 0) / (2 * wasch.z.length); }
      g.save();
      if (S.sp) { g.translate(m.b, 0); g.scale(-1, 1); }
      g.translate(dx, S.y - hoch);
      const k = S.m;
      const x0 = S.vorne ? -30 : S.x + c * k;
      const x1 = S.vorne ? S.x + c * k : m.b + 30;
      // Der Schatten: zwei Lagen, damit sein Rand weich ist
      g.fillStyle = "rgba(50, 28, 60, 0.1)";
      for (const d of [0, 5 * k]) { W.rund(g, Math.max(-60, x0 - 40) + d, 396 * k + d, x1 - x0 + 80 - 2 * d, 22 * k - 2 * d, 11 * k); g.fill(); }
      // Die Beine unter dem langen Bauch
      const b = da.einhorn;
      if (b) {
        const abst = 190 * k;
        for (let x = S.vorne ? S.x + 20 * k - abst : S.x + 300 * k; x > -120 * k && x < m.b + 60; x += S.vorne ? -abst : abst) {
          const heb = Math.max(0, Math.sin(uhr * 2.4 + x * 0.02)) * 5 * k;
          g.save();
          g.translate(x, -heb);
          g.beginPath(); g.rect(0, 322 * k, 112 * k, 100 * k); g.clip();
          g.scale(k, k);
          g.translate(-245, 0);
          koerperMalen(g, { ...t, d: [-1, -1, -1, -1], m: [-1, -1, -1] }, was);
          g.restore();
        }
        const stueck = (von, bis, zx) => { g.save(); g.beginPath(); g.rect(zx, -20 * k, (bis - von) * k, 460 * k); g.clip(); g.translate(zx - von * k, 0); g.scale(k, k); koerperMalen(g, t, was); g.restore(); };
        // Der Rumpf: ein schmales Stück Bauch, weit auseinandergezogen
        rumpf(g, tierBild({ ...t, m: [-1, -1, -1] }, was, 1), x0 - 1, x1 + 1, 0, k, ctx.ruhig ? 0 : 3);
        if (S.vorne) stueck(c, 450, S.x + c * k); else stueck(0, c, S.x);
      }
      g.restore();
      // Was darauf klebt, in Bildschirmpunkten – beide Hälften für sich
      if (!halbe) return;
      for (const p of meine) {
        const st = w.st[p];
        const j = arbeitAn(p, w);
        if (w.ph === 2) continue;
        if (j === 0 && t.o[0]) {
          const n = st.s === 1 || !st.z.length ? 10 : st.z.length;
          for (let q = 0; q < n; q += 1) {
            const [x, y] = bauchOrt(p, q, n);
            const z = st.s === 0 ? st.z[q] / 3 : 0;
            const f = st.s === 0 ? 1 - z : st.s === 1 ? 1 : (st.z[q] || 0) / 2;
            if (z > 0) ding(g, q % 2 ? "schlamm2" : "schlamm1", x, y, 100 * k * (0.7 + 0.3 * z), { dreh: pseudo(q) - 0.5, alpha: 0.35 + 0.62 * z });
            if (f > 0) ding(g, "schaum", x, y, 108 * k * (0.4 + 0.6 * f), { farbe: st.s > 0 && st.e.length ? FELL[st.e[0]] : "" });
          }
        }
        if (j === 1 && t.o[1]) st.z.forEach((z, q) => { if (z <= 0 || st.s) return; const [x, y] = punkt(S, LANG.knoten[q]); const r = 62 * k * (0.5 + 0.125 * z); g.drawImage(knotenBild(), x - r / 2, y - r / 2, r, r); });
        if (j === 3) {
          if (t.o[3]) ORTE[0].horn.forEach((o, q) => { const z = (st.z[q] || 0) / 6; if (z > 0) { const [x, y] = punkt(S, o); ding(g, "schlamm1", x, y, (40 - q * 6) * k, { dreh: q, alpha: 0.2 + 0.75 * z }); } });
        }
      }
      if (S.vorne) {
        g.save();
        if (S.sp) { g.translate(m.b, 0); g.scale(-1, 1); }
        g.translate(S.x + dx, S.y - hoch); g.scale(k, k);
        schmuckMalen(g, t, LANG.schmuck);
        g.restore();
      }
    }

    // --- Der Huf unter der Lupe ---------------------------------------------------------------------
    function lupeMalen(g, w, p) {
      const st = w.st[p];
      const I = ich[p];
      const l = lupe(p);
      const S = stand(p, w);
      const auf = feder(Math.min(1, (uhr - I.schrittAb) * (st.s === 0 ? 1.8 : 9)));
      const [hx, hy] = riese ? [links(p) + masse().hb * 0.7, S.y + 395 * S.m] : punkt(S, orteVon(w, p).hufe[2]);
      g.save();
      g.strokeStyle = "rgba(255, 248, 225, 0.85)";
      g.lineWidth = 5;
      g.beginPath(); g.arc(hx, hy, 30 * S.m, 0, PI2); g.stroke();
      g.translate(l.x, l.y);
      g.scale(auf, auf);
      g.fillStyle = "rgba(40, 20, 50, 0.3)"; g.beginPath(); g.arc(3, 8, l.r * 1.06, 0, PI2); g.fill();
      g.fillStyle = DUNKEL; g.beginPath(); g.arc(0, 0, l.r * 1.07, 0, PI2); g.fill();
      g.fillStyle = "#f3bd45"; g.beginPath(); g.arc(0, 0, l.r * 1.045, 0, PI2); g.fill();
      g.fillStyle = "#ffe39a"; g.beginPath(); g.arc(0, 0, l.r * 0.985, 0, PI2); g.fill();
      g.fillStyle = "#fff6e2"; g.beginPath(); g.arc(0, 0, l.r * 0.95, 0, PI2); g.fill();
      // Der Lack: ein farbiger Rand hinter dem Huf wächst mit
      const farbe = st.s === 2 && st.e.length ? st.e[0] : st.s === FERTIG ? w.ti[tierIdx(p, w.r)].h : -1;
      const viel = st.s === 2 && st.z.length ? 1 - st.z.reduce((a, x) => a + x, 0) / (2 * st.z.length) : 1;
      ding(g, "huf", 0, 0, l.r * 1.86);
      if (farbe >= 0) ding(g, "huf", 0, 0, l.r * 1.86, { farbe: FARBE[farbe], alpha: viel });
      if (st.s >= 1) ding(g, "eisen", 0, l.r * 0.1, l.r * 1.42 * (st.s === 1 ? feder(Math.min(1, (uhr - I.schrittAb) * 2.4)) : 1));
      g.restore();
      const orte = zellOrte(w, p);
      if (st.s === 0) st.z.forEach((z, q) => { if (z > 0) { const [x, y] = orte[q]; const wackel = z < 2 ? Math.sin(uhr * 24) * 2 : 0; ding(g, "stein", x + wackel, y, l.r * (0.4 + pseudo(q) * 0.12), { dreh: pseudo(q + 4) * 3 + (2 - z) * 0.5 }); } });
      if (st.s >= 1) {
        const naechster = st.s === 1 ? st.z.findIndex((x) => x > 0) : -1;
        NAEGEL.forEach(([nx, ny], q) => {
          const [x, y] = lupeOrt(p, nx, ny);
          const z = (st.s === 1 && st.z[q]) || 0;
          const r = l.r * 0.075;
          g.fillStyle = "rgba(60, 35, 20, 0.4)"; g.beginPath(); g.ellipse(x + z * 3, y + z * 5 + 2, r, r * 0.8, 0, 0, PI2); g.fill();
          g.fillStyle = DUNKEL; g.beginPath(); g.arc(x, y - z * 5, r * 1.25, 0, PI2); g.fill();
          g.fillStyle = z ? "#d5dbe6" : "#fff3b8"; g.beginPath(); g.arc(x, y - z * 5, r, 0, PI2); g.fill();
          if (q === naechster) {
            const f = nagelPhase(I);
            const weit = Math.max(0, 1 - f / 0.8);
            const nah = Math.abs(f - 0.8) < 0.17;
            g.strokeStyle = nah ? "#33c26b" : "#ffffff";
            g.lineWidth = nah ? 8 : 5;
            g.beginPath(); g.arc(x, y - z * 5, r * 1.9 + weit * l.r * 0.42, 0, PI2); g.stroke();
          }
        });
        if (st.s === 1 && naechster >= 0) {
          const [x, y] = orte[naechster];
          const h = uhr - I.hammer;
          const f = nagelPhase(I);
          const winkel = h < 0.22 ? 0.75 - Math.sin((h / 0.22) * Math.PI) * 1.0 : 0.75 + Math.sin(f * Math.PI) * 0.12;
          g.save(); g.translate(x + l.r * 0.62, y + l.r * 0.3); g.rotate(winkel - 0.6); ding(g, "hammer", -l.r * 0.32, -l.r * 0.3, l.r * 0.86, { spiegel: true }); g.restore();
        }
      }
      if (st.s === 2 && st.g >= 0) hinPunkte(g, orte, st.z, FARBE[st.g]);
    }
    function hinPunkte(g, orte, z, farbe) {
      const a = 0.55 + Math.sin(uhr * 6) * 0.35;
      orte.forEach(([x, y], i) => { if (!(z[i] > 0)) return; g.globalAlpha = a; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 11, 0, PI2); g.fill(); g.fillStyle = farbe; g.beginPath(); g.arc(x, y, 7, 0, PI2); g.fill(); g.globalAlpha = 1; });
    }

    // --- Der Wunsch: gemalt, ohne Worte -------------------------------------------------------------
    // Füllt den Kasten x, y, b, h mit dem, was sich das Einhorn an Platz q
    // wünscht.
    function wunschMalen(g, w, q, x, y, b, h) {
      const wu = L.wunschVon(plan, w, q);
      const j = wu.job;
      const cy = y + h / 2;
      if (wu.frei) {
        const n = 5;
        ["#ff5c9e", "#ff9430", "#ffd62e", "#58c948", "#3f9dff"].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = h * 0.06; g.beginPath(); g.arc(x + b / 2, y + h * 0.78, h * (0.62 - i * 0.06), Math.PI, 0); g.stroke(); });
        text(g, "?", x + b / 2, y + h * 0.66, h * 0.52, DUNKEL, 900);
        for (let i = 0; i < n; i += 1) { g.save(); g.translate(x + b * (0.14 + i * 0.18), y + h * (0.24 + 0.1 * Math.sin(uhr * 3 + i * 2))); g.fillStyle = "#ffc93c"; W.FORMEN.stern(g, h * 0.07); g.restore(); }
        return;
      }
      if (j === 0) {
        const c = wu.teile[0];
        const g1 = Math.min(h * 0.98, b * 0.52);
        ding(g, "flasche", x + b * 0.32, cy, g1, { farbe: FARBE[c] });
        ding(g, "schaum", x + b * 0.7, cy + h * 0.06, Math.min(h * 0.78, b * 0.46), { farbe: FELL[c] });
        return;
      }
      if (j === 2) {
        const c = wu.teile[0];
        const g1 = Math.min(h * 0.94, b * 0.52);
        ding(g, "huf", x + b * 0.3, cy, g1, { farbe: FARBE[c] });
        ding(g, "eisen", x + b * 0.3, cy + 2, g1 * 0.72);
        ding(g, "topf", x + b * 0.74, cy, Math.min(h * 0.66, b * 0.4), { farbe: FARBE[c] });
        return;
      }
      // Ein kleines Einhorn, so wie es werden soll
      const t = w.ti[tierIdx(q, w.r)];
      const art = t.v ? 0 : t.a;
      const m = Math.min(h / 400, (b * 0.6) / 450);
      const zeig = { a: art, v: 0, f: -1, m: [-1, -1, -1], h: -1, d: [-1, -1, -1, -1], o: [0, 0, 0, 0] };
      const n = wu.teile.length;
      if (j === 1) L.straehnen(n).forEach((zonen, i) => zonen.forEach((zo) => { zeig.m[zo] = wu.teile[i]; }));
      else wu.teile.forEach(([ort, d]) => { zeig.d[ort] = d; });
      g.save();
      g.translate(x + (j === 1 ? 0 : b * 0.06), cy - 205 * m);
      g.scale(m, m);
      if (j === 3) g.globalAlpha = 0.72;
      koerperMalen(g, zeig, { band: riese });
      g.globalAlpha = 1;
      if (j === 3) schmuckMalen(g, zeig, riese ? LANG.schmuck : null, 1.45);
      g.restore();
      // Daneben gross, der Reihe nach: das liest sich leicht vor.
      const rechts = x + 450 * m + (j === 1 ? 0 : b * 0.06);
      const platz = x + b - rechts;
      const gr = Math.min(platz * 0.98, (h * 1.02) / n);
      const st = w.st[q];
      wu.teile.forEach((c, i) => {
        const yy = y + (h * (i + 0.5)) / n;
        const xx = rechts + platz / 2;
        if (j === 1) ding(g, "topf", xx, yy, gr, { farbe: FARBE[c] }); else ding(g, SCHMUCK[c[1]], xx, yy, gr * 0.94);
        const fertig = j === 1 ? st.e[i] !== undefined && st.e[i] !== null : w.ti[tierIdx(q, w.r)].d[c[0]] === c[1];
        if (fertig) haken(g, xx + gr * 0.3, yy + gr * 0.2, gr * 0.2);
      });
    }
    function haken(g, x, y, r) {
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r * 1.2, 0, PI2); g.fill();
      g.fillStyle = "#33b864"; g.beginPath(); g.arc(x, y, r, 0, PI2); g.fill();
      g.strokeStyle = "#fff"; g.lineWidth = r * 0.34; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(x - r * 0.45, y + r * 0.02); g.lineTo(x - r * 0.1, y + r * 0.4); g.lineTo(x + r * 0.5, y - r * 0.38); g.stroke();
    }
    function niesWarnung(g, w, q, x, y, b, h) {
      const f = w.st[q].n / L.NIES_S;
      const m = h / 230;
      const t = w.ti[tierIdx(q, w.r)];
      const O = ORTE[t.v ? 0 : t.a];
      g.save();
      W.rund(g, x, y, b, h, 14); g.clip();
      g.translate(x + b * 0.4 - O.nase[0] * m + Math.sin(uhr * 40) * 2, y + h * 0.56 - O.nase[1] * m);
      g.scale(m, m);
      koerperMalen(g, { ...t, d: [-1, -1, -1, -1] });
      g.restore();
      const nx = x + b * 0.4;
      const ny = y + h * 0.56;
      g.strokeStyle = "#e8344e"; g.lineWidth = 6;
      g.beginPath(); g.arc(nx, ny, h * 0.25, -Math.PI / 2, -Math.PI / 2 + PI2 * f); g.stroke();
      // Die Feder
      g.save(); g.translate(nx + h * 0.3, ny - h * 0.2); g.rotate(0.7 + Math.sin(uhr * 14) * 0.3);
      g.fillStyle = "#fff"; g.strokeStyle = DUNKEL; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, -h * 0.14, h * 0.07, h * 0.19, 0, 0, PI2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, h * 0.12); g.lineTo(0, -h * 0.26); g.stroke();
      g.restore();
      text(g, "Nase!", x + b * 0.78, y + h * 0.5, Math.min(h * 0.27, b * 0.13), "#c8213c", 900);
    }

    // Die Rufkarte oben: der Wunsch von drüben.
    function karteMalen(g, w, p) {
      const m = masse();
      const q = L.ansager(p);
      const L0 = links(p);
      const F = W.FARBEN[plan.leute[q].farbe];
      const st = w.st[q];
      const niest = st.n > 0;
      const wack = niest && !ctx.ruhig ? Math.sin(uhr * 38) * 3 : 0;
      const auf = w.ph === 0 ? feder(Math.min(1, w.u * 2.2)) : 1 - weich(w.u * 2);
      if (w.ph !== 0 && auf <= 0) return;
      const x = L0 + m.karteX + wack;
      const y = m.karteY - (1 - auf) * (m.karteH + 70);
      // An zwei Schnüren
      g.strokeStyle = "#7a4c33"; g.lineWidth = 3;
      if (!m.flach) [0.16, 0.84].forEach((f) => { g.beginPath(); g.moveTo(x + m.karteB * f, -4); g.lineTo(x + m.karteB * f, y + 6); g.stroke(); });
      tafel(g, x, y, m.karteB, m.karteH, 20, niest ? "#fff0a8" : "#fffaf0", F.farbe, 5);
      // Wem es zu sagen ist: das Tier von drüben
      const tg = Math.min(m.karteH * 0.92, m.karteB * 0.34);
      const kx = x + tg * 0.5 + 4;
      g.fillStyle = F.hell;
      W.rund(g, x + 5, y + 5, tg, m.karteH - 10, 15); g.fill();
      const huepf = st.s !== FERTIG ? Math.abs(Math.sin(uhr * 3 + p)) * 3 : 0;
      W.figurMalen(g, plan.leute[q].tier, plan.leute[q].farbe, kx, y + m.karteH - 8 - huepf, tg * 0.94);
      const ix = x + tg + 12;
      const ib = m.karteB - tg - 20;
      const iy = y + 8;
      const ih = m.karteH - 16;
      if (niest) niesWarnung(g, w, q, ix, iy, ib, ih);
      else if (st.s === FERTIG) { haken(g, ix + ib / 2, iy + ih / 2, ih * 0.3); } else {
        wunschMalen(g, w, q, ix, iy, ib, ih);
        const robi = plan.leute[q].art === "computer" && plan.leute[p].art === "kind";
        if (robi) {
          const xx = x + m.karteB - 12;
          const yy = y + m.karteH - 10;
          if (st.w) haken(g, xx, yy, 15);
          else { const k = (1 + Math.sin(uhr * 7) * 0.1) * (m.flach ? 0.62 : 1); g.fillStyle = "#fff"; g.beginPath(); g.arc(xx, yy, 25 * k, 0, PI2); g.fill(); g.strokeStyle = F.farbe; g.lineWidth = 3; g.stroke(); ding(g, "sprachrohr", xx, yy, 42 * k, { spiegel: true }); }
        } else if (!m.flach) ding(g, "sprachrohr", x + tg + 2, y + m.karteH - 4, 40 + Math.sin(uhr * 5 + p) * 3, { dreh: -0.2 });
      }
    }

    // Am eigenen Einhorn: ein Fragezeichen – wer es weiss, steht daneben.
    // Sitzt drüben Robi, ruft er es selber herüber.
    function frageMalen(g, w, p) {
      const st = w.st[p];
      if (w.ph !== 0 || st.s === FERTIG) return;
      const q = L.ansager(p);
      const m = masse();
      const robi = plan.leute[q].art === "computer";
      const braucht = L.brauchtWahl(plan, w, p);
      const niest = robi && st.n > 0 && st.n < L.NIES_S - 0.7;
      const S = stand(p, w);
      const L0 = links(p);
      if (robi && (niest || w.u > 2.2)) {
        const b = m.flach ? 128 : Math.min(m.hb * 0.46, 220);
        const h = m.flach ? 62 : b * 0.5;
        const x = m.flach ? L0 + 6 : L0 + 10;
        const y = m.flach ? m.karteY + m.karteH + 6 : m.karteY + m.karteH + 12;
        tafel(g, x, y, b, h, 18, niest ? "#fff0a8" : "#ffffff", "#b98a5a", 4);
        W.figurMalen(g, K.ROBI, -1, x + h * 0.42, y + h - 5, h * 0.86);
        if (niest) niesWarnung(g, w, p, x + h * 0.8, y + 6, b - h * 0.86, h - 12); else wunschMalen(g, w, p, x + h * 0.86, y + 7, b - h * 0.95, h - 14);
        return;
      }
      if (!braucht || st.g >= 0 || robi) return;
      const [kx, ky] = riese ? [L0 + m.hb * 0.5, S.y + 120 * S.m] : punkt(S, [150, 105]);
      const r = m.flach ? 32 : K.klemm(m.hb * 0.1, 40, 62);
      const y = ky + Math.sin(uhr * 2.4) * 4;
      g.fillStyle = "rgba(40,20,50,0.18)"; g.beginPath(); g.ellipse(kx + 2, y + 5, r * 1.5, r * 0.95, 0, 0, PI2); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(kx, y, r * 1.5, r * 0.95, 0, 0, PI2); g.fill();
      [[1.4, 0.95, 0.2], [1.75, 1.35, 0.12]].forEach(([a, b2, c]) => { g.beginPath(); g.arc(kx + r * a, y + r * b2, r * c, 0, PI2); g.fill(); });
      W.figurMalen(g, plan.leute[q].tier, plan.leute[q].farbe, kx - r * 0.55, y + r * 0.68, r * 1.45);
      text(g, "?", kx + r * 0.7, y + 2, r * 1.25, W.FARBEN[plan.leute[q].farbe].tief, 900);
    }

    function tablettMalen(g, w, p) {
      const T = tablett(w, p);
      const eigen = w.st[p];
      // Die Nachbarin hat herübergereicht: Das Schmuckstück liegt bereit.
      if (T.q !== p && arbeitAn(p, w) === 3 && eigen.s === 1 && eigen.g >= 0 && !finger.alle().some((f) => f.modus === "trag" && meine[f.halb] === p)) ding(g, SCHMUCK[eigen.g], links(p) + masse().hb / 2, T.y - 46 + Math.sin(uhr * 4) * 6, masse().flach ? 80 : 124);
      if (!T.da) return;
      const I = ich[p];
      const fremd = T.q !== p;
      const F = W.FARBEN[plan.leute[T.q].farbe];
      const st = w.st[T.q];
      const auf = weich((w.u - 0.15) * 2.5);
      const nein = uhr - I.knick < 0.4 && !ctx.ruhig ? Math.sin((uhr - I.knick) * 40) * 5 : 0;
      g.save();
      g.translate(nein, (1 - auf) * (T.h + 30));
      tafel(g, T.x - 4, T.y - 4, T.b + 8, T.h + 8, 22, fremd ? F.hell : "#f6e3c3", fremd ? F.farbe : "#8b5a38", 5);
      if (fremd) W.figurMalen(g, plan.leute[T.q].tier, plan.leute[T.q].farbe, T.x + T.b - 4, T.y + 14 - Math.abs(Math.sin(uhr * 3)) * (T.offen ? 6 : 0), masse().flach ? 46 : 74);
      T.felder.forEach((f, i) => {
        const gewaehlt = st.g === f.c;
        const lebt = T.offen && st.g < 0 && st.o <= 0;
        const wipp = lebt ? Math.sin(uhr * 4 + i * 0.9) * 3 : 0;
        const gr = T.g * (gewaehlt ? 1.08 : 0.94);
        if (!gewaehlt) { g.fillStyle = "rgba(90, 55, 40, 0.16)"; g.beginPath(); g.ellipse(f.x, f.y + T.g * 0.38, T.g * 0.34, T.g * 0.08, 0, 0, PI2); g.fill(); } else { g.fillStyle = "#fff"; g.beginPath(); g.arc(f.x, f.y, T.g * 0.5, 0, PI2); g.fill(); }
        const alpha = T.offen ? 1 : 0.5;
        const trag = finger.alle().some((x) => x.modus === "trag" && x.ding === f.c && meine[x.halb] === p);
        if (trag) return;
        if (T.j === 3) ding(g, SCHMUCK[f.c], f.x, f.y + wipp, gr * 0.96, { alpha });
        else ding(g, T.j === 0 ? "flasche" : "topf", f.x, f.y + wipp, gr, { farbe: FARBE[f.c], alpha });
      });
      g.restore();
    }

    // Was der Finger gerade in der Hand hat.
    function werkzeugMalen(g, w, p) {
      const st = w.st[p];
      const j = arbeitAn(p, w);
      const I = ich[p];
      if (w.ph !== 0) return;
      const k = masse().flach ? 0.7 : 1;
      const zeig = (x, y, alpha = 1, trag = null) => {
        if (st.k) { ding(g, "tuch", x, y - 14, 110 * k, { alpha }); return; }
        if (st.s === FERTIG) { ding(g, "tuch", x, y - 16, 104 * k, { alpha }); return; }
        if (trag !== null) { ding(g, SCHMUCK[trag], x, y - 26, 118 * k, { alpha, dreh: Math.sin(uhr * 7) * 0.08 }); return; }
        if (j === 0) { if (st.s === 0) ding(g, "schwamm", x, y - 12, 104 * k, { alpha, dreh: Math.sin(uhr * 16) * 0.08 }); else if (st.s === 2) { ding(g, "brause", x, y - 78 * k, 124 * k, { alpha }); strahl(g, x - 4, y - 40 * k, alpha); } } else if (j === 1) { if (st.s === 0) ding(g, "kamm", x + 26 * k, y - 26 * k, 124 * k, { alpha, dreh: Math.sin(uhr * 14) * 0.06 + 0.3 }); else if (st.g >= 0) ding(g, "pinsel", x + 38 * k, y - 38 * k, 124 * k, { alpha, farbe: FARBE[st.g] }); } else if (j === 2) { if (st.s === 2 && st.g >= 0) ding(g, "pinsel", x + 38 * k, y - 38 * k, 124 * k, { alpha, farbe: FARBE[st.g] }); } else if (st.s === 0) ding(g, "tuch", x, y - 12, 92 * k, { alpha });
      };
      const F = finger.alle().filter((f) => meine[f.halb] === p && f.modus && f.modus !== "seil" && f.modus !== "nase");
      F.forEach((f) => zeig(f.x, f.y, 1, f.modus === "trag" ? f.ding : null));
      if (F.length) { I.hinweis = uhr; return; }
      // Die Geisterhand: Wer nicht weiterweiss, sieht, was zu tun ist.
      const warten = I.gezeigt[`${j}${st.s}`] ? 5 : 1.4;
      if (uhr - Math.max(I.zuletzt, I.schrittAb) < warten || st.o > 0) return;
      const takt = (uhr % 2.4) / 2.4;
      const a = Math.min(1, Math.sin(takt * Math.PI) * 1.6) * 0.8;
      let von = null;
      let nach = null;
      if (st.k) { const o = spritzerOrte(p); const i = st.k.findIndex((x) => x > 0); von = [o[i][0] - 40, o[i][1]]; nach = [o[i][0] + 40, o[i][1]]; } else if (st.s === FERTIG) { const [x, y] = polierOrt(w, p); von = [x - 24, y]; nach = [x + 24, y]; } else if (L.brauchtWahl(plan, w, p) && j === 3 && st.g >= 0) {
        const o = schmuckOrte(w, p); const i = Math.floor(uhr / 2.4) % 4; von = [links(p) + masse().hb / 2, masse().tablettY - 10]; nach = o[i];
        const q = weich(takt * 1.4); zeig(K.misch(von[0], nach[0], q), K.misch(von[1], nach[1], q), a, st.g); hand(g, K.misch(von[0], nach[0], q), K.misch(von[1], nach[1], q), a); return;
      } else if (L.brauchtWahl(plan, w, p) && (j === 0 || j === 3 || st.g < 0)) return; else if (j === 2 && st.s === 1) { const i = st.z.findIndex((x) => x > 0); const [x, y] = zellOrte(w, p)[Math.max(0, i)]; hand(g, x, y + Math.abs(Math.sin(uhr * 3.3)) * 14, 0.9); return; } else {
        const o = zellOrte(w, p); const i = st.z.findIndex((x) => x > 0); if (i < 0 || !o[i]) return;
        von = [o[i][0] - 26, o[i][1] - 6]; nach = [o[i][0] + 26, o[i][1] + 6];
      }
      const q = 0.5 + Math.sin(uhr * 7) * 0.5;
      const x = K.misch(von[0], nach[0], q);
      const y = K.misch(von[1], nach[1], q);
      zeig(x, y, a);
      hand(g, x, y, a);
      if (takt > 0.95) I.gezeigt[`${j}${st.s}`] = true;
    }
    function hand(g, x, y, alpha) {
      g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(-0.25);
      g.fillStyle = "#fff"; g.strokeStyle = DUNKEL; g.lineWidth = 3;
      W.rund(g, -8, -2, 17, 44, 8); g.fill(); g.stroke();
      W.rund(g, -13, 27, 44, 36, 15); g.fill(); g.stroke();
      g.fillRect(-6, 24, 13, 14);
      g.restore();
    }
    function strahl(g, x, y, alpha) {
      g.save(); g.globalAlpha = alpha * 0.75; g.strokeStyle = "#a9e2ff"; g.lineWidth = 3; g.lineCap = "round";
      for (let i = 0; i < 9; i += 1) { const f = (uhr * 3.4 + i * 0.37) % 1; const w2 = (i - 4) * 6; g.beginPath(); g.moveTo(x + w2 + w2 * f * 0.8, y + f * 62); g.lineTo(x + w2 + w2 * f * 0.9, y + f * 62 + 12); g.stroke(); }
      g.restore();
    }

    // Schaum auf der Scheibe (Hatschi!)
    function spritzerOrte(p) { const m = masse(); const L0 = links(p); return [[0.24, 0.36], [0.72, 0.32], [0.46, 0.52], [0.18, 0.66], [0.78, 0.64], [0.5, 0.78]].map(([x, y]) => [L0 + m.hb * x, m.h * y]); }
    function spritzerMalen(g, w, p) {
      const st = w.st[p];
      if (!st.k) return;
      const auf = feder(Math.min(1, (uhr - ich[p].spritzer) * 3));
      g.save();
      g.beginPath(); g.rect(links(p), 0, masse().hb, masse().h); g.clip();
      const gr = Math.min(masse().hb * 0.56, masse().h * 0.4);
      spritzerOrte(p).forEach(([x, y], i) => { if (st.k[i] > 0) { ding(g, "schaum", x, y, gr * auf * (0.9 + pseudo(i) * 0.25), { dreh: pseudo(i + 3) - 0.5, spiegel: i % 2 === 1 }); } });
      g.restore();
    }

    // Die Mitte oben: Glocke, vier Lämpchen, Kerze, Besuche.
    function mitteMalen(g, w) {
      const m = masse();
      const x = m.b / 2;
      const klein = m.flach || m.eng;
      const gg = klein ? 40 : 58;
      const y = klein ? 25 : 34;
      const breit = klein ? 150 : 214;
      tafel(g, x - breit / 2, y - gg * 0.52, breit, gg * 1.04, gg * 0.5, "#fff6e4", "#8b5a38", 4);
      const laeutet = w.ph === 1 ? Math.sin(uhr * 22) * 0.45 : 0;
      [0, 1, 2, 3].forEach((p) => {
        const F = W.FARBEN[plan.leute[p].farbe];
        const an = w.st[p].s === FERTIG && w.ph < 2;
        const lx = x + [-0.38, -0.24, 0.24, 0.38][p] * breit;
        const r = gg * 0.15;
        if (an) { g.globalAlpha = 0.35 + Math.sin(uhr * 6 + p) * 0.12; g.fillStyle = F.farbe; g.beginPath(); g.arc(lx, y, r * 1.75, 0, PI2); g.fill(); g.globalAlpha = 1; }
        g.fillStyle = DUNKEL; g.beginPath(); g.arc(lx, y, r * 1.2, 0, PI2); g.fill();
        g.fillStyle = an ? F.farbe : "#d8c9bd"; g.beginPath(); g.arc(lx, y, r, 0, PI2); g.fill();
        if (an) { g.fillStyle = "rgba(255,255,255,0.75)"; g.beginPath(); g.arc(lx - r * 0.3, y - r * 0.35, r * 0.3, 0, PI2); g.fill(); }
      });
      g.save(); g.translate(x, y - gg * 0.5); g.rotate(laeutet); ding(g, "glocke", 0, gg * 0.62, gg * 1.3); g.restore();
      // Die Kerze brennt herunter.
      if (w.ph === 3) return;
      const f = K.klemm(w.k / plan.kerze, 0, 1);
      const kh = klein ? 62 : 104;
      const ky = klein ? (m.flach ? 48 : 52) : 74;
      const kb = kh * 0.5;
      const b = da.dinge;
      if (!b) return;
      const sx = 3 * 320;
      const sy = 4 * 320;
      const k = kh / 320;
      const xx = x - 160 * k;
      const wachs = 150 * k * (0.12 + 0.88 * f);
      const boden = ky + kh * 0.86;
      const knapp = w.k < 12 && w.ph === 0;
      g.fillStyle = "rgba(255, 214, 110, 0.35)";
      g.beginPath(); g.arc(x, boden - wachs - 34 * k, kb * (0.5 + Math.sin(uhr * (knapp ? 13 : 7)) * 0.05), 0, PI2); g.fill();
      g.drawImage(b, sx, sy + 255, 320, 65, xx, boden - 4 * k, 320 * k, 65 * k);
      g.drawImage(b, sx + 80, sy + 160, 160, 95, x - 80 * k, boden - wachs * 0.6, 160 * k, wachs * 0.6 + 2);
      g.drawImage(b, sx + 80, sy + 96, 160, 64, x - 80 * k, boden - wachs, 160 * k, wachs * 0.4 + 1);
      const fl = 1 + Math.sin(uhr * 11) * 0.05;
      g.drawImage(b, sx + 80, sy, 160, 100, x - 80 * k * fl, boden - wachs - 94 * k * fl, 160 * k * fl, 100 * k * fl);
      // Wie oft es noch weitergeht
      for (let i = 0; i < plan.besuche; i += 1) {
        const px = x + (i - (plan.besuche - 1) / 2) * (klein ? 15 : 21);
        ding(g, "eisen", px, boden + (klein ? 20 : 30), klein ? 15 : 21, { alpha: i < w.r ? 1 : i === w.r ? 0.75 + Math.sin(uhr * 5) * 0.25 : 0.32 });
      }
    }

    // --- Nacht: nur wo der Finger ist, wird es hell ---------------------------------------------------
    function nachtMalen(g, w) {
      const m = masse();
      const hell = K.klemm(m.hb * 0.42, 120, 230);
      if (!nachtBild) {
        nachtBild = W.leinwand(m.hb, m.h);
        const n = nachtBild.getContext("2d");
        n.scale(0.5, 0.5);
        n.fillStyle = "rgba(20, 15, 62, 0.94)";
        n.fillRect(0, 0, m.hb * 2, m.h * 2);
        n.globalCompositeOperation = "destination-out";
        const v = n.createRadialGradient(m.hb, m.h, hell * 0.35, m.hb, m.h, hell);
        v.addColorStop(0, "rgba(0,0,0,1)");
        v.addColorStop(0.7, "rgba(0,0,0,0.85)");
        v.addColorStop(1, "rgba(0,0,0,0)");
        n.fillStyle = v;
        n.beginPath(); n.arc(m.hb, m.h, hell, 0, PI2); n.fill();
      }
      for (const p of meine) {
        const I = ich[p];
        const ziel = I.lampe || [links(p) + m.hb / 2, m.h * 0.5];
        I.licht = I.licht ? [K.misch(I.licht[0], ziel[0], 0.35), K.misch(I.licht[1], ziel[1], 0.35)] : ziel;
        const an = w.ph === 0 ? 1 : w.ph === 1 ? 1 - weich(w.u * 2) : w.ph === 2 ? weich((w.u - 1.3) * 1.4) : 0;
        if (an <= 0) continue;
        g.save();
        g.globalAlpha = an;
        g.beginPath(); g.rect(links(p), 0, m.hb, m.h); g.clip();
        g.drawImage(nachtBild, I.licht[0] - m.hb, I.licht[1] - m.h, m.hb * 2, m.h * 2);
        g.restore();
      }
    }

    // --- Der Trab zur nächsten Station -------------------------------------------------------------------
    function trabMalen(g, w) {
      const m = masse();
      const f = w.ph === 2 ? weich(w.u / L.TRAB_S) : 0;
      if (riese) {
        // Es läuft hinaus, dreht sich und kommt von der anderen Seite.
        const raus = w.u < L.TRAB_S / 2;
        const z = raus ? w : { ...w, r: w.r + 1, ti: [{ ...w.ti[0], d: [-1, -1, -1, -1] }] };
        const q = raus ? weich(w.u / (L.TRAB_S / 2)) : weich((w.u - L.TRAB_S / 2) / (L.TRAB_S / 2)) - 1;
        langMalen(g, z, { dx: q * m.b * 1.6, hoch: Math.abs(Math.sin(uhr * 10)) * 14, halbe: false });
        return;
      }
      const lauf = (p, von) => {
        const S = stand(meine[0], { ...w, ph: 2 });
        const dx = (von + f) * m.hb;
        tierMalen(g, w, p, S, { dx, i: tierIdx(p, w.r), hoch: Math.abs(Math.sin(uhr * 9 + p)) * 26 * (f > 0 && f < 1 ? 1 : 0) });
      };
      lauf((meine[0] + 3) % 4, -1);
      lauf(meine[0], 0);
      lauf(meine[1], 1);
      if (f > 0.02 && f < 0.98 && Math.random() < 0.5) funken.streu({ x: Math.random() * m.b, y: m.fussT, zahl: 2, form: ["stern", "funke"], tempo: 90, gross: 6, dauer: 0.6 });
    }

    // --- Die Parade ----------------------------------------------------------------------------------------
    // Jedes Einhorn läuft an seinen Platz, dreht sich dort gross im Licht und
    // tritt zurück; zum Schluss stehen alle da, und es blitzt.
    const FOTO_S = 7.75;
    let gejubelt = -1;
    let geblitzt = false;
    function paradeMalen(g, w, dt) {
      const m = masse();
      if (!steg && da.laufsteg) {
        steg = W.leinwand(m.b * s.dpr, m.h * s.dpr);
        const h = steg.getContext("2d");
        const b = da.laufsteg;
        const k = Math.max(steg.width / b.naturalWidth, steg.height / b.naturalHeight);
        h.drawImage(b, (steg.width - b.naturalWidth * k) / 2, (steg.height - b.naturalHeight * k) * 0.5, b.naturalWidth * k, b.naturalHeight * k);
        steg.teppich = ((steg.height - b.naturalHeight * k) * 0.5 + b.naturalHeight * k * 0.812) / s.dpr;
      }
      if (steg) g.drawImage(steg, 0, 0, m.b, m.h);
      const boden = steg ? steg.teppich : m.h * 0.8;
      const gr = Math.min(m.b * 0.46, boden * 0.66);
      const zeit = w.u - 0.5;
      const jubel = (i, x) => { if (gejubelt >= i) return; gejubelt = i; ctx.klang("zauber"); funken.streu({ x, y: boden - gr * 0.5, zahl: 46, form: ["stern", "herz", "funke"], tempo: 360, breit: gr * 0.6, gross: 11, dauer: 1.3 }); };
      const alleHuepfen = (i) => (zeit > 7 ? Math.abs(Math.sin(uhr * 6 + i * 0.8)) * 26 : 0);
      if (riese) {
        const k = Math.min(m.b * 0.36, gr) / 450;
        const lang = m.b * 0.95;
        const f = weich(zeit / 5.4);
        if (f >= 1) jubel(0, m.b * 0.7);
        langeParade(g, w.ti[0], K.misch(-lang - 20, (m.b - lang) / 2, f), boden, k, lang, f < 1 ? 12 : 26);
      } else {
        const klein = Math.min(m.b * 0.29, gr);
        w.ti.forEach((t, i) => {
          const z = zeit - i * 1.5;
          if (z <= 0) return;
          const ziel = m.b * [0.86, 0.62, 0.38, 0.14][i];
          const buehnenX = K.klemm(ziel, m.b * 0.24, m.b * 0.76);
          const zurueck = weich((z - 1.95) / 0.65);
          const x = K.misch(z < 1.05 ? K.misch(-gr * 0.6, buehnenX, 1 - (1 - z / 1.05) ** 2) : buehnenX, ziel, zurueck);
          const k = K.misch(gr, klein, zurueck) / 450;
          const kunst = K.klemm((z - 1.05) / 0.85, 0, 1);
          if (kunst > 0) jubel(i, x);
          const hoch = z < 1.05 ? Math.abs(Math.sin(uhr * 9 + i)) * 18 : kunst < 1 ? Math.sin(kunst * Math.PI) * 80 : alleHuepfen(i);
          const y = boden - zurueck * m.h * 0.035;
          tierMalen(g, { ...w, st: [] }, 0, { x: x - 225 * k, y: y - 412 * k, m: k, sp: false }, { i, hoch, dreht: kunst > 0 && kunst < 1 ? Math.cos(weich(kunst) * PI2) : 1 });
        });
      }
      // Vorne jubeln die vier.
      const fg = Math.min(m.h * 0.2, m.b * 0.17, 170);
      [0, 1, 2, 3].forEach((p) => { const L1 = plan.leute[p]; W.figurMalen(g, L1.tier, L1.farbe, m.b * (0.16 + p * 0.226), m.h + 6 - Math.abs(Math.sin(uhr * 6.5 + p * 1.1)) * fg * 0.16, fg, { kipp: ctx.ruhig ? 0 : Math.sin(uhr * 5 + p) * 0.06 }); });
      for (let i = wuerfe.length - 1; i >= 0; i -= 1) {
        const q = wuerfe[i];
        q.t += dt;
        const f = q.t / 1.1;
        if (f >= 1) { wuerfe.splice(i, 1); continue; }
        ding(g, q.name, K.misch(q.x, q.zx, f), K.misch(q.y, q.zy, Math.sin(f * Math.PI * 0.62) / 0.93), 52, { dreh: q.dreh * f, alpha: f > 0.8 ? (1 - f) * 5 : 1 });
      }
      // Der Vorhang geht auf.
      const auf = weich(w.u / 1.1);
      if (auf < 1) {
        const zu = (m.b / 2) * (1 - auf);
        g.fillStyle = "#6d2352";
        g.fillRect(0, 0, zu, m.h);
        g.fillRect(m.b - zu, 0, zu, m.h);
        const b = da.laufsteg;
        if (b && zu > 2) {
          const [sx, sy, sb, sh] = [b.naturalWidth * 0.3, b.naturalHeight * 0.24, b.naturalWidth * 0.2, b.naturalHeight * 0.36];
          g.drawImage(b, sx, sy, sb, sh, 0, 0, zu, m.h);
          g.drawImage(b, sx + sb, sy, sb, sh, m.b - zu, 0, zu, m.h);
        }
        g.fillStyle = "#e6b64a";
        g.fillRect(zu - 8, 0, 8, m.h);
        g.fillRect(m.b - zu, 0, 8, m.h);
      }
      // Bitte lächeln!
      if (w.u > FOTO_S) {
        if (!geblitzt) { geblitzt = true; ctx.klang("klick", { laut: 2 }); ctx.klang("fertig"); }
        g.strokeStyle = "#fffdf6"; g.lineWidth = 26; g.strokeRect(0, 0, m.b, m.h);
        const hell = 1 - (w.u - FOTO_S) / 0.5;
        if (hell > 0) { g.fillStyle = `rgba(255, 255, 255, ${(ctx.ruhig ? 0.4 : 0.9) * hell})`; g.fillRect(0, 0, m.b, m.h); }
      }
    }
    function langeParade(g, t, x, boden, k, lang, sprung) {
      const b = da.einhorn;
      if (!b) return;
      const c = LANG.schnitt;
      const y = boden - 412 * k;
      const mitte = lang - 450 * k;
      const h = (q) => Math.abs(Math.sin(uhr * 7 + q)) * sprung;
      const abst = 170 * k;
      for (let i = 0; i * abst < mitte; i += 1) {
        g.save(); g.translate(x + (c + 20) * k + i * abst, y - h(i) * 0.7);
        g.beginPath(); g.rect(0, 322 * k, 112 * k, 100 * k); g.clip(); g.scale(k, k); g.translate(-245, 0);
        koerperMalen(g, { ...t, d: [-1, -1, -1, -1], m: [-1, -1, -1] }); g.restore();
      }
      const wo = y - 8;
      rumpf(g, tierBild({ ...t, m: [-1, -1, -1] }, {}, 1), x + c * k - 1, x + c * k + mitte + 1, wo, k, ctx.ruhig ? 0 : sprung * 0.6);
      const stueck = (von, bis, zx) => { g.save(); g.beginPath(); g.rect(zx, wo - 40 * k, (bis - von) * k, 480 * k); g.clip(); g.translate(zx - von * k, wo); g.scale(k, k); koerperMalen(g, t, { band: true }); g.restore(); };
      stueck(0, c, x);
      stueck(c, 450, x + c * k + mitte);
      g.save(); g.translate(x + mitte, wo); g.scale(k, k); schmuckMalen(g, t, LANG.schmuck); g.restore();
    }

    // --- Hauruck: Alle vier halten ein Seil ---------------------------------------------------------------------
    function hauruckMalen(g, w) {
      const m = masse();
      const S = stand(meine[0], w);
      langMalen(g, w, { halbe: false });
      const f = weich(w.zg);
      // Vorne schwebt die Krone auf den Kopf, hinten eine Schleife an den Schweif.
      const [zx, zy] = S.vorne ? punkt(S, ORTE[0].kopf) : punkt(S, [92, 210]);
      const y = K.misch(-90, zy, f);
      g.strokeStyle = "#8b5a38"; g.lineWidth = 6; g.beginPath(); g.moveTo(zx, -10); g.lineTo(zx, y - 40); g.stroke();
      ding(g, S.vorne ? "krone" : "schleife", zx, y, (S.vorne ? 170 : 150) * S.m * 1.1, { dreh: Math.sin(uhr * 3) * 0.08 * (1 - f) });
      for (const p of meine) {
        const I = ich[p];
        const F = W.FARBEN[plan.leute[p].farbe];
        const haelt = plan.leute[p].art === "kind" ? ctx.eigen(p) === 1 : w.zg > 0;
        I.zug += ((haelt ? 1 : 0) - I.zug) * 0.2;
        const x = links(p) + m.hb / 2;
        const yy = m.h * 0.62 + I.zug * m.h * 0.08 + (haelt ? Math.sin(uhr * 26) * 2 : Math.sin(uhr * 3 + p) * 6);
        const r = m.flach ? 40 : 62;
        g.strokeStyle = DUNKEL; g.lineWidth = 14; g.beginPath(); g.moveTo(x, -10); g.lineTo(x, yy - r); g.stroke();
        g.strokeStyle = "#e9c58c"; g.lineWidth = 8; g.stroke();
        g.strokeStyle = DUNKEL; g.lineWidth = 26; g.beginPath(); g.arc(x, yy, r, 0, PI2); g.stroke();
        g.strokeStyle = haelt ? F.farbe : F.hell; g.lineWidth = 18; g.stroke();
        W.figurMalen(g, plan.leute[p].tier, plan.leute[p].farbe, x, yy + r * 0.78, r * 1.6);
        if (!haelt) { g.globalAlpha = 0.85; hand(g, x + r * 0.5, yy + r * 0.5 + Math.abs(Math.sin(uhr * 4)) * 14, 0.95); g.globalAlpha = 1; }
      }
      // Wie weit es ist
      tafel(g, m.b * 0.28, m.h - 58, m.b * 0.44, 34, 17, "#fff6e4", "#8b5a38", 4);
      if (w.zg > 0.02) { g.fillStyle = "#ffb52e"; W.rund(g, m.b * 0.28 + 7, m.h - 51, (m.b * 0.44 - 14) * Math.min(1, w.zg), 20, 10); g.fill(); }
    }

    // Für die Prüfung mit echten Fingern: wo gerade was ist.
    const T = window.LernappVier.test;
    if (T) T.salon = (p) => {
      const w = welt;
      if (!w || !meine.includes(p) || w.ph !== 0) return w && { ph: w.ph, r: w.r };
      const st = w.st[p];
      const t = tablett(w, p);
      const l = lupe(p);
      const m = masse();
      const q = L.ansager(p);
      return {
        ph: 0, r: w.r, u: w.u, job: arbeitAn(p, w), s: st.s, z: st.z, o: st.o, g: st.g, e: st.e, k: st.k, n: st.n,
        zellen: st.z.length ? zellOrte(w, p) : [], spritzer: spritzerOrte(p), schmuck: schmuckOrte(w, p), polier: polierOrt(w, p), nase: nasenOrt(w, p),
        wahl: L.brauchtWahl(plan, w, p), feld: t.da ? Object.fromEntries(t.felder.map((x) => [x.c, [x.x, x.y]])) : {}, feldFuer: t.q, lupe: [l.x, l.y], takt: nagelPhase(ich[p]),
        // Was auf der Rufkarte steht: der Wunsch von drüben
        karte: [links(p) + m.karteX + m.karteB / 2, m.karteY + m.karteH / 2], fuer: q, wunsch: L.wunschVon(plan, w, q), nasenruf: w.st[q].n > 0,
      };
    };

    // ===========================================================================================
    return {
      zeichne(roh, dt) {
        uhr += dt;
        const w = sicht(roh);
        const laeuft = ctx.laeuft();
        welt = w;
        if (w.st.length) merken(w);
        welt = w;
        const m = masse();
        // Ein Finger auf der Nase, während es kitzelt
        if (w.ph === 0) for (const p of meine) { const I = ich[p]; if (I.nase && w.st[p].n > 0 && uhr - I.nase.seitNase > 0.22) { ctx.ereignis(p, "h"); I.nase = null; } }
        const g = s.frisch();
        if (w.ph === 3) { paradeMalen(g, w, dt); funken.male(g, dt); return; }
        grund ||= grundMalen();
        g.drawImage(grund, 0, 0, m.b, m.h);
        // Wer schon drückt, wenn das Seil kommt, hält es auch.
        if (w.ph === 4) finger.alle().forEach((f) => { const p = meine[f.halb]; if (f.modus !== "seil" && plan.leute[p].art === "kind") { f.modus = "seil"; ctx.setze(p, 1); } });
        if (w.ph === 4) { hauruckMalen(g, w); mitteMalen(g, w); funken.male(g, dt); return; }
        if (w.ph === 2) trabMalen(g, w);
        else if (riese) langMalen(g, w);
        else for (const p of meine) { g.save(); g.beginPath(); g.rect(links(p), 0, m.hb, m.h); g.clip(); tierMalen(g, w, p, stand(p, w), { st: w.st[p], j: arbeitAn(p, w), I: ich[p] }); g.restore(); }
        if (w.ph === 0 || w.ph === 1) for (const p of meine) if (arbeitAn(p, w) === 2 && w.st[p].s !== FERTIG) lupeMalen(g, w, p);
        if (w.ph === 0) {
          for (const p of meine) {
            const st = w.st[p];
            const j = arbeitAn(p, w);
            if (j === 1 && st.s === 1 && st.g >= 0) hinPunkte(g, zellOrte(w, p), st.z, FARBE[st.g]);
            if (j === 3 && st.s === 1) schmuckOrte(w, p).forEach(([x, y], i) => { if (w.ti[tierIdx(p, w.r)].d[i] >= 0) return; const r = 30 + Math.sin(uhr * 5 + i) * 4; g.setLineDash([9, 8]); g.lineWidth = 5; g.strokeStyle = "rgba(74,44,79,0.55)"; g.beginPath(); g.arc(x, y, r, 0, PI2); g.stroke(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke(); g.setLineDash([]); });
            if (st.s === FERTIG) { const [x, y] = polierOrt(w, p); const k = 1 + Math.sin(uhr * 8) * 0.22; g.save(); g.translate(x, y); g.fillStyle = "rgba(255, 220, 90, 0.45)"; g.beginPath(); g.arc(0, 0, 34 * k, 0, PI2); g.fill(); g.rotate(uhr * 1.5); g.fillStyle = "#fff"; W.FORMEN.funke(g, 26 * k); g.restore(); }
          }
        }
        if (plan.nacht) nachtMalen(g, w);
        for (const p of meine) { karteMalen(g, w, p); if (w.ph === 0) { tablettMalen(g, w, p); frageMalen(g, w, p); } }
        if (laeuft) for (const p of meine) werkzeugMalen(g, w, p);
        funken.male(g, dt);
        for (const p of meine) spritzerMalen(g, w, p);
        mitteMalen(g, w);
      },
      effekt(art, [p, was], w) {
        const m = masse();
        if (art === "glocke") { ctx.klang("glocke", { laut: 1.6 }); window.setTimeout(() => ctx.klang("glocke", { hoehe: 1.26, laut: 1.3 }), 330); funken.streu({ x: m.b / 2, y: 50, zahl: 26, tempo: 260 }); }
        if (art === "trab") { for (let i = 0; i < 8; i += 1) window.setTimeout(() => ctx.klang("huf", { hoehe: 0.9 + (i % 2) * 0.25 }), i * 190); if (riese) ctx.sprich("umdrehen"); }
        if (art === "da" && plan.nacht && w.r === 1) ctx.sprich("geist");
        if (art === "enthuellt") {
          ctx.sprich(was === 2 ? "drache" : "zebra");
          ctx.klang("zauber");
          if (meine.includes(p)) {
            const x = links(p) + m.hb / 2;
            ich[p].huepf = uhr;
            funken.streu({ x, y: m.fussT - m.hoeheT * 0.45, zahl: 90, form: ["kreis", "stern", "blase"], farben: ["#fff", "#e9dcff", "#ffe27a", "#ffc2da"], tempo: 420, breit: m.hb * 0.5, gross: 15, schwer: -20, dauer: 1.3 });
          }
          if (was === 2) funken.streu({ x: m.b / 2, y: 90, zahl: 40, form: ["funke", "stern"], farben: ["#ff8a3c", "#ffd34d", "#fff"], tempo: 300 });
        }
        if (art === "hauruck") { ctx.klang("fertig"); ctx.sprich("hauruck"); }
        if (art === "krone") { ctx.klang("fertig"); ctx.klang("regenbogen"); }
        if (art === "parade") { if (ctx.sitz === "a") W.musikAn("einhorninsel/m-fest", { laut: 0.26 }); ctx.klang("regenbogen"); ctx.sprich("parade"); }
      },
      halt() { finger.halt(); s.halt(); },
    };
  }

  // ---------------------------------------------------------------------------
  const ROLLEN = [["schwamm", "Waschen"], ["kamm", "Mähne"], ["hammer", "Hufe"], ["schleife", "Schmuck"]];
  function rolle(platz, plan) {
    const [name, wort] = ROLLEN[L.arbeit(plan, platz, 0)];
    const c = W.leinwand(128, 128);
    c.style.cssText = "width:clamp(44px,8vmin,72px);height:auto";
    lade("dinge").then((b) => { if (b) ding(c.getContext("2d"), name, 64, 64, 126); });
    return { knoten: c, text: wort };
  }

  window.LernappVier.starte({
    logik: L,
    stand: STAND,
    unter: "Vier schmutzige Einhörner, vier Stationen: waschen, kämmen, Hufe, Schmuck. Was sich das Einhorn wünscht, sehen nur die am anderen Tablet.",
    held: "einhornsalon/kachel",
    grund: "einhornsalon/karte",
    musik: { karte: "himmelszauber/musik-stall", runde: (i) => (i === 5 ? "einhorninsel/m-geheim" : "reitplatzferien/musik-hof") },
    rolle,
    buehne,
  });
})();
