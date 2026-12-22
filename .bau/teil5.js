
  // ---------------------------------------------------------------------------
  // Farben der Figuren je Blatt (einmal gerechnet)
  // ---------------------------------------------------------------------------
  function dunkler(hex, k) {
    const z = (i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0");
    return `#${z(1)}${z(3)}${z(5)}`;
  }
  const farbenLager = new Map();
  // art: held, g, h, … ; wie: "" normal, "negativ" auf dem umgekehrten Blatt.
  function farben(nr, art, wie = "") {
    const k = nr % BLAETTER.length;
    let je = farbenLager.get(k);
    if (!je) { je = {}; farbenLager.set(k, je); }
    const s = art + wie;
    if (je[s]) return je[s];
    const pal = BLAETTER[k];
    const akz = art === "held" ? pal.rot : farbeVon(art, pal);
    je[s] = wie === "negativ"
      ? { tusche: pal.nacht ? pal.papier : pal.hell, hell: pal.nacht ? pal.tusche : pal.tusche, akz: art === "held" ? (k === 5 ? pal.hell : pal.leucht) : pal.nacht ? pal.papier : pal.hell, akz2: pal.nacht ? pal.rand : pal.papier, stahl: pal.tusche }
      : { tusche: pal.tusche, hell: pal.hell, akz, akz2: art === "held" ? pal.rot2 : dunkler(akz, 0.62), stahl: pal.hell };
    return je[s];
  }

  // ---------------------------------------------------------------------------
  // Was beim Treffer fliegt: Kleckse, Striche, Zahlen, Wellen, Funken
  // ---------------------------------------------------------------------------
  const TEILE_N = 130;
  const teile = Array.from({ length: TEILE_N }, () => ({ x: 0, y: 0, vx: 0, vy: 0, leben: 0, max: 1, r: 0, farbe: "", g: 9 }));
  let teilZeiger = 0;
  function teil(x, y, vx, vy, leben, r, farbe, g9 = 9) {
    const p = teile[teilZeiger];
    teilZeiger = (teilZeiger + 1) % TEILE_N;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = leben; p.max = leben; p.r = r; p.farbe = farbe; p.g = g9;
  }
  function spritzen(x, y, dir, n, farbe, kraft = 1) {
    if (ruhig()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i += 1) {
      const a = (Math.random() - 0.35) * 1.9, v = (1.6 + Math.random() * 4.6) * kraft;
      teil(x, y, dir * Math.cos(a) * v, Math.sin(a) * v + 1.6, 0.35 + Math.random() * 0.45, 0.025 + Math.random() * 0.055, farbe);
    }
  }
  function funken(x, y, dir, n, farbe) {
    if (ruhig()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU, v = 2 + Math.random() * 4;
      teil(x, y, Math.cos(a) * v + dir * 1.5, Math.sin(a) * v + 1, 0.16 + Math.random() * 0.2, 0.018 + Math.random() * 0.02, farbe, 4);
    }
  }
  function klecks(x, y, r, dx, dy, farbe) {
    if (state.kleckse.length > 30) state.kleckse.shift();
    state.kleckse.push({ x, y, r, dx, dy, farbe, saat: Math.floor(Math.random() * 1e6), t0: state.zeit, blatt: state.blatt });
  }
  // Ein Farbklecks: ein Kern mit Fingern in Flugrichtung, dazu Tropfen.
  function klecksMalen(q, k, gr) {
    const h = (i) => hash01(k.saat * 0.013 + i * 1.7);
    const w = Math.atan2(k.dy, k.dx), R = k.r * gr;
    q.fillStyle = k.farbe;
    q.beginPath();
    const n = 26;
    for (let i = 0; i <= n; i += 1) {
      const j = i % n, a = (j / n) * TAU, vor = Math.cos(a - w);
      let r = R * (0.62 + 0.24 * h(j));
      if (j % 3 === 0) r += R * (0.2 + 0.95 * h(j + 40)) * Math.max(0.12, vor * 0.75 + 0.3);
      const X = k.x + Math.cos(a) * r, Y = k.y + Math.sin(a) * r;
      if (i) q.lineTo(X, Y); else q.moveTo(X, Y);
    }
    q.closePath();
    for (let i = 0; i < 17; i += 1) {
      const a = w + (h(i + 80) - 0.5) * 2.1, d = R * (0.95 + 1.75 * h(i + 110) ** 1.4), r = R * (0.03 + 0.12 * h(i + 140) ** 2);
      const X = k.x + Math.cos(a) * d, Y = k.y + Math.sin(a) * d;
      q.moveTo(X + r * 1.7, Y);
      q.ellipse(X, Y, r * (1.2 + h(i) * 0.9), r, a, 0, TAU);
    }
    q.fill();
    // Nass glänzt er: ein heller Fleck im Kern.
    q.fillStyle = "rgba(255,255,255,0.28)";
    q.beginPath();
    q.ellipse(k.x - R * 0.2, k.y + R * 0.26, R * 0.2, R * 0.09, 0.5, 0, TAU);
    q.fill();
  }
  function strich(x0, y0, x1, y1, breite, farbe, dauer = 0.16) {
    if (state.striche.length > 14) state.striche.shift();
    state.striche.push({ x0, y0, x1, y1, breite, farbe, dauer, t0: state.zeit });
  }
  function zahl(text, x, y, gross, farbe) {
    if (state.zahlen.length > 8) state.zahlen.shift();
    state.zahlen.push({ text, x, y, gross, farbe, t0: state.zeit });
  }
  function welle(x, y, r0, r1, dick, farbe, dauer = 0.35) {
    if (state.wellen.length > 8) state.wellen.shift();
    state.wellen.push({ x, y, r0, r1, dick, farbe, dauer, t0: state.zeit });
  }
  function ding(art, x, y, vx, vy, farbeArt) {
    if (state.dinge.length > 14) state.dinge.shift();
    state.dinge.push({ art, x, y, vx, vy, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 22, t0: state.zeit, von: farbeArt });
  }

  // ---------------------------------------------------------------------------
  // Wo ein Gegner steht – für Bild und Wirkung
  // ---------------------------------------------------------------------------
  // Füllt G1: x, y (m), c (Grösse), dir (wohin er schaut), s.
  const G1 = { x: 0, y: 0, c: 1, dir: 1, s: 0, w: 0 };
  function lageVon(f, t) {
    const s = kern.ort(f, t);
    G1.w = 0;
    if (f.stufe === 1 && f.art === "m" && t < f.landet) {
      const k = clamp((t - f.getroffen) / f.sprung, 0, 1);
      G1.x = lerp(-f.seite * f.sBei, f.seite * 1.42, k);
      G1.y = 4 * (2.05 + 0.0) * k * (1 - k);
      G1.c = 1; G1.dir = f.seite; G1.w = k; G1.s = Math.abs(G1.x);
      return G1;
    }
    const p = platz(f.art === "w" ? Math.max(f.stand, s) : Math.abs(s));
    G1.x = f.seite * p.x; G1.y = p.y; G1.c = p.c; G1.s = Math.abs(s);
    // Oben, wo die Treppe nach aussen schwingt, schaut er auch dorthin.
    G1.dir = f.art !== "w" && Math.abs(s) > weg.kehre ? f.seite : -f.seite;
    return G1;
  }
  // Das Messer im Flug: geradeaus vom Werfer auf seine Brust.
  const M1 = { x: 0, y: 0, c: 1 };
  function messerLage(f, t) {
    const s = kern.ort(f, t), p = platz(f.stand);
    const u = clamp((f.stand - s) / (f.stand - K.R), 0, 1);
    M1.x = f.seite * (s > K.R ? lerp(p.x, K.R, u) : s);
    M1.y = s > K.R ? lerp(p.y + 1.25 * p.c, 1.12, u) : 1.12;
    M1.c = lerp(p.c, 1, u);
    return M1;
  }

  // Einer fliegt davon: Hut und Degen gehen eigene Wege, er selbst stürzt
  // vor der Bühne in die Tiefe. halt: so lange steckt die Klinge.
  function fliegen(art, x, y, c, dir, seite, halt, hieb, kraft = 1) {
    if (state.flieger.length > 9) state.flieger.shift();
    state.flieger.push({
      art, x, y, c, dir, seite, t0: state.zeit + halt, halt, hieb, los: false, nass: false,
      vx: seite * (2.2 + Math.random() * 2.2) * kraft, vy: (4.2 + Math.random() * 1.9) * kraft, w: 0, dw: -seite * (5 + Math.random() * 7), kraft,
    });
  }
  function abheben(f) {
    f.los = true;
    const F = farbeVon(f.art, blattVon(state.blatt));
    const cy = f.y + 1.05 * f.c;
    spritzen(f.x, cy, f.seite, f.art === "d" ? 34 : 15, F, 0.9 + 0.4 * f.kraft);
    klecks(clamp(f.x + f.seite * (0.2 + Math.random() * 1.7), -view.halb + 0.3, view.halb - 0.3), cy + 0.1 + Math.random() * 1.9, (f.art === "h" ? 0.52 : f.art === "d" ? 1.05 : 0.36) * (0.85 + Math.random() * 0.4) * lerp(0.75, 1, f.c), f.seite, 0.55 + Math.random() * 0.4, dunkler(F, f.art === "g" ? 0.74 + Math.random() * 0.26 : 0.94 + Math.random() * 0.06));
    if (f.art !== "h" && f.art !== "w") ding("hut", f.x, f.y + 1.75 * f.c, f.seite * (0.8 + Math.random() * 2), 4 + Math.random() * 2.5, f.art);
    if (f.art === "s") ding("schild", f.x - f.seite * 0.3, f.y + 1, f.seite * 3, 4.5, f.art);
    if (f.art !== "w") ding("degen", f.x - f.seite * 0.4, f.y + 1.2, f.seite * (1 + Math.random() * 3), 4 + Math.random() * 3, f.art);
    ton("musketier.tinte", { laut: 0.42, hoehe: 0.8 + Math.random() * 0.4 }, 60);
  }

  // ---------------------------------------------------------------------------
  // Der Musketier
  // ---------------------------------------------------------------------------
  const heldP = Float32Array.from(H.garde);
  const STICHE = ["ausfall", "hoch", "ausfall", "tief", "sprung", "hieb"];
  let stichNr = 0;
  function stoss(seite, s, art = "") {
    const h = state.held;
    if (!art) { stichNr += 1; art = STICHE[Math.floor(hash01(stichNr * 1.37) * STICHE.length)]; }
    h.vonX = h.x;
    h.dir = seite;
    h.art = art;
    h.t0 = state.zeit;
    h.ziel = seite * clamp(s - 1.55, 0.02, 0.75);
    h.dauer = 0.13;
    ton("musketier.hieb", { laut: 0.3 }, 45);
  }

  // Der Umhang: eine Kette von Punkten, die an der Schulter hängt.
  const UM_N = 9, UM_L = 0.135;
  const um = { x: new Float32Array(UM_N), y: new Float32Array(UM_N), px: new Float32Array(UM_N), py: new Float32Array(UM_N), da: false, rest: 0 };
  function schulter(aus) {
    const P = heldP;
    const fv = -0.46 * Math.cos(P[8]) - 0.45 * Math.cos(P[8] - P[9]), fh = -0.46 * Math.cos(P[10]) - 0.45 * Math.cos(P[10] - P[11]);
    const hy = 0.055 - Math.min(fv, fh) + P[1];
    const gr = TYP.held.gross;
    aus.x = state.held.x + state.held.dir * (P[0] + 0.45 * Math.sin(P[2]) - 0.05) * gr;
    aus.y = (hy + 0.53 * Math.cos(P[2])) * gr;
    return aus;
  }
  const SCH = { x: 0, y: 0 };
  function umhangTakt(dt) {
    schulter(SCH);
    if (!um.da) {
      um.da = true;
      for (let i = 0; i < UM_N; i += 1) { um.x[i] = um.px[i] = SCH.x - state.held.dir * i * 0.05; um.y[i] = um.py[i] = SCH.y - i * UM_L * 0.93; }
    }
    um.rest = Math.min(um.rest + dt, 0.05);
    const h = 1 / 120;
    const t = state.zeit;
    while (um.rest >= h) {
      um.rest -= h;
      for (let i = 1; i < UM_N; i += 1) {
        const vx = (um.x[i] - um.px[i]) * 0.965, vy = (um.y[i] - um.py[i]) * 0.965;
        um.px[i] = um.x[i]; um.py[i] = um.y[i];
        const wind = -state.held.dir * (3.4 + 2.2 * Math.sin(t * 2.1 + i * 0.6) + 1.2 * Math.sin(t * 5.3 + i));
        um.x[i] += vx + wind * h * h;
        um.y[i] += vy + (-9 + 1.8 * Math.sin(t * 3.3 + i * 0.9)) * h * h;
      }
      um.x[0] = SCH.x; um.y[0] = SCH.y;
      for (let k = 0; k < 3; k += 1) {
        for (let i = 1; i < UM_N; i += 1) {
          const dx = um.x[i] - um.x[i - 1], dy = um.y[i] - um.y[i - 1], d = Math.hypot(dx, dy) || 1e-4;
          const f = (d - UM_L) / d;
          if (i === 1) { um.x[i] -= dx * f; um.y[i] -= dy * f; } else { um.x[i] -= dx * f * 0.5; um.y[i] -= dy * f * 0.5; um.x[i - 1] += dx * f * 0.5; um.y[i - 1] += dy * f * 0.5; }
          if (um.y[i] < 0.05) um.y[i] = 0.05;
        }
        // Er will hinter ihm herabhängen und bleibt nie vor dem Körper.
        for (let i = 1; i < UM_N; i += 1) {
          const w = 0.5 + 0.16 * Math.sin(t * 2.3 + i * 0.5);
          um.x[i] += (SCH.x - state.held.dir * i * UM_L * Math.sin(w) - um.x[i]) * 0.014;
          um.y[i] += (SCH.y - i * UM_L * Math.cos(w) - um.y[i]) * 0.014;
          const vor = (um.x[i] - SCH.x) * state.held.dir + 0.03 * i;
          if (vor > 0) um.x[i] -= state.held.dir * vor * 0.16;
        }
        // Stoff knickt nicht: Der übernächste Punkt bleibt auf Abstand.
        for (let i = 2; i < UM_N; i += 1) {
          const dx = um.x[i] - um.x[i - 2], dy = um.y[i] - um.y[i - 2], d = Math.hypot(dx, dy) || 1e-4;
          if (d < UM_L * 1.94) { const f = ((UM_L * 1.94 - d) / d) * 0.6; um.x[i] += dx * f; um.y[i] += dy * f; }
        }
        um.x[0] = SCH.x; um.y[0] = SCH.y;
      }
    }
  }
  const UX = new Float32Array(UM_N * 2 + 8), UY = new Float32Array(UM_N * 2 + 8);
  function umhangHeld(q, F) {
    const N = UM_N, d = state.held.dir;
    // Die Ränder: vorn (Seite des Körpers) schmal, hinten weit.
    for (let i = 0; i < N; i += 1) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
      let tx = um.x[b] - um.x[a], ty = um.y[b] - um.y[a];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const w = 0.07 + 0.25 * Math.pow(i / (N - 1), 0.75) + 0.03 * Math.sin(state.zeit * 6 + i * 0.9);
      const v = 0.08 + 0.08 * (i / (N - 1));
      UX[i] = um.x[i] + ty * d * w; UY[i] = um.y[i] - tx * d * w;
      UX[N + i] = um.x[i] - ty * d * v; UY[N + i] = um.y[i] + tx * d * v;
    }
    const ex = um.x[N - 1] - um.x[N - 3], ey = um.y[N - 1] - um.y[N - 3];
    const v = Math.min(1, Math.hypot(um.x[N - 1] - um.px[N - 1], um.y[N - 1] - um.py[N - 1]) * 22);
    const zungen = 5;
    q.beginPath();
    q.moveTo(UX[0], UY[0]);
    for (let i = 1; i < N; i += 1) q.lineTo(UX[i], UY[i]);
    // Der Saum läuft aus wie ein trockener Pinsel.
    for (let z = 0; z < zungen; z += 1) {
      const u0 = z / zungen, u1 = (z + 0.55) / zungen, u2 = (z + 1) / zungen;
      const lang = (0.35 + 0.9 * hash01(z * 3.1)) * (0.5 + 0.75 * v);
      const x0 = lerp(UX[N - 1], UX[2 * N - 1], u1), y0 = lerp(UY[N - 1], UY[2 * N - 1], u1);
      q.lineTo(x0 + ex * lang, y0 + ey * lang);
      if (z < zungen - 1) { const x2 = lerp(UX[N - 1], UX[2 * N - 1], u2), y2 = lerp(UY[N - 1], UY[2 * N - 1], u2); q.lineTo(x2 + ex * 0.05, y2 + ey * 0.05); }
      void u0;
    }
    for (let i = N - 1; i >= 0; i -= 1) q.lineTo(UX[N + i], UY[N + i]);
    q.closePath();
    fuell(q, F.akz);
    if (umriss) return;
    // Das Futter: die vordere Falte, dunkel.
    q.beginPath();
    q.moveTo(UX[N], UY[N]);
    for (let i = 1; i < N; i += 1) q.lineTo(UX[N + i], UY[N + i]);
    q.lineTo(lerp(UX[2 * N - 1], UX[N - 1], 0.35) + ex * 0.2, lerp(UY[2 * N - 1], UY[N - 1], 0.35) + ey * 0.2);
    for (let i = N - 1; i >= 0; i -= 1) q.lineTo(lerp(UX[N + i], UX[i], 0.3), lerp(UY[N + i], UY[i], 0.3));
    q.closePath();
    q.fillStyle = F.akz2; q.fill();
    // Falten.
    q.strokeStyle = F.akz2; q.lineWidth = 0.022; q.lineCap = "round";
    for (const u of [0.52, 0.76]) { q.beginPath(); for (let i = 2; i < N; i += 1) { const x = lerp(UX[N + i], UX[i], u), y = lerp(UY[N + i], UY[i], u); if (i === 2) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke(); }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Klang, Farbe, Wucht
  // ---------------------------------------------------------------------------
  function hinweis(art) {
    if (state.gezeigt.has(art) || (state.gesehen[art] || 0) >= 2) return false;
    state.gezeigt.add(art);
    state.gesehen[art] = (state.gesehen[art] || 0) + 1;
    if (state.phase === "spiel" && !state.autopilot) gesehenMerken(state.gesehen);
    return true;
  }
  const rucken = (x, y) => { if (!ruhig()) { state.ruckX = x; state.ruck = y; } };

  function ereignisse(S) {
    const pal = blattVon(state.blatt);
    const t = S.ms / 1000;
    for (const e of S.ereignis) {
      if (e.art === "stich") {
        const s = Math.abs(kern.ort(e.f, Math.max(t, e.f.stufe ? t : e.f.T)));
        stoss(e.seite, e.f.art === "w" ? 1.6 : s, e.f.art === "w" ? "hieb" : e.f.art === "h" && !e.f.stufe ? "hoch" : "");
      } else if (e.art === "treffer") {
        const f = e.f, nurSchlag = !e.fertig;
        state.serie += 1;
        klinge(state.serie, nurSchlag ? 0.8 : 1);
        const alteSeite = f.art === "m" && nurSchlag ? -f.seite : f.seite;
        const seite = e.seite;
        let x, y, c = 1;
        if (f.art === "w") { const m = messerLage(f, t); x = m.x; y = m.y; }
        else { x = alteSeite * e.s; y = 1.15; }
        const spitze = e.p === 2;
        const hx = state.held.x + seite * 0.35;
        strich(hx, 1.2, x + seite * (spitze ? 1.7 : 1.05), y + 0.05, spitze ? 0.2 : 0.12, spitze ? pal.gold : pal.nacht ? pal.tusche : pal.hell, spitze ? 0.2 : 0.15);
        funken(x, y, seite, spitze ? 9 : 5, spitze ? pal.gold : pal.nacht ? pal.tusche : pal.hell);
        zahl(`+${e.p}`, x + seite * 0.1, 2.05 + (f.art === "h" ? 0.25 : 0), spitze ? 0.62 : 0.36, spitze ? pal.gold : pal.nacht ? pal.tusche : pal.hell);
        if (spitze) welle(x, y, 0.15, 0.95, 0.09, pal.gold, 0.28);
        rucken(seite * (spitze ? 0.09 : 0.055), 0.02);
        if (e.fertig) {
          if (f.art === "w") {
            // Das Messer fliegt zurück und wirft den Werfer um.
            const p = platz(f.stand);
            ding("messer", x, y, 0, 0, "w");
            const m = state.dinge[state.dinge.length - 1];
            m.rueck = { x0: x, y0: y, x1: f.seite * p.x, y1: p.y + 0.9 * p.c, t0: state.zeit, dauer: 0.2 };
            fliegen("w", f.seite * p.x, p.y, p.c, -f.seite, f.seite, 0.2, false, 0.9);
          } else {
            c = 1;
            fliegen(f.art, x, 0, c, -seite, seite, 0.055, spitze, f.art === "l" ? 1.2 : 1);
          }
        } else if (f.art === "h") {
          // Der Federbusch fliegt davon: Einer fehlt noch.
          f.ohneHut = true;
          ding("busch", x, 2.1, seite * 1.6, 5.2, "h");
          spritzen(x, 1.7, seite, 6, farbeVon("h", pal), 0.7);
        } else if (f.art === "m") {
          ton("musketier.mantel", { laut: 0.6 }, 0);
          spritzen(x, 1.1, seite, 5, farbeVon("m", pal), 0.6);
        }
        kids()?.vibrate?.(spitze ? 14 : 8);
      } else if (e.art === "fehl") {
        state.serie = 0;
        const h = state.held;
        h.dir = e.seite; h.art = "fehl"; h.t0 = state.zeit; h.ziel = e.seite * 0.62; h.dauer = 0.2;
        ton("musketier.hieb", { laut: 0.5 }, 0);
        if (e.wie === "schild") {
          ton("musketier.schild", { laut: 0.9 }, 0);
          funken(e.seite * 1.25, 1.1, -e.seite, 12, pal.gold);
          h.ziel = -e.seite * 0.35;
        } else ton("musketier.fehl", { laut: 0.6 }, 0);
        rucken(e.seite * 0.05, 0.03);
        for (let i = 0; i < 5; i += 1) teil(e.seite * (0.5 + Math.random() * 0.5), 0.06, e.seite * (0.5 + Math.random()), 0.6 + Math.random(), 0.35, 0.03 + Math.random() * 0.03, pal.linie, 5);
        kids()?.vibrate?.([10, 25, 10]);
      } else if (e.art === "luft") {
        stoss(e.seite, 1.7);
      } else if (e.art === "duell") {
        state.meister = { nr: e.nr, t0: state.zeit, x: 0, dir: 1 };
        const neu = hinweis("d");
        state.banner = { gross: "Duell", klein: neu ? "Tippen, wenn die Klinge im Ring ist" : MEISTER[e.nr % MEISTER.length], t0: state.zeit, dauer: neu ? 2.3 : 1.75 };
        ton("musketier.duell", { laut: 0.9 }, 0);
      } else if (e.art === "parade") {
        const h = state.held;
        state.serie += 1;
        h.dir = e.seite; h.art = e.i % 2 ? "parade" : "parade2"; h.t0 = state.zeit; h.ziel = e.seite * 0.08; h.dauer = 0.12;
        const x = e.seite * BAHN_X;
        klinge(3 + e.i, 1);
        funken(x, BAHN_Y, -e.seite, e.letzter ? 20 : 9, pal.gold);
        welle(x, BAHN_Y, 0.12, 0.62, 0.08, pal.gold, 0.24);
        strich(state.held.x + e.seite * 0.2, 1.7, x + e.seite * 0.5, BAHN_Y + 0.55, 0.13, pal.nacht ? pal.tusche : pal.hell, 0.14);
        rucken(e.seite * 0.05, 0.03);
        if (e.letzter) {
          h.art = "ausfall"; h.dauer = 0.3; h.ziel = e.seite * 0.5;
          const mx = e.seite * 1.75;
          strich(e.seite * 0.3, 1.15, mx + e.seite * 2.2, 1.2, 0.42, pal.gold, 0.34);
          fliegen("d", mx, 0, 1, -e.seite, e.seite, 0.1, true, 1.35);
          state.negativ = ruhig() ? 0 : state.zeit + 0.14;
          welle(mx, 1.2, 0.3, 3.4, 0.2, pal.gold, 0.55);
          zahl(`+${e.p}`, mx - e.seite * 0.2, 2.3, 0.95, pal.gold);
          state.meister = null;
          rucken(e.seite * 0.16, 0.08);
          ton("musketier.meister", { laut: 0.8 }, 0);
          kids()?.vibrate?.([20, 30, 40]);
        } else zahl("+1", x + e.seite * 0.42, BAHN_Y + 0.1, 0.3, pal.nacht ? pal.tusche : pal.hell);
      } else if (e.art === "bogen") {
        ton("musketier.blatt", { laut: 0.6 }, 0);
        state.blatt = e.nr;
        state.kleckse.length = 0;
        state.flieger.length = 0;
        state.dinge.length = 0;
      } else if (e.art === "sturz") sturz();
    }
  }
  const MEISTER = ["Der Weibel", "Die Gräfin", "Der Rabe", "Der Landvogt", "Der Schwan", "Der Scharlachrote"];
  function roemisch(n) {
    let s = "";
    for (const [w, z] of [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) while (n >= w) { s += z; n -= w; }
    return s;
  }

  // Getroffen: Das Blatt schlägt um, Hut und Degen fliegen, er sinkt hin.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    aufzeichnen();
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = S.grund;
    const h = state.held, seite = S.vonSeite || 1;
    for (const f of S.da) if (!f.weg && f.art === S.grund && f.seite === seite && (!state.taeter || f.D < state.taeter.D)) state.taeter = f;
    h.dir = seite; h.art = "tot"; h.t0 = state.zeit; h.ziel = -seite * 0.42; h.dauer = 9;
    state.negativ = ruhig() ? 0 : state.zeit + 0.24;
    const pal = blattVon(state.blatt);
    strich(seite * 1.5, S.grund === "duell" ? 2.2 : 1.35, -seite * 1.4, 1.05, 0.34, pal.nacht ? pal.tusche : pal.hell, 0.3);
    welle(0, 1.2, 0.2, 2.6, 0.16, pal.rot, 0.5);
    klecks(-seite * 0.7, 1.9, 0.62, -seite, 0.7, pal.rot);
    spritzen(0, 1.3, -seite, 18, pal.rot, 1);
    ding("heldhut", h.x, 1.85, -seite * 1.3, 4.6, "held");
    ding("degen", h.x + seite * 0.4, 1.3, -seite * 2.4, 5.4, "held");
    rucken(-seite * 0.2, 0.12);
    ton("musketier.getroffen", { laut: 0.95 }, 0);
    kids()?.vibrate?.([40, 40, 90]);
    klWind?.laut?.(0.1);
    if (nurBild || state.phase !== "spiel") return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // a: wie viele Tipps, b: im wievielten Schritt der letzte (+1), c: seine
  // Seite (1 links, 2 rechts), dazu 10, wenn es zu Ende ist.
  function aufzeichnen() {
    const S = state.S;
    state.ziel = { a: S.tipps, b: S.letzterTipp + 1, c: (S.letzteSeite < 0 ? 1 : S.letzteSeite > 0 ? 2 : 0) + (S.aus ? 10 : 0) };
    if (state.phase === "spiel") gegner?.takt(S.punkte, state.ziel);
  }
  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    // Der Werfer lässt los: Das hört man.
    // Und die Stiefel, wenn einer die letzten Stufen nimmt.
    const t = S.ms / 1000;
    for (const f of S.da) {
      if (f.art === "w") { if (!f.flog && t >= f.wurf) { f.flog = true; ton("musketier.messer", { laut: 0.5, hoehe: 1.5 }, 0); } continue; }
      if (f.weg || (f.tritt || 0) > 1 || t < f.T0 - (f.tritt ? 0.42 : 1.2) / f.v) continue;
      f.tritt = (f.tritt || 0) + 1;
      ton("musketier.schritt", { laut: f.art === "h" ? 0.3 : 0.18, hoehe: (f.seite < 0 ? 0.92 : 1.08) * (f.art === "h" ? 0.75 : 1) }, 45);
    }
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (state.autopilot) {
        const d = kern.pilot(S, state.autopilot.spaet ?? 12);
        if (d) { kern.tippen(S, d); druckZeigen(d); }
      }
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }
  // Die Spielzeit fürs Bild (s): zwischen zwei Schritten weitergezählt.
  const bildzeit = () => (state.S.ms + (state.endet ? 0 : state.rest)) / 1000;

  function heldTakt(dt) {
    const h = state.held, S = state.S, e = state.zeit - h.t0;
    let ziel = H.garde, wie = 13, x = 0, wx = 7;
    if (h.art === "tot") {
      ziel = e < 0.26 ? H.getroffen : H.knie; wie = e < 0.26 ? 40 : 9; x = h.ziel; wx = 9;
    } else if (S && S.ms < S.offen) {
      ziel = e < 0.17 ? H.fehl : H.offen; wie = e < 0.17 ? 34 : 9; x = e < 0.2 ? h.ziel : h.ziel * 0.4; wx = 16;
    } else if (e < h.dauer && H[h.art]) {
      ziel = H[h.art]; wie = 52; x = h.ziel; wx = 42;
    } else if (h.art === "gruss" && e < 0.9) { ziel = H.gruss; wie = 11; }
    else { ziel = Math.sin(state.zeit * 2.6) > 0 ? H.garde : H.garde2; wie = e < 0.4 ? 15 : 4; }
    nach(heldP, ziel, 1 - Math.exp(-dt * wie));
    h.x += (x - h.x) * (1 - Math.exp(-dt * wx));
    umhangTakt(dt);
  }

  function nebenbei(dt) {
    heldTakt(dt);
    state.kam += (-state.held.x * 0.3 - state.kam) * (1 - Math.exp(-dt * 11));
    state.ruckX *= Math.exp(-dt * 16);
    state.ruck *= Math.exp(-dt * 14);
    for (const p of teile) {
      if (p.leben <= 0) continue;
      p.leben -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    const tiefe = -Math.min(view.unten - 0.35, 1.25);
    for (let i = state.flieger.length - 1; i >= 0; i -= 1) {
      const f = state.flieger[i];
      if (state.zeit < f.t0) continue;
      if (!f.los) abheben(f);
      f.vy -= 13 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt; f.w += f.dw * dt;
      if (f.y < tiefe && f.vy < 0) {
        const F = farbeVon(f.art, blattVon(state.blatt));
        for (let k = 0; k < (ruhig() ? 3 : 9); k += 1) teil(f.x, tiefe + 0.1, (Math.random() - 0.5) * 3, 2 + Math.random() * 2.6, 0.45, 0.03 + Math.random() * 0.05, k % 3 ? F : blattVon(state.blatt).linie);
        welle(f.x, tiefe, 0.1, 0.8, 0.05, blattVon(state.blatt).linie, 0.5);
        state.flieger.splice(i, 1);
      }
    }
    for (let i = state.dinge.length - 1; i >= 0; i -= 1) {
      const d = state.dinge[i];
      if (d.rueck) {
        const k = (state.zeit - d.rueck.t0) / d.rueck.dauer;
        d.x = lerp(d.rueck.x0, d.rueck.x1, k); d.y = lerp(d.rueck.y0, d.rueck.y1, k); d.w += 40 * dt;
        if (k >= 1) state.dinge.splice(i, 1);
        continue;
      }
      d.vy -= (d.art === "hut" || d.art === "heldhut" || d.art === "busch" ? 7.5 : 12) * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.w += d.dw * dt;
      if (d.y < tiefe - 0.3) state.dinge.splice(i, 1);
    }
    const weg = (l, dauer) => { for (let i = l.length - 1; i >= 0; i -= 1) if (state.zeit - l[i].t0 > (l[i].dauer || dauer)) l.splice(i, 1); };
    weg(state.striche); weg(state.wellen); weg(state.zahlen, 0.62);
    // Steht lange keiner vor ihm, schaut er dorthin, wo der Nächste kommt.
    const S = state.S;
    if (S && (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && !S.duell && state.zeit - state.held.t0 > 0.55) {
      const t = S.ms / 1000;
      let best = null, d = 4;
      for (const f of S.da) { if (f.weg || t < f.ab) continue; const s = Math.abs(kern.ort(f, t)); if (s < d) { d = s; best = f; } }
      if (best && !(best.stufe === 1 && best.art === "m")) state.held.dir = best.seite;
    }
    if (state.meister && S?.duell) meisterTakt(dt, S);
  }
  // Der Meister: springt immer auf die Seite, von der sein Streich kommt.
  function meisterTakt(dt, S) {
    const m = state.meister, t = bildzeit(), st = S.duell.D.streiche, i = S.duell.i;
    const jetzt = st[Math.min(i, st.length - 1)], vor = st[i - 1];
    const ab = vor ? Math.max(vor.T + 0.07, jetzt.T - 0.34) : -1e9;
    if (!vor) { m.seite = jetzt.seite; m.k = 1; }
    else {
      const k = clamp((t - ab) / Math.max(0.12, Math.min(0.24, jetzt.T - ab - 0.05)), 0, 1);
      m.k = k; m.seite = jetzt.seite; m.vor = vor.seite;
    }
    m.st = jetzt;
    void dt;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende läuft die Uhr weiter, und die Aufzeichnung hält es fest:
    // So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ziel);
    }
    nebenbei(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    voraus();
  }
