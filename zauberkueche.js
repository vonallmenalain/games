/*
 * zauberkueche.js – Zauberküche: Bild und Finger. Die Regeln:
 * zauberkueche-logik.js, der Rahmen: vier.js.
 * ---------------------------------------------------------------------------
 * Alles auf einer Leinwand. In der Mitte der Kessel, der allen gehört, links
 * und rechts je ein Kind: oben seine Karte (was jemand tun soll), darunter
 * seine Geräte. Die Karte zeigt das Gerät in Bewegung, mit einer Hand – ohne
 * ein Wort. Geräte wirken beim Berühren sofort; ob es der gesuchte Auftrag
 * war, sagt danach die Welt.
 */
(() => {
  "use strict";
  const STAND = "?v=1";
  const L = window.LernappVierLogik;
  if (document.body?.dataset?.page !== "zauberkueche" || !L || !window.LernappVier) return;
  const W = window.LernappVierWerk;
  const K = window.LernappVierKern;
  const { GERAETE, NR, STELL } = L;
  const { sin, cos, PI, min, max, abs, hypot, atan2, floor } = Math;

  // Wo auf bilder/zauberkueche/teile.webp was liegt: x, y, Breite, Höhe.
  const TEILE = { balg: [0, 0, 246, 350], kerzen: [252, 0, 283, 340], loeffel: [541, 0, 128, 337], pfeffer: [675, 0, 157, 335], glocke: [838, 0, 269, 334], drache2: [1113, 0, 314, 330], drache: [1433, 0, 300, 326], kobold: [1739, 0, 260, 321], lampe: [0, 356, 194, 321], muehle: [200, 356, 275, 319], kobold2: [481, 356, 273, 314], kelle: [760, 356, 210, 314], kobold3: [976, 356, 236, 306], handschuh: [1218, 356, 255, 301], hand: [1479, 356, 201, 297], fass: [1686, 356, 307, 296], schuessel: [0, 683, 354, 275], socke: [360, 683, 232, 275], glas: [598, 683, 270, 269], frosch2: [874, 683, 299, 268], erdbeere: [1179, 683, 214, 265], buch: [1399, 683, 373, 263], hebel: [0, 964, 280, 262], flasche: [286, 964, 178, 259], frosch: [470, 964, 302, 256], stern: [778, 964, 274, 250], pilz: [1058, 964, 260, 233], holz: [1324, 964, 340, 223], krone: [1670, 964, 273, 223], teig: [0, 1232, 340, 209], fluegel: [346, 1232, 307, 181], deckel: [659, 1232, 297, 179] };
  // Der Kessel (Anteile an seinem Bild): die Öffnung und das Fenster.
  const MUND = [0.498, 0.116, 0.312, 0.086];
  const FENSTER = [0.4985, 0.589, 0.183];
  const DUNKEL = "#3c2745";
  const TRANK = ["#ff6fae", "#6cc8ff", "#7ed957", "#ffa53d", "#bfc8ff", "#ffe04d", "#b06cff", "#ff7f7f", "#35d0c0", "#ffd75e"];
  const HEBEL = ["#ee4e4e", "#ffd23f", "#3f8cf0"];
  // Wo am Tier der Kopf aufhört (Anteile der Zelle): Hals y, Mitte x, rechts
  // davon gehört nichts mehr zum Kopf (Schwanzspitzen).
  const HALS = [[0.55, 0.59, 1], [0.49, 0.51, 1], [0.615, 0.405, 0.8], [0.478, 0.5, 1], [0.528, 0.375, 0.79], [0.528, 0.33, 1], [0.522, 0.57, 1], [0.522, 0.39, 0.8], [0.478, 0.5, 1]];

  let blatt = null;
  let kessel = null;
  let kueche = null;
  const laden = () => Promise.all([W.bild("zauberkueche/teile", STAND), W.bild("zauberkueche/kessel", STAND), W.bild("zauberkueche/kueche", STAND)]).then((b) => { [blatt, kessel, kueche] = b; return b; });

  // ---------------------------------------------------------------------------
  // Malen
  // ---------------------------------------------------------------------------
  // Ein Teil vom Blatt: x, y ist sein Anker (ax, ay), gr die längere Seite.
  function teil(g, name, x, y, gr, { dreh = 0, sx = 1, sy = 1, ax = 0.5, ay = 0.5 } = {}) {
    if (!blatt) return;
    const [bx, by, b, h] = TEILE[name];
    const f = gr / max(b, h);
    g.save();
    g.translate(x, y);
    if (dreh) g.rotate(dreh);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    g.drawImage(blatt, bx, by, b, h, -b * f * ax, -h * f * ay, b * f, h * f);
    g.restore();
  }
  const schatten = (g, x, y, r, a = 0.25) => { g.fillStyle = `rgba(40,20,30,${a})`; g.beginPath(); g.ellipse(x, y, r, r * 0.24, 0, 0, 7); g.fill(); };
  function flamme(g, x, y, r, t, farbe = "#ff9a2e", innen = "#fff0a0") {
    const w = sin(t * 11 + x) * 0.16;
    for (const [q, f] of [[1, farbe], [0.52, innen]]) {
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(x + w * r * q, y - r * 2.1 * q);
      g.bezierCurveTo(x + r * 1.1 * q, y - r * 0.7 * q, x + r * 0.8 * q, y, x, y);
      g.bezierCurveTo(x - r * 0.8 * q, y, x - r * 1.1 * q, y - r * 0.7 * q, x + w * r * q, y - r * 2.1 * q);
      g.fill();
    }
  }
  // Die Bilder im Buch: Mond, Sonne, Herz, Blitz.
  function zeichen(g, nr, x, y, r) {
    g.save();
    g.translate(x, y);
    g.lineJoin = "round";
    g.lineWidth = r * 0.16;
    g.strokeStyle = DUNKEL;
    g.beginPath();
    if (nr === 0) {
      g.fillStyle = "#7f8cf5";
      g.arc(0, 0, r, 0.65, 5.35);
      g.arc(r * 0.42, 0, r * 0.72, 5.05, 0.95, true);
      g.closePath();
    } else if (nr === 1) {
      g.fillStyle = "#ffb52e";
      for (let i = 0; i < 20; i += 1) { const q = i % 2 ? r * 0.72 : r * 1.12; g.lineTo(cos((i * PI) / 10) * q, sin((i * PI) / 10) * q); }
      g.closePath();
    } else if (nr === 2) {
      g.fillStyle = "#f0476c";
      g.moveTo(0, r * 0.95);
      g.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.75, -r * 1.2, 0, -r * 0.4);
      g.bezierCurveTo(r * 0.75, -r * 1.2, r * 1.6, -r * 0.2, 0, r * 0.95);
    } else {
      g.fillStyle = "#38c9a7";
      [[0.25, -1.1], [-0.65, 0.15], [-0.05, 0.15], [-0.3, 1.1], [0.7, -0.25], [0.08, -0.25]].forEach(([a, b]) => g.lineTo(a * r, b * r));
      g.closePath();
    }
    g.stroke();
    g.fill();
    g.restore();
  }
  function wolke(g, x, y, r, a, farbe = "255,255,255") {
    g.fillStyle = `rgba(${farbe},${a})`;
    g.beginPath();
    g.arc(x - r * 0.6, y, r * 0.55, 0, 7);
    g.arc(x, y - r * 0.28, r * 0.7, 0, 7);
    g.arc(x + r * 0.62, y, r * 0.5, 0, 7);
    g.fill();
  }

  const RUHE = { wipp: 0, dreh: 0, druck: 0, halt: 0, schub: 0, v: 0, blaettern: 0, t: 0 };
  /*
   * Ein Gerät in seinem Feld (Mitte x, y, Kantenlänge s). z sagt, was es
   * gerade tut: wipp (1 → 0 nach jedem Mal), dreh (Winkel beim Rühren), druck
   * (Blasebalg), schub (Nudelholz), halt (0 … 1), v (Hebel, Kerzen, Buch).
   */
  function geraet(g, d, x, y, s, z, t) {
    const w = z.wipp;
    const name = GERAETE[d].id;
    switch (name) {
      case "glocke":
        teil(g, "glocke", x, y - s * 0.44, s * 0.9, { dreh: sin(t * 17) * w * 0.5, ay: 0.03 });
        break;
      case "frosch": {
        const wach = w > 0.12;
        const hoch = wach ? sin(min(1, (1 - w) * 1.15) * PI) * s * 0.16 : 0;
        teil(g, wach ? "frosch2" : "frosch", x, y + s * 0.42 - hoch, s * 0.88, { ay: 1, sy: wach ? 1 : 1 + sin(t * 2.2) * 0.025, sx: wach ? 1 : 1 - sin(t * 2.2) * 0.02 });
        break;
      }
      case "loeffel": {
        teil(g, "schuessel", x, y + s * 0.16, s * 0.92);
        const px = x + cos(z.dreh) * s * 0.2;
        const py = y - s * 0.02 + sin(z.dreh) * s * 0.075;
        g.strokeStyle = "rgba(255,255,255,0.4)";
        g.lineWidth = s * 0.02;
        g.beginPath();
        g.ellipse(px, py, s * 0.12, s * 0.045, 0, 0, 7);
        g.stroke();
        // Der Löffel steckt im Teig: Was darunter ist, sieht man nicht.
        g.save();
        g.beginPath();
        g.rect(x - s, y - s, s * 2, py - y + s);
        g.clip();
        teil(g, "loeffel", px, py + s * 0.22, s * 0.8, { ay: 1, dreh: cos(z.dreh) * 0.16 });
        g.restore();
        break;
      }
      case "muehle": {
        teil(g, "muehle", x, y + s * 0.09, s * 0.86, { dreh: z.dreh ? sin(z.dreh * 3) * 0.015 : 0 });
        const oy = y - s * 0.3;
        const kx = x + cos(z.dreh) * s * 0.3;
        const ky = oy - s * 0.04 + sin(z.dreh) * s * 0.1;
        g.lineCap = "round";
        for (const [f, b] of [[DUNKEL, 0.085], ["#d9a441", 0.05]]) { g.strokeStyle = f; g.lineWidth = s * b; g.beginPath(); g.moveTo(x, oy); g.lineTo(x, oy - s * 0.04); g.lineTo(kx, ky); g.stroke(); }
        g.fillStyle = "#c33b32";
        g.strokeStyle = DUNKEL;
        g.lineWidth = s * 0.02;
        g.beginPath();
        g.ellipse(kx, ky - s * 0.07, s * 0.06, s * 0.085, 0, 0, 7);
        g.fill();
        g.stroke();
        break;
      }
      case "balg":
        g.save();
        g.translate(x, y + s * 0.02);
        g.rotate(0.41);
        g.scale(1 - z.druck * 0.34, 1 + z.druck * 0.03);
        g.rotate(-0.41);
        teil(g, "balg", 0, 0, s * 0.95);
        g.restore();
        if (w > 0) for (let i = 0; i < 3; i += 1) wolke(g, x - s * (0.34 + (1 - w) * (0.1 + i * 0.09)), y + s * (0.42 + (i - 1) * 0.06), s * (0.05 + (1 - w) * 0.05), w * 0.8);
        break;
      case "pfeffer":
        teil(g, "pfeffer", x + z.schub * s * 0.12, y, s * 0.92, { dreh: z.schub * 0.45 });
        if (w > 0) { g.fillStyle = "#4a3328"; for (let i = 0; i < 9; i += 1) { g.beginPath(); g.arc(x + sin(i * 9.1) * s * 0.26, y + s * (0.1 + (1 - w) * 0.4 + ((i * 0.37) % 1) * 0.12), s * 0.018, 0, 7); g.fill(); } }
        break;
      case "holz":
        teil(g, "teig", x, y + s * 0.14, s * 0.96, { sx: 1 + w * 0.04, sy: 1 - w * 0.08 });
        teil(g, "holz", x + z.schub * s * 0.2, y - s * 0.02, s * 0.84, { dreh: 0.5 });
        break;
      case "fass": {
        teil(g, "fass", x - s * 0.04, y - s * 0.12, s * 0.78);
        const gx = x + s * 0.24;
        const gy = y + s * 0.3;
        if (z.halt > 0) {
          g.strokeStyle = "#6cc8ff";
          g.lineWidth = s * (0.045 + sin(t * 30) * 0.006);
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(x + s * 0.235, y - s * 0.02);
          g.lineTo(x + s * 0.23, gy + s * 0.12);
          g.stroke();
        }
        const voll = max(z.halt, w);
        if (voll > 0) { g.fillStyle = "rgba(108,200,255,0.85)"; const hh = s * 0.24 * voll; W.rund(g, gx - s * 0.13, gy + s * 0.14 - hh, s * 0.205, hh, s * 0.02); g.fill(); }
        teil(g, "glas", gx, gy, s * 0.36);
        break;
      }
      case "drache": {
        const auf = z.halt > 0 || w > 0.3;
        if (auf) for (let i = 0; i < 4; i += 1) { const q = (t * 2.4 + i / 4) % 1; g.globalAlpha *= 1 - q * 0.7; g.save(); g.translate(x - s * (0.3 + q * 0.3), y - s * 0.12 + sin(t * 9 + i) * s * 0.02); g.rotate(-PI / 2); flamme(g, 0, 0, s * (0.05 + q * 0.09), t); g.restore(); g.globalAlpha /= 1 - q * 0.7; }
        teil(g, auf ? "drache2" : "drache", x + s * 0.06, y + s * 0.42, s * 0.88, { ay: 1, sy: auf ? 1 : 1 + sin(t * 2.6) * 0.02, sx: 1 + z.halt * 0.03 });
        break;
      }
      case "hebel": {
        const oy = y + s * 0.2;
        teil(g, "hebel", x, oy + s * 0.05, s * 0.6, { dreh: -0.17 });
        const w0 = (z.heb ?? (z.v - 1) * 0.95);
        HEBEL.forEach((f, i) => {
          const a = (i - 1) * 0.95;
          const an = i === z.v;
          const px = x + sin(a) * s * 0.42;
          const py = oy - cos(a) * s * 0.5;
          g.fillStyle = DUNKEL;
          g.beginPath(); g.arc(px, py, s * (an ? 0.13 : 0.105), 0, 7); g.fill();
          g.fillStyle = f;
          g.beginPath(); g.arc(px, py, s * (an ? 0.105 : 0.082), 0, 7); g.fill();
          g.fillStyle = "rgba(255,255,255,0.65)";
          g.beginPath(); g.arc(px - s * 0.03, py - s * 0.035, s * 0.025, 0, 7); g.fill();
        });
        const kx = x + sin(w0) * s * 0.27;
        const ky = oy - cos(w0) * s * 0.31;
        g.lineCap = "round";
        for (const [f, b] of [[DUNKEL, 0.1], ["#c9ccd8", 0.06]]) { g.strokeStyle = f; g.lineWidth = s * b; g.beginPath(); g.moveTo(x, oy); g.lineTo(kx, ky); g.stroke(); }
        g.fillStyle = DUNKEL;
        g.beginPath(); g.arc(kx, ky, s * 0.095, 0, 7); g.fill();
        g.fillStyle = HEBEL[z.v];
        g.beginPath(); g.arc(kx, ky, s * 0.075, 0, 7); g.fill();
        break;
      }
      case "kerzen":
        teil(g, "kerzen", x, y + s * 0.06, s * 0.88, { dreh: sin(t * 20) * w * 0.03 });
        [[-0.262, -0.29], [0, -0.385], [0.262, -0.29]].forEach(([dx, dy], i) => {
          if (!(z.v & (1 << i))) return;
          const fx = x + dx * s;
          const fy = y + (dy + 0.015) * s;
          g.fillStyle = "rgba(255,214,110,0.35)";
          g.beginPath(); g.arc(fx, fy - s * 0.05, s * 0.13, 0, 7); g.fill();
          flamme(g, fx, fy + s * 0.01, s * 0.062, t + i);
        });
        break;
      case "buch": {
        teil(g, "buch", x, y, s * 1.02);
        zeichen(g, z.v, x - s * 0.21, y - s * 0.03, s * 0.12);
        zeichen(g, z.v, x + s * 0.21, y - s * 0.03, s * 0.12);
        if (z.blaettern > 0) {
          // Eine Seite schlägt um.
          const q = cos((1 - z.blaettern) * PI);
          g.fillStyle = "#fff6dd";
          g.strokeStyle = "rgba(90,60,40,0.5)";
          g.lineWidth = s * 0.012;
          g.beginPath();
          g.moveTo(x, y - s * 0.22);
          g.quadraticCurveTo(x + q * s * 0.2, y - s * 0.34 - (1 - abs(q)) * s * 0.1, x + q * s * 0.38, y - s * 0.26);
          g.lineTo(x + q * s * 0.4, y + s * 0.2);
          g.quadraticCurveTo(x + q * s * 0.2, y + s * 0.14, x, y + s * 0.26);
          g.closePath();
          g.fill();
          g.stroke();
        }
        break;
      }
      default:
        // Erdbeere, Pilz, Stern, Socke: Sie schauen und wippen ein bisschen.
        teil(g, name, x, y + s * 0.4, s * 0.8, { ay: 1, dreh: sin(t * 1.8 + d) * 0.05, sy: 1 + sin(t * 2.6 + d) * 0.02 });
    }
  }

  // Wie die Hand es vormacht: [Zustand des Geräts, Hand x, y, Hand gedrückt]
  // (x, y in Anteilen der Kantenlänge, von der Mitte aus).
  function vormachen(d, wert, t) {
    const G = GERAETE[d];
    const z = { ...RUHE };
    switch (G.art) {
      case "tipp": {
        const q = (t * 1.25) % 1;
        z.wipp = q > 0.25 ? 1 - (q - 0.25) / 0.75 : 0;
        return [z, 0.18, 0.06 + (q < 0.25 ? 0.22 * (1 - q * 4) : min(0.22, (q - 0.25) * 0.5)), q > 0.2 && q < 0.4];
      }
      case "kreis": {
        z.dreh = t * 4.2;
        const m = d === NR.muehle;
        return [z, cos(z.dreh) * (m ? 0.3 : 0.2) + 0.12, (m ? -0.3 : -0.32) + sin(z.dreh) * 0.1, true];
      }
      case "pump":
        z.druck = 0.5 - cos(t * 5.5) * 0.5;
        z.wipp = max(0, sin(t * 5.5 - 0.6)) * 0.8;
        return [z, 0.38, -0.12 + z.druck * 0.34, true];
      case "schuettel":
        z.schub = sin(t * 9);
        z.wipp = 0.5 + sin(t * 4) * 0.4;
        return [z, 0.2 + z.schub * 0.22, 0.16, true];
      case "roll":
        z.schub = sin(t * 4.5);
        return [z, 0.24 + z.schub * 0.2, 0.2, true];
      case "halt": {
        const q = (t * 0.55) % 1;
        z.halt = q < 0.75 ? max(0.02, q / 0.75) : 0;
        z.wipp = q >= 0.75 ? 1 - (q - 0.75) * 3 : 0;
        return d === NR.fass ? [z, 0.34, 0.0 + (q < 0.75 ? 0 : 0.12), q < 0.75] : [z, 0.3, 0.12 + (q < 0.75 ? 0 : 0.12), q < 0.75];
      }
      case "stell":
        z.v = wert;
        return [z, 0, 0, null];
      default:
        return [z, 0, 0, null];
    }
  }

  // Ein paar eigene Geräusche: rülpsen, quaken, pusten, fauchen.
  const TOENE = {
    ruelps: [["sawtooth", 95, 48, 0, 0.55, 0.16, 26], ["square", 130, 60, 0.05, 0.4, 0.04, 26]],
    quak: [["sawtooth", 210, 150, 0, 0.13, 0.09, 45], ["sawtooth", 230, 130, 0.17, 0.2, 0.1, 45]],
    hicks: [["sine", 380, 920, 0, 0.09, 0.18, 0], ["sine", 700, 300, 0.09, 0.08, 0.1, 0]],
    schwapp: [["sine", 150, 210, 0, 0.18, 0.08, 0]],
  };
  const RAUSCH = { pff: [0.22, 1600, 0.12], fauch: [0.5, 700, 0.16], zisch: [0.7, 3000, 0.07] };
  let rausch = null;
  function ton(art) {
    const c = window.LernappKids?.audioKontext?.();
    const aus = window.LernappKids?.ausgang?.();
    if (!c || !aus) return;
    const t0 = c.currentTime + 0.01;
    try {
      if (RAUSCH[art]) {
        const [dauer, hz, laut] = RAUSCH[art];
        if (!rausch) { rausch = c.createBuffer(1, c.sampleRate, c.sampleRate); const r = rausch.getChannelData(0); for (let i = 0; i < r.length; i += 1) r[i] = Math.random() * 2 - 1; }
        const q = c.createBufferSource();
        const f = c.createBiquadFilter();
        const v = c.createGain();
        q.buffer = rausch;
        f.type = "bandpass";
        f.frequency.value = hz;
        v.gain.setValueAtTime(0.0001, t0);
        v.gain.exponentialRampToValueAtTime(laut, t0 + 0.04);
        v.gain.exponentialRampToValueAtTime(0.0001, t0 + dauer);
        q.connect(f).connect(v).connect(aus);
        q.start(t0);
        q.stop(t0 + dauer + 0.05);
        return;
      }
      for (const [form, von, bis, ab, dauer, laut, zitter] of TOENE[art] || []) {
        const o = c.createOscillator();
        const v = c.createGain();
        o.type = form;
        o.frequency.setValueAtTime(von, t0 + ab);
        o.frequency.exponentialRampToValueAtTime(bis, t0 + ab + dauer);
        if (zitter) { const l = c.createOscillator(); const lg = c.createGain(); l.frequency.value = zitter; lg.gain.value = von * 0.25; l.connect(lg).connect(o.frequency); l.start(t0 + ab); l.stop(t0 + ab + dauer); }
        v.gain.setValueAtTime(0.0001, t0 + ab);
        v.gain.exponentialRampToValueAtTime(laut, t0 + ab + 0.02);
        v.gain.exponentialRampToValueAtTime(0.0001, t0 + ab + dauer);
        o.connect(v).connect(aus);
        o.start(t0 + ab);
        o.stop(t0 + ab + dauer + 0.02);
      }
    } catch { /* ohne Ton */ }
  }

  // ---------------------------------------------------------------------------
  // Die Bühne
  // ---------------------------------------------------------------------------
  function buehne(ctx) {
    const { wirt, plan, meine, ruhig } = ctx;
    const etappe = plan.etappe;
    const farbeVon = (p) => W.FARBEN[plan.leute[p].farbe] || W.FARBEN[0];
    const istKind = (p) => plan.leute[p].art === "kind";
    const trank = TRANK[etappe];
    const bunt = (t) => (etappe === 7 ? `hsl(${(t * 60) % 360} 85% 66%)` : trank);
    const funken = W.glitzer();
    // An einem einzigen Tablet stehen die zwei Robis am Kessel und halten ihre
    // Karten in Blasen hoch, sonst sähe sie niemand.
    const drueben = ctx.allein ? [2, 3] : [];
    const andere = [0, 1, 2, 3].filter((p) => !meine.includes(p));

    let lay = null;
    let grund = null;
    let fest = null;
    let papier = null;
    let papierKlein = null;
    let uhr = 0;                 // Sekunden, die dieses Bild schon läuft
    let welt = null;             // was zuletzt gezeigt wurde
    let schreck = 0;             // der Kessel wackelt
    let farbSchreck = 0;         // … und hat kurz eine andere Farbe
    let schleim = 0;             // Rülpser: grüne Kleckse auf den Tieren
    let gestank = 0;
    let feuer = 0;               // Blasebalg und Drache heizen ein
    let feuerBlau = false;
    let niesen = 0;              // Pfeffer: Hatschi!
    let ring = 0;                // vier Aufträge schnell nacheinander
    const serie = [];
    let gWirbel = null;          // wer was hatte, bevor der Wirbelwind kam
    let dunkel = null;           // die Finsternis mit Löchern (vorgemalt)
    let zauberGesagt = false;
    let blitz = 0;
    let phase = "";
    const flug = [];             // was gerade in den Kessel fliegt
    const zustand = new Map();   // Gerät → was es gerade tut
    const lokal = new Map();     // Hebel, Kerzen, Buch: was dieses Tablet eben gestellt hat
    const karten = [0, 1, 2, 3].map(() => ({ id: 0, a: null, ab: 0, weg: null, wegAb: 0, gut: false, nebel: null, frei: false }));
    const gedreht = [0, 0, 0, 0];  // wann dieses Kind zuletzt gekreist hat
    const hopp = [0, 0, 0, 0];
    const zst = (d) => { if (!zustand.has(d)) zustand.set(d, { ...RUHE, seit: 0 }); return zustand.get(d); };
    const wertVon = (w, d) => { const x = lokal.get(d); return x ? x.v : w.st[STELL[d]]; };

    // --- Wo was liegt ------------------------------------------------------------
    function legen(b, h) {
      const quer = b > h * 1.1;
      const o = { b, h, quer, halb: [] };
      if (quer) {
        const mb = K.klemm(b * 0.25, 170, 350);
        const k = min(mb, h * 0.38);
        const ck = K.klemm(h * 0.31, 112, 300);
        o.k = k;
        o.kx = b / 2;
        o.ky = h * 0.4 + k / 2;
        o.sterne = { y: h < 480 ? 26 : 44, r: h < 480 ? 13 : 20 };
        const zb = (b - mb * 1.04) / 2;
        for (const i of [0, 1]) {
          const x0 = i ? b - zb - 6 : 6;
          const cb = ck * 0.94;
          // Rechts oben sitzen zwei Knöpfe des Rahmens.
          const cx = i ? min(x0 + zb / 2 - 26, b - 128 - cb / 2) : x0 + zb / 2 + 26;
          o.halb.push({ x: x0, b: zb, karte: { x: cx, y: 12 + ck / 2, b: cb, h: ck }, tier: { x: i ? cx + cb / 2 + min(62, zb * 0.15) : cx - cb / 2 - min(62, zb * 0.15), y: 12 + ck, h: min(104, ck * 0.48) }, feld: { x: x0, y: ck + 26, b: zb, h: h - ck - 34 } });
        }
        o.meine = [0, 1].map((i) => ({ x: b / 2 + (i ? 1 : -1) * k * 0.31, y: min(h - 8, o.ky + k * 0.5 + k * 0.62), h: k * 0.56 }));
        o.andere = [0, 1].map((i) => ({ x: b / 2 + (i ? 1 : -1) * k * 0.24, y: o.ky - k * 0.36, h: k * 0.5 }));
        o.blase = [0, 1].map((i) => ({ x: b / 2 + (i ? 1 : -1) * mb * 0.255, y: o.ky - k * 0.5 - k * 0.52, g: min(mb * 0.47, h * 0.17) }));
      } else {
        const ck = K.klemm(h * 0.225, 130, 300);
        const cb = min(ck * 0.94, b / 2 - 26);
        const oben = 66;
        const k = min(b * 0.35, h * 0.24);
        const zeile = oben + ck + (b < 500 ? 4 : 14);
        o.k = k;
        o.kx = b / 2;
        o.ky = zeile + k * 0.62;
        o.sterne = { y: 34, r: b < 500 ? 13 : 20 };
        const unten = o.ky + k * 0.6;
        for (const i of [0, 1]) {
          const x0 = i ? b / 2 + 4 : 6;
          const zb = b / 2 - 10;
          const cx = x0 + zb / 2 + (i ? -1 : 1) * min(34, zb * 0.09);
          o.halb.push({ x: x0, b: zb, karte: { x: cx, y: oben + ck / 2, b: cb, h: ck }, tier: { x: i ? min(b - 34, cx + cb / 2 + 40) : max(34, cx - cb / 2 - 40), y: oben + ck, h: b < 500 ? 0 : min(104, ck * 0.45) }, feld: { x: x0, y: unten, b: zb, h: h - unten - 8 } });
        }
        o.meine = [0, 1].map((i) => ({ x: b / 2 + (i ? 1 : -1) * (k * 0.5 + b * 0.09), y: o.ky + k * 0.5, h: k * 0.62 }));
        o.andere = [0, 1].map((i) => ({ x: b / 2 + (i ? 1 : -1) * k * 0.24, y: o.ky - k * 0.36, h: k * 0.42 }));
        o.blase = [0, 1].map((i) => ({ x: b / 2 + (i ? 1 : -1) * b * 0.36, y: o.ky - k * 0.4, g: min(b * 0.2, k * 0.58) }));
      }
      return o;
    }
    // Die Felder der Geräte: so gross, wie es bei dieser Zahl geht.
    function felder(i, n) {
      const f = lay.halb[i].feld;
      let best = null;
      for (let sp = 1; sp <= n; sp += 1) {
        const re = Math.ceil(n / sp);
        const gr = min(f.b / sp, f.h / re);
        if (!best || gr > best.gr * 1.02) best = { sp, re, gr };
      }
      const { sp, re } = best;
      return Array.from({ length: n }, (_, k) => {
        const r = floor(k / sp);
        const inReihe = r === re - 1 ? n - sp * (re - 1) : sp;
        const c = k - r * sp;
        return { x: f.x + (f.b * (c + 0.5)) / inReihe, y: f.y + (f.h * (r + 0.5)) / re, b: f.b / inReihe, h: f.h / re, s: min(best.gr * 0.84, 224) };
      });
    }
    function feldVon(w, d) {
      for (const i of [0, 1]) { const n = w.g[meine[i]].indexOf(d); if (n >= 0) return { ...felder(i, w.g[meine[i]].length)[n], halb: i }; }
      return null;
    }

    // --- Vormalen ------------------------------------------------------------------
    function vormalen(b0, h0, dpr) {
      // Beim Wechsel der Seite ist der Platz kurz ein Punkt gross.
      const winzig = b0 < 200 || h0 < 200;
      if (winzig && lay) return;
      const [b, h] = winzig ? [1000, 700] : [b0, h0];
      lay = legen(b, h);
      const c = W.fuellend(kueche, b, h, dpr, { y: 0.45 });
      const g = c.getContext("2d");
      if (!kueche) { g.fillStyle = "#6f8f7c"; g.fillRect(0, 0, c.width, c.height); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Vor jedem Kind liegt ein Tischtuch in seiner Farbe.
      for (const i of [0, 1]) {
        const f = lay.halb[i].feld;
        const F = farbeVon(meine[i]);
        g.save();
        W.rund(g, f.x + 2, f.y, f.b - 4, f.h, 26);
        g.shadowColor = "rgba(40,20,20,0.45)";
        g.shadowBlur = 18;
        g.shadowOffsetY = 6;
        g.fillStyle = F.hell;
        g.fill();
        g.shadowColor = "transparent";
        g.clip();
        g.globalAlpha = 0.13;
        g.fillStyle = F.farbe;
        for (let x = f.x; x < f.x + f.b; x += 44) g.fillRect(x, f.y, 22, f.h);
        for (let y = f.y; y < f.y + f.h; y += 44) g.fillRect(f.x, y, f.b, 22);
        g.globalAlpha = 1;
        const licht = g.createRadialGradient(f.x + f.b / 2, f.y + f.h * 0.4, 20, f.x + f.b / 2, f.y + f.h / 2, hypot(f.b, f.h) * 0.6);
        licht.addColorStop(0, "rgba(255,255,255,0.4)");
        licht.addColorStop(0.55, "rgba(255,255,255,0)");
        licht.addColorStop(1, "rgba(90,40,40,0.28)");
        g.fillStyle = licht;
        g.fillRect(f.x, f.y, f.b, f.h);
        g.globalAlpha = 1;
        g.restore();
        g.strokeStyle = F.farbe;
        g.lineWidth = 5;
        W.rund(g, f.x + 4.5, f.y + 2.5, f.b - 9, f.h - 5, 24);
        g.stroke();
        g.strokeStyle = "rgba(255,255,255,0.8)";
        g.lineWidth = 2;
        g.setLineDash([9, 7]);
        W.rund(g, f.x + 12, f.y + 10, f.b - 24, f.h - 20, 18);
        g.stroke();
        g.setLineDash([]);
      }
      schatten(g, lay.kx, lay.ky + lay.k * 0.49, lay.k * 0.5, 0.35);
      grund = c;
      fest = festGrund(b, h, dpr);
      papier = blattPapier(lay.halb[0].karte.b, lay.halb[0].karte.h, dpr);
      papierKlein = blattPapier(lay.blase[0].g, lay.blase[0].g, dpr, true);
      dunkel = null;
      karten.forEach((k) => { k.nebel = null; });
    }
    // Für den Schluss: dieselbe Küche, näher dran, und die Theke ist die Bühne.
    function festGrund(b, h, dpr) {
      const c = W.leinwand(b * dpr, h * dpr);
      const g = c.getContext("2d");
      g.fillStyle = "#6f8f7c";
      g.fillRect(0, 0, c.width, c.height);
      if (kueche) {
        const qh = kueche.height * 0.78;
        const f = max(c.height / qh, c.width / kueche.width);
        const qb = c.width / f;
        g.drawImage(kueche, (kueche.width - qb) / 2, qh - c.height / f, qb, c.height / f, 0, 0, c.width, c.height);
      }
      const v = g.createRadialGradient(c.width / 2, c.height * 0.6, c.height * 0.25, c.width / 2, c.height * 0.55, c.height);
      v.addColorStop(0, "rgba(255,240,190,0.1)");
      v.addColorStop(1, etappe === 4 ? "rgba(12,10,40,0.8)" : "rgba(30,10,40,0.5)");
      g.fillStyle = v;
      g.fillRect(0, 0, c.width, c.height);
      if (etappe === 4) { g.fillStyle = "rgba(20,18,60,0.45)"; g.fillRect(0, 0, c.width, c.height); }
      return c;
    }
    // Eine Rezeptkarte aus Pergament, unten rechts leicht eingerollt.
    function blattPapier(b, h, dpr, klein = false) {
      const R = 14;
      const c = W.leinwand((b + R * 2) * dpr, (h + R * 2) * dpr);
      const g = c.getContext("2d");
      g.scale(dpr, dpr);
      g.translate(R, R);
      W.rund(g, 0, 0, b, h, klein ? 18 : 20);
      g.shadowColor = "rgba(30,14,20,0.5)";
      g.shadowBlur = 11;
      g.shadowOffsetY = 5;
      const v = g.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, "#fffaf0");
      v.addColorStop(1, "#fbe6bd");
      g.fillStyle = v;
      g.fill();
      g.shadowColor = "transparent";
      g.lineWidth = 3;
      g.strokeStyle = DUNKEL;
      g.stroke();
      g.lineWidth = 2.5;
      g.strokeStyle = "rgba(176,120,60,0.45)";
      W.rund(g, 7, 7, b - 14, h - 14, 13);
      g.stroke();
      c.rand = R;
      return c;
    }
    const s = W.szene(wirt, { beiGroesse: (b, h, dpr) => vormalen(b, h, dpr) });
    if (!lay) vormalen(s.b, s.h, s.dpr);
    laden().then(() => { if (s) vormalen(s.b, s.h, s.dpr); });

    // --- Die Karte ------------------------------------------------------------------
    const artDer = (a) => (a[5] === L.KARTE.schatten && GERAETE[a[0]].art === "stell" ? 0 : a[5] === L.KARTE.kopf && a[0] === NR.kerzen ? 0 : a[5]);
    const umrisse = new Map();
    function umriss(d) {
      if (!blatt) return null;
      if (!umrisse.has(d)) {
        const c = W.leinwand(260, 260);
        const g = c.getContext("2d");
        geraet(g, d, 130, 130, 226, RUHE, 0);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = "#4a3560";
        g.fillRect(0, 0, 260, 260);
        umrisse.set(d, c);
      }
      return umrisse.get(d);
    }
    // Was auf der Karte steht: das Gerät, die Hand, die es vormacht, und
    // Punkte für «so oft».
    function auftragMalen(g, a, b, h, w) {
      const [d, wert, getan] = a;
      const G = GERAETE[d];
      const art = artDer(a);
      const punkte = G.art !== "stell" && wert > 1;
      const s1 = min(b * 0.86, h * (punkte ? 0.72 : 0.84));
      const cy = punkte ? -h * 0.085 : 0;
      const cx = -b * 0.045;
      if (art === L.KARTE.schatten) {
        const u = umriss(d);
        if (u) g.drawImage(u, cx - s1 * 0.575, cy - s1 * 0.575, s1 * 1.15, s1 * 1.15);
      } else if (G.art === "wurf") {
        // Das Ding bleibt immer zu sehen; ein zweites fliegt in den Kessel.
        const q = (uhr * 0.55) % 1;
        const f = K.klemm((q - 0.22) / 0.42, 0, 1);
        const x0 = cx - s1 * 0.17;
        const y0 = cy - s1 * 0.12;
        const zx = cx + s1 * 0.3;
        const zy = cy + s1 * 0.27;
        const x = K.misch(x0, zx, f);
        const y = K.misch(y0, zy - s1 * 0.16, f) - sin(f * PI) * s1 * 0.2;
        const kg = s1 * 0.54;
        const gr = s1 * 0.8 * (1 - f * 0.5);
        const oben = f < 0.66;
        geraet(g, d, x0, y0, s1 * 0.8, RUHE, 0);
        if (!oben && f < 1) geraet(g, d, x, y, gr, RUHE, 0);
        if (kessel) g.drawImage(kessel, zx - kg / 2, zy - kg * 0.42, kg, kg);
        if (oben && f > 0) geraet(g, d, x, y, gr, RUHE, 0);
        if (f < 0.95) teil(g, "hand", x - s1 * 0.02, y + gr * 0.3, s1 * 0.36, { dreh: 0.35, ay: 0.1 });
      } else {
        const [z, hx, hy, da] = vormachen(d, wert, uhr);
        geraet(g, d, cx, cy + s1 * 0.02, s1 * 0.9, z, uhr);
        if (da !== null) teil(g, "hand", cx + hx * s1, cy + hy * s1, s1 * 0.36, { dreh: -0.42, ax: 0.35, ay: 0.02, sy: da ? 0.94 : 1 });
      }
      if (punkte) {
        const r = min(h * 0.052, 13);
        const n = wert;
        const ab = cx - ((n - 1) * r * 2.7) / 2;
        for (let i = 0; i < n; i += 1) {
          const x = ab + i * r * 2.7;
          const y = h * 0.4;
          g.fillStyle = DUNKEL;
          g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          g.fillStyle = i < getan ? "#4fcf74" : "#fffdf6";
          g.beginPath(); g.arc(x, y, r * 0.72, 0, 7); g.fill();
        }
      }
      // Die Kerze am Rand brennt herunter: so lange gilt die Karte noch.
      const rest = K.klemm((a[4] - w.u) / (a[4] - a[3]), 0, 1);
      const kx = b * 0.432;
      const ku = h * 0.4;
      const kh = h * (0.05 + 0.52 * rest);
      const kb = max(6, b * 0.05);
      const knapp = rest < 0.25;
      W.rund(g, kx - kb / 2, ku - kh, kb, kh, kb * 0.35);
      g.fillStyle = knapp ? "#ff7d6b" : "#ff9cc4";
      g.fill();
      g.strokeStyle = DUNKEL;
      g.lineWidth = 2;
      g.stroke();
      flamme(g, kx, ku - kh + 1, kb * (knapp ? 0.75 : 0.62), uhr, knapp ? "#ff4d3a" : "#ff9a2e");
    }
    function karteMalen(g, p, x, y, b, h, w, bild, klein) {
      const k = karten[p];
      const a = w.a[p] || null;
      const id = a ? a[6] : 0;
      if (id !== k.id) {
        if (k.a) { k.weg = k.a; k.wegAb = uhr; }
        k.id = id;
        k.a = a;
        k.ab = uhr;
        k.nebel = null;
        k.frei = false;
        if (a && meine.includes(p)) W.klang("wusch", { laut: 0.5 });
      }
      if (a) k.a = a;
      const eine = (auftrag, dx, dy, dreh, gr) => {
        g.save();
        g.translate(x + dx, y + dy);
        g.rotate(dreh);
        g.scale(gr, gr);
        const R = bild.rand;
        if (!klein) {
          // Zwei Schnüre halten sie.
          g.strokeStyle = "#8a5a34";
          g.lineWidth = 3;
          g.beginPath(); g.moveTo(-b * 0.3, -h / 2 + 4); g.lineTo(-b * 0.2, -h / 2 - 260); g.moveTo(b * 0.3, -h / 2 + 4); g.lineTo(b * 0.2, -h / 2 - 260); g.stroke();
        }
        g.drawImage(bild, -b / 2 - R, -h / 2 - R, b + R * 2, h + R * 2);
        if (!klein) { const F = farbeVon(p); g.fillStyle = F.farbe; g.strokeStyle = DUNKEL; g.lineWidth = 2; for (const q of [-1, 1]) { g.beginPath(); g.arc(q * b * 0.3, -h / 2 + 8, 7, 0, 7); g.fill(); g.stroke(); } }
        g.save();
        if (artDer(auftrag) === L.KARTE.kopf) g.rotate(PI);
        auftragMalen(g, auftrag, b * 0.96, h * 0.96, w);
        g.restore();
        g.restore();
      };
      if (k.weg) {
        const q = (uhr - k.wegAb) / 0.45;
        if (q >= 1) k.weg = null;
        else if (k.gut) eine(k.weg, 0, -q * q * (h + y + 40), q * 0.2, 1 - q * 0.3);
        else eine(k.weg, q * 20, q * q * h * 1.2, q * 0.7, 1 - q * 0.5);
      }
      if (!k.a || !a) return;
      const da = uhr - k.ab;
      const q = min(1, da / 0.5);
      const feder = q < 1 ? 1 - cos(q * PI * 1.5) * (1 - q) : 1;
      const rest = (a[4] - w.u) / (a[4] - a[3]);
      const zappel = rest < 0.2 && !ruhig ? sin(uhr * 26) * 0.02 : 0;
      eine(a, 0, klein ? 0 : -(1 - feder) * (h + 40), (klein ? 0 : sin(uhr * 1.4 + p) * 0.018) + zappel, klein ? max(0.01, feder) : 1);
      if (artDer(a) === L.KARTE.dampf && !klein && !k.frei) nebelMalen(g, k, x, y, b, h);
    }
    // Beschlagene Karten: wischen, bis man genug sieht.
    function nebelMalen(g, k, x, y, b, h) {
      if (!k.nebel) {
        const c = W.leinwand(b, h);
        const n = c.getContext("2d");
        W.rund(n, 3, 3, b - 6, h - 6, 18);
        n.clip();
        n.fillStyle = "#dfe9ee";
        n.fillRect(0, 0, b, h);
        for (let i = 0; i < 26; i += 1) wolke(n, ((i * 73) % 100) * b * 0.01, ((i * 37) % 100) * h * 0.01, b * 0.16, 0.5, i % 2 ? "255,255,255" : "196,214,226");
        k.nebel = { c, g: n, weg: 0 };
        n.globalCompositeOperation = "destination-out";
      }
      g.globalAlpha = 0.97;
      g.drawImage(k.nebel.c, x - b / 2, y - h / 2);
      g.globalAlpha = 1;
      // Eine Hand zeigt es, solange niemand wischt.
      if (!k.nebel.weg && uhr - k.ab > 0.8) teil(g, "hand", x + sin(uhr * 4) * b * 0.24, y + h * 0.05, h * 0.36, { dreh: -0.4, ay: 0.05 });
    }
    function wischen(f) {
      for (const i of [0, 1]) {
        const k = karten[meine[i]];
        const o = lay.halb[i].karte;
        if (!k.a || k.frei || artDer(k.a) !== L.KARTE.dampf || !k.nebel) continue;
        const x = f.x - o.x + o.b / 2;
        const y = f.y - o.y + o.h / 2;
        if (x < -20 || y < -20 || x > o.b + 20 || y > o.h + 20) continue;
        const n = k.nebel.g;
        n.lineCap = "round";
        n.lineWidth = o.b * 0.34;
        n.beginPath();
        n.moveTo((f.lx ?? f.x) - o.x + o.b / 2, (f.ly ?? f.y) - o.y + o.h / 2);
        n.lineTo(x + 0.1, y);
        n.stroke();
        k.nebel.weg += hypot(f.x - (f.lx ?? f.x), f.y - (f.ly ?? f.y)) + 4;
        if (k.nebel.weg > o.b * 2.6) { k.frei = true; W.klang("glitzer"); funken.streu({ x: o.x, y: o.y, zahl: 10, farben: ["#ffffff", "#cfe6f2"], form: "tropfen", breit: o.b }); }
        return true;
      }
      return false;
    }

    // --- Der Kessel -------------------------------------------------------------------
    function kesselMalen(g, w, t) {
      const { kx, k } = lay;
      // Erst holt er Luft, dann niest er.
      const luft = niesen > 0.45 ? (1.3 - niesen) / 0.85 : 0;
      const wackel = ruhig ? 0 : schreck * sin(t * 38) * 0.035 + luft * sin(t * 20) * 0.02;
      const ky = lay.ky;
      const voll = K.klemm(w.m / plan.ziel, 0, 1);
      const farbe = farbSchreck > 0 ? (floor(t * 9) % 2 ? "#8c7a3a" : "#7d9a3a") : bunt(t);
      // Das Feuer darunter.
      g.lineCap = "round";
      for (const [f, dick] of [[DUNKEL, 0.1], ["#8a5530", 0.074]]) { g.strokeStyle = f; g.lineWidth = k * dick; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(kx - q * k * 0.27, ky + k * 0.57); g.lineTo(kx + q * k * 0.27, ky + k * 0.51); g.stroke(); } }
      for (const i of [-2, 2, -1, 1, 0]) flamme(g, kx + i * k * 0.115, ky + k * 0.575, k * (0.118 - abs(i) * 0.02) * (1 + min(1, feuer) * 0.75), t * 0.8 + i * 1.7, feuer > 0 && feuerBlau ? "#4f7bff" : "#ff9a2e", feuer > 0 && feuerBlau ? "#c9ecff" : "#fff0a0");
      g.save();
      g.translate(kx, ky + k * 0.5);
      g.rotate(wackel);
      g.scale(1 + schreck * 0.05 - luft * 0.05, 1 - schreck * 0.05 + luft * 0.1 + (ruhig ? 0 : sin(t * 3) * 0.004));
      g.translate(-k / 2, -k);
      if (kessel) g.drawImage(kessel, 0, 0, k, k);
      // Oben: der Trank steigt bis fast zum Rand.
      if (voll > 0.02) {
        const my = MUND[1] + (1 - voll) * 0.05;
        const r = MUND[2] * (0.86 + voll * 0.1);
        g.save();
        g.beginPath();
        g.ellipse(k * MUND[0], k * MUND[1], k * MUND[2], k * MUND[3], 0, 0, 7);
        g.clip();
        g.fillStyle = farbe;
        g.beginPath();
        g.ellipse(k * MUND[0], k * (my + 0.012), k * r, k * MUND[3] * 0.88, 0, 0, 7);
        g.fill();
        g.strokeStyle = "rgba(255,255,255,0.5)";
        g.lineWidth = k * 0.012;
        const dreh = w.ph === 2 ? t * (2 + w.ed.z * 8) : t * 0.8;
        g.beginPath();
        g.ellipse(k * MUND[0], k * (my + 0.012), k * r * 0.55, k * MUND[3] * 0.42, 0, dreh % 6.28, (dreh % 6.28) + 3.6);
        g.stroke();
        g.restore();
      }
      // Vorne im Fenster sieht man, wie voll er ist.
      const [fx, fy, fr] = [k * FENSTER[0], k * FENSTER[1], k * FENSTER[2]];
      g.save();
      g.beginPath();
      g.arc(fx, fy, fr, 0, 7);
      g.clip();
      const stand = fy + fr - 2 * fr * (0.04 + voll * 0.96);
      g.fillStyle = farbe;
      g.beginPath();
      g.moveTo(fx - fr, fy + fr);
      for (let i = 0; i <= 12; i += 1) g.lineTo(fx - fr + (i / 6) * fr, stand + sin(t * 3.4 + i * 0.9) * fr * 0.05 * (1 + schreck * 3));
      g.lineTo(fx + fr, fy + fr);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.5)";
      for (let i = 0; i < 7; i += 1) {
        const q = (t * (0.35 + (i % 3) * 0.12) + i * 0.37) % 1;
        const y = fy + fr - q * (fy + fr - stand);
        if (voll > 0.06) { g.beginPath(); g.arc(fx + sin(i * 2.4 + t * 0.7) * fr * 0.62, y, fr * (0.03 + (i % 3) * 0.022), 0, 7); g.fill(); }
      }
      g.fillStyle = "rgba(255,255,255,0.32)";
      g.beginPath();
      g.ellipse(fx - fr * 0.52, fy - fr * 0.55, fr * 0.24, fr * 0.1, -0.75, 0, 7);
      g.fill();
      g.restore();
      g.restore();
    }
    // Drei Sterne hängen über dem Kessel. Der dritte leert sich mit der Zeit,
    // dann der zweite; der erste bleibt.
    function sterneMalen(g, w, t) {
      const { y, r } = lay.sterne;
      [1, w.s < plan.drei ? 1 : K.klemm(1 - (w.s - plan.drei) / (plan.zwei - plan.drei), 0, 1), K.klemm(1 - w.s / plan.drei, 0, 1)].forEach((voll, i) => {
        const x = lay.kx + (i - 1) * r * 2.5;
        g.save();
        g.translate(x, y);
        g.strokeStyle = "rgba(60,40,50,0.7)";
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, -r); g.lineTo(0, -y - 4); g.stroke();
        if (!ruhig) g.rotate(sin(t * 1.3 + i) * 0.06);
        g.fillStyle = DUNKEL;
        W.FORMEN.stern(g, r * 1.24);
        g.fillStyle = "#83708f";
        W.FORMEN.stern(g, r);
        if (voll > 0) {
          g.save();
          g.beginPath();
          g.rect(-r * 1.2, r * 0.85 - voll * r * 1.86, r * 2.4, r * 2);
          g.clip();
          g.fillStyle = voll < 0.2 && floor(t * 4) % 2 ? "#ff9d3a" : "#ffd23f";
          W.FORMEN.stern(g, r);
          g.restore();
        }
        g.restore();
      });
    }

    // --- Die vier Tiere -------------------------------------------------------------------
    function tier(g, p, x, y, h, o = {}) {
      const L0 = plan.leute[p];
      const huepf = hopp[p] > 0 && !ruhig ? abs(sin(hopp[p] * PI * 2)) * h * 0.16 : 0;
      schatten(g, x, y, h * 0.3, 0.22);
      W.figurMalen(g, L0.tier, L0.farbe, x, y - huepf, h, { quetsch: o.quetsch ?? (ruhig ? 0 : sin(uhr * 2.1 + p * 1.7) * 0.014), kipp: (o.kipp || 0) + (gestank > 0 && !ruhig ? sin(uhr * 9 + p) * 0.09 * min(1, gestank) : 0), spiegel: o.spiegel || false });
      if (schleim > 0) {
        // Nach einem Rülpser kleben Kleckse auf allen – das geht vorbei.
        g.globalAlpha = min(1, schleim);
        g.fillStyle = "#a6cf4a";
        g.strokeStyle = "#5d7d24";
        g.lineWidth = 1.5;
        [[-0.14, -0.72, 0.09], [0.1, -0.52, 0.07], [0.02, -0.86, 0.06], [-0.06, -0.3, 0.08]].forEach(([a, b, r], i) => {
          const f = (2 - schleim) * 0.05;
          g.beginPath();
          g.ellipse(x + a * h, y + (b + f * (i % 2 ? 1.4 : 0.7)) * h, r * h, r * h * (1 + f * 3), 0, 0, 7);
          g.fill();
          g.stroke();
        });
        g.globalAlpha = 1;
      }
    }
    const ortVon = (p) => { const i = meine.indexOf(p); return i >= 0 ? lay.meine[i] : lay.andere[andere.indexOf(p)]; };

    // --- Was in den Kessel fliegt -----------------------------------------------------------
    const mund = () => ({ x: lay.kx, y: lay.ky - lay.k * 0.38 });
    function fliegen(d, x, y, s0, { dauer = 0.55, wert = 0 } = {}) { flug.push({ d, x, y, s: s0, t: 0, dauer, wert }); }
    // Was aus einem Gerät in den Kessel kommt: Töne, Feuer, Teig, ein Mond …
    function zutat(g, d, r, wert) {
      const blase = (f) => { g.fillStyle = f; g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * 0.8, 0, 7); g.fill(); g.stroke(); };
      switch (GERAETE[d].id) {
        case "glocke":
          g.strokeStyle = DUNKEL;
          g.fillStyle = "#ffd23f";
          g.lineWidth = r * 0.2;
          g.beginPath(); g.moveTo(-r * 0.4, r * 0.7); g.lineTo(-r * 0.4, -r); g.lineTo(r * 0.8, -r * 1.2); g.lineTo(r * 0.8, r * 0.5); g.stroke();
          for (const [x, y] of [[-0.65, 0.75], [0.55, 0.55]]) { g.beginPath(); g.ellipse(x * r, y * r, r * 0.4, r * 0.3, -0.3, 0, 7); g.fill(); g.lineWidth = r * 0.12; g.stroke(); }
          break;
        case "frosch": teil(g, "frosch2", 0, 0, r * 2.6); break;
        case "drache": flamme(g, 0, r, r * 1.1, uhr, "#5a7bff", "#d5ecff"); break;
        case "kerzen": flamme(g, 0, r, r, uhr); break;
        case "balg": wolke(g, 0, 0, r * 1.2, 0.95); break;
        case "pfeffer": wolke(g, 0, 0, r, 0.9, "92,66,52"); break;
        case "muehle": wolke(g, 0, 0, r, 0.9, "176,120,60"); break;
        case "buch": zeichen(g, wert, 0, 0, r * 1.1); break;
        case "holz": g.fillStyle = "#f7dca6"; g.strokeStyle = "#a8743c"; g.lineWidth = r * 0.16; W.FORMEN.stern(g, r * 1.2); g.stroke(); break;
        default: blase(d === NR.hebel ? HEBEL[wert] : d === NR.fass ? "#6cc8ff" : "#a05ad6");
      }
    }
    function flugMalen(g, dt) {
      const m = mund();
      for (let i = flug.length - 1; i >= 0; i -= 1) {
        const f = flug[i];
        f.t += dt / f.dauer;
        const q = min(1, f.t);
        const x = K.misch(f.x, m.x, q);
        const y = K.misch(f.y, m.y, q) - sin(q * PI) * lay.k * 0.45;
        g.save();
        g.translate(x, y);
        g.rotate(q * 5 * (f.x < m.x ? 1 : -1));
        const gr = f.s * (1 - q * 0.55);
        if (GERAETE[f.d].art === "wurf") geraet(g, f.d, 0, 0, gr, RUHE, 0); else zutat(g, f.d, gr * 0.2, f.wert);
        g.restore();
        if (f.t >= 1) {
          flug.splice(i, 1);
          funken.streu({ x: m.x, y: m.y, zahl: 12, farben: [bunt(uhr), "#ffffff"], form: "tropfen", tempo: 210, gross: 6, breit: lay.k * 0.3 });
          W.klang("plopp", { hoehe: 0.8 + (f.d % 5) * 0.12 });
          if (f.d === NR.socke) gestank = 2.6;
          if (f.d === NR.balg || f.d === NR.drache) { feuer = 1.6; feuerBlau = f.d === NR.drache; }
          if (f.d === NR.pfeffer) niesen = 1.3;
        }
      }
    }

    // ---------------------------------------------------------------------------------------
    // Die Finger
    // ---------------------------------------------------------------------------------------
    function wirkt(p, d) {
      const z = zst(d);
      z.wipp = 1;
      const id = GERAETE[d].id;
      if (id === "glocke") W.klang("glocke");
      else if (id === "frosch") ton("quak");
      else if (id === "balg") ton("pff");
      else if (id === "drache") ton("fauch");
      else if (id === "fass") W.klang("platsch");
      else if (id === "pfeffer") W.klang("tick", { hoehe: 1.6 });
      else if (id === "loeffel" || id === "muehle") ton("schwapp");
      else if (id === "holz") W.klang("tipp", { hoehe: 0.6 });
      else W.klang("klick");
      hopp[p] = 0.5;
    }
    function einmal(p, d) { wirkt(p, d); ctx.ereignis(p, "t", d); }
    function stellen(p, d, v) {
      lokal.set(d, { v, bis: uhr + 1.6 });
      const z = zst(d);
      z.wipp = 1;
      W.klang(d === NR.buch ? "wusch" : d === NR.kerzen ? "tipp" : "klick", { hoehe: 1 + v * 0.1 });
      ctx.ereignis(p, "v", d, v);
    }
    const mitteVon = (i) => { const f = lay.halb[i].feld; return { x: f.x + f.b / 2, y: f.y + f.h / 2, r: min(f.b, f.h) * 0.34 }; };
    // Der Kobold hüpft weg, wenn man ihn eine Weile gekitzelt hat.
    function koboldOrt(i, w) {
      const f = lay.halb[i].feld;
      const p = meine[i];
      const n = floor((w.ed?.f[p] || 0) / (L.kitzel(plan, p) / 2 + 0.01)) + w.e * 2 + p;
      const [qx, qy] = [[0.36, 0.32], [0.62, 0.66], [0.62, 0.3], [0.38, 0.68]][n % 4];
      return { x: f.x + f.b * qx, y: f.y + f.h * (0.12 + qy * 0.86), g: min(f.b, f.h * 0.86) * 0.6, n };
    }
    const lampenOrt = (i) => { const f = lay.halb[i].feld; const l = (meine[i] % 2 ? 0.36 : 0.62); return { x: f.x + f.b * l, y: f.y + f.h * 0.28, g: min(f.b * 0.55, f.h * 0.5, 210) }; };

    function ab(f) {
      const w = welt;
      if (!w || !ctx.laeuft()) return;
      const p = meine[f.halb];
      f.p = p;
      f.lx = f.x;
      f.ly = f.y;
      if (w.ph === 0 && wischen(f)) { f.tat = "wisch"; return; }
      if (!istKind(p)) return;
      if (w.ph === 1 || w.ph === 2) {
        const a = w.ed.a;
        if (a === "deckel") {
          const m = mitteVon(f.halb);
          if (hypot(f.x - m.x, f.y - m.y) < max(m.r * 1.35, 90)) { f.tat = "deckel"; ctx.setze(p, 1); W.klang("plumps", { laut: 0.6 }); }
        } else if (a === "kobold") {
          const o = koboldOrt(f.halb, w);
          if (hypot(f.x - o.x, f.y - o.y) < max(o.g * 0.62, 70)) { f.tat = "kobold"; f.weg = 0; kitzeln(p); }
        } else if (a === "licht") {
          const o = lampenOrt(f.halb);
          if (hypot(f.x - o.x, f.y - o.y - o.g * 0.45) < max(o.g * 0.6, 80)) f.tat = "licht";
        } else if (a === "ruehren") { f.tat = "ruehren"; const m = mitteVon(f.halb); f.w = atan2(f.y - m.y, f.x - m.x); f.sum = 0; }
        return;
      }
      if (w.ph !== 0) return;
      for (const [nr, x, y, r] of blasenHier(w, f.halb)) {
        if (hypot(f.x - x, f.y - y) < max(r * 1.3, 34)) {
          geplatzt.add(nr);
          ctx.ereignis(p, "b", nr);
          W.klang("plopp", { hoehe: 1.7 });
          funken.streu({ x, y, zahl: 12, farben: [bunt(uhr), "#ffffff"], form: ["funke", "tropfen"], tempo: 150 });
          f.tat = "blase";
          return;
        }
      }
      const liste = w.g[p];
      const fl = felder(f.halb, liste.length);
      const n = fl.findIndex((o) => abs(f.x - o.x) < o.b / 2 && abs(f.y - o.y) < o.h / 2);
      if (n < 0) return;
      const d = liste[n];
      const o = fl[n];
      const G = GERAETE[d];
      const z = zst(d);
      if (L.gesperrt(w, d)) { z.wipp = 0.3; W.klang("boing", { laut: 0.5 }); return; }
      Object.assign(f, { tat: "geraet", d, art: G.art, o, weg: 0, sum: 0, seit: performance.now() });
      z.finger = f.id;
      if (G.art === "tipp") einmal(p, d);
      else if (G.art === "kreis") { f.w = null; ton("schwapp"); } else if (G.art === "pump") { f.oben = f.y; f.unten = f.y; f.runter = false; } else if (G.art === "wurf") { W.klang("nimm", { laut: 0.6 }); } else if (d === NR.kerzen) {
        const i = K.klemm(floor((f.x - (o.x - o.s * 0.42)) / (o.s * 0.28)), 0, 2);
        stellen(p, d, wertVon(w, d) ^ (1 << i));
      } else if (d === NR.hebel) { f.v = wertVon(w, d); hebelZiehen(f); }
    }
    function kitzeln(p) {
      ctx.ereignis(p, "k");
      W.klang("kicher", { hoehe: 1 + Math.random() * 0.3, laut: 0.8 });
      kicher[meine.indexOf(p)] = 1;
      const o = koboldOrt(meine.indexOf(p), welt);
      funken.streu({ x: o.x, y: o.y, zahl: 5, farben: ["#ffe27a", "#ffffff"], form: ["stern", "herz"], breit: o.g * 0.5 });
    }
    const kicher = [0, 0];
    function hebelZiehen(f) {
      const a = atan2(f.x - f.o.x, -(f.y - (f.o.y + f.o.s * 0.2)));
      const heb = K.klemm(a, -1.1, 1.1);
      zst(f.d).heb = heb;
      f.v = heb < -0.45 ? 0 : heb > 0.45 ? 2 : 1;
    }
    function zieh(f) {
      const w = welt;
      if (!w || !f.tat) return;
      const p = f.p;
      const dx = f.x - f.lx;
      const dy = f.y - f.ly;
      const weg = hypot(dx, dy);
      if (f.tat === "wisch") wischen(f);
      else if (f.tat === "kobold") {
        if (w.ed?.a !== "kobold") f.tat = "";
        else {
          const o = koboldOrt(meine.indexOf(p), w);
          if (hypot(f.x - o.x, f.y - o.y) < max(o.g * 0.75, 80)) f.weg += weg;
          if (f.weg > 70) { f.weg = 0; kitzeln(p); }
        }
      } else if (f.tat === "licht") {
        if (f.y - f.y0 > 46 && w.ed?.a === "licht") { f.tat = ""; ctx.ereignis(p, "l"); W.klang("klick"); }
      } else if (f.tat === "ruehren") {
        const m = mitteVon(meine.indexOf(p));
        if (hypot(f.x - m.x, f.y - m.y) > 14) {
          const q = atan2(f.y - m.y, f.x - m.x);
          const d = abs(atan2(sin(q - f.w), cos(q - f.w)));
          f.w = q;
          f.sum += min(d, 0.9);
          if (f.sum > 0.35) { f.sum = 0; gedreht[p] = uhr; }
        }
      } else if (f.tat === "geraet") {
        if (w.ph !== 0) { loslassen(f); return; }
        const z = zst(f.d);
        const { o } = f;
        if (f.art === "kreis") {
          const my = o.y - o.s * (f.d === NR.muehle ? 0.3 : 0.05);
          if (hypot(f.x - o.x, f.y - my) > o.s * 0.09) {
            const q = atan2((f.y - my) * 1.2, f.x - o.x);
            if (f.w !== null) { const d = atan2(sin(q - f.w), cos(q - f.w)); f.sum += d; z.dreh += d; }
            f.w = q;
            if (abs(f.sum) > 5.4) { f.sum = 0; einmal(p, f.d); }
          }
        } else if (f.art === "pump") {
          z.druck = K.klemm((f.y - f.oben) / (o.s * 0.3), 0, 1);
          if (!f.runter) { f.oben = min(f.oben, f.y); if (f.y - f.oben > o.s * 0.2) { f.runter = true; f.unten = f.y; einmal(p, f.d); } } else { f.unten = max(f.unten, f.y); if (f.unten - f.y > o.s * 0.13) { f.runter = false; f.oben = f.y; } }
        } else if (f.art === "schuettel" || f.art === "roll") {
          z.schub = K.klemm((f.x - o.x) / (o.s * 0.4), -1, 1);
          f.weg += f.art === "roll" ? abs(dx) : weg;
          if (f.weg > o.s * (f.art === "roll" ? 1.5 : 1.7)) { f.weg = 0; einmal(p, f.d); }
        } else if (f.d === NR.hebel) hebelZiehen(f);
        else if (f.d === NR.buch) f.weg += dx;
      }
      f.lx = f.x;
      f.ly = f.y;
    }
    function loslassen(f) {
      const z = f.d === undefined ? null : zst(f.d);
      if (z && z.finger === f.id) { z.finger = null; z.halt = 0; }
      f.tat = "";
    }
    function auf(f, e) {
      const w = welt;
      if (!w || !f.tat) return;
      const p = f.p;
      if (f.tat === "deckel") { if (!finger.alle().some((x) => x !== f && x.tat === "deckel" && x.p === p)) ctx.setze(p, 0); } else if (f.tat === "geraet" && w.ph === 0 && e) {
        const { o, d } = f;
        if (f.art === "wurf") {
          const m = mund();
          const weit = hypot(f.x - o.x, f.y - o.y);
          const ganz = hypot(m.x - o.x, m.y - o.y);
          const drin = hypot(f.x - lay.kx, f.y - lay.ky) < lay.k * 0.72;
          // Auch ein Schubs in seine Richtung genügt.
          const hin = weit > ganz * 0.42 && ((f.x - o.x) * (m.x - o.x) + (f.y - o.y) * (m.y - o.y)) / (weit * ganz) > 0.82;
          if (drin || hin) { fliegen(d, f.x, f.y, o.s, { dauer: drin ? 0.32 : 0.45 }); zst(d).weg = uhr; ctx.ereignis(p, "t", d); hopp[p] = 0.5; } else { zst(d).zurueck = { x: f.x, y: f.y, t: uhr }; if (weit > 12) W.klang("runter", { laut: 0.5 }); }
        } else if (d === NR.hebel) { if (f.v !== wertVon(w, d)) stellen(p, d, f.v); } else if (d === NR.buch) {
          // Wischen blättert; ein Tipp rechts vor, links zurück.
          const vor = abs(f.weg) > 24 ? f.weg < 0 : f.x > o.x;
          zst(d).blaettern = 1;
          zst(d).vor = vor;
          stellen(p, d, (wertVon(w, d) + (vor ? 1 : 3)) % 4);
        }
      }
      loslassen(f);
    }
    const finger = W.finger(wirt, { ab, zieh, auf });

    // --- Blasen ------------------------------------------------------------------------------
    const geplatzt = new Set();
    function blasenHier(w, i) {
      const p = meine[i];
      return L.blasen(w).filter(([nr]) => nr % 4 === p && !geplatzt.has(nr)).map(([nr, q]) => {
        const seite = i ? 1 : -1;
        const r = min(lay.k * 0.11, 32) * min(1, q * 8);
        const m = mund();
        const breit = lay.quer ? lay.k * 0.36 : lay.b * 0.2;
        return [nr, m.x + seite * (lay.k * 0.12 + breit * min(1, q * 1.6) + sin(q * 9 + nr) * lay.k * 0.04), m.y - q * min(m.y - 10, lay.k * 1.05), r];
      });
    }

    // ---------------------------------------------------------------------------------------
    // Die Ereignisse
    // ---------------------------------------------------------------------------------------
    // Ein grosser runder Griff in der Farbe des Kindes.
    function griff(g, i, x, y, r, an) {
      const F = farbeVon(meine[i]);
      const puls = an || ruhig ? 1 : 1 + sin(uhr * 6) * 0.05;
      g.fillStyle = "rgba(40,20,40,0.35)";
      g.beginPath(); g.arc(x, y + 6, r * puls, 0, 7); g.fill();
      g.fillStyle = an ? "#5fd07f" : "#fffaf0";
      g.beginPath(); g.arc(x, y, r * puls, 0, 7); g.fill();
      g.lineWidth = 9;
      g.strokeStyle = F.farbe;
      g.stroke();
    }
    // Wer ist schon dabei? Alle vier Tiere, die Fehlenden blass.
    function dabei(g, f, x, y, h) {
      [0, 1, 2, 3].forEach((p) => {
        const px = x + (p - 1.5) * h * 0.66;
        if (f[p]) { W.figurMalen(g, plan.leute[p].tier, plan.leute[p].farbe, px, y - (ruhig ? 0 : abs(sin(uhr * 7 + p)) * h * 0.1), h); return; }
        const u = leer(p);
        if (u) g.drawImage(u, px - h / 2, y - h * 0.978, h, h);
      });
    }
    // Wer noch fehlt, ist erst ein Umriss in seiner Farbe.
    const leere = [];
    function leer(p) {
      if (!leere[p]) {
        const f = W.figurJetzt(plan.leute[p].tier, plan.leute[p].farbe, 256);
        if (!f) return null;
        const c = W.leinwand(256, 256);
        const g = c.getContext("2d");
        g.drawImage(f, 0, 0);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = farbeVon(p).tief;
        g.fillRect(0, 0, 256, 256);
        const d = W.leinwand(256, 256);
        const n = d.getContext("2d");
        n.globalAlpha = 0.9;
        for (let i = 0; i < 12; i += 1) n.drawImage(c, cos(i * 0.524) * 5, sin(i * 0.524) * 5);
        n.globalCompositeOperation = "source-over";
        g.fillStyle = farbeVon(p).hell;
        g.fillRect(0, 0, 256, 256);
        n.drawImage(c, 0, 0);
        leere[p] = d;
      }
      return leere[p];
    }
    function deckelMalen(g, w) {
      const { kx, k } = lay;
      const m = mund();
      const { z } = w.ed;
      const halten = meine.map((p) => (istKind(p) ? Boolean(ctx.eigen(p)) : w.ed.f[p]));
      const f = [0, 1, 2, 3].map((p) => (meine.includes(p) ? halten[meine.indexOf(p)] : w.ed.f[p]));
      const zahl = f.filter(Boolean).length;
      const druck = (1 - z) * (1 - zahl * 0.21);
      const hub = k * (0.05 + druck * 0.22) + (ruhig ? 0 : abs(sin(uhr * 13)) * k * 0.07 * druck);
      // Schaum quillt heraus, je weniger halten, desto mehr.
      for (let i = 0; i < 13; i += 1) {
        const q = (uhr * 0.7 + i * 0.173) % 1;
        const seite = i % 2 ? 1 : -1;
        const x = kx + seite * k * (0.16 + q * 0.34);
        const y = m.y - hub * 0.4 + q * q * k * 0.75 * (0.3 + druck);
        g.fillStyle = i % 3 ? bunt(uhr) : "#ffffff";
        const r = k * (0.045 + (i % 4) * 0.014) * (0.35 + druck);
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.strokeStyle = "rgba(255,255,255,0.85)";
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.7)";
        g.beginPath(); g.arc(x - r * 0.32, y - r * 0.35, r * 0.24, 0, 7); g.fill();
      }
      teil(g, "deckel", kx + (ruhig ? 0 : sin(uhr * 17) * k * 0.012 * druck), m.y - hub, k * 0.86, { dreh: ruhig ? 0 : sin(uhr * 11) * 0.09 * druck, ay: 0.62 });
      // Wer hält, steht oben auf dem Deckel.
      dabei(g, f, kx, m.y - hub - k * 0.1, k * 0.36);
      for (const i of [0, 1]) {
        const o = mitteVon(i);
        griff(g, i, o.x, o.y, o.r, halten[i]);
        if (z > 0 && zahl === 4) { g.strokeStyle = "#2fa85c"; g.lineWidth = 12; g.beginPath(); g.arc(o.x, o.y, o.r + 13, -PI / 2, -PI / 2 + z * PI * 2); g.stroke(); }
        teil(g, "handschuh", o.x, o.y + (halten[i] ? 6 : ruhig ? 0 : sin(uhr * 6) * 7 - 6), o.r * 1.35, { sy: halten[i] ? 0.93 : 1 });
      }
    }
    function koboldMalen(g, w, dt) {
      for (const i of [0, 1]) {
        const p = meine[i];
        kicher[i] = max(0, kicher[i] - dt * 1.7);
        if (w.ed.f[p] >= L.kitzel(plan, p)) continue;
        const o = koboldOrt(i, w);
        const auftritt = min(1, w.ed.t * 2.4);
        schatten(g, o.x, o.y + o.g * 0.48, o.g * 0.3);
        const lacht = kicher[i] > 0.05;
        teil(g, lacht ? "kobold2" : floor(uhr * 1.1) % 3 ? "kobold" : "kobold3", o.x + (lacht && !ruhig ? sin(uhr * 40) * 4 : 0), o.y + o.g * 0.48, o.g * auftritt, { ay: 1, dreh: lacht && !ruhig ? sin(uhr * 24) * 0.09 : 0, sy: 1 + (ruhig ? 0 : sin(uhr * 7) * 0.02) });
        // Er jongliert mit dem, was er gestohlen hat.
        w.g[p].forEach((d, n) => {
          const a = uhr * 2.2 + (n / w.g[p].length) * PI * 2;
          geraet(g, d, o.x + cos(a) * o.g * 0.52, o.y - o.g * 0.5 + sin(a) * o.g * 0.24, o.g * 0.3 * auftritt, RUHE, uhr);
        });
        if (!lacht && w.ed.f[p] === 0) teil(g, "hand", o.x + sin(uhr * 7) * o.g * 0.24, o.y + o.g * 0.05, o.g * 0.4, { dreh: -0.4, ay: 0.05, ax: 0.35 });
      }
      // Über dem Kessel: So viele Kobolde sind noch da.
      const k = lay.k * 0.3;
      [0, 1, 2, 3].forEach((p) => {
        const weg = w.ed.f[p] >= L.kitzel(plan, p);
        g.globalAlpha = weg ? 0.25 : 1;
        teil(g, weg ? "kobold2" : "kobold", lay.kx + (p - 1.5) * k * 0.82, mund().y - lay.k * 0.16, k, { ay: 1 });
        g.globalAlpha = 1;
      });
    }
    function lichtMalen(g, w) {
      const an = w.ed.f;
      const s0 = an.join("");
      if (!dunkel || dunkel.s !== s0) {
        const c = W.leinwand(lay.b / 2, lay.h / 2);
        const n = c.getContext("2d");
        n.fillStyle = "rgba(14,10,38,0.93)";
        n.fillRect(0, 0, c.width, c.height);
        n.globalCompositeOperation = "destination-out";
        const loch = (x, y, r) => { const v = n.createRadialGradient(x / 2, y / 2, r * 0.08, x / 2, y / 2, r / 2); v.addColorStop(0, "rgba(0,0,0,0.95)"); v.addColorStop(1, "rgba(0,0,0,0)"); n.fillStyle = v; n.fillRect(0, 0, c.width, c.height); };
        for (const i of [0, 1]) { const o = lampenOrt(i); loch(o.x, o.y, an[meine[i]] ? lay.halb[i].feld.b * 1.5 : o.g * 0.55); }
        const zahl = an.filter(Boolean).length;
        loch(lay.kx, lay.ky, lay.k * (0.7 + zahl * 0.35));
        dunkel = { c, s: s0 };
      }
      g.drawImage(dunkel.c, 0, 0, lay.b, lay.h);
      // Nur die Augen leuchten noch.
      [0, 1, 2, 3].forEach((p) => {
        if (an[p]) return;
        const o = ortVon(p);
        if (!o || (uhr + p * 0.8) % 3 < 0.14) return;
        for (const q of [-1, 1]) {
          g.fillStyle = "#fffbe0";
          g.beginPath(); g.ellipse(o.x + q * o.h * 0.1, o.y - o.h * 0.66, o.h * 0.062, o.h * 0.075, 0, 0, 7); g.fill();
          g.fillStyle = "#1d1330";
          g.beginPath(); g.arc(o.x + q * o.h * 0.1 + sin(uhr * 1.7) * o.h * 0.02, o.y - o.h * 0.65, o.h * 0.032, 0, 7); g.fill();
        }
      });
      for (const i of [0, 1]) {
        const p = meine[i];
        const o = lampenOrt(i);
        const zug = finger.alle().find((f) => f.tat === "licht" && f.p === p);
        const y = zug ? K.klemm(zug.y - zug.y0, 0, 50) * 0.5 : 0;
        const w0 = ruhig ? 0 : sin(uhr * 2 + i) * 0.07;
        g.strokeStyle = "#c9a36a";
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(o.x, -10); g.lineTo(o.x, o.y - o.g * 0.48 + y); g.stroke();
        g.globalAlpha = an[p] ? 1 : 0.75;
        teil(g, "lampe", o.x, o.y - o.g * 0.5 + y, o.g, { ay: 0, dreh: w0 });
        g.globalAlpha = 1;
        if (!an[p] && istKind(p)) {
          const q = (uhr * 0.9) % 1;
          const hx = o.x - sin(w0) * o.g * 0.98;
          g.strokeStyle = "rgba(255,235,150,0.9)";
          g.lineWidth = 4;
          g.beginPath(); g.arc(hx, o.y + o.g * 0.45 + y, o.g * (0.14 + q * 0.1), 0, 7); g.stroke();
          if (!zug) teil(g, "hand", hx + 4, o.y + o.g * 0.45 + q * 44, o.g * 0.42, { dreh: -0.35, ax: 0.35, ay: 0.05 });
        }
      }
    }
    // Der Wirbelwind saugt alles ein und wirft es woanders wieder hinaus.
    function wirbelMalen(g, w) {
      const t0 = w.ed.t;
      g.lineCap = "round";
      for (let i = 0; i < 9; i += 1) {
        const q = (uhr * 0.8 + i / 9) % 1;
        g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - q)})`;
        g.lineWidth = 5;
        g.beginPath();
        g.ellipse(lay.kx, lay.ky - lay.k * 0.1, q * lay.b * 0.55, q * lay.h * 0.42, 0, uhr * 5 + i, uhr * 5 + i + 1.7);
        g.stroke();
      }
      for (const i of [0, 1]) {
        const p = meine[i];
        const raus = t0 < 1.4;
        const liste = raus ? (gWirbel || w.g)[p] : w.g[p];
        felder(i, liste.length).forEach((o, n) => {
          const q = raus ? K.klemm(t0 / 1.2 - n * 0.06, 0, 1) : 1 - K.klemm((t0 - 1.5) / 1.1 - n * 0.06, 0, 1);
          if (q >= 1) return;
          const e = q * q;
          const a = e * 5;
          const dx = o.x - lay.kx;
          const dy = o.y - lay.ky;
          const r = 1 - e;
          g.save();
          g.translate(lay.kx + (dx * cos(a) - dy * sin(a)) * r, lay.ky + (dx * sin(a) + dy * cos(a)) * r);
          g.rotate(a);
          const d = liste[n];
          geraet(g, d, 0, 0, o.s * (1 - e * 0.8), { ...RUHE, v: STELL[d] !== undefined ? w.st[STELL[d]] : 0 }, uhr);
          g.restore();
        });
      }
    }
    function ruehrenMalen(g, w) {
      const { z } = w.ed;
      const zahl = w.ed.f.filter((x) => x > 0).length;
      const m = mund();
      const a = uhr * (1 + zahl * 1.8);
      // Die grosse Kelle im Kessel.
      g.save();
      g.beginPath();
      g.rect(lay.kx - lay.k, m.y - lay.k * 2, lay.k * 2, lay.k * 2 + lay.k * 0.03);
      g.clip();
      teil(g, "kelle", m.x + cos(a) * lay.k * 0.17, m.y + lay.k * 0.2 + sin(a) * lay.k * 0.04, lay.k * 0.95, { ay: 1, ax: 0.35, dreh: -0.3 + cos(a) * 0.16 });
      g.restore();
      // Der Ring um den Kessel füllt sich, solange alle vier rühren.
      g.lineCap = "round";
      g.lineWidth = 14;
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.beginPath(); g.arc(lay.kx, lay.ky, lay.k * 0.68, 0, 7); g.stroke();
      if (z > 0.01) { g.strokeStyle = bunt(uhr); g.beginPath(); g.arc(lay.kx, lay.ky, lay.k * 0.68, -PI / 2, -PI / 2 + z * PI * 2); g.stroke(); }
      for (const i of [0, 1]) {
        const p = meine[i];
        const o = mitteVon(i);
        const dreht = istKind(p) ? uhr - gedreht[p] < 0.4 && gedreht[p] > 0 : w.ed.f[p] > 0;
        const F = farbeVon(p);
        g.fillStyle = dreht ? "rgba(255,250,235,0.95)" : "rgba(255,250,235,0.85)";
        g.beginPath(); g.arc(o.x, o.y, o.r * 1.2, 0, 7); g.fill();
        g.strokeStyle = F.farbe;
        g.lineWidth = 8;
        g.stroke();
        // Pfeile im Kreis
        const r = o.r * 0.84;
        const w0 = uhr * (dreht ? 5 : 1.6);
        g.lineWidth = o.r * 0.13;
        g.strokeStyle = dreht ? "#5fd07f" : F.farbe;
        g.fillStyle = g.strokeStyle;
        for (const q of [0, PI]) {
          g.beginPath(); g.arc(o.x, o.y, r, w0 + q, w0 + q + 2.2); g.stroke();
          const e = w0 + q + 2.45;
          g.save();
          g.translate(o.x + cos(e - 0.2) * r, o.y + sin(e - 0.2) * r);
          g.rotate(e + PI / 2 - 0.15);
          g.beginPath(); g.moveTo(o.r * 0.23, 0); g.lineTo(-o.r * 0.08, -o.r * 0.18); g.lineTo(-o.r * 0.08, o.r * 0.18); g.fill();
          g.restore();
        }
        W.figurMalen(g, plan.leute[p].tier, plan.leute[p].farbe, o.x, o.y + o.r * 0.5, o.r * 1.05, { kipp: dreht && !ruhig ? sin(uhr * 9) * 0.12 : 0 });
        if (!dreht) teil(g, "hand", o.x + cos(uhr * 3.4) * r, o.y + sin(uhr * 3.4) * r, o.r * 0.6, { dreh: -0.35, ax: 0.35, ay: 0.05 });
      }
      dabei(g, w.ed.f.map((x) => x > 0), lay.kx, m.y - lay.k * (lay.quer ? 0.42 : 0.3), lay.k * 0.34);
    }

    // ---------------------------------------------------------------------------------------
    // Der Trank wirkt
    // ---------------------------------------------------------------------------------------
    const puppen = [0, 1, 2, 3].map(() => W.leinwand(320, 320));
    // Ein Tier auf einer eigenen kleinen Leinwand, damit man es umfärben kann.
    function puppe(p, malen) {
      const c = puppen[p];
      const g = c.getContext("2d");
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.clearRect(0, 0, 320, 320);
      const f = W.figurJetzt(plan.leute[p].tier, plan.leute[p].farbe, 320);
      if (f) g.drawImage(f, 0, 0);
      g.globalCompositeOperation = "source-atop";
      malen(g);
      g.globalCompositeOperation = "source-over";
      return c;
    }
    function puppeMalen(g, c, x, y, h, { kipp = 0, sx = 1, sy = 1, alpha = 1 } = {}) {
      g.save();
      g.translate(x, y);
      g.rotate(kipp);
      g.scale(sx, sy);
      g.globalAlpha = alpha;
      g.drawImage(c, -h / 2, -h * 0.978, h, h);
      g.restore();
    }
    // Der Kopf des einen auf dem Körper des anderen.
    function kopftausch(p) {
      const a = plan.leute[p];
      const b = plan.leute[(p + 1) % 4];
      const fa = W.figurJetzt(a.tier, a.farbe, 320);
      const fb = W.figurJetzt(b.tier, b.farbe, 320);
      if (!fa || !fb) return null;
      const c = puppen[p];
      const g = c.getContext("2d");
      g.clearRect(0, 0, 320, 320);
      const [ay, ax] = HALS[a.tier];
      const [by, bx, br] = HALS[b.tier];
      const oben = ay * 320 - 6;
      g.drawImage(fa, 0, oben, 320, 320 - oben, 0, oben, 320, 320 - oben);
      const hoch = by * 320 + 5;
      g.drawImage(fb, 0, 0, br * 320, hoch, (ax - bx) * 320, ay * 320 - hoch + 9, br * 320, hoch);
      return c;
    }
    plan.leute.forEach((x) => W.figurLaden(x.tier, x.farbe, 320));
    const seifen = (x, y, r, farben) => funken.streu({ x, y, zahl: 16, farben, form: ["funke", "stern", "herz"], tempo: 260, gross: 9, breit: r });
    let zauberSchritt = -1;
    function zauberMalen(g, w) {
      const t = w.ed.t;
      const { b, h } = lay;
      // Hochkant stehen sie zu zweit hintereinander, dafür grösser.
      const reihen = !lay.quer && ![3, 5, 6].includes(etappe);
      const gr = reihen ? b * 0.37 : min(b * 0.24, h * 0.44);
      const boden = h * (lay.quer ? 0.9 : 0.93);
      const ort = (p) => (reihen ? { x: b * (p % 2 ? 0.74 : 0.26), y: p < 2 ? boden - gr * 0.72 : boden } : { x: b * (0.5 + (p - 1.5) * 0.235), y: boden });
      // Der Kessel steht hinten auf der Theke.
      const kg = min(b * 0.27, h * 0.5);
      const kx = b / 2 - kg / 2;
      const ko = h * (lay.quer ? 0.76 : 0.73) - kg;
      if (kessel) {
        schatten(g, b / 2, ko + kg * 0.98, kg * 0.5, 0.35);
        g.drawImage(kessel, kx, ko, kg, kg);
        g.save();
        g.beginPath();
        g.arc(kx + kg * FENSTER[0], ko + kg * FENSTER[1], kg * FENSTER[2], 0, 7);
        g.clip();
        g.fillStyle = bunt(uhr);
        g.beginPath();
        g.moveTo(kx, ko + kg);
        for (let i = 0; i <= 10; i += 1) g.lineTo(kx + kg * (0.3 + i * 0.04), ko + kg * 0.6 + sin(uhr * 3 + i) * kg * 0.012);
        g.lineTo(kx + kg, ko + kg);
        g.fill();
        g.restore();
        for (let i = 0; i < 6; i += 1) { const q = (uhr * 0.4 + i / 6) % 1; wolke(g, b / 2 + sin(i * 2.1 + uhr) * kg * 0.2, ko + kg * 0.08 - q * kg * 0.4, kg * (0.06 + q * 0.1), 0.5 * (1 - q)); }
      }
      const trinkt = K.klemm((t - 0.8) / 0.4, 0, 1) - K.klemm((t - 2) / 0.3, 0, 1);
      const v = K.klemm((t - 2.4) / 1.1, 0, 1);           // so weit ist die Verwandlung
      const e = v < 1 ? 1 - cos(v * PI * 2.5) * (1 - v) : 1; // mit Schwung
      const schrittNr = t < 0.8 ? 0 : t < 2.4 ? 1 : t < 3.6 ? 2 : 3 + floor((t - 3.6) / 0.8);
      if (schrittNr !== zauberSchritt) {
        zauberSchritt = schrittNr;
        if (schrittNr === 1) W.klang("plopp", { hoehe: 0.7 });
        if (schrittNr === 2) { ton("hicks"); W.klang("zauber"); [0, 1, 2, 3].forEach((p) => seifen(ort(p).x, ort(p).y - gr * 0.5, gr * 0.6, [bunt(uhr), "#ffffff", "#ffe27a"])); }
        if (schrittNr > 2) {
          if (etappe === 2) ton("quak"); else if (etappe === 9) W.klang(schrittNr % 2 ? "stern" : "regenbogen"); else if (etappe === 3) W.klang("plumps"); else W.klang(schrittNr % 2 ? "kicher" : "huepf", { hoehe: etappe === 5 ? 1.7 : 1 });
          if (etappe === 9 || schrittNr === 3) for (let i = 0; i < (etappe === 9 ? 3 : 1); i += 1) funken.streu({ x: b * (0.15 + Math.random() * 0.7), y: h * (0.12 + Math.random() * 0.25), zahl: 34, farben: [["#ff7fb8", "#ffe27a"], ["#7fd8ff", "#ffffff"], ["#a6f08a", "#ffd23f"]][i], form: ["stern", "funke"], tempo: 330, gross: 8, dauer: 1.4, hoch: 0.1 });
        }
      }
      if (t > 2.6 && !zauberGesagt) { zauberGesagt = true; ctx.sprich(`z${etappe + 1}`); }
      const tanz = (p) => (ruhig ? 0 : abs(sin(uhr * 5 + p * 0.8)));
      const einzeln = (p) => {
        const o = ort(p);
        const L0 = plan.leute[p];
        const mal = (x, y, gross, opt) => W.figurMalen(g, L0.tier, L0.farbe, x, y, gross, { gross: 320, ...opt });
        if (v <= 0) { schatten(g, o.x, o.y, gr * 0.32); mal(o.x, o.y, gr, { kipp: -trinkt * 0.1 }); return; }
        const wo = { x: o.x, y: o.y };
        if (etappe !== 1 && etappe !== 4 && etappe !== 6 && etappe !== 9) schatten(g, o.x, o.y, gr * 0.32 * (etappe === 5 ? 0.3 : 1));
        if (etappe === 0) {
          const [hy, hx] = HALS[L0.tier];
          const c = puppe(p, (n) => {
            for (let i = 0; i < 46; i += 1) {
              const x = ((i * 89 + p * 31) % 300) + 10;
              const y = ((i * 53 + 17) % 300) + 10;
              // Das Gesicht bleibt frei – fast.
              if (hypot(x - hx * 320, (y - hy * 200) * 1.2) < 52) continue;
              const auf0 = K.klemm(v * 1.9 - i * 0.02, 0, 1);
              n.fillStyle = ["#ff5fa8", "#ffd23f", "#4fc3ff", "#7ed957"][(i + p) % 4];
              n.beginPath();
              n.arc(x, y, (8 + (i % 4) * 4) * auf0 * (1 + (ruhig ? 0 : sin(uhr * 4 + i) * 0.14)), 0, 7);
              n.fill();
            }
          });
          puppeMalen(g, c, wo.x, wo.y - tanz(p) * gr * 0.1, gr, { kipp: ruhig ? 0 : sin(uhr * 5 + p) * 0.06 });
        } else if (etappe === 1) {
          const hoch = e * (o.y - gr * (1.12 + (p % 2) * 0.16 + (reihen && p > 1 ? 1.24 : 0))) * 0.96;
          const y = o.y - hoch + (ruhig ? 0 : sin(uhr * 1.6 + p) * gr * 0.06);
          schatten(g, o.x, o.y, gr * 0.32 * (1 - v * 0.6), 0.16);
          g.strokeStyle = "rgba(255,255,255,0.8)";
          g.lineWidth = 3;
          g.beginPath(); g.moveTo(o.x, y - gr * 0.04); g.quadraticCurveTo(o.x + sin(uhr * 2 + p) * 26, y + gr * 0.35, o.x + sin(uhr * 1.3 + p) * 12, y + gr * 0.7); g.stroke();
          mal(o.x, y, gr, { kipp: ruhig ? 0 : sin(uhr * 1.2 + p * 2) * 0.16, quetsch: 0 });
          g.save(); g.translate(o.x, y - gr * 0.42); g.globalAlpha = 0.3 * v; g.fillStyle = "#cfeeff"; g.beginPath(); g.ellipse(0, 0, gr * 0.6 * e, gr * 0.62 * e, 0, 0, 7); g.fill(); g.globalAlpha = 0.9 * v; g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(-gr * 0.26, -gr * 0.3, gr * 0.1, 3.4, 4.9); g.stroke(); g.restore();
        } else if (etappe === 2) {
          const sprung = ruhig ? 0 : abs(sin(uhr * 3.2 + p * 1.1));
          const c = puppe(p, (n) => { n.globalAlpha = 0.72 * v; n.fillStyle = "#63c93a"; n.globalCompositeOperation = "source-atop"; n.fillRect(0, 0, 320, 320); n.globalAlpha = 0.85 * v; n.fillStyle = "#3f9626"; for (let i = 0; i < 9; i += 1) { n.beginPath(); n.arc((i * 97 + p * 40) % 320, (i * 61 + 40) % 320, 9 + (i % 3) * 5, 0, 7); n.fill(); } });
          mal(o.x, o.y - sprung * gr * 0.42, gr, { quetsch: (1 - sprung) * 0.12 });
          puppeMalen(g, c, o.x, o.y - sprung * gr * 0.42, gr, { alpha: 0.9, sx: 1 + (1 - sprung) * 0.072, sy: 1 - (1 - sprung) * 0.12 });
        } else if (etappe === 3) {
          const f = 1 + e * 1.45;
          mal(K.misch(o.x, b * (0.5 + (p - 1.5) * 0.27), v), o.y + e * gr * (lay.quer ? 1.05 : 0.25) + (ruhig ? 0 : sin(uhr * 2 + p) * 6), gr * f, { kipp: ruhig ? 0 : sin(uhr * 1.5 + p) * 0.03 });
        } else if (etappe === 4) {
          const x = o.x + (ruhig ? 0 : sin(uhr * 0.8 + p * 1.9) * b * 0.07 * v);
          const c = puppe(p, (n) => { n.globalAlpha = 0.55 * v; n.fillStyle = "#dfeaff"; n.fillRect(0, 0, 320, 320); });
          puppeMalen(g, c, x, o.y - v * gr * (0.25 + 0.12 * sin(uhr * 1.7 + p * 1.5)), gr, { alpha: K.misch(1, 0.66 + 0.16 * sin(uhr * 2.3 + p), v), kipp: ruhig ? 0 : sin(uhr * 1.5 + p) * 0.14 });
        } else if (etappe === 5) {
          const f = K.misch(1, 0.27, e);
          mal(o.x + (ruhig ? 0 : sin(uhr * 2.4 + p * 2) * gr * 0.16 * v), o.y - tanz(p) * gr * 0.08, gr * f, { spiegel: cos(uhr * 2.4 + p * 2) < 0 });
        } else if (etappe === 6) {
          // Sie laufen an der Decke herum.
          const y = K.misch(o.y - gr * 0.5, gr * 0.5 + 6, e);
          const x = o.x + (ruhig ? 0 : sin(uhr * 0.9 + p) * gr * 0.12 * v);
          g.save();
          g.translate(x, y);
          g.rotate(PI * e);
          mal(0, gr * 0.5 - tanz(p) * gr * 0.05, gr, { kipp: ruhig ? 0 : sin(uhr * 6 + p) * 0.05 });
          g.restore();
        } else if (etappe === 7) {
          const c = puppe(p, (n) => { n.globalCompositeOperation = "source-atop"; n.globalAlpha = 0.62 * v; const st = n.createLinearGradient(0, 0, 0, 320); for (let i = 0; i <= 6; i += 1) st.addColorStop(i / 6, `hsl(${((i * 60) + uhr * 130 + p * 50) % 360} 95% 60%)`); n.fillStyle = st; n.fillRect(0, 0, 320, 320); });
          mal(o.x, o.y - tanz(p) * gr * 0.12, gr, {});
          puppeMalen(g, c, o.x, o.y - tanz(p) * gr * 0.12, gr, { alpha: 0.85 });
        } else if (etappe === 8) {
          const c = v > 0.25 ? kopftausch(p) : null;
          if (c) puppeMalen(g, c, o.x, o.y - tanz(p) * gr * 0.07, gr, { kipp: (1 - v) * 1.2 + (ruhig ? 0 : sin(uhr * 4 + p) * 0.05) }); else mal(o.x, o.y, gr, { kipp: v * 5 });
        } else {
          const kreis = uhr * 0.8 + (p * PI) / 2;
          const x = K.misch(o.x, b / 2 + cos(kreis) * b * 0.36, ruhig ? 0 : v);
          const y = K.misch(o.y, h * 0.5 + sin(kreis) * h * 0.17 + gr * 0.3, v);
          const g1 = gr * 0.86;
          const schlag = ruhig ? 1 : 0.72 + abs(sin(uhr * 8 + p)) * 0.4;
          teil(g, "fluegel", x, y - g1 * 0.42, g1 * 1.35 * v, { sx: schlag });
          mal(x, y, g1, { kipp: ruhig ? 0 : cos(kreis) * 0.14 });
          const [ky, kx] = HALS[L0.tier];
          teil(g, "krone", x + (kx - 0.5) * g1 * 0.9, y - g1 * (1 - ky * 0.13) + g1 * 0.02, g1 * 0.36 * v, { ay: 0.6 });
        }
      };
      if (etappe === 7) {
        // Hinter ihnen steht ein Regenbogen.
        g.lineWidth = gr * 0.1;
        for (let i = 0; i < 6; i += 1) { g.strokeStyle = `hsla(${i * 55} 90% 62% / 0.8)`; g.beginPath(); g.arc(b / 2, boden, min(b * 0.47, h * 0.72) - i * gr * 0.1, PI, PI + PI * v); g.stroke(); }
      }
      if (etappe === 5 && v > 0) [["pilz", 0.1, 1.05], ["erdbeere", 0.38, 0.95], ["glocke", 0.63, 1.15], ["socke", 0.89, 1]].forEach(([n, x, q]) => teil(g, n, b * x, boden - gr * 0.06 - (1 - e) * h, gr * q, { ay: 1 }));
      if (etappe === 9 && v > 0) [0, 1, 2].forEach((i) => teil(g, "kobold2", b * (0.22 + i * 0.28), h * 0.98 - (ruhig ? 0 : abs(sin(uhr * 6 + i)) * 26), gr * 0.62 * v, { ay: 1, dreh: ruhig ? 0 : sin(uhr * 6 + i) * 0.14 }));
      [0, 1, 2, 3].forEach(einzeln);
      if (etappe === 2 && v > 0) teil(g, sin(uhr * 4) > 0 ? "frosch2" : "frosch", b / 2, ko + kg * 0.13 - (ruhig ? 0 : abs(sin(uhr * 4)) * gr * 0.2), gr * 0.5 * v, { ay: 1 });
      // Die Flaschen, aus denen sie trinken.
      if (t < 2.4) [0, 1, 2, 3].forEach((p) => {
        const o = ort(p);
        const an = K.klemm(t / 0.5 - p * 0.08, 0, 1);
        const x = o.x + gr * K.misch(0.42, 0.2, trinkt);
        const y = K.misch(o.y - gr * 1.6, o.y - gr * K.misch(0.1, 0.42, trinkt), an);
        const f = gr * 0.34;
        g.save();
        g.translate(x, y - f * 0.35);
        g.rotate(-trinkt * 1.5);
        g.fillStyle = bunt(uhr);
        const rest = 1 - K.klemm((t - 1.1) / 0.8, 0, 1);
        g.beginPath(); g.ellipse(0, f * 0.18, f * 0.24, f * 0.23 * rest, 0, 0, 7); g.fill();
        teil(g, "flasche", 0, 0, f);
        g.restore();
      });
    }

    // ---------------------------------------------------------------------------------------
    // Ein Bild
    // ---------------------------------------------------------------------------------------
    // Jedes Gerät steht auf einem Teller in der Farbe seines Kindes.
    function teller(g, i, x, y, r) {
      const F = farbeVon(meine[i]);
      g.fillStyle = "rgba(60,25,35,0.22)";
      g.beginPath(); g.ellipse(x, y + r * 0.13, r * 1.03, r * 0.3, 0, 0, 7); g.fill();
      g.fillStyle = F.tief;
      g.beginPath(); g.ellipse(x, y + r * 0.05, r, r * 0.28, 0, 0, 7); g.fill();
      g.fillStyle = "#fffaf0";
      g.beginPath(); g.ellipse(x, y, r, r * 0.27, 0, 0, 7); g.fill();
      g.strokeStyle = F.farbe;
      g.lineWidth = max(2.5, r * 0.035);
      g.beginPath(); g.ellipse(x, y, r * 0.88, r * 0.22, 0, 0, 7); g.stroke();
      g.fillStyle = "rgba(90,50,50,0.16)";
      g.beginPath(); g.ellipse(x, y + r * 0.02, r * 0.68, r * 0.15, 0, 0, 7); g.fill();
    }
    function geraeteMalen(g, w, dt, blass) {
      for (const i of [0, 1]) {
        const p = meine[i];
        const liste = w.g[p];
        felder(i, liste.length).forEach((o, n) => {
          const d = liste[n];
          const G = GERAETE[d];
          const z = zst(d);
          const f = finger.alle().find((q) => q.tat === "geraet" && q.d === d);
          if (G.art === "halt" && f) {
            z.halt = K.klemm((performance.now() - f.seit) / 1000, 0.02, 1);
            if (z.halt >= 1) { einmal(p, d); loslassen(f); }
          }
          if (!f) {
            z.schub *= Math.pow(0.002, dt);
            z.druck *= Math.pow(0.0008, dt);
            z.finger = null;
            if (d === NR.hebel) { const soll = (wertVon(w, d) - 1) * 0.95; z.heb = (z.heb ?? soll) + (soll - (z.heb ?? soll)) * min(1, dt * 14); }
          }
          z.wipp = max(0, z.wipp - dt * 1.7);
          z.blaettern = max(0, (z.blaettern || 0) - dt * 3.2);
          if (G.art === "stell") {
            const x = lokal.get(d);
            if (x && (uhr > x.bis || (w.st[STELL[d]] === x.v && uhr > x.bis - 1.2))) lokal.delete(d);
            z.v = d === NR.hebel && f ? f.v : wertVon(w, d);
          }
          const zu = L.gesperrt(w, d);
          // Findet es lange niemand, wackelt es: So bleibt keine Karte hängen.
          const wo = L.auftragFuer(w, d);
          let ruf = 0;
          if (wo >= 0 && w.ph === 0) { const a = w.a[wo]; const alt = (w.u - a[3]) / (a[4] - a[3]); ruf = alt > (etappe === 0 ? 0.32 : plan.leute[p].stufe ? 0.68 : 0.45) ? 1 : 0; }
          const s0 = o.s;
          g.globalAlpha = blass;
          teller(g, i, o.x, o.y + s0 * 0.4, s0 * 0.52);
          if (ruf) { g.fillStyle = `rgba(255,240,150,${0.45 + sin(uhr * 7) * 0.2})`; g.beginPath(); g.arc(o.x, o.y, s0 * 0.58, 0, 7); g.fill(); }
          let x = o.x + (ruf && !ruhig ? sin(uhr * 30) * 3 : 0);
          let y = o.y;
          let s1 = s0;
          if (G.art === "wurf") {
            // Es gibt immer Nachschub: Eine neue hüpft hervor.
            const seit = uhr - (z.weg ?? -9);
            if (f) { g.globalAlpha = blass * 0.3; geraet(g, d, x, y, s0, RUHE, uhr); g.globalAlpha = blass; x = f.x; y = f.y - s0 * 0.12; s1 = s0 * 1.08; } else if (seit < 0.5) s1 = s0 * max(0.01, min(1, (seit - 0.12) * 3.2)); else if (z.zurueck) { const q = (uhr - z.zurueck.t) / 0.28; if (q >= 1) z.zurueck = null; else { x = K.misch(z.zurueck.x, x, q); y = K.misch(z.zurueck.y, y, q); } }
          }
          if (f && G.art === "wurf") spaeter.push(() => geraet(g, d, x, y, s1, z, uhr)); else if (s1 > 2) geraet(g, d, x, y, s1, z, uhr);
          if (G.art === "halt" && f && z.halt > 0) { g.strokeStyle = "#5fd07f"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.arc(o.x, o.y, s0 * 0.55, -PI / 2, -PI / 2 + z.halt * PI * 2); g.stroke(); }
          if (zu) { const bis = w.zu.find(([q]) => q === d)?.[1] || w.u; const q = K.klemm((bis - w.u) / 1600, 0, 1); for (let k = 0; k < 5; k += 1) wolke(g, o.x + sin(k * 2.3) * s0 * 0.26, o.y + cos(k * 1.7) * s0 * 0.2 - (1 - q) * s0 * 0.25, s0 * (0.2 + (1 - q) * 0.08), q * 0.75, k % 2 ? "92,84,104" : "120,112,132"); }
          g.globalAlpha = 1;
        });
      }
    }
    const spaeter = [];

    function zeichne(w, dt) {
      uhr += dt;
      welt = w;
      const g = s.frisch(false);
      const hinten = w.ph === 3 ? fest : grund;
      if (hinten) g.drawImage(hinten, 0, 0, s.b, s.h); else { g.fillStyle = "#6f8f7c"; g.fillRect(0, 0, s.b, s.h); }
      schreck = max(0, schreck - dt * 1.8);
      farbSchreck = max(0, farbSchreck - dt);
      schleim = max(0, schleim - dt * 0.8);
      gestank = max(0, gestank - dt);
      feuer = max(0, feuer - dt);
      ring = max(0, ring - dt * 1.1);
      if (niesen > 0) {
        const vorher = niesen;
        niesen = max(0, niesen - dt);
        if (vorher > 0.45 && niesen <= 0.45) {
          niesen = 0;
          schreck = 1;
          ton("fauch");
          W.klang("boing", { hoehe: 0.7, laut: 0.6 });
          const m = mund();
          funken.streu({ x: m.x, y: m.y, zahl: 30, farben: ["#5c4234", bunt(uhr), "#ffffff"], form: ["kreis", "tropfen"], tempo: 460, gross: 8, breit: lay.k * 0.4 });
          hopp.fill(1);
        }
      }
      blitz = max(0, blitz - dt * 1.6);
      hopp.forEach((x, i) => { hopp[i] = max(0, x - dt * 1.6); });
      const neu = w.ph === 0 ? "koch" : w.ed?.a || "";
      if (neu !== phase) {
        phase = neu;
        meine.forEach((p) => ctx.setze(p, 0));
        finger.alle().forEach((f) => loslassen(f));
        gedreht.fill(0);
        dunkel = null;
      }
      if (w.ph === 0) gWirbel = w.g.map((l) => [...l]);
      if (w.ph === 2) meine.forEach((p) => { if (istKind(p)) ctx.setze(p, gedreht[p] > 0 && uhr - gedreht[p] < 0.4 ? 1 : 0); });

      if (w.ph === 3) {
        zauberMalen(g, w);
        funken.male(g, dt);
        if (blitz > 0) { g.fillStyle = `rgba(255,255,255,${min(1, blitz)})`; g.fillRect(0, 0, s.b, s.h); }
        return;
      }
      const ev = w.ph === 1 ? w.ed.a : "";
      // Hinten die zwei vom anderen Tablet, dann der Kessel, vorne die eigenen.
      if (ev !== "deckel" && ev !== "kobold" && w.ph !== 2) andere.forEach((p, i) => tier(g, p, lay.andere[i].x, lay.andere[i].y, lay.andere[i].h));
      kesselMalen(g, w, uhr);
      if (ev !== "deckel" && w.ph !== 2) meine.forEach((p, i) => tier(g, p, lay.meine[i].x, lay.meine[i].y, lay.meine[i].h));
      spaeter.length = 0;
      if (ev !== "wirbel" && w.ph === 0) geraeteMalen(g, w, dt, 1);
      else if (ev === "licht") geraeteMalen(g, w, dt, 1);
      if (w.ph === 0) {
        // Blasen
        for (const i of [0, 1]) for (const [, x, y, r] of blasenHier(w, i)) {
          g.globalAlpha = 0.45;
          g.fillStyle = bunt(uhr);
          g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          g.globalAlpha = 1;
          g.strokeStyle = "#ffffff";
          g.lineWidth = 2.5;
          g.stroke();
          g.beginPath(); g.arc(x, y, r * 0.66, 3.5, 4.7); g.stroke();
        }
      }
      // Die Karten – während eines Ereignisses hängen keine da.
      for (const i of [0, 1]) {
        const p = meine[i];
        const o = lay.halb[i];
        if (papier) karteMalen(g, p, o.karte.x, o.karte.y, o.karte.b, o.karte.h, w, papier, false);
        const a = w.a[p];
        if (o.tier.h && a) rufer(g, p, o.tier, i, w.u - a[3]);
      }
      drueben.forEach((p, i) => {
        const o = lay.blase[i];
        const a = w.a[p];
        if (papierKlein && (a || karten[p].weg)) {
          if (a) { g.fillStyle = "#fffaf0"; g.strokeStyle = DUNKEL; g.lineWidth = 3; g.beginPath(); const zu = i ? -1 : 1; if (lay.quer) { g.moveTo(o.x + zu * o.g * 0.18, o.y + o.g / 2 - 4); g.lineTo(o.x + zu * (o.g * 0.18 + 4), o.y + o.g / 2 + 20); g.lineTo(o.x + zu * (o.g * 0.18 + 22), o.y + o.g / 2 - 4); } else { g.moveTo(o.x + zu * (o.g / 2 - 4), o.y - o.g * 0.32); g.lineTo(lay.andere[i].x - zu * o.g * 0.28, o.y - o.g * 0.24); g.lineTo(o.x + zu * (o.g / 2 - 4), o.y - o.g * 0.14); } g.fill(); g.stroke(); }
          karteMalen(g, p, o.x, o.y, o.g, o.g, w, papierKlein, true);
        } else karteMalen(g, p, o.x, o.y, o.g, o.g, w, papierKlein, true);
      });
      sterneMalen(g, w, uhr);
      if (ev === "deckel") deckelMalen(g, w);
      else if (ev === "kobold") koboldMalen(g, w, dt);
      else if (ev === "licht") lichtMalen(g, w);
      else if (ev === "wirbel") wirbelMalen(g, w);
      else if (w.ph === 2) ruehrenMalen(g, w);
      spaeter.forEach((f) => f());
      if (ring > 0 && !ruhig) {
        // Vier auf einen Streich: Ein Regenbogen platzt aus dem Kessel.
        const m = mund();
        g.lineWidth = 9;
        for (let i = 0; i < 6; i += 1) { g.strokeStyle = `hsla(${i * 55} 95% 66% / ${ring * 0.75})`; g.beginPath(); g.arc(m.x, m.y, (1 - ring) * lay.b * 0.5 + i * 10, 0, 7); g.stroke(); }
      }
      flugMalen(g, dt);
      if (gestank > 0) {
        // Die Socke im Kessel: Das riecht man.
        const m = mund();
        g.lineCap = "round";
        for (let i = 0; i < 5; i += 1) { const q = (uhr * 0.5 + i * 0.2) % 1; g.strokeStyle = `rgba(134,190,60,${min(1, gestank) * (1 - q) * 0.9})`; g.lineWidth = 6; g.beginPath(); for (let k = 0; k <= 8; k += 1) g.lineTo(m.x + (i - 2) * lay.k * 0.16 + sin(k * 0.9 + uhr * 5) * 7, m.y - q * lay.k * 0.7 - k * 5); g.stroke(); }
      }
      funken.male(g, dt);
      if (blitz > 0) { g.fillStyle = `rgba(255,255,255,${min(1, blitz)})`; g.fillRect(0, 0, s.b, s.h); }
    }
    // Neben der Karte steht das eigene Tier und ruft, was darauf ist.
    function rufer(g, p, o, i, alt) {
      const L0 = plan.leute[p];
      const laut = alt < 6500;
      const seite = i ? -1 : 1;
      W.figurMalen(g, L0.tier, L0.farbe, o.x, o.y, o.h, { kipp: laut && !ruhig ? sin(uhr * 9) * 0.05 : 0 });
      if (!laut) return;
      g.lineCap = "round";
      g.lineWidth = 4;
      for (let k = 0; k < 3; k += 1) {
        const q = (uhr * 1.5 + k / 3) % 1;
        g.strokeStyle = `rgba(255,250,235,${1 - q})`;
        g.beginPath();
        const w0 = -PI / 2 - seite * 0.75;
        g.arc(o.x, o.y - o.h * 0.6, o.h * (0.5 + q * 0.42), w0 - 0.42, w0 + 0.42);
        g.stroke();
      }
    }

    function effekt(art, daten, w) {
      if (art === "ok") {
        const [wer, platz, d] = daten;
        const i = meine.indexOf(wer);
        const k = karten[platz];
        k.gut = true;
        const o = i >= 0 ? feldVon(welt || w, d) : null;
        if (i >= 0 && !istKind(wer)) wirkt(wer, d);
        const wert = karten[platz].a?.[1] || 0;
        if (o && GERAETE[d].art !== "wurf") fliegen(d, o.x, o.y - o.s * 0.2, o.s, { wert });
        else if (i < 0 || !istKind(wer)) {
          // Von drüben: Es fällt von oben herein.
          const q = o || { x: lay.kx + (wer % 2 ? 1 : -1) * lay.k * 0.6, y: -30, s: lay.k * 0.5 };
          fliegen(d, q.x, q.y, q.s, { dauer: 0.6, wert });
        }
        const j = meine.indexOf(platz);
        if (j >= 0) { const c = lay.halb[j].karte; funken.streu({ x: c.x, y: c.y, zahl: 14, farben: ["#7ee29a", "#ffffff", "#ffe27a"], form: ["stern", "funke"], breit: c.b * 0.8 }); }
        W.klang("richtig", { hoehe: 1 + (w.ok % 5) * 0.06, laut: 0.8 });
        serie.push(uhr);
        if (serie.length > 4) serie.shift();
        if (serie.length === 4 && uhr - serie[0] < 5) { serie.length = 0; ring = 1; hopp.fill(1.2); W.klang("regenbogen"); }
        hopp[wer] = 1;
        hopp[platz] = 1;
        schreck = max(schreck, 0.35);
      } else if (art === "teil") {
        const [wer, , d] = daten;
        if (meine.includes(wer) && !istKind(wer)) wirkt(wer, d);
        W.klang("tick", { hoehe: 1.2 });
      } else if (art === "puff") {
        const [wer, d] = daten;
        if (meine.includes(wer)) { const o = feldVon(w, d); W.klang("runter"); if (o) funken.streu({ x: o.x, y: o.y, zahl: 12, farben: ["#6b6478", "#9a93a6"], form: "kreis", tempo: 120, schwer: -60, gross: 8 }); if (!istKind(wer)) zst(d).wipp = 0.4; }
        if (plan.abzug) { schreck = 0.6; farbSchreck = 0.35; }
      } else if (art === "spaet") {
        const [platz] = daten;
        karten[platz].gut = false;
        ton("ruelps");
        schreck = 1;
        farbSchreck = 1.1;
        schleim = 2;
        const m = mund();
        funken.streu({ x: m.x, y: m.y, zahl: 34, farben: ["#a6cf4a", "#7d9a3a", "#d6ee8a"], form: "tropfen", tempo: 420, gross: 11, dauer: 1.1, breit: lay.k * 0.4 });
      } else if (art === "los") {
        const [was] = daten;
        ctx.sprich(was);
        if (was === "wirbel") { W.klang("wusch"); ton("zisch"); } else if (was === "deckel") { ton("zisch"); schreck = 1; } else if (was === "kobold") W.klang("kicher"); else if (was === "licht") W.klang("klick"); else W.klang("glocke");
      } else if (art === "gut") {
        if (daten[0] !== "wirbel") { W.klang("fertig"); [0, 1, 2, 3].forEach((p) => { hopp[p] = 1.2; }); }
        if (daten[0] === "kobold") meine.forEach((_, i) => { const o = lay.halb[i].feld; funken.streu({ x: o.x + o.b / 2, y: o.y + o.h / 2, zahl: 22, farben: ["#b98cf0", "#ffe27a", "#ffffff"], form: ["stern", "kreis"], breit: o.b * 0.4 }); });
        if (daten[0] === "licht") blitz = ruhig ? 0 : 0.5;
      } else if (art === "an") { W.klang("nimm"); dunkel = null; } else if (art === "zauber") {
        blitz = ruhig ? 0.4 : 1.2;
        W.klang("regenbogen");
      }
    }
    // Für die Prüfung (scripts/check-zauberkueche.mjs): wo was liegt.
    wirt.kueche = { feld: (d) => (welt ? feldVon(welt, d) : null), karte: (i) => lay.halb[i].karte, mitte: mitteVon, kobold: (i) => koboldOrt(i, welt), lampe: lampenOrt, kessel: () => ({ x: lay.kx, y: lay.ky, k: lay.k }), blasen: (i) => blasenHier(welt, i), nebel: (i) => { const k = karten[meine[i]]; return Boolean(k.a) && artDer(k.a) === L.KARTE.dampf && !k.frei; }, wert: (d) => wertVon(welt, d) };

    return { zeichne, effekt, halt() { finger.halt(); s.halt(); } };
  }

  // Auf «Bereit»: ihre Sachen, nebeneinander.
  function rolle(platz, plan) {
    const liste = plan.geraete[platz];
    const c = W.leinwand(liste.length * 124, 128);
    c.style.cssText = `display:block;width:${liste.length * 72}px;max-width:100%;height:auto;aspect-ratio:${liste.length * 124}/128`;
    c.setAttribute("aria-hidden", "true");
    laden().then(() => { const g = c.getContext("2d"); liste.forEach((d, i) => geraet(g, d, 62 + i * 124, 66, 112, { ...RUHE, v: d === NR.kerzen ? 5 : 0 }, 0)); });
    return { knoten: c, text: "" };
  }

  window.LernappVier.starte({
    logik: L,
    stand: STAND,
    unter: "Jede hat andere Sachen, und jede sieht, was eine andere tun soll. Ruft laut und braut zusammen verrückte Zaubertränke!",
    held: "zauberkueche/kachel",
    grund: "zauberkueche/karte",
    musik: { karte: "einhorninsel/m-geheim", runde: (e) => (e === 9 ? "einhorninsel/m-fest" : e % 2 ? "reitplatzferien/musik-hof" : "einhorninsel/m-zucker") },
    rolle,
    buehne,
  });
})();
