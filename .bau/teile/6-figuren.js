
  // ---------------------------------------------------------------------------
  // Vorgemaltes: Geister, Glocke, Fackeln, Licht – einmal in Bildpunkten gemalt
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
  // Ein Bild in Einheiten: bw × bh gross, der Fuss bei (bw / 2, bh − fuss).
  function einheitBild(key, bw, bh, fuss, malen) {
    const m = view.m;
    const b = bild(`${key}:${view.mk}`, bw * m, bh * m, (k) => {
      k.scale(m, m);
      k.translate(bw / 2, bh - fuss);
      k.lineJoin = "round"; k.lineCap = "round";
      malen(k);
    });
    b.fx = (bw / 2) * m; b.fy = (bh - fuss) * m;
    return b;
  }

  const TINTE = "#0b0a26", KALT = "#7dffe6", KALT2 = "#25b8a6", BEIN = "#f4dfae", ROT = "#e03524", GLUT = "#ffb52e";
  // Umriss, Tinte, Fläche – so steht jede Figur klar vor dem Schnee.
  function druck(k, pfad, farbe, rand = KALT, dick = 1.15) {
    k.beginPath(); pfad();
    if (rand) { k.strokeStyle = rand; k.lineWidth = dick; k.stroke(); }
    k.strokeStyle = TINTE; k.lineWidth = 0.72; k.stroke();
    k.fillStyle = farbe; k.fill();
  }
  function kerben(k, farbe, liste) {
    k.fillStyle = farbe;
    k.beginPath();
    for (const q of liste) kerbe(k, q[0], q[1], q[2], q[3], q[4], q[5] || 0);
    k.fill();
  }
  function auge(k, x, y, r, farbe = GLUT, weit = 1) {
    k.fillStyle = TINTE;
    k.beginPath(); k.ellipse(x, y, r * 1.15, r * weit, 0, 0, TAU); k.fill();
    k.fillStyle = farbe;
    k.beginPath(); k.arc(x, y, r * 0.52, 0, TAU); k.fill();
    k.fillStyle = "#fff6d0";
    k.beginPath(); k.arc(x - r * 0.12, y - r * 0.15, r * 0.2, 0, TAU); k.fill();
  }

  function geistBild(art, i) {
    if (art === "irr") {
      return einheitBild(`irr${i}`, 12, 15, 1.6, (k) => {
        const p = (i / 8) * TAU, w1 = Math.sin(p) * 1.1, w2 = Math.sin(p + 1.7) * 1.4, w3 = Math.cos(p) * 0.6;
        druck(k, () => {
          k.moveTo(0, 0.2);
          k.bezierCurveTo(3.4, 0.2, 4.2, -3.2, 3.1, -5.6);
          k.bezierCurveTo(2.7, -7, 3.6, -7.9, 3.2 + w3, -9.2);
          k.bezierCurveTo(2, -8.6, 1.5, -8, 1.2, -7.6);
          k.bezierCurveTo(1.6, -9.4, 0.8, -10.8, w2, -12.4);
          k.bezierCurveTo(-0.4 + w1 * 0.3, -10.4, -1.5, -9.6, -1.5, -7.9);
          k.bezierCurveTo(-1.9, -8.4, -2.4, -8.7, -3.2 - w3, -9);
          k.bezierCurveTo(-2.9, -7.6, -3.2, -6.6, -3.4, -5.4);
          k.bezierCurveTo(-4.2, -2.8, -3.2, 0.2, 0, 0.2);
        }, "#3fe3cc");
        k.fillStyle = "#c9fff3";
        k.beginPath();
        k.moveTo(0, -0.7);
        k.bezierCurveTo(2.3, -0.7, 2.9, -3.2, 2.1, -5);
        k.bezierCurveTo(1.6, -6.3, 0.9, -7.2, 0.5 + w2 * 0.5, -9.2);
        k.bezierCurveTo(-0.4, -7.4, -1.7, -6.6, -2.2, -5);
        k.bezierCurveTo(-2.9, -3, -2.2, -0.7, 0, -0.7);
        k.fill();
        kerben(k, "#128d86", [[2.9, -1, 2.6, -6, 0.22, 0.4], [-2.9, -1.2, -2.7, -5.8, 0.22, -0.4], [0.9, -5.6, 0.6 + w2 * 0.4, -9.4, 0.2, 0.3], [-0.9, -5.8, -0.7, -8.4, 0.18, -0.2]]);
        auge(k, -1.05, -3.7, 0.92, "#ff6a1f", 1.35); auge(k, 1.15, -3.7, 0.92, "#ff6a1f", 1.35);
        k.fillStyle = TINTE; k.beginPath(); k.ellipse(0.05, -1.7, 0.6, 0.72 + w3 * 0.3, 0, 0, TAU); k.fill();
      });
    }
    if (art === "hetz") {
      return einheitBild(`hetz${i}`, 13, 10, 1.4, (k) => {
        const p = (i / 6) * TAU, a = Math.sin(p), b = Math.sin(p + 2.2), hub = -Math.abs(Math.cos(p)) * 0.9;
        k.translate(0, hub);
        const bein = (x, s, l) => { k.beginPath(); k.moveTo(x, -2.6); k.quadraticCurveTo(x + s * 1.2, -1.2, x + s * 2.4, l); k.strokeStyle = KALT; k.lineWidth = 1.7; k.stroke(); k.strokeStyle = "#17225c"; k.lineWidth = 0.95; k.stroke(); };
        bein(-2.6, a, -hub * 0.7); bein(-1.9, -a * 0.8, -hub * 0.9); bein(2.2, b, -hub * 0.7); bein(2.9, -b * 0.8, -hub * 0.9);
        druck(k, () => {
          k.moveTo(5.9, -4.1);
          k.lineTo(4.3, -5.3); k.lineTo(4.5, -7.4); k.lineTo(3.2, -5.9); k.lineTo(2.4, -7.1); k.lineTo(2, -5.4);
          k.lineTo(0.9, -6.2); k.lineTo(0.2, -5); k.lineTo(-1, -5.9); k.lineTo(-1.6, -4.8); k.lineTo(-3, -5.4); k.lineTo(-3.2, -4.4);
          k.quadraticCurveTo(-4.8, -5.4 - a * 0.5, -5.9, -7 - a);
          k.quadraticCurveTo(-5.6, -3.8, -3.8, -2.4);
          k.quadraticCurveTo(-0.6, -1.6, 2.2, -2.2);
          k.quadraticCurveTo(3.6, -2, 4.4, -2.8); k.lineTo(6.1, -3);
          k.closePath();
        }, "#22307c");
        kerben(k, "#6f8bff", [[-3.2, -3.6, -0.6, -4.2, 0.2, 0.2], [-1, -2.6, 1.6, -3, 0.18], [0.2, -4.2, 2.2, -4.6, 0.2], [2.6, -3, 3.6, -5, 0.18, 0.2]]);
        auge(k, 4.1, -4.5, 0.72, "#ff5a1f");
        kerben(k, BEIN, [[4.6, -3.2, 5, -2.5, 0.22], [5.3, -3.2, 5.6, -2.6, 0.2]]);
      });
    }
    if (art === "maske") {
      return einheitBild(`maske${i}`, 16, 17, 1.8, (k) => {
        const z = wuerfel(31);
        // Zotteln
        const fell = [];
        const n = 26;
        for (let j = 0; j < n; j += 1) { const w = -Math.PI * 0.5 + ((j + 0.5) / n) * TAU, r = (j % 2 ? 6.4 : 4.9) + z() * 0.7, sy = Math.sin(w); fell.push([Math.cos(w) * r * 0.86, -6.4 + sy * r * (sy > 0 ? 1.12 : 0.96)]); }
        druck(k, () => { fell.forEach(([x, y], j) => (j ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); }, "#3a1a2b");
        const q = [];
        for (let j = 0; j < 30; j += 1) { const w = z() * TAU, r0 = 3.4 + z() * 0.7, r1 = r0 + 1 + z() * 1.6; q.push([Math.cos(w) * r0 * 0.86, -6.4 + Math.sin(w) * r0, Math.cos(w + 0.1) * r1 * 0.86, -6.4 + Math.sin(w + 0.1) * r1 * 1.04, 0.16 + z() * 0.12]); }
        kerben(k, "#c9823b", q);
        // Hörner
        for (const s of [-1, 1]) druck(k, () => { k.moveTo(s * 1.6, -10); k.quadraticCurveTo(s * 3.6, -11.2, s * 3.6, -14); k.quadraticCurveTo(s * 1.6, -13, s * 0.7, -10.4); k.closePath(); }, BEIN, null);
        // Das Gesicht aus Holz
        druck(k, () => {
          k.moveTo(0, -11.2); k.bezierCurveTo(3.4, -11.3, 4, -8.6, 3.5, -6.2); k.bezierCurveTo(3.1, -3.6, 1.8, -1.6, 0, -1.4); k.bezierCurveTo(-1.8, -1.6, -3.1, -3.6, -3.5, -6.2); k.bezierCurveTo(-4, -8.6, -3.4, -11.3, 0, -11.2);
        }, i ? "#ffcf7a" : "#ecc98a", null);
        kerben(k, "#7b3a1c", [[-2.6, -10, -0.4, -9.2, 0.3, -0.5], [2.6, -10, 0.4, -9.2, 0.3, 0.5], [-3.1, -6, -1.6, -4.6, 0.2, 0.4], [3.1, -6, 1.6, -4.6, 0.2, -0.4], [-3.2, -7.2, -2.4, -4.6, 0.16], [3.2, -7.2, 2.4, -4.6, 0.16], [-0.9, -10.9, -0.7, -9.6, 0.14], [0.8, -10.9, 0.7, -9.7, 0.14]]);
        // Die Nase
        k.fillStyle = "#b9602a"; k.beginPath(); k.moveTo(-0.5, -8.4); k.lineTo(0.5, -8.4); k.lineTo(1.1, -5.7); k.quadraticCurveTo(0, -5, -1.1, -5.7); k.closePath(); k.fill();
        kerben(k, "#fff0c4", [[-0.1, -8.2, -0.5, -5.9, 0.16]]);
        auge(k, -1.75, -7.7, 1.02, i ? "#ff3b1f" : GLUT, 0.86); auge(k, 1.75, -7.7, 1.02, i ? "#ff3b1f" : GLUT, 0.86);
        // Das Maul
        const m = i ? 1.6 : 0.62;
        k.fillStyle = ROT; k.beginPath(); k.ellipse(0, -3.8, 2.25, m + 0.42, 0, 0, TAU); k.fill();
        k.fillStyle = TINTE; k.beginPath(); k.ellipse(0, -3.8, 1.85, m, 0, 0, TAU); k.fill();
        k.fillStyle = "#fff3d0";
        for (const [x, w0, o] of [[-1.25, 0.5, 1], [-0.3, 0.55, 1], [0.75, 0.6, 1], [-0.75, 0.5, -1], [0.4, 0.55, -1]]) { k.beginPath(); k.moveTo(x - w0 / 2, -3.8 - o * m * 0.92); k.lineTo(x + w0 / 2, -3.8 - o * m * 0.92); k.lineTo(x, -3.8 - o * m * 0.05); k.fill(); }
      });
    }
    if (art === "geiss") {
      return einheitBild(`geiss${i}`, 34, 24, 2.4, (k) => {
        const stoss = i === 2, zielt = i === 1, muede = i === 3;
        if (stoss) k.transform(1, 0, -0.42, 1, 0, 0);
        // Das Tuch
        druck(k, () => {
          k.moveTo(-4.4, 0); k.lineTo(-3.3, -1); k.lineTo(-2.1, 0.1); k.lineTo(-0.9, -1); k.lineTo(0.4, 0.1); k.lineTo(1.7, -1); k.lineTo(3, 0.1);
          k.bezierCurveTo(3.4, -4, 2.8, -7.4, 1.6, -9.4); k.bezierCurveTo(0, -10.6, -2.6, -10, -3.4, -8); k.bezierCurveTo(-4.6, -5.4, -4.6, -3, -4.4, 0);
        }, "#e9e2ff");
        kerben(k, "#6a62b8", [[-3.4, -1.6, -2.7, -8, 0.3, -0.3], [-2, -1, -1.4, -8.6, 0.34, 0.2], [-0.6, -1.6, -0.1, -8.4, 0.28], [0.8, -1, 0.8, -7.6, 0.32, 0.3], [2.1, -1.4, 1.7, -6.8, 0.24, 0.2]]);
        kerben(k, ROT, [[-4.1, -3.2, 2.9, -3.2, 0.34, 0.5], [-4, -2.4, 3, -2.4, 0.2, 0.5]]);
        // Der Hals und der Kopf mit dem langen Schnabel
        k.save();
        k.translate(0.4, -9);
        k.rotate(stoss ? 0.75 : zielt ? -0.42 : muede ? 1.35 : 0.12);
        druck(k, () => { k.moveTo(-1.5, 0.8); k.quadraticCurveTo(-1.5, -2.6, -0.7, -4.6); k.lineTo(1.5, -4.4); k.quadraticCurveTo(1.6, -2, 1.6, 0.8); k.closePath(); }, "#d8cffa", null);
        kerben(k, "#6a62b8", [[-0.6, 0.2, -0.1, -3.8, 0.2], [0.7, 0.2, 0.7, -3.6, 0.2]]);
        k.translate(0.3, -5.4);
        k.rotate(stoss ? -0.7 : zielt ? 0.5 : muede ? -0.75 : 0);
        for (const s of [0, 1]) druck(k, () => { k.moveTo(-0.7 - s, -0.8); k.quadraticCurveTo(-2 - s, -3.2, -4.6 - s * 0.6, -3.2 + s); k.quadraticCurveTo(-3 - s, -1.6, -1.8 - s * 0.6, 0.2); k.closePath(); }, s ? "#c79a55" : BEIN, null);
        const auf = zielt ? 0.42 : stoss ? 0.24 : muede ? 0.16 : 0.05;
        // Unterschnabel, Oberschnabel
        k.save(); k.rotate(auf); druck(k, () => { k.moveTo(0.4, 0.5); k.lineTo(8.6, 0.95); k.lineTo(1, 1.7); k.closePath(); }, "#b8541f"); k.restore();
        k.fillStyle = ROT; k.beginPath(); k.moveTo(0.8, 0.3); k.lineTo(7, 0.3 + auf * 3); k.lineTo(1, 1.1); k.fill();
        k.save(); k.rotate(-auf * 0.55);
        druck(k, () => { k.moveTo(-1.9, 0.9); k.quadraticCurveTo(-2.4, -1.7, 0.2, -2); k.quadraticCurveTo(2, -1.9, 2.8, -0.9); k.lineTo(9.6, 0.35); k.lineTo(1.4, 1.1); k.closePath(); }, "#f0a544");
        kerben(k, "#8a3d14", [[2.6, -0.4, 8.4, 0.25, 0.18, 0.1], [-1.4, 0.2, 0.2, 0.5, 0.18]]);
        auge(k, 0.5, -0.75, 0.82, zielt || stoss ? "#ff2f1a" : muede ? "#7a6a4a" : GLUT);
        k.restore();
        k.restore();
      });
    }
    // Der Bozen
    return einheitBild(`bozen${i}`, 30, 33, 3, (k) => {
      const z = wuerfel(77);
      const fell = [];
      const n = 34;
      for (let j = 0; j < n; j += 1) { const w = -Math.PI * 0.5 + ((j + 0.5) / n) * TAU, r = (j % 2 ? 11.4 : 8.8) + z() * 1.2, sy = Math.sin(w); fell.push([Math.cos(w) * r * 0.88, -9.6 + sy * r * (sy > 0 ? 0.92 : 1)]); }
      druck(k, () => { fell.forEach(([x, y], j) => (j ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); }, "#241233", KALT, 1.8);
      const q = [];
      for (let j = 0; j < 58; j += 1) { const w = z() * TAU, r0 = 5.8 + z() * 1.8, r1 = r0 + 1.6 + z() * 2.4; q.push([Math.cos(w) * r0 * 0.88, -9.6 + Math.sin(w) * r0 * 0.95, Math.cos(w + 0.08) * r1 * 0.88, -9.6 + Math.sin(w + 0.08) * r1 * 0.95, 0.24 + z() * 0.18]); }
      kerben(k, "#7d4fb0", q);
      for (const s of [-1, 1]) {
        if (i && s > 0) { druck(k, () => { k.moveTo(2.6, -16); k.lineTo(6.4, -18.6); k.lineTo(6, -17); k.lineTo(6.8, -16.2); k.lineTo(4, -14); k.closePath(); }, BEIN, null); continue; }
        druck(k, () => { k.moveTo(s * 2.4, -16); k.bezierCurveTo(s * 7, -17, s * 10.4, -20, s * 9.4, -26.5); k.bezierCurveTo(s * 7.6, -22.6, s * 4.8, -21, s * 1.2, -17.6); k.closePath(); }, BEIN, KALT, 1.4);
        kerben(k, "#a8712e", [[s * 3.6, -17.4, s * 4.6, -15.8, 0.24], [s * 5.4, -18.8, s * 6.6, -17, 0.24], [s * 7, -20.6, s * 8.6, -19.4, 0.22], [s * 8.2, -22.8, s * 9.4, -22.2, 0.18]]);
      }
      druck(k, () => {
        k.moveTo(0, -18.4); k.bezierCurveTo(5.4, -18.6, 7, -14.6, 6.2, -10.8); k.bezierCurveTo(5.6, -6.6, 3.6, -3, 0, -2.2); k.bezierCurveTo(-3.6, -3, -5.6, -6.6, -6.2, -10.8); k.bezierCurveTo(-7, -14.6, -5.4, -18.6, 0, -18.4);
      }, "#d93422", null);
      kerben(k, "#7a0f1c", [[-4.8, -16.2, -0.8, -14.2, 0.55, -1], [4.8, -16.2, 0.8, -14.2, 0.55, 1], [-5.6, -10.6, -3, -7.4, 0.36, 0.8], [5.6, -10.6, 3, -7.4, 0.36, -0.8], [-1.4, -17.8, -1, -15.6, 0.24], [1.4, -17.8, 1, -15.6, 0.24], [-5, -8.4, -3.4, -5.4, 0.3], [5, -8.4, 3.4, -5.4, 0.3]]);
      kerben(k, "#ff9a62", [[-5.6, -13.4, -4.8, -9, 0.3], [-3.6, -17, -1.8, -17.6, 0.26], [3.6, -17, 1.8, -17.6, 0.22]]);
      k.fillStyle = "#9c1a1c"; k.beginPath(); k.moveTo(-0.9, -13.6); k.lineTo(0.9, -13.6); k.lineTo(2.1, -9.2); k.quadraticCurveTo(0, -7.8, -2.1, -9.2); k.closePath(); k.fill();
      kerben(k, "#ff9a62", [[-0.3, -13.2, -0.9, -9.6, 0.3]]);
      auge(k, -3, -12.4, 1.75, "#ffd23a", 0.8); auge(k, 3, -12.4, 1.75, "#ffd23a", 0.8);
      k.fillStyle = TINTE; k.beginPath(); k.ellipse(0, -6, 3.6, 1.75, 0, 0, TAU); k.fill();
      k.fillStyle = "#fff3d0";
      for (const [x, w0, o, l] of [[-2.4, 0.9, 1, 1.5], [-0.8, 0.8, 1, 0.9], [0.8, 0.8, 1, 0.9], [2.4, 0.9, 1, 1.5], [-1.6, 0.8, -1, 1], [1.6, 0.8, -1, 1]]) { k.beginPath(); k.moveTo(x - w0 / 2, -6 - o * 1.5); k.lineTo(x + w0 / 2, -6 - o * 1.5); k.lineTo(x, -6 - o * (1.5 - l)); k.fill(); }
      druck(k, () => { k.moveTo(-1.1, -5.4); k.quadraticCurveTo(-1.6, -2, 0.2, -0.8); k.quadraticCurveTo(1.8, -2, 1.1, -5.4); k.closePath(); }, "#ff5a6a", null);
      if (i) {
        k.strokeStyle = TINTE; k.lineWidth = 0.7;
        k.beginPath(); k.moveTo(1.6, -18.4); k.lineTo(0.6, -15.6); k.lineTo(2.2, -13.8); k.lineTo(1, -11.4); k.lineTo(2.9, -9.2); k.lineTo(2, -7); k.stroke();
        k.strokeStyle = KALT; k.lineWidth = 0.28; k.stroke();
      }
    });
  }

  // Die Treichel: gehämmertes Blech, bauchig, der Mund schmal. Aufgehängt bei (0, 0).
  function treichelBild(heiss) {
    return einheitBild(`treichel${heiss}`, 13, 13, 10.6, (k) => {
      const F = heiss ? { blech: "#ffc23a", hell: "#fff8d4", kerbe: "#d2560f", band: "#fff0a8", rand: "#fff3b0" } : { blech: "#c98a34", hell: "#ffe2a0", kerbe: "#5e2c16", band: "#eebc5c", rand: "#ffd98a" };
      druck(k, () => { k.moveTo(-1.6, 1.7); k.lineTo(-1.4, 0.2); k.quadraticCurveTo(0, -0.9, 1.4, 0.2); k.lineTo(1.6, 1.7); k.closePath(); }, "#6b2a1c", F.rand, 1);
      druck(k, () => {
        k.moveTo(-2.3, 1.5); k.quadraticCurveTo(0, 0.8, 2.3, 1.5);
        k.bezierCurveTo(4.6, 2.6, 4.9, 5.4, 4.2, 7.2); k.quadraticCurveTo(3.7, 8.5, 2.9, 9.4);
        k.quadraticCurveTo(0, 10.2, -2.9, 9.4); k.quadraticCurveTo(-3.7, 8.5, -4.2, 7.2); k.bezierCurveTo(-4.9, 5.4, -4.6, 2.6, -2.3, 1.5);
      }, F.blech, F.rand, 1.2);
      kerben(k, F.kerbe, [[3.4, 2.8, 3.7, 7.6, 0.5, 0.6], [2.4, 2.2, 2.7, 8.6, 0.32, 0.5], [1.2, 2, 1.5, 6.2, 0.18, 0.2], [-3.6, 6.8, -2.6, 8.8, 0.24]]);
      kerben(k, F.hell, [[-3.3, 3.2, -3.1, 7.2, 0.5, -0.5], [-2, 2.3, -1.9, 6, 0.3, -0.3], [-0.6, 2, -0.6, 4.4, 0.18]]);
      k.fillStyle = F.band; k.beginPath(); kerbe(k, -4.3, 6.1, 4.3, 6.1, 0.5, 0.7); k.fill();
      kerben(k, F.kerbe, [[-3, 6.4, -2.4, 6.9, 0.2], [-1.4, 6.7, -0.8, 7.1, 0.2], [0.4, 6.7, 1, 7.1, 0.2], [2, 6.4, 2.6, 6.9, 0.2]]);
      k.fillStyle = TINTE; k.beginPath(); k.ellipse(0, 9.35, 2.7, 0.62, 0, 0, TAU); k.fill();
      k.fillStyle = F.hell; k.beginPath(); k.arc(0.2, 9.8, 0.62, 0, TAU); k.fill();
    });
  }

  // Ein weicher Schein in einer Farbe – vorgemalt, mit «lighter» aufgelegt.
  function schein(farbe, r) {
    const gr = Math.max(8, Math.round((r * view.m) / 8) * 8);
    return bild(`schein:${farbe}:${gr}`, gr * 2, gr * 2, (k) => {
      const lg = k.createRadialGradient(gr, gr, 0, gr, gr, gr);
      lg.addColorStop(0, `rgba(${farbe}, 0.85)`); lg.addColorStop(0.35, `rgba(${farbe}, 0.32)`); lg.addColorStop(1, `rgba(${farbe}, 0)`);
      k.fillStyle = lg; k.fillRect(0, 0, gr * 2, gr * 2);
    });
  }
  function scheinAuf(farbe, x, y, r, a) {
    if (a <= 0.01) return;
    const b = schein(farbe, r);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = Math.min(1, a);
    g.drawImage(b, Math.round(x - b.width / 2), Math.round(y - b.height / 2));
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Eine Fackel im Schnee: 8 Bilder der Flamme.
  function fackelBild(i) {
    return einheitBild(`fackel${i}`, 9, 19, 1.4, (k) => {
      const p = (i / 8) * TAU, a = Math.sin(p) * 0.9, b = Math.sin(p * 2 + 1) * 0.7;
      druck(k, () => { k.moveTo(-0.7, 0.3); k.lineTo(-0.55, -8); k.lineTo(0.75, -8); k.lineTo(0.7, 0.3); k.closePath(); }, "#5a2a18", null);
      kerben(k, "#c67a3a", [[-0.2, -0.6, -0.1, -7, 0.14]]);
      k.fillStyle = "#ff5a1f";
      k.beginPath(); k.moveTo(-1.7, -7.4); k.bezierCurveTo(-2.7, -10, -1.6 + b, -11.6, -1 + a, -13.4); k.bezierCurveTo(-0.4, -12.2, 0.4 + a, -14, 0.9 + a * 1.3, -16.2); k.bezierCurveTo(1.4, -13.4, 2.9 - b * 0.4, -10.6, 1.8, -7.4); k.closePath(); k.fill();
      k.fillStyle = "#ffc23a";
      k.beginPath(); k.moveTo(-1.1, -7.4); k.bezierCurveTo(-1.7, -9.4, -0.6 + b * 0.5, -10.6, 0.1 + a, -13); k.bezierCurveTo(0.7, -10.8, 1.8, -9.6, 1.2, -7.4); k.closePath(); k.fill();
      k.fillStyle = "#fff7cf";
      k.beginPath(); k.moveTo(-0.5, -7.4); k.quadraticCurveTo(-0.7, -9, 0.1 + a * 0.4, -10.4); k.quadraticCurveTo(0.9, -9, 0.6, -7.4); k.closePath(); k.fill();
      druck(k, () => { k.rect(-1.2, -8, 2.5, 1.1); }, "#2a1420", null);
    });
  }

  // ---------------------------------------------------------------------------
  // Der Trychler – jedes Bild neu gezeichnet, in seiner Haltung
  // ---------------------------------------------------------------------------
  // hx, hy: wohin die Glocke zieht (Bild, −1 bis 1). Der Fuss bei (0, 0),
  // Einheiten; oben ist −y. tot: 0–1, wie weit er schon gestürzt ist.
  function trychlerMalen(k, hx, hy, o) {
    const { gang, neig, neigY, blick, lauf, wickel, wirr, tot, vorn } = o;
    const s = Math.sin(gang), c = Math.cos(gang), wipp = -Math.abs(s) * 0.55 * lauf;
    k.save();
    k.lineJoin = "round"; k.lineCap = "round";
    if (tot > 0) k.rotate(blick * -tot * 1.45);
    k.transform(1, 0, -neig * 0.34, 1 + neigY * 0.05, 0, 0);
    const RAND = "#ffe9b8";
    // Beine
    const bein = (x, a, hell) => {
      const fx = x + a * 1.9 * lauf * blick, fy = -Math.max(0, a * c > 0 ? Math.abs(c) * 0.9 : 0) * lauf * (a > 0 ? 1 : 0.4);
      k.beginPath(); k.moveTo(x, -5.2 + wipp); k.quadraticCurveTo(x + a * 0.5 * blick * lauf, -2.6, fx, fy - 0.7);
      k.strokeStyle = TINTE; k.lineWidth = 2.5; k.stroke();
      k.strokeStyle = hell ? "#4a3a7a" : "#33285c"; k.lineWidth = 1.5; k.stroke();
      k.beginPath(); k.ellipse(fx + blick * 0.5, fy - 0.45, 1.6, 0.82, 0, 0, TAU);
      k.fillStyle = "#1c1030"; k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.4; k.stroke();
    };
    bein(-1.05, -s, false); bein(1.05, s, true);
    k.translate(0, wipp);
    // Schal hinter dem Körper
    const schal = state.schal;
    k.beginPath(); k.moveTo(-blick * 0.6, -11.2);
    for (const q of schal) k.lineTo(clamp(q.x, -7, 7) - blick * 0.6, clamp(q.y, -4, 5) - 11.2);
    k.strokeStyle = TINTE; k.lineWidth = 2.1; k.stroke();
    k.strokeStyle = "#e8382a"; k.lineWidth = 1.3; k.stroke();
    // Das weisse Hirtenhemd, weit und schwingend
    const w = neig * -0.7 + s * 0.25 * lauf;
    const hemd = () => {
      k.moveTo(-1.9, -11.5);
      k.bezierCurveTo(-3.4, -9.8, -3.5 + w * 0.4, -6.8, -3.7 + w, -4.3);
      k.quadraticCurveTo(-1.9 + w, -3.4, 0 + w, -3.9); k.quadraticCurveTo(1.9 + w, -3.3, 3.7 + w, -4.4);
      k.bezierCurveTo(3.5 + w * 0.4, -6.8, 3.4, -9.8, 1.9, -11.5);
      k.closePath();
    };
    k.beginPath(); hemd(); k.strokeStyle = RAND; k.lineWidth = 1.05; k.stroke(); k.strokeStyle = TINTE; k.lineWidth = 0.66; k.stroke();
    k.fillStyle = "#fbf4e4"; k.fill();
    kerben(k, "#7a6fc0", [[-2.6 + w * 0.6, -4.6, -1.9, -9, 0.24, -0.2], [-1.1 + w * 0.7, -4.4, -0.8, -7.8, 0.26], [0.9 + w * 0.7, -4.3, 0.7, -7.4, 0.24], [2.5 + w * 0.6, -4.7, 1.9, -8.8, 0.28, 0.3]]);
    // Fellweste und Gurt
    k.beginPath(); k.moveTo(-1.9, -11.6); k.lineTo(-2.95, -9); k.lineTo(-2.5, -7.4); k.lineTo(-1.7, -8); k.lineTo(-1.1, -7.2); k.lineTo(-0.5, -11.3); k.closePath();
    k.moveTo(1.9, -11.6); k.lineTo(2.95, -9); k.lineTo(2.5, -7.4); k.lineTo(1.7, -8); k.lineTo(1.1, -7.2); k.lineTo(0.5, -11.3); k.closePath();
    k.fillStyle = "#7a4426"; k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.35; k.stroke();
    kerben(k, "#d18c4c", [[-2.4, -9.8, -2, -8.2, 0.16], [-1.4, -10.6, -1.3, -8.6, 0.14], [2.4, -9.8, 2, -8.2, 0.16], [1.4, -10.6, 1.3, -8.6, 0.14]]);
    // Um den Leib gewickelter Riemen
    const um = Math.min(3, Math.max(0, Math.abs(wickel) / TAU - K.FREI * 0.75) + (wirr > 0 ? 1.2 : 0));
    for (let i = 0; i < um; i += 1) {
      const y = -5.7 - i * 1.5, a = Math.min(1, um - i);
      k.globalAlpha = a;
      k.beginPath(); k.moveTo(-3.5, y - 0.4); k.quadraticCurveTo(0, y + 1.3, 3.5, y - 0.5);
      k.strokeStyle = TINTE; k.lineWidth = 1.7; k.stroke(); k.strokeStyle = "#a63c1f"; k.lineWidth = 1.05; k.stroke();
      k.fillStyle = "#ffd98a"; for (let j = -1; j <= 1; j += 1) { k.beginPath(); k.arc(j * 1.9, y + 0.42 - Math.abs(j) * 0.35, 0.24, 0, TAU); k.fill(); }
      k.globalAlpha = 1;
    }
    // Der Kopf: Bart, Hut mit Feder – wer nach oben läuft, zeigt den Rücken
    const hinten = neigY < -0.45 && Math.abs(neig) < 0.75;
    k.save();
    k.translate(neig * 0.5, -12.9); k.rotate(neig * 0.16 + (wirr > 0 ? Math.sin(state.zeit * 22) * 0.2 : 0));
    k.beginPath(); k.arc(0, 0, 1.75, 0, TAU); k.fillStyle = hinten ? "#5a2f1c" : "#f2b98a"; k.strokeStyle = TINTE; k.lineWidth = 0.6; k.stroke(); k.fill();
    if (!hinten) {
      k.fillStyle = "#6b3820"; k.beginPath(); k.moveTo(-1.6, 0.1); k.quadraticCurveTo(-1.3, 2.6, blick * 0.5, 2.7); k.quadraticCurveTo(1.4, 2.5, 1.6, 0.1); k.quadraticCurveTo(blick * 0.3, 1.1, -1.6, 0.1); k.fill();
      k.fillStyle = TINTE; k.beginPath(); k.arc(blick * 0.95, -0.35, 0.24, 0, TAU); k.arc(blick * 0.05, -0.35, 0.24, 0, TAU); k.fill();
      k.fillStyle = "#e58a63"; k.beginPath(); k.arc(blick * 0.75, 0.3, 0.42, 0, TAU); k.fill();
    }
    // Schal am Hals
    k.fillStyle = "#e8382a"; k.beginPath(); k.ellipse(0, 1.9, 2, 0.72, 0, 0, TAU); k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.3; k.stroke();
    k.beginPath(); k.ellipse(0, -0.95, 2.85, 0.78, 0, 0, TAU); k.moveTo(-1.65, -1); k.quadraticCurveTo(-1.7, -3.3, -0.3, -3.1); k.quadraticCurveTo(0.2, -2.8, 0.6, -3.1); k.quadraticCurveTo(1.7, -3.2, 1.65, -1); k.closePath();
    k.strokeStyle = RAND; k.lineWidth = 0.9; k.stroke(); k.strokeStyle = TINTE; k.lineWidth = 0.55; k.stroke();
    k.fillStyle = "#2a1c52"; k.fill();
    kerben(k, "#8f7fe0", [[-1.2, -1.6, -0.9, -2.8, 0.16], [-2.2, -1.1, 0.4, -1.25, 0.12]]);
    k.fillStyle = "#e8382a"; k.fillRect(-1.6, -1.75, 3.2, 0.5);
    kerben(k, "#fff4d6", [[-blick * 1.3, -1.6, -blick * 2.7, -4.4, 0.3, 0.4]]);
    k.restore();
    // Arme: beide Hände am Riemen
    const ax = hx * 3.3, ay = -8.4 + hy * 2.3;
    for (const q of [-1, 1]) {
      k.beginPath(); k.moveTo(q * 2, -10.6); k.quadraticCurveTo(q * 2.9 + hx, -8.6 + hy * 0.6, ax + q * 0.35, ay);
      k.strokeStyle = TINTE; k.lineWidth = 2.05; k.stroke(); k.strokeStyle = q > 0 ? "#fbf4e4" : "#d9d0f0"; k.lineWidth = 1.3; k.stroke();
    }
    k.beginPath(); k.arc(ax, ay, 0.82, 0, TAU); k.fillStyle = "#f2b98a"; k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.4; k.stroke();
    k.restore();
    void vorn;
  }
