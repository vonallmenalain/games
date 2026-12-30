/*
 * himmelszauber-flug.js – Der Flug von «Himmelmagie».
 * ---------------------------------------------------------------------------
 * HimmelFlug.starten(leinwand, { tier, look, magien, stufe, himmel, bei }) fliegt
 * eine Runde. Gezeichnet wird auf eine Leinwand; Punkte, Herzen und Knöpfe gehören
 * der Seite (himmelszauber.js) und kommen über «bei» zurück.
 *
 * Gerechnet wird in Welt-Einheiten: Die kürzere Kante des Bildschirms ist
 * 1000 lang. So fliegt es sich auf dem Tablet wie auf dem Handy.
 *
 * Grundsätze:
 *   - Alles lässt sich umfliegen. Nur die Wolkenwand nicht – sie wird
 *     angekündigt, und vorher laden sich beide Magien auf.
 *   - Hinter jedem Hindernis bleibt eine Lücke, durch die das Tier passt.
 *   - Feuersteine fallen einzeln, genau auf ihrer Linie, und erst wenn der
 *     Himmel sonst frei ist (AUFGABEN.meteor).
 *   - Solange die Zauberbilder offen sind, läuft die Zeit ganz langsam.
 */
(() => {
  const B = window.HimmelBild;

  const MAGIEN = [
    { id: "wasser", name: "Wasser", farbe: "#2fa8f0", zauber: [
      { name: "Wasserstrahl", hilft: "wolke" }, { name: "Riesenwelle", hilft: "stein" }, { name: "Wasserblase", hilft: "alles" }] },
    { id: "sturm", name: "Sturm", farbe: "#8f86b8", zauber: [
      { name: "Windstoss", hilft: "wolke" }, { name: "Wirbelwind", hilft: "stein" }, { name: "Rückenwind", hilft: "alles" }] },
    { id: "feuer", name: "Feuer", farbe: "#ff6a2b", zauber: [
      { name: "Sonnenhitze", hilft: "wolke" }, { name: "Feuerball", hilft: "stein" }, { name: "Feuerflügel", hilft: "alles" }] },
    { id: "eis", name: "Eis", farbe: "#5cc6f2", zauber: [
      { name: "Schneezauber", hilft: "wolke" }, { name: "Einfrieren", hilft: "stein" }, { name: "Eisschild", hilft: "alles" }] },
    { id: "regenbogen", name: "Regenbogen", farbe: "#d264e0", zauber: [
      { name: "Zuckerwatte", hilft: "wolke" }, { name: "Regenbogen\u00adschild", hilft: "alles" }, { name: "Regenbogen\u00adbahn", hilft: "alles" }] },
  ];

  /*
   * Die Stufen. v: Tempo am Anfang und bei 100 Punkten (Einheiten je Sekunde).
   * luft: Abstand zwischen zwei Aufgaben. was: wie oft welche Aufgabe kommt.
   * pendel: welcher Teil der Wolken und Steine auf und ab schwebt.
   */
  const STUFEN = [
    { v: [385, 500], luft: [400, 280], was: { sterne: 3, wolke: 5, stein: 5, tor: 1, fels: 3, gewitter: 0, meteor: 0 }, pendel: 0.2 },
    { v: [415, 535], luft: [370, 260], was: { sterne: 3, wolke: 5, stein: 5, tor: 2, fels: 3, gewitter: 0, meteor: 0 }, pendel: 0.4 },
    { v: [440, 570], luft: [340, 230], was: { sterne: 2, wolke: 4, stein: 4, tor: 3, fels: 3, gewitter: 5, meteor: 0 }, pendel: 0.5 },
    { v: [462, 600], luft: [325, 215], was: { sterne: 2, wolke: 4, stein: 5, tor: 3, fels: 4, gewitter: 1, meteor: 2 }, pendel: 0.7 },
    { v: [510, 670], luft: [290, 190], was: { sterne: 2, wolke: 3, stein: 4, tor: 4, fels: 4, gewitter: 3, meteor: 2 }, pendel: 0.8 },
  ];
  // Die Himmel. Jede Stufe hat ihren eigenen (1 … 5); wer Stufe 3 geschafft
  // hat, sucht sich im Stall einen aus. bank: Farbe der Wolken vorn.
  const HIMMEL = [
    { name: "Morgen\u00adhimmel", bank: "#ffd3c4", funke: "#fff3c8" },
    { name: "Sommer\u00adhimmel", bank: "#ffffff", funke: "#ffffff" },
    { name: "Gewitter\u00adhimmel", bank: "#8386ad", funke: "#cfd6ff" },
    { name: "Sternen\u00adnacht", bank: "#5b74b4", funke: "#c4f5ff" },
    { name: "Regenbogen\u00adreich", bank: "#efc6ff", funke: "#ffe3fb" },
    { name: "Mond\u00adhimmel", bank: "#6a62a8", funke: "#e4dcff" },
    { name: "Zucker\u00adhimmel", bank: "#ffc9df", funke: "#fff0a8" },
    { name: "Planeten\u00adhimmel", bank: "#8f74bd", funke: "#a8f3ff" },
  ];
  const ZIEL = 100;
  const BREIT = 345; // so breit ist das Bild des Tiers in der Welt
  // Sekunden, bis eine Magie wieder voll ist. Ein Schild hält nur 5 davon: Wer
  // sich nur versteckte, käme sonst mit zwei Magien ohne Lücke durch.
  const LADEN = [6, 6, 18];
  const SCHILD = 5;
  const FALL = { vx: -260, vy: 560, oben: -170 }; // so fällt ein Feuerstein
  const BUNT = ["#ff5a6e", "#ff9f2e", "#ffe04a", "#4fd67c", "#43a9ff", "#a566f5"];

  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const zwischen = (a, b, t) => a + (b - a) * t;
  const sanft = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };
  const zufall = (a, b) => a + Math.random() * (b - a);
  const eins = (liste) => liste[(Math.random() * liste.length) | 0];

  // --- Kleine vorgemalte Bilder für die Funken -------------------------------------
  const malVorrat = new Map();
  function punktBild(farbe, art = "licht") {
    const s = `${art}${farbe}`;
    if (malVorrat.has(s)) return malVorrat.get(s);
    const c = B.leinwand(64, 64); const x = c.getContext("2d");
    x.translate(32, 32);
    if (art === "licht") {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 31);
      g.addColorStop(0, "#fff"); g.addColorStop(0.22, farbe); g.addColorStop(1, `${farbe}00`);
      x.fillStyle = g; x.fillRect(-32, -32, 64, 64);
    } else if (art === "tropfen") {
      const g = x.createRadialGradient(-6, -8, 2, 0, 0, 24);
      g.addColorStop(0, "#fff"); g.addColorStop(0.35, farbe); g.addColorStop(1, farbe);
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, 20, 0, 7); x.fill();
    } else if (art === "flocke") {
      x.strokeStyle = farbe; x.lineWidth = 5; x.lineCap = "round";
      for (let i = 0; i < 6; i += 1) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -25); x.moveTo(-7, -21); x.lineTo(0, -14); x.lineTo(7, -21); x.stroke(); }
    } else if (art === "splitter") {
      x.fillStyle = farbe; x.beginPath(); x.moveTo(-6, -26); x.lineTo(12, -4); x.lineTo(2, 24); x.lineTo(-13, 4); x.fill();
      x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.moveTo(-6, -26); x.lineTo(2, 24); x.lineTo(-13, 4); x.fill();
    } else if (art === "brocken") {
      x.fillStyle = farbe; x.beginPath(); x.moveTo(-18, -8); x.lineTo(-2, -22); x.lineTo(18, -10); x.lineTo(14, 14); x.lineTo(-10, 18); x.fill();
      x.fillStyle = "rgba(255,255,255,0.22)"; x.beginPath(); x.moveTo(-18, -8); x.lineTo(-2, -22); x.lineTo(18, -10); x.lineTo(0, -2); x.fill();
    }
    malVorrat.set(s, c);
    return c;
  }

  // Masse der Hindernisse: Breite des Bildes, halbe Breite und Höhe der Fläche,
  // die zählt (kleiner als gemalt – ein Streifen tut nicht weh).
  const DING = {
    "wolke-1": { w: 330, rx: 0.36, ry: 0.36 }, "wolke-2": { w: 340, rx: 0.36, ry: 0.36 }, gewitter: { w: 330, rx: 0.36, ry: 0.3 },
    "stein-1": { w: 230, rx: 0.38, ry: 0.4 }, "stein-2": { w: 165, rx: 0.34, ry: 0.42 }, "stein-3": { w: 270, rx: 0.4, ry: 0.36 },
    fels: { w: 170, rx: 0.42, ry: 0.42 }, meteor: { w: 190, rx: 0.24, ry: 0.24 },
    stern: { w: 74 }, kristall: { w: 76 }, herz: { w: 118 },
  };
  const alleBilder = [...Object.keys(DING), "eis", "welle", "wolkenbank"];

  function starten(leinwand, { tier, look, magien, stufe, himmel: himmelNr = stufe, bei }) {
    const S = STUFEN[stufe - 1]; const LUFT = HIMMEL[himmelNr - 1];
    const x = leinwand.getContext("2d", { alpha: false });
    let W = 1400; let H = 1000; let px = 1; let guete = 1;
    let himmel = null; let bankFern = null; let bankNah = null; let frames = null; let feuerFrames = null;
    const vorrat = new Map();
    let lebt = true; let pause = false; let anim = 0;

    const R = {
      t: 0, weg: 0, punkte: 0, herzen: 3, v: S.v[0], naechstes: 620, wandBei: 9500, felsBis: 0,
      x: 330, y: 480, tx: 330, ty: 480, vy: 0, phase: 0, neig: 0,
      heil: 0, schutz: null, turbo: 0, bahn: null, zeit: 1, menue: false, lehre: 0,
      dinge: [], effekte: [], funken: [], texte: [], warnungen: [], laden: [0, 0], voll: [5, 5],
      gefeiert: false, wand: 0, letztes: "", herzBei: 6000, kristallBei: 6000, meteorBei: 0, spur: [], finger: null, tasten: new Set(), beben: 0, blitz: 0, ende: false,
    };

    // --- Grösse ------------------------------------------------------------------
    function skaliert(name, breite, quelle) {
      const schluessel = `${name}|${breite}`;
      let c = vorrat.get(schluessel);
      if (c) return c;
      const img = quelle || B.bild(name);
      if (!img) return null;
      const iw = img.naturalWidth || img.width; const ih = img.naturalHeight || img.height;
      c = B.leinwand(breite * px, (breite * px * ih) / iw);
      const y = c.getContext("2d"); y.imageSmoothingQuality = "high"; y.drawImage(img, 0, 0, c.width, c.height);
      vorrat.set(schluessel, c);
      return c;
    }
    function masse() {
      const r = leinwand.getBoundingClientRect();
      const b = Math.max(1, r.width); const h = Math.max(1, r.height);
      const s = Math.min(b, h) / 1000;
      const altH = H; const altW = W;
      W = b / s; H = h / s;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      dpr = Math.min(dpr, Math.sqrt(2600000 / (b * h))) * guete;
      leinwand.width = Math.round(b * dpr); leinwand.height = Math.round(h * dpr);
      px = leinwand.width / W;
      x.imageSmoothingQuality = "medium";
      R.x = klemm(R.x * (W / altW), 170, W * 0.72); R.y *= H / altH; R.tx = R.x; R.ty = R.y;
      R.dinge.forEach((o) => { o.y *= H / altH; });
      vorrat.clear();
      const img = B.bild(`himmel-${himmelNr}`);
      if (img) {
        const hh = leinwand.height; const bb = Math.round((hh * img.naturalWidth) / img.naturalHeight);
        himmel = B.leinwand(bb, hh); himmel.getContext("2d").drawImage(img, 0, 0, bb, hh);
      }
      const bank = B.getoent("wolkenbank", LUFT.bank, "multiply");
      if (bank) { bankFern = skaliert("bank-fern", 1300, bank); bankNah = skaliert("bank-nah", 2100, bank); }
      frames = B.flugBilder(tier, look, BREIT * px);
      feuerFrames = magien.includes("feuer") ? B.flugBilder(tier, look, BREIT * px, frames.length, { feuer: true }) : null;
    }

    // --- Funken ------------------------------------------------------------------
    function funke(fx, fy, { farbe = "#ffffff", art = "licht", vx = 0, vy = 0, g = 0, gross = 26, dauer = 0.7, dreh = 0 } = {}) {
      if (R.funken.length > 190) R.funken.shift();
      R.funken.push({ x: fx, y: fy, bild: punktBild(farbe, art), vx, vy, g, gross, dauer, t: 0, dreh, w: Math.random() * 6 });
    }
    function spritz(fx, fy, n, was) {
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * 6.283; const v = zufall(0.3, 1) * (was.kraft || 320);
        funke(fx + Math.cos(a) * (was.rand || 20), fy + Math.sin(a) * (was.rand || 20), { ...was, farbe: Array.isArray(was.farbe) ? eins(was.farbe) : was.farbe, vx: Math.cos(a) * v + (was.vx || 0), vy: Math.sin(a) * v + (was.vy || 0), gross: (was.gross || 26) * zufall(0.6, 1.3), dauer: (was.dauer || 0.7) * zufall(0.7, 1.2), dreh: zufall(-6, 6) });
      }
    }
    const text = (tx, ty, wort, farbe = "#fff") => R.texte.push({ x: tx, y: ty, wort, farbe, t: 0 });
    function punkt(n, fx, fy) {
      if (R.ende) return;
      const vorher = R.punkte;
      R.punkte += n;
      if (fx) text(fx, fy, `+${n}`, "#fff6c2");
      bei.punkte(R.punkte);
      if (vorher < ZIEL && R.punkte >= ZIEL && !R.gefeiert) { R.gefeiert = true; bei.hundert(); }
    }

    // --- Dinge in den Himmel setzen -------------------------------------------------
    function ding(bildName, dx, dy, mehr = {}) {
      const m = DING[bildName]; const img = B.bild(bildName);
      const w = (mehr.w || m.w); const h = img ? (w * img.naturalHeight) / img.naturalWidth : w;
      const o = { bild: bildName, x: dx, y: dy, w, h, rx: w * (m.rx || 0.4), ry: h * (m.ry || 0.4), vx: 0, vy: 0, dreh: 0, vd: 0, t: Math.random() * 6, ...mehr };
      o.w = w;
      R.dinge.push(o);
      return o;
    }
    const oben = () => H * 0.13; const unten = () => H * 0.83;
    const stern = (sx, sy) => ding("stern", sx, klemm(sy, H * 0.08, H * 0.86), { art: "stern" });
    const lohn = (sx, sy) => {
      if (R.herzen < 3 && R.weg > R.herzBei) { R.herzBei = R.weg + 15000; ding("herz", sx, sy, { art: "herz" }); return true; }
      if (R.weg > R.kristallBei) { R.kristallBei = R.weg + zufall(9500, 13500); ding("kristall", sx, sy, { art: "kristall" }); return true; }
      return false;
    };

    const AUFGABEN = {
      sterne(x0) {
        const n = 4 + ((Math.random() * 3) | 0); const y0 = zufall(oben() + 120, unten() - 120);
        const art = eins(["welle", "bogen", "schraeg"]); const hub = Math.min(190, H * 0.17) * (Math.random() < 0.5 ? -1 : 1);
        for (let i = 0; i < n; i += 1) {
          const u = i / (n - 1);
          const y = y0 + (art === "welle" ? Math.sin(u * 6.283) * hub : art === "bogen" ? -Math.sin(u * 3.1416) * hub : (u - 0.5) * 2 * hub);
          if (i === n - 1 && lohn(x0 + i * 98, klemm(y, oben(), unten()))) continue;
          stern(x0 + i * 98, y);
        }
        return n * 98;
      },
      // Wolken oder Steine übereinander; in der grössten Lücke liegen Sterne.
      haufen(x0, arten, art) {
        const viel = klemm(Math.round((H / 1000) * (R.punkte > 30 || stufe > 1 ? zufall(1.9, 3.1) : zufall(1.2, 2.4))), 1, 6);
        const raum = unten() - oben(); const ys = [];
        for (let k = 0; k < 40 && ys.length < viel; k += 1) {
          const y = zufall(oben() - 40, unten() + 20);
          if (ys.every((q) => Math.abs(q - y) > 175)) ys.push(y);
        }
        ys.sort((a, b) => a - b);
        const kanten = [oben() - 150, ...ys, unten() + 150];
        let best = 0;
        for (let i = 1; i < kanten.length; i += 1) if (kanten[i] - kanten[i - 1] > kanten[best + 1] - kanten[best]) best = i - 1;
        // Die Lücke braucht Platz: Notfalls fällt das Hindernis daneben weg.
        if (kanten[best + 1] - kanten[best] < 400 && ys.length > 1) { ys.splice(best < ys.length ? best : ys.length - 1, 1); }
        // Manche schweben auf und ab – aber nur so weit, dass die Lücke bleibt.
        ys.forEach((y, i) => ding(eins(arten), x0 + (i % 2) * zufall(40, 170), y, { art, schwebt: zufall(6, 16), ...(Math.random() < S.pendel ? { y0: y, welle: zufall(40, 75) } : {}) }));
        const alle = [oben() - 150, ...ys, unten() + 150]; let von = 0;
        for (let i = 1; i < alle.length; i += 1) if (alle[i] - alle[i - 1] > alle[von + 1] - alle[von]) von = i - 1;
        const m = klemm((alle[von] + alle[von + 1]) / 2, oben(), unten());
        if (raum > 0) for (let i = 0; i < 2; i += 1) stern(x0 - 10 + i * 96, m);
        return 420;
      },
      wolke: (x0) => AUFGABEN.haufen(x0, ["wolke-1", "wolke-2"], "wolke"),
      stein: (x0) => AUFGABEN.haufen(x0, ["stein-1", "stein-2", "stein-3"], "stein"),
      tor(x0) {
        const luecke = zwischen(390, 300, klemm(R.punkte / 100, 0, 1)); const m = zufall(oben() + luecke * 0.45, unten() - luecke * 0.45);
        for (let y = m - luecke / 2 - 60; y > -80; y -= 165) ding(eins(["stein-1", "stein-3"]), x0 + zufall(-30, 30), y, { art: "stein" });
        for (let y = m + luecke / 2 + 60; y < H * 0.95; y += 165) ding(eins(["stein-1", "stein-3"]), x0 + zufall(-30, 30), y, { art: "stein" });
        for (let i = 0; i < 3; i += 1) stern(x0 - 90 + i * 95, m);
        return 420;
      },
      // Fliegende Felsen kommen schneller als der Rest – darum zuerst ein Zeichen am Rand.
      fels() {
        const n = 1 + (Math.random() < klemm(0.15 * stufe + R.punkte / 300, 0, 0.8) ? 1 : 0);
        for (let i = 0; i < n; i += 1) {
          const y = klemm(R.y + (i ? eins([-1, 1]) * zufall(260, 380) : zufall(-90, 90)), oben(), unten());
          R.warnungen.push({ y, t: -i * 0.55, dauer: 1.25, los: () => ding("fels", W + 140, y, { art: "fels", vx: -zufall(0.75, 1.05) * S.v[1], vd: -zufall(2, 4), welle: stufe > 1 ? zufall(0, 90) : 0, y0: y }) });
        }
        bei.lernen("fels");
        return 520 + n * 120;
      },
      gewitter(x0) {
        const hoch = Math.random() < 0.75;
        ding("gewitter", x0 + 60, hoch ? zufall(0.14, 0.26) * H : zufall(0.36, 0.48) * H, { art: "gewitter", takt: zufall(0, 1.4), strahl: Math.min(420, H * 0.42) });
        const y = hoch ? H * 0.78 : H * 0.14;
        for (let i = 0; i < 2; i += 1) stern(x0 + 10 + i * 95, y);
        bei.lernen("gewitter");
        return 440;
      },
      // Feuersteine: immer einer nach dem anderen. Der erste kommt erst, wenn
      // am Tier vorbei ist, was vor ihm lag; das nächste Hindernis erst danach.
      meteor() {
        const n = stufe > 4 && Math.random() < 0.45 ? 2 : 1;
        R.meteorBei = R.weg + 7000;
        const warte = Math.min(6, Math.max(0,
          ...R.dinge.filter(imWeg).map((o) => (o.x + o.rx - R.x + 200) / Math.max(1, R.v)),
          ...R.warnungen.filter((w) => !w.schraeg).map((w) => w.dauer - w.t + (W + 340 - R.x) / (R.v + 0.75 * S.v[1]))));
        const takt = 2.7;
        for (let i = 0; i < n; i += 1) R.warnungen.push({ schraeg: true, t: -warte - i * takt, dauer: 1.5 });
        const frei = warte + (n - 1) * takt + 2.1 + (H * 0.8) / FALL.vy;
        return Math.max(300, frei * R.v - (W + 240 - R.x));
      },
      // Die Wolkenwand: der einzige Ort, an dem es ohne Magie nicht ohne Kratzer geht.
      wand(x0) {
        R.wand += 1;
        const g = R.wand;
        for (let y = -20, i = 0; y < H * 1.02; y += 128, i += 1) ding(i % 2 ? "wolke-1" : "wolke-2", x0 + (i % 2) * 70, y, { art: "wolke", wand: g, w: 370, schwebt: 8 });
        const y = zufall(oben() + 100, unten() - 100);
        for (let i = 0; i < 5; i += 1) stern(x0 + 330 + i * 95, y + Math.sin(i * 0.9) * 70);
        R.laden = [0, 0];
        bei.wand();
        B.klang("warnung");
        return 950;
      },
    };
    function setzen() {
      const x0 = W + 240;
      if (R.weg < 300) { R.naechstes = R.weg + 400; return; }
      if (R.bahn || R.turbo > 0) { R.naechstes = R.weg + AUFGABEN.sterne(x0) + 160; return; }
      const f = klemm(R.punkte / 100, 0, 3);
      const luft = zwischen(S.luft[0], S.luft[1], Math.min(1.9, f));
      let was;
      if (!R.letztes) was = "sterne";
      else if (R.erste === undefined) { was = "erste"; R.erste = true; }
      else if (R.weg > R.wandBei) { was = "wand"; R.wandBei = R.weg + zwischen(11000, 8000, Math.min(1, f)); }
      else {
        const g = Object.entries(S.was).filter(([n]) => n !== R.letztes && !(stufe === 1 && (n === "fels" || n === "tor") && R.punkte < 30) && !(n === "meteor" && R.weg < R.meteorBei));
        let w = Math.random() * g.reduce((s, [, a]) => s + a, 0);
        was = g.find(([, a]) => { w -= a; return w < 0; })?.[0] || "sterne";
      }
      R.letztes = was;
      let lang;
      // Das erste Hindernis ist eine einzelne Wolke genau auf der Höhe des Tiers.
      if (was === "erste") { ding("wolke-1", x0, klemm(R.y, oben(), unten()), { art: "wolke", schwebt: 8, lehrt: true }); lang = 360; }
      else lang = AUFGABEN[was](x0);
      R.naechstes = R.weg + lang + luft;
    }

    // --- Hindernisse lösen ------------------------------------------------------------
    const istWolke = (o) => o.art === "wolke" || o.art === "gewitter";
    const istStein = (o) => o.art === "stein" || o.art === "fels" || o.art === "meteor";
    const imWeg = (o) => (istWolke(o) || istStein(o)) && !o.geloest;
    function loesen(o, wie, n = 1) {
      if (o.geloest) return;
      const gruppe = o.wand ? R.dinge.filter((q) => q.wand === o.wand && !q.geloest) : [o];
      gruppe.forEach((q) => { q.geloest = wie; q.gt = 0; });
      if (n) punkt(o.wand ? 5 : n, o.x, o.wand ? R.y - 60 : o.y);
      gruppe.forEach((q) => {
        if (wie === "platzt") { spritz(q.x, q.y, istStein(q) ? 11 : 6, istStein(q) ? { art: "brocken", farbe: ["#8d8f99", "#74757f", "#a6a8b2"], g: 900, kraft: 420, gross: 34, dauer: 0.9 } : { farbe: "#dfe6f5", kraft: 260, gross: 70, dauer: 0.6 }); }
        if (wie === "schmilzt") spritz(q.x, q.y, 9, { art: "tropfen", farbe: "#8fd2ff", g: 1100, kraft: 200, gross: 16, dauer: 0.9 });
        if (wie === "schnee") spritz(q.x, q.y, 10, { art: "flocke", farbe: "#ffffff", g: 160, kraft: 170, gross: 34, dauer: 1.5 });
        if (wie === "klirrt") spritz(q.x, q.y, 12, { art: "splitter", farbe: "#a6e6ff", g: 800, kraft: 420, gross: 34, dauer: 0.8 });
        if (wie === "glitzer") spritz(q.x, q.y, 8, { farbe: BUNT, kraft: 260, gross: 34 });
      });
    }
    function autsch(o) {
      if (R.heil > 0 || R.ende) return;
      R.herzen -= 1; R.heil = 2; R.beben = 0.35;
      B.klang("autsch");
      window.LernappKids?.vibrate?.(60);
      spritz(R.x + 60, R.y, 8, { farbe: "#ffd7e6", kraft: 320, gross: 34 });
      if (o) { if (o.wand) loesen(o, "weg", 0); else { o.geloest = "faellt"; o.gt = 0; } }
      bei.herzen(R.herzen);
      if (R.herzen <= 0) { R.ende = true; R.schluss = 0; bei.vorbei(); }
    }

    // --- Zauber ---------------------------------------------------------------------
    const maul = () => [R.x + BREIT * 0.3, R.y - BREIT * 0.12];
    const vorne = (o) => o.x > R.x - 60 && o.x < W + 200;
    const effekt = (e) => { e.t = 0; R.effekte.push(e); return e; };
    const ZAUBER = {
      "wasser-1": () => effekt({ dauer: 1.7, upd(dt) {
        const [mx, my] = maul(); this.lang = Math.min(W + 200, (this.lang || 0) + 2600 * dt);
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && o.x > mx - 60 && o.x - o.rx < mx + this.lang && Math.abs(o.y - my) < o.ry + 105) { loesen(o, "weg"); spritz(o.x, o.y, 7, { art: "tropfen", farbe: "#7cc8ff", g: 900, kraft: 380, gross: 20 }); } });
        if (Math.random() < 0.8) funke(mx + Math.random() * this.lang, my + zufall(-40, 40), { art: "tropfen", farbe: "#a5dcff", vx: 500, vy: zufall(-160, 160), g: 700, gross: 15, dauer: 0.5 });
      }, mal() {
        const [mx, my] = maul(); const l = this.lang || 0; const a = Math.min(1, (this.dauer - this.t) * 4);
        const welle = (breit, farbe, hub, tempo) => {
          x.strokeStyle = farbe; x.lineWidth = breit; x.lineCap = "round"; x.beginPath();
          for (let i = 0; i <= 26; i += 1) { const u = i / 26; const wx = mx + u * l; const wy = my + Math.sin(u * 16 - this.t * tempo) * hub * u; if (i) x.lineTo(wx, wy); else x.moveTo(wx, wy); }
          x.stroke();
        };
        x.globalAlpha = 0.5 * a; welle(96, "#2b8ff0", 16, 22); x.globalAlpha = 0.85 * a; welle(58, "#58b9ff", 14, 26); x.globalAlpha = 0.95 * a; welle(20, "#e6f7ff", 18, 30); x.globalAlpha = 1;
      } }),
      "wasser-2": () => effekt({ dauer: 2.4, wx: R.x - 60, upd(dt) {
        this.wx += 1050 * dt;
        R.dinge.forEach((o) => { if (istStein(o) && !o.geloest && Math.abs(o.x - this.wx) < 210) { loesen(o, "spuelt"); spritz(o.x, o.y, 6, { art: "tropfen", farbe: "#7ee0e0", g: 900, kraft: 420, gross: 22 }); } });
        funke(this.wx + zufall(-160, 180), H * zufall(0.25, 0.8), { art: "tropfen", farbe: "#d2fbff", vx: 300, vy: -260, g: 900, gross: 20, dauer: 0.7 });
      }, mal() {
        const b = Math.max(900, H * 0.92); const img = skaliert("welle", Math.round(b)); if (!img) return;
        const h = (b * img.height) / img.width; const auf = Math.min(1, this.t * 3.4);
        x.globalAlpha = 0.93 * Math.min(1, (this.dauer - this.t) * 3);
        x.drawImage(img, this.wx - b * 0.62, H * 0.97 - h * auf + Math.sin(this.t * 6) * 10, b, h * 1.05); x.globalAlpha = 1;
      } }),
      "wasser-3": () => { R.schutz = { art: "blase", t: 0, dauer: SCHILD }; },
      "sturm-1": () => effekt({ dauer: 1.3, fx: R.x, upd(dt) {
        this.fx += 1700 * dt;
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && o.x > R.x - 60 && o.x < this.fx) loesen(o, "weg"); });
      }, mal() {
        x.strokeStyle = "#ffffff"; x.lineCap = "round";
        for (let i = 0; i < 11; i += 1) {
          const yy = H * ((i + 0.5) / 11); const kopf = this.fx + Math.sin(i * 2.3) * 130; const l = 420 + (i % 3) * 120;
          x.globalAlpha = 0.62 * Math.min(1, (this.dauer - this.t) * 2.2); x.lineWidth = 7 + (i % 3) * 5; x.beginPath();
          x.moveTo(kopf - l, yy + 26); x.quadraticCurveTo(kopf - l * 0.4, yy - 34, kopf, yy);
          if (i % 2) x.arc(kopf, yy - 40, 40, 1.57, -2.6, true);
          x.stroke();
        }
        x.globalAlpha = 1;
      } }),
      "sturm-2": () => effekt({ dauer: 2.6, wx: R.x + 160, wy: R.y, upd(dt) {
        this.wx += 520 * dt; this.wy += (R.y - this.wy) * Math.min(1, dt * 2.5);
        R.dinge.forEach((o) => {
          if (!istStein(o) || o.geloest) return;
          const dx = this.wx - o.x; const dy = this.wy - o.y; const d = Math.hypot(dx, dy);
          if (d < 200) { loesen(o, "wirbelt"); o.um = this; o.uw = Math.atan2(-dy, -dx); o.ur = d; }
          else if (d < 520) { o.x += (dx / d) * 420 * dt; o.y += (dy / d) * 420 * dt; o.y0 = o.y; }
        });
        funke(this.wx + zufall(-120, 120), this.wy + zufall(-200, 220), { farbe: "#efeaff", vy: -260, vx: zufall(-200, 200), gross: 24, dauer: 0.5 });
      }, mal() {
        const a = Math.min(1, this.t * 4, (this.dauer - this.t) * 3);
        for (let i = 0; i < 15; i += 1) {
          const u = i / 14; const r = 40 + 170 * u ** 1.25; const yy = this.wy + 230 - u * 440; const xx = this.wx + Math.sin(this.t * 9 - u * 5) * 26 * (1 - u * 0.4);
          x.globalAlpha = a * (0.5 + 0.3 * (i % 2)); x.strokeStyle = i % 3 ? "#f4f1ff" : "#b7add8"; x.lineWidth = 15;
          x.beginPath(); x.ellipse(xx, yy, r, r * 0.24, 0, this.t * 14 + i, this.t * 14 + i + 4.6); x.stroke();
        }
        x.globalAlpha = 1;
      } }),
      "sturm-3": () => { R.turbo = 3.4; },
      "feuer-1": () => effekt({ dauer: 1.6, r: 0, upd(dt) {
        this.r += 1500 * dt; const [sx, sy] = maul();
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && Math.hypot(o.x - sx, o.y - sy) < this.r) loesen(o, "schmilzt"); });
      }, mal() {
        const [sx, sy] = [R.x + BREIT * 0.42, R.y - BREIT * 0.3]; const a = Math.sin(Math.min(1, this.t / this.dauer) * 3.1416);
        x.save(); x.globalCompositeOperation = "lighter"; x.globalAlpha = a * 0.75;
        const g = x.createRadialGradient(sx, sy, 0, sx, sy, W * 0.75); g.addColorStop(0, "#fff2b0"); g.addColorStop(0.12, "#ffb53c"); g.addColorStop(0.5, "rgba(255,110,30,0.28)"); g.addColorStop(1, "rgba(255,90,30,0)");
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.translate(sx, sy); x.rotate(this.t * 0.8); x.fillStyle = "rgba(255,220,130,0.5)";
        for (let i = 0; i < 12; i += 1) { x.rotate(0.5236); x.beginPath(); x.moveTo(60, -13); x.lineTo(60, 13); x.lineTo(230 + (i % 2) * 90, 0); x.fill(); }
        x.restore();
        x.globalAlpha = a; x.drawImage(punktBild("#ffd23c"), sx - 95, sy - 95, 190, 190); x.globalAlpha = 1;
      } }),
      "feuer-2": () => { for (let i = 0; i < 3; i += 1) effekt({ dauer: 1.9, warte: i * 0.2, upd(dt) {
        if (this.warte > 0) { this.warte -= dt; this.t = 0; return; }
        if (this.x === undefined) { [this.x, this.y] = maul(); this.wx = 900; this.wy = (i - 1) * 160; B.klang("feuer"); }
        const ziele = R.dinge.filter((o) => istStein(o) && !o.geloest && o.x > this.x - 60 && o.x < W + 40).sort((a, b) => a.x - b.x);
        const z = ziele[0];
        if (z) { const d = Math.max(1, Math.hypot(z.x - this.x, z.y - this.y)); this.wx += ((z.x - this.x) / d * 1250 - this.wx) * Math.min(1, dt * 9); this.wy += ((z.y - this.y) / d * 1250 - this.wy) * Math.min(1, dt * 9);
          if (d < 90) { ziele.forEach((o) => { if (Math.hypot(o.x - this.x, o.y - this.y) < 250) loesen(o, "platzt"); }); spritz(this.x, this.y, 12, { farbe: ["#ffb52e", "#ff6a2b", "#ffe27a"], kraft: 460, gross: 60 }); this.t = 99; } }
        this.x += this.wx * dt; this.y += this.wy * dt;
        if (this.x > W + 120) this.t = 99;
        funke(this.x - 20, this.y + zufall(-14, 14), { farbe: eins(["#ff8a2b", "#ffcf4a", "#ff5a2b"]), vx: -200, vy: zufall(-60, 60), gross: 62, dauer: 0.42 });
      }, mal() { if (this.x === undefined) return; x.drawImage(punktBild("#ffb52e"), this.x - 62, this.y - 62, 124, 124); } }); },
      "feuer-3": () => { R.schutz = { art: "feuer", t: 0, dauer: SCHILD }; },
      "eis-1": () => effekt({ dauer: 1.6, upd() {
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && o.x > R.x - 60 && o.x < W + 40 && (this.t > 0.7 || Math.random() < 0.06)) { const { x: sx, y: sy, wand } = o; loesen(o, "schnee"); if (!wand) { stern(sx - 46, sy); stern(sx + 46, sy); } } });
        for (let i = 0; i < 2; i += 1) funke(zufall(0, W * 1.1), -20, { art: "flocke", farbe: "#ffffff", vx: -160, vy: zufall(420, 700), gross: zufall(20, 44), dauer: 1.5, dreh: zufall(-2, 2) });
      }, mal() { x.globalAlpha = 0.2 * Math.sin((this.t / this.dauer) * 3.1416); x.fillStyle = "#e8f8ff"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; } }),
      "eis-2": () => effekt({ dauer: 0.95, r: 40, sx: R.x + 60, sy: R.y, upd(dt) {
        this.r += 1750 * dt;
        R.dinge.forEach((o) => { if (istStein(o) && !o.geloest && !o.eis && Math.hypot(o.x - this.sx, o.y - this.sy) < this.r && o.x < W + 80) einfrieren(o); });
      }, mal() {
        const a = 1 - this.t / this.dauer; x.globalAlpha = a; x.strokeStyle = "#c9f2ff"; x.lineWidth = 34; x.beginPath(); x.arc(this.sx, this.sy, this.r, 0, 7); x.stroke();
        x.strokeStyle = "#ffffff"; x.lineWidth = 9; x.beginPath(); x.arc(this.sx, this.sy, this.r - 26, 0, 7); x.stroke(); x.globalAlpha = 1;
      } }),
      "eis-3": () => { R.schutz = { art: "eis", t: 0, dauer: SCHILD }; },
      "regenbogen-1": () => effekt({ dauer: 0.9, upd() {
        if (!this.ziele) this.ziele = R.dinge.filter((o) => istWolke(o) && !o.geloest && vorne(o));
        if (this.t > 0.4 && !this.los) { this.los = true; const w = new Set(); this.ziele.forEach((o) => { if (o.wand) { if (!w.has(o.wand)) { w.add(o.wand); punkt(5, o.x, R.y - 60); } } o.art = "watte"; o.wand = 0; o.t = 0; spritz(o.x, o.y, 5, { farbe: ["#ff9fd2", "#ffd1ea", "#ffffff"], kraft: 260, gross: 40 }); }); }
      }, mal() {
        const [mx, my] = maul(); const a = Math.min(1, (this.dauer - this.t) * 3); x.lineCap = "round";
        const ziele = this.ziele?.length ? this.ziele : [{ x: W + 100, y: my }]; const u = Math.min(1, this.t / 0.35);
        ziele.slice(0, 7).forEach((o) => BUNT.forEach((f, i) => { x.globalAlpha = a * 0.85; x.strokeStyle = f; x.lineWidth = 11; const v = (i - 2.5) * 10; x.beginPath(); x.moveTo(mx, my + v * 0.3); x.quadraticCurveTo((mx + o.x) / 2, Math.min(my, o.y) - 120 + v, zwischen(mx, o.x, u), zwischen(my, o.y, u) + v); x.stroke(); }));
        x.globalAlpha = 1;
      } }),
      "regenbogen-2": () => { R.schutz = { art: "bogen", t: 0, dauer: SCHILD }; },
      "regenbogen-3": () => {
        R.dinge.forEach((o) => { if (imWeg(o)) loesen(o, "glitzer", 0); });
        R.warnungen = [];
        const m = klemm(R.y, oben() + 170, unten() - 170); const hub = Math.min(180, H * 0.17);
        R.bahn = { t: 0, dauer: 4.8, x0: R.x + 200, weg0: R.weg, m, hub, lang: R.v * 4.8 };
        for (let d = 260; d < R.bahn.lang - 120; d += 210) stern(R.x + 200 + d, bahnY(d));
      },
    };
    const bahnY = (d) => R.bahn.m + Math.sin(d / 330) * R.bahn.hub * sanft(d / 700);
    function einfrieren(o) {
      o.eis = true; o.vx = 0; o.vy = 0; o.vd = 0; o.welle = 0;
      punkt(1, o.x, o.y);
      spritz(o.x, o.y, 7, { art: "flocke", farbe: "#ffffff", kraft: 230, gross: 30, dauer: 0.9 });
    }
    function zaubern(slot, nummer) {
      if (R.ende || R.laden[slot] > 0) return false;
      const m = magien[slot];
      R.voll[slot] = LADEN[nummer - 1] + (m === "regenbogen" && nummer === 3 ? 3 : 0);
      R.laden[slot] = R.voll[slot];
      ZAUBER[`${m}-${nummer}`]();
      if (!(m === "feuer" && nummer === 2)) B.klang(m);
      R.lehre = 0;
      spritz(...maul(), 9, { farbe: m === "regenbogen" ? BUNT : MAGIEN.find((q) => q.id === m).farbe, kraft: 300, gross: 38 });
      return true;
    }
    // Was gerade hilft: Danach leuchten die passenden Zauberbilder.
    function hilft() {
      const o = R.dinge.filter((q) => imWeg(q) && !q.eis && q.x > R.x - 40 && q.x < W + 420).sort((a, b) => a.x - b.x)[0];
      if (!o) return null;
      return istWolke(o) ? "wolke" : "stein";
    }

    // --- Ein Schritt -----------------------------------------------------------------
    function schritt(dtEcht) {
      const wunsch = R.menue ? 0.1 : R.lehre > 0 ? 0.22 : 1;
      R.zeit += (wunsch - R.zeit) * Math.min(1, dtEcht * 12);
      if (R.lehre > 0) R.lehre -= dtEcht;
      const dt = dtEcht * R.zeit;
      R.t += dt;
      const f = klemm(R.punkte / 100, 0, 3);
      const breite = klemm(W / 1400, 0.74, 1.08);
      let v = zwischen(S.v[0], S.v[1], f) * breite;
      if (R.turbo > 0) { R.turbo -= dt; v *= R.turbo > 0.5 ? 2.2 : 1.6; if (Math.random() < 0.7) funke(R.x - 120, R.y + zufall(-70, 70), { farbe: "#ffffff", vx: -900, gross: 26, dauer: 0.4 }); }
      R.v += (v - R.v) * Math.min(1, dt * 4);
      if (R.ende) { R.schluss += dtEcht; R.v *= 1 - Math.min(1, dtEcht * 0.8); }
      R.weg += R.v * dt;
      R.heil = Math.max(0, R.heil - dt); R.beben = Math.max(0, R.beben - dtEcht); R.blitz = Math.max(0, R.blitz - dtEcht);
      R.laden = R.laden.map((l) => Math.max(0, l - dt));

      // Steuern. Der Finger zieht das Tier mit sich, egal wo er liegt.
      const ta = R.tasten; const kraft = 720 * dtEcht;
      if (ta.has("ArrowUp")) R.ty -= kraft; if (ta.has("ArrowDown")) R.ty += kraft;
      if (ta.has("ArrowLeft")) R.tx -= kraft; if (ta.has("ArrowRight")) R.tx += kraft;
      R.tx = klemm(R.tx, 150, W * 0.74); R.ty = klemm(R.ty, H * 0.1, H * 0.87);
      const altY = R.y; const zug = 1 - Math.exp(-dtEcht * 11 * Math.max(0.35, R.zeit));
      if (!R.ende) { R.x += (R.tx - R.x) * zug; R.y += (R.ty - R.y) * zug; }
      else { R.y += (H * 0.45 - R.y) * dtEcht * 0.6; R.x += dtEcht * 40; }
      R.vy = zwischen(R.vy, (R.y - altY) / Math.max(0.001, dtEcht), Math.min(1, dtEcht * 9));
      R.neig = zwischen(R.neig, klemm(R.vy / 2600, -0.3, 0.26), Math.min(1, dtEcht * 8));
      if (tier === "einhorn") spurLegen(dt);
      R.phase += dt * (R.turbo > 0 ? 17 : klemm(7.6 - R.vy / 130, 4.6, 14));

      if (!R.ende && R.weg > R.naechstes) setzen();
      for (const w of R.warnungen) {
        w.t += dt;
        if (w.schraeg) feuerstein(w);
        else if (w.t >= w.dauer) { w.aus = true; w.los(w); B.klang("tipp"); }
      }
      R.warnungen = R.warnungen.filter((w) => !w.aus);

      if (R.schutz) { R.schutz.t += dt; if (R.schutz.t > R.schutz.dauer) R.schutz = null; }
      if (R.bahn) { R.bahn.t += dt; if (R.bahn.t > R.bahn.dauer) { R.bahn = null; R.heil = Math.max(R.heil, 0.8); } }

      // Die Dinge
      const sicher = R.schutz || R.turbo > 0 || R.bahn;
      const zieh = R.turbo > 0 ? 340 : 125;
      for (const o of R.dinge) {
        o.t += dt;
        const mit = o.art === "meteor" && !o.geloest && !o.eis ? 0 : R.v;
        o.x += (o.vx - mit) * dt; o.y += o.vy * dt; o.dreh += o.vd * dt;
        if (o.welle && !o.geloest) o.y = o.y0 + Math.sin(o.t * 2.1) * o.welle;
        if (o.art === "meteor" && !o.geloest && Math.random() < 0.5) funke(o.x + 30, o.y - 30, { farbe: eins(["#ff9a3c", "#ffd65a"]), vx: 120, vy: -200, gross: 40, dauer: 0.4 });
        if (o.geloest) { wegbringen(o, dt); continue; }
        const dx = o.x - R.x; const dy = o.y - R.y;
        if (o.art === "stern" || o.art === "kristall" || o.art === "herz") {
          const d = Math.hypot(dx * 0.8, dy);
          if (!R.ende && d < zieh) { const s = Math.min(1, dt * 11); o.x -= dx * s; o.y -= dy * s; }
          if (!R.ende && Math.abs(dx) < 105 && Math.abs(dy) < 78) {
            o.x = -999; spritz(R.x + dx, R.y + dy, 5, { farbe: o.art === "herz" ? "#ff8fbd" : o.art === "kristall" ? "#7fd0ff" : "#ffe27a", kraft: 230, gross: 26, dauer: 0.5 });
            if (o.art === "stern") { punkt(1, 0, 0); B.klang("stern"); }
            if (o.art === "kristall") { R.laden = [0, 0]; B.klang("kristall"); text(R.x, R.y - 120, "Magie voll!", "#c8efff"); }
            if (o.art === "herz") { R.herzen = Math.min(3, R.herzen + 1); bei.herzen(R.herzen); B.klang("herz"); }
          }
          continue;
        }
        if (o.art === "watte") { if (!R.ende && Math.abs(dx) < o.rx + 95 && Math.abs(dy) < o.ry + 55) { o.x = -999; punkt(1, R.x + 60, R.y - 90); B.klang("gutgemacht"); spritz(R.x + 60, R.y, 8, { farbe: ["#ff9fd2", "#ffd1ea"], kraft: 280, gross: 44 }); } continue; }
        if (o.art === "gewitter") gewittern(o, dt);
        if (o.lehrt && o.x < W * 0.66 && !o.gesagt) { o.gesagt = true; if (bei.lernen("zauber")) R.lehre = 7; }
        if (R.ende) continue;
        const nahX = Math.abs(dx - 12) / (o.rx + 84); const nahY = Math.abs(dy) / (o.ry + 40);
        if (o.eis) { if (nahX * nahX + nahY * nahY < 1.1) { loesen(o, "klirrt", 0); B.klang("klirr"); } continue; }
        const weit = R.schutz ? (R.schutz.art === "eis" ? 1.75 : 1.45) : R.turbo > 0 || R.bahn ? 1.5 : 1;
        if (nahX * nahX + nahY * nahY < weit) {
          if (!sicher) { autsch(o); continue; }
          if (R.schutz?.art === "eis" && istStein(o)) { einfrieren(o); B.klang("klirr"); continue; }
          loesen(o, R.schutz?.art === "feuer" ? (istWolke(o) ? "schmilzt" : "platzt") : R.schutz?.art === "eis" ? "schnee" : R.bahn && !R.schutz ? "glitzer" : istWolke(o) ? "weg" : "prallt");
          B.klang(R.schutz?.art === "feuer" ? "feuer" : "abprall");
          if (R.schutz) R.schutz.stoss = 0.3;
        }
      }
      R.dinge = R.dinge.filter((o) => o.x > -420 && o.x < W + 2600 && o.y < H + 500 && o.y > -900 && !(o.geloest && o.gt > 1.6));

      R.effekte.forEach((e) => { e.t += dt; e.upd(dt); });
      R.effekte = R.effekte.filter((e) => e.t < e.dauer);
      for (const p of R.funken) { p.t += dt; p.x += (p.vx - R.v * 0.3) * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - Math.min(1, dt * 1.4); }
      R.funken = R.funken.filter((p) => p.t < p.dauer);
      R.texte.forEach((q) => { q.t += dtEcht; }); R.texte = R.texte.filter((q) => q.t < 1);
      if (R.schutz?.art === "feuer" && Math.random() < 0.8) funke(R.x + zufall(-130, 20), R.y + zufall(-130, 40), { farbe: eins(["#ff8a2b", "#ffcf4a", "#ff5a2b"]), vx: -260, vy: zufall(-160, 60), gross: 60, dauer: 0.45 });
      if (Math.random() < 0.12) funke(W + 20, zufall(0, H), { farbe: LUFT.funke, vx: -R.v * 0.5, vy: zufall(-20, 20), gross: zufall(8, 18), dauer: 4 });
      bei.laden(R.laden.map((l, i) => 1 - l / R.voll[i]));
      if (R.ende && R.schluss > 1.5 && !R.fertig) { R.fertig = true; bei.ende(R.punkte); }
    }
    // Ein Feuerstein: Erst leuchtet seine Bahn auf (dort, wo das Tier gerade
    // fliegt), dann fällt er genau auf ihr herunter. Sie bleibt zu sehen, bis er
    // durch ist. Wer ausweicht, bekommt zwei Punkte.
    function feuerstein(w) {
      if (w.t < 0 || w.aus) return;
      if (w.x0 === undefined) { bei.lernen("meteor"); w.x0 = R.x + zufall(-60, 150) - ((R.y - FALL.oben) / FALL.vy) * FALL.vx; }
      if (w.t >= w.dauer && !w.stein && !R.ende) { w.stein = ding("meteor", w.x0, FALL.oben, { art: "meteor", vx: FALL.vx, vy: FALL.vy }); B.klang("sturm"); }
      const o = w.stein;
      if (R.ende || (o && (o.geloest || o.eis))) { w.aus = true; return; }
      if (o && !o.vorbei && o.y > R.y + 190) { o.vorbei = true; punkt(2, R.x + 40, R.y - 90); B.klang("gutgemacht"); }
      if (o && o.y > H + 150) w.aus = true;
    }
    const bahnX = (w, y) => w.x0 + ((y - FALL.oben) / FALL.vy) * FALL.vx;
    function wegbringen(o, dt) {
      o.gt += dt;
      if (o.geloest === "weg") { o.vx += 2600 * dt; o.y += Math.sin(o.t * 7) * 60 * dt; }
      else if (o.geloest === "faellt") { o.vy += 1500 * dt; o.vd = 2; }
      else if (o.geloest === "spuelt") { o.vx += 3000 * dt; o.vy += 700 * dt; o.vd = 4; }
      else if (o.geloest === "prallt") { if (!o.ab) { o.ab = true; o.vx = R.v + 900; o.vy = (o.y - R.y) * 3 + zufall(-160, 160); o.vd = 8; } }
      else if (o.geloest === "wirbelt" && o.um) { o.uw += 11 * dt; o.ur = Math.max(70, o.ur - 160 * dt) + (o.gt > 0.7 ? 1500 * dt * (o.gt - 0.5) : 0); o.x = o.um.wx + Math.cos(o.uw) * o.ur; o.y = o.um.wy + Math.sin(o.uw) * o.ur * 0.5 - o.gt * 180; o.dreh += 7 * dt; }
    }
    function gewittern(o, dt) {
      o.takt += dt; if (o.takt > 2.5) o.takt = 0;
      const an = o.takt > 1.95; o.warnt = o.takt > 1.15 && !an;
      if (an && !o.an) { R.blitz = 0.16; if (o.x < W + 100) B.klang("donner"); o.zacken = Array.from({ length: 8 }, () => zufall(-46, 46)); }
      o.an = an;
      if (an && !R.schutz && !(R.turbo > 0) && !R.bahn && !R.ende && Math.abs(o.x - R.x) < 105 && R.y > o.y && R.y < o.y + o.h * 0.4 + o.strahl) autsch(null);
    }

    // --- Zeichnen ---------------------------------------------------------------------
    // Die Kacheln stossen genau auf Pixelgrenzen aneinander: Überlappten sie,
    // stünde bei halb durchsichtigen Wolken ein feiner Strich im Himmel.
    function kachel(img, versatz, yUnten, hoehe) {
      if (!img) return;
      const glatt = (v) => Math.round(v * px) / px;
      const b = (img.width / img.height) * hoehe; let k = Math.floor(versatz / b); let xx = -(versatz - k * b);
      while (xx < W) { const l = glatt(xx); const r = glatt(xx + b); if (k % 2) { x.save(); x.translate(r, 0); x.scale(-1, 1); x.drawImage(img, 0, yUnten - hoehe, r - l, hoehe); x.restore(); } else x.drawImage(img, l, yUnten - hoehe, r - l, hoehe); xx += b; k += 1; }
    }
    const bewegt = () => (B.ruhig() ? 0.3 : 1);
    function mal() {
      x.setTransform(px, 0, 0, px, 0, 0);
      if (R.beben > 0 && !B.ruhig()) x.translate(Math.sin(R.beben * 80) * 14 * R.beben, Math.cos(R.beben * 66) * 12 * R.beben);
      kachel(himmel, R.weg * 0.1 * bewegt(), H, H);
      x.globalAlpha = 0.6; kachel(bankFern, R.weg * 0.34 * bewegt(), H + 20, 270); x.globalAlpha = 1;
      if (R.bahn) bahnMalen();
      for (const w of R.warnungen) warnungMalen(w);
      for (const o of R.dinge) if (o.x > -400 && o.x < W + 400) dingMalen(o);
      if (R.turbo > 0) tempoLinien();
      const schild = R.schutz && (R.schutz.dauer - R.schutz.t > 1.3 || Math.floor(R.schutz.t * 9) % 2 === 0);
      if (tier === "einhorn") spurMalen();
      if (schild && R.schutz.art === "feuer") { const p = 1 + Math.sin(R.t * 12) * 0.05; x.globalAlpha = 0.65; x.drawImage(punktBild("#ff7a2b"), R.x - 250 * p, R.y - 240 * p, 470 * p, 430 * p); x.globalAlpha = 1; }
      if (!(R.heil > 0 && !R.ende && Math.floor(R.heil * 9) % 2)) tierHin();
      if (schild) schildMalen();
      R.effekte.forEach((e) => e.mal());
      for (const p of R.funken) {
        const u = p.t / p.dauer; const g = p.gross * (1 - u * 0.45); x.globalAlpha = Math.min(1, (1 - u) * 1.6);
        if (p.dreh) { x.save(); x.translate(p.x, p.y); x.rotate(p.w + p.dreh * p.t); x.drawImage(p.bild, -g / 2, -g / 2, g, g); x.restore(); } else x.drawImage(p.bild, p.x - g / 2, p.y - g / 2, g, g);
      }
      x.globalAlpha = 0.95; kachel(bankNah, R.weg * 1.15 * bewegt(), H + 320, 430); x.globalAlpha = 1;
      if (R.blitz > 0 && !B.ruhig()) { x.globalAlpha = R.blitz * 2.2; x.fillStyle = "#f3ecff"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
      x.textAlign = "center"; x.font = "900 54px Inter, system-ui, sans-serif"; x.lineJoin = "round";
      for (const q of R.texte) { x.globalAlpha = Math.min(1, (1 - q.t) * 2.5); x.lineWidth = 11; x.strokeStyle = "rgba(40,24,84,0.75)"; const yy = q.y - 40 - q.t * 90; x.strokeText(q.wort, q.x, yy); x.fillStyle = q.farbe; x.fillText(q.wort, q.x, yy); }
      x.globalAlpha = 1;
    }
    // Das Einhorn zieht eine Bahn aus Sternenlicht hinter sich her.
    function spurLegen(dt) {
      for (const q of R.spur) q.x -= R.v * dt;
      if (!R.spur.length || R.x - 120 - R.spur[R.spur.length - 1].x > 16) R.spur.push({ x: R.x - 104, y: R.y + 74 });
      while (R.spur.length && (R.spur[0].x < R.x - 760 || R.spur.length > 60)) R.spur.shift();
      if (Math.random() < 0.3) funke(R.x - 120, R.y + zufall(60, 110), { farbe: eins(B.BAND), vx: -120, vy: zufall(-30, 60), gross: zufall(18, 34), dauer: 0.9 });
    }
    function spurMalen() {
      const n = R.spur.length; if (n < 3) return;
      x.lineCap = "butt"; x.lineWidth = 15;
      B.BAND.forEach((farbe, i) => {
        const v = (i - 2) * 13; const y = (q) => q.y + v + Math.sin(q.x * 0.012 + R.t * 5) * 6;
        const g = x.createLinearGradient(R.spur[0].x, 0, R.spur[n - 1].x, 0); g.addColorStop(0, `${farbe}00`); g.addColorStop(1, `${farbe}c8`);
        x.strokeStyle = g; x.beginPath(); x.moveTo(R.spur[0].x, y(R.spur[0]));
        for (let k = 1; k < n; k += 1) x.lineTo(R.spur[k].x, y(R.spur[k]));
        x.stroke();
      });
    }
    function tierHin() {
      if (!frames) return;
      const n = frames.length; const i = ((Math.floor((R.phase / 6.2832) * n) % n) + n) % n; const F = B.RAHMEN;
      x.save(); x.translate(R.x, R.y + Math.sin(R.phase) * -7); x.rotate(R.neig + (R.ende ? Math.sin(R.schluss * 3) * 0.05 : 0));
      const satz = R.schutz?.art === "feuer" && feuerFrames ? feuerFrames : frames;
      x.drawImage(satz[i], (F.x - 0.5) * BREIT, (F.y - 0.47) * BREIT, F.w * BREIT, F.h * BREIT); x.restore();
    }
    function dingMalen(o) {
      const breite = Math.round(o.w); let img;
      if (o.art === "watte") img = vorrat.get(`watte${o.bild}|${breite}`) || skaliert(`watte${o.bild}`, breite, B.getoent(o.bild, "rgba(255, 188, 226, 0.84)"));
      else img = skaliert(o.bild, breite);
      if (!img) return;
      let yy = o.y; let g = 1; let a = 1;
      if (o.schwebt) yy += Math.sin(o.t * 1.7) * o.schwebt;
      if (o.art === "stern") { g = 1 + Math.sin(R.t * 5 + o.x * 0.01) * 0.07; }
      if (o.art === "kristall" || o.art === "herz") { yy += Math.sin(o.t * 3) * 12; x.globalAlpha = 0.55; x.drawImage(punktBild(o.art === "herz" ? "#ff8fbd" : "#7fd0ff"), o.x - 95, yy - 95, 190, 190); x.globalAlpha = 1; }
      if (o.geloest) {
        const u = o.gt;
        if (o.geloest === "platzt" || o.geloest === "klirrt" || o.geloest === "glitzer") { a = Math.max(0, 1 - u * 9); g = 1 + u * 1.5; }
        else if (o.geloest === "schmilzt") { a = Math.max(0, 1 - u * 1.8); g = 1 - u * 0.5; yy += u * 90; }
        else if (o.geloest === "schnee") { a = Math.max(0, 1 - u * 2.2); }
        else if (o.geloest === "weg") { a = Math.max(0, 1 - u * 1.3); g = 1 + u * 0.3; }
        else if (o.geloest === "wirbelt") { g = Math.max(0, 1 - u * 0.6); a = Math.max(0, 1 - Math.max(0, u - 0.9) * 2); }
        if (a <= 0) return;
      }
      const h = (o.w * img.height) / img.width;
      if (o.art === "gewitter" && !o.geloest) blitzMalen(o, yy, h);
      x.globalAlpha = a;
      if (o.dreh || g !== 1) { x.save(); x.translate(o.x, yy); if (o.dreh) x.rotate(o.dreh); x.scale(g, g); x.drawImage(img, -o.w / 2, -h / 2, o.w, h); x.restore(); }
      else if (o.art === "meteor") x.drawImage(img, o.x - o.w * 0.36, yy - h * 0.66, o.w, h);
      else x.drawImage(img, o.x - o.w / 2, yy - h / 2, o.w, h);
      if (o.eis && !o.geloest) { const e = skaliert("eis", 260); const b = Math.max(o.w, h) * 1.22; if (e) { x.globalAlpha = 0.72; x.drawImage(e, o.x - b / 2, yy - b * 0.48, b, b * 0.95); } }
      x.globalAlpha = 1;
    }
    function blitzMalen(o, yy, h) {
      const oben0 = yy + h * 0.3; const bis = o.y + h * 0.4 + o.strahl;
      if (o.warnt) { x.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(o.t * 16)); x.strokeStyle = "#ffe36b"; x.lineWidth = 7; x.setLineDash([20, 24]); x.beginPath(); x.moveTo(o.x, oben0); x.lineTo(o.x, bis); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
      if (!o.an || !o.zacken) return;
      const zug = () => { x.beginPath(); x.moveTo(o.x, oben0); o.zacken.forEach((z, i) => x.lineTo(o.x + (i === 7 ? 0 : z), zwischen(oben0, bis, (i + 1) / 8))); x.stroke(); };
      x.lineJoin = "round"; x.lineCap = "round"; x.globalAlpha = 0.45; x.strokeStyle = "#ffe36b"; x.lineWidth = 46; zug(); x.globalAlpha = 1; x.lineWidth = 19; x.strokeStyle = "#fff08a"; zug(); x.lineWidth = 7; x.strokeStyle = "#ffffff"; zug();
    }
    function warnungMalen(w) {
      if (w.t < 0) return;
      const p = Math.abs(Math.sin(w.t * 8));
      if (w.schraeg) {
        if (w.x0 === undefined) return;
        const strich = (breit, farbe, a) => { x.globalAlpha = a; x.strokeStyle = farbe; x.lineWidth = breit; x.beginPath(); x.moveTo(bahnX(w, -80), -80); x.lineTo(bahnX(w, H + 80), H + 80); x.stroke(); };
        const auf = Math.min(1, w.t * 5);
        x.lineCap = "butt"; strich(150 * auf, "#ff7a2b", w.stein ? 0.2 : 0.16 + 0.12 * p);
        x.setLineDash([30, 26]); x.lineDashOffset = -w.t * 240; strich(9, "#fff0b8", w.stein ? 0.55 : 0.55 + 0.4 * p); x.setLineDash([]); x.lineDashOffset = 0; x.globalAlpha = 1;
        return;
      }
      const wx = W - 66; const g = 1 + p * 0.14;
      x.save(); x.translate(wx, w.y); x.scale(g, g); x.fillStyle = "#ff4f5e"; x.strokeStyle = "#fff"; x.lineWidth = 7; x.lineJoin = "round";
      x.beginPath(); x.moveTo(-52, 0); x.lineTo(24, -46); x.lineTo(24, 46); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = "#fff"; x.fillRect(-4, -20, 11, 24); x.beginPath(); x.arc(1.5, 17, 6.5, 0, 7); x.fill(); x.restore();
    }
    function tempoLinien() {
      x.strokeStyle = "#ffffff"; x.lineCap = "round";
      for (let i = 0; i < 16; i += 1) { const yy = ((i * 0.618) % 1) * H; const l = 180 + (i % 4) * 110; const xx = W + 200 - ((R.t * 2300 + i * 377) % (W + 700)); x.globalAlpha = 0.4; x.lineWidth = 5 + (i % 3) * 3; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + l, yy); x.stroke(); }
      x.globalAlpha = 1;
    }
    function bahnMalen() {
      const b = R.bahn; const hin = R.weg - b.weg0; const a = Math.min(1, b.t * 3, (b.dauer - b.t) * 2); x.lineCap = "round"; x.lineJoin = "round";
      BUNT.forEach((f, i) => { x.strokeStyle = f; x.globalAlpha = 0.8 * a; x.lineWidth = 19; x.beginPath(); let los = false; for (let d = 0; d <= Math.min(b.lang, b.t * 2600); d += 40) { const xx = b.x0 + d - hin; if (xx < -80 || xx > W + 80) continue; const yy = bahnY(d) + 62 + i * 17; if (los) x.lineTo(xx, yy); else { x.moveTo(xx, yy); los = true; } } x.stroke(); });
      x.globalAlpha = 1;
    }
    function schildMalen() {
      const s = R.schutz; if (s.stoss) s.stoss = Math.max(0, s.stoss - 0.016);
      const auf = Math.min(1, s.t * 5); const p = auf * (1 + Math.sin(R.t * 5) * 0.02 + (s.stoss || 0) * 0.4); const cx = R.x + 8; const cy = R.y - 34;
      if (s.art === "blase" || s.art === "eis") {
        const r = 208 * p; const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
        const [i, m, k] = s.art === "blase" ? ["rgba(255,255,255,0.12)", "rgba(120,205,255,0.16)", "rgba(120,215,255,0.75)"] : ["rgba(255,255,255,0.2)", "rgba(200,242,255,0.18)", "rgba(225,250,255,0.85)"];
        g.addColorStop(0, i); g.addColorStop(0.78, m); g.addColorStop(1, k); x.fillStyle = g; x.beginPath();
        if (s.art === "blase") x.arc(cx, cy, r, 0, 7);
        else for (let e = 0; e < 8; e += 1) { const w = e * 0.7854 + 0.39; x.lineTo(cx + Math.cos(w) * r * 1.05, cy + Math.sin(w) * r * 1.05); }
        x.closePath(); x.fill(); x.strokeStyle = s.art === "blase" ? "rgba(235,250,255,0.95)" : "#ffffff"; x.lineWidth = 6; x.stroke();
        if (s.art === "blase") { x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 13; x.lineCap = "round"; x.beginPath(); x.arc(cx, cy, r * 0.84, -2.7, -2.05); x.stroke(); }
        else for (let e = 0; e < 6; e += 1) { const w = e * 1.047 + R.t * 1.3; x.drawImage(punktBild("#ffffff", "flocke"), cx + Math.cos(w) * r - 26, cy + Math.sin(w) * r - 26, 52, 52); }
      }
      if (s.art === "bogen") {
        x.lineCap = "round";
        BUNT.forEach((f, i) => { x.strokeStyle = f; x.globalAlpha = 0.9; x.lineWidth = 17; x.beginPath(); x.arc(cx - 10, cy, (238 - i * 16) * p, -1.15, 1.15); x.stroke(); });
        x.globalAlpha = 0.2; x.fillStyle = "#ffffff"; x.beginPath(); x.arc(cx - 10, cy, 150 * p, 0, 7); x.fill(); x.globalAlpha = 1;
      }
    }

    // --- Finger und Tasten ----------------------------------------------------------
    // Der Finger darf überall liegen: Es zählt, wohin er zieht.
    const runter = (e) => {
      if (R.finger && R.finger.id !== e.pointerId) return;
      e.preventDefault();
      try { leinwand.setPointerCapture(e.pointerId); } catch { /* egal */ }
      R.finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; R.tx = R.x; R.ty = R.y;
      bei.beruehrt();
    };
    const zug = (e) => {
      if (!R.finger || R.finger.id !== e.pointerId) return;
      const s = (W / leinwand.clientWidth) * 1.25;
      R.tx = klemm(R.tx + (e.clientX - R.finger.x) * s, 150, W * 0.74); R.ty = klemm(R.ty + (e.clientY - R.finger.y) * s, H * 0.1, H * 0.87);
      R.finger.x = e.clientX; R.finger.y = e.clientY;
      if (!R.gezogen) { R.gezogen = 0; } R.gezogen += 1; if (R.gezogen === 6) bei.gezogen();
    };
    const hoch = (e) => { if (R.finger?.id === e.pointerId) R.finger = null; };
    const taste = (e) => { if (e.key.startsWith("Arrow")) { e.preventDefault(); R.tasten.add(e.key); bei.gezogen(); } };
    const tasteAuf = (e) => R.tasten.delete(e.key);
    leinwand.addEventListener("pointerdown", runter); leinwand.addEventListener("pointermove", zug);
    leinwand.addEventListener("pointerup", hoch); leinwand.addEventListener("pointercancel", hoch); leinwand.addEventListener("lostpointercapture", hoch);
    window.addEventListener("keydown", taste); window.addEventListener("keyup", tasteAuf);

    // --- Der Lauf --------------------------------------------------------------------
    let zuletzt = 0; let mass = 0; let zaehler = 0; let neuMass = 0;
    function bildLauf(jetzt) {
      if (!lebt) return;
      anim = window.requestAnimationFrame(bildLauf);
      const dt = Math.min(0.05, (jetzt - (zuletzt || jetzt)) / 1000); zuletzt = jetzt;
      if (pause) return;
      schritt(dt); mal();
      // Zu langsam? Dann ein wenig gröber zeichnen – flüssig geht vor scharf.
      if (dt > 0 && dt < 0.05) { mass += dt; zaehler += 1; }
      if (zaehler === 120) { if (mass / 120 > 0.0225 && guete > 0.6) { guete *= 0.82; masse(); } mass = 0; zaehler = 0; }
    }
    const neu = () => { window.clearTimeout(neuMass); neuMass = window.setTimeout(() => { if (lebt) { masse(); if (pause) mal(); } }, 120); };
    window.addEventListener("resize", neu);
    masse(); R.y = H * 0.46; R.ty = R.y; R.x = Math.min(330, W * 0.3); R.tx = R.x;
    mal();
    anim = window.requestAnimationFrame(bildLauf);

    return {
      R, zaubern, hilft,
      groesse: () => ({ W, H, px, guete }),
      schritt: (dt) => schritt(dt), malen: mal, // für die Prüfung
      menue: (an) => { R.menue = an; if (an) R.lehre = 0; },
      halt: () => { pause = true; }, weiter: () => { pause = false; zuletzt = 0; },
      heilen: () => { R.herzen = 3; R.heil = 2; bei.herzen(3); },
      stop: () => {
        lebt = false; window.cancelAnimationFrame(anim); window.clearTimeout(neuMass);
        window.removeEventListener("resize", neu); window.removeEventListener("keydown", taste); window.removeEventListener("keyup", tasteAuf);
        leinwand.removeEventListener("pointerdown", runter); leinwand.removeEventListener("pointermove", zug);
      },
    };
  }

  window.HimmelFlug = { MAGIEN, STUFEN, HIMMEL, ZIEL, alleBilder, starten };
})();
