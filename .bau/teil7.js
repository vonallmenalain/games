
  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seinem eigenen Weg: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit denselben Weg, und sie rennt
  // Schritt für Schritt neu – mit denselben Tipps in denselben Schritten.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    aufAnfang();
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
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      if (S.tick % K.EIN === 0) {
        // Die Tipps der nächsten Schritte stehen in der Probe danach.
        const o = lauf.ort(Math.min((S.tick + K.EIN) * K.TAKT_MS, lauf.dauer));
        const c = o ? Math.max(0, Math.round(o.c) || 0) : 0;
        state.ziel = { a: o ? Math.round(o.a) : 0, b: o ? Math.round(o.b) : 0, c };
      }
      schrittEins(Boolean((state.ziel.c >> 2) & (1 << (S.tick % K.EIN))));
      // Damals war hier Schluss (c, Bit 2) – auch wenn der Kern es anders
      // sähe (eine sehr lange Aufzeichnung ist dünner).
      if (!S.aus && S.tick % K.EIN === 0 && (state.ziel.c & 2)) { kern.brechen(S); sturzBild("aus", true); }
      n += 1;
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Vor dem Start wechselt die Welt von selbst hin und her; der Lauf beginnt
  // immer im Sommer.
  function aufAnfang() {
    const S = state.S;
    state.demo = 0;
    S.P = 0;
    S.y = 0;
    state.vor.x = 0;
    state.vor.y = 0;
    if (S.jahr) { S.jahr = 0; welleAb(0); }
  }

  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    aufAnfang();
    state.phase = "spiel";
    state.rest = 0;
    state.tipps.length = 0;
    state.maske = 0;
    shell.setPhase("play");
    gegner?.los();
    gegner?.takt(0, probe());
    kulisseAn();
    ton("jahreszeiten.los", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(Math.floor(zufall.zahl() * 4294967296)));
    kern.weltBis(state.S.W, 60);
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.halt = 0;
    state.tipps.length = 0;
    state.maske = 0;
    state.ziel = { a: 0, b: 0, c: 0 };
    state.vor.x = 0;
    state.vor.y = 0;
    state.welle = null;
    state.bildJahr = 0;
    state.bildX = 0;
    state.camX = 0;
    state.demo = 0.9;
    state.seitTipp = 9;
    state.stoss = 0;
    state.stauch = 0;
    state.stauchV = 0;
    state.lehne = 0;
    state.ansage = null;
    state.angesagt = new Set();
    state.zahlen.length = 0;
    state.verlust = null;
    state.camY = kern.boden(state.S.W, 0);
    state.camLang = state.camY;
    state.runden = Number(store.read()?.runs) || 0;
    state.neuling = state.runden < 3;
    for (const t of TEILE) t.leben = 0;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    promptEl = shell.el("p", "cm-prompt jhz-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    sicherPx = null;
    messen();
    promptSetzen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Tipp.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = "Tippen wechselt zwischen Sommer und Winter. Nimm die Jahreszeit, in der der Weg frei ist!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    // Er steht im Boden unter dem Weg.
    const oben = `${Math.round(view.boden / view.dpr + (view.hoch ? 1.6 : 1.1) * view.mc)}px`;
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 2);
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

  const GRUND_TEXT = {
    see: "Im Sommer in den See gefallen",
    bach: "Im Sommer in den Bach gefallen",
    buckel: "Über den Buckel im Eis gestolpert",
    spalte: "In die Spalte gefallen",
    kuehe: "In die Kühe gelaufen",
    fuder: "In die Heutriste gelaufen",
    baer: "Dem Bären in die Arme gelaufen",
    ski: "In die Skischule gelaufen",
    vorhang: "Am Eisvorhang angestossen",
    galerie: "An der verschneiten Galerie angestossen",
    waechte: "In die Wächte gelaufen",
    lift: "An der Felswand hängen geblieben",
    fels: "An die Felsstufe geprallt",
    aus: "",
  };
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
    // Unter der Zahl, wie sie zustande kam – nur wenn ein Lohn dabei war
    // (sonst wäre die Rechnung dieselbe Zahl noch einmal).
    const S = state.S;
    const lohn = S.blumen + S.kristalle > 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: lohn ? [
        { was: `${S.meter} Meter`, punkte: S.meter },
        S.blumen ? { was: `${S.blumen} Edelweiss`, mal: `× ${K.LOHN}`, punkte: K.LOHN * S.blumen } : null,
        S.kristalle ? { was: `${S.kristalle} ${S.kristalle === 1 ? "Eiskristall" : "Eiskristalle"}`, mal: `× ${K.LOHN}`, punkte: K.LOHN * S.kristalle } : null,
      ].filter(Boolean) : null,
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${Math.round((S.tick * K.TAKT_MS) / 1000)} Sekunden`,
        `${S.wechsel} ${S.wechsel === 1 ? "Wechsel" : "Wechsel"}`,
      ].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Jahreszeiten",
    area: "geschwindigkeit",
    accent: "#FFC53A",
    accentDark: "#C8322B",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "seasonRun", fassung: "j1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "seasonRun", host, art: "tempo", fassung: "j1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten: Jeder Tipp ist ein Wechsel
  // ---------------------------------------------------------------------------
  function tippen(zeitStempel) {
    if (state.phase === "bereit") {
      if (!shell.live) losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    // Wann genau: Die Spieluhr stand beim letzten Bild (last) auf S.ms + rest.
    const S = state.S;
    let spaeter = zeitStempel - last;
    if (!(spaeter > -120 && spaeter < 120)) spaeter = 0;
    const ms = S.ms + state.rest + spaeter;
    if (state.tipps.length < 6) state.tipps.push(Math.max(S.ms, ms));
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "ende" || state.phase === "zuschauen") return;
    tippen(event.timeStamp || performance.now());
  });
  const TASTEN = new Set([" ", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "W", "s", "S", "a", "A", "d", "D"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (!event.repeat) tippen(event.timeStamp || performance.now());
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Weg als Text: die ersten n Dinge – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) {
    const W = state.S.W;
    while (W.z.length < n + 1) kern.weltBis(W, W.px + 1);
    const z = (v) => Math.round(v * 100) / 100;
    return W.z.slice(0, n).map((d) => `${d.art}${z(d.x0)}-${z(d.x1)}/${z(d.b)}`).join(" ") + " | " + W.taps.slice(0, n).map((t) => z(t.x)).join(",");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappJahreszeiten = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, vorratTakt,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { streu, lesen, spaet, patzer, saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
