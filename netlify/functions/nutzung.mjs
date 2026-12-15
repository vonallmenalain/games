/*
 * Die Nutzung der Datenbank – für den Adminbereich.
 * ---------------------------------------------------------------------------
 * Wie viele Dokumente Firestore gelesen, geschrieben und gelöscht hat, steht
 * nicht in Firestore selbst, sondern in Cloud Monitoring – dieselben Zahlen,
 * die die Firebase-Konsole unter «Nutzung und Abrechnung» zeigt. Der Browser
 * kommt da nicht heran: Es braucht ein Google-Konto mit dem Recht, Messwerte
 * zu lesen. Diese Netlify Function hat eines – ein eigenes Dienstkonto, das
 * nur das darf («Monitoring-Betrachter») – und gibt die Zahlen je Tag heraus,
 * und zwar nur dem Admin.
 *
 *   GET /api/nutzung      Authorization: Bearer <Firebase-ID-Token>
 *
 *   200  { stand, zone, heute, tage: [{ tag, lesen, schreiben, loeschen }],
 *          kontingent: { lesen, schreiben, loeschen },
 *          speicher: { bytes, standMs, gratis, tage: [{ tag, bytes }] } }
 *   401  ohne gültige Anmeldung      403  angemeldet, aber nicht der Admin
 *   503  noch nicht eingerichtet     502  Google antwortet nicht wie erwartet
 *
 * Wer Admin ist, sagt das ID-Token, das Firebase beim Anmelden ausstellt:
 * von Google signiert (die Schlüssel stehen öffentlich unter SCHLUESSEL), für
 * dieses Projekt, nicht abgelaufen, mit bestätigter Adresse aus ADMINS –
 * dieselbe Liste wie in firestore.rules und admin.js (scripts/pruefen.mjs
 * hält sie zusammen).
 *
 * Die Tage sind die der Firebase-Konsole: Das Gratiskontingent gilt je Tag
 * nach pazifischer Zeit (America/Los_Angeles), bei uns also meist von 9 Uhr
 * bis 9 Uhr. Gerechnet wird in ganzen Stunden – eine Abfrage bis zur letzten
 * vollen Stunde, eine für die angebrochene –, so fällt keine Stunde auf den
 * falschen Tag. Google zeigt eine Minute erst nach bis zu vier Minuten.
 *
 * Gelesen wird je Zahl der neuere Messwert (document/read_ops_count, je
 * Datenbank); kommt dafür gar nichts, der ältere (document/read_count).
 * Beide zählen dasselbe; welchen ein Projekt füllt, hängt an seinem Alter.
 *
 * Dazu, wie viel Platz die Datenbank belegt – Daten und Indexe zusammen
 * (storage/data_and_index_storage_bytes), der letzte Wert und je Tag der
 * letzte. Für das Controlling der Läufe im Bereich Anti-Cheat (admin.js):
 * Wie viele Dokumente es sind, sagt Cloud Monitoring nicht, wie viel Platz
 * sie brauchen schon – und das ohne einen einzigen Lesevorgang in Firestore.
 * Kommt dafür nichts oder geht es schief, ist speicher null und der Rest
 * trotzdem da.
 *
 * Einzurichten einmal: FIREBASE.md, «Die Nutzung im Adminbereich». Zwei
 * Umgebungsvariablen in Netlify:
 *
 *   NUTZUNG_KONTO        die Adresse des Dienstkontos (client_email)
 *   NUTZUNG_SCHLUESSEL   sein privater Schlüssel (private_key), ganz, mit
 *                        «-----BEGIN PRIVATE KEY-----» und dem Ende
 *
 * Nur Web Crypto und fetch, keine Pakete – geprüft wird sie ohne Netlify und
 * ohne Netz in scripts/pruefen.mjs (mit einem nachgemachten Google).
 */

// Dasselbe Projekt wie in cloud.js, dieselben Admins wie in firestore.rules –
// scripts/pruefen.mjs hält sie zusammen.
const PROJEKT = "games-a0cd4";
const ADMINS = ["alain.sc2@gmail.com"];

const ZONE = "America/Los_Angeles";
const TAGE = 14;
// Das Gratiskontingent je Tag (Spark und Blaze gleich).
const KONTINGENT = { lesen: 50000, schreiben: 20000, loeschen: 20000 };
const MESSWERTE = {
  lesen: ["firestore.googleapis.com/document/read_ops_count", "firestore.googleapis.com/document/read_count"],
  schreiben: ["firestore.googleapis.com/document/write_ops_count", "firestore.googleapis.com/document/write_count"],
  loeschen: ["firestore.googleapis.com/document/delete_ops_count", "firestore.googleapis.com/document/delete_count"],
};
// Kein Zähler, sondern ein Stand (GAUGE): je Stunde der höchste Wert.
const SPEICHER = "firestore.googleapis.com/storage/data_and_index_storage_bytes";
// Gratis gespeichert (Spark und Blaze gleich): 1 GiB.
const SPEICHER_GRATIS = 1024 * 1024 * 1024;

const SCHLUESSEL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const AUSSTELLER = `https://securetoken.google.com/${PROJEKT}`;
const TOKEN = "https://oauth2.googleapis.com/token";
const MONITORING = `https://monitoring.googleapis.com/v3/projects/${PROJEKT}/timeSeries`;
const RECHT = "https://www.googleapis.com/auth/monitoring.read";
const WARTEN_MS = 8000;
// So viel darf die Uhr hier und bei Google auseinander sein.
const SPIEL_S = 300;
const STUNDE = 60 * 60 * 1000;
const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };

// Auch für /api/widget (netlify/functions/widget/widget.mjs), wie umgebung
// und pruefeAnmeldung.
export class Antwort extends Error {
  constructor(status, text, mehr = {}) {
    super(text);
    this.status = status;
    this.mehr = mehr;
  }
}

// --- Base64url, ohne Buffer: dieselbe Datei läuft in Node und anderswo. ----
function ausB64url(text) {
  const b64 = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const roh = atob(b64 + "===".slice((b64.length + 3) % 4));
  return Uint8Array.from(roh, (z) => z.charCodeAt(0));
}
function zuB64url(bytes) {
  let roh = "";
  for (const b of bytes) roh += String.fromCharCode(b);
  return btoa(roh).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const kodiert = (text) => new TextEncoder().encode(text);
const jsonAus = (teil) => JSON.parse(new TextDecoder().decode(ausB64url(teil)));
const signal = () => AbortSignal.timeout(WARTEN_MS);

export function umgebung(name) {
  const wert = globalThis.Netlify?.env?.get?.(name) ?? globalThis.process?.env?.[name];
  return typeof wert === "string" ? wert.trim() : "";
}

// Was zwischen zwei Aufrufen bleibt, solange Netlify die Function warm hält.
let schluesselLager = { bisMs: 0, geholtMs: 0, je: new Map() };
let zugang = { konto: "", token: "", bisMs: 0 };
export function vergiss() {
  schluesselLager = { bisMs: 0, geholtMs: 0, je: new Map() };
  zugang = { konto: "", token: "", bisMs: 0 };
}

// --- Wer fragt? ----------------------------------------------------------------
// Google wechselt die Schlüssel ab und zu: Ein unbekannter holt sie neu –
// aber höchstens einmal in der Minute, sonst liesse sich die Function mit
// erfundenen Kennungen zum Dauerholen bringen.
async function schluesselVon(kid, jetzt) {
  const frisch = jetzt < schluesselLager.bisMs;
  if (frisch && (schluesselLager.je.has(kid) || jetzt - schluesselLager.geholtMs < 60 * 1000)) return schluesselLager.je.get(kid) || null;
  const antwort = await fetch(SCHLUESSEL, { signal: signal() });
  if (!antwort.ok) throw new Antwort(502, `Die Schlüssel von Firebase sind nicht zu haben (${antwort.status}).`);
  const { keys = [] } = await antwort.json();
  const je = new Map();
  for (const k of keys) {
    if (k?.kty !== "RSA" || !k.kid || !k.n || !k.e) continue;
    je.set(k.kid, await crypto.subtle.importKey("jwk", { kty: "RSA", n: k.n, e: k.e, alg: "RS256", ext: true }, RSA, false, ["verify"]));
  }
  const alter = Number(/max-age=(\d+)/.exec(antwort.headers.get("cache-control") || "")?.[1]) || 3600;
  schluesselLager = { bisMs: jetzt + alter * 1000, geholtMs: jetzt, je };
  return je.get(kid) || null;
}

/*
 * Das ID-Token prüfen, wie Firebase es für fremde Bibliotheken beschreibt:
 * RS256 mit einem der veröffentlichten Schlüssel, aud = Projekt, iss =
 * securetoken/Projekt, nicht abgelaufen, nicht aus der Zukunft, mit sub.
 * Gibt die Adresse zurück oder wirft eine Antwort (401/403).
 */
export async function pruefeAnmeldung(token, jetzt = Date.now()) {
  const teile = String(token || "").split(".");
  if (teile.length !== 3 || teile.some((t) => !t)) throw new Antwort(401, "Nicht angemeldet.");
  let kopf;
  let inhalt;
  try {
    kopf = jsonAus(teile[0]);
    inhalt = jsonAus(teile[1]);
  } catch { throw new Antwort(401, "Die Anmeldung ist nicht lesbar."); }
  if (kopf?.alg !== "RS256" || typeof kopf.kid !== "string") throw new Antwort(401, "Die Anmeldung ist nicht von Firebase.");
  const schluessel = await schluesselVon(kopf.kid, jetzt);
  let echt = false;
  if (schluessel) {
    try {
      echt = await crypto.subtle.verify(RSA, schluessel, ausB64url(teile[2]), kodiert(`${teile[0]}.${teile[1]}`));
    } catch { echt = false; }
  }
  if (!echt) throw new Antwort(401, "Die Anmeldung ist nicht von Firebase.");
  const s = Math.floor(jetzt / 1000);
  if (inhalt.aud !== PROJEKT || inhalt.iss !== AUSSTELLER) throw new Antwort(401, "Die Anmeldung gilt für ein anderes Projekt.");
  if (!(Number(inhalt.exp) > s)) throw new Antwort(401, "Die Anmeldung ist abgelaufen.");
  if (!(Number(inhalt.iat) <= s + SPIEL_S) || (inhalt.auth_time !== undefined && !(Number(inhalt.auth_time) <= s + SPIEL_S))) {
    throw new Antwort(401, "Die Anmeldung kommt aus der Zukunft.");
  }
  if (typeof inhalt.sub !== "string" || !inhalt.sub) throw new Antwort(401, "Die Anmeldung nennt niemanden.");
  const adresse = String(inhalt.email || "").toLowerCase();
  if (inhalt.email_verified !== true || !ADMINS.includes(adresse)) throw new Antwort(403, "Nur für den Admin.");
  return adresse;
}

// --- Das Dienstkonto bei Google anmelden ------------------------------------
// Der Schlüssel, wie er in der JSON-Datei steht – auch mit «\n» statt echten
// Zeilen oder in Anführungszeichen, wie er beim Kopieren gern ankommt.
function schluesselBytes(pem) {
  const text = String(pem).trim().replace(/^"|"$/g, "").replace(/\\n/g, "\n");
  const kern = text.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  if (!text.includes("BEGIN PRIVATE KEY") || !kern) throw new Antwort(503, "NUTZUNG_SCHLUESSEL ist kein privater Schlüssel (-----BEGIN PRIVATE KEY----- …).", { einrichten: true });
  return ausB64url(kern.replace(/\+/g, "-").replace(/\//g, "_"));
}

async function googleZugang(konto, pem, jetzt) {
  if (zugang.konto === konto && zugang.token && zugang.bisMs > jetzt + 60 * 1000) return zugang.token;
  let schluessel;
  try {
    schluessel = await crypto.subtle.importKey("pkcs8", schluesselBytes(pem), RSA, false, ["sign"]);
  } catch (fehler) {
    if (fehler instanceof Antwort) throw fehler;
    throw new Antwort(503, "NUTZUNG_SCHLUESSEL lässt sich nicht lesen.", { einrichten: true });
  }
  const s = Math.floor(jetzt / 1000);
  const kopf = zuB64url(kodiert(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const inhalt = zuB64url(kodiert(JSON.stringify({ iss: konto, scope: RECHT, aud: TOKEN, iat: s, exp: s + 3600 })));
  const unterschrift = zuB64url(new Uint8Array(await crypto.subtle.sign(RSA, schluessel, kodiert(`${kopf}.${inhalt}`))));
  const antwort = await fetch(TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${kopf}.${inhalt}.${unterschrift}` }).toString(),
    signal: signal(),
  });
  if (!antwort.ok) {
    const grund = (await antwort.json().catch(() => ({})))?.error || antwort.status;
    throw new Antwort(antwort.status === 400 || antwort.status === 401 ? 503 : 502,
      `Google nimmt das Dienstkonto nicht an (${grund}). Stimmen NUTZUNG_KONTO und NUTZUNG_SCHLUESSEL?`, { einrichten: antwort.status === 400 || antwort.status === 401 });
  }
  const { access_token: token, expires_in: dauer } = await antwort.json();
  if (!token) throw new Antwort(502, "Google gibt keinen Zugang heraus.");
  zugang = { konto, token, bisMs: jetzt + (Number(dauer) || 3600) * 1000 };
  return token;
}

// --- Die Zahlen -------------------------------------------------------------
// Googles eigene Begründung, kurz – sie sagt oft genau, was fehlt.
async function googleSagt(antwort) {
  const text = String((await antwort.json().catch(() => ({})))?.error?.message || "").replace(/\s+/g, " ").trim();
  return text.length > 220 ? `${text.slice(0, 219)}…` : text;
}

// Ein Messwert über alle Datenbanken und Arten zusammen, in Stücken von
// periodeS Sekunden: [{ endeMs, wert }]. Ein Zähler wird je Stück
// zusammengezählt (ALIGN_SUM), ein Stand wie der Speicher nicht (ALIGN_MAX).
async function messung(token, konto, typ, vonMs, bisMs, periodeS, ausrichten = "ALIGN_SUM") {
  const punkte = [];
  let seite = "";
  for (let runde = 0; runde < 5; runde += 1) {
    const frage = new URLSearchParams({
      filter: `metric.type = "${typ}"`,
      "interval.startTime": new Date(vonMs).toISOString(),
      "interval.endTime": new Date(bisMs).toISOString(),
      "aggregation.alignmentPeriod": `${periodeS}s`,
      "aggregation.perSeriesAligner": ausrichten,
      "aggregation.crossSeriesReducer": "REDUCE_SUM",
    });
    if (seite) frage.set("pageToken", seite);
    const antwort = await fetch(`${MONITORING}?${frage}`, { headers: { authorization: `Bearer ${token}` }, signal: signal() });
    if (antwort.status === 403) {
      // Zwei Gründe sehen gleich aus: die API ist aus, oder die Rolle fehlt.
      const grund = await googleSagt(antwort);
      if (/SERVICE_DISABLED|has not been used|is disabled/i.test(grund)) {
        throw new Antwort(503, "Die Cloud Monitoring API ist im Projekt ausgeschaltet – in der Google Cloud Console unter «APIs und Dienste» einschalten.", { einrichten: true });
      }
      // Welches Konto, steht dabei: Die Rolle muss genau dieses haben, im
      // Projekt PROJEKT – in Netlify ist der Wert als Geheimnis nicht mehr
      // zu sehen.
      throw new Antwort(503, `Das Dienstkonto ${konto} darf keine Messwerte lesen – fehlt ihm im Projekt ${PROJEKT} die Rolle «Monitoring-Betrachter» (Monitoring Viewer)?${grund ? ` Google sagt: «${grund}»` : ""}`, { einrichten: true });
    }
    if (!antwort.ok) {
      const grund = await googleSagt(antwort);
      throw new Antwort(502, `Cloud Monitoring antwortet mit ${antwort.status}${grund ? ` («${grund}»)` : ""}.`);
    }
    const daten = await antwort.json();
    for (const reihe of daten.timeSeries || []) {
      for (const p of reihe.points || []) {
        const endeMs = Date.parse(p?.interval?.endTime);
        const wert = Number(p?.value?.int64Value ?? p?.value?.doubleValue ?? 0);
        if (Number.isFinite(endeMs) && Number.isFinite(wert)) punkte.push({ endeMs, wert });
      }
    }
    seite = daten.nextPageToken || "";
    if (!seite) break;
  }
  return punkte;
}

const tagFormat = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
export const tagIn = (ms) => tagFormat.format(new Date(ms));

// Wie viel Platz die Datenbank belegt: der letzte Wert, und je Tag der
// letzte dieses Tages (null, wo Google nichts hat). Ohne Werte null.
async function speicherJeTag(token, konto, tage, vonMs, jetzt) {
  const punkte = await messung(token, konto, SPEICHER, vonMs, jetzt, 3600, "ALIGN_MAX");
  if (!punkte.length) return null;
  punkte.sort((a, b) => a.endeMs - b.endeMs);
  const jeTag = new Map();
  punkte.forEach(({ endeMs, wert }) => jeTag.set(tagIn(endeMs - 1), wert));
  const letzter = punkte[punkte.length - 1];
  return {
    bytes: letzter.wert,
    standMs: letzter.endeMs,
    gratis: SPEICHER_GRATIS,
    tage: tage.map((tag) => ({ tag, bytes: jeTag.has(tag) ? jeTag.get(tag) : null })),
  };
}

/*
 * Die letzten TAGE Tage nach pazifischer Zeit, heute zuletzt. Je Zahl zwei
 * Abfragen: die vollen Stunden bis zur letzten vollen (jede Stunde gehört
 * ganz zu einem Tag – die Zeitzonen wechseln zur vollen Stunde), und die
 * angebrochene Stunde für sich.
 */
export async function nutzungJeTag({ konto, schluessel, jetzt = Date.now() }) {
  const token = await googleZugang(konto, schluessel, jetzt);
  const volleStunde = Math.floor(jetzt / STUNDE) * STUNDE;
  // Weit genug zurück für den ältesten Tag, auch über eine Umstellung der Uhr.
  const vonMs = volleStunde - (TAGE * 24 + 2) * STUNDE;
  const angebrochenS = Math.max(60, Math.ceil((jetzt - volleStunde) / 60000) * 60);
  const tage = [];
  for (let h = 0; tage.length < TAGE; h += 1) {
    const tag = tagIn(jetzt - h * STUNDE);
    if (!tage.includes(tag)) tage.push(tag);
  }
  tage.reverse();
  const zahlen = new Map(tage.map((tag) => [tag, { tag, lesen: 0, schreiben: 0, loeschen: 0 }]));

  const lies = async (art) => {
    for (const typ of MESSWERTE[art]) {
      const [voll, angebrochen] = await Promise.all([
        volleStunde > vonMs ? messung(token, konto, typ, vonMs, volleStunde, 3600) : [],
        jetzt > volleStunde ? messung(token, konto, typ, volleStunde, jetzt, angebrochenS) : [],
      ]);
      if (!voll.length && !angebrochen.length) continue;
      // Eine volle Stunde endet zur vollen Stunde und gehört zum Tag kurz davor.
      voll.forEach(({ endeMs, wert }) => { const z = zahlen.get(tagIn(endeMs - 1)); if (z) z[art] += wert; });
      angebrochen.forEach(({ wert }) => { zahlen.get(tagIn(jetzt))[art] += wert; });
      return typ;
    }
    return "";
  };
  const [[lesen, schreiben, loeschen], speicher] = await Promise.all([
    Promise.all(["lesen", "schreiben", "loeschen"].map(lies)),
    // Der Speicher ist eine Zugabe: Geht er schief, bleiben die Zahlen.
    speicherJeTag(token, konto, tage, vonMs, jetzt).catch(() => null),
  ]);
  return {
    stand: jetzt,
    zone: ZONE,
    heute: tagIn(jetzt),
    tage: [...zahlen.values()],
    kontingent: KONTINGENT,
    messwerte: { lesen, schreiben, loeschen },
    speicher,
  };
}

export default async function nutzung(request) {
  const kopf = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  const antworte = (status, daten) => new Response(JSON.stringify(daten), { status, headers: kopf });
  if (request.method !== "GET") return antworte(405, { fehler: "Nur GET." });
  try {
    // Zuerst, wer fragt – auch ob eingerichtet ist, erfährt nur der Admin.
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    await pruefeAnmeldung(token);
    const konto = umgebung("NUTZUNG_KONTO");
    const schluessel = umgebung("NUTZUNG_SCHLUESSEL");
    if (!konto || !schluessel) {
      throw new Antwort(503, "Die Nutzung ist noch nicht eingerichtet: In Netlify fehlen NUTZUNG_KONTO und NUTZUNG_SCHLUESSEL.", { einrichten: true });
    }
    return antworte(200, await nutzungJeTag({ konto, schluessel }));
  } catch (fehler) {
    if (fehler instanceof Antwort) return antworte(fehler.status, { fehler: fehler.message, ...fehler.mehr });
    // Zeitüberschreitung, kein Netz: nichts, was der Admin richten kann.
    return antworte(502, { fehler: `Google ist gerade nicht zu erreichen (${fehler?.name || "Fehler"}).` });
  }
}

export const config = { path: "/api/nutzung" };
