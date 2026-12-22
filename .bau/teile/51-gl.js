  // ---------------------------------------------------------------------------
  // Leuchtpunkte, Staub und Splitter (fest gedeckelt, wiederverwendet)
  // ---------------------------------------------------------------------------
  const FUNKEN = 260;
  const funken = Array.from({ length: FUNKEN }, () => ({ an: false, art: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, zug: 0, r: 0, r1: 0, t: 0, max: 1, a: 1, c: null, w: 0, dw: 0 }));
  let funkenPlatz = 0;
  const GLUTROT = [1, 0.28, 0.06], GOLDLICHT = [1, 0.72, 0.3], TUERKIS = [0.2, 1, 0.9], STAUB = [0.86, 0.84, 0.9], WEISSLICHT = [1, 0.97, 0.9];
  function funke(art, x, y, z, vx, vy, vz, r, max, c, { g = 0, zug = 0, r1 = 0, a = 1, w = 0, dw = 0 } = {}) {
    const f = funken[funkenPlatz];
    funkenPlatz = (funkenPlatz + 1) % FUNKEN;
    f.an = true; f.art = art; f.x = x; f.y = y; f.z = z; f.vx = vx; f.vy = vy; f.vz = vz; f.r = r; f.r1 = r1 || r; f.t = 0; f.max = max; f.c = c; f.g = g; f.zug = zug; f.a = a; f.w = w; f.dw = dw;
  }
  function funkenTakt(dt) {
    for (const f of funken) {
      if (!f.an) continue;
      f.t += dt;
      if (f.t >= f.max) { f.an = false; continue; }
      const b = Math.exp(-dt * f.zug);
      f.vy -= f.g * dt;
      f.vx *= b; f.vy *= b; f.vz *= b;
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      f.w += f.dw * dt;
      if (f.g > 0 && f.y < 0.03 && f.vy < 0) { f.y = 0.03; f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; }
    }
  }
  const streu = (n) => (Math.random() - 0.5) * 2 * n;
  function staubStoss(x, z, n, kraft = 1) {
    for (let i = 0; i < n; i += 1) {
      const w = (i / n) * TAU + Math.random() * 0.5;
      funke(1, x + Math.sin(w) * 0.25, 0.08, z + Math.cos(w) * 0.25, Math.sin(w) * 1.5 * kraft, 0.25 + Math.random() * 0.3, Math.cos(w) * 1.5 * kraft, 0.16, 0.5 + Math.random() * 0.25, STAUB, { zug: 4, r1: 0.42, a: 0.34 });
    }
  }
  function glutStoss(x, y, z, n, kraft = 1, c = GLUTROT) {
    for (let i = 0; i < n; i += 1) funke(0, x + streu(0.15), y + streu(0.25), z + streu(0.15), streu(2.4) * kraft, 1 + Math.random() * 3.2 * kraft, streu(2.4) * kraft, 0.05 + Math.random() * 0.05, 0.45 + Math.random() * 0.5, c, { g: 6.5, zug: 0.8, r1: 0.015 });
  }

  // ---------------------------------------------------------------------------
  // Das Bild in WebGL 2
  // ---------------------------------------------------------------------------
  function bildGl(gl) {
    const B = { gl, ok: true, spiegel: true };
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [art, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(art);
        gl.shaderSource(s, text.replace(/^\s*#version/, "#version"));
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Schattierer: ${gl.getShaderInfoLog(s)}`);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Schattierer: ${gl.getProgramInfoLog(p)}`);
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i += 1) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ""); u[name] = gl.getUniformLocation(p, name); }
      gl.useProgram(p);
      ["uMarmor", "uWolken", "uFelder"].forEach((name, i) => { if (u[name]) gl.uniform1i(u[name], i); });
      return { p, u };
    };
    const brettP = prog(BRETT_VS, BRETT_FS), figurP = prog(figurVs(false), FIGUR_FS), pferdP = prog(figurVs(true), FIGUR_FS);
    const himmelP = prog(VOLL_VS, HIMMEL_FS), funkenP = prog(FUNKEN_VS, FUNKEN_FS), wetterP = prog(WETTER_VS, WETTER_FS);

    // Die Texturen backen.
    const back = prog(VOLL_VS, BACK_FS);
    const leer = gl.createVertexArray();
    const textur = (n, art) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, n, n);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST);
      gl.useProgram(back.p);
      gl.uniform1f(back.u.uArt, art);
      gl.bindVertexArray(leer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(f);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const marmorT = textur(512, 0), wolkenT = textur(512, 1);
    const felderT = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, felderT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, kern.N, PLAETZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, felder);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wolkenT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, marmorT);

    const puffer = (daten, art = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, daten, art); return b; };
    const eingang = (ort, n, breit, ab, je = 0) => { gl.enableVertexAttribArray(ort); gl.vertexAttribPointer(ort, n, gl.FLOAT, false, breit * 4, ab * 4); if (je) gl.vertexAttribDivisor(ort, je); };

    // Eine Platte: oben mit Fase, Seiten, Unterseite. Zuerst die Oberseite –
    // sie allein malt die Schablone für Spiegelung und Schatten.
    const brettV = gl.createVertexArray();
    let obenN = 0, platteN = 0;
    {
      const D = [];
      const v = (p, n) => D.push(...p, ...n);
      const vier = (a, b, c, d, n) => { for (const p of [a, b, c, a, c, d]) v(p, n); };
      const o = 0.468, i = 0.492, f = -0.024, u = -0.36, k = 0.44;
      vier([-o, 0, -o], [-o, 0, o], [o, 0, o], [o, 0, -o], [0, 1, 0]);
      obenN = 6;
      const q = Math.SQRT1_2;
      const seite = (dx, dz) => {
        const p = (r, y, s) => [dx * r + dz * s * r, y, dz * r - dx * s * r];
        const g = (r1, y1, r2, y2, n) => { const a = p(r1, y1, -1), b = p(r1, y1, 1), c = p(r2, y2, 1), d = p(r2, y2, -1); for (const x of [a, d, c, a, c, b]) v(x, n); };
        g(o, 0, i, f, [dx * q, q, dz * q]);
        g(i, f, i, u * 0.6, [dx, 0, dz]);
        g(i, u * 0.6, k, u, [dx * 0.9, -0.42, dz * 0.9]);
      };
      seite(1, 0); seite(-1, 0); seite(0, 1); seite(0, -1);
      vier([-k, u, -k], [k, u, -k], [k, u, k], [-k, u, k], [0, -1, 0]);
      platteN = D.length / 6;
      gl.bindVertexArray(brettV);
      puffer(new Float32Array(D));
      eingang(0, 3, 6, 0); eingang(1, 3, 6, 3);
      const I = [];
      for (let r = 0; r < PLAETZE; r += 1) for (let c = 0; c < kern.N; c += 1) I.push(c, r);
      puffer(new Float32Array(I));
      eingang(2, 2, 2, 0, 1);
    }
    // Die Figuren.
    const netze = {};
    const netzLaden = (name, N, stuecke, haut) => {
      const M = netzPacken(N, stuecke, name.length * 977 + name.charCodeAt(0) * 31, haut);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      puffer(M.daten);
      eingang(0, 3, M.breit, 0); eingang(1, 3, M.breit, 3); eingang(2, 4, M.breit, 6); eingang(3, 2, M.breit, 10);
      if (haut) eingang(4, 3, M.breit, 12);
      netze[name] = { vao, n: M.n };
    };
    for (const [name, bau] of Object.entries(NETZE)) netzLaden(name, bau(), 20, false);
    netzLaden("pferd", pferdNetz(), 26, true);
    // Vierecke für Funken und Wetter.
    const eckig = puffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
    const funkenV = gl.createVertexArray(), funkenD = new Float32Array(420 * 10);
    gl.bindVertexArray(funkenV);
    gl.bindBuffer(gl.ARRAY_BUFFER, eckig); eingang(0, 2, 2, 0);
    const funkenB = puffer(funkenD, gl.DYNAMIC_DRAW);
    eingang(1, 4, 10, 0, 1); eingang(2, 4, 10, 4, 1); eingang(3, 2, 10, 8, 1);
    const wetterV = gl.createVertexArray();
    gl.bindVertexArray(wetterV);
    gl.bindBuffer(gl.ARRAY_BUFFER, eckig); eingang(0, 2, 2, 0);
    const WN = 110;
    puffer(new Float32Array(Array.from({ length: WN * 4 }, (_, i) => hash01(i * 1.37 + 5))));
    eingang(1, 4, 4, 0, 1);
    gl.bindVertexArray(null);

    // Was alle Schattierer brauchen.
    const F3 = { uSonne: "sonne", uSonnenfarbe: "farbeKraft", uOben: "oben", uMitte: "mitte", uHorizont: "horizont", uHimmelslicht: "himmelKraft", uWolke: "wolke", uTief: "tief", uDunst: "dunst" };
    const mitKraft = { farbeKraft: [0, 0, 0], himmelKraft: [0, 0, 0] };
    const lage = { kam: new Float32Array(4), blick: new Float32Array(4), lage: new Float32Array(4) };
    function an(P0) {
      gl.useProgram(P0.p);
      const u = P0.u;
      if (u.uKam) gl.uniform4fv(u.uKam, lage.kam);
      if (u.uBlick) gl.uniform4fv(u.uBlick, lage.blick);
      if (u.uLage) gl.uniform4fv(u.uLage, lage.lage);
      for (const n in F3) if (u[n]) gl.uniform3fv(u[n], mitKraft[F3[n]] || jetzt[F3[n]]);
      if (u.uBlitz) gl.uniform1f(u.uBlitz, state.blitz);
    }
    const tonJs = (c) => { const x = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return clamp(x, 0, 1) ** 0.4545; };

    // Die Figuren in einem von vier Durchgängen: gespiegelt (−1), als
    // Schatten (2), aufrecht (1).
    function figuren(art) {
      an(figurP);
      const u = figurP.u;
      gl.uniform4f(u.uTon, 0, 0, 0, 0);
      gl.uniform2f(u.uBoden, 99, 99);
      let netz = "";
      for (let i = 0; i < Math.min(teileN, teile.length); i += 1) {
        const q = teile[i];
        // Spiegelbild und Schatten nur dort, wo man sie noch sieht.
        if (art !== 1 && (q.y < -0.3 || q.y > 3 || q.art === "pfeil" || q.z - kam.z > (art === 2 ? 14 : 10))) continue;
        if (q.art !== netz) { netz = q.art; gl.bindVertexArray(netze[netz].vao); }
        gl.uniform4f(u.uOrt, q.x, q.y, q.z - kam.z0, q.m);
        gl.uniform4f(u.uStand, Math.sin(q.dreh), Math.cos(q.dreh), q.kx, q.kz);
        gl.uniform4f(u.uArt, art === -1 ? -1 : 1, art === 2 ? 1 : 0, q.bruch, q.st);
        gl.uniform3f(u.uSchub, q.sx, 0, q.sz);
        gl.uniform1f(u.uGlut, q.glut);
        gl.drawArrays(gl.TRIANGLES, 0, netze[netz].n);
      }
    }
    function pferd(art, o = ross, ton = null) {
      an(pferdP);
      const u = pferdP.u;
      if (ton) gl.uniform4f(u.uTon, ton[0], ton[1], ton[2], ton[3]); else gl.uniform4f(u.uTon, 0, 0, 0, 0);
      gl.uniform2f(u.uBoden, 99, 99);
      gl.uniform4fv(u.uKnochen, knochenRoh);
      gl.uniform4f(u.uOrt, o.x, o.y, o.z - kam.z0, 1.14);
      gl.uniform4f(u.uStand, Math.sin(o.dreh), Math.cos(o.dreh), o.kipp || 0, o.roll || 0);
      gl.uniform4f(u.uArt, art === -1 ? -1 : 1, art === 2 ? 1 : 0, ton ? 0 : o.bruch, haltung[13]);
      gl.uniform3f(u.uSchub, state.schubX, 0, state.schubZ);
      gl.uniform1f(u.uGlut, 0);
      gl.bindVertexArray(netze.pferd.vao);
      gl.drawArrays(gl.TRIANGLES, 0, netze.pferd.n);
    }
    function brett(nurOben) {
      an(brettP);
      const u = brettP.u;
      gl.uniform4fv(u.uReihe, reihen);
      gl.uniform1f(u.uR0, r0Bild - kam.z0);
      gl.uniform4fv(u.uTritt, state.tritt);
      gl.uniform4fv(u.uWelle, state.welle);
      gl.uniform3fv(u.uWellenfarbe, state.wellenfarbe);
      gl.uniform1f(u.uSpiegelung, B.spiegel ? 1 : 0);
      gl.bindVertexArray(brettV);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, nurOben ? obenN : platteN, kern.N * PLAETZE);
    }

    let fN = 0;
    const punkt = (art, x, y, z, r, c, a, w = 0) => {
      if (fN >= 420) return;
      const o = fN * 10;
      funkenD[o] = x; funkenD[o + 1] = y; funkenD[o + 2] = z - kam.z0; funkenD[o + 3] = r;
      funkenD[o + 4] = c[0]; funkenD[o + 5] = c[1]; funkenD[o + 6] = c[2]; funkenD[o + 7] = a; funkenD[o + 8] = art; funkenD[o + 9] = w;
      fN += 1;
    };
    function lichter() {
      fN = 0;
      const t = state.zeit;
      // Der Schein um die Augen.
      for (let i = 0; i < Math.min(teileN, teile.length); i += 1) {
        const q = teile[i], h = HOEHE[q.art];
        if (!h || q.glut < 0.05 || q.bruch > 0.4 || q.y > 1) continue;
        const s = Math.sin(q.dreh), c = Math.cos(q.dreh);
        punkt(0, q.x - s * 0.2, q.y + h, q.z - c * 0.2, 0.3 + 0.16 * q.glut, GLUTROT, 0.42 * q.glut * (0.9 + 0.1 * Math.sin(t * 7 + i)));
      }
      // Die Tore: ein Vorhang aus Licht, und Glut in den Schalen.
      for (const T of state.tore) {
        const d = T.r - kam.z;
        if (d < -8 || d > 22) continue;
        for (const s of [-1, 1]) punkt(0, s * 2.35, 3.05, T.r, 0.75 + 0.06 * Math.sin(t * 9 + s), GOLDLICHT, 0.75), punkt(0, s * 2.35, 3.1, T.r, 0.3, WEISSLICHT, 0.8);
      }
      for (const f of funken) {
        if (!f.an) continue;
        const k = f.t / f.max;
        punkt(f.art, f.x, f.y, f.z, f.r + (f.r1 - f.r) * k, f.c, f.a * (f.art === 1 ? Math.min(1, k * 8) * (1 - k) : 1 - k * k), f.w);
      }
      if (!fN) return;
      gl.useProgram(funkenP.p);
      gl.uniform4fv(funkenP.u.uKam, lage.kam); gl.uniform4fv(funkenP.u.uBlick, lage.blick); gl.uniform4fv(funkenP.u.uLage, lage.lage);
      gl.bindVertexArray(funkenV);
      gl.bindBuffer(gl.ARRAY_BUFFER, funkenB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, funkenD, 0, fN * 10);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fN);
    }

    B.zeichnen = (geister) => {
      if (gl.isContextLost()) return;
      const { pw, ph, cssW, cssH } = view;
      const t = state.zeit;
      kam.z0 = Math.floor(kam.z);
      lage.kam.set([kam.rx, kam.y, kam.z - kam.z0, kam.z - kam.z0 + view.b0]);
      // Die Kamera sitzt d0 hinter dem Punkt, auf den sie schaut.
      lage.kam[1] += view.d0 * view.sin; lage.kam[2] -= view.d0 * view.cos;
      lage.blick.set([view.sin, view.cos, (2 * view.F) / cssW, (2 * view.F) / cssH]);
      lage.lage.set([0, 1 - (2 * (view.py + kam.ry)) / cssH, view.q, t]);
      for (let i = 0; i < 3; i += 1) { mitKraft.farbeKraft[i] = jetzt.sonnenfarbe[i] * jetzt.kraft; mitKraft.himmelKraft[i] = jetzt.himmelslicht[i] * jetzt.licht * 1.5; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pw, ph);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, felderT);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, kern.N, PLAETZE, gl.RGBA, gl.UNSIGNED_BYTE, felder);
      gl.activeTexture(gl.TEXTURE0);
      const hg = [0, 1, 2].map((i) => tonJs(jetzt.mitte[i] * 0.55 + jetzt.horizont[i] * 0.3 + jetzt.oben[i] * 0.2));
      gl.clearColor(hg[0], hg[1], hg[2], 1);
      gl.clearStencil(0); gl.clearDepth(1);
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(255);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.STENCIL_TEST);
      // 1. Die Oberseiten des Bretts: nur in die Schablone.
      gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      gl.colorMask(false, false, false, false); gl.depthMask(false);
      brett(true);
      gl.colorMask(true, true, true, true); gl.depthMask(true);
      // 2. Was sich im Marmor spiegelt.
      if (B.spiegel) {
        gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        figuren(-1);
        if (ross.sichtbar && ross.y > -0.2) pferd(-1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      // 3. Das Brett darüber, ein wenig durchsichtig.
      gl.disable(gl.STENCIL_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      brett(false);
      // 4. Die Schatten: jeder Bildpunkt nur einmal.
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.depthMask(false);
      figuren(2);
      if (ross.sichtbar && ross.y > -0.05 && ross.bruch < 0.5) pferd(2);
      gl.depthMask(true);
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
      // 5. Die Figuren, die Tore, das Pferd.
      figuren(1);
      for (const T of state.tore) {
        const d = T.r - kam.z;
        if (d < -10 || d > 24) continue;
        const u = figurP.u;
        gl.bindVertexArray(netze.pfeiler.vao);
        const f = T.r < state.S.kante ? Math.max(0, t - bruchZeit[T.r & 63]) : 0;
        const auf = 1 - clamp((t - aufZeit[T.r & 63]) / state.aufDauer, 0, 1);
        for (const s of [-1, 1]) {
          gl.uniform4f(u.uOrt, s * 2.35, -0.5 - 5.5 * f * f - auf * auf * 9, T.r - kam.z0, 1);
          gl.uniform4f(u.uStand, 0, 1, -f * f, f * 0.3 * s);
          gl.uniform4f(u.uArt, 1, 0, 0, 1); gl.uniform3f(u.uSchub, 0, 0, 0); gl.uniform1f(u.uGlut, 0);
          gl.drawArrays(gl.TRIANGLES, 0, netze.pfeiler.n);
        }
      }
      if (ross.sichtbar && ross.bruch < 1.1) pferd(1);
      // 6. Himmel und Wolkenmeer, wo nichts steht.
      an(himmelP);
      {
        const u = himmelP.u;
        gl.uniform4f(u.uSicht, view.horizont + 0.02 + (2 * kam.ry) / cssH * -1, cssW / cssH, t, kam.z);
        gl.uniform4f(u.uGestirn, jetzt.bild[0], jetzt.bild[1] * (view.hoch ? 0.95 : 0.85), jetzt.scheibe * (view.hoch ? 1.15 : 1.5), jetzt.strahlen);
        gl.uniform4f(u.uNacht, jetzt.sterne, jetzt.aurora, jetzt.regen, state.blitz);
        gl.bindVertexArray(leer);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // 7. Die Riesen im Nebel, Lichter und Wetter.
      gl.enable(gl.BLEND); gl.depthMask(true);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      an(figurP);
      {
        const u = figurP.u;
        gl.uniform4f(u.uTon, 0, 0, 0, 0);
        const k0 = Math.floor((kam.z - 14) / 7.5);
        for (let k = k0 + 6; k >= k0; k -= 1) {
          const q = riese(k, riesenTeil);
          gl.uniform2f(u.uBoden, q.y + 1.05 * q.m, q.y + 0.35 * q.m);
          gl.uniform4f(u.uOrt, q.x, q.y, q.z - kam.z0, q.m);
          gl.uniform4f(u.uStand, Math.sin(q.dreh), Math.cos(q.dreh), 0, 0);
          gl.uniform4f(u.uArt, 1, 0, 0, 1); gl.uniform3f(u.uSchub, 0, 0, 0);
          gl.uniform1f(u.uGlut, 0.9);
          gl.bindVertexArray(netze[q.art].vao);
          // Zuerst nur die Tiefe: So scheint nichts durch ihn hindurch.
          gl.colorMask(false, false, false, false);
          gl.drawArrays(gl.TRIANGLES, 0, netze[q.art].n);
          gl.colorMask(true, true, true, true);
          gl.drawArrays(gl.TRIANGLES, 0, netze[q.art].n);
        }
      }
      for (const o of geister) { geistHaltung(o); knochenRechnen(); pferd(1, o, o.ton); }
      gl.depthMask(false);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      lichter();
      if (!ruhig()) {
        gl.useProgram(wetterP.p);
        gl.uniform4f(wetterP.u.uW, t, jetzt.regen > 0.5 ? jetzt.regen : 0, jetzt.regen > 0.5 ? 0 : jetzt.sterne * 0.8 * (1 - jetzt.strahlen), jetzt.regen > 0.5 ? 0 : jetzt.strahlen);
        gl.uniform2f(wetterP.u.uGross, cssW / cssH, kam.z);
        const c = jetzt.regen > 0.5 ? jetzt.wolke : jetzt.sonnenfarbe;
        gl.uniform3f(wetterP.u.uFarbe, tonJs(c[0]), tonJs(c[1]), tonJs(c[2]));
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(wetterV);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, WN);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.bindVertexArray(null);
      gl.depthMask(true);
    };
    B.messen = () => { if (canvas.width !== view.pw) canvas.width = view.pw; if (canvas.height !== view.ph) canvas.height = view.ph; };
    return B;
  }
  const riesenTeil = {};
