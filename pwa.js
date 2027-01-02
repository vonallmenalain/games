/*
 * pwa.js – Die Mini-Games als eigene App.
 * ---------------------------------------------------------------------------
 * Meldet den Service Worker an, sucht laufend nach einer neuen Fassung, hält
 * sie bereit (und lädt sie erst, wenn es nichts zerstört), und hebt das
 * Ereignis auf, mit
 * dem der Browser meldet, dass sich die Seite installieren lässt – den
 * Hinweis dazu zeigt mini-games.js auf der Übersicht, nicht über einem
 * laufenden Spiel.
 *
 * Der Service Worker liegt neben den Seiten im Wurzelverzeichnis; sein
 * Bereich ist damit die ganze Site.
 */
(() => {
  const displayModeQueries = ["(display-mode: standalone)", "(display-mode: fullscreen)"];
  // Nach einer neuen Fassung fragen: beim Laden, beim Zurückkommen, und
  // solange die Seite zu sehen ist jede Minute. Bis Dezember 2026 fragte nur
  // das Laden und das Zurückkommen – wer im Turnier Runde um Runde auf
  // derselben Seite spielte (oder die Turnierseite offen liess), bekam eine
  // Korrektur erst, wenn er die App von Hand neu lud. Gefragt wird nach
  // service-worker.js: Bleibt er gleich, antwortet Netlify mit «unverändert»
  // – ein paar hundert Byte, kein Lesevorgang in der Datenbank.
  const UPDATE_CHECK_INTERVAL = 30 * 1000;
  const UPDATE_POLL_MS = 60 * 1000;
  // Wartet eine neue Fassung, wird so oft nachgesehen, ob jetzt ein guter
  // Moment ist.
  const SICHER_PRUEFEN_MS = 2000;
  // Nie unter dem Finger weg: Wer eben noch getippt oder gescrollt hat, ist
  // mitten in etwas.
  const RUHE_MS = 3000;
  // Ein Feld, in dem der Cursor steht, hält nicht ewig auf: Ist es leer und
  // rührt sich so lange nichts, tippt dort niemand.
  const RUHE_FELD_MS = 60 * 1000;
  // Ebenso das offene Regal der Startseite («Alle»): Ein Tablet, das damit
  // herumliegt, bliebe sonst bei der alten Fassung. Jedes andere Fenster
  // hält auf – darin könnte jemand einer Runde zuschauen.
  const RUHE_REGAL_MS = 2 * 60 * 1000;
  const NEU_GELADEN_KEY = "mini.pwa.neu";
  const OBEN_KEY = "mini.pwa.oben";
  const geladenMs = Date.now();
  let beruehrtMs = 0;
  let lastUpdateCheck = 0;
  let hasController = "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);
  // Der Service Worker, den es beim Anmelden schon gab (controllerchange).
  let bekannterWorker = null;
  let refreshing = false;
  // Eine neue Fassung wartet, aber gerade läuft etwas, das kein Neuladen
  // verträgt.
  let pendingReload = false;

  function isStandaloneMode() {
    return displayModeQueries.some((query) => window.matchMedia(query).matches) || window.navigator.standalone === true;
  }

  function updateStandaloneMode() {
    document.documentElement.classList.toggle("standalone-mode", isStandaloneMode());
  }

  function watchDisplayMode(query) {
    const mediaQuery = window.matchMedia(query);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateStandaloneMode);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(updateStandaloneMode);
    }
  }

  updateStandaloneMode();
  window.addEventListener("pageshow", updateStandaloneMode);
  displayModeQueries.forEach(watchDisplayMode);

  // Vollbild ohne Statusleiste und ohne die Knöpfe des Geräts. Das Manifest
  // verlangt "fullscreen" – eine schon installierte App behält aber ihr altes
  // Manifest, bis der Browser es Tage später nachlädt. Bis dahin holt sich die
  // Seite das Vollbild bei der ersten Berührung selbst. Nur in der
  // installierten App: im Browser wäre ein Sprung ins Vollbild eine
  // Überraschung, um die niemand gebeten hat.
  function wantsFullscreen() {
    if (window.matchMedia("(display-mode: fullscreen)").matches) return false;
    if (document.fullscreenElement || !document.fullscreenEnabled) return false;
    return window.matchMedia("(display-mode: standalone)").matches
      || window.matchMedia("(display-mode: minimal-ui)").matches;
  }

  function enterFullscreen() {
    if (!wantsFullscreen()) return;
    try {
      const request = document.documentElement.requestFullscreen({ navigationUI: "hide" });
      if (request && typeof request.catch === "function") request.catch(() => {});
    } catch { /* nicht erlaubt – dann bleibt es beim Stand des Manifests */ }
  }

  // Erst eine Berührung erlaubt das Vollbild; ein Tippen auf dem Bildschirm
  // zählt als touchend und click, eine Taste als keydown.
  ["click", "touchend", "keydown"].forEach((type) => {
    document.addEventListener(type, enterFullscreen, { capture: true, passive: true });
  });

  // Ob gerade etwas läuft, das ein Neuladen zerstören würde: eine Runde im
  // Spiel (game-shell.js), eine Partie zu zweit (zwei.js), ein Live-Abend
  // (live.js) – sie melden das über window.LernappBusy. Ein Neuladen mitten
  // darin sieht aus, als stürze die App ab, und im Turnier wäre der Versuch
  // verloren: Er zählt schon beim Start.
  function appBusy() {
    try { return Boolean(window.LernappBusy && window.LernappBusy()); }
    catch { return false; }
  }

  // Und ob gerade eine Runde zur Datenbank unterwegs ist (mini-games.js,
  // melde; turnier.js, Postausgang). Das Turnier hat seine Runden zwar auf
  // dem Gerät, aber halb gesendet ist nicht gut: Erst warten, bis die Antwort
  // da ist.
  function speichertGerade() {
    try { return Boolean(window.LernappMini?.speichertGerade?.() || window.LernappTurnier?.postUnterwegs?.()); }
    catch { return false; }
  }

  // Was nur stört, solange jemand hinschaut: die Tafel nach der Runde (die
  // Zahl, der Platz, das Namensfeld), ein Feld, in das gerade getippt wird,
  // ein offenes Fenster (die Gesamtwertung). Ist die Seite aus dem Blick,
  // darf es weg.
  function stoertSichtbar() {
    if (document.querySelector('[data-phase="over"]')) return true;
    if (document.querySelector("dialog[open]:not(.ar-regal)")) return true;
    const still = Date.now() - Math.max(beruehrtMs, geladenMs);
    if (document.querySelector("dialog.ar-regal[open]") && still < RUHE_REGAL_MS) return true;
    if (beruehrtMs && Date.now() - beruehrtMs < RUHE_MS) return true;
    const aktiv = document.activeElement;
    if (!aktiv || !(aktiv.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(aktiv.tagName || ""))) return false;
    const leer = aktiv.tagName === "SELECT" || (!aktiv.isContentEditable && !aktiv.value);
    return !leer || still < RUHE_FELD_MS;
  }
  ["pointerdown", "touchmove", "wheel", "keydown"].forEach((typ) => {
    window.addEventListener(typ, () => { beruehrtMs = Date.now(); }, { capture: true, passive: true });
  });

  // Eine neue Fassung ist da (controllerchange): geladen wird, sobald es
  // nichts zerstört – sofort, wenn nichts läuft; sonst nach der Runde, und
  // zwar
  //   - wenn jemand «Noch einmal» tippt (game-shell.js, uebernimm unten):
  //     Statt der nächsten Runde kommt die Seite neu, in der neuen Fassung,
  //     und die nächste Runde beginnt dort. Im Turnier kostet das keinen
  //     Versuch – der zählt erst beim Start.
  //   - wenn die Seite aus dem Blick ist (anderes Spiel, Gerät weggelegt) –
  //     aber nie mitten in einer Runde, auch dann nicht: Wer kurz eine
  //     Nachricht liest, kommt zu seiner Runde zurück.
  //   - beim nächsten Seitenwechsel ohnehin: Den bedient schon die neue Fassung.
  // Betrifft sie diese Seite gar nicht (ein anderes Spiel, dieselben Dateien
  // hier), bleibt alles stehen: Es gibt nichts zu holen.
  let sicherUhr = 0;
  async function reloadForUpdate() {
    if (refreshing) return;
    if (!pendingReload && !(await betrifftDieseSeite())) return;
    if (refreshing) return;
    pendingReload = true;
    versucheNeuLaden();
    if (pendingReload && !refreshing && !sicherUhr) sicherUhr = window.setInterval(versucheNeuLaden, SICHER_PRUEFEN_MS);
  }

  // Jede Datei trägt den Abdruck ihres Inhalts in der Adresse (?v=,
  // seiten-bauen.mjs). Verlangt die neue Seite nur Dateien, die hier schon
  // geladen sind, ist diese Seite schon die neue. Im Zweifel: ja.
  async function betrifftDieseSeite() {
    try {
      const muster = /(?:src|href)="([^"]+\?v=[^"]+)"/g;
      const antwort = await fetch(window.location.pathname, { cache: "no-store" });
      if (!antwort.ok) return true;
      const neue = [...(await antwort.text()).matchAll(muster)].map((t) => t[1]);
      const hier = new Set([...document.querySelectorAll("script[src], link[href]")].map((n) => n.getAttribute("src") || n.getAttribute("href")));
      return !neue.length || neue.some((datei) => !hier.has(datei));
    } catch { return true; }
  }

  function versucheNeuLaden() {
    if (!pendingReload || refreshing) return;
    if (appBusy() || speichertGerade()) return;
    if (document.visibilityState !== "hidden" && stoertSichtbar()) return;
    neuLaden();
  }

  // Ist diese Seite zum Rahmen des Vollbilds geworden (vollbild.js), lädt
  // die Seite darin selbst neu – sie hat ihr eigenes pwa.js. Hier oben neu
  // zu laden, beendete das Vollbild.
  function neuLaden() {
    if (window.LernappVollbild?.rahmen?.()) return false;
    refreshing = true;
    if (sicherUhr) window.clearInterval(sicherUhr);
    try {
      sessionStorage.setItem(NEU_GELADEN_KEY, "1");
      if (window.scrollY > 0) sessionStorage.setItem(OBEN_KEY, `${window.location.pathname} ${Math.round(window.scrollY)}`);
    } catch { /* privater Modus */ }
    window.location.reload();
    return true;
  }
  document.addEventListener("visibilitychange", versucheNeuLaden);
  window.addEventListener("pagehide", versucheNeuLaden);

  // Nach dem Neuladen ein Wort, warum der Bildschirm eben neu kam.
  function zeigeNeuGeladen() {
    let war = false;
    try { war = sessionStorage.getItem(NEU_GELADEN_KEY) === "1"; sessionStorage.removeItem(NEU_GELADEN_KEY); } catch { /* privater Modus */ }
    if (!war || !document.body) return;
    const hinweis = document.createElement("div");
    hinweis.className = "pwa-neu";
    hinweis.setAttribute("role", "status");
    hinweis.textContent = "Neue Version geladen";
    document.body.append(hinweis);
    window.setTimeout(() => hinweis.remove(), 2600);
  }
  // … und dieselbe Stelle wie vorher, sobald die Seite wieder so lang ist
  // (das Regal füllt sich erst nach und nach) – ausser, jemand rollt schon.
  function rolleZurueck() {
    let merk = "";
    try { merk = sessionStorage.getItem(OBEN_KEY) || ""; sessionStorage.removeItem(OBEN_KEY); } catch { /* privater Modus */ }
    const [seite, oben] = merk.split(" ");
    const ziel = seite === window.location.pathname ? Number(oben) || 0 : 0;
    if (!ziel) return;
    let selbst = false;
    ["pointerdown", "touchmove", "wheel", "keydown"].forEach((typ) => {
      window.addEventListener(typ, () => { selbst = true; }, { capture: true, passive: true, once: true });
    });
    const bis = Date.now() + 8000;
    const uhr = window.setInterval(() => {
      const geht = document.documentElement.scrollHeight - window.innerHeight >= ziel;
      if (geht && !selbst) window.scrollTo({ top: ziel, behavior: "instant" });
      if (geht || selbst || Date.now() > bis) window.clearInterval(uhr);
    }, 100);
  }
  rolleZurueck();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", zeigeNeuGeladen, { once: true });
  else zeigeNeuGeladen();

  function activateWaitingWorker(registration) {
    if (registration.waiting) {
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    }
  }

  function watchForWorkerUpdates(registration) {
    activateWaitingWorker(registration);
    registration.addEventListener("updatefound", () => {
      const installingWorker = registration.installing;
      if (!installingWorker) return;

      installingWorker.addEventListener("statechange", () => {
        if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
          installingWorker.postMessage({ type: "SKIP_WAITING" });
        }
      });
    });
  }

  function checkForUpdates(registration) {
    if (refreshing) return;
    const now = Date.now();
    if (now - lastUpdateCheck < UPDATE_CHECK_INTERVAL) return;

    lastUpdateCheck = now;
    registration.update().then(() => activateWaitingWorker(registration)).catch(() => {});
  }

  // ---------------------------------------------------------------------------
  // Auf den Startbildschirm
  // ---------------------------------------------------------------------------
  // Chrome und Edge (Android wie Desktop) melden mit beforeinstallprompt, dass
  // die App installierbar ist – und zeigen ohne unser Zutun irgendwann eine
  // eigene Leiste. Wir fangen das Ereignis ab und heben es auf: der Vorschlag
  // soll erst kommen, wenn das Kind seinen ersten Wagenschritt geschafft hat,
  // nicht beim ersten Öffnen einer fremden Seite. Safari auf dem iPhone kennt
  // das Ereignis nicht; dort bleibt nur die Anleitung "Teilen → Zum
  // Home-Bildschirm". Wer den Link aus Instagram oder Facebook öffnet, sitzt
  // in deren eingebautem Browser, und der kann das gar nicht – dann heisst der
  // erste Schritt: in Safari öffnen.
  const INSTALL_HINT_KEY = "mini.install.hinweis";
  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    try { localStorage.setItem(INSTALL_HINT_KEY, "installiert"); } catch { /* privater Modus */ }
  });

  function installPlatform() {
    const ua = navigator.userAgent || "";
    // iPadOS meldet sich seit Version 13 als Mac – mit Touch verrät es sich.
    const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (ios) {
      // Die eingebauten Browser von Instagram, Facebook, Messenger, LinkedIn.
      if (/Instagram|FBAN|FBAV|FB_IAB|Messenger|LinkedInApp/i.test(ua)) return "ios-inapp";
      // Chrome und Firefox auf iOS können auch nicht installieren – nur Safari.
      if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return "ios-anderer-browser";
      return "ios-safari";
    }
    if (deferredInstallPrompt) return "prompt";
    return "keine";
  }

  function installHintState() {
    try { return localStorage.getItem(INSTALL_HINT_KEY) || ""; } catch { return ""; }
  }

  /*
   * Für game-shell.js: «Noch einmal» getippt. Wartet eine neue Fassung und
   * ist nichts unterwegs, lädt die Seite jetzt neu statt eine Runde zu
   * beginnen – und sagt true. Sonst false, und die Runde beginnt wie immer.
   */
  window.LernappUpdate = {
    wartet: () => pendingReload && !refreshing,
    uebernimm() {
      if (!pendingReload || refreshing || speichertGerade()) return false;
      return neuLaden();
    },
  };

  window.LernappInstall = {
    isStandalone: isStandaloneMode,
    // Ob ein Hinweis überhaupt Sinn hat: nicht installiert, nicht schon
    // gezeigt, und auf einer Plattform, für die wir etwas zu sagen haben.
    hintWanted() {
      if (isStandaloneMode()) return false;
      if (installHintState()) return false;
      return installPlatform() !== "keine";
    },
    platform: installPlatform,
    markHintShown() {
      try { localStorage.setItem(INSTALL_HINT_KEY, "gezeigt"); } catch { /* privater Modus */ }
    },
    canPrompt: () => Boolean(deferredInstallPrompt),
    // Löst den Dialog des Browsers aus. Geht nur einmal je aufgehobenem
    // Ereignis – danach ist es verbraucht, ob angenommen oder nicht.
    async prompt() {
      const event = deferredInstallPrompt;
      if (!event) return "unmoeglich";
      deferredInstallPrompt = null;
      try {
        event.prompt();
        const choice = await event.userChoice;
        return choice && choice.outcome === "accepted" ? "angenommen" : "abgelehnt";
      } catch {
        return "unmoeglich";
      }
    },
  };

  if ("serviceWorker" in navigator) {
    // Neu ist die Fassung, wenn vorher schon eine da war: Sie bediente diese
    // Seite (hasController) – oder es gab sie, und die Seite kam an ihr vorbei
    // (Umschalt-Neuladen). Nur die allererste Installation ist keine neue.
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hasController || (bekannterWorker && bekannterWorker !== navigator.serviceWorker.controller)) reloadForUpdate();
      hasController = true;
    });

    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "APP_UPDATED") {
        reloadForUpdate();
      }
    });

    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./", updateViaCache: "none" }).then((registration) => {
        bekannterWorker = registration.active || null;
        watchForWorkerUpdates(registration);
        checkForUpdates(registration);
        window.addEventListener("pageshow", () => checkForUpdates(registration));
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") checkForUpdates(registration);
        });
        window.setInterval(() => {
          if (document.visibilityState === "visible") checkForUpdates(registration);
        }, UPDATE_POLL_MS);
      }).catch(() => {});
    });
  }
})();
