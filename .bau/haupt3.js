
  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const ziel = { a: 0, b: 0, c: 0 };
  function ortVon(S) { ziel.a = Math.round(S.x * 100); ziel.b = Math.round(kern.hoeheBei(S, S.x) * 100); return ziel; }
  function merkeVor(S) { const v = state.vor; v.yl = S.yl; v.yr = S.yr; v.x = S.x; v.kipp = S.kipp; }

  // Ein Schritt des Kerns mit allem, was daran hängt.
  function schrittTun(S, l, r) {
    merkeVor(S);
    const v0 = S.v, nr = S.nr;
    kern.schritt(S, l, r);
    if (S.nr !== nr) { state.vor.x = 0; state.vor.kipp = 0; }
    if (!S.aus) rollenHoeren(S, v0);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      let l, r;
      if (state.autopilot) { const z = pilot.ziel(S, state.autopilot); l = z[0]; r = z[1]; } else {
        l = haelt("links") || tipp.links; r = haelt("rechts") || tipp.rechts;
        tipp.links = false; tipp.rechts = false;
      }
      // Die Probe: für jeden ihrer Schritte links (1) und rechts (2).
      const i = S.tick % K.EIN;
      if (i === 0) state.probe = 0;
      state.probe |= ((l ? 1 : 0) | (r ? 2 : 0)) << (2 * i);
      schrittTun(S, l, r);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) { const o = ortVon(S); o.c = state.probe; gegner?.takt(state.punkte, o); }
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.krach = Math.max(0, state.krach - dt * 3.2);
    state.hakenWeg = Math.max(0, state.hakenWeg - dt);
    // Der Balken federt.
    state.federV += (-state.feder * 240 - state.federV * 13) * dt; state.feder += state.federV * dt;
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) { state.schilder[i].l -= dt; if (state.schilder[i].l <= 0) state.schilder.splice(i, 1); }
    if (state.taubeWeg) { state.taubeWeg.weg += dt; if (state.taubeWeg.weg > 1.6) state.taubeWeg = null; }
    // Die Zügelmänner.
    const auto = state.autopilot && laeuft ? state.autopilot.soll : null;
    for (const wer of [-1, 1]) {
      const m = state.mann[wer < 0 ? 0 : 1], z = laeuft && (wer < 0 ? S.l : S.r) && (auto || true);
      m.zug += ((z ? 1 : 0) - m.zug) * Math.min(1, dt * 14);
      m.hub = Math.max(0, m.hub - dt * 6);
      const nah = clamp((S.x * wer - 1.55) / 1.2, 0, 1) + (S.taube?.da && S.taube.s === wer ? 0.35 : 0);
      m.angst += (Math.min(1, nah) - m.angst) * Math.min(1, dt * 9);
    }
    // Wind und Wetter.
    const wind = S.boee ? (S.boee.da ? S.wind / K.BOEE : 0.25 * S.boee.s * clamp(S.boee.t / K.B_AN, 0, 1)) : 0;
    state.windBild += (wind - state.windBild) * Math.min(1, dt * 6);
    if (S.boee && laeuft) {
      const st = S.boee.s, n = S.boee.da ? 2 : 1;
      for (let i = 0; i < n; i += 1) if (Math.random() < dt * (ruhig() ? 12 : 42)) {
        const y = cam.unten + Math.random() * cam.hoch, x = -st * (cam.breit / 2 + 0.5);
        if (Math.random() < 0.6) teil(9, x, y, 1.5, st * (11 + Math.random() * 6), streu(0.4), 0, 0.9, 0.5 + Math.random() * 0.5, "#ffffff", { a: 0.5, fest: st < 0 ? Math.PI : 0 });
        else teil(5, x, y, 1.3 + Math.random(), st * (6 + Math.random() * 5), streu(1.5), 0, 1.6, 0.09 + Math.random() * 0.07, ["#e07a3f", "#d9a441", "#7fa35a"][i % 3], { dreh: 4 + Math.random() * 6 });
      }
    }
    stimmung(dt);
    teileTakt(dt);
    verlustTakt(dt);
  }

  // Was in der Luft liegt: je Haus etwas anderes.
  function stimmung(dt) {
    if (!bild.ok) return;
    const q = kapBei(cam.y), kap = Math.round(q), wo = () => streu(cam.breit / 2), S = state.S;
    const mal2 = ruhig() ? 0.3 : 1;
    if (kap === 0) {
      if (Math.random() < dt * 5 * mal2) teil(0, wo(), cam.unten + Math.random() * cam.hoch, 0.6 + Math.random() * 2.4, streu(0.15), 0.1 + Math.random() * 0.2, 0, 2.5, 0.03 + Math.random() * 0.04, "#ffdca0", { add: 1, a: 0.8 });
      if (cam.y < 14 && Math.random() < dt * 1.6 * mal2) teil(4, -1.5 + streu(0.4), 2.6, 0.5, streu(0.4), 0.7, 0.1, 2, 0.13, "#ffe9b8", { a: 0.9, fest: streu(0.3), luft: 0.1 });
    } else if (kap === 1) { if (Math.random() < dt * 3.5 * mal2) teil(5, wo(), cam.unten + cam.hoch * (0.4 + Math.random() * 0.6), 0.9 + Math.random() * 1.6, streu(0.6), -0.7 - Math.random() * 0.5, 0, 4.5, 0.07 + Math.random() * 0.05, ["#d9763f", "#e0a63a", "#b5533a"][Math.floor(Math.random() * 3)], { dreh: streu(3) }); }
    else if (kap === 2) { if (Math.random() < dt * 6 * mal2) teil(0, wo(), cam.unten + Math.random() * cam.hoch, 0.5 + Math.random() * 2.2, streu(0.5), streu(0.4), 0, 1.8, 0.05 + Math.random() * 0.05, "#c8ff9a", { add: 1 }); }
    else if (kap === 3) {
      for (let i = 0; i < 3; i += 1) if (Math.random() < dt * 34 * mal2) teil(9, wo() * 1.2 + 1, cam.unten + cam.hoch * (0.55 + Math.random() * 0.5), 1 + Math.random() * 2, -3.2, -17, 0, 0.7, 0.28 + Math.random() * 0.2, "#bcd2ff", { a: 0.42, fest: -1.76 });
      state.blitzT -= dt;
      if (state.blitzT < 0) { state.blitzT = 4.5 + Math.random() * 5; if (!ruhig()) state.blitz = 1; if (state.phase === "spiel" || state.phase === "zuschauen") ton("klavierzuegler.donner", { laut: 0.4 }, 0); }
    } else if (kap === 4) { for (let i = 0; i < 2; i += 1) if (Math.random() < dt * 16 * mal2) teil(Math.random() < 0.3 ? 6 : 0, wo() * 1.1, cam.unten + cam.hoch * (0.3 + Math.random() * 0.75), 0.7 + Math.random() * 2.6, streu(0.5), -1.1 - Math.random(), 0, 5, 0.05 + Math.random() * 0.06, "#ffffff", { dreh: streu(1), a: 0.95 }); }
    else if (Math.random() < dt * 7 * mal2) teil(1, wo(), cam.unten + Math.random() * cam.hoch, 0.4 + Math.random() * 2, 0, 0.15, 0, 1.2, 0.08 + Math.random() * 0.1, ["#8ff0d0", "#ffe9a0", "#c9a8ff"][Math.floor(Math.random() * 3)], { add: 1 });
    state.blitz = Math.max(0, state.blitz - dt * 2.8);
    // Am Seil, das gleich nachgibt, stieben Fasern.
    if (S.ruck && !S.ruck.da && Math.random() < dt * 24 * mal2) { const x = S.ruck.s * 3.86; teil(9, x, kern.hoeheBei(S, x) + 1.7, BZ + 0.25, streu(1), 0.4 + streu(0.6), 0.2, 0.4, 0.09, "#e9cf9a", { fall: 3, dreh: streu(6) }); }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält den letzten
    // Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      ziel.c = state.probe | AUS;
      gegner?.takt(state.punkte, ziel);
    }
    nebenbei(dt);
    klangTakt();
  }

  // Wo alles im Bild steht: zwischen den beiden letzten Schritten.
  function orteSetzen(dt) {
    const S = state.S, o = state.orte, v = state.vor;
    const f = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const yl = v.yl + (S.yl - v.yl) * f, yr = v.yr + (S.yr - v.yr) * f;
    o.y = (yl + yr) / 2 + state.feder; o.n = (yr - yl) / (2 * K.LH); o.x = v.x + (S.x - v.x) * f; o.kipp = v.kipp + (S.kipp - v.kipp) * f;
    // Die Kamera: weich hinterher, das Auge halb dem Stück nach.
    const m = (yl + yr) / 2, a = dt === null ? 1 : 1 - Math.exp(-dt * 9);
    if (state.einflug > 0) {
      state.einflug = Math.max(0, state.einflug - (dt || 0) * (state.phase === "bereit" ? 1 : 4));
      const u = state.einflug / 2.1, w = u * u * (3 - 2 * u);
      cam.y = m + 11.5 * w;
    } else cam.y += (m - cam.y) * a;
    const zx = state.verlust?.F ? state.verlust.F.x * 0.7 : o.x * 0.62;
    cam.x += (zx + (state.phase === "bereit" ? Math.sin(state.zeit * 0.55) * 0.9 : 0) - cam.x) * (dt === null ? 1 : 1 - Math.exp(-dt * 3.6));
    cam.unten = Math.max(-1.25, cam.y - view.anteil * (view.cssH / view.s));
    const st = ruhig() ? 0 : state.stoss * state.stoss * 0.16;
    // Fällt es über das Ende, schwenkt der Blick ihm nach – sonst fiele es auf
    // schmalen Schirmen aus dem Bild.
    const V = state.verlust, nach = V && !V.F ? 1 : 0, b = dt === null ? 1 : 1 - Math.exp(-dt * 7);
    state.schwenkX += ((nach && cam.breit < 12 ? clamp(V.x * 0.5, -1.8, 1.8) : 0) - state.schwenkX) * b;
    state.schwenkY += ((nach && cam.unten > 0 ? -1.3 : 0) - state.schwenkY) * b;
    cam.wx = st * Math.sin(state.zeit * 71) + state.schwenkX; cam.wy = st * Math.cos(state.zeit * 57) + state.schwenkY;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    bildDt = dt;
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }
  let bildDt = 0;

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, s: 44, anteil: 0.36, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "klz-platz");
    feld = shell.el("div", "klz-feld");
    if (!canvas) grafikStarten();
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    // Hochkant füllt das Haus die Breite; quer steht es in der Mitte, und
    // links und rechts liegt die Stadt.
    view.s = Math.min(cssW / 8.7, cssH / 13.2);
    view.anteil = cssW > cssH ? 0.3 : 0.35;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete)); view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(cssW * dpr), hh = Math.round(cssH * dpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudLeer = false;
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird die Welt mit
  // weniger Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden < 0.2) view.mittel += (sekunden - view.mittel) * 0.08;
    if (view.vorher && view.mittel < view.vorher.mittel * 0.85) view.vorher = null;
    if (sekunden > 0.027) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) {
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) {
        // Kleiner half nichts: Etwas anderes hält die Bilder auf (etwa der
        // Stromsparmodus mit 30 Bildern je Sekunde). Dann lieber scharf.
        neu = view.vorher.guete; view.fest = true;
      } else {
        view.vorher = { guete: view.guete, mittel: view.mittel };
        neu = Math.max(0.42, view.guete - (view.mittel > 0.045 ? 0.25 : 0.15));
        // Was sich eben als zu viel erwies, wird nicht noch einmal versucht.
        view.decke = Math.min(view.decke, view.guete - 0.05);
      }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
    schraegScharf(neu > 0.9);
  }
  let hudLeer = false;

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselbe Welt, flach gemalt
  // ---------------------------------------------------------------------------
  const FLACH_BILD = new Map();
  function flachMuster(m) { let c = FLACH_BILD.get(m); if (!c) { c = document.createElement("canvas"); c.width = MUSTER_PX; c.height = MUSTER_PX; musterMalen(c.getContext("2d"), m); FLACH_BILD.set(m, c); } return c; }
  function flachFigur(nr, x, y, h) { const c = flachMuster(M.leute + Math.floor(nr / 4)), k = nr % 4, w = h * 1.28; g.drawImage(c, (k % 2) * 256, Math.floor(k / 2) * 256, 256, 256, x - w / 2, y - w, w, w); }
  function maleFlach() {
    const S = state.S, o = state.orte, s = view.s, dpr = view.dpr, W = view.cssW, H = view.cssH;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (x) => W / 2 + (x - cam.wx) * s, Y = (y) => H - (y - cam.unten - cam.wy) * s;
    const kap = Math.round(kapBei(cam.y)), P = KAP[kap];
    const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, P.h0); v.addColorStop(0.55, P.h1); v.addColorStop(1, P.h2);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    cam.hoch = H / s; cam.breit = W / s;
    const kA = Math.max(0, kern.stockBei(Math.max(0, cam.unten))), kB = kern.stockBei(cam.unten + cam.hoch);
    kern.weltBis(S.W, kB + 2);
    for (let k = kA; k <= kB; k += 1) {
      const st = S.W.st[k], p = KAP[kapVon(k)], y0 = Y(st.y0), h = (k ? K.H : K.EG) * s;
      if (st.art === "terrasse") { g.fillStyle = p.zier; for (const x of [-3.9, -1.5, 1.2, 3.6]) g.fillRect(X(x), y0 - h, 0.3 * s, h); g.fillRect(X(-HB), y0 - 0.2 * s, 2 * HB * s, 0.25 * s); g.fillRect(X(-HB), y0 - h, 2 * HB * s, 0.4 * s); continue; }
      g.fillStyle = p.wand[0]; g.fillRect(X(-HB), y0 - h, 2 * HB * s, h + 1);
      g.fillStyle = p.sims; g.fillRect(X(-HB) - 3, y0 - 3, 2 * HB * s + 6, 6);
      if (!k) { g.fillStyle = "#6b1f2c"; g.fillRect(X(-HB), y0 - 3.55 * s, 2 * HB * s, 3.55 * s); g.fillStyle = "#ffd27a"; g.fillRect(X(-3.9), y0 - 3.1 * s, 2.85 * s, 2.5 * s); g.fillRect(X(1.05), y0 - 3.1 * s, 2.85 * s, 2.5 * s); g.fillStyle = "#f3d38a"; g.font = `700 ${0.6 * s}px Georgia, serif`; g.textAlign = "center"; g.fillText("MUSIKHAUS", W / 2, y0 - 3.9 * s); }
      for (const F of st.fenster) {
        const x = X(F.x - K.FB), y = Y(F.y0 + K.FH), b = 2 * K.FB * s, hh = K.FH * s;
        g.fillStyle = F.art === "gold" ? "#ffd25a" : p.zier; g.fillRect(x - 0.12 * s, y - 0.12 * s, b + 0.24 * s, hh + 0.24 * s);
        const loch = F.art === "offen" || F.art === "laden";
        g.fillStyle = loch ? "#0b1030" : F.art === "gold" ? "#ffc13a" : ZIMMER[F.leben % ZIMMER.length].wand[0]; g.fillRect(x, y, b, hh);
        g.save(); g.beginPath(); g.rect(x, y, b, hh); g.clip();
        if (F.art === "gold") flachFigur(10 + ((k / 5) % 3), X(F.x), Y(F.y0), 1.7 * s); else if (!loch) { flachFigur(ZIMMER[F.leben % ZIMMER.length].wer, X(F.x), Y(F.y0), 1.5 * s); g.fillStyle = p.zier; g.fillRect(X(F.x) - 2, y, 4, hh); }
        if (F.art === "offen") { g.fillStyle = "rgba(240,245,255,.8)"; for (const q of [-1, 1]) { const w = Math.sin(state.zeit * 4 + q) * 0.1 * s; g.beginPath(); g.moveTo(X(F.x + q * K.FB), y); g.lineTo(X(F.x + q * 0.42), y); g.quadraticCurveTo(X(F.x + q * 0.5) + w, y + hh * 0.5, X(F.x + q * 0.55) + w, y + hh * 0.85); g.lineTo(X(F.x + q * K.FB), y + hh * 0.8); g.fill(); } }
        if (F.art === "laden") { const a = kern.ladenOffen(F, S.ms), n = 8; for (let i = 0; i < n; i += 1) { g.fillStyle = i % 2 ? "#fff1dc" : "#e0382c"; g.fillRect(x, y - a * hh + (i * hh) / n, b, hh / n + 1); } }
        g.restore();
        if (F.art === "gold" && S.goldK !== k && !S.aus) { g.fillStyle = "#fff3b0"; g.font = `800 ${0.5 * s}px Georgia, serif`; g.textAlign = "center"; g.fillText(`+${kern.trinkgeld(S)}`, X(F.x), y - 0.25 * s); }
      }
    }
    // Seile, Balken, Stück.
    g.strokeStyle = "#c9a566"; g.lineWidth = 3; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(X(q * 3.8), 0); g.lineTo(X(q * 3.8), H); g.stroke(); }
    g.save(); g.translate(X(0), Y(o.y)); g.rotate(-Math.atan(o.n)); g.fillStyle = "#c98d4e"; g.fillRect(-3.9 * s, 0, 7.8 * s, 0.18 * s); g.fillStyle = "#e0382c"; for (const q of [-3.9, 3.05]) g.fillRect(q * s, 0, 0.85 * s, 0.18 * s);
    if (S.taube?.da) { g.fillStyle = "#8d99ae"; for (let i = 0; i < 3; i += 1) { g.beginPath(); g.arc(S.taube.s * (2.7 + i * 0.3) * s, -0.15 * s, 0.13 * s, 0, TAU); g.fill(); } }
    g.restore();
    const V = state.verlust, stueck = (art, x, y, w) => { g.save(); g.translate(X(x), Y(y)); g.rotate(-w); flachStueck(art, s); g.restore(); };
    const L = S.lieferung;
    if (V) { if (V.t < V.weg) stueck(S.stueck, V.x, V.y, V.rz); } else if (L) { const t = K.LIEFER_T - S.liefert, a = clamp(t / 0.5, 0, 1), b = clamp((t - 0.3) / 0.95, 0, 1); if (a < 1) stueck(L.alt, L.x + (L.F.x - L.x) * a, L.y + (L.F.y0 - L.y) * a, 0); stueck(L.neu, 0, o.y + 9 * (1 - b) ** 3, 0); } else stueck(S.stueck, o.x, o.y + o.n * o.x, Math.atan(o.n) - o.kipp * 0.5);
    for (const p of teile) { if (!p.da) continue; g.globalAlpha = clamp((p.l / p.max) * 2, 0, 1) * p.a; g.fillStyle = `rgb(${(p.r * 255) | 0},${(p.gr * 255) | 0},${(p.b * 255) | 0})`; g.save(); g.translate(X(p.x), Y(p.y)); g.rotate(-p.w); g.fillRect(-p.g * s * 0.5, -p.g * s * 0.35, p.g * s, p.g * s * 0.7); g.restore(); }
    g.globalAlpha = 1; g.font = `800 ${0.7 * s}px Georgia, serif`; g.textAlign = "center"; g.fillStyle = "#fff3b0"; for (const q of state.schilder) { g.globalAlpha = clamp((q.l / q.max) * 3, 0, 1); g.fillText(q.text, X(q.x), Y(q.y + (1 - q.l / q.max) * 1.6)); } g.globalAlpha = 1;
  }
  function flachStueck(art, s) {
    const c = TRUEMMER[art];
    if (art === "fass" || art === "kaese") { const R = 0.6 * s; g.translate(0, -R); g.rotate(state.roll); const m = flachMuster(M.dinge); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); g.drawImage(m, art === "fass" ? 0 : 256, 0, 256, 256, -R, -R, 2 * R, 2 * R); return; }
    if (art === "fluegel") { g.fillStyle = c[1]; g.beginPath(); g.moveTo(-0.8 * s, -0.5 * s); g.lineTo(-0.8 * s, -0.8 * s); g.lineTo(0.8 * s, -0.8 * s); g.quadraticCurveTo(0.8 * s, -0.5 * s, 0.4 * s, -0.5 * s); g.fill(); g.fillRect(-0.7 * s, -0.5 * s, 0.08 * s, 0.5 * s); g.fillRect(0.55 * s, -0.5 * s, 0.08 * s, 0.5 * s); g.fillStyle = c[2]; g.beginPath(); g.moveTo(-0.5 * s, -0.82 * s); g.lineTo(0.6 * s, -1.55 * s); g.lineTo(0.8 * s, -0.82 * s); g.fill(); g.fillStyle = "#fff"; g.fillRect(-0.95 * s, -0.68 * s, 0.2 * s, 0.08 * s); return; }
    if (art === "wanne") { g.fillStyle = c[0]; g.beginPath(); g.moveTo(-0.85 * s, -0.8 * s); g.quadraticCurveTo(-0.7 * s, -0.1 * s, -0.4 * s, -0.12 * s); g.lineTo(0.4 * s, -0.12 * s); g.quadraticCurveTo(0.7 * s, -0.1 * s, 0.85 * s, -0.8 * s); g.fill(); g.fillStyle = "#4cc4e8"; g.fillRect(-0.75 * s, -0.84 * s, 1.5 * s, 0.1 * s); g.fillStyle = c[2]; g.fillRect(-0.5 * s, -0.14 * s, 0.1 * s, 0.14 * s); g.fillRect(0.4 * s, -0.14 * s, 0.1 * s, 0.14 * s); return; }
    g.fillStyle = c[0]; g.fillRect(-0.36 * s, -2 * s, 0.72 * s, 2 * s); g.drawImage(flachMuster(M.dinge), 0, 256, 128, 128, -0.28 * s, -1.9 * s, 0.56 * s, 0.56 * s);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!state.S || !view.pw) return;
    orteSetzen(bildDt);
    // Die anderen Läufe. Wem gerade zugeschaut wird, der ist kein Geist.
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((geist) => { if (geist.ziel) return; state.geister.push(geist); });
    if (bild.ok && gl && !gl.isContextLost()) maleWelt();
    const namen = state.geister.length > 0;
    if (!bild.ok) { maleFlach(); hudLeer = false; } else if (!hudLeer) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); hudLeer = true; }
    if (namen) {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      const S = state.S, m = kern.mitte(S);
      window.LernappGeist.namen(g, state.geister.map((o) => { const p = bild.ok ? bildVon(o.a / 100, o.b / 100 + 1.6) : { x: view.cssW / 2 + (o.a / 100) * view.s, y: view.cssH - (o.b / 100 + 1.6 - cam.unten) * view.s }; const d = Math.round(o.b / 100 - m); return { ...o, sx: p.x, sy: p.y, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" }; }), { breit: view.cssW, hoch: view.cssH });
      hudLeer = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seinem eigenen Haus: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dasselbe Haus, und der Balken
  // steigt Schritt für Schritt neu – mit genau den Zügen von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), P = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      // Die Züge dieses Schritts stehen in der Probe am Ende seiner 33 ms.
      const i = S.tick % K.EIN, bis = (S.tick - i) / K.EIN + 1;
      if (i === 0 || state.probe < 0) { const o = lauf.ort(Math.min(bis * P, lauf.dauer)); state.probe = o ? Math.round(o.c) || 0 : 0; }
      const c = state.probe >> (2 * i);
      schrittTun(S, Boolean(c & 1), Boolean(c & 2));
      n += 1;
      // Damals war hier Schluss – auch wenn das Stück hier noch steht (eine
      // sehr lange Aufzeichnung ist dünner).
      if (!S.aus && i === K.EIN - 1 && state.probe & AUS) { kern.sturz(S, S.x < 0 ? "links" : "rechts"); ereignisse(S); }
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Druck zählt schon.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    klimpern(state.S, 0.5);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.rest = 0;
    state.probe = 0;
    merkeVor(state.S);
    state.roll = 0; state.fuge = 0;
    state.schilder.length = 0;
    state.stoss = 0; state.feder = 0; state.federV = 0; state.krach = 0; state.blitz = 0;
    state.verlust = null; state.taubeWeg = null; state.hakenWeg = 0; state.windBild = 0;
    state.geister = [];
    for (const m of state.mann) { m.zug = 0; m.angst = 0; m.hub = 0; }
    for (const t of teile) t.da = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    allesLos();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt klz-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    if (bild.ok) stockwerkeLeeren();
    if (state.neuling) handZeigen();
    view.cssW = 0;
    messen();
    promptSetzen();
    // Beim ersten Mal gleitet der Blick am Haus herunter bis zum Balken.
    state.einflug = ersteRunde && !ruhig() && !shell.live && !zuschauer?.lauf ? 2.1 : 0;
    ersteRunde = false;
    cam.y = K.Y0; cam.x = 0;
    orteSetzen(null);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Druck.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Halte links oder rechts" : "Halte ← oder → (oder die Maus)";
    const text = `${wie}: Dieses Ende steigt, das Stück rollt zum anderen. Offene Fenster meiden, im goldenen abliefern!`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }
  // Für Neue: links und rechts ein Feld mit einem Pfeil, bis sie beide Seiten
  // einmal gehalten haben.
  let handEl = null;
  function handZeigen() {
    handEl = shell.el("div", "klz-haende");
    for (const s of ["links", "rechts"]) handEl.append(shell.el("span", `klz-hand klz-hand-${s}`, state.beruehrung ? "halten" : s === "links" ? "←" : "→"));
    feld.append(handEl);
  }
  function handTakt(seite) {
    const h = handEl?.querySelector(`.klz-hand-${seite}`);
    if (h) h.classList.add("klz-hand-fertig");
  }

  function zaehleHoch(zielZahl) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || zielZahl <= 1) { zahl.textContent = String(zielZahl); return; }
    const dauer = Math.min(900, 200 + zielZahl * 2), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(zielZahl * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const NAME = { fluegel: "Der Flügel", fass: "Das Weinfass", wanne: "Die Badewanne", uhr: "Die Standuhr", kaese: "Der Käselaib" };
  function grundText() {
    const n = NAME[state.S.stueck];
    if (state.grund === "links" || state.grund === "rechts") return `${n} ist ${state.grund} hinuntergefallen`;
    if (state.grund === "offen") return `${n} fiel in die falsche Wohnung`;
    if (state.grund === "laden") return `${n} fiel hinein, als der Rollladen aufging`;
    if (state.grund === "uhr") return "Die Standuhr ist umgekippt";
    return "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    allesLos();
    const S = state.S, punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam: die Meter und die
    // Trinkgelder. Darunter, woran es endete, und wie lange es ging.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${punkte - S.trinkgeld} m hoch`, punkte: punkte - S.trinkgeld },
        { was: `${S.lieferungen} ${S.lieferungen === 1 ? "Lieferung" : "Lieferungen"}`, mal: "Trinkgeld", punkte: S.trinkgeld },
      ],
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Klavierzügler",
    area: "geschwindigkeit",
    accent: "#E0873A",
    accentDark: "#8f4a14",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "pianoHoist", fassung: "k1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "pianoHoist", host, art: "tempo", fassung: "k1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus: Es zählt, in welcher Hälfte gedrückt wurde – auch
  // mehrere Finger zugleich.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "ende") return;
    const r = (feld || host).getBoundingClientRect();
    const seite = event.clientX < r.left + r.width / 2 ? "links" : "rechts";
    druecken(seite, event.pointerId);
    handTakt(seite);
  });
  const fingerWeg = (event) => loslassen(null, event.pointerId);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", allesLos);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // Tasten: ← → oder A und L (auch D); beide Seiten zugleich: ↑, W, Leertaste.
  const TASTE_SEITE = { a: "links", A: "links", ArrowLeft: "links", l: "rechts", L: "rechts", ArrowRight: "rechts", d: "rechts", D: "rechts" };
  const BEIDE = new Set([" ", "ArrowUp", "w", "W"]);
  document.addEventListener("keydown", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (!seite && !BEIDE.has(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    if (seite) { druecken(seite); handTakt(seite); } else { druecken("links"); druecken("rechts"); }
  });
  document.addEventListener("keyup", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (seite) loslassen(seite); else if (BEIDE.has(event.key)) loslassen(null);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Haus als Text: die ersten n Stockwerke – für die Prüfung «dasselbe Haus».
  function kursText(n = 24) {
    const W = state.S.W;
    kern.weltBis(W, n);
    return W.st.slice(1, n + 1).map((s) => `${s.k} ${s.fenster.map((F) => ({ zu: ".", offen: "O", gold: "G", laden: `L${Math.round(F.runde * 100)}/${Math.round(F.phase * 100)}` })[F.art]).join("") || "="} ${s.ereignis || ""}${s.ereignis ? s.eSeite : ""}`.trim()).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKlavierzuegler = {
    K, kern, state, view, bild, cam, takt, zeichnen, losGehts, kursText, pilot, druecken, loslassen, allesLos, bildVon,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; view.cssW = 0; messen(); },
  };
})();
