  // ---------------------------------------------------------------------------
  // Die Stimmungen: mit jedem Tor eine andere Welt
  // ---------------------------------------------------------------------------
  // Farben als sRGB-Zahlen; sonne: wo sie steht (die Schatten fallen von ihr
  // weg), bild: wo ihre Scheibe über dem Kamm steht (Anteile des Himmels).
  const STIMMUNG = [
    { name: "Goldene Stunde", oben: "#22378c", mitte: "#a566b4", horizont: "#ffae6e", sonne: [-0.42, 0.62, 0.66], sonnenfarbe: "#ffc27c", kraft: 2.1, himmelslicht: "#8a95d8", licht: 0.62, wolke: "#ffd3ae", tief: "#6a5cb0", dunst: "#e39a94", bild: [-0.34, 0.17], scheibe: 0.075, sterne: 0, aurora: 0, regen: 0, strahlen: 0.8 },
    { name: "Gewitter", oben: "#0b111b", mitte: "#212e40", horizont: "#5c7288", sonne: [0.35, 0.86, 0.38], sonnenfarbe: "#9fc0e6", kraft: 1.0, himmelslicht: "#6f8cab", licht: 0.6, wolke: "#74879c", tief: "#141c29", dunst: "#3d4f63", bild: [0.4, 0.3], scheibe: 0, sterne: 0, aurora: 0, regen: 1, strahlen: 0 },
    { name: "Nordlicht", oben: "#040718", mitte: "#0c2147", horizont: "#1c6a72", sonne: [0.44, 0.7, 0.56], sonnenfarbe: "#a9ecff", kraft: 1.15, himmelslicht: "#3f78a4", licht: 0.6, wolke: "#4c93a5", tief: "#0d1a3a", dunst: "#1b4c62", bild: [0.36, 0.34], scheibe: 0.055, sterne: 1, aurora: 1, regen: 0, strahlen: 0 },
    { name: "Feuermorgen", oben: "#1f1550", mitte: "#a02a66", horizont: "#ff7a3c", sonne: [0.3, 0.46, 0.84], sonnenfarbe: "#ff8a4e", kraft: 2.2, himmelslicht: "#8a5fae", licht: 0.6, wolke: "#ff9d74", tief: "#4a2358", dunst: "#c65a5c", bild: [0.18, 0.07], scheibe: 0.12, sterne: 0.25, aurora: 0, regen: 0, strahlen: 1 },
    { name: "Olymp", oben: "#0b46b4", mitte: "#3f93e2", horizont: "#bfe0ee", sonne: [-0.4, 0.74, 0.5], sonnenfarbe: "#ffe6b4", kraft: 1.75, himmelslicht: "#8db4ee", licht: 0.6, wolke: "#f4f8ff", tief: "#4f82c8", dunst: "#a9cdea", bild: [-0.3, 0.42], scheibe: 0.06, sterne: 0, aurora: 0, regen: 0, strahlen: 0.5 },
    { name: "Finsternis", oben: "#050308", mitte: "#2b0a1e", horizont: "#7c1a2a", sonne: [0.1, 0.72, 0.68], sonnenfarbe: "#ffa48e", kraft: 1.15, himmelslicht: "#6f5a90", licht: 0.6, wolke: "#8a3a48", tief: "#16060f", dunst: "#43172a", bild: [0.0, 0.26], scheibe: -0.1, sterne: 1, aurora: 0, regen: 0, strahlen: 0.6 },
  ];
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const FARBEN = ["oben", "mitte", "horizont", "sonnenfarbe", "himmelslicht", "wolke", "tief", "dunst"];
  const ZAHLEN = ["kraft", "licht", "scheibe", "sterne", "aurora", "regen", "strahlen"];
  for (const s of STIMMUNG) { for (const f of FARBEN) s[f] = lin(s[f]); s.sonne = norm3(s.sonne); }
  // Die Stimmung von jetzt: gemischt aus zweien, ohne neue Listen je Bild.
  const jetzt = { sonne: [0, 1, 0], bild: [0, 0] };
  for (const f of FARBEN) jetzt[f] = [0, 0, 0];
  function mischeStimmung(a, b, k) {
    const A = STIMMUNG[a], B = STIMMUNG[b];
    for (const f of FARBEN) for (let i = 0; i < 3; i += 1) jetzt[f][i] = A[f][i] + (B[f][i] - A[f][i]) * k;
    for (const z of ZAHLEN) jetzt[z] = A[z] + (B[z] - A[z]) * k;
    let l = 0;
    for (let i = 0; i < 3; i += 1) { jetzt.sonne[i] = A.sonne[i] + (B.sonne[i] - A.sonne[i]) * k; l += jetzt.sonne[i] ** 2; }
    l = Math.sqrt(l);
    for (let i = 0; i < 3; i += 1) jetzt.sonne[i] /= l;
    jetzt.bild[0] = A.bild[0] + (B.bild[0] - A.bild[0]) * k;
    jetzt.bild[1] = A.bild[1] + (B.bild[1] - A.bild[1]) * k;
  }

  // ---------------------------------------------------------------------------
  // Die Schattierer (WebGL 2)
  // ---------------------------------------------------------------------------
  const KOPF = `#version 300 es
    precision highp float;
    precision highp int;
  `;
  // Die Kamera: ein Punkt der Welt (z ist die Reihe, von kam.z0 aus) im Bild.
  // Weit vorne wölbt sich das Brett hinab – über den Kamm.
  const LAGE = `
    uniform vec4 uKam;    // x, y, z der Kamera; ab hier (z) wölbt es sich
    uniform vec4 uBlick;  // sin, cos der Neigung; Massstab x, y
    uniform vec4 uLage;   // Verschiebung im Bild x, y; Wölbung; Zeit
    vec4 bild(vec3 w) {
      float b = max(0.0, w.z - uKam.w);
      w.y -= uLage.z * b * b;
      vec3 p = w - uKam.xyz;
      float d = p.z * uBlick.y - p.y * uBlick.x;
      float u = p.z * uBlick.x + p.y * uBlick.y;
      return vec4(p.x * uBlick.z + uLage.x * d, u * uBlick.w + uLage.y * d, d * 1.02 - 2.0, d);
    }
  `;
  const FARBE = `
    uniform vec3 uSonne; uniform vec3 uSonnenfarbe; uniform vec3 uOben; uniform vec3 uMitte; uniform vec3 uHorizont;
    uniform vec3 uHimmelslicht; uniform vec3 uWolke; uniform vec3 uTief; uniform vec3 uDunst;
    vec3 ton(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }
    // Was sich in Poliertem spiegelt: Himmel, Horizont, Wolken und die Sonne.
    vec3 umwelt(vec3 r) {
      vec3 c = mix(uHorizont, uMitte, smoothstep(0.02, 0.45, r.y));
      c = mix(c, uOben, smoothstep(0.35, 1.0, r.y));
      c = mix(c, uWolke * 0.55 + uTief * 0.2, smoothstep(0.05, -0.35, r.y));
      float s = max(dot(r, uSonne), 0.0);
      return c + uSonnenfarbe * (pow(s, 24.0) * 0.2 + pow(s, 160.0) * 2.0);
    }
    vec3 dunst(vec3 c, float weit, float y) {
      float f = 1.0 - exp(-max(0.0, weit - 24.0) * 0.05);
      c = mix(c, uDunst, clamp(f, 0.0, 0.7));
      return mix(c, mix(uTief, uWolke, 0.6), smoothstep(-2.2, -8.5, y));
    }
  `;

  const BRETT_VS = `${KOPF}${LAGE}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
    layout(location=2) in vec2 aFeld;       // Spalte, Platz der Reihe
    uniform sampler2D uFelder;              // je Feld: bedroht, Ziel, Figur, da
    uniform vec4 uReihe[34];                // Sturz (s), Aufbau (0…1), Beben, Reihe mod 64
    uniform float uR0;                      // die Reihe des ersten Platzes
    uniform vec4 uTritt[2];                 // Spalte, Reihe, wie tief
    out vec3 vW; out vec2 vL; out vec3 vN; flat out vec4 vF; flat out vec4 vI; flat out vec2 vR; out float vTop; out float vWeit;
    float zz(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 dreh(vec3 p, vec3 a, float w) { float c = cos(w), s = sin(w); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
    void main() {
      int i = int(aFeld.y);
      vec4 R = uReihe[i];
      vec4 F = texelFetch(uFelder, ivec2(int(aFeld.x), i), 0);
      vec2 id = vec2(aFeld.x, R.w);
      float h = zz(id), h2 = zz(id + 7.3);
      vec3 p = aP, n = aN;
      vec3 ort = vec3(aFeld.x - 3.0, 0.0, uR0 + aFeld.y);
      // Aufbau: Die Platten steigen aus den Wolken.
      float k = clamp(R.y * 1.45 - h * 0.45, 0.0, 1.0);
      if (k < 1.0) { float e = 1.0 - pow(1.0 - k, 3.0); vec3 a = normalize(vec3(h - 0.5, 0.2, h2 - 0.5)); float w = (1.0 - e) * (h2 - 0.5) * 2.4; p = dreh(p, a, w); n = dreh(n, a, w); ort.y -= (1.0 - e) * 9.0 - sin(e * 3.14159) * 0.12; }
      // Beben, kurz bevor die Reihe bricht.
      if (R.z > 0.0 && R.x < 0.0) { ort.y += sin(uLage.w * 46.0 + h * 40.0) * 0.016 * R.z - 0.035 * R.z * h; float w = sin(uLage.w * 39.0 + h2 * 30.0) * 0.02 * R.z; p = dreh(p, vec3(0.0, 0.0, 1.0), w); }
      // Der Sturz: jede Platte für sich, erst kippt sie, dann fällt sie.
      float t = R.x - h * 0.2;
      if (R.x >= 0.0 && t > 0.0) {
        vec3 a = normalize(vec3(0.9, (h - 0.5) * 0.5, (h2 - 0.5) * 1.6));
        float w = -t * t * (1.9 + 2.6 * h2) - t * 0.4;
        p = dreh(p, a, w); n = dreh(n, a, w);
        ort += vec3((h - 0.5) * 1.3 * t, -6.2 * t * t, -0.5 * t * h2);
      }
      for (int j = 0; j < 2; j += 1) if (uTritt[j].z != 0.0) { vec2 d = ort.xz - uTritt[j].xy; float m = max(abs(d.x), abs(d.y)); ort.y -= uTritt[j].z * (m < 0.5 ? 1.0 : m < 1.5 ? 0.22 : 0.0); }
      vec3 w = p + ort;
      if (F.a < 0.5) w = vec3(0.0, -400.0, uKam.z - 50.0);
      vW = w; vL = aP.xz; vN = n; vF = F; vI = vec4(id, h, h2); vTop = aN.y > 0.5 ? 1.0 : 0.0; vR = vec2(R.x, R.z);
      vWeit = length(w - uKam.xyz);
      gl_Position = bild(w);
    }
  `;
  const BRETT_FS = `${KOPF}${FARBE}
    uniform vec4 uKam; uniform vec4 uLage;
    uniform sampler2D uMarmor;
    uniform vec4 uWelle[3];                 // Mitte x, z; Halbmesser; Stärke
    uniform vec3 uWellenfarbe[3];
    uniform sampler2D uWolken; uniform float uBlitz; uniform float uSpiegelung;
    in vec3 vW; in vec2 vL; in vec3 vN; flat in vec4 vF; flat in vec4 vI; flat in vec2 vR; in float vTop; in float vWeit;
    out vec4 raus;
    void main() {
      vec3 N = normalize(vN), V = normalize(uKam.xyz - vW);
      float dunkel = mod(vI.x + vI.y, 2.0);
      // Jede Platte ist aus einem andern Block geschnitten.
      float w = floor(vI.z * 4.0) * 1.5708; vec2 q = vTop > 0.5 ? vL : vec2(vL.x + vL.y, vW.y);
      vec2 uv = mat2(cos(w), sin(w), -sin(w), cos(w)) * q * 0.3 + vec2(vI.z, vI.w) * 7.0;
      vec4 M = texture(uMarmor, uv);
      vec3 hell = mix(vec3(0.62, 0.595, 0.555), vec3(0.27, 0.27, 0.32), M.r * 0.85);
      vec3 tief = mix(vec3(0.014, 0.070, 0.092), vec3(0.16, 0.36, 0.36), M.g * 0.7);
      vec3 c = mix(hell, tief, dunkel) * (0.9 + 0.2 * vI.w);
      float gold = smoothstep(0.62, 0.8, M.b);
      c = mix(c, vec3(0.86, 0.52, 0.16), gold * 0.75);
      vec3 weich = normalize(N + vec3(M.a - 0.5, 0.0, M.r - 0.5) * 0.05);
      float d = max(dot(N, uSonne), 0.0);
      vec3 licht = uHimmelslicht * (0.55 + 0.45 * N.y) + uSonnenfarbe * d * 0.9 + uBlitz * vec3(0.55, 0.7, 1.0);
      // Wo eine Figur steht, wird es um ihren Fuss dunkel.
      float mitte = length(vL);
      licht *= 1.0 - vF.b * 0.62 * smoothstep(0.52, 0.2, mitte) * vTop;
      c *= licht;
      vec3 r = reflect(-V, weich);
      float fres = 0.05 + 0.95 * pow(1.0 - max(dot(weich, V), 0.0), 5.0);
      c = mix(c, umwelt(r), clamp(fres * 1.5 + gold * 0.25, 0.0, 0.85) * (vTop > 0.5 ? 1.0 : 0.35));
      vec3 H = normalize(uSonne + V);
      c += uSonnenfarbe * pow(max(dot(weich, H), 0.0), 120.0) * 0.9;
      float rand = max(abs(vL.x), abs(vL.y));
      if (vTop > 0.5) {
        // Bedroht: Glut unter dem Marmor.
        float b = vF.r;
        float puls = 0.9 + 0.1 * sin(uLage.w * 4.0 + vI.y * 0.7);
        c = mix(c, c * vec3(0.52, 0.055, 0.07) + mix(vec3(0.30, 0.012, 0.022), vec3(0.13, 0.004, 0.012), dunkel), b * 0.92);
        c += b * vec3(1.35, 0.05, 0.035) * (smoothstep(0.33, 0.47, rand) * 0.7 + 0.05 + 0.25 * M.r) * puls;
        // Ein Sprungziel: ein Ring aus Licht, das Feld darum gedämpft, damit
        // er auch auf weissem Marmor steht.
        float z = min(vF.g * 2.0, 1.0), gew = max(vF.g * 2.0 - 1.0, 0.0);
        float pz = 0.5 + 0.5 * sin(uLage.w * 5.0);
        float um = 0.3 + pz * 0.018;
        float ring = smoothstep(0.075, 0.035, abs(mitte - um));
        float hof = smoothstep(0.47, 0.3, mitte);
        c = mix(c, min(c, vec3(0.5)) * vec3(0.12, 0.38, 0.4) + vec3(0.0, 0.05, 0.055), z * hof * (1.0 - 0.35 * b));
        c = mix(c, vec3(0.0, 1.15, 0.95), min(1.0, z * 1.15) * ring);
        c += vec3(0.02, 0.5, 0.42) * z * (0.35 * smoothstep(0.24, 0.0, abs(mitte - um)) + 0.25 * smoothstep(0.12, 0.0, mitte));
        c = mix(c, vec3(0.08, 1.35, 1.15), gew * smoothstep(0.31, 0.27, mitte) * 0.92);
        for (int j = 0; j < 3; j += 1) if (uWelle[j].w > 0.0) { float e = abs(length(vW.xz - uWelle[j].xy) - uWelle[j].z); c += uWellenfarbe[j] * uWelle[j].w * (smoothstep(0.42, 0.0, e) + 0.25 * smoothstep(1.4, 0.0, e)); }
      } else {
        c *= 0.55 + 0.45 * smoothstep(-0.4, 0.02, vW.y);
      }
      // Risse, kurz bevor sie bricht und im Fallen: Licht aus der Tiefe.
      float kr = vR.x >= 0.0 ? 1.0 : vR.y;
      if (kr > 0.0) { float riss = texture(uWolken, uv * 1.35 + 0.37).b; c = mix(c, uSonnenfarbe * vec3(2.4, 1.5, 0.8) * 0.8, smoothstep(0.75 - 0.5 * kr, 1.0, riss) * kr); }
      c = dunst(c, vWeit, vW.y);
      raus = vec4(ton(c), vTop > 0.5 ? 1.0 - uSpiegelung * (0.16 + 0.5 * pow(1.0 - max(V.y, 0.0), 2.0)) : 1.0);
    }
  `;

  // Eine Figur (oder das Pferd, mit Knochen): gestellt, gespiegelt, als
  // Schatten auf dem Brett, oder in Stücken.
  const figurVs = (haut) => `${KOPF}${LAGE}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aM;
    ${haut ? "layout(location=4) in vec3 aB; uniform vec4 uKnochen[39];" : ""}
    uniform vec4 uOrt;      // wo sie steht, und ihr Massstab
    uniform vec4 uStand;    // sin, cos der Drehung, Kippen um x, um z
    uniform vec4 uArt;      // Spiegel (1/−1), Schatten (0/1), Bruch (s), Stauchung
    uniform vec3 uSchub;    // wohin die Stücke fliegen
    uniform vec3 uSonne;
    out vec3 vW; out vec3 vN; out vec3 vO; out vec2 vM; out float vWeit;
    vec3 dreh(vec3 p, vec3 a, float w) { float c = cos(w), s = sin(w); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
    void main() {
      vec3 p = aP, n = aN, m = aC.xyz;
      vO = aP;
      ${haut ? `vec4 q = vec4(aP, 1.0); int a = int(aB.x) * 3, b = int(aB.y) * 3;
      p = mix(vec3(dot(uKnochen[b], q), dot(uKnochen[b + 1], q), dot(uKnochen[b + 2], q)), vec3(dot(uKnochen[a], q), dot(uKnochen[a + 1], q), dot(uKnochen[a + 2], q)), aB.z);
      q = vec4(aN, 0.0);
      n = mix(vec3(dot(uKnochen[b], q), dot(uKnochen[b + 1], q), dot(uKnochen[b + 2], q)), vec3(dot(uKnochen[a], q), dot(uKnochen[a + 1], q), dot(uKnochen[a + 2], q)), aB.z);` : ""}
      p.y *= uArt.w; p.xz *= 1.0 + (1.0 - uArt.w) * 0.55;
      float t = uArt.z;
      vec3 flug = vec3(0.0);
      if (t > 0.0) {
        vec3 a = normalize(vec3(aC.w - 0.5, 0.35, fract(aC.w * 7.0) - 0.5));
        p = m + dreh(p - m, a, t * (5.0 + 9.0 * aC.w)) * (1.0 - smoothstep(0.55, 1.05, t));
        n = dreh(n, a, t * (5.0 + 9.0 * aC.w));
        vec3 weg = vec3(m.x * 5.0 + (aC.w - 0.5) * 1.6, 1.4 + 2.6 * fract(aC.w * 13.0), m.z * 5.0 + (fract(aC.w * 5.0) - 0.5) * 1.6) + uSchub;
        flug = weg * t + vec3(0.0, -7.5 * t * t, 0.0);
        flug.y = max(flug.y, 0.05 - m.y);
      }
      if (uStand.z != 0.0) { p = dreh(p, vec3(1.0, 0.0, 0.0), uStand.z); n = dreh(n, vec3(1.0, 0.0, 0.0), uStand.z); }
      if (uStand.w != 0.0) { p = dreh(p, vec3(0.0, 0.0, 1.0), uStand.w); n = dreh(n, vec3(0.0, 0.0, 1.0), uStand.w); }
      mat2 D = mat2(uStand.y, -uStand.x, uStand.x, uStand.y);
      p.xz = D * p.xz; n.xz = D * n.xz;
      vec3 w = p * uOrt.w + flug;
      w += uOrt.xyz;
      if (uArt.y > 0.5) { w -= uSonne * (w.y / uSonne.y); w.y = 0.012; }
      w.y *= uArt.x;
      n.y *= uArt.x;
      vW = w; vN = n; vM = aM; vWeit = length(w - uKam.xyz);
      gl_Position = bild(w);
    }
  `;
  const FIGUR_FS = `${KOPF}${FARBE}
    uniform vec4 uKam; uniform vec4 uLage; uniform vec4 uArt;
    uniform sampler2D uMarmor;
    uniform float uGlut; uniform float uBlitz;
    uniform vec4 uTon;      // Farbe und Deckkraft der Geister (a = 0: keiner)
    uniform vec2 uBoden;    // von hier bis dort löst sich eine Figur in Wolken auf
    in vec3 vW; in vec3 vN; in vec3 vO; in vec2 vM; in float vWeit;
    out vec4 raus;
    void main() {
      if (uArt.y > 0.5) { raus = vec4(uTief * 0.12, 0.42); return; }
      vec3 N = normalize(vN), V = normalize(uKam.xyz - vW);
      if (dot(N, V) < 0.0) N = -N;
      vec3 L = uSonne;
      vec4 M = texture(uMarmor, vec2(vO.x + vO.z * 0.7, vO.y * 0.8) * 0.45);
      float st = vM.x;
      float ao = vM.y;
      float d = dot(N, L);
      float rand = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 R = reflect(-V, N), E = umwelt(R);
      vec3 himmel = uHimmelslicht * (0.62 + 0.38 * N.y) + uWolke * 0.16 * max(-N.y, 0.0) + uBlitz * vec3(0.5, 0.65, 1.0);
      vec3 c;
      if (st > 1.5 && st < 2.5) {
        c = mix(vec3(0.35, 0.03, 0.01), vec3(3.2, 0.75, 0.12), uGlut) * (0.8 + 0.5 * max(dot(N, V), 0.0));
      } else if (st > 0.5 && st < 1.5) {
        vec3 au = vec3(0.92, 0.55, 0.17);
        float gE = dot(E, vec3(0.3, 0.5, 0.2));
        E = mix(E, vec3(gE), 0.65);
        c = au * (himmel * 0.35 + dot(himmel, vec3(0.1)) + uSonnenfarbe * max(d, 0.0) * 0.55) * ao + au * E * (0.55 + 0.6 * rand) * (0.5 + 0.5 * ao);
      } else if (st > 2.5) {
        vec3 a = mix(vec3(0.90, 0.88, 0.86), vec3(0.60, 0.60, 0.66), M.r * 0.55);
        a = mix(a, vec3(0.86, 0.55, 0.2), smoothstep(0.68, 0.82, M.b) * 0.7);
        // Marmor lässt Licht ein Stück ein: Der Schatten beginnt weich.
        float w = max((d + 0.35) / 1.35, 0.0);
        c = a * (himmel * 0.95 * ao + uSonnenfarbe * w * w * 0.85 + vec3(0.10, 0.09, 0.09)) + E * (0.05 + 0.5 * rand);
      } else {
        vec3 a = mix(vec3(0.020, 0.024, 0.034), vec3(0.11, 0.12, 0.15), M.r * 0.8);
        c = a * (himmel + uSonnenfarbe * max(d, 0.0)) * ao + E * (0.055 + 0.75 * rand) * (0.45 + 0.55 * ao);
        // Vom Fuss her schimmert die Glut, wenn sie wach ist.
        c += vec3(0.55, 0.05, 0.015) * uGlut * smoothstep(0.62, 0.82, M.b) * 1.4;
      }
      float s = pow(max(dot(N, normalize(L + V)), 0.0), 70.0);
      c += uSonnenfarbe * s * (st > 1.5 && st < 2.5 ? 0.0 : 0.6);
      float al = 1.0;
      if (uBoden.x < 90.0) {
        // Ein Riese im Nebel: fast nur Umriss, von der Sonne gestreift.
        al = smoothstep(uBoden.y, uBoden.x, vW.y);
        vec3 fern = uTief * 0.42 + uDunst * 0.16 + uMitte * 0.1 + uSonnenfarbe * (pow(max(d, 0.0), 1.5) * 0.16 + rand * 0.12) * ao;
        c = st > 1.5 && st < 2.5 ? c : mix(c * 0.8, fern, 0.72);
      }
      else c = dunst(c, vWeit, vW.y);
      if (uTon.a > 0.0) { c = uTon.rgb * (0.45 + 0.55 * max(dot(N, V), 0.0)) + rand * 0.5; al = uTon.a; }
      raus = vec4(ton(c), al);
    }
  `;

  // Himmel und Wolkenmeer, in einem Zug über das ganze Bild (nur wo nichts steht).
  const VOLL_VS = `${KOPF}
    out vec2 vP;
    void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0; vP = p; gl_Position = vec4(p, 0.99999, 1.0); }
  `;
  const HIMMEL_FS = `${KOPF}${FARBE}
    in vec2 vP; out vec4 raus;
    uniform sampler2D uWolken;
    uniform vec4 uSicht;    // Höhe des Horizonts (NDC), Breite je Höhe, Zeit, zurückgelegter Weg
    uniform vec4 uGestirn;  // Ort x, y; Grösse (negativ: Finsternis); Strahlen
    uniform vec4 uNacht;    // Sterne, Nordlicht, Regen, Blitz
    void main() {
      vec2 p = vec2(vP.x * uSicht.y, vP.y);
      float e = vP.y - uSicht.x, t = uSicht.z;
      vec3 c;
      // Getürmte Wolken am Horizont, drei Reihen hintereinander.
      vec2 g = p - vec2(uGestirn.x * uSicht.y, uSicht.x + uGestirn.y);
      float gd = length(g);
      vec3 schein = uSonnenfarbe * (0.32 * exp(-gd * 2.6) + 0.55 * exp(-gd * 9.0));
      c = mix(uHorizont, uMitte, smoothstep(-0.05, 0.42, e));
      c = mix(c, uOben, smoothstep(0.25, 1.05, e));
      if (e > -0.12) {
        if (uNacht.x > 0.0) {
          vec2 q = p * 34.0; vec2 z = floor(q); float h = fract(sin(dot(z, vec2(12.9898, 78.233))) * 43758.5453);
          vec2 o = vec2(fract(h * 57.3), fract(h * 91.7)) * 0.6 + 0.2;
          c += uNacht.x * step(0.86, h) * smoothstep(0.16, 0.0, length(fract(q) - o)) * (0.45 + 0.55 * sin(t * (1.0 + h * 3.0) + h * 40.0)) * smoothstep(0.0, 0.3, e) * 1.3;
        }
        if (uNacht.y > 0.0) {
          for (int i = 0; i < 2; i += 1) {
            float f = float(i);
            float n = texture(uWolken, vec2(p.x * 0.17 + t * 0.006 + f * 0.31, t * 0.011 + f * 0.5)).r;
            float n2 = texture(uWolken, vec2(p.x * 0.9 + n * 0.8 - t * 0.02, t * 0.017 + f * 0.2)).g;
            float y0 = 0.16 + f * 0.16 + (n - 0.5) * 0.75;
            float v = (e - y0);
            float band = smoothstep(0.0, 0.05, v) * exp(-max(v, 0.0) * (3.4 + f)) * (0.35 + 0.9 * n2);
            c += uNacht.y * band * mix(vec3(0.05, 0.95, 0.55), vec3(0.55, 0.18, 0.95), smoothstep(0.05, 0.55, v)) * 0.85;
          }
        }
        c += schein * (uGestirn.z < 0.0 ? 0.45 : 1.0);
        float kor = 1.0;
        if (uGestirn.z > 0.0) c += uSonnenfarbe * smoothstep(uGestirn.z, uGestirn.z * 0.92, gd) * 1.5;
        else if (uGestirn.z < 0.0) { float r = -uGestirn.z; kor = smoothstep(r * 0.97, r * 1.02, gd); c = mix(vec3(0.004, 0.002, 0.006), c, kor); c += kor * uSonnenfarbe * exp(-(gd - r) * 15.0) * (1.1 + 0.5 * texture(uWolken, vec2(atan(g.x, g.y) * 0.32, gd * 0.4 - t * 0.02)).g); }
        if (uGestirn.w > 0.0) { float a = atan(g.x, g.y) * 0.4774648; float s1 = texture(uWolken, vec2(a, t * 0.004)).g * texture(uWolken, vec2(a * 2.0 + 0.3, 0.7 - t * 0.006)).r; c += uSonnenfarbe * uGestirn.w * s1 * exp(-gd * 1.7) * 0.55 * kor; }
        for (int i = 0; i < 3; i += 1) {
          float f = float(i);
          float sk = 0.62 - f * 0.17;
          float x = p.x * sk * 0.5 + f * 0.37 + t * (0.0016 + 0.0012 * f);
          float n = texture(uWolken, vec2(x, 0.13 + f * 0.27)).r, fein = texture(uWolken, vec2(x * 4.0, e * 1.6 + f * 0.4)).g;
          float hoch = (0.15 - f * 0.072) + (n - 0.42) * (0.55 - f * 0.1) + (fein - 0.5) * 0.075;
          float a = smoothstep(0.0, 0.022, hoch - e);
          float tiefe = clamp((hoch - e) * 5.0, 0.0, 1.0);
          vec3 wk = mix(uWolke + schein * 0.9, mix(uTief, uDunst, 0.45), clamp(tiefe * 0.9 + (0.5 - fein) * 0.9, 0.0, 1.0));
          wk = mix(wk, uHorizont, 0.42 - f * 0.17);
          c = mix(c, wk, a * (0.9 + f * 0.05));
        }
      }
      if (e < 0.02) {
        // Das Wolkenmeer: Schicht über Schicht, von der Sonne gestreift.
        float k = 1.0 / (0.085 - min(e, 0.0));
        vec2 uv = vec2(p.x * k, k * 1.25) * 0.085 + vec2(0.0, uSicht.w * 0.0115);
        float a = texture(uWolken, uv * 0.55 + vec2(t * 0.0016, 0.0)).r;
        float b = texture(uWolken, uv * 1.7 - vec2(t * 0.0022, a * 0.12)).g;
        vec2 l = normalize(uSonne.xz + 0.001) * 0.026;
        float a2 = texture(uWolken, uv * 0.55 + vec2(t * 0.0016, 0.0) + l).r;
        float b2 = texture(uWolken, uv * 1.7 - vec2(t * 0.0022, a * 0.12) + l * 1.4).g;
        float dichte = a * 0.72 + b * 0.36;
        float hell = clamp(0.46 + (a - a2) * 3.6 + (b - b2) * 1.5 + (dichte - 0.5) * 0.9, 0.0, 1.25);
        vec3 wk = mix(uTief, uWolke, hell);
        wk = mix(uTief * 0.55, wk, smoothstep(0.2, 0.5, dichte));
        wk += uSonnenfarbe * pow(clamp(hell, 0.0, 1.0), 3.0) * 0.14;
        wk = mix(wk, uHorizont, smoothstep(5.5, 11.5, k) * 0.5);
        c = mix(c, wk, smoothstep(0.02, -0.06, e));
      }
      c += uNacht.w * vec3(0.30, 0.38, 0.55) * (0.35 + 0.65 * texture(uWolken, p * 0.3 + 0.2).r);
      raus = vec4(ton(c), 1.0);
    }
  `;

  // Leuchtpunkte, Staub und Splitter: Vierecke zur Kamera, je Stück ein Eintrag.
  const FUNKEN_VS = `${KOPF}${LAGE}
    layout(location=0) in vec2 aE; layout(location=1) in vec4 aOrt; layout(location=2) in vec4 aTon; layout(location=3) in vec2 aArt;
    out vec2 vL; out vec4 vT; flat out float vA;
    void main() {
      vec4 q = bild(aOrt.xyz);
      float c = cos(aArt.y), s = sin(aArt.y);
      vec2 e = aE; if (aArt.x > 2.5) e.x *= 0.09;
      e = vec2(e.x * c - e.y * s, e.x * s + e.y * c);
      q.xy += e * aOrt.w * vec2(uBlick.z, uBlick.w);
      vL = aE; vT = aTon; vA = aArt.x; gl_Position = q;
    }
  `;
  const FUNKEN_FS = `${KOPF}
    in vec2 vL; in vec4 vT; flat in float vA; out vec4 raus;
    uniform sampler2D uWolken;
    void main() {
      float d = length(vL);
      float a;
      if (vA < 0.5) a = exp(-d * d * 5.0) - 0.0067;
      else if (vA < 1.5) a = smoothstep(1.0, 0.0, d) * smoothstep(0.25, 0.75, texture(uWolken, vL * 0.13 + vT.xy).r + 0.32 - d * 0.35);
      else if (vA < 2.5) a = smoothstep(0.085, 0.0, abs(d - 0.86));
      else a = smoothstep(1.0, 0.1, abs(vL.y)) * smoothstep(1.0, 0.0, abs(vL.x));
      a = max(a, 0.0) * vT.a;
      // Vormultipliziert: Licht zählt dazu (Art 0, 2, 3), Staub deckt (Art 1).
      raus = vec4(vT.rgb * a, vA > 0.5 && vA < 1.5 ? a : 0.0);
    }
  `;
  // Regen, Schnee, Goldstaub: feste Stücke, die sich in einem Kasten vor der
  // Kamera im Kreis bewegen – gerechnet ganz auf der Grafikkarte.
  const WETTER_VS = `${KOPF}
    layout(location=0) in vec2 aE; layout(location=1) in vec4 aZ;
    uniform vec4 uW;        // Zeit, Regen, Schnee, Goldstaub
    uniform vec2 uGross;    // Breite je Höhe, zurückgelegter Weg
    out vec2 vL; out float vA; flat out float vR;
    void main() {
      float regen = uW.y;
      float t = uW.x;
      float tief = 0.35 + aZ.z * 0.95;
      vec2 v = mix(vec2(0.02 * (aZ.w - 0.5), -0.035 - 0.03 * aZ.w), vec2(-0.34, -2.9), regen) * (1.4 - 0.5 * aZ.z);
      vec2 p = fract(aZ.xy + v * t + vec2(sin(t * (0.4 + aZ.w) + aZ.x * 30.0) * 0.02 * (1.0 - regen), -uGross.y * 0.022 * (1.2 - aZ.z))) * 2.3 - 1.15;
      float gr = mix(0.0022 + 0.0034 * aZ.w * aZ.w, 0.0021, regen) / tief;
      vec2 e = aE * gr;
      if (regen > 0.5) { e.y *= 30.0; e.x += e.y * 0.117; }
      e.x /= uGross.x;
      vL = aE; vR = regen;
      vA = (regen > 0.5 ? 0.28 * regen : uW.z * 0.8 + uW.w * 0.8 * (0.45 + 0.55 * sin(t * (1.0 + 2.0 * aZ.w) + aZ.y * 40.0))) * smoothstep(1.15, 0.9, abs(p.y));
      gl_Position = vec4(p + e, -0.9, 1.0);
    }
  `;
  const WETTER_FS = `${KOPF}
    in vec2 vL; in float vA; flat in float vR; out vec4 raus; uniform vec3 uFarbe;
    void main() { float a = vA * (vR > 0.5 ? smoothstep(1.0, 0.0, abs(vL.x)) * smoothstep(1.0, 0.2, abs(vL.y)) : smoothstep(1.0, 0.2, length(vL))); raus = vec4(uFarbe * a, 0.0); }
  `;

  // Die zwei Texturen, einmal beim Laden gerechnet: Marmor (graue Adern, helle
  // Adern, Goldadern, Korn) und Wolken (Ballen, Fetzen, Risse, Korn). Beide
  // schliessen an sich selbst an.
  const BACK_FS = `${KOPF}
    in vec2 vP; out vec4 raus; uniform float uArt;
    float zz(vec2 p) { p = fract(p * vec2(0.1031, 0.1030) + 0.0137 * uArt); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
    float rausch(vec2 p, float m) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(mix(zz(mod(i, m)), zz(mod(i + vec2(1, 0), m)), f.x), mix(zz(mod(i + vec2(0, 1), m)), zz(mod(i + vec2(1, 1), m)), f.x), f.y); }
    float viel(vec2 p, float m) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i += 1) { s += a * rausch(p, m); p *= 2.0; m *= 2.0; a *= 0.5; p += 17.0; } return s; }
    float ballen(vec2 p, float m) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i += 1) { s += a * abs(rausch(p, m) * 2.0 - 1.0); p *= 2.0; m *= 2.0; a *= 0.5; p += 9.0; } return 1.0 - s; }
    vec2 zellen(vec2 p, float m) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y < 2; y += 1) for (int x = -1; x < 2; x += 1) { vec2 o = vec2(x, y), h = vec2(zz(mod(i + o, m)), zz(mod(i + o, m) + 51.0)); float d = length(o + h * 0.8 + 0.1 - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }
    void main() {
      vec2 u = vP * 0.5 + 0.5;
      if (uArt < 0.5) {
        vec2 w = vec2(viel(u * 4.0, 4.0), viel(u * 4.0 + 31.0, 4.0)) - 0.5;
        float a1 = 1.0 - abs(rausch(u * 3.0 + w * 3.4, 3.0) * 2.0 - 1.0), a2 = 1.0 - abs(rausch(u * 6.0 + w * 5.0 + 11.0, 6.0) * 2.0 - 1.0);
        float wolkig = viel(u * 3.0 + 5.0, 3.0);
        float r = pow(a1, 9.0) * 0.85 + pow(a2, 14.0) * 0.5 + (wolkig - 0.42) * 0.55;
        float b1 = 1.0 - abs(rausch(u * 4.0 + w * 4.2 + 23.0, 4.0) * 2.0 - 1.0);
        float g = pow(b1, 12.0) + pow(a2, 22.0) * 0.6 + (wolkig - 0.45) * 0.3;
        float c1 = 1.0 - abs(rausch(u * 2.0 + w * 4.6 + 47.0, 2.0) * 2.0 - 1.0);
        float gold = pow(c1, 34.0) * smoothstep(0.42, 0.58, viel(u * 4.0 + 71.0, 4.0));
        raus = vec4(clamp(vec3(r, g, gold), 0.0, 1.0), viel(u * 32.0, 32.0));
      } else {
        float b = ballen(u * 4.0, 4.0);
        float f = ballen(u * 8.0 + 13.0, 8.0) * 0.6 + viel(u * 6.0 + 3.0, 6.0) * 0.4;
        vec2 w = (vec2(viel(u * 8.0, 8.0), viel(u * 8.0 + 19.0, 8.0)) - 0.5) * 0.9;
        vec2 z = zellen(u * 7.0 + w, 7.0);
        raus = vec4(clamp((b - 0.42) * 1.9, 0.0, 1.0), clamp((f - 0.4) * 2.0, 0.0, 1.0), 1.0 - smoothstep(0.0, 0.11, z.y - z.x), viel(u * 16.0, 16.0));
      }
    }
  `;
