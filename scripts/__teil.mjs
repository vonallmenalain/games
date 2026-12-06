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
const UNSER = /^(cm|mini|tn|gk|ar|kk|ft|bs|tb|br|dr|li|tf|dt|ph|ml|sl|hf|bl|sk|fr|wr|kh|st|zg|hz|gs|jg|ts|fs|hl|fm|nj|fd|sw|wl|sh|ek|ff|hw|ef|gl|zr|am|fe|fk|zf|kw|fh|kn|es|gw|kf|dl|sm|bf|mr|sg|sb|wa|pw|lb|gt|kg|sn|scene|sound|confetti)(-|$)/;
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
    if (rundenLager.has(id)) return;
    const quelle = woher();
    rundenLager.set(id, { id, game, spieler, name, nr, punkte, ms, zeitMs: Date.now(), ...(quelle ? { quelle } : {}) });
    rSichern();
  };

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
        protokolliere(game, spieler, name, 1, punkte, ms);
        return { rekord: true, punkte, versuche: 1, name };
      }
      // Wie cloud.js: Der Eintrag behaelt seinen Namen.
      const rekord = punkte > alt.punkte;
      eintraege.set(id, { ...alt, punkte: rekord ? punkte : alt.punkte, versuche: alt.versuche + 1, spielMs: (alt.spielMs || 0) + ms, updatedAtMs: Date.now() });
      sichern();
      protokolliere(game, spieler, alt.name, alt.versuche + 1, punkte, ms);
      return { rekord, punkte: rekord ? punkte : alt.punkte, versuche: alt.versuche + 1, name: alt.name };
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
      geisterLager.set(id, { game, spieler, name, punkte, level, bahn });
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
    speichereTurnierGeist: async (id, { game, spieler, name, punkte, level, bahn }) => {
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
      tSichern();
    },
    loescheTurnierEintraege: async (id, ids) => {
      (ids || []).forEach((e) => tEintraege.delete(id + "/" + e));
      tSichern();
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
    turnierVorlage(GESCHICK, { name: "Geschickcup", sichtbar: "link", startMs: JETZT - 10 * MINUTE, spiele: ["bridgeBuilder", "dartWheel", "vineSwing", "tunnelFlight", "driftRace", "planetHop", "moonLander", "gravityRun", "hillGlide", "balloonRide", "skiSlalom", "frogHop", "ropeWalk", "craneHarbor", "wireLoop", "twinLanes", "keepyUppy", "juggler", "highDive", "skyDive", "lumberCut", "batEcho", "timeNinja", "freeDive", "flockFlight", "waveRide", "stoneSkip", "iceRun", "cliffFlight", "hammerThrow", "duckCrossing", "mineCart", "twinRotor", "eyeMeasure", "fireRope", "flagCommand", "timeSense", "speedClimb", "freeHand", "mindsEye", "iceStock", "ridgeRun", "chimneySweep", "roofRun", "stampMill", "beeFlight", "marsRover", "mirrorLake", "soapBubble", "pondSkater", "poleSwitch", "liftBoy", "bellTower", "pufferFish", "snowBall"], versuche: 0 }),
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
  {
    const TABLET = "mini_tablettablet";
    const HANDY = "mini_handyhandy01";
    const BAHN = JSON.stringify({ v: 2, dt: 100, p: [0, 5025], a: [0, 40], b: [0, 0], c: [0, 0], s: 7 });
    const kontext = await browser.newContext({ viewport: { width: 420, height: 820 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    seite.on("dialog", (frage) => frage.accept());
    await seite.addInitScript(({ TABLET, HANDY, BAHN }) => {
      if (sessionStorage.getItem("__zweiGeraete")) return;
      sessionStorage.setItem("__zweiGeraete", "1");
      const e = (game, spieler, punkte, versuche) => [`${game}_${spieler}`, { id: `${game}_${spieler}`, game, spieler, name: "Alain", punkte, versuche, erstesMs: 1000 + versuche, updatedAtMs: 1000 }];
      localStorage.setItem("__mini_attrappe", JSON.stringify([
        e("towerStack", TABLET, 36, 45), e("boilerRoom", TABLET, 329, 17), e("tunnelFlight", TABLET, 1571, 2),
        e("towerStack", HANDY, 32, 3), e("boilerRoom", HANDY, 384, 33), e("tunnelFlight", HANDY, 578, 1), e("hillGlide", HANDY, 5025, 4),
        ["towerStack_mini_joshuajoshua", { id: "towerStack_mini_joshuajoshua", game: "towerStack", spieler: "mini_joshuajoshua", name: "Joshua", punkte: 42, versuche: 16, updatedAtMs: 900 }],
      ]));
      localStorage.setItem("__mini_geister_attrappe", JSON.stringify([
        [`hillGlide_${HANDY}`, { game: "hillGlide", spieler: HANDY, name: "Alain", punkte: 5025, level: "t1", bahn: BAHN }],
      ]));
      localStorage.setItem("mini.id", HANDY);
      localStorage.setItem("mini.name", "Alain");
      localStorage.setItem("mini.best", JSON.stringify({ towerStack: 32 }));
    }, { TABLET, HANDY, BAHN });
    await seite.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      if (route.request().url().includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => fn({ email: "alain.sc2@gmail.com", emailVerified: true }),
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* in der Prüfung nicht gebraucht */" });
    });

    // Turmbau am Handy: Die Bestmarke ist die beste Zahl unter dem Namen.
    await seite.goto(`${BASIS}/turmbau`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMini?.bestwertAbgeglichen?.("towerStack"), null, { timeout: 6000 }).catch(() => {});
    await seite.waitForFunction(() => window.LernappGeist?.stand?.()[0]?.stand?.eigen, null, { timeout: 4000 }).catch(() => {});
    const turm = await seite.evaluate(() => ({
      id: localStorage.getItem("mini.id"),
      best: JSON.parse(localStorage.getItem("mini.best") || "{}").towerStack,
      eigen: window.LernappGeist.stand()[0]?.stand?.eigen || null,
    }));
    pruefe(turm.best === 36 && turm.eigen?.punkte === 36, `Am zweiten Gerät ist die Bestmarke nicht die beste Zahl unter dem Namen: ${JSON.stringify(turm)}`);
    pruefe(turm.id === TABLET, `Das zweite Gerät spielt nicht unter der Kennung, unter der der Name am meisten gespielt hat: ${turm.id}`);

    // Eine Runde: Sie kommt zu den Einträgen des Tablets, nicht zu neuen.
    await seite.evaluate(() => { window.__miniErgebnisseAnfragen = 0; });
    pruefe(await spieleTurmbauZuEnde(seite), "Die Runde am zweiten Gerät kam zu keinem Ergebnis.");
    await seite.waitForSelector(".mini-ergebnis .mini-zeile", { timeout: 6000 });
    // Die Liste nach der Runde ist die, die die Seite schon hat, mit der Runde
    // darin (mini-games.js, trageEin) – bis November 2026 wurde sie nach jeder
    // Runde zweimal ganz gelesen. Einmal darf es sein, wenn die Runde länger
    // als eine Minute dauerte.
    const anfragen = await seite.evaluate(() => window.__miniErgebnisseAnfragen || 0);
    pruefe(anfragen <= 1, `Nach einer Runde wurde die Liste ${anfragen} Mal gelesen.`);
    const nachRunde = await seite.evaluate(({ TABLET, HANDY }) => ({
      tablet: window.__miniEintraege.get(`towerStack_${TABLET}`)?.versuche,
      handy: window.__miniEintraege.get(`towerStack_${HANDY}`)?.versuche,
      zeilen: [...document.querySelectorAll(".mini-ergebnis .mini-zeile")].map((z) => z.textContent.replace(/\s+/g, " ").trim()),
      meldung: document.querySelector(".mini-ergebnis .mini-meldung")?.textContent || "",
      best: JSON.parse(localStorage.getItem("mini.best") || "{}").towerStack,
    }), { TABLET, HANDY });
    pruefe(nachRunde.tablet === 46 && nachRunde.handy === 3, `Die Runde am zweiten Gerät ging nicht zu den Einträgen des Namens: ${JSON.stringify(nachRunde)}`);
    pruefe(nachRunde.zeilen.filter((z) => z.includes("Alain")).length === 1, `Alain steht mehrmals in der Liste: ${nachRunde.zeilen.join(" | ")}`);
    pruefe(nachRunde.best >= 36 && !/Neue Bestzahl/.test(nachRunde.meldung), `Nach einer schwächeren Runde: Bestwert ${nachRunde.best}, «${nachRunde.meldung}»`);

    // Hügelflieger: Die Bestmarke stammt vom anderen Gerät – mit ihrem Lauf.
    await seite.goto(`${BASIS}/huegel`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappGeist?.stand?.()[0]?.stand?.eigen, null, { timeout: 6000 }).catch(() => {});
    const huegel = await seite.evaluate(() => window.LernappGeist.stand()[0]?.stand?.eigen || null);
    pruefe(huegel?.punkte === 5025 && huegel.lauf, `Die Bestmarke vom anderen Gerät kommt ohne ihren Lauf: ${JSON.stringify(huegel)}`);

    // Der Adminbereich führt zusammen: je Spiel ein Eintrag, die beste Zahl,
    // alle Runden – und der Lauf zieht mit.
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    // Zugeklappt, bis ein Tipp auf den Kopf die Spieler aufklappt.
    await bereichAuf(seite, "spieler");
    pruefe(await seite.locator(".adm-kopf .ar-marke svg path").count() === 5, "Im Adminbereich fehlt oben das Logo.");
    const zeile = seite.locator(".adm-tabelle tr", { has: seite.locator("td.adm-name", { hasText: "auf 2 Geräten" }) });
    await zeile.waitFor({ timeout: 8000 }).catch(() => {});
    pruefe(await zeile.count() === 1, "Im Adminbereich steht nicht, dass Alain auf zwei Geräten spielt.");
    if (await zeile.count()) {
      await zeile.locator("button", { hasText: "Zusammenführen" }).click();
      await seite.waitForFunction((h) => ![...window.__miniEintraege.values()].some((e) => e.spieler === h), HANDY, { timeout: 6000 }).catch(() => {});
    }
    const zusammen = await seite.evaluate(({ TABLET, HANDY }) => ({
      alain: Object.fromEntries([...window.__miniEintraege.values()].filter((e) => e.name === "Alain").map((e) => [e.game, `${e.spieler === TABLET ? "T" : e.spieler === HANDY ? "H" : e.spieler}:${e.punkte}/${e.versuche}`])),
      geister: [...window.__miniGeister.keys()],
    }), { TABLET, HANDY });
    pruefe(JSON.stringify(zusammen.alain) === JSON.stringify({ towerStack: "T:36/49", boilerRoom: "T:384/50", tunnelFlight: "T:1571/3", hillGlide: "T:5025/4" }),
      `Nach dem Zusammenführen steht Alain so da: ${JSON.stringify(zusammen.alain)}`);
    pruefe(zusammen.geister.includes(`hillGlide_${TABLET}`) && !zusammen.geister.some((k) => k.endsWith(HANDY)),
      `Der Lauf ist nicht mit umgezogen: ${zusammen.geister.join(", ")}`);
    pruefe(await seite.locator("td.adm-name", { hasText: "auf 2 Geräten" }).count() === 0, "Nach dem Zusammenführen steht Alain noch auf zwei Geräten.");
    // Das Handy findet danach seinen Weg: Es zieht zur Kennung des Tablets.
    const umzug = await seite.evaluate((h) => window.__miniUmzuege.get(h) || null, HANDY);
    pruefe(umzug?.nach === TABLET && umzug.name === "Alain", `Zusammenführen hat nicht vermerkt, wohin das Handy zieht: ${JSON.stringify(umzug)}`);

    // Zwei Namen, ein Spieler: «Efu» ist Joshua. Beide ankreuzen, wählen,
    // welcher bleibt – danach steht nur noch Joshua da, mit allem von beiden.
    const EFU = "mini_efuefuefuefu";
    await seite.evaluate((efu) => {
      const e = (game, punkte, versuche, ms) => [`${game}_${efu}`, { id: `${game}_${efu}`, game, spieler: efu, name: "Efu", punkte, versuche, spielMs: ms, erstesMs: 800, updatedAtMs: 950 }];
      [e("towerStack", 50, 2, 60000), e("fishPond", 7, 1, 30000)].forEach(([k, v]) => window.__miniEintraege.set(k, v));
      localStorage.setItem("__mini_attrappe", JSON.stringify([...window.__miniEintraege]));
    }, EFU);
    await seite.locator(".adm-kopf button", { hasText: "Neu laden" }).click();
    const personZeile = (name) => seite.locator("#adm-spieler .adm-tabelle tr", { has: seite.locator(".adm-person", { hasText: new RegExp(`^${name}$`) }) });
    await personZeile("Efu").waitFor({ timeout: 6000 }).catch(() => {});
    await personZeile("Efu").locator(".adm-merk-haken").check();
    const leiste = seite.locator("#adm-spieler .adm-merk-leiste");
    pruefe(/Efu/.test(await leiste.innerText().catch(() => "")) && await leiste.locator("button", { hasText: "Zusammenführen" }).isDisabled(),
      "Mit einem gewählten Namen steht die Leiste nicht da, oder es liesse sich schon zusammenführen.");
    await personZeile("Joshua").locator(".adm-merk-haken").check();
    await leiste.locator("button", { hasText: "Zusammenführen" }).click();
    await seite.waitForSelector(".adm-zusammen", { timeout: 4000 }).catch(() => {});
    const fenster = await seite.evaluate(() => ({
      namen: [...document.querySelectorAll(".adm-zusammen-wahl strong")].map((n) => n.textContent),
      gewaehlt: document.querySelector(".adm-zusammen-wahl input:checked")?.closest("label")?.querySelector("strong")?.textContent || "",
      satz: document.querySelector(".adm-zusammen .adm-hinweis")?.textContent || "",
    }));
    pruefe(fenster.namen.length === 2 && fenster.gewaehlt === "Joshua" && /«Efu» verschwindet/.test(fenster.satz),
      `Das Fenster zum Zusammenführen zeigt: ${JSON.stringify(fenster)}`);
    await seite.locator(".adm-zusammen-wahl", { hasText: "Efu" }).click();
    pruefe(/«Joshua» verschwindet/.test(await seite.locator(".adm-zusammen .adm-hinweis").first().innerText()), "Die Wahl, welcher Name bleibt, ändert den Satz darunter nicht.");
    await seite.locator(".adm-zusammen-wahl", { hasText: "Joshua" }).click();
    await seite.locator(".adm-zusammen button", { hasText: /^Zusammenführen$/ }).click();
    await seite.waitForFunction((efu) => ![...window.__miniEintraege.values()].some((e) => e.spieler === efu), EFU, { timeout: 6000 }).catch(() => {});
    await seite.waitForFunction(() => !document.querySelector(".adm-zusammen"), null, { timeout: 4000 }).catch(() => {});
    const namenZusammen = await seite.evaluate((efu) => ({
      joshua: Object.fromEntries([...window.__miniEintraege.values()].filter((e) => e.name === "Joshua").map((e) => [e.game, `${e.spieler === efu ? "E" : e.spieler}:${e.punkte}/${e.versuche}/${e.spielMs || 0}`])),
      efu: [...window.__miniEintraege.values()].filter((e) => e.name === "Efu" || e.spieler === efu).length,
      umzug: window.__miniUmzuege.get(efu) || null,
      liste: [...document.querySelectorAll("#adm-spieler .adm-person")].map((b) => b.textContent),
      gewaehlt: document.querySelectorAll("#adm-spieler .adm-merk-haken:checked").length,
    }), EFU);
    pruefe(JSON.stringify(namenZusammen.joshua) === JSON.stringify({ towerStack: "mini_joshuajoshua:50/18/60000", fishPond: "mini_joshuajoshua:7/1/30000" }) && namenZusammen.efu === 0,
      `Nach dem Zusammenführen von Efu und Joshua steht: ${JSON.stringify(namenZusammen)}`);
    pruefe(namenZusammen.umzug?.nach === "mini_joshuajoshua" && namenZusammen.umzug.name === "Joshua", `Efus Gerät weiss nicht, wohin es zieht: ${JSON.stringify(namenZusammen.umzug)}`);
    pruefe(!namenZusammen.liste.includes("Efu") && namenZusammen.liste.includes("Joshua") && namenZusammen.gewaehlt === 0,
      `In der Liste der Spieler steht nach dem Zusammenführen: ${namenZusammen.liste.join(", ")} (gewählt: ${namenZusammen.gewaehlt})`);
    pruefe(fehlerHier.length === 0, `Fehler beim Zusammenführen: ${fehlerHier.join(" | ")}`);
    await kontext.close();
  }

  {
    const jetzt = Date.now();
    const w = wocheIn(jetzt);
    const v = wocheIn(jetzt - 7 * TAG);
    const abBonus = Math.min(w.endeMs - 60 * 1000, Math.max(w.bonusMs, jetzt + 2 * STUNDE));
    const woche = { ...turnierVorlage(w.id), name: `Wochencup KW ${w.kw}`, spiele: ["towerStack", "skiSlalom", "juggler", "iceStock", "speedClimb", "craneHarbor"],
      startMs: w.startMs, endeMs: w.endeMs, versuche: 0, wertung: "punkte", sichtbar: "link", woche: true, bonus: { spiel: "craneHarbor", abMs: abBonus } };
    const vorwoche = { ...turnierVorlage(v.id), name: `Wochencup KW ${v.kw}`, spiele: ["fishPond", "leafFlow"], startMs: v.startMs, endeMs: v.endeMs, versuche: 0, wertung: "punkte", sichtbar: "link", woche: true };
    const advent = turnierVorlage("adventscup-a2b3c4d5", { name: "Adventscup", startMs: jetzt - TAG, endeMs: jetzt + 3 * TAG });
    const wer = { Mia: "mini_miamiamiamia", Leo: "mini_leoleoleoleo", Sam: "mini_samsamsamsam" };
    const e = (turnier, game, name, punkte) => ({ turnier, game, spieler: wer[name], name, punkte, versuche: 2, offen: false, erstesMs: 1, updatedAtMs: 1 });
    // Wochenpunkte: Mia 100 + 91 + 72 + 100 = 363, Leo 92 + 100 + 100 = 292,
    // Sam 97 + 100 = 197.
    const WOCHE = {
      turniere: [woche, vorwoche, advent],
      eintraege: [
        e(w.id, "towerStack", "Mia", 87), e(w.id, "towerStack", "Sam", 84), e(w.id, "towerStack", "Leo", 80),
        e(w.id, "skiSlalom", "Sam", 452), e(w.id, "skiSlalom", "Mia", 410),
        e(w.id, "juggler", "Leo", 61), e(w.id, "juggler", "Mia", 44),
        e(w.id, "iceStock", "Leo", 90), e(w.id, "speedClimb", "Mia", 120),
        e(v.id, "fishPond", "Leo", 30), e(v.id, "fishPond", "Mia", 25), e(v.id, "leafFlow", "Leo", 50),
      ],
    };
    const { kontext, seite } = await neueSeite({ width: 420, height: 820 }, { handy: true });
    await seite.addInitScript((daten) => {
      window.__miniTurniereAnfang = daten;
      if (sessionStorage.getItem("__wochencup")) return;
      sessionStorage.setItem("__wochencup", "1");
      localStorage.setItem("mini.name", "Sam");
      localStorage.setItem("mini.id", "mini_samsamsamsam");
    }, WOCHE);
    await seite.goto(`${BASIS}/`, { waitUntil: "load" });
    await seite.waitForSelector(".wc-titel", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => document.querySelector(".wc-wertung .tn-podest") && document.querySelector(".wc-sieger:not([hidden])"), null, { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(400);
    const start = await seite.evaluate(() => ({
      titel: document.querySelector(".wc-titel")?.textContent || "",
      woche: document.querySelector(".wc-woche")?.textContent || "",
      noch: document.querySelector(".wc-noch")?.textContent || "",
      fortschritt: document.querySelector(".wc-fortschritt")?.textContent || "",
      podest: [...document.querySelectorAll(".wc-wertung .tn-podest-name")].map((x) => x.textContent),
      kacheln: [...document.querySelectorAll(".ar-kachel")].map((k) => k.dataset.spiel),
      marken: [...document.querySelectorAll(".ar-kachel")].map((k) => k.querySelector(".ar-kachel-marke:not([hidden])")?.textContent || ""),
      oben: document.querySelector(".ar-kachel.ist-aktiv")?.dataset.spiel || "",
      play: document.querySelector(".ar-play")?.getAttribute("href") || "",
      pokal: Boolean(document.querySelector(".ar-kopf .ar-pokal")),
      alle: document.querySelector(".wc-alle")?.getAttribute("href") || "",
      alleText: document.querySelector(".wc-alle")?.textContent || "",
      turniere: [...document.querySelectorAll(".wc-unten .tn-hinweis strong")].map((x) => x.textContent),
      sieger: document.querySelector(".wc-sieger:not([hidden])")?.textContent || "",
      regal: Boolean(document.querySelector(".ar-regal-knopf")),
      blatt: document.documentElement.scrollHeight,
      breite: document.documentElement.scrollWidth,
    }));
    const wo = "Wochencup";
    pruefe(start.titel.includes("Wochencup") && start.woche.startsWith(`KW ${w.kw} · `) && /^(Finaltag · )?noch /.test(start.noch),
      `${wo}: Oben steht nicht «Wochencup» mit der Woche und wie lange noch: ${JSON.stringify(start)}`);
    pruefe(start.fortschritt.startsWith("2 von 5 gespielt"), `${wo}: Der Fortschritt stimmt nicht (2 von 5, das Bonusspiel ist noch zu): ${start.fortschritt}`);
    pruefe(JSON.stringify(start.podest) === JSON.stringify(["Mia", "Leo", "Sam"]), `${wo}: Die Wochenpunkte ordnen nicht Mia, Leo, Sam: ${start.podest.join(", ")}`);
    pruefe(JSON.stringify(start.kacheln) === JSON.stringify(woche.spiele), `${wo}: Unten stehen nicht die Spiele der Woche: ${start.kacheln.join(", ")}`);
    pruefe(start.marken[0] === "2." && start.marken[1] === "1." && start.marken[2] === "offen" && start.marken[3] === "offen"
      && /^(Mo|Di|Mi|Do|Fr|Sa|So) \d\d:\d\d$/.test(start.marken[5]),
      `${wo}: Die Marken auf den Kacheln stimmen nicht (Platz, offen, ab wann): ${start.marken.join(" | ")}`);
    pruefe(start.oben === "juggler" && start.play === `/jongleur?turnier=${w.id}`,
      `${wo}: Oben steht nicht das erste Spiel, das Sam noch nicht gespielt hat, mit dem Weg ins Turnier: ${start.oben} ${start.play}`);
    pruefe(start.pokal && !start.regal && start.alle === "/?alle=regal" && start.alleText === `Alle ${SPIELE.length} Spiele`,
      `${wo}: Pokal oben, «Alle ${SPIELE.length} Spiele» unten – und kein Regal-Knopf: ${JSON.stringify({ pokal: start.pokal, regal: start.regal, alle: start.alle, alleText: start.alleText })}`);
    pruefe(start.turniere.includes("Adventscup") && !start.turniere.some((n) => /Wochencup/.test(n)),
      `${wo}: Unten stehen nicht die Turniere (und keine Woche): ${start.turniere.join(", ")}`);
    pruefe(/Leo/.test(start.sieger) && /gewann/.test(start.sieger) && start.sieger.includes(`KW ${v.kw}`),
      `${wo}: Der Sieger der Vorwoche fehlt: ${start.sieger}`);
    pruefe(start.blatt <= 821 && start.breite <= 421, `${wo}: Die Startseite passt nicht auf einen Bildschirm: ${start.blatt} × ${start.breite}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `${wo}: Klassen ohne Regel – ${ohneRegel.join(", ")}`);
    // Das Bonusspiel: bis zu seinem Beginn ein Schloss statt Play.
    await seite.locator('.ar-kachel[data-spiel="craneHarbor"]').click();
    await seite.waitForTimeout(600);
    const bonus = await seite.evaluate(() => ({ zu: Boolean(document.querySelector(".ar-aktionen .ar-zu")), grund: document.querySelector(".ar-grund:not([hidden])")?.textContent || "" }));
    pruefe(bonus.zu && /^Bonus ab (Mo|Di|Mi|Do|Fr|Sa|So) \d\d:\d\d$/.test(bonus.grund.trim()), `${wo}: Das Bonusspiel ist vor seinem Beginn nicht zu: ${JSON.stringify(bonus)}`);
    // Die Wertung im Fenster: Wochenpunkte.
    await seite.click(".wc-wertung .tn-wertung");
    await seite.waitForSelector(".ar-fenster.ist-gesamt", { timeout: 4000 }).catch(() => {});
    const fenster = await seite.evaluate(() => ({
      erster: document.querySelector(".ar-fenster .tn-sieger .ist-platz-1 .tn-person-name")?.textContent || "",
      wert: document.querySelector(".ar-fenster .tn-sieger .ist-platz-1 .tn-person-wert")?.textContent || "",
    }));
    pruefe(fenster.erster === "Mia" && /363/.test(fenster.wert) && /Punkte/.test(fenster.wert), `${wo}: Die Wertung im Fenster stimmt nicht: ${JSON.stringify(fenster)}`);
    await seite.keyboard.press("Escape");
    await seite.waitForTimeout(300);

    // Der Sieger der Vorwoche ist ein Knopf: Er öffnet ihren Endstand – mit
    // denselben Reitern und darüber der Leiste der Wochen (diese, die davor).
    // Leo: Fischteich 30 (100) + Blätterfluss 50 (100) = 200, Mia 25 (83).
    // Welche Wochen es gab, merkt sich das Gerät (arcade.wochen).
    const imFenster = () => seite.evaluate(() => ({
      titel: document.querySelector(".ar-fenster.ist-gesamt .ar-fenster-titel")?.textContent || "",
      ueber: document.querySelector(".ar-fenster.ist-gesamt .ar-fenster-ueber")?.textContent || "",
      wochen: [...document.querySelectorAll(".ar-fenster .tn-woche-knopf")].map((k) => `${k.dataset.woche}${k.classList.contains("ist-an") ? "*" : ""}`),
      erster: document.querySelector(".ar-fenster .tn-sieger .ist-platz-1 .tn-person-name")?.textContent || "",
      wert: document.querySelector(".ar-fenster .tn-sieger .ist-platz-1 .tn-person-wert")?.textContent || "",
      reiter: [...document.querySelectorAll(".ar-fenster .tn-reiter-knopf")].map((k) => k.textContent),
      gemerkt: JSON.parse(localStorage.getItem("arcade.wochen") || "null"),
    }));
    await seite.click(".wc-sieger");
    await seite.waitForFunction(() => document.querySelector(".ar-fenster.ist-gesamt .tn-sieger") && document.querySelectorAll(".ar-fenster .tn-woche-knopf").length >= 2, null, { timeout: 6000 }).catch(() => {});
    const endstand = await imFenster();
    pruefe(endstand.titel === "Endstand" && endstand.ueber === `Wochencup KW ${v.kw}` && endstand.erster === "Leo" && /200/.test(endstand.wert)
      && JSON.stringify(endstand.reiter) === JSON.stringify(["Gesamtwertung", "Spiele"]),
      `${wo}: Ein Tipp auf den Sieger zeigt nicht den Endstand der Vorwoche: ${JSON.stringify(endstand)}`);
    pruefe(JSON.stringify(endstand.wochen) === JSON.stringify([w.id, `${v.id}*`]) && JSON.stringify(endstand.gemerkt) === JSON.stringify({ ids: [v.id], bis: v.id }),
      `${wo}: Über dem Endstand steht nicht die Leiste der Wochen (diese, die davor – gewählt): ${JSON.stringify(endstand)}`);
    const fensterOhneRegel = await klassenOhneRegel(seite);
    pruefe(fensterOhneRegel.length === 0, `${wo}: Klassen ohne Regel im Endstand – ${fensterOhneRegel.join(", ")}`);
    await seite.click('.ar-fenster .tn-reiter-knopf[data-reiter="spiele"]');
    await seite.waitForTimeout(300);
    const spieleVorwoche = await seite.evaluate(() => document.querySelectorAll(".ar-fenster .tn-spiel").length);
    pruefe(spieleVorwoche === 2, `${wo}: Unter «Spiele» stehen nicht die zwei Spiele der Vorwoche: ${spieleVorwoche}`);
    // Zur laufenden Woche und zurück.
    await seite.click(`.ar-fenster .tn-woche-knopf[data-woche="${w.id}"]`);
    await seite.waitForFunction(() => document.querySelector(".ar-fenster .tn-sieger .ist-platz-1 .tn-person-name")?.textContent === "Mia", null, { timeout: 4000 }).catch(() => {});
    const diese = await imFenster();
    pruefe(diese.titel === "Gesamtwertung" && diese.ueber === `Wochencup KW ${w.kw}` && diese.erster === "Mia" && /363/.test(diese.wert)
      && JSON.stringify(diese.wochen) === JSON.stringify([`${w.id}*`, v.id]),
      `${wo}: In der Leiste führt die laufende Woche nicht zu ihrer Wertung: ${JSON.stringify(diese)}`);
    await seite.click(`.ar-fenster .tn-woche-knopf[data-woche="${v.id}"]`);
    await seite.waitForFunction(() => document.querySelector(".ar-fenster .tn-sieger .ist-platz-1 .tn-person-name")?.textContent === "Leo", null, { timeout: 4000 }).catch(() => {});
    const zurueck = await imFenster();
    pruefe(zurueck.titel === "Endstand" && zurueck.erster === "Leo", `${wo}: Zurück in der Vorwoche steht nicht ihr Endstand: ${JSON.stringify(zurueck)}`);
    await seite.keyboard.press("Escape");
    await seite.waitForTimeout(300);
    // Quer auf dem Handy steht der Sieger auch da – und die Wertung darunter
    // ganz, auch nur 375 und 360 hoch (und unten noch die Turniere).
    for (const [breit, hoch] of [[844, 390], [812, 375], [740, 360]]) {
      await seite.setViewportSize({ width: breit, height: hoch });
      await seite.waitForTimeout(400);
      const quer = await seite.evaluate(() => {
        const r = (q) => document.querySelector(q)?.getBoundingClientRect();
        const sieger = r(".wc-sieger");
        const block = r(".wc-block");
        const knopf = r(".wc-wertung .tn-wertung");
        return {
          sieger: Boolean(sieger && sieger.height > 0 && getComputedStyle(document.querySelector(".wc-sieger")).display !== "none"),
          siegerImBlock: Boolean(sieger && block && sieger.top >= block.top && sieger.bottom <= block.bottom + 1),
          wertungGanz: Boolean(knopf && block && knopf.bottom <= block.bottom + 1),
          titelFrei: (() => { const t = r(".wc-titel"); const u = r(".wc-uhr"); return Boolean(t && u && t.right <= u.left + 1); })(),
          blatt: document.documentElement.scrollHeight,
        };
      });
      pruefe(quer.sieger && quer.siegerImBlock && quer.wertungGanz && quer.titelFrei && quer.blatt <= hoch + 1,
        `${wo}: Quer (${breit}×${hoch}) fehlt der Sieger der Vorwoche, oder etwas wird abgeschnitten: ${JSON.stringify(quer)}`);
    }
    await seite.setViewportSize({ width: 420, height: 820 });
    await seite.waitForTimeout(300);

    // «Alle … Spiele»: das Regal gleich über dem Wochencup. Zu – und man ist
    // wieder auf der Startseite, nicht auf /?alle. Ein Spiel der Woche kommt
    // auf die Bühne, jedes andere startet.
    const regalOffen = () => seite.evaluate(() => Boolean(document.querySelector("dialog.ar-regal")?.open));
    const wcStand = () => seite.evaluate(() => ({
      pfad: location.pathname + location.search,
      titel: Boolean(document.querySelector(".wc-titel")),
      oben: document.querySelector(".ar-kachel.ist-aktiv")?.dataset.spiel || "",
      play: document.querySelector(".ar-play")?.getAttribute("href") || "",
    }));
    const vorRegal = await wcStand();
    await seite.click(".wc-alle");
    await seite.waitForSelector("dialog.ar-regal[open]", { timeout: 6000 }).catch(() => {});
    await seite.waitForFunction(() => document.querySelector(".ar-regal-chip[data-filter='vorne'] .ar-regal-chip-zahl:not([hidden])"), null, { timeout: 6000 }).catch(() => {});
    const imRegal = await seite.evaluate(() => ({
      kacheln: document.querySelectorAll(".ar-regal-kachel").length,
      pfad: location.pathname + location.search,
      vorne: document.querySelector(".ar-regal-chip[data-filter='vorne'] .ar-regal-chip-zahl")?.textContent || "",
    }));
    pruefe(await regalOffen() && imRegal.kacheln === SPIELE.length && imRegal.pfad === "/" && imRegal.vorne !== "",
      `${wo}: «Alle ${SPIELE.length} Spiele» öffnet das Regal nicht gleich auf der Startseite (mit den Listen): ${JSON.stringify(imRegal)}`);
    await seite.keyboard.press("Escape");
    await seite.waitForFunction(() => !document.querySelector("dialog.ar-regal")?.open, null, { timeout: 3000 }).catch(() => {});
    const nachZu = await wcStand();
    pruefe(!(await regalOffen()) && nachZu.pfad === "/" && nachZu.titel && nachZu.oben === vorRegal.oben,
      `${wo}: Nach dem Schliessen des Regals ist nicht wieder der Wochencup da: ${JSON.stringify(nachZu)}`);
    await seite.click(".wc-alle");
    await seite.waitForSelector("dialog.ar-regal[open]", { timeout: 6000 }).catch(() => {});
    await seite.click('.ar-regal-kachel[data-spiel="skiSlalom"] .ar-regal-bild');
    await seite.waitForTimeout(800);
    const nachWahl = await wcStand();
    const slalom = SPIELE.find((s) => s.spiel === "skiSlalom")?.seite;
    pruefe(!(await regalOffen()) && nachWahl.pfad === "/" && nachWahl.oben === "skiSlalom" && nachWahl.play === `/${slalom}?turnier=${w.id}`,
      `${wo}: Ein Spiel der Woche aus dem Regal kommt nicht auf die Bühne des Wochencups: ${JSON.stringify(nachWahl)}`);
    await seite.click(".wc-alle");
    await seite.waitForSelector("dialog.ar-regal[open]", { timeout: 6000 }).catch(() => {});
    const teich = SPIELE.find((s) => s.spiel === "fishPond")?.seite;
    await Promise.all([
      seite.waitForURL((url) => url.pathname === `/${teich}`, { timeout: 8000 }).catch(() => {}),
      seite.click('.ar-regal-kachel[data-spiel="fishPond"] .ar-regal-bild'),
    ]);
    pruefe(new URL(seite.url()).pathname === `/${teich}` && !new URL(seite.url()).search,
      `${wo}: Ein anderes Spiel aus dem Regal startet nicht gleich: ${seite.url()}`);
    await seite.goto(`${BASIS}/`, { waitUntil: "load" });
    await seite.waitForSelector(".wc-titel", { timeout: 8000 }).catch(() => {});
    pruefe(await seite.locator(".wc-titel").count() === 1, `${wo}: Aus einem Spiel aus dem Regal zurück, steht nicht der Wochencup da.`);

    // Eine Runde im Wochencup: danach der Platz in der Woche – und der Weg
    // zurück führt auf die Startseite.
    await seite.goto(`${BASIS}/turmbau?turnier=${w.id}`, { waitUntil: "load" });
    await seite.waitForSelector(".cm-bar", { timeout: 8000 });
    pruefe(await seite.locator(".cm-bar-left a").first().getAttribute("href") === "/", `${wo}: Im Spiel führt der Weg zurück nicht zur Startseite: ${await seite.locator(".cm-bar-left a").first().getAttribute("href")}`);
    await seite.waitForTimeout(600);
    pruefe(await spieleZuEnde(seite), `${wo}: Die Runde im Turmbau kam nicht zu Ende.`);
    await seite.waitForSelector(".tn-woche-platz:not([hidden])", { timeout: 6000 }).catch(() => {});
    const platz = await seite.evaluate(() => document.querySelector(".tn-woche-platz:not([hidden])")?.textContent || "");
    pruefe(/^Wochencup\s*Platz \d+/.test(platz.trim()), `${wo}: Nach der Runde steht nicht der Platz in der Woche: «${platz}»`);
    // Auf der Tafel, gleich über «Deine …»: welches Spiel das war – nicht nur
    // oben in der Leiste.
    const tafelKopf = await seite.evaluate(() => [...document.querySelectorAll(".cm-panel > p")].slice(0, 2).map((p) => [p.className, p.textContent]));
    pruefe(JSON.stringify(tafelKopf) === JSON.stringify([["cm-result-spiel", "Turmbau"], ["cm-result-label", "Deine Blöcke"]]),
      `${wo}: Auf der Tafel steht nicht über «Deine Blöcke», welches Spiel das war: ${JSON.stringify(tafelKopf)}`);

    // /woche: dieselbe Seite, ohne Hall of Fame, Turniere und alle Spiele.
    // Hier ohne Netlify: 404.html leitet weiter (mit Netlify die Edge
    // Function) – die 404 davor ist gewollt.
    const vorherWoche404 = fehlerAufSeite.length;
    await seite.goto(`${BASIS}/woche`, { waitUntil: "load" });
    await seite.waitForSelector(".wc-titel", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(500);
    const nurWoche = await seite.evaluate(() => ({
      pfad: location.pathname + location.search,
      titel: document.querySelector(".wc-titel")?.textContent || "",
      pokal: Boolean(document.querySelector(".ar-pokal")),
      unten: Boolean(document.querySelector(".wc-unten")),
      alle: Boolean(document.querySelector(".wc-alle, .ar-regal-knopf")),
      kacheln: document.querySelectorAll(".ar-kachel").length,
    }));
    pruefe(nurWoche.pfad === `/turnier?t=${w.id}` && nurWoche.titel.includes("Wochencup") && !nurWoche.pokal && !nurWoche.unten && !nurWoche.alle && nurWoche.kacheln === woche.spiele.length,
      `${wo}: /woche ist nicht der Wochencup ohne Hall of Fame, Turniere und alle Spiele: ${JSON.stringify(nurWoche)}`);
    const woche404 = fehlerAufSeite.splice(vorherWoche404);
    fehlerAufSeite.push(...woche404.filter((text) => !/status of 404/.test(text)));

    // /?alle: die Startseite von früher – und vorne in der Zeile der Weg
    // zurück zum Wochencup. Mit ?alle=regal steht das Regal gleich offen.
    await seite.goto(`${BASIS}/?alle`, { waitUntil: "load" });
    await seite.waitForSelector(".ar-regal-knopf", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => document.querySelector(".tn-hinweis"), null, { timeout: 6000 }).catch(() => {});
    const alle = await seite.evaluate(() => ({
      kacheln: document.querySelectorAll(".ar-kachel").length,
      woche: [...document.querySelectorAll(".tn-hinweis")].filter((k) => /Wochencup/.test(k.textContent)).map((k) => k.getAttribute("href")),
      titel: Boolean(document.querySelector(".wc-titel")),
    }));
    pruefe(alle.kacheln === SPIELE.length && !alle.titel && JSON.stringify(alle.woche) === JSON.stringify(["/"]),
      `${wo}: /?alle zeigt nicht alle Spiele mit dem Wochencup vorne: ${JSON.stringify(alle)}`);
    await seite.goto(`${BASIS}/?alle=regal`, { waitUntil: "load" });
    await seite.waitForSelector("dialog.ar-regal[open]", { timeout: 8000 }).catch(() => {});
    pruefe(await seite.locator("dialog.ar-regal[open]").count() === 1, `${wo}: /?alle=regal öffnet das Regal nicht.`);
    await kontext.close();

    // Der Adminbereich: die laufende Woche und der Plan. Fehlende Wochen
    // legt er selbst an, mit fünf Spielen, gewertet mit Wochenpunkten.
    const adminKontext = await browser.newContext({ viewport: { width: 1100, height: 900 }, serviceWorkers: "block" });
    const admin = await adminKontext.newPage();
    admin.on("pageerror", (fehler) => fehlerAufSeite.push(String(fehler.message || fehler)));
    await admin.addInitScript((daten) => { window.__miniTurniereAnfang = daten; }, WOCHE);
    await admin.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await admin.route("https://www.gstatic.com/firebasejs/**", (route) => {
      if (route.request().url().includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => { fn({ email: "alain.sc2@gmail.com", emailVerified: true }); },
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* in der Prüfung nicht gebraucht */" });
    });
    await admin.goto(`${BASIS}/admin`, { waitUntil: "load" });
    await admin.waitForSelector("#adm-wochencup .adm-klapp-knopf", { timeout: 8000 });
    await admin.click("#adm-wochencup .adm-klapp-knopf");
    await admin.waitForSelector(".adm-woche", { timeout: 8000 }).catch(() => {});
    await admin.waitForTimeout(800);
    const plan = await admin.evaluate((ids) => ({
      karten: [...document.querySelectorAll(".adm-woche-name")].map((x) => x.textContent),
      angelegt: ids.map((id) => {
        const t = window.__miniTurniere.get(id);
        return t ? { spiele: t.spiele.length, wertung: t.wertung, sichtbar: t.sichtbar, woche: t.woche, versuche: t.versuche } : null;
      }),
      laeuft: document.querySelector(".adm-woche.ist-laeuft .adm-woche-name")?.textContent || "",
      vorgabe: document.querySelector(".adm-woche-anzahl")?.value,
      inTurnieren: [...document.querySelectorAll(".adm-turnier-name")].map((x) => x.textContent).filter((n) => /Wochencup/.test(n)),
    }), [1, 2, 3].map((k) => wocheIn(jetzt + k * 7 * TAG).id));
    pruefe(plan.karten.length >= 10 && plan.laeuft.startsWith(`KW ${w.kw} · `) && plan.vorgabe === "5",
      `${wo} im Adminbereich: Der Plan steht nicht da (laufende Woche, acht weitere, frühere): ${JSON.stringify(plan)}`);
    pruefe(plan.angelegt.every((t) => t && t.spiele === 5 && t.wertung === "punkte" && t.sichtbar === "link" && t.woche === true && t.versuche === 0),
      `${wo} im Adminbereich: Die nächsten drei Wochen sind nicht mit fünf Spielen angelegt: ${JSON.stringify(plan.angelegt)}`);
    pruefe(plan.inTurnieren.length === 0, `${wo} im Adminbereich: Die Wochen stehen auch unter «Turniere»: ${plan.inTurnieren.join(", ")}`);
    // Das Bonusspiel der nächsten Woche: von selbst Freitag 18 Uhr.
    const naechste = wocheIn(jetzt + 7 * TAG);
    const karte = admin.locator(".adm-woche", { has: admin.locator(".adm-woche-name", { hasText: `KW ${naechste.kw} · ` }) });
    await karte.locator("button", { hasText: "Bonusspiel" }).click();
    const wahl = karte.locator(".adm-woche-editor select").first();
    const optionen = await wahl.locator("option").evaluateAll((alle) => alle.map((o) => o.value).filter(Boolean));
    await wahl.selectOption(optionen[0]);
    await karte.locator(".adm-woche-editor button", { hasText: "Speichern" }).click();
    await admin.waitForTimeout(500);
    const mitBonus = await admin.evaluate((id) => window.__miniTurniere.get(id)?.bonus || null, naechste.id);
    pruefe(mitBonus && mitBonus.spiel === optionen[0] && mitBonus.abMs === naechste.bonusMs,
      `${wo} im Adminbereich: Das Bonusspiel beginnt nicht am Freitag um 18 Uhr: ${JSON.stringify(mitBonus)} (erwartet ${naechste.bonusMs})`);
    const ohneRegelAdmin = await klassenOhneRegel(admin);
    pruefe(ohneRegelAdmin.length === 0, `${wo} im Adminbereich: Klassen ohne Regel – ${ohneRegelAdmin.join(", ")}`);
    await adminKontext.close();
  }

  {
    const kontext = await browser.newContext({ viewport: { width: 900, height: 900 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    seite.on("console", (n) => { if (n.type() === "error") fehlerHier.push(n.text()); });
    // Das SDK wird nachgebaut: Ein echtes Firebase liefe beim Prüfen gegen das
    // Netz und meldete jeden Aussetzer als Befund.
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      const url = route.request().url();
      if (url.includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => { window.__adminZustand = fn; fn(null); },
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
        window.firebase = window.firebase || {};
        window.firebase.initializeApp = () => ({});
        window.firebase.apps = [];
        window.firebase.firestore = () => ({ collection: () => ({ limit: () => ({ get: async () => ({ forEach: () => {} }) }) }) });
      ` });
    });
    await seite.route("**/cloud.js*", (route) => route.continue());
    // Ein Merkzeichen von einer alten Anmeldung: Meldet Firebase niemanden,
    // muss es weg – sonst stünde auf der Startseite ein Knopf für jemanden,
    // der gar nicht mehr angemeldet ist.
    await seite.addInitScript(() => { if (!sessionStorage.getItem("__schon")) { sessionStorage.setItem("__schon", "1"); localStorage.setItem("mini.admin", "ja"); } });
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-anmeldung", { timeout: 8000 });
    pruefe(await seite.evaluate(() => localStorage.getItem("mini.admin")) === null,
      "Ohne Anmeldung bleibt das Merkzeichen für den Admin-Knopf stehen.");

    const text = await seite.locator(".adm-anmeldung").innerText();
    for (const weg of ["Google", "Link per E-Mail", "Anmelden"]) {
      pruefe(text.includes(weg), `Im Adminbereich fehlt der Weg "${weg}" (steht: ${text.replace(/\n/g, " | ")}).`);
    }
    pruefe(await seite.locator(".adm-anmeldung input[type=\"password\"]").count() === 1, "Im Adminbereich fehlt das Passwortfeld.");
    // Eine Adresse für Link und Passwort, und kein Feld höher als eine Zeile
    // (in der Spalte wurde die Grundbreite von 200 px einmal zur Höhe).
    const felder = await seite.locator(".adm-anmeldung input").evaluateAll((liste) => liste.map((f) => ({ art: f.type, hoch: Math.round(f.getBoundingClientRect().height) })));
    pruefe(felder.filter((f) => f.art === "email").length === 1 && felder.every((f) => f.hoch > 0 && f.hoch <= 60),
      `Die Felder der Anmeldung stimmen nicht (ein Adressfeld, höchstens 60 px hoch): ${JSON.stringify(felder)}`);
    // Das Fenster für die Anmeldung einer Netlify-Vorschau gibt nichts heraus,
    // wenn es nicht aus einer Vorschau dieses Projekts geöffnet wurde.
    await seite.goto(`${BASIS}/admin?vorschau=${encodeURIComponent("https://boese.example")}`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-anmeldung", { timeout: 6000 }).catch(() => {});
    const vorschauText = await seite.locator(".adm-anmeldung").innerText().catch(() => "");
    pruefe(/aus einer Vorschau/.test(vorschauText) && !/Mit Google/.test(vorschauText),
      `Das Fenster für die Vorschau-Anmeldung bietet eine fremde Adresse an: ${vorschauText.replace(/\n/g, " | ")}`);
    // Aus einem einzelnen Deploy (<kennung>--gamesrepo.netlify.app) geöffnet:
    // Angeboten wird die Anmeldung nur, wenn Netlify ihn als Stand von main
    // kennt – nicht der Vorschau eines Pull Requests aus einem Fork, nicht
    // dem Deploy einer anderen Netlify-Seite. Die Antworten von Netlify und
    // GitHub stehen hier fest.
    const NETLIFY_SEITE = "f509e792-125f-4e61-aade-64425bb5dde2";
    const DEPLOYS = {
      ["a".repeat(24)]: { site_id: NETLIFY_SEITE, context: "production", branch: "main", commit_ref: "4c6c00572bfae432b5789552de6d39360e5804e0", review_id: null },
      ["b".repeat(24)]: { site_id: NETLIFY_SEITE, context: "deploy-preview", branch: "patch-1", commit_ref: "1234567", review_id: 77 },
      ["c".repeat(24)]: { site_id: "eine-andere-seite", context: "production", branch: "main", commit_ref: "1234567", review_id: null },
    };
    const alsJson = (route, daten, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(daten) });
    await kontext.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await kontext.route("https://www.gstatic.com/firebasejs/**", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* */" }));
    await kontext.route("https://api.netlify.com/api/v1/deploys/*", (route) => {
      const kennung = route.request().url().split("/").pop();
      return DEPLOYS[kennung] ? alsJson(route, { id: kennung, ...DEPLOYS[kennung] }) : alsJson(route, {}, 404);
    });
    await kontext.route("https://api.github.com/repos/vonallmenalain/games/pulls/77", (route) => alsJson(route, { head: { repo: { full_name: "jemand/games" } }, base: { repo: { full_name: "vonallmenalain/games" } } }));
    for (const [kennung, offen] of [["a".repeat(24), true], ["b".repeat(24), false], ["c".repeat(24), false]]) {
      const ziel = `${BASIS}/admin?vorschau=${encodeURIComponent(`https://${kennung}--gamesrepo.netlify.app`)}`;
      const [fenster] = await Promise.all([kontext.waitForEvent("page"), seite.evaluate((adresse) => { window.open(adresse, "_blank"); }, ziel)]);
      await fenster.waitForFunction(() => !/wird geprüft/.test(document.querySelector(".adm-anmeldung")?.innerText || "wird geprüft"), null, { timeout: 8000 }).catch(() => {});
      const text = (await fenster.locator(".adm-anmeldung").innerText().catch(() => "")).replace(/\n/g, " | ");
      if (offen) pruefe(/Stand von main, 4c6c005/.test(text) && /Mit Google/.test(text), `Ein Deploy von main bekommt keine Anmeldung angeboten: ${text}`);
      else pruefe(/stammt weder aus main/.test(text) && !/Mit Google/.test(text), `Ein fremder Deploy (${kennung.slice(0, 1)}…) bekommt die Anmeldung angeboten: ${text}`);
      await fenster.close();
    }
    pruefe(await seite.locator(".adm-tabelle").count() === 0, "Ohne Anmeldung stehen im Adminbereich schon Daten.");
    pruefe(await seite.locator(".adm-streifen, .adm-aktiv").count() === 0, "Ohne Anmeldung stehen im Adminbereich schon Zahlen.");
    const ueberstand = await seite.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    pruefe(ueberstand <= 1, `Der Adminbereich steht ${ueberstand} px über den rechten Rand.`);
    pruefe(fehlerHier.length === 0, `Der Adminbereich hat sich beschwert – ${fehlerHier.join(" / ")}`);
    await kontext.close();
  }

  {
    const kontext = await browser.newContext({ viewport: { width: 900, height: 900 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    seite.on("console", (n) => { if (n.type() === "error") fehlerHier.push(n.text()); });
    // Das SDK wird nachgebaut: Ein echtes Firebase liefe beim Prüfen gegen das
    // Netz und meldete jeden Aussetzer als Befund.
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      const url = route.request().url();
      if (url.includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => { window.__adminZustand = fn; fn(null); },
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
        window.firebase = window.firebase || {};
        window.firebase.initializeApp = () => ({});
        window.firebase.apps = [];
        window.firebase.firestore = () => ({ collection: () => ({ limit: () => ({ get: async () => ({ forEach: () => {} }) }) }) });
      ` });
    });
    await seite.route("**/cloud.js*", (route) => route.continue());
    // Ein Merkzeichen von einer alten Anmeldung: Meldet Firebase niemanden,
    // muss es weg – sonst stünde auf der Startseite ein Knopf für jemanden,
    // der gar nicht mehr angemeldet ist.
    await seite.addInitScript(() => { if (!sessionStorage.getItem("__schon")) { sessionStorage.setItem("__schon", "1"); localStorage.setItem("mini.admin", "ja"); } });
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-anmeldung", { timeout: 8000 });
    pruefe(await seite.evaluate(() => localStorage.getItem("mini.admin")) === null,
      "Ohne Anmeldung bleibt das Merkzeichen für den Admin-Knopf stehen.");

    const text = await seite.locator(".adm-anmeldung").innerText();
    for (const weg of ["Google", "Link per E-Mail", "Anmelden"]) {
      pruefe(text.includes(weg), `Im Adminbereich fehlt der Weg "${weg}" (steht: ${text.replace(/\n/g, " | ")}).`);
    }
    pruefe(await seite.locator(".adm-anmeldung input[type=\"password\"]").count() === 1, "Im Adminbereich fehlt das Passwortfeld.");
    // Eine Adresse für Link und Passwort, und kein Feld höher als eine Zeile
    // (in der Spalte wurde die Grundbreite von 200 px einmal zur Höhe).
    const felder = await seite.locator(".adm-anmeldung input").evaluateAll((liste) => liste.map((f) => ({ art: f.type, hoch: Math.round(f.getBoundingClientRect().height) })));
    pruefe(felder.filter((f) => f.art === "email").length === 1 && felder.every((f) => f.hoch > 0 && f.hoch <= 60),
      `Die Felder der Anmeldung stimmen nicht (ein Adressfeld, höchstens 60 px hoch): ${JSON.stringify(felder)}`);
    // Das Fenster für die Anmeldung einer Netlify-Vorschau gibt nichts heraus,
    // wenn es nicht aus einer Vorschau dieses Projekts geöffnet wurde.
    await seite.goto(`${BASIS}/admin?vorschau=${encodeURIComponent("https://boese.example")}`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-anmeldung", { timeout: 6000 }).catch(() => {});
    const vorschauText = await seite.locator(".adm-anmeldung").innerText().catch(() => "");
    pruefe(/aus einer Vorschau/.test(vorschauText) && !/Mit Google/.test(vorschauText),
      `Das Fenster für die Vorschau-Anmeldung bietet eine fremde Adresse an: ${vorschauText.replace(/\n/g, " | ")}`);
    // Aus einem einzelnen Deploy (<kennung>--gamesrepo.netlify.app) geöffnet:
    // Angeboten wird die Anmeldung nur, wenn Netlify ihn als Stand von main
    // kennt – nicht der Vorschau eines Pull Requests aus einem Fork, nicht
    // dem Deploy einer anderen Netlify-Seite. Die Antworten von Netlify und
    // GitHub stehen hier fest.
    const NETLIFY_SEITE = "f509e792-125f-4e61-aade-64425bb5dde2";
    const DEPLOYS = {
      ["a".repeat(24)]: { site_id: NETLIFY_SEITE, context: "production", branch: "main", commit_ref: "4c6c00572bfae432b5789552de6d39360e5804e0", review_id: null },
      ["b".repeat(24)]: { site_id: NETLIFY_SEITE, context: "deploy-preview", branch: "patch-1", commit_ref: "1234567", review_id: 77 },
      ["c".repeat(24)]: { site_id: "eine-andere-seite", context: "production", branch: "main", commit_ref: "1234567", review_id: null },
    };
    const alsJson = (route, daten, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(daten) });
    await kontext.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await kontext.route("https://www.gstatic.com/firebasejs/**", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* */" }));
    await kontext.route("https://api.netlify.com/api/v1/deploys/*", (route) => {
      const kennung = route.request().url().split("/").pop();
      return DEPLOYS[kennung] ? alsJson(route, { id: kennung, ...DEPLOYS[kennung] }) : alsJson(route, {}, 404);
    });
    await kontext.route("https://api.github.com/repos/vonallmenalain/games/pulls/77", (route) => alsJson(route, { head: { repo: { full_name: "jemand/games" } }, base: { repo: { full_name: "vonallmenalain/games" } } }));
    for (const [kennung, offen] of [["a".repeat(24), true], ["b".repeat(24), false], ["c".repeat(24), false]]) {
      const ziel = `${BASIS}/admin?vorschau=${encodeURIComponent(`https://${kennung}--gamesrepo.netlify.app`)}`;
      const [fenster] = await Promise.all([kontext.waitForEvent("page"), seite.evaluate((adresse) => { window.open(adresse, "_blank"); }, ziel)]);
      await fenster.waitForFunction(() => !/wird geprüft/.test(document.querySelector(".adm-anmeldung")?.innerText || "wird geprüft"), null, { timeout: 8000 }).catch(() => {});
      const text = (await fenster.locator(".adm-anmeldung").innerText().catch(() => "")).replace(/\n/g, " | ");
      if (offen) pruefe(/Stand von main, 4c6c005/.test(text) && /Mit Google/.test(text), `Ein Deploy von main bekommt keine Anmeldung angeboten: ${text}`);
      else pruefe(/stammt weder aus main/.test(text) && !/Mit Google/.test(text), `Ein fremder Deploy (${kennung.slice(0, 1)}…) bekommt die Anmeldung angeboten: ${text}`);
      await fenster.close();
    }
    pruefe(await seite.locator(".adm-tabelle").count() === 0, "Ohne Anmeldung stehen im Adminbereich schon Daten.");
    pruefe(await seite.locator(".adm-streifen, .adm-aktiv").count() === 0, "Ohne Anmeldung stehen im Adminbereich schon Zahlen.");
    const ueberstand = await seite.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    pruefe(ueberstand <= 1, `Der Adminbereich steht ${ueberstand} px über den rechten Rand.`);
    pruefe(fehlerHier.length === 0, `Der Adminbereich hat sich beschwert – ${fehlerHier.join(" / ")}`);
    await kontext.close();
  }

  {
    const kontext = await browser.newContext({ viewport: { width: 900, height: 900 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    seite.on("console", (n) => { if (n.type() === "error") fehlerHier.push(n.text()); });
    // Das SDK wird nachgebaut: Ein echtes Firebase liefe beim Prüfen gegen das
    // Netz und meldete jeden Aussetzer als Befund.
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      const url = route.request().url();
      if (url.includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => { window.__adminZustand = fn; fn(null); },
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
        window.firebase = window.firebase || {};
        window.firebase.initializeApp = () => ({});
        window.firebase.apps = [];
        window.firebase.firestore = () => ({ collection: () => ({ limit: () => ({ get: async () => ({ forEach: () => {} }) }) }) });
      ` });
    });
    await seite.route("**/cloud.js*", (route) => route.continue());
    // Ein Merkzeichen von einer alten Anmeldung: Meldet Firebase niemanden,
    // muss es weg – sonst stünde auf der Startseite ein Knopf für jemanden,
    // der gar nicht mehr angemeldet ist.
    await seite.addInitScript(() => { if (!sessionStorage.getItem("__schon")) { sessionStorage.setItem("__schon", "1"); localStorage.setItem("mini.admin", "ja"); } });
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-anmeldung", { timeout: 8000 });
    pruefe(await seite.evaluate(() => localStorage.getItem("mini.admin")) === null,
      "Ohne Anmeldung bleibt das Merkzeichen für den Admin-Knopf stehen.");

    const text = await seite.locator(".adm-anmeldung").innerText();
    for (const weg of ["Google", "Link per E-Mail", "Anmelden"]) {
      pruefe(text.includes(weg), `Im Adminbereich fehlt der Weg "${weg}" (steht: ${text.replace(/\n/g, " | ")}).`);
    }
    pruefe(await seite.locator(".adm-anmeldung input[type=\"password\"]").count() === 1, "Im Adminbereich fehlt das Passwortfeld.");
    // Eine Adresse für Link und Passwort, und kein Feld höher als eine Zeile
    // (in der Spalte wurde die Grundbreite von 200 px einmal zur Höhe).
    const felder = await seite.locator(".adm-anmeldung input").evaluateAll((liste) => liste.map((f) => ({ art: f.type, hoch: Math.round(f.getBoundingClientRect().height) })));
    pruefe(felder.filter((f) => f.art === "email").length === 1 && felder.every((f) => f.hoch > 0 && f.hoch <= 60),
      `Die Felder der Anmeldung stimmen nicht (ein Adressfeld, höchstens 60 px hoch): ${JSON.stringify(felder)}`);
    // Das Fenster für die Anmeldung einer Netlify-Vorschau gibt nichts heraus,
    // wenn es nicht aus einer Vorschau dieses Projekts geöffnet wurde.
    await seite.goto(`${BASIS}/admin?vorschau=${encodeURIComponent("https://boese.example")}`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-anmeldung", { timeout: 6000 }).catch(() => {});
    const vorschauText = await seite.locator(".adm-anmeldung").innerText().catch(() => "");
    pruefe(/aus einer Vorschau/.test(vorschauText) && !/Mit Google/.test(vorschauText),
      `Das Fenster für die Vorschau-Anmeldung bietet eine fremde Adresse an: ${vorschauText.replace(/\n/g, " | ")}`);
    // Aus einem einzelnen Deploy (<kennung>--gamesrepo.netlify.app) geöffnet:
    // Angeboten wird die Anmeldung nur, wenn Netlify ihn als Stand von main
    // kennt – nicht der Vorschau eines Pull Requests aus einem Fork, nicht
    // dem Deploy einer anderen Netlify-Seite. Die Antworten von Netlify und
    // GitHub stehen hier fest.
    const NETLIFY_SEITE = "f509e792-125f-4e61-aade-64425bb5dde2";
    const DEPLOYS = {
      ["a".repeat(24)]: { site_id: NETLIFY_SEITE, context: "production", branch: "main", commit_ref: "4c6c00572bfae432b5789552de6d39360e5804e0", review_id: null },
      ["b".repeat(24)]: { site_id: NETLIFY_SEITE, context: "deploy-preview", branch: "patch-1", commit_ref: "1234567", review_id: 77 },
      ["c".repeat(24)]: { site_id: "eine-andere-seite", context: "production", branch: "main", commit_ref: "1234567", review_id: null },
    };
    const alsJson = (route, daten, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(daten) });
    await kontext.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await kontext.route("https://www.gstatic.com/firebasejs/**", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* */" }));
    await kontext.route("https://api.netlify.com/api/v1/deploys/*", (route) => {
      const kennung = route.request().url().split("/").pop();
      return DEPLOYS[kennung] ? alsJson(route, { id: kennung, ...DEPLOYS[kennung] }) : alsJson(route, {}, 404);
    });
    await kontext.route("https://api.github.com/repos/vonallmenalain/games/pulls/77", (route) => alsJson(route, { head: { repo: { full_name: "jemand/games" } }, base: { repo: { full_name: "vonallmenalain/games" } } }));
    for (const [kennung, offen] of [["a".repeat(24), true], ["b".repeat(24), false], ["c".repeat(24), false]]) {
      const ziel = `${BASIS}/admin?vorschau=${encodeURIComponent(`https://${kennung}--gamesrepo.netlify.app`)}`;
      const [fenster] = await Promise.all([kontext.waitForEvent("page"), seite.evaluate((adresse) => { window.open(adresse, "_blank"); }, ziel)]);
      await fenster.waitForFunction(() => !/wird geprüft/.test(document.querySelector(".adm-anmeldung")?.innerText || "wird geprüft"), null, { timeout: 8000 }).catch(() => {});
      const text = (await fenster.locator(".adm-anmeldung").innerText().catch(() => "")).replace(/\n/g, " | ");
      if (offen) pruefe(/Stand von main, 4c6c005/.test(text) && /Mit Google/.test(text), `Ein Deploy von main bekommt keine Anmeldung angeboten: ${text}`);
      else pruefe(/stammt weder aus main/.test(text) && !/Mit Google/.test(text), `Ein fremder Deploy (${kennung.slice(0, 1)}…) bekommt die Anmeldung angeboten: ${text}`);
      await fenster.close();
    }
    pruefe(await seite.locator(".adm-tabelle").count() === 0, "Ohne Anmeldung stehen im Adminbereich schon Daten.");
    pruefe(await seite.locator(".adm-streifen, .adm-aktiv").count() === 0, "Ohne Anmeldung stehen im Adminbereich schon Zahlen.");
    const ueberstand = await seite.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    pruefe(ueberstand <= 1, `Der Adminbereich steht ${ueberstand} px über den rechten Rand.`);
    pruefe(fehlerHier.length === 0, `Der Adminbereich hat sich beschwert – ${fehlerHier.join(" / ")}`);
    await kontext.close();
  }

  {
    const kontext = await browser.newContext({ viewport: { width: 1100, height: 1000 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    seite.on("console", (n) => { if (n.type() === "error") fehlerHier.push(n.text()); });
    // Bestätigen ja; ein Prompt bekommt die Antwort, die die Prüfung
    // vorher hinlegt (antwort), sonst seinen Vorschlag.
    let antwort = null;
    seite.on("dialog", (frage) => {
      frage.accept(frage.type() === "prompt" && antwort !== null ? antwort : undefined);
      antwort = null;
    });
    // Einen Teil im Fenster eines Spielers aufklappen (Je Spiel, Turniere,
    // Spielverlauf) – neu geöffnet sind sie zugeklappt.
    const klappAuf = async (wort) => {
      const schalter = seite.locator(".adm-dash .adm-dash-klapp > .adm-klapp-titel .adm-klapp-knopf", { hasText: wort });
      if (await schalter.getAttribute("aria-expanded") !== "true") await schalter.click();
    };
    const dashTeile = () => seite.evaluate(() => [...document.querySelectorAll(".adm-dash .adm-dash-klapp")].map((b) => ({
      titel: b.querySelector(".adm-klapp-name")?.textContent || "",
      offen: b.classList.contains("ist-offen") || !b.querySelector(".adm-dash-klapp-inhalt").hidden,
    })));
    // Ein Turnier in der Liste auswählen. Ist es schon aufgeklappt, bleibt es so.
    const waehle = async (name) => {
      const karte = seite.locator(".adm-turnier", { has: seite.locator(".adm-turnier-name", { hasText: name }) });
      if (!(await karte.evaluate((k) => k.classList.contains("ist-offen")))) await karte.locator(".adm-turnier-wahl").click();
      return seite.locator(".adm-turnier", { has: seite.locator(".adm-turnier-name", { hasText: name }) });
    };
    await seite.addInitScript((daten) => { window.__miniTurniereAnfang = daten; }, TURNIERE);
    await seite.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      if (route.request().url().includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => { window.__adminZustand = fn; fn({ email: "alain.sc2@gmail.com", emailVerified: true }); },
              signOut: async () => { window.__adminZustand(null); },
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* in der Prüfung nicht gebraucht */" });
    });
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    // Zuerst ist alles zugeklappt: nur die Köpfe der Bereiche mit ihren
    // Zahlen. Oben steht die Aktivität – die Kacheln von früher sind weg.
    await seite.waitForSelector(".adm-seite > .adm-klapp", { timeout: 8000 });
    const zu = await seite.evaluate(() => [...document.querySelectorAll(".adm-seite > .adm-klapp")].map((b) => ({
      titel: b.querySelector(".adm-klapp-name")?.textContent || "",
      offen: b.classList.contains("ist-offen") || !b.querySelector(".adm-klapp-inhalt").hidden,
    })));
    pruefe(zu.length === 4 && zu.every((b) => !b.offen) && JSON.stringify(zu.map((b) => b.titel)) === JSON.stringify(["Wochencup", "Turniere", "Spiele", "Spieler"]),
      `Der Adminbereich steht nicht zugeklappt da, oder nicht mit den Bereichen Wochencup, Turniere, Spiele, Spieler: ${JSON.stringify(zu)}`);
    await seite.waitForSelector(".adm-aktiv .adm-aktiv-oben", { timeout: 8000 });
    pruefe(await seite.locator(".adm-kachel").count() === 0
      && await seite.evaluate(() => document.querySelector(".adm-seite > .adm-aktiv")?.nextElementSibling?.id === "adm-wochencup"),
      "Oben im Adminbereich stehen noch die Kacheln, oder die Aktivität steht nicht über den Bereichen.");
    // Grosi hat zuletzt vor langer Zeit gespielt: In den letzten Tagen war niemand da.
    pruefe(/In den letzten 14 Tagen hat niemand gespielt/.test(await seite.locator(".adm-aktiv-zuletzt").innerText())
      && /Insgesamt 1 Spieler · 2 Einträge · 6 Runden/.test(await seite.locator(".adm-aktiv-gesamt").innerText()),
      `Die Aktivität ohne Runden der letzten Tage steht nicht so da: ${(await seite.locator(".adm-aktiv").innerText()).replace(/\n/g, " | ")}`);
    await bereichAuf(seite, "turniere");
    await seite.waitForSelector(".adm-turniere .adm-turnier", { timeout: 8000 });

    pruefe(await seite.evaluate(() => localStorage.getItem("mini.admin")) === "ja",
      "Nach der Anmeldung merkt sich der Adminbereich nicht, dass hier ein Admin ist.");
    const namen = await seite.locator(".adm-turnier-name").allInnerTexts();
    pruefe(namen.length === TURNIERE.turniere.length, `Im Adminbereich stehen ${namen.length} Turniere statt ${TURNIERE.turniere.length} – auch die nur mit Link gehören hierher.`);
    pruefe(namen[0] === "Herbstcup" && namen[namen.length - 1] === "Frühlingscup",
      `Die Turniere stehen nicht in der Reihenfolge laufend – geplant – angehalten – vorbei: ${namen.join(", ")}`);
    const herbst = seite.locator(".adm-turnier", { has: seite.locator(".adm-turnier-name", { hasText: "Herbstcup" }) });
    // Im Schnitt der gespielten Plätze: Grosi 1, Leo 1,5, Mia 2,5.
    pruefe(/vorne: 1\. Grosi, 2\. Leo, 3\. Mia/.test(await herbst.innerText()), `Beim Herbstcup steht nicht, wer vorne liegt: ${(await herbst.innerText()).replace(/\n/g, " ")}`);

    // Die Liste: nach Stand gruppiert, die laufenden zuerst – und ohne den
    // erklärenden Absatz von früher.
    const gruppen = await seite.locator(".adm-turnier-gruppe-titel").allTextContents();
    pruefe(/^Laufende Turniere/.test(gruppen[0] || "") && gruppen.some((g) => /^Beendet/.test(g)),
      `Die Turniere stehen nicht nach laufend – … – beendet gruppiert: ${gruppen.join(", ")}`);
    const turnierText = await seite.locator(".adm-turniere").innerText();
    pruefe(!/eigene Bestenliste mit Anfang und Ende/.test(turnierText) && !/Noch kein Turnier/.test(turnierText),
      "Über den Turnieren steht noch der alte Absatz.");
    pruefe(await seite.locator(".adm-turnier-detail").count() === 0, "In der Liste ist schon ein Turnier aufgeklappt, bevor eines gewählt wurde.");
    pruefe(/ohne Zeitlimite/.test(await seite.locator(".adm-turnier", { has: seite.locator(".adm-turnier-name", { hasText: "Dauercup" }) }).innerText()),
      "Beim Turnier ohne Zeitlimite steht ein Datum statt «ohne Zeitlimite».");

    // Auswählen klappt auf: Aktionen und der ganze Stand. Ein zweiter Tipp
    // klappt wieder zu.
    await waehle("Herbstcup");
    const aufgeklappt = await herbst.innerText();
    for (const wort of ["Öffnen", "Link kopieren", "Umbenennen", "Bearbeiten", "Anhalten", "Jetzt beenden", "Löschen", "Entfernen"]) {
      pruefe(aufgeklappt.includes(wort), `Im ausgewählten Turnier fehlt «${wort}»: ${aufgeklappt.replace(/\n/g, " | ")}`);
    }
    pruefe(await herbst.locator(".adm-turnier-tabelle tbody tr").count() === 3, "Im ausgewählten Turnier steht nicht der ganze Stand (drei Spieler).");
    await herbst.locator(".adm-turnier-wahl").click();
    pruefe(await seite.locator(".adm-turnier-detail").count() === 0, "Ein zweiter Tipp klappt das Turnier nicht wieder zu.");

    // Einen Spieler aus dem Turnier entfernen – alle seine Einträge, sonst nichts.
    await waehle("Herbstcup");
    await herbst.locator(".adm-turnier-tabelle tr", { hasText: "Mia" }).locator("button", { hasText: "Entfernen" }).click();
    await seite.waitForFunction((id) => ![...window.__miniTurnierEintraege.keys()].some((k) => k.startsWith(id + "/") && k.endsWith("_mini_miamiamiamia")), HERBST, { timeout: 4000 }).catch(() => {});
    const nachEntfernen = await seite.evaluate((id) => [...window.__miniTurnierEintraege.entries()].filter(([k]) => k.startsWith(id + "/")).map(([, e]) => e.name), HERBST);
    pruefe(!nachEntfernen.includes("Mia") && nachEntfernen.filter((n) => n === "Leo").length === 2 && nachEntfernen.includes("Grosi"),
      `Nach «Entfernen» stehen im Herbstcup: ${nachEntfernen.join(", ")}`);
    pruefe(await seite.locator(".adm-turnier.ist-offen .adm-turnier-name").innerText().catch(() => "") === "Herbstcup",
      "Nach dem Entfernen ist der Herbstcup nicht mehr ausgewählt.");

    // Die Bestenliste eines Spiels im Turnier leeren – alle Einträge dieses
    // Spiels, die der anderen bleiben. Wo hält der Zug? hat im Herbstcup
    // keinen Eintrag, also auch keinen Knopf.
    {
      const zeilen = await herbst.locator(".adm-turnier-spiele tbody tr").evaluateAll((z) => z.map((tr) => [tr.dataset.spiel, tr.querySelector(".zahl")?.textContent, tr.querySelectorAll("button").length]));
      pruefe(JSON.stringify(zeilen) === JSON.stringify([["towerStack", "2", 1], ["fishPond", "1", 1], ["numberLine", "0", 0]]),
        `Die Bestenlisten des Herbstcups je Spiel stehen nicht da: ${JSON.stringify(zeilen)}`);
      await herbst.locator('.adm-turnier-spiele tr[data-spiel="fishPond"]').locator("button", { hasText: "Bestenliste leeren" }).click();
      await seite.waitForFunction((id) => ![...window.__miniTurnierEintraege.entries()].some(([k, e]) => k.startsWith(id + "/") && e.game === "fishPond"), HERBST, { timeout: 4000 }).catch(() => {});
      const nachLeeren = await seite.evaluate((id) => [...window.__miniTurnierEintraege.entries()].filter(([k]) => k.startsWith(id + "/")).map(([, e]) => `${e.game}:${e.name}`).sort(), HERBST);
      pruefe(JSON.stringify(nachLeeren) === JSON.stringify(["towerStack:Grosi", "towerStack:Leo"]),
        `Nach «Bestenliste leeren» (Fischteich) stehen im Herbstcup: ${nachLeeren.join(", ")}`);
      pruefe(/Fischteich in «Herbstcup» ist leer/.test(await seite.locator(".adm-turniere .adm-meldung").innerText().catch(() => "")),
        "Nach «Bestenliste leeren» sagt der Adminbereich nicht, dass die Liste leer ist.");
    }

    // Umbenennen: ein neuer Name, derselbe Link.
    await waehle("Wintercup");
    antwort = "Neujahrscup";
    await seite.locator(".adm-turnier.ist-offen button", { hasText: "Umbenennen" }).click();
    await seite.waitForFunction(() => window.__miniTurniere.get("bald-test23456789")?.name === "Neujahrscup", null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.evaluate(() => window.__miniTurniere.get("bald-test23456789")?.name) === "Neujahrscup", "«Umbenennen» hat den Namen nicht geändert.");
    await seite.waitForSelector('.adm-turnier-name:text-is("Neujahrscup")', { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(".adm-turnier-name", { hasText: "Neujahrscup" }).count() === 1, "Der neue Name steht nicht in der Liste.");

    // Was im Adminbereich gerade zu sehen ist – gemessen, nicht nachgesehen,
    // ob es im DOM steht: Die Ansicht für das Formular blendet aus, statt
    // wegzuräumen.
    const sichtbar = () => seite.evaluate(() => {
      const da = (e) => Boolean(e) && e.getClientRects().length > 0;
      return {
        kopf: da(document.querySelector(".adm-kopf")),
        form: da(document.querySelector(".adm-turnier-form")),
        liste: [...document.querySelectorAll(".adm-turnier-liste .adm-turnier")].some(da),
        streifen: da(document.querySelector(".adm-aktiv")),
        andere: [...document.querySelectorAll(".adm-seite > .adm-block:not(.adm-turniere)")].some(da),
      };
    });

    // Die Tiers: Vorgabe 28 / 4 / 5, Tier 4 und 5 noch leer, neben jedem
    // Spiel T1 bis T5. Wer eines umteilt, speichert es – und das nächste
    // Turnier sieht es so.
    await bereichAuf(seite, "spiele");
    const auswahlText = await seite.locator("#adm-spiele").innerText();
    pruefe(/\d+ von \d+ angehakt/.test(auswahlText) && !/Angehakt heisst/.test(auswahlText) && !/Mit ▶ spielst du/.test(auswahlText),
      `Über der Spielauswahl steht noch der erklärende Absatz, oder die Zahl fehlt: ${auswahlText.slice(0, 200)}`);
    const tierZahlen = () => seite.locator(".adm-tiers .adm-tier-titel").allInnerTexts();
    pruefe(JSON.stringify((await tierZahlen()).map((t) => t.replace(/\s+/g, " "))) === JSON.stringify(["Tier 1 52 Spiele", "Tier 2 4 Spiele", "Tier 3 5 Spiele", "Tier 4 0 Spiele", "Tier 5 0 Spiele"])
      && await seite.locator(".adm-tiers .adm-tier-wahl").count() === SPIELE.length
      && await seite.locator(".adm-tiers .adm-tier-leer").count() === 2
      && JSON.stringify(await seite.locator(".adm-tiers .adm-tier-wahl").first().locator("option").allInnerTexts()) === JSON.stringify(["T1", "T2", "T3", "T4", "T5"]),
      `Die Spiele stehen nicht nach Tier eingeteilt: ${JSON.stringify(await tierZahlen())}`);
    await seite.locator('.adm-tiers .adm-tier-wahl[aria-label="Tier von Fischteich"]').selectOption("1");
    await seite.waitForFunction(() => window.__miniTiers?.fishPond === 1, null, { timeout: 4000 }).catch(() => {});
    const umgeteilt = await seite.evaluate(() => ({ tiers: window.__miniTiers, titel: [...document.querySelectorAll(".adm-tiers .adm-tier-titel")].map((t) => t.textContent) }));
    pruefe(umgeteilt.tiers?.fishPond === 1 && umgeteilt.tiers?.towerStack === 1 && umgeteilt.tiers?.leafFlow === 2 && /53/.test(umgeteilt.titel[0] || ""),
      `Das Umteilen in ein Tier wird nicht gespeichert oder nicht gezeigt: ${JSON.stringify(umgeteilt)}`);

    // Unter den Tiers: «2 Spieler» mit Viererreihe, ohne Bestenliste. Der
    // Haken stellt sie auf die Startseite (zweiSpieler) und nimmt sie wieder
    // weg, ▶ probiert sie über dem Adminbereich aus – und der Weg zurück
    // schliesst das Fenster, auch nach einem Klick in Viererreihe.
    const zweiZeile = seite.locator("#adm-spiele .adm-zwei .adm-zwei-wahl", { hasText: "Viererreihe" });
    pruefe(await zweiZeile.count() === 1 && /2 Spieler/.test(await seite.locator("#adm-spiele .adm-zwei-titel").innerText().catch(() => ""))
      && await seite.locator(".adm-tiers .adm-zwei-wahl").count() === 0,
      "Unter den Tiers fehlt der Bereich «2 Spieler» mit Viererreihe.");
    await zweiZeile.locator('input[type="checkbox"]').check();
    await seite.waitForFunction(() => (window.__miniZwei || []).includes("viererreihe"), null, { timeout: 4000 }).catch(() => {});
    pruefe((await seite.evaluate(() => window.__miniZwei || [])).includes("viererreihe") && await seite.evaluate(() => window.__miniOffen === undefined),
      "Der Haken bei Viererreihe stellt sie nicht (allein) auf die Startseite.");
    await zweiZeile.locator('input[type="checkbox"]').uncheck();
    await seite.waitForFunction(() => !(window.__miniZwei || []).includes("viererreihe"), null, { timeout: 4000 }).catch(() => {});
    pruefe(!(await seite.evaluate(() => window.__miniZwei || [])).includes("viererreihe"), "Ohne Haken bleibt Viererreihe auf der Startseite.");
    await zweiZeile.locator(".adm-spielen-knopf").click();
    await seite.waitForSelector(".adm-spiel iframe", { timeout: 4000 });
    pruefe(await seite.getAttribute(".adm-spiel iframe", "src") === "/viererreihe?von=admin",
      `▶ bei Viererreihe öffnet ${await seite.getAttribute(".adm-spiel iframe", "src")} statt /viererreihe?von=admin.`);
    const imVierer = seite.frameLocator(".adm-spiel iframe");
    await imVierer.locator('.vr-stufe[data-stufe="leicht"]').click({ timeout: 8000 }).catch(() => {});
    await imVierer.locator(".vr-spalte").first().waitFor({ timeout: 8000 }).catch(() => {});
    pruefe(await imVierer.locator(".vr-kopf .mini-knopf-zurueck").getAttribute("href").catch(() => "") === "/admin",
      "In Viererreihe aus dem Adminbereich führt der Weg zurück nicht in den Adminbereich – auch nicht nach einem Klick.");
    await imVierer.locator(".vr-kopf .mini-knopf-zurueck").click().catch(() => {});
    await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(".adm-spiel").count() === 0, "Der Weg zurück in Viererreihe schliesst das Fenster nicht.");

    // Ein neues Turnier – und solange es entsteht, steht nur das Formular da.
    await seite.click('.adm-turniere button:text-is("Neues Turnier")');
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    const allein = await sichtbar();
    pruefe(allein.form && allein.kopf, `Das neue Turnier steht nicht da: ${JSON.stringify(allein)}`);
    pruefe(!allein.liste && !allein.streifen && !allein.andere, `Unter dem neuen Turnier hängt noch der Rest des Adminbereichs: ${JSON.stringify(allein)}`);
    const form = seite.locator(".adm-turnier-form");
    pruefe(await form.locator(".adm-wahl .adm-spielen-knopf").count() === SPIELE.length,
      `Im Turnierformular hat nicht jedes Spiel einen Knopf zum Spielen (${await form.locator(".adm-spielen-knopf").count()} von ${SPIELE.length}).`);
    // Viererreihe steht unter den Tiers bei «2 Spieler», mit ▶ – nicht mehr
    // als Haken unter «Und».
    pruefe(await form.locator(".adm-zwei-wahl", { hasText: "Viererreihe" }).locator(".adm-spielen-knopf").count() === 1
      && await form.locator(".adm-zwei-titel", { hasText: "2 Spieler" }).count() === 1
      && await form.locator(".adm-option", { hasText: "Viererreihe" }).count() === 0,
      "Im Turnierformular steht Viererreihe nicht unter «2 Spieler» (oder noch unter «Und»).");
    // Im Formular nach Tier gruppiert, mit einem Knopf je Tier: dazu, und ist
    // es schon ganz gewählt, wieder weg.
    await form.locator("button", { hasText: "Alle abwählen" }).click();
    await form.locator("button", { hasText: /^Tier 1$/ }).click();
    const tierEins = await form.locator(".adm-wahl input:checked").evaluateAll((liste) => liste.map((b) => b.value).sort());
    pruefe(JSON.stringify(tierEins) === JSON.stringify(["balloonRide", "batEcho", "beeFlight", "bellTower", "bridgeBuilder", "chimneySweep", "cliffFlight", "craneHarbor", "driftRace", "duckCrossing", "eyeMeasure", "fireRope", "fishPond", "flagCommand", "flockFlight", "freeDive", "freeHand", "frogHop", "hammerThrow", "highDive", "hillGlide", "iceRun", "iceStock", "juggler", "keepyUppy", "liftBoy", "lumberCut", "marsRover", "mindsEye", "mineCart", "mirrorLake", "poleSwitch", "pondSkater", "pufferFish", "ridgeRun", "roofRun", "ropeWalk", "skiSlalom", "skyDive", "snowBall", "soapBubble", "speedClimb", "stampMill", "stoneSkip", "timeNinja", "timeSense", "towerStack", "tunnelFlight", "twinLanes", "twinRotor", "vineSwing", "waveRide", "wireLoop"])
      && await form.locator(".adm-tier-titel").count() === 3,
      `«Tier 1» im Turnierformular wählt nicht die Spiele von Tier 1 (mit dem eben umgeteilten Fischteich): ${tierEins.join(", ")}`);
    await form.locator("button", { hasText: /^Tier 2$/ }).click();
    await form.locator("button", { hasText: /^Tier 1$/ }).click();
    const tierZwei = await form.locator(".adm-wahl input:checked").evaluateAll((liste) => liste.map((b) => b.value).sort());
    pruefe(JSON.stringify(tierZwei) === JSON.stringify(["boilerRoom", "dartWheel", "leafFlow", "planetHop"]),
      `«Tier 2» dazu und «Tier 1» wieder weg ergibt nicht Tier 2: ${tierZwei.join(", ")}`);
    await form.locator('input[type="text"]').first().fill("Test-Cup Ä");
    await form.locator("button", { hasText: "Alle abwählen" }).click();
    await form.locator('input[value="towerStack"]').check();
    await form.locator('input[value="fishPond"]').check();
    await form.locator('input[type="radio"][value="frei"]').check();
    const summeGesperrt = await form.locator('input[type="radio"][value="summe"]').isDisabled();
    pruefe(summeGesperrt, "Bei unbegrenzten Versuchen lässt sich «alle zusammen» wählen.");
    // Eine Zahl, die in keiner Liste stand: Die Versuche werden getippt. Wer
    // tippt, meint die feste Zahl, auch ohne den Punkt davor anzuklicken.
    await form.locator("input.adm-feld-zahl").fill("0");
    pruefe(await form.locator('input[type="radio"][value="zahl"]').isChecked(), "Wer eine Zahl der Versuche tippt, bleibt bei «unbegrenzt».");
    await form.locator('button[type="submit"]').click();
    const zuWenig = await form.locator(".adm-meldung").innerText();
    pruefe(/1 bis 100/.test(zuWenig), `Null Versuche nimmt das Formular ohne Einwand an: ${zuWenig}`);
    pruefe(await seite.evaluate(() => [...window.__miniTurniere.values()].every((t) => t.name !== "Test-Cup Ä")), "Ein Turnier mit null Versuchen wurde angelegt.");
    await form.locator("input.adm-feld-zahl").fill("4");
    await form.locator('input[type="radio"][value="summe"]').check();
    await form.locator('input[type="radio"][value="prozent"]').check();
    await form.locator('input[type="radio"][value="link"]').check();
    await form.locator('input[type="radio"][value="wieErster"]').check();
    await form.locator(".adm-option", { hasText: "verdecken" }).locator("input").check();
    await form.locator(".adm-zwei-wahl", { hasText: "Viererreihe" }).locator('input[type="checkbox"]').check();
    pruefe(/Viererreihe/.test(await form.locator("legend", { hasText: "Spiele –" }).innerText().catch(() => "")), "Über den Spielen steht nicht, dass Viererreihe dabei ist.");
    const gegnerHaken = form.locator(".adm-option", { hasText: "Gegner beim Spielen" }).locator("input");
    pruefe(await gegnerHaken.isChecked(), "Ein neues Turnier zeigt die Gegner beim Spielen nicht von selbst.");
    await gegnerHaken.uncheck();
    const replayHaken = form.locator(".adm-option", { hasText: "Replays anschauen" }).locator("input");
    pruefe(await replayHaken.isChecked(), "Ein neues Turnier lässt die Replays nicht von selbst anschauen.");
    await replayHaken.uncheck();
    // Bevor es angelegt wird: alles so, wie es jetzt steht, als Preset
    // merken. Es kommt in die Datenbank (für jedes Gerät), mit allem ausser
    // dem Beginn – und nicht mehr in den Browser.
    await seite.waitForFunction(() => /Keine Presets/.test(document.querySelector("select.adm-preset-wahl")?.textContent || ""), null, { timeout: 3000 }).catch(() => {});
    pruefe(await form.locator("select.adm-preset-wahl").isDisabled(), "Ohne gespeicherte Presets lässt sich trotzdem eines wählen.");
    antwort = "Mein Preset";
    await form.locator("button", { hasText: "Als Preset speichern" }).click();
    await seite.waitForFunction(() => window.__miniPresets.size === 1, null, { timeout: 3000 }).catch(() => {});
    const preset = await seite.evaluate(() => [...window.__miniPresets.values()]);
    pruefe(await seite.evaluate(() => localStorage.getItem("mini.admin.presets")) === null, "Das Preset liegt noch im Browser statt nur in der Datenbank.");
    const p0 = preset[0]?.turnier || {};
    pruefe(preset.length === 1 && preset[0].name === "Mein Preset" && p0.name === "Test-Cup Ä"
      && JSON.stringify([...(p0.spiele || [])].sort()) === JSON.stringify(["fishPond", "towerStack"])
      && p0.versuchsart === "zahl" && p0.anzahl === "4" && p0.zaehlt === "summe" && p0.wertung === "prozent"
      && p0.aufgaben === "wieErster" && p0.sichtbar === "link" && p0.verdeckt === true && p0.ohneGeist === true && p0.ohneReplay === true
      && p0.dauer === String(TAG) && !("startMs" in p0),
      `Das Preset hält nicht fest, was eingestellt war: ${JSON.stringify(preset)}`);
    pruefe(await form.locator("select.adm-preset-wahl").inputValue() === "Mein Preset", "Das eben gespeicherte Preset steht nicht in der Auswahl.");
    pruefe(await seite.evaluate(() => [...window.__miniTurniere.values()].every((t) => t.name !== "Test-Cup Ä")), "«Als Preset speichern» hat das Turnier angelegt.");
    await form.locator('button[type="submit"]').click();
    await seite.waitForFunction(() => [...window.__miniTurniere.values()].some((t) => t.name === "Test-Cup Ä"), null, { timeout: 4000 })
      .catch(() => {});
    const neu = await seite.evaluate(() => [...window.__miniTurniere.values()].find((t) => t.name === "Test-Cup Ä") || null);
    pruefe(Boolean(neu), "Das neue Turnier kam nicht an.");
    if (neu) {
      pruefe(/^test-cup-ae-[a-km-np-z2-9]{8}$/.test(neu.id), `Der Name des neuen Turniers taugt nicht als Link: ${neu.id}`);
      pruefe(JSON.stringify(neu.spiele) === JSON.stringify(["fishPond", "towerStack"]), `Im neuen Turnier stehen die Spiele ${neu.spiele.join(", ")}.`);
      pruefe(neu.versuche === 4 && neu.zaehlt === "summe" && neu.wertung === "prozent" && neu.aufgaben === "wieErster"
        && neu.sichtbar === "link" && neu.verdeckt === true && neu.aktiv === true && neu.ohneGeist === true && neu.ohneReplay === true
        && neu.viererreihe === true,
        `Die Regeln des neuen Turniers kamen falsch an: ${JSON.stringify(neu)}`);
      pruefe(neu.endeMs - neu.startMs === TAG, `Das neue Turnier dauert ${(neu.endeMs - neu.startMs) / STUNDE} Stunden statt eines Tages.`);
      const meldung = await seite.locator(".adm-turniere .adm-klapp-inhalt > .adm-meldung").innerText();
      pruefe(meldung.includes(`/turnier?t=${neu.id}`), `Nach dem Anlegen steht der Link nicht da: ${meldung}`);
      pruefe(await seite.locator(".adm-turnier-name", { hasText: "Test-Cup Ä" }).count() === 1, "Das neue Turnier steht nicht in der Liste.");
      pruefe(await seite.locator(".adm-turnier.ist-offen .adm-turnier-name").innerText().catch(() => "") === "Test-Cup Ä",
        "Das eben angelegte Turnier ist nicht gleich ausgewählt.");
      const eckdaten = await seite.locator(".adm-turnier.ist-offen .adm-turnier-detail .adm-klein").first().innerText().catch(() => "");
      pruefe(/Level wie Platz 1/.test(eckdaten) && /ohne Replays/.test(eckdaten), `Beim neuen Turnier steht nicht, dass alle das Level von Platz 1 spielen und es keine Replays gibt: ${eckdaten}`);
      const danach = await sichtbar();
      pruefe(!danach.form && danach.liste && danach.streifen && danach.andere, `Nach dem Anlegen kommt der Adminbereich nicht zurück: ${JSON.stringify(danach)}`);
    }

    // Der Zurück-Knopf des Browsers schliesst das Formular – und bleibt im
    // Adminbereich. Ebenso der Knopf oben im Formular.
    await waehle("Herbstcup");
    await herbst.locator("button", { hasText: "Bearbeiten" }).click();
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    pruefe(await seite.locator('.adm-turnier-form input[type="radio"][value="zahl"]').isChecked()
      && await seite.inputValue(".adm-turnier-form input.adm-feld-zahl") === "2",
      "Beim Ändern stehen die zwei Versuche des Herbstcups nicht im Formular.");
    await seite.evaluate(() => history.back());
    await seite.waitForFunction(() => !document.querySelector(".adm-turnier-form"), null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(".adm-turnier-form").count() === 0, "Der Zurück-Knopf des Browsers schliesst das Formular nicht.");
    pruefe(new URL(seite.url()).pathname === "/admin", `Der Zurück-Knopf führt aus dem Adminbereich hinaus nach ${seite.url()}.`);
    pruefe((await sichtbar()).liste, "Nach dem Zurück-Knopf fehlt die Liste der Turniere.");
    await seite.click('.adm-turniere button:text-is("Neues Turnier")');
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    // Das Preset von vorhin: Ein Tipp in der Auswahl stellt alles wieder so
    // ein – nur der Beginn ist jetzt.
    await seite.locator(".adm-turnier-form select.adm-preset-wahl").selectOption("Mein Preset");
    const ausPreset = await seite.evaluate(() => {
      const f = document.querySelector(".adm-turnier-form");
      const an = (wert) => Boolean(f.querySelector(`input[type="radio"][value="${wert}"]`)?.checked);
      const haken = (wort) => [...f.querySelectorAll(".adm-option")].find((o) => o.textContent.includes(wort))?.querySelector("input")?.checked;
      return {
        name: f.querySelector('input[type="text"]').value,
        spiele: [...f.querySelectorAll(".adm-wahl input:checked")].map((b) => b.value).sort(),
        regeln: [an("zahl"), f.querySelector("input.adm-feld-zahl").value, an("summe"), an("prozent"), an("link"), an("wieErster")],
        haken: [haken("verdecken"), haken("Gegner beim Spielen"), haken("Replays anschauen")],
        vierer: Boolean(f.querySelector(".adm-zwei-wahl input")?.checked),
      };
    });
    pruefe(ausPreset.name === "Test-Cup Ä" && JSON.stringify(ausPreset.spiele) === JSON.stringify(["fishPond", "towerStack"])
      && JSON.stringify(ausPreset.regeln) === JSON.stringify([true, "4", true, true, true, true])
      && JSON.stringify(ausPreset.haken) === JSON.stringify([true, false, false]) && ausPreset.vierer === true,
      `Das Preset stellt das Formular nicht wieder her: ${JSON.stringify(ausPreset)}`);
    await seite.locator(".adm-turnier-form button", { hasText: "Preset löschen" }).click();
    await seite.waitForFunction(() => window.__miniPresets.size === 0, null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.evaluate(() => window.__miniPresets.size === 0)
      && await seite.locator(".adm-turnier-form select.adm-preset-wahl").isDisabled(),
      "«Preset löschen» lässt das Preset stehen.");
    await seite.locator(".adm-turnier-form-kopf button", { hasText: "Zurück" }).click();

    // Ein Preset, das ein anderes Gerät gespeichert hat (das Handy, hier
    // direkt in die Datenbank gelegt), steht beim nächsten neuen Turnier
    // ebenso in der Auswahl.
    await seite.evaluate(() => window.__miniPresets.set("Vom Handy", {
      name: "Vom Handy", gespeichertMs: Date.now(),
      turnier: { name: "Handy-Cup", spiele: ["fishPond"], dauer: String(24 * 3600 * 1000), versuchsart: "frei", anzahl: "3", zaehlt: "bester", wertung: "platz", aufgaben: "gleich", sichtbar: "alle" },
    }));
    await seite.click('.adm-turniere button:text-is("Neues Turnier")');
    await seite.waitForFunction(() => [...(document.querySelector(".adm-turnier-form select.adm-preset-wahl")?.options || [])].some((o) => o.value === "Vom Handy"), null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.locator('.adm-turnier-form select.adm-preset-wahl option[value="Vom Handy"]').count() === 1,
      "Ein Preset, das ein anderes Gerät gespeichert hat, steht nicht in der Auswahl.");
    await seite.locator(".adm-turnier-form select.adm-preset-wahl").selectOption("Vom Handy");
    pruefe(await seite.locator(".adm-turnier-form input[type=\"text\"]").first().inputValue() === "Handy-Cup",
      "Das Preset vom anderen Gerät stellt das Formular nicht ein.");
    await seite.locator(".adm-turnier-form-kopf button", { hasText: "Zurück" }).click();

    // Was von früher noch im Browser liegt, zieht beim nächsten Besuch in die
    // Datenbank um – danach steht es auf jedem Gerät, und hier nicht mehr.
    await seite.evaluate(() => localStorage.setItem("mini.admin.presets", JSON.stringify([
      { name: "Vom Laptop", gespeichertMs: 5, turnier: { name: "Laptop-Cup", spiele: ["towerStack"], versuchsart: "zahl", anzahl: "2" } },
      { name: "Vom Handy", gespeichertMs: 4, turnier: { name: "Älter als das in der Datenbank" } },
    ])));
    await seite.locator(".adm-kopf button", { hasText: "Neu laden" }).click();
    await seite.waitForFunction(() => window.__miniPresets.has("Vom Laptop") && localStorage.getItem("mini.admin.presets") === null, null, { timeout: 4000 }).catch(() => {});
    const umgezogen = await seite.evaluate(() => ({
      namen: [...window.__miniPresets.keys()].sort(),
      handy: window.__miniPresets.get("Vom Handy")?.turnier?.name,
      lokal: localStorage.getItem("mini.admin.presets"),
    }));
    pruefe(JSON.stringify(umgezogen.namen) === JSON.stringify(["Vom Handy", "Vom Laptop"]) && umgezogen.handy === "Handy-Cup" && umgezogen.lokal === null,
      `Die Presets aus dem Browser sind nicht (oder falsch) in die Datenbank umgezogen: ${JSON.stringify(umgezogen)}`);
    await seite.evaluate(() => { window.__miniPresets.clear(); localStorage.removeItem("__mini_presets_attrappe"); });
    // Neu geladen bleibt offen, was offen war (ansicht.offen).
    await seite.waitForSelector(".adm-turniere .adm-turnier", { timeout: 8000 });
    pruefe(await seite.locator(".adm-turnier-form").count() === 0, "«Zurück zur Übersicht» schliesst das Formular nicht.");
    pruefe(!(await seite.evaluate(() => document.querySelector(".adm-seite").classList.contains("ist-formular"))), "Nach «Zurück zur Übersicht» bleibt der Adminbereich ausgeblendet.");

    // Ein Spiel spielen: über dem ganzen Adminbereich, ohne dass der
    // Haken daneben sich bewegt – auf der Startseite wäre das sofort
    // gespeichert.
    const auswahl = seite.locator("#adm-spiele");
    pruefe(await auswahl.locator(".adm-wahl .adm-spielen-knopf").count() === SPIELE.length,
      `In der Spielauswahl hat nicht jedes Spiel einen Knopf zum Spielen (${await auswahl.locator(".adm-spielen-knopf").count()} von ${SPIELE.length}).`);
    const turmZeile = auswahl.locator(".adm-wahl", { hasText: "Turmbau" });
    const vorSpiel = await turmZeile.locator('input[type="checkbox"]').isChecked();
    await turmZeile.locator(".adm-spielen-knopf").click();
    await seite.waitForSelector(".adm-spiel iframe", { timeout: 4000 });
    pruefe(await seite.getAttribute(".adm-spiel iframe", "src") === "/turmbau?von=admin",
      `Der Knopf ▶ öffnet ${await seite.getAttribute(".adm-spiel iframe", "src")} statt /turmbau?von=admin.`);
    pruefe(await turmZeile.locator('input[type="checkbox"]').isChecked() === vorSpiel && await seite.evaluate(() => window.__miniOffen === undefined),
      "Der Knopf zum Spielen hat den Haken umgelegt.");
    // Nicht von selbst ins Vollbild – aber über das ganze Browserfenster.
    const fuellt = await seite.evaluate(() => {
      const r = document.querySelector(".adm-spiel iframe").getBoundingClientRect();
      return { voll: Boolean(document.fullscreenElement), l: r.left, o: r.top, b: r.width - window.innerWidth, h: r.height - window.innerHeight };
    });
    pruefe(!fuellt.voll && fuellt.l === 0 && fuellt.o === 0 && Math.abs(fuellt.b) <= 1 && Math.abs(fuellt.h) <= 1,
      `Das Spiel aus dem Adminbereich füllt das Fenster nicht oder geht von selbst ins Vollbild: ${JSON.stringify(fuellt)}`);
    const imSpiel = seite.frameLocator(".adm-spiel iframe");
    await imSpiel.locator(".cm-bar").waitFor({ timeout: 8000 });
    pruefe(await imSpiel.locator(".cm-bar-left a").first().getAttribute("href") === "/admin", "Im Spiel aus dem Adminbereich führt der Weg oben links nicht zurück.");
    // Oben rechts der Knopf: Er bringt den Adminbereich samt Spiel ins
    // Vollbild, und das bleibt nach dem Spiel.
    pruefe(await imSpiel.locator(".cm-vollbild").count() === 1, "Im Spiel aus dem Adminbereich fehlt oben rechts der Knopf fürs Vollbild.");
    if (await imSpiel.locator(".cm-vollbild").count()) {
      await imSpiel.locator(".cm-vollbild").click();
      await seite.waitForFunction(() => document.fullscreenElement === document.documentElement, null, { timeout: 3000 }).catch(() => {});
      pruefe(await seite.evaluate(() => document.fullscreenElement === document.documentElement), "Der Knopf im Spiel bringt den Adminbereich nicht ins Vollbild.");
      // fullscreenElement steht schon, bevor fullscreenchange kommt – erst
      // dieses Ereignis zeichnet den Knopf neu (vollbild.js, verteile).
      await imSpiel.locator('.cm-vollbild[aria-pressed="true"]').waitFor({ timeout: 3000 }).catch(() => {});
      pruefe(await imSpiel.locator(".cm-vollbild").getAttribute("aria-pressed") === "true", "Der Knopf im Spiel zeigt nicht, dass Vollbild ist.");
    }
    await imSpiel.locator(".cm-bar-left a").first().click();
    await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(".adm-spiel").count() === 0, "Der Weg zurück im Spiel schliesst das Fenster nicht.");
    pruefe(await seite.evaluate(() => Boolean(document.fullscreenElement)), "Nach dem Spiel endet das Vollbild – es soll bleiben, bis man es beendet.");
    pruefe(await seite.locator(".adm-kopf .adm-vollbild[aria-pressed=\"true\"]").count() === 1, "Im Kopf des Adminbereichs fehlt der Knopf, der das Vollbild beendet.");
    if (await seite.locator(".adm-kopf .adm-vollbild").count()) await seite.click(".adm-kopf .adm-vollbild");
    await seite.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.evaluate(() => !document.fullscreenElement), "Mit dem Knopf im Adminbereich endet das Vollbild nicht.");
    pruefe(await seite.locator(".adm-kopf").count() === 1 && new URL(seite.url()).pathname === "/admin", "Nach dem Spiel ist der Adminbereich weg.");

    // Ein Haken, den die Datenbank ablehnt, springt zurück – und die Meldung,
    // warum, bleibt stehen (früher baute sich die Seite neu, und sie war weg).
    // Der nächste Haken, der durchgeht, ist gespeichert.
    const turmHaken = turmZeile.locator('input[type="checkbox"]');
    const turmVorher = await turmHaken.isChecked();
    await seite.evaluate(() => { window.__miniSpeichernScheitert = true; });
    await turmHaken.click();
    await seite.waitForFunction(() => /Nicht gespeichert/.test(document.querySelector(".adm-seite .adm-meldung.ist-fehler")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    const abgelehnt = await seite.evaluate(() => ({
      meldung: document.querySelector(".adm-seite .adm-meldung.ist-fehler")?.textContent || "",
      offen: window.__miniOffen,
    }));
    pruefe(await turmHaken.isChecked() === turmVorher && /Nicht gespeichert/.test(abgelehnt.meldung) && abgelehnt.offen === undefined,
      `Ein abgelehnter Haken springt nicht zurück oder sagt nicht, warum: ${JSON.stringify({ ...abgelehnt, haken: await turmHaken.isChecked() })}`);
    await seite.evaluate(() => { window.__miniSpeichernScheitert = false; });
    await turmHaken.click();
    await seite.waitForFunction(() => Array.isArray(window.__miniOffen), null, { timeout: 4000 }).catch(() => {});
    const gespeichert = await seite.evaluate(() => window.__miniOffen);
    pruefe(Array.isArray(gespeichert) && gespeichert.includes("towerStack") === !turmVorher && await turmHaken.isChecked() === !turmVorher,
      `Nach einem abgelehnten Haken lässt sich nicht mehr speichern: ${JSON.stringify(gespeichert)}`);

    // Ein Turnier, in dem wartet, wer vorne liegt: unbegrenzt für alle
    // anderen – zusammenzählen geht deshalb nicht.
    await seite.click('.adm-turniere button:text-is("Neues Turnier")');
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    const spitzeForm = seite.locator(".adm-turnier-form");
    await spitzeForm.locator('input[type="text"]').first().fill("Spitzencup");
    await spitzeForm.locator('input[type="radio"][value="spitze"]').check();
    pruefe(await spitzeForm.locator('input[type="radio"][value="summe"]').isDisabled(), "Wenn wartet, wer vorne liegt, lassen sich alle Versuche zusammenzählen.");
    await spitzeForm.locator('button[type="submit"]').click();
    await seite.waitForFunction(() => [...window.__miniTurniere.values()].some((t) => t.name === "Spitzencup"), null, { timeout: 4000 }).catch(() => {});
    const spitze = await seite.evaluate(() => [...window.__miniTurniere.values()].find((t) => t.name === "Spitzencup") || null);
    pruefe(spitze?.spitzeWartet === true && spitze.versuche === 0 && spitze.zaehlt === "bester",
      `Das Turnier, in dem wartet, wer vorne liegt, kam falsch an: ${JSON.stringify(spitze)}`);
    await seite.waitForSelector('.adm-turnier:has-text("Spitzencup")', { timeout: 4000 }).catch(() => {});
    pruefe(/Platz 1 wartet/.test(await (await waehle("Spitzencup")).innerText().catch(() => "")),
      "In der Liste steht beim Spitzencup nicht, dass Platz 1 wartet.");
    await (await waehle("Königscup")).locator("button", { hasText: "Bearbeiten" }).click();
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    pruefe(await seite.locator('.adm-turnier-form input[type="radio"][value="spitze"]').isChecked(), "Beim Ändern des Königscups ist «Nur wer nicht vorne liegt» nicht gewählt.");
    await seite.locator(".adm-turnier-form-kopf button", { hasText: "Zurück" }).click();

    // Anhalten und löschen.
    // Ein Turnier ohne Zeitlimite.
    await seite.click('.adm-turniere button:text-is("Neues Turnier")');
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    const dauerForm = seite.locator(".adm-turnier-form");
    await dauerForm.locator('input[type="text"]').first().fill("Endloscup");
    await dauerForm.locator("select:not(.adm-preset-wahl)").first().selectOption("ohne");
    pruefe(/bis du es anhältst/.test(await dauerForm.innerText()), "Bei «ohne Zeitlimite» sagt das Formular nicht, wie lange das Turnier läuft.");
    await dauerForm.locator('button[type="submit"]').click();
    await seite.waitForFunction(() => [...window.__miniTurniere.values()].some((t) => t.name === "Endloscup"), null, { timeout: 4000 }).catch(() => {});
    const endlos = await seite.evaluate(() => [...window.__miniTurniere.values()].find((t) => t.name === "Endloscup") || null);
    pruefe(endlos?.endeMs === OHNE_ENDE && endlos.startMs < endlos.endeMs, `Das Turnier ohne Zeitlimite kam falsch an: ${JSON.stringify(endlos)}`);
    await (await waehle("Endloscup")).locator("button", { hasText: "Bearbeiten" }).click();
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    pruefe(await seite.locator(".adm-turnier-form select").first().inputValue() === "ohne", "Beim Bearbeiten ist «ohne Zeitlimite» nicht mehr gewählt.");
    await seite.locator(".adm-turnier-form-kopf button", { hasText: "Zurück" }).click();

    await waehle("Herbstcup");
    await herbst.locator("button", { hasText: "Anhalten" }).click();
    await seite.waitForFunction((id) => window.__miniTurniere.get(id)?.aktiv === false, HERBST, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.evaluate((id) => window.__miniTurniere.get(id)?.aktiv, HERBST) === false, "«Anhalten» hat das Turnier nicht angehalten.");
    await (await waehle("Frühlingscup")).locator("button", { hasText: "Löschen" }).click();
    await seite.waitForFunction(() => ![...window.__miniTurniere.values()].some((t) => t.name === "Frühlingscup"), null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.evaluate(() => [...window.__miniTurniere.values()].some((t) => t.name === "Frühlingscup")) === false, "«Löschen» hat das Turnier nicht gelöscht.");

    // Eine ganze Bestenliste leeren – wenn ein Spiel umgebaut wurde und die
    // alten Zahlen nichts mehr bedeuten. Die Geister gehen mit, die anderen
    // Spiele bleiben.
    await seite.evaluate(() => {
      window.__miniGeister.set("fishPond_mini_vorherdagewesen", { game: "fishPond", spieler: "mini_vorherdagewesen", name: "Grosi", punkte: 12, level: "t1", bahn: "" });
    });
    // Die Spiele: ein Feld je Spiel, nach Tier gruppiert, nach Tier, nach
    // dem, was auf der Startseite steht, oder nach einem Turnier zu filtern –
    // und anders zu ordnen. Der Filter gilt überall.
    await bereichAuf(seite, "spiele");
    const felder = "#adm-spiele .adm-wahl";
    const feldNamen = () => seite.$$eval(`${felder} .adm-wahl-name`, (z) => z.map((s) => s.textContent.trim()));
    pruefe(await seite.locator(felder).count() === SPIELE.length, `In den Spielen stehen ${await seite.locator(felder).count()} Felder statt ${SPIELE.length}.`);
    await seite.locator('#adm-spiele .adm-chip[data-tier="2"]').click();
    const nurZwei = await seite.$$eval(`${felder} .adm-tier-wahl`, (z) => z.map((w) => w.value));
    pruefe(nurZwei.length > 0 && nurZwei.every((t) => t === "2") && await seite.locator("#adm-spiele .adm-tier-titel").count() === 1,
      `Der Filter «Tier 2» zeigt: ${nurZwei.join(", ")}`);
    pruefe(await seite.locator('#adm-spieler .adm-chip[data-tier="2"][aria-pressed="true"]').count() === 1, "Der Filter gilt bei den Spielern nicht mit.");
    pruefe(/gezeigten anhaken/.test(await seite.locator("#adm-spiele .adm-kopf-aktionen").innerText()), "Mit Filter sagt «Alle anhaken» nicht, dass es nur die gezeigten sind.");
    await seite.locator("#adm-spiele .adm-chip", { hasText: "Alle Tiers" }).click();
    await seite.locator("#adm-spiele .adm-filter-wahl:not(.adm-ordnung)").selectOption(`t:${HERBST}`);
    const imHerbst = await feldNamen();
    pruefe(imHerbst.length === 3 && ["Turmbau", "Fischteich", "Wo hält der Zug?"].every((t) => imHerbst.includes(t)),
      `Der Filter «Im Turnier: Herbstcup» zeigt: ${imHerbst.join(", ")}`);
    await seite.locator("#adm-spiele .adm-filter-weg").click();
    pruefe(await seite.locator(felder).count() === SPIELE.length, "«Filter aufheben» zeigt nicht wieder alle Spiele.");
    // Ordnen: nach Spielern – die meisten zuerst, ohne Gruppen der Tiers.
    await seite.locator("#adm-spiele .adm-ordnung").selectOption("spieler");
    const nachSpielern = await seite.$$eval(`${felder} .adm-wahl-zahl`, (z) => z.map((t) => Number((/(\d+) Spieler/.exec(t.textContent) || [0, 0])[1])));
    pruefe(nachSpielern[0] >= 1 && nachSpielern.every((n, i) => i === 0 || nachSpielern[i - 1] >= n) && await seite.locator("#adm-spiele .adm-tier-titel").count() === 0,
      `Nach Spielern geordnet steht: ${nachSpielern.join(", ")}`);
    await seite.locator("#adm-spiele .adm-ordnung").selectOption("runden");
    const nachRunden = await seite.$$eval(`${felder} .adm-wahl-zahl`, (z) => z.map((t) => Number((/^(\d+) Runden?/.exec(t.textContent) || [0, -1])[1])));
    pruefe(nachRunden[0] >= 1 && nachRunden.every((n, i) => i === 0 || nachRunden[i - 1] >= n),
      `«Meiste Runden» ordnet die Spiele nicht nach Runden: ${nachRunden.join(", ")}`);
    await seite.locator("#adm-spiele .adm-ordnung").selectOption("tier");

    // Nur das Kästchen ist der Haken: Ein Tipp auf das Feld legt nichts um,
    // sondern öffnet das Fenster des Spiels.
    const teichFeld = seite.locator(felder, { hasText: "Fischteich" });
    const teichVorher = await teichFeld.locator('input[type="checkbox"]').isChecked();
    const offenVorher = await seite.evaluate(() => JSON.stringify(window.__miniOffen ?? null));
    await teichFeld.locator(".adm-wahl-feld").click();
    await seite.waitForSelector(".adm-dash.adm-dash-spiel", { timeout: 4000 });
    pruefe(await teichFeld.locator('input[type="checkbox"]').isChecked() === teichVorher && await seite.evaluate(() => JSON.stringify(window.__miniOffen ?? null)) === offenVorher,
      "Ein Tipp auf das Feld des Spiels hat den Haken umgelegt.");
    const teich = seite.locator(".adm-dash.adm-dash-spiel");
    const fenster = await teich.evaluate((k) => ({
      titel: k.querySelector(".adm-dash-titel")?.textContent || "",
      zahlen: k.querySelectorAll(".adm-dash-zahlen > div").length,
      kopf: [...k.querySelectorAll(".adm-bestenliste thead th")].map((th) => th.textContent.trim()),
      sortierbar: k.querySelectorAll(".adm-bestenliste thead .adm-sortier").length,
      zeilen: k.querySelectorAll(".adm-bestenliste tbody tr:not(.adm-leer)").length,
      knoepfe: [...k.querySelectorAll("button")].map((b) => b.textContent.trim()),
    }));
    pruefe(fenster.titel === "Fischteich" && fenster.zahlen === 5 && fenster.zeilen >= 1
      && ["Platz", "Name", "Runden", "Spielzeit", "Zuletzt"].every((t) => fenster.kopf.includes(t)) && fenster.sortierbar === 6
      && ["Namen ändern", "Löschen", "Bestenliste leeren", "▶ Spielen", "Schliessen"].every((t) => fenster.knoepfe.includes(t)),
      `Das Fenster des Fischteichs zeigt nicht Zahlen, sortierbare Bestenliste und alle Knöpfe: ${JSON.stringify(fenster)}`);
    // Nach jeder Spalte zu sortieren: ein Tipp auf die Überschrift, ein zweiter dreht um.
    await teich.locator(".adm-bestenliste th button", { hasText: "Runden" }).click();
    const runden = () => teich.locator(".adm-bestenliste tbody tr td:nth-child(5)").allInnerTexts();
    const rundenAb = (await runden()).map(Number);
    await teich.locator(".adm-bestenliste th button", { hasText: "Runden" }).click();
    const rundenAuf = (await runden()).map(Number);
    pruefe(rundenAb.every((n, i) => i === 0 || rundenAb[i - 1] >= n) && rundenAuf.every((n, i) => i === 0 || rundenAuf[i - 1] <= n)
      && await teich.locator('.adm-bestenliste th[aria-sort="ascending"]').count() === 1,
      `Die Bestenliste sortiert nicht nach Runden, ab- und aufsteigend: ${rundenAb.join(",")} / ${rundenAuf.join(",")}`);
    // Esc schliesst, der Haken ist geblieben; das Kästchen selbst legt um.
    await seite.keyboard.press("Escape");
    pruefe(await seite.locator(".adm-dash").count() === 0, "Esc schliesst das Fenster des Spiels nicht.");
    await teichFeld.locator('input[type="checkbox"]').click();
    await seite.waitForFunction((war) => (window.__miniOffen || []).includes("fishPond") !== war, teichVorher, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(".adm-dash").count() === 0 && (await seite.evaluate(() => window.__miniOffen || [])).includes("fishPond") !== teichVorher,
      "Das Kästchen legt den Haken nicht um, oder es öffnet auch das Fenster.");
    await teichFeld.locator('input[type="checkbox"]').click();
    await seite.waitForFunction((war) => (window.__miniOffen || []).includes("fishPond") === war, teichVorher, { timeout: 4000 }).catch(() => {});

    // Kopfkino hat eine Testrunde: «▶ Alle Aufgaben» im Fenster des Spiels
    // öffnet sie im selben Fenster wie ▶ Spielen – jede Aufgabe einmal.
    await seite.locator(felder, { hasText: "Kopfkino" }).locator(".adm-wahl-feld").click();
    await seite.waitForSelector(".adm-dash.adm-dash-spiel", { timeout: 4000 });
    const alleKnopf = seite.locator(".adm-dash.adm-dash-spiel button", { hasText: "▶ Alle Aufgaben" });
    const alleDa = await alleKnopf.count();
    let alleStand = null;
    if (alleDa === 1) {
      await alleKnopf.click();
      await seite.waitForSelector(".adm-spiel iframe", { timeout: 4000 });
      const rahmen = seite.frameLocator(".adm-spiel iframe");
      await rahmen.locator(".kn-canvas").waitFor({ timeout: 8000 }).catch(() => {});
      const kopfkino = seite.frames().find((f) => f.url().includes("/kopfkino"));
      await kopfkino?.waitForFunction(() => window.LernappKopfkino?.state?.aufgaben, null, { timeout: 8000 }).catch(() => {});
      alleStand = { src: await seite.getAttribute(".adm-spiel iframe", "src"), zahl: await kopfkino?.evaluate(() => window.LernappKopfkino?.state?.aufgaben?.length).catch(() => null) };
      await rahmen.locator(".cm-bar-left a").first().click();
      await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 4000 }).catch(() => {});
    }
    pruefe(alleDa === 1 && alleStand?.src === "/kopfkino?alle&von=admin" && alleStand?.zahl === 32 && await seite.locator(".adm-spiel").count() === 0 && !fenster.knoepfe.includes("▶ Alle Aufgaben"),
      `«▶ Alle Aufgaben» öffnet die Testrunde von Kopfkino nicht – oder ein Spiel ohne Testrunde hat den Knopf: ${JSON.stringify({ alleDa, alleStand, fischteich: fenster.knoepfe })}`);
    await seite.keyboard.press("Escape");
    await seite.waitForFunction(() => !document.querySelector(".adm-dash"), null, { timeout: 3000 }).catch(() => {});

    // Eine ganze Bestenliste leeren – im Fenster des Spiels. Danach steht
    // es wieder da, leer.
    await teichFeld.locator(".adm-wahl-feld").click();
    await seite.waitForSelector(".adm-dash.adm-dash-spiel", { timeout: 4000 });
    pruefe(await teich.locator("button", { hasText: "Bestenliste leeren" }).count() === 1, "Beim Fischteich fehlt «Bestenliste leeren».");
    await teich.locator("button", { hasText: "Bestenliste leeren" }).click();
    await seite.waitForFunction(() => ![...window.__miniEintraege.values()].some((e) => e.game === "fishPond"), null, { timeout: 4000 }).catch(() => {});
    const geleert = await seite.evaluate(() => ({
      teich: [...window.__miniEintraege.values()].filter((e) => e.game === "fishPond").length,
      geist: window.__miniGeister.has("fishPond_mini_vorherdagewesen"),
      turm: [...window.__miniEintraege.values()].filter((e) => e.game === "towerStack").length,
    }));
    pruefe(geleert.teich === 0, `«Bestenliste leeren» hat ${geleert.teich} Einträge im Fischteich stehen lassen.`);
    pruefe(!geleert.geist, "«Bestenliste leeren» hat den Geist stehen lassen.");
    pruefe(geleert.turm > 0, "«Bestenliste leeren» hat auch den Turmbau geleert.");
    await seite.waitForFunction(() => /Noch hat niemand gespielt/.test(document.querySelector(".adm-dash.adm-dash-spiel")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    pruefe(/Noch hat niemand gespielt/.test(await seite.locator(".adm-dash.adm-dash-spiel").innerText().catch(() => "")),
      "Nach «Bestenliste leeren» steht das Fenster des Spiels nicht wieder da, leer.");
    await seite.keyboard.press("Escape");

    // Die Auswertung eines Spielers: ein Tipp auf den Namen. Je Spiel der
    // Platz, dazu die Turniere – und alles, was sich mit ihm machen lässt.
    await bereichAuf(seite, "spieler");
    await seite.locator("#adm-spieler .adm-person", { hasText: "Grosi" }).click();
    await seite.waitForSelector(".adm-dash", { timeout: 4000 });
    // Neu geöffnet: Je Spiel, Turniere und Spielverlauf zugeklappt – nur
    // die Zahlen oben und die Köpfe der drei Teile.
    const teileZu = await dashTeile();
    pruefe(JSON.stringify(teileZu) === JSON.stringify([
      { titel: "Je Spiel", offen: false }, { titel: "Turniere", offen: false }, { titel: "Spielverlauf", offen: false },
    ]), `Die Auswertung geht nicht mit zugeklappten Teilen Je Spiel, Turniere, Spielverlauf auf: ${JSON.stringify(teileZu)}`);
    await klappAuf("Je Spiel");
    await klappAuf("Turniere");
    pruefe(JSON.stringify((await dashTeile()).map((t) => t.offen)) === "[true,true,false]", "Ein Tipp auf den Kopf eines Teils klappt ihn nicht auf.");
    await seite.waitForFunction(() => /Herbstcup/.test(document.querySelector(".adm-dash-turniere")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    const auswertung = await seite.evaluate(() => ({
      titel: document.querySelector(".adm-dash-titel")?.textContent || "",
      // Die Tabelle «Je Spiel» – nicht der Spielverlauf darunter.
      spiele: [...document.querySelectorAll(".adm-dash .adm-sortierbar tbody tr")].map((z) => z.innerText.replace(/\s+/g, " ").trim()),
      turniere: document.querySelector(".adm-dash-turniere")?.textContent.replace(/\s+/g, " ") || "",
    }));
    pruefe(auswertung.titel === "Grosi" && auswertung.spiele.length === 1 && /^Turmbau T\d 1\. von \d+ 99 /.test(auswertung.spiele[0]),
      `Die Auswertung von Grosi zeigt nicht ihre Spiele: ${JSON.stringify(auswertung)}`);
    pruefe(/\d\.\s*von \d\s*Herbstcup/.test(auswertung.turniere), `In der Auswertung fehlt der Platz im Herbstcup: ${auswertung.turniere}`);
    await seite.keyboard.press("Escape");
    pruefe(await seite.locator(".adm-dash").count() === 0, "Escape schliesst die Auswertung nicht.");
    await seite.locator("#adm-spieler .adm-person", { hasText: "Grosi" }).click();
    // Wieder geöffnet: wieder zugeklappt. Was danach aufgeklappt wird, bleibt
    // es, wenn das Fenster nach einer Änderung neu aufgeht.
    pruefe((await dashTeile()).every((t) => !t.offen), "Ein zweites Mal geöffnet, steht die Auswertung nicht wieder zugeklappt da.");
    await klappAuf("Je Spiel");
    antwort = "Grossmami";
    await seite.locator(".adm-dash button", { hasText: "Namen ändern" }).click();
    await seite.waitForFunction(() => document.querySelector(".adm-dash-titel")?.textContent === "Grossmami", null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.evaluate(() => window.__miniEintraege.get("towerStack_mini_vorherdagewesen")?.name) === "Grossmami"
      && await seite.locator(".adm-dash-titel").innerText().catch(() => "") === "Grossmami",
      "Nach «Namen ändern» heisst der Eintrag nicht anders, oder die Auswertung ist zu.");
    pruefe(JSON.stringify((await dashTeile()).map((t) => t.offen)) === "[true,false,false]",
      `Nach «Namen ändern» ist nicht mehr aufgeklappt, was vorher offen war: ${JSON.stringify(await dashTeile())}`);
    await seite.locator(".adm-dash .adm-sortierbar tbody tr", { hasText: "Turmbau" }).locator("button", { hasText: "Löschen" }).click();
    await seite.waitForFunction(() => !window.__miniEintraege.has("towerStack_mini_vorherdagewesen"), null, { timeout: 4000 }).catch(() => {});
    pruefe(!(await seite.evaluate(() => window.__miniEintraege.has("towerStack_mini_vorherdagewesen"))), "«Löschen» in der Auswertung hat das Ergebnis stehen lassen.");
    await seite.waitForFunction(() => !document.querySelector(".adm-dash"), null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(".adm-dash").count() === 0, "Ohne Einträge bleibt die Auswertung offen.");

    // Die Auswahllisten: Ihre aufgeklappte Liste zeichnet der Browser selbst,
    // mit den Farben der Einträge – helle Schrift auf hellem Grund war dort
    // einmal fast unsichtbar. Gemessen wird der Kontrast wie bei WCAG, für
    // einen Eintrag, eine Gruppe und einen, der nicht wählbar ist.
    const farben = await seite.evaluate(() => {
      const rgb = (text) => (String(text).match(/[\d.]+/g) || []).map(Number);
      const licht = ([r, g, b]) => {
        const k = (c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b);
      };
      const kontrast = (a, b) => { const [x, y] = [licht(a), licht(b)].sort((m, n) => n - m); return Math.round(((x + 0.05) / (y + 0.05)) * 10) / 10; };
      const messe = (e) => {
        const s = getComputedStyle(e);
        const grund = rgb(s.backgroundColor);
        return { schrift: s.color, grund: s.backgroundColor, deckend: grund.length === 3 || grund[3] === 1, kontrast: kontrast(rgb(s.color), grund), schema: getComputedStyle(e.closest("select")).colorScheme };
      };
      const wahl = document.querySelector("#adm-spieler .adm-filter-wahl");
      const gesperrt = document.createElement("option");
      gesperrt.disabled = true;
      gesperrt.textContent = "nicht wählbar";
      wahl.append(gesperrt);
      const raus = {
        eintrag: messe(wahl.querySelector("option:not(:checked)")),
        gruppe: messe(wahl.querySelector("optgroup")),
        gesperrt: messe(gesperrt),
        tier: messe(document.querySelector(".adm-tier-wahl option")),
        auswahl: getComputedStyle(wahl).backgroundColor,
      };
      gesperrt.remove();
      return raus;
    });
    pruefe(farben.eintrag.deckend && farben.eintrag.kontrast >= 7 && farben.eintrag.schema === "dark"
      && farben.tier.deckend && farben.tier.kontrast >= 7,
      `Die Einträge einer Auswahlliste sind schlecht lesbar: ${JSON.stringify(farben)}`);
    pruefe(farben.gruppe.deckend && farben.gruppe.kontrast >= 4.5, `Die Gruppe «Im Turnier» in der Auswahlliste ist schlecht lesbar: ${JSON.stringify(farben.gruppe)}`);
    pruefe(farben.gesperrt.kontrast >= 3 && farben.gesperrt.schrift !== farben.eintrag.schrift,
      `Ein nicht wählbarer Eintrag ist nicht lesbar oder nicht von den anderen zu unterscheiden: ${JSON.stringify(farben.gesperrt)}`);
    pruefe(!/rgba\(.*, 0\.0\d*\)$/.test(farben.auswahl), `Die Auswahl hat keinen deckenden Grund: ${farben.auswahl}`);

    // Der Zeitraum, bei den Spielern und in der Auswertung – aus den
    // einzelnen Runden. Vor drei Tagen spielen Zeno (zweimal Turmbau) und Yara
    // (Turmbau und Fischteich), am Tag davor Zeno schon einmal, heute Xaver.
    // Die Runden davor (Zeno hat sieben) gibt es nur als Summe.
    const tagTest = await seite.evaluate(() => {
      const tag = new Date();
      tag.setHours(0, 0, 0, 0);
      tag.setDate(tag.getDate() - 3);
      const um = (davor, stunde, minute = 0) => {
        const d = new Date(tag);
        d.setDate(d.getDate() - davor);
        d.setHours(stunde, minute, 0, 0);
        return d.getTime();
      };
      const jetzt = Date.now() - 1000;
      const runden = [
        { game: "towerStack", spieler: "mini_zenozenozeno", name: "Zeno", nr: 5, punkte: 50, ms: 30000, zeitMs: um(1, 12) },
        { game: "towerStack", spieler: "mini_zenozenozeno", name: "Zeno", nr: 6, punkte: 30, ms: 60000, zeitMs: um(0, 10) },
        { game: "towerStack", spieler: "mini_zenozenozeno", name: "Zeno", nr: 7, punkte: 45, ms: 90000, zeitMs: um(0, 15, 30) },
        { game: "towerStack", spieler: "mini_yarayarayara", name: "Yara", nr: 1, punkte: 38, ms: 120000, zeitMs: um(0, 11) },
        { game: "fishPond", spieler: "mini_yarayarayara", name: "Yara", nr: 1, punkte: 7, ms: 45000, zeitMs: um(0, 16) },
        { game: "fishPond", spieler: "mini_xaverxaverxa", name: "Xaver", nr: 1, punkte: 3, ms: 20000, zeitMs: jetzt },
      ];
      runden.forEach((r) => { const id = `${r.game}_${r.spieler}_${r.nr}`; window.__miniRunden.set(id, { ...r, id }); });
      [
        { game: "towerStack", spieler: "mini_zenozenozeno", name: "Zeno", punkte: 50, versuche: 7, spielMs: 400000, erstesMs: um(30, 9), updatedAtMs: um(0, 15, 30) },
        { game: "towerStack", spieler: "mini_yarayarayara", name: "Yara", punkte: 38, versuche: 1, spielMs: 120000, erstesMs: um(0, 11), updatedAtMs: um(0, 11) },
        { game: "fishPond", spieler: "mini_yarayarayara", name: "Yara", punkte: 7, versuche: 1, spielMs: 45000, erstesMs: um(0, 16), updatedAtMs: um(0, 16) },
        { game: "fishPond", spieler: "mini_xaverxaverxa", name: "Xaver", punkte: 3, versuche: 1, spielMs: 20000, erstesMs: jetzt, updatedAtMs: jetzt },
      ].forEach((e) => { const id = `${e.game}_${e.spieler}`; window.__miniEintraege.set(id, { ...e, id }); });
      const feld = (ms) => {
        const d = new Date(ms);
        const z = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
      };
      // Der Filter «Im Turnier» las vorhin die Runden seines Zeitfensters –
      // gezählt wird ab hier.
      delete window.__miniRundenGefragt;
      return { tag: feld(tag.getTime()), vorher: feld(um(2, 0)), erste: um(1, 12) };
    });
    await seite.locator(".adm-kopf button", { hasText: "Neu laden" }).click();
    await seite.waitForSelector("#adm-spieler .adm-zeit", { timeout: 4000 });
    await bereichAuf(seite, "spieler");
    const liste = "#adm-spieler";
    const zeilenDer = (wo) => seite.$$eval(`${wo} .adm-sortierbar tbody tr`, (z) => z.map((tr) => [...tr.cells].map((c) => c.innerText.replace(/\s+/g, " ").trim())));
    const nachName = (zeilen) => Object.fromEntries(zeilen.filter((z) => z.length > 1).map((z) => [z[0].split(" ")[0], z]));
    const geladen = (wo) => seite.waitForFunction((w) => {
      const s = document.querySelector(`${w} .adm-zeit-streifen`);
      return s && !s.hidden && /Runde/.test(s.textContent) && !/geladen/.test(s.textContent);
    }, wo, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.locator(`${liste} .adm-zeit .adm-chip`).count() === 6
      && await seite.locator(`${liste} .adm-zeit .adm-chip[aria-pressed="true"]`).innerText() === "Alle Zeit"
      && await seite.locator(`${liste} .adm-zeit-streifen`).isHidden(),
      "Bei den Spielern fehlt die Wahl des Zeitraums, oder sie steht nicht auf «Alle Zeit».");
    pruefe(await seite.evaluate(() => window.__miniRundenGefragt === undefined), "Für «Alle Zeit» werden Runden gelesen.");

    // Ein Tag: Zeno und Yara, mit den Runden dieses Tages.
    await seite.locator(`${liste} .adm-zeit .adm-chip`, { hasText: "Ein Tag" }).click();
    await seite.locator(`${liste} .adm-zeit input[type="date"]`).fill(tagTest.tag);
    await geladen(liste);
    let zeilen = nachName(await zeilenDer(liste));
    const streifen = await seite.locator(`${liste} .adm-zeit-streifen`).innerText();
    pruefe(JSON.stringify(Object.keys(zeilen).sort()) === JSON.stringify(["Yara", "Zeno"]),
      `Ein Tag zeigt nicht genau die, die an dem Tag gespielt haben: ${JSON.stringify(zeilen)}`);
    // Spalten: Name, Spiele, Runden, Spielzeit, Ø Platz, 1. Plätze, Zuletzt.
    pruefe(zeilen.Zeno?.slice(1, 6).join("|") === "1|2|3 min|1.0|1" && /15:30/.test(zeilen.Zeno?.[6] || ""),
      `Zeno an einem Tag: ${JSON.stringify(zeilen.Zeno)} (erwartet 1 Spiel, 2 Runden, 3 min, Platz 1.0, ein 1. Platz, zuletzt 15:30)`);
    pruefe(zeilen.Yara?.slice(1, 6).join("|") === "2|2|3 min|1.5|1",
      `Yara an einem Tag: ${JSON.stringify(zeilen.Yara)} (erwartet 2 Spiele, 2 Runden, 3 min, Platz 1.5, ein 1. Platz)`);
    pruefe(/Nur/.test(streifen) && /4 Runden/.test(streifen) && streifen.includes(tagTest.tag.split("-").reverse().join(".")),
      `Der Streifen sagt nicht, dass nur dieser Tag zählt: ${streifen}`);
    pruefe(await seite.locator(`${liste} .adm-zeit-hinweis`).isHidden(), "Ein Tag nach der ersten Runde bekommt den Hinweis auf fehlende Runden.");
    pruefe(/im Zeitraum/.test(await seite.locator(`${liste} .adm-block-zahl`).innerText()), "Zugeklappt sähe man nicht, dass bei den Spielern ein Zeitraum gilt.");
    // Die anderen Filter gelten weiter: der Name, und die Spiele eines
    // Turniers (der Stillcup hat nur Turmbau).
    await seite.locator(`${liste} .adm-suche`).fill("ze");
    zeilen = nachName(await zeilenDer(liste));
    pruefe(JSON.stringify(Object.keys(zeilen)) === JSON.stringify(["Zeno"]), `Name suchen und ein Tag zusammen zeigen: ${Object.keys(zeilen).join(", ")}`);
    await seite.locator(`${liste} .adm-suche`).fill("");
    // Ein Turnier im Filter heisst: nur, was in diesem Turnier gespielt
    // wurde. Zeno und Yara spielten an diesem Tag Turmbau in der App, nicht
    // im Stillcup – also steht niemand da.
    await seite.locator(`${liste} .adm-filter-wahl`).selectOption(`t:${OHNE_GEGNER}`);
    await seite.waitForFunction((w) => !/geladen/.test(document.querySelector(`${w} .adm-sortierbar tbody`)?.textContent || "geladen"), liste, { timeout: 4000 }).catch(() => {});
    zeilen = nachName(await zeilenDer(liste));
    pruefe(!Object.keys(zeilen).length && /im Turnier niemand/.test(await seite.locator(`${liste} .adm-sortierbar tbody`).innerText()),
      `Ein Turnier und ein Tag zusammen zeigen, wer an dem Tag in der App spielte: ${JSON.stringify(zeilen)}`);
    await seite.locator(`${liste} .adm-filter-weg`).click();

    // Aus der gefilterten Liste in die Auswertung: derselbe Zeitraum.
    await seite.locator(`${liste} .adm-person`, { hasText: "Zeno" }).click();
    await seite.waitForSelector(".adm-dash", { timeout: 4000 });
    await klappAuf("Je Spiel");
    const dash = ".adm-dash";
    const imDash = await seite.evaluate(() => ({
      gewaehlt: document.querySelector(".adm-dash .adm-zeit .adm-chip[aria-pressed=\"true\"]")?.textContent || "",
      tag: document.querySelector(".adm-dash .adm-zeit input[type=\"date\"]")?.value || "",
      streifen: document.querySelector(".adm-dash .adm-zeit-streifen")?.innerText || "",
      zeilen: [...document.querySelectorAll(".adm-dash .adm-sortierbar tbody tr")].map((z) => z.innerText.replace(/\s+/g, " ").trim()),
      zahlen: [...document.querySelectorAll(".adm-dash-zahlen > div")].map((k) => k.innerText.replace(/\s+/g, " ").trim()),
    }));
    pruefe(/Ein Tag/.test(imDash.gewaehlt) && imDash.tag === tagTest.tag && /4 Runden/.test(imDash.streifen),
      `Die Auswertung aus der gefilterten Liste hat nicht denselben Zeitraum: ${JSON.stringify(imDash)}`);
    pruefe(imDash.zeilen.length === 1 && /^Turmbau T\d 1\. von 2 45 /.test(imDash.zeilen[0]) && imDash.zahlen.includes("2 Runden"),
      `Zenos Auswertung an einem Tag: ${JSON.stringify(imDash)} (erwartet Turmbau, Platz 1 von 2, Bestwert 45, 2 Runden)`);
    // In der Auswertung geändert, gilt er auch in der Liste: von 10:30 bis
    // 15:00 hat nur Yara gespielt.
    await seite.locator(`${dash} .adm-zeit .adm-chip`, { hasText: "Von – bis" }).click();
    pruefe(await seite.locator(`${dash} .adm-zeit input[type="datetime-local"]`).first().inputValue() === `${tagTest.tag}T00:00`,
      "«Von – bis» übernimmt nicht den Tag, der eben galt.");
    await seite.locator(`${dash} .adm-zeit input[type="datetime-local"]`).first().fill(`${tagTest.tag}T10:30`);
    await seite.locator(`${dash} .adm-zeit input[type="datetime-local"]`).last().fill(`${tagTest.tag}T15:00`);
    await geladen(dash);
    await seite.waitForFunction(() => /10:30 bis 15:00/.test(document.querySelector(".adm-dash .adm-zeit-streifen")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    const leerImDash = await seite.locator(`${dash} .adm-sortierbar tbody`).innerText();
    pruefe(/nicht gespielt/.test(leerImDash), `Zeno hat von 10:30 bis 15:00 nicht gespielt, die Auswertung zeigt: ${leerImDash}`);
    await seite.keyboard.press("Escape");
    zeilen = nachName(await zeilenDer(liste));
    pruefe(JSON.stringify(Object.keys(zeilen)) === JSON.stringify(["Yara"]) && zeilen.Yara?.slice(1, 3).join("|") === "1|1",
      `Von 10:30 bis 15:00 zeigt die Liste: ${JSON.stringify(zeilen)}`);
    pruefe(await seite.locator(`${liste} .adm-zeit .adm-chip[aria-pressed="true"]`).innerText() === "Von – bis …",
      "Der Zeitraum aus der Auswertung gilt nicht in der Liste.");

    // Heute: nur Xaver. Und ein Tag vor der ersten Runde sagt, warum er leer ist.
    await seite.locator(`${liste} .adm-zeit .adm-chip`, { hasText: "Heute" }).click();
    await geladen(liste);
    zeilen = nachName(await zeilenDer(liste));
    pruefe(JSON.stringify(Object.keys(zeilen)) === JSON.stringify(["Xaver"]), `«Heute» zeigt: ${Object.keys(zeilen).join(", ")}`);
    await seite.locator(`${liste} .adm-zeit .adm-chip`, { hasText: "Ein Tag" }).click();
    await seite.locator(`${liste} .adm-zeit input[type="date"]`).fill(tagTest.vorher);
    await geladen(liste);
    const hinweis = await seite.locator(`${liste} .adm-zeit-hinweis`).innerText().catch(() => "");
    const ab = await seite.evaluate((ms) => new Date(ms).toLocaleString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }), tagTest.erste);
    pruefe(/Einzelne Runden gibt es erst seit/.test(hinweis) && hinweis.includes(ab),
      `Ein Tag vor der ersten Runde sagt nicht, seit wann es Runden gibt (${ab}): ${hinweis}`);
    pruefe(/niemand gespielt/.test(await seite.locator(`${liste} .adm-sortierbar tbody`).innerText()), "Ein Tag ohne Runden zeigt nicht, dass niemand gespielt hat.");

    // Ein Tipp zurück auf alle Zeit: wieder die Summen aus miniScores.
    await seite.locator(`${liste} .adm-zeit-weg`).click();
    zeilen = nachName(await zeilenDer(liste));
    pruefe(await seite.locator(`${liste} .adm-zeit-streifen`).isHidden() && zeilen.Zeno?.[2] === "7" && ["Yara", "Xaver"].every((n) => zeilen[n]),
      `Nach «Alle Zeit» stehen nicht wieder alle mit allen Runden da: ${JSON.stringify(zeilen)}`);

    // Der Herbstcup im Filter: nur, wer darin spielte, mit seinen Zahlen
    // dort – Grossmami (Turmbau 30, zwei Versuche) und Leo (Turmbau 25).
    // Zeno, Yara und Xaver spielten dieselben Spiele, aber in der App.
    // Spalten: Name, Spiele, Runden, Spielzeit, Ø Platz, 1. Plätze.
    await seite.locator(`${liste} .adm-filter-wahl`).selectOption(`t:${HERBST}`);
    await seite.waitForFunction((w) => /im Turnier/.test(document.querySelector(`${w} .adm-summe`)?.textContent || ""), liste, { timeout: 4000 }).catch(() => {});
    zeilen = nachName(await zeilenDer(liste));
    pruefe(JSON.stringify(Object.keys(zeilen).sort()) === JSON.stringify(["Grossmami", "Leo"])
      && zeilen.Grossmami?.slice(1, 6).join("|") === "1|2|–|1.0|1" && zeilen.Leo?.slice(1, 6).join("|") === "1|1|–|2.0|0",
      `Der Herbstcup im Filter zeigt nicht genau, wer darin spielte, mit den Zahlen dort: ${JSON.stringify(zeilen)}`);
    pruefe(/2 Spieler im Turnier «Herbstcup»/.test(await seite.locator(`${liste} .adm-summe`).innerText()),
      `Über der Liste steht nicht, dass nur der Herbstcup zählt: ${await seite.locator(`${liste} .adm-summe`).innerText()}`);
    // Auch die Spiele zählen nur im Turnier: Turmbau mit zwei Spielern und
    // drei Versuchen, Fischteich (geleert) gar nicht.
    const imHerbstGezaehlt = await seite.$$eval("#adm-spiele .adm-wahl", (z) => Object.fromEntries(z.map((f) => [f.querySelector(".adm-wahl-name")?.textContent.trim(), f.querySelector(".adm-wahl-zahl")?.textContent.trim()])));
    pruefe(imHerbstGezaehlt.Turmbau === "2 Spieler · 3 Runden" && imHerbstGezaehlt.Fischteich === "im Turnier noch nicht gespielt",
      `Die Spiele zählen mit dem Herbstcup im Filter nicht nur, was im Turnier gespielt wurde: ${JSON.stringify(imHerbstGezaehlt)}`);
    // Das Fenster eines Spiels zeigt dann die Bestenliste im Turnier – nur
    // zum Ansehen: «Löschen» träfe den Eintrag in der App.
    await bereichAuf(seite, "spiele");
    await seite.locator("#adm-spiele .adm-wahl", { hasText: "Turmbau" }).locator(".adm-wahl-feld").click();
    await seite.waitForSelector(".adm-dash.adm-dash-spiel", { timeout: 4000 });
    const turmImHerbst = await seite.evaluate(() => ({
      kopf: document.querySelector(".adm-dash .adm-dash-kopf")?.innerText.replace(/\s+/g, " ") || "",
      namen: [...document.querySelectorAll(".adm-dash .adm-bestenliste tbody .adm-person")].map((b) => b.textContent),
      knoepfe: [...document.querySelectorAll(".adm-dash button")].map((b) => b.textContent).filter((t) => /Löschen|leeren|Namen ändern/.test(t)),
    }));
    pruefe(/im Turnier «Herbstcup»/.test(turmImHerbst.kopf) && JSON.stringify(turmImHerbst.namen.sort()) === JSON.stringify(["Grossmami", "Leo"]) && !turmImHerbst.knoepfe.length,
      `Das Fenster von Turmbau mit dem Herbstcup im Filter: ${JSON.stringify(turmImHerbst)}`);
    await seite.keyboard.press("Escape");
    // Wer nur im Turnier spielte, hat jetzt auch eine Auswertung – mit dem,
    // was er dort spielte, und ohne «Löschen», das die App träfe.
    await seite.locator(`${liste} .adm-person`, { hasText: "Leo" }).click();
    await seite.waitForSelector(".adm-dash", { timeout: 4000 });
    await klappAuf("Je Spiel");
    const leoImHerbst = await seite.evaluate(() => ({
      kopf: document.querySelector(".adm-dash .adm-dash-kopf")?.innerText.replace(/\s+/g, " ") || "",
      zeilen: [...document.querySelectorAll(".adm-dash .adm-sortierbar:not(.adm-verlauf-tabelle) tbody tr")].map((z) => z.innerText.replace(/\s+/g, " ").trim()),
      loeschen: [...document.querySelectorAll(".adm-dash button")].filter((b) => /löschen/i.test(b.textContent)).length,
    }));
    pruefe(/^Leo /.test(leoImHerbst.kopf) && /nur im Turnier/.test(leoImHerbst.kopf)
      && leoImHerbst.zeilen.length === 1 && /^Turmbau T\d 2\. von 2 25 /.test(leoImHerbst.zeilen[0]) && !leoImHerbst.loeschen,
      `Leos Auswertung mit dem Herbstcup im Filter: ${JSON.stringify(leoImHerbst)}`);
    // «Namen ändern» geht auch für ihn – in den Turnieren; in der App hat er
    // keinen Eintrag, und dort entsteht auch keiner. Danach geht das Fenster
    // wieder auf, sobald das Turnier gelesen ist, mit «Je Spiel» offen wie
    // vorher.
    antwort = "Leonie";
    await seite.locator(".adm-dash button", { hasText: "Namen ändern" }).click();
    await seite.waitForFunction(() => document.querySelector(".adm-dash-titel")?.textContent === "Leonie", null, { timeout: 4000 }).catch(() => {});
    const leonie = await seite.evaluate((id) => ({
      titel: document.querySelector(".adm-dash-titel")?.textContent || "",
      imTurnier: window.__miniTurnierEintraege.get(`${id}/towerStack_mini_leoleoleoleo`)?.name,
      inDerApp: [...window.__miniEintraege.values()].filter((e) => e.spieler === "mini_leoleoleoleo").length,
    }), HERBST);
    pruefe(leonie.titel === "Leonie" && leonie.imTurnier === "Leonie" && !leonie.inDerApp
      && JSON.stringify((await dashTeile()).map((t) => t.offen)) === "[true,false,false]",
      `«Namen ändern» für jemanden, der nur im Turnier spielte: ${JSON.stringify({ ...leonie, teile: await dashTeile() })}`);
    await seite.keyboard.press("Escape");
    await seite.locator(`${liste} .adm-filter-weg`).click();

    // Wer einen Eintrag löscht, löscht seine Runden mit: Yaras Fischteich.
    await seite.locator(`${liste} .adm-person`, { hasText: "Yara" }).click();
    await seite.waitForSelector(".adm-dash", { timeout: 4000 });
    await klappAuf("Je Spiel");
    await seite.locator(`${dash} .adm-sortierbar tbody tr`, { hasText: "Fischteich" }).locator("button", { hasText: "Löschen" }).click();
    await seite.waitForFunction(() => !window.__miniEintraege.has("fishPond_mini_yarayarayara")
      && ![...window.__miniRunden.keys()].some((k) => k.startsWith("fishPond_mini_yarayarayara_")), null, { timeout: 4000 }).catch(() => {});
    const nachLoeschen = await seite.evaluate(() => [...window.__miniRunden.keys()].sort());
    pruefe(!nachLoeschen.some((k) => k.startsWith("fishPond_mini_yarayarayara_")) && nachLoeschen.includes("towerStack_mini_yarayarayara_1")
      && nachLoeschen.filter((k) => k.startsWith("towerStack_mini_zenozenozeno_")).length === 3,
      `Nach dem Löschen von Yaras Fischteich stehen diese Runden da: ${nachLoeschen.join(", ")}`);
    await seite.keyboard.press("Escape");

    // Der Spielverlauf: jede Runde für sich. In der Auswertung eines
    // Spielers stehen alle (App, Turniere, Multiplayer), im Fenster eines
    // Spielers im Turnier nur die darin. Zeno spielt heute noch Turmbau im
    // Stillcup und in der App (ohne Netz), und Fischteich im Multiplayer des
    // Herbstcups. Zusammen 10 Runden, 6 davon mit Uhrzeit.
    await seite.evaluate(({ still, herbst }) => {
      const jetzt = Date.now();
      const zeno = "mini_zenozenozeno";
      [
        { game: "towerStack", spieler: zeno, name: "Zeno", nr: 8, punkte: 60, ms: 50000, zeitMs: jetzt - 2 * 60000, quelle: "turnier" },
        { game: "towerStack", spieler: zeno, name: "Zeno", nr: 9, punkte: 20, ms: 10000, zeitMs: jetzt - 60000, offline: true },
        { game: "fishPond", spieler: zeno, name: "Zeno", nr: 1, punkte: 40, ms: 65000, zeitMs: jetzt - 25 * 60000, quelle: "live" },
      ].forEach((r) => { const id = `${r.game}_${r.spieler}_${r.nr}`; window.__miniRunden.set(id, { ...r, id }); });
      const turm = window.__miniEintraege.get(`towerStack_${zeno}`);
      window.__miniEintraege.set(`towerStack_${zeno}`, { ...turm, punkte: 60, versuche: 9, updatedAtMs: jetzt - 60000 });
      window.__miniEintraege.set(`fishPond_${zeno}`, { id: `fishPond_${zeno}`, game: "fishPond", spieler: zeno, name: "Zeno", punkte: 40, versuche: 1, spielMs: 65000, erstesMs: jetzt - 25 * 60000, updatedAtMs: jetzt - 25 * 60000 });
      window.__miniTurnierEintraege.set(`${still}/towerStack_${zeno}`, { turnier: still, id: `towerStack_${zeno}`, game: "towerStack", spieler: zeno, name: "Zeno", punkte: 60, versuche: 1, offen: false, updatedAtMs: jetzt - 2 * 60000 });
      window.__miniTurnierLive = { [herbst]: [{
        id: "ABCD-1", name: "Znachtrunde", gewicht: 1, runden: 1, spiele: ["fishPond"], erstelltMs: jetzt - 30 * 60000, updatedAtMs: jetzt - 20 * 60000,
        endstand: [{ spieler: zeno, name: "Zeno", punkte: 40, platz: 1 }, { spieler: "mini_leoleoleoleo", name: "Leo", punkte: 30, platz: 2 }],
      }] };
    }, { still: OHNE_GEGNER, herbst: HERBST });
    await seite.locator(".adm-kopf button", { hasText: "Neu laden" }).click();
    await seite.waitForSelector(".adm-seite > .adm-klapp", { timeout: 4000 });
    if (await seite.evaluate(() => Boolean(document.querySelector("#adm-spieler .adm-klapp-inhalt")?.hidden))) {
      await seite.locator("#adm-spieler .adm-klapp-knopf").click();
    }
    const vbox = ".adm-dash .adm-verlauf";
    const verlaufStand = () => seite.evaluate(() => {
      const box = document.querySelector(".adm-dash .adm-verlauf");
      if (!box) return null;
      const text = (k) => k.innerText.replace(/\s+/g, " ").trim();
      const zeilen = [...box.querySelectorAll("tbody tr")];
      const hinweis = box.querySelector(".adm-verlauf-hinweis");
      return {
        titel: document.querySelector(".adm-dash .adm-dash-kopf")?.innerText.replace(/\s+/g, " ").trim() || "",
        zahl: box.querySelector(".adm-klapp-titel .adm-block-zahl")?.textContent || "",
        hinweis: hinweis && !hinweis.hidden ? hinweis.textContent : "",
        tage: zeilen.filter((z) => z.classList.contains("adm-verlauf-tag")).map(text),
        runden: zeilen.filter((z) => !z.classList.contains("adm-verlauf-tag") && !z.classList.contains("adm-leer"))
          .map((z) => [...z.cells].map(text)),
        leer: zeilen.filter((z) => z.classList.contains("adm-leer")).map(text).join(""),
        woher: getComputedStyle(box.querySelector("thead .adm-verlauf-woher")).display !== "none",
        jeSpiel: [...document.querySelectorAll(".adm-dash .adm-sortierbar:not(.adm-verlauf-tabelle) tbody tr")].map(text),
        kacheln: [...document.querySelectorAll(".adm-dash-zahlen > div")].map(text),
      };
    });
    const geladenImVerlauf = () => seite.waitForFunction(() => {
      const box = document.querySelector(".adm-dash .adm-verlauf");
      return box && !/geladen/.test(box.querySelector("tbody")?.textContent || "geladen");
    }, null, { timeout: 4000 }).catch(() => {});

    await seite.locator(`${liste} .adm-person`, { hasText: "Zeno" }).click();
    await seite.waitForSelector(vbox, { timeout: 4000 });
    await klappAuf("Spielverlauf");
    await geladenImVerlauf();
    let v = await verlaufStand();
    pruefe(v?.runden.length === 6 && v.zahl === "6 Runden",
      `Zenos Spielverlauf zeigt nicht seine 6 festgehaltenen Runden: ${JSON.stringify(v)}`);
    pruefe(/6 der 10 Runden/.test(v?.hinweis || ""), `Der Spielverlauf sagt nicht, dass 4 Runden nur in den Summen stehen: ${v?.hinweis}`);
    // Nach Tagen, die neuesten zuerst: heute 3 Runden, vor drei Tagen 2,
    // vor vier Tagen 1.
    pruefe(v?.tage.length === 3 && /3 Runden/.test(v.tage[0]) && /2 Runden/.test(v.tage[1]) && /1 Runde\b/.test(v.tage[2]),
      `Der Spielverlauf ist nicht nach Tagen gruppiert, die neuesten zuerst: ${JSON.stringify(v?.tage)}`);
    // Spalten: Uhrzeit, Spiel, Punkte, Dauer, Woher.
    const [letzte, imTurnier, imMultiplayer] = v?.runden || [];
    pruefe(/^\d\d:\d\d:\d\d$/.test(letzte?.[0] || "") && letzte?.[1] === "Turmbau" && /^20 /.test(letzte?.[2] || "") && letzte?.[3] === "10 s"
      && /^App/.test(letzte?.[4] || "") && /ohne Netz/.test(letzte?.[4] || ""),
      `Die letzte Runde steht nicht mit Uhrzeit, Spiel, Punkten, Dauer und «App · ohne Netz» da: ${JSON.stringify(letzte)}`);
    pruefe(/^60 .*★$/.test(imTurnier?.[2] || "") && /Turnier · Stillcup/.test(imTurnier?.[4] || ""),
      `Die Runde im Stillcup steht nicht als bester Turmbau aus dem Turnier da: ${JSON.stringify(imTurnier)}`);
    pruefe(/^40 .*★$/.test(imMultiplayer?.[2] || "") && imMultiplayer?.[3] === "1:05 min" && /Multiplayer · Herbstcup/.test(imMultiplayer?.[4] || ""),
      `Die Runde im Multiplayer des Herbstcups ist nicht als solche erkannt: ${JSON.stringify(imMultiplayer)}`);
    // Filtern: ein Turnier, nur die App, ein Spiel; dann die ältesten zuerst.
    await seite.locator(`${vbox} select[aria-label="Woher"]`).selectOption(`t:${OHNE_GEGNER}`);
    v = await verlaufStand();
    pruefe(v.runden.length === 1 && /Stillcup/.test(v.runden[0][4]) && v.zahl === "1 von 6 Runden",
      `Nur der Stillcup zeigt: ${JSON.stringify(v.runden)} (${v.zahl})`);
    await seite.locator(`${vbox} select[aria-label="Woher"]`).selectOption("app");
    v = await verlaufStand();
    pruefe(v.runden.length === 4 && v.runden.every((z) => /^App/.test(z[4])), `Nur die App zeigt: ${JSON.stringify(v.runden)}`);
    await seite.locator(`${vbox} select[aria-label="Woher"]`).selectOption("");
    await seite.locator(`${vbox} select[aria-label="Welches Spiel"]`).selectOption("fishPond");
    v = await verlaufStand();
    pruefe(v.runden.length === 1 && v.runden[0][1] === "Fischteich", `Nur Fischteich zeigt: ${JSON.stringify(v.runden)}`);
    await seite.locator(`${vbox} select[aria-label="Welches Spiel"]`).selectOption("");
    await seite.locator(`${vbox} .adm-chip`, { hasText: "Älteste zuerst" }).click();
    v = await verlaufStand();
    pruefe(/1 Runde\b/.test(v.tage[0] || "") && /^50 /.test(v.runden[0]?.[2] || ""), `«Älteste zuerst» beginnt nicht mit der ältesten Runde: ${JSON.stringify(v.runden[0])}`);
    // Der Zeitraum oben gilt auch hier: «Heute» sind die drei von heute.
    await seite.locator(".adm-dash .adm-zeit .adm-chip", { hasText: "Heute" }).click();
    await geladenImVerlauf();
    v = await verlaufStand();
    pruefe(v.runden.length === 3 && v.tage.length === 1 && !v.hinweis, `Mit «Heute» zeigt der Spielverlauf: ${JSON.stringify(v)}`);
    await seite.locator(".adm-dash .adm-zeit-weg").click();

    // Mit dem Stillcup im Filter zeigt seine Auswertung nur, was er dort
    // spielte: Turmbau mit 60 und der einen Runde (50 s) – nicht die App,
    // nicht den Multiplayer des Herbstcups.
    await seite.locator('.adm-dash select[aria-label="Welche Spiele"]').selectOption(`t:${OHNE_GEGNER}`);
    await klappAuf("Je Spiel");
    await seite.waitForFunction(() => !/geladen/.test(document.querySelector(".adm-dash .adm-verlauf tbody")?.textContent || "geladen")
      && /Turmbau/.test(document.querySelector(".adm-dash .adm-sortierbar:not(.adm-verlauf-tabelle) tbody")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    v = await verlaufStand();
    pruefe(v?.runden.length === 1 && /^60 /.test(v.runden[0][2]) && /Stillcup/.test(v.runden[0][4])
      && v.jeSpiel.length === 1 && /^Turmbau T\d 1\. von 1 60 .* 1 50 s /.test(v.jeSpiel[0]),
      `Zenos Auswertung mit dem Stillcup im Filter: ${JSON.stringify({ runden: v?.runden, jeSpiel: v?.jeSpiel })}`);
    await seite.locator(".adm-dash .adm-filter-weg").click();

    // In seiner Auswertung führt ein Tipp auf ein Turnier zu dem, was er
    // darin gespielt hat – nur dazu.
    await klappAuf("Turniere");
    await seite.locator(".adm-dash .adm-dash-turnier button", { hasText: "Stillcup" }).click();
    await seite.waitForFunction(() => /Stillcup/.test(document.querySelector(".adm-dash .adm-dash-kopf")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    // Auch dieses Fenster geht zugeklappt auf.
    const stillTeile = await dashTeile();
    pruefe(JSON.stringify(stillTeile) === JSON.stringify([{ titel: "Je Spiel im Turnier", offen: false }, { titel: "Spielverlauf", offen: false }]),
      `Das Fenster eines Spielers im Turnier geht nicht zugeklappt auf: ${JSON.stringify(stillTeile)}`);
    await klappAuf("Je Spiel");
    await klappAuf("Spielverlauf");
    await geladenImVerlauf();
    v = await verlaufStand();
    pruefe(/im Turnier «Stillcup»/.test(v?.titel || "") && v?.runden.length === 1 && /^60 /.test(v.runden[0][2]) && !v.woher,
      `Zeno im Stillcup zeigt nicht genau seine Runde dort (ohne Spalte «Woher»): ${JSON.stringify(v)}`);
    pruefe(v?.jeSpiel.length === 1 && /^Turmbau 1\. von 1 60 /.test(v.jeSpiel[0]) && v.kacheln.includes("1 Runden") && v.kacheln.includes("1. Platz von 1"),
      `Je Spiel im Stillcup: ${JSON.stringify(v?.jeSpiel)} ${JSON.stringify(v?.kacheln)}`);
    await seite.keyboard.press("Escape");
    pruefe(await seite.locator(".adm-dash").count() === 0, "Esc schliesst das Fenster eines Spielers im Turnier nicht.");

    // Im Stand eines Turniers ist jeder Name ein Knopf. Zeno im Herbstcup:
    // nur der Multiplayer – nicht der Stillcup, nicht die App.
    if (await seite.evaluate(() => Boolean(document.querySelector(".adm-turniere .adm-klapp-inhalt")?.hidden))) {
      await seite.locator(".adm-turniere .adm-klapp-knopf").click();
    }
    const herbstKarte = await waehle("Herbstcup");
    pruefe(await herbstKarte.locator(".adm-turnier-tabelle tr", { hasText: "Zeno" }).locator("button", { hasText: "Auswertung" }).count() === 1,
      "Im Stand des Turniers fehlt neben dem Namen der Knopf «Auswertung».");
    await herbstKarte.locator(".adm-turnier-tabelle .adm-person", { hasText: "Zeno" }).click();
    await seite.waitForSelector(vbox, { timeout: 4000 });
    await klappAuf("Je Spiel");
    await klappAuf("Spielverlauf");
    await geladenImVerlauf();
    v = await verlaufStand();
    pruefe(/im Turnier «Herbstcup»/.test(v?.titel || "") && v?.runden.length === 1 && v.woher && /Multiplayer · Znachtrunde/.test(v.runden[0][4]),
      `Zeno im Herbstcup zeigt nicht genau die Runde im Multiplayer: ${JSON.stringify(v)}`);
    pruefe(v?.jeSpiel.some((z) => /^Multiplayer · Znachtrunde 1\. von 2 40 /.test(z)),
      `Je Spiel im Herbstcup fehlt der Multiplayer: ${JSON.stringify(v?.jeSpiel)}`);
    // Und von dort zu allem, was er gespielt hat.
    await seite.locator(".adm-dash button", { hasText: "Alle Spiele von Zeno" }).click();
    await seite.waitForFunction(() => !/im Turnier/.test(document.querySelector(".adm-dash .adm-dash-kopf")?.textContent || "x"), null, { timeout: 4000 }).catch(() => {});
    await klappAuf("Spielverlauf");
    await geladenImVerlauf();
    v = await verlaufStand();
    pruefe(v?.runden.length === 6, `«Alle Spiele von Zeno» zeigt nicht wieder alle seine Runden: ${JSON.stringify(v?.runden)}`);

    // Am Handy: nichts steht über den Rand – woher steht unter dem Spiel,
    // statt in einer Spalte, die aus dem Bild rollte.
    await seite.setViewportSize({ width: 390, height: 844 });
    const handyVerlauf = await seite.evaluate(() => {
      const dash = document.querySelector(".adm-dash");
      const wirt = dash.querySelector(".adm-verlauf .adm-tabelle-wirt");
      return {
        seite: document.documentElement.scrollWidth - window.innerWidth,
        fenster: dash.scrollWidth - dash.clientWidth,
        tabelle: wirt.scrollWidth - wirt.clientWidth,
        woher: [...dash.querySelectorAll(".adm-verlauf-woher-klein")].filter((m) => m.getClientRects().length).map((m) => m.textContent),
      };
    });
    pruefe(handyVerlauf.seite <= 1 && handyVerlauf.fenster <= 1 && handyVerlauf.tabelle <= 1,
      `Am Handy steht der Spielverlauf über den Rand: ${JSON.stringify(handyVerlauf)}`);
    pruefe(handyVerlauf.woher.length === 6 && handyVerlauf.woher.some((w) => /Stillcup/.test(w)),
      `Am Handy steht nicht bei jeder Runde, woher sie kam: ${JSON.stringify(handyVerlauf.woher)}`);
    await seite.setViewportSize({ width: 1100, height: 1000 });
    await seite.keyboard.press("Escape");

    // Am Handy: der Zeitraum mit seinen Feldern ohne Rollen zur Seite.
    await seite.setViewportSize({ width: 390, height: 844 });
    await seite.locator(`${liste} .adm-zeit .adm-chip`, { hasText: "Von – bis" }).click();
    const handy = await seite.evaluate(() => ({
      ueber: document.documentElement.scrollWidth - window.innerWidth,
      felder: [...document.querySelectorAll("#adm-spieler .adm-zeit-feld")].filter((f) => f.getClientRects().length).map((f) => Math.round(f.getBoundingClientRect().right)),
    }));
    pruefe(handy.ueber <= 1 && handy.felder.length === 2 && handy.felder.every((r) => r <= 390),
      `Am Handy steht der Zeitraum über den Rand: ${JSON.stringify(handy)}`);
    await seite.locator(`${liste} .adm-zeit-weg`).click();
    await seite.setViewportSize({ width: 1100, height: 1000 });

    const ohne = await seite.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    pruefe(ohne <= 1, `Der Adminbereich steht mit den Turnieren ${ohne} px über den Rand.`);

    // Jeder Knopf sieht aus wie ein Knopf – auch einer, der ein Link ist («Zu
    // den Spielen», «Neuer Multiplayer», «Öffnen», «Multiplayer»). Wer eine
    // Farbe von adm-knopf trägt, trägt auch adm-knopf selbst; ohne stand er
    // als unterstrichener Text auf einem Farbfleck da.
    if (await seite.evaluate(() => Boolean(document.querySelector(".adm-turniere .adm-klapp-inhalt")?.hidden))) {
      await seite.locator(".adm-turniere .adm-klapp-knopf").click();
    }
    if (!(await seite.locator(".adm-turnier.ist-offen").count())) await seite.locator(".adm-turnier-wahl").first().click();
    const knoepfe = await seite.evaluate(() => ({
      ohneForm: [...document.querySelectorAll('.adm-seite [class*="adm-knopf-"]')].filter((k) => !k.classList.contains("adm-knopf"))
        .map((k) => `${k.tagName.toLowerCase()} «${k.textContent.trim()}»`),
      links: [...document.querySelectorAll(".adm-seite a.adm-knopf")].filter((a) => a.getClientRects().length)
        .map((a) => ({ text: a.textContent.trim(), strich: getComputedStyle(a).textDecorationLine, rund: parseFloat(getComputedStyle(a).borderRadius) })),
    }));
    pruefe(knoepfe.ohneForm.length === 0, `Diese Knöpfe haben eine Farbe, aber nicht die Form eines Knopfs: ${knoepfe.ohneForm.join(", ")}`);
    pruefe(["Zu den Spielen", "Neuer Multiplayer", "Öffnen", "Multiplayer"].every((t) => knoepfe.links.some((k) => k.text === t))
      && knoepfe.links.every((k) => k.strich === "none" && k.rund >= 20),
      `Die Links im Adminbereich sehen nicht aus wie die Knöpfe daneben: ${JSON.stringify(knoepfe.links)}`);

    // Ein eigener Link: games.alae.app/hotdog statt …/turnier?t=hotdog-party-x7k2m9pq.
    // Er ist die Kennung des Turniers – also kein Name, den eine Seite schon
    // hat, und keiner, den ein Turnier schon hat (das würde überschrieben).
    await seite.click('.adm-turniere button:text-is("Neues Turnier")');
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    const lform = seite.locator(".adm-turnier-form");
    const linkFeld = lform.locator(".adm-link-feld");
    const linkStand = () => lform.locator(".adm-link-stand").innerText();
    await lform.locator('input[type="text"]').first().fill("Hotdog Party");
    const autoLink = await lform.locator(".adm-link .adm-option", { hasText: "Automatisch" }).locator("small").innerText();
    pruefe(/^127\.0\.0\.1:\d+\/turnier\?t=hotdog-party-[a-km-np-z2-9]{8}$/.test(autoLink), `Unter «Automatisch» steht nicht der Link, der angelegt würde: ${autoLink}`);
    pruefe(await lform.locator('.adm-link input[value="auto"]').isChecked(), "Ein neues Turnier hat nicht von selbst den automatischen Link.");
    await linkFeld.fill("Turmbau");
    pruefe(await lform.locator('.adm-link input[value="eigen"]').isChecked(), "Wer einen eigenen Link tippt, bleibt bei «Automatisch».");
    pruefe(/turmbau ist schon eine Seite/.test(await linkStand()), `Ein Link, unter dem schon ein Spiel liegt, ist nicht als belegt gemeldet: ${await linkStand()}`);
    await linkFeld.fill("cup");
    pruefe(/zu kurz/.test(await linkStand()), `Ein Link mit drei Zeichen ist nicht als zu kurz gemeldet: ${await linkStand()}`);
    const herbstName = await seite.evaluate((id) => window.__miniTurniere.get(id)?.name || "", HERBST);
    if (herbstName) {
      await linkFeld.fill(HERBST);
      await seite.waitForFunction(() => /gibt es schon/.test(document.querySelector(".adm-link-stand")?.textContent || ""), null, { timeout: 3000 }).catch(() => {});
      pruefe((await linkStand()).includes(`gibt es schon: «${herbstName}»`), `Ein Link, den ein Turnier schon hat, ist nicht als vergeben gemeldet: ${await linkStand()}`);
      await lform.locator('button[type="submit"]').click();
      await seite.waitForFunction(() => /gibt es schon/.test(document.querySelector(".adm-turnier-form > .adm-meldung")?.textContent || ""), null, { timeout: 3000 }).catch(() => {});
      pruefe(/gibt es schon/.test(await lform.locator(":scope > .adm-meldung").innerText())
        && await seite.evaluate((id) => window.__miniTurniere.get(id)?.name, HERBST) === herbstName,
        "Ein neues Turnier mit dem Link eines bestehenden hat das bestehende überschrieben – oder nicht gesagt, warum es nicht geht.");
    }
    await linkFeld.fill("Hot Dög!");
    await linkFeld.blur();
    pruefe(await linkFeld.inputValue() === "hot-doeg", `Aus «Hot Dög!» wird nicht der Link hot-doeg: ${await linkFeld.inputValue()}`);
    await linkFeld.fill("hotdog");
    await seite.waitForFunction(() => /ist frei/.test(document.querySelector(".adm-link-stand")?.textContent || ""), null, { timeout: 3000 }).catch(() => {});
    pruefe(/^127\.0\.0\.1:\d+\/hotdog ist frei\.$/.test(await linkStand()), `Der freie eigene Link steht nicht da: ${await linkStand()}`);
    await lform.locator("button", { hasText: "Alle abwählen" }).click();
    await lform.locator('input[value="towerStack"]').check();
    await lform.locator('button[type="submit"]').click();
    await seite.waitForFunction(() => window.__miniTurniere.has("hotdog"), null, { timeout: 4000 }).catch(() => {});
    pruefe(await seite.evaluate(() => window.__miniTurniere.get("hotdog")?.name) === "Hotdog Party", "Das Turnier mit eigenem Link kam nicht unter «hotdog» an.");
    const hotdogMeldung = await seite.locator(".adm-turniere .adm-klapp-inhalt > .adm-meldung").innerText();
    pruefe(hotdogMeldung.includes(`Der Link: ${BASIS}/hotdog`) && !hotdogMeldung.includes("turnier?t="),
      `Nach dem Anlegen steht nicht der kurze Link da: ${hotdogMeldung}`);
    const hotdogKarte = seite.locator(".adm-turnier.ist-offen");
    pruefe(await hotdogKarte.locator("a", { hasText: "Öffnen" }).getAttribute("href") === "/turnier?t=hotdog",
      "«Öffnen» führt beim eigenen Link nicht direkt auf die Turnierseite.");
    // Beim Ändern steht der Link da – zum Ändern ist er nicht mehr.
    await hotdogKarte.locator("button", { hasText: "Bearbeiten" }).click();
    await seite.waitForSelector(".adm-turnier-form", { timeout: 4000 });
    pruefe(await seite.locator(".adm-turnier-form .adm-link-feld").count() === 0
      && /\/hotdog – der Link bleibt/.test(await seite.locator(".adm-turnier-form .adm-link").innerText()),
      "Beim Ändern lässt sich der Link ändern, oder er steht nicht da.");
    await seite.locator(".adm-turnier-form-kopf button", { hasText: "Zurück" }).click();

    // Abmelden: Der Knopf auf der Startseite verschwindet mit.
    await seite.locator(".adm-kopf button", { hasText: "Abmelden" }).click();
    await seite.waitForSelector(".adm-anmeldung", { timeout: 4000 }).catch(() => {});
    pruefe(await seite.evaluate(() => localStorage.getItem("mini.admin")) === null, "Nach dem Abmelden bleibt das Merkzeichen für den Admin-Knopf stehen.");
    pruefe(fehlerHier.length === 0, `Der Adminbereich mit Turnieren hat sich beschwert – ${fehlerHier.join(" / ")}`);
    await kontext.close();
  }

  {
    const MIN = 60 * 1000;
    // Die Uhr steht heute um 20:40 – so fällt nichts über Mitternacht.
    const JETZT = (() => { const d = new Date(); d.setHours(20, 40, 0, 0); return d.getTime(); })();
    const umTag = (davor, stunde, minute = 0) => { const d = new Date(JETZT); d.setDate(d.getDate() - davor); d.setHours(stunde, minute, 0, 0); return d.getTime(); };
    const tagVon = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const MIA = "mini_miamiamiamia";
    const LEO = "mini_leoleoleoleo";
    const GROSI = "mini_vorherdagewesen";
    const daten = {
      eintraege: [
        { game: "towerStack", spieler: MIA, name: "Mia", punkte: 52, versuche: 4, spielMs: 4 * MIN, erstesMs: JETZT - 30 * MIN, updatedAtMs: JETZT - 2 * MIN },
        { game: "fishPond", spieler: LEO, name: "Leo", punkte: 15, versuche: 7, spielMs: 9 * MIN, erstesMs: umTag(40, 9), updatedAtMs: umTag(1, 18, 10) },
        { game: "towerStack", spieler: GROSI, name: "Grosi", punkte: 99, versuche: 6, spielMs: 12 * MIN, erstesMs: umTag(60, 9), updatedAtMs: umTag(3, 11) },
        { game: "fishPond", spieler: GROSI, name: "Grosi", punkte: 12, versuche: 2, spielMs: 2 * MIN, erstesMs: umTag(60, 9), updatedAtMs: 1000 },
      ],
      runden: [
        { game: "towerStack", spieler: MIA, name: "Mia", nr: 1, punkte: 20, ms: MIN, zeitMs: JETZT - 30 * MIN },
        { game: "towerStack", spieler: MIA, name: "Mia", nr: 2, punkte: 35, ms: MIN, zeitMs: JETZT - 22 * MIN },
        { game: "towerStack", spieler: MIA, name: "Mia", nr: 3, punkte: 30, ms: MIN, zeitMs: JETZT - 10 * MIN, quelle: "turnier" },
        { game: "towerStack", spieler: MIA, name: "Mia", nr: 4, punkte: 52, ms: MIN, zeitMs: JETZT - 2 * MIN },
        { game: "fishPond", spieler: LEO, name: "Leo", nr: 5, punkte: 9, ms: 45000, zeitMs: umTag(1, 18) },
        { game: "fishPond", spieler: LEO, name: "Leo", nr: 6, punkte: 15, ms: 50000, zeitMs: umTag(1, 18, 5) },
        { game: "fishPond", spieler: LEO, name: "Leo", nr: 7, punkte: 11, ms: 40000, zeitMs: umTag(1, 18, 10) },
        { game: "towerStack", spieler: GROSI, name: "Grosi", nr: 4, punkte: 70, ms: MIN, zeitMs: umTag(20, 10) },
        { game: "towerStack", spieler: GROSI, name: "Grosi", nr: 5, punkte: 40, ms: MIN, zeitMs: umTag(3, 10) },
        { game: "towerStack", spieler: GROSI, name: "Grosi", nr: 6, punkte: 55, ms: 70000, zeitMs: umTag(3, 11) },
      ],
    };
    const kontext = await browser.newContext({ viewport: { width: 1100, height: 1000 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    // Die Bilder der Spiele sind in der Prüfung nicht immer da – sie fallen weg.
    seite.on("console", (n) => { if (n.type() === "error" && !/Failed to load resource/.test(n.text())) fehlerHier.push(n.text()); });
    await seite.clock.setFixedTime(new Date(JETZT));
    // Nur beim ersten Mal: Was danach dazukommt, bleibt über das Neuladen.
    await seite.addInitScript((d) => {
      if (localStorage.getItem("__mini_attrappe")) return;
      localStorage.setItem("__mini_attrappe", JSON.stringify(d.eintraege.map((e) => [`${e.game}_${e.spieler}`, { ...e, id: `${e.game}_${e.spieler}` }])));
      localStorage.setItem("__mini_runden_attrappe", JSON.stringify(d.runden.map((r) => [`${r.game}_${r.spieler}_${r.nr}`, { ...r, id: `${r.game}_${r.spieler}_${r.nr}` }])));
    }, daten);
    await seite.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      if (route.request().url().includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => fn({ email: "alain.sc2@gmail.com", emailVerified: true, getIdToken: async () => "id-token-des-admins" }),
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* in der Prüfung nicht gebraucht */" });
    });
    // Die Nutzung der Datenbank (netlify/functions/nutzung.mjs) gibt es hier
    // nicht – nachgemacht: heute 27 461 gelesen (55 %), 17 000 geschrieben
    // (85 %, knapp), die Tage davor ruhiger.
    const KALIFORNIEN = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
    const dbTage = [];
    for (let h = 0; dbTage.length < 14; h += 1) { const t = KALIFORNIEN(JETZT - h * 60 * MIN); if (!dbTage.includes(t)) dbTage.push(t); }
    dbTage.reverse();
    let dbAntwort = {
      status: 200,
      daten: {
        stand: JETZT, zone: "America/Los_Angeles", heute: dbTage[13], kontingent: { lesen: 50000, schreiben: 20000, loeschen: 20000 },
        tage: dbTage.map((tag, i) => ({ tag, lesen: i === 13 ? 27461 : i === 12 ? 61000 : 4000 + i * 100, schreiben: i === 13 ? 17000 : 300, loeschen: i === 13 ? 12 : 0 })),
      },
    };
    const dbGefragt = [];
    await seite.route("**/api/nutzung", (route) => {
      dbGefragt.push(route.request().headers().authorization || "");
      return route.fulfill({ status: dbAntwort.status, contentType: "application/json; charset=utf-8", body: JSON.stringify(dbAntwort.daten) });
    });
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-aktiv .adm-spieler", { timeout: 8000 });
    await seite.waitForSelector(".adm-aktiv-db .adm-db-reihe", { timeout: 4000 }).catch(() => {});
    const text = (wo) => seite.locator(wo).first().innerText().then((t) => t.replace(/\s+/g, " ").trim()).catch(() => "");

    // Oben: wer gerade spielt, heute und die letzten 7 Tage. Die Runde vor
    // 20 Tagen zählt nicht mehr mit.
    pruefe(await text(".adm-aktiv-lage") === "Mia spielt gerade", `Oben steht nicht, dass Mia gerade spielt: ${await text(".adm-aktiv-lage")}`);
    const zahlen = await seite.$$eval(".adm-aktiv-gruppe", (g) => g.map((x) => [...x.querySelectorAll(".adm-aktiv-zahl")].map((z) => z.textContent.replace(/\s+/g, " ").trim())));
    pruefe(JSON.stringify(zahlen) === JSON.stringify([["1Spieler", "4Runden", "4minSpielzeit"], ["3Spieler", "9Runden", "8minSpielzeit"]]),
      `Die Zahlen für heute und die letzten 7 Tage stimmen nicht: ${JSON.stringify(zahlen)}`);
    pruefe(await seite.locator(".adm-aktiv-gruppe").nth(1).locator(".adm-aktiv-kopfknopf").count() === 3,
      "Unter den Zahlen der letzten 7 Tage stehen nicht die drei, die gespielt haben.");
    const tage = await seite.$$eval(".adm-tage .adm-tag", (t) => t.map((b) => ({ tag: Number(b.dataset.tag), leer: b.classList.contains("ist-leer"), heute: b.classList.contains("ist-heute") })));
    pruefe(tage.length === 14 && tage[13].heute && tage[13].tag === tagVon(JETZT)
      && JSON.stringify(tage.filter((t) => !t.leer).map((t) => t.tag)) === JSON.stringify([tagVon(umTag(3, 10)), tagVon(umTag(1, 18)), tagVon(JETZT)]),
      `Die Spielzeit je Tag zeigt nicht 14 Tage mit heute rechts und drei gespielten: ${JSON.stringify(tage)}`);

    // Zuletzt gespielt: je Name ein Bereich, wer zuletzt spielte zuerst.
    // Grosi spielte vor drei Tagen zweimal, mit einer Stunde Pause – und
    // steht doch nur einmal da, mit beiden Runden.
    const karten = () => seite.$$eval(".adm-aktiv-zuletzt .adm-spieler", (s) => s.map((k) => `${k.dataset.wer}:${k.querySelectorAll(".adm-spieler-spiel").length}:${k.querySelector(".adm-spieler-summe strong").textContent}`));
    pruefe(JSON.stringify(await karten()) === JSON.stringify(["mia:1:4", "leo:1:3", "grosi:1:2"]),
      `Unter «Zuletzt gespielt» steht nicht jeder Name einmal: ${JSON.stringify(await karten())}`);
    pruefe(await text(".adm-aktiv-wahl") === "Letzte 14 Tage · 3 Spieler · 9 Runden · 8 min",
      `Über den Spielern steht nicht, was die 14 Tage zusammen ergeben: ${await text(".adm-aktiv-wahl")}`);
    const zeit = (wer) => text(`.adm-spieler[data-wer="${wer}"] .adm-spieler-zeit`);
    pruefe(await zeit("leo") === "gestern 17:59 – 18:10" && /^\w\w \d\d\.\d\d\., 09:59 – 11:00$/.test(await zeit("grosi")),
      `Wann Leo und Grosi spielten, steht nicht da: ${await zeit("leo")} / ${await zeit("grosi")}`);
    // Das Streifchen der 14 Tage: Grosi vor drei Tagen, sonst nichts.
    const streifen = await seite.$$eval('.adm-spieler[data-wer="grosi"] .adm-spieler-tag', (t) => t.map((x) => (x.querySelector(".adm-spieler-tagbalken") ? 1 : 0)).join(""));
    pruefe(streifen === "00000000001000", `Das Streifchen der Tage stimmt bei Grosi nicht: ${streifen}`);
    const mia = seite.locator(".adm-spieler.ist-jetzt");
    pruefe(await mia.count() === 1 && /spielt gerade/.test(await mia.innerText()) && /seit 20:09/.test(await mia.innerText()),
      `Bei Mia steht nicht «spielt gerade, seit 20:09»: ${(await mia.innerText().catch(() => "")).replace(/\n/g, " | ")}`);

    // Jede Runde für sich: erst beim Aufklappen, die neueste zuerst, mit
    // Uhrzeit, Punkten, Dauer – und woher sie kam.
    pruefe(await mia.locator(".adm-spieler-runden").isHidden(), "Die Runden eines Spielers stehen schon offen da.");
    await mia.locator(".adm-spieler-auf").click();
    const runden = await mia.locator(".adm-runde").evaluateAll((r) => r.map((li) => li.innerText.replace(/\s+/g, " ").trim()));
    pruefe(runden.length === 4 && /^20:38:00 Turmbau Bestwert 52 .* 1:00 min$/i.test(runden[0]) && /Turnier/.test(runden[1]) && !/Turnier/.test(runden[0]) && /^20:10:00 .* 20 /.test(runden[3]),
      `Die aufgeklappten Runden von Mia stimmen nicht: ${JSON.stringify(runden)}`);
    pruefe(await mia.locator(".adm-spieler-auf").getAttribute("aria-expanded") === "true" && await mia.locator(".adm-runden-tag").count() === 0,
      "Der Knopf zu den Runden sagt nicht, dass sie offen sind – oder über Runden eines einzigen Tages steht ein Tag.");

    // Rekorde und Bestwerte: Leo vorne im Fischteich, Mia ihr Bestes im
    // Turmbau (hinter Grosi). Neu ist nur Mia; Turmbau wurde am meisten gespielt.
    const hoch = () => seite.$$eval(".adm-aktiv-hoch .adm-hoch", (h) => h.map((li) => `${li.classList.contains("ist-rekord") ? "R" : "B"} ${li.innerText.replace(/\s+/g, " ").trim()}`));
    const hochAnfang = await hoch();
    pruefe(hochAnfang.length === 2 && /^B Mia 52 .*Bestwert, Platz 2 in Turmbau · vor 2 min$/.test(hochAnfang[0]) && /^R Leo 15 .*Rekord in Fischteich · gestern 18:05$/.test(hochAnfang[1]),
      `Die Rekorde und Bestwerte stimmen nicht: ${JSON.stringify(hochAnfang)}`);
    pruefe(/^M Mia zum ersten Mal heute 20:10 · 1 Spiel · 4 Runden$/.test(await text(".adm-aktiv-neu .adm-neu")) && await seite.locator(".adm-aktiv-neu .adm-neu").count() === 1,
      `Unter «Neu dabei» steht nicht Mia allein: ${await text(".adm-aktiv-neu")}`);
    const meist = () => seite.$$eval(".adm-aktiv-meist .adm-meist", (m) => m.map((b) => `${b.dataset.spiel}:${b.querySelector(".adm-meist-zahl").textContent}`));
    const meistTitel = () => text(".adm-aktiv-meist .adm-aktiv-ueber");
    pruefe(JSON.stringify(await meist()) === JSON.stringify(["towerStack:6 Runden · 2 Spieler", "fishPond:3 Runden · 1 Spieler"]) && /^Meistgespielt · 14 Tage$/i.test(await meistTitel()),
      `«Meistgespielt» stimmt nicht: ${await meistTitel()} / ${JSON.stringify(await meist())}`);

    // Ein Tag zum Antippen: unten nur er, zusammengezählt.
    const tagKnopf = (davor) => seite.locator(`.adm-tag[data-tag="${tagVon(umTag(davor, 10))}"]`);
    const gedrueckt = () => seite.$$eval('.adm-tag[aria-pressed="true"]', (t) => t.map((b) => Number(b.dataset.tag)));
    await tagKnopf(3).click();
    pruefe(JSON.stringify(await karten()) === JSON.stringify(["grosi:1:2"])
      && /^Gespielt am /i.test(await text(".adm-aktiv-zuletzt .adm-aktiv-ueber")) && await text(".adm-aktiv-wahl") === "1 Spieler · 2 Runden · 2 min"
      && JSON.stringify(await gedrueckt()) === JSON.stringify([tagVon(umTag(3, 10))])
      && await seite.locator(".adm-spieler-tage.hat-wahl .adm-spieler-tag.ist-gewaehlt").count() === 1,
      `Ein Tipp auf einen Tag zeigt nicht nur ihn: ${JSON.stringify(await karten())} / ${await text(".adm-aktiv-wahl")}`);
    // «Meistgespielt» folgt: nur Grosis zwei Runden Turmbau an dem Tag.
    pruefe(JSON.stringify(await meist()) === JSON.stringify(["towerStack:2 Runden · 1 Spieler"]) && /^Meistgespielt · \w\w \d\d\.\d\d\.$/i.test(await meistTitel()),
      `«Meistgespielt» zeigt nicht nur den gewählten Tag: ${await meistTitel()} / ${JSON.stringify(await meist())}`);
    // Mit Ctrl ein zweiter dazu, mit ⌘ wieder weg.
    await tagKnopf(1).click({ modifiers: ["Control"] });
    pruefe(JSON.stringify(await karten()) === JSON.stringify(["leo:1:3", "grosi:1:2"]) && /^Gespielt an 2 Tagen$/i.test(await text(".adm-aktiv-zuletzt .adm-aktiv-ueber"))
      && /^\w\w \d\d\.\d\d\., \w\w \d\d\.\d\d\. · 2 Spieler · 5 Runden · 4 min$/.test(await text(".adm-aktiv-wahl")) && (await gedrueckt()).length === 2,
      `Mit Ctrl kommt kein zweiter Tag dazu: ${JSON.stringify(await karten())} / ${await text(".adm-aktiv-wahl")}`);
    pruefe(JSON.stringify(await meist()) === JSON.stringify(["fishPond:3 Runden · 1 Spieler", "towerStack:2 Runden · 1 Spieler"]) && /^Meistgespielt · 2 Tage$/i.test(await meistTitel()),
      `«Meistgespielt» zählt nicht über die zwei gewählten Tage: ${await meistTitel()} / ${JSON.stringify(await meist())}`);
    await tagKnopf(1).click({ modifiers: ["Meta"] });
    pruefe(JSON.stringify(await karten()) === JSON.stringify(["grosi:1:2"]) && (await gedrueckt()).length === 1, `Mit ⌘ geht ein Tag nicht wieder weg: ${JSON.stringify(await karten())}`);
    // Am Mac ist Ctrl+Klick das Kontextmenü – auch das wählt dazu; ein Rechtsklick nicht.
    const kontextGesperrt = await tagKnopf(1).evaluate((b) => !b.dispatchEvent(new MouseEvent("contextmenu", { ctrlKey: true, bubbles: true, cancelable: true })));
    pruefe(kontextGesperrt && (await gedrueckt()).length === 2, `Ctrl+Klick wie am Mac wählt keinen Tag dazu: ${JSON.stringify(await gedrueckt())}`);
    await tagKnopf(0).click({ button: "right" });
    pruefe((await gedrueckt()).length === 2, "Ein Rechtsklick hat einen Tag gewählt.");
    // Shift: von–bis, alles dazwischen.
    await tagKnopf(0).click();
    await tagKnopf(3).click({ modifiers: ["Shift"] });
    pruefe(JSON.stringify(await karten()) === JSON.stringify(["mia:1:4", "leo:1:3", "grosi:1:2"]) && (await gedrueckt()).length === 4
      && /^\w\w \d\d\.\d\d\. – \w\w \d\d\.\d\d\. · 3 Spieler · 9 Runden · 8 min$/.test(await text(".adm-aktiv-wahl")),
      `Mit Shift sind nicht die Tage von–bis gewählt: ${JSON.stringify(await gedrueckt())} / ${await text(".adm-aktiv-wahl")}`);
    await seite.locator(".adm-aktiv-alle").click();
    pruefe((await karten()).length === 3 && (await gedrueckt()).length === 0 && (await meist()).length === 2 && /^Meistgespielt · 14 Tage$/i.test(await meistTitel()),
      "«Alle Tage» zeigt nicht wieder alle Spieler und alle Spiele.");
    // Ohne Tasten (Handy): «Mehrere Tage» – jeder Tipp wählt dazu oder ab.
    await seite.locator(".adm-tage-mehrere").click();
    await tagKnopf(3).click();
    await tagKnopf(1).click();
    const beide = (await gedrueckt()).length;
    await tagKnopf(3).click();
    pruefe(beide === 2 && JSON.stringify(await gedrueckt()) === JSON.stringify([tagVon(umTag(1, 10))])
      && await seite.locator(".adm-tage-mehrere").getAttribute("aria-pressed") === "true",
      `«Mehrere Tage» wählt nicht Tipp für Tipp dazu und ab: ${beide} / ${JSON.stringify(await gedrueckt())}`);
    await seite.locator(".adm-tage-mehrere").click();
    await tagKnopf(1).click();
    pruefe((await gedrueckt()).length === 0 && (await karten()).length === 3, "Ein zweiter Tipp auf den einzigen gewählten Tag zeigt nicht wieder alle.");

    // Die Datenbank heute: je Art Zahl und Anteil am Gratiskontingent, das
    // Schreiben knapp (gold), darunter das Lesen je Tag mit der Grenze – der
    // Tag über der Grenze rot. Gefragt mit dem ID-Token des Admins.
    const db = await seite.evaluate(() => {
      const k = document.querySelector(".adm-aktiv-db");
      return {
        zuerst: k?.parentElement?.firstElementChild === k,
        reihen: [...k.querySelectorAll(".adm-db-reihe")].map((r) => `${r.className.replace("adm-db-reihe", "").trim() || "-"}|${r.innerText.replace(/\s+/g, " ").trim()}`),
        saeulen: k.querySelectorAll(".adm-db-saeule").length,
        heute: k.querySelectorAll(".adm-db-saeule.ist-heute").length,
        drueber: [...k.querySelectorAll(".adm-db-saeule")].findIndex((x) => x.classList.contains("ist-drueber")),
        linie: k.querySelector(".adm-db-linie")?.innerText || "",
        tipp: k.querySelector(".adm-db-tipp")?.textContent || "",
        warnung: k.querySelectorAll(".adm-db-warnung").length,
        text: k.innerText.replace(/\s+/g, " "),
      };
    });
    pruefe(db.zuerst && JSON.stringify(db.reihen) === JSON.stringify(["-|Lesen 27’461 55 %", "ist-knapp|Schreiben 17’000 85 %", "-|Löschen 12 0 %"])
      && db.saeulen === 14 && db.heute === 1 && db.drueber === 12 && /50’000 gratis/.test(db.linie) && db.warnung === 0
      && /^Heute: 27’461 gelesen · 17’000 geschrieben · 12 gelöscht$/.test(db.tipp) && /Gezählt seit .* neu ab /.test(db.text) && /Stand 20:40/.test(db.text),
      `Der Kasten «Datenbank heute» steht nicht so da: ${JSON.stringify(db)}`);
    pruefe(dbGefragt.length === 1 && dbGefragt[0] === "Bearer id-token-des-admins", `Die Nutzung wurde nicht einmal mit dem ID-Token gefragt: ${JSON.stringify(dbGefragt)}`);
    await seite.locator(".adm-db-saeule").nth(12).hover();
    pruefe(/^\w\w \d+\.\d+\.: 61’000 gelesen/.test(await seite.locator(".adm-db-tipp").innerText()),
      `Über einer Säule steht nicht, was an dem Tag gelesen wurde: ${await seite.locator(".adm-db-tipp").innerText()}`);
    await seite.mouse.move(5, 5);

    // Ein Tipp auf ein Spiel öffnet sein Fenster, einer auf den Namen die Auswertung.
    await mia.locator(".adm-spieler-spiel").click();
    await seite.waitForSelector(".adm-dash", { timeout: 4000 });
    pruefe(/Turmbau/.test(await text(".adm-dash")), "Ein Tipp auf das Spiel eines Spielers öffnet nicht sein Fenster.");
    await seite.keyboard.press("Escape");
    await seite.waitForSelector(".adm-dash", { state: "detached", timeout: 4000 }).catch(() => {});

    // Live: Mia spielt den Fischteich – vorne mit 20. Die Runde kommt ohne
    // Neuladen dazu, mit einem Rekord, und Mias aufgeklappte Runden bleiben offen.
    await seite.evaluate(() => document.activeElement?.blur());
    await seite.evaluate(({ MIA, JETZT }) => {
      const e = { id: `fishPond_${MIA}`, game: "fishPond", spieler: MIA, name: "Mia", punkte: 20, versuche: 1, spielMs: 30000, erstesMs: JETZT - 1000, updatedAtMs: JETZT - 1000 };
      window.__miniEintraege.set(e.id, e);
      localStorage.setItem("__mini_attrappe", JSON.stringify([...window.__miniEintraege]));
      window.__miniRundenNeu([{ game: "fishPond", spieler: MIA, name: "Mia", nr: 1, punkte: 20, ms: 30000, zeitMs: JETZT - 1000 }]);
    }, { MIA, JETZT });
    await seite.waitForFunction(() => document.querySelectorAll(".adm-spieler.ist-jetzt .adm-spieler-spiel").length === 2, null, { timeout: 4000 }).catch(() => {});
    const nachStrom = await hoch();
    pruefe(await seite.locator(".adm-spieler.ist-jetzt .adm-runde").count() === 5 && /^R Mia 20 .*Rekord in Fischteich · gerade eben$/.test(nachStrom[0] || "")
      && JSON.stringify((await seite.$$eval(".adm-aktiv-gruppe", (g) => g.map((x) => x.querySelectorAll(".adm-aktiv-zahl strong")[1].textContent)))) === JSON.stringify(["5", "10"]),
      `Die neue Runde kam nicht als Strom dazu: ${JSON.stringify(nachStrom)}`);

    // Ein anderes Gerät: Leo spielt, während die Seite zu ist. Beim nächsten
    // Mal wird genau diese eine Runde gelesen – nicht alle der letzten Tage.
    await seite.evaluate(({ LEO, JETZT }) => {
      const r = { id: `fishPond_${LEO}_8`, game: "fishPond", spieler: LEO, name: "Leo", nr: 8, punkte: 13, ms: 40000, zeitMs: JETZT - 5 * 60 * 1000 };
      window.__miniRunden.set(r.id, r);
      localStorage.setItem("__mini_runden_attrappe", JSON.stringify([...window.__miniRunden]));
      const e = window.__miniEintraege.get(`fishPond_${LEO}`);
      window.__miniEintraege.set(e.id, { ...e, versuche: 8, updatedAtMs: r.zeitMs });
      localStorage.setItem("__mini_attrappe", JSON.stringify([...window.__miniEintraege]));
    }, { LEO, JETZT });
    await seite.reload({ waitUntil: "load" });
    await seite.waitForSelector(".adm-aktiv .adm-spieler", { timeout: 8000 });
    const gelesen = await seite.evaluate(() => ({ ab: window.__miniRundenAb || 0, einzeln: window.__miniRundenEinzeln || [] }));
    pruefe(gelesen.ab === 0 && JSON.stringify(gelesen.einzeln) === JSON.stringify([`fishPond_${LEO}_8`]),
      `Beim zweiten Mal wurde mehr gelesen als die eine neue Runde: ${JSON.stringify(gelesen)}`);
    pruefe(await text(".adm-aktiv-lage") === "Mia und Leo spielen gerade" && JSON.stringify(await karten()) === JSON.stringify(["mia:2:5", "leo:1:4", "grosi:1:2"]),
      `Nach dem Neuladen stehen Mia und Leo nicht als «spielen gerade» da: ${await text(".adm-aktiv-lage")} / ${JSON.stringify(await karten())}`);
    // Leo spielte gestern und heute – und steht einmal da, über beide Tage.
    const leo = seite.locator('.adm-spieler[data-wer="leo"]');
    await leo.locator(".adm-spieler-auf").click();
    const leoTage = await leo.locator(".adm-runden-tag").allInnerTexts();
    pruefe(await zeit("leo") === "seit 20:34 · an 2 Tagen" && /spielt gerade/.test(await leo.innerText())
      && JSON.stringify(leoTage) === JSON.stringify(["Heute · 1 Runde · 40 s", "Gestern · 3 Runden · 2 min"]) && await leo.locator(".adm-runde").count() === 4,
      `Leo steht nicht einmal da, über gestern und heute: ${await zeit("leo")} / ${JSON.stringify(leoTage)}`);
    pruefe(dbGefragt.length === 1 && await seite.locator(".adm-aktiv-db .adm-db-reihe").count() === 3,
      `Nach dem Neuladen der Seite wurde die Nutzung neu gefragt, statt sie aus dem Tab zu nehmen: ${dbGefragt.length}`);
    // Auch «Neu laden» liest nur, was dazukam – hier also nichts. Die Nutzung
    // fragt es neu; ist die Function nicht eingerichtet, steht das da.
    dbAntwort = { status: 503, daten: { fehler: "Die Nutzung ist noch nicht eingerichtet: In Netlify fehlen NUTZUNG_KONTO und NUTZUNG_SCHLUESSEL.", einrichten: true } };
    await seite.locator(".adm-kopf button", { hasText: "Neu laden" }).click();
    await seite.waitForSelector(".adm-aktiv .adm-spieler", { timeout: 4000 });
    await seite.waitForTimeout(300);
    const nachNeuLaden = await seite.evaluate(() => ({ ab: window.__miniRundenAb || 0, einzeln: (window.__miniRundenEinzeln || []).length }));
    pruefe(nachNeuLaden.ab === 0 && nachNeuLaden.einzeln === 1 && (await karten()).length === 3,
      `«Neu laden» liest die Runden der letzten Tage noch einmal: ${JSON.stringify(nachNeuLaden)}`);
    await seite.waitForFunction(() => /eingerichtet/.test(document.querySelector(".adm-aktiv-db")?.textContent || ""), null, { timeout: 4000 }).catch(() => {});
    const dbNachher = await text(".adm-aktiv-db");
    pruefe(dbGefragt.length === 2 && /Neuer ging es nicht: Die Nutzung ist noch nicht eingerichtet/.test(dbNachher) && /27’461/.test(dbNachher),
      `Nach «Neu laden» mit einer Function, die nicht eingerichtet ist, stimmt der Kasten nicht: ${dbGefragt.length} / ${dbNachher}`);

    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `In der Aktivität stehen Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Am Handy: nichts ragt hinaus, und die Dauer jeder Runde bleibt stehen.
    await seite.setViewportSize({ width: 360, height: 800 });
    await seite.locator('.adm-spieler.ist-jetzt .adm-spieler-auf[aria-expanded="false"]').first().click().catch(() => {});
    const handy = await seite.evaluate(() => {
      const box = document.querySelector(".adm-aktiv");
      const r = box.getBoundingClientRect();
      const raus = [...box.querySelectorAll("*")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className).slice(0, 5);
      const dauer = [...box.querySelectorAll(".adm-runde-dauer")];
      return { breit: document.documentElement.scrollWidth <= window.innerWidth, raus, dauer: dauer.length > 0 && dauer.every((d) => d.getClientRects().length > 0 && d.getBoundingClientRect().right <= r.right + 1) };
    });
    pruefe(handy.breit && handy.raus.length === 0 && handy.dauer, `Am Handy ragt die Aktivität hinaus, oder die Dauer der Runden fehlt: ${JSON.stringify(handy)}`);
    pruefe(fehlerHier.length === 0, `Die Aktivität im Adminbereich hat sich beschwert – ${fehlerHier.join(" / ")}`);
    await kontext.close();
  }

  {
    const kontext = await browser.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: "block" });
    const seite = await kontext.newPage();
    const fehlerHier = [];
    seite.on("pageerror", (fehler) => fehlerHier.push(String(fehler.message || fehler)));
    seite.on("console", (n) => { if (n.type() === "error") fehlerHier.push(n.text()); });
    await seite.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await seite.route("https://www.gstatic.com/firebasejs/**", (route) => {
      if (route.request().url().includes("auth-compat")) {
        return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: `
          window.firebase = window.firebase || {};
          window.firebase.auth = function () {
            return {
              getRedirectResult: async () => null,
              isSignInWithEmailLink: () => false,
              onAuthStateChanged: (fn) => fn({ email: "alain.sc2@gmail.com", emailVerified: true }),
              signOut: async () => {},
            };
          };
          window.firebase.auth.GoogleAuthProvider = function () {};
        ` });
      }
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* in der Prüfung nicht gebraucht */" });
    });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__ansehen")) return;
      sessionStorage.setItem("__ansehen", "1");
      const eintrag = (spiel, id, name, punkte) => [`${spiel}_${id}`, { id: `${spiel}_${id}`, game: spiel, spieler: id, name, punkte, versuche: 3, spielMs: 60000, updatedAtMs: 1000 }];
      localStorage.setItem("__mini_attrappe", JSON.stringify([
        eintrag("towerStack", "mini_leoleoleoleo", "Leo", 90),
        eintrag("towerStack", "mini_idaidaidaida", "Ida", 60),
        eintrag("towerStack", "mini_noranoranora", "Nora", 50),
        eintrag("fishPond", "mini_leoleoleoleo", "Leo", 12),
      ]));
      // Leo hat den Lauf zu seinem Rekord, Ida nur einen früheren (40 statt
      // 60), Nora keinen.
      const bahn = JSON.stringify({ v: 3, s: 7, e: 900, z: { t: [0, 400], c: [0, 1], p: [0, 0] } });
      localStorage.setItem("__mini_geister_attrappe", JSON.stringify([
        ["towerStack_mini_leoleoleoleo", { game: "towerStack", spieler: "mini_leoleoleoleo", name: "Leo", punkte: 90, level: "z1", bahn }],
        ["towerStack_mini_idaidaidaida", { game: "towerStack", spieler: "mini_idaidaidaida", name: "Ida", punkte: 40, level: "z1", bahn }],
      ]));
    });
    await seite.goto(`${BASIS}/admin`, { waitUntil: "load" });
    await seite.waitForSelector(".adm-seite > .adm-klapp", { timeout: 8000 });
    await bereichAuf(seite, "spiele");
    await seite.locator("#adm-spiele .adm-wahl", { hasText: "Turmbau" }).locator(".adm-wahl-feld").click();
    const turm = seite.locator(".adm-dash.adm-dash-spiel");
    await turm.locator(".adm-ansehen").first().waitFor({ timeout: 4000 }).catch(() => {});
    const liste = await turm.evaluate((k) => ({
      oben: [...k.querySelectorAll(".adm-dash-marken button")].map((b) => b.textContent.trim()),
      zeilen: Object.fromEntries([...k.querySelectorAll(".adm-bestenliste tbody tr")].map((tr) => {
        const knopf = tr.querySelector(".adm-ansehen");
        return [tr.querySelector(".adm-person")?.textContent, knopf ? { frueher: knopf.classList.contains("ist-frueher"), sagt: knopf.getAttribute("aria-label") } : null];
      })),
      hinweis: !k.querySelector(".adm-lauf-hinweis")?.hidden,
      ueber: (() => { const w = k.querySelector(".adm-bestenliste").closest(".adm-tabelle-wirt"); return w.scrollWidth - w.clientWidth; })(),
    }));
    pruefe(liste.oben.includes("▶ Spielen") && liste.oben.includes("▶ Rekord ansehen"), `Oben im Fenster des Turmbaus fehlt «▶ Rekord ansehen»: ${JSON.stringify(liste.oben)}`);
    pruefe(liste.zeilen.Leo && !liste.zeilen.Leo.frueher && /Leo.*90 Blöcke/.test(liste.zeilen.Leo.sagt), `Bei Leo fehlt das ▶ zu seinem Rekord: ${JSON.stringify(liste.zeilen.Leo)}`);
    pruefe(liste.zeilen.Ida?.frueher && /früheren Lauf.*40 Blöcke/.test(liste.zeilen.Ida.sagt), `Bei Ida sagt das ▶ nicht, dass es nur ein früherer Lauf ist: ${JSON.stringify(liste.zeilen.Ida)}`);
    pruefe(liste.zeilen.Nora === null, "Bei Nora steht ein ▶, obwohl es von ihr keinen Lauf gibt.");
    pruefe(liste.hinweis, "Unter der Bestenliste steht nicht, dass nur der beste Lauf aufgezeichnet wird.");
    pruefe(liste.ueber <= 0, `Mit dem ▶ ist die Bestenliste ${liste.ueber} px breiter als das Fenster.`);

    // ▶ öffnet den Lauf über dem Adminbereich; «Beenden» macht nur dieses Fenster zu.
    await turm.locator("tr", { hasText: "Leo" }).locator(".adm-ansehen").click();
    await seite.waitForSelector(".adm-spiel iframe", { timeout: 4000 });
    const adresse = await seite.getAttribute(".adm-spiel iframe", "src");
    pruefe(adresse === "/turmbau?zuschauen=mini_leoleoleoleo&von=admin", `Das ▶ öffnet ${adresse} statt /turmbau?zuschauen=mini_leoleoleoleo&von=admin.`);
    const imSpiel = seite.frameLocator(".adm-spiel iframe");
    await imSpiel.locator(".gz-titel", { hasText: "Leo" }).waitFor({ timeout: 8000 }).catch(() => {});
    pruefe(/Leo · 90/.test(await imSpiel.locator(".gz-titel").textContent().catch(() => "")), "Im Fenster läuft nicht der Lauf von Leo.");
    await imSpiel.locator(".gz-zu").click();
    await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.locator(".adm-spiel").count() === 0 && await turm.count() === 1,
      "«Beenden» macht beim Anschauen aus dem Adminbereich nicht (nur) das Fenster des Laufs zu.");
    // Bis zum Schluss: «Zurück» auf der Tafel macht ebenso zu.
    await turm.locator(".adm-dash-marken .adm-ansehen").click();
    const imSpiel2 = seite.frameLocator(".adm-spiel iframe");
    await imSpiel2.locator(".gz-zurueck").waitFor({ timeout: 12000 }).catch(() => {});
    if (await imSpiel2.locator(".gz-zurueck").count()) await imSpiel2.locator(".gz-zurueck").click();
    await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.locator(".adm-spiel").count() === 0, "«Zurück» am Schluss des Laufs macht das Fenster nicht zu.");
    // Und der Weg oben links im Spiel.
    await turm.locator(".adm-dash-marken .adm-ansehen").click();
    const imSpiel3 = seite.frameLocator(".adm-spiel iframe");
    await imSpiel3.locator(".cm-bar-left a").first().click({ timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.locator(".adm-spiel").count() === 0 && seite.url().endsWith("/admin"),
      "Der Weg oben links macht beim Anschauen aus dem Adminbereich das Fenster nicht zu.");
    const lager = await seite.evaluate(() => ({ eintraege: window.__miniEintraege.size, laeufe: window.__miniGeister.size, runden: window.__miniRunden?.size || 0 }));
    pruefe(lager.eintraege === 4 && lager.laeufe === 2 && lager.runden === 0, `Beim Anschauen ist etwas gezählt oder gespeichert worden: ${JSON.stringify(lager)}`);

    // Die Auswertung von Leo: «Je Spiel» mit ▶ beim Turmbau, nicht beim Fischteich.
    // Neu geöffnet ist «Je Spiel» zugeklappt (admin.js, dashTeil, seit #212) –
    // erst aufklappen; im Titel steht neben dem Namen die Zahl der Spiele.
    await turm.locator(".adm-person", { hasText: "Leo" }).click();
    const dash = seite.locator(".adm-dash");
    const jeSpielKnopf = dash.locator(".adm-dash-klapp > .adm-klapp-titel .adm-klapp-knopf", { hasText: "Je Spiel" });
    await jeSpielKnopf.waitFor({ timeout: 4000 }).catch(() => {});
    if (await jeSpielKnopf.getAttribute("aria-expanded").catch(() => null) !== "true") await jeSpielKnopf.click({ timeout: 4000 }).catch(() => {});
    await dash.locator(".adm-ansehen").first().waitFor({ state: "visible", timeout: 4000 }).catch(() => {});
    const jeSpiel = await dash.evaluate((k) => {
      const teil = [...k.querySelectorAll("section")].find((s) => (s.querySelector(".adm-klapp-name") || s.querySelector("h3"))?.textContent === "Je Spiel");
      return Object.fromEntries([...(teil?.querySelectorAll("tbody tr") || [])].map((tr) => [tr.querySelector("td")?.innerText.trim(), tr.querySelectorAll(".adm-ansehen").length]));
    });
    pruefe(jeSpiel.Turmbau === 1 && jeSpiel.Fischteich === 0, `In «Je Spiel» steht das ▶ nicht genau beim Turmbau: ${JSON.stringify(jeSpiel)}`);
    await dash.locator(".adm-ansehen").first().click({ timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".adm-spiel iframe", { timeout: 4000 }).catch(() => {});
    pruefe(await seite.getAttribute(".adm-spiel iframe", "src", { timeout: 1000 }).catch(() => null) === "/turmbau?zuschauen=mini_leoleoleoleo&von=admin", "Das ▶ in «Je Spiel» öffnet nicht den Lauf von Leo.");
    await seite.frameLocator(".adm-spiel iframe").locator(".gz-zu").click({ timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => !document.querySelector(".adm-spiel"), null, { timeout: 3000 }).catch(() => {});
    pruefe(await seite.locator(".adm-spiel").count() === 0 && await dash.count() === 1, "Nach «Beenden» steht die Auswertung nicht mehr da.");
    pruefe(fehlerHier.length === 0, `Beim Anschauen aus dem Adminbereich hat sich der Browser beschwert – ${fehlerHier.join(" / ")}`);
    await kontext.close();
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
