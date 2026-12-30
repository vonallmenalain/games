/*
 * Nimmt die Sätze der Spiele zu viert auf: bilder/vier/s-<id>.mp3 (der Rahmen,
 * vier-kern.js, SAETZE) und bilder/<seite>/s-<id>.mp3 (saetze in
 * <seite>-logik.js). Nur was neu ist oder sich geändert hat – welcher Satz in
 * welcher Aufnahme steckt, merkt sich stimme.json daneben (scripts/pruefen.mjs
 * vergleicht).
 *
 *   GOOGLE_TTS_API_KEY=… node scripts/vier-stimme.mjs [vier | vierhufe | …]
 *
 * Der Schlüssel kommt nur aus der Umgebung und steht nie im Repository.
 * Immer ganze Sätze ab drei Wörtern: Ein einzelnes Wort nuschelt diese Stimme.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { ZWEI } from "./seiten-bauen.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ERZAEHLT = ["Sulafat", 0.98];

// Lädt den Kern und das Spiel ohne Bild – so rechnen Node und Browser gleich.
export function logikLaden(seite) {
  const kasten = vm.createContext({ window: {}, console });
  vm.runInContext(readFileSync(path.join(WURZEL, "vier-kern.js"), "utf8"), kasten, { filename: "vier-kern.js" });
  if (seite && seite !== "vier") vm.runInContext(readFileSync(path.join(WURZEL, `${seite}-logik.js`), "utf8"), kasten, { filename: `${seite}-logik.js` });
  return { K: kasten.window.LernappVierKern, L: kasten.window.LernappVierLogik };
}
// Alle Sätze eines Ordners: id → { text, name, tempo, kennung }.
export function saetzeVon(seite) {
  const { K, L } = logikLaden(seite);
  const liste = seite === "vier" ? K.SAETZE : L.saetze || {};
  const stimmen = { erzaehlt: ERZAEHLT, ...(L?.stimmen || {}) };
  return Object.fromEntries(Object.entries(liste).map(([id, s]) => {
    const [wer, text] = Array.isArray(s) ? s : ["erzaehlt", s];
    if (!stimmen[wer]) throw new Error(`${seite}: Die Stimme «${wer}» gibt es nicht (${id})`);
    const [stimme, tempo] = stimmen[wer];
    const name = `de-DE-Chirp3-HD-${stimme}`;
    return [id, { text, name, tempo, kennung: createHash("sha1").update(`${name}|${tempo}|${text}`).digest("hex").slice(0, 12) }];
  }));
}
export const VIER_SEITEN = ["vier", ...ZWEI.filter((z) => z.vier).map((z) => z.seite)];
// Was fehlt oder nicht mehr stimmt (für scripts/pruefen.mjs).
export function stimmeOffen(seite) {
  const ordner = path.join(WURZEL, "bilder", seite);
  const alt = existsSync(path.join(ordner, "stimme.json")) ? JSON.parse(readFileSync(path.join(ordner, "stimme.json"), "utf8")) : {};
  const saetze = saetzeVon(seite);
  const fehlt = Object.keys(saetze).filter((id) => alt[id] !== saetze[id].kennung || !existsSync(path.join(ordner, `s-${id}.mp3`)));
  const zuviel = existsSync(ordner) ? readdirSync(ordner).map((f) => /^s-(.+)\.mp3$/.exec(f)?.[1]).filter((id) => id && !saetze[id]) : [];
  return { fehlt, zuviel, zahl: Object.keys(saetze).length };
}

async function aufnehmen({ text, name, tempo }) {
  for (let versuch = 0; versuch < 8; versuch += 1) {
    const antwort = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({ input: { text }, voice: { languageCode: "de-DE", name }, audioConfig: { audioEncoding: "MP3", sampleRateHertz: 24000, speakingRate: tempo } }),
    });
    if (antwort.ok) return Buffer.from((await antwort.json()).audioContent, "base64");
    if (![429, 500, 503].includes(antwort.status)) throw new Error(`Google antwortet ${antwort.status}: ${(await antwort.text()).slice(0, 200)}`);
    await new Promise((ok) => { setTimeout(ok, 5000 * (versuch + 1)); });
  }
  throw new Error("Google ist gerade ausgelastet – später nochmals.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.GOOGLE_TTS_API_KEY) { console.error("GOOGLE_TTS_API_KEY fehlt."); process.exit(1); }
  for (const seite of process.argv.slice(2).length ? process.argv.slice(2) : VIER_SEITEN) {
    const ordner = path.join(WURZEL, "bilder", seite);
    const liste = path.join(ordner, "stimme.json");
    const saetze = saetzeVon(seite);
    const { fehlt, zuviel } = stimmeOffen(seite);
    const alt = existsSync(liste) ? JSON.parse(readFileSync(liste, "utf8")) : {};
    const merken = () => writeFileSync(liste, `${JSON.stringify(Object.fromEntries(Object.keys(saetze).filter((id) => alt[id]).map((id) => [id, alt[id]])), null, 1)}\n`);
    const offen = [...fehlt];
    offen.forEach((id) => { delete alt[id]; });
    let zeichen = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (offen.length) {
        const id = offen.shift();
        writeFileSync(path.join(ordner, `s-${id}.mp3`), await aufnehmen(saetze[id]));
        zeichen += saetze[id].text.length;
        alt[id] = saetze[id].kennung;
        merken();
      }
    }));
    merken();
    for (const id of zuviel) rmSync(path.join(ordner, `s-${id}.mp3`));
    console.log(`${seite}: ${Object.keys(saetze).length} Sätze, ${fehlt.length} neu aufgenommen (${zeichen} Zeichen).`);
  }
}
