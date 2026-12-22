  // ---------------------------------------------------------------------------
  // Teilchen und Schilder: ein Vorrat, der nie wächst
  // ---------------------------------------------------------------------------
  const TEILE_N = 240;
  const teile = Array.from({ length: TEILE_N }, () => ({ da: false, nr: 0, m: M.funken, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, max: 1, g: 0.1, w: 0, dw: 0, r: 1, gr: 1, b: 1, a: 1, add: 0, fall: 0, luft: 0 }));
  let teilNr = 0;
  // Ein Teilchen: Bild nr, Ort, Tempo, Leben (s), Grösse (m), Farbe; o: dreh,
  // add (leuchtet), fall (Schwerkraft), luft (Widerstand), a (Deckung).
  function teil(nr, x, y, z, vx, vy, vz, leben, gross, c, o = null) {
    const t = teile[teilNr]; teilNr = (teilNr + 1) % TEILE_N;
    const f = farbe(c);
    t.da = true; t.nr = nr; t.x = x; t.y = y; t.z = z; t.vx = vx; t.vy = vy; t.vz = vz; t.l = leben; t.max = leben; t.g = gross;
    t.r = f[0]; t.gr = f[1]; t.b = f[2];
    t.w = Math.random() * 6.28; t.dw = o?.dreh ?? 0; t.add = o?.add ?? 0; t.fall = o?.fall ?? 0; t.luft = o?.luft ?? 0; t.a = o?.a ?? 1; if (o?.fest !== undefined) t.w = o.fest;
    t.m = o?.m ?? M.funken;
    return t;
  }
  const streu = (a) => (Math.random() - 0.5) * 2 * a;
  function teileTakt(dt) {
    for (let i = 0; i < TEILE_N; i += 1) {
      const t = teile[i];
      if (!t.da) continue;
      t.l -= dt;
      if (t.l <= 0) { t.da = false; continue; }
      t.vy -= t.fall * dt;
      if (t.luft) { const q = Math.max(0, 1 - t.luft * dt); t.vx *= q; t.vy *= q; t.vz *= q; }
      t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.w += t.dw * dt;
    }
  }

  // Der Stapel fürs Bild: Vierecke, je Bild neu geschrieben, ein Aufruf.
  const STAPEL_N = 420;
  const stapel = { n: 0, buf: new ArrayBuffer(STAPEL_N * 4 * ECKE), f: null, i8: null, u8: null, i16: null, vao: null, vbo: null };
  stapel.f = new Float32Array(stapel.buf); stapel.i8 = new Int8Array(stapel.buf); stapel.u8 = new Uint8Array(stapel.buf); stapel.i16 = new Int16Array(stapel.buf);
  // Ein Bildchen: Mitte, halbe Breite und Höhe, gedreht um w, Feld u0 … v1.
  function blatt(x, y, z, hx, hy, w, r, gr, b, a, add, m, u0, v0, u1, v1) {
    if (stapel.n >= STAPEL_N) return;
    const c = Math.cos(w), s = Math.sin(w), { f, i8, u8, i16 } = stapel;
    let i = stapel.n * 4; stapel.n += 1;
    for (let k = 0; k < 4; k += 1, i += 1) {
      const px = k === 0 || k === 3 ? -hx : hx, py = k < 2 ? -hy : hy, o = i * 7, q = i * ECKE;
      f[o] = x + px * c - py * s; f[o + 1] = y + px * s + py * c; f[o + 2] = z;
      i8[q + 15] = add * 127;
      u8[q + 16] = Math.min(255, r * 255); u8[q + 17] = Math.min(255, gr * 255); u8[q + 18] = Math.min(255, b * 255); u8[q + 19] = clamp(a, 0, 1) * 255;
      i16[i * 14 + 10] = (k === 0 || k === 3 ? u0 : u1) * 1024; i16[i * 14 + 11] = (k < 2 ? v0 : v1) * 1024;
      u8[q + 24] = m;
    }
  }
  const F16 = Array.from({ length: 16 }, (_, k) => feldUV(k, 4));
  function sprite(nr, x, y, z, g2, w, r, gr, b, a, add, m = M.funken, hx = 1) { const u = F16[nr]; blatt(x, y, z, g2 * hx, g2, w, r, gr, b, a, add, m, u[0], u[1], u[2], u[3]); }
  // Eine Zahl aus dem Setzkasten, mittig bei x.
  const ZEICHEN = "0123456789+m";
  function schrift(text, x, y, z, g2, r, gr, b, a) {
    const n = text.length;
    for (let i = 0; i < n; i += 1) { const k = ZEICHEN.indexOf(text[i]); if (k >= 0) sprite(k, x + (i - (n - 1) / 2) * g2 * 1.12, y, z, g2, 0, r, gr, b, a, 0, M.zeichen); }
  }

  // ---------------------------------------------------------------------------
  // Die Grafikkarte
  // ---------------------------------------------------------------------------
  function netzHoch(name, bauen, wer, cap = 2500) { const N = netzNeu(cap); bauen(N, wer); bild.netz[name] = hoch(N); }
  function grafikBauen() {
    bild.prog.welt = programm(VS, FS);
    bild.prog.loch = programm(VS, FS_D);
    bild.prog.wolke = programm(VS, FS_W);
    bild.prog.schatten = programm(VS_S, FS_S);
    bild.prog.funken = programm(VS_F, FS_F);
    bild.prog.himmel = programm(VS_H, FS_H);
    musterHoch();
    netzHoch("fluegel", fluegelBauen); netzHoch("fass", fassBauen); netzHoch("kaese", kaeseBauen); netzHoch("wanne", wanneBauen); netzHoch("wasser", wasserBauen);
    netzHoch("uhr", uhrBauen); netzHoch("pendel", pendelBauen, 0, 200); netzHoch("balken", balkenBauen); netzHoch("haken", hakenBauen, 0, 600);
    for (const w of [-1, 1]) { netzHoch(`mann${w}`, mannBauen, w); netzHoch(`kopf${w}`, kopfBauen, w); netzHoch(`arm${w}`, armBauen, w, 400); }
    netzHoch("seil", seilBauen, 0, 1200); netzHoch("laden", ladenNetz, 0, 300);
    netzHoch("umgebung", umgebungBauen, 0, 9000); netzHoch("wolken", wolkenBauen, 0, 900);
    // Der Stapel der Bildchen.
    stapel.vao = gl.createVertexArray(); stapel.vbo = gl.createBuffer();
    const ibo = gl.createBuffer(), l = new Uint16Array(STAPEL_N * 6);
    for (let i = 0; i < STAPEL_N; i += 1) l.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindVertexArray(stapel.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo); gl.bufferData(gl.ARRAY_BUFFER, stapel.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    eckenLesen(); gl.bindVertexArray(null);
    bild.leer = gl.createVertexArray();
    bild.ok = true;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "klz-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "klz-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: true, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      bild.ok = false;
    }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => {
      bild.prog = {}; bild.netz = {}; bild.stock.clear(); bild.bau = null; bild.zimmer = null;
      try { grafikBauen(); } catch (fehler) { console.warn(fehler); }
    });
  }

  // Die Stockwerke entstehen im Voraus, je Bild ein Fenster; was weit unten
  // liegt, wird weggeräumt. Das Musikhaus unten bleibt über alle Runden.
  const VORAUS = 3;
  function stockwerkeLeeren() {
    bild.bau = null;
    if (bild.zimmer) { weg(bild.zimmer.B); bild.zimmer = null; }
    for (const [k, B] of bild.stock) if (k > 0) { weg(B); bild.stock.delete(k); }
  }
  function stockFertig(b) { bild.stock.set(b.k, hoch(b.N)); if (bild.bau === b) bild.bau = null; }
  function stockwerkeBauen(W, kA, kB, sofort) {
    kern.weltBis(W, kB + VORAUS + 1);
    for (const [k, B] of bild.stock) if (k > 0 && (k < kA - 1 || k > kB + VORAUS + 6)) { weg(B); bild.stock.delete(k); }
    // Was schon zu sehen ist, sofort; sonst ein Schritt je Bild.
    for (let k = kA; k <= kB; k += 1) {
      if (bild.stock.has(k)) continue;
      const b = bild.bau?.k === k ? bild.bau : stockSchritte(W.st[k]);
      while (b.l.length) b.l.shift()();
      stockFertig(b);
    }
    for (let n = 0; n < (sofort ? 99 : 1); n += 1) {
      if (!bild.bau) { for (let k = kB + 1; k <= kB + VORAUS; k += 1) if (!bild.stock.has(k)) { bild.bau = stockSchritte(W.st[k]); break; } }
      const b = bild.bau;
      if (!b) return;
      if (b.l.length) b.l.shift()(); else stockFertig(b);
    }
  }

  // ---------------------------------------------------------------------------
  // Das Licht: gemischt aus den beiden Häusern, zwischen denen man gerade ist
  // ---------------------------------------------------------------------------
  const quad = (h) => farbe(h).map((v) => v * v);
  const KLICHT = KAP.map((P) => ({ h0: quad(P.h0), h1: quad(P.h1), h2: quad(P.h2), g: P.g, gF: quad(P.gF), was: P.was, sonne: P.sonne, sF: P.sF, oben: P.oben, unten: P.unten, lampe: P.lampe, glut: P.glut, dunst: quad(P.dunst) }));
  const licht = { h0: [0, 0, 0], h1: [0, 0, 0], h2: [0, 0, 0], g: [0, 0, 0, 0], gF: [0, 0, 0], was: [0, 0, 0], sonne: [0, 0, 1], sF: [0, 0, 0], oben: [0, 0, 0], unten: [0, 0, 0], lampe: [0, 0, 0], glut: [0, 0, 0], dunst: [0, 0, 0] };
  const LICHT_NAMEN = Object.keys(licht);
  // Bei welchem Haus die Höhe y ist, als Kommazahl.
  function kapBei(y) {
    const l = K.TERR * K.H, u = (y - K.EG + 5) / l, i = Math.floor(u), f = u - i;
    return clamp(i - 1 + clamp((f * l) / 9, 0, 1), 0, KAP.length - 1);
  }
  function lichtMischen(y) {
    const q = kapBei(y), i = Math.min(KAP.length - 1, Math.floor(q)), j = Math.min(KAP.length - 1, i + 1), t0 = q - i, t = t0 * t0 * (3 - 2 * t0);
    const A = KLICHT[i], B = KLICHT[j];
    for (const n of LICHT_NAMEN) { const a = A[n], b = B[n], o = licht[n]; for (let k = 0; k < o.length; k += 1) o[k] = a[k] + (b[k] - a[k]) * t; }
    return q;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: ein Bild der Welt
  // ---------------------------------------------------------------------------
  const AUGE_Z = 9.5;              // so weit steht das Auge vor dem Balken (m)
  const cam = { y: K.Y0, x: 0, unten: -1.2, hoch: 18, breit: 8.8, wx: 0, wy: 0 };
  const VP = new Float32Array(16), mod = new Float32Array(16), mod2 = new Float32Array(16), mod3 = new Float32Array(16), EINS = eins();
  let prog = null;
  function nimm(p) { if (prog !== p) { gl.useProgram(p.p); prog = p; } return p.u; }
  function rahmen() {
    const s = view.s, W = view.cssW / s, H = view.cssH / s, n = 2.5, f = 170, D = AUGE_Z;
    const ex = cam.x, ey = cam.y + 0.55, ez = BZ + D;
    const l = ((-W / 2 + cam.wx - ex) * n) / D, r = ((W / 2 + cam.wx - ex) * n) / D, u = ((cam.unten + cam.wy - ey) * n) / D, o = ((cam.unten + cam.wy + H - ey) * n) / D;
    const a = (2 * n) / (r - l), b = (2 * n) / (o - u), c = (r + l) / (r - l), d = (o + u) / (o - u), e = -(f + n) / (f - n), h = (-2 * f * n) / (f - n);
    VP.fill(0);
    VP[0] = a; VP[5] = b; VP[8] = c; VP[9] = d; VP[10] = e; VP[11] = -1;
    VP[12] = -a * ex - c * ez; VP[13] = -b * ey - d * ez; VP[14] = -e * ez + h; VP[15] = ez;
    cam.hoch = H; cam.breit = W; cam.ex = ex; cam.ey = ey; cam.ez = ez;
  }
  // Wo ein Punkt der Welt im Bild steht (CSS-Pixel).
  const punkt = { x: 0, y: 0 };
  function bildVon(x, y, z = BZ) {
    const w = VP[11] * z + VP[15], px = (VP[0] * x + VP[8] * z + VP[12]) / w, py = (VP[5] * y + VP[9] * z + VP[13]) / w;
    punkt.x = ((px + 1) / 2) * view.cssW; punkt.y = ((1 - py) / 2) * view.cssH;
    return punkt;
  }
  // Welche Höhen in der Tiefe z zu sehen sind.
  const sichtUnten = (z) => cam.ey + ((cam.unten - cam.ey) * (cam.ez - z)) / AUGE_Z;
  const sichtOben = (z) => cam.ey + ((cam.unten + cam.hoch - cam.ey) * (cam.ez - z)) / AUGE_Z;

  function weltUniforms(p, blitz) {
    const u = nimm(p);
    gl.uniformMatrix4fv(u.u_vp, false, VP);
    gl.uniform1f(u.u_zeit, state.zeit % 1000); gl.uniform1f(u.u_wind, state.windBild);
    gl.uniform3f(u.u_auge, cam.ex, cam.ey, cam.ez);
    gl.uniform3fv(u.u_sonne, licht.sonne); gl.uniform3fv(u.u_sonneF, licht.sF); gl.uniform3fv(u.u_oben, licht.oben); gl.uniform3fv(u.u_unten, licht.unten);
    gl.uniform3f(u.u_lampe, cam.x * 0.6, cam.y + 0.7, 2.7); gl.uniform3fv(u.u_lampeF, licht.lampe);
    gl.uniform3fv(u.u_dunst, licht.dunst); gl.uniform3fv(u.u_glut, licht.glut); gl.uniform1f(u.u_dunstK, 0.0078); gl.uniform1f(u.u_blitz, blitz);
    gl.uniform4f(u.u_ton, 0, 0, 0, 0); gl.uniform1i(u.u_bild, 0);
  }
  // Ein Netz zeichnen: was 0 = das Feste, 1 = das mit Löchern.
  function male(B, m, was = 0) {
    const n = was ? B.g : B.n;
    if (!n) return;
    gl.uniformMatrix4fv(prog.u.u_mod, false, m);
    gl.bindVertexArray(B.vao);
    gl.drawElements(gl.TRIANGLES, n, B.typ, was ? B.n * B.breit : 0);
  }
  const ton4 = (r, gr, b, a) => gl.uniform4f(prog.u.u_ton, r, gr, b, a);

  // Von a nach b zeigen (ein Arm): die Achse y des Netzes läuft dorthin.
  function lageNach(o, ax, ay, az, bx, by, bz, laenge) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let sx = dy, sy = -dx; const q = Math.hypot(sx, sy) || 1; sx /= q; sy /= q;
    const tx = -sy * dz, ty = sx * dz, tz = sy * dx - sx * dy, s = l / laenge;
    o[0] = sx; o[1] = sy; o[2] = 0; o[3] = 0; o[4] = dx * s; o[5] = dy * s; o[6] = dz * s; o[7] = 0; o[8] = -tx; o[9] = -ty; o[10] = -tz; o[11] = 0; o[12] = ax; o[13] = ay; o[14] = az; o[15] = 1;
    return o;
  }

  // Ein Stück an seinem Platz (schatten: nur die Form).
  function maleStueck(art, x, y, z, rz, rx, ry, s, S, schatten) {
    if (art === "fass" || art === "kaese") {
      const R = art === "fass" ? FASS_R : KAESE_R;
      // Es liegt mit dem Rand auf und dreht sich beim Rollen.
      lage(mod, x - Math.sin(rz) * R * s, y + Math.cos(rz) * R * s, z, rz - (S ? state.roll : 0), s, ry, rx);
      male(bild.netz[art], mod);
      return;
    }
    lage(mod, x, y, z, rz, s, ry, rx);
    male(bild.netz[art], mod);
    if (schatten) return;
    if (art === "wanne") {
      // Das Wasser stellt sich waagrecht und schwappt.
      const q = S ? clamp(S.wq * 2.6, -0.32, 0.32) : 0;
      lage(mod2, 0, 0.68, 0, -rz + q, 1); mal(mod3, mod, mod2); male(bild.netz.wasser, mod3);
      nimm(bild.prog.loch); gl.enable(gl.BLEND); lage(mod2, clamp(-q * 1.2, -0.4, 0.4), 0.68 + 0.02 * Math.sin(state.zeit * 3), 0.02, -rz + q, 1); mal(mod3, mod, mod2); male(bild.netz.wasser, mod3, 1); gl.disable(gl.BLEND); nimm(bild.prog.welt);
    } else if (art === "uhr") { lage(mod2, 0, 1.24, 0, Math.sin(state.zeit * 5) * 0.2 - (S ? S.v * 0.12 : 0), 1); mal(mod3, mod, mod2); male(bild.netz.pendel, mod3); }
  }

  // Die beiden Zügelmänner; wer: −1 links, 1 rechts.
  function maleMann(wer, ox, oy, n, schatten) {
    const S = state.S, B = state.mann[wer < 0 ? 0 : 1];
    const x = ox + wer * 3.66, y = oy + n * wer * 3.66;
    // Kommt das Stück gefahren, biegt er sich hinaus; zieht er, geht er in die Knie.
    const bieg = -wer * B.angst * 0.55 + -wer * B.zug * 0.12, hock = B.hub * 0.06;
    const ry = wer < 0 ? 0.75 : -0.75;
    lage(mod, x + wer * B.angst * 0.12, y - hock, BZ - 0.04, bieg + n * 0.6, 1, ry);
    male(bild.netz[wer < 0 ? "mann-1" : "mann1"], mod);
    const hoch2 = wer > 0 ? 1.0 : 0.84, sx = x + wer * B.angst * 0.12 - Math.sin(bieg) * hoch2, sy = y - hock + Math.cos(bieg) * hoch2;
    if (schatten) return;
    // Der Kopf schaut zum Stück – oder nach oben, wenn das Seil knarrt.
    const schau = clamp((S.x - x) * 0.3, -1, 1), auf = S.ruck && S.ruck.s === wer ? -0.6 : 0;
    lage(mod2, sx, sy + 0.02, BZ - 0.02, bieg * 0.6 + Math.sin(state.zeit * 9) * 0.05 * B.angst, 1, schau * 0.9, auf);
    male(bild.netz[wer < 0 ? "kopf-1" : "kopf1"], mod2);
    // Hand über Hand am Seil.
    const seilX = ox + wer * 3.86, ph = (wer < 0 ? S.yl : S.yr) * 5.2;
    for (const h of [0, 1]) {
      const w = ph + h * Math.PI, hy = sy + 0.2 - (((w / (2 * Math.PI)) % 1 + 1) % 1) * 0.4 + 0.2, vor = h ? 0.13 : -0.13;
      const a = B.angst > 0.6 && h ? 1 : 0;
      lageNach(mod2, sx + vor * 0.7, sy - 0.1, BZ + 0.14 - vor * 0.6, a ? sx - wer * 0.35 : seilX, a ? sy + 0.35 + Math.sin(state.zeit * 22) * 0.06 : hy, BZ + 0.16, 0.42);
      male(bild.netz[wer < 0 ? "arm-1" : "arm1"], mod2);
    }
  }

  function maleBalken(ox, oy, n) {
    lage(mod, ox, oy, BZ, Math.atan(n), 1);
    const q = Math.sqrt(1 + n * n);
    mod[0] *= q; mod[1] *= q;
    male(bild.netz.balken, mod);
  }

  // Was sich vor dem Haus bewegt. schatten: nur die Formen, flachgedrückt.
  function maleGeraet(schatten) {
    const o = state.orte, S = state.S;
    maleBalken(0, o.y, o.n);
    maleMann(-1, 0, o.y, o.n, schatten); maleMann(1, 0, o.y, o.n, schatten);
    if (!schatten) for (const wer of [-1, 1]) {
      // Das Seil hängt still in der Welt; knarrt es, zittert es und wird rot.
      const r = S.ruck && S.ruck.s === wer && !S.ruck.da ? S.ruck.t : 0;
      const w = r && !ruhig() ? Math.sin(state.zeit * 90) * 0.03 : 0, yE = wer < 0 ? S.yl : S.yr;
      if (r) ton4(1, 0.1, 0.02, 0.35 + 0.35 * Math.sin(state.zeit * 24));
      const y0 = Math.floor((sichtUnten(BZ) - 1) / 0.5) * 0.5;
      for (let y = y0; y < sichtOben(BZ) + 1; y += 10) { lage(mod, wer * 3.86 + (y < yE - 9 ? 0 : w), y, BZ + 0.16); male(bild.netz.seil, mod); }
      if (r) ton4(0, 0, 0, 0);
    }
    const V = state.verlust;
    if (V) { if (V.t < V.weg) maleStueck(S.stueck, V.x, V.y, V.z, V.rz, V.rx, 0, 1, S, schatten); return; }
    const L = S.lieferung;
    if (L) {
      // Das alte Stück schwebt durchs goldene Fenster, das neue kommt am Haken.
      const t = K.LIEFER_T - S.liefert, a = clamp(t / 0.5, 0, 1), w = a * a * (3 - 2 * a), F = L.F;
      if (t < 0.62 && !(schatten && a > 0.3)) maleStueck(L.alt, L.x + (F.x - L.x) * w, L.y + (F.y0 + 0.05 - L.y) * w + 0.35 * Math.sin(Math.PI * a), BZ + (-1.15 - BZ) * w, o.n * (1 - w), 0, 0, 1 - 0.12 * w, null, schatten);
      const b = clamp((t - 0.3) / (K.LIEFER_T - 0.3), 0, 1), h = 9.5 * (1 - b) * (1 - b) * (1 - b);
      if (t > 0.3) { const pend = Math.sin(state.zeit * 6) * 0.07 * (1 - b), dx = Math.sin(pend) * 2; maleStueck(L.neu, dx, o.y + h, BZ, pend, 0, 0, 1, null, schatten); if (!schatten) { const hh = STUECK_H[L.neu]; lage(mod, dx, o.y + h + hh + 0.75, BZ, 0, 1); male(bild.netz.haken, mod); } }
      return;
    }
    if (state.hakenWeg > 0 && !schatten) { lage(mod, 0, o.y + STUECK_H[S.stueck] + 0.75 + (0.7 - state.hakenWeg) * 14, BZ, 0, 1); male(bild.netz.haken, mod); }
    maleStueck(S.stueck, o.x, kern.lerp(o.y, o.y, 0) + o.n * o.x, BZ, Math.atan(o.n) - o.kipp * 0.5, 0, 0, 1, S, schatten);
  }
  const STUECK_H = { fluegel: 0.95, fass: 1.24, wanne: 0.85, uhr: 2.1, kaese: 1.2 };

  function maleHimmel(blitz) {
    const u = nimm(bild.prog.himmel);
    gl.uniform3fv(u.u_h0, licht.h0); gl.uniform3fv(u.u_h1, licht.h1); gl.uniform3fv(u.u_h2, licht.h2); gl.uniform3fv(u.u_gF, licht.gF);
    const q = view.cssW / view.cssH;
    gl.uniform4f(u.u_g, licht.g[0] * Math.max(q, 0.75), licht.g[1], licht.g[2] * (q < 1 ? 0.7 : 1), licht.g[3]); gl.uniform3fv(u.u_was, licht.was); gl.uniform2f(u.u_ort, cam.ex, cam.y % 400);
    gl.uniform1f(u.u_zeit, state.zeit % 1000); gl.uniform1f(u.u_blitz, blitz); gl.uniform1f(u.u_seite, q);
    gl.bindVertexArray(bild.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function maleWelt() {
    const S = state.S, W = S.W, blitz = state.blitz;
    rahmen();
    const q = lichtMischen(cam.y);
    // Welche Stockwerke zu sehen sind: hinten im Zimmer reicht der Blick weiter.
    const kA = Math.max(0, kern.stockBei(Math.max(0, sichtUnten(TIEF)))), kB = kern.stockBei(sichtOben(0.2) + 0.3);
    stockwerkeBauen(W, kA, kB, false);
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255);
    gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, bild.tex);
    prog = null;
    weltUniforms(bild.prog.loch, blitz); weltUniforms(bild.prog.welt, blitz);
    // Von vorn nach hinten: zuerst das Gerät, dann die Stockwerke, dann die Stadt.
    maleGeraet(false);
    const ms = S.ms;
    for (let k = kA; k <= kB; k += 1) {
      for (const F of W.st[k].fenster) {
        if (F.art !== "laden") continue;
        const auf = kern.ladenOffen(F, ms), kl = kern.ladenKlappert(F, ms) && !ruhig() ? Math.sin(state.zeit * 80 + F.nr) * 0.018 : 0;
        lage(mod, F.x + kl, F.y0 + 0.02 + auf * (K.FH - 0.14) + Math.abs(kl) * 1.5, -0.13); male(bild.netz.laden, mod);
      }
      const Z = bild.zimmer;
      if (Z && Z.k === k) { lage(mod, 0, W.st[k].y0, 0); male(Z.B, mod); }
    }
    for (let k = kA; k <= kB; k += 1) { const B = bild.stock.get(k); if (B) { lage(mod, 0, W.st[k].y0, 0); male(B, mod); } }
    if (cam.y < 160) { gl.uniform1f(prog.u.u_dunstK, 0.0095); male(bild.netz.umgebung, EINS); }
    maleHimmel(blitz);
    // Der Schatten des Geräts auf der Fassade.
    const s = nimm(bild.prog.schatten);
    gl.uniformMatrix4fv(s.u_vp, false, VP); gl.uniform3fv(s.u_l, licht.sonne); gl.uniform4f(s.u_f, 0, 0, 0.02, 0.34);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    if (!state.verlust || state.verlust.wie !== "fenster") maleGeraet(true);
    gl.disable(gl.STENCIL_TEST);
    // Was Löcher hat oder durchscheint: hinten zuerst.
    if (cam.y > 8 || view.cssW > view.cssH) { weltUniforms(bild.prog.wolke, blitz); gl.uniform1f(prog.u.u_dunstK, 0.006); male(bild.netz.wolken, EINS, 1); }
    nimm(bild.prog.loch);
    gl.depthMask(true);
    if (cam.y < 160) { gl.uniform1f(prog.u.u_dunstK, 0.0095); male(bild.netz.umgebung, EINS, 1); gl.uniform1f(prog.u.u_dunstK, 0.0078); }
    for (let k = kA; k <= kB; k += 1) {
      const B = bild.stock.get(k), Z = bild.zimmer; lage(mod, 0, W.st[k].y0, 0);
      if (Z && Z.k === k) { gl.depthFunc(gl.ALWAYS); male(Z.B, mod, 1); gl.depthFunc(gl.LEQUAL); }
      if (B) male(B, mod, 1);
    }
    maleGeister();
    stapelFuellen(kA, kB, q);
    if (stapel.n) {
      const f = nimm(bild.prog.funken);
      gl.uniformMatrix4fv(f.u_vp, false, VP); gl.uniform1i(f.u_bild, 0);
      gl.depthMask(false);
      gl.bindVertexArray(stapel.vao); gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, stapel.u8, 0, stapel.n * 4 * ECKE);
      gl.drawElements(gl.TRIANGLES, stapel.n * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  // Die anderen Läufe: ihr Stück als blasser Umriss.
  function maleGeister() {
    const l = state.geister;
    if (!l.length) return;
    nimm(bild.prog.welt);
    for (const o of l) {
      const y = o.b / 100;
      if (y < cam.unten - 2 || y > cam.unten + cam.hoch + 2) continue;
      const f = farbe(/^#[0-9a-f]{6}$/i.test(o.farbe || "") ? o.farbe : "#cfe6ff");
      // Nur die Hälfte der Bildpunkte: ein Schleier statt einer Fläche.
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.4 * (o.blass ?? 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      ton4(f[0] * f[0], f[1] * f[1], f[2] * f[2], 0.6);
      lage(mod, o.a / 100, y, BZ - 0.1, 0, 1); male(bild.netz.fluegel, mod);
      ton4(0, 0, 0, 0);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // Alles Leuchtende und Fliegende.
  function stapelFuellen(kA, kB, q) {
    stapel.n = 0;
    const S = state.S, W = S.W, t = state.zeit, o = state.orte;
    // Lichthöfe der Laternen, je dunkler, desto grösser.
    const nacht = q > 3.4 && q < 4.6 ? 0.35 : 0.75;
    for (const s of [-1, 1]) sprite(0, s * 3.35 * 1, o.y + o.n * s * 3.35 - 0.68, BZ + 0.14, 1.25 + 0.05 * Math.sin(t * 7 + s), 0, 1, 0.72, 0.34, nacht, 1);
    // Die Blase der Wasserwaage wandert zum höheren Ende.
    const eben = Math.abs(o.n) < 0.006, bx = clamp(o.n * 1.3, -0.22, 0.22);
    sprite(0, bx, o.y + o.n * bx - 0.075, BZ + BT + 0.05, eben ? 0.13 : 0.085, 0, 1, 1, 0.85, 1, 0); if (eben) sprite(0, 0, o.y - 0.075, BZ + BT + 0.05, 0.42, 0, 0.6, 1, 0.3, 0.7, 1);
    if (cam.y < 30) for (const x of [-8.2, -4.9, 4.9, 8.2]) sprite(0, x, 3.42, 2.45, 1.7, 0, 1, 0.75, 0.4, 0.7, 1);
    for (let k = kA; k <= kB; k += 1) {
      const st = W.st[k];
      if (st.art !== "gold") continue;
      for (const F of st.fenster) {
        if (F.art !== "gold" || S.goldK === k) continue;
        // Das goldene Fenster strahlt; darüber steht, was es gerade bringt.
        const y = F.y0 + 1.0, p = 0.85 + 0.15 * Math.sin(t * 3.4);
        sprite(7, F.x, y, -0.3, 2.6, t * 0.25, 1, 0.7, 0.25, 0.3 * p, 1); sprite(7, F.x, y, 0.04, 2.2, -t * 0.18, 1, 0.75, 0.3, 0.15, 1); sprite(0, F.x, y, 0.03, 2.5, 0, 1, 0.6, 0.16, 0.34 * p, 1);
        if (!S.aus && !S.lieferung) { const tg = `+${kern.trinkgeld(S)}`, g2 = 0.27 * (1 + 0.05 * Math.sin(t * 6)); schrift(tg, F.x + 0.03, F.y0 + K.FH + 0.52, 0.3, g2, 0.25, 0.05, 0.02, 0.9); schrift(tg, F.x, F.y0 + K.FH + 0.56, 0.32, g2, 1, 0.9, 0.45, 1); }
      }
    }
    // Tauben: im Anflug, dann auf dem Balkenende, dann auf und davon.
    const T = S.taube || state.taubeWeg;
    if (T) for (let i = 0; i < 3; i += 1) {
      const s = T.s, sitzX = s * (2.75 + i * 0.24), sitzY = o.y + o.n * sitzX + 0.2;
      let x, y, z = BZ + 0.3 - i * 0.18, nr = 0;
      if (T.weg !== undefined) { const u = T.weg; x = sitzX + s * u * (2.2 + i); y = sitzY + u * (3.5 + i * 0.8); nr = Math.floor(t * 14 + i) % 2 ? 1 : 2; if (u > 1.4) continue; } else {
        const u = clamp(T.t / K.T_AN + 0.02 * i, 0, 1), w = 1 - (1 - u) * (1 - u);
        x = sitzX + s * 5 * (1 - w) + Math.sin(u * 7 + i) * 0.4 * (1 - u); y = sitzY + 4.4 * (1 - w) + Math.sin(u * 5 + i * 2) * 0.5 * (1 - u); z += 1.2 * (1 - u); nr = u < 0.97 ? (Math.floor(t * 13 + i) % 2 ? 1 : 2) : 0; if (nr === 0) y += 0.03 * Math.abs(Math.sin(t * 8 + i * 2));
      }
      sprite(nr, x, y, z, 0.27, 0, 1, 1, 1, 1, 0, M.tiere, -s);
    }
    // Teilchen.
    for (let i = 0; i < TEILE_N; i += 1) {
      const p = teile[i];
      if (!p.da) continue;
      const u = p.l / p.max, a = p.a * Math.min(1, u * 3) * Math.min(1, (1 - u) * 12 + 0.25);
      const wachs = p.nr === 2 && p.m === M.funken ? 1 + (1 - u) * 1.6 : 1;
      sprite(p.nr, p.x, p.y, p.z, p.g * wachs, p.w, p.r, p.gr, p.b, a, p.add, p.m, p.nr === 11 ? 1 : 1);
    }
    // «+24», das aufsteigt.
    for (const s of state.schilder) { const u = s.l / s.max, g2 = 0.36 * (1 + 0.5 * Math.max(0, u - 0.8) * 5); schrift(s.text, s.x + 0.04, s.y + (1 - u) * 1.6 - 0.04, 1.3, g2, 0.3, 0.05, 0.02, Math.min(1, u * 3)); schrift(s.text, s.x, s.y + (1 - u) * 1.6, 1.32, g2, 1, 0.92, 0.5, Math.min(1, u * 3)); }
    if (state.krach > 0) sprite(0, state.krachX, state.krachY, 1.4, 6, 0, 1, 0.85, 0.6, state.krach * 0.9, 1);
  }
