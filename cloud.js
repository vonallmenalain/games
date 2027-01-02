/*
 * cloud.js – Die Bestenliste, und sonst nichts.
 * ---------------------------------------------------------------------------
 * Wer hier spielt, hat einen Link angeklickt, tippt einen Namen ein und steht
 * in der Liste – mehr passiert nicht, und mehr kann diese Datei auch nicht.
 *
 * Eigenes Firebase-Projekt (games-a0cd4), eigene Datenbank, eigene
 * Anmeldung. Mit der Kids-App hat das nichts mehr zu tun: kein gemeinsames
 * Projekt, keine gemeinsamen Konten, keine gemeinsamen Zahlen.
 *
 * Ohne Anmeldung heisst für die Spiele wörtlich ohne: Die Spielseiten laden
 * firebase-auth gar nicht erst, und request.auth ist beim Schreiben leer. Die
 * Regeln (firestore.rules) prüfen deshalb nicht, WER schreibt, sondern WAS
 * geschrieben wird – ein Dokument je Spiel und Spieler, Punkte fallen nie,
 * Versuche zählen nur hoch.
 *
 * Angemeldet wird nur im Adminbereich (admin.js). Er lädt firebase-auth
 * zusätzlich und benutzt von hier aus nur app() und db().
 *
 * Ein Dokument sieht so aus:
 *
 *   miniScores/towerStack_mini_a7f3…
 *     game       "towerStack"     welches Spiel
 *     spieler    "mini_a7f3…"     die Kennung, die das Gerät sich selbst gab
 *     name       "Jonas"          was in der Liste steht
 *     punkte     42               der Bestwert, er fällt nie
 *     versuche   7                wie oft gespielt wurde
 *     spielMs    412000           wie lange, alle Runden zusammen (ältere
 *                                 Einträge haben das Feld nicht)
 *     erstesMs / updatedAtMs      Uhrzeiten, für die Reihenfolge bei
 *                                 Gleichstand
 *     updatedAt                   die Uhr des Servers beim letzten
 *                                 Schreiben – jede Runde, jedes Umbenennen,
 *                                 jedes Zusammenführen setzt sie. Danach
 *                                 fragen die Listen auf den Geräten, was
 *                                 sich geändert hat (ergebnisse).
 *
 * Das sind Summen: Wann gespielt wurde, steht dort nicht. Deshalb hält jede
 * Runde, die dort zählt, zusätzlich ein eigenes Dokument fest – in derselben
 * Transaktion (speichere), also genau die Runden, die in miniScores zählen,
 * auch die aus einem Turnier oder einem Multiplayer:
 *
 *   miniRunden/towerStack_mini_a7f3…_7
 *     game / spieler / name       wie im Eintrag
 *     nr         7                die wievielte Runde dieses Eintrags – der
 *                                 Zähler versuche nach ihr; daher der Name
 *     punkte     38               was diese Runde brachte
 *     ms         52000            wie lange sie dauerte (höchstens 30 min)
 *     zeitMs     1761473400000    wann sie zu Ende war
 *     offline    true             ohne Netz gespielt und später hochgeladen
 *                                 (mini-games.js, sendeWartende); zeitMs ist
 *                                 dann die Zeit der Runde. Fehlt sonst.
 *     quelle     "turnier"        oder "live" (Multiplayer); fehlt bei einer
 *                                 Runde auf der Spielseite selbst
 *
 * Lesen darf sie nur der Admin: Er fragt damit, wer in einem Zeitraum was
 * gespielt hat (admin.js, Zeitraum), und sieht je Spieler jede Runde für
 * sich (admin.js, Spielverlauf). Was vor dieser Sammlung gespielt wurde,
 * steht nur in den Summen.
 *
 * Und zu jeder solchen Runde, wenn das Spiel eine Aufzeichnung mitgibt, der
 * Lauf selbst – nicht nur der beste wie in miniGeister. Er ist für die
 * Anti-Cheat-Analyse da (scripts/anti-cheat.mjs), niemand schaut ihn an, und
 * er bleibt nur, bis der Admin ihn löscht (admin.js, Anti-Cheat):
 *
 *   miniLaeufe/towerStack_mini_a7f3…_7      dieselbe ID wie die Runde
 *     game / spieler / name / nr / punkte / ms / zeitMs / quelle
 *                                 genau wie in miniRunden – die Regeln
 *                                 prüfen das gegen die Runde
 *     level      "t1"             welche Fassung des Spiels
 *     bahn       "AAEC…"          die Aufzeichnung (geist.js)
 *     zeichen    2511             wie lang sie ist – zum Zusammenzählen
 *
 * Ein eigenes Dokument nach der Runde, nicht in ihrer Transaktion: Geht der
 * Lauf nicht hinaus, bleibt die Runde, wie sie ist (speichereLauf).
 *
 * Und welche Spiele offen sind und wie der Admin sie einteilt:
 *
 *   config/miniGames
 *     spiele     ["towerStack", …]   was auf der Startseite steht
 *     tiers      { towerStack: 1 }    je Spiel eine Zahl (admin.js): das
 *                                     Tier, 8 für Top oder 1 bis 5 – oder,
 *                                     ohne Tier, was noch zu tun ist: 9 neu,
 *                                     11 testen, 10 und 14 fertig, 12 und 6
 *                                     überarbeiten, 13 und 7 löschen?
 *                                     (mini-games.js, STAND_DER_ZAHL).
 *                                     Fehlt, wo nie eingeteilt wurde.
 *     stand      { towerStack: "arbeit" }  was an einem Spiel mit Tier noch
 *                                     zu tun ist: neu, testen, arbeit,
 *                                     fertig, weg. Fehlt: fertig.
 *     zweiSpieler ["viererreihe"]     die Spiele zu zweit, die auf der
 *                                     Startseite stehen – ohne Bestenliste
 *                                     (mini-games.js, ZWEI_SPIELER), und die
 *                                     eigenen (EIGENE_SPIELE). Fehlt,
 *                                     wo nie eines angehakt wurde: keines.
 *     listenStandMs 1764…             wann der Adminbereich zuletzt Einträge
 *                                     gelöscht oder zusammengeführt hat
 *                                     (setzeListenStand): Danach liest jede
 *                                     Startseite einmal alles (ergebnisse).
 *                                     Fehlt, wo nie gelöscht wurde.
 *
 * Und die Aufzeichnung des besten Laufs, für die, die gegen ihn spielen
 * (geist.js):
 *
 *   miniGeister/<spiel>_mini_a7f3…
 *     game / spieler / name       dieselben wie nebenan
 *     punkte     742              die Runde, aus der die Aufzeichnung stammt
 *     level      "t1"             welche Fassung; ein Geist aus einer
 *                                 anderen ist hier sinnlos
 *     bahn       "AAEC…"          wo der Läufer wann war, als Text
 *
 * Eine eigene Sammlung, weil die Startseite JEDES Punkte-Dokument liest, um
 * die Hall of Fame zu bauen. Lägen die Aufzeichnungen dort, lüde jeder Besuch
 * der Startseite ein paar Kilobyte je Spieler mit, die dort niemand ansieht.
 *
 * Und wohin eine Kennung gezogen ist, die der Adminbereich zusammengeführt
 * hat (umzug, setzeUmzuege – nur der Admin schreibt):
 *
 *   miniUmzuege/mini_a7f3…
 *     nach       "mini_k2p9…"     unter dieser Kennung geht es weiter
 *     name       "Efraim"         unter diesem Namen
 *
 * Und die Turniere, jedes mit seiner eigenen kleinen Bestenliste:
 *
 *   miniTurniere/herbstcup-k3m9x2p7
 *     name, beschreibung          was auf der Turnierseite steht
 *     spiele     ["towerStack"]   was dazugehört
 *     startMs / endeMs            wann es läuft
 *     versuche   3                je Spiel; 0 heisst unbegrenzt
 *     spitzeWartet true           nur bei 0: wer in einem Spiel allein vorne
 *                                 liegt, wartet dort – siehe turnier.js.
 *                                 Fehlt bei allen anderen.
 *     zaehlt     "bester"         oder "summe": alle Versuche zusammen
 *     wertung    "platz"          oder "prozent" – siehe turnier.js
 *     aufgaben   "gleich"         oder "zufall", oder "wieErster": immer
 *                                 derselbe Lauf – siehe turnier.js
 *     sichtbar   "alle"           oder "link": nur, wer den Link hat
 *     verdeckt   false            Rangliste erst am Schluss zeigen
 *     ohneGeist  true             keine Gegner beim Spielen (geist.js).
 *                                 Fehlt, wo sie gezeigt werden.
 *     ohneReplay true             die besten Läufe lassen sich nicht
 *                                 anschauen (der ▶ in den Listen). Fehlt,
 *                                 wo sie sich anschauen lassen.
 *     ohneLive   true             kein Live: niemand sieht, wer gerade
 *                                 spielt, und niemand schaut zu
 *                                 (turnier.js, liveErlaubt). Fehlt, wo es
 *                                 Live gibt.
 *     nurLive    true             gespielt wird nur im Multiplayer
 *                                 (live.js), keine Versuche dazwischen.
 *                                 Fehlt bei allen anderen.
 *     zweiSpieler ["viererreihe"] die Spiele zu zweit im Turnier (zwei.js)
 *                                 und die eigenen (himmelszauber), ohne
 *                                 Wertung. Dann darf spiele auch leer
 *                                 sein. viererreihe: true ist das Feld von
 *                                 vorher und heisst dasselbe wie
 *                                 ["viererreihe"].
 *     aktiv      true             angehalten, wenn false
 *
 *   miniTurniere/<id>/eintraege/towerStack_mini_a7f3…
 *     game / spieler / name       wie in miniScores
 *     punkte     42               der beste Versuch oder die Summe
 *     versuche   2                wie viele begonnen wurden
 *     offen      false            ob gerade einer läuft, dessen Ergebnis
 *                                 noch aussteht
 *
 *   miniTurniere/<id>/geister/towerStack_mini_a7f3…
 *     wie miniGeister: der beste einzelne Lauf eines Spielers in diesem
 *     Turnier, für den, der gegen ihn spielt
 *
 *   miniTurniere/<id>/live/K7QM-1760368000000
 *     der Endstand eines Multiplayers, der zum Turnier gehört (live.js):
 *     name, gewicht (0–3), endstand [{ spieler, name, punkte, platz }],
 *     runden, spiele, erstelltMs. Nur der Admin schreibt ihn.
 *
 *   miniTurniere/<id>/rekorde/towerStack_mini_a7f3…_3
 *     eine Runde, die jemanden in einem Spiel allein auf Platz 1 brachte
 *     (turnier.js, ergebnis) – für den Reiter «Rekorde»:
 *     game / spieler / name       wie im Eintrag
 *     punkte     42               was danach im Eintrag stand
 *     nr         3                der wievielte Versuch
 *     zeitMs     1761473400000    wann
 *     Einmal geschrieben, nie geändert.
 *
 * Ein Turnier-Eintrag ist nicht miniScores mit anderem Namen: Ein Versuch
 * zählt dort, sobald er beginnt (turnierVersuch), und sein Ergebnis kommt
 * danach genau einmal (turnierErgebnis). firestore.rules erzählt, warum.
 */
(() => {
  "use strict";

  // Das eigene Projekt. Ein Web-API-Schlüssel ist kein Geheimnis: Er steht in
  // jeder Seite, die Firebase im Browser nutzt, und geschützt wird durch die
  // Regeln, nicht durch ihn.
  const firebaseConfig = {
    apiKey: "AIzaSyDtuKd2P0JL_We6JBmj25vHN1hEHR-Xx84",
    authDomain: "games-a0cd4.firebaseapp.com",
    projectId: "games-a0cd4",
    storageBucket: "games-a0cd4.firebasestorage.app",
    messagingSenderId: "462520409587",
    appId: "1:462520409587:web:21877e455bb1140a19c686",
    // Die Realtime Database, nur für den Live-Modus (live.js). Die Seiten
    // ohne Live laden ihr SDK gar nicht erst.
    databaseURL: "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app",
  };

  const NAME_MAX = 24;
  // Je Spiel, nicht für alle zusammen: Eine gemeinsame Grenze hiesse, dass ein
  // gut laufendes Spiel mit seinen Einträgen die eines anderen aus der Antwort
  // drängt. Gefragt wird ausserdem ohne Sortierung – das ist eine Abfrage über
  // ein einziges Feld und braucht deshalb keinen zusammengesetzten Index, also
  // keine Datei, die jemand von Hand nach Firebase bringen muss.
  const MAX_JE_SPIEL = 300;
  // Und je Gerät: ein Dokument je Spiel, mehr kann es nicht geben. Die Grenze
  // steht nur da, damit eine kaputte Kennung nicht die halbe Sammlung liest –
  // und muss deshalb über der Zahl der Spiele liegen: Bis November 2026 stand
  // hier 50, und wer mehr als 50 Spiele gespielt hatte, behielt beim
  // Umbenennen in den übrigen seinen alten Namen. scripts/pruefen.mjs passt
  // auf, dass die Spiele sie nicht wieder einholen.
  const MAX_JE_SPIELER = 250;
  // Und je Name: ein Dokument je Spiel und Gerät, auf dem er eingetragen ist.
  const MAX_JE_NAMEN = 200;
  // Wie viele Spiele eine Liste in der Datenbank höchstens nennt – dieselbe
  // Zahl wie in firestore.rules (istSpieleListe, istTurnier, istLiveErgebnis).
  const SPIELE_LISTE_MAX = 250;

  const zustand = { app: null, db: null, fehler: "" };

  // Die eine Anwendung, die alle benutzen – die Spielseiten für die
  // Bestenliste, der Adminbereich zusätzlich für die Anmeldung. Ein zweites
  // initializeApp mit demselben Namen wirft.
  function app() {
    if (zustand.app || zustand.fehler) return zustand.app;
    const firebase = window.firebase;
    if (!firebase?.initializeApp) {
      zustand.fehler = "Firebase ist nicht geladen.";
      return null;
    }
    try {
      zustand.app = firebase.apps?.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    } catch (fehler) {
      zustand.fehler = String(fehler?.message || fehler);
      console.warn("Firebase liess sich nicht starten", fehler);
      return null;
    }
    return zustand.app;
  }

  function starte() {
    if (zustand.db) return zustand.db;
    const angemeldet = app();
    if (!angemeldet) return null;
    try {
      zustand.db = window.firebase.firestore(angemeldet);
    } catch (fehler) {
      zustand.fehler = String(fehler?.message || fehler);
      console.warn("Firestore liess sich nicht starten", fehler);
      return null;
    }
    return zustand.db;
  }

  const sammlung = () => starte()?.collection("miniScores") || null;
  const geisterSammlung = () => starte()?.collection("miniGeister") || null;
  const rundenSammlung = () => starte()?.collection("miniRunden") || null;
  const laeufeSammlung = () => starte()?.collection("miniLaeufe") || null;
  // Dieselbe Grenze wie in firestore.rules. Sie steht hier ein zweites Mal,
  // damit eine zu lange Aufzeichnung gar nicht erst hinausgeht – abgewiesen
  // würde sie ohnehin, aber erst nach der Reise.
  const BAHN_MAX = 12000;
  const listenDoc = () => starte()?.doc("config/miniGames") || null;
  const jetztAufDemServer = () => window.firebase?.firestore?.FieldValue?.serverTimestamp?.() || null;

  /*
   * Der Lesezähler: was diese Seite aus Firestore gelesen hat, je Funktion –
   * so, wie Firestore abrechnet: jedes gelieferte Dokument einmal, eine leere
   * Abfrage als eines, ein Strom (onSnapshot) beim Start alle Treffer und
   * danach jedes geänderte Dokument. Was die Regeln selbst nachlesen (get,
   * exists in firestore.rules), steht nicht darin. Für die Prüfung
   * (scripts/check-lesen.mjs) und für einen Blick in die Konsole:
   * MiniCloud.lesevorgaenge().
   */
  const gelesen = { summe: 0, je: {} };
  function zaehle(wo, anzahl) {
    const n = Math.max(0, Math.round(Number(anzahl) || 0));
    if (!n) return;
    gelesen.summe += n;
    gelesen.je[wo] = (gelesen.je[wo] || 0) + n;
  }
  // Was aus dem Speicher des SDK kommt (ohne Netz), hat niemand bezahlt.
  const zaehleAbfrage = (wo, schnappschuss) => {
    if (schnappschuss && !schnappschuss.metadata?.fromCache) zaehle(wo, Math.max(1, schnappschuss.size || 0));
    return schnappschuss;
  };
  const zaehleDokument = (wo, stand) => {
    if (stand && !stand.metadata?.fromCache) zaehle(wo, 1);
    return stand;
  };
  const lesevorgaenge = () => ({ summe: gelesen.summe, je: { ...gelesen.je } });
  function lesevorgaengeZuruecksetzen() {
    gelesen.summe = 0;
    gelesen.je = {};
  }

  function lies(doc) {
    const daten = typeof doc?.data === "function" ? doc.data() : null;
    if (!daten) return null;
    const game = String(daten.game || "").trim();
    const name = String(daten.name || "").trim().slice(0, NAME_MAX);
    if (!game || !name) return null;
    return {
      id: doc.id,
      game,
      spieler: String(daten.spieler || ""),
      name,
      punkte: Math.max(0, Math.round(Number(daten.punkte) || 0)),
      versuche: Math.max(1, Math.round(Number(daten.versuche) || 1)),
      erstesMs: Number(daten.erstesMs) || 0,
      spielMs: Math.max(0, Math.round(Number(daten.spielMs) || 0)),
      updatedAtMs: Number(daten.updatedAtMs) || 0,
      // Die Uhr des Servers beim letzten Schreiben (updatedAt) – danach fragt
      // die Liste auf dem Gerät, was sich geändert hat (ergebnisse). Ältere
      // Einträge, die seither nie geschrieben wurden, haben sie nicht.
      stempelMs: serverMs(daten.updatedAt),
    };
  }

  // Ein Zeitstempel des Servers in Millisekunden, oder 0.
  function serverMs(wert) {
    try {
      const ms = typeof wert?.toMillis === "function" ? wert.toMillis() : 0;
      return Number.isFinite(ms) && ms > 0 ? ms : 0;
    } catch { return 0; }
  }

  function sauber(wert) {
    return String(wert || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  }

  /*
   * Die Ergebnisse der genannten Spiele.
   *
   * Bis November 2026 hiess das: eine Abfrage je Spiel, jedes Dokument jedes
   * Mal – die Startseite las bei jedem Aufruf die ganze Hall of Fame, gut
   * 500 Dokumente, und das 50 000 freie Lesevorgänge am Tag schnell auf. Jetzt
   * bleiben die Listen auf dem Gerät (LISTEN_SPEICHER), mit dem Stand des
   * Servers, bis zu dem sie stimmen (stand: die Uhr des Servers beim letzten
   * Schreiben, updatedAt), und gefragt wird nur nach dem, was danach
   * geschrieben wurde: eine Abfrage über ein einziges Feld, über alle Spiele,
   * ohne zusammengesetzten Index (geaendertSeit). Jede Runde, jedes
   * Umbenennen und jedes Zusammenführen setzt updatedAt – so kommt jede
   * Änderung mit.
   *
   * Ganz gelesen wird, wie vorher (vollLesen):
   *
   *   beim ersten Mal          das Gerät hat noch nichts
   *   nach einem Tag           das Sicherheitsnetz (LISTEN_VOLL_MS)
   *   nach einem Löschen       der Adminbereich setzt einen Stempel in
   *                            config/miniGames (setzeListenStand) – ein
   *                            gelöschtes Dokument sagt sonst niemandem, dass
   *                            es weg ist. Die Startseite liest das Dokument
   *                            ohnehin (konfig).
   *   ein Spiel, das fehlt     nur dieses: ein neu angehaktes, eines, das das
   *                            Gerät nie gesehen hat
   *
   * Nur ein Leser mit vielen Spielen (die Startseite, der Adminbereich) legt
   * den Speicher an: Sein Stand ist die jüngste Runde überhaupt, und die
   * Frage nach dem Geänderten ist danach kurz. Eine Spielseite allein liest
   * ihr Spiel wie vorher ganz – nach dem, was sich seit der letzten Runde in
   * einem einzigen Spiel getan hat, lässt sich ohne Index nicht fragen.
   *
   * Ein Spiel, das nicht antwortet, wirft die anderen nicht um: Die Liste
   * kommt dann ohne dieses eine – besser als eine leere Seite. Antwortet
   * keines, wirft es wie vorher, und mini-games.js nimmt, was es zuletzt
   * gesehen hat (alleErgebnisse).
   */
  const LISTEN_SPEICHER = "mini.wolke.listen";
  const STEMPEL_SPEICHER = "mini.wolke.stempel";
  const LISTEN_VOLL_MS = 24 * 60 * 60 * 1000;
  // So viel weiter zurück wird nach Geändertem gefragt, als der Stand sagt:
  // Was in dieser Zeit schon gelesen war, kommt eben noch einmal.
  const LISTEN_UEBERLAPPUNG_MS = 2 * 60 * 1000;
  const GEAENDERT_SEITE = 500;
  // Ab so vielen Spielen legt ein Leser den Speicher an (siehe oben).
  const LISTEN_AB_SPIELEN = 5;
  // Eine Spielseite fragt nach höchstens so vielen Änderungen. Sind es mehr,
  // liest sie ihr eigenes Spiel ganz – das ist dann billiger.
  const GEAENDERT_SPIELSEITE = 40;

  function liesListen() {
    try {
      const roh = JSON.parse(localStorage.getItem(LISTEN_SPEICHER) || "null");
      if (!roh || roh.v !== 1 || !Array.isArray(roh.eintraege) || !Array.isArray(roh.spiele)) return null;
      return roh;
    } catch { return null; }
  }
  function schreibeListen(speicher) {
    try {
      if (speicher) localStorage.setItem(LISTEN_SPEICHER, JSON.stringify(speicher));
      else localStorage.removeItem(LISTEN_SPEICHER);
    } catch { /* voll oder privat – dann liest die nächste Seite eben wieder alles */ }
  }

  // Der Stempel des Adminbereichs (config/miniGames, listenStandMs): wann er
  // zuletzt gelöscht oder zusammengeführt hat. Gelesen wird er mit dem
  // Dokument (konfig) und auf dem Gerät gemerkt – auch für die Spielseiten,
  // die das Dokument nicht lesen.
  function listenStand() {
    try { return Number(localStorage.getItem(STEMPEL_SPEICHER)) || 0; } catch { return 0; }
  }
  function merkeListenStand(stand) {
    const ms = Math.round(Number(stand?.exists ? stand.data()?.listenStandMs : 0) || 0);
    try { localStorage.setItem(STEMPEL_SPEICHER, String(ms)); } catch { /* privat */ }
  }

  // Ein Eintrag, wie er im Speicher steht – die Felder von lies().
  const alsGemerkt = (e) => ({
    id: e.id, game: e.game, spieler: e.spieler, name: e.name, punkte: e.punkte, versuche: e.versuche,
    erstesMs: e.erstesMs, spielMs: e.spielMs, updatedAtMs: e.updatedAtMs, stempelMs: e.stempelMs || 0,
  });

  // Ein Spiel ganz lesen – null, wenn es nicht antwortet.
  function spielLesen(ref, id) {
    return ref.where("game", "==", id).limit(MAX_JE_SPIEL).get()
      .then((schnappschuss) => (schnappschuss?.metadata?.fromCache ? null : zaehleAbfrage("ergebnisse", schnappschuss)))
      .catch((fehler) => {
        console.warn(`Die Bestenliste von ${id} konnte nicht gelesen werden`, fehler);
        return null;
      });
  }

  // Die genannten Spiele ganz: { liste, gelesen: [ids, die geantwortet haben] }.
  async function vollLesen(ref, ids) {
    const antworten = await Promise.all(ids.map((id) => spielLesen(ref, id)));
    const liste = [];
    const gelesenIds = [];
    antworten.forEach((schnappschuss, i) => {
      if (!schnappschuss) return;
      gelesenIds.push(ids[i]);
      schnappschuss.forEach((doc) => {
        const eintrag = lies(doc);
        if (eintrag) liste.push(eintrag);
      });
    });
    return { liste, gelesen: gelesenIds };
  }

  /*
   * Was seit seit (Uhr des Servers, ms) geschrieben wurde – nach der Uhr
   * aufsteigend, Seite für Seite. hoechstens: nach so vielen aufhören (null:
   * bis zum Ende). Gibt { liste, bis, voll } zurück: bis ist der Stand, bis zu
   * dem alles da ist, voll, ob es alles war. Wirft ohne Netz.
   */
  async function geaendertSeit(ref, seit, { hoechstens = null } = {}) {
    const Zeit = window.firebase?.firestore?.Timestamp;
    if (!Zeit?.fromMillis) throw new Error("Firestore ist nicht bereit.");
    const seite = hoechstens ? Math.min(GEAENDERT_SEITE, hoechstens) : GEAENDERT_SEITE;
    let frage = ref.where("updatedAt", ">", Zeit.fromMillis(Math.max(1, Math.round(seit)))).orderBy("updatedAt").limit(seite);
    const liste = [];
    let bis = seit;
    for (;;) {
      const antwort = await frage.get();
      if (antwort.metadata?.fromCache) throw Object.assign(new Error("Die Bestenliste ist gerade nicht zu haben."), { code: "unavailable" });
      zaehleAbfrage("ergebnisseGeaendert", antwort);
      antwort.forEach((doc) => {
        const eintrag = lies(doc);
        if (eintrag) liste.push(eintrag);
        bis = Math.max(bis, serverMs(doc.data()?.updatedAt));
      });
      if (antwort.size < seite) return { liste, bis, voll: true };
      if (hoechstens && liste.length >= hoechstens) return { liste, bis, voll: false };
      frage = frage.startAfter(antwort.docs[antwort.docs.length - 1]);
    }
  }

  async function ergebnisse(spiele = []) {
    const ref = sammlung();
    const ids = [...new Set((Array.isArray(spiele) ? spiele : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean))];
    if (!ref || !ids.length) return [];
    const jetzt = Date.now();
    const stempel = listenStand();
    const alt = liesListen();
    const gueltig = alt && alt.stand > 0 && jetzt - alt.vollMs >= 0 && jetzt - alt.vollMs < LISTEN_VOLL_MS
      && !(stempel > (Number(alt.stempel) || 0));
    const vieleSpiele = ids.length >= LISTEN_AB_SPIELEN;

    // Ganz – und, wenn es viele Spiele sind, als neuer Speicher.
    if (!gueltig) {
      const { liste, gelesen: da } = await vollLesen(ref, ids);
      if (!da.length) throw Object.assign(new Error("Die Bestenliste ist gerade nicht zu haben."), { code: "unavailable" });
      if (vieleSpiele) {
        schreibeListen({
          v: 1,
          stand: liste.reduce((m, e) => Math.max(m, e.stempelMs || 0), 0) || jetzt - LISTEN_VOLL_MS,
          vollMs: jetzt,
          stempel,
          spiele: da,
          eintraege: liste.map(alsGemerkt),
        });
      }
      return liste;
    }

    // Nur, was sich geändert hat.
    const speicher = { ...alt, spiele: [...alt.spiele] };
    const nachId = new Map(speicher.eintraege.map((e) => [e.id, e]));
    const abgedeckt = new Set(speicher.spiele);
    const fehlen = ids.filter((id) => !abgedeckt.has(id));
    let antwort;
    try {
      antwort = await geaendertSeit(ref, speicher.stand - LISTEN_UEBERLAPPUNG_MS,
        { hoechstens: vieleSpiele ? null : GEAENDERT_SPIELSEITE });
    } catch (fehler) {
      // Ohne Netz wie vorher: werfen. Lehnt Firestore die Frage selbst ab
      // (ein Index, der fehlt), gilt der Speicher nicht mehr – dann ganz.
      if (fehler?.code === "unavailable" || (typeof navigator !== "undefined" && navigator.onLine === false)) throw fehler;
      console.warn("Nach dem Geänderten liess sich nicht fragen – die Listen werden ganz gelesen", fehler);
      schreibeListen(null);
      return ergebnisse(ids);
    }
    const { liste: geaendert, bis, voll } = antwort;
    geaendert.forEach((e) => { if (abgedeckt.has(e.game)) nachId.set(e.id, alsGemerkt(e)); });
    speicher.stand = Math.max(speicher.stand, bis);
    // Zu viel geändert für eine Spielseite: Ihr Spiel liest sie ganz, die
    // anderen holen beim nächsten Mal nach, ab dem Stand, bis zu dem alles da
    // ist.
    const ganz = voll ? fehlen : [...new Set([...fehlen, ...ids])];
    if (ganz.length) {
      const { liste, gelesen: da } = await vollLesen(ref, ganz);
      const frisch = new Set(da);
      [...nachId.values()].forEach((e) => { if (frisch.has(e.game)) nachId.delete(e.id); });
      liste.forEach((e) => nachId.set(e.id, alsGemerkt(e)));
      da.forEach((id) => { if (!abgedeckt.has(id)) speicher.spiele.push(id); });
      if (fehlen.length && !fehlen.some((id) => frisch.has(id)) && fehlen.length === ids.length) {
        throw Object.assign(new Error("Die Bestenliste ist gerade nicht zu haben."), { code: "unavailable" });
      }
    }
    speicher.eintraege = [...nachId.values()];
    schreibeListen(speicher);
    const gefragt = new Set(ids);
    return speicher.eintraege.filter((e) => gefragt.has(e.game)).map((e) => ({ ...e }));
  }

  // Die eigene Runde gleich im Speicher – so, wie speichere sie geschrieben
  // hat. Die nächste Frage nach dem Geänderten bringt sie ohnehin noch
  // einmal, mit der Uhr des Servers.
  function merkeEintrag(e) {
    const speicher = liesListen();
    if (!speicher || !speicher.spiele.includes(e.game)) return;
    const liste = speicher.eintraege.filter((x) => x.id !== e.id);
    const alt = speicher.eintraege.find((x) => x.id === e.id);
    liste.push(alsGemerkt({ stempelMs: alt?.stempelMs || 0, ...alt, ...e }));
    schreibeListen({ ...speicher, eintraege: liste });
  }

  // Für den Adminbereich: alles, was seit seit in miniScores geschrieben
  // wurde, über alle Spiele – auch die, die es nicht mehr gibt. { liste, bis }.
  async function eintraegeSeit(seit) {
    const ref = sammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    return geaendertSeit(ref, seit);
  }

  // Ein neuer Name, gleich im Speicher (benenneUm): ids → Name.
  function merkeNamen(ids, name) {
    const speicher = liesListen();
    if (!speicher || !ids.length) return;
    const welche = new Set(ids);
    schreibeListen({ ...speicher, eintraege: speicher.eintraege.map((e) => (welche.has(e.id) ? { ...e, name } : e)) });
  }

  /*
   * Welche Spiele offen sind.
   *
   * Eine Liste, ein Dokument. Gesetzt wird sie im Adminbereich, gelesen von
   * der Startseite. Gibt es das Dokument nicht, kommt null zurück – und das
   * heisst nicht "keine", sondern "es wurde nie etwas ausgewählt". Was dann
   * gilt, entscheidet mini-games.js: alle.
   */
  /*
   * Das Dokument dazu, einmal je Seite gelesen: Die Startseite braucht es
   * dreimal (offeneSpiele, tiers, offeneZweiSpieler), der Adminbereich auch –
   * bis November 2026 hiess das drei Lesevorgänge für ein Dokument. Wer es
   * schreibt (setze…), liest danach frisch. Schlägt das Lesen fehl, wirft
   * es wie vorher, und das nächste Mal wird es noch einmal versucht.
   */
  let konfigStand = null;
  function konfig() {
    const doc = listenDoc();
    if (!doc) return Promise.resolve(null);
    if (!konfigStand) {
      konfigStand = doc.get().then((stand) => {
        zaehleDokument("konfig", stand);
        if (!stand.metadata?.fromCache) merkeListenStand(stand);
        return stand;
      });
      konfigStand.catch(() => { konfigStand = null; });
    }
    return konfigStand;
  }

  // Zum Schreiben: der Stand von jetzt, nicht der vom Laden der Seite.
  async function liesKonfigFrisch(doc) {
    return zaehleDokument("konfig", await doc.get());
  }

  async function offeneSpiele() {
    const stand = await konfig();
    if (!stand?.exists) return null;
    const liste = stand.data()?.spiele;
    if (!Array.isArray(liste)) return null;
    return liste.map((id) => String(id || "").trim()).filter(Boolean);
  }

  /*
   * Und sie setzen. Nur der Adminbereich ruft das auf, und nur er darf es –
   * die Regeln prüfen die Anmeldung und dass jeder Name zu einem Spiel
   * gehört, das es gibt.
   */
  async function setzeOffeneSpiele(spiele) {
    const doc = listenDoc();
    if (!doc) throw new Error("Firestore ist nicht bereit.");
    const liste = [...new Set((Array.isArray(spiele) ? spiele : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean))];
    // merge: Die Tiers im selben Dokument bleiben, wie sie sind – bis auf
    // die von Spielen, die es nicht mehr gibt (ohneAlteSpiele).
    const daten = { spiele: liste, updatedAtMs: Date.now(), updatedAt: jetztAufDemServer() };
    await doc.set(ohneAlteSpiele(await liesKonfigFrisch(doc), daten), { merge: true });
    konfigStand = null;
    return liste;
  }

  /*
   * Ein Spiel, das es nicht mehr gibt (wie der Wellenreiter), kann noch in
   * den gespeicherten Tiers stehen. Die Regeln lassen dort nur Spiele zu, die
   * es gibt (firestore.rules, istSpieleListe) – und merge liesse seinen
   * Schlüssel stehen: Jedes weitere Speichern scheiterte daran, auch nur ein
   * Haken. Darum fällt er im selben Schreiben weg. Welche Spiele es gibt,
   * weiss mini-games.js (SPIELE); fehlt es, bleibt alles, wie es ist.
   */
  function ohneAlteSpiele(stand, daten) {
    const bekannt = window.LernappMini?.SPIELE;
    const alt = stand?.exists ? stand.data()?.tiers : null;
    const loeschen = window.firebase?.firestore?.FieldValue?.delete;
    if (!Array.isArray(bekannt) || !bekannt.length || !alt || typeof alt !== "object" || !loeschen) return daten;
    const ids = new Set(bekannt.map((s) => s.id));
    const weg = Object.keys(alt).filter((id) => !ids.has(id));
    if (!weg.length) return daten;
    const tiers = { ...(daten.tiers || {}) };
    weg.forEach((id) => { tiers[id] = window.firebase.firestore.FieldValue.delete(); });
    return { ...daten, tiers };
  }

  /*
   * Die Tiers: wie der Admin die Spiele einteilt (admin.js) – je Spiel eine
   * Zahl, im selben Dokument wie die offenen Spiele: 8 für Top und 1 bis 5
   * sind Tiers, die übrigen sagen bei einem Spiel ohne Tier, was noch zu tun
   * ist (mini-games.js, STAND_DER_ZAHL). null heisst: nie eingeteilt, es
   * gilt die Vorgabe (mini-games.js, TIERS_VORGABE).
   *
   * staende: was an einem Spiel mit Tier noch zu tun ist, im Feld stand. Ein
   * eigenes Feld, damit ein Spiel sein Tier behält, wenn es überarbeitet
   * werden muss.
   */
  // Die Zahlen, die es gibt – wie in mini-games.js (TIERS) und den Regeln.
  const TIER_ZAHLEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  async function tiers() {
    const stand = await konfig();
    if (!stand) return null;
    const roh = stand.exists ? stand.data()?.tiers : null;
    if (!roh || typeof roh !== "object") return null;
    const raus = {};
    Object.entries(roh).forEach(([spiel, tier]) => {
      if (TIER_ZAHLEN.includes(Number(tier))) raus[String(spiel)] = Number(tier);
    });
    return raus;
  }

  // Wie in mini-games.js (STAENDE) und den Regeln.
  const STAENDE = ["neu", "testen", "arbeit", "fertig", "weg"];
  const sauberStaende = (roh) => Object.fromEntries(Object.entries(roh && typeof roh === "object" ? roh : {})
    .filter(([spiel, wert]) => String(spiel || "").trim() && STAENDE.includes(wert)));
  async function staende() {
    const stand = await konfig();
    return sauberStaende(stand?.exists ? stand.data()?.stand : null);
  }

  // Und sie setzen. offen: die Liste der offenen Spiele, falls es das Dokument
  // noch nicht gibt – die Regeln verlangen sie, und «nie ausgewählt» hiesse
  // ohnehin «alle». jeSpiel: das Feld stand, im selben Schreiben; ohne bleibt
  // es, wie es ist.
  async function setzeTiers(einteilung, offen = [], jeSpiel = null) {
    const doc = listenDoc();
    if (!doc) throw new Error("Firestore ist nicht bereit.");
    const sauber = {};
    Object.entries(einteilung || {}).forEach(([spiel, tier]) => {
      const id = String(spiel || "").trim();
      if (id && TIER_ZAHLEN.includes(Number(tier))) sauber[id] = Number(tier);
    });
    const daten = { tiers: sauber, updatedAtMs: Date.now(), updatedAt: jetztAufDemServer() };
    if (jeSpiel) daten.stand = sauberStaende(jeSpiel);
    const stand = await liesKonfigFrisch(doc);
    if (!stand.exists || !Array.isArray(stand.data()?.spiele)) {
      daten.spiele = [...new Set((offen || []).map((id) => String(id || "").trim()).filter(Boolean))];
    }
    await doc.set(ohneAlteSpiele(stand, daten), { merge: true });
    konfigStand = null;
    return sauber;
  }

  /*
   * Die Notizen des Admins zu den Spielen («Steuerung zu schwammig») – in
   * einem eigenen Dokument, config/miniNotizen: config/miniGames liest jede
   * Startseite, und was der Admin sich notiert, geht niemanden etwas an.
   * Lesen und schreiben darf es nur er (firestore.rules).
   */
  const NOTIZ_MAX = 1000;
  const notizDoc = () => starte()?.doc("config/miniNotizen") || null;
  async function spielNotizen() {
    const doc = notizDoc();
    if (!doc) return {};
    const stand = zaehleDokument("notizen", await doc.get());
    const roh = stand.exists ? stand.data()?.notizen : null;
    if (!roh || typeof roh !== "object") return {};
    return Object.fromEntries(Object.entries(roh).filter(([, text]) => typeof text === "string" && text.trim()));
  }
  // Nur, was sich geändert hat: { spiel: text }. Ein leerer Text nimmt die
  // Notiz weg.
  async function setzeSpielNotizen(geaendert) {
    const doc = notizDoc();
    const weg = window.firebase?.firestore?.FieldValue;
    if (!doc || !weg) throw new Error("Firestore ist nicht bereit.");
    const notizen = {};
    Object.entries(geaendert || {}).forEach(([spiel, text]) => {
      notizen[spiel] = String(text || "").trim().slice(0, NOTIZ_MAX) || weg.delete();
    });
    await doc.set({ notizen, updatedAtMs: Date.now(), updatedAt: jetztAufDemServer() }, { merge: true });
  }

  // Die Spiele zu zweit, die auf der Startseite stehen (zweiSpieler) – im
  // selben Dokument. Fehlt das Feld, steht keines dort. Wie bei den Tiers:
  // Gibt es das Dokument noch nicht, kommen die offenen Spiele mit (offen),
  // denn die Regeln verlangen sie. Welche es gibt, sagt mini-games.js
  // (ZWEI_SPIELER).
  async function offeneZweiSpieler() {
    const stand = await konfig();
    if (!stand) return null;
    const liste = stand.exists ? stand.data()?.zweiSpieler : null;
    if (!Array.isArray(liste)) return [];
    return liste.map((id) => String(id || "").trim()).filter((id) => zweiSpielerIds().includes(id));
  }

  /*
   * Die Vorgaben des Wochencups (admin.js, «Wochencup») – im selben
   * Dokument wie die offenen Spiele: wie viele Spiele eine Woche hat. Fehlt
   * das Feld, gelten fünf. Was eine einzelne Woche hat, steht in ihrem
   * Turnier (miniTurniere/woche-JJJJ-WW).
   */
  const WOCHE_ANZAHL = { min: 1, max: 10, vorgabe: 5 };
  async function wochencupVorgaben() {
    const stand = await konfig();
    const roh = stand?.exists ? stand.data()?.wochencup : null;
    const anzahl = Math.round(Number(roh?.anzahl));
    return { anzahl: anzahl >= WOCHE_ANZAHL.min && anzahl <= WOCHE_ANZAHL.max ? anzahl : WOCHE_ANZAHL.vorgabe };
  }
  async function setzeWochencupVorgaben({ anzahl } = {}, offen = []) {
    const doc = listenDoc();
    if (!doc) throw new Error("Firestore ist nicht bereit.");
    const zahl = Math.max(WOCHE_ANZAHL.min, Math.min(WOCHE_ANZAHL.max, Math.round(Number(anzahl) || WOCHE_ANZAHL.vorgabe)));
    const daten = { wochencup: { anzahl: zahl }, updatedAtMs: Date.now(), updatedAt: jetztAufDemServer() };
    const stand = await liesKonfigFrisch(doc);
    if (!stand.exists || !Array.isArray(stand.data()?.spiele)) {
      daten.spiele = [...new Set((offen || []).map((id) => String(id || "").trim()).filter(Boolean))];
    }
    await doc.set(ohneAlteSpiele(stand, daten), { merge: true });
    konfigStand = null;
    return { anzahl: zahl };
  }

  async function setzeZweiSpieler(spiele, offen = []) {
    const doc = listenDoc();
    if (!doc) throw new Error("Firestore ist nicht bereit.");
    const liste = [...new Set((Array.isArray(spiele) ? spiele : []).map((id) => String(id || "").trim()))]
      .filter((id) => zweiSpielerIds().includes(id));
    const daten = { zweiSpieler: liste, updatedAtMs: Date.now(), updatedAt: jetztAufDemServer() };
    const stand = await liesKonfigFrisch(doc);
    if (!stand.exists || !Array.isArray(stand.data()?.spiele)) {
      daten.spiele = [...new Set((offen || []).map((id) => String(id || "").trim()).filter(Boolean))];
    }
    await doc.set(ohneAlteSpiele(stand, daten), { merge: true });
    konfigStand = null;
    return liste;
  }

  /*
   * Der Stempel: Der Adminbereich hat Einträge gelöscht oder zusammengeführt
   * (admin.js, loesche). Ein gelöschtes Dokument sagt niemandem, dass es weg
   * ist – die Listen auf den Geräten, die nur nach Geändertem fragen
   * (ergebnisse), behielten es sonst bis zum Sicherheitsnetz einen Tag lang.
   * Mit dem Stempel liest die nächste Startseite einmal alles.
   *
   *   weg     die Einträge, die eben gelöscht wurden: Auf diesem Gerät fallen
   *           sie gleich aus dem Speicher, und der Stempel gilt hier als
   *           gesehen – der Adminbereich liest deshalb nicht alles neu.
   *   offen   die offenen Spiele, falls es das Dokument noch nicht gibt (die
   *           Regeln verlangen sie, wie bei setzeTiers)
   */
  async function setzeListenStand({ weg = [], offen = [] } = {}) {
    const doc = listenDoc();
    if (!doc) throw new Error("Firestore ist nicht bereit.");
    const jetzt = Date.now();
    const daten = { listenStandMs: jetzt, updatedAtMs: jetzt, updatedAt: jetztAufDemServer() };
    const stand = await liesKonfigFrisch(doc);
    if (!stand.exists || !Array.isArray(stand.data()?.spiele)) {
      daten.spiele = [...new Set((offen || []).map((id) => String(id || "").trim()).filter(Boolean))];
    }
    await doc.set(ohneAlteSpiele(stand, daten), { merge: true });
    konfigStand = null;
    try { localStorage.setItem(STEMPEL_SPEICHER, String(jetzt)); } catch { /* privat */ }
    const speicher = liesListen();
    if (speicher) {
      const geloescht = new Set((weg || []).map(String));
      schreibeListen({ ...speicher, stempel: jetzt, eintraege: speicher.eintraege.filter((e) => !geloescht.has(e.id)) });
    }
    return jetzt;
  }

  /*
   * Eine zweite Anwendung ohne gespeicherte Anmeldung – für die Google-
   * Anmeldung der Netlify-Vorschauen (admin.js, vorschau). Die Anmeldung des
   * Adminbereichs auf der Live-Adresse bleibt davon unberührt.
   */
  function vorschauApp() {
    const firebase = window.firebase;
    if (!firebase?.initializeApp) return null;
    const name = "vorschau-anmeldung";
    return (firebase.apps || []).find((a) => a.name === name) || firebase.initializeApp(firebaseConfig, name);
  }

  /*
   * Eine Runde ist zu Ende.
   *
   * Zwei Dinge stehen im selben Dokument und folgen verschiedenen Regeln: Die
   * Punktzahl ist ein Bestwert – sie steigt oder bleibt –, die Versuche sind
   * ein Zähler und steigen immer. Beides hängt davon ab, was schon dasteht,
   * also muss erst gelesen und dann geschrieben werden.
   *
   * Und zwar in einer Transaktion. Zwei Tabs desselben Spiels, zwei Runden,
   * die kurz nacheinander enden: Ohne Transaktion lesen beide denselben alten
   * Stand. Die schlechtere Runde hielte sich dann für einen Rekord und wollte
   * die eben eingetragene Bestzahl überschreiben – die Regeln weisen das ab
   * (Punkte fallen nie), der Spieler sähe "hat nicht geklappt", und seine
   * Runde wäre nicht gezählt. Beim allerersten Eintrag dasselbe in Grün:
   * Zwei Anlagen mit versuche = 1, eine davon abgewiesen.
   *
   * In der Transaktion liest Firestore noch einmal, wenn dazwischen jemand
   * geschrieben hat, und rechnet gegen den frischen Stand.
   *
   * Im selben Zug geht die Runde selbst ins Protokoll (miniRunden): unter
   * ihrer Nummer, dem Zähler nach dieser Runde. Die Regeln lassen sie nur
   * zu, wenn der Eintrag daneben genau um diese Runde wächst – so steht dort
   * jede Runde, die in miniScores zählt, und keine andere.
   *
   * Eine Runde ohne Netz (mini-games.js, sendeWartende) kommt später: mit
   * offline und der Uhrzeit, zu der sie zu Ende war (zeitMs), und woher sie
   * kam (quelle). Sie steht dann im Protokoll zu ihrer Zeit, nicht zu der
   * des Hochladens – die Regeln lassen dafür bis zu 30 Tage zurück zu.
   *
   * Zurück kommt neben Bestwert und Versuchen die Runde, wie sie im
   * Protokoll steht (runde) – oder null, wenn sie nicht hineinkam. Zu ihr
   * gehört der Lauf (speichereLauf).
   */
  // Die Dauer einer Runde zählt zur Spielzeit des Eintrags (spielMs) – nie
  // mehr als eine halbe Stunde: So viel lassen die Regeln je Runde zu.
  const RUNDE_MS = 30 * 60 * 1000;

  // Woher eine Runde kommt, fürs Protokoll: aus einem Multiplayer (die Runde
  // steckt in live.html, ?live= in der Adresse), aus einem Turnier
  // (?turnier=) – oder von der Spielseite selbst, dann fehlt das Feld.
  function woher() {
    try {
      if (window.LernappLiveSpiel?.aktiv?.()) return "live";
      const p = new URLSearchParams(window.location?.search || "");
      if (p.has("live")) return "live";
      if (p.has("turnier")) return "turnier";
    } catch { /* ohne Adresse: von der Spielseite */ }
    return "";
  }

  async function speichere({ game, spieler, name, punkte, ms = 0, zeitMs = 0, offline = false, quelle: von = null }) {
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const zahl = Math.max(0, Math.min(1000000, Math.round(Number(punkte) || 0)));
    const dauer = Math.max(0, Math.min(RUNDE_MS, Math.round(Number(ms) || 0)));
    if (!spielId || !spielerId || !wie) throw new Error("Für einen Eintrag fehlt etwas.");
    const db = starte();
    const ref = sammlung();
    if (!db || !ref) throw new Error("Firestore ist nicht bereit.");

    const doc = ref.doc(`${spielId}_${spielerId}`);
    const protokoll = rundenSammlung();
    const spaeter = Boolean(offline);
    const quelle = von === null ? woher() : (von === "turnier" || von === "live" ? von : "");
    const eintragen = (mitRunde) => db.runTransaction(async (lauf) => {
      const vorher = await lauf.get(doc);
      zaehle("speichere", 1);
      const alt = vorher.exists ? lies(vorher) : null;
      // Ohne Netz gespielt: zur Zeit der Runde, nie in der Zukunft.
      const jetzt = spaeter && zeitMs > 0 ? Math.min(Date.now(), Math.round(Number(zeitMs))) : Date.now();
      // Der Name gehört dem Eintrag: Eine Runde ändert ihn nicht. Umbenannt
      // wird nur ausdrücklich (benenneUm) – auf einem Gerät oder im
      // Adminbereich. Spielte ein zweites Gerät noch unter dem alten Namen,
      // schriebe es ihn sonst Runde für Runde, Spiel für Spiel zurück. So
      // bleibt der neue stehen, und das Gerät übernimmt ihn (mini-games.js,
      // melde).
      const hiess = alt ? alt.name : wie;

      // Die Runde, wie sie im Protokoll steht – für ihren Lauf (speichereLauf).
      let runde = null;
      if (mitRunde && protokoll) {
        const nr = alt ? alt.versuche + 1 : 1;
        runde = {
          game: spielId,
          spieler: spielerId,
          name: hiess,
          nr,
          punkte: zahl,
          ms: dauer,
          zeitMs: jetzt,
          ...(quelle ? { quelle } : {}),
        };
        lauf.set(protokoll.doc(`${spielId}_${spielerId}_${nr}`), {
          ...runde,
          ...(spaeter ? { offline: true } : {}),
        });
      }

      if (!alt) {
        lauf.set(doc, {
          game: spielId,
          spieler: spielerId,
          name: wie,
          punkte: zahl,
          versuche: 1,
          erstesMs: jetzt,
          spielMs: dauer,
          updatedAtMs: jetzt,
          updatedAt: jetztAufDemServer(),
        });
        danach = { id: doc.id, game: spielId, spieler: spielerId, name: wie, punkte: zahl, versuche: 1, erstesMs: jetzt, spielMs: dauer, updatedAtMs: jetzt };
        return { rekord: true, punkte: zahl, versuche: 1, name: wie, runde };
      }

      const rekord = zahl > alt.punkte;
      lauf.set(doc, {
        punkte: rekord ? zahl : alt.punkte,
        versuche: alt.versuche + 1,
        spielMs: alt.spielMs + dauer,
        // Eine Runde von früher (ohne Netz) stellt die Uhr nicht zurück.
        updatedAtMs: Math.max(alt.updatedAtMs, jetzt),
        updatedAt: jetztAufDemServer(),
      }, { merge: true });
      danach = { ...alt, punkte: rekord ? zahl : alt.punkte, versuche: alt.versuche + 1, spielMs: alt.spielMs + dauer, updatedAtMs: Math.max(alt.updatedAtMs, jetzt) };
      return { rekord, punkte: rekord ? zahl : alt.punkte, versuche: alt.versuche + 1, name: hiess, runde };
    });

    // Die Runde ist das Versprechen, das Protokoll die Zugabe. Weist die
    // Datenbank beides zusammen ab, geht die Runde allein noch einmal – sonst
    // kostete ein Protokoll, das nicht passt (Regeln noch ohne miniRunden,
    // eine Uhr, die weit danebenliegt, eine Runde, die nach einem Löschen
    // liegen blieb), die Runde selbst. Weist sie auch die ab, war es nie das
    // Protokoll.
    // Und die Liste auf dem Gerät gleich mit (merkeEintrag): Die eigene Runde
    // steht sofort darin, ohne dass jemand die Liste neu liest.
    let danach = null;
    let raus;
    try {
      raus = await eintragen(true);
    } catch (fehler) {
      if (fehler?.code !== "permission-denied") throw fehler;
      raus = await eintragen(false);
    }
    if (danach) merkeEintrag(danach);
    return raus;
  }

  /*
   * Der eine Eintrag dieses Geräts in einem Spiel – oder null, wenn es keinen
   * gibt. Er ist die Wahrheit über den eigenen Bestwert: Hat der Admin ihn
   * gelöscht, gilt auch auf dem Gerät nichts mehr davon (mini-games.js,
   * gleicheAb). Kann nicht gelesen werden, wirft es – dann bleibt auf dem
   * Gerät alles, wie es ist.
   */
  async function meinErgebnis(game, spieler) {
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const ref = sammlung();
    if (!ref || !spielId || !spielerId) throw new Error("Firestore ist nicht bereit.");
    const doc = zaehleDokument("meinErgebnis", await ref.doc(`${spielId}_${spielerId}`).get());
    return doc.exists ? lies(doc) : null;
  }

  /*
   * Alle Einträge unter einem Namen, aus allen Spielen und von allen Geräten
   * – für die Frage, unter welcher Kennung dieser Name spielt (mini-games.js,
   * stammKennung). Eine Abfrage über ein einziges Feld, kein
   * zusammengesetzter Index. Firestore vergleicht dabei genau: "Elin" findet
   * kein "ELIN".
   */
  async function unterNamen(name) {
    const wie = sauber(name);
    const ref = sammlung();
    if (!ref || !wie) return [];
    const stand = zaehleAbfrage("unterNamen", await ref.where("name", "==", wie).limit(MAX_JE_NAMEN).get());
    const liste = [];
    stand.forEach((doc) => {
      const eintrag = lies(doc);
      if (eintrag) liste.push(eintrag);
    });
    return liste;
  }

  /*
   * Alle Einträge einer Kennung, aus allen Spielen – für die Frage, wie sie
   * heute heisst (mini-games.js, eigenenNamenPruefen). Eine Abfrage über ein
   * einziges Feld, kein zusammengesetzter Index.
   */
  async function vonKennung(spieler) {
    const spielerId = String(spieler || "").trim();
    const ref = sammlung();
    if (!ref || !spielerId) return [];
    return sammle(zaehleAbfrage("vonKennung", await ref.where("spieler", "==", spielerId).limit(MAX_JE_SPIELER).get()), lies);
  }

  /*
   * Ein neuer Name, ohne dass eine Runde daraus wird – und alles, was unter
   * dem alten steht, kommt mit (mini-games.js, namenAendern).
   *
   * Ohne diesen Weg müsste sich ein Umbenennen als Runde verkleiden – und wer
   * nach einer Runde auf "Name ändern" tippt, hätte danach zwei Versuche für
   * ein Spiel. Die Regeln lassen deshalb eine Änderung zu, die nur den Namen
   * anfasst.
   *
   * Umbenannt wird in ALLEN Spielen, nicht nur in dem, das gerade offen ist,
   * und nicht nur die Einträge dieses Geräts: Die Hall of Fame fasst nach
   * Namen zusammen (mini-games.js, verdichte), und derselbe Name ist derselbe
   * Spieler. Bliebe in Turmbau "Jonas" stehen – von diesem Gerät oder vom
   * Tablet –, während im Fischteich schon "Jonas K." steht, stünde derselbe
   * Mensch zweimal in der Tabelle. Gefragt wird deshalb zweimal, beide Male
   * über ein einziges Feld: nach der Kennung (spieler) und nach dem alten
   * Namen (alt), so wie er geschrieben ist.
   *
   * Dazu die Turniere, in denen dieses Gerät dabei war (turnier.js,
   * turnierIds): Dort fasst die Gesamtwertung genauso nach Namen zusammen.
   * Ein Turnier, das nicht antwortet, hält die anderen nicht auf – die
   * Bestenliste ist dann schon umbenannt.
   *
   * Die Uhr (updatedAtMs) bleibt stehen: Sie sagt, wann zuletzt gespielt
   * wurde, und ordnet Gleichstände. Wer sich umbenennt, hat nicht gespielt.
   *
   * Ein Spieler hat höchstens ein Dokument je Spiel und Gerät, also eine
   * Handvoll. Die der Bestenliste gehen in einem Zug hinaus: alle oder keines.
   */
  async function benenneUm({ spieler, name, alt = "", turniere = [] }) {
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const vorher = sauber(alt);
    if (!spielerId || !wie) throw new Error("Für einen neuen Namen fehlt etwas.");
    const db = starte();
    const ref = sammlung();
    if (!db || !ref) throw new Error("Firestore ist nicht bereit.");

    const meine = await umzubenennen(ref, spielerId, vorher, wie);
    const geaendert = await schreibeNamen(db, meine, wie);
    merkeNamen(meine.map((r) => r.id), wie);
    let inTurnieren = 0;
    for (const id of new Set((turniere || []).map((t) => String(t || "").trim()).filter(Boolean))) {
      const liste = turnierEintraege(id);
      if (!liste) continue;
      try {
        inTurnieren += await schreibeNamen(db, await umzubenennen(liste, spielerId, vorher, wie), wie);
      } catch (fehler) {
        console.warn(`Im Turnier ${id} heisst du noch wie vorher`, fehler);
      }
    }
    return { spiele: meine.length, geaendert, turniere: inTurnieren };
  }

  // Die Dokumente einer Sammlung (miniScores oder die Einträge eines
  // Turniers), die den neuen Namen bekommen: die der Kennung und die unter
  // dem alten Namen – jedes einmal, und nur die, die noch anders heissen.
  async function umzubenennen(ref, spielerId, vorher, wie) {
    const fragen = [ref.where("spieler", "==", spielerId).limit(MAX_JE_SPIELER).get()];
    if (vorher) fragen.push(ref.where("name", "==", vorher).limit(MAX_JE_NAMEN).get());
    const docs = new Map();
    (await Promise.all(fragen)).forEach((stand) => zaehleAbfrage("umbenennen", stand).forEach((doc) => {
      const e = lies(doc);
      if (e && e.name !== wie) docs.set(doc.ref.path, doc.ref);
    }));
    return [...docs.values()];
  }

  // Nur der Name, sonst nichts (firestore.rules) – in Stapeln, die
  // Firestore annimmt. Dazu die Uhr des Servers (updatedAt), nicht die des
  // Eintrags (updatedAtMs, sie ordnet Gleichstände): An ihr sehen die Listen
  // auf den anderen Geräten, dass sich etwas geändert hat (ergebnisse,
  // turnierHoeren). Die Regeln lassen beim Umbenennen genau diese Felder zu.
  async function schreibeNamen(db, refs, wie) {
    const zeit = jetztAufDemServer();
    for (let i = 0; i < refs.length; i += 400) {
      const stapel = db.batch();
      refs.slice(i, i + 400).forEach((ref) => stapel.set(ref, { name: wie, ...(zeit ? { updatedAt: zeit } : {}) }, { merge: true }));
      await stapel.commit();
    }
    return refs.length;
  }

  /*
   * Die Aufzeichnung eines Laufs.
   *
   * Ein Dokument je Spiel und Spieler, überschrieben, sobald jemand besser
   * war als er selbst. Keine Transaktion wie bei der Bestenliste: Hier hängt
   * nichts vom alten Stand ab – geschrieben wird der ganze Lauf oder keiner,
   * und die Regeln lassen nur den besseren durch. Zwei Tabs nacheinander
   * bedeuten hier schlimmstenfalls, dass der schwächere abgewiesen wird, und
   * das ist genau richtig.
   */
  async function speichereGeist({ game, spieler, name, punkte, level, bahn }) {
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const fassung = String(level || "").trim().slice(0, 16);
    const strecke = String(bahn || "");
    const zahl = Math.max(0, Math.min(1000000, Math.round(Number(punkte) || 0)));
    if (!spielId || !spielerId || !wie || !fassung || !strecke) return null;
    if (strecke.length > BAHN_MAX) {
      console.warn(`Die Aufzeichnung ist ${strecke.length} Zeichen lang, erlaubt sind ${BAHN_MAX}.`);
      return null;
    }
    const ref = geisterSammlung();
    if (!ref) return null;
    const jetzt = Date.now();
    await ref.doc(`${spielId}_${spielerId}`).set({
      game: spielId,
      spieler: spielerId,
      name: wie,
      punkte: zahl,
      level: fassung,
      bahn: strecke,
      updatedAtMs: jetzt,
      updatedAt: jetztAufDemServer(),
    });
    return { punkte: zahl };
  }

  /*
   * Der Lauf einer Runde, für die Anti-Cheat-Analyse (miniLaeufe, siehe
   * oben): jeder, nicht nur der beste. runde ist, was speichere zurückgab –
   * die Regeln lassen den Lauf nur zu, wenn genau diese Runde im Protokoll
   * steht. Er ist eine Zugabe: Wer ihn ruft, wartet nicht auf ihn und fängt
   * jeden Fehler ab (mini-games.js, laufProtokollieren).
   */
  async function speichereLauf(runde, { level, bahn } = {}) {
    const strecke = String(bahn || "");
    const fassung = String(level || "").trim().slice(0, 16);
    if (!runde?.game || !runde?.spieler || !(runde.nr >= 1) || !(runde.punkte > 0) || !strecke || strecke.length > BAHN_MAX) return false;
    const ref = laeufeSammlung();
    if (!ref) return false;
    await ref.doc(`${runde.game}_${runde.spieler}_${runde.nr}`).set({
      game: runde.game,
      spieler: runde.spieler,
      name: runde.name,
      nr: runde.nr,
      punkte: runde.punkte,
      ms: runde.ms,
      zeitMs: runde.zeitMs,
      ...(runde.quelle ? { quelle: runde.quelle } : {}),
      level: fassung,
      bahn: strecke,
      zeichen: strecke.length,
    });
    return true;
  }

  /*
   * Läufe löschen, nur der Admin (admin.js, Anti-Cheat): alle, die bis bisMs
   * zu Ende waren. Wer sie löschen will, muss sie erst finden – jeder kostet
   * deshalb einen Lese- und einen Löschvorgang. In Stücken von LOESCHEN_STUECK,
   * nach jedem Stück meldet fortschritt, wie viele es bisher waren.
   */
  const LOESCHEN_STUECK = 300;
  async function loescheLaeufe({ bisMs, fortschritt = () => {} } = {}) {
    const db = starte();
    const ref = laeufeSammlung();
    if (!db || !ref) throw new Error("Firestore ist nicht bereit.");
    const grenze = Number.isFinite(Number(bisMs)) ? Number(bisMs) : Number.MAX_SAFE_INTEGER;
    let geloescht = 0;
    for (let runde = 0; runde < 1000; runde += 1) {
      const stand = zaehleAbfrage("loescheLaeufe", await ref.where("zeitMs", "<=", grenze).limit(LOESCHEN_STUECK).get());
      if (stand.empty) break;
      const stapel = db.batch();
      stand.forEach((doc) => stapel.delete(doc.ref));
      await stapel.commit();
      geloescht += stand.size;
      fortschritt(geloescht);
      if (stand.size < LOESCHEN_STUECK) break;
    }
    return geloescht;
  }

  /*
   * Der letzte Bericht der Anti-Cheat-Analyse, nur der Admin. Geschrieben
   * wird er von GitHub aus (.github/workflows/anti-cheat.yml); der Admin
   * hängt nur an, was er gelöscht hat (merkeGeloescht). Ein Lesevorgang.
   *
   *   antiCheat/bericht
   *     zeitMs, vonMs, bisMs   wann geprüft wurde, und welcher Zeitraum
   *     laeufe     { anzahl, zeichen }    was zu der Zeit gespeichert war
   *     ...                    der Rest steht in scripts/anti-cheat-schreiben.mjs
   *     geloescht  [{ zeitMs, bisMs, anzahl }]   die letzten Löschungen
   */
  const berichtDoc = () => starte()?.doc("antiCheat/bericht") || null;
  const GELOESCHT_MAX = 10;
  async function antiCheatBericht() {
    const doc = berichtDoc();
    if (!doc) throw new Error("Firestore ist nicht bereit.");
    const stand = zaehleDokument("antiCheatBericht", await doc.get());
    return stand.exists ? stand.data() : null;
  }

  /*
   * Die Berichte im Archiv, der neueste zuerst: antiCheatBerichte/<zeitMs>,
   * jeder Bericht, den GitHub je geschrieben hat (anti-cheat-schreiben.mjs).
   * Gelesen erst, wenn der Admin «Frühere Berichte» aufmacht – ein
   * Lesevorgang je Bericht, höchstens ANTI_STUECK auf einmal; vorMs: nur die
   * vor diesem, für «Noch ältere».
   */
  const ANTI_STUECK = 20;
  async function antiCheatBerichte({ vorMs = 0, anzahl = ANTI_STUECK } = {}) {
    const db = starte();
    if (!db) throw new Error("Firestore ist nicht bereit.");
    const n = Math.max(1, Math.min(ANTI_STUECK, Math.round(Number(anzahl) || ANTI_STUECK)));
    let frage = db.collection("antiCheatBerichte").orderBy("zeitMs", "desc");
    if (Number(vorMs) > 0) frage = frage.where("zeitMs", "<", Number(vorMs));
    const stand = zaehleAbfrage("antiCheatBerichte", await frage.limit(n).get());
    return stand.docs.map((d) => ({ ...d.data(), id: d.id }));
  }

  async function merkeGeloescht({ bisMs, anzahl }) {
    const db = starte();
    const doc = berichtDoc();
    if (!db || !doc) throw new Error("Firestore ist nicht bereit.");
    const eintrag = { zeitMs: Date.now(), bisMs: Math.min(Number.MAX_SAFE_INTEGER, Math.round(Number(bisMs) || 0)), anzahl: Math.max(0, Math.round(Number(anzahl) || 0)) };
    return db.runTransaction(async (t) => {
      const da = await t.get(doc);
      zaehle("merkeGeloescht", 1);
      const vorher = Array.isArray(da.data()?.geloescht) ? da.data().geloescht : [];
      const liste = [eintrag, ...vorher].slice(0, GELOESCHT_MAX);
      t.set(doc, { geloescht: liste }, { merge: true });
      return liste;
    });
  }

  /*
   * Die Läufe, die schon gelesen sind.
   *
   * Ein Lauf ist gross (bis 12 KB), und die Spielseite fragt bei jeder Runde
   * nach Platz 1 und – in den Spielen mit «Alle» – nach bis zu zwanzig
   * weiteren (geist.js, ladeStand). Bis November 2026 hiess das: bei jeder
   * Runde dieselben Dokumente noch einmal. Dabei ändert sich ein Lauf nur
   * mit seiner Zahl: Ersetzt wird er nur durch einen besseren (firestore.rules,
   * miniGeister), und dann steht in der Liste eine andere Zahl.
   *
   * Deshalb sagt, wer fragt, welche Zahl er in der Liste sieht (punkte: je
   * Kennung die Zahl). Steht dieselbe Zahl schon hier, gilt der Lauf von
   * vorhin – und die Antwort «keiner» auch, solange die Seite steht. Läufe,
   * die es gibt, bleiben ausserdem über die Seite hinaus auf dem Gerät
   * (IndexedDB, laufSpeicher): Auch die nächste Spielseite liest sie nicht
   * noch einmal. Ohne Zahl wird immer gelesen – so wie vorher.
   */
  const laeufeHier = new Map();          // Schlüssel → { punkte, daten | null }
  const LAEUFE_DB = "arcade-laeufe";
  const LAEUFE_MAX = 300;                // je bis 12 KB: höchstens ein paar MB
  const laufSpeicher = (() => {
    let offen = null;
    const db = () => {
      if (offen) return offen;
      offen = new Promise((ja) => {
        try {
          if (!window.indexedDB) { ja(null); return; }
          const anfrage = window.indexedDB.open(LAEUFE_DB, 1);
          anfrage.onupgradeneeded = () => {
            const ablage = anfrage.result.createObjectStore("laeufe", { keyPath: "k" });
            ablage.createIndex("ms", "ms");
          };
          anfrage.onsuccess = () => ja(anfrage.result);
          anfrage.onerror = () => ja(null);
          anfrage.onblocked = () => ja(null);
        } catch { ja(null); }
      });
      return offen;
    };
    const fertig = (anfrage) => new Promise((ja) => {
      anfrage.onsuccess = () => ja(anfrage.result);
      anfrage.onerror = () => ja(null);
    });
    return {
      // Die gemerkten Läufe zu diesen Schlüsseln: Schlüssel → { punkte, daten }.
      async hole(schluessel) {
        const raus = new Map();
        const d = await db();
        if (!d || !schluessel.length) return raus;
        try {
          const ablage = d.transaction("laeufe", "readonly").objectStore("laeufe");
          const funde = await Promise.all(schluessel.map((k) => fertig(ablage.get(k))));
          funde.forEach((f) => { if (f?.k && f.daten) raus.set(f.k, f); });
        } catch { /* dann eben lesen */ }
        return raus;
      },
      async lege(eintraege) {
        const d = await db();
        if (!d || !eintraege.length) return;
        try {
          const lauf = d.transaction("laeufe", "readwrite");
          const ablage = lauf.objectStore("laeufe");
          const jetzt = Date.now();
          eintraege.forEach(({ k, punkte, daten }) => ablage.put({ k, punkte, daten, ms: jetzt }));
          // Die ältesten fallen weg, wenn es zu viele werden.
          const zahl = await fertig(ablage.count());
          if (zahl > LAEUFE_MAX) {
            let weg = zahl - LAEUFE_MAX;
            const zeiger = ablage.index("ms").openCursor();
            zeiger.onsuccess = () => {
              const c = zeiger.result;
              if (!c || weg <= 0) return;
              c.delete();
              weg -= 1;
              c.continue();
            };
          }
        } catch { /* dann eben beim nächsten Mal lesen */ }
      },
    };
  })();

  // Ein Lauf, wie die Spiele ihn brauchen – oder null, wenn er fehlt oder zu
  // einer anderen Fassung gehört.
  function geistAus(daten, fassung) {
    const bahn = String(daten?.bahn || "");
    const gehoert = String(daten?.level || "");
    if (!bahn) return null;
    // Ein Geist aus einer anderen Fassung des Levels liefe durch Wände.
    if (fassung && gehoert !== fassung) return null;
    return {
      spieler: String(daten.spieler || ""),
      name: String(daten.name || "").trim().slice(0, NAME_MAX),
      punkte: Math.max(0, Math.round(Number(daten.punkte) || 0)),
      level: gehoert,
      bahn,
      ms: Math.round(Number(daten.ms) || 0),
    };
  }

  // Die rohen Felder eines Laufs, so wie sie gemerkt werden.
  // ms: wann er hingelegt wurde (turnierLauf).
  const laufFelder = (d) => ({
    game: String(d.game || ""), spieler: String(d.spieler || ""), name: String(d.name || ""),
    punkte: Number(d.punkte) || 0, level: String(d.level || ""), bahn: String(d.bahn || ""),
    ms: Math.round(Number(d.updatedAtMs) || 0),
  });

  /*
   * Läufe lesen – mit dem Gedächtnis von oben. pfad(id) gibt den Dokumentnamen
   * zu einer Kennung, schluessel(id) den, unter dem er gemerkt wird. Gibt je
   * Kennung die rohen Felder zurück (oder null, wo es keinen gibt).
   */
  async function laeufeLesen({ ids, pfad, schluessel, punkte, wo }) {
    const erwartet = (id) => {
      const p = punkte && typeof punkte === "object" ? Number(punkte[id]) : NaN;
      return Number.isFinite(p) ? p : null;
    };
    const raus = new Map();
    const fehlt = [];
    ids.forEach((id) => {
      const da = laeufeHier.get(schluessel(id));
      if (da && erwartet(id) !== null && da.punkte === erwartet(id)) raus.set(id, da.daten);
      else fehlt.push(id);
    });
    const mitZahl = fehlt.filter((id) => erwartet(id) !== null);
    const gemerkt = await laufSpeicher.hole(mitZahl.map(schluessel));
    const lesen = [];
    fehlt.forEach((id) => {
      const g = gemerkt.get(schluessel(id));
      if (g && g.punkte === erwartet(id)) {
        laeufeHier.set(schluessel(id), { punkte: g.punkte, daten: g.daten });
        raus.set(id, g.daten);
      } else {
        lesen.push(id);
      }
    });
    const neu = [];
    await Promise.all(lesen.map((id) => pfad(id).get()
      .then((stand) => {
        zaehleDokument(wo, stand);
        const daten = stand.exists && stand.data()?.bahn ? laufFelder(stand.data()) : null;
        raus.set(id, daten);
        if (erwartet(id) !== null) {
          laeufeHier.set(schluessel(id), { punkte: erwartet(id), daten });
          if (daten) neu.push({ k: schluessel(id), punkte: erwartet(id), daten });
        }
      })
      .catch((fehler) => {
        console.warn(`Der Lauf von ${id} konnte nicht gelesen werden`, fehler);
      })));
    if (neu.length) laufSpeicher.lege(neu);
    return raus;
  }

  /*
   * Die Aufzeichnungen der genannten Spieler.
   *
   * Gefragt wird nach Dokumentnamen, einer je Spieler – das ist keine Abfrage
   * und braucht deshalb keinen Index. Wer nichts hinterlassen hat, fehlt
   * einfach; ein Spiel ohne Geister ist ein Spiel, und keine leere Seite.
   *
   *   punkte   je Kennung die Zahl, die in der Liste steht (siehe oben):
   *            Mit ihr liest die Seite einen Lauf nur einmal.
   */
  async function geister(game, spieler = [], level = "", { punkte = null } = {}) {
    const spielId = String(game || "").trim();
    const fassung = String(level || "").trim();
    const ids = [...new Set((Array.isArray(spieler) ? spieler : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean))].slice(0, 25);
    const ref = geisterSammlung();
    if (!ref || !spielId || !ids.length) return [];

    const gefunden = await laeufeLesen({
      ids,
      pfad: (id) => ref.doc(`${spielId}_${id}`),
      schluessel: (id) => `${spielId}_${id}`,
      punkte,
      wo: "geister",
    });
    return ids.map((id) => geistAus(gefunden.get(id), fassung)).filter(Boolean);
  }

  // ---------------------------------------------------------------------------
  // Das Rundenprotokoll – nur für den Adminbereich
  // ---------------------------------------------------------------------------
  // Gelesen wird Seite für Seite. Ein Tag sind ein paar Dutzend Runden, ein
  // Jahr ein paar Tausend; MAX_RUNDEN hält nur fest, dass ein Zeitraum nicht
  // die ganze Sammlung in den Browser zieht.
  const RUNDEN_SEITE = 1000;
  const MAX_RUNDEN = 20000;

  function liesRunde(doc) {
    const d = typeof doc?.data === "function" ? doc.data() : null;
    if (!d) return null;
    const game = String(d.game || "").trim();
    const spieler = String(d.spieler || "").trim();
    const zeitMs = Math.round(Number(d.zeitMs) || 0);
    if (!game || !spieler || !zeitMs) return null;
    return {
      id: doc.id,
      game,
      spieler,
      name: String(d.name || "").trim().slice(0, NAME_MAX),
      nr: Math.max(1, Math.round(Number(d.nr) || 1)),
      punkte: Math.max(0, Math.round(Number(d.punkte) || 0)),
      ms: Math.max(0, Math.min(RUNDE_MS, Math.round(Number(d.ms) || 0))),
      zeitMs,
      quelle: d.quelle === "turnier" || d.quelle === "live" ? d.quelle : "",
      offline: d.offline === true,
    };
  }

  // Die Runden zwischen zwei Zeitpunkten, beide eingeschlossen, nach der
  // Zeit. Eine Bereichsabfrage über ein einziges Feld – kein
  // zusammengesetzter Index – und nur über das, was im Zeitraum liegt.
  async function runden({ vonMs = 0, bisMs = Date.now() } = {}) {
    const ref = rundenSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    let frage = ref
      .where("zeitMs", ">=", Math.max(0, Math.round(Number(vonMs) || 0)))
      .where("zeitMs", "<=", Math.round(Number(bisMs) || 0))
      .orderBy("zeitMs")
      .limit(RUNDEN_SEITE);
    const liste = [];
    for (;;) {
      const seite = zaehleAbfrage("runden", await frage.get());
      liste.push(...sammle(seite, liesRunde));
      if (seite.size < RUNDEN_SEITE || liste.length >= MAX_RUNDEN) return liste.slice(0, MAX_RUNDEN);
      frage = frage.startAfter(seite.docs[seite.docs.length - 1]);
    }
  }

  // Wann die erste Runde festgehalten wurde – was davor gespielt wurde, steht
  // nur in den Summen von miniScores. 0 heisst: noch keine.
  async function ersteRunde() {
    const ref = rundenSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const stand = zaehleAbfrage("runden", await ref.orderBy("zeitMs").limit(1).get());
    let ms = 0;
    stand.forEach((doc) => { ms = liesRunde(doc)?.zeitMs || 0; });
    return ms;
  }

  /*
   * Für die Aktivität oben im Adminbereich (admin.js, aktivLaden):
   *
   *   rundenAb(vonMs)          alle Runden ab einem Zeitpunkt (wie runden)
   *   rundenNach(ids)          einzelne Runden nach ihrem Namen
   *                            (<spiel>_<spieler>_<nr>): die, die seit dem
   *                            letzten Mal dazukamen – auch eine ohne Netz
   *                            gespielte, die zu ihrer alten Uhrzeit steht
   *   rundenHoeren(abMs, bei)  jede Runde ab abMs als Strom, solange die
   *                            Seite offen ist: zu Beginn, was schon da ist,
   *                            danach je neue Runde ein Lesevorgang.
   *                            Gibt das Abmelden zurück.
   */
  async function rundenAb(vonMs) {
    // Bis morgen: Die Uhr eines Geräts darf etwas vorgehen (firestore.rules,
    // zurUhrDesServers).
    return runden({ vonMs, bisMs: Date.now() + 24 * 60 * 60 * 1000 });
  }

  async function rundenNach(ids) {
    const ref = rundenSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const welche = [...new Set((ids || []).map((id) => String(id || "").trim()).filter(Boolean))];
    const staende = await Promise.all(welche.map((id) => ref.doc(id).get().then((stand) => zaehleDokument("runden", stand))));
    return staende.filter((stand) => stand.exists).map(liesRunde).filter(Boolean);
  }

  function rundenHoeren(abMs, beiNeuen, beiFehler = () => {}) {
    const ref = rundenSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    let erste = true;
    return ref.where("zeitMs", ">=", Math.max(0, Math.round(Number(abMs) || 0))).onSnapshot((stand) => {
      const neu = stand.docChanges().filter((c) => c.type === "added").map((c) => liesRunde(c.doc)).filter(Boolean);
      if (!stand.metadata?.fromCache) zaehle("rundenHoeren", erste ? Math.max(1, stand.size) : neu.length);
      erste = false;
      if (neu.length) beiNeuen(neu);
    }, beiFehler);
  }

  /*
   * Alle Runden der genannten Geräte, in allen Spielen, nach der Zeit – für
   * den Spielverlauf eines Spielers im Adminbereich (admin.js,
   * spielverlauf): jede Runde für sich, mit Uhrzeit, Punkten und woher.
   * Gefragt wird je Gerät nach dem Gerät allein (ein Feld, kein Index), Seite
   * für Seite, höchstens MAX_RUNDEN je Gerät.
   */
  async function rundenVonGeraeten(kennungen) {
    const ref = rundenSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const welche = [...new Set((kennungen || []).map((k) => String(k || "").trim()).filter(Boolean))];
    const listen = await Promise.all(welche.map(async (wer) => {
      let frage = ref.where("spieler", "==", wer).limit(RUNDEN_SEITE);
      const liste = [];
      for (;;) {
        const seite = zaehleAbfrage("runden", await frage.get());
        liste.push(...sammle(seite, liesRunde));
        if (seite.size < RUNDEN_SEITE || liste.length >= MAX_RUNDEN) return liste.slice(0, MAX_RUNDEN);
        frage = frage.startAfter(seite.docs[seite.docs.length - 1]);
      }
    }));
    return listen.flat().sort((a, b) => a.zeitMs - b.zeitMs);
  }

  // Die Runden eines Geräts in den genannten Spielen. Gefragt wird je Spiel
  // nach Gerät und Spiel – zwei Gleichheiten, die Firestore aus seinen
  // Einzelfeld-Indexen zusammensetzt, ohne zusammengesetzten Index. Bis
  // November 2026 las das alle Runden des Geräts in allen Spielen und
  // sortierte erst hier: Ein Eintrag löschen hiess tausend Runden lesen.
  // Lehnt Firestore die Frage ab (ein Index, der fehlt), geht es wie vorher.
  async function rundenDesGeraets(spieler, spiele) {
    const ref = rundenSammlung();
    const wer = String(spieler || "").trim();
    if (!ref || !wer) return [];
    const welche = [...new Set(spiele)].filter(Boolean);
    try {
      const docs = [];
      for (const spiel of welche) {
        let frage = ref.where("spieler", "==", wer).where("game", "==", spiel).limit(RUNDEN_SEITE);
        for (;;) {
          const seite = zaehleAbfrage("runden", await frage.get());
          seite.forEach((doc) => docs.push(doc));
          if (seite.size < RUNDEN_SEITE) break;
          frage = frage.startAfter(seite.docs[seite.docs.length - 1]);
        }
      }
      return docs;
    } catch (fehler) {
      if (fehler?.code !== "failed-precondition") throw fehler;
      console.warn("Runden je Spiel lassen sich nicht erfragen – es werden alle des Geräts gelesen", fehler);
      return rundenDesGeraetsGanz(ref, wer, new Set(welche));
    }
  }
  async function rundenDesGeraetsGanz(ref, wer, welche) {
    let frage = ref.where("spieler", "==", wer).limit(RUNDEN_SEITE);
    const docs = [];
    for (;;) {
      const seite = zaehleAbfrage("runden", await frage.get());
      seite.forEach((doc) => { if (welche.has(String(doc.data()?.game || ""))) docs.push(doc); });
      if (seite.size < RUNDEN_SEITE) return docs;
      frage = frage.startAfter(seite.docs[seite.docs.length - 1]);
    }
  }

  /*
   * Die Runden zu Einträgen löschen, mit dem Eintrag (admin.js, loesche):
   * Wer aus der Liste genommen wurde, soll auch in keinem Zeitraum mehr
   * auftauchen – und eine liegen gebliebene Runde trüge den Namen, den die
   * nächste Runde dieses Eintrags braucht. eintraege: [{ game, spieler }].
   * Nur der Admin darf das.
   */
  async function loescheRunden(eintraege) {
    const db = starte();
    if (!db) throw new Error("Firestore ist nicht bereit.");
    const jeGeraet = new Map();
    (eintraege || []).forEach((e) => {
      const wer = String(e?.spieler || "").trim();
      const spiel = String(e?.game || "").trim();
      if (!wer || !spiel) return;
      if (!jeGeraet.has(wer)) jeGeraet.set(wer, new Set());
      jeGeraet.get(wer).add(spiel);
    });
    let weg = 0;
    for (const [wer, spiele] of jeGeraet) {
      const docs = await rundenDesGeraets(wer, [...spiele]);
      for (let i = 0; i < docs.length; i += 400) {
        const stapel = db.batch();
        docs.slice(i, i + 400).forEach((doc) => stapel.delete(doc.ref));
        await stapel.commit();
      }
      weg += docs.length;
    }
    return weg;
  }

  /*
   * Zusammenführen (admin.js, fuehreZusammen): Die Runden eines Spiels von
   * den anderen Geräten ziehen unter die Kennung, unter der der Eintrag
   * bleibt. Sonst blieben sie unter einer Kennung ohne Eintrag liegen, und
   * wer den Eintrag später löscht, löschte sie nicht mit.
   *
   * Geändert wird eine Runde nie (firestore.rules): Sie wird unter der neuen
   * Kennung angelegt und die alte gelöscht, in einem Stapel. Ihre Nummer
   * kommt hinter alle Runden, die der Eintrag dort schon hatte (basis),
   * Gerät für Gerät – so, wie die Versuche zusammengezählt werden. Die
   * nächste Runde zählt danach weiter; keine Nummer ist doppelt.
   *
   *   von   [{ spieler, versuche }] in der Reihenfolge, in der gezählt wird
   */
  async function zieheRundenUm({ game, nach, name, basis = 0, von = [] }) {
    const db = starte();
    const ref = rundenSammlung();
    const spiel = String(game || "").trim();
    const ziel = String(nach || "").trim();
    const wie = sauber(name);
    if (!db || !ref || !spiel || !ziel || !wie) throw new Error("Für das Umziehen fehlt etwas.");
    let versatz = Math.max(0, Math.round(Number(basis) || 0));
    let gezogen = 0;
    for (const geraet of von) {
      const wer = String(geraet?.spieler || "").trim();
      if (!wer || wer === ziel) continue;
      const docs = await rundenDesGeraets(wer, [spiel]);
      for (let i = 0; i < docs.length; i += 200) {
        const stapel = db.batch();
        docs.slice(i, i + 200).forEach((doc) => {
          const r = liesRunde(doc);
          if (r) {
            const nr = versatz + r.nr;
            stapel.set(ref.doc(`${spiel}_${ziel}_${nr}`), {
              game: spiel,
              spieler: ziel,
              name: wie,
              nr,
              punkte: r.punkte,
              ms: r.ms,
              zeitMs: r.zeitMs,
              ...(r.quelle ? { quelle: r.quelle } : {}),
            });
            gezogen += 1;
          }
          stapel.delete(doc.ref);
        });
        await stapel.commit();
      }
      versatz += Math.max(1, Math.round(Number(geraet.versuche) || 1));
    }
    return gezogen;
  }

  // ---------------------------------------------------------------------------
  // Turniere
  // ---------------------------------------------------------------------------
  const TURNIER_NAME_MAX = 60;
  const BESCHREIBUNG_MAX = 600;
  // Woher die Läufe kommen (zufall.js, turnier.js). Das erste ist der Standard.
  const AUFGABEN = ["gleich", "zufall", "wieErster"];
  // Wie die Gesamtwertung rechnet (turnier.js, gesamtwertung): Platz im
  // Schnitt, Prozent vom Besten – oder Wochenpunkte, die Summe über alle
  // Spiele (der Wochencup).
  const WERTUNGEN = ["platz", "prozent", "punkte"];
  // Höher als in miniScores: Mit "alle Versuche zusammen" wächst die Zahl mit
  // jedem Versuch.
  const TURNIER_PUNKTE_MAX = 10000000;
  // So lange nach dem Ende nimmt ein Turnier noch Läufe an (firestore.rules,
  // geister: imZeitraum) – für eine Runde, die kurz vor Schluss begann.
  const TURNIER_NACHSPIEL_MS = 7800000;
  const MAX_TURNIERE = 100;
  // Der Adminbereich liest alle – mit den Wochen des Wochencups (eine je
  // Woche, «nur mit Link») sind das bald mehr als hundert.
  const MAX_ALLE_TURNIERE = 500;
  // So viele Einträge eines Turniers auf einmal. Gelesen wird Seite für Seite
  // bis zum Ende und nicht bis zu einer Grenze: Bei einem grossen Turnier
  // fehlten sonst die hinteren Einträge still – und wer in der
  // Gesamtwertung fehlt, bekommt dort für jedes Spiel den Platz hinter dem
  // Letzten.
  const TURNIER_SEITE = 500;

  const turnierSammlung = () => starte()?.collection("miniTurniere") || null;
  function turnierEintraege(id) {
    const ref = turnierSammlung();
    const kennung = String(id || "").trim();
    return ref && kennung ? ref.doc(kennung).collection("eintraege") : null;
  }
  function turnierGeisterRef(id) {
    const ref = turnierSammlung();
    const kennung = String(id || "").trim();
    return ref && kennung ? ref.doc(kennung).collection("geister") : null;
  }
  function turnierLiveRef(id) {
    const ref = turnierSammlung();
    const kennung = String(id || "").trim();
    return ref && kennung ? ref.doc(kennung).collection("live") : null;
  }
  function turnierRekordeRef(id) {
    const ref = turnierSammlung();
    const kennung = String(id || "").trim();
    return ref && kennung ? ref.doc(kennung).collection("rekorde") : null;
  }

  // ---------------------------------------------------------------------------
  // Multiplayer eines Turniers (live.js)
  // ---------------------------------------------------------------------------
  // Was ein Multiplayer im Turnier hinterlässt: seinen Endstand, mit dem
  // Gewicht, mit dem er in der Gesamtwertung zählt.
  function liesLiveErgebnis(doc) {
    const d = typeof doc?.data === "function" ? doc.data() : null;
    if (!d) return null;
    const endstand = (Array.isArray(d.endstand) ? d.endstand : [])
      .map((e) => ({
        spieler: String(e?.spieler || ""),
        name: String(e?.name || "").trim().slice(0, NAME_MAX),
        punkte: Math.max(0, Math.round(Number(e?.punkte) || 0)),
        platz: Math.max(1, Math.round(Number(e?.platz) || 1)),
      }))
      .filter((e) => e.name);
    return {
      id: doc.id,
      name: String(d.name || "Multiplayer").trim().slice(0, TURNIER_NAME_MAX),
      gewicht: Math.max(0, Math.min(3, Math.round(Number(d.gewicht) || 0))),
      endstand,
      runden: Math.max(0, Math.round(Number(d.runden) || 0)),
      spiele: Array.isArray(d.spiele) ? d.spiele.map(String) : [],
      erstelltMs: Math.round(Number(d.erstelltMs) || 0),
      // Wann der Endstand kam, also wann der Multiplayer zu Ende war – der
      // Adminbereich ordnet damit die Runden darin dem Turnier zu.
      updatedAtMs: Math.round(Number(d.updatedAtMs) || 0),
    };
  }

  async function turnierLive(id) {
    const ref = turnierLiveRef(id);
    if (!ref) return [];
    return sammle(zaehleAbfrage("turnierLive", await ref.limit(50).get()), liesLiveErgebnis).sort((a, b) => a.erstelltMs - b.erstelltMs);
  }

  // Nur der Admin, am Ende eines Multiplayers (firestore.rules, live).
  async function speichereTurnierLive(id, abendId, daten) {
    const ref = turnierLiveRef(id);
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const doc = {
      name: String(daten.name || "Multiplayer").trim().slice(0, TURNIER_NAME_MAX) || "Multiplayer",
      gewicht: Math.max(0, Math.min(3, Math.round(Number(daten.gewicht) || 0))),
      endstand: (daten.endstand || []).slice(0, 200).map((e) => ({
        spieler: String(e.spieler || "").slice(0, 64),
        name: String(e.name || "").trim().slice(0, NAME_MAX),
        punkte: Math.max(0, Math.round(Number(e.punkte) || 0)),
        platz: Math.max(1, Math.round(Number(e.platz) || 1)),
      })),
      runden: Math.max(0, Math.min(100, Math.round(Number(daten.runden) || 0))),
      // Dieselbe Grenze wie in firestore.rules (istLiveErgebnis).
      spiele: (daten.spiele || []).slice(0, SPIELE_LISTE_MAX).map(String),
      erstelltMs: Math.round(Number(daten.erstelltMs) || Date.now()),
      updatedAtMs: Date.now(),
      updatedAt: jetztAufDemServer(),
    };
    await ref.doc(String(abendId)).set(doc);
    return liesLiveErgebnis({ id: abendId, data: () => doc });
  }

  // Der Code eines Multiplayers: zehn Zeichen, von früher auch vier.
  const LIVE_CODE = /^[A-Z2-9]{4,12}$/;

  // Ob zu einem Turnier gerade ein Multiplayer für alle offen ist – aus der
  // Realtime Database, ohne ihr SDK: Die Turnierseite fragt über die
  // REST-Schnittstelle (turnierLive/<id> lesen darf jeder).
  async function liveZeiger(id) {
    const kennung = String(id || "").trim();
    if (!/^[a-z0-9-]+$/.test(kennung)) return null;
    const antwort = await fetch(`${firebaseConfig.databaseURL}/turnierLive/${kennung}.json`, { cache: "no-store" });
    if (!antwort.ok) return null;
    const d = await antwort.json();
    if (!d || typeof d !== "object" || !LIVE_CODE.test(String(d.code || ""))) return null;
    return { code: String(d.code), name: String(d.name || "Multiplayer").slice(0, 60) };
  }

  // Was aus einem Multiplayer geworden ist (für den Adminbereich, der seine
  // eigenen auflistet): Name, Phase, Sichtbarkeit – oder null, wenn es ihn
  // nicht mehr gibt.
  async function multiplayer(code) {
    const c = String(code || "").trim();
    if (!LIVE_CODE.test(c)) return null;
    const hole = async (pfad) => {
      const antwort = await fetch(`${firebaseConfig.databaseURL}/live/${c}/${pfad}.json`, { cache: "no-store" });
      if (!antwort.ok) throw new Error(`Realtime Database: ${antwort.status}`);
      return antwort.json();
    };
    const [name, sichtbar, phase] = await Promise.all([hole("info/name"), hole("info/einstellungen/sichtbar"), hole("zustand/phase")]);
    if (typeof name !== "string") return null;
    return { code: c, name: name.slice(0, 60), sichtbar: sichtbar === "alle" ? "alle" : "link", phase: String(phase || "lobby") };
  }

  // Die Multiplayer, die gerade für alle offen sind (liveOffen, live.js) –
  // für den Knopf auf der Startseite, auf demselben Weg ohne SDK. Was älter
  // ist als einen halben Tag, hat jemand zu schliessen vergessen.
  // Die Spiele zu zweit, die es gibt (mini-games.js, ZWEI_SPIELER), und die
  // eigenen (EIGENE_SPIELE): Sie stehen im selben Feld, zweiSpieler.
  function zweiSpielerIds() {
    const liste = window.LernappMini?.ZWEI_SPIELER;
    if (!Array.isArray(liste) || !liste.length) return ["viererreihe"];
    return [...liste, ...(window.LernappMini?.EIGENE_SPIELE || [])].map((s) => s.id);
  }

  // Wer in einem Turnier gerade bei einem Spiel zu zweit auf jemanden wartet
  // (partieOffen/<turnier>, zwei.js) – für die Turnierseite: «Lena wartet».
  // Auf demselben Weg ohne SDK. Gemeldet wird nur, wer noch verbunden ist
  // (die Datenbank räumt ab, wenn nicht), und nichts, was älter ist als drei
  // Stunden.
  async function offeneDuelle(turnierId) {
    const id = String(turnierId || "");
    if (!TURNIER_ID.test(id)) return [];
    const antwort = await fetch(`${firebaseConfig.databaseURL}/partieOffen/${id}.json`, { cache: "no-store" });
    if (!antwort.ok) return [];
    const d = await antwort.json();
    if (!d || typeof d !== "object") return [];
    const jetzt = Date.now();
    return Object.entries(d)
      .filter(([raum, o]) => /^[A-Z2-9]{10}$/.test(raum) && o && typeof o === "object")
      .map(([raum, o]) => ({ raum, name: String(o.name || "").slice(0, NAME_MAX), kennung: String(o.kennung || ""), spiel: String(o.spiel || ""), seit: Number(o.seit) || 0 }))
      .filter((o) => o.name && zweiSpielerIds().includes(o.spiel) && jetzt - o.seit < 3 * 3600 * 1000)
      .sort((a, b) => a.seit - b.seit);
  }

  async function offeneMultiplayer() {
    const antwort = await fetch(`${firebaseConfig.databaseURL}/liveOffen.json`, { cache: "no-store" });
    if (!antwort.ok) return [];
    const d = await antwort.json();
    if (!d || typeof d !== "object") return [];
    const jetzt = Date.now();
    return Object.entries(d)
      .filter(([code, o]) => LIVE_CODE.test(code) && o && typeof o === "object")
      .map(([code, o]) => ({ code, name: String(o.name || "Multiplayer").slice(0, 60), seit: Number(o.seit) || 0 }))
      .filter((o) => !o.seit || jetzt - o.seit < 12 * 3600 * 1000)
      .sort((a, b) => b.seit - a.seit);
  }

  /*
   * Live mitschauen (geist.js schreibt und schaut zu): im Turnier
   * turnierMitschauen/<turnier>/<kennung>, sonst – in der App –
   * mitschauen/<kennung>. In der Realtime Database, über ihre
   * REST-Schnittstelle, ohne SDK – die Spielseiten laden es gar nicht erst.
   *
   *   name     wer spielt
   *   runde    { id, spiel, saat, start } – die Runde, die gerade läuft
   *            oder zuletzt lief
   *   teile    { 0: "…", 1: "…" } – die Proben, je ein Stück JSON (Ort
   *            und Züge), alle halbe Sekunde eines
   *   ende     { p, o, z } – die Runde ist fertig: Punkte, letzte Zeiten
   *   lebt     wann das Gerät zuletzt geschrieben hat
   *
   * mitschauenSchreiben setzt den ganzen Knoten (ganz, zu Beginn einer Runde)
   * oder ändert einzelne Pfade darin ({ "teile/4": "…", lebt: … }).
   * mitschauenHoeren hört mit (EventSource, Streaming der REST-Schnittstelle)
   * und meldet nach jeder Änderung den ganzen Knoten; gibt das Abmelden
   * zurück. Ohne Turnier (turnier leer) ist der Knoten der der App gemeint.
   *
   * Dazu ein Zettel je Spieler und Runde – in der App amSpielen/<kennung>,
   * im Turnier turnierAmSpielen/<turnier>/<kennung>:
   *
   *   name, spiel   wer was spielt
   *   p             wie viele Punkte er gerade hat (fehlt, solange die
   *                 Rangliste des Turniers verdeckt ist)
   *   lebt          wann das Gerät zuletzt gesagt hat, dass die Runde läuft
   *   fertig        true: die Runde ist zu Ende gespielt
   *
   * Daran sehen die Startseite und die Turnierseite, wer gerade spielt
   * (amSpielenHoeren), ohne die Stücke der Läufe mitzuladen – sofort, über
   * denselben Strom.
   */
  const TURNIER_ID = /^[a-z0-9-]{6,48}$/;
  const SPIELER_ID = /^mini_[A-Za-z0-9_-]{8,48}$/;
  function mitschauenAdresse(turnier, kennung) {
    const t = String(turnier || "");
    const k = String(kennung || "");
    if (!SPIELER_ID.test(k)) return "";
    if (!t) return `${firebaseConfig.databaseURL}/mitschauen/${k}.json`;
    return TURNIER_ID.test(t) ? `${firebaseConfig.databaseURL}/turnierMitschauen/${t}/${k}.json` : "";
  }

  async function schreibeRest(adresse, daten, ganz) {
    if (!adresse) return false;
    const antwort = await fetch(adresse, {
      method: ganz ? "PUT" : "PATCH",
      body: JSON.stringify(daten),
      keepalive: true,
    });
    return antwort.ok;
  }

  const mitschauenSchreiben = (turnier, kennung, daten, { ganz = false } = {}) => schreibeRest(mitschauenAdresse(turnier, kennung), daten, ganz);

  // Die Zettel: alle einer Liste (kennung leer) oder der eines Spielers.
  function amSpielenAdresse(turnier, kennung = null) {
    const t = String(turnier || "");
    const liste = t ? (TURNIER_ID.test(t) ? `turnierAmSpielen/${t}` : "") : "amSpielen";
    if (!liste) return "";
    if (kennung === null) return `${firebaseConfig.databaseURL}/${liste}.json`;
    return SPIELER_ID.test(String(kennung)) ? `${firebaseConfig.databaseURL}/${liste}/${kennung}.json` : "";
  }
  const amSpielenSchreiben = (turnier, kennung, daten, { ganz = false } = {}) => schreibeRest(amSpielenAdresse(turnier, String(kennung || "")), daten, ganz);

  // Einen Wert an einem Pfad setzen ("/", "/teile/4") – null löscht ihn.
  function setzeBei(knoten, pfad, wert) {
    const teile = String(pfad || "/").split("/").filter(Boolean);
    if (!teile.length) return wert;
    const kopie = knoten && typeof knoten === "object" ? { ...knoten } : {};
    const [erster, ...rest] = teile;
    const neu = setzeBei(kopie[erster], rest.join("/"), wert);
    if (neu === null || neu === undefined) delete kopie[erster];
    else kopie[erster] = neu;
    return Object.keys(kopie).length ? kopie : null;
  }

  const mitschauenHoeren = (turnier, kennung, beiStand) => hoere(mitschauenAdresse(turnier, kennung), beiStand);
  // Alle Zettel einer Liste auf einmal: { <kennung>: { name, spiel, p, lebt,
  // fertig } } – die der App oder, mit turnier, die dieses Turniers.
  const amSpielenHoeren = (beiStand, turnier = "") => hoere(amSpielenAdresse(turnier), beiStand);

  /*
   * Wer gerade zuschaut: zuschauer/<spieler>/<zuschauer> – { name, lebt }.
   * Der Beobachtungsmodus meldet sich dort an und alle zehn Sekunden wieder
   * (geist.js, mitschauer) und meldet sich beim Gehen ab (daten null); die
   * Spielseite des Spielers hört mit und zeigt «Alain schaut gerade zu».
   */
  const zuschauerAdresse = (spieler, ich = null) => {
    if (!SPIELER_ID.test(String(spieler || ""))) return "";
    if (ich === null) return `${firebaseConfig.databaseURL}/zuschauer/${spieler}.json`;
    return SPIELER_ID.test(String(ich)) ? `${firebaseConfig.databaseURL}/zuschauer/${spieler}/${ich}.json` : "";
  };
  async function zuschauerMelden(spieler, ich, daten) {
    const adresse = zuschauerAdresse(spieler, String(ich || ""));
    if (!adresse) return false;
    if (daten) return schreibeRest(adresse, daten, true);
    const antwort = await fetch(adresse, { method: "DELETE", keepalive: true });
    return antwort.ok;
  }
  const zuschauerHoeren = (spieler, beiStand) => hoere(zuschauerAdresse(spieler), beiStand);

  /*
   * Die Spielzeit der Spiele ohne Bestenliste (spielzeit.js) – lesen darf sie
   * nur der Admin. holeToken gibt sein Token (getIdToken); es gilt eine
   * Stunde, darum wird es bei jedem Verbinden neu geholt.
   *
   *   spielzeitHoeren(holeToken, abMs, beiStand)   alles ab abMs, als Strom:
   *     { <id>: { kennung, name, spiel, art, mit, turnier, ms, lebt, fertig } }
   *   spielzeitVon(holeToken, vonMs, bisMs)   einmal gelesen, dieselbe Form
   *   spielzeitLoeschen(holeToken, kennungen)   alles dieser Kennungen
   */
  async function spielzeitAdresse(holeToken, frage) {
    const token = await holeToken();
    if (!token) throw new Error("Ohne Anmeldung gibt es keine Spielzeit.");
    return `${firebaseConfig.databaseURL}/spielzeit.json?auth=${encodeURIComponent(token)}${frage}`;
  }
  const spielzeitHoeren = (holeToken, abMs, beiStand) => hoere(
    () => spielzeitAdresse(holeToken, `&orderBy=%22lebt%22&startAt=${Math.round(abMs)}`), beiStand);
  async function spielzeitFragen(holeToken, frage, mehr = {}) {
    const antwort = await fetch(await spielzeitAdresse(holeToken, frage), { cache: "no-store", ...mehr });
    if (!antwort.ok) throw new Error(`Die Datenbank antwortet nicht wie erwartet (${antwort.status}).`);
    return (await antwort.json()) || {};
  }
  const spielzeitVon = (holeToken, vonMs, bisMs) => spielzeitFragen(holeToken, `&orderBy=%22lebt%22&startAt=${Math.round(vonMs)}&endAt=${Math.round(bisMs)}`);
  async function spielzeitLoeschen(holeToken, kennungen) {
    const ids = [];
    for (const k of new Set(kennungen)) {
      if (SPIELER_ID.test(k)) ids.push(...Object.keys(await spielzeitFragen(holeToken, `&orderBy=%22kennung%22&equalTo=%22${k}%22`)));
    }
    if (ids.length) await spielzeitFragen(holeToken, "", { method: "PATCH", body: JSON.stringify(Object.fromEntries(ids.map((id) => [id, null]))) });
    return ids.length;
  }

  // adresse: fest, oder eine Funktion, die sie bei jedem Verbinden neu gibt.
  function hoere(adresse, beiStand) {
    if (!adresse || typeof window.EventSource !== "function") return () => {};
    let knoten = null;
    let quelle = null;
    let aus = false;
    const melde = () => { try { beiStand(knoten); } catch (fehler) { console.warn("Mitschauen", fehler); } };
    const verbinde = () => {
      if (aus) return;
      if (typeof adresse !== "function") { oeffne(adresse); return; }
      Promise.resolve().then(adresse).then((a) => { if (!aus) oeffne(a); }, () => window.setTimeout(verbinde, 30000));
    };
    const oeffne = (wohin) => {
      quelle?.close();
      quelle = new window.EventSource(wohin);
      quelle.addEventListener("put", (e) => {
        try {
          const { path, data } = JSON.parse(e.data);
          knoten = setzeBei(knoten, path, data);
          melde();
        } catch { /* eine kaputte Nachricht überspringen */ }
      });
      quelle.addEventListener("patch", (e) => {
        try {
          const { path, data } = JSON.parse(e.data);
          Object.entries(data || {}).forEach(([k, v]) => { knoten = setzeBei(knoten, `${path}/${k}`, v); });
          melde();
        } catch { /* eine kaputte Nachricht überspringen */ }
      });
      // Die Datenbank kündigt den Strom (Regeln geändert, Verbindung weg):
      // in ein paar Sekunden noch einmal. Bricht er sonst ab, versucht es der
      // Browser selbst – ausser er hat aufgegeben (CLOSED).
      // auth_revoked: Das Token ist abgelaufen – mit einem neuen wieder hin.
      const diese = quelle;
      const nochmal = () => { diese.close(); window.setTimeout(() => { if (quelle === diese) verbinde(); }, 3000); };
      quelle.addEventListener("cancel", nochmal);
      quelle.addEventListener("auth_revoked", nochmal);
      quelle.addEventListener("error", () => {
        if (diese.readyState === 2) window.setTimeout(() => { if (quelle === diese && diese.readyState === 2) verbinde(); }, typeof adresse === "function" ? 15000 : 3000);
      });
    };
    // Zurück aus dem Hintergrund (Handy, App): Ist der Strom dabei
    // eingeschlafen, gleich neu – der erste Stand kommt dann ganz.
    const wach = () => {
      if (aus || document.visibilityState !== "visible" || !quelle || quelle.readyState !== 2) return;
      verbinde();
    };
    document.addEventListener("visibilitychange", wach);
    verbinde();
    return () => {
      aus = true;
      quelle?.close();
      document.removeEventListener("visibilitychange", wach);
    };
  }

  // Ein Turnier, so wie der Rest es braucht. Was fehlt oder nicht passt, wird
  // zum freundlichen Wert – bis auf das, ohne das es kein Turnier ist: Name,
  // Spiele, Ende.
  function liesTurnier(doc) {
    const d = typeof doc?.data === "function" ? doc.data() : null;
    if (!d) return null;
    const name = String(d.name || "").trim().slice(0, TURNIER_NAME_MAX);
    // Ein Spiel, das es nicht mehr gibt, gehört zu keinem Turnier mehr: Es
    // hat keine Seite, und die Regeln nähmen das Turnier mit ihm nicht mehr
    // an – ein Turnier von früher liesse sich sonst weder anhalten noch
    // umbenennen. Bleibt gar keines übrig, gibt es das Turnier nicht mehr.
    const bekannt = window.LernappMini?.SPIELE?.map?.((s) => s.id) || null;
    const spiele = [...new Set((Array.isArray(d.spiele) ? d.spiele : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean))]
      .filter((id) => !bekannt || bekannt.includes(id));
    const endeMs = Math.round(Number(d.endeMs) || 0);
    // Die Spiele zu zweit (das alte Feld viererreihe zählt mit) – nur die, die
    // es gibt.
    const zweiBekannt = zweiSpielerIds();
    const zweiSpieler = [...new Set([...(Array.isArray(d.zweiSpieler) ? d.zweiSpieler : []), ...(d.viererreihe === true ? ["viererreihe"] : [])]
      .map((id) => String(id || "").trim()))].filter((id) => zweiBekannt.includes(id));
    // Ohne Spiel mit Bestenliste geht es nur mit einem Spiel zu zweit.
    if (!name || (!spiele.length && !zweiSpieler.length) || !endeMs) return null;
    return {
      id: doc.id,
      name,
      beschreibung: String(d.beschreibung || "").trim().slice(0, BESCHREIBUNG_MAX),
      spiele,
      startMs: Math.round(Number(d.startMs) || 0),
      endeMs,
      versuche: Math.max(0, Math.round(Number(d.versuche) || 0)),
      zaehlt: d.zaehlt === "summe" ? "summe" : "bester",
      wertung: WERTUNGEN.includes(d.wertung) ? d.wertung : "platz",
      aufgaben: AUFGABEN.includes(d.aufgaben) ? d.aufgaben : "gleich",
      sichtbar: d.sichtbar === "alle" ? "alle" : "link",
      verdeckt: d.verdeckt === true,
      // Der Wochencup (turnier.js, wocheVon) und sein Bonusspiel – das nur,
      // wenn es zu den Spielen gehört und einen Beginn hat.
      woche: d.woche === true,
      bonus: d.bonus && spiele.includes(String(d.bonus.spiel || "")) && Number.isFinite(Number(d.bonus.abMs))
        ? { spiel: String(d.bonus.spiel), abMs: Math.round(Number(d.bonus.abMs)) }
        : null,
      ohneGeist: d.ohneGeist === true,
      ohneReplay: d.ohneReplay === true,
      ohneLive: d.ohneLive === true,
      nurLive: d.nurLive === true,
      viererreihe: zweiSpieler.includes("viererreihe"),
      zweiSpieler,
      aktiv: d.aktiv !== false,
      spitzeWartet: d.spitzeWartet === true && !(Number(d.versuche) > 0),
      erstelltMs: Math.round(Number(d.erstelltMs) || 0),
      updatedAtMs: Math.round(Number(d.updatedAtMs) || 0),
    };
  }

  function liesTurnierEintrag(doc) {
    const eintrag = lies(doc);
    if (!eintrag) return null;
    return { ...eintrag, offen: doc.data()?.offen === true };
  }

  // Ein Turnier, über seinen Namen. Das darf jeder, der ihn kennt – auch bei
  // einem, das nur über den Link zu finden ist.
  //
  // null heisst "gibt es nicht". Ist Firestore gar nicht da, ist das keine
  // Antwort, sondern ein Fehler – sonst sähe ein Gerät ohne Netz ein
  // gelöschtes Turnier, wo nur die Verbindung fehlt.
  async function turnier(id) {
    const ref = turnierSammlung();
    const kennung = String(id || "").trim();
    if (!kennung) return null;
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const stand = zaehleDokument("turnier", await ref.doc(kennung).get());
    return stand.exists ? liesTurnier(stand) : null;
  }

  function sammle(schnappschuss, lesen) {
    const liste = [];
    schnappschuss.forEach((doc) => {
      const ding = lesen(doc);
      if (ding) liste.push(ding);
    });
    return liste;
  }

  /*
   * Die Turniere für die Startseite.
   *
   * Gefragt wird ausdrücklich nur nach den öffentlichen – die Regeln lassen
   * eine Abfrage ohne diese Bedingung gar nicht zu, auch wenn zufällig nur
   * öffentliche darin stünden. Was davon gerade läuft, sortiert turnier.js:
   * Eine zweite Bedingung (endeMs > jetzt) bräuchte einen zusammengesetzten
   * Index, und öffentliche Turniere gibt es ohnehin nur eine Handvoll.
   */
  async function oeffentlicheTurniere() {
    const ref = turnierSammlung();
    if (!ref) return [];
    return sammle(zaehleAbfrage("turniere", await ref.where("sichtbar", "==", "alle").limit(MAX_TURNIERE).get()), liesTurnier);
  }

  // Alle, auch die nur mit Link. Das darf nur der Admin.
  async function alleTurniere() {
    const ref = turnierSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    return sammle(zaehleAbfrage("turniere", await ref.limit(MAX_ALLE_TURNIERE).get()), liesTurnier);
  }

  // Anlegen und ändern ist dasselbe: das ganze Dokument, nicht ein Stück
  // davon. Die Regeln prüfen jedes Feld; ein halbes Turnier gibt es nicht.
  async function setzeTurnier(id, daten) {
    const ref = turnierSammlung();
    const kennung = String(id || "").trim();
    if (!ref || !kennung) throw new Error("Firestore ist nicht bereit.");
    const doc = {
      name: String(daten.name || "").trim().slice(0, TURNIER_NAME_MAX),
      spiele: [...new Set((daten.spiele || []).map((s) => String(s || "").trim()).filter(Boolean))],
      startMs: Math.round(Number(daten.startMs) || 0),
      endeMs: Math.round(Number(daten.endeMs) || 0),
      versuche: Math.max(0, Math.min(100, Math.round(Number(daten.versuche) || 0))),
      zaehlt: daten.zaehlt === "summe" ? "summe" : "bester",
      wertung: WERTUNGEN.includes(daten.wertung) ? daten.wertung : "platz",
      aufgaben: AUFGABEN.includes(daten.aufgaben) ? daten.aufgaben : "gleich",
      sichtbar: daten.sichtbar === "alle" ? "alle" : "link",
      verdeckt: daten.verdeckt === true,
      aktiv: daten.aktiv !== false,
      erstelltMs: Math.round(Number(daten.erstelltMs) || Date.now()),
      updatedAtMs: Date.now(),
      updatedAt: jetztAufDemServer(),
    };
    const beschreibung = String(daten.beschreibung || "").trim().slice(0, BESCHREIBUNG_MAX);
    if (beschreibung) doc.beschreibung = beschreibung;
    // Nur, wo es gilt: Ein Turnier mit fester Zahl von Versuchen kennt das
    // Warten an der Spitze nicht, und die Regeln wiesen es dort ab.
    if (daten.spitzeWartet === true && doc.versuche === 0) doc.spitzeWartet = true;
    // Ebenso: Nur wer die Gegner abschaltet, schreibt das Feld. Ein Turnier
    // ohne das Feld zeigt sie, wie jedes Turnier von vorher.
    if (daten.ohneGeist === true) doc.ohneGeist = true;
    // Ebenso die Replays.
    if (daten.ohneReplay === true) doc.ohneReplay = true;
    // Und Live (wer gerade spielt, Zuschauen).
    if (daten.ohneLive === true) doc.ohneLive = true;
    // Und nur, wer nur live spielen lässt.
    if (daten.nurLive === true) doc.nurLive = true;
    // Der Wochencup – und sein Bonusspiel, wenn es eingeschaltet ist: ein
    // Spiel der Woche, das erst ab abMs offen ist (die Regeln prüfen es,
    // firestore.rules, darfBeginnen).
    if (daten.woche === true) doc.woche = true;
    if (daten.bonus && doc.spiele.includes(String(daten.bonus.spiel || "")) && Number.isFinite(Number(daten.bonus.abMs))) {
      doc.bonus = { spiel: String(daten.bonus.spiel), abMs: Math.round(Number(daten.bonus.abMs)) };
    }
    // Und die Spiele zu zweit, wenn welche dabei sind. viererreihe steht
    // daneben weiter, für ein Gerät, das noch die Fassung von vorher hat.
    const zwei = [...new Set([...(Array.isArray(daten.zweiSpieler) ? daten.zweiSpieler : []), ...(daten.viererreihe === true ? ["viererreihe"] : [])]
      .map((id) => String(id || "").trim()))].filter((id) => zweiSpielerIds().includes(id));
    if (zwei.length) doc.zweiSpieler = zwei;
    if (zwei.includes("viererreihe")) doc.viererreihe = true;
    await ref.doc(kennung).set(doc);
    return liesTurnier({ id: kennung, data: () => doc });
  }

  /*
   * Ein Turnier weg, samt seiner Einträge.
   *
   * Erst die Einträge und die Geister, dann das Turnier. Firestore räumt
   * eine Untersammlung nicht von selbst mit weg – andersherum blieben
   * Einträge liegen, zu denen es kein Turnier mehr gibt und die deshalb
   * niemand mehr sieht. Und aufräumen kann man nur, was man sieht.
   */
  async function loescheTurnier(id) {
    const db = starte();
    const ref = turnierSammlung();
    const eintraege = turnierEintraege(id);
    const geister = turnierGeisterRef(id);
    const abende = turnierLiveRef(id);
    const rekorde = turnierRekordeRef(id);
    if (!db || !ref || !eintraege || !geister || !abende || !rekorde) throw new Error("Firestore ist nicht bereit.");
    for (const unter of [eintraege, geister, abende, rekorde]) {
      for (let runde = 0; runde < 50; runde += 1) {
        const stapel = zaehleAbfrage("loescheTurnier", await unter.limit(400).get());
        if (stapel.empty) break;
        const weg = db.batch();
        stapel.forEach((doc) => weg.delete(doc.ref));
        await weg.commit();
      }
    }
    await ref.doc(String(id)).delete();
  }

  // Einzelne Einträge eines Turniers weg – für den Namen, den man dort nicht
  // haben will, und mit ihnen seine Läufe und Rekorde: Sie tragen denselben
  // Namen. Das Turnier selbst und alle anderen bleiben. Nur der Admin darf
  // das (firestore.rules, eintraege, geister und rekorde: delete).
  async function loescheTurnierEintraege(id, eintragIds) {
    const db = starte();
    const ref = turnierEintraege(id);
    const geister = turnierGeisterRef(id);
    const rekorde = turnierRekordeRef(id);
    if (!db || !ref || !geister || !rekorde) throw new Error("Firestore ist nicht bereit.");
    const ids = [...new Set((eintragIds || []).map((e) => String(e || "").trim()).filter(Boolean))];
    for (let i = 0; i < ids.length; i += 200) {
      const weg = db.batch();
      ids.slice(i, i + 200).forEach((e) => { weg.delete(ref.doc(e)); weg.delete(geister.doc(e)); });
      await weg.commit();
    }
    // Die Rekorde heissen <spiel>_<spieler>_<nr> – gefragt wird je Spieler
    // (ein Feld, kein eigener Index), gelöscht, was zu einem dieser Einträge
    // gehört.
    const weg = new Set(ids);
    for (const spieler of new Set(ids.map((e) => e.slice(e.indexOf("_") + 1)).filter(Boolean))) {
      const stapel = zaehleAbfrage("loescheTurnierEintraege", await rekorde.where("spieler", "==", spieler).get());
      const passend = stapel.docs.filter((doc) => weg.has(`${doc.data()?.game}_${spieler}`));
      for (let i = 0; i < passend.length; i += 400) {
        const schreiben = db.batch();
        passend.slice(i, i + 400).forEach((doc) => schreiben.delete(doc.ref));
        await schreiben.commit();
      }
    }
    // Ein gelöschter Eintrag sagt niemandem, dass er weg ist – die Turnierseiten
    // hören aber nur auf Geändertes (turnierHoeren, seit). Eine neue Uhr am
    // Turnier lässt sie einmal alles lesen. Ein Turnier von früher, das die
    // Regeln heute nicht mehr annähmen, bekommt sie eben nicht: Dann liest
    // die Turnierseite spätestens nach einigen Stunden ganz.
    if (ids.length) {
      try {
        await turnierSammlung().doc(String(id)).update({ updatedAtMs: Date.now(), updatedAt: jetztAufDemServer() });
      } catch (fehler) {
        console.warn("Das Turnier liess sich nicht neu stempeln", fehler);
      }
    }
    return ids.length;
  }

  /*
   * Der beste Lauf eines Spielers in einem Turnier – gelesen von dem, der
   * gegen ihn spielt (geist.js), geschrieben nach jedem Versuch, der besser
   * war als sein bester bisher (turnier.js). Gelesen wird vorher: Die Regeln
   * wiesen einen schwächeren Lauf ohnehin ab, aber erst nach der Reise, und
   * als Fehler in der Konsole.
   */
  function liesGeist(doc) {
    if (!doc?.exists) return null;
    const daten = doc.data() || {};
    const bahn = String(daten.bahn || "");
    if (!bahn) return null;
    return {
      spieler: String(daten.spieler || ""),
      name: String(daten.name || "").trim().slice(0, NAME_MAX),
      punkte: Math.max(0, Math.round(Number(daten.punkte) || 0)),
      level: String(daten.level || ""),
      bahn,
    };
  }

  // punkte: die Zahl, die in der Liste des Turniers für ihn steht – mit ihr
  // wird ein Lauf nur einmal gelesen (geister, laeufeLesen).
  async function turnierGeist(id, game, spieler, { punkte = null } = {}) {
    const ref = turnierGeisterRef(id);
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    if (!ref || !spielId || !spielerId) return null;
    const gefunden = await laeufeLesen({
      ids: [spielerId],
      pfad: (k) => ref.doc(`${spielId}_${k}`),
      schluessel: (k) => `${String(id)}/${spielId}_${k}`,
      punkte: punkte === null || punkte === undefined ? null : { [spielerId]: punkte },
      wo: "turnierGeist",
    });
    return geistAus(gefunden.get(spielerId), "");
  }

  async function speichereTurnierGeist(id, { game, spieler, name, punkte, level, bahn }) {
    const ref = turnierGeisterRef(id);
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const fassung = String(level || "").trim().slice(0, 16);
    const strecke = String(bahn || "");
    const zahl = Math.max(0, Math.min(1000000, Math.round(Number(punkte) || 0)));
    if (!ref || !spielId || !spielerId || !wie || !fassung || !strecke || strecke.length > BAHN_MAX) return null;
    const doc = ref.doc(`${spielId}_${spielerId}`);
    const alt = liesGeist(zaehleDokument("speichereTurnierGeist", await doc.get()));
    if (alt && alt.level === fassung && alt.punkte >= zahl) return null;
    const jetzt = Date.now();
    await doc.set({
      game: spielId,
      spieler: spielerId,
      name: wie,
      punkte: zahl,
      level: fassung,
      bahn: strecke,
      updatedAtMs: jetzt,
      updatedAt: jetztAufDemServer(),
    });
    return { punkte: zahl };
  }

  /*
   * Der Lauf zu einer Zahl in der Liste eines Turniers – für den ▶ daneben,
   * fürs Zuschauen und für die Gegner (mini-games.js, ansehbareLaeufe;
   * geist.js). Ein Replay zeigt nie einen anderen Lauf als den, dessen
   * Punkte in der Liste stehen: Im Dezember 2026 stand im Wochencup 326, und
   * das Replay dazu zeigte 223 – das Hochladen des besseren Laufs war
   * verloren gegangen, der ältere stand noch da.
   *
   * Zuerst der Lauf aus dem Turnier. Passt er nicht, liegt derselbe Lauf oft
   * in der Hall of Fame: Jede Runde im Turnier geht auch dorthin
   * (mini-games.js, melde). Er gilt, wenn er genau diese Punkte hat und
   * während des Turniers hingelegt wurde – frisch gelesen, denn wann, weiss
   * das Gedächtnis von früher nicht. Sonst gibt es keinen: lieber kein
   * Replay als ein falsches.
   *
   * Zählen alle Versuche zusammen, ist die Zahl in der Liste eine Summe, und
   * kein Lauf hat sie. Dann gilt der beste einzelne, wie bisher.
   *
   *   t        das Turnier (id, startMs, endeMs, zaehlt)
   *   punkte   die Zahl aus der Liste
   *   level    die Fassung des Spiels – ein Lauf aus einer anderen liefe
   *            durch Wände
   */
  async function turnierLauf(t, game, spieler, { punkte, level = "" } = {}) {
    const zahl = Math.round(Number(punkte));
    if (!t?.id || !Number.isFinite(zahl)) return null;
    const fassung = String(level || "").trim();
    const hier = await turnierGeist(t.id, game, spieler, { punkte: zahl });
    const gehoert = (g) => Boolean(g?.bahn) && (!fassung || g.level === fassung);
    if (t.zaehlt === "summe") return gehoert(hier) ? hier : null;
    if (gehoert(hier) && hier.punkte === zahl) return hier;
    if (!(zahl > 0)) return null;
    const [ewig] = await geister(game, [spieler], fassung);
    const vonMs = Number(t.startMs) || 0;
    const bisMs = (Number(t.endeMs) || 0) + TURNIER_NACHSPIEL_MS;
    if (gehoert(ewig) && ewig.punkte === zahl && ewig.ms >= vonMs && ewig.ms <= bisMs) return ewig;
    return null;
  }

  /*
   * Die Rekorde eines Turniers (firestore.rules, istRekord): Geschrieben wird
   * einer, wenn eine Runde jemanden in einem Spiel allein auf Platz 1
   * gebracht hat – das weiss die Seite (turnier.js, ergebnis), nicht die
   * Datenbank. Je Versuch höchstens einer: Ein zweites Schreiben desselben
   * Versuchs weisen die Regeln ab (nie geändert).
   */
  function liesRekord(doc) {
    const d = doc?.data?.() || null;
    if (!d) return null;
    const game = String(d.game || "");
    const spieler = String(d.spieler || "");
    const name = String(d.name || "").trim().slice(0, NAME_MAX);
    if (!game || !spieler || !name) return null;
    return {
      id: doc.id,
      game,
      spieler,
      name,
      punkte: Math.max(0, Math.round(Number(d.punkte) || 0)),
      nr: Math.max(1, Math.round(Number(d.nr) || 1)),
      zeitMs: Math.round(Number(d.zeitMs) || 0),
    };
  }

  async function speichereTurnierRekord(id, { game, spieler, name, punkte, nr }) {
    const ref = turnierRekordeRef(id);
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const zahl = Math.max(0, Math.min(TURNIER_PUNKTE_MAX, Math.round(Number(punkte) || 0)));
    const nummer = Math.round(Number(nr) || 0);
    if (!ref || !spielId || !spielerId || !wie || zahl <= 0 || nummer < 1) return null;
    const rekord = { game: spielId, spieler: spielerId, name: wie, punkte: zahl, nr: nummer, zeitMs: Date.now() };
    await ref.doc(`${spielId}_${spielerId}_${nummer}`).set(rekord);
    return { id: `${spielId}_${spielerId}_${nummer}`, ...rekord };
  }

  // Die jüngsten Rekorde, der neuste zuerst – eine Abfrage über ein einziges
  // Feld, ohne zusammengesetzten Index.
  async function turnierRekorde(id, { anzahl = 5 } = {}) {
    const ref = turnierRekordeRef(id);
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const n = Math.max(1, Math.min(50, Math.round(Number(anzahl) || 5)));
    return sammle(zaehleAbfrage("turnierRekorde", await ref.orderBy("zeitMs", "desc").limit(n).get()), liesRekord);
  }

  // Die Liste eines Turniers, auf Wunsch nur die eines Spiels – eine Abfrage
  // über ein einziges Feld, ohne zusammengesetzten Index. Weiterblättern
  // (startAfter) geht nach dem Dokumentnamen, nach dem Firestore ohnehin
  // sortiert; auch dafür braucht es keinen eigenen Index.
  async function turnierErgebnisse(id, { game = "" } = {}) {
    const ref = turnierEintraege(id);
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const spielId = String(game || "").trim();
    let frage = (spielId ? ref.where("game", "==", spielId) : ref).limit(TURNIER_SEITE);
    const liste = [];
    for (;;) {
      const seite = zaehleAbfrage("turnierErgebnisse", await frage.get());
      liste.push(...sammle(seite, liesTurnierEintrag));
      if (seite.size < TURNIER_SEITE) return liste;
      frage = frage.startAfter(seite.docs[seite.docs.length - 1]);
    }
  }

  // Der eigene Stand in einem Spiel: wie viele Versuche schon weg sind.
  async function meinTurnierEintrag(id, { game, spieler }) {
    const ref = turnierEintraege(id);
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    if (!ref || !spielId || !spielerId) return null;
    const stand = zaehleDokument("meinTurnierEintrag", await ref.doc(`${spielId}_${spielerId}`).get());
    return stand.exists ? liesTurnierEintrag(stand) : null;
  }

  /*
   * Das Turnier und seine Liste als Strom (onSnapshot): Die Turnierseite
   * bekommt den ganzen Stand einmal und danach nur, was sich ändert – ein
   * neues Ergebnis ist ein Dokument, nicht die ganze Liste. Bricht die
   * Verbindung ab, verbindet Firestore sich selbst neu und holt nach, was
   * dazwischen geschah.
   *
   * Ohne Netz meldet Firestore einen Stand aus seinem Speicher – und der ist
   * hier leer, solange der Server noch nie geantwortet hat. Ein solcher
   * Stand zählt nicht: Die Seite zeigt dann, was sie selbst gemerkt hat
   * (turnier.js, gemerkterStand). Erst nach der ersten Antwort vom Server
   * gilt auch der Speicher.
   *
   * Darum hört der Strom auch auf die Metadaten (includeMetadataChanges):
   * Liegt das Turnier schon im Speicher – die Startseite hat es eben gelesen,
   * um zu wissen, ob ein Wochencup läuft (turnier.js, wochencupStart) –, und
   * der Server sagt dasselbe, ändert sich nur «aus dem Speicher» zu «vom
   * Server». Das meldet Firestore sonst gar nicht, und die Seite wartete auf
   * eine Antwort, die nie kam («Das Turnier wird geladen …», Dezember 2026).
   * Danach zählt nur, was sich wirklich ändert: Ein Ereignis, das nur die
   * Metadaten betrifft, geht nicht weiter.
   *
   *   beiTurnier(t)        das Turnier – null heisst: gibt es nicht (mehr)
   *   beiEintraegen(liste) alle Einträge
   *   beiFehler(fehler)    der Strom ist abgewiesen worden (Regeln)
   *
   * Mit seit (die Uhr des Servers, ms) hört der Strom nur auf die Einträge,
   * die danach geschrieben wurden (updatedAt): Die Turnierseite hat den Rest
   * schon (turnier.js, gemerkterStand) und liest bei der Rückkehr aus einem
   * Spiel nicht mehr das ganze Turnier. beiEintraegen bekommt dann nur sie,
   * mit { teil: true, weg: [ids, die gelöscht wurden] }.
   *
   * Gibt das Abmelden zurück.
   */
  function turnierHoeren(id, { beiTurnier = () => {}, beiEintraegen = () => {}, beiFehler = () => {}, seit = 0 } = {}) {
    const ref = turnierSammlung();
    const eintraege = turnierEintraege(id);
    const kennung = String(id || "").trim();
    if (!ref || !eintraege || !kennung) throw new Error("Firestore ist nicht bereit.");
    let turnierDa = false;
    let listeDa = false;
    let turnierZuletzt = "";
    const mitMetadaten = { includeMetadataChanges: true };
    const aus = [
      ref.doc(kennung).onSnapshot(mitMetadaten, (stand) => {
        if (stand.metadata?.fromCache && !turnierDa) return;
        // Nach der ersten Antwort: nur, wenn sich am Turnier etwas ändert.
        const jetzt = JSON.stringify(stand.exists ? stand.data() : null);
        if (turnierDa && jetzt === turnierZuletzt) return;
        if (!stand.metadata?.fromCache) zaehle("turnierHoeren", 1);
        turnierDa = true;
        turnierZuletzt = jetzt;
        beiTurnier(stand.exists ? liesTurnier(stand) : null);
      }, beiFehler),
      geaendertAb(eintraege, seit).onSnapshot(mitMetadaten, (stand) => {
        if (stand.metadata?.fromCache && !listeDa) return;
        // Nach der ersten Antwort: nur, wenn sich an einem Eintrag etwas
        // ändert (docChanges ohne die, die nur Metadaten betreffen).
        if (listeDa && !stand.docChanges().length) return;
        if (!stand.metadata?.fromCache) zaehle("turnierHoeren", listeDa ? stand.docChanges().filter((c) => c.type !== "removed").length : Math.max(1, stand.size));
        const weg = listeDa && seit > 0 ? stand.docChanges().filter((c) => c.type === "removed").map((c) => c.doc.id) : [];
        listeDa = true;
        beiEintraegen(sammle(stand, liesTurnierEintrag), seit > 0 ? { teil: true, weg } : { teil: false, weg: [] });
      }, beiFehler),
    ];
    return () => aus.forEach((weg) => { try { weg(); } catch { /* schon weg */ } });
  }

  // Eine Sammlung, auf Wunsch nur mit dem, was nach seit geschrieben wurde.
  function geaendertAb(ref, seit) {
    const Zeit = window.firebase?.firestore?.Timestamp;
    return seit > 0 && Zeit?.fromMillis ? ref.where("updatedAt", ">", Zeit.fromMillis(Math.round(seit))) : ref;
  }

  // Was in einem Turnier seit seit geschrieben wurde – für die Spielseite im
  // Turnier, die ihre Liste sonst nach jeder Runde ganz las (turnier.js).
  // { liste, bis }: bis ist der Stand, bis zu dem alles da ist. Wirft ohne
  // Netz.
  async function turnierGeaendert(id, seit) {
    const ref = turnierEintraege(id);
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    const Zeit = window.firebase?.firestore?.Timestamp;
    if (!Zeit?.fromMillis) throw new Error("Firestore ist nicht bereit.");
    let frage = ref.where("updatedAt", ">", Zeit.fromMillis(Math.max(1, Math.round(seit)))).orderBy("updatedAt").limit(TURNIER_SEITE);
    const liste = [];
    let bis = seit;
    for (;;) {
      const seite = await frage.get();
      if (seite.metadata?.fromCache) throw Object.assign(new Error("Das Turnier ist gerade nicht zu haben."), { code: "unavailable" });
      zaehleAbfrage("turnierGeaendert", seite);
      seite.forEach((doc) => {
        const e = liesTurnierEintrag(doc);
        if (e) liste.push(e);
        bis = Math.max(bis, serverMs(doc.data()?.updatedAt));
      });
      if (seite.size < TURNIER_SEITE) return { liste, bis };
      frage = frage.startAfter(seite.docs[seite.docs.length - 1]);
    }
  }

  function turnierFehler(text, code) {
    const fehler = new Error(text);
    fehler.code = code;
    return fehler;
  }

  /*
   * Ein Versuch beginnt.
   *
   * Gezählt wird jetzt und nicht erst am Ende der Runde: Wer eine schlechte
   * Runde kommen sieht und neu lädt, hat den Versuch trotzdem gebraucht. Die
   * Punkte bleiben dabei stehen, wie sie sind – das Ergebnis kommt mit
   * turnierErgebnis.
   *
   * In einer Transaktion, aus demselben Grund wie speichere(): Zwei Tabs, die
   * gleichzeitig beginnen, zählten sonst beide von derselben Zahl aus hoch,
   * und einer der beiden Versuche ginge verloren.
   */
  //
  // zeitMs: wann die Runde begann – für eine Runde, die auf dem Gerät
  // gewartet hat (turnier.js, Postausgang) und erst jetzt hinausgeht. Sie
  // steht dann zu ihrer Zeit da, und die Regeln nehmen sie auch kurz nach
  // dem Ende noch an, wenn sie vorher gespielt wurde (firestore.rules,
  // darfBeginnen). Nie in der Zukunft.
  async function turnierVersuch(id, { game, spieler, name, grenze = 0, zeitMs = 0 }) {
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    if (!spielId || !spielerId || !wie) throw new Error("Für einen Versuch fehlt etwas.");
    const db = starte();
    const ref = turnierEintraege(id);
    if (!db || !ref) throw new Error("Firestore ist nicht bereit.");

    const doc = ref.doc(`${spielId}_${spielerId}`);
    return db.runTransaction(async (lauf) => {
      const vorher = await lauf.get(doc);
      zaehle("turnierVersuch", 1);
      const alt = vorher.exists ? liesTurnierEintrag(vorher) : null;
      const versuche = (alt?.versuche || 0) + 1;
      if (grenze > 0 && versuche > grenze) throw turnierFehler("Alle Versuche sind gespielt.", "turnier/keine-versuche");
      const jetzt = zeitMs > 0 ? Math.min(Date.now(), Math.round(Number(zeitMs))) : Date.now();
      if (!alt) {
        lauf.set(doc, {
          game: spielId,
          spieler: spielerId,
          name: wie,
          punkte: 0,
          versuche: 1,
          offen: true,
          erstesMs: jetzt,
          updatedAtMs: jetzt,
          updatedAt: jetztAufDemServer(),
        });
      } else {
        lauf.set(doc, { name: wie, versuche, offen: true, updatedAtMs: jetzt, updatedAt: jetztAufDemServer() }, { merge: true });
      }
      return { versuche, punkte: alt?.punkte || 0 };
    });
  }

  /*
   * Der Versuch ist zu Ende: sein Ergebnis, genau einmal.
   *
   *   bester   es bleibt die grösste Zahl
   *   summe    die Zahl kommt dazu
   *
   * Ohne offenen Versuch gibt es nichts einzutragen – dann wurde er nie
   * angemeldet, oder sein Ergebnis steht schon da.
   */
  async function turnierErgebnis(id, { game, spieler, name, punkte, zaehlt = "bester", zeitMs = 0 }) {
    const spielId = String(game || "").trim();
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const zahl = Math.max(0, Math.min(1000000, Math.round(Number(punkte) || 0)));
    if (!spielId || !spielerId || !wie) throw new Error("Für ein Ergebnis fehlt etwas.");
    const db = starte();
    const ref = turnierEintraege(id);
    if (!db || !ref) throw new Error("Firestore ist nicht bereit.");

    const doc = ref.doc(`${spielId}_${spielerId}`);
    return db.runTransaction(async (lauf) => {
      const vorher = await lauf.get(doc);
      zaehle("turnierErgebnis", 1);
      const alt = vorher.exists ? liesTurnierEintrag(vorher) : null;
      if (!alt?.offen) {
        // Mit der Zahl, die schon dasteht: Ist es genau die dieser Runde, kam
        // ihr Ergebnis schon an, nur die Antwort darauf nicht (turnier.js,
        // postRunde) – ihr Lauf gehört dann trotzdem hinauf.
        const fehler = turnierFehler("Zu dieser Runde gibt es keinen angemeldeten Versuch.", "turnier/kein-versuch");
        fehler.punkte = alt ? alt.punkte : null;
        throw fehler;
      }
      const summe = zaehlt === "summe";
      const neu = summe ? Math.min(TURNIER_PUNKTE_MAX, alt.punkte + zahl) : Math.max(alt.punkte, zahl);
      // Die Uhr der Runde, wenn sie gewartet hat – nie früher als die
      // Anmeldung, nie in der Zukunft.
      const jetzt = zeitMs > 0 ? Math.max(alt.updatedAtMs, Math.min(Date.now(), Math.round(Number(zeitMs)))) : Date.now();
      lauf.set(doc, { name: wie, punkte: neu, offen: false, updatedAtMs: jetzt, updatedAt: jetztAufDemServer() }, { merge: true });
      return {
        punkte: neu,
        runde: zahl,
        versuche: alt.versuche,
        // Ein Rekord ist nur, was einen früheren Versuch schlägt – beim
        // ersten gibt es keinen, und bei der Summe wächst die Zahl ohnehin.
        rekord: !summe && alt.versuche > 1 && zahl > alt.punkte,
      };
    });
  }

  // Ein neuer Name, in allen Spielen dieses Turniers – aus demselben Grund
  // wie benenneUm(): Die Rangliste fasst nach Namen zusammen, und ein alter
  // Name in einem Spiel wäre ein zweiter Spieler.
  async function turnierUmbenennen(id, { spieler, name, alt = "" }) {
    const spielerId = String(spieler || "").trim();
    const wie = sauber(name);
    const db = starte();
    const ref = turnierEintraege(id);
    if (!spielerId || !wie || !db || !ref) return null;
    return { geaendert: await schreibeNamen(db, await umzubenennen(ref, spielerId, sauber(alt), wie), wie) };
  }

  // Nur diese Einträge eines Turniers bekommen einen neuen Namen (admin.js,
  // fuehreNamenZusammen) – dieselbe Regel wie eben: nur der Name.
  async function turnierEintraegeBenennen(id, ids, name) {
    const db = starte();
    const ref = turnierEintraege(id);
    const wie = sauber(name);
    if (!db || !ref || !wie) throw new Error("Firestore ist nicht bereit.");
    const refs = [...new Set((ids || []).map((e) => String(e || "").trim()).filter(Boolean))].map((e) => ref.doc(e));
    return schreibeNamen(db, refs, wie);
  }

  /*
   * Umzüge: wohin eine Kennung gezogen ist, die es in den Listen nicht mehr
   * gibt. Der Adminbereich führt zwei Namen zusammen (admin.js,
   * fuehreNamenZusammen) oder einen Namen von mehreren Geräten
   * (fuehreZusammen): Je Spiel bleibt ein Eintrag unter einer Kennung, die
   * der anderen werden gelöscht. Ein Gerät, das noch unter einer davon
   * spielt, fände danach nichts mehr von sich – und finge unter dem alten
   * Namen neu an. Deshalb bleibt für jede verschwundene Kennung ein Zettel
   * zurück:
   *
   *   miniUmzuege/mini_a7f3…
   *     nach       "mini_k2p9…"   die Kennung, unter der es weitergeht
   *     name       "Efraim"        der Name dort
   *
   * Das Gerät fragt beim Öffnen nach seiner eigenen Kennung (mini-games.js,
   * folgeUmzug) – ein Dokument, keine Abfrage – und spielt danach unter der
   * neuen weiter. Lesen darf das jeder, der die Kennung kennt; schreiben nur
   * der Admin (firestore.rules).
   */
  const umzugSammlung = () => starte()?.collection("miniUmzuege") || null;

  async function umzug(kennung) {
    const von = String(kennung || "").trim();
    const ref = umzugSammlung();
    if (!ref || !SPIELER_ID.test(von)) return null;
    const doc = zaehleDokument("umzug", await ref.doc(von).get());
    if (!doc.exists) return null;
    const d = doc.data() || {};
    const nach = String(d.nach || "");
    const name = sauber(d.name);
    return SPIELER_ID.test(nach) && nach !== von && name ? { nach, name } : null;
  }

  // Nur der Admin: Die Kennungen in von ziehen nach nach. Wo nach selbst
  // einmal weggezogen war, gilt das nicht mehr – sonst liefe ein Gerät im
  // Kreis.
  async function setzeUmzuege(von, { nach, name }) {
    const db = starte();
    const ref = umzugSammlung();
    const ziel = String(nach || "").trim();
    const wie = sauber(name);
    if (!db || !ref || !SPIELER_ID.test(ziel) || !wie) throw new Error("Für den Umzug fehlt etwas.");
    const kennungen = [...new Set((von || []).map((k) => String(k || "").trim()))]
      .filter((k) => SPIELER_ID.test(k) && k !== ziel);
    const stapel = db.batch();
    kennungen.forEach((k) => stapel.set(ref.doc(k), {
      nach: ziel, name: wie, updatedAtMs: Date.now(), updatedAt: jetztAufDemServer(),
    }));
    stapel.delete(ref.doc(ziel));
    await stapel.commit();
    return kennungen.length;
  }

  // ---------------------------------------------------------------------------
  // Die Presets des Adminbereichs (admin.js): ein Turnier, wie es eingestellt
  // war, unter einem eigenen Namen. In der Datenbank, damit jedes Gerät des
  // Admins dieselben sieht – nur er darf sie lesen und schreiben
  // (firestore.rules, miniPresets).
  //
  // Ein Dokument je Name. Die Kennung kommt aus dem Namen: lesbar vorne, und
  // hinten eine Prüfsumme, damit «Cup!» und «Cup?» zwei bleiben. Wer unter
  // demselben Namen noch einmal speichert, überschreibt – genau so ist es
  // gemeint.
  // ---------------------------------------------------------------------------
  const PRESET_NAME_MAX = 60;
  const PRESETS_MAX = 50;
  const presetSammlung = () => starte()?.collection("miniPresets") || null;
  function presetKennung(name) {
    const text = String(name || "");
    let summe = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      summe ^= text.charCodeAt(i);
      summe = Math.imul(summe, 0x01000193) >>> 0;
    }
    const lesbar = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
    return `${lesbar ? `${lesbar}-` : ""}${summe.toString(16).padStart(8, "0")}`;
  }
  function liesPreset(doc) {
    const d = typeof doc?.data === "function" ? doc.data() : null;
    if (!d || typeof d.name !== "string" || !d.name || !d.turnier || typeof d.turnier !== "object") return null;
    return { name: d.name, turnier: d.turnier, gespeichertMs: Number(d.gespeichertMs) || 0 };
  }
  // Alle, das zuletzt gespeicherte zuerst.
  async function presets() {
    const ref = presetSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    return sammle(zaehleAbfrage("presets", await ref.limit(PRESETS_MAX).get()), liesPreset).sort((a, b) => b.gespeichertMs - a.gespeichertMs);
  }
  async function speicherePreset({ name, turnier, gespeichertMs = Date.now() }) {
    const ref = presetSammlung();
    const sauber = String(name || "").replace(/\s+/g, " ").trim().slice(0, PRESET_NAME_MAX);
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    if (!sauber) throw new Error("Ein Preset braucht einen Namen.");
    // Nur, was Firestore nimmt: kein undefined, keine Funktion, kein NaN.
    const einstellungen = JSON.parse(JSON.stringify(turnier && typeof turnier === "object" ? turnier : {}));
    const doc = {
      name: sauber,
      turnier: einstellungen,
      gespeichertMs: Math.round(Number(gespeichertMs) || Date.now()),
    };
    const zeit = jetztAufDemServer();
    if (zeit) doc.updatedAt = zeit;
    await ref.doc(presetKennung(sauber)).set(doc);
    return { name: doc.name, turnier: doc.turnier, gespeichertMs: doc.gespeichertMs };
  }
  async function loeschePreset(name) {
    const ref = presetSammlung();
    if (!ref) throw new Error("Firestore ist nicht bereit.");
    await ref.doc(presetKennung(String(name || "").replace(/\s+/g, " ").trim())).delete();
  }

  // app und db für den Adminbereich: Er meldet jemanden an und liest und
  // löscht dieselben Einträge, braucht dafür aber keinen zweiten Client.
  window.MiniCloud = {
    app,
    db: starte,
    projektId: firebaseConfig.projectId,
    ergebnisse, speichere, benenneUm, lies, meinErgebnis, unterNamen, vonKennung, umzug, setzeUmzuege,
    speichereGeist, geister,
    speichereLauf, loescheLaeufe, antiCheatBericht, antiCheatBerichte, merkeGeloescht,
    runden, ersteRunde, rundenVonGeraeten, loescheRunden, zieheRundenUm, rundenAb, rundenNach, rundenHoeren,
    offeneSpiele, setzeOffeneSpiele, tiers, staende, setzeTiers, spielNotizen, setzeSpielNotizen, NOTIZ_MAX,
    offeneZweiSpieler, setzeZweiSpieler, vorschauApp,
    wochencupVorgaben, setzeWochencupVorgaben,
    listenStand, setzeListenStand,
    turnier, oeffentlicheTurniere, alleTurniere, setzeTurnier, loescheTurnier, loescheTurnierEintraege,
    turnierErgebnisse, meinTurnierEintrag, turnierHoeren, turnierGeaendert, turnierVersuch, turnierErgebnis, turnierUmbenennen, turnierEintraegeBenennen,
    eintraegeSeit,
    mitschauenSchreiben, mitschauenHoeren, amSpielenSchreiben, amSpielenHoeren, spielzeitHoeren, spielzeitVon, spielzeitLoeschen, zuschauerMelden, zuschauerHoeren,
    turnierGeist, speichereTurnierGeist, turnierLauf,
    turnierRekorde, speichereTurnierRekord,
    turnierLive, speichereTurnierLive, liveZeiger, offeneMultiplayer, offeneDuelle, multiplayer,
    presets, speicherePreset, loeschePreset, PRESETS_MAX, PRESET_NAME_MAX,
    lesevorgaenge, lesevorgaengeZuruecksetzen,
    MAX_JE_SPIEL, MAX_JE_SPIELER, NAME_MAX, BAHN_MAX, MAX_RUNDEN,
    TURNIER_NAME_MAX, BESCHREIBUNG_MAX,
  };
})();
