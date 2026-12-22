  // ---------------------------------------------------------------------------
  // Das Bild: ein Puppenhaus in echtem 3D (WebGL 2)
  // ---------------------------------------------------------------------------
  // Eine einzige Sorte Ecken für alles: Ort, Normale (dazu: leuchtet selbst),
  // Farbe (dazu: Deckung), Lage im Muster, und vier kleine Zahlen: welches
  // Muster, wie sehr es flattert (Vorhänge), wie sehr es wiegt (Leute), wie
  // sehr es glänzt. Jedes Stockwerk ist ein einziges Netz, das einmal gebaut
  // und dann nur noch gezeichnet wird – ein Aufruf je Stockwerk.
  const M = { putz: 0, ziegel: 1, holz: 2, schindel: 3, streifen: 4, damast: 5, punkte: 6, fliesen: 7, parkett: 8, quader: 9, leute: 10, dinge: 14, zeichen: 15, funken: 16, laub: 17, stadt: 18, wolke: 19, pflaster: 20, schild: 21, sterne: 22, tiere: 23 };
  const MUSTER_N = 24, MUSTER_PX = 512;

  // --- Rechnen mit 4×4-Tafeln (spaltenweise, wie WebGL sie will) ---
  const eins = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function mal(o, a, b) {
    for (let c = 0; c < 4; c += 1) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      for (let r = 0; r < 4; r += 1) o[c * 4 + r] = a[r] * b0 + a[r + 4] * b1 + a[r + 8] * b2 + a[r + 12] * b3;
    }
    return o;
  }
  // Ort, dann gedreht um z (und y, x), dann vergrössert.
  function lage(o, x, y, z, rz = 0, s = 1, ry = 0, rx = 0) {
    const cz = Math.cos(rz), sz = Math.sin(rz), cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    o[0] = s * cz * cy; o[1] = s * sz * cy; o[2] = -s * sy; o[3] = 0;
    o[4] = s * (cz * sy * sx - sz * cx); o[5] = s * (sz * sy * sx + cz * cx); o[6] = s * cy * sx; o[7] = 0;
    o[8] = s * (cz * sy * cx + sz * sx); o[9] = s * (sz * sy * cx - cz * sx); o[10] = s * cy * cx; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
    return o;
  }

  const hexe = new Map();
  function farbe(h) {
    if (typeof h !== "string") return h;
    let c = hexe.get(h);
    if (!c) { c = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; hexe.set(h, c); }
    return c;
  }
  const misch = (a, b, t) => { const p = farbe(a), q = farbe(b); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };
  const dunkler = (a, f) => { const p = farbe(a); return [p[0] * f, p[1] * f, p[2] * f]; };

  // --- Der Baukasten: sammelt Ecken und Dreiecke ---
  const ECKE = 28;
  function netzNeu(cap = 6000) {
    let buf = new ArrayBuffer(cap * ECKE);
    let f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), i16 = new Int16Array(buf);
    const idx = [], glas = [];
    const N = {
      n: 0, idx, glas,
      c: [1, 1, 1], a: 1, e: 0, m: 0, fl: 0, wi: 0, gl: 0, uv: 1, t: null, durch: false,
      // Wie das Nächste aussieht: Farbe, Muster, leuchtet, glänzt.
      stil(c, m = 0, e = 0, gl = 0, uv = 1) { N.c = farbe(c); N.m = m; N.e = e; N.gl = gl; N.uv = uv; N.a = 1; N.fl = 0; N.wi = 0; N.durch = false; return N; },
      ecke(x, y, z, nx, ny, nz, u, v, h = 1, fl = N.fl) {
        if (N.n >= cap) {
          cap *= 2;
          const b2 = new ArrayBuffer(cap * ECKE);
          new Uint8Array(b2).set(u8);
          buf = b2; f = new Float32Array(buf); i8 = new Int8Array(buf); u8 = new Uint8Array(buf); i16 = new Int16Array(buf);
        }
        const T = N.t;
        if (T) {
          const X = T[0] * x + T[4] * y + T[8] * z + T[12], Y = T[1] * x + T[5] * y + T[9] * z + T[13], Zz = T[2] * x + T[6] * y + T[10] * z + T[14];
          const q = 1 / (Math.hypot(T[0], T[1], T[2]) || 1);
          const a = (T[0] * nx + T[4] * ny + T[8] * nz) * q, b = (T[1] * nx + T[5] * ny + T[9] * nz) * q, c = (T[2] * nx + T[6] * ny + T[10] * nz) * q;
          x = X; y = Y; z = Zz; nx = a; ny = b; nz = c;
        }
        const i = N.n, o = i * 7, k = i * ECKE;
        f[o] = x; f[o + 1] = y; f[o + 2] = z;
        i8[k + 12] = nx * 127; i8[k + 13] = ny * 127; i8[k + 14] = nz * 127; i8[k + 15] = N.e * 127;
        u8[k + 16] = Math.min(255, N.c[0] * h * 255); u8[k + 17] = Math.min(255, N.c[1] * h * 255); u8[k + 18] = Math.min(255, N.c[2] * h * 255); u8[k + 19] = N.a * 255;
        i16[i * 14 + 10] = u * 1024; i16[i * 14 + 11] = v * 1024;
        u8[k + 24] = N.m; u8[k + 25] = fl * 255; u8[k + 26] = N.wi * 255; u8[k + 27] = N.gl * 255;
        N.n += 1;
        return i;
      },
      drei(a, b, c) { (N.durch ? glas : idx).push(a, b, c); },
      // Vier Ecken (gegen den Uhrzeiger, von vorn gesehen): a unten links, b
      // unten rechts, c oben rechts, d oben links. h: Helligkeit je Ecke.
      vier(a, b, c, d, u0 = 0, v0 = 0, u1 = 1, v1 = 1, h = null) {
        let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]);
        let ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
        let nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const p = N.ecke(a[0], a[1], a[2], nx, ny, nz, u0, v0, h ? h[0] : 1);
        N.ecke(b[0], b[1], b[2], nx, ny, nz, u1, v0, h ? h[1] : 1);
        N.ecke(c[0], c[1], c[2], nx, ny, nz, u1, v1, h ? h[2] : 1);
        N.ecke(d[0], d[1], d[2], nx, ny, nz, u0, v1, h ? h[3] : 1);
        N.drei(p, p + 1, p + 2); N.drei(p, p + 2, p + 3);
        return N;
      },
      // Eine Fläche nach vorn (z), mit dem Muster im Massstab der Welt.
      wand(x0, y0, x1, y1, z, h = null) {
        if (x1 <= x0 || y1 <= y0) return N;
        const s = 1 / N.uv;
        return N.vier([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], x0 * s, y0 * s, x1 * s, y1 * s, h);
      },
      // Ein Kasten; ohne: Seiten, die niemand sieht (v h l r o u).
      kasten(x0, y0, z0, x1, y1, z1, ohne = "h", h0 = 1, h1 = 1) {
        const s = 1 / N.uv;
        const H = [h0, h0, h1, h1];
        if (!ohne.includes("v")) N.vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], x0 * s, y0 * s, x1 * s, y1 * s, H);
        if (!ohne.includes("h")) N.vier([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], x0 * s, y0 * s, x1 * s, y1 * s, H);
        if (!ohne.includes("l")) N.vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], z0 * s, y0 * s, z1 * s, y1 * s, H);
        if (!ohne.includes("r")) N.vier([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], z0 * s, y0 * s, z1 * s, y1 * s, H);
        if (!ohne.includes("o")) N.vier([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], x0 * s, z0 * s, x1 * s, z1 * s, [h1, h1, h1, h1]);
        if (!ohne.includes("u")) N.vier([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], x0 * s, z0 * s, x1 * s, z1 * s, [h0, h0, h0, h0]);
        return N;
      },
      // Gedrechselt um die Achse y: prof = [[r, y], …] von unten nach oben;
      // von … bis in Umdrehungen (0 zeigt nach vorn).
      dreh(cx, cy, cz, prof, n = 12, von = 0, bis = 1) {
        const p0 = N.n;
        for (let i = 0; i <= n; i += 1) {
          const w = (von + ((bis - von) * i) / n) * TAU;
          const s = Math.sin(w), c = Math.cos(w);
          for (let j = 0; j < prof.length; j += 1) {
            const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)];
            const dy = b[1] - a[1], dr = b[0] - a[0], l = Math.hypot(dy, dr) || 1;
            N.ecke(cx + s * prof[j][0], cy + prof[j][1], cz + c * prof[j][0], (s * dy) / l, -dr / l, (c * dy) / l, (i / n) * 2, prof[j][1] / N.uv, prof[j][2] ?? 1);
          }
        }
        const m = prof.length;
        for (let i = 0; i < n; i += 1) for (let j = 0; j < m - 1; j += 1) { const a = p0 + i * m + j, b = a + m; N.drei(a, b, b + 1); N.drei(a, b + 1, a + 1); }
        return N;
      },
      kugel(cx, cy, cz, r, n = 10, sy = 1) {
        const p = [];
        const m = Math.max(4, Math.round(n * 0.6));
        for (let j = 0; j <= m; j += 1) { const w = (j / m) * Math.PI; p.push([Math.max(1e-4, Math.sin(w) * r), -Math.cos(w) * r * sy]); }
        return N.dreh(cx, cy, cz, p, n);
      },
      // Eine runde Scheibe nach vorn (z), Muster von (u0, v0) bis (u1, v1).
      scheibe(cx, cy, z, r, n = 20, u0 = 0, v0 = 0, u1 = 1, v1 = 1, h = 1, hr = h) {
        const m = N.ecke(cx, cy, z, 0, 0, 1, (u0 + u1) / 2, (v0 + v1) / 2, h);
        for (let i = 0; i <= n; i += 1) {
          const w = (i / n) * TAU, c = Math.cos(w), s = Math.sin(w);
          N.ecke(cx + c * r, cy + s * r, z, 0, 0, 1, (u0 + u1) / 2 + (c * (u1 - u0)) / 2, (v0 + v1) / 2 + (s * (v1 - v0)) / 2, hr);
          if (i) N.drei(m, m + i, m + i + 1);
        }
        return N;
      },
      // Eine Platte mit krummem Umriss (von oben gesehen, [[x, z], …] gegen den
      // Uhrzeiger), von y0 bis y1; die Mitte (mx, mz) sieht jede Ecke.
      platte(um, y0, y1, mx, mz, unten = true) {
        const n = um.length;
        for (let i = 0; i < n; i += 1) {
          const a = um[i], b = um[(i + 1) % n];
          N.vier([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
        }
        for (const [y, o] of unten ? [[y1, 1], [y0, -1]] : [[y1, 1]]) {
          const m = N.ecke(mx, y, mz, 0, o, 0, 0.5, 0.5);
          for (let i = 0; i <= n; i += 1) { const a = um[i % n]; N.ecke(a[0], y, a[1], 0, o, 0, a[0] / N.uv, a[1] / N.uv); if (i) { if (o > 0) N.drei(m, m + i, m + i + 1); else N.drei(m, m + i + 1, m + i); } }
        }
        return N;
      },
      daten: () => new Uint8Array(buf, 0, N.n * ECKE),
    };
    return N;
  }

  // --- Die Schattierer ---
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_nor; layout(location=2) in vec4 a_col; layout(location=3) in vec2 a_uv; layout(location=4) in vec4 a_ext;
  uniform mat4 u_vp, u_mod; uniform float u_zeit, u_wind;
  out vec3 v_pos, v_nor; out vec4 v_col; out vec2 v_uv; out vec2 v_le; flat out float v_m;
  void main() {
    vec3 p = a_pos;
    float f = a_ext.y / 255.0;
    if (f > 0.0) {
      float w = p.x * 4.0 + p.y * 3.1 - u_zeit * 5.5;
      p.z += f * (0.18 * sin(w) + 0.1 * sin(w * 1.9 + 1.0));
      p.x += f * (0.1 * sin(w * 0.8 + 2.0) + 0.5 * u_wind);
      p.y += f * 0.07 * sin(w * 1.3);
    }
    float g = a_ext.z / 255.0;
    float gz = a_ext.w / 255.0;
    if (g > 0.0) { p.x += g * 0.09 * sin(u_zeit * 5.0 + gz * 40.0); p.y += g * 0.1 * abs(sin(u_zeit * 5.0 + gz * 23.0)); gz = 0.0; }
    vec4 q = u_mod * vec4(p, 1.0);
    v_pos = q.xyz; v_nor = mat3(u_mod) * a_nor.xyz; v_col = a_col; v_uv = a_uv / 1024.0; v_le = vec2(a_nor.w, gz); v_m = a_ext.x;
    gl_Position = u_vp * q;
  }`;
  const FS = `#version 300 es
  precision highp float; precision mediump sampler2DArray;
  in vec3 v_pos, v_nor; in vec4 v_col; in vec2 v_uv; in vec2 v_le; flat in float v_m;
  uniform sampler2DArray u_bild; uniform vec3 u_auge, u_sonne, u_sonneF, u_oben, u_unten, u_lampe, u_lampeF, u_dunst, u_glut; uniform float u_dunstK, u_blitz; uniform vec4 u_ton;
  out vec4 o;
  void main() {
    vec4 t = texture(u_bild, vec3(v_uv, v_m));
    //AUS
    vec3 b = v_col.rgb * t.rgb; b *= b;
    vec3 n = normalize(v_nor);
    vec3 l = u_lampe - v_pos; float d2 = dot(l, l);
    vec3 licht = mix(u_unten, u_oben, n.y * 0.5 + 0.5) + u_sonneF * max(dot(n, u_sonne), 0.0) + vec3(0.8, 0.9, 1.2) * u_blitz * (0.6 + 0.4 * n.z);
    licht += u_lampeF * (max(dot(n, l) * inversesqrt(d2) * 0.75 + 0.25, 0.0) / (1.0 + d2 * 0.2));
    vec3 c = b * mix(licht, u_glut, v_le.x);
    if (v_le.y > 0.0) {
      vec3 s = normalize(u_auge - v_pos), r = reflect(-s, n);
      float fr = 0.25 + 0.75 * pow(1.0 - max(dot(n, s), 0.0), 3.0);
      vec3 h = mix(u_unten, u_oben * 1.6 + u_sonneF * 0.15, smoothstep(-0.3, 0.5, r.y));
      c += v_le.y * (h * fr * 0.55 + u_sonneF * pow(max(dot(r, u_sonne), 0.0), 22.0) * 1.4 + u_lampeF * pow(max(dot(r, normalize(l)), 0.0), 18.0) * 0.5);
    }
    c = mix(c, u_dunst, clamp(-v_pos.z * u_dunstK, 0.0, 0.92));
    c = mix(c, u_ton.rgb, u_ton.a);
    c = c * (2.3 * c + 0.05) / (c * (2.2 * c + 0.62) + 0.16);
    o = vec4(sqrt(max(c, 0.0)) * v_col.a, v_col.a);
  }`;
  // Dasselbe mit Löchern (Papierfiguren, Vorhänge, Laub) und durchsichtig.
  const FS_D = FS.replace("//AUS", "if (t.a < 0.4) discard;");
  // Und mit weichen Rändern (Wolken).
  const FS_W = FS.replace("//AUS", "if (t.a < 0.02) discard;").replace("* v_col.a, v_col.a);", "* v_col.a * t.a, v_col.a * t.a);");
  // Der Schatten auf der Fassade: dieselben Netze, flachgedrückt.
  const VS_S = `#version 300 es
  precision highp float; layout(location=0) in vec3 a_pos; uniform mat4 u_vp, u_mod; uniform vec3 u_l;
  void main() { vec4 q = u_mod * vec4(a_pos, 1.0); q.xyz -= u_l * ((q.z - 0.04) / u_l.z); gl_Position = u_vp * q; }`;
  const FS_S = `#version 300 es
  precision mediump float; uniform vec4 u_f; out vec4 o; void main() { o = u_f; }`;
  // Funken, Schilder, Lichthöfe: fertige Farben, addiert (a_nor.w = 1) oder darübergelegt.
  const VS_F = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_nor; layout(location=2) in vec4 a_col; layout(location=3) in vec2 a_uv; layout(location=4) in vec4 a_ext;
  uniform mat4 u_vp; out vec4 v_col; out vec2 v_uv; out float v_add; flat out float v_m;
  void main() { v_col = a_col; v_uv = a_uv / 1024.0; v_add = a_nor.w; v_m = a_ext.x; gl_Position = u_vp * vec4(a_pos, 1.0); }`;
  const FS_F = `#version 300 es
  precision mediump float; precision mediump sampler2DArray; in vec4 v_col; in vec2 v_uv; in float v_add; flat in float v_m; uniform sampler2DArray u_bild; out vec4 o;
  void main() { vec4 t = texture(u_bild, vec3(v_uv, v_m)); float a = t.a * v_col.a; o = vec4(t.rgb * v_col.rgb * a, a * (1.0 - v_add)); }`;
  // Der Himmel: Verlauf, Gestirn mit Hof, Sterne, Wolkenbänder, Polarlicht.
  const VS_H = `#version 300 es
  precision highp float; const vec2 P[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.)); out vec2 v_p; void main() { v_p = P[gl_VertexID]; gl_Position = vec4(v_p, 0.99999, 1.0); }`;
  const FS_H = `#version 300 es
  precision highp float; in vec2 v_p; uniform vec3 u_h0, u_h1, u_h2, u_gF; uniform vec4 u_g; uniform vec3 u_was; uniform vec2 u_ort; uniform float u_zeit, u_blitz, u_seite; out vec4 o;
  float z(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float r(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(z(i), z(i + vec2(1, 0)), f.x), mix(z(i + vec2(0, 1)), z(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    float y = v_p.y * 0.5 + 0.5;
    vec3 c = y < 0.45 ? mix(u_h2, u_h1, smoothstep(0.0, 0.45, y)) : mix(u_h1, u_h0, smoothstep(0.45, 1.0, y));
    vec2 p = vec2(v_p.x * u_seite, v_p.y);
    vec2 d = p - u_g.xy; float l = length(d);
    c += u_gF * (smoothstep(u_g.z, u_g.z * 0.94, l) * u_g.w + 0.35 * exp(-l * 2.6) + 0.18 * exp(-l * 9.0));
    if (u_was.x > 0.01) {
      vec2 q = (p * 13.0 + vec2(0.0, u_ort.y * 0.16)); vec2 i = floor(q); float s = z(i);
      if (s > 0.8) { vec2 m = fract(q) - 0.2 - 0.6 * vec2(fract(s * 91.7), fract(s * 47.3)); c += u_was.x * smoothstep(0.07, 0.0, length(m)) * (0.6 + 0.4 * sin(u_zeit * (1.0 + s * 3.0) + s * 40.0)) * smoothstep(0.2, 0.7, y) * vec3(0.9, 0.95, 1.1); }
    }
    if (u_was.y > 0.01) {
      float w = r(vec2(p.x * 1.3 + u_zeit * 0.05, (v_p.y + u_ort.y * 0.02) * 3.2)) * 0.65 + r(vec2(p.x * 3.1 - u_zeit * 0.03, (v_p.y + u_ort.y * 0.02) * 7.0)) * 0.35;
      c = mix(c, mix(u_h2, vec3(1.0), 0.12) + vec3(0.5, 0.6, 0.9) * u_blitz * w, smoothstep(0.45, 0.8, w) * u_was.y);
    }
    if (u_was.z > 0.01) {
      float a = 0.0; float k = p.x * 1.6 + sin(p.x * 2.1 + u_zeit * 0.25) * 0.5;
      float b = 0.35 + 0.22 * sin(k + u_zeit * 0.18); a += exp(-max(0.0, v_p.y - b) * 2.4) * smoothstep(b - 0.05, b + 0.03, v_p.y) * (0.55 + 0.45 * r(vec2(k * 9.0, u_zeit * 0.5)));
      float e = -0.15 + 0.2 * sin(k * 0.8 + 2.0 - u_zeit * 0.14); a += 0.6 * exp(-max(0.0, v_p.y - e) * 3.0) * smoothstep(e - 0.05, e + 0.03, v_p.y) * (0.5 + 0.5 * r(vec2(k * 7.0 + 5.0, u_zeit * 0.4)));
      c += u_was.z * a * mix(vec3(0.05, 0.75, 0.45), vec3(0.45, 0.15, 0.75), clamp(v_p.y * 0.7 + 0.1, 0.0, 1.0));
    }
    c += vec3(0.35, 0.4, 0.55) * u_blitz * 0.5;
    c = c * (2.3 * c + 0.05) / (c * (2.2 * c + 0.62) + 0.16);
    o = vec4(sqrt(max(c, 0.0)), 1.0);
  }`;

  const bild = { ok: false, verloren: false, prog: {}, netz: {}, stock: new Map(), tex: null, funkenVbo: null };
  function programm(vs, fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, q.replace(/^\s+/gm, "")); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Klavierzügler, Schattierer: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Klavierzügler, Programm: ${gl.getProgramInfoLog(p)}`);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function eckenLesen() {
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ECKE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, ECKE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ECKE, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.SHORT, false, ECKE, 20);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, ECKE, 24);
  }
  function hoch(N) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, N.daten(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    const gross = N.n > 65535;
    const l = new (gross ? Uint32Array : Uint16Array)(N.idx.length + N.glas.length);
    l.set(N.idx); l.set(N.glas, N.idx.length);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    eckenLesen();
    gl.bindVertexArray(null);
    return { vao, vbo, ibo, n: N.idx.length, g: N.glas.length, typ: gross ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, breit: gross ? 4 : 2 };
  }
  function weg(B) { gl.deleteVertexArray(B.vao); gl.deleteBuffer(B.vbo); gl.deleteBuffer(B.ibo); }
