
  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Stufen, und die
  // Perle geht Schritt für Schritt dorthin, wo die Hand sie damals hatte.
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
    while (S.lage !== "aus" && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      const o = lauf.ort(S.ms + K.TAKT_MS);
      if (!o) break;
      merkeVor(S);
      kern.nachspielen(S, o);
      nachSchritt(S);
      n += 1;
    }
    const f = S.lage === "aus" ? 1 : clamp((t - S.ms) / K.TAKT_MS, 0, 1);
    state.rest = 0;
    state.ox = state.vor.x + (S.x - state.vor.x) * f;
    state.oy = state.vor.y + (S.y - state.vor.y) * f;
    if (!state.endet) state.ot = Math.max(S.lage === "lauf" ? 0 : -K.KLACK * K.TAKT_MS, S.t - (1 - f) * K.TAKT_MS);
    if (S.lage !== "aus") kern.vorarbeiten(S);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.takt(0, { a: S.x, b: S.y, c: kern.lageC(S) });
    gegner?.los();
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
    state.S = S;
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ox = S.x; state.oy = S.y; state.ot = 0;
    state.zx = S.x; state.zy = S.y;
    merkeVor(S);
    state.teile.length = 0;
    state.wellen.length = 0;
    state.zettel.length = 0;
    state.ruck = 0;
    state.halt = 0;
    state.knappTon = 0;
    state.schwung = 0;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    gemeldet.clear();
    risse = null;
    spurLeeren();
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.id = null;
    tasten.clear();
    tv.x = 0; tv.y = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt kal-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    glas.setze();
    messen();
    promptSetzen();
    takt(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh die goldene Perle mit dem Finger, irgendwo" : "Führ die goldene Perle mit der Maus oder den Pfeilen (Klick startet)";
    const satz = `${wie} – ihre Spiegelbilder ziehen mit. Jede Perle holt Edelsteine, keine darf eine Scherbe berühren.`;
    if (promptEl.textContent !== satz) promptEl.textContent = satz;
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

  // Woran es endete – und an welcher Perle.
  const WOMIT = {
    splitter: "Ein Splitter traf", spiegel: "Eine Spiegelscherbe traf", zeiger: "Der Zeiger traf", aussen: "Der Zeiger vom Rand traf",
    pendel: "Das Pendel traf", welle: "Eine Welle traf", kette: "Eine Scherbenkette traf",
  };
  function grundText() {
    const S = state.S;
    if (state.grund === "dunkel") return "Das Licht hinter dem Glas ging aus";
    if (!WOMIT[state.grund]) return "";
    return `${WOMIT[state.grund]} ${S.wer === 0 ? "deine Perle" : S.st.k === 1 ? "dein Spiegelbild" : "eines deiner Spiegelbilder"}`;
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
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
    const sek = Math.round((S.tick * K.TAKT_MS) / 1000);
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.steine} ${S.steine === 1 ? "Edelstein" : "Edelsteine"}`, punkte: S.steinPunkte },
        { was: `${S.geschafft} ${S.geschafft === 1 ? "Stufe" : "Stufen"} × ${K.BONUS}`, punkte: S.geschafft * K.BONUS },
      ],
      detail: [grundText(), `Stufe ${S.n}`, `${sek} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Kaleidoskop",
    area: "geschwindigkeit",
    accent: "#E9BD6C",
    accentDark: "#8f5f1f",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "kaleidoscope", fassung: "k1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "kaleidoscope", host, art: "tempo", fassung: "k1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Der Finger zieht relativ (FINGER mal so weit), die Maus führt direkt.
  // Mehrere Finger: Der zuletzt aufgesetzte gilt.
  const imSpiel = () => state.phase === "spiel" && !state.endet && !state.autopilot;
  function mausZiel(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const w = weltVon(event.clientX - r.left, event.clientY - r.top);
    zielSetzen(w.x, w.y);
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType === "mouse") {
      zeiger.maus = true;
      zeiger.id = null;
      if (state.phase === "bereit" && !shell.live) losGehts();
      if (imSpiel()) mausZiel(event);
      return;
    }
    zeiger.maus = false;
    zeiger.id = event.pointerId;
    zeiger.x = event.clientX;
    zeiger.y = event.clientY;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !imSpiel()) return;
    zeiger.maus = true;
    mausZiel(event);
  });
  // Der Finger darf aus dem Bild gleiten: gelesen wird überall.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerId !== zeiger.id) return;
    const dx = event.clientX - zeiger.x, dy = event.clientY - zeiger.y;
    zeiger.x = event.clientX;
    zeiger.y = event.clientY;
    if (imSpiel()) zielSetzen(state.zx + (dx * FINGER) / view.s, state.zy - (dy * FINGER) / view.s);
  });
  const fingerWeg = (event) => { if (event.pointerId === zeiger.id) zeiger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.id = null; tasten.clear(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    tasten.add(t);
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Stufen mit ihren Steinen und was in den
  // ersten zwölf Sekunden durchzieht – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const zeilen = [];
    for (let i = 1; i <= n; i += 1) {
      const st = kern.stufeNeu(state.S.W, i);
      kern.stueckBauen(st);
      kern.stueckBauen(st);
      zeilen.push(`${i} k${st.k} a${st.a0.toFixed(3)} d${st.dreh.toFixed(3)} S${st.steine.map((q) => `${q.x},${q.y}`).join(" ")} G${st.G.map((G) => `${G.art}${G.t0.toFixed(2)}:${(G.x0 ?? G.phi ?? G.bogen?.[0][0] ?? 0).toFixed(2)}`).join(" ")}`);
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKaleidoskop = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, messen,
    glas: () => glas,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder seine Art) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
