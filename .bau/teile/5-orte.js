
  // ---------------------------------------------------------------------------
  // Holzschnitt von Hand: Kerben, Flächen, Häuser, Tannen, Felsen, Kirche
  // ---------------------------------------------------------------------------
  // Eine Kerbe: ein Stich, der spitz ansetzt, breiter wird und spitz ausläuft.
  function kerbe(k, x0, y0, x1, y1, breit, bug = 0) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l, mx = (x0 + x1) / 2 + nx * bug, my = (y0 + y1) / 2 + ny * bug;
    k.moveTo(x0, y0);
    k.quadraticCurveTo(mx + nx * breit, my + ny * breit, x1, y1);
    k.quadraticCurveTo(mx - nx * breit, my - ny * breit, x0, y0);
  }
  function vieleck(k, p) {
    k.beginPath();
    for (let i = 0; i < p.length; i += 1) { if (i) k.lineTo(p[i][0], p[i][1]); else k.moveTo(p[i][0], p[i][1]); }
    k.closePath();
  }

  // Der Himmel: flache Bänder mit gestochenen Kanten, darin der Mond mit Strahlen.
  function himmel(k, z, W, hy, baender, mond) {
    k.fillStyle = baender[0];
    k.fillRect(0, 0, W, hy + 1);
    k.save(); k.beginPath(); k.rect(0, 0, W, hy + 1); k.clip();
    const n = baender.length;
    for (let i = 1; i < n; i += 1) {
      const y = hy * (0.18 + (0.82 * i) / n);
      k.fillStyle = baender[i];
      k.beginPath();
      k.rect(0, y, W, hy + 1 - y);
      for (let x = -20; x < W + 20; x += 16 + z() * 26) kerbe(k, x - 14 - z() * 30, y + (z() - 0.5) * 9, x + 22 + z() * 40, y + (z() - 0.5) * 9, 1.4 + z() * 2.4);
      k.fill();
    }
    if (mond) {
      k.fillStyle = mond.strahl;
      k.beginPath();
      const m = 58;
      for (let i = 0; i < m; i += 1) {
        const w = (i / m) * TAU + z() * 0.06, a = mond.r * (1.16 + (i % 2) * 0.12 + z() * 0.08), b = a + mond.r * (0.7 + (i % 3) * 0.55 + z() * 1.5);
        kerbe(k, mond.x + Math.cos(w) * a, mond.y + Math.sin(w) * a, mond.x + Math.cos(w) * b, mond.y + Math.sin(w) * b, mond.r * 0.045);
      }
      k.fill();
      k.beginPath(); k.arc(mond.x, mond.y, mond.r, 0, TAU);
      k.fillStyle = mond.farbe; k.fill();
      k.save(); k.clip();
      k.fillStyle = mond.schatten;
      k.beginPath();
      for (let i = 0; i < 15; i += 1) {
        const y = mond.y - mond.r + (i / 14) * mond.r * 2;
        kerbe(k, mond.x + mond.r * (0.1 + z() * 0.5), y, mond.x + mond.r * 1.15, y + mond.r * 0.1, mond.r * (0.03 + z() * 0.035), mond.r * 0.06);
      }
      k.fill();
      k.beginPath(); k.arc(mond.x - mond.r * 0.35, mond.y - mond.r * 0.2, mond.r * 0.16, 0, TAU); k.arc(mond.x - mond.r * 0.05, mond.y + mond.r * 0.42, mond.r * 0.1, 0, TAU);
      k.fill();
      k.restore();
    }
    k.restore();
  }
  function sterne(k, z, W, hy, n, farbe) {
    k.fillStyle = farbe;
    k.beginPath();
    for (let i = 0; i < n; i += 1) {
      const x = z() * W, y = z() * hy * 0.55, r = 1 + z() * 2.6;
      kerbe(k, x - r, y, x + r, y, r * 0.22);
      kerbe(k, x, y - r * 1.2, x, y + r * 1.2, r * 0.22);
    }
    k.fill();
  }

  // Berge: ein Grat, die Mondseite hell gestochen, die andere dunkel.
  function berge(k, z, W, y0, hoch, breit, f) {
    const p = [[-breit, y0 + 2]];
    const spitzen = [];
    let x = -breit * (0.3 + z() * 0.5), oben = false;
    while (x < W + breit) {
      const y = oben ? y0 - hoch * (0.62 + z() * 0.38) : y0 - hoch * (0.05 + z() * 0.3);
      p.push([x, y]);
      if (oben) spitzen.push([x, y]);
      x += breit * (0.42 + z() * 0.3);
      oben = !oben;
    }
    p.push([W + breit, y0 + 2]);
    vieleck(k, p);
    k.fillStyle = f.dunkel; k.fill();
    k.save(); k.clip();
    for (const [sx, sy] of spitzen) {
      // die helle Flanke
      const b = breit * 0.62, zack = [[sx, sy - 2]];
      const n = 7;
      for (let i = 1; i <= n; i += 1) zack.push([sx + (b * i) / n + (i % 2 ? 3 : -4), sy + ((y0 + 14 - sy) * i) / n]);
      zack.push([sx - b * 0.1, y0 + 30]);
      for (let i = n; i >= 1; i -= 1) zack.push([sx - b * 0.13 * ((i % 2) + 0.2) + (b * 0.1 * (n - i)) / n, sy + ((y0 + 14 - sy) * i) / n]);
      vieleck(k, zack);
      k.fillStyle = f.hell; k.fill();
      k.fillStyle = f.dunkel;
      k.beginPath();
      for (let i = 0; i < 9; i += 1) { const u = (i + z()) / 9, yy = sy + (y0 + 10 - sy) * u; kerbe(k, sx + b * u * 0.12, yy, sx + b * (u * 0.55 + 0.28), yy + hoch * (0.2 + z() * 0.12), 1 + z() * 1.7, -4); }
      k.fill();
      k.fillStyle = f.mittel;
      k.beginPath();
      for (let i = 0; i < 9; i += 1) { const u = (i + z()) / 9, yy = sy + (y0 + 10 - sy) * u; kerbe(k, sx - b * u * 0.25, yy, sx - b * (u * 0.7 + 0.16), yy + hoch * (0.16 + z() * 0.14), 0.8 + z() * 1.5, 4); }
      k.fill();
    }
    k.restore();
  }

  // Eine Tanne: Etagen mit Zacken, Schnee auf den Ästen, Kerben dazwischen.
  function tanne(k, z, x, y, h, f) {
    const b = h * 0.27, n = Math.max(4, Math.round(3 + h / 32));
    k.fillStyle = f.dunkel;
    k.fillRect(x - h * 0.022, y - h * 0.12, h * 0.044, h * 0.13);
    for (let i = n - 1; i >= 0; i -= 1) {
      const u = (i + 1) / n, yo = y - h + (h * 0.9 * i) / n - h * 0.02, yu = y - h + h * 0.92 * u, w = b * (0.22 + 0.78 * u);
      const p = [[x, yo]];
      const m = 5 + i;
      for (let j = 0; j <= m; j += 1) { const q = j / m, xx = x + w - 2 * w * q; p.push([xx, yu + (j % 2 ? -h * 0.03 : h * 0.018) - Math.sin(q * Math.PI) * h * 0.012]); }
      vieleck(k, p);
      k.fillStyle = f.dunkel; k.fill();
      k.fillStyle = f.schnee;
      k.beginPath();
      kerbe(k, x + 0.5, yo + h * 0.012, x + w * 0.9, yu - h * 0.012, h * 0.014 + w * 0.05, -h * 0.012);
      if (i > 0) kerbe(k, x - w * 0.1, yo + h * 0.05, x + w * 0.42, yu - h * 0.004, h * 0.01, -2);
      k.fill();
      k.fillStyle = f.kerbe;
      k.beginPath();
      kerbe(k, x - 1, yo + h * 0.03, x - w * 0.8, yu - h * 0.012, h * 0.008, h * 0.01);
      kerbe(k, x - w * 0.12, yo + h * 0.07, x - w * 0.38, yu - h * 0.005, h * 0.007, 2);
      k.fill();
    }
  }

  // Ein Haus: der Giebel zum Platz, dunkles Holz, Fenster voller Licht, Schnee
  // auf dem Dach.
  function haus(k, z, x, y, w, h, f, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, trauf = y - h * 0.56, first = y - h, u = w * 0.13;
    // Sockel und Wand
    k.fillStyle = f.holz;
    vieleck(k, [[x0, y + 2], [x0, trauf], [x, first + h * 0.06], [x1, trauf], [x1, y + 2]]); k.fill();
    k.fillStyle = f.sockel;
    k.fillRect(x0, y - h * 0.15, w, h * 0.15 + 2);
    k.fillStyle = f.holz;
    k.beginPath();
    for (let i = 0; i < 9; i += 1) { const sx = x0 + z() * w; kerbe(k, sx, y - h * (0.02 + z() * 0.11), sx + w * (0.08 + z() * 0.1), y - h * (0.02 + z() * 0.11), 0.9); }
    k.fill();
    // Balken
    k.save();
    vieleck(k, [[x0, y - h * 0.15], [x0, trauf], [x, first + h * 0.08], [x1, trauf], [x1, y - h * 0.15]]); k.clip();
    k.fillStyle = f.kerbe;
    k.beginPath();
    const n = Math.max(6, Math.round(h / 9));
    for (let i = 0; i < n; i += 1) {
      const yy = y - h * 0.15 - (h * 0.78 * (i + 0.5)) / n;
      let xx = x0 - 4;
      while (xx < x1) { const l = w * (0.18 + z() * 0.34); kerbe(k, xx, yy + (z() - 0.5), xx + l, yy + (z() - 0.5), 0.55 + z() * 0.5); xx += l + 3 + z() * 6; }
    }
    k.fill();
    k.restore();
    // Fenster
    const reihen = o.reihen ?? 2, spalten = o.spalten ?? 3;
    const fw = w * (0.62 / spalten) * 0.62, fh = Math.min(h * 0.13, fw * 1.35);
    for (let r = 0; r < reihen; r += 1) {
      const nn = r === reihen - 1 && reihen > 1 ? Math.max(1, spalten - 1) : spalten;
      for (let i = 0; i < nn; i += 1) {
        const cx = x + (i - (nn - 1) / 2) * w * (0.8 / spalten), cy = y - h * (0.25 + r * 0.22);
        const an = z() < (o.licht ?? 0.86);
        k.fillStyle = f.laden;
        k.fillRect(cx - fw * 0.98, cy - fh / 2, fw * 0.4, fh); k.fillRect(cx + fw * 0.58, cy - fh / 2, fw * 0.4, fh);
        k.fillStyle = an ? f.fenster : f.sockel;
        k.fillRect(cx - fw / 2, cy - fh / 2, fw, fh);
        if (an) { k.fillStyle = f.fensterHell; k.fillRect(cx - fw / 2, cy - fh * 0.1, fw, fh * 0.6); }
        k.fillStyle = f.holz;
        k.fillRect(cx - 0.6, cy - fh / 2, 1.2, fh); k.fillRect(cx - fw / 2, cy - fh * 0.12, fw, 1.1);
        k.fillStyle = f.schnee;
        k.beginPath(); kerbe(k, cx - fw * 0.72, cy + fh * 0.56, cx + fw * 0.72, cy + fh * 0.56, fh * 0.13, -1); k.fill();
      }
    }
    // Türe
    if (o.tuer !== false) {
      const tw = w * 0.15, tx = x + (o.tuerX ?? -0.28) * w;
      k.fillStyle = f.fenster; k.fillRect(tx - tw / 2, y - h * 0.17, tw, h * 0.17 + 1);
      k.fillStyle = f.holz; k.fillRect(tx - tw * 0.38, y - h * 0.15, tw * 0.76, h * 0.15 + 1);
    }
    // Dach mit Schnee
    const dick = h * 0.085;
    k.fillStyle = f.dach;
    vieleck(k, [[x0 - u, trauf + h * 0.06], [x, first - h * 0.01], [x1 + u, trauf + h * 0.06], [x1 + u, trauf + h * 0.11], [x, first + h * 0.055], [x0 - u, trauf + h * 0.11]]); k.fill();
    k.fillStyle = f.schnee;
    k.beginPath();
    k.moveTo(x0 - u * 1.12, trauf + h * 0.065);
    k.quadraticCurveTo(x0 - u * 1.25, trauf + h * 0.065 - dick, x0 - u * 0.6, trauf - dick * 0.6);
    k.quadraticCurveTo(x - w * 0.16, first + h * 0.02 - dick, x, first - dick * 1.5);
    k.quadraticCurveTo(x + w * 0.16, first + h * 0.02 - dick, x1 + u * 0.6, trauf - dick * 0.6);
    k.quadraticCurveTo(x1 + u * 1.25, trauf + h * 0.065 - dick, x1 + u * 1.12, trauf + h * 0.065);
    k.lineTo(x, first + h * 0.0);
    k.closePath(); k.fill();
    k.fillStyle = f.schneeSchatten;
    k.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const q = (i + 0.4 + z() * 0.4) / 6, ax = x0 - u + (x - x0 + u) * q, ay = trauf + h * 0.05 + (first - trauf - h * 0.06) * q;
      kerbe(k, ax, ay - 0.6, ax + w * 0.1, ay - h * 0.095 - 0.6, 0.9 + z() * 0.9);
    }
    for (let i = 0; i < 4; i += 1) { const q = (i + 0.5) / 4; const ax = x + (x1 + u - x) * q, ay = first + (trauf - first + h * 0.05) * q; kerbe(k, ax, ay - dick * 0.25, ax + w * 0.08, ay + h * 0.05, 0.7 + z() * 0.6); }
    k.fill();
    // Kamin mit Rauch
    if (o.rauch) {
      const cx = x + w * 0.22, cy = first + h * 0.13;
      k.fillStyle = f.dach; k.fillRect(cx - w * 0.035, cy - h * 0.13, w * 0.07, h * 0.14);
      k.fillStyle = f.schnee; k.fillRect(cx - w * 0.045, cy - h * 0.145, w * 0.09, h * 0.025);
      k.fillStyle = o.rauch;
      k.beginPath();
      for (let i = 0; i < 4; i += 1) kerbe(k, cx + i * 2, cy - h * (0.16 + i * 0.1), cx + w * (0.05 + i * 0.05), cy - h * (0.32 + i * 0.12), 2 + i * 0.9, i % 2 ? -5 : 5);
      k.fill();
    }
  }

  // Die Kirche: ein spitzer Helm, das Zifferblatt auf Mitternacht.
  function kirche(k, z, x, y, h, f) {
    const w = h * 0.2, helm = h * 0.42;
    // Schiff
    const sw = h * 0.5, sh = h * 0.3;
    k.fillStyle = f.holz;
    vieleck(k, [[x, y + 2], [x, y - sh], [x + sw, y - sh], [x + sw, y + 2]]); k.fill();
    k.fillStyle = f.schnee;
    vieleck(k, [[x, y - sh + 3], [x + w * 0.3, y - sh * 1.62], [x + sw * 0.93, y - sh * 1.62], [x + sw * 1.06, y - sh + 3]]); k.fill();
    k.fillStyle = f.schneeSchatten;
    k.beginPath();
    for (let i = 0; i < 13; i += 1) { const xx = x + w * 0.4 + ((sw - w * 0.3) * i) / 13; kerbe(k, xx, y - sh * (1.5 - z() * 0.25), xx + 2 + z() * 3, y - sh * (1.02 + z() * 0.1), 1 + z() * 1.2); }
    k.fill();
    for (let i = 0; i < 4; i += 1) {
      const cx = x + w * 0.75 + i * (sw - w * 0.7) / 4 + 3, fw = h * 0.026, fh = h * 0.1;
      k.fillStyle = f.fenster;
      k.beginPath(); k.moveTo(cx - fw, y - sh * 0.22); k.lineTo(cx - fw, y - sh * 0.22 - fh); k.quadraticCurveTo(cx, y - sh * 0.22 - fh * 1.6, cx + fw, y - sh * 0.22 - fh); k.lineTo(cx + fw, y - sh * 0.22); k.fill();
    }
    // Turm
    k.fillStyle = f.turm ?? f.holz;
    k.fillRect(x - w / 2, y - h + helm, w, h - helm + 2);
    k.fillStyle = f.kerbe;
    k.beginPath();
    for (let i = 0; i < 26; i += 1) { const yy = y - z() * (h - helm), xx = x - w / 2 + z() * w * 0.7; kerbe(k, xx, yy, xx + w * (0.15 + z() * 0.25), yy + (z() - 0.5) * 2, 0.5 + z() * 0.7); }
    k.fill();
    k.fillStyle = f.dach;
    vieleck(k, [[x - w * 0.66, y - h + helm + 2], [x, y - h], [x + w * 0.66, y - h + helm + 2]]); k.fill();
    k.fillStyle = f.schnee;
    k.beginPath(); kerbe(k, x + 1, y - h + 4, x + w * 0.6, y - h + helm, w * 0.07, -2); kerbe(k, x + w * 0.05, y - h + helm * 0.35, x + w * 0.3, y - h + helm * 0.98, w * 0.05); k.fill();
    // Zifferblatt
    const zy = y - h + helm + w * 0.55, zr = w * 0.36;
    k.fillStyle = f.fensterHell; k.beginPath(); k.arc(x, zy, zr, 0, TAU); k.fill();
    k.fillStyle = f.holz;
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; k.beginPath(); k.arc(x + Math.cos(a) * zr * 0.8, zy + Math.sin(a) * zr * 0.8, zr * 0.07, 0, TAU); k.fill(); }
    k.fillRect(x - zr * 0.07, zy - zr * 0.78, zr * 0.14, zr * 0.86);
    // Schallfenster
    k.fillStyle = f.fenster; k.fillRect(x - w * 0.16, zy + w * 0.62, w * 0.32, w * 0.42);
    k.fillStyle = f.holz; for (let i = 0; i < 4; i += 1) k.fillRect(x - w * 0.18, zy + w * (0.66 + i * 0.1), w * 0.36, w * 0.045);
    k.strokeStyle = f.dach; k.lineWidth = Math.max(1, h * 0.008);
    k.beginPath(); k.moveTo(x, y - h - h * 0.05); k.lineTo(x, y - h + 3); k.moveTo(x - h * 0.018, y - h - h * 0.032); k.lineTo(x + h * 0.018, y - h - h * 0.032); k.stroke();
  }

  // Eine Felswand: Schichten, die schräg in die Tiefe fallen. seite −1 links, 1 rechts.
  function fels(k, z, p, f, schraeg) {
    vieleck(k, p);
    k.fillStyle = f.dunkel; k.fill();
    k.save(); k.clip();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0, h = y1 - y0;
    for (const [farbe, n, d] of [[f.mittel, 46, 2.2], [f.hell, 20, 1.5]]) {
      k.fillStyle = farbe;
      k.beginPath();
      const m = Math.max(8, Math.round((n * w * h) / 26000));
      for (let i = 0; i < m; i += 1) {
        const x = x0 + z() * w, y = y0 + z() * h, l = 16 + z() * 44;
        kerbe(k, x, y, x + l * 0.35 * schraeg, y + l, d * (0.5 + z() * 1.1), (z() - 0.5) * 10);
      }
      k.fill();
    }
    k.restore();
  }

  // Der Übergang vom Gebauten in den Schnee: dunkle Kerben nach unten.
  function schattenKante(k, z, x0, x1, y, h, farbe) {
    k.fillStyle = farbe;
    k.beginPath();
    for (let x = x0; x < x1; x += 5 + z() * 7) kerbe(k, x, y - 4, x + (z() - 0.3) * 14, y + h * (0.4 + z() * 0.8), 2.2 + z() * 2.6);
    k.fill();
  }
  function schneewehe(k, z, x0, x1, y, h, f) {
    k.fillStyle = f.schnee;
    k.beginPath();
    k.moveTo(x0, y + h);
    const n = Math.max(2, Math.round((x1 - x0) / 60));
    for (let i = 0; i < n; i += 1) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; k.quadraticCurveTo((a + b) / 2, y - h * (0.4 + z() * 0.9), b, y + h * (0.1 + z() * 0.3)); }
    k.lineTo(x1, y + h * 1.4); k.lineTo(x0, y + h * 1.4);
    k.closePath(); k.fill();
    k.fillStyle = f.schneeSchatten;
    k.beginPath();
    for (let x = x0; x < x1; x += 9 + z() * 12) kerbe(k, x, y + h * (0.25 + z() * 0.5), x + 16 + z() * 22, y + h * (0.6 + z() * 0.7), 1 + z() * 1.7);
    k.fill();
  }

  const HOLZDORF = { holz: "#1c0f33", sockel: "#3b2a66", kerbe: "#4b2f63", laden: "#c2352f", fenster: "#ff8f1f", fensterHell: "#ffd257", dach: "#120a26", schnee: "#efeaff", schneeSchatten: "#8488dc" };
  const HOLZROT = { holz: "#16040f", sockel: "#451026", kerbe: "#5d1a33", laden: "#7c1626", fenster: "#ff9a24", fensterHell: "#ffdf6e", dach: "#0d0209", schnee: "#ffc7b4", schneeSchatten: "#c9476a", turm: "#1e0713" };
  const TANNEDORF = { dunkel: "#141037", schnee: "#dfe0ff", kerbe: "#4b51b5" };
  const TANNEWALD = { dunkel: "#021418", schnee: "#d6f5e4", kerbe: "#2b8582" };
  const TANNEROT = { dunkel: "#14040f", schnee: "#ffc0b0", kerbe: "#8c2347" };

  // Malt die Umgebung des Orts o in CSS-Pixeln. Wo Schnee liegt, bleibt es
  // leer. In Häppchen (yield): Während gespielt wird, bleibt je Bild nur wenig Zeit.
  function* ortMalen(k, o) {
    const z = wuerfel(900 + o * 77 + (view.quer ? 5 : 0));
    const W = view.cssW, H = view.cssH, s = view.s;
    const fx = view.ox / view.dpr, fy = view.oy / view.dpr, fw = view.qw * s, fh = view.qh * s;
    const hy = fy + s * 1.2;                       // hier beginnt der Schnee
    const gr = Math.max(hy, W > 560 ? 165 : 120);                  // Massstab der Kulisse
    const seite = Math.max(0, fx);                 // so breit ist der Rand links und rechts
    const einheit = clamp(gr / 170, 0.62, 1.15);
    if (o === 0) {
      himmel(k, z, W, hy, ["#0c3a57", "#14586d", "#2a857f", "#7fbf94"], { x: W * (view.quer ? 0.71 : 0.74), y: hy * 0.36, r: gr * 0.17, farbe: "#ffe38a", schatten: "#f2a950", strahl: "#58a894" }); yield;
      berge(k, z, W, hy, gr * 0.62, gr * 0.95, { dunkel: "#4a2478", mittel: "#8a3f9a", hell: "#f0739a" }); yield;
      const n = Math.max(4, Math.round(W / (96 * einheit)));
      for (let i = 0; i < n + 1; i += 1) if (z() < 0.8) { tanne(k, z, (W * (i + 0.5 * z())) / n, hy + 1, gr * (0.3 + z() * 0.2), TANNEDORF); yield; }
      const breite = W / n;
      for (let i = 0; i < n; i += 1) {
        const w = breite * (0.66 + z() * 0.16), h = gr * (0.42 + z() * 0.13);
        haus(k, z, breite * (i + 0.5) + (z() - 0.5) * 8, hy + 3, w, h, HOLZDORF, { spalten: w > 70 ? 3 : 2, rauch: i % 2 ? "#3f8f90" : null, tuerX: z() < 0.5 ? -0.28 : 0.28 }); yield;
      }
      schattenKante(k, z, 0, W, hy + 5, 13, "rgba(16, 9, 46, 0.85)"); yield;
      yield* seiten(k, z, seite, hy, H, (x, y, b, li) => { if (z() < 0.55) haus(k, z, x, y, b * 0.86, b * 1.02, HOLZDORF, { spalten: 2, reihen: 2, tuerX: li ? 0.26 : -0.26 }); else tanne(k, z, x, y, b * 1.2, TANNEDORF); }, "rgba(16, 9, 46, 0.7)");
    } else if (o === 1) {
      himmel(k, z, W, hy, ["#08312f", "#0f4f48", "#1e7a66", "#69b08a"], { x: W * (view.quer ? 0.3 : 0.28), y: hy * 0.42, r: gr * 0.2, farbe: "#ffc99a", schatten: "#e98462", strahl: "#3c9a7e" }); yield;
      berge(k, z, W, hy, gr * 0.42, gr * 0.7, { dunkel: "#0d3a44", mittel: "#1c6468", hell: "#4aa695" }); yield;
      for (const [lage, n0, h0, hell] of [[-7, 26, 0.5, 0], [0, 40, 0.72, 1], [6, 62, 0.92, 2]]) {
        const n = Math.max(3, Math.round(W / (n0 * einheit)));
        for (let i = 0; i <= n; i += 1) { tanne(k, z, (W * (i + (z() - 0.5) * 0.7)) / n, hy + lage * 0.6 + 2, gr * h0 * (0.72 + z() * 0.42), hell === 0 ? { dunkel: "#0a3a3c", schnee: "#4fa592", kerbe: "#176060" } : TANNEWALD); yield; }
      }
      schattenKante(k, z, 0, W, hy + 5, 20, "rgba(2, 18, 22, 0.85)"); yield;
      yield* seiten(k, z, seite, hy, H, (x, y, b) => tanne(k, z, x, y, b * (1.05 + z() * 0.75), TANNEWALD), "rgba(2, 18, 22, 0.7)", 0.42);
    } else if (o === 2) {
      himmel(k, z, W, hy, ["#3a1163", "#8a1f7a", "#e0467f", "#ff9b7a"], { x: W * 0.565, y: hy * 0.36, r: gr * 0.13, farbe: "#fff1d0", schatten: "#ffb58a", strahl: "#ff8f8a" }); yield;
      const F = { dunkel: "#0b1140", mittel: "#2f49ab", hell: "#8db6f2" }, G = { dunkel: "#141c5e", mittel: "#3c57bd", hell: "#6f95e0" };
      fels(k, z, [[-5, -5], [W * 0.38, -5], [W * 0.43, hy * 0.35], [W * 0.4, hy * 0.6], [W * 0.46, hy + 4], [-5, hy + 4]], G, 1); yield;
      fels(k, z, [[W + 5, -5], [W * 0.68, -5], [W * 0.61, hy * 0.3], [W * 0.64, hy * 0.62], [W * 0.57, hy + 4], [W + 5, hy + 4]], G, -1); yield;
      // Der gefrorene Wasserfall stürzt aus der linken Wand
      const wx = W * 0.455, wb = Math.min(W * 0.06, 40), wo = hy * 0.56;
      k.fillStyle = "#d8efff";
      vieleck(k, [[wx - wb * 0.5, wo], [wx + wb * 0.35, wo + 3], [wx + wb * 0.6, wo + (hy - wo) * 0.55], [wx + wb * 1.25, hy + 6], [wx - wb * 0.9, hy + 6]]); k.fill();
      k.fillStyle = "#5f8fdc";
      k.beginPath();
      for (let i = 0; i < 17; i += 1) { const q = z(); kerbe(k, wx + wb * (q * 0.8 - 0.45), wo + 4 + z() * (hy - wo) * 0.3, wx + wb * (q * 2 - 0.85), hy + 4, 0.8 + z() * 1.6); }
      k.fill();
      fels(k, z, [[-5, -5], [W * 0.2, -5], [W * 0.27, hy * 0.4], [W * 0.23, hy * 0.7], [W * 0.33, hy + 6], [-5, hy + 6]], F, 1); yield;
      fels(k, z, [[W + 5, -5], [W * 0.84, -5], [W * 0.75, hy * 0.36], [W * 0.79, hy * 0.7], [W * 0.68, hy + 6], [W + 5, hy + 6]], F, -1); yield;
      // Eiszapfen von oben
      k.fillStyle = "#cfe6ff";
      k.beginPath();
      for (let i = 0; i < W / 11; i += 1) { const x = z() * W, l = gr * (0.05 + z() * 0.16); if (Math.abs(x / W - 0.52) > 0.16) { k.moveTo(x - 2.6, 0); k.lineTo(x + 2.6, 0); k.lineTo(x + 0.4, l + view.frei * 0.3); } }
      k.fill();
      schattenKante(k, z, 0, W, hy + 6, 18, "rgba(8, 12, 50, 0.85)"); yield;
      if (seite > 14) {
        for (const li of [1, 0]) {
          const p = [], r = seite * 0.94;
          for (let i = 0; i <= 14; i += 1) p.push([li ? r * (0.72 + z() * 0.36) : W - r * (0.72 + z() * 0.36), hy + ((H - hy + 10) * i) / 14]);
          p.push([li ? -5 : W + 5, H + 10], [li ? -5 : W + 5, hy - 4]);
          fels(k, z, p, F, li ? 1 : -1); yield;
        }
      }
    } else {
      himmel(k, z, W, hy, ["#2a0620", "#560f30", "#941d3c", "#d94a3c"], { x: W * (view.quer ? 0.34 : 0.33), y: hy * 0.52, r: gr * 0.3, farbe: "#ff6138", schatten: "#c22a34", strahl: "#a82540" }); yield;
      sterne(k, z, W, hy, Math.round(W / 26), "#ff9c86"); yield;
      berge(k, z, W, hy, gr * 0.36, gr * 0.75, { dunkel: "#380a2a", mittel: "#6d1740", hell: "#a82b50" }); yield;
      const kx = W * (view.quer ? 0.6 : 0.63);
      const n = Math.max(3, Math.round(W / (112 * einheit)));
      for (let i = 0; i < n * 2; i += 1) { const x = z() * W; if (Math.abs(x - kx) > gr * 0.35) tanne(k, z, x, hy + 2, gr * (0.24 + z() * 0.2), TANNEROT); yield; }
      for (let i = 0; i < n; i += 1) { const x = (W * (i + 0.5)) / n; if (Math.abs(x - kx - gr * 0.12) > gr * 0.42) haus(k, z, x, hy + 3, (W / n) * 0.74, gr * (0.36 + z() * 0.1), HOLZROT, { spalten: 2 }); yield; }
      kirche(k, z, kx, hy + 3, Math.min(gr * 0.96, (hy - view.frei * 0.5) * 0.93), HOLZROT); yield;
      schattenKante(k, z, 0, W, hy + 5, 15, "rgba(24, 4, 20, 0.85)"); yield;
      // Grabkreuze und Mauern am Rand
      yield* seiten(k, z, seite, hy, H, (x, y, b, li) => { if (z() < 0.5) haus(k, z, x, y, b * 0.84, b * 1.0, HOLZROT, { spalten: 2, tuerX: li ? 0.26 : -0.26 }); else tanne(k, z, x, y, b * 1.25, TANNEROT); }, "rgba(24, 4, 20, 0.7)");
    }
    // Ganz vorn, unten am Rand: verschneite Äste, dunkel und nah.
    const f = [TANNEDORF, TANNEWALD, { dunkel: "#0a0f3a", schnee: "#b9d6ff", kerbe: "#2f49ab" }, TANNEROT][o];
    const u = H - (fy + fh);
    vorn(k, z, W, H, Math.max(14, u * 0.95 + 5), f);
  }

  // Links und rechts des Platzes stehen Dinge hintereinander, von oben nach
  // unten, in versetzten Reihen.
  function* seiten(k, z, breit, hy, H, ding, schatten, dichte = 0.62) {
    if (breit < 16) return;
    const b = Math.min(breit, 150);
    for (const li of [true, false]) {
      const liste = [];
      const m = Math.max(1, Math.round((breit / b) * (dichte < 0.5 ? 2 : 1)));
      for (let i = 0; i < m; i += 1) {
        const u = breit * ((i + 0.5) / m) - b * (m > 1 ? 0.12 : 0.1);
        let y = hy + b * (0.55 + z() * 0.4);
        while (y < H + b * 1.3) {
          const x = u + (z() - 0.5) * b * (dichte < 0.5 ? 0.3 : 0.08);
          liste.push([li ? x : view.cssW - x, y, b * (0.84 + z() * 0.3)]);
          y += b * (dichte + 0.12 + z() * 0.35) * 1.5;
        }
      }
      liste.sort((p, q) => p[1] - q[1]);
      for (const [x, y, g1] of liste) {
        schattenKante(k, z, x - g1 * 0.45, x + g1 * 0.45, y + 3, 10, schatten);
        ding(x, y, g1, li);
        yield;
      }
    }
  }
  function vorn(k, z, W, H, h, f) {
    k.fillStyle = f.dunkel;
    k.beginPath();
    k.moveTo(0, H);
    let x = -10;
    k.lineTo(-10, H - h * 0.4);
    while (x < W + 20) { const b = 16 + z() * 26, t = h * (0.45 + z() * 0.75); k.lineTo(x + b * 0.5, H - t); k.lineTo(x + b * 0.62, H - t * 0.45); x += b; }
    k.lineTo(W + 20, H); k.closePath(); k.fill();
    k.fillStyle = f.schnee;
    k.beginPath();
    for (x = 0; x < W; x += 14 + z() * 22) { const t = h * (0.3 + z() * 0.45); kerbe(k, x, H - t * 0.5, x + 12 + z() * 16, H - t, 1.4 + z() * 1.6, -2); }
    k.fill();
    k.fillStyle = f.kerbe;
    k.beginPath();
    for (x = 0; x < W; x += 12 + z() * 16) kerbe(k, x, H - 1, x + 6 + z() * 8, H - h * (0.25 + z() * 0.3), 0.9 + z());
    k.fill();
  }
