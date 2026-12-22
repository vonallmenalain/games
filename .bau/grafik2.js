  // ---------------------------------------------------------------------------
  // Die Muster: alles, was auf Wänden, Möbeln und Papierfiguren zu sehen ist,
  // wird beim Laden einmal gemalt (MUSTER_N Tafeln zu 512 × 512).
  // ---------------------------------------------------------------------------
  function zufallVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const grau = (v, a = 1) => `rgba(${Math.round(v)},${Math.round(v)},${Math.round(v)},${a})`;

  // Eine Papierfigur (Feet bei y = 250, gut 200 hoch, Mitte x = 128): zuerst
  // ganz in Papierweiss und etwas dicker – der ausgeschnittene Rand –, dann in
  // Farbe.
  function figur(q, ox, oy, malen) {
    for (const rand of [true, false]) {
      q.save();
      q.beginPath(); q.rect(ox, oy, 256, 256); q.clip();
      q.translate(ox, oy);
      q.lineJoin = "round"; q.lineCap = "round";
      const P = "#fff6e2";
      const H = {
        form(f, pfad) { q.beginPath(); pfad(q); q.closePath(); q.fillStyle = rand ? P : f; q.fill(); if (rand) { q.strokeStyle = P; q.lineWidth = 7; q.stroke(); } },
        kreis(f, x, y, r, r2 = r) { q.beginPath(); q.ellipse(x, y, r, r2, 0, 0, TAU); q.fillStyle = rand ? P : f; q.fill(); if (rand) { q.strokeStyle = P; q.lineWidth = 7; q.stroke(); } },
        zug(f, b, ...pt) { q.beginPath(); q.moveTo(pt[0], pt[1]); for (let i = 2; i < pt.length; i += 2) q.lineTo(pt[i], pt[i + 1]); q.strokeStyle = rand ? P : f; q.lineWidth = b + (rand ? 7 : 0); q.stroke(); },
        fein(f, b, ...pt) { if (rand) return; q.beginPath(); q.moveTo(pt[0], pt[1]); for (let i = 2; i < pt.length; i += 2) q.lineTo(pt[i], pt[i + 1]); q.strokeStyle = f; q.lineWidth = b; q.stroke(); },
        punkt(f, x, y, r) { if (rand) return; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fillStyle = f; q.fill(); },
      };
      malen(H, rand);
      q.restore();
    }
  }
  // Der Baukasten für Leute. o: haut, haar, frisur, kleid (oben), hose (unten),
  // rock, arme [links, rechts] als Punkte (Ellbogen, Hand), auge, bart …
  function mensch(q, ox, oy, o) {
    figur(q, ox, oy, (H) => {
      const { haut = "#f0b98d", haar = "#4a2a1a", kleid = "#c8553d", hose = "#2c3560", x = 128 } = o;
      const y0 = o.y ?? 0;
      if (o.vor) o.vor(H);
      if (o.rock) H.form(o.rock, (p) => { p.moveTo(x - 22, y0 + 130); p.lineTo(x + 22, y0 + 130); p.quadraticCurveTo(x + 34, y0 + 190, x + 50, y0 + 222); p.quadraticCurveTo(x, y0 + 236, x - 50, y0 + 222); p.quadraticCurveTo(x - 34, y0 + 190, x - 22, y0 + 130); });
      if (!o.ohneBeine) { H.zug(o.rock ? haut : hose, o.rock ? 11 : 19, x - 12, y0 + (o.rock ? 218 : 160), x - 13, y0 + 240); H.zug(o.rock ? haut : hose, o.rock ? 11 : 19, x + 12, y0 + (o.rock ? 218 : 160), x + 13, y0 + 240); H.zug("#2a1c22", 12, x - 14, y0 + 244, x - 22, y0 + 245); H.zug("#2a1c22", 12, x + 14, y0 + 244, x + 22, y0 + 245); }
      const arm = (s, a) => { if (!a) return; H.zug(o.aermel || kleid, 17, x + s * 26, y0 + 100, x + a[0], y0 + a[1], x + a[2], y0 + a[3]); H.kreis(haut, x + a[2], y0 + a[3], 10); };
      if (o.armeHinten) { arm(-1, o.arme?.[0]); arm(1, o.arme?.[1]); }
      const b = o.bauch ?? 30;
      H.form(kleid, (p) => { p.moveTo(x - 24, y0 + 88); p.quadraticCurveTo(x, y0 + 80, x + 24, y0 + 88); p.quadraticCurveTo(x + b + 6, y0 + 130, x + b - 4, y0 + 168); p.quadraticCurveTo(x, y0 + 176, x - b + 4, y0 + 168); p.quadraticCurveTo(x - b - 6, y0 + 130, x - 24, y0 + 88); });
      if (o.brust) o.brust(H);
      H.zug(haut, 15, x, y0 + 74, x, y0 + 88);
      if (o.haarHinten) o.haarHinten(H);
      H.kreis(haut, x, y0 + 52, 25, 27);
      H.kreis(haut, x + (o.schaut ?? 1) * 24, y0 + 56, 5);
      if (o.frisur) o.frisur(H, haar);
      const s = o.schaut ?? 0;
      if (o.schlaeft) { H.fein("#4a2a22", 3, x - 14, y0 + 53, x - 5, y0 + 53); H.fein("#4a2a22", 3, x + 5, y0 + 53, x + 14, y0 + 53); } else { H.punkt("#2a1a22", x - 9 + s * 5, y0 + 51, 3.4); H.punkt("#2a1a22", x + 9 + s * 5, y0 + 51, 3.4); }
      H.punkt("rgba(230,90,80,0.35)", x - 14, y0 + 62, 5.5); H.punkt("rgba(230,90,80,0.35)", x + 14, y0 + 62, 5.5);
      if (o.mund === "o") H.punkt("#7a1f2a", x + s * 4, y0 + 66, 6); else H.fein("#8a3a2e", 3, x - 7 + s * 4, y0 + 65, x + s * 4, y0 + 68, x + 7 + s * 4, y0 + 65);
      if (o.gesicht) o.gesicht(H);
      if (!o.armeHinten) { arm(-1, o.arme?.[0]); arm(1, o.arme?.[1]); }
      if (o.nach) o.nach(H);
    });
  }

  const FRISUR = {
    kurz: (H, f) => H.form(f, (p) => { p.moveTo(101, 52); p.quadraticCurveTo(100, 22, 128, 21); p.quadraticCurveTo(156, 22, 155, 52); p.quadraticCurveTo(146, 36, 128, 38); p.quadraticCurveTo(110, 36, 101, 52); }),
    dutt: (H, f) => { H.kreis(f, 128, 16, 12); FRISUR.kurz(H, f); },
    lang: (H, f) => { H.zug(f, 13, 104, 40, 99, 78); H.zug(f, 13, 152, 40, 157, 78); FRISUR.kurz(H, f); },
    glatze: (H, f) => { H.zug(f, 9, 103, 44, 102, 58); H.zug(f, 9, 153, 44, 154, 58); },
  };

  function musterMalen(q, i) {
    const r = zufallVon(1000 + i * 77);
    const S = MUSTER_PX;
    const fuell = (v) => { q.fillStyle = grau(v); q.fillRect(0, 0, S, S); };
    const korn = (n, a, gr = 3) => { for (let k = 0; k < n; k += 1) { q.fillStyle = grau(r() < 0.5 ? 0 : 255, r() * a); q.fillRect(r() * S, r() * S, 1 + r() * gr, 1 + r() * gr); } };
    q.clearRect(0, 0, S, S);
    if (i === M.putz) { fuell(248); for (let k = 0; k < 60; k += 1) { const g2 = q.createRadialGradient(0, 0, 0, 0, 0, 1); g2.addColorStop(0, grau(r() < 0.5 ? 200 : 255, 0.12)); g2.addColorStop(1, grau(255, 0)); q.save(); q.translate(r() * S, r() * S); q.scale(30 + r() * 60, 20 + r() * 40); q.fillStyle = g2; q.fillRect(-1, -1, 2, 2); q.restore(); } korn(2600, 0.06); }
    if (i === M.ziegel) {
      fuell(176);
      const hoch2 = 32, breit2 = 64;
      for (let z = 0; z < 16; z += 1) for (let k = -1; k < 8; k += 1) { const x = k * breit2 + (z % 2) * 32, v = 215 + Math.floor(zufallVon(z * 31 + ((k + 8) % 8))() * 40); for (const dx of [0, S]) { q.fillStyle = grau(v); q.fillRect(x + dx + 2, z * hoch2 + 2, breit2 - 4, hoch2 - 4); q.fillStyle = grau(255, 0.35); q.fillRect(x + dx + 2, z * hoch2 + 2, breit2 - 4, 3); q.fillStyle = grau(60, 0.22); q.fillRect(x + dx + 2, z * hoch2 + hoch2 - 6, breit2 - 4, 4); } }
      korn(2000, 0.08);
    }
    if (i === M.holz) {
      fuell(235);
      for (let b = 0; b < 4; b += 1) { q.fillStyle = grau(215 + r() * 40); q.fillRect(0, b * 128, S, 128); for (let k = 0; k < 26; k += 1) { const y = b * 128 + r() * 124; q.strokeStyle = grau(120, 0.1 + r() * 0.16); q.lineWidth = 1 + r() * 2.5; q.beginPath(); q.moveTo(0, y); q.bezierCurveTo(170, y + (r() - 0.5) * 14, 340, y + (r() - 0.5) * 14, S, y); q.stroke(); } q.fillStyle = grau(40, 0.5); q.fillRect(0, b * 128, S, 4); q.fillStyle = grau(255, 0.3); q.fillRect(0, b * 128 + 4, S, 3); }
    }
    if (i === M.schindel) {
      fuell(120);
      for (let z = 8; z >= -1; z -= 1) for (let k = -1; k < 8; k += 1) { const x = k * 64 + (z % 2 ? 32 : 0), y = z * 64, v = 190 + Math.floor(zufallVon(((z + 8) % 8) * 17 + ((k + 8) % 8) * 3)() * 60); for (const dx of [0, S]) { const g2 = q.createLinearGradient(0, y, 0, y + 74); g2.addColorStop(0, grau(v - 55)); g2.addColorStop(0.5, grau(v)); g2.addColorStop(1, grau(v - 12)); q.fillStyle = g2; q.beginPath(); q.moveTo(x + dx + 2, y); q.lineTo(x + dx + 62, y); q.lineTo(x + dx + 62, y + 42); q.quadraticCurveTo(x + dx + 60, y + 72, x + dx + 32, y + 73); q.quadraticCurveTo(x + dx + 4, y + 72, x + dx + 2, y + 42); q.fill(); q.strokeStyle = grau(60, 0.35); q.lineWidth = 2; q.stroke(); } }
    }
    if (i === M.streifen) { fuell(236); for (let k = 0; k < 8; k += 1) { q.fillStyle = grau(k % 2 ? 255 : 205); q.fillRect(k * 64, 0, 64, S); q.fillStyle = grau(170, 0.5); q.fillRect(k * 64 + 29, 0, 6, S); } }
    if (i === M.damast) { fuell(222); for (let z = 0; z < 5; z += 1) for (let k = 0; k < 5; k += 1) { const x = k * 128 + (z % 2) * 64, y = z * 128; for (const dx of [0, -S]) { q.save(); q.translate(x + dx, y); q.fillStyle = grau(255, 0.75); for (let b = 0; b < 4; b += 1) { q.rotate(Math.PI / 2); q.beginPath(); q.moveTo(0, 6); q.quadraticCurveTo(26, 26, 0, 58); q.quadraticCurveTo(-26, 26, 0, 6); q.fill(); } q.fillStyle = grau(150, 0.6); q.beginPath(); q.arc(0, 0, 9, 0, TAU); q.fill(); q.restore(); } } }
    if (i === M.punkte) { fuell(228); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) { q.fillStyle = grau((z + k) % 2 ? 255 : 190); q.beginPath(); q.arc(k * 64 + 32, z * 64 + 32, 13, 0, TAU); q.fill(); } }
    if (i === M.fliesen) { fuell(150); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) { const v = 205 + r() * 50; q.fillStyle = grau(v); q.fillRect(k * 64 + 3, z * 64 + 3, 58, 58); q.fillStyle = grau(255, 0.4); q.beginPath(); q.moveTo(k * 64 + 3, z * 64 + 3); q.lineTo(k * 64 + 61, z * 64 + 3); q.lineTo(k * 64 + 3, z * 64 + 40); q.fill(); q.strokeStyle = grau(120, 0.4); q.lineWidth = 3; q.beginPath(); q.arc(k * 64 + ((z + k) % 2 ? 3 : 61), z * 64 + 61, 34, ((z + k) % 2 ? -0.5 : -1) * Math.PI, ((z + k) % 2 ? 0 : -0.5) * Math.PI); q.stroke(); } }
    if (i === M.parkett) { fuell(200); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) for (let b = 0; b < 4; b += 1) { q.fillStyle = grau(195 + r() * 60); if ((z + k) % 2) q.fillRect(k * 64, z * 64 + b * 16 + 1, 64, 14); else q.fillRect(k * 64 + b * 16 + 1, z * 64, 14, 64); } }
    if (i === M.quader) {
      fuell(190);
      for (let z = 0; z < 4; z += 1) for (let k = -1; k < 3; k += 1) { const x = k * 256 + (z % 2) * 128, v = 226 + Math.floor(zufallVon(z * 13 + ((k + 2) % 2) * 5 + 3)() * 28); for (const dx of [0, S]) { q.fillStyle = grau(v); q.fillRect(x + dx + 4, z * 128 + 4, 248, 120); q.fillStyle = grau(255, 0.5); q.fillRect(x + dx + 4, z * 128 + 4, 248, 5); q.fillRect(x + dx + 4, z * 128 + 4, 5, 120); q.fillStyle = grau(80, 0.25); q.fillRect(x + dx + 4, z * 128 + 118, 248, 6); q.fillRect(x + dx + 246, z * 128 + 4, 6, 120); } }
      korn(3000, 0.07);
    }
    if (i >= M.leute && i < M.leute + 4) leuteMalen(q, i - M.leute);
    if (i === M.dinge) dingeMalen(q, r);
    if (i === M.zeichen) {
      q.textAlign = "center"; q.textBaseline = "middle"; q.font = "900 116px Georgia, 'Times New Roman', serif"; q.fillStyle = "#fff";
      [..."0123456789+m"].forEach((c, k) => q.fillText(c, (k % 4) * 128 + 64, Math.floor(k / 4) * 128 + 68));
      q.fillRect(0, 384, 128, 128);
    }
    if (i === M.funken) funkenMalen(q);
    if (i === M.laub) { for (let k = 0; k < 420; k += 1) { const x = r() * S, y = r() * S, w = r() * TAU, g2 = 13 + r() * 13; for (const dx of [0, S, -S]) for (const dy of [0, S, -S]) { if (x + dx < -30 || x + dx > S + 30 || y + dy < -30 || y + dy > S + 30) continue; q.save(); q.translate(x + dx, y + dy); q.rotate(w); q.fillStyle = grau(130 + ((k * 37) % 125)); q.beginPath(); q.moveTo(0, -g2); q.quadraticCurveTo(g2, -g2 * 0.4, g2 * 0.5, g2 * 0.6); q.lineTo(0, g2); q.lineTo(-g2 * 0.5, g2 * 0.6); q.quadraticCurveTo(-g2, -g2 * 0.4, 0, -g2); q.fill(); q.restore(); } } }
    if (i === M.stadt) {
      // Die Dächer der Stadt, hinten hell, vorne dunkel, mit Fensterchen.
      for (const [b, v, h] of [[14, 200, 250], [10, 150, 190], [7, 100, 130]]) for (let k = 0; k < b; k += 1) {
        const w = S / b, x = k * w, hh = h * (0.6 + r() * 0.5), y = S - hh; q.fillStyle = grau(v); q.fillRect(x, y, w + 1, hh);
        const a = r(); q.beginPath();
        if (a < 0.45) { q.moveTo(x, y + 1); q.lineTo(x + w / 2, y - w * 0.6); q.lineTo(x + w, y + 1); } else if (a < 0.6) { q.moveTo(x + w * 0.3, y + 1); q.lineTo(x + w * 0.3, y - w * 0.5); q.lineTo(x + w * 0.5, y - w * 1.5); q.lineTo(x + w * 0.7, y - w * 0.5); q.lineTo(x + w * 0.7, y + 1); } else { q.ellipse(x + w / 2, y + 1, w * 0.4, w * 0.4, 0, Math.PI, 0); } q.fill();
        for (let n = 0; n < 10; n += 1) if (r() < 0.6) { q.fillStyle = "rgba(255,214,130,0.95)"; q.fillRect(x + 5 + r() * (w - 14), y + 8 + r() * (hh - 20), 5, 7); }
      }
    }
    if (i === M.wolke) { for (let k = 0; k < 46; k += 1) { const x = S / 2 + (r() - 0.5) * 330, y = 290 + (r() - 0.5) * 90 - 60 * Math.cos((x - S / 2) / 160), R = 34 + r() * 62; const g2 = q.createRadialGradient(x, y, 0, x, y, R); g2.addColorStop(0, "rgba(255,255,255,0.55)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.fillRect(x - R, y - R, 2 * R, 2 * R); } }
    if (i === M.pflaster) { fuell(110); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) { const x = k * 64 + (z % 2) * 32, v = 175 + r() * 70; for (const dx of [0, -S]) { q.fillStyle = grau(v); q.beginPath(); q.ellipse(x + dx + 32, z * 64 + 32, 29, 28, 0, 0, TAU); q.fill(); q.fillStyle = grau(255, 0.22); q.beginPath(); q.ellipse(x + dx + 26, z * 64 + 24, 15, 12, 0, 0, TAU); q.fill(); } } }
    if (i === M.schild) {
      const z = (n, t, bg, fg, font = "700 58px Georgia, serif", sp = "6px") => { q.fillStyle = bg; q.fillRect(0, n * 85.33, S, 85.33); q.strokeStyle = fg; q.lineWidth = 3; q.strokeRect(8, n * 85.33 + 8, S - 16, 69); q.fillStyle = fg; q.font = font; q.textAlign = "center"; q.textBaseline = "middle"; if ("letterSpacing" in q) q.letterSpacing = sp; q.fillText(t, S / 2, n * 85.33 + 46, S - 40); };
      z(0, "MUSIKHAUS", "#3a1520", "#f3d38a"); z(1, "KLAVIERZÜGLER", "#234a5a", "#fbe7b8", "700 50px Georgia, serif", "3px"); z(2, "HIER!", "#fff3cf", "#b3201e", "900 66px Georgia, serif", "10px"); z(3, "BÄCKEREI", "#5a2f1c", "#ffe2ab"); z(4, "DACHCAFÉ", "#1f4a44", "#ffe9b8"); z(5, "STERNWARTE", "#141a44", "#f3d38a");
      if ("letterSpacing" in q) q.letterSpacing = "0px";
    }
    if (i === M.tiere) tiereMalen(q);
    if (i === M.sterne) { fuell(205); for (let k = 0; k < 26; k += 1) { stern(q, r() * S, r() * S, 6 + r() * 14, grau(255)); } for (let k = 0; k < 60; k += 1) { q.fillStyle = grau(255); q.fillRect(r() * S, r() * S, 3, 3); } }
  }
  function stern(q, x, y, r, f, n = 5, innen = 0.42) {
    q.fillStyle = f; q.beginPath();
    for (let k = 0; k < n * 2; k += 1) { const w = (k / (n * 2)) * TAU - Math.PI / 2, R = k % 2 ? r * innen : r; q[k ? "lineTo" : "moveTo"](x + Math.cos(w) * R, y + Math.sin(w) * R); }
    q.closePath(); q.fill();
  }

  // Sechzehn Papierleute (je Tafel vier): was hinter den Fenstern lebt.
  // Nummer: 0 Oma winkt, 1 Zeitungsleser, 2 Geigerin, 3 Koch, 4 Ballerina, 5 Kind
  // mit Ballon, 6 Malerin, 7 Tanzpaar, 8 im Bett (schläft), 9 aufgeschreckt,
  // 10–12 Kundschaft (jubelt), 13 Opernsänger, 14 Katze, 15 Leserin.
  function leuteMalen(q, blatt) {
    const F = FRISUR;
    const alle = [
      { haar: "#e8e4e0", frisur: F.dutt, kleid: "#7d5aa6", rock: "#5d3f86", arme: [[-44, 128, -34, 158], [52, 78, 58, 30]], nach: (H) => { H.form("#fff", (p) => { p.moveTo(182, 24); p.lineTo(214, 8); p.lineTo(220, 38); p.lineTo(192, 40); }); H.fein("#7a5a3a", 2.5, 110, 51, 146, 51); H.punkt("rgba(255,255,255,.4)", 119, 51, 8); H.punkt("rgba(255,255,255,.4)", 137, 51, 8); } },
      { haar: "#6b4a2e", frisur: F.glatze, kleid: "#355c7d", bauch: 36, hose: "#6b4a3a", armeHinten: false, arme: [[-46, 126, -36, 112], [46, 126, 36, 112]], gesicht: (H) => H.zug("#6b4a2e", 8, 115, 63, 141, 63), nach: (H) => { H.form("#f4efe2", (p) => { p.moveTo(76, 92); p.lineTo(128, 100); p.lineTo(180, 92); p.lineTo(180, 150); p.lineTo(128, 158); p.lineTo(76, 150); }); H.fein("#555", 5, 86, 106, 120, 110); for (let k = 0; k < 4; k += 1) { H.fein("#999", 2, 86, 118 + k * 8, 120, 122 + k * 8); H.fein("#999", 2, 136, 122 + k * 8, 170, 118 + k * 8); } H.fein("#bbb", 2, 128, 100, 128, 158); } },
      { haar: "#2a1a22", frisur: F.lang, kleid: "#b3202e", rock: "#b3202e", arme: [[-50, 104, -38, 74], [54, 110, 30, 92]], schaut: -1, nach: (H) => { H.form("#a8582a", (p) => { p.ellipse(98, 82, 26, 13, -0.35, 0, TAU); }); H.zug("#3a1c12", 5, 78, 88, 48, 100); H.zug("#e8d8b0", 3, 62, 50, 168, 104); H.fein("#3a1c12", 2, 82, 86, 118, 74); } },
      { haar: "#3a2a20", kleid: "#fbf6ea", bauch: 38, hose: "#4a4f66", arme: [[-46, 130, -20, 142], [56, 112, 72, 96]], frisur: (H) => { H.form("#ffffff", (p) => { p.moveTo(104, 40); p.lineTo(102, 14); p.quadraticCurveTo(92, -4, 112, -2); p.quadraticCurveTo(128, -14, 144, -2); p.quadraticCurveTo(166, -4, 154, 14); p.lineTo(152, 40); }); }, y: 8, gesicht: (H) => { H.zug("#3a2a20", 6, 114, 70, 124, 66); H.zug("#3a2a20", 6, 132, 66, 142, 70); }, nach: (H) => { H.zug("#33363f", 7, 200, 104, 226, 86); H.kreis("#33363f", 214, 84, 24, 9); H.kreis("#f3c04a", 214, 78, 15, 6); } },
      { haar: "#5a3420", frisur: F.dutt, kleid: "#f29bb4", rock: null, haut: "#e9ac84", aermel: "#e9ac84", bauch: 24, ohneBeine: true, arme: [[-40, 60, -12, 8], [40, 60, 12, 8]], armeHinten: true, vor: (H) => { H.zug("#f7c6b4", 13, 128, 170, 126, 244); H.zug("#f7c6b4", 13, 132, 172, 176, 200, 212, 182); H.form("#ffd3df", (p) => { p.ellipse(128, 166, 62, 17, 0, 0, TAU); }); H.zug("#e0698c", 11, 126, 240, 127, 249); } },
      { haar: "#c98a3a", frisur: F.kurz, kleid: "#f2c14e", hose: "#3d7ea6", y: 60, bauch: 25, ohneBeine: true, arme: [[-40, 120, -44, 140], [44, 82, 52, 60]], nach: (H) => { H.fein("#8a6a5a", 2.5, 180, 120, 190, 74); H.kreis("#e63946", 192, 42, 27, 32); H.punkt("rgba(255,255,255,.5)", 183, 30, 7); H.zug("#3d7ea6", 18, 118, 226, 117, 246); H.zug("#3d7ea6", 18, 138, 226, 139, 246); } },
      { haar: "#a63d2f", frisur: F.lang, kleid: "#2a9d8f", hose: "#264653", schaut: 1, arme: [[-44, 128, -30, 144], [54, 104, 66, 84]], nach: (H) => { H.zug("#8a5a2a", 5, 192, 84, 214, 66); H.zug("#e9c46a", 8, 212, 68, 220, 60); H.kreis("#d9a066", 96, 148, 20, 14); H.punkt("#e63946", 88, 146, 4); H.punkt("#457b9d", 98, 142, 4); H.punkt("#f4d35e", 106, 150, 4); } },
      null,
      null,
      { haar: "#c9c4c0", kleid: "#dfe8f4", hose: "#dfe8f4", mund: "o", arme: [[-58, 80, -66, 28], [58, 80, 66, 28]], frisur: (H) => { H.form("#5b8dc9", (p) => { p.moveTo(98, 44); p.quadraticCurveTo(110, 0, 176, 8); p.quadraticCurveTo(162, 24, 158, 44); }); H.kreis("#fff", 180, 12, 9); H.zug("#fff", 9, 100, 44, 156, 44); }, gesicht: (H) => { H.fein("#3a2a22", 4, 110, 42, 124, 47); H.fein("#3a2a22", 4, 146, 42, 132, 47); } },
      { haar: "#e9c46a", frisur: F.lang, kleid: "#e76f51", rock: "#e76f51", mund: "o", arme: [[-54, 76, -60, 26], [54, 76, 60, 26]] },
      { haar: "#3a2418", frisur: F.kurz, haut: "#c98a5e", kleid: "#457b9d", hose: "#1d3557", bauch: 33, mund: "o", arme: [[-54, 76, -52, 24], [54, 76, 68, 34]], gesicht: (H) => H.zug("#3a2418", 7, 115, 61, 141, 61) },
      { haar: "#8a4b2a", frisur: F.dutt, haut: "#f3c9a5", kleid: "#6a994e", rock: "#386641", mund: "o", arme: [[-52, 76, -64, 34], [54, 76, 50, 22]] },
      { haar: "#1f1a22", frisur: F.kurz, kleid: "#20222e", hose: "#20222e", bauch: 46, mund: "o", arme: [[-60, 120, -74, 100], [60, 118, 78, 92]], brust: (H) => { H.form("#fff", (p) => { p.moveTo(114, 86); p.lineTo(142, 86); p.lineTo(136, 150); p.lineTo(120, 150); }); H.form("#c1121f", (p) => { p.moveTo(128, 92); p.lineTo(114, 84); p.lineTo(114, 100); p.lineTo(142, 84); p.lineTo(142, 100); }); }, gesicht: (H) => H.form("#1f1a22", (p) => { p.moveTo(112, 74); p.quadraticCurveTo(128, 96, 144, 74); p.quadraticCurveTo(128, 80, 112, 74); }) },
      null,
      { haar: "#20202a", frisur: F.lang, kleid: "#f4a259", rock: "#5b8e7d", arme: [[-40, 124, -14, 116], [40, 124, 14, 116]], gesicht: (H) => { H.fein("#333", 2.5, 108, 51, 148, 51); }, nach: (H) => { H.form("#8c1c13", (p) => { p.moveTo(98, 98); p.lineTo(128, 106); p.lineTo(158, 98); p.lineTo(158, 134); p.lineTo(128, 142); p.lineTo(98, 134); }); H.fein("#f4e4c0", 3, 128, 106, 128, 142); } },
    ];
    for (let k = 0; k < 4; k += 1) {
      const nr = blatt * 4 + k, ox = (k % 2) * 256, oy = Math.floor(k / 2) * 256, o = alle[nr];
      if (o) { mensch(q, ox, oy, o); continue; }
      if (nr === 7) {
        // Ein Paar, das tanzt.
        q.save(); mensch(q, ox, oy, { x: 100, haar: "#1f1a22", frisur: (H, f) => H.form(f, (p) => { p.moveTo(73, 52); p.quadraticCurveTo(72, 22, 100, 21); p.quadraticCurveTo(128, 22, 127, 52); p.quadraticCurveTo(116, 36, 100, 38); p.quadraticCurveTo(84, 36, 73, 52); }), kleid: "#22304f", hose: "#22304f", schaut: 1, arme: [[-44, 122, 22, 124], [58, 88, 106, 70]] }); q.restore();
        const alt = q.globalCompositeOperation; mensch(q, ox, oy, { x: 160, haar: "#b5651d", frisur: (H, f) => { H.kreis(f, 176, 30, 12); H.form(f, (p) => { p.moveTo(133, 52); p.quadraticCurveTo(132, 22, 160, 21); p.quadraticCurveTo(188, 22, 187, 52); p.quadraticCurveTo(176, 36, 160, 38); p.quadraticCurveTo(144, 36, 133, 52); }); }, kleid: "#d62246", rock: "#d62246", schaut: -1, arme: [[-46, 96, -58, 102], [44, 88, 46, 70]] }); q.globalCompositeOperation = alt;
      }
      if (nr === 8) figur(q, ox, oy, (H) => {
        // Im Bett, von der Seite: Kopf auf dem Kissen, Decke darüber.
        H.form("#f6f2ea", (p) => { p.ellipse(56, 196, 44, 20, -0.1, 0, TAU); });
        H.kreis("#f0b98d", 72, 176, 24, 22); H.form("#5b8dc9", (p) => { p.moveTo(52, 164); p.quadraticCurveTo(70, 134, 26, 150); p.quadraticCurveTo(24, 176, 52, 190); }); H.kreis("#fff", 24, 154, 8);
        H.fein("#4a2a22", 3, 78, 174, 88, 176); H.fein("#8a3a2e", 3, 80, 187, 90, 186); H.punkt("rgba(230,90,80,.4)", 76, 184, 5);
        H.form("#8f5bb0", (p) => { p.moveTo(90, 196); p.quadraticCurveTo(130, 150, 200, 172); p.quadraticCurveTo(250, 178, 250, 214); p.lineTo(20, 214); p.quadraticCurveTo(60, 204, 90, 196); });
        for (let k2 = 0; k2 < 4; k2 += 1) H.fein("#b583d2", 6, 118 + k2 * 34, 172, 110 + k2 * 36, 212);
      });
      if (nr === 14) figur(q, ox, oy, (H) => {
        H.zug("#2b2430", 13, 176, 240, 214, 226, 210, 184, 222, 168);
        H.form("#2b2430", (p) => { p.moveTo(92, 248); p.quadraticCurveTo(84, 170, 122, 156); p.quadraticCurveTo(178, 168, 184, 248); });
        H.kreis("#2b2430", 118, 142, 31, 27); H.form("#2b2430", (p) => { p.moveTo(90, 132); p.lineTo(92, 98); p.lineTo(114, 120); }); H.form("#2b2430", (p) => { p.moveTo(146, 132); p.lineTo(146, 98); p.lineTo(122, 120); });
        H.punkt("#ffd23f", 107, 142, 6); H.punkt("#ffd23f", 130, 142, 6); H.punkt("#111", 108, 142, 2.6); H.punkt("#111", 131, 142, 2.6); H.punkt("#f29bb4", 119, 151, 3);
      });
    }
  }

  // Bilder, Zifferblatt, Bücher, Tasten, Fassboden und Käse.
  function dingeMalen(q, r) {
    const z = (x, y, w, h, f) => { q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.translate(x, y); f(); q.restore(); };
    // Der Fassboden (0, 0, 256): Dauben, Eisenring, ein Zapfen, eine Traube.
    z(0, 0, 256, 256, () => {
      q.fillStyle = "#8a5228"; q.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 8; k += 1) { q.fillStyle = ["#a8683a", "#96592e", "#b0703f", "#9c5f33"][k % 4]; q.fillRect(k * 32, 0, 30, 256); }
      q.strokeStyle = "#4a4650"; q.lineWidth = 20; q.beginPath(); q.arc(128, 128, 114, 0, TAU); q.stroke(); q.strokeStyle = "#8d8896"; q.lineWidth = 5; q.beginPath(); q.arc(128, 128, 119, 0, TAU); q.stroke();
      q.fillStyle = "#6b2c5e"; for (const [a, b] of [[104, 84], [128, 80], [152, 84], [112, 106], [142, 106], [128, 126]]) { q.beginPath(); q.arc(a, b, 14, 0, TAU); q.fill(); } q.fillStyle = "#c98ab8"; for (const [a, b] of [[100, 80], [124, 76], [148, 80], [108, 102], [138, 102], [124, 122]]) { q.beginPath(); q.arc(a, b, 4, 0, TAU); q.fill(); }
      q.strokeStyle = "#4f772d"; q.lineWidth = 6; q.beginPath(); q.moveTo(128, 72); q.quadraticCurveTo(126, 56, 140, 48); q.stroke();
      q.fillStyle = "#3a2418"; q.beginPath(); q.arc(128, 190, 13, 0, TAU); q.fill(); q.fillStyle = "#d9b38c"; q.beginPath(); q.arc(128, 190, 8, 0, TAU); q.fill();
    });
    // Der Käse (256, 0, 256): gelb, Löcher, Rinde.
    z(256, 0, 256, 256, () => {
      q.fillStyle = "#ffd447"; q.fillRect(0, 0, 256, 256);
      q.strokeStyle = "#e09f1f"; q.lineWidth = 16; q.beginPath(); q.arc(128, 128, 120, 0, TAU); q.stroke();
      for (const [a, b, c] of [[80, 74, 24], [160, 60, 15], [186, 126, 27], [128, 146, 17], [70, 160, 19], [150, 200, 22], [104, 214, 10], [120, 98, 10], [48, 116, 9]]) { q.fillStyle = "#c98612"; q.beginPath(); q.arc(a, b, c, 0, TAU); q.fill(); q.fillStyle = "#eab22c"; q.beginPath(); q.arc(a + c * 0.18, b + c * 0.22, c * 0.78, 0, TAU); q.fill(); }
    });
    // Acht kleine (128): Zifferblatt, Berge, Bildnis, Abstraktes, Bücher, Tasten, Ornament, Post.
    z(0, 256, 128, 128, () => { q.fillStyle = "#c99a3c"; q.beginPath(); q.arc(64, 64, 63, 0, TAU); q.fill(); q.fillStyle = "#fffaf0"; q.beginPath(); q.arc(64, 64, 53, 0, TAU); q.fill(); q.fillStyle = "#2a1a22"; for (let k = 0; k < 12; k += 1) { q.save(); q.translate(64, 64); q.rotate((k / 12) * TAU); q.fillRect(-2.5, -50, 5, k % 3 ? 8 : 14); q.restore(); } q.lineCap = "round"; q.strokeStyle = "#2a1a22"; q.lineWidth = 7; q.beginPath(); q.moveTo(64, 64); q.lineTo(44, 46); q.stroke(); q.lineWidth = 5; q.beginPath(); q.moveTo(64, 64); q.lineTo(88, 34); q.stroke(); });
    z(128, 256, 128, 128, () => { q.fillStyle = "#f7c59f"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#fff3b0"; q.beginPath(); q.arc(92, 34, 14, 0, TAU); q.fill(); q.fillStyle = "#6d6875"; q.beginPath(); q.moveTo(0, 96); q.lineTo(40, 26); q.lineTo(74, 80); q.lineTo(96, 50); q.lineTo(128, 96); q.lineTo(128, 128); q.lineTo(0, 128); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(28, 48); q.lineTo(40, 26); q.lineTo(52, 46); q.lineTo(40, 42); q.fill(); q.fillStyle = "#588157"; q.fillRect(0, 100, 128, 28); });
    z(256, 256, 128, 128, () => { q.fillStyle = "#4a5759"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#1f1a22"; q.beginPath(); q.ellipse(64, 126, 46, 40, 0, 0, TAU); q.fill(); q.fillStyle = "#e8b98e"; q.beginPath(); q.ellipse(64, 58, 22, 27, 0, 0, TAU); q.fill(); q.fillStyle = "#e8e4e0"; q.beginPath(); q.ellipse(64, 34, 28, 16, 0, 0, TAU); q.fill(); q.fillRect(36, 34, 10, 34); q.fillRect(82, 34, 10, 34); q.fillStyle = "#1f1a22"; q.fillRect(54, 54, 5, 5); q.fillRect(69, 54, 5, 5); });
    z(384, 256, 128, 128, () => { q.fillStyle = "#fefae0"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#d62828"; q.fillRect(14, 16, 50, 60); q.fillStyle = "#003049"; q.beginPath(); q.arc(84, 78, 30, 0, TAU); q.fill(); q.fillStyle = "#fcbf49"; q.beginPath(); q.moveTo(30, 116); q.lineTo(74, 50); q.lineTo(98, 116); q.fill(); });
    z(0, 384, 256, 128, () => { q.fillStyle = "#2a1a14"; q.fillRect(0, 0, 256, 128); for (const y of [0, 64]) { let x = 3; while (x < 248) { const w = 9 + r() * 13, h = 38 + r() * 18; q.fillStyle = ["#9b2226", "#005f73", "#ca6702", "#386641", "#6a4c93", "#e9d8a6", "#bb3e03", "#1d3557"][Math.floor(r() * 8)]; q.fillRect(x, y + 60 - h, w, h); q.fillStyle = "rgba(255,230,160,.7)"; q.fillRect(x + 2, y + 60 - h + 8, w - 4, 3); x += w + 1.5; } q.fillStyle = "#6b4226"; q.fillRect(0, y + 60, 256, 5); } });
    z(256, 384, 256, 64, () => { q.fillStyle = "#fffdf4"; q.fillRect(0, 0, 256, 64); q.fillStyle = "#9a9388"; for (let k = 1; k < 21; k += 1) q.fillRect(k * 12.2, 0, 2, 64); q.fillStyle = "#17141c"; for (let k = 0; k < 21; k += 1) if (![2, 6].includes(k % 7)) q.fillRect(k * 12.2 + 8, 0, 8, 38); });
    z(256, 448, 256, 64, () => { q.fillStyle = "#e9c46a"; q.fillRect(0, 0, 256, 64); q.strokeStyle = "#8a5a1a"; q.lineWidth = 4; for (let k = 0; k < 8; k += 1) { q.beginPath(); q.arc(k * 32 + 16, 34, 13, 0, TAU); q.stroke(); q.beginPath(); q.moveTo(k * 32 + 16, 21); q.lineTo(k * 32 + 16, 5); q.stroke(); } });
  }

  // 4 × 4 kleine Bilder zu 128: 0 Lichthof, 1 Funkeln, 2 Staub, 3 Feder, 4 Note, 5 Blatt, 6 Flocke,
  // 7 Strahlen, 8 Ring, 9 Strich, 10 Papier, 11 Taste, 12 Splitter, 13 Doppelnote, 14 Tropfen, 15 Pfeil.
  function funkenMalen(q) {
    const z = (n, f) => { q.save(); q.beginPath(); q.rect((n % 4) * 128, Math.floor(n / 4) * 128, 128, 128); q.clip(); q.translate((n % 4) * 128 + 64, Math.floor(n / 4) * 128 + 64); f(); q.restore(); };
    const hof = (r, st) => { const g2 = q.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([p, a]) => g2.addColorStop(p, `rgba(255,255,255,${a})`)); q.fillStyle = g2; q.fillRect(-64, -64, 128, 128); };
    z(0, () => hof(63, [[0, 1], [0.12, 0.72], [0.35, 0.28], [0.65, 0.08], [1, 0]]));
    z(1, () => { hof(40, [[0, 0.9], [0.3, 0.25], [1, 0]]); stern(q, 0, 0, 60, "#fff", 4, 0.09); });
    z(2, () => { for (let k = 0; k < 9; k += 1) { const x = Math.cos(k * 2.4) * k * 3, y = Math.sin(k * 2.4) * k * 3; const g2 = q.createRadialGradient(x, y, 0, x, y, 34); g2.addColorStop(0, "rgba(255,255,255,0.5)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.fillRect(-64, -64, 128, 128); } });
    z(3, () => { q.rotate(-0.7); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(-54, 0); q.quadraticCurveTo(-10, -26, 50, -4); q.quadraticCurveTo(0, 24, -54, 0); q.fill(); q.strokeStyle = "#b9bccb"; q.lineWidth = 3; q.beginPath(); q.moveTo(-60, 2); q.lineTo(46, -2); q.stroke(); });
    const note = (x) => { q.beginPath(); q.ellipse(x, 34, 17, 13, -0.4, 0, TAU); q.fill(); q.fillRect(x + 10, -44, 7, 78); };
    z(4, () => { q.fillStyle = "#fff"; note(-8); q.beginPath(); q.moveTo(9, -44); q.quadraticCurveTo(40, -22, 26, 6); q.quadraticCurveTo(28, -14, 9, -20); q.fill(); });
    z(5, () => { q.rotate(0.6); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -52); q.quadraticCurveTo(38, -10, 0, 46); q.quadraticCurveTo(-38, -10, 0, -52); q.fill(); q.strokeStyle = "#999"; q.lineWidth = 4; q.beginPath(); q.moveTo(0, -40); q.lineTo(0, 58); q.stroke(); });
    z(6, () => { q.strokeStyle = "#fff"; q.lineWidth = 7; q.lineCap = "round"; for (let k = 0; k < 6; k += 1) { q.rotate(TAU / 6); q.beginPath(); q.moveTo(0, 0); q.lineTo(0, -46); q.moveTo(-13, -40); q.lineTo(0, -26); q.lineTo(13, -40); q.stroke(); } });
    z(7, () => { for (let k = 0; k < 12; k += 1) { q.rotate(TAU / 12); const g2 = q.createLinearGradient(0, 0, 0, -62); g2.addColorStop(0, "rgba(255,255,255,0.75)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.beginPath(); q.moveTo(0, 0); q.lineTo(-7, -62); q.lineTo(7, -62); q.fill(); } });
    z(8, () => { q.strokeStyle = "#fff"; q.lineWidth = 8; q.beginPath(); q.arc(0, 0, 54, 0, TAU); q.stroke(); });
    z(9, () => { const g2 = q.createLinearGradient(-62, 0, 62, 0); g2.addColorStop(0, "rgba(255,255,255,0)"); g2.addColorStop(0.7, "rgba(255,255,255,0.8)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.fillRect(-62, -7, 124, 14); });
    z(10, () => { q.fillStyle = "#fff"; q.fillRect(-50, -50, 100, 100); });
    z(11, () => { q.fillStyle = "#fffdf4"; q.fillRect(-13, -58, 26, 116); q.fillStyle = "#cfc6b4"; q.fillRect(-13, 48, 26, 10); });
    z(12, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(-50, -12); q.lineTo(40, -20); q.lineTo(54, 6); q.lineTo(-20, 22); q.fill(); });
    z(13, () => { q.fillStyle = "#fff"; note(-34); note(18); q.fillRect(-24, -44, 59, 16); });
    z(14, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -46); q.quadraticCurveTo(34, 8, 0, 34); q.quadraticCurveTo(-34, 8, 0, -46); q.fill(); });
    z(15, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -52); q.lineTo(46, 2); q.lineTo(18, 2); q.lineTo(18, 50); q.lineTo(-18, 50); q.lineTo(-18, 2); q.lineTo(-46, 2); q.fill(); });
  }

  // Tiere und Luftfahrt, 4 × 4 zu 128: Taube 0 sitzt, 1 Flügel oben, 2 Flügel
  // unten; 3 Ente; 4 Vogel oben, 5 Vogel unten; 6 und 10: Heissluftballon
  // (zwei Felder hoch); 7 Eule; 8 Schwinge; 9 Hut; 11 Schal; 12 Blumen; 13 Brot.
  function tiereMalen(q) {
    const z = (n, f, hoch2 = 1) => { q.save(); q.beginPath(); q.rect((n % 4) * 128, Math.floor(n / 4) * 128, 128, 128 * hoch2); q.clip(); q.translate((n % 4) * 128, Math.floor(n / 4) * 128); q.lineJoin = "round"; q.lineCap = "round"; f(); q.restore(); };
    const form = (f, pfad, rand = "#fff6e2") => { q.beginPath(); pfad(); q.closePath(); if (rand) { q.strokeStyle = rand; q.lineWidth = 7; q.stroke(); } q.fillStyle = f; q.fill(); };
    const leib = () => { form("#8d99ae", () => { q.moveTo(18, 84); q.lineTo(4, 100); q.lineTo(34, 104); q.quadraticCurveTo(76, 116, 92, 78); q.quadraticCurveTo(94, 60, 104, 50); q.quadraticCurveTo(98, 28, 80, 36); q.quadraticCurveTo(70, 44, 68, 62); q.quadraticCurveTo(44, 64, 18, 84); }); q.fillStyle = "#5e8c7a"; q.beginPath(); q.ellipse(80, 60, 12, 8, -0.8, 0, TAU); q.fill(); q.fillStyle = "#f4a259"; q.beginPath(); q.moveTo(102, 42); q.lineTo(116, 50); q.lineTo(101, 52); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(90, 43, 5, 0, TAU); q.fill(); q.fillStyle = "#c1121f"; q.beginPath(); q.arc(91, 43, 3, 0, TAU); q.fill(); };
    z(0, () => { q.strokeStyle = "#e76f51"; q.lineWidth = 5; q.beginPath(); q.moveTo(56, 104); q.lineTo(56, 122); q.moveTo(70, 102); q.lineTo(70, 122); q.stroke(); leib(); form("#6b7690", () => { q.moveTo(24, 86); q.quadraticCurveTo(50, 64, 74, 72); q.quadraticCurveTo(66, 98, 24, 92); }, null); });
    z(1, () => { leib(); form("#aab4c8", () => { q.moveTo(46, 74); q.quadraticCurveTo(14, 40, 22, 4); q.quadraticCurveTo(58, 20, 74, 70); }); });
    z(2, () => { leib(); form("#6b7690", () => { q.moveTo(46, 74); q.quadraticCurveTo(28, 100, 40, 126); q.quadraticCurveTo(66, 112, 74, 72); }); });
    z(3, () => { form("#ffd23f", () => { q.moveTo(14, 78); q.quadraticCurveTo(8, 60, 18, 56); q.quadraticCurveTo(36, 72, 56, 66); q.quadraticCurveTo(44, 28, 78, 24); q.quadraticCurveTo(108, 26, 100, 60); q.quadraticCurveTo(118, 82, 96, 104); q.lineTo(34, 104); q.quadraticCurveTo(16, 98, 14, 78); }, null); q.fillStyle = "#f77f00"; q.beginPath(); q.ellipse(108, 52, 15, 7, 0.1, 0, TAU); q.fill(); q.fillStyle = "#1a1a22"; q.beginPath(); q.arc(84, 42, 5, 0, TAU); q.fill(); q.fillStyle = "#e9b52c"; q.beginPath(); q.ellipse(54, 82, 22, 12, -0.2, 0, TAU); q.fill(); });
    z(4, () => { q.strokeStyle = "#fff"; q.lineWidth = 9; q.beginPath(); q.moveTo(8, 40); q.quadraticCurveTo(42, 34, 64, 72); q.quadraticCurveTo(86, 34, 120, 40); q.stroke(); });
    z(5, () => { q.strokeStyle = "#fff"; q.lineWidth = 9; q.beginPath(); q.moveTo(12, 86); q.quadraticCurveTo(40, 52, 64, 62); q.quadraticCurveTo(88, 52, 116, 86); q.stroke(); });
    z(6, () => {
      const f = ["#e63946", "#fff3cf", "#e63946", "#fff3cf", "#e63946"];
      for (let k = 0; k < 5; k += 1) { const a = -1 + (k * 2) / 5, b = -1 + ((k + 1) * 2) / 5; q.fillStyle = f[k]; q.beginPath(); q.moveTo(64 + a * 12, 176); q.bezierCurveTo(64 + a * 40, 140, 64 + a * 62, 110, 64 + a * 56, 66); q.bezierCurveTo(64 + a * 50, 24, 64 + a * 20, 8, 64, 8); q.bezierCurveTo(64 + b * 20, 8, 64 + b * 50, 24, 64 + b * 56, 66); q.bezierCurveTo(64 + b * 62, 110, 64 + b * 40, 140, 64 + b * 12, 176); q.fill(); }
      q.fillStyle = "rgba(80,10,30,0.18)"; q.beginPath(); q.ellipse(84, 90, 34, 70, 0, 0, TAU); q.fill();
      q.strokeStyle = "#6b4226"; q.lineWidth = 3; q.beginPath(); q.moveTo(53, 176); q.lineTo(52, 208); q.moveTo(75, 176); q.lineTo(76, 208); q.stroke(); q.fillStyle = "#8a5228"; q.fillRect(48, 206, 32, 26); q.fillStyle = "#c98a4b"; q.fillRect(48, 206, 32, 6);
    }, 2);
    z(12, () => { for (let k = 0; k < 16; k += 1) { const x = 10 + ((k * 37) % 108), y = 34 + ((k * 53) % 62); q.fillStyle = k % 3 ? "#4f8a4a" : "#6aa84f"; q.beginPath(); q.ellipse(x, y + 16, 13, 17, k, 0, TAU); q.fill(); } for (let k = 0; k < 13; k += 1) { const x = 12 + ((k * 29) % 104), y = 26 + ((k * 47) % 58); q.fillStyle = "#fff"; for (let b = 0; b < 5; b += 1) { const w = (b / 5) * TAU; q.beginPath(); q.arc(x + Math.cos(w) * 7, y + Math.sin(w) * 7, 6.5, 0, TAU); q.fill(); } q.fillStyle = "#ffcf40"; q.beginPath(); q.arc(x, y, 4.5, 0, TAU); q.fill(); } });
    z(13, () => { form("#c98a4b", () => { q.ellipse(64, 74, 48, 26, 0, 0, TAU); }, null); q.strokeStyle = "#f4d3a0"; q.lineWidth = 6; for (const x of [40, 64, 88]) { q.beginPath(); q.moveTo(x - 8, 62); q.lineTo(x + 6, 86); q.stroke(); } });
  }

  function musterHoch() {
    const c = document.createElement("canvas");
    c.width = MUSTER_PX; c.height = MUSTER_PX;
    const q = c.getContext("2d", { willReadFrequently: true });
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, MUSTER_PX, MUSTER_PX, MUSTER_N);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (let i = 0; i < MUSTER_N; i += 1) {
      q.setTransform(1, 0, 0, 1, 0, 0);
      musterMalen(q, i);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, MUSTER_PX, MUSTER_PX, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    bild.tex = t;
    schraegScharf(true);
  }
  // Schräge Flächen (Böden, Seitenwände) schärfer abtasten – kostet, darum
  // nur, solange die Bilder rasch genug kommen.
  function schraegScharf(an) {
    const af = gl?.getExtension("EXT_texture_filter_anisotropic");
    if (!af || !bild.tex) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, bild.tex);
    gl.texParameterf(gl.TEXTURE_2D_ARRAY, af.TEXTURE_MAX_ANISOTROPY_EXT, an ? Math.min(2, gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1);
  }
  // Wo ein Feld einer Tafel liegt (n × n Felder, von oben links gezählt): u0, v0, u1, v1.
  const feldUV = (k, n) => { const w = 1 / n, x = k % n, y = Math.floor(k / n); return [x * w + 0.002, 1 - (y + 1) * w + 0.002, (x + 1) * w - 0.002, 1 - y * w - 0.002]; };
