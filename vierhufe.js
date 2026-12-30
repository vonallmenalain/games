/*
 * vierhufe.js – Vier Hufe: Bild und Finger. Die Regeln: vierhufe-logik.js,
 * der Rahmen: vier.js.
 *
 * Das Pferd ist eine Gliederpuppe aus gemalten Teilen (bilder/vierhufe/
 * pferd.webp): Rumpf, Kopf, Schweif und vier Beine aus Schenkel und
 * Unterbein. Die Hufe sind dort, wo die Welt sie sagt; Knie und Körper
 * ergeben sich daraus. Alle Masse in «Zentimetern» der Logik, die Kamera
 * rechnet um.
 */
(() => {
  "use strict";
  const STAND = "?v=2";
  const L = window.LernappVierLogik;
  if (document.body?.dataset?.page !== "vierhufe" || !L || !window.LernappVier) return;
  const W = window.LernappVierWerk;
  const K = window.LernappVierKern;
  const { klemm, misch } = K;
  const PI = Math.PI;

  // ---------------------------------------------------------------------------
  // Die Blätter
  // ---------------------------------------------------------------------------
  const PFERD = { huf: [0, 0, 134, 68], rumpf: [138, 0, 470, 306], kopf: [0, 310, 420, 442], lacht: [424, 310, 389, 430], schweif: [0, 756, 180, 435], schenkel: [184, 756, 170, 302], unten: [358, 756, 134, 427] };
  const DINGE = {
    pfuetze: [0, 0, 300, 148], stein: [304, 0, 230, 138], katze: [538, 0, 190, 139], igel: [732, 0, 150, 117], kuerbis: [0, 152, 200, 184], kroete: [204, 152, 210, 139], schnecke: [418, 152, 200, 152], blume: [622, 152, 190, 150],
    stange: [0, 340, 250, 184], glocke: [254, 340, 170, 153], baum: [428, 340, 330, 332], busch: [762, 340, 240, 195], laterne: [0, 676, 120, 183], bogen: [124, 676, 440, 409], katzewach: [568, 676, 190, 189], pilze: [762, 676, 150, 133],
  };
  let blatt = null;       // { pferd, dinge }
  let bein = null;        // [Farbe][nah 0 | fern 1] → fertiges Unterbein
  let teil = null;        // Pferdeteile hell und dunkel (das ferne Bein liegt im Schatten)
  let blueten = null;     // Blüten in den vier Farben
  const ausschnitt = (b, [x, y, w, h], tief = 0) => {
    const c = W.leinwand(w, h);
    const g = c.getContext("2d");
    g.drawImage(b, x, y, w, h, 0, 0, w, h);
    if (tief) { g.globalCompositeOperation = "source-atop"; g.fillStyle = tief > 0.5 ? `rgba(24,22,66,${tief})` : `rgba(66,32,58,${tief})`; g.fillRect(0, 0, w, h); }
    return c;
  };
  // Ein Teil in einer Farbe: hell gemalt, mit der Farbe malgenommen.
  function gefaerbt(b, stelle, farbe, darueber = null) {
    const [x, y, w, h] = stelle;
    const c = W.leinwand(w, h);
    const g = c.getContext("2d");
    g.drawImage(b, x, y, w, h, 0, 0, w, h);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = farbe;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(b, x, y, w, h, 0, 0, w, h);
    g.globalCompositeOperation = "source-over";
    darueber?.(g);
    return c;
  }
  function stulpe(g, F) {
    // Die Stulpe am Unterbein: gestrickt, in der Farbe des Kindes.
    const oben = 118;
    const unten = 236;
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(16, oben); g.quadraticCurveTo(54, oben - 9, 92, oben); g.lineTo(87, unten); g.quadraticCurveTo(54, unten + 9, 21, unten); g.closePath();
    g.fillStyle = F.farbe;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "rgba(255,255,255,0.28)";
    for (let i = 0; i < 4; i += 1) g.fillRect(10, oben + 14 + i * 29, 90, 10);
    g.fillStyle = "rgba(60,20,60,0.18)";
    g.fillRect(70, oben - 10, 30, unten - oben + 20);
    g.restore();
    g.lineWidth = 6;
    g.strokeStyle = "#4b2140";
    g.stroke();
  }
  const geladen = Promise.all([W.bild("vierhufe/pferd", STAND), W.bild("vierhufe/dinge", STAND)]).then(([pferd, dinge]) => {
    if (!pferd || !dinge) return;
    teil = {};
    for (const n of ["rumpf", "kopf", "lacht", "schweif", "schenkel"]) teil[n] = [ausschnitt(pferd, PFERD[n]), n === "schenkel" ? ausschnitt(pferd, PFERD[n], 0.3) : null];
    const huefe = [...W.FARBEN.map((F) => gefaerbt(pferd, PFERD.huf, F.farbe)), ausschnitt(pferd, PFERD.huf)];
    bein = huefe.map((huf, i) => [0, 0.3].map((tief) => {
      const c = ausschnitt(pferd, PFERD.unten);
      const g = c.getContext("2d");
      g.drawImage(huf, 0, c.height - PFERD.huf[3]);
      if (W.FARBEN[i]) stulpe(g, W.FARBEN[i]);
      if (tief) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(66,32,58,0.2)"; g.fillRect(0, 0, c.width, c.height); }
      return c;
    }));
    const [bx, by, bw, bh] = DINGE.blume;
    blueten = W.FARBEN.map((F) => gefaerbt(dinge, DINGE.blume, mische(F.farbe, "#ffffff", 0.18), (g) => { g.save(); g.beginPath(); g.ellipse(94, 73, 34, 30, 0, 0, 7); g.clip(); g.drawImage(dinge, bx, by, bw, bh, 0, 0, bw, bh); g.restore(); }));
    blatt = { pferd, dinge, dunkel: null };
  });
  function mische(a, b, f) {
    const z = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const [x, y] = [z(a), z(b)];
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(",")})`;
  }
  // Ein Ding, unten in der Mitte verankert.
  let dinge = null;             // das Blatt, von dem gerade gemalt wird (nachts ein dunkles)
  function ding(g, name, x, y, breite, { kipp = 0, sx = 1, sy = 1, deck = 1, mitte = false } = {}) {
    const q = DINGE[name];
    const h = (breite * q[3]) / q[2];
    g.save();
    g.translate(x, y);
    if (kipp) g.rotate(kipp);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    if (deck < 1) g.globalAlpha *= deck;
    g.drawImage(dinge || blatt.dinge, q[0], q[1], q[2], q[3], -breite / 2, mitte ? -h / 2 : -h, breite, h);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Das Pferd
  // ---------------------------------------------------------------------------
  const OBEN = 50;            // Schenkel
  const UNTEN = 54;           // Unterbein mit Huf
  const HUEFTE = 95;          // so hoch sitzt die Hüfte, wenn es steht
  const SPUR = 17;            // die ferne Spur liegt so viel weiter hinten (im Bild: höher)
  const RUMPF = 0.4;          // Zentimeter je Bildpunkt
  /*
   * z: { x, y (Höhe der Körpermitte an den Hüften), kipp, hufe: [[x, y]] (y nach
   * oben), farben, nick, schweif, froh, reiter: [{ tier, farbe, hoch, kipp }],
   * grau? (Nummer des Beins, das allein farbig ist) }. g steht schon in
   * Zentimetern: x nach rechts, y nach unten, 0 der Boden.
   */
  function pferdMalen(g, z) {
    const cos = Math.cos(z.kipp);
    const sin = Math.sin(z.kipp);
    // Ein Punkt am Körper (x nach rechts, y nach oben) → im Bild
    const am = (x, y) => [z.x + x * cos + y * sin, -(z.y + y * cos - x * sin)];
    const beinMalen = (i) => {
      const fern = i % 2;
      const [hx, hy] = am(L.VERSATZ[i], fern ? 5 : 0);
      const fx = z.hufe[i][0];
      const fy = -z.hufe[i][1];
      const dx = fx - hx;
      const dy = fy - hy;
      const d = Math.hypot(dx, dy) || 1;
      const lang = Math.min(OBEN + UNTEN - 0.5, Math.max(14, d));
      // Reicht das Bein nicht, streckt es sich ein wenig: Der Huf bleibt, wo er ist.
      const zug = d > lang ? d / lang : 1;
      const a = klemm((OBEN * OBEN + lang * lang - UNTEN * UNTEN) / (2 * OBEN * lang), -1, 1);
      const beuge = Math.acos(a) * (i < 2 || z.sitzt ? 1 : -1);
      const zum = Math.atan2(dy, dx);
      const kx = hx + Math.cos(zum - beuge) * OBEN * zug;
      const ky = hy + Math.sin(zum - beuge) * OBEN * zug;
      const wo = Math.atan2(ky - hy, kx - hx) - PI / 2;
      const wu = Math.atan2(fy - ky, fx - kx) - PI / 2;
      const farbe = z.farben[i];
      g.save();
      g.translate(kx, ky);
      g.rotate(wu);
      g.scale(0.205, 0.1435 * zug);
      g.drawImage(bein[W.FARBEN[farbe] ? farbe : 4][fern], -56, -34);
      g.restore();
      g.save();
      g.translate(hx, hy);
      g.rotate(wo);
      g.scale(0.25, 0.235 * zug);
      g.drawImage(teil.schenkel[fern], -86, -46);
      g.restore();
    };
    // Schweif
    const [sx, sy] = am(-85, 34);
    g.save();
    g.translate(sx, sy);
    g.rotate(z.kipp + 0.3 + z.schweif);
    g.scale(0.3, 0.3);
    g.drawImage(teil.schweif[0], -146, -26);
    g.restore();
    beinMalen(3);
    beinMalen(1);
    // Wer reitet, sitzt hinter dem Rücken: Man sieht ihn vom Bauch an aufwärts.
    const reiter = (i) => {
      const r = z.reiter?.[i];
      if (!r) return;
      const [x, y] = am(r.x, 57 + r.hoch + (i % 2 ? 5 : 0));
      W.figurMalen(g, r.tier, r.farbe, x, y, r.gross || 66, { kipp: z.kipp + r.kipp, quetsch: r.quetsch || 0 });
    };
    reiter(3); reiter(1);
    const kopfMalen = () => {
      const [x, y] = am(66, 20);
      const k = z.froh ? "lacht" : "kopf";
      g.save();
      g.translate(x, y);
      g.rotate(z.kipp * 0.55 + z.nick);
      g.scale(0.37, 0.37);
      if (k === "kopf") g.drawImage(teil.kopf[0], -100, -372); else g.drawImage(teil.lacht[0], -102, -350);
      g.restore();
    };
    reiter(2); reiter(0);
    const [rx, ry] = am(0, 0);
    g.save();
    g.translate(rx, ry);
    g.rotate(z.kipp);
    g.scale(RUMPF, RUMPF);
    g.drawImage(teil.rumpf[0], -236, -216);
    g.restore();
    kopfMalen();
    beinMalen(2);
    beinMalen(0);
    return am;
  }
  // Ein stehendes Pferd, von dem nur ein Bein seine Farbe hat – die Aufgabe.
  function aufgabe(platz, plan) {
    const c = W.leinwand(400, 330);
    c.className = "vh-aufgabe";
    c.setAttribute("aria-hidden", "true");
    geladen.then(() => {
      if (!teil) return;
      const F = W.FARBEN[plan.leute[platz].farbe] || W.FARBEN[0];
      const g = c.getContext("2d");
      g.translate(176, 306);
      g.scale(1.2, 1.2);
      const hoch = platz % 2 ? 34 : 24;
      const hufe = L.VERSATZ.map((x, i) => [x + (i === platz ? 34 : 0), (i % 2 ? SPUR * 0.6 : 0) + (i === platz ? hoch : 0)]);
      const [x, y] = [hufe[platz][0] + 4, -hufe[platz][1] - 8];
      g.fillStyle = F.hell;
      g.beginPath(); g.arc(x, y, 33, 0, 7); g.fill();
      g.lineWidth = 5; g.strokeStyle = F.farbe; g.stroke();
      pferdMalen(g, { x: 0, y: HUEFTE, kipp: 0, hufe, farben: hufe.map((_, i) => (i === platz ? plan.leute[i].farbe : -1)), nick: 0, schweif: 0, froh: false });
    });
    return c;
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt: Himmel, Boden, Mauern – einmal je Grösse, danach nur noch kopiert
  // ---------------------------------------------------------------------------
  const HINTEN = 42;          // so weit hinten beginnt der Boden
  const KACHEL = 480;         // so lang ist ein Stück Boden, dann kommt es wieder
  const NACHTBLAU = "rgba(22,20,62,0.62)";
  function fernMalen(bild, hoehe, dpr, nacht) {
    const c = W.leinwand(((hoehe * bild.width) / bild.height) * dpr, hoehe * dpr);
    const g = c.getContext("2d");
    g.drawImage(bild, 0, 0, c.width, c.height);
    if (nacht) {
      g.fillStyle = NACHTBLAU;
      g.fillRect(0, 0, c.width, c.height);
      const rnd = K.zufall(7);
      for (let i = 0; i < 90; i += 1) { g.fillStyle = `rgba(255,250,220,${0.3 + rnd() * 0.7})`; g.beginPath(); g.arc(rnd() * c.width, rnd() * c.height * 0.42, (0.6 + rnd() * 1.4) * dpr, 0, 7); g.fill(); }
      const [mx, my, mr] = [c.width * 0.3, c.height * 0.2, c.height * 0.055];
      const s = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4);
      s.addColorStop(0, "rgba(255,246,205,0.55)"); s.addColorStop(1, "rgba(255,246,205,0)");
      g.fillStyle = s; g.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
      g.fillStyle = "#fff3c9"; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
      g.fillStyle = "rgba(226,204,150,0.5)"; [[-0.3, -0.2, 0.2], [0.25, 0.3, 0.14], [0.3, -0.35, 0.1]].forEach(([a, b, r]) => { g.beginPath(); g.arc(mx + a * mr, my + b * mr, r * mr, 0, 7); g.fill(); });
    }
    return c;
  }
  // Ein Stück Weg mit Gras – links und rechts passt es zusammen.
  function bodenMalen(S, hoehe, dpr, art) {
    const c = W.leinwand(KACHEL * S * dpr, hoehe * dpr);
    const g = c.getContext("2d");
    const s = S * dpr;
    const lang = c.width;
    const f = art === "wald" ? { a: "#7fae63", b: "#5d8f4d", weg: "#d9bf8c", weg2: "#c4a46d", halm: "#4c7d43", stein: "#b7a688" } : { a: "#b4d176", b: "#86b657", weg: "#f0d9a2", weg2: "#dfc084", halm: "#6fa246", stein: "#cdb891" };
    const v = g.createLinearGradient(0, 0, 0, c.height);
    v.addColorStop(0, f.a); v.addColorStop(1, f.b);
    g.fillStyle = v;
    g.fillRect(0, 0, c.width, c.height);
    const rnd = K.zufall(23);
    const welle = (x, k) => (Math.sin((x / lang) * PI * 2 * 3 + k) * 2.2 + Math.sin((x / lang) * PI * 2 * 7 + k * 3) * 1.1) * s;
    const band = (oben, unten, farbe) => {
      g.fillStyle = farbe;
      g.beginPath();
      for (let i = 0; i <= 160; i += 1) g.lineTo((lang * i) / 160, oben * s + welle((lang * i) / 160, 1));
      for (let i = 160; i >= 0; i -= 1) g.lineTo((lang * i) / 160, unten * s + welle((lang * i) / 160, 4));
      g.fill();
    };
    band(HINTEN - 29, HINTEN + 19, "rgba(70,50,40,0.2)");
    band(HINTEN - 28, HINTEN + 16, f.weg2);
    band(HINTEN - 26, HINTEN + 11, f.weg);
    for (let i = 0; i < 26; i += 1) { g.fillStyle = i % 3 ? "rgba(150,115,70,0.22)" : f.stein; g.beginPath(); g.ellipse(rnd() * lang, (HINTEN - 22 + rnd() * 30) * s, (1 + rnd() * 2.6) * s, (0.7 + rnd() * 1.1) * s, 0, 0, 7); g.fill(); }
    const halme = (n, von, bis, gross) => {
      g.lineCap = "round";
      for (let i = 0; i < n; i += 1) {
        const x = rnd() * (lang - 20 * s) + 10 * s;
        const y = (von + rnd() * (bis - von)) * s;
        g.strokeStyle = rnd() < 0.5 ? f.halm : f.b;
        g.lineWidth = Math.max(1, 0.9 * s);
        for (let k = -1; k <= 1; k += 1) { g.beginPath(); g.moveTo(x + k * 1.4 * s, y); g.quadraticCurveTo(x + k * 2 * s, y - gross * 0.6 * s, x + k * 3.4 * s, y - gross * s * (k ? 0.8 : 1.1)); g.stroke(); }
      }
    };
    halme(14, HINTEN - 34, HINTEN - 29, 5);
    halme(22, HINTEN + 20, HINTEN + 27, 8);
    halme(26, HINTEN + 34, Math.max(HINTEN + 40, hoehe / S), 11);
    const blumen = ["#ffffff", "#ffd65c", "#ff9cc4", "#b79cff"];
    for (let i = 0; i < 20; i += 1) {
      const x = rnd() * (lang - 16 * s) + 8 * s;
      const y = (i < 7 ? HINTEN - 38 + rnd() * 6 : HINTEN + 26 + rnd() * Math.max(10, hoehe / S - HINTEN - 30)) * s;
      const r = (1.1 + rnd() * 0.9) * s;
      g.fillStyle = blumen[Math.floor(rnd() * 4)];
      for (let k = 0; k < 5; k += 1) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * r, y + Math.sin(k * 1.257) * r, r * 0.72, 0, 7); g.fill(); }
      g.fillStyle = "#f2a93b"; g.beginPath(); g.arc(x, y, r * 0.55, 0, 7); g.fill();
    }
    return c;
  }
  // Eine Stufe der Turmtreppe: oben die Platte, vorne die Mauer.
  function stufeMalen(S, breite, dpr) {
    const tief = 420;
    const c = W.leinwand((breite + 4) * S * dpr, tief * S * dpr);
    const g = c.getContext("2d");
    g.scale(S * dpr, S * dpr);
    g.fillStyle = "#c9b9a6"; g.fillRect(0, HINTEN + 12, breite + 4, tief);
    const rnd = K.zufall(5);
    for (let r = 0; r < 18; r += 1) {
      for (let k = -1; k < 4; k += 1) {
        const w = breite / 3;
        const x = k * w + (r % 2 ? w / 2 : 0);
        g.fillStyle = ["#cbbca8", "#c0ae99", "#d3c5b2", "#bba892"][Math.floor(rnd() * 4)];
        W.rund(g, x + 1, HINTEN + 14 + r * 21, w - 2, 19, 4);
        g.fill();
        g.strokeStyle = "rgba(84,56,74,0.4)"; g.lineWidth = 1.2; g.stroke();
      }
    }
    g.fillStyle = "#e9dcc6"; g.beginPath(); g.moveTo(0, 10); g.lineTo(breite + 4, 10); g.lineTo(breite + 4, HINTEN + 12); g.lineTo(0, HINTEN + 12); g.fill();
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, 10, breite + 4, 4);
    g.fillStyle = "#a99681"; g.fillRect(0, HINTEN + 10, breite + 4, 6);
    g.fillStyle = "rgba(84,56,74,0.5)"; g.fillRect(0, 10, 1.6, HINTEN + 4);
    g.strokeStyle = "rgba(120,96,84,0.35)"; g.lineWidth = 1; [[22, 20, 34, 24], [58, 34, 74, 30], [40, 46, 52, 48]].forEach(([a, b, x, y]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); });
    return c;
  }
  // Ein weicher Bausch: Nebel, Staub, der Rand der Nacht.
  function bausch(gross, farbe, kern = 0.35) {
    const c = W.leinwand(gross, gross);
    const g = c.getContext("2d");
    const v = g.createRadialGradient(gross / 2, gross / 2, gross * 0.5 * kern, gross / 2, gross / 2, gross / 2);
    v.addColorStop(0, `rgba(${farbe},1)`); v.addColorStop(0.55, `rgba(${farbe},0.72)`); v.addColorStop(1, `rgba(${farbe},0)`);
    g.fillStyle = v;
    g.fillRect(0, 0, gross, gross);
    return c;
  }
  // Der Knopf jedes Kindes: ein Hufeisen in seiner Farbe.
  function eisenKnopf(r, dpr, F, gedrueckt) {
    const c = W.leinwand((r * 2 + 16) * dpr, (r * 2 + 22) * dpr);
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    g.translate(r + 8, r + 6);
    g.fillStyle = "rgba(30,14,50,0.3)"; g.beginPath(); g.arc(0, gedrueckt ? 6 : 10, r + 2, 0, 7); g.fill();
    g.fillStyle = F.tief; g.beginPath(); g.arc(0, gedrueckt ? 4 : 7, r, 0, 7); g.fill();
    const v = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    v.addColorStop(0, F.hell); v.addColorStop(0.45, F.farbe); v.addColorStop(1, F.farbe);
    g.fillStyle = v; g.beginPath(); g.arc(0, gedrueckt ? 3 : 0, r, 0, 7); g.fill();
    g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,0.92)"; g.stroke();
    g.translate(0, gedrueckt ? 3 : 0);
    g.strokeStyle = "#fffaf0"; g.lineWidth = r * 0.27; g.lineCap = "round";
    g.beginPath(); g.arc(0, -r * 0.06, r * 0.4, PI * 0.78, PI * 2.22); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.31, r * 0.2); g.lineTo(-r * 0.24, r * 0.46); g.moveTo(r * 0.31, r * 0.2); g.lineTo(r * 0.24, r * 0.46); g.stroke();
    g.fillStyle = F.tief; [[-0.38, 0.02], [-0.3, -0.28], [0, -0.46], [0.3, -0.28], [0.38, 0.02]].forEach(([x, y]) => { g.beginPath(); g.arc(x * r, y * r + 0.02 * r, r * 0.045, 0, 7); g.fill(); });
    return c;
  }

  // Ein Ton wie von einem Glockenspiel – für den Tanz.
  function ton(halb, { laut = 0.22, lang = 0.7, form = "triangle" } = {}) {
    const c = window.LernappKids?.audioKontext?.();
    const aus = window.LernappKids?.ausgang?.();
    if (!c || !aus) return;
    const f = 523.25 * 2 ** (halb / 12);
    try {
      [[1, 1], [2, 0.32], [4.02, 0.12]].forEach(([k, st]) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = k === 1 ? form : "sine";
        o.frequency.value = f * k;
        g.gain.setValueAtTime(0.0001, c.currentTime);
        g.gain.exponentialRampToValueAtTime(laut * st, c.currentTime + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + lang / Math.sqrt(k));
        o.connect(g).connect(aus);
        o.start();
        o.stop(c.currentTime + lang + 0.05);
      });
    } catch { /* ohne Ton */ }
  }
  const miau = () => { W.klang("piep", { hoehe: 0.55 }); window.setTimeout(() => W.klang("runter", { hoehe: 1.5 }), 120); };
  const wiehern = (laut = 0.5) => W.aufnahme("reitplatzferien/k-wieher", { laut });

  // ===========================================================================
  // Die Bühne: eine Runde
  // ===========================================================================
  function buehne(ctx) {
    const { wirt, plan, meine, ruhig } = ctx;
    const E = L.etappen[plan.etappe];
    const tanz = plan.tanz || null;
    const nacht = Boolean(E.nacht);
    const hinten = ctx.sitz === "b";
    const farbe = (p) => plan.leute[p].farbe;
    const F = (p) => W.FARBEN[farbe(p)] || W.FARBEN[0];
    const kind = (p) => meine.includes(p) && plan.leute[p].art === "kind";
    const selbst = (p) => kind(p) && !ctx.gastgeber;      // zeigt sein eigenes Bild, bevor die Welt antwortet
    const automat = () => Boolean(window.LernappVier.test?.automat);
    const bilder = {};
    let M = null;                    // Masse und Vorgemaltes für diese Grösse
    let jetztT = 0;
    const s = W.szene(wirt, { beiGroesse: () => { M = null; } });
    const funken = W.glitzer();      // in der Welt: x in Zentimetern mal Massstab
    const vorne = W.glitzer();       // auf dem Glas
    W.bild(`vierhufe/${E.bild === "nacht" ? "wald" : E.bild}`, STAND).then((b) => { bilder.fern = b; M = null; });
    geladen.then(() => { M = null; });

    // --- Was sich nur im Bild bewegt -------------------------------------------
    const eigen = {};                // die Hufe dieses Tablets (Logik: fuss)
    const druck = { 0: new Set(), 1: new Set() };
    const huf = L.VERSATZ.map((x) => ({ x, h: 0, luft: false }));
    const reiter = [0, 1, 2, 3].map(() => ({ h: 0, v: 0, k: 0 }));
    const koerper = { y: HUEFTE, kipp: 0, sitz: 0, nick: 0, schweif: 0, vs: 0, hopp: 0, dreh: 0 };
    const katzen = new Map();        // aufgeweckte Katzen: wann
    const rufe = [];                 // { art, t, x … }: kurze Bilder in der Welt
    const schritte = {};             // wie oft jede schon richtig aufgesetzt hat
    let links = 0;                   // linker Bildrand in der Welt
    let kamY = 0;
    let nebel = 0;
    let froh = 0;
    let regenbogen = null;
    let letzterSchlag = -1;
    const verpasst = new Set();
    const gespielt = new Map();

    const finger = W.finger(wirt, {
      ab: (f) => { druck[f.halb].add(f.id); tanzTippen(meine[f.halb]); },
      auf: (f) => { druck[f.halb].delete(f.id); },
    });
    const TASTEN = { KeyA: 0, KeyF: 0, KeyJ: 1, KeyL: 1, ArrowLeft: 0, ArrowRight: 1 };
    const taste = (e) => {
      const halb = TASTEN[e.code];
      if (halb === undefined || e.repeat) return;
      if (e.type === "keydown") { if (!druck[halb].size) tanzTippen(meine[halb]); druck[halb].add(e.code); } else druck[halb].delete(e.code);
    };
    window.addEventListener("keydown", taste);
    window.addEventListener("keyup", taste);
    const haelt = (p) => druck[meine.indexOf(p)].size > 0;
    let zuletztW = null;

    // --- Masse -------------------------------------------------------------------
    function messen() {
      const { b, h, dpr } = s;
      const quer = b > h * 1.08;
      const klein = h < 520;
      const m = { b, h, dpr, quer };
      m.oben = klein ? 54 : 78;
      m.r = klemm(Math.min(b, h) * (quer ? 0.088 : 0.1), 36, 78);
      if (tanz) {
        m.yG = quer ? h * 0.8 : h * 0.845;
        m.S = Math.min((m.yG - m.oben) / 285, (b - 2 * (m.r * 1.95 + 26)) / 296);
      } else {
        m.yG = quer ? h * (klein ? 0.76 : 0.735) : h * 0.68;
        m.S = Math.min((m.yG - m.oben) / 262, b / (quer ? 470 : 410));
      }
      m.S = Math.max(0.5, m.S);
      m.breit = b / m.S;
      m.pads = [0, 1].map((i) => ({ x: i ? b - m.r - 26 : m.r + 26, y: h - m.r - 22 }));
      if (!blatt || !bilder.fern) return m;
      m.knopf = meine.map((p) => [false, true].map((x) => eisenKnopf(m.r, dpr, F(p), x)));
      if (tanz) {
        // Das Zelt: Die Manege liegt unter dem Pferd.
        m.fern = W.fuellend(bilder.fern, b, h, dpr, { x: 0.5, y: quer ? 0.7 : 0.6 });
        return m;
      }
      const hoch = (m.yG - (HINTEN - 6) * m.S) / 0.785 + (plan.stufe.length ? h * 0.1 : 0);
      m.fernH = Math.max(hoch, 200);
      m.fern = fernMalen(bilder.fern, m.fernH, dpr, nacht);
      m.boden = bodenMalen(m.S, h - m.yG + (HINTEN + 4) * m.S + (plan.stufe.length ? 0 : 0), dpr, E.bild === "tag" ? "tag" : "wald");
      if (nacht) { const g = m.boden.getContext("2d"); g.fillStyle = "rgba(24,22,66,0.5)"; g.fillRect(0, 0, m.boden.width, m.boden.height); }
      if (plan.stufe.length) m.stufe = stufeMalen(m.S, 96, dpr);
      if (E.nebel) m.nebel = nebelStreif(m);
      if (nacht) { m.dunkel = dunkelMalen(m); blatt.dunkel ||= ausschnitt(blatt.dinge, [0, 0, blatt.dinge.width, 1012], 0.62); }
      m.schatten = bausch(64, "40,24,40", 0.1);
      return m;
    }
    // Ein Streifen Nebel, der links und rechts zusammenpasst.
    const STREIF = 520;
    function nebelStreif(m) {
      const c = W.leinwand(STREIF * m.S, 150 * m.S);
      const g = c.getContext("2d");
      const gross = 150 * m.S;
      const b = bausch(Math.round(gross), "236,243,240");
      for (let r = 0; r < 2; r += 1) for (let i = 0; i < 11; i += 1) for (const dx of [-1, 0, 1]) { const x = (i / 11 + dx) * STREIF * m.S + r * 24 * m.S; if (x > -gross && x < c.width + gross) g.drawImage(b, x - gross / 2, r * 38 * m.S + ((i * 7) % 5) * 2 * m.S, gross, gross * 0.7); }
      return c;
    }
    // Die Nacht als Tuch mit einem Loch: doppelt so breit wie das Bild, es
    // wandert mit dem Pferd.
    function dunkelMalen(m) {
      const f = 0.5;
      const c = W.leinwand(m.b * 2 * f, m.h * f);
      const g = c.getContext("2d");
      const tuch = g.createLinearGradient(0, (m.yG - 190 * m.S) * f, 0, (m.yG - 62 * m.S) * f);
      tuch.addColorStop(0, "rgba(14,12,44,0)"); tuch.addColorStop(1, "rgba(14,12,44,0.97)");
      g.fillStyle = tuch;
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "destination-out";
      const [x, y, r] = [m.b * f, m.yG * f, 128 * m.S * f];
      g.translate(x, y - 14 * m.S * f);
      g.scale(1, 0.86);
      const v = g.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
      v.addColorStop(0, "rgba(0,0,0,1)"); v.addColorStop(0.7, "rgba(0,0,0,0.85)"); v.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = v;
      g.fillRect(-r, -r, r * 2, r * 2);
      return c;
    }

    // --- Eigene Hufe -----------------------------------------------------------------
    function eigeneHufe(w, dt) {
      for (const p of meine) {
        if (!kind(p) || automat()) { delete eigen[p]; continue; }
        if (!eigen[p]) { eigen[p] = L.fussNeu(w, p); eigen[p].halt = false; }
        const f = eigen[p];
        if (!ctx.laeuft() || w.ende) continue;
        const halt = haelt(p);
        const was = L.fuss(plan, w, p, f, halt, Math.min(dt, 0.05));
        if (was === "hoch") { W.klang("huepf", { hoehe: 1.5 + p * 0.12, laut: 0.22 }); reiter[p].v = 105; }
        if (selbst(p) && !tanz && (was === "ab" || was === "blume" || was === "fehl")) trittZeigen(p, was === "fehl" ? f.fehl : f.x, was === "ab" ? null : f.o);
        if (tanz && was === "ab") stampf(p);
        if (!tanz && w.ru !== 1) { const k = L.kugelTrifft(plan, w, p, f); if (k >= 0 && f.kt !== k) { f.kt = k; ctx.ereignis(p, "treff", k); if (selbst(p)) boing(p, f.x); } }
        if (w.ru === 1 && halt && !f.wH) glockeTippen(w, p);
        f.wH = halt;
        ctx.setze(p, L.sFuss(f));
      }
    }
    function glockeTippen(w, p) {
      plan.glocken.forEach((o, i) => {
        if (o.p !== p || gespielt.has(i) || Math.abs(o.x - w.x) > 95) return;
        gespielt.set(i, jetztT);
        ctx.ereignis(p, "glocke", i);
        if (selbst(p)) glocke(p, i);
      });
    }

    // --- Was geschieht: Bild und Klang dazu ---------------------------------------------
    const inWelt = (x) => x * (M?.S || 1);
    const bodenY = (x) => (M ? M.yG - L.hoehe(plan, x) * M.S : 0);
    function trittZeigen(p, x, o) {
      const y = bodenY(x) - (p % 2 ? SPUR : 0) * (M?.S || 1);
      const px = inWelt(x);
      const g = (M?.S || 2);
      if (!o || o.a === "tr") {
        schritte[p] = (schritte[p] || 0) + 1;
        W.klang("huf", { hoehe: 0.9 + p * 0.09 });
        funken.streu({ x: px, y, zahl: 5, farben: ["rgba(224,200,150,0.9)", "rgba(200,170,120,0.8)"], form: "kreis", tempo: 45 * g * 0.5, gross: 3.2 * g * 0.5, schwer: 60, dauer: 0.4, hoch: 0.4 });
        if ((zuletztW?.tr || 0) > 0.5) funken.streu({ x: px, y, zahl: 7, farben: ["#fff3a8", "#ffd65c", F(p).hell], form: "stern", tempo: 90, gross: 5, dauer: 0.6 });
        return;
      }
      if (o.a === "bl") { schritte[p] = (schritte[p] || 0) + 1; W.klang("nimm", { hoehe: 1 + p * 0.12 }); return; }
      reiter[p].v = 150;
      if ("pf wa sw".includes(o.a)) {
        W.klang("platsch", { hoehe: 0.9 + p * 0.1 });
        funken.streu({ x: px, y, zahl: 22, farben: ["#8fc9ea", "#d8f1ff", "#5fa9d6"], form: "tropfen", tempo: 150 * g * 0.5, gross: 4 * g * 0.5, schwer: 420, dauer: 0.75, breit: 20, hoch: 1 });
      } else if (o.a === "ka") miau();
      else if (o.a === "ig") {
        W.klang("piep", { hoehe: 1.1 });
        funken.streu({ x: px, y: y - 16, zahl: 9, farben: ["#ffd65c", "#ffffff"], form: "stern", tempo: 130, gross: 6, dauer: 0.7 });
      } else W.klang("klick", { hoehe: 0.8, laut: 2 });
      rufe.push({ art: "fehl", o, t: jetztT, x });
    }
    function boing(p, x) {
      W.klang("boing");
      reiter.forEach((r) => { r.v = 170; });
      funken.streu({ x: inWelt(x), y: bodenY(x) - 20, zahl: 12, farben: ["#ffb347", "#fff3a8"], form: "stern", tempo: 160, gross: 7 });
    }
    function glocke(p, i) {
      const o = plan.glocken[i];
      W.klang("glocke", { hoehe: [1, 1.19, 1.335, 1.5][p] });
      gespielt.set(i, jetztT);
      funken.streu({ x: inWelt(o.x), y: bodenY(o.x) - 250 * (M?.S || 1), zahl: 16, farben: [F(p).farbe, F(p).hell, "#ffe27a"], form: ["stern", "funke"], tempo: 180, gross: 7 });
    }
    function stampf(p) {
      W.klang("huf", { hoehe: 0.8 + p * 0.1, laut: 0.7 });
      reiter[p].v = 90;
    }

    // --- Der Tanz: tippen --------------------------------------------------------------
    // Tablet b zeigt die Welt ein wenig später. Beim Tanz holt es das auf, sonst
    // klängen seine Töne neben dem Takt.
    const AUFHOLEN = ctx.gastgeber ? 0 : 0.18;
    const liedZeit = () => (zuletztW ? zuletztW.t / 1000 + AUFHOLEN : 0);
    const gespieltBis = [-1, -1, -1, -1];
    function tanzTippen(p) {
      if (!tanz || !kind(p) || !ctx.laeuft() || automat()) return;
      const i = L.note(plan, p, liedZeit(), Math.max(gespieltBis[p], zuletztW?.da?.[p]?.[1] ?? -1));
      if (i < 0) return;
      gespieltBis[p] = i;
      ctx.ereignis(p, "ton", i, 1);
      noteKlingt(p, i);
    }
    function noteKlingt(p, i) {
      if (gespielt.has(i)) return;
      gespielt.set(i, jetztT);
      const n = tanz.noten[i];
      ton(n.ton, { laut: n.a === undefined ? 0.24 : 0.16, lang: 0.35 + n.l });
      reiter[p].v = 140;
      if (!M) return;
      const h = meine.indexOf(p);
      if (h >= 0) vorne.streu({ x: M.pads[h].x, y: M.pads[h].y - M.r * 0.7, zahl: 14, farben: [F(p).farbe, F(p).hell, "#fff3a8"], form: ["stern", "herz"], tempo: 230, gross: 8 });
    }

    function effekt(art, d, w) {
      const S = M?.S || 1;
      if (art === "tritt") { if (!selbst(d[0]) || automat()) trittZeigen(d[0], d[1], d[2] ? plan.o[d[2] - 1] : null); }
      else if (art === "blume") {
        const o = plan.o[d[1]];
        const fb = F(o.p);
        W.klang("glitzer", { hoehe: 1 + o.p * 0.08 });
        froh = 1.6;
        funken.streu({ x: inWelt(o.x), y: bodenY(o.x) - 6, zahl: 26, farben: [fb.farbe, fb.hell, "#ffe27a", "#ffffff"], form: ["herz", "stern", "funke"], tempo: 210, gross: 8, dauer: 1.1, hoch: 1 });
      } else if (art === "plumps") {
        W.klang("plumps");
        froh = 1.5;
        window.setTimeout(() => wiehern(0.35), 160);
        reiter.forEach((r, i) => { r.v = 250 + i * 18; });
        rufe.push({ art: "sterne", t: jetztT });
        funken.streu({ x: inWelt(w.x - 60), y: M?.yG ?? 0, zahl: 20, farben: ["rgba(224,200,150,0.9)", "rgba(240,225,190,0.9)"], form: "kreis", tempo: 150, gross: 8, schwer: 80, dauer: 0.7, breit: 60 });
      } else if (art === "hopp") {
        W.klang("huepf");
        W.klang("regenbogen");
        window.setTimeout(() => W.klang("kicher"), 260);
        regenbogen = { t: jetztT, x: d[0] };
        froh = 1.4;
        reiter.forEach((r) => { r.v = 200; });
      } else if (art === "kugel") {
        if (sieht(d[0])) { W.klang("boing", { hoehe: 0.6 }); rufe.push({ art: "achtung", t: jetztT, dir: d[0] }); }
      } else if (art === "boing") { if (!selbst(d[0]) || automat()) boing(d[0], d[1]); }
      else if (art === "glocke") { if (!selbst(d[0]) || automat()) glocke(d[0], d[1]); }
      else if (art === "rutsch") { W.klang("wusch"); W.klang("kicher"); froh = 5; reiter.forEach((r) => { r.v = 160; }); } else if (art === "platschgross") {
        W.klang("platsch", { hoehe: 0.6, laut: 1.8 });
        W.klang("plumps");
        funken.streu({ x: inWelt(d[0]), y: M?.yG ?? 0, zahl: 60, farben: ["#8fc9ea", "#d8f1ff", "#5fa9d6"], form: "tropfen", tempo: 330, gross: 9, schwer: 520, dauer: 1.2, breit: 160 * S, hoch: 1.1 });
        reiter.forEach((r) => { r.v = 260; });
      } else if (art === "ton") { if (!kind(d[0]) || automat()) { reiter[d[0]].v = 140; if (meine.includes(d[0]) && ctx.gastgeber) noteKlingt(d[0], d[1]); } } else if (art === "alle") {
        W.klang(d[0] === 4 ? "fertig" : "zauber");
        reiter.forEach((r) => { r.v = 260; });
        koerper.hopp = 1;
        if (d[0] < 4 && !ruhig) koerper.dreh = 1;
        froh = 2;
        if (M) for (let i = 0; i < 4; i += 1) vorne.streu({ x: M.b * (0.2 + i * 0.2), y: M.h * 0.28, zahl: 22, farben: W.FARBEN.map((x) => x.farbe).concat("#ffe27a"), form: ["stern", "herz", "funke"], tempo: 300, gross: 9, dauer: 1.3 });
      } else if (art === "ziel") {
        froh = 9;
        W.klang("fertig");
        window.setTimeout(() => wiehern(0.4), 500);
        reiter.forEach((r, i) => { r.v = 240 + i * 25; });
      }
    }
    // Wer sieht eine Kugel kommen? Von hinten das hintere Tablet, von vorn das vordere.
    const sieht = (dir) => ctx.allein || (dir > 0) === hinten;

    // --- Zeichnen ------------------------------------------------------------------------
    function zeichne(w, dt, jetzt) {
      zuletztW = w;
      jetztT = jetzt / 1000;
      eigeneHufe(w, dt);
      const g = s.frisch();
      // Im allerersten Augenblick hat die Fläche noch keine Grösse.
      if (s.b < 200 || s.h < 200) return;
      if (!M || !M.fern) M = messen();
      if (!M.fern) return;
      for (let p = 0; p < 4; p += 1) {
        const f = eigen[p];
        const a = huf[p];
        const [, n, x, h] = w.f[p];
        if (f) { a.x = f.x; a.luft = f.n % 2 === 1; a.h += ((f.h || 0) - a.h) * Math.min(1, dt * (f.h > a.h ? 40 : 26)); if (f.pan > 0) a.x = f.x; } else {
          a.luft = n % 2 === 1;
          a.x += (x - a.x) * Math.min(1, dt * (Math.abs(x - a.x) > 160 ? 60 : 17));
          a.h += (h - a.h) * Math.min(1, dt * 20);
        }
        const r = reiter[p];
        r.v -= 760 * dt;
        r.h = klemm(r.h + r.v * dt, 0, 52);
        if (r.h === 52) r.v = Math.min(0, r.v);
        if (r.h === 0 && r.v < 0) r.v = Math.abs(r.v) > 130 ? -r.v * 0.3 : 0;
        r.k += (((a.luft ? 0.09 : 0) * (p % 2 ? 1 : -1)) - r.k) * Math.min(1, dt * 9);
      }
      froh = Math.max(0, froh - dt);
      koerperRechnen(w, dt, jetzt);
      if (tanz) tanzMalen(g, w, dt); else reiseMalen(g, w, dt);
      vorne.male(g, dt);
    }

    function koerperRechnen(w, dt, jetzt) {
      const bv = L.hoehe(plan, huf[0].x) * 0.5 + L.hoehe(plan, huf[1].x) * 0.5;
      const bh = L.hoehe(plan, huf[2].x) * 0.5 + L.hoehe(plan, huf[3].x) * 0.5;
      const reicht = (i, grund) => {
        const d = huf[i].x - (w.x + L.VERSATZ[i]);
        if (huf[i].luft) return HUEFTE + grund;
        return Math.min(HUEFTE + grund, L.hoehe(plan, huf[i].x) + Math.sqrt(Math.max(900, 104 * 104 - d * d)) + 9);
      };
      const hv = Math.min(reicht(0, bv), reicht(1, bv));
      const hh = Math.min(reicht(2, bh), reicht(3, bh));
      const sitzt = w.si > 0 && w.ru !== 1 && !tanz ? 1 : 0;
      koerper.sitz += (sitzt - koerper.sitz) * Math.min(1, dt * (sitzt ? 16 : 7));
      koerper.hopp = Math.max(0, koerper.hopp - dt * 1.4);
      koerper.dreh = Math.max(0, koerper.dreh - dt * 1.5);
      const sprung = w.ho > 0 ? Math.sin(Math.min(1, w.ho / L.HOPP) * PI) * 40 : koerper.hopp > 0 ? Math.sin(koerper.hopp * PI) * 34 : 0;
      const wackel = ruhig ? 0 : Math.sin(jetzt / 45) * 0.02;
      let zielK = Math.atan2(hh - hv, 120) - w.wv * 0.32 + w.wh * 0.26 + (w.wv + w.wh > 0.35 ? wackel : 0);
      let zielY = (hv + hh) / 2 + sprung + w.wv * 10 + w.wh * 6;
      if (w.ru === 1) { zielK = Math.atan2(L.hoehe(plan, w.x - 40) - L.hoehe(plan, w.x + 40), 80) - 0.24; zielY = L.hoehe(plan, w.x) + 66; }
      zielK = misch(zielK, -0.44, koerper.sitz);
      zielY = misch(zielY, (bv + bh) / 2 + 60, koerper.sitz);
      if (tanz) {
        const v = verbeugung(w);
        const s_ = (w.t / 1000 / tanz.schlag) * PI;
        zielK += v * 0.36 + (1 - v) * Math.sin(s_ / 2) * 0.045;
        zielY += (1 - v) * (Math.abs(Math.sin(s_)) * 9 - 6) - v * 16;
      }
      const zug = Math.min(1, dt * 13);
      koerper.kipp += (zielK - koerper.kipp) * zug;
      koerper.y += (zielY - koerper.y) * zug;
      koerper.nick += ((huf[0].luft ? -0.07 : 0) + (huf[1].luft ? 0.05 : 0) + koerper.sitz * 0.16 + (froh > 0 && !ruhig ? Math.sin(jetzt / 130) * 0.07 : 0) - koerper.nick) * Math.min(1, dt * 7);
      koerper.vs += ((-(w.v || 0) * 0.0016 + Math.sin(jetzt / 520) * 0.09 + (froh > 0 ? Math.sin(jetzt / 90) * 0.2 : 0) - koerper.schweif) * 46 - koerper.vs * 6) * dt;
      koerper.schweif = klemm(koerper.schweif + koerper.vs * dt, -0.7, 0.7);
    }
    const verbeugung = (w) => { const n = tanz.noten.find((x) => x.a === 4); return klemm((w.t / 1000 - n.t - 0.5) / 0.7, 0, 1) * (w.ak?.[4] === 15 ? 1 : 0.35); };

    function pferdHier(g, w, x) {
      // Im Sitzen streckt es die Hinterbeine nach vorn, die Vorderhufe zappeln.
      const zappel = (i) => (ruhig ? 0 : Math.sin(jetztT * 17 + i * 2) * 7);
      const hufe = huf.map((a, i) => {
        const y = L.hoehe(plan, a.x) + a.h + (i % 2 ? SPUR : 0) * (w.ru === 1 ? 0.3 : 1);
        if (tanz) { const v = verbeugung(w); return [a.x + (i < 2 ? 36 * v : 0), (i % 2 ? SPUR : 0) + a.h * (1 - v)]; }
        if (koerper.sitz < 0.02) return [a.x, y];
        return i < 2 ? [misch(a.x, x + 98 + i * 16, koerper.sitz), misch(y, y + 34 + zappel(i), koerper.sitz)] : [misch(a.x, x + 36 + (i - 2) * 22, koerper.sitz), misch(y, y + 9 + zappel(i) * 0.6, koerper.sitz)];
      });
      return pferdMalen(g, {
        x, y: koerper.y, kipp: koerper.kipp, sitzt: koerper.sitz > 0.4, hufe, farben: [0, 1, 2, 3].map(farbe), nick: koerper.nick, schweif: koerper.schweif + koerper.sitz * 1.25, froh: froh > 0,
        reiter: [0, 1, 2, 3].map((i) => ({ tier: plan.leute[i].tier, farbe: farbe(i), x: [36, 10, -17, -45][i], hoch: reiter[i].h, kipp: reiter[i].k })),
      });
    }

    // --- Unterwegs ---------------------------------------------------------------------------
    function reiseMalen(g, w, dt) {
      const { b, h, S, yG } = M;
      const rand = M.breit;
      const mehr = Math.max(0, rand - 400);
      // Vorn sieht das eine Tablet weiter voraus, hinten das andere weiter zurück.
      const ziel = ctx.allein ? w.x - 185 - mehr * 0.3 : hinten ? w.x + 218 + mehr * 0.2 - rand : w.x - 178 - mehr * 0.2;
      links = Math.abs(ziel - links) > 300 ? ziel : links + (ziel - links) * Math.min(1, dt * 9);
      const kY = (L.hoehe(plan, w.x - 60) + L.hoehe(plan, w.x + 90)) / 2;
      kamY += (kY - kamY) * Math.min(1, dt * 5);
      const X = (x) => (x - links) * S;
      const Y = (y) => yG - (y - kamY) * S;

      // Himmel und Ferne: gespiegelt aneinandergelegt, so gibt es keine Naht.
      const fb = M.fern.width / M.dpr;
      const schub = links * S * 0.13;
      const oben = yG - (HINTEN - 6) * S - M.fernH * 0.785 + kamY * S * 0.16;
      for (let i = Math.floor(schub / fb); i * fb - schub < b; i += 1) {
        const x = i * fb - schub;
        g.save();
        if (((i % 2) + 2) % 2) { g.translate(x + fb, 0); g.scale(-1, 1); } else g.translate(x, 0);
        if (oben > 0) g.drawImage(M.fern, 0, 0, M.fern.width, 2, 0, 0, fb, oben + 1);
        g.drawImage(M.fern, 0, oben, fb, M.fernH);
        if (oben + M.fernH < h) g.drawImage(M.fern, 0, M.fern.height - 3, M.fern.width, 2, 0, oben + M.fernH - 1, fb, h - oben - M.fernH + 2);
        g.restore();
      }
      // Bäume und Büsche dahinter
      const halb = 0.55;
      const yB = yG - (HINTEN - 1) * S + kamY * S * 0.45;
      if (!plan.stufe.length || w.x > plan.rutsche.x) {
        if (nacht) dinge = blatt.dunkel;
        for (let i = Math.floor((links * halb - 200) / 170); i * 170 < links * halb + rand + 200; i += 1) {
          const r = K.zufall(i * 71 + 13);
          const x = (i * 170 + r() * 90 - links * halb) * S;
          const art = r();
          if (E.bild === "tag" ? art < 0.55 : art < 0.12) ding(g, "baum", x, yB + 4, (125 + r() * 50) * S);
          else if (art < 0.85) ding(g, "busch", x, yB + 5, (62 + r() * 34) * S);
          else ding(g, "pilze", x, yB + 5, 40 * S);
        }
        dinge = null;
      }
      

      // Boden
      if (plan.stufe.length) turmMalen(g, X, Y);
      const y0 = Y(0) - HINTEN * S;
      if (y0 < h) {
        const kb = KACHEL * S;
        const von = plan.stufe.length && w.x < plan.rutsche.x ? null : 0;
        for (let i = Math.floor(links / KACHEL); i * KACHEL < links + rand; i += 1) {
          const x = X(i * KACHEL);
          if (von === null && x > X(plan.stufe[0].x)) continue;
          g.drawImage(M.boden, Math.floor(x), y0, Math.ceil(kb) + 1.5, M.boden.height / M.dpr);
        }
        if (plan.stufe.length) turmMalen(g, X, Y);
      }
      if (plan.rutsche) rutscheMalen(g, X, Y);
      const sicht = [links - 60, links + rand + 60];
      const da = (o) => o.x + (o.b || 0) > sicht[0] && o.x - (o.b || 0) < sicht[1];
      bachMalen(g, X, Y, da);

      // Schildkröte und Schnecke laufen hinten auf dem Gras mit.
      laeuferMalen(g, w, X, Y);
      for (const o of plan.o) if (da(o)) dingMalen(g, w, o, X, Y);
      if (plan.ziel < sicht[1] + 200) ding(g, "bogen", X(plan.ziel + 52), Y(-8), 250 * S);
      kugelnMalen(g, w, X, Y);
      ringe(g, w, X, Y);

      // Nebel oder Nacht liegen über dem Boden, das Pferd steht darin.
      if (E.nebel) nebelMalen(g, w, dt, X, Y);
      if (nacht) {
        const mitte = X(w.x + (ctx.allein ? 40 : hinten ? 92 : -62));
        g.drawImage(M.dunkel, mitte - b, 0, b * 2, h);
      }

      // Das Pferd
      if (regenbogen) regenbogenMalen(g, X, Y);
      schatten(g, w, X, Y);
      g.save();
      g.translate(-links * S, yG + kamY * S);
      g.scale(S, S);
      const am = pferdHier(g, w, w.x);
      katzenMalen(g, w, am);
      g.restore();
      if (nacht) laternen(g, w, am, X, Y);
      if (koerper.sitz > 0.4) sterneMalen(g, am, X, Y);

      g.save();
      g.translate(-links * S, kamY * S);
      funken.male(g, dt);
      g.restore();
      warten(g, w, X, Y);
      knoepfe(g, w);
      oben_(g, w);
      achtung(g);
    }

    function turmMalen(g, X, Y) {
      const { S } = M;
      const tb = 100 * S;
      const th = M.stufe.height / M.dpr;
      let y = 0;
      const e = plan.stufe;
      for (let i = 0; i < e.length; i += 1) {
        y += e[i].h;
        const bis = i + 1 < e.length ? e[i + 1].x : plan.rutsche.x;
        for (let x = e[i].x; x < bis; x += 96) {
          if (X(x) > M.b || X(x + 96) < 0) continue;
          const teilb = Math.min(96, bis - x);
          g.drawImage(M.stufe, 0, 0, ((teilb + 4) / 100) * M.stufe.width, M.stufe.height, X(x), Y(y) - HINTEN * S, (tb * (teilb + 4)) / 100, th);
        }
      }
    }
    const REGENBOGEN = ["#f2639f", "#f58a28", "#ffd24d", "#58c26b", "#3aa5dd", "#7d5cf0"];
    function rutscheMalen(g, X, Y) {
      const { S } = M;
      const r = plan.rutsche;
      if (X(r.x) > M.b + 60 || X(r.x + r.l) < -60) return;
      const band = (von, bis, farbe) => {
        g.fillStyle = farbe;
        g.beginPath();
        const n = 48;
        for (let i = 0; i <= n; i += 1) { const x = r.x + (r.l * i) / n; g.lineTo(X(x), Y(L.hoehe(plan, x)) + von * S); }
        for (let i = n; i >= 0; i -= 1) { const x = r.x + (r.l * i) / n; g.lineTo(X(x), Y(L.hoehe(plan, x)) + bis * S); }
        g.fill();
      };
      for (let x = r.x + 90; x < r.x + r.l - 80; x += 190) { g.fillStyle = "#a9805a"; g.fillRect(X(x) - 6 * S, Y(L.hoehe(plan, x)) + 10 * S, 12 * S, Math.max(0, L.hoehe(plan, x) * S)); g.fillStyle = "rgba(75,33,64,0.3)"; g.fillRect(X(x) + 2 * S, Y(L.hoehe(plan, x)) + 10 * S, 4 * S, Math.max(0, L.hoehe(plan, x) * S)); }
      band(-36, -33, "#4b2140");
      REGENBOGEN.forEach((f, i) => band(-33 + i * 7.6, -33 + (i + 1) * 7.6 + 0.6, f));
      band(12, 21, "#fff3dd");
      band(20, 22.5, "#4b2140");
      plan.glocken.forEach((o, i) => {
        if (X(o.x) < -80 || X(o.x) > M.b + 80) return;
        const t = gespielt.get(i);
        const kipp = t ? Math.sin((jetztT - t) * 16) * 0.5 * Math.exp(-(jetztT - t) * 2) : 0;
        const y = Y(L.hoehe(plan, o.x) + 282);
        const mein = ctx.allein || meine.includes(o.p);
        g.strokeStyle = "#8a6a4a"; g.lineWidth = 3 * S; g.beginPath(); g.moveTo(X(o.x), y); g.lineTo(X(o.x), 0); g.stroke();
        g.save(); g.translate(X(o.x), y); g.rotate(kipp);
        g.fillStyle = F(o.p).farbe; g.beginPath(); g.arc(0, 24 * S, 30 * S, 0, 7); g.globalAlpha = t ? 0.2 : mein ? 0.8 : 0.35; g.fill(); g.globalAlpha = 1;
        ding(g, "glocke", 0, 50 * S, 54 * S);
        g.restore();
      });
    }

    // Der Bach: ein Band quer über den Weg, mit Steinen darin.
    const baeche = [];
    if (!tanz) {
      for (const o of plan.o) {
        if (o.a !== "wa") continue;
        const letzter = baeche[baeche.length - 1];
        if (letzter && o.x - o.b - letzter.bis < 60) letzter.bis = o.x + o.b; else baeche.push({ von: o.x - o.b, bis: o.x + o.b });
      }
    }
    function bachMalen(g, X, Y) {
      const { S, h } = M;
      for (const c of baeche) {
        const x0 = X(c.von);
        const x1 = X(c.bis);
        if (x1 < -30 || x0 > M.b + 30) continue;
        const y0 = Y(HINTEN);
        const rand = (x, y, k) => x + Math.sin(y * 0.045 / S * 2 + k) * 3 * S;
        const flaeche = (d, farbe) => {
          g.fillStyle = farbe;
          g.beginPath();
          for (let y = y0; y <= h + 12; y += 14) g.lineTo(rand(x0, y, 0) - d - (y - y0) * 0.08, y);
          for (let y = h + 12; y >= y0; y -= 14) g.lineTo(rand(x1, y, 2) + d + (y - y0) * 0.08, y);
          g.fill();
        };
        flaeche(6 * S, nacht ? "#5d5a58" : "#a98f63");
        flaeche(2.4 * S, nacht ? "#7f9fc4" : "#e7f6fb");
        flaeche(0, nacht ? "#2c4a86" : "#5fb2dc");
        flaeche(-7 * S, nacht ? "#35589a" : "#79c4e8");
        g.strokeStyle = "rgba(255,255,255,0.6)";
        g.lineWidth = 1.6 * S;
        g.lineCap = "round";
        for (let i = 0; i < 9; i += 1) {
          const r = K.zufall(i * 31 + Math.round(c.von));
          const x = misch(x0 + 14 * S, x1 - 24 * S, r());
          const y = y0 + ((r() * (h - y0) + jetztT * 34 * S) % (h - y0));
          g.globalAlpha = 0.5 + 0.4 * Math.sin(jetztT * 2 + i);
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6 * S, y - 3 * S, x + 13 * S, y); g.stroke();
        }
        g.globalAlpha = 1;
      }
    }

    // Eine Blume sieht im Zauberwald nur, wer sie nicht pflücken kann.
    const blumeSichtbar = (o) => !E.zauber || ctx.allein || !meine.includes(o.p);
    function dingMalen(g, w, o, X, Y) {
      const { S } = M;
      const x = X(o.x);
      const y = Y(L.hoehe(plan, o.x));
      const spur = o.s === 1 ? SPUR : 0;
      const seit = rufe.find((r) => r.art === "fehl" && r.o === o);
      const zittert = seit && jetztT - seit.t < 0.6 ? Math.sin((jetztT - seit.t) * 40) * (0.6 - (jetztT - seit.t)) : 0;
      if (o.a === "pf") {
        const breit = (o.b * 2 + 20) * S;
        const hoch = o.s === 2 ? 40 * S : 25 * S;
        const q = DINGE.pfuetze;
        g.drawImage(blatt.dinge, q[0], q[1], q[2], q[3], x - breit / 2, y - (o.s === 2 ? SPUR / 2 : spur) * S - hoch * 0.52, breit * (1 + zittert * 0.05), hoch);
      } else if (o.a === "sn" || o.a === "sw") {
        const auf = o.a === "sn" ? 0 : klemm((Math.sin((w.t / 1000 / 3.4 + (o.ph || 0)) * PI * 2) + 0.35) / 0.5, -1, 1);
        const tief = o.a === "sn" ? 0 : (1 - (auf + 1) / 2) * 15;
        const breit = (o.b * 2 + 15) * S;
        g.fillStyle = "rgba(255,255,255,0.5)";
        g.beginPath(); g.ellipse(x, y - 3 * S, breit * 0.56, 15 * S, 0, 0, 7); g.fill();
        g.save();
        g.beginPath(); g.rect(x - breit, y - 60 * S, breit * 2, 70 * S); g.clip();
        g.globalAlpha = o.a === "sn" || auf > 0 ? 1 : 0.5 + (auf + 1) * 0.5;
        ding(g, "stein", x, y + (10 + tief) * S, breit);
        g.restore();
      } else if (o.a === "st") {
        const hh = o.h * S;
        const dx = 5 * S;
        const xn = x + dx + zittert * 6;
        const xf = x - dx + zittert * 6;
        const pfosten = (px, py) => {
          g.fillStyle = "#4b2140"; W.rund(g, px - 4.6 * S, py - hh - 10 * S, 9.2 * S, hh + 13 * S, 3 * S); g.fill();
          g.fillStyle = "#b98250"; W.rund(g, px - 3 * S, py - hh - 8.4 * S, 6 * S, hh + 9.6 * S, 2 * S); g.fill();
          g.fillStyle = "rgba(255,235,200,0.45)"; g.fillRect(px - 2 * S, py - hh - 6 * S, 1.6 * S, hh + 5 * S);
          g.fillStyle = "#4b2140"; W.rund(g, px - 9 * S, py - 2 * S, 18 * S, 6 * S, 3 * S); g.fill();
          g.fillStyle = "#8f5f38"; W.rund(g, px - 7.4 * S, py - 0.7 * S, 14.8 * S, 3.4 * S, 1.5 * S); g.fill();
        };
        const yf = y - (SPUR + 9) * S;
        const yn = y + 7 * S;
        pfosten(xf, yf);
        g.lineCap = "round";
        const linie = (breite, farbe, von = 0, bis = 1) => { g.strokeStyle = farbe; g.lineWidth = breite * S; g.beginPath(); g.moveTo(misch(xf, xn, von), misch(yf, yn, von) - hh); g.lineTo(misch(xf, xn, bis), misch(yf, yn, bis) - hh); g.stroke(); };
        linie(10.5, "#4b2140");
        linie(7.4, "#fff6e8");
        g.lineCap = "butt";
        linie(7.4, "#e2484d", 0.08, 0.3); linie(7.4, "#e2484d", 0.5, 0.72); linie(7.4, "#e2484d", 0.9, 1.04);
        pfosten(xn, yn);
      } else if (o.a === "ka") {
        const i = plan.sperren.indexOf(o);
        if (w.ka & (1 << i)) { if (!katzen.has(i)) katzen.set(i, jetztT - (seit ? 0 : 9)); return; }
        const atmet = 1 + Math.sin(jetztT * 2.2) * 0.025;
        ding(g, "katze", x, y - (spur - 5) * S, 58 * S, { sy: atmet });
        zzz(g, x + 14 * S, y - (spur + 40) * S);
      } else if (o.a === "ig") {
        ding(g, "igel", x, y - (spur - 5) * S, 44 * S, { sy: 1 + Math.sin(jetztT * 2.6 + 1) * 0.03, kipp: zittert * 0.5 });
        if (!zittert) zzz(g, x + 10 * S, y - (spur + 30) * S);
      } else if (o.a === "bl") {
        const i = plan.blumen.indexOf(o);
        if (w.bl & (1 << i) || !blumeSichtbar(o)) return;
        const puls = 1 + Math.sin(jetztT * 3.4 + o.p) * 0.06;
        const yb = y - spur * S;
        g.save();
        g.translate(x, yb);
        g.globalAlpha = 0.32;
        g.fillStyle = F(o.p).farbe;
        g.beginPath(); g.ellipse(0, 0, 24 * S * puls, 12 * S * puls, 0, 0, 7); g.fill();
        g.globalAlpha = 1;
        g.scale(puls, puls * 0.72);
        const q = blueten[farbe(o.p)] || blueten[0];
        const br = 42 * S;
        g.drawImage(q, -br / 2, -br * 0.42, br, (br * q.height) / q.width);
        g.restore();
        if (E.zauber && Math.random() < 0.06) funken.streu({ x: inWelt(o.x), y: bodenY(o.x) - spur * S, zahl: 1, farben: ["#fff3a8", F(o.p).hell], form: "funke", tempo: 40, gross: 6, schwer: -20, dauer: 0.9, breit: 40 });
      }
    }
    function zzz(g, x, y) {
      if (ruhig) return;
      const f = (jetztT * 0.5) % 1;
      g.save();
      g.globalAlpha = Math.sin(f * PI) * 0.8;
      g.strokeStyle = "#5b3a63"; g.lineWidth = 1.7 * M.S; g.lineJoin = "round"; g.lineCap = "round";
      const r = (3 + f * 3) * M.S;
      g.translate(x + f * 9 * M.S, y - f * 18 * M.S);
      g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, -r); g.lineTo(-r, r); g.lineTo(r, r); g.stroke();
      g.restore();
    }
    // Wer eine Katze weckt, hat einen Mitreiter: Sie springt hinten aufs Pferd.
    function katzenMalen(g, w, am) {
      let platz = 0;
      for (const [i, t] of katzen) {
        const o = plan.sperren[i];
        const f = klemm((jetztT - t) / 0.75, 0, 1);
        const [zx, zy] = am(-56 - platz * 17, 42);
        platz += 1;
        const x = misch(o.x, zx, f);
        const y = misch(-L.hoehe(plan, o.x), zy, f) - Math.sin(f * PI) * 90;
        const q = DINGE.katzewach;
        const br = misch(56, 44, f);
        g.save(); g.translate(x, y); g.rotate(f < 1 ? Math.sin(f * PI) * -0.4 : koerper.kipp + Math.sin(jetztT * 3) * 0.03);
        g.drawImage(blatt.dinge, q[0], q[1], q[2], q[3], -br / 2, -br, br, br);
        g.restore();
      }
    }
    function laeuferMalen(g, w, X, Y) {
      const { S } = M;
      const zeigen = (name, x, breite, tempo) => {
        if (X(x) < -80 * S || X(x) > M.b + 80 * S) return;
        const schlaeft = w.sp > 0;
        const wipp = schlaeft ? 0 : Math.abs(Math.sin(jetztT * tempo));
        ding(g, name, X(x), Y(L.hoehe(plan, x) + HINTEN - 13 + wipp * 2), breite * S, { kipp: schlaeft ? 0 : Math.sin(jetztT * tempo) * 0.04, sx: name === "schnecke" ? 1 + wipp * 0.07 : 1 });
        if (schlaeft) ding(g, "blume", X(x) + breite * 0.46 * S, Y(L.hoehe(plan, x) + HINTEN - 30), 20 * S, { mitte: true });
      };
      zeigen("schnecke", w.sn, 46, 5);
      zeigen("kroete", w.sk, 54, 9);
    }
    function kugelnMalen(g, w, X, Y) {
      const { S } = M;
      for (const k of w.ku || []) {
        const roh = L.kugelX(k, w.t);
        let x = roh;
        let hoch = Math.abs(Math.sin(jetztT * 7 + k[0])) * 5;
        if (k[4]) { const t = (w.t - k[4]) / 1000; hoch = Math.max(0, 260 * t - 330 * t * t) + 4; x = roh; }
        if (!ctx.allein && !k[4] && !sieht(k[3]) && k[3] * (w.x - k[3] * 60 - x) > 0) continue;
        const px = X(x);
        if (px < -80 || px > M.b + 80) continue;
        const q = DINGE.kuerbis;
        const br = 34 * S;
        schattenFleck(g, px, Y(L.hoehe(plan, x)) - 4 * S, 19 * S);
        g.save(); g.translate(px, Y(L.hoehe(plan, x) + hoch) - 17 * S); g.rotate((k[3] * roh) / 17 * (k[3] > 0 ? 1 : -1));
        g.drawImage(blatt.dinge, q[0], q[1], q[2], q[3] - 14, -br / 2, -br / 2, br, br * 0.9);
        g.restore();
      }
    }
    const schattenFleck = (g, x, y, r) => { g.globalAlpha = 0.34; g.drawImage(M.schatten, x - r, y - r * 0.34, r * 2, r * 0.68); g.globalAlpha = 1; };
    function schatten(g, w, X, Y) {
      const { S } = M;
      const y = Y(L.hoehe(plan, w.x)) - 7 * S;
      g.globalAlpha = nacht ? 0.5 : 0.36;
      g.drawImage(M.schatten, X(w.x - 105), y - 17 * S, 215 * S, 34 * S);
      g.globalAlpha = 1;
      huf.forEach((a, i) => { if (a.luft) schattenFleck(g, X(a.x + 4), Y(L.hoehe(plan, a.x)) - (i % 2 ? SPUR : 0) * S, 15 * S); });
    }
    // Wo setzt mein Huf auf, wenn ich jetzt loslasse? Ein Ring am Boden –
    // hell, wenn es passt; grau, wenn es dort nass wird.
    function ringe(g, w, X, Y) {
      const { S } = M;
      for (const p of meine) {
        const f = eigen[p];
        if (!f || f.n % 2 === 0 || w.ru === 1) continue;
        const blind = nacht || (E.nebel && nebel > 0.3);
        const gut = blind || !L.boden(plan, w, p, f.x);
        g.save();
        g.translate(X(f.x + 3), Y(L.hoehe(plan, f.x)) - (p % 2 ? SPUR : 0) * S);
        g.scale(1, 0.46);
        g.lineWidth = 5 * S;
        g.strokeStyle = "rgba(255,255,255,0.85)";
        g.beginPath(); g.arc(0, 0, 17 * S, 0, 7); g.stroke();
        g.lineWidth = 3 * S;
        g.strokeStyle = gut ? F(p).farbe : "#8c8797";
        if (!gut) g.setLineDash([7 * S, 6 * S]);
        g.stroke();
        if (gut) { g.globalAlpha = 0.35; g.fillStyle = F(p).farbe; g.fill(); }
        g.restore();
      }
    }
    // Nebel über dem Boden: zuerst hinten, nach der Hälfte vorn.
    function nebelMalen(g, w, dt, X, Y) {
      const { S, b } = M;
      const vordere = w.x > plan.ziel * 0.5;
      const ziel = ctx.allein ? 0 : (vordere ? !hinten : hinten) ? 1 : 0;
      nebel += (ziel - nebel) * Math.min(1, dt * 1.1);
      const stark = 0.16 + nebel * 0.84;
      if (nebel > 0.02) { g.globalAlpha = Math.min(1, nebel); g.fillStyle = "rgb(236,243,240)"; g.fillRect(0, Y(-20), b, Math.max(0, M.h - Y(-20))); }
      g.globalAlpha = Math.min(1, stark * (nebel > 0.5 ? 1 : 0.6));
      const lang = STREIF * S;
      for (const zug of [9, -6]) {
        const schub = (((links - jetztT * zug) % STREIF) + STREIF) % STREIF;
        for (let x = -schub * S; x < b; x += lang) g.drawImage(M.nebel, x, Y(94) + (zug > 0 ? 0 : 12 * S), lang + 1, 150 * S);
      }
      g.globalAlpha = 1;
    }
    function laternen(g, w, am, X, Y) {
      const { S } = M;
      const haengt = (dx, dy, an) => {
        const [x, y] = am(dx, dy);
        const px = X(x);
        const py = yWelt(y);
        g.save(); g.translate(px, py); g.rotate(Math.sin(jetztT * 2.4 + dx) * 0.12);
        if (an) { g.globalAlpha = 0.5 + Math.sin(jetztT * 5) * 0.06; g.fillStyle = "#ffdf8a"; g.beginPath(); g.arc(0, 22 * S, 26 * S, 0, 7); g.fill(); g.globalAlpha = 1; }
        ding(g, "laterne", 0, 40 * S, 27 * S, { deck: an ? 1 : 0.5 });
        g.restore();
      };
      if (ctx.allein || hinten) haengt(92, 6, true);
      if (ctx.allein || !hinten) haengt(-92, 14, true);
    }
    const yWelt = (y) => M.yG + kamY * M.S + y * M.S;

    function regenbogenMalen(g, X, Y) {
      const t = jetztT - regenbogen.t;
      if (t > 1.5) { regenbogen = null; return; }
      const { S } = M;
      const x = X(regenbogen.x - 88);
      const y = Y(L.hoehe(plan, regenbogen.x) + 104);
      const auf = klemm(t / 0.35, 0, 1);
      g.save();
      g.globalAlpha = klemm((1.5 - t) / 0.6, 0, 1);
      g.lineWidth = 6.5 * S;
      REGENBOGEN.forEach((f, i) => { g.strokeStyle = f; g.beginPath(); g.arc(x - 62 * S, y + 58 * S, (98 - i * 6.4) * S, -0.75, -0.75 - auf * 2.1, true); g.stroke(); });
      g.restore();
      if (t < 0.4) funken.streu({ x: inWelt(regenbogen.x - 90), y: bodenY(regenbogen.x) - 100 * S, zahl: 3, farben: REGENBOGEN, form: ["stern", "herz"], tempo: 190, gross: 7 });
    }
    function sterneMalen(g, am, X) {
      const [kx, ky] = am(126, 112);
      const { S } = M;
      for (let i = 0; i < 5; i += 1) {
        const a = jetztT * 4 + (i * PI * 2) / 5;
        g.save();
        g.translate(X(kx) + Math.cos(a) * 46 * S, yWelt(ky) + Math.sin(a) * 13 * S);
        g.rotate(a);
        g.fillStyle = "#ffd24d"; g.strokeStyle = "#4b2140"; g.lineWidth = 2;
        W.FORMEN.stern(g, 8 * S * (1 + Math.sin(a) * 0.2));
        g.stroke();
        g.restore();
      }
    }

    // Auf wen wartet das Pferd? Der Huf hüpft, ein Pfeil zeigt darauf.
    function warten(g, w, X, Y) {
      if (w.hi < 0 || w.si > 0 || w.ende || w.hi === undefined) return;
      const p = w.hi;
      const { S } = M;
      const a = huf[p];
      if (a.luft) return;
      const hub = Math.abs(Math.sin(jetztT * 4)) * 10;
      const x = X(a.x);
      const y = Y(L.hoehe(plan, a.x)) - ((p % 2 ? SPUR : 0) + 66 + hub) * S;
      g.save();
      g.translate(x, y);
      g.fillStyle = F(p).farbe; g.strokeStyle = "#ffffff"; g.lineWidth = 4 * S; g.lineJoin = "round";
      g.beginPath(); g.moveTo(-8 * S, -24 * S); g.lineTo(8 * S, -24 * S); g.lineTo(8 * S, -8 * S); g.lineTo(18 * S, -8 * S); g.lineTo(0, 12 * S); g.lineTo(-18 * S, -8 * S); g.lineTo(-8 * S, -8 * S); g.closePath();
      g.stroke(); g.fill();
      g.restore();
      if (reiter[p].h === 0 && Math.sin(jetztT * 4) > 0.96) reiter[p].v = 150;
    }

    function knoepfe(g, w) {
      meine.forEach((p, i) => {
        const { x, y } = M.pads[i];
        const an = kind(p) ? haelt(p) || (automat() && w.f[p][1] % 2) : w.f[p][1] % 2 === 1;
        const c = M.knopf[i][an ? 1 : 0];
        // An der Rutsche: Jetzt läutet meine Glocke.
        const laeutet = w.ru === 1 && plan.glocken.some((o, k) => o.p === p && !gespielt.has(k) && Math.abs(o.x - w.x) < 95);
        const wartet = (w.hi === p && !an) || laeutet;
        const gross = laeutet ? 1.16 : wartet ? 1 + Math.abs(Math.sin(jetztT * 4)) * 0.09 : 1;
        const bw = (c.width / M.dpr) * gross;
        const bh = (c.height / M.dpr) * gross;
        g.globalAlpha = kind(p) ? 1 : 0.45;
        g.drawImage(c, x - bw / 2, y - M.r * gross - 6, bw, bh);
        g.globalAlpha = 1;
        if (w.ru === 1 && kind(p)) ding(g, "glocke", x, y - M.r * 0.9, M.r * (laeutet ? 1.15 : 0.8), { kipp: laeutet ? Math.sin(jetztT * 20) * 0.2 : 0 });
        // Die ersten Schritte: eine Hand macht vor, wie es geht.
        if (kind(p) && !tanz && (schritte[p] || 0) < 2 && plan.etappe === 0 && !an) hand(g, x, y);
        W.figurMalen(g, plan.leute[p].tier, farbe(p), x + (i ? -1 : 1) * M.r * 1.5, y + M.r * 1.02, M.r * 1.25, {});
      });
    }
    function hand(g, x, y, f = (jetztT * 0.55) % 1) {
      const unten = f > 0.18 && f < 0.72;
      const auf = f < 0.18 ? 1 - f / 0.18 : f > 0.72 ? klemm((f - 0.72) / 0.12, 0, 1) : 0;
      if (unten) { g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 6; g.beginPath(); g.arc(x, y, M.r + 10, -PI / 2, -PI / 2 + ((f - 0.18) / 0.54) * PI * 2); g.stroke(); }
      g.save();
      g.translate(x + M.r * 0.12 + auf * 14, y + M.r * 0.5 + auf * 18);
      g.font = `${Math.round(M.r * 1.05)}px system-ui, sans-serif`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("\u{1F446}", 0, M.r * 0.18);
      g.restore();
    }
    // Oben: der Weg zum Ziel, darauf das Pferd und wer mitläuft.
    function oben_(g, w) {
      const x0 = 78;
      const x1 = M.b - 146;
      const y = M.h < 520 ? 27 : 36;
      const f = (x) => misch(x0 + 14, x1 - 18, klemm(x / plan.ziel, 0, 1));
      g.fillStyle = "rgba(48,28,66,0.55)"; W.rund(g, x0, y - 12, x1 - x0, 24, 12); g.fill();
      g.fillStyle = "rgba(255,248,232,0.95)"; W.rund(g, x0 + 5, y - 6, x1 - x0 - 10, 12, 6); g.fill();
      g.fillStyle = "#ffc94d"; W.rund(g, x0 + 5, y - 6, Math.max(12, f(w.x) - x0 - 5), 12, 6); g.fill();
      for (let i = 0; i < 6; i += 1) { g.fillStyle = (i + Math.floor(i / 2)) % 2 ? "#3a2350" : "#fff"; g.fillRect(x1 - 16 + (i % 2) * 6, y - 10 + Math.floor(i / 2) * 6.6, 6, 6.6); }
      ding(g, "schnecke", f(w.sn), y + 13, 32);
      ding(g, "kroete", f(w.sk), y + 13, 36);
      g.save(); g.translate(f(w.x), y + 4 + Math.sin(jetztT * 6) * 1.5); g.scale(0.115, 0.115);
      g.drawImage(froh > 0 ? teil.lacht[0] : teil.kopf[0], -200, -230);
      g.restore();
    }
    function achtung(g) {
      for (let i = rufe.length - 1; i >= 0; i -= 1) if (jetztT - rufe[i].t > 1.6) rufe.splice(i, 1);
      const r = rufe.find((x) => x.art === "achtung");
      if (!r) return;
      const t = jetztT - r.t;
      const gross = klemm(t / 0.15, 0, 1) * (1 + Math.sin(t * 18) * 0.05) * klemm((1.6 - t) / 0.3, 0, 1);
      const br = Math.min(120, M.b * 0.14);
      const x = r.dir > 0 ? br * 0.8 : M.b - br * 0.8;
      const y = M.yG - 150 * M.S;
      g.save(); g.translate(x, y); g.scale(gross, gross);
      g.fillStyle = "#ffcf3f"; g.strokeStyle = "#4b2140"; g.lineWidth = 6; g.lineJoin = "round";
      g.beginPath(); g.moveTo(0, -br * 0.55); g.lineTo(br * 0.6, br * 0.45); g.lineTo(-br * 0.6, br * 0.45); g.closePath(); g.stroke(); g.fill();
      ding(g, "kuerbis", 0, br * 0.36, br * 0.5);
      g.restore();
    }

    // --- Der Tanz ----------------------------------------------------------------------------------
    const VORAUS = 2.3;              // so viele Sekunden vorher erscheint eine Note
    function tanzMalen(g, w, dt) {
      const { b, h, S, yG, quer, r } = M;
      const t = liedZeit();
      g.drawImage(M.fern, 0, 0, b, h);
      // Scheinwerfer: Bei jedem Ton leuchtet die Farbe des Hufs auf.
      schlagen(w, t);
      const mx = b / 2;
      if (!ruhig) {
        for (let p = 0; p < 4; p += 1) {
          const l = reiter[p].h / 14;
          if (l < 0.05) continue;
          g.globalAlpha = Math.min(0.32, l * 0.32);
          g.fillStyle = F(p).farbe;
          const x = mx + (L.VERSATZ[p]) * S;
          g.beginPath(); g.moveTo(b * (0.2 + p * 0.2), -10); g.lineTo(x + 70 * S, yG + 6 * S); g.lineTo(x - 70 * S, yG + 6 * S); g.fill();
        }
        g.globalAlpha = 1;
      }
      g.globalAlpha = 0.42;
      g.drawImage(M.schatten || (M.schatten = bausch(64, "40,24,40", 0.1)), mx - 120 * S, yG - 24 * S, 240 * S, 40 * S);
      g.globalAlpha = 1;
      g.save();
      g.translate(mx, yG);
      // Pirouette: einmal um sich selbst, wie eine Papierfigur.
      const dreh = Math.cos(koerper.dreh * koerper.dreh * (3 - 2 * koerper.dreh) * PI * 2);
      g.scale(S * (Math.abs(dreh) < 0.14 ? 0.14 : dreh), S);
      pferdHier(g, w, 0);
      g.restore();

      // Die zwei Bahnen dieses Tablets
      const bahnB = r * 1.9;
      const start = Math.max(88, M.oben + (quer ? 4 : 10));
      meine.forEach((p, i) => {
        const pad = M.pads[i];
        const unten = pad.y;
        g.fillStyle = "rgba(38,20,60,0.42)";
        W.rund(g, pad.x - bahnB / 2, start - 14, bahnB, unten - start + r + 26, bahnB / 2);
        g.fill();
        g.lineWidth = 4; g.strokeStyle = F(p).farbe; g.stroke();
        const an = kind(p) ? haelt(p) || (automat() && w.f[p][1] % 2) : w.f[p][1] % 2 === 1;
        const c = M.knopf[i][an ? 1 : 0];
        g.drawImage(c, pad.x - c.width / M.dpr / 2, pad.y - r - 6, c.width / M.dpr, c.height / M.dpr);
      });
      // Noten: von oben auf den Knopf zu; Akkorde gehen über alle vier.
      tanz.noten.forEach((n, i) => {
        if (n.frei || !meine.includes(n.p)) return;
        const rest = n.t - t;
        if (rest > VORAUS || rest < -0.45 - n.l * 0.6) return;
        const pad = M.pads[meine.indexOf(n.p)];
        if (gespielt.has(i) || (w.da[n.p][1] >= i)) return;
        const f = 1 - rest / VORAUS;
        const y = misch(start + 6, pad.y, f);
        const gross = r * (n.a === undefined ? 0.62 : 0.78);
        g.save();
        g.globalAlpha = rest < -0.18 ? klemm(1 + (rest + 0.18) * 3.4, 0, 1) * 0.7 : klemm((VORAUS - rest) * 4, 0, 1);
        g.translate(pad.x, y);
        g.fillStyle = "rgba(30,14,50,0.35)"; g.beginPath(); g.arc(0, 5, gross + 2, 0, 7); g.fill();
        g.fillStyle = n.a === undefined ? F(n.p).farbe : "#ffcf3f"; g.beginPath(); g.arc(0, 0, gross, 0, 7); g.fill();
        g.lineWidth = 4; g.strokeStyle = "#ffffff"; g.stroke();
        g.fillStyle = "#ffffff";
        if (n.a === undefined) { g.strokeStyle = "#fffaf0"; g.lineWidth = gross * 0.26; g.lineCap = "round"; g.beginPath(); g.arc(0, -gross * 0.02, gross * 0.4, PI * 0.78, PI * 2.22); g.stroke(); } else { g.rotate(jetztT * 2); W.FORMEN.stern(g, gross * 0.62); }
        g.restore();
      });
      akkordBand(g, t);
      // Wer noch keinen Ton gespielt hat, bekommt den ersten vorgemacht.
      meine.forEach((p, i) => {
        if (!kind(p) || w.da[p][1] >= 0 || gespieltBis[p] >= 0) return;
        const n = tanz.noten.find((x) => x.p === p && !x.frei && x.t > t - 0.4);
        if (n && n.t - t < 0.9) hand(g, M.pads[i].x, M.pads[i].y, klemm(0.18 - (n.t - t) * 0.2, 0, 0.17) + (n.t < t ? 0.03 : 0));
      });
      // Oben: wie weit das Lied schon ist
      const x0 = 78;
      const x1 = b - 146;
      const y = h < 520 ? 27 : 36;
      g.fillStyle = "rgba(48,28,66,0.55)"; W.rund(g, x0, y - 11, x1 - x0, 22, 11); g.fill();
      g.fillStyle = "#ffc94d"; W.rund(g, x0 + 4, y - 7, Math.max(14, (x1 - x0 - 8) * klemm(t / tanz.dauer, 0, 1)), 14, 7); g.fill();
    }
    // «Alle vier!»: ein goldenes Band quer über das Bild, solange es kommt.
    function akkordBand(g, t) {
      const n = tanz.noten.find((x) => x.a !== undefined && x.p === meine[0] && x.t - t < VORAUS && x.t - t > -0.3);
      if (!n) return;
      const [p0, p1] = M.pads;
      const y = misch(M.oben + 6, p0.y, 1 - (n.t - t) / VORAUS);
      g.save();
      g.globalAlpha = 0.5;
      g.strokeStyle = "#ffcf3f"; g.lineWidth = 9; g.setLineDash([4, 18]); g.lineCap = "round";
      g.beginPath(); g.moveTo(p0.x + M.r, y); g.lineTo(p1.x - M.r, y); g.stroke();
      g.restore();
      const gr = Math.min(58, M.b * 0.07);
      [0, 1, 2, 3].forEach((p) => W.figurMalen(g, plan.leute[p].tier, farbe(p), M.b / 2 + (p - 1.5) * gr * 1.05, M.oben + gr * 1.12, gr, {}));
    }
    // Der Takt: eine leise Trommel und was die Musik selber spielt.
    function schlagen(w, t) {
      if (!ctx.laeuft() || w.ende) return;
      const n = Math.floor(t / tanz.schlag);
      if (n !== letzterSchlag) {
        if (letzterSchlag >= 0 && n > 0) {
          if (ctx.gastgeber) { ton(n % 4 === 0 ? -36 : n % 2 ? -17 : -31, { laut: n % 2 ? 0.035 : 0.14, lang: n % 2 ? 0.05 : 0.16, form: "sine" }); }
          koerper.vs += n % 2 ? 1.2 : -1.2;
        }
        letzterSchlag = n;
      }
      if (!ctx.gastgeber) return;
      tanz.noten.forEach((x, i) => { if (x.frei && x.t <= t && x.t > t - 0.3 && !verpasst.has(i)) { verpasst.add(i); ton(x.ton, { laut: 0.09, lang: 0.4 }); } });
    }

    // Für scripts/check-vierhufe.mjs: was dieses Tablet gerade zeigt.
    window.LernappVierHufe = { stand: () => ({ huf, eigen, reiter, koerper, knoepfe: M?.pads, r: M?.r, nebel }) };
    return {
      zeichne, effekt,
      start() { W.klangLaden("reitplatzferien/k-wieher"); },
      ende() { froh = 9; },
      halt() { finger.halt(); s.halt(); window.removeEventListener("keydown", taste); window.removeEventListener("keyup", taste); },
    };
  }

  const MUSIK = ["reitplatzferien/musik-hof", "einhorninsel/m-ritt", "reitplatzferien/musik-rennen", "einhorninsel/m-zucker", "einhorninsel/m-welt", "reitplatzferien/musik-rennen", "einhorninsel/m-geheim", "einhorninsel/m-mutig", "einhorninsel/m-sterne", ""];
  window.LernappVier.starte({
    logik: L,
    stand: STAND,
    unter: "Ein Pferd, vier Beine, vier Kinder: Jede steuert einen Huf. Zusammen geht es durch Pfützen, über Stangen und die Treppe hinauf.",
    held: "vierhufe/kachel",
    grund: "vierhufe/karte",
    musik: { karte: "einhorninsel/m-insel", runde: (etappe) => MUSIK[etappe] },
    rolle: (platz, plan) => ({ knoten: aufgabe(platz, plan), text: plan.tanz ? "Tippe im Takt!" : "Dein Huf!" }),
    buehne,
  });
})();
