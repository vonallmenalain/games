
  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: dieselbe Garde, und jeder Stich fällt in den
  // Schritt, in dem er damals fiel.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  // Einen aufgezeichneten Lauf bis zur Zeit bis (ms) nachspielen: Vor jedem
  // Schritt schaut er in die Probe, die den Schritt enthält – zählt sie einen
  // Stich mehr, und fiel der letzte in diesen Schritt, wird hier gestochen.
  function nachspielen(S, lauf, bis, jeSchritt, max = 2000, zeigen = false) {
    const probe = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!S.aus && S.ms + K.TAKT_MS <= bis + 1e-6 && n < max) {
      if (S.tick > 0 && S.tick % K.EIN === 0 && Math.round(lauf.ort(S.ms)?.c || 0) >= 10) {
        // Damals war hier Schluss (die Zeit des Abends war um).
        S.ereignis.length = 0;
        kern.enden(S, "zeit", 0);
        jeSchritt(S);
        break;
      }
      const o = lauf.ort(probe * (Math.floor(S.tick / K.EIN) + 1));
      if (o && Math.round(o.a) > S.tipps && Math.round(o.b) === S.tick + 2) {
        const d = Math.round(o.c) % 10 === 1 ? -1 : 1;
        kern.tippen(S, d);
        if (zeigen) druckZeigen(d);
      }
      kern.schritt(S);
      jeSchritt(S);
      n += 1;
    }
  }

  function zuschauenTakt(dt) {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    if (!state.endet) {
      nachspielen(S, lauf, t, nachSchritt, 2000, true);
      state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    } else S.ms += dt * 1000;
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp (er zieht nur den Degen) – oder im
  // Live-Modus zum gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.held.art = "gruss";
    state.held.t0 = state.zeit;
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    ton("musketier.stahl", { laut: 0.7, hoehe: 1.4 }, 0);
    ton("musketier.hieb", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }
  function druckZeigen(d) { if (d < 0) state.druck.l = state.zeit; else state.druck.r = state.zeit; }

  // Ein Tipp: d −1 links, 1 rechts.
  function tippe(d) {
    if (state.phase === "bereit") {
      druckZeigen(d);
      state.held.dir = d;
      losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    druckZeigen(d);
    kern.tippen(state.S, d);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(Math.floor(zufall.zahl() * 4294967296)));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, blatt: 0, serie: 0,
      kam: 0, ruck: 0, ruckX: 0, schwenk: 0, stoss: 0, negativ: 0, banner: null, hinweis: null, meister: null, taeter: null,
    });
    state.ziel = { a: 0, b: 0, c: 0 };
    state.held = { x: 0, dir: 1, art: "garde", t0: -9, ziel: 0, dauer: 0 };
    state.druck = { l: -9, r: -9 };
    for (const l of ["flieger", "dinge", "kleckse", "striche", "zahlen", "wellen"]) state[l] = [];
    for (const p of teile) p.leben = 0;
    heldP.set(H.garde);
    um.da = false;
    geisterLaeufe = new WeakMap();
    state.gezeigt = new Set();
    state.ruhig = ruhig();
    state.gesehen = gesehenLesen();
    state.neuling = !(Number(store.read()?.runs) >= 3);
    if (arbeitNr >= 0) arbeitNr = -1;       // ein frisches Blatt, ohne Kleckse
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt mus-prompt", "Tippe links oder rechts, sobald ein Gegner in Reichweite ist. Wer ins Leere sticht, steht kurz ohne Deckung da.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
    const start = performance.now();
    zahlEl.textContent = "0";
    const lauf = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const GRUND_TEXT = {
    g: "Vom Gardisten getroffen",
    h: "Vom Hauptmann getroffen",
    m: "Vom Mantelträger getroffen",
    w: "Vom Messer getroffen",
    s: "Vom Schildträger getroffen",
    l: "Vom Läufer getroffen",
    duell: "Im Duell unterlegen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    const S = state.S;
    if (!state.endet) { state.dauer = S.ms / 1000; S.aus = true; aufzeichnen(); }
    state.phase = "ende";
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: jeder Stich, die an der Spitze
    // noch einmal, die gewonnenen Duelle.
    const stiche = punkte - S.spitzen - S.meister;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${stiche} ${stiche === 1 ? "Stich" : "Stiche"}`, punkte: stiche },
        { was: `${S.spitzen} mit der Spitze`, punkte: S.spitzen },
        ...(S.duelle ? [{ was: `${S.duelle} ${S.duelle === 1 ? "Duell" : "Duelle"}`, mal: `× ${K.MEISTER}`, punkte: S.meister }] : []),
      ],
      detail: [GRUND_TEXT[state.grund] || "", blattVon(state.blatt).name, `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Musketier",
    area: "geschwindigkeit",
    accent: "#D81E36",
    accentDark: "#8e0f24",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "musketeer", fassung: "m1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "musketeer", host, art: "tempo", fassung: "m1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Tippen: Die linke Bildhälfte sticht links, die rechte rechts – mit so
  // vielen Fingern, wie man will.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, select, textarea, .cm-overlay")) return;
    if (event.button !== undefined && event.button > 0) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const r = host.getBoundingClientRect();
    tippe(event.clientX < r.left + r.width / 2 ? -1 : 1);
  });
  host.addEventListener("contextmenu", (event) => { if (event.target.closest(".mus-feld")) event.preventDefault(); });
  const TASTEN = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1, A: -1, D: 1 };
  document.addEventListener("keydown", (event) => {
    const d = TASTEN[event.key];
    if (!d) return;
    if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    tippe(d);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Fahrplan als Text: die ersten n Gegner – für «derselbe Lauf».
  function kursText(n = 20) {
    const W = kern.neueWelt(state.S.W.saat);
    for (let t = 1; W.liste.length < n; t += 20) kern.weltBis(W, t);
    return W.liste.slice(0, n).map((f) => `${f.seite < 0 ? "L" : "R"}${f.art}${f.T.toFixed(2)}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappMusketier = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, tippe,
    // Der eingebaute Pilot spielt (true, oder { spaet } ms) oder die Hand.
    autopilot(an) { state.autopilot = an ? (typeof an === "object" ? an : {}) : null; },
    halte: (saat) => zufall.halte?.(saat),
    // Wie lange jeder Malschritt der sechs Blätter braucht (ms).
    malzeit() {
      return BLAETTER.map((_, nr) => {
        const bl = { a: leinwand(view.W + 2 * view.rand, view.H), b: leinwand(view.W + 2 * view.rand, view.H) };
        const qa = bl.a.getContext("2d", { alpha: false }), qb = bl.b.getContext("2d"), plan = blattPlan(nr);
        return [...plan.A(qa).map((f) => [f, qa]), ...plan.B(qb).map((f) => [f, qb])].map(([f, q]) => { const t0 = performance.now(); f(); q.getImageData(0, 0, 1, 1); return Math.round(performance.now() - t0); });
      });
    },
  };
})();
