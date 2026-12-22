  // ---------------------------------------------------------------------------
  // Das einfachere Bild ohne WebGL: dasselbe Brett in 2D
  // ---------------------------------------------------------------------------
  // Die Figuren malt einmal ein kleiner Rasterer aus denselben Netzen: Er
  // sortiert ihre Dreiecke nach der Tiefe und füllt sie, beleuchtet, in ein
  // Bild je Figur (beim Pferd je Haltung und Richtung, erst wenn nötig).
  const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.round(255 * clamp(v * k, 0, 1) ** 0.4545)).join(",")})`;
  function netzMalen(D, n, breit, { gross = 110, dreh = 0, knochen = null, stoffe = null } = {}) {
    const cw = Math.round(gross * 2.2), ch = Math.round(gross * 2.5);
    const cv = document.createElement("canvas");
    cv.width = cw; cv.height = ch;
    const c2 = cv.getContext("2d");
    const s = Math.sin(dreh), c = Math.cos(dreh), sn = view.sin, cs = view.cos;
    const T = [];
    const q = [0, 0, 0], m = [0, 0, 0];
    const haut = (o, ort) => {
      const v = [D[o], D[o + 1], D[o + 2]], w = ort ? 1 : 0;
      if (!knochen) return v;
      const a = D[o + 12 - (ort ? 0 : 3)] * 12, b = D[o + 13 - (ort ? 0 : 3)] * 12, g = D[o + 14 - (ort ? 0 : 3)];
      const r = [0, 0, 0];
      for (let i = 0; i < 3; i += 1) r[i] = [a, b].reduce((z, k, j) => z + (j ? 1 - g : g) * (knochen[k + i * 4] * v[0] + knochen[k + i * 4 + 1] * v[1] + knochen[k + i * 4 + 2] * v[2] + knochen[k + i * 4 + 3] * w), 0);
      return r;
    };
    const F = stoffe || [[0.035, 0.04, 0.06], [0.8, 0.46, 0.12], [1, 0.25, 0.04], [0.86, 0.85, 0.86]];
    for (let i = 0; i < n; i += 3) {
      const P2 = [];
      q.fill(0); m.fill(0);
      let tief = 0;
      for (let k = 0; k < 3; k += 1) {
        const o = (i + k) * breit;
        const v = haut(o, true), nn = haut(o + 3, false);
        const x = v[0] * c + v[2] * s, z = -v[0] * s + v[2] * c;
        const nx = nn[0] * c + nn[2] * s, nz = -nn[0] * s + nn[2] * c;
        P2.push(cw / 2 + x * gross, ch * 0.8 - (z * sn + v[1] * cs) * gross);
        tief += z * cs - v[1] * sn;
        q[0] += nx / 3; q[1] += nn[1] / 3; q[2] += nz / 3;
      }
      const licht = clamp(0.38 + 0.62 * (q[0] * -0.45 + q[1] * 0.75 + q[2] * -0.3), 0.1, 1.15);
      const st = D[i * breit + 10], ao = D[i * breit + 11];
      T.push({ P2, tief, f: rgb(F[st], st === 2 ? 1 : licht * (0.4 + 0.6 * ao) * (st === 0 ? 2.4 : 1)) });
    }
    T.sort((a, b) => b.tief - a.tief);
    c2.lineWidth = 0.7;
    for (const { P2, f } of T) {
      c2.fillStyle = f; c2.strokeStyle = f;
      c2.beginPath(); c2.moveTo(P2[0], P2[1]); c2.lineTo(P2[2], P2[3]); c2.lineTo(P2[4], P2[5]); c2.closePath();
      c2.fill(); c2.stroke();
    }
    return { cv, gross, ax: cw / 2, ay: ch * 0.8 };
  }

  function bildZweid(g) {
    const B = { ok: true, zweid: true };
    const figur = {}, pferde = new Map();
    let pferdD = null;
    let hinten = null, hintenK = "";
    const sprite = (art) => {
      if (!figur[art]) { const N = NETZE[art](); const M = netzPacken(N, 1, 1); figur[art] = netzMalen(M.daten, M.n, M.breit); }
      return figur[art];
    };
    function pferdBild(dreh, farbe = null) {
      const w = Math.round(dreh / (TAU / 16)) & 15;
      // Die Haltung in groben Stufen: Rumpf und ein Vorderbein genügen als Schlüssel.
      const key = `${w}|${Math.round(haltung[0] * 6)}|${Math.round(haltung[3] * 3)}|${Math.round(haltung[7] * 3)}|${farbe || ""}`;
      if (!pferde.has(key)) {
        if (pferde.size > 160) pferde.clear();
        if (!pferdD) pferdD = netzPacken(pferdNetz(), 1, 1, true);
        const s = farbe ? [farbe, farbe, farbe, farbe] : null;
        pferde.set(key, netzMalen(pferdD.daten, pferdD.n, pferdD.breit, { gross: 84, dreh: w * TAU / 16, knochen: knochenRechnen(), stoffe: s }));
      }
      return pferde.get(key);
    }
    function legen(b, x, y, z, m = 1, a = 1, w = 0) {
      const p = P(x, y, z), k = (p.s * m) / b.gross;
      g.globalAlpha = a;
      if (w) { g.save(); g.translate(p.x, p.y); g.rotate(w); g.drawImage(b.cv, -b.ax * k, -b.ay * k, b.cv.width * k, b.cv.height * k); g.restore(); }
      else g.drawImage(b.cv, p.x - b.ax * k, p.y - b.ay * k, b.cv.width * k, b.cv.height * k);
      g.globalAlpha = 1;
    }
    function hintergrund() {
      const { cssW, cssH } = view;
      const key = `${cssW}|${cssH}|${rgb(jetzt.horizont)}|${rgb(jetzt.oben)}`;
      if (key === hintenK) return;
      hintenK = key;
      hinten ||= document.createElement("canvas");
      hinten.width = Math.round(cssW / 2); hinten.height = Math.round(cssH / 2);
      const h = hinten.getContext("2d");
      const w = hinten.width, he = hinten.height, hz = he * (1 - view.horizont) / 2;
      let v = h.createLinearGradient(0, 0, 0, hz);
      v.addColorStop(0, rgb(jetzt.oben)); v.addColorStop(0.6, rgb(jetzt.mitte)); v.addColorStop(1, rgb(jetzt.horizont));
      h.fillStyle = v; h.fillRect(0, 0, w, hz + 1);
      v = h.createLinearGradient(0, hz, 0, he);
      v.addColorStop(0, rgb(jetzt.wolke)); v.addColorStop(1, rgb(jetzt.tief));
      h.fillStyle = v; h.fillRect(0, hz, w, he - hz);
      for (let i = 0; i < 70; i += 1) {
        const y = hz + (he - hz) * (i / 70) ** 1.6, r = w * (0.05 + 0.2 * (i / 70)) * (0.6 + hash01(i * 3.1));
        h.globalAlpha = 0.16;
        h.fillStyle = rgb(hash01(i * 7.7) > 0.5 ? jetzt.wolke : jetzt.tief);
        h.beginPath(); h.ellipse(hash01(i * 1.9) * w, y, r * 1.8, r * 0.5, 0, 0, TAU); h.fill();
      }
      h.globalAlpha = 1;
    }
    const ecke = new Float32Array(16);
    B.zeichnen = (geister) => {
      const { cssW, cssH, dpr } = view, t = state.zeit, S = state.S;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      hintergrund();
      g.drawImage(hinten, 0, 0, cssW, cssH);
      // Das Brett, von hinten nach vorn: Oberseite und Vorderkante.
      for (let i = PLAETZE - 1; i >= 0; i -= 1) {
        const r = r0Bild + i, d = r - kam.z;
        if (d > 20) continue;
        const stz = reihen[i * 4], auf = reihen[i * 4 + 1], beb = reihen[i * 4 + 2];
        for (let c = 0; c < kern.N; c += 1) {
          const q = (i * kern.N + c) * 4;
          if (!felder[q + 3]) continue;
          const h = hash01(c * 3.3 + r * 7.1);
          let y = -((1 - auf) ** 3) * 7, f = 0;
          if (stz >= 0) { f = Math.max(0, stz - h * 0.2); y -= 6.2 * f * f; } else if (beb > 0) y += Math.sin(t * 46 + h * 40) * 0.02 * beb;
          if (y < -9) continue;
          const kl = 0.472 * (1 - Math.min(0.5, f * 0.5));
          for (let k = 0; k < 8; k += 1) {
            const sx = k % 4 === 1 || k % 4 === 2 ? 1 : -1, sz = k % 4 > 1 ? 1 : -1;
            P(c - 3 + sx * kl, y - (k > 3 ? 0.3 : 0), r + sz * kl);
            ecke[k * 2] = pkt.x; ecke[k * 2 + 1] = pkt.y;
          }
          const dunkel = (c + r) % 2 !== 0;
          const grund = dunkel ? [0.07 + h * 0.03, 0.2 + h * 0.05, 0.24] : [0.7 + h * 0.12, 0.67 + h * 0.12, 0.64 + h * 0.1];
          const flaeche = (a, b, cc, e, farbe) => { g.fillStyle = farbe; g.beginPath(); g.moveTo(ecke[a * 2], ecke[a * 2 + 1]); g.lineTo(ecke[b * 2], ecke[b * 2 + 1]); g.lineTo(ecke[cc * 2], ecke[cc * 2 + 1]); g.lineTo(ecke[e * 2], ecke[e * 2 + 1]); g.closePath(); g.fill(); };
          flaeche(0, 1, 5, 4, rgb(grund, 0.35));
          const b = felder[q] / 255;
          flaeche(0, 1, 2, 3, rgb([lerp(grund[0], 0.62, b * 0.85), lerp(grund[1], 0.03, b * 0.85), lerp(grund[2], 0.03, b * 0.85)]));
          const z = felder[q + 1] / 255;
          if (z > 0) {
            P(c - 3, y, r);
            g.strokeStyle = g.fillStyle = "#4bfbe2";
            g.globalAlpha = Math.min(1, z * 2);
            g.lineWidth = Math.max(2, pkt.s * 0.07);
            g.beginPath(); g.ellipse(pkt.x, pkt.y, pkt.s * 0.31, pkt.s * 0.31 * view.sin, 0, 0, TAU);
            if (z > 0.5) { g.globalAlpha = 0.8; g.fill(); } else { g.stroke(); g.globalAlpha *= 0.25; g.fill(); }
            g.globalAlpha = 1;
          }
        }
        // Was auf dieser Reihe steht, davor alles von weiter vorn.
        for (let k = 0; k < Math.min(teileN, teile.length); k += 1) {
          const q = teile[k];
          if (Math.round(q.z) !== r || q.art === "pfeil") continue;
          legen(sprite(q.art), q.x, q.y, q.z, q.m, q.bruch ? Math.max(0, 1 - q.bruch * 2) : 1, q.kz);
        }
        for (const o of geister) if (Math.round(o.z) === r) { geistHaltung(o); legen(pferdBild(o.dreh, o.ton.slice(0, 3)), o.x, o.y, o.z, 1, 0.5); knochenRechnen(); }
        if (ross.sichtbar && ross.bruch < 0.4 && Math.round(ross.z) === r) {
          geistWeg();
          P(ross.x, 0, ross.z);
          g.globalAlpha = 0.35; g.fillStyle = "#05070f";
          g.beginPath(); g.ellipse(pkt.x, pkt.y, pkt.s * 0.34, pkt.s * 0.24, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
          legen(pferdBild(ross.dreh), ross.x, ross.y, ross.z, 1, 1 - ross.bruch * 2.5, ross.roll);
        }
      }
      for (let k = 0; k < Math.min(teileN, teile.length); k += 1) {
        const q = teile[k];
        if (q.art !== "pfeil") continue;
        P(q.x, 0.02, q.z);
        g.save(); g.translate(pkt.x, pkt.y); g.scale(pkt.s, pkt.s * view.sin); g.rotate(q.dreh);
        g.strokeStyle = q.glut > 0.6 ? "#ffb14a" : "rgba(255,120,60,0.5)"; g.lineWidth = 0.08;
        g.beginPath(); g.moveTo(-0.17, 0.08); g.lineTo(0, -0.1); g.lineTo(0.17, 0.08); g.stroke(); g.restore();
      }
      g.globalCompositeOperation = "lighter";
      for (const f of funken) {
        if (!f.an || f.art === 1) continue;
        const k = f.t / f.max;
        P(f.x, f.y, f.z);
        g.globalAlpha = (1 - k) * f.a;
        g.fillStyle = rgb(f.c);
        g.beginPath(); g.arc(pkt.x, pkt.y, Math.max(1, pkt.s * f.r * 0.6), 0, TAU); g.fill();
      }
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      if (state.blitz > 0) { g.fillStyle = `rgba(190,215,255,${0.28 * state.blitz})`; g.fillRect(0, 0, cssW, cssH); }
      if (S.aus) geistWeg();
    };
    B.messen = () => { if (canvas.width !== view.pw) canvas.width = view.pw; if (canvas.height !== view.ph) canvas.height = view.ph; };
    return B;
  }

