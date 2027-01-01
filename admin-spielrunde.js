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
 * Die Daten liegen in der Realtime Database (database.rules.json: bereich,
 * bereichGeheim, bereichBeweis, tisch). Gefragt wird sie hier ohne eigenes
 * SDK, über REST mit dem Token der Anmeldung.
 */
(() => {
  "use strict";

  const TEST = window.__zweiTest || null;
  const DATENBANK = TEST?.emulator ? `http://${TEST.emulator}` : "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app";
  const SPIELE = "tiefstapler,zwoelferturm";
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

    let stand = null;      // [{ id, geheim, info, leute, da, partien }]
    let offen = "";
    async function laden() {
      if (!stand) liste.replaceChildren(el("p", "adm-hinweis", "Wird geladen..."));
      try {
        const [alle, geheim] = await Promise.all([db("bereich"), db("bereichGeheim")]);
        stand = Object.entries(alle || {}).filter(([, b]) => b?.info).map(([id, b]) => ({
          id,
          geheim: geheim?.[id] || "",
          info: b.info,
          leute: Object.keys(b.leute || {}).length,
          da: Object.values(b.leute || {}).filter((p) => p?.online).length,
          partien: Object.keys(b.ergebnis || {}).length,
        })).sort((a, b) => Number(b.info.erstellt) - Number(a.info.erstellt));
        zeichne();
      } catch (fehler) {
        stand = null;
        liste.replaceChildren(el("p", "adm-hinweis ist-fehler", `Die Spielrunden sind nicht zu haben: ${fehler.message}`));
      }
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
      detail.append(aktionen);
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
      if (!window.confirm(`«${s.info.name}» löschen, samt allen Tischen und der Rangliste? Das lässt sich nicht rückgängig machen.`)) return;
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
