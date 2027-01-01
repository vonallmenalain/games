/*
 * spielrunde.js – Die Spielrunde: ein eigener Bereich für eine Gruppe.
 * ---------------------------------------------------------------------------
 * Der Admin legt sie an (admin.js) und bekommt zwei Links:
 *
 *   /spielrunde?b=K7QMX2PA9Z                 für alle, die mitspielen
 *   /spielrunde?b=K7QMX2PA9Z#leitung=…       für die Person, die sie leitet
 *
 * Die Leitung bestimmt alles in diesem Bereich – Name, Spiele, wer dabei ist,
 * wer Tische eröffnet, wann eine Runde beginnt –, sonst aber nichts in der
 * arcade. Das Geheimnis steht hinter dem #: Es geht so an keinen Server und
 * verschwindet gleich aus der Adresszeile. Geprüft wird es von der Datenbank
 * selbst (database.rules.json, bereichBeweis): Jede Änderung der Leitung
 * schreibt im selben Zug den Beweis, dass sie das Geheimnis kennt. Ein Knopf,
 * den jemand ohne Leitung auf den Schirm schmuggelt, tut darum nichts.
 *
 * Gespielt wird an Tischen (spielrunde-tisch.js). Die Adresse sagt, wo man
 * ist: &tisch=… an einem Tisch, &ueben=tiefstapler allein zum Üben.
 *
 * In der Datenbank:
 *   bereich/<id>
 *     info       name, text, max, spiele, aufnahme, tische, offen, rangAb
 *     leute      <kennung>: name, online, seit, tisch
 *     gesperrt   <kennung>: name – wer nicht mehr dabei ist
 *     runde      die letzte Runde der Leitung: wer an welchen Tisch gehört
 *     tische     <raum>: was dort los ist (der Tisch meldet sich selbst)
 *     ergebnis   <raum>-<nr>: wie eine Partie ausging
 */
(() => {
  "use strict";
  const main = document.querySelector("[data-spielrunde]");
  if (!main) return;

  const W = window.SpielrundeWerk;
  const Tisch = window.SpielrundeTisch;
  const { el, knopf, rund, bild } = W;
  const mini = () => window.LernappMini || null;

  const TISCH_FRISCH_MS = 75000;    // so lange gilt ein Tisch ohne Lebenszeichen
  const RUNDE_FRISCH_MS = 20 * 60000;
  const LISTE = "spielrunde.liste";

  const S = {
    id: "", geheim: "", leitung: false, leitungGeprueft: false, d: null, geladen: false, ab: [], tisch: null, raum: "", ueben: "",
    gemeldet: false, sperre: "", springt: false, zeichner: 0, sig: {}, teile: {},
  };

  // -- Was sich dieses Gerät merkt ---------------------------------------------
  const merke = (id) => W.liesJson(`spielrunde.${id}`, {}) || {};
  const merkeDazu = (id, mehr) => W.schreibeJson(`spielrunde.${id}`, { ...merke(id), ...mehr });
  const meineRunden = () => (W.liesJson(LISTE, []) || []).filter((r) => W.RAUM_MUSTER.test(r?.id));
  function inListe(id, name) {
    W.schreibeJson(LISTE, [{ id, name }, ...meineRunden().filter((r) => r.id !== id)].slice(0, 12));
  }
  const ausListe = (id) => W.schreibeJson(LISTE, meineRunden().filter((r) => r.id !== id));

  const adresse = (id, mehr = {}) => {
    const p = new URLSearchParams({ b: id, ...mehr });
    return `/spielrunde?${p}`;
  };
  const spielerLink = () => `${window.location.origin}${adresse(S.id)}`;
  const leitungsLink = () => `${window.location.origin}${adresse(S.id)}#leitung=${S.geheim}`;

  // -- Lesen und schreiben ---------------------------------------------------------
  const ref = (pfad = "") => W.db().ref(`bereich/${S.id}${pfad ? `/${pfad}` : ""}`);
  const ICH = () => W.meineKennung();
  const info = () => S.d?.info || null;
  const leute = () => S.d?.leute || {};
  const beweis = () => `${S.geheim}|${W.zufallsText(12)}`;
  // Alles, was nur die Leitung darf, geht hier durch: ein Schreibvorgang mit
  // dem Beweis darin. Pfade ab der Wurzel der Datenbank.
  async function alsLeitung(aenderungen) {
    try {
      await W.db().ref().update({ [`bereichBeweis/${S.id}`]: beweis(), ...aenderungen });
      return true;
    } catch (fehler) {
      console.warn("Nicht erlaubt oder kein Netz", fehler);
      // Abgelehnt: Vielleicht hat der Admin den Leitungs-Link erneuert.
      if (/PERMISSION/i.test(`${fehler?.code} ${fehler?.message}`)) { await leitungPruefen(); if (!S.leitung) return false; }
      W.meldung("Das hat nicht geklappt. Versuch es gleich noch einmal.");
      return false;
    }
  }
  async function leitungPruefen() {
    S.geheim = merke(S.id).geheim || "";
    if (!S.geheim) { S.leitung = false; return; }
    // Erst einmal glauben (das Gerät hatte den Link), dann nachfragen.
    S.leitung = true;
    try {
      await W.db().ref(`bereichBeweis/${S.id}`).set(beweis());
      S.leitungGeprueft = true;
    } catch (fehler) {
      if (!/PERMISSION/i.test(`${fehler?.code} ${fehler?.message}`)) return;
      S.leitung = false;
      S.geheim = "";
      merkeDazu(S.id, { geheim: "" });
      W.meldung("Der Leitungs-Link gilt nicht mehr. Du kannst aber mitspielen.", { dauer: 6000 });
      zeichne(true);
    }
  }

  const spieleHier = () => String(info()?.spiele || "").split(",").map(Tisch.spielVon).filter(Boolean);
  const daSind = () => Object.entries(leute()).filter(([, p]) => p?.online).map(([k, p]) => ({ k, n: p.name, tisch: p.tisch || "", seit: Number(p.seit) || 0 }))
    .sort((a, b) => a.n.localeCompare(b.n, "de"));
  const alleLeute = () => Object.entries(leute()).map(([k, p]) => ({ k, n: p.name, online: Boolean(p.online), tisch: p.tisch || "" }))
    .sort((a, b) => Number(b.online) - Number(a.online) || a.n.localeCompare(b.n, "de"));
  const tischeHier = () => Object.entries(S.d?.tische || {})
    .filter(([, t]) => t && t.da > 0 && W.jetzt() - Number(t.seit || 0) < TISCH_FRISCH_MS)
    .map(([raum, t]) => ({ raum, ...t }))
    .sort((a, b) => Number(a.laeuft) - Number(b.laeuft) || a.name.localeCompare(b.name, "de"));
  const darfTisch = () => Boolean(info()?.offen) && (S.leitung || info()?.tische === "alle");

  // ---------------------------------------------------------------------------
  // Der Weg durch die Seite
  // ---------------------------------------------------------------------------
  function ausAdresse() {
    const p = new URLSearchParams(window.location.search);
    const id = String(p.get("b") || "").toUpperCase();
    const leitung = /^#leitung=([A-Za-z0-9]{24})$/.exec(window.location.hash || "");
    if (W.RAUM_MUSTER.test(id) && leitung) {
      merkeDazu(id, { geheim: leitung[1] });
      window.history.replaceState(null, "", adresse(id));
    }
    return {
      id: W.RAUM_MUSTER.test(id) ? id : "",
      raum: W.RAUM_MUSTER.test(p.get("tisch") || "") ? p.get("tisch") : "",
      ueben: Tisch.spielVon(p.get("ueben")) ? p.get("ueben") : "",
    };
  }

  async function gehe() {
    const wo = ausAdresse();
    if (wo.id !== S.id || !S.geladen) { verlassen(); S.id = wo.id; S.raum = wo.raum; S.ueben = wo.ueben; await betreten(); return; }
    S.raum = wo.raum;
    S.ueben = wo.ueben;
    buehne();
  }
  function verlassen() {
    S.tisch?.schliesse(true);
    S.tisch = null;
    S.ab.forEach((f) => f());
    Object.assign(S, { ab: [], d: null, geladen: false, gemeldet: false, sperre: "", leitung: false, geheim: "", sig: {}, teile: {} });
  }

  async function betreten() {
    if (!S.id) { ohneLink(); return; }
    if (!W.db()) { tafel("Keine Verbindung", "Die Spielrunde braucht eine Internetverbindung.", [["Noch einmal", () => window.location.reload()]]); return; }
    laden();
    const id = S.id;
    let gesagt = false;
    const uhr = window.setTimeout(() => {
      if (!S.geladen && S.id === id) { gesagt = true; tafel("Keine Verbindung", "Die Spielrunde ist gerade nicht zu erreichen.", [["Noch einmal", () => window.location.reload()]]); }
    }, 12000);
    S.ab.push(W.hoere(ref(), "value", (s) => {
      if (S.id !== id) return;
      window.clearTimeout(uhr);
      const erst = !S.geladen || gesagt;
      gesagt = false;
      S.geladen = true;
      S.d = s.val() || {};
      W.farbenReihe(Object.entries(leute()).sort((a, b) => (Number(a[1]?.seit) || 0) - (Number(b[1]?.seit) || 0) || (a[0] < b[0] ? -1 : 1)).map(([k]) => k));
      if (erst) { erstes(); return; }
      neuesDa();
    }, () => { window.clearTimeout(uhr); tafel("Hier geht es nicht weiter", "Diese Spielrunde lässt sich nicht öffnen. Ist der Link vollständig?"); }));
    S.ab.push(W.beiVerbindung((an) => { if (an && S.gemeldet) melden(); }));
    S.ab.push(() => window.clearTimeout(uhr));
  }

  // Die Spielrunde ist da: Darf ich hinein, und wie heisse ich?
  function erstes() {
    if (!info()) {
      ausListe(S.id);
      tafel("Diese Spielrunde gibt es nicht", "Vielleicht ist sie vorbei, oder im Link fehlt ein Stück.");
      return;
    }
    document.title = `${info().name} · Spielrunde`;
    inListe(S.id, info().name);
    leitungPruefen();
    hinein();
  }
  function hinein() {
    const grund = warumNicht();
    if (grund) { S.sperre = grund; draussen(grund); return; }
    S.sperre = "";
    if (!W.meinName()) { nameFragen(); return; }
    melden().then(() => { S.gemeldet = true; });
    S.gemeldet = true;
    buehne();
  }
  function warumNicht() {
    const i = info();
    if (!i) return "weg";
    if (S.d.gesperrt?.[ICH()]) return "gesperrt";
    if (leute()[ICH()] || S.leitung) return "";
    if (!i.aufnahme) return "zu";
    if (Object.keys(leute()).length >= i.max) return "voll";
    return "";
  }
  function draussen(grund) {
    S.tisch?.schliesse(true);
    S.tisch = null;
    const texte = {
      weg: ["Diese Spielrunde ist vorbei", "Sie wurde aufgelöst."],
      gesperrt: ["Du bist nicht mehr dabei", "Die Leitung hat dich aus dieser Spielrunde entfernt."],
      zu: ["Gerade kommt niemand neu dazu", "Die Leitung nimmt im Moment keine neuen Leute auf. Sobald sie öffnet, geht es hier von selbst weiter."],
      voll: ["Die Spielrunde ist voll", `Es sind schon ${info()?.max} Leute dabei. Frag die Leitung, ob sie mehr Plätze öffnet.`],
    };
    tafel(...texte[grund]);
  }

  async function melden() {
    if (!S.id || !W.meinName()) return;
    const id = S.id;
    const r = ref(`leute/${ICH()}`);
    try {
      // Erst der Eintrag, gleich dahinter das Abmelden für später: Die
      // Datenbank prüft es beim Anmelden, und ohne Eintrag wiese sie es ab.
      const alt = leute()[ICH()];
      const da = r.set({ name: W.meinName().slice(0, 24), online: true, seit: Number(alt?.seit) || W.TIMESTAMP(), ...(S.raum ? { tisch: S.raum } : {}) });
      const weg = r.child("online").onDisconnect().set(false);
      await Promise.all([da, weg]);
      if (S.id !== id) r.child("online").onDisconnect().cancel();
    } catch (fehler) { console.warn("Nicht angemeldet", fehler); }
  }

  // Bei jeder Änderung in der Spielrunde.
  function neuesDa() {
    const grund = warumNicht();
    if (grund && grund !== S.sperre) { S.sperre = grund; draussen(grund); return; }
    if (S.sperre) { if (!grund) hinein(); return; }
    if (!S.gemeldet) return; // Der Name fehlt noch.
    // Ein zweites Fenster oder ein Aussetzer hat mich abgemeldet: wieder da.
    if (W.verbunden() && leute()[ICH()] && !leute()[ICH()].online && !S.meldet) { S.meldet = true; melden().finally(() => { S.meldet = false; }); }
    rundePruefen();
    zeichne();
    S.tisch?.lage();
  }

  // Die Leitung hat eine Runde gestartet, und ich gehöre an einen Tisch.
  function offeneRunde() {
    const r = S.d?.runde;
    const raum = r?.sitze?.[ICH()];
    if (!raum || Number(r.nr) <= Number(merke(S.id).runde || 0)) return null;
    if (W.jetzt() - Number(r.ms || 0) > RUNDE_FRISCH_MS) return null;
    return { nr: Number(r.nr), raum };
  }
  function rundePruefen() {
    const r = offeneRunde();
    if (!r) return;
    if (r.raum === S.raum) { merkeDazu(S.id, { runde: r.nr }); return; }
    // Mitten in einer Partie wird niemand weggeholt; der Tisch zeigt einen Knopf.
    if (S.tisch?.laeuft()) return;
    zurRunde(r);
  }
  function zurRunde(r) {
    merkeDazu(S.id, { runde: r.nr });
    W.blaetterZu();
    W.ton("runde");
    W.spuere([40, 60, 40]);
    zumTisch(r.raum);
  }

  // ---------------------------------------------------------------------------
  // Was gerade auf dem Schirm steht
  // ---------------------------------------------------------------------------
  function buehne() {
    if (S.tisch && S.tisch.raum !== (S.ueben ? `ueben-${S.ueben}` : S.raum)) { S.tisch.schliesse(true); S.tisch = null; }
    if (S.raum || S.ueben) { tischAuf(); return; }
    document.body.classList.remove("sr-spielt");
    document.title = `${info().name} · Spielrunde`;
    melden();
    zeichne(true);
    rundePruefen();
  }
  function tischAuf() {
    if (S.tisch) return;
    document.body.classList.add("sr-spielt");
    S.sig = {};
    window.scrollTo(0, 0);
    main.className = "sr sr-amtisch";
    const beiWeg = () => {
      S.tisch = null;
      S.raum = "";
      S.ueben = "";
      if (new URLSearchParams(window.location.search).has("tisch") || new URLSearchParams(window.location.search).has("ueben")) window.history.pushState(null, "", adresse(S.id));
      buehne();
    };
    if (S.ueben) {
      S.tisch = Tisch.oeffne({ wirt: main, ueben: true, spiel: S.ueben, beiWeg });
      if (S.tisch) S.tisch.raum = `ueben-${S.ueben}`;
      return;
    }
    S.tisch = Tisch.oeffne({
      wirt: main, raum: S.raum, beiWeg,
      bereich: {
        id: S.id,
        istLeitung: () => S.leitung,
        einladen: () => einladen(),
        neueRunde: (raum) => { const r = offeneRunde(); return r && r.raum !== raum ? { nr: r.nr, hin: () => zurRunde(r) } : null; },
      },
    });
    melden();
  }
  function zumTisch(raum) {
    if (S.raum === raum && S.tisch) return;
    window.history.pushState(null, "", adresse(S.id, { tisch: raum }));
    S.raum = raum;
    S.ueben = "";
    buehne();
  }
  function ueben(spiel) {
    window.history.pushState(null, "", adresse(S.id, { ueben: spiel }));
    S.raum = "";
    S.ueben = spiel;
    buehne();
  }
  window.addEventListener("popstate", () => {
    // «Zurück» mitten in der Partie: erst fragen, dann gehen.
    if (S.tisch?.laeuft() && S.raum && !new URLSearchParams(window.location.search).has("tisch")) {
      window.history.pushState(null, "", adresse(S.id, { tisch: S.raum }));
      S.tisch.gehen();
      return;
    }
    W.blaetterZu();
    gehe();
  });

  async function tischEroeffnen(spiel) {
    if (S.springt) return;
    S.springt = true;
    try {
      const raum = W.zufallsText(10);
      const name = Tisch.tischName(tischeHier().map((t) => t.name));
      const seit = W.TIMESTAMP();
      const aenderung = {
        [`tisch/${raum}/info`]: { spiel: spiel.id, bereich: S.id, name, erstellt: seit },
        [`tisch/${raum}/wahl`]: { regel: spiel.vorgabe, bots: 0 },
        [`bereich/${S.id}/tische/${raum}`]: { spiel: spiel.id, name, da: 1, leute: W.meinName().slice(0, 24), laeuft: false, seit },
      };
      if (S.leitung) { if (!await alsLeitung(aenderung)) return; } else await W.db().ref().update(aenderung);
      zumTisch(raum);
    } catch (fehler) {
      console.warn("Kein Tisch", fehler);
      W.meldung("Der Tisch liess sich nicht eröffnen. Versuch es gleich noch einmal.");
    } finally { S.springt = false; }
  }

  // ---------------------------------------------------------------------------
  // Die einfachen Ansichten: laden, ohne Link, Name, draussen
  // ---------------------------------------------------------------------------
  function rahmen(klasse, ...inhalt) {
    document.body.classList.remove("sr-spielt");
    S.sig = {};
    main.className = `sr ${klasse}`;
    main.replaceChildren(...inhalt);
  }
  function laden() {
    rahmen("sr-warten", el("p", "sr-text", "Spielrunde wird geladen …"));
  }
  function bildkarte(...inhalt) {
    const k = el("section", "sr-eintritt");
    k.append(el("div", "sr-eintritt-bild"));
    const innen = el("div", "sr-eintritt-innen");
    innen.append(...inhalt);
    k.append(innen);
    return k;
  }
  function tafel(titel, text, knoepfe = []) {
    const reihe = el("div", "sr-reihe ist-mitte");
    knoepfe.forEach(([t, tun], i) => reihe.append(knopf(t, i ? "ist-still" : "ist-voll", tun)));
    rahmen("sr-allein", bildkarte(el("h1", "", titel), el("p", "sr-text", text), ...(knoepfe.length ? [reihe] : [])));
  }
  function ohneLink() {
    document.title = "Spielrunde · arcade";
    const runden = meineRunden();
    if (!runden.length) { tafel("Spielrunde", "Zugang nur über den Einladungslink."); return; }
    const liste = el("div", "sr-menue");
    runden.forEach((r) => {
      const k = el("button", "sr-menuepunkt");
      k.type = "button";
      k.append(bild("leute"), el("span", "", r.name || "Spielrunde"));
      k.addEventListener("click", () => { window.history.pushState(null, "", adresse(r.id)); gehe(); });
      liste.append(k);
    });
    rahmen("sr-allein", bildkarte(el("h1", "", "Deine Spielrunden"), liste));
  }
  function nameFragen() {
    const form = el("form", "sr-nameform");
    const feld = el("input", "sr-eingabe");
    feld.type = "text";
    feld.maxLength = 24;
    feld.placeholder = "Dein Name";
    feld.autocomplete = "given-name";
    feld.setAttribute("aria-label", "Dein Name");
    feld.enterKeyHint = "go";
    const hinweis = el("p", "sr-text ist-leise");
    hinweis.hidden = true;
    const los = knopf("Mitspielen", "ist-voll ist-gross");
    los.type = "submit";
    form.append(feld, hinweis, los);
    let gewarnt = "";
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = feld.value.replace(/\s+/g, " ").trim();
      if (!name) { feld.focus(); return; }
      const gleich = Object.entries(leute()).some(([k, p]) => k !== ICH() && p.name.toLocaleLowerCase("de") === name.toLocaleLowerCase("de"));
      if (gleich && gewarnt !== name) {
        gewarnt = name;
        hinweis.textContent = `${name} ist schon dabei. Bist du das, tippe noch einmal. Sonst wähle einen anderen Namen.`;
        hinweis.hidden = false;
        return;
      }
      mini()?.setzeName?.(name);
      hinein();
    });
    rahmen("sr-allein", bildkarte(
      el("h1", "", info().name),
      el("p", "sr-text", info().text || "Unter welchem Namen spielst du?"),
      form,
    ));
  }

  // ---------------------------------------------------------------------------
  // Die Spielrunde selbst
  // ---------------------------------------------------------------------------
  const TEILE = ["kopf", "runde", "leitung", "tische", "spiele", "leute", "rang"];
  function zeichne(neu = false) {
    if (S.tisch || S.sperre || !S.gemeldet || !info()) return;
    if (neu || !main.classList.contains("sr-bereich")) {
      main.className = "sr sr-bereich";
      S.sig = {};
      S.teile = Object.fromEntries(TEILE.map((t) => [t, el("section", `sr-teil sr-teil-${t}`)]));
      const links = el("div", "sr-spalte");
      const rechts = el("div", "sr-spalte");
      links.append(S.teile.runde, S.teile.leitung, S.teile.tische, S.teile.spiele);
      rechts.append(S.teile.leute, S.teile.rang);
      const spalten = el("div", "sr-spalten");
      spalten.append(links, rechts);
      main.replaceChildren(S.teile.kopf, spalten);
    }
    // Jeder Teil wird nur neu gebaut, wenn sich an ihm etwas geändert hat.
    const teil = (name, sig, bauen) => {
      const s = JSON.stringify(sig);
      if (S.sig[name] === s) return;
      S.sig[name] = s;
      const inhalt = bauen();
      S.teile[name].replaceChildren(...[].concat(inhalt || []).filter(Boolean));
      S.teile[name].hidden = !inhalt;
    };
    const i = info();
    const da = daSind();
    const tische = tischeHier();
    // Die Farben hängen daran, wer vor wem gekommen ist, und das kann sich in
    // den ersten Augenblicken noch verschieben.
    const farben = Object.keys(leute()).map((k) => W.farbeVon(k));
    teil("kopf", [i.name, i.text, da.length], () => {
      const innen = el("div", "sr-kopftext");
      innen.append(el("h1", "", i.name));
      if (i.text) innen.append(el("p", "", i.text));
      const k = el("div", "sr-kopfbild");
      k.append(innen);
      return k;
    });
    teil("runde", [S.d.runde, tische.map((t) => [t.raum, t.laeuft]), Object.keys(S.d.ergebnis || {}).length, Boolean(i.offen)], () => {
      const teile = [];
      if (!i.offen) teile.push(hinweisKarte("Die Spielrunde ist gerade geschlossen", S.leitung ? "Es lassen sich keine neuen Tische eröffnen." : "Die Leitung öffnet sie, wenn es weitergeht. Üben geht trotzdem.", S.leitung ? ["Öffnen", () => alsLeitung({ [`bereich/${S.id}/info/offen`]: true })] : null));
      const r = S.d.runde;
      const meiner = r?.sitze?.[ICH()];
      const fertig = Object.values(S.d.ergebnis || {}).some((e) => e?.raum === meiner);
      const t = fertig ? null : tische.find((x) => x.raum === meiner);
      if (t) teile.push(hinweisKarte(`Du gehörst an ${t.name}`, `${Tisch.spielVon(t.spiel)?.titel || ""}${t.laeuft ? " – die Partie läuft" : ""}`, ["Hinsetzen", () => zumTisch(t.raum)]));
      return teile.length ? teile : null;
    });
    teil("leitung", [S.leitung, da.length, Object.keys(leute()).length, i.offen], () => (S.leitung ? leitungsKarte(da) : null));
    teil("tische", tische.map((t) => [t.raum, t.da, t.leute, t.laeuft]), () => {
      if (!tische.length) return null;
      const liste = el("div", "sr-tischliste");
      tische.forEach((t) => liste.append(tischZeile(t)));
      return [el("h2", "", "Tische"), liste];
    });
    teil("spiele", [i.spiele, darfTisch(), i.offen, tische.length > 0], () => {
      const liste = el("div", "sr-spielkarten");
      spieleHier().forEach((s) => liste.append(spielKarte(s)));
      return [el("h2", "", darfTisch() ? "Neuen Tisch eröffnen" : "Die Spiele"), liste];
    });
    teil("leute", [alleLeute(), farben, S.leitung, tische.map((t) => t.raum + t.name)], () => {
      const namenTisch = Object.fromEntries(tische.map((t) => [t.raum, t.name]));
      const liste = el("div", "sr-leute");
      alleLeute().forEach((p) => {
        const ich = p.k === ICH();
        const z = el(ich ? "button" : "div", `sr-person${p.online ? "" : " ist-fort"}${ich ? " bin-ich" : ""}`);
        if (ich) { z.type = "button"; z.title = "Namen ändern"; z.addEventListener("click", nameAendern); }
        const t = el("span", "sr-person-name");
        t.append(el("span", "", p.n));
        if (p.online && namenTisch[p.tisch]) t.append(el("small", "", namenTisch[p.tisch]));
        else if (!p.online) t.append(el("small", "", "nicht da"));
        else if (ich) t.append(el("small", "", "das bist du"));
        z.append(W.kopf(p.k, p.n), t);
        if (ich) z.append(bild("stift"));
        liste.append(z);
      });
      const kopfZ = el("div", "sr-teilkopf");
      kopfZ.append(el("h2", "", da.length === 1 ? "Nur du bist da" : `${da.length} sind da`), knopf("Einladen", "ist-klein", () => einladen(), "teilen"));
      return [kopfZ, liste];
    });
    teil("rang", [S.d.ergebnis, i.rangAb, farben], () => rangliste());
  }
  // Ein Tisch, der verstummt, verschwindet nach einer Weile von selbst.
  window.setInterval(() => { if (S.geladen && !S.tisch) zeichne(); }, 15000);

  function hinweisKarte(titel, text, tat) {
    const k = el("div", "sr-karte sr-hinweis");
    const t = el("div");
    t.append(el("strong", "", titel), el("p", "sr-text", text));
    k.append(t);
    if (tat) k.append(knopf(tat[0], "ist-voll", tat[1]));
    return k;
  }
  function tischZeile(t) {
    const s = Tisch.spielVon(t.spiel);
    const k = el("button", `sr-tisch ist-${s?.art || "ts"}`);
    k.type = "button";
    const text = el("span", "sr-tisch-text");
    text.append(el("strong", "", `${s?.titel || "Tisch"} · ${t.name}`), el("span", "", t.leute));
    const voll = t.laeuft;
    k.append(el("span", "sr-tisch-bild"), text, el("span", `sr-marke${voll ? "" : " ist-offen"}`, voll ? "Zuschauen" : "Dazusetzen"));
    k.addEventListener("click", () => zumTisch(t.raum));
    return k;
  }
  function spielKarte(s) {
    const k = el("article", `sr-spiel ist-${s.art}`);
    const b = el("div", "sr-spiel-bild");
    b.append(el("h3", "", s.titel));
    const innen = el("div", "sr-spiel-innen");
    innen.append(el("p", "sr-text", s.kurz));
    const reihe = el("div", "sr-reihe");
    if (darfTisch()) reihe.append(knopf("Tisch eröffnen", "ist-voll", () => tischEroeffnen(s)));
    reihe.append(knopf("Üben", darfTisch() ? "ist-still" : "", () => ueben(s.id)), knopf("Regeln", "ist-still", () => Tisch.anleitungZeigen(s.id)));
    innen.append(reihe);
    k.append(b, innen);
    return k;
  }

  async function nameAendern() {
    const feld = el("input", "sr-eingabe");
    feld.type = "text";
    feld.maxLength = 24;
    feld.value = W.meinName();
    feld.setAttribute("aria-label", "Dein Name");
    feld.setAttribute("autofocus", "");
    const form = el("form", "sr-nameform");
    const los = knopf("Speichern", "ist-voll");
    los.type = "submit";
    form.append(feld, los);
    const b = W.blatt({ titel: "Dein Name", klasse: "ist-klein", inhalt: [form] });
    feld.focus();
    feld.select();
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = feld.value.replace(/\s+/g, " ").trim();
      if (!name) return;
      mini()?.setzeName?.(name);
      b.schliesse();
      melden();
    });
  }

  // -- Die Rangliste ---------------------------------------------------------------
  // Ein Punkt für jede Person, die man hinter sich lässt. So zählt ein Sieg in
  // einer grossen Runde mehr als einer zu zweit, und niemand verliert etwas,
  // weil er mitspielt. Der Computer zählt nicht.
  function rangRechnen() {
    const ab = Number(info()?.rangAb || 0);
    const je = new Map();
    const partien = Object.values(S.d?.ergebnis || {}).filter((e) => e?.liste && Number(e.ms) > ab);
    partien.forEach((e) => {
      const menschen = Object.values(e.liste).filter((x) => x?.k);
      if (menschen.length < 2) return;
      menschen.forEach((x) => {
        const m = je.get(x.k) || { k: x.k, n: leute()[x.k]?.name || x.n, punkte: 0, siege: 0, partien: 0 };
        m.partien += 1;
        const hinter = menschen.filter((y) => y.p > x.p).length;
        m.punkte += hinter;
        if (!menschen.some((y) => y.p < x.p)) m.siege += 1;
        je.set(x.k, m);
      });
    });
    const liste = [...je.values()].sort((a, b) => b.punkte - a.punkte || b.siege - a.siege || a.partien - b.partien || a.n.localeCompare(b.n, "de"));
    liste.forEach((m, i) => { const v = liste[i - 1]; m.platz = v && v.punkte === m.punkte && v.siege === m.siege ? v.platz : i + 1; });
    return { liste, partien: partien.sort((a, b) => b.ms - a.ms) };
  }
  function rangliste() {
    const { liste, partien } = rangRechnen();
    if (!liste.length) return null;
    const t = el("div", "sr-rang");
    const oben = el("div", "sr-rang-zeile ist-kopf");
    ["", "", "", "Partien", "Siege", "Punkte"].forEach((x) => oben.append(el("span", "", x)));
    t.append(oben);
    liste.forEach((m) => {
      const z = el("div", `sr-rang-zeile${m.k === ICH() ? " bin-ich" : ""}${m.platz === 1 ? " ist-erste" : ""}`);
      z.append(el("span", "sr-rang-platz", `${m.platz}.`), W.kopf(m.k, m.n), el("span", "sr-rang-name", m.n), el("span", "", m.partien), el("span", "", m.siege), el("b", "", m.punkte));
      t.append(z);
    });
    const letzte = el("details", "sr-letzte");
    letzte.append(el("summary", "", `Die letzten Partien`));
    partien.slice(0, 8).forEach((e) => {
      const reihe = Object.values(e.liste).sort((a, b) => a.p - b.p);
      const z = el("p", "sr-text");
      z.append(el("strong", "", `${Tisch.spielVon(e.spiel)?.titel || ""}: `), reihe.map((x) => `${x.p}. ${x.n}`).join("  "));
      letzte.append(z);
    });
    return [el("h2", "", "Rangliste"), t, el("p", "sr-text ist-leise", "Ein Punkt pro Person, die hinter dir liegt. Der Computer zählt nicht."), letzte];
  }

  // ---------------------------------------------------------------------------
  // Einladen und leiten
  // ---------------------------------------------------------------------------
  function linkFeld(url, { titel, text }) {
    const k = el("div", "sr-link");
    k.append(el("code", "", url.replace(/^https?:\/\//, "")), knopf("Schicken", "ist-voll", () => W.teilen({ titel, text, url }), "teilen"), knopf("Kopieren", "ist-still", () => W.kopiere(url)));
    return k;
  }
  function einladen() {
    const teile = [
      el("p", "sr-text", "Link für alle, die mitspielen. Name eingeben genügt, ein Konto braucht es nicht."),
      linkFeld(spielerLink(), { titel: info().name, text: `Einladung zur Spielrunde «${info().name}»:` }),
    ];
    if (S.leitung) {
      if (!info().aufnahme) teile.unshift(el("p", "sr-warnung", "Gerade kommt niemand neu dazu. In den Einstellungen kannst du das ändern."));
      const d = el("details", "sr-mehr");
      d.append(
        el("summary", "", "Die Leitung teilen"),
        el("p", "sr-text", "Wer diesen Link hat, kann alles, was du hier kannst: Einstellungen, Leute, Runden starten. Gib ihn nur gezielt weiter."),
        linkFeld(leitungsLink(), { titel: `${info().name} (Leitung)`, text: `Leitung der Spielrunde «${info().name}»:` }),
      );
      teile.push(d);
    }
    W.blatt({ titel: "Leute einladen", klasse: "ist-klein", inhalt: teile });
  }

  function leitungsKarte(da) {
    const k = el("div", "sr-karte sr-leitung");
    const kopfZ = el("div", "sr-leitung-kopf");
    kopfZ.append(bild("krone"), el("strong", "", "Du leitest diese Spielrunde"));
    const reihe = el("div", "sr-leitung-knoepfe");
    const start = knopf("Runde starten", "ist-voll ist-gross", () => rundePlanen(), "start");
    start.disabled = !info().offen;
    reihe.append(start, knopf("Einladen", "", () => einladen(), "teilen"), knopf("Leute", "", () => leuteVerwalten(), "leute"), knopf("Einstellungen", "", () => einstellungen(), "einstellen"));
    k.append(kopfZ, el("p", "sr-text", da.length < 2 ? "Noch ist niemand sonst da. Verschicke zuerst den Link." : `${da.length} Leute sind da. Beim Start kommen alle direkt an ihren Tisch.`), reihe);
    return k;
  }

  // Eine Runde für alle: Spiel, Länge, wer, an wie vielen Tischen.
  function rundePlanen() {
    const spiele = spieleHier();
    let spiel = spiele.find((s) => s.id === merke(S.id).spiel) || spiele[0];
    if (!spiel) return;
    let regel = spiel.vorgabe;
    let bots = 0;
    const dabei = new Set(daSind().map((p) => p.k));
    let bekannt = new Set(dabei);
    let anzahl = 0;
    let vonHand = false;
    let tische = [];
    const body = el("div", "sr-plan");
    const fuss = el("div", "sr-plan-fuss");
    const b = W.blatt({ titel: "Runde starten", klasse: "ist-breit", inhalt: [body, fuss], beiZu: () => window.clearInterval(uhr) });
    const nameVon = (k) => leute()[k]?.name || "?";
    const vorschlag = () => Math.max(1, Math.ceil(dabei.size / spiel.gut));
    const grenzen = () => ({ von: Math.max(1, Math.ceil(dabei.size / Tisch.MAX)), bis: Math.max(1, Math.floor(dabei.size / 2)) });
    function verteile() {
      const g = grenzen();
      if (!vonHand) anzahl = vorschlag();
      anzahl = Math.max(g.von, Math.min(g.bis, anzahl));
      const reihe = W.mischen([...dabei]);
      tische = Array.from({ length: anzahl }, () => []);
      reihe.forEach((k, i) => tische[i % anzahl].push(k));
    }
    function zeigePlan() {
      const rollte = body.scrollTop;
      body.replaceChildren();
      if (spiele.length > 1) {
        const f = el("div", "sr-feld");
        f.append(el("h3", "", "Spiel"), W.auswahl(spiele.map((s) => ({ wert: s.id, text: s.titel })), spiel.id, (id) => { spiel = Tisch.spielVon(id); regel = spiel.vorgabe; verteile(); zeigePlan(); }).knoten);
        body.append(f);
      }
      const f2 = el("div", "sr-feld");
      f2.append(el("h3", "", spiel.id === "tiefstapler" ? "Länge" : "Vorrat"), W.auswahl(spiel.regeln, regel, (r) => { regel = r; }).knoten);
      const f3 = el("div", "sr-feld");
      const wer = el("div", "sr-wer");
      alleLeute().forEach((p) => {
        const an = dabei.has(p.k);
        const k = el("button", `sr-werknopf${an ? " ist-an" : ""}${p.online ? "" : " ist-fort"}`);
        k.type = "button";
        k.setAttribute("aria-pressed", String(an));
        k.append(W.kopf(p.k, p.n), el("span", "", p.k === ICH() ? `${p.n} (du)` : p.n));
        k.addEventListener("click", () => { if (an) dabei.delete(p.k); else dabei.add(p.k); verteile(); zeigePlan(); });
        wer.append(k);
      });
      f3.append(el("h3", "", `Mitspieler (${dabei.size})`), wer);
      const g = grenzen();
      const f4 = el("div", "sr-feld ist-zeile");
      const t4 = el("div");
      t4.append(el("h3", "", "Tische"), el("p", "sr-text ist-leise", `Empfohlen: ${spiel.id === "tiefstapler" ? "3 bis 6" : "2 bis 5"} pro Tisch`));
      f4.append(t4, W.zaehler(anzahl, { von: g.von, bis: g.bis }, (n) => { vonHand = true; anzahl = n; verteile(); zeigePlan(); }).knoten);
      const f5 = el("div", "sr-feld ist-zeile");
      f5.append(el("h3", "", "Computer pro Tisch"), W.zaehler(bots, { von: 0, bis: 4 }, (n) => { bots = n; }).knoten);
      const vorschau = el("div", "sr-vorschau");
      tische.forEach((leuteHier, i) => {
        const k = el("div", `sr-vorschautisch ist-${spiel.art}`);
        k.append(el("strong", "", `Tisch ${i + 1}`));
        leuteHier.forEach((p) => {
          const c = el("button", "sr-vorschauperson");
          c.type = "button";
          c.append(W.kopf(p, nameVon(p)), el("span", "", nameVon(p)));
          if (tische.length > 1) {
            c.title = "An den nächsten Tisch setzen";
            c.addEventListener("click", () => {
              const neu = (i + 1) % tische.length;
              if (tische[neu].length >= Tisch.MAX) return;
              tische[i] = tische[i].filter((x) => x !== p);
              tische[neu].push(p);
              zeigePlan();
            });
          } else c.disabled = true;
          k.append(c);
        });
        if (leuteHier.length < 2) k.append(el("small", "", leuteHier.length ? "Der Computer spielt mit" : "leer"));
        vorschau.append(k);
      });
      body.append(f2, f3, f4, f5);
      if (tische.length > 1) {
        const kopfZ = el("div", "sr-teilkopf");
        kopfZ.append(el("h3", "", "Sitzordnung"), knopf("Neu mischen", "ist-klein ist-still", () => { verteile(); zeigePlan(); }, "mischen"));
        const f6 = el("div", "sr-feld");
        f6.append(kopfZ, el("p", "sr-text ist-leise", "Auf einen Namen tippen, um ihn an den nächsten Tisch zu setzen."), vorschau);
        body.append(f6);
      }
      body.scrollTop = rollte;
      const voll = tische.filter((t) => t.length).length;
      const los = knopf(dabei.size ? (voll > 1 ? `${voll} Tische starten` : "Runde starten") : "Niemand ausgewählt", "ist-voll ist-gross", () => starten(los), "start");
      los.disabled = !dabei.size;
      fuss.replaceChildren(los);
    }
    async function starten(k) {
      k.disabled = true;
      const jetzt = W.TIMESTAMP();
      const nr = Number(S.d?.runde?.nr || 0) + 1;
      const aenderung = {};
      const sitzeAlle = {};
      const namen = [];
      tische.filter((t) => t.length).forEach((t) => {
        const raum = W.zufallsText(10);
        const name = Tisch.tischName(namen);
        namen.push(name);
        const sitze = Tisch.sitzeAus(t.map((p) => ({ k: p, n: nameVon(p) })), bots);
        aenderung[`tisch/${raum}/info`] = { spiel: spiel.id, bereich: S.id, name, erstellt: jetzt };
        aenderung[`tisch/${raum}/wahl`] = { regel, bots };
        aenderung[`tisch/${raum}/partie`] = Tisch.partieNeu({ nr: 1, regel, sitze });
        aenderung[`bereich/${S.id}/tische/${raum}`] = { spiel: spiel.id, name, da: t.length, leute: t.map(nameVon).join(", ").slice(0, 300), laeuft: true, seit: jetzt };
        t.forEach((p) => { sitzeAlle[p] = raum; });
      });
      aenderung[`bereich/${S.id}/runde`] = { nr, spiel: spiel.id, regel, ms: jetzt, sitze: sitzeAlle };
      const ok = await alsLeitung(aenderung);
      if (!ok) { k.disabled = false; return; }
      merkeDazu(S.id, { spiel: spiel.id });
      b.schliesse();
      if (!sitzeAlle[ICH()]) W.meldung("Die Runde läuft.");
    }
    // Kommt jemand dazu, während die Leitung plant, ist er gleich dabei.
    const uhr = window.setInterval(() => {
      const neu = daSind().map((p) => p.k).filter((k) => !bekannt.has(k));
      if (!neu.length) return;
      neu.forEach((k) => { bekannt.add(k); dabei.add(k); });
      verteile();
      zeigePlan();
    }, 1000);
    verteile();
    zeigePlan();
  }

  function leuteVerwalten() {
    const body = el("div", "sr-verwalten");
    const b = W.blatt({ titel: "Leute", inhalt: [body] });
    let sig = "";
    const zeige = () => {
      const gesperrt = Object.entries(S.d?.gesperrt || {});
      const neu = JSON.stringify([alleLeute(), gesperrt, info().max, info().aufnahme]);
      if (neu === sig) return;
      sig = neu;
      body.replaceChildren(el("p", "sr-text", `${alleLeute().length} von höchstens ${info().max} Leuten. ${info().aufnahme ? "Wer den Link hat, kann dazukommen." : "Gerade kommt niemand neu dazu."}`));
      alleLeute().forEach((p) => {
        const z = el("div", "sr-person");
        const t = el("span", "sr-person-name");
        t.append(el("span", "", p.n), el("small", "", p.online ? "da" : "nicht da"));
        z.append(W.kopf(p.k, p.n), t);
        if (p.k !== ICH()) z.append(rund("weg", `${p.n} entfernen`, async () => {
          if (!await W.frage(`${p.n} entfernen?`, "Die Person kommt mit dem Link nicht mehr herein, bis du sie wieder zulässt.", { ja: "Entfernen", gefahr: true })) return;
          const aenderung = { [`bereich/${S.id}/gesperrt/${p.k}`]: p.n, [`bereich/${S.id}/leute/${p.k}`]: null };
          await alsLeitung(aenderung);
        }, "ist-still"));
        body.append(z);
      });
      if (gesperrt.length) {
        body.append(el("h3", "", "Nicht mehr dabei"));
        gesperrt.forEach(([k, n]) => {
          const z = el("div", "sr-person ist-fort");
          const t = el("span", "sr-person-name");
          t.append(el("span", "", n));
          z.append(W.kopf(k, n), t, knopf("Wieder zulassen", "ist-klein", () => alsLeitung({ [`bereich/${S.id}/gesperrt/${k}`]: null })));
          body.append(z);
        });
      }
      const reihe = el("div", "sr-reihe");
      reihe.append(knopf("Leute einladen", "ist-voll", () => { b.schliesse(); einladen(); }, "teilen"));
      body.append(reihe);
    };
    zeige();
    const uhr = window.setInterval(() => { if (!b.offen()) window.clearInterval(uhr); else zeige(); }, 600);
  }

  function einstellungen() {
    const i = info();
    const neu = { name: i.name, text: i.text || "", max: i.max, aufnahme: i.aufnahme, tische: i.tische, offen: i.offen, spiele: new Set(String(i.spiele).split(",")) };
    const feld = (titel, knoten, text = "") => { const f = el("div", "sr-feld"); f.append(el("h3", "", titel)); if (text) f.append(el("p", "sr-text ist-leise", text)); f.append(knoten); return f; };
    const name = el("input", "sr-eingabe");
    name.type = "text"; name.maxLength = 40; name.value = neu.name; name.setAttribute("aria-label", "Name der Spielrunde");
    const text = el("textarea", "sr-eingabe");
    text.maxLength = 240; text.rows = 2; text.value = neu.text; text.placeholder = "Zum Beispiel: Freitag, 20 Uhr"; text.setAttribute("aria-label", "Text");
    const max = el("div", "sr-feld ist-zeile");
    const tMax = el("div");
    tMax.append(el("h3", "", "Höchstens so viele Leute"));
    max.append(tMax, W.zaehler(neu.max, { von: 2, bis: 60 }, (n) => { neu.max = n; }).knoten);
    const spiele = el("div", "sr-schalterliste");
    Object.values(Tisch.SPIELE).forEach((s) => spiele.append(W.schalter(s.titel, neu.spiele.has(s.id), (an) => { if (an) neu.spiele.add(s.id); else neu.spiele.delete(s.id); }).knoten));
    const schalterL = el("div", "sr-schalterliste");
    schalterL.append(
      W.schalter("Neue Leute dürfen dazukommen", neu.aufnahme, (an) => { neu.aufnahme = an; }, "Aus: Nur wer schon dabei ist, kommt herein.").knoten,
      W.schalter("Alle dürfen Tische eröffnen", neu.tische === "alle", (an) => { neu.tische = an ? "alle" : "leitung"; }, "Aus: Nur du eröffnest Tische und startest Runden.").knoten,
      W.schalter("Spielrunde offen", neu.offen, (an) => { neu.offen = an; }, "Aus: Laufende Partien gehen zu Ende, neue beginnen nicht.").knoten,
    );
    const speichern = knopf("Speichern", "ist-voll ist-gross", async () => {
      const n = name.value.replace(/\s+/g, " ").trim();
      if (!n) { name.focus(); return; }
      const liste = Object.keys(Tisch.SPIELE).filter((s) => neu.spiele.has(s));
      if (!liste.length) { W.meldung("Mindestens ein Spiel muss dabei sein."); return; }
      const w = `bereich/${S.id}/info`;
      speichern.disabled = true;
      const ok = await alsLeitung({ [`${w}/name`]: n, [`${w}/text`]: text.value.trim(), [`${w}/max`]: neu.max, [`${w}/aufnahme`]: neu.aufnahme, [`${w}/tische`]: neu.tische, [`${w}/offen`]: neu.offen, [`${w}/spiele`]: liste.join(",") });
      speichern.disabled = false;
      if (ok) { b.schliesse(); W.meldung("Gespeichert."); }
    });
    const rang = knopf("Rangliste auf null setzen", "ist-still", async () => {
      if (!await W.frage("Rangliste auf null?", "Alle beginnen wieder bei null Punkten. Das lässt sich nicht zurücknehmen.", { ja: "Auf null setzen", gefahr: true })) return;
      if (await alsLeitung({ [`bereich/${S.id}/info/rangAb`]: W.TIMESTAMP() })) { b.schliesse(); W.meldung("Die Rangliste beginnt von vorn."); }
    });
    const fuss = el("div", "sr-plan-fuss");
    fuss.append(speichern);
    const body = el("div", "sr-plan");
    body.append(feld("Name", name), feld("Text", text, "Steht oben auf der Seite. Kann leer bleiben."), max, feld("Spiele", spiele), schalterL, rang);
    const b = W.blatt({ titel: "Einstellungen", klasse: "ist-breit", inhalt: [body, fuss] });
  }

  // ---------------------------------------------------------------------------
  // Los
  // ---------------------------------------------------------------------------
  // Mitten in einer Partie lädt sich die Seite nicht von selbst neu (pwa.js).
  window.LernappBusy = () => Boolean(S.tisch);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.gemeldet && !S.tisch) { melden(); zeichne(); } });
  // Wer die Seite schliesst, ist gleich weg – nicht erst, wenn die Leitung abreisst.
  window.addEventListener("pagehide", () => { try { if (S.gemeldet) ref(`leute/${ICH()}/online`).set(false); } catch { /* egal */ } });
  window.addEventListener("pageshow", (e) => { if (e.persisted && S.gemeldet) melden(); });

  // Für die Prüfungen (scripts/check-spielrunde.mjs).
  window.SpielrundeSeite = { stand: () => S, alsLeitung, rangRechnen };
  gehe();
})();
