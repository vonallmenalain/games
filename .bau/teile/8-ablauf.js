
  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Nacht: Der Zufall hält die Saat
  // (geist.js, zuschauer), die Aufzeichnung sagt Schritt für Schritt, wohin der
  // Finger führte – der Kern rechnet daraus genau dieselbe Runde.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    laufBeginnen();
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
      const o = lauf.ort(S.ms);
      if (o) {
        if (Math.round(o.c) & ENDE) { S.aus = true; rundeAus(true); break; }
        state.ein = { a: Math.round(o.a), b: Math.round(o.b) };
      }
      kern.schritt(S, state.ein);
      nachSchritt(S);
      n += 1;
    }
    if (state.endet) state.rest = 0;
    else {
      // Zwischen zwei Schritten: die nächste Probe ist, wohin der Finger geht.
      state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
      const o = lauf.ort(S.ms), u = state.rest / K.TAKT_MS;
      if (o && !S.aus) { state.zx = misch(S.zx, Math.round(o.a) / K.QU, u); state.zy = misch(S.zy, Math.round(o.b) / K.QU, u); }
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Vor dem Start: Hinter dem Satz zieht schon ein Trychler durch die Nacht –
  // man sieht die ganze Regel, bevor man sie liest.
  // ---------------------------------------------------------------------------
  function schauNeu() {
    const liste = [];
    const zahl = Math.random;
    for (let i = 0; i < 60; i += 1) {
      const s = Math.floor(zahl() * 4), u = 0.2 + zahl() * 0.6, n = 1 + Math.floor(zahl() * 3);
      for (let j = 0; j < n; j += 1) {
        const q = u + (j - (n - 1) / 2) * 0.075;
        const o = s === 0 ? [K.W * q, -1, 0, 1] : s === 1 ? [K.W + 1, K.H * q, -1, 0] : s === 2 ? [K.W * q, K.H + 1, 0, -1] : [-1, K.H * q, 1, 0];
        liste.push({ t: 100 + i * 2300, art: "irr", x: o[0], y: o[1], nx: o[2], ny: o[3], w: zahl(), dazu: 0 });
      }
    }
    state.S = kern.neuerLauf({ liste, reicheBis() {} });
    state.schau = pilot.pilotNeu({ einfaelle: 18, weit: 18, saat: 1 + Math.floor(zahl() * 1e6) });
  }
  function bereitTakt(dt) {
    state.rest = Math.min(state.rest + dt * 1000, 120);
    while (state.rest >= K.TAKT_MS) {
      state.rest -= K.TAKT_MS;
      const S = state.S;
      const o = pilot.ziel(S, state.schau);
      zielSetzen(o.x, o.y);
      kern.schritt(S, kern.eingabe(state.zx, state.zy));
      for (const e of S.ereignis) schauBild(e);
      if (S.aus || S.ms > 120000) schauNeu();
    }
  }
  // Was die Schau zeigt – stumm.
  function schauBild(e) {
    if (e.art === "schwung") { if (state.laut < 0.55) klangwelle(e.x, e.y, 0.3 + clamp((e.v - K.SCHNELL) / 110, 0, 1) * 0.55); state.laut = 1; }
    else if (e.art === "weg") wegBild(e);
  }

  // Der Lauf selbst beginnt: Ein Schlag fegt die Schau weg.
  function laufBeginnen() {
    const alt = state.S, x = alt.x, y = alt.y;
    for (const F of alt.F) state.risse.push({ art: F.art, x: F.x, y: F.y, vx: F.x - x, vy: F.y - y, t: 0, w: Math.random() });
    state.S = kern.neuerLauf(state.plan);
    state.versatz = { x: x - state.S.x, y: y - state.S.y, t: 0 };
    state.zettel.length = 0;
    state.zx = state.S.x; state.zy = state.S.y;
    state.ein = kern.eingabe(state.zx, state.zy);
    state.rest = 0;
    state.schau = null;
    klangwelle(x, y, 1.3);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    laufBeginnen();
    if (zeiger.maus) mausFuehrt();
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    ton("trychler.schlag", { laut: 0.45, note: 55 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.plan = kern.neuerPlan(() => zufall.zahl());
    state.phase = "bereit";
    schauNeu();
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ort = 0;
    state.wechsel = null;
    state.versatz = null;
    state.zx = K.W / 2; state.zy = K.H * 0.6;
    for (const p of state.teile) p.da = false;
    for (const p of state.spur) { p.v = 0; p.t = -9; }
    state.risse.length = 0;
    state.wellen.length = 0;
    state.zettel.length = 0;
    state.stoss = 0;
    state.glut = 0;
    state.laut = 0;
    state.tafel = null;
    state.hinweis = null;
    state.gelernt = {};
    state.tastenZog = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.id = null;
    tasten.clear();
    bildZuletzt = 0;
    orte.naechst = 0;
    if (gitter.nebel) { gitter.nebel.fill(0); gitter.tritt.fill(0); }
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt tyl-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    // Gleich gross wie vorher? Dann sind Orte und Figuren schon gemalt.
    messen();
    promptSetzen();
    nebenbei(0);
    klangwelle(K.W / 2, K.H * 0.6, 1.5);

    last = performance.now();
    licht.letzt = 0;
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh irgendwo: Der Trychler läuft mit" : "Der Trychler läuft zur Maus (oder mit den Pfeiltasten)";
    const text = `${wie}, seine Glocke schwingt am Riemen hinterher. Nur eine schnelle Glocke vertreibt Geister – lass dich nicht berühren.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 3);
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

  const GRUND = {
    irr: "Ein Irrlicht hat dich berührt",
    hetz: "Ein Nachthund hat dich erwischt",
    maske: "Eine Maske hat dich erwischt",
    geiss: "Die Schnabelgeiss hat dich erwischt",
    bozen: "Der Bozen hat dich erwischt",
  };

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (state.phase === "bereit") laufBeginnen();
    state.phase = "ende";
    zeiger.id = null;
    tasten.clear();
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const klein = S.vertrieben - S.bozen;
    const rechnung = [{ was: `${klein} ${klein === 1 ? "Geist" : "Geister"}`, punkte: klein }];
    if (S.bozen) rechnung.push({ was: `${S.bozen} Bozen × 3`, punkte: S.bozen * 3 });
    rechnung.push({ was: "Mehrere im selben Schwung", punkte: S.bonus });
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung,
      detail: [
        GRUND[state.grund] || "",
        `${Math.round((S.tick * K.TAKT_MS) / 1000)}\u00a0s`,
        S.best > 1 ? `bester Schwung ${S.best} Geister` : "",
      ].filter(Boolean).join("\u00a0· "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Trychler",
    area: "geschwindigkeit",
    accent: "#FFB02E",
    accentDark: "#a8521a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "bellRinger", fassung: FASSUNG, zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "bellRinger", host, art: "tempo", fassung: FASSUNG, alle: true, zufall, uhr: () => (state.S && state.phase !== "bereit" ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Der Finger führt den Trychler um seinen Weg, etwas verstärkt: Er liegt, wo
  // er will. Das Ziel bleibt am Rand des Platzes stehen und rutscht nach –
  // wer umkehrt, kehrt sofort um. Die Maus zeigt den Ort selbst.
  function imFeld(event) {
    const r = canvas.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  function mausFuehrt() {
    const o = weltVon(zeiger.x, zeiger.y);
    zielSetzen(o.x, o.y);
  }
  function fingerLos() { zeiger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    const p = imFeld(event);
    zeiger.maus = event.pointerType === "mouse";
    zeiger.x = p.x; zeiger.y = p.y;
    zeiger.id = event.pointerId;
    tasten.clear();
    if (state.tastenZog) { state.tastenZog = false; zielSetzen(state.S.x, state.S.y); }
    if (state.phase === "bereit") { if (!shell.live) losGehts(); } else if (zeiger.maus) mausFuehrt();
  });
  // Der Finger darf aus dem Bild gleiten: gelesen wird überall.
  window.addEventListener("pointermove", (event) => {
    if (state.phase !== "spiel" || state.endet || !canvas) return;
    if (event.pointerType === "mouse") {
      const p = imFeld(event);
      zeiger.x = p.x; zeiger.y = p.y;
      zeiger.maus = true;
      tasten.clear();
      state.tastenZog = false;
      if (!state.autopilot) mausFuehrt();
      return;
    }
    if (event.pointerId !== zeiger.id) return;
    const p = imFeld(event), k = verstaerkung();
    const w = wegWelt((p.x - zeiger.x) * k, (p.y - zeiger.y) * k);
    zeiger.x = p.x; zeiger.y = p.y;
    if (!state.autopilot) zielSetzen(state.zx + w.x, state.zy + w.y);
  });
  const fingerWeg = (event) => { if (event.pointerId === zeiger.id && event.pointerType !== "mouse") fingerLos(); };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { fingerLos(); tasten.clear(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    zeiger.maus = false;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (!state.endet) tasten.add(t);
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Plan der Nacht als Text: die ersten n Geister – für die Prüfung
  // «dieselbe Welt».
  function kursText(n = 40) {
    state.plan.reicheBis(150000);
    return state.plan.liste.slice(0, n).map((p) => `${p.t} ${p.art} ${p.x.toFixed(2)},${p.y.toFixed(2)} ${p.w.toFixed(4)}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappTrychler = {
    K, kern, state, view, pilot, licht, takt, zeichnen, losGehts, kursText,
    get zuschauer() { return zuschauer; },
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: SX(x, y) / view.dpr, y: SY(x, y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder eine Stufe wie pilot.STUFEN.geuebt).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    // Volle Güte des Holzschnitts, auch wo der Prozessor ihn rechnet (für
    // Standbilder und die Vorführung); oder ganz ohne WebGL (für die Prüfung).
    guete(g1) {
      licht.fest = true;
      if (g1 > 0) { licht.guete = g1; licht.w = 0; schnittMessen(); } else lichtAus();
    },
    // Die nächste Runde in einer festen Nacht – und gleich dorthin.
    halte: (saat) => zufall.halte?.(saat),
    neu: startRun,
  };
})();
