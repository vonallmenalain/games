
  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Zwei Leinwände: unten der Holzschnitt (WebGL), darüber die Figuren (2D).
  // s: CSS-Pixel je Einheit, m: Bildpunkte je Einheit; ox, oy: wo die Ecke des
  // Platzes liegt (Bildpunkte). quer: die Welt liegt gedreht im Bild.
  // qw, qh: der Platz, wie er im Bild liegt (Einheiten).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 4, m: 4, quer: false, ox: 0, oy: 0, qw: 100, qh: 160, mk: "" };
  const ruck = { x: 0, y: 0 };
  let feld = null;
  let schnitt = null;      // die Leinwand des Holzschnitts
  let canvas = null;       // die Leinwand der Figuren
  let g = null;

  const QX = (x, y) => (view.quer ? y : x);
  const QY = (x, y) => (view.quer ? K.W - x : y);
  const SX = (x, y) => view.ox + QX(x, y) * view.m + ruck.x;
  const SY = (x, y) => view.oy + QY(x, y) * view.m + ruck.y;
  // Ein Weg im Bild (CSS-Pixel) in der Welt.
  const wegWelt = (dx, dy) => (view.quer ? { x: -dy, y: dx } : { x: dx, y: dy });
  function weltVon(cssX, cssY) {
    const qx = (cssX * view.dpr - view.ox) / view.m, qy = (cssY * view.dpr - view.oy) / view.m;
    return view.quer ? { x: K.W - qy, y: qx } : { x: qx, y: qy };
  }
  // So viele Einheiten läuft er je CSS-Pixel des Fingers: am Handy gut
  // anderthalbmal so weit wie der Finger, auf grossen Schirmen etwas mehr.
  const verstaerkung = () => Math.max(1.65 / view.s, 0.27);

  function buildPlatz() {
    const platz = shell.el("div", "tyl-platz");
    feld = shell.el("div", "tyl-feld");
    if (!canvas) grafikStarten();
    feld.append(schnitt, canvas);
    platz.append(feld);
    return platz;
  }

  // So viele Bildpunkte je CSS-Pixel: höchstens 2, auf grossen Schirmen und
  // ohne WebGL weniger – und noch etwas weniger, wenn es zäh wird (gueteTakt).
  function feinheit(cssW, cssH, ohneGl = !licht.ok) {
    const deckel = ohneGl ? 1.35e6 : state.beruehrung ? 2.4e6 : 5.2e6;
    const d = Math.min(shellApi.geraetDpr?.() || window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(deckel / (cssW * cssH))));
    return Math.round(Math.max(0.6, d * licht.fein) * 100) / 100;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = feinheit(cssW, cssH);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) { schnittMessen(); return; }
    const neu = cssW !== view.cssW || cssH !== view.cssH;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.quer = cssW > cssH * 1.05;
    view.qw = view.quer ? K.H : K.W;
    view.qh = view.quer ? K.W : K.H;
    // Oben bleibt ein Band für den Ort: Berge, Häuser, Tannen, Kirche.
    const oben = frei + (view.quer ? clamp(cssH * 0.14, 30, 120) : clamp(cssH * (cssW > 560 ? 0.11 : 0.08), 34, 130));
    const unten = view.quer ? 10 : 8;
    view.s = Math.min((cssW - (view.quer ? 24 : 0)) / view.qw, (cssH - oben - unten) / view.qh);
    const rest = cssH - view.qh * view.s;
    view.m = view.s * dpr;
    view.ox = Math.round(((cssW - view.qw * view.s) / 2) * dpr);
    view.oy = Math.round(Math.max(oben, rest - Math.max(unten, (rest - oben) * 0.2)) * dpr);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    orte.figur = 0;
    view.mk = view.m.toFixed(2);
    if (neu || !orte.masse) orteVerwerfen();
    gitterNeu();
    schnittMessen();
    promptSetzen();
  }

  // ---------------------------------------------------------------------------
  // Das Gitter: Nebel, Tritte im Schnee, Geisterlicht und warmes Licht –
  // grob gerechnet (eine Zelle 1,6 Einheiten), weich aufgelegt.
  // ---------------------------------------------------------------------------
  const ZELLE = 1.6, UEBER = 30;
  const gitter = { w: 0, h: 0, nebel: null, tritt: null, kalt: null, warm: null, px: null };
  function gitterNeu() {
    const w = Math.ceil((view.qw + UEBER * 2) / ZELLE), h = Math.ceil((view.qh + UEBER * 2) / ZELLE);
    if (gitter.w === w && gitter.h === h) return;
    gitter.w = w; gitter.h = h;
    const n = w * h;
    gitter.nebel = new Float32Array(n); gitter.tritt = new Float32Array(n);
    gitter.kalt = new Float32Array(n); gitter.warm = new Float32Array(n);
    gitter.px = new Uint8Array(n * 4);
  }
  // Ein weicher Fleck: art kalt, warm oder tritt; Halbmesser r (Einheiten).
  function fleck(liste, x, y, r, stark) {
    const qx = (QX(x, y) + UEBER) / ZELLE - 0.5, qy = (QY(x, y) + UEBER) / ZELLE - 0.5, rr = r / ZELLE;
    const x0 = Math.max(0, Math.ceil(qx - rr)), x1 = Math.min(gitter.w - 1, Math.floor(qx + rr));
    const y0 = Math.max(0, Math.ceil(qy - rr)), y1 = Math.min(gitter.h - 1, Math.floor(qy + rr));
    const r2 = 1 / (rr * rr);
    for (let j = y0; j <= y1; j += 1) {
      const dy = j - qy;
      let i = j * gitter.w + x0;
      for (let k = x0; k <= x1; k += 1, i += 1) {
        const dx = k - qx, f = 1 - (dx * dx + dy * dy) * r2;
        if (f > 0) liste[i] += f * f * stark;
      }
    }
  }
  // Nebel wegreissen: ein Ring um (x, y).
  function nebelRing(x, y, r, breit, stark) {
    const qx = (QX(x, y) + UEBER) / ZELLE - 0.5, qy = (QY(x, y) + UEBER) / ZELLE - 0.5, R = r / ZELLE, B = breit / ZELLE;
    const a = R + B, x0 = Math.max(0, Math.ceil(qx - a)), x1 = Math.min(gitter.w - 1, Math.floor(qx + a));
    const y0 = Math.max(0, Math.ceil(qy - a)), y1 = Math.min(gitter.h - 1, Math.floor(qy + a));
    for (let j = y0; j <= y1; j += 1) {
      for (let k = x0; k <= x1; k += 1) {
        const dx = k - qx, dy = j - qy, d = Math.abs(Math.sqrt(dx * dx + dy * dy) - R) / B;
        if (d < 1) gitter.nebel[j * gitter.w + k] *= 1 - stark * (1 - d);
      }
    }
  }
  const nebelBei = (x, y) => {
    const i = Math.round((QX(x, y) + UEBER) / ZELLE - 0.5), j = Math.round((QY(x, y) + UEBER) / ZELLE - 0.5);
    if (i < 0 || j < 0 || i >= gitter.w || j >= gitter.h) return 0;
    return gitter.nebel[j * gitter.w + i];
  };

  function gitterTakt(dt) {
    const S = state.S;
    if (!gitter.w || !S) return;
    const { nebel, tritt, kalt, warm, px } = gitter;
    const n = kern.nebel(state.phase === "bereit" ? 0 : S.ms);
    const zu = Math.min(1, dt * 0.55), weg = 1 - Math.min(1, dt * 0.02);
    const N = nebel.length;
    for (let i = 0; i < N; i += 1) {
      nebel[i] += (n - nebel[i]) * (n < nebel[i] ? Math.min(1, dt * 1.6) : zu);
      tritt[i] *= weg;
      kalt[i] = 0; warm[i] = 0;
    }
    const b = jetzt;
    const v0 = Math.hypot(b.vx, b.vy);
    if (state.phase !== "bereit") {
      if (v0 > 8) fleck(tritt, b.x, b.y, 2.6, dt * Math.min(9, v0 * 0.12));
      const vb = Math.hypot(b.bvx, b.bvy);
      if (vb > 8 && vb < K.SCHNELL * 1.2) fleck(tritt, b.bx, b.by, 2.4, dt * 4);
    }
    if (n > 0.02) {
      for (const w of state.wellen) nebelRing(w.x, w.y, w.r, 5, Math.min(1, dt * 14 * Math.min(1, w.kraft)));
      nebelRing(b.x, b.y, 0, 15, Math.min(1, dt * 5));
      if (state.glut > 0.3) nebelRing(b.bx, b.by, 0, 9, Math.min(1, dt * 14));
      for (const f of fackeln()) nebelRing(f.x, f.y, 0, 17, Math.min(1, dt * 4));
    }
    // Licht: die Fackeln flackern, die Glocke glüht, die Geister schimmern.
    const z = state.zeit;
    for (const f of fackeln()) fleck(warm, f.x, f.y, 27, 0.62 + 0.09 * Math.sin(z * 9 + f.w) + 0.06 * Math.sin(z * 23 + f.w * 3));
    fleck(warm, b.x, b.y, 30, state.endet ? 0.7 * Math.max(0, 1 - (z - state.endet) * 1.6) : 0.7);
    if (state.glut > 0.02) fleck(warm, b.bx, b.by, 15 + state.glut * 9, state.glut * 0.85);
    for (const F of S.F) {
      const r = F.art === "bozen" ? 17 : F.art === "hetz" ? 7 : 10;
      const k = F.z === "kommt" ? Math.min(1, F.t / K.KOMMT_MS) : 1;
      fleck(kalt, F.x, F.y, r, 0.6 * k);
    }
    for (const r of state.risse) fleck(kalt, r.x, r.y, 15, 1.2 * (1 - r.t / 0.55));
    for (let i = 0, j = 0; i < N; i += 1, j += 4) {
      px[j] = Math.min(255, nebel[i] * 255);
      px[j + 1] = Math.min(255, tritt[i] * 255);
      px[j + 2] = Math.min(255, kalt[i] * 200);
      px[j + 3] = Math.min(255, warm[i] * 160);
    }
  }

  // Wo die Fackeln stecken (Welt): am Rand des Platzes, je Ort anders.
  const FACKELN = [
    [[3, 30], [97, 30], [3, 118], [97, 118]],
    [[3, 52], [97, 80], [3, 130], [82, 2]],
    [[97, 24], [3, 76], [97, 128]],
    [[3, 20], [97, 20], [3, 80], [97, 80], [3, 140], [97, 140]],
  ].map((l, o) => l.map(([x, y], i) => ({ x, y, w: o * 3 + i * 2.1 })));
  // Wie weit die grosse Glockenwelle beim Ortswechsel schon ist (Einheiten).
  function wechselRadius() {
    const u = state.wechsel ? state.wechsel.t / 1.5 : 1;
    return u * (0.5 + 0.5 * u) * 230;
  }
  // Während des Wechsels: innen schon die neuen Fackeln, aussen noch die alten.
  let fackelListe = null, fackelZeit = -1;
  function fackeln() {
    const W = state.wechsel;
    if (!W) return FACKELN[state.ort];
    if (fackelZeit === state.zeit && fackelListe) return fackelListe;
    const r = wechselRadius() - 8, innen = (f) => Math.hypot(f.x - W.x, f.y - W.y) < r;
    fackelZeit = state.zeit;
    fackelListe = [...FACKELN[W.von].filter((f) => !innen(f)), ...FACKELN[W.nach].filter(innen)];
    return fackelListe;
  }

  // ---------------------------------------------------------------------------
  // Die Farben der Orte: Tinte, Schnee im Dunkeln, Schnee im Licht, Nebel, Glanz
  // ---------------------------------------------------------------------------
  const F3 = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
  const FARBEN = [
    // Dorfplatz: tiefes Blauviolett, rosa Berge, gelber Mond
    { tinte: "#17103f", schnee: "#5a63c9", licht: "#fff0cf", nebel: "#6d79d8", geist: "#46f0d2" },
    // Waldrand: Flaschengrün und Pfirsich
    { tinte: "#04242c", schnee: "#2f8c8a", licht: "#ffeccb", nebel: "#4fa9a0", geist: "#a8ffd9" },
    // Schlucht: kaltes Blau, Magenta am Himmel
    { tinte: "#0a0f33", schnee: "#4a7fd6", licht: "#fdf1e0", nebel: "#7fa9e6", geist: "#62ffe0" },
    // Kirchplatz um Mitternacht: Blutmond
    { tinte: "#23061f", schnee: "#b1356a", licht: "#ffe3b0", nebel: "#c65a86", geist: "#4dffe0" },
  ].map((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, F3(v)])));

  // ---------------------------------------------------------------------------
  // WebGL: der Holzschnitt
  // ---------------------------------------------------------------------------
  // Ein einziges Programm über die ganze Fläche. p ist der Ort in Einheiten;
  // die Klangwellen verschieben ihn, damit verbiegen sich die Stichlinien. Ton
  // ist, wie hell es dort ist: Je heller, desto dünner die Linien der Tinte.
  const SCHNITT_VS = "attribute vec2 aO; varying vec2 vO; void main() { vO = aO; gl_Position = vec4(aO * 2.0 - 1.0, 0.0, 1.0); }";
  const SCHNITT_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 vO;
    uniform sampler2D uA, uB, uGitter, uRausch;
    uniform vec2 uGr, uOf, uGitterGr;
    uniform vec4 uWelle[${WELLEN_MAX}];
    uniform vec3 uFa[5], uFb[5];
    uniform vec3 uWechsel;
    uniform float uZeit, uKante, uTod, uMisch;
    uniform vec2 uTodOrt;

    vec3 ort(sampler2D T, vec2 uv, vec2 p, vec4 gi, vec4 n, vec4 n2, float kamm, vec3 f0, vec3 f1, vec3 f2, vec3 f4) {
      vec4 s = texture2D(T, uv);
      float phi = p.y * 0.36 + (n.r - 0.5) * 7.0 + (n.g - 0.5) * 1.5;
      float tri = abs(fract(phi) - 0.5) * 2.0 + (n2.r - 0.5) * 0.6;
      float warm = gi.a * 1.55;
      float ton = 0.1 + (n.b - 0.5) * 0.5 + warm * 0.95 + gi.b * 0.42 + kamm * 1.05 - gi.g * 0.5;
      ton = min(ton, 0.9 + 0.12 * (n2.b - 0.5)) - uTod * (1.0 - clamp(kamm, 0.0, 0.9));
      float w = smoothstep(tri - uKante, tri + uKante, ton);
      vec3 hell = mix(f1, f2, clamp(warm * 1.25 + kamm * 1.1, 0.0, 1.0));
      vec3 c = mix(f0, hell, w);
      c += f4 * gi.b * (0.16 + 0.34 * w);
      vec3 sz = s.rgb * (0.86 + warm * 0.4 + max(kamm, 0.0) * 0.6 - uTod * 0.55) + f4 * gi.b * 0.12 * s.a;
      return sz + c * (1.0 - s.a);
    }

    void main() {
      vec2 q = vO * uGr;
      q.y = uGr.y - q.y;
      q += uOf;
      vec2 d = vec2(0.0);
      float kamm = 0.0;
      for (int i = 0; i < ${WELLEN_MAX}; i++) {
        vec4 w = uWelle[i];
        if (w.w > 0.001) {
          vec2 e = q - w.xy;
          float r = length(e) + 0.001;
          float x = (r - w.z) * 0.24;
          float a = w.w * exp(-x * x);
          float a2 = w.w * 0.45 * exp(-(x + 2.6) * (x + 2.6));
          d += e / r * (a * (1.0 - x * 1.1) - a2) * 2.7;
          kamm += a - a2 * 0.5;
        }
      }
      vec2 p = q - d;
      vec2 uv = (p - uOf) / uGr;
      uv.y = 1.0 - uv.y;
      vec4 gi = texture2D(uGitter, (q + ${UEBER.toFixed(1)}) / uGitterGr);
      vec4 n = texture2D(uRausch, p * 0.0105);
      vec4 n2 = texture2D(uRausch, p * vec2(0.055, 0.12));
      vec3 c;
      float k = 1.0;
      if (uMisch > 0.0) k = smoothstep(uWechsel.z - 5.0 - n2.g * 7.0, uWechsel.z - 7.0 - n2.g * 7.0, length(q - uWechsel.xy));
      if (k > 0.999) c = ort(uA, uv, p, gi, n, n2, kamm, uFa[0], uFa[1], uFa[2], uFa[4]);
      else if (k < 0.001) c = ort(uB, uv, p, gi, n, n2, kamm, uFb[0], uFb[1], uFb[2], uFb[4]);
      else c = mix(ort(uB, uv, p, gi, n, n2, kamm, uFb[0], uFb[1], uFb[2], uFb[4]), ort(uA, uv, p, gi, n, n2, kamm, uFa[0], uFa[1], uFa[2], uFa[4]), k);
      // Nebel: ziehende Schwaden, auch sie gestochen.
      if (gi.r > 0.01) {
        vec4 m = texture2D(uRausch, q * vec2(0.008, 0.013) + vec2(uZeit * 0.012, uZeit * 0.004));
        vec4 m2 = texture2D(uRausch, q * vec2(0.019, 0.03) - vec2(uZeit * 0.02, 0.0));
        float dicht = clamp(gi.r * (0.5 + m.r * 0.75 + (m2.g - 0.5) * 0.6), 0.0, 1.0);
        float st = abs(fract(q.y * 0.3 + m.g * 6.0 + m2.r * 1.5) - 0.5) * 2.0;
        float li = smoothstep(0.25, 0.75, st + dicht * 0.4);
        c = mix(c, uFa[3] * (0.62 + 0.3 * li) + uFa[4] * gi.b * 0.2, dicht * 0.88);
      }
      // Am Schluss schlägt die Tinte über dem Platz zusammen.
      if (uTod > 0.0) {
        float r = length(q - uTodOrt);
        c = mix(c, uFa[0] * 0.55, clamp(uTod * 1.25 - 26.0 / (r + 14.0) + 0.35, 0.0, 0.74) * (1.0 - clamp(kamm, 0.0, 0.8)) * step(0.001, uTod));
      }
      vec2 e = vO - 0.5;
      c *= 1.0 - dot(e, e) * 0.42;
      gl_FragColor = vec4(c, 1.0);
    }`;

  const licht = { gl: null, ok: false, geht: false, fein: 1, stufe: 0, anfang: 16, prog: null, u: {}, tex: {}, guete: 1, traege: false, mittel: 16, zaeh: 0, letzt: 0, w: 0, h: 0 };
  // Das weiche Rauschen, aus dem Linien, Schwaden und Holz entstehen (kachelt).
  let rauschPx = null;
  const RN = 128;
  function rauschen() {
    if (rauschPx) return rauschPx;
    const zahl = wuerfel(4711);
    const px = new Uint8Array(RN * RN * 4);
    const lagen = [[4, 1], [8, 0.5], [16, 0.25], [32, 0.12]];
    for (let k = 0; k < 4; k += 1) {
      const F = new Float32Array(RN * RN);
      let summe = 0;
      for (const [z, a] of lagen) {
        const G = Float32Array.from({ length: z * z }, () => zahl());
        summe += a;
        for (let y = 0; y < RN; y += 1) {
          const v = (y / RN) * z, j = Math.floor(v), fy = v - j, wy = fy * fy * (3 - 2 * fy);
          for (let x = 0; x < RN; x += 1) {
            const u = (x / RN) * z, i = Math.floor(u), fx = u - i, wx = fx * fx * (3 - 2 * fx);
            const p = G[j * z + i], q = G[j * z + (i + 1) % z], r = G[((j + 1) % z) * z + i], s = G[((j + 1) % z) * z + (i + 1) % z];
            F[y * RN + x] += a * (p + (q - p) * wx + (r + (s - r) * wx - p - (q - p) * wx) * wy);
          }
        }
      }
      let lo = 1e9, hi = -1e9;
      for (const v of F) { if (v < lo) lo = v; if (v > hi) hi = v; }
      void summe;
      for (let i = 0; i < F.length; i += 1) px[i * 4 + k] = Math.round(((F[i] - lo) / (hi - lo)) * 255);
    }
    rauschPx = px;
    return px;
  }
  function wuerfel(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function grafikStarten() {
    schnitt = document.createElement("canvas");
    schnitt.className = "tyl-schnitt";
    schnitt.setAttribute("aria-hidden", "true");
    canvas = document.createElement("canvas");
    canvas.className = "tyl-canvas";
    canvas.setAttribute("aria-hidden", "true");
    g = canvas.getContext("2d");
    const wahl = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false };
    try {
      licht.gl = schnitt.getContext("webgl2", wahl) || schnitt.getContext("webgl", wahl);
      if (licht.gl) glBauen();
    } catch (fehler) { console.warn(fehler); licht.ok = false; }
    schnitt.addEventListener("webglcontextlost", (event) => { event.preventDefault(); licht.ok = false; licht.geht = false; orte.ersatz = null; orte.arbeit = null; });
    schnitt.addEventListener("webglcontextrestored", () => {
      if (licht.aus) return;
      try { glBauen(); orteVerwerfen(); } catch (fehler) { console.warn(fehler); }
    });
  }

  function glTextur(filter, wiederholen) {
    const gl = licht.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wiederholen ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wiederholen ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }
  function glBauen() {
    const gl = licht.gl;
    const bau = (art, text) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader");
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, bau(gl.VERTEX_SHADER, SCHNITT_VS));
    gl.attachShader(p, bau(gl.FRAGMENT_SHADER, SCHNITT_FS));
    gl.bindAttribLocation(p, 0, "aO");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    licht.prog = p;
    licht.u = {};
    for (const n of ["uA", "uB", "uGitter", "uRausch", "uGr", "uOf", "uGitterGr", "uWelle", "uFa", "uFb", "uWechsel", "uZeit", "uKante", "uTod", "uMisch", "uTodOrt"]) licht.u[n] = gl.getUniformLocation(p, n) || gl.getUniformLocation(p, `${n}[0]`);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    licht.tex = { ort: [null, null, null, null], gitter: glTextur(gl.LINEAR, false), rausch: glTextur(gl.LINEAR, true) };
    gl.bindTexture(gl.TEXTURE_2D, licht.tex.rausch);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RN, RN, 0, gl.RGBA, gl.UNSIGNED_BYTE, rauschen());
    // Rechnet hier der Prozessor statt einer Grafikkarte? Dann von Anfang an gröber.
    try {
      const inf = gl.getExtension("WEBGL_debug_renderer_info");
      const name = String(gl.getParameter(inf ? inf.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
      licht.traege = /swiftshader|llvmpipe|software|basic render/i.test(name);
    } catch { licht.traege = false; }
    if (licht.traege && licht.guete > 0.5) licht.guete = 0.5;
    licht.ok = true;
    licht.w = 0;
  }

  const SCHNITT_PIXEL = 2.4e6;
  function schnittMessen() {
    if (!licht.ok) { if (schnitt && schnitt.width !== 2 && !licht.gl) schnitt.width = 2; return; }
    const k = Math.min(1, Math.sqrt(SCHNITT_PIXEL / Math.max(1, view.pw * view.ph))) * licht.guete;
    const w = Math.max(2, Math.round(view.pw * k)), h = Math.max(2, Math.round(view.ph * k));
    if (licht.w === w && licht.h === h) return;
    licht.w = w; licht.h = h;
    schnitt.width = w; schnitt.height = h;
  }

  // Wird es zäh, malt der Holzschnitt gröber, dann auch die Figuren. Bringt das
  // alles nichts (ein Handy im Stromsparmodus zeigt ohnehin nur 30 Bilder),
  // wird wieder fein gemalt. Und wo gar nichts hilft (kein Grafikchip), kommt
  // das gemalte Bild an seine Stelle – sobald es fertig ist (vorratTakt).
  const STUFEN_GL = [[1, 1], [0.78, 1], [0.61, 1], [0.5, 0.85], [0.5, 0.7]];
  function gueteTakt(now) {
    const d = licht.letzt ? now - licht.letzt : 0;
    licht.letzt = now;
    if (licht.geht || !d || d > 200 || document.hidden || licht.fest || state.phase === "ende") return;
    licht.mittel += (d - licht.mittel) * 0.07;
    licht.zaeh = licht.mittel > (licht.traege || !licht.ok ? 27 : 21) ? licht.zaeh + d : 0;
    if (licht.zaeh < 700) return;
    const mittel = licht.mittel;
    licht.zaeh = 0;
    licht.mittel = 16;
    if (!licht.ok) {
      if (licht.fein > 0.65) licht.fein *= 0.8;
      return;
    }
    if (licht.traege) {
      if (licht.guete > 0.35) licht.guete = 0.35; else licht.geht = true;
      return;
    }
    if (!licht.stufe) licht.anfang = mittel;
    if (licht.stufe < STUFEN_GL.length - 1) licht.stufe += 1;
    else if (mittel > licht.anfang * 0.88) { licht.stufe = 0; licht.fest = true; }
    else if (mittel > 48) { licht.fein = 1; licht.geht = true; return; }
    [licht.guete, licht.fein] = STUFEN_GL[licht.stufe];
  }
  // Das gemalte Bild steht: Der Holzschnitt aus dem Grafikchip geht.
  function lichtAus() {
    licht.ok = false; licht.aus = true; licht.geht = false;
    orte.arbeit = null; orte.ersatz = null;
    if (schnitt) { schnitt.width = 2; schnitt.height = 2; }
  }

  const wellenPx = new Float32Array(WELLEN_MAX * 4);
  function farbenPx(o) {
    const f = FARBEN[o];
    if (!f.px) f.px = new Float32Array([...f.tinte, ...f.schnee, ...f.licht, ...f.nebel, ...f.geist]);
    return f.px;
  }
  // Wie weit die Tinte am Schluss zusammengeschlagen ist (0–1).
  const todAnteil = () => (state.endet ? clamp((state.zeit - state.endet) * 1.7, 0, 1) : 0);

  function schnittMalen() {
    const gl = licht.gl, u = licht.u, T = licht.tex;
    const W = state.wechsel;
    const a = state.ort;
    ortSofort(a);
    if (W) ortSofort(W.von);
    gl.viewport(0, 0, licht.w, licht.h);
    gl.useProgram(licht.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.ort[a]); gl.uniform1i(u.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.ort[W ? W.von : a]); gl.uniform1i(u.uB, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.gitter);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (T.gw !== gitter.w || T.gh !== gitter.h) {
      T.gw = gitter.w; T.gh = gitter.h;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gitter.w, gitter.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, gitter.px);
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gitter.w, gitter.h, gl.RGBA, gl.UNSIGNED_BYTE, gitter.px);
    gl.uniform1i(u.uGitter, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.rausch); gl.uniform1i(u.uRausch, 3);
    gl.uniform2f(u.uGr, view.pw / view.m, view.ph / view.m);
    gl.uniform2f(u.uOf, -(view.ox + ruck.x) / view.m, -(view.oy + ruck.y) / view.m);
    gl.uniform2f(u.uGitterGr, gitter.w * ZELLE, gitter.h * ZELLE);
    wellenPx.fill(0);
    const still = ruhig() ? 0.45 : 1;
    for (let i = 0; i < state.wellen.length; i += 1) {
      const w = state.wellen[i];
      const leben = w.art === 1 ? 2.4 : 1.15;
      const k = Math.max(0, 1 - w.t / leben);
      wellenPx[i * 4] = QX(w.x, w.y); wellenPx[i * 4 + 1] = QY(w.x, w.y);
      wellenPx[i * 4 + 2] = w.r; wellenPx[i * 4 + 3] = w.kraft * k * (0.35 + 0.65 * k) * still;
    }
    gl.uniform4fv(u.uWelle, wellenPx);
    gl.uniform3fv(u.uFa, farbenPx(a));
    gl.uniform3fv(u.uFb, farbenPx(W ? W.von : a));
    gl.uniform1f(u.uMisch, W ? 1 : 0);
    gl.uniform3f(u.uWechsel, W ? QX(W.x, W.y) : 0, W ? QY(W.x, W.y) : 0, W ? wechselRadius() : 999);
    gl.uniform1f(u.uZeit, state.zeit % 1000);
    gl.uniform1f(u.uKante, clamp((0.72 / view.m) * (view.pw / licht.w) * 1.15, 0.03, 0.5));
    gl.uniform1f(u.uTod, todAnteil() * 0.8);
    gl.uniform2f(u.uTodOrt, QX(state.S.x, state.S.y), QY(state.S.x, state.S.y));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------------------------------------------------------------------------
  // Die Orte: je ein Bild von allem, was um den Platz herum steht
  // ---------------------------------------------------------------------------
  const orte = { masse: null, grund: [null, null, null, null], hell: [null, null, null, null], naechst: 0, arbeit: null, figur: 0, eilt: -1 };
  function orteVerwerfen() {
    orte.arbeit = null;
    orte.ersatz = null;
    orte.grund = [null, null, null, null];
    orte.hell = [null, null, null, null];
    if (licht.gl && licht.tex.ort) licht.tex.ort.forEach((t, i) => { if (t) { licht.gl.deleteTexture(t); licht.tex.ort[i] = null; } });
    orte.masse = view.cssW ? { w: view.cssW, h: view.cssH } : null;
    orte.naechst = state.zeit + 0.5;
  }
  const ORT_PIXEL = 2.6e6;
  // Die Umgebung eines Orts, durchsichtig, wo der Schnee liegt – in Häppchen.
  function* umgebungMalen(o) {
    const k0 = Math.min(1, Math.sqrt(ORT_PIXEL / (view.pw * view.ph)));
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(view.pw * k0));
    c.height = Math.max(2, Math.round(view.ph * k0));
    const k = c.getContext("2d");
    k.scale(c.width / view.cssW, c.height / view.cssH);
    yield* ortMalen(k, o);
    yield;
    const gl = licht.gl;
    const t = glTextur(gl.LINEAR, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    licht.tex.ort[o] = t;
    c.width = 1; c.height = 1;
  }
  // Ohne WebGL: derselbe Holzschnitt, einmal von Hand gerechnet, mit den
  // Fackeln als festem Licht – und ein zweites Mal der Schnee allein im vollen
  // Licht (hell). Daraus scheint er um den Trychler und in den Klangwellen durch.
  function* grundMalen(o) {
    const c = document.createElement("canvas");
    // So fein, wie die Leinwand ohne WebGL ist (view passt sich erst danach an).
    const dpr = feinheit(view.cssW, view.cssH, true), je = dpr / view.dpr, teiler = 2;
    c.width = Math.round(view.cssW * dpr); c.height = Math.round(view.cssH * dpr);
    const k = c.getContext("2d");
    const w = Math.ceil(c.width / teiler), h = Math.ceil(c.height / teiler);
    const ox = (view.ox * je) / teiler, oy = (view.oy * je) / teiler;
    const b = document.createElement("canvas");
    b.width = w; b.height = h;
    const kb = b.getContext("2d");
    const bild1 = kb.createImageData(w, h);
    const bild2 = kb.createImageData(w, h), px2 = bild2.data;
    const px = bild1.data, R = rauschen(), f = FARBEN[o], M = (view.m * je) / teiler;
    const lies = (x, y, i) => R[((Math.floor(y * RN) & (RN - 1)) * RN + (Math.floor(x * RN) & (RN - 1))) * 4 + i] / 255;
    const weich = (x, y, i) => {
      const u = x * RN - 0.5, v = y * RN - 0.5, a = Math.floor(u), c0 = Math.floor(v), fx = u - a, fy = v - c0;
      const q = (p, r) => R[((r & (RN - 1)) * RN + (p & (RN - 1))) * 4 + i] / 255;
      return (q(a, c0) * (1 - fx) + q(a + 1, c0) * fx) * (1 - fy) + (q(a, c0 + 1) * (1 - fx) + q(a + 1, c0 + 1) * fx) * fy;
    };
    const L = FACKELN[o].map((q) => [QX(q.x, q.y), QY(q.x, q.y)]);
    const kante = 0.9 / M;
    for (let y = 0; y < h; y += 1) {
      const qy = (y - oy) / M;
      if (y % 6 === 0) yield;
      for (let x = 0; x < w; x += 1) {
        const qx = (x - ox) / M;
        let warm = 0.03;
        for (const [lx, ly] of L) { const d = 1 - ((qx - lx) ** 2 + (qy - ly) ** 2) / 1100; if (d > 0) warm += d * d * 0.55; }
        const phi = qy * 0.36 + (weich(qx * 0.0105, qy * 0.0105, 0) - 0.5) * 7 + (weich(qx * 0.0105, qy * 0.0105, 1) - 0.5) * 1.5;
        const tri = Math.abs(phi - Math.floor(phi) - 0.5) * 2 + (lies(qx * 0.055, qy * 0.12, 0) - 0.5) * 0.6;
        const t = 0.1 + (weich(qx * 0.0105, qy * 0.0105, 2) - 0.5) * 0.5;
        const a = clamp((Math.min(t + warm * 0.95, 0.9) - tri + kante) / (2 * kante), 0, 1);
        const a2 = clamp((Math.min(t + 0.85, 0.92) - tri + kante) / (2 * kante), 0, 1);
        const hk = clamp(warm * 1.25, 0, 1);
        const i = (y * w + x) * 4;
        for (let j = 0; j < 3; j += 1) {
          px[i + j] = 255 * (f.tinte[j] + (f.schnee[j] + (f.licht[j] - f.schnee[j]) * hk - f.tinte[j]) * a);
          px2[i + j] = 255 * (f.tinte[j] + (f.licht[j] - f.tinte[j]) * a2);
        }
        px[i + 3] = 255; px2[i + 3] = 255;
      }
    }
    kb.putImageData(bild1, 0, 0);
    k.imageSmoothingEnabled = true;
    k.drawImage(b, 0, 0, w * teiler, h * teiler);
    k.scale(dpr, dpr);
    yield* ortMalen(k, o);
    yield;
    // Im hellen Bild steht nur der Schnee: Was rundherum steht, fällt heraus.
    const e = document.createElement("canvas");
    e.width = w; e.height = h;
    const ke = e.getContext("2d");
    ke.scale(dpr / teiler, dpr / teiler);
    yield* ortMalen(ke, o);
    kb.putImageData(bild2, 0, 0);
    kb.globalCompositeOperation = "destination-out";
    kb.drawImage(e, 0, 0);
    orte.hell[o] = { c: b, teiler: teiler / dpr, muster: g.createPattern(b, "no-repeat") };
    orte.grund[o] = c;
  }
  const ortDa = (o) => Boolean(licht.ok ? licht.tex.ort[o] : orte.grund[o]);
  // Jetzt sofort: für den Ort, der gerade gebraucht wird.
  function ortSofort(o) {
    if (ortDa(o)) return;
    const A = orte.arbeit && orte.arbeit.o === o ? orte.arbeit : { o, lauf: licht.ok ? umgebungMalen(o) : grundMalen(o) };
    orte.arbeit = null;
    while (!A.lauf.next().done) { /* weiter */ }
  }
  const ortGrund = (o) => { ortSofort(o); return orte.grund[o]; };
  // Die nächsten Orte entstehen im Voraus, je Bild ein paar Millisekunden –
  // und jede Figur wird einmal gemalt, bevor sie gebraucht wird.
  const FIGUREN = Object.entries({ irr: 8, hetz: 6, maske: 2, geiss: 4, bozen: 2 }).flatMap(([a, n]) => Array.from({ length: n }, (_, i) => [a, i]));
  function vorratTakt() {
    if (!view.pw || state.phase === "ende") return;
    if (orte.figur < FIGUREN.length) { geistBild(...FIGUREN[orte.figur]); orte.figur += 1; return; }
    if (licht.geht) {
      // Der Wechsel zum gemalten Bild: zuerst fertig malen, dann tauschen.
      if (!orte.ersatz) orte.ersatz = { o: state.ort, lauf: grundMalen(state.ort) };
      const bis = performance.now() + 5;
      while (performance.now() < bis) if (orte.ersatz.lauf.next().done) { lichtAus(); break; }
      return;
    }
    if (state.zeit < orte.naechst) return;
    if (!orte.arbeit) {
      const o = [state.ort, orte.eilt, 0, 1, 2, 3].find((i) => i >= 0 && !ortDa(i));
      if (o === undefined) { orte.naechst = state.zeit + 3; return; }
      orte.arbeit = { o, lauf: licht.ok ? umgebungMalen(o) : grundMalen(o) };
    }
    const bis = performance.now() + (state.phase === "bereit" ? 6 : 2.5);
    while (performance.now() < bis) if (orte.arbeit.lauf.next().done) { orte.arbeit = null; break; }
  }
