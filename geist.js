/*
 * geist.js – Gegen wen man spielt.
 * ---------------------------------------------------------------------------
 * Allein spielt man gegen die Uhr. Packender ist es gegen jemanden: gegen den,
 * der auf Platz 1 steht, und gegen sich selbst, so gut man schon einmal war.
 * Diese Datei holt beide auf die Bühne – als kleine Schalter über der
 * Spielfläche, die zugleich zeigen, wo man gegen sie steht. In den Spielen,
 * in denen die Gegner als Geist im Bild mitfliegen (Lianenschwung,
 * Tunnelflug, Drift-Rennen, Planetenhüpfer, Mondlandung, Schwerkraft-Läufer,
 * Hügelflieger), gibt es einen dritten: Alle – jeder, der in der Hall of
 * Fame steht, im Turnier jeder, der dort mitspielt. Ob die Welt dieselbe
 * ist, spielt keine Rolle: Der Geist fliegt seinen eigenen Weg.
 *
 * Zwei Arten, je nach Spiel:
 *
 *   tempo   Spiele mit fester Zeit (Blätter im Strom, Lianenschwung).
 *           Aufgezeichnet wird, wann jemand wie viele Punkte hatte; beim
 *           nächsten Mal läuft dieser Stand Viertelsekunde für Viertelsekunde
 *           mit. Wer vorne liegt, sieht es sofort, und wer überholt wird, auch.
 *           Der Lianenschwung zeichnet dazu den Weg auf (ort) und zeigt den
 *           Gegner als Geist im Bild – auf seiner festen Strecke an denselben
 *           Lianen.
 *           Ebenso die Spiele ohne Uhr, deren Gegner als Geist im Bild
 *           mitfliegen (Tunnelflug, Drift-Rennen, Planetenhüpfer,
 *           Mondlandung, Schwerkraft-Läufer): Ihr Lauf wird genauso
 *           aufgezeichnet, nur dauert er, solange er eben dauert.
 *   ziel    Spiele ohne Uhr, die beim ersten Fehler enden (Turmbau,
 *           Brückenbauer, Drehscheibe, Fischteich, Kacheln). Dort gibt es
 *           keinen Takt, nur eine Zahl: die Zielmarke. Der Turmbau zieht sie
 *           als Linie über den Turm.
 *
 * Wer auf Platz 1 steht, sagt die Hall of Fame – im Turnier dessen eigene
 * Liste. Die eigene Bestmarke kennt das Gerät: mini-games.js merkt sich den
 * Bestwert, diese Datei den besten Lauf dazu. Derselbe Name auf einem anderen
 * Gerät ist derselbe Spieler – war er dort besser, gilt das, mit dem Lauf von
 * dort (miniGeister). Was angezeigt wird, entscheidet
 * jeder selbst mit den Schaltern: Zu Beginn ist alles aus – das Spiel steht
 * allein da –, und ein Tipp auf einen Schalter blendet seinen Gegner ein. Die
 * Wahl gilt auf diesem Gerät für alle Spiele.
 *
 * Im Turnier kann der Admin beides abschalten (ohneGeist), und eine
 * verdeckte Rangliste verrät auch hier nicht, wer vorne liegt.
 *
 * Woher die Aufzeichnung des Gegners kommt:
 *
 *   Hall of Fame   miniGeister (cloud.js), geschrieben bei jedem Rekord
 *                  (mini-games.js, melde)
 *   Turnier        miniTurniere/<id>/geister, der beste Lauf jedes Spielers
 *                  in diesem Turnier (turnier.js, ergebnis)
 *   eigene         localStorage – auch ohne Namen und ohne Netz; war ein
 *                  anderes Gerät unter demselben Namen besser, miniGeister
 *
 * Gibt es zum Gegner keine Aufzeichnung (eine Bestzahl von früher), steht er
 * als Zielmarke da: seine Zahl, ohne Takt.
 *
 * Zuschauen: Der beste Lauf jedes Spielers in der Hall of Fame und in einem
 * Turnier lässt sich ganz anschauen (der ▶ in der Liste, mini-games.js). Die
 * Spielseite kommt dann mit ?zuschauen=<spieler> (und &aus=<turnier>) und
 * spielt den Lauf in seiner eigenen Welt ab: Die Aufzeichnung trägt die Saat,
 * mit der die Welt gewürfelt war (zufall.js), und das Spiel stellt seine Figur
 * Bild für Bild dorthin, wo sie damals war (zuschauer).
 *
 * Die Spiele ohne Figur im Bild (Turmbau, Brückenbauer, Heizer …) zeichnen
 * dafür ihre Züge auf (zuege): dieselben, die sie im Multiplayer melden
 * (live-spiel.js, zug), mit der Zeit seit dem Start. Beim Anschauen baut das
 * Spiel sie nach – genau so, wie es im Multiplayer dem zuschaut, der noch
 * spielt.
 */
(() => {
  "use strict";

  const mini = () => window.LernappMini || null;
  const cloud = () => window.MiniCloud || null;
  const kids = () => window.LernappKids || null;
  // Das Turnier, aber nur, wenn diese Seite in einem gespielt wird.
  const turnier = () => (window.LernappTurnier?.aufSpielseite?.() ? window.LernappTurnier : null);
  // Eine Runde eines Live-Abends (live-spiel.js): Dort spielt man gegen die,
  // die gerade mitspielen – die Schalter für Platz 1 und Bestmarke stehen
  // nicht da, und wo die eigene Figur ist, geht an den Live-Abend.
  const live = () => (window.LernappLiveSpiel?.aktiv?.() ? window.LernappLiveSpiel : null);
  // Wer zuschaut, bekommt Ort und Züge der laufenden Runde (Live mitschauen:
  // senden, weiter unten).
  const sender = () => mitschauenApi;

  // Die Fassung der Aufzeichnung. Ändert sich, was in einer steht, zählt sie
  // hoch – und die alten verschwinden von selbst aus dem Bild (cloud.js,
  // geister fragt nach genau dieser Fassung).
  const LEVEL = "t1";
  // Dreissig Proben je Sekunde – so oft wie beim Live-Zuschauen. Mit vier
  // (bis Oktober 2026) lief die Wiedergabe eckig, mit zehn lag über einem
  // kurzen Haken oder einem Aufprall noch eine Zehntelsekunde Sehne.
  const TAKT_MS = 33;
  // Sechs Minuten. Die Runden mit Uhr dauern höchstens zwei; die ohne Uhr
  // (Mondlandung, Schwerkraft-Läufer …) auch bei den Besten selten länger.
  // Was zu lang für die Datenbank ist, verdichtet packe() – die Eingabe
  // zuletzt.
  const PROBEN_MAX = Math.ceil((6 * 60 * 1000) / TAKT_MS);
  const BAHN_MAX = 12000;
  // Über wie viel Zeit je Seite die Beschleunigung beim Zuschauen geschätzt
  // wird (stand, ab) – für Spiele, die zeigen wollen, wann ein Triebwerk
  // brannte. Länger als der Takt, sonst zitterte sie.
  const AB_MS = 250;
  // Wie weit die Kurve hinter der letzten Probe in ihrer Richtung weitergeht,
  // wenn die nächste noch fehlt (nur im Multiplayer, live-spiel.js).
  const VORAUS_MS = 250;
  // Bis Oktober 2026 «mini.gegner», mit allem an, bis jemand abschaltete. Der
  // neue Name lässt alle neu beginnen: alles aus.
  const WAHL_KEY = "mini.geister";
  const LAUF_KEY = "mini.lauf";
  // Gold für Platz 1, Hellblau für die eigene Bestmarke, Flieder für alle
  // anderen – im Bild der Spiele dieselben Farben wie auf den Schaltern.
  const FARBE = { erster: "#ffd23f", eigen: "#8fd3ff", alle: "#d9c7ff" };
  // So viele Geister höchstens unter «Alle» – mehr sähe niemand mehr.
  const ALLE_MAX = 20;
  // Die Züge eines Laufs (zuege): höchstens so viele. Die Lage dazwischen (die
  // Lok im Zahlengleis, während sie geschoben wird) höchstens fünfmal je
  // Sekunde – sie ist Zierde, die Züge sind der Lauf.
  const ZUEGE_MAX = 4000;
  const LAGE_MS = 200;

  const clamp = (wert, min, max) => Math.max(min, Math.min(max, wert));

  function el(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }

  function zeichen(pfad, klasse) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", klasse);
    const weg = document.createElementNS(NS, "path");
    weg.setAttribute("d", pfad);
    svg.append(weg);
    return svg;
  }
  const KRONE = "M3 18.5h18l-1.6-10.2-4.6 4.3L12 5l-2.8 7.6-4.6-4.3z";
  const STERN = "M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z";
  const HAKEN = "M5 12.5l4.5 4.5L19 7.5";
  const LEUTE = "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm7.5 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20c0-3.6 2.9-6.2 6.5-6.2s6.5 2.6 6.5 6.2zm14.5 0c0-2-.6-3.8-1.7-5.1.5-.1 1-.2 1.6-.2 3 0 5.1 2.2 5.1 5.3z";

  // Etwas, das scheitern darf, ohne die Runde mitzunehmen.
  const vielleicht = (frage) => Promise.resolve().then(frage).catch((fehler) => {
    console.warn("Der Gegner war nicht zu haben", fehler);
    return null;
  });

  // ---------------------------------------------------------------------------
  // Auf dem Gerät: die Wahl und der eigene beste Lauf
  // ---------------------------------------------------------------------------
  function liesJson(schluessel) {
    try {
      const roh = JSON.parse(localStorage.getItem(schluessel) || "null");
      return roh && typeof roh === "object" ? roh : {};
    } catch { return {}; }
  }

  function schreibeJson(schluessel, wert) {
    try { localStorage.setItem(schluessel, JSON.stringify(wert)); } catch { /* privater Modus */ }
  }

  // Alle aus, bis jemand einen einschaltet.
  function wahl() {
    const w = liesJson(WAHL_KEY);
    return { erster: w.erster === true, eigen: w.eigen === true, alle: w.alle === true };
  }

  function setzeWahl(art, an) {
    const w = wahl();
    w[art] = Boolean(an);
    schreibeJson(WAHL_KEY, w);
  }

  // Der eigene beste Lauf: die Zahl, und in Spielen mit Uhr die Aufzeichnung
  // dazu (sonst leer). Er steht auf dem Gerät, auch wenn nie ein Name
  // eingetragen wurde – dann kennt ihn mini-games.js nicht. Ein Lauf aus
  // einer anderen Fassung des Spiels zählt nicht: Seine Zahl hiess damals
  // etwas anderes.
  //
  // Und einer, der höher ist als das, was der Server für dieses Gerät kennt
  // (mini-games.js, gleicheAb), ist keiner mehr: Der Admin hat den Eintrag
  // gelöscht. Nur ein Lauf, der schon vor dieser Auskunft dastand – einer von
  // eben, dessen Zahl noch unterwegs ist, bleibt.
  function eigenerLauf(spiel, fassung = LEVEL) {
    const alle = liesJson(LAUF_KEY);
    const lauf = alle[spiel];
    const punkte = Math.round(Number(lauf?.punkte) || 0);
    if (!(punkte > 0) || (lauf.level || LEVEL) !== fassung) return null;
    const server = mini()?.bestwertAbgeglichen?.(spiel);
    if (server && punkte > server.punkte && (Number(lauf.ms) || 0) <= server.ms) {
      delete alle[spiel];
      schreibeJson(LAUF_KEY, alle);
      return null;
    }
    return { punkte, bahn: typeof lauf.bahn === "string" ? lauf.bahn : "" };
  }

  function merkeLauf(spiel, punkte, bahn, fassung = LEVEL) {
    const alle = liesJson(LAUF_KEY);
    alle[spiel] = { punkte, bahn, level: fassung, ms: Date.now() };
    schreibeJson(LAUF_KEY, alle);
  }

  // ---------------------------------------------------------------------------
  // Der Lauf von eben: gleich nach der Runde anschauen
  // ---------------------------------------------------------------------------
  /*
   * Auf der Tafel am Schluss (game-shell.js, showResult) steht neben «Noch
   * einmal» und dem Pokal ein dritter Knopf: Replay. Er merkt sich den Lauf
   * der Runde, die eben zu Ende ging, in diesem Tab (sessionStorage) und
   * öffnet dieselbe Spielseite mit ?zuschauen=@eben. Dort spielt ihn der
   * zuschauer ab wie einen aus der Hall of Fame – derselbe Weg, dieselbe
   * Welt aus der Saat –, nur kommt der Lauf nicht aus der Datenbank, sondern
   * von hier: auch ohne Namen, ohne Rekord und ohne Netz. «Zurück» führt auf
   * die Seite, von der man kam, im Turnier also ins Turnier.
   *
   * Den Knopf gibt es nur, wo sich der Lauf anschauen lässt: in einem Spiel
   * aus ANSEHBAR oder ANSEHBAR_ZUEGE (mini-games.js), in dessen Fassung, mit
   * Saat (ebenAnsehbar).
   */
  const EBEN = "@eben";
  const EBEN_KEY = "mini.eben";

  function ebenAnsehbar(spiel, geist) {
    if (!spiel || typeof geist?.bahn !== "string" || !geist.bahn) return false;
    const art = mini()?.ansehArt?.(spiel);
    if (!art || String(geist.level || "") !== art.fassung) return false;
    try { return ansehbar(geist.bahn, Boolean(art.fest), Boolean(art.zuege)); } catch { return false; }
  }

  // Wohin «Zurück» nach dem Anschauen führt: diese Seite, wie sie jetzt
  // dasteht – ohne das, was ein Zuschauen ausmacht.
  function ebenHerkunft() {
    try {
      const url = new URL(window.location.href);
      ["zuschauen", "aus", "mitschauen", "wer"].forEach((k) => url.searchParams.delete(k));
      return `${url.pathname}${url.search}`;
    } catch { return window.location.pathname || "/"; }
  }

  function ebenAnsehen({ spiel, level, bahn, punkte }) {
    const eintrag = { spiel, level: String(level || ""), bahn, punkte: Math.max(0, Math.round(Number(punkte) || 0)), zurueck: ebenHerkunft() };
    try { sessionStorage.setItem(EBEN_KEY, JSON.stringify(eintrag)); } catch { return false; }
    const adresse = `${window.location.pathname}?zuschauen=${encodeURIComponent(EBEN)}`;
    if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(adresse);
    else window.location.assign(adresse);
    return true;
  }

  function ebenLesen() {
    try {
      const e = JSON.parse(sessionStorage.getItem(EBEN_KEY) || "null");
      if (!e || typeof e.spiel !== "string" || typeof e.bahn !== "string" || !e.bahn) return null;
      // Zurück nur auf eine Seite dieser Adresse.
      const zurueck = typeof e.zurueck === "string" && e.zurueck.startsWith("/") && !e.zurueck.startsWith("//") ? e.zurueck : "";
      return { spiel: e.spiel, level: String(e.level || ""), bahn: e.bahn, punkte: Math.max(0, Math.round(Number(e.punkte) || 0)), zurueck };
    } catch { return null; }
  }

  // ---------------------------------------------------------------------------
  // Live mitschauen: senden
  // ---------------------------------------------------------------------------
  /*
   * Was in einer Runde geschieht, geht im Takt von einer halben Sekunde in
   * die Realtime Database (cloud.js, mitschauenSchreiben) – wer zuschaut,
   * sieht es kurz danach in seinem eigenen Spiel (mitschauer, weiter unten).
   *
   * Wohin (mitschauZiel): Gehört die Runde zu einem Turnier, in dessen
   * Knoten – aber nur, wo das Turnier Zuschauen erlaubt (turnier.js,
   * mitschauenZiel). Ohne Turnier in den der App, wenn der Spieler einen
   * Namen hat. Dazu in jedem Fall sein Zettel (cloud.js, amSpielen): wer was
   * spielt und mit wie vielen Punkten – daran sehen Startseite und
   * Turnierseite, wer gerade spielt, auch wo sich nicht zuschauen lässt.
   * Die Punkte nur, wo die Rangliste nicht verdeckt ist. Nichts geht hinaus
   * im Multiplayer (der hat sein eigenes Zuschauen) und nichts, solange
   * diese Seite selbst zuschaut.
   *
   * Die Proben kommen aus denselben Stellen, die auch den Lauf fürs Replay
   * aufzeichnen: der Ort der Figur dreissigmal je Sekunde (Strom «o», aus
   * fuer) und in den Spielen ohne Figur jeder Zug (Strom «z», aus zuege).
   * Jeder Strom hat seine eigene Uhr – die Zeit seit seinem los() –, und mit
   * jedem Stück geht mit, wie weit sie gerade ist (jo, jz): Daran misst der
   * Zuschauer, wie weit er hinterherläuft.
   *
   * Eine Runde beginnt mit dem ersten los() eines Stroms und setzt den
   * ganzen Knoten neu (neue id, neue Saat, keine Stücke). Ein zweiter Strom
   * derselben Runde (Blätter im Strom zeichnet beide auf) kommt dazu. Fertig
   * ist sie, wenn jeder Strom, der begann, sein ende() hatte. Geschrieben
   * wird nur, solange die Seite im Bild ist.
   *
   * Und nur, wenn jemand zuschaut. Wer zuschaut, meldet sich beim Spieler an
   * (zuschauer/<kennung>, zuschauerHinweis) – bis dahin bleiben die Proben
   * auf dem Gerät. Kommt der erste Zuschauer, geht die Runde von Anfang an
   * hinaus (mitschauenWecken), danach im Takt, bis sie zu Ende ist. Bis
   * Oktober 2026 schickte jedes spielende Gerät zweimal je Sekunde, ob nun
   * jemand zusah oder nicht – sechs Spieler in einem WLAN, und alles andere
   * stand im Stau.
   */
  // Alle halbe Sekunde ein Stück; der Ort darin dreissigmal je Sekunde – so
  // oft wie im Replay (TAKT_MS): Die Realtime Database rechnet nach
  // Datenmenge, nicht nach Anfragen, und ein Zuschauer lädt so um 5 MB je
  // Stunde. Die Züge alle.
  const MITSCHAUEN_MS = 500;
  const MITSCHAUEN_ORT_MS = 30;
  // Der Zettel: so oft «läuft noch» – und mit neuen Punkten so oft höchstens.
  // Wer liest, zählt einen Spieler bis SPIELT_MS ohne Zettel noch als
  // spielend (mini-games.js, zettelLeser).
  const AM_SPIELEN_MS = 15000;
  const AM_SPIELEN_PUNKTE_MS = 5000;
  const spielHier = () => document.body?.dataset?.spiel || "";

  function mitschauZiel() {
    if (zuschauAdresse() || live() || !cloud()?.mitschauenSchreiben) return null;
    // Ohne Namen steht niemand in einer Liste – und schaut ihm auch niemand
    // zu. Erst dann die Kennung: Sie entsteht, wenn sie fehlt.
    const name = mini()?.name?.() || "";
    const kennung = name ? mini()?.kennung?.() || "" : "";
    if (!kennung) return null;
    // schauen: der ganze Lauf geht hinaus; punkte: die Punkte auf dem Zettel.
    if (window.LernappTurnier?.aufSpielseite?.()) {
      const t = window.LernappTurnier.mitschauenZiel?.() || null;
      return t?.id ? { turnier: t.id, kennung, name, schauen: Boolean(t.schauen), punkte: !t.verdeckt } : null;
    }
    return { turnier: "", kennung, name, schauen: true, punkte: true };
  }

  // wach: Die Runde geht hinaus – es schaut jemand zu (oder hat zugeschaut,
  // seit sie begann).
  const mitschauen = { runde: null, ziel: null, teil: 0, puffer: { o: [], z: [] }, uhr: { o: null, z: null }, ortZuletzt: -Infinity, laeuft: new Set(), fertig: new Set(), timer: null, ende: null, zettel: 0, punkte: 0, gemeldet: -1, wach: false };
  let zuschauerJetzt = () => 0;

  // Der Zettel: wer was spielt, mit wie vielen Punkten, und ob noch.
  function zettel(daten, ganz = false) {
    const { turnier, kennung, punkte } = mitschauen.ziel || {};
    if (!kennung) return;
    const mit = { ...daten };
    if (punkte) {
      mit.p = Math.max(0, Math.round(mitschauen.punkte) || 0);
      mitschauen.gemeldet = mit.p;
    }
    mitschauen.zettel = performance.now();
    Promise.resolve(cloud()?.amSpielenSchreiben?.(turnier, kennung, mit, { ganz })).catch(() => {});
  }

  function mitschauenFlush({ zuletzt = false, alles = false } = {}) {
    const r = mitschauen.runde;
    if (!r || !mitschauen.ziel) return;
    const jetzt = performance.now();
    const neuePunkte = mitschauen.ziel.punkte && Math.round(mitschauen.punkte) !== mitschauen.gemeldet;
    if (zuletzt) zettel({ lebt: Date.now(), fertig: true });
    else if (jetzt - mitschauen.zettel > AM_SPIELEN_MS || (neuePunkte && jetzt - mitschauen.zettel > AM_SPIELEN_PUNKTE_MS)) zettel({ lebt: Date.now() });
    if (!mitschauen.ziel.schauen) return;
    // Niemand schaut zu: Die Proben bleiben auf dem Gerät. Kommt jemand,
    // geht alles von Anfang an hinaus (mitschauenWecken).
    if (!mitschauen.wach) {
      if (zuletzt || zuschauerJetzt() === 0) return;
      mitschauenWecken();
      return;
    }
    const { o, z } = mitschauen.puffer;
    const uhr = (art) => {
      const u = mitschauen.uhr[art];
      return u ? Math.round(u.t + (mitschauen.fertig.has(art) ? 0 : jetzt - u.lokal)) : undefined;
    };
    const aenderung = { lebt: Date.now() };
    // Die Saat, falls sie zu Beginn noch nicht feststand.
    if (r.saat === null && r.saatFn) {
      const saat = r.saatFn();
      if (saat !== null) {
        r.saat = saat;
        r.saatFn = null;
        aenderung["runde/saat"] = saat;
      }
    }
    // Höchstens 120 Proben je Stück (die Regeln nehmen eines nur bis 8000
    // Zeichen). Im Takt reicht eines; nach dem Wecken geht alles auf einmal,
    // in so vielen Stücken, wie es braucht.
    let erstes = true;
    while (o.length || z.length || (zuletzt && erstes)) {
      const stueck = { jo: uhr("o"), jz: uhr("z") };
      if (o.length) stueck.o = o.splice(0, 120);
      if (z.length) stueck.z = z.splice(0, 120);
      aenderung[`teile/${mitschauen.teil}`] = JSON.stringify(stueck);
      mitschauen.teil += 1;
      erstes = false;
      if (!alles) break;
    }
    if (zuletzt && mitschauen.ende) aenderung.ende = mitschauen.ende;
    const { turnier, kennung } = mitschauen.ziel;
    Promise.resolve(cloud()?.mitschauenSchreiben?.(turnier, kennung, aenderung)).catch(() => {});
  }

  function mitschauenTakt() {
    if (document.visibilityState !== "visible") return;
    mitschauenFlush();
  }

  // Der erste Zuschauer ist da: die Runde von Anfang an – erst der Knoten
  // (wer, welche Runde, welche Welt), dann alle Proben bis jetzt. Danach
  // geht es im Takt weiter (mitschauenFlush). Ist die Runde schon zu Ende,
  // wartet die Seite des Zuschauers auf die nächste.
  function mitschauenWecken() {
    const r = mitschauen.runde;
    const ziel = mitschauen.ziel;
    if (!r || !ziel?.schauen || mitschauen.wach || mitschauen.ende) return;
    mitschauen.wach = true;
    if (r.saat === null && r.saatFn) {
      const saat = r.saatFn();
      if (saat !== null) {
        r.saat = saat;
        r.saatFn = null;
      }
    }
    const runde = { id: r.id, spiel: r.spiel, start: r.start };
    if (r.saat !== null) runde.saat = r.saat;
    Promise.resolve(cloud()?.mitschauenSchreiben?.(ziel.turnier, ziel.kennung, { name: ziel.name.slice(0, 24), runde, lebt: Date.now() }, { ganz: true }))
      .catch(() => {})
      .then(() => { if (mitschauen.runde === r) mitschauenFlush({ alles: true }); });
  }

  // Wer mitten in der Runde weggeht, spielt nicht mehr – auf der Startseite
  // sofort, nicht erst, wenn sein Zettel alt ist: Der Zettel geht mit. (Wer
  // eine Runde zu Ende spielt, bleibt dort noch eine Weile «zwischen zwei
  // Runden», mini-games.js, zettelLeser.)
  window.addEventListener("pagehide", () => {
    if (!mitschauen.runde || mitschauen.ende) return;
    const { turnier, kennung } = mitschauen.ziel || {};
    if (kennung) Promise.resolve(cloud()?.amSpielenSchreiben?.(turnier, kennung, null, { ganz: true })).catch(() => {});
  });

  /*
   * Wer mir gerade zuschaut: auf der eigenen Spielseite unten links, klein
   * und mit grünem Punkt – «Alain schaut gerade zu». Nicht anklickbar
   * (pointer-events: none), und nur, solange jemand zuschaut. Gehört wird
   * zuschauer/<eigene Kennung> (cloud.js, zuschauerHoeren), wo sich der
   * Beobachtungsmodus anmeldet (mitschauer). Nur mit Namen – ohne schaut
   * niemand zu –, nicht im Multiplayer und nicht, wenn diese Seite selbst
   * zuschaut. Wo ein Spiel unten Knöpfe hat, steht er darüber (styles.css,
   * --gz-unten).
   */
  const ZUSCHAUER_MS = 25000;
  let zuschauerDa = false;
  function zuschauerHinweis() {
    if (zuschauerDa || zuschauAdresse() || live() || !cloud()?.zuschauerHoeren) return;
    const name = mini()?.name?.() || "";
    const kennung = name ? mini()?.kennungFallsDa?.() || "" : "";
    const buehne = document.querySelector(".cm-stage");
    if (!kennung || !buehne) return;
    zuschauerDa = true;
    const box = el("p", "gz-zuschauer");
    box.hidden = true;
    box.setAttribute("aria-live", "polite");
    const text = el("span", "gz-zuschauer-text");
    box.append(el("span", "ar-live-punkt"), text);
    buehne.append(box);
    const gesehen = new Map();
    let knoten = null;
    let zahl = 0;
    zuschauerJetzt = () => zahl;
    const zeige = () => {
      const jetzt = Date.now();
      const namen = new Set();
      let ohne = 0;
      Object.entries(knoten || {}).forEach(([wer, z]) => {
        if (!z || typeof z !== "object" || wer === kennung) return;
        const lebt = Number(z.lebt) || 0;
        const alt = gesehen.get(wer);
        if (!alt || alt.lebt !== lebt) gesehen.set(wer, { lebt, seit: alt ? jetzt : Math.min(jetzt, lebt) });
        if (jetzt - gesehen.get(wer).seit > ZUSCHAUER_MS) return;
        const name = String(z.name || "").trim().slice(0, 24);
        if (name) namen.add(name);
        else ohne += 1;
      });
      // Wer keinen Namen hat, ist «jemand» – mehrere davon «2 weitere».
      const teile = [...namen];
      if (ohne) teile.push(ohne === 1 ? (teile.length ? "jemand" : "Jemand") : `${ohne} ${teile.length ? "weitere" : "Leute"}`);
      const wieViele = namen.size + ohne;
      const satz = wieViele ? `${mini()?.namenListe?.(teile) || teile.join(", ")} ${wieViele === 1 ? "schaut" : "schauen"} gerade zu` : "";
      if (text.textContent !== satz) text.textContent = satz;
      box.hidden = !satz;
      // Der erste Zuschauer weckt die Runde, die gerade läuft.
      zahl = wieViele;
      if (zahl > 0) mitschauenWecken();
    };
    cloud().zuschauerHoeren(kennung, (neu) => { knoten = neu; zeige(); });
    window.setInterval(zeige, 5000);
  }
  // Beim Laden – und, wer erst jetzt einen Namen hat, mit der ersten Runde.
  if (document.readyState === "complete") window.setTimeout(zuschauerHinweis, 0);
  else window.addEventListener("load", zuschauerHinweis, { once: true });

  const mitschauenApi = {
    // Ein Strom beginnt: der erste einer neuen Runde – oder der zweite der
    // laufenden. saatFn: woher die Saat der Welt kommt (zufall.js) – steht
    // sie noch nicht fest, wird beim nächsten Stück noch einmal gefragt.
    los(art, saatFn = null) {
      const frage = () => { try { const s = saatFn?.(); return Number.isInteger(s) && s >= 0 ? s : null; } catch { return null; } };
      const saat = frage();
      const r = mitschauen.runde;
      const dazu = r && mitschauen.ziel && !mitschauen.ende && !mitschauen.laeuft.has(art) && performance.now() - r.lokal < 3000;
      if (dazu) {
        mitschauen.laeuft.add(art);
        mitschauen.uhr[art] = { t: 0, lokal: performance.now() };
        if (r.saat === null) r.saatFn = frage;
        return;
      }
      window.clearInterval(mitschauen.timer);
      const ziel = mitschauZiel();
      mitschauen.ziel = ziel;
      zuschauerHinweis();
      mitschauen.runde = null;
      if (!ziel) return;
      const neu = {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        spiel: spielHier(),
        saat,
        saatFn: saat === null ? frage : null,
        start: Date.now(),
        lokal: performance.now(),
      };
      mitschauen.runde = neu;
      mitschauen.teil = 0;
      mitschauen.puffer = { o: [], z: [] };
      mitschauen.uhr = { o: null, z: null };
      mitschauen.uhr[art] = { t: 0, lokal: performance.now() };
      mitschauen.ortZuletzt = -Infinity;
      mitschauen.laeuft = new Set([art]);
      mitschauen.fertig = new Set();
      mitschauen.ende = null;
      mitschauen.punkte = 0;
      const name = ziel.name.slice(0, 24);
      // Hinaus geht die Runde erst, wenn jemand zuschaut (mitschauenWecken) –
      // jetzt schon, wenn schon jemand da ist.
      mitschauen.wach = false;
      if (ziel.schauen && zuschauerJetzt() > 0) mitschauenWecken();
      zettel({ name, spiel: neu.spiel, lebt: Date.now() }, true);
      mitschauen.timer = window.setInterval(mitschauenTakt, MITSCHAUEN_MS);
    },
    // Eine Probe: t in der Uhr des Stroms, Punkte, Ort (a, b, c) – bei einem
    // Zug dazu, ob es nur eine Lage dazwischen war.
    probe(art, t, punkte, ort, zwischen = false) {
      if (!mitschauen.runde || mitschauen.ende || !mitschauen.laeuft.has(art) || !ort) return;
      const zahl = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : 0);
      const zeit = Math.max(0, Math.round(Number(t) || 0));
      mitschauen.punkte = zahl(punkte);
      mitschauen.uhr[art] = { t: zeit, lokal: performance.now() };
      if (!mitschauen.ziel?.schauen) return;
      if (art === "o") {
        if (zeit - mitschauen.ortZuletzt < MITSCHAUEN_ORT_MS) return;
        mitschauen.ortZuletzt = zeit;
      }
      const probe = [zeit, zahl(ort.a), zahl(ort.b), zahl(ort.c), zahl(punkte)];
      if (art === "z") probe.push(zwischen ? 1 : 0);
      mitschauen.puffer[art].push(probe);
    },
    // Ein Strom ist zu Ende. Sind es alle, geht das Ende mit dem letzten
    // Stück hinaus.
    ende(art, t, punkte) {
      if (!mitschauen.runde || !mitschauen.laeuft.has(art) || mitschauen.fertig.has(art)) return;
      mitschauen.fertig.add(art);
      mitschauen.uhr[art] = { t: Math.max(0, Math.round(Number(t) || 0)), lokal: performance.now() };
      if (mitschauen.fertig.size < mitschauen.laeuft.size) return;
      const ende = { p: Math.max(0, Math.round(Number(punkte) || 0)) };
      mitschauen.punkte = ende.p;
      if (mitschauen.uhr.o) ende.o = mitschauen.uhr.o.t;
      if (mitschauen.uhr.z) ende.z = mitschauen.uhr.z.t;
      mitschauen.ende = ende;
      window.clearInterval(mitschauen.timer);
      mitschauenFlush({ zuletzt: true });
    },
  };

  // ---------------------------------------------------------------------------
  // Die Aufzeichnung
  // ---------------------------------------------------------------------------
  // Alle TAKT_MS eine Probe: die Punkte und, wo das Spiel einen Geist zeigt,
  // wo er war (a, b, c – was das heisst, weiss das Spiel; c ist eine ganze
  // Zahl, ein Zustand oder ein Winkel mal 100). Geschrieben wird sie als
  // JSON, ganze Zahlen, jede Liste als Schritte – die erste Zahl, dann je der
  // Unterschied zur vorigen –, und die Schritte als Text (alsText): meist ein
  // Zeichen je Zahl, und wo sich ein Schritt wiederholt, nur wie oft. So
  // passen dreissig Proben je Sekunde gut zwei Minuten lang in die
  // Datenbank:
  //
  //   {"v":4,"dt":33,"p":"A~kC…","a":"gBGG~E…","b":"…","c":"…","s":123456789}
  //
  // v 1 schrieb die Zahlen selbst, v 2 (bis Oktober 2026) die Schritte als
  // Liste ([0,31,30,…]); v 5 ist eine verdichtete lange Aufzeichnung (packe).
  // entpacke liest alle vier.
  // s ist die Saat der Welt (zufall.js) – damit lässt sich der Lauf später
  // in derselben Welt anschauen. u ist, wo die Uhr des Spiels stand, als die
  // Runde begann (in ms) – für Welten, die sich mit der Zeit bewegen
  // (Planetenhüpfer).
  function neueAufzeichnung() {
    return { p: [], a: [], b: [], c: [], ort: false, mitC: false, vor: null };
  }

  /*
   * Bis zur Zeit ms auffüllen. Eine Probe gehört genau auf ihren Takt (k ×
   * TAKT_MS), ein Bild kommt aber, wann es kommt: Der Ort dort wird zwischen
   * dem vorigen Bild und diesem gerechnet. Ohne das läge jede Probe bis zu
   * ein Bild daneben, und die Wiedergabe holperte im Takt der Bilder.
   */
  function probe(auf, ms, punkte, ort) {
    const soll = Math.min(PROBEN_MAX, Math.floor(Math.max(0, ms) / TAKT_MS) + 1);
    if (ort) auf.ort = true;
    if (ort && ort.c !== undefined) auf.mitC = true;
    const letzte = (liste) => (liste.length ? liste[liste.length - 1] : 0);
    const jetzt = ort ? { a: Number(ort.a) || 0, b: Number(ort.b) || 0, c: Number(ort.c) || 0 } : null;
    const vor = auf.vor;
    while (auf.p.length < soll) {
      const tk = auf.p.length * TAKT_MS;
      let o = jetzt;
      if (jetzt && vor?.ort && ms > vor.ms && tk > vor.ms) {
        const f = Math.min(1, (tk - vor.ms) / (ms - vor.ms));
        o = { a: vor.ort.a + (jetzt.a - vor.ort.a) * f, b: vor.ort.b + (jetzt.b - vor.ort.b) * f, c: f < 0.5 ? vor.ort.c : jetzt.c };
      }
      auf.p.push(Math.max(0, Math.round(punkte)));
      auf.a.push(o ? Math.round(o.a) : letzte(auf.a));
      auf.b.push(o ? Math.round(o.b) : letzte(auf.b));
      auf.c.push(o ? Math.round(o.c) : letzte(auf.c));
    }
    if (ms >= (vor?.ms ?? -1)) auf.vor = { ms, ort: jetzt || vor?.ort || null };
  }

  // Eine Liste als Schritte (v 2) – und zurück.
  const schritte = (liste) => liste.map((x, i) => (i ? x - liste[i - 1] : x));
  const summen = (liste) => {
    let summe = 0;
    return liste.map((x) => { summe += x; return summe; });
  };

  /*
   * Die Schritte als Text (v 4) – wie die Quellkarten der Browser
   * (Base64-VLQ): fünf Bits je Zeichen, das sechste sagt «es geht weiter»,
   * das unterste Bit der Zahl das Vorzeichen. Ein Schritt zwischen -15 und
   * 15 ist ein Zeichen, bis 511 zwei. Wiederholt er sich – die Figur steht,
   * fliegt gleich schnell, die Punkte bleiben –, steht danach «~» und wie
   * oft noch. Alle Zeichen gehen ohne Escape durch JSON.
   */
  const VLQ = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function vlq(zahl) {
    const n = Math.round(Number(zahl)) || 0;
    let x = Math.abs(n) * 2 + (n < 0 ? 1 : 0);
    let text = "";
    do {
      const ziffer = x % 32;
      x = Math.floor(x / 32);
      text += VLQ[ziffer + (x > 0 ? 32 : 0)];
    } while (x > 0);
    return text;
  }

  function alsText(liste) {
    const d = schritte(liste);
    let text = "";
    for (let i = 0; i < d.length;) {
      let gleich = 1;
      while (i + gleich < d.length && d[i + gleich] === d[i]) gleich += 1;
      const zeichen = vlq(d[i]);
      text += zeichen;
      const noch = gleich - 1;
      const kurz = `~${vlq(noch)}`;
      text += noch && kurz.length < zeichen.length * noch ? kurz : zeichen.repeat(noch);
      i += gleich;
    }
    return text;
  }

  // Zurück zur Liste – oder null, wenn der Text kaputt ist. Länger als
  // PROBEN_MAX wird sie nie: Wer sich «~» mit einer Riesenzahl ausdenkt,
  // bekommt keinen Lauf, statt den Speicher zu füllen.
  function ausText(text) {
    const zeichen = String(text || "");
    const liste = [];
    let summe = 0;
    let schritt = 0;
    let i = 0;
    const lies = () => {
      let x = 0;
      let faktor = 1;
      let ziffer = 32;
      while (ziffer & 32) {
        ziffer = VLQ.indexOf(zeichen[i]);
        i += 1;
        if (ziffer < 0 || faktor > 2 ** 40) return NaN;
        x += (ziffer & 31) * faktor;
        faktor *= 32;
      }
      return x % 2 ? -(x - 1) / 2 : x / 2;
    };
    while (i < zeichen.length) {
      let mal = 1;
      if (zeichen[i] === "~") {
        i += 1;
        mal = lies();
      } else {
        schritt = lies();
      }
      if (!Number.isFinite(schritt) || !Number.isFinite(mal) || mal < 0 || liste.length + mal > PROBEN_MAX * 2) return null;
      for (let k = 0; k < mal; k += 1) {
        summe += schritt;
        liste.push(summe);
      }
    }
    return liste;
  }

  // Zu lang für die Datenbank? Bis Dezember 2026 hiess das: jede zweite
  // Probe, mit doppeltem Takt, bis es passt – auch in den Listen, aus denen
  // ein Spiel seinen Lauf beim Zuschauen Schritt für Schritt neu rechnet (die
  // Höhe der Kreide). Fehlt dort jede zweite, fährt der Lauf anders als
  // damals: Eine Kreidebahn von knapp drei Minuten stürzte beim Anschauen
  // nach einer halben Minute, wo sie nie gestürzt war.
  //
  // Was als v 4 Platz hat, steht weiter genau so da. Sonst (v 5) zuerst zwei
  // Schritte, die nichts verlieren:
  //  - Eine Liste aus einem Wert und ein paar Merkbits (Kreidebahn: Höhe × 8,
  //    dazu 1, solange die Kreide aufliegt) steht geteilt da, wo das kürzer
  //    ist: oben Math.floor(x / 2^k), unten der Rest, je als Schritte. Die
  //    Merkbits ändern sich selten und kosten fast nichts.
  //  - Was das Spiel beim Zuschauen nur zeigt – die Punkte und von a, b, c,
  //    was nicht seine Eingabe ist (mini-games.js, ANSEHBAR, eingabe) –, wird
  //    dünner; die Eingabe bleibt im vollen Takt.
  // Erst wenn auch das nicht reicht, wird auch die Eingabe dünner. Dann ist
  // der Lauf beim Anschauen nicht mehr ganz der von damals.
  //
  //   {"v":5,"dt":264,"p":"…","dg":33,"g":"c","a":"…","b":"…","c":"…","ck":3,"cl":"…","s":123456789}
  //
  // dt ist der Takt der Punkte und der Listen, die nicht in g stehen, dg der
  // der Listen in g (fehlen g und dg, haben alle den Takt dt). xk, xl: Liste x
  // geteilt, x = oben · 2^xk + xl.
  const jedes = (liste, m) => (m > 1 ? liste.filter((_, i) => i % m === 0) : liste.slice());

  // Eine Liste als Text – geteilt, wo das kürzer ist (k: wie viele Bits unten).
  function alsTeile(liste) {
    let best = { oben: alsText(liste), k: 0, unten: "" };
    for (let k = 1; k <= 8; k += 1) {
      const f = 2 ** k;
      const oben = liste.map((x) => Math.floor(x / f));
      const a = alsText(oben);
      const b = alsText(liste.map((x, i) => x - oben[i] * f));
      // Zwei Schlüssel mehr im JSON: gut zehn Zeichen.
      if (a.length + b.length + 12 < best.oben.length + best.unten.length) best = { oben: a, k, unten: b };
    }
    return best;
  }

  function packe(auf, saat = null, vorlauf = null, eingabe = "") {
    const ende = auf.p[auf.p.length - 1];
    const listen = { a: auf.ort ? auf.a : null, b: auf.ort ? auf.b : null, c: auf.ort && auf.mitC ? auf.c : null };
    const punkte = (m) => {
      const p = jedes(auf.p, m);
      p[p.length - 1] = ende;
      return alsText(p);
    };
    const dazu = (daten) => {
      if (saat !== null && saat !== undefined) daten.s = saat;
      if (vorlauf !== null && vorlauf !== undefined) daten.u = Math.max(0, Math.round(vorlauf));
      return JSON.stringify(daten);
    };
    // v 4: alles im selben Takt, ungeteilt.
    const v4 = { v: 4, dt: TAKT_MS, p: punkte(1) };
    if (listen.a) Object.assign(v4, { a: alsText(listen.a), b: alsText(listen.b) });
    if (listen.c) v4.c = alsText(listen.c);
    const text4 = dazu(v4);
    if (text4.length <= BAHN_MAX) return text4;

    // v 5. Die Stufen: [Takt der Eingabe, Takt des Übrigen], als Vielfache
    // von TAKT_MS. Ohne Eingabe wie bisher alles zugleich.
    const g = ["a", "b", "c"].filter((k) => listen[k] && String(eingabe || "").includes(k)).join("");
    const stufen = g
      ? [[1, 1], [1, 2], [1, 4], [1, 8], [1, 16], [2, 16], [4, 16], [8, 32], [16, 64], [32, 64]]
      : [[1, 1], [2, 2], [4, 4], [8, 8], [16, 16], [32, 32]];
    const schon = new Map();
    const teile = (k, m) => {
      if (!schon.has(k + m)) schon.set(k + m, alsTeile(jedes(listen[k], m)));
      return schon.get(k + m);
    };
    for (const [mg, mr] of stufen) {
      const daten = { v: 5, dt: TAKT_MS * mr, p: punkte(mr) };
      if (g && mg !== mr) Object.assign(daten, { dg: TAKT_MS * mg, g });
      ["a", "b", "c"].forEach((k) => {
        if (!listen[k]) return;
        const t = teile(k, g.includes(k) ? mg : mr);
        daten[k] = t.oben;
        if (t.k) { daten[`${k}k`] = t.k; daten[`${k}l`] = t.unten; }
      });
      const text = dazu(daten);
      if (text.length <= BAHN_MAX) return text;
    }
    return "";
  }

  function entpacke(bahn) {
    let d = null;
    try { d = JSON.parse(String(bahn || "")); } catch { return null; }
    if (!d || ![1, 2, 4, 5].includes(d.v)) return null;
    const zahl = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
    // Jede Liste als Zahlen – oder null, wo sie fehlt oder kaputt ist.
    const lies = (feld) => {
      if (d.v >= 4) return typeof feld === "string" ? ausText(feld) : null;
      if (!Array.isArray(feld)) return null;
      return d.v === 2 ? summen(feld.map(zahl)) : feld.map(zahl);
    };
    // v 5: eine geteilte Liste wieder zusammengesetzt.
    const liste = (k) => {
      const oben = lies(d[k]);
      if (!oben || d.v !== 5 || d[`${k}k`] === undefined) return oben;
      const bits = Number(d[`${k}k`]);
      const unten = lies(d[`${k}l`]);
      if (!Number.isInteger(bits) || bits < 1 || bits > 16 || unten?.length !== oben.length) return null;
      const f = 2 ** bits;
      return oben.map((x, i) => x * f + unten[i]);
    };
    const p = lies(d.p);
    if (!p?.length) return null;
    const dt = Number(d.dt) > 0 ? Number(d.dt) : TAKT_MS;
    const g = d.v === 5 && typeof d.g === "string" && /^a?b?c?$/.test(d.g) && Number(d.dg) > 0 ? d.g : "";
    const dg = g ? Number(d.dg) : dt;
    // Eine Liste im Takt dt hat so viele Proben wie die Punkte; eine im Takt
    // dg (g) so viele, dass sie dieselbe Zeit überspannt.
    const passt = (l, k) => {
      if (!l?.length) return null;
      if (!g.includes(k)) return l.length === p.length ? l : null;
      return (l.length - 1) * dg < p.length * dt && l.length * dg > (p.length - 1) * dt ? l : null;
    };
    let a = passt(liste("a"), "a");
    let b = passt(liste("b"), "b");
    if (!a || !b) { a = null; b = null; }
    return {
      dt,
      dg,
      g,
      p,
      a,
      b,
      c: a ? passt(liste("c"), "c") : null,
      s: Number.isInteger(d.s) && d.s >= 0 ? d.s : null,
      u: Number.isFinite(d.u) && d.u >= 0 ? d.u : 0,
    };
  }

  // ---------------------------------------------------------------------------
  // Die Züge
  // ---------------------------------------------------------------------------
  /*
   * In den Spielen ohne Figur im Bild gibt es keinen Ort, der sich zehnmal je
   * Sekunde aufzeichnen liesse – dort geschieht etwas, wenn jemand tippt: Ein
   * Block fällt, ein Balken kippt, Kohle kommt in den Kessel. Aufgezeichnet
   * werden deshalb die Züge, in derselben Sprache wie im Multiplayer
   * (live-spiel.js, zug: a, b, c in der Sprache des Spiels, p die Punkte),
   * dazu t, die Zeit seit dem Start in ms. Jede Spalte als Schritte, und
   * eine, die überall null ist, fehlt:
   *
   *   {"v":3,"s":123456789,"e":48210,"z":{"t":[0,412,…],"a":[…],"c":[…],"p":[…]}}
   *
   * e ist, wann die Runde zu Ende war – nach dem letzten Zug geschieht oft
   * noch etwas (der Block fällt, der Arbeiter geht über den Balken und
   * stürzt), und erst danach kommt beim Anschauen die Tafel.
   *
   * Hat das Spiel daneben einen Lauf mit Uhr (Blätter im Strom), steht z
   * mit in dessen Aufzeichnung (v 2) – die Gegner lesen ihn wie bisher.
   */
  const ZUG_SPALTEN = ["t", "a", "b", "c", "p"];
  const ganzeZahl = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : 0);

  // Zu lang für die Datenbank? Dann jede zweite Lage weniger – die Züge
  // bleiben alle, ohne sie liesse sich der Lauf nicht nachbauen.
  function packeZuege(basis, liste) {
    let auswahl = liste;
    for (let versuch = 0; versuch < 10 && auswahl.length; versuch += 1) {
      const z = {};
      ZUG_SPALTEN.forEach((k) => {
        const werte = auswahl.map((e) => e[k]);
        if (k === "t" || werte.some((x) => x !== 0)) z[k] = schritte(werte);
      });
      const text = JSON.stringify({ ...basis, z });
      if (text.length <= BAHN_MAX) return text;
      let n = 0;
      const vorher = auswahl.length;
      auswahl = auswahl.filter((e) => !e.lage || (n += 1) % 2 === 0);
      if (auswahl.length === vorher) break;
    }
    // Immer noch zu lang – ein Lauf mit über tausend Handgriffen (Döner, bis
    // Dezember 2026 gab es keinen). Dann stehen die Spalten als Text da, wie
    // die der Läufe mit Uhr (alsText): halb so lang, und es fehlt nichts.
    const z = {};
    ZUG_SPALTEN.forEach((k) => {
      const werte = auswahl.map((e) => e[k]);
      if (k === "t" || werte.some((x) => x !== 0)) z[k] = alsText(werte);
    });
    const text = auswahl.length ? JSON.stringify({ ...basis, z }) : "";
    return text.length <= BAHN_MAX ? text : "";
  }

  function entpackeZuege(bahn) {
    let d = null;
    try { d = JSON.parse(String(bahn || "")); } catch { return null; }
    const z = d?.z;
    if (!z) return null;
    // Eine Spalte steht als Liste von Schritten da oder, bei sehr langen
    // Läufen, als Text (packeZuege).
    const lies = (k) => (typeof z[k] === "string" ? ausText(z[k]) : Array.isArray(z[k]) ? summen(z[k].map(ganzeZahl)) : null);
    const n = lies("t")?.length || 0;
    if (!n) return null;
    const spalte = (k) => { const l = lies(k); return l?.length === n ? l : new Array(n).fill(0); };
    const [t, a, b, c, p] = ZUG_SPALTEN.map(spalte);
    return {
      proben: t.map((zeit, i) => ({ t: zeit, a: a[i], b: b[i], c: c[i], p: p[i] })),
      s: Number.isInteger(d.s) && d.s >= 0 ? d.s : null,
      e: Number.isFinite(d.e) && d.e >= 0 ? d.e : 0,
    };
  }

  /*
   * Ein Lauf aus Zügen zum Abspielen – dieselben Fragen, die ein Spiel im
   * Multiplayer an den stellt, dem es zuschaut (live-spiel.js, quelle):
   * seine Züge seit t0 bis einschliesslich bis, der letzte bis dahin und der
   * nächste danach.
   */
  function zugAbspieler(bahn) {
    const d = entpackeZuege(bahn);
    if (!d) return null;
    const { proben } = d;
    const dauer = Math.max(proben[proben.length - 1].t, d.e);
    // Der erste Zug nach t – gesucht, nicht gezählt.
    const nach = (t) => {
      let lo = 0;
      let hi = proben.length;
      while (lo < hi) {
        const mitte = (lo + hi) >> 1;
        if (proben[mitte].t <= t) lo = mitte + 1; else hi = mitte;
      }
      return lo;
    };
    return {
      zuege: true,
      saat: d.s,
      dauer,
      seit: (t0, bis) => proben.slice(nach(t0), nach(bis)),
      letzte: (bis) => proben[nach(bis) - 1] || null,
      naechste: (bis) => proben[nach(bis)] || null,
      wert: (ms) => proben[nach(ms) - 1]?.p || 0,
      fertig: (ms) => ms > dauer,
    };
  }

  /*
   * Die Aufzeichnung der Züge, für ein Spiel ohne Figur im Bild:
   *
   *   const aufnahme = LernappGeist.zuege({ fassung: "z1", zufall });
   *
   *   aufnahme.los()            wenn die Runde wirklich beginnt
   *   aufnahme.zug(p, ort)      bei jedem Zug, mit dem ganzen Stand
   *                             ({ a, b, c } – dasselbe wie live.zug)
   *   aufnahme.lage(p, ort)     dazwischen, wo es etwas zu sehen gibt (höchstens
   *                             alle LAGE_MS)
   *   aufnahme.ende(geist)      am Schluss; gibt die Aufzeichnung für
   *                             showResult zurück. geist: der Lauf mit Uhr,
   *                             falls das Spiel auch einen hat – die Züge
   *                             kommen dann dazu.
   *
   * Gespeichert wird sie wie jeder Lauf (mini-games.js, melde): beim Rekord.
   */
  function zuege({ fassung = "z1", zufall = null } = {}) {
    const z = { t0: 0, laeuft: false, liste: [], lageMs: -Infinity, zuletzt: "" };

    function merke(punkte, ort, lage) {
      if (!z.laeuft || !ort || z.liste.length >= ZUEGE_MAX) return;
      const neu = { t: Math.max(0, Math.round(performance.now() - z.t0)), a: ganzeZahl(ort.a), b: ganzeZahl(ort.b), c: ganzeZahl(ort.c), p: ganzeZahl(punkte), lage };
      const schluessel = `${neu.a}|${neu.b}|${neu.c}|${neu.p}`;
      if (schluessel === z.zuletzt) return;
      // Zwei Züge in derselben Millisekunde: Der zweite kommt eine später –
      // beim Abspielen zählt jeder Zug genau einmal (seit, nach seiner Zeit).
      const vor = z.liste[z.liste.length - 1];
      if (vor && neu.t <= vor.t) neu.t = vor.t + 1;
      z.zuletzt = schluessel;
      z.liste.push(neu);
      sender()?.probe?.("z", neu.t, neu.p, neu, lage);
    }

    return {
      los() {
        z.t0 = performance.now();
        z.laeuft = true;
        z.liste = [];
        z.lageMs = -Infinity;
        z.zuletzt = "";
        sender()?.los?.("z", () => zufall?.saat?.() ?? null);
      },
      zug: (punkte, ort) => merke(punkte, ort, false),
      lage(punkte, ort) {
        const jetzt = performance.now();
        if (!z.laeuft || jetzt - z.lageMs < LAGE_MS) return;
        z.lageMs = jetzt;
        merke(punkte, ort, true);
      },
      ende(geist = null) {
        if (!z.laeuft) return geist;
        z.laeuft = false;
        sender()?.ende?.("z", Math.round(performance.now() - z.t0), z.liste[z.liste.length - 1]?.p || 0);
        if (!z.liste.length) return geist;
        let basis = { v: 3 };
        if (geist?.bahn) {
          try { basis = JSON.parse(geist.bahn); } catch { return geist; }
        }
        const saat = zufall?.saat?.();
        if (Number.isInteger(saat) && saat >= 0) basis.s = saat;
        basis.e = Math.max(0, Math.round(performance.now() - z.t0));
        const bahn = packeZuege(basis, z.liste);
        return bahn ? { level: geist?.level || fassung, bahn } : geist;
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Die Kurve durch die Proben
  // ---------------------------------------------------------------------------
  /*
   * Zwischen zwei Proben nicht ein gerader Strich, sondern ein Bogen: kubisch
   * (Hermite), mit der Steigung an jeder Probe aus ihren beiden Nachbarn. Die
   * Figur fährt so weich durch jede Probe, Richtung und Tempo knicken nicht.
   * An einer Umkehr (oben auf dem Hügel) ist die Steigung null – die Kurve
   * schiesst nie über eine Probe hinaus. Dieselbe Kurve für die Wiedergabe
   * und für die anderen im Multiplayer (live-spiel.js).
   *
   * proben: [{ t, a, b, c }], nach t aufsteigend. c springt, wenn es ein
   * Zustand ist (Ast, Schub …); ist es ein Winkel (winkel), dreht es mit –
   * ausser um mehr als eine Vierteldrehung zwischen zwei Proben, das ist ein
   * Sprung. Hinter der letzten Probe: stehen (fertig) oder ein Stück in
   * ihrer Richtung weiter.
   */
  function steigung(proben, i, k) {
    const p = proben[i];
    const vor = proben[i - 1];
    const nach = proben[i + 1];
    const d0 = vor ? (p[k] - vor[k]) / Math.max(1, p.t - vor.t) : null;
    const d1 = nach ? (nach[k] - p[k]) / Math.max(1, nach.t - p.t) : null;
    if (d0 === null) return d1 ?? 0;
    if (d1 === null) return d0;
    if (d0 * d1 <= 0) return 0;
    return (2 * d0 * d1) / (d0 + d1);
  }

  function hermite(p0, p1, m0, m1, h, s) {
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * h * m0 + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * h * m1;
  }

  function kurve(proben, ms, { fertig = true, winkel = false, voraus = VORAUS_MS } = {}) {
    if (!proben.length) return { a: 0, b: 0, c: 0 };
    const erste = proben[0];
    if (ms <= erste.t) return { a: erste.a, b: erste.b, c: erste.c };
    const n = proben.length;
    const letzte = proben[n - 1];
    if (ms >= letzte.t) {
      if (fertig || n < 2) return { a: letzte.a, b: letzte.b, c: letzte.c };
      const weiter = Math.min(ms - letzte.t, voraus);
      return { a: letzte.a + steigung(proben, n - 1, "a") * weiter, b: letzte.b + steigung(proben, n - 1, "b") * weiter, c: letzte.c };
    }
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mitte = (lo + hi) >> 1;
      if (proben[mitte].t <= ms) lo = mitte; else hi = mitte;
    }
    const s0 = proben[lo];
    const s1 = proben[hi];
    const h = Math.max(1, s1.t - s0.t);
    const s = (ms - s0.t) / h;
    const dc = s1.c - s0.c;
    return {
      a: hermite(s0.a, s1.a, steigung(proben, lo, "a"), steigung(proben, hi, "a"), h, s),
      b: hermite(s0.b, s1.b, steigung(proben, lo, "b"), steigung(proben, hi, "b"), h, s),
      c: winkel && Math.abs(dc) < 157 ? s0.c + dc * s : s < 0.5 ? s0.c : s1.c,
    };
  }

  // Seit wann ein Lauf stillsteht. Nach einem Sturz ruft das Spiel ende()
  // erst, wenn seine Tafel kommt – bis dahin schreibt tick() den letzten Ort
  // weiter auf: gut eine Sekunde, in der sich nichts mehr bewegt. Beim
  // Zuschauen ist der Lauf dort zu Ende (zuschauer, weiter), die Tafel kommt
  // aber erst nach dieser Zeit – so sieht man den Sturz, wie er damals war.
  // Kürzer als STILL_MIN zählt nicht: Dann stand er nur am Schluss kurz.
  const STILL_MIN = 300;
  function stillAb(proben, dauer) {
    if (!proben?.length) return dauer;
    const l = proben[proben.length - 1];
    let j = proben.length - 1;
    while (j > 0 && proben[j - 1].a === l.a && proben[j - 1].b === l.b && proben[j - 1].c === l.c) j -= 1;
    return dauer - proben[j].t >= STILL_MIN ? proben[j].t : dauer;
  }

  // Ob c in diesem Spiel ein Winkel ist (mini-games.js, ANSEHBAR).
  const cIstWinkel = (spiel) => Boolean(mini()?.ANSEHBAR?.[spiel]?.winkel);
  // Aus welchen Listen (a, b, c) das Spiel seinen Lauf beim Zuschauen neu
  // rechnet – sie bleiben in einer langen Aufzeichnung am längsten genau (packe).
  const eingabeVon = (spiel) => String(mini()?.ANSEHBAR?.[spiel]?.eingabe || "");

  // Ein Lauf zum Abspielen: Punkte und Ort zu jeder Zeit, auf der Kurve durch
  // seine Proben. Nach seinem Ende bleibt er stehen, wo er aufgehört hat.
  function abspieler(bahn, { winkel = false } = {}) {
    const d = entpacke(bahn);
    if (!d) return null;
    const n = d.p.length;
    let dauer = (n - 1) * d.dt;
    let proben = null;
    if (d.a) {
      const liste = { a: d.a, b: d.b, c: d.c || d.p.map(() => 0) };
      // Die erste Probe schreibt los(), bevor das Spiel seinen Ort gemeldet
      // hat: dort steht (0, 0, 0). Beim Abspielen gälte das als Ort – ein
      // Sprung vom Nullpunkt in den ersten Bildern. Sie nimmt den Ort der
      // zweiten.
      if (!liste.a[0] && !liste.b[0] && !liste.c[0] && liste.a.length > 1 && liste.b.length > 1 && liste.c.length > 1) {
        liste.a = [liste.a[1], ...liste.a.slice(1)];
        liste.b = [liste.b[1], ...liste.b.slice(1)];
        liste.c = [liste.c[1], ...liste.c.slice(1)];
      }
      proben = d.p.map((_, i) => ({ t: i * d.dt, a: liste.a[i], b: liste.b[i], c: liste.c[i] }));
      // v 5 mit der Eingabe im feineren Takt dg (packe): Die Proben stehen
      // in diesem Takt – die Eingabe genau, wie sie war, das Übrige auf der
      // Kurve durch seine Proben.
      if (d.g) {
        const ng = Math.max(...[...d.g].map((k) => liste[k].length));
        dauer = Math.max(dauer, (ng - 1) * d.dg);
        const grob = proben;
        proben = Array.from({ length: Math.floor(dauer / d.dg + 1e-9) + 1 }, (_, i) => {
          const t = i * d.dg;
          const o = kurve(grob, t, { winkel });
          const wert = (k) => (d.g.includes(k) ? liste[k][Math.min(i, liste[k].length - 1)] : o[k]);
          return { t, a: wert("a"), b: wert("b"), c: wert("c") };
        });
      }
    }
    return {
      dauer,
      stillAb: stillAb(proben, dauer),
      saat: d.s,
      vorlauf: d.u,
      mitOrt: Boolean(d.a),
      wert: (ms) => d.p[Math.min(n - 1, Math.floor(Math.max(0, ms) / d.dt))],
      ort: (ms) => (proben ? kurve(proben, ms, { winkel }) : null),
      fertig: (ms) => ms > dauer,
    };
  }

  // ---------------------------------------------------------------------------
  // Wer die Gegner sind
  // ---------------------------------------------------------------------------
  // stand: { aus, erster, eigen, alle, grund }
  //   aus     im Turnier abgeschaltet – dann gibt es keine Schalter
  //   erster  { name, punkte, lauf, ich, spieler } oder null
  //   eigen   { punkte, lauf } oder null
  //   alle    [{ name, punkte, lauf, spieler }] – die anderen, mit Lauf
  //   grund   warum es keinen ersten gibt: "verdeckt", "frei"
  //
  // mitAllen: das Spiel zeigt die Gegner als Geist im Bild und will alle.
  // Die Läufe der Gegner im Turnier, je Seite gemerkt: Ein Lauf ändert sich
  // nur, wenn sein Spieler besser wird – dann steht in der Liste eine andere
  // Zahl. Bis dahin wird er nicht bei jeder Runde neu geholt (bis zu zwanzig
  // Läufe zu je einigen Kilobyte).
  //
  // Nur der Lauf, der zur Zahl in der Liste gehört (cloud.js, turnierLauf):
  // Wer «326» neben dem Namen sieht, spielt nicht gegen dessen älteren mit
  // 223.
  const turnierGeister = new Map();
  function turnierGeistFuer(t, spiel, eintrag, fassung) {
    const id = t.id;
    const schluessel = `${id}|${spiel}|${eintrag.spieler}`;
    const da = turnierGeister.get(schluessel);
    if (da && da.punkte === eintrag.punkte) return da.geist;
    // Mit der Zahl aus der Liste: Dann liest auch die nächste Seite den Lauf
    // nicht noch einmal (cloud.js, laeufeLesen).
    const geist = vielleicht(() => (cloud()?.turnierLauf
      ? cloud().turnierLauf(t, spiel, eintrag.spieler, { punkte: eintrag.punkte, level: fassung })
      : cloud()?.turnierGeist?.(id, spiel, eintrag.spieler, { punkte: eintrag.punkte }))).then((g) => {
      if (!g) turnierGeister.delete(schluessel);
      return g;
    });
    turnierGeister.set(schluessel, { punkte: eintrag.punkte, geist });
    return geist;
  }

  async function ladeStand(spiel, art, lage, fassung, mitAllen = false) {
    const stand = { aus: false, erster: null, eigen: null, alle: [], grund: "frei" };
    const t = lage?.t || null;
    if (t?.ohneGeist) { stand.aus = true; return stand; }

    // Erst mit dem Server abgleichen: Ein gelöschter Eintrag nimmt die
    // Bestmarke auf dem Gerät mit.
    await vielleicht(() => mini()?.gleicheAb?.(spiel));
    const lokal = eigenerLauf(spiel, fassung);
    const best = Math.max(Math.round(Number(mini()?.bestwert?.(spiel)) || 0), lokal?.punkte || 0);
    if (best > 0) {
      let lauf = art === "tempo" && lokal?.bahn && lokal.punkte === best ? abspieler(lokal.bahn, { winkel: cIstWinkel(spiel) }) : null;
      // Stammt die Bestmarke nicht von diesem Gerät – ein anderes unter
      // demselben Namen war besser, oder der Speicher hier ist neu –, liegt
      // ihr Lauf dort, wo er hinterlegt wurde (mini-games.js, gleicheAb).
      const server = mini()?.bestwertAbgeglichen?.(spiel);
      if (!lauf && art === "tempo" && server?.spieler && server.punkte === best) {
        const [geist] = (await vielleicht(() => cloud()?.geister?.(spiel, [server.spieler], fassung, { punkte: { [server.spieler]: server.punkte } }))) || [];
        if (geist?.bahn && geist.punkte === best) lauf = abspieler(geist.bahn, { winkel: cIstWinkel(spiel) });
      }
      stand.eigen = { punkte: best, lauf };
    }

    if (t) {
      // Verdeckt heisst verdeckt: Wer vorne liegt, steht erst am Schluss da.
      if (t.verdeckt && turnier()?.lage?.(t) !== "beendet") { stand.grund = "verdeckt"; return stand; }
      // Die Liste des Spiels, wie die Seite sie kennt (turnier.js,
      // listeFuer) – nicht bei jeder Runde neu vom Server.
      const alle = await vielleicht(() => turnier()?.listeFuer?.(spiel) ?? cloud()?.turnierErgebnisse?.(lage.id, { game: spiel }));
      const liste = mini()?.rangliste?.((alle || []).filter((e) => e.game === spiel)) || [];
      // Alle, die in diesem Turnier mitspielen – mit ihrem besten Lauf hier.
      if (mitAllen) {
        const andere = liste.filter((e) => e.spieler && !e.eigen && e.punkte > 0).slice(0, ALLE_MAX);
        const laeufe = await Promise.all(andere.map((e) => turnierGeistFuer({ ...t, id: lage.id || t.id }, spiel, e, fassung)));
        andere.forEach((e, i) => {
          const geist = laeufe[i];
          const lauf = geist?.bahn && geist.level === fassung ? abspieler(geist.bahn, { winkel: cIstWinkel(spiel) }) : null;
          if (lauf) stand.alle.push({ name: e.name, punkte: geist.punkte, lauf, spieler: e.spieler });
        });
      }
      const vorne = liste[0];
      if (!vorne || !(vorne.punkte > 0)) return stand;
      const geist = art === "tempo" && vorne.spieler
        ? await turnierGeistFuer({ ...t, id: lage.id || t.id }, spiel, vorne, fassung)
        : null;
      const passt = geist?.bahn && geist.level === fassung;
      // Zählen alle Versuche zusammen, ist die Zahl in der Liste eine Summe –
      // gegen die lässt sich keine einzelne Runde spielen. Dann gilt sein
      // bester einzelner Lauf, und ohne Aufzeichnung gibt es keinen.
      if (t.zaehlt === "summe") {
        if (passt) stand.erster = { name: vorne.name, punkte: geist.punkte, lauf: abspieler(geist.bahn, { winkel: cIstWinkel(spiel) }), ich: Boolean(vorne.eigen), spieler: vorne.spieler };
        return stand;
      }
      stand.erster = {
        name: vorne.name,
        punkte: vorne.punkte,
        lauf: passt && geist.punkte === vorne.punkte ? abspieler(geist.bahn, { winkel: cIstWinkel(spiel) }) : null,
        ich: Boolean(vorne.eigen),
        spieler: vorne.spieler,
      };
      return stand;
    }

    const liste = (await vielleicht(() => mini()?.listeFuer?.(spiel))) || [];
    const vorne = liste[0];
    // Für Platz 1 und, wenn das Spiel sie will, für alle anderen: die Läufe
    // in einer Runde gelesen.
    const fragen = [];
    if (art === "tempo" && vorne?.spieler && vorne.punkte > 0) fragen.push(vorne.spieler);
    const andere = mitAllen ? liste.filter((e) => e.spieler && !e.eigen && e.punkte > 0).slice(0, ALLE_MAX) : [];
    andere.forEach((e) => { if (!fragen.includes(e.spieler)) fragen.push(e.spieler); });
    // Je Kennung die Zahl aus der Liste: Ein Lauf ändert sich nur mit ihr, und
    // so liest die Seite ihn nicht bei jeder Runde neu (cloud.js, geister).
    const punkte = Object.fromEntries(liste.filter((e) => e.spieler).map((e) => [e.spieler, Number(e.punkte) || 0]));
    const gefunden = fragen.length ? ((await vielleicht(() => cloud()?.geister?.(spiel, fragen, fassung, { punkte }))) || []) : [];
    const nachSpieler = new Map(gefunden.map((g) => [g.spieler, g]));
    andere.forEach((e) => {
      const geist = nachSpieler.get(e.spieler);
      if (geist?.bahn) stand.alle.push({ name: e.name, punkte: geist.punkte, lauf: abspieler(geist.bahn, { winkel: cIstWinkel(spiel) }), spieler: e.spieler });
    });
    stand.alle = stand.alle.filter((g) => g.lauf);
    if (!vorne || !(vorne.punkte > 0)) return stand;
    let lauf = null;
    const geist = nachSpieler.get(vorne.spieler);
    // Nur der Lauf, der zu dieser Zahl gehört. Trägt jemand denselben Namen
    // auf zwei Geräten, kann die Aufzeichnung vom anderen stammen.
    if (art === "tempo" && geist?.bahn && geist.punkte === vorne.punkte) lauf = abspieler(geist.bahn, { winkel: cIstWinkel(spiel) });
    stand.erster = { name: vorne.name, punkte: vorne.punkte, lauf, ich: Boolean(vorne.eigen), spieler: vorne.spieler };
    return stand;
  }

  // ---------------------------------------------------------------------------
  // Für ein Spiel
  // ---------------------------------------------------------------------------
  /*
   * Ein Spiel meldet sich einmal an, gleich nach game-shell.js:
   *
   *   const gegner = LernappGeist?.fuer({ spiel: "vineSwing", host, art: "tempo" });
   *
   * fassung gibt die Fassung der Aufzeichnung an (Vorgabe LEVEL). Ändert ein
   * Spiel, was seine Zahl bedeutet oder was es aufzeichnet, bekommt es eine
   * neue – dann laufen alte Läufe nicht mehr gegen neue.
   *
   * und ruft dann:
   *
   *   gegner.runde()        bei jedem Neustart, noch vor dem ersten Zug
   *   gegner.los()          wenn die Runde wirklich beginnt
   *   gegner.takt(p, ort)   wann immer es will – mit den Punkten und, für einen
   *                         Geist im Bild, dem Ort ({ a, b })
   *   gegner.ende(p)        am Schluss; gibt die Aufzeichnung für showResult
   *                         zurück (nur bei tempo)
   *   gegner.gegner()       wer gerade angezeigt wird, für das Bild
   *   gegner.zeit()         wie lange die Runde schon läuft, in ms
   *
   * uhr (wahlweise): die Spielzeit des Spiels in ms. Ohne sie zählt die
   * Wanduhr seit los(). Ein Spiel, dessen Welt an seiner Spielzeit hängt
   * (Seile, Kabinen, Boote) und das einen Bildschritt auf 50 ms begrenzt,
   * gibt sie mit: Stockt der Browser einmal länger, bleibt die Spielzeit
   * hinter der Wanduhr zurück – und ohne uhr stünde in der Aufzeichnung
   * eine andere Zeit als die, nach der sich die Welt gedreht hat. Beim
   * Zuschauen liefe sie dann versetzt (Glockenturm, Dezember 2026).
   */
  function fuer({ spiel, host, art = "ziel", fassung = LEVEL, alle: mitAllen = false, zufall = null, gleichschritt = false, vorlauf = null, uhr = null }) {
    if (!spiel || !host) return null;
    const ARTEN = mitAllen ? ["erster", "eigen", "alle"] : ["erster", "eigen"];

    const z = {
      stand: null,
      ladung: 0,
      laeuft: false,
      t0: 0,
      endeMs: 0,
      punkte: 0,
      ort: null,
      auf: neueAufzeichnung(),
      vorne: {},
      geschlagen: {},
      meldungBis: {},
      zuletzt: {},
      ticker: null,
    };

    // --- Die Schalter --------------------------------------------------------
    const leiste = el("div", "gs-leiste");
    leiste.setAttribute("role", "group");
    leiste.setAttribute("aria-label", "Gegner anzeigen");
    leiste.hidden = true;

    function baueSchalter(welche, titel, pfad) {
      const knopf = el("button", `gs-chip gs-${welche}`);
      knopf.type = "button";
      const haken = el("span", "gs-haken");
      haken.append(zeichen(HAKEN, "gs-haken-zeichen"));
      const name = el("span", "gs-name");
      const wert = el("span", "gs-wert");
      knopf.append(haken, zeichen(pfad, "gs-zeichen"), el("span", "gs-titel", titel), name, wert);
      knopf.addEventListener("click", (ereignis) => {
        setzeWahl(welche, !wahl()[welche]);
        zeichne();
        // Mit Finger oder Maus: Der Knopf gibt den Fokus wieder ab, sonst
        // gehörte die Leertaste ihm statt dem Spiel. Mit der Tastatur bleibt
        // er, wo er ist.
        if (ereignis.detail > 0) knopf.blur();
      });
      return { knopf, name, wert, titel };
    }

    const schalter = {
      erster: baueSchalter("erster", "Platz 1", KRONE),
      eigen: baueSchalter("eigen", "Bestmarke", STERN),
    };
    leiste.append(schalter.erster.knopf, schalter.eigen.knopf);
    if (mitAllen) {
      schalter.alle = baueSchalter("alle", "Alle", LEUTE);
      leiste.append(schalter.alle.knopf);
      leiste.dataset.drei = "";
    }
    host.insertBefore(leiste, host.querySelector(".cm-play"));

    // Im Live-Modus gilt die Uhr des Abends – für die eigene Aufzeichnung
    // dieselbe Zahl, und für die Geister läuft sie auch nach dem eigenen Ende
    // weiter (live-spiel.js, geistZeit).
    const jetztMs = () => (uhr ? Number(uhr()) || 0 : performance.now());
    const zeit = () => (live() ? live().geistZeit() : z.laeuft ? Math.max(0, jetztMs() - z.t0) : z.endeMs);

    function gegnerVon(welche) {
      if (welche === "alle") return null;
      const g = z.stand?.[welche];
      if (!g) return null;
      return { ...g, name: welche === "eigen" ? "Bestmarke" : g.ich ? "du" : g.name };
    }

    // Unter «Alle»: wer gerade mitläuft. Platz 1 nicht doppelt, wenn er
    // schon als Platz 1 mitläuft.
    function alleAndern() {
      const s = z.stand;
      if (!s?.alle?.length) return [];
      const erster = wahl().erster && s.erster?.lauf ? s.erster.spieler : null;
      return s.alle.filter((g) => g.spieler !== erster);
    }

    // Der eigene Platz unter allen: wie viele haben zu dieser Zeit mehr.
    function rangUnterAllen(ms) {
      const andere = z.stand?.alle || [];
      const vor = andere.filter((g) => g.lauf.wert(ms) > z.punkte).length;
      return { rang: vor + 1, von: andere.length + 1 };
    }

    // Was der Gegner zu dieser Zeit hatte: mit Aufzeichnung sein Stand von
    // damals, ohne seine Zahl vom Schluss.
    const wertBei = (g, ms) => (g.lauf ? g.lauf.wert(ms) : g.punkte);
    const gespielt = () => z.laeuft || z.endeMs > 0;

    function setze(knoten, text) {
      if (knoten.textContent !== text) knoten.textContent = text;
    }

    function zeichne() {
      const s = z.stand;
      // Im Turnier erst, wenn feststeht, ob es Gegner zeigen will – sonst
      // stünden die Schalter kurz da und verschwänden wieder. Im Live-Modus
      // nie: Dort stehen oben die, die gerade mitspielen (live-spiel.js).
      if (live() || s?.aus || (!s && turnier())) {
        leiste.hidden = true;
        delete host.dataset.gegner;
        return;
      }
      leiste.hidden = false;
      host.dataset.gegner = "an";
      const w = wahl();
      const ms = zeit();
      if (schalter.alle) zeichneAlle(s, w, ms);
      ARTEN.forEach((welche) => {
        if (welche === "alle") return;
        const c = schalter[welche];
        const g = gegnerVon(welche);
        const an = Boolean(g) && w[welche];
        c.knopf.disabled = !s || !g;
        c.knopf.classList.toggle("is-an", an);
        c.knopf.classList.toggle("ist-leer", Boolean(s) && !g);
        c.knopf.setAttribute("aria-pressed", String(an));
        if (!s || !g) {
          setze(c.name, "");
          setze(c.wert, !s ? "…" : welche === "eigen" ? "noch keine" : s.grund === "verdeckt" ? "verdeckt" : "noch frei");
          c.knopf.classList.remove("ist-vorne", "ist-geschlagen");
          c.knopf.title = welche === "eigen"
            ? "Deine Bestmarke – nach deiner ersten Runde steht sie hier."
            : s?.grund === "verdeckt" ? "Die Rangliste dieses Turniers bleibt bis zum Schluss verdeckt." : "Platz 1 – noch hat hier niemand gespielt.";
          return;
        }
        setze(c.name, welche === "erster" ? g.name : "");
        // Im Gleichschritt (alle gleich schnell) sagt der laufende Stand
        // nichts: Dort steht die Zahl vom Schluss.
        const soll = gespielt() && !gleichschritt ? wertBei(g, ms) : g.punkte;
        if (Date.now() >= (z.meldungBis[welche] || 0)) setze(c.wert, String(soll));
        c.knopf.classList.toggle("ist-vorne", an && gespielt() && z.punkte > soll && !gleichschritt);
        c.knopf.classList.toggle("ist-geschlagen", an && Boolean(z.geschlagen[welche]));
        const wer = welche === "erster" ? `Platz 1: ${g.name}, ${g.punkte}` : `Deine Bestmarke: ${g.punkte}`;
        c.knopf.title = `${wer}${g.lauf ? " – läuft mit" : ""}. Antippen zum ${an ? "Ausblenden" : "Einblenden"}.`;
        c.knopf.setAttribute("aria-label", `${wer}. ${an ? "Wird angezeigt" : "Ausgeblendet"}.`);
      });
    }

    // Der Schalter «Alle»: wie viele mitlaufen, und während der Runde, auf
    // welchem Platz man unter ihnen liegt.
    function zeichneAlle(s, w, ms) {
      const c = schalter.alle;
      const n = s?.alle?.length || 0;
      const an = n > 0 && w.alle;
      c.knopf.disabled = !s || !n;
      c.knopf.classList.toggle("is-an", an);
      c.knopf.classList.toggle("ist-leer", Boolean(s) && !n);
      c.knopf.setAttribute("aria-pressed", String(an));
      setze(c.name, "");
      if (!s || !n) {
        setze(c.wert, !s ? "…" : s.grund === "verdeckt" ? "verdeckt" : "noch keine");
        c.knopf.classList.remove("ist-vorne");
        c.knopf.title = s?.grund === "verdeckt" ? "Die Rangliste dieses Turniers bleibt bis zum Schluss verdeckt." : "Alle anderen – noch hat niemand einen Lauf hinterlegt.";
        return;
      }
      const { rang, von } = rangUnterAllen(ms);
      if (Date.now() >= (z.meldungBis.alle || 0)) setze(c.wert, gespielt() && !gleichschritt ? `${rang}/${von}` : String(n));
      c.knopf.classList.toggle("ist-vorne", an && gespielt() && rang === 1 && !gleichschritt);
      const wer = `Alle anderen: ${n} ${n === 1 ? "Lauf" : "Läufe"}`;
      c.knopf.title = `${wer} – fliegen mit. Antippen zum ${an ? "Ausblenden" : "Einblenden"}.`;
      c.knopf.setAttribute("aria-label", `${wer}. ${an ? "Werden angezeigt" : "Ausgeblendet"}.`);
    }

    function melde(welche, text) {
      const c = schalter[welche];
      setze(c.wert, text);
      z.meldungBis[welche] = Date.now() + 1300;
      z.zuletzt[welche] = Date.now();
      c.knopf.classList.remove("is-pop");
      void c.knopf.offsetWidth;
      c.knopf.classList.add("is-pop");
    }

    // Überholt? Zweierlei: Wer mit Aufzeichnung mitläuft, kann man unterwegs
    // überholen – und wieder verlieren. Seine Zahl vom Schluss schlägt man
    // einmal, und das ist der Moment mit Ton.
    function pruefe() {
      const s = z.stand;
      if (!s || s.aus || !z.laeuft) return;
      const w = wahl();
      const ms = zeit();
      if (schalter.alle && w.alle && z.stand.alle?.length && !gleichschritt) {
        // Unter allen ein Platz nach vorn: kurz gemeldet.
        const { rang } = rangUnterAllen(ms);
        if (z.rangAlle && rang < z.rangAlle && ms > 1200 && Date.now() - (z.zuletzt.alle || 0) > 2500) melde("alle", `${rang}. Platz`);
        z.rangAlle = rang;
      }
      ARTEN.forEach((welche) => {
        if (welche === "alle") return;
        const g = gegnerVon(welche);
        if (!g || !w[welche]) return;
        const vorne = z.punkte > wertBei(g, ms);
        if (!z.geschlagen[welche] && z.punkte > g.punkte) {
          z.geschlagen[welche] = true;
          melde(welche, welche === "eigen" ? "Bestmarke!" : g.ich ? "Rekord!" : "geschlagen!");
          window.ArcadeKlang?.ton?.("ueberholt");
          kids()?.vibrate?.([12, 30, 12]);
        } else if (g.lauf && vorne && !z.vorne[welche] && ms > 1200 && !gleichschritt
          && Date.now() - (z.zuletzt[welche] || 0) > 2500) {
          melde(welche, "überholt!");
        }
        z.vorne[welche] = vorne;
      });
    }

    function stoppe() {
      if (z.ticker) { window.clearInterval(z.ticker); z.ticker = null; }
    }

    function tick() {
      if (!z.laeuft) return;
      probe(z.auf, zeit(), z.punkte, z.ort);
      pruefe();
      zeichne();
    }

    // Wer gegen wen: frisch bei jeder Runde, damit ein neuer Platz 1 auch
    // gleich als solcher dasteht. Im Turnier erst, wenn das Turnier gelesen
    // ist – vorher weiss niemand, ob es überhaupt Gegner zeigen will.
    function lade(nr, versuch) {
      if (live()) return;
      const t = turnier();
      const lage = t?.geistLage?.() || null;
      if (t && (!lage || !lage.geladen)) {
        if (versuch < 60) window.setTimeout(() => { if (nr === z.ladung) lade(nr, versuch + 1); }, 250);
        return;
      }
      ladeStand(spiel, art, lage?.t ? lage : null, fassung, mitAllen).then((stand) => {
        if (nr !== z.ladung) return;
        z.stand = stand;
        zeichne();
      });
    }

    function runde() {
      stoppe();
      z.laeuft = false;
      z.t0 = 0;
      z.endeMs = 0;
      z.punkte = 0;
      z.ort = null;
      z.auf = neueAufzeichnung();
      z.vorne = {};
      z.geschlagen = {};
      z.meldungBis = {};
      z.zuletzt = {};
      z.rangAlle = 0;
      z.ladung += 1;
      zeichne();
      lade(z.ladung, 0);
    }

    // Vorne steht im Turnier inzwischen jemand anders, oder niemand mehr
    // (turnier.js, frischLaden): Vor der Runde die Gegner noch einmal holen.
    // Mitten in einer Runde nicht – da bleibt, gegen wen sie begann.
    window.addEventListener("mini-turnier-spitze", (ereignis) => {
      if (ereignis.detail?.spiel !== spiel || z.laeuft || z.endeMs > 0) return;
      z.ladung += 1;
      lade(z.ladung, 0);
    });

    function los() {
      if (z.laeuft) return;
      z.laeuft = true;
      z.t0 = jetztMs();
      z.vorlauf = vorlauf ? vorlauf() : null;
      z.endeMs = 0;
      if (art === "tempo") sender()?.los?.("o", () => zufall?.saat?.() ?? null);
      probe(z.auf, 0, z.punkte, z.ort);
      stoppe();
      z.ticker = window.setInterval(tick, 150);
      zeichne();
    }

    function takt(punkte, ort = null) {
      z.punkte = Math.max(0, Math.round(Number(punkte) || 0));
      if (ort) z.ort = ort;
      if (ort) live()?.lage?.(z.punkte, ort);
      if (!z.laeuft) return;
      if (ort && art === "tempo") sender()?.probe?.("o", zeit(), z.punkte, ort);
      probe(z.auf, zeit(), z.punkte, z.ort);
      pruefe();
    }

    function ende(punkte) {
      if (punkte !== undefined) z.punkte = Math.max(0, Math.round(Number(punkte) || 0));
      const lief = z.laeuft;
      const ms = zeit();
      if (lief) {
        probe(z.auf, ms, z.punkte, z.ort);
        z.auf.p[z.auf.p.length - 1] = z.punkte;
        pruefe();
      }
      z.laeuft = false;
      z.endeMs = Math.max(1, ms);
      stoppe();
      zeichne();
      if (!lief) return null;
      if (art === "tempo") sender()?.ende?.("o", ms, z.punkte);
      const bahn = art === "tempo" && z.auf.p.length ? packe(z.auf, zufall?.saat?.() ?? null, z.vorlauf, eingabeVon(spiel)) : "";
      // Der eigene beste Lauf bleibt auf dem Gerät – auch ohne Namen, auch
      // ohne Netz.
      if (z.punkte > 0 && z.punkte > (eigenerLauf(spiel, fassung)?.punkte || 0)) {
        merkeLauf(spiel, z.punkte, bahn, fassung);
      }
      return bahn ? { level: fassung, bahn } : null;
    }

    // Wer gerade angezeigt wird – für das Bild des Spiels. Liegt man selbst
    // auf Platz 1, liefe die eigene Bestmarke genau unter dem ersten Geist
    // her; dann steht sie nur einmal da.
    function gegner() {
      // Im Live-Modus: wer gerade mitspielt, aus seiner Lage (live-spiel.js).
      if (live()) return live().gegner?.() || [];
      const s = z.stand;
      if (!s || s.aus) return [];
      const w = wahl();
      const raus = [];
      ARTEN.forEach((welche) => {
        const g = gegnerVon(welche);
        if (!g || !w[welche]) return;
        if (welche === "eigen" && raus[0]?.ich && raus[0].punkte === g.punkte) return;
        raus.push({ art: welche, name: g.name, punkte: g.punkte, lauf: g.lauf, ich: Boolean(g.ich), farbe: FARBE[welche] });
      });
      // Alle anderen hinten an: Sie werden zuerst gezeichnet, Platz 1 und
      // die Bestmarke liegen darüber.
      if (schalter.alle && w.alle) {
        alleAndern().forEach((g) => raus.unshift({ art: "alle", name: g.name, punkte: g.punkte, lauf: g.lauf, ich: false, farbe: FARBE.alle }));
      }
      return raus;
    }

    window.addEventListener("pagehide", stoppe);

    const steuerung = { runde, los, takt, ende, gegner, zeit, leiste };
    angemeldet.push({ spiel, art, steuerung, z });
    return steuerung;
  }

  const angemeldet = [];

  /*
   * Die Namen über den Geistern im Bild – für alle Spiele gleich.
   *
   *   g        der Zeichenkontext, im Massstab des Bildes (CSS-Pixel)
   *   orte     [{ name, art, farbe, sx, sy, blass, weit }] – sx, sy: wo der
   *            Name im Bild steht; weit: was am Rand dazu steht ("+12 m")
   *   bild     { breit, hoch, oben } – oben: so weit bleibt der Rand frei
   *
   * Wer ausserhalb des Bildes ist, steht als Hinweis am Rand – Platz 1 und
   * die Bestmarke; die vielen unter «Alle» nicht, sonst stünde der Rand voll.
   */
  // oben: so weit bleibt der Rand frei – auf dem Handy, was unter den
  // Knöpfen liegt (game-shell.js, frei).
  function namen(g, orte, { breit, hoch, oben = window.LernappGameShell?.frei?.() || 0 }) {
    const gross = Math.round(clamp(hoch * 0.028, 10, 13));
    g.save();
    g.font = `800 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "bottom";
    g.lineWidth = 3;
    g.strokeStyle = "rgba(20, 24, 50, 0.65)";
    orte.forEach((o) => {
      if (!(o.blass > 0)) return;
      const text = o.art === "eigen" ? "Bestmarke" : o.name;
      const drin = o.sx >= 0 && o.sx <= breit && o.sy >= oben && o.sy <= hoch + gross;
      g.globalAlpha = o.blass;
      // Wem im Live-Modus zugeschaut wird: sein Name gross an der Figur, auf
      // einem Schild – er ist die Figur, kein Geist.
      if (o.ziel) {
        if (!drin) return;
        g.save();
        g.font = `900 ${gross + 3}px system-ui, sans-serif`;
        const w = g.measureText(text).width + 16;
        const h = gross + 10;
        const x = clamp(o.sx, w / 2 + 4, breit - w / 2 - 4);
        g.fillStyle = "rgba(20, 24, 50, 0.78)";
        g.beginPath();
        if (g.roundRect) g.roundRect(x - w / 2, o.sy - h - 2, w, h, h / 2);
        else g.rect(x - w / 2, o.sy - h - 2, w, h);
        g.fill();
        g.fillStyle = "#ffffff";
        g.fillText(text, x, o.sy - 6);
        g.restore();
        return;
      }
      if (drin) {
        g.strokeText(text, o.sx, o.sy);
        g.fillStyle = "#ffffff";
        g.fillText(text, o.sx, o.sy);
        return;
      }
      if (o.art === "alle") return;
      const zeile = o.weit ? `${text} ${o.weit}` : text;
      const halb = g.measureText(zeile).width / 2 + 6;
      const x = clamp(o.sx, halb, breit - halb);
      const y = clamp(o.sy, oben + gross + 4, hoch - 6);
      g.strokeText(zeile, x, y);
      g.fillStyle = o.farbe;
      g.fillText(zeile, x, y);
    });
    g.restore();
  }

  // Wo ein Geist gerade ist, für das Bild eines Spiels: ort(ms) seines Laufs,
  // ein Stück voraus für die Richtung, und wie blass er nach seinem Ende ist.
  function orte(steuerung) {
    if (!steuerung) return [];
    const ms = steuerung.zeit();
    return steuerung.gegner().filter((geg) => geg.lauf?.mitOrt).map((geg) => {
      const ort = geg.lauf.ort(ms);
      const bald = geg.lauf.ort(ms + 100);
      const fertig = geg.lauf.fertig(ms);
      return {
        ...geg,
        a: ort.a,
        b: ort.b,
        c: ort.c,
        da: bald.a - ort.a,
        db: bald.b - ort.b,
        blass: fertig ? clamp(1 - (ms - geg.lauf.dauer) / 1200, 0, 1) : 1,
      };
    }).filter((o) => o.blass > 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Wessen Lauf die Adresse zeigen will: ?zuschauen=<spieler>, aus einem
  // Turnier mit &aus=<turnier>. Kein Turnier im Sinn von turnier.js: Wer
  // zuschaut, spielt keinen Versuch.
  //
  // ?mitschauen=<kennung> heisst: live, dem Spieler folgen (mitschauer) – in
  // der App, oder mit &aus=<turnier> in diesem Turnier.
  function zuschauAdresse() {
    try {
      const p = new URLSearchParams(window.location.search);
      const aus = (p.get("aus") || "").trim().slice(0, 64);
      const mit = (p.get("mitschauen") || "").trim().slice(0, 64);
      if (mit) return { spieler: mit, aus, live: true, wer: (p.get("wer") || "").trim().slice(0, 24) };
      const spieler = (p.get("zuschauen") || "").trim().slice(0, 64);
      if (!spieler) return null;
      // Der Lauf von eben (ebenAnsehen): aus diesem Tab, nicht aus der Datenbank.
      if (spieler === EBEN) return { spieler, aus: "", eben: true };
      return { spieler, aus };
    } catch { return null; }
  }

  // Den Lauf holen – aus der Hall of Fame oder aus dem Turnier. Ohne Saat
  // lässt er sich nur in einem Spiel mit immer derselben Welt anschauen.
  // mitZuegen: ein Spiel ohne Figur, das seine Züge nachbaut.
  //
  // Ein Turnier ohne Replays lässt keinen Lauf anschauen, eines mit
  // verdeckter Rangliste erst am Schluss – auch nicht über eine Adresse, die
  // jemand von Hand tippt ({ gesperrt }).
  //
  // Gezeigt wird nur der Lauf, dessen Punkte in der Liste stehen (cloud.js,
  // turnierLauf) – nie ein älterer neben einer neueren Zahl. Nur der
  // Adminbereich (streng: false) zeigt auch einen früheren; sein ▶ sagt es
  // dann (admin.js, ansehenKnopf).
  async function ladeLauf(spiel, fassung, { spieler, aus, eben }, fest, mitZuegen = false, { streng = true } = {}) {
    if (eben) return ladeEben(spiel, fassung, fest, mitZuegen);
    // Auch ein Lauf aus einer früheren Fassung, wenn die Runde gleich geblieben
    // ist (mini-games.js, passtFassung) – der ▶ in der Liste gilt genauso.
    const passt = (g) => g.level === fassung || Boolean(mini()?.passtFassung?.(spiel, g.level));
    const frage = mini()?.fassungsFrage?.(spiel) === "" ? "" : fassung;
    let geist = null;
    if (aus) {
      const t = await vielleicht(() => cloud()?.turnier?.(aus));
      if (t && (t.ohneReplay || (t.verdeckt && window.LernappTurnier?.lage?.(t) !== "beendet"))) return { gesperrt: true };
      const eintrag = t && cloud()?.turnierLauf ? await vielleicht(() => cloud().meinTurnierEintrag?.(aus, { game: spiel, spieler })) : null;
      geist = eintrag
        ? await vielleicht(() => cloud().turnierLauf(t, spiel, spieler, { punkte: eintrag.punkte, level: frage }))
        : await vielleicht(() => cloud()?.turnierGeist?.(aus, spiel, spieler));
      if (geist && !passt(geist)) geist = null;
    } else {
      const gefunden = await vielleicht(() => cloud()?.geister?.(spiel, [spieler], frage));
      geist = (gefunden || []).find(passt) || null;
      const eintrag = geist && streng ? await vielleicht(() => cloud()?.meinErgebnis?.(spiel, spieler)) : null;
      if (eintrag && eintrag.punkte !== geist.punkte) geist = null;
    }
    if (!geist) return null;
    const lauf = mitZuegen ? zugAbspieler(geist.bahn) : abspieler(geist.bahn, { winkel: cIstWinkel(spiel) });
    if (!lauf || (!mitZuegen && !lauf.mitOrt) || (!fest && lauf.saat === null)) return null;
    return { name: geist.name, punkte: geist.punkte, level: geist.level, lauf };
  }

  // Der Lauf von eben (ebenAnsehen) – nur in diesem Spiel und in seiner
  // Fassung; aus einer älteren Fassung liefe er in einer anderen Welt.
  function ladeEben(spiel, fassung, fest, mitZuegen) {
    const e = ebenLesen();
    if (!e || e.spiel !== spiel || e.level !== fassung) return null;
    const lauf = mitZuegen ? zugAbspieler(e.bahn) : abspieler(e.bahn, { winkel: cIstWinkel(spiel) });
    if (!lauf || (!mitZuegen && !lauf.mitOrt) || (!fest && lauf.saat === null)) return null;
    return { name: "Dein Lauf", punkte: e.punkte, lauf };
  }

  // Ob sich ein Lauf anschauen lässt – für den ▶ in der Liste.
  function ansehbar(bahn, fest = false, mitZuegen = false) {
    if (mitZuegen) {
      const d = entpackeZuege(bahn);
      return Boolean(d) && (fest || d.s !== null);
    }
    const d = entpacke(bahn);
    return Boolean(d?.a) && (fest || d.s !== null);
  }

  // Beim Zuschauen gehört kein Tipp und keine Taste dem Spiel – auch nicht in
  // dem Augenblick, bevor der Lauf geladen ist (sonst begänne dort eine
  // Runde, die in die Hall of Fame käme). Frei bleiben die Knöpfe oben und
  // die Tafel am Schluss – auch der Ton mit seinem Regler (kids.js): Er hängt
  // nicht in der Leiste, sondern am Dokument, und war bis November 2026
  // beim Zuschauen nicht zu bedienen.
  let laufUhrHier = null;
  const GESPERRT = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click", "keydown", "keyup"];
  const FREI = ".gz-leiste, .gz-tafel, .gz-steuer, .cm-bar, .cm-vollbild, .sound-toggle, .ton-regler";
  function sperreEingaben() {
    const sperrt = (ereignis) => {
      if (ereignis.target?.closest?.(FREI)) return;
      if (ereignis.type.startsWith("key") && ereignis.key === "Tab") return;
      ereignis.stopPropagation();
    };
    GESPERRT.forEach((typ) => window.addEventListener(typ, sperrt, { capture: true }));
  }

  /*
   * Ein Spiel, das man anschauen kann, fragt beim Laden:
   *
   *   const zuschauer = LernappGeist.zuschauer({ host, spiel, fassung, zufall,
   *     einheit: "m", nochmal: () => … });
   *
   * null heisst: Hier wird gespielt, nicht zugeschaut. Sonst:
   *
   *   zuschauer.laden      Promise – ob es den Lauf gibt; die Saat hält
   *                        danach den Zufall des Spiels fest
   *   zuschauer.los()      die Wiedergabe beginnt (nach dem Aufbau der Welt)
   *   zuschauer.stand()    { a, b, c, va, vb, ab, punkte, t } – wo der
   *                        Läufer jetzt ist, wie schnell er sich bewegt und
   *                        wie er nach oben beschleunigt
   *   zuschauer.weiter()   falsch, sobald der Lauf zu Ende ist: Steht er am
   *                        Schluss still (nach einem Sturz, stillAb), schon
   *                        dort – dann zeigt das Spiel den Sturz, und die
   *                        Tafel mit «Nochmal» und «Zurück» kommt erst nach
   *                        der stillen Zeit, wie damals im Spiel
   *
   * Ein Spiel ohne Figur im Bild sagt zuege: true und bekommt statt stand()
   * dieselben Fragen wie beim Zuschauen im Multiplayer (live-spiel.js):
   *
   *   zuschauer.jetzt()          die Zeit des Laufs, die gerade im Bild ist
   *   zuschauer.seit(t0, bis)    seine Züge nach t0 bis einschliesslich bis
   *   zuschauer.letzte(bis)      der letzte Zug bis dahin
   *   zuschauer.naechste(bis)    der nächste danach
   *
   * Oben steht, wessen Lauf das ist, und ein Knopf, der jederzeit beendet.
   */
  function zuschauer({ host, spiel, fassung = LEVEL, zufall = null, fest = false, einheit = "", nochmal = null, zuege: mitZuegen = false }) {
    const wo = zuschauAdresse();
    if (!wo || !host) return null;
    if (!einheit) einheit = mini()?.einheit?.(spiel) || "";
    if (wo.live) return mitschauer({ host, spiel, zufall, einheit, mitZuegen, wo });
    sperreEingaben();
    // Die Uhr des Laufs: basis ms des Laufs, als die Wand anker zeigte
    // (performance.now) – von da an im Tempo tempo, oder angehalten. ab: wo
    // der nächste Start beginnt (Zurückspulen, springe).
    const z = { lauf: null, name: "", punkte: 0, level: "", t0: 0, fertig: false, uhr: null, basis: 0, anker: 0, tempo: 1, halt: false, ab: null };
    // Aus dem Adminbereich (?von=admin, admin.js ansehenKnopf) geht es dorthin
    // zurück – im Fenster über ihm, indem das Fenster zugeht.
    const ausAdmin = Boolean(mini()?.ausAdmin?.());
    // Der Lauf von eben (ebenAnsehen) führt zurück ins Spiel, von dem er kam.
    const eben = wo.eben ? ebenLesen() : null;
    const ziel = ausAdmin ? "/admin"
      : wo.eben ? (eben?.zurueck || window.location.pathname || "/")
        : wo.aus ? (window.LernappTurnier?.seitenLink?.(wo.aus) || "/") : "/";
    const zurueck = () => {
      if (ausAdmin && mini()?.schliesseAdminFenster?.()) return;
      if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(ziel);
      else window.location.href = ziel;
    };

    const leiste = el("div", "gz-leiste");
    const titel = el("span", "gz-titel", "Lauf wird geladen …");
    const zu = el("button", "gz-zu", "Beenden");
    zu.type = "button";
    zu.addEventListener("click", zurueck);
    leiste.append(el("span", "gz-zeichen", "▶"), titel, zu);
    const tafel = el("div", "gz-tafel");
    tafel.hidden = true;
    host.append(leiste, tafel);
    host.dataset.gegner = "an";
    host.dataset.zuschauen = "an";

    function zeigeTafel(text, mitNochmal) {
      tafel.replaceChildren();
      const karte = el("div", "gz-karte");
      karte.append(el("p", "gz-text", text));
      const knoepfe = el("div", "gz-knoepfe");
      if (mitNochmal && nochmal) {
        const wieder = el("button", "gz-knopf gz-nochmal", "Nochmal");
        wieder.type = "button";
        wieder.addEventListener("click", () => { tafel.hidden = true; nochmal(); });
        knoepfe.append(wieder);
      }
      const weg = el("button", "gz-knopf gz-zurueck", wo.eben ? "Zurück zum Spiel" : "Zurück");
      weg.type = "button";
      weg.addEventListener("click", zurueck);
      knoepfe.append(weg);
      karte.append(knoepfe);
      tafel.append(karte);
      tafel.hidden = false;
    }

    const laden = ladeLauf(spiel, fassung, wo, fest, mitZuegen, { streng: !ausAdmin }).then((g) => {
      if (g?.gesperrt) {
        titel.textContent = "Kein Replay";
        zeigeTafel("In diesem Turnier lassen sich die Läufe nicht anschauen.", false);
        return false;
      }
      if (!g) {
        titel.textContent = "Kein Lauf";
        zeigeTafel(wo.eben ? "Der Lauf von eben ist nicht mehr da." : "Von diesem Lauf gibt es keine Aufzeichnung. Sie entsteht beim nächsten Rekord.", false);
        return false;
      }
      z.lauf = g.lauf;
      z.name = g.name;
      z.punkte = g.punkte;
      z.level = g.level || fassung;
      if (g.lauf.saat !== null) zufall?.halte?.(g.lauf.saat);
      titel.textContent = `${g.name} · ${g.punkte}${einheit ? ` ${einheit}` : ""}`;
      balken.max = String(Math.max(1, Math.round(g.lauf.dauer || 0)));
      return true;
    });

    const zeit = () => (!z.t0 ? 0 : z.halt ? z.basis : z.basis + (performance.now() - z.anker) * z.tempo);
    function stelleUhr(ms) {
      z.basis = Math.max(0, ms);
      z.anker = performance.now();
    }
    function tafelZeigen() {
      if (z.fertig) return;
      z.fertig = true;
      const wieviel = `${z.punkte}${einheit ? ` ${einheit}` : ""}`;
      zeigeTafel(wo.eben ? `Das war dein Lauf: ${wieviel}.` : `Das war der Lauf von ${z.name}: ${wieviel}.`, true);
    }
    // Für die Uhr oben (game-shell.js, laufUhr): Sie geht mit dem Lauf.
    laufUhrHier = () => (z.t0 ? zeit() : null);

    /*
     * Spulen und Tempo, unten im Bild (Dezember 2026): anhalten, der Balken
     * durch den ganzen Lauf, ½× 1× 2×. Vorwärts springt nur die Uhr – das
     * Spiel holt nach, was dazwischen lag, wie nach einer Zeit im
     * Hintergrund. Zurück fängt es von vorn an, mit derselben Welt
     * (nochmal), und die Uhr steht gleich am Ziel: Was bis dorthin geschah,
     * rechnet es in einem Zug nach.
     */
    const TEMPI = [0.5, 1, 2];
    const steuer = el("div", "gz-steuer");
    steuer.hidden = true;
    const halten = el("button", "gz-halt");
    halten.type = "button";
    const balken = el("input", "gz-balken");
    balken.type = "range";
    balken.min = "0";
    balken.step = "any";
    balken.setAttribute("aria-label", "Stelle im Lauf");
    const uhrText = el("span", "gz-uhr");
    const tempoWahl = el("div", "gz-tempi");
    tempoWahl.setAttribute("role", "group");
    tempoWahl.setAttribute("aria-label", "Tempo");
    const tempoKnoepfe = TEMPI.map((wert) => {
      const k = el("button", "gz-tempo", wert === 0.5 ? "½×" : `${wert}×`);
      k.type = "button";
      k.dataset.tempo = String(wert);
      k.setAttribute("aria-label", wert === 0.5 ? "Halbes Tempo" : wert === 2 ? "Doppeltes Tempo" : "Normales Tempo");
      k.addEventListener("click", () => setzeTempo(wert));
      tempoWahl.append(k);
      return k;
    });
    steuer.append(halten, balken, uhrText, tempoWahl);
    host.append(steuer);

    const mmss = (ms) => {
      const s = Math.max(0, Math.floor(ms / 1000));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    };
    let gezeigtStand = "";
    function zeigeSteuer() {
      const dauer = z.lauf?.dauer || 0;
      const t = Math.min(zeit(), dauer);
      if (!ziehen) balken.value = String(t);
      const gezeigt = ziehen ? Number(balken.value) : t;
      // Jedes Bild – geschrieben wird nur, was sich geändert hat.
      const text = `${mmss(gezeigt)} / ${mmss(dauer)}`;
      if (uhrText.textContent !== text) uhrText.textContent = text;
      const steht = z.halt || z.fertig;
      if (gezeigtStand !== `${steht}|${z.tempo}`) {
        gezeigtStand = `${steht}|${z.tempo}`;
        halten.classList.toggle("ist-halt", steht);
        halten.textContent = steht ? "▶" : "❚❚";
        halten.setAttribute("aria-label", steht ? "Weiter" : "Anhalten");
        tempoKnoepfe.forEach((k) => k.setAttribute("aria-pressed", String(Number(k.dataset.tempo) === z.tempo)));
      }
    }
    let bild = 0;
    function steuerTakt() {
      bild = 0;
      if (steuer.hidden || !steuer.isConnected) return;
      zeigeSteuer();
      bild = window.requestAnimationFrame(steuerTakt);
    }

    // Die Tafel am Schluss bei einem Lauf, der vorher stillsteht (stillAb,
    // weiter): im Tempo des Laufs, und angehalten gar nicht.
    function tafelPlanen(t) {
      if (z.uhr) window.clearTimeout(z.uhr);
      z.uhr = null;
      if (z.fertig || z.halt || !z.lauf || !z.t0) return;
      const t0 = z.t0;
      z.uhr = window.setTimeout(() => {
        z.uhr = null;
        if (z.t0 === t0 && !z.halt && zeit() >= z.lauf.dauer) tafelZeigen();
      }, Math.max(0, (z.lauf.dauer + 400 - t) / z.tempo));
    }
    function nachUhr() {
      if (z.uhr) window.clearTimeout(z.uhr);
      z.uhr = null;
      steuerObjekt?.weiter?.();
      zeigeSteuer();
    }

    function setzeTempo(wert) {
      if (!TEMPI.includes(wert) || wert === z.tempo) return;
      stelleUhr(zeit());
      z.tempo = wert;
      nachUhr();
    }
    function setzeHalt(an) {
      if (z.fertig && !an) { springe(0); return; }
      if (Boolean(an) === z.halt || !z.t0) return;
      stelleUhr(zeit());
      z.halt = Boolean(an);
      nachUhr();
    }
    halten.addEventListener("click", () => setzeHalt(!(z.halt || z.fertig)));

    function springe(ms) {
      if (!z.lauf || !z.t0) return;
      const ziel = Math.max(0, Math.min(Number(ms) || 0, z.lauf.dauer));
      if (!z.fertig && ziel >= zeit()) {
        stelleUhr(ziel);
        nachUhr();
        return;
      }
      z.ab = ziel;
      tafel.hidden = true;
      if (nochmal) nochmal();
      else { z.ab = null; z.fertig = false; stelleUhr(ziel); nachUhr(); }
    }
    // Beim Ziehen: vorwärts gleich, zurück höchstens fünfmal je Sekunde –
    // jedes Zurück baut die Welt neu; das letzte kommt auf jeden Fall.
    // gewollt: die Stelle der letzten Eingabe. Der Balken selbst zeigt gleich
    // wieder die Uhr (zeigeSteuer) – mit den Pfeiltasten gibt es kein
    // Ziehen, und «change» käme sonst mit der alten Stelle.
    let ziehen = false;
    let gewollt = null;
    let zuletztZiel = null;
    let zuletztZurueck = 0;
    let nachzug = 0;
    function hinZu(ziel) {
      zuletztZiel = ziel;
      springe(ziel);
    }
    function zurueckGedrosselt() {
      if (nachzug) return;
      const warte = 200 - (performance.now() - zuletztZurueck);
      if (warte <= 0) {
        zuletztZurueck = performance.now();
        hinZu(gewollt);
        return;
      }
      nachzug = window.setTimeout(() => {
        nachzug = 0;
        if (gewollt === null || gewollt === zuletztZiel) return;
        zuletztZurueck = performance.now();
        hinZu(gewollt);
      }, warte);
    }
    balken.addEventListener("pointerdown", () => { ziehen = true; });
    const losgelassen = () => { ziehen = false; };
    balken.addEventListener("pointerup", losgelassen);
    balken.addEventListener("pointercancel", losgelassen);
    balken.addEventListener("input", () => {
      gewollt = Number(balken.value);
      if (!z.fertig && gewollt >= zeit()) hinZu(gewollt);
      else zurueckGedrosselt();
      zeigeSteuer();
    });
    balken.addEventListener("change", () => {
      ziehen = false;
      const ziel = gewollt ?? Number(balken.value);
      gewollt = null;
      if (nachzug) window.clearTimeout(nachzug);
      nachzug = 0;
      if (ziel !== zuletztZiel) {
        zuletztZurueck = performance.now();
        hinZu(ziel);
      }
      zuletztZiel = null;
      zeigeSteuer();
    });

    let steuerObjekt = null;
    return steuerObjekt = {
      laden,
      get lauf() { return z.lauf; },
      get name() { return z.name; },
      get level() { return z.level; }, // die Fassung, aus der der Lauf stammt
      los() {
        z.t0 = performance.now();
        stelleUhr(z.ab ?? 0);
        z.ab = null;
        z.fertig = false;
        if (z.uhr) window.clearTimeout(z.uhr);
        z.uhr = null;
        tafel.hidden = true;
        steuer.hidden = !z.lauf;
        if (!bild && !steuer.hidden) bild = window.requestAnimationFrame(steuerTakt);
      },
      // Für die Prüfung im Browser und für Spiele, die es brauchen.
      springe,
      tempo: (wert) => (wert === undefined ? z.tempo : setzeTempo(wert)),
      halt: (an) => (an === undefined ? z.halt : setzeHalt(an)),
      zeit,
      // Für die Spiele, die Zug um Zug nachbauen (zuege).
      jetzt: zeit,
      seit: (t0, bis) => z.lauf?.seit?.(t0, bis) || [],
      letzte: (bis) => z.lauf?.letzte?.(bis) || null,
      naechste: (bis) => z.lauf?.naechste?.(bis) || null,
      fertig: () => Boolean(z.lauf?.fertig?.(zeit())),
      stand() {
        if (!z.lauf?.ort) return null;
        const t = Math.min(zeit(), z.lauf.dauer);
        const ort = z.lauf.ort(t);
        const vor = z.lauf.ort(Math.max(0, t - 60));
        const nach = z.lauf.ort(t + 60);
        const dt = (Math.min(t + 60, z.lauf.dauer) - Math.max(0, t - 60)) / 1000 || 0.12;
        // Die Beschleunigung nach oben, über eine Viertelsekunde je Seite –
        // für Spiele, die zeigen wollen, wann ein Triebwerk brannte.
        const h = AB_MS;
        const oben = z.lauf.ort(Math.max(0, t - h));
        const unten = z.lauf.ort(t + h);
        const ab = (unten.b - 2 * ort.b + oben.b) / ((h / 1000) ** 2);
        return { a: ort.a, b: ort.b, c: ort.c, va: (nach.a - vor.a) / dt, vb: (nach.b - vor.b) / dt, ab, punkte: z.lauf.wert(t), t };
      },
      weiter() {
        if (!z.lauf || !z.t0) return false;
        const t = zeit();
        if (!z.fertig && t > z.lauf.dauer + 400) tafelZeigen();
        // Steht der Lauf am Schluss still (stillAb), war er dort zu Ende –
        // das Spiel zeigt jetzt seinen Sturz, die Tafel kommt danach, auch
        // wenn das Spiel nicht mehr fragt.
        const still = z.lauf.stillAb ?? z.lauf.dauer;
        if (still < z.lauf.dauer && t > still + TAKT_MS) {
          if (!z.fertig && !z.uhr) tafelPlanen(t);
          return false;
        }
        return !z.fertig;
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Live mitschauen: zuschauen
  // ---------------------------------------------------------------------------
  /*
   * ?mitschauen=<kennung>: Diese Seite folgt einem Spieler – nicht einem
   * Lauf. Was er gerade spielt – in der App, oder mit &aus=<turnier> in
   * diesem Turnier –, kommt aus der Realtime Database (cloud.js,
   * mitschauenHoeren; geschrieben von Live mitschauen: senden, oben) und
   * läuft hier im eigenen Spiel ab, auf
   * demselben Weg wie ein Replay (zuschauer): dieselbe Welt (die Saat der
   * Runde), dieselbe Figur, dieselben Züge – nur kurz hinter ihm her
   * (MITSCHAU_VERZUG), damit fast immer das nächste Stück schon da ist.
   *
   * Der Beobachtungsmodus bleibt, bis jemand «Beenden» tippt:
   *
   *   spielt er hier     sieht man ihm zu
   *   ein anderes Spiel  geht die Seite gleich dorthin (dieselbe Adresse,
   *                      anderes Spiel)
   *   eine neue Runde    lädt die Seite neu – mit der Welt der neuen Runde
   *   gerade nichts      steht da «<Name> spielt gerade nicht», und es geht
   *                      weiter, sobald er wieder spielt
   *
   * «Gerade nichts» heisst auch: Seine Runde ist zu Ende gespielt, oder er
   * hat seit MITSCHAU_STILL nichts geschrieben (Bildschirm aus, weggegangen).
   */
  // Anderthalb Sekunden: drei Stücke (turnier.js, MITSCHAUEN_MS) – fast
  // immer ist das nächste schon da, und die Figur läuft ohne Halt.
  const MITSCHAU_VERZUG = 1500;
  const MITSCHAU_STILL = 15000;
  // Beim Hineinkommen zählt die Uhr des Spielers: So frisch muss sein
  // letztes Lebenszeichen sein, damit seine Runde noch läuft.
  const MITSCHAU_FRISCH = 20000;

  // Eine Kennung nur für dieses Fenster – für wen zuschaut, ohne je
  // gespielt zu haben.
  function fensterKennung() {
    try {
      let id = sessionStorage.getItem("mini.zuschauId") || "";
      if (!/^mini_[a-z0-9]{12}$/.test(id)) {
        id = `mini_${Array.from({ length: 12 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("")}`;
        sessionStorage.setItem("mini.zuschauId", id);
      }
      return id;
    } catch { return ""; }
  }

  function mitschauer({ host, spiel, zufall = null, einheit = "", mitZuegen = false, wo }) {
    sperreEingaben();
    const art = mitZuegen ? "z" : "o";
    const winkel = cIstWinkel(spiel);
    const m = {
      runde: null, gelesen: new Set(), orte: [], punkte: [], zuege: [], versatz: null, ende: null,
      name: wo.wer || "", zuletzt: 0, gestartet: false, zeitMax: 0, warten: false, gesperrt: false, aus: null,
    };
    // Beenden führt zurück: ins Turnier – oder auf die Startseite, die sich
    // an diesem Spiel öffnet (sie liest, woher man kommt).
    const ziel = wo.aus ? (window.LernappTurnier?.seitenLink?.(wo.aus) || "/") : "/";
    const geh = (adresse) => {
      if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(adresse, { ersetzen: true });
      else window.location.replace(adresse);
    };
    const zurueck = () => {
      m.aus?.();
      if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(ziel);
      else window.location.href = ziel;
    };
    // Dieselbe Adresse für ein anderes Spiel.
    const adresseFuer = (anderes) => `${mini()?.spielLink?.(anderes) || "/"}?mitschauen=${encodeURIComponent(wo.spieler)}${wo.aus ? `&aus=${encodeURIComponent(wo.aus)}` : ""}${m.name || wo.wer ? `&wer=${encodeURIComponent(m.name || wo.wer)}` : ""}`;

    const leiste = el("div", "gz-leiste ist-live");
    const titel = el("span", "gz-titel", wo.wer || "Verbinde …");
    const zu = el("button", "gz-zu", "Beenden");
    zu.type = "button";
    zu.addEventListener("click", zurueck);
    const punkt = el("span", "gz-zeichen gz-live");
    punkt.setAttribute("aria-hidden", "true");
    leiste.append(punkt, titel, zu);
    const tafel = el("div", "gz-tafel");
    tafel.hidden = true;
    host.append(leiste, tafel);
    host.dataset.gegner = "an";
    host.dataset.zuschauen = "an";
    host.dataset.mitschauen = "an";

    // Die Tafel: spielt gerade nicht (mit dem, was er zuletzt hatte) – oder
    // hier lässt sich nicht zuschauen.
    function zeigeTafel(text, nebenbei = "") {
      tafel.replaceChildren();
      const karte = el("div", "gz-karte gz-warten");
      const zeile = el("p", "gz-text");
      if (!m.gesperrt) zeile.append(el("span", "gz-live"));
      zeile.append(el("span", "", text));
      karte.append(zeile);
      if (nebenbei) karte.append(el("p", "gz-neben", nebenbei));
      const knoepfe = el("div", "gz-knoepfe");
      const weg = el("button", "gz-knopf gz-zurueck", "Beenden");
      weg.type = "button";
      weg.addEventListener("click", zurueck);
      knoepfe.append(weg);
      karte.append(knoepfe);
      tafel.append(karte);
      tafel.hidden = false;
    }
    function warte(nebenbei = "") {
      m.warten = true;
      const wer = m.name || "Der Spieler";
      titel.textContent = wer;
      zeigeTafel(`${wer} spielt gerade nicht`, nebenbei);
    }
    function weiterSpielen() {
      if (!m.warten) return;
      m.warten = false;
      tafel.hidden = true;
    }

    // --- Der Lauf, der wächst --------------------------------------------------
    const nach = (liste, t) => {
      let lo = 0;
      let hi = liste.length;
      while (lo < hi) {
        const mitte = (lo + hi) >> 1;
        if (liste[mitte].t <= t) lo = mitte + 1; else hi = mitte;
      }
      return lo;
    };
    const lauf = {
      live: true,
      mitOrt: !mitZuegen,
      zuege: mitZuegen,
      get saat() { return m.runde?.saat ?? null; },
      // Ob das Ende feststeht: Bis dahin ist dauer nur, wie weit der Lauf
      // schon angekommen ist – nicht, wo er aufhört.
      get abgeschlossen() { return Boolean(m.ende); },
      get dauer() {
        const liste = mitZuegen ? m.zuege : m.orte;
        const zuletzt = liste[liste.length - 1]?.t || 0;
        const ende = m.ende?.[art];
        return Number.isFinite(ende) ? Math.max(zuletzt, ende) : zuletzt;
      },
      wert(ms) {
        const liste = mitZuegen ? m.zuege : m.punkte;
        return liste[nach(liste, ms) - 1]?.p || 0;
      },
      ort: (ms) => (m.orte.length ? kurve(m.orte, ms, { winkel, fertig: Boolean(m.ende) }) : null),
      seit: (t0, bis) => m.zuege.slice(nach(m.zuege, t0), nach(m.zuege, bis)),
      letzte: (bis) => m.zuege[nach(m.zuege, bis) - 1] || null,
      naechste: (bis) => m.zuege[nach(m.zuege, bis)] || null,
      fertig: (ms) => Boolean(m.ende) && ms > lauf.dauer,
    };
    const hatDaten = () => (mitZuegen ? m.zuege.length > 0 : m.orte.length > 0) && m.versatz !== null;

    // Wo der Spieler gerade ist, in der Uhr seines Stroms – und davon der
    // Verzug ab. Gemessen am schnellsten Stück, das je ankam: so wenig
    // hinterher wie möglich, und die Zeit läuft nie zurück.
    const zeit = () => {
      if (m.versatz === null) return 0;
      let t = performance.now() + m.versatz - MITSCHAU_VERZUG;
      if (m.ende) t = Math.min(t, lauf.dauer + 1000);
      m.zeitMax = Math.max(m.zeitMax, t);
      return Math.max(0, m.zeitMax);
    };

    let fertigLaden = null;
    const laden = new Promise((fertig) => { fertigLaden = fertig; });

    function lies(knoten) {
      m.zuletzt = performance.now();
      if (!knoten?.runde) { if (!m.gestartet) warte(); return; }
      m.name = String(knoten.name || "").slice(0, 24) || m.name;
      const r = knoten.runde;
      const frisch = Date.now() - (Number(knoten.lebt) || 0) < MITSCHAU_FRISCH;
      const laeuft = !knoten.ende && frisch;
      // Er spielt ein anderes Spiel: dorthin.
      if (r.spiel !== spiel) {
        if (laeuft && mini()?.SPIELE?.some((s) => s.id === r.spiel)) { m.aus?.(); geh(adresseFuer(r.spiel)); return; }
        if (!m.gestartet || m.ende) warte();
        return;
      }
      // Eine neue Runde in diesem Spiel: neu laden, mit ihrer Welt.
      if (m.runde && r.id !== m.runde.id) {
        if (m.gestartet) { if (laeuft) { m.aus?.(); geh(adresseFuer(spiel)); } return; }
        m.gelesen = new Set();
        m.orte = [];
        m.punkte = [];
        m.zuege = [];
        m.versatz = null;
      }
      if (!m.runde || m.runde.id !== r.id || (m.runde.saat === null && Number.isInteger(r.saat))) {
        m.runde = { id: r.id, saat: Number.isInteger(r.saat) ? r.saat : null };
      }
      // Die neuen Stücke, der Reihe nach.
      const jetzt = performance.now();
      Object.keys(knoten.teile || {}).map(Number).filter((n) => Number.isInteger(n) && !m.gelesen.has(n)).sort((a, b) => a - b).forEach((n) => {
        m.gelesen.add(n);
        let stueck = null;
        try { stueck = JSON.parse(knoten.teile[n]); } catch { return; }
        (Array.isArray(stueck?.o) ? stueck.o : []).forEach(([t, a, b, c, p]) => {
          if (m.orte.length && t <= m.orte[m.orte.length - 1].t) return;
          m.orte.push({ t, a, b, c });
          m.punkte.push({ t, p });
        });
        (Array.isArray(stueck?.z) ? stueck.z : []).forEach(([t, a, b, c, p, l]) => {
          const vor = m.zuege[m.zuege.length - 1];
          m.zuege.push({ t: vor && t <= vor.t ? vor.t + 1 : t, a, b, c, p, lage: Boolean(l) });
        });
        const j = Number(stueck?.[`j${art}`]);
        if (Number.isFinite(j)) m.versatz = m.versatz === null ? j - jetzt : Math.max(m.versatz, j - jetzt);
      });
      m.ende = knoten.ende || null;
      if (!m.gestartet) {
        // Hinein erst, wenn die Runde läuft und etwas zu sehen ist – und mit
        // ihrer Welt.
        if (!laeuft) { warte(m.ende ? `zuletzt ${m.ende.p}${einheit ? ` ${einheit}` : ""}` : ""); return; }
        if (!hatDaten() || (m.runde.saat === null && !mini()?.ANSEHBAR?.[spiel]?.fest)) return;
        if (m.runde.saat !== null) zufall?.halte?.(m.runde.saat);
        weiterSpielen();
        titel.textContent = m.name;
        fertigLaden(true);
        return;
      }
      if (laeuft) weiterSpielen();
    }

    // Darf hier überhaupt zugeschaut werden? In der App ja. Im Turnier wie
    // beim Replay: nicht ohne Replays und nicht, solange die Rangliste
    // verdeckt ist.
    function gesperrt(text) {
      m.gesperrt = true;
      titel.textContent = "Zuschauen";
      zeigeTafel(text);
      fertigLaden(false);
    }
    if (!cloud()?.mitschauenHoeren) {
      gesperrt("Zuschauen geht gerade nicht.");
    } else if (!wo.aus) {
      m.aus = cloud().mitschauenHoeren("", wo.spieler, lies);
      anmelden();
    } else {
      vielleicht(() => cloud().turnier?.(wo.aus)).then((t) => {
        if (!t) gesperrt("Dieses Turnier gibt es nicht (mehr).");
        else if (t.ohneReplay || (t.verdeckt && window.LernappTurnier?.lage?.(t) !== "beendet")) gesperrt("In diesem Turnier lässt sich nicht zuschauen.");
        else {
          m.aus = cloud().mitschauenHoeren(wo.aus, wo.spieler, lies);
          anmelden();
        }
      });
    }

    // Beim Spieler anmelden: Er sieht, wer zuschaut (zuschauerHinweis) – alle
    // zehn Sekunden neu, solange diese Seite im Bild ist, und beim Gehen ab.
    // Wer keine Kennung hat – oder sich selbst von einem zweiten Gerät aus
    // zuschaut –, bekommt eine für dieses Fenster.
    function anmelden() {
      const eigene = mini()?.kennungFallsDa?.() || "";
      const ich = eigene && eigene !== wo.spieler ? eigene : fensterKennung();
      if (!ich || ich === wo.spieler || !cloud()?.zuschauerMelden) return;
      const melde = () => {
        if (document.visibilityState !== "visible") return;
        Promise.resolve(cloud().zuschauerMelden(wo.spieler, ich, { name: (mini()?.name?.() || "").slice(0, 24), lebt: Date.now() })).catch(() => {});
      };
      melde();
      const uhr = window.setInterval(melde, 10000);
      document.addEventListener("visibilitychange", melde);
      window.addEventListener("pagehide", () => {
        window.clearInterval(uhr);
        Promise.resolve(cloud().zuschauerMelden(wo.spieler, ich, null)).catch(() => {});
      }, { once: true });
    }

    // Oben: wer, und wie viel er gerade hat.
    const anzeige = window.setInterval(() => {
      if (!m.gestartet || m.warten) return;
      const punkte = lauf.wert(Math.min(zeit(), lauf.dauer));
      titel.textContent = `${m.name} · ${punkte}${einheit ? ` ${einheit}` : ""}`;
    }, 400);
    window.addEventListener("pagehide", () => { window.clearInterval(anzeige); m.aus?.(); });

    return {
      laden,
      get lauf() { return m.gestartet || hatDaten() ? lauf : null; },
      get name() { return m.name; },
      live: true,
      los() {
        m.gestartet = true;
        tafel.hidden = true;
      },
      zeit,
      jetzt: zeit,
      seit: (t0, bis) => lauf.seit(t0, bis),
      letzte: (bis) => lauf.letzte(bis),
      naechste: (bis) => lauf.naechste(bis),
      fertig: () => lauf.fertig(zeit()),
      stand() {
        if (!m.orte.length) return null;
        const t = Math.min(zeit(), lauf.dauer);
        const ort = lauf.ort(t);
        const vor = lauf.ort(Math.max(0, t - 60));
        const nachher = lauf.ort(t + 60);
        const h = AB_MS;
        const oben = lauf.ort(Math.max(0, t - h));
        const unten = lauf.ort(t + h);
        const ab = (unten.b - 2 * ort.b + oben.b) / ((h / 1000) ** 2);
        return { a: ort.a, b: ort.b, c: ort.c, va: (nachher.a - vor.a) / 0.12, vb: (nachher.b - vor.b) / 0.12, ab, punkte: lauf.wert(t), t };
      },
      // Läuft es noch? Nein, wenn seine Runde zu Ende gespielt ist – oder
      // wenn er seit MITSCHAU_STILL nichts mehr geschrieben hat. Dann steht
      // die Tafel; kommt er zurück, geht es weiter (lies).
      weiter() {
        if (!m.gestartet) return false;
        if (m.ende && zeit() > lauf.dauer + 400) {
          if (!m.warten) warte(`zuletzt ${m.ende.p}${einheit ? ` ${einheit}` : ""}`);
          return false;
        }
        if (!m.ende && performance.now() - m.zuletzt > MITSCHAU_STILL) {
          if (!m.warten) warte();
          return false;
        }
        return !m.warten;
      },
    };
  }

  // Die Uhr des Laufs, den diese Seite gerade abspielt (zuschauer) – oder
  // null. Die Uhr oben (game-shell.js) geht beim Anschauen mit ihr: im
  // Tempo des Laufs, angehalten und gespult.
  window.LernappGeist = {
    LEVEL, TAKT_MS, AB_MS, FARBE,
    laufUhr: () => (laufUhrHier ? laufUhrHier() : null),
    fuer, wahl, setzeWahl, entpacke, abspieler, eigenerLauf, namen, orte, kurve,
    zuschauer, zuschauAdresse, ansehbar, zuege, entpackeZuege, zugAbspieler,
    // Der Lauf von eben: der Knopf Replay auf der Tafel (game-shell.js).
    ebenAnsehbar, ebenAnsehen,
    // Für die Prüfung im Browser: was die Spiele dieser Seite angemeldet haben.
    stand: () => angemeldet.map(({ spiel, art, steuerung, z }) => ({
      spiel, art, laeuft: z.laeuft, punkte: z.punkte, proben: z.auf.p.length,
      // Wer gerade im Bild mitläuft: «art:name».
      zeigt: steuerung.gegner().map((g) => `${g.art}:${g.name}`),
      stand: z.stand ? {
        aus: z.stand.aus,
        grund: z.stand.grund,
        erster: z.stand.erster ? { name: z.stand.erster.name, punkte: z.stand.erster.punkte, lauf: Boolean(z.stand.erster.lauf), ich: z.stand.erster.ich } : null,
        eigen: z.stand.eigen ? { punkte: z.stand.eigen.punkte, lauf: Boolean(z.stand.eigen.lauf) } : null,
        alle: (z.stand.alle || []).map((g) => ({ name: g.name, punkte: g.punkte })),
      } : null,
    })),
  };
})();
