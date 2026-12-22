  // ---------------------------------------------------------------------------
  // Texte im Bild: Ansagen oben, Punkte am Ort (als Elemente, nicht gemalt)
  // ---------------------------------------------------------------------------
  let ansageEl = null, ansageBis = 0;
  const plus = [];
  let plusPlatz = 0;
  function ansagen(text, lang = 2.8) {
    if (!ansageEl) return;
    ansageEl.textContent = text;
    ansageEl.classList.add("is-an");
    ansageBis = state.zeit + lang;
  }
  function plusZeigen(text, x, y, z, art = "") {
    if (!plus.length) return;
    const el = plus[plusPlatz];
    plusPlatz = (plusPlatz + 1) % plus.length;
    P(x, y, z);
    el.textContent = text;
    el.className = `rsp-plus${art ? ` is-${art}` : ""}`;
    el.style.left = `${Math.round(clamp(pkt.x, 34, view.cssW - 34))}px`;
    el.style.top = `${Math.round(clamp(pkt.y, view.frei + 30, view.cssH - 20))}px`;
    // Neu anstossen, auch wenn dieselbe Klasse schon lief.
    void el.offsetWidth;
    el.classList.add("is-an");
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  function welle(x, z, farbe, st = 1, v = 9, dauer = 0.9) {
    if (state.wellen.length > 2) state.wellen.shift();
    state.wellen.push({ x, z, farbe, st, v, dauer, t0: state.zeit });
  }
  function treten(x, z, m) {
    const a = state.tritte[0].t0 < state.tritte[1].t0 ? state.tritte[0] : state.tritte[1];
    a.x = x; a.z = z; a.m = m; a.t0 = state.zeit;
  }
  function truemmer(o) {
    if (state.truemmer.length > 26) state.truemmer.shift();
    state.truemmer.push({ dreh: 0, sx: 0, sz: 0, sturz: false, t0: state.zeit, ...o });
  }
  const TONHOEHE = { b: 1.35, s: 1.12, l: 1, t: 0.84, d: 0.72, k: 0.6 };
  function ereignisse(S) {
    const zeigt = state.phase !== "bereit";
    for (const e of S.ereignis) {
      if (e.art === "springt") {
        ton("sprung", { laut: 0.38, hoehe: 0.92 + Math.random() * 0.16 }, 30);
        treten(S.zug.c0 - 3, S.zug.r0, 0.06);
      } else if (e.art === "landet") {
        state.landung = state.zeit;
        treten(e.c - 3, e.r, e.f ? 0.2 : 0.13);
        staubStoss(e.c - 3, e.r, ruhig() ? 4 : 9);
        // Jede Spalte hat ihren Ton: Der Weg klingt.
        ton("landung", { laut: 0.5, hoehe: 0.86 + e.c * 0.055 }, 30);
        if (!e.f) welle(e.c - 3, e.r, TUERKIS, 0.22, 7, 0.4);
      } else if (e.art === "schlaegt") {
        const f = e.f, x = f.c - 3, z = f.r;
        const dx = Math.sin(ross.ziel), dz = Math.cos(ross.ziel);
        truemmer({ art: f.art, x, z, dreh: f.blick || 0, sx: dx * 2.6, sz: dz * 2.6 });
        glutStoss(x, 0.5, z, f.art === "b" ? 12 : 22, 1);
        welle(x, z, GOLDLICHT, 0.7 + Math.min(0.6, e.wert * 0.06), 10, 0.7);
        state.stoss = Math.max(state.stoss, 0.25 + Math.min(0.5, e.wert * 0.05));
        state.halt = f.art === "k" ? 0.07 : 0.03;
        ton("schlag", { laut: 0.6 + Math.min(0.25, e.wert * 0.025), hoehe: TONHOEHE[f.art] }, 0);
        ton("beute", { laut: 0.5, hoehe: 0.8 + Math.min(0.7, e.wert * 0.07) }, 0);
        plusZeigen(`+${e.wert}`, x, 1.1, z, f.art === "k" ? "koenig" : e.wert >= 5 ? "gross" : "");
        kids()?.vibrate?.(f.art === "k" ? [14, 30, 40] : 12);
      } else if (e.art === "matt") {
        const x = e.f.c - 3, z = e.f.r;
        welle(x, z, GOLDLICHT, 1.6, 13, 1.5);
        e.mit.forEach((g) => {
          const d = Math.hypot(g.c - 3 - x, g.r - z);
          truemmer({ art: g.art, x: g.c - 3, z: g.r, dreh: g.blick || 0, t0: state.zeit + d / 13, sx: (g.c - 3 - x) / (d || 1) * 1.6, sz: (g.r - z) / (d || 1) * 1.6 });
        });
        glutStoss(x, 1, z, 34, 1.7, GOLDLICHT);
        state.stoss = 0.9;
        ton("matt", { laut: 0.75 }, 0);
      } else if (e.art === "zieht") {
        if (e.f.r - S.hoch < 9) {
          ton("zug", { laut: 0.32, hoehe: TONHOEHE[e.f.art] }, 60);
          treten(e.f.c - 3, e.f.r, 0.05);
        }
      } else if (e.art === "bricht") {
        const r = e.r;
        bruchZeit[r & 63] = state.zeit;
        const R = S.W.reihen.get(r);
        if (R) for (let c = 0; c < kern.N; c += 1) if (R.feld[c] === kern.SAEULE) truemmer({ art: "saeule", x: c - 3, z: r, sturz: true, sx: streu(0.8) });
        if (zeigt && r > S.kante - 3) {
          ton("bruch", { laut: 0.3 + 0.3 * clamp(1 - (S.r - r) / 5, 0, 1), hoehe: 0.85 + Math.random() * 0.3 }, 80);
          if (!ruhig()) for (let c = 0; c < kern.N; c += 2) funke(1, c - 3 + streu(0.4), -0.1, r + 0.4, streu(0.4), 0.5 + Math.random() * 0.4, -0.3, 0.2, 0.8 + Math.random() * 0.4, STAUB, { zug: 1.4, r1: 0.6, a: 0.26 });
          state.stoss = Math.max(state.stoss, 0.1 * clamp(1 - (S.r - r) / 4, 0, 1));
        }
      } else if (e.art === "auftritt") {
        if (zeigt && e.f.art !== "b" && S.ms > 300) ton("auftritt", { laut: e.f.art === "k" ? 0.6 : 0.3, hoehe: TONHOEHE[e.f.art] }, 130);
      } else if (e.art === "aus") endeZeigen(S, e);
    }
    // Was mit der Reihe oder am Rand abstürzt.
    for (let i = Math.max(0, S.ab - 12); i < S.W.figuren.length; i += 1) {
      const f = S.W.figuren[i];
      if (f.r0 > S.kante + 8) break;
      if (f.faellt && !f.fiel) { f.fiel = true; truemmer({ art: f.art, x: f.c - 3, z: f.r, dreh: f.blick || 0, sturz: true, sx: streu(0.7) }); }
    }
  }

  // Das Ende: Die Figur gleitet heran und schlägt ihn – oder er stürzt.
  function endeZeigen(S, e) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.nachzug = e.grund === "bedroht" && S.tick !== S.boden;
    state.taste = 0;
    state.wartend.length = 0;
    const T = e.taeter;
    state.linie = null;
    if (T) {
      state.treffer = TREFFER;
      const L = [[S.c, S.r]];
      const dc = Math.sign(T.c - S.c), dr = Math.sign(T.r - S.r);
      if (T.art !== "s") for (let i = 1, c = S.c + dc, r = S.r + dr; i < 9 && (c !== T.c || r !== T.r); i += 1, c += dc, r += dr) L.push([c, r]);
      state.linie = L;
      const d = Math.hypot(S.c - T.c, S.r - T.r) || 1;
      state.schubX = ((S.c - T.c) / d) * 3.4;
      state.schubZ = ((S.r - T.r) / d) * 3.4;
      ton("zug", { laut: 0.7, hoehe: TONHOEHE[T.art] * 0.85 }, 0);
      if (S.amBoden) { truemmer({ art: S.amBoden.art, x: S.c - 3, z: S.r, dreh: S.amBoden.blick || 0 }); glutStoss(S.c - 3, 0.5, S.r, 10); }
      kids()?.vibrate?.(20);
    } else {
      state.treffer = 0;
      ton("sturz", { laut: 0.7 }, 0);
      state.stoss = 0.35;
      kids()?.vibrate?.([20, 40, 30]);
    }
    if (state.phase !== "spiel") return;
    // Die Aufzeichnung hält genau hier fest, dass Schluss ist.
    S.ms = Math.ceil(S.ms / PROBE) * PROBE;
    probeStellen(state.tipp | ENDE);
    gegner?.takt(state.punkte, state.probe);
    state.probe.c = ENDE;
    clearStep();
    stepTimer = window.setTimeout(finish, TOD_MS);
  }
  // Der Augenblick, in dem er zerspringt.
  let zersprungen = false;
  function todTakt() {
    if (!state.endet || zersprungen || state.grund === "kante" || !state.grund || state.grund === "zeit") return;
    if (state.zeit - state.endet < state.treffer) return;
    zersprungen = true;
    const x = state.S.c - 3, z = state.S.r;
    glutStoss(x, 0.7, z, ruhig() ? 10 : 30, 1.4, WEISSLICHT);
    glutStoss(x, 0.7, z, ruhig() ? 4 : 14, 1.2, GOLDLICHT);
    staubStoss(x, z, 12, 1.8);
    welle(x, z, GLUTROT, 1.3, 12, 0.9);
    treten(x, z, 0.3);
    state.stoss = 1;
    ton("tod", { laut: 0.85 }, 0);
    kids()?.vibrate?.([40, 30, 60]);
  }

  // ---------------------------------------------------------------------------
  // Die Eingabe: ein Tipp wartet höchstens bis zum nächsten Schritt
  // ---------------------------------------------------------------------------
  // Von wo der nächste Tipp zählt: am Ende von Schlange und Warteliste.
  function vonWo() {
    const p = kern.absprung(state.S);
    for (const k of state.wartend) { p.c += kern.SPRUENGE[k][0]; p.r += kern.SPRUENGE[k][1]; }
    return p;
  }
  function tippe(k) {
    if (state.phase !== "spiel" || state.endet || !(k >= 0 && k < 8)) return false;
    if (state.S.schlange.length + state.wartend.length >= K.SCHLANGE) return false;
    const p = vonWo();
    if (kern.da(state.S, p.c + kern.SPRUENGE[k][0], p.r + kern.SPRUENGE[k][1]) !== kern.FELD) return false;
    state.wartend.push(k);
    return true;
  }
  // Das nächste Sprungfeld beim Finger – aber nicht vom anderen Ende des Bilds.
  function feldBei(x, y) {
    const p = vonWo();
    let best = -1, bd = 1e9;
    for (let k = 0; k < 8; k += 1) {
      const c = p.c + kern.SPRUENGE[k][0], r = p.r + kern.SPRUENGE[k][1];
      if (kern.da(state.S, c, r) !== kern.FELD) continue;
      P(c - 3, 0, r);
      // Die Reihen liegen im Bild enger als die Spalten: Dort zählt es mehr.
      const d = Math.hypot(x - pkt.x, (y - pkt.y) / view.sin) / pkt.s;
      if (d < bd) { bd = d; best = k; }
    }
    return bd < 1.6 ? best : -1;
  }
  const RICHTUNG = [null, [0, 1], [1, 0], [0, -1], [-1, 0]];
  function passtTaste(k) {
    const [dx, dy] = RICHTUNG[state.taste], [c, r] = kern.SPRUENGE[k];
    return (dx && c === dx * 2) || (dy && r === dy * 2);
  }
  function pfeil(n) {
    if (!state.taste || (state.taste - n) % 2 === 0) { state.taste = n; return; }
    const a = RICHTUNG[state.taste], b = RICHTUNG[n];
    state.taste = 0;
    tippe(kern.SPRUENGE.findIndex(([c, r]) => c === a[0] * 2 + b[0] && r === a[1] * 2 + b[1]));
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function probeStellen(c) {
    const S = state.S, k = kern.flug(S), z = S.zug;
    state.probe.a = Math.round((z ? lerp(z.c0, z.c, k) : S.c) * 100);
    state.probe.b = Math.round((z ? lerp(z.r0, z.r, k) : S.r) * 100);
    state.probe.c = c;
  }
  function einSchritt(S) {
    kern.schritt(S);
    kern.auftritte(S);
    ereignisse(S);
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
      if (state.autopilot) { const k = pilot.pilotTipp(state.autopilot, S); if (k >= 0) tippe(k); }
      if (!state.tipp && state.wartend.length) {
        const k = state.wartend.shift();
        if (kern.eingabe(S, k)) state.tipp = 1 + k * K.EIN + (S.tick % K.EIN);
      }
      einSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) {
        probeStellen(state.tipp);
        state.tipp = 0;
        gegner?.takt(state.punkte, state.probe);
      }
      if (state.halt > 0) break;
    }
    if (S.aus) state.rest = 0;
  }

  function stimmungStellen() {
    let j = 0, k = 0;
    for (const T of state.tore) {
      const a = clamp((kam.z - (T.r - 3)) / 8, 0, 1);
      if (a >= 1) j += 1;
      else { k = a * a * (3 - 2 * a); break; }
    }
    mischeStimmung(j % STIMMUNG.length, (j + 1) % STIMMUNG.length, k);
  }

  function nebenbei(dt) {
    const S = state.S, t = state.zeit;
    state.dt = dt;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    rossStellen(dt);
    if (!(state.endet && state.grund === "kante")) kam.z += (ross.z - kam.z) * (1 - Math.exp(-dt * 6.5));
    kam.sx += (ross.x * 0.045 - kam.sx) * (1 - Math.exp(-dt * 3));
    const s = ruhig() ? 0 : state.stoss * state.stoss;
    kam.rx = kam.sx + streu(0.09) * s;
    kam.ry = streu(9) * s;
    // Neue Reihen steigen aus den Wolken, kurz bevor sie über den Kamm kommen.
    while (state.aufBis < kam.z + 15.5) { state.aufBis += 1; aufZeit[state.aufBis & 63] = t; }
    while (S.W.ab[state.torBis + 1]) {
      state.torBis += 1;
      const A = S.W.ab[state.torBis];
      if (A.art === "tor") state.tore.push({ r: A.r0 + 2.5, s: A.i });
    }
    stimmungStellen();
    // Der Blitz im Gewitter: Er zeigt alle Linien.
    const b = state.phase === "bereit" ? 0 : kern.blitz(S);
    if (b > 0) {
      const u = S.ms % 4180, nr = Math.floor(S.ms / 4180);
      state.blitz = (ruhig() ? 0.25 : 1) * (u < 70 ? 1 : u < 130 ? 0.3 : u < 190 ? 0.85 : b * 0.5);
      if (nr !== state.blitzNr) { state.blitzNr = nr; ton("donner", { laut: 0.5, hoehe: 0.9 + hash01(nr) * 0.25 }, 500); }
    } else state.blitz = 0;
    todTakt();
    funkenTakt(dt);
    // Goldstaub aus der Mähne, wenn er fliegt.
    if (S.zug && !ruhig() && Math.random() < dt * 40) funke(0, ross.x + streu(0.1), ross.y + 0.8, ross.z + streu(0.1), streu(0.3), 0.2, streu(0.3), 0.045, 0.5, GOLDLICHT, { g: 1.2, r1: 0.01, a: 0.8 });
    // Asche aus den Schalen am Tor.
    for (const T of state.tore) if (Math.abs(T.r - kam.z - 5) < 11 && !ruhig() && Math.random() < dt * 9) funke(0, (Math.random() < 0.5 ? -1 : 1) * 2.35 + streu(0.15), 3.1, T.r + streu(0.15), streu(0.25), 0.9 + Math.random(), streu(0.25), 0.05, 0.9, GOLDLICHT, { r1: 0.01 });
    if (state.phase === "spiel" || state.phase === "zuschauen") {
      const A = S.W.ab.find((a) => a.r0 <= S.hoch + 6 && a.r1 > S.hoch + 6);
      if (A && ANSAGEN[A.i] && !state.angesagt.has(A.i) && !state.endet) {
        state.angesagt.add(A.i);
        ansagen(ANSAGEN[A.i][state.neuling ? 1 : 0], state.neuling ? 3.6 : 2.4);
        if (A.art === "tor") ton("los", { laut: 0.5, hoehe: 0.75 }, 0);
      }
    }
    if (ansageBis && (t > ansageBis || state.endet)) { ansageBis = 0; ansageEl?.classList.remove("is-an"); }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.halt > 0 && !state.endet) state.halt -= dt;
    else if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) { state.halt = 0; spielTakt(dt); }
    // Ist er geschlagen, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.probe);
    }
    nebenbei(dt);
    klangTakt();
  }

  // Stockt das Bild während der Runde, fällt zuerst die Spiegelung weg, und
  // die Bühne senkt die Auflösung (game-shell.js, bildpunkte: bis auf einen
  // Bildpunkt je CSS-Pixel). Reicht auch das nicht – ein Rechner ohne
  // Grafikkarte –, malt das Spiel in zwei Schritten noch gröber.
  let zaeh = 0;
  function gueteTakt(sekunden) {
    if (!bild || bild.zweid || view.fest || (state.phase !== "spiel" && state.phase !== "zuschauen") || sekunden > 0.7) return;
    const s = Math.min(sekunden, 0.15);
    if (bild.spiegel) {
      zaeh = Math.max(0, zaeh + (s > 0.0215 ? s : -s * 0.7));
      if (zaeh > 0.7) { bild.spiegel = false; zaeh = 0; }
    } else if (view.grob > 0.5 && view.dpr <= 1.01) {
      zaeh = Math.max(0, zaeh + (s > 0.034 ? s : -s * 0.7));
      if (zaeh > 1.2) { view.grob *= 0.7; zaeh = 0; }
    }
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    gueteTakt((now - last) / 1000);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  // Die Geister: blasse Pferde dort, wo die anderen gerade sind.
  const geistListe = [];
  const geistDreh = new Map();
  function geisterSammeln() {
    geistListe.length = 0;
    if (!gegner || state.phase === "bereit") return geistListe;
    for (const o of window.LernappGeist?.orte?.(gegner) || []) {
      const c = o.a / 100, r = o.b / 100;
      const da = Math.abs(c - Math.round(c)), db = Math.abs(r - Math.round(r));
      // Der kurze Schenkel des Sprungs sagt, wie weit er ist.
      const m = Math.abs(db - Math.min(2 * da, 1 - 2 * da)) < Math.abs(da - Math.min(2 * db, 1 - 2 * db)) ? da : db;
      const id = o.id || o.name || "";
      if (Math.hypot(o.da || 0, o.db || 0) > 12) geistDreh.set(id, Math.atan2(o.da, o.db));
      const f = lin(/^#[0-9a-f]{6}$/i.test(o.farbe || "") ? o.farbe : "#d9c7ff");
      geistListe.push({ x: c - 3, y: 4 * m * (1 - m), z: r, sprung: Math.min(1, m * 2), dreh: geistDreh.get(id) ?? 0.5, ton: [f[0], f[1], f[2], 0.42 * (o.blass ?? 1)], o });
    }
    return geistListe;
  }
  const haltungRoss = new Float32Array(HN);
  function geistHaltung(o) { haltungWeg("steh", "flug", o.sprung); }
  function geistWeg() { haltung.set(haltungRoss); knochenRechnen(); }
  function namenMalen() {
    if (!geistListe.length) { if (hud && !hud.hidden) hud.hidden = true; return; }
    if (!hud) {
      hud = document.createElement("canvas");
      hud.className = "rsp-hud";
      hud.setAttribute("aria-hidden", "true");
      hudG = hud.getContext("2d");
    }
    if (!hud.isConnected) feld.append(hud);
    hud.hidden = false;
    const d = Math.min(2, view.dpr), w = Math.round(view.cssW * d), h = Math.round(view.cssH * d);
    if (hud.width !== w || hud.height !== h) { hud.width = w; hud.height = h; }
    hudG.setTransform(d, 0, 0, d, 0, 0);
    hudG.clearRect(0, 0, view.cssW, view.cssH);
    window.LernappGeist.namen(hudG, geistListe.map((q) => {
      P(q.x, q.y + 1.35, q.z);
      const v = Math.round(q.z - state.S.r);
      return { ...q.o, sx: pkt.x, sy: pkt.y, weit: v ? `${v > 0 ? "+" : ""}${v}` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
  }

  function zeichnen() {
    if (!bild?.ok || !state.S || !view.pw) return;
    felderStellen();
    teileSammeln(state.dt);
    haltungRoss.set(haltung);
    knochenRechnen();
    const t = state.zeit, z0 = Math.floor(kam.z);
    state.welle.fill(0);
    for (let i = state.wellen.length - 1; i >= 0; i -= 1) {
      const w = state.wellen[i], s = t - w.t0;
      if (s > w.dauer) { state.wellen.splice(i, 1); continue; }
    }
    state.wellen.forEach((w, i) => {
      const s = t - w.t0;
      state.welle[i * 4] = w.x; state.welle[i * 4 + 1] = w.z - z0; state.welle[i * 4 + 2] = 0.3 + s * w.v; state.welle[i * 4 + 3] = w.st * (1 - s / w.dauer) ** 1.5;
      for (let j = 0; j < 3; j += 1) state.wellenfarbe[i * 3 + j] = w.farbe[j];
    });
    state.tritte.forEach((q, i) => {
      const s = t - q.t0;
      state.tritt[i * 4] = q.x; state.tritt[i * 4 + 1] = q.z - z0;
      state.tritt[i * 4 + 2] = s > 0 && s < 0.7 ? q.m * Math.exp(-s * 7) * Math.cos(s * 19) * Math.min(1, s * 40) : 0;
    });
    // Er steht auf der Platte: Gibt sie nach, sinkt er mit.
    const q = state.tritte[0].t0 > state.tritte[1].t0 ? 0 : 1;
    if (!state.S.zug && !state.endet && state.tritt[q * 4] === state.S.c - 3 && state.tritte[q].z === state.S.r) ross.y = -state.tritt[q * 4 + 2];
    bild.zeichnen(geisterSammeln());
    namenMalen();
  }

  // ---------------------------------------------------------------------------
  // Die Leinwand: einmal gebaut, von Runde zu Runde dieselbe
  // ---------------------------------------------------------------------------
  let zweidNur = false;
  function leinwandBauen() {
    canvas?.remove();
    canvas = document.createElement("canvas");
    canvas.className = "rsp-canvas";
    canvas.setAttribute("aria-hidden", "true");
    bild = null;
    if (!zweidNur) {
      try {
        const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: true, powerPreference: "high-performance" });
        if (gl) bild = bildGl(gl);
      } catch (fehler) {
        console.warn(fehler);
        // Die Leinwand gehört jetzt WebGL – fürs einfachere Bild eine neue.
        zweidNur = true;
        leinwandBauen();
        return;
      }
    }
    if (!bild) { bild = bildZweid(canvas.getContext("2d")); return; }
    const c = canvas;
    let warten = null;
    c.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      if (canvas !== c) return;
      bild = null;
      // Kommt die Grafikkarte nicht wieder, geht es in 2D weiter.
      warten = window.setTimeout(() => { if (canvas === c) { zweidNur = true; neueLeinwand(); } }, 2500);
    });
    c.addEventListener("webglcontextrestored", () => {
      window.clearTimeout(warten);
      if (canvas !== c) return;
      try { bild = bildGl(c.getContext("webgl2")); } catch (fehler) { console.warn(fehler); zweidNur = true; neueLeinwand(); }
    });
  }
  function neueLeinwand() {
    leinwandBauen();
    feld?.prepend(canvas);
    view.cssW = 0;
    messen();
  }

  function buildPlatz() {
    const platz = shell.el("div", "rsp-platz");
    feld = shell.el("div", "rsp-feld");
    if (!canvas) leinwandBauen();
    feld.append(canvas);
    ansageEl = shell.el("p", "rsp-ansage", "");
    ansageEl.setAttribute("aria-live", "polite");
    feld.append(ansageEl);
    plus.length = 0;
    for (let i = 0; i < 5; i += 1) { const e = shell.el("span", "rsp-plus", ""); e.setAttribute("aria-hidden", "true"); plus.push(e); feld.append(e); }
    platz.append(feld);
    return platz;
  }

  // Mehr Bildpunkte malt es nie: Auf einem grossen Bildschirm genügt das.
  const PIXEL_MAX = 3.2e6;
  function messen() {
    if (!canvas || !feld || !bild) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = view.fest || Math.min(shellApi.bildpunkte(cssW, cssH, 2), Math.sqrt(PIXEL_MAX / (cssW * cssH))) * view.grob;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.05;
    kameraLage();
    bild.messen();
    if (ansageEl) ansageEl.style.top = `${Math.round(frei + 10)}px`;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seinem eigenen Brett: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dasselbe Brett, und er
  // springt Schritt für Schritt neu – mit genau den Tipps von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const u = S.tick % K.EIN;
      // Die Probe am Ende der drei Schritte sagt, was in ihnen getippt wurde.
      if (u === 0) state.probe.c = Math.round(lauf.ort(S.ms + PROBE)?.c) || 0;
      const c = (state.probe.c & (ENDE - 1)) - 1;
      if (c >= 0 && c % K.EIN === u) kern.eingabe(S, Math.floor(c / K.EIN));
      einSchritt(S);
      // Damals war hier Schluss.
      if (!S.aus && u === K.EIN - 1 && state.probe.c & ENDE) {
        S.aus = true;
        S.ereignis.length = 0;
        endeZeigen(S, { grund: "zeit", taeter: null });
        break;
      }
      n += 1;
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    probeStellen(0);
    gegner?.los();
    gegner?.takt(0, state.probe);
    kulisseAn();
    ton("los", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      S, phase: "bereit", punkte: 0, grund: "", nachzug: false, endet: 0, dauer: 0, zeit: 0, rest: 0, halt: 0, tipp: 0, taste: 0,
      landung: -9, linie: null, blitz: 0, blitzNr: -1, stoss: 0, dt: 0, torBis: -1,
    });
    state.probe = { a: 300, b: 0, c: 0 };
    state.wartend.length = 0;
    state.truemmer.length = 0;
    state.wellen.length = 0;
    state.tore.length = 0;
    state.tritte.forEach((q) => { q.t0 = -9; });
    state.angesagt = new Set();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zersprungen = false;
    ansageBis = 0;
    for (const f of funken) f.an = false;
    geistDreh.clear();
    // Das Brett baut sich auf: beim ersten Mal mit Musse, dann im Nu.
    const erst = state.ersterLauf && !ruhig();
    state.aufDauer = erst ? 1.25 : 0.5;
    bruchZeit.fill(-99);
    for (let r = -6; r <= 15; r += 1) aufZeit[r & 63] = ruhig() ? -9 : Math.max(0, Math.abs(r - 1) - 1) * (erst ? 0.1 : 0.022);
    state.aufBis = 15;
    state.bereitAb = ruhig() ? -9 : erst ? 0.9 : 0.25;
    // Steht das Brett, steigt er einmal auf die Hinterbeine.
    state.steigt = ruhig() ? -9 : erst ? 1.7 : 0.55;
    state.ersterLauf = false;
    ross.dreh = ross.ziel = 0.62;
    kam.z = 0;
    kam.sx = 0;
    kern.auftritte(S);
    S.ereignis.length = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt rsp-prompt", state.beruehrung
      ? "Tipp auf ein leuchtendes Feld: Du springst wie der Springer im Schach. Lande nie auf Rot – und schlag, was du kannst."
      : "Klick auf ein leuchtendes Feld (oder zwei Pfeile, zuerst die lange Richtung): Du springst wie der Springer im Schach. Lande nie auf Rot – und schlag, was du kannst.");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    messen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }
  let promptEl = null;

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const WER = { b: "einem Bauern", s: "einem Springer", l: "einem Läufer", t: "einem Turm", d: "einer Dame", k: "dem König" };
  function grundText() {
    const T = state.S.taeter;
    if (state.grund === "kante") return "Das Brett brach unter dir weg";
    if (!T) return "";
    if (state.grund === "gedeckt") return `Die Figur war gedeckt – geschlagen von ${WER[T.art]}`;
    return state.nachzug ? `Die Linie ging auf – geschlagen von ${WER[T.art]}` : `Auf ein bedrohtes Feld gesprungen – geschlagen von ${WER[T.art]}`;
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const koenige = S.geschlagen.k;
    const figuren = Object.entries(S.geschlagen).reduce((s, [art, n]) => s + (art === "k" ? 0 : n), 0);
    const wert = S.beute - koenige * K.KOENIG;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      // Wie die Zahl zustande kam – nur wenn etwas geschlagen wurde.
      rechnung: S.beute > 0 ? [
        { was: `${S.hoch} ${S.hoch === 1 ? "Reihe" : "Reihen"}`, punkte: S.hoch },
        figuren ? { was: `${figuren} ${figuren === 1 ? "Figur" : "Figuren"} geschlagen`, punkte: wert } : null,
        koenige ? { was: `${koenige} ${koenige === 1 ? "König" : "Könige"}`, mal: `× ${K.KOENIG}`, punkte: koenige * K.KOENIG } : null,
      ].filter(Boolean) : null,
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Rösselsprung",
    area: "geschwindigkeit",
    accent: "#2FD9C6",
    accentDark: "#0f6f69",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "knightRun", fassung: "r1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "knightRun", host, art: "tempo", fassung: "r1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (state.phase !== "spiel" || !canvas) return;
    const r = canvas.getBoundingClientRect();
    state.taste = 0;
    tippe(feldBei(event.clientX - r.left, event.clientY - r.top));
  });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const PFEIL = { ArrowUp: 1, w: 1, W: 1, ArrowRight: 2, d: 2, D: 2, ArrowDown: 3, s: 3, S: 3, ArrowLeft: 4, a: 4, A: 4 };
  document.addEventListener("keydown", (event) => {
    const n = PFEIL[event.key];
    const los = event.key === " " || event.key === "Enter";
    if (!n && !los) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (n && state.phase === "spiel") pfeil(n);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Brett als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    while (W.gebaut <= n) kern.weltBis(W, W.ab[W.gebaut - 1].r1);
    return W.ab.slice(0, n + 1).map((A) => {
      const Z = [];
      for (let r = A.r0; r < A.r1; r += 1) Z.push([...W.reihen.get(r).feld].join(""));
      return `${A.i} ${A.art} ${Z.join("/")} ${W.figuren.filter((f) => f.s === A.i).map((f) => `${f.art}${f.c0},${f.r0}${f.zieht ? `>${f.c1},${f.r1}/${f.T}+${f.off}` : ""}`).join(" ")}`;
    }).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRoesselsprung = {
    K, kern, state, view, kam, takt, zeichnen, losGehts, kursText, pilot, tippe,
    // Wo die Mitte eines Felds im Bild steht (CSS-Pixel der Leinwand).
    ort: (c, r, y = 0) => { P(c - 3, y, r); return { x: pkt.x, y: pkt.y, s: pkt.s }; },
    // Die Auflösung festhalten (Aufnahmen), 0 gibt sie wieder frei.
    guete(dpr) { view.fest = dpr || 0; view.cssW = 0; messen(); },
    // Das einfachere Bild ohne WebGL (Prüfung).
    zweid() { zweidNur = true; neueLeinwand(); },
    bildArt: () => (bild ? (bild.zweid ? "2d" : "webgl2") : ""),
    spiegel(an) { if (bild) bild.spiegel = an; },
    // Der eingebaute Pilot spielt (true, oder { denk }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
