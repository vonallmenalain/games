/*
 * turnier.js – Der Turniermodus.
 * ---------------------------------------------------------------------------
 * Ein Turnier ist eine Bestenliste mit einem Anfang und einem Ende. Angelegt
 * wird es im Adminbereich (admin.js): welche Spiele, wie lange, wie viele
 * Versuche, wie gewertet wird – und ob es auf der Startseite steht oder nur
 * über seinen Link zu finden ist. Hier wird es gespielt.
 *
 * Drei Orte, drei Aufgaben:
 *
 *   /turnier?t=<id>        die Turnierseite: wie lange noch, die Spiele mit
 *                          ihrer Rangliste, die Gesamtwertung, die Regeln in
 *                          ganzen Sätzen und der Link zum Weitergeben.
 *   /                      die Startseite: ein Hinweis auf jedes öffentliche
 *                          Turnier, das läuft, bald beginnt oder eben zu Ende
 *                          gegangen ist.
 *   /turmbau?turnier=<id>  ein Spiel im Turnier: erst eine Tafel mit dem Stand
 *                          und einem Knopf, dann das Spiel wie immer. Ein
 *                          Versuch zählt ab seinem Beginn; sein Ergebnis geht
 *                          ins Turnier und in die ewige Liste.
 *
 * Mitspielen geht ohne Konto, wie alles hier: Name und Kennung gehören dem
 * Gerät (mini-games.js). Was das Turnier gegen Schummeln schützt und was
 * nicht, steht in firestore.rules.
 */
(() => {
  "use strict";

  const cloud = () => window.MiniCloud || null;
  const mini = () => window.LernappMini || null;
  const hs = () => window.LernappHighscore || null;
  const zufall = () => window.LernappZufall || null;

  // ---------------------------------------------------------------------------
  // Wo sind wir?
  // ---------------------------------------------------------------------------
  const seite = () => document.body?.dataset?.page || "";
  const spielHier = () => document.body?.dataset?.spiel || "";
  // Eine Seite eines Spiels zu zweit (zwei.js): Sie trägt [data-zwei].
  const zweiHier = () => Boolean(document.querySelector("main[data-zwei]"));

  function ausDerAdresse(name) {
    try { return (new URLSearchParams(window.location.search).get(name) || "").trim().slice(0, 64); }
    catch { return ""; }
  }

  // Auf einer Spielseite heisst der Parameter "turnier" – so hat ihn zufall.js
  // schon immer gelesen, für die Saat. Auf der Turnierseite ist es das kurze
  // "t": Diesen Link schickt man herum.
  const aufSpielseite = () => Boolean(spielHier() && ausDerAdresse("turnier"));
  const aufTurnierseite = () => seite() === "turnier";

  const seitenLink = (id) => `/turnier?t=${encodeURIComponent(id)}`;

  // ---------------------------------------------------------------------------
  // Die Turnier-App: ein Raum ohne Ausgang
  // ---------------------------------------------------------------------------
  /*
   * Wer ein Turnier als App auf dem Startbildschirm hat (alsApp), bleibt
   * darin – kein Weg führt in die Hall of Fame. Das Fenster merkt sich, mit
   * welchem Turnier es begann (sessionStorage: nur dieses Fenster der App,
   * nicht der Browser daneben): War die erste Seite die eines Turniers und
   * läuft die Seite als App, ist das Turnier ihr Zuhause (heim). Dann
   *
   *   - führt der Weg zurück in jedem Spiel zum Turnier (ziel), auch beim
   *     Anschauen eines Laufs und in einem Spiel ohne ?turnier=,
   *   - und wer trotzdem auf der Startseite oder in einem Spiel ausserhalb
   *     des Turniers landet – ein vergessener Link, die Ersatzseite des
   *     Service Workers ohne Netz –, kommt sofort zurück ins Turnier.
   *
   * Im Browser bleibt alles, wie es ist: Dort gibt es eine Adresszeile, und
   * wer das Turnier nur mit Link kennt, soll trotzdem die Hall of Fame
   * öffnen können.
   */
  const HEIM_KEY = "mini.heimTurnier";
  const SITZUNG_KEY = "mini.sitzung";

  function alsAppOffen() {
    try {
      if (window.navigator.standalone === true) return true;
      const passt = (frage) => Boolean(window.matchMedia?.(frage).matches);
      if (passt("(display-mode: standalone)") || passt("(display-mode: minimal-ui)")) return true;
      // Ein Browser im Vollbild meldet dasselbe wie eine App – beim Laden der
      // ersten Seite hat aber noch niemand das Vollbild verlangt.
      return passt("(display-mode: fullscreen)") && !document.fullscreenElement && !document.webkitFullscreenElement;
    } catch { return false; }
  }

  const heim = (() => {
    try {
      let id = sessionStorage.getItem(HEIM_KEY) || "";
      if (!sessionStorage.getItem(SITZUNG_KEY)) {
        sessionStorage.setItem(SITZUNG_KEY, "1");
        const erste = seite() === "turnier" ? ausDerAdresse("t") : ausDerAdresse("turnier");
        if (erste && alsAppOffen()) {
          sessionStorage.setItem(HEIM_KEY, erste);
          id = erste;
        }
      }
      return /^[a-z0-9-]{1,64}$/.test(id) ? id : "";
    } catch { return ""; }
  })();

  // Zuhause ist das Turnier: Die Startseite und ein Spiel, das zu keinem
  // Turnier gehört, führen sofort dorthin zurück. Erlaubt bleiben ein Spiel
  // im Turnier, das Anschauen eines Laufs daraus (aus=), eine Runde eines
  // Multiplayers (live=), der Multiplayer selbst und der Adminbereich.
  if (heim) {
    let frei = true;
    try {
      const p = new URLSearchParams(window.location.search);
      const hier = seite();
      frei = hier === "turnier" || hier === "live" || hier === "admin"
        || (spielHier() && (p.has("turnier") || p.has("aus") || p.has("live")))
        // Ein Spiel zu zweit gehört zum Turnier, wenn es aus ihm kommt.
        || (zweiHier() && p.has("turnier"));
    } catch { frei = true; }
    if (!frei) window.location.replace(seitenLink(heim));
  }
  const spielLink = (id, spiel) => `${mini()?.spielLink?.(spiel) || "/"}?turnier=${encodeURIComponent(id)}`;
  /*
   * Die Adresse, die man weitergibt. Meist /turnier?t=herbstcup-x7k2m9pq –
   * ein Stück vom Namen und acht Zeichen Zufall (admin.js, neueTurnierId:
   * ein Bindestrich, dann acht Zeichen ohne l, o, 0 und 1).
   *
   * Fehlt dieser Zufall hinten, hat der Admin den Link selbst gewählt
   * (admin.js, «Eigener Link»), und weitergegeben wird die kurze Adresse:
   * games.alae.app/hotdog. Unter /hotdog findet Netlify keine Datei und
   * zeigt 404.html – und die leitet auf /turnier?t=hotdog weiter
   * (scripts/seiten-bauen.mjs, weiterSeite). Darum bleibt seitenLink, der
   * Weg innerhalb der arcade, der lange: ohne den Umweg.
   */
  const ZUFALL_HINTEN = /-[a-km-np-z2-9]{8}$/;
  const eigenerLink = (id) => /^[a-z0-9-]{6,48}$/.test(String(id || "")) && !ZUFALL_HINTEN.test(id);
  const volleAdresse = (id) => `${window.location.origin}${eigenerLink(id) ? `/${id}` : seitenLink(id)}`;

  // ---------------------------------------------------------------------------
  // Die Uhr des Turniers
  // ---------------------------------------------------------------------------
  const MINUTE = 60 * 1000;
  const STUNDE = 60 * MINUTE;
  const TAG = 24 * STUNDE;
  // So lange steht ein beendetes Turnier noch auf der Startseite: lange
  // genug, dass alle am Abend oder am Morgen danach das Ergebnis sehen –
  // nicht so lange, dass die Startseite zur Chronik wird. Bis Oktober 2026
  // waren es drei Tage. Wer mitgespielt hat, findet es danach unter seinem
  // Namen oben rechts (meineTurniere).
  const NACHLESE_MS = 12 * STUNDE;

  // Ein Turnier ohne Zeitlimite läuft, bis es angehalten, beendet oder
  // gelöscht wird. Ein Ende hat es trotzdem – so weit draussen, dass es nie
  // kommt: Die Regeln rechnen mit endeMs (firestore.rules, imZeitraum), und so
  // rechnen sie weiter, ohne etwas Neues lernen zu müssen. Wo ein Ende so weit
  // weg liegt, steht überall "ohne Zeitlimite" statt eines Datums.
  // "Jetzt beenden" setzt das Ende auf jetzt – dann ist es ein Turnier wie
  // jedes andere, das vorbei ist.
  const OHNE_ENDE = Date.UTC(9999, 11, 31);
  const ohneEnde = (t) => (Number(t?.endeMs) || 0) >= OHNE_ENDE;

  // Wo ein Turnier gerade steht. Ein beendetes ist beendet, auch wenn es
  // zuletzt angehalten war: Dann gilt die Liste, wie sie ist.
  function lage(t, jetzt = Date.now()) {
    if (!t) return "fehlt";
    if (jetzt >= t.endeMs) return "beendet";
    if (!t.aktiv) return "angehalten";
    if (jetzt < t.startMs) return "geplant";
    return "laeuft";
  }

  // "2 Tage", "1 Tag 5 Std.", "3 Std. 20 Min.", "7 Min." – genau genug für
  // eine Frage, die man beim Vorbeigehen stellt.
  function dauer(ms) {
    const rest = Math.max(0, ms);
    if (rest >= 2 * TAG) return `${Math.floor(rest / TAG)} Tage`;
    if (rest >= TAG) {
      const std = Math.floor((rest - TAG) / STUNDE);
      return std ? `1 Tag ${std} Std.` : "1 Tag";
    }
    if (rest >= STUNDE) {
      const std = Math.floor(rest / STUNDE);
      const min = Math.floor((rest % STUNDE) / MINUTE);
      return min ? `${std} Std. ${min} Min.` : `${std} Std.`;
    }
    return `${Math.max(1, Math.ceil(rest / MINUTE))} Min.`;
  }

  // Von Hand statt toLocaleString: "Sa 27.09., 14:00" soll auf jedem Gerät
  // gleich aussehen, und die Browser sind sich bei den Kurzformen nicht einig.
  const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  const zwei = (n) => String(n).padStart(2, "0");
  const uhr = (d) => `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
  function datum(ms) {
    const d = new Date(ms);
    return `${WOCHENTAG[d.getDay()]} ${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}., ${uhr(d)}`;
  }

  function zeitraum(t) {
    if (ohneEnde(t)) return `ab ${datum(t.startMs)}, ohne Zeitlimite`;
    const bis = new Date(t.endeMs);
    const gleicherTag = new Date(t.startMs).toDateString() === bis.toDateString();
    return `${datum(t.startMs)} bis ${gleicherTag ? uhr(bis) : datum(t.endeMs)}`;
  }

  function statusText(t, jetzt = Date.now()) {
    switch (lage(t, jetzt)) {
      case "laeuft":
        if (ohneEnde(t)) return "läuft ohne Zeitlimite";
        return t.endeMs - jetzt < MINUTE ? "endet gleich" : `läuft noch ${dauer(t.endeMs - jetzt)}`;
      case "geplant": return t.startMs - jetzt < MINUTE ? "beginnt gleich" : `beginnt in ${dauer(t.startMs - jetzt)}`;
      case "angehalten": return "angehalten";
      case "beendet": return `beendet ${datum(t.endeMs)}`;
      default: return "";
    }
  }

  // Die Zeile unter dem Namen: wie lange noch, und bis wann genau.
  function statusZeile(t, jetzt = Date.now()) {
    const l = lage(t, jetzt);
    if (l === "laeuft") return ohneEnde(t) ? `${statusText(t, jetzt)} · seit ${datum(t.startMs)}` : `${statusText(t, jetzt)} · bis ${datum(t.endeMs)}`;
    if (l === "geplant") return `${statusText(t, jetzt)} · ${zeitraum(t)}`;
    if (l === "angehalten") return `angehalten · ${zeitraum(t)}`;
    return statusText(t, jetzt);
  }

  // ---------------------------------------------------------------------------
  // Der Wochencup
  // ---------------------------------------------------------------------------
  /*
   * Jede Woche ein öffentliches Turnier, von Montag 0:00 bis Sonntag 23:59 –
   * nach Schweizer Zeit, auch über Sommer- und Winterzeit hinweg, auf jedem
   * Gerät gleich, wo immer es steht. Seine Kennung ist die Kalenderwoche nach
   * ISO 8601: woche-2026-49. Angelegt wird es im Adminbereich (admin.js,
   * «Wochencup»); die Startseite, /woche und die Turnierseite finden es über
   * die Kennung, ohne erst zu suchen.
   *
   * Dieselbe Rechnung steht in 404.html (für /woche, scripts/seiten-bauen.mjs,
   * weiterSeite) und in der Edge Function für die Vorschau
   * (netlify/edge-functions/turnier-vorschau.js) – scripts/pruefen.mjs hält
   * die drei zusammen.
   */
  const WOCHEN_ZONE = "Europe/Zurich";
  const WOCHE_ID = /^woche-(\d{4})-(\d{2})$/;
  // Das Bonusspiel (Adminbereich, nur wenn es eingeschaltet ist) beginnt
  // von selbst am Freitag um 18 Uhr – ändern lässt es sich je Woche.
  const BONUS_TAG = 4;      // Tage nach dem Montag: Freitag
  const BONUS_STUNDE = 18;
  let zonenFormat = null;
  // Datum und Uhrzeit in Zürich, zu einem Zeitpunkt.
  function zonenTeile(ms) {
    zonenFormat = zonenFormat || new Intl.DateTimeFormat("en-GB", {
      timeZone: WOCHEN_ZONE, year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", hourCycle: "h23", weekday: "short",
    });
    const p = {};
    zonenFormat.formatToParts(new Date(ms)).forEach(({ type, value }) => { p[type] = value; });
    return {
      j: Number(p.year), mo: Number(p.month), t: Number(p.day), h: Number(p.hour) % 24, mi: Number(p.minute),
      wt: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday),
    };
  }
  // Eine Uhrzeit in Zürich als Zeitpunkt. Zweimal nachgerechnet: An den
  // Tagen der Umstellung liegt der Versatz davor und danach anders.
  function zuerich(j, mo, t, h = 0, mi = 0) {
    const gedacht = Date.UTC(j, mo - 1, t, h, mi);
    const versatz = (ms) => {
      const p = zonenTeile(ms);
      return Date.UTC(p.j, p.mo - 1, p.t, p.h, p.mi) - ms;
    };
    const erst = gedacht - versatz(gedacht);
    return gedacht - versatz(erst);
  }
  // Die Woche, in der ein Zeitpunkt liegt: Kennung, Kalenderwoche, Beginn
  // (Montag 0:00) und Ende (der nächste Montag 0:00 – bis dahin läuft sie),
  // dazu der Beginn des Bonusspiels und wie die Woche heisst.
  function wocheVon(ms = Date.now()) {
    const p = zonenTeile(ms);
    const tag = Date.UTC(p.j, p.mo - 1, p.t);
    const montag = tag - ((p.wt + 6) % 7) * TAG;
    const datumBei = (plus) => {
      const d = new Date(montag + plus * TAG);
      return { j: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, t: d.getUTCDate() };
    };
    const donnerstag = new Date(montag + 3 * TAG);
    const jahr = donnerstag.getUTCFullYear();
    const kw = 1 + Math.floor((donnerstag.getTime() - Date.UTC(jahr, 0, 1)) / (7 * TAG));
    const mo = datumBei(0);
    const so = datumBei(6);
    const naechster = datumBei(7);
    const fr = datumBei(BONUS_TAG);
    return {
      id: `woche-${jahr}-${zwei(kw)}`,
      jahr,
      kw,
      startMs: zuerich(mo.j, mo.mo, mo.t),
      endeMs: zuerich(naechster.j, naechster.mo, naechster.t),
      bonusMs: zuerich(fr.j, fr.mo, fr.t, BONUS_STUNDE),
      kurz: `KW ${kw}`,
      tage: `${mo.t}.${mo.mo}.–${so.t}.${so.mo}.`,
    };
  }
  // Die Woche einer Kennung (woche-2026-49) – null, wenn es keine ist.
  function wocheAus(id) {
    const treffer = WOCHE_ID.exec(String(id || ""));
    if (!treffer) return null;
    const jahr = Number(treffer[1]);
    const kw = Number(treffer[2]);
    // Der 4. Januar liegt immer in der ersten Woche; von dort aus weiter.
    const vierter = Date.UTC(jahr, 0, 4, 12);
    const woche = wocheVon(vierter + (kw - 1) * 7 * TAG);
    return woche.id === `woche-${jahr}-${zwei(kw)}` ? woche : null;
  }
  // Ein Zeitpunkt nach Schweizer Zeit, kurz: «Fr 18:00» – auf jedem Gerät
  // gleich, wo immer es steht (das Bonusspiel des Wochencups).
  function zuerichKurz(ms) {
    const p = zonenTeile(ms);
    return `${["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][p.wt]} ${zwei(p.h)}:${zwei(p.mi)}`;
  }
  const istWoche = (t) => Boolean(t && (t.woche === true || WOCHE_ID.test(String(t.id || ""))));
  // Das Bonusspiel einer Woche – und ob es schon offen ist.
  const bonusVon = (t) => (t?.bonus && t.spiele?.includes(t.bonus.spiel) ? t.bonus : null);
  const bonusZu = (t, spiel, jetzt = Date.now()) => {
    const b = bonusVon(t);
    return Boolean(b && b.spiel === spiel && jetzt < b.abMs);
  };
  // Was über dem Namen des Bonusspiels steht: Beginnt es am Freitagabend
  // (so von selbst), Samstag oder Sonntag, ist es das «am Wochenende» –
  // sonst steht da, ab wann, bis es offen ist.
  function bonusZeile(b, jetzt = Date.now()) {
    const p = zonenTeile(b.abMs);
    if (p.wt === 6 || p.wt === 0 || (p.wt === 5 && p.h >= 12)) return "am Wochenende";
    return jetzt < b.abMs ? `ab ${zuerichKurz(b.abMs)}` : "";
  }
  /*
   * Wohin der Weg zu einem Turnier führt: zu seiner Seite – beim Wochencup
   * der laufenden Woche aber auf die Startseite, denn dort steht er. Nur wer
   * über /woche kam (die Turnierseite der Woche, ohne Hall of Fame, ohne
   * die anderen Spiele), kehrt dorthin zurück; das merkt sich die Sitzung.
   */
  const WOCHE_SEITE_KEY = "arcade.wochenseite";
  // Die Startseite ist offen (auch die mit allen Spielen): ab jetzt führen
  // die Wege wieder dorthin, nicht nach /woche.
  function aufDerStartseite() {
    try { sessionStorage.removeItem(WOCHE_SEITE_KEY); } catch { /* egal */ }
  }
  function heimLink(id) {
    if (!WOCHE_ID.test(String(id || ""))) return seitenLink(id);
    let ueberSeite = "";
    try { ueberSeite = sessionStorage.getItem(WOCHE_SEITE_KEY) || ""; } catch { ueberSeite = ""; }
    return id === wocheVon().id && ueberSeite !== id && !heim ? "/" : seitenLink(id);
  }

  // ---------------------------------------------------------------------------
  // Die Regeln in Worten
  // ---------------------------------------------------------------------------
  const titel = (spiel) => hs()?.titel?.(spiel) || spiel;
  const einheit = (spiel) => hs()?.spiel?.(spiel)?.einheit || "Punkte";
  const zahlWort = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

  // ---------------------------------------------------------------------------
  // Die Wertung
  // ---------------------------------------------------------------------------
  // Die Rangliste eines Spiels im Turnier – dieselbe Rechnung wie in der
  // ewigen Liste (mini-games.js): ein Name eine Zeile, gleiche Zahl gleicher
  // Platz, wer früher dort war, steht bei Gleichstand oben.
  const rangliste = (eintraege, spiel) => mini()?.rangliste?.(eintraege.filter((e) => e.game === spiel)) || [];
  // Ein Name eine Person – so, wie die Gesamtwertung Namen zusammenfasst.
  const namensSchluessel = (name) => String(name || "").toLocaleLowerCase("de");

  // Darf man in diesem Turnier zuschauen – live (mitschauen) wie beim
  // Replay? Nicht ohne Replays und nicht, solange die Rangliste verdeckt ist:
  // Zuschauen hiesse sonst, die Punkte doch zu sehen.
  const mitschauenErlaubt = (t) => liveErlaubt(t) && !t.ohneReplay && !(t.verdeckt && lage(t) !== "beendet");
  // Ob es in diesem Turnier überhaupt Live gibt – wer gerade spielt, mit
  // Punkten, und das Zuschauen. Im Adminbereich abschaltbar (ohneLive): Dann
  // geht während einer Runde gar nichts hinaus ausser dem Ergebnis.
  function liveErlaubt(t) { return Boolean(t) && !t.ohneLive; }
  // Der Weg in den Beobachtungsmodus (geist.js, mitschauer): das Spiel, das
  // er gerade spielt – oder, spielt er nicht, das erste des Turniers. Von
  // dort folgt die Seite ihm von selbst.
  const mitschauLink = (t, spieler, name, spiel = "") => `${mini()?.spielLink?.(spiel || t.spiele[0]) || "/"}?mitschauen=${encodeURIComponent(spieler)}&aus=${encodeURIComponent(t.id)}&wer=${encodeURIComponent(name)}`;

  /*
   * "Nur wer nicht vorne liegt" (spitzeWartet): Wer in einem Spiel allein auf
   * Platz 1 steht, wartet dort, bis ihn jemand einholt oder überholt. Die
   * anderen spielen, so oft sie wollen. Wer überall vorne liegt, hat keinen
   * Versuch mehr – bis jemand nachzieht.
   *
   * Allein vorne heisst: der einzige Name auf Platz 1, und mit mehr als null.
   * Bei Gleichstand an der Spitze führt niemand, dann dürfen alle weiter, die
   * gleichauf sind – sonst stünden zwei, die gleich viel haben, für immer
   * still, und der Gleichstand liesse sich nie mehr brechen. Und wer mit null
   * oben steht, weil sonst noch niemand gespielt hat, liegt nicht vorne: Ein
   * abgebrochener erster Versuch soll niemanden aussperren.
   *
   * Das prüft die Seite, nicht die Datenbank: Wer vorne liegt, steht in allen
   * Einträgen eines Spiels, und eine Regel kann keine Liste befragen
   * (firestore.rules, istTurnier).
   */
  function alleinVorne(liste) {
    const vorne = liste.filter((e) => e.platz === 1);
    return vorne.length === 1 && Boolean(vorne[0].eigen) && (Number(vorne[0].punkte) || 0) > 0;
  }

  /*
   * Die Gesamtwertung über alle Spiele des Turniers.
   *
   *   platz     Platz im Schnitt: der Durchschnitt der Plätze aus den
   *             Spielen, die jemand gespielt hat. Der kleinste gewinnt.
   *   prozent   In jedem Spiel bekommt der Beste 100, alle anderen ihren
   *             Anteil an seiner Zahl. Der höchste Schnitt gewinnt. Anders
   *             als bei den Plätzen zählt hier, wie knapp jemand dran war.
   *   punkte    Wochenpunkte, die Wertung des Wochencups: wie prozent je
   *             Spiel, aber zusammengezählt über alle Spiele – ein
   *             ausgelassenes zählt 0. Die meisten Punkte gewinnen.
   *
   * Bei platz und prozent zählt nur, was jemand gespielt hat – wie in der Hall of Fame
   * (mini-games.js, auswertung). Wer erst ein Spiel von dreien gespielt hat,
   * steht deshalb nicht hinter allen, die alle drei haben. Bis Oktober 2026
   * zählte ein ausgelassenes Spiel als Platz hinter dem Letzten (bei Prozent
   * als 0) – wer später dazukam oder ein Spiel nicht mochte, lag damit fast
   * sicher hinten. Bei gleichem Schnitt steht vorne, wer mehr gespielt hat;
   * den Platz teilen sie sich trotzdem.
   *
   * Die Punkte selbst zusammenzuzählen wäre sinnlos: 40 Blöcke im Turmbau und
   * 40 Fische im Teich sind nicht dasselbe.
   *
   * Dazu die Multiplayer, die zum Turnier gehören (live.js): Ihr Endstand
   * zählt wie ein weiteres Spiel, mal ihr Gewicht (×1, ×2, ×3; 0 zählt gar
   * nicht) – im Schnitt also wie zwei oder drei Spiele. Wer einen verpasst
   * hat, für den zählt er nicht, wie ein ausgelassenes Spiel. In einem
   * Turnier, das nur im Multiplayer gespielt wird, zählen nur sie.
   *
   * wert ist die Zahl, nach der geordnet wird (der Schnitt, auf zwei
   * Stellen), wertText dieselbe zum Zeigen: «1,33» oder «87».
   */
  function gesamtwertung(t, eintraege, abende = []) {
    const spiele = t.nurLive ? [] : t.spiele;
    const listen = new Map(spiele.map((spiel) => [spiel, rangliste(eintraege, spiel)]));
    const live = (abende || []).filter((a) => a && a.gewicht > 0 && Array.isArray(a.endstand) && a.endstand.length);
    const personen = new Map();
    const person = (name, eigen) => {
      const schluessel = namensSchluessel(name);
      if (!personen.has(schluessel)) personen.set(schluessel, { name, eigen: false, je: {}, abende: {} });
      const p = personen.get(schluessel);
      p.eigen = p.eigen || Boolean(eigen);
      return p;
    };
    const kennung = mini()?.kennungFallsDa?.() || "";
    live.forEach((a) => {
      const bester = a.endstand.reduce((max, e) => Math.max(max, Number(e.punkte) || 0), 0);
      a.endstand.forEach((e) => {
        const p = person(e.name, kennung && e.spieler === kennung);
        const punkte = Number(e.punkte) || 0;
        p.abende[a.id] = { platz: e.platz, punkte, prozent: bester > 0 ? (punkte / bester) * 100 : 0 };
      });
    });
    for (const [spiel, liste] of listen) {
      const bester = liste.reduce((max, e) => Math.max(max, Number(e.punkte) || 0), 0);
      for (const e of liste) {
        const p = person(e.name, e.eigen);
        const punkte = Number(e.punkte) || 0;
        p.je[spiel] = { platz: e.platz, punkte, prozent: bester > 0 ? (punkte / bester) * 100 : 0 };
      }
    }

    const prozent = t.wertung === "prozent";
    // Wochenpunkte (punkte): je Spiel wie bei Prozent – der Beste 100, die
    // anderen ihren Anteil, auf ganze Punkte gerundet –, aber zusammengezählt
    // über ALLE Spiele. Wer eines auslässt, hat dort 0. So lohnt sich jedes
    // Spiel der Woche, und wer nur das eine spielt, das er am besten kann,
    // steht nicht mehr vorne.
    const summe = t.wertung === "punkte";
    const hoch = prozent || summe;
    const alle = [...personen.values()].map((p) => {
      // Was gespielt ist, mit seinem Gewicht: ein Spiel 1, ein Multiplayer
      // so viel, wie er zählt.
      const teile = [
        ...spiele.filter((spiel) => p.je[spiel]).map((spiel) => [p.je[spiel], 1]),
        ...live.filter((a) => p.abende[a.id]).map((a) => [p.abende[a.id], a.gewicht]),
      ];
      if (summe) {
        const wert = teile.reduce((s, [je, g]) => s + Math.round(je.prozent) * g, 0);
        return { ...p, gespielt: teile.length, wert, wertText: String(wert) };
      }
      const gewicht = teile.reduce((s, [, g]) => s + g, 0) || 1;
      const schnitt = teile.reduce((s, [je, g]) => s + (prozent ? je.prozent : je.platz) * g, 0) / gewicht;
      const wert = prozent ? Math.round(schnitt) : Math.round(schnitt * 100) / 100;
      return { ...p, gespielt: teile.length, wert, wertText: String(wert).replace(".", ",") };
    });
    alle.sort((a, b) => (hoch ? b.wert - a.wert : a.wert - b.wert)
      || b.gespielt - a.gespielt
      || a.name.localeCompare(b.name, "de"));

    let platz = 0;
    alle.forEach((person, i) => {
      if (i === 0 || person.wert !== alle[i - 1].wert) platz = i + 1;
      person.platz = platz;
    });
    return { personen: alle, listen, abende: live, teile: spiele.length + live.length };
  }

  // ---------------------------------------------------------------------------
  // Bausteine
  // ---------------------------------------------------------------------------
  function el(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }

  function knopf(text, klasse, beiKlick) {
    const node = el("button", `mini-knopf ${klasse || ""}`.trim(), text);
    node.type = "button";
    node.addEventListener("click", beiKlick);
    return node;
  }

  // Der Pokal, derselbe wie unter dem Ergebnis (game-shell.js).
  function pokal(klasse = "tn-pokal") {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", klasse);
    const teil = (d, voll) => {
      const weg = document.createElementNS(NS, "path");
      weg.setAttribute("d", d);
      if (voll) weg.setAttribute("fill", "currentColor");
      else {
        weg.setAttribute("fill", "none");
        weg.setAttribute("stroke", "currentColor");
        weg.setAttribute("stroke-width", "2.2");
        weg.setAttribute("stroke-linecap", "round");
      }
      svg.append(weg);
    };
    teil("M7 4h10v4a5 5 0 0 1-10 0z", true);
    teil("M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11", false);
    teil("M12 13v4m-3.5 3h7", false);
    return svg;
  }

  // ---------------------------------------------------------------------------
  // Das Turnier als eigene App
  // ---------------------------------------------------------------------------
  /*
   * Wer im Turnier "Zum Startbildschirm" wählt, soll dort das Turnier haben:
   * mit seinem Namen und direkt auf der Turnierseite – nicht die Mini-Games
   * mit der Hall of Fame. Das Manifest der Site sagt "Mini-Games" und "/";
   * sobald das Turnier gelesen ist, bekommt die Seite ein eigenes. Gebaut
   * wird es hier, im Browser, als Blob: Ein Turnier "nur mit Link" steht so
   * auf keinem Server in einer Datei. Die Adressen darin sind vollständig –
   * ein Blob hat keine eigene, gegen die sich "/" auflösen liesse – und die
   * id ist die des Turniers, damit es neben den Mini-Games als zweite App
   * Platz hat.
   *
   * Safari auf dem iPhone liest ein solches Manifest nicht. Es nimmt den
   * Namen aus apple-mobile-web-app-title und als Start die Seite, auf der
   * man gerade ist – und die steht ja im Turnier.
   */
  let appFuer = "";
  function alsApp(t) {
    if (!t?.id || !t.name) return;
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", t.name);
    document.querySelector('meta[name="application-name"]')?.setAttribute("content", t.name);
    const link = document.querySelector('link[rel="manifest"]');
    const schluessel = `${t.id}\n${t.name}`;
    if (!link || appFuer === schluessel || typeof Blob !== "function" || !window.URL?.createObjectURL) return;
    appFuer = schluessel;
    const quelle = link.dataset.quelle || link.href;
    link.dataset.quelle = quelle;
    fetch(quelle).then((antwort) => antwort.json()).then((basis) => {
      if (appFuer !== schluessel) return;
      const voll = (pfad) => new URL(pfad, quelle).href;
      const start = voll(seitenLink(t.id));
      const manifest = {
        ...basis,
        id: start,
        name: t.name,
        short_name: t.name,
        description: `Turnier in der arcade: ${t.name}`,
        start_url: start,
        scope: voll(basis.scope || "/"),
        icons: (Array.isArray(basis.icons) ? basis.icons : []).map((icon) => ({ ...icon, src: voll(icon.src) })),
      };
      const alt = link.href;
      link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" }));
      if (alt.startsWith("blob:")) URL.revokeObjectURL(alt);
    }).catch(() => { appFuer = ""; });
  }

  // ---------------------------------------------------------------------------
  // Die Turniere, die dieses Gerät kennt
  // ---------------------------------------------------------------------------
  /*
   * Jedes Turnier, das hier geöffnet wird – auch eines nur mit Link –, merkt
   * sich das Gerät, das zuletzt geöffnete zuerst. Die Startseite zeigt es
   * dann neben den öffentlichen (hinweis): Wer die App auf dem
   * Startbildschirm hat und den Link einmal angeklickt hat, findet das
   * Turnier dort wieder, ohne den Link noch einmal zu suchen.
   *
   * Auf Android teilen sich der Browser und die installierte App diesen
   * Speicher. Auf dem iPhone nicht: Dort kennt die App auf dem
   * Startbildschirm nur, was in ihr selbst geöffnet wurde.
   */
  const GEMERKT_KEY = "mini.turniere";
  const GEMERKT_MAX = 10;

  function gemerkteTurniere() {
    try {
      const roh = JSON.parse(localStorage.getItem(GEMERKT_KEY) || "[]");
      return Array.isArray(roh) ? roh.filter((id) => typeof id === "string" && id) : [];
    } catch { return []; }
  }

  function schreibeGemerkte(liste) {
    try { localStorage.setItem(GEMERKT_KEY, JSON.stringify(liste.slice(0, GEMERKT_MAX))); } catch { /* privater Modus */ }
  }

  const merke = (id) => { if (id) schreibeGemerkte([id, ...gemerkteTurniere().filter((x) => x !== id)]); };
  const vergiss = (id) => schreibeGemerkte(gemerkteTurniere().filter((x) => x !== id));

  /*
   * Deine Turniere: die, in denen auf diesem Gerät gespielt wurde – unter dem
   * eigenen Namen oben rechts auf der Startseite (mini-games.js, nameChip),
   * auch wenn sie längst nicht mehr in der Zeile stehen (NACHLESE_MS).
   *
   * Gemerkt wird auf dem Gerät, nicht in der Datenbank: Ein Konto gibt es
   * nicht, und über alle Turniere hinweg nach einem Namen zu fragen, liessen
   * die Regeln nicht zu. Dabei ist ein Turnier, sobald hier ein Versuch
   * beginnt (rundeBeginnt) – oder sobald die Turnierseite den eigenen Namen
   * in der Gesamtwertung findet: So steht es auch da, wenn man unter
   * demselben Namen auf einem anderen Gerät gespielt hat und hier nur
   * hineinschaut.
   */
  const DABEI_KEY = "mini.turniere.dabei";
  const DABEI_MAX = 30;
  function dabeiListe() {
    try {
      const roh = JSON.parse(localStorage.getItem(DABEI_KEY) || "[]");
      return Array.isArray(roh) ? roh.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id)) : [];
    } catch { return []; }
  }
  function merkeDabei(id) {
    if (!id) return;
    const liste = dabeiListe();
    if (liste[0] === id) return;
    try { localStorage.setItem(DABEI_KEY, JSON.stringify([id, ...liste.filter((x) => x !== id)].slice(0, DABEI_MAX))); } catch { /* privater Modus */ }
  }
  // Alle Turniere, die dieses Gerät kennt – für den neuen Namen, der dort
  // mitkommt (mini-games.js, namenAendern).
  const turnierIds = () => [...new Set([...dabeiListe(), ...gemerkteTurniere()])];
  function vergissDabei(id) {
    const liste = dabeiListe();
    if (!liste.includes(id)) return;
    try { localStorage.setItem(DABEI_KEY, JSON.stringify(liste.filter((x) => x !== id))); } catch { /* egal */ }
  }

  /*
   * Die Liste dazu, für das Fenster unter dem Namen: je Turnier sein Name,
   * wie es steht, und der eigene Platz in der Gesamtwertung (bei einer
   * verdeckten bis zum Schluss nicht). Die laufenden zuerst, dann die
   * zuletzt beendeten. Gelesen wird erst, wenn das Fenster aufgeht.
   */
  const DABEI_ZEIGEN = 8;
  function meineTurniere() {
    const ids = dabeiListe();
    if (!ids.length || !cloud()?.turnier) return null;
    const block = el("section", "tn-meine");
    block.append(el("h3", "tn-meine-titel", "Deine Turniere"));
    const liste = el("ol", "tn-meine-liste");
    liste.append(el("li", "tn-meine-leer", "Wird geladen..."));
    block.append(liste);
    const wolke = cloud();
    Promise.all(ids.map((id) => wolke.turnier(id).then((t) => {
      if (!t) vergissDabei(id);
      return t;
    }, () => null))).then(async (turniere) => {
      const jetzt = Date.now();
      const vorbei = (t) => (lage(t, jetzt) === "laeuft" ? 0 : 1);
      const da = turniere.filter(Boolean)
        .sort((a, b) => vorbei(a) - vorbei(b) || b.endeMs - a.endeMs)
        .slice(0, DABEI_ZEIGEN);
      liste.replaceChildren();
      if (!da.length) { block.remove(); return; }
      const zeilen = da.map((t) => {
        const zeile = el("li");
        const link = el("a", "tn-meine-zeile");
        link.href = heimLink(t.id);
        const texte = el("span", "tn-meine-texte");
        texte.append(el("strong", "", t.name), el("span", "", statusText(t, jetzt)));
        const platz = el("span", "tn-meine-platz");
        link.append(pokal("tn-meine-pokal"), texte, platz);
        zeile.append(link);
        liste.append(zeile);
        return { t, platz };
      });
      // Der eigene Platz: je Turnier seine Einträge – nur für die, die hier
      // stehen, und erst jetzt, wo jemand das Fenster offen hat.
      await Promise.all(zeilen.map(async ({ t, platz }) => {
        if (t.verdeckt && lage(t) !== "beendet") return;
        try {
          const [eintraege, abende] = await Promise.all([
            wolke.turnierErgebnisse(t.id),
            Promise.resolve(wolke.turnierLive?.(t.id)).catch(() => []),
          ]);
          const { personen } = gesamtwertung(t, eintraege || [], abende || []);
          const ich = personen.find((p) => p.eigen);
          if (!ich) return;
          platz.textContent = `${ich.platz}.`;
          platz.title = `Platz ${ich.platz} von ${personen.length}`;
          if (ich.platz <= 3) platz.classList.add(`ist-platz-${ich.platz}`);
          platz.classList.add("ist-da");
        } catch { /* dann eben ohne Platz */ }
      }));
    });
    return block;
  }

  // ---------------------------------------------------------------------------
  // Das Turnier auf dem Gerät
  // ---------------------------------------------------------------------------
  /*
   * Was das Gerät zuletzt vom Turnier gesehen hat – das Turnier selbst, seine
   * Einträge und seine Multiplayer –, steht in localStorage. Die Turnierseite
   * und die Spielseite zeichnen sofort daraus und fragen den Server im
   * Hintergrund; was er sagt, ersetzt den gemerkten Stand.
   *
   * Bis Oktober 2026 wartete jede Seite zuerst auf den Server. Mit sechs
   * Geräten in einem Keller mit schwachem WLAN hiess das: «Das Turnier wird
   * geladen…» und dann «gerade nicht zu haben» – und niemand konnte spielen.
   * Seither braucht nur der allererste Besuch das Netz.
   *
   *   eintraegeDa   ob die ganze Liste da ist – die Spielseite kennt oft nur
   *                 die Liste ihres eigenen Spiels
   */
  const STAND_KEY = "mini.turnier.stand";
  const STAND_MAX = 6;

  function alleStaende() {
    try {
      const roh = JSON.parse(localStorage.getItem(STAND_KEY) || "{}");
      return roh && typeof roh === "object" && !Array.isArray(roh) ? roh : {};
    } catch { return {}; }
  }

  function schreibeStaende(alle) {
    try { localStorage.setItem(STAND_KEY, JSON.stringify(alle)); } catch { /* voll oder privat – dann eben ohne */ }
  }

  function gemerkterStand(id) {
    const s = alleStaende()[id];
    if (!s?.t || s.t.id !== id || !Array.isArray(s.t.spiele)) return null;
    return {
      t: s.t,
      eintraege: Array.isArray(s.eintraege) ? s.eintraege : [],
      abende: Array.isArray(s.abende) ? s.abende : [],
      eintraegeDa: Boolean(s.eintraegeDa),
      ms: Number(s.ms) || 0,
      stand: Number(s.stand) || 0,
      vollMs: Number(s.vollMs) || 0,
      tStand: Number(s.tStand) || 0,
    };
  }

  /*
   * Nur nach Geändertem fragen (cloud.js, turnierHoeren mit seit,
   * turnierGeaendert): Bis November 2026 las die Turnierseite bei jeder
   * Rückkehr aus einem Spiel das ganze Turnier, und die Spielseite nach
   * jeder Runde die ganze Liste ihres Spiels. Jetzt merkt sich das Gerät zur
   * ganzen Liste, bis wohin sie stimmt:
   *
   *   stand    die jüngste Uhr des Servers darin (updatedAt) – gefragt wird
   *            nach dem, was danach geschrieben wurde
   *   vollMs   wann sie zuletzt ganz gelesen wurde
   *   tStand   die Uhr des Turniers dabei (updatedAtMs). Ist das Turnier
   *            danach neuer, hat der Admin es geändert oder Einträge
   *            gelöscht (cloud.js, loescheTurnierEintraege) – ein gelöschter
   *            Eintrag sagt sonst niemandem, dass er weg ist. Dann ganz.
   *
   * Und ganz, wenn die Liste älter ist als TURNIER_VOLL_MS: das
   * Sicherheitsnetz.
   */
  const TURNIER_VOLL_MS = 6 * STUNDE;
  const TURNIER_UEBERLAPPUNG_MS = 2 * MINUTE;
  function nachGeaendertem(g, t = null) {
    if (!g?.eintraegeDa || !(g.stand > 0) || !g.vollMs) return false;
    const alter = Date.now() - g.vollMs;
    if (alter < 0 || alter >= TURNIER_VOLL_MS) return false;
    return (Number((t || g.t)?.updatedAtMs) || 0) <= g.tStand;
  }
  const juengste = (liste) => (liste || []).reduce((m, e) => Math.max(m, Number(e?.stempelMs) || 0), 0);

  // Die ganze Liste, frisch vom Server – mit dem Stand, bis zu dem sie stimmt.
  function merkeGanz(id, t, eintraege) {
    merkeStand(id, { ...(t ? { t } : {}), eintraege, stand: juengste(eintraege), vollMs: Date.now(), tStand: Number(t?.updatedAtMs) || 0 });
  }

  // Was sich geändert hat, in die gemerkte Liste: neue und geänderte
  // Einträge ersetzen die alten, gelöschte (weg) fallen weg. Gibt die ganze
  // Liste zurück, wie sie jetzt ist.
  function merkeGeaendert(id, liste, weg = [], bis = 0) {
    const alle = alleStaende();
    const alt = alle[id];
    if (!alt?.t) return liste;
    const nach = new Map((Array.isArray(alt.eintraege) ? alt.eintraege : []).map((e) => [e.id || `${e.game}_${e.spieler}`, e]));
    (weg || []).forEach((wegId) => nach.delete(wegId));
    (liste || []).forEach((e) => nach.set(e.id || `${e.game}_${e.spieler}`, e));
    const eintraege = [...nach.values()];
    alle[id] = { ...alt, eintraege, stand: Math.max(Number(alt.stand) || 0, Number(bis) || 0, juengste(liste)), ms: Date.now() };
    schreibeStaende(alle);
    return eintraege;
  }

  // teil: { t, eintraege, abende } – was davon da ist. eintraege ist die
  // ganze Liste; nur die eines Spiels setzt merkeSpielListe.
  function merkeStand(id, teil) {
    if (!id || !teil) return;
    const alle = alleStaende();
    const neu = { ...(alle[id] || {}), ...teil, ms: Date.now() };
    if (teil.eintraege) neu.eintraegeDa = true;
    if (!neu.t) return;
    alle[id] = neu;
    Object.keys(alle)
      .sort((a, b) => (Number(alle[b]?.ms) || 0) - (Number(alle[a]?.ms) || 0))
      .slice(STAND_MAX)
      .forEach((weg) => { delete alle[weg]; });
    schreibeStaende(alle);
  }

  function vergissStand(id) {
    const alle = alleStaende();
    if (!alle[id]) return;
    delete alle[id];
    schreibeStaende(alle);
  }

  // Die Liste eines Spiels, frisch vom Server: Sie ersetzt die Einträge
  // dieses Spiels im gemerkten Stand, die anderen bleiben.
  function merkeSpielListe(id, spiel, liste) {
    const alle = alleStaende();
    const alt = alle[id];
    if (!alt?.t) return;
    const andere = (Array.isArray(alt.eintraege) ? alt.eintraege : []).filter((e) => e.game !== spiel);
    alle[id] = { ...alt, eintraege: [...andere, ...liste], ms: Date.now() };
    schreibeStaende(alle);
  }

  // Ein einzelner Eintrag, wie ihn der Server nach einer eigenen Runde
  // zurückgibt.
  function merkeEintrag(id, eintrag) {
    const alle = alleStaende();
    const alt = alle[id];
    if (!alt?.t) return;
    const liste = (Array.isArray(alt.eintraege) ? alt.eintraege : [])
      .filter((e) => !(e.game === eintrag.game && e.spieler === eintrag.spieler));
    alle[id] = { ...alt, eintraege: [...liste, eintrag], ms: Date.now() };
    schreibeStaende(alle);
  }

  // ---------------------------------------------------------------------------
  // Der Postausgang
  // ---------------------------------------------------------------------------
  /*
   * Was eine Runde ins Turnier schreibt, steht zuerst hier, auf dem Gerät –
   * und geht von hier hinaus, sobald das Netz es zulässt. Je Runde ein
   * Auftrag:
   *
   *   beginnMs     wann sie begann – ab da ist der Versuch gebraucht
   *   angemeldet   der Server hat den Versuch gezählt (cloud.js,
   *                turnierVersuch)
   *   punkte       das Ergebnis, sobald die Runde fertig ist (null: läuft
   *                noch, oder wurde abgebrochen)
   *   ohneErgebnis die Runde wurde abgebrochen (Neu anfangen, Seite zu): Der
   *                Versuch zählt, ein Ergebnis kommt nicht
   *   geist        der Lauf, für die, die gegen ihn spielen
   *   seite        welche Seite die Runde spielt
   *
   * Der Versuch steht hier, bevor die Runde beginnt. Neu laden hilft also
   * auch ohne Netz nicht gegen einen verbrauchten Versuch: Der Auftrag
   * bleibt, und die nächste Seite schickt ihn.
   *
   * Hinaus geht es der Reihe nach, je Eintrag (Spiel und Spieler) streng in
   * der Reihenfolge der Runden: Beginn, Ergebnis, nächster Beginn. Was der
   * Server abweist – das Turnier ist vorbei, alle Versuche sind gespielt –,
   * fällt weg; was am Netz scheitert, wartet. Gesendet wird, sobald eine
   * Runde beginnt oder endet, beim Laden jeder Seite, wenn das Netz
   * zurückkommt und wenn die Seite wieder vorne ist.
   *
   * Bis Oktober 2026 zählte eine Runde ohne Netz nicht fürs Turnier.
   */
  const POST_KEY = "mini.turnier.post";
  const POST_MAX = 300;
  // Länger dauert keine Runde: Ein Auftrag ohne Ergebnis, der älter ist, ist
  // verlassen worden.
  const RUNDE_MAX_MS = 35 * MINUTE;
  const SEITE_ID = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  // Ohne localStorage (privates Fenster) lebt der Postausgang so lange wie
  // die Seite.
  let postNotfall = null;

  function postLesen() {
    try {
      const roh = JSON.parse(localStorage.getItem(POST_KEY) || "[]");
      return Array.isArray(roh) ? roh.filter((a) => a && a.id && a.turnier && a.game && a.spieler) : [];
    } catch { return postNotfall ? [...postNotfall] : []; }
  }

  function postSchreiben(liste) {
    const rest = liste.slice(-POST_MAX);
    try {
      if (rest.length) localStorage.setItem(POST_KEY, JSON.stringify(rest));
      else localStorage.removeItem(POST_KEY);
    } catch { postNotfall = rest; }
    try { window.dispatchEvent(new CustomEvent("mini-wartet", { detail: { turnier: rest.length } })); } catch { /* alt */ }
  }

  function postAendern(id, aendern) {
    const liste = postLesen();
    const i = liste.findIndex((a) => a.id === id);
    if (i < 0) return null;
    const neu = aendern({ ...liste[i] });
    if (neu) liste[i] = neu;
    else liste.splice(i, 1);
    postSchreiben(liste);
    return neu;
  }

  // Wie viele Runden noch hinaus müssen – für das Zeichen oben rechts
  // (mini-games.js, offlineZeichen).
  const wartend = () => postLesen().length;

  // Heisst das Gerät inzwischen anders (mini-games.js, namenAendern), gilt
  // der neue Name – sonst schriebe eine wartende Runde den alten zurück.
  function nameFuer(auftrag) {
    const kennung = mini()?.kennungFallsDa?.() || "";
    return (auftrag.spieler === kennung && mini()?.name?.()) || auftrag.name;
  }

  function postBeginne({ turnier, game, spieler, name, grenze = 0, zaehlt = "bester" }) {
    const auftrag = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      turnier, game, spieler, name, grenze: Number(grenze) || 0, zaehlt,
      beginnMs: Date.now(), angemeldet: false, punkte: null, seite: SEITE_ID,
    };
    postSchreiben([...postLesen(), auftrag]);
    return auftrag;
  }

  // Das Ergebnis einer Runde. Ist ihr Auftrag schon weg – ein zweites
  // Fenster hat den Beginn geschickt und ihn für verlassen gehalten –, kommt
  // das Ergebnis allein: Der Versuch auf dem Server ist dann noch offen.
  function postErgebnis(id, { punkte, geist = null }, vorlage) {
    const zahl = Math.max(0, Math.round(Number(punkte) || 0));
    const da = postAendern(id, (a) => ({ ...a, punkte: zahl, endeMs: Date.now(), geist, ohneErgebnis: false }));
    if (da) return da;
    const allein = { ...vorlage, id: `${id}e`, angemeldet: true, punkte: zahl, endeMs: Date.now(), geist, seite: SEITE_ID };
    postSchreiben([...postLesen(), allein]);
    return allein;
  }

  const postAbbrechen = (id) => postAendern(id, (a) => (a.punkte === null ? { ...a, ohneErgebnis: true } : a));

  /*
   * Die Läufe, die noch ins Turnier müssen (cloud.js, speichereTurnierGeist):
   * der ▶ neben dem Eintrag und der Gegner für die anderen. Ein Lauf kommt
   * hierher, sobald das Ergebnis seiner Runde angekommen ist, und bleibt, bis
   * er oben ist – wie die Runden selbst, über das Neuladen und das Schliessen
   * der Seite hinweg.
   *
   * Bis Dezember 2026 ging er einmal hinaus, ohne dass jemand darauf
   * wartete. Wer gleich nach der Runde die Seite verliess («Zurück», ein
   * anderes Spiel, die App zu), nahm ihn mit: In der Liste stand 326, und das
   * Replay zeigte den älteren Lauf mit 223.
   *
   * Je Turnier, Spiel und Spieler wartet nur der beste – ein schwächerer
   * ersetzte oben ohnehin keinen besseren.
   */
  const LAEUFE_KEY = "mini.turnier.laeufe";
  const LAEUFE_MAX = 20;
  // Älter nimmt sie kein Turnier mehr (firestore.rules, imZeitraum).
  const LAUF_ALT_MS = 10 * 24 * 60 * MINUTE;
  let laeufeNotfall = null;
  const laufSchluessel = (l) => `${l.turnier}/${l.game}_${l.spieler}`;

  function wartendeLaeufe() {
    try {
      const roh = JSON.parse(localStorage.getItem(LAEUFE_KEY) || "[]");
      return Array.isArray(roh)
        ? roh.filter((l) => l && l.turnier && l.game && l.spieler && l.name && typeof l.bahn === "string" && l.bahn && l.level && Number.isFinite(l.punkte))
        : [];
    } catch { return laeufeNotfall ? [...laeufeNotfall] : []; }
  }

  function laeufeSchreiben(liste) {
    const rest = liste.slice(0, LAEUFE_MAX);
    try {
      if (rest.length) localStorage.setItem(LAEUFE_KEY, JSON.stringify(rest));
      else localStorage.removeItem(LAEUFE_KEY);
    } catch { laeufeNotfall = rest; }
  }

  function laufVormerken(auftrag) {
    if (!auftrag?.geist?.bahn || !auftrag.geist.level) return;
    const lauf = {
      turnier: auftrag.turnier, game: auftrag.game, spieler: auftrag.spieler, name: nameFuer(auftrag),
      punkte: Math.round(Number(auftrag.punkte) || 0), level: auftrag.geist.level, bahn: auftrag.geist.bahn, ms: Date.now(),
    };
    const alle = wartendeLaeufe();
    const da = alle.find((l) => laufSchluessel(l) === laufSchluessel(lauf));
    if (da && da.punkte >= lauf.punkte) return;
    laeufeSchreiben([lauf, ...alle.filter((l) => l !== da)]);
  }

  function laufErledigt(lauf) {
    laeufeSchreiben(wartendeLaeufe().filter((l) => !(laufSchluessel(l) === laufSchluessel(lauf) && l.punkte <= lauf.punkte)));
  }

  // Hinaus, einer nach dem anderen. Was am Netz scheitert, wartet aufs
  // nächste Mal; was das Turnier abweist (vorbei, oder oben steht schon ein
  // besserer), braucht es nicht mehr.
  async function laeufeHinaus() {
    const wolke = cloud();
    if (!wolke?.speichereTurnierGeist) return;
    for (const lauf of wartendeLaeufe()) {
      if (mini()?.imNetz && !mini().imNetz()) return;
      if (!(Date.now() - (Number(lauf.ms) || 0) < LAUF_ALT_MS)) { laufErledigt(lauf); continue; }
      try {
        await wolke.speichereTurnierGeist(lauf.turnier, {
          game: lauf.game, spieler: lauf.spieler, name: nameFuer(lauf), punkte: lauf.punkte, level: lauf.level, bahn: lauf.bahn,
        });
        laufErledigt(lauf);
      } catch (fehler) {
        if (amNetz(fehler)) return;
        console.warn("Der Lauf kam nicht ins Turnier", fehler);
        laufErledigt(lauf);
      }
    }
  }

  // Wer auf einen Auftrag wartet (die Tafel nach der Runde): id → Rückrufe.
  const postWarter = new Map();
  function postWarteAuf(id) {
    return new Promise((ja, nein) => {
      const liste = postWarter.get(id) || [];
      liste.push({ ja, nein });
      postWarter.set(id, liste);
    });
  }
  function postMelde(auftrag, { stand = null, fehler = null } = {}) {
    (postWarter.get(auftrag.id) || []).forEach(({ ja, nein }) => (fehler ? nein(fehler) : ja(stand)));
    postWarter.delete(auftrag.id);
    try { window.dispatchEvent(new CustomEvent("mini-turnier-post", { detail: { turnier: auftrag.turnier, game: auftrag.game, fehler: fehler?.code || "" } })); } catch { /* alt */ }
  }

  // Was am Netz scheitert, wartet. Was der Server abweist, käme nie an.
  function amNetz(fehler) {
    const code = String(fehler?.code || "");
    if (code.startsWith("turnier/") || code === "permission-denied" || code === "invalid-argument" || code === "not-found") return false;
    if (["aborted", "resource-exhausted", "internal", "unknown"].includes(code)) return true;
    return mini()?.istNetzfehler ? mini().istNetzfehler(fehler) : true;
  }

  // Den Eintrag im Gedächtnis nachführen, wie ihn der Server jetzt hat.
  function eintragNachfuehren(auftrag, werte) {
    const alt = gemerkterStand(auftrag.turnier)?.eintraege
      .find((e) => e.game === auftrag.game && e.spieler === auftrag.spieler) || null;
    merkeEintrag(auftrag.turnier, {
      erstesMs: auftrag.beginnMs,
      spielMs: 0,
      ...(alt || {}),
      id: `${auftrag.game}_${auftrag.spieler}`,
      game: auftrag.game,
      spieler: auftrag.spieler,
      name: nameFuer(auftrag),
      ...werte,
    });
  }

  let postLaeuft = null;
  let postNochmal = false;
  function postSenden() {
    if (!cloud()?.turnierVersuch || (!postLesen().length && !wartendeLaeufe().length)) return Promise.resolve();
    if (postLaeuft) { postNochmal = true; return postLaeuft; }
    // Zwei Fenster desselben Geräts sollen denselben Versuch nicht zweimal
    // anmelden: Gesendet wird unter einer Sperre, die alle Fenster teilen.
    const mitSperre = (arbeit) => (navigator.locks?.request ? navigator.locks.request("mini-turnier-post", arbeit) : arbeit());
    postLaeuft = (async () => {
      do {
        postNochmal = false;
        await mitSperre(async () => {
          await postRunde();
          await laeufeHinaus();
        });
      } while (postNochmal);
    })().catch((fehler) => console.warn("Der Postausgang des Turniers", fehler))
      .finally(() => { postLaeuft = null; });
    return postLaeuft;
  }

  async function postRunde() {
    const wolke = cloud();
    const gesperrt = new Set();
    for (const { id } of postLesen()) {
      if (mini()?.imNetz && !mini().imNetz()) return;
      let auftrag = postLesen().find((a) => a.id === id);
      if (!auftrag) continue;
      const schluessel = `${auftrag.turnier}/${auftrag.game}_${auftrag.spieler}`;
      if (gesperrt.has(schluessel)) continue;

      if (!auftrag.angemeldet) {
        try {
          const stand = await wolke.turnierVersuch(auftrag.turnier, {
            game: auftrag.game, spieler: auftrag.spieler, name: nameFuer(auftrag), grenze: auftrag.grenze, zeitMs: auftrag.beginnMs,
          });
          const werte = { versuche: stand.versuche, punkte: stand.punkte, offen: true, updatedAtMs: auftrag.beginnMs };
          eintragNachfuehren(auftrag, werte);
          const angemeldet = postAendern(id, (a) => ({ ...a, angemeldet: true }));
          // Erst jetzt in die Liste der Seite: Vorher zählte ihn der
          // Postausgang noch selbst, und er stünde doppelt in hier.gespielt.
          hierNachfuehren(auftrag, werte);
          auftrag = angemeldet;
        } catch (fehler) {
          if (amNetz(fehler)) return;
          console.warn("Ein Versuch im Turnier wurde abgewiesen", fehler);
          postAendern(id, () => null);
          postMelde(auftrag, { fehler });
          gesperrt.add(schluessel);
          continue;
        }
        if (!auftrag) continue;
      }

      if (auftrag.punkte === null || auftrag.punkte === undefined) {
        // Die Runde läuft noch – hier oder in einem anderen Fenster. Oder sie
        // ist verlassen: abgebrochen, zu alt, oder danach begann schon eine
        // neue. Dann zählt der Versuch, und ein Ergebnis kommt nie.
        const spaeter = postLesen().some((a) => a.id !== id && a.turnier === auftrag.turnier
          && a.game === auftrag.game && a.spieler === auftrag.spieler && a.beginnMs > auftrag.beginnMs);
        const verlassen = auftrag.ohneErgebnis || spaeter
          || (auftrag.seite !== SEITE_ID && Date.now() - auftrag.beginnMs > RUNDE_MAX_MS);
        if (verlassen) {
          postAendern(id, () => null);
          postMelde(auftrag, { stand: null });
        } else {
          gesperrt.add(schluessel);
        }
        continue;
      }

      try {
        const stand = await wolke.turnierErgebnis(auftrag.turnier, {
          game: auftrag.game, spieler: auftrag.spieler, name: nameFuer(auftrag), punkte: auftrag.punkte, zaehlt: auftrag.zaehlt, zeitMs: auftrag.endeMs,
        });
        const werte = { punkte: stand.punkte, versuche: stand.versuche, offen: false, updatedAtMs: auftrag.endeMs || Date.now() };
        eintragNachfuehren(auftrag, werte);
        // Der Lauf, für die, die gegen ihn spielen und ihn anschauen: in den
        // Postausgang der Läufe, bevor die Runde hier verschwindet – hinaus
        // geht er gleich danach (postSenden, laeufeHinaus).
        laufVormerken(auftrag);
        postAendern(id, () => null);
        postMelde(auftrag, { stand });
        // Wer auf postMelde wartet (ergebnis), kommt erst danach dran.
        hierNachfuehren(auftrag, werte);
      } catch (fehler) {
        if (amNetz(fehler)) return;
        // Steht dort schon genau diese Zahl, kam das Ergebnis an, nur die
        // Antwort darauf nicht: Der Lauf gehört trotzdem hinauf.
        if (fehler?.code === "turnier/kein-versuch" && auftrag.zaehlt !== "summe" && fehler.punkte === auftrag.punkte) laufVormerken(auftrag);
        console.warn("Ein Ergebnis im Turnier wurde abgewiesen", fehler);
        postAendern(id, () => null);
        postMelde(auftrag, { fehler });
        gesperrt.add(schluessel);
      }
    }
  }

  // Die Einträge eines Turniers, wie sie sein werden, wenn alles hinaus ist:
  // dazu die Versuche und Ergebnisse, die noch im Postausgang warten.
  function mitPost(id, eintraege) {
    const auftraege = postLesen().filter((a) => a.turnier === id);
    if (!auftraege.length) return eintraege;
    const liste = (eintraege || []).map((e) => ({ ...e }));
    const nach = new Map(liste.map((e) => [`${e.game}_${e.spieler}`, e]));
    auftraege.forEach((a) => {
      const schluessel = `${a.game}_${a.spieler}`;
      let e = nach.get(schluessel);
      if (!e) {
        e = { id: schluessel, game: a.game, spieler: a.spieler, name: nameFuer(a), punkte: 0, versuche: 0, offen: false, erstesMs: a.beginnMs, spielMs: 0, updatedAtMs: a.beginnMs };
        liste.push(e);
        nach.set(schluessel, e);
      }
      e.name = nameFuer(a);
      if (!a.angemeldet) e.versuche = (Number(e.versuche) || 0) + 1;
      if (Number.isFinite(a.punkte) && a.punkte !== null) {
        const vorher = Number(e.punkte) || 0;
        e.punkte = a.zaehlt === "summe" ? vorher + a.punkte : Math.max(vorher, a.punkte);
        if (e.punkte !== vorher) e.updatedAtMs = Math.max(Number(e.updatedAtMs) || 0, Number(a.endeMs) || 0);
      }
    });
    return liste;
  }

  // ---------------------------------------------------------------------------
  // Offline vorbereiten
  // ---------------------------------------------------------------------------
  /*
   * Die Turnierseite sorgt dafür, dass dieses Gerät die Spiele des Turniers
   * auch ohne Netz spielen kann: Sie fragt den Service Worker, ob die Seiten
   * und Skripte da sind (service-worker.js, STAND), und lässt holen, was
   * fehlt (VORBEREITEN, vier Dateien auf einmal); reicht das Netz nicht,
   * versucht sie es eine halbe Minute später noch einmal.
   *
   * Zu sehen ist davon nichts. Bis November 2026 stand oben rechts ein
   * Abzeichen («Offline 60 %», «Offline bereit») – das ist eine Auskunft für
   * Entwickler, nicht für Spieler. Wer es wissen will: Am Dokument steht
   * data-offline ("bereit" oder der Anteil in Prozent), und die Konsole sagt
   * einmal «Offline bereit». Das Zeichen «Offline» bzw. «Wird hochgeladen»,
   * wenn das Netz fehlt, bleibt (mini-games.js, offlineZeichen).
   *
   * Ohne Service Worker (privates Fenster, alter Browser) geschieht nichts.
   */
  function offlineVorbereiten(t) {
    if (!t || !("serviceWorker" in navigator) || !window.MessageChannel) return;
    const seiten = t.spiele.map((spiel) => mini()?.SPIELE?.find((s) => s.id === spiel)?.seite).filter(Boolean);
    const frage = (art) => navigator.serviceWorker.ready.then((anmeldung) => new Promise((ja) => {
      const ziel = anmeldung.active;
      if (!ziel) { ja(null); return; }
      const kanal = new MessageChannel();
      const uhr = window.setTimeout(() => ja(null), 5 * MINUTE);
      kanal.port1.onmessage = (e) => { window.clearTimeout(uhr); ja(e.data || null); };
      ziel.postMessage({ type: art, seiten }, [kanal.port2]);
    }));
    const fertig = (s) => Boolean(s && s.gesamt > 0 && s.da >= s.gesamt);
    const merke = (wert) => { try { document.documentElement.dataset.offline = wert; } catch { /* egal */ } };
    const bereit = () => {
      merke("bereit");
      console.info(`Offline bereit: ${seiten.length} Spiele des Turniers laufen auf diesem Gerät auch ohne Netz.`);
    };
    const vorbereiten = (s) => {
      merke(s?.gesamt ? String(Math.floor((100 * s.da) / s.gesamt)) : "0");
      frage("VORBEREITEN").then((danach) => {
        if (fertig(danach)) { bereit(); return; }
        // Das Netz hat nicht gereicht: später noch einmal.
        window.setTimeout(() => vorbereiten(danach), 30000);
      });
    };
    frage("STAND").then((s) => {
      if (!s) return;
      if (fertig(s)) { bereit(); return; }
      vorbereiten(s);
    });
  }

  // ---------------------------------------------------------------------------
  // Die Turnierseite
  // ---------------------------------------------------------------------------
  /*
   * Sie sieht aus wie die Startseite und ist ein Bildschirm wie sie
   * (mini-games.js, arcadeBuehne): das Bild des gewählten Spiels, darunter
   * Rangliste und Play, unten die Spiele des Turniers in einer Zeile. Ein
   * Tipp aufs Bild oder auf Play spielt im Turnier.
   *
   * Oben, statt der Marke: der Name des Turniers und in einer Zeile, wie
   * lange es läuft und wie viele Versuche es gibt. Daneben (schmal: darunter)
   * die Gesamtwertung über alle Spiele, die ersten drei – sie zählt im
   * Turnier mehr als jede einzelne Liste. Ein Tipp öffnet die ganze Tabelle,
   * mit der Beschreibung und den Multiplayern des Turniers.
   *
   * Kein Weg hinaus zu den anderen Spielen und der Hall of Fame: Ein Turnier
   * ist ein Raum für sich, gerade eines, das nur kennt, wer den Link hat.
   */
  /*
   * start: Die Seite ist die Startseite (mini-games.js, baueUebersicht) und
   * zeigt den Wochencup der laufenden Woche – mit dem, was nur die
   * Startseite hat: dem Pokal (die Hall of Fame), den Turnieren, in denen
   * man mitspielt, und dem Weg zu allen Spielen (start.kopf, start.alle,
   * start.regal: das Regal mit allen Spielen, gleich über dieser Seite).
   * Ohne start ist es die Turnierseite – beim Wochencup /woche: dieselbe
   * Seite, nur ohne das.
   */
  function turnierSeite(wirt, { id: gegeben = "", start = null } = {}) {
    const id = gegeben || ausDerAdresse("t");
    const stand = { t: null, eintraege: [], abende: [], zeiger: null, geladenMs: 0, lage: "", spielen: [], sieger: new Set() };
    const m = mini();
    const { signal } = new AbortController();
    // Der Wochencup: an seiner Kennung zu erkennen, noch bevor er geladen ist.
    const woche = wocheAus(id);
    // Eine Turnier-App für eine Woche, die vorbei ist: weiter zur laufenden.
    if (woche && heim === id && wocheVon().id !== id) {
      window.location.replace(seitenLink(wocheVon().id));
      return;
    }
    // Über /woche gekommen, nicht über die Startseite: Die Spiele führen
    // hierher zurück (heimLink).
    try {
      if (woche && !start) sessionStorage.setItem(WOCHE_SEITE_KEY, id);
      else if (start) sessionStorage.removeItem(WOCHE_SEITE_KEY);
    } catch { /* dann eben zur Startseite */ }

    wirt.innerHTML = "";
    wirt.classList.add("ar-seite", "ist-turnier");
    wirt.classList.toggle("ist-woche", Boolean(woche));
    wirt.classList.toggle("ist-start", Boolean(start));
    document.body.classList.add("ar");
    const wc = woche ? wochenKopf(woche) : null;
    // Quer steht die Rangliste neben dem Bild: Ein Tipp darauf öffnet die
    // ganze Wertung – nicht aber einer auf ihren Scrollbalken. Scrollt sie,
    // wird sie oben und unten weich, wo noch mehr kommt (listenRaender).
    if (wc) {
      const offen = () => { if (stand.t && wertung) gesamtZeigen(); };
      wc.liste.setAttribute("role", "button");
      wc.liste.tabIndex = 0;
      wc.liste.title = "Ganze Wertung";
      wc.liste.addEventListener("click", (e) => {
        if (e.target === wc.liste && e.offsetX >= wc.liste.clientWidth) return;
        offen();
      });
      wc.liste.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); offen(); } });
      wc.liste.addEventListener("scroll", () => listenRaender(wc.liste), { passive: true });
      window.addEventListener("resize", () => listenRaender(wc.liste));
      // Der Sieger der Woche davor: Ein Tipp zeigt, wie sie zu Ende ging.
      wc.sieger.addEventListener("click", () => gesamtZeigen({ zeige: wocheVon(woche.startMs - 12 * STUNDE).id }));
    }

    // Der Kopf: links Name und Stand des Turniers, rechts der Name, unter dem
    // hier gespielt wird. Ein neuer Name ist im Turnier ein neuer Mitspieler:
    // Was schon gespielt ist, bleibt beim alten Namen, und wer vorne liegt,
    // hängt an der Kennung – darum zeichnet die Seite sich danach neu.
    //
    // Davor, nur bei einem öffentlichen Turnier, das Logo – der Weg zur
    // Startseite. Eines nur mit Link bleibt ein Raum für sich, ohne Weg
    // hinaus; ebenso jedes in seiner eigenen App (heim).
    const titelBlock = el("div", "tn-titel");
    const titelTexte = el("div", "tn-titel-texte");
    const ueberschrift = el("h1", "", "Turnier");
    const status = el("p", "tn-status");
    titelTexte.append(ueberschrift, status);
    titelBlock.append(titelTexte);
    let logo = null;
    const zeigeLogo = (t) => {
      const soll = t?.sichtbar === "alle" && !heim;
      if (soll && !logo) {
        logo = m.marke?.("tn-marke-oben") || null;
        if (logo) titelBlock.prepend(logo);
      } else if (!soll && logo) {
        logo.remove();
        logo = null;
      }
    };
    // Beim Wochencup steht links das Logo (der Weg zur Startseite); Titel,
    // Woche und Wertung stehen bei der Bühne (wochenKopf).
    const { kopf, rechts, pokal } = m.arcadeKopf({
      signal,
      links: wc ? (m.marke?.() || titelBlock) : titelBlock,
      mitPokal: Boolean(start),
      mitTurnieren: Boolean(start),
      beiNamen: () => { if (stand.t) zeichne(); },
    });
    start?.kopf?.({ kopf, rechts, pokal, signal });
    // Zwischen Name und Knöpfen: ein Multiplayer, der gerade läuft, und die
    // Gesamtwertung.
    const oben = el("div", "tn-oben");
    kopf.insertBefore(oben, rechts);
    wirt.append(kopf);

    const hinweisZeile = el("p", "mini-hinweis ar-leer");
    function hinweis(satz) {
      hinweisZeile.textContent = satz;
      if (!hinweisZeile.isConnected) wirt.append(hinweisZeile);
    }

    if (!id) {
      hinweis("Hier fehlt, welches Turnier gemeint ist – der Link ist wohl nicht ganz angekommen.");
      return;
    }

    /*
     * Laden heisst hier: sofort zeichnen, was das Gerät gemerkt hat
     * (gemerkterStand), und dann dem Server zuhören (cloud.js,
     * turnierHoeren) – er schickt den ganzen Stand einmal und danach nur,
     * was sich ändert: ein neues Ergebnis, ein angehaltenes Turnier. Ohne
     * Netz bleibt der gemerkte Stand stehen, und Firestore holt nach, sobald
     * es wieder geht.
     *
     * Hat das Gerät das Turnier noch nie gesehen, steht «wird geladen» da,
     * bis der Server antwortet – Firestore versucht es von selbst weiter.
     */
    const gemerkt = gemerkterStand(id);
    if (gemerkt) {
      stand.t = gemerkt.t;
      stand.eintraege = gemerkt.eintraege;
      stand.abende = gemerkt.abende;
    }

    // Was der Server sagt, ist angekommen: merken und zeichnen – mehrere
    // Antworten kurz hintereinander nur einmal.
    let zeichnetBald = false;
    function zeichneBald() {
      if (zeichnetBald) return;
      zeichnetBald = true;
      window.requestAnimationFrame(() => {
        zeichnetBald = false;
        if (stand.t) zeichne();
      });
    }
    let erstesMal = true;
    let bereitGefragt = false;
    function angekommen() {
      if (!stand.t) return;
      stand.geladenMs = Date.now();
      merke(id);
      alsApp(stand.t);
      zeichneBald();
      bereitFragen();
      if (erstesMal) {
        erstesMal = false;
        schauLive();
        schauSpielen();
      }
    }
    function bereitFragen() {
      if (bereitGefragt || !stand.t) return;
      bereitGefragt = true;
      offlineVorbereiten(stand.t);
    }

    function verschwunden() {
      stand.t = null;
      vergiss(id);
      vergissDabei(id);
      vergissStand(id);
      hoerenAus?.();
      hoerenAus = null;
      buehneEnde?.abort();
      wirt.querySelectorAll(":scope > .ar-buehne, :scope > .ar-auswahl").forEach((teil) => teil.remove());
      buehne = null;
      buehneFuer = "";
      zweiWirt?.remove();
      zweiWirt = null;
      zweiKacheln.clear();
      rufe.innerHTML = "";
      oben.innerHTML = "";
      ueberschrift.textContent = "Kein Turnier";
      status.textContent = "";
      hinweis("Dieses Turnier gibt es nicht (mehr). Vielleicht wurde es gelöscht – frag, wer dir den Link geschickt hat.");
    }

    // Noch nie gesehen und noch keine Antwort: Nach ein paar Sekunden sagt
    // die Seite, dass es dauert – und versucht es weiter.
    function warteHinweis() {
      if (stand.t) return;
      hinweis("Das Turnier wird geladen...");
      window.setTimeout(() => {
        if (!stand.t && hinweisZeile.isConnected) hinweis("Das Turnier wird geladen … die Verbindung ist langsam, es geht gleich weiter. Wer es einmal geöffnet hat, kann danach auch ohne Netz spielen.");
      }, 6000);
    }

    let hoerenAus = null;
    function verbinden() {
      const wolke = cloud();
      postSenden();
      abendeLaden();
      if (!wolke?.turnierHoeren) { laden(); return; }
      hoeren(nachGeaendertem(gemerkterStand(id)));
    }

    // Dem Server zuhören: ganz – oder, wenn das Gerät die Liste schon hat,
    // nur dem, was sich seither geändert hat (nachGeaendertem). Ist das
    // Turnier neuer als die gemerkte Liste, wird einmal ganz zugehört.
    function hoeren(teilweise) {
      const wolke = cloud();
      hoerenAus?.();
      hoerenAus = null;
      const g = teilweise ? gemerkterStand(id) : null;
      const seit = g ? Math.max(1, g.stand - TURNIER_UEBERLAPPUNG_MS) : 0;
      let ganz = !seit;
      let ganzDa = false;   // die ganze Liste ist in diesem Strom angekommen
      try {
        hoerenAus = wolke.turnierHoeren(id, {
          seit,
          beiTurnier: (t) => {
            if (!t) { verschwunden(); return; }
            stand.t = t;
            merkeStand(id, { t });
            if (!ganz && !nachGeaendertem(gemerkterStand(id), t)) {
              ganz = true;
              hoeren(false);
              return;
            }
            // Ganz zugehört, ist die Liste so neu wie das Turnier.
            if (ganz && ganzDa) merkeGanz(id, t, stand.eintraege);
            angekommen();
          },
          beiEintraegen: (liste, { teil = false, weg = [] } = {}) => {
            if (teil) {
              stand.eintraege = merkeGeaendert(id, liste, weg);
            } else {
              ganzDa = true;
              stand.eintraege = liste;
              if (stand.t) merkeGanz(id, stand.t, liste);
            }
            angekommen();
          },
          // Abgewiesen (Regeln): dann eben fragen statt zuhören.
          beiFehler: (fehler) => {
            console.warn("Dem Turnier liess sich nicht zuhören", fehler);
            hoerenAus?.();
            hoerenAus = null;
            laden();
          },
        });
      } catch (fehler) {
        console.warn("Dem Turnier liess sich nicht zuhören", fehler);
        laden();
      }
    }

    // Ohne Strom: fragen – und ohne Antwort mit wachsendem Abstand noch
    // einmal (3, 6, 12, … höchstens 30 Sekunden).
    let ladenAbstand = 3000;
    let ladenUhr = null;
    async function laden() {
      window.clearTimeout(ladenUhr);
      try {
        const [t, eintraege] = await Promise.all([
          cloud().turnier(id),
          cloud().turnierErgebnisse(id),
        ]);
        ladenAbstand = 3000;
        if (!t) { verschwunden(); return; }
        stand.t = t;
        stand.eintraege = Array.isArray(eintraege) ? eintraege : [];
        merkeGanz(id, t, stand.eintraege);
        angekommen();
      } catch (fehler) {
        console.warn("Das Turnier war nicht zu lesen", fehler);
        if (!stand.t) {
          ladenUhr = window.setTimeout(laden, ladenAbstand);
          ladenAbstand = Math.min(30000, ladenAbstand * 2);
        }
      }
    }

    // Die Multiplayer des Turniers: beim Laden, alle fünf Minuten und wenn
    // einer zu Ende geht (schauLive). Sie dürfen fehlen – das Turnier steht
    // auch ohne sie.
    async function abendeLaden() {
      try {
        const abende = await cloud()?.turnierLive?.(id);
        if (!Array.isArray(abende)) return;
        if (JSON.stringify(abende) === JSON.stringify(stand.abende)) return;
        stand.abende = abende;
        if (stand.t) {
          merkeStand(id, { abende });
          zeichneBald();
        }
      } catch { /* dann ohne */ }
    }
    window.setInterval(() => { if (document.visibilityState === "visible") abendeLaden(); }, 5 * MINUTE);

    /*
     * Wer gerade spielt: die Zettel dieses Turniers (cloud.js, amSpielen;
     * geist.js legt sie hin), als Strom – wer eine Runde beginnt, steht eine
     * Sekunde später da, mit seinen Punkten, solange die Rangliste nicht
     * verdeckt ist. Die Ergebnisse kommen über den Strom des Turniers
     * (verbinden); nur ohne ihn liest die Seite die Liste neu, wenn jemand
     * fertig wird – höchstens alle 15 Sekunden.
     */
    const zettelLesen = m.zettelLeser?.() || null;
    let zettel = null;
    let hoertZu = false;
    let nachlesen = null;
    let gelesenMs = 0;
    function spielenNeu() {
      if (!stand.t || !zettelLesen) return;
      const verdeckt = stand.t.verdeckt && lage(stand.t) !== "beendet";
      const { spielen, fertig } = zettelLesen(zettel);
      const neu = spielen
        .map((s) => ({ name: s.name, game: s.spiel, spieler: s.kennung, pause: Boolean(s.pause), punkte: verdeckt ? null : s.punkte }));
      const anders = JSON.stringify(neu) !== JSON.stringify(stand.spielen);
      stand.spielen = neu;
      if (fertig && !hoerenAus) {
        window.clearTimeout(nachlesen);
        const warten = Math.max(2500, 15000 - (Date.now() - gelesenMs));
        nachlesen = window.setTimeout(() => { gelesenMs = Date.now(); laden(); }, warten);
      }
      if (anders) zeichneSpielen();
    }
    function schauSpielen() {
      if (hoertZu || !cloud()?.amSpielenHoeren || !liveErlaubt(stand.t)) return;
      hoertZu = true;
      cloud().amSpielenHoeren((neu) => { zettel = neu; spielenNeu(); }, id);
      window.setInterval(spielenNeu, 5000);
    }

    // Läuft gerade ein Multiplayer zu diesem Turnier? Dann steht oben der Weg
    // hinein – und ist er neu, geht einmal ein Fenster auf (liveFenster).
    // Gefragt wird beim Laden und dann alle 20 Sekunden, solange die Seite zu
    // sehen ist.
    async function schauLive() {
      let zeiger = null;
      try { zeiger = await cloud().liveZeiger?.(id); } catch { zeiger = null; }
      const vorher = JSON.stringify(stand.zeiger);
      const warDa = Boolean(stand.zeiger);
      stand.zeiger = zeiger || null;
      if (warDa && !stand.zeiger) abendeLaden();
      if (stand.t && JSON.stringify(stand.zeiger) !== vorher) zeichne();
      if (stand.t && stand.zeiger && document.visibilityState === "visible") liveFenster(stand.zeiger);
    }
    window.setInterval(() => { if (document.visibilityState === "visible" && stand.t) schauLive(); }, 20000);

    // Die Bühne steht einmal und bekommt danach nur neue Zahlen – ausser die
    // Spiele des Turniers ändern sich.
    let buehne = null;
    let buehneEnde = null;
    let buehneFuer = "";
    let wertung = null;

    // Die Spiele zu zweit (zwei.js): ihre Karten und wer
    // gerade auf jemanden wartet (cloud.js, offeneDuelle) – gefragt, solange
    // die Seite zu sehen ist, alle paar Sekunden. Wer selbst wartet, steht
    // nicht darauf.
    const zweiKacheln = new Map();
    let zweiWirt = null;
    let duelleTakt = 0;
    stand.duelle = [];
    const zweiImTurnier = (t) => {
      const liste = Array.isArray(t?.zweiSpieler) ? t.zweiSpieler : (t?.viererreihe ? ["viererreihe"] : []);
      return liste.filter((id) => m.zweiSpiel?.(id));
    };
    // Die eigenen Spiele im Turnier (mini-games.js, EIGENE_SPIELE): allein
    // gespielt und ohne Bestenliste. Sie stehen vorne in der Zeile unter
    // «Allein» – oder, hat das Turnier sonst kein Spiel allein, als grosse
    // Karten vor denen zu zweit. Eines, das man auch zu zweit spielen kann
    // (zwei), steht zusätzlich dort.
    const eigeneImTurnier = (t) => (m.EIGENE_SPIELE || []).map((e) => e.id)
      .filter((id) => Array.isArray(t?.zweiSpieler) && t.zweiSpieler.includes(id));
    // Ob es gerade Spiele zu zweit gibt – auch unter dem Reiter «Allein»
    // wird gefragt, wer wartet: Der Ruf oben und der Reiter «Zu zweit»
    // zeigen es.
    const zweiDa = () => Boolean(wirt.isConnected && stand.t && lage(stand.t) === "laeuft" && zweiImTurnier(stand.t).length);
    // allein: So viele der ersten Karten sind eigene Spiele für eines allein.
    function zweiBauen(t, ids, allein) {
      zweiKacheln.clear();
      zweiWirt = el("div", "tn-zwei-karten");
      ids.forEach((id, i) => {
        const k = m.zweiKachel?.(id, t.id, { gross: true, zuZweit: i >= allein, daneben: ids.lastIndexOf(id) !== i });
        if (!k) return;
        if (i >= allein) zweiKacheln.set(id, k);
        zweiWirt.append(k);
      });
      return zweiWirt;
    }
    function zweiZeigen() {
      zweiKacheln.forEach((k, id) => k.wartende?.(stand.duelle.filter((d) => d.spiel === id).map((d) => d.name)));
      rufeZeichnen();
      reiterWartet();
    }
    // Wer wartet, steht zusätzlich gross oben auf der Seite: «Mit Lena
    // spielen» – ein Tipp, und man sitzt am Brett. So findet auch ein Kind,
    // das noch nicht liest, den Weg zum Duell der grossen Schwester.
    // Im Kopf, als eigene Zeile: Die Seite ist ein Raster aus Kopf, Bühne
    // und Zeile, ein Kind mehr brächte es durcheinander.
    const rufe = el("div", "tn-vr-rufe");
    rufe.setAttribute("aria-live", "polite");
    kopf.append(rufe);

    // Hat das Turnier Spiele allein und Spiele zu zweit, steht im Kopf ein
    // Register mit zwei Reitern: «Allein» zeigt die Bühne mit den Spielen
    // allein und ihren Listen, «Zu zweit» nur die Spiele zu zweit – als
    // grosse Karten, auf einen Blick zu erkennen. Welcher Reiter offen ist,
    // merkt sich das Gerät je Turnier; zuerst ist es «Allein». Wartet jemand
    // auf ein Duell, leuchtet der Reiter «Zu zweit» (und oben steht der Ruf).
    const REITER_KEY = `tn.reiter.${id}`;
    let reiterWahl = "allein";
    try { if (localStorage.getItem(REITER_KEY) === "zwei") reiterWahl = "zwei"; } catch { /* dann «Allein» */ }
    const reiter = el("div", "tn-bereich");
    const reiterLeiste = el("div", "tn-bereich-leiste");
    reiterLeiste.setAttribute("role", "tablist");
    reiterLeiste.setAttribute("aria-label", "Welche Spiele");
    reiter.append(reiterLeiste);
    reiter.hidden = true;
    const reiterKnopf = (wahl, bild, text) => {
      const k = el("button", `tn-bereich-knopf ist-${wahl}`);
      k.type = "button";
      k.dataset.reiter = wahl;
      k.setAttribute("role", "tab");
      const b = el("span", "tn-bereich-bild", bild);
      b.setAttribute("aria-hidden", "true");
      k.append(b, el("span", "tn-bereich-text", text), el("span", "tn-bereich-zahl"));
      k.addEventListener("click", () => {
        if (reiterWahl === wahl) return;
        reiterWahl = wahl;
        try { localStorage.setItem(REITER_KEY, wahl); } catch { /* dann nur bis zum Neuladen */ }
        if (stand.t) zeichne();
      }, { signal });
      return k;
    };
    const reiterAllein = reiterKnopf("allein", "\u{1F464}", "Allein");
    const reiterZwei = reiterKnopf("zwei", "\u{1F465}", "Zu zweit");
    reiterLeiste.append(reiterAllein, reiterZwei);
    kopf.append(reiter);
    // Unter «Zu zweit» stehen auch die Spiele zu viert (vier.js) – dann sagt
    // es der Reiter.
    function reiterWort() {
      const arten = new Set(zweiImTurnier(stand.t).map((spiel) => Boolean(m.zweiSpiel?.(spiel)?.vier)));
      return arten.has(true) ? (arten.has(false) ? "Zu zweit & viert" : "Zu viert") : "Zu zweit";
    }
    function reiterZeichnen(allein, zuZweit) {
      reiter.hidden = !(allein && zuZweit);
      reiterZwei.querySelector(".tn-bereich-text").textContent = reiterWort();
      [[reiterAllein, "allein", allein], [reiterZwei, "zwei", zuZweit]].forEach(([k, wahl, zahl]) => {
        const offen = reiterWahl === wahl;
        k.setAttribute("aria-selected", String(offen));
        k.classList.toggle("ist-offen", offen);
        k.querySelector(".tn-bereich-zahl").textContent = String(zahl);
      });
      reiterWartet();
    }
    function reiterWartet() {
      const namen = [...new Set(stand.duelle.map((d) => d.name).filter(Boolean))];
      const leuchtet = !reiter.hidden && reiterWahl !== "zwei" && namen.length > 0;
      reiterZwei.classList.toggle("ist-wartet", leuchtet);
      reiterZwei.setAttribute("aria-label", leuchtet ? `${reiterWort()} – ${namen.join(" und ")} ${namen.length === 1 ? "wartet" : "warten"}` : reiterWort());
    }
    // Oben: wer gerade wartet – jede Person hat höchstens ein Spiel offen,
    // und von jeder steht nur eines da (mini-games.js, zweiOffen) –, dazu
    // das Spiel, aus dem man eben gegangen ist, 30 Sekunden lang («Zurück
    // zum Spiel», zweiZurueck), solange das Gegenüber nicht schon in einem
    // neuen wartet. Danach verschwindet es von selbst.
    let rufeUhr = 0;
    signal.addEventListener("abort", () => window.clearTimeout(rufeUhr));
    function rufeZeichnen() {
      window.clearTimeout(rufeUhr);
      rufe.innerHTML = "";
      const t = stand.t;
      if (!t || !zweiDa()) return;
      const ruf = (d, zurueck) => {
        const spiel = m.zweiSpiel?.(d.spiel);
        if (!spiel) return;
        const a = el("a", `tn-vr-ruf${zurueck ? " ist-zurueck" : ""}`);
        a.dataset.zwei = d.spiel;
        a.href = `/${spiel.seite}?turnier=${encodeURIComponent(t.id)}&raum=${encodeURIComponent(d.raum)}`;
        const stein = el("span", "tn-vr-stein");
        stein.setAttribute("aria-hidden", "true");
        const text = el("span", "tn-vr-text");
        if (!zurueck) text.append(el("strong", "", `Mit ${d.name} spielen`), el("span", "", `${d.name} wartet bei ${spiel.titel}`));
        else text.append(el("strong", "", d.gegner ? `Zurück zum Spiel mit ${d.gegner}` : "Zurück zum Spiel"), el("span", "", `${spiel.titel} – noch kurz offen`));
        a.append(stein, text, el("span", "tn-vr-los", zurueck ? "Zurück" : "Los"));
        if (zurueck) {
          // Ein Balken, der die 30 Sekunden abläuft – auch wer nicht liest,
          // sieht, dass es gleich weg ist.
          const balken = el("span", "tn-vr-uhr");
          balken.setAttribute("aria-hidden", "true");
          balken.style.animationDuration = `${d.bis - d.seit}ms`;
          balken.style.animationDelay = `${-Math.max(0, Date.now() - d.seit)}ms`;
          a.append(balken);
          rufeUhr = window.setTimeout(rufeZeichnen, Math.max(200, d.bis - Date.now() + 50));
        }
        rufe.append(a);
      };
      stand.duelle.forEach((d) => ruf(d, false));
      const zurueck = m.zweiZurueck?.(t.id, { offen: stand.duelle }) || null;
      if (zurueck && zweiImTurnier(t).includes(zurueck.spiel)) ruf(zurueck, true);
    }
    async function duelleFragen() {
      const t = stand.t;
      if (!t || !zweiDa() || document.visibilityState !== "visible") return;
      let liste = [];
      try { liste = (await cloud()?.offeneDuelle?.(t.id)) || []; } catch { return; }
      const ich = m.kennungFallsDa?.() || "";
      const imTurnier = zweiImTurnier(t);
      const frisch = m.zweiOffen ? m.zweiOffen(liste, { jetzt: Date.now(), ich }) : liste;
      const andere = frisch.filter((d) => d.kennung !== ich && d.name && imTurnier.includes(d.spiel))
        .slice(0, 3)
        .map((d) => ({ name: d.name, kennung: d.kennung, raum: d.raum, spiel: d.spiel }));
      if (JSON.stringify(andere) === JSON.stringify(stand.duelle)) return;
      stand.duelle = andere;
      zweiZeigen();
    }
    function schauDuelle() {
      if (duelleTakt) return;
      duelleFragen();
      duelleTakt = window.setInterval(() => {
        if (!zweiDa()) { window.clearInterval(duelleTakt); duelleTakt = 0; return; }
        duelleFragen();
      }, 5000);
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") duelleFragen(); });
    }

    // Wohin Play bei einem Spiel führt – oder warum es gerade nicht geht. Die
    // Versuche hängen am Gerät, nicht am Namen – gezählt wird deshalb der
    // Eintrag dieses Geräts. Vorne liegen kann dagegen auch, wer auf einem
    // anderen Gerät mit demselben Namen gespielt hat (alleinVorne).
    function wegFuer(spiel) {
      const t = stand.t;
      const liste = wertung?.listen.get(spiel) || [];
      const kennung = m.kennungFallsDa?.() || "";
      const meiner = kennung ? mitPost(t.id, stand.eintraege).find((e) => e.game === spiel && e.spieler === kennung) : null;
      const uebrig = t.versuche ? Math.max(0, t.versuche - (meiner?.versuche || 0)) : Infinity;
      const vorne = Boolean(t.spitzeWartet) && alleinVorne(liste);
      const l = lage(t);
      if (t.nurLive) return { sperre: "Wird im Multiplayer gespielt" };
      if (l === "laeuft" && bonusZu(t, spiel)) return { sperre: `Bonus ab ${zuerichKurz(bonusVon(t).abMs)}` };
      if (l === "laeuft" && vorne) return { sperre: "Du liegst vorne" };
      if (l === "laeuft" && uebrig > 0) return { link: spielLink(t.id, spiel) };
      if (l === "laeuft") return { sperre: "Alle Versuche gespielt" };
      if (l === "geplant") return { sperre: `Ab ${datum(t.startMs)}` };
      if (l === "angehalten") return { sperre: "Turnier angehalten" };
      return { sperre: "Turnier vorbei" };
    }

    function zeichne() {
      const t = stand.t;
      const jetzt = Date.now();
      stand.lage = lage(t, jetzt);
      stand.bonusZu = bonusZu(t, bonusVon(t)?.spiel, jetzt);
      const vorbei = stand.lage === "beendet";
      const verdeckt = t.verdeckt && !vorbei;
      // Mit dem, was noch im Postausgang wartet: Wer eben ohne Netz gespielt
      // hat, sieht seine Runde schon.
      wertung = gesamtwertung(t, mitPost(t.id, stand.eintraege), stand.abende);
      if (wertung.personen.some((p) => p.eigen)) merkeDabei(t.id);

      document.title = wc ? `Wochencup ${woche.kurz} · arcade` : `${t.name} · Turnier · arcade`;
      if (!wc) zeigeLogo(t);
      ueberschrift.textContent = t.name;
      ueberschrift.title = t.name;
      zeigeStatus(jetzt);
      hinweisZeile.remove();

      zeichneOben();
      gesamtZeichnen?.();

      const spiele = t.spiele.filter((spiel) => m.SPIELE.some((s) => s.id === spiel));
      const zwei = lage(t) === "laeuft" ? zweiImTurnier(t) : [];
      const eigene = lage(t) === "laeuft" ? eigeneImTurnier(t) : [];
      reiterZeichnen(spiele.length && spiele.length + eigene.length, zwei.length);
      // Die Spiele zu zweit als grosse Karten statt der Bühne: wenn das
      // Turnier nur sie (und eigene) hat – oder der Reiter «Zu zweit» offen
      // ist.
      const karten = !spiele.length ? [...eigene, ...zwei] : reiterWahl === "zwei" ? zwei : [];
      if (!spiele.length || karten.length) {
        buehneEnde?.abort();
        wirt.querySelectorAll(":scope > .ar-buehne, :scope > .ar-auswahl").forEach((teil) => teil.remove());
        buehne = null;
        buehneFuer = "";
        if (karten.length) {
          hinweisZeile.remove();
          if (!zweiWirt?.classList.contains("tn-zwei-karten") || !zweiWirt.isConnected || zweiWirt.dataset.fuer !== karten.join()) {
            zweiWirt?.remove();
            wirt.append(zweiBauen(t, karten, karten.length - zwei.length));
            zweiWirt.dataset.fuer = karten.join();
          }
          zweiZeigen();
          if (zwei.length) schauDuelle();
          return;
        }
        zweiWirt?.remove();
        zweiWirt = null;
        zweiKacheln.clear();
        rufeZeichnen();
        hinweis(t.nurLive ? "Gespielt wird nur im Multiplayer."
          : zweiImTurnier(t).length || eigeneImTurnier(t).length ? (lage(t) === "geplant" ? `Ab ${datum(t.startMs)} geht es hier los.` : "Das Turnier ist vorbei.")
            : "Zu diesem Turnier gehört gerade kein Spiel.");
        return;
      }
      if (zweiWirt?.classList.contains("tn-zwei-karten")) { zweiWirt.remove(); zweiWirt = null; zweiKacheln.clear(); }
      const fuer = `${spiele.join()}|${zwei.join()}|${eigene.join()}`;
      if (!buehne || buehneFuer !== fuer) {
        buehneEnde?.abort();
        wirt.querySelectorAll(":scope > .ar-buehne, :scope > .ar-auswahl").forEach((teil) => teil.remove());
        buehneEnde = new AbortController();
        buehneFuer = fuer;
        // Die Spiele zu zweit stehen unter ihrem eigenen Reiter, nicht in
        // der Zeile; die eigenen vorne in ihr.
        zweiWirt = null;
        zweiKacheln.clear();
        const eigeneZeile = eigene.length ? el("div", "ar-vorne") : null;
        eigene.forEach((id) => { const k = m.zweiKachel?.(id, t.id); if (k) eigeneZeile.append(k); });
        const anfang = m.arcadeStart(spiele);
        startFest = anfang.ruhig;
        buehne = m.arcadeBuehne(wirt, {
          signal: buehneEnde.signal,
          reihenfolge: spiele,
          vorne: eigeneZeile,
          weg: wegFuer,
          aus: t.id,
          turnier: t,
          ansehbar: !t.ohneReplay,
          liveWirt: oben,
          liveVorne: false,
          ...anfang,
          // Der Wochencup: sein Kopf über dem Bild, alle Spiele in einer
          // Reihe mit dem eigenen Stand darauf – und keine Uhr, die von
          // selbst weiterblättert.
          ...(wc ? { oberteil: wc.block, voll: true, kachelMarke: markeFuer, etikett: etikettFuer, ruhig: true } : {}),
        });
        // Unten auf der Startseite bleibt die Leiste mit den Turnieren unten.
        if (unten) wirt.append(unten);
      }
      zweiZeigen();
      if (zwei.length) schauDuelle();
      buehne.daten({ listen: wertung.listen, verdeckt });
      buehne.neu();
      buehne.spielen(jeSpiel());
      spielenWer = JSON.stringify(stand.spielen.map((s) => [s.name, s.game]));
      // Beim Wochencup steht zuerst das erste Spiel oben, das man noch nicht
      // gespielt hat – ausser man kommt gerade aus einem (arcadeStart).
      if (wc && !startFest && !ersteGewaehlt && stand.geladenMs) {
        ersteGewaehlt = true;
        const ich = wertung.personen.find((p) => p.eigen);
        const offen = spiele.find((s) => !ich?.je?.[s] && !bonusZu(t, s));
        if (offen) buehne.zeige(offen);
      }
      zeichneWoche(jetzt);
    }
    let startFest = false;
    let ersteGewaehlt = false;
    let ichGezeigt = false;

    // --- Der Wochencup -------------------------------------------------------------
    // Die Marke auf einer Kachel: der eigene Platz, «offen» – oder, beim
    // Bonusspiel, ab wann es aufgeht. Dass es das Bonusspiel ist, sagt sein
    // Etikett daneben (etikettFuer).
    function markeFuer(spiel, { liste, geladen }) {
      const t = stand.t;
      if (!t) return null;
      const b = bonusVon(t);
      if (bonusZu(t, spiel)) return { text: zuerichKurz(b.abMs), art: "zu", titel: `Bonusspiel ab ${zuerichKurz(b.abMs)}` };
      const ich = liste.find((e) => e.eigen);
      if (ich) return { text: `${ich.platz}.`, art: ich.platz <= 3 ? `platz-${ich.platz}` : "", titel: `Du bist auf Platz ${ich.platz}` };
      if (!geladen) return null;
      return { text: "offen", art: "offen", titel: "Noch nicht gespielt" };
    }
    // Das Etikett des Bonusspiels: Es steht immer auf seiner Kachel (vor
    // seinem Beginn, offen und gespielt) und über seinem Namen – sonst wäre
    // nicht klar, woher am Wochenende ein Spiel mehr kommt.
    function etikettFuer(spiel) {
      const b = stand.t ? bonusVon(stand.t) : null;
      return b?.spiel === spiel ? { wort: "Bonus", mehr: "spiel", zeile: bonusZeile(b) } : null;
    }

    // Der Kopf: wie lange noch (am Sonntag: Finaltag), wie viele Spiele man
    // schon hat – das Bonusspiel, sobald es offen ist, für sich («5 von 5 +
    // Bonus», mit einem Stern statt eines Punkts) –, und – quer, wo Platz ist – die Rangliste mit einem Balken je
    // Spiel.
    function zeichneWoche(jetzt = Date.now()) {
      if (!wc || !stand.t || !wertung) return;
      const t = stand.t;
      const l = lage(t, jetzt);
      const rest = t.endeMs - jetzt;
      const final = l === "laeuft" && rest <= TAG && zonenTeile(jetzt).wt === 0;
      wc.noch.textContent = l === "laeuft" ? `${final ? "Finaltag · " : ""}noch ${dauer(rest)}`
        : l === "geplant" ? `ab ${datum(t.startMs)}` : l === "angehalten" ? "ausgesetzt" : "vorbei";
      wc.noch.classList.toggle("ist-final", final);
      wc.noch.classList.toggle("ist-vorbei", l !== "laeuft");
      const bonus = bonusVon(t)?.spiel || "";
      const alle = t.spiele.filter((s) => m.SPIELE.some((x) => x.id === s));
      const spiele = alle.filter((s) => s !== bonus);
      const ich = wertung.personen.find((p) => p.eigen);
      const da = spiele.filter((s) => ich?.je?.[s]).length;
      const punkte = el("span", "wc-punkte");
      punkte.setAttribute("aria-hidden", "true");
      spiele.forEach((s) => punkte.append(el("i", ich?.je?.[s] ? "ist-da" : "")));
      const wort = el("span", "", `${da} von ${spiele.length}`);
      if (alle.includes(bonus) && !bonusZu(t, bonus, jetzt)) {
        const bonusDa = Boolean(ich?.je?.[bonus]);
        punkte.append(el("i", `ist-bonus${bonusDa ? " ist-da" : ""}`));
        wort.append(bonusDa ? " + " : " · ", el("b", "wc-bonus", bonusDa ? "Bonus" : "Bonus offen"));
      } else wort.append(" gespielt");
      wc.fortschritt.replaceChildren(wort, punkte);
      wc.fortschritt.hidden = l === "geplant";
      // Die Rangliste: alle, die diese Woche gespielt haben. Was nicht neben
      // das Bild passt, scrollt (styles.css, .wc-liste) – und wo man gerade
      // hingescrollt hat, bleibt es, auch wenn die Liste neu gezeichnet wird.
      const zeigen = wertung.personen;
      const gescrollt = wc.liste.scrollTop;
      wc.liste.replaceChildren(...zeigen.map((p) => {
        const li = el("li", `wc-rang${p.eigen ? " ist-ich" : ""}${p.platz <= 3 ? ` ist-platz-${p.platz}` : ""}`);
        const wer = el("span", "wc-rang-wer");
        const name = el("strong", "wc-rang-name", p.eigen ? `${p.name} (du)` : p.name);
        if (stand.sieger.has(namensSchluessel(p.name))) name.prepend(m.mitIcon("span", "wc-krone", "krone"));
        const balken = el("span", "wc-balken");
        alle.forEach((s) => {
          const b = el("i", s === bonus ? "ist-bonus" : "");
          b.style.setProperty("--w", `${Math.round(p.je[s]?.prozent || 0)}%`);
          balken.append(b);
        });
        wer.append(name, balken);
        li.append(el("span", "wc-rang-platz", String(p.platz)), wer, el("span", "wc-rang-wert", p.wertText));
        return li;
      }));
      wc.liste.hidden = !zeigen.length;
      wc.liste.scrollTop = gescrollt;
      // Steht man selbst weiter unten, als die Liste reicht: einmal so weit
      // scrollen, dass die eigene Zeile in der Mitte steht. Erst wenn die
      // Liste zu sehen ist (nur quer) – danach scrollt nur noch, wer will.
      if (!ichGezeigt && wc.liste.clientHeight > 0) {
        ichGezeigt = true;
        const zeile = wc.liste.querySelector(".wc-rang.ist-ich");
        if (zeile && wc.liste.scrollHeight > wc.liste.clientHeight) {
          const r = zeile.getBoundingClientRect();
          const l = wc.liste.getBoundingClientRect();
          if (r.top < l.top || r.bottom > l.bottom) wc.liste.scrollTop += r.top - l.top - (l.height - r.height) / 2;
        }
      }
      listenRaender(wc.liste);
    }

    // Der Sieger der Woche davor: Er trägt die ganze Woche eine Krone. Ist
    // die Woche vorbei (und die Runden ohne Netz sind auch da), merkt ihn
    // sich das Gerät – er ändert sich nicht mehr.
    async function siegerLaden() {
      if (!woche) return;
      const vor = wocheVon(woche.startMs - 12 * STUNDE);
      const KEY = `arcade.sieger.${vor.id}`;
      let s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { s = null; }
      if (!s) {
        try {
          const a = await wocheLaden(vor.id);
          if (!a) return;
          const { personen } = gesamtwertung(a.t, a.eintraege, a.abende);
          const vorne = personen.filter((p) => p.platz === 1 && p.wert > 0);
          if (!vorne.length) return;
          s = { kw: vor.kurz, namen: vorne.map((p) => p.name), wert: vorne[0].wertText };
          if (Date.now() > vor.endeMs + 3 * STUNDE) localStorage.setItem(KEY, JSON.stringify(s));
        } catch { return; }
      }
      if (!Array.isArray(s?.namen) || !s.namen.length) return;
      stand.sieger = new Set(s.namen.map(namensSchluessel));
      const namen = s.namen.length > 2 ? `${s.namen.slice(0, 2).join(", ")} und ${s.namen.length - 2} weitere` : s.namen.join(" und ");
      const satz = ` ${s.namen.length > 1 ? "gewannen" : "gewann"} ${s.kw} · ${s.wert} Punkte`;
      wc.sieger.replaceChildren(
        m.mitIcon("span", "wc-krone", "krone"),
        el("span", "wc-sieger-text"),
        m.mitIcon("span", "wc-sieger-mehr", "pfeil"),
      );
      wc.sieger.querySelector(".wc-sieger-text").append(el("strong", "", namen), satz);
      wc.sieger.title = `Endstand ${s.kw}`;
      wc.sieger.setAttribute("aria-label", `${namen}${satz} – Endstand ansehen`);
      // In einer anderen als der laufenden Woche steht hier der Weg zu ihr
      // (wochenKopf); die Woche davor ist im Fenster in der Leiste.
      wc.sieger.hidden = !wc.aktuell.hidden;
      if (stand.t) zeichneBald();
    }

    // Unten auf der Startseite: die Turniere, in denen man mitspielt (und
    // die öffentlichen, wie bisher), und – klein – der Weg zu allen Spielen.
    const unten = start ? el("div", "wc-unten") : null;
    if (unten) {
      const turniere = el("div", "tn-hinweise wc-turniere");
      const alleLink = el("a", "wc-alle");
      alleLink.href = "/?alle=regal";
      alleLink.append(m.mitIcon("span", "wc-alle-zeichen", "regal"), el("span", "", start.alle || "Alle Spiele"));
      // Ein Tipp öffnet das Regal gleich hier (start.regal, mini-games.js,
      // startRegal) – wer es schliesst, bleibt auf der Startseite. Ein Spiel
      // des Wochencups kommt auf die Bühne oben. Nur in einem neuen Tab (oder
      // wenn das Regal nicht aufgeht) führt der Link zur Seite mit allen
      // Spielen.
      if (start.regal) {
        alleLink.setAttribute("aria-haspopup", "dialog");
        alleLink.addEventListener("click", (e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          start.regal({
            buehne: {
              hat: (spiel) => Boolean(buehne?.hat?.(spiel)),
              zeige: (spiel, wie) => { ersteGewaehlt = true; buehne?.zeige(spiel, wie); },
            },
          }).then((offen) => { if (!offen) window.location.href = alleLink.href; }, () => { window.location.href = alleLink.href; });
        });
      }
      unten.append(turniere, alleLink);
      window.LernappTurnier.hinweis(turniere);
    }

    // Oben zwischen Name und Knöpfen: ein Multiplayer, der gerade läuft, und
    // die Gesamtwertung. Wer gerade spielt, steht darunter in der Live-Leiste
    // der Bühne (mini-games.js, liveZeigen).
    //
    // Daneben, von der Bühne (mini-games.js, liveZeigen): der Knopf «live» –
    // er bleibt stehen, wenn die Wertung sich neu zeichnet.
    function zeichneOben() {
      const t = stand.t;
      const verdeckt = t.verdeckt && lage(t) !== "beendet";
      const live = oben.querySelector(":scope > .ar-live-knopf");
      [...oben.children].forEach((teil) => { if (teil !== live) teil.remove(); });
      if (stand.zeiger) oben.insertBefore(liveHinweis(stand.zeiger), live);
      const knopfWertung = wertungsKnopf(t, wertung.personen, verdeckt);
      if (wc) wc.wertung.replaceChildren(knopfWertung);
      else oben.insertBefore(knopfWertung, live);
    }

    // Wer gerade spielt, je Spiel: für die Bühne (der Knopf «live» oben und
    // die Rangliste) – mit Punkten und dem Weg zum Zuschauen, wo das geht.
    function jeSpiel() {
      const karte = new Map();
      const darf = mitschauenErlaubt(stand.t);
      stand.spielen.forEach(({ name, game, spieler, punkte, pause }) => karte.set(game, [...(karte.get(game) || []), {
        name, punkte, pause, link: darf && spieler ? mitschauLink(stand.t, spieler, name, game) : "",
      }]));
      return karte;
    }

    // Nur wer spielt, hat sich geändert: Die Bühne bekommt es mit (sie zeigt
    // es oben im Knopf), ein offenes Fenster nur, wenn sich ändert, WER
    // spielt – nicht bei jedem Punkt. Der Kopf mit dem Podest bleibt stehen:
    // Er ändert sich nur, wenn sich die Wertung ändert (zeichne).
    let spielenWer = "";
    function zeichneSpielen() {
      if (!stand.t || !wertung) return;
      buehne?.spielen(jeSpiel());
      const wer = JSON.stringify(stand.spielen.map((s) => [s.name, s.game]));
      if (wer === spielenWer) return;
      spielenWer = wer;
      gesamtZeichnen?.();
    }

    // Die Zeile unter dem Namen: wie lange es läuft, und was gilt.
    function zeigeStatus(jetzt) {
      const t = stand.t;
      const regel = t.nurLive ? "nur im Multiplayer"
        : t.spitzeWartet ? "wer vorne liegt, wartet"
          : t.versuche ? `${zahlWort(t.versuche, "Versuch", "Versuche")} je Spiel` : "";
      status.textContent = regel && lage(t, jetzt) !== "beendet" ? `${statusZeile(t, jetzt)} · ${regel}` : statusZeile(t, jetzt);
    }

    /*
     * Die Gesamtwertung im Fenster, mit Reitern oben:
     *
     *   Gesamtwertung   zuerst: die Beschreibung, das Podest und alle Ränge
     *                   (gesamtAnsicht)
     *   Spiele          jedes Spiel mit seiner ganzen Rangliste, dazu die
     *                   Multiplayer, die schon gezählt haben (spieleAnsicht)
     *   Vergleich       zwei Spieler nebeneinander, ab zwei Spielern
     *                   (vergleichAnsicht)
     *   Rekorde         die letzten Rekorde: wer wann in welchem Spiel
     *                   allein auf Platz 1 sprang (rekordeAnsicht)
     *
     * Wer gerade spielt, steht in beiden – das Fenster zeichnet sich neu, wenn
     * sich das ändert (zeichneSpielen), und behält dabei den Reiter und
     * welcher Rang aufgeklappt ist.
     *
     * Beim Wochencup steht darüber die Leiste der Wochen: diese und jede davor
     * (vergangeneWochen). Eine Woche davor zeigt ihren Endstand – dieselben
     * Reiter, dasselbe Podest, nur ohne wer gerade spielt. zeige: die Woche,
     * mit der das Fenster aufgeht (die Zeile mit dem Sieger der Vorwoche).
     */
    let gesamtZeichnen = null;
    function gesamtZeigen({ zeige = "" } = {}) {
      const inhalt = el("div", "ar-gesamt");
      let erstesMal = true;
      let offen = "";
      let reiter = "gesamt";
      // Wer im Reiter «Vergleich» nebeneinander steht (die Namen, klein) –
      // über das Neuzeichnen und die Wochen hinweg. Wer davon in einer Woche
      // fehlt, für den steht dort ein Vorschlag (vergleichPaar).
      let vergleich = ["", ""];
      // Die gewählte Woche davor – leer: die eigene (stand).
      let gewaehlt = woche && zeige && zeige !== id ? zeige : "";
      // Die laufende Woche. Ist diese Seite eine andere (eine davor, oder
      // eine geplante), steht die laufende trotzdem in der Leiste – als Weg
      // zu ihr, samt den Wochen dazwischen.
      const jetztWoche = woche ? wocheVon() : null;
      const fremd = Boolean(woche && jetztWoche.id !== woche.id);
      // Die Wochen davor, sobald bekannt, und was von ihnen geladen ist:
      // { t, eintraege, abende, wertung } – oder «fehlt» (keinen Wochencup)
      // und «fehler» (nicht zu lesen; beim nächsten Wählen noch einmal).
      let wochen = null;
      const geladen = new Map();
      // Wer sich je Spiel anschauen lässt (der ▶), über das Neuzeichnen
      // hinweg – je Woche, denn jede hat ihre eigene Liste.
      const laeufe = new Map();
      const ansehenIn = (t) => (spiel, gezeigt) => {
        const k = `${t.id}\n${spiel}`;
        if (!laeufe.has(k)) laeufe.set(k, m.ansehenFuer?.(spiel, gezeigt, () => gesamtZeichnen?.(), { aus: t.id, turnier: t }) || null);
        return laeufe.get(k);
      };
      // Wohin Play bei einem Spiel führt: ins Turnier dieser Seite, wenn das
      // Spiel dazugehört und es gerade geht (wegFuer) – sonst kein Play. In
      // einer Woche davor ist es dasselbe; nur ein Spiel, das diese Woche
      // nicht hat, startet frei.
      const spielWeg = (spiel) => {
        if (stand.t?.spiele?.includes(spiel)) return wegFuer(spiel).link || "";
        return gewaehlt ? m.spielLink?.(spiel) || "" : "";
      };
      // Ein Tipp auf ein Spiel in den Einzelheiten eines Rangs: der Reiter
      // «Spiele», mit diesem Spiel oben (unter den Reitern, die stehen
      // bleiben) – kurz aufleuchtend, damit man sieht, welches es ist.
      const zeigeSpiel = (spiel) => {
        reiter = "spiele";
        zeichneFenster();
        const karte = inhalt.querySelector(`.tn-spiel[data-spiel="${CSS.escape(spiel)}"]`);
        const rollt = inhalt.closest(".ar-fenster-inhalt");
        if (!karte || !rollt) return;
        const leiste = inhalt.querySelector(".tn-reiter");
        const platz = (leiste?.offsetHeight || 0) + 12;
        rollt.scrollTo({ top: Math.max(0, rollt.scrollTop + karte.getBoundingClientRect().top - rollt.getBoundingClientRect().top - platz) });
        karte.tabIndex = -1;
        karte.focus({ preventScroll: true });
        karte.classList.add("ist-gezeigt");
      };
      // Was gezeigt wird: die eigene Woche mit allem, was gerade läuft – oder
      // eine davor, wie sie zu Ende ging.
      const quelle = () => {
        if (!gewaehlt) return stand.t && wertung ? { t: stand.t, wertung, abende: stand.abende, spielen: stand.spielen, eintraege: stand.eintraege } : null;
        const a = geladen.get(gewaehlt);
        return a && typeof a === "object" ? a : null;
      };
      const kopf = (q) => {
        const w = wocheAus(gewaehlt);
        const vorbei = q ? lage(q.t) === "beendet" : Boolean(gewaehlt);
        return { titel: vorbei ? "Endstand" : "Gesamtwertung", ueber: q?.t.name || (w ? `Wochencup ${w.kurz}` : stand.t?.name || "") };
      };
      let dlg = null;
      const kopfSetzen = (q) => {
        if (!dlg) return;
        const { titel: wort, ueber } = kopf(q);
        dlg.querySelector(".ar-fenster-titel").textContent = wort;
        const ueberText = dlg.querySelector(".ar-fenster-ueber");
        if (ueberText) ueberText.textContent = ueber;
        dlg.setAttribute("aria-label", ueber ? `${ueber}: ${wort}` : wort);
      };
      const waehleWoche = (wid) => {
        if (wid === gewaehlt) return;
        gewaehlt = wid;
        offen = "";
        // Der Vergleich bleibt offen: dieselben zwei, eine andere Woche –
        // ebenso die Rekorde.
        if (reiter !== "vergleich" && reiter !== "rekorde") reiter = "gesamt";
        erstesMal = true;
        if (wid && geladen.get(wid) === "fehler") geladen.delete(wid);
        if (wid && !geladen.has(wid)) {
          geladen.set(wid, null);
          wocheLaden(wid).then(
            (a) => { geladen.set(wid, a ? { ...a, spielen: [], wertung: gesamtwertung(a.t, a.eintraege, a.abende) } : "fehlt"); },
            () => { geladen.set(wid, "fehler"); },
          ).then(() => {
            if (gewaehlt !== wid || gesamtZeichnen !== zeichneFenster) return;
            erstesMal = true;
            zeichneFenster();
          });
        }
        zeichneFenster();
        inhalt.querySelector(`.tn-woche-knopf[data-woche="${CSS.escape(wid || woche.id)}"]`)?.focus({ preventScroll: true });
        inhalt.closest(".ar-fenster-inhalt")?.scrollTo({ top: 0 });
      };
      // Die Leiste der Wochen, die jüngste zuerst: die eigene und die davor –
      // und auf der Seite einer anderen Woche vorne die laufende, als Link
      // dorthin (das Fenster geht mit der Seite zu). Erst wenn es mehr als
      // eine gibt.
      const wochenLeiste = (gescrollt) => {
        const ids = [...new Set([...(fremd ? [jetztWoche.id] : []), woche.id, ...(wochen || []), ...(gewaehlt ? [gewaehlt] : [])])]
          .filter((wid) => wocheAus(wid))
          .sort((a, b) => wocheAus(b).startMs - wocheAus(a).startMs);
        if (ids.length < 2) return null;
        const leiste = el("div", "tn-wochen");
        leiste.setAttribute("role", "group");
        leiste.setAttribute("aria-label", "Woche");
        ids.forEach((wid) => {
          const w = wocheAus(wid);
          if (fremd && wid === jetztWoche.id) {
            const weg = el("a", "tn-woche-knopf ist-jetzt");
            weg.href = heimLink(wid);
            weg.dataset.woche = wid;
            weg.setAttribute("aria-label", `Zur aktuellen Woche, ${w.kurz}`);
            weg.append(el("strong", "", w.kurz), el("span", "", "aktuell →"));
            leiste.append(weg);
            return;
          }
          const an = (wid === woche.id ? "" : wid) === gewaehlt;
          const knopf = el("button", `tn-woche-knopf${an ? " ist-an" : ""}`);
          knopf.type = "button";
          knopf.dataset.woche = wid;
          knopf.setAttribute("aria-pressed", an ? "true" : "false");
          const laeuft = wid === woche.id && stand.t && lage(stand.t) !== "beendet";
          knopf.append(el("strong", "", w.kurz), el("span", "", laeuft ? "läuft" : w.tage));
          knopf.addEventListener("click", () => waehleWoche(wid === woche.id ? "" : wid));
          leiste.append(knopf);
        });
        if (gescrollt != null) leiste.scrollLeft = gescrollt;
        return leiste;
      };
      /*
       * Die Rekorde, je Turnier (auch je Woche davor): gelesen erst, wenn
       * jemand den Reiter öffnet – fünf Dokumente –, und danach nur, wenn
       * sich in der Liste etwas getan hat. Ein neuer Rekord ist immer auch ein
       * neues Ergebnis; er kommt kurz danach (turnier.js, meldeRekord), darum
       * wird mit etwas Abstand gelesen. Eine Woche davor ändert sich nicht
       * mehr und wird einmal gelesen.
       */
      const rekorde = new Map();
      const rekordeLesen = (tid, r) => {
        if (r.laedt) { r.nochmal = true; return; }
        r.laedt = true;
        Promise.resolve(cloud()?.turnierRekorde?.(tid, { anzahl: REKORDE_ANZAHL })).then(
          (liste) => { r.liste = Array.isArray(liste) ? liste : []; r.fehler = false; },
          (fehler) => { console.warn("Die Rekorde waren nicht zu lesen", fehler); r.fehler = true; },
        ).then(() => {
          r.laedt = false;
          if (r.nochmal) { r.nochmal = false; rekordeLesen(tid, r); return; }
          if (gesamtZeichnen === zeichneFenster && reiter === "rekorde") zeichneFenster();
        });
      };
      const rekordeFuer = (q) => {
        const tid = q.t.id;
        let r = rekorde.get(tid);
        if (!r) {
          r = { liste: null, fehler: false, laedt: false, nochmal: false, zeichen: null, uhr: 0 };
          rekorde.set(tid, r);
        }
        const zeichen = `${q.eintraege.length}:${q.eintraege.reduce((m, e) => Math.max(m, Number(e.updatedAtMs) || 0), 0)}`;
        if (r.zeichen === zeichen) return r;
        const zuerst = r.zeichen === null;
        r.zeichen = zeichen;
        window.clearTimeout(r.uhr);
        if (zuerst) rekordeLesen(tid, r);
        else if (!gewaehlt) r.uhr = window.setTimeout(() => rekordeLesen(tid, r), REKORDE_NACH_MS);
        return r;
      };
      const zeichneFenster = () => {
        const gescrollt = inhalt.querySelector(".tn-wochen")?.scrollLeft;
        // Wer gerade einen Spieler wählt, behält die Auswahl, auch wenn das
        // Fenster neu gezeichnet wird (jemand spielt eine Runde).
        const wahlFokus = inhalt.contains(document.activeElement) ? document.activeElement.dataset?.stelle : undefined;
        inhalt.innerHTML = "";
        // Beim Öffnen (und in einer anderen Woche) steigt das Podest auf;
        // beim Neuzeichnen steht es.
        inhalt.classList.toggle("ist-neu", erstesMal);
        erstesMal = false;
        const leiste = woche ? wochenLeiste(gescrollt) : null;
        if (leiste) {
          inhalt.append(leiste);
          // Die gewählte Woche in Sicht – erst, wenn die Leiste dasteht.
          const an = leiste.querySelector(".ist-an");
          if (an && gescrollt == null) requestAnimationFrame(() => an.scrollIntoView({ block: "nearest", inline: "nearest" }));
        }
        const q = quelle();
        kopfSetzen(q);
        if (!q) {
          const was = geladen.get(gewaehlt);
          inhalt.append(el("p", "mini-hinweis", was === "fehlt" ? "In dieser Woche gab es keinen Wochencup."
            : was === "fehler" ? "Diese Woche ist gerade nicht zu lesen. Versuch es gleich noch einmal." : "Die Wertung wird geladen …"));
          return;
        }
        const { t, spielen, abende: alleAbende } = q;
        const vorbei = lage(t) === "beendet";
        const verdeckt = t.verdeckt && !vorbei;
        const { personen, abende } = q.wertung;
        // Die Reiter – nur, wo es unter «Spiele» etwas zu sehen gibt. Den
        // Vergleich erst ab zwei Spielern; in einer Woche, in der es ihn
        // nicht gibt, steht die Gesamtwertung (und er bleibt gewählt).
        const mitReitern = !verdeckt && personen.length > 0 && (!t.nurLive || alleAbende.length > 0);
        const mitVergleich = mitReitern && personen.length > 1;
        // Rekorde gibt es nur in Spielen mit Rangliste, nicht im Multiplayer.
        const mitRekorden = mitReitern && !t.nurLive;
        const zeigt = (reiter === "vergleich" && !mitVergleich) || (reiter === "rekorde" && !mitRekorden) ? "gesamt" : reiter;
        if (mitReitern) {
          // Bei vier Reitern heisst der erste kurz «Wertung» – sonst passen
          // sie auf einem schmalen Handy nicht nebeneinander. Was er zeigt,
          // sagt der Titel des Fensters ohnehin.
          const vier = mitVergleich && mitRekorden;
          const arten = [
            ["gesamt", vier ? "Wertung" : "Gesamtwertung"],
            ["spiele", t.nurLive ? "Multiplayer" : "Spiele"],
            ...(mitVergleich ? [["vergleich", "Vergleich"]] : []),
            ...(mitRekorden ? [["rekorde", "Rekorde"]] : []),
          ];
          const reiterLeiste = el("div", `tn-reiter${arten.length === 3 ? " ist-drei" : arten.length === 4 ? " ist-vier" : ""}`);
          reiterLeiste.setAttribute("role", "tablist");
          arten.forEach(([art, wort]) => {
            const knopf = el("button", `tn-reiter-knopf${zeigt === art ? " ist-an" : ""}`, wort);
            knopf.type = "button";
            knopf.dataset.reiter = art;
            knopf.setAttribute("role", "tab");
            knopf.setAttribute("aria-selected", zeigt === art ? "true" : "false");
            knopf.addEventListener("click", () => {
              if (zeigt === art) return;
              reiter = art;
              // Wer die Rekorde öffnet, sieht sie frisch.
              if (art === "rekorde" && rekorde.get(t.id) && !gewaehlt) rekorde.get(t.id).zeichen = null;
              zeichneFenster();
              inhalt.querySelector(`.tn-reiter-knopf[data-reiter="${art}"]`)?.focus({ preventScroll: true });
              inhalt.closest(".ar-fenster-inhalt")?.scrollTo({ top: 0 });
            });
            reiterLeiste.append(knopf);
          });
          inhalt.append(reiterLeiste);
        }
        if (mitReitern && zeigt === "spiele") {
          inhalt.append(spieleAnsicht(t, q.wertung.listen, spielen, { ansehen: ansehenIn(t), spielWeg }));
          if (alleAbende.length) inhalt.append(liveAbende(alleAbende, verdeckt));
          return;
        }
        if (zeigt === "rekorde") {
          inhalt.append(rekordeAnsicht(t, rekordeFuer(q), q.eintraege, { zuSpiel: zeigeSpiel }));
          return;
        }
        if (zeigt === "vergleich") {
          inhalt.append(vergleichAnsicht(t, personen, abende, {
            wahl: vergleich,
            waehle: (paar, stelle) => {
              vergleich = paar;
              zeichneFenster();
              inhalt.querySelector(`.tn-vgl-auswahl[data-stelle="${stelle}"]`)?.focus({ preventScroll: true });
            },
          }));
          if (wahlFokus !== undefined) inhalt.querySelector(`.tn-vgl-auswahl[data-stelle="${wahlFokus}"]`)?.focus({ preventScroll: true });
          return;
        }
        // Beim Wochencup steht dort nur, was die Seite schon zeigt: die Spiele
        // (die Beschreibung ist für die Vorschau eines Links).
        if (t.beschreibung && !istWoche(t)) inhalt.append(el("p", "tn-beschreibung", t.beschreibung));
        if (verdeckt && spielen.length) inhalt.append(spielenHinweis(spielen, t));
        inhalt.append(gesamtAnsicht(t, personen, verdeckt, abende, spielen, {
          // Wer nicht gerade spielt: seine Kennung aus dem Eintrag, in dem er
          // zuletzt gespielt hat.
          kennungVon: (name) => q.eintraege
            .filter((e) => namensSchluessel(e.name) === namensSchluessel(name) && e.spieler)
            .sort((a, b) => (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0))[0]?.spieler || "",
          offen,
          spielWeg,
          zuSpiel: mitReitern ? zeigeSpiel : null,
          // Der Fokus bleibt auf dem Rang, der eben angetippt wurde.
          waehle: (wer) => {
            const vorher = offen;
            offen = wer;
            zeichneFenster();
            inhalt.querySelector(`[data-wer="${CSS.escape(wer || vorher)}"]`)?.focus({ preventScroll: true });
          },
        }));
        // Ohne Reiter (verdeckt) stehen die Multiplayer hier.
        if (!mitReitern && alleAbende.length) inhalt.append(liveAbende(alleAbende, verdeckt));
      };
      // Mit einer Woche davor: gleich laden, was dort war.
      if (gewaehlt) {
        const wid = gewaehlt;
        gewaehlt = "";
        waehleWoche(wid);
      } else {
        zeichneFenster();
      }
      gesamtZeichnen = zeichneFenster;
      const { titel: wort, ueber } = kopf(quelle());
      dlg = m.fenster(wort, inhalt, { ueber, klasse: "ist-gesamt" });
      dlg.addEventListener("close", () => { if (gesamtZeichnen === zeichneFenster) gesamtZeichnen = null; });
      // Welche Wochen es davor gab: im Hintergrund, die Leiste kommt dazu.
      if (woche) {
        vergangeneWochen(fremd ? jetztWoche : woche).then((liste) => {
          wochen = liste;
          if (gesamtZeichnen === zeichneFenster) zeichneFenster();
        }, () => {});
      }
    }

    // Der Knopf zur Gesamtwertung: der Pokal und die ersten drei – oder,
    // solange sie verdeckt ist, wie viele schon dabei sind.
    function wertungsKnopf(t, personen, verdeckt) {
      const knopfWertung = el("button", "tn-wertung");
      knopfWertung.type = "button";
      knopfWertung.setAttribute("aria-haspopup", "dialog");
      knopfWertung.append(m.mitIcon("span", "tn-wertung-pokal", verdeckt ? "schloss" : "pokal"));
      const vorne = personen.filter((p) => p.platz <= 3).slice(0, 3);
      let satz = "";
      if (verdeckt) {
        satz = personen.length ? `Verdeckt bis zum Schluss · ${zahlWort(personen.length, "Spieler", "Spieler")}` : "Verdeckt bis zum Schluss";
        knopfWertung.append(el("span", "tn-wertung-text tn-verdeckt", satz));
      } else if (!vorne.length) {
        satz = "Noch hat niemand gespielt";
        knopfWertung.append(el("span", "tn-wertung-text", satz));
      } else {
        // Ohne grünen Punkt für wer gerade spielt: Der käme und ginge mit
        // jeder Runde. Wer spielt, steht im Knopf «live».
        const podest = el("ol", "tn-podest");
        vorne.forEach((p) => {
          const zeile = el("li", `ist-platz-${p.platz}${p.eigen ? " ist-ich" : ""}`);
          zeile.append(el("span", "tn-medaille", String(p.platz)), el("span", "tn-podest-name", p.name));
          if (stand.sieger.has(namensSchluessel(p.name))) zeile.append(m.mitIcon("span", "wc-krone", "krone"));
          podest.append(zeile);
        });
        knopfWertung.append(podest);
        // Wer selbst weiter hinten steht, sieht seinen Platz daneben.
        const ich = personen.find((p) => p.eigen);
        if (ich && ich.platz > 3) knopfWertung.append(el("span", "tn-wertung-ich", `Du ${ich.platz}.`));
        satz = vorne.map((p) => `${p.platz}. ${p.name}`).join(", ") + (ich && ich.platz > 3 ? `, du ${ich.platz}.` : "");
      }
      knopfWertung.append(m.mitIcon("span", "tn-wertung-mehr", "pfeil"));
      const wort = lage(t) === "beendet" ? "Endstand" : "Gesamtwertung";
      knopfWertung.title = wort;
      knopfWertung.setAttribute("aria-label", `${wort}: ${satz}`);
      knopfWertung.addEventListener("click", () => gesamtZeigen());
      return knopfWertung;
    }

    // Die Uhr läuft auf der Seite mit, ohne die Liste neu zu lesen: Wie lange
    // noch, ändert sich jede Minute – wer wo steht, nur, wenn jemand spielt.
    // Und wer spielt, kommt danach über einen neuen Seitenaufruf hierher
    // zurück oder holt die Seite aus dem Hintergrund.
    window.setInterval(() => {
      if (!stand.t) return;
      const jetzt = Date.now();
      // Montag 0:00 auf der Startseite: Die neue Woche steht da.
      if (start && woche && jetzt >= woche.endeMs && document.visibilityState === "visible") { window.location.reload(); return; }
      // Ebenso, sobald das Bonusspiel aufgeht: Schloss und Kachel ändern sich.
      if (lage(stand.t, jetzt) !== stand.lage || bonusZu(stand.t, bonusVon(stand.t)?.spiel, jetzt) !== stand.bonusZu) { zeichne(); return; }
      zeigeStatus(jetzt);
      zeichneWoche(jetzt);
    }, 15000);
    // Zurück auf die Seite: Ohne Strom wird neu gefragt; aus dem
    // Zwischenspeicher des Browsers zurück (bfcache) wird neu zugehört – die
    // alte Verbindung ist dann womöglich weg.
    const auffrischen = () => {
      if (document.visibilityState !== "visible") return;
      postSenden();
      if (!hoerenAus && Date.now() - stand.geladenMs > 20000) laden();
    };
    document.addEventListener("visibilitychange", auffrischen);
    window.addEventListener("pageshow", (ereignis) => {
      if (!ereignis.persisted) return;
      hoerenAus?.();
      hoerenAus = null;
      verbinden();
    });
    // Eine eigene Runde ist draussen (oder abgewiesen): neu zeichnen.
    window.addEventListener("mini-turnier-post", (ereignis) => { if (ereignis.detail?.turnier === id) zeichneBald(); });

    if (stand.t) {
      merke(id);
      alsApp(stand.t);
      zeichne();
      bereitFragen();
      // Aus dem Gedächtnis: Wer spielt, kommt trotzdem gleich – nicht erst,
      // wenn der Server geantwortet hat.
      schauLive();
      schauSpielen();
      erstesMal = false;
    } else {
      warteHinweis();
    }
    verbinden();
    siegerLaden();
  }

  // Ob über und unter dem, was die Rangliste gerade zeigt, noch mehr kommt:
  // Dort wird sie weich (styles.css, .wc-liste.ist-gescrollt / .ist-mehr).
  function listenRaender(liste) {
    const unten = liste.scrollHeight - liste.clientHeight - liste.scrollTop;
    liste.classList.toggle("ist-gescrollt", liste.scrollTop > 1);
    liste.classList.toggle("ist-mehr", unten > 1);
  }

  /*
   * Eine Woche davor, wie sie zu Ende ging: das Turnier, seine Einträge und
   * seine Multiplayer – null, wenn es in der Woche keinen Wochencup gab. Je
   * Seite einmal gelesen: Der Sieger der Vorwoche (siegerLaden) und ihr
   * Endstand im Fenster (gesamtZeigen) brauchen dasselbe.
   */
  const WOCHEN_GELESEN = new Map();
  function wocheLaden(id) {
    if (!WOCHEN_GELESEN.has(id)) {
      const wolke = cloud();
      const gelesen = Promise.all([
        wolke.turnier(id),
        wolke.turnierErgebnisse(id),
        Promise.resolve(wolke.turnierLive?.(id)).catch(() => []),
      ]).then(([t, eintraege, abende]) => (t ? {
        t,
        eintraege: Array.isArray(eintraege) ? eintraege : [],
        abende: Array.isArray(abende) ? abende : [],
      } : null));
      // Nicht zu lesen: beim nächsten Mal noch einmal fragen.
      gelesen.catch(() => WOCHEN_GELESEN.delete(id));
      WOCHEN_GELESEN.set(id, gelesen);
    }
    return WOCHEN_GELESEN.get(id);
  }

  /*
   * Die Wochen vor einer Woche, in denen es einen Wochencup gab – die
   * jüngste zuerst. Gefragt wird rückwärts, Woche für Woche, bis zwei
   * hintereinander fehlen (der Adminbereich legt sie an, eine Lücke ist
   * selten). Eine Woche, die vorbei ist, kommt nicht mehr dazu und geht nicht
   * mehr weg: Das Gerät merkt sich, welche es gab und bis wohin es gefragt
   * hat, und fragt danach nur nach denen, die seither zu Ende gingen.
   *
   *   arcade.wochen   { ids: [die Wochen mit Wochencup], bis: die jüngste
   *                   Woche, bis zu der gefragt ist }
   */
  const WOCHEN_KEY = "arcade.wochen";
  async function vergangeneWochen(woche) {
    let gemerkt = null;
    try { gemerkt = JSON.parse(localStorage.getItem(WOCHEN_KEY) || "null"); } catch { gemerkt = null; }
    const bekannt = (Array.isArray(gemerkt?.ids) ? gemerkt.ids : []).map(wocheAus).filter(Boolean);
    const bis = wocheAus(gemerkt?.bis);
    const wolke = cloud();
    if (!wolke?.turnier) throw new Error("Die Wolke ist nicht bereit.");
    const neu = [];
    let gefragtBis = null;
    let fehlen = 0;
    // Ohne Gemerktes: bis zwei fehlen. Mit: bis dorthin, wo zuletzt gefragt
    // wurde – dazwischen fehlt nichts, was nicht gezählt hätte.
    for (let w = wocheVon(woche.startMs - 12 * STUNDE); bis ? w.startMs > bis.startMs : fehlen < 2; w = wocheVon(w.startMs - 12 * STUNDE)) {
      if (Date.now() < w.endeMs) continue;
      const t = await wolke.turnier(w.id);
      if (t) { neu.push(w); fehlen = 0; } else fehlen += 1;
      gefragtBis ||= w;
    }
    const alle = [...neu, ...bekannt.filter((w) => w.startMs < woche.startMs && !neu.some((n) => n.id === w.id))]
      .sort((a, b) => b.startMs - a.startMs);
    const juengste = gefragtBis && (!bis || gefragtBis.startMs > bis.startMs) ? gefragtBis : bis;
    try {
      if (juengste) localStorage.setItem(WOCHEN_KEY, JSON.stringify({ ids: [...new Set([...alle, ...bekannt].map((w) => w.id))], bis: juengste.id }));
    } catch { /* dann fragt es nächstes Mal wieder */ }
    return alle.map((w) => w.id);
  }

  // Der Kopf des Wochencups, bei der Bühne – hochkant über dem Bild, quer
  // neben ihm: die Woche und «Wochencup», wie lange noch und wie viele
  // Spiele man schon hat, der Sieger der Woche davor, die Wertung und (quer)
  // die Rangliste. Gefüllt wird er in turnierSeite (zeichneWoche).
  function wochenKopf(woche) {
    const block = el("div", "wc-block");
    const zeile = el("div", "wc-zeile");
    const ueber = el("h1", "wc-titel");
    // Die Tage fallen weg, wo es eng wird (styles.css, Handy quer).
    const kw = el("small", "wc-woche", woche.kurz);
    kw.append(el("span", "wc-tage", ` · ${woche.tage}`));
    ueber.append(kw, "Wochencup");
    const uhrteil = el("div", "wc-uhr");
    const noch = el("span", "wc-noch");
    const fortschritt = el("span", "wc-fortschritt");
    uhrteil.append(noch, fortschritt);
    zeile.append(ueber, uhrteil);
    // Ein Knopf: Er öffnet den Endstand der Woche davor (turnierSeite).
    const sieger = el("button", "wc-sieger");
    sieger.type = "button";
    sieger.setAttribute("aria-haspopup", "dialog");
    sieger.hidden = true;
    // Ist es nicht die laufende Woche (eine davor, oder eine geplante), steht
    // an der Stelle des Siegers der Weg zur laufenden – nie ist man in einer
    // Woche gefangen.
    const jetzt = wocheVon();
    const aktuell = el("a", "wc-aktuell");
    aktuell.hidden = woche.id === jetzt.id;
    if (!aktuell.hidden) {
      aktuell.href = heimLink(jetzt.id);
      aktuell.append(el("span", "wc-aktuell-text", `Zur aktuellen Woche · ${jetzt.kurz}`), mini()?.mitIcon?.("span", "wc-aktuell-pfeil", "pfeil") || "");
      aktuell.setAttribute("aria-label", `Zur aktuellen Woche, ${jetzt.kurz}`);
    }
    const wertung = el("div", "wc-wertung");
    const liste = el("ol", "wc-liste");
    liste.hidden = true;
    block.append(zeile, aktuell, sieger, wertung, liste);
    return { block, noch, fortschritt, sieger, aktuell, wertung, liste };
  }

  // Die Startseite fragt: Läuft gerade ein Wochencup? Dann steht er dort
  // (turnierSeite mit start) – sonst die Startseite mit allen Spielen. Was
  // das Gerät vom letzten Mal weiss, gilt sofort; sonst wird kurz gefragt.
  async function wochencupStart(wirt, start) {
    const w = wocheVon();
    let t = gemerkterStand(w.id)?.t || null;
    if (!t) {
      try { t = await (mini()?.mitFrist || ((x) => x))(cloud().turnier(w.id), 5000); } catch { t = null; }
      // Was eben gelesen ist, steht gleich da (gemerkterStand) – die Seite
      // wartet nicht, bis der Strom es noch einmal sagt.
      if (t) merkeStand(w.id, { t });
    }
    if (!t || lage(t) !== "laeuft") return false;
    turnierSeite(wirt, { id: w.id, start });
    return true;
  }

  // ---------------------------------------------------------------------------
  // Ein Multiplayer zum Turnier
  // ---------------------------------------------------------------------------
  /*
   * Hängt am Turnier ein Multiplayer (live.js, turnierLive/<turnier>), soll
   * ihn sehen, wer im Turnier ist – ob er für alle offen ist oder nur mit
   * Link:
   *
   *   auf der Turnierseite   oben der Weg hinein (liveHinweis); kommt er neu
   *                          dazu, geht einmal ein Fenster auf (liveFenster)
   *   in den Spielen         unten ein Band (liveBand), solange keine Runde
   *                          läuft – wer mitten im Spiel ist, wird nicht
   *                          gestört; nach der Runde steht es wieder da
   *
   * Das Fenster kommt je Multiplayer einmal (sessionStorage): Wer «Später»
   * sagt, hat den Hinweis oben noch.
   */
  const GESEHEN_KEY = "mini.turnier.live.gesehen";
  function gesehen() {
    try { return (sessionStorage.getItem(GESEHEN_KEY) || "").split(",").filter(Boolean); } catch { return []; }
  }
  function merkeGesehen(code) {
    try { sessionStorage.setItem(GESEHEN_KEY, [...gesehen().filter((c) => c !== code), code].slice(-20).join(",")); } catch { /* dann eben noch einmal */ }
  }
  const liveLink = (zeiger) => `/live?code=${encodeURIComponent(zeiger.code)}`;

  function liveFenster(zeiger) {
    const m = mini();
    if (!m?.fenster || gesehen().includes(zeiger.code) || document.querySelector("dialog[open]")) return;
    merkeGesehen(zeiger.code);
    const inhalt = el("div", "tn-live-fenster");
    const marke = el("p", "tn-live-marke");
    marke.append(el("span", "tn-live-punkt"), el("span", "", "Jetzt live"));
    inhalt.append(marke, el("p", "tn-live-fenster-text", "Alle spielen zur selben Zeit dasselbe Spiel. Komm dazu!"));
    const knoepfe = el("div", "tn-live-fenster-knoepfe");
    const los = el("a", "mini-knopf mini-knopf-voll tn-live-fenster-los", "Mitspielen");
    los.href = liveLink(zeiger);
    knoepfe.append(los);
    inhalt.append(knoepfe);
    const dlg = m.fenster(zeiger.name, inhalt, { ueber: "Multiplayer im Turnier", klasse: "tn-live-dialog" });
    const spaeter = el("button", "mini-knopf mini-knopf-still", "Später");
    spaeter.type = "button";
    spaeter.addEventListener("click", () => dlg?.close?.());
    knoepfe.append(spaeter);
  }

  // In einem Spiel des Turniers: das Band unten. Gefragt wird wie auf der
  // Turnierseite – beim Laden und alle 20 Sekunden, solange die Seite zu
  // sehen ist.
  function liveBand() {
    let band = null;
    let bisher = "";
    async function schau() {
      let zeiger = null;
      try { zeiger = await cloud()?.liveZeiger?.(hier.id); } catch { zeiger = null; }
      const jetzt = zeiger ? JSON.stringify(zeiger) : "";
      if (jetzt === bisher) return;
      bisher = jetzt;
      band?.remove();
      band = null;
      if (!zeiger) return;
      band = liveHinweis(zeiger);
      band.classList.add("tn-live-band");
      document.body.append(band);
    }
    schau();
    window.setInterval(() => { if (document.visibilityState === "visible") schau(); }, 20000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") schau(); });
  }

  // Ein Multiplayer zu diesem Turnier läuft gerade (live.js): der Weg hinein.
  function liveHinweis(zeiger) {
    const box = el("a", "tn-live");
    box.href = liveLink(zeiger);
    const text = el("span", "tn-live-text");
    const marke = el("strong", "tn-live-marke");
    marke.append(el("span", "tn-live-punkt"), el("span", "", "Multiplayer läuft"));
    text.append(marke, el("span", "tn-live-name", zeiger.name));
    // Wo der Platz knapp ist, bleiben nur der Punkt und «Mitspielen».
    box.append(el("span", "tn-live-punkt"), text, el("span", "tn-live-los", "Mitspielen"));
    box.title = `Multiplayer läuft: ${zeiger.name}`;
    return box;
  }

  // Die Multiplayer, die zum Turnier gehören: je ihr Endstand und wie sie
  // zählen. Bei einer verdeckten Rangliste nur, dass es sie gab.
  function liveAbende(abende, verdeckt) {
    const block = el("section", "tn-abende");
    block.append(el("h3", "", "Multiplayer"));
    abende.forEach((a) => {
      const karte = el("article", "tn-live-karte");
      const kopf = el("header", "tn-live-kopf");
      kopf.append(el("strong", "", a.name), el("span", "mini-karte-zahl", !a.gewicht ? "zählt nicht" : a.gewicht === 1 ? "zählt wie ein Spiel" : `zählt ×${a.gewicht}`));
      karte.append(kopf);
      if (verdeckt) {
        karte.append(el("p", "tn-verdeckt", "Die Rangliste bleibt bis zum Schluss verdeckt."));
      } else {
        const ol = el("ol", "tn-live-liste");
        const kennung = mini()?.kennungFallsDa?.() || "";
        a.endstand.slice(0, 5).forEach((e) => {
          const li = el("li", kennung && e.spieler === kennung ? "ist-ich" : "");
          li.append(el("span", "mini-rangzahl", String(e.platz)), el("span", "tn-live-name", e.name), el("span", "tn-live-wert", String(e.punkte)));
          ol.append(li);
        });
        karte.append(ol);
        if (a.endstand.length > 5) karte.append(el("p", "tn-fertig", `und ${a.endstand.length - 5} weitere`));
      }
      block.append(karte);
    });
    return block;
  }

  // Wer gerade spielt, in einem Satz mit grünem Punkt: oben auf der
  // Turnierseite (breit neben der Gesamtwertung) und im Fenster einer
  // verdeckten Wertung.
  function spielenHinweis(spielen, t = null) {
    const box = el("p", "tn-spielen");
    const namen = [...new Set(spielen.map((s) => s.name))];
    const text = el("span", "tn-spielen-text");
    const zeile = namenZumZuschauen(spielen, t);
    zeile.classList.add("tn-spielen-namen");
    text.append(el("strong", "tn-spielen-marke", namen.length === 1 ? "Spielt gerade" : "Spielen gerade"), zeile);
    box.append(el("span", "ar-live-punkt"), text);
    box.title = spielen.map((s) => `${s.name}: ${titel(s.game)}`).join(" · ");
    return box;
  }

  // Wer gerade spielt, als Namen zum Antippen: Jeder führt in den
  // Beobachtungsmodus (mitschauLink) – wo das Turnier Zuschauen erlaubt.
  // «Joshua», «Joshua und Mia», «Joshua, Mia und 2 weitere».
  function namenZumZuschauen(spielen, t = null) {
    const zeile = el("span", "tn-zuschau-namen");
    const je = [];
    spielen.forEach((s) => { if (!je.some((x) => namensSchluessel(x.name) === namensSchluessel(s.name))) je.push(s); });
    const zeigen = je.length > 3 ? je.slice(0, 2) : je;
    zeigen.forEach((s, i) => {
      if (i > 0) zeile.append(i === zeigen.length - 1 && je.length <= 3 ? " und " : ", ");
      if (t && s.spieler && mitschauenErlaubt(t)) {
        const link = el("a", "tn-zuschauen", s.name);
        link.href = mitschauLink(t, s.spieler, s.name, s.game);
        link.title = `${s.name} zuschauen`;
        zeile.append(link);
      } else {
        zeile.append(s.name);
      }
    });
    if (je.length > 3) zeile.append(` und ${je.length - 2} weitere`);
    return zeile;
  }

  // Ein Kreis mit zwei Buchstaben, je Name in einer eigenen Farbe – dieselbe
  // auf jedem Gerät, weil sie aus dem Namen kommt.
  function avatar(name, klasse = "") {
    const kreis = el("span", `tn-avatar ${klasse}`.trim(), mini()?.kuerzel?.(name) || String(name).slice(0, 2));
    let summe = 0;
    for (const zeichen of namensSchluessel(name)) summe = (summe * 31 + zeichen.codePointAt(0)) % 360;
    kreis.style.setProperty("--tn-farbton", String(summe));
    kreis.setAttribute("aria-hidden", "true");
    return kreis;
  }

  // Der kleine Play-Knopf im Fenster der Gesamtwertung: rund und weiss, das
  // Dreieck in der Farbe des Spiels – wie das grosse Play auf der Bühne,
  // und anders als der graue ▶ der Ranglisten, der nur einen Lauf zeigt.
  function playKnopf(spiel, link) {
    const knopf = mini()?.mitIcon?.("a", "tn-play", "play") || el("a", "tn-play", "▶");
    knopf.href = link;
    knopf.title = `${titel(spiel)} spielen`;
    knopf.setAttribute("aria-label", knopf.title);
    const f = mini()?.farbe?.(spiel);
    if (f) knopf.style.setProperty("--tn-play-farbe", f.dunkel);
    return knopf;
  }

  /*
   * Die Gesamtwertung im Fenster, ihr erster Reiter: vorne steht nur, was
   * zuerst zählt – das Podest, die ersten drei gross, Platz 1 in der Mitte
   * und am höchsten, mit Krone, und darunter alle weiteren Ränge. Je Person
   * nur Name und Schnitt. Ein Tipp auf einen Rang klappt auf, woraus sich
   * sein Schnitt zusammensetzt: der Platz in jedem Spiel, die Rechnung, und
   * wie gezählt wird. Die Ranglisten der Spiele hat der zweite Reiter
   * (spieleAnsicht).
   *
   * Bis Oktober 2026 stand hier eine Tabelle mit allen Plätzen in Worten
   * («Tunnelflug 1. · Drift-Rennen 3. · …»); das war zu viel auf einmal.
   *
   * Wer gerade spielt (amSpielen), trägt einen grünen Punkt an seinem Kreis.
   *
   * In den Einzelheiten führt ein Tipp auf ein Spiel zu seiner Rangliste
   * (zuSpiel: der zweite Reiter, bei diesem Spiel), und der kleine Play-Knopf
   * daneben gleich ins Spiel (spielWeg).
   *
   *   offen     der Name (klein), dessen Einzelheiten aufgeklappt sind
   *   waehle    was ein Tipp auf einen Rang tut
   *   zuSpiel   was ein Tipp auf ein Spiel in den Einzelheiten tut – ohne:
   *             nichts, das Spiel ist dann nur Text
   *   spielWeg  wohin Play bei einem Spiel führt – leer: kein Play
   */
  function gesamtAnsicht(t, personen, verdeckt, abende = [], spielen = [], { offen = "", waehle = () => {}, kennungVon = () => "", zuSpiel = null, spielWeg = () => "" } = {}) {
    if (verdeckt) {
      return el("p", "mini-hinweis tn-verdeckt", personen.length
        ? `Die Gesamtwertung bleibt bis zum Schluss verdeckt. Bisher ${personen.length === 1 ? "ist 1 Spieler" : `sind ${personen.length} Spieler`} dabei.`
        : "Die Gesamtwertung bleibt bis zum Schluss verdeckt. Noch hat niemand gespielt.");
    }
    if (!personen.length) return el("p", "mini-hinweis", "Noch hat niemand gespielt. Der erste Name hier könnte deiner sein.");

    const spiele = t.nurLive ? [] : t.spiele.filter((spiel) => mini()?.SPIELE?.some((s) => s.id === spiel) ?? true);
    const summe = t.wertung === "punkte";
    const prozent = t.wertung === "prozent" || summe;
    const amZug = new Map();
    spielen.forEach((s) => {
      const k = namensSchluessel(s.name);
      amZug.set(k, [...(amZug.get(k) || []), s]);
    });
    const wertWort = summe ? "Punkte" : prozent ? "Ø von 100" : "Ø Platz";

    // Ein Rang lässt sich antippen: Er klappt seine Einzelheiten auf (und
    // wieder zu).
    function antippbar(knoten, person) {
      const k = namensSchluessel(person.name);
      knoten.dataset.wer = k;
      knoten.setAttribute("role", "button");
      knoten.tabIndex = 0;
      knoten.setAttribute("aria-expanded", k === offen ? "true" : "false");
      knoten.addEventListener("click", () => waehle(k === offen ? "" : k));
      knoten.addEventListener("keydown", (ereignis) => {
        if (ereignis.key !== "Enter" && ereignis.key !== " ") return;
        ereignis.preventDefault();
        waehle(k === offen ? "" : k);
      });
    }
    function kreis(person, klasse = "") {
      const k = avatar(person.name, klasse);
      const was = amZug.get(namensSchluessel(person.name));
      if (was) {
        k.classList.add("ist-am-spielen");
        k.title = `${person.name} spielt gerade ${was.map((s) => titel(s.game)).join(", ")}`;
      }
      return k;
    }

    // Die Einzelheiten eines Rangs: je Spiel sein Platz, die Rechnung, und
    // wie gezählt wird.
    function einzelheiten(person) {
      const box = el("div", "tn-detail");
      const kopf = el("p", "tn-detail-kopf");
      const teileGesamt = spiele.length + abende.length;
      kopf.append(el("strong", "", person.name), el("span", "", `${person.gespielt} von ${zahlWort(teileGesamt, abende.length && !spiele.length ? "Multiplayer" : "Spiel", abende.length && !spiele.length ? "Multiplayern" : "Spielen")} gespielt`));
      box.append(kopf);
      const was = amZug.get(namensSchluessel(person.name));
      if (was) {
        const live = el("p", "tn-detail-live");
        live.append(el("span", "ar-live-punkt"), el("span", "", `Spielt gerade ${was.map((s) => titel(s.game)).join(", ")}`));
        box.append(live);
      }
      // Zuschauen – live, und danach jede weitere Runde (geist.js,
      // mitschauer). Spielt er gerade nicht, wartet die Seite auf ihn.
      const kennung = was?.[0]?.spieler || kennungVon(person.name);
      if (!person.eigen && kennung && mitschauenErlaubt(t)) {
        const link = el("a", "tn-detail-zuschauen", was ? "Live zuschauen" : "Zuschauen");
        link.href = mitschauLink(t, kennung, person.name, was?.[0]?.game || "");
        box.append(link);
      }
      const liste = el("ul", "tn-detail-liste");
      const teile = [];
      const bonus = bonusVon(t)?.spiel || "";
      let gewicht = 0;
      // Play je Spiel – und wo eines fehlt (gesperrt, ein Multiplayer), eine
      // Lücke an seiner Stelle, damit die Werte untereinander stehen.
      const wege = new Map(spiele.map((spiel) => [spiel, spielWeg(spiel) || ""]));
      const mitPlay = [...wege.values()].some(Boolean);
      const zeile = (bild, wort, je, mal = 1, spiel = "") => {
        const wert = !je ? (summe ? "0 · nicht gespielt" : "nicht gespielt") : prozent ? String(Math.round(je.prozent)) : `${je.platz}.`;
        const medaille = je && !prozent && je.platz <= 3 ? ` ist-platz-${je.platz}` : "";
        const li = el("li", `tn-detail-zeile${je ? "" : " ist-leer"}`);
        const inhaltZeile = [bild, el("span", "tn-detail-spiel", wort), ...(spiel && spiel === bonus ? [el("span", "tn-bonus", "Bonus")] : []), el("span", `tn-detail-platz${medaille}`, wert)];
        if (spiel && zuSpiel) {
          // Ein Tipp aufs Spiel: seine ganze Rangliste. Der Pfeil hinter dem
          // Namen sagt, dass es dorthin weitergeht.
          const zu = el("button", "tn-detail-zu");
          zu.type = "button";
          zu.title = `Rangliste von ${wort}`;
          zu.setAttribute("aria-label", `${wort}: ${wert} – Rangliste zeigen`);
          inhaltZeile.splice(-1, 0, mini()?.mitIcon?.("span", "tn-detail-pfeil", "pfeil") || el("span", "tn-detail-pfeil", "›"));
          zu.append(...inhaltZeile);
          zu.addEventListener("click", () => zuSpiel(spiel));
          li.append(zu);
        } else {
          li.append(...inhaltZeile);
        }
        const weg = wege.get(spiel) || "";
        if (weg) li.append(playKnopf(spiel, weg));
        else if (mitPlay) li.append(el("span", "tn-play-leer"));
        liste.append(li);
        // Bei Wochenpunkten zählt auch das ausgelassene Spiel mit – als 0.
        if (!je && summe) { teile.push("0"); return; }
        if (!je) return;
        const zahl = prozent ? Math.round(je.prozent) : je.platz;
        teile.push(mal > 1 ? `${zahl} × ${mal}` : String(zahl));
        gewicht += mal;
      };
      spiele.forEach((spiel) => {
        const bild = el("img", "tn-detail-bild");
        bild.alt = "";
        bild.loading = "lazy";
        bild.decoding = "async";
        bild.src = mini()?.bildPfad?.(spiel, "klein") || "";
        bild.addEventListener("error", () => bild.classList.add("ist-leer"), { once: true });
        zeile(bild, titel(spiel), person.je[spiel], 1, spiel);
      });
      abende.forEach((a) => {
        zeile(el("span", "tn-detail-mp", "MP"), `«${a.name}»${a.gewicht > 1 ? ` · zählt ×${a.gewicht}` : ""}`, person.abende?.[a.id], a.gewicht);
      });
      box.append(liste);
      if (summe && teile.length > 1) {
        box.append(el("p", "tn-detail-rechnung", `${person.wertText} Punkte: ${teile.join(" + ")}`));
      } else if (teile.length > 1) {
        box.append(el("p", "tn-detail-rechnung", `${wertWort} ${person.wertText}: (${teile.join(" + ")}) ÷ ${gewicht}`));
      }
      box.append(el("p", "tn-wie", summe
        ? "In jedem Spiel bekommt der Beste 100 Punkte, die anderen ihren Anteil daran. Alle Spiele zählen zusammen – wer eines auslässt, hat dort 0."
        : prozent
        ? "In jedem Spiel bekommt der Beste 100, die anderen ihren Anteil daran. Es zählt der Schnitt über die Spiele, die jemand gespielt hat – der höchste gewinnt."
        : "Es zählt der Platz im Schnitt über die Spiele, die jemand gespielt hat – der kleinste gewinnt. Wer weniger gespielt hat, hat keinen Nachteil; bei Gleichstand liegt vorne, wer mehr gespielt hat."));
      return box;
    }

    const ansicht = el("div", "tn-gesamt");

    // --- Oben: das Podest und alle weiteren Ränge -----------------------------------
    // Die ersten drei der Liste (bei Gleichstand teilen sie den Platz und die
    // Farbe). In der Mitte der Erste, links der Zweite, rechts der Dritte.
    const raenge = el("section", "tn-raenge");
    raenge.setAttribute("aria-label", "Rangliste");
    const podest = el("ol", "tn-sieger");
    const oben = personen.slice(0, 3);
    oben.forEach((person, i) => {
      const stufe = Math.min(person.platz, 3);
      const k = namensSchluessel(person.name);
      const li = el("li", `tn-person tn-stufe ist-platz-${stufe} ist-stelle-${i + 1}${person.eigen ? " ist-ich" : ""}${k === offen ? " ist-gewaehlt" : ""}`);
      antippbar(li, person);
      const wer = el("div", "tn-stufe-wer");
      if (stufe === 1) wer.append(mini()?.mitIcon?.("span", "tn-krone", "krone") || el("span", "tn-krone"));
      wer.append(kreis(person, "tn-avatar-gross"));
      const name = el("strong", "tn-person-name", person.name);
      name.title = person.name;
      wer.append(name);
      const wert = el("span", "tn-person-wert");
      wert.append(el("strong", "", person.wertText), el("small", "", wertWort));
      if (person.eigen) wert.append(el("span", "tn-du", "Du"));
      wer.append(wert);
      const sockel = el("div", "tn-sockel");
      sockel.append(el("span", "tn-sockel-platz", String(person.platz)));
      li.append(wer, sockel);
      podest.append(li);
    });
    raenge.append(podest);
    const obenOffen = oben.find((p) => namensSchluessel(p.name) === offen);
    if (obenOffen) raenge.append(einzelheiten(obenOffen));

    const rest = personen.slice(3);
    if (rest.length) {
      const liste = el("ol", "tn-rest");
      rest.forEach((person) => {
        const k = namensSchluessel(person.name);
        const li = el("li", `tn-person tn-reihe${person.eigen ? " ist-ich" : ""}${k === offen ? " ist-gewaehlt" : ""}`);
        const zeile = el("div", "tn-reihe-zeile");
        antippbar(zeile, person);
        zeile.append(el("span", "tn-reihe-platz", String(person.platz)), kreis(person));
        const name = el("strong", "tn-person-name", person.name);
        name.title = person.name;
        const wer = el("span", "tn-reihe-wer");
        wer.append(name);
        if (person.eigen) wer.append(el("span", "tn-du", "Du"));
        const wert = el("span", "tn-person-wert");
        wert.append(el("strong", "", person.wertText), el("small", "", wertWort));
        zeile.append(wer, wert, mini()?.mitIcon?.("span", "tn-reihe-mehr", "pfeil") || el("span", "tn-reihe-mehr"));
        li.append(zeile);
        if (k === offen) li.append(einzelheiten(person));
        liste.append(li);
      });
      raenge.append(liste);
    }
    ansicht.append(raenge);

    return ansicht;
  }

  /*
   * Der zweite Reiter im Fenster der Gesamtwertung: jedes Spiel mit seiner
   * ganzen Rangliste – wer dort vorne liegt, mit wie viel, wer es gerade
   * spielt, und (wo das Turnier es zulässt) der ▶ zum Anschauen des besten
   * Laufs.
   *
   * Oben in jeder Karte der kleine Play-Knopf: gleich ins Spiel. Der Titel
   * selbst führt nirgends hin – man ist ja schon bei seiner Rangliste.
   *
   *   ansehen   je Spiel, wer sich anschauen lässt (mini-games.js,
   *             ansehenFuer) – über das Neuzeichnen hinweg gemerkt, damit
   *             nicht bei jedem Blick neu gefragt wird
   *   spielWeg  wohin Play bei einem Spiel führt – leer: kein Play
   */
  function spieleAnsicht(t, listen, spielen = [], { ansehen = null, spielWeg = () => "" } = {}) {
    const spiele = t.nurLive ? [] : t.spiele.filter((spiel) => mini()?.SPIELE?.some((s) => s.id === spiel) ?? true);
    const teil = el("div", "tn-spiele");
    const bonus = bonusVon(t)?.spiel || "";
    spiele.forEach((spiel) => {
      const karte = el("article", "tn-spiel");
      karte.dataset.spiel = spiel;
      // Die Balken der Liste in der Farbe des Spiels, wie in seiner
      // eigenen Rangliste.
      const f = mini()?.farbe?.(spiel);
      if (f) {
        karte.style.setProperty("--mini-farbe", f.hell);
        karte.style.setProperty("--mini-farbe-dunkel", f.dunkel);
      }
      const kopf = el("header", "tn-spiel-kopf");
      const bild = el("img", "tn-spiel-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.src = mini()?.bildPfad?.(spiel, "klein") || "";
      bild.addEventListener("error", () => bild.classList.add("ist-leer"), { once: true });
      const liste = listen.get(spiel) || [];
      const hier = spielen.filter((s) => s.game === spiel);
      const namen = hier.map((s) => s.name);
      const texte = el("span", "tn-spiel-texte");
      const name = el("strong", "tn-spiel-titel", titel(spiel));
      if (spiel === bonus) name.append(el("span", "tn-bonus", "Bonus"));
      texte.append(name);
      if (namen.length) {
        const live = el("span", "tn-spiel-live");
        const satz = el("span", "");
        satz.append(namenZumZuschauen(hier, t), ` ${new Set(namen.map(namensSchluessel)).size === 1 ? "spielt" : "spielen"} gerade`);
        live.append(el("span", "ar-live-punkt"), satz);
        texte.append(live);
      } else {
        texte.append(el("span", "tn-spiel-zahl", liste.length ? zahlWort(liste.length, "Spieler", "Spieler") : "Noch niemand"));
      }
      kopf.append(bild, texte);
      const weg = spielWeg(spiel);
      if (weg) kopf.append(playKnopf(spiel, weg));
      const fuer = ansehen && !t.ohneReplay ? ansehen(spiel, () => listen.get(spiel) || []) : null;
      const spielt = new Set(namen.map(namensSchluessel));
      karte.append(kopf, mini()?.bestenliste?.(liste, spiel, { ansehen: fuer, spielt }) || el("p", "mini-hinweis", "Die Rangliste ist gerade nicht zu haben."));
      fuer?.frage?.();
      teil.append(karte);
    });
    return teil;
  }

  /*
   * Der vierte Reiter: die letzten Rekorde des Turniers, der neuste zuerst –
   * wer in welchem Spiel allein auf Platz 1 gesprungen ist, mit wie viel und
   * wann (firestore.rules, istRekord). Die Krone trägt, wessen Rekord heute
   * noch steht; ein überbotener steht leiser da. Der Name ist der von heute
   * (aus den Einträgen): Wer sich umbenannt hat, steht unter dem neuen. Ein
   * Rekord, dessen Eintrag der Admin gelöscht hat, fällt weg.
   *
   * Ein Tipp auf eine Zeile öffnet den Reiter «Spiele» bei diesem Spiel.
   *
   *   r        was gelesen ist: { liste, fehler } (gesamtZeigen, rekordeFuer)
   *   zuSpiel  was ein Tipp auf ein Spiel tut
   */
  const REKORDE_ANZAHL = 5;
  const REKORDE_NACH_MS = 4000;
  function vorWann(ms, jetzt = Date.now()) {
    const her = Math.max(0, jetzt - ms);
    if (her < MINUTE) return "eben";
    // Mit geschützten Leerzeichen: Wird es eng, bricht die Zeile vor «vor»
    // um, nicht mitten darin.
    if (her < STUNDE) return `vor\u00a0${Math.floor(her / MINUTE)}\u00a0Min.`;
    if (her < 12 * STUNDE) return `vor\u00a0${Math.floor(her / STUNDE)}\u00a0Std.`;
    return datum(ms);
  }
  function rekordeAnsicht(t, r, eintraege = [], { zuSpiel = null } = {}) {
    const teil = el("div", "tn-rekorde");
    if (!r?.liste) {
      teil.append(el("p", "mini-hinweis", r?.fehler
        ? "Die Rekorde sind gerade nicht zu lesen. Versuch es gleich noch einmal."
        : "Die Rekorde werden geladen …"));
      return teil;
    }
    const nach = new Map(eintraege.map((e) => [`${e.game}_${e.spieler}`, e]));
    const liste = r.liste.filter((x) => nach.has(`${x.game}_${x.spieler}`) && t.spiele.includes(x.game));
    if (!liste.length) {
      const leer = el("div", "tn-rekorde-leer");
      leer.append(mini()?.mitIcon?.("span", "tn-rekorde-leer-krone", "krone") || el("span"),
        el("strong", "", "Noch kein Rekord."),
        el("span", "", "Wer in einem Spiel allein auf Platz 1 springt, steht hier."));
      teil.append(leer);
      return teil;
    }
    const jetzt = Date.now();
    const kennung = mini()?.kennungFallsDa?.() || "";
    const vorne = new Map();
    const ol = el("ol", "tn-rekord-liste");
    liste.forEach((x) => {
      if (!vorne.has(x.game)) vorne.set(x.game, rangliste(eintraege, x.game)[0] || null);
      const oben = vorne.get(x.game);
      const steht = Boolean(oben) && oben.spieler === x.spieler && Number(oben.punkte) === x.punkte;
      const name = nach.get(`${x.game}_${x.spieler}`)?.name || x.name;
      const ich = Boolean(kennung) && x.spieler === kennung;
      const zeile = el("li", `tn-rekord-zeile${steht ? " ist-stehend" : " ist-ueberboten"}${ich ? " ist-ich" : ""}`);
      const f = mini()?.farbe?.(x.game);
      if (f) zeile.style.setProperty("--mini-farbe", f.hell);
      const knopf = el(zuSpiel ? "button" : "div", "tn-rekord-knopf");
      if (zuSpiel) {
        knopf.type = "button";
        knopf.addEventListener("click", () => zuSpiel(x.game));
      }
      const bildWirt = el("span", "tn-rekord-bild");
      const bild = el("img", "tn-spiel-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.src = mini()?.bildPfad?.(x.game, "klein") || "";
      bild.addEventListener("error", () => bild.classList.add("ist-leer"), { once: true });
      bildWirt.append(bild);
      if (steht) bildWirt.append(mini()?.mitIcon?.("span", "tn-rekord-krone", "krone") || el("span"));
      const texte = el("span", "tn-rekord-texte");
      const wer = el("strong", "tn-rekord-name", name);
      if (ich) wer.append(el("small", "gk-du", "Du"));
      const wann = vorWann(x.zeitMs, jetzt);
      texte.append(wer, el("span", "tn-rekord-unter", `${titel(x.game)} · ${wann}${steht ? "" : " · überboten"}`));
      const wert = el("span", "tn-rekord-wert", String(x.punkte));
      wert.append(el("small", "", einheit(x.game)));
      knopf.append(bildWirt, texte, wert);
      knopf.setAttribute("aria-label", `${name}: Rekord in ${titel(x.game)} mit ${x.punkte} ${einheit(x.game)}, ${wann}${steht ? ", steht noch" : ", überboten"}`);
      zeile.append(knopf);
      ol.append(zeile);
    });
    teil.append(ol);
    return teil;
  }

  /*
   * Der dritte Reiter: zwei Spieler nebeneinander. Oben je der Name (zum
   * Wählen), die Wertung und in der Mitte, in wie vielen Spielen jeder vor
   * dem anderen liegt; darunter je Spiel, was beide davon haben – gross die
   * Wertung (beim Wochencup die Punkte von 0 bis 100), klein darunter die
   * Punkte im Spiel selbst, etwa 5540 beim Hügelflieger. Der Balken zeigt
   * den Anteil am Besten des Spiels, und wer vorne liegt, steht in Gold.
   *
   * Wählt man auf einer Seite, wer schon auf der anderen steht, tauschen
   * die beiden die Seite.
   *
   *   wahl    die zwei Namen (klein), wie zuletzt gewählt
   *   waehle  was eine neue Wahl tut: (paar, stelle)
   */
  function vergleichAnsicht(t, personen, abende = [], { wahl = ["", ""], waehle = () => {} } = {}) {
    const spiele = t.nurLive ? [] : t.spiele.filter((spiel) => mini()?.SPIELE?.some((s) => s.id === spiel) ?? true);
    const summe = t.wertung === "punkte";
    const prozent = t.wertung === "prozent" || summe;
    const wertWort = summe ? "Punkte" : prozent ? "Ø von 100" : "Ø Platz";
    const paar = vergleichPaar(personen, wahl);
    const bonus = bonusVon(t)?.spiel || "";
    const ansicht = el("div", "tn-vergleich");

    // Je Spiel: wer vorne liegt – nach den Punkten im Spiel. Wer es nicht
    // gespielt hat, liegt hinten; haben es beide nicht, keiner.
    const vorne = [0, 0];
    const liste = el("ol", "tn-vgl-liste");
    const zeile = (kopfTeile, je, einheitWort) => {
      const [a, b] = je.map((x) => (x ? Number(x.punkte) || 0 : null));
      const vor = a === null && b === null ? -1 : b === null || (a !== null && a > b) ? 0 : a === null || b > a ? 1 : -1;
      if (vor >= 0) vorne[vor] += 1;
      const li = el("li", "tn-vgl-zeile");
      const kopf = el("div", "tn-vgl-spiel");
      kopf.append(...kopfTeile);
      const seiten = el("div", "tn-vgl-seiten");
      je.forEach((x, stelle) => {
        const wert = el("div", `tn-vgl-wert ist-seite-${stelle + 1}${x ? "" : " ist-leer"}${vor === stelle ? " ist-vorne" : ""}`);
        const zahl = !x ? (summe ? "0" : "–") : prozent ? String(Math.round(x.prozent)) : `${x.platz}.`;
        const roh = x ? `${Number(x.punkte) || 0} ${einheitWort}` : "nicht gespielt";
        wert.style.setProperty("--tn-vgl-anteil", `${x ? Math.round(Math.max(4, Math.min(100, x.prozent))) : 0}%`);
        wert.append(el("strong", "tn-vgl-zahl", zahl), el("span", "tn-vgl-balken"), el("small", "tn-vgl-roh", roh));
        seiten.append(wert);
      });
      li.append(kopf, seiten);
      liste.append(li);
      return li;
    };
    spiele.forEach((spiel) => {
      const bild = el("img", "tn-vgl-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.src = mini()?.bildPfad?.(spiel, "klein") || "";
      bild.addEventListener("error", () => bild.classList.add("ist-leer"), { once: true });
      const teile = [bild, el("span", "tn-vgl-name", titel(spiel))];
      if (spiel === bonus) teile.push(el("span", "tn-bonus", "Bonus"));
      zeile(teile, paar.map((p) => p.je[spiel]), mini()?.einheit?.(spiel) || "Punkte").dataset.spiel = spiel;
    });
    abende.forEach((a) => {
      zeile([el("span", "tn-detail-mp", "MP"), el("span", "tn-vgl-name", `«${a.name}»${a.gewicht > 1 ? ` · zählt ×${a.gewicht}` : ""}`)],
        paar.map((p) => p.abende?.[a.id]), "Punkte");
    });

    // Oben: die beiden, zum Wählen, mit ihrer Wertung – und dazwischen, in
    // wie vielen Spielen jeder vorne liegt.
    const kopf = el("section", "tn-vgl-kopf");
    kopf.setAttribute("aria-label", "Wer verglichen wird");
    const seite = (p, stelle) => {
      const box = el("div", `tn-vgl-person ist-seite-${stelle + 1}${p.platz < paar[1 - stelle].platz ? " ist-vorne" : ""}`);
      const auswahl = el("select", "tn-vgl-auswahl");
      auswahl.dataset.stelle = String(stelle);
      auswahl.setAttribute("aria-label", stelle ? "Zweiter Spieler" : "Erster Spieler");
      personen.forEach((person) => {
        const option = el("option", "", `${person.platz}. ${person.name}${person.eigen ? " (du)" : ""}`);
        option.value = namensSchluessel(person.name);
        option.selected = person === p;
        auswahl.append(option);
      });
      auswahl.addEventListener("change", () => {
        const neu = paar.map((x) => namensSchluessel(x.name));
        if (auswahl.value === neu[1 - stelle]) neu[1 - stelle] = neu[stelle];
        neu[stelle] = auswahl.value;
        waehle(neu, stelle);
      });
      const wert = el("span", "tn-person-wert");
      wert.append(el("strong", "", p.wertText), el("small", "", wertWort));
      box.append(avatar(p.name, "tn-vgl-kreis"), auswahl, wert);
      return box;
    };
    const mitte = el("div", "tn-vgl-mitte");
    mitte.append(el("strong", "", `${vorne[0]} : ${vorne[1]}`), el("small", "", spiele.length ? "Spiele vorne" : "Multiplayer vorne"));
    kopf.append(seite(paar[0], 0), mitte, seite(paar[1], 1));
    ansicht.append(kopf);

    const [a, b] = paar;
    const vorn = a.platz <= b.platz ? a : b;
    const hinten = vorn === a ? b : a;
    let satz = "";
    if (a.platz === b.platz) satz = `${a.name} und ${b.name} liegen gleichauf.`;
    else if (summe) {
      const abstand = vorn.wert - hinten.wert;
      satz = `${vorn.name} liegt ${abstand} ${abstand === 1 ? "Punkt" : "Punkte"} vor ${hinten.name}.`;
    } else satz = `${vorn.name} liegt vor ${hinten.name}.`;
    ansicht.append(el("p", "tn-vgl-abstand", satz));
    ansicht.append(liste);
    return ansicht;
  }

  // Wer verglichen wird: die Wahl, soweit es sie in dieser Wertung gibt.
  // Sonst man selbst gegen den, der direkt vor einem liegt (als Erster:
  // gegen den Zweiten) – ohne eigenen Namen der Erste gegen den Zweiten.
  function vergleichPaar(personen, wahl) {
    const nach = new Map(personen.map((p) => [namensSchluessel(p.name), p]));
    const ich = personen.findIndex((p) => p.eigen);
    const vorschlag = ich < 0 ? [personen[0], personen[1]] : [personen[ich], personen[ich === 0 ? 1 : ich - 1]];
    const paar = [nach.get(wahl[0]) || null, nach.get(wahl[1]) || null];
    if (paar[0] && paar[0] === paar[1]) paar[1] = null;
    [0, 1].forEach((stelle) => {
      if (paar[stelle]) return;
      const andere = paar[1 - stelle];
      paar[stelle] = [vorschlag[stelle], vorschlag[1 - stelle], ...personen].find((p) => p && p !== andere) || null;
    });
    return paar;
  }

  // ---------------------------------------------------------------------------
  // Auf der Startseite
  // ---------------------------------------------------------------------------
  // Ein Hinweis je öffentliches Turnier, das läuft, bald beginnt oder eben zu
  // Ende ging – ganz oben, über den Spielen: Ein Turnier, das man erst unter
  // elf Karten findet, findet niemand. Turniere "nur mit Link" stehen hier
  // nur für das Gerät, das sie schon einmal geöffnet hat (gemerkteTurniere) –
  // nach allen anderen liesse sich gar nicht fragen, die Regeln lassen es
  // nicht zu. Die eigenen stehen vorne, und sie stehen alle da.
  //
  // mini-games.js stellt dafür einen Platz bereit ([data-turnier-hinweis]).
  // Wer von beiden zuerst da ist, ist gleich: Die Startseite ruft hinweis()
  // auf, wenn es diese Datei schon gibt, und diese Datei füllt jeden Platz,
  // den sie beim Laden vorfindet.
  // Die öffentlichen Turniere – einmal gefragt für die Hinweise und für die
  // Live-Leiste der Startseite (mini-games.js, spielendeHoeren), frisch
  // wieder nach fünf Minuten.
  let oeffentlich = null;
  function oeffentlicheHolen() {
    if (!oeffentlich || Date.now() - oeffentlich.ms > 5 * 60 * 1000) {
      oeffentlich = { ms: Date.now(), liste: Promise.resolve(cloud()?.oeffentlicheTurniere?.() || []) };
      oeffentlich.liste.catch(() => { oeffentlich = null; });
    }
    return oeffentlich.liste;
  }
  // Davon die, die gerade laufen – nur wirklich öffentliche.
  const oeffentlichLaufend = () => oeffentlicheHolen().then((liste) => (liste || []).filter((t) => t?.sichtbar === "alle" && lage(t) === "laeuft"));

  // mitWoche: vorne der Wochencup, der gerade läuft (die Startseite mit allen
  // Spielen) – sonst stehen Wochen hier nie: Sie haben ihren eigenen Platz.
  async function hinweis(platz, { mitWoche = false } = {}) {
    if (!platz || platz.dataset.turnierGefuellt) return;
    platz.dataset.turnierGefuellt = "ja";
    const wolke = cloud();
    let liste = [];
    let eigene = [];
    try {
      [liste, eigene] = await Promise.all([
        oeffentlicheHolen(),
        // Ein eigenes, das nicht zu lesen ist, fehlt eben – es reisst die
        // anderen nicht mit. Eines, das es nicht mehr gibt, wird vergessen.
        Promise.all(wolke?.turnier ? gemerkteTurniere().map((id) => wolke.turnier(id).then((t) => {
          if (!t) vergiss(id);
          return t;
        }, () => null)) : []),
      ]);
    } catch (fehler) { console.warn("Die Turniere waren nicht zu lesen", fehler); return; }
    const jetzt = Date.now();
    const reihe = { laeuft: 0, geplant: 1, beendet: 2 };
    const sichtbar = (t) => t?.aktiv && t.endeMs > jetzt - NACHLESE_MS;
    const ordnung = (a, b) => {
      const la = lage(a, jetzt);
      const lb = lage(b, jetzt);
      if (la !== lb) return reihe[la] - reihe[lb];
      if (la === "geplant") return a.startMs - b.startMs;
      if (la === "beendet") return b.endeMs - a.endeMs;
      return a.endeMs - b.endeMs;
    };
    const keineWoche = (t) => !istWoche(t);
    const meine = eigene.filter(sichtbar).filter(keineWoche).sort(ordnung);
    const schonDa = new Set(meine.map((t) => t.id));
    const andere = (liste || []).filter((t) => sichtbar(t) && keineWoche(t) && !schonDa.has(t.id)).sort(ordnung).slice(0, 3);
    if (mitWoche) {
      const w = wocheVon(jetzt);
      let t = gemerkterStand(w.id)?.t || null;
      try { t = t || await wolke?.turnier?.(w.id); } catch { t = null; }
      if (t && lage(t, jetzt) === "laeuft") platz.append(hinweisKarte(t, jetzt));
    }
    [...meine, ...andere].forEach((t) => platz.append(hinweisKarte(t, jetzt)));
  }

  function hinweisKarte(t, jetzt) {
    const l = lage(t, jetzt);
    const karte = el("a", `tn-hinweis ist-${l}`);
    karte.href = heimLink(t.id);
    karte.append(pokal());
    const text = el("span", "tn-hinweis-text");
    text.append(el("strong", "", istWoche(t) ? "Wochencup" : t.name));
    text.append(el("span", "", `${istWoche(t) ? wocheAus(t.id)?.kurz || "Woche" : "Turnier"} · ${statusText(t, jetzt)} · ${zahlWort(t.spiele.length, "Spiel", "Spiele")}`));
    karte.append(text);
    const wort = l === "laeuft" ? "Mitspielen" : l === "geplant" ? "Ansehen" : "Rangliste";
    karte.append(el("span", "mini-knopf mini-knopf-voll tn-hinweis-los", wort));
    return karte;
  }

  // ---------------------------------------------------------------------------
  // Ein Spiel im Turnier
  // ---------------------------------------------------------------------------
  // Was auf einer Spielseite mit ?turnier= gilt. game-shell.js fragt an vier
  // Stellen nach: beim Aufbauen der Bühne (anBuehne), wenn eine Runde beginnt
  // (rundeBeginnt), wenn jemand neu anfangen will (neuStart), und am Ende
  // (ergebnis, über mini-games.js).
  const hier = {
    id: "",
    t: null,
    geladen: false,
    fehler: false,
    liste: [],            // die Einträge dieses Spiels, zuletzt vom Server
    gespielt: 0,          // begonnene Versuche dieses Geräts in diesem Spiel
    punkte: 0,            // was davon im Turnier steht
    vorne: false,         // allein auf Platz 1 – zählt nur mit spitzeWartet
    freigegeben: false,   // die Tafel wurde mit "Los geht's" verlassen
    laeuft: false,        // eine Runde läuft gerade
    auftrag: null,        // ihr Auftrag im Postausgang (die id)
    vorlage: null,        // was der Auftrag weiss – falls er schon weg ist
    nochmal: null,        // der Knopf "Noch einmal" unter dem Ergebnis
    buehne: null,         // { host, los } von game-shell.js
    tor: null,            // die Tafel vor dem Spiel
    gestellt: 0,          // die Runde, die zufall.js zuletzt bekam (stelleZufall)
    gespieltBis: 0,       // die höchste davon, die hier schon begonnen hat
  };

  // Versuche, Punkte und ob dieses Gerät vorne liegt – aus der Liste des
  // Spiels und dem, was im Postausgang noch wartet. Gerechnet wird auf dem
  // Gerät, ohne zu fragen: Wer gerade eine Runde ohne Netz gespielt hat,
  // hat sie gespielt.
  function rechne() {
    const spiel = spielHier();
    const kennung = mini()?.kennungFallsDa?.() || "";
    const alle = mitPost(hier.id, hier.liste).filter((e) => e.game === spiel);
    const meiner = kennung ? alle.find((e) => e.spieler === kennung) : null;
    hier.gespielt = Number(meiner?.versuche) || 0;
    hier.punkte = Number(meiner?.punkte) || 0;
    hier.vorne = Boolean(hier.t?.spitzeWartet) && alleinVorne(rangliste(alle, spiel));
    if (hier.nochmal?.isConnected) hier.nochmal.hidden = !spielbar();
    return alle;
  }

  /*
   * Ein Versuch dieser Seite ist beim Server angemeldet, oder sein Ergebnis
   * ist angekommen (postRunde): Von da an zählt ihn der Server – und der
   * Postausgang nicht mehr (mitPost zählt nur, was noch nicht angemeldet
   * ist). Die Liste dieser Seite muss ihn also selbst mitbekommen.
   *
   * Bis Dezember 2026 bekam sie ihn erst mit der frischen Liste nach dem
   * Ergebnis. Wer mitten in der Runde neu anfing, fiel dazwischen: Die Liste
   * vom Laden kannte den Versuch nicht, der Postausgang schon nicht mehr,
   * und hier.gespielt blieb stehen. Damit blieb auch die Runde für
   * zufall.js stehen, und ab dem zweiten Neustart kam immer wieder genau
   * dasselbe Level – im Wochencup liess es sich so auswendig lernen.
   */
  function hierNachfuehren(auftrag, werte) {
    if (!hier.id || auftrag.turnier !== hier.id || auftrag.game !== spielHier()) return;
    const alt = hier.liste.find((e) => e.spieler === auftrag.spieler) || null;
    const neu = {
      erstesMs: auftrag.beginnMs,
      spielMs: 0,
      ...(alt || {}),
      id: `${auftrag.game}_${auftrag.spieler}`,
      game: auftrag.game,
      spieler: auftrag.spieler,
      name: nameFuer(auftrag),
      ...werte,
    };
    hier.liste = [...hier.liste.filter((e) => e !== alt), neu];
    rechne();
  }

  /*
   * Das Turnier auf der Spielseite: sofort aus dem Gedächtnis (gemerkterStand)
   * – dann ist das Spiel gleich spielbar –, und im Hintergrund frisch vom
   * Server: das Turnier und die Liste dieses Spiels. Hat das Gerät das
   * Turnier noch nie gesehen, wartet die Tafel auf den Server und versucht
   * es von selbst weiter (3, 6, 12, … Sekunden).
   */
  let frischNr = 0;
  let frischAbstand = 3000;
  let frischUhr = null;
  function ladeSpielseite() {
    hier.id = ausDerAdresse("turnier");
    const spiel = spielHier();
    const gemerkt = gemerkterStand(hier.id);
    if (gemerkt) {
      hier.t = gemerkt.t;
      hier.liste = gemerkt.eintraege.filter((e) => e.game === spiel);
      hier.geladen = true;
      hier.fehler = false;
      rechne();
    } else {
      hier.geladen = false;
      hier.fehler = false;
    }
    frischLaden();
  }

  // Wer in einer Liste vorne steht, in einem Wort. Hat das Gerät beim Laden
  // noch die alte Liste gezeigt, und vorne steht inzwischen jemand anders –
  // oder niemand mehr, weil der Admin sie geleert hat –, sagt frischLaden es
  // geist.js: Sonst stünde Platz 1 von gestern bis zur nächsten Runde da.
  function spitzeVon(liste) {
    const vorne = (liste || []).reduce((m, e) => ((Number(e.punkte) || 0) > (Number(m?.punkte) || 0) ? e : m), null);
    return vorne ? `${vorne.spieler}|${vorne.punkte}` : "";
  }

  function frischLaden() {
    window.clearTimeout(frischUhr);
    const nr = ++frischNr;
    let neueSpitze = false;
    const spiel = spielHier();
    const wolke = cloud();
    const fragen = wolke?.turnier
      ? wolke.turnier(hier.id).then(async (t) => [t, t ? await listeDesSpiels(t, spiel) : []])
      : Promise.reject(new Error("Firestore ist nicht geladen."));
    fragen.then(([t, liste]) => {
      if (nr !== frischNr) return;
      frischAbstand = 3000;
      hier.t = t || null;
      if (t) {
        merke(hier.id);
        alsApp(t);
        merkeStand(hier.id, { t });
        const vorher = hier.geladen ? spitzeVon(hier.liste) : null;
        hier.liste = (liste || []).filter((e) => e.game === spiel);
        neueSpitze = vorher !== null && vorher !== spitzeVon(hier.liste);
      } else {
        vergiss(hier.id);
        vergissStand(hier.id);
      }
      hier.fehler = false;
      hier.geladen = true;
      rechne();
      if (neueSpitze) {
        try { window.dispatchEvent(new CustomEvent("mini-turnier-spitze", { detail: { spiel } })); } catch { /* alt */ }
      }
    }).catch((fehler) => {
      if (nr !== frischNr) return;
      console.warn("Das Turnier war nicht zu lesen", fehler);
      // Mit gemerktem Stand ist das kein Fehler: Es wird gespielt, und der
      // Postausgang schickt nach, was anfällt.
      if (hier.t) return;
      hier.fehler = true;
      hier.geladen = true;
      frischUhr = window.setTimeout(frischLaden, frischAbstand);
      frischAbstand = Math.min(30000, frischAbstand * 2);
    }).finally(() => {
      if (nr !== frischNr) return;
      if (hier.tor) zeigeTor();
    });
  }

  // Die ganze Liste des Turniers, frisch: Hat das Gerät sie und ist das
  // Turnier nicht neuer (nachGeaendertem), wird nur gelesen, was sich
  // seither geändert hat, und in die gemerkte Liste getragen. null, wenn das
  // nicht geht – dann muss gelesen werden. Wirft ohne Netz. t: das Turnier,
  // wie der Server es eben gesagt hat.
  async function ganzeNachgefuehrt(t) {
    const wolke = cloud();
    const g = gemerkterStand(hier.id);
    if (!wolke?.turnierGeaendert || !nachGeaendertem(g, t)) return null;
    try {
      const { liste, bis } = await wolke.turnierGeaendert(hier.id, Math.max(1, g.stand - TURNIER_UEBERLAPPUNG_MS));
      return merkeGeaendert(hier.id, liste, [], bis);
    } catch (fehler) {
      if (amNetz(fehler)) throw fehler;
      console.warn("Nach dem Geänderten im Turnier liess sich nicht fragen", fehler);
      return null;
    }
  }

  // Die Liste dieses Spiels, frisch: aus der ganzen, nachgeführten Liste
  // (ganzeNachgefuehrt) – sonst, wie vorher, die Liste dieses Spiels ganz.
  async function listeDesSpiels(t, spiel, ganz = undefined) {
    const alle = ganz === undefined ? await ganzeNachgefuehrt(t) : ganz;
    if (alle) return alle.filter((e) => e.game === spiel);
    const liste = (await cloud().turnierErgebnisse(hier.id, { game: spiel })).filter((e) => e.game === spiel);
    merkeSpielListe(hier.id, spiel, liste);
    return liste;
  }

  // Die Saat für den nächsten Versuch (zufall.js): Der wievielte er ist, und
  // ob das Turnier überhaupt feste Aufgaben will. Gilt ab dem neu() zu Beginn
  // der nächsten Runde.
  //
  // "wieErster" – gleiches Level wie Platz 1: Dann ist jeder Versuch der
  // erste, für alle. Wer gerade vorne liegt, hat seine Punkte also auf genau
  // dem Lauf geholt, den alle anderen spielen, auch im zehnten Versuch – und
  // wer ihn schlägt, ebenso. Die Aufzeichnung von Platz 1 (geist.js) läuft
  // so auf derselben Strecke mit.
  //
  // Sonst bekommt dieselbe Seite keine Runde zweimal: Was hier schon
  // begonnen hat (hier.gespieltBis), kommt nicht wieder – auch dann nicht,
  // wenn die Liste dahinter zurückliegt, etwa weil die Antwort vom Laden der
  // Seite erst nach dem angemeldeten Versuch eintraf (frischLaden).
  function stelleZufall() {
    const aufgaben = hier.t?.aufgaben;
    const runde = aufgaben === "wieErster" ? 1 : Math.max(hier.gespielt + 1, hier.gespieltBis + 1);
    hier.gestellt = runde;
    zufall()?.stelle?.({ runde, frei: aufgaben === "zufall" });
  }

  function spielbar(jetzt = Date.now()) {
    const t = hier.t;
    if (!t || lage(t, jetzt) !== "laeuft" || !t.spiele.includes(spielHier())) return false;
    // Nur im Multiplayer: Gespielt wird dort, nicht hier.
    if (t.nurLive) return false;
    // Das Bonusspiel des Wochencups ist erst ab seinem Beginn offen.
    if (bonusZu(t, spielHier(), jetzt)) return false;
    if (t.spitzeWartet && hier.vorne) return false;
    return !t.versuche || hier.gespielt < t.versuche;
  }

  /*
   * Die Tafel über der Bühne. Wer spielen darf und einen Namen hat, sieht sie
   * nie: Das Turnier wird geladen, und das Spiel steht da wie ohne Turnier.
   * Gezählt wird ohnehin erst, wenn die Runde beginnt (rundeBeginnt).
   *
   * Wer gerade nicht spielen darf – allein vorne, alle Versuche gespielt,
   * noch nicht begonnen, angehalten, vorbei –, sieht sie auch nicht: Er
   * landet ohne ein Wort wieder auf der Turnierseite. Dort steht beim Spiel
   * an der Stelle von Play, warum (turnierSeite, wegFuer). Und dort, nicht nebenan,
   * wartet er, bis ihn jemand einholt.
   *
   * Sie steht nur noch, wenn der Name fehlt oder das Turnier nicht zu lesen
   * war. Sie ist ein eigenes Element und nicht die Tafel der Bühne: Die
   * Spiele räumen jene bei jedem Neustart ab (closeOverlay), diese aber muss
   * bleiben, bis das Turnier sie wegnimmt.
   *
   * Solange das Turnier lädt, liegt sie unsichtbar über der Bühne – sie hält
   * nur die Finger vom Spiel fern. "Wird geladen" zeigt sie erst, wenn es
   * dauert (styles.css, .tn-tor.ist-leise).
   */
  const direkt = () => hier.geladen && !hier.fehler && spielbar() && Boolean(mini()?.name?.());
  const gesperrt = () => hier.geladen && !hier.fehler && !spielbar();

  // Zurück zur Turnierseite: ersetzt, nicht dazu – sonst führte der
  // Zurück-Knopf gleich wieder hierher und von hier wieder weg. Über das
  // Objekt der Datei, damit die Prüfung im Browser den Weg abfangen kann.
  function zurueckZumTurnier() {
    window.LernappTurnier.weg(heimLink(hier.id));
  }

  function zeigeTor() {
    const host = hier.buehne?.host;
    if (!host) return;
    if (!hier.tor) {
      hier.tor = el("div", "cm-overlay tn-tor");
      hier.tor.append(el("div", "cm-panel tn-tafel"));
      // Was auf der Tafel geschieht, bleibt auf der Tafel. Die Spiele hören
      // auf der ganzen Bühne auf Tipps und auf der ganzen Seite auf Tasten:
      // Ein Tipp neben einen Knopf liesse im Turmbau den ersten Block fallen,
      // ein Leerzeichen im Namen startete beim Signal eine Runde – und käme
      // selbst nie im Feld an.
      ["pointerdown", "pointermove", "pointerup", "pointercancel", "keydown", "keyup"]
        .forEach((typ) => hier.tor.addEventListener(typ, (ereignis) => ereignis.stopPropagation()));
    }
    host.append(hier.tor);
    const box = hier.tor.firstChild;
    hier.tor.classList.toggle("ist-leise", !hier.geladen || direkt() || gesperrt());
    if (gesperrt()) {
      box.innerHTML = "";
      zurueckZumTurnier();
      return;
    }
    if (direkt()) {
      box.innerHTML = "";
      // Nicht sofort: anBuehne kommt mitten aus dem Aufbau der Bühne
      // (game-shell.js, mount), und das Spiel, dessen Neustart hier ausgelöst
      // wird, ist dann selbst noch nicht fertig.
      window.setTimeout(() => {
        if (!hier.tor) return;
        if (direkt()) losGehts(null);
        else zeigeTor();
      }, 0);
      return;
    }
    fuelleTafel(box);
  }

  // Und eine Taste, die gar nicht auf der Tafel gedrückt wird – weil noch
  // nichts den Fokus hat –, geht auch nicht ans Spiel, solange die Tafel
  // steht. Hinter ihr soll keine Runde anlaufen, die niemand sieht. Der Ton
  // oben rechts (kids.js) bleibt bedienbar – auch mit Esc und den Pfeilen.
  ["keydown", "keyup"].forEach((typ) => document.addEventListener(typ, (ereignis) => {
    if (!hier.tor?.isConnected || hier.tor.contains(ereignis.target)) return;
    if (ereignis.target?.closest?.(".sound-toggle, .ton-regler")) return;
    ereignis.stopPropagation();
  }, { capture: true }));

  function schliesseTor() {
    hier.tor?.remove();
    hier.tor = null;
  }

  // Was auf der Tafel steht: "wird geladen", die Frage nach dem Namen oder,
  // ohne Verbindung, der Weg zum zweiten Versuch.
  function fuelleTafel(box) {
    box.innerHTML = "";
    if (!hier.geladen) {
      box.append(el("p", "tn-tafel-text", "Das Turnier wird geladen..."));
      return;
    }
    if (hier.fehler) {
      // Nur, wenn das Gerät das Turnier noch nie gesehen hat: Ohne zu wissen,
      // wie es geht, lässt sich keine Runde dafür spielen. Die Seite
      // versucht es weiter (frischLaden); der Knopf ist für die Ungeduldigen.
      box.append(el("p", "tn-tafel-text", "Das Turnier wird geladen … die Verbindung ist langsam. Es geht weiter, sobald sie steht."));
      const zeile = el("div", "tn-tafel-knoepfe");
      zeile.append(knopf("Jetzt noch einmal versuchen", "mini-knopf-voll", () => { frischAbstand = 3000; frischLaden(); }));
      box.append(zeile);
      return;
    }
    // Spielen darf, wer hier ist – es fehlt nur der Name. Ohne Namen kein
    // Turnier: Die Liste fasst nach Namen zusammen, und ein Versuch ohne
    // Namen gehörte niemandem.
    nachDemNamen(box);
  }

  function nachDemNamen(box) {
    const form = el("form", "tn-tafel-form");
    const feld = el("input");
    feld.type = "text";
    feld.maxLength = mini()?.NAME_MAX || 24;
    feld.placeholder = "Dein Name";
    feld.autocomplete = "nickname";
    feld.setAttribute("aria-label", "Dein Name im Turnier");
    const zeile = el("div", "mini-namensfeld");
    zeile.append(feld);
    const los = el("button", "mini-knopf mini-knopf-voll tn-los", "Los geht's");
    los.type = "submit";
    const knoepfe = el("div", "tn-tafel-knoepfe");
    knoepfe.append(los);
    form.append(el("p", "tn-tafel-text", "Unter welchem Namen spielst du mit?"), zeile, knoepfe);
    form.addEventListener("submit", (ereignis) => {
      ereignis.preventDefault();
      losGehts(feld);
    });
    box.append(form);
    feld.focus();
  }

  function losGehts(feld) {
    if (feld) {
      // Erst prüfen, dann merken: Ein leeres Feld soll den Namen, der schon
      // dasteht, nicht wegwischen.
      if (!String(feld.value || "").trim()) { feld.focus(); return; }
      mini()?.setzeName?.(feld.value);
    }
    const wie = mini()?.name?.() || "";
    if (!wie || !spielbar()) { zeigeTor(); return; }
    // Hier kommt nur ein Name dazu, wo noch keiner war. Umbenannt wird über
    // «Namen ändern» (mini-games.js, namenAendern) – dort kommt mit, was
    // schon in den Listen steht.

    hier.freigegeben = true;
    hier.laeuft = false;
    hier.auftrag = null;
    schliesseTor();
    stelleZufall();
    hier.buehne?.los?.();
  }

  // game-shell.js, beim Aufbauen der Bühne.
  function anBuehne({ host, los }) {
    if (!aufSpielseite() || !host) return;
    hier.buehne = { host, los };
    zeigeTor();
  }

  /*
   * Eine Runde beginnt (game-shell.js, setPhase("play")).
   *
   * Hier – und nicht am Ende – zählt der Versuch: Er kommt in den
   * Postausgang, bevor gespielt wird, und geht von dort hinaus (postSenden).
   * Die Runde wartet nicht darauf: Ein Kind, das "Starten" drückt, soll
   * nicht zuerst einer Datenbank beim Nachdenken zusehen – und ohne Netz
   * soll es trotzdem spielen.
   */
  function rundeBeginnt() {
    if (!aufSpielseite() || !hier.freigegeben || hier.laeuft || !spielbar()) return;
    const t = hier.t;
    hier.laeuft = true;
    hier.gespieltBis = Math.max(hier.gespieltBis, hier.gestellt);
    hier.vorlage = { turnier: hier.id, game: spielHier(), spieler: mini().kennung(), name: mini().name(), grenze: t.versuche, zaehlt: t.zaehlt, beginnMs: Date.now() };
    hier.auftrag = postBeginne(hier.vorlage).id;
    rechne();
    merkeDabei(hier.id);
    postSenden();
  }

  // Wer die Seite mitten in der Runde verlässt, hat den Versuch gebraucht –
  // ein Ergebnis kommt nicht mehr. Der Postausgang schickt den Beginn und
  // vergisst den Rest.
  window.addEventListener("pagehide", () => {
    if (hier.laeuft && hier.auftrag) postAbbrechen(hier.auftrag);
  });

  // Was eine Runde in diesem Turnier hinausschickt (geist.js, Live
  // mitschauen): nur auf einer Spielseite, die freigegeben ist, und dann
  // immer den Zettel (wer spielt was), den ganzen Lauf nur, wo zugeschaut
  // werden darf (schauen), die Punkte nicht, solange die Rangliste verdeckt
  // ist. Sonst null: Dann geht nichts hinaus, auch nicht in die App.
  function mitschauenZiel() {
    if (!aufSpielseite() || !hier.freigegeben || !hier.t || !liveErlaubt(hier.t)) return null;
    return { id: hier.id, schauen: mitschauenErlaubt(hier.t), verdeckt: Boolean(hier.t.verdeckt) && lage(hier.t) !== "beendet" };
  }

  /*
   * Jemand will neu anfangen – über den Knopf oben (mitten) oder nach dem
   * Ergebnis. Eine angefangene Runde ist ein gebrauchter Versuch; das sagt
   * die Frage vorher. Und wer keinen Versuch mehr hat, bekommt die Tafel
   * statt einer neuen Runde.
   */
  function neuStart({ mitten = false, los }) {
    if (!hier.freigegeben) { los(); return; }
    if (mitten && hier.laeuft && hier.t?.versuche) {
      if (!window.confirm("Neu anfangen? Der angefangene Versuch zählt trotzdem als gespielt.")) return;
    }
    // Eine angefangene Runde ohne Ergebnis: Ihr Versuch zählt, sonst nichts.
    if (hier.laeuft && hier.auftrag) postAbbrechen(hier.auftrag);
    hier.laeuft = false;
    hier.auftrag = null;
    if (!spielbar()) {
      los();
      zeigeTor();
      return;
    }
    stelleZufall();
    los();
  }

  /*
   * Der Knopf "Noch einmal" unter dem Ergebnis (game-shell.js). Er steht nur,
   * wenn es noch einmal geht – sonst bleibt der Pokal, der zum Turnier
   * zurückführt. Ob es noch einmal geht, rechnet das Gerät selbst (rechne) –
   * mit der eben gespielten Runde; sagt der Server später etwas anderes,
   * richtet sich der Knopf danach.
   */
  function nochmalKnopf(knopf) {
    if (!aufSpielseite() || !hier.freigegeben || !knopf) return;
    hier.nochmal = knopf;
    knopf.hidden = !spielbar();
  }

  function fehlerBeimAnmelden(fehler) {
    if (fehler?.code === "turnier/keine-versuche") return "Alle Versuche waren schon gespielt – vielleicht auf einem anderen Gerät. Diese Runde zählt nicht.";
    if (fehler?.code === "turnier/kein-versuch") return "Zu dieser Runde gibt es keinen angemeldeten Versuch – sie zählt nicht.";
    if (fehler?.code === "permission-denied") return "Das Turnier hat diese Runde nicht angenommen – es ist vorbei oder angehalten.";
    return "Diese Runde kam nicht ins Turnier.";
  }

  /*
   * Der Block unter dem Ergebnis, im Turnier. Statt Namensfeld und ewiger
   * Liste nur die Liste dieses Spiels im Turnier – kein Name des Turniers,
   * kein Satz, was eingetragen wurde, kein Platz in Worten: Die Liste sagt
   * das alles. Darüber «Neuer Rekord!», wenn diese Runde auf Platz 1 führt –
   * es sei denn, die Tafel sagt es schon, weil sie den eigenen Bestwert
   * schlägt (bestzahl, game-shell.js): einmal genügt.
   * Worte gibt es nur, wenn etwas aussteht oder schiefging: wenn die Runde
   * noch auf dem Gerät wartet, oder wenn das Turnier sie abgewiesen hat.
   *
   * Die Liste steht sofort da – so, wie das Gerät sie kennt, mit dieser
   * Runde darin (mitPost). Ist die Runde draussen, kommt die frische vom
   * Server.
   *
   * In die ewige Liste geht die Runde trotzdem (mini-games.js, melde) – im
   * Hintergrund: Eine Runde ist eine Runde, und ein Rekord im Turnier ist
   * auch einer in der Hall of Fame.
   */
  const AUSSTEHEND_HINWEIS_MS = 2500;
  function ergebnis({ punkte, geist = null, rekord: bestzahl = false }) {
    const spiel = spielHier();
    const t = hier.t;
    const block = el("div", "mini-ergebnis tn-ergebnis");
    const rekord = el("p", "tn-rekord");
    const meldung = el("p", "mini-meldung");
    const listenWirt = el("div", "mini-listen-wirt");
    // Im Wochencup: wo man jetzt in der Woche steht – ein Wort, eine Zahl.
    const wochenPlatz = el("p", "tn-woche-platz");
    wochenPlatz.hidden = true;
    block.append(rekord, wochenPlatz, meldung, listenWirt);

    if (!t || !hier.laeuft || !hier.auftrag) {
      mini()?.melde?.(spiel, punkte, geist, { hintergrund: true })?.catch?.((fehler) => console.warn("Die Runde kam nicht in die ewige Liste", fehler));
      meldung.textContent = t && lage(t) === "beendet"
        ? "Das Turnier ist vorbei – diese Runde zählt nicht mehr."
        : "Diese Runde zählt nicht fürs Turnier.";
      return block;
    }

    hier.laeuft = false;
    const id = hier.auftrag;
    hier.auftrag = null;
    // Wer diese Runde gespielt hat und wo – bevor die nächste beginnt und
    // hier.vorlage ersetzt.
    const vorlage = hier.vorlage;
    // Der Lauf, für die, die im Turnier gegen ihn spielen (geist.js), und für
    // die, die ihn anschauen (der ▶). Ein Turnier ohne Gegner und ohne
    // Replays braucht ihn nicht.
    const lauf = geist?.bahn && !(t.ohneGeist && t.ohneReplay) ? { bahn: geist.bahn, level: geist.level } : null;
    postErgebnis(id, { punkte, geist: lauf }, hier.vorlage);
    rechne();
    mini()?.melde?.(spiel, punkte, geist, { hintergrund: true })?.catch?.((fehler) => console.warn("Die Runde kam nicht in die ewige Liste", fehler));

    // "Neuer Rekord!" heisst hier: Diese Runde hat dich auf Platz 1 gebracht –
    // sie steht jetzt für dich in der Liste (beim Zusammenzählen: sie hat
    // dazugezählt), und vor dir ist niemand.
    const verdeckt = () => t.verdeckt && lage(t) !== "beendet";
    function zeigeListe(alle) {
      listenWirt.innerHTML = "";
      if (verdeckt()) {
        listenWirt.append(el("p", "tn-verdeckt", "Die Rangliste bleibt bis zum Schluss verdeckt."));
        return;
      }
      const liste = rangliste(alle, spiel);
      listenWirt.append(mini().listeBauen(liste, spiel, { max: 5 }));
      const eigen = liste.find((e) => e.eigen);
      const zaehlt = t.zaehlt === "summe" || Number(eigen?.punkte) === Number(punkte);
      rekord.textContent = !bestzahl && eigen?.platz === 1 && zaehlt && punkte > 0 ? "Neuer Rekord!" : "";
    }
    zeigeListe(rechne());
    // Mit 0 kommt niemand in die Liste (mini-games.js, ohneErgebnis) – ohne
    // den Satz sähe es aus, als wäre die Runde verloren gegangen.
    const ohnePunkte = Number(punkte) > 0 ? "" : "Eine Runde mit 0 kommt nicht in die Liste.";
    meldung.textContent = ohnePunkte;

    // Der Platz in der Woche: zuerst aus dem, was das Gerät vom Wochencup
    // weiss (die Startseite hat ihn gemerkt) und dieser Runde – dann, wenn
    // sie draussen ist, aus der frischen Liste. Gestiegen: mit Pfeil.
    const vorherPlatz = (() => {
      if (!istWoche(t)) return 0;
      const g = gemerkterStand(hier.id);
      return g ? gesamtwertung(t, g.eintraege).personen.find((p) => p.eigen)?.platz || 0 : 0;
    })();
    function zeigeWochenPlatz(alle) {
      if (!istWoche(t) || verdeckt()) return;
      const ich = gesamtwertung(t, mitPost(hier.id, alle)).personen.find((p) => p.eigen);
      if (!ich) return;
      const hoch = vorherPlatz && ich.platz < vorherPlatz ? vorherPlatz - ich.platz : 0;
      wochenPlatz.replaceChildren(el("span", "tn-woche-platz-wort", "Wochencup"), el("strong", "", `Platz ${ich.platz}`));
      if (hoch) wochenPlatz.append(el("span", "tn-woche-platz-hoch", `↑${hoch}`));
      wochenPlatz.title = `Im Wochencup bist du jetzt auf Platz ${ich.platz}`;
      wochenPlatz.hidden = false;
    }
    if (istWoche(t)) {
      const g = gemerkterStand(hier.id);
      const spiel = spielHier();
      zeigeWochenPlatz([...(g?.eintraege || []).filter((e) => e.game !== spiel), ...hier.liste]);
    }

    /*
     * Ein Rekord fürs Turnier (cloud.js, speichereTurnierRekord; zu sehen im
     * Reiter «Rekorde» der Gesamtwertung): Die Runde hat den Eintrag
     * hochgebracht – beim besten Versuch über den bisher besten, beim
     * Zusammenzählen um mehr als null –, und nach der frischen Liste vom
     * Server liegt dieser Name damit allein auf Platz 1. Gleichstand an der
     * Spitze ist kein Rekord: eingeholt, nicht überholt.
     *
     * Gemeldet nur von hier, mit der frischen Liste. Eine Runde, die ohne
     * Netz gespielt wurde und erst später von einer anderen Seite hinausgeht
     * (Postausgang), bringt keinen – die Liste, gegen die sie zählte, wäre
     * bis dahin eine andere.
     */
    let rekordGemeldet = false;
    function meldeRekord(stand, alle) {
      if (rekordGemeldet || !stand || !vorlage) return;
      const runde = Number(stand.runde) || 0;
      const hoch = runde > 0 && (t.zaehlt === "summe" || Number(stand.versuche) === 1 || stand.rekord === true);
      if (!hoch) return;
      const reihe = rangliste(alle, spiel);
      if (!alleinVorne(reihe) || Number(reihe[0].punkte) !== Number(stand.punkte)) return;
      const meiner = alle.find((e) => e.spieler === vorlage.spieler);
      rekordGemeldet = true;
      Promise.resolve(cloud()?.speichereTurnierRekord?.(vorlage.turnier, {
        game: spiel, spieler: vorlage.spieler, name: meiner?.name || nameFuer(vorlage), punkte: stand.punkte, nr: stand.versuche,
      })).catch((fehler) => console.warn("Der Rekord kam nicht ins Turnier", fehler));
    }

    let draussen = false;
    const hinweisUhr = window.setTimeout(() => {
      if (draussen || ohnePunkte) return;
      meldung.textContent = "Gespeichert – kommt ins Turnier, sobald die Verbindung steht.";
    }, AUSSTEHEND_HINWEIS_MS);
    postWarteAuf(id).then((stand) => {
      draussen = true;
      window.clearTimeout(hinweisUhr);
      meldung.textContent = ohnePunkte;
      // Frisch vom Server: die Liste dieses Spiels – wer inzwischen sonst
      // gespielt hat – und das Turnier, falls es angehalten oder beendet
      // wurde. Antwortet er nicht, bleibt, was dasteht.
      // Erst das Turnier, dann nach ihm die Liste (listeDesSpiels): Nur das
      // Turnier sagt, ob die gemerkte Liste noch gilt.
      const wolke = cloud();
      const frist = mini()?.mitFrist || ((x) => x);
      frist(wolke.turnier(hier.id).then(async (frisch) => {
        if (!frisch) return;
        hier.t = frisch;
        merkeStand(hier.id, { t: frisch });
        rechne();
        const ganz = await ganzeNachgefuehrt(frisch);
        const liste = await listeDesSpiels(frisch, spiel, ganz);
        hier.liste = (liste || []).filter((e) => e.game === spiel);
        const alle = rechne();
        zeigeListe(alle);
        meldeRekord(stand, alle);
        // Im Wochencup: die ganze Liste der Woche, für den Platz darin. Hat
        // das Gerät sie (die Startseite hat sie gemerkt), ist sie eben
        // nachgeführt – nur ohne sie wird sie ganz gelesen, und danach auch
        // hier nur noch das Geänderte. Bis Dezember 2026 las jede Runde im
        // Wochencup alle Einträge der Woche: bei hundert Einträgen hundert
        // Lesevorgänge je Runde, der grösste Teil des Lesens am Tag.
        if (istWoche(frisch)) {
          const alle = ganz || await wolke.turnierErgebnisse(hier.id);
          if (Array.isArray(alle)) {
            if (!ganz) merkeGanz(hier.id, frisch, alle);
            zeigeWochenPlatz(alle);
          }
        }
      }), 8000).catch(() => {});
    }, (fehler) => {
      draussen = true;
      window.clearTimeout(hinweisUhr);
      meldung.textContent = fehlerBeimAnmelden(fehler);
      rekord.textContent = "";
      zeigeListe(rechne());
    });
    postSenden();
    return block;
  }

  // Für geist.js: die Liste dieses Spiels im Turnier, für die Gegner – so,
  // wie das Gerät sie kennt (frisch gelesen beim Laden und nach jeder Runde),
  // ohne bei jeder Runde neu zu fragen. Nur wo die Seite noch nichts hat,
  // fragt sie den Server.
  function listeFuer(spiel) {
    if (hier.geladen && !hier.fehler && hier.t && spiel === spielHier()) {
      return Promise.resolve(mitPost(hier.id, hier.liste).filter((e) => e.game === spiel));
    }
    return Promise.resolve(cloud()?.turnierErgebnisse?.(hier.id, { game: spiel }) || []);
  }

  // Für geist.js: ob das Turnier gelesen ist, und welches. Erst dann steht
  // fest, ob es Gegner zeigen will (ohneGeist) und ob seine Liste verdeckt ist.
  function geistLage() {
    return { geladen: Boolean(hier.geladen && !hier.fehler), id: hier.id, t: hier.t ? { ...hier.t } : null };
  }

  // Wohin der Weg oben links und der Pokal unter dem Ergebnis führen: im
  // Turnier zurück zum Turnier, nicht in die Hall of Fame – auch beim
  // Anschauen eines Laufs aus dem Turnier (?zuschauen=…&aus=<turnier>) und
  // überall in der Turnier-App (heim).
  function ziel() {
    if (!spielHier() && !zweiHier()) return null;
    const id = ausDerAdresse("turnier") || ausDerAdresse("aus") || heim;
    if (!id) return null;
    if (WOCHE_ID.test(id)) return { link: heimLink(id), wort: "Wochencup", titel: "Zurück zum Wochencup" };
    return { link: seitenLink(id), wort: "Turnier", titel: "Zurück zum Turnier" };
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  window.LernappTurnier = {
    lage, dauer, datum, zeitraum, statusText, gesamtwertung, alleinVorne, meineTurniere, turnierIds,
    OHNE_ENDE, ohneEnde,
    // Der Wochencup: welche Woche, ihr Bonusspiel, und wohin der Weg führt.
    woche: { von: wocheVon, aus: wocheAus, ist: istWoche, bonus: bonusVon, bonusZu, zuerich, zuerichKurz, BONUS_TAG, BONUS_STUNDE },
    heimLink, wochencupStart, aufDerStartseite,
    seitenLink, spielLink, volleAdresse, eigenerLink,
    aufSpielseite, anBuehne, rundeBeginnt, neuStart, ergebnis, nochmalKnopf, ziel, geistLage, mitschauenZiel, listeFuer,
    oeffentlichLaufend, mitschauenErlaubt, liveErlaubt, mitschauLink,
    // Der Postausgang (mini-games.js, offlineZeichen; die Prüfung im Browser;
    // pwa.js lädt nicht neu, solange etwas unterwegs ist).
    wartend, postSenden, postLesen, wartendeLaeufe, postUnterwegs: () => Boolean(postLaeuft),
    // Das Turnier, in dem diese App lebt – leer, wenn sie keines hat.
    heim: () => heim,
    hinweis,
    // Der Weg zurück zur Turnierseite (zurueckZumTurnier). Die Prüfung im
    // Browser setzt hier einen eigenen ein, wenn sie die Seite nicht
    // verlassen will.
    weg: (adresse) => (window.LernappVollbild
      ? window.LernappVollbild.weiter(adresse, { ersetzen: true })
      : window.location.replace(adresse)),
    // Nur für die Prüfung im Browser: wie der Stand auf dieser Seite ist.
    stand: () => ({ ...hier, t: hier.t ? { ...hier.t } : null, buehne: Boolean(hier.buehne), tor: Boolean(hier.tor), nochmal: Boolean(hier.nochmal) }),
  };

  if (aufSpielseite()) {
    ladeSpielseite();
    liveBand();
  }
  // Was im Postausgang wartet, geht hinaus – von jeder Seite aus, sobald sie
  // geladen ist, wenn das Netz zurückkommt und wenn sie wieder vorne ist.
  const hinaus = () => { if (document.visibilityState !== "hidden" && (postLesen().length || wartendeLaeufe().length)) postSenden(); };
  window.addEventListener("online", hinaus);
  document.addEventListener("visibilitychange", hinaus);
  if (document.readyState === "complete") window.setTimeout(hinaus, 500);
  else window.addEventListener("load", () => window.setTimeout(hinaus, 500), { once: true });
  // Und alle halbe Minute, solange etwas wartet: «online» meldet der Browser
  // nicht, wenn das WLAN nur schlecht war und wieder gut ist.
  window.setInterval(hinaus, 30000);
  if (aufTurnierseite()) {
    const wirt = document.querySelector("[data-turnier]");
    if (wirt) turnierSeite(wirt);
  }
  document.querySelectorAll("[data-turnier-hinweis]").forEach((platz) => hinweis(platz));
})();
