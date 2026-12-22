  // ---------------------------------------------------------------------------
  // Die Netze: Figuren, Säulen und das Pferd, gebaut aus Drehkörpern und
  // Schläuchen – keine Datei, kein Bild.
  // ---------------------------------------------------------------------------
  // Der Stoff einer Ecke: Obsidian, Gold, Glut (die Augen), weisser Marmor.
  const STEIN = 0, GOLD = 1, GLUT = 2, WEISS = 3;

  function netzNeu() {
    const N = { p: [], n: [], m: [], b: [] };
    const ecke = (p, n, mat, ao, b) => {
      N.p.push(p[0], p[1], p[2]); N.n.push(n[0], n[1], n[2]); N.m.push(mat, ao); N.b.push(b ? b[0] : 0, b ? b[1] : 0, b ? b[2] : 1);
    };
    const drei = (a, b, c) => { ecke(...a); ecke(...b); ecke(...c); };
    N.drei = drei;
    N.vier = (a, b, c, d) => { drei(a, b, c); drei(a, c, d); };
    return N;
  }
  const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  // Ein Drehkörper aus seinem Umriss [[Radius, Höhe, Stoff?], …]. Knicke über
  // etwa 40° bleiben Kanten; in den Kehlen ist es dunkler (ao). rille: so viele
  // Kanneluren hat der Schaft zwischen den Höhen r0 und r1.
  function drehkoerper(N, U, seg = 20, { mat = STEIN, x = 0, z = 0, rille = 0, r0 = 0, r1 = 0 } = {}) {
    const n = U.length;
    const st = [];
    for (let i = 0; i < n - 1; i += 1) { const dx = U[i + 1][0] - U[i][0], dy = U[i + 1][1] - U[i][1]; const l = Math.hypot(dx, dy) || 1; st.push([dy / l, -dx / l]); }
    const ao = U.map(([r, y]) => { let g = r; for (const [q, v] of U) if (Math.abs(v - y) < 0.1) g = Math.max(g, q - Math.abs(v - y) * 0.6); return 0.5 + 0.5 * Math.min(1, (r + 0.02) / (g + 0.02)) ** 1.4; });
    const glatt = (i, seite) => {
      // Die Normale am Punkt i, gesehen vom Stück davor (−1) oder danach (0).
      const a = st[i + seite];
      const b = st[i + (seite ? 0 : -1)];
      if (!a) return b;
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    for (let i = 0; i < n - 1; i += 1) {
      const na = glatt(i, 0), nb = glatt(i + 1, -1);
      const stoff = U[i + 1][2] ?? mat;
      for (let k = 0; k < seg; k += 1) {
        const e = (j, q, nn) => {
          const w = (q / seg) * Math.PI * 2;
          let r = U[j][0];
          if (rille && U[j][1] >= r0 && U[j][1] <= r1) r *= 1 - 0.075 * Math.abs(Math.sin(w * rille / 2)) ** 0.6;
          const s = Math.sin(w), c = Math.cos(w);
          let wn = w;
          if (rille && U[j][1] >= r0 && U[j][1] <= r1) wn += Math.cos(w * rille / 2) * Math.sign(Math.sin(w * rille / 2)) * 0.5;
          return [[x + r * s, U[j][1], z + r * c], [nn[0] * Math.sin(wn), nn[1], nn[0] * Math.cos(wn)], stoff, ao[j]];
        };
        N.vier(e(i, k, na), e(i, k + 1, na), e(i + 1, k + 1, nb), e(i + 1, k, nb));
      }
    }
    return N;
  }

  function kugel(N, m, r, { mat = STEIN, seg = 10, ringe = 7, neig = 0, dreh = 0, ao = 1, b = null } = {}) {
    const cn = Math.cos(neig), sn = Math.sin(neig), cd = Math.cos(dreh), sd = Math.sin(dreh);
    const e = (i, k) => {
      const t = (i / ringe) * Math.PI, w = (k / seg) * Math.PI * 2;
      const n = [Math.sin(t) * Math.sin(w), Math.cos(t), Math.sin(t) * Math.cos(w)];
      const lage = (v) => {
        const x1 = v[0] * cn - v[1] * sn, y1 = v[0] * sn + v[1] * cn;       // um z gekippt
        return [x1 * cd + v[2] * sd, y1, -x1 * sd + v[2] * cd];
      };
      const p = lage([n[0] * r[0], n[1] * r[1], n[2] * r[2]]);
      return [[m[0] + p[0], m[1] + p[1], m[2] + p[2]], norm3(lage([n[0] / r[0], n[1] / r[1], n[2] / r[2]])), mat, ao, b];
    };
    for (let i = 0; i < ringe; i += 1) for (let k = 0; k < seg; k += 1) N.vier(e(i, k), e(i + 1, k), e(i + 1, k + 1), e(i, k + 1));
    return N;
  }

  // Ein Quader, um die Hochachse gedreht (dreh).
  function quader(N, m, h, { mat = STEIN, dreh = 0, ao = 1, kipp = 0 } = {}) {
    const cd = Math.cos(dreh), sd = Math.sin(dreh), ck = Math.cos(kipp), sk = Math.sin(kipp);
    const lage = ([x, y, z]) => { const x1 = x * ck - y * sk, y1 = x * sk + y * ck; return [x1 * cd + z * sd, y1, -x1 * sd + z * cd]; };
    const S = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (const [n, u, v] of S) {
      const e = (a, b) => { const q = lage([0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) * h[i])); return [[m[0] + q[0], m[1] + q[1], m[2] + q[2]], lage(n), mat, ao]; };
      N.vier(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1));
    }
    return N;
  }

  // Ein Schlauch in der Ebene des Pferdes: Punkte [x, y, z, rx, ry], glatt
  // verbunden. knochen(t) sagt, an welchen zwei Knochen er wo hängt.
  function schlauch(N, P, { seg = 12, fein = 3, mat = WEISS, knochen = null, ao = null, zu = true } = {}) {
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const Q = [];
    for (let i = 0; i < P.length - 1; i += 1) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < fein; k += 1) Q.push([0, 1, 2, 3, 4].map((j) => cr(a[j], b[j], c[j], d[j], k / fein)));
    }
    Q.push(P[P.length - 1]);
    if (zu) {
      const kappe = (a, b) => { const r = Math.min(a[3], a[4]) * 0.75; const v = norm3([a[0] - b[0], a[1] - b[1], a[2] - b[2]]); return [a[0] + v[0] * r, a[1] + v[1] * r, a[2] + v[2] * r, a[3] * 0.02, a[4] * 0.02]; };
      const mitte = (a, k) => [(a[0] + k[0] * 1.3) / 2.3, (a[1] + k[1] * 1.3) / 2.3, (a[2] + k[2] * 1.3) / 2.3, a[3] * 0.72, a[4] * 0.72];
      const k0 = kappe(Q[0], Q[1]), k1 = kappe(Q[Q.length - 1], Q[Q.length - 2]);
      Q.unshift(k0, mitte(Q[0], k0));
      Q.push(mitte(Q[Q.length - 1], k1), k1);
    }
    const m = Q.length;
    const ring = Q.map((q, i) => {
      const a = Q[Math.max(0, i - 1)], b = Q[Math.min(m - 1, i + 1)];
      const t = norm3([0, b[1] - a[1], b[2] - a[2]]);
      const dr = ((b[3] + b[4]) - (a[3] + a[4])) / 2 / (Math.hypot(b[1] - a[1], b[2] - a[2]) || 1);
      return { q, t, u: [0, t[2], -t[1]], dr };
    });
    const e = (i, k) => {
      const { q, t, u, dr } = ring[i];
      const w = (k / seg) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w);
      const f = i / (m - 1);
      const p = [q[0] + s * q[3], q[1] + u[1] * c * q[4], q[2] + u[2] * c * q[4]];
      const n = norm3([s / q[3] * q[4], u[1] * c - t[1] * dr, u[2] * c - t[2] * dr]);
      return [p, n, typeof mat === "function" ? mat(f) : mat, ao ? ao(f, c, s) : 1, knochen ? knochen(f) : null];
    };
    for (let i = 0; i < m - 1; i += 1) for (let k = 0; k < seg; k += 1) N.vier(e(i, k), e(i, k + 1), e(i + 1, k + 1), e(i + 1, k));
    return N;
  }

  // Der Fuss, auf dem alle Figuren stehen, bis zur Höhe 0,26.
  const FUSS = [[0, 0], [0.36, 0], [0.37, 0.05], [0.345, 0.09], [0.335, 0.1, GOLD], [0.335, 0.125, GOLD], [0.3, 0.15], [0.29, 0.19], [0.235, 0.24]];
  function augen(N, y, z, weit, gross = 0.045) {
    for (const s of [-1, 1]) kugel(N, [s * weit, y, z], [gross * 1.35, gross * 0.72, gross], { mat: GLUT, seg: 8, ringe: 5, neig: s * 0.42, dreh: -s * 0.35 });
  }
  const NETZE = {
    b() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.17, 0.34], [0.125, 0.45], [0.115, 0.55], [0.13, 0.585], [0.2, 0.6, GOLD], [0.205, 0.625, GOLD], [0.12, 0.65], [0.15, 0.68], [0.178, 0.735], [0.186, 0.79], [0.176, 0.85], [0.14, 0.905], [0.085, 0.94], [0.03, 0.955], [0, 0.957]], 18);
      augen(N, 0.815, -0.165, 0.07, 0.04);
      return N;
    },
    t() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.215, 0.34], [0.2, 0.52], [0.2, 0.7], [0.215, 0.78], [0.27, 0.85], [0.275, 0.87, GOLD], [0.275, 0.9, GOLD], [0.285, 0.92], [0.285, 1.0], [0.2, 1.0], [0.19, 0.93], [0, 0.93]], 20);
      for (let i = 0; i < 6; i += 1) { const w = (i + 0.5) / 6 * Math.PI * 2; quader(N, [Math.sin(w) * 0.236, 1.06, Math.cos(w) * 0.236], [0.075, 0.075, 0.05], { dreh: w }); }
      for (const s of [-1, 1]) quader(N, [s * 0.075, 0.68, -0.185], [0.03, 0.06, 0.03], { mat: GLUT, kipp: s * 0.35, dreh: -s * 0.35 });
      return N;
    },
    l() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.16, 0.36], [0.115, 0.55], [0.1, 0.78], [0.115, 0.86], [0.185, 0.885, GOLD], [0.19, 0.91, GOLD], [0.11, 0.94], [0.13, 0.975], [0.168, 1.05], [0.172, 1.12], [0.15, 1.2], [0.105, 1.29], [0.05, 1.365], [0.028, 1.385]], 18);
      kugel(N, [0, 1.41, 0], [0.042, 0.042, 0.042], { mat: GOLD, seg: 8, ringe: 6 });
      // Der Schnitt in der Mütze glüht – daran erkennt man ihn.
      quader(N, [0.045, 1.19, -0.105], [0.1, 0.017, 0.06], { mat: GLUT, kipp: -0.85, dreh: -0.15 });
      augen(N, 1.055, -0.15, 0.06, 0.034);
      return N;
    },
    d() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.185, 0.38], [0.125, 0.62], [0.105, 0.88], [0.12, 1.02], [0.205, 1.05, GOLD], [0.21, 1.08, GOLD], [0.12, 1.11], [0.125, 1.17], [0.16, 1.3], [0.21, 1.42], [0.215, 1.44, GOLD], [0.2, 1.455, GOLD], [0.14, 1.44], [0.1, 1.5], [0.045, 1.545], [0, 1.55]], 20);
      for (let i = 0; i < 8; i += 1) { const w = (i + 0.5) / 8 * Math.PI * 2; const q = [Math.sin(w), Math.cos(w)]; schlauch(N, [[q[0] * 0.185, 1.42, q[1] * 0.185, 0.05, 0.05], [q[0] * 0.205, 1.5, q[1] * 0.205, 0.034, 0.034], [q[0] * 0.225, 1.575, q[1] * 0.225, 0.008, 0.008]], { mat: GOLD, seg: 6, fein: 1 }); kugel(N, [q[0] * 0.228, 1.585, q[1] * 0.228], [0.022, 0.022, 0.022], { mat: GOLD, seg: 6, ringe: 4 }); }
      kugel(N, [0, 1.585, 0], [0.05, 0.05, 0.05], { mat: GOLD, seg: 8, ringe: 6 });
      augen(N, 1.29, -0.145, 0.062, 0.042);
      return N;
    },
    k() {
      const N = netzNeu();
      drehkoerper(N, [[0, 0], [0.39, 0], [0.4, 0.05], [0.37, 0.1, GOLD], [0.36, 0.14, GOLD], [0.32, 0.17], [0.31, 0.21], [0.25, 0.27], [0.2, 0.42], [0.145, 0.7], [0.13, 0.98], [0.145, 1.1], [0.235, 1.13, GOLD], [0.24, 1.17, GOLD], [0.14, 1.2], [0.145, 1.27], [0.18, 1.42], [0.225, 1.55], [0.23, 1.575, GOLD], [0.215, 1.6, GOLD], [0.17, 1.6], [0.13, 1.66], [0.06, 1.7], [0, 1.705]], 20);
      quader(N, [0, 1.82, 0], [0.032, 0.13, 0.03], { mat: GOLD });
      quader(N, [0, 1.85, 0], [0.095, 0.032, 0.028], { mat: GOLD });
      for (let i = 0; i < 10; i += 1) { const w = (i / 10) * Math.PI * 2; kugel(N, [Math.sin(w) * 0.212, 1.625, Math.cos(w) * 0.212], [0.03, 0.04, 0.03], { mat: GOLD, seg: 6, ringe: 4 }); }
      augen(N, 1.41, -0.165, 0.07, 0.046);
      return N;
    },
    // Der feindliche Springer: eine Pferdebüste. Er schaut zum Spieler (−z).
    s() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.2, 0.29], [0.215, 0.33, GOLD], [0.21, 0.36, GOLD], [0.12, 0.4], [0, 0.42]], 18);
      const H = { mat: STEIN, seg: 12 };
      schlauch(N, [[0, 0.32, 0.03, 0.15, 0.2], [0, 0.52, 0.07, 0.135, 0.205], [0, 0.74, 0.09, 0.115, 0.18], [0, 0.95, 0.045, 0.098, 0.145], [0, 1.08, -0.04, 0.09, 0.12]], H);
      schlauch(N, [[0, 1.1, 0.0, 0.088, 0.115], [0, 1.06, -0.12, 0.094, 0.12], [0, 0.96, -0.24, 0.07, 0.088], [0, 0.86, -0.33, 0.058, 0.066], [0, 0.82, -0.365, 0.05, 0.05]], H);
      for (const s of [-1, 1]) schlauch(N, [[s * 0.05, 1.16, 0.0, 0.026, 0.035], [s * 0.062, 1.25, -0.01, 0.022, 0.028], [s * 0.066, 1.32, -0.025, 0.006, 0.008]], { mat: STEIN, seg: 6, fein: 2 });
      // Die Mähne: ein Kamm aus Zacken.
      for (let i = 0; i < 6; i += 1) {
        const f = i / 5; const y = 1.16 - f * 0.68, z = 0.08 + Math.sin(f * 2.4) * 0.14;
        schlauch(N, [[0, y + 0.05, z - 0.03, 0.03, 0.07], [0, y, z + 0.06, 0.026, 0.055], [0, y - 0.07, z + 0.12, 0.008, 0.012]], { mat: GOLD, seg: 6, fein: 2 });
      }
      for (const s of [-1, 1]) kugel(N, [s * 0.085, 1.075, -0.13], [0.026, 0.03, 0.05], { mat: GLUT, seg: 8, ringe: 5 });
      return N;
    },
    // Eine geborstene Säule: Sie steht im Weg und verstellt die Linien.
    saeule() {
      const N = netzNeu();
      drehkoerper(N, [[0, 0], [0.38, 0], [0.38, 0.08], [0.33, 0.1], [0.34, 0.15], [0.285, 0.18]], 20, { mat: WEISS });
      drehkoerper(N, [[0.27, 0.18], [0.265, 0.45], [0.258, 0.75], [0.25, 0.98]], 40, { mat: WEISS, rille: 14, r0: 0.18, r1: 1 });
      drehkoerper(N, [[0.25, 0.98], [0.21, 1.03], [0.12, 1.0], [0, 1.02]], 20, { mat: WEISS });
      quader(N, [0.1, 1.05, 0.05], [0.09, 0.07, 0.11], { mat: WEISS, dreh: 0.5, kipp: 0.3 });
      return N;
    },
    // Ein Winkel am Boden, zeigt nach +z: wohin eine ziehende Figur geht.
    pfeil() {
      const N = netzNeu();
      for (const s of [-1, 1]) quader(N, [s * 0.085, 0.016, 0], [0.12, 0.006, 0.032], { mat: GLUT, dreh: s * 0.757 });
      return N;
    },
    // Die Pfeiler am Tor: hoch, mit goldener Schale.
    pfeiler() {
      const N = netzNeu();
      // Der Sockel reicht tief in die Wolken.
      drehkoerper(N, [[0.62, -9], [0.52, -1.1], [0.52, -0.9, GOLD], [0.5, -0.8, GOLD], [0.44, -0.75], [0.42, 0]], 20, { mat: WEISS });
      drehkoerper(N, [[0, 0], [0.42, 0], [0.42, 0.12], [0.36, 0.16, GOLD], [0.36, 0.22, GOLD], [0.29, 0.26]], 20, { mat: WEISS });
      drehkoerper(N, [[0.27, 0.26], [0.26, 0.9], [0.25, 1.6], [0.235, 2.3]], 40, { mat: WEISS, rille: 14, r0: 0.2, r1: 2.4 });
      drehkoerper(N, [[0.24, 2.3], [0.26, 2.34, GOLD], [0.26, 2.4, GOLD], [0.34, 2.52], [0.36, 2.56], [0.36, 2.66], [0.2, 2.66], [0.16, 2.72, GOLD], [0.3, 2.86, GOLD], [0.33, 2.96, GOLD], [0.28, 2.94, GOLD], [0, 2.86, GOLD]], 20, { mat: WEISS });
      return N;
    },
  };

  // ---------------------------------------------------------------------------
  // Das Pferd: weisser Marmor, Mähne, Schweif und Hufe aus Gold. Es schaut
  // nach +z; seine Haut hängt an 13 Knochen.
  // ---------------------------------------------------------------------------
  // [Eltern, Drehpunkt]
  const KNOCHEN = [
    [-1, [0, 0.62, -0.05]],
    [0, [0, 0.72, 0.19]], [1, [0, 1.15, 0.37]],
    [0, [0, 0.6, 0.19]], [3, [0, 0.33, 0.2]], [0, [0, 0.6, 0.19]], [5, [0, 0.33, 0.2]],
    [0, [0, 0.62, -0.27]], [7, [0, 0.31, -0.35]], [0, [0, 0.62, -0.27]], [9, [0, 0.31, -0.35]],
    [0, [0, 0.74, -0.42]], [11, [0, 0.62, -0.62]],
  ];
  function pferdNetz() {
    const N = netzNeu();
    const weich = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const zwischen = (i, j, a, b) => (f) => [i, j, 1 - weich(a, b, f)];
    const unten = (f, c) => 0.78 + 0.22 * clamp(0.5 + c, 0, 1);
    // Rumpf, Hals, Kopf
    schlauch(N, [[0, 0.66, -0.4, 0.1, 0.11], [0, 0.665, -0.33, 0.158, 0.165], [0, 0.645, -0.2, 0.168, 0.175], [0, 0.61, -0.05, 0.152, 0.16], [0, 0.615, 0.1, 0.16, 0.178], [0, 0.645, 0.21, 0.145, 0.175], [0, 0.66, 0.28, 0.09, 0.11]], { seg: 14, knochen: () => [0, 0, 1], ao: unten });
    schlauch(N, [[0, 0.62, 0.17, 0.125, 0.165], [0, 0.78, 0.24, 0.105, 0.15], [0, 0.95, 0.31, 0.082, 0.12], [0, 1.09, 0.36, 0.068, 0.096], [0, 1.17, 0.4, 0.06, 0.075]], { seg: 14, knochen: (f) => (f < 0.7 ? [1, 0, weich(0.05, 0.42, f)] : [1, 2, 1 - weich(0.8, 1, f)]) });
    schlauch(N, [[0, 1.17, 0.36, 0.064, 0.076], [0, 1.155, 0.44, 0.072, 0.088], [0, 1.09, 0.53, 0.058, 0.07], [0, 1.01, 0.61, 0.044, 0.05], [0, 0.955, 0.66, 0.046, 0.046]], { seg: 12, knochen: () => [2, 2, 1] });
    for (const s of [-1, 1]) {
      schlauch(N, [[s * 0.036, 1.21, 0.38, 0.022, 0.03], [s * 0.044, 1.29, 0.385, 0.018, 0.024], [s * 0.046, 1.35, 0.4, 0.005, 0.006]], { seg: 6, fein: 2, knochen: () => [2, 2, 1] });
      kugel(N, [s * 0.066, 1.145, 0.465], [0.012, 0.018, 0.022], { mat: STEIN, seg: 6, ringe: 5, b: [2, 2, 1] });
    }
    // Die Beine: Oberbein, Fessel, Huf.
    const bein = (s, v) => {
      const i = v ? (s < 0 ? 3 : 5) : (s < 0 ? 7 : 9);
      const x = s * (v ? 0.085 : 0.095);
      const P = v
        ? [[x * 0.8, 0.62, 0.18, 0.07, 0.1], [x, 0.46, 0.2, 0.05, 0.062], [x, 0.34, 0.205, 0.035, 0.041], [x, 0.21, 0.19, 0.025, 0.028], [x, 0.11, 0.18, 0.029, 0.032]]
        : [[x * 0.75, 0.64, -0.25, 0.085, 0.13], [x, 0.47, -0.27, 0.062, 0.088], [x, 0.34, -0.345, 0.036, 0.046], [x, 0.21, -0.335, 0.026, 0.029], [x, 0.11, -0.315, 0.029, 0.032]];
      const z = v ? 0.185 : -0.31;
      schlauch(N, P, { seg: 9, fein: 3, knochen: (f) => (f < 0.3 ? [i, 0, 0.35 + 0.65 * weich(0.0, 0.3, f)] : zwischen(i, i + 1, 0.42, 0.64)(f)) });
      schlauch(N, [[x, 0.105, z, 0.032, 0.036], [x, 0.05, z + 0.02, 0.04, 0.048], [x, 0.004, z + 0.03, 0.046, 0.056]], { seg: 9, fein: 2, mat: GOLD, knochen: () => [i + 1, i + 1, 1] });
    };
    for (const s of [-1, 1]) { bein(s, true); bein(s, false); }
    // Mähne und Schopf: Locken, die nach hinten fallen.
    for (let i = 0; i < 9; i += 1) {
      const f = i / 8, y = 1.235 - f * 0.47, z = 0.37 - f * 0.2 - Math.sin(f * 3) * 0.03, s = i % 2 ? 1 : -1;
      const w = [1, 2, f < 0.2 ? 0.2 : 1];
      schlauch(N, [[s * 0.012, y, z + 0.02, 0.028, 0.045], [s * 0.034, y - 0.005, z - 0.075, 0.034, 0.05], [s * 0.05, y - 0.075, z - 0.14, 0.026, 0.038], [s * 0.05, y - 0.15, z - 0.15 - (i % 3) * 0.015, 0.006, 0.01]], { mat: GOLD, seg: 7, fein: 2, knochen: () => w });
    }
    schlauch(N, [[0, 1.25, 0.38, 0.022, 0.03], [0.012, 1.215, 0.46, 0.022, 0.02], [0.02, 1.15, 0.505, 0.006, 0.006]], { mat: GOLD, seg: 6, fein: 2, knochen: () => [2, 2, 1] });
    // Der Schweif.
    for (const [dx, dz, l] of [[0, 0, 1], [-0.03, 0.03, 0.88], [0.032, 0.035, 0.84]]) {
      schlauch(N, [[dx * 0.3, 0.74, -0.42, 0.028, 0.03], [dx * 0.8, 0.79, -0.53 + dz * 0.4, 0.04, 0.042], [dx, 0.68, -0.655 + dz, 0.05, 0.052], [dx * 1.3, 0.68 - 0.27 * l, -0.7 + dz, 0.044, 0.05], [dx * 1.2, 0.68 - 0.5 * l, -0.665 + dz, 0.008, 0.01]], { mat: GOLD, seg: 7, fein: 3, knochen: (f) => (f < 0.5 ? [11, 0, weich(0, 0.2, f)] : zwischen(11, 12, 0.5, 0.7)(f)) });
    }
    return N;
  }

  // Aus den Listen ein Feld für die Grafikkarte: Ort, Normale, Mitte und Zahl
  // des Bruchstücks, Stoff, Schatten der Kehle – und die Knochen.
  function netzPacken(N, stuecke, saat, haut = false) {
    const zahl = kern.wuerfel(saat);
    const n = N.p.length / 3;
    const hoch = Math.max(...N.p.filter((_, i) => i % 3 === 1));
    const kerne = Array.from({ length: stuecke }, () => { const w = zahl() * TAU, r = 0.05 + zahl() * 0.22; return [Math.sin(w) * r, zahl() * hoch, Math.cos(w) * r * (haut ? 2.2 : 1) , zahl()]; });
    const breit = haut ? 15 : 12;
    const D = new Float32Array(n * breit);
    for (let i = 0; i < n; i += 3) {
      const m = [0, 1, 2].map((j) => (N.p[i * 3 + j] + N.p[i * 3 + 3 + j] + N.p[i * 3 + 6 + j]) / 3);
      let best = kerne[0], bd = 1e9;
      for (const q of kerne) { const d = (q[0] - m[0]) ** 2 + (q[1] - m[1]) ** 2 + (q[2] - m[2]) ** 2; if (d < bd) { bd = d; best = q; } }
      for (let k = i; k < i + 3; k += 1) {
        const o = k * breit;
        for (let j = 0; j < 3; j += 1) { D[o + j] = N.p[k * 3 + j]; D[o + 3 + j] = N.n[k * 3 + j]; }
        for (let j = 0; j < 4; j += 1) D[o + 6 + j] = best[j];
        D[o + 10] = N.m[k * 2]; D[o + 11] = N.m[k * 2 + 1];
        if (haut) for (let j = 0; j < 3; j += 1) D[o + 12 + j] = N.b[k * 3 + j];
      }
    }
    return { daten: D, n, hoch, breit };
  }
