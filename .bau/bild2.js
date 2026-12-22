
  // ---------------------------------------------------------------------------
  // Die Grafikkarte: drei kurze Programme
  // ---------------------------------------------------------------------------
  let gl = null;
  let zweiD = null;               // der Stift der Szene, wenn es kein WebGL 2 gibt
  const bild = { ok: false, verloren: false, prog: {}, tex: {}, vao: null, puffer: null, leer: null };

  const VOLL_VERT = `#version 300 es
  void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

  // Die Alp im Feuerschein. Orte in Einheiten der Welt; vier Griffe ins
  // Rauschen, einer in die Dinge, zwei in die Schatten – sonst nur Rechnen.
  const WELT_FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uDinge, uSchatten, uRausch;
  uniform vec4 uKam;      // Weltort des Bildpunkts 0,0 · Einheiten je Bildpunkt · Bildhöhe
  uniform vec4 uKiste;    // x0, y0, 1/w, 1/h der gemalten Welt
  uniform vec3 uAmb, uN1, uN2, uF1, uF2;
  uniform vec4 uLicht;    // Flackern, Stoss, Radius der Flamme, Goldglut
  uniform vec4 uRing;     // wie hell jeder Lichtkreis leuchtet
  uniform vec4 uAlp;      // 1/ax, 1/ay, zwei Zitter der Schatten
  uniform float uZeit;
  out vec4 farbe;
  void main() {
    vec2 p = uKam.xy + vec2(gl_FragCoord.x, uKam.w - gl_FragCoord.y) * uKam.z;
    vec2 uv = (p - uKiste.xy) * uKiste.zw;
    float r = length(p);
    vec2 d = p / max(r, 1.0);
    vec2 quer = vec2(-d.y, d.x) * r * uKiste.zw;
    vec4 gross = texture(uRausch, p * 0.0017);
    // Das Gras: Striche, die im Wind liegen und wogen.
    vec2 weh = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * vec2(0.0145, 0.0052) + vec2(sin(uZeit * 1.3 + gross.r * 11.0), cos(uZeit * 1.1 + gross.g * 11.0)) * 0.007;
    vec4 fein = texture(uRausch, weh);
    float rueck = texture(uRausch, weh - vec2(d.x * 0.8 + d.y * 0.6, d.y * 0.8 - d.x * 0.6) * vec2(0.026, 0.011)).a;
    // Das Licht: fällt nach aussen ab, wogt in Wellen hinaus und flackert.
    float R0 = 290.0 + uLicht.z * 0.9;
    float fall = 1.0 / (1.0 + r * r / (R0 * R0));
    float welle = texture(uRausch, d * 0.33 + vec2(r * 0.0011 - uZeit * 0.32, uZeit * 0.045)).r;
    float licht = fall * (0.45 + 0.9 * fall) * (uLicht.x + uLicht.y * 0.5) * (0.45 + 1.1 * welle) * 1.95;
    float sch = 0.5 * (texture(uSchatten, uv + quer * uAlp.z).r + texture(uSchatten, uv + quer * uAlp.w).r);
    // Der Boden: Gras in Büscheln, zum Feuer hin gewölbt.
    float relief = clamp((fein.a - rueck) * 2.3, -0.6, 0.9);
    vec3 boden = mix(vec3(0.13, 0.21, 0.12), vec3(0.62, 0.66, 0.34), fein.a * 0.66 + gross.g * 0.46 - 0.16);
    boden = mix(boden, vec3(0.44, 0.42, 0.25), smoothstep(0.62, 0.86, gross.r) * 0.45);
    vec4 ding = texture(uDinge, uv);
    vec3 albedo = boden * (1.0 - ding.a) + ding.rgb;
    float rel = 1.0 + relief * (1.0 - ding.a);
    vec3 schein = mix(uF1, uF2, clamp(fall * 1.35 - 0.2, 0.0, 1.0));
    vec3 c = albedo * (uAmb * (1.5 + 0.8 * fein.a) * (1.0 - 0.35 * sch) + schein * licht * rel * (1.0 - 0.9 * sch));
    // Tau, der im Feuerschein aufblitzt.
    float tau = texture(uRausch, p * 0.043).b;
    c += schein * smoothstep(0.90, 1.0, tau) * (1.0 - ding.a) * licht * (0.6 + 0.6 * sin(uZeit * 3.1 + gross.r * 60.0 + tau * 40.0)) * 0.9;
    // Dahinter die Kante, und unter ihr das Nebelmeer.
    float o = length(p * uAlp.xy) + (gross.r - 0.5) * 0.16;
    if (o > 0.90) {
      // Zwei Schichten, die gegeneinander ziehen; vom Mond oben links beschienen.
      vec2 a = p * 0.00062 + vec2(uZeit * 0.0040, uZeit * 0.0022), b = p * 0.0017 + vec2(-uZeit * 0.0052, uZeit * 0.0030);
      vec4 na = texture(uRausch, a), nb = texture(uRausch, b);
      float n = na.r * 0.62 + nb.g * 0.38;
      float m = texture(uRausch, a + 0.014).r * 0.62 + texture(uRausch, b + 0.02).g * 0.38;
      float hell = clamp(0.5 + (n - m) * 3.6, 0.0, 1.0);
      vec3 nebel = mix(uN2, uN1, clamp(0.30 + 0.42 * smoothstep(0.25, 0.75, n) + 0.55 * (hell - 0.5), 0.0, 1.0));
      nebel += uN1 * 0.35 * hell * hell * n;
      float berg = ding.a * (1.0 - smoothstep(0.55, 0.75, n) * 0.55);
      nebel = mix(nebel, ding.rgb / max(ding.a, 0.05) * (uAmb * 1.3 + 0.28), berg * smoothstep(1.0, 1.1, o));
      nebel *= 0.45 + 0.55 * smoothstep(0.98, 1.16, o);
      nebel += uF1 * fall * (0.15 + n) * 0.5 * uLicht.x;
      vec3 fels = vec3(0.50, 0.47, 0.48) * (0.10 + 1.25 * fein.a) * (uAmb * 0.9 + dot(uAmb, vec3(0.33)) * 0.8 + schein * licht * 0.8);
      c = mix(c, fels, smoothstep(0.93, 0.96, o));
      c = mix(c, nebel, smoothstep(0.975, 1.045, o));
    }
    // Die Lichtkreise: vier feine Linien; der Kreis, in dem sie fliegt, leuchtet.
    vec4 ab = abs(vec4(r) - vec4(178.0, 278.0, 386.0, 500.0));
    float px = uKam.z;
    vec4 linie = 1.0 - smoothstep(vec4(px * 0.5), vec4(px * 1.7 + 0.8), ab);
    vec4 hof = exp(-ab * 0.085);
    c += uF2 * dot(linie, 0.20 + 0.75 * uRing) + uF1 * dot(hof, 0.035 + 0.24 * uRing);
    vec4 innen = step(vec4(r), vec4(178.0, 278.0, 386.0, 500.0)) * step(vec4(0.0, 178.0, 278.0, 386.0), vec4(r));
    c += uF1 * dot(innen, uRing) * 0.045;
    // Jenseits des Lichts wird es Nacht.
    c *= 1.0 - 0.18 * smoothstep(488.0, 512.0, r) * (1.0 - smoothstep(0.96, 1.1, o));
    // Von hell zu weiss weich auslaufen lassen.
    c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.36) * 1.24;
    farbe = vec4(c, 1.0);
  }`;

  // Das Feuer von oben: Zungen aus zwei wandernden Rauschbildern, innen weiss.
  const FEUER_VERT = `#version 300 es
  uniform vec4 uKam; uniform vec2 uBild; uniform float uWeit;
  out highp vec2 p;
  void main() {
    p = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * uWeit;
    vec2 b = (p - uKam.xy) / uKam.z;
    gl_Position = vec4(b.x / uBild.x * 2.0 - 1.0, 1.0 - b.y / uBild.y * 2.0, 0.0, 1.0);
  }`;
  const FEUER_FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uRausch;
  uniform vec4 uFeuer;    // Radius, Kraft, Goldglut, Zeit
  uniform vec3 uK1, uK2, uK3;
  in highp vec2 p;
  out vec4 farbe;
  void main() {
    float t = uFeuer.w, R = uFeuer.x;
    vec2 q = p + (texture(uRausch, p * 0.0032 + vec2(t * 0.11, -t * 0.19)).rg - 0.5) * (26.0 + R * 0.30);
    float r = length(q);
    vec2 d = q / max(r, 1.0);
    float k = r / R;
    float a1 = texture(uRausch, d * 0.42 + vec2(k * 0.36 - t * 0.83, t * 0.12)).r;
    float a2 = texture(uRausch, d * 0.95 + vec2(k * 0.80 - t * 1.55, -t * 0.17)).a;
    float n = a1 * 0.66 + a2 * 0.40;
    float v = (1.24 - k) * 1.10 + (n - 0.53) * (0.7 + 1.9 * k);
    // Weiter als ein Stück über ihren Kreis lecken die Zungen nicht.
    v = v * uFeuer.y - 1.1 * smoothstep(1.0, 1.42 - min(0.22, R * 0.0008), length(p) / R);
    float a = smoothstep(0.02, 0.34, v);
    vec3 c = mix(uK1, uK2, smoothstep(0.18, 0.56, v));
    c = mix(c, uK3, smoothstep(0.62, 1.06, v));
    c *= 0.85 + 0.5 * a2;
    // Darunter das Glutbett: Es atmet, und in der Goldglut ist es alles.
    float rp = length(p);
    float bett = 1.0 - smoothstep(66.0, 100.0, rp);
    float glut = texture(uRausch, p * 0.021 + vec2(0.0, t * 0.02)).b * 0.5 + texture(uRausch, p * 0.009).a * 0.75;
    vec3 kohle = mix(uK1 * 0.35, uK3, smoothstep(0.42, 0.92, glut + 0.16 * sin(t * 2.3 + glut * 14.0))) * bett;
    farbe = vec4(c * a * 1.05 + kohle * (1.0 - a), max(a * 0.92, bett * 0.86));
  }`;

  // Alles andere: Vierecke aus dem Bogen, vormultipliziert. zu = 1 legt Licht
  // darüber (additiv), zu = 0 deckt.
  const STAPEL_VERT = `#version 300 es
  layout(location = 0) in vec2 ort; layout(location = 1) in vec2 uv; layout(location = 2) in vec4 ton; layout(location = 3) in vec4 zu;
  uniform vec4 uKam; uniform vec2 uBild;
  out highp vec2 u; out mediump vec4 f; out mediump float z;
  void main() {
    vec2 b = (ort - uKam.xy) / uKam.z;
    gl_Position = vec4(b.x / uBild.x * 2.0 - 1.0, 1.0 - b.y / uBild.y * 2.0, 0.0, 1.0);
    u = uv; f = ton; z = zu.x;
  }`;
  const STAPEL_FRAG = `#version 300 es
  precision mediump float;
  uniform sampler2D uBogen;
  in highp vec2 u; in mediump vec4 f; in mediump float z;
  out vec4 farbe;
  void main() {
    vec4 t = texture(uBogen, u);
    vec4 c = vec4(t.rgb * f.rgb, t.a) * f.a;
    farbe = vec4(c.rgb, c.a * (1.0 - z));
  }`;

  function programm(vert, frag, namen) {
    const p = gl.createProgram();
    for (const [art, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    const u = { p };
    for (const n of namen) u[n] = gl.getUniformLocation(p, n);
    return u;
  }

  // Ein Rauschbild, das sich nahtlos wiederholt: R und G weich in Schichten,
  // B Körner, A fein.
  function rauschen() {
    const N = 256, z = wuerfel(4242);
    const aus = new Uint8Array(N * N * 4);
    const schicht = (oktaven) => {
      const f = new Float32Array(N * N);
      for (const [zellen, stark] of oktaven) {
        const G = new Float32Array(zellen * zellen);
        for (let i = 0; i < G.length; i += 1) G[i] = z();
        for (let y = 0; y < N; y += 1) {
          const gy = (y / N) * zellen, y0 = Math.floor(gy), ky = weich(gy - y0), y1 = (y0 + 1) % zellen;
          for (let x = 0; x < N; x += 1) {
            const gx = (x / N) * zellen, x0 = Math.floor(gx), kx = weich(gx - x0), x1 = (x0 + 1) % zellen;
            f[y * N + x] += stark * lerp(lerp(G[y0 * zellen + x0], G[y0 * zellen + x1], kx), lerp(G[y1 * zellen + x0], G[y1 * zellen + x1], kx), ky);
          }
        }
      }
      let lo = 1e9, hi = -1e9;
      for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
      for (let i = 0; i < f.length; i += 1) f[i] = (f[i] - lo) / (hi - lo);
      return f;
    };
    const A = schicht([[4, 1], [8, 0.6], [16, 0.34], [32, 0.18]]), B = schicht([[5, 1], [10, 0.6], [20, 0.36], [40, 0.2]]);
    const C = schicht([[128, 1]]), D = schicht([[16, 0.8], [32, 0.9], [64, 0.8], [128, 0.5]]);
    for (let i = 0; i < N * N; i += 1) { aus[4 * i] = 255 * A[i]; aus[4 * i + 1] = 255 * B[i]; aus[4 * i + 2] = 255 * C[i]; aus[4 * i + 3] = 255 * D[i]; }
    return { N, aus };
  }

  // Der Stapel: je Ecke Ort (2 × f32), uv (2 × u16), Farbe und Zusatz (je 4 × u8).
  const ECKEN = 4 * 5200;
  const roh = new ArrayBuffer(ECKEN * 20);
  const F32 = new Float32Array(roh), U32 = new Uint32Array(roh);
  let ecken = 0;
  let tonJetzt = 0xffffffff, zuJetzt = 0;

  function textur(name, fuellen, filter, rand, mip = false) {
    bild.tex[name] ||= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, bild.tex[name]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, name !== "rausch");
    fuellen();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rand);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rand);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }

  let rauschBild = null;
  function grafikBauen() {
    bild.tex = {};
    const P = bild.prog = {};
    P.welt = programm(VOLL_VERT, WELT_FRAG, ["uDinge", "uSchatten", "uRausch", "uKam", "uKiste", "uAmb", "uN1", "uN2", "uF1", "uF2", "uLicht", "uRing", "uAlp", "uZeit"]);
    P.feuer = programm(FEUER_VERT, FEUER_FRAG, ["uRausch", "uKam", "uBild", "uWeit", "uFeuer", "uK1", "uK2", "uK3"]);
    P.stapel = programm(STAPEL_VERT, STAPEL_FRAG, ["uBogen", "uKam", "uBild"]);
    rauschBild ||= rauschen();
    textur("rausch", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rauschBild.N, rauschBild.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, rauschBild.aus), gl.LINEAR, gl.REPEAT, true);
    textur("bogen", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bogenMalen()), gl.LINEAR, gl.CLAMP_TO_EDGE, true);
    bild.leer = gl.createVertexArray();
    bild.vao = gl.createVertexArray();
    bild.puffer = gl.createBuffer();
    gl.bindVertexArray(bild.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    const nr = new Uint16Array((ECKEN / 4) * 6);
    for (let i = 0; i < ECKEN / 4; i += 1) { const e = i * 4; nr.set([e, e + 1, e + 2, e, e + 2, e + 3], i * 6); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nr, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bild.ok = true;
    if (welt.dinge) weltHochladen();
  }
  function weltHochladen() {
    textur("dinge", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, welt.dinge), gl.LINEAR, gl.CLAMP_TO_EDGE);
    textur("schatten", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, welt.schatten), gl.LINEAR, gl.CLAMP_TO_EDGE);
  }
  // Die Alp zur Grösse des Bildes – beim Start und wenn es sich dreht.
  function weltMalen() {
    dingeMalen();
    if (gl) {
      if (bild.ok && !gl.isContextLost()) weltHochladen();
    } else boden2dMalen();
  }

  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "mot-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "mot-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    // ?ohne-webgl=1 zeigt das einfachere Bild (für die Prüfung).
    const ohne = new URLSearchParams(window.location.search).get("ohne-webgl") === "1";
    try {
      gl = ohne ? null : canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      gl = null;
      bild.ok = false;
      const neu = canvas.cloneNode(false);
      canvas = neu;
    }
    if (!gl) { zweiD = canvas.getContext("2d", { alpha: false }); return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; bild.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => {
      try { grafikBauen(); bild.verloren = false; } catch (fehler) { console.warn(fehler); }
    });
  }

  // Malt ein Rechner WebGL ohne Grafikkarte (alles auf dem Prozessor), bleibt es
  // auch mit wenig Bildpunkten zäh: Dann nimmt die nächste Runde die 2D-Leinwand.
  function auf2d() {
    const neu = canvas.cloneNode(false);
    canvas.replaceWith(neu);
    canvas = neu;
    gl = null;
    bild.ok = false;
    zweiD = canvas.getContext("2d", { alpha: false });
    Object.assign(view, { zaeh: 0, guete: 1, langsam: 0, schnell: 0, vorher: 0, cssW: 0, mW: 0, schnitt: 0.016 });
  }

  // ---------------------------------------------------------------------------
  // Der Pinsel: ein Viereck aus dem Bogen, mit Farbe und Zusatz. Mit WebGL
  // kommt es auf den Stapel, ohne wird es gleich gezeichnet.
  // ---------------------------------------------------------------------------
  const TON = { r: 1, g: 1, b: 1, a: 1, zu: 0 };
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  function farbe(r, gg, b, a = 1, zu = 0) {
    if (gl) { tonJetzt = ((b8(a) << 24) | (b8(b) << 16) | (b8(gg) << 8) | b8(r)) >>> 0; zuJetzt = b8(zu); return; }
    TON.r = r; TON.g = gg; TON.b = b; TON.a = clamp(a, 0, 1); TON.zu = zu;
  }
  const farbeVon = (c, a = 1, zu = 0, hell = 1) => farbe(c[0] * hell, c[1] * hell, c[2] * hell, a, zu);

  // Das Viereck mit der Ecke (x, y) und den Kanten (ax, ay) und (bx, by);
  // links und rechts im Bogen lassen sich tauschen.
  function viereck(q, x, y, ax, ay, bx, by) {
    if (!gl) { viereck2d(q, x, y, ax, ay, bx, by); return; }
    if (ecken + 4 > ECKEN) return;
    const S = 65535 / BOGEN, rand = 0.6;
    const u0 = ((q[0] + rand) * S) | 0, u1 = ((q[0] + q[2] - rand) * S) | 0, v0 = ((q[1] + rand) * S) | 0, v1 = ((q[1] + q[3] - rand) * S) | 0;
    let i = ecken * 5;
    F32[i] = x; F32[i + 1] = y; U32[i + 2] = ((v0 << 16) | u0) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; i += 5;
    F32[i] = x + ax; F32[i + 1] = y + ay; U32[i + 2] = ((v0 << 16) | u1) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; i += 5;
    F32[i] = x + ax + bx; F32[i + 1] = y + ay + by; U32[i + 2] = ((v1 << 16) | u1) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; i += 5;
    F32[i] = x + bx; F32[i + 1] = y + by; U32[i + 2] = ((v1 << 16) | u0) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt;
    ecken += 4;
  }
  const punkt = (q, x, y, r) => viereck(q, x - r, y - r, 2 * r, 0, 0, 2 * r);
  // Gedreht um die Mitte: w lang in Richtung (c, s), h breit.
  function gedreht(q, x, y, w, h, c, s) { viereck(q, x - (c * w - s * h) / 2, y - (s * w + c * h) / 2, c * w, s * w, -s * h, c * h); }
  // Ein Band von (x0, y0) nach (x1, y1), b breit; nur der Teil k0 … k1 des Bildes.
  function band(q, x0, y0, x1, y1, b) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * b, ny = dx / l * b;
    viereck(q, x0 - nx / 2, y0 - ny / 2, dx, dy, nx, ny);
  }
  function stapelZeigen() {
    if (!gl || !ecken) return;
    gl.useProgram(bild.prog.stapel.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.bogen);
    gl.uniform1i(bild.prog.stapel.uBogen, 0);
    kameraSetzen(bild.prog.stapel);
    gl.bindVertexArray(bild.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, U32, 0, ecken * 5);
    gl.enable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES, (ecken / 4) * 6, gl.UNSIGNED_SHORT, 0);
    ecken = 0;
  }
  // Weltort des Bildpunkts (0, 0) und Einheiten je Bildpunkt.
  const KAM = { x: 0, y: 0, m: 1 };
  function kameraStellen() {
    const s = view.s * view.z * (view.pw / view.cssW);
    KAM.m = 1 / s;
    KAM.x = -view.cx / (view.s * view.z) - view.ox;
    KAM.y = -view.cy / (view.s * view.z) - view.oy;
  }
  function kameraSetzen(u) {
    gl.uniform4f(u.uKam, KAM.x, KAM.y, KAM.m, view.ph);
    if (u.uBild) gl.uniform2f(u.uBild, view.pw, view.ph);
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselben Vierecke auf eine gewöhnliche Leinwand. Weisse
  // Lichter werden je Farbe einmal getönt und aufgehoben.
  // ---------------------------------------------------------------------------
  const getoent = new Map();
  const WEISS = new Set(["halo", "scheibe", "kern", "ring", "breitring", "schweif", "strahl", "stern", "voll", "z0", "z1", "z2", "z3", "flocke", "schatten", "riss", "flamme"].map((n) => R[n]));
  function getoentes(q) {
    const r = Math.min(15, Math.round(TON.r * 15)), gg = Math.min(15, Math.round(TON.g * 15)), b = Math.min(15, Math.round(TON.b * 15));
    const key = ((q[0] * 1024 + q[1]) * 4096) + (r << 8 | gg << 4 | b);
    let c = getoent.get(key);
    if (c) return c;
    if (getoent.size > 260) getoent.clear();
    const f = Math.min(1, 128 / Math.max(q[2], q[3]));
    c = neueLeinwand(q[2] * f, q[3] * f);
    const x = c.getContext("2d");
    x.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = `rgb(${r * 17}, ${gg * 17}, ${b * 17})`;
    x.fillRect(0, 0, c.width, c.height);
    getoent.set(key, c);
    return c;
  }
  function viereck2d(q, x, y, ax, ay, bx, by) {
    if (TON.a <= 0.004) return;
    const c = zweiD, m = 1 / KAM.m;
    const ex = (x - KAM.x) * m, ey = (y - KAM.y) * m;
    c.globalAlpha = TON.a;
    c.globalCompositeOperation = TON.zu > 0.5 ? "lighter" : "source-over";
    if (WEISS.has(q)) {
      const t = getoentes(q);
      c.setTransform((ax * m) / t.width, (ay * m) / t.width, (bx * m) / t.height, (by * m) / t.height, ex, ey);
      c.drawImage(t, 0, 0);
    } else {
      c.setTransform((ax * m) / q[2], (ay * m) / q[2], (bx * m) / q[3], (by * m) / q[3], ex, ey);
      c.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]);
    }
  }
  // Der Boden im Feuerschein, einmal gemalt: Gras, Dinge, Schatten, Nebelmeer.
  let boden2d = null;
  function boden2dMalen() {
    const m = Math.min(1.5, view.s * view.pw / view.cssW);
    const c0 = neueLeinwand(welt.w * m, welt.h * m), c = c0.getContext("2d");
    const z = wuerfel(99);
    c.fillStyle = "#2a2748"; c.fillRect(0, 0, c0.width, c0.height);
    c.setTransform(m, 0, 0, m, -welt.x0 * m, -welt.y0 * m);
    for (let i = 0; i < 150; i += 1) { const x = welt.x0 + z() * welt.w, y = welt.y0 + z() * welt.h, r = 60 + z() * 150; const v = c.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, "rgba(150, 128, 178, 0.20)"); v.addColorStop(1, "rgba(150, 128, 178, 0)"); c.fillStyle = v; c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, TAU); c.fill(); }
    c.save(); c.beginPath();
    for (let i = 0; i <= 90; i += 1) { const w = (i / 90) * TAU, q = 0.97 + 0.03 * Math.sin(w * 7) + 0.02 * Math.sin(w * 17 + 2); c.lineTo(Math.cos(w) * welt.ax * q, Math.sin(w) * welt.ay * q); }
    c.closePath(); c.strokeStyle = "#1a1626"; c.lineWidth = 26; c.stroke(); c.clip();
    c.fillStyle = "#4d5432"; c.fillRect(welt.x0, welt.y0, welt.w, welt.h);
    c.lineWidth = 2;
    for (let i = 0; i < 9000; i += 1) { const x = welt.x0 + z() * welt.w, y = welt.y0 + z() * welt.h, l = Math.hypot(x, y) || 1; c.strokeStyle = z() < 0.5 ? "rgba(150, 156, 84, 0.35)" : "rgba(30, 40, 24, 0.35)"; c.beginPath(); c.moveTo(x, y); c.lineTo(x + x / l * 9, y + y / l * 9); c.stroke(); }
    c.restore();
    c.drawImage(welt.dinge, welt.x0, welt.y0, welt.w, welt.h);
    // Die Schatten: aus Rot wird durchsichtiges Dunkel.
    const s = neueLeinwand(welt.schatten.width / 2, welt.schatten.height / 2), sc = s.getContext("2d");
    sc.drawImage(welt.schatten, 0, 0, s.width, s.height);
    const d = sc.getImageData(0, 0, s.width, s.height);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i] * 0.72; d.data[i] = 10; d.data[i + 1] = 8; d.data[i + 2] = 26; }
    sc.putImageData(d, 0, 0);
    c.drawImage(s, welt.x0, welt.y0, welt.w, welt.h);
    // Das Licht: innen warm, aussen blaue Nacht.
    c.globalCompositeOperation = "multiply";
    const v = c.createRadialGradient(0, 0, 60, 0, 0, 900);
    v.addColorStop(0, "#ffe6bc"); v.addColorStop(0.25, "#f0b06c"); v.addColorStop(0.5, "#8a5a54"); v.addColorStop(0.62, "#4d4468"); v.addColorStop(1, "#3c3a66");
    c.fillStyle = v; c.fillRect(welt.x0, welt.y0, welt.w, welt.h);
    c.globalCompositeOperation = "source-over";
    c.lineWidth = 2.4;
    for (const r of K.RINGE) { c.strokeStyle = "rgba(255, 214, 150, 0.30)"; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    boden2d = c0;
  }
