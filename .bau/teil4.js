
  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // cx, cy: die Mitte des Runds (CSS-Pixel); s: CSS-Pixel je Einheit, m:
  // Bildpunkte je Einheit. Hoch und quer zeigen dasselbe Rund, nur grösser
  // oder kleiner; ringsum geht das Glas bis an den Rand des Bildes weiter.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 0.5, m: 0.5, cx: 0, cy: 0, hoch: true };
  const X = (x) => (view.cx + x * view.s) * view.dpr;
  const Y = (y) => (view.cy - y * view.s) * view.dpr;
  const weltVon = (px, py) => ({ x: (px - view.cx) / view.s, y: -(py - view.cy) / view.s });
  const RING_AUSSEN = 1.085;     // so weit reicht der Messingring (Halbmesser)

  function buildPlatz() {
    const platz = shell.el("div", "kal-platz");
    feld = shell.el("div", "kal-feld");
    const leinwand = (klasse) => {
      const c = document.createElement("canvas");
      c.className = klasse;
      c.setAttribute("aria-hidden", "true");
      return c;
    };
    // Das Glas bleibt über alle Runden dieselbe Leinwand (ein WebGL-Kontext
    // je Seite, nicht einer je Runde).
    if (!glas) glas = glasMitShader(leinwand("kal-glas")) || glasGemalt(leinwand("kal-glas"));
    rahmen = leinwand("kal-rahmen");
    canvas = leinwand("kal-canvas");
    feld.append(glas.canvas, rahmen, canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    const hoehe = cssH - frei;
    view.hoch = hoehe > cssW;
    const halb = Math.min(cssW / 2 - 3, hoehe / 2 - 6);
    view.s = Math.max(20, halb) / (K.R * RING_AUSSEN);
    view.m = view.s * dpr;
    view.cx = cssW / 2;
    // Hochkant liegt das Rund etwas über der Mitte: Darunter ist Platz für
    // den Finger.
    view.cy = frei + hoehe / 2 - (view.hoch ? Math.min(hoehe / 2 - halb - 6, (hoehe - 2 * halb) * 0.16) : 0);
    for (const c of [canvas, rahmen]) {
      if (c.width !== view.pw) c.width = view.pw;
      if (c.height !== view.ph) c.height = view.ph;
    }
    bilder.clear();
    rahmenMalen();
    vormalen();
    glas?.messen();
    promptSetzen();
  }

  // ---------------------------------------------------------------------------
  // Das Glas. Zwei Bilder werden einmal gemalt: Scherben (ein Mosaik aus
  // geschliffenem Glas) und Zierat (Perlen, Ringe, Blätter, Sterne). Darin
  // steht keine Farbe, sondern je Bildpunkt: rot, welche der fünf Farben der
  // Stufe; grün, wie hell; blau bei den Scherben die Bleifuge, beim Zierat,
  // ob dort etwas liegt. Beide sind nahtlos kachelbar.
  // ---------------------------------------------------------------------------
  const KACHEL = 1024;

  function wuerfelBild(saat) { return kern.wuerfel(saat); }

  function scherbenMalen(gr = KACHEL) {
    const c = document.createElement("canvas");
    c.width = gr; c.height = gr;
    const k = c.getContext("2d");
    const z = wuerfelBild(20261222);
    k.fillStyle = "rgb(20, 60, 0)";
    k.fillRect(0, 0, gr, gr);
    const N = 7, z0 = gr / N;
    const P = [];
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) P.push({ x: (i + 0.12 + 0.76 * z()) * z0, y: (j + 0.12 + 0.76 * z()) * z0, i, j });
    // Voronoi: jede Zelle durch Abschneiden an den Mittelsenkrechten ihrer Nachbarn.
    const zellen = [];
    for (const p of P) {
      let poly = [[p.x - 2 * z0, p.y - 2 * z0], [p.x + 2 * z0, p.y - 2 * z0], [p.x + 2 * z0, p.y + 2 * z0], [p.x - 2 * z0, p.y + 2 * z0]];
      for (let dj = -2; dj <= 2; dj += 1) for (let di = -2; di <= 2; di += 1) {
        if (!di && !dj) continue;
        const ii = p.i + di, jj = p.j + dj;
        const q = P[((jj + N) % N) * N + ((ii + N) % N)];
        const qx = q.x + (ii < 0 ? -gr : ii >= N ? gr : 0), qy = q.y + (jj < 0 ? -gr : jj >= N ? gr : 0);
        const mx = (p.x + qx) / 2, my = (p.y + qy) / 2, nx = qx - p.x, ny = qy - p.y;
        const neu = [];
        for (let a = 0; a < poly.length; a += 1) {
          const A = poly[a], B = poly[(a + 1) % poly.length];
          const da = (A[0] - mx) * nx + (A[1] - my) * ny, db = (B[0] - mx) * nx + (B[1] - my) * ny;
          if (da <= 0) neu.push(A);
          if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const f = da / (da - db); neu.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]); }
        }
        poly = neu;
        if (!poly.length) break;
      }
      zellen.push({ p, poly, farbe: Math.floor(z() * 256), hell: 90 + z() * 110, w: z() * TAU, schliff: z(), fx: 0.3 * (z() - 0.5) * z0, fy: 0.3 * (z() - 0.5) * z0 });
    }
    const weg = (poly, ox, oy) => { k.beginPath(); poly.forEach(([x, y], i) => (i ? k.lineTo(x + ox, y + oy) : k.moveTo(x + ox, y + oy))); k.closePath(); };
    const ueberall = (Z, tu) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of Z.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (const oy of [-gr, 0, gr]) for (const ox of [-gr, 0, gr]) if (x1 + ox > -12 && x0 + ox < gr + 12 && y1 + oy > -12 && y0 + oy < gr + 12) tu(ox, oy);
    };
    const g8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
    for (const Z of zellen) ueberall(Z, (ox, oy) => {
      const cx = Z.p.x + Z.fx + ox, cy = Z.p.y + Z.fy + oy;
      const dx = Math.cos(Z.w) * z0 * 0.7, dy = Math.sin(Z.w) * z0 * 0.7;
      const lg = k.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      lg.addColorStop(0, `rgb(${Z.farbe}, ${g8(Z.hell * 1.25)}, 0)`);
      lg.addColorStop(1, `rgb(${Z.farbe}, ${g8(Z.hell * 0.55)}, 0)`);
      weg(Z.poly, ox, oy);
      k.fillStyle = lg;
      k.fill();
      if (Z.schliff > 0.45) {
        // Geschliffen: Facetten von der Mitte zu den Kanten, jede anders hell.
        const n = Z.poly.length;
        for (let a = 0; a < n; a += 1) {
          const A = Z.poly[a], B = Z.poly[(a + 1) % n];
          const w = Math.atan2((A[1] + B[1]) / 2 - Z.p.y, (A[0] + B[0]) / 2 - Z.p.x);
          const h = g8(Z.hell * (0.95 + 0.6 * Math.cos(w - Z.w)));
          const t = Z.schliff > 0.75 ? 0 : 0.42;
          k.beginPath();
          k.moveTo(A[0] + ox, A[1] + oy);
          k.lineTo(B[0] + ox, B[1] + oy);
          k.lineTo(cx + (B[0] + ox - cx) * t, cy + (B[1] + oy - cy) * t);
          k.lineTo(cx + (A[0] + ox - cx) * t, cy + (A[1] + oy - cy) * t);
          k.closePath();
          k.fillStyle = `rgb(${Z.farbe}, ${h}, 0)`;
          k.fill();
        }
      } else {
        // Gegossen: Schlieren und ein paar Bläschen.
        k.save();
        weg(Z.poly, ox, oy);
        k.clip();
        const r = kern.wuerfel(Z.farbe * 77 + 5);
        for (let a = 0; a < 5; a += 1) {
          const x = Z.p.x + ox + (r() - 0.5) * z0, y = Z.p.y + oy + (r() - 0.5) * z0;
          const rg = k.createRadialGradient(x, y, 0, x, y, z0 * (0.2 + 0.35 * r()));
          const h = g8(Z.hell * (0.7 + 1.0 * r()));
          rg.addColorStop(0, `rgba(${Z.farbe}, ${h}, 0, 0.7)`);
          rg.addColorStop(1, `rgba(${Z.farbe}, ${h}, 0, 0)`);
          k.fillStyle = rg;
          k.fillRect(x - z0, y - z0, 2 * z0, 2 * z0);
        }
        k.restore();
      }
    });
    // Die Bleifugen, nur im Blau.
    k.globalCompositeOperation = "lighter";
    k.lineJoin = "round";
    for (const Z of zellen) ueberall(Z, (ox, oy) => {
      weg(Z.poly, ox, oy);
      k.strokeStyle = "rgb(0, 0, 70)"; k.lineWidth = gr * 0.011; k.stroke();
      k.strokeStyle = "rgb(0, 0, 120)"; k.lineWidth = gr * 0.0055; k.stroke();
    });
    return c;
  }

  function zieratMalen(gr = KACHEL) {
    const c = document.createElement("canvas");
    c.width = gr; c.height = gr;
    const k = c.getContext("2d");
    const z = wuerfelBild(771);
    k.fillStyle = "#000";
    k.fillRect(0, 0, gr, gr);
    const orte = [];
    for (let v = 0; v < 900 && orte.length < 46; v += 1) {
      const r = gr * (0.022 + 0.05 * z() * z() + 0.012);
      const x = z() * gr, y = z() * gr;
      let frei = true;
      for (const o of orte) {
        let dx = Math.abs(o.x - x), dy = Math.abs(o.y - y);
        dx = Math.min(dx, gr - dx); dy = Math.min(dy, gr - dy);
        if (dx * dx + dy * dy < (o.r + r) * (o.r + r) * 1.05) { frei = false; break; }
      }
      if (frei) orte.push({ x, y, r, art: Math.floor(z() * 6), farbe: Math.floor(z() * 256), w: z() * TAU });
    }
    const F = (o, h) => `rgb(${o.farbe}, ${Math.max(0, Math.min(255, Math.round(h)))}, 255)`;
    const male = (o) => {
      const r = o.r;
      k.rotate(o.w);
      if (o.art === 0) {
        // Eine Glasperle.
        const rg = k.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r);
        rg.addColorStop(0, F(o, 255)); rg.addColorStop(0.35, F(o, 190)); rg.addColorStop(0.8, F(o, 95)); rg.addColorStop(1, F(o, 215));
        k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      } else if (o.art === 1) {
        // Ein Ring mit Kern.
        k.lineWidth = r * 0.34; k.strokeStyle = F(o, 200); k.beginPath(); k.arc(0, 0, r * 0.8, 0, TAU); k.stroke();
        k.lineWidth = r * 0.1; k.strokeStyle = F(o, 255); k.beginPath(); k.arc(0, 0, r * 0.86, 0, TAU); k.stroke();
        k.fillStyle = F(o, 235); k.beginPath(); k.arc(0, 0, r * 0.28, 0, TAU); k.fill();
      } else if (o.art === 2 || o.art === 3) {
        // Ein Blatt aus zwei Bögen, mit Rippe.
        const l = r * 1.25, b = r * (o.art === 2 ? 0.55 : 0.38);
        for (const s of [1, -1]) {
          k.beginPath(); k.moveTo(-l, 0); k.quadraticCurveTo(0, s * b * 2, l, 0); k.closePath();
          k.fillStyle = F(o, s > 0 ? 225 : 120); k.fill();
        }
        k.lineWidth = r * 0.07; k.strokeStyle = F(o, 255); k.beginPath(); k.moveTo(-l, 0); k.lineTo(l, 0); k.stroke();
      } else if (o.art === 4) {
        // Ein geschliffener Stern.
        const n = 5 + (o.farbe % 4);
        for (let i = 0; i < n * 2; i += 1) {
          const a = (i * Math.PI) / n, b2 = ((i + 1) * Math.PI) / n;
          const ra = i % 2 ? r * 0.45 : r * 1.12, rb = i % 2 ? r * 1.12 : r * 0.45;
          k.beginPath(); k.moveTo(0, 0); k.lineTo(Math.cos(a) * ra, Math.sin(a) * ra); k.lineTo(Math.cos(b2) * rb, Math.sin(b2) * rb); k.closePath();
          k.fillStyle = F(o, i % 2 ? 235 : 130); k.fill();
        }
      } else {
        // Ein gedrehter Glasstab.
        const l = r * 1.3, b = r * 0.24;
        for (let i = 0; i < 9; i += 1) {
          k.beginPath(); k.moveTo(-l + (i * 2 * l) / 9, -b); k.lineTo(-l + ((i + 1) * 2 * l) / 9, -b); k.lineTo(-l + ((i + 0.4) * 2 * l) / 9, b); k.lineTo(-l + ((i - 0.6) * 2 * l) / 9, b); k.closePath();
          k.fillStyle = F(o, i % 2 ? 235 : 135); k.fill();
        }
      }
    };
    for (const o of orte) for (const oy of [-gr, 0, gr]) for (const ox of [-gr, 0, gr]) {
      const x = o.x + ox, y = o.y + oy, rr = o.r * 1.5;
      if (x < -rr || x > gr + rr || y < -rr || y > gr + rr) continue;
      k.save(); k.translate(x, y); male(o); k.restore();
    }
    return c;
  }

  const zahlen = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];

  // Wie weit die Verwandlung ist (0 … 1; 1: vorbei). Hängt an der Zeit der
  // Stufe, also sieht sie beim Zuschauen genau gleich aus.
  function wandel() {
    const S = state.S;
    if (!S || !S.alt || state.ot >= 0) return 1;
    return clamp(1 + state.ot / (K.KLACK * K.TAKT_MS), 0, 1);
  }

  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uT1, uT2;
uniform vec2 uMitte;
uniform float uRad;
uniform vec4 uAlt, uNeu;      // Zahl der Achsen, Winkel der ersten, Grösse der Scherben, Zierat
uniform vec3 uA[5];
uniform vec3 uN[5];
uniform vec4 uDreh;           // Winkel des Glases, des Zierats; ihr Versatz
uniform vec4 uLicht;          // im Rund, aussen, Atem, Rot
uniform vec4 uFront;          // wo die Verwandlung gerade ist, wie hell; Bruch: wie weit, von wo (Abstand)
uniform vec3 uPerle;          // die Perle im Sektor, und wie stark sie leuchtet
uniform vec4 uPuls;           // ein Stein: Ort im Sektor, Halbmesser, Stärke
void main() {
  vec2 p = (gl_FragCoord.xy - uMitte) / uRad;
  float r = length(p);
  float alt = step(uFront.x, r);
  vec4 A = mix(uNeu, uAlt, alt);
  float s = 3.14159265 / A.x;
  float w = mod(atan(p.y, p.x) - A.y, 2.0 * s);
  w = s - abs(w - s);
  vec2 q = r * vec2(cos(w), sin(w));
  float rund = smoothstep(1.02, 0.97, r);
  float c1 = cos(uDreh.x), s1 = sin(uDreh.x), c2 = cos(uDreh.y), s2 = sin(uDreh.y);
  vec2 u1 = vec2(c1 * q.x - s1 * q.y, s1 * q.x + c1 * q.y) * A.z + uDreh.z + alt * 0.37;
  vec2 u2 = vec2(c2 * q.x - s2 * q.y, s2 * q.x + c2 * q.y) * A.z * 1.15 + uDreh.w - alt * 0.21;
  float weich = rund * (1.0 - uFront.y) * 1.2;
  vec4 a = texture2D(uT1, u1, weich);
  vec4 b = texture2D(uT2, u2, weich);
  float da = b.b * A.w;
  float h = a.r;
  vec3 f0 = mix(uN[0], uA[0], alt), f1 = mix(uN[1], uA[1], alt), f2 = mix(uN[2], uA[2], alt), f3 = mix(uN[3], uA[3], alt), f4 = mix(uN[4], uA[4], alt);
  vec3 c = mix(mix(mix(mix(f0, f1, step(0.26, h)), f3, step(0.5, h)), f2, step(0.76, h)), f4, step(0.95, h));
  c *= 0.16 + 1.5 * a.g * a.g + 0.35 * a.g;
  float hb = b.r;
  vec3 d = mix(mix(mix(f2, f4, step(0.3, hb)), f1, step(0.55, hb)), f3, step(0.8, hb));
  c = mix(c, d * (0.25 + 1.35 * b.g), da * 0.92);
  c *= 1.0 - 0.86 * smoothstep(0.1, 0.62, a.b) * (1.0 - da * 0.9);
  // Das Licht dahinter: im Rund gedämpft, zur Mitte dunkler; aussen voll.
  float schein = 0.82 + 0.18 * sin(q.x * 5.0 + uLicht.z) * cos(q.y * 6.0 - uLicht.z * 0.7);
  float innen = uLicht.x * (0.5 + 0.62 * r * r);
  float aussen = uLicht.y * (1.25 - 0.42 * r) * smoothstep(2.9, 1.5, r);
  float hell = mix(aussen, innen, rund) * schein;
  // Die Perlen leuchten durchs Glas – im Sektor gerechnet, also alle zugleich.
  vec2 e = q - uPerle.xy;
  hell += uPerle.z * exp(-dot(e, e) * 34.0) * rund;
  float dd = length(q - uPuls.xy) - uPuls.z;
  hell += uPuls.w * exp(-dd * dd * 190.0);
  // Bricht das Glas, fällt Scherbe um Scherbe heraus, von der Perle aus.
  float los = fract(h * 61.7) * 0.55 + clamp(length(e) * 0.42, 0.0, 0.5);
  float weg = smoothstep(los, los + 0.03, uFront.z);
  hell += (1.0 - weg) * smoothstep(los - 0.12, los, uFront.z) * 1.6;
  hell *= 1.0 - 0.97 * weg;
  c *= hell;
  // Die Front der Verwandlung: ein Reif aus Licht.
  float fr = (r - uFront.x) * 8.0;
  c += (0.35 * vec3(1.0, 0.93, 0.78) + c) * uFront.y * exp(-fr * fr);
  c.r += uLicht.w * 0.35 * exp(-dot(e, e) * 9.0);
  c = c / (0.82 + 0.3 * max(c.r, max(c.g, c.b)));
  gl_FragColor = vec4(c, 1.0);
}`;

  const wbild = { x: 0, y: 0 };
  // Ein Ort im Sektor (Einheit: Halbmesser) – so, wie der Shader faltet.
  function falte(x, y, k, a) {
    const r = Math.hypot(x, y) / K.R;
    const s = Math.PI / k;
    let w = Math.atan2(y, x) - a;
    w -= 2 * s * Math.floor(w / (2 * s));
    w = s - Math.abs(w - s);
    wbild.x = r * Math.cos(w); wbild.y = r * Math.sin(w);
    return wbild;
  }

  function glasMitShader(cv) {
    if (window.__kalOhneGL) return null;
    let gl = null;
    try {
      const o = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
      gl = cv.getContext("webgl", o) || cv.getContext("experimental-webgl", o);
    } catch { gl = null; }
    if (!gl) return null;
    const u = {};
    let prog = null;
    function bauen() {
      const sh = (art, text) => {
        const x = gl.createShader(art);
        gl.shaderSource(x, text);
        gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x) || "Shader");
        return x;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }"));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog) || "Programm");
      gl.useProgram(prog);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["uT1", "uT2", "uMitte", "uRad", "uAlt", "uNeu", "uA", "uN", "uDreh", "uLicht", "uFront", "uPerle", "uPuls"]) u[n] = gl.getUniformLocation(prog, n);
      [scherbenMalen(), zieratMalen()].forEach((bildchen, i) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bildchen);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      });
      gl.uniform1i(u.uT1, 0);
      gl.uniform1i(u.uT2, 1);
    }
    try { bauen(); } catch (err) { console.warn("Kaleidoskop: ohne Shader –", err.message); return null; }
    const G = glasZustand();
    const farbA = new Float32Array(15), farbN = new Float32Array(15);
    // Die Auflösung regelt sich selbst: Wird das Bild zäh, wird zuerst das
    // Glas gröber (es ist ohnehin weich), dann malt es nur jedes zweite Bild.
    const guete = { f: 1, mittel: 1 / 60, zaeh: 0, jedes: 1, n: 0, fest: 0 };
    let verloren = false;
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); verloren = true; });
    cv.addEventListener("webglcontextrestored", () => { try { bauen(); verloren = false; api.messen(); } catch { /* bleibt dunkel */ } });
    const api = Object.assign(G, {
      canvas: cv, art: "webgl", stufe: guete,
      messen() {
        const ziel = guete.fest || Math.max(0.5, Math.min(shellApi.geraetDpr?.() || 1, view.cssW * view.cssH > 700000 ? 1.15 : 1.6) * guete.f);
        const w = Math.max(2, Math.round(view.cssW * ziel)), h = Math.max(2, Math.round(view.cssH * ziel));
        if (cv.width !== w) cv.width = w;
        if (cv.height !== h) cv.height = h;
      },
      guete(sek) {
        if (!(sek > 0) || sek > 0.2 || document.hidden || guete.fest) return;
        guete.mittel += (sek - guete.mittel) * 0.08;
        guete.zaeh = guete.mittel > 0.0215 ? guete.zaeh + sek : 0;
        if (guete.zaeh < 0.6) return;
        guete.zaeh = 0; guete.mittel = 1 / 60;
        if (guete.f > 0.36) { guete.f *= 0.72; api.messen(); } else guete.jedes = 2;
      },
      zeichnen() {
        if (verloren || !state.S) return;
        guete.n += 1;
        if (guete.jedes > 1 && guete.n % guete.jedes && G.u >= 1) return;
        const z = cv.width / view.cssW;
        const S = state.S;
        const st = S.st, al = S.alt || st;
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(u.uMitte, (view.cx + G.rx) * z, (view.cssH - view.cy + G.ry) * z);
        gl.uniform1f(u.uRad, K.R * view.s * z);
        const gn = glasVon(st.n), ga = glasVon(al.n);
        const an = kern.achse(st, state.ot / 1000), aa = kern.achse(al, S.altT / 1000);
        gl.uniform4f(u.uNeu, st.k, an, gn.gross, gn.zier);
        gl.uniform4f(u.uAlt, al.k, aa, ga.gross, ga.zier);
        gn.f.forEach((h, i) => farbN.set(zahlenVon(h), i * 3));
        ga.f.forEach((h, i) => farbA.set(zahlenVon(h), i * 3));
        gl.uniform3fv(u.uN, farbN);
        gl.uniform3fv(u.uA, farbA);
        gl.uniform4f(u.uDreh, G.w1, G.w2, G.o1, G.o2);
        gl.uniform4f(u.uLicht, G.innen, G.aussen, state.zeit * 0.9, G.rot);
        gl.uniform4f(u.uFront, G.front, G.frontHell, G.bruchU, 0);
        const p = falte(state.ox, state.oy, st.k, an);
        gl.uniform3f(u.uPerle, p.x, p.y, G.schein);
        const q = falte(G.px, G.py, st.k, an);
        gl.uniform4f(u.uPuls, q.x, q.y, G.pr, G.ps);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    });
    return api;
  }

  const zahlenMerk = new Map();
  function zahlenVon(hex) { let z = zahlenMerk.get(hex); if (!z) { z = zahlen(hex); zahlenMerk.set(hex, z); } return z; }

  // Was sich am Glas bewegt – für beide Arten gleich.
  function glasZustand() {
    const G = {
      u: 1, w1: 1.1, w2: 0.4, o1: 0.31, o2: 0.62, innen: 0.9, aussen: 1, front: 99, frontHell: 0, rot: 0, schein: 0.5,
      px: 0, py: 0, pr: 0, ps: 0, bruchU: 0, rx: 0, ry: 0, basis: 0, dreh: 0,
      setze() { G.u = 1; G.front = 99; G.frontHell = 0; G.bruchU = 0; G.rot = 0; G.ps = 0; G.basis += G.dreh; G.dreh = 0; },
      puls(x, y) { G.px = x; G.py = y; G.pr = 0; G.ps = 1.5; },
      klack() { G.basis += G.dreh; G.dreh = 0; },
      bruch(e) { G.bruchAb = state.zeit; G.bruchArt = e.grund; },
      takt(dt) {
        const S = state.S;
        const u = wandel();
        if (u >= 1 && G.u < 1) { G.basis += G.dreh; G.dreh = 0; }
        G.u = u;
        G.basis += dt * 0.045;
        // Das Rohr dreht sich mit Schwung und rastet ein (ein wenig zu weit
        // und zurück).
        if (u < 1) { const v = clamp(u / 0.72, 0, 1), c1 = 1.5, h = v - 1; G.dreh = 2.3 * (1 + (c1 + 1) * h * h * h + c1 * h * h); }
        G.w1 = G.basis + G.dreh;
        G.w2 = -G.basis * 0.7 - G.dreh * 0.8 + 0.4;
        G.o1 = 0.31 + 0.12 * Math.sin(state.zeit * 0.05 + G.basis * 0.3);
        G.o2 = 0.62 + 0.14 * Math.cos(state.zeit * 0.043 + G.basis * 0.4);
        G.front = u < 1 ? 3.1 * Math.pow(clamp((u - 0.08) / 0.62, 0, 1), 1.5) : 99;
        G.frontHell = u < 1 ? clamp(u * 12, 0, 1) * clamp((1 - u) * 5, 0, 1) : 0;
        // Wie hell das Glas im Rund ist: vor dem Start und bei der
        // Verwandlung voll, im Spiel gedämpft; geht das Licht aus, dunkler.
        const L = S ? clamp(S.licht / S.st.licht, 0, 1) : 1;
        let ziel = 0.3 * (0.35 + 0.65 * sanft(L * 2.4));
        if (state.phase === "bereit") ziel = 0.95;
        if (u < 1) ziel = 0.3 + 0.75 * sanft(u * 9) * sanft((1 - u) * 3);
        if (state.endet) ziel = state.grund === "dunkel" ? 0 : 0.42;
        G.innen += (ziel - G.innen) * Math.min(1, dt * (u < 1 ? 20 : 5));
        const az = state.endet && state.grund === "dunkel" ? 0.05 : state.phase === "bereit" || u < 1 ? 1.05 : 0.62 * (0.4 + 0.6 * sanft(L * 2.4));
        G.aussen += (az - G.aussen) * Math.min(1, dt * 4);
        const sz = state.phase === "ende" || state.endet ? 0 : 0.42;
        G.schein += (sz - G.schein) * Math.min(1, dt * 6);
        G.pr += dt * 1.5;
        G.ps = Math.max(0, G.ps - dt * 2.4);
        if (state.endet && state.grund !== "dunkel") {
          G.bruchU = clamp((state.zeit - state.endet - 0.1) / 0.95, 0, 1.1);
          G.rot = Math.max(0, 1 - (state.zeit - state.endet) * 1.4);
        }
        const a = state.ruck * state.ruck * 7;
        G.rx = a ? (Math.random() - 0.5) * a : 0; G.ry = a ? (Math.random() - 0.5) * a : 0;
      },
    };
    return G;
  }

  // Ohne WebGL: Das Muster wird je Stufe einmal gemalt (ein Sektor, dann
  // gespiegelt) und als Ganzes gedreht und überblendet – das macht der
  // Browser, nicht die Leinwand.
  function glasGemalt(cv) {
    const G = glasZustand();
    const k = cv.getContext("2d");
    let gemalt = "";
    let kachel = null;
    function kachelMalen(farben) {
      const gr = 512;
      const A = scherbenMalen(gr), B = zieratMalen(gr);
      const da = A.getContext("2d").getImageData(0, 0, gr, gr), db = B.getContext("2d").getImageData(0, 0, gr, gr).data;
      const F = farben.f.map((h) => zahlen(h)), d = da.data;
      for (let i = 0; i < d.length; i += 4) {
        const h = d[i] / 255, l = d[i + 1] / 255;
        const c = h < 0.26 ? F[0] : h < 0.5 ? F[1] : h < 0.76 ? F[3] : h < 0.95 ? F[2] : F[4];
        const hb = db[i] / 255, m = (db[i + 2] / 255) * farben.zier * 0.92;
        const e = hb < 0.3 ? F[2] : hb < 0.55 ? F[4] : hb < 0.8 ? F[1] : F[3];
        const fuge = 1 - 0.86 * clamp((d[i + 2] / 255 - 0.1) / 0.5, 0, 1) * (1 - m);
        const v = (0.16 + 1.5 * l * l + 0.35 * l), w = 0.25 + 1.35 * (db[i + 1] / 255);
        for (let j = 0; j < 3; j += 1) { const y = (c[j] * v * (1 - m) + e[j] * w * m) * fuge * 0.8; d[i + j] = Math.min(255, y * 255); }
        d[i + 3] = 255;
      }
      const c2 = document.createElement("canvas");
      c2.width = gr; c2.height = gr;
      c2.getContext("2d").putImageData(da, 0, 0);
      return c2;
    }
    function malen() {
      const st = state.S.st;
      const key = `${st.n}:${view.cssW}x${view.cssH}`;
      if (key === gemalt) return;
      gemalt = key;
      const farben = glasVon(st.n);
      kachel = kachelMalen(farben);
      const rad = 2.3 * K.R * view.s;
      const d = Math.min(900, Math.round(rad * 2));
      cv.width = d; cv.height = d;
      cv.style.width = `${rad * 2}px`; cv.style.height = `${rad * 2}px`;
      cv.style.left = `${view.cx - rad}px`; cv.style.top = `${view.cy - rad}px`;
      const s = Math.PI / st.k;
      const muster = k.createPattern(kachel, "repeat");
      for (let i = 0; i < 2 * st.k; i += 1) {
        k.save();
        k.translate(d / 2, d / 2);
        k.rotate(-(i % 2 ? i + 1 : i) * s);
        if (i % 2) k.scale(1, -1);
        k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, d, -s - 0.004, 0.004); k.closePath();
        k.clip();
        k.rotate(1.1);
        k.scale((d / 512) * 0.34 / farben.gross, (d / 512) * 0.34 / farben.gross);
        k.translate(-160, -160);
        k.fillStyle = muster;
        k.fillRect(-2600, -2600, 5200, 5200);
        k.restore();
      }
      // Im Rund gedämpft.
      const rg = k.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
      const e = 1 / 2.3;
      rg.addColorStop(0, "rgba(4, 4, 14, 0.82)"); rg.addColorStop(e * 0.8, "rgba(4, 4, 14, 0.66)"); rg.addColorStop(e, "rgba(4, 4, 14, 0.5)");
      rg.addColorStop(e * 1.02, "rgba(4, 4, 14, 0.05)"); rg.addColorStop(1, "rgba(4, 4, 14, 0.7)");
      k.fillStyle = rg;
      k.fillRect(0, 0, d, d);
    }
    return Object.assign(G, {
      canvas: cv, art: "gemalt",
      messen() { gemalt = ""; },
      guete() {},
      zeichnen() {
        if (!state.S) return;
        malen();
        const w = kern.achse(state.S.st, state.ot / 1000);
        const u = G.u;
        cv.style.transform = `rotate(${(-w - (1 - sanft(u)) * 1.2).toFixed(4)}rad) scale(${(1 + 0.25 * (1 - sanft(u))).toFixed(3)})`;
        cv.style.opacity = (state.endet ? clamp(1 - G.bruchU, 0.04, 1) : clamp(0.45 + G.innen * 0.9, 0.2, 1) * sanft(u * 2)).toFixed(3);
      },
    });
  }
