  // ---------------------------------------------------------------------------
  // Die Fläche und die Kamera
  // ---------------------------------------------------------------------------
  // Die Kamera steht hinter und über ihm und schaut schräg hinab, damit die
  // Felder für den Finger gross bleiben. Weit vorne wölbt sich das Brett über
  // einen Kamm hinab; darüber steht der Himmel. Hochkant trägt die Breite des
  // Bilds das Brett, quer die Höhe.
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, guete: 1, langsam: 0, schnell: 0, fest: false,
    hoch: true, sin: 0.77, cos: 0.64, d0: 20, s0: 50, py: 600, b0: 7, q: 0.03, F: 1000, horizont: 0.3,
  };
  const kam = { z: 0, z0: 0, y: 0, sx: 0, rx: 0, ry: 0 };
  const PLAETZE = 34;       // so viele Reihen hält das Netz des Bretts
  const HINTEN = 9;         // so viele davon hinter dem Springer

  function kameraLage() {
    const h = view.hoch;
    const { cssW, cssH, frei } = view;
    const neig = (h ? 50 : 45) * Math.PI / 180;
    view.sin = Math.sin(neig);
    view.cos = Math.cos(neig);
    view.d0 = h ? 18 : 15;
    // Hochkant füllt das Brett die Breite – aber unter ihm müssen noch gut
    // fünf Reihen Platz haben. Quer zählt nur die Höhe.
    const hoehe = cssH - frei * 0.5;
    view.s0 = h ? Math.min(cssW * 0.875 / 7, hoehe * 0.066) : Math.min(hoehe * 0.09, cssW / 9);
    view.py = cssH - view.s0 * view.sin * (h ? 5.15 : 3.2);
    view.b0 = h ? 7 : 5.5;
    view.q = h ? 0.034 : 0.036;
    view.F = view.s0 * view.d0;
    // Wo der Kamm liegt: der höchste Punkt, den das Brett im Bild erreicht.
    let oben = 1e9;
    for (let z = 4; z < 40; z += 0.5) oben = Math.min(oben, P(0, 0, z, 0).y);
    view.horizont = 1 - (2 * oben) / cssH;
  }
  // Ein Punkt der Welt (z in Reihen, von kamZ aus) im Bild, in CSS-Pixeln.
  const pkt = { x: 0, y: 0, s: 1 };
  function P(x, y, z, kamZ = kam.z) {
    const dz = z - kamZ;
    const b = Math.max(0, dz - view.b0);
    const h = y - view.q * b * b;
    const d = view.d0 + dz * view.cos - h * view.sin;
    const u = dz * view.sin + h * view.cos;
    pkt.x = view.cssW / 2 + (view.F * (x - kam.sx)) / d;
    pkt.y = view.py - (view.F * u) / d;
    pkt.s = view.F / d;
    return pkt;
  }

  // ---------------------------------------------------------------------------
  // Die Haltung des Pferdes: Winkel je Knochen (um die Querachse, im
  // Bogenmass), dazu Nicken und Stauchung des ganzen Körpers.
  // ---------------------------------------------------------------------------
  // Reihenfolge: Rumpf, Hals, Kopf, vorne links oben/unten, vorne rechts,
  // hinten links, hinten rechts, Schweif zweimal, Stauchung, Höhe.
  const HALTUNG = {
    steh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    huf: [0, -0.05, 0.12, -0.95, 1.5, 0.02, 0, 0.05, 0, -0.04, 0, 0.05, 0.05, 1, 0],
    hocke: [0.1, 0.3, -0.12, -0.55, 0.95, -0.5, 0.9, -0.5, 0.85, -0.45, 0.8, 0.25, 0.3, 0.86, -0.12],
    ab: [-0.5, -0.12, 0.15, -1.15, 1.5, -1.0, 1.55, 0.75, 0.1, 0.65, 0.2, -0.3, -0.2, 1.08, 0],
    flug: [-0.06, 0.12, -0.05, -1.35, 0.95, -1.15, 0.7, 0.95, 0.35, 0.8, 0.5, -0.65, -0.35, 1.03, 0],
    an: [0.36, -0.18, 0.12, -0.75, 0.15, -0.55, 0.1, -0.15, 0.95, -0.3, 1.0, -0.8, -0.3, 1.02, 0],
    steigen: [-0.85, -0.15, 0.5, -1.1, 1.7, -0.8, 1.6, 0.85, 0.05, 0.7, 0.15, 0.45, 0.2, 1.02, 0.02],
    fall: [0.5, -0.45, -0.3, -1.3, 0.8, -0.6, 1.4, 1.0, 0.6, 0.2, 1.2, -0.9, -0.5, 1, 0],
  };
  const HN = 15;
  const haltung = new Float32Array(HN);
  const haltungWeg = (a, b, k) => { const A = HALTUNG[a], B = HALTUNG[b]; for (let i = 0; i < HN; i += 1) haltung[i] = A[i] + (B[i] - A[i]) * k; };
  const haltungDazu = (b, k) => { const B = HALTUNG[b]; for (let i = 0; i < HN; i += 1) haltung[i] += (B[i] - haltung[i]) * k; };
  // Der Springer im Bild: Ort, Höhe, Drehung – aus dem Kern und dem Rest des
  // Bildes dazwischen gerechnet.
  const ross = { x: 0, y: 0, z: 0, dreh: 0.45, ziel: 0.45, kipp: 0, roll: 0, seitLandung: 9, steigt: -9, sichtbar: true, bruch: 0, tief: 0 };
  function rossStellen(dt) {
    const S = state.S, z = S.zug, t = state.zeit;
    const seit = t - state.landung;
    if (z) {
      const k = clamp((S.tick - z.t0 + state.rest / K.TAKT_MS) / K.SPRUNG, 0, 1);
      const e = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
      ross.x = lerp(z.c0, z.c, e) - 3;
      ross.z = lerp(z.r0, z.r, e);
      ross.y = 4 * k * (1 - k) * 1.05;
      ross.ziel = Math.atan2(z.c - z.c0, z.r - z.r0);
      if (k < 0.3) haltungWeg("hocke", "ab", k / 0.3);
      else if (k < 0.62) haltungWeg("ab", "flug", (k - 0.3) / 0.32);
      else haltungWeg("flug", "an", (k - 0.62) / 0.38);
    } else {
      ross.x = S.c - 3;
      ross.z = S.r;
      ross.y = 0;
      // Steht er, dreht er sich halb zur Seite: So sieht man ihn ganz.
      if (seit > 0.28) ross.ziel = Math.cos(ross.ziel) < -0.2 ? ross.ziel : (Math.sin(ross.ziel) >= 0 ? 1 : -1) * 0.62;
      const l = clamp(seit / 0.1, 0, 1), auf = clamp((seit - 0.07) / 0.22, 0, 1);
      haltungWeg("an", "hocke", l);
      haltungDazu("steh", auf * auf * (3 - 2 * auf));
      if (auf >= 1) {
        // Atmen, scharren, den Kopf werfen.
        const a = Math.sin(t * 2.1), scharr = Math.max(0, Math.sin(t * 1.3 + 0.6)) ** 6;
        haltungDazu("huf", scharr * 0.9);
        haltung[1] += a * 0.035; haltung[2] += Math.sin(t * 1.7 + 1) * 0.05 - scharr * 0.15;
        haltung[11] += Math.sin(t * 2.6) * 0.1; haltung[12] += Math.sin(t * 2.6 - 0.8) * 0.16;
        haltung[13] += a * 0.006;
        const auf2 = t - state.steigt;
        if (state.phase === "bereit" && auf2 > 0 && auf2 < 1.1) haltungDazu("steigen", Math.sin(Math.min(1, auf2 / 1.1) * Math.PI) ** 0.7);
        // Bebt der Boden, scheut er.
        const angst = clamp(1 - (S.r - S.kante) / 1.5, 0, 1);
        if (state.phase !== "bereit" && !state.endet && angst > 0) haltungDazu("steigen", angst * (0.75 + 0.25 * Math.sin(t * 9)));
      }
    }
    let dw = ross.ziel - ross.dreh;
    while (dw > Math.PI) dw -= TAU;
    while (dw < -Math.PI) dw += TAU;
    ross.dreh += dw * (1 - Math.exp(-dt * (z ? 34 : 7)));
    ross.kipp = 0; ross.roll = 0; ross.tief = 0; ross.bruch = 0; ross.sichtbar = true;
    // Das Ende: Er stürzt mit seinem Feld, oder er zerspringt.
    if (state.endet) {
      const s = t - state.endet;
      if (state.grund === "kante") {
        haltungWeg("steigen", "fall", clamp(s / 0.35, 0, 1));
        haltung[3] += Math.sin(s * 21) * 0.5; haltung[5] += Math.sin(s * 21 + 2) * 0.5; haltung[7] += Math.sin(s * 19 + 1) * 0.4; haltung[9] += Math.sin(s * 19 + 3) * 0.4;
        const f = Math.max(0, s - 0.12);
        ross.y = ross.y * 0 - 5.4 * f * f;
        ross.kipp = -f * f * 1.7 - f * 0.4;
        ross.roll = f * 0.7;
      } else if (state.grund !== "zeit") {
        const f = s - state.treffer;
        if (f < 0) haltungDazu("steigen", clamp(s / 0.12, 0, 1));
        else ross.bruch = f + 0.001;
      }
    }
  }
  const knochenRoh = new Float32Array(13 * 12);
  function knochenRechnen() {
    const M = knochenRoh;
    for (let j = 0; j < 13; j += 1) {
      const [e, p] = KNOCHEN[j];
      const a = haltung[j], c = Math.cos(a), s = Math.sin(a);
      // Drehen um die Querachse durch den Punkt p: y' = c y − s z, z' = s y + c z.
      const ty = p[1] - c * p[1] + s * p[2] + (j === 0 ? haltung[14] : 0), tz = p[2] - s * p[1] - c * p[2];
      const o = j * 12;
      if (e < 0) {
        M[o] = 1; M[o + 1] = 0; M[o + 2] = 0; M[o + 3] = 0;
        M[o + 4] = 0; M[o + 5] = c; M[o + 6] = -s; M[o + 7] = ty;
        M[o + 8] = 0; M[o + 9] = s; M[o + 10] = c; M[o + 11] = tz;
      } else {
        const q = e * 12;
        for (let i = 0; i < 3; i += 1) {
          const a0 = M[q + i * 4], a1 = M[q + i * 4 + 1], a2 = M[q + i * 4 + 2], a3 = M[q + i * 4 + 3];
          M[o + i * 4] = a0;
          M[o + i * 4 + 1] = a1 * c + a2 * s;
          M[o + i * 4 + 2] = -a1 * s + a2 * c;
          M[o + i * 4 + 3] = a1 * ty + a2 * tz + a3;
        }
      }
    }
    return M;
  }

  // ---------------------------------------------------------------------------
  // Was je Feld im Bild steht: bedroht, Ziel, Figur, da
  // ---------------------------------------------------------------------------
  const felder = new Uint8Array(kern.N * PLAETZE * 4);
  const glut = new Float32Array(kern.N * PLAETZE);
  const reihen = new Float32Array(PLAETZE * 4);
  const bruchZeit = new Float32Array(64), aufZeit = new Float32Array(64);
  let r0Bild = 0;
  function felderStellen() {
    const S = state.S, N = kern.N, t = state.zeit;
    const r0 = Math.floor(kam.z) - HINTEN;
    r0Bild = r0;
    glut.fill(0);
    const F = S.W.figuren;
    const rot = (c, r, wert) => { const i = (r - r0) * N + c; if (r >= r0 && r < r0 + PLAETZE && glut[i] < wert) glut[i] = wert; };
    // Am Ende zeigt sich nur noch, wer ihn schlug.
    if (state.endet) {
      const f = S.taeter;
      if (f && !f.weg && state.linie) for (const [c, r] of state.linie) rot(c, r, 1);
    } else if (state.phase !== "bereit" || state.zeit > 1) {
      for (let i = S.ab; i < F.length; i += 1) {
        const f = F[i];
        if (f.r0 > r0 + PLAETZE) break;
        if (f.weg) continue;
        const h = kern.hilfe(S, f);
        if (h <= 0.01) continue;
        const seit = f.auf >= 0 ? S.ms - f.auf : 0;
        // Vom Fuss der Figur aus breitet es sich über das Brett.
        kern.bedrohteFelder(S, f, (c, r, weit) => rot(c, r, h * clamp((seit - weit * 42) / 160, 0, 1)));
        // Gleich zieht sie: Was sie dann bedroht, glüht schon auf.
        const g = kern.gleichZieht(S, f);
        if (g > 0) kern.bedrohtGleich(S, f, (c, r) => rot(c, r, g * (0.45 + 0.25 * Math.sin(t * 24))));
      }
    }
    const zeigeZiele = !state.endet && state.phase !== "ende" && (state.phase !== "zuschauen");
    for (let i = 0; i < PLAETZE; i += 1) {
      const r = r0 + i, R = S.W.reihen.get(r), m = r & 63;
      const weg = r < S.kante;
      const o = i * 4;
      reihen[o] = weg ? Math.max(0, t - bruchZeit[m]) : -1;
      reihen[o + 1] = clamp((t - aufZeit[m]) / state.aufDauer, 0, 1);
      reihen[o + 2] = weg || state.phase === "bereit" ? 0 : clamp(1 - (r - S.kante) / 1.5, 0, 1);
      reihen[o + 3] = ((r % 64) + 64) % 64;
      const sicht = !R || reihen[o + 1] <= 0 || (weg && t - bruchZeit[m] > 1.9) ? 0 : 255;
      for (let c = 0; c < N; c += 1) {
        const q = (i * N + c) * 4;
        felder[q] = weg ? 0 : Math.round(clamp(glut[i * N + c], 0, 1) * 255);
        felder[q + 1] = 0;
        felder[q + 2] = R && !weg && (R.fig[c] || R.feld[c] === kern.SAEULE) ? 255 : 0;
        felder[q + 3] = R && R.feld[c] !== kern.LOCH ? sicht : 0;
      }
    }
    const setze = (c, r, w) => { const i = r - r0; if (i >= 0 && i < PLAETZE && c >= 0 && c < N) felder[(i * N + c) * 4 + 1] = w; };
    if (zeigeZiele) {
      const p = kern.absprung(S);
      const voll = S.schlange.length >= K.SCHLANGE;
      const an = state.phase === "bereit" ? clamp((t - state.bereitAb) / 0.35, 0, 1) : 1;
      for (let k = 0; k < 8; k += 1) {
        const c = p.c + kern.SPRUENGE[k][0], r = p.r + kern.SPRUENGE[k][1];
        if (kern.da(S, c, r) !== kern.FELD) continue;
        const i = (r - r0) * N + c;
        // Wo die Tönung warnt, tritt der Ring zurück.
        let w = (voll ? 0.4 : k < 4 ? 1 : 0.72) * (1 - 0.6 * (glut[i] || 0)) * an;
        if (state.taste && !passtTaste(k)) w *= 0.25;
        setze(c, r, Math.round(127 * w));
      }
    }
    // Wohin er unterwegs ist, und was er sich gemerkt hat.
    if (S.zug) setze(S.zug.c, S.zug.r, 255);
    if (S.schlange.length) { let c = S.zug ? S.zug.c : S.c, r = S.zug ? S.zug.r : S.r; for (const k of S.schlange) { c += kern.SPRUENGE[k][0]; r += kern.SPRUENGE[k][1]; setze(c, r, 235); } }
  }

  // ---------------------------------------------------------------------------
  // Was alles auf dem Brett steht – je Bild neu gesammelt, ohne neue Objekte
  // ---------------------------------------------------------------------------
  const teile = Array.from({ length: 150 }, () => ({ art: "", x: 0, y: 0, z: 0, m: 1, dreh: 0, kx: 0, kz: 0, bruch: 0, st: 1, glut: 0, sx: 0, sz: 0 }));
  let teileN = 0;
  const HOEHE = { b: 0.82, t: 0.7, l: 1.06, d: 1.3, k: 1.42, s: 1.08 };
  function teilNeu(art, x, y, z) {
    const q = teile[Math.min(teileN, teile.length - 1)];
    teileN += 1;
    q.art = art; q.x = x; q.y = y; q.z = z; q.m = 1; q.dreh = 0; q.kx = 0; q.kz = 0; q.bruch = 0; q.st = 1; q.glut = 0; q.sx = 0; q.sz = 0;
    return q;
  }
  // Wo eine Figur im Bild steht (gleitet sie, dann dazwischen).
  function figurOrt(f, aus) {
    const k = f.zieht && f.vc !== undefined ? clamp((state.S.ms + state.rest - f.seit) / K.GLEIT, 0, 1) : 1;
    const e = k * k * (3 - 2 * k);
    aus.x = (k < 1 ? lerp(f.vc, f.c, e) : f.c) - 3;
    aus.z = k < 1 ? lerp(f.vr, f.r, e) : f.r;
    return aus;
  }
  const stelle = { x: 0, z: 0 };
  function teileSammeln(dt) {
    teileN = 0;
    const S = state.S, t = state.zeit, N = kern.N;
    for (let i = 0; i < PLAETZE - 4; i += 1) {
      const r = r0Bild + i, R = S.W.reihen.get(r);
      if (!R || r < S.kante) continue;
      const m = r & 63;
      // Erst liegt die Platte, dann fällt die Figur darauf.
      const auf = (t - aufZeit[m]) / state.aufDauer - 0.75;
      if (auf <= 0) continue;
      const beben = reihen[i * 4 + 2];
      for (let c = 0; c < N; c += 1) {
        if (R.feld[c] === kern.SAEULE) {
          const q = teilNeu("saeule", c - 3, sturzHoehe(auf), r);
          q.dreh = (c * 37 + r * 11) % 6; q.kx = Math.sin(t * 37 + c) * 0.03 * beben;
        }
        const f = R.fig[c];
        if (!f || f.weg || (state.endet && f === S.amBoden)) continue;
        if (state.endet && f === S.taeter && state.grund !== "kante") { taeterStellen(f); continue; }
        figurOrt(f, stelle);
        const q = teilNeu(f.art, stelle.x, sturzHoehe(auf), stelle.z);
        const dx = ross.x - stelle.x, dz = ross.z - stelle.z;
        // Sie drehen sich nach ihm um.
        const ziel = dz > 0.4 ? Math.atan2(-dx, dz) * -0.5 : clamp(Math.atan2(-dx, -dz), -1.1, 1.1);
        if (f.blick === undefined) f.blick = 0;
        f.blick += (ziel - f.blick) * (1 - Math.exp(-dt * 5));
        q.dreh = f.blick;
        q.kx = Math.sin(t * 41 + c) * 0.035 * beben;
        // Kurz bevor sie zieht, zittert sie.
        if (f.zieht) { const rest = f.T - ((S.ms + f.off) % f.T); if (rest < 420 && state.phase !== "bereit") { q.kz = Math.sin(t * 55) * 0.045 * (1 - rest / 420); q.glut = 0.4 * (1 - rest / 420); } if (S.ms - f.seit < K.GLEIT) q.kx = -0.14; }
        const h = kern.hilfe(S, f);
        const nah = r - S.hoch < 9 ? 1 : 0.35;
        f.glut = f.glut === undefined ? 0 : f.glut + ((0.45 * nah + 0.55 * h) - f.glut) * (1 - Math.exp(-dt * 6));
        q.glut = Math.min(1.4, q.glut + f.glut);
        if (f.art === "k") q.m = 1.04;
        if (f.zieht && state.phase !== "bereit" && r - S.hoch < 10) bahnStellen(f);
      }
    }
    // Was zersprungen ist oder mit dem Brett stürzt.
    for (let i = state.truemmer.length - 1; i >= 0; i -= 1) {
      const u = state.truemmer[i], s = t - u.t0;
      if (s > (u.sturz ? 1.8 : 1.1)) { state.truemmer.splice(i, 1); continue; }
      const q = teilNeu(u.art, u.x, 0, u.z);
      q.dreh = u.dreh;
      if (s < 0) { q.glut = 1; continue; }
      if (u.sturz) { const f = Math.max(0, s - 0.08); q.y = -6 * f * f; q.kx = -f * f * 1.5 - f * 0.3; q.kz = f * u.sx; } else { q.bruch = s + 0.001; q.sx = u.sx; q.sz = u.sz; q.glut = Math.max(0, 1.2 - s * 2); }
    }
  }
  // Die Winkel am Boden, bis dorthin, wo sie als Nächstes steht: Sie füllen
  // sich, bis sie zieht.
  function bahnStellen(f) {
    const heim = f.c === f.c0 && f.r === f.r0;
    const zc = heim ? f.c1 : f.c0, zr = heim ? f.r1 : f.r0;
    const dc = zc - f.c, dr = zr - f.r, n = Math.max(Math.abs(dc), Math.abs(dr)) * 2;
    const voll = 1 - (f.T - ((state.S.ms + f.off) % f.T)) / f.T;
    for (let i = 1; i <= n; i += 1) {
      const q = teilNeu("pfeil", f.c - 3 + (dc * i) / n, 0, f.r + (dr * i) / n);
      q.dreh = Math.atan2(dc, dr);
      const an = clamp(voll * (n + 1) - i + 0.5, 0, 1);
      q.glut = 0.14 + 0.9 * an;
      q.m = 0.85 + 0.35 * an;
    }
  }
  const sturzHoehe = (a) => { const f = 1 - clamp(a / 0.35, 0, 1); return f * f * 3.4 + (a > 0.35 && a < 0.6 ? Math.sin((a - 0.35) / 0.25 * Math.PI) * 0.03 : 0); };
  // Wer ihn schlug, kommt auf sein Feld: Er gleitet (der Springer springt).
  function taeterStellen(f) {
    const s = state.zeit - state.endet;
    const k = clamp((s - 0.1) / Math.max(0.05, state.treffer - 0.1), 0, 1), e = k * k;
    const zx = state.S.c - 3, zz = state.S.r;
    const q = teilNeu(f.art, lerp(f.c - 3, zx, e), f.art === "s" ? 4 * k * (1 - k) * 0.9 : 0, lerp(f.r, zz, e));
    q.dreh = Math.atan2(-(zx - (f.c - 3)), -(zz - f.r)) || 0;
    q.kx = k > 0 && k < 1 ? 0.2 * k : 0;
    q.glut = 1.5;
  }

  // Die Riesen im Nebel: dieselben Figuren, haushoch, bis zur Brust in Wolken.
  const RIESEN = ["k", "t", "d", "s", "l", "d", "t", "k", "l", "s"];
  function riese(k, aus) {
    const art = RIESEN[((k % 10) + 10) % 10], s = k % 2 ? 1 : -1;
    const h = hash01(k * 3.7), h2 = hash01(k * 9.1);
    aus.art = art;
    aus.z = 8 + k * 7.5;
    aus.m = (view.hoch ? 4.6 : 6.2) + h * 1.6;
    aus.x = s * ((view.hoch ? 6.2 : 9.2) + h2 * (view.hoch ? 1.2 : 4));
    aus.y = -(view.hoch ? 5 : 6) - h * 1.5;
    aus.dreh = s * 0.35;
    return aus;
  }
