
  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const SCHRIFT = '"Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", "sans-serif-condensed", Inter, system-ui, sans-serif';
  const RAND = 0.34;              // so viele Meter geht die Kamera höchstens mit
  // Die Bahnen im Duell: hier werden die Klingen pariert (m).
  const BAHN_X = 1.02, BAHN_Y = 2.28;

  // Von Metern auf Bildpunkte, mit der Kamera; k: wie weit es von der Mitte
  // wegrückt (für alles, was nahe ist, 1).
  function welt(q) { q.setTransform(view.m, 0, 0, -view.m, view.cx + state.schwenk, view.boden + state.stoss); }

  function schrift(q, text, x, y, px, farbe, rand = "") {
    q.font = `italic 900 ${Math.round(px)}px ${SCHRIFT}`;
    q.textAlign = "center";
    q.textBaseline = "alphabetic";
    if (rand) { q.lineJoin = "round"; q.lineWidth = px * 0.2; q.strokeStyle = rand; q.strokeText(text, x, y); }
    q.fillStyle = farbe;
    q.fillText(text, x, y);
  }
  // Ein Pinselhieb als Fläche: gerade Kanten, ausgefranste Enden (Bildpunkte).
  function hieb(q, x0, x1, y, h, farbe, saat, schraeg = 0.12) {
    if (x1 - x0 < 1) return;
    const n = 7;
    q.beginPath();
    for (let i = 0; i <= n; i += 1) { const v = i / n; q.lineTo(x0 - h * (i % 2 ? 0.05 : 0.5) * (0.4 + hash01(saat + i)) - (v - 0.5) * h * schraeg, y - h / 2 + v * h); }
    for (let i = n; i >= 0; i -= 1) { const v = i / n; q.lineTo(x1 + h * (i % 2 ? 0.05 : 0.6) * (0.4 + hash01(saat + i + 20)) - (v - 0.5) * h * schraeg, y - h / 2 + v * h); }
    q.closePath();
    q.fillStyle = farbe;
    q.fill();
  }

  // Die Haltung eines Gegners zur Zeit t, dazu wie schnell er weht.
  let wehenJetzt = 0;
  function gegnerHaltung(f, t, s) {
    const b0 = Math.sin(state.zeit * 2.4 + f.id) * 0.5 + 0.5;
    wehenJetzt = 0;
    const lauf = clamp(f.v / 3, 0.7, 1.2);
    const phi = Math.abs(s) * (f.art === "l" ? 3.6 : 4.4) + f.id;
    if (f.stufe === 1 && f.art === "m") {
      if (t < f.landet) { wehenJetzt = 1; return mischen(P1, H.flug, H.kauern, clamp(G1.w * 2.4 - 1.2, 0, 1)); }
      const k = clamp((t - f.landet) / f.w2, 0, 1);
      wehenJetzt = 0.3 * (1 - k);
      mischen(P1, H.kauern, H.holen, clamp(k * 2.2, 0, 1));
      return k > 0.88 ? mischen(P1, P1, H.ausfall, (k - 0.88) / 0.12) : P1;
    }
    if (f.stufe === 1) {
      const e = t - f.getroffen, k = clamp(1 - (f.D - t) / Math.max(0.2, f.w2 * 0.7), 0, 1);
      mischen(P1, H.getroffen, H.holen, clamp((e - 0.09) / 0.16, 0, 1));
      return k > 0.85 ? mischen(P1, P1, H.ausfall, (k - 0.85) / 0.15) : P1;
    }
    if (f.art === "w") {
      const an = f.wurf - f.holt - 0.15;
      if (t < an) { wehenJetzt = clamp(f.v / 4, 0.25, 0.9); return laufen(P1, (Math.abs(s) - f.stand) * 4.4, f.v * 4, lauf); }
      if (t < f.wurf) return mischen(P1, H.garde, H.wurf, clamp((t - an) / (f.holt * 0.7), 0, 1));
      const e = t - f.wurf;
      return mischen(P1, H.geworfen, H.garde2, clamp((e - 0.2) / 0.3, 0, 1));
    }
    if (state.phase === "bereit") return mischen(P1, f.art === "s" ? H.schild : H.garde, f.art === "s" ? H.schild : H.garde2, b0);
    const nah = f.art === "s" ? K.NAH + 0.3 : K.NAH;
    const rennt = f.art === "s" ? t < f.T0 : s > nah + 0.01;
    if (rennt) { wehenJetzt = clamp(f.v / 4, 0.25, 1); laufen(P1, phi, clamp(f.v * 5, 5, f.art === "l" ? 30 : 22), lauf); }
    else mischen(P1, H.garde, H.garde2, b0);
    if (f.art === "s" && t < f.T) return rennt ? P1 : mischen(P1, P1, H.schild, clamp((t - f.T0) / 0.12, 0, 1));
    if (t < f.T) return P1;
    const k = clamp((t - f.T) / f.w, 0, 1);
    const h = clamp((k - 0.2) / 0.45, 0, 1);
    if (h > 0) mischen(P1, P1, H.holen, h * h * (3 - 2 * h));
    if (k > 0.9) mischen(P1, P1, H.ausfall, (k - 0.9) / 0.1);
    return P1;
  }

  const OPT = { wehen: 0, ohneHut: false, ohneKlinge: false, auf: 0, messer: false };
  function figurAn(x, y, c, dir, art, P, F, dreh = 0) {
    const m = view.m * c * TYP[art].gross;
    const X = view.cx + state.schwenk + x * view.m, Y = view.boden + state.stoss - y * view.m;
    if (dreh) {
      // Um die Mitte des Körpers gedreht.
      const co = Math.cos(dreh), si = Math.sin(dreh), h = 1.0 * m;
      g.setTransform(m * dir * co, -m * dir * si, -m * si, -m * co, X + h * si, Y - h + h * co);
    } else g.setTransform(m * dir, 0, 0, -m, X, Y);
    figur(g, art, P, F, state.zeit, OPT);
  }
  function schatten(x, y, c, pal, breit = 0.36) {
    g.fillStyle = pal.schatten;
    g.beginPath();
    g.ellipse(view.cx + state.schwenk + x * view.m, view.boden + state.stoss - (y - 0.02) * view.m, breit * c * view.m, 0.085 * c * view.m, 0, 0, TAU);
    g.fill();
  }

  // Leuchtet auf, wer gerade getroffen werden kann.
  function trifftJetzt(f, t) {
    return kern.inReichweite(f, t) && !(f.art === "w");
  }

  const sichtbar = [];
  function zeichneGegner(t, pal, wie) {
    const S = state.S;
    sichtbar.length = 0;
    for (const f of S.da) {
      if (f.weg || t < f.ab || f.nr > S.bogen) continue;
      sichtbar.push(f);
    }
    // Hinten zuerst.
    sichtbar.sort((a, b) => kern.ort(b, t) - kern.ort(a, t));
    for (const f of sichtbar) {
      lageVon(f, t);
      const { x, y, c, dir, s, w } = G1;
      const F = farben(state.blatt, f.art, wie);
      if (y < 0.05 && !wie) schatten(x, 0, c, pal);
      const P = gegnerHaltung(f, t, kern.ort(f, t));
      OPT.wehen = wehenJetzt;
      OPT.ohneHut = Boolean(f.ohneHut);
      OPT.ohneKlinge = false;
      OPT.auf = f.art === "s" ? clamp((t - f.T) / 0.09, 0, 1) : 0;
      OPT.messer = f.art === "w" && t < f.wurf && t > f.wurf - f.holt - 0.15;
      const dreh = w > 0 && w < 1 ? -dir * w * TAU : 0;
      // Am Tor taucht er aus dem Licht auf.
      const da = f.art === "w" || state.phase === "bereit" ? 1 : clamp((K.SICHT - s) / 0.7, 0, 1);
      if (da < 1) g.globalAlpha = da;
      if (f === state.taeter && !wie) {
        // Wer ihn erwischt hat, bleibt rot umrandet.
        umriss = pal.rot; umrissDick = 0.12;
        figurAn(x, y, c, dir, f.art, P, F, dreh);
        umriss = null;
      } else if (!wie && !state.endet && trifftJetzt(f, t)) {
        const k = clamp((t - (f.stufe ? f.landet || f.getroffen : f.T)) / Math.max(0.1, f.D - (f.stufe ? f.landet || f.getroffen : f.T)), 0, 1);
        umriss = k > 0.62 && Math.floor(state.zeit * 14) % 2 ? pal.rot : pal.leucht;
        umrissDick = 0.13 / Math.max(0.6, c);
        figurAn(x, y, c, dir, f.art, P, F, dreh);
        umriss = null;
      }
      figurAn(x, y, c, dir, f.art, P, F, dreh);
      if (da < 1) g.globalAlpha = 1;
    }
    OPT.wehen = 0; OPT.ohneHut = false; OPT.auf = 0; OPT.messer = false;
    // Die Messer in der Luft, über allen.
    for (const f of sichtbar) {
      if (f.art !== "w" || t < f.wurf) continue;
      const m = messerLage(f, t);
      const F = farben(state.blatt, "w", wie);
      const gr = view.m * m.c * 1.45;
      const w = t * 26 * -f.seite;
      const co = Math.cos(w), si = Math.sin(w);
      const X = view.cx + state.schwenk + m.x * view.m, Y = view.boden + state.stoss - m.y * view.m;
      const da = f === state.taeter || (!state.endet && kern.inReichweite(f, t));
      // Eine Spur hinter ihm: So sieht man es kommen.
      const len = clamp(f.vk * 0.09, 0.2, 0.6) * view.m;
      const p = platz(f.stand);
      const dx = f.seite * p.x - m.x, dy = p.y + 1.25 * p.c - m.y, l = Math.hypot(dx, dy) || 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.strokeStyle = da ? pal.leucht : F.akz; g.lineCap = "round"; g.lineWidth = 0.1 * view.m * m.c; g.globalAlpha = 0.6;
      g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (dx / l) * len, Y - (dy / l) * len); g.stroke();
      g.globalAlpha = 1;
      g.setTransform(gr * co, -gr * si, -gr * si, -gr * co, X, Y);
      if (da) { umriss = pal.leucht; umrissDick = 0.12; messerMalen(g, -0.1, 0, 0, F); umriss = null; }
      messerMalen(g, -0.1, 0, 0, F);
    }
  }

  function zeichneHeld(pal, wie) {
    const h = state.held;
    const F = farben(state.blatt, "held", wie);
    if (!wie) schatten(h.x, 0, 1.15, pal);
    welt(g);
    umhangHeld(g, F);
    OPT.wehen = clamp(Math.abs(h.x) * 0.8, 0, 0.7);
    OPT.ohneHut = h.art === "tot";
    OPT.ohneKlinge = h.art === "tot";
    figurAn(h.x, 0, 1, h.dir, "held", heldP, F);
    OPT.wehen = 0; OPT.ohneHut = false; OPT.ohneKlinge = false;
  }

  const FLIEG = new Float32Array(13);
  function zeichneFlieger(wie) {
    for (const f of state.flieger) {
      const F = farben(state.blatt, f.art, wie);
      const vorher = state.zeit < f.t0;
      // Zuerst steckt die Klinge in ihm: ein Augenblick Stillstand.
      mischen(FLIEG, H.getroffen, H.flug, vorher ? 0 : clamp((state.zeit - f.t0) / 0.16, 0, 1));
      OPT.wehen = vorher ? 0 : 1;
      OPT.ohneHut = !vorher && f.art !== "h" && f.art !== "w";
      OPT.ohneKlinge = !vorher;
      OPT.auf = 1;
      if (f.hieb && !vorher && state.zeit - f.t0 < 0.1 && !wie) { umriss = blattVon(state.blatt).leucht; umrissDick = 0.12; figurAn(f.x, f.y, f.c, f.dir, f.art, FLIEG, F, f.w); umriss = null; }
      figurAn(f.x, f.y, f.c, f.dir, f.art, FLIEG, F, f.w);
    }
    OPT.wehen = 0; OPT.ohneHut = false; OPT.ohneKlinge = false; OPT.auf = 0;
    for (const d of state.dinge) {
      const F = farben(state.blatt, d.von, wie);
      const m = view.m * 1.08, co = Math.cos(d.w), si = Math.sin(d.w);
      const flach = d.art === "hut" || d.art === "heldhut" || d.art === "busch";
      g.setTransform(m * co, -m * si, -m * si * (flach ? 0.8 : 1), -m * co * (flach ? 0.8 : 1), view.cx + state.schwenk + d.x * view.m, view.boden + state.stoss - d.y * view.m);
      if (d.art === "messer") messerMalen(g, 0, 0, 0, F);
      else if (d.art === "degen") {
        g.beginPath(); g.moveTo(-0.45, 0.025); g.lineTo(0.5, 0); g.lineTo(-0.45, -0.025); g.closePath(); g.fillStyle = F.tusche; g.fill();
        g.beginPath(); g.ellipse(-0.4, 0, 0.03, 0.09, 0, 0, TAU); g.fill();
        g.strokeStyle = F.stahl; g.lineWidth = 0.02; g.beginPath(); g.moveTo(-0.34, 0); g.lineTo(0.45, 0); g.stroke();
      } else if (d.art === "schild") {
        g.beginPath(); g.moveTo(-0.15, 0.42); g.quadraticCurveTo(0.09, 0.54, 0.2, 0.34); g.quadraticCurveTo(0.25, -0.1, 0.02, -0.6); g.quadraticCurveTo(-0.22, -0.15, -0.15, 0.42); g.fillStyle = F.akz; g.fill(); g.strokeStyle = F.tusche; g.lineWidth = 0.05; g.stroke();
      } else hutMalen(g, d.art === "busch" ? TYP.h : TYP[d.von] || TYP.g, F, state.zeit, 0.8);
    }
  }

  // Der Meister und seine Klingen.
  const MP = Float32Array.from(H.garde);
  function zeichneMeister(t, pal, wie) {
    const S = state.S, m = state.meister;
    if (!m || !S.duell) return;
    const D = S.duell.D, F = farben(state.blatt, "d", wie);
    const e = t - D.t0, erster = D.streiche[0].T;
    const bis = Math.min(1.05, erster - D.t0 - 0.6);
    // Er springt vom Tor herab auf die Bühne …
    const ein = clamp((e - 0.1) / bis, 0, 1);
    const seite = m.seite || D.streiche[0].seite;
    let x = seite * 1.78, y = 0, dreh = 0, c = 1;
    const auf = platz(K.SICHT);
    OPT.wehen = 0.25;
    if (ein < 1) {
      const k = ein;
      x = lerp(0, seite * 1.78, k); y = lerp(auf.y, 0, k * k) + 1.1 * Math.sin(Math.PI * Math.min(1, k * 1.25)) * (1 - k); c = lerp(0.5, 1, k);
      nach(MP, H.flug, 0.4); dreh = -seite * (1 - k) * 2.2; OPT.wehen = 1;
    } else if (e < bis + 0.55) nach(MP, H.gruss, 0.25);
    else {
      const st = m.st, k = st ? t - st.T : -1;
      if (m.vor && m.vor !== m.seite && m.k < 1) {
        // … und immer dorthin, woher der nächste Streich kommt.
        x = lerp(m.vor * 1.78, m.seite * 1.78, m.k); y = 4 * 2.3 * m.k * (1 - m.k); dreh = -m.seite * m.k * TAU; OPT.wehen = 1; nach(MP, H.flug, 0.6);
      } else nach(MP, k > -0.16 ? H.ausfall : H.holen, k > -0.16 ? 0.55 : 0.35);
    }
    if (y < 0.05 && !wie) schatten(x, 0, 1.3, pal);
    if (state.endet && !wie) { umriss = pal.rot; umrissDick = 0.11; figurAn(x, y, c, -seite, "d", MP, F, dreh); umriss = null; }
    figurAn(x, y, c, -seite, "d", MP, F, dreh);
    OPT.wehen = 0;
    if (e < 0.55 || wie) return;
    // Zwei Bahnen, zwei Ringe: Auf dem Ring wird pariert.
    const oben = Math.min(view.boden / view.m - view.frei * view.dpr / view.m - 0.1, BAHN_Y + 4.4);
    const v = (oben - BAHN_Y) / 1.3;
    const an = clamp((e - 0.55) / 0.35, 0, 1);
    welt(g);
    const jetzt = D.streiche[S.duell.i];
    for (const d of [-1, 1]) {
      const dran = jetzt && jetzt.seite === d && t > jetzt.T - 0.55;
      g.globalAlpha = 0.5 * an;
      g.strokeStyle = pal.ringe; g.lineWidth = 0.045; g.lineCap = "round";
      g.beginPath(); g.moveTo(d * BAHN_X, BAHN_Y + 0.42); g.lineTo(d * BAHN_X, lerp(BAHN_Y + 0.42, oben, an)); g.stroke();
      g.globalAlpha = an;
      g.fillStyle = pal.ringe;
      g.beginPath(); g.arc(d * BAHN_X, BAHN_Y, 0.4, 0, TAU); g.fill();
      g.fillStyle = dran ? pal.leucht : pal.papier;
      g.beginPath(); g.arc(d * BAHN_X, BAHN_Y, 0.33, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    for (let i = Math.min(D.streiche.length - 1, S.duell.i + 6); i >= S.duell.i; i -= 1) {
      const st = D.streiche[i], dt = st.T - t;
      const Y = dt > 0 ? BAHN_Y + dt * v : BAHN_Y - Math.min(0.5, -dt * 1.6);
      if (Y > oben + 0.6) continue;
      const letzter = i === D.streiche.length - 1;
      const gr = letzter ? 1.45 : i === S.duell.i ? 1.12 : 1;
      const zittern = dt < 0 ? Math.sin(state.zeit * 90) * 0.03 : 0;
      g.save();
      g.globalAlpha = clamp((oben + 0.6 - Y) / 0.7, 0, 1);
      g.translate(st.seite * BAHN_X + zittern, Y + 0.42 * gr);
      g.scale(gr * st.seite, gr);
      klingeMalen(g, letzter ? pal.leucht : F.akz, dt < 0 ? pal.rot : pal.nacht ? pal.hell : pal.tusche, pal.nacht ? pal.tusche : pal.hell);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  // Ein fallender Degen, die Spitze nach unten.
  function klingeMalen(q, farbe, dunkel, hell) {
    q.lineJoin = "round";
    const pfad = () => {
      q.beginPath();
      q.moveTo(0.07, 0.24); q.lineTo(0, -0.7); q.lineTo(-0.07, 0.24); q.closePath();
      q.moveTo(0.045, 0.3); q.lineTo(0.045, 0.58); q.lineTo(-0.045, 0.58); q.lineTo(-0.045, 0.3); q.closePath();
      q.moveTo(0.075, 0.62); q.arc(0, 0.62, 0.075, 0, TAU);
      q.moveTo(-0.26, 0.27); q.quadraticCurveTo(-0.2, 0.36, -0.1, 0.36); q.lineTo(0.1, 0.36); q.quadraticCurveTo(0.2, 0.36, 0.26, 0.27); q.quadraticCurveTo(0.12, 0.1, 0, 0.1); q.quadraticCurveTo(-0.12, 0.1, -0.26, 0.27);
    };
    pfad(); q.strokeStyle = dunkel; q.lineWidth = 0.13; q.stroke();
    q.fillStyle = farbe; q.fill();
    q.fillStyle = hell;
    q.beginPath(); q.moveTo(0.045, 0.08); q.lineTo(0, -0.62); q.lineTo(-0.005, 0.08); q.closePath(); q.fill();
  }

  // Die Reichweite lebt: Die Spitze wird hell, bevor einer sie erreicht.
  function zeichneReichweite(t, pal) {
    const S = state.S;
    if (state.phase === "bereit" || state.endet || S.duell) return;
    welt(g);
    for (const d of [-1, 1]) {
      let k = 0, da = false;
      for (const f of S.da) {
        if (f.weg || f.seite !== d) continue;
        if (kern.inReichweite(f, t)) { da = true; continue; }
        const T = f.stufe === 1 && f.art === "m" ? f.landet : f.T;
        if (T > t && T - t < 0.42) k = Math.max(k, 1 - (T - t) / 0.42);
      }
      if (da) streifen(g, d, 0.62, K.R, pal.leucht, 0.92);
      else if (k > 0) streifen(g, d, lerp(K.R, K.R - K.TIP, k), K.R + 0.02, pal.leucht, 1);
    }
  }

  // Die Gegner mit derselben Garde (Turnier, Bestmarke): Ihr Kampf läuft
  // nebenher neu, und vor der Bühne ficht jeder klein und in seiner Farbe mit
  // – so sieht man, wohin er gerade sticht und wann er stolpert oder fällt.
  let geisterLaeufe = new WeakMap();
  const geisterFarben = new Map();
  const still = (S) => { S.ereignis.length = 0; };
  const GEIST_X = [-1.05, 1.05, 0, -1.95, 1.95];
  const GP = new Float32Array(13);
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const ms = state.S.ms, zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (zeigen.length >= GEIST_X.length || !o.lauf?.ort || !Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      let Sg = geisterLaeufe.get(o.lauf);
      if (!Sg) { Sg = kern.neuerLauf(kern.neueWelt(state.S.W.saat)); geisterLaeufe.set(o.lauf, Sg); }
      nachspielen(Sg, o.lauf, Math.min(ms, o.lauf.dauer || ms), still, 4000);
      let F = geisterFarben.get(o.farbe);
      if (!F) { F = { tusche: o.farbe, hell: "#ffffff", akz: o.farbe, akz2: o.farbe, stahl: "#ffffff" }; geisterFarben.set(o.farbe, F); }
      const e = (Sg.ms - Sg.letzterTipp * K.TAKT_MS) / 1000;
      const x = GEIST_X[zeigen.length], y = -(view.hoch ? 2.05 : Math.min(1.5, view.unten * 0.93)), c = view.hoch ? 0.56 : 0.46;
      if (Sg.aus) mischen(GP, H.knie, H.knie, 0);
      else if (Sg.ms < Sg.offen) mischen(GP, H.fehl, H.offen, 0.5);
      else mischen(GP, H.ausfall, H.garde, Sg.tipps ? clamp((e - 0.09) / 0.14, 0, 1) : 1);
      g.globalAlpha = 0.8 * o.blass;
      figurAn(x, y, c, Sg.letzteSeite || 1, "r", GP, F);
      g.globalAlpha = 1;
      zeigen.push({ ...o, sx: (view.cx + state.schwenk + x * view.m) / view.dpr, sy: (view.boden - (y + 2.15 * c) * view.m) / view.dpr });
    });
    if (!zeigen.length) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
  }

  // Was auf dem Blatt lebt, auch wenn niemand ficht.
  function zeichneLeben(pal) {
    const i = state.blatt % BLAETTER.length, z = state.zeit;
    const L = view.halb, oben = view.boden / view.m;
    welt(g);
    g.lineCap = "round";
    if (i === 0 || i === 3 || i === 4) {
      // Ein Schwarm zieht über die Scheibe.
      g.strokeStyle = i === 4 ? pal.tief : pal.tusche;
      g.lineWidth = 0.035;
      g.beginPath();
      for (let k = 0; k < 9; k += 1) {
        const zug = ((z * 0.42 + 2.2 + k * 0.0) % (2 * L + 5)) - L - 2;
        const x = zug - Math.abs(k - 4) * 0.34 - hash01(k) * 0.12, y = view.sy + view.sr * 0.42 + (k - 4) * 0.17 + 0.12 * Math.sin(z * 0.9 + k) + x * 0.06;
        const f = 0.09 + 0.07 * Math.sin(z * 8 + k * 1.7), b = 0.15;
        g.moveTo(x - b, y + f); g.quadraticCurveTo(x - b * 0.4, y + f * 0.7, x, y); g.quadraticCurveTo(x + b * 0.4, y + f * 0.7, x + b, y + f);
      }
      g.stroke();
    }
    if (i === 2) {
      // Regen, schräg, und ab und zu Wetterleuchten in den Fenstern.
      g.strokeStyle = pal.linie; g.globalAlpha = 0.5; g.lineWidth = 0.02;
      g.beginPath();
      for (let k = 0; k < 46; k += 1) {
        const v = 7 + 4 * hash01(k + 0.5), y = oben - ((z * v + hash01(k) * 40) % (oben + view.unten + 1)), x = (hash01(k + 9.1) - 0.5) * 2.4 * L - (y - 2) * 0.12;
        g.moveTo(x, y); g.lineTo(x + 0.055, y + 0.46);
      }
      g.stroke();
      g.globalAlpha = 1;
    } else if (i === 1 || i === 5 || i === 0) {
      // Goldstaub im Saal, Funken auf dem roten Blatt, Rosenblätter im Hof.
      g.fillStyle = i === 1 ? pal.scheibe : i === 5 ? pal.rot : pal.rot;
      g.globalAlpha = 0.8;
      g.beginPath();
      for (let k = 0; k < 16; k += 1) {
        const v = 0.35 + 0.4 * hash01(k), h = oben + view.unten;
        const u = (z * v + hash01(k + 5) * 30) % h;
        const y = i === 0 ? oben - u : u - view.unten, x = (hash01(k + 2.2) - 0.5) * 2.1 * L + 0.4 * Math.sin(z * 0.8 + k * 2);
        const r = 0.03 + 0.045 * hash01(k + 7);
        g.moveTo(x + r, y); g.ellipse(x, y, r * 1.3, r * (0.35 + 0.65 * Math.abs(Math.sin(z * 2 + k))), z + k, 0, TAU);
      }
      g.fill();
      g.globalAlpha = 1;
    } else if (i === 4) {
      // Nebelschwaden: zwei vorgemalte Bänder, die gegeneinander ziehen.
      const n = nebel();
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (let k = 0; k < 2; k += 1) {
        const w = n.width, y = view.boden - (k ? 0.95 : view.hT * 0.55) * view.m - n.height / 2;
        const x = -((z * (k ? 26 : 15) * view.dpr + k * 300) % (w - view.W));
        g.drawImage(n, Math.round(k ? x : -(w - view.W) - x), Math.round(y));
      }
    }
  }
  let nebelBild = null;
  function nebel() {
    if (nebelBild && nebelBild.breit === view.W) return nebelBild;
    const w = view.W * 2, h = Math.round(1.5 * view.m), c = leinwand(w, h), q = c.getContext("2d"), r = wuerfelBild(11);
    for (let i = 0; i < 26; i += 1) {
      const x = r() * w, y = h * (0.35 + r() * 0.3), b = h * (0.7 + r()), gr = q.createRadialGradient(0, 0, 0, 0, 0, b);
      gr.addColorStop(0, "rgba(255,255,255,0.4)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      q.setTransform(1, 0, 0, 0.32, x, y);
      q.fillStyle = gr; q.fillRect(-b, -b, 2 * b, 2 * b);
    }
    c.breit = view.W;
    nebelBild = c;
    return c;
  }

  function zeichneKleckse() {
    if (!arbeit) return;
    const q = arbeit.getContext("2d");
    for (const k of state.kleckse) {
      if (k.drin) continue;
      const e = (state.zeit - k.t0) / 0.13;
      if (e >= 1) {
        // Trocken: Er gehört jetzt zum Blatt.
        malT(q);
        klecksMalen(q, k, 1);
        k.drin = true;
      }
      welt(g);
      klecksMalen(g, k, e >= 1 ? 1 : 0.45 + 0.55 * Math.sin(e * Math.PI * 0.5));
    }
  }

  function zeichneWirkung(pal) {
    welt(g);
    for (const w of state.wellen) {
      const k = (state.zeit - w.t0) / w.dauer;
      if (k < 0 || k > 1) continue;
      const e = 1 - (1 - k) * (1 - k);
      g.strokeStyle = w.farbe; g.lineWidth = w.dick * (1 - k) + 0.004;
      g.beginPath(); g.arc(w.x, w.y, lerp(w.r0, w.r1, e), 0, TAU); g.stroke();
    }
    // Die Hiebe: spitz zulaufende Streifen, die der Klinge nachziehen.
    for (const s of state.striche) {
      const k = (state.zeit - s.t0) / s.dauer;
      if (k < 0 || k > 1) continue;
      const a = lerp(s.x0, s.x1, k * k * 0.85), ay = lerp(s.y0, s.y1, k * k * 0.85), b = s.breite * (1 - k * k);
      const kopf = Math.min(1, k * 4 + 0.45);
      const X = lerp(s.x0, s.x1, kopf), Y = lerp(s.y0, s.y1, kopf);
      const dx = X - a, dy = Y - ay, l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      g.fillStyle = s.farbe;
      g.beginPath();
      g.moveTo(a, ay);
      g.quadraticCurveTo(lerp(a, X, 0.7) + nx * b, lerp(ay, Y, 0.7) + ny * b, X, Y);
      g.quadraticCurveTo(lerp(a, X, 0.7) - nx * b * 0.4, lerp(ay, Y, 0.7) - ny * b * 0.4, a, ay);
      g.fill();
    }
    for (const p of teile) {
      if (p.leben <= 0) continue;
      const k = p.leben / p.max, r = p.r * (0.35 + 0.65 * k), l = Math.hypot(p.vx, p.vy) || 1;
      const zug = Math.min(0.16, l * 0.02);
      g.fillStyle = p.farbe;
      g.beginPath();
      g.moveTo(p.x - (p.vx / l) * (r + zug), p.y - (p.vy / l) * (r + zug));
      const a = Math.atan2(p.vy, p.vx);
      g.arc(p.x, p.y, r, a - 1.7, a + 1.7);
      g.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const z of state.zahlen) {
      const k = (state.zeit - z.t0) / 0.62;
      if (k < 0 || k > 1) continue;
      const auf = k < 0.18 ? 0.6 + 0.62 * Math.sin((k / 0.18) * Math.PI * 0.62) : 1.17 - 0.17 * Math.min(1, (k - 0.18) * 6);
      g.globalAlpha = clamp((1 - k) * 3, 0, 1);
      schrift(g, z.text, view.cx + state.schwenk + z.x * view.m, view.boden - (z.y + 0.5 * k) * view.m, z.gross * view.m * auf, z.farbe, pal.nacht ? pal.hell : pal.tusche);
    }
    g.globalAlpha = 1;
  }

  // Unten links und rechts: zwei Klingen, die zeigen, wohin ein Tipp sticht.
  function zeichneKnoepfe(t, pal) {
    if (state.phase === "zuschauen") return;
    const S = state.S;
    const fr = clamp(S.gegner / 7, 0, 1);
    for (const d of [-1, 1]) {
      const e = state.zeit - (d < 0 ? state.druck.l : state.druck.r);
      const druck = e < 0.16 ? 1 - e / 0.16 : 0;
      let dran = 0;
      if (state.phase === "bereit") dran = 0.5 + 0.5 * Math.sin(state.zeit * 3.4 + (d > 0 ? Math.PI : 0));
      else if (state.neuling && S.gegner < 5 && !state.endet && kern.ziel(S, d, t)) dran = 1;
      const r = Math.min(34 * view.dpr, view.W * 0.075) * (1 + 0.25 * druck + 0.12 * dran);
      const X = view.cx + d * (view.W * 0.5 - Math.max(46 * view.dpr, view.W * (view.hoch ? 0.13 : 0.05)));
      const Y = view.H - (view.sicher + 44) * view.dpr;
      g.setTransform(r * d, 0, 0, r, X, Y);
      g.globalAlpha = Math.max(druck, dran, lerp(0.85, 0.34, fr));
      g.fillStyle = pal.nacht ? pal.hell : pal.tusche;
      g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
      g.strokeStyle = druck || dran > 0.6 ? pal.leucht : pal.nacht ? pal.tusche : pal.hell;
      g.lineWidth = 0.09;
      g.beginPath(); g.arc(0, 0, 0.86, 0, TAU); g.stroke();
      g.fillStyle = g.strokeStyle;
      g.beginPath(); g.moveTo(0.66, 0); g.lineTo(0.02, 0.4); g.lineTo(0.16, 0.09); g.lineTo(-0.58, 0.06); g.lineTo(-0.58, -0.06); g.lineTo(0.16, -0.09); g.lineTo(0.02, -0.4); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }

  const HINWEIS = {
    h: ["Hauptmann", "zweimal stechen"],
    m: ["Mantelträger", "springt auf die andere Seite"],
    w: ["Messerwerfer", "Messer zurückschlagen"],
    s: ["Schildträger", "warten, bis er ausholt"],
    l: ["Läufer", "doppelt so schnell"],
  };
  function hinweise(t) {
    const S = state.S;
    if (state.phase === "bereit" || state.endet) return;
    for (const f of S.da) {
      if (f.art === "g" || f.weg || f.nr > S.bogen || state.gezeigt.has(f.art)) continue;
      const s = kern.ort(f, t);
      if (s < (f.art === "l" ? 8.6 : 6.9) && s > K.R && t >= f.ab) {
        if (hinweis(f.art)) state.hinweis = { art: f.art, t0: state.zeit };
        else state.gezeigt.add(f.art);
      }
    }
  }
  function zeichneTafeln(pal) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const oben = view.frei * view.dpr, d = view.dpr;
    const breit = Math.min(view.W, 620 * d);
    const b = state.banner;
    if (b) {
      const k = (state.zeit - b.t0) / b.dauer;
      if (k > 1) state.banner = null;
      else if (k > 0) {
        const ein = clamp(k * 6, 0, 1), aus = clamp((k - 0.82) / 0.18, 0, 1);
        const px = breit * 0.15, y = oben + px * 1.35;
        const L = breit * (b.klein.length > 24 ? 0.86 : 0.72), e = 1 - (1 - ein) ** 3;
        const x0 = view.cx - L / 2 + L * aus * aus, x1 = view.cx - L / 2 + L * e;
        hieb(g, x0, x1, y, px * 1.5, pal.nacht ? pal.rot : pal.tusche, 3);
        if (ein >= 1 && aus < 0.5) {
          g.globalAlpha = 1 - aus * 2;
          schrift(g, b.gross, view.cx, y + px * 0.12, px * 0.92, pal.nacht ? pal.hell : pal.leucht);
          schrift(g, b.klein, view.cx, y + px * 0.56, px * (b.klein.length > 24 ? 0.29 : 0.36), pal.nacht ? pal.hell : "#fff4dc");
          g.globalAlpha = 1;
        }
      }
    }
    const h = state.hinweis;
    if (h) {
      const k = (state.zeit - h.t0) / 2.5;
      if (k > 1 || state.endet) state.hinweis = null;
      else {
        const [a, c] = HINWEIS[h.art];
        const px = Math.min(27 * d, breit * 0.062), y = oben + px * (view.hoch ? 1.7 : 1.5);
        const ein = clamp(k * 9, 0, 1), aus = clamp((k - 0.9) / 0.1, 0, 1), e = 1 - (1 - ein) ** 3;
        const L = px * Math.max(9, 2.2 + 0.42 * c.length);
        hieb(g, view.cx - L / 2 + L * aus, view.cx - L / 2 + L * e, y, px * 2.5, farbeVon(h.art, BLAETTER[0]), 8);
        if (ein > 0.5 && aus <= 0) {
          g.globalAlpha = ein * 2 - 1;
          schrift(g, a, view.cx, y - px * 0.12, px, h.art === "h" || h.art === "d" ? "#17110f" : "#ffffff");
          schrift(g, c, view.cx, y + px * 0.78, px * 0.74, h.art === "h" || h.art === "d" ? "#17110f" : "#ffffff");
          g.globalAlpha = 1;
        }
      }
    }
  }

  // Der Blattwechsel: ein Pinselhieb über den ganzen Schirm. e: wie weit er
  // ist (0…1); zu: er deckt zu, sonst gibt er das neue Blatt frei.
  function zeichneWechsel(e, zu, farbe) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const W = view.W, H0 = view.H, n = 9, sch = Math.min(H0, W) * 0.3;
    for (let lage = 0; lage < 2; lage += 1) {
      const vor = lage ? 0 : W * 0.15 * (1 - Math.abs(2 * e - 1) * 0.5);
      g.fillStyle = lage ? "#140c0d" : farbe;
      g.beginPath();
      const kante = (i, saat) => -0.2 * W + e * (W * 1.4 + sch) - (i / (2 * n)) * sch + W * 0.16 * (i % 2 ? 0.08 : hash01(i * 1.7 + saat));
      const aussen = zu ? -9 : W + 9;
      g.moveTo(aussen, 0);
      for (let i = 0; i <= 2 * n; i += 1) g.lineTo(kante(i, zu ? 2 : 7) + (zu ? vor : -vor), (i / (2 * n)) * H0);
      g.lineTo(aussen, H0);
      g.closePath();
      g.fill();
    }
  }
  // Auf der schwarzen Tusche dazwischen steht, was kommt.
  function zeichneTitel(nr, k) {
    const pal = blattVon(nr), px = Math.min(view.W * 0.3, view.H * 0.3), y = view.H * 0.47;
    const gr = 1 + 0.06 * k;
    g.fillStyle = pal.nacht ? pal.scheibe : pal.rot;
    if (nr % BLAETTER.length === 5) g.fillStyle = pal.papier;
    g.beginPath(); g.arc(view.cx, y - px * 0.3, px * 0.95 * gr, 0, TAU); g.fill();
    schrift(g, roemisch(nr + 1), view.cx, y, px * 0.86 * gr, "#fff4dc");
    schrift(g, blattVon(nr).name, view.cx, y + px * 1.08, px * 0.3, "#fff4dc");
  }

  function zeichnen() {
    if (!g || !state.S) return;
    const S = state.S;
    const pal = blattVon(state.blatt);
    if (arbeitNr !== state.blatt) {
      blattAuflegen(state.blatt);
      for (const k of state.kleckse) k.drin = false;
    }
    const t = bildzeit();
    state.schwenk = clamp(state.kam + state.ruckX, -RAND, RAND) * view.m;
    state.stoss = clamp(state.ruck, 0, 0.3) * view.m;
    hinweise(t);
    const bl = blaetter.get(state.blatt % BLAETTER.length);
    const neg = state.negativ > state.zeit;
    const wie = neg ? "negativ" : "";
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    if (neg) {
      // Das Blatt schlägt um: Tusche als Grund, eine einzige Farbe.
      g.fillStyle = pal.tusche;
      g.fillRect(0, 0, view.W, view.H);
      welt(g);
      g.fillStyle = pal.rot;
      g.beginPath(); g.arc(0, view.sy, view.sr * 1.12, 0, TAU); g.fill();
      g.fillStyle = pal.nacht ? pal.papier : pal.hell;
      g.beginPath(); g.ellipse(0, -0.02, XF + 0.5, 0.09, 0, 0, TAU); g.fill();
    } else {
      g.drawImage(bl.a, Math.round(-view.rand + state.schwenk * 0.4), 0);
      zeichneLeben(pal);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(arbeit, Math.round(-view.rand + state.schwenk), Math.round(state.stoss));
      zeichneKleckse();
      zeichneReichweite(t, pal);
      zeichneGeister();
    }
    zeichneGegner(t, pal, wie);
    zeichneMeister(t, pal, wie);
    zeichneHeld(pal, wie);
    zeichneFlieger(wie);
    if (!neg) zeichneWirkung(pal);
    zeichneKnoepfe(t, pal);
    zeichneTafeln(pal);
    // Der Wechsel zum nächsten Blatt, zur Spielzeit: zu, der Titel, auf.
    if (!state.endet) {
      const B = S.W.bogen[S.bogen];
      const bis = B ? B.t1 - t : 9, seit = B && S.bogen ? t - B.t0 : 9;
      if (state.ruhig) {
        // Ohne Bewegung: nur die schwarze Karte mit dem Titel.
        if (bis < 0.3 && bis > 0) { zeichneWechsel(1, true, pal.rot); zeichneTitel(S.bogen + 1, 0.3); }
        else if (seit < 0.3) { zeichneWechsel(0, false, pal.rot); zeichneTitel(S.bogen, 0.3); }
      } else if (bis < 0.62 && bis > 0) {
        zeichneWechsel(clamp((0.62 - bis) / 0.34, 0, 1), true, blattVon(S.bogen + 1).rot);
        if (bis < 0.3) zeichneTitel(S.bogen + 1, 0.3 - bis);
      } else if (seit < 0.3) {
        zeichneWechsel(0, false, pal.rot);
        zeichneTitel(S.bogen, 0.3 + seit);
      } else if (seit < 0.72) zeichneWechsel((seit - 0.3) / 0.42, false, pal.rot);
      else if (state.phase !== "zuschauen" && state.zeit < 0.55 && S.ms === 0) zeichneWechsel(0.1 + (state.zeit / 0.55) * 0.9, false, pal.rot);
    }
  }
