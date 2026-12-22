
  // ---------------------------------------------------------------------------
  // Vorgemaltes: Perlen, Steine, Scherben – einmal gemalt, dann nur noch
  // aufgelegt. Und der Messingring auf seiner eigenen Leinwand.
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let b = bilder.get(key);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    bilder.set(key, b);
    return b;
  }

  // Der Ring: altes Messing, von oben links beleuchtet, mit Rändel und
  // Teilstrichen; innen der Schatten auf dem Glas, aussen ein weicher Saum.
  function rahmenMalen() {
    const k = rahmen.getContext("2d");
    k.clearRect(0, 0, view.pw, view.ph);
    const m = view.m, R = K.R * m, cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    k.save();
    k.translate(cx, cy);
    // Schatten nach innen: Das Glas liegt tiefer als der Ring.
    let rg = k.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.01);
    rg.addColorStop(0, "rgba(3, 3, 12, 0)"); rg.addColorStop(0.7, "rgba(3, 3, 12, 0.22)"); rg.addColorStop(1, "rgba(3, 3, 12, 0.72)");
    k.fillStyle = rg; k.beginPath(); k.arc(0, 0, R * 1.01, 0, TAU); k.fill();
    // Schatten nach aussen.
    rg = k.createRadialGradient(0, 0, R * 1.06, 0, 0, R * 1.24);
    rg.addColorStop(0, "rgba(3, 2, 10, 0.78)"); rg.addColorStop(1, "rgba(3, 2, 10, 0)");
    k.fillStyle = rg; k.beginPath(); k.arc(0, 0, R * 1.24, 0, TAU); k.arc(0, 0, R * 1.05, 0, TAU, true); k.fill();
    // Der Ring in Stücken, jedes nach seiner Richtung zum Licht getönt.
    const profil = [[1.004, 1.022, 0.55, 1], [1.022, 1.034, 1.35, -1], [1.034, 1.066, 0.95, 1], [1.066, 1.076, 1.5, 1], [1.076, RING_AUSSEN, 0.6, -1]];
    const n = 240;
    for (const [r0, r1, h, dir] of profil) {
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        const l = Math.cos(a + 2.3) * dir;
        const glanz = Math.pow(Math.max(0, Math.cos(2 * (a + 2.35))), 6) * 0.55 + Math.pow(Math.max(0, l), 3) * 0.8;
        const v = h * (0.42 + 0.3 * l + glanz);
        k.beginPath();
        k.arc(0, 0, ((r0 + r1) / 2) * R, a - 0.002, a + TAU / n + 0.004);
        k.lineWidth = (r1 - r0) * R + 0.7;
        k.strokeStyle = `rgb(${Math.min(255, Math.round(222 * v))}, ${Math.min(255, Math.round(164 * v))}, ${Math.min(255, Math.round(82 * v))})`;
        k.stroke();
      }
    }
    // Rändel auf dem mittleren Band, Teilstriche alle 15°.
    for (let i = 0; i < 180; i += 1) {
      const a = (i / 180) * TAU, c = Math.cos(a), s = Math.sin(a);
      const gross = i % 15 === 0;
      k.beginPath(); k.moveTo(c * R * (gross ? 1.035 : 1.043), s * R * (gross ? 1.035 : 1.043)); k.lineTo(c * R * (gross ? 1.065 : 1.057), s * R * (gross ? 1.065 : 1.057));
      k.strokeStyle = gross ? "rgba(48, 24, 6, 0.85)" : "rgba(60, 32, 8, 0.4)";
      k.lineWidth = Math.max(1, (gross ? 2.6 : 1.4) * m);
      k.stroke();
    }
    k.lineWidth = Math.max(1, 1.2 * m);
    k.strokeStyle = "rgba(255, 236, 190, 0.35)";
    k.beginPath(); k.arc(0, 0, R * 1.005, 0, TAU); k.stroke();
    k.strokeStyle = "rgba(20, 8, 0, 0.7)";
    k.beginPath(); k.arc(0, 0, R * RING_AUSSEN, 0, TAU); k.stroke();
    k.restore();
  }

  const hex2 = (h, a) => { const [r, gg, b] = zahlenVon(h); return `rgba(${Math.round(r * 255)}, ${Math.round(gg * 255)}, ${Math.round(b * 255)}, ${a})`; };

  // Eine Perle: dunkler Saum, damit sie auf jedem Glas steht, Schein,
  // Kugel mit hellem Kern, Glanzlicht (das sich mitspiegelt).
  function perleBild(farbe, ich) {
    const m = view.m, r = K.PERLE * m * (ich ? 1.06 : 0.94), w = r * 6.2;
    return bild(`perle:${farbe}:${ich}`, w, w, (k, W) => {
      k.translate(W / 2, W / 2);
      let rg = k.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 3);
      rg.addColorStop(0, hex2(farbe, ich ? 0.75 : 0.5)); rg.addColorStop(0.35, hex2(farbe, ich ? 0.26 : 0.15)); rg.addColorStop(1, hex2(farbe, 0));
      k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r * 3, 0, TAU); k.fill();
      k.fillStyle = "rgba(6, 4, 18, 0.82)"; k.beginPath(); k.arc(0, 0, r * 1.2, 0, TAU); k.fill();
      rg = k.createRadialGradient(-r * 0.22, -r * 0.26, r * 0.1, 0, 0, r);
      if (ich) { rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.42, "#fff4cf"); rg.addColorStop(0.78, "#ffc648"); rg.addColorStop(1, "#d98a14"); } else { rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.4, "#ffffff"); rg.addColorStop(0.72, farbe); rg.addColorStop(1, hex2(farbe, 0.72)); }
      k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      k.strokeStyle = "rgba(255, 255, 255, 0.85)"; k.lineWidth = Math.max(1, r * 0.1);
      k.beginPath(); k.arc(0, 0, r * 0.92, 0.35, 1.6); k.stroke();
      k.fillStyle = "rgba(255, 255, 255, 0.98)"; k.beginPath(); k.ellipse(-r * 0.32, -r * 0.4, r * 0.3, r * 0.19, -0.7, 0, TAU); k.fill();
    });
  }

  // Der Edelstein: ein Brillant von oben, smaragdgrün.
  function steinBild(klein = false) {
    const m = view.m, r = (klein ? 8 : 19) * m, w = r * 5;
    return bild(`stein:${klein}`, w, w, (k, W) => {
      k.translate(W / 2, W / 2);
      if (!klein) {
        const rg = k.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.45);
        rg.addColorStop(0, "rgba(70, 255, 200, 0.6)"); rg.addColorStop(0.45, "rgba(40, 230, 180, 0.2)"); rg.addColorStop(1, "rgba(40, 230, 180, 0)");
        k.fillStyle = rg; k.fillRect(-W / 2, -W / 2, W, W);
      }
      const n = 8;
      const P = (rr, i, o = 0) => [Math.cos(((i + o) / n) * TAU + TAU / 16) * rr, Math.sin(((i + o) / n) * TAU + TAU / 16) * rr];
      k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...P(r * 1.2, i)); k.closePath(); k.fillStyle = "rgba(2, 18, 20, 0.85)"; k.fill();
      const ton2 = (v) => `rgb(${Math.round(30 + 200 * v * v)}, ${Math.round(120 + 135 * v)}, ${Math.round(100 + 135 * v)})`;
      for (let i = 0; i < n; i += 1) {
        const l = 0.5 + 0.5 * Math.cos((i / n) * TAU + 2.2);
        const a = P(r, i), b = P(r, i + 1), c = P(r * 0.6, i, 0.5), d = P(r * 0.6, i - 1, 0.5);
        k.beginPath(); k.moveTo(...a); k.lineTo(...b); k.lineTo(...c); k.closePath(); k.fillStyle = ton2(0.15 + 0.7 * l); k.fill();
        k.beginPath(); k.moveTo(...a); k.lineTo(...c); k.lineTo(...d); k.closePath(); k.fillStyle = ton2(0.35 + 0.65 * (1 - l)); k.fill();
      }
      k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...P(r * 0.6, i, 0.5)); k.closePath();
      const lg = k.createLinearGradient(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6);
      lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.45, "#a9ffe6"); lg.addColorStop(1, "#22cfa0");
      k.fillStyle = lg; k.fill();
      k.lineWidth = Math.max(0.8, r * 0.07); k.strokeStyle = "rgba(235, 255, 249, 0.9)";
      k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...P(r, i)); k.closePath(); k.stroke();
    });
  }

  // Rubinrot, weiss in den Kanten: Alles, was so aussieht, ist gefährlich.
  const RUBIN = { hell: "#ffd2d7", mitte: "#ff2e4a", dunkel: "#8d0720", schein: "255, 40, 70" };
  const SILBER = { hell: "#ffe3fa", mitte: "#ff3fc4", dunkel: "#7d0a68", schein: "255, 60, 200" };

  function splitterBild(form, spiegel) {
    const m = view.m, F = spiegel ? SILBER : RUBIN;
    const l = 40 * m, b = 13 * m;
    return bild(`splitter:${form}:${spiegel}`, l * 2 + 40 * m, b * 2 + 40 * m, (k, W, H) => {
      k.translate(W / 2, H / 2);
      const formen = [
        [[1, 0.05], [0.35, -0.72], [-0.5, -0.95], [-1, -0.2], [-0.72, 0.7], [0.2, 0.8]],
        [[1, -0.05], [0.1, -0.95], [-0.82, -0.55], [-1, 0.3], [-0.2, 0.92], [0.5, 0.55]],
        [[1, 0], [0.45, -0.6], [-0.25, -1], [-1, -0.45], [-0.8, 0.35], [-0.35, 0.95], [0.4, 0.62]],
        [[1, 0.1], [0.2, -0.7], [-0.7, -0.9], [-0.95, 0.1], [-0.55, 0.9], [0.3, 0.85]],
      ][form % 4].map(([x, y]) => [x * l, y * b]);
      const weg = () => { k.beginPath(); formen.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); };
      k.save();
      k.shadowColor = `rgba(${F.schein}, 0.95)`; k.shadowBlur = 15 * m;
      weg(); k.fillStyle = F.mitte; k.fill();
      k.restore();
      weg(); k.lineJoin = "round"; k.lineWidth = 5 * m; k.strokeStyle = "rgba(18, 0, 8, 0.9)"; k.stroke();
      const mx = -0.08 * l, my = 0.06 * b;
      formen.forEach(([x, y], i) => {
        const [x2, y2] = formen[(i + 1) % formen.length];
        const w = Math.atan2((y + y2) / 2 - my, ((x + x2) / 2 - mx) * 0.4);
        const h = 0.5 + 0.5 * Math.cos(w + 2.1);
        k.beginPath(); k.moveTo(mx, my); k.lineTo(x, y); k.lineTo(x2, y2); k.closePath();
        k.fillStyle = h > 0.72 ? F.hell : h > 0.34 ? F.mitte : F.dunkel; k.fill();
        k.lineWidth = Math.max(0.7, 0.9 * m); k.strokeStyle = "rgba(255, 235, 238, 0.65)"; k.stroke();
      });
      weg(); k.lineWidth = Math.max(1, 1.8 * m); k.strokeStyle = "#fff4f5"; k.stroke();
    });
  }

  function lanzeBild(innen) {
    const m = view.m, l = (innen ? 0.5 : 0.42) * K.R * m, b = 9.5 * m, F = RUBIN, rand = 22 * m;
    return bild(`lanze:${innen}`, l + rand * 2, b * 2 + rand * 2, (k, W, H) => {
      k.translate(rand, H / 2);
      // Innen steckt sie in der Nabe und zeigt nach aussen; vom Rand her umgekehrt.
      if (!innen) { k.translate(l, 0); k.scale(-1, 1); }
      const P = [[0, 0.62], [l * 0.86, 1], [l + 5 * m, 0], [l * 0.86, -1], [0, -0.62]];
      const weg = () => { k.beginPath(); P.forEach(([x, y], i) => (i ? k.lineTo(x, y * b) : k.moveTo(x, y * b))); k.closePath(); };
      k.save(); k.shadowColor = `rgba(${F.schein}, 0.9)`; k.shadowBlur = 16 * m; weg(); k.fillStyle = F.mitte; k.fill(); k.restore();
      weg(); k.lineJoin = "round"; k.lineWidth = 5 * m; k.strokeStyle = "rgba(18, 0, 8, 0.9)"; k.stroke();
      const lg = k.createLinearGradient(0, -b, 0, b);
      lg.addColorStop(0, F.hell); lg.addColorStop(0.3, F.mitte); lg.addColorStop(0.5, "#ff6d80"); lg.addColorStop(0.52, F.dunkel); lg.addColorStop(1, "#c1122e");
      weg(); k.fillStyle = lg; k.fill();
      for (let i = 1; i < 7; i += 1) { const x = (i / 7) * l; k.beginPath(); k.moveTo(x, -b * 0.9); k.lineTo(x + 7 * m, 0); k.lineTo(x, b * 0.9); k.lineWidth = Math.max(0.7, m); k.strokeStyle = "rgba(255, 220, 226, 0.4)"; k.stroke(); }
      weg(); k.lineWidth = Math.max(1, 1.8 * m); k.strokeStyle = "#fff0f2"; k.stroke();
    });
  }

  // Der Nachzug eines Zeigers: woher er kommt, also wohin er dreht.
  function faecherBild(innen) {
    const m = view.m, r0 = (innen ? 0.04 : 0.6) * K.R * m, r1 = (innen ? 0.5 : 1) * K.R * m, w = 0.62;
    return bild(`faecher:${innen}`, r1 + 4, r1 * Math.sin(w) + 4, (k, W, H) => {
      const n = 14;
      for (let i = 0; i < n; i += 1) {
        k.beginPath(); k.arc(0, 0, r1, (i / n) * w, ((i + 1) / n) * w + 0.004); k.arc(0, 0, r0, ((i + 1) / n) * w + 0.004, (i / n) * w, true); k.closePath();
        k.fillStyle = `rgba(255, 50, 80, ${(0.34 * Math.pow(1 - i / n, 1.6)).toFixed(3)})`; k.fill();
      }
    });
  }

  function kugelBild(r0, key) {
    const m = view.m, r = r0 * m, w = r * 3.4;
    return bild(`kugel:${key}`, w, w, (k, W) => {
      k.translate(W / 2, W / 2);
      const F = RUBIN;
      const hg = k.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.7);
      hg.addColorStop(0, `rgba(${F.schein}, 0.75)`); hg.addColorStop(1, `rgba(${F.schein}, 0)`);
      k.fillStyle = hg; k.beginPath(); k.arc(0, 0, r * 1.7, 0, TAU); k.fill();
      k.fillStyle = "rgba(18, 0, 8, 0.9)"; k.beginPath(); k.arc(0, 0, r * 1.1, 0, TAU); k.fill();
      const n = 9;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, h = 0.5 + 0.5 * Math.cos(a + 2.3);
        k.beginPath(); k.moveTo(Math.cos(a) * r, Math.sin(a) * r); k.lineTo(Math.cos(b) * r, Math.sin(b) * r); k.lineTo(Math.cos((a + b) / 2) * r * 0.5, Math.sin((a + b) / 2) * r * 0.5); k.closePath();
        k.fillStyle = h > 0.7 ? F.hell : h > 0.3 ? F.mitte : F.dunkel; k.fill();
        k.beginPath(); k.moveTo(Math.cos(a) * r, Math.sin(a) * r); k.lineTo(Math.cos((a + b) / 2) * r * 0.5, Math.sin((a + b) / 2) * r * 0.5); k.lineTo(Math.cos(a - Math.PI / n) * r * 0.5, Math.sin(a - Math.PI / n) * r * 0.5); k.closePath();
        k.fillStyle = h > 0.6 ? "#ff7587" : h > 0.25 ? "#d3142f" : "#a50c28"; k.fill();
      }
      const lg = k.createLinearGradient(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5);
      lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.5, "#ff8494"); lg.addColorStop(1, "#d3142f");
      k.fillStyle = lg; k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(Math.cos(((i + 0.5) / n) * TAU) * r * 0.52, Math.sin(((i + 0.5) / n) * TAU) * r * 0.52); k.closePath(); k.fill();
      k.lineWidth = Math.max(1, r * 0.07); k.strokeStyle = "#fff0f2"; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.stroke();
    });
  }

  function nabeBild() {
    const m = view.m, r = 15 * m;
    return bild("nabe", r * 3, r * 3, (k, W) => {
      k.translate(W / 2, W / 2);
      k.fillStyle = "rgba(10, 4, 6, 0.9)"; k.beginPath(); k.arc(0, 0, r * 1.25, 0, TAU); k.fill();
      const lg = k.createLinearGradient(-r, -r, r, r);
      lg.addColorStop(0, "#ffe7b0"); lg.addColorStop(0.5, "#c58a35"); lg.addColorStop(1, "#5b3510");
      k.fillStyle = lg; k.beginPath(); k.arc(0, 0, r * 1.05, 0, TAU); k.fill();
      k.fillStyle = "#3a1a08"; k.beginPath(); k.arc(0, 0, r * 0.66, 0, TAU); k.fill();
      const rg = k.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r * 0.58);
      rg.addColorStop(0, "#fff"); rg.addColorStop(0.4, "#ff6d80"); rg.addColorStop(1, "#a50c28");
      k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r * 0.56, 0, TAU); k.fill();
    });
  }

  // Die Marke am Rand: Hier kommt gleich etwas herein.
  function markeBild(spiegel) {
    const m = view.m, r = 17 * m, F = spiegel ? SILBER : RUBIN;
    return bild(`marke:${spiegel}`, r * 3.4, r * 3.4, (k, W) => {
      k.translate(W / 2, W / 2);
      const rg = k.createRadialGradient(0, 0, 0, 0, 0, r * 1.7);
      rg.addColorStop(0, `rgba(${F.schein}, 0.95)`); rg.addColorStop(0.4, `rgba(${F.schein}, 0.35)`); rg.addColorStop(1, `rgba(${F.schein}, 0)`);
      k.fillStyle = rg; k.fillRect(-W / 2, -W / 2, W, W);
      k.beginPath(); k.moveTo(r * 0.8, 0); k.lineTo(-r * 0.5, r * 0.62); k.lineTo(-r * 0.15, 0); k.lineTo(-r * 0.5, -r * 0.62); k.closePath();
      k.fillStyle = "#fff"; k.fill(); k.lineWidth = 2.4 * m; k.strokeStyle = F.mitte; k.stroke();
    });
  }

  function sternBild() {
    const m = view.m, r = 20 * m;
    return bild("stern", r * 2, r * 2, (k, W) => {
      k.translate(W / 2, W / 2);
      const rg = k.createRadialGradient(0, 0, 0, 0, 0, r);
      rg.addColorStop(0, "rgba(255, 255, 255, 0.95)"); rg.addColorStop(0.12, "rgba(255, 255, 255, 0.45)"); rg.addColorStop(0.4, "rgba(255, 255, 255, 0.08)"); rg.addColorStop(1, "rgba(255, 255, 255, 0)");
      k.fillStyle = rg;
      for (const w of [0, Math.PI / 2]) { k.save(); k.rotate(w); k.beginPath(); k.moveTo(-r, 0); k.quadraticCurveTo(0, -r * 0.09, r, 0); k.quadraticCurveTo(0, r * 0.09, -r, 0); k.fill(); k.restore(); }
      k.beginPath(); k.arc(0, 0, r * 0.4, 0, TAU); k.fill();
    });
  }

  // Alles auf Vorrat: Nichts wird erst gemalt, wenn es im Spiel erscheint.
  function vormalen() {
    perleBild("#ffc648", true);
    for (const G of GLAS) perleBild(G.bild, false);
    steinBild(); steinBild(true); sternBild(); nabeBild();
    for (let i = 0; i < 4; i += 1) { splitterBild(i, false); splitterBild(i, true); }
    for (const i of [true, false]) { lanzeBild(i); faecherBild(i); markeBild(i); }
    kugelBild(29, "pendel"); kugelBild(13, "kette");
  }

  // Ein vorgemaltes Bild, gedreht (w im Bild, im Uhrzeigersinn).
  function sprite(b, x, y, w = 0, alpha = 1, mass = 1) {
    if (alpha <= 0.01) return;
    const c = Math.cos(w) * mass, s = Math.sin(w) * mass;
    g.globalAlpha = alpha > 1 ? 1 : alpha;
    g.setTransform(c, s, -s, c, x + shX, y + shY);
    g.drawImage(b, -b.width / 2, -b.height / 2);
  }
  let shX = 0, shY = 0;
  const grund = () => { g.setTransform(1, 0, 0, 1, shX, shY); };

  // ---------------------------------------------------------------------------
  // Was sich bewegt
  // ---------------------------------------------------------------------------
  // Die Abbildungen im Bild, und wo jedes Spiegelbild gerade ist.
  const M = new Float64Array(32);
  const MA = new Float64Array(32);
  const orte = Array.from({ length: 8 }, () => ({ x: 0, y: 0, a: 1 }));
  let nb = 2;

  // Die Spur der Perle: die letzten Orte (Ringspeicher).
  const SPUR = 12;
  const spX = new Float64Array(SPUR), spY = new Float64Array(SPUR);
  let spN = 0, spT = 0;
  function spurLeeren() { spX.fill(state.ox); spY.fill(state.oy); }
  function spurTakt(dt) {
    spT += dt;
    if (spT < 0.016) return;
    spT = Math.min(0.016, spT - 0.016);
    spN = (spN + 1) % SPUR;
    spX[spN] = state.ox; spY[spN] = state.oy;
  }

  function orteStellen() {
    const S = state.S, st = S.st;
    nb = kern.abbildungen(st.k, kern.achse(st, state.ot / 1000), M);
    const u = wandel();
    const x = state.ox, y = state.oy;
    for (let j = 0; j < nb; j += 1) {
      const o = orte[j];
      o.x = M[j * 4] * x + M[j * 4 + 1] * y; o.y = M[j * 4 + 2] * x + M[j * 4 + 3] * y; o.a = 1;
    }
    if (u >= 1) return;
    // Bei der Verwandlung gleiten die alten Bilder an ihre neuen Plätze.
    const na = kern.abbildungen(S.alt.k, kern.achse(S.alt, S.altT / 1000), MA);
    const f = sanft((u - 0.1) / 0.5);
    for (let j = 1; j < nb; j += 1) {
      const o = orte[j], i = j < na ? j : j % na;
      const ax = MA[i * 4] * x + MA[i * 4 + 1] * y, ay = MA[i * 4 + 2] * x + MA[i * 4 + 3] * y;
      const ra = Math.hypot(ax, ay) || 1;
      // Auf dem Bogen um die Mitte, nicht quer hindurch.
      let d = Math.atan2(o.y, o.x) - Math.atan2(ay, ax);
      d -= TAU * Math.round(d / TAU);
      const w = Math.atan2(ay, ax) + d * f;
      o.x = Math.cos(w) * ra; o.y = Math.sin(w) * ra;
      if (j >= na) o.a = clamp(f * 3, 0, 1);
    }
  }

  // Jeder Ort einer Gefahr, an dem es splittern kann.
  const kp = { x: 0, y: 0 };
  function gefahrOrte(G, t, tu) {
    if (G.art === "splitter") { const s = (t - G.t0) * G.v; tu(G.x0 + G.dx * s, G.y0 + G.dy * s); } else if (G.art === "zeiger") {
      const w = G.phi + G.w * (t - G.t0);
      for (let i = 0; i < 4; i += 1) { const r = G.r0 + ((G.r1 - G.r0) * (i + 0.5)) / 4; tu(Math.cos(w) * r, Math.sin(w) * r); }
    } else if (G.art === "pendel") {
      const w = G.phi + Math.PI + kern.pendelWinkel(G, t);
      for (let i = 0; i < 3; i += 1) tu(G.px + Math.cos(w) * G.L, G.py + Math.sin(w) * G.L);
    } else if (G.art === "welle") {
      const r = 14 + G.v * (t - G.t0);
      for (const [a, b] of G.bogen) tu(Math.cos((a + b) / 2) * r, Math.sin((a + b) / 2) * r);
    } else if (G.art === "kette") {
      const s0 = (t - G.t0) * G.v;
      for (let i = 0; i < G.N; i += 1) { const s = s0 - i * G.ab; if (s < 0) break; kern.kettenPunkt(G, s, kp); tu(kp.x, kp.y); }
    }
  }

  function zeichneAchsen() {
    const st = state.S.st;
    const a = kern.achse(st, state.ot / 1000);
    const u = wandel();
    const R = K.R * view.m, cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    g.beginPath();
    for (let i = 0; i < st.k; i += 1) {
      const w = a + (Math.PI * i) / st.k, c = Math.cos(w) * R, s = -Math.sin(w) * R;
      g.moveTo(cx - c, cy - s); g.lineTo(cx + c, cy + s);
    }
    const f = u < 1 ? clamp((u - 0.4) * 2.5, 0, 1) : 1;
    g.lineWidth = Math.max(1, 3.2 * view.m); g.strokeStyle = `rgba(4, 4, 16, ${(0.4 * f).toFixed(3)})`; g.stroke();
    g.lineWidth = Math.max(1, 1.1 * view.m); g.strokeStyle = `rgba(255, 246, 224, ${((st.dreh ? 0.62 : 0.46) * f).toFixed(3)})`; g.stroke();
  }

  // Das Band: ein feiner Faden von Perle zu Perle, reihum. So sieht man die
  // Perlen als eine Figur, die sich öffnet und schliesst.
  function zeichneBand() {
    const st = state.S.st, u = wandel();
    if (u < 0.75) return;
    const a = kern.achse(st, state.ot / 1000);
    const r = Math.hypot(state.ox, state.oy);
    const s = Math.PI / st.k;
    const q = falte(state.ox, state.oy, st.k, a);
    const uu = Math.atan2(q.y, q.x);
    g.beginPath();
    for (let i = 0; i < 2 * st.k; i += 1) {
      const w = a + i * s + (i % 2 ? s - uu : uu);
      const x = X(Math.cos(w) * r), y = Y(Math.sin(w) * r);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
    g.lineWidth = Math.max(1, 1.4 * view.m);
    g.strokeStyle = `rgba(255, 244, 214, ${((state.endet ? 0.08 : 0.26) * sanft((u - 0.75) * 4)).toFixed(3)})`;
    g.stroke();
  }

  function zeichneStein() {
    const S = state.S, m = view.m;
    if (state.endet && state.zeit - state.endet > 0.3) return;
    if (S.i >= S.st.steine.length) return;
    const Q = S.st.steine[S.i];
    const da = state.ot < 0 ? sanft(1 + state.ot / 300) : 1;
    // Wo der übernächste liegt, glimmt schon ein Funke.
    const N = S.st.steine[S.i + 1];
    if (N && (S.n > 1 || !state.neuling) && state.ot > 0) sprite(steinBild(true), X(N.x), Y(N.y), 0, 0.34 + 0.12 * Math.sin(state.zeit * 3));
    if (da <= 0) return;
    const x = X(Q.x), y = Y(Q.y);
    const alt = clamp((S.seit + (state.phase === "bereit" ? 0 : state.rest)) / 260, 0, 1);
    const neu = S.lage === "lauf" && state.phase !== "bereit" ? 0.5 + 0.5 * sanft(alt) + 0.24 * Math.sin(alt * Math.PI) : 0.5 + 0.5 * da;
    sprite(steinBild(), x, y, 0, da, neu * (1 + 0.035 * Math.sin(state.zeit * 5)));
    const gl = (state.zeit * 0.7) % 1;
    if (gl < 0.4) sprite(sternBild(), x - 6 * m, y - 7 * m, gl, Math.sin((gl / 0.4) * Math.PI) * da, 0.9);
    grund();
    // Der Ring: was er noch wert ist.
    const rest = clamp(1 - S.seit / S.st.glanz, 0, 1);
    g.globalAlpha = da;
    g.lineCap = "round";
    g.beginPath(); g.arc(x, y, 31 * m, 0, TAU); g.lineWidth = 4.4 * m; g.strokeStyle = "rgba(4, 12, 20, 0.5)"; g.stroke();
    if (rest > 0.01) {
      g.beginPath(); g.arc(x, y, 31 * m, -Math.PI / 2, -Math.PI / 2 + TAU * rest);
      g.lineWidth = 2.8 * m; g.strokeStyle = "#8dffe0"; g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Wie sichtbar etwas ist, das über den Rand hereinkommt.
  const amRand = (x, y) => clamp((1.1 - Math.hypot(x, y) / K.R) * 7, 0, 1);

  function zeichneGefahren() {
    const S = state.S, st = S.st, m = view.m;
    // Was am Anfang einer Stufe kommt, meldet sich schon, während das Glas
    // sich beruhigt.
    if (state.ot < -500) return;
    const t = state.ot / 1000;
    const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    for (const G of st.G) {
      if (t < G.an || t > G.t1) continue;
      // Nach dem Ende bleibt nur stehen, was getroffen hat.
      if (state.endet && state.zeit - state.endet > 0.12 && G !== S.G) continue;
      const warn = t < G.t0 ? clamp((t - G.an) / (G.t0 - G.an), 0, 1) : 1;
      const spiegel = G.spiegel;
      const mal = spiegel ? nb : 1;
      if (G.art === "splitter") {
        const s = Math.max(0, t - G.t0) * G.v, lang = (G.t1 - G.t0) * G.v;
        for (let j = 0; j < mal; j += 1) {
          const a = M[j * 4], b = M[j * 4 + 1], c = M[j * 4 + 2], d = M[j * 4 + 3];
          const dx = a * G.dx + b * G.dy, dy = c * G.dx + d * G.dy, x0 = a * G.x0 + b * G.y0, y0 = c * G.x0 + d * G.y0;
          // Die Bahn: fein, damit man lesen kann, wo sie durchgeht.
          const ein = Math.max(s, lang * 0.5 - 0.5 * Math.sqrt(Math.max(0, lang * lang - 4 * (x0 * x0 + y0 * y0 - K.R * K.R))));
          const weit = Math.min(lang - (ein > s ? ein : lang * 0.07), ein + (t < G.t0 ? warn * lang : lang));
          grund();
          if (weit > ein) {
            g.beginPath(); g.moveTo(X(x0 + dx * ein), Y(y0 + dy * ein)); g.lineTo(X(x0 + dx * weit), Y(y0 + dy * weit));
            g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = spiegel ? `rgba(255, 130, 225, ${(0.3 * warn).toFixed(3)})` : `rgba(255, 110, 130, ${(0.4 * warn).toFixed(3)})`; g.stroke();
          }
          if (t < G.t0 + 0.12) {
            const e = Math.min(ein, lang * 0.12);
            sprite(markeBild(Boolean(spiegel)), X(x0 + dx * e), Y(y0 + dy * e), -Math.atan2(dy, dx), clamp((t - G.an) * 6, 0, 1) * clamp((G.t0 + 0.12 - t) * 8, 0, 1), 0.85 + 0.2 * Math.sin(t * 16));
          }
          if (t >= G.t0) {
            const x = x0 + dx * s, y = y0 + dy * s;
            sprite(splitterBild(G.form, Boolean(spiegel)), X(x), Y(y), -Math.atan2(dy, dx) + 0.06 * Math.sin(t * 5 + G.dreh), amRand(x, y));
          }
        }
      } else if (G.art === "zeiger") {
        const w = -(G.phi + G.w * (t - G.t0));
        const auf = sanft(warn);
        const f = faecherBild(G.innen);
        g.globalAlpha = 0.35 + 0.65 * auf;
        g.setTransform(Math.cos(w), Math.sin(w), -Math.sin(w), Math.cos(w), cx + shX, cy + shY);
        if (G.w < 0) g.scale(1, -1);
        g.drawImage(f, 0, 0);
        const b = lanzeBild(G.innen);
        g.setTransform(Math.cos(w), Math.sin(w), -Math.sin(w), Math.cos(w), cx + shX, cy + shY);
        g.globalAlpha = warn < 1 ? 0.25 + 0.4 * Math.abs(Math.sin(warn * 9)) : 1;
        const rand = 22 * m;
        if (G.innen) { g.scale(0.3 + 0.7 * auf, 1); g.drawImage(b, -rand, -b.height / 2); } else { const L = 0.42 * K.R * m; g.translate((1 - auf) * L * 0.8, 0); g.drawImage(b, G.r0 * m - rand, -b.height / 2); }
        if (G.innen) sprite(nabeBild(), cx, cy, w, 1);
      } else if (G.art === "pendel") {
        const w = G.phi + Math.PI + kern.pendelWinkel(G, t);
        const x = G.px + Math.cos(w) * G.L, y = G.py + Math.sin(w) * G.L;
        grund();
        g.globalAlpha = 1;
        // Der Bogen, auf dem es schwingt.
        g.beginPath(); g.arc(X(G.px), Y(G.py), G.L * m, -(G.phi + Math.PI) - G.A, -(G.phi + Math.PI) + G.A);
        g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = `rgba(255, 110, 130, ${(0.32 * warn).toFixed(3)})`; g.stroke();
        g.beginPath(); g.moveTo(X(G.px), Y(G.py)); g.lineTo(X(x), Y(y));
        g.lineWidth = 3.4 * m; g.strokeStyle = "rgba(24, 12, 4, 0.75)"; g.stroke();
        g.lineWidth = 1.6 * m; g.strokeStyle = "#e9bd6c"; g.stroke();
        sprite(nabeBild(), X(G.px), Y(G.py), 0, 1, 0.75);
        sprite(kugelBild(29, "pendel"), X(x), Y(y), -w, warn < 1 ? 0.3 + 0.4 * Math.abs(Math.sin(warn * 9)) : 1);
      } else if (G.art === "welle") zeichneWelle(G, t, warn, cx, cy);
      else if (G.art === "kette") {
        grund();
        const lang = (G.t1 - G.t0) * G.v;
        g.beginPath();
        for (let i = 0; i <= 26; i += 1) {
          const s = (i / 26) * (2 * Math.sqrt(G.x0 * G.x0 + G.y0 * G.y0)) * (t < G.t0 ? warn : 1);
          kern.kettenPunkt(G, s, kp);
          if (Math.hypot(kp.x, kp.y) > K.R) { if (i > 13) break; continue; }
          if (i) g.lineTo(X(kp.x), Y(kp.y)); else g.moveTo(X(kp.x), Y(kp.y));
        }
        g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = `rgba(255, 110, 130, ${(0.36 * warn).toFixed(3)})`; g.stroke();
        if (t < G.t0 + 0.12) { kern.kettenPunkt(G, lang * 0.1, kp); const f = Math.min(1, (K.R * 1.0) / (Math.hypot(kp.x, kp.y) || 1)); sprite(markeBild(false), X(kp.x * f), Y(kp.y * f), -Math.atan2(G.dy, G.dx), clamp((t - G.an) * 6, 0, 1), 0.85 + 0.2 * Math.sin(t * 16)); }
        const s0 = (t - G.t0) * G.v;
        for (let i = 0; i < G.N; i += 1) {
          const s = s0 - i * G.ab;
          if (s < 0) break;
          kern.kettenPunkt(G, s, kp);
          sprite(kugelBild(13, "kette"), X(kp.x), Y(kp.y), t * 2 + i, amRand(kp.x, kp.y));
        }
      }
    }
    g.globalAlpha = 1;
    grund();
  }

  function zeichneWelle(G, t, warn, cx, cy) {
    const m = view.m;
    grund();
    g.lineCap = "round";
    if (t < G.t0) {
      // Vorboten: Der Ring glüht in der Mitte auf, und feine Strahlen
      // zeigen, wo er offen ist.
      g.beginPath();
      for (const [a, b] of G.bogen) {
        for (const w of [a, b]) { g.moveTo(cx + Math.cos(w) * 26 * m, cy - Math.sin(w) * 26 * m); g.lineTo(cx + Math.cos(w) * K.R * 0.97 * m * warn, cy - Math.sin(w) * K.R * 0.97 * m * warn); }
      }
      g.lineWidth = Math.max(1, 1.6 * m); g.strokeStyle = `rgba(255, 120, 140, ${(0.38 * warn).toFixed(3)})`; g.stroke();
    }
    const r = (14 + G.v * Math.max(0, t - G.t0)) * m * (t < G.t0 ? 0.5 + 0.5 * warn : 1);
    const al = t < G.t0 ? 0.3 + 0.5 * Math.abs(Math.sin(warn * 8)) : clamp((1.09 - r / (K.R * m)) * 9, 0, 1);
    if (al <= 0) return;
    g.globalAlpha = al;
    // Die Enden rund – um ihre Rundung kürzer, damit das Bild nicht über das
    // hinausgeht, was zählt.
    const halb = Math.min(0.3, (G.r * m) / Math.max(r, 1));
    for (const [breit, farbe] of [[21, "rgba(18, 0, 8, 0.75)"], [15, "#ff2e4a"], [5, "#ffd9de"]]) {
      g.beginPath();
      for (const [a, b] of G.bogen) {
        const a2 = a + halb, b2 = Math.max(a2 + 0.001, b - halb);
        g.moveTo(cx + Math.cos(a2) * r, cy - Math.sin(a2) * r);
        g.arc(cx, cy, r, -a2, -b2, true);
      }
      g.lineWidth = breit * m; g.strokeStyle = farbe; g.stroke();
    }
    g.globalAlpha = 1;
  }

  function zeichnePerlen() {
    const S = state.S, m = view.m;
    const farbe = glasVon(S.st.n).bild;
    const tot = state.endet ? clamp((state.zeit - state.endet) * 2.2, 0, 1) : 0;
    const dunkel = state.endet && state.grund === "dunkel";
    // Die Spuren: für jedes Bild dieselbe, gespiegelt.
    if (wandel() >= 1 && !state.endet && state.phase !== "bereit") {
      grund();
      g.lineCap = "round"; g.lineJoin = "round";
      for (let teilS = 0; teilS < 3; teilS += 1) {
        for (let ich = 0; ich < 2; ich += 1) {
          g.beginPath();
          for (let j = ich ? 0 : 1; j < (ich ? 1 : nb); j += 1) {
            for (let i = teilS * 3; i <= teilS * 3 + 3; i += 1) {
              const q = (spN - i + SPUR * 2) % SPUR;
              const px = i ? spX[q] : state.ox, py = i ? spY[q] : state.oy;
              const x = X(M[j * 4] * px + M[j * 4 + 1] * py), y = Y(M[j * 4 + 2] * px + M[j * 4 + 3] * py);
              if (i === teilS * 3) g.moveTo(x, y); else g.lineTo(x, y);
            }
          }
          g.lineWidth = (17 - teilS * 5) * m;
          g.strokeStyle = ich ? `rgba(255, 206, 96, ${0.4 - teilS * 0.12})` : hex2(farbe, 0.26 - teilS * 0.08);
          g.stroke();
        }
      }
    }
    for (let j = nb - 1; j >= 0; j -= 1) {
      const o = orte[j];
      const b = j === 0 ? perleBild("#ffc648", true) : perleBild(farbe, false);
      const getroffen = state.endet && !dunkel && j === S.wer;
      let al = o.a * (dunkel ? 1 - tot * 0.85 : 1);
      if (state.endet && !dunkel) al *= getroffen ? 1 : 1 - tot * 0.8;
      if (al <= 0) continue;
      g.globalAlpha = al;
      // Mit der Spiegelung selbst aufgelegt: Auch das Glanzlicht ist gespiegelt.
      const a1 = M[j * 4], b1 = M[j * 4 + 1], c1 = M[j * 4 + 2], d1 = M[j * 4 + 3];
      const puls = getroffen ? 1 + 0.5 * tot : 1 + 0.03 * Math.sin(state.zeit * 4);
      g.setTransform(a1 * puls, -c1 * puls, -b1 * puls, d1 * puls, X(o.x) + shX, Y(o.y) + shY);
      g.drawImage(b, -b.width / 2, -b.height / 2);
    }
    g.globalAlpha = 1;
    grund();
  }

  // Die Risse: von der getroffenen Perle aus, in jedem Sektor gespiegelt.
  let risse = null;
  function risseBauen() {
    const S = state.S;
    risse = [];
    for (let i = 0; i < 9; i += 1) {
      let w = ((i + Math.random() * 0.7) / 9) * TAU, x = S.x, y = S.y;
      const P = [[x, y]];
      let ast = null;
      for (let s = 0; s < 9; s += 1) {
        const l = 20 + Math.random() * 46;
        w += (Math.random() - 0.5) * 0.9;
        x += Math.cos(w) * l; y += Math.sin(w) * l;
        const r = Math.hypot(x, y);
        if (r > K.R) { P.push([(x / r) * K.R, (y / r) * K.R]); break; }
        P.push([x, y]);
        if (!ast && s > 1 && Math.random() < 0.5) ast = [[x, y], [x + Math.cos(w + 0.9) * 50, y + Math.sin(w + 0.9) * 50], [x + Math.cos(w + 0.7) * 95, y + Math.sin(w + 0.7) * 95]].filter(([a, b]) => Math.hypot(a, b) < K.R);
      }
      risse.push(P);
      if (ast && ast.length > 1) risse.push(ast);
    }
    // Und Glas, das herausfällt.
    const F = glasVon(S.st.n).f;
    const n = kern.abbildungen(S.st.k, kern.achse(S.st, S.t / 1000), M);
    for (let j = 0; j < n; j += 1) {
      const px = M[j * 4] * S.x + M[j * 4 + 1] * S.y, py = M[j * 4 + 2] * S.x + M[j * 4 + 3] * S.y;
      funken(px, py, j === S.wer ? 26 : Math.round(64 / n), j === S.wer ? ROT : F, j === S.wer ? 1.6 : 1.3, 1);
    }
    ring(S.wo.x, S.wo.y, "255, 90, 110", 150, 0.55, 8);
  }

  function zeichneRisse() {
    if (!state.endet || !risse || state.grund === "dunkel") return;
    const t = state.zeit - state.endet;
    const weit = clamp(t / 0.32, 0, 1);
    const al = clamp(1.6 - t * 1.1, 0, 1);
    if (al <= 0) return;
    const m = view.m;
    grund();
    g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath();
    for (let j = 0; j < nb; j += 1) {
      const a = M[j * 4], b = M[j * 4 + 1], c = M[j * 4 + 2], d = M[j * 4 + 3];
      for (const P of risse) {
        const bis = 1 + (P.length - 1) * weit;
        for (let i = 0; i < P.length && i < bis; i += 1) {
          let [x, y] = P[i];
          if (i > bis - 1 && i > 0) { const f = bis - i; x = P[i - 1][0] + (x - P[i - 1][0]) * f; y = P[i - 1][1] + (y - P[i - 1][1]) * f; }
          const xx = X(a * x + b * y), yy = Y(c * x + d * y);
          if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy);
        }
      }
    }
    g.globalAlpha = al;
    g.lineWidth = 4.5 * m; g.strokeStyle = "rgba(4, 2, 14, 0.6)"; g.stroke();
    g.lineWidth = Math.max(1, 1.8 * m); g.strokeStyle = "#ffffff"; g.stroke();
    g.globalAlpha = 1;
  }

  // Wer getroffen wurde: ein roter Reif um genau diese Perle, bis zur Tafel.
  function zeichneTreffer() {
    if (!state.endet || !risse || state.grund === "dunkel") return;
    const t = state.zeit - state.endet, m = view.m;
    const x = X(state.S.wo.x), y = Y(state.S.wo.y);
    const r = (34 + 60 * Math.pow(1 - clamp(t / 0.25, 0, 1), 2)) * m;
    grund();
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.lineWidth = 8 * m; g.strokeStyle = "rgba(20, 0, 8, 0.8)"; g.stroke();
    g.lineWidth = 4.5 * m; g.strokeStyle = Math.sin(t * 22) > -0.3 ? "#ff3b55" : "#ffffff"; g.stroke();
  }

  function zeichneTeile() {
    const m = view.m;
    grund();
    for (const p of state.teile) {
      if (p.t >= p.leben) continue;
      const a = 1 - p.t / p.leben;
      g.globalAlpha = a > 0.5 ? 1 : a * 2;
      g.fillStyle = p.farbe;
      const r = Math.max(1, p.r * m), x = X(p.x), y = Y(p.y);
      if (p.art) {
        const c = Math.cos(p.w) * r, s = Math.sin(p.w) * r, f = Math.cos(p.w * 1.7);
        g.beginPath(); g.moveTo(x + c, y + s); g.lineTo(x - s * f, y + c * f); g.lineTo(x - c * 0.7, y - s * 0.7); g.fill();
      } else g.fillRect(x - r / 2, y - r / 2, r, r);
    }
    g.globalAlpha = 1;
    for (const W of state.wellen) {
      const k = W.t / W.dauer;
      g.beginPath();
      g.arc(X(W.x), Y(W.y), Math.max(1, (18 + (W.r1 - 18) * (1 - (1 - k) * (1 - k))) * m), 0, TAU);
      g.strokeStyle = `rgba(${W.farbe}, ${(0.8 * (1 - k)).toFixed(3)})`;
      g.lineWidth = Math.max(1, W.breit * m * (1 - k * 0.6));
      g.stroke();
    }
    const d = view.dpr;
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const z of state.zettel) {
      const k = z.t / 1.1;
      g.font = schrift(20);
      g.globalAlpha = clamp(1.8 - k * 1.8, 0, 1);
      const x = X(z.x * 0.9), y = Y(z.y * 0.9) - (24 + k * 26) * d;
      g.lineWidth = 4 * d; g.strokeStyle = "rgba(2, 14, 16, 0.85)"; g.strokeText(z.text, x, y);
      g.fillStyle = "#b9ffe9"; g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  const SERIF = `"Palatino Linotype", Palatino, "Book Antiqua", "Iowan Old Style", Georgia, serif`;
  const schrift = (px, gewicht = 800) => `${gewicht} ${Math.round(px * view.dpr)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const serif = (px, gewicht = 700) => `${gewicht} ${Math.round(px * view.dpr)}px ${SERIF}`;

  // Auf dem Ring oben die Fassungen für die Steine der Stufe; innen am Ring
  // ein Lichtbogen: wie lange das Licht noch reicht.
  function zeichneRing() {
    const S = state.S, m = view.m;
    if (state.phase === "bereit") return;
    grund();
    const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    const u = wandel();
    const st = u < 0.3 ? S.alt : S.st;
    const voll = u < 0.3 ? st.steine.length : S.i;
    const n = st.steine.length;
    const w0 = 0.1;
    for (let i = 0; i < n; i += 1) {
      const w = Math.PI / 2 + ((n - 1) / 2 - i) * w0;
      const x = cx + Math.cos(w) * K.R * 1.045 * m, y = cy - Math.sin(w) * K.R * 1.045 * m;
      g.beginPath(); g.arc(x, y, 10.5 * m, 0, TAU); g.fillStyle = "rgba(24, 12, 4, 0.92)"; g.fill();
      g.lineWidth = Math.max(1, 1.4 * m); g.strokeStyle = "rgba(255, 226, 160, 0.75)"; g.stroke();
      if (i < voll) sprite(steinBild(true), x, y, 0, 1, u < 0.3 ? 1 + 0.4 * Math.sin((u / 0.3) * Math.PI) : 1);
      grund();
    }
    const f = clamp(S.licht / S.st.licht, 0, 1);
    if (f < 1 && f > 0 && !state.endet) {
      const knapp = f < 0.34;
      const r = K.R * 0.985 * m;
      g.beginPath(); g.arc(cx, cy, r, Math.PI / 2 - Math.PI * f, Math.PI / 2 + Math.PI * f);
      g.lineCap = "round";
      g.lineWidth = (knapp ? 5 : 3) * m;
      g.strokeStyle = knapp ? `rgba(255, 120, 80, ${0.6 + 0.4 * Math.sin(state.zeit * 14)})` : "rgba(255, 222, 150, 0.6)";
      g.stroke();
    }
  }

  function text(t, x, y, px, farbe, alpha, serifen = false) {
    g.globalAlpha = clamp(alpha, 0, 1);
    g.font = serifen ? serif(px) : schrift(px, 700);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = Math.max(3, px * 0.22) * view.dpr; g.strokeStyle = "rgba(6, 3, 16, 0.78)"; g.strokeText(t, x, y);
    g.fillStyle = farbe; g.fillText(t, x, y);
    g.globalAlpha = 1;
  }

  // Bei der Verwandlung steht in der Mitte, welche Stufe kommt und was neu ist.
  function zeichneAnsage() {
    const S = state.S;
    if (state.phase === "bereit" || !S.alt || state.endet) return;
    const t = state.ot + K.KLACK * K.TAKT_MS;
    const lang = K.KLACK * K.TAKT_MS + 250;
    if (t > lang) return;
    const a = clamp((t - 120) / 160, 0, 1) * clamp((lang - t) / 260, 0, 1);
    const gr = clamp(view.s * K.R * 0.17, 26, 62);
    const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    const mass = 1 + 0.25 * (1 - sanft((t - 120) / 260));
    text(`Stufe ${S.n}`, cx, cy - gr * 0.3 * view.dpr, gr * mass, "#ffe9b4", a, true);
    const neu = NEUES[S.st.neu];
    if (neu) text(neu, cx, cy + gr * 0.62 * view.dpr, clamp(gr * 0.42, 15, 24), "#ffffff", a);
  }

  // Für Neue, am Ort: was wem gehört.
  function zeichneHinweise() {
    const S = state.S;
    if (!state.neuling || S.n > 2 || state.endet || state.phase === "zuschauen" || state.ot < 0) return;
    const d = view.dpr, m = view.m;
    const px = clamp(view.s * 26, 13, 17);
    grund();
    if (S.n === 1 && S.i < 2 && state.ot < 9000) {
      const a = state.phase === "bereit" ? 0 : clamp(state.ot / 300, 0, 1);
      if (S.i === 0) text("du", X(orte[0].x), Y(orte[0].y) + 30 * m + 8 * d, px, "#ffe08a", a);
      text(S.i === 0 ? "dein Spiegelbild" : "zählt auch!", X(orte[1].x), Y(orte[1].y) + 30 * m + 8 * d, px, glasVon(1).bild, a);
    }
    const G = S.st.G[0];
    if (S.n === 1 && G && state.ot / 1000 > G.an && state.ot / 1000 < G.t0 + 1.3) text("Scherben: Keine Perle darf sie berühren", view.cx * d, Y(-K.R * 0.72), px, "#ffb3bd", clamp((state.ot / 1000 - G.an) * 5, 0, 1));
  }

  // Die Gegner (Platz 1, Bestmarke, im Live-Modus die anderen): ein kleines
  // Licht mit Namen aussen am Ring, in der Richtung, in der ihre Perle
  // steht – im Rund selbst hielte man sie für ein Spiegelbild.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const da = window.LernappGeist?.orte?.(gegner) || [];
    if (!da.length) return;
    const m = view.m;
    const liste = [];
    grund();
    da.forEach((o) => {
      // Wem zugeschaut wird, der steht schon da – als die Perle selbst; sein
      // Name steht darüber.
      if (o.ziel) liste.push({ ...o, sx: X(state.ox) / view.dpr, sy: Y(state.oy) / view.dpr - 20 * view.s });
      if (o.ziel) return;
      g.globalAlpha = clamp(o.blass ?? 1, 0, 1);
      const l = Math.hypot(o.a, o.b) || 1;
      const x = X((o.a / l) * K.R * 1.045), y = Y((o.b / l) * K.R * 1.045);
      g.beginPath(); g.arc(x, y, Math.max(3, 7 * m), 0, TAU);
      g.fillStyle = o.farbe || "#ffffff"; g.fill();
      g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = "rgba(20, 8, 4, 0.8)"; g.stroke();
      liste.push({ ...o, sx: x / view.dpr, sy: Y((o.b / l) * K.R) / view.dpr });
    });
    g.globalAlpha = 1;
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, liste, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, view.pw, view.ph);
    const a = state.ruck * state.ruck * 9 * view.dpr;
    shX = a ? (Math.random() - 0.5) * a : 0; shY = a ? (Math.random() - 0.5) * a : 0;
    glas?.zeichnen();
    orteStellen();
    grund();
    zeichneAchsen();
    zeichneBand();
    zeichneStein();
    if (state.endet) zeichneRisse();
    zeichneGefahren();
    zeichnePerlen();
    zeichneTreffer();
    zeichneTeile();
    zeichneRing();
    zeichneGeister();
    zeichneAnsage();
    zeichneHinweise();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
