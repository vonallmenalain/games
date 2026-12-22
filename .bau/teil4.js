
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
    if (glas?.zuLangsam) { glas.weg?.(); glas = glasGemalt(leinwand("kal-glas")); }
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
  // geschliffenem Glas) und Zierat (Glasperlen, Blätter, Drahtranken). Darin
  // stehen keine Farben, sondern Anteile: rot, grün, blau heisst, wie viel
  // von drei Farben der Stufe an dieser Stelle leuchtet. So trägt dasselbe
  // Bild jede Palette und bleibt auch verkleinert und verwischt richtig. Der
  // vierte Wert: bei den Scherben, welche es ist (für das Zerbrechen), beim
  // Zierat, ob dort etwas liegt. Beide sind nahtlos kachelbar.
  // ---------------------------------------------------------------------------
  const KACHEL = 1024;

  function malflaeche(gr) {
    const c = document.createElement("canvas");
    c.width = gr; c.height = gr;
    return c.getContext("2d", { willReadFrequently: true });
  }
  const g8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  // Ein Anteil-Tripel mal Helligkeit als Farbe.
  const anteil = (w, h, a = 1) => `rgba(${g8(w[0] * h)}, ${g8(w[1] * h)}, ${g8(w[2] * h)}, ${a})`;
  // Farbe und viertes Feld zusammen: Bildpunkte, wie WebGL sie will.
  function vereint(k, k4, gr) {
    const a = k.getImageData(0, 0, gr, gr), b = k4.getImageData(0, 0, gr, gr).data;
    for (let i = 0; i < b.length; i += 4) a.data[i + 3] = b[i];
    return a;
  }

  function scherbenMalen(gr = KACHEL) {
    const k = malflaeche(gr), k4 = malflaeche(gr);
    const z = kern.wuerfel(20261222);
    k.fillStyle = "#000";
    k.fillRect(0, 0, gr, gr);
    const N = 7, z0 = gr / N;
    const P = [];
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) P.push({ x: (i + 0.1 + 0.8 * z()) * z0, y: (j + 0.1 + 0.8 * z()) * z0, i, j });
    const FARBEN = [[1, 0, 0], [0.9, 0.1, 0], [1, 0, 0.12], [0, 1, 0], [0.12, 0.9, 0], [0, 1, 0.1], [0, 0, 1], [0.35, 0, 0.75], [0.55, 0.55, 0.1]];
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
      zellen.push({ p, poly, nr: 20 + Math.floor(z() * 230), farbe: FARBEN[Math.floor(z() * FARBEN.length)], hell: 80 + 130 * z(), w: z() * TAU, schliff: z(), fx: 0.36 * (z() - 0.5) * z0, fy: 0.36 * (z() - 0.5) * z0, saat: Math.floor(z() * 1e9) });
    }
    const weg = (kk, poly, ox, oy) => { kk.beginPath(); poly.forEach(([x, y], i) => (i ? kk.lineTo(x + ox, y + oy) : kk.moveTo(x + ox, y + oy))); kk.closePath(); };
    const ueberall = (Z, tu) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of Z.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (const oy of [-gr, 0, gr]) for (const ox of [-gr, 0, gr]) if (x1 + ox > -12 && x0 + ox < gr + 12 && y1 + oy > -12 && y0 + oy < gr + 12) tu(ox, oy);
    };
    for (const Z of zellen) ueberall(Z, (ox, oy) => {
      weg(k4, Z.poly, ox, oy);
      k4.fillStyle = `rgb(${Z.nr}, ${Z.nr}, ${Z.nr})`;
      k4.fill();
      const cx = Z.p.x + Z.fx + ox, cy = Z.p.y + Z.fy + oy;
      const dx = Math.cos(Z.w) * z0 * 0.75, dy = Math.sin(Z.w) * z0 * 0.75;
      const lg = k.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      lg.addColorStop(0, anteil(Z.farbe, Z.hell * 1.5));
      lg.addColorStop(1, anteil(Z.farbe, Z.hell * 0.3));
      k.save();
      weg(k, Z.poly, ox, oy);
      k.fillStyle = lg;
      k.fill();
      k.clip();
      const n = Z.poly.length;
      if (Z.schliff > 0.4) {
        // Geschliffen: Facetten von der Mitte zu den Kanten, jede anders hell.
        const t = Z.schliff > 0.72 ? 0 : 0.5;
        for (let a = 0; a < n; a += 1) {
          const A = Z.poly[a], B = Z.poly[(a + 1) % n];
          const w = Math.atan2((A[1] + B[1]) / 2 - Z.p.y, (A[0] + B[0]) / 2 - Z.p.x);
          k.beginPath();
          k.moveTo(A[0] + ox, A[1] + oy);
          k.lineTo(B[0] + ox, B[1] + oy);
          k.lineTo(cx + (B[0] + ox - cx) * t, cy + (B[1] + oy - cy) * t);
          k.lineTo(cx + (A[0] + ox - cx) * t, cy + (A[1] + oy - cy) * t);
          k.closePath();
          k.fillStyle = anteil(Z.farbe, Z.hell * (0.8 + 0.72 * Math.cos(w - Z.w)));
          k.fill();
        }
      } else {
        // Gegossen: Schlieren und ein paar Bläschen.
        const r = kern.wuerfel(Z.saat);
        for (let a = 0; a < 7; a += 1) {
          const x = Z.p.x + ox + (r() - 0.5) * z0 * 1.2, y = Z.p.y + oy + (r() - 0.5) * z0 * 1.2, rr = z0 * (0.14 + 0.4 * r());
          const rg = k.createRadialGradient(x, y, 0, x, y, rr);
          const h = Z.hell * (0.3 + 1.5 * r());
          rg.addColorStop(0, anteil(Z.farbe, h, 0.8)); rg.addColorStop(0.8, anteil(Z.farbe, h, 0.3)); rg.addColorStop(1, anteil(Z.farbe, h, 0));
          k.fillStyle = rg;
          k.fillRect(x - rr, y - rr, 2 * rr, 2 * rr);
        }
      }
      // Die Kante: angeschliffen, auf der Lichtseite hell, gegenüber dunkel.
      k.globalCompositeOperation = "lighter";
      for (let a = 0; a < n; a += 1) {
        const A = Z.poly[a], B = Z.poly[(a + 1) % n];
        const nx = (A[1] + B[1]) / 2 - Z.p.y, mx = (A[0] + B[0]) / 2 - Z.p.x;
        const l = Math.cos(Math.atan2(nx, mx) + 2.3);
        if (l <= 0) continue;
        k.beginPath(); k.moveTo(A[0] + ox, A[1] + oy); k.lineTo(B[0] + ox, B[1] + oy);
        k.lineWidth = gr * 0.021; k.strokeStyle = anteil([Z.farbe[0] * 0.7 + 0.12, Z.farbe[1] * 0.7 + 0.12, Z.farbe[2] * 0.7 + 0.2], 190 * l); k.stroke();
      }
      k.restore();
    });
    // Die Fugen.
    k.lineJoin = "round";
    for (const Z of zellen) ueberall(Z, (ox, oy) => {
      weg(k, Z.poly, ox, oy);
      k.strokeStyle = "rgba(0, 0, 0, 0.55)"; k.lineWidth = gr * 0.0095; k.stroke();
      k.strokeStyle = "#000"; k.lineWidth = gr * 0.0048; k.stroke();
    });
    return vereint(k, k4, gr);
  }

  function zieratMalen(gr = KACHEL) {
    const k = malflaeche(gr), k4 = malflaeche(gr);
    const z = kern.wuerfel(7719);
    for (const kk of [k, k4]) { kk.fillStyle = "#000"; kk.fillRect(0, 0, gr, gr); }
    const FARBEN = [[1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, 1], [0.1, 1, 0]];
    const orte = [];
    for (let v = 0; v < 1500 && orte.length < 40; v += 1) {
      const r = gr * (orte.length < 9 ? 0.062 + 0.02 * z() : 0.012 + 0.032 * z());
      const x = z() * gr, y = z() * gr;
      let frei = true;
      for (const o of orte) {
        let dx = Math.abs(o.x - x), dy = Math.abs(o.y - y);
        dx = Math.min(dx, gr - dx); dy = Math.min(dy, gr - dy);
        if (dx * dx + dy * dy < (o.r + r) * (o.r + r) * 1.15) { frei = false; break; }
      }
      if (frei) orte.push({ x, y, r, art: orte.length < 9 ? orte.length % 3 : 3 + Math.floor(z() * 3), farbe: FARBEN[Math.floor(z() * FARBEN.length)], w: z() * TAU, n: 6 + Math.floor(z() * 5) });
    }
    const voll = (o, tu) => {
      for (const oy of [-gr, 0, gr]) for (const ox of [-gr, 0, gr]) {
        const x = o.x + ox, y = o.y + oy, rr = o.r * 2.4;
        if (x < -rr || x > gr + rr || y < -rr || y > gr + rr) continue;
        for (const kk of [k, k4]) { kk.save(); kk.translate(x, y); kk.rotate(o.w); }
        tu();
        for (const kk of [k, k4]) kk.restore();
      }
    };
    const decken = (weg, a = 1) => { k4.fillStyle = `rgba(255, 255, 255, ${a})`; weg(k4); k4.fill(); };
    // Drahtranken: eine Schnecke mit Perlchen, blass und fein. Gespiegelt
    // wird daraus Spitze.
    for (let i = 0; i < 22; i += 1) {
      const o = { x: z() * gr, y: z() * gr, r: gr * (0.05 + 0.055 * z()), w: z() * TAU };
      const s = z() < 0.5 ? 1 : -1, blau = z() < 0.35;
      voll(o, () => {
        const weg = (kk) => {
          kk.beginPath();
          for (let t = 0; t <= 60; t += 1) { const u = t / 60, w = s * u * 9.5, r = o.r * (1.9 - 1.75 * Math.pow(u, 0.55)); kk.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
        };
        k.lineCap = "round"; k4.lineCap = "round";
        weg(k); k.lineWidth = gr * 0.0062; k.strokeStyle = blau ? "rgb(210, 0, 60)" : "rgb(20, 225, 40)"; k.stroke();
        weg(k4); k4.lineWidth = gr * 0.0062; k4.strokeStyle = "#fff"; k4.stroke();
        for (let t = 0; t < 5; t += 1) {
          const u = 0.02 + t * 0.09, w = s * u * 9.5, r = o.r * (1.9 - 1.75 * Math.pow(u, 0.55)) + gr * 0.009, x = Math.cos(w) * r, y = Math.sin(w) * r, q = gr * (0.0085 - t * 0.0009);
          for (const kk of [k, k4]) { kk.beginPath(); kk.arc(x, y, q, 0, TAU); }
          k.fillStyle = "rgb(60, 255, 60)"; k.fill(); k4.fillStyle = "#fff"; k4.fill();
        }
      });
    }
    for (const o of orte) voll(o, () => {
      const r = o.r, F = o.farbe;
      if (o.art === 0) {
        // Eine Butzenscheibe: dickes Glas, in Ringen gegossen.
        decken((kk) => { kk.beginPath(); kk.arc(0, 0, r, 0, TAU); });
        const rg = k.createRadialGradient(-r * 0.12, -r * 0.1, 0, 0, 0, r);
        for (const [t, h] of [[0, 250], [0.16, 120], [0.24, 190], [0.42, 70], [0.5, 150], [0.68, 55], [0.77, 135], [0.9, 60], [0.96, 235], [1, 60]]) rg.addColorStop(t, anteil(F, h));
        k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      } else if (o.art === 1) {
        // Eine Blüte aus geschliffenen Blättern.
        for (let i = 0; i < o.n; i += 1) {
          for (const kk of [k, k4]) { kk.save(); kk.rotate((i / o.n) * TAU); }
          const b = r * 1.9 / o.n;
          for (const s of [1, -1]) {
            const weg = (kk) => { kk.beginPath(); kk.moveTo(r * 0.14, 0); kk.quadraticCurveTo(r * 0.62, s * b * 1.5, r * 1.08, 0); kk.closePath(); };
            const lg = k.createLinearGradient(r * 0.1, 0, r * 1.08, 0);
            lg.addColorStop(0, anteil(F, s > 0 ? 60 : 30)); lg.addColorStop(1, anteil(F, s > 0 ? 255 : 130));
            weg(k); k.fillStyle = lg; k.fill(); decken(weg);
          }
          for (const kk of [k, k4]) kk.restore();
        }
        for (const kk of [k, k4]) { kk.beginPath(); kk.arc(0, 0, r * 0.17, 0, TAU); }
        k.fillStyle = "rgb(30, 255, 30)"; k.fill(); k4.fillStyle = "#fff"; k4.fill();
      } else if (o.art === 2) {
        // Ein Brillant.
        const n = 8, E = (rr, i) => [Math.cos((i / n) * TAU) * rr, Math.sin((i / n) * TAU) * rr];
        decken((kk) => { kk.beginPath(); for (let i = 0; i < n; i += 1) kk.lineTo(...E(r, i)); kk.closePath(); });
        for (let i = 0; i < n; i += 1) {
          const l = 0.5 + 0.5 * Math.cos((i / n) * TAU * 1 + 1);
          for (const [A, B, C, h] of [[E(r, i), E(r, i + 1), E(r * 0.55, i + 0.5), 40 + 200 * l], [E(r, i), E(r * 0.55, i + 0.5), E(r * 0.55, i - 0.5), 60 + 190 * (1 - l)], [E(r * 0.55, i - 0.5), E(r * 0.55, i + 0.5), [0, 0], 110 + 120 * ((i % 2) + l) / 2]]) {
            k.beginPath(); k.moveTo(...A); k.lineTo(...B); k.lineTo(...C); k.closePath(); k.fillStyle = anteil(F, h); k.fill(); k.strokeStyle = anteil(F, h); k.lineWidth = 0.7; k.stroke();
          }
        }
        k.strokeStyle = "rgba(40, 200, 40, 0.8)"; k.lineWidth = gr * 0.0025; k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...E(r, i)); k.closePath(); k.stroke();
      } else if (o.art === 3) {
        // Eine Glasperle.
        decken((kk) => { kk.beginPath(); kk.arc(0, 0, r, 0, TAU); });
        const rg = k.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r);
        rg.addColorStop(0, "rgb(150, 255, 150)"); rg.addColorStop(0.2, anteil(F, 235)); rg.addColorStop(0.72, anteil(F, 70)); rg.addColorStop(0.93, anteil(F, 230)); rg.addColorStop(1, anteil(F, 90));
        k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      } else if (o.art === 4) {
        // Ein Blatt aus zwei Bögen.
        for (const s of [1, -1]) {
          const weg = (kk) => { kk.beginPath(); kk.moveTo(-r * 1.5, 0); kk.quadraticCurveTo(0, s * r * 1.05, r * 1.5, 0); kk.closePath(); };
          const lg = k.createLinearGradient(-r * 1.5, 0, r * 1.5, 0);
          lg.addColorStop(0, anteil(F, s > 0 ? 255 : 120)); lg.addColorStop(1, anteil(F, s > 0 ? 90 : 30));
          weg(k); k.fillStyle = lg; k.fill(); decken(weg);
        }
      } else {
        // Ein gedrehter Glasstab.
        const l = r * 1.7, b = r * 0.26;
        decken((kk) => { kk.beginPath(); kk.rect(-l, -b, 2 * l, 2 * b); });
        k.save(); k.beginPath(); k.rect(-l, -b, 2 * l, 2 * b); k.clip();
        for (let i = -1; i < 13; i += 1) {
          const x = -l + (i * 2 * l) / 12;
          k.beginPath(); k.moveTo(x, -b); k.lineTo(x + l / 6, -b); k.lineTo(x + l / 6 - b, b); k.lineTo(x - b, b); k.closePath();
          k.fillStyle = i % 2 ? anteil(F, 235) : "rgb(20, 150, 20)"; k.fill();
        }
        const lg = k.createLinearGradient(0, -b, 0, b);
        lg.addColorStop(0, "rgba(0, 0, 0, 0.6)"); lg.addColorStop(0.35, "rgba(0, 0, 0, 0)"); lg.addColorStop(1, "rgba(0, 0, 0, 0.75)");
        k.fillStyle = lg; k.fillRect(-l, -b, 2 * l, 2 * b);
        k.restore();
      }
    });
    return vereint(k, k4, gr);
  }

  // Eine Farbe als drei Zahlen 0 … 1.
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
uniform vec4 uAlt, uNeu;      // Sektor des Musters (Winkel), Winkel der ersten Achse, Grösse der Scherben, Zierat
uniform vec3 uA[5];
uniform vec3 uN[5];
uniform vec4 uDreh;           // Winkel des Glases, des Zierats; ihr Versatz
uniform vec4 uLicht;          // im Rund, aussen, Schärfe, Rot
uniform vec4 uFront;          // wo die Verwandlung gerade ist, wie hell; Bruch: wie weit
uniform vec4 uPerle;          // die Perle im Sektor der Spiegel, wie stark sie leuchtet, halber Winkel dieses Sektors
uniform vec4 uPuls;           // ein Stein: Ort im Sektor, Halbmesser, Stärke
const vec2 N30 = vec2(-0.5, 0.8660254);
vec2 sechseck(vec2 q) { q = abs(q); q -= 2.0 * max(0.0, dot(q, N30)) * N30; q.y = abs(q.y); return q; }
vec2 viereck(vec2 q) { q = abs(q); return q.y > q.x ? q.yx : q; }
void main() {
  vec2 p = (gl_FragCoord.xy - uMitte) / uRad;
  float r = length(p);
  float alt = step(uFront.x, r);
  vec4 A = mix(uNeu, uAlt, alt);
  float wp = atan(p.y, p.x) - A.y;
  float s = A.x;
  float w = mod(wp, 2.0 * s);
  w = s - abs(w - s);
  vec2 q = r * vec2(cos(w), sin(w));
  float rund = smoothstep(1.03, 1.0, r);
  // Ausserhalb des Rings stehen Spiegel im Dreieck: Das Muster wiederholt
  // sich in alle Richtungen, wie im Rohr eines echten Kaleidoskops.
  if (r > 1.0) {
    q = r * vec2(cos(wp), sin(wp));
    if (s > 0.5 && s < 0.6) {
      for (int i = 0; i < 4; i++) { q = sechseck(q); q.x = 0.66 - abs(q.x - 0.66); }
      q = sechseck(q);
    } else {
      for (int i = 0; i < 4; i++) { q = viereck(q); q.x = 0.72 - abs(q.x - 0.72); }
      q = viereck(q);
    }
    q *= 1.12;
  }
  float c1 = cos(uDreh.x), s1 = sin(uDreh.x), c2 = cos(uDreh.y), s2 = sin(uDreh.y);
  vec2 u1 = vec2(c1 * q.x - s1 * q.y, s1 * q.x + c1 * q.y) * A.z + uDreh.z + alt * 0.37;
  vec2 u2 = vec2(c2 * q.x - s2 * q.y, s2 * q.x + c2 * q.y) * A.z + uDreh.w - alt * 0.21;
  vec2 u3 = vec2(c2 * q.x + s2 * q.y, c2 * q.y - s2 * q.x) * A.z * 0.55 + uDreh.wz;
  float weich = rund * uLicht.z;
  vec4 a = texture2D(uT1, u1, weich);
  vec3 g = texture2D(uT1, u1, 5.0).rgb;
  vec4 b = texture2D(uT2, u2, weich);
  vec3 l = texture2D(uT1, u3, 3.0).rgb;
  vec3 f0 = mix(uN[0], uA[0], alt), f1 = mix(uN[1], uA[1], alt), f2 = mix(uN[2], uA[2], alt), f3 = mix(uN[3], uA[3], alt), f4 = mix(uN[4], uA[4], alt);
  // Das Licht dahinter wandert.
  float schein = dot(l, vec3(1.35));
  schein = 0.12 + 1.9 * schein * schein;
  // Tief in den Farben, hell in den Kanten: Glas, durch das Licht fällt.
  a.rgb *= 0.25 + 2.1 * a.rgb;
  b.rgb *= 0.3 + 1.5 * b.rgb;
  float glanz = max(a.r, max(a.g, a.b));
  vec3 c = (a.r * f1 + a.g * f3 + a.b * f2) * 1.45 * schein + glanz * glanz * glanz * 0.05 * schein * f4;
  vec3 d = (b.r * f2 + b.g * f4 + b.b * f1) * (0.35 + 0.95 * schein);
  c = mix(c, d, b.a * A.w);
  c += (g.r * f1 + g.g * f3 + g.b * f2) * 0.13 * schein + f0 * 0.018;
  float innen = uLicht.x * (0.42 + 0.75 * r * r);
  float aussen = uLicht.y * 1.9 * exp(-0.95 * (r - 0.8));
  float hell = mix(aussen, innen, rund);
  // Die Perlen leuchten durchs Glas – im Sektor der echten Spiegel gerechnet.
  float t = uPerle.w;
  w = mod(wp, 2.0 * t);
  w = t - abs(w - t);
  q = r * vec2(cos(w), sin(w));
  vec2 e = q - uPerle.xy;
  float ee = dot(e, e);
  hell += uPerle.z * exp(-ee * 42.0) * rund;
  float dd = length(q - uPuls.xy) - uPuls.z;
  hell += uPuls.w * exp(-dd * dd * 170.0);
  // Bricht das Glas, fällt Scherbe um Scherbe heraus, von der Perle aus.
  float los = a.a * 0.5 + clamp(sqrt(ee) * 0.45, 0.0, 0.5);
  float weg = smoothstep(los, los + 0.03, uFront.z) * step(0.001, uFront.z);
  hell += (1.0 - weg) * smoothstep(los - 0.1, los, uFront.z) * 1.2 * step(0.001, uFront.z);
  hell *= 1.0 - 0.97 * weg;
  c *= hell;
  // Die Front der Verwandlung: ein Reif aus Licht.
  float fr = (r - uFront.x) * 7.0;
  c += (0.3 * vec3(1.0, 0.86, 0.6) + 2.2 * c) * uFront.y * exp(-fr * fr);
  c.r += uLicht.w * 0.2 * exp(-ee * 9.0);
  // Licht rechnet geradeaus, das Auge nicht: Schultern, dann Wurzel.
  // Schultern auf der hellsten Farbe: So bleibt tiefes Rot tiefes Rot.
  float m = max(c.r, max(c.g, c.b)) + 0.0001;
  c *= mix((1.0 - exp(-1.5 * m)) / m, 1.0 / (0.7 + 0.8 * m), 0.35);
  c += 0.06 * max(0.0, m - 1.2);
  gl_FragColor = vec4(sqrt(c), 1.0);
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
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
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
    // Glas gröber (es ist ohnehin weich), dann malt es nur jedes zweite oder
    // dritte Bild; reicht auch das nicht (keine Grafikkarte), kommt mit der
    // nächsten Runde das gemalte Glas (glasGemalt).
    const guete = { f: 1, mittel: 1 / 60, zaeh: 0, jedes: 1, n: 0, fest: 0 };
    let verloren = false;
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); verloren = true; });
    cv.addEventListener("webglcontextrestored", () => { if (api.zuLangsam) return; try { bauen(); verloren = false; api.messen(); } catch { /* bleibt dunkel */ } });
    const api = Object.assign(G, {
      canvas: cv, art: "webgl", stufe: guete, zuLangsam: false,
      weg() { verloren = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); },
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
        if (guete.f > 0.36) { guete.f *= 0.72; api.messen(); } else if (guete.jedes < 3) guete.jedes += 1; else api.zuLangsam = true;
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
        gl.uniform4f(u.uNeu, musterSektor(st), an, gn.gross, gn.zier);
        gl.uniform4f(u.uAlt, musterSektor(al), aa, ga.gross, ga.zier);
        gn.f.forEach((h, i) => farbN.set(lichtVon(h), i * 3));
        ga.f.forEach((h, i) => farbA.set(lichtVon(h), i * 3));
        gl.uniform3fv(u.uN, farbN);
        gl.uniform3fv(u.uA, farbA);
        gl.uniform4f(u.uDreh, G.w1, G.w2, G.o1, G.o2);
        gl.uniform4f(u.uLicht, G.innen, G.aussen, G.weich, G.rot);
        gl.uniform4f(u.uFront, G.front, G.frontHell, G.bruchU, 0);
        const p = falte(state.ox, state.oy, st.k, an);
        gl.uniform4f(u.uPerle, p.x, p.y, G.schein, Math.PI / st.k);
        const q = falte(G.px, G.py, st.k, an);
        gl.uniform4f(u.uPuls, q.x, q.y, G.pr, G.ps);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    });
    return api;
  }

  const zahlenMerk = new Map();
  function zahlenVon(hex) { let z = zahlenMerk.get(hex); if (!z) { z = zahlen(hex); zahlenMerk.set(hex, z); } return z; }

  // Dieselbe Farbe als Licht (für den Shader).
  const lichtMerk = new Map();
  function lichtVon(hex) { let z = lichtMerk.get(hex); if (!z) { z = zahlen(hex).map((v) => Math.pow(v, 2.1)); lichtMerk.set(hex, z); } return z; }

  // Wie oft sich das Muster im Rund spiegelt: mindestens so oft wie die
  // Perlen, und immer in denselben Achsen – bei einem oder zwei Spiegeln
  // aber öfter, sonst wäre es kein Kaleidoskop.
  const musterSektor = (st) => Math.PI / (st.k === 4 ? 8 : st.k === 3 ? 6 : st.n % 2 ? 6 : 8);

  // Was sich am Glas bewegt – für beide Arten gleich.
  function glasZustand() {
    const G = {
      u: 1, w1: 1.1, w2: 0.4, o1: 0.31, o2: 0.62, innen: 0.9, aussen: 1, weich: 0, front: 99, frontHell: 0, rot: 0, schein: 0.5,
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
        if (u < 1) { const v = clamp(u / 0.72, 0, 1), c1 = 1.5, h = v - 1; G.dreh = (ruhig() ? 0.5 : 2.3) * (1 + (c1 + 1) * h * h * h + c1 * h * h); }
        G.w1 = G.basis + G.dreh;
        G.w2 = -G.basis * 0.7 - G.dreh * 0.8 + 0.4;
        G.o1 = 0.31 + 0.12 * Math.sin(state.zeit * 0.05 + G.basis * 0.3);
        G.o2 = 0.62 + 0.14 * Math.cos(state.zeit * 0.043 + G.basis * 0.4);
        G.front = u < 1 ? 3.1 * Math.pow(clamp((u - 0.08) / 0.62, 0, 1), 1.5) : 99;
        G.frontHell = u < 1 ? clamp(u * 12, 0, 1) * clamp((1 - u) * 5, 0, 1) : 0;
        // Wie hell das Glas im Rund ist: vor dem Start und bei der
        // Verwandlung voll, im Spiel gedämpft; geht das Licht aus, dunkler.
        const L = S ? clamp(S.licht / S.st.licht, 0, 1) : 1;
        let ziel = 0.18 * (glasVon(S?.st.n || 1).still || 1) * (0.3 + 0.7 * sanft(L * 2.4));
        if (state.phase === "bereit") ziel = 0.95;
        if (u < 1) ziel = 0.24 + 0.8 * sanft(u * 9) * sanft((1 - u) * 3);
        if (state.endet) ziel = state.grund === "dunkel" ? 0 : 0.42;
        G.innen += (ziel - G.innen) * Math.min(1, dt * (u < 1 ? 20 : 9));
        // Im Spiel steht das Glas im Rund leicht unscharf: Scharf ist nur, was zählt.
        const wz = state.phase === "bereit" || u < 1 ? 0 : 2.5;
        G.weich += (wz - G.weich) * Math.min(1, dt * 7);
        const az = state.endet && state.grund === "dunkel" ? 0.05 : state.phase === "bereit" || u < 1 ? 1 : 0.28 * (0.3 + 0.7 * sanft(L * 2.4));
        G.aussen += (az - G.aussen) * Math.min(1, dt * 4);
        const sz = state.phase === "ende" || state.endet ? 0 : 0.27;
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
    let anteile = null;
    function kachelMalen(farben) {
      const gr = 512;
      anteile ||= { a: scherbenMalen(gr), e: zieratMalen(gr).data };
      const s0 = anteile.a.data, e = anteile.e, aus = k.createImageData(gr, gr), D = aus.data;
      const F = farben.f.map((h) => zahlen(h).map((v) => Math.pow(v, 2.1)));
      for (let i = 0; i < D.length; i += 4) {
        const m = (e[i + 3] / 255) * farben.zier;
        const q = (w, u, x) => { const y = w / 255; return y * (u + x * y); };
        const a0 = q(s0[i], 0.25, 2.1), a1 = q(s0[i + 1], 0.25, 2.1), a2 = q(s0[i + 2], 0.25, 2.1), b0 = q(e[i], 0.3, 1.5), b1 = q(e[i + 1], 0.3, 1.5), b2 = q(e[i + 2], 0.3, 1.5);
        for (let j = 0; j < 3; j += 1) {
          const c = (a0 * F[1][j] + a1 * F[3][j] + a2 * F[2][j]) * 1.7, z = b0 * F[2][j] + b1 * F[4][j] + b2 * F[1][j];
          const v = c * (1 - m) + z * m + F[0][j] * 0.018;
          D[i + j] = Math.min(255, Math.sqrt(1 - Math.exp(-1.5 * v)) * 255);
        }
        D[i + 3] = 255;
      }
      const c2 = document.createElement("canvas");
      c2.width = gr; c2.height = gr;
      c2.getContext("2d").putImageData(aus, 0, 0);
      return c2;
    }
    // Bei der Verwandlung steht zuerst noch das alte Muster, dann das neue.
    const dran = () => (G.u < 0.3 && state.S.alt ? state.S.alt : state.S.st);
    function malen() {
      const st = dran();
      const key = `${st.n}:${view.cssW}x${view.cssH}`;
      if (key === gemalt) return;
      gemalt = key;
      const farben = glasVon(st.n);
      kachel = kachelMalen(farben);
      const rad = 1.03 * Math.hypot(Math.max(view.cx, view.cssW - view.cx), Math.max(view.cy, view.cssH - view.cy));
      const d = Math.min(900, Math.round(rad * 2));
      cv.width = d; cv.height = d;
      cv.style.width = `${rad * 2}px`; cv.style.height = `${rad * 2}px`;
      cv.style.left = `${view.cx - rad}px`; cv.style.top = `${view.cy - rad}px`;
      const s = musterSektor(st), kv = Math.round(Math.PI / s);
      const muster = k.createPattern(kachel, "repeat");
      for (let i = 0; i < 2 * kv; i += 1) {
        k.save();
        k.translate(d / 2, d / 2);
        k.rotate(-(i % 2 ? i + 1 : i) * s);
        if (i % 2) k.scale(1, -1);
        k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, d, -s - 0.004, 0.004); k.closePath();
        k.clip();
        k.rotate(1.1);
        const m = (0.76 * K.R * view.s * (d / (2 * rad))) / (256 * farben.gross) * 0.5;
        k.scale(m, m);
        k.translate(-160, -160);
        k.fillStyle = muster;
        k.fillRect(-2600, -2600, 5200, 5200);
        k.restore();
      }
      // Im Rund gedämpft.
      const rg = k.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
      const e = (K.R * view.s) / rad;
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
        const st = dran(), u = G.u;
        const w = kern.achse(st, (st === state.S.st ? state.ot : state.S.altT) / 1000);
        const da = u < 0.3 ? 1 - sanft(u / 0.3) : sanft((u - 0.3) / 0.4);
        cv.style.transform = `rotate(${(-w - (u < 0.3 ? -1 : 1) * (1 - da) * 1.1).toFixed(4)}rad) scale(${(1 + 0.3 * (1 - da)).toFixed(3)})`;
        cv.style.opacity = (state.endet ? clamp(1 - G.bruchU, 0.04, 1) : clamp(0.45 + G.innen * 0.9, 0.2, 1) * (0.12 + 0.88 * da)).toFixed(3);
      },
    });
  }
