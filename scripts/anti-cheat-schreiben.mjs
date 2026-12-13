/*
 * anti-cheat-schreiben.mjs – Den Bericht der Anti-Cheat-Analyse in die
 * Datenbank bringen, und Läufe löschen.
 * ---------------------------------------------------------------------------
 * Die Analyse läuft in Claude Code (scripts/anti-cheat.mjs), von Hand, etwa
 * einmal die Woche. Ihr Bericht nennt Namen und steht deshalb nirgends im
 * Repository – das ist öffentlich. Er geht als Eingabe des Workflows
 * .github/workflows/anti-cheat.yml (workflow_dispatch) hinaus, und dieses
 * Skript schreibt ihn mit dem Dienstkonto nach antiCheat/bericht, an den
 * Regeln vorbei. Lesen darf ihn dort nur der Admin (admin.js, Anti-Cheat).
 *
 * Gelesen wird die Eingabe aus der Datei des Ereignisses (GITHUB_EVENT_PATH),
 * nicht aus einer Umgebungsvariablen oder der Befehlszeile: Was im Protokoll
 * eines Schritts steht, kann jeder lesen, der das Repository lesen kann. Ins
 * Protokoll schreibt dieses Skript nur Zahlen, nie einen Namen.
 *
 * Jeder Bericht bleibt auch im Archiv stehen: antiCheatBerichte/<zeitMs>,
 * ohne die Löschungen. Dort holt ihn der Admin, wenn er «Frühere Berichte»
 * aufmacht. Der Bericht, der ersetzt wird, kommt mit, falls er noch nicht
 * dort ist (so auch die Berichte von vor dem Archiv).
 *
 *   bericht    der Bericht als JSON (siehe pruefeBericht), oder leer
 *   loeschen   leer: nichts; "analyse": alle Läufe bis zum Stand des
 *              Berichts (bisMs); "alle"; oder eine Zahl: älter als so viele
 *              Tage. Jeder Lauf kostet einen Lese- und einen Löschvorgang.
 *
 * Was der Admin im Adminbereich gelöscht hat (geloescht), bleibt beim
 * Ersetzen des Berichts stehen; was hier gelöscht wird, kommt dazu.
 *
 * Lokal, gegen den Firestore-Emulator (FIRESTORE_EMULATOR_HOST):
 *
 *   ADMIN_SDK=<Ordner mit node_modules/firebase-admin> \
 *     node scripts/anti-cheat-schreiben.mjs --bericht bericht.json --loeschen analyse
 *
 * Geprüft wird pruefeBericht in scripts/pruefen.mjs, ohne Netz.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PROJEKT = "games-a0cd4";
export const BERICHT_PFAD = "antiCheat/bericht";
export const ARCHIV = "antiCheatBerichte";
// geprueft: von Hand nachgesehen, und nichts gefunden – etwa, wenn der Admin
// nach jemandem fragt.
export const STUFEN = ["bot", "verdacht", "hinweis", "geprueft"];
const FELDER = ["v", "zeitMs", "vonMs", "bisMs", "laeufe", "zusammenfassung", "befunde", "unauffaellig", "grenzen", "quellen"];
// Die Eingaben eines workflow_dispatch dürfen zusammen 65'535 Zeichen lang
// sein – der Bericht bleibt deutlich darunter.
export const BERICHT_MAX = 60000;
const GELOESCHT_MAX = 10;
const STUECK = 400;
const TAG = 24 * 60 * 60 * 1000;

class Falsch extends Error {}

const istObjekt = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

function text(wert, wo, max, { pflicht = false } = {}) {
  if (wert === undefined || wert === null || wert === "") {
    if (pflicht) throw new Falsch(`${wo} fehlt.`);
    return "";
  }
  if (typeof wert !== "string") throw new Falsch(`${wo} ist kein Text.`);
  const t = wert.trim();
  if (t.length > max) throw new Falsch(`${wo} ist ${t.length} Zeichen lang, erlaubt sind ${max}.`);
  return t;
}

function zahl(wert, wo, { min = 0, max = Number.MAX_SAFE_INTEGER, ganz = true, pflicht = true } = {}) {
  if (wert === undefined || wert === null) {
    if (pflicht) throw new Falsch(`${wo} fehlt.`);
    return undefined;
  }
  if (typeof wert !== "number" || !Number.isFinite(wert) || (ganz && !Number.isInteger(wert))) throw new Falsch(`${wo} ist keine ${ganz ? "ganze " : ""}Zahl.`);
  if (wert < min || wert > max) throw new Falsch(`${wo} liegt nicht zwischen ${min} und ${max}.`);
  return wert;
}

function liste(wert, wo, max, je) {
  if (wert === undefined || wert === null) return [];
  if (!Array.isArray(wert)) throw new Falsch(`${wo} ist keine Liste.`);
  if (wert.length > max) throw new Falsch(`${wo} hat ${wert.length} Einträge, erlaubt sind ${max}.`);
  return wert.map((x, i) => je(x, `${wo}[${i}]`));
}

function nurDiese(objekt, wo, erlaubt) {
  const fremd = Object.keys(objekt).filter((k) => !erlaubt.includes(k));
  if (fremd.length) throw new Falsch(`${wo} kennt ${fremd.map((k) => `«${k}»`).join(", ")} nicht.`);
}

/*
 * Der Bericht, wie ihn scripts/anti-cheat.mjs entwirft und Claude ergänzt:
 *
 *   v               1
 *   zeitMs          wann analysiert wurde
 *   vonMs / bisMs   die Läufe, die dabei waren (zeitMs der Läufe). bisMs ist
 *                   die Grenze für «bis zur Analyse löschen».
 *   laeufe          { anzahl, zeichen }: was zur Zeit der Analyse gespeichert
 *                   war; dazu geprueft, spieler, jeTag (freiwillig)
 *   zusammenfassung ein Satz
 *   befunde         [{ stufe: bot|verdacht|hinweis|geprueft, name,
 *                      spieler: [mini_…], spiele: [id], titel, text,
 *                      belege: [Text] }]
 *   unauffaellig    was geprüft wurde und in Ordnung ist
 *   grenzen         was die Analyse nicht sehen kann
 *   quellen         was gelesen wurde
 *
 * Gibt den Bericht mit genau diesen Feldern zurück – oder wirft, mit dem
 * Grund auf Deutsch.
 */
export function pruefeBericht(roh, { jetzt = Date.now() } = {}) {
  let daten = roh;
  if (typeof roh === "string") {
    if (roh.length > BERICHT_MAX) throw new Falsch(`Der Bericht ist ${roh.length} Zeichen lang, erlaubt sind ${BERICHT_MAX}.`);
    // Nur wo, nicht was: Node zitiert in seiner Meldung ein Stück des
    // Berichts – und das Protokoll ist öffentlich.
    try { daten = JSON.parse(roh); } catch (fehler) {
      const stelle = /position (\d+)/.exec(String(fehler?.message))?.[1];
      throw new Falsch(`Der Bericht ist kein JSON${stelle ? ` (Fehler bei Zeichen ${stelle})` : ""}.`);
    }
  }
  if (!istObjekt(daten)) throw new Falsch("Der Bericht ist kein Objekt.");
  if (JSON.stringify(daten).length > BERICHT_MAX) throw new Falsch(`Der Bericht ist länger als ${BERICHT_MAX} Zeichen.`);
  nurDiese(daten, "Der Bericht", FELDER);
  if (daten.v !== undefined && daten.v !== 1) throw new Falsch(`Den Bericht in Fassung ${JSON.stringify(daten.v)} gibt es nicht (nur 1).`);
  const frueh = Date.UTC(2026, 0, 1);
  const zeitMs = zahl(daten.zeitMs, "zeitMs", { min: frueh, max: jetzt + TAG });
  const vonMs = zahl(daten.vonMs, "vonMs", { min: 0, max: zeitMs + TAG });
  const bisMs = zahl(daten.bisMs, "bisMs", { min: vonMs, max: zeitMs + TAG });
  if (!istObjekt(daten.laeufe)) throw new Falsch("laeufe fehlt (anzahl und zeichen).");
  nurDiese(daten.laeufe, "laeufe", ["anzahl", "zeichen", "geprueft", "spieler", "jeTag"]);
  const laeufe = {
    anzahl: zahl(daten.laeufe.anzahl, "laeufe.anzahl"),
    zeichen: zahl(daten.laeufe.zeichen, "laeufe.zeichen"),
  };
  for (const feld of ["geprueft", "spieler"]) {
    const n = zahl(daten.laeufe[feld], `laeufe.${feld}`, { pflicht: false });
    if (n !== undefined) laeufe[feld] = n;
  }
  const jeTag = zahl(daten.laeufe.jeTag, "laeufe.jeTag", { pflicht: false, ganz: false, max: 1e7 });
  if (jeTag !== undefined) laeufe.jeTag = Math.round(jeTag);

  const befunde = liste(daten.befunde, "befunde", 40, (f, wo) => {
    if (!istObjekt(f)) throw new Falsch(`${wo} ist kein Objekt.`);
    nurDiese(f, wo, ["stufe", "name", "spieler", "spiele", "titel", "text", "belege"]);
    if (!STUFEN.includes(f.stufe)) throw new Falsch(`${wo}.stufe ist ${JSON.stringify(f.stufe)} – erlaubt sind ${STUFEN.join(", ")}.`);
    return {
      stufe: f.stufe,
      name: text(f.name, `${wo}.name`, 40, { pflicht: true }),
      spieler: liste(f.spieler, `${wo}.spieler`, 10, (k, w) => {
        if (typeof k !== "string" || !/^mini_[A-Za-z0-9_-]{8,48}$/.test(k)) throw new Falsch(`${w} ist keine Kennung (mini_…).`);
        return k;
      }),
      spiele: liste(f.spiele, `${wo}.spiele`, 20, (s, w) => {
        if (typeof s !== "string" || !/^[A-Za-z0-9]{1,40}$/.test(s)) throw new Falsch(`${w} ist keine Spiel-ID.`);
        return s;
      }),
      titel: text(f.titel, `${wo}.titel`, 200),
      text: text(f.text, `${wo}.text`, 2000),
      belege: liste(f.belege, `${wo}.belege`, 15, (b, w) => text(b, w, 400, { pflicht: true })),
    };
  });
  return {
    v: 1,
    zeitMs,
    vonMs,
    bisMs,
    laeufe,
    zusammenfassung: text(daten.zusammenfassung, "zusammenfassung", 600),
    befunde,
    unauffaellig: text(daten.unauffaellig, "unauffaellig", 2000),
    grenzen: text(daten.grenzen, "grenzen", 2000),
    quellen: liste(daten.quellen, "quellen", 20, (q, w) => text(q, w, 120, { pflicht: true })),
  };
}

/*
 * Was gelöscht werden soll: "analyse" – bis zum Stand des Berichts; "alle";
 * eine Zahl von 1 bis 365 – älter als so viele Tage. Leer: nichts ("").
 */
export function loeschWahl(wahl) {
  const w = String(wahl ?? "").trim().toLowerCase();
  if (!w || w === "alle" || w === "analyse" || (/^\d{1,3}$/.test(w) && Number(w) >= 1 && Number(w) <= 365)) return w;
  throw new Falsch(`Löschen: «${w.slice(0, 20)}» ist weder leer, «analyse», «alle» noch eine Zahl von Tagen (1–365).`);
}

// Bis wann gelöscht wird (zeitMs der Läufe), oder null für nichts.
export function loeschGrenze(wahl, { bericht = null, jetzt = Date.now() } = {}) {
  const w = loeschWahl(wahl);
  if (!w) return null;
  if (w === "alle") return Number.MAX_SAFE_INTEGER;
  if (w === "analyse") {
    const bis = Number(bericht?.bisMs);
    if (!(bis > 0)) throw new Falsch("«analyse» braucht einen Bericht mit bisMs – es gibt keinen.");
    return bis;
  }
  return jetzt - Number(w) * TAG;
}

// Was von einem Bericht ins Archiv kommt: seine Felder und wann er
// geschrieben wurde – nicht die Löschungen (geloescht), die gehören zu den
// Läufen, nicht zur Analyse. Die ID ist seine Zeit.
export const archivId = (zeitMs) => String(Math.round(Number(zeitMs) || 0));
export function archivFassung(bericht, geschriebenMs) {
  const fassung = {};
  FELDER.forEach((feld) => { if (bericht?.[feld] !== undefined) fassung[feld] = bericht[feld]; });
  fassung.geschriebenMs = Math.round(Number(bericht?.geschriebenMs) || Number(geschriebenMs) || 0);
  return fassung;
}

const zaehle = (befunde) => STUFEN.map((s) => `${befunde.filter((f) => f.stufe === s).length} ${s}`).join(", ");

function holeAdmin() {
  // firebase-admin steht nicht in package.json: Der Workflow installiert es
  // für sich in einen eigenen Ordner (ADMIN_SDK), sonst kämen alle Werkzeuge
  // des Repositorys mit.
  const ort = process.env.ADMIN_SDK ? path.join(path.resolve(process.env.ADMIN_SDK), "von-hier.cjs") : fileURLToPath(import.meta.url);
  const holen = createRequire(ort);
  const { initializeApp, applicationDefault } = holen("firebase-admin/app");
  const { getFirestore } = holen("firebase-admin/firestore");
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: PROJEKT } : { credential: applicationDefault(), projectId: PROJEKT });
  return getFirestore();
}

function eingaben(argv) {
  const ereignis = process.env.GITHUB_EVENT_PATH;
  if (ereignis) {
    const daten = JSON.parse(readFileSync(ereignis, "utf8"));
    return { bericht: String(daten?.inputs?.bericht || ""), loeschen: String(daten?.inputs?.loeschen || "") };
  }
  const wert = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] || "" : "";
  };
  const datei = wert("--bericht");
  return { bericht: datei ? readFileSync(datei, "utf8") : "", loeschen: wert("--loeschen") };
}

// Nur Zahlen – keine Namen, auch in der Zusammenfassung des Laufs nicht.
function zusammenfassen(zeilen) {
  console.log(zeilen.join("\n"));
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  try {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, ["### Anti-Cheat", "", ...zeilen.map((z) => `- ${z}`), ""].join("\n"));
  } catch { /* dann ohne */ }
}

async function los(argv) {
  const { bericht: roh, loeschen } = eingaben(argv);
  if (!roh.trim() && !loeschen.trim()) throw new Falsch("Nichts zu tun: Weder ein Bericht noch etwas zum Löschen.");
  // Beides zuerst prüfen: Ist eines falsch, wird gar nichts geschrieben.
  const neu = roh.trim() ? pruefeBericht(roh) : null;
  const wahl = loeschWahl(loeschen);

  const db = holeAdmin();
  const doc = db.doc(BERICHT_PFAD);
  const zeilen = [];
  const vorher = await doc.get();
  const alt = vorher.exists ? vorher.data() : null;
  let geloescht = Array.isArray(alt?.geloescht) ? alt.geloescht : [];

  if (neu) {
    // Bericht und Archiv in einem: Entweder steht beides, oder nichts.
    const jetzt = Date.now();
    const stapel = db.batch();
    stapel.set(doc, { ...neu, geloescht, geschriebenMs: jetzt });
    stapel.set(db.doc(`${ARCHIV}/${archivId(neu.zeitMs)}`), archivFassung(neu, jetzt));
    let vorigen = false;
    if (Number(alt?.zeitMs) > 0 && archivId(alt.zeitMs) !== archivId(neu.zeitMs)) {
      const ort = db.doc(`${ARCHIV}/${archivId(alt.zeitMs)}`);
      if (!(await ort.get()).exists) {
        stapel.set(ort, archivFassung(alt, alt.zeitMs));
        vorigen = true;
      }
    }
    await stapel.commit();
    zeilen.push(`Bericht geschrieben: ${neu.befunde.length} Befunde (${zaehle(neu.befunde)}), ${neu.laeufe.anzahl} Läufe gespeichert.`);
    zeilen.push(`Im Archiv: der neue Bericht${vorigen ? " und der vorige, der noch fehlte" : ""}.`);
  }

  const bisMs = loeschGrenze(wahl, { bericht: neu || alt });
  if (bisMs !== null) {
    let anzahl = 0;
    for (let runde = 0; runde < 1000; runde += 1) {
      const stand = await db.collection("miniLaeufe").where("zeitMs", "<=", bisMs).select().limit(STUECK).get();
      if (stand.empty) break;
      const stapel = db.batch();
      stand.docs.forEach((d) => stapel.delete(d.ref));
      await stapel.commit();
      anzahl += stand.size;
      if (stand.size < STUECK) break;
    }
    if (anzahl) {
      geloescht = [{ zeitMs: Date.now(), bisMs: Math.min(bisMs, Number.MAX_SAFE_INTEGER), anzahl }, ...geloescht].slice(0, GELOESCHT_MAX);
      await doc.set({ geloescht }, { merge: true });
    }
    zeilen.push(`Läufe gelöscht: ${anzahl} (bis ${bisMs === Number.MAX_SAFE_INTEGER ? "alle" : new Date(bisMs).toISOString()}).`);
  }
  zusammenfassen(zeilen);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  los(process.argv.slice(2)).catch((fehler) => {
    // Ein falscher Bericht sagt, was falsch ist – aber nie, was darin steht.
    console.error(fehler instanceof Falsch ? `::error::${fehler.message}` : `::error::Das ging nicht: ${fehler?.message || fehler}`);
    process.exit(1);
  });
}
