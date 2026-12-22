/*
 * Die Mini-Games im Browser: läuft, was hier herausgeschnitten wurde?
 * ---------------------------------------------------------------------------
 * pruefen.mjs liest Dateien. Das hier spielt: Es öffnet jedes Spiel so, wie jemand es öffnet, dem der Link geschickt wurde, und schaut
 * nach, ob eine Bühne dasteht, das Spiel im Vollbild, die Knöpfe oben links
 * – und ob der Browser dabei schweigt.
 *
 * Das ist der Punkt dieses Skripts. styles.css und train-art.js sind aus der
 * App herausgeschnitten worden; was dabei zu viel weggefallen ist, sieht man
 * keiner Datei an. Man sieht es einer Seite an, die weiss bleibt, oder einer
 * Zeile in der Konsole.
 *
 * Firestore wird NICHT angefasst: cloud.js wird im Browser durch eine
 * Attrappe ersetzt, die dieselben Auskünfte gibt und die Einträge im Speicher
 * hält. Ein Prüfskript, das in die Produktionsdatenbank schreibt, wäre ein
 * Prüfskript, das man nicht laufen lässt.
 *
 * Aufruf:  node scripts/check-spiele.mjs
 * Nötig:   Playwright. Der lokale Server wird selbst gestartet und beendet.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync } from "node:fs";
import { SPIELE } from "./seiten-bauen.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "..");
const PORT = Number(process.env.PORT || 4291);
const BASIS = `http://127.0.0.1:${PORT}`;

const befunde = [];
let geprueft = 0;
const pruefe = (bedingung, was) => { geprueft += 1; if (!bedingung) befunde.push(was); };

let playwright;
try {
  playwright = createRequire(import.meta.url)("playwright");
} catch {
  console.error("Playwright fehlt – ohne Browser lässt sich nicht spielen.");
  console.error("Einmalig einrichten:  npm i && npx playwright install chromium");
  process.exit(2);
}

// Das Stylesheet als Text: Zu jeder Klasse, die eine Seite wirklich benutzt,
// muss es darin eine Regel geben. Genau das geht beim Herausschneiden aus dem
// Stylesheet der App verloren – und eine Klasse ohne Regel sieht man einer
// Datei nicht an.
const STYLESHEET = readFileSync(path.join(WURZEL, "styles.css"), "utf8");
// Die Familien, die es hier gibt. Was nicht dazugehört, kommt aus dem Browser
// (z. B. Klassen, die ein Spiel selbst erfindet) und hat auch in der App keine
// Regel.
const UNSER = /^(cm|mini|tn|gk|ar|kk|ft|bs|tb|br|dr|li|tf|dt|ph|ml|sl|hf|bl|sk|fr|wr|kh|st|zg|hz|gs|jg|ts|fs|hl|fm|nj|fd|sw|wl|sh|ek|ff|hw|ef|gl|zr|am|fe|fk|zf|kw|fh|kn|es|gw|kf|dl|sm|bf|mr|sg|sb|wa|pw|lb|gt|kg|sn|hk|fu|wk|dw|hb|zd|di|hh|kb|fw|bz|lp|db|smr|stm|hbr|ssf|flz|tfl|lht|dpg|spk|pkl|glw|trs|flg|ebo|eip|zds|sth|lta|scene|sound|confetti|klz)(-|$)/;
const hatRegel = (klasse) => new RegExp(`\\.${klasse.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(STYLESHEET);
// Klassen ohne eigene Regel – und das ist richtig so. Sie stehen auch in der
// App in keiner:
//   cm-icon-<name>   die Bühne hängt den Namen an jeden Knopf; gestaltet wird
//                    .cm-icon, der Name ist zum Finden da.
//   sound-core …     Teile einer Zeichnung, die Farbe und Strich vom
//                    Elternteil erben.
//   hz-zeiger        der Zeiger des Manometers; wo er steht, schreibt
//                    heizer.js als transform-Attribut ins SVG. Eine Regel
//                    dazu gäbe es nur, damit hier eine steht.
const OHNE_REGEL = new Set(["sound-core", "sound-wave-wide", "rs-prompt-text", "rs-klappe", "hz-zeiger"]);
const brauchtRegel = (k) => UNSER.test(k) && !OHNE_REGEL.has(k) && !k.startsWith("cm-icon-");

const server = spawn(process.execPath, [path.join(HIER, "local-pwa-server.cjs"), String(PORT)], { cwd: WURZEL, stdio: "ignore" });
const halt = () => { if (!server.killed) server.kill(); };
process.on("exit", halt);
process.on("SIGINT", () => { halt(); process.exit(130); });

async function warteAufServer() {
  for (let versuch = 0; versuch < 50; versuch += 1) {
    try { if ((await fetch(`${BASIS}/index.html`)).ok) return true; } catch { /* noch nicht da */ }
    await new Promise((weiter) => setTimeout(weiter, 100));
  }
  return false;
}
if (!(await warteAufServer())) { console.error(`Der lokale Server auf ${BASIS} kam nicht hoch.`); process.exit(2); }

// ---------------------------------------------------------------------------
// Die Attrappe: cloud.js, ohne Firestore
// ---------------------------------------------------------------------------
// In einem Spiel steht schon jemand – sonst liesse sich "Platz 2" nicht prüfen.
const ATTRAPPE = `
(() => {
  const LAGER = "__mini_attrappe";
  const anfang = [
    ["towerStack_mini_vorherdagewesen", { id: "towerStack_mini_vorherdagewesen", game: "towerStack", spieler: "mini_vorherdagewesen", name: "Grosi", punkte: 99, versuche: 4, updatedAtMs: 1000 }],
    ["fishPond_mini_vorherdagewesen", { id: "fishPond_mini_vorherdagewesen", game: "fishPond", spieler: "mini_vorherdagewesen", name: "Grosi", punkte: 12, versuche: 2, updatedAtMs: 1000 }],
  ];
  let gemerkt = null;
  try { gemerkt = JSON.parse(localStorage.getItem(LAGER) || "null"); } catch { gemerkt = null; }
  const eintraege = new Map(Array.isArray(gemerkt) ? gemerkt : anfang);
  const sichern = () => { try { localStorage.setItem(LAGER, JSON.stringify([...eintraege])); } catch {} };
  window.__miniEintraege = eintraege;

  const TLAGER = "__mini_turnier_attrappe";
  let tGemerkt = null;
  try { tGemerkt = JSON.parse(localStorage.getItem(TLAGER) || "null"); } catch { tGemerkt = null; }
  const tAnfang = window.__miniTurniereAnfang || {};
  const turniere = new Map(tGemerkt ? tGemerkt.turniere : (tAnfang.turniere || []).map((t) => [t.id, t]));
  const tEintraege = new Map(tGemerkt ? tGemerkt.eintraege : (tAnfang.eintraege || [])
    .map((e) => [e.turnier + "/" + e.game + "_" + e.spieler, { ...e, id: e.game + "_" + e.spieler }]));
  const tSichern = () => {
    try { localStorage.setItem(TLAGER, JSON.stringify({ turniere: [...turniere], eintraege: [...tEintraege] })); } catch {}
  };
  window.__miniTurniere = turniere;
  window.__miniTurnierEintraege = tEintraege;

  // Die Presets des Adminbereichs (cloud.js, miniPresets): in der Datenbank,
  // also hier im Speicher der Attrappe – auf jedem «Gerät» dieselben. Was ein
  // anderes Gerät gespeichert hat, legt die Pruefung in window.__miniPresets.
  const PLAGER = "__mini_presets_attrappe";
  let pGemerkt = null;
  try { pGemerkt = JSON.parse(localStorage.getItem(PLAGER) || "null"); } catch { pGemerkt = null; }
  const presetLager = new Map(Array.isArray(pGemerkt) ? pGemerkt : (window.__miniPresetsAnfang || []).map((p) => [p.name, p]));
  const pSichern = () => { try { localStorage.setItem(PLAGER, JSON.stringify([...presetLager])); } catch {} };
  window.__miniPresets = presetLager;

  const ULAGER = "__mini_umzuege_attrappe";
  let uGemerkt = null;
  try { uGemerkt = JSON.parse(localStorage.getItem(ULAGER) || "null"); } catch { uGemerkt = null; }
  const umzuege = new Map(Array.isArray(uGemerkt) ? uGemerkt : (window.__miniUmzuegeAnfang || []));
  const uSichern = () => { try { localStorage.setItem(ULAGER, JSON.stringify([...umzuege])); } catch {} };
  window.__miniUmzuege = umzuege;

  // Die Geister: die ewigen unter "<spiel>_<spieler>", die der Turniere unter
  // "<turnier>/<spiel>_<spieler>". Wie in den Regeln ersetzt ein schwächerer
  // Lauf keinen besseren, und im Turnier hinterlegt nur, wer dort spielt.
  const GLAGER = "__mini_geister_attrappe";
  let gGemerkt = null;
  try { gGemerkt = JSON.parse(localStorage.getItem(GLAGER) || "null"); } catch { gGemerkt = null; }
  const geisterLager = new Map(Array.isArray(gGemerkt) ? gGemerkt : (window.__miniGeisterAnfang || []));
  const gSichern = () => { try { localStorage.setItem(GLAGER, JSON.stringify([...geisterLager])); } catch {} };
  window.__miniGeister = geisterLager;

  // Die Rekorde der Turniere: unter "<turnier>/<spiel>_<spieler>_<nr>", wie
  // in den Regeln einmal je Versuch und nur mit einem Eintrag, der die Punkte
  // hat. Ein Turnier bringt sie in __miniTurniereAnfang.rekorde mit.
  const RELAGER = "__mini_rekorde_attrappe";
  let reGemerkt = null;
  try { reGemerkt = JSON.parse(localStorage.getItem(RELAGER) || "null"); } catch { reGemerkt = null; }
  const rekordeLager = new Map(Array.isArray(reGemerkt) ? reGemerkt : ((window.__miniTurniereAnfang || {}).rekorde || [])
    .map((r) => [r.turnier + "/" + r.game + "_" + r.spieler + "_" + r.nr, { ...r, id: r.game + "_" + r.spieler + "_" + r.nr }]));
  const reSichern = () => { try { localStorage.setItem(RELAGER, JSON.stringify([...rekordeLager])); } catch {} };
  window.__miniRekorde = rekordeLager;

  // Das Rundenprotokoll (miniRunden): wie in cloud.js je gezaehlter Runde ein
  // Eintrag unter "<spiel>_<spieler>_<nr>", mit Uhrzeit und Dauer. Eigene
  // Runden legt die Pruefung in window.__miniRundenAnfang hin.
  const RLAGER = "__mini_runden_attrappe";
  let rGemerkt = null;
  try { rGemerkt = JSON.parse(localStorage.getItem(RLAGER) || "null"); } catch { rGemerkt = null; }
  const rundenLager = new Map(Array.isArray(rGemerkt) ? rGemerkt
    : (window.__miniRundenAnfang || []).map((r) => [r.game + "_" + r.spieler + "_" + r.nr, { ...r, id: r.game + "_" + r.spieler + "_" + r.nr }]));
  const rSichern = () => { try { localStorage.setItem(RLAGER, JSON.stringify([...rundenLager])); } catch {} };
  window.__miniRunden = rundenLager;
  const woher = () => {
    const p = new URLSearchParams(location.search);
    return p.has("live") ? "live" : p.has("turnier") ? "turnier" : "";
  };
  const protokolliere = (game, spieler, name, nr, punkte, ms) => {
    const id = game + "_" + spieler + "_" + nr;
    if (rundenLager.has(id)) return null;
    const quelle = woher();
    const runde = { game, spieler, name, nr, punkte, ms, zeitMs: Date.now(), ...(quelle ? { quelle } : {}) };
    rundenLager.set(id, { id, ...runde });
    rSichern();
    return runde;
  };

  // Die Läufe für die Anti-Cheat-Analyse (miniLaeufe): wie in den Regeln nur
  // zu einer Runde im Protokoll, mit ihren Feldern, und einmal je Runde. Der
  // Bericht der Analyse kommt aus window.__miniAntiCheatAnfang.
  const LLAGER = "__mini_laeufe_attrappe";
  let lGemerkt = null;
  try { lGemerkt = JSON.parse(localStorage.getItem(LLAGER) || "null"); } catch { lGemerkt = null; }
  const laeufeLager = new Map(Array.isArray(lGemerkt) ? lGemerkt : (window.__miniLaeufeAnfang || []).map((l) => [l.game + "_" + l.spieler + "_" + l.nr, l]));
  const lSichern = () => { try { localStorage.setItem(LLAGER, JSON.stringify([...laeufeLager])); } catch {} };
  window.__miniLaeufe = laeufeLager;
  window.__miniAntiCheat = window.__miniAntiCheatAnfang || null;

  window.MiniCloud = {
    offeneSpiele: async () => {
      // Wie cloud.js: Nicht lesen koennen wirft, "nichts eingetragen" gibt
      // null zurueck. Nur so laesst sich beides auseinanderhalten.
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      return window.__miniOffen ?? null;
    },
    setzeOffeneSpiele: async (liste) => {
      // Wie die Datenbank, wenn ihre Regeln ablehnen.
      if (window.__miniSpeichernScheitert) throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
      window.__miniOffen = liste;
      return liste;
    },
    tiers: async () => window.__miniTiers ?? null,
    setzeTiers: async (einteilung) => { window.__miniTiers = { ...einteilung }; return window.__miniTiers; },
    // Die Vorgaben des Wochencups (admin.js): wie viele Spiele je Woche.
    wochencupVorgaben: async () => ({ anzahl: window.__miniWochenAnzahl || 5 }),
    setzeWochencupVorgaben: async ({ anzahl } = {}) => { window.__miniWochenAnzahl = anzahl; return { anzahl }; },
    // Die Spiele zu zweit auf der Startseite (config/miniGames, zweiSpieler).
    offeneZweiSpieler: async () => window.__miniZwei ?? [],
    setzeZweiSpieler: async (liste) => { window.__miniZwei = [...liste]; return window.__miniZwei; },
    ergebnisse: async (spiele) => {
      // Wie cloud.js ohne Netz: Es wirft, statt eine leere Liste zu geben.
      if (!navigator.onLine) throw fehler("offline", "unavailable");
      const gefragt = Array.isArray(spiele) ? spiele : [];
      window.__miniGefragt = gefragt;
      window.__miniErgebnisseAnfragen = (window.__miniErgebnisseAnfragen || 0) + 1;
      return [...eintraege.values()].filter((e) => gefragt.includes(e.game)).map((e) => ({ ...e }));
    },
    // Wie cloud.js: umbenannt wird in ALLEN Spielen, unter der Kennung und
    // unter dem alten Namen, dazu in den genannten Turnieren - nur der Name,
    // die Uhr bleibt stehen. Womit die Attrappe aufgerufen wurde, bleibt
    // stehen, damit die Pruefung es ansehen kann. Ohne Netz wirft sie.
    benenneUm: async (was) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      window.__miniUmbenannt = was;
      const { spieler, name, alt = "", turniere = [] } = was;
      const gemeint = (e) => e.name !== name && (e.spieler === spieler || (alt && e.name === alt));
      const meine = [...eintraege.values()].filter(gemeint);
      meine.forEach((e) => eintraege.set(e.id, { ...e, name }));
      sichern();
      let inTurnieren = 0;
      for (const [k, e] of tEintraege) {
        if (!turniere.some((t) => k.startsWith(t + "/")) || !gemeint(e)) continue;
        tEintraege.set(k, { ...e, name });
        inTurnieren += 1;
      }
      tSichern();
      return { spiele: meine.length, geaendert: meine.length, turniere: inTurnieren };
    },
    vonKennung: async (spieler) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      return [...eintraege.values()].filter((e) => e.spieler === spieler).map((e) => ({ ...e }));
    },
    // Die Umzuege (miniUmzuege): wohin eine zusammengefuehrte Kennung zog.
    umzug: async (kennung) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      const u = umzuege.get(kennung);
      return u && u.nach !== kennung ? { ...u } : null;
    },
    setzeUmzuege: async (von, { nach, name }) => {
      if (window.__miniOhneUmzuege) throw fehler("Missing or insufficient permissions.", "permission-denied");
      const ks = [...new Set(von)].filter((k) => k && k !== nach);
      ks.forEach((k) => umzuege.set(k, { nach, name }));
      umzuege.delete(nach);
      uSichern();
      return ks.length;
    },
    meinErgebnis: async (game, spieler) => {
      if (window.__miniOhneNetz || !navigator.onLine) throw fehler("kein Netz", "unavailable");
      const e = eintraege.get(game + "_" + spieler);
      return e ? { ...e } : null;
    },
    // Wie cloud.js: genau dieser Name, aus allen Spielen.
    unterNamen: async (name) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      return [...eintraege.values()].filter((e) => e.name === name).map((e) => ({ ...e }));
    },
    speichere: async ({ game, spieler, name, punkte, ms = 0, zeitMs = 0, offline = false, quelle = null }) => {
      // Ohne Netz kommt keine Runde hinaus – so wie Firestore, das dann mit
      // «unavailable» abbricht. Was später kommt, bleibt stehen.
      if (!navigator.onLine) throw fehler("Failed to get document because the client is offline.", "unavailable");
      if (offline) (window.__miniSpaeter = window.__miniSpaeter || []).push({ game, spieler, name, punkte, ms, zeitMs, quelle });
      const id = game + "_" + spieler;
      const alt = eintraege.get(id);
      if (!alt) {
        eintraege.set(id, { id, game, spieler, name, punkte, versuche: 1, spielMs: ms, updatedAtMs: Date.now() });
        sichern();
        const runde = protokolliere(game, spieler, name, 1, punkte, ms);
        return { rekord: true, punkte, versuche: 1, name, runde };
      }
      // Wie cloud.js: Der Eintrag behaelt seinen Namen.
      const rekord = punkte > alt.punkte;
      eintraege.set(id, { ...alt, punkte: rekord ? punkte : alt.punkte, versuche: alt.versuche + 1, spielMs: (alt.spielMs || 0) + ms, updatedAtMs: Date.now() });
      sichern();
      const runde = protokolliere(game, spieler, alt.name, alt.versuche + 1, punkte, ms);
      return { rekord, punkte: rekord ? punkte : alt.punkte, versuche: alt.versuche + 1, name: alt.name, runde };
    },

    speichereLauf: async (runde, { level, bahn } = {}) => {
      const id = runde.game + "_" + runde.spieler + "_" + runde.nr;
      const r = rundenLager.get(id);
      if (!r || r.punkte !== runde.punkte || r.zeitMs !== runde.zeitMs || laeufeLager.has(id) || !bahn) throw fehler("abgewiesen", "permission-denied");
      laeufeLager.set(id, { ...runde, level: String(level || ""), bahn, zeichen: bahn.length });
      lSichern();
      return true;
    },
    loescheLaeufe: async ({ bisMs, fortschritt = () => {} } = {}) => {
      window.__miniLaeufeGeloeschtBis = bisMs;
      let n = 0;
      for (const [id, l] of [...laeufeLager]) {
        if (l.zeitMs <= bisMs) { laeufeLager.delete(id); n += 1; }
      }
      lSichern();
      fortschritt(n);
      return n;
    },
    antiCheatBericht: async () => {
      window.__miniAntiCheatGelesen = (window.__miniAntiCheatGelesen || 0) + 1;
      return window.__miniAntiCheat ? JSON.parse(JSON.stringify(window.__miniAntiCheat)) : null;
    },
    // Das Archiv der Berichte: window.__miniAntiCheatAlte, der neueste zuerst.
    antiCheatBerichte: async ({ vorMs = 0, anzahl = 20 } = {}) => {
      window.__miniAntiCheatArchivGelesen = (window.__miniAntiCheatArchivGelesen || 0) + 1;
      return (window.__miniAntiCheatAlte || [])
        .filter((b) => !vorMs || b.zeitMs < vorMs)
        .sort((x, y) => y.zeitMs - x.zeitMs)
        .slice(0, anzahl)
        .map((b) => JSON.parse(JSON.stringify(b)));
    },
    merkeGeloescht: async ({ bisMs, anzahl }) => {
      const b = window.__miniAntiCheat || (window.__miniAntiCheat = {});
      b.geloescht = [{ zeitMs: Date.now(), bisMs, anzahl }, ...(b.geloescht || [])].slice(0, 10);
      return b.geloescht;
    },

    // Fuer den Adminbereich: das Rundenprotokoll lesen, loeschen, umziehen.
    MAX_RUNDEN: 20000,
    runden: async ({ vonMs = 0, bisMs = Date.now() } = {}) => {
      window.__miniRundenGefragt = { vonMs, bisMs };
      return [...rundenLager.values()]
        .filter((r) => r.zeitMs >= vonMs && r.zeitMs <= bisMs)
        .sort((a, b) => a.zeitMs - b.zeitMs)
        .map((r) => ({ quelle: "", ...r }));
    },
    ersteRunde: async () => {
      const zeiten = [...rundenLager.values()].map((r) => r.zeitMs).filter((ms) => ms > 0);
      return zeiten.length ? Math.min(...zeiten) : 0;
    },
    // Die Aktivität oben im Adminbereich: ab einem Zeitpunkt (gezählt in
    // window.__miniRundenAb), einzeln nach Namen (window.__miniRundenEinzeln)
    // und als Strom – neue Runden schickt die Prüfung mit
    // window.__miniRundenNeu(liste).
    rundenAb: async (vonMs = 0) => {
      window.__miniRundenAb = (window.__miniRundenAb || 0) + 1;
      return [...rundenLager.values()]
        .filter((r) => r.zeitMs >= vonMs)
        .sort((a, b) => a.zeitMs - b.zeitMs)
        .map((r) => ({ quelle: "", ...r }));
    },
    rundenNach: async (ids) => {
      window.__miniRundenEinzeln = [...(window.__miniRundenEinzeln || []), ...(ids || [])];
      return (ids || []).map((id) => rundenLager.get(id)).filter(Boolean).map((r) => ({ quelle: "", ...r }));
    },
    rundenHoeren: (abMs, beiNeuen) => {
      window.__miniRundenNeu = (liste) => {
        const neu = (liste || []).map((r) => ({ quelle: "", ...r, id: r.game + "_" + r.spieler + "_" + r.nr }));
        neu.forEach((r) => rundenLager.set(r.id, r));
        rSichern();
        beiNeuen(neu.filter((r) => r.zeitMs >= abMs));
      };
      return () => { delete window.__miniRundenNeu; };
    },
    // Der Spielverlauf eines Spielers: alle Runden seiner Geräte. Wonach
    // gefragt wurde, bleibt in window.__miniRundenGeraete stehen.
    rundenVonGeraeten: async (kennungen) => {
      const wer = new Set(kennungen || []);
      window.__miniRundenGeraete = [...(window.__miniRundenGeraete || []), ...wer];
      return [...rundenLager.values()]
        .filter((r) => wer.has(r.spieler))
        .sort((a, b) => a.zeitMs - b.zeitMs)
        .map((r) => ({ quelle: "", offline: false, ...r }));
    },
    // Die Multiplayer eines Turniers (Endstand): Die Pruefung legt sie in
    // window.__miniTurnierLive hin, je Turnier eine Liste. Ohne bleibt es
    // wie vorher, als die Attrappe sie gar nicht kannte.
    turnierLive: async (id) => {
      const liste = (window.__miniTurnierLive || {})[id];
      return Array.isArray(liste) ? liste.map((a) => ({ ...a })) : undefined;
    },
    loescheRunden: async (liste) => {
      const weg = new Set((liste || []).map((e) => e.game + "_" + e.spieler));
      let n = 0;
      for (const [k, r] of [...rundenLager]) if (weg.has(r.game + "_" + r.spieler)) { rundenLager.delete(k); n += 1; }
      rSichern();
      return n;
    },
    zieheRundenUm: async ({ game, nach, name, basis = 0, von = [] }) => {
      let versatz = basis;
      let n = 0;
      for (const g of von) {
        for (const [k, r] of [...rundenLager]) {
          if (r.game !== game || r.spieler !== g.spieler) continue;
          const nr = versatz + r.nr;
          const id = game + "_" + nach + "_" + nr;
          rundenLager.delete(k);
          rundenLager.set(id, { ...r, id, spieler: nach, name, nr });
          n += 1;
        }
        versatz += Math.max(1, g.versuche || 1);
      }
      rSichern();
      return n;
    },

    speichereGeist: async ({ game, spieler, name, punkte, level, bahn }) => {
      const id = game + "_" + spieler;
      const alt = geisterLager.get(id);
      if (alt && alt.punkte > punkte) throw fehler("abgewiesen", "permission-denied");
      geisterLager.set(id, { game, spieler, name, punkte, level, bahn, ms: Date.now() });
      gSichern();
      return { punkte };
    },
    geister: async (game, spieler = [], level = "") => (Array.isArray(spieler) ? spieler : [])
      .map((wer) => geisterLager.get(game + "_" + wer))
      .filter((g) => g && (!level || g.level === level))
      .map((g) => ({ ...g })),
    turnierGeist: async (id, game, spieler) => {
      const g = geisterLager.get(id + "/" + game + "_" + spieler);
      return g ? { ...g } : null;
    },
    // Wie cloud.js: nur der Lauf mit genau der Zahl aus der Liste – aus dem
    // Turnier oder, aus der Zeit des Turniers, aus der Hall of Fame. Mit
    // window.__miniTurnierLaufAus scheitert das Hochladen eines Laufs am
    // Netz (so oft, wie die Zahl sagt); window.__miniTurnierLaufVersuche
    // zählt, wie oft es versucht wurde.
    turnierLauf: async (t, game, spieler, { punkte, level = "" } = {}) => {
      const zahl = Math.round(Number(punkte));
      const hier = geisterLager.get(t.id + "/" + game + "_" + spieler);
      const gehoert = (g) => Boolean(g && g.bahn) && (!level || g.level === level);
      if (t.zaehlt === "summe") return gehoert(hier) ? { ...hier } : null;
      if (gehoert(hier) && hier.punkte === zahl) return { ...hier };
      const ewig = geisterLager.get(game + "_" + spieler);
      const ms = Number(ewig && ewig.ms) || 0;
      if (gehoert(ewig) && ewig.punkte === zahl && ms >= (t.startMs || 0) && ms <= (t.endeMs || 0) + 7800000) return { ...ewig };
      return null;
    },
    speichereTurnierGeist: async (id, { game, spieler, name, punkte, level, bahn }) => {
      window.__miniTurnierLaufVersuche = (window.__miniTurnierLaufVersuche || 0) + 1;
      if (window.__miniTurnierLaufAus > 0) {
        window.__miniTurnierLaufAus -= 1;
        throw fehler("Netz weg", "unavailable");
      }
      const k = id + "/" + game + "_" + spieler;
      const alt = geisterLager.get(k);
      if (alt && alt.level === level && alt.punkte >= punkte) return null;
      if (!tEintraege.get(k)) throw fehler("ohne Versuch", "permission-denied");
      geisterLager.set(k, { game, spieler, name, punkte, level, bahn });
      gSichern();
      return { punkte };
    },

    // Fuer den Adminbereich: dieselbe Anwendung, dieselbe Datenbank.
    app: () => ({}),
    projektId: "attrappe",
    lies: (doc) => {
      const d = doc && doc.data ? doc.data() : null;
      return d && d.game && d.name ? { ...d, id: doc.id } : null;
    },
    db: () => ({
      collection: (sammlung) => ({
        limit: () => ({
          get: async () => ({
            forEach: (fn) => {
              if (sammlung !== "miniScores") return;
              [...eintraege.values()].forEach((e) => fn({ id: e.id, data: () => ({ ...e }) }));
            },
          }),
        }),
        doc: (id) => ({
          get: async () => {
            const d = sammlung === "miniGeister" ? geisterLager.get(id) : eintraege.get(id);
            return { id, exists: Boolean(d), data: () => (d ? { ...d } : undefined) };
          },
          delete: async () => {
            if (sammlung === "miniGeister") { geisterLager.delete(id); gSichern(); return; }
            eintraege.delete(id);
            sichern();
          },
          set: async (daten, wie = {}) => {
            if (sammlung === "miniGeister") {
              geisterLager.set(id, { ...(wie.merge ? geisterLager.get(id) : {}), ...daten });
              gSichern();
              return;
            }
            eintraege.set(id, { ...eintraege.get(id), ...daten, id });
            sichern();
          },
        }),
      }),
    }),

    // Die Turniere. Dieselben Auskuenfte wie cloud.js, und dieselben Grenzen,
    // die dort die Regeln der Datenbank ziehen: Ein Versuch nur, solange das
    // Turnier laeuft und Versuche uebrig sind, ein Ergebnis nur zu einem
    // offenen Versuch. Was cloud.js wirklich schreibt, prueft
    // scripts/test-rules.mjs gegen die echten Regeln.
    turnier: async (id) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      const t = turniere.get(id);
      return t ? { ...t } : null;
    },
    oeffentlicheTurniere: async () => [...turniere.values()].filter((t) => t.sichtbar === "alle").map((t) => ({ ...t })),
    alleTurniere: async () => [...turniere.values()].map((t) => ({ ...t })),
    // Der Multiplayer zu einem Turnier (live.js, turnierLive/<turnier>): Die
    // Prüfung legt ihn in window.__miniLiveZeiger hin.
    liveZeiger: async (id) => (window.__miniLiveZeiger || {})[id] || null,
    PRESETS_MAX: 50,
    PRESET_NAME_MAX: 60,
    presets: async () => {
      if (window.__miniPresetsGesperrt) throw fehler("Missing or insufficient permissions.", "permission-denied");
      return [...presetLager.values()].map((p) => JSON.parse(JSON.stringify(p))).sort((a, b) => b.gespeichertMs - a.gespeichertMs);
    },
    speicherePreset: async ({ name, turnier, gespeichertMs }) => {
      if (window.__miniPresetsGesperrt) throw fehler("Missing or insufficient permissions.", "permission-denied");
      const p = { name: String(name).replace(/\\s+/g, " ").trim(), turnier: JSON.parse(JSON.stringify(turnier || {})), gespeichertMs: Number(gespeichertMs) || Date.now() };
      presetLager.set(p.name, p);
      pSichern();
      return JSON.parse(JSON.stringify(p));
    },
    loeschePreset: async (name) => {
      presetLager.delete(String(name).replace(/\\s+/g, " ").trim());
      pSichern();
    },
    setzeTurnier: async (id, daten) => {
      const t = { ...daten, id, spiele: [...new Set(daten.spiele)] };
      turniere.set(id, t);
      tSichern();
      return { ...t };
    },
    loescheTurnier: async (id) => {
      turniere.delete(id);
      for (const k of [...tEintraege.keys()]) if (k.startsWith(id + "/")) tEintraege.delete(k);
      for (const k of [...rekordeLager.keys()]) if (k.startsWith(id + "/")) rekordeLager.delete(k);
      tSichern();
      reSichern();
    },
    loescheTurnierEintraege: async (id, ids) => {
      (ids || []).forEach((e) => tEintraege.delete(id + "/" + e));
      for (const [k, r] of [...rekordeLager]) if ((ids || []).includes(r.game + "_" + r.spieler) && k.startsWith(id + "/")) rekordeLager.delete(k);
      tSichern();
      reSichern();
      return (ids || []).length;
    },
    turnierErgebnisse: async (id, { game = "" } = {}) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      return turnierListe(id, game);
    },
  };
  function turnierListe(id, game) {
    return [...tEintraege.entries()]
      .filter(([k, e]) => k.startsWith(id + "/") && (!game || e.game === game))
      .map(([, e]) => ({ ...e }));
  }
  Object.assign(window.MiniCloud, {
    // Wie cloud.js, turnierHoeren (onSnapshot): das Turnier und seine Liste
    // als Strom – hier alle 300 ms nachgesehen, und nur, wenn sich etwas
    // geändert hat. Ohne Netz (window.__miniOhneNetz) schweigt er, wie
    // Firestore, bis die Verbindung wieder steht.
    turnierHoeren: (id, { beiTurnier = () => {}, beiEintraege = () => {}, beiEintraegen = beiEintraege } = {}) => {
      let vorherT;
      let vorherE;
      const schau = () => {
        if (window.__miniOhneNetz) return;
        const t = turniere.get(id) || null;
        const tText = JSON.stringify(t);
        if (tText !== vorherT) { vorherT = tText; beiTurnier(t ? { ...t } : null); }
        const liste = turnierListe(id, "");
        const eText = JSON.stringify(liste);
        if (eText !== vorherE) { vorherE = eText; beiEintraegen(liste); }
      };
      schau();
      const uhr = setInterval(schau, 300);
      return () => clearInterval(uhr);
    },
    meinTurnierEintrag: async (id, { game, spieler }) => {
      const e = tEintraege.get(id + "/" + game + "_" + spieler);
      return e ? { ...e } : null;
    },
    // Live mitschauen (geist.js schreibt und hört): der Knoten je
    // Turnier und Kennung in localStorage, damit eine zweite Seite im selben
    // Browser ihn sieht – wie die Realtime Database, ganz (PUT) oder Pfad für
    // Pfad (PATCH). Gehört wird alle 150 ms.
    mitschauenSchreiben: async (turnier, kennung, daten, wie) => {
      const k = "__mitschauen/" + turnier + "/" + kennung;
      let neu = null;
      if (wie && wie.ganz) neu = JSON.parse(JSON.stringify(daten));
      else {
        try { neu = JSON.parse(localStorage.getItem(k) || "null") || {}; } catch { neu = {}; }
        Object.keys(daten).forEach((pfad) => {
          const teile = pfad.split("/");
          let o = neu;
          for (let i = 0; i < teile.length - 1; i += 1) {
            if (!o[teile[i]] || typeof o[teile[i]] !== "object") o[teile[i]] = {};
            o = o[teile[i]];
          }
          o[teile[teile.length - 1]] = daten[pfad];
        });
      }
      localStorage.setItem(k, JSON.stringify(neu));
      window.__mitschauenGeschrieben = (window.__mitschauenGeschrieben || 0) + 1;
      return true;
    },
    mitschauenHoeren: (turnier, kennung, beiStand) => {
      const k = "__mitschauen/" + turnier + "/" + kennung;
      let vorher;
      const schau = () => {
        const roh = localStorage.getItem(k);
        if (roh === vorher) return;
        vorher = roh;
        let d = null;
        try { d = JSON.parse(roh || "null"); } catch { d = null; }
        beiStand(d);
      };
      schau();
      const uhr = setInterval(schau, 150);
      return () => clearInterval(uhr);
    },
    // Die Zettel (amSpielen): je Liste ein Eintrag – «__amSpielen» die der
    // App, «__amSpielen/<turnier>» die eines Turniers.
    amSpielenSchreiben: async (turnier, kennung, daten, wie) => {
      const k = "__amSpielen" + (turnier ? "/" + turnier : "");
      let alle = {};
      try { alle = JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch { alle = {}; }
      if (daten === null) delete alle[kennung];
      else alle[kennung] = wie && wie.ganz ? { ...daten } : { ...(alle[kennung] || {}), ...daten };
      localStorage.setItem(k, JSON.stringify(alle));
      return true;
    },
    amSpielenHoeren: (beiStand, turnier = "") => {
      const k = "__amSpielen" + (turnier ? "/" + turnier : "");
      let vorher;
      const schau = () => {
        const roh = localStorage.getItem(k);
        if (roh === vorher) return;
        vorher = roh;
        let d = null;
        try { d = JSON.parse(roh || "null"); } catch { d = null; }
        beiStand(d);
      };
      schau();
      const uhr = setInterval(schau, 150);
      return () => clearInterval(uhr);
    },
    // Wer zuschaut (zuschauer/<spieler>/<ich>): «__zuschauer/<spieler>».
    zuschauerMelden: async (spieler, ich, daten) => {
      const k = "__zuschauer/" + spieler;
      let alle = {};
      try { alle = JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch { alle = {}; }
      if (daten) alle[ich] = { ...daten };
      else delete alle[ich];
      localStorage.setItem(k, JSON.stringify(alle));
      return true;
    },
    zuschauerHoeren: (spieler, beiStand) => {
      const k = "__zuschauer/" + spieler;
      let vorher;
      const schau = () => {
        const roh = localStorage.getItem(k);
        if (roh === vorher) return;
        vorher = roh;
        let d = null;
        try { d = JSON.parse(roh || "null"); } catch { d = null; }
        beiStand(d);
      };
      schau();
      const uhr = setInterval(schau, 150);
      return () => clearInterval(uhr);
    },
    turnierVersuch: async (id, { game, spieler, name, grenze = 0 }) => {
      await langsam();
      if (window.__miniOhneNetz || !navigator.onLine) throw fehler("kein Netz", "unavailable");
      const t = turniere.get(id);
      const k = id + "/" + game + "_" + spieler;
      const alt = tEintraege.get(k);
      const versuche = ((alt && alt.versuche) || 0) + 1;
      if (grenze > 0 && versuche > grenze) throw fehler("Alle Versuche sind gespielt.", "turnier/keine-versuche");
      if (!laeuft(t, game, 0) || (t.versuche && versuche > t.versuche)) throw fehler("abgewiesen", "permission-denied");
      tEintraege.set(k, { id: game + "_" + spieler, game, spieler, name, punkte: (alt && alt.punkte) || 0, versuche, offen: true, updatedAtMs: Date.now() });
      tSichern();
      return { versuche, punkte: (alt && alt.punkte) || 0 };
    },
    turnierErgebnis: async (id, { game, spieler, name, punkte, zaehlt = "bester" }) => {
      await langsam();
      if (window.__miniOhneNetz || !navigator.onLine) throw fehler("kein Netz", "unavailable");
      const t = turniere.get(id);
      const k = id + "/" + game + "_" + spieler;
      const alt = tEintraege.get(k);
      if (!alt || !alt.offen) throw fehler("kein angemeldeter Versuch", "turnier/kein-versuch");
      if (!laeuft(t, game, 600000)) throw fehler("zu spaet", "permission-denied");
      const summe = zaehlt === "summe";
      const neu = summe ? alt.punkte + punkte : Math.max(alt.punkte, punkte);
      tEintraege.set(k, { ...alt, name, punkte: neu, offen: false, updatedAtMs: Date.now() });
      tSichern();
      return { punkte: neu, runde: punkte, versuche: alt.versuche, rekord: !summe && alt.versuche > 1 && punkte > alt.punkte };
    },
    // Wie cloud.js: ein Rekord je Versuch, der neuste zuerst gelesen.
    speichereTurnierRekord: async (id, { game, spieler, name, punkte, nr }) => {
      const k = id + "/" + game + "_" + spieler + "_" + nr;
      const e = tEintraege.get(id + "/" + game + "_" + spieler);
      if (rekordeLager.has(k) || !e || e.versuche < nr || e.punkte < punkte || !(punkte > 0)) throw fehler("abgewiesen", "permission-denied");
      const r = { id: game + "_" + spieler + "_" + nr, game, spieler, name, punkte, nr, zeitMs: Date.now() };
      rekordeLager.set(k, r);
      reSichern();
      return { ...r };
    },
    turnierRekorde: async (id, { anzahl = 5 } = {}) => {
      if (window.__miniOhneNetz) throw fehler("kein Netz", "unavailable");
      window.__miniRekordeGelesen = (window.__miniRekordeGelesen || 0) + 1;
      return [...rekordeLager.entries()].filter(([k]) => k.startsWith(id + "/")).map(([, r]) => ({ ...r }))
        .sort((a, b) => b.zeitMs - a.zeitMs).slice(0, anzahl);
    },
    turnierUmbenennen: async (id, { spieler, name }) => {
      let geaendert = 0;
      for (const [k, e] of tEintraege) {
        if (!k.startsWith(id + "/") || e.spieler !== spieler || e.name === name) continue;
        tEintraege.set(k, { ...e, name });
        geaendert += 1;
      }
      tSichern();
      return { geaendert };
    },
    turnierEintraegeBenennen: async (id, ids, name) => {
      let n = 0;
      (ids || []).forEach((e) => {
        const k = id + "/" + e;
        if (!tEintraege.has(k)) return;
        tEintraege.set(k, { ...tEintraege.get(k), name });
        n += 1;
      });
      tSichern();
      return n;
    },
  });

  // Die Turniere kommen aus der Pruefung (window.__miniTurniereAnfang) und
  // bleiben, wie die Eintraege, ueber ein Neuladen hinweg im Speicher.
  function fehler(text, code) { const f = new Error(text); f.code = code; return f; }
  // Eine langsame Verbindung, wenn die Pruefung sie will: Gelesen und
  // geschrieben wird erst nach der Wartezeit, dann in einem Zug – so wie eine
  // Transaktion in Firestore auch erst am Ende gilt.
  function langsam() { return new Promise((weiter) => setTimeout(weiter, window.__miniLangsam || 0)); }
  function laeuft(t, game, nachspiel) {
    const jetzt = Date.now();
    return Boolean(t) && t.aktiv && t.spiele.includes(game) && jetzt >= t.startMs && jetzt <= t.endeMs + nachspiel;
  }
})();
`;

const browser = await playwright.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const fehlerAufSeite = [];

// Ohne Service Worker: Sobald einer die Seite bedient, beantwortet er die
// Abrufe selbst – und die Attrappe käme nicht mehr zum Zug. Dass er da ist und
// den richtigen Bereich bedient, prüft weiter unten ein eigenes Fenster.
async function neueSeite(viewport = { width: 420, height: 820 }, { handy = false, bewegung = "" } = {}) {
  const kontext = await browser.newContext({ viewport, serviceWorkers: "block", ...(handy ? { hasTouch: true, isMobile: true } : {}), ...(bewegung ? { reducedMotion: bewegung } : {}) });
  const seite = await kontext.newPage();
  await seite.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
  // Das SDK von gstatic braucht hier niemand: cloud.js ist ersetzt. So läuft
  // die Prüfung auch ohne Netz – und ohne dass ein Ladefehler von aussen als
  // Befund erscheint.
  await seite.route("https://www.gstatic.com/firebasejs/**", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* in der Prüfung nicht gebraucht */" }));
  seite.on("pageerror", (fehler) => fehlerAufSeite.push(String(fehler.message || fehler)));
  seite.on("console", (nachricht) => { if (nachricht.type() === "error") fehlerAufSeite.push(nachricht.text()); });
  return { kontext, seite };
}

// ---------------------------------------------------------------------------
// Turniere für die Prüfung
// ---------------------------------------------------------------------------
// Eines läuft, eines kommt bald, eines ist eben vorbei, eines lange; eines
// ist angehalten, drei gibt es nur mit Link. Die Startseite darf davon genau
// drei zeigen.
const MINUTE = 60 * 1000;
const STUNDE = 60 * MINUTE;
const TAG = 24 * STUNDE;
const JETZT = Date.now();
// Die Woche des Wochencups, wie turnier.js (wocheVon) sie rechnet: Montag
// 0:00 bis Montag 0:00 nach Schweizer Zeit, Kennung nach ISO-Kalenderwoche.
function zuerichTeile(ms) {
  const p = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23", weekday: "short" })
    .formatToParts(new Date(ms)).forEach(({ type, value }) => { p[type] = value; });
  return { j: +p.year, mo: +p.month, t: +p.day, h: +p.hour % 24, mi: +p.minute, wt: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
function zuerichZeit(j, mo, t, h = 0, mi = 0) {
  const gedacht = Date.UTC(j, mo - 1, t, h, mi);
  const versatz = (ms) => { const p = zuerichTeile(ms); return Date.UTC(p.j, p.mo - 1, p.t, p.h, p.mi) - ms; };
  return gedacht - versatz(gedacht - versatz(gedacht));
}
function wocheIn(ms) {
  const p = zuerichTeile(ms);
  const montag = Date.UTC(p.j, p.mo - 1, p.t) - ((p.wt + 6) % 7) * 864e5;
  const tag = (k) => { const d = new Date(montag + k * 864e5); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
  const don = new Date(montag + 3 * 864e5);
  const jahr = don.getUTCFullYear();
  const kw = 1 + Math.floor((don.getTime() - Date.UTC(jahr, 0, 1)) / (7 * 864e5));
  return { id: `woche-${jahr}-${String(kw).padStart(2, "0")}`, kw, startMs: zuerichZeit(...tag(0)), endeMs: zuerichZeit(...tag(7)), bonusMs: zuerichZeit(...tag(4), 18) };
}

const turnierVorlage = (id, aenderung = {}) => ({
  id,
  name: id,
  beschreibung: "",
  spiele: ["towerStack", "fishPond", "numberLine"],
  startMs: JETZT - STUNDE,
  endeMs: JETZT + 2 * TAG,
  versuche: 2,
  zaehlt: "bester",
  wertung: "platz",
  aufgaben: "gleich",
  sichtbar: "alle",
  verdeckt: false,
  aktiv: true,
  erstelltMs: 1,
  updatedAtMs: 1,
  ...aenderung,
});
const HERBST = "herbstcup-test2345";
const KOENIG = "koenigscup-test234";
const DAUER = "dauercup-test23456";
const GESCHICK = "geschickcup-test23";
const OHNE_GEGNER = "ohnegegner-test234";
const LEVEL_EINS = "levelcup-test23456";
const OHNE_ENDE = Date.UTC(9999, 11, 31);
const TURNIERE = {
  turniere: [
    turnierVorlage(HERBST, { name: "Herbstcup", beschreibung: "Wer gewinnt, wählt das Znacht." }),
    turnierVorlage("familie-geheim2345", { name: "Familienabend", sichtbar: "link", spiele: ["numberLine", "tileMemory"], versuche: 0 }),
    turnierVorlage("bald-test23456789", { name: "Wintercup", startMs: JETZT + 3 * STUNDE }),
    // Eben vorbei: Zwölf Stunden lang steht es noch auf der Startseite.
    turnierVorlage("vorbei-test2345678", { name: "Sommercup", startMs: JETZT - 2 * TAG, endeMs: JETZT - 2 * STUNDE }),
    // Seit einem Tag vorbei: Es steht nicht mehr auf der Startseite.
    turnierVorlage("gestern-test234567", { name: "Gesterncup", startMs: JETZT - 3 * TAG, endeMs: JETZT - TAG }),
    turnierVorlage("alt-test234567890", { name: "Frühlingscup", startMs: JETZT - 20 * TAG, endeMs: JETZT - 10 * TAG }),
    turnierVorlage("pause-test2345678", { name: "Pausencup", aktiv: false }),
    turnierVorlage("verdeckt-test23456", { name: "Blindcup", sichtbar: "link", verdeckt: true }),
    turnierVorlage("zufall-test2345678", { name: "Würfelcup", sichtbar: "link", aufgaben: "zufall", spiele: ["numberLine"] }),
    // Wer vorne liegt, wartet: König führt in beiden Spielen allein, Leo
    // liegt im Turmbau hinter ihm.
    turnierVorlage(KOENIG, { name: "Königscup", sichtbar: "link", startMs: JETZT - 30 * MINUTE, spiele: ["towerStack", "fishPond"], versuche: 0, spitzeWartet: true }),
    // Ohne Zeitlimite: das Ende, das nie kommt (turnier.js, OHNE_ENDE).
    turnierVorlage(DAUER, { name: "Dauercup", sichtbar: "link", startMs: JETZT - 20 * MINUTE, endeMs: OHNE_ENDE }),
    // Die drei Geschicklichkeitsspiele, die ihre Welt aus dem Zufall bauen.
    turnierVorlage(GESCHICK, { name: "Geschickcup", sichtbar: "link", startMs: JETZT - 10 * MINUTE, spiele: ["bridgeBuilder", "dartWheel", "vineSwing", "tunnelFlight", "driftRace", "planetHop", "moonLander", "gravityRun", "hillGlide", "balloonRide", "skiSlalom", "frogHop", "ropeWalk", "craneHarbor", "wireLoop", "twinLanes", "keepyUppy", "juggler", "highDive", "skyDive", "lumberCut", "batEcho", "timeNinja", "freeDive", "flockFlight", "waveRide", "stoneSkip", "iceRun", "cliffFlight", "hammerThrow", "duckCrossing", "mineCart", "twinRotor", "eyeMeasure", "fireRope", "flagCommand", "timeSense", "speedClimb", "freeHand", "mindsEye", "iceStock", "ridgeRun", "chimneySweep", "roofRun", "stampMill", "beeFlight", "marsRover", "mirrorLake", "soapBubble", "pondSkater", "poleSwitch", "liftBoy", "bellTower", "pufferFish", "snowBall", "hedgeRun", "flipperTower", "signalBox", "spinWorld", "ropeBridge", "clockRewind", "thinIce", "sheepDog", "fishPond", "chalkTrack", "fireworks", "lightningRod", "avalancheBeacon", "dominoRun", "summerSnowman", "stormEye", "dulcimer", "ropeTeam", "fleaCircus", "mopedFlip", "lighthouse", "doppelganger", "mirrorCabinet", "iceAxe", "glowWorm", "safeCrack", "airTraffic", "iceDrill", "icePalace", "fuseSpark", "shadowPlay", "lampLighter", "pianoHoist"], versuche: 0 }),
    // Ohne Gegner beim Spielen (geist.js).
    turnierVorlage(OHNE_GEGNER, { name: "Stillcup", sichtbar: "link", startMs: JETZT - 5 * MINUTE, spiele: ["towerStack"], versuche: 0, ohneGeist: true }),
    // Gleiches Level wie Platz 1: jeder Versuch ist der erste (turnier.js).
    turnierVorlage(LEVEL_EINS, { name: "Levelcup", sichtbar: "link", startMs: JETZT - 5 * MINUTE, spiele: ["numberLine"], versuche: 0, aufgaben: "wieErster" }),
  ],
  // Im Herbstcup: Turmbau Grosi 30, Leo 25, Mia 20; Fischteich Leo 12, Mia 3;
  // im dritten Spiel noch niemand. Im Schnitt der gespielten Plätze ist das
  // Grosi 1 (nur Turmbau), Leo (2+1)/2 = 1,5, Mia (3+2)/2 = 2,5 – wer ein
  // Spiel auslässt, hat keinen Nachteil.
  eintraege: [
    { turnier: HERBST, game: "towerStack", spieler: "mini_vorherdagewesen", name: "Grosi", punkte: 30, versuche: 2, offen: false, updatedAtMs: 1000 },
    { turnier: HERBST, game: "towerStack", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 25, versuche: 1, offen: false, updatedAtMs: 1100 },
    { turnier: HERBST, game: "towerStack", spieler: "mini_miamiamiamia", name: "Mia", punkte: 20, versuche: 1, offen: false, updatedAtMs: 1200 },
    { turnier: HERBST, game: "fishPond", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 12, versuche: 1, offen: false, updatedAtMs: 1300 },
    { turnier: HERBST, game: "fishPond", spieler: "mini_miamiamiamia", name: "Mia", punkte: 3, versuche: 2, offen: false, updatedAtMs: 1400 },
    { turnier: "verdeckt-test23456", game: "towerStack", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 25, versuche: 1, offen: false, updatedAtMs: 1100 },
    { turnier: KOENIG, game: "towerStack", spieler: "mini_koenigkoenig", name: "König", punkte: 30, versuche: 3, offen: false, updatedAtMs: 1000 },
    { turnier: KOENIG, game: "towerStack", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 20, versuche: 1, offen: false, updatedAtMs: 1100 },
    { turnier: KOENIG, game: "fishPond", spieler: "mini_koenigkoenig", name: "König", punkte: 9, versuche: 1, offen: false, updatedAtMs: 1200 },
    { turnier: LEVEL_EINS, game: "numberLine", spieler: "mini_levellevellevel", name: "Lea", punkte: 4, versuche: 4, offen: false, updatedAtMs: 1000 },
  ],
  // Die Rekorde im Herbstcup (Reiter «Rekorde»), der neuste zuerst: Grosi
  // holt den im Turmbau (steht), davor Leo im Fischteich (steht) und im
  // Turmbau (überboten). Kim gibt es nicht mehr – ihr Eintrag ist gelöscht,
  // ihr Rekord fällt weg.
  rekorde: [
    { turnier: HERBST, game: "towerStack", spieler: "mini_vorherdagewesen", name: "Grosi", punkte: 30, nr: 2, zeitMs: JETZT - 5 * MINUTE },
    { turnier: HERBST, game: "towerStack", spieler: "mini_kimkimkimkimkim", name: "Kim", punkte: 28, nr: 1, zeitMs: JETZT - 70 * MINUTE },
    { turnier: HERBST, game: "fishPond", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 12, nr: 1, zeitMs: JETZT - 2 * STUNDE },
    { turnier: HERBST, game: "towerStack", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 25, nr: 1, zeitMs: JETZT - 3 * STUNDE },
  ],
};

// Eine Seite, auf der es die Turniere von oben gibt.
async function mitTurnieren(adresse, { viewport, vorher } = {}) {
  const { kontext, seite } = await neueSeite(viewport);
  await seite.addInitScript((daten) => { window.__miniTurniereAnfang = daten; }, TURNIERE);
  if (vorher) await seite.addInitScript(vorher);
  await seite.goto(`${BASIS}${adresse}`, { waitUntil: "load" });
  return { kontext, seite };
}

// Ins Spiel im Turnier. Wer schon einen Namen hat, kommt ohne Tafel hinein;
// sonst fragt sie danach, und nur danach.
async function turnierLos(seite, name) {
  await seite.waitForFunction(() => window.LernappTurnier?.stand?.().freigegeben || document.querySelector(".tn-tor .tn-los"),
    null, { timeout: 8000 });
  if (await seite.locator(".tn-tor .tn-los").count()) {
    await seite.locator(".tn-tor .mini-namensfeld input").fill(name);
    await seite.click(".tn-tor .tn-los");
  }
  await seite.waitForFunction(() => !document.querySelector(".tn-tor"), null, { timeout: 4000 });
}

// Einen Bereich des Adminbereichs aufklappen (Wochencup, Turniere, Spiele,
// Spieler). Ist er schon offen, bleibt er so. Bis Dezember 2026 taten das die
// Kacheln oben; dort steht jetzt die Aktivität.
async function bereichAuf(seite, id) {
  const schalter = seite.locator(`#adm-${id} > .adm-block-kopf .adm-klapp-knopf`);
  await schalter.waitFor({ timeout: 8000 });
  if (await schalter.getAttribute("aria-expanded") !== "true") await schalter.click();
}

// Klassen, die auf der Seite stehen und im Stylesheet keine Regel haben.
async function klassenOhneRegel(seite) {
  const klassen = await seite.evaluate(() => {
    const raus = new Set();
    for (const knoten of document.querySelectorAll("*")) {
      const roh = knoten.getAttribute("class");
      if (!roh) continue;
      for (const k of String(roh).split(/\s+/)) if (k) raus.add(k);
    }
    return [...raus];
  });
  return klassen.filter((k) => brauchtRegel(k) && !hatRegel(k));
}

// Turmbau zu Ende spielen, bis die Zahl der Runde dasteht. Anders als unten
// wird nicht auf irgendeine Tafel gewartet: Im Turnier steht vor dem Spiel
// schon eine.
async function spieleZuEnde(seite) {
  const { breit, hoch } = await seite.evaluate(() => ({ breit: window.innerWidth, hoch: window.innerHeight }));
  for (let tipp = 0; tipp < 150; tipp += 1) {
    if (await seite.locator(".cm-result-score").count()) return true;
    await seite.mouse.click(Math.round(breit / 2), Math.round(hoch * 0.75));
    await seite.waitForTimeout(120);
  }
  return Boolean(await seite.locator(".cm-result-score").count());
}

// Turmbau zu Ende spielen: tippen, bis die Tafel steht. Irgendwann trifft ein
// Block daneben – das ist das Ende der Runde.
async function spieleTurmbauZuEnde(seite) {
  // Getippt wird in die Mitte der Bühne, nicht auf einen festen Punkt: Auf
  // einem flachen Fenster läge der ausserhalb, und die Runde käme nie zu
  // einem Ende.
  const { breit, hoch } = await seite.evaluate(() => ({ breit: window.innerWidth, hoch: window.innerHeight }));
  const x = Math.round(breit / 2);
  const y = Math.round(hoch * 0.75);
  for (let tipp = 0; tipp < 120; tipp += 1) {
    if (await seite.locator(".cm-panel").count()) return true;
    await seite.mouse.click(x, y);
    await seite.waitForTimeout(120);
  }
  return Boolean(await seite.locator(".cm-panel").count());
}

try {
  // --- 4g88. Klavierzügler: Zwei Seile, ein Balken, ein Flügel auf Rollen ----
  // Der Balken steigt von selbst; links halten hebt das linke Ende, rechts
  // halten das rechte, das Stück rollt mit Trägheit zur tiefen Seite. Über
  // das Ende hinaus oder in ein offenes Fenster: aus. Im goldenen Fenster
  // wird geliefert. Geprüft am Kern (Haus, Kurve, Rollen, Ereignisse,
  // nachgebildete Spieler) und im Spiel (Steuerung, Tafel, Aufzeichnung).
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/klavierzuegler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.view?.cssW > 0 && window.LernappKlavierzuegler.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".klz-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler;
      const { K, kern, pilot } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const rund = (v, n = 100) => Math.round(v * n) / n;
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      const welt = (saat) => kern.neueWelt(wuerfel(saat));
      // Der Pilot im Spiel selbst, Bild für Bild, bis ins 12. Stockwerk; dann
      // zieht nur noch die rechte Seite.
      const spiel = (saat, sek = 1 / 60) => {
        H.halte(saat); neu(); H.autopilot(true); H.losGehts();
        for (let n = 0; n < 40000 && !st.endet; n += 1) {
          if (st.autopilot && st.S.kE >= 12) { H.autopilot(false); H.druecken("rechts"); }
          H.takt(sek);
        }
        const S = st.S;
        return { hoch: rund(S.hoch), lief: S.lieferungen, tg: S.trinkgeld, punkte: st.punkte, grund: st.grund, k: S.kE };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      H.autopilot(false); H.allesLos();

      // Das Haus über 12 Saaten: was in den ersten Stockwerken steht.
      const welten = Array.from({ length: 12 }, (_, i) => { const W = welt((i + 1) * 104729); kern.weltBis(W, 70); return W; });
      const arten = (W, k) => W.st[k].fenster.map((F) => F.art).filter((a) => a !== "zu").sort().join();
      const fest = { offen2: 0, gold5: 0, laden8: 0, vorher: 0, terrassen: 0, taube11: 0, boee16: 0, ruck21: 0, frueh: 0, weg: 0 };
      const oft = { fruehOffen: 0, spaetOffen: 0 };
      for (const W of welten) {
        if (arten(W, 1) !== "") fest.vorher += 1;
        if (arten(W, 2) !== "offen") fest.offen2 += 1;
        if (arten(W, 5) !== "gold") fest.gold5 += 1;
        if (arten(W, 8) !== "laden") fest.laden8 += 1;
        for (let k = 1; k < 8; k += 1) if (/laden/.test(arten(W, k))) fest.frueh += 1;
        for (let k = 1; k < 11; k += 1) if (W.st[k].ereignis) fest.frueh += 1;
        for (const k of [11, 21, 31, 41, 51]) if (W.st[k].art !== "terrasse" || W.st[k].fenster.length) fest.terrassen += 1;
        if (W.st[11].ereignis !== "taube") fest.taube11 += 1;
        if (W.st[16].ereignis !== "boee") fest.boee16 += 1;
        if (W.st[21].ereignis !== "ruck") fest.ruck21 += 1;
        for (let k = 2; k <= 70; k += 1) {
          const xs = W.st[k].fenster.filter((F) => F.art === "offen" || F.art === "laden").map((F) => F.x);
          // Immer gibt es eine Lücke, durch die ein Stück passt.
          if (!kern.luecken(xs).some(([a, b]) => b - a > 0.45)) fest.weg += 1;
          if (k <= 12) oft.fruehOffen += xs.length; else if (k > 50) oft.spaetOffen += xs.length;
        }
      }
      const kurve = { tempo: [0, 20, 60, 130, 200, 300].map((h) => rund(kern.tempo(h + K.Y0))), offen: [rund(oft.fruehOffen / 11 / 12), rund(oft.spaetOffen / 20 / 12)] };

      // Am Kern: die Seile, das Rollen, das Halten der Neigung.
      const lauf = (l, r, ms, vor = null) => { const S = kern.neuerLauf(welt(104729)); if (vor) vor(S); while (S.ms < ms && !S.aus) kern.schritt(S, l, r); return S; };
      const ruhe = lauf(false, false, 1000), links = lauf(true, false, 400), rechts = lauf(false, true, 400), beide = lauf(true, true, 1000);
      const S1 = lauf(true, false, 150); const n1 = kern.neigung(S1); for (let i = 0; i < 20; i += 1) kern.schritt(S1, false, false);
      const v1 = S1.v; for (let i = 0; i < 20; i += 1) kern.schritt(S1, false, false);
      const seile = { ruheX: ruhe.x, ruheN: kern.neigung(ruhe), ruheY: rund(kern.mitte(ruhe)), beideY: rund(kern.mitte(beide)), linksN: rund(kern.neigung(links)), linksV: rund(links.v), rechtsN: rund(kern.neigung(rechts)), rechtsV: rund(rechts.v), bleibt: Math.abs(kern.neigung(S1) - n1) < 0.05 && Math.abs(kern.neigung(S1)) > 0.05, rolltWeiter: S1.v > v1 && v1 > 0 };
      // Über das Ende, ins offene Fenster, ins goldene, die Uhr kippt.
      const rand = lauf(true, false, 5000);
      const W2 = welt(104729), F2 = W2.st[2].fenster.find((F) => F.art === "offen"), F5 = kern.weltBis(W2, 8) || W2.st[5].fenster.find((F) => F.art === "gold");
      const vorFenster = (F, x, stueck = "fluegel") => { const S = kern.neuerLauf(welt(104729)); S.yl = F.y0 - 0.2; S.yr = F.y0 - 0.2; S.x = x; S.kE = F.k; S.stueck = stueck; const ev = []; for (let i = 0; i < 260 && !S.aus; i += 1) { kern.schritt(S, false, false); for (const e of S.ereignis) ev.push(e.art); } return { aus: S.aus, wie: S.verlust?.wie || "", lief: S.lieferungen, tg: S.trinkgeld, stueck: S.stueck, ev: ev.filter((e) => e !== "stock").join() }; };
      const offen = vorFenster(F2, F2.x + 0.3), vorbei = vorFenster(F2, F2.x + K.FB + 0.1), gold = vorFenster(F5, F5.x + 0.5);
      const uhr = kern.neuerLauf(welt(104729)); uhr.stueck = "uhr"; uhr.x = -2; for (let i = 0; i < 400 && !uhr.aus; i += 1) kern.schritt(uhr, true, false);
      // Jedes Stück rollt auf seine Art: wie weit nach demselben kurzen Zug.
      const rollt = {}; for (const s of kern.FOLGE) { const S = kern.neuerLauf(welt(104729)); S.stueck = s; for (let i = 0; i < 130; i += 1) kern.schritt(S, i < 14, i >= 50 && i < 64); rollt[s] = rund(S.x); }
      // Was rüttelt: Tauben ziehen ihr Ende hinunter, die Böe schiebt, das Seil gibt nach.
      const ereignis = (e, s, ms) => { const S = kern.neuerLauf(welt(104729)); S.yl = 60; S.yr = 60; S.kE = kern.stockBei(60); S[e] = { t: 0, s, da: false }; S.x = -s; const n = []; while (S.ms < ms && !S.aus) { kern.schritt(S, false, false); n.push(kern.neigung(S)); } return { an: rund(Math.max(...n.slice(0, 85).map(Math.abs))), n: rund(kern.neigung(S)), v: rund(S.v) }; };
      const taube = ereignis("taube", 1, 2300), ruck = ereignis("ruck", -1, 1500), boee = (() => { const S = kern.neuerLauf(welt(104729)); S.yl = 5.2; S.yr = 5.2; S.kE = 9; S.boee = { t: 0, s: 1, da: false }; S.x = -2.9; let vor = 0; while (S.ms < 3000) { kern.schritt(S, false, false); if (S.ms < 1300) vor = Math.max(vor, Math.abs(S.v)); } return { vor, x: rund(S.x), ev: S.boee === null || S.boee.da }; })();

      // Nachgebildete Spieler: Sie sehen spät, greifen daneben, schauen nicht weit.
      const spieler = (saat, art) => { const S = kern.neuerLauf(welt(saat)), P = pilot.pilotNeu({ saat, ...art }); while (!S.aus && S.ms < 400000) { const z = pilot.ziel(S, P); kern.schritt(S, z[0], z[1]); } return S; };
      const mitteVon = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const gruppe = (art, n = 21) => { const l = Array.from({ length: n }, (_, i) => spieler((i + 1) * 7919, art)); const t = l.map((S) => S.ms / 1000); return { t: Math.round(mitteVon(t)), p: mitteVon(l.map((S) => S.punkte)), tMax: Math.round(Math.max(...t)), wie: [...new Set(l.map((S) => S.verlust?.wie))].sort().join() }; };
      const stufen = {
        neuling: gruppe({ verzug: 0.3, vor: 0.3, takt: 0.2, k1: 1.0, k2: 0.11, vMax: 1.3, nMax: 0.22, tot: 0.06, streuX: 0.35, streuV: 0.4, streuT: 0.09, streuN: 0.015, weit: 2, neu: 1.0 }),
        geuebt: gruppe({ verzug: 0.25, vor: 0.7, takt: 0.14, k1: 1.4, k2: 0.15, vMax: 2.0, nMax: 0.28, tot: 0.04, streuX: 0.2, streuV: 0.22, streuT: 0.055, streuN: 0.012, weit: 3, neu: 0.6, eile: 0.15 }),
        koenner: gruppe({ verzug: 0.22, vor: 0.92, takt: 0.09, k1: 2.0, k2: 0.17, vMax: 3.0, nMax: 0.34, tot: 0.028, streuX: 0.09, streuV: 0.1, streuT: 0.03, streuN: 0.01, weit: 3, neu: 0.3, eile: 0.4 }),
        pilot: gruppe({}, 9),
      };
      // Wer nichts tut, nur eine Seite oder beide hält, wild drückt oder in
      // einer Ecke sitzen bleibt, kommt nicht weit.
      const dumm = (f) => { const l = Array.from({ length: 12 }, (_, i) => { const S = kern.neuerLauf(welt((i + 1) * 7919)), r = wuerfel(i + 99), m = { n: 0 }; while (!S.aus && S.ms < 200000) { const [a, b] = f(S, r, m); kern.schritt(S, a, b); } return S.punkte; }); return Math.max(...l); };
      const gegen = {
        nichts: dumm(() => [false, false]), links: dumm(() => [true, false]), beide: dumm(() => [true, true]),
        wild: dumm((S, r, m) => { if (m.n <= S.tick) { m.n = S.tick + 5 + r() * 30; m.l = r() < 0.5; m.r = r() < 0.5; } return [m.l, m.r]; }),
        ecke: Math.max(...[-3, -2.4, -1.7, 1.2, 1.7, 2.4, 3].map((x) => dumm((S) => { S.x = x; S.v = 0; S.goldK = kern.stockBei(kern.mitte(S)); return [false, false]; }))),
      };
      H.halte(null);
      return { genau, nochmal, fest, kurve, seile, rand: { wie: rand.verlust?.wie, ms: rand.ms }, offen, vorbei, gold, uhr: uhr.verlust?.wie, rollt, taube, ruck, boee, stufen, gegen, bild: H.bild.ok };
    });
    pruefe(satz === "Halte ← oder → (oder die Maus): Dieses Ende steigt, das Stück rollt zum anderen. Offene Fenster meiden, im goldenen abliefern!",
      `Klavierzügler: Vor dem Start steht die Regel nicht da: ${satz}`);
    pruefe(befund.genau.every((r) => r.k >= 12 && r.lief >= 1 && r.punkte >= 40 && r.grund !== "") && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Klavierzügler: Der Pilot kommt nicht in jedem Haus ins 12. Stockwerk (mit einer Lieferung), oder dasselbe Haus gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(Object.values(befund.fest).every((n) => n === 0),
      `Klavierzügler: Neues kommt nicht einzeln und an fester Stelle (offen im 2., gold im 5., Rollladen im 8., Tauben im 11., Böe im 16., Seil im 21. Stock, Terrassen), oder ein Stockwerk hat keinen Weg: ${JSON.stringify(befund.fest)}`);
    {
      const k = befund.kurve, steigt = (l) => l.every((v, i) => i === 0 || v > l[i - 1]);
      pruefe(steigt(k.tempo) && k.tempo[0] < 1.1 && k.tempo[5] > 3.5 && k.offen[1] > k.offen[0] * 1.3, `Klavierzügler: Es wird nicht schneller oder nicht dichter: ${JSON.stringify(k)}`);
    }
    {
      const { seile: s, rand, offen, vorbei, gold, uhr, rollt, taube, ruck, boee } = befund;
      pruefe(s.ruheX === 0 && s.ruheN === 0 && s.ruheY > 1.9 && s.beideY > s.ruheY + 1 && s.linksN < -0.08 && s.linksV > 0.05 && s.rechtsN > 0.08 && s.rechtsV < -0.05 && s.bleibt && s.rolltWeiter && rand.wie === "rechts" && rand.ms < 4000,
        `Klavierzügler: Die Seile heben nicht ihr Ende, die Neigung bleibt nicht, oder das Stück rollt nicht zur tiefen Seite und hinunter: ${JSON.stringify({ s, rand })}`);
      pruefe(offen.aus && offen.wie === "offen" && !vorbei.aus && gold.lief === 1 && gold.tg >= 10 && gold.stueck === "fass" && /lieferung.*aufgesetzt/.test(gold.ev) && !gold.aus && uhr === "uhr",
        `Klavierzügler: Offenes Fenster, goldenes Fenster oder die kippende Standuhr wirken nicht wie beschrieben: ${JSON.stringify({ offen, vorbei, gold, uhr })}`);
      pruefe(rollt.kaese > rollt.fluegel * 1.15 && new Set(Object.values(rollt)).size >= 4 && taube.an < 0.01 && taube.n < -0.05 && Math.abs(ruck.n) > 0.08 && boee.vor === 0 && boee.x > -2.7,
        `Klavierzügler: Die Stücke rollen alle gleich, oder Tauben, Seil und Böe wirken nicht (oder ohne Ansage): ${JSON.stringify({ rollt, taube, ruck, boee })}`);
    }
    {
      const { neuling, geuebt, koenner, pilot } = befund.stufen, g = befund.gegen;
      pruefe(neuling.t >= 7 && neuling.t <= 26 && geuebt.t > neuling.t && geuebt.p > neuling.p * 1.3 && koenner.t >= geuebt.t * 1.6 && koenner.p > geuebt.p * 2.5 && koenner.tMax <= 260 && pilot.p > koenner.p && pilot.tMax < 400,
        `Klavierzügler: Die nachgebildeten Spieler trennen sich nicht (Neuling, geübt, Könner, Pilot) oder spielen zu kurz oder zu lang: ${JSON.stringify(befund.stufen)}`);
      pruefe(g.nichts <= 15 && g.links <= 10 && g.beide <= 20 && g.wild <= 40 && g.ecke <= 110, `Klavierzügler: Wer nichts tut, wild drückt oder in der Ecke sitzt, kommt zu weit: ${JSON.stringify(g)}`);
    }

    // Finger: links, rechts, beide zugleich; dann Tasten und Maus. Der erste
    // Druck startet und zählt schon; die Seite rollt nicht.
    const finger = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler, st = H.state, host = document.querySelector("#klz-stage");
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
      const r = document.querySelector(".klz-feld").getBoundingClientRect();
      const zeig = (art, id, q) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: "touch", clientX: r.left + r.width * q, clientY: r.top + r.height * 0.8, bubbles: true }));
      const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const vor = st.phase;
      zeig("pointerdown", 5, 0.2); const los = st.phase; weiter(12); const links = [st.S.l, st.S.r, H.kern.neigung(st.S)];
      zeig("pointerdown", 6, 0.8); weiter(2); const beide = [st.S.l, st.S.r];
      zeig("pointerup", 5, 0.2); weiter(12); const rechts = [st.S.l, st.S.r]; zeig("pointerup", 6, 0.8); weiter(2);
      // Ein ganz kurzer Tipp zwischen zwei Bildern zählt trotzdem.
      const yl = st.S.vl; zeig("pointerdown", 7, 0.1); zeig("pointerup", 7, 0.1); H.takt(0.0115); const tipp = st.S.l || st.S.vl > yl;
      return { vor, los, links, beide, rechts, frei: [haelt(st.S)], tipp, rollt: window.scrollY };
      function haelt(S) { return S.r; }
    });
    await seite.waitForTimeout(700);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".klz-prompt")).opacity);
    const nachTaste = async (taste, n = 6) => { await seite.keyboard.down(taste); const s = await seite.evaluate((n) => { const H = window.LernappKlavierzuegler; for (let i = 0; i < n; i += 1) H.takt(1 / 60); return [H.state.phase, H.state.S.l, H.state.S.r]; }, n); await seite.keyboard.up(taste); return s.join(); };
    await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    const tasten = { links: await nachTaste("ArrowLeft"), rechts: await nachTaste("ArrowRight"), a: await nachTaste("a"), l: await nachTaste("l"), beide: await nachTaste("ArrowUp") };
    await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const kasten = await seite.locator(".klz-feld").boundingBox();
    await seite.mouse.move(kasten.x + kasten.width * 0.8, kasten.y + kasten.height * 0.6);
    await seite.mouse.down();
    const maus = await seite.evaluate(() => { const H = window.LernappKlavierzuegler; for (let i = 0; i < 6; i += 1) H.takt(1 / 60); return [H.state.phase, H.state.S.l, H.state.S.r].join(); });
    await seite.mouse.up();
    pruefe(finger.vor === "bereit" && finger.los === "spiel" && finger.links[0] && !finger.links[1] && finger.links[2] < -0.02 && finger.beide.every(Boolean) && !finger.rechts[0] && finger.rechts[1] && !finger.frei[0] && finger.tipp && finger.rollt === 0 && weg === "0"
      && tasten.links === "spiel,true,false" && tasten.rechts === "spiel,false,true" && tasten.a === "spiel,true,false" && tasten.l === "spiel,false,true" && tasten.beide === "spiel,true,true" && maus === "spiel,false,true",
      `Klavierzügler: Finger, Tasten oder Maus ziehen nicht ihre Seite (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg, tasten, maus })}`);

    // Eine Lieferung, dann über den Rand: Die Tafel zeigt Meter + Trinkgeld.
    await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 40000 && !st.endet; n += 1) { if (st.autopilot && st.S.lieferungen >= 1 && !st.S.lieferung) { H.autopilot(false); H.druecken("links"); } H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1500);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappKlavierzuegler.state, S = st.S;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, tg: S.trinkgeld, lief: S.lieferungen };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.lief === 1 && k.length === 6 && k[0] === `${tafel.punkte - tafel.tg} m hoch` && k[1] === String(tafel.punkte - tafel.tg)
      && /^1 Lieferung/.test(k[2]) && k[3] === `+ ${tafel.tg}` && k[4] === "zusammen" && k[5] === String(tafel.punkte) && /^Das Weinfass .+ · \d+ Sekunden$/.test(tafel.text),
      `Klavierzügler: Nach dem Ende steht keine Tafel mit Punkten, Metern + Trinkgeld, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Klavierzügler: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL: Das flache Bild zeigt dieselbe Welt, und das Spiel läuft.
    await seite.goto(`${BASIS}/klavierzuegler?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.view?.cssW > 0 && window.LernappKlavierzuegler.state.S, null, { timeout: 15000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 700; n += 1) H.takt(1 / 60);
      H.zeichnen();
      const c = document.querySelector(".klz-hud"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < d.length; i += 4 * 997) farben.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
      return { ok: H.bild.ok, farben: farben.size, k: H.state.S.kE, aus: H.state.S.aus };
    });
    pruefe(!flach.ok && flach.farben > 20 && flach.k >= 3 && !flach.aus, `Klavierzügler: Ohne WebGL gibt es kein Bild: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: dasselbe Haus, zur selben Zeit
    // am selben Ort, dieselbe Neigung, dieselbe Lieferung (mit Klang), am
    // Schluss der Absturz, dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__zuegeln")) return;
      sessionStorage.setItem("__zuegeln", "1");
      localStorage.setItem("mini.name", "Zügelfrau");
    });
    await seite.goto(`${BASIS}/klavierzuegler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.view?.cssW > 0 && window.LernappKlavierzuegler.state.S, null, { timeout: 15000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler, st = H.state, weg = [];
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 40000 && !st.endet; n += 1) {
        if (st.autopilot && st.S.lieferungen >= 1 && !st.S.lieferung) { H.autopilot(false); H.druecken("rechts"); }
        H.takt(1 / 60);
        if (!st.endet) weg.push([Math.round(st.S.ms), st.S.x, st.S.yl, st.S.yr]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("pianoHoist_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappKlavierzuegler.state, kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`pianoHoist_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 64 : -1, punkte: st.punkte, grund: st.grund, lief: st.S.lieferungen, liefTon: toene.filter((t) => t === "klavierzuegler.lieferung").length, krach: toene.filter((t) => t === "klavierzuegler.krach").length, kurs: window.LernappKlavierzuegler.kursText(30) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "k1" && gespielt.mitOrt && gespielt.aus === 64 && gespielt.lief === 1 && gespielt.grund !== "" && gespielt.liefTon === 1 && gespielt.krach === 1,
      `Klavierzügler: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/klavierzuegler?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.state?.phase === "zuschauen", null, { timeout: 15000 }).catch(() => {});
    const kurs = await seite.evaluate(() => { window.LernappKlavierzuegler.guete(0.3); return window.LernappKlavierzuegler.kursText(30); });
    pruefe(kurs === gespielt.kurs && kurs.length > 200, `Klavierzügler: Beim Zuschauen entsteht ein anderes Haus:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappKlavierzuegler.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([st.S.ms, st.S.x, st.S.yl, st.S.yr]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappKlavierzuegler.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), lief: st.S.lieferungen, liefTon: toene.filter((t) => t === "klavierzuegler.lieferung").length, krach: toene.filter((t) => t === "klavierzuegler.krach").length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(Math.abs(q[1] - p[1]), Math.abs(q[2] - p[2]), Math.abs(q[3] - p[3])); });
      return { proben: weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    };
    await beobachten(false);
    // Beim Zuschauen lenkt der Finger nicht.
    await seite.mouse.move(80, 500);
    await seite.mouse.down();
    await seite.waitForTimeout(300);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappKlavierzuegler.state.phase }));
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappKlavierzuegler.state.phase === "zuschauen" && !window.LernappKlavierzuegler.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.lief === 1 && nachher.phase === "zuschauen",
        `Klavierzügler: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, nachher })}`);
      pruefe(a.liefTon === 1 && a.krach === 1 && a.vorTafel >= 700 && neben.gleich > 60 && neben.max < 1e-9,
        `Klavierzügler: Beim ${wie}n Zuschauen fehlt der Klang der Lieferung, der Absturz vor der Tafel, oder das Stück ist nicht dort, wo es war: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }

  // --- 4g2. Die Geschicklichkeitsspiele: derselbe Lauf -----------------------------
  // Diese bauen ihre Welt aus dem Zufall – Pfeiler, Scheiben, Äste. Im
  // Turnier bekommen zwei Spieler im selben Versuch dieselbe Welt.
  for (const [adresse, titel, lies] of [
    ["/bruecke", "Brückenbauer", () => {
      const b = window.LernappBruecke;
      const reihe = [b.state.pfeiler[1]];
      for (let n = 1; n < 4; n += 1) reihe.push(b.neuerPfeiler(n, reihe[reihe.length - 1]));
      return reihe.map((q) => `${q.x.toFixed(3)}/${q.w.toFixed(3)}`).join(" ");
    }],
    ["/drehscheibe", "Drehscheibe", () => {
      const d = window.LernappDrehscheibe;
      const reihe = [d.state.scheibe, d.neueScheibe(1), d.neueScheibe(2), d.neueScheibe(3)];
      return reihe.map((q) => `${q.art}/${q.tempo.toFixed(4)}/${q.stecken.map((p) => p.w.toFixed(4))}/${q.aepfel.map((a) => a.w.toFixed(4))}`).join(" ");
    }],
    ["/liane", "Lianenschwung", () => {
      const l = window.LernappLiane;
      const aeste = l.state.anker.slice(0, 4).map((a) => `${a.x.toFixed(3)}/${a.y.toFixed(3)}`);
      const bananen = l.state.anker.map((a, i) => (a.bananen ? i : -1)).filter((i) => i >= 0).join(",");
      return `${aeste.join(" ")} | ${bananen}`;
    }],
    ["/tunnelflug", "Tunnelflug", () => {
      const T = window.LernappTunnelflug;
      T.tunnelBis(4000);
      return T.state.tunnel.punkte.slice(0, 180).map((p) => `${p.oben.toFixed(3)}/${p.unten.toFixed(3)}`).join(" ");
    }],
    ["/gratwanderung", "Gratwanderung", () => window.LernappGratwanderung.kursText(40)],
    ["/kaminfeger", "Kaminfeger", () => window.LernappKaminfeger.gasseText(1200)],
    ["/dachlaeufer", "Dachläufer", () => window.LernappDachlaeufer.kursText(8000)],
    ["/stampfwerk", "Stampfwerk", () => window.LernappStampfwerk.kursText(60)],
    ["/bienenflug", "Bienenflug", () => window.LernappBienenflug.kursText(40)],
    ["/marsrover", "Marsrover", () => window.LernappMarsrover.kursText(60)],
    ["/spiegelsee", "Spiegelsee", () => window.LernappSpiegelsee.kursText(60)],
    ["/seifenblase", "Seifenblase", () => window.LernappSeifenblase.kursText(60)],
    ["/wasserlaeufer", "Wasserläufer", () => window.LernappWasserlaeufer.kursText(60)],
    ["/polwechsel", "Polwechsel", () => window.LernappPolwechsel.kursText(60)],
    ["/liftboy", "Liftboy", () => window.LernappLiftboy.kursText(60)],
    ["/glockenturm", "Glockenturm", () => window.LernappGlockenturm.kursText(30)],
    ["/kugelfisch", "Kugelfisch", () => window.LernappKugelfisch.kursText(220)],
    ["/schneeball", "Schneeball", () => window.LernappSchneeball.kursText(60)],
    ["/heckenlaeufer", "Heckenläufer", () => window.LernappHeckenlaeufer.kursText(40)],
    ["/flipperturm", "Flipperturm", () => window.LernappFlipperturm.kursText(30)],
    ["/stellwerk", "Stellwerk", () => window.LernappStellwerk.kursText(40)],
    ["/drehwelt", "Drehwelt", () => window.LernappDrehwelt.kursText(12)],
    ["/haengebruecke", "Hängebrücke", () => window.LernappHaengebruecke.kursText(120)],
    ["/zeitdreher", "Zeitdreher", () => window.LernappZeitdreher.kursText(30)],
    ["/duenneseis", "Dünnes Eis", () => window.LernappDuennesEis.kursText(400)],
    ["/huetehund", "Hütehund", () => window.LernappHuetehund.kursText(20)],
    ["/kreidebahn", "Kreidebahn", () => window.LernappKreidebahn.kursText(20)],
    ["/feuerwerker", "Feuerwerker", () => window.LernappFeuerwerker.kursText(30)],
    ["/blitzfaenger", "Blitzfänger", () => window.LernappBlitzfaenger.kursText(40)],
    ["/lawinenpieps", "Lawinenpieps", () => window.LernappLawinenpieps.kursText(12)],
    ["/dominobahn", "Dominobahn", () => window.LernappDominobahn.kursText(20)],
    ["/schneemann", "Schneemann im Sommer", () => window.LernappSchneemann.kursText(20)],
    ["/sturmauge", "Auge des Sturms", () => window.LernappSturmauge.kursText(20)],
    ["/hackbrett", "Hackbrett", () => window.LernappHackbrett.kursText(60)],
    ["/abseilen", "Abseilen", () => window.LernappAbseilen.kursText(40)],
    ["/flohzirkus", "Flohzirkus", () => window.LernappFlohzirkus.kursText(20)],
    ["/toeffli", "Töffli", () => window.LernappToeffli.kursText(20)],
    ["/leuchtturm", "Leuchtturm", () => window.LernappLeuchtturm.kursText(30)],
    ["/doppelgaenger", "Doppelgänger", () => window.LernappDoppelgaenger.kursText(20)],
    ["/spiegelkabinett", "Spiegelkabinett", () => window.LernappSpiegelkabinett.kursText(20)],
    ["/pickel", "Pickel", () => window.LernappPickel.kursText(20)],
    ["/gluehwurm", "Glühwurm", () => window.LernappGluehwurm.kursText(20)],
    ["/tresor", "Tresor", () => window.LernappTresor.kursText(20)],
    ["/fluglotse", "Fluglotse", () => window.LernappFluglotse.kursText(20)],
    ["/eisbohrer", "Eisbohrer", () => window.LernappEisbohrer.kursText(20)],
    ["/eispalast", "Eispalast", () => window.LernappEispalast.kursText(20)],
    ["/zuendschnur", "Zündschnur", () => window.LernappZuendschnur.kursText(20)],
    ["/schattentheater", "Schattentheater", () => window.LernappSchattentheater.kursText(20)],
    ["/laternenanzuender", "Laternenanzünder", () => window.LernappLaternenanzuender.kursText(20)],
    ["/klavierzuegler", "Klavierzügler", () => window.LernappKlavierzuegler.kursText(20)],
    ["/drift", "Drift-Rennen", () => {
      const D = window.LernappDrift;
      D.bahnBis(6000);
      return D.state.bahn.kurven.slice(0, 10).map((k) => `${k.px.toFixed(2)}/${k.py.toFixed(2)}/${k.R.toFixed(2)}/${k.sig}`).join(" ");
    }],
    ["/planeten", "Planetenhüpfer", () => {
      const P = window.LernappPlaneten;
      P.planetenBis(14);
      return P.state.planeten.slice(0, 14).map((p) => `${p.x.toFixed(2)}/${p.y.toFixed(2)}/${p.r.toFixed(2)}/${p.luft.toFixed(2)}/${p.bahn ? p.bahn.amp.toFixed(2) : "-"}/${p.mond ? p.mond.bahnR.toFixed(2) : "-"}`).join(" ");
    }],
    ["/mondlandung", "Mondlandung", () => {
      const M = window.LernappMondlandung;
      M.bodenBei(3000);
      return M.state.platten.slice(0, 6).map((p) => `${p.x0.toFixed(2)}/${p.x1.toFixed(2)}/${p.y.toFixed(2)}`).join(" ")
        + ` | ${[500, 900, 1500, 2200].map((x) => M.bodenBei(x).toFixed(2)).join(" ")}`;
    }],
    ["/schwerkraft", "Schwerkraft-Läufer", () => {
      const S = window.LernappSchwerkraft;
      S.korridorBis(6000);
      const bahn = (n) => S.state.bahnen[n].slice(0, 16).map((t) => `${t.x0.toFixed(1)}-${t.x1.toFixed(1)}:${t.art}`).join(",");
      return `${bahn(0)} | ${bahn(1)} | ${S.state.bloecke.slice(0, 6).map((b) => `${b.x0.toFixed(1)}/${b.bahn}`).join(",")} | ${S.state.stege.slice(0, 4).map((t) => `${t.x0.toFixed(1)}-${t.x1.toFixed(1)}:${t.oben}/${t.unten}`).join(",")}`;
    }],
    ["/huegel", "Hügelflieger", () => {
      const H = window.LernappHuegel;
      H.bodenBei(6000);
      return H.state.huegel.slice(0, 24).map((p) => `${p.x.toFixed(2)}/${p.y.toFixed(2)}`).join(" ");
    }],
    ["/ballon", "Windschichten", () => {
      const B = window.LernappBallon;
      B.weltBis(8000);
      const w = B.state.welt;
      return w.schichten.slice(0, 8).map((s) => `${s.x0.toFixed(2)}/${s.a.toFixed(2)}/${s.b.toFixed(2)}`
        + `/${s.grenzen.map((g) => `${g.y.toFixed(2)}:${g.A.toFixed(2)}`).join(",")}`
        + `/${s.baender.map((b) => b.w.toFixed(2)).join(",")}`).join(" ")
        + ` | ${w.punkte.slice(0, 240).map((p) => p.boden.toFixed(2)).join(" ")}`
        + ` | ${w.wolken.slice(0, 6).map((wo) => `${wo.x.toFixed(1)}/${wo.unten.toFixed(1)}/${wo.kreise.length}`).join(" ")}`
        + ` | ${w.decke.slice(0, 20).map((d) => d.y.toFixed(1)).join(" ")}`;
    }],
    ["/slalom", "Slalom", () => {
      const S = window.LernappSlalom;
      S.toreBisNr(14);
      const piste = [400, 1500, 4000].map((y) => S.pisteBei(y).toFixed(3)).join(" ");
      return `${piste} | ${S.state.kurs.tore.slice(0, 14).map((t) => `${t.x.toFixed(2)}/${t.y.toFixed(2)}/${t.breite.toFixed(2)}`).join(" ")}`;
    }],
    ["/seiltaenzer", "Seiltänzer", () => {
      const T = window.LernappSeiltaenzer;
      T.weltBis(3000);
      const w = T.state.welt;
      return w.masten.slice(0, 8).map((m) => Math.round(m.x)).join(",")
        + " | " + w.ereignisse.slice(0, 8).map((b) => `${b.art}${Math.round(b.x0)}-${Math.round(b.x1)}:${b.dir}:${Math.round(b.G * 100)}`).join(" ");
    }],
    ["/kranhafen", "Kranhafen", () => {
      const p = window.LernappKranhafen.plan();
      return JSON.stringify({
        schiffe: p.schiffe.slice(0, 8).map((s) => [s.art, s.platz, Math.round(s.weite * 100), Math.round(s.periode * 1000), Math.round(s.wind * 1000),
          s.spalten.map((sp) => `${sp.x}/${sp.soll}/${sp.farbe}`).join(","), (s.farben || []).join(""), s.zeit || 0]),
        kisten: p.kisten.slice(0, 8).map((k) => [k.farbe, Math.round(k.weite * 100), Math.round(k.periode * 1000), k.seite, Math.round(k.kMitte * 100)]),
      });
    }],
    ["/frosch", "Froschsprung", () => {
      const F = window.LernappFrosch;
      F.blaetterBis(14);
      return F.state.blaetter.slice(0, 14).map((b) => `${b.x0.toFixed(2)}/${b.r.toFixed(2)}/${b.amp.toFixed(2)}/${b.phase.toFixed(3)}`).join(" ");
    }],
    ["/draht", "Heisser Draht", () => {
      const D = window.LernappDraht;
      D.drahtBis(6000);
      const d = D.state.draht;
      return d.punkte.slice(0, 40).map((p) => `${p.s.toFixed(2)}/${p.q.toFixed(2)}/${p.f.toFixed(2)}`).join(" ")
        + " | " + d.beweg.slice(0, 6).map((b) => `${b.art}:${b.s0.toFixed(1)}-${b.s1.toFixed(1)}/${b.B.toFixed(2)}/${b.ph.toFixed(3)}`).join(" ");
    }],
    ["/spuren", "Zwei Spuren", () => {
      const Z = window.LernappSpuren;
      Z.planBis(6000);
      return Z.welt().slice(0, 60).map((d) => `${d.bahn}${d.spur}${d.art}@${d.y.toFixed(2)}`).join(" ");
    }],
    ["/ball", "Ball hochhalten", () => {
      const B = window.LernappBall;
      B.planBis(80);
      const p = B.state.plan;
      return p.ringe.slice(0, 8).map((r) => `${r.ab}:${r.x.toFixed(2)}/${r.y.toFixed(2)}/${r.innen.toFixed(2)}`).join(" ")
        + ` | ${p.boeen.slice(0, 6).map((b) => `${b.ab}:${b.dir}:${b.staerke.toFixed(2)}/${b.dauer.toFixed(2)}`).join(" ")}`
        + ` | ${p.voegel.slice(0, 5).map((v) => `${v.ab}:${v.dir}:${v.y.toFixed(2)}`).join(" ")}`
        + ` | ${p.balken.slice(0, 4).map((s) => `${s.ab}:${s.seite}:${s.y.toFixed(2)}/${s.lang.toFixed(2)}`).join(" ")}`;
    }],
    // Die mit neuen Mechaniken: Jedes beschreibt seine gewürfelte Welt
    // selbst (weltText) – dieselbe Saat, derselbe Text.
    ["/jongleur", "Jongleur", () => window.LernappJongleur.weltText()],
    ["/turmspringen", "Turmspringen", () => window.LernappTurmspringen.weltText()],
    ["/fallschirm", "Fallschirm", () => window.LernappFallschirm.weltText()],
    ["/holzfaeller", "Holzfäller", () => window.LernappHolzfaeller.weltText()],
    ["/fledermaus", "Fledermaus", () => window.LernappFledermaus.weltText()],
    ["/ninja", "Zeitlupen-Ninja", () => window.LernappNinja.weltText()],
    ["/freitaucher", "Freitaucher", () => window.LernappFreitaucher.weltText()],
    ["/schwarm", "Schwarm", () => window.LernappSchwarm.weltText()],
    ["/welle", "Die Welle", () => window.LernappWelle.weltText()],
    ["/steinhuepfer", "Steinhüpfer", () => window.LernappSteinhuepfer.weltText()],
    ["/eiskanal", "Eiskanal", () => window.LernappEiskanal.weltText()],
    ["/felsflug", "Felsflug", () => window.LernappFelsflug.weltText()],
    ["/hammerwurf", "Hammerwurf", () => window.LernappHammerwurf.weltText()],
    ["/entenfamilie", "Entenfamilie", () => window.LernappEntenfamilie.weltText()],
    ["/grubenlore", "Höhlenfahrt", () => window.LernappGrubenlore.weltText()],
    ["/rotoren", "Zwei Rotoren", () => window.LernappRotoren.weltText()],
    ["/augenmass", "Augenmass", () => window.LernappAugenmass.weltText()],
    ["/feuerseil", "Feuerseil", () => window.LernappFeuerseil.weltText()],
    ["/flaggen", "Flaggenkommando", () => window.LernappFlaggen.weltText()],
    ["/zeitgefuehl", "Zeitgefühl", () => window.LernappZeitgefuehl.weltText()],
    ["/kletterwand", "Kletterwand", () => window.LernappKletterwand.weltText()],
    ["/freihand", "Freihand", () => window.LernappFreihand.weltText()],
    ["/kopfkino", "Kopfkino", () => window.LernappKopfkino.weltText()],
    ["/eisstock", "Eisstock", () => window.LernappEisstock.weltText()],
    ["/fischteich", "Fischteich", () => window.LernappFischteich.weltText()],
  ]) {
    const befunde3 = [];
    for (const name of ["Anna", "Ben"]) {
      const { kontext, seite } = await mitTurnieren(`${adresse}?turnier=${GESCHICK}`);
      await turnierLos(seite, name);
      await seite.waitForTimeout(250);
      befunde3.push({
        fest: await seite.evaluate(() => window.LernappZufall.istFest()),
        welt: await seite.evaluate(lies).catch((f) => `Fehler: ${f.message}`),
      });
      await kontext.close();
    }
    const [a, b] = befunde3;
    pruefe(a.fest && b.fest, `${titel}: Im Turnier würfelt der Zufall frei.`);
    pruefe(!/^Fehler/.test(a.welt) && a.welt === b.welt, `${titel}: Zwei Spieler bekommen im ersten Versuch verschiedene Welten – ${a.welt} gegen ${b.welt}.`);
  }

} finally {
  await browser.close();
  halt();
}

if (fehlerAufSeite.length) {
  [...new Set(fehlerAufSeite)].forEach((text) => befunde.push(`Fehler im Browser: ${text}`));
}

console.log(`${geprueft} Prüfungen im Browser.`);
if (befunde.length) {
  console.error(`\n${befunde.length} Befund${befunde.length === 1 ? "" : "e"}:`);
  befunde.forEach((b) => console.error(`  - ${b}`));
  process.exit(1);
}
console.log("Die Mini-Games tun, was sie sollen.");
