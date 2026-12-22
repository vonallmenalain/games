
  // ---------------------------------------------------------------------------
  // Eine Szene
  // ---------------------------------------------------------------------------
  // Die Zeit der Szene ist die Spielzeit des Laufs, zwischen zwei Schritten
  // weitergerechnet (tau, in Schritten): Alles, was fliegt, ist eine Formel.
  const lauf = () => state.demo?.S || state.S;
  let tau = 0;
  const tSek = () => tau * kern.DT;

  // Der nächste Wurf aus dieser Hand: wie weit ausgeholt ist (0 … 1), und wie lange der letzte her ist.
  const holt = { vor: 0, her: 9, art: "apfel" };
  function ausholen(S, von) {
    const A = S.A, t = (tau - S.abTick) * kern.DT;
    holt.vor = 0; holt.her = 9; holt.art = "apfel";
    if (S.schuss) return holt;
    for (const w of A.wuerfe) {
      if (w.von !== von) continue;
      const d = w.t - t;
      if (d <= 0) holt.her = Math.min(holt.her, -d);
      else if (d < 0.42) { holt.vor = Math.max(holt.vor, 1 - d / 0.42); holt.art = w.art; }
    }
    return holt;
  }
  // Wo die Hand ist: Ruhe → Ausholen → Wurf (genau am Ort O) → zurück.
  const handOrt = { x: 0, y: 0, da: "" };
  function wurfHand(S, von, O, b) {
    const h = ausholen(S, von), rx = O.x + b * 0.32, ry = O.y - 1.35;
    handOrt.da = "";
    if (h.her < 0.34 && h.vor < 0.35) { const k = h.her / 0.34; handOrt.x = lerp(O.x + b * 0.05, rx, k * k); handOrt.y = lerp(O.y + 0.12 * (1 - k), ry, k * k); return; }
    if (h.vor > 0) {
      const k = h.vor;
      if (k < 0.6) { const u = k / 0.6; handOrt.x = lerp(rx, O.x - b * 0.22, u); handOrt.y = lerp(ry, O.y - 1.6, u); } else { const u = (k - 0.6) / 0.4; handOrt.x = lerp(O.x - b * 0.22, O.x, u); handOrt.y = lerp(O.y - 1.6, O.y, u * u); }
      handOrt.da = h.art; return;
    }
    handOrt.x = rx; handOrt.y = ry;
  }

  // Wolken: drei flache Bänke, die langsam ziehen.
  const WOLKEN = [[-3.6, 7.0, 1.0], [2.6, 8.4, 0.8], [7.4, 6.4, 1.15], [-8.6, 8.8, 0.9]];
  function zeichneWolken(A) {
    if (P.wolken || P.polar) return;
    const breit = A.R - A.L + 6;
    g.fillStyle = P.dunst;
    for (const [x0, y, s] of WOLKEN) {
      let x = x0 + state.zeit * 0.09 * s + state.wolkenWeg;
      x = A.L - 3 + ((((x - A.L + 3) % breit) + breit) % breit);
      g.beginPath();
      g.moveTo(x - 1.5 * s, y); g.lineTo(x + 1.6 * s, y);
      g.quadraticCurveTo(x + 1.7 * s, y + 0.32 * s, x + 1.0 * s, y + 0.34 * s); g.quadraticCurveTo(x + 0.8 * s, y + 0.78 * s, x + 0.2 * s, y + 0.62 * s); g.quadraticCurveTo(x - 0.3 * s, y + 0.86 * s, x - 0.62 * s, y + 0.42 * s); g.quadraticCurveTo(x - 1.5 * s, y + 0.5 * s, x - 1.5 * s, y);
      g.fill();
    }
  }

  const FLOCKEN = Array.from({ length: 74 }, (_, i) => { const r = kern.wuerfel(i * 77 + 5); r(); return { x: r(), y: r(), v: 0.7 + r() * 0.9, s: 0.03 + r() * r() * 0.1, w: r() * TAU }; });
  function zeichneWetter(A) {
    const wind = state.windBild, B = A.R - A.L + 2, H = A.T - A.B + 1;
    if (P.wetter === "schnee") {
      g.fillStyle = P.schneeL; g.beginPath();
      for (const f of FLOCKEN) {
        const y = A.T + 0.5 - (((f.y * H + state.zeit * f.v * 1.5) % H + H) % H);
        const x = A.L - 1 + ((((f.x * B + Math.sin(state.zeit * 0.8 + f.w) * 0.4 + state.windWeg * f.v) % B) + B) % B);
        g.moveTo(x + f.s, y); g.arc(x, y, f.s, 0, TAU);
      }
      g.fill();
    } else if (P.wetter === "laub" || Math.abs(wind) > 0.3) {
      // Der Wind trägt Blätter – und Striche, an denen man ihn sieht.
      const n = P.wetter === "laub" ? 30 : 14;
      for (let i = 0; i < n; i += 1) {
        const f = FLOCKEN[i], x = A.L - 1 + ((((f.x * B + state.windWeg * 2.2 * f.v) % B) + B) % B), y = 0.6 + f.y * 10 + Math.sin(state.zeit * 2 * f.v + f.w) * 0.5;
        if (i % 3) { const l = 0.5 + 0.35 * Math.abs(wind); g.globalAlpha = 0.5; strich(g, P.schneeL, 0.03, [x, y, x - Math.sign(wind || 1) * l, y + 0.05]); g.globalAlpha = 1; } else {
          const c = Math.cos(state.zeit * 5 * f.v + f.w) * 0.16, s = 0.1;
          fl(g, i % 2 ? HL("#e0a030") : HL("#7a5a3a"), [x - 0.17, y, x, y + s + c * 0.4, x + 0.17, y + 0.03, x, y - s * 0.6 + c * 0.4]);
        }
      }
    }
  }

  // Die Gegner: blasse kleine Schützen hinten auf dem Platz, mit Namen.
  const PLAETZE = [-0.95, 1.05, -3.15, 3.0, 0.2, -1.9, 2.1, -4.0, 4.1];
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit" || state.demo) return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    let i = 0;
    const namen = [];
    orte.forEach((o) => {
      // Wem zugeschaut wird, steht schon als Tell da.
      if (o.ziel) return;
      if (i >= PLAETZE.length) return;
      const x = PLAETZE[i], y = 0.42 - (i % 2) * 0.12, w = o.a * Math.PI / 180;
      i += 1;
      welt();
      g.globalAlpha = 0.62 * (o.blass ?? 1);
      g.translate(x, y);
      const f = o.farbe || "#d9c7ff";
      fl(g, f, [-0.3, 0, -0.24, 0.55, -0.1, 0.72, 0.1, 0.72, 0.24, 0.55, 0.3, 0]); rund(g, f, 0, 0.9, 0.16);
      g.translate(0, 0.72); g.rotate(w);
      strich(g, f, 0.09, [-0.2, 0, 0.62, 0], "butt"); g.lineWidth = 0.07; g.beginPath(); g.moveTo(0.36, 0.4); g.quadraticCurveTo(0.62, 0.2, 0.58, 0); g.quadraticCurveTo(0.62, -0.2, 0.36, -0.4); g.stroke();
      g.globalAlpha = 1;
      namen.push({ ...o, sx: X(x) / view.dpr, sy: Y(y + 1.5) / view.dpr, weit: "" });
    });
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.save(); window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH }); g.restore();
  }

  // Ein Plakat hinlegen – ganz, oder (im Wechsel) nur so weit der Kreis
  // reicht: in schmalen Streifen kopiert statt mit einer weichen Maske, das
  // ist viel billiger; die Treppen verdeckt der Ring.
  let kreis = null;
  function blattLegen(c) {
    pixel();
    if (!kreis) { g.drawImage(c, 0, 0); return; }
    const { x, y, r } = kreis, h = 6;
    for (let py = Math.max(0, Math.floor((y - r) / h) * h); py < Math.min(view.ph, y + r); py += h) {
      const dy = Math.max(Math.abs(py - y), Math.abs(py + h - y)) - h * 0.5, l = r * r - dy * dy;
      if (l <= 0) continue;
      const b = Math.sqrt(l), x0 = Math.max(0, Math.round(x - b)), x1 = Math.min(view.pw, Math.round(x + b)), hh = Math.min(h, view.ph - py);
      if (x1 > x0) g.drawImage(c, x0, py, x1 - x0, hh, x0, py, x1 - x0, hh);
    }
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  }

  // Der Markt mit allem, was darauf geschieht.
  function zeichneMarkt(sz, ruht) {
    const A = V, S = lauf(), t = tSek(), b = plakatHolen(sz, true);
    blattLegen(b.c);
    welt();
    zeichneWolken(A);
    const wind = ruht ? 0 : state.windBild;
    // Fahnen an den Giebeln.
    for (const s of [-1, 1]) { strich(g, P.holz, 0.09, [s * 5.0, 8.7, s * 4.5, 10.15]); fahne(s * 4.5, 10.1, 1.35, 0.85, Math.abs(wind) < 0.12 ? 0.16 : wind / 1.7, s); }
    if (P.fackeln) for (const s of [-1, 1]) { strich(g, P.holz, 0.13, [s * 4.98, 4.0, s * 4.55, 4.4]); flamme(s * 4.55, 4.4, 0.62, s * 3); }
    // Der Hut auf der Stange.
    g.save(); g.translate(1.72, 4.55); g.rotate(Math.sin(state.zeit * 1.7) * 0.05 - clamp(wind, -2, 2) * 0.1);
    fl(g, DK("#3f6d4c"), [-0.5, 0, 0.52, 0, 0.5, 0.1, 0.27, 0.13, 0.16, 0.5, -0.18, 0.52, -0.26, 0.13, -0.5, 0.1]); fl(g, HL("#5b9a68"), [-0.5, 0.04, -0.26, 0.13, -0.18, 0.52, 0.0, 0.51, -0.05, 0.12, 0, 0.04]); strich(g, HL(GOLD), 0.07, [0.2, 0.16, 0.5, 0.55, 0.46, 0.86]);
    g.restore();
    zeichneGeister();
    welt();

    const mit = ruht || S.schuss ? null : S.A.mit, bald = !ruht && !S.schuss ? S.A : null;
    // In den Lauben.
    if (bald && (mit.includes("fenster") || state.laube > 0.02)) for (const s of [-1, 1]) {
      const O = s < 0 ? kern.ORT.laubeL : kern.ORT.laubeR; wurfHand(S, O === kern.ORT.laubeL ? "laubeL" : "laubeR", { x: O.x, y: O.y + 0.55 }, -s);
      const k = state.laube, cx = O.x + s * 0.28;
      g.save(); g.beginPath(); g.rect(cx - 1.5, 6.6, 3, 4); g.clip();
      g.translate(0, -1.4 * (1 - k)); werfer(s < 0 ? "walter" : "hedwig", cx, 5.75, -s, handOrt.x, Math.max(6.7, handOrt.y), handOrt.da, 0);
      g.restore();
    }
    // Der Knecht des Vogts wirft Steine und Töpfe.
    if (state.knecht > 0.02) {
      const O = kern.ORT.knecht; wurfHand(S, "knecht", O, -1);
      const rx = 2.2 * (1 - state.knecht) * (1 - state.knecht);
      werfer("knecht", O.x + 0.42 + rx, 0.12, -1, handOrt.x + rx, handOrt.y, handOrt.da, 0);
    }
    // Walter und Hedwig mit ihren Körben.
    const freut = state.jubel;
    for (const s of [-1, 1]) {
      const O = s < 0 ? kern.ORT.links : kern.ORT.rechts, cx = O.x + s * 0.34;
      if (ruht) { handOrt.x = O.x - s * 0.3; handOrt.y = freut > 0.2 ? 2.4 : 1.2; handOrt.da = ""; } else wurfHand(S, s < 0 ? "links" : "rechts", O, -s);
      werfer(s < 0 ? "walter" : "hedwig", cx, s < 0 ? 0.36 : 0.2, -s, handOrt.x, handOrt.y, handOrt.da, handOrt.da ? 0 : freut);
      korb(cx + s * 0.06, 0.0, s);
    }
    if (!ruht && !S.schuss) {
      // Die Wippe mit dem grossen Korb, der Mehlsack fällt darauf.
      if (mit.includes("korb")) wippe(S, t);
      for (const F of S.A.fass) {
        const tt = t - S.abTick * kern.DT - F.t;
        if (tt < -0.2 || tt > F.ende + 0.3) continue;
        fass(F.x0 + F.v * tt, 0.66, -F.v * tt / 0.66);
      }
    }
    tell(state.w, state.blick, state.sehne, state.bolzenDa, state.sehne > 0.985, state.rueck);
    if (ruht) return;
    zeichneSchild(S);
    zeichneDinge(S, t);
    zeichneBolzen(S, t);
    welt();
    zeichneVisier(S);
    zeichneFleck();
    zeichneKraenze();
    zeichneTeile();
    zeichneWetter(A);
    zeichneVolk(b);
    zeichneZahlen();
  }

  function korb(x, y, s) {
    for (let i = 0; i < 4; i += 1) { g.save(); g.translate(x - 0.24 + i * 0.16, y + 0.42 + (i % 2) * 0.05); g.scale(0.15, 0.15); g.fillStyle = CREME; g.beginPath(); g.arc(0, 0, 1.2, 0, TAU); g.fill(); g.fillStyle = i % 2 ? ROT : ROT_S; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }
    fl(g, HL(HOLZ), [x - 0.36, y + 0.42, x + 0.36, y + 0.42, x + 0.27, y, x - 0.27, y]); fl(g, DK(HOLZ), [x + 0.04, y + 0.42, x + 0.36, y + 0.42, x + 0.27, y, x + 0.04, y]);
    strich(g, DK(LEDER), 0.04, [x - 0.33, y + 0.28, x + 0.33, y + 0.28], "butt"); strich(g, DK(LEDER), 0.04, [x - 0.3, y + 0.14, x + 0.3, y + 0.14], "butt");
  }
  function fass(x, y, w) {
    g.globalAlpha = 0.32; rund(g, TINTE, x, 0.03, 0.74, 0.1); g.globalAlpha = 1;
    rund(g, TINTE, x, y, 0.72); rund(g, HL(HOLZ), x, y, 0.64);
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, 0.64, 0, TAU); g.clip(); g.fillStyle = DK(HOLZ); g.fillRect(0.12, -0.7, 0.6, 1.4);
    g.rotate(w); for (let i = -2; i <= 2; i += 1) strich(g, DK(LEDER), 0.045, [-0.7, i * 0.24, 0.7, i * 0.24], "butt"); fl(g, HL(LEDER), [-0.62, -0.09, -0.62, 0.09, 0.62, 0.09, 0.62, -0.09]);
    g.restore();
    g.strokeStyle = HL("#5a6b78"); g.lineWidth = 0.09; g.beginPath(); g.arc(x, y, 0.6, 0, TAU); g.stroke();
  }
  function wippe(S, t) {
    const ab = t - S.abTick * kern.DT;
    let K0 = null;
    for (const k of S.A.korb) if (ab < k.t + 1.1) { K0 = k; break; }
    if (!K0) K0 = S.A.korb[S.A.korb.length - 1];
    if (!K0) return;
    const s = K0.seite === "korbL" ? -1 : 1, d = ab - K0.t;    // d = 0: der Korb schnellt hoch
    const da = clamp((d + 1.5) / 0.35, 0, 1) * clamp((1.3 - d) / 0.35, 0, 1);
    if (da <= 0) return;
    const cx = s * 1.72, neig = d < 0 ? -0.24 : lerp(-0.24, 0.3, Math.min(1, d / 0.07)) + Math.sin(d * 18) * 0.05 * Math.exp(-d * 5);
    g.save(); g.translate(cx, -0.9 * (1 - da)); g.scale(s, 1);
    fl(g, DK(HOLZ), [-0.3, 0, 0, 0.62, 0.3, 0]);
    g.save(); g.translate(0, 0.62); g.rotate(neig);
    fl(g, DK(LEDER), [-1.2, -0.08, -1.2, 0.09, 1.3, 0.09, 1.3, -0.08]); fl(g, HL(HOLZ), [-1.2, 0, -1.2, 0.09, 1.3, 0.09, 1.3, 0]);
    // Der Korb vorne – voll, bis er schnellt.
    if (d < 0.02) for (let i = 0; i < 5; i += 1) { rund(g, CREME, 0.58 + i * 0.15, 0.55 + (i % 2) * 0.09, 0.16); rund(g, i % 2 ? ROT : ROT_S, 0.58 + i * 0.15, 0.55 + (i % 2) * 0.09, 0.125); }
    fl(g, HL(HOLZ), [0.4, 0.52, 1.36, 0.52, 1.24, 0.09, 0.52, 0.09]); fl(g, DK(HOLZ), [0.94, 0.52, 1.36, 0.52, 1.24, 0.09, 0.94, 0.09]);
    g.restore();
    // Der Mehlsack.
    const sy = d < 0 ? 1.0 + 60 * d * d * (d > -0.42 ? 1 : 0) + (d <= -0.42 ? 12 : 0) : 0.28 + 0.1 * Math.exp(-d * 6);
    if (sy < 11) { fl(g, HL("#f1e4c4"), [-1.36, sy, -1.44, sy + 0.55, -1.12, sy + 0.82, -0.72, sy + 0.8, -0.44, sy + 0.5, -0.52, sy]); fl(g, DK("#f1e4c4"), [-0.86, sy, -0.82, sy + 0.8, -0.72, sy + 0.8, -0.44, sy + 0.5, -0.52, sy]); strich(g, DK(LEDER), 0.06, [-1.08, sy + 0.76, -0.78, sy + 0.76]); }
    g.restore();
  }
  function zeichneSchild(S) {
    if (!S.A.schild || S.schuss) return;
    const s = kern.schildBei(S, tau);
    if (!s || s.y > 13.4) return;
    welt();
    strich(g, P.holz, 0.06, [s.x - 0.55, s.y + 0.5, s.x * 0.75 - 0.4, s.y + 9], "butt"); strich(g, P.holz, 0.06, [s.x + 0.55, s.y + 0.5, s.x * 0.75 + 0.4, s.y + 9], "butt");
    g.save(); g.translate(s.x, s.y); g.rotate(-s.neig * 0.5);
    fl(g, TINTE, [-0.95, -0.65, -0.95, 0.65, 0.95, 0.65, 0.95, -0.65]); fl(g, HL(HOLZ), [-0.85, -0.55, -0.85, 0.55, 0.85, 0.55, 0.85, -0.55]); fl(g, DK(HOLZ), [0.2, -0.55, 0.2, 0.55, 0.85, 0.55, 0.85, -0.55]);
    // Der goldene Bär des Wirtshauses.
    fl(g, HL(GOLD), [-0.5, -0.36, -0.46, 0.02, -0.56, 0.16, -0.44, 0.3, -0.3, 0.24, -0.1, 0.3, 0.3, 0.28, 0.52, 0.06, 0.5, -0.36, 0.32, -0.36, 0.28, -0.12, -0.16, -0.12, -0.22, -0.36]);
    for (const st of state.stecken) if (st.art === "schild") { g.save(); g.translate(st.x, st.y); g.rotate(st.w); strich(g, TINTE, 0.12, [-0.7, 0, 0, 0], "butt"); strich(g, "#fff3d2", 0.06, [-0.68, 0, 0, 0], "butt"); fl(g, GOLD, [-0.76, 0.12, -0.5, 0, -0.76, -0.12]); g.restore(); }
    g.restore();
  }

  function zeichneDinge(S, t) {
    welt();
    // Zuerst die Schatten am Boden: Wo ein Apfel ankommt, zieht er sich zusammen.
    for (const d of S.dinge) {
      const tt = t - d.tick * kern.DT + d.rest, y = kern.dingY(d, tt), x = kern.dingX(d, tt), k = clamp(1 - y / 9, 0, 1);
      g.globalAlpha = 0.1 + 0.4 * k * k; rund(g, TINTE, x, 0.0, d.r * (1.5 - 0.6 * k), 0.14 * (1.3 - 0.5 * k));
      if (d.art === "apfel" && y < 3.4 && d.vy - d.g * tt < 0) { g.globalAlpha = clamp((3.4 - y) / 2, 0, 1) * (0.55 + 0.45 * Math.sin(state.zeit * 24)); g.strokeStyle = CREME; g.lineWidth = 0.07; g.beginPath(); g.ellipse(x, 0, d.r * 1.9, 0.24, 0, 0, TAU); g.stroke(); }
    }
    g.globalAlpha = 1;
    for (const d of S.dinge) {
      const tt = t - d.tick * kern.DT + d.rest, x = kern.dingX(d, tt), y = kern.dingY(d, tt);
      if (d.art === "topf") {
        welt(); flamme(x, y + d.r * 0.6, 0.72 + 0.08 * Math.sin(state.zeit * 20), d.nr);
        if (Math.random() < 0.12) teil("saft", x, y + 0.7, -d.vx * 0.2, 1, 0.4, 0.07, "#ffb347");
        lege(dingBild("topf", d.r), x, y, Math.sin(tt * 3 + d.nr) * 0.14);
      } else lege(dingBild(d.art, d.r), x, y, d.art === "stein" ? tt * 2.6 : -(d.vx < 0 ? -1 : 1) * (tt * 2.2 + d.nr));
      if (d.art === "gold" && !ruhig()) {
        welt(); g.save(); g.translate(x, y); const u = (state.zeit * 1.6 + d.nr * 0.3) % 1, r = d.r * 0.55 * Math.sin(u * Math.PI);
        g.rotate(0.3); fl(g, "#fffbe0", [-r + d.r * 0.55, d.r * 0.55, d.r * 0.55 - r * 0.16, d.r * 0.55 + r * 0.16, d.r * 0.55, d.r * 0.55 + r, d.r * 0.55 + r * 0.16, d.r * 0.55 + r * 0.16, d.r * 0.55 + r, d.r * 0.55, d.r * 0.55 + r * 0.16, d.r * 0.55 - r * 0.16, d.r * 0.55, d.r * 0.55 - r, d.r * 0.55 - r * 0.16, d.r * 0.55 - r * 0.16]); g.restore();
      }
    }
  }

  // Die Bolzen und ihre Spur: ein heller Keil, der stehen bleibt, wenn einer mehrere trifft.
  function spur(b, t0, t1, a, breit) {
    const x0 = kern.dingX(b, t0), y0 = kern.dingY(b, t0), x1 = kern.dingX(b, t1), y1 = kern.dingY(b, t1);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * breit, ny = (x1 - x0) / l * breit;
    g.globalAlpha = a; fl(g, CREME, [x0, y0, x1 + nx, y1 + ny, x1 - nx, y1 - ny]); g.globalAlpha = 1;
  }
  function zeichneBolzen(S, t) {
    welt();
    for (const s of SPUREN) { const k = (state.zeit - s.seit) / (s.n > 1 ? 0.45 : 0.16); if (k < 1) spur(s.b, s.n > 1 ? 0 : Math.max(0, s.t1 - 0.1), s.t1, (1 - k) * (s.n > 1 ? 0.95 : 0.6), (s.n > 1 ? 0.05 + 0.035 * s.n : 0.05) * (1 - 0.5 * k)); }
    for (const b of S.bolzen) {
      const tt = Math.max(0, t - b.tick * kern.DT);
      spur(b, Math.max(0, tt - (b.n > 1 ? 0.4 : 0.12)), tt, 0.75, 0.05 + 0.03 * Math.min(5, b.n));
      bolzenForm(kern.dingX(b, tt), kern.dingY(b, tt), Math.atan2(b.vy - b.g * tt, b.vx + b.ax * tt));
    }
  }

  // Wohin der Bolzen fliegt: eine gepunktete Linie, die mit dem Fortschritt kürzer wird.
  function visierLang(S) { return S.schuss ? Math.max(1.9, 3.4 - 0.5 * S.schuss.B.n) : kern.drei(S.A.q, 6.0, 3.6, 2.6); }
  function zeichneVisier(S) {
    if (state.endet || state.sehne < 0.06 || (S.schuss && (S.schuss.phase !== "zielen" || S.schuss.weg))) return;
    const b = kern.bolzenNeu(state.w, state.sehne * K.STUFEN, S.wind);
    const v = Math.hypot(b.vx, b.vy), L = visierLang(S) * (0.35 + 0.65 * state.sehne), fl0 = (state.zeit * 1.6) % 0.5;
    for (let l = 0.3 + fl0; l < L; l += 0.5) {
      const tt = l / v, k = 1 - l / L, r = 0.045 + 0.045 * k;
      const x = kern.dingX(b, tt), y = kern.dingY(b, tt);
      g.globalAlpha = Math.min(1, k * 1.6) * 0.9; rund(g, TINTE, x, y, r + 0.035); rund(g, "#fff8e0", x, y, r);
    }
    g.globalAlpha = 1;
  }

  // Der Apfel, der gefallen ist.
  function zeichneFleck() {
    const F = state.fleck;
    if (!F) return;
    const k = Math.min(1, (state.zeit - F.t0) / 0.12), r = F.r * 2.1 * k;
    g.save(); g.translate(F.x, 0.0);
    fl(g, CREME, F.p.map((v, i) => v * r * (i % 2 ? 0.34 : 1.12))); fl(g, ROT, F.p.map((v, i) => v * r * (i % 2 ? 0.27 : 1)));
    rund(g, "#fff6d8", 0.1 * r, 0.02, 0.4 * r, 0.1 * r); rund(g, "#5a3420", 0.02 * r, 0.03, 0.05 * r, 0.03 * r); rund(g, "#5a3420", 0.2 * r, 0.0, 0.05 * r, 0.03 * r);
    g.restore();
  }

  // Der Schuss: Tell links, Walter rechts, eine Scheibe, ein Apfel.
  function zeichneSchuss(sz) {
    const S = lauf(), X0 = S.schuss, t = tSek(), b = plakatHolen(sz, true), A = V;
    const B = X0 ? X0.B : state.letzter;
    blattLegen(b.c);
    if (!B) return;
    welt();
    const ziel = X0 ? kern.zielOrt(S, tau) : { x: B.x, y: B.y };
    const D = B.x, still = X0 && X0.phase === "zielen", ts = still ? t - X0.seit * kern.DT : 0;
    // Der Herzschlag geht durch die Scheibe.
    if (still) {
      const h = (ts * 1.15) % 1, sr = A.hoch ? 4.3 : 3.5, sy = A.hoch ? 5.0 : 4.3;
      g.globalAlpha = 0.55 * (1 - h) * (1 - h); g.strokeStyle = CREME; g.lineWidth = 0.1 + 0.16 * (1 - h);
      g.beginPath(); g.arc(D - 0.15, sy, sr * (1.06 + 0.3 * h), Math.PI * 0.02, Math.PI * 0.98); g.stroke(); g.globalAlpha = 1;
    }
    fahnenmast(D * 0.5 - 1.5, A.hoch ? 6.0 : 5.2);
    walter(B, ziel, t, X0, ansichtVon(sz).R);
    tell(state.w, state.blick, state.sehne, state.bolzenDa, state.sehne > 0.985, state.rueck);
    for (const st of state.stecken) if (st.art === "stamm") { g.save(); g.translate(st.x, st.y); g.rotate(st.w + Math.sin((state.zeit - st.t0) * 60) * 0.06 * Math.exp(-(state.zeit - st.t0) * 7)); bolzenForm(0.24, 0, 0); g.restore(); }
    zeichneBolzen(S, t);
    welt();
    zeichneVisier(S);
    zeichneKraenze();
    zeichneTeile();
    zeichneZahlen();
  }
  function fahnenmast(x, h) { strich(g, "#0c1530", 0.09, [x, 0.7, x, h], "butt"); fahne(x, h, 1.3, 0.8, Math.abs(state.windBild) < 0.12 ? 0.16 : state.windBild / 5, 2); }
  function walter(B, z, t, X0, rechts) {
    const wippt = B.wipp > 0, boden = z.y - B.y - 0.01;
    const getroffen = !X0 || X0.phase === "jubel", schreck = state.schreck > 0 ? state.schreck : 0;
    // Kommt der Bolzen zu tief, springt Walter zur Seite, bevor er da ist.
    const sk = state.sprung ? clamp((state.zeit - state.sprung) / 0.16, 0, 1) : 0, weg = Math.min(1.45, rechts - B.x - 0.5) * sk * (2 - sk), hops = Math.sin(sk * Math.PI) * 0.4;
    g.globalAlpha = 0.35; rund(g, TINTE, B.x + (wippt ? 0 : weg), 0.02, 0.8, 0.1); g.globalAlpha = 1;
    if (wippt) { const w = Math.sin(t * 2.2) * 0.1; g.save(); g.translate(B.x, 0.02); g.rotate(w); fl(g, DK(HOLZ), [-0.42, 0, -0.52, 0.5, -0.42, 0.97 + boden - 0.95, 0.42, 0.97 + boden - 0.95, 0.52, 0.5, 0.42, 0]); fl(g, HL(HOLZ), [-0.42, 0, -0.52, 0.5, -0.42, 0.97 + boden - 0.95, 0.06, 0.97 + boden - 0.95, 0.08, 0.5, 0.06, 0]); strich(g, TINTE, 0.07, [-0.48, 0.25, 0.48, 0.25], "butt"); strich(g, TINTE, 0.07, [-0.48, 0.72, 0.48, 0.72], "butt"); g.restore(); }
    // Er reicht genau bis unter den Apfel.
    const s = (B.y - B.r * 0.88) / 2.02;
    g.save(); g.translate(B.x + weg, Math.max(0, boden) * (1 - sk) + hops + (sk ? 0 : schreck * 0.12)); g.scale(-s, s);
    strich(g, DK(LEDER), 0.21, [-0.13, 0.8, -0.15, 0.1]); strich(g, HL(LEDER), 0.21, [0.13, 0.8, 0.15, 0.1]); strich(g, DK(HAAR), 0.16, [-0.2, 0.07, -0.08, 0.07]); strich(g, DK(HAAR), 0.16, [0.2, 0.07, 0.08, 0.07]);
    const auf = (getroffen && !state.endet) || sk > 0;
    glied(DK(HEMD), 0.18, -0.26, 1.38, auf ? -0.62 : -0.36, auf ? 2.0 : 0.78, 0.36, auf ? 1 : -1); glied(HL(HEMD), 0.18, 0.26, 1.38, auf ? 0.62 : 0.36, auf ? 2.0 : 0.78, 0.36, auf ? -1 : 1);
    fl(g, HL(HEMD), [-0.32, 0.72, -0.29, 1.42, -0.14, 1.52, 0.14, 1.52, 0.29, 1.42, 0.32, 0.72]); fl(g, DK(HEMD), [-0.32, 0.72, -0.29, 1.42, -0.14, 1.52, -0.02, 1.52, -0.02, 0.72]);
    fl(g, HL("#4f8a5c"), [0.1, 0.9, 0.12, 1.5, 0.28, 1.42, 0.3, 0.9]); fl(g, DK("#4f8a5c"), [-0.3, 0.9, -0.28, 1.42, -0.12, 1.5, -0.1, 0.9]); fl(g, DK(LEDER), [-0.31, 0.83, -0.31, 0.95, 0.31, 0.95, 0.31, 0.83]);
    rund(g, HL(HAUT), 0, 1.76, 0.225, 0.25); fl(g, HL("#d99b3d"), [-0.25, 1.7, -0.27, 1.9, -0.13, 2.03, 0.14, 2.03, 0.27, 1.9, 0.25, 1.7, 0.18, 1.88, -0.16, 1.88]);
    // Die Augen sind verbunden.
    if (!auf) { fl(g, HL("#ffffff"), [-0.24, 1.74, -0.24, 1.84, 0.24, 1.84, 0.24, 1.74]); fl(g, HL("#ffffff"), [-0.22, 1.8, -0.42, 1.68, -0.36, 1.6, -0.2, 1.74]); } else { strich(g, TINTE, 0.035, [0.05, 1.76, 0.1, 1.8, 0.15, 1.76]); strich(g, TINTE, 0.035, [-0.15, 1.76, -0.1, 1.8, -0.05, 1.76]); }
    g.fillStyle = TINTE; g.beginPath(); if (sk) { g.arc(0, 1.62, 0.06, 0, TAU); g.fill(); } else if (auf) { g.arc(0, 1.65, 0.08, Math.PI, TAU); g.fill(); } else strich(g, TINTE, 0.03, [-0.06, 1.62, 0.06, 1.62]);
    g.restore();
    if (!getroffen) { const f = state.apfelFall; lege(dingBild("apfel", B.r), z.x + (f ? f.x : 0), z.y + (f ? f.y : 0), f ? f.w : 0); welt(); }
  }

  // ---------------------------------------------------------------------------
  // Der Wechsel: Ein Plakat geht als Kreis im andern auf
  // ---------------------------------------------------------------------------
  function wechsle(zu, x, y, dauer, warten = 0) {
    if (state.wechsel) state.szene = state.wechsel.zu;
    state.wechsel = { zu, x, y, dauer, t0: state.zeit + warten };
  }
  function szeneMalen(sz, ruht) {
    P = farbenVon(sz); V = ansichtVon(sz);
    if (sz.art === "schuss") zeichneSchuss(sz); else zeichneMarkt(sz, ruht);
  }
  function zeichnen() {
    if (!g || !state.S || !view.markt || !state.szene) return;
    const S = lauf();
    const laeuft = state.demo || ((state.phase === "spiel" || state.phase === "zuschauen") && !state.endet);
    tau = laeuft && !S.aus ? S.tick - 1 + clamp((state.demo ? state.demo.rest : state.rest) / K.TAKT_MS, 0, 1) : S.tick;
    if (tau < 0) tau = 0;
    const st = ruhig() ? 0 : state.stoss * state.stoss * 7 * view.dpr;
    wackelX = st ? (Math.random() - 0.5) * st : 0; wackelY = st ? (Math.random() - 0.5) * st : 0;
    const w = state.wechsel;
    const schussLaeuft = (z) => z.art !== "schuss" && Boolean(S.schuss);
    szeneMalen(state.szene, schussLaeuft(state.szene));
    if (w && state.zeit > w.t0) {
      const k = clamp((state.zeit - w.t0) / w.dauer, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
      // Der Mittelpunkt steht in der alten Ansicht.
      const cx = X(w.x), cy = Y(w.y), weit = Math.hypot(Math.max(cx, view.pw - cx), Math.max(cy, view.ph - cy)) + 40, r = weit * e;
      kreis = { x: cx, y: cy, r };
      szeneMalen(w.zu, schussLaeuft(w.zu));
      kreis = null;
      g.restore(); pixel();
      const d = view.dpr;
      g.strokeStyle = CREME; g.lineWidth = 13 * d * (1 - 0.45 * k); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
      g.strokeStyle = TINTE; g.lineWidth = 4 * d; g.beginPath(); g.arc(cx, cy, r + 11 * d, 0, TAU); g.stroke();
      if (k >= 1) { state.szene = w.zu; state.wechsel = null; }
    }
    zeichneWort();
    zeichneAnsage();
    zeichneZug();
    pixel();
  }

  // Das grosse Wort am Himmel: der Titel des Plakats, solange es neu ist.
  function zeichneWort() {
    const W = state.wort;
    if (!W) return;
    const t = state.zeit - W.t0;
    if (t < 0) return;
    if (t > W.dauer) { state.wort = null; return; }
    const A = view.markt, d = view.dpr, bw = wortBreite(W.text);
    const h = Math.min((view.hoch ? 0.8 : 0.42) * view.cssW / bw, (view.hoch ? 1.55 : 1.3) * A.mc) * d, y0 = (view.frei + 8) * d + h * 1.2;
    g.lineJoin = "miter"; g.miterLimit = 1.6;
    // Zuerst alle dunklen Ränder, dann alle Buchstaben.
    for (const farbe of [TINTE, CREME]) {
      let px = view.pw / 2 - bw * h / 2, i = 0;
      g.strokeStyle = farbe; g.lineWidth = farbe === TINTE ? 0.36 : 0.21; g.lineCap = farbe === TINTE ? "square" : "butt";
      for (const z of W.text) {
        const [, ...zuege] = SCHRIFT[z];
        // Buchstabe um Buchstabe fällt das Wort ins Bild.
        const k = clamp((t - i * 0.045) / 0.22, 0, 1), aus = clamp((W.dauer - t - (W.text.length - i) * 0.02) / 0.25, 0, 1), dy = (1 - k) * (1 - k) * -h * 1.6;
        g.globalAlpha = Math.min(k, aus);
        g.setTransform(h, 0, 0, -h, px, y0 + dy);
        for (const p of zuege) { g.beginPath(); g.moveTo(p[0], p[1]); for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); g.stroke(); }
        px += nach(W.text, i) * h; i += 1;
      }
    }
    g.globalAlpha = 1; pixel();
  }

  // Die Ansage: ein Papierstreifen oben im Bild.
  function zeichneAnsage() {
    const A = state.ansage;
    if (!A || state.phase === "bereit") return;
    const t = state.zeit - A.t0;
    if (t < 0) return;
    if (t > A.dauer) { state.ansage = null; return; }
    const d = view.dpr, gr = Math.round(clamp(view.cssW / 27, 13, 19) * d);
    pixel();
    g.font = `800 ${gr}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    const w = Math.min(g.measureText(A.text).width, view.pw - gr * 2.4), auf = clamp(t / 0.16, 0, 1), zu = clamp((A.dauer - t) / 0.2, 0, 1), k = Math.min(1 - (1 - auf) * (1 - auf), zu);
    const unter = state.wort && state.wort.dauer < 99 ? Math.min((view.hoch ? 0.8 : 0.42) * view.cssW / wortBreite(state.wort.text), (view.hoch ? 1.55 : 1.3) * view.markt.mc) * d * 1.24 + 8 * d : 0;
    const cx = view.pw / 2, cy = view.frei * d + unter + gr * 1.75, hb = (w / 2 + gr * 0.95) * k, hh = gr * 0.98;
    g.fillStyle = TINTE; g.fillRect(cx - hb - 3 * d, cy - hh - 3 * d, 2 * hb + 6 * d, 2 * hh + 6 * d);
    g.fillStyle = CREME; g.fillRect(cx - hb, cy - hh, 2 * hb, 2 * hh);
    if (k > 0.85) { g.globalAlpha = (k - 0.85) / 0.15; g.fillStyle = TINTE; g.fillText(A.text, cx, cy + d, w); g.globalAlpha = 1; }
  }

  // Der Zug des Fingers: ein Ring, wo er aufgesetzt hat, und das Band bis zum
  // Finger. Vor dem Start zeigt ihn die Vorführung – so sieht man, was zu tun ist.
  function zeichneZug() {
    const d = view.dpr;
    let x0, y0, x1, y1, voll, a = 1;
    if (zeiger && state.phase !== "ende") {
      const r = canvas.getBoundingClientRect();
      x0 = (zeiger.x0 - r.left) * d; y0 = (zeiger.y0 - r.top) * d; x1 = (zeiger.x - r.left) * d; y1 = (zeiger.y - r.top) * d;
      voll = Math.hypot(zeiger.x - zeiger.x0, zeiger.y - zeiger.y0) >= ZUG_VOLL;
    } else if (state.demo || (state.phase === "zuschauen" && !state.endet) || (state.autopilot && state.phase === "spiel" && !state.endet)) {
      if (state.sehne < 0.05) return;
      const l = state.sehne * ZUG_VOLL * d;
      const sch = state.szene.art === "schuss";
      x0 = view.hoch || sch ? view.pw * 0.5 : view.pw * 0.8; y0 = sch && !view.hoch ? view.ph * 0.9 : view.hoch ? view.markt.oy * d + (view.cssH - view.markt.oy) * 0.2 * d : view.ph * 0.66;
      x1 = x0 - Math.cos(state.w) * l; y1 = y0 + Math.sin(state.w) * l; voll = state.sehne > 0.97; a = 0.9;
    } else if (state.neuling && state.phase === "spiel" && !state.endet && !state.S.abgeschossen && state.S.dinge.length && state.S.ms > 350) {
      // Wer neu ist und noch nicht geschossen hat, sieht den Zug zum ersten Apfel vorgemacht.
      const w = pilot.winkelZu(state.S, state.S.dinge[0], 0.1) ?? Math.PI / 2, u = (state.zeit * 0.75) % 1, l = clamp(u / 0.55, 0, 1) * ZUG_VOLL * d;
      x0 = view.hoch ? view.pw * 0.5 : view.pw * 0.8; y0 = view.hoch ? view.markt.oy * d + (view.cssH - view.markt.oy) * 0.2 * d : view.ph * 0.66;
      x1 = x0 - Math.cos(w) * l; y1 = y0 + Math.sin(w) * l; voll = u > 0.55; a = 0.8 * clamp((0.95 - u) / 0.12, 0, 1);
      if (a <= 0) return;
    } else return;
    pixel(); g.globalAlpha = a; g.lineCap = "round";
    g.strokeStyle = TINTE; g.lineWidth = 9 * d; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = voll ? GOLD : CREME; g.lineWidth = 4.5 * d; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.lineWidth = 7 * d; g.strokeStyle = TINTE; g.beginPath(); g.arc(x0, y0, 11 * d, 0, TAU); g.stroke(); g.lineWidth = 3 * d; g.strokeStyle = CREME; g.stroke();
    rund(g, TINTE, x1, y1, 17 * d); rund(g, voll ? GOLD : CREME, x1, y1, 14 * d);
    g.globalAlpha = 1;
  }
