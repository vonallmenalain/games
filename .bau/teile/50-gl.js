
  // ---------------------------------------------------------------------------
  // WebGL: der Schnee als Relief, Schatten, und alle Figuren aus dem Bogen
  // ---------------------------------------------------------------------------
  // Drei Durchgänge je Bild: (1) die Schatten in halber Auflösung in eine
  // eigene Karte (das Dunklere gewinnt, nichts wird doppelt dunkel), (2) der
  // Schnee über die ganze Fläche – sein Relief kommt aus der Spurkarte, darum
  // fängt jede Pfote das Mondlicht –, (3) alle Figuren aus einem Bogen in
  // einem Zug. Die Spurkarte ist ein Ring aus 6 × 6 Kacheln: Was neu ins Bild
  // kommt, wird einmal gemalt, danach kommen nur die neuen Tritte dazu.
  let canvas = null, hud = null, g = null, gl = null;
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, mc: 24, m: 48, frei: 0, wM: 16, hM: 35 };
  const cam = { x: 0, y: -3, zoom: 1, wx: 0, wy: 0 };
  const gfx = { ok: false, verloren: false };

  const KART = 6;                       // Kacheln je Richtung
  const KART_M = KART * K.KACHEL;       // 48 m
  const SPUR_PX = 320;                  // Bildpunkte je Kachel (40 je Meter)
  const FELD_PX = 32;

  const STIMMUNG_GLSL = `
    uniform vec4 uNebel;
    uniform highp vec4 uMitte;
    uniform highp vec2 uGross;
    uniform float uRand;
    vec3 stimmung(vec3 c, float a, highp vec2 px, float n) {
      highp float w = length(px - uMitte.xy);
      float f = uNebel.a * smoothstep(uMitte.z, uMitte.w, w * (0.72 + 0.56 * n));
      c = mix(c, uNebel.rgb * a, f);
      vec2 q = px / uGross - 0.5;
      return c * (1.0 - uRand * dot(q, q));
    }`;

  const SCHNEE_VS = `#version 300 es
    uniform vec4 uCam;
    out highp vec2 vW; out highp vec2 vP; out highp vec2 vS;
    uniform highp vec2 uGross;
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      vS = p * 0.5 + 0.5;
      vW = uCam.xy + vec2(p.x, -p.y) * uCam.zw;
      vP = vec2(vS.x, 1.0 - vS.y) * uGross;
      gl_Position = vec4(p, 0.0, 1.0);
    }`;
  const SCHNEE_FS = `#version 300 es
    precision highp float;
    in vec2 vW; in vec2 vP; in vec2 vS; out vec4 raus;
    uniform sampler2D uSpur, uFeld, uSch, uRausch;
    uniform vec3 uHell, uDunkel, uEis, uGlanz;
    uniform vec2 uMond, uTex;
    uniform vec4 uGlut;
    uniform float uZeit, uFunkel;
    ${STIMMUNG_GLSL}
    float ab(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
    void main() {
      vec2 k = vW * ${(1 / KART_M).toFixed(8)};
      const float e = ${(1.15 / (KART * SPUR_PX)).toFixed(8)};
      vec4 s = texture(uSpur, k);
      float hx = texture(uSpur, k + vec2(e, 0.0)).r - s.r;
      float hy = texture(uSpur, k + vec2(0.0, e)).r - s.r;
      vec4 f = texture(uFeld, k);
      vec4 ra = texture(uRausch, vW * 0.043);
      vec4 rb = texture(uRausch, vW * 0.31);
      // Drei Blicke in die Schattenkarte: weiche Ränder.
      float sch = (texture(uSch, vS).r + texture(uSch, vS + uTex * vec2(0.9, 0.5)).r + texture(uSch, vS + uTex * vec2(-0.6, 0.9)).r) * 0.3333;
      float eis = f.r * 8.0 - 3.0 + (rb.r - 0.5) * 0.34;
      float aufEis = smoothstep(-0.05, 0.05, eis);
      // Das Gefälle: Wehen, feine Windrillen, Spuren.
      float rille = sin(dot(vW, vec2(2.1, 5.3)) + (ra.r + ra.b) * 16.0) * smoothstep(0.42, 0.7, ra.g);
      vec2 n = (f.gb - 0.5) * 0.7 + (rb.gb - 0.5) * 0.09 + vec2(0.03, 0.075) * rille;
      vec2 sp = vec2(hx, hy) * 3.4;
      n += sp * (1.0 - 0.75 * aufEis);
      float wall = smoothstep(-0.75, -0.08, eis) * (1.0 - aufEis);
      float licht = 0.9 + dot(n, uMond) + wall * 0.12;
      float hell = clamp(licht, 0.0, 1.0) * (1.0 - 0.8 * sch);
      vec3 c = mix(uDunkel, uHell, hell);
      c = mix(c, uDunkel * 1.2 + 0.03, 0.72 * clamp((0.47 - s.r) * 3.4, 0.0, 1.0));
      c += uGlanz * (smoothstep(1.02, 1.5, licht) * 0.3) * (1.0 - sch);
      // Funkeln: einzelne Kristalle, die mit dem Blick wandern.
      float gl = texture(uRausch, vW * 0.83).a;
      float bl = fract(gl * 37.0 + dot(vW, vec2(0.21, 0.17)) + uZeit * 0.23);
      c += uGlanz * step(0.9, gl) * smoothstep(0.86, 1.0, bl) * uFunkel * (1.0 - sch) * (1.0 - aufEis);
      // Das Eis: dunkel, mit Rissen, der Mond darin.
      if (aufEis > 0.0) {
        float riss = ab(0.0, 0.035, abs(ra.g - 0.5)) * 0.5 + ab(0.0, 0.03, abs(rb.b - 0.52)) * 0.22;
        vec3 ei = mix(uEis * 0.55, uEis * 1.25, ra.r) + riss * uHell * 0.34;
        vec2 q = (vP - uGross * vec2(0.36, 0.3)) / uGross.y;
        ei += uGlanz * exp(-dot(q, q) * 9.0) * (0.34 + 0.3 * rb.r) * (1.0 - 0.8 * sch);
        ei += uHell * smoothstep(0.02, 0.2, abs(s.r - 0.5)) * 0.5;
        ei *= 1.0 - 0.5 * sch;
        ei = mix(ei, uHell * 0.9, smoothstep(0.62, 0.8, ra.b) * 0.35);
        // Dünn: heller, voller feiner Sprünge – es trägt nur den Fuchs.
        float du = smoothstep(0.02, 0.2, f.a);
        float netz = ab(0.0, 0.05, abs(rb.g - 0.5)) + ab(0.0, 0.05, abs(rb.r - 0.5));
        ei = mix(ei, vec3(0.16, 0.62, 0.72) * (0.55 + 0.5 * uHell.b) * (0.75 + 0.35 * ra.r), du * 0.8);
        ei += du * netz * 0.42 + smoothstep(0.0, 0.05, f.a) * (1.0 - smoothstep(0.06, 0.16, f.a)) * 0.35;
        c = mix(c, ei * (1.0 - 0.35 * ab(0.0, 0.5, eis)), aufEis);
      }
      // Ein Loch: schwarzes Wasser, darin Wellen und der Mond.
      float loch = smoothstep(0.4, 0.55, s.g);
      if (loch > 0.0) {
        float we = sin(rb.r * 14.0 + uZeit * 3.0) * 0.5 + 0.5;
        c = mix(c, vec3(0.01, 0.05, 0.12) + uGlanz * smoothstep(0.86, 1.0, we) * 0.3, loch);
      }
      c += uHell * smoothstep(0.12, 0.4, s.g) * (1.0 - loch) * 0.45;
      // Der warme Schimmer rund um den Fuchs.
      float w = length(vW - uGlut.xy);
      c += vec3(1.0, 0.45, 0.16) * uGlut.z * exp(-w * w * uGlut.w);
      raus = vec4(stimmung(c, 1.0, vP, mix(0.5, ra.r, 0.7) + (gl - 0.5) * 0.12), 1.0);
    }`;

  // Figuren: ein Rechteck (oder ein gebogener Streifen) aus dem Bogen. aEx.x:
  // wie sehr es leuchtet statt deckt, aEx.y: wie sehr Schatten und Nebel zählen.
  const FIGUR_VS = `#version 300 es
    layout(location = 0) in vec2 aP; layout(location = 1) in vec2 aU; layout(location = 2) in vec4 aF; layout(location = 3) in vec2 aEx;
    uniform highp vec2 uGross;
    out vec2 vU; out vec4 vF; out vec2 vEx; out vec2 vP;
    void main() {
      vU = aU; vF = aF; vEx = aEx; vP = aP;
      vec2 p = aP / uGross * 2.0 - 1.0;
      gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
    }`;
  const FIGUR_FS = `#version 300 es
    precision mediump float;
    in vec2 vU; in vec4 vF; in vec2 vEx; in highp vec2 vP; out vec4 raus;
    uniform sampler2D uBogen, uSch;
    ${STIMMUNG_GLSL}
    void main() {
      vec4 t = texture(uBogen, vU);
      vec3 c = t.rgb * vF.rgb;
      float a = t.a * vF.a;
      c *= vF.a;
      if (vEx.y > 0.0) {
        float s = texture(uSch, vec2(vP.x, uGross.y - vP.y) / uGross).r;
        c *= 1.0 - 0.2 * s * vEx.y;
        c = stimmung(c, a, vP, 0.5);
      }
      raus = vec4(c, a * (1.0 - vEx.x));
    }`;
  const SCHATTEN_FS = `#version 300 es
    precision mediump float;
    in vec2 vU; in vec4 vF; in vec2 vEx; in highp vec2 vP; out vec4 raus;
    uniform sampler2D uBogen;
    void main() { raus = vec4(texture(uBogen, vU).a * vF.a); }`;

  // Stempel in die Spurkarte: r ist die Höhe (0,5 unberührt), g offenes Wasser.
  const STEMPEL_VS = `#version 300 es
    layout(location = 0) in vec2 aP; layout(location = 1) in vec2 aU; layout(location = 2) in vec3 aA;
    out vec2 vU; flat out vec3 vA;
    void main() { vU = aU; vA = aA; gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }`;
  const STEMPEL_FS = `#version 300 es
    precision highp float;
    in vec2 vU; flat in vec3 vA; out vec4 raus;
    uniform sampler2D uRausch;
    float ab(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
    void main() {
      float h = 0.5, a = 0.0, l = 0.0;
      vec4 r = texture(uRausch, vU * 0.13 + vA.z);
      if (vA.x < 0.5) {
        // Eine Pfote: Mulde mit Wulst.
        float d = length(vU);
        h = 0.5 - 0.4 * vA.y * ab(0.42, 0.68, d) + 0.1 * vA.y * smoothstep(0.6, 0.78, d);
        a = ab(0.7, 1.0, d);
      } else if (vA.x < 1.5) {
        // Eine Schleifspur: Rinne, links und rechts aufgeworfener Schnee.
        float d = abs(vU.y) + (r.r - 0.5) * 0.24;
        h = 0.5 - 0.44 * vA.y * ab(0.3, 0.55, d) + 0.34 * vA.y * smoothstep(0.42, 0.66, d) * (0.6 + 0.8 * r.g);
        a = ab(0.72, 1.0, d) * ab(0.75, 1.0, abs(vU.x));
      } else if (vA.x < 2.5) {
        // Eine Wanne: Hier ist einer gepurzelt.
        float d = length(vU) + (r.r - 0.5) * 0.5;
        h = 0.5 - 0.3 * vA.y * ab(0.35, 0.75, d) + 0.3 * vA.y * smoothstep(0.55, 0.78, d) + (r.b - 0.5) * 0.5;
        a = ab(0.8, 1.0, d);
      } else if (vA.x < 3.5) {
        // Ein Loch im Eis.
        float d = length(vU) + (r.r - 0.5) * 0.3 + 0.05 * sin(atan(vU.y, vU.x) * 7.0);
        l = ab(0.74, 0.86, d) + 0.3 * ab(0.86, 1.0, d);
        a = ab(0.96, 1.02, d);
      } else {
        // Klumpen: aufgeworfener Schnee.
        float d = length(vU) + (r.g - 0.5) * 0.5;
        h = 0.5 + 0.4 * vA.y * ab(0.2, 0.9, d);
        a = ab(0.6, 1.0, d);
      }
      raus = vec4(h, l, 0.0, a);
    }`;

  function programm(vs, fs) {
    const mach = (art, text) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mach(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mach(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Programm: ${gl.getProgramInfoLog(p)}`);
    const orte = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i += 1) { const u = gl.getActiveUniform(p, i); orte[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, orte };
  }

  // --- Ein Stoss Vierecke: vier Ecken zu je zehn Zahlen -------------------------
  const ECK = 10;
  function stoss(max) {
    return { max, d: new Float32Array(max * 4 * ECK), n: 0 };
  }
  const figuren = stoss(3600);
  const schatten = stoss(1400);
  function viereck(B, U0, ax, ay, bx, by, cx, cy, dx, dy, r, g0, b, a, ex, sch) {
    if (B.n >= B.max) return;
    const d = B.d;
    let i = B.n * 4 * ECK;
    B.n += 1;
    d[i] = ax; d[i + 1] = ay; d[i + 2] = U0.u0; d[i + 3] = U0.v0; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch; i += ECK;
    d[i] = bx; d[i + 1] = by; d[i + 2] = U0.u1; d[i + 3] = U0.v0; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch; i += ECK;
    d[i] = cx; d[i + 1] = cy; d[i + 2] = U0.u1; d[i + 3] = U0.v1; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch; i += ECK;
    d[i] = dx; d[i + 1] = dy; d[i + 2] = U0.u0; d[i + 3] = U0.v1; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch;
  }
  // Licht auf das letzte Viereck: Ecken zum Mond hin heller (Kronen, Felsen).
  function rundLicht(B, k) {
    const d = B.d, i0 = (B.n - 1) * 4 * ECK;
    if (B.n < 1) return;
    let mx = 0, my = 0;
    for (let e = 0; e < 4; e += 1) { mx += d[i0 + e * ECK] / 4; my += d[i0 + e * ECK + 1] / 4; }
    for (let e = 0; e < 4; e += 1) {
      const i = i0 + e * ECK, x = d[i] - mx, y = d[i + 1] - my, l = Math.sqrt(x * x + y * y) || 1;
      const f = 1 + k * ((x * stimmung.mx + y * stimmung.my) / l);
      d[i + 4] *= f; d[i + 5] *= f; d[i + 6] *= f;
    }
  }

  // --- Die Spurkarte --------------------------------------------------------------
  // Je Kachel des Landes, was darin gestempelt ist (x, y, Winkel, halbe Länge,
  // halbe Breite, Art, Stärke): So liegt die Spur noch da, wenn der Fuchs nach
  // einer Minute zurückkommt.
  const spurBuch = new Map();
  const BUCH_MAX = 700;
  const karte = { slot: new Array(KART * KART).fill(null), neu: [], da: new Float32Array(400 * 6 * 7), n: 0 };
  const buchNr = (cx, cy) => (cx + 4096) * 8192 + cy + 4096;
  function stempel(x, y, w, l, b, art, kraft) {
    if (!gfx.ok) { spur2d(x, y, w, l, b, art); return; }
    const R = Math.max(l, b), C = K.KACHEL;
    for (let cx = Math.floor((x - R) / C); cx <= Math.floor((x + R) / C); cx += 1) for (let cy = Math.floor((y - R) / C); cy <= Math.floor((y + R) / C); cy += 1) {
      const nr = buchNr(cx, cy);
      let B = spurBuch.get(nr);
      if (!B) { B = []; spurBuch.set(nr, B); }
      if (B.length >= BUCH_MAX * 7) B.splice(0, 7 * 60);
      B.push(x, y, w, l, b, art, kraft);
    }
    // Zu viele auf einmal (lange nicht gezeichnet): Die Kacheln kommen ganz neu.
    if (karte.neu.length < 7 * 300) karte.neu.push(x, y, w, l, b, art, kraft);
    else { karte.neu.length = 0; karte.slot.fill(null); }
  }
  function spurLoch(x, y, r) { stempel(x, y, 0, r * 1.12, r * 1.12, 3, 1); }
  function stempelEcken(x, y, w, l, b, art, kraft, ox, oy) {
    const d = karte.da, c = Math.cos(w), s = Math.sin(w), saat = ((x * 7.13 + y * 3.71) % 1 + 1) % 1;
    const eck = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
    for (let e = 0; e < 12; e += 2) {
      const u = eck[e], v = eck[e + 1], i = karte.n * 7;
      d[i] = (x + c * u * l - s * v * b - ox) / KART_M;
      d[i + 1] = (y + s * u * l + c * v * b - oy) / KART_M;
      d[i + 2] = u; d[i + 3] = v; d[i + 4] = art; d[i + 5] = kraft; d[i + 6] = saat;
      karte.n += 1;
    }
  }
  function stempelZug() {
    if (!karte.n) return;
    gl.bindVertexArray(gfx.stempel.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gfx.stempel.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, karte.da.subarray(0, karte.n * 7), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, karte.n);
    karte.n = 0;
  }
  const feldBytes = new Uint8Array(FELD_PX * FELD_PX * 4);
  function feldMalen(cx, cy, sx, sy) {
    const W = state.S.W, C = K.KACHEL, st = C / FELD_PX;
    const T = kern.kachel(W, cx, cy);
    const wehe = (x, y) => kern.rauschen(W.saat, x / 5.2, y / 3.4, 60) + 0.45 * kern.rauschen(W.saat, x / 1.7, y / 1.3, 61);
    for (let j = 0; j < FELD_PX; j += 1) for (let i = 0; i < FELD_PX; i += 1) {
      const x = cx * C + (i + 0.5) * st, y = cy * C + (j + 0.5) * st, o = (j * FELD_PX + i) * 4;
      const e = T.eis ? kern.eis(W, x, y) : -9;
      const h = wehe(x, y);
      feldBytes[o] = clamp((e + 3) / 8, 0, 1) * 255;
      feldBytes[o + 1] = clamp(0.5 + (wehe(x + 0.3, y) - h) * 1.5, 0, 1) * 255;
      feldBytes[o + 2] = clamp(0.5 + (wehe(x, y + 0.3) - h) * 1.5, 0, 1) * 255;
      let du = 0;
      for (const d of T.d) { const q = 1 - Math.hypot(x - d.x, y - d.y) / (d.r * 1.08); if (q > du) du = q; }
      feldBytes[o + 3] = du * 255;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gfx.feld);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, sx * FELD_PX, sy * FELD_PX, FELD_PX, FELD_PX, gl.RGBA, gl.UNSIGNED_BYTE, feldBytes);
  }
  // Fehlt eine Kachel des Ausschnitts in der Karte, wird sie jetzt gemalt.
  function karteFuellen(alle) {
    const C = K.KACHEL, hw = view.wM / 2 / cam.zoom, hh = view.hM / 2 / cam.zoom;
    const x0 = Math.floor((cam.wx - hw) / C), x1 = Math.floor((cam.wx + hw) / C), y0 = Math.floor((cam.wy - hh) / C), y1 = Math.floor((cam.wy + hh) / C);
    let gemalt = 0;
    const p = gfx.prog.stempel;
    const binden = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, gfx.spurFb); gl.viewport(0, 0, KART * SPUR_PX, KART * SPUR_PX); gl.useProgram(p.p); };
    const male = (cx, cy) => {
      const sx = ((cx % KART) + KART) % KART, sy = ((cy % KART) + KART) % KART, nr = buchNr(cx, cy);
      if (karte.slot[sy * KART + sx] === nr) return false;
      karte.slot[sy * KART + sx] = nr;
      altSpuren(cx, cy);
      feldMalen(cx, cy, sx, sy);
      binden();
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(sx * SPUR_PX, sy * SPUR_PX, SPUR_PX, SPUR_PX);
      gl.clearColor(0.5, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const B = spurBuch.get(nr);
      if (B) {
        const ox = (cx - sx) * C, oy = (cy - sy) * C;
        for (let i = 0; i < B.length; i += 7) { stempelEcken(B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5], B[i + 6], ox, oy); if (karte.n >= 399 * 6) stempelZug(); }
        stempelZug();
      }
      gl.disable(gl.SCISSOR_TEST);
      return true;
    };
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (male(cx, cy)) gemalt += 1;
    // Eine Kachel im Voraus je Bild: So kommt nie eine ganze Reihe auf einmal.
    if (!gemalt || alle) {
      const vx = Math.sign(state.S.f.vx), vy = Math.sign(state.S.f.vy);
      const w = x1 - x0 + 1 < KART, h = y1 - y0 + 1 < KART;
      let da = false;
      if (h && vy) for (let cx = x0; cx <= x1 && !da; cx += 1) da = male(cx, vy > 0 ? y1 + 1 : y0 - 1);
      if (w && vx && !da) for (let cy = y0; cy <= y1 && !da; cy += 1) da = male(vx > 0 ? x1 + 1 : x0 - 1, cy);
    }
    // Die neuen Tritte seit dem letzten Bild.
    if (karte.neu.length) {
      binden();
      const N = karte.neu;
      for (let i = 0; i < N.length; i += 7) {
        const mx = Math.floor(N[i] / KART_M) * KART_M, my = Math.floor(N[i + 1] / KART_M) * KART_M, R = Math.max(N[i + 3], N[i + 4]);
        // Am Rand der Karte auch auf der andern Seite.
        const ax = N[i] - mx < R ? 1 : N[i] - mx > KART_M - R ? -1 : 0, ay = N[i + 1] - my < R ? 1 : N[i + 1] - my > KART_M - R ? -1 : 0;
        for (let u = 0; u <= Math.abs(ax); u += 1) for (let v = 0; v <= Math.abs(ay); v += 1) {
          stempelEcken(N[i], N[i + 1], N[i + 2], N[i + 3], N[i + 4], N[i + 5], N[i + 6], mx - u * ax * KART_M, my - v * ay * KART_M);
          if (karte.n >= 396 * 6) stempelZug();
        }
      }
      stempelZug();
      N.length = 0;
    }
    return gemalt;
  }
  function karteLeeren() {
    karte.slot.fill(null);
    karte.neu.length = 0;
    spurBuch.clear();
  }

  // --- Aufbau ------------------------------------------------------------------------
  function rauschBild() {
    const N = 256, px = new Uint8Array(N * N * 4), z = bildWuerfel(4711);
    const ebene = (kanal, stufen) => {
      const f = new Float32Array(N * N);
      for (const [n, stark] of stufen) {
        const w = Float32Array.from({ length: n * n }, () => z());
        for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
          const u = (x / N) * n, v = (y / N) * n, i = Math.floor(u), j = Math.floor(v), a = glatt(u - i), b = glatt(v - j);
          const i1 = (i + 1) % n, j1 = (j + 1) % n;
          f[y * N + x] += stark * lerp(lerp(w[j * n + i], w[j * n + i1], a), lerp(w[j1 * n + i], w[j1 * n + i1], a), b);
        }
      }
      for (let i = 0; i < N * N; i += 1) px[i * 4 + kanal] = clamp(f[i], 0, 1) * 255;
    };
    ebene(0, [[8, 0.5], [16, 0.28], [32, 0.14], [64, 0.08]]);
    ebene(1, [[10, 0.5], [20, 0.28], [40, 0.14], [80, 0.08]]);
    ebene(2, [[9, 0.5], [22, 0.28], [48, 0.14], [96, 0.08]]);
    for (let i = 0; i < N * N; i += 1) px[i * 4 + 3] = z() * 255;
    return { N, px };
  }
  function textur(w, h, format, daten, o = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const [innen, aussen] = format;
    gl.texImage2D(gl.TEXTURE_2D, 0, innen, w, h, 0, aussen, gl.UNSIGNED_BYTE, daten);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.rund ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.rund ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  function rahmen(t) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return f;
  }
  function grafikBauen() {
    gfx.prog = {
      schnee: programm(SCHNEE_VS, SCHNEE_FS), figur: programm(FIGUR_VS, FIGUR_FS),
      schatten: programm(FIGUR_VS, SCHATTEN_FS), stempel: programm(STEMPEL_VS, STEMPEL_FS),
    };
    gl.activeTexture(gl.TEXTURE3);
    const r = rauschBild();
    gfx.rausch = textur(r.N, r.N, [gl.RGBA, gl.RGBA], r.px, { rund: true, mip: true });
    gl.activeTexture(gl.TEXTURE4);
    gfx.bogen = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, gfx.bogen);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bogenMalen());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    gfx.spur = textur(KART * SPUR_PX, KART * SPUR_PX, [gl.RGBA8, gl.RGBA], null, { rund: true });
    gfx.spurFb = rahmen(gfx.spur);
    gl.activeTexture(gl.TEXTURE1);
    gfx.feld = textur(KART * FELD_PX, KART * FELD_PX, [gl.RGBA, gl.RGBA], null, { rund: true });
    gfx.sch = null; gfx.schFb = null; gfx.schW = 0; gfx.schH = 0;
    // Die Figuren: ein Feld für alle Ecken, die Reihenfolge der Dreiecke fest.
    const max = figuren.max, ix = new Uint16Array(max * 6);
    for (let i = 0; i < max; i += 1) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const puffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
    [[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 2, 8]].forEach(([o, n, ab]) => { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, n, gl.FLOAT, false, ECK * 4, ab * 4); });
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gfx.figuren = { vao, puffer };
    const v2 = gl.createVertexArray();
    gl.bindVertexArray(v2);
    const p2 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, p2);
    [[0, 2, 0], [1, 2, 2], [2, 3, 4]].forEach(([o, n, ab]) => { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, n, gl.FLOAT, false, 28, ab * 4); });
    gfx.stempel = { vao: v2, puffer: p2 };
    gfx.leer = gl.createVertexArray();
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    karte.slot.fill(null);
    gfx.ok = true;
  }
  function schattenKarte() {
    const w = Math.max(2, Math.round(view.pw / 2)), h = Math.max(2, Math.round(view.ph / 2));
    if (gfx.sch && gfx.schW === w && gfx.schH === h) return;
    gl.activeTexture(gl.TEXTURE2);
    if (gfx.sch) { gl.deleteTexture(gfx.sch); gl.deleteFramebuffer(gfx.schFb); }
    gfx.sch = textur(w, h, [gl.R8, gl.RED], null);
    gfx.schFb = rahmen(gfx.sch);
    gfx.schW = w; gfx.schH = h;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "fux-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "fux-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    if (!/[?&]ohnegl\b/.test(window.location.search)) {
      try {
        gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
        if (gl) grafikBauen();
      } catch (fehler) { console.warn(fehler); gfx.ok = false; }
    }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); gfx.ok = false; gfx.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); gfx.verloren = false; } catch (fehler) { console.warn(fehler); } });
    if (!gfx.ok) einfachStarten();
  }

  function stimmungSetzen(p) {
    const s = stimmung, o = p.orte;
    gl.uniform4f(o.uNebel, s.nebel[0], s.nebel[1], s.nebel[2], s.dicht);
    const fx = (state.fuchs.x - cam.x) * view.m * cam.zoom + view.pw / 2, fy = (state.fuchs.y - cam.y) * view.m * cam.zoom + view.ph / 2;
    gl.uniform4f(o.uMitte, fx, fy, view.m * s.nah, view.m * s.weit);
    gl.uniform2f(o.uGross, view.pw, view.ph);
    gl.uniform1f(o.uRand, s.rand);
  }
  function stossZeichnen(B, p) {
    if (!B.n) return;
    gl.useProgram(p.p);
    gl.bindVertexArray(gfx.figuren.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gfx.figuren.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, B.d.subarray(0, B.n * 4 * ECK), gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES, B.n * 6, gl.UNSIGNED_SHORT, 0);
  }
  function glZeichnen() {
    if (gl.isContextLost()) return;
    schattenKarte();
    gl.disable(gl.BLEND);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gfx.rausch);
    gl.useProgram(gfx.prog.stempel.p);
    gl.uniform1i(gfx.prog.stempel.orte.uRausch, 3);
    // Nichts lesen, worein gerade gemalt wird.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    karteFuellen(false);

    // Schatten: Das Dunklere gewinnt.
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gfx.schFb);
    gl.viewport(0, 0, gfx.schW, gfx.schH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendEquation(gl.MAX);
    let p = gfx.prog.schatten;
    gl.useProgram(p.p);
    gl.uniform2f(p.orte.uGross, view.pw, view.ph);
    gl.uniform1i(p.orte.uBogen, 4);
    stossZeichnen(schatten, p);
    gl.blendEquation(gl.FUNC_ADD);

    // Der Schnee.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gfx.spur);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gfx.sch);
    p = gfx.prog.schnee;
    const o = p.orte, s = stimmung;
    gl.useProgram(p.p);
    gl.uniform1i(o.uSpur, 0); gl.uniform1i(o.uFeld, 1); gl.uniform1i(o.uSch, 2); gl.uniform1i(o.uRausch, 3);
    // Nur der Rest zur Karte: So bleibt die Rechnung auch weit draussen genau.
    gl.uniform4f(o.uCam, cam.x, cam.y, view.wM / 2 / cam.zoom, view.hM / 2 / cam.zoom);
    gl.uniform3fv(o.uHell, s.hell); gl.uniform3fv(o.uDunkel, s.dunkel); gl.uniform3fv(o.uEis, s.eis); gl.uniform3fv(o.uGlanz, s.glanz);
    // Steigt der Schnee zum Mond hin an, liegt er im Schatten.
    gl.uniform2f(o.uMond, -s.mx * 1.35, -s.my * 1.35);
    gl.uniform2f(o.uTex, 1 / gfx.schW, 1 / gfx.schH);
    gl.uniform4f(o.uGlut, state.fuchs.x, state.fuchs.y, s.glut, 0.32);
    gl.uniform1f(o.uZeit, state.zeit % 1000);
    gl.uniform1f(o.uFunkel, s.funkel);
    stimmungSetzen(p);
    gl.bindVertexArray(gfx.leer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Alles, was darauf steht.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    p = gfx.prog.figur;
    gl.useProgram(p.p);
    gl.uniform1i(p.orte.uBogen, 4);
    gl.uniform1i(p.orte.uSch, 2);
    stimmungSetzen(p);
    stossZeichnen(figuren, p);
    gl.bindVertexArray(null);
  }
