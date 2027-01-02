/*
 * admin-version.js – Welche Version der Adminbereich gerade zeigt, und wie er
 * von selbst zur neuesten kommt.
 * ---------------------------------------------------------------------------
 * Oben im Adminbereich steht, was geladen ist: der Pull Request, der Commit
 * und wann gebaut wurde. netlify/build.mjs schreibt es beim Bauen in die Seite
 * (<body data-version="…">); lokal steht dort nichts.
 *
 * Der Service Worker bedient den Adminbereich nicht, und pwa.js lädt er nicht
 * – eine neue Version sieht er darum selbst: Solange er zu sehen ist, fragt er
 * jede Minute nach /version.json (gut hundert Byte, kein Lesevorgang in der
 * Datenbank), und gleich, wenn jemand zu ihm zurückkommt. Steht dort ein
 * anderer Commit, lädt er neu, ohne dass jemand etwas tippt – aber erst, wenn
 * es nichts zerstört:
 *
 *   nie        solange ein Formular offen ist, etwas ausgewählt oder in einem
 *              Fenster etwas geändert ist, oder die Datenbank noch schreibt
 *   nach Ruhe  sonst: 10 Sekunden ohne Maus, Finger und Taste – steht ein
 *              Fenster offen (ein Spieler, ein Spiel) oder die Anmeldung,
 *              2 Minuten
 *   sofort     wenn die Seite aus dem Blick ist
 *
 * Danach steht alles wieder da wie vorher: die offenen Bereiche und Filter
 * (admin.js, ansicht), das Fenster, die Stelle auf der Seite.
 */
(() => {
  "use strict";

  if (document.body?.dataset?.page !== "admin") return;

  const REPO = "https://github.com/vonallmenalain/games";
  const FRAGEN_MS = 60 * 1000;
  const SICHER_PRUEFEN_MS = 2000;
  const RUHE_MS = 10 * 1000;
  const RUHE_FELD_MS = 60 * 1000;
  const RUHE_FENSTER_MS = 2 * 60 * 1000;
  // So lange nach dem letzten Schreiben: Eine Handlung schreibt oft mehrmals
  // nacheinander (zusammenführen, umbenennen).
  const NACH_SCHREIBEN_MS = 5000;
  // Kommt nach dem Neuladen wieder dieselbe alte Seite, wird so bald nicht
  // noch einmal geladen.
  const NICHT_GLEICH_WIEDER_MS = 5 * 60 * 1000;
  const MERK_KEY = "mini.admin.version";

  // Was hier geladen ist: { commit, pr, titel, vorschau, zeitMs } oder null.
  const diese = (() => {
    try {
      const d = JSON.parse(document.body.dataset.version || "null");
      return d && typeof d === "object" ? d : null;
    } catch { return null; }
  })();

  let wartet = null;       // die neue Version, { commit, pr }
  let beruehrt = Date.now();
  let gerollt = false;     // jemand hat selbst etwas angefasst (rolleZurueck)
  let laeuft = 0;          // so viele Schreibvorgänge sind unterwegs
  let geschrieben = 0;
  let uhr = 0;
  let refreshing = false;
  let fensterOffen = () => null;
  const zeilen = new Set();

  // ---------------------------------------------------------------------------
  // Die Zeile im Kopf
  // ---------------------------------------------------------------------------
  function el(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }
  function verweis(text, href, worum) {
    const a = el("a", "adm-version-link", text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    if (worum) a.title = worum;
    return a;
  }
  function gebaut(ms) {
    try {
      return new Date(ms).toLocaleString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch { return ""; }
  }

  function fuelle(zeile) {
    const teile = [];
    if (!diese || !(diese.commit || diese.pr)) teile.push("unbekannt (nicht auf Netlify gebaut)");
    else {
      if (/^\d+$/.test(diese.pr || "")) teile.push(verweis(`#${diese.pr}`, `${REPO}/pull/${diese.pr}`, diese.titel));
      if (/^[0-9a-f]{7,40}$/.test(diese.commit || "")) teile.push(verweis(diese.commit.slice(0, 7), `${REPO}/commit/${diese.commit}`, diese.titel));
      const wann = Number(diese.zeitMs) ? gebaut(Number(diese.zeitMs)) : "";
      if (wann) teile.push(`gebaut ${wann}`);
    }
    zeile.replaceChildren(`${diese?.vorschau ? "Vorschau" : "Version"} `);
    teile.forEach((teil, i) => zeile.append(...(i ? [" · ", teil] : [teil])));
    if (wartet) zeile.append(el("span", "adm-version-neu", `${wartet.pr ? `#${wartet.pr}` : "Eine neue Version"} ist da – lädt von selbst, sobald nichts offen ist`));
  }

  // ---------------------------------------------------------------------------
  // Ob jetzt ein guter Moment ist
  // ---------------------------------------------------------------------------
  // Was in der Hand ist und mit dem Neuladen weg wäre.
  const ANGEFANGEN = [
    ".ist-formular", "form.adm-turnier-form",   // ein Turnier, eine Spielrunde
    ".adm-woche-editor",                        // Spiele, Bonus, Reihenfolge einer Woche
    ".adm-merk-leiste:not([hidden])",           // Namen zum Zusammenführen
    ".adm-sp-sammel:not([hidden])",             // ausgewählte Spiele
    "dialog[open]",
  ].join(", ");
  const getippt = new Set();
  const FELD = /^(INPUT|TEXTAREA|SELECT)$/;

  function angefangen() {
    if (document.querySelector(ANGEFANGEN)) return true;
    for (const feld of getippt) {
      if (!feld.isConnected) getippt.delete(feld);
      // Im Fenster eines Spielers oder Spiels (die Notiz, ein Haken beim
      // Löschen) und bei der Anmeldung. Eine Auswahlliste speichert sofort,
      // und Suche und Filter daneben merkt sich admin.js.
      else if (feld.tagName !== "SELECT" && feld.closest(".adm-dash-huelle")) return true;
      else if (feld.value && feld.closest(".adm-anmeldung")) return true;
    }
    return false;
  }

  function guterMoment() {
    if (laeuft || Date.now() - geschrieben < NACH_SCHREIBEN_MS) return false;
    if (angefangen()) return false;
    const ruhe = Date.now() - beruehrt;
    // Die Anmeldung bei Google geht in einem eigenen Fenster auf – diese
    // Seite wartet so lange, auch wenn sie dabei aus dem Blick ist.
    if (document.querySelector(".adm-anmeldung")) return ruhe >= RUHE_FENSTER_MS;
    if (document.visibilityState === "hidden") return true;
    if (document.querySelector(".adm-dash-huelle")) return ruhe >= RUHE_FENSTER_MS;
    return ruhe >= (FELD.test(document.activeElement?.tagName || "") ? RUHE_FELD_MS : RUHE_MS);
  }

  // Jeder Schreibvorgang zählt, solange er läuft: die Funktionen von cloud.js,
  // und was admin.js selbst schreibt (waehrend).
  function waehrend(arbeit) {
    if (typeof arbeit?.then !== "function") return arbeit;
    laeuft += 1;
    const fertig = () => { laeuft -= 1; geschrieben = Date.now(); };
    arbeit.then(fertig, fertig);
    return arbeit;
  }
  const SCHREIBT = /^(setze|loesche|speichere|merke|benenne|ziehe)|Schreiben$|Loeschen$|Benennen$|Umbenennen$/;
  const cloud = window.MiniCloud;
  Object.keys(cloud || {}).forEach((name) => {
    const echt = cloud[name];
    if (typeof echt !== "function" || !SCHREIBT.test(name)) return;
    try { cloud[name] = function (...was) { return waehrend(echt.apply(this, was)); }; } catch { /* dann schützt die Ruhe */ }
  });

  // ---------------------------------------------------------------------------
  // Fragen und neu laden
  // ---------------------------------------------------------------------------
  const gemerkt = () => {
    try { return JSON.parse(sessionStorage.getItem(MERK_KEY) || "null") || {}; } catch { return {}; }
  };
  const merke = (was) => { try { sessionStorage.setItem(MERK_KEY, JSON.stringify(was)); return true; } catch { return false; } };

  // Das Fenster, in dem sich eine Vorschau anmeldet (admin.js,
  // zeigeVorschauAnmeldung), lebt nur kurz.
  const nurAnmeldung = new URLSearchParams(window.location.search).has("vorschau");
  let fragt = false;
  async function frage() {
    if (!diese?.commit || fragt || refreshing || nurAnmeldung) return;
    fragt = true;
    try {
      const antwort = await fetch("/version.json", { cache: "no-store" });
      const neu = antwort.ok ? await antwort.json() : null;
      if (neu && /^[0-9a-f]{7,40}$/.test(neu.commit || "")) {
        const war = wartet?.commit;
        wartet = neu.commit === diese.commit ? null : { commit: neu.commit, pr: /^\d+$/.test(neu.pr || "") ? neu.pr : "" };
        if (war !== wartet?.commit) zeilen.forEach(fuelle);
      }
    } catch { /* kein Netz: beim nächsten Mal */ }
    fragt = false;
    if (wartet) versuche();
    if (wartet && !uhr && !refreshing) uhr = window.setInterval(versuche, SICHER_PRUEFEN_MS);
    if (!wartet && uhr) { window.clearInterval(uhr); uhr = 0; }
  }

  function versuche() {
    if (!wartet || refreshing || !guterMoment()) return;
    const m = gemerkt();
    if (m.ziel === wartet.commit && Date.now() - (Number(m.wannMs) || 0) < NICHT_GLEICH_WIEDER_MS) return;
    // Ohne Gedächtnis (privater Modus) gäbe es gegen eine Schleife nichts.
    if (!merke({ ziel: wartet.commit, wannMs: Date.now(), neu: true, stelle: stelle(), fenster: fensterOffen() })) return;
    refreshing = true;
    window.location.reload();
  }

  // ---------------------------------------------------------------------------
  // Nach dem Neuladen
  // ---------------------------------------------------------------------------
  const vorher = gemerkt();
  const ebenNeu = Boolean(vorher.neu);
  if (ebenNeu) merke({ ziel: vorher.ziel, wannMs: vorher.wannMs });
  let fensterVorher = ebenNeu && vorher.fenster && typeof vorher.fenster === "object" ? vorher.fenster : null;

  function zeigeNeuGeladen() {
    if (!ebenNeu || (vorher.ziel && diese?.commit !== vorher.ziel)) return;
    const hinweis = el("div", "pwa-neu", `Neue Version geladen${/^\d+$/.test(diese?.pr || "") ? `: #${diese.pr}` : ""}`);
    hinweis.setAttribute("role", "status");
    document.body.append(hinweis);
    window.setTimeout(() => hinweis.remove(), 2600);
  }

  // Wo die Seite steht: der oberste Bereich im Bild, und wie weit oben er
  // beginnt. Die Höhe der Seite darüber ändert sich (der Kopf, die Aktivität),
  // der Bereich nicht.
  const oberkante = (bereich) => Math.round(bereich.getBoundingClientRect().top);
  function stelle() {
    if (!(window.scrollY > 0)) return null;
    const bereich = [...document.querySelectorAll(".adm-seite > section[id]")].find((b) => b.getBoundingClientRect().bottom > 0);
    return bereich ? { id: bereich.id, oben: oberkante(bereich) } : null;
  }

  // Die Bereiche füllen sich nach und nach: dorthin rollen, sobald die Seite
  // lang genug ist – ausser, jemand rollt schon selbst.
  function rolleZurueck() {
    const war = ebenNeu ? vorher.stelle : null;
    if (!war?.id) return;
    const bis = Date.now() + 15 * 1000;
    const suche = window.setInterval(() => {
      const bereich = document.getElementById(war.id);
      const ziel = bereich ? window.scrollY + oberkante(bereich) - (Number(war.oben) || 0) : 0;
      const geht = bereich && document.documentElement.scrollHeight - window.innerHeight >= ziel;
      if (geht && !gerollt) window.scrollTo({ top: ziel, behavior: "instant" });
      if (geht || gerollt || Date.now() > bis) window.clearInterval(suche);
    }, 150);
  }

  ["pointerdown", "pointermove", "touchmove", "wheel", "keydown"].forEach((was) => {
    // Ein pointermove kommt schon, wenn die Seite unter der ruhenden Maus neu
    // erscheint – wer rollen will, tut mehr.
    window.addEventListener(was, () => { beruehrt = Date.now(); if (was !== "pointermove") gerollt = true; }, { capture: true, passive: true });
  });
  document.addEventListener("input", (ereignis) => {
    beruehrt = Date.now();
    if (FELD.test(ereignis.target?.tagName || "")) getippt.add(ereignis.target);
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") frage();
    else versuche();
  });
  window.addEventListener("pageshow", frage);
  window.setInterval(() => { if (document.visibilityState === "visible") frage(); }, FRAGEN_MS);

  zeigeNeuGeladen();
  rolleZurueck();

  window.AdminVersion = {
    // Die Zeile für den Kopf des Adminbereichs (admin.js, zeigeAdmin).
    zeile() {
      const zeile = el("p", "adm-klein adm-version");
      zeilen.clear();
      zeilen.add(zeile);
      fuelle(zeile);
      return zeile;
    },
    waehrend,
    // Womit das offene Fenster nach dem Neuladen wieder aufgeht.
    fenster(welches) { fensterOffen = welches; },
    nimmFenster() {
      const f = fensterVorher;
      fensterVorher = null;
      return f || {};
    },
  };
})();
