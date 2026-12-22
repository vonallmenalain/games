  // ---------------------------------------------------------------------------
  // Die Stücke (Ursprung: Mitte unten, wo sie aufstehen), der Balken, die Leute
  // ---------------------------------------------------------------------------
  const LACK = "#15121c";
  // Räder unter einem Stück.
  function rollen(N, xs, zs, r = 0.075) {
    for (const x of xs) for (const z of zs) {
      N.stil("#e2b04a", M.putz, 0.05, 0.8); N.kasten(x - 0.05, r, z - 0.05, x + 0.05, r * 2.1, z + 0.05, "u");
      N.stil("#33303c", M.putz, 0, 0.4); const T = N.t; const L = lage(eins(), x, r, z + 0.05, 0, 1, 0, Math.PI / 2); N.t = T ? mal(new Float32Array(16), T, L) : L; N.dreh(0, 0, 0, [[0.0, 0], [r, 0], [r, 0.08], [0.0, 0.08]].map(([a, b]) => [Math.max(a, 1e-4), b]), 9); N.t = T;
    }
  }
  // Ein Konzertflügel, der Deckel offen – innen Gold.
  function fluegelBauen(N, e = 0.06) {
    const T0 = N.t, dreh = lage(eins(), 0, 0, 0, 0, 1, -0.34);
    N.t = T0 ? mal(new Float32Array(16), T0, dreh) : dreh;
    const um = [[-0.8, 0.44], [-0.3, 0.44], [0.0, 0.41], [0.2, 0.3], [0.36, 0.14], [0.56, 0.05], [0.74, 0.0], [0.82, -0.12], [0.82, -0.3], [0.74, -0.42], [0.4, -0.44], [-0.8, -0.44]];
    N.stil(LACK, M.putz, e, 1); N.platte(um, 0.5, 0.79, 0, -0.1);
    // Ein goldener Strich um den Bauch, innen der Resonanzboden mit Saiten.
    N.stil("#d9a441", M.putz, 0.12, 0.7); for (let i = 0; i < um.length - 1; i += 1) { const a = um[i], b = um[i + 1]; const q = 1.008; N.vier([a[0] * q, 0.52, a[1] * q], [b[0] * q, 0.52, b[1] * q], [b[0] * q, 0.54, b[1] * q], [a[0] * q, 0.54, a[1] * q]); }
    N.stil("#e0a63a", M.streifen, 0.35, 0.6, 0.25); const m = N.ecke(0, 0.795, -0.1, 0, 1, 0, 0, 0); um.forEach((p, i) => { N.ecke(p[0] * 0.94, 0.795, p[1] * 0.9, 0, 1, 0, p[0] * 4, p[1] * 4); if (i) N.drei(m, m + i, m + i + 1); });
    // Tasten.
    N.stil(LACK, M.putz, e, 0.9); N.kasten(-0.98, 0.5, -0.44, -0.8, 0.6, 0.44, "");
    N.stil("#ffffff", M.dinge, 0.3, 0.3); N.vier([-0.985, 0.6, -0.4], [-0.985, 0.6, 0.4], [-0.82, 0.66, 0.4], [-0.82, 0.66, -0.4], 0.502, 0.128, 0.998, 0.248);
    N.stil(LACK, M.putz, e, 0.9); N.kasten(-0.84, 0.6, -0.44, -0.8, 0.79, 0.44, "");
    // Notenständer mit einem Blatt.
    N.stil(LACK, M.putz, e, 0.8); N.vier([-0.62, 0.8, 0.26], [-0.62, 0.8, -0.26], [-0.52, 1.04, -0.26], [-0.52, 1.04, 0.26]); N.stil("#fffaf0", M.putz, 0.4); N.vier([-0.635, 0.82, 0.18], [-0.635, 0.82, -0.12], [-0.54, 1.03, -0.12], [-0.54, 1.03, 0.18]);
    // Der Deckel: hinten angeschlagen, schräg offen, gestützt.
    const w = 1.0, dy = Math.sin(w), dz = Math.cos(w);
    const auf = (p, d) => { const t = p[1] + 0.44; return [p[0], 0.8 + t * dy + d * dz, -0.44 + t * dz - d * dy]; };
    const d = um.filter((p) => p[0] >= -0.45 || p === um[0] || p === um[11]).map((p) => [Math.max(-0.52, p[0]), p[1]]);
    const fl = (h, c, gl, le, umk) => { N.stil(c, M.putz, le, gl); const n0 = umk ? [0, -dz, dy] : [0, dz, -dy]; const p0 = auf([0.05, -0.1], h); const k = N.ecke(p0[0], p0[1], p0[2], ...n0, 0, 0, 1.15); d.concat([d[0]]).forEach((q, i) => { const r = auf(q, h); N.ecke(r[0], r[1], r[2], ...n0, 0, 0, 0.72 + 0.42 * clamp(1 - (q[1] + 0.44), 0, 1)); if (i) N.drei(k, k + i, k + i + 1); }); };
    fl(0, "#dd8f2e", 0.9, 0.4, true); fl(0.035, LACK, 1, e, false);
    N.stil(LACK, M.putz, e, 0.8); d.forEach((q, i) => { const r = d[(i + 1) % d.length]; N.vier(auf(q, 0), auf(r, 0), auf(r, 0.035), auf(q, 0.035)); });
    N.stil("#d9a441", M.putz, 0.2, 0.6); N.vier([0.16, 0.8, 0.28], [0.185, 0.8, 0.28], [0.185, 1.38, -0.07], [0.16, 1.38, -0.07]);
    // Drei gedrechselte Beine auf Rollen und die Lyra mit den Pedalen.
    for (const [x, z] of [[-0.66, 0.32], [-0.66, -0.32], [0.62, -0.2]]) { N.stil(LACK, M.putz, e, 0.9); N.dreh(x, 0.13, z, [[0.045, 0], [0.05, 0.06], [0.035, 0.1], [0.07, 0.26], [0.085, 0.38]], 8); }
    rollen(N, [-0.66], [0.32, -0.32], 0.07); rollen(N, [0.62], [-0.2], 0.07);
    N.stil("#d9a441", M.putz, 0.1, 0.8); N.kasten(-0.42, 0.16, -0.02, -0.38, 0.5, 0.02, ""); N.kasten(-0.3, 0.16, -0.02, -0.26, 0.5, 0.02, ""); N.kasten(-0.46, 0.13, -0.06, -0.22, 0.17, 0.06, "");
    N.t = T0;
  }
  // Fass und Käse: runde Dinge, die wirklich rollen (Ursprung: ihre Achse).
  const FASS_R = 0.62, KAESE_R = 0.6;
  function fassBauen(N) {
    N.t = lage(eins(), 0, 0, 0, 0, 1, 0, Math.PI / 2);
    N.stil("#a8683a", M.holz, 0.03, 0.12, 1); N.dreh(0, -0.4, 0, [[0.52, 0, 0.75], [0.58, 0.16], [0.62, 0.4, 1.1], [0.58, 0.64], [0.52, 0.8, 0.85]], 22);
    N.stil("#565262", M.putz, 0, 0.7); for (const [y, r] of [[0.02, 0.545], [0.16, 0.595], [0.6, 0.6], [0.74, 0.55]]) N.dreh(0, -0.4 + y, 0, [[r, 0], [r + 0.012, 0.035], [r, 0.07]], 22);
    N.t = null;
    N.stil("#ffffff", M.dinge, 0.06, 0.05); N.scheibe(0, 0, 0.37, 0.5, 22, 0.002, 0.502, 0.498, 0.998, 1.05, 0.85); N.stil("#8a5228", M.holz); N.t = lage(eins(), 0, 0, -0.37, 0, 1, Math.PI); N.scheibe(0, 0, 0, 0.5, 16); N.t = null;
  }
  function kaeseBauen(N) {
    // Ein Achtel fehlt schon.
    N.t = lage(eins(), 0, 0, 0, 0, 1, 0, Math.PI / 2);
    N.stil("#e2a02a", M.putz, 0.05, 0.25); N.dreh(0, -0.26, 0, [[0.53, 0, 0.8], [0.6, 0.06], [0.6, 0.46], [0.53, 0.52, 1.1]], 24, 0.07, 0.93);
    N.t = null;
    N.stil("#ffffff", M.dinge, 0.14, 0.12);
    const m = N.ecke(0, 0, 0.26, 0, 0, 1, 0.75, 0.75);
    for (let i = 0; i <= 24; i += 1) { const w = -Math.PI / 2 + (0.07 + (0.86 * i) / 24) * TAU, c = Math.cos(w), s = Math.sin(w); N.ecke(c * 0.535, s * 0.535, 0.26, 0, 0, 1, 0.75 + c * 0.245, 0.75 + s * 0.245); if (i) N.drei(m, m + i, m + i + 1); }
    N.stil("#ffe27a", M.punkte, 0.2, 0, 1.4); for (const [w, o] of [[-Math.PI / 2 + 0.07 * TAU, 1], [-Math.PI / 2 - 0.07 * TAU, -1]]) { const c = Math.cos(w) * 0.6, s = Math.sin(w) * 0.6; if (o > 0) N.vier([0, 0, 0.26], [0, 0, -0.26], [c, s, -0.26], [c, s, 0.26], 0, 0, 0.4, 0.5); else N.vier([0, 0, -0.26], [0, 0, 0.26], [c, s, 0.26], [c, s, -0.26], 0, 0, 0.4, 0.5); }
  }
  // Die Badewanne: Email, Löwenfüsse, ein Hahn; das Wasser ist ein eigenes Netz.
  function wanneBauen(N) {
    const n = 26, prof = [[0.52, 0.0, 0.7], [0.72, 0.1, 0.85], [0.84, 0.32], [0.86, 0.5], [0.92, 0.55, 1.1], [0.92, 0.6, 1.1], [0.84, 0.58, 1.05], [0.8, 0.45, 0.8], [0.7, 0.15, 0.6]];
    N.stil("#fbfbff", M.putz, 0.08, 0.8);
    const p0 = N.n, m = prof.length;
    for (let i = 0; i <= n; i += 1) {
      const w = (i / n) * TAU, s = Math.sin(w), c = Math.cos(w);
      prof.forEach(([r, y, h = 1], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)]; const dy = b[1] - a[1], dr = b[0] - a[0], l = Math.hypot(dy, dr) || 1; const sp = r - 0.92 + 0.42; N.ecke(s * r * 0.92, 0.2 + y + (y > 0.45 ? 0.07 * s * s * s * s * (s > 0 ? 1 : 0.2) : 0), c * sp, (s * dy) / l, -dr / l, (c * dy) / l, 0, 0, h); });
    }
    for (let i = 0; i < n; i += 1) for (let j = 0; j < m - 1; j += 1) { const a = p0 + i * m + j, b = a + m; N.drei(a, b, b + 1); N.drei(a, b + 1, a + 1); }
    N.stil("#e2b04a", M.putz, 0.08, 0.9);
    for (const x of [-0.46, 0.46]) for (const z of [-0.2, 0.2]) N.dreh(x, 0.08, z, [[0.05, 0], [0.09, 0.05], [0.05, 0.1], [0.1, 0.2]], 8);
    rollen(N, [-0.46, 0.46], [-0.2, 0.2], 0.05);
    N.kasten(-0.8, 0.78, -0.03, -0.76, 1.08, 0.03, ""); N.kasten(-0.8, 1.04, -0.03, -0.56, 1.09, 0.03, ""); N.kugel(-0.78, 1.13, 0, 0.05, 8);
  }
  function wasserBauen(N) {
    N.stil("#4cc4e8", M.putz, 0.25, 1); const n = 24, m = N.ecke(0, 0, 0, 0, 1, 0, 0, 0, 1.1);
    for (let i = 0; i <= n; i += 1) { const w = (i / n) * TAU; N.ecke(Math.cos(w) * 0.77, 0, -Math.sin(w) * 0.32, 0, 1, 0, 0, 0, 0.9); if (i) N.drei(m, m + i, m + i + 1); }
    N.stil("#7fdcf5", M.putz, 0.3, 0.8); for (let i = 0; i < 12; i += 1) { const a = Math.PI + (i / 12) * Math.PI, b = Math.PI + ((i + 1) / 12) * Math.PI; const A = [Math.cos(a) * 0.77, -Math.sin(a) * 0.32], B = [Math.cos(b) * 0.77, -Math.sin(b) * 0.32]; N.vier([A[0], -0.1, A[1]], [B[0], -0.1, B[1]], [B[0], 0, B[1]], [A[0], 0, A[1]]); }
    N.stil("#ffffff", M.putz, 0.4); for (const [x, z, r] of [[-0.45, 0.12, 0.1], [-0.33, 0.2, 0.08], [0.5, 0.05, 0.09], [0.38, 0.17, 0.11], [0.52, 0.18, 0.06], [-0.55, 0.02, 0.07]]) N.kugel(x, 0.02, z, r, 8);
    const [u0, v0, u1, v1] = feldUV(3, 4); N.stil("#ffffff", M.tiere, 0.35); N.durch = true; N.vier([-0.16, -0.05, 0.06], [0.24, -0.05, 0.06], [0.24, 0.35, 0.06], [-0.16, 0.35, 0.06], u0, v0, u1, v1); N.durch = false;
  }
  // Die Standuhr auf ihrem Rollbrett; das Pendel ist ein eigenes Netz.
  function uhrBauen(N) {
    const h = "#7a3f1e";
    N.stil("#8a6a48", M.holz, 0, 0.05, 1); N.kasten(-0.46, 0.13, -0.3, 0.46, 0.2, 0.3, ""); rollen(N, [-0.34, 0.34], [-0.2, 0.2], 0.06);
    N.stil(h, M.holz, 0.04, 0.35, 1); N.kasten(-0.36, 0.2, -0.24, 0.36, 0.56, 0.24, "u"); N.kasten(-0.27, 0.56, -0.2, -0.2, 1.3, 0.18, "u"); N.kasten(0.2, 0.56, -0.2, 0.27, 1.3, 0.18, "u"); N.stil("#3a1c10", M.holz, 0.1, 0, 1); N.wand(-0.2, 0.56, 0.2, 1.3, -0.12, [0.7, 0.7, 1, 1]);
    N.stil(h, M.holz, 0.04, 0.35, 1); N.kasten(-0.36, 1.3, -0.24, 0.36, 1.92, 0.24, "u"); N.stil("#5a2c14", M.holz, 0, 0.3, 1); N.kasten(-0.42, 1.9, -0.28, 0.42, 1.98, 0.28, ""); N.vier([-0.36, 1.98, 0.2], [0.36, 1.98, 0.2], [0.05, 2.18, 0.2], [-0.05, 2.18, 0.2]); N.stil("#e2b04a", M.putz, 0.1, 0.9); N.kugel(0, 2.22, 0.1, 0.07, 9); for (const x of [-0.36, 0.36]) N.kugel(x, 2.04, 0.18, 0.05, 8);
    N.kasten(-0.3, 0.3, 0.24, 0.3, 0.33, 0.255, "h"); N.kasten(-0.3, 0.44, 0.24, 0.3, 0.47, 0.255, "h");
    const [u0, v0, u1, v1] = feldUV(8, 4); N.stil("#ffffff", M.dinge, 0.4, 0.2); N.scheibe(0, 1.6, 0.25, 0.27, 22, u0, v0, u1, v1);
  }
  function pendelBauen(N) { N.stil("#e8b84a", M.putz, 0.25, 0.9); N.kasten(-0.012, -0.5, -0.01, 0.012, 0, 0.01, "h"); N.scheibe(0, -0.55, 0.02, 0.1, 14); }

  // Der Balken: ein Gerüstbrett mit Stahlrand, die Enden rot-weiss: Wer
  // darüber hinausrollt, fällt.
  const BZ = 0.66, BT = 0.42;     // wo der Balken vor der Wand hängt, halbe Tiefe
  function balkenBauen(N) {
    N.stil("#c98d4e", M.holz, 0.05, 0.08, 1.2); N.kasten(-3.02, -0.13, -BT, 3.02, 0, BT, "lr", 0.85, 1.08);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) { const a = 3.02 + i * 0.215, b = a + 0.215; N.stil(i % 2 ? "#fff6e6" : "#e0382c", M.putz, 0.16, 0.1); N.kasten(s < 0 ? -b : a, -0.13, -BT, s < 0 ? -a : b, 0, BT, i === 3 ? (s < 0 ? "r" : "l") : "lr", 0.85, 1.08); }
    N.stil("#4b4a58", M.putz, 0, 0.6); N.kasten(-3.9, -0.21, -BT + 0.06, 3.9, -0.13, BT - 0.06, "o", 0.7, 0.9); N.kasten(-3.02, -0.13, BT, 3.02, -0.085, BT + 0.015, "h");
    for (let i = 0; i < 9; i += 1) { N.stil("#e2b04a", M.putz, 0.1, 0.9); N.kugel(-2.8 + i * 0.7, -0.05, BT + 0.005, 0.028, 6); }
    // In der Mitte eine Wasserwaage; ihre Blase malt stapelFuellen.
    N.stil("#e2b04a", M.putz, 0.1, 0.8); N.kasten(-0.36, -0.15, BT, 0.36, 0.0, BT + 0.03, "h"); N.stil("#9be05a", M.putz, 0.7, 0.6); N.wand(-0.3, -0.122, 0.3, -0.028, BT + 0.035); N.stil("#28401c", M.putz, 0.2); for (const x of [-0.09, 0.08]) N.wand(x, -0.122, x + 0.012, -0.028, BT + 0.037);
    // Unter den Enden zwei Laternen.
    for (const s of [-1, 1]) { const x = s * 3.35; N.stil("#3a3644", M.putz, 0, 0.6); N.kasten(x - 0.012, -0.42, -0.01, x + 0.012, -0.2, 0.01, ""); N.dreh(x, -0.52, 0, [[0.14, 0], [0.02, 0.12]], 8); N.dreh(x, -0.86, 0, [[0.06, -0.03], [0.11, 0], [0.11, 0.03]], 8); N.stil("#ffd27a", M.putz, 1); N.dreh(x, -0.83, 0, [[0.09, 0, 1.2], [0.115, 0.16, 1.3], [0.1, 0.31, 1]], 8); }
  }
  // Der goldene Haken mit dem Gurt, an dem das nächste Stück kommt.
  function hakenBauen(N) {
    N.stil("#e2b04a", M.putz, 0.1, 0.9); N.kasten(-0.13, 0, -0.08, 0.13, 0.3, 0.08, ""); N.kugel(0, -0.06, 0, 0.09, 8); N.stil("#4b4a58", M.putz, 0, 0.5); N.kasten(-0.02, 0.3, -0.02, 0.02, 26, 0.02, "");
    N.stil("#c1352e", M.putz, 0.12); for (const s of [-1, 1]) N.vier(s < 0 ? [-0.8, -0.95, 0.3] : [0.74, -0.95, 0.3], s < 0 ? [-0.74, -0.95, 0.3] : [0.8, -0.95, 0.3], [s * 0.02 + 0.03, -0.05, 0.04], [s * 0.02 - 0.03, -0.05, 0.04]);
  }

  // Zwei Zügelmänner aus Holz, auf den Balkenenden, je an ihrem Seil. Links
  // der runde mit dem Schnauz, rechts der lange mit dem roten Schal. Das
  // Seil läuft bei x = 0, z = 0.2 vorbei; sie schauen zur Mitte.
  function mannBauen(N, wer) {
    const l = wer > 0, haut = "#f0b98d", kleid = l ? "#3f7f5a" : "#355c9a", hemd = l ? "#f2ead8" : "#e8dcc0", hose = l ? "#6b4a30" : "#355c9a";
    const b = l ? 0.72 : 1.18, h = l ? 1.16 : 0.94;
    // Beine und Schuhe
    N.stil(hose, M.putz, 0.08); for (const x of [-0.11, 0.11]) N.dreh(x * b, 0.06, 0, [[0.085 * b, 0], [0.095 * b, 0.4 * h]], 9);
    N.stil("#3a241a", M.putz, 0.03, 0.4); for (const x of [-0.11, 0.11]) N.kasten(x * b - 0.09, 0, -0.1, x * b + 0.09, 0.09, 0.17, "u");
    // Bauch
    N.stil(kleid, M.putz, 0.08); N.dreh(0, 0.4 * h, 0, [[0.16 * b, 0, 0.8], [0.25 * b, 0.1], [0.27 * b, 0.22], [0.22 * b, 0.4]], 13);
    N.stil(hemd, l ? M.putz : M.streifen, 0.08, 0, 0.12); N.dreh(0, 0.4 * h + 0.3, 0, [[0.255 * b, 0], [0.23 * b, 0.14], [0.1, 0.26, 1.05]], 13);
    N.stil(kleid, M.putz, 0.08); for (const x of [-0.1, 0.1]) N.kasten(x * b - 0.03, 0.4 * h + 0.24, 0.14 * b, x * b + 0.03, 0.4 * h + 0.5, 0.26 * b, "h"); N.stil("#e2b04a", M.putz, 0.1, 0.9); for (const x of [-0.1, 0.1]) N.kugel(x * b, 0.4 * h + 0.3, 0.262 * b, 0.022, 6);
    if (l) { N.stil("#d62839", M.putz, 0.1); N.dreh(0, 0.4 * h + 0.5, 0, [[0.13, 0], [0.16, 0.05], [0.12, 0.11]], 12); }
  }
  function kopfBauen(N, wer) {
    const l = wer > 0, haut = "#f3bd92";
    N.stil(haut, M.putz, 0.12); N.kugel(0, 0.17, 0, 0.17, 14, l ? 1.2 : 1.02); N.kugel(0, 0.15, 0.17, l ? 0.05 : 0.055, 8);
    N.stil("#1f1620", M.putz, 0, 0.8); for (const x of [-0.065, 0.065]) N.kugel(x, 0.21, 0.152, 0.022, 7);
    N.stil("#e8806a", M.putz, 0.1); for (const x of [-0.1, 0.1]) N.scheibe(x, 0.13, 0.142, 0.03, 8);
    if (!l) { N.stil("#5a3018", M.putz, 0.03); for (const s of [-1, 1]) N.dreh(s * 0.06, 0.06, 0.165, [[0.01, 0], [0.045, 0.03], [0.01, 0.06]], 7); N.kasten(-0.12, 0.075, 0.13, 0.12, 0.11, 0.185, "h"); }
    else { N.stil("#7a3f1e", M.putz); N.kasten(-0.035, 0.07, 0.15, 0.035, 0.08, 0.175, "h"); }
    // Mütze
    // Die Melone – zwei wie im Stummfilm.
    N.stil(l ? "#4a3226" : "#23202c", M.putz, 0.05, 0.35); N.dreh(0, 0.285, -0.01, [[0.16, 0], [0.25, 0.0], [0.27, 0.03], [0.17, 0.02], [0.175, 0.1], [0.13, 0.19], [0.0, 0.215]].map(([a, c]) => [Math.max(1e-4, a), c]), 14); N.stil(l ? "#d62839" : "#c9a03c", M.putz, 0.08); N.dreh(0, 0.305, -0.01, [[0.176, 0], [0.18, 0.045]], 14);
  }
  function armBauen(N, wer) { const l = wer > 0; N.stil(l ? "#f2ead8" : "#e8dcc0", l ? M.putz : M.streifen, 0.08, 0, 0.12); N.dreh(0, 0, 0, [[0.055, -0.02], [0.05, 0.38]], 8); N.stil("#f3bd92", M.putz, 0.12); N.kugel(0, 0.42, 0, 0.062, 9); }
  function seilBauen(N) {
    // Zehn Meter Seil, gedreht; steht still in der Welt, der Balken klettert.
    for (let i = 0; i < 40; i += 1) { N.stil(i % 2 ? "#e9cf9a" : "#c9a566", M.putz, 0.12); const y = i * 0.25; N.kasten(-0.025, y, -0.025, 0.025, y + 0.25, 0.025, "ou", 0.8, 1.05); }
  }
  // Der Rollladen: so breit wie das Fenster, rot-weiss, mit Leisten.
  function ladenNetz(N) {
    const b = K.FB - 0.01;
    for (let i = 0; i < 16; i += 1) { const y = i * 0.125; N.stil(i % 4 < 2 ? "#e0382c" : "#fff1dc", M.putz, 0.16, 0.12); N.vier([-b, y, 0.012], [b, y, 0.012], [b, y + 0.09, 0.035], [-b, y + 0.09, 0.035], 0, 0, 1, 1, [0.72, 0.72, 1, 1]); N.vier([-b, y + 0.09, 0.035], [b, y + 0.09, 0.035], [b, y + 0.125, 0.012], [-b, y + 0.125, 0.012], 0, 0, 1, 1, [1.05, 1.05, 0.9, 0.9]); }
    N.stil("#57535f", M.putz, 0, 0.7); N.kasten(-b, -0.03, 0, b, 0.03, 0.06, "h");
  }

  // Was um das Haus herum steht: Platz, Nachbarhäuser, Kirchturm, die Stadt
  // in Schichten, Berge – alles in echten Abständen.
  function umgebungBauen(N) {
    N.stil("#c9a98e", M.pflaster, 0, 0.12, 3); N.vier([-60, 0, 7], [60, 0, 7], [60, 0, -30], [-60, 0, -30], 0, 0, 31, 14, [1, 1, 0.8, 0.8]);
    N.stil("#e2c39a", M.fliesen, 0, 0.1, 1.2); N.kasten(-6, 0, -0.1, 6, 0.06, 1.5, "h");
    const r = zufallVon(41);
    const haus = (x, b, z, h, c, m, dach) => {
      N.stil(c, m, 0, 0, 1.8); N.wand(x, 0, x + b, h, z, [0.8, 0.8, 1, 1]); N.vier([x + (x > 0 ? 0 : b), 0, z - (x > 0 ? 6 : 0)], [x + (x > 0 ? 0 : b), 0, z - (x > 0 ? 0 : 6)], [x + (x > 0 ? 0 : b), h, z - (x > 0 ? 0 : 6)], [x + (x > 0 ? 0 : b), h, z - (x > 0 ? 6 : 0)], 0, 0, 3, h / 1.8, [0.55, 0.7, 0.85, 0.6]);
      N.stil(dach, M.schindel, 0, 0.05, 2); N.vier([x - 0.4, h, z + 0.4], [x + b + 0.4, h, z + 0.4], [x + b - 0.6, h + b * 0.42, z - 3], [x + 0.6, h + b * 0.42, z - 3], 0, 0, b / 2, 2);
      N.stil("#fff0d2", M.putz); N.kasten(x - 0.2, h - 0.25, z, x + b + 0.2, h, z + 0.3, "h");
      const n = Math.max(2, Math.floor(b / 1.9));
      for (let y = 1.2; y < h - 2.2; y += 3.1) for (let i = 0; i < n; i += 1) {
        const fx = x + ((i + 0.5) * b) / n, an = r() < 0.68;
        N.stil("#fff0d2", M.putz, 0.05); N.kasten(fx - 0.58, y - 0.1, z, fx + 0.58, y + 1.85, z + 0.05, "h"); N.kasten(fx - 0.68, y - 0.2, z, fx + 0.68, y - 0.08, z + 0.2, "h");
        N.stil(an ? ["#f0a040", "#e58f38", "#f2b660"][Math.floor(r() * 3)] : "#4a5a86", M.damast, an ? 0.8 : 0.1, an ? 0 : 0.8, 0.8); N.wand(fx - 0.47, y, fx + 0.47, y + 1.75, z + 0.06, an ? [0.8, 0.8, 1.05, 1.05] : null);
        N.stil("#fff0d2", M.putz, 0.05); N.wand(fx - 0.03, y, fx + 0.03, y + 1.75, z + 0.07); N.wand(fx - 0.47, y + 1.1, fx + 0.47, y + 1.15, z + 0.07);
        if (an && r() < 0.4) { N.stil("#5a2c1c", M.putz, 0.1); N.kasten(fx - 0.6, y - 0.08, z, fx + 0.6, y + 0.16, z + 0.3, "h"); const [u0, v0, u1, v1] = feldUV(12, 4); N.stil(["#ff8fa3", "#ffd166", "#f28482"][Math.floor(r() * 3)], M.tiere, 0.12); N.durch = true; N.vier([fx - 0.6, y, z + 0.32], [fx + 0.6, y, z + 0.32], [fx + 0.6, y + 0.7, z + 0.32], [fx - 0.6, y + 0.7, z + 0.32], u0, v0, u1, v1); N.durch = false; }
      }
      N.stil("#8f4a34", M.ziegel, 0, 0, 1); N.kasten(x + b * 0.7, h + 0.6, z - 2.4, x + b * 0.7 + 0.8, h + b * 0.42 + 1.4, z - 1.6, "hu");
    };
    haus(-10.6, 5.7, -1.6, 9.2, "#d98a6a", M.putz, "#8f3f34"); haus(5.0, 5.4, -1.8, 7.0, "#8fb0a0", M.putz, "#5a4a62");
    haus(-17.6, 6.6, -2.6, 6.8, "#e6c27a", M.quader, "#8a4a3a"); haus(10.8, 6.4, -2.2, 10.2, "#d9a0a0", M.ziegel, "#5f4a6a");
    haus(-26, 8, -4, 9.6, "#9aa6c8", M.putz, "#6a3a44"); haus(17.6, 8, -4, 7.4, "#e8b87a", M.putz, "#8f3f34");
    // Der Kirchturm.
    N.stil("#d9c2a0", M.quader, 0, 0, 1.8); N.kasten(-15.4, 0, -14, -11.4, 26, -10, "hu", 0.7, 1); N.stil("#3f8f80", M.schindel, 0.02, 0.3, 2); N.t = lage(eins(), -13.4, 26, -12, 0, 1, Math.PI / 4); N.dreh(0, 0, 0, [[3.2, 0], [2.2, 1.6], [1.2, 2.4], [0.9, 5], [0.05, 13]], 4); N.t = null; const [cu0, cv0, cu1, cv1] = feldUV(8, 4); N.stil("#fff3d0", M.dinge, 0.8); N.scheibe(-13.4, 22, -9.95, 1.5, 20, cu0, cv0, cu1, cv1);
    // Die Stadt in Schichten, dahinter Hügel und Berge.
    for (const [z, h, c, e, u] of [[-26, 17, "#8a5f7a", 0.25, 0], [-46, 27, "#a3758a", 0.4, 0.37]]) { N.stil(c, M.stadt, e); N.durch = true; const w = -z * 1.9; for (let i = -1; i < 2; i += 1) N.vier([i * w - w / 2, 0, z], [i * w + w / 2, 0, z], [i * w + w / 2, h, z], [i * w - w / 2, h, z], u, 0.003, u + 1.6, 0.8); N.durch = false; }
    for (const [z, h, c, n, s] of [[-75, 26, "#9a7fa8", 14, 5], [-105, 52, "#b8a0c4", 11, 9]]) { N.stil(c, M.putz, 0.35); for (let i = 0; i < n; i += 1) { const x0 = (i / n - 0.5) * 320, x1 = ((i + 1) / n - 0.5) * 320, a = h * (0.55 + 0.45 * Math.sin(i * 2.3 + s)), b = h * (0.55 + 0.45 * Math.sin((i + 1) * 2.3 + s)); N.vier([x0, 0, z], [x1, 0, z], [x1, b, z], [x0, a, z], 0, 0, 1, 1, [0.8, 0.8, 1.1, 1.1]); } }
    // Strassenlaternen.
    for (const x of [-8.2, -4.9, 4.9, 8.2]) { N.stil("#2c2a38", M.putz, 0, 0.5); N.dreh(x, 0, 2.2, [[0.16, 0], [0.05, 0.3], [0.045, 3.1], [0.1, 3.2]], 8); N.stil("#ffe2a0", M.putz, 1); N.dreh(x, 3.2, 2.2, [[0.13, 0], [0.2, 0.42], [0.04, 0.55]], 8); }
  }
  // Wolken in echten Abständen, auf allen Höhen; ganz oben liegt ein Meer davon.
  function wolkenBauen(N) {
    const r = zufallVon(9);
    N.stil("#ffffff", M.wolke, 0.55); N.durch = true;
    const w = (x, y, z, g2, a) => { N.a = a; N.vier([x - g2, y - g2 * 0.5, z], [x + g2, y - g2 * 0.5, z], [x + g2, y + g2 * 0.5, z], [x - g2, y + g2 * 0.5, z], 0, 0.15, 1, 0.75); };
    const l = [];
    for (let i = 0; i < 70; i += 1) { const s = r() < 0.5 ? -1 : 1; l.push([s * (7 + r() * 34), 34 + i * 7 + r() * 9, -9 - r() * 38, 7 + r() * 9, 0.35 + r() * 0.4]); }
    for (let i = 0; i < 26; i += 1) { const s = i % 2 ? -1 : 1; l.push([s * (3 + r() * 40), 146 + r() * 9, -8 - r() * 40, 12 + r() * 10, 0.7 + r() * 0.25]); }
    l.sort((a, b) => a[2] - b[2]);
    for (const e of l) w(...e);
    // Heissluftballone und Vogelzüge.
    N.stil("#ffffff", M.tiere, 0.5);
    for (const [x, y, z, g2] of [[7.5, 27, -8, 2.6], [-11, 52, -14, 3.4], [9.5, 78, -12, 3.0], [-8.5, 168, -10, 3.0], [10, 196, -13, 3.6], [-9, 240, -10, 2.8]]) { N.a = 1; N.vier([x - g2, y - 2 * g2, z], [x + g2, y - 2 * g2, z], [x + g2, y + 2 * g2, z], [x - g2, y + 2 * g2, z], 0.502, 0.252, 0.748, 0.748); }
    N.durch = false; N.a = 1;
  }
