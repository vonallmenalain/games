// Nimmt die Sätze der Einhorninsel auf (einhorninsel-texte.js →
// bilder/einhorninsel/s-<id>.mp3). Nur was neu ist oder sich geändert hat – welcher
// Text in welcher Aufnahme steckt, merkt sich bilder/einhorninsel/stimme.json.
//
//   GOOGLE_TTS_API_KEY=… node scripts/einhorninsel-stimme.mjs
//
// Der Schlüssel kommt nur aus der Umgebung und steht nie im Repository.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORDNER = path.join(WURZEL, "bilder", "einhorninsel");
const LISTE = path.join(ORDNER, "stimme.json");
// Wer spricht: die Erzählerin, Funkel und Lumi, Graumel, die Königin der Nacht.
export const STIMMEN = {
  e: { name: "de-DE-Chirp3-HD-Sulafat", tempo: 0.96 },
  f: { name: "de-DE-Chirp3-HD-Leda", tempo: 1.02 },
  g: { name: "de-DE-Chirp3-HD-Enceladus", tempo: 0.92 },
  k: { name: "de-DE-Chirp3-HD-Gacrux", tempo: 1 },
};

export function texteLesen() {
  const kasten = vm.createContext({ window: {} });
  vm.runInContext(readFileSync(path.join(WURZEL, "einhorninsel-texte.js"), "utf8"), kasten);
  return kasten.window.EinhornTexte;
}
export const kennung = (texte, id) => {
  const s = STIMMEN[texte.wer(id)];
  return createHash("sha1").update(`${s.name}|${s.tempo}|${texte.satz(id)}`).digest("hex").slice(0, 12);
};

async function aufnehmen(text, stimme) {
  for (let versuch = 0; versuch < 8; versuch += 1) {
    const antwort = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({ input: { text }, voice: { languageCode: "de-DE", name: stimme.name }, audioConfig: { audioEncoding: "MP3", sampleRateHertz: 24000, speakingRate: stimme.tempo } }),
    });
    if (antwort.ok) return Buffer.from((await antwort.json()).audioContent, "base64");
    if (![429, 500, 503].includes(antwort.status)) throw new Error(`Google antwortet ${antwort.status}: ${(await antwort.text()).slice(0, 200)}`);
    await new Promise((ok) => setTimeout(ok, 5000 * (versuch + 1)));
  }
  throw new Error("Google ist gerade ausgelastet – später nochmals.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.GOOGLE_TTS_API_KEY) { console.error("GOOGLE_TTS_API_KEY fehlt."); process.exit(1); }
  mkdirSync(ORDNER, { recursive: true });
  const texte = texteLesen();
  const alt = existsSync(LISTE) ? JSON.parse(readFileSync(LISTE, "utf8")) : {};
  const ids = Object.keys(texte.TEXTE);
  const neu = {};
  const offen = [];
  for (const id of ids) {
    const k = kennung(texte, id);
    if (alt[id] === k && existsSync(path.join(ORDNER, `s-${id}.mp3`))) neu[id] = k; else offen.push([id, k]);
  }
  let zeichen = 0;
  const schreiben = () => writeFileSync(LISTE, `${JSON.stringify(Object.fromEntries(ids.filter((i) => neu[i]).map((i) => [i, neu[i]])), null, 1)}\n`);
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (offen.length) {
      const [id, k] = offen.shift();
      const text = texte.satz(id);
      writeFileSync(path.join(ORDNER, `s-${id}.mp3`), await aufnehmen(text, STIMMEN[texte.wer(id)]));
      neu[id] = k;
      zeichen += text.length;
      schreiben();
    }
  }));
  for (const datei of readdirSync(ORDNER)) {
    const id = /^s-(.+)\.mp3$/.exec(datei)?.[1];
    if (id && !texte.TEXTE[id]) rmSync(path.join(ORDNER, datei));
  }
  console.log(`${ids.length} Sätze, ${zeichen} Zeichen neu aufgenommen.`);
}
