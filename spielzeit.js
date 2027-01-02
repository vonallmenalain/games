/*
 * spielzeit.js – Wer wie lange ein Spiel ohne Bestenliste spielt, für den
 * Adminbereich.
 * ---------------------------------------------------------------------------
 * Die eigenen Spiele (mini-games.js, EIGENE_SPIELE) und die zu zweit und zu
 * viert (ZWEI_SPIELER) haben keine Bestenliste. Darum schreiben sie auch keine
 * Runde (miniRunden) und keinen Zettel (amSpielen): Bis zum 2. Januar 2027
 * stand im Adminbereich nirgends, dass sie jemand spielt.
 *
 * Jetzt schreibt jede Partie und jeder Besuch einen Eintrag in die Realtime
 * Database (database.rules.json), und nur der Admin kann ihn lesen:
 *
 *   spielzeit/<kennung>-<zufall>
 *     kennung, name     wer
 *     spiel             welches (mini-games.js: himmelszauber, schach …)
 *     art               allein | computer | duell
 *     mit               im Duell: wie das Gegenüber heisst
 *     turnier           aus welchem Turnier (?turnier=…)
 *     ms                wie lange gespielt wurde
 *     lebt              wann zuletzt – die Uhr des Servers
 *     fertig            true: gerade nicht (Partie zu Ende, Seite zu)
 *
 * Die Startseite, der Wochencup und die Turnierseite lesen ihn nicht und
 * könnten es auch nicht: Dort steht weiter nirgends, wer das gerade spielt.
 * Der Adminbereich zeigt es in der Aktivität (admin.js, aktivBesuche) – live
 * und danach als Runde, auch wenn im Turnier «Live» abgeschaltet ist
 * (ohneLive).
 *
 * Was ein Eintrag ist:
 *
 *   ein eigenes Spiel     ein Besuch: von der Seite auf bis zur Seite zu. Er
 *   (data-spielzeit am    beginnt von selbst, ohne dass das Spiel etwas davon
 *   <body>)               weiss. Wer nach höchstens BESUCH_PAUSE_MS wieder da
 *                         ist, macht denselben Besuch weiter
 *   zu zweit, zu viert    eine Partie: zwei.js sagt, welche (partie) und wann
 *                         keine mehr läuft (halt)
 *
 * Gezählt wird nur, solange die Seite zu sehen ist und in den letzten RUHE_MS
 * jemand etwas berührt hat – ein Tablet, das offen liegen bleibt, spielt
 * nicht. Unter MIND_MS geht nichts hinaus: Wer nur kurz hineinschaut, hat
 * nicht gespielt. Geschrieben wird beim Beginn, alle SENDEN_MS und am Schluss;
 * ohne Netz eben nicht, das Spiel merkt nichts davon.
 *
 * Nicht gezählt wird, was aus dem Adminbereich ausprobiert wird (?von=admin).
 * Und auf dem eigenen Rechner geht nie etwas in die echte Datenbank – nur,
 * wenn die Prüfung eine eigene angibt (window.__spielzeitTest).
 */
(() => {
  "use strict";

  const DATENBANK = "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app";
  const TAKT_MS = 2500;
  const SENDEN_MS = 20 * 1000;
  const MIND_MS = 5 * 1000;
  const RUHE_MS = 5 * 60 * 1000;
  const BESUCH_PAUSE_MS = 5 * 60 * 1000;
  // Eine Partie lässt sich nach einer Pause fertig spielen.
  const PARTIE_PAUSE_MS = 30 * 60 * 1000;
  // Mehr lassen die Regeln je Eintrag nicht zu.
  const HOECHST_MS = 12 * 60 * 60 * 1000;
  // Dieselben wie in mini-games.js – die eigenen Spiele laden es nicht.
  const NAME_KEY = "mini.name";
  const ID_KEY = "mini.id";
  const KENNUNG = /^mini_[A-Za-z0-9_-]{8,48}$/;
  // Der letzte Eintrag dieses Tabs: Nach dem Neuladen geht er weiter.
  const MERK_KEY = "spielzeit.zuletzt";

  const adresse = (() => { try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(); } })();
  const TURNIER = /^[a-z0-9-]{6,48}$/.test(adresse.get("turnier") || "") ? adresse.get("turnier") : "";
  const lokal = /^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)/.test(window.location.hostname) || window.location.protocol === "file:";
  const ziel = (() => {
    if (!lokal) return DATENBANK;
    const eigene = String(window.__spielzeitTest?.datenbank || "");
    return /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(eigene) ? eigene : "";
  })();
  const aus = !ziel || adresse.get("von") === "admin";

  const zufall = (laenge) => {
    const zeichen = "abcdefghijklmnopqrstuvwxyz0123456789";
    const zahlen = new Uint8Array(laenge);
    window.crypto.getRandomValues(zahlen);
    return [...zahlen].map((z) => zeichen[z % zeichen.length]).join("");
  };

  function kennung() {
    const mini = window.LernappMini?.kennung?.();
    if (KENNUNG.test(mini || "")) return mini;
    try {
      const gemerkt = localStorage.getItem(ID_KEY) || "";
      if (KENNUNG.test(gemerkt)) return gemerkt;
      const frisch = `mini_${zufall(12)}`;
      localStorage.setItem(ID_KEY, frisch);
      return frisch;
    } catch { return ""; }
  }
  function name() {
    let wer = window.LernappMini?.name?.() || "";
    if (!wer) { try { wer = localStorage.getItem(NAME_KEY) || ""; } catch { /* privates Fenster */ } }
    return wer.replace(/\s+/g, " ").trim().slice(0, 24) || "Ohne Namen";
  }

  const lies = () => { try { return JSON.parse(sessionStorage.getItem(MERK_KEY) || "null"); } catch { return null; } };
  const merke = (e) => { try { sessionStorage.setItem(MERK_KEY, JSON.stringify({ schluessel: e.schluessel, id: e.id, ms: Math.round(e.ms), zuletzt: e.zuletzt })); } catch { /* dann beginnt nach dem Neuladen ein neuer */ } };

  // Was gerade läuft: { schluessel, id, spiel, art, mit, pauseMs, ms, zuletzt
  // (wann zuletzt gezählt wurde), gesendetMs, offen (draussen steht: läuft) }.
  let jetzt = null;
  let uhrMs = performance.now();
  let eingabeMs = performance.now();

  const spieltGerade = () => document.visibilityState === "visible" && performance.now() - eingabeMs < RUHE_MS;

  function sende(e, fertig) {
    const wer = kennung();
    if (!wer || e.ms < MIND_MS) return;
    if (!e.id) e.id = `${wer}-${zufall(12)}`;
    e.gesendetMs = performance.now();
    e.offen = !fertig;
    merke(e);
    const daten = {
      kennung: e.id.slice(0, e.id.lastIndexOf("-")), name: name(), spiel: e.spiel, art: e.art,
      ms: Math.min(HOECHST_MS, Math.round(e.ms)), lebt: { ".sv": "timestamp" }, fertig,
      ...(e.mit ? { mit: e.mit } : {}),
      ...(TURNIER ? { turnier: TURNIER } : {}),
    };
    // keepalive: auch, wenn die Seite gerade zugeht. Immer der ganze Eintrag –
    // ging einer verloren, steht mit dem nächsten trotzdem alles da.
    fetch(`${ziel}/spielzeit/${e.id}.json?print=silent${window.__spielzeitTest?.frage || ""}`, { method: "PATCH", body: JSON.stringify(daten), keepalive: true }).catch(() => {});
  }

  // Die Zeit seit dem letzten Mal dazu – nie mehr als zwei Takte: Wer das
  // Tablet zuklappt, spielt nicht weiter.
  function zaehle() {
    const her = performance.now() - uhrMs;
    uhrMs = performance.now();
    if (!jetzt || !spieltGerade()) return;
    // Nach einer langen Pause ist es ein neuer Eintrag.
    if (Date.now() - jetzt.zuletzt > jetzt.pauseMs) Object.assign(jetzt, { id: "", ms: 0, gesendetMs: 0, offen: false });
    jetzt.ms += Math.min(her, 2 * TAKT_MS);
    jetzt.zuletzt = Date.now();
  }

  function takt() {
    zaehle();
    if (!jetzt) return;
    if (!spieltGerade()) {
      if (jetzt.offen) sende(jetzt, true);
      return;
    }
    if (!jetzt.offen || performance.now() - jetzt.gesendetMs >= SENDEN_MS) sende(jetzt, false);
  }

  function halt() {
    if (!jetzt) return;
    zaehle();
    const e = jetzt;
    jetzt = null;
    sende(e, true);
  }

  /*
   * Es läuft eine Partie (schluessel: welche – dieselbe noch einmal zu melden,
   * ändert nichts, ausser dem Namen des Gegenübers). Eine andere beendet die
   * davor.
   */
  function partie({ schluessel, spiel, art, mit = "", pauseMs = PARTIE_PAUSE_MS }) {
    if (aus || !spiel) return;
    const wer = String(mit || "").slice(0, 24);
    if (jetzt?.schluessel === schluessel) { jetzt.mit = wer || jetzt.mit; return; }
    halt();
    const alt = lies();
    const weiter = alt?.schluessel === schluessel && Date.now() - alt.zuletzt <= pauseMs && alt.id.startsWith(`${kennung()}-`);
    uhrMs = performance.now();
    eingabeMs = performance.now();
    jetzt = { schluessel, spiel, art, mit: wer, pauseMs, id: weiter ? alt.id : "", ms: weiter ? alt.ms : 0, zuletzt: Date.now(), gesendetMs: 0, offen: false };
  }

  window.LernappSpielzeit = { partie, halt };
  if (aus) return;

  ["pointerdown", "pointermove", "keydown", "touchmove"].forEach((art) => window.addEventListener(art, () => { eingabeMs = performance.now(); }, { capture: true, passive: true }));
  // Weg (Tablet zu, andere App, Seite zu): gleich sagen, nicht erst, wenn der
  // Eintrag alt ist. Zurück: Die Zeit dazwischen zählt nicht.
  const weg = () => {
    if (!jetzt) return;
    const her = performance.now() - uhrMs;
    uhrMs = performance.now();
    if (performance.now() - eingabeMs < RUHE_MS && her <= 2 * TAKT_MS) { jetzt.ms += her; jetzt.zuletzt = Date.now(); }
    if (jetzt.offen || !jetzt.gesendetMs) sende(jetzt, true);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") { weg(); return; }
    uhrMs = performance.now();
    eingabeMs = performance.now();
  });
  window.addEventListener("pagehide", weg);
  window.setInterval(takt, TAKT_MS);

  // Ein eigenes Spiel: Der Besuch beginnt mit der Seite.
  const eigenes = document.body?.dataset?.spielzeit || "";
  if (eigenes) partie({ schluessel: `besuch-${eigenes}`, spiel: eigenes, art: "allein", pauseMs: BESUCH_PAUSE_MS });
})();
