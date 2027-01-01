// Nimmt die Sätze von «Himmelmagie» auf (bilder/himmelszauber/s-<id>.mp3).
// Nur was neu ist oder sich geändert hat – welcher Satz in welcher Aufnahme
// steckt, merkt sich bilder/himmelszauber/stimme.json.
//
//   GOOGLE_TTS_API_KEY=… node scripts/himmelszauber-stimme.mjs
//
// Der Schlüssel kommt nur aus der Umgebung und steht nie im Repository.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ORDNER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bilder", "himmelszauber");
const LISTE = path.join(ORDNER, "stimme.json");
const STIMME = { name: "de-DE-Chirp3-HD-Sulafat", tempo: 0.98 };

// Immer ganze Sätze: Ein einzelnes Wort («Eismagie!») nuschelt diese Stimme.
export const SAETZE = {
  start: "Möchtest du allein fliegen? Oder zu zweit, mit zwei Tablets?",
  wer: "Wer möchtest du heute sein? Pegasus? Alihorn? Oder Einhorn?",
  pegasus: "Du bist ein Pegasus!",
  alihorn: "Du bist ein Alihorn, mit Flügeln und mit Horn!",
  einhorn: "Du bist ein Einhorn! Dein Horn zaubert dich in die Luft.",
  magie: "Wähle zwei Magien aus!",
  "m-wasser": "Mit der Wasser-Magie spritzt du Wolken weg!",
  "m-sturm": "Mit der Sturm-Magie bläst du alles weg!",
  "m-feuer": "Mit der Feuer-Magie bringst du Wolken zum Schmelzen!",
  "m-eis": "Mit der Eis-Magie kannst du Steine einfrieren!",
  "m-regenbogen": "Mit der Regenbogenmagie machst du aus Wolken Zuckerwatte!",
  "m-schutz": "Die Schutz-Magie ist immer dabei! Tipp darauf, dann geht sie auf.",
  "z-wasser-1": "Der Wasserstrahl spritzt Wolken weg.",
  "z-wasser-2": "Die Riesenwelle spült Steine weg.",
  "z-wasser-3": "Die Wasserblase beschützt dich.",
  "z-sturm-1": "Der Windstoss bläst Wolken weg.",
  "z-sturm-2": "Der Wirbelwind wirbelt Steine weg.",
  "z-sturm-3": "Mit Rückenwind fliegst du blitzschnell.",
  "z-feuer-1": "Die Sonnenhitze lässt Wolken schmelzen.",
  "z-feuer-2": "Feuerbälle zerschlagen Steine.",
  "z-feuer-3": "Die Feuerflügel beschützen dich.",
  "z-eis-1": "Der Schneezauber macht aus Wolken Schneeflocken.",
  "z-eis-2": "Einfrieren! Dann tun dir Steine nichts mehr.",
  "z-eis-3": "Der Eisschild beschützt dich.",
  "z-regenbogen-1": "Aus Wolken wird Zuckerwatte.",
  "z-regenbogen-2": "Am Regenbogenschild prallt alles ab.",
  "z-regenbogen-3": "Auf der Regenbogenbahn kann dir nichts passieren.",
  los: "Los geht's! Ab in den Himmel!",
  steuern: "Zieh mit dem Finger: nach oben, nach unten, vor und zurück.",
  zauber: "Da ist etwas im Weg! Tipp auf eine Magie und such dir ein Bild aus.",
  wand: "Achtung, eine Wolkenwand! Zaubere sie weg!",
  fels: "Vorsicht, fliegende Felsen!",
  schuetze: "Achtung, dieser Felsen schiesst kleine Knallwolken! Flieg weg, oder wehre sie mit einem Schild ab.",
  knall: "Achtung, diese Wolke explodiert gleich! Flieg schnell weg oder zaubere dir einen Schutz!",
  abgeprallt: "Am Schutz prallt alles ab. Auch die Sterne! Sammeln kannst du nachher wieder.",
  hundert: "Hundert Punkte! Du hast die Stufe geschafft! Möchtest du noch höher hinauf?",
  alle: "Hundert Punkte in der höchsten Stufe! Jetzt gehört der ganze Himmel dir!",
  reiterinnen: "Und im Stall warten die Reiterinnen, die Ritter und eine Ritterin auf dich!",
  "himmel-neu": "Und jetzt darfst du dir im Stall deinen Himmel aussuchen!",
  rekord: "Neuer Rekord! Super geflogen!",
  ende: "Schöner Flug! Noch einmal?",
  // Zu zweit, an zwei Tablets (himmelzweit.js)
  warten: "Super, du bist bereit! Gleich geht es los. Wir warten noch auf das andere Kind.",
  "wo-tablet": "Wo ist das andere Tablet? Wir warten noch ein bisschen.",
  schutz2: "Und wenn es gefährlich wird: Tipp auf den Schutz! Den hast du immer.",
  blase: "Oh, das andere Tier schwebt in einer Blase! Flieg hin und berühre es, dann ist es wieder frei.",
  "blase-ich": "Oh, du schwebst in einer Blase! Flieg zum anderen Tier, dann bist du wieder frei.",
  hundert2: "Zweihundert Punkte zusammen! Ihr habt die Stufe geschafft! Möchtet ihr noch höher hinauf?",
  alle2: "Zweihundert Punkte in der höchsten Stufe! Jetzt gehört euch zwei der ganze Himmel!",
  rekord2: "Neuer Rekord zu zweit! Super geflogen!",
  ende2: "Das war ein schöner Flug zu zweit! Noch einmal?",
  stall: "Willkommen im Stall! Hier machst du dein Tier schön und gibst ihm einen Namen.",
  "zu-reiterin": "Die Reiterinnen und die Ritter kommen, wenn du die erste Stufe geschafft hast.",
  "zu-himmel": "Den Himmel darfst du aussuchen, wenn du die dritte Stufe geschafft hast.",
  "zu-stufe": "Diese Stufe ist noch zu. Hol zuerst hundert Punkte in der Stufe davor!",
  "name-schoen": "Das ist ein wunderschöner Name!",
  "h-0": "Jede Stufe hat ihren eigenen Himmel.",
  "h-1": "Das ist der Morgenhimmel.",
  "h-2": "Das ist der Sommerhimmel.",
  "h-3": "Das ist der Gewitterhimmel.",
  "h-4": "Das ist die Sternennacht.",
  "h-5": "Das ist das Regenbogenreich.",
  "h-6": "Das ist der Mondhimmel.",
  "h-7": "Das ist der Zuckerhimmel.",
  "h-8": "Das ist der Planetenhimmel.",
  // Die Namen zum Antippen im Stall (himmelszauber.js, NAMEN).
  ...Object.fromEntries([
    "Luna", "Stella", "Aurora", "Sternchen", "Mondlicht", "Wölkchen", "Saphir", "Rubina", "Goldi", "Blitz", "Sturmwind",
    "Mia", "Lena", "Ronja", "Emma", "Sofia", "Zoe", "Lilly", "Nora", "Amira", "Johanna", "Valentina",
    "Leo", "Finn", "Noah", "Max", "Emil", "Arthur", "Ben", "Kilian", "Robin", "Siegfried", "Lancelot",
  ].map((n) => [`n-${n.toLowerCase().replace("ö", "oe")}`, `Hallo, ich heisse ${n}!`])),
};
const kennung = (id) => createHash("sha1").update(`${STIMME.name}|${STIMME.tempo}|${SAETZE[id]}`).digest("hex").slice(0, 12);

async function aufnehmen(text) {
  for (let versuch = 0; versuch < 8; versuch += 1) {
    const antwort = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({ input: { text }, voice: { languageCode: "de-DE", name: STIMME.name }, audioConfig: { audioEncoding: "MP3", sampleRateHertz: 24000, speakingRate: STIMME.tempo } }),
    });
    if (antwort.ok) return Buffer.from((await antwort.json()).audioContent, "base64");
    if (![429, 500, 503].includes(antwort.status)) throw new Error(`Google antwortet ${antwort.status}: ${(await antwort.text()).slice(0, 200)}`);
    await new Promise((ok) => { setTimeout(ok, 5000 * (versuch + 1)); });
  }
  throw new Error("Google ist gerade ausgelastet – später nochmals.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.GOOGLE_TTS_API_KEY) { console.error("GOOGLE_TTS_API_KEY fehlt."); process.exit(1); }
  const alt = existsSync(LISTE) ? JSON.parse(readFileSync(LISTE, "utf8")) : {};
  const neu = {};
  let zeichen = 0;
  for (const id of Object.keys(SAETZE)) {
    const datei = path.join(ORDNER, `s-${id}.mp3`);
    if (alt[id] !== kennung(id) || !existsSync(datei)) { writeFileSync(datei, await aufnehmen(SAETZE[id])); zeichen += SAETZE[id].length; }
    neu[id] = kennung(id);
    writeFileSync(LISTE, `${JSON.stringify(neu, null, 1)}\n`);
  }
  for (const datei of readdirSync(ORDNER)) { const id = /^s-(.+)\.mp3$/.exec(datei)?.[1]; if (id && !SAETZE[id]) rmSync(path.join(ORDNER, datei)); }
  console.log(`${Object.keys(SAETZE).length} Sätze, ${zeichen} Zeichen neu aufgenommen.`);
}
