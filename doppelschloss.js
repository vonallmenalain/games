/*
 * doppelschloss.js – Schloss mit zwei Stockwerken: Bild und Finger. Die
 * Regeln und die Pläne: doppelschloss-logik.js, der Rahmen: vier.js.
 * ---------------------------------------------------------------------------
 * Jedes Tablet zeigt sein Stockwerk ganz, schräg von oben. Boden und Mauern
 * werden je Saal einmal vorgemalt; die Mauern in Streifen, damit die Tiere
 * dahinter und davor durchgehen. Im Hochformat liegt der Plan gestürzt.
 *
 * Die eigenen Tiere laufen auf diesem Tablet sofort dem Finger nach (L.gehe);
 * was die Welt dazu sagt, kommt später. Nur wenn sie ein Tier zurückschickt
 * (w.hin zählt hoch), gilt ihr Wort.
 *
 * Was im anderen Stockwerk ist – Tiere, Geister, Kissen –, scheint durch den
 * Boden: blass, auf einer kleinen Glasscheibe.
 */
(() => {
  "use strict";
  const STAND = "?v=1";
  const L = window.LernappVierLogik;
  if (document.body?.dataset?.page !== "doppelschloss" || !L || !window.LernappVier) return;
  const W = window.LernappVierWerk;
  const K = window.LernappVierKern;
  const { klemm, misch } = K;
  const { weit } = L;

  // Wo die gemalten Dinge auf dem Blatt teile.webp liegen: x, y, breit, hoch.
  const TEILE = {
    dracheniest: [0, 0, 425, 430], drache: [429, 0, 430, 364], truheauf: [863, 0, 312, 330], teppich: [0, 434, 480, 305], ritter: [484, 434, 153, 290], regal: [641, 434, 170, 290],
    leuchter: [815, 434, 149, 290], truhe: [968, 434, 300, 287], farn: [0, 743, 249, 250], tisch: [253, 743, 227, 240], kurbel: [484, 743, 191, 230], laterne: [679, 743, 148, 230],
    geist: [831, 743, 217, 230], geistscheu: [1052, 743, 196, 230], fass: [0, 997, 167, 230], spieldose: [171, 997, 230, 220], lift: [405, 997, 230, 216], ventil: [639, 997, 184, 200],
    hand: [827, 997, 146, 190], schacht: [977, 997, 230, 180], gold: [1211, 997, 158, 170], silber: [0, 1231, 158, 170], ente: [162, 1231, 162, 170], kissen: [907, 1231, 170, 146], kristall: [0, 1405, 78, 130],
    z0: [753, 1231, 150, 149], z1: [328, 1231, 140, 150], z2: [1235, 1231, 150, 133], z3: [472, 1231, 132, 150], z4: [1081, 1231, 150, 145], z5: [82, 1405, 150, 115], z6: [236, 1405, 150, 114], z7: [390, 1405, 150, 113],
  };
  // Die Farben zu den Zeichen z0–z7: Sonne, Mond, Herz, Klee, Stern, Krone, Fisch, Falter.
  const BUNT = [["#f6bd2f", "#a86c08"], ["#5aa7e6", "#245f98"], ["#ea5558", "#98232c"], ["#62ba55", "#2c702b"], ["#cfd3ea", "#747a9e"], ["#a46fd0", "#5d2f86"], ["#f8903a", "#a84f0d"], ["#45c3cb", "#16737c"]];
  const STRICH = "#3a2948";
  const DECK = 0.3;             // so hoch sind die Mauern, in Feldern
  const RUECK = 0.98;           // die Rückwand
  const RAHMEN = 0.36;          // die Seitenmauern
  // Oben Mondlicht, unten Kerzenschein.
  const STIL = [
    { deck: "#8f97c6", hell: "#c3caee", dunkel: "#4a4d7e", schatten: "20,18,64", luft: "#1c1c46", boden: 0, licht: "170,205,255" },
    { deck: "#b9705a", hell: "#eaa98b", dunkel: "#6d3329", schatten: "58,20,16", luft: "#361a24", boden: 640, licht: "255,190,95" },
  ];
  // Jede Etappe hat ihren eigenen Ton über dem Boden.
  const TON = ["rgba(90,90,230,0.1)", "rgba(120,90,60,0.16)", "rgba(90,170,120,0.16)", "rgba(110,80,190,0.2)", "rgba(20,20,70,0.22)", "rgba(230,170,60,0.13)", "rgba(240,120,170,0.18)", "rgba(210,70,40,0.17)", "rgba(40,160,210,0.2)", "rgba(190,90,220,0.2)"];
  const LIED = [330, 330, 392, 330, 330, 392, 330, 392, 523, 494, 440, 440, 392, 294, 330, 349, 294, 294, 330, 349, 294, 349, 494, 440, 392, 494, 523];

  // Ein Pupskissen klingt wie ein Pupskissen.
  function pupsen() {
    const kids = window.LernappKids;
    const c = kids?.audioKontext?.();
    const aus = kids?.ausgang?.();
    if (!c || !aus) return;
    try {
      const t = c.currentTime + 0.01;
      const o = c.createOscillator();
      const z = c.createOscillator();
      const zg = c.createGain();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(62, t + 0.62);
      z.type = "square";
      z.frequency.setValueAtTime(34, t);
      z.frequency.linearRampToValueAtTime(15, t + 0.62);
      zg.gain.value = 0.11;
      f.type = "lowpass";
      f.frequency.value = 760;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.03);
      g.gain.linearRampToValueAtTime(0.12, t + 0.42);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.66);
      z.connect(zg).connect(g.gain);
      o.connect(f).connect(g).connect(aus);
      [o, z].forEach((q) => { q.start(t); q.stop(t + 0.7); });
    } catch { /* ohne Ton */ }
  }

  function buehne(ctx) {
    const { wirt, plan, meine, ruhig } = ctx;
    const stock = L.stockVon(meine[0]);
    const stil = STIL[stock];
    const robiDrueben = [0, 1, 2, 3].filter((p) => L.stockVon(p) !== stock).every((p) => plan.leute[p].art !== "kind");
    const funken = W.glitzer();
    let teile = null;
    let muster = null;
    let k = L.karte(plan.etappe, 0);
    let saal = 0;
    let V = null;                 // die Ansicht: Massstab, Ecke, gestürzt?
    let vor = null;               // vorgemalt: Boden, Mauern
    let zeit = 0;
    let welt = null;
    const blaettchen = new Map();
    const wackel = new Map();     // was gerade wippt: Schlüssel → Zeitpunkt
    const wolken = [];            // Ringe, Wölkchen, fliegende Zeichen
    let fest = null;
    let blende = { t: 0, art: "auf" };
    let schwapp = 0;
    let lokalKr = 0;
    let gesagt = {};
    let lied = 0;

    let begonnen = false;
    const tiere = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, da: false, schritt: 0, links: false, hopp: null, lift: null, wer: -1, tempo: 0, jubel: 0 }));
    // Was die Finger hier mit den eigenen Tieren tun.
    const meins = new Map(meine.map((p) => [p, { p, an: false, n: 0, pos: null, kurbel: 0, finger: null, ziel: null, geraet: null, winkel: null, licht: null, los: -9999, losOrt: null, ruhe: 0, bewegt: false, dreh: 0 }]));

    const s = W.szene(wirt, { beiGroesse: () => { V = null; } });
    W.tiereLaden();
    Promise.all([W.bild("doppelschloss/teile", STAND), W.bild("doppelschloss/muster", STAND)]).then(([a, b]) => { teile = a; muster = b; V = null; });

    // --- Vom Plan ins Bild -----------------------------------------------------
    const sicht = (x, y) => (V.hoch ? [y, x] : [x, y]);
    const X = (vx) => V.x + (vx + 0.5 - 1) * V.z + RAHMEN * V.z;
    const Y = (vy) => V.y + (vy + 0.5 - 1) * V.z + RUECK * V.z;
    const ort = (x, y) => { const [a, b] = sicht(x, y); return [X(a), Y(b)]; };
    const zurueck = (px, py) => { const a = (px - V.x - RAHMEN * V.z) / V.z + 0.5; const b = (py - V.y - RUECK * V.z) / V.z + 0.5; return V.hoch ? [b, a] : [a, b]; };
    function messen() {
      const hoch = s.h > s.b * 1.02;
      const [sp, ze] = hoch ? [L.HO, L.BR] : [L.BR, L.HO];
      const breit = sp - 2 + 2 * RAHMEN;
      const lang = ze - 2 + RUECK + RAHMEN;
      const eng = s.h < 520;
      const kopf = eng ? 4 : 62;
      const z = Math.min((s.b - 6) / breit, (s.h - kopf - 6) / lang);
      V = { hoch, sp, ze, z, x: (s.b - breit * z) / 2, y: kopf + Math.max(0, (s.h - kopf - 6 - lang * z) * 0.5), b: breit * z, h: lang * z, eng };
      blaettchen.clear();
      vor = null;
    }
    const wandV = (a, b) => { const [x, y] = V.hoch ? [b, a] : [a, b]; const i = y * L.BR + x; return a < 0 || b < 0 || a >= V.sp || b >= V.ze || (k.wand[stock][i] === 1 && !k.flach[stock].has(i)); };

    // Ein Ding vom Blatt, passend verkleinert und behalten.
    function blatt(name, hoehe) {
      // In Stufen, damit wachsende Bilder den Speicher nicht füllen.
      const h = Math.max(4, Math.round(1.05 ** Math.ceil(Math.log(hoehe * s.dpr) / Math.log(1.05) - 0.01)));
      const q = `${name}|${h}`;
      if (blaettchen.has(q)) return blaettchen.get(q);
      if (!teile) return null;
      const [x, y, b, hh] = TEILE[name];
      const c = W.leinwand((b / hh) * h, h);
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(teile, x, y, b, hh, 0, 0, c.width, c.height);
      blaettchen.set(q, c);
      return c;
    }
    // Vorgemaltes aus Strichen, einmal je Grösse.
    function gemalt(name, b, h, male) {
      const q = `${name}|${Math.round(b)}|${Math.round(h)}`;
      if (blaettchen.has(q)) return blaettchen.get(q);
      const c = W.leinwand(b * s.dpr, h * s.dpr);
      const g = c.getContext("2d");
      g.scale(s.dpr, s.dpr);
      male(g);
      blaettchen.set(q, c);
      return c;
    }
    const wippt = (name, dauer = 0.6) => { const t = zeit - (wackel.get(name) ?? -99); return t < dauer ? Math.sin(t * 26) * (1 - t / dauer) : 0; };
    const stups = (name) => wackel.set(name, zeit);
    // Zeichnen: (x, y) ist der Fuss (mitte: die Mitte), hoehe in Punkten.
    function mal(g, name, x, y, hoehe, { mitte = false, kipp = 0, alpha = 1, sx = 1, sy = 1 } = {}) {
      const c = blatt(name, hoehe);
      if (!c) return;
      const b = (c.width / c.height) * hoehe;
      const eigen = kipp || sx !== 1 || sy !== 1;
      const a0 = g.globalAlpha;
      if (alpha !== 1) g.globalAlpha = a0 * alpha;
      if (eigen) { g.save(); g.translate(x, y); if (kipp) g.rotate(kipp); g.scale(sx, sy); g.drawImage(c, -b / 2, mitte ? -hoehe / 2 : -hoehe, b, hoehe); g.restore(); } else g.drawImage(c, x - b / 2, mitte ? y - hoehe / 2 : y - hoehe, b, hoehe);
      g.globalAlpha = a0;
    }

    // --- Boden und Mauern vormalen ---------------------------------------------
    function vormalen() {
      const z = V.z;
      const d = s.dpr;
      const boden = W.leinwand(s.b * d, s.h * d);
      const g = boden.getContext("2d");
      g.scale(d, d);
      g.imageSmoothingQuality = "high";
      const x0 = X(0.5);
      const y0 = Y(0.5);
      const bb = (V.sp - 2) * z;
      const hh = (V.ze - 2) * z;
      // Draussen: Nacht oben, Erde unten
      const luft = g.createRadialGradient(s.b / 2, s.h * 0.45, s.h * 0.2, s.b / 2, s.h / 2, Math.max(s.b, s.h) * 0.75);
      luft.addColorStop(0, stock ? "#5a2c30" : "#33336e");
      luft.addColorStop(1, stil.luft);
      g.fillStyle = luft;
      g.fillRect(0, 0, s.b, s.h);
      const zf = K.zufall(77 + plan.etappe);
      for (let i = 0; i < 70; i += 1) { g.fillStyle = stock ? `rgba(255,190,140,${0.05 + zf() * 0.1})` : `rgba(255,255,235,${0.25 + zf() * 0.6})`; g.beginPath(); g.arc(zf() * s.b, zf() * s.h, stock ? 2 + zf() * 9 : 0.6 + zf() * 1.5, 0, 7); g.fill(); }
      // Der Boden aus den gemalten Platten
      for (let b = 1; b < V.ze - 1; b += 1) for (let a = 1; a < V.sp - 1; a += 1) {
        const px = X(a - 0.5);
        const py = Y(b - 0.5);
        if (muster) g.drawImage(muster, stil.boden + (a % 4) * 160 + 1, (b % 4) * 160 + 1, 158, 158, px, py, z + 0.5, z + 0.5);
        else { g.fillStyle = (a + b) % 2 ? stil.deck : stil.hell; g.fillRect(px, py, z + 1, z + 1); }
      }
      if (TON[plan.etappe]) { g.fillStyle = TON[plan.etappe]; g.fillRect(x0, y0, bb, hh); }
      // Zum Ziel hin liegt ein Läufer
      k.ziel[stock].forEach((o) => { const [px, py] = ort(...o); const gl = g.createRadialGradient(px, py, z * 0.2, px, py, z * 1.5); gl.addColorStop(0, "rgba(255,225,120,0.55)"); gl.addColorStop(1, "rgba(255,225,120,0)"); g.fillStyle = gl; g.fillRect(px - z * 1.5, py - z * 1.5, z * 3, z * 3); });
      teppiche(g);
      // Licht aus den Fenstern (oben) und von den Fackeln (unten)
      const plaetze = [];
      for (let a = 1; a < V.sp - 1; a += 1) if (!wandV(a, 1) && (a + plan.etappe + saal) % 3 === 1) plaetze.push(a);
      g.save();
      g.beginPath();
      g.rect(x0, y0, bb, hh);
      g.clip();
      plaetze.forEach((a) => {
        const px = X(a);
        if (stock === 0) {
          const v = g.createLinearGradient(0, y0, 0, y0 + z * 3);
          v.addColorStop(0, `rgba(${stil.licht},0.4)`);
          v.addColorStop(1, `rgba(${stil.licht},0)`);
          g.fillStyle = v;
          g.beginPath();
          g.moveTo(px - z * 0.24, y0);
          g.lineTo(px + z * 0.24, y0);
          g.lineTo(px + z * 1.15, y0 + z * 3);
          g.lineTo(px + z * 0.35, y0 + z * 3);
          g.fill();
        } else {
          const v = g.createRadialGradient(px, y0 - z * 0.3, z * 0.2, px, y0, z * 2.6);
          v.addColorStop(0, `rgba(${stil.licht},0.5)`);
          v.addColorStop(1, `rgba(${stil.licht},0)`);
          g.fillStyle = v;
          g.fillRect(px - z * 2.6, y0, z * 5.2, z * 2.8);
        }
      });
      g.restore();
      // Schatten am Fuss der Mauern
      for (let b = 1; b < V.ze - 1; b += 1) for (let a = 1; a < V.sp - 1; a += 1) {
        if (wandV(a, b)) continue;
        const px = X(a - 0.5);
        const py = Y(b - 0.5);
        if (wandV(a, b - 1)) { const v = g.createLinearGradient(0, py, 0, py + z * 0.42); v.addColorStop(0, `rgba(${stil.schatten},0.55)`); v.addColorStop(1, `rgba(${stil.schatten},0)`); g.fillStyle = v; g.fillRect(px, py, z + 0.5, z * 0.42); }
        if (wandV(a - 1, b)) { const v = g.createLinearGradient(px, 0, px + z * 0.32, 0); v.addColorStop(0, `rgba(${stil.schatten},0.42)`); v.addColorStop(1, `rgba(${stil.schatten},0)`); g.fillStyle = v; g.fillRect(px, py, z * 0.32, z + 0.5); }
        if (wandV(a + 1, b)) { const v = g.createLinearGradient(px + z, 0, px + z * 0.84, 0); v.addColorStop(0, `rgba(${stil.schatten},0.25)`); v.addColorStop(1, `rgba(${stil.schatten},0)`); g.fillStyle = v; g.fillRect(px + z * 0.84, py, z * 0.16 + 0.5, z + 0.5); }
      }
      rueckwand(g, plaetze);
      // Die Mauern: je Zeile ein Streifen, z + DECK hoch, untereinander gelegt.
      const zeile = Math.ceil((1 + DECK) * z * d) + 4;
      const mauern = W.leinwand(s.b * d, zeile * V.ze);
      const m = mauern.getContext("2d");
      m.imageSmoothingQuality = "high";
      const voll = [];
      for (let b = 1; b < V.ze - 1; b += 1) {
        m.save();
        m.setTransform(d, 0, 0, d, 0, b * zeile - (Y(b - 0.5) - DECK * z) * d + 2);
        let etwas = false;
        for (let a = 1; a < V.sp - 1; a += 1) if (wandV(a, b)) { mauerstein(m, a, b); etwas = true; }
        m.restore();
        voll[b] = etwas;
      }
      vor = { boden, mauern, zeile, voll, plaetze, saal, wasser: null, dunkel: null };
    }
    // Wo in einem Raum Platz ist, liegt ein Teppich.
    function teppiche(g) {
      const z = V.z;
      const belegt = new Set();
      const zu = (x, y) => belegt.add(y * L.BR + x);
      [...k.geraete, ...k.moebel, ...k.fallen].forEach((q) => { if (q.s === stock) zu(q.x, q.y); });
      [...k.ziel[stock], ...k.schaechte, ...k.ventile[stock], ...k.lecks[stock], ...k.bilder[stock], ...(k.lift ? [k.lift] : [])].forEach(([x, y]) => zu(x, y));
      const frei = (a, b) => { const [x, y] = V.hoch ? [b, a] : [a, b]; const i = y * L.BR + x; return !k.wand[stock][i] && k.tor[stock][i] < 0 && !belegt.has(i); };
      const farben = stock ? [["#b8443c", "#f0b04a"], ["#7c5a2c", "#f3d48a"], ["#8a3d63", "#f2a9b8"]] : [["#6a4bb0", "#e6c04e"], ["#2f6da8", "#bfe3ff"], ["#8b3f8f", "#f1b6e4"]];
      let n = plan.etappe + saal;
      const schon = [];
      for (const [bb, hh] of [[4, 2], [3, 2], [2, 3], [2, 2], [3, 1]]) for (let b = 1; b < V.ze - hh; b += 1) for (let a = 1; a < V.sp - bb; a += 1) {
        if (schon.length > 1 || schon.some(([c, d, e, f]) => a < c + e + 1 && c < a + bb + 1 && b < d + f + 1 && d < b + hh + 1)) continue;
        let gut = true;
        for (let i = 0; i < bb && gut; i += 1) for (let j = 0; j < hh; j += 1) if (!frei(a + i, b + j)) { gut = false; break; }
        if (!gut) continue;
        schon.push([a, b, bb, hh]);
        const [f, rand] = farben[n % 3];
        n += 1;
        const px = X(a - 0.5) + z * 0.14;
        const py = Y(b - 0.5) + z * 0.14;
        const br = bb * z - z * 0.28;
        const ho = hh * z - z * 0.28;
        g.save();
        g.globalAlpha = 0.72;
        g.strokeStyle = rand;
        g.lineWidth = z * 0.035;
        for (let i = 0; i <= ho; i += z * 0.09) { g.beginPath(); g.moveTo(px - z * 0.07, py + i); g.lineTo(px + br + z * 0.07, py + i); g.stroke(); }
        // Der Stein scheint durch das Gewebe: So wirkt es gemalt.
        g.globalCompositeOperation = "multiply";
        g.fillStyle = f;
        W.rund(g, px, py, br, ho, z * 0.05); g.fill();
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 0.34;
        W.rund(g, px, py, br, ho, z * 0.05); g.fill();
        g.globalAlpha = 0.7;
        g.lineWidth = z * 0.045;
        g.strokeRect(px + z * 0.1, py + z * 0.1, br - z * 0.2, ho - z * 0.2);
        g.lineWidth = z * 0.02;
        g.strokeRect(px + z * 0.17, py + z * 0.17, br - z * 0.34, ho - z * 0.34);
        g.fillStyle = rand;
        const m = Math.max(1, Math.round((Math.max(br, ho) - z * 0.5) / (z * 0.55)));
        for (let i = 0; i < m; i += 1) { const q = (i + 0.5) / m; const rx = br >= ho ? px + z * 0.25 + (br - z * 0.5) * q : px + br / 2; const ry = br >= ho ? py + ho / 2 : py + z * 0.25 + (ho - z * 0.5) * q; g.save(); g.translate(rx, ry); g.beginPath(); g.moveTo(0, -z * 0.15); g.lineTo(z * 0.12, 0); g.lineTo(0, z * 0.15); g.lineTo(-z * 0.12, 0); g.closePath(); g.fill(); g.restore(); }
        g.restore();
      }
    }
    function mauerstein(g, a, b) {
      const z = V.z;
      const px = X(a - 0.5);
      const unten = Y(b + 0.5);
      const h = DECK * z;
      const [l, r, o, u] = [wandV(a - 1, b), wandV(a + 1, b), wandV(a, b - 1), b < V.ze - 2 && wandV(a, b + 1)];
      // Vorderseite
      if (!u) {
        if (muster) g.drawImage(muster, stil.boden + (a % 4) * 160, 640 + (b % 3) * 160, 160, 160 * DECK * 1.35, px, unten - h, z + 0.5, h);
        else { g.fillStyle = stil.dunkel; g.fillRect(px, unten - h, z + 0.5, h); }
        const v = g.createLinearGradient(0, unten - h, 0, unten);
        v.addColorStop(0, `rgba(${stil.schatten},0)`);
        v.addColorStop(1, `rgba(${stil.schatten},0.5)`);
        g.fillStyle = v;
        g.fillRect(px, unten - h, z + 0.5, h);
      }
      // Oberseite
      const oy = Y(b - 0.5) - h;
      g.fillStyle = stil.deck;
      g.fillRect(px, oy, z + 0.6, z + (u ? 0.6 : 0));
      if (muster) { g.globalAlpha = 0.28; g.drawImage(muster, stil.boden + ((a * 3) % 4) * 160, 640 + (b % 4) * 160, 160, 160, px, oy, z + 0.6, z + (u ? 0.6 : 0)); g.globalAlpha = 1; }
      g.lineCap = "round";
      const kante = (x1, y1, x2, y2, farbe, breit) => { g.strokeStyle = farbe; g.lineWidth = breit; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
      const e = z * 0.045;
      if (!o) kante(px + (l ? 0 : e), oy + e, px + z - (r ? 0 : e), oy + e, stil.hell, z * 0.07);
      if (!l) kante(px + e, oy + e, px + e, oy + z - e, stil.hell, z * 0.05);
      if (!r) kante(px + z - e, oy + e, px + z - e, oy + z - e, stil.dunkel, z * 0.05);
      if (!u) kante(px, oy + z, px + z, oy + z, stil.hell, z * 0.05);
      g.strokeStyle = STRICH;
      g.lineWidth = Math.max(1.2, z * 0.025);
      g.beginPath();
      if (!o) { g.moveTo(px, oy); g.lineTo(px + z, oy); }
      if (!l) { g.moveTo(px, oy); g.lineTo(px, u ? oy + z : unten); }
      if (!r) { g.moveTo(px + z, oy); g.lineTo(px + z, u ? oy + z : unten); }
      if (!u) { g.moveTo(px, unten); g.lineTo(px + z, unten); }
      g.stroke();
    }
    function rueckwand(g, plaetze) {
      const z = V.z;
      const x0 = V.x;
      const y0 = V.y;
      const h = RUECK * z;
      const innen = X(0.5);
      const bb = (V.sp - 2) * z;
      for (let a = 0; a < V.sp - 2; a += 1) if (muster) g.drawImage(muster, stil.boden + (a % 4) * 160, 640 + 160, 160, 160 * RUECK, innen + a * z, y0, z + 0.6, h);
      const v = g.createLinearGradient(0, y0, 0, y0 + h);
      v.addColorStop(0, `rgba(${stil.schatten},0.45)`);
      v.addColorStop(0.6, `rgba(${stil.schatten},0.05)`);
      v.addColorStop(1, `rgba(${stil.schatten},0.5)`);
      g.fillStyle = v;
      g.fillRect(innen, y0, bb, h);
      // Rundherum die Mauerkrone
      g.fillStyle = stil.deck;
      const r = RAHMEN * z;
      const unten = Y(V.ze - 1.5);
      g.fillRect(x0, y0 - r * 0.55, V.b, r * 0.55);
      g.fillRect(x0, y0 - r * 0.55, r, V.h + r * 0.55);
      g.fillRect(x0 + V.b - r, y0 - r * 0.55, r, V.h + r * 0.55);
      g.fillRect(x0, unten, V.b, r);
      g.strokeStyle = stil.hell;
      g.lineWidth = z * 0.05;
      g.strokeRect(x0 + z * 0.03, y0 - r * 0.55 + z * 0.03, V.b - z * 0.06, V.h + r * 0.55 - z * 0.06);
      g.strokeStyle = STRICH;
      g.lineWidth = Math.max(1.5, z * 0.03);
      W.rund(g, x0, y0 - r * 0.55, V.b, V.h + r * 0.55, z * 0.12);
      g.stroke();
      g.strokeRect(innen, y0, bb, unten - y0);
      // Dazwischen Wimpel
      for (let a = 1; a < V.sp - 1; a += 1) {
        if (plaetze.includes(a) || wandV(a, 1) || (a + plan.etappe + saal) % 3 !== 2) continue;
        const px = X(a);
        const [f, t] = BUNT[(a + plan.etappe) % 8];
        g.strokeStyle = STRICH;
        g.lineWidth = z * 0.025;
        g.fillStyle = f;
        g.beginPath();
        g.moveTo(px - z * 0.2, y0 + z * 0.16); g.lineTo(px + z * 0.2, y0 + z * 0.16); g.lineTo(px + z * 0.2, y0 + z * 0.74); g.lineTo(px, y0 + z * 0.6); g.lineTo(px - z * 0.2, y0 + z * 0.74); g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.85)";
        g.save(); g.translate(px, y0 + z * 0.4); W.FORMEN.stern(g, z * 0.12); g.restore();
        g.fillStyle = t;
        W.rund(g, px - z * 0.27, y0 + z * 0.11, z * 0.54, z * 0.075, z * 0.03); g.fill(); g.stroke();
      }
      plaetze.forEach((a, i) => {
        const px = X(a);
        if (stock === 0) {
          // Ein Bogenfenster in die Nacht
          const b = z * 0.27;
          const oben = y0 + z * 0.13;
          const u = y0 + h - z * 0.2;
          const bogen = (q) => { g.beginPath(); g.moveTo(px - b - q, u + q); g.lineTo(px - b - q, oben + b); g.arc(px, oben + b, b + q, Math.PI, 0); g.lineTo(px + b + q, u + q); g.closePath(); };
          bogen(z * 0.07);
          g.fillStyle = stil.hell;
          g.fill();
          g.strokeStyle = STRICH;
          g.lineWidth = z * 0.025;
          g.stroke();
          bogen(0);
          const n = g.createLinearGradient(0, oben, 0, u);
          n.addColorStop(0, "#1b2462");
          n.addColorStop(1, "#5f7fd0");
          g.fillStyle = n;
          g.fill();
          g.fillStyle = "#fff6c8";
          if (i % 2 === 0) { g.beginPath(); g.arc(px + b * 0.25, oben + b * 0.95, b * 0.42, 0, 7); g.fill(); } else [[-0.4, 0.8, 1], [0.35, 1.2, 1.4], [0.1, 0.5, 0.9]].forEach(([q, t, gr]) => { g.beginPath(); g.arc(px + b * q, oben + b * t, z * 0.018 * gr, 0, 7); g.fill(); });
          g.strokeStyle = "#54518c";
          g.lineWidth = z * 0.035;
          g.beginPath();
          g.moveTo(px, oben);
          g.lineTo(px, u);
          g.moveTo(px - b, oben + b * 1.25);
          g.lineTo(px + b, oben + b * 1.25);
          g.stroke();
        } else {
          // Eine Fackel
          g.fillStyle = "#6a4027";
          g.strokeStyle = STRICH;
          g.lineWidth = z * 0.025;
          g.beginPath();
          g.moveTo(px - z * 0.07, y0 + h * 0.42);
          g.lineTo(px + z * 0.07, y0 + h * 0.42);
          g.lineTo(px + z * 0.035, y0 + h * 0.82);
          g.lineTo(px - z * 0.035, y0 + h * 0.82);
          g.closePath();
          g.fill();
          g.stroke();
          g.fillStyle = "#d8a23c";
          W.rund(g, px - z * 0.1, y0 + h * 0.38, z * 0.2, z * 0.09, z * 0.03);
          g.fill();
          g.stroke();
        }
      });
    }
    // --- Kleine Bausteine ------------------------------------------------------
    const schatten = (g, x, y, b, alpha = 0.32) => { g.fillStyle = `rgba(${stil.schatten},${alpha})`; g.beginPath(); g.ellipse(x, y, b, b * 0.42, 0, 0, 7); g.fill(); };
    function zeichen(g, n, x, y, gr, opt = {}) { mal(g, `z${n}`, x, y, gr, { mitte: true, ...opt }); }
    // Die Scheibe zum Drehen: Sie liegt flach, das Tier steht darauf.
    function scheibe(farbe, zn) {
      const r = V.z * 0.54;
      return gemalt(`scheibe${farbe}${zn}`, r * 2 + 6, r * 2 + 6, (g) => {
        g.translate(r + 3, r + 3);
        g.fillStyle = farbe[1];
        g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
        g.fillStyle = farbe[0];
        g.beginPath(); g.arc(0, 0, r * 0.9, 0, 7); g.fill();
        g.fillStyle = "#8a5a34";
        g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.fill();
        g.strokeStyle = "#643d20";
        g.lineWidth = r * 0.05;
        for (let i = -3; i <= 3; i += 1) { const q = i * r * 0.2; const l = Math.sqrt(Math.max(0, (r * 0.7) ** 2 - q * q)); g.beginPath(); g.moveTo(-l, q); g.lineTo(l, q); g.stroke(); }
        for (let i = 0; i < 6; i += 1) { g.save(); g.rotate((i * Math.PI) / 3); g.fillStyle = i ? "#fff3d2" : "#ffffff"; g.strokeStyle = STRICH; g.lineWidth = r * 0.04; g.beginPath(); g.arc(r * 0.8, 0, i ? r * 0.07 : r * 0.13, 0, 7); g.fill(); g.stroke(); g.restore(); }
        g.strokeStyle = STRICH;
        g.lineWidth = Math.max(1.5, r * 0.05);
        [r, r * 0.7].forEach((q) => { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); });
      });
    }
    function drehscheibe(g, x, y, farbe, zn, winkel, voll, offen) {
      const c = scheibe(farbe, zn);
      const r = V.z * 0.54 + 3;
      g.save();
      g.translate(x, y + V.z * 0.08);
      g.scale(1, 0.72);
      g.fillStyle = `rgba(${stil.schatten},0.4)`;
      g.beginPath(); g.arc(0, V.z * 0.1, r, 0, 7); g.fill();
      g.save();
      g.rotate(winkel);
      g.drawImage(c, -r, -r, r * 2, r * 2);
      g.restore();
      // Wie weit ist aufgezogen? Ab der Marke geht das Tor auf.
      g.lineCap = "round";
      g.lineWidth = V.z * 0.1;
      g.strokeStyle = "rgba(40,24,60,0.55)";
      g.beginPath(); g.arc(0, 0, r + V.z * 0.08, 0, Math.PI * 2); g.stroke();
      if (voll > 0.01) { g.strokeStyle = offen ? "#8cf07a" : "#ffd95a"; g.beginPath(); g.arc(0, 0, r + V.z * 0.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * klemm(voll, 0, 1)); g.stroke(); }
      g.restore();
    }
    function platteBild(zn, tief) {
      const z = V.z;
      return gemalt(`platte${zn}${tief}`, z * 1.04, z * 1.04, (g) => {
        const u = z * 0.05;
        const d = tief ? z * 0.02 : z * 0.1;
        g.lineWidth = Math.max(1.4, z * 0.028);
        g.strokeStyle = STRICH;
        g.fillStyle = "rgba(20,10,40,0.35)";
        W.rund(g, u, u + z * 0.08, z * 0.94, z * 0.86, z * 0.2); g.fill();
        g.fillStyle = BUNT[zn][1];
        W.rund(g, u + z * 0.03, u + z * 0.1 - d * 0.2, z * 0.88, z * 0.78, z * 0.18); g.fill(); g.stroke();
        g.fillStyle = tief ? "#fffbe2" : "#efe6d6";
        W.rund(g, u + z * 0.03, u + z * 0.12 - d, z * 0.88, z * 0.74, z * 0.18); g.fill(); g.stroke();
        g.strokeStyle = BUNT[zn][0];
        g.lineWidth = z * 0.075;
        W.rund(g, u + z * 0.105, u + z * 0.195 - d, z * 0.73, z * 0.59, z * 0.13); g.stroke();
      });
    }
    // Ein Tor: ein bunter Steinblock, der im Boden versinkt.
    function torblock(name, farbe, innen) {
      const z = V.z;
      return gemalt(`tor${name}`, z, z, (g) => {
        g.fillStyle = farbe[0];
        W.rund(g, 1, 1, z - 2, z - 2, z * 0.13); g.fill();
        g.fillStyle = "rgba(255,255,255,0.35)";
        W.rund(g, z * 0.06, z * 0.06, z * 0.88, z * 0.14, z * 0.07); g.fill();
        g.strokeStyle = farbe[1];
        g.lineWidth = z * 0.07;
        W.rund(g, z * 0.09, z * 0.09, z * 0.82, z * 0.82, z * 0.1); g.stroke();
        g.fillStyle = "#fff8e6";
        g.beginPath(); g.arc(z / 2, z / 2, z * 0.33, 0, 7); g.fill();
        g.strokeStyle = STRICH;
        g.lineWidth = Math.max(1.4, z * 0.03);
        g.stroke();
        W.rund(g, 1, 1, z - 2, z - 2, z * 0.13); g.stroke();
        innen(g, z / 2, z / 2);
      });
    }
    const teilIn = (name, gr) => (g, x, y) => { if (!teile) return; const [a, b, c, d] = TEILE[name]; const f = gr / Math.max(c, d); g.imageSmoothingQuality = "high"; g.drawImage(teile, a, b, c, d, x - (c * f) / 2, y - (d * f) / 2, c * f, d * f); };
    function block(g, bild, farbe, x, y, offen) {
      const z = V.z;
      const h = DECK * z * 1.15 * (1 - offen);
      const oben = y - z / 2 - h;
      if (offen > 0.92) { g.globalAlpha = 0.5; g.drawImage(bild, x - z * 0.42, y - z * 0.42, z * 0.84, z * 0.84); g.globalAlpha = 1; return; }
      if (h > 1) {
        g.fillStyle = farbe[1];
        W.rund(g, x - z / 2 + 1, y + z / 2 - h - z * 0.14, z - 2, h + z * 0.13, z * 0.1);
        g.fill();
        g.strokeStyle = STRICH;
        g.lineWidth = Math.max(1.4, z * 0.03);
        g.stroke();
      }
      g.drawImage(bild, x - z / 2, oben, z, z);
    }
    // Aus dem anderen Stockwerk: auf einer Glasscheibe im Boden.
    function glas(g, x, y, r, alpha = 0.5) {
      const c = gemalt("glas", 100, 100, (q) => {
        const v = q.createRadialGradient(50, 50, 8, 50, 50, 49);
        v.addColorStop(0, "rgba(205,250,255,0.55)");
        v.addColorStop(0.75, "rgba(150,215,255,0.3)");
        v.addColorStop(0.93, "rgba(235,255,255,0.75)");
        v.addColorStop(1, "rgba(235,255,255,0)");
        q.fillStyle = v;
        q.fillRect(0, 0, 100, 100);
      });
      const a = g.globalAlpha;
      g.globalAlpha = a * alpha;
      g.drawImage(c, x - r, y - r * 0.8, r * 2, r * 1.6);
      g.globalAlpha = a;
    }
    function schein(g, x, y, r, farbe, alpha) {
      const c = gemalt(`schein${farbe}`, 128, 128, (q) => { const v = q.createRadialGradient(64, 64, 2, 64, 64, 64); v.addColorStop(0, `rgba(${farbe},1)`); v.addColorStop(0.4, `rgba(${farbe},0.45)`); v.addColorStop(1, `rgba(${farbe},0)`); q.fillStyle = v; q.fillRect(0, 0, 128, 128); });
      const a = g.globalAlpha;
      g.globalAlpha = a * alpha;
      g.drawImage(c, x - r, y - r, r * 2, r * 2);
      g.globalAlpha = a;
    }
    function blase(g, x, y, r, male) {
      g.fillStyle = "#fffdf4";
      g.strokeStyle = STRICH;
      g.lineWidth = Math.max(1.5, r * 0.07);
      g.beginPath();
      g.arc(x, y, r, Math.PI * 0.62, Math.PI * 2.38);
      g.lineTo(x, y + r * 1.4);
      g.closePath();
      g.fill();
      g.stroke();
      male(x, y, r);
    }
    function gesicht(g, wer, x, y, r) {
      const l = plan.leute[wer];
      const f = W.figurJetzt(l.tier, l.farbe, 256);
      if (!f) return;
      g.save();
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.clip();
      g.drawImage(f, 40, 0, 176, 176, x - r, y - r, r * 2, r * 2);
      g.restore();
    }
    function handZeigen(g, x, y, gr = 1) { mal(g, "hand", x + V.z * 0.2 * gr, y + V.z * 0.78 * gr, V.z * 0.8 * gr); }
    function flamme(g, x, y, gr, n) {
      const f = Math.sin(zeit * 11 + n * 2.1) * 0.12 + Math.sin(zeit * 17 + n) * 0.07;
      [["#ff7a26", 1], ["#ffc53d", 0.66], ["#fff3b0", 0.34]].forEach(([farbe, q]) => {
        const h = gr * q * (1 + f);
        const b = gr * 0.36 * q;
        g.fillStyle = farbe;
        g.beginPath();
        g.moveTo(x - b, y - h * 0.18);
        g.quadraticCurveTo(x - b * 1.1, y - h * 0.55, x + b * f * 2.5, y - h);
        g.quadraticCurveTo(x + b * 1.15, y - h * 0.5, x + b, y - h * 0.18);
        g.quadraticCurveTo(x, y + h * 0.12, x - b, y - h * 0.18);
        g.fill();
      });
    }
    // --- Finger ----------------------------------------------------------------
    const kind = (p) => plan.leute[p].art === "kind";
    const jetztGeraete = (w) => [
      ...k.geraete.filter((q) => q.s === stock && q.art !== "platte"),
      ...(k.ereignis === "wasser" && w?.ev === 1 ? k.ventile[stock].map(([x, y], i) => ({ s: stock, x, y, art: "ventil", ventil: i })) : []),
    ];
    function abstand(m, f) { const t = tiere[m.p]; const [px, py] = ort(t.x, t.y); return Math.hypot(f.x - px, f.y - (py - V.z * 0.3)) / V.z; }
    function nimm(m, f, modus) {
      m.finger = f;
      m.modus = modus;
      f.m = m;
      m.los = 0;
      m.ruhe = zeit;
      m.winkel = null;
      if (!m.an) { m.an = true; const t = tiere[m.p]; m.pos = m.pos || [t.x, t.y]; }
      const [px, py] = ort(...m.pos);
      const nah = Math.hypot(f.x - px, f.y - py) < V.z * 1.2;
      f.dx = modus === "tier" && nah ? px - f.x : 0;
      f.dy = modus === "tier" && nah ? py - f.y : 0;
      if (modus === "tier") { W.klang("tipp", { hoehe: 1 + (m.p % 2) * 0.25, laut: 0.7 }); tiere[m.p].jubel = 0.3; }
      folgen(f);
    }
    function folgen(f) {
      const m = f.m;
      if (!m) return;
      if (m.modus === "licht") { m.licht = zurueck(f.x, f.y); m.lichtSchon = true; return; }
      m.ziel = zurueck(f.x + f.dx, f.y + f.dy);
      const g = m.geraet;
      if (!g || g.art === "laterne") return;
      // Im Kreis herum: Jeder Winkel zählt, links- oder rechtsherum.
      const [cx, cy] = ort(g.x, g.y);
      const r = Math.hypot(f.x - cx, f.y - cy) / V.z;
      if (r < 0.2) return;
      const a = Math.atan2(f.y - cy, f.x - cx);
      if (m.winkel !== null) {
        let d = a - m.winkel;
        d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
        if (Math.abs(d) < 2.6) { m.kurbel += Math.abs(d) / (Math.PI * 2); m.dreh += d; if (Math.abs(d) > 0.01) m.ruhe = zeit; }
      }
      m.winkel = a;
    }
    const finger = W.finger(wirt, {
      ab(f) {
        if (!V || !welt || fest) { if (fest) funken.streu({ x: f.x, y: f.y, zahl: 14, form: ["stern", "herz"] }); return; }
        const freie = [...meins.values()].filter((m) => !m.finger && kind(m.p)).map((m) => [abstand(m, f), m]).sort((a, b) => a[0] - b[0]);
        const [erst, zweit] = freie;
        const lampen = freie.filter(([, m]) => m.geraet?.art === "laterne").sort((a, b) => weit(a[1].licht || [0, 0], zurueck(f.x, f.y)) - weit(b[1].licht || [0, 0], zurueck(f.x, f.y)));
        if (erst && erst[0] < (erst[1].geraet?.art === "laterne" ? 0.8 : 1.15)) nimm(erst[1], f, "tier");
        else if (lampen.length) nimm(lampen[0][1], f, "licht");
        else if (erst && (!zweit || (erst[0] < 2.6 && zweit[0] > erst[0] + 1.2))) nimm(erst[1], f, "tier");
        else {
          // Daneben: Die eigenen Tiere melden sich – oder das Möbel lebt.
          const o = zurueck(f.x, f.y);
          const i = k.moebel.findIndex((q) => q.s === stock && weit([q.x, q.y], o) < 0.75);
          if (i >= 0) moebelTipp(i, f);
          else freie.forEach(([, m]) => { tiere[m.p].jubel = 0.6; });
          if (k.drache?.s === stock && weit(o, k.drache.ort) < 1.6) { stups("drache"); W.klang("runter", { laut: 0.5 }); }
        }
      },
      zieh: folgen,
      auf(f) { const m = f.m; if (!m) return; m.finger = null; m.los = zeit; m.winkel = null; f.m = null; },
    });
    const MOEBEL = ["tisch", "fass", "regal", "farn", "leuchter", "ritter"];
    const moebelArt = (i) => MOEBEL[(i * 5 + plan.etappe * 2 + stock * 3 + saal) % MOEBEL.length];
    function moebelTipp(i, f) {
      const art = moebelArt(i);
      stups(`moebel${i}`);
      ({ tisch: () => W.klang("glocke", { hoehe: 1.4, laut: 0.4 }), fass: () => W.klang("plumps", { laut: 0.6 }), regal: () => W.klang("klick"), farn: () => W.klang("wusch"), leuchter: () => W.klang("glitzer", { laut: 0.6 }), ritter: () => { W.klang("klick"); window.setTimeout(() => W.klang("klick", { hoehe: 1.4 }), 110); window.setTimeout(() => W.klang("kicher"), 260); } })[art]?.();
      funken.streu({ x: f.x, y: f.y, zahl: 7, farben: art === "farn" ? ["#7cc96a", "#b6e39a"] : ["#ffe9b0", "#ffffff"], tempo: 110, gross: 5, form: art === "farn" ? "tropfen" : "stern" });
    }

    // --- Die eigenen Tiere laufen ------------------------------------------------
    function laufen(w, dt) {
      const steht = w.ende || w.weiter > 0;
      for (const m of meins.values()) {
        const p = m.p;
        if (!kind(p)) continue;
        const h = w.hin[p];
        // Solange es niemand angefasst hat, steht es, wo Tablet a es weiss.
        if (!m.an) { const e = eigenWert(w, p); m.pos = [e[0], e[1]]; m.kurbel = e[2] || 0; m.n = h[0]; continue; }
        if (!m.pos || m.n !== h[0]) {
          const erst = !m.pos;
          m.n = h[0];
          m.pos = erst ? [...w.pos[p]] : [h[1], h[2]];
          if (erst) m.kurbel = w.k[p] || 0;
          m.geraet = null;
          m.licht = null;
          m.ziel = null;
          m.starr = zeit + (erst ? 0 : 0.75);
        }
        if (!steht && zeit > (m.starr || 0)) {
          const f = m.finger;
          if (f && m.modus === "tier" && !m.ziel) folgen(f);
          const g = m.geraet;
          if (g && (g.art !== "ventil" || w.ev === 1)) {
            m.pos = [misch(m.pos[0], g.x, Math.min(1, dt * 14)), misch(m.pos[1], g.y, Math.min(1, dt * 14))];
            if (f && m.modus === "tier" && weit(zurueck(f.x, f.y), [g.x, g.y]) > (g.art === "laterne" ? 0.95 : L.KURBEL_WEIT)) { m.geraet = null; m.licht = null; m.weg = g; f.dx = 0; f.dy = V.z * 0.1; m.ziel = zurueck(f.x, f.y); }
          } else {
            m.geraet = null;
            if (m.ziel && (f || zeit - m.los < 1.4)) m.pos = L.gehe(k, w, p, m.pos, m.ziel, dt);
            else m.ziel = null;
            // Eben weggezogen: Es rastet nicht gleich wieder ein – ausser der
            // Finger will zurück oder lässt los. Sonst stünde es tot darauf.
            if (m.weg && (!f || weit(m.pos, [m.weg.x, m.weg.y]) > 0.8 || (m.ziel && weit(m.ziel, [m.weg.x, m.weg.y]) < 0.45))) m.weg = null;
            const neu = m.ziel && jetztGeraete(w).find((q) => weit(m.pos, [q.x, q.y]) < 0.42 && weit(m.ziel, [q.x, q.y]) < 0.75 && !(m.weg && m.weg.x === q.x && m.weg.y === q.y) && !tiere.some((t, i) => i !== p && L.stockVon(i) === stock && weit([t.x, t.y], [q.x, q.y]) < 0.3));
            if (neu) {
              m.geraet = neu;
              m.seit = zeit;
              m.ruhe = zeit;
              m.winkel = null;
              W.klang("klick");
              if (neu.art === "laterne") { const r = Math.atan2(4 - neu.y, 7 - neu.x); m.licht = [neu.x + Math.cos(r) * 2.5, neu.y + Math.sin(r) * 2.5]; m.lichtSchon = false; if (f) { m.finger = null; f.m = null; } W.klang("glitzer"); }
            }
          }
          // Kristalle gehören einem sofort, nicht erst nach dem Umweg.
          k.kristalle.forEach((q, i) => { if (q.s === stock && !((w.kr | lokalKr) & (1 << i)) && weit(m.pos, [q.x, q.y]) < 0.6) { lokalKr |= 1 << i; kristallFund(q.x, q.y); } });
        }
        const r2 = (x) => Math.round(x * 100) / 100;
        const wert = [r2(m.pos[0]), r2(m.pos[1]), r2(m.kurbel), m.n];
        if (m.licht) wert.push(r2(klemm(m.licht[0], 0, L.BR - 1)), r2(klemm(m.licht[1], 0, L.HO - 1)));
        if (begonnen) ctx.setze(p, wert);
      }
    }
    const eigenWert = (w, p) => { const m = meins.get(p); if (m?.an) return [m.pos[0], m.pos[1], m.kurbel, m.n, ...(m.licht || [])]; const e = meins.has(p) ? ctx.eigen(p) : null; return Array.isArray(e) && e[3] === w.hin[p][0] ? e : [w.pos[p][0], w.pos[p][1], w.k[p], w.hin[p][0], ...((w.licht && w.licht[p]) || [])]; };
    function kristallFund(x, y) {
      const [px, py] = ort(x, y);
      funken.streu({ x: px, y: py - V.z * 0.3, zahl: 12, farben: ["#ff9ce6", "#8fe6ff", "#ffffff", "#ffe27a"], gross: V.z * 0.08, tempo: V.z * 2.4, schwer: V.z * 3 });
      wolken.push({ art: "flug", t: 0, dauer: 0.75, x: px, y: py - V.z * 0.4, zx: 0, zy: 0 });
      W.klang("nimm", { hoehe: 1 + Math.random() * 0.25 });
    }

    // Wo jedes Tier zu sehen ist: Sprünge werden zu Bögen, Schritte zum Hüpfen.
    function bewegen(w, dt) {
      for (let p = 0; p < 4; p += 1) {
        const t = tiere[p];
        const e = eigenWert(w, p);
        t.dreh = (meins.get(p)?.an ? meins.get(p).dreh : e[2] * Math.PI * 2) || 0;
        const neu = [e[0], e[1]];
        if (!t.da) { [t.x, t.y] = neu; t.da = true; t.hopp = null; }
        if (t.wer < 0) t.wer = w.wer[p];
        const d = weit([t.x, t.y], neu);
        if (!t.hopp && d > 1.25) t.hopp = { von: [t.x, t.y], t: 0 };
        if (t.hopp) {
          t.hopp.t += dt / 0.62;
          const f = Math.min(1, t.hopp.t);
          t.x = misch(t.hopp.von[0], neu[0], f);
          t.y = misch(t.hopp.von[1], neu[1], f);
          t.hoch = Math.sin(f * Math.PI) * 1.3;
          if (f >= 1) { t.hopp = null; t.hoch = 0; if (L.stockVon(p) === stock) { const [px, py] = ort(...neu); staub(px, py + V.z * 0.25, 5); W.klang("plumps", { laut: 0.4 }); } }
        } else {
          const vx = sicht(neu[0] - t.x, neu[1] - t.y)[0];
          if (Math.abs(vx) > 0.006) t.links = vx < 0;
          t.tempo = misch(t.tempo, d / Math.max(dt, 0.001), Math.min(1, dt * 12));
          t.schritt = d > 0.002 ? t.schritt + d * 5.2 : t.schritt + (Math.round(t.schritt / Math.PI) * Math.PI - t.schritt) * Math.min(1, dt * 14);
          t.hoch = Math.abs(Math.sin(t.schritt)) * 0.1;
          [t.x, t.y] = neu;
        }
        t.jubel = Math.max(0, t.jubel - dt);
        if (t.jubel > 0) t.hoch = Math.max(t.hoch, Math.abs(Math.sin(t.jubel * 11)) * 0.3);
        if (t.lift) { t.lift.t += dt / 0.95; if (t.lift.t >= 0.5) t.wer = w.wer[p]; if (t.lift.t >= 1) t.lift = null; } else t.wer = w.wer[p];
      }
    }
    function tierMalen(g, p, alpha = 1) {
      const t = tiere[p];
      const l = plan.leute[t.wer];
      const mein = L.stockVon(p) === stock;
      const [px, py0] = ort(t.x, t.y);
      const z = V.z;
      const py = py0 + z * 0.27;
      let h = z * (mein ? 1.32 : 1.12);
      let hub = t.hoch * z;
      let kipp = Math.sin(t.schritt) * 0.05;
      let quetsch = t.tempo < 0.4 ? Math.sin(zeit * 3.2 + p) * 0.015 : 0;
      if (t.hopp) kipp = (t.links ? -1 : 1) * t.hopp.t * Math.PI * 2;
      if (t.lift) {
        const f = t.lift.t;
        const weg = f < 0.5 ? f * 2 : (1 - f) * 2;
        // Wer oben steht, fährt hinunter; wer unten steht, hinauf.
        if (stock === 0) { h *= 1 - weg * 0.75; hub -= weg * z * 0.3; } else { hub += weg * z * 2.2; h *= 1 + weg * 0.5; }
        alpha *= 1 - weg * 0.85;
      }
      if (!mein) { const a = g.globalAlpha; g.globalAlpha = a * alpha; W.figurMalen(g, l.tier, l.farbe, px, py - hub, h, { spiegel: t.links, kipp }); g.globalAlpha = a; return; }
      const m = meins.get(p);
      const farbe = W.FARBEN[l.farbe]?.farbe || "#b9b4d8";
      schatten(g, px, py, z * 0.34 * (1 - Math.min(0.5, t.hoch * 0.4)));
      if (kind(p) && !welt.ende) {
        const puls = m?.finger ? 1.12 : 1 + Math.sin(zeit * 4 + p) * 0.04 + t.jubel * 0.4;
        g.strokeStyle = farbe;
        g.lineWidth = z * (m?.finger ? 0.085 : 0.06);
        g.beginPath();
        g.ellipse(px, py, z * 0.42 * puls, z * 0.2 * puls, 0, 0, 7);
        g.stroke();
      }
      const a = g.globalAlpha;
      g.globalAlpha = a * alpha;
      if (t.jubel > 0.1) quetsch = Math.sin(t.jubel * 22) * 0.05;
      const auf = m?.geraet?.art === "laterne" ? -z * 0.02 : 0;
      W.figurMalen(g, l.tier, l.farbe, px, py - hub + auf, h, { spiegel: t.links, kipp, quetsch });
      g.globalAlpha = a;
      // Wer einen Schlüssel trägt, hält ihn über dem Kopf.
      const d = (welt.ding || []).findIndex((q) => q[0] === 1 && q[1] === p);
      if (d >= 0) { schein(g, px, py - hub - h * 1.02, z * 0.7, "255,240,170", 0.6); mal(g, d ? "silber" : "gold", px, py - hub - h * 0.8 + Math.sin(zeit * 6) * z * 0.04, z * 0.62, { kipp: Math.sin(zeit * 9) * 0.08 }); }
    }
    const staub = (x, y, zahl = 6) => { for (let i = 0; i < zahl && wolken.length < 60; i += 1) wolken.push({ art: "staub", t: 0, dauer: 0.5 + Math.random() * 0.3, x: x + (Math.random() - 0.5) * V.z * 0.6, y: y + (Math.random() - 0.5) * V.z * 0.2, vx: (Math.random() - 0.5) * V.z * 1.4, r: V.z * (0.09 + Math.random() * 0.1), farbe: stock ? "226,190,160" : "205,212,240" }); };

    // --- Das Bild ----------------------------------------------------------------
    function bodenDinge(g, w) {
      const z = V.z;
      // Das goldene Ziel
      k.ziel[stock].forEach((o, i) => {
        const [x, y] = ort(...o);
        const drauf = tiere.some((t, p) => L.stockVon(p) === stock && weit([t.x, t.y], o) < 0.7);
        schein(g, x, y, z * (drauf ? 1.15 : 0.85 + Math.sin(zeit * 2.4 + i) * 0.06), "255,222,110", drauf ? 0.95 : 0.55);
        const c = gemalt("zielmatte", z * 1.1, z * 0.86, (q) => {
          q.translate(z * 0.55, z * 0.43);
          q.scale(1, 0.74);
          [["#a8650f", 0.5], ["#ffce45", 0.46], ["#fff0b5", 0.36], ["#ffce45", 0.31]].forEach(([f, r]) => { q.fillStyle = f; q.beginPath(); q.arc(0, 0, z * r, 0, 7); q.fill(); });
          q.strokeStyle = STRICH; q.lineWidth = z * 0.03; q.beginPath(); q.arc(0, 0, z * 0.5, 0, 7); q.stroke();
          q.fillStyle = "#fffdf0"; W.FORMEN.stern(q, z * 0.24);
        });
        g.drawImage(c, x - z * 0.55, y - z * 0.43 + z * 0.06, z * 1.1, z * 0.86);
      });
      k.schaechte.forEach(([a, b]) => { const [x, y] = ort(a, b); mal(g, "schacht", x, y + z * 0.04, z * 0.86, { mitte: true, kipp: wippt("schacht") * 0.05 }); });
      if (k.lift) {
        const [x, y] = ort(...k.lift);
        const beide = w.lift > 0;
        if (beide) schein(g, x, y, z * 1.3, "255,240,150", 0.9);
        mal(g, "lift", x, y + z * 0.62 + Math.sin(zeit * 2) * z * 0.03 + (beide ? Math.sin(zeit * 40) * z * 0.02 : 0), z * 1.42);
      }
      k.geraete.forEach((q, n) => {
        if (q.s !== stock) return;
        const [x, y] = ort(q.x, q.y);
        const drauf = tiere.findIndex((t, p) => L.stockVon(p) === stock && weit([t.x, t.y], [q.x, q.y]) < 0.5);
        if (q.art === "platte") {
          const c = platteBild(q.z, drauf >= 0);
          if (drauf >= 0) schein(g, x, y, z * (1.05 + Math.sin(zeit * 6) * 0.06), "255,250,200", 0.85);
          g.drawImage(c, x - z * 0.52, y - z * 0.52, z * 1.04, z * 1.04);
          zeichen(g, q.z, x, y - (drauf >= 0 ? 0 : z * 0.055), z * 0.46, { alpha: 1 });
        } else if (q.art === "laterne") {
          schatten(g, x, y + z * 0.2, z * 0.36);
          g.strokeStyle = "rgba(255,214,110,0.75)";
          g.lineWidth = z * 0.06;
          g.beginPath(); g.ellipse(x, y + z * 0.18, z * 0.44, z * 0.24, 0, 0, 7); g.stroke();
        }
      });
      if (k.ereignis === "wasser") {
        k.lecks[stock].forEach(([a, b]) => { const [x, y] = ort(a, b); const c = gemalt("rohr", z * 0.7, z * 0.5, (q) => { q.translate(z * 0.35, z * 0.25); q.scale(1, 0.66); [["#7c4a22", 0.33], ["#d79a4b", 0.29], ["#8a5526", 0.2], ["#33414f", 0.17]].forEach(([f, r]) => { q.fillStyle = f; q.beginPath(); q.arc(0, 0, z * r, 0, 7); q.fill(); }); q.strokeStyle = STRICH; q.lineWidth = z * 0.03; q.beginPath(); q.arc(0, 0, z * 0.33, 0, 7); q.stroke(); }); g.drawImage(c, x - z * 0.35, y - z * 0.25, z * 0.7, z * 0.5); });
      }
      k.bilder[stock].forEach(([a, b], i) => {
        const [x, y] = ort(a, b);
        const drauf = tiere.some((t, p) => L.stockVon(p) === stock && weit([t.x, t.y], [a, b]) < 0.52);
        const j = w.tanz ? w.tanz.findIndex((q, n) => (n < 2 ? 0 : 1) === stock && q === i) : -1;
        const gut = j >= 0 && w.gut & (1 << j) && drauf;
        const zn = plan.bilder[stock][i];
        if (gut) schein(g, x, y, z * 1.25, "150,255,140", 0.9);
        g.drawImage(platteBild(zn, drauf), x - z * 0.52, y - z * 0.52, z * 1.04, z * 1.04);
        zeichen(g, zn, x, y - (drauf ? 0 : z * 0.05), z * 0.56, { kipp: gut ? Math.sin(zeit * 9) * 0.15 : 0, alpha: w.ev === 1 || drauf ? 1 : 0.75 });
      });
      // Tore, die im Boden liegen
      k.tore.forEach((t, n) => { if (w.tur[n] > 0.92 && t.art !== "gespenst" && t.art !== "feuer") torMalen(g, w, t, n); });
    }
    // Kurbeln, Spieldosen, Ventile: Die Mauer daneben verdeckt sie nicht.
    function scheiben(liste, w) {
      const z = V.z;
      const wer = (a, b) => tiere.findIndex((t, p) => L.stockVon(p) === stock && weit([t.x, t.y], [a, b]) < 0.5);
      k.geraete.forEach((q, n) => {
        if (q.s !== stock || (q.art !== "kurbel" && q.art !== "spieldose")) return;
        const [x, y] = ort(q.x, q.y);
        const i = wer(q.x, q.y);
        liste.push([sicht(q.x, q.y)[1] - 0.48, (g) => {
          if (w.g[n] >= L.AUF) schein(g, x, y, z * 1.25, "190,255,170", 0.5);
          drehscheibe(g, x, y, q.art === "spieldose" ? ["#b06fd6", "#5d2f86"] : BUNT[q.z], q.art === "spieldose" ? 9 : q.z, i >= 0 ? tiere[i].dreh : n, w.g[n], w.g[n] >= L.AUF);
          if (q.art === "kurbel" && i < 0) zeichen(g, q.z, x, y + z * 0.06, z * 0.5);
        }]);
      });
      if (k.ereignis === "wasser") k.ventile[stock].forEach(([a, b], i) => {
        const [x, y] = ort(a, b);
        const leck = i + (stock ? 0 : 4);
        const j = wer(a, b);
        liste.push([sicht(a, b)[1] - 0.48, (g) => drehscheibe(g, x, y, ["#e2504c", "#8e1f28"], 8, j >= 0 ? tiere[j].dreh : i, w.leck[leck] && j >= 0 ? w.dreh[leck] : 0, false)]);
      });
    }
    function torFarbe(t) {
      if (t.art === "farbe") { const f = W.FARBEN[plan.leute[t.z].farbe]; return f ? [f.farbe, f.tief] : ["#b9b4d8", "#645f86"]; }
      if (t.art === "schloss") return t.z ? ["#c3cadb", "#6a7391"] : ["#f3c04a", "#94600f"];
      if (t.art === "ereignis") return k.ereignis === "wasser" ? ["#5fc0ea", "#246c96"] : ["#f3c04a", "#94600f"];
      return BUNT[t.z];
    }
    function torMalen(g, w, t, n, nur) {
      const z = V.z;
      const farbe = torFarbe(t);
      const bild = torblock(`${t.art}${t.z}${k.ereignis}${teile ? 1 : 0}${t.art === "farbe" && W.figurJetzt(plan.leute[t.z].tier, plan.leute[t.z].farbe, 256) ? "f" : ""}`, farbe, t.art === "farbe" ? (q, x, y) => gesicht(q, t.z, x, y, z * 0.32) : teilIn(t.art === "schloss" ? (t.z ? "silber" : "gold") : t.art === "ereignis" ? (k.ereignis === "wasser" ? "ente" : "z5") : `z${t.z}`, z * 0.5));
      t.felder.forEach((f, i) => {
        if (f.s !== stock || (nur && f !== nur)) return;
        const [x, y] = ort(f.x, f.y);
        const ruettel = w.tur[n] > 0.02 && w.tur[n] < 0.9 ? Math.sin(zeit * 45) * z * 0.012 : wippt(`tor${n}`) * z * 0.05;
        block(g, bild, farbe, x + ruettel, y, klemm(w.tur[n] * 1.15, 0, 1));
        // Braucht es mehrere Geräte zugleich, zeigen Lämpchen, wie viele schon da sind.
        if (t.beide && t.geraete.length > 1 && w.tur[n] < 0.8 && i === Math.floor((t.felder.filter((q) => q.s === stock).length - 1) / 2)) t.geraete.forEach((q, j) => { const an = w.g[q] >= L.AUF; g.fillStyle = an ? "#7dff6b" : "#4a3a5c"; g.strokeStyle = STRICH; g.lineWidth = 1.5; g.beginPath(); g.arc(x + (j - (t.geraete.length - 1) / 2) * z * 0.26, y + z * 0.38 - DECK * z * 1.1 * (1 - w.tur[n]), z * 0.085, 0, 7); g.fill(); g.stroke(); });
      });
    }
    function geistTor(g, w, t, n, nur) {
      const z = V.z;
      t.felder.forEach((f) => {
        if (f.s !== stock || (nur && f !== nur)) return;
        const [x, y] = ort(f.x, f.y);
        const o = w.tur[n];
        const scheu = o > 0.05;
        const hell = klemm(1 - o * 1.25, 0.1, 1);
        schatten(g, x, y + z * 0.32, z * 0.32 * hell, 0.28 * hell);
        mal(g, scheu ? "geistscheu" : "geist", x + (scheu ? Math.sin(zeit * 38) * z * 0.03 : 0), y + z * 0.36 + Math.sin(zeit * 2.6 + f.x) * z * 0.06 - o * z * 0.5, z * (1.22 - o * 0.45) * (1 + wippt(`tor${n}`) * 0.08), { alpha: hell, kipp: Math.sin(zeit * 1.7 + f.y) * 0.05 });
      });
    }
    function feuerTor(g, w, t, n, nur) {
      const z = V.z;
      t.felder.forEach((f, i) => {
        if (f.s !== stock || (nur && f !== nur)) return;
        const [x, y] = ort(f.x, f.y);
        const gr = klemm(1 - w.tur[n] * 1.7, 0, 1);
        g.fillStyle = "rgba(60,20,10,0.35)";
        g.beginPath(); g.ellipse(x, y + z * 0.2, z * 0.42, z * 0.2, 0, 0, 7); g.fill();
        if (gr < 0.05) return;
        schein(g, x, y, z * 1.2 * gr, "255,150,50", 0.6);
        flamme(g, x - z * 0.24, y + z * 0.3, z * 0.85 * gr, i * 3);
        flamme(g, x + z * 0.24, y + z * 0.3, z * 0.8 * gr, i * 3 + 1);
        flamme(g, x, y + z * 0.38, z * 1.1 * gr, i * 3 + 2);
      });
    }
    function drache(g, w, durch) {
      const d = k.drache;
      const z = V.z;
      const [x, y] = ort(d.ort[0], d.ort[1] + (V.hoch ? 0 : 0.5));
      const wach = (w.wach || 0) > 0.05 || w.wach < 0;
      const niest = zeit - (wackel.get("niesen") ?? -9) < 0.9;
      const gr = z * (V.hoch ? 1.85 : 2.15);
      const atem = Math.sin(zeit * 1.9) * 0.025;
      if (!durch) schatten(g, x, y + z * 0.75, z * 1.15);
      if (wach || niest) mal(g, "dracheniest", x + (w.wach > 0.05 ? Math.sin(zeit * 34) * z * 0.02 : 0), y + z * 0.95, gr * 1.12, { sy: niest ? 0.86 : 1 + klemm(w.wach || 0, 0, 1) * 0.07, sx: niest ? 1.12 : 1 });
      else {
        mal(g, "drache", x, y + z * 0.95, gr, { sy: 1 + atem, kipp: wippt("drache") * 0.03 });
        g.fillStyle = "#ffffff";
        g.strokeStyle = STRICH;
        g.font = `800 ${Math.round(z * 0.36)}px system-ui, sans-serif`;
        g.textAlign = "center";
        g.lineWidth = z * 0.05;
        for (let i = 0; i < 3; i += 1) { const f = (zeit * 0.5 + i / 3) % 1; const a = g.globalAlpha; g.globalAlpha = a * Math.sin(f * Math.PI); const px = x - z * (0.35 - f * 0.3); const py = y - z * (0.75 + f * 0.8); g.strokeText("z", px, py); g.fillText("z", px, py); g.globalAlpha = a; }
      }
    }
    // Was im anderen Stockwerk ist und man nur hier sieht.
    function drueben(g, w) {
      const z = V.z;
      const E = k.E;
      // Je näher eine Freundin kommt, desto aufgeregter: Jetzt rufen!
      const gefahr = (x, y, r) => { let n = 9; for (let p = 0; p < 4; p += 1) if (L.stockVon(p) !== stock) n = Math.min(n, weit([tiere[p].x, tiere[p].y], [x, y])); return klemm((r - n) / (r - 0.6), 0, 1); };
      const warnen = (x, y, e, r) => { if (e < 0.05) return; g.strokeStyle = `rgba(255,70,90,${e * (0.55 + Math.sin(zeit * 14) * 0.35)})`; g.lineWidth = z * 0.09; g.beginPath(); g.ellipse(x, y, r * (1 + e * 0.18), r * 0.8 * (1 + e * 0.18), 0, 0, 7); g.stroke(); };
      k.geister.forEach((q) => {
        if (q.s === stock) return;
        const o = L.geistOrt(q, w.t);
        const [x, y] = ort(o[0], o[1]);
        glas(g, x, y, z * 0.62, 0.9);
        const [vx, vy] = sicht(...(o[2] ? [o[2], 0] : [0, 0]));
        const e = gefahr(o[0], o[1], 2.6);
        warnen(x, y, e, z * 0.62);
        mal(g, "geist", x, y + z * 0.36 + Math.sin(zeit * 3 + q.weg[0][0]) * z * 0.05, z * (0.98 + e * 0.2), { alpha: 0.8, sx: vx < 0 || vy < 0 ? -1 : 1 });
      });
      k.fallen.forEach((q, i) => {
        if (q.s === stock || w.fall & (1 << i)) return;
        const [x, y] = ort(q.x, q.y);
        const e = gefahr(q.x, q.y, 1.9);
        glas(g, x, y, z * 0.52, 0.85);
        warnen(x, y, e, z * 0.52);
        mal(g, "kissen", x, y - Math.abs(Math.sin(zeit * 11)) * e * z * 0.12, z * (0.55 + e * 0.16), { mitte: true, alpha: 0.85, kipp: Math.sin(zeit * (e > 0.05 ? 17 : 2) + i) * (0.06 + e * 0.12) });
      });
      if (k.drache && k.drache.s !== stock) { const [x, y] = ort(...k.drache.ort); glas(g, x, y, z * 1.6, 0.8); const a = g.globalAlpha; g.globalAlpha = 0.62; drache(g, w, true); g.globalAlpha = a; }
      (w.ding || []).forEach((d, n) => { if (d[0] === 0 && d[1] !== stock) { const [x, y] = ort(d[2], d[3]); glas(g, x, y, z * 0.42, 0.6); mal(g, n ? "silber" : "gold", x, y, z * 0.55, { mitte: true, alpha: 0.5 }); } });
      for (let p = 0; p < 4; p += 1) {
        if (L.stockVon(p) === stock) continue;
        const [x, y] = ort(tiere[p].x, tiere[p].y);
        glas(g, x, y + z * 0.2, z * 0.5, E.durch ? 0.9 : 0.55);
        tierMalen(g, p, E.durch ? 0.72 : 0.42);
      }
      // Sitzt drüben nur Robi, kann er nicht rufen: Dann verrät er es so.
      if (robiDrueben) {
        const nah = (x, y, r) => tiere.some((t, p) => L.stockVon(p) === stock && weit([t.x, t.y], [x, y]) < r);
        k.fallen.forEach((q, i) => { if (q.s === stock && !(w.fall & (1 << i)) && nah(q.x, q.y, 2.3)) { const [x, y] = ort(q.x, q.y); mal(g, "kissen", x, y, z * 0.55, { mitte: true, alpha: 0.5 }); } });
        k.geister.forEach((q) => { if (q.s !== stock) return; const o = L.geistOrt(q, w.t); if (nah(o[0], o[1], 3.2)) { const [x, y] = ort(o[0], o[1]); mal(g, "geist", x, y + z * 0.4, z, { alpha: 0.45 }); } });
      }
    }
    function dingeMalen(liste, w) {
      const z = V.z;
      (w.ding || []).forEach((d, n) => {
        if (d[0] === 0 && d[1] === stock) {
          const [x, y] = ort(d[2], d[3]);
          const flink = d[5] ? 14 : 5;
          liste.push([sicht(d[2], d[3])[1], (g) => { schatten(g, x, y + z * 0.25, z * 0.24); schein(g, x, y, z * 0.75, "255,240,170", 0.55); mal(g, n ? "silber" : "gold", x, y - z * 0.12 + Math.sin(zeit * flink) * z * 0.07, z * 0.85, { mitte: true, kipp: Math.sin(zeit * flink * 0.7) * 0.16, sx: 1 + Math.sin(zeit * flink * 1.6) * 0.09 }); }]);
        } else if (d[0] === 2) {
          const [x, y] = ort(d[2], d[3]);
          const f = 1 - klemm(d[4] / 0.75, 0, 1);
          const an = d[1] === stock;
          if (!an && f > 0.5) return;
          liste.push([sicht(d[2], d[3])[1] + 0.3, (g) => {
            if (an && stock === 1) mal(g, n ? "silber" : "gold", x, y - (1 - f) * z * 3.2, z * 0.85, { mitte: true, kipp: f * 6 });
            else { const q = an ? f : 1 - f * 2; mal(g, n ? "silber" : "gold", x, y - (an ? f * z * 0.6 : 0), z * 0.85 * Math.max(0.05, q), { mitte: true, kipp: f * 6 }); }
          }]);
        }
      });
    }
    function lecken(liste, w) {
      const z = V.z;
      if (k.ereignis !== "wasser" || w.ev !== 1) return;
      k.lecks[stock].forEach(([a, b], i) => {
        const leck = i + stock * 4;
        if (!w.leck[leck]) return;
        const [x, y] = ort(a, b);
        liste.push([sicht(a, b)[1] + 0.2, (g) => {
          schein(g, x, y, z * 0.9, "150,220,255", 0.7);
          g.lineCap = "round";
          for (let j = 0; j < 6; j += 1) {
            const r = (j - 2.5) * 0.2;
            const f = (zeit * 1.9 + j * 0.17) % 1;
            g.strokeStyle = j % 2 ? "rgba(225,248,255,0.9)" : "rgba(110,200,245,0.9)";
            g.lineWidth = z * 0.07;
            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(x + r * z * 0.8, y - z * (1.15 + f * 0.12), x + r * z * 2.2, y - z * 0.1 + f * z * 0.12);
            g.stroke();
          }
        }]);
      });
    }
    // Zeichen in Sprechblasen liegen über allem: Die muss man rufen.
    function blasen(g, w) {
      const z = V.z;
      const rufen = (x, y, male, n = 0) => { const h = Math.sin(zeit * 5 + n) * z * 0.05; blase(g, x, y - z * 1.15 + h, z * 0.42, male); };
      if (k.ereignis === "wasser" && w.ev === 1) {
        k.lecks[stock].forEach(([a, b], i) => { if (!w.leck[i + stock * 4]) return; const [x, y] = ort(a, b); rufen(x, y, (px, py) => zeichen(g, plan.zeichen[i + stock * 4], px, py, z * 0.56), i); });
        k.ventile[stock].forEach(([a, b], i) => {
          const leck = i + (stock ? 0 : 4);
          const [x, y] = ort(a, b);
          const c = gemalt("schild", z * 0.6, z * 0.56, (q) => { q.fillStyle = "#fff6e0"; q.strokeStyle = STRICH; q.lineWidth = z * 0.035; W.rund(q, 2, 2, z * 0.6 - 4, z * 0.56 - 4, z * 0.12); q.fill(); q.stroke(); });
          const oy = y - z * 0.62;
          g.drawImage(c, x - z * 0.3 + z * 0.42, oy - z * 0.28, z * 0.6, z * 0.56);
          zeichen(g, plan.zeichen[leck], x + z * 0.42, oy, z * 0.42);
          if (robiDrueben && w.leck[leck]) rufen(x, y - z * 0.1, (px, py) => mal(g, "ente", px, py, z * 0.5, { mitte: true }), i);
        });
      }
      // Anklopfen: Drüben steht jemand vor einem Tor, das wir öffnen können.
      const schon = new Set();
      w.klopf.forEach((t, i) => {
        if (t < 0 || L.stockVon(i) === stock || !k.tore[t]) return;
        const T = k.tore[t];
        if (T.art === "gespenst") { const f = T.felder[0]; const [x, y] = ort(f.x, f.y); glas(g, x, y, z * 0.6, 0.9); mal(g, "geist", x, y + z * 0.36, z * 0.95, { alpha: 0.75 }); rufen(x, y, (px, py, r) => { gesicht(g, w.wer[i], px, py, r * 0.88); }, i); return; }
        T.geraete.forEach((n) => {
          const q = k.geraete[n];
          if (q.s !== stock || w.g[n] >= L.AUF || schon.has(n)) return;
          schon.add(n);
          const [x, y] = ort(q.x, q.y);
          rufen(x, y, (px, py, r) => gesicht(g, w.wer[i], px, py, r * 0.88), n);
        });
      });
      // Steht drüben jemand auf dem Lift, winkt er.
      if (k.lift && !w.lift) { const i = [0, 1, 2, 3].find((p) => L.stockVon(p) !== stock && weit([tiere[p].x, tiere[p].y], k.lift) < 0.5 && !(w.oben & (1 << p))); if (i !== undefined) { const [x, y] = ort(...k.lift); rufen(x, y - z * 0.2, (px, py, r) => gesicht(g, w.wer[i], px, py, r * 0.88)); } }
    }
    function dunkelheit(g, w) {
      const q = 0.25;
      if (!vor.dunkel) vor.dunkel = W.leinwand(s.b * q, s.h * q);
      const c = vor.dunkel;
      const h = c.getContext("2d");
      h.globalCompositeOperation = "source-over";
      h.clearRect(0, 0, c.width, c.height);
      h.fillStyle = "rgba(10,6,34,0.93)";
      h.fillRect(0, 0, c.width, c.height);
      h.globalCompositeOperation = "destination-out";
      const loch = (x, y, r, a = 1) => { const [px, py] = ort(x, y); const v = h.createRadialGradient(px * q, py * q, r * V.z * q * 0.35, px * q, py * q, r * V.z * q); v.addColorStop(0, `rgba(0,0,0,${a})`); v.addColorStop(1, "rgba(0,0,0,0)"); h.fillStyle = v; h.fillRect((px - r * V.z) * q, (py - r * V.z) * q, r * 2 * V.z * q, r * 2 * V.z * q); };
      tiere.forEach((t, p) => { if (L.stockVon(p) === stock) loch(t.x, t.y, 1.35, 0.92); });
      k.geraete.forEach((o) => { if (o.s === stock) loch(o.x, o.y, 0.95, 0.7); });
      k.ziel[stock].forEach((o) => loch(o[0], o[1], 0.9, 0.55));
      w.licht.forEach((l, p) => { if (l && L.stockVon(p) !== stock) loch(l[0], l[1], 1.95 + Math.sin(zeit * 3) * 0.04); });
      if (blitz() > 0) loch(7, 4, 20, blitz());
      g.imageSmoothingEnabled = true;
      g.drawImage(c, 0, 0, s.b, s.h);
      w.licht.forEach((l, p) => { if (l && L.stockVon(p) !== stock) { const [x, y] = ort(l[0], l[1]); schein(g, x, y, V.z * 2, "255,235,160", 0.32); } });
    }
    const blitz = () => (welt.weiter > 0 || welt.ende ? 1 : 0);
    function lampenGriff(g, w) {
      const z = V.z;
      for (const p of meine) {
        const e = eigenWert(w, p);
        if (e[4] === undefined) continue;
        const [x, y] = ort(e[0], e[1]);
        const [lx, ly] = ort(e[4], e[5]);
        const v = Math.atan2(ly - y, lx - x);
        const r = z * 1.5;
        const c = W.FARBEN[plan.leute[tiere[p].wer].farbe]?.farbe || "#ffe48a";
        g.fillStyle = `rgba(255,236,160,${0.2 * klemm(Math.hypot(lx - x, ly - y) / z - 1.2, 0, 1)})`;
        g.beginPath();
        g.moveTo(x, y - z * 0.5);
        g.lineTo(lx + Math.cos(v + Math.PI / 2) * r * 0.8, ly + Math.sin(v + Math.PI / 2) * r * 0.62);
        g.lineTo(lx + Math.cos(v - Math.PI / 2) * r * 0.8, ly + Math.sin(v - Math.PI / 2) * r * 0.62);
        g.fill();
        schein(g, lx, ly, r, "255,238,165", 0.6);
        g.strokeStyle = c;
        g.lineWidth = z * 0.06;
        g.setLineDash([z * 0.2, z * 0.14]);
        g.lineDashOffset = -zeit * z * 0.4;
        g.beginPath(); g.arc(lx, ly, z * 0.95, 0, 7); g.stroke();
        g.setLineDash([]);
      }
    }
    // Irgendwohin im selben Raum, zwei bis drei Schritte weit.
    function freiesFeld(raum, von) {
      let gut = null;
      for (let i = 0; i < L.BR * L.HO; i += 1) {
        const q = { x: i % L.BR, y: Math.floor(i / L.BR) };
        const d = Math.abs(weit([q.x, q.y], von) - 2.5);
        if (k.region[stock][i] === raum && raum >= 0 && (!gut || d < gut.d)) gut = { ...q, d };
      }
      return gut || { x: von[0], y: von[1] };
    }
    function hinweise(g, w) {
      const z = V.z;
      if (w.ende || w.weiter > 0 || !ctx.laeuft()) return;
      for (const m of meins.values()) {
        if (!kind(m.p)) continue;
        const t = tiere[m.p];
        const [x, y] = ort(t.x, t.y);
        if (!m.an && zeit > 1.6) {
          // Die Hand zeigt es vor: Tier anfassen und ziehen.
          if (!m.vorbild || m.vorbild.saal !== saal || weit(m.vorbild.von, [t.x, t.y]) > 0.6) {
            const r = k.region[stock][L.feld([t.x, t.y])];
            const wo = [...k.kristalle.filter((q, i) => q.s === stock && !(w.kr & (1 << i))), ...k.geraete.filter((q) => q.s === stock)].filter((q) => k.region[stock][q.y * L.BR + q.x] === r && weit([q.x, q.y], [t.x, t.y]) > 1.6).sort((a, b) => weit([a.x, a.y], [t.x, t.y]) - weit([b.x, b.y], [t.x, t.y]))[0] || freiesFeld(r, [t.x, t.y]);
            m.vorbild = { saal, x: wo.x, y: wo.y, von: [t.x, t.y] };
          }
          const [zx, zy] = ort(m.vorbild.x, m.vorbild.y);
          const f = ((zeit + (m.p % 2) * 0.9) % 2.4) / 2.4;
          const q = klemm((f - 0.18) / 0.55, 0, 1);
          const e = q * q * (3 - 2 * q);
          g.globalAlpha = f > 0.85 ? (1 - f) / 0.15 : Math.min(1, f * 8);
          g.strokeStyle = "rgba(255,255,255,0.85)";
          g.lineWidth = z * 0.07;
          g.setLineDash([z * 0.05, z * 0.16]);
          g.lineCap = "round";
          g.beginPath(); g.moveTo(x, y); g.lineTo(misch(x, zx, e), misch(y, zy, e)); g.stroke();
          g.setLineDash([]);
          handZeigen(g, misch(x, zx, e), misch(y, zy, e));
          g.globalAlpha = 1;
          continue;
        }
        const d = m.geraet;
        if (!d) continue;
        const [dx, dy] = ort(d.x, d.y);
        if (d.art === "laterne") {
          if (!m.lichtSchon && zeit - m.seit > 0.8) { const f = ((zeit - m.seit) % 2.2) / 2.2; const [lx, ly] = ort(...m.licht); handZeigen(g, lx + Math.sin(f * Math.PI * 2) * z * 1.1, ly); }
        } else {
          const n = k.geraete.indexOf(d);
          const satt = d.art === "ventil" ? !w.leck[d.ventil + (stock ? 0 : 4)] : w.g[n] > 0.75;
          if (!satt && zeit - Math.max(m.ruhe, m.seit) > 0.9) {
            const a = zeit * 4.4;
            g.strokeStyle = "rgba(255,255,255,0.8)";
            g.lineWidth = z * 0.06;
            g.beginPath(); g.arc(dx, dy, z * 0.85, a - 2.2, a - 0.2); g.stroke();
            handZeigen(g, dx + Math.cos(a) * z * 0.85, dy + Math.sin(a) * z * 0.85);
          }
        }
      }
      // Tut sich lange nichts, führt eine Spur zum nächsten Schritt.
      if (w.tip && L.stockVon(w.tip[0]) === stock) {
        const [p, tx, ty] = w.tip;
        const name = `${saal}|${p}|${tx}|${ty}`;
        if (spur.name !== name) {
          spur.name = name;
          spur.punkte = [];
          let o = [tiere[p].x, tiere[p].y];
          for (let i = 0; i < 160; i += 1) { const n = L.gehe(k, w, p, o, [tx, ty], 0.1, { weitWeg: true }); if (weit(n, o) < 0.02) break; o = n; spur.punkte.push(o); }
        }
        const c = W.FARBEN[plan.leute[tiere[p].wer].farbe]?.farbe || "#ffe27a";
        spur.punkte.forEach((o, i) => { const [x, y] = ort(...o); const f = (zeit * 1.6 - i * 0.09) % 1; const a = 0.35 + 0.65 * Math.max(0, 1 - ((f + 1) % 1) * 2.2); g.globalAlpha = a; g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(x, y + z * 0.15, z * 0.1, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y + z * 0.15, z * 0.065, 0, 7); g.fill(); });
        g.globalAlpha = 1;
        const [x, y] = ort(tx, ty);
        g.strokeStyle = "#fffbe0";
        g.lineWidth = z * 0.07;
        g.beginPath(); g.ellipse(x, y + z * 0.1, z * (0.45 + Math.sin(zeit * 5) * 0.07), z * 0.32, 0, 0, 7); g.stroke();
      }
    }
    const spur = { name: "", punkte: [] };

    // --- Oben im Bild: Kristalle, Kerze, welches Stockwerk ------------------------
    let kopfOrt = [0, 0];
    function kopf(g, w) {
      const eng = V.eng && V.x > 74;
      const hoehe = 44;
      const mx = eng ? V.x / 2 : s.b / 2;
      const y = eng ? 86 : Math.max(6, Math.min(12, V.y - 56));
      const schmal = !eng && s.b < 560;   // Handy hoch: Zwischen den Knöpfen ist wenig Platz
      const klein = eng || schmal;
      const mitte = (64 + s.b - 112) / 2;
      const teilX = schmal ? [0, mitte - 45, mitte + 45] : eng ? [mx, mx, mx] : [mx - 156, mx - 20, mx + 122];
      const teilY = eng ? [y + 28, y + 88, y + 142] : [y + 24, y + 24, y + 24];
      const pille = (x, yy, b) => { g.fillStyle = "rgba(44,26,66,0.78)"; W.rund(g, x - b / 2, yy - hoehe / 2, b, hoehe, 22); g.fill(); g.strokeStyle = "rgba(255,240,210,0.55)"; g.lineWidth = 2; g.stroke(); };
      // Das Schloss: Welches Stockwerk ist unseres, und der wievielte Saal?
      if (!schmal) {
        const [x, yy] = [teilX[0], teilY[0]];
        const c = gemalt(`haus${stock}`, 76, 60, (q) => {
          q.translate(38, 32);
          q.strokeStyle = STRICH;
          q.lineWidth = 2.5;
          q.fillStyle = "#e4577e";
          [[-20, 0], [20, 0]].forEach(([a]) => { q.beginPath(); q.moveTo(a - 9, -16); q.lineTo(a, -30); q.lineTo(a + 9, -16); q.closePath(); q.fill(); q.stroke(); });
          [[-16, 0], [4, 1]].forEach(([a, st]) => { q.fillStyle = st === stock ? "#ffe27a" : "#8d83ad"; q.fillRect(-28, a, 56, 20); q.strokeRect(-28, a, 56, 20); if (st === stock) { q.fillStyle = "#7a4b12"; [[-9, 0], [9, 0]].forEach(([b]) => { q.beginPath(); q.arc(b, a + 11, 5, 0, 7); q.fill(); }); } });
        });
        g.drawImage(c, x - 38, yy - 32, 76, 60);
        for (let i = 0; i < plan.saele; i += 1) { g.fillStyle = i < saal ? "#8cf07a" : i === saal ? "#ffd95a" : "rgba(255,255,255,0.4)"; g.strokeStyle = STRICH; g.lineWidth = 1.5; g.beginPath(); g.arc(x + (eng ? -8 + i * 16 : 48), yy + (eng ? 34 : -8 + i * 16), 5, 0, 7); g.fill(); g.stroke(); }
      }
      {
        const [x, yy] = [teilX[1], teilY[1]];
        pille(x, yy, klein ? 82 : 126);
        const wp = wippt("kopf", 0.4);
        kopfOrt = [x - (klein ? 24 : 40), yy];
        mal(g, "kristall", kopfOrt[0], yy, 34 * (1 + Math.abs(wp) * 0.35), { mitte: true });
        g.fillStyle = "#fff8e6";
        g.font = `800 ${klein ? 17 : 23}px system-ui, sans-serif`;
        g.textAlign = "left";
        g.textBaseline = "middle";
        g.fillText(`${w.kz}/${plan.kristalle}`, x - (klein ? 10 : 18), yy + 1);
        g.textBaseline = "alphabetic";
      }
      {
        // Solange die Kerze brennt, ist der dritte Stern noch da.
        const [x, yy] = [teilX[2], teilY[2]];
        const f = klemm(1 - w.t / (plan.zeit * 1000), 0, 1);
        pille(x, yy, klein ? 82 : 132);
        const l = klein ? 44 : 74;
        const x0 = x - (klein ? 32 : 52);
        g.fillStyle = "rgba(255,255,255,0.2)";
        W.rund(g, x0, yy - 8, l, 16, 6); g.fill();
        if (f > 0) { g.fillStyle = f < 0.2 && Math.sin(zeit * 8) > 0 ? "#ff9b7a" : "#fff1cf"; W.rund(g, x0, yy - 8, Math.max(8, l * f), 16, 6); g.fill(); flamme(g, x0 + Math.max(8, l * f) + 2, yy + 6, 26, 3); }
        g.save();
        g.translate(x + (klein ? 28 : 48), yy);
        g.fillStyle = f > 0 ? "#ffd23e" : "#8d83ad";
        g.strokeStyle = STRICH;
        g.lineWidth = 2;
        W.FORMEN.stern(g, 13);
        g.stroke();
        g.restore();
      }
    }
    // Der Zaubersaal: Diese zwei Bilder brauchen die anderen.
    function tafel(g, w) {
      if (k.ereignis !== "tanz" || w.ev !== 1 || !w.tanz) return;
      const andere = 1 - stock;
      const seitlich = V.eng && s.b - V.x - V.b > 92;   // am Handy: rechts neben dem Saal
      const gr = seitlich ? 66 : Math.min(V.z * (V.eng ? 0.78 : 0.94), 92);
      const b = seitlich ? gr * 1.2 : gr * 3.5;
      const h = seitlich ? gr * 3.6 : gr * 1.24;
      const x = seitlich ? V.x + V.b + (s.b - V.x - V.b) / 2 : s.b / 2;
      const y = seitlich ? Math.max(70, (s.h - h) / 2) : V.eng ? V.y + 2 : V.y - gr * 0.12;
      const eins = (st, px, py, q, dx, dy) => w.tanz.slice(st * 2, st * 2 + 2).forEach((i, j) => {
        const gut = w.gut & (1 << (st * 2 + j));
        if (gut) schein(g, px + j * dx, py + j * dy, q, "150,255,140", 0.9);
        zeichen(g, plan.bilder[st][i], px + j * dx, py + j * dy, q * 0.92, { kipp: gut ? 0 : Math.sin(zeit * 4 + j * 2) * 0.08 });
      });
      g.fillStyle = "#6b3f22"; g.strokeStyle = STRICH; g.lineWidth = 3;
      W.rund(g, x - b / 2, y, b, h, gr * 0.2); g.fill(); g.stroke();
      g.fillStyle = "#fff6dd";
      W.rund(g, x - b / 2 + gr * 0.1, y + gr * 0.1, b - gr * 0.2, h - gr * 0.2, gr * 0.14); g.fill(); g.stroke();
      // Der Pfeil sagt, für welches Stockwerk
      const px = seitlich ? x : x - b / 2 + gr * 0.55;
      const py = y + gr * 0.62 + Math.sin(zeit * 6) * gr * 0.05;
      const r = stock === 0 ? 1 : -1;
      const v = gr * 0.02 * r;
      g.fillStyle = "#e4577e";
      g.beginPath(); g.moveTo(px - gr * 0.28, py - v); g.lineTo(px - gr * 0.12, py - v); g.lineTo(px - gr * 0.12, py - v * 16); g.lineTo(px + gr * 0.12, py - v * 16); g.lineTo(px + gr * 0.12, py - v); g.lineTo(px + gr * 0.28, py - v); g.lineTo(px, py + v * 17); g.closePath(); g.fill(); g.stroke();
      if (seitlich) eins(andere, x, y + gr * 1.6, gr * 0.94, 0, gr * 1.15); else eins(andere, x - gr * 0.1, y + gr * 0.6, gr * 0.92, gr * 1.1, 0);
      if (robiDrueben) {
        const yy = Math.min(s.h - gr * 0.5 - 5, V.y + V.h + gr * 0.2);
        g.fillStyle = "#fffdf4"; W.rund(g, s.b / 2 - gr * 1.15, yy - gr * 0.5, gr * 2.3, gr, gr * 0.4); g.fill(); g.stroke();
        eins(stock, s.b / 2 - gr * 0.5, yy, gr * 0.8, gr, 0);
      }
      // Wie viele Runden noch?
      for (let i = 0; i < L.TANZ_RUNDEN; i += 1) { g.fillStyle = i < w.tn ? "#8cf07a" : "#d8c6a6"; g.lineWidth = 1.5; g.beginPath(); g.arc(x + (i - (L.TANZ_RUNDEN - 1) / 2) * (seitlich ? 12 : gr * 0.27), y + h - gr * 0.05, seitlich ? 4.5 : gr * 0.09, 0, 7); g.fill(); g.stroke(); }
    }
    function wasserMalen(g, w) {
      if (k.ereignis !== "wasser" || !(w.hoch > 0.01)) return;
      const z = V.z;
      if (!vor.wasser) {
        const d = Math.min(1, s.dpr);
        const c = W.leinwand(s.b * d, s.h * d);
        const q = c.getContext("2d");
        q.scale(d, d);
        q.fillStyle = "#3fa8e0";
        for (let b = 1; b < V.ze - 1; b += 1) for (let a = 1; a < V.sp - 1; a += 1) if (!wandV(a, b)) q.fillRect(X(a - 0.5), Y(b - 0.5), z + 0.5, z + 0.5);
        q.globalCompositeOperation = "source-atop";
        q.strokeStyle = "rgba(225,250,255,0.55)";
        q.lineWidth = z * 0.05;
        q.lineCap = "round";
        const r = K.zufall(9);
        for (let i = 0; i < 120; i += 1) { const x = r() * s.b; const y = r() * s.h; const b = z * (0.2 + r() * 0.35); q.beginPath(); q.moveTo(x - b, y); q.quadraticCurveTo(x - b / 2, y - z * 0.12, x, y); q.quadraticCurveTo(x + b / 2, y + z * 0.12, x + b, y); q.stroke(); }
        vor.wasser = c;
      }
      const o = klemm(w.hoch, 0, 1);
      g.globalAlpha = 0.18 + o * 0.6;
      g.drawImage(vor.wasser, Math.sin(zeit * 0.9) * 2, Math.cos(zeit * 1.1) * 2, s.b, s.h);
      g.globalAlpha = 1;
    }
    const ENTEN = [[3, 3], [7, 2], [11, 5], [7, 6]];
    function enten(liste, w) {
      if (k.ereignis !== "wasser" || !(w.hoch > 0.06)) return;
      ENTEN.forEach(([a, b], i) => {
        const x0 = a + Math.sin(zeit * 0.5 + i * 2) * 0.8;
        const y0 = b + Math.cos(zeit * 0.4 + i) * 0.35;
        if (k.wand[stock][L.feld([x0, y0])]) return;
        const [x, y] = ort(x0, y0);
        liste.push([sicht(x0, y0)[1], (g) => mal(g, "ente", x, y + V.z * 0.2 + Math.sin(zeit * 3 + i) * V.z * 0.04, V.z * 0.62, { kipp: Math.sin(zeit * 2.2 + i) * 0.12, sx: Math.cos(zeit * 0.5 + i * 2) > 0 ? -1 : 1, alpha: klemm(w.hoch * 6, 0, 1) })]);
      });
    }
    function wolkenMalen(g, dt) {
      for (let i = wolken.length - 1; i >= 0; i -= 1) {
        const q = wolken[i];
        q.t += dt / q.dauer;
        if (q.t >= 1) { if (q.art === "flug") stups("kopf"); wolken.splice(i, 1); continue; }
        const f = q.t;
        if (q.art === "staub") { g.fillStyle = `rgba(${q.farbe},${(1 - f) * 0.7})`; g.beginPath(); g.arc(q.x + q.vx * f * 0.5, q.y - f * V.z * 0.2, q.r * (1 + f), 0, 7); g.fill(); } else if (q.art === "ring") { g.strokeStyle = `rgba(${q.farbe},${1 - f})`; g.lineWidth = V.z * 0.12 * (1 - f) + 1; g.beginPath(); g.ellipse(q.x, q.y, V.z * (0.4 + f * q.r), V.z * (0.3 + f * q.r * 0.72), 0, 0, 7); g.stroke(); } else if (q.art === "zeichen") { const a = Math.sin(f * Math.PI); zeichen(g, q.n, q.x + Math.sin(f * 7 + q.x) * V.z * 0.12, q.y + q.r * f * V.z * 1.7, V.z * 0.36, { alpha: a }); } else if (q.art === "flug") { const e = f * f; const x = misch(q.x, kopfOrt[0], e); const y = misch(q.y, kopfOrt[1], e) - Math.sin(f * Math.PI) * V.z * 0.8; mal(g, "kristall", x, y, V.z * 0.5 * (1 - f * 0.35), { mitte: true, kipp: f * 5 }); } else if (q.art === "pups") { g.fillStyle = `rgba(${q.farbe},${(1 - f) * 0.75})`; g.beginPath(); g.arc(q.x + q.vx * f, q.y + q.vy * f, q.r * (0.5 + f * 1.3), 0, 7); g.fill(); } else if (q.art === "note") { g.fillStyle = q.farbe; g.globalAlpha = 1 - f; g.font = `800 ${Math.round(V.z * 0.42)}px system-ui, sans-serif`; g.textAlign = "center"; g.fillText(q.n % 2 ? "\u266A" : "\u266B", q.x + Math.sin(f * 6 + q.n) * V.z * 0.2, q.y - f * V.z * 1.3); g.globalAlpha = 1; } else if (q.art === "gross") { mal(g, q.bild, q.x, q.y + V.z * 0.6, V.z * (1 + f * 1.8), { alpha: 1 - f }); }
      }
    }
    function toene(w) {
      // Die Spieldose spielt, solange jemand dreht: jede Vierteldrehung ein Ton.
      k.geraete.forEach((q, n) => {
        if (q.art !== "spieldose" || q.s !== stock) return;
        const p = tiere.findIndex((t, i) => L.stockVon(i) === stock && weit([t.x, t.y], [q.x, q.y]) < 0.5);
        if (p < 0) return;
        const v = Math.floor(eigenWert(w, p)[2] * 3);
        if (drehZahl[n] !== undefined && v !== drehZahl[n]) { W.klang("glocke", { hoehe: (LIED[lied % LIED.length] * 2) / 1174, laut: 0.7 }); lied += 1; const [x, y] = ort(q.x, q.y); if (wolken.length < 60) wolken.push({ art: "note", t: 0, dauer: 1.3, x: x + (Math.random() - 0.5) * V.z, y: y - V.z * 0.9, n: lied, farbe: ["#ffd95a", "#ff9ce6", "#9be8ff"][lied % 3] }); }
        drehZahl[n] = v;
      });
      for (const m of meins.values()) {
        const q = m.geraet;
        if (!q || q.art === "spieldose" || q.art === "laterne") continue;
        const v = Math.floor(m.kurbel * 4);
        if (m.ton !== undefined && v !== m.ton) W.klang("klick", { hoehe: 0.8 + (q.ventil !== undefined ? welt.dreh[q.ventil + (stock ? 0 : 4)] : welt.g[k.geraete.indexOf(q)]) * 0.9, laut: 1.4 });
        m.ton = v;
      }
    }
    const drehZahl = [];

    // --- Das Fest ------------------------------------------------------------------
    function festMalen(g, dt) {
      fest.t += dt;
      const t = fest.t;
      const gr = Math.min(s.b, s.h);
      const cx = s.b / 2;
      const boden = s.h * 0.8;
      const fliegt = fest.gross && t > 3.3;
      g.fillStyle = `rgba(28,14,52,${Math.min(0.72, t * 1.4)})`;
      g.fillRect(0, 0, s.b, s.h);
      if (fliegt) { nachtflug(g, t - 3.3, gr); return; }
      // Strahlen hinter der Truhe
      if (t > 0.9) {
        const c = gemalt("strahlen", 400, 400, (q) => { q.translate(200, 200); for (let i = 0; i < 12; i += 1) { q.rotate(Math.PI / 6); const v = q.createLinearGradient(0, 0, 0, -200); v.addColorStop(0, "rgba(255,232,140,0.75)"); v.addColorStop(1, "rgba(255,232,140,0)"); q.fillStyle = v; q.beginPath(); q.moveTo(-8, 0); q.lineTo(8, 0); q.lineTo(34, -200); q.lineTo(-34, -200); q.fill(); } });
        const r = gr * 0.85 * Math.min(1, (t - 0.9) * 3);
        g.save(); g.translate(cx, boden - gr * 0.24); g.rotate(ruhig ? 0 : t * 0.35); g.drawImage(c, -r, -r, r * 2, r * 2); g.restore();
      }
      const fall = Math.min(1, t / 0.55);
      const y = misch(-gr * 0.2, boden, fall * fall);
      const plumps = t > 0.55 && t < 1 ? Math.sin((t - 0.55) * 24) * 0.12 * (1 - (t - 0.55) / 0.45) : 0;
      if (t > 0.55 && !fest.plumps) { fest.plumps = true; W.klang("plumps"); for (let i = 0; i < 12; i += 1) wolken.push({ art: "staub", t: 0, dauer: 0.7, x: cx + (Math.random() - 0.5) * gr * 0.5, y: boden, vx: (Math.random() - 0.5) * gr, r: gr * 0.03, farbe: "240,225,200" }); }
      const auf = t > 1;
      if (auf && !fest.auf) { fest.auf = true; W.klang("regenbogen"); }
      mal(g, auf ? "truheauf" : "truhe", cx, y, gr * (auf ? 0.46 : 0.38), { sy: 1 - plumps, sx: 1 + plumps });
      if (auf) {
        fest.rest = (fest.rest || 0) + dt;
        while (fest.rest > 0.07 && t < 9) { fest.rest -= 0.07; fest.regen.push({ x: cx + (Math.random() - 0.5) * gr * 0.16, y: boden - gr * 0.27, vx: (Math.random() - 0.5) * gr * 1.5, vy: -gr * (1.1 + Math.random() * 0.6), dreh: Math.random() * 6, n: Math.random() < 0.6 ? "kristall" : `z${Math.floor(Math.random() * 8)}` }); }
        fest.regen = fest.regen.filter((q) => { q.vy += gr * 2.1 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.dreh += dt * 4; if (q.y > s.h + 40) return false; mal(g, q.n, q.x, q.y, gr * 0.06, { mitte: true, kipp: q.dreh }); return true; });
      }
      // Alle vier tanzen um die Truhe
      [0, 2, 3, 1].forEach((p, i) => {
        const l = plan.leute[p];
        const x = cx + (i - 1.5) * Math.min(s.b * 0.235, gr * 0.42) + (i < 2 ? -1 : 1) * gr * 0.05;
        const an = klemm((t - 0.5 - i * 0.12) * 3, 0, 1);
        const h = Math.abs(Math.sin(t * 6 + i * 0.8)) * gr * 0.07;
        const yy = boden + gr * 0.1 + (1 - an) * s.h * 0.4;
        g.fillStyle = "rgba(0,0,0,0.3)";
        g.beginPath(); g.ellipse(x, yy, gr * 0.09, gr * 0.025, 0, 0, 7); g.fill();
        W.figurMalen(g, l.tier, l.farbe, x, yy - h, gr * 0.29, { spiegel: i > 1, kipp: Math.sin(t * 6 + i) * 0.1 });
      });
    }
    // Der allerletzte Schatz ist ein Teppich – und der fliegt.
    function nachtflug(g, t, gr) {
      if (!fest.klang) { fest.klang = true; W.klang("wusch"); W.klang("zauber"); ctx.sprich("schatz"); }
      const b = fest.karte;
      const ein = Math.min(1, t * 1.5);
      if (b) { if (!fest.hinten || fest.hinten.width !== Math.round(s.b * Math.min(1.5, s.dpr))) fest.hinten = W.fuellend(b, s.b, s.h, Math.min(1.5, s.dpr)); g.globalAlpha = ein; const q = 1.06 + Math.sin(t * 0.4) * 0.03; g.drawImage(fest.hinten, -s.b * (q - 1) / 2, -s.h * (q - 1) / 2, s.b * q, s.h * q); g.globalAlpha = 1; }
      // Wer uns erschreckt hat, feiert mit.
      const winkt = (name, x, y, h, n) => mal(g, name, x, y - Math.abs(Math.sin(t * 5 + n)) * h * 0.16, h, { kipp: Math.sin(t * 5 + n) * 0.12, alpha: ein });
      winkt("dracheniest", s.b * 0.2, s.h * 0.98, gr * 0.3, 0);
      winkt("geist", s.b * 0.8, s.h * 0.93, gr * 0.19, 1);
      winkt("geist", s.b * 0.9, s.h * 0.99, gr * 0.16, 2);
      winkt("ente", s.b * 0.44, s.h * 0.99, gr * 0.12, 3);
      winkt("ritter", s.b * 0.62, s.h * 0.99, gr * 0.22, 4);
      const f = t / 5.6;
      const br = Math.min(s.b * 0.62, gr * 0.86);
      const x = s.b / 2 + Math.sin(f * Math.PI * 3 - Math.PI / 2) * Math.min(s.b * 0.33, (s.b - br) / 2);
      const y = s.h * (0.44 + Math.sin(f * Math.PI * 5) * 0.12);
      const neig = Math.cos(f * Math.PI * 3 - Math.PI / 2) * 0.12;
      if (!ruhig || Math.random() < 0.3) funken.streu({ x: x - br * 0.5, y: y + br * 0.16, zahl: ruhig ? 1 : 2, farben: ["#ffe27a", "#ff9ce6", "#9be8ff", "#ffffff"], form: ["stern", "funke"], gross: gr * 0.014, tempo: gr * 0.15, schwer: gr * 0.2, dauer: 1.2, breit: br * 0.12 });
      g.save();
      g.translate(x, y);
      g.rotate(neig + Math.sin(t * 3) * 0.03);
      mal(g, "teppich", 0, br * 0.32, br * 0.62, { sy: 1 + Math.sin(t * 7) * 0.03 });
      [0, 2, 3, 1].forEach((p, i) => { const l = plan.leute[p]; W.figurMalen(g, l.tier, l.farbe, (i - 1.5) * br * 0.17, br * (0.17 - (i - 1.5) * 0.035) - Math.abs(Math.sin(t * 7 + i)) * br * 0.03, br * 0.27, { kipp: Math.sin(t * 5 + i) * 0.08 }); });
      g.restore();
      // Feuerwerk
      if (t > fest.knall) { fest.knall = t + 0.55; const fx = s.b * (0.12 + Math.random() * 0.76); const fy = s.h * (0.1 + Math.random() * 0.3); funken.streu({ x: fx, y: fy, zahl: 26, farben: [["#ffe27a", "#fff"], ["#ff9ce6", "#fff"], ["#9be8ff", "#fff"], ["#a6f59a", "#fff"]][Math.floor(Math.random() * 4)], form: ["funke", "stern"], gross: gr * 0.018, tempo: gr * 0.42, schwer: gr * 0.25, dauer: 1.1, hoch: 0.1 }); W.klang("plopp", { hoehe: 0.6 + Math.random() * 0.5 }); }
    }

    // --- Alles zusammen --------------------------------------------------------------
    function zeichne(w, dt) {
      if (s.b < 60 || s.h < 60) return;   // gerade nicht zu sehen
      zeit += dt;
      welt = w;
      // Nach dem Neuladen mitten im Saal: Was bis zum ersten Stand von Tablet a
      // zu sehen war, war erst der Eingang. Von dort zieht niemand sein Tier.
      if (!begonnen && ctx.laeuft()) {
        begonnen = true;
        if (w.t > 800) {
          tiere.forEach((t) => { t.da = false; });
          meins.forEach((m) => { if (m.finger) m.finger.m = null; Object.assign(m, { an: false, pos: null, finger: null, ziel: null, geraet: null, licht: null, winkel: null }); });
        }
      }
      if ((w.saal || 0) !== saal) {
        saal = w.saal || 0;
        k = L.karte(plan.etappe, saal);
        vor = null;
        lokalKr = 0;
        drehZahl.length = 0;
        tiere.forEach((t) => { t.da = false; t.lift = null; });
        wackel.clear();
        blende = { t: 0 };
      }
      // Der Teppich fliegt vor dem Schlossbild: Der Saal ist dann verdeckt.
      if (fest?.gross && fest.t > 4.2 && fest.karte) { const g = s.frisch(false); festMalen(g, dt); funken.male(g, dt); return; }
      if (!V) messen();
      if (!vor || vor.saal !== saal) vormalen();
      laufen(w, dt);
      bewegen(w, dt);
      toene(w);
      const g = s.frisch(false);
      g.drawImage(vor.boden, 0, 0, s.b, s.h);
      if (stock) vor.plaetze.forEach((a, i) => flamme(g, X(a), V.y + RUECK * V.z * 0.42, V.z * 0.42, i));
      bodenDinge(g, w);
      wasserMalen(g, w);
      drueben(g, w);
      // Von hinten nach vorn: Mauerstreifen, Dinge, Tiere
      const z = V.z;
      const liste = [];
      for (let b = 1; b < V.ze - 1; b += 1) if (vor.voll[b]) liste.push([b - 0.5, (q) => q.drawImage(vor.mauern, 0, b * vor.zeile + 2, vor.mauern.width, vor.zeile - 4, 0, Y(b - 0.5) - DECK * z, s.b, (vor.zeile - 4) / s.dpr)]);
      k.tore.forEach((t, n) => {
        t.felder.forEach((f) => {
          if (f.s !== stock) return;
          const vorn = sicht(f.x, f.y)[1];
          if (t.art === "gespenst") liste.push([vorn + 0.1, (q) => geistTor(q, w, t, n, f)]);
          else if (t.art === "feuer") liste.push([vorn + 0.1, (q) => feuerTor(q, w, t, n, f)]);
          else if (w.tur[n] <= 0.92) liste.push([vorn - 0.45, (q) => torMalen(q, w, t, n, f)]);
        });
      });
      k.kristalle.forEach((q, i) => {
        if (q.s !== stock || (w.kr | lokalKr) & (1 << i)) return;
        const [x, y] = ort(q.x, q.y);
        liste.push([sicht(q.x, q.y)[1], (h) => { const f = Math.sin(zeit * 2.6 + i * 1.3); schatten(h, x, y + z * 0.28, z * 0.17); schein(h, x, y - z * 0.05, z * 0.55, "255,190,245", 0.5 + f * 0.12); mal(h, "kristall", x, y + z * 0.24 - (f + 1) * z * 0.045, z * 0.66, { sx: 0.9 + Math.cos(zeit * 2 + i) * 0.1 }); }]);
      });
      k.moebel.forEach((q, i) => {
        if (q.s !== stock) return;
        const [x, y] = ort(q.x, q.y);
        const art = moebelArt(i);
        liste.push([sicht(q.x, q.y)[1], (h) => { schatten(h, x, y + z * 0.36, z * 0.42); mal(h, art, x, y + z * 0.46, z * (art === "tisch" ? 1.08 : art === "farn" ? 1.12 : art === "fass" ? 1.05 : 1.34), { kipp: wippt(`moebel${i}`) * 0.12 }); }]);
      });
      k.geraete.forEach((q) => {
        if (q.s !== stock || (q.art !== "spieldose" && q.art !== "laterne")) return;
        const [x, y] = ort(q.x, q.y);
        liste.push([sicht(q.x, q.y)[1] - 0.3, (h) => mal(h, q.art, x + (q.art === "spieldose" ? 0 : z * 0.3), y - z * (q.art === "spieldose" ? 0.12 : 0.02), z * (q.art === "spieldose" ? 0.72 : 1.05))]);
      });
      scheiben(liste, w);
      if (k.drache?.s === stock) liste.push([sicht(...k.drache.ort)[1] + 0.9, (q) => drache(q, w, false)]);
      dingeMalen(liste, w);
      lecken(liste, w);
      enten(liste, w);
      for (const p of meine) liste.push([sicht(tiere[p].x, tiere[p].y)[1] + (tiere[p].hopp ? 3 : 0) + p * 0.001, (q) => tierMalen(q, p)]);
      if (!meine.includes(stock * 2)) for (const p of [stock * 2, stock * 2 + 1]) liste.push([sicht(tiere[p].x, tiere[p].y)[1], (q) => tierMalen(q, p)]);
      liste.sort((a, b) => a[0] - b[0]);
      for (const e of liste) e[1](g);
      if (k.E.dunkel) {
        dunkelheit(g, w);
        // Durch den Boden sieht man auch im Dunkeln, wo die anderen sind.
        for (let p = 0; p < 4; p += 1) if (L.stockVon(p) !== stock) { const [x, y] = ort(tiere[p].x, tiere[p].y); glas(g, x, y + z * 0.2, z * 0.5, 0.75); tierMalen(g, p, 0.7); }
        lampenGriff(g, w);
      }
      wolkenMalen(g, dt);
      blasen(g, w);
      hinweise(g, w);
      if (schwapp > 0) welleMalen(g, dt);
      kopf(g, w);
      tafel(g, w);
      if (w.tn !== undefined && disko > 0) { disko -= dt; for (let i = 0; i < 6; i += 1) { const a = zeit * 2 + i; schein(g, s.b / 2 + Math.cos(a) * s.b * 0.35, s.h * 0.55 + Math.sin(a * 1.3) * s.h * 0.25, z * 1.7, ["255,120,190", "120,220,255", "255,220,110"][i % 3], 0.4 * Math.min(1, disko)); } }
      blenden(g, w, dt);
      if (fest) festMalen(g, dt);
      funken.male(g, dt);
    }
    let disko = 0;
    function welleMalen(g, dt) {
      schwapp -= dt;
      const f = 1 - schwapp / 1.1;
      const x = misch(-s.b * 0.6, s.b * 1.3, f);
      g.fillStyle = "rgba(90,185,235,0.75)";
      g.beginPath();
      g.moveTo(x - s.b * 0.5, s.h);
      for (let i = 0; i <= 12; i += 1) g.lineTo(x - s.b * 0.5 + (i / 12) * s.b * 0.8, s.h * (0.62 - Math.sin((i / 12) * Math.PI) * 0.5) + Math.sin(i * 2 + zeit * 9) * 12);
      g.lineTo(x + s.b * 0.4, s.h);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 7;
      g.stroke();
    }
    // Von Saal zu Saal: ein Kreis, der zugeht und wieder aufgeht.
    function blenden(g, w, dt) {
      blende.t += dt;
      let f = 1;
      if (w.weiter > 0 && w.weiter < 0.5) f = Math.max(0, w.weiter / 0.5 - 0.05);
      else if (blende.t < 0.6 && saal > 0) f = blende.t / 0.6;
      if (f >= 1) return;
      const r = Math.hypot(s.b, s.h) * 0.55 * f * f;
      g.fillStyle = "#1a1036";
      g.beginPath();
      g.rect(0, 0, s.b, s.h);
      g.arc(s.b / 2, s.h / 2, Math.max(0.1, r), 0, Math.PI * 2, true);
      g.fill();
    }

    function effekt(art, d, w) {
      if (!V) return;
      const z = V.z;
      const hier = (x, y) => ort(x, y);
      const ring = (x, y, farbe = "255,250,210", r = 1.2) => { const [px, py] = hier(x, y); if (wolken.length < 60) wolken.push({ art: "ring", t: 0, dauer: 0.6, x: px, y: py, farbe, r }); };
      const glitzern = (x, y, mehr = {}) => { const [px, py] = hier(x, y); funken.streu({ x: px, y: py - z * 0.3, zahl: 14, tempo: z * 2.6, schwer: z * 3, gross: z * 0.09, ...mehr }); };
      const tun = {
        kristall(st, x, y, i) { if (st === stock) { if (!meins.get(i)?.an) kristallFund(x, y); } else stups("kopf"); },
        platte(n) {
          const q = k.geraete[n];
          if (!q) return;
          if (q.s === stock) { ring(q.x, q.y); W.klang("richtig", { laut: 0.6 }); const [x, y] = hier(q.x, q.y); if (q.art !== "spieldose") for (let i = 0; i < 4; i += 1) if (wolken.length < 60) wolken.push({ art: "zeichen", t: -i * 0.12, dauer: 1.1, n: q.z, x: x + (i - 1.5) * z * 0.22, y, r: stock === 0 ? 1 : -1 }); }
        },
        auf(n) { const t = k.tore[n]; const f = t?.felder.filter((q) => q.s === stock) || []; if (!f.length) return; f.forEach((q) => { const [x, y] = hier(q.x, q.y); staub(x, y + z * 0.4, 4); ring(q.x, q.y, "255,255,255", 0.9); }); W.klang(t.art === "gespenst" ? "piep" : "tuer"); },
        zu(n) { const t = k.tore[n]; const f = t?.felder.find((q) => q.s === stock); if (f) { const [x, y] = hier(f.x, f.y); staub(x, y + z * 0.4, 3); W.klang(t.art === "gespenst" ? "kicher" : "plumps", { laut: 0.45 }); } },
        nimm(n, i, fl) { if (L.stockVon(i) === stock) { W.klang(fl ? "regenbogen" : "nimm"); glitzern(tiere[i].x, tiere[i].y); tiere[i].jubel = 0.6; } },
        wurf(n, st, x, y) { stups("schacht"); W.klang("wusch"); ring(x, y, "160,220,255"); },
        landet(n, st, x, y) { if (st === stock) { W.klang("plopp"); ring(x, y); } },
        schloss(n, st, x, y) { if (st === stock) { glitzern(x, y, { zahl: 24, form: ["stern", "funke"] }); } W.klang("fertig", { laut: 0.6 }); },
        lift(o, u) { const p = stock === 0 ? o : u; tiere[p].lift = { t: 0 }; tiere[p].wer = tiere[p].wer; W.klang("huepf"); W.klang("zauber", { laut: 0.5 }); glitzern(...k.lift, { zahl: 20 }); const m = meins.get(p); if (m) { m.starr = zeit + 0.9; m.ziel = null; } },
        pups(st, x, y, i) {
          pupsen();
          const [px, py] = hier(x, y);
          for (let j = 0; j < 12; j += 1) wolken.push({ art: "pups", t: 0, dauer: 0.8 + Math.random() * 0.5, x: px, y: py, vx: (Math.random() - 0.5) * z * 2.4, vy: -Math.random() * z * 1.6 + z * 0.3, r: z * (0.18 + Math.random() * 0.2), farbe: j % 2 ? "178,214,110" : "214,226,140" });
          if (st === stock) window.setTimeout(() => W.klang("kicher"), 480); else W.klang("kicher");
          tiere[i].jubel = 0;
        },
        buh(st, x, y) { const [px, py] = hier(x, y); wolken.push({ art: "gross", bild: "geist", t: 0, dauer: 0.7, x: px, y: py }); W.klang("huepf"); window.setTimeout(() => W.klang("kicher"), 300); },
        nies() {
          stups("niesen");
          W.klang("plumps");
          W.klang("wusch", { hoehe: 0.6 });
          const [x, y] = hier(...k.drache.ort);
          for (let j = 0; j < 14; j += 1) wolken.push({ art: "pups", t: 0, dauer: 0.7 + Math.random() * 0.4, x, y: y - z * 0.6, vx: (Math.random() - 0.5) * z * 6, vy: (Math.random() - 0.6) * z * 3, r: z * (0.14 + Math.random() * 0.2), farbe: ["255,150,60", "255,205,90", "230,230,240"][j % 3] });
          if (!gesagt.drache) { gesagt.drache = true; ctx.sprich("drache"); }
        },
        leck(i) { const st = i < 4 ? 0 : 1; if (st !== stock) return; const [a, b] = k.lecks[st][i % 4]; W.klang("platsch"); glitzern(a, b, { farben: ["#9fdcff", "#ffffff"], form: "tropfen" }); },
        dicht(i) { const st = i < 4 ? 0 : 1; const [a, b] = st === stock ? k.lecks[st][i % 4] : k.ventile[stock][i % 4]; W.klang("richtig"); glitzern(a, b, { form: ["stern", "blase"], farben: ["#9fdcff", "#ffffff", "#ffe27a"] }); },
        schwapp() { schwapp = ruhig ? 0 : 1.1; W.klang("platsch"); W.klang("wusch"); if (!gesagt.wasser) { gesagt.wasser = true; ctx.sprich("wasser"); } },
        stoepsel() { W.klang("regenbogen"); W.klang("runter"); for (let i = 0; i < 4; i += 1) glitzern(3 + i * 3, 4, { form: "blase", farben: ["#9fdcff", "#ffffff"], zahl: 10 }); },
        licht() { W.klang("zauber"); disko = 1.4; },
        tanz() { W.klang("glitzer"); disko = 1.1; tiere.forEach((t) => { t.jubel = 0.5; }); },
        tanzende() { W.klang("fertig"); disko = 2; tiere.forEach((t) => { t.jubel = 1; }); },
        da(bits) { [0, 1, 2, 3].forEach((p) => { if (bits & (1 << p)) { tiere[p].jubel = 0.7; if (L.stockVon(p) === stock) { ring(tiere[p].x, tiere[p].y, "255,225,110"); glitzern(tiere[p].x, tiere[p].y, { form: "stern", zahl: 8 }); W.klang("bereit", { hoehe: 1 + p * 0.1 }); } } }); if (!gesagt.ziel && plan.etappe < 3 && w.da !== 15) { gesagt.ziel = true; ctx.sprich("ziel", { hinten: true }); } },
        weiter() { W.klang("fertig"); tiere.forEach((t) => { t.jubel = 1.2; }); k.ziel[stock].forEach((o) => glitzern(o[0], o[1], { zahl: 22, form: ["stern", "herz"] })); },
        saal() { W.klang("los", { laut: 0.6 }); },
        schatz() { fest = { t: 0, gross: plan.etappe === L.etappen.length - 1, regen: [], knall: 0.4, karte: null }; if (fest.gross) W.bild("doppelschloss/karte", STAND).then((b) => { if (fest) fest.karte = b; }); W.klang("fertig"); finger.loslassen(); },
      };
      tun[art]?.(...d);
    }
    // Für scripts/check-doppelschloss.mjs: Wo ist was im Bild?
    if (window.__zweiTest) window.__schloss = { ort, tiere, meins, fest: () => fest, vorrat: () => blaettchen.size };
    return { zeichne, effekt, halt() { finger.halt(); s.halt(); blaettchen.clear(); } };
  }

  // Auf der Tafel «Bereit»: das Schloss im Schnitt, das Tier schon in seinem Stockwerk.
  function rolle(platz, plan) {
    const st = L.stockVon(platz);
    const c = W.leinwand(420, 300);
    c.className = "ds-haus";
    const malen = () => {
      const g = c.getContext("2d");
      g.clearRect(0, 0, 420, 300);
      g.lineWidth = 6;
      g.lineJoin = "round";
      g.strokeStyle = STRICH;
      [58, 362].forEach((x) => {
        g.fillStyle = "#b9b3d6"; g.fillRect(x - 34, 66, 68, 226); g.strokeRect(x - 34, 66, 68, 226);
        g.fillStyle = "#e4577e"; g.beginPath(); g.moveTo(x - 46, 68); g.lineTo(x, 6); g.lineTo(x + 46, 68); g.closePath(); g.fill(); g.stroke();
      });
      [0, 1].forEach((i) => {
        const y = 48 + i * 124;
        const an = i === st;
        const v = g.createLinearGradient(0, y, 0, y + 122);
        (i ? (an ? ["#ffcf8a", "#e08e4c"] : ["#a18f95", "#857379"]) : (an ? ["#7d97ea", "#b9c8ff"] : ["#8d8dab", "#a9a8c0"])).forEach((f, n) => v.addColorStop(n, f));
        g.fillStyle = v;
        g.fillRect(72, y, 276, 122);
        g.strokeRect(72, y, 276, 122);
        [112, 308].forEach((x) => {
          if (i) { g.fillStyle = an ? "#ff9b2e" : "#6f6067"; g.beginPath(); g.ellipse(x, y + 44, 10, 17, 0, 0, 7); g.fill(); g.fillStyle = an ? "#ffe27a" : "#8b7a80"; g.beginPath(); g.ellipse(x, y + 50, 5, 9, 0, 0, 7); g.fill(); g.fillStyle = STRICH; g.fillRect(x - 4, y + 60, 8, 22); } else { g.fillStyle = an ? "#2c3a86" : "#6a6a88"; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 17, y + 78); g.lineTo(x - 17, y + 42); g.arc(x, y + 42, 17, Math.PI, 0); g.lineTo(x + 17, y + 78); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 6; if (an) { g.fillStyle = "#fff3b8"; g.beginPath(); g.arc(x + 3, y + 44, 7, 0, 7); g.fill(); } }
        });
      });
      const l = plan?.leute?.[platz];
      if (l && W.figurMalen(g, l.tier, l.farbe, 210, 172 + st * 124, 128)) return;
      g.fillStyle = "#fffbe6";
      g.save(); g.translate(210, 112 + st * 124); W.FORMEN.stern(g, 36); g.stroke(); g.restore();
    };
    malen();
    W.tiereLaden().then(malen);
    return { knoten: c, text: st ? "Unten" : "Oben" };
  }

  window.LernappVier.starte({
    logik: L,
    stand: STAND,
    unter: "Zwei sind oben, zwei sind unten: Eure Platten öffnen die Tore der anderen. Der Schatz geht erst auf, wenn alle vier dort sind.",
    held: "doppelschloss/kachel",
    grund: "doppelschloss/karte",
    musik: {
      karte: "himmelszauber/musik-stall",
      runde: (e) => ["reitplatzferien/musik-hof", "einhorninsel/m-mutig", "einhorninsel/m-zucker", "einhorninsel/m-geheim", "reitplatzferien/musik-finster", "himmelszauber/musik-flug", "einhorninsel/m-ritt", "einhorninsel/m-leise", "reitplatzferien/musik-rennen", "reitplatzferien/musik-wunder"][e],
    },
    rolle,
    buehne,
  });
})();
