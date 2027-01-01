/*
 * admin-spielrunde.js – Spielrunden anlegen (nur im Adminbereich).
 * ---------------------------------------------------------------------------
 * Eine Spielrunde ist ein geschlossener Bereich für eine Gruppe (spielrunde.js).
 * Anlegen und löschen kann sie nur der Admin. Danach gibt es zwei Links:
 *
 *   für die Leitung  /spielrunde?b=<id>#leitung=<geheimnis>   wer ihn hat,
 *                    führt die Spielrunde: Einstellungen, Leute, Runden
 *   für alle         /spielrunde?b=<id>                       nur mitspielen
 *
 * Mit dem Adminbereich hat keiner der beiden etwas zu tun.
 *
 * Darunter steht «Wer spielt»: wer gerade da ist, wer wie viele Partien gespielt
 * hat und wie sie ausgingen. Das liest nur, was die Tische ohnehin speichern
 * (bereich/<id>/ergebnis und tisch/<raum>/partie) – geschrieben wird dafür
 * nichts, und in der Spielrunde selbst taucht es nirgends auf.
 *
 * Die Daten liegen in der Realtime Database (database.rules.json: bereich,
 * bereichGeheim, bereichBeweis, tisch). Gefragt wird sie hier ohne eigenes
 * SDK, über REST mit dem Token der Anmeldung.
 */
(() => {
  "use strict";

  const TEST = window.__zweiTest || null;
  const DATENBANK = TEST?.emulator ? `http://${TEST.emulator}` : "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app";
  const SPIELE = "tiefstapler,zwoelferturm";
  const SPIEL_NAME = { tiefstapler: "Tiefstapler", zwoelferturm: "Zwölferturm" };
  const spielName = (id) => SPIEL_NAME[id] || id;
  const TAKT_MS = TEST?.takt || 30000;  // so oft schaut «Wer spielt» nach, solange es offen ist
  const TISCHE_MS = 5 * 60000;          // die Tische selten: Da stehen alle Züge mit drin
  const TISCH_FRISCH_MS = 90000;        // ein Tisch meldet sich alle 20 Sekunden
  const SEITE = 10;
  const ZEITEN = [["alles", "Alles"], ["monat", "30 Tage"], ["woche", "7 Tage"], ["heute", "Heute"]];
  const ID_ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const GEHEIM_ZEICHEN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

  function el(tag, klasse, text) {
    const k = document.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  }
  function knopf(text, klasse, beiKlick) {
    const k = el("button", `adm-knopf ${klasse}`, text);
    k.type = "button";
    k.addEventListener("click", beiKlick);
    return k;
  }
  // Gleich wahrscheinliche Zeichen: Was über das letzte volle Vielfache
  // hinausgeht, wird verworfen.
  function zufall(laenge, zeichen) {
    const grenze = 256 - (256 % zeichen.length);
    let text = "";
    while (text.length < laenge) {
      window.crypto.getRandomValues(new Uint8Array(laenge * 2)).forEach((b) => {
        if (b < grenze && text.length < laenge) text += zeichen[b % zeichen.length];
      });
    }
    return text;
  }
  const linkAlle = (id) => `${window.location.origin}/spielrunde?b=${id}`;
  const linkLeitung = (id, geheim) => `${linkAlle(id)}#leitung=${geheim}`;
  const tagText = (ms) => { try { return new Date(ms).toLocaleDateString("de-CH", { day: "numeric", month: "long", year: "numeric" }); } catch { return ""; } };
  const tagesAnfang = (ms, davor = 0) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - davor); return d.getTime(); };
  function wannText(ms, jetzt = Date.now()) {
    const d = new Date(ms);
    const uhr = d.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
    if (ms >= tagesAnfang(jetzt)) return `heute ${uhr}`;
    if (ms >= tagesAnfang(jetzt, 1)) return `gestern ${uhr}`;
    return `${d.toLocaleDateString("de-CH", { day: "numeric", month: "numeric", ...(jetzt - ms < 300 * 86400000 ? {} : { year: "numeric" }) })}, ${uhr}`;
  }
  // Was die Datenbank mit Nummern als Schlüssel liefert, ist einmal eine Liste
  // und einmal nicht.
  const werte = (x) => Object.values(x || {}).filter(Boolean);
  const zahlWort = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

  function baue({ nutzer, klappBlock }) {
    const bereich = klappBlock("spielrunden", "Spielrunden", "adm-spielrunden", { beimOeffnen: () => laden() });
    const { inhalt } = bereich;
    const meldung = el("p", "adm-meldung");
    const formWirt = el("div");
    const liste = el("div", "adm-turnier-liste");
    const neu = knopf("Neue Spielrunde", "adm-knopf-voll", () => formular());
    const oben = el("div", "adm-kopf-aktionen adm-werkzeug");
    oben.append(neu);
    inhalt.append(
      el("p", "adm-klein", "Ein geschlossener Bereich für eine Gruppe, mit den Kartenspielen Tiefstapler und Zwölferturm. Nirgends aufgeführt: Hinein führt nur der Link. Die Leitung kannst du jemandem übergeben."),
      oben, formWirt, meldung, liste,
    );
    const wer = baueWer();
    inhalt.append(wer.kasten);
    const sage = (text, art = "") => { meldung.textContent = text; meldung.className = `adm-meldung ${art}`.trim(); };

    async function db(pfad, { method = "GET", daten, frage = "" } = {}) {
      const token = await nutzer?.getIdToken?.();
      const teile = [token ? `auth=${encodeURIComponent(token)}` : "", TEST?.emulator ? "ns=games-a0cd4-default-rtdb" : "", frage].filter(Boolean);
      const antwort = await fetch(`${DATENBANK}/${pfad}.json?${teile.join("&")}`, {
        method, cache: "no-store", ...(daten === undefined ? {} : { body: JSON.stringify(daten) }),
      });
      const wert = await antwort.json().catch(() => null);
      if (!antwort.ok) {
        throw new Error(antwort.status === 401
          ? "Die Datenbank lässt das nicht zu. Sind die neuen Regeln schon veröffentlicht?"
          : `Die Datenbank antwortet nicht wie erwartet (${antwort.status}).`);
      }
      return wert;
    }

    let stand = null;      // [{ id, geheim, info, leute, da, partien, roh }]
    let tische = {};       // <raum> → der ganze Tisch, samt der letzten Partie
    let tischeMs = 0;
    let ladeNr = 0;
    let offen = "";
    // leise: das regelmässige Nachschauen. Es stört nicht, wenn es misslingt.
    async function laden({ leise = false } = {}) {
      ladeNr += 1;
      const nr = ladeNr;
      if (!stand) liste.replaceChildren(el("p", "adm-hinweis", "Wird geladen..."));
      try {
        const [alle, geheim] = await Promise.all([db("bereich"), db("bereichGeheim")]);
        const neuerTisch = werte(alle).some((b) => Object.keys(b.tische || {}).some((raum) => !tische[raum]));
        if (!leise || neuerTisch || Date.now() - tischeMs > TISCHE_MS) {
          const gelesen = await db("tisch");
          if (nr !== ladeNr) return;
          tische = gelesen || {};
          tischeMs = Date.now();
        }
        if (nr !== ladeNr) return;
        stand = Object.entries(alle || {}).filter(([, b]) => b?.info).map(([id, b]) => ({
          id,
          geheim: geheim?.[id] || "",
          info: b.info,
          leute: Object.keys(b.leute || {}).length,
          da: werte(b.leute).filter((p) => p.online).length,
          partien: Object.keys(b.ergebnis || {}).length,
          roh: b,
        })).sort((a, b) => Number(b.info.erstellt) - Number(a.info.erstellt));
        // Wer gerade einen Link markiert, dem wird er nicht weggenommen.
        if (!leise || !liste.contains(document.activeElement)) zeichne();
        wer.zeichne();
      } catch (fehler) {
        if (leise || nr !== ladeNr) return;
        stand = null;
        wer.kasten.hidden = true;
        liste.replaceChildren(el("p", "adm-hinweis ist-fehler", `Die Spielrunden sind nicht zu haben: ${fehler.message}`));
      }
    }
    const uhr = window.setInterval(() => {
      if (!bereich.block.isConnected) { window.clearInterval(uhr); return; }
      if (!inhalt.hidden && stand && document.visibilityState === "visible") laden({ leise: true });
    }, TAKT_MS);

    /*
     * Alles über die Partien, wie es die Datenbank hergibt. Zu Ende gespielte
     * stehen im Ergebnis. Von den übrigen kennt jeder Tisch nur die letzte:
     * Sie läuft noch, wurde abgebrochen, oder jemand spielte allein gegen
     * Computer (dafür schreibt der Tisch kein Ergebnis).
     */
    function partienAlle() {
      const liste = [];
      const fertig = new Set();
      const jetzt = Date.now();
      stand.forEach((s) => Object.entries(s.roh.ergebnis || {}).forEach(([eintrag, e]) => {
        fertig.add(eintrag);
        liste.push({
          s, spiel: e.spiel, ms: Number(e.ms) || 0, art: "fertig",
          leute: werte(e.liste).map((x) => ({ k: x.k || "", n: x.n, platz: Number(x.p), punkte: Number(x.z) })).sort((a, b) => a.platz - b.platz),
        });
      }));
      Object.entries(tische).forEach(([raum, t]) => {
        const s = stand.find((x) => x.id === t?.info?.bereich);
        if (!s || !t.partie || fertig.has(`${raum}-${t.partie.nr}`)) return;
        const leute = werte(t.partie.sitze).map((x) => ({ k: /^bot/.test(x.k) ? "" : x.k, n: x.n }));
        const da = s.roh.tische?.[raum];
        const laeuft = Boolean(da?.laeuft && da.da > 0 && jetzt - Number(da.seit || 0) < TISCH_FRISCH_MS);
        liste.push({ s, spiel: t.info.spiel, ms: Number(t.partie.ms) || 0, art: laeuft ? "laeuft" : leute.filter((x) => x.k).length < 2 ? "allein" : "abgebrochen", leute });
      });
      return liste.sort((a, b) => b.ms - a.ms);
    }

    // «Wer spielt»: Filter, wer gerade da ist, die Zahlen, die Leute, die Partien.
    function baueWer() {
      const kasten = el("section", "adm-aktiv-kasten adm-sr-wer");
      kasten.hidden = true;
      const sicht = { zeit: "alles", nur: "", person: "", mehr: SEITE };
      const filter = el("div", "adm-filter adm-sr-filter");
      const zeit = el("div", "adm-filter-tiers");
      zeit.setAttribute("role", "group");
      zeit.setAttribute("aria-label", "Welche Zeit");
      ZEITEN.forEach(([id, wort]) => {
        const k = knopf(wort, "adm-chip", () => { sicht.zeit = id; sicht.mehr = SEITE; zeichneWer(); });
        k.dataset.zeit = id;
        zeit.append(k);
      });
      const welche = el("select", "adm-feld adm-filter-wahl");
      welche.setAttribute("aria-label", "Welche Spielrunde");
      welche.addEventListener("change", () => { sicht.nur = welche.value; sicht.person = ""; sicht.mehr = SEITE; zeichneWer(); });
      filter.append(zeit, welche);
      const koerper = el("div", "adm-sr-koerper");
      kasten.append(el("h3", "adm-aktiv-ueber", "Wer spielt"), filter, koerper);

      const ab = () => ({ alles: 0, monat: tagesAnfang(Date.now(), 29), woche: tagesAnfang(Date.now(), 6), heute: tagesAnfang(Date.now()) })[sicht.zeit];

      function jetztDa(runden) {
        const zeilen = [];
        runden.forEach((s) => {
          const da = werte(s.roh.leute).filter((p) => p.online);
          const jeTisch = new Map();
          da.forEach((p) => {
            const raum = s.roh.tische?.[p.tisch] ? p.tisch : "";
            jeTisch.set(raum, [...(jeTisch.get(raum) || []), p.name]);
          });
          [...jeTisch].sort(([a], [b]) => Number(!a) - Number(!b)).forEach(([raum, namen]) => {
            const t = s.roh.tische?.[raum];
            zeilen.push([t ? `${t.name} · ${spielName(t.spiel)}${t.laeuft ? " · läuft" : ""}` : "In der Übersicht", namen.join(", "), runden.length > 1 ? s.info.name : ""]);
          });
        });
        if (!zeilen.length) return null;
        const teil = el("div", "adm-sr-da");
        const titel = el("h4", "adm-sr-titel adm-live-ueber");
        titel.append(el("span", "adm-aktiv-puls"), "Gerade da");
        const l = el("ul", "adm-sr-liste");
        zeilen.forEach(([wo, namen, runde]) => {
          const z = el("li", "adm-sr-zeile");
          z.append(el("strong", "", namen), el("span", "adm-sr-leise", [wo, runde].filter(Boolean).join(" · ")));
          l.append(z);
        });
        teil.append(titel, l);
        return teil;
      }

      const hatGespielt = (m) => Boolean(m.partien || m.ohne || m.laeuft);
      function rechne(runden, partien) {
        const leute = new Map();
        const person = (k, n) => {
          if (!leute.has(k)) leute.set(k, { k, n, da: false, partien: 0, siege: 0, ohne: 0, laeuft: false, je: {}, zuletzt: 0 });
          return leute.get(k);
        };
        runden.forEach((s) => Object.entries(s.roh.leute || {}).forEach(([k, p]) => { const m = person(k, p.name); m.n = p.name; m.da = m.da || Boolean(p.online); }));
        partien.forEach((p) => p.leute.filter((x) => x.k).forEach((x) => {
          const m = person(x.k, x.n);
          m.zuletzt = Math.max(m.zuletzt, p.ms);
          if (p.art === "laeuft") { m.laeuft = true; return; }
          if (p.art !== "fertig") { m.ohne += 1; return; }
          m.partien += 1;
          m.je[p.spiel] = (m.je[p.spiel] || 0) + 1;
          if (x.platz === 1) m.siege += 1;
        }));
        return [...leute.values()]
          .filter((m) => sicht.zeit === "alles" || hatGespielt(m) || m.da)
          .sort((a, b) => b.partien - a.partien || b.ohne - a.ohne || b.zuletzt - a.zuletzt || a.n.localeCompare(b.n, "de"));
      }

      function tabelle(leute) {
        const t = el("table", "adm-tabelle adm-sr-tabelle");
        const kopf = el("tr");
        [["Person"], ["Partien", "zahl"], ["Siege", "zahl"]].forEach(([wort, klasse = ""]) => kopf.append(el("th", klasse, wort)));
        const thead = el("thead");
        thead.append(kopf);
        const body = el("tbody");
        leute.forEach((m) => {
          const tr = el("tr", sicht.person === m.k ? "ist-gemerkt" : "");
          const td = el("td");
          const name = el("button", "adm-sr-person", m.n);
          name.type = "button";
          name.dataset.fokus = m.k;
          name.setAttribute("aria-pressed", String(sicht.person === m.k));
          name.title = "Nur die Partien dieser Person zeigen";
          name.addEventListener("click", () => { sicht.person = sicht.person === m.k ? "" : m.k; sicht.mehr = SEITE; zeichneWer(); });
          if (m.da) { const punkt = el("span", "adm-aktiv-puls"); punkt.title = "Gerade da"; name.prepend(punkt); }
          const unter = [...Object.entries(m.je).map(([spiel, n]) => `${spielName(spiel)} ${n}`), m.ohne ? `ohne Ergebnis ${m.ohne}` : ""].filter(Boolean).join(" · ");
          td.append(name);
          if (unter) td.append(el("span", "adm-sr-leise", unter));
          td.append(el("span", "adm-sr-leise", m.laeuft ? "spielt gerade" : m.zuletzt ? `zuletzt ${wannText(m.zuletzt)}` : "noch keine Partie"));
          tr.append(td, el("td", "zahl", m.partien), el("td", "zahl", m.siege));
          body.append(tr);
        });
        t.append(thead, body);
        const wirt = el("div", "adm-tabelle-wirt");
        wirt.append(t);
        return wirt;
      }

      const ART = { laeuft: "läuft", allein: "allein gegen Computer", abgebrochen: "nicht zu Ende gespielt" };
      function partieZeile(p, mitRunde) {
        const z = el("li", "adm-sr-zeile");
        const kopf = el("div", "adm-sr-partie-kopf");
        kopf.append(el("strong", "", spielName(p.spiel)));
        if (ART[p.art]) kopf.append(el("span", `adm-marke${p.art === "laeuft" ? " ist-laeuft" : ""}`, ART[p.art]));
        kopf.append(el("span", "adm-sr-leise adm-sr-wann", wannText(p.ms)));
        z.append(kopf, el("span", "", p.leute.map((x) => (x.platz ? `${x.platz}. ${x.n} (${x.punkte})` : x.n)).join(" · ")));
        if (mitRunde) z.append(el("span", "adm-sr-leise", p.s.info.name));
        return z;
      }

      function zeichneWer() {
        kasten.hidden = !stand?.length;
        if (!stand?.length) return;
        if (!stand.some((s) => s.id === sicht.nur)) sicht.nur = "";
        zeit.querySelectorAll("button").forEach((k) => k.setAttribute("aria-pressed", String(k.dataset.zeit === sicht.zeit)));
        welche.hidden = stand.length < 2;
        welche.replaceChildren(new Option("Alle Spielrunden", ""), ...stand.map((s) => new Option(s.info.name, s.id)));
        welche.value = sicht.nur;
        const fokus = koerper.contains(document.activeElement) ? document.activeElement.dataset.fokus : "";

        const runden = stand.filter((s) => !sicht.nur || s.id === sicht.nur);
        const partien = partienAlle().filter((p) => runden.includes(p.s) && p.ms >= ab());
        const leute = rechne(runden, partien);
        if (!leute.some((m) => m.k === sicht.person)) sicht.person = "";
        const fertig = partien.filter((p) => p.art === "fertig").length;
        const zahlen = el("div", "adm-aktiv-zahlen");
        [[fertig, "Partien"], [leute.filter(hatGespielt).length, "haben gespielt"], [partien.filter((p) => !["fertig", "laeuft"].includes(p.art)).length, "ohne Ergebnis"]].forEach(([n, wort]) => {
          const z = el("div", "adm-aktiv-zahl");
          z.append(el("strong", "", String(n)), el("span", "", wort));
          zahlen.append(z);
        });
        const teile = [jetztDa(runden), zahlen];
        if (leute.length) teile.push(tabelle(leute));
        else teile.push(el("p", "adm-hinweis", sicht.zeit === "alles" ? "Noch ist niemand dabei." : "In dieser Zeit hat niemand gespielt."));

        const meine = partien.filter((p) => !sicht.person || p.leute.some((x) => x.k === sicht.person));
        if (meine.length) {
          const teil = el("div");
          const kopf = el("div", "adm-aktiv-teilkopf");
          kopf.append(el("h4", "adm-sr-titel", sicht.person ? `Partien von ${leute.find((m) => m.k === sicht.person).n}` : "Letzte Partien"));
          if (sicht.person) { const alle = knopf("Alle zeigen", "adm-knopf-text", () => { sicht.person = ""; sicht.mehr = SEITE; zeichneWer(); }); alle.dataset.fokus = "alle"; kopf.append(alle); }
          const l = el("ul", "adm-sr-liste");
          l.append(...meine.slice(0, sicht.mehr).map((p) => partieZeile(p, runden.length > 1)));
          teil.append(kopf, l);
          if (meine.length > sicht.mehr) { const mehr = knopf(`Mehr zeigen (${meine.length - sicht.mehr})`, "adm-knopf-hell adm-aktiv-mehr", () => { sicht.mehr += SEITE * 2; zeichneWer(); }); mehr.dataset.fokus = "mehr"; teil.append(mehr); }
          teile.push(teil);
        }
        teile.push(el("p", "adm-klein", "Gezählt werden Partien mit mindestens zwei Leuten, die zu Ende gespielt wurden. In Klammern: die Punkte bei Tiefstapler, die übrigen Vorratskarten beim Zwölferturm. «Üben» bleibt auf dem Gerät und steht nicht hier."));
        koerper.replaceChildren(...teile.filter(Boolean));
        if (fokus) koerper.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`)?.focus({ preventScroll: true });
      }
      return { kasten, zeichne: zeichneWer };
    }

    function zeichne() {
      bereich.zahl.textContent = stand?.length ? String(stand.length) : "";
      liste.replaceChildren(...(stand?.length ? stand.map(karte) : [el("p", "adm-hinweis", "Noch keine Spielrunde.")]));
    }

    function linkTeil(titel, text, adresse, betreff) {
      const k = el("div", "adm-sr-link");
      const feld = el("input", "adm-feld");
      feld.readOnly = true;
      feld.value = adresse;
      feld.setAttribute("aria-label", titel);
      feld.addEventListener("focus", () => feld.select());
      const reihe = el("div", "adm-kopf-aktionen");
      if (navigator.share) reihe.append(knopf("Schicken", "adm-knopf-voll", () => { navigator.share({ title: betreff, text: `${betreff}:`, url: adresse }).catch(() => {}); }));
      const kopieren = knopf("Kopieren", "adm-knopf-hell", async () => {
        try {
          await navigator.clipboard.writeText(adresse);
          kopieren.textContent = "Kopiert";
          window.setTimeout(() => { kopieren.textContent = "Kopieren"; }, 2000);
        } catch { feld.focus(); feld.select(); }
      });
      reihe.append(kopieren);
      k.append(el("strong", "", titel), el("p", "adm-klein", text), feld, reihe);
      return k;
    }

    function karte(s) {
      const auf = offen === s.id;
      const k = el("article", `adm-turnier${auf ? " ist-offen" : ""}`);
      const wahl = el("button", "adm-turnier-wahl");
      wahl.type = "button";
      wahl.setAttribute("aria-expanded", String(auf));
      const kopf = el("span", "adm-turnier-kopf");
      kopf.append(el("strong", "adm-turnier-name", s.info.name), el("span", "adm-marke", s.info.offen ? "offen" : "geschlossen"));
      if (s.da) kopf.append(el("span", "adm-marke ist-laeuft", `${s.da} gerade da`));
      wahl.append(kopf, el("span", "adm-turnier-stand", `${zahlWort(s.leute, "Person", "Personen")} · ${zahlWort(s.partien, "Partie", "Partien")} · angelegt am ${tagText(Number(s.info.erstellt))}`));
      wahl.addEventListener("click", () => { offen = auf ? "" : s.id; zeichne(); });
      k.append(wahl);
      if (!auf) return k;
      const detail = el("div", "adm-turnier-detail");
      detail.append(
        linkTeil("Link für die Leitung", "Für die Person, die die Spielrunde führt: Einstellungen ändern, Leute einladen und entfernen, Runden starten. Wer diesen Link hat, hat diese Rechte.", linkLeitung(s.id, s.geheim), `Leitung der Spielrunde «${s.info.name}»`),
        linkTeil("Link für alle", "Nur mitspielen. Die Leitung findet ihn auch in der Spielrunde selbst.", linkAlle(s.id), `Einladung zur Spielrunde «${s.info.name}»`),
      );
      const aktionen = el("div", "adm-kopf-aktionen");
      const oeffnen = el("a", "adm-knopf adm-knopf-klein", "Selbst öffnen");
      oeffnen.href = linkLeitung(s.id, s.geheim);
      aktionen.append(
        oeffnen,
        knopf("Leitungs-Link erneuern", "adm-knopf-klein", () => erneuern(s)),
        knopf("Löschen", "adm-knopf-weg", () => loesche(s)),
      );
      detail.append(aktionen, el("p", "adm-klein", "«Selbst öffnen» setzt dich wirklich in die Spielrunde: Die anderen sehen dort deinen Namen. «Wer spielt» weiter unten liest nur, davon sieht dort niemand etwas."));
      k.append(detail);
      return k;
    }

    function formular() {
      const f = el("form", "adm-turnier-form adm-sr-form");
      f.append(el("h3", "", "Neue Spielrunde"));
      const zeile = (wort, feld) => {
        const z = el("label", "adm-zeile");
        z.append(el("span", "adm-zeile-wort", wort), feld);
        f.append(z);
        return feld;
      };
      const name = zeile("Name", el("input", "adm-feld"));
      name.maxLength = 40;
      name.required = true;
      name.placeholder = "Zum Beispiel: Kartenrunde";
      const text = zeile("Text, freiwillig", el("input", "adm-feld"));
      text.maxLength = 240;
      text.placeholder = "Zum Beispiel: Freitag, 20 Uhr";
      const max = zeile("Höchstzahl Leute", el("input", "adm-feld adm-feld-schmal"));
      max.type = "number";
      max.min = "2";
      max.max = "60";
      max.value = "12";
      f.append(el("p", "adm-klein", "Alles davon kann die Leitung später selbst ändern."));
      const reihe = el("div", "adm-kopf-aktionen");
      const los = knopf("Anlegen", "adm-knopf-voll", () => {});
      los.type = "submit";
      const zu = () => { formWirt.replaceChildren(); neu.hidden = false; };
      reihe.append(los, knopf("Abbrechen", "adm-knopf-still", zu));
      f.append(reihe);
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const wie = name.value.replace(/\s+/g, " ").trim();
        if (!wie) { name.focus(); return; }
        los.disabled = true;
        const id = zufall(10, ID_ZEICHEN);
        try {
          await db("", { method: "PATCH", daten: {
            [`bereich/${id}/info`]: {
              name: wie, text: text.value.trim(), erstellt: Date.now(),
              max: Math.max(2, Math.min(60, Math.round(Number(max.value)) || 12)),
              spiele: SPIELE, aufnahme: true, tische: "alle", offen: true,
            },
            [`bereichGeheim/${id}`]: zufall(24, GEHEIM_ZEICHEN),
          } });
          offen = id;
          zu();
          sage(`«${wie}» ist angelegt. Schick den ersten Link der Person, die leiten soll.`, "ist-gut");
          await laden();
        } catch (fehler) {
          los.disabled = false;
          sage(fehler.message, "ist-fehler");
        }
      });
      neu.hidden = true;
      sage("");
      formWirt.replaceChildren(f);
      name.focus();
    }

    async function erneuern(s) {
      if (!window.confirm(`Einen neuen Leitungs-Link für «${s.info.name}» machen? Der alte gilt dann nicht mehr, auch nicht auf Geräten, die ihn schon geöffnet haben.`)) return;
      try {
        await db("", { method: "PATCH", daten: { [`bereichGeheim/${s.id}`]: zufall(24, GEHEIM_ZEICHEN), [`bereichBeweis/${s.id}`]: null } });
        sage("Der Leitungs-Link ist neu. Der alte gilt nicht mehr.", "ist-gut");
      } catch (fehler) { sage(fehler.message, "ist-fehler"); }
      await laden();
    }

    async function loesche(s) {
      if (!window.confirm(`«${s.info.name}» löschen, samt allen Tischen, der Rangliste und ihren Zahlen unter «Wer spielt»? Das lässt sich nicht rückgängig machen.`)) return;
      try {
        const tische = await db("tisch", { frage: `orderBy=${encodeURIComponent('"info/bereich"')}&equalTo=${encodeURIComponent(`"${s.id}"`)}` });
        const weg = { [`bereich/${s.id}`]: null, [`bereichGeheim/${s.id}`]: null, [`bereichBeweis/${s.id}`]: null };
        Object.keys(tische || {}).forEach((raum) => { weg[`tisch/${raum}`] = null; });
        await db("", { method: "PATCH", daten: weg });
        sage(`«${s.info.name}» ist gelöscht.`, "ist-gut");
      } catch (fehler) { sage(fehler.message, "ist-fehler"); }
      await laden();
    }

    if (!inhalt.hidden) laden();
    return bereich;
  }

  window.AdminSpielrunde = { baue };
})();
