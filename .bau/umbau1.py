import re
p='.bau/teil4.js'; s=open(p).read()
a=s.index("  // ---------------------------------------------------------------------------\n  // Das Glas. Zwei Bilder")
b=s.index("  const zahlen = (hex)")
neu = r'''  // ---------------------------------------------------------------------------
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

'''
s=s[:a]+neu+s[b:]
# Shader
a=s.index("  const FRAG = `"); b=s.index("  const wbild = ")
frag = r'''  const FRAG = `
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
  float schein = 0.3 + 2.3 * dot(l, vec3(0.6));
  vec3 c = (a.r * f1 + a.g * f3 + a.b * f2) * 1.5 * schein;
  vec3 d = (b.r * f2 + b.g * f4 + b.b * f1) * (0.75 + 0.45 * schein);
  c = mix(c, d, b.a * A.w);
  c += (g.r * f1 + g.g * f3 + g.b * f2) * 0.42 + f0 * 0.05;
  float innen = uLicht.x * (0.42 + 0.75 * r * r);
  float aussen = uLicht.y * (1.22 - 0.36 * r);
  float hell = mix(max(aussen, 0.12 * uLicht.y), innen, rund);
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
  c = c * (1.0 + 0.12 * c) / (1.0 + 0.62 * c);
  gl_FragColor = vec4(sqrt(c), 1.0);
}`;

'''
s=s[:a]+frag+s[b:]
# Farben linear
s=s.replace("const zahlen = (hex) => [","// Eine Farbe als drei Zahlen 0 … 1.\n  const zahlen = (hex) => [")
s=s.replace("farbN.set(zahlenVon(h), i * 3)","farbN.set(lichtVon(h), i * 3)").replace("farbA.set(zahlenVon(h), i * 3)","farbA.set(lichtVon(h), i * 3)")
s=s.replace("  // Was sich am Glas bewegt","  // Dieselbe Farbe als Licht (für den Shader).\n  const lichtMerk = new Map();\n  function lichtVon(hex) { let z = lichtMerk.get(hex); if (!z) { z = zahlen(hex).map((v) => Math.pow(v, 2.1)); lichtMerk.set(hex, z); } return z; }\n\n  // Wie oft sich das Muster im Rund spiegelt: mindestens so oft wie die\n  // Perlen, und immer in denselben Achsen – bei einem oder zwei Spiegeln\n  // aber öfter, sonst wäre es kein Kaleidoskop.\n  const musterSektor = (st) => Math.PI / (st.k === 4 ? 8 : st.k === 3 ? 6 : st.n % 2 ? 6 : 8);\n\n  // Was sich am Glas bewegt",1)
s=s.replace("gl.uniform4f(u.uNeu, st.k, an,","gl.uniform4f(u.uNeu, musterSektor(st), an,").replace("gl.uniform4f(u.uAlt, al.k, aa,","gl.uniform4f(u.uAlt, musterSektor(al), aa,")
s=s.replace("gl.uniform4f(u.uLicht, G.innen, G.aussen, state.zeit * 0.9, G.rot);","gl.uniform4f(u.uLicht, G.innen, G.aussen, G.weich, G.rot);")
s=s.replace("gl.uniform3f(u.uPerle, p.x, p.y, G.schein);","gl.uniform4f(u.uPerle, p.x, p.y, G.schein, Math.PI / st.k);")
s=s.replace("gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bildchen);","gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);\n        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bildchen);")
s=s.replace("innen: 0.9, aussen: 1,","innen: 0.9, aussen: 1, weich: 0,")
s=s.replace("        const az = state.endet","        // Im Spiel steht das Glas im Rund leicht unscharf: Scharf ist nur, was zählt.\n        const wz = state.phase === \"bereit\" || u < 1 ? 0 : 2;\n        G.weich += (wz - G.weich) * Math.min(1, dt * 7);\n        const az = state.endet",1)
# 2D-Rückfall: Kachel aus Anteilen
a=s.index("    function kachelMalen(farben) {"); b=s.index("    function malen() {")
s=s[:a]+r'''    function kachelMalen(farben) {
      const gr = 512;
      const A = scherbenMalen(gr), d = A.data, e = zieratMalen(gr).data;
      const F = farben.f.map((h) => zahlen(h).map((v) => Math.pow(v, 2.1)));
      for (let i = 0; i < d.length; i += 4) {
        const m = (e[i + 3] / 255) * farben.zier;
        const a0 = d[i] / 255, a1 = d[i + 1] / 255, a2 = d[i + 2] / 255, b0 = e[i] / 255, b1 = e[i + 1] / 255, b2 = e[i + 2] / 255;
        for (let j = 0; j < 3; j += 1) {
          const c = (a0 * F[1][j] + a1 * F[3][j] + a2 * F[2][j]) * 1.7, z = b0 * F[2][j] + b1 * F[4][j] + b2 * F[1][j];
          const v = c * (1 - m) + z * m + F[0][j] * 0.06;
          d[i + j] = Math.min(255, Math.sqrt((v * (1 + 0.12 * v)) / (1 + 0.62 * v)) * 255);
        }
        d[i + 3] = 255;
      }
      const c2 = document.createElement("canvas");
      c2.width = gr; c2.height = gr;
      c2.getContext("2d").putImageData(A, 0, 0);
      return c2;
    }
'''+s[b:]
s=s.replace('''      const s = Math.PI / st.k;
      const muster''','''      const s = musterSektor(st), kv = Math.round(Math.PI / s);
      const muster''').replace("for (let i = 0; i < 2 * st.k; i += 1) {\n        k.save();\n        k.translate(d / 2, d / 2);","for (let i = 0; i < 2 * kv; i += 1) {\n        k.save();\n        k.translate(d / 2, d / 2);")
open(p,'w').write(s)
