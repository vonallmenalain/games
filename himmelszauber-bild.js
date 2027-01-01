/*
 * himmelszauber-bild.js – Bilder, Tiere, Stimme und Klänge von «Himmelmagie».
 * ---------------------------------------------------------------------------
 * Das Tier wird aus Schichten zusammengesetzt (bilder/himmelszauber/):
 *
 *   flug-…   im Fluggalopp          steh-…   stehend, im Stall
 *   -koerper, -schweif, -maehne, -sattel, -zaum
 *   fluegel-pegasus, fluegel-alihorn, horn, reiterin-…, reiter-…, ritter-…
 *
 * Pegasus hat Flügel, das Alihorn Flügel und Horn. Das Einhorn hat nur sein
 * Horn: Sein Zauberband (zauberband) trägt es durch die Luft.
 *
 * Mähne und Schweif liegen als Grautöne da (0 dunkelste Strähne, 128 die Farbe
 * selbst, 255 Glanzlicht) und bekommen hier ihre Farbe. Sattel und Zaumzeug
 * sind grün gemalt und werden umgefärbt; Schnallen und Bügel bleiben golden.
 *
 * Alle Masse eines Tiers sind Anteile seines Bildes (0 … 1, quadratisch).
 */
(() => {
  const STAND = "?v=5";
  const ORDNER = "bilder/himmelszauber/";
  const url = (name) => `${ORDNER}${name}.webp${STAND}`;
  const kids = () => window.LernappKids;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // --- Laden -------------------------------------------------------------------
  const bilder = new Map();
  function lade(name) {
    if (bilder.has(name)) return bilder.get(name).p;
    const eintrag = { img: null, p: null };
    eintrag.p = new Promise((ok) => {
      const img = new Image();
      img.decoding = "async";
      let versuch = 0;
      img.onload = () => { eintrag.img = img; ok(img); };
      // Ein Bild darf beim ersten Mal hängen bleiben (Zug, Tunnel).
      img.onerror = () => { versuch += 1; if (versuch > 3) { bilder.delete(name); ok(null); } else window.setTimeout(() => { img.src = `${url(name)}&n=${versuch}`; }, 700 * versuch); };
      img.src = url(name);
    });
    bilder.set(name, eintrag);
    return eintrag.p;
  }
  const bild = (name) => bilder.get(name)?.img || null;
  const ladeAlle = (namen) => Promise.all(namen.map(lade));

  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // --- Farben ------------------------------------------------------------------
  const HAARE = [
    { id: "rosa", farben: ["#ff5fb0"] },
    { id: "rot", farben: ["#f0353f"] },
    { id: "orange", farben: ["#ff8a2a"] },
    { id: "gold", farben: ["#ffc93c"] },
    { id: "gruen", farben: ["#35c46a"] },
    { id: "tuerkis", farben: ["#22c8c4"] },
    { id: "blau", farben: ["#3a7bff"] },
    { id: "lila", farben: ["#9a52f0"] },
    { id: "schwarz", farben: ["#34313f"] },
    { id: "weiss", farben: ["#e9e6f4"] },
    { id: "regenbogen", farben: ["#ff4d6d", "#ff9f1c", "#ffe14d", "#43d17a", "#3aa7ff", "#a05cf5"] },
    { id: "eisblume", farben: ["#e6f7ff", "#7fd4ff", "#8f7bff"] },
  ];
  const LEDER = [
    { id: "braun", farbe: "#8a4b23" },
    { id: "schwarz", farbe: "#2f2c38" },
    { id: "rot", farbe: "#c9243a" },
    { id: "rosa", farbe: "#ee5fa7" },
    { id: "blau", farbe: "#2b62d9" },
    { id: "tuerkis", farbe: "#12a5a0" },
  ];
  const zahl = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const misch = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const verlauf = (farben) => (farben.length > 1 ? `linear-gradient(100deg, ${farben.join(", ")})` : farben[0]);

  const fertig = new Map();
  function haar(name, id) {
    const schluessel = `${name}|${id}`;
    if (fertig.has(schluessel)) return fertig.get(schluessel);
    const img = bild(name);
    if (!img) return null;
    const farben = (HAARE.find((h) => h.id === id) || HAARE[0]).farben.map(zahl);
    const c = leinwand(img.naturalWidth, img.naturalHeight);
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    const p = d.data;
    // Wo das Haar liegt – ein Farbverlauf soll es ganz durchlaufen.
    let links = c.width; let rechts = 0; let oben = c.height; let unten = 0;
    for (let i = 3; i < p.length; i += 4 * 7) if (p[i] > 60) { const q = (i - 3) / 4; const xx = q % c.width; const yy = (q / c.width) | 0; if (xx < links) links = xx; if (xx > rechts) rechts = xx; if (yy < oben) oben = yy; if (yy > unten) unten = yy; }
    const tafel = [];
    const STUFEN = farben.length > 1 ? 64 : 1;
    for (let s = 0; s < STUFEN; s += 1) {
      const lage = STUFEN > 1 ? (s / (STUFEN - 1)) * (farben.length - 1) : 0;
      const von = Math.min(farben.length - 1, Math.floor(lage));
      const grund = misch(farben[von], farben[Math.min(farben.length - 1, von + 1)], lage - von);
      const dunkel = grund.map((v, i) => v * 0.34 + [10, 4, 22][i]);
      const hell = misch(grund, [255, 255, 255], 0.72);
      const reihe = new Uint8ClampedArray(256 * 3);
      for (let g = 0; g < 256; g += 1) { const f = g < 128 ? misch(dunkel, grund, g / 128) : misch(grund, hell, (g - 128) / 127); reihe.set(f, g * 3); }
      tafel.push(reihe);
    }
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      let r = tafel[0];
      if (STUFEN > 1) {
        const q = i / 4; const xx = q % c.width; const yy = (q / c.width) | 0;
        // Haar fällt immer von rechts oben nach links unten.
        const u = ((yy - oben) / (unten - oben) + 1 - (xx - links) / (rechts - links) - 0.1) / 1.8;
        r = tafel[Math.max(0, Math.min(STUFEN - 1, Math.round(u * (STUFEN - 1))))];
      }
      const g = p[i] * 3;
      p[i] = r[g]; p[i + 1] = r[g + 1]; p[i + 2] = r[g + 2];
    }
    x.putImageData(d, 0, 0);
    fertig.set(schluessel, c);
    return c;
  }

  function leder(name, id) {
    const schluessel = `${name}|${id}`;
    if (fertig.has(schluessel)) return fertig.get(schluessel);
    const img = bild(name);
    if (!img) return null;
    const grund = zahl((LEDER.find((l) => l.id === id) || LEDER[0]).farbe);
    const hell = misch(grund, [255, 255, 255], 0.6);
    const c = leinwand(img.naturalWidth, img.naturalHeight);
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const r = p[i]; const g = p[i + 1]; const b = p[i + 2];
      const gruen = g - Math.max(r, b);
      if (gruen < 12) continue;
      const wie = Math.min(1, (gruen - 12) / 26);
      // Wie hell das Grün war: 0.6 ist die Farbe selbst, darüber glänzt es.
      const l = (g + Math.min(r, b)) / 255 / 0.62;
      const neu = l < 1 ? grund.map((v) => v * (0.25 + 0.75 * l)) : misch(grund, hell, Math.min(1, (l - 1) * 1.5));
      for (let k = 0; k < 3; k += 1) p[i + k] += (neu[k] - p[i + k]) * wie;
    }
    x.putImageData(d, 0, 0);
    fertig.set(schluessel, c);
    return c;
  }

  // Dasselbe Bild, eingefärbt: die hinteren Flügel dunkler, die Wolken der
  // Zuckerwatte rosa.
  function getoent(name, farbe, art = "source-atop") {
    const schluessel = `${name}|${farbe}|${art}`;
    if (fertig.has(schluessel)) return fertig.get(schluessel);
    const img = bild(name);
    if (!img) return null;
    const c = leinwand(img.naturalWidth, img.naturalHeight);
    const x = c.getContext("2d");
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = art;
    x.fillStyle = farbe;
    x.fillRect(0, 0, c.width, c.height);
    if (art !== "source-atop") { x.globalCompositeOperation = "destination-in"; x.drawImage(img, 0, 0); }
    fertig.set(schluessel, c);
    return c;
  }

  // Der Flügel aus Feuer: von der Wurzel zur Spitze weiss, gelb, orange, rot.
  // Dem Einhorn wachsen dafür für ein paar Sekunden welche.
  function glut(tier) {
    const schluessel = `glut|${tier}`;
    if (fertig.has(schluessel)) return fertig.get(schluessel);
    const img = bild(`fluegel-${FLUEGEL[tier] || "pegasus"}`);
    if (!img) return null;
    const w = img.naturalWidth; const h = img.naturalHeight;
    const c = leinwand(w, h); const x = c.getContext("2d");
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = "multiply";
    const g = x.createLinearGradient(w, 0, 0, h * 0.4);
    g.addColorStop(0, "#fff3b0"); g.addColorStop(0.35, "#ffc93a"); g.addColorStop(0.7, "#ff7a1f"); g.addColorStop(1, "#ff3b16");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = "destination-in"; x.drawImage(img, 0, 0);
    fertig.set(schluessel, c);
    return c;
  }

  // --- Das Tier ----------------------------------------------------------------
  const TIERE = { pegasus: "Pegasus", alihorn: "Alihorn", einhorn: "Einhorn" };
  const FLUEGEL = { pegasus: "pegasus", alihorn: "alihorn" };
  const MIT_HORN = new Set(["alihorn", "einhorn"]);
  // sitz: wo im Bild gesessen wird; hoehe: wie gross neben dem Tier.
  const REITER = {
    1: { bild: "reiterin-1", wort: "Reiterin", sie: true, sitz: [0.36, 0.725], hoehe: 0.45 },
    2: { bild: "reiterin-2", wort: "Reiterin", sie: true, sitz: [0.53, 0.7], hoehe: 0.435 },
    3: { bild: "reiterin-3", wort: "Reiterin", sie: true, sitz: [0.36, 0.72], hoehe: 0.45 },
    8: { bild: "reiter-1", wort: "Reiter", sie: false, sitz: [0.37, 0.715], hoehe: 0.44 },
    4: { bild: "reiterin-4", wort: "Ritterin", sie: true, sitz: [0.52, 0.715], hoehe: 0.45 },
    5: { bild: "ritter-1", wort: "Ritter", sie: false, sitz: [0.52, 0.715], hoehe: 0.45 },
    6: { bild: "ritter-2", wort: "Ritter", sie: false, sitz: [0.52, 0.715], hoehe: 0.45 },
    7: { bild: "ritter-3", wort: "Ritter", sie: false, sitz: [0.52, 0.715], hoehe: 0.45 },
  };
  const REIHE = [1, 2, 3, 8, 4, 5, 6, 7]; // so stehen sie im Stall
  const POSEN = {
    flug: {
      horn: [0.775, 0.24, 0.66, 0.17], sitz: [0.468, 0.432], nah: [0.562, 0.452], fern: [0.6, 0.43], laenge: 0.62,
    },
    steh: {
      horn: [0.768, 0.2, 0.52, 0.165], sitz: [0.455, 0.385], nah: [0.545, 0.42], fern: [0.565, 0.4], laenge: 0.5,
    },
  };
  const namenFuer = (pose, tier, look) => [
    `${pose}-koerper`, `${pose}-schweif`, `${pose}-maehne`, `fluegel-${FLUEGEL[tier] || "pegasus"}`,
    ...(MIT_HORN.has(tier) ? ["horn"] : []),
    ...(look.sattel ? [`${pose}-sattel`] : []), ...(look.zaum ? [`${pose}-zaum`] : []),
    ...(REITER[look.reiter] ? [REITER[look.reiter].bild] : []),
  ];

  // Ein Flügel als Kette kurzer Stücke: Die Spitze schwingt nach.
  function fluegel(x, img, [wx, wy], laenge, winkel, biegung, stauch) {
    if (!img) return;
    const w = img.width || img.naturalWidth; const h = img.height || img.naturalHeight;
    const N = 14;
    const hoch = (laenge * h) / w;
    let px = wx; let py = wy;
    for (let i = 0; i < N; i += 1) {
      const a = winkel + biegung * (i / (N - 1)) ** 1.3;
      const teil = laenge / N;
      x.save();
      x.translate(px, py);
      x.rotate(a);
      x.scale(1, stauch);
      const zu = i < N - 1 ? teil * 0.16 : 0;
      const sx = w - (w * (i + 1)) / N - (zu / laenge) * w;
      x.drawImage(img, Math.max(0, sx), 0, w / N + (zu / laenge) * w, h, -teil - zu, -hoch * 0.5, teil + zu + teil * 0.02, hoch);
      x.restore();
      px -= Math.cos(a) * teil; py -= Math.sin(a) * teil;
    }
  }
  // Haar weht: senkrechte (Flug) oder waagrechte (Stall) Streifen, die an der
  // Wurzel stillstehen.
  function wehen(x, img, { von, bis, fest, weite, phase, quer }) {
    if (!img) return;
    const N = 30;
    const S = img.width;
    for (let i = 0; i < N; i += 1) {
      const a = von + ((bis - von) * i) / N; const b = von + ((bis - von) * (i + 1)) / N;
      const mitte = (a + b) / 2;
      const u = Math.max(0, Math.min(1, Math.abs(mitte - fest) / Math.abs((fest - von > bis - fest ? von : bis) - fest)));
      const los = mitte < fest === fest - von > bis - fest ? u : 0;
      const weg = weite * los ** 1.5 * Math.sin(phase - los * 3.6);
      const n = 0.0016;
      if (quer) x.drawImage(img, a * S, 0, (b - a + n) * S, S, a, weg, b - a + n, 1);
      else x.drawImage(img, 0, a * S, S, (b - a + n) * S, weg, a, 1, b - a + n);
    }
  }

  /*
   * Was das Einhorn ohne Flügel trägt: ein Band aus Sternenlicht, das sich um
   * seinen Leib windet, Licht unter den Hufen und ein leuchtendes Horn. Alles
   * läuft in einem Flügelschlag (phase 0 … 2π) einmal rund.
   */
  const BAND = ["#ff8fd0", "#ffd45e", "#7ff0d2", "#7fc4ff", "#c79bff"];
  const HUFE = [[0.115, 0.77], [0.2, 0.8], [0.797, 0.705], [0.935, 0.645]];
  const lichter = new Map();
  function licht(farbe) {
    if (lichter.has(farbe)) return lichter.get(farbe);
    const c = leinwand(96, 96); const x = c.getContext("2d");
    const g = x.createRadialGradient(48, 48, 0, 48, 48, 47);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.2, farbe); g.addColorStop(1, `${farbe}00`);
    x.fillStyle = g; x.fillRect(0, 0, 96, 96);
    lichter.set(farbe, c);
    return c;
  }
  const schein = (x, farbe, mx, my, r, a = 1) => { x.globalAlpha = a; x.drawImage(licht(farbe), mx - r, my - r, r * 2, r * 2); x.globalAlpha = 1; };
  function funkelstern(x, mx, my, r, a = 1) {
    x.globalAlpha = a; x.fillStyle = "#ffffff"; x.beginPath();
    for (let i = 0; i < 8; i += 1) { const w = i * 0.7854; const q = i % 2 ? r * 0.26 : r; x.lineTo(mx + Math.cos(w) * q, my + Math.sin(w) * q); }
    x.closePath(); x.fill(); x.globalAlpha = 1;
  }
  // vorn: nur, was vor dem Leib liegt; sonst nur, was dahinter liegt.
  function zauberband(x, phase, vorn, staerke) {
    const N = 90; const RUNDEN = 2.5;
    const ort = (u) => { const w = u * RUNDEN * 6.2832 - phase; return [0.16 + u * 0.6, 0.53 - u * 0.1 + Math.sin(w) * (0.17 - 0.035 * u), Math.cos(w)]; };
    x.lineCap = "round";
    for (let i = 0; i < N; i += 1) {
      const u = i / N; const [ax, ay, tief] = ort(u); if (tief > 0 !== vorn) continue;
      const [bx, by] = ort((i + 1.25) / N);
      const rand = Math.min(1, u * 5, (1 - u) * 5);
      const farbe = BAND[Math.floor(u * 4.99)];
      x.globalAlpha = staerke * rand * (vorn ? 0.36 : 0.26); x.strokeStyle = farbe; x.lineWidth = 0.034; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      x.globalAlpha = staerke * rand * (vorn ? 0.95 : 0.5); x.strokeStyle = "#fffbe8"; x.lineWidth = 0.008; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
    }
    x.globalAlpha = 1;
    for (let i = 0; i < 7; i += 1) {
      const [sx, sy, tief] = ort((i + 0.5) / 7); if (tief > 0 !== vorn) continue;
      schein(x, BAND[i % 5], sx, sy, 0.05, staerke * 0.8); funkelstern(x, sx, sy, 0.021 + 0.006 * Math.sin(phase + i * 2), staerke);
    }
  }
  function hufLicht(x, phase, staerke) {
    HUFE.forEach(([hx, hy], i) => {
      const p = 0.5 + 0.5 * Math.sin(phase + i * 1.6);
      schein(x, BAND[(i * 2) % 5], hx, hy + 0.025, 0.085 + 0.03 * p, staerke * 0.9);
      for (let k = 0; k < 2; k += 1) { const u = (phase / 6.2832 + i * 0.27 + k * 0.5) % 1; funkelstern(x, hx - 0.02 - u * 0.1, hy + 0.03 + u * 0.09 * (k ? 1 : 0.5), 0.02 * (1 - u), staerke * (1 - u)); }
    });
  }
  function hornLicht(x, P, phase, staerke) {
    const [hx, hy, w, l] = P.horn; const p = 0.5 + 0.5 * Math.sin(phase * 2);
    const [sx, sy] = [hx + Math.sin(w) * l * 0.86, hy - Math.cos(w) * l * 0.86];
    schein(x, "#ffe27a", sx, sy, 0.12 + 0.03 * p, staerke * 0.85); funkelstern(x, sx, sy, 0.045 + 0.018 * p, staerke);
  }

  /*
   * tierMalen(ctx, tier, look, pose, phase, { schlag }): malt das Tier in die
   * Fläche 0 … 1 (der Aufrufer schiebt und vergrössert). phase läuft 0 … 2π je
   * Flügelschlag; schlag 0 lässt die Flügel fast ruhen. Beim Einhorn ist es
   * die Kraft seines Zaubers: Im Stall leuchtet nur das Horn.
   */
  function tierMalen(x, tier, look, pose, phase, { schlag = 1, feuer = false } = {}) {
    const P = POSEN[pose];
    const flug = pose === "flug";
    const eigene = FLUEGEL[tier];
    const img = feuer ? glut(tier) : eigene ? bild(`fluegel-${eigene}`) : null;
    const zauber = eigene ? 0 : flug ? 1 : Math.max(0, Math.min(1, (schlag - 1) / 2));
    const auf = Math.sin(phase); // 1 oben, -1 unten
    const mitte = flug ? 0.42 : 0.36;
    const hub = (flug ? 0.62 : 0.1) * schlag + (flug ? 0 : 0.03);
    const winkel = mitte + hub * auf;
    const biegung = -Math.cos(phase) * (flug ? 0.55 : 0.08) * Math.max(0.2, schlag) + (flug ? -0.1 : -0.42);
    const stauch = flug ? 0.86 + 0.14 * Math.abs(auf) : 0.82;
    const gross = P.laenge * (feuer ? 1.22 : 1);
    if (zauber > 0.02 && flug) zauberband(x, phase, false, zauber);
    fluegel(x, feuer || !eigene ? img : getoent(`fluegel-${eigene}`, "rgba(70, 60, 130, 0.26)"), P.fern, gross * 0.94, winkel + 0.16, biegung, stauch);
    const haarPhase = phase * (flug ? 1 : 1);
    if (flug) wehen(x, haar("flug-schweif", look.schweif), { von: 0, bis: 0.36, fest: 0.33, weite: 0.03, phase: haarPhase, quer: true });
    else wehen(x, haar("steh-schweif", look.schweif), { von: 0.38, bis: 0.84, fest: 0.42, weite: 0.014, phase: haarPhase, quer: false });
    if (zauber > 0.02 && flug) hufLicht(x, phase, zauber);
    const k = bild(`${pose}-koerper`);
    if (k) x.drawImage(k, 0, 0, 1, 1);
    if (MIT_HORN.has(tier) && bild("horn")) {
      const h = bild("horn"); const [hx, hy, w, l] = P.horn;
      x.save(); x.translate(hx, hy); x.rotate(w);
      const b = (l * h.naturalWidth) / h.naturalHeight;
      x.drawImage(h, -b / 2, -l, b, l); x.restore();
      if (!eigene) hornLicht(x, P, phase, flug ? 1 : 0.45 + 0.55 * zauber);
    }
    if (flug) wehen(x, haar("flug-maehne", look.maehne), { von: 0.4, bis: 0.84, fest: 0.7, weite: 0.02, phase: haarPhase + 1.1, quer: true });
    else wehen(x, haar("steh-maehne", look.maehne), { von: 0.15, bis: 0.54, fest: 0.2, weite: 0.004, phase: haarPhase + 0.8, quer: false });
    if (look.sattel) { const s = leder(`${pose}-sattel`, look.leder); if (s) x.drawImage(s, 0, 0, 1, 1); }
    if (look.zaum) { const z = leder(`${pose}-zaum`, look.leder); if (z) x.drawImage(z, 0, 0, 1, 1); }
    fluegel(x, img, P.nah, gross, winkel, biegung, stauch);
    const r = look.reiter && REITER[look.reiter]; const ri = r && bild(r.bild);
    if (ri) {
      const h = r.hoehe; const b = (h * ri.naturalWidth) / ri.naturalHeight;
      const wippen = flug ? Math.sin(phase + 0.6) * 0.006 : 0;
      x.save(); x.translate(P.sitz[0], P.sitz[1] + wippen); x.rotate(flug ? 0.03 : -0.06);
      x.drawImage(ri, -b * r.sitz[0], -h * r.sitz[1], b, h); x.restore();
    }
    if (zauber > 0.02 && flug) zauberband(x, phase, true, zauber);
  }

  // Der ganze Flügelschlag im Voraus gemalt: Im Flug kostet das Tier dann
  // genau ein Bild. Der Ausschnitt ist grösser als das Pferd (Flügel!).
  const RAHMEN = { x: -0.16, y: -0.26, w: 1.24, h: 1.22 };
  function flugBilder(tier, look, breite, anzahl = 18, mehr = {}) {
    const raus = [];
    for (let i = 0; i < anzahl; i += 1) {
      const c = leinwand(breite * RAHMEN.w, breite * RAHMEN.h);
      const x = c.getContext("2d");
      x.scale(breite, breite);
      x.translate(-RAHMEN.x, -RAHMEN.y);
      tierMalen(x, tier, look, "flug", (i / anzahl) * Math.PI * 2, mehr);
      raus.push(c);
    }
    return raus;
  }

  // --- Klang -------------------------------------------------------------------
  const puffer = new Map();
  const bereit = new Map(); // fertig geladen – für Klänge, die nicht warten können
  function klangLaden(datei) {
    if (puffer.has(datei)) return puffer.get(datei);
    const c = kids()?.audioKontext?.();
    if (!c) return Promise.resolve(null);
    const p = fetch(`${ORDNER}${datei}.mp3${STAND}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((roh) => new Promise((ok, nein) => { c.decodeAudioData(roh, ok, nein); }))
      .then((b) => { bereit.set(datei, b); return b; })
      .catch(() => { puffer.delete(datei); return null; });
    puffer.set(datei, p);
    return p;
  }

  // Die Stimme: immer nur ein Satz. Was neu kommt, löst ab, was noch redet.
  // Solange sie redet, treten Musik und Klänge zurück; eine Zahl zwischen den
  // Sätzen ist eine Pause in Millisekunden (erst der Klang, dann das Wort).
  let redet = null;
  let nummer = 0;
  const protokoll = [];
  function schweig() {
    nummer += 1;
    try { redet?.stop(); } catch { /* schon still */ }
    redet = null;
    leiser(false);
  }
  async function sprich(...ids) {
    schweig();
    const meine = nummer;
    for (const id of ids) {
      if (typeof id === "number") {
        await new Promise((ok) => { window.setTimeout(ok, id); });
        if (meine !== nummer) return;
        continue;
      }
      protokoll.push(id);
      const b = await klangLaden(`s-${id}`);
      if (meine !== nummer) return;
      const c = kids()?.audioKontext?.(); const aus = kids()?.ausgang?.();
      if (!b || !c || !aus) continue;
      leiser(true);
      await new Promise((ok) => {
        const q = c.createBufferSource(); const g = c.createGain();
        g.gain.value = 0.84 / Math.max(0.9, spitze(b)); q.buffer = b;
        q.connect(g).connect(aus); q.onended = ok; redet = q; q.start();
      });
      if (meine !== nummer) return;
    }
    redet = null;
    leiser(false);
  }
  // Der lauteste Ausschlag einer Aufnahme: Jeder Satz wird so eingepegelt,
  // dass er mit der leisen Musik darunter nicht übersteuert.
  const spitzen = new WeakMap();
  function spitze(b) {
    if (!spitzen.has(b)) { let m = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i += 1) { const a = Math.abs(d[i]); if (a > m) m = a; } spitzen.set(b, m); }
    return spitzen.get(b);
  }
  function leiser(ja) {
    musikLeiser(ja);
    if (!effekte) return;
    try { effekte.gain.setTargetAtTime(ja ? 0.4 : 1, effekte.context.currentTime, ja ? 0.08 : 0.25); } catch { /* egal */ }
  }

  // Musik im Kreis: Das Ende blendet in den Anfang über.
  let musik = null;
  const MUSIK_LAUT = 0.26;
  function musikLeiser(leise) {
    if (!musik?.regler) return;
    try { musik.regler.gain.setTargetAtTime(leise ? MUSIK_LAUT * 0.35 : MUSIK_LAUT, musik.regler.context.currentTime, 0.25); } catch { /* egal */ }
  }
  function musikAus() {
    if (!musik) return;
    const m = musik; musik = null;
    window.clearTimeout(m.uhr);
    if (!m.regler) return;
    try { m.regler.gain.setTargetAtTime(0.0001, m.regler.context.currentTime, 0.35); } catch { /* egal */ }
    window.setTimeout(() => { m.quellen.forEach((q) => { try { q.stop(); } catch { /* aus */ } }); try { m.regler.disconnect(); } catch { /* weg */ } }, 1600);
  }
  async function musikAn(datei) {
    if (musik?.datei === datei) return;
    musikAus();
    const m = { datei, regler: null, quellen: [], uhr: 0 };
    musik = m;
    const b = await klangLaden(datei);
    const c = kids()?.audioKontext?.(); const aus = kids()?.ausgang?.();
    if (musik !== m) return;
    if (!b || !c || !aus) { musik = null; return; }
    m.regler = c.createGain();
    m.regler.gain.value = 0.0001;
    m.regler.connect(aus);
    m.regler.gain.setTargetAtTime(redet ? MUSIK_LAUT * 0.35 : MUSIK_LAUT, c.currentTime, 0.7);
    const BLENDE = 1.4;
    const runde = (wann) => {
      if (musik !== m) return;
      const q = c.createBufferSource(); const g = c.createGain();
      q.buffer = b;
      g.gain.setValueAtTime(0.0001, wann);
      g.gain.linearRampToValueAtTime(1, wann + BLENDE);
      g.gain.setValueAtTime(1, wann + b.duration - BLENDE);
      g.gain.linearRampToValueAtTime(0.0001, wann + b.duration);
      q.connect(g).connect(m.regler);
      q.start(wann);
      m.quellen = [...m.quellen.slice(-1), q];
      const naechste = wann + b.duration - BLENDE;
      m.uhr = window.setTimeout(() => runde(naechste), Math.max(100, (naechste - c.currentTime - 1) * 1000));
    };
    runde(c.currentTime + 0.05);
  }

  // Alle Klänge laufen über einen Regler, damit die Stimme sie dämpfen kann.
  let effekte = null;
  function effektRegler(c, aus) {
    if (effekte?.context !== c) { effekte = c.createGain(); effekte.connect(aus); }
    return effekte;
  }
  // Ein aufgenommener Klang. Ist er noch nicht da, sagt die Antwort nein.
  function probe(c, aus, datei, wann, laut = 1) {
    const b = bereit.get(datei);
    if (!b) { klangLaden(datei); return false; }
    const q = c.createBufferSource(); const g = c.createGain();
    g.gain.value = laut; q.buffer = b;
    q.connect(g).connect(aus); q.start(wann);
    return true;
  }
  const PROBEN = ["k-sturm-1", "k-sturm-2", "k-eis"];

  // Kleine Klänge aus Tönen und Rauschen.
  let rauschen = null;
  function ton(c, aus, f, wann, dauer, laut = 0.14, art = "sine", nach = null) {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = art; o.frequency.setValueAtTime(f, wann);
    if (nach) o.frequency.exponentialRampToValueAtTime(nach, wann + dauer);
    g.gain.setValueAtTime(0.0001, wann);
    g.gain.exponentialRampToValueAtTime(laut, wann + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, wann + dauer);
    o.connect(g).connect(aus); o.start(wann); o.stop(wann + dauer + 0.05);
  }
  function wind(c, aus, wann, dauer, von, bis, laut = 0.3, guete = 1) {
    if (!rauschen || rauschen.sampleRate !== c.sampleRate) {
      rauschen = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = rauschen.getChannelData(0);
      for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    }
    const q = c.createBufferSource(); const f = c.createBiquadFilter(); const g = c.createGain();
    q.buffer = rauschen; q.loop = true;
    f.type = "bandpass"; f.Q.value = guete;
    f.frequency.setValueAtTime(von, wann); f.frequency.exponentialRampToValueAtTime(bis, wann + dauer);
    g.gain.setValueAtTime(0.0001, wann); g.gain.linearRampToValueAtTime(laut, wann + dauer * 0.25); g.gain.linearRampToValueAtTime(0.0001, wann + dauer);
    q.connect(f).connect(g).connect(aus); q.start(wann, Math.random()); q.stop(wann + dauer + 0.05);
  }
  const LEITER = [587, 659, 740, 880, 988, 1175, 1319, 1480];
  let stern = 0; let sternZeit = 0;
  const KLAENGE = {
    // Sterne hintereinander klettern die Tonleiter hinauf.
    stern: (c, a, t) => { stern = t - sternZeit < 1.1 ? Math.min(stern + 1, LEITER.length - 1) : 0; sternZeit = t; ton(c, a, LEITER[stern], t, 0.22, 0.12); ton(c, a, LEITER[stern] * 2, t + 0.02, 0.28, 0.05); },
    tipp: (c, a, t) => ton(c, a, 740, t, 0.09, 0.1),
    menue: (c, a, t) => { ton(c, a, 523, t, 0.16, 0.08); ton(c, a, 784, t + 0.06, 0.2, 0.08); },
    nein: (c, a, t) => ton(c, a, 262, t, 0.2, 0.12, "triangle", 196),
    autsch: (c, a, t) => { ton(c, a, 330, t, 0.35, 0.22, "triangle", 110); wind(c, a, t, 0.3, 700, 180, 0.35); },
    herz: (c, a, t) => [659, 880, 1108].forEach((f, i) => ton(c, a, f, t + i * 0.08, 0.3, 0.1)),
    kristall: (c, a, t) => [784, 1175, 1568, 2093].forEach((f, i) => ton(c, a, f, t + i * 0.06, 0.4, 0.08)),
    gutgemacht: (c, a, t) => { ton(c, a, 880, t, 0.14, 0.09); ton(c, a, 1319, t + 0.08, 0.26, 0.09); },
    warnung: (c, a, t) => { ton(c, a, 440, t, 0.18, 0.1, "triangle"); ton(c, a, 440, t + 0.24, 0.18, 0.1, "triangle"); },
    // Die Knallwolke: erst zischt die Lunte, dann knallt es weich – mit Glitzer hinterher.
    zisch: (c, a, t) => { wind(c, a, t, 1.7, 1800, 6400, 0.16, 1.4); [0, 0.45, 0.85, 1.15, 1.4, 1.6].forEach((q, i) => ton(c, a, 520 + i * 70, t + q, 0.09, 0.07, "triangle")); },
    knall: (c, a, t) => { ton(c, a, 150, t, 0.5, 0.4, "sine", 42); wind(c, a, t, 0.55, 900, 90, 0.75, 0.6); wind(c, a, t, 0.14, 3600, 1200, 0.4); [1568, 1976, 2349, 2637, 3136].forEach((f, i) => ton(c, a, f, t + 0.16 + i * 0.06, 0.35, 0.04)); },
    // Der Felsen schiesst: ein hohles «Plopp». Und die kleine Knallwolke macht nur «Paff».
    puff: (c, a, t) => { ton(c, a, 120, t, 0.2, 0.42, "sine", 330); wind(c, a, t + 0.02, 0.22, 700, 200, 0.4, 0.9); },
    paff: (c, a, t) => { ton(c, a, 210, t, 0.26, 0.3, "sine", 72); wind(c, a, t, 0.3, 1300, 180, 0.5, 0.6); [1976, 2637].forEach((f, i) => ton(c, a, f, t + 0.1 + i * 0.05, 0.22, 0.035)); },
    // Die Schutz-Magie geht auf wie ein Schirm: ein heller Dreiklang nach oben.
    schutz: (c, a, t) => { wind(c, a, t, 0.35, 500, 2400, 0.2, 1.2); [523, 784, 1046, 1568].forEach((f, i) => ton(c, a, f, t + i * 0.045, 0.6, 0.09)); },
    blase: (c, a, t) => { ton(c, a, 300, t, 0.28, 0.2, "sine", 760); ton(c, a, 420, t + 0.2, 0.3, 0.14, "sine", 980); },
    klirr: (c, a, t) => { [2093, 2637, 3136].forEach((f, i) => ton(c, a, f, t + i * 0.03, 0.2, 0.05)); wind(c, a, t, 0.18, 5200, 2600, 0.18); },
    abprall: (c, a, t) => { ton(c, a, 392, t, 0.25, 0.14, "sine", 784); },
    freude: (c, a, t) => [523, 659, 784, 1046, 1319].forEach((f, i) => ton(c, a, f, t + i * 0.1, 0.5, 0.12)),
    auf: (c, a, t) => [392, 494, 587, 784].forEach((f, i) => ton(c, a, f, t + i * 0.09, 0.4, 0.1)),
    wasser: (c, a, t) => { wind(c, a, t, 1.1, 500, 1900, 0.5, 0.8); [900, 1200, 1050].forEach((f, i) => ton(c, a, f, t + 0.15 * i, 0.12, 0.05, "sine", f * 1.6)); },
    sturm: (c, a, t) => { if (probe(c, a, `k-sturm-${1 + ((Math.random() * 2) | 0)}`, t, 0.5)) return; wind(c, a, t, 1.4, 260, 1300, 0.7, 2.2); wind(c, a, t + 0.3, 1, 1400, 400, 0.35, 3); },
    feuer: (c, a, t) => { wind(c, a, t, 0.9, 240, 900, 0.65, 0.7); ton(c, a, 140, t, 0.5, 0.2, "triangle", 70); },
    eis: (c, a, t) => { if (probe(c, a, "k-eis", t, 0.8)) return; [1568, 2093, 2637, 3136, 2637].forEach((f, i) => ton(c, a, f, t + i * 0.07, 0.35, 0.05)); },
    regenbogen: (c, a, t) => [523, 587, 659, 784, 880, 1046, 1175].forEach((f, i) => ton(c, a, f, t + i * 0.055, 0.5, 0.07)),
  };
  function klang(name) {
    const c = kids()?.audioKontext?.(); const aus = kids()?.ausgang?.();
    if (!c || !aus || !KLAENGE[name]) return;
    try { KLAENGE[name](c, effektRegler(c, aus), c.currentTime + 0.005); } catch { /* ohne Ton geht es auch */ }
  }

  window.HimmelBild = {
    STAND, url, lade, ladeAlle, bild, leinwand, getoent, HAARE, LEDER, verlauf, TIERE, REITER, REIHE, BAND, RAHMEN, namenFuer, tierMalen, flugBilder,
    klangLaden, PROBEN, sprich, schweig, protokoll, musikAn, musikAus, klang, ruhig,
  };
})();
