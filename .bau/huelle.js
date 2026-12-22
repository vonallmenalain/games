
  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Nacht: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Muster, und die Motte
  // fliegt Schritt für Schritt, wo sie damals war.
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
    while (!S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const o = lauf.ort(S.ms + K.TAKT_MS);
      if (!o) break;
      state.vorX = S.x; state.vorY = S.y;
      kern.nachspielen(S, o);
      nachSchritt(S);
      n += 1;
    }
    if (!S.aus) {
      state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
      const o = lauf.ort(Math.min(t, lauf.dauer)) || S;
      state.mx = o.a ?? S.x;
      state.my = o.b ?? S.y;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Finger, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los). Die erste
  // Probe der Aufzeichnung ist der Startplatz.
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    state.phase = "spiel";
    state.rest = 0;
    state.zx = state.mx; state.zy = state.my;
    shell.setPhase("play");
    gegner?.takt(0, { a: S.x, b: S.y, c: kern.lageC(S) });
    gegner?.los();
    kulisseAn();
    ton("motte.kreis", { laut: 0.5, note: 67 }, 0);
    hinweis("naeher", "Je näher am Feuer, desto mehr Punkte", 2.8);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    if (gl && view.zaeh > 3) auf2d();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0,
      mx: 0, my: K.START_Y, zx: 0, zy: K.START_Y, vx: 0, vy: 0, blick: -Math.PI / 2, neig: 0, schlag: 0, staub: 0,
      vorX: 0, vorY: K.START_Y,
      nah: 0.35, stufe: 0, farbK: 1, flacker: 1, ruck: 0, zoom: 0, puls: 0, hinweis: null, goldVon: 0, gold: 0,
    });
    state.ringLicht.fill(0);
    state.wellen.length = 0;
    state.zettel.length = 0;
    state.teile.n = 0;
    state.gezeigt.clear();
    mxVor = state.mx; myVor = state.my;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3) && !zuschauer;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.id = null;
    zeiger.maus = false;
    tasten.clear();
    tastVx = 0; tastVy = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt mot-prompt", "");
    promptEl.textContent = state.beruehrung
      ? "Zieh irgendwo mit dem Finger: Die Motte fliegt mit. Je näher am Feuer, desto mehr Punkte – weich den Funken aus!"
      : "Klick startet, die Motte folgt der Maus (oder Pfeiltasten). Je näher am Feuer, desto mehr Punkte – weich den Funken aus!";
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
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

  const GRUNDTEXT = {
    funke: "Ein Funke hat sie getroffen", feuer: "Ins Feuer geflogen", flamme: "In die Stichflamme geraten",
    regen: "Vom Glutregen getroffen", fledermaus: "Von der Fledermaus geschnappt",
  };

  // Woraus die Punkte bestehen: Sekunden je Lichtkreis und die Goldglut. Die
  // Zeilen sind gerundet und ergeben zusammen genau die Zahl darüber (die
  // Bruchteile gehen an die Zeilen mit dem grössten Rest).
  function rechnungVon(S) {
    const NAME = ["innerster Kreis", "zweiter Kreis", "dritter Kreis", "äusserster Kreis"];
    const zeilen = [];
    for (let i = 0; i < 4; i += 1) {
      const w = (S.ringMs[i] * K.SATZ[i]) / 1000;
      if (S.ringMs[i] > 0) zeilen.push({ was: `${(S.ringMs[i] / 1000).toFixed(1).replace(".", ",")} s im ${["innersten", "zweiten", "dritten", "äussersten"][i]} Kreis × ${K.SATZ[i]}`, w });
    }
    if (S.goldSum > 0) zeilen.push({ was: "Goldglut (doppelt)", w: S.goldSum / 1000 });
    let rest = S.punkte;
    for (const z of zeilen) { z.punkte = Math.floor(z.w + 1e-9); rest -= z.punkte; }
    [...zeilen].sort((a, b) => (b.w % 1) - (a.w % 1)).forEach((z) => { if (rest > 0) { z.punkte += 1; rest -= 1; } });
    return zeilen.filter((z) => z.punkte > 0).map(({ was, punkte }) => ({ was, punkte }));
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    zeiger.id = null;
    zeiger.maus = false;
    tasten.clear();
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sek = (state.endet ? state.dauer : S.ms) / 1000;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: rechnungVon(S),
      detail: [GRUNDTEXT[state.grund] || "", `${sek.toFixed(1).replace(".", ",")} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  grafikStarten();
  shell = shellApi.mount({
    host,
    title: "Motte",
    area: "geschwindigkeit",
    accent: "#FFB84A",
    accentDark: "#a8501c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "mothFlame", fassung: FASSUNG, zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "mothFlame", host, art: "tempo", fassung: FASSUNG, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Der Finger liegt irgendwo; was er sich bewegt, bewegt sich die Motte (ein
  // Fünftel weiter). Neu ansetzen verschiebt nichts. Die Maus führt sie
  // direkt: Beim Klick zum Start bleibt sie, wo sie ist, und der Abstand zum
  // Zeiger schmilzt mit jeder Bewegung weg.
  const gesperrt = () => state.phase === "zuschauen" || state.phase === "ende";
  function ortVon(event) {
    const r = feld.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || gesperrt() || !feld) return;
    const p = ortVon(event);
    if (event.pointerType === "mouse") {
      if (state.phase === "bereit" && !shell.live) losGehts();
      mausSetzen(p, true);
      return;
    }
    zeiger.maus = false;
    zeiger.id = event.pointerId;
    zeiger.x = p.x; zeiger.y = p.y;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  function mausSetzen(p, neu = false) {
    if (!zeiger.maus || neu) {
      const w = weltVon(p.x, p.y);
      zeiger.ox = state.mx - w.x; zeiger.oy = state.my - w.y;
      zeiger.maus = true;
    } else {
      // Mit dem Weg der Hand schmilzt der Abstand.
      const l = Math.hypot(p.x - zeiger.x, p.y - zeiger.y) / view.s;
      const o = Math.hypot(zeiger.ox, zeiger.oy);
      const k = o > 0 ? Math.max(0, 1 - (l * 1.2) / o) : 0;
      zeiger.ox *= k; zeiger.oy *= k;
    }
    zeiger.x = p.x; zeiger.y = p.y;
  }
  window.addEventListener("pointermove", (event) => {
    if (gesperrt() || state.phase !== "spiel" || !feld) return;
    if (event.pointerType === "mouse") { mausSetzen(ortVon(event)); return; }
    if (event.pointerId !== zeiger.id) return;
    const p = ortVon(event);
    state.zx += ((p.x - zeiger.x) / view.s) * FINGER;
    state.zy += ((p.y - zeiger.y) / view.s) * FINGER;
    // Nicht über den Rand hinaus zielen: Umkehren wirkt sofort.
    const r = Math.hypot(state.zx, state.zy);
    if (r > K.RAND) { state.zx *= K.RAND / r; state.zy *= K.RAND / r; }
    zeiger.x = p.x; zeiger.y = p.y;
  });
  const fingerWeg = (event) => { if (event.pointerType !== "mouse" && event.pointerId === zeiger.id) zeiger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.id = null; tasten.clear(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t || gesperrt()) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    event.preventDefault();
    tasten.add(t);
    zeiger.maus = false;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Szenen – für die Prüfung «dieselbe Welt».
  function kursText(n = 24) {
    const W = state.S.W;
    while (W.szenen.length < n) kern.weltBis(W, W.bis);
    return W.szenen.slice(0, n).map((s) => `${s.name} ${Math.round(s.t0)} ${s.dreh.toFixed(4)} ${s.sinn}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappMotte = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, bild, auf2d,
    get mitWebgl() { return Boolean(gl); },
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: bildX(x), y: bildY(y) }),
    // Der eingebaute Pilot fliegt (true, oder { lese, streu, mut, … }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
      if (!an) { state.mx = state.S.x; state.my = state.S.y; state.zx = state.mx; state.zy = state.my; }
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
