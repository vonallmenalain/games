/*
 * Einhorninsel – Bilder, Stimme und Musik.
 *
 * Die Bilder liegen in bilder/einhorninsel/ (gemalt mit einem Bildmodell, eigens für
 * dieses Spiel). Die Mähne ist dort einfarbig magenta: Hier bekommt sie die
 * Farbe, die das Kind im Stall gewählt hat – Punkt für Punkt, mit allen
 * hellen und dunklen Strähnen –, und das Einhorn trägt, was die beiden schon
 * gewonnen haben (Kranz, Decke, Flügel, Krone).
 */
(() => {
  // Die Nummer der Mediendateien: erhöhen, wenn sich ein Bild oder ein Klang
  // ändert (service-worker-vorlage.js hält sie unter dieser Nummer).
  const STAND = "?v=2";
  const ORDNER = "bilder/einhorninsel/";
  const kids = () => window.LernappKids || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  function el(tag, klasse = "", text = "") {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text) e.textContent = text;
    return e;
  }

  // --- Bilder -----------------------------------------------------------------
  const url = (name) => `${ORDNER}${name}.webp${STAND}`;
  const bilder = new Map();
  function bild(name) {
    if (!bilder.has(name)) {
      bilder.set(name, new Promise((ok) => {
        const b = new Image();
        b.decoding = "async";
        b.onload = () => ok(b);
        b.onerror = () => { bilder.delete(name); ok(null); };
        b.src = url(name);
      }));
    }
    return bilder.get(name);
  }
  const laden = (namen) => Promise.all(namen.map(bild));

  // Die Sammelbilder: Spalten und Zeilen.
  const BLATT = { wald: [4, 3], tal: [4, 4], tiere: [4, 2], zutaten: [4, 3], schloss: [4, 3], dinge: [4, 3], luft: [3, 2], schmuck: [3, 2], murrlinge: [4, 3], magien: [3, 2], land: [4, 4], sachen: [4, 4], saettel: [3, 2], deko: [8, 4], haeuser: [4, 3], reiten: [4, 3], klein: [4, 3], kopf: [4, 3],
    // Die Geheime Insel
    haeuser2: [4, 5], land2: [8, 4], murr2: [4, 3], gross: [4, 3], tierchen: [4, 3], see: [4, 3], mine: [4, 3], torte: [4, 4], sachen2: [4, 4], kopf2: [4, 3], fluegel2: [3, 2], saettel2: [3, 2], deko2: [4, 4], raeuber: [4, 3], raeuber2: [4, 3], magie7: [1, 1], drachenritt: [2, 2] };
  // Ein Ding aus einem Sammelbild als Element.
  function ding(blatt, nr, klasse = "") {
    const [sp, ze] = BLATT[blatt];
    const e = el("span", `ei-ding ${klasse}`.trim());
    e.style.backgroundImage = `url("${url(blatt)}")`;
    e.style.backgroundSize = `${sp * 100}% ${ze * 100}%`;
    e.style.backgroundPosition = `${sp > 1 ? ((nr % sp) / (sp - 1)) * 100 : 0}% ${ze > 1 ? (Math.floor(nr / sp) / (ze - 1)) * 100 : 0}%`;
    e.setAttribute("aria-hidden", "true");
    return e;
  }
  // Die siebte Magie hat ihr eigenes Bild.
  const magieBild = (m) => (m === 6 ? ["magie7", 0] : ["magien", m]);
  // Wer einem Einhorn nachläuft: 1 bis 13.
  const BEGLEITER = [null, ...Array.from({ length: 12 }, (_, i) => ["tierchen", i]), ["raeuber", 8]];
  // … und aufs Canvas.
  function dingMalen(ctx, blattBild, blatt, nr, x, y, b, h = b) {
    const [sp, ze] = BLATT[blatt];
    const w = blattBild.naturalWidth / sp;
    const g = blattBild.naturalHeight / ze;
    ctx.drawImage(blattBild, (nr % sp) * w, Math.floor(nr / sp) * g, w, g, x, y, b, h);
  }

  // --- Die Formen (Flecken, Schlösser, Fensterscheiben) ----------------------
  const FARBWERT = { rot: "#e5383b", blau: "#2f7fe0", gruen: "#2fa84f", gelb: "#f5b916", orange: "#f58a1f", violett: "#9a4fd8" };
  const FORMPFAD = {
    punkt: "M50 12a38 38 0 1 0 0 76a38 38 0 1 0 0-76z",
    stern: "M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z",
    herz: "M50 90C18 66 8 50 8 34 8 18 20 9 32 9c8 0 15 5 18 12C53 14 60 9 68 9c12 0 24 9 24 25 0 16-10 32-42 56z",
    streifen: "M12 12h76v18H12zM12 41h76v18H12zM12 70h76v18H12z",
    blitz: "M58 4L18 54h24L34 96l46-54H54z",
    ring: "M50 8a42 42 0 1 0 0 84a42 42 0 1 0 0-84zM50 30a20 20 0 1 1 0 40a20 20 0 1 1 0-40z",
    mond: "M64 8a43 43 0 1 0 25 62A36 36 0 1 1 64 8z",
    klee: "M50 50C30 52 8 46 10 28 12 14 28 12 36 22 34 8 46 2 56 8c12 6 6 20 2 26 10-8 26-10 32 2 6 14-12 24-28 20 14 6 22 20 12 30-10 8-22-2-26-12-1 10 2 16 8 22H42c6-8 8-20 8-46z",
  };
  function form(name, farbe = "#fff", klasse = "", rand = "") {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 100 100");
    s.setAttribute("class", `ei-form ${klasse}`.trim());
    s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", FORMPFAD[name]);
    p.setAttribute("fill", FARBWERT[farbe] || farbe);
    p.setAttribute("fill-rule", "evenodd");
    if (rand) { p.setAttribute("stroke", rand); p.setAttribute("stroke-width", "5"); p.setAttribute("stroke-linejoin", "round"); }
    s.append(p);
    return s;
  }

  // --- Das Einhorn --------------------------------------------------------------
  // Die Mähnen: 1 bis 7 zum Wählen, 8 die Regenbogenmähne, 9 bis 14 gibt es
  // auf der Geheimen Insel (mehrere Farben fliessen ineinander).
  const MAEHNEN = [null, "#ec4fa3", "#8d5bea", "#3d9cf0", "#17b7ad", "#f3b32b", "#f0634a", "#4a4f9e", "regenbogen",
    ["#1fb8a6", "#6f5be0", "#2f8fd8"], ["#ff8fc6", "#8fd3ff", "#ffd1ea"], ["#ff8a3c", "#e5386d", "#ffc23c"], ["#7fd8ff", "#b48cff", "#e9f6ff"], ["#e5301f", "#ffb01f", "#ff6a1f"], ["#2a2f8f", "#8a4fe0", "#ffe07a"]];
  // Das Horn: 0 golden, wie es gewachsen ist.
  const HOERNER = [null, ["#ff7fc0"], ["#6fd0ff"], "regenbogen", ["#b58cff", "#7fe8ff"], ["#dfe6f2"], ["#ff4a2a", "#ffd23f"], ["#4a4fc0", "#ffe98a"]];
  const REGENBOGEN = ["#ff5d6c", "#ff9d3c", "#ffd83d", "#4fd07a", "#38b6f2", "#8a6bf0", "#ee62c0"];
  const GROSS = 640;
  const zahlen = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const bogen = REGENBOGEN.map(zahlen);
  // Eine Farbe fürs Stylesheet: Mähnen mit mehreren Farben als Verlauf.
  const cssFarbe = (f) => (f === "regenbogen" ? `linear-gradient(120deg, ${REGENBOGEN.join(", ")})` : Array.isArray(f) ? (f.length > 1 ? `linear-gradient(120deg, ${f.join(", ")})` : f[0]) : f || "#fff");

  /*
   * Wo die Ausrüstung sitzt, je Pose (0 bis 1 im Bild): kopf, ruecken und
   * fluegel als [x, y, Drehung]; auge als [x, y, Neigung] für das Zaumzeug;
   * beine als [x, y, Neigung, Breite] für die Bandagen; schweif [x, y] für die
   * Schleife; flanke [x, y] für das Zeichen.
   */
  const SITZ = {
    steh: { kopf: [0.765, 0.262, 12], ruecken: [0.395, 0.515, 2], fluegel: [0.45, 0.6, 0], auge: [0.77, 0.375, 0], beine: [[0.3, 0.88, 3, 0.07], [0.415, 0.865, -14, 0.065], [0.605, 0.895, 0, 0.068], [0.675, 0.88, -4, 0.062]], schweif: [0.24, 0.575], flanke: [0.33, 0.61] },
    trab1: { kopf: [0.785, 0.36, 12], ruecken: [0.43, 0.59, 3], fluegel: [0.5, 0.67, 0], auge: [0.8, 0.46, 0], beine: [[0.262, 0.885, 24, 0.062], [0.455, 0.9, -30, 0.06], [0.735, 0.9, -24, 0.062], [0.812, 0.77, 16, 0.056]], schweif: [0.3, 0.625], flanke: [0.375, 0.68] },
    trab2: { kopf: [0.765, 0.295, 12], ruecken: [0.405, 0.55, 2], fluegel: [0.47, 0.63, 0], auge: [0.767, 0.405, 0], beine: [[0.248, 0.885, 16, 0.046], [0.395, 0.9, -30, 0.06], [0.665, 0.9, 0, 0.064], [0.64, 0.8, 26, 0.048]], schweif: [0.23, 0.585], flanke: [0.335, 0.65] },
    flug: { kopf: [0.785, 0.352, 12], ruecken: [0.44, 0.6, -2], fluegel: [0.53, 0.68, 0], auge: [0.8, 0.465, 0], beine: [[0.2, 0.845, 44, 0.056], [0.31, 0.9, 40, 0.056], [0.86, 0.815, -52, 0.058], [0.925, 0.74, -58, 0.052]], schweif: [0.34, 0.6], flanke: [0.39, 0.7] },
    zauber: { kopf: [0.785, 0.452, 50], ruecken: [0.355, 0.6, 2], fluegel: [0.42, 0.68, 0], auge: [0.715, 0.555, 52], beine: [[0.265, 0.9, 6, 0.066], [0.38, 0.895, -24, 0.06], [0.57, 0.895, 0, 0.064], [0.665, 0.82, 22, 0.056]], schweif: [0.21, 0.6], flanke: [0.3, 0.69] },
    krank: { kopf: [0.8, 0.478, 42], ruecken: [0.32, 0.655, -4], fluegel: [0.4, 0.74, 0], auge: [0.725, 0.625, 42], beine: [], schweif: [0.165, 0.76], flanke: [0.28, 0.76] },
    jubel: { kopf: [0.68, 0.212, 8], ruecken: [0.485, 0.555, -42], fluegel: [0.53, 0.63, -30], auge: [0.693, 0.312, -16], beine: [[0.315, 0.9, 8, 0.056], [0.42, 0.9, 12, 0.056], [0.772, 0.665, 12, 0.054], [0.86, 0.59, -20, 0.052]], schweif: [0.39, 0.655], flanke: [0.43, 0.7] },
    sprung: { kopf: [0.78, 0.395, 12], ruecken: [0.46, 0.635, -14], fluegel: [0.54, 0.7, -10], auge: [0.782, 0.5, 0], beine: [[0.325, 0.905, 22, 0.052], [0.415, 0.905, 16, 0.052], [0.71, 0.765, 14, 0.052], [0.785, 0.73, 14, 0.048]], schweif: [0.365, 0.68], flanke: [0.42, 0.74] },
  };
  // Die Farben der Felle (Schatten und Licht bleiben), der Decken, Bandagen
  // und des Zaumzeugs.
  const FELLE = [null, "#fff0c8", "#ffd3e2", "#cfe6ff", "#ddccff", "#cbf3dc", "#ffd98a", "#c9ced8", "#c98f62", "#7f8fd0", "regenbogen", "#8a8497", "#9fe0d4", "#ffb8a0", "#8c6bc8", "#5a4a42", "#ffb3de"];
  const DECKEN = [null, ["#e85a9b", "#ffd0e4"], ["#3f7fd6", "#cfe4ff"], ["#2b2f6b", "#ffd76a"], ["#3f9b57", "#dff3b8"], ["#d8a02a", "#fff1c0"], ["regenbogen", "#ffffff"], ["#7b4fc4", "#e6d6ff"], ["#b3262e", "#f4c542"], ["#ff9fd0", "#fff6e0"], ["#1c2060", "#ffe98a"], ["#2f7d46", "#c9f08a"]];
  const BANDAGEN = [null, "#ef5fa5", "#4b8fe8", "#8a5ae0", "#35a866", "#f0b429", "#e5484d", "#f7f7ff", "#12b5a6", "#2b2f6b", "#8a5a34"];
  const ZAUMZEUG = [null, "#7a4a26", "#d8497f", "#2f4fa8", "#d9a520", "#5b3b9a", "#b8c2d6", "#1fa58a", "#e0482f"];
  const fertigeEinhoerner = new Map();

  // Die Mähne umfärben: Wie sehr ein Punkt magenta ist, sagt min(Rot, Blau)
  // gegen Grün – am Fell und am goldenen Horn ist das null. Das Fell ist, was
  // hell und fast ohne Farbe ist. Zurück kommen das Einhorn, die Mähne allein
  // (sie fällt über Sattel und Decke) und die Fläche des Fells.
  function faerben(quelle, maehne, fell = 0, horn = 0, wo = null) {
    const neu = () => { const c = document.createElement("canvas"); c.width = GROSS; c.height = GROSS; return c; };
    const c = neu();
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(quelle, 0, 0, quelle.naturalWidth, quelle.naturalHeight, 0, 0, quelle.naturalWidth, quelle.naturalHeight);
    const farbe = MAEHNEN[maehne] || MAEHNEN[1];
    const daten = g.getImageData(0, 0, GROSS, GROSS);
    const d = daten.data;
    const haarC = neu();
    const haarG = haarC.getContext("2d");
    const haar = haarG.createImageData(GROSS, GROSS);
    const fellC = neu();
    const fellG = fellC.getContext("2d");
    const flaeche = fellG.createImageData(GROSS, GROSS);
    const farben = Array.isArray(farbe) ? farbe.map(zahlen) : bogen;
    const bunt = farbe === "regenbogen" || Array.isArray(farbe);
    // Das Horn: nur, was golden ist und über der Stirn sitzt.
    const hornFarbe = wo && HOERNER[horn];
    const hornListe = hornFarbe === "regenbogen" ? bogen : hornFarbe ? hornFarbe.map(zahlen) : null;
    const hw = wo ? ((wo[2] - 62) * Math.PI) / 180 : 0;
    const hx = wo ? (wo[0] + Math.cos(hw) * 0.085) * GROSS : 0;
    const hy = wo ? (wo[1] + Math.sin(hw) * 0.085) * GROSS : 0;
    const fellFarbe = FELLE[fell] || null;
    let [zr, zg, zb] = bunt ? [0, 0, 0] : zahlen(farbe);
    let [fr, fg, fb] = fellFarbe && fellFarbe !== "regenbogen" ? zahlen(fellFarbe) : [255, 255, 255];
    const bogenBei = (i, dichte, bogen = farben) => {
      const p = i / 4;
      const lage = ((((p % GROSS) * 0.55 + Math.floor(p / GROSS)) / GROSS) * dichte * bogen.length) % bogen.length;
      const j = Math.floor(lage);
      const f = lage - j;
      const n = bogen[(j + 1) % bogen.length];
      const v = bogen[j];
      return [v[0] + (n[0] - v[0]) * f, v[1] + (n[1] - v[1]) * f, v[2] + (n[2] - v[2]) * f];
    };
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const gr = d[i + 1];
      const b = d[i + 2];
      const m = Math.min(r, b) - gr;
      const hell = Math.max(r, b, gr);
      if (hornListe && r > gr && gr > b && r - b > 34 && hell > 90) {
        const px = (i / 4) % GROSS;
        const py = Math.floor(i / 4 / GROSS);
        const weit = Math.hypot(px - hx, py - hy) / GROSS;
        if (weit < 0.125) {
          const f = hornListe.length > 1 ? bogenBei(i, 3.4, hornListe) : hornListe[0];
          const l = Math.min(1.35, (0.3 * r + 0.59 * gr + 0.11 * b) / 190);
          for (let j = 0; j < 3; j += 1) d[i + j] = Math.min(255, l <= 1 ? f[j] * (0.35 + l * 0.65) : f[j] + (255 - f[j]) * (l - 1) * 2.2);
          continue;
        }
      }
      if (m < 14) {
        const satt = hell - Math.min(r, gr, b);
        if (hell > 96 && satt < 62) {
          const wie = satt < 40 ? 1 : (62 - satt) / 22;
          flaeche.data[i + 3] = d[i + 3] * wie;
          if (fellFarbe) {
            if (fellFarbe === "regenbogen") [fr, fg, fb] = bogenBei(i, 1.3, bogen).map((x) => x * 0.42 + 148);
            d[i] = r * (1 - wie + (wie * fr) / 255);
            d[i + 1] = gr * (1 - wie + (wie * fg) / 255);
            d[i + 2] = b * (1 - wie + (wie * fb) / 255);
          }
        }
        continue;
      }
      const k = Math.min(1, m / (hell * 0.46));
      // Wie hell die Strähne ist (0 dunkel, 1 hell) – das bleibt.
      const licht = (0.3 * r + 0.59 * gr + 0.11 * b) / 255;
      if (bunt) [zr, zg, zb] = bogenBei(i, farben === bogen ? 2.1 : 2.6);
      const s = licht < 0.4 ? 0.52 + licht * 1.2 : 1;
      const w = licht > 0.4 ? Math.min(0.55, (licht - 0.4) * 1.5) : 0;
      const nr = (zr * s) * (1 - w) + 255 * w;
      const ng = (zg * s) * (1 - w) + 255 * w;
      const nb = (zb * s) * (1 - w) + 255 * w;
      d[i] = hell + (nr - hell) * k;
      d[i + 1] = hell + (ng - hell) * k;
      d[i + 2] = hell + (nb - hell) * k;
      haar.data[i] = d[i];
      haar.data[i + 1] = d[i + 1];
      haar.data[i + 2] = d[i + 2];
      haar.data[i + 3] = d[i + 3] * Math.min(1, k * 1.3);
    }
    g.putImageData(daten, 0, 0);
    haarG.putImageData(haar, 0, 0);
    fellG.putImageData(flaeche, 0, 0);
    return { c, haar: haarC, fell: fellC };
  }
  const bogenVerlauf = (g, x0, y0, x1, y1) => { const v = g.createLinearGradient(x0, y0, x1, y1); REGENBOGEN.forEach((f, i) => v.addColorStop(i / (REGENBOGEN.length - 1), f)); return v; };

  // Ein Muster aufs Fell: Motive in Reihen, vom Gesicht weg.
  const MUSTER = [null, "punkt", "stern", "herz", "streifen", "blume", "flocke", "mond", "klee", "blitz", "ring"];
  function musterMalen(fell, art, s, dunkel) {
    const c = document.createElement("canvas");
    c.width = GROSS;
    c.height = GROSS;
    const g = c.getContext("2d");
    const rnd = (n) => { const x = Math.sin(n * 91.7 + 13) * 4375.3; return x - Math.floor(x); };
    const farben = { punkt: ["#ffffff"], stern: ["#ffd23f", "#ffffff"], herz: ["#ff6fa8", "#ff9cc4"], streifen: ["#4a4560"], blume: ["#ff8fc0", "#8fd0ff", "#ffe07a"], flocke: ["#7cc4f5", "#ffffff"], mond: ["#ffe07a", "#b8a4ff"], klee: ["#4fc46a", "#9be08a"], blitz: ["#ffd23f", "#8f7bff"], ring: ["#ff9ccb", "#7fd8ff", "#ffe07a"] }[art];
    const punkt = art === "punkt" && !dunkel ? ["#b9b4c6"] : farben;
    if (art === "streifen") {
      g.strokeStyle = punkt[0];
      g.lineCap = "round";
      for (let i = 0; i < 17; i += 1) {
        const x = 0.16 + i * 0.045;
        g.lineWidth = 7 + rnd(i) * 7;
        g.beginPath();
        g.moveTo((x + 0.03) * GROSS, (0.42 + rnd(i + 9) * 0.05) * GROSS);
        g.quadraticCurveTo((x - 0.02) * GROSS, 0.6 * GROSS, (x + 0.02) * GROSS, (0.66 + rnd(i + 5) * 0.12) * GROSS);
        g.stroke();
      }
    } else {
      let n = 0;
      for (let y = 0.4; y < 0.98; y += 0.062) for (let x = 0.12; x < 0.9; x += 0.075) {
        n += 1;
        const px = (x + (Math.round(y / 0.062) % 2) * 0.037 + (rnd(n) - 0.5) * 0.02) * GROSS;
        const py = (y + (rnd(n + 40) - 0.5) * 0.02) * GROSS;
        const r = (art === "punkt" ? 7 : 10) + rnd(n + 7) * 6;
        g.fillStyle = punkt[n % punkt.length];
        g.strokeStyle = g.fillStyle;
        g.save();
        g.translate(px, py);
        g.rotate((rnd(n + 3) - 0.5) * 0.8);
        if (art === "punkt") { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); } else if (art === "blume") { for (let k = 0; k < 5; k += 1) { g.beginPath(); g.arc(Math.cos(k * 1.257) * r * 0.5, Math.sin(k * 1.257) * r * 0.5, r * 0.42, 0, 7); g.fill(); } g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(0, 0, r * 0.3, 0, 7); g.fill(); } else if (art === "flocke") { g.lineWidth = 2.6; for (let k = 0; k < 3; k += 1) { g.rotate(1.047); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); } } else { g.scale(r / 50, r / 50); g.translate(-50, -50); g.fill(new Path2D(FORMPFAD[art]), "evenodd"); }
        g.restore();
      }
    }
    // Das Gesicht bleibt frei, und nur aufs Fell.
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.arc((s.auge[0] + 0.01) * GROSS, (s.auge[1] + 0.02) * GROSS, 0.135 * GROSS, 0, 7);
    g.fill();
    g.globalCompositeOperation = "destination-in";
    g.drawImage(fell, 0, 0);
    return c;
  }

  /*
   * Das Einhorn, fertig angezogen. aus: Zahlen, 0 heisst nichts –
   * { fell, muster, sattel, decke, kopf, fluegel, band, zaum, schweif, glanz, horn }.
   * glanz (0 bis 8) wächst mit den geschafften Welten: das Zeichen auf der
   * Flanke, Glitzer in der Mähne, goldene Hufe mit Funken.
   */
  const AUS = ["fell", "muster", "sattel", "decke", "kopf", "fluegel", "band", "zaum", "schweif", "glanz", "horn"];
  async function einhornBild(pose, maehne, aus = {}) {
    const wie = AUS.map((x) => Number(aus[x]) || 0);
    const schluessel = `${pose}|${maehne}|${wie.join(",")}`;
    if (!fertigeEinhoerner.has(schluessel)) {
      fertigeEinhoerner.set(schluessel, (async () => {
        const A = Object.fromEntries(AUS.map((x, i) => [x, wie[i]]));
        const neu = (an, name) => (an ? bild(name) : null);
        const [quelle, saettel, kopf, schmuck, kopf2, fluegel2, saettel2, torte] = await Promise.all([bild(pose), neu(A.sattel && A.sattel < 7, "saettel"), neu(A.kopf || A.fluegel || A.schweif, "kopf"), neu(A.kopf > 8 || A.fluegel > 4, "schmuck"), neu(A.kopf > 10 || A.schweif === 4, "kopf2"), neu(A.fluegel > 5, "fluegel2"), neu(A.sattel > 6, "saettel2"), neu(A.schweif === 2 || A.schweif === 3, "torte")]);
        if (!quelle) return null;
        const s = SITZ[pose];
        const { c, haar, fell } = faerben(quelle, maehne, A.fell, A.horn, s?.kopf);
        const g = c.getContext("2d");
        if (!s) return c;
        const an = (blatt, name, nr, [x, y, grad], breite, dx, dy, flach = 1) => {
          if (!blatt) return;
          g.save();
          g.translate(x * GROSS, y * GROSS);
          g.rotate((grad * Math.PI) / 180);
          // Eine negative Breite spiegelt das Bild.
          if (breite < 0) g.scale(-1, 1);
          const b = Math.abs(breite) * GROSS;
          dingMalen(g, blatt, name, nr, -b * dx, -b * dy * flach, b, b * flach);
          g.restore();
        };
        const aufFell = (malen) => { g.save(); g.globalCompositeOperation = "source-atop"; malen(); g.restore(); };
        const [rx, ry, rg] = s.ruecken;
        if (A.muster) aufFell(() => { g.globalAlpha = MUSTER[A.muster] === "streifen" ? 0.55 : 0.8; g.drawImage(musterMalen(fell, MUSTER[A.muster], s, A.fell >= 7), 0, 0); });
        if (A.glanz >= 1) aufFell(() => {
          const [fx, fy] = s.flanke;
          g.translate(fx * GROSS, fy * GROSS);
          g.scale(0.62, 0.62);
          g.translate(-50, -50);
          g.shadowColor = "rgba(255,214,102,.95)";
          g.shadowBlur = 14;
          g.fillStyle = A.glanz >= 4 ? bogenVerlauf(g, 10, 10, 90, 90) : "#f7c531";
          g.fill(new Path2D(FORMPFAD[A.glanz >= 3 ? "stern" : "herz"]));
        });
        if (A.decke) aufFell(() => {
          const [grund, rand] = DECKEN[A.decke] || DECKEN[1];
          g.translate(rx * GROSS, ry * GROSS);
          g.rotate((rg * Math.PI) / 180);
          const w = 0.145 * GROSS;
          const h = 0.17 * GROSS;
          g.beginPath();
          g.moveTo(-w * 0.92, -40);
          g.lineTo(w * 0.92, -40);
          g.lineTo(w, h * 0.8);
          g.quadraticCurveTo(w, h, w * 0.8, h);
          g.lineTo(-w * 0.8, h);
          g.quadraticCurveTo(-w, h, -w, h * 0.8);
          g.closePath();
          g.fillStyle = grund === "regenbogen" ? bogenVerlauf(g, -w, 0, w, 0) : grund;
          g.fill();
          g.lineWidth = 9;
          g.strokeStyle = rand;
          g.stroke();
          g.fillStyle = rand;
          for (const [px, py, pr] of [[-0.62, 0.72, 5], [0.62, 0.72, 5], [-0.2, 0.84, 4], [0.24, 0.84, 4]]) { g.beginPath(); g.arc(px * w, py * h, pr, 0, 7); g.fill(); }
        });
        if (A.band) aufFell(() => {
          g.fillStyle = BANDAGEN[A.band] || BANDAGEN[1];
          for (const [x, y, grad, breite] of s.beine) {
            g.save();
            g.translate(x * GROSS, y * GROSS);
            g.rotate((grad * Math.PI) / 180);
            const b = breite * GROSS * 1.25;
            g.fillRect(-b / 2, -30, b, 46);
            g.fillStyle = "rgba(0,0,0,.16)";
            for (let k = 0; k < 3; k += 1) g.fillRect(-b / 2, -18 + k * 13, b, 2.4);
            g.restore();
            g.fillStyle = BANDAGEN[A.band] || BANDAGEN[1];
          }
        });
        if (A.sattel > 6) an(saettel2, "saettel2", A.sattel - 7, [rx + 0.012, ry, rg], 0.27, 0.5, 0.27);
        else if (A.sattel) an(saettel, "saettel", A.sattel - 1, [rx + 0.012, ry, rg], 0.27, 0.5, 0.27);
        if (A.zaum) aufFell(() => {
          const [ax, ay, grad] = s.auge;
          g.translate(ax * GROSS, ay * GROSS);
          g.rotate((grad * Math.PI) / 180);
          const p = (x, y) => [x * GROSS, y * GROSS];
          g.strokeStyle = ZAUMZEUG[A.zaum] || ZAUMZEUG[1];
          g.lineWidth = 7;
          g.lineCap = "round";
          g.lineJoin = "round";
          g.beginPath();
          g.moveTo(...p(0.078, -0.02));
          g.quadraticCurveTo(...p(0.062, 0.05), ...p(0.03, 0.125));
          g.moveTo(...p(0.045, 0.085));
          g.quadraticCurveTo(...p(-0.03, 0.05), ...p(-0.05, -0.085));
          g.stroke();
          g.fillStyle = "#f6cf57";
          g.beginPath();
          g.arc(...p(0.046, 0.082), 7, 0, 7);
          g.fill();
        });
        // Die Mähne fällt über Decke, Sattel und Zaumzeug (nicht der Schweif).
        if (A.decke || A.sattel || A.zaum) {
          g.save();
          g.beginPath();
          g.rect((s.schweif[0] + 0.09) * GROSS, 0, GROSS, GROSS);
          g.clip();
          g.drawImage(haar, 0, 0);
          g.restore();
        }
        if (A.zaum) {
          const [ax, ay, grad] = s.auge;
          const w = (grad * Math.PI) / 180;
          const mx = ax + 0.046 * Math.cos(w) - 0.082 * Math.sin(w);
          const my = ay + 0.046 * Math.sin(w) + 0.082 * Math.cos(w);
          g.strokeStyle = ZAUMZEUG[A.zaum] || ZAUMZEUG[1];
          g.lineWidth = 5;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(mx * GROSS, my * GROSS);
          g.quadraticCurveTo((mx + rx + 0.1) * 0.5 * GROSS, (Math.max(my, ry) + 0.07) * GROSS, (rx + 0.09) * GROSS, (ry + 0.01) * GROSS);
          g.stroke();
        }
        if (A.schweif === 1) an(kopf, "kopf", 0, [...s.schweif, -18], 0.11, 0.5, 0.5);
        else if (A.schweif === 4) an(kopf2, "kopf2", 8, [...s.schweif, -10], 0.14, 0.45, 0.35);
        else if (A.schweif) an(torte, "torte", A.schweif === 2 ? 15 : 10, [...s.schweif, -18], 0.12, 0.5, 0.5);
        if (A.fluegel > 5) an(fluegel2, "fluegel2", A.fluegel - 6, [s.fluegel[0], s.fluegel[1], s.fluegel[2]], -0.46, 0.14, 0.88); else if (A.fluegel) { if (A.fluegel > 4) an(schmuck, "schmuck", 2, s.fluegel, 0.5, 0.9, 0.86); else an(kopf, "kopf", 7 + A.fluegel, [s.fluegel[0], s.fluegel[1], s.fluegel[2] - 14], 0.44, 0.84, 0.84); }
        // Kopfschmuck: die acht vom Blatt, dann Kranz und Krone.
        const K = [null, [0.13, 0.5, 0.62], [0.17, 0.5, 0.86], [0.23, 0.5, 0.9], [0.25, 0.5, 0.78], [0.2, 0.5, 0.42], [0.23, 0.5, 0.6, 0.42], [0.17, 0.5, 0.88], [0.22, 0.5, 0.66]][A.kopf];
        // Die zwölf der Geheimen Insel: Breite, Mitte, Unterkante, Höhe.
        const K2 = [[0.24, 0.5, 0.74], [0.27, 0.42, 0.72], [0.23, 0.5, 0.9], [0.2, 0.5, 0.86], [0.19, 0.5, 0.96], [0.24, 0.5, 0.78], [0.2, 0.5, 0.92], [0.24, 0.42, 0.72], [0.17, 0.42, 0.62], [0.23, 0.5, 0.42], [0.24, 0.54, 0.78], [0.2, 0.5, 0.9]][A.kopf - 11];
        if (K2) an(kopf2, "kopf2", A.kopf - 11, s.kopf, ...K2);
        else if (K) an(kopf, "kopf", A.kopf - 1, s.kopf, ...K);
        else if (A.kopf === 9) an(schmuck, "schmuck", 0, s.kopf, 0.26, 0.5, 0.8);
        else if (A.kopf === 10) an(schmuck, "schmuck", 3, s.kopf, 0.19, 0.5, 0.86);
        if (A.glanz >= 2) {
          const rnd = (n) => { const x = Math.sin(n * 57.3 + 7) * 3187.1; return x - Math.floor(x); };
          g.globalCompositeOperation = "source-atop";
          const zahl = A.glanz >= 8 ? 44 : A.glanz >= 6 ? 34 : A.glanz >= 5 ? 26 : A.glanz >= 3 ? 16 : 9;
          for (let i = 0; i < zahl; i += 1) {
            const x = (0.06 + rnd(i) * 0.75) * GROSS;
            const y = (0.18 + rnd(i + 50) * 0.7) * GROSS;
            const r = 5 + rnd(i + 90) * 9;
            g.fillStyle = A.glanz >= 7 && i % 3 === 0 ? `rgba(255,232,140,${0.75 + rnd(i + 20) * 0.25})` : `rgba(255,255,255,${0.65 + rnd(i + 20) * 0.35})`;
            g.beginPath();
            g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
            g.fill();
          }
          g.globalCompositeOperation = "source-over";
        }
        return c;
      })());
      // Nicht mehr als nötig behalten: Jedes Bild sind anderthalb Megabyte.
      if (fertigeEinhoerner.size > 40) fertigeEinhoerner.delete(fertigeEinhoerner.keys().next().value);
    }
    return fertigeEinhoerner.get(schluessel);
  }

  // Ein Einhorn als Element: ein Canvas, das seine Pose wechseln kann. trab()
  // läuft auf der Stelle, solange bis eine andere Pose kommt.
  function einhorn({ maehne = 1, schmuck = {}, pose = "steh", klasse = "", gross = 420 } = {}) {
    const c = el("canvas", `ei-einhorn ${klasse}`.trim());
    c.width = gross;
    c.height = gross;
    c.setAttribute("aria-hidden", "true");
    let gewuenscht = "";
    let uhr = 0;
    let wie = { maehne, schmuck };
    async function setze(p) {
      gewuenscht = p;
      const b = await einhornBild(p, wie.maehne, wie.schmuck);
      if (!b || gewuenscht !== p) return;
      const g = c.getContext("2d");
      g.clearRect(0, 0, gross, gross);
      g.drawImage(b, 0, 0, gross, gross);
    }
    function halt() { window.clearInterval(uhr); uhr = 0; }
    const ich = {
      knoten: c,
      pose(p) { halt(); setze(p); },
      trab() {
        if (uhr) return;
        let i = 0;
        const schritt = () => { if (!c.isConnected && i > 3) { halt(); return; } setze(i % 2 ? "trab2" : "trab1"); i += 1; };
        schritt();
        if (!ruhig()) uhr = window.setInterval(schritt, 150);
      },
      aussehen(neu) { wie = { ...wie, ...neu }; const p = gewuenscht || pose; gewuenscht = ""; setze(p); },
    };
    setze(pose);
    return ich;
  }
  // Eine Figur aus einem Einzelbild (Fohlen, Funkel, Graumel).
  function figur(name, klasse = "") {
    const b = el("img", `ei-figur ${klasse}`.trim());
    b.src = url(name);
    b.alt = "";
    b.draggable = false;
    return b;
  }

  // --- Stimme und Musik ------------------------------------------------------------
  const puffer = new Map();
  function klangLaden(datei) {
    if (puffer.has(datei)) return puffer.get(datei);
    const c = kids()?.audioKontext?.();
    if (!c) return Promise.resolve(null);
    const p = fetch(`${ORDNER}${datei}.mp3${STAND}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((roh) => new Promise((ok, nein) => c.decodeAudioData(roh, ok, nein)))
      .catch(() => { puffer.delete(datei); return null; });
    puffer.set(datei, p);
    return p;
  }
  const saetzeLaden = (ids) => { ids.forEach((id) => { if (window.EinhornTexte.TEXTE[id]) klangLaden(`s-${id}`); }); };

  /*
   * sprich(ids): sagt einen oder mehrere Sätze nacheinander. Es spricht immer
   * nur eine Stimme: Was neu kommt, löst ab, was noch redet – ausser es soll
   * warten (hinten). Ohne Ton vergeht die Zeit, die das Lesen brauchte.
   * protokoll: für die Prüfung, was zuletzt gesagt wurde.
   */
  const protokoll = [];
  let laeuft = null;
  let nummer = 0;
  function schweig() {
    nummer += 1;
    try { laeuft?.quelle?.stop(); } catch { /* schon still */ }
    window.clearTimeout(laeuft?.uhr);
    laeuft?.fertig?.();
    laeuft = null;
    musikLeiser(false);
  }
  async function einSatz(id, meine) {
    protokoll.push(id);
    if (protokoll.length > 200) protokoll.splice(0, 100);
    const text = window.EinhornTexte.satz(id);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    const b = c && aus && c.state !== "closed" ? await Promise.race([klangLaden(`s-${id}`), new Promise((ok) => window.setTimeout(() => ok(null), 4000))]) : null;
    if (meine !== nummer) return;
    await new Promise((ok) => {
      const eintrag = { quelle: null, uhr: 0, fertig: ok };
      laeuft = eintrag;
      const dauer = b ? b.duration : Math.min(9, 0.6 + text.length * 0.055);
      if (b) {
        const q = c.createBufferSource();
        const g = c.createGain();
        g.gain.value = 1.15;
        q.buffer = b;
        q.connect(g).connect(aus);
        q.start();
        eintrag.quelle = q;
        q.onended = () => ok();
        musikLeiser(true);
      }
      // Schläft der Ton (noch kein Tipp auf der Seite), geht es trotzdem weiter.
      eintrag.uhr = window.setTimeout(ok, dauer * 1000 + 250);
    });
    window.clearTimeout(laeuft?.uhr);
  }
  async function sprich(ids, { hinten = false } = {}) {
    const liste = (Array.isArray(ids) ? ids : [ids]).filter((id) => window.EinhornTexte.TEXTE[id]);
    if (!liste.length) return false;
    if (hinten && laeuft) {
      const vor = laeuft;
      const damals = nummer;
      await new Promise((ok) => { const alt = vor.fertig; vor.fertig = () => { alt?.(); ok(); }; window.setTimeout(ok, 6000); if (vor.quelle) vor.quelle.addEventListener("ended", ok); });
      if (damals !== nummer) return false;
    }
    schweig();
    const meine = nummer;
    saetzeLaden(liste);
    for (const id of liste) {
      await einSatz(id, meine);
      if (meine !== nummer) return false;
    }
    laeuft = null;
    musikLeiser(false);
    return true;
  }
  const spricht = () => Boolean(laeuft);

  // Die Musik läuft als Kreis: Das Ende blendet in den Anfang über.
  let musik = null;
  const MUSIK_LAUT = 0.2;
  function musikLeiser(leise) {
    if (!musik?.regler) return;
    try { musik.regler.gain.setTargetAtTime(leise ? MUSIK_LAUT * 0.4 : MUSIK_LAUT, musik.regler.context.currentTime, 0.25); } catch { /* egal */ }
  }
  function musikAus() {
    if (!musik) return;
    const m = musik;
    musik = null;
    window.clearTimeout(m.uhr);
    if (!m.regler) return;
    try { m.regler.gain.setTargetAtTime(0.0001, m.regler.context.currentTime, 0.4); } catch { /* egal */ }
    window.setTimeout(() => { m.quellen.forEach((q) => { try { q.stop(); } catch { /* schon aus */ } }); try { m.regler.disconnect(); } catch { /* weg */ } }, 1800);
  }
  async function musikAn(datei) {
    if (musik?.datei === datei) return;
    musikAus();
    const m = { datei, regler: null, quellen: [], uhr: 0 };
    musik = m;
    const b = await klangLaden(datei);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (musik !== m) return;
    if (!b || !c || !aus) { musik = null; return; }
    m.regler = c.createGain();
    m.regler.gain.value = 0.0001;
    m.regler.connect(aus);
    m.regler.gain.setTargetAtTime(spricht() ? MUSIK_LAUT * 0.4 : MUSIK_LAUT, c.currentTime, 0.8);
    const BLENDE = 1.6;
    const runde = (wann) => {
      if (musik !== m) return;
      const q = c.createBufferSource();
      const g = c.createGain();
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

  // --- Kleine Klänge -----------------------------------------------------------------
  // Aus einfachen Tönen gebaut: Glöckchen fürs Gelingen, ein weiches «Boing»
  // fürs Danebengehen – nie ein Tadel.
  const NOTEN = {
    glitzer: [[1318, 0, 0.18], [1568, 0.07, 0.18], [2093, 0.14, 0.3]],
    nimm: [[880, 0, 0.1], [1318, 0.06, 0.2]],
    tipp: [[740, 0, 0.07]],
    zauber: [[523, 0, 0.3], [659, 0.08, 0.3], [784, 0.16, 0.3], [1046, 0.24, 0.5]],
    eis: [[1760, 0, 0.12], [2217, 0.05, 0.12], [2637, 0.1, 0.25]],
    blumen: [[587, 0, 0.18], [740, 0.08, 0.18], [880, 0.16, 0.3]],
    richtig: [[659, 0, 0.14], [880, 0.12, 0.28]],
    kristall: [[523.25, 0, 0.7], [1046.5, 0, 0.45], [1569.75, 0.01, 0.2]],
    dreh: [[988, 0, 0.07], [1318, 0.05, 0.12]],
    stapel: [[294, 0, 0.09], [392, 0.05, 0.12]],
    puff: [[196, 0, 0.2], [147, 0.08, 0.3]],
    regenbogen: [[523, 0, 0.35], [659, 0.05, 0.35], [784, 0.1, 0.35], [988, 0.15, 0.35], [1175, 0.2, 0.5]],
    doppelbogen: [[523, 0, 0.5], [784, 0.06, 0.5], [1046, 0.12, 0.5], [1318, 0.2, 0.5], [1568, 0.3, 0.6], [2093, 0.42, 0.9], [2637, 0.55, 0.9]],
    ring: [[784, 0, 0.12], [988, 0.05, 0.12], [1318, 0.1, 0.12], [1760, 0.15, 0.3], [1318, 0.24, 0.3]],
    kicher: [[1046, 0, 0.07], [1318, 0.08, 0.07], [1046, 0.18, 0.07], [1318, 0.26, 0.12]],
    fertig: [[523, 0, 0.16], [659, 0.11, 0.16], [784, 0.22, 0.16], [1046, 0.33, 0.55], [1318, 0.4, 0.5]],
  };
  function klang(art, { hoehe = 1 } = {}) {
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (!c || !aus) return;
    const t0 = c.currentTime + 0.01;
    const ein = (f, start, dauer, { typ = "triangle", laut = 0.13, f2 = 0 } = {}) => {
      try {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = typ;
        o.frequency.setValueAtTime(f, t0 + start);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + start + dauer);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.exponentialRampToValueAtTime(laut, t0 + start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dauer);
        o.connect(g).connect(aus);
        o.start(t0 + start);
        o.stop(t0 + start + dauer + 0.02);
      } catch { /* ohne Ton */ }
    };
    if (art === "boing") { ein(330, 0, 0.28, { typ: "sine", laut: 0.2, f2: 150 }); ein(190, 0.16, 0.22, { typ: "sine", laut: 0.12, f2: 260 }); return; }
    if (art === "huepf") { ein(220, 0, 0.32, { typ: "sine", laut: 0.22, f2: 740 }); return; }
    if (art === "gross") { [130, 164, 196, 261].forEach((f, i) => ein(f, i * 0.09, 0.3, { typ: "triangle", laut: 0.2, f2: f * 1.5 })); return; }
    if (art === "gitter") { [900, 1370, 610].forEach((f, i) => ein(f, i * 0.05, 0.22, { typ: "square", laut: 0.035 })); ein(120, 0.02, 0.25, { typ: "sine", laut: 0.25, f2: 60 }); return; }
    if (art === "schild") { ein(1180, 0, 0.35, { typ: "square", laut: 0.045 }); ein(1760, 0.01, 0.4, { typ: "triangle", laut: 0.09 }); return; }
    if (art === "netz") { ein(700, 0, 0.18, { typ: "sine", laut: 0.16, f2: 240 }); ein(240, 0.16, 0.12, { typ: "sine", laut: 0.16, f2: 330 }); return; }
    if (art === "kleb") { ein(160, 0, 0.4, { typ: "sine", laut: 0.28, f2: 60 }); ein(420, 0.2, 0.25, { typ: "sine", laut: 0.1, f2: 190 }); return; }
    if (art === "ueberfall") { ein(392, 0, 0.1, { laut: 0.16 }); ein(523, 0.09, 0.1, { laut: 0.16 }); ein(392, 0.18, 0.2, { laut: 0.16 }); return; }
    if (art === "kanone") { ein(300, 0, 0.12, { typ: "sine", laut: 0.2, f2: 110 }); ein(880, 0.1, 0.1, { laut: 0.06 }); return; }
    if (art === "pust") { ein(900, 0, 0.5, { typ: "sine", laut: 0.12, f2: 160 }); ein(520, 0.05, 0.5, { typ: "triangle", laut: 0.1, f2: 90 }); return; }
    if (art === "gaehn") { ein(170, 0, 0.7, { typ: "sine", laut: 0.2, f2: 95 }); ein(255, 0.05, 0.6, { typ: "triangle", laut: 0.05, f2: 140 }); return; }
    if (art === "schnarch") { ein(70, 0, 0.7, { typ: "sawtooth", laut: 0.035, f2: 55 }); return; }
    if (art === "huf") { ein(150, 0, 0.05, { typ: "sine", laut: 0.12, f2: 80 }); return; }
    if (art === "plopp") { ein(420, 0, 0.12, { typ: "sine", laut: 0.2, f2: 880 }); return; }
    if (art === "wusch") { ein(300, 0, 0.35, { typ: "sine", laut: 0.09, f2: 1200 }); return; }
    if (art === "platsch") { ein(520, 0, 0.18, { typ: "sine", laut: 0.16, f2: 140 }); ein(900, 0.05, 0.14, { typ: "sine", laut: 0.08, f2: 300 }); return; }
    if (art === "aua") { ein(440, 0, 0.14, { typ: "triangle", laut: 0.16, f2: 260 }); ein(330, 0.1, 0.18, { typ: "triangle", laut: 0.12, f2: 200 }); return; }
    if (art === "feuer") { ein(180, 0, 0.32, { typ: "sawtooth", laut: 0.05, f2: 620 }); ein(240, 0.02, 0.36, { typ: "triangle", laut: 0.12, f2: 760 }); return; }
    if (art === "sturm") { ein(1500, 0, 0.09, { typ: "square", laut: 0.035, f2: 320 }); ein(1900, 0.12, 0.1, { typ: "square", laut: 0.035, f2: 260 }); ein(110, 0.05, 0.45, { typ: "triangle", laut: 0.16, f2: 50 }); return; }
    if (art === "wasser") { [430, 560, 720, 940].forEach((f, i) => ein(f, i * 0.07, 0.14, { typ: "sine", laut: 0.12, f2: f * 1.5 })); return; }
    if (art === "licht") { [784, 988, 1175, 1568, 1976].forEach((f, i) => ein(f, i * 0.045, 0.3, { laut: 0.09 })); return; }
    if (art === "stampf") { ein(110, 0, 0.3, { typ: "triangle", laut: 0.26, f2: 48 }); return; }
    if (art === "poch") { ein(200, 0, 0.09, { typ: "sine", laut: 0.12, f2: 120 }); return; }
    if (art === "donner") { ein(90, 0, 0.5, { typ: "triangle", laut: 0.2, f2: 45 }); return; }
    (NOTEN[art] || []).forEach(([f, start, dauer]) => ein(f * hoehe, start, dauer));
  }

  window.EinhornBild = {
    STAND, zahlen, url, bild, laden, BLATT, ding, magieBild, BEGLEITER, HOERNER, cssFarbe, dingMalen, form, FARBWERT, FORMPFAD, faerben, MAEHNEN, REGENBOGEN, FELLE, DECKEN, BANDAGEN, ZAUMZEUG, MUSTER, AUS, einhorn, einhornBild, figur, el, ruhig,
    sprich, schweig, spricht, saetzeLaden, protokoll, musikAn, musikAus, klang,
  };
})();
