/*
 * Tun die Firestore-Regeln, was sie sagen? Und die der Realtime Database?
 * ---------------------------------------------------------------------------
 * firestore.rules ist die einzige Schranke vor den Daten: Was hier durchgeht,
 * geht in der Datenbank durch. Und Regeln lügen leicht – ein rekursiver
 * Platzhalter, der auf ein Pfadstück mehr passt als gedacht, öffnet still,
 * was drei Zeilen darüber ausdrücklich zu ist.
 *
 * Deshalb wird nicht gelesen, sondern probiert. Der Firestore-Emulator lädt
 * die Regeln, und für jede Rolle wird versucht, was sie darf und was nicht:
 *
 *   Gast    lesen, sich eintragen, weitere Runden zählen, sich umbenennen –
 *           aber nichts kleinrechnen, nichts erfinden, nichts löschen. Im
 *           Turnier: einen Versuch beginnen, sein Ergebnis einmal eintragen,
 *           solange das Turnier läuft und Versuche übrig sind
 *   Admin   dasselbe, und als Einziger löschen und Turniere anlegen
 *
 * Der Emulator nimmt übrigens auch Regeln mit Syntaxfehlern an, ohne zu
 * klagen – er verweigert dann einfach alles. Das fängt dieser Test mit: Die
 * "darf"-Fälle schlagen fehl, und die Ursache steht in firestore-debug.log.
 *
 * Dasselbe für database.rules.json, die Regeln der Realtime Database (für den
 * Live-Modus): wer einen Multiplayer anlegen und steuern darf, und was Spieler
 * ohne Konto dort schreiben dürfen. Sie läuft in ihrem eigenen Emulator;
 * dessen Regeln lädt initializeTestEnvironment aus der Datei, wie die von
 * Firestore.
 *
 * Läuft ohne Netz und ohne Zugangsdaten. Braucht Java (für die Emulatoren) und
 * einmalig `npm install`. Startet die Emulatoren selbst und beendet sie.
 *
 *   npm run test:rules        oder        node scripts/test-rules.mjs
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { pruefeSpielrunde } from "./regeln-spielrunde.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "..");
const PROJEKT = "demo-mini-games-rules";

// ---------------------------------------------------------------------------
// Aussen: den Emulator starten und sich selbst darin noch einmal aufrufen
// ---------------------------------------------------------------------------
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  const java = spawnSync("java", ["-version"], { stdio: "ignore" });
  if (java.error || java.status !== 0) {
    console.error("Java fehlt – ohne Java starten die Emulatoren nicht.");
    console.error("Einmalig einrichten: https://adoptium.net (Temurin 17 oder neuer).");
    process.exit(2);
  }
  const firebase = path.join(WURZEL, "node_modules", ".bin", "firebase");
  if (!existsSync(firebase)) {
    console.error("firebase-tools fehlt – einmalig `npm install` im Wurzelverzeichnis.");
    process.exit(2);
  }
  const innen = `${JSON.stringify(process.execPath)} ${JSON.stringify(fileURLToPath(import.meta.url))}`;
  const lauf = spawnSync(firebase, ["emulators:exec", "--only", "firestore,database", "--project", PROJEKT, innen], {
    cwd: WURZEL,
    stdio: "inherit",
  });
  process.exit(lauf.status ?? 1);
}

// ---------------------------------------------------------------------------
// Innen: die Prüfungen
// ---------------------------------------------------------------------------
const { initializeTestEnvironment } = await import("@firebase/rules-unit-testing");
// Das SDK meldet jede Ablehnung als Fehler auf der Konsole. Hier ist jede
// Ablehnung Absicht – und das Rauschen verdeckte die Befunde.
try { (await import("firebase/firestore")).setLogLevel("silent"); } catch { /* dann eben laut */ }
try { (await import("firebase/app")).setLogLevel("silent"); } catch { /* dann eben laut */ }

if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) {
  console.error("Der Emulator der Realtime Database läuft nicht (FIREBASE_DATABASE_EMULATOR_HOST fehlt).");
  process.exit(2);
}
const rules = readFileSync(path.join(WURZEL, "firestore.rules"), "utf8");
const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
const [dbHost, dbPort] = process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(":");
const env = await initializeTestEnvironment({
  projectId: PROJEKT,
  firestore: { rules, host, port: Number(port) },
  database: { rules: readFileSync(path.join(WURZEL, "database.rules.json"), "utf8"), host: dbHost, port: Number(dbPort) },
});

const befunde = [];
let geprueft = 0;

async function darf(was, tun) {
  geprueft += 1;
  try { await tun(); }
  catch (fehler) { befunde.push(`DARF NICHT, sollte aber: ${was}\n      ${kurz(fehler)}`); }
}
async function darfNicht(was, tun) {
  geprueft += 1;
  try { await tun(); befunde.push(`DARF, sollte aber nicht: ${was}`); }
  catch (fehler) {
    // Nur eine Ablehnung durch die Regeln zählt – ein Netzfehler oder ein
    // Tippfehler im Test wäre auch eine Ausnahme, aber kein Beweis.
    // Die Realtime Database sagt es beim Lesen in Worten: «Permission denied».
    if (!/PERMISSION_DENIED|permission-denied|permission denied|insufficient permissions/i.test(String(fehler))) {
      befunde.push(`Fehler statt Ablehnung: ${was}\n      ${kurz(fehler)}`);
    }
  }
}
const kurz = (f) => String((f && f.message) || f).split("\n")[0].slice(0, 160);

const ADMIN_MAIL = "alain.sc2@gmail.com";
const als = (uid, token) => env.authenticatedContext(uid, token).firestore();
const gast = () => env.unauthenticatedContext().firestore();
const admin = () => als("admin", { email: ADMIN_MAIL, email_verified: true });
const adminOhneVerifikation = () => als("admin2", { email: ADMIN_MAIL, email_verified: false });
// Irgendwer, der sich angemeldet hat. Eine Anmeldung allein macht niemanden
// zum Admin – sonst genügte ein Google-Konto, um die Liste leerzuräumen.
const fremder = () => als("fremd", { email: "fremd@example.com", email_verified: true });

const EINTRAG = "miniScores/towerStack_mini_abcdefghijkl";
const eintrag = (aenderung = {}) => ({
  game: "towerStack",
  spieler: "mini_abcdefghijkl",
  name: "Alain",
  punkte: 17,
  versuche: 1,
  erstesMs: 1,
  updatedAtMs: 1,
  ...aenderung,
});

// --- Anlegen ----------------------------------------------------------------
await darf("Gast liest die Bestenliste", () => gast().collection("miniScores").get());
await darfNicht("Gast legt einen Eintrag unter fremdem Dokumentnamen an", () => gast().doc("miniScores/towerStack_mini_xxxxxxxxxxxx").set(eintrag()));
await darfNicht("Gast legt einen Eintrag ohne Namen an", () => gast().doc(EINTRAG).set(eintrag({ name: "" })));
await darfNicht("Gast legt einen Eintrag mit endlos langem Namen an", () => gast().doc(EINTRAG).set(eintrag({ name: "X".repeat(25) })));
await darfNicht("Gast legt einen Eintrag mit erfundener Kennung an", () => gast().doc("miniScores/towerStack_wer-auch-immer").set(eintrag({ spieler: "wer-auch-immer" })));
await darfNicht("Gast legt einen Eintrag für ein erfundenes Spiel an", () => gast().doc("miniScores/schachweltmeister_mini_abcdefghijkl").set(eintrag({ game: "schachweltmeister" })));
// Entfernte Spiele nehmen nichts mehr an – was dort steht, bleibt lesbar, bis
// der Admin es wegräumt, aber es kommt nichts dazu.
for (const weg of ["missingItem", "goSignal", "shuntYard", "brakePoint", "trackRun", "skiJump"]) {
  await darfNicht(`Gast trägt sich ins entfernte Spiel ${weg} ein`, () => gast().doc(`miniScores/${weg}_mini_abcdefghijkl`).set(eintrag({ game: weg })));
}
await darfNicht("Gast legt einen Eintrag mit unmöglicher Punktzahl an", () => gast().doc(EINTRAG).set(eintrag({ punkte: 99999999 })));
await darfNicht("Gast legt einen Eintrag mit Kommazahl an", () => gast().doc(EINTRAG).set(eintrag({ punkte: 17.5 })));
await darfNicht("Gast schmuggelt ein eigenes Feld in den Eintrag", () => gast().doc(EINTRAG).set(eintrag({ admin: true })));
await darfNicht("Gast legt einen Eintrag mit zweitem Versuch an", () => gast().doc(EINTRAG).set(eintrag({ versuche: 2 })));
await darf("Gast trägt sich in die Bestenliste ein", () => gast().doc(EINTRAG).set(eintrag()));

// --- Weitere Runden ---------------------------------------------------------
await darf("Gast schreibt eine bessere Runde", () => gast().doc(EINTRAG).set({ name: "Alain", punkte: 42, versuche: 2, updatedAtMs: 2 }, { merge: true }));
await darf("Gast zählt eine schlechtere Runde mit", () => gast().doc(EINTRAG).set({ name: "Alain", punkte: 42, versuche: 3, updatedAtMs: 3 }, { merge: true }));
await darf("Gast ändert seinen Namen mit einer Runde", () => gast().doc(EINTRAG).set({ name: "Alain S.", punkte: 42, versuche: 4, updatedAtMs: 4 }, { merge: true }));
await darf("Gast ändert nur seinen Namen, ohne neue Runde", () => gast().doc(EINTRAG).set({ name: "Alain V.", updatedAtMs: 6 }, { merge: true }));
// Mit der Uhr des Servers (updatedAt): Daran sehen die Listen auf den anderen
// Geräten, dass sich der Name geändert hat (cloud.js, schreibeNamen).
{
  const { default: compat } = await import("firebase/compat/app");
  await import("firebase/compat/firestore");
  await darf("Gast ändert nur seinen Namen, mit der Uhr des Servers", () => gast().doc(EINTRAG).set({ name: "Alain W.", updatedAt: compat.firestore.FieldValue.serverTimestamp() }, { merge: true }));
}
await darf("Gast fragt nach dem, was sich seit einem Zeitpunkt geändert hat", async () => {
  const { default: compat } = await import("firebase/compat/app");
  await gast().collection("miniScores").where("updatedAt", ">", compat.firestore.Timestamp.fromMillis(1)).orderBy("updatedAt").limit(10).get();
});
await darfNicht("Gast schmuggelt Punkte in eine Umbenennung", () => gast().doc(EINTRAG).set({ name: "Alain", punkte: 99, updatedAtMs: 7 }, { merge: true }));
await darfNicht("Gast schmuggelt einen Versuch aus einer Umbenennung heraus", () => gast().doc(EINTRAG).set({ name: "Alain", versuche: 3, updatedAtMs: 7 }, { merge: true }));
await darfNicht("Gast rechnet seine Punktzahl klein", () => gast().doc(EINTRAG).set({ name: "Alain", punkte: 3, versuche: 5, updatedAtMs: 5 }, { merge: true }));
await darfNicht("Gast lässt Versuche verschwinden", () => gast().doc(EINTRAG).set({ name: "Alain", punkte: 42, versuche: 1, updatedAtMs: 5 }, { merge: true }));
await darfNicht("Gast schreibt eine Runde ohne neuen Versuch", () => gast().doc(EINTRAG).set({ name: "Alain", punkte: 43, versuche: 4, updatedAtMs: 5 }, { merge: true }));
await darfNicht("Gast schiebt seinen Eintrag in ein anderes Spiel", () => gast().doc(EINTRAG).set({ game: "fishPond", name: "Alain", punkte: 42, versuche: 5, updatedAtMs: 5 }, { merge: true }));
await darfNicht("Gast übernimmt den Eintrag mit einer anderen Kennung", () => gast().doc(EINTRAG).set({ spieler: "mini_zzzzzzzzzzzz", name: "Alain", punkte: 42, versuche: 5, updatedAtMs: 5 }, { merge: true }));

// --- Die Spielzeit ----------------------------------------------------------
// Jede Runde bringt ihre Dauer mit und zählt sie zu spielMs dazu – höchstens
// eine halbe Stunde je Runde, und weniger wird es nie. Der Eintrag oben ist
// noch ohne das Feld angelegt: Es zählt dann als 0.
await darf("Gast zählt die Dauer einer Runde zur Spielzeit", () => gast().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 5, spielMs: 45000, updatedAtMs: 8 }, { merge: true }));
await darf("Gast zählt eine weitere Runde dazu", () => gast().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 6, spielMs: 105000, updatedAtMs: 9 }, { merge: true }));
await darf("Gast schreibt eine Runde ohne Spielzeit (ältere Fassung)", () => gast().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 7, updatedAtMs: 10 }, { merge: true }));
await darfNicht("Gast schreibt sich Stunden in einer Runde gut", () => gast().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 8, spielMs: 105000 + 2 * 3600000, updatedAtMs: 11 }, { merge: true }));
await darfNicht("Gast rechnet seine Spielzeit klein", () => gast().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 8, spielMs: 1000, updatedAtMs: 11 }, { merge: true }));
await darfNicht("Gast schreibt Spielzeit ohne Runde", () => gast().doc(EINTRAG).set({ name: "Alain V.", spielMs: 200000, updatedAtMs: 11 }, { merge: true }));
const ZEIT = "miniScores/towerStack_mini_zeitzeitzeit";
await darfNicht("Gast legt einen Eintrag mit Spielzeit als Text an", () => gast().doc(ZEIT).set(eintrag({ spieler: "mini_zeitzeitzeit", spielMs: "lang" })));
await darfNicht("Gast legt einen Eintrag mit endloser erster Runde an", () => gast().doc(ZEIT).set(eintrag({ spieler: "mini_zeitzeitzeit", spielMs: 2 * 3600000 })));
await darf("Gast legt einen Eintrag mit der Dauer der ersten Runde an", () => gast().doc(ZEIT).set(eintrag({ spieler: "mini_zeitzeitzeit", spielMs: 30000 })));
// Zusammenführen: die Spielzeit aller Geräte auf einmal – das darf nur der Admin.
await darfNicht("Ein angemeldeter Fremder schreibt sich die Spielzeit von Stunden gut", () => fremder().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 9, spielMs: 5 * 3600000, updatedAtMs: 12 }, { merge: true }));
await darf("Admin führt die Spielzeit mehrerer Geräte zusammen", () => admin().doc(EINTRAG).set({ name: "Alain V.", punkte: 42, versuche: 9, spielMs: 5 * 3600000, updatedAtMs: 12 }, { merge: true }));
await darfNicht("Auch der Admin schmuggelt kein eigenes Feld in den Eintrag", () => admin().doc(EINTRAG).set({ admin: true, updatedAtMs: 13 }, { merge: true }));

// --- Aufräumen darf nur der Admin -------------------------------------------
// Dafür, und für nichts anderes, gibt es hier überhaupt eine Anmeldung.
await darfNicht("Gast löscht einen Eintrag", () => gast().doc(EINTRAG).delete());
await darfNicht("Ein angemeldeter Fremder löscht einen Eintrag", () => fremder().doc(EINTRAG).delete());
await darfNicht("Der Admin mit unbestätigter Adresse löscht einen Eintrag", () => adminOhneVerifikation().doc(EINTRAG).delete());
await darf("Admin liest die Bestenliste", () => admin().collection("miniScores").get());
await darf("Admin löscht einen Eintrag", () => admin().doc(EINTRAG).delete());

// --- Welche Spiele offen sind ------------------------------------------------
// Die Liste lesen darf jeder: Ohne sie wüsste die Startseite nicht, was sie
// zeigen soll. Setzen darf sie nur der Admin, und nur mit Spielen, die es gibt.
const LISTE = "config/miniGames";
const spieleListe = (aenderung = {}) => ({ spiele: ["towerStack", "fishPond"], updatedAtMs: 1, ...aenderung });

await darf("Gast liest die Liste der offenen Spiele", () => gast().doc(LISTE).get());
await darfNicht("Gast setzt die Liste", () => gast().doc(LISTE).set(spieleListe()));
await darfNicht("Ein angemeldeter Fremder setzt die Liste", () => fremder().doc(LISTE).set(spieleListe()));
await darfNicht("Der Admin mit unbestätigter Adresse setzt die Liste", () => adminOhneVerifikation().doc(LISTE).set(spieleListe()));
await darfNicht("Admin setzt ein erfundenes Spiel auf die Liste", () => admin().doc(LISTE).set(spieleListe({ spiele: ["schachweltmeister"] })));
await darfNicht("Admin schmuggelt ein Feld in die Liste", () => admin().doc(LISTE).set(spieleListe({ heimlich: true })));
await darfNicht("Admin setzt etwas, das keine Liste ist", () => admin().doc(LISTE).set(spieleListe({ spiele: "alle" })));
await darf("Admin setzt die Liste", () => admin().doc(LISTE).set(spieleListe()));
await darf("Admin macht die Liste leer", () => admin().doc(LISTE).set(spieleListe({ spiele: [] })));
// Die Zahl je Spiel (mini-games.js, TIERS): 1 bis 5 und 8 sind das Tier, die
// anderen heissen «ohne Tier» und sagen den Stand.
await darf("Admin teilt die Spiele in Tiers ein", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 1, fishPond: 3, leafFlow: 2 } })));
// Die Vorgaben des Wochencups: wie viele Spiele eine Woche hat, 1 bis 10.
await darf("Admin gibt dem Wochencup fünf Spiele vor", () => admin().doc(LISTE).set(spieleListe({ wochencup: { anzahl: 5 } })));
await darfNicht("Admin gibt dem Wochencup elf Spiele vor", () => admin().doc(LISTE).set(spieleListe({ wochencup: { anzahl: 11 } })));
await darfNicht("Admin gibt dem Wochencup null Spiele vor", () => admin().doc(LISTE).set(spieleListe({ wochencup: { anzahl: 0 } })));
await darfNicht("Admin schreibt die Zahl der Wochenspiele als Text", () => admin().doc(LISTE).set(spieleListe({ wochencup: { anzahl: "fünf" } })));
await darfNicht("Admin schmuggelt ein Feld in die Vorgaben des Wochencups", () => admin().doc(LISTE).set(spieleListe({ wochencup: { anzahl: 5, preis: 100 } })));
await darfNicht("Gast setzt die Vorgaben des Wochencups", () => gast().doc(LISTE).set(spieleListe({ wochencup: { anzahl: 3 } })));
await darf("Admin teilt Spiele in Tier 4 und 5 ein", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 4, fishPond: 5, leafFlow: 2 } })));
await darfNicht("Admin teilt ein erfundenes Spiel ein", () => admin().doc(LISTE).set(spieleListe({ tiers: { schachweltmeister: 1 } })));
await darf("Admin legt Spiele auf 6 und 7 (Überarbeiten und Löschen?, von früher)", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 6, fishPond: 7, leafFlow: 1 } })));
// Top, das höchste Tier vor Tier 1, ist 8 (seit Dezember 2026).
await darf("Admin legt Spiele in Top (8)", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 8, fishPond: 8, leafFlow: 1 } })));
// Neu, noch ohne Tier, ist 9.
await darf("Admin legt Spiele auf 9 (Neu)", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 9, fishPond: 8, leafFlow: 1 } })));
// Fertig, noch ohne Tier, ist 10.
await darf("Admin legt Spiele auf 10 (Fertig)", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 10, fishPond: 9, leafFlow: 1 } })));
// Testen, Überarbeiten und Löschen?, ohne Tier, sind 11, 12 und 13 (seit
// dem 31. Dezember 2026).
await darf("Admin legt Spiele auf 11, 12 und 13 (Testen, Überarbeiten, Löschen?)", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 11, fishPond: 12, leafFlow: 13 } })));
// 14 hiess am 1. Januar 2027 «Weekly Challenge» und liest sich wie 10.
// Danach ist Schluss.
await darf("Admin legt Spiele auf 14 (von früher)", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 14, fishPond: 8, leafFlow: 1 } })));
await darfNicht("Admin setzt ein Tier 15", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 15 } })));
await darfNicht("Admin setzt ein Tier 0", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 0 } })));
await darfNicht("Admin setzt ein Tier als Text", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: "1" } })));
await darfNicht("Gast teilt die Spiele ein", () => gast().doc(LISTE).set(spieleListe({ tiers: { towerStack: 1 } })));
// Der Stand je Spiel, neben dem Tier (seit dem 1. Januar 2027): was noch zu
// tun ist. Ein freiwilliges Feld – und nur diese fünf Wörter.
await darf("Admin setzt Tier und Stand zusammen", () => admin().doc(LISTE).set(spieleListe({ tiers: { towerStack: 1, fishPond: 9, leafFlow: 11, skiSlalom: 12, planetHop: 13 }, stand: { towerStack: "fertig", fishPond: "neu", leafFlow: "testen", skiSlalom: "arbeit", planetHop: "weg" } })));
await darf("Admin setzt danach nur einen Stand", () => admin().doc(LISTE).set({ stand: { towerStack: "arbeit" }, updatedAtMs: 7 }, { merge: true }));
await darfNicht("Admin erfindet einen Stand", () => admin().doc(LISTE).set(spieleListe({ stand: { towerStack: "super" } })));
await darfNicht("Admin setzt den Stand als Zahl", () => admin().doc(LISTE).set(spieleListe({ stand: { towerStack: 1 } })));
await darfNicht("Admin setzt den Stand als Text statt je Spiel", () => admin().doc(LISTE).set(spieleListe({ stand: "fertig" })));
await darfNicht("Gast setzt einen Stand", () => gast().doc(LISTE).set(spieleListe({ stand: { towerStack: "weg" } })));
// Die Notizen des Admins zu den Spielen (config/miniNotizen): nur für ihn,
// auch zum Lesen – config/miniGames liest dagegen jede Startseite.
{
  const NOTIZEN = "config/miniNotizen";
  const notizen = (aenderung = {}) => ({ notizen: { towerStack: "Steuerung zu schwammig" }, updatedAtMs: 1, ...aenderung });
  await darf("Admin schreibt eine Notiz zu einem Spiel", () => admin().doc(NOTIZEN).set(notizen(), { merge: true }));
  await darf("Admin liest seine Notizen", () => admin().doc(NOTIZEN).get());
  await darf("Admin schreibt Notizen zu allen Spielen, und eine dazu", async () => {
    await admin().doc(NOTIZEN).set(notizen({ notizen: Object.fromEntries(Array.from({ length: 240 }, (_, i) => [`spiel${i}`, "x".repeat(200)])) }));
    await admin().doc(NOTIZEN).set(notizen(), { merge: true });
  });
  await darfNicht("Gast liest die Notizen", () => gast().doc(NOTIZEN).get());
  await darfNicht("Ein angemeldeter Fremder liest die Notizen", () => fremder().doc(NOTIZEN).get());
  await darfNicht("Der Admin mit unbestätigter Adresse liest die Notizen", () => adminOhneVerifikation().doc(NOTIZEN).get());
  await darfNicht("Gast schreibt eine Notiz", () => gast().doc(NOTIZEN).set(notizen()));
  await darfNicht("Ein angemeldeter Fremder schreibt eine Notiz", () => fremder().doc(NOTIZEN).set(notizen()));
  await darfNicht("Admin schmuggelt ein Feld in die Notizen", () => admin().doc(NOTIZEN).set(notizen({ heimlich: true })));
  await darfNicht("Admin schreibt die Notizen als Text", () => admin().doc(NOTIZEN).set(notizen({ notizen: "alles gut" })));
}
// Der Stempel: wann der Admin zuletzt gelöscht oder zusammengeführt hat
// (cloud.js, setzeListenStand). Ein neues, freiwilliges Feld – was vorher
// geschrieben wurde, bleibt gültig.
await darf("Admin setzt den Stempel für die Listen", () => admin().doc(LISTE).set({ listenStandMs: 1764000000000, updatedAtMs: 5 }, { merge: true }));
await darf("Admin setzt die Liste neu, und der Stempel bleibt stehen", () => admin().doc(LISTE).set({ spiele: ["towerStack"], updatedAtMs: 6 }, { merge: true }));
await darfNicht("Admin setzt den Stempel als Text", () => admin().doc(LISTE).set({ listenStandMs: "gestern", updatedAtMs: 5 }, { merge: true }));
await darfNicht("Gast setzt den Stempel für die Listen", () => gast().doc(LISTE).set({ listenStandMs: 1764000000001, updatedAtMs: 5 }, { merge: true }));
// Alle Spiele auf einmal – so schreibt sie der Adminbereich (admin.js,
// vollstaendig). Bis November 2026 liessen die Regeln nur 50 zu, und mit dem
// 51. Spiel scheiterte dort jedes Speichern, auch nur ein Haken.
const ALLE_SPIELE = [...(rules.match(/function miniSpiele\(\) \{\s*let namen = ([\s\S]*?);/)?.[1] || "").matchAll(/"([^"]*)"/g)].map((m) => m[1]).join("").split(",").filter(Boolean);
if (ALLE_SPIELE.length <= 50) befunde.push(`Es gibt nur ${ALLE_SPIELE.length} Spiele – der Fall «mehr als 50» prüft so nichts.`);
await darf(`Admin hakt alle ${ALLE_SPIELE.length} Spiele an und gibt jedem Tier und Stand`, () => admin().doc(LISTE).set(spieleListe({
  spiele: ALLE_SPIELE,
  tiers: Object.fromEntries(ALLE_SPIELE.map((id, i) => [id, (i % 14) + 1])),
  stand: Object.fromEntries(ALLE_SPIELE.map((id, i) => [id, ["neu", "testen", "arbeit", "fertig", "weg"][i % 5]])),
})));
await darf(`Admin ändert danach ein Tier, mit allen ${ALLE_SPIELE.length} im selben Dokument`, () => admin().doc(LISTE).set({ tiers: { [ALLE_SPIELE[0]]: 2 }, updatedAtMs: 5 }, { merge: true }));
// Die Spiele zu zweit auf der Startseite (zweiSpieler): nur solche, die es
// gibt – ohne Bestenliste, darum nicht unter spiele.
await darf("Admin stellt Viererreihe auf die Startseite", () => admin().doc(LISTE).set(spieleListe({ zweiSpieler: ["viererreihe"] })));
await darf("Admin nimmt Viererreihe wieder weg", () => admin().doc(LISTE).set(spieleListe({ zweiSpieler: [] })));
await darf("Admin hakt Viererreihe an, ohne die Liste neu zu schreiben", () => admin().doc(LISTE).set({ zweiSpieler: ["viererreihe"], updatedAtMs: 4 }, { merge: true }));
await darf("Admin stellt alle Spiele zu zweit auf die Startseite", () => admin().doc(LISTE).set(spieleListe({ zweiSpieler: ["viererreihe", "tictactoe", "schiffe", "kaesekaestchen", "muehle", "schach", "paare", "farbcode", "blitzpaar", "schatzkarte", "malen", "wackelturm", "zwillinge", "bohnen", "wolf", "ratetier", "brueckenschlag", "kippen", "rechnen", "leiter", "baumeister", "echo", "kanu", "weichensteller", "raumschiff", "garten", "einhorninsel"] })));
await darfNicht("Admin stellt ein erfundenes Spiel zu zweit auf die Startseite", () => admin().doc(LISTE).set(spieleListe({ zweiSpieler: ["kreiselduell"] })));
await darfNicht("Admin stellt Viererreihe als Spiel mit Bestenliste auf", () => admin().doc(LISTE).set(spieleListe({ spiele: ["viererreihe"] })));
await darfNicht("Admin schreibt die Spiele zu zweit als Text", () => admin().doc(LISTE).set(spieleListe({ zweiSpieler: "viererreihe" })));
await darfNicht("Gast stellt Viererreihe auf die Startseite", () => gast().doc(LISTE).set(spieleListe({ zweiSpieler: ["viererreihe"] })));
// Ein Spiel, das es nicht mehr gibt, in den gespeicherten Tiers (wie der
// Wellenreiter nach seinem Abschied): Mit merge bliebe sein Schlüssel stehen,
// und jedes Speichern – auch nur ein Haken – wird abgelehnt. Fällt er im
// selben Schreiben weg (FieldValue.delete, cloud.js ohneAlteSpiele), geht es.
{
  const { default: compat } = await import("firebase/compat/app");
  await import("firebase/compat/firestore");
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(LISTE).set(spieleListe({ tiers: { towerStack: 1, waveRider: 2 } })));
  await darfNicht("Admin hakt an, solange ein entferntes Spiel in den Tiers steht", () => admin().doc(LISTE).set({ spiele: ["towerStack"], updatedAtMs: 2 }, { merge: true }));
  await darf("Admin hakt an und räumt das entfernte Spiel dabei aus den Tiers", () => admin().doc(LISTE).set({ spiele: ["towerStack"], tiers: { waveRider: compat.firestore.FieldValue.delete() }, updatedAtMs: 2 }, { merge: true }));
  await darf("Danach geht ein Haken wieder ohne Weiteres", () => admin().doc(LISTE).set({ spiele: ["towerStack", "fishPond"], updatedAtMs: 3 }, { merge: true }));
}
await darfNicht("Gast legt eine zweite Konfiguration an", () => gast().doc("config/irgendwas").set({ a: 1 }));
await darfNicht("Admin legt eine zweite Konfiguration an", () => admin().doc("config/irgendwas").set({ a: 1 }));

// --- Die Geister -------------------------------------------------------------
// Eine Aufzeichnung eines Laufs, die neben dem nächsten noch einmal abgespielt
// wird. Dieselben Fragen wie bei der Bestenliste, dazu zwei eigene: Die
// Aufzeichnung darf nicht beliebig gross werden, und ein schwacher Lauf darf
// den guten nicht ersetzen.
const GEIST = "miniGeister/towerStack_mini_abcdefghijkl";
const geist = (aenderung = {}) => ({
  game: "towerStack",
  spieler: "mini_abcdefghijkl",
  name: "Alain",
  punkte: 500,
  level: "v1",
  bahn: "AAECAwQFBgc=",
  updatedAtMs: 1,
  ...aenderung,
});

await darf("Gast liest die Geister", () => gast().collection("miniGeister").get());
await darfNicht("Gast legt einen Geist unter fremdem Dokumentnamen an", () => gast().doc("miniGeister/towerStack_mini_xxxxxxxxxxxx").set(geist()));
await darfNicht("Gast legt einen Geist für ein erfundenes Spiel an", () => gast().doc("miniGeister/schachweltmeister_mini_abcdefghijkl").set(geist({ game: "schachweltmeister" })));
await darfNicht("Gast legt einen Geist mit erfundener Kennung an", () => gast().doc("miniGeister/towerStack_wer-auch-immer").set(geist({ spieler: "wer-auch-immer" })));
await darfNicht("Gast legt einen Geist ohne Aufzeichnung an", () => gast().doc(GEIST).set(geist({ bahn: "" })));
await darfNicht("Gast legt einen Geist mit endloser Aufzeichnung an", () => gast().doc(GEIST).set(geist({ bahn: "A".repeat(12001) })));
await darfNicht("Gast legt einen Geist ohne Level an", () => gast().doc(GEIST).set(geist({ level: "" })));
await darfNicht("Gast schmuggelt ein eigenes Feld in den Geist", () => gast().doc(GEIST).set(geist({ heimlich: true })));
await darfNicht("Gast legt einen Geist ohne Punkte an", () => { const g = geist(); delete g.punkte; return gast().doc(GEIST).set(g); });
await darf("Gast legt seinen Geist an", () => gast().doc(GEIST).set(geist()));
await darf("Gast ersetzt seinen Geist durch einen besseren Lauf", () => gast().doc(GEIST).set(geist({ punkte: 640, bahn: "CQoLDA0ODxA=", updatedAtMs: 2 })));
await darfNicht("Gast ersetzt seinen Geist durch einen schwächeren Lauf", () => gast().doc(GEIST).set(geist({ punkte: 100, updatedAtMs: 3 })));
await darfNicht("Gast schiebt seinen Geist in ein anderes Spiel", () => gast().doc(GEIST).set(geist({ game: "fishPond", punkte: 999, updatedAtMs: 4 })));
await darfNicht("Gast löscht einen Geist", () => gast().doc(GEIST).delete());
await darfNicht("Ein angemeldeter Fremder löscht einen Geist", () => fremder().doc(GEIST).delete());
await darf("Admin löscht einen Geist", () => admin().doc(GEIST).delete());

// --- Das Rundenprotokoll -----------------------------------------------------
// Jede Runde, die in miniScores zählt, steht zusätzlich als eigenes Dokument
// da (miniRunden) – im selben Schreiben wie ihr Eintrag, und nur dann. Lesen
// und löschen darf es nur der Admin, ändern niemand.
{
  const WER = "mini_rundenprotokoll";
  const EINTRAG_R = `miniScores/towerStack_${WER}`;
  const RUNDE = (nr) => `miniRunden/towerStack_${WER}_${nr}`;
  const runde = (nr, aenderung = {}) => ({
    game: "towerStack", spieler: WER, name: "Rita", nr, punkte: 10, ms: 30000, zeitMs: Date.now(), ...aenderung,
  });
  const ersterEintrag = (aenderung = {}) => ({
    game: "towerStack", spieler: WER, name: "Rita", punkte: 10, versuche: 1, erstesMs: 1, spielMs: 30000, updatedAtMs: 1, ...aenderung,
  });
  // Eintrag und Runde in einem Zug – so, wie cloud.js in der Transaktion
  // schreibt. Weitere Runden mit merge, wie dort.
  const zusammen = (db, eintrag, runden, { merge = false } = {}) => {
    const stapel = db.batch();
    if (eintrag) {
      if (merge) stapel.set(db.doc(EINTRAG_R), eintrag, { merge: true });
      else stapel.set(db.doc(EINTRAG_R), eintrag);
    }
    runden.forEach(([pfad, daten]) => stapel.set(db.doc(pfad), daten));
    return stapel.commit();
  };

  await darfNicht("Gast legt eine Runde an, die in keinem Eintrag zählt", () => gast().doc(RUNDE(1)).set(runde(1)));
  await darfNicht("Gast legt eine Runde unter falschem Namen an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(2), runde(1)]]));
  await darfNicht("Gast schmuggelt ein Feld in die Runde", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { heimlich: true })]]));
  await darfNicht("Gast legt eine Runde mit der Uhrzeit von gestern an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { zeitMs: Date.now() - 24 * 3600000 })]]));
  await darfNicht("Gast legt eine Runde aus der Zukunft an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { zeitMs: Date.now() + 3600000 })]]));
  await darfNicht("Gast legt eine Runde mit Uhrzeit als Text an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { zeitMs: String(Date.now()) })]]));
  await darfNicht("Gast legt eine Runde an, die länger dauert als ihr Eintrag wächst", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { ms: 90000 })]]));
  await darfNicht("Gast legt eine endlose Runde an", () => zusammen(gast(), ersterEintrag({ spielMs: 2 * 3600000 }), [[RUNDE(1), runde(1, { ms: 2 * 3600000 })]]));
  await darfNicht("Gast legt eine Runde mit mehr Punkten als der Eintrag an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { punkte: 99 })]]));
  await darfNicht("Gast legt eine Runde unter anderem Namen als der Eintrag an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { name: "Jemand" })]]));
  await darfNicht("Gast legt eine Runde mit erfundener Herkunft an", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1, { quelle: "admin" })]]));
  await darfNicht("Gast legt eine Runde für ein erfundenes Spiel an", () => gast().doc(`miniRunden/schachweltmeister_${WER}_1`).set(runde(1, { game: "schachweltmeister" })));
  await darf("Gast trägt sich mit seiner ersten Runde ein", () => zusammen(gast(), ersterEintrag(), [[RUNDE(1), runde(1)]]));
  await darfNicht("Gast legt dieselbe Runde ein zweites Mal an", () => gast().doc(RUNDE(1)).set(runde(1, { punkte: 5 })));
  await darfNicht("Gast legt die nächste Runde an, ohne dass der Eintrag wächst", () => gast().doc(RUNDE(2)).set(runde(2)));
  await darf("Gast zählt die zweite Runde, aus einem Turnier", () => zusammen(gast(),
    { name: "Rita", punkte: 12, versuche: 2, spielMs: 75000, updatedAtMs: 2 },
    [[RUNDE(2), runde(2, { punkte: 12, ms: 45000, quelle: "turnier" })]], { merge: true }));
  await darf("Gast zählt eine schwächere dritte Runde, aus einem Multiplayer", () => zusammen(gast(),
    { name: "Rita", punkte: 12, versuche: 3, spielMs: 95000, updatedAtMs: 3 },
    [[RUNDE(3), runde(3, { punkte: 4, ms: 20000, quelle: "live" })]], { merge: true }));
  await darfNicht("Gast schreibt zwei Runden zu einem einzigen Versuch", () => zusammen(gast(),
    { name: "Rita", punkte: 12, versuche: 4, spielMs: 95000, updatedAtMs: 4 },
    [[RUNDE(4), runde(4, { ms: 0 })], [RUNDE(5), runde(5, { ms: 0 })]], { merge: true }));
  await darfNicht("Gast überspringt eine Nummer", () => zusammen(gast(),
    { name: "Rita", punkte: 12, versuche: 4, spielMs: 95000, updatedAtMs: 4 },
    [[RUNDE(5), runde(5, { ms: 0 })]], { merge: true }));
  await darf("Ohne Runde zählt eine Runde wie bisher (ältere Fassung)", () => gast().doc(EINTRAG_R).set({ name: "Rita", punkte: 12, versuche: 4, spielMs: 95000, updatedAtMs: 4 }, { merge: true }));
  await darfNicht("Gast ändert eine Runde", () => gast().doc(RUNDE(2)).set({ punkte: 999 }, { merge: true }));
  await darfNicht("Auch der Admin ändert keine Runde", () => admin().doc(RUNDE(2)).set({ punkte: 999 }, { merge: true }));
  await darfNicht("Gast liest das Rundenprotokoll", () => gast().collection("miniRunden").get());
  await darfNicht("Gast liest eine einzelne Runde", () => gast().doc(RUNDE(1)).get());
  await darfNicht("Ein angemeldeter Fremder liest das Rundenprotokoll", () => fremder().collection("miniRunden").get());
  await darfNicht("Der Admin mit unbestätigter Adresse liest das Rundenprotokoll", () => adminOhneVerifikation().collection("miniRunden").get());
  await darf("Admin liest die Runden eines Zeitraums", async () => {
    const stand = await admin().collection("miniRunden").where("zeitMs", ">=", Date.now() - 3600000).where("zeitMs", "<=", Date.now() + 3600000).orderBy("zeitMs").get();
    if (stand.size !== 3) throw new Error(`${stand.size} Runden statt 3`);
  });
  // Zusammenführen: Die Runden eines anderen Geräts ziehen unter die Kennung,
  // unter der der Eintrag bleibt – mit ihrer alten Uhrzeit, ohne neue Runde.
  await darfNicht("Gast legt eine Runde von früher an, ohne dass etwas zählt", () => gast().doc(RUNDE(9)).set(runde(9, { zeitMs: 1000 })));
  await darfNicht("Ein angemeldeter Fremder zieht eine Runde um", () => fremder().doc(RUNDE(9)).set(runde(9, { zeitMs: 1000 })));
  await darfNicht("Admin zieht eine Runde unter falschem Namen um", () => admin().doc(RUNDE(8)).set(runde(9, { zeitMs: 1000 })));
  await darf("Admin zieht beim Zusammenführen eine Runde um", () => admin().doc(RUNDE(9)).set(runde(9, { zeitMs: 1000 })));
  await darfNicht("Gast löscht eine Runde", () => gast().doc(RUNDE(1)).delete());
  await darfNicht("Ein angemeldeter Fremder löscht eine Runde", () => fremder().doc(RUNDE(1)).delete());
  await darf("Admin löscht eine Runde", () => admin().doc(RUNDE(1)).delete());
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const nr of [2, 3, 9]) await db.doc(RUNDE(nr)).delete();
    await db.doc(EINTRAG_R).delete();
  });
}

// --- Die Läufe für die Anti-Cheat-Analyse ------------------------------------
// Zu jeder Runde im Protokoll ihr Lauf (miniLaeufe) – nur zu einer Runde, die
// es gibt, mit genau ihren Feldern. Lesen darf jeder (die Analyse liest ohne
// Anmeldung), löschen nur der Admin, ändern niemand. Dazu der Bericht der
// Analyse (antiCheat): nur für den Admin.
{
  const WER = "mini_laufprotokoll";
  const RUNDE = (nr) => `miniRunden/towerStack_${WER}_${nr}`;
  const LAUF = (nr) => `miniLaeufe/towerStack_${WER}_${nr}`;
  const ZEIT = Date.now() - 5000;
  const runde = (nr, aenderung = {}) => ({
    game: "towerStack", spieler: WER, name: "Lea", nr, punkte: 10 + nr, ms: 30000, zeitMs: ZEIT, ...aenderung,
  });
  const lauf = (nr, aenderung = {}) => ({ ...runde(nr), level: "t1", bahn: "AAECAwQF", zeichen: 8, ...aenderung });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc(RUNDE(1)).set(runde(1));
    await db.doc(RUNDE(2)).set(runde(2, { quelle: "turnier", offline: true }));
  });

  await darfNicht("Gast legt einen Lauf zu einer Runde an, die es nicht gibt", () => gast().doc(LAUF(3)).set(lauf(3)));
  await darfNicht("Gast legt einen Lauf mit anderen Punkten als seine Runde an", () => gast().doc(LAUF(1)).set(lauf(1, { punkte: 99 })));
  await darfNicht("Gast legt einen Lauf mit anderer Uhrzeit als seine Runde an", () => gast().doc(LAUF(1)).set(lauf(1, { zeitMs: ZEIT + 1 })));
  await darfNicht("Gast legt einen Lauf unter anderem Namen als seine Runde an", () => gast().doc(LAUF(1)).set(lauf(1, { name: "Jemand" })));
  await darfNicht("Gast legt einen Lauf unter der ID einer anderen Runde an", () => gast().doc(LAUF(1)).set(lauf(2, { quelle: "turnier" })));
  await darfNicht("Gast legt einen Lauf mit falscher Länge an", () => gast().doc(LAUF(1)).set(lauf(1, { zeichen: 3 })));
  await darfNicht("Gast legt einen Lauf ohne Aufzeichnung an", () => gast().doc(LAUF(1)).set(lauf(1, { bahn: "", zeichen: 0 })));
  await darfNicht("Gast legt einen zu langen Lauf an", () => gast().doc(LAUF(1)).set(lauf(1, { bahn: "A".repeat(12001), zeichen: 12001 })));
  await darfNicht("Gast schmuggelt ein Feld in den Lauf", () => gast().doc(LAUF(1)).set(lauf(1, { heimlich: true })));
  await darfNicht("Gast legt einen Lauf ohne die Herkunft seiner Runde an", () => gast().doc(LAUF(2)).set(lauf(2)));
  await darf("Gast legt den Lauf seiner Runde an", () => gast().doc(LAUF(1)).set(lauf(1)));
  await darf("Gast legt den Lauf einer Turnierrunde an", () => gast().doc(LAUF(2)).set(lauf(2, { quelle: "turnier" })));
  await darfNicht("Gast legt denselben Lauf ein zweites Mal an", () => gast().doc(LAUF(1)).set(lauf(1)));
  await darfNicht("Gast ändert einen Lauf", () => gast().doc(LAUF(1)).set({ bahn: "BBBB", zeichen: 4 }, { merge: true }));
  await darfNicht("Auch der Admin ändert keinen Lauf", () => admin().doc(LAUF(1)).set({ bahn: "BBBB", zeichen: 4 }, { merge: true }));
  await darf("Gast liest einen Lauf", () => gast().doc(LAUF(1)).get());
  await darf("Gast liest die Läufe seit einer Zeit (die Analyse)", async () => {
    const stand = await gast().collection("miniLaeufe").where("zeitMs", ">=", ZEIT - 1000).get();
    if (stand.size !== 2) throw new Error(`${stand.size} Läufe statt 2`);
  });
  await darfNicht("Gast löscht einen Lauf", () => gast().doc(LAUF(1)).delete());
  await darfNicht("Ein angemeldeter Fremder löscht einen Lauf", () => fremder().doc(LAUF(1)).delete());
  await darfNicht("Der Admin mit unbestätigter Adresse löscht einen Lauf", () => adminOhneVerifikation().doc(LAUF(1)).delete());
  await darf("Admin löscht die Läufe bis zu einer Zeit, wie im Anti-Cheat-Bereich", async () => {
    const db = admin();
    const stand = await db.collection("miniLaeufe").where("zeitMs", "<=", ZEIT).limit(300).get();
    if (stand.size !== 2) throw new Error(`${stand.size} Läufe statt 2`);
    const stapel = db.batch();
    stand.forEach((doc) => stapel.delete(doc.ref));
    await stapel.commit();
  });

  const BERICHT = "antiCheat/bericht";
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(BERICHT).set({ zeitMs: ZEIT, befunde: [{ name: "Jemand", stufe: "bot" }] }));
  await darfNicht("Gast liest den Anti-Cheat-Bericht", () => gast().doc(BERICHT).get());
  await darfNicht("Ein angemeldeter Fremder liest den Anti-Cheat-Bericht", () => fremder().doc(BERICHT).get());
  await darfNicht("Der Admin mit unbestätigter Adresse liest den Anti-Cheat-Bericht", () => adminOhneVerifikation().doc(BERICHT).get());
  await darfNicht("Gast schreibt einen Anti-Cheat-Bericht", () => gast().doc(BERICHT).set({ zeitMs: 1 }));
  await darfNicht("Gast schreibt sich in die Löschungen", () => gast().doc(BERICHT).set({ geloescht: [] }, { merge: true }));
  await darf("Admin liest den Anti-Cheat-Bericht", () => admin().doc(BERICHT).get());
  await darf("Admin merkt sich, was er gelöscht hat", () => admin().doc(BERICHT).set({ geloescht: [{ zeitMs: ZEIT, bisMs: ZEIT, anzahl: 2 }] }, { merge: true }));

  // Das Archiv der Berichte: Es füllt nur das Dienstkonto (an den Regeln
  // vorbei), lesen darf es nur der Admin – auch als Liste, der neueste zuerst.
  const ALT = (zeitMs) => `antiCheatBerichte/${zeitMs}`;
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc(ALT(ZEIT - 2000)).set({ zeitMs: ZEIT - 2000, befunde: [{ name: "Jemand", stufe: "bot" }] });
    await db.doc(ALT(ZEIT - 1000)).set({ zeitMs: ZEIT - 1000, befunde: [] });
  });
  await darfNicht("Gast liest einen früheren Anti-Cheat-Bericht", () => gast().doc(ALT(ZEIT - 2000)).get());
  await darfNicht("Gast listet die früheren Anti-Cheat-Berichte", () => gast().collection("antiCheatBerichte").orderBy("zeitMs", "desc").limit(20).get());
  await darfNicht("Ein angemeldeter Fremder listet die früheren Anti-Cheat-Berichte", () => fremder().collection("antiCheatBerichte").limit(20).get());
  await darfNicht("Der Admin mit unbestätigter Adresse liest einen früheren Anti-Cheat-Bericht", () => adminOhneVerifikation().doc(ALT(ZEIT - 2000)).get());
  await darfNicht("Gast legt einen Bericht ins Archiv", () => gast().doc(ALT(ZEIT)).set({ zeitMs: ZEIT }));
  await darfNicht("Auch der Admin schreibt nicht ins Archiv", () => admin().doc(ALT(ZEIT)).set({ zeitMs: ZEIT }));
  await darfNicht("Auch der Admin ändert keinen früheren Bericht", () => admin().doc(ALT(ZEIT - 2000)).set({ befunde: [] }, { merge: true }));
  await darfNicht("Auch der Admin löscht keinen früheren Bericht", () => admin().doc(ALT(ZEIT - 2000)).delete());
  await darf("Admin liest die früheren Berichte, der neueste zuerst, wie im Anti-Cheat-Bereich", async () => {
    const stand = await admin().collection("antiCheatBerichte").orderBy("zeitMs", "desc").limit(20).get();
    if (stand.size !== 2 || stand.docs[0].data().zeitMs !== ZEIT - 1000) throw new Error(`${stand.size} Berichte, zuerst ${stand.docs[0]?.data().zeitMs}`);
  });
  await darf("Admin liest die noch älteren (vor einer Zeit)", async () => {
    const stand = await admin().collection("antiCheatBerichte").orderBy("zeitMs", "desc").where("zeitMs", "<", ZEIT - 1000).limit(20).get();
    if (stand.size !== 1) throw new Error(`${stand.size} Berichte statt 1`);
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const pfad of [RUNDE(1), RUNDE(2), BERICHT, ALT(ZEIT - 2000), ALT(ZEIT - 1000)]) await db.doc(pfad).delete();
  });
}

// --- Turniere ----------------------------------------------------------------
// Anlegen darf nur der Admin, und nur ein vollständiges Turnier. Lesen darf
// jeder, der den Namen kennt; auflisten nur die öffentlichen – ein Turnier
// "nur mit Link" darf in keiner Liste auftauchen.
const JETZT = Date.now();
const STUNDE = 60 * 60 * 1000;
const turnierDaten = (aenderung = {}) => ({
  name: "Herbstcup",
  beschreibung: "Wer gewinnt, wählt das Znacht.",
  spiele: ["towerStack", "fishPond"],
  startMs: JETZT - STUNDE,
  endeMs: JETZT + STUNDE,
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
const OEFFENTLICH = "miniTurniere/herbstcup-k3m9x2p7";
const GEHEIM = "miniTurniere/geheim-q8w2e4r6";

await darfNicht("Gast legt ein Turnier an", () => gast().doc(OEFFENTLICH).set(turnierDaten()));
await darfNicht("Ein angemeldeter Fremder legt ein Turnier an", () => fremder().doc(OEFFENTLICH).set(turnierDaten()));
await darfNicht("Der Admin mit unbestätigter Adresse legt ein Turnier an", () => adminOhneVerifikation().doc(OEFFENTLICH).set(turnierDaten()));
await darfNicht("Admin legt ein Turnier mit erfundenem Spiel an", () => admin().doc(OEFFENTLICH).set(turnierDaten({ spiele: ["schachweltmeister"] })));
await darfNicht("Admin legt ein Turnier ohne Spiele an", () => admin().doc(OEFFENTLICH).set(turnierDaten({ spiele: [] })));
await darfNicht("Admin legt ein Turnier an, das endet, bevor es beginnt", () => admin().doc(OEFFENTLICH).set(turnierDaten({ endeMs: JETZT - 2 * STUNDE })));
await darfNicht("Admin legt ein Turnier ohne Namen an", () => admin().doc(OEFFENTLICH).set(turnierDaten({ name: "" })));
await darfNicht("Admin legt ein Turnier mit 101 Versuchen an", () => admin().doc(OEFFENTLICH).set(turnierDaten({ versuche: 101 })));
await darfNicht("Admin zählt unbegrenzt viele Versuche zusammen", () => admin().doc(OEFFENTLICH).set(turnierDaten({ zaehlt: "summe", versuche: 0 })));
await darfNicht("Admin erfindet eine Sichtbarkeit", () => admin().doc(OEFFENTLICH).set(turnierDaten({ sichtbar: "geheim" })));
await darfNicht("Admin erfindet eine Wertung", () => admin().doc(OEFFENTLICH).set(turnierDaten({ wertung: "gefuehl" })));
await darfNicht("Admin erfindet eine Art von Aufgaben", () => admin().doc(OEFFENTLICH).set(turnierDaten({ aufgaben: "wieLetzter" })));
await darfNicht("Admin schmuggelt ein Feld ins Turnier", () => admin().doc(OEFFENTLICH).set(turnierDaten({ preis: 100 })));
await darfNicht("Admin gibt dem Turnier einen Namen mit Leerzeichen", () => admin().doc("miniTurniere/Herbst Cup").set(turnierDaten()));
await darfNicht("Admin gibt dem Turnier einen zu kurzen Namen", () => admin().doc("miniTurniere/abc").set(turnierDaten()));
await darf("Admin legt ein öffentliches Turnier an", () => admin().doc(OEFFENTLICH).set(turnierDaten()));
await darf("Admin legt ein Turnier nur mit Link an, ohne Beschreibung", () => {
  const ohne = turnierDaten({ name: "Familienabend", sichtbar: "link" });
  delete ohne.beschreibung;
  return admin().doc(GEHEIM).set(ohne);
});
await darf("Admin ändert ein Turnier", () => admin().doc(OEFFENTLICH).set(turnierDaten({ endeMs: JETZT + 2 * STUNDE, updatedAtMs: 2 })));
await darf(`Admin legt ein Turnier mit allen ${ALLE_SPIELE.length} Spielen an`, () => admin().doc("miniTurniere/alles-a1s2d3f4").set(turnierDaten({ spiele: ALLE_SPIELE })));
await darf("Admin legt ein Turnier mit unbegrenzten Versuchen an", () => admin().doc("miniTurniere/offen-z7x5c3v1").set(turnierDaten({ versuche: 0, verdeckt: true })));
// "Nur wer nicht vorne liegt": eine dritte Art neben "unbegrenzt" und einer
// festen Zahl – also nur mit versuche 0, und nur als Ja oder Nein.
await darf("Admin legt ein Turnier an, in dem wartet, wer vorne liegt", () => admin().doc("miniTurniere/spitze-h4j6k8m2").set(turnierDaten({ versuche: 0, spitzeWartet: true })));
await darf("Admin schaltet das Warten an der Spitze ausdrücklich aus", () => admin().doc("miniTurniere/spitze-h4j6k8m2").set(turnierDaten({ versuche: 3, spitzeWartet: false })));
await darfNicht("Admin lässt die Spitze warten und gibt trotzdem eine feste Zahl von Versuchen", () => admin().doc("miniTurniere/spitze-h4j6k8m2").set(turnierDaten({ versuche: 3, spitzeWartet: true })));
await darfNicht("Admin schreibt das Warten an der Spitze als Text", () => admin().doc("miniTurniere/spitze-h4j6k8m2").set(turnierDaten({ versuche: 0, spitzeWartet: "ja" })));
await darfNicht("Admin lässt die Spitze warten und zählt alle Versuche zusammen", () => admin().doc("miniTurniere/spitze-h4j6k8m2").set(turnierDaten({ versuche: 0, spitzeWartet: true, zaehlt: "summe" })));
// Gleiches Level wie Platz 1: jeder Versuch derselbe Lauf (turnier.js).
await darf("Admin legt ein Turnier an, in dem alle das Level von Platz 1 spielen", () => admin().doc("miniTurniere/level-p3o5i7u9").set(turnierDaten({ aufgaben: "wieErster", versuche: 0, spitzeWartet: true })));
await darf("Admin würfelt die Aufgaben jedes Mal neu", () => admin().doc("miniTurniere/level-p3o5i7u9").set(turnierDaten({ aufgaben: "zufall" })));
// Ohne Gegner beim Spielen (geist.js): ein Ja oder Nein, sonst nichts.
await darf("Admin legt ein Turnier ohne Gegner beim Spielen an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneGeist: true })));
await darf("Admin schaltet die Gegner ausdrücklich ein", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneGeist: false })));
await darfNicht("Admin schreibt «ohne Gegner» als Text", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneGeist: "ja" })));
// Ohne Replays (der ▶ in den Listen): ebenso ein Ja oder Nein.
await darf("Admin legt ein Turnier ohne Replays an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneReplay: true })));
await darf("Admin lässt die Replays ausdrücklich zu", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneReplay: false })));
await darfNicht("Admin schreibt «ohne Replays» als Text", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneReplay: "ja" })));
// Ohne Live (wer gerade spielt, Zuschauen): ebenso ein Ja oder Nein.
await darf("Admin legt ein Turnier ohne Live an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneLive: true })));
await darf("Admin lässt Live ausdrücklich zu", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneLive: false })));
await darfNicht("Admin schreibt «ohne Live» als Text", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ ohneLive: "ja" })));
// Viererreihe dazu: ein Ja oder Nein – und mit ihr darf ein Turnier auch ganz
// ohne Spiel mit Bestenliste sein, ohne sie nicht.
await darf("Admin nimmt Viererreihe zum Turnier", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ viererreihe: true })));
await darf("Admin legt ein Turnier nur mit Viererreihe an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], viererreihe: true })));
await darfNicht("Admin legt ein Turnier ganz ohne Spiel an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [] })));
await darfNicht("Admin legt ein Turnier ohne Spiel mit «keine Viererreihe» an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], viererreihe: false })));
await darfNicht("Admin schreibt «Viererreihe» als Text", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ viererreihe: "ja" })));
await darfNicht("Admin nimmt Viererreihe als Spiel mit Bestenliste", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: ["viererreihe"] })));
// Die Spiele zu zweit als Liste (zweiSpieler): nur solche, die es gibt.
await darf("Admin nimmt Spiele zu zweit als Liste ins Turnier", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ zweiSpieler: ["viererreihe"] })));
await darf("Admin legt ein Turnier nur mit Spielen zu zweit an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], zweiSpieler: ["viererreihe"] })));
await darf("Admin legt ein Turnier mit einem eigenen Spiel an (Himmelszauber)", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ zweiSpieler: ["himmelszauber", "einhorninsel"] })));
await darf("Admin legt ein Turnier mit den beiden eigenen Spielen an (Reitplatzferien)", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], zweiSpieler: ["himmelszauber", "reitplatzferien"] })));
await darfNicht("Admin nimmt ein eigenes Spiel als Spiel mit Bestenliste (Reitplatzferien)", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: ["reitplatzferien"] })));
await darfNicht("Admin nimmt ein eigenes Spiel als Spiel mit Bestenliste",() => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: ["himmelszauber"] })));
await darf("Admin legt ein Turnier nur mit Tic Tac Toe an",() => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], zweiSpieler: ["tictactoe"] })));
await darf("Admin legt ein Turnier mit allen neuen Spielen zu zweit an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], zweiSpieler: ["tictactoe", "schiffe", "kaesekaestchen", "muehle", "schach", "paare", "farbcode", "blitzpaar", "schatzkarte", "malen", "wackelturm", "zwillinge", "bohnen", "wolf", "ratetier", "brueckenschlag", "kippen", "rechnen", "leiter", "baumeister", "echo", "kanu", "weichensteller", "raumschiff", "garten", "einhorninsel"] })));
// Alle Spiele zu zweit, auch Viererreihe – mehr als 20 (bis November 2026 die
// Grenze, danach 40); höchstens 250, wie jede Liste von Spielen.
const ALLE_ZWEI_REGELN = (rules.match(/function zweiSpielerSpiele\(\) \{\s*return \[([^\]]*)\]/)?.[1] || "").match(/"([a-z]+)"/g)?.map((x) => x.slice(1, -1)) || [];
await darf(`Admin legt ein Turnier mit allen ${ALLE_ZWEI_REGELN.length} Spielen zu zweit an, auch Viererreihe`, () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], zweiSpieler: ALLE_ZWEI_REGELN })));
await darf(`Admin stellt alle ${ALLE_ZWEI_REGELN.length} Spiele zu zweit auf die Startseite`, () => admin().doc(LISTE).set(spieleListe({ zweiSpieler: ALLE_ZWEI_REGELN })));
await darfNicht("Admin nimmt mehr als 250 Spiele zu zweit ins Turnier", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ zweiSpieler: Array(251).fill("tictactoe") })));
await darfNicht("Admin nimmt mehr als 250 Spiele in ein Turnier", () => admin().doc("miniTurniere/alles-a1s2d3f4").set(turnierDaten({ spiele: Array(251).fill("towerStack") })));
await darfNicht("Admin hakt mehr als 250 Spiele an", () => admin().doc(LISTE).set(spieleListe({ spiele: Array(251).fill("towerStack") })));
await darfNicht("Admin legt ein Turnier mit leerer Liste zu zweit und ohne Spiel an", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ spiele: [], zweiSpieler: [] })));
await darfNicht("Admin nimmt ein erfundenes Spiel zu zweit ins Turnier", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ zweiSpieler: ["schachboxen"] })));
await darfNicht("Admin schreibt die Spiele zu zweit als Text", () => admin().doc("miniTurniere/still-q2w4e6r8").set(turnierDaten({ zweiSpieler: "viererreihe" })));
await darfNicht("Gast ändert ein Turnier", () => gast().doc(OEFFENTLICH).set(turnierDaten({ versuche: 100 })));
// Der Wochencup: eine Woche als Turnier, gewertet mit Wochenpunkten, dazu
// vielleicht ein Bonusspiel, das erst später aufgeht.
const WOCHE = "miniTurniere/woche-2026-49";
const wochenDaten = (aenderung = {}) => turnierDaten({ name: "Wochencup KW 49", versuche: 0, wertung: "punkte", woche: true, ...aenderung });
await darf("Admin legt den Wochencup an", () => admin().doc(WOCHE).set(wochenDaten()));
await darf("Admin legt den Wochencup mit Bonusspiel an", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: JETZT + STUNDE / 2 } })));
await darfNicht("Admin nimmt ein Bonusspiel, das nicht zur Woche gehört", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "leafFlow", abMs: JETZT } })));
await darfNicht("Admin lässt das Bonusspiel nach dem Ende der Woche beginnen", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: JETZT + 2 * STUNDE } })));
await darfNicht("Admin lässt das Bonusspiel vor der Woche beginnen", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: JETZT - 2 * STUNDE } })));
await darfNicht("Admin schreibt den Beginn des Bonusspiels als Text", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: "Freitag" } })));
await darfNicht("Admin schmuggelt ein Feld ins Bonusspiel", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: JETZT, doppelt: true } })));
await darfNicht("Admin schreibt den Wochencup als Text", () => admin().doc(WOCHE).set(wochenDaten({ woche: "ja" })));
await darfNicht("Admin wertet mit einer erfundenen Wertung", () => admin().doc(WOCHE).set(wochenDaten({ wertung: "gefuehl" })));
await darf("Admin wertet ein gewöhnliches Turnier mit Wochenpunkten", () => admin().doc("miniTurniere/punktecup-p2q4r6s8").set(turnierDaten({ wertung: "punkte" })));
await darfNicht("Gast legt den Wochencup an", () => gast().doc("miniTurniere/woche-2026-50").set(wochenDaten()));
// Das Bonusspiel ist bis zu seinem Beginn zu, die anderen Spiele der Woche
// nicht.
await darf("Admin hält das Bonusspiel noch eine halbe Stunde zu", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: JETZT + STUNDE / 2 } })));
await darfNicht("Gast beginnt das Bonusspiel vor seinem Beginn", () => gast().doc(`${WOCHE}/eintraege/fishPond_mini_abcdefghijkl`).set({
  game: "fishPond", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 0, versuche: 1, offen: true, erstesMs: 1, updatedAtMs: JETZT,
}));
await darf("Gast beginnt ein anderes Spiel der Woche", () => gast().doc(`${WOCHE}/eintraege/towerStack_mini_abcdefghijkl`).set({
  game: "towerStack", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 0, versuche: 1, offen: true, erstesMs: 1, updatedAtMs: JETZT,
}));
await darf("Admin macht das Bonusspiel auf", () => admin().doc(WOCHE).set(wochenDaten({ bonus: { spiel: "fishPond", abMs: JETZT - STUNDE / 2 } })));
await darf("Gast beginnt das Bonusspiel, sobald es offen ist", () => gast().doc(`${WOCHE}/eintraege/fishPond_mini_abcdefghijkl`).set({
  game: "fishPond", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 0, versuche: 1, offen: true, erstesMs: 1, updatedAtMs: JETZT,
}));

// Nur live: ein Ja oder Nein. Dann gibt es keine Versuche dazwischen.
await darf("Admin legt ein Turnier an, das nur live gespielt wird", () => admin().doc("miniTurniere/livecup-r5t7z9u1").set(turnierDaten({ nurLive: true, versuche: 0 })));
await darfNicht("Admin schreibt «nur live» als Text", () => admin().doc("miniTurniere/livecup-r5t7z9u1").set(turnierDaten({ nurLive: "ja" })));
await darfNicht("Gast beginnt einen Versuch in einem Turnier, das nur live gespielt wird", () => gast().doc("miniTurniere/livecup-r5t7z9u1/eintraege/towerStack_mini_abcdefghijkl").set({
  game: "towerStack", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 0, versuche: 1, offen: true, erstesMs: 1, updatedAtMs: 1,
}));

// Der Endstand eines Multiplayers im Turnier: lesen jeder, schreiben der Admin.
const LIVE_ERGEBNIS = "miniTurniere/livecup-r5t7z9u1/live/K7QM-1760368000000";
const liveErgebnis = (aenderung = {}) => ({
  name: "Familienabend",
  gewicht: 2,
  endstand: [{ spieler: "mini_abcdefghijkl", name: "Alain", punkte: 30, platz: 1 }, { spieler: "mini_mnopqrstuvwx", name: "Mia", punkte: 26, platz: 2 }],
  runden: 3,
  spiele: ["towerStack", "vineSwing"],
  erstelltMs: 1760368000000,
  updatedAtMs: 1,
  ...aenderung,
});
await darfNicht("Gast trägt einen Multiplayer ins Turnier ein", () => gast().doc(LIVE_ERGEBNIS).set(liveErgebnis()));
await darfNicht("Ein angemeldeter Fremder trägt einen Multiplayer ein", () => fremder().doc(LIVE_ERGEBNIS).set(liveErgebnis()));
await darfNicht("Admin trägt einen Multiplayer mit Gewicht 5 ein", () => admin().doc(LIVE_ERGEBNIS).set(liveErgebnis({ gewicht: 5 })));
await darfNicht("Admin trägt einen Multiplayer ohne Endstand ein", () => admin().doc(LIVE_ERGEBNIS).set(liveErgebnis({ endstand: "Alain" })));
await darfNicht("Admin trägt einen Multiplayer unter erfundenem Namen ein", () => admin().doc("miniTurniere/livecup-r5t7z9u1/live/familienabend").set(liveErgebnis()));
await darfNicht("Admin schmuggelt ein Feld in den Multiplayer", () => admin().doc(LIVE_ERGEBNIS).set(liveErgebnis({ preis: 100 })));
await darf("Admin trägt einen Multiplayer ins Turnier ein", () => admin().doc(LIVE_ERGEBNIS).set(liveErgebnis()));
await darf("Gast liest die Multiplayer eines Turniers", () => gast().collection("miniTurniere/livecup-r5t7z9u1/live").get());
await darfNicht("Gast löscht einen Multiplayer", () => gast().doc(LIVE_ERGEBNIS).delete());
await darf("Admin löscht einen Multiplayer", () => admin().doc(LIVE_ERGEBNIS).delete());

await darf("Gast öffnet ein öffentliches Turnier", () => gast().doc(OEFFENTLICH).get());
await darf("Gast öffnet ein Turnier über den Link", () => gast().doc(GEHEIM).get());
await darf("Gast listet die öffentlichen Turniere", () => gast().collection("miniTurniere").where("sichtbar", "==", "alle").get());
await darfNicht("Gast listet alle Turniere", () => gast().collection("miniTurniere").get());
await darfNicht("Gast listet die Turniere nur mit Link", () => gast().collection("miniTurniere").where("sichtbar", "==", "link").get());
await darf("Admin listet alle Turniere", () => admin().collection("miniTurniere").get());

// --- Versuche im Turnier ------------------------------------------------------
// Ein Versuch zählt ab seinem Beginn, und sein Ergebnis kommt genau einmal.
// Dazu, was die Uhr des Turniers sagt: vor dem Beginn nichts, nach dem Ende
// nur noch das Ergebnis eines Versuchs, der vorher begonnen hat.
await env.withSecurityRulesDisabled(async (kontext) => {
  const db = kontext.firestore();
  await db.doc("miniTurniere/bald-a1b2c3d4").set(turnierDaten({ startMs: JETZT + STUNDE, endeMs: JETZT + 2 * STUNDE }));
  await db.doc("miniTurniere/vorbei-a1b2c3d4").set(turnierDaten({ startMs: JETZT - 3 * STUNDE, endeMs: JETZT - 2 * STUNDE }));
  await db.doc("miniTurniere/pause-a1b2c3d4").set(turnierDaten({ aktiv: false }));
  // Eben zu Ende gegangen, und einer spielt noch: sein Versuch begann vor
  // dem Schluss.
  await db.doc("miniTurniere/eben-a1b2c3d4").set(turnierDaten({ startMs: JETZT - STUNDE, endeMs: JETZT - 60 * 1000 }));
  await db.doc("miniTurniere/eben-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl").set({
    game: "towerStack", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 0, versuche: 1, offen: true, erstesMs: 1, updatedAtMs: 1,
  });
  // Vor drei Stunden zu Ende: Auch was ohne Netz gespielt wurde, kommt jetzt
  // zu spät.
  await db.doc("miniTurniere/laengst-a1b2c3d4").set(turnierDaten({ startMs: JETZT - 5 * STUNDE, endeMs: JETZT - 3 * STUNDE }));
  // Längst vorbei, und einer hat damals gespielt: Sein Lauf kommt zu spät.
  await db.doc("miniTurniere/vorbei-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl").set({
    game: "towerStack", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 12, versuche: 1, offen: false, erstesMs: 1, updatedAtMs: 1,
  });
  await db.doc("miniTurniere/laengst-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl").set({
    game: "towerStack", spieler: "mini_abcdefghijkl", name: "Alain", punkte: 12, versuche: 1, offen: false, erstesMs: 1, updatedAtMs: 1,
  });
  // Angehalten, während einer spielt: sein Versuch begann vorher.
  await db.doc("miniTurniere/pause-a1b2c3d4/eintraege/towerStack_mini_pausenspieler").set({
    game: "towerStack", spieler: "mini_pausenspieler", name: "Mia", punkte: 0, versuche: 1, offen: true, erstesMs: 1, updatedAtMs: 1,
  });
});

const VERSUCH = `${OEFFENTLICH}/eintraege/towerStack_mini_abcdefghijkl`;
const versuch = (aenderung = {}) => ({
  game: "towerStack",
  spieler: "mini_abcdefghijkl",
  name: "Alain",
  punkte: 0,
  versuche: 1,
  offen: true,
  erstesMs: 1,
  updatedAtMs: 1,
  ...aenderung,
});

await darf("Gast liest die Liste eines Turniers", () => gast().collection(`${OEFFENTLICH}/eintraege`).get());
await darfNicht("Gast beginnt mit Punkten, die er noch nicht gespielt hat", () => gast().doc(VERSUCH).set(versuch({ punkte: 42 })));
await darfNicht("Gast beginnt gleich mit dem zweiten Versuch", () => gast().doc(VERSUCH).set(versuch({ versuche: 2 })));
await darfNicht("Gast beginnt einen Versuch, der schon zu ist", () => gast().doc(VERSUCH).set(versuch({ offen: false })));
await darfNicht("Gast beginnt unter fremdem Dokumentnamen", () => gast().doc(`${OEFFENTLICH}/eintraege/towerStack_mini_xxxxxxxxxxxx`).set(versuch()));
await darfNicht("Gast spielt ein Spiel, das nicht zum Turnier gehört", () => gast().doc(`${OEFFENTLICH}/eintraege/leafFlow_mini_abcdefghijkl`).set(versuch({ game: "leafFlow" })));
await darfNicht("Gast beginnt vor dem Start des Turniers", () => gast().doc("miniTurniere/bald-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl").set(versuch()));
await darfNicht("Gast beginnt nach dem Ende des Turniers", () => gast().doc("miniTurniere/vorbei-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl").set(versuch()));
await darfNicht("Gast beginnt in einem angehaltenen Turnier", () => gast().doc("miniTurniere/pause-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl").set(versuch()));
await darfNicht("Gast spielt in einem Turnier, das es nicht gibt", () => gast().doc("miniTurniere/gibtsnicht-123456/eintraege/towerStack_mini_abcdefghijkl").set(versuch()));
await darfNicht("Gast schmuggelt ein Feld in den Versuch", () => gast().doc(VERSUCH).set(versuch({ admin: true })));
await darf("Gast beginnt seinen ersten Versuch", () => gast().doc(VERSUCH).set(versuch()));

await darf("Gast trägt das Ergebnis seines Versuchs ein", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 42, offen: false, updatedAtMs: 2 }, { merge: true }));
await darfNicht("Gast reicht ein zweites Ergebnis für denselben Versuch nach", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 50, offen: false, updatedAtMs: 3 }, { merge: true }));
await darfNicht("Gast beginnt einen Versuch und schreibt gleich Punkte dazu", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 60, versuche: 2, offen: true, updatedAtMs: 3 }, { merge: true }));
await darfNicht("Gast überspringt einen Versuch", () => gast().doc(VERSUCH).set({ name: "Alain", versuche: 3, offen: true, updatedAtMs: 3 }, { merge: true }));
await darf("Gast beginnt seinen zweiten Versuch", () => gast().doc(VERSUCH).set({ name: "Alain", versuche: 2, offen: true, updatedAtMs: 3 }, { merge: true }));
await darfNicht("Gast rechnet sein Turnierergebnis klein", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 10, offen: false, updatedAtMs: 4 }, { merge: true }));
await darfNicht("Gast lässt einen Versuch verschwinden", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 42, versuche: 1, offen: false, updatedAtMs: 4 }, { merge: true }));
await darf("Gast beendet einen schwächeren Versuch – die Bestzahl bleibt", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 42, offen: false, updatedAtMs: 4 }, { merge: true }));
await darfNicht("Gast beginnt einen dritten von zwei Versuchen", () => gast().doc(VERSUCH).set({ name: "Alain", versuche: 3, offen: true, updatedAtMs: 5 }, { merge: true }));
await darf("Gast ändert im Turnier nur seinen Namen", () => gast().doc(VERSUCH).set({ name: "Alain V.", updatedAtMs: 6 }, { merge: true }));
await darf("Gast ändert im Turnier nur seinen Namen, mit der Uhr des Servers", async () => {
  const { default: compat } = await import("firebase/compat/app");
  await gast().doc(VERSUCH).set({ name: "Alain W.", updatedAt: compat.firestore.FieldValue.serverTimestamp() }, { merge: true });
});
await darf("Gast hört nur auf die Einträge des Turniers, die sich geändert haben", async () => {
  const { default: compat } = await import("firebase/compat/app");
  await gast().collection(`${OEFFENTLICH}/eintraege`).where("updatedAt", ">", compat.firestore.Timestamp.fromMillis(1)).get();
});
await darfNicht("Gast schmuggelt Punkte in eine Umbenennung", () => gast().doc(VERSUCH).set({ name: "Alain", punkte: 99, updatedAtMs: 7 }, { merge: true }));
await darfNicht("Gast schiebt seinen Turniereintrag in ein anderes Spiel", () => gast().doc(VERSUCH).set({ game: "fishPond", name: "Alain", versuche: 3, offen: true, updatedAtMs: 7 }, { merge: true }));

const OHNE_GRENZE = "miniTurniere/offen-z7x5c3v1/eintraege/fishPond_mini_abcdefghijkl";
await darf("Gast beginnt ohne Grenze einen ersten Versuch", () => gast().doc(OHNE_GRENZE).set(versuch({ game: "fishPond" })));
await darf("Gast beginnt ohne Grenze einen zweiten, ohne dass der erste ein Ergebnis hat", () => gast().doc(OHNE_GRENZE).set({ name: "Alain", versuche: 2, offen: true, updatedAtMs: 2 }, { merge: true }));
await darf("Gast beginnt ohne Grenze einen dritten Versuch", () => gast().doc(OHNE_GRENZE).set({ name: "Alain", versuche: 3, offen: true, updatedAtMs: 3 }, { merge: true }));

const ANGEHALTEN = "miniTurniere/pause-a1b2c3d4/eintraege/towerStack_mini_pausenspieler";
await darf("Gast beendet im angehaltenen Turnier den Versuch, der vorher begonnen hat", () => gast().doc(ANGEHALTEN).set({ name: "Mia", punkte: 12, offen: false, updatedAtMs: 2 }, { merge: true }));
await darfNicht("Gast beginnt im angehaltenen Turnier einen weiteren Versuch", () => gast().doc(ANGEHALTEN).set({ name: "Mia", versuche: 2, offen: true, updatedAtMs: 3 }, { merge: true }));

const EBEN = "miniTurniere/eben-a1b2c3d4/eintraege/towerStack_mini_abcdefghijkl";
await darf("Gast trägt nach dem Schluss das Ergebnis eines vorher begonnenen Versuchs ein", () => gast().doc(EBEN).set({ name: "Alain", punkte: 30, offen: false, updatedAtMs: 2 }, { merge: true }));
await darfNicht("Gast beginnt nach dem Schluss noch einen Versuch", () => gast().doc(EBEN).set({ name: "Alain", versuche: 2, offen: true, updatedAtMs: 3 }, { merge: true }));
// Ohne Netz gespielt (turnier.js, Postausgang): Die Runde kommt nach dem
// Schluss – mit der Uhrzeit, zu der sie gespielt wurde.
await darfNicht("Gast meldet nach dem Schluss eine Runde, die erst danach gespielt wurde", () => gast().doc(EBEN).set({ name: "Alain", versuche: 2, offen: true, updatedAtMs: JETZT }, { merge: true }));
await darfNicht("Gast meldet eine Runde mit einer Uhrzeit vor dem Turnier", () => gast().doc(EBEN).set({ name: "Alain", versuche: 2, offen: true, updatedAtMs: JETZT - 2 * STUNDE }, { merge: true }));
await darf("Gast meldet nach dem Schluss eine Runde, die ohne Netz im Turnier gespielt wurde", () => gast().doc(EBEN).set({ name: "Alain", versuche: 2, offen: true, updatedAtMs: JETZT - 30 * 60 * 1000 }, { merge: true }));
await darf("Gast trägt danach ihr Ergebnis ein", () => gast().doc(EBEN).set({ name: "Alain", punkte: 35, offen: false, updatedAtMs: JETZT - 29 * 60 * 1000 }, { merge: true }));
await darfNicht("Gast meldet drei Stunden nach dem Schluss eine Runde von damals", () => gast().doc("miniTurniere/laengst-a1b2c3d4/eintraege/towerStack_mini_spaeterspieler").set(versuch({ spieler: "mini_spaeterspieler", erstesMs: JETZT - 4 * STUNDE, updatedAtMs: JETZT - 4 * STUNDE })));

// --- Ohne Bremsen in der alten Zählung ------------------------------------------
// Bis zum 26. Dezember 2026 gab das Spiel zehnmal so viele Punkte. Ein Gerät mit
// der alten Fassung im Speicher meldet sie noch so – und kommt damit nicht in
// die Listen: Was in der Zeit der Runde nicht zu schaffen ist, weisen die Regeln
// ab (glaubhaft). Die Zahlen sind die echten vom 28. Dezember 2026.
{
  const zaehlt = { bester: "miniTurniere/bremsen-a1b2c3d4", summe: "miniTurniere/bremsen-summe-a1b2" };
  await env.withSecurityRulesDisabled(async (kontext) => {
    const db = kontext.firestore();
    await db.doc(zaehlt.bester).set(turnierDaten({ spiele: ["noBrakes", "towerStack"], versuche: 0 }));
    await db.doc(zaehlt.summe).set(turnierDaten({ spiele: ["noBrakes"], versuche: 5, zaehlt: "summe" }));
  });
  const start = Date.now() - 20 * 60 * 1000;
  // Eine Runde im Turnier: Beginn, dann nach so vielen ms das Ergebnis.
  const runde = async (wo, spieler, nr, vorher, punkte, ms, game = "noBrakes") => {
    const doc = gast().doc(`${wo}/eintraege/${game}_${spieler}`), wann = start + nr * 200000;
    if (nr === 1) await doc.set({ game, spieler, name: "Senn", punkte: 0, versuche: 1, offen: true, erstesMs: wann, updatedAtMs: wann });
    else await doc.set({ name: "Senn", versuche: nr, offen: true, updatedAtMs: wann }, { merge: true });
    await doc.set({ name: "Senn", punkte: Math.max(vorher, punkte), offen: false, updatedAtMs: wann + ms }, { merge: true });
  };
  const A = "mini_bremsenbremsen", B = "mini_alterspeicher1", C = "mini_blockblockblo", S = "mini_summesummesum";
  await darfNicht("Gast bringt eine Fahrt in der alten Zählung ins Turnier (5280 in 59 s)", () => runde(zaehlt.bester, B, 1, 0, 5280, 58999));
  await darfNicht("Gast bringt eine lange Fahrt in der alten Zählung ins Turnier (24382 in 113 s)", () => runde(zaehlt.bester, B, 2, 0, 24382, 113167));
  await darf("Gast bringt danach eine Fahrt in der neuen Zählung ins Turnier (1055 in 76 s)", () => runde(zaehlt.bester, B, 3, 0, 1055, 75612));
  await darf("Gast fährt die beste Fahrt bisher (3090 in 154 s)", () => runde(zaehlt.bester, A, 1, 0, 3090, 154232));
  await darf("Gast fährt danach nur kurz – die Bestzahl bleibt", () => runde(zaehlt.bester, A, 2, 3090, 11, 5000));
  await darf("Gast fährt wie der fehlerlose Pilot (1950 in 60 s wären 5782 in 150 s)", () => runde(zaehlt.bester, A, 3, 3090, 5782, 150000));
  await darf("In einem anderen Spiel gilt die Grenze nicht", () => runde(zaehlt.bester, C, 1, 0, 5280, 58999, "towerStack"));
  await darf("Zählen alle Versuche zusammen: die erste Fahrt", () => runde(zaehlt.summe, S, 1, 0, 1055, 75612));
  await darf("… und eine kurze danach, gemessen an dem, was sie dazubringt", () => runde(zaehlt.summe, S, 2, 1055, 1055 + 300, 30000));
  await darfNicht("… aber keine in der alten Zählung", () => runde(zaehlt.summe, S, 3, 1355, 1355 + 5280, 58999));

  // Dasselbe in der Hall of Fame, mit der Dauer aus spielMs.
  const WO = `miniScores/noBrakes_${A}`;
  const erste = (aenderung) => ({ game: "noBrakes", spieler: A, name: "Senn", versuche: 1, erstesMs: 1, updatedAtMs: 1, ...aenderung });
  await darfNicht("Gast beginnt in der Hall of Fame mit einer Fahrt in der alten Zählung", () => gast().doc(WO).set(erste({ punkte: 5280, spielMs: 58999 })));
  await darf("Gast beginnt dort mit einer in der neuen", () => gast().doc(WO).set(erste({ punkte: 528, spielMs: 58999 })));
  await darfNicht("Gast bringt danach eine in der alten", () => gast().doc(WO).set({ name: "Senn", punkte: 5963, versuche: 2, spielMs: 58999 + 57564, updatedAtMs: 2 }, { merge: true }));
  await darf("Gast bringt danach eine in der neuen", () => gast().doc(WO).set({ name: "Senn", punkte: 3090, versuche: 2, spielMs: 58999 + 154232, updatedAtMs: 2 }, { merge: true }));
  await darf("Eine kurze Fahrt zählt eine Runde, die Bestzahl bleibt", () => gast().doc(WO).set({ name: "Senn", punkte: 3090, versuche: 3, spielMs: 58999 + 154232 + 4000, updatedAtMs: 3 }, { merge: true }));
}

// --- Läufe im Turnier (geist.js) ----------------------------------------------
// Der beste Lauf eines Spielers, für die, die im Turnier gegen ihn spielen.
// Wie miniGeister, dazu die Uhr des Turniers – und nur, wer dort wirklich
// einen Versuch begonnen hat.
const TGEIST = `${OEFFENTLICH}/geister/towerStack_mini_abcdefghijkl`;
await darf("Gast liest die Läufe eines Turniers", () => gast().collection(`${OEFFENTLICH}/geister`).get());
await darfNicht("Gast hinterlegt einen Lauf, ohne im Turnier gespielt zu haben",
  () => gast().doc(`${OEFFENTLICH}/geister/towerStack_mini_niegespielt1`).set(geist({ spieler: "mini_niegespielt1" })));
await darfNicht("Gast hinterlegt einen Lauf für ein Spiel, das nicht zum Turnier gehört",
  () => gast().doc(`${OEFFENTLICH}/geister/leafFlow_mini_abcdefghijkl`).set(geist({ game: "leafFlow" })));
await darfNicht("Gast hinterlegt einen Lauf in einem Turnier, das längst vorbei ist",
  () => gast().doc("miniTurniere/laengst-a1b2c3d4/geister/towerStack_mini_abcdefghijkl").set(geist()));
await darfNicht("Gast schmuggelt ein Feld in seinen Lauf", () => gast().doc(TGEIST).set(geist({ heimlich: true })));
await darfNicht("Gast hinterlegt einen Lauf mit endloser Aufzeichnung", () => gast().doc(TGEIST).set(geist({ bahn: "A".repeat(12001) })));
await darf("Gast hinterlegt seinen Lauf im Turnier", () => gast().doc(TGEIST).set(geist()));
await darf("Gast ersetzt ihn durch einen besseren", () => gast().doc(TGEIST).set(geist({ punkte: 640, updatedAtMs: 2 })));
await darfNicht("Gast ersetzt ihn durch einen schwächeren", () => gast().doc(TGEIST).set(geist({ punkte: 100, updatedAtMs: 3 })));
await darfNicht("Gast schiebt seinen Lauf in ein anderes Spiel", () => gast().doc(TGEIST).set(geist({ game: "fishPond", punkte: 999, updatedAtMs: 4 })));
await darf("Gast hinterlegt kurz nach dem Schluss noch den Lauf seines letzten Versuchs",
  () => gast().doc("miniTurniere/eben-a1b2c3d4/geister/towerStack_mini_abcdefghijkl").set(geist()));
await darfNicht("Gast löscht einen Lauf im Turnier", () => gast().doc(TGEIST).delete());
await darfNicht("Ein angemeldeter Fremder löscht einen Lauf im Turnier", () => fremder().doc(TGEIST).delete());
await darf("Admin löscht einen Lauf im Turnier", () => admin().doc(TGEIST).delete());

// --- Rekorde im Turnier (turnier.js, Reiter «Rekorde») ------------------------
// Eine Runde, die jemanden allein auf Platz 1 brachte. Ob sie das tat, prüft
// die Seite; die Regeln prüfen, dass der Eintrag dazu passt: so viele Versuche,
// so viele Punkte, jetzt gespielt – und dass ein Rekord nie geändert wird.
// Hier steht im Eintrag: 42 Punkte nach zwei Versuchen.
const REKORD = `${OEFFENTLICH}/rekorde/towerStack_mini_abcdefghijkl_2`;
const rekord = (aenderung = {}) => ({
  game: "towerStack",
  spieler: "mini_abcdefghijkl",
  name: "Alain",
  punkte: 42,
  nr: 2,
  zeitMs: JETZT,
  ...aenderung,
});
await darf("Gast liest die letzten Rekorde eines Turniers", () => gast().collection(`${OEFFENTLICH}/rekorde`).orderBy("zeitMs", "desc").limit(5).get());
await darfNicht("Gast meldet einen Rekord mit mehr Punkten, als im Eintrag stehen", () => gast().doc(REKORD).set(rekord({ punkte: 99 })));
await darfNicht("Gast meldet einen Rekord für einen Versuch, den es noch nicht gab",
  () => gast().doc(`${OEFFENTLICH}/rekorde/towerStack_mini_abcdefghijkl_3`).set(rekord({ nr: 3 })));
await darfNicht("Gast meldet einen Rekord unter fremdem Dokumentnamen",
  () => gast().doc(`${OEFFENTLICH}/rekorde/towerStack_mini_abcdefghijkl_1`).set(rekord()));
await darfNicht("Gast meldet einen Rekord, ohne im Turnier gespielt zu haben",
  () => gast().doc(`${OEFFENTLICH}/rekorde/towerStack_mini_niegespielt1_1`).set(rekord({ spieler: "mini_niegespielt1", nr: 1 })));
await darfNicht("Gast meldet einen Rekord mit null Punkten", () => gast().doc(REKORD).set(rekord({ punkte: 0 })));
await darfNicht("Gast meldet einen Rekord mit der Uhr von vor zwei Stunden", () => gast().doc(REKORD).set(rekord({ zeitMs: JETZT - 2 * STUNDE })));
await darfNicht("Gast meldet einen Rekord in einem Spiel, das nicht zum Turnier gehört",
  () => gast().doc(`${OEFFENTLICH}/rekorde/leafFlow_mini_abcdefghijkl_2`).set(rekord({ game: "leafFlow" })));
await darfNicht("Gast meldet einen Rekord in einem Turnier, das längst vorbei ist",
  () => gast().doc("miniTurniere/laengst-a1b2c3d4/rekorde/towerStack_mini_abcdefghijkl_1").set(rekord({ punkte: 12, nr: 1 })));
await darfNicht("Gast schmuggelt ein Feld in seinen Rekord", () => gast().doc(REKORD).set(rekord({ platz: 1 })));
await darf("Gast meldet seinen Rekord", () => gast().doc(REKORD).set(rekord()));
await darfNicht("Gast ändert seinen Rekord", () => gast().doc(REKORD).set(rekord({ punkte: 40 })));
await darfNicht("Gast meldet denselben Rekord noch einmal", () => gast().doc(REKORD).set(rekord({ zeitMs: JETZT + 1000 })));
await darf("Gast meldet kurz nach dem Schluss noch den Rekord seines letzten Versuchs",
  () => gast().doc("miniTurniere/eben-a1b2c3d4/rekorde/towerStack_mini_abcdefghijkl_2").set(rekord({ punkte: 35 })));
await darfNicht("Gast löscht einen Rekord", () => gast().doc(REKORD).delete());
await darfNicht("Ein angemeldeter Fremder löscht einen Rekord", () => fremder().doc(REKORD).delete());
await darf("Admin löscht einen Rekord", () => admin().doc(REKORD).delete());

await darfNicht("Gast löscht einen Turniereintrag", () => gast().doc(VERSUCH).delete());
await darfNicht("Ein angemeldeter Fremder löscht einen Turniereintrag", () => fremder().doc(VERSUCH).delete());
await darf("Admin löscht einen Turniereintrag", () => admin().doc(VERSUCH).delete());
await darfNicht("Gast löscht ein Turnier", () => gast().doc(GEHEIM).delete());
await darf("Admin löscht ein Turnier", () => admin().doc(GEHEIM).delete());

// --- Umzüge -----------------------------------------------------------------
// Wohin eine zusammengeführte Kennung gezogen ist: lesen darf jeder, der die
// Kennung kennt, auflisten und schreiben nur der Admin.
const UMZUG = "miniUmzuege/mini_umzugumzugalt";
const umzugDaten = (aenderung = {}) => ({ nach: "mini_umzugumzugneu", name: "Efraim", updatedAtMs: 1, ...aenderung });
await darfNicht("Gast legt einen Umzug an", () => gast().doc(UMZUG).set(umzugDaten()));
await darfNicht("Ein angemeldeter Fremder legt einen Umzug an", () => fremder().doc(UMZUG).set(umzugDaten()));
await darfNicht("Der Admin mit unbestätigter Adresse legt einen Umzug an", () => adminOhneVerifikation().doc(UMZUG).set(umzugDaten()));
await darfNicht("Admin lässt eine Kennung zu sich selbst ziehen", () => admin().doc(UMZUG).set(umzugDaten({ nach: "mini_umzugumzugalt" })));
await darfNicht("Admin lässt eine Kennung zu einer erfundenen ziehen", () => admin().doc(UMZUG).set(umzugDaten({ nach: "wer-auch-immer" })));
await darfNicht("Admin legt einen Umzug ohne Namen an", () => admin().doc(UMZUG).set(umzugDaten({ name: "" })));
await darfNicht("Admin schmuggelt ein Feld in den Umzug", () => admin().doc(UMZUG).set(umzugDaten({ heimlich: true })));
await darfNicht("Admin legt einen Umzug für eine erfundene Kennung an", () => admin().doc("miniUmzuege/wer-auch-immer").set(umzugDaten()));
await darf("Admin legt einen Umzug an", () => admin().doc(UMZUG).set(umzugDaten()));
await darf("Gast liest den Umzug seiner Kennung", () => gast().doc(UMZUG).get());
await darfNicht("Gast listet alle Umzüge auf", () => gast().collection("miniUmzuege").get());
await darfNicht("Gast ändert einen Umzug", () => gast().doc(UMZUG).set(umzugDaten({ nach: "mini_umzugumzugdritt" })));
await darfNicht("Gast löscht einen Umzug", () => gast().doc(UMZUG).delete());
await darf("Admin listet die Umzüge auf", () => admin().collection("miniUmzuege").get());
await darf("Admin löscht einen Umzug", () => admin().doc(UMZUG).delete());

// --- Presets des Adminbereichs -----------------------------------------------
// Nur der Admin – auch lesen. Was im Preset steht, ist sein Formular; die
// Regeln prüfen nur die Hülle.
const PRESET = "miniPresets/herbst-cup-0a1b2c3d";
const presetDaten = (aenderung = {}) => ({
  name: "Herbst-Cup",
  turnier: { name: "Herbstcup", spiele: ["towerStack"], dauer: "86400000", versuchsart: "zahl", anzahl: "3", verdeckt: false },
  gespeichertMs: 1,
  ...aenderung,
});
await darfNicht("Gast legt ein Preset an", () => gast().doc(PRESET).set(presetDaten()));
await darfNicht("Ein angemeldeter Fremder legt ein Preset an", () => fremder().doc(PRESET).set(presetDaten()));
await darfNicht("Der Admin mit unbestätigter Adresse legt ein Preset an", () => adminOhneVerifikation().doc(PRESET).set(presetDaten()));
await darfNicht("Admin legt ein Preset ohne Namen an", () => admin().doc(PRESET).set(presetDaten({ name: "" })));
await darfNicht("Admin legt ein Preset mit überlangem Namen an", () => admin().doc(PRESET).set(presetDaten({ name: "x".repeat(61) })));
await darfNicht("Admin legt ein Preset ohne Einstellungen an", () => admin().doc(PRESET).set(presetDaten({ turnier: "alles" })));
await darfNicht("Admin schmuggelt ein Feld ins Preset", () => admin().doc(PRESET).set(presetDaten({ heimlich: true })));
await darfNicht("Admin legt ein Preset unter einer Kennung mit Grossbuchstaben an", () => admin().doc("miniPresets/Herbst").set(presetDaten()));
await darf("Admin legt ein Preset an", () => admin().doc(PRESET).set(presetDaten()));
await darf("Admin überschreibt ein Preset", () => admin().doc(PRESET).set(presetDaten({ gespeichertMs: 2 })));
await darfNicht("Gast liest ein Preset", () => gast().doc(PRESET).get());
await darfNicht("Gast listet die Presets auf", () => gast().collection("miniPresets").get());
await darfNicht("Ein angemeldeter Fremder listet die Presets auf", () => fremder().collection("miniPresets").get());
await darfNicht("Gast löscht ein Preset", () => gast().doc(PRESET).delete());
await darf("Admin listet die Presets auf", () => admin().collection("miniPresets").get());
await darf("Admin löscht ein Preset", () => admin().doc(PRESET).delete());

// --- cloud.js gegen die Regeln ------------------------------------------------
// Die Prüfung im Browser ersetzt cloud.js durch eine Attrappe – sie sieht also
// nie, ob das, was cloud.js wirklich schreibt, an diesen Regeln vorbeikommt.
// Das wird hier nachgeholt: cloud.js läuft so, wie es im Browser läuft, nur
// dass sein Firestore der des Emulators ist – einmal als Gast, einmal als
// Admin. Ein Feld, das cloud.js mitschickt und die Regeln nicht kennen, fiele
// hier auf und nicht erst beim ersten Turnier.
//
// Ausgeführt wird im selben Realm (new Function, kein vm): Firestore nimmt
// nur schlichte Objekte an, und ein Objekt aus einem fremden Realm ist für
// Firestore keines.
function cloudAls(firestore) {
  const fenster = {
    firebase: { apps: [{}], app: () => ({}), initializeApp: () => ({}), firestore: () => firestore },
  };
  new Function("window", readFileSync(path.join(WURZEL, "cloud.js"), "utf8"))(fenster);
  return fenster.MiniCloud;
}

async function wirft(was, code, tun) {
  geprueft += 1;
  try { await tun(); befunde.push(`Kein Fehler, sollte aber: ${was}`); }
  catch (fehler) {
    if (fehler?.code !== code) befunde.push(`Falscher Fehler: ${was}\n      ${fehler?.code || ""} ${kurz(fehler)}`);
  }
}

function erwarte(bedingung, text) {
  if (!bedingung) throw new Error(text);
}

const gastCloud = cloudAls(gast());
const adminCloud = cloudAls(admin());
const CT = "cloudjs-a1b2c3d4";
const ICH = { game: "towerStack", spieler: "mini_cloudjsspieler", name: "Cloud" };

await darf("cloud.js: Admin legt ein Turnier nur mit Link an", () => adminCloud.setzeTurnier(CT, {
  name: "Über cloud.js", beschreibung: "", spiele: ["towerStack", "towerStack", "fishPond"],
  startMs: JETZT - STUNDE, endeMs: JETZT + STUNDE, versuche: 2, zaehlt: "summe", wertung: "prozent",
  aufgaben: "gleich", sichtbar: "link", verdeckt: false, aktiv: true,
}));
await darf("cloud.js: Gast öffnet es über den Link", async () => {
  const t = await gastCloud.turnier(CT);
  erwarte(t?.name === "Über cloud.js" && t.zaehlt === "summe" && t.spiele.length === 2, JSON.stringify(t));
});
await darf("cloud.js: In der Liste der öffentlichen steht es nicht", async () => {
  const liste = await gastCloud.oeffentlicheTurniere();
  erwarte(liste.some((t) => t.name === "Herbstcup"), "das öffentliche Turnier fehlt");
  erwarte(!liste.some((t) => t.id === CT), "das Turnier nur mit Link steht in der Liste");
});
await darf("cloud.js: Gast beginnt einen Versuch", async () => {
  const stand = await gastCloud.turnierVersuch(CT, { ...ICH, grenze: 2 });
  erwarte(stand.versuche === 1, JSON.stringify(stand));
});
await darf("cloud.js: Gast trägt sein Ergebnis ein", async () => {
  const stand = await gastCloud.turnierErgebnis(CT, { ...ICH, punkte: 12, zaehlt: "summe" });
  erwarte(stand.punkte === 12 && stand.versuche === 1, JSON.stringify(stand));
});
await wirft("cloud.js: Ein zweites Ergebnis ohne neuen Versuch", "turnier/kein-versuch",
  () => gastCloud.turnierErgebnis(CT, { ...ICH, punkte: 99, zaehlt: "summe" }));
await darf("cloud.js: Gast beginnt den zweiten Versuch", async () => {
  const stand = await gastCloud.turnierVersuch(CT, { ...ICH, grenze: 2 });
  erwarte(stand.versuche === 2 && stand.punkte === 12, JSON.stringify(stand));
});
await darf("cloud.js: Beide Versuche werden zusammengezählt", async () => {
  const stand = await gastCloud.turnierErgebnis(CT, { ...ICH, punkte: 30, zaehlt: "summe" });
  erwarte(stand.punkte === 42, JSON.stringify(stand));
});
await wirft("cloud.js: Ein dritter von zwei Versuchen", "turnier/keine-versuche",
  () => gastCloud.turnierVersuch(CT, { ...ICH, grenze: 2 }));
await darf("cloud.js: Gast benennt sich im Turnier um", async () => {
  const stand = await gastCloud.turnierUmbenennen(CT, { spieler: ICH.spieler, name: "Cloud Zwei" });
  erwarte(stand?.geaendert === 1, JSON.stringify(stand));
});
await darf("cloud.js: Die Liste des Turniers stimmt", async () => {
  const liste = await gastCloud.turnierErgebnisse(CT);
  const e = liste[0];
  erwarte(liste.length === 1 && e.punkte === 42 && e.versuche === 2 && e.offen === false && e.name === "Cloud Zwei", JSON.stringify(liste));
  const mein = await gastCloud.meinTurnierEintrag(CT, ICH);
  erwarte(mein?.versuche === 2, JSON.stringify(mein));
});
await darf("cloud.js: Gast trägt sich in die ewige Liste ein", async () => {
  const stand = await gastCloud.speichere({ ...ICH, punkte: 5 });
  erwarte(stand.rekord === true, JSON.stringify(stand));
});
// Das Rundenprotokoll: Jede Runde, die cloud.js einträgt, steht danach auch
// in miniRunden – in derselben Transaktion, an den Regeln vorbei, die das
// verlangen. Lesen, umziehen und löschen kann nur der Admin.
await darf("cloud.js: Gast spielt eine zweite Runde, mit ihrer Dauer", async () => {
  const stand = await gastCloud.speichere({ ...ICH, punkte: 3, ms: 20000 });
  erwarte(stand.versuche === 2 && stand.punkte === 5, JSON.stringify(stand));
});
await darf("cloud.js: Beide Runden stehen im Protokoll", async () => {
  const liste = (await adminCloud.runden({ vonMs: JETZT - STUNDE, bisMs: Date.now() + STUNDE })).filter((r) => r.spieler === ICH.spieler);
  erwarte(liste.length === 2
    && liste[0].id === `towerStack_${ICH.spieler}_1` && liste[0].nr === 1 && liste[0].punkte === 5 && liste[0].ms === 0
    && liste[1].nr === 2 && liste[1].punkte === 3 && liste[1].ms === 20000 && liste[1].name === "Cloud" && liste[1].quelle === "",
  JSON.stringify(liste));
  const erste = await adminCloud.ersteRunde();
  erwarte(erste > 0 && erste <= liste[0].zeitMs, `erste Runde ${erste}`);
});
await darf("cloud.js: Ein Zeitraum ohne Runden ist leer", async () => {
  const liste = await adminCloud.runden({ vonMs: 1000, bisMs: 2000 });
  erwarte(liste.length === 0, JSON.stringify(liste));
});
await wirft("cloud.js: Gast liest das Rundenprotokoll", "permission-denied", () => gastCloud.runden({ vonMs: 0, bisMs: Date.now() }));
// Liegt unter der nächsten Nummer schon eine Runde (vom Löschen liegen
// geblieben), zählt die Runde trotzdem – nur ohne Protokoll.
await darf("cloud.js: Eine liegen gebliebene Runde kostet die nächste nicht", async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`miniRunden/towerStack_${ICH.spieler}_3`).set({
    game: "towerStack", spieler: ICH.spieler, name: "Alt", nr: 3, punkte: 1, ms: 0, zeitMs: 1000,
  }));
  const stand = await gastCloud.speichere({ ...ICH, punkte: 8, ms: 1000 });
  erwarte(stand.versuche === 3 && stand.rekord === true, JSON.stringify(stand));
  const alt = (await adminCloud.runden({ vonMs: 0, bisMs: 5000 }))[0];
  erwarte(alt?.name === "Alt", JSON.stringify(alt));
});
// Zusammenführen: Ein zweites Gerät desselben Namens hat zwei Runden. Sie
// ziehen hinter die drei des ersten, mit ihrer Uhrzeit.
const ZWEITES = { ...ICH, spieler: "mini_cloudjszweites" };
await darf("cloud.js: Admin zieht die Runden eines zweiten Geräts um", async () => {
  await gastCloud.speichere({ ...ZWEITES, punkte: 4, ms: 5000 });
  await gastCloud.speichere({ ...ZWEITES, punkte: 6, ms: 7000 });
  const gezogen = await adminCloud.zieheRundenUm({ game: "towerStack", nach: ICH.spieler, name: "Cloud", basis: 3, von: [{ spieler: ZWEITES.spieler, versuche: 2 }] });
  erwarte(gezogen === 2, `umgezogen: ${gezogen}`);
  const liste = await adminCloud.runden({ vonMs: JETZT - STUNDE, bisMs: Date.now() + STUNDE });
  const ids = liste.map((r) => r.id);
  erwarte(!liste.some((r) => r.spieler === ZWEITES.spieler), `noch unter dem zweiten Gerät: ${ids.join(", ")}`);
  const vier = liste.find((r) => r.id === `towerStack_${ICH.spieler}_4`);
  const fuenf = liste.find((r) => r.id === `towerStack_${ICH.spieler}_5`);
  erwarte(vier?.punkte === 4 && vier.ms === 5000 && fuenf?.punkte === 6 && fuenf.nr === 5, ids.join(", "));
});
await darf("cloud.js: Admin löscht die Runden mit dem Eintrag", async () => {
  const weg = await adminCloud.loescheRunden([{ game: "towerStack", spieler: ICH.spieler }, { game: "fishPond", spieler: ICH.spieler }]);
  erwarte(weg === 5, `gelöscht: ${weg}`);
  const uebrig = (await adminCloud.runden({ vonMs: 0, bisMs: Date.now() + STUNDE })).filter((r) => r.spieler === ICH.spieler);
  erwarte(uebrig.length === 0, JSON.stringify(uebrig));
});
await wirft("cloud.js: Gast löscht Runden", "permission-denied", () => gastCloud.loescheRunden([{ game: "towerStack", spieler: ICH.spieler }]));
await darf("cloud.js: Admin setzt den Stempel für die Listen", async () => {
  const ms = await adminCloud.setzeListenStand({ weg: ["towerStack_mini_irgendwer"], offen: ["towerStack"] });
  erwarte(Number.isInteger(ms) && ms > 0, `Stempel: ${ms}`);
});
await wirft("cloud.js: Gast setzt den Stempel für die Listen", "permission-denied", () => gastCloud.setzeListenStand({ offen: ["towerStack"] }));
await darf("cloud.js: Admin sieht alle Turniere", async () => {
  const liste = await adminCloud.alleTurniere();
  erwarte(liste.some((t) => t.id === CT), "das Turnier nur mit Link fehlt beim Admin");
});
// Namen ändern nimmt alles mit: Efu spielt auf zwei Geräten und in einem
// Turnier. Er benennt sich auf dem ersten um – seine Einträge auf beiden
// Geräten und im Turnier heissen danach Efraim, die Uhr bleibt stehen, und
// das zweite Gerät, das noch «Efu» kennt, schreibt den alten Namen mit
// seiner nächsten Runde nicht zurück.
const EFU = { game: "towerStack", spieler: "mini_cloudjsefuefu1", name: "Efu" };
const EFU2 = { ...EFU, spieler: "mini_cloudjsefuefu2" };
await darf("cloud.js: Gast benennt sich um, und alles kommt mit", async () => {
  await gastCloud.speichere({ ...EFU, punkte: 9, ms: 1000 });
  await gastCloud.speichere({ ...EFU, game: "fishPond", punkte: 3, ms: 1000 });
  await gastCloud.speichere({ ...EFU2, punkte: 11, ms: 1000 });
  await gastCloud.turnierVersuch(CT, { ...EFU, grenze: 2 });
  const vorher = (await gastCloud.unterNamen("Efu")).map((e) => e.updatedAtMs).sort().join(",");
  const stand = await gastCloud.benenneUm({ spieler: EFU.spieler, alt: "Efu", name: "Efraim", turniere: [CT, "gibt-es-nicht-1234"] });
  erwarte(stand.geaendert === 3 && stand.turniere === 1, JSON.stringify(stand));
  const neu = await gastCloud.unterNamen("Efraim");
  erwarte(neu.length === 3 && (await gastCloud.unterNamen("Efu")).length === 0, JSON.stringify(neu));
  erwarte(neu.map((e) => e.updatedAtMs).sort().join(",") === vorher, "Umbenennen hat die Uhr verstellt");
  const imTurnier = (await gastCloud.turnierErgebnisse(CT)).find((e) => e.spieler === EFU.spieler);
  erwarte(imTurnier?.name === "Efraim", JSON.stringify(imTurnier));
  const meine = await gastCloud.vonKennung(EFU.spieler);
  erwarte(meine.length === 2 && meine.every((e) => e.name === "Efraim"), JSON.stringify(meine));
});
await darf("cloud.js: Eine Runde unter dem alten Namen lässt den neuen stehen", async () => {
  const stand = await gastCloud.speichere({ ...EFU2, punkte: 2, ms: 1000 });
  erwarte(stand.name === "Efraim" && stand.versuche === 2, JSON.stringify(stand));
  erwarte((await gastCloud.meinErgebnis("towerStack", EFU2.spieler))?.name === "Efraim", "der alte Name ist zurück");
  const runde = (await adminCloud.runden({ vonMs: JETZT - STUNDE, bisMs: Date.now() + STUNDE })).find((r) => r.id === `towerStack_${EFU2.spieler}_2`);
  erwarte(runde?.name === "Efraim", `Runde: ${JSON.stringify(runde)}`);
});
await darf("cloud.js: Admin vermerkt, wohin ein Gerät zieht", async () => {
  const gezogen = await adminCloud.setzeUmzuege([EFU2.spieler, EFU.spieler], { nach: EFU.spieler, name: "Efraim" });
  erwarte(gezogen === 1, `gezogen: ${gezogen}`);
  const weiter = await gastCloud.umzug(EFU2.spieler);
  erwarte(weiter?.nach === EFU.spieler && weiter.name === "Efraim", JSON.stringify(weiter));
  erwarte(await gastCloud.umzug(EFU.spieler) === null, "die Kennung, die bleibt, zieht weiter");
});
await darf("cloud.js: Zieht die bleibende Kennung später selbst um, gilt ihr alter Zettel nicht mehr", async () => {
  await adminCloud.setzeUmzuege([EFU.spieler], { nach: EFU2.spieler, name: "Efraim" });
  erwarte(await gastCloud.umzug(EFU2.spieler) === null, "im Kreis");
  erwarte((await gastCloud.umzug(EFU.spieler))?.nach === EFU2.spieler, "der neue Umzug fehlt");
});
await wirft("cloud.js: Gast vermerkt einen Umzug", "permission-denied",
  () => gastCloud.setzeUmzuege([EFU2.spieler], { nach: EFU.spieler, name: "Efraim" }));
await darf("cloud.js: Admin benennt einzelne Einträge eines Turniers um", async () => {
  const n = await adminCloud.turnierEintraegeBenennen(CT, [`towerStack_${EFU.spieler}`], "Efi");
  const e = (await gastCloud.turnierErgebnisse(CT)).find((x) => x.spieler === EFU.spieler);
  erwarte(n === 1 && e?.name === "Efi", JSON.stringify(e));
});

// Ohne Netz gespielt: Die Runde kommt später, mit der Uhrzeit, zu der sie zu
// Ende war – im Protokoll zu ihrer Zeit. Bis 30 Tage zurück; was älter ist,
// zählt in der Liste, nur ohne Protokoll.
const TAG = 24 * STUNDE;
const OFF = { game: "towerStack", spieler: "mini_cloudjsoffline", name: "Funkloch" };
const VOR = Date.now() - 2 * TAG;
await darf("cloud.js: Eine Runde ohne Netz kommt mit ihrer Uhrzeit", async () => {
  const stand = await gastCloud.speichere({ ...OFF, punkte: 7, ms: 3000, zeitMs: VOR, offline: true, quelle: "" });
  erwarte(stand.versuche === 1 && stand.rekord === true, JSON.stringify(stand));
  const runde = (await adminCloud.runden({ vonMs: VOR - 1000, bisMs: VOR + 1000 })).find((r) => r.spieler === OFF.spieler);
  erwarte(runde?.zeitMs === VOR && runde.nr === 1 && runde.ms === 3000, JSON.stringify(runde));
  const eintrag = await gastCloud.meinErgebnis(OFF.game, OFF.spieler);
  erwarte(eintrag?.updatedAtMs === VOR && eintrag.erstesMs === VOR, JSON.stringify(eintrag));
});
await darf("cloud.js: Eine Runde ohne Netz von vor 40 Tagen zählt, nur ohne Protokoll", async () => {
  const stand = await gastCloud.speichere({ ...OFF, punkte: 9, ms: 1000, zeitMs: Date.now() - 40 * TAG, offline: true });
  erwarte(stand.versuche === 2 && stand.punkte === 9, JSON.stringify(stand));
  const runden = (await adminCloud.runden({ vonMs: 0, bisMs: Date.now() + STUNDE })).filter((r) => r.spieler === OFF.spieler);
  erwarte(runden.length === 1, JSON.stringify(runden));
  const eintrag = await gastCloud.meinErgebnis(OFF.game, OFF.spieler);
  erwarte(eintrag.updatedAtMs === VOR, `Die Uhr ging zurück: ${eintrag.updatedAtMs}`);
});
const offlineRunde = (offline) => {
  const db = gast();
  const b = db.batch();
  b.set(db.doc(`miniScores/towerStack_${OFF.spieler}`), { name: "Funkloch", punkte: 9, versuche: 3, spielMs: 4000, updatedAtMs: 5 }, { merge: true });
  b.set(db.doc(`miniRunden/towerStack_${OFF.spieler}_3`), {
    game: "towerStack", spieler: OFF.spieler, name: "Funkloch", nr: 3, punkte: 1, ms: 0, zeitMs: Date.now() - 3 * TAG,
    ...(offline === undefined ? {} : { offline }),
  });
  return b.commit();
};
await darfNicht("Gast trägt eine Runde von vor drei Tagen ein, ohne dass sie ohne Netz war", () => offlineRunde(undefined));
await darfNicht("Gast trägt eine Runde mit offline: false ein", () => offlineRunde(false));
await darf("Gast trägt eine Runde von vor drei Tagen ohne Netz ein", () => offlineRunde(true));

// Wer vorne liegt, wartet: cloud.js schreibt das Feld nur, wo es gilt –
// mit fester Zahl von Versuchen liesse es weg, statt abgewiesen zu werden.
const SPITZE = "spitze-cloudjs2345";
await darf("cloud.js: Admin legt ein Turnier an, in dem wartet, wer vorne liegt", async () => {
  await adminCloud.setzeTurnier(SPITZE, {
    name: "Königscup", spiele: ["towerStack"], startMs: JETZT - STUNDE, endeMs: JETZT + STUNDE,
    versuche: 0, zaehlt: "bester", wertung: "platz", aufgaben: "gleich", sichtbar: "link", verdeckt: false, aktiv: true, spitzeWartet: true,
  });
  const t = await gastCloud.turnier(SPITZE);
  erwarte(t?.spitzeWartet === true && t.versuche === 0, JSON.stringify(t));
});
await darf("cloud.js: Mit fester Zahl von Versuchen fällt das Warten an der Spitze weg", async () => {
  await adminCloud.setzeTurnier(SPITZE, {
    name: "Königscup", spiele: ["towerStack"], startMs: JETZT - STUNDE, endeMs: JETZT + STUNDE,
    versuche: 3, zaehlt: "bester", wertung: "platz", aufgaben: "gleich", sichtbar: "link", verdeckt: false, aktiv: true, spitzeWartet: true,
  });
  const t = await gastCloud.turnier(SPITZE);
  erwarte(t?.spitzeWartet === false && t.versuche === 3, JSON.stringify(t));
});
await darf("cloud.js: Ein Turnier von vorher kennt das Warten an der Spitze nicht", async () => {
  const t = await gastCloud.turnier("herbstcup-k3m9x2p7");
  erwarte(t?.spitzeWartet === false, JSON.stringify(t));
});
// Ohne Gegner beim Spielen: cloud.js schreibt das Feld nur, wenn es gilt.
await darf("cloud.js: Admin schaltet in einem Turnier die Gegner ab", async () => {
  await adminCloud.setzeTurnier(SPITZE, {
    name: "Königscup", spiele: ["towerStack"], startMs: JETZT - STUNDE, endeMs: JETZT + STUNDE,
    versuche: 3, zaehlt: "bester", wertung: "platz", aufgaben: "gleich", sichtbar: "link", verdeckt: false, aktiv: true, ohneGeist: true,
  });
  const t = await gastCloud.turnier(SPITZE);
  erwarte(t?.ohneGeist === true, JSON.stringify(t));
});
await darf("cloud.js: Ein Turnier von vorher zeigt die Gegner", async () => {
  const t = await gastCloud.turnier("herbstcup-k3m9x2p7");
  erwarte(t?.ohneGeist === false, JSON.stringify(t));
});
// Ohne Replays: dasselbe – das Feld steht nur da, wenn es gilt.
await darf("cloud.js: Admin schaltet in einem Turnier die Replays ab", async () => {
  await adminCloud.setzeTurnier(SPITZE, {
    name: "Königscup", spiele: ["towerStack"], startMs: JETZT - STUNDE, endeMs: JETZT + STUNDE,
    versuche: 3, zaehlt: "bester", wertung: "platz", aufgaben: "gleich", sichtbar: "link", verdeckt: false, aktiv: true, ohneReplay: true,
  });
  const t = await gastCloud.turnier(SPITZE);
  erwarte(t?.ohneReplay === true && t?.ohneGeist === false, JSON.stringify(t));
});
await darf("cloud.js: Ein Turnier von vorher lässt die Replays anschauen", async () => {
  const t = await gastCloud.turnier("herbstcup-k3m9x2p7");
  erwarte(t?.ohneReplay === false, JSON.stringify(t));
});
// Ohne Zeitlimite: ein Ende, das nie kommt (turnier.js, OHNE_ENDE). Die Regeln
// rechnen damit wie mit jedem anderen Ende – wenn es als ganze Zahl ankommt.
const DAUER = "dauer-cloudjs23456";
const OHNE_ENDE = Date.UTC(9999, 11, 31);
await darf("cloud.js: Admin legt ein Turnier ohne Zeitlimite an", async () => {
  await adminCloud.setzeTurnier(DAUER, {
    name: "Endloscup", spiele: ["towerStack"], startMs: JETZT - STUNDE, endeMs: OHNE_ENDE,
    versuche: 0, zaehlt: "bester", wertung: "platz", aufgaben: "gleich", sichtbar: "link", verdeckt: false, aktiv: true,
  });
  const t = await gastCloud.turnier(DAUER);
  erwarte(t?.endeMs === OHNE_ENDE, JSON.stringify(t));
});
await darf("cloud.js: Gast spielt im Turnier ohne Zeitlimite", async () => {
  await gastCloud.turnierVersuch(DAUER, { ...ICH, grenze: 0 });
  const stand = await gastCloud.turnierErgebnis(DAUER, { ...ICH, punkte: 7 });
  erwarte(stand.punkte === 7, JSON.stringify(stand));
});
await darf("cloud.js: Gast meldet seinen Rekord – einmal je Versuch – und liest ihn wieder", async () => {
  const gemeldet = await gastCloud.speichereTurnierRekord(DAUER, { ...ICH, punkte: 7, nr: 1 });
  erwarte(gemeldet?.punkte === 7 && gemeldet.nr === 1, JSON.stringify(gemeldet));
  let zweimal = false;
  try { await gastCloud.speichereTurnierRekord(DAUER, { ...ICH, punkte: 7, nr: 1 }); zweimal = true; } catch { /* so soll es sein */ }
  erwarte(!zweimal, "derselbe Versuch liess sich zweimal als Rekord melden");
  const liste = await gastCloud.turnierRekorde(DAUER);
  erwarte(liste.length === 1 && liste[0].name === ICH.name && liste[0].punkte === 7 && liste[0].game === ICH.game, JSON.stringify(liste));
});
await darf("cloud.js: Gast hinterlegt seinen Lauf, ein schwächerer ersetzt ihn nicht", async () => {
  const erster = await gastCloud.speichereTurnierGeist(DAUER, { ...ICH, punkte: 7, level: "t1", bahn: '{"v":1,"dt":250,"p":[0,7]}' });
  erwarte(erster?.punkte === 7, JSON.stringify(erster));
  const schwaecher = await gastCloud.speichereTurnierGeist(DAUER, { ...ICH, punkte: 3, level: "t1", bahn: '{"v":1,"dt":250,"p":[0,3]}' });
  erwarte(schwaecher === null, JSON.stringify(schwaecher));
  const gelesen = await gastCloud.turnierGeist(DAUER, ICH.game, ICH.spieler);
  erwarte(gelesen?.punkte === 7 && gelesen.level === "t1" && gelesen.name === ICH.name, JSON.stringify(gelesen));
});
// Das Replay zeigt nur den Lauf, der zur Zahl in der Liste gehört
// (cloud.js, turnierLauf). Im Dezember 2026 stand im Wochencup 326, und das
// Replay zeigte 223: Das Hochladen des besseren Laufs war verloren gegangen.
await darf("cloud.js: Das Replay im Turnier gehört zur Zahl in der Liste", async () => {
  const t = await gastCloud.turnier(DAUER);
  const passend = await gastCloud.turnierLauf(t, ICH.game, ICH.spieler, { punkte: 7, level: "t1" });
  erwarte(passend?.punkte === 7, JSON.stringify(passend));
  erwarte(await gastCloud.turnierLauf(t, ICH.game, ICH.spieler, { punkte: 7, level: "t2" }) === null, "ein Lauf aus einer anderen Fassung");
  // Ein besserer Versuch kommt an, sein Lauf nicht.
  await gastCloud.turnierVersuch(DAUER, { ...ICH, grenze: 0 });
  erwarte((await gastCloud.turnierErgebnis(DAUER, { ...ICH, punkte: 9 })).punkte === 9, "das Ergebnis 9 kam nicht an");
  erwarte(await gastCloud.turnierLauf(t, ICH.game, ICH.spieler, { punkte: 9, level: "t1" }) === null, "zur 9 gab es den Lauf mit 7");
  // Derselbe Lauf liegt in der Hall of Fame – den nimmt das Replay.
  await gastCloud.speichereGeist({ ...ICH, punkte: 9, level: "t1", bahn: '{"v":1,"dt":250,"p":[0,9]}' });
  const ewig = await gastCloud.turnierLauf(t, ICH.game, ICH.spieler, { punkte: 9, level: "t1" });
  erwarte(ewig?.punkte === 9 && ewig.bahn.includes("[0,9]"), JSON.stringify(ewig));
  // Aber nur einer aus der Zeit des Turniers.
  const vorher = await gastCloud.turnierLauf({ ...t, startMs: Date.now() + STUNDE }, ICH.game, ICH.spieler, { punkte: 9, level: "t1" });
  erwarte(vorher === null, "ein Lauf von vor dem Turnier");
  await admin().doc(`miniGeister/${ICH.game}_${ICH.spieler}`).delete();
});
await darf("cloud.js: Ein zweites Ergebnis zur selben Runde sagt, welche Zahl dasteht", async () => {
  let fehler = null;
  try { await gastCloud.turnierErgebnis(DAUER, { ...ICH, punkte: 9 }); } catch (f) { fehler = f; }
  erwarte(fehler?.code === "turnier/kein-versuch" && fehler.punkte === 9, `${fehler?.code} ${fehler?.punkte}`);
});
// Einen Namen aus einem Turnier nehmen, ohne das Turnier zu löschen.
await darfNicht("cloud.js: Gast entfernt einen Eintrag aus einem Turnier",
  () => gastCloud.loescheTurnierEintraege(DAUER, [`towerStack_${ICH.spieler}`]));
await darf("cloud.js: Admin entfernt einen Spieler aus dem Turnier", async () => {
  const vorher = await adminCloud.turnierErgebnisse(DAUER);
  erwarte(vorher.length === 1, JSON.stringify(vorher));
  await adminCloud.loescheTurnierEintraege(DAUER, vorher.map((e) => e.id));
  erwarte((await gastCloud.turnierErgebnisse(DAUER)).length === 0, "der Eintrag ist noch da");
  erwarte(await gastCloud.turnierGeist(DAUER, ICH.game, ICH.spieler) === null, "sein Lauf ist noch da");
  erwarte((await gastCloud.turnierRekorde(DAUER)).length === 0, "sein Rekord ist noch da");
  erwarte((await gastCloud.turnier(DAUER))?.name === "Endloscup", "das Turnier ist mit verschwunden");
});
await darf("cloud.js: Admin löscht das Turnier samt Einträgen, Läufen und Rekorden", async () => {
  await gastCloud.speichereTurnierGeist(CT, { ...ICH, name: "Cloud Zwei", punkte: 30, level: "t1", bahn: '{"v":1,"dt":250,"p":[0,30]}' });
  erwarte((await gast().collection(`miniTurniere/${CT}/geister`).get()).size === 1, "der Lauf kam gar nicht erst an");
  await gastCloud.speichereTurnierRekord(CT, { ...ICH, name: "Cloud Zwei", punkte: 42, nr: 2 });
  erwarte((await gastCloud.turnierRekorde(CT)).length === 1, "der Rekord kam gar nicht erst an");
  await adminCloud.loescheTurnier(CT);
  erwarte(await gastCloud.turnier(CT) === null, "das Turnier ist noch da");
  erwarte((await gastCloud.turnierErgebnisse(CT)).length === 0, "Einträge sind liegen geblieben");
  erwarte((await gast().collection(`miniTurniere/${CT}/geister`).get()).size === 0, "Läufe sind liegen geblieben");
  erwarte((await gastCloud.turnierRekorde(CT)).length === 0, "Rekorde sind liegen geblieben");
});

// Ein grosses Turnier: mehr Einträge, als auf eine Seite gehen – und mehr als
// die 3000, bei denen die Liste einmal stillschweigend aufhörte. Fehlte dort
// jemand, bekäme er in der Gesamtwertung für jedes Spiel den Platz hinter dem
// Letzten.
const GROSS = "gross-a1b2c3d4";
await env.withSecurityRulesDisabled(async (kontext) => {
  const db = kontext.firestore();
  await db.doc(`miniTurniere/${GROSS}`).set(turnierDaten({ name: "Grossturnier", sichtbar: "link" }));
  for (let stapel = 0; stapel < 7; stapel += 1) {
    const schreiben = db.batch();
    for (let i = 0; i < 450; i += 1) {
      const n = stapel * 450 + i;
      const spieler = `mini_gross${String(n).padStart(6, "0")}`;
      const game = n % 10 === 0 ? "fishPond" : "towerStack";
      schreiben.set(db.doc(`miniTurniere/${GROSS}/eintraege/${game}_${spieler}`), {
        game, spieler, name: `S${n}`, punkte: n, versuche: 1, offen: false, updatedAtMs: 1,
      });
    }
    await schreiben.commit();
  }
});
await darf("cloud.js: Ein grosses Turnier kommt vollständig, Seite für Seite", async () => {
  const alle = await gastCloud.turnierErgebnisse(GROSS);
  erwarte(alle.length === 3150, `${alle.length} statt 3150 Einträge`);
  erwarte(new Set(alle.map((e) => e.id)).size === alle.length, "Einträge kamen doppelt");
  const teich = await gastCloud.turnierErgebnisse(GROSS, { game: "fishPond" });
  erwarte(teich.length === 315 && teich.every((e) => e.game === "fishPond"), `${teich.length} statt 315 Einträge im Fischteich`);
});
await darf("cloud.js: Admin löscht auch ein grosses Turnier ganz", async () => {
  await adminCloud.loescheTurnier(GROSS);
  // Nachgesehen wird mit einem frischen Client – wie bei einem neuen Besuch
  // der Turnierseite. Der Gast von eben hält die 3150 Einträge noch in seiner
  // Abfrage; ihn dieselbe Frage noch einmal stellen zu lassen, prüfte den
  // Abgleich im Firestore-SDK (der gegen den Emulator nach so vielen
  // Löschungen minutenlang rechnet), nicht, was in der Datenbank steht.
  const frisch = cloudAls(gast());
  erwarte((await frisch.turnierErgebnisse(GROSS)).length === 0, "Einträge sind liegen geblieben");
  erwarte(await frisch.turnier(GROSS) === null, "das Turnier ist noch da");
});

// Die Presets über cloud.js: speichern, lesen, überschreiben, löschen – als
// Admin. Ein Gast kommt nicht einmal ans Lesen.
await darf("cloud.js: Admin speichert, liest und löscht Presets", async () => {
  await adminCloud.speicherePreset({ name: "Über  cloud.js ", turnier: { name: "Cup", spiele: ["towerStack"], weg: undefined, dauerMs: 86400000 }, gespeichertMs: 5 });
  await adminCloud.speicherePreset({ name: "Cup!", turnier: { name: "Cup!" }, gespeichertMs: 6 });
  await adminCloud.speicherePreset({ name: "Cup?", turnier: { name: "Cup?" }, gespeichertMs: 7 });
  await adminCloud.speicherePreset({ name: "Cup!", turnier: { name: "Cup! neu" }, gespeichertMs: 8 });
  let liste = await adminCloud.presets();
  erwarte(JSON.stringify(liste.map((p) => p.name)) === JSON.stringify(["Cup!", "Cup?", "Über cloud.js"]), JSON.stringify(liste));
  erwarte(liste[0].turnier.name === "Cup! neu" && liste[2].turnier.dauerMs === 86400000 && !("weg" in liste[2].turnier), JSON.stringify(liste));
  for (const p of liste) await adminCloud.loeschePreset(p.name);
  liste = await adminCloud.presets();
  erwarte(liste.length === 0, JSON.stringify(liste));
});
await wirft("cloud.js: Gast liest die Presets", "permission-denied", () => gastCloud.presets());

// --- Sonst gibt es nichts ----------------------------------------------------
// Eine Sammlung, die jemand morgen anlegt, steht nicht offen da, weil niemand
// an eine Regel dafür gedacht hat.
await darfNicht("Gast liest eine erfundene Sammlung", () => gast().collection("was-auch-immer").get());
await darfNicht("Gast schreibt in eine erfundene Sammlung", () => gast().doc("was-auch-immer/x").set({ a: 1 }));
await darfNicht("Admin schreibt in eine erfundene Sammlung", () => admin().doc("was-auch-immer/x").set({ a: 1 }));
await darfNicht("Admin legt sich selbst eine Konto-Sammlung an", () => admin().doc("users/admin").set({ rolle: "admin" }));

// --- Die Realtime Database: der Live-Modus ------------------------------
// Ein Multiplayer liegt unter live/<code>. Lesen darf, wer den Code kennt;
// auflisten lässt sich nichts. Anlegen, steuern (zustand) und aufräumen darf
// nur der Admin. Spieler schreiben ohne Konto nur unter ihrer Kennung: dass
// sie da sind, ihre Punkte je Runde und wo ihre Figur gerade ist – in genau
// dieser Form. Wie bei der Bestenliste prüfen die Regeln, WAS geschrieben
// wird, nicht WER.
const live = {
  gast: () => env.unauthenticatedContext().database(),
  admin: () => env.authenticatedContext("admin", { email: ADMIN_MAIL, email_verified: true }).database(),
  adminOhneVerifikation: () => env.authenticatedContext("admin2", { email: ADMIN_MAIL, email_verified: false }).database(),
  fremder: () => env.authenticatedContext("fremd", { email: "fremd@example.com", email_verified: true }).database(),
};
const ABEND = "live/K7QM";
const LIVE_ICH = "mini_abcdefghijkl";
const abend = (aenderung = {}) => ({
  info: { name: "Familienabend", host: "admin", hostKennung: LIVE_ICH, erstellt: 1, programm: [{ spiel: "towerStack", runden: 2, uebung: 1 }], einstellungen: { zeitlimit: 120, wertung: "platz" }, ...aenderung },
  zustand: { phase: "lobby", nr: -1 },
});
// Gegenprobe: Der Emulator antwortet, und ohne Regeln ginge es. Sonst wäre
// jedes «darf nicht» unten auch ein Netzfehler, der zufällig gleich aussieht.
await darf("Ohne Regeln lässt sich die Realtime Database lesen und beschreiben", () =>
  env.withSecurityRulesDisabled(async (kontext) => {
    const ref = kontext.database().ref("probe");
    await ref.set({ ok: true });
    erwarte((await ref.get()).val()?.ok === true, "nichts zurückgelesen");
    await ref.remove();
  }));
await darfNicht("Gast liest die ganze Realtime Database", () => live.gast().ref("/").get());
await darfNicht("Gast listet alle Multiplayer auf", () => live.gast().ref("live").get());
await darfNicht("Gast legt einen Multiplayer an", () => live.gast().ref(ABEND).set(abend()));
await darfNicht("Fremder mit Konto legt einen Multiplayer an", () => live.fremder().ref(ABEND).set(abend({ host: "fremd" })));
await darfNicht("Admin ohne bestätigte Adresse legt einen Multiplayer an", () => live.adminOhneVerifikation().ref(ABEND).set(abend({ host: "admin2" })));
await darfNicht("Admin legt einen Multiplayer unter fremdem Namen an", () => live.admin().ref(ABEND).set(abend({ host: "jemand" })));
await darfNicht("Admin legt einen Multiplayer mit unmöglichem Code an", () => live.admin().ref("live/k7qm").set(abend()));
await darfNicht("Admin legt einen Multiplayer ohne Programm an", () => live.admin().ref(ABEND).set({ info: { name: "X", host: "admin", erstellt: 1, einstellungen: { a: 1 } }, zustand: { phase: "lobby" } }));
await darfNicht("Admin schmuggelt etwas in den Multiplayer", () => live.admin().ref(ABEND).set({ ...abend(), geheim: { a: 1 } }));
await darf("Admin legt einen Multiplayer an", () => live.admin().ref(ABEND).set(abend()));
await darf("Gast liest den Multiplayer, dessen Code er kennt", () => live.gast().ref(ABEND).get());
await darfNicht("Gast steuert den Multiplayer", () => live.gast().ref(`${ABEND}/zustand`).set({ phase: "runde", nr: 0 }));
await darfNicht("Gast benennt den Multiplayer um", () => live.gast().ref(`${ABEND}/info/name`).set("Meins"));
await darfNicht("Admin setzt eine erfundene Phase", () => live.admin().ref(`${ABEND}/zustand`).set({ phase: "chaos" }));
await darf("Admin startet eine Runde", () => live.admin().ref(`${ABEND}/zustand`).set({ phase: "runde", nr: 0, saat: 12345, startUm: 2, endeUm: 3, dabei: { [LIVE_ICH]: true } }));

const SPIELER = `${ABEND}/spieler/${LIVE_ICH}`;
await darf("Gast tritt bei", () => live.gast().ref(SPIELER).set({ name: "Alain", online: true, seit: 1 }));
await darf("Gast geht offline", () => live.gast().ref(`${SPIELER}/online`).set(false));
await darfNicht("Gast tritt ohne Namen bei", () => live.gast().ref(SPIELER).set({ name: "", online: true }));
await darfNicht("Gast tritt mit endlos langem Namen bei", () => live.gast().ref(SPIELER).set({ name: "X".repeat(25), online: true }));
await darfNicht("Gast tritt mit erfundener Kennung bei", () => live.gast().ref(`${ABEND}/spieler/wer-auch-immer`).set({ name: "A", online: true }));
await darfNicht("Gast schmuggelt ein Feld in seinen Eintrag", () => live.gast().ref(SPIELER).set({ name: "A", online: true, admin: true }));
await darfNicht("Gast tritt einem Multiplayer bei, den es nicht gibt", () => live.gast().ref(`live/ZZZZ/spieler/${LIVE_ICH}`).set({ name: "A", online: true }));

await darf("Gast meldet seine Punkte", () => live.gast().ref(`${ABEND}/punkte/0/${LIVE_ICH}`).set({ p: 42, fertig: false, t: 1500 }));
await darf("Gast meldet sein Ergebnis", () => live.gast().ref(`${ABEND}/punkte/0/${LIVE_ICH}`).set({ p: 57, fertig: true, t: 9000 }));
await darfNicht("Gast meldet negative Punkte", () => live.gast().ref(`${ABEND}/punkte/0/${LIVE_ICH}`).set({ p: -1, fertig: false }));
await darfNicht("Gast meldet unmögliche Punkte", () => live.gast().ref(`${ABEND}/punkte/0/${LIVE_ICH}`).set({ p: 99999999, fertig: true }));
await darfNicht("Gast meldet Punkte für eine erfundene Runde", () => live.gast().ref(`${ABEND}/punkte/abc/${LIVE_ICH}`).set({ p: 1, fertig: true }));
await darfNicht("Gast schmuggelt ein Feld in seine Punkte", () => live.gast().ref(`${ABEND}/punkte/0/${LIVE_ICH}`).set({ p: 1, fertig: true, bonus: 5 }));

await darf("Gast meldet, wo seine Figur ist", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1250, a: 400, b: 120, c: 3, p: 12 }));
await darfNicht("Gast meldet eine Figur ohne Ort", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1250 }));
await darfNicht("Gast meldet einen Ort als Text", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1, a: "links", b: 2 }));
await darf("Gast meldet seine Figur mit den Proben davor", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1350, a: 410, b: 118, c: 3, p: 12, v: "67,402,121,3,12;33,406,119,-3,12" }));
await darfNicht("Gast schmuggelt Fremdes in die Proben davor", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1350, a: 410, b: 118, v: "<b>hallo</b>" }));
await darfNicht("Gast schickt zu viele Proben auf einmal", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1350, a: 410, b: 118, v: "1,2,3,4,5;".repeat(30) }));
await darfNicht("Gast schickt die Proben davor als Zahl", () => live.gast().ref(`${ABEND}/lage/${LIVE_ICH}`).set({ n: 0, t: 1350, a: 410, b: 118, v: 33 }));
await darfNicht("Gast schreibt neben die Spieler", () => live.gast().ref(`${ABEND}/notizen/x`).set("hallo"));

await darfNicht("Gast räumt den Multiplayer weg", () => live.gast().ref(ABEND).remove());

// Der Hinweis auf der Turnierseite: welcher Multiplayer gerade zu einem
// Turnier gehört. Lesen darf jeder, schreiben nur der Admin.
const ZEIGER = "turnierLive/herbst-k3m9x2p7";
await darf("Gast liest, ob zu einem Turnier ein Multiplayer läuft", () => live.gast().ref(ZEIGER).get());
await darfNicht("Gast hängt einen Multiplayer an ein Turnier", () => live.gast().ref(ZEIGER).set({ code: "K7QM", name: "Finale" }));
await darfNicht("Admin hängt einen Multiplayer mit falschem Code an", () => live.admin().ref(ZEIGER).set({ code: "k7", name: "Finale" }));
await darf("Admin hängt einen Multiplayer an ein Turnier", () => live.admin().ref(ZEIGER).set({ code: "K7QM", name: "Finale", seit: 1 }));
await darfNicht("Gast listet alle Turnier-Hinweise auf", () => live.gast().ref("turnierLive").get());
await darf("Admin nimmt den Hinweis wieder weg", () => live.admin().ref(ZEIGER).remove());

// Ein Multiplayer mit langem Code (zehn Zeichen, nicht zu erraten) – und
// liveOffen: welche gerade für alle offen sind. Die Liste lesen darf jeder
// (die Startseite fragt ohne Anmeldung), schreiben nur der Admin, und nur für
// einen Multiplayer, den es gibt.
const LANG = "live/K7QMX2PA9Z";
await darfNicht("Admin legt einen Multiplayer mit zu langem Code an", () => live.admin().ref("live/K7QMX2PA9ZK7QM").set(abend()));
await darf("Admin legt einen Multiplayer mit langem Code an", () => live.admin().ref(LANG).set(abend({ einstellungen: { zeitlimit: 120, sichtbar: "alle" } })));
await darf("Gast liest den Multiplayer, dessen Link er hat", () => live.gast().ref(LANG).get());
await darf("Gast tritt dem Multiplayer mit langem Code bei", () => live.gast().ref(`${LANG}/spieler/${LIVE_ICH}`).set({ name: "Alain", online: true, seit: 1 }));
const OFFEN = "liveOffen/K7QMX2PA9Z";
await darf("Gast liest, welche Multiplayer für alle offen sind", () => live.gast().ref("liveOffen").get());
await darfNicht("Gast macht einen Multiplayer für alle sichtbar", () => live.gast().ref(OFFEN).set({ name: "Finale", seit: 1 }));
await darfNicht("Fremder mit Konto macht einen Multiplayer sichtbar", () => live.fremder().ref(OFFEN).set({ name: "Finale", seit: 1 }));
await darfNicht("Admin zeigt einen Multiplayer, den es nicht gibt", () => live.admin().ref("liveOffen/ZZZZZZZZZZ").set({ name: "Finale", seit: 1 }));
await darfNicht("Admin zeigt einen Multiplayer ohne Namen", () => live.admin().ref(OFFEN).set({ seit: 1 }));
await darfNicht("Admin schmuggelt ein Feld in die offene Liste", () => live.admin().ref(OFFEN).set({ name: "Finale", seit: 1, code: "K7QM" }));
await darf("Admin zeigt den Multiplayer allen", () => live.admin().ref(OFFEN).set({ name: "Finale", seit: 1 }));
await darf("Admin hängt einen Multiplayer mit langem Code an ein Turnier", () => live.admin().ref(ZEIGER).set({ code: "K7QMX2PA9Z", name: "Finale", seit: 1 }));
await darf("Admin stellt ihn auf «nur mit Link»", () => live.admin().ref(`${LANG}/info/einstellungen/sichtbar`).set("link"));
await darfNicht("Gast nimmt ihn aus der offenen Liste", () => live.gast().ref(OFFEN).remove());
await darf("Admin nimmt ihn aus der offenen Liste", () => live.admin().ref(OFFEN).remove());
await darf("Admin nimmt ihn vom Turnier", () => live.admin().ref(ZEIGER).remove());
await darf("Admin räumt den Multiplayer weg", () => live.admin().ref(LANG).remove());
await darf("Admin räumt den Multiplayer weg", () => live.admin().ref(ABEND).remove());

// Live mitschauen (turnier.js, geist.js): Wer im Turnier spielt, schreibt
// unter seiner Kennung, was er gerade tut – ohne Konto, wie die Spieler eines
// Multiplayers, und nur in genau dieser Form. Lesen darf, wer das Turnier
// kennt; über alle Turniere hinweg auflisten lässt sich nichts.
const MIT = `turnierMitschauen/herbst-k3m9x2p7/${LIVE_ICH}`;
const mitRunde = (aenderung = {}) => ({ name: "Alain", runde: { id: "lq8x2k9a", spiel: "towerStack", saat: 12345, start: 1, ...aenderung }, lebt: 1 });
await darf("Gast beginnt eine Runde zum Zuschauen", () => live.gast().ref(MIT).set(mitRunde()));
await darf("Gast schreibt ein Stück seiner Runde", () => live.gast().ref(MIT).update({ "teile/0": JSON.stringify({ jo: 450, o: [[0, 1, 2, 3, 0], [45, 4, 5, 6, 1]] }), lebt: 2 }));
await darf("Gast schreibt die Saat nach", () => live.gast().ref(MIT).update({ "runde/saat": 777, lebt: 3 }));
await darf("Gast meldet das Ende seiner Runde", () => live.gast().ref(MIT).update({ "teile/1": "{}", ende: { p: 42, o: 900 }, lebt: 4 }));
await darf("Gast schaut zu", () => live.gast().ref(MIT).get());
await darf("Gast liest, wer in diesem Turnier gerade spielt", () => live.gast().ref("turnierMitschauen/herbst-k3m9x2p7").get());
await darfNicht("Gast listet alle Turniere zum Zuschauen auf", () => live.gast().ref("turnierMitschauen").get());
await darfNicht("Gast schreibt unter einer erfundenen Kennung", () => live.gast().ref("turnierMitschauen/herbst-k3m9x2p7/wer-auch-immer").set(mitRunde()));
await darfNicht("Gast schreibt in ein Turnier mit unmöglichem Namen", () => live.gast().ref(`turnierMitschauen/HERBST/${LIVE_ICH}`).set(mitRunde()));
await darfNicht("Gast beginnt eine Runde ohne Spiel", () => live.gast().ref(MIT).set({ name: "Alain", runde: { id: "lq8x2k9a", start: 1 }, lebt: 1 }));
await darfNicht("Gast beginnt eine Runde in einem erfundenen Spiel", () => live.gast().ref(MIT).set(mitRunde({ spiel: "<script>" })));
await darfNicht("Gast schmuggelt ein Feld in die Runde", () => live.gast().ref(MIT).set(mitRunde({ bonus: 5 })));
await darfNicht("Gast schmuggelt ein Feld neben die Runde", () => live.gast().ref(MIT).set({ ...mitRunde(), geheim: "x" }));
await darfNicht("Gast schreibt ein riesiges Stück", () => live.gast().ref(`${MIT}/teile/2`).set("x".repeat(8001)));
await darfNicht("Gast schreibt ein Stück mit erfundener Nummer", () => live.gast().ref(`${MIT}/teile/abc`).set("{}"));
await darfNicht("Gast meldet ein Ende ohne Punkte", () => live.gast().ref(`${MIT}/ende`).set({ o: 1 }));
await darfNicht("Gast meldet einen Namen von 25 Zeichen", () => live.gast().ref(`${MIT}/name`).set("X".repeat(25)));

// Dasselbe in der App (geist.js): unter mitschauen/<kennung>, und dazu der
// Zettel in amSpielen, an dem die Startseite sieht, wer gerade spielt. Den
// Zettel lesen alle auf einmal; die Läufe nur je Spieler.
const APP = `mitschauen/${LIVE_ICH}`;
const ZETTEL = `amSpielen/${LIVE_ICH}`;
await darf("Gast beginnt eine Runde in der App", () => live.gast().ref(APP).set(mitRunde()));
await darf("Gast schreibt ein Stück seiner Runde in der App", () => live.gast().ref(APP).update({ "teile/0": JSON.stringify({ jo: 450, o: [[0, 1, 2, 3, 0]] }), lebt: 2 }));
await darf("Gast meldet das Ende seiner Runde in der App", () => live.gast().ref(APP).update({ "teile/1": "{}", ende: { p: 42, o: 900 }, lebt: 4 }));
await darf("Gast schaut in der App zu", () => live.gast().ref(APP).get());
await darfNicht("Gast listet alle Läufe der App auf", () => live.gast().ref("mitschauen").get());
await darfNicht("Gast schreibt in der App unter einer erfundenen Kennung", () => live.gast().ref("mitschauen/wer-auch-immer").set(mitRunde()));
await darfNicht("Gast schmuggelt ein Feld in seinen Lauf in der App", () => live.gast().ref(APP).set({ ...mitRunde(), geheim: "x" }));
await darfNicht("Gast schreibt in der App ein riesiges Stück", () => live.gast().ref(`${APP}/teile/2`).set("x".repeat(8001)));
await darf("Gast legt seinen Zettel hin", () => live.gast().ref(ZETTEL).set({ name: "Alain", spiel: "towerStack", lebt: 1 }));
await darf("Gast sagt, dass er noch spielt", () => live.gast().ref(ZETTEL).update({ lebt: 2 }));
await darf("Gast schreibt seine Punkte auf den Zettel", () => live.gast().ref(ZETTEL).update({ lebt: 2, p: 17 }));
await darfNicht("Gast schreibt negative Punkte auf den Zettel", () => live.gast().ref(`${ZETTEL}/p`).set(-1));
await darf("Gast sagt, dass er fertig ist", () => live.gast().ref(ZETTEL).update({ lebt: 3, fertig: true }));
await darf("Gast liest, wer gerade spielt", () => live.gast().ref("amSpielen").get());
await darfNicht("Gast legt einen Zettel ohne Spiel hin", () => live.gast().ref(ZETTEL).set({ name: "Alain", lebt: 1 }));
await darfNicht("Gast legt einen Zettel für ein erfundenes Spiel hin", () => live.gast().ref(ZETTEL).set({ name: "Alain", spiel: "<b>", lebt: 1 }));
await darfNicht("Gast schmuggelt ein Feld auf den Zettel", () => live.gast().ref(ZETTEL).set({ name: "Alain", spiel: "towerStack", lebt: 1, punkte: 5 }));
await darfNicht("Gast legt einen Zettel unter einer erfundenen Kennung hin", () => live.gast().ref("amSpielen/wer-auch-immer").set({ name: "Alain", spiel: "towerStack", lebt: 1 }));
await darfNicht("Gast überschreibt alle Zettel auf einmal", () => live.gast().ref("amSpielen").set(null));

// Und je Turnier eine Liste solcher Zettel (turnierAmSpielen): Die
// Turnierseite hört sie, die Startseite die der öffentlichen Turniere. Lesen
// darf, wer das Turnier kennt; über alle Turniere hinweg nichts.
const TZETTEL = `turnierAmSpielen/herbst-k3m9x2p7/${LIVE_ICH}`;
await darf("Gast legt seinen Zettel im Turnier hin", () => live.gast().ref(TZETTEL).set({ name: "Alain", spiel: "towerStack", p: 0, lebt: 1 }));
await darf("Gast schreibt seine Punkte im Turnier", () => live.gast().ref(TZETTEL).update({ p: 5, lebt: 2 }));
await darf("Gast ist im Turnier fertig", () => live.gast().ref(TZETTEL).update({ p: 9, lebt: 3, fertig: true }));
await darf("Gast liest, wer im Turnier gerade spielt", () => live.gast().ref("turnierAmSpielen/herbst-k3m9x2p7").get());
await darfNicht("Gast listet die Zettel aller Turniere", () => live.gast().ref("turnierAmSpielen").get());
await darfNicht("Gast legt einen Zettel in ein Turnier mit unmöglichem Namen", () => live.gast().ref(`turnierAmSpielen/HERBST/${LIVE_ICH}`).set({ name: "Alain", spiel: "towerStack", lebt: 1 }));
await darfNicht("Gast legt im Turnier einen Zettel unter erfundener Kennung hin", () => live.gast().ref("turnierAmSpielen/herbst-k3m9x2p7/wer-auch-immer").set({ name: "Alain", spiel: "towerStack", lebt: 1 }));
await darfNicht("Gast schmuggelt im Turnier ein Feld auf den Zettel", () => live.gast().ref(TZETTEL).set({ name: "Alain", spiel: "towerStack", lebt: 1, versuche: 9 }));

// Wer zuschaut, meldet sich beim Spieler (zuschauer/<spieler>/<ich>): Der
// Spieler liest alle, die ihm zuschauen; über alle Spieler hinweg niemand.
const ZU = `zuschauer/${LIVE_ICH}/mini_zuschauerzuschauer`;
await darf("Gast meldet sich als Zuschauer", () => live.gast().ref(ZU).set({ name: "Zoe", lebt: 1 }));
await darf("Gast meldet sich ohne Namen als Zuschauer", () => live.gast().ref(ZU).set({ name: "", lebt: 2 }));
await darf("Gast liest, wer ihm zuschaut", () => live.gast().ref(`zuschauer/${LIVE_ICH}`).get());
await darf("Gast schaut nicht mehr zu", () => live.gast().ref(ZU).remove());
await darfNicht("Gast listet, wem alle zuschauen", () => live.gast().ref("zuschauer").get());
await darfNicht("Gast meldet sich ohne Lebenszeichen", () => live.gast().ref(ZU).set({ name: "Zoe" }));
await darfNicht("Gast meldet einen Zuschauer mit 25 Zeichen", () => live.gast().ref(ZU).set({ name: "X".repeat(25), lebt: 1 }));
await darfNicht("Gast schmuggelt ein Feld in die Meldung", () => live.gast().ref(ZU).set({ name: "Zoe", lebt: 1, spiel: "towerStack" }));
await darfNicht("Gast meldet sich unter einer erfundenen Kennung", () => live.gast().ref(`zuschauer/${LIVE_ICH}/wer-auch-immer`).set({ name: "Zoe", lebt: 1 }));
await darfNicht("Gast meldet sich bei einem erfundenen Spieler", () => live.gast().ref("zuschauer/wer-auch-immer/mini_zuschauerzuschauer").set({ name: "Zoe", lebt: 1 }));
await darfNicht("Gast löscht alle Zuschauer eines Spielers auf einmal", () => live.gast().ref(`zuschauer/${LIVE_ICH}`).set(null));

// --- Die Spiele zu zweit: das Duell (zwei.js) ------------------------------
// Ein Raum unter partie/<raum> (zehn Zeichen, nicht zu erraten), ohne Konto,
// für alle Spiele zu zweit derselbe Ort. Wer eröffnet, sitzt auf a, wer
// dazukommt, auf b – und ist b besetzt, kommt niemand mehr dazu. Ein Zug
// hängt etwas an zuege an, eine neue Partie fängt leer an und schreibt das
// Ergebnis der alten in die Serie. Sonst lässt sich am Stand nichts ändern.
const RAUM = "partie/K7QMX2PA9Z";
const A = { kennung: "mini_aaaaaaaaaaaa", name: "Papa", online: true, seit: 1 };
const B = { kennung: "mini_bbbbbbbbbbbb", name: "Lena", online: true, seit: 2 };
const STAND0 = { zuege: "", beginnt: "a", serie: "", nr: 0, saat: 7 };
const INFO = { spiel: "viererreihe", erstellt: 1 };
const eroeffne = (db, raum = RAUM, a = A, info = INFO) => db.ref(raum).update({ info, a, stand: STAND0 });
await darfNicht("Gast listet alle Partien auf", () => live.gast().ref("partie").get());
await darfNicht("Gast eröffnet eine Partie mit unmöglichem Raum", () => eroeffne(live.gast(), "partie/k7qm"));
await darfNicht("Gast eröffnet eine Partie mit erfundener Kennung", () => eroeffne(live.gast(), RAUM, { ...A, kennung: "wer-auch-immer" }));
await darfNicht("Gast eröffnet eine Partie mit unmöglichem Spiel", () => eroeffne(live.gast(), RAUM, A, { spiel: "<b>", erstellt: 1 }));
await darfNicht("Gast eröffnet eine Partie, die schon läuft", () => live.gast().ref(RAUM).update({ info: INFO, a: A, stand: { ...STAND0, zuege: "333" } }));
await darfNicht("Gast eröffnet eine Partie ohne Saat", () => live.gast().ref(RAUM).update({ info: INFO, a: A, stand: { zuege: "", beginnt: "a", serie: "", nr: 0 } }));
await darfNicht("Gast schreibt einen Stand ohne Raum", () => live.gast().ref(`partie/ZZZZZZZZZZ/stand`).set(STAND0));
await darfNicht("Gast schreibt den ganzen Raum auf einmal", () => live.gast().ref(RAUM).set({ info: INFO, a: A, stand: STAND0 }));
await darf("Gast eröffnet eine Partie", () => eroeffne(live.gast()));
await darf("Gast liest die Partie, deren Raum er kennt", () => live.gast().ref(RAUM).get());
await darfNicht("Gast schmuggelt etwas in den Raum", () => live.gast().ref(`${RAUM}/geheim`).set("x"));
await darfNicht("Gast macht aus der Partie ein anderes Spiel", () => live.gast().ref(`${RAUM}/info`).set({ spiel: "schach", erstellt: 1 }));
await darfNicht("Gast nimmt a einen anderen Platz weg", () => live.gast().ref(`${RAUM}/a`).set({ ...B }));
await darf("a geht offline und kommt zurück", async () => {
  await live.gast().ref(`${RAUM}/a`).update({ online: false });
  await live.gast().ref(`${RAUM}/a`).update({ online: true, seit: 3 });
});
await darfNicht("Gast wirft a aus dem Raum", () => live.gast().ref(`${RAUM}/a`).remove());
await darfNicht("a setzt sich auch auf b", () => live.gast().ref(`${RAUM}/b`).set({ ...A }));
await darfNicht("b kommt mit endlos langem Namen", () => live.gast().ref(`${RAUM}/b`).set({ ...B, name: "X".repeat(25) }));
await darfNicht("b schmuggelt ein Feld in seinen Platz", () => live.gast().ref(`${RAUM}/b`).set({ ...B, admin: true }));
await darfNicht("b setzt sich in einen Raum, den es nicht gibt", () => live.gast().ref("partie/ZZZZZZZZZZ/b").set(B));
await darf("b setzt sich ans Brett", () => live.gast().ref(`${RAUM}/b`).set(B));
await darfNicht("Ein Dritter nimmt b den Platz weg", () => live.gast().ref(`${RAUM}/b`).set({ ...B, kennung: "mini_cccccccccccc", name: "Zoe" }));
await darf("b geht offline", () => live.gast().ref(`${RAUM}/b/online`).set(false));

const STAND = `${RAUM}/stand`;
await darf("a zieht", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "3" }));
await darf("b zieht", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34" }));
await darf("Ein Zug aus mehreren Zeichen, mit Trenner", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34.e2e4" }));
await darfNicht("Einen Zug zurücknehmen", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34" }));
await darfNicht("Einen Zug umschreiben", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "35.e2e4x" }));
await darfNicht("Ein Zug mit fremden Zeichen", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34.e2e4<b>" }));
await darfNicht("Mitten in der Partie wechseln, wer beginnt", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34.e2e4.3", beginnt: "b" }));
await darfNicht("Mitten in der Partie die Serie ändern", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34.e2e4.3", serie: "a" }));
await darfNicht("Mitten in der Partie die Saat ändern", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34.e2e4.3", saat: 8 }));
await darfNicht("Den Stand ohne Serie schreiben", () => live.gast().ref(STAND).set({ zuege: "34.e2e4.3", beginnt: "a", nr: 0, saat: 7 }));
await darf("Züge mit Komma und Strichpunkt (Schiffe versenken: versenkt, die Flotte am Ende)", () => live.gast().ref(STAND).set({ ...STAND0, zuege: "34.e2e4.V26,27,28.Z0,1,2,3;20,28,36;42,43,44;62,63" }));
await darfNicht("Den Stand wegräumen", () => live.gast().ref(STAND).remove());
await darf("Eine neue Partie: leer, eine Partie mehr in der Serie, neue Saat", () => live.gast().ref(STAND).set({ zuege: "", beginnt: "b", serie: "a", nr: 1, saat: 99 }));
await darfNicht("Eine neue Partie, die die Serie umschreibt", () => live.gast().ref(STAND).set({ zuege: "", beginnt: "a", serie: "bb", nr: 2, saat: 1 }));
await darfNicht("Eine neue Partie mit unmöglichem Ergebnis", () => live.gast().ref(STAND).set({ zuege: "", beginnt: "a", serie: "a7", nr: 2, saat: 1 }));
await darfNicht("Eine Partie überspringen", () => live.gast().ref(STAND).set({ zuege: "", beginnt: "a", serie: "au", nr: 3, saat: 1 }));
await darf("Die zweite Partie läuft", () => live.gast().ref(STAND).set({ zuege: "3", beginnt: "b", serie: "a", nr: 1, saat: 99 }));

// Die vier Ziffern zum Abtippen: führen zu einem Raum, den es gibt, und
// sagen, welches Spiel dort läuft – eine Weile lang. Solange sie gelten,
// nimmt sie niemand anderes; ist der Raum voll oder die Zeit um, dürfen sie
// weg.
const CODE = "partieCode/4821";
const bald = () => Date.now() + 60 * 60 * 1000;
const zettel = (aenderung = {}) => ({ raum: "K7QMX2PA9Z", spiel: "viererreihe", bis: bald(), ...aenderung });
await darfNicht("Gast listet alle Codes", () => live.gast().ref("partieCode").get());
await darfNicht("Ein Code mit drei Ziffern", () => live.gast().ref("partieCode/482").set(zettel()));
await darfNicht("Ein Code zu einem Raum, den es nicht gibt", () => live.gast().ref(CODE).set(zettel({ raum: "ZZZZZZZZZZ" })));
await darfNicht("Ein Code mit dem falschen Spiel", () => live.gast().ref(CODE).set(zettel({ spiel: "schach" })));
await darfNicht("Ein Code, der ewig gilt", () => live.gast().ref(CODE).set(zettel({ bis: Date.now() + 24 * 60 * 60 * 1000 })));
await darfNicht("Ein Code, der schon abgelaufen ist", () => live.gast().ref(CODE).set(zettel({ bis: Date.now() - 1000 })));
await darfNicht("Ein Code mit einem Feld zu viel", () => live.gast().ref(CODE).set(zettel({ name: "x" })));
await darf("Ein Code zum Raum", () => live.gast().ref(CODE).set(zettel()));
await darf("Gast liest den Code, den er eingetippt hat", () => live.gast().ref(CODE).get());
await darfNicht("Ein anderer Raum nimmt den Code, solange er gilt", async () => {
  await eroeffne(live.gast(), "partie/ABCDEFGHJK", { ...A, kennung: "mini_dddddddddddd" });
  await live.gast().ref(CODE).set(zettel({ raum: "ABCDEFGHJK" }));
});
await darf("Der Raum merkt sich seinen Code", () => live.gast().ref(`${RAUM}/code`).set("4821"));
await darfNicht("Der Raum ändert seinen Code", () => live.gast().ref(`${RAUM}/code`).set("1234"));
await darfNicht("Ein Code, der zu einem Raum ohne b führt, verschwindet", () => live.gast().ref("partieCode/1111").set(zettel({ raum: "ABCDEFGHJK" })).then(() => live.gast().ref("partieCode/1111").remove()));
await darf("Der Raum ist voll: sein Code darf weg", () => live.gast().ref(CODE).remove());

// Im Turnier: wer wartet (partieOffen/<turnier>/<raum>), mit dem Spiel. Lesen
// darf, wer das Turnier kennt; eintragen nur der, der den Raum eröffnet hat,
// solange er allein ist; weg darf der Eintrag immer (onDisconnect,
// beitreten, abbrechen).
const RAUM3 = "partie/MNPQRSTUVW";
const OFFEN_IM = "partieOffen/familie-k3m9x2p7";
const WARTET = `${OFFEN_IM}/MNPQRSTUVW`;
const mia = { name: "Mia", kennung: "mini_miamiamiamia", spiel: "tictactoe", seit: 1 };
await darf("Mia eröffnet Tic Tac Toe im Turnier", () => eroeffne(live.gast(), RAUM3, { ...A, kennung: "mini_miamiamiamia", name: "Mia" }, { spiel: "tictactoe", erstellt: 1 }));
// Malen und Raten: die Striche gehen über partie/<raum>/live – erst, wenn
// beide da sind, nur Ziffern und Trenner, nicht zu viel.
await darfNicht("Mia malt, bevor jemand da ist", () => live.gast().ref(`${RAUM3}/live/0-0`).set("10,20;30,40"));
await darf("Mia wartet im Turnier", () => live.gast().ref(WARTET).set(mia));
await darf("Gast liest, wer im Turnier wartet", () => live.gast().ref(OFFEN_IM).get());
await darfNicht("Gast listet die Wartenden aller Turniere", () => live.gast().ref("partieOffen").get());
await darfNicht("Gast liest die Wartenden eines Turniers mit unmöglichem Namen", () => live.gast().ref("partieOffen/FAMILIE").get());
await darfNicht("Mia wartet bei einem anderen Spiel, als sie eröffnet hat", () => live.gast().ref(WARTET).set({ ...mia, spiel: "schach" }));
await darfNicht("Jemand anderes wartet im Raum von Mia", () => live.gast().ref(WARTET).set({ ...mia, name: "Max", kennung: "mini_maxmaxmaxmax" }));
await darfNicht("Jemand wartet in einem Raum, den es nicht gibt", () => live.gast().ref(`${OFFEN_IM}/ZZZZZZZZZZ`).set(mia));
await darfNicht("Ein Wartender ohne Namen", () => live.gast().ref(WARTET).set({ ...mia, name: "" }));
await darfNicht("Ein Wartender mit einem Feld zu viel", () => live.gast().ref(WARTET).set({ ...mia, raum: "X" }));
await darf("Lena setzt sich zu Mia", () => live.gast().ref(`${RAUM3}/b`).set(B));
await darf("Mia malt einen Strich (live)", () => live.gast().ref(`${RAUM3}/live/0-0`).set("10,20;30,40|500,500;510,520"));
await darf("Lena sieht die Striche", () => live.gast().ref(`${RAUM3}/live/0-0`).get());
await darf("Mia malt weiter, und löscht alles", async () => {
  await live.gast().ref(`${RAUM3}/live/0-0`).set("10,20;30,40|500,500;510,520;600,600");
  await live.gast().ref(`${RAUM3}/live/0-0`).set("");
});
await darfNicht("Ein Strich mit fremden Zeichen", () => live.gast().ref(`${RAUM3}/live/0-1`).set("10,20<b>"));
await darfNicht("Ein Bild, das viel zu gross ist", () => live.gast().ref(`${RAUM3}/live/0-1`).set("1,".repeat(20001)));
await darfNicht("Live an einem Ort, der kein Stück einer Partie ist", () => live.gast().ref(`${RAUM3}/live/abc`).set("10,20"));
await darfNicht("Live als etwas anderes als Text", () => live.gast().ref(`${RAUM3}/live/0-2`).set({ x: 1 }));
await darfNicht("Ist der Raum voll, wartet niemand mehr darin", () => live.gast().ref(WARTET).set({ ...mia, seit: 2 }));
await darf("Der Eintrag darf weg", () => live.gast().ref(WARTET).remove());

// Die Spielzeit der Spiele ohne Bestenliste (spielzeit.js): Schreiben darf sie
// jeder unter seiner Kennung, lesen nur der Admin – auf der Startseite, im
// Wochencup und im Turnier soll nirgends stehen, wer das gerade spielt.
const SERVERZEIT = { ".sv": "timestamp" };
const BESUCH = `spielzeit/${LIVE_ICH}-abcdefghijkl`;
const besuch = (mehr = {}) => ({ kennung: LIVE_ICH, name: "Mia", spiel: "himmelszauber", art: "allein", turnier: "herbst-k3m9x2p7", ms: 5000, lebt: SERVERZEIT, fertig: false, ...mehr });
await darf("Gast schreibt, dass er ein eigenes Spiel spielt", () => live.gast().ref(BESUCH).update(besuch()));
await darf("Gast spielt weiter", () => live.gast().ref(BESUCH).update(besuch({ ms: 25000 })));
await darf("Gast hört auf", () => live.gast().ref(BESUCH).update(besuch({ ms: 31000, fertig: true })));
await darf("Gast spielt ein Duell, ohne Turnier", () => {
  const { turnier, ...rest } = besuch({ spiel: "schach", art: "duell", mit: "Leo" });
  void turnier;
  return live.gast().ref(`spielzeit/${LIVE_ICH}-duellduell12`).update(rest);
});
await darfNicht("Gast liest, wer was spielt", () => live.gast().ref("spielzeit").get());
await darfNicht("Gast liest den eigenen Eintrag", () => live.gast().ref(BESUCH).get());
await darfNicht("Fremder mit Konto liest, wer was spielt", () => live.fremder().ref("spielzeit").get());
await darfNicht("Admin ohne bestätigte Adresse liest, wer was spielt", () => live.adminOhneVerifikation().ref("spielzeit").get());
await darf("Admin liest, was seit gestern gespielt wurde", async () => {
  const s = await live.admin().ref("spielzeit").orderByChild("lebt").startAt(Date.now() - 86400000).get();
  erwarte(s.numChildren() === 2, `${s.numChildren()} Einträge statt 2`);
});
await darfNicht("Gast löscht einen Eintrag", () => live.gast().ref(BESUCH).remove());
await darfNicht("Gast schreibt unter einer fremden Kennung", () => live.gast().ref(BESUCH).update(besuch({ kennung: "mini_miamiamiamia" })));
await darfNicht("Ein Eintrag mit erfundener Uhrzeit", () => live.gast().ref(BESUCH).update(besuch({ lebt: 1 })));
await darfNicht("Ein Eintrag mit mehr als zwölf Stunden", () => live.gast().ref(BESUCH).update(besuch({ ms: 43200001 })));
await darfNicht("Ein Eintrag mit erfundener Art", () => live.gast().ref(BESUCH).update(besuch({ art: "heimlich" })));
await darfNicht("Ein Eintrag mit einem Feld zu viel", () => live.gast().ref(BESUCH).update(besuch({ punkte: 3 })));
await darfNicht("Ein Eintrag ohne Namen", () => live.gast().ref(BESUCH).update(besuch({ name: "" })));
await darfNicht("Ein Eintrag an einem unmöglichen Ort", () => live.gast().ref("spielzeit/irgendwo").update(besuch()));
await darf("Admin löscht, was zu einer Kennung gehört", async () => {
  const s = await live.admin().ref("spielzeit").orderByChild("kennung").equalTo(LIVE_ICH).get();
  await live.admin().ref("spielzeit").update(Object.fromEntries(Object.keys(s.val()).map((id) => [id, null])));
  erwarte(!(await live.admin().ref("spielzeit").get()).exists(), "es steht noch etwas da");
});

// Die Spielrunde: Was darf ihre Leitung, die kein Konto hat?
await pruefeSpielrunde({ darf, darfNicht, gast: live.gast, admin: live.admin, fremder: live.fremder });

await env.cleanup();

console.log(`${geprueft} Zugriffe gegen die Regeln geprüft.`);
if (befunde.length) {
  console.error(`\n${befunde.length} Befund${befunde.length === 1 ? "" : "e"}:`);
  befunde.forEach((b) => console.error(`  - ${b}`));
  process.exit(1);
}
console.log("Die Regeln tun, was sie sagen.");
