/*
 * Die Vorschau eines Turnierlinks – mit dem Namen des Turniers.
 * ---------------------------------------------------------------------------
 * Wer einen Link in WhatsApp, Signal oder iMessage schickt, bekommt darunter
 * ein Kärtchen: Bild, Titel, ein Satz. Das liest der Messenger aus dem HTML
 * der Seite (og:title, og:description), ohne ein Skript laufen zu lassen. Die
 * Turnierseite ist aber für alle Turniere dieselbe Datei (turnier.html) –
 * ohne Hilfe stünde unter jedem Turnierlink dasselbe.
 *
 * Diese Edge Function hilft: Netlify ruft sie vor dem Ausliefern auf.
 *
 *   /turnier?t=<id>   holt den Namen (und die Beschreibung) des Turniers aus
 *                     Firestore und schreibt ihn in die Vorschau: Titel ist
 *                     der Name, darunter die Beschreibung – hat das Turnier
 *                     keine, steht darunter nichts (kein «Turnier · arcade»:
 *                     Wer den Link bekommt, kennt die arcade meist gar
 *                     nicht). Der Rest der Seite bleibt, wie er ist.
 *   /woche            der Wochencup der laufenden Woche: weiter auf
 *                     /turnier?t=woche-JJJJ-WW (wochenKennung).
 *   /<id>             der eigene Link (admin.js, «Eigener Link"): Liegt dort
 *                     keine Datei und gibt es das Turnier, geht es gleich
 *                     weiter auf /turnier?t=<id> – auch für den Messenger,
 *                     der so die Vorschau mit dem Namen bekommt. Ohne diese
 *                     Function leitet 404.html im Browser weiter
 *                     (scripts/seiten-bauen.mjs, weiterSeite).
 *
 * Gelesen wird über die REST-Schnittstelle von Firestore, ohne Konto: Ein
 * einzelnes Turnier darf jeder lesen, der seine Kennung kennt
 * (firestore.rules) – und wer den Link hat, kennt sie. Geht dabei etwas
 * schief (kein Netz, zu langsam, kein Turnier), kommt die Seite unverändert:
 * Die Vorschau ist eine Zugabe, nie ein Grund, dass eine Seite nicht lädt.
 *
 * Keine Geheimnisse, keine Umgebungsvariablen. Geprüft wird sie ohne Netlify
 * in scripts/pruefen.mjs (mit einem nachgemachten Firestore).
 */

// Dasselbe Projekt wie in cloud.js – scripts/pruefen.mjs hält die beiden
// zusammen.
const PROJEKT = "games-a0cd4";
// Die Kennung eines Turniers, wie firestore.rules sie verlangt (istTurnier).
const KENNUNG = /^[a-z0-9-]{6,48}$/;
// Länger wartet niemand auf eine Vorschau – und kein Spieler auf seine Seite.
const WARTEN_MS = 1500;
const BESCHREIBUNG_MAX = 140;

/*
 * /woche: der Wochencup der laufenden Woche. Seine Kennung ist die
 * Kalenderwoche nach ISO 8601, nach Schweizer Zeit – dieselbe Rechnung wie in
 * turnier.js (wocheVon) und in 404.html (scripts/seiten-bauen.mjs,
 * weiterSeite); scripts/pruefen.mjs hält die drei zusammen.
 */
export function wochenKennung(ms = Date.now()) {
  const teile = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
    .formatToParts(new Date(ms)).forEach(({ type, value }) => { teile[type] = value; });
  const tag = 24 * 60 * 60 * 1000;
  const wt = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(teile.weekday);
  const montag = Date.UTC(Number(teile.year), Number(teile.month) - 1, Number(teile.day)) - ((wt + 6) % 7) * tag;
  const donnerstag = new Date(montag + 3 * tag);
  const jahr = donnerstag.getUTCFullYear();
  const kw = 1 + Math.floor((donnerstag.getTime() - Date.UTC(jahr, 0, 1)) / (7 * tag));
  return `woche-${jahr}-${String(kw).padStart(2, "0")}`;
}

export async function turnierDaten(id) {
  const felder = ["name", "beschreibung"].map((f) => `mask.fieldPaths=${f}`).join("&");
  const adresse = `https://firestore.googleapis.com/v1/projects/${PROJEKT}/databases/(default)/documents/miniTurniere/${id}?${felder}`;
  const antwort = await fetch(adresse, { signal: AbortSignal.timeout(WARTEN_MS) });
  if (antwort.status === 404) return null;
  if (!antwort.ok) throw new Error(`Firestore antwortet mit ${antwort.status}`);
  const daten = await antwort.json();
  const name = String(daten?.fields?.name?.stringValue || "").trim();
  if (!name) return null;
  return { name, beschreibung: String(daten?.fields?.beschreibung?.stringValue || "").replace(/\s+/g, " ").trim() };
}

const sicher = (text) => String(text)
  .replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function gekuerzt(text, max) {
  if (text.length <= max) return text;
  const stueck = text.slice(0, max - 1);
  const wort = stueck.lastIndexOf(" ");
  return `${(wort > max * 0.6 ? stueck.slice(0, wort) : stueck).replace(/[\s,;:.–-]+$/, "")} …`;
}

// Titel und Satz der Vorschau in die Seite schreiben – nur in die Stellen,
// die es schon gibt. Ohne Beschreibung fallen beide Sätze (og:description
// und description) ganz weg: Fehlt nur der eine, nähme WhatsApp den anderen.
export function mitVorschau(html, { name, beschreibung }) {
  const titel = sicher(name);
  const satz = beschreibung ? sicher(gekuerzt(beschreibung, BESCHREIBUNG_MAX)) : "";
  const setze = (text, muster, wert) => text.replace(muster, (_, vorne, hinten) => `${vorne}${wert}${hinten}`);
  const satzZeile = (text, muster) => (satz ? setze(text, muster, satz) : text.replace(new RegExp(`[ \\t]*${muster.source}[ \\t]*\\r?\\n?`), ""));
  let raus = html;
  raus = setze(raus, /(<meta property="og:title" content=")[^"]*(" \/>)/, titel);
  raus = satzZeile(raus, /(<meta property="og:description" content=")[^"]*(" \/>)/);
  raus = satzZeile(raus, /(<meta name="description" content=")[^"]*(" \/>)/);
  raus = setze(raus, /(<title>)[^<]*(<\/title>)/, `${titel} · Turnier · arcade`);
  return raus;
}

export default async function turnierVorschau(request, context) {
  const adresse = new URL(request.url);

  // Der Wochencup: weiter zur Turnierseite der laufenden Woche – dort holt
  // die Vorschau gleich seinen Namen und seine Spiele.
  if (adresse.pathname === "/woche" || adresse.pathname === "/woche/") {
    return Response.redirect(new URL(`/turnier?t=${wochenKennung()}`, adresse), 302);
  }

  if (adresse.pathname === "/turnier") {
    const seite = await context.next();
    const id = (adresse.searchParams.get("t") || "").trim();
    if (!KENNUNG.test(id) || seite.status !== 200 || !(seite.headers.get("content-type") || "").includes("text/html")) return seite;
    let turnier = null;
    try { turnier = await turnierDaten(id); } catch { return seite; }
    if (!turnier) return seite;
    const kopf = new Headers(seite.headers);
    kopf.delete("content-length");
    kopf.delete("etag");
    return new Response(mitVorschau(await seite.text(), turnier), { status: seite.status, headers: kopf });
  }

  // Der eigene Link. Alles, was nicht so aussieht, geht unberührt weiter –
  // und auch, was so aussieht, aber eine Seite ist (/turmbau).
  let weg = "";
  try { weg = decodeURIComponent(adresse.pathname); } catch { return undefined; }
  weg = weg.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!KENNUNG.test(weg)) return undefined;
  const seite = await context.next();
  if (seite.status !== 404) return seite;
  let turnier = null;
  try { turnier = await turnierDaten(weg); } catch { return seite; }
  if (!turnier) return seite;
  // 302, nicht 301: Wird das Turnier gelöscht, darf der Link wieder frei sein.
  return Response.redirect(new URL(`/turnier?t=${weg}`, adresse), 302);
}

// Nur für Seiten: Skripte, Stylesheets, Bilder und Klänge gehen an ihr vorbei,
// und /api/ gehört den Functions (netlify/functions/).
export const config = {
  path: "/*",
  excludedPath: ["/*.js", "/*.css", "/*.html", "/*.webmanifest", "/*.png", "/*.jpg", "/*.webp", "/*.svg", "/*.ico",
    "/icons/*", "/bilder/*", "/filme/*", "/klang/*", "/api/*"],
};
