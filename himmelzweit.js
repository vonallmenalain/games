/*
 * himmelzweit.js – «Himmelmagie» zu zweit, an zwei Tablets.
 * ---------------------------------------------------------------------------
 * Eröffnen, beitreten, Code und Namen macht zwei.js – wie bei jedem Spiel im
 * Bereich «Zu zweit». Tierwahl, Magien und der Flug kommen von Himmelmagie selbst
 * (himmelszauber.js, himmelszauber-flug.js). Hier steht, was die zwei Tablets
 * miteinander ausmachen.
 *
 * Der Ablauf sind Züge (mit Punkt getrennt), und beide rechnen daraus dasselbe
 * (lage):
 *   H<sitz>,<geschafft>,<himmel>,<stufe>   Hallo: was auf diesem Tablet schon
 *                                  geschafft ist – geht von selbst (auto)
 *   B<sitz>,<tier>,<mähne>,<schweif>,<leder>,<sattel>,<zaum>,<reiter>,<magie>,<magie>
 *                                  bereit, mit diesem Tier und diesen Magien
 *   U<sitz>                        doch noch nicht bereit
 *   S<stufe>                       die Stufe; wer zuletzt tippt, hat sie gewählt
 *   G<flug>                        das Ziel ist erreicht: Beide feiern
 *   W<flug>                        hier weiterfliegen
 *   E<flug>,<punkte>               beide sitzen in der Blase: Schluss (sagt a)
 *   N<flug>,<stufe>                noch ein Flug, mit denselben Tieren
 *   Z<flug>                        zurück zur Auswahl, beide
 * Sind beide bereit, beginnt der Flug. Offen ist jede Stufe, die eines der
 * beiden Kinder schon fliegen darf.
 *
 * Während des Flugs schreibt jedes Tablet, wo sein Tier ist und was es tut:
 * partie/<raum>/live/<flug>-1 (a) und <flug>-2 (b), nur Ziffern mit Trennern
 * (database.rules.json). Bleibt das andere still, wartet der Himmel – und nach
 * ein paar Sekunden steht da, wie es weitergeht.
 */
(() => {
  "use strict";

  const Z = window.LernappZwei;
  const F = window.HimmelFlug;
  const B = window.HimmelBild;
  if (!Z || !F || !B || document.body?.dataset?.page !== "himmelzweit") return;

  const SENDEN_MS = 70;     // so oft geht der Stand hinaus
  const PULS_MS = 500;      // so oft, wenn der Himmel steht
  const STILL_MS = 2600;    // so lange still: Der Himmel wartet
  const FEHLT_MS = 4500;    // so lange still: «Wo ist das andere Tablet?»
  const ANFANG_MS = 12000;  // am Anfang darf es länger dauern, es lädt noch Bilder

  // --- Die Regeln -------------------------------------------------------------------
  const TIERE = Object.keys(B.TIERE);
  const HAARE = B.HAARE.map((h) => h.id);
  const LEDER = B.LEDER.map((l) => l.id);
  const MAGIEN = F.MAGIEN.map((m) => m.id);
  const andere = (sitz) => (sitz === "a" ? "b" : "a");
  const offen = (l) => Math.min(F.STUFEN.length, Math.max(l.geschafft, l.da.a?.geschafft || 0, l.da.b?.geschafft || 0) + 1);
  const leer = () => ({ phase: "wahl", da: { a: null, b: null }, bereit: { a: null, b: null }, stufe: 0, geschafft: 0, nr: 0, flug: null, punkte: 0 });

  function abheben(l, stufe) {
    l.nr += 1; l.phase = "flug"; l.punkte = 0; l.stufe = stufe;
    l.flug = { stufe, himmel: l.da.a?.himmel || l.da.b?.himmel || stufe, gefeiert: false };
  }
  // Ein Zug auf eine Lage. false: Er passt gerade nicht – dann ändert er nichts.
  // sitz: wer ihn macht (beim Nachrechnen egal, da steht er schon fest).
  function tun(l, zug, sitz = null) {
    const art = zug[0]; const z = zug.slice(1).split(",");
    if ("HBU".includes(art)) {
      const s = z.shift();
      if (l.phase !== "wahl" || !["a", "b"].includes(s) || (sitz && s !== sitz)) return false;
      const n = z.map(Number);
      if (n.some((q) => !Number.isInteger(q) || q < 0)) return false;
      if (art === "H") {
        const [geschafft, himmel, stufe] = n;
        if (n.length !== 3 || l.da[s] || geschafft > F.STUFEN.length || himmel > F.HIMMEL.length || stufe < 1 || stufe > F.STUFEN.length) return false;
        l.da[s] = { geschafft, himmel };
        if (!l.stufe) l.stufe = Math.min(stufe, offen(l));
        return true;
      }
      if (art === "U") { if (!l.bereit[s]) return false; l.bereit[s] = null; return true; }
      const [tier, maehne, schweif, leder, sattel, zaum, reiter, m1, m2] = n;
      if (n.length !== 9 || !l.da[s] || l.bereit[s] || !TIERE[tier] || !HAARE[maehne] || !HAARE[schweif] || !LEDER[leder] || sattel > 1 || zaum > 1 || (reiter && !B.REITER[reiter]) || !MAGIEN[m1] || !MAGIEN[m2] || m1 === m2) return false;
      l.bereit[s] = { tier: TIERE[tier], look: { maehne: HAARE[maehne], schweif: HAARE[schweif], leder: LEDER[leder], sattel: Boolean(sattel), zaum: Boolean(zaum), reiter }, magien: [MAGIEN[m1], MAGIEN[m2]] };
      if (l.bereit.a && l.bereit.b) abheben(l, l.stufe);
      return true;
    }
    const n = z.map(Number);
    if (n.some((q) => !Number.isInteger(q) || q < 0)) return false;
    if (art === "S") {
      if (l.phase !== "wahl" || n.length !== 1 || n[0] < 1 || n[0] > offen(l) || n[0] === l.stufe) return false;
      l.stufe = n[0]; return true;
    }
    if (!"GWENZ".includes(art) || l.phase === "wahl" || n[0] !== l.nr || n.length !== ("EN".includes(art) ? 2 : 1)) return false;
    if (art === "G") {
      if (l.phase !== "flug" || l.flug.gefeiert) return false;
      l.phase = "ziel"; l.flug.gefeiert = true; l.geschafft = Math.max(l.geschafft, l.flug.stufe); return true;
    }
    if (art === "W") { if (l.phase !== "ziel") return false; l.phase = "flug"; return true; }
    if (art === "E") { if (l.phase === "ende" || (sitz && sitz !== "a")) return false; l.phase = "ende"; l.punkte = n[1]; return true; }
    if (art === "N") {
      if ((l.phase === "flug" && !l.flug.gefeiert) || n[1] < 1 || n[1] > offen(l)) return false;
      abheben(l, n[1]); return true;
    }
    l.phase = "wahl"; l.flug = null; l.bereit = { a: null, b: null };
    return true;
  }
  function lage(zuege) {
    const l = leer();
    for (const zug of zuege) if (zug) tun(l, zug);
    return { ...l, stufe: l.stufe || 1, offen: offen(l), dran: "beide", ende: null };
  }
  const darf = (l, zug, sitz) => tun(JSON.parse(JSON.stringify(l)), String(zug), sitz);

  // Wer da fliegt. Sehen beide Tiere gleich aus, bekommt das von b anderes Haar.
  function spielerVon(l, namen) {
    const { a, b } = l.bereit;
    const zweites = { ...b, look: { ...b.look } };
    if (a.tier === b.tier && a.look.maehne === b.look.maehne) { const n = HAARE[(HAARE.indexOf(b.look.maehne) + 3) % HAARE.length]; zweites.look.maehne = n; zweites.look.schweif = n; }
    return [{ ...a, name: namen.a }, { ...zweites, name: namen.b }];
  }

  // Was dieses Tablet schon geschafft hat, steht im Spielstand von Himmelmagie.
  function auto(l, sitz) {
    if (l.phase !== "wahl" || l.da[sitz]) return null;
    const alt = window.LernappKids?.readJSON?.("himmelszauber-v1", null) || {};
    const zahl = (n, min, max) => Math.max(min, Math.min(max, Math.floor(Number(n)) || 0));
    const geschafft = zahl(alt.geschafft, 0, F.STUFEN.length);
    return `H${sitz},${geschafft},${geschafft >= 3 ? zahl(alt.himmel, 0, F.HIMMEL.length) : 0},${zahl(alt.stufe, 1, Math.min(F.STUFEN.length, geschafft + 1))}`;
  }

  // --- Zahlen für die Leitung -----------------------------------------------------------
  // Reihen aus ganzen Zahlen, nur mit den Zeichen, die die Datenbank erlaubt:
  // «;» zwischen den Reihen, «,» zwischen den Zahlen, eine 0 davor heisst minus.
  const packe = (reihen) => reihen.map((r) => r.map((n) => { const g = Number.isFinite(n) ? Math.round(n) : 0; return g < 0 ? `0${-g}` : String(Math.abs(g)); }).join(",")).join(";");
  const entpacke = (text) => text.split(";").map((r) => r.split(",").map((n) => (n.length > 1 && n[0] === "0" ? -Number(n.slice(1)) : Number(n))));

  // --- Die Bühne -------------------------------------------------------------------------
  function brett({ zug, ruhig }) {
    const wurzel = Z.el("div", "hmz hmz-zu-zweit");
    let bild = null; let spiel = null; let warDa = false;
    const l = () => bild.lage; const ich = () => bild.ich; const dort = () => andere(bild.ich); const nameDort = () => bild.namen[dort()];

    const chip = Z.el("p", "hmz-partner");
    chip.setAttribute("aria-live", "polite");
    const netz = {
      chip, frisch: null,
      stufe: () => l().stufe, offen: () => l().offen,
      himmel: (stufe) => l().da.a?.himmel || l().da.b?.himmel || stufe,
      stufeWaehlen: (n) => { if (n !== l().stufe) zug(`S${n}`); },
      fertig() {
        const { Z: stand } = spiel; const k = spiel.look();
        zug(`B${ich()},${[TIERE.indexOf(stand.tier), HAARE.indexOf(k.maehne), HAARE.indexOf(k.schweif), LEDER.indexOf(k.leder), Number(k.sattel), Number(k.zaum), k.reiter, ...stand.magien.map((m) => MAGIEN.indexOf(m))].join(",")}`);
      },
      ziel: () => dringend(`G${l().nr}`), ende: (p) => zug(`E${l().nr},${p}`),
      weiterfliegen: () => zug(`W${l().nr}`), nochmal: (stufe) => zug(`N${l().nr},${stufe}`), zurueck: () => zug(`Z${l().nr}`),
      fliegt: (seite) => { if (leitung) { leitung.seite = seite; phaseZeigen(); } else seite.flug.stop(); },
    };
    // Ein Zug, auf den beide warten: Ging er nicht hinaus, geht er nochmals.
    function dringend(z, mal = 0) {
      if (!wurzel.isConnected || !darf(l(), z, ich()) || mal > 20) return;
      zug(z);
      window.setTimeout(() => dringend(z, mal + 1), 2500);
    }

    // --- Auswahl ---
    function chipZeigen() {
      const bereit = Boolean(l().bereit[dort()]); const weg = bild.weg[dort()];
      const wort = weg ? `${nameDort()} ist gerade weg` : bereit ? `${nameDort()} ist bereit!` : `${nameDort()} sucht aus …`;
      if (chip.textContent === wort) return;
      chip.textContent = wort;
      chip.classList.toggle("ist-bereit", bereit && !weg); chip.classList.toggle("ist-weg", weg);
      if (bereit && !weg && l().phase === "wahl") B.klang("gutgemacht");
    }
    const allein = (klasse = "") => spiel.knopf(klasse, "Allein fliegen", null, () => { B.klang("tipp"); spiel.zuSeite("himmelszauber"); });
    // Bereit: Das eigene Tier fliegt schon einmal vor, neben ihm ist noch Platz.
    function warten() {
      const { el } = spiel; const b = l().bereit[ich()]; const c = el("canvas", "hmz-tier-bild"); let frames = null;
      const wort = el("b", ""); const raus = allein("hmz-klein"); raus.hidden = true;
      spiel.zeige("warten", [
        el("header", "hmz-kopf", [el("i", "hmz-kopf-platz"), el("h1", "hmz-titel", "Gleich geht's los!"), chip]),
        el("div", "hmz-tiere hmz-warteplatz", [
          el("div", "hmz-tier", [c, el("span", "hmz-tier-name", spiel.name(b.tier) || B.TIERE[b.tier])]),
          el("div", "hmz-wartet", [el("span", "hmz-punkte3", [el("i"), el("i"), el("i")]), wort]),
        ]),
        el("div", "hmz-warte-knoepfe", [spiel.knopf("", "Ändern", "stift", () => { B.klang("tipp"); zug(`U${ich()}`); }), raus]),
      ]);
      netz.frisch = () => { const weg = bild.weg[dort()]; wort.textContent = weg ? `${nameDort()} ist gerade weg. Wir warten noch.` : `${nameDort()} sucht noch aus.`; raus.hidden = !weg; };
      netz.frisch();
      B.sprich(300, "warten");
      spiel.schwebeTier(c, b.tier, b.look).then((f) => { frames = f; });
      spiel.lebendig((t) => { if (!frames) return; const [x, w, h] = spiel.flaeche(c, 760); x.clearRect(0, 0, w, h); spiel.schwebenMalen(x, w, h, frames, t, 0); });
    }

    // --- Der Flug und die Leitung ---
    let leitung = null;
    const wartet = Z.el("div", "hmz-moment"); const wartetWort = Z.el("span"); wartet.append(Z.el("i"), wartetWort); wartet.hidden = true;
    let fehlt = null;
    function leitungAn() {
      const nr = l().nr; const kanal = Z.live(bild.raum); const nummer = { a: 1, b: 2 };
      const L = { nr, seite: null, kanal, stueck: `${nr}-${nummer[ich()]}`, gehoert: 0, neu: [], anfang: performance.now(), gesendet: 0, takt: 0, unterwegs: 0, ab: null, uhr: 0, steht: 0 };
      L.ab = kanal?.hoere(`${nr}-${nummer[dort()]}`, (text) => {
        if (!text) return;
        const [, ...reihen] = entpacke(text);
        L.gehoert = performance.now();
        if (L.seite) hoeren(L, reihen); else L.neu = [reihen]; // die Bilder laden noch
      });
      L.uhr = window.setInterval(() => takt(L), SENDEN_MS);
      return L;
    }
    function hoeren(L, reihen) {
      try { L.seite.flug.hoeren(reihen); } catch (fehler) { if (!L.fehler) console.error("Himmelmagie: Nachricht", fehler); L.fehler = true; }
    }
    function leitungAus() {
      const L = leitung; leitung = null;
      if (L) { window.clearInterval(L.uhr); L.ab?.(); if (!bild?.weg[dort()] || l().phase === "wahl") L.kanal?.schreibe(L.stueck, ""); }
      wartet.hidden = true; fehlt?.remove(); fehlt = null;
    }
    function takt(L) {
      if (L !== leitung || !L.seite) return;
      const jetzt = performance.now();
      if (L.neu.length) { hoeren(L, L.neu[0]); L.neu = []; }
      const { flug } = L.seite; const fliegt = l().phase === "flug";
      // Ist die Seite verdeckt, schweigt sie: Das andere Tablet soll warten.
      if (!document.hidden && L.unterwegs < 6 && jetzt - L.gesendet >= (fliegt && !L.steht ? 0 : PULS_MS)) {
        L.gesendet = jetzt; L.takt += 1; L.unterwegs += 1;
        Promise.resolve(L.kanal?.schreibe(L.stueck, packe([[L.takt], ...flug.nachricht()]))).finally(() => { L.unterwegs -= 1; });
      }
      if (!fliegt) { L.seite.halten(false); L.steht = 0; wartetZeigen(false); return; }
      const still = jetzt - (L.gehoert || L.anfang); const da = flug.kontakt() && still < STILL_MS;
      L.seite.halten(!da);
      if (da && flug.R.dort > 0) { L.steht = 0; wartetZeigen(false); return; }
      if (!L.steht) L.steht = jetzt;
      const lange = still > (flug.kontakt() ? FEHLT_MS : ANFANG_MS) || (bild.weg[dort()] && jetzt - L.steht > 1500);
      wartetZeigen(jetzt - L.steht > 600, lange);
    }
    // Zuerst nur ein kleines Schild; dauert es, eine Tafel mit einem Ausweg.
    function wartetZeigen(ja, lange = false) {
      if (fehlt && !(ja && lange)) { fehlt.remove(); fehlt = null; }
      wartet.hidden = !ja || lange;
      if (!ja) return;
      wartetWort.textContent = `Wir warten auf ${nameDort()} …`;
      if (!wartet.isConnected) wurzel.append(wartet);
      if (!lange || fehlt) return;
      const { el } = spiel;
      fehlt = el("div", "hmz-tafel hmz-fehlt", [
        el("p", "hmz-tafel-klein", "Wo ist das andere Tablet?"),
        el("p", "", `Kommt ${nameDort()} zurück, geht es gleich weiter.`),
        allein("ist-gold"), spiel.knopf("", "Neu aussuchen", null, () => { B.klang("tipp"); netz.zurueck(); }),
      ]);
      wurzel.append(fehlt); B.sprich("wo-tablet");
    }
    function flugZeigen() {
      leitungAus();
      const { flug } = l();
      leitung = leitungAn();
      spiel.fliegen({ spieler: spielerVon(l(), bild.namen), ich: ich() === "a" ? 0 : 1, stufe: flug.stufe, himmel: flug.himmel, gefeiert: flug.gefeiert });
    }
    function phaseZeigen() {
      const seite = leitung?.seite; if (!seite) return;
      const { phase, punkte } = l();
      if (phase === "ziel") seite.zielTafel(); else seite.weiterfliegen();
      if (phase === "ende") { seite.halten(false); wartetZeigen(false); seite.flug.beenden(punkte); }
    }

    // --- Zeichnen ---
    function zuschauen() {
      if (wurzel.dataset.ansicht === "voll") return;
      wurzel.dataset.ansicht = "voll"; wurzel.style.setProperty("--himmel", `url("${B.url("himmel-1")}")`);
      const tafel = Z.el("div", "hmz-tafel"); tafel.append(Z.el("p", "hmz-tafel-klein", "Hier fliegen schon zwei!"), Z.el("p", "", "Geh zurück und eröffne ein eigenes Spiel."));
      wurzel.replaceChildren(tafel);
    }
    function zeichne(b) {
      bild = b;
      if (!b.ich) { zuschauen(); return; }
      if (!spiel) { spiel = window.HimmelSpiel(wurzel, netz); warDa = true; }
      chipZeigen();
      if (l().phase !== "wahl") {
        if (leitung?.nr !== l().nr) flugZeigen(); else phaseZeigen();
        return;
      }
      if (leitung) leitungAus();
      const wo = spiel.ansicht();
      if (l().bereit[ich()]) { if (wo !== "warten") warten(); } else if (wo === "warten") spiel.magie(); else if (!["wahl", "magie"].includes(wo)) spiel.wahl();
      netz.frisch?.();
    }
    // Der Pfeil oben links: zuerst ein Schritt zurück im Spiel, dann ins Menü.
    function zurueck() {
      if (!spiel || !bild?.ich) return false;
      B.klang("tipp");
      if (l().phase !== "wahl") { netz.zurueck(); return true; }
      if (l().bereit[ich()]) { zug(`U${ich()}`); return true; }
      if (spiel.ansicht() === "magie") { netz.frisch = null; spiel.wahl(); return true; }
      return false;
    }
    // Verlässt jemand die Seite des Spiels, wird es still.
    const wache = window.setInterval(() => {
      if (wurzel.isConnected || !warDa) return;
      window.clearInterval(wache); leitungAus(); spiel.fort(); B.musikAus(); B.schweig();
    }, 400);

    wurzel.himmel = { spiel: () => spiel, leitung: () => leitung, ruhig }; // für die Prüfung
    return { knoten: wurzel, zeichne, zurueck, fokus: () => {} };
  }

  function held() {
    const b = Z.el("div", "hmz-held"); b.style.backgroundImage = `url("${B.url("himmel-1")}")`;
    const c = document.createElement("canvas"); c.width = 720; c.height = 480; c.setAttribute("aria-hidden", "true"); b.append(c);
    const looks = [["pegasus", { maehne: "blau", schweif: "blau", leder: "rot", sattel: false, zaum: false, reiter: 0 }], ["einhorn", { maehne: "rosa", schweif: "rosa", leder: "tuerkis", sattel: false, zaum: false, reiter: 0 }]];
    B.ladeAlle(looks.flatMap(([tier, look]) => B.namenFuer("flug", tier, look))).then(() => {
      const x = c.getContext("2d");
      looks.forEach(([tier, look], i) => { x.save(); x.translate(i ? 330 : 6, i ? 120 : -6); x.scale(i ? 370 : 400, i ? 370 : 400); B.tierMalen(x, tier, look, "flug", 1.2); x.restore(); });
    });
    return b;
  }

  Z.starte({
    id: "himmelszauber",
    titel: document.querySelector("[data-zwei]")?.dataset?.titel || "Himmelmagie",
    seite: "himmelzweit",
    unter: "Zusammen durch den Himmel: Jedes Kind fliegt an seinem Tablet mit seinem Tier und zwei Magien. Eure Punkte zählen zusammen, und wer in einer Blase steckt, wird vom anderen befreit.",
    held,
    trenner: ".",
    gemeinsam: true,
    eigeneBuehne: true,
    ohneBilanz: true,
    liveZuerst: true,
    worte: {
      live: "Zu zweit an zwei Tablets",
      liveText: "Jedes Kind an seinem Tablet. Eines eröffnet das Spiel, das andere tippt die vier Ziffern ein.",
      liveTurnier: "Jedes Kind an seinem Tablet. Eines eröffnet das Spiel, am anderen Tablet erscheint hier ein Knopf – ein Tipp, und ihr fliegt zusammen.",
      eroeffnen: "Neues Spiel eröffnen",
      name: "Wie heisst du? Das steht über deinem Tier.",
      fordert: (name) => `${name} möchte mit dir fliegen`,
      lobby: "Wer fliegt mit?",
      lobbyText: "Öffnet am anderen Tablet dasselbe Spiel und tippt die vier Ziffern ein.",
      duell: "Spiel",
    },
    lage,
    darf,
    auto,
    brett,
    satz: () => ({ text: "Ihr fliegt zusammen", sitz: null }),
    fuerPruefung: { packe, entpacke, spielerVon },
  });
})();
