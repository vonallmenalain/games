
  // ---------------------------------------------------------------------------
  // Aufbau der Seite
  // ---------------------------------------------------------------------------
  let feld = null, knopfL = null, knopfR = null, tippEl = null, promptEl = null;
  const PFEIL = (s) => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${s < 0 ? "M34 38C36 24 30 15 14 15M22 6 13 15l9 9" : "M14 38C12 24 18 15 34 15M26 6l9 9-9 9"}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function buildPlatz() {
    const platz = shell.el("div", "fux-platz");
    feld = shell.el("div", "fux-feld");
    feld.append(canvas, hud);
    const tasten = shell.el("div", "fux-tasten");
    knopfL = shell.el("div", "fux-knopf fux-knopf-links");
    knopfR = shell.el("div", "fux-knopf fux-knopf-rechts");
    knopfL.innerHTML = PFEIL(-1);
    knopfR.innerHTML = PFEIL(1);
    tasten.append(knopfL, knopfR);
    tippEl = shell.el("p", "fux-tipp", "");
    feld.append(tasten, tippEl);
    platz.append(feld);
    return platz;
  }

  // m je Meter: Hochkant wie quer sieht man gleich viel Land (580 m²).
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2), frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    view.pw = Math.round(cssW * dpr); view.ph = Math.round(cssH * dpr);
    view.mc = Math.max(Math.sqrt((cssW * cssH) / 580), Math.max(cssW, cssH) / 36.5);
    view.m = view.mc * dpr;
    view.wM = cssW / view.mc; view.hM = cssH / view.mc;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    if (hud.width !== view.pw) hud.width = view.pw;
    if (hud.height !== view.ph) hud.height = view.ph;
    hudVoll = true;
  }

  // Vor dem Start: Der Fuchs steht vor dem Hühnerhaus, horcht, der Hund schläft.
  function bereitTakt() {
    const S = state.S;
    S.f.h = -Math.PI / 2 + Math.sin(state.zeit * 0.7) * 0.12;
    vor.x = S.f.x; vor.y = S.f.y; vor.h = S.f.h;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Dieselbe Saat, dieselben Eingaben, Schritt für Schritt neu gerechnet: So
  // sind auch Meute, Spuren und Brüche genau die von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    state.S.f.h = -Math.PI / 2;
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S, F = K.EIN * K.TAKT_MS;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && n < 240) {
      const k = S.tick % K.EIN;
      if (k === 0) {
        // Was in diesen drei Schritten gedrückt war, steht in der nächsten Probe.
        if (S.ms + F > t + 1e-6) break;
        state.zuschauC = Math.round(lauf.ort(S.ms + F)?.c) || 0;
        const c = state.zuschauC % AUS;
        state.fen[0] = c % 5; state.fen[1] = Math.floor(c / 5) % 5; state.fen[2] = Math.floor(c / 25) % 5;
      }
      merkeVor(S);
      state.e = state.fen[k];
      kern.schritt(S, state.e);
      nachSchritt(S);
      n += 1;
      if (!S.aus && k === K.EIN - 1 && state.zuschauC >= AUS) { S.aus = true; S.grund = "aus"; tod({ grund: "aus" }, true); }
    }
    if (!S.aus) state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.S.f.h = -Math.PI / 2;
    vor.h = state.S.f.h;
    shell.setPhase("play");
    // Die erste Probe: der Start, noch nichts gedrückt.
    gegner?.los();
    gegner?.takt(0, { a: 0, b: 0, c: 0 });
    kulisseAn();
    ton("fuchs.sprint", { laut: 0.5 }, 0);
    ton("fuchs.bellen", { laut: 0.5, verzoegerung: 0.25 }, 0);
    kids()?.vibrate?.(8);
  }
  function fingerAuf(id, r) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const da = finger.findIndex((f) => f.id === id);
    if (da >= 0) finger.splice(da, 1);
    finger.push({ id, r });
    lenkeNeu();
    if (!shell.live) losGehts();
  }
  function fingerWeg(id) {
    const da = finger.findIndex((f) => f.id === id);
    if (da < 0) return;
    finger.splice(da, 1);
    if (state.phase !== "zuschauen") lenkeNeu();
  }
  function alleWeg() {
    finger.length = 0;
    if (state.phase !== "zuschauen") lenkeNeu();
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const saat = Math.floor(zufall.zahl() * 4294967296) >>> 0;
    state.S = kern.neuerLauf(kern.neueWelt(saat));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, e: 0, letzte: -1, plan: null, planAb: 0, halt: 0, zuck: 0, kochen: 0,
      zahlen: [], tode: null, tipp: "", lehre: 0, camDa: false, bellAb: 1.2, zuschauC: 0,
      neuling: !((Number(store.read()?.runs) || 0) >= 3),
    });
    state.fen.fill(0);
    state.wackel.clear(); state.brueche.clear(); state.tiere.clear(); geistTiere.clear();
    state.altDa = new Set();
    for (const T of teile) T.art = "";
    bildZuletzt = 0;
    boden.clear();
    karteLeeren();
    state.fuchs = tierNeu(FUCHS, 0, 0, -Math.PI / 2);
    merkeVor(state.S);
    alleWeg();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const finger1 = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt fux-prompt", finger1
      ? "Halte links oder rechts: Der Fuchs dreht – beide zusammen: ein Haken. Lock die Hunde in Bäume, Zäune und ineinander."
      : "Halte ← oder →: Der Fuchs dreht – Leertaste: ein Haken. Lock die Hunde in Bäume, Zäune und ineinander.");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.cssH = 0;
    messen();
    stimmungTakt();
    kameraTakt(0);
    takt(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 5), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const WER = ["Die Bracke", "Der Windhund", "Der Sennenhund", "Die Dogge", "Der Dackel"];
  const GRUND_TEXT = { baum: "In einen Baum gerannt", fels: "In einen Felsen gerannt", haus: "In eine Wand gerannt", wasser: "In ein Loch im Eis gefallen", aus: "" };
  function grundText() {
    if (state.grund === "hund") { const D = state.S.hunde.find((q) => q.id === state.S.wer); return `${WER[D?.art ?? 0]} hat dich erwischt`; }
    return GRUND_TEXT[state.grund] || "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    const S = state.S, punkte = state.punkte;
    if (!state.dauer) state.dauer = S.ms;
    state.phase = "ende";
    alleWeg();
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const rechnung = [{ was: `${S.zeitP} ${S.zeitP === 1 ? "Sekunde" : "Sekunden"}`, punkte: S.zeitP }];
    if (S.ko) rechnung.push({ was: `${S.ko} ${S.ko === 1 ? "Hund" : "Hunde"} abgeschüttelt`, punkte: S.hundP });
    if (S.huehner) rechnung.push({ was: `${S.huehner} ${S.huehner === 1 ? "Huhn" : "Hühner"}`, mal: `× ${K.HUHN}`, punkte: S.huhnP });
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: rechnung.length > 1 ? rechnung : null,
      detail: [grundText(), S.beste > 1 ? `beste Kette: ${S.beste} Hunde` : "", `${Math.round(state.dauer / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Fuchs und Meute",
    area: "geschwindigkeit",
    accent: "#FF8A3D",
    accentDark: "#a8481a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "foxHunt", fassung: "f1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "foxHunt", host, art: "tempo", fassung: "f1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }
  grafikStarten();
  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Die linke Hälfte dreht nach links, die rechte nach rechts, jeder Finger für
  // sich. Mit der Maus: die Hälfte unter dem Zeiger, die rechte Taste schlägt
  // den Haken.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const r = (feld || host).getBoundingClientRect();
    const seite = event.clientX < r.left + r.width / 2 ? -1 : 1;
    if (event.pointerType === "mouse" && event.button === 2) fingerAuf("maus-h", 0);
    else fingerAuf(event.pointerId, seite);
  });
  // Eine zweite Maustaste meldet sich nicht als pointerdown.
  host.addEventListener("mousedown", (event) => { if (event.button === 2 && !event.target.closest("button, a, input")) fingerAuf("maus-h", 0); });
  window.addEventListener("mouseup", (event) => { if (event.button === 2) fingerWeg("maus-h"); else fingerWeg("maus-l"); });
  const zeigerWeg = (event) => { fingerWeg(event.pointerId); fingerWeg("maus-h"); };
  window.addEventListener("pointerup", zeigerWeg);
  window.addEventListener("pointercancel", zeigerWeg);
  host.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("blur", alleWeg);
  document.addEventListener("visibilitychange", () => { if (document.hidden) alleWeg(); });

  const seiteDerTaste = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    if (event.key === " " || event.key === "ArrowUp" || event.key === "ArrowDown" || event.code === "KeyW" || event.code === "KeyS") return 0;
    return null;
  };
  document.addEventListener("keydown", (event) => {
    const r = seiteDerTaste(event);
    if (r === null && event.key !== "Enter") return;
    const an = document.activeElement?.tagName;
    if (an === "BUTTON" || an === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (r === null) { if (!shell.live) losGehts(); } else fingerAuf(`taste${r}`, r);
  });
  document.addEventListener("keyup", (event) => {
    const r = seiteDerTaste(event);
    if (r !== null) fingerWeg(`taste${r}`);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Land und die Gäste als Text – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W, z = (v) => Math.round(v * 100) / 100, raus = [];
    for (let i = 0; i < n; i += 1) { const G = kern.gastBei(W, i); raus.push(`${z(G.t)}s ${ARTEN[G.art].name}`); }
    for (const [cx, cy] of [[0, -3], [3, -5], [-6, 2], [5, 6], [-8, -8], [0, -11], [14, 3], [-16, 9]]) {
      const T = kern.kachel(W, cx, cy).eigen;
      raus.push(`${cx}/${cy} ${T.b.map((B) => `${B.art[0]}${z(B.x)}/${z(B.y)}r${B.r}`).join(",")} ${T.s.map((s) => `${s.art[0]}${z(s.ax)}/${z(s.ay)}`).join(",")} ${T.d.map((d) => `d${z(d.x)}/${z(d.y)}`).join(",")} ${T.h.map((h) => `h${z(h.x)}/${z(h.y)}`).join(",")}`);
    }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFuchs = {
    K, kern, state, view, cam, takt, zeichnen, losGehts, kursText, messen, neu: startRun,
    // Lenken wie mit den Fingern: 0 geradeaus, 1 links, 2 rechts, 3 und 4 Haken.
    lenke(e) { state.e = e; if (e && !shell.live) losGehts(); },
    // Wo ein Punkt des Landes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: bx(x, 0) / view.dpr, y: by(y, 0) / view.dpr }),
    dbg: () => ({ fb: gfx.spurFb, n: KART * SPUR_PX, buch: [...spurBuch.values()].reduce((a, b) => a + b.length / 7, 0), neu: karte.neu.length }),
    bild: () => ({ webgl: gfx.ok, einfach: state.einfach, figuren: figuren.n, schatten: schatten.n, gl }),
    autopilot(an) { state.autopilot = an || false; state.plan = null; if (!an) state.e = 0; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
