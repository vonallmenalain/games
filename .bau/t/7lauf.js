
  // ---------------------------------------------------------------------------
  // Der Stand
  // ---------------------------------------------------------------------------
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  const kids = () => window.LernappKids;
  const klang = () => window.ArcadeKlang;
  const store = cloudApi.register({ key: "lernapp.zapping", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(5) });

  let shell = null, gegner = null, zuschauer = null;
  let feld = null, canvas = null, g = null, frame = 0, last = 0, stepTimer = 0;
  const state = {
    phase: "bereit", S: null, punkte: 0, grund: "", endet: 0, zeit: 0, rest: 0, neuling: true, beruehrung: false,
    autopilot: null, autopilotArt: null,
    schau: null,                                    // vor dem Start zappt das Gerät für sich
    bildZeit: 0, seitEnde: 0, blitz: 0, stoss: 0, laune: "ruhig", launeSeit: 9, tag: 0,
    plus: null,                                     // «+13» im Bild
    letzte: { nr: 0 },
  };
  const V = { z: 0, nach: 0, vorlauf: 0 };
  // Wofür es die Punkte über zehn gibt, je Kanal.
  const FUER = {
    kamin: "MUT", turm: "GENAU", tresor: "GENAU", scheibe: "GENAU", dach: "MUT", bruecke: "GENAU", lift: "GENAU", schanze: "MUT", slalom: "ENG", goalie: "SCHNELL", quiz: "SCHNELL",
    seil: "RUHIG", holz: "SCHNELL", schirm: "MUT", roesti: "GENAU", wetter: "SCHNELL", draht: "RUHIG", blitz: "GENAU", western: "SCHNELL", fliege: "SCHNELL", knopf: "",
  };
  // Diese Kanäle haben eine Uhr am unteren Bildrand.
  const MIT_UHR = new Set(["turm", "tresor", "scheibe", "bruecke", "lift", "quiz", "holz", "wetter"]);

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  let summen = null;
  function ton(id, o = {}, pause = 45) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  function kulisseAn() { kulisseAus(); summen = klang()?.kulisse?.("zapping.summen", { laut: 0.16 }) || null; musik.an = true; musik.i = 0; musik.bis = 0; }
  function kulisseAus() { summen?.stop(); summen = null; musik.an = false; }

  // Die Musikschleife: sechzehn Achtel, Bass, Holz und Hackbrett. Mit jedem
  // Block läuft sie schneller und einen Halbton höher; im Film steht sie in
  // Moll, in der Sendepause schweigt sie.
  const musik = { an: false, i: 0, bis: 0 };
  const WEISE = [
    [60, 0, 67, 0, 64, 67, 72, 0, 65, 0, 69, 0, 67, 64, 62, 0],
    [72, 0, 71, 72, 0, 67, 64, 0, 69, 0, 67, 69, 0, 65, 62, 0],
    [60, 64, 67, 72, 0, 67, 64, 0, 62, 65, 69, 74, 0, 69, 65, 0],
  ];
  const FILMWEISE = [57, 0, 60, 57, 64, 0, 60, 0, 56, 0, 59, 56, 64, 63, 62, 59];
  const BASS = [1, 0, 0, 0, 0.75, 0, 0, 0, 0.9, 0, 0, 0.7, 0.75, 0, 0.8, 0];
  function klangTakt(dt) {
    const S = state.S;
    if (!musik.an || !S || state.endet || S.aus) return;
    if (S.phase === "pause" || S.phase === "vorspann") { musik.bis = 0; musik.i = 0; return; }
    const achtel = 60 / (118 * S.T ** 0.62) / 2;
    if (musik.bis <= 0) musik.bis = 0.001;
    musik.bis -= dt;
    // Bis zu 60 ms voraus, damit der Takt nicht am Bildtakt hängt.
    for (let n = 0; musik.bis < 0.06 && n < 4; n += 1) {
      const wann = Math.max(0, musik.bis), i = musik.i % 16, film = S.pkt.art === "film", b = S.pkt.block;
      const w = film ? FILMWEISE : WEISE[(b + Math.floor(musik.i / 32)) % WEISE.length], o = { verzoegerung: wann };
      if (BASS[i]) klang()?.ton?.("zapping.bass", { ...o, laut: 0.34, hoehe: film ? 0.8 : BASS[i] + 0.25 });
      if (i % 2) klang()?.ton?.("zapping.takt", { ...o, laut: i % 4 === 3 ? 0.17 : 0.1, hoehe: 1.1 });
      if (w[i]) klang()?.ton?.("zapping.melodie", { ...o, laut: 0.2, note: w[i] + Math.min(9, b) });
      musik.i += 1;
      musik.bis += achtel;
    }
  }

  // Was im Kern geschah, wird hier Klang und Bild.
  const PUNKT_TON = { sprung: 1, wand: 0.7, land: 0.65, los: 0.9, klick: 1.3, wurf: 1.2, wachs: 0.8, kippt: 0.7, fahrt: 0.8, hocke: 0.7, tor: 1.35, zug: 0.75, wisch: 1.2, hecht: 1, wahl: 1.1 };
  function ereignisse(S, still) {
    for (const e of S.ereignis) {
      if (e.art === "schalten" || e.art === "vorspann" || e.art === "pause") umgeschaltet(S, e.art);
      if (still) continue;
      if (e.art === "schalten") { ton("zapping.klack", { laut: 0.6 }); ton("zapping.schnee", { laut: 0.24 }); laune("wach"); } else if (e.art === "vorspann") { ton("zapping.klack", { laut: 0.6 }); ton("zapping.film", { laut: 0.5 }); laune("wach"); } else if (e.art === "pause") { ton("zapping.klack", { laut: 0.5 }); ton("zapping.pause", { laut: 0.5 }); laune("ruhig"); tagWechsel(S.pkt.block); } else if (e.art === "ev") {
        if (e.was === "glocke") ton("zapping.glocke", { laut: 0.75, note: 76 }); else if (e.was === "blitz") ton("zapping.klatsch", { laut: 0.7, hoehe: 0.5 }); else if (e.was === "klatsch") ton("zapping.klatsch", { laut: 0.7, hoehe: 0.8 }); else if (e.was === "stoer" || e.was === "boe") ton("zapping.schnee", { laut: 0.35 }); else if (PUNKT_TON[e.was]) ton("zapping.tipp", { laut: 0.5, hoehe: PUNKT_TON[e.was] });
      } else if (e.art === "stueck") { ton("zapping.tipp", { laut: 0.7, hoehe: 1.5 }); plusZeigen(`+${e.plus}`, "", 0.5); } else if (e.art === "gut") {
        ton("zapping.gut", { laut: 0.5, note: 79 + (e.bonus || 0) }); if (e.film) ton("zapping.sieg", { laut: 0.6 });
        const z = FUER[e.id];
        plusZeigen(`+${e.plus}`, e.film ? (e.sicherung ? "FILM GANZ + SICHERUNG" : "FILM GANZ") : e.bonus ? `10 + ${e.bonus} ${z}` : "", e.film ? 1.1 : 0.62);
        laune("froh"); kids()?.vibrate?.(8);
      } else if (e.art === "weg") {
        ton("zapping.weg", { laut: 0.75 }, 0); ton("zapping.fauch", { laut: 0.35 }); laune("schreck"); state.blitz = 1; if (!ruhig()) state.stoss = 1; kids()?.vibrate?.(e.sicher ? 40 : [60, 40, 90]);
      } else if (e.art === "aus") { ton("zapping.aus", { laut: 0.7 }, 0); }
    }
  }
  const laune = (l) => { state.laune = l; state.launeSeit = 0; };
  function plusZeigen(t, unten, lang) { state.plus = { t, unten, seit: 0, lang }; }

  // ---------------------------------------------------------------------------
  // Die Hand: Finger, Maus und Tasten werden zu einer Eingabe je Schritt
  // ---------------------------------------------------------------------------
  // Gezogen wird überall und immer relativ; tippen und halten geht ebenfalls
  // überall. Links und rechts ist die Seite, auf der zuletzt gedrückt wurde.
  // Alles wird in Achteln einer Einheit gerechnet: So steht es auch in der
  // Aufzeichnung (a, b), und der Lauf lässt sich genau nachrechnen.
  const hand = { finger: new Map(), oben: null, x: 0, y: 0, mx: null, tipp: false, tippLi: false, tippRe: false, puls: false, lauf: 0, taste: { an: false, li: false, re: false, ho: false, ru: false }, schub: { x: 0, y: 0 } };
  const ein = { an: false, li: false, re: false, zx: 0, zy: 0, probe: false };
  function handLeer() {
    hand.finger.clear(); hand.oben = null; hand.tipp = false; hand.tippLi = false; hand.tippRe = false; hand.puls = false; hand.lauf = 0; hand.x = 0; hand.y = 0; hand.schub.x = 0; hand.schub.y = 0;
    for (const k of Object.keys(hand.taste)) hand.taste[k] = false;
    ein.an = false; ein.li = false; ein.re = false; ein.zx = 0; ein.zy = 0; ein.probe = false;
  }
  const geste = () => (state.S?.Z ? KANAL[state.S.Z.id].geste : "");
  const seiteVon = (x) => (x < view.T.sx + view.T.sw / 2 ? "li" : "re");

  // Ein Rechenschritt der Hand. probe: Beginn einer neuen Aufzeichnungsprobe –
  // nur dann gelten neue Züge.
  function handSchritt(probe) {
    const T = hand.taste, art = geste();
    if (probe) {
      const s = (K.EIN * K.TAKT_MS) / 1000;
      // Führen mit den Pfeilen: erst sachte, gehalten schneller.
      const fuehrt = (art === "waag" && T.li !== T.re) || (art === "senk" && T.ho !== T.ru);
      hand.lauf = fuehrt ? hand.lauf + s : 0;
      const q = Math.min(1, hand.lauf / 0.2);
      if (fuehrt && art === "waag") hand.x += (T.re ? 1 : -1) * lerp(90, 170, q) * s;
      if (fuehrt && art === "senk") hand.y += (T.ru ? 1 : -1) * lerp(52, 140, q) * s;
      // Ein Tastendruck ist ein ganzer Wisch oder ein Zug der Säge.
      const sx = klemm(hand.schub.x, -11, 11), sy = klemm(hand.schub.y, -11, 11);
      hand.x += sx; hand.y += sy; hand.schub.x -= sx; hand.schub.y -= sy;
      ein.zx = Math.round(hand.x * 8) / 8; ein.zy = Math.round(hand.y * 8) / 8;
    }
    ein.probe = probe;
    const gedrueckt = hand.finger.size > 0 || T.an;
    ein.an = (gedrueckt || hand.tipp) && !hand.puls;
    const f = hand.oben;
    ein.li = T.li || hand.tippLi || Boolean(f && f.seite === "li"); ein.re = T.re || hand.tippRe || Boolean(f && f.seite === "re");
    if (ein.li && ein.re && f) { ein.li = f.seite === "li"; ein.re = !ein.li; }
    if (hand.puls) hand.puls = false; else { hand.tipp = false; hand.tippLi = false; hand.tippRe = false; }
    return ein;
  }

  // Die Aufzeichnung: je Probe (33 ms) a und b, wie weit gezogen war, und in c
  // je Schritt drei Bits – gedrückt, links, rechts. Bit 9: Hier war Schluss.
  let bits = 0;
  function probeSchreiben(S, ende) {
    gegner?.takt(state.punkte, { a: Math.round(ein.zx * 8), b: Math.round(ein.zy * 8), c: bits | (ende ? 512 : 0) });
    bits = 0;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Werte vor dem letzten Schritt: Dazwischen wird gemalt.
  const vorher = new Map();
  function merkeVor(S) {
    vorher.clear();
    const Z = S.Z; if (!Z || S.phase !== "kanal") return;
    for (const f of KANAL[Z.id].weich) vorher.set(f, Z[f]);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const i = S.tick % K.EIN;
      handSchritt(i === 0);
      if (state.autopilot) {
        const A = pilot.ein(state.autopilot, S);
        if (i === 0) { ein.zx = Math.round(A.zx * 8) / 8; ein.zy = Math.round(A.zy * 8) / 8; }
        ein.an = A.an; ein.li = A.li; ein.re = A.re;
      }
      bits |= ((ein.an ? 1 : 0) | (ein.li ? 2 : 0) | (ein.re ? 4 : 0)) << (i * 3);
      merkeVor(S);
      kern.schritt(S, ein);
      nachSchritt(S);
      if (S.aus) { const fehlt = (K.EIN - (S.tick % K.EIN)) % K.EIN; S.ms += fehlt * K.TAKT_MS; probeSchreiben(S, true); } else if (S.tick % K.EIN === 0) probeSchreiben(S, false);
    }
    if (S.aus) state.rest = 0;
  }

  function nachSchritt(S) {
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(S.punkte); }
    ereignisse(S, false);
    if (S.aus && !state.endet) {
      state.endet = 1; state.grund = S.grund; state.seitEnde = 0;
      summen?.setze?.(0); musik.an = false;
      if (state.phase === "spiel") stepTimer = window.setTimeout(finish, 620);
    }
  }

  // Zuschauen: Dieselbe Saat, dieselbe Eingabe – der Kern rechnet den Lauf neu.
  const damals = { a: 0, b: 0, c: 0 };
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      const i = S.tick % K.EIN;
      if (i === 0) {
        const bis = (S.tick + K.EIN) * K.TAKT_MS;
        if (bis > lauf.dauer + 1e-6) break;
        const o = lauf.ort(bis);
        if (o) { damals.a = Math.round(o.a); damals.b = Math.round(o.b); damals.c = Math.round(o.c) || 0; }
      }
      const q = (damals.c >> (i * 3)) & 7;
      ein.an = Boolean(q & 1); ein.li = Boolean(q & 2); ein.re = Boolean(q & 4); ein.zx = damals.a / 8; ein.zy = damals.b / 8; ein.probe = i === 0;
      merkeVor(S);
      kern.schritt(S, ein);
      nachSchritt(S);
      n += 1;
    }
    state.rest = klemm(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Vor dem Start zappt das Gerät für sich: Der Pilot spielt, ohne Ton.
  function schauTakt(dt) {
    const A = state.schau; if (!A) return;
    A.rest = Math.min(A.rest + dt * 1000, 60);
    while (A.rest >= K.TAKT_MS) {
      A.rest -= K.TAKT_MS;
      const e = pilot.ein(A.P, A.S);
      A.ein.an = e.an; A.ein.li = e.li; A.ein.re = e.re; A.ein.zx = e.zx; A.ein.zy = e.zy; A.ein.probe = true;
      merkeVor(A.S);
      kern.schritt(A.S, A.ein);
      ereignisse(A.S, true);
      if (A.S.aus || A.S.phase === "pause") { schauNeu(); break; }
    }
  }
  function schauNeu() {
    const S = kern.neuerLauf(Math.floor(Math.random() * 4294967296));
    state.schau = { S, P: pilot.pilotNeu({}), ein: { an: false, li: false, re: false, zx: 0, zy: 0, probe: true }, rest: 0 };
    buehne.fuer = null; umgeschaltet(S, "schalten");
  }

  function takt(dt) {
    state.zeit += dt; state.bildZeit += dt; state.launeSeit += dt;
    state.blitz = Math.max(0, state.blitz - dt * 1.9); state.stoss = Math.max(0, state.stoss - dt * 3.2);
    if (state.plus) { state.plus.seit += dt; if (state.plus.seit > state.plus.lang + 0.15) state.plus = null; }
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist das Gerät aus, läuft die Uhr der Aufzeichnung weiter: So sieht man
    // das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, { a: Math.round(ein.zx * 8), b: Math.round(ein.zy * 8), c: 512 }); } else if (state.phase === "bereit") schauTakt(dt);
    if (state.endet) state.seitEnde += dt;
    klangTakt(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = klemm((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }
  const stopLoop = () => { window.cancelAnimationFrame(frame); frame = 0; };
  const clearStep = () => { window.clearTimeout(stepTimer); stepTimer = 0; };

  // ---------------------------------------------------------------------------
  // Flächen
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "zap-platz");
    feld = shell.el("div", "zap-feld");
    const neu = (name, klasse) => { const k = document.createElement("canvas"); k.className = klasse; k.setAttribute("aria-hidden", "true"); ebene[name] = k; feld.append(k); return k; };
    neu("himmelA", "zap-ebene"); neu("himmelB", "zap-ebene zap-blende"); neu("grund", "zap-ebene");
    ebene.nacht = shell.el("div", "zap-nacht"); feld.append(ebene.nacht);
    neu("licht", "zap-ebene"); ebene.licht.width = 60; ebene.licht.height = 60;
    canvas = neu("bild", "zap-ebene zap-canvas"); neu("glas", "zap-ebene"); neu("pult", "zap-ebene"); neu("kater", "zap-ebene");
    g = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }
  const setzen = (k, x, y, w, h) => { k.style.left = `${x}px`; k.style.top = `${y}px`; k.style.width = `${w}px`; k.style.height = `${h}px`; };

  // Höchstens so viele Bildpunkte je Bildeinheit: Mehr sieht man einer Röhre
  // nicht an, und das iPhone dankt es.
  const U_MAX = 9.6;
  function messen() {
    if (!feld) return;
    const w = Math.max(120, feld.clientWidth), h = Math.max(120, feld.clientHeight);
    const frei = Math.min(h * 0.3, shell?.frei?.(feld) || 0);
    if (w !== view.cssW || h !== view.cssH || Math.abs(frei - view.frei) > 1) {
      view.cssW = w; view.cssH = h; view.frei = frei; view.dpr = Math.min(2, shellApi.bildpunkte(w, h, 2)); view.u = 0;
      const T = aufteilen(w, h, frei); view.T = T; view.hoch = T.hoch;
      setzen(ebene.grund, 0, 0, w, h); setzen(ebene.licht, 0, 0, w, h); setzen(canvas, T.sx, T.sy, T.sw, T.sh); setzen(ebene.glas, T.sx, T.sy, T.sw, T.sh); setzen(ebene.pult, T.px, T.py, T.pw, T.ph); setzen(ebene.kater, T.kx, T.ky, T.kw, T.kh);
      for (const n of ["himmelA", "himmelB"]) { setzen(ebene[n], T.fx, T.fy, T.fw, T.fh); ebene[n].width = Math.round(T.fw * view.dpr); ebene[n].height = Math.round(T.fh * view.dpr); }
      ebene.pult.width = Math.round(T.pw * view.dpr); ebene.pult.height = Math.round(T.ph * view.dpr); ebene.kater.width = Math.round(T.kw * view.dpr); ebene.kater.height = Math.round(T.kh * view.dpr);
      { const r = `${T.sw * 0.075}px`; canvas.style.borderRadius = r; ebene.glas.style.borderRadius = r; }
      stubeMalen(T); glasMalen(T); himmelMalen(ebene.himmelA, state.tag); himmelMalen(ebene.himmelB, state.tag); pult.neu = true; lichtJetzt = "";
      promptSetzen();
    }
    const u = Math.min(U_MAX, (shellApi.bildpunkte(w, h, 2.5) * view.T.sw) / B);
    if (Math.abs(u - (view.u || 0)) > 0.05) {
      view.u = u; bau.u = u; bau.b = Math.round(B * u); bau.h = Math.round(H * u);
      canvas.width = bau.b; canvas.height = bau.h;
      for (const k of buehne.grund) { k.width = bau.b; k.height = bau.h; }
      buehne.letztes.width = bau.b; buehne.letztes.height = bau.h; buehne.fuer = null; lager.clear();
    }
  }

  // Tageszeit: In jeder Sendepause wird es draussen später.
  let himmelOben = false;
  function tagWechsel(n) {
    if (state.tag === n) return;
    state.tag = n; himmelOben = !himmelOben;
    himmelMalen(himmelOben ? ebene.himmelB : ebene.himmelA, n);
    ebene.himmelB.style.opacity = himmelOben ? "1" : "0";
    nachtSetzen(n);
  }
  const NACHT = [0.06, 0.2, 0.36, 0.5, 0.42, 0.52, 0.24];
  function nachtSetzen(n) { ebene.nacht.style.opacity = String(NACHT[n % NACHT.length]); }

  // ---------------------------------------------------------------------------
  // Das Bild der Röhre
  // ---------------------------------------------------------------------------
  // buehne: der gemalte Grund des laufenden Kanals und das letzte Bild des
  // vorigen (es fällt beim Umschalten zu einem Strich zusammen).
  const buehne = { grund: [flaeche(4, 4)], letztes: flaeche(4, 4), fuer: null, nr: -1, stand: 0 };
  function umgeschaltet(S, art) {
    state.bildZeit = 0; buehne.fuer = null; buehne.art = art;
    const c = buehne.letztes.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(canvas, 0, 0);
  }
  // Der nächste Kanal entsteht, solange das alte Bild zusammenfällt und das
  // Schneegestöber läuft: in jedem Bild ein Häppchen – erst der Grund, dann
  // die Figuren, dann einmal alles antippen, damit der Browser es wirklich
  // rastert. So ruckt nichts, wenn das neue Bild erscheint.
  function vorarbeiten(S) {
    if (buehne.fuer !== S || buehne.nr !== S.nr) { buehne.fuer = S; buehne.nr = S.nr; buehne.stand = 0; }
    const k = buehne.grund[0], p = S.pkt, n = buehne.stand;
    if (n < 0) return;
    buehne.stand += 1;
    if (n === 0) {
      const c = k.getContext("2d");
      c.setTransform(bau.u, 0, 0, bau.u, 0, 0); c.globalAlpha = 1;
      if (p.art === "pause") { testbildMalen(c, p.block, "SENDEPAUSE"); return; }
      aufraeumen(S.Z.id, "");
      BILD[S.Z.id].hg(c, S.Z, malWuerfel(1));
    } else if (n === 1) { g.drawImage(k, 0, 0, 1, 1, 0, 0, 1, 1); if (p.art !== "pause") wortBild(KANAL[S.Z.id].wort); } else if (n === 2) { if (p.art !== "pause") BILD[S.Z.id].vorher?.(S.Z); } else {
      const L = [...lager.values()], von = (n - 3) * 3;
      if (von >= L.length) { buehne.stand = -1; return; }
      for (const q of L.slice(von, von + 3)) g.drawImage(q, 0, 0, 1, 1, 0, 0, 1, 1);
    }
  }
  function grundHolen(S) {
    if (buehne.fuer !== S || buehne.nr !== S.nr) { buehne.fuer = S; buehne.nr = S.nr; buehne.stand = 0; }
    while (buehne.stand >= 0 && buehne.stand < 3) vorarbeiten(S);
  }

  const einheiten = (c) => c.setTransform(bau.u, 0, 0, bau.u, 0, 0);

  // Die Szene eines Kanals, zwischen zwei Rechenschritten gemittelt.
  function szene(c, S, rest) {
    const Z = S.Z, art = KANAL[Z.id], bild = BILD[Z.id];
    einheiten(c);
    if (!bild.eigen) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(buehne.grund[0], 0, 0); einheiten(c); }
    V.z = state.bildZeit; V.nach = S.phase === "nach" ? S.pt + rest / 1000 : 0;
    V.vorlauf = S.phase === "vor" || S.phase === "vorspann" ? Math.max(0.001, klemm(S.pt / S.pd, 0, 1)) : 0;
    const a = S.phase === "kanal" && vorher.size ? klemm(rest / K.TAKT_MS, 0, 1) : 1;
    if (a < 1) {
      for (const f of art.weich) { const v = vorher.get(f), j = Z[f]; echt[f] = j; if (typeof v === "number" && typeof j === "number" && Math.abs(j - v) < 40) Z[f] = v + (j - v) * a; }
      bild.mal(c, Z, V);
      for (const f of art.weich) Z[f] = echt[f];
    } else bild.mal(c, Z, V);
    einheiten(c); c.globalAlpha = 1;
  }
  const echt = {};

  function bildMalen() {
    const A = state.phase === "bereit" ? state.schau : null, S = A ? A.S : state.S, rest = A ? A.rest : state.rest;
    if (!S || !bau.b) return;
    const c = g; c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0);
    // --- Gerät aus -------------------------------------------------------------------
    if (state.endet) {
      const t = state.seitEnde; c.fillStyle = "#040308"; c.fillRect(0, 0, bau.b, bau.h);
      if (t < 0.13) { const k = 1 - t / 0.13; c.drawImage(buehne.letztes, 0, bau.h * (0.5 - k * 0.5), bau.b, Math.max(2, bau.h * k)); c.globalAlpha = 1 - k; c.fillStyle = "#fff"; c.fillRect(0, bau.h * (0.5 - k * 0.5), bau.b, Math.max(3, bau.h * k)); } else if (t < 0.5) { const k = 1 - (t - 0.13) / 0.37, w = bau.b * k ** 3; einheiten(c); schein(c, "210,230,255", 50, 45, 6 + 16 * k, k); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#fff"; c.fillRect((bau.b - w) / 2, bau.h / 2 - 1.5 * bau.u * 0.3, w, bau.u * 0.9); }
      c.globalAlpha = 1; return;
    }
    const vor = S.phase === "vor" || S.phase === "vorspann" || S.phase === "pause", t = S.pt + rest / 1000;
    const strich = 0.085, schnee = strich + Math.min(0.17, S.pd * 0.3);
    if (vor && t < schnee) {
      vorarbeiten(S);
      if (t < strich) {
        const k = 1 - t / strich; c.fillStyle = "#050409"; c.fillRect(0, 0, bau.b, bau.h);
        const hh = Math.max(bau.u * 0.8, bau.h * k * k); c.drawImage(buehne.letztes, 0, (bau.h - hh) / 2, bau.b, hh); c.globalAlpha = 0.25 + 0.75 * (1 - k); c.fillStyle = "#eef6ff"; c.fillRect(0, (bau.h - hh) / 2, bau.b, hh); c.globalAlpha = 1;
      } else rauschen(c, bau.b, bau.h);
      einheiten(c); schaltAnzeige(c, S, t); return;
    }
    grundHolen(S);
    if (S.phase === "pause") pausenBild(c, S, t); else {
      if (S.phase === "vorspann" && t < S.pd * 0.72) vorspannBild(c, S, t); else szene(c, S, rest);
      if (S.pkt.art === "film") filmRand(c);
    }
    // Das Bild fängt sich: noch etwas Schnee und ein Ruck
    if (vor && t < schnee + 0.16) { const k = 1 - (t - schnee) / 0.16; c.setTransform(1, 0, 0, 1, 0, 0); rauschen(c, bau.b, bau.h, k * 0.75); if (!ruhig() && k > 0.4) { const v = Math.round(bau.h * 0.22 * (k - 0.4)); c.drawImage(canvas, 0, v, bau.b, bau.h - v, 0, 0, bau.b, bau.h - v); } }
    if (S.phase === "nach" && S.Z.aus < 0) stoerung(c, S, t);
    einheiten(c); anzeige(c, S, t); zeichneGeister(c);
  }

  // Eine Sicherung ist durch: Das Bild reisst in Streifen und flackert.
  function stoerung(c, S, t) {
    const k = klemm(1 - t / 0.42, 0, 1); if (k <= 0) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!ruhig()) for (let i = 0; i < 6; i += 1) { const y = Math.floor(((i * 0.173 + Math.floor(t * 30) * 0.37) % 1) * bau.h), h = Math.round(bau.h * 0.07), dx = Math.round(Math.sin(i * 7 + Math.floor(t * 30) * 3) * bau.b * 0.14 * k); c.drawImage(canvas, 0, y, bau.b, Math.min(h, bau.h - y), dx, y, bau.b, Math.min(h, bau.h - y)); }
    if (t < 0.05) { c.fillStyle = "rgba(255,255,255,.85)"; c.fillRect(0, 0, bau.b, bau.h); } else { c.globalAlpha = 0.34 * k; c.fillStyle = "#ff2a2a"; c.fillRect(0, 0, bau.b, bau.h); c.globalAlpha = 1; if (k > 0.3 && Math.floor(t * 26) % 3 === 0) rauschen(c, bau.b, bau.h, 0.55); }
    if (S.sicher <= 0 && t > 0.12) { c.globalAlpha = klemm((t - 0.12) * 1.8, 0, 0.72); c.fillStyle = "#040308"; c.fillRect(0, 0, bau.b, bau.h); c.globalAlpha = 1; }
  }

  function filmRand(c) {
    re(c, 0, 0, B, 5.6, "#050407"); re(c, 0, 84.4, B, 5.6, "#050407");
    const x = (Math.floor(state.bildZeit * 13) * 41.7) % 100; re(c, x, 5.6, 0.2, 78.8, "rgba(255,255,255,.3)");
    kr(c, (x * 3.3) % 100, (x * 7.1) % 88, 0.5, "rgba(255,255,255,.4)");
  }

  // Der Vorspann: der Zähler, der im Kreis läuft, dann der Titel.
  function vorspannBild(c, S, t) {
    einheiten(c); const k = t / (S.pd * 0.72), F = S.Z.film;
    re(c, 0, 0, B, H, "#cfc4a4"); c.beginPath(); c.moveTo(50, 45); c.arc(50, 45, 80, -Math.PI / 2, -Math.PI / 2 + TAU * ((k * 1.6) % 1)); c.closePath(); c.fillStyle = "#a99e80"; c.fill();
    re(c, 0, 44.6, B, 0.8, "#1c1712"); re(c, 49.6, 0, 0.8, H, "#1c1712"); for (const r of [33, 29]) { kr(c, 50, 45, r); st(c, "#1c1712", 0.8); }
    kr(c, 50, 45, 28.6, "rgba(207,196,164,.9)"); text(c, "SPIELFILM", 50, 29, 4.4, "#1c1712", NORMAL, "center", 800);
    c.save(); c.translate(50, 43.6); const q = 0.9 + 0.1 * federn(k * 4); c.scale(q, q); const w = F.titel.split(" "); w.forEach((o, i) => text(c, o.toUpperCase(), 0, (i - (w.length - 1) / 2) * 10, o.length > 9 ? 7.4 : 9, "#1c1712", SERIF, "center", 700)); c.restore();
    text(c, `${F.n} ${F.id === "slalom" ? "Tore" : "Sprünge"} am Stück`, 50, 61, 4.2, "#1c1712", NORMAL, "center", 700);
  }

  function pausenBild(c, S, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(buehne.grund[0], 0, 0); einheiten(c);
    const k = klemm((t - 0.3) / Math.max(0.1, S.pd - 0.45), 0, 1);
    for (let i = 0; i < 12; i += 1) re(c, 24 + i * 4.4, 55.6, 3.6, 3.6, i < k * 12.4 ? "#ffe14a" : "rgba(255,255,255,.2)");
    if (Math.floor(t * 7) % 2) { for (let i = 0; i < 3; i += 1) vl(c, [71.4 + i * 3.7, 46.8, 74.9 + i * 3.7, 50.3, 71.4 + i * 3.7, 53.8], "#ffe14a"); }
  }

  // Kanalnummer im Schnee, dazu schon das nächste Wort.
  function schaltAnzeige(c, S, t) {
    if (S.pkt.art === "kanal") { c.globalAlpha = 0.92; rd(c, 77, 8, 17, 12, 2, "rgba(4,10,6,.75)"); text(c, String(S.pkt.k + 1).padStart(2, "0"), 85.5, 14.4, 9.6, "#5dff7a", TIPP, "center", 700); c.globalAlpha = 1; wortMalen(c, S, t - 0.05, false); }
  }

  // Wer mitspielt (Live-Runde, Geister): je Person ein Lämpchen am unteren
  // Bildrand – es leuchtet auf, wenn sie drückt, und erlischt mit ihrem Gerät.
  function zeichneGeister(c) {
    if (!gegner || state.phase !== "spiel") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    let n = 0;
    orte.forEach((o) => {
      if (o.ziel) return;
      const q = Math.round(o.c) || 0, aus = Boolean(q & 512), x = 11 + n * 4.2; n += 1;
      if (n > 18) return;
      kr(c, x, 82, 1.7, "rgba(8,6,20,.7)"); c.globalAlpha = aus ? 0.35 : (o.blass ?? 1); kr(c, x, 82, q & 73 ? 1.6 : 1.1, aus ? "#8a8a92" : o.farbe || "#d9c7ff"); c.globalAlpha = 1;
    });
  }

  // Das Wort: erst gross in der Mitte mit dem Zeichen der Geste, dann klein
  // oben links.
  function wortMalen(c, S, t, laeuft) {
    const Z = S.Z; if (!Z) return;
    const eigen = BILD[Z.id].wort?.(Z), w = eigen && laeuft ? eigen : KANAL[Z.id].wort, k = wortBild(w), art = KANAL[Z.id].geste;
    // Kurz vor dem Beginn fliegt es weg: Dann ist das Bild frei.
    const bis = laeuft ? t : S.phase === "vor" ? S.pt - S.pd : -9;
    const weg = weich((bis + (Z.st === 1 ? 0.08 : 0.15)) / 0.22), auf = laeuft ? 1 : federn(t / 0.16);
    if (auf <= 0.02) return;
    const neu = eigen && laeuft ? 1 + 0.5 * klemm(1 - (Z.t - (Z.ts || 0)) / 0.2, 0, 1) : 1;
    const wb = wortBreite(w) * 0.42, g0 = lerp(1, 0.42, weg) * auf, x = lerp(50, 9 + wb / 2, weg), y = lerp(37, 9.4, weg);
    c.save(); c.translate(x, y); c.scale(g0 * neu, g0 * neu * (S.phase === "vor" && t < 0.12 ? 1.25 : 1)); c.drawImage(k, -46, -11, 92, 22); c.restore();
    // Das Zeichen
    const zx = lerp(50, 19 + wb, weg), zy = lerp(59, 9.6, weg), zg = lerp(1.35, 0.5, weg) * auf;
    c.save(); c.translate(zx, zy); c.scale(zg, zg); ZEICHEN[art](c, (state.bildZeit * 1.25) % 1); c.restore();
  }

  const klein = (t, f = "#fff") => vorrat(`alle:klein${f}${t}`, 96, 8, (c) => { let gr = 4.7; c.font = `800 ${gr}px ${NORMAL}`; const b = c.measureText(t).width; if (b > 90) gr *= 90 / b; const w = Math.min(94, c.measureText(t).width * (gr / 4.7) + 5); rd(c, 48 - w / 2, 0.4, w, 7.2, 1.6, "rgba(8,6,20,.82)"); text(c, t, 48, 4.1, gr, f, NORMAL, "center", 800); });

  function anzeige(c, S, t) {
    const Z = S.Z;
    if (S.phase === "vor") { schaltAnzeigeKlein(c, S); wortMalen(c, S, t - 0.05, false); }
    if (S.phase === "vorspann" && t > S.pd * 0.72) wortMalen(c, S, t - S.pd * 0.72, false);
    if (S.phase === "kanal") {
      wortMalen(c, S, S.pt, true);
      // Links/rechts: zwei Tasten am Bildrand, die beim Drücken leuchten.
      const art = KANAL[Z.id].geste;
      if (art === "seiten") { const E = S.E; for (const s of [-1, 1]) { const an = s < 0 ? E.li : E.re; c.globalAlpha = an ? 1 : 0.55 * klemm(1.6 - S.pt * 0.6, 0.32, 1); pfeil2(c, 50 + s * 43.6, 80.6, s < 0 ? Math.PI : 0, an ? 1.15 : 0.95, an ? "#ffe14a" : "#fffef4"); c.globalAlpha = 1; } }
      if (Z.uhr && MIT_UHR.has(Z.id)) { const k = klemm(1 - Z.t / Z.dauer, 0, 1), n = Math.ceil(k * 16); for (let i = 0; i < 16; i += 1) re(c, 9.4 + i * 5.1, 85, 4.3, 2.4, i < n ? (n < 5 ? "#ff5a3a" : "#5dff7a") : "rgba(0,0,0,.4)"); }
      if (state.neuling && Z.st === 1 && state.phase !== "bereit" && S.pt > 0.3) leg(c, klein(KANAL[Z.id].hinweis), 2, MIT_UHR.has(Z.id) ? 75.6 : 79);
    }
    if (S.phase === "nach" && Z.aus < 0 && t > 0.08) leg(c, klein(Z.grund.toUpperCase(), "#ff8a7a"), 2, 74 + Math.max(0, 0.18 - t) * 60);
    const p = state.plus;
    if (p && state.phase !== "bereit") {
      const k = klemm(p.seit / 0.13, 0, 1), aus = klemm((p.lang + 0.15 - p.seit) / 0.15, 0, 1), y = 30 - p.seit * 7, q = lerp(1.7, 1, aus3(k)) * (p.t.length > 3 ? 1 : 0.72);
      c.globalAlpha = aus; c.save(); c.translate(50, y); c.scale(q, q); c.drawImage(plusBild(p.t), -30, -13, 60, 26); c.restore(); if (p.unten) leg(c, klein(p.unten, "#ffe14a"), 2, y + 12); c.globalAlpha = 1;
    }
  }
  const plusBild = (t) => vorrat(`alle:plus${t}`, 60, 26, (c) => { c.font = `900 21px ${FETT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 5.6; c.strokeStyle = "rgba(8,6,20,.92)"; c.strokeText(t, 30, 13.6); c.fillStyle = "#1c9b46"; c.fillText(t, 30.7, 14.2); c.fillStyle = "#8affa6"; c.fillText(t, 30, 13.4); });
  function schaltAnzeigeKlein(c, S) { if (S.pkt.art !== "kanal") return; rd(c, 77, 8, 17, 12, 2, "rgba(4,10,6,.75)"); text(c, String(S.pkt.k + 1).padStart(2, "0"), 85.5, 14.4, 9.6, "#5dff7a", TIPP, "center", 700); }

  // ---------------------------------------------------------------------------
  // Alles zusammen
  // ---------------------------------------------------------------------------
  const QK = { laune: "ruhig", seit: 9, z: 0, licht: [200, 200, 220], blick: 0, weit: 0.4, dunkel: 0 };
  let katerBei = -1;
  function zeichnen() {
    const T = view.T; if (!T || !g) return;
    bildMalen();
    const S = state.phase === "bereit" ? state.schau?.S : state.S; if (!S) return;
    // Wackeln: Das Bild und das Glas bewegt der Browser, nicht die Stube.
    const wackel = state.stoss > 0.02 && !ruhig() ? `translate(${(Math.sin(state.zeit * 97) * state.stoss * 5).toFixed(1)}px,${(Math.cos(state.zeit * 83) * state.stoss * 3).toFixed(1)}px)` : "";
    if (feld.dataset.w !== wackel) { feld.dataset.w = wackel; feld.style.transform = wackel; }
    const vorne = S.phase === "vor" && S.pt < 0.2, f = state.endet ? LICHT_AUS : S.phase === "nach" && S.Z.aus < 0 && S.pt < 0.3 ? LICHT_ROT : vorne || S.phase === "pause" ? LICHT_WEISS : S.Z ? BILD[S.Z.id].licht : LICHT_WEISS;
    lichtMalen(T, f, state.endet ? 0.12 : 1);
    pultLichter(T, state.endet ? 0 : S.pkt.k + (S.pkt.art === "pause" ? 0 : 1), state.phase === "bereit" ? 3 : S.sicher, state.blitz);
    // Der Kater, jedes zweite Bild
    if (state.zeit - katerBei > 0.026 || state.launeSeit < 0.4) {
      katerBei = state.zeit;
      const k = ebene.kater, c = k.getContext("2d"), q = k.width / 175; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, k.width, k.height); c.setTransform(q, 0, 0, q, 0, 0);
      QK.laune = state.launeSeit < 0.95 || state.laune === "wach" ? state.laune : "ruhig"; if (state.laune === "wach" && state.launeSeit > 1.6) QK.laune = "ruhig"; if (state.endet) { QK.laune = "ruhig"; QK.seit = 9; }
      QK.seit = state.launeSeit; QK.z = state.zeit; QK.licht = f; QK.blick = Math.sin(state.zeit * 1.3) * 0.8; QK.weit = state.endet ? 1 : 0.4; QK.dunkel = state.endet ? klemm(state.seitEnde * 2, 0, 0.72) : NACHT[state.tag % NACHT.length] * 0.45;
      katerMalen(c, QK);
    }
  }
  const LICHT_AUS = [30, 30, 50], LICHT_ROT = [255, 50, 30], LICHT_WEISS = [205, 215, 235];

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel"; state.schau = null; state.rest = 0; bits = 0; state.plus = null;
    vorher.clear(); umgeschaltet(state.S, "schalten"); handLeer();
    shell.setPhase("play");
    gegner?.los();
    kulisseAn(); laune("wach");
    ton("zapping.klack", { laut: 0.7 }, 0); ton("zapping.schnee", { laut: 0.3 }, 0);
    kids()?.vibrate?.(8);
  }

  function neueRunde() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    Object.assign(state, { phase: "bereit", punkte: 0, grund: "", endet: 0, seitEnde: 0, zeit: 0, bildZeit: 0, rest: 0, blitz: 0, stoss: 0, plus: null, tag: 0 });
    laune("ruhig"); state.launeSeit = 9; bits = 0; vorher.clear(); himmelOben = false; handLeer();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilotArt) state.autopilot = pilot.pilotNeu(state.autopilotArt);
    shell.setCount(0);
    gegner?.runde();
    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt zap-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.cssH = 0; pult.neu = true; lichtJetzt = ""; katerBei = -1;
    messen(); nachtSetzen(0); promptSetzen();
    schauNeu();
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Tipp: hochkant auf dem Möbel unter dem Gerät.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl || !view.T) return;
    const t = state.beruehrung ? "Tippen startet. Mach auf jedem Kanal, was das Wort verlangt – drei Fehler, und das Gerät ist aus." : "Klick oder Leertaste startet. Mach auf jedem Kanal, was das Wort verlangt (Maus oder Leertaste und Pfeile).";
    if (promptEl.textContent !== t) promptEl.textContent = t;
    const T = view.T, frei = T.h - T.boden, hh = promptEl.offsetHeight || 60, y = Math.round(Math.min(T.h - hh - 10, T.boden + Math.max(8, (frei - hh) * 0.55)));
    promptEl.style.top = `${y}px`;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score"); if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahl.textContent = "0";
    const lauf = (now) => { if (!zahl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(lauf); };
    window.requestAnimationFrame(lauf);
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende"; handLeer();
    const S = state.S, punkte = state.punkte, geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, 5) }));
    const teile = [
      { was: `${S.kanaele} ${S.kanaele === 1 ? "Kanal" : "Kanäle"}`, mal: `× ${K.PUNKTE}`, punkte: S.kanaele * K.PUNKTE },
      S.bonus ? { was: "Genau, mutig, schnell", punkte: S.bonus } : null,
      S.filmPunkte ? { was: S.filme === 1 ? "1 Spielfilm" : S.filme ? `${S.filme} Spielfilme` : "Spielfilm, ein Stück weit", punkte: S.filmPunkte } : null,
    ].filter(Boolean);
    shell.showResult({
      label: "Deine Punkte", points: punkte, rechnung: teile.length > 1 ? teile : null,
      detail: [S.grund ? `${S.zuletzt}: ${S.grund}` : "", `${Math.round((S.tick * K.TAKT_MS) / 1000)} s`, S.pkt.block ? `Tempo ${S.pkt.block + 1}` : ""].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    neueRunde();
    state.phase = "zuschauen"; state.schau = null; state.rest = 0; state.autopilot = null;
    umgeschaltet(state.S, "schalten");
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Zapping", area: "geschwindigkeit", accent: "#FF9A3C", accentDark: "#a34a12", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : neueRunde()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "channelZap", fassung: "z1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "channelZap", host, art: "tempo", fassung: "z1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  neueRunde();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const ort = (event) => { const r = feld?.getBoundingClientRect(); return r ? { x: event.clientX - r.left, y: event.clientY - r.top } : { x: 0, y: 0 }; };
  // Eine Bildbreite Weg sind 100 Einheiten, auf kleinen Schirmen etwas mehr.
  const zugFaktor = (art) => (B / Math.max(120, view.T.sw)) * (art === "mouse" ? 1.05 : view.T.sw < 420 ? 1.2 : 1.05);
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.button > 0) return;
    event.preventDefault();
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    const p = ort(event), f = { x: p.x, y: p.y, seite: seiteVon(p.x), art: event.pointerType };
    // Ein zweiter Finger, während der erste noch liegt: Das ist ein neuer Druck.
    if (hand.finger.size) hand.puls = true;
    hand.finger.set(event.pointerId, f); hand.oben = f; hand.tipp = true; hand[f.seite === "li" ? "tippLi" : "tippRe"] = true;
  });
  window.addEventListener("pointermove", (event) => {
    const f = hand.finger.get(event.pointerId);
    if (state.phase !== "spiel" || !view.T) return;
    const p = ort(event);
    if (f) {
      if (f === hand.oben) { const k = zugFaktor(f.art); hand.x += (p.x - f.x) * k; hand.y += (p.y - f.y) * k; }
      f.x = p.x; f.y = p.y; f.seite = seiteVon(p.x); return;
    }
    // Die Maus führt Ring, Blitzableiter und Säge auch ohne Taste.
    if (event.pointerType === "mouse") { const a = geste(); if (hand.mx !== null && (a === "senk" || a === "waag" || a === "saege")) { const k = zugFaktor("mouse"); hand.x += (p.x - hand.mx) * k; hand.y += (p.y - hand.my) * k; } hand.mx = p.x; hand.my = p.y; }
  });
  const fingerWeg = (event) => { const f = hand.finger.get(event.pointerId); if (!f) return; hand.finger.delete(event.pointerId); if (event.pointerType === "mouse") { hand.mx = f.x; hand.my = f.y; } if (hand.oben === f) hand.oben = [...hand.finger.values()].pop() || null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { hand.finger.clear(); hand.oben = null; for (const k of Object.keys(hand.taste)) hand.taste[k] = false; });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("button, a, input")) event.preventDefault(); });

  const TASTE = { " ": "an", Enter: "an", ArrowLeft: "li", ArrowRight: "re", ArrowUp: "ho", ArrowDown: "ru", a: "li", d: "re", w: "ho", s: "ru", A: "li", D: "re", W: "ho", S: "ru" };
  document.addEventListener("keydown", (event) => {
    const k = TASTE[event.key];
    if (!k || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    const a = geste(); hand.taste[k] = true;
    if (k === "an" || (k !== "an" && (a === "tipp" || a === "halten" || a === "warten"))) { hand.taste.an = true; hand.tipp = true; }
    if (k === "li") hand.tippLi = true; if (k === "re") hand.tippRe = true;
    if (a === "saege" && (k === "li" || k === "re")) hand.schub.x = k === "re" ? 32 : -32;
    if (a === "hoch" || a === "runter" || a === "wisch") { if (k === "li" || k === "re") { hand.schub.x = k === "re" ? 20 : -20; hand.schub.y = 0; } else if (k !== "an") { hand.schub.y = k === "ru" ? 20 : -20; hand.schub.x = 0; } else if (a !== "wisch") hand.schub.y = a === "hoch" ? -20 : 20; }
  });
  document.addEventListener("keyup", (event) => {
    const k = TASTE[event.key]; if (!k) return;
    hand.taste[k] = false; const T = hand.taste; if (k !== "an" && !T.li && !T.re && !T.ho && !T.ru) T.an = false; else if (k === "an") T.an = false;
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { hand.finger.clear(); hand.oben = null; } last = performance.now(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Programm als Text: die ersten n Punkte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const P = state.S.P, z = (v) => Math.round(v * 100) / 100, zeilen = [];
    for (let i = 0; i < n; i += 1) {
      const p = kern.punkt(P, i), Z = kern.aufgabe(P, i);
      zeilen.push([i, p.art, p.id || "", p.stufe, z(p.T), Z ? Object.keys(Z).filter((k) => typeof Z[k] === "number").map((k) => z(Z[k])).join("/") : ""].join(" "));
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappZapping = {
    K, kern, pilot, state, view, hand, takt, zeichnen, losGehts, kursText, BILD,
    autopilot(an) { state.autopilotArt = an ? (typeof an === "object" ? an : {}) : null; state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Ein Schritt mit fester Eingabe (Prüfungen).
    eingabe: ein,
  };
})();
