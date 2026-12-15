/*
 * Das Widget des Admins – die Aktivität auf einen Blick, für den
 * Startbildschirm des Telefons (android/, «Games Admin»).
 * ---------------------------------------------------------------------------
 * Ein Widget auf Android kann kein Firebase im Browser laden. Darum fragt es
 * hier, einmal, und bekommt alles zusammen, was es zeigt:
 *
 *   GET /api/widget      Authorization: Bearer <Firebase-ID-Token des Admins>
 *
 *   200  { stand,
 *          live:      { spielen: [{ name, spiel, punkte, pause, wo }] },
 *          zuletzt:   { spieler: [{ name, spiel, punkte, einheit, zeitMs, wo }],
 *                       rundenHeute },
 *          datenbank: { tag, abMs, heute: { lesen, schreiben, loeschen },
 *                       gestern: { … }, kontingent: { … } },
 *          wochencup: { id, name, kurz, endeMs, wertung, personen,
 *                       spitze: [{ platz, name, wert }] } }
 *   401  ohne gültige Anmeldung      403  angemeldet, aber nicht der Admin
 *
 * Jeder der vier Teile kommt für sich: Geht einer schief, steht in ihm nur
 * { fehler }, und die anderen sind trotzdem da.
 *
 *   live       wer gerade spielt – die Zettel der App und des Wochencups in
 *              der Realtime Database (amSpielen, turnierAmSpielen; cloud.js),
 *              dieselben, aus denen die Startseite «Live» zeigt
 *   zuletzt    die letzten Spieler aus dem Rundenprotokoll (miniRunden, wie
 *              die Aktivität im Adminbereich): je Name seine letzte Runde,
 *              dazu wie viele Runden heute gespielt wurden (Schweizer Zeit)
 *   datenbank  die Lesevorgänge von heute und gestern – dieselbe Rechnung wie
 *              /api/nutzung (nutzung.mjs), mit demselben Dienstkonto
 *   wochencup  die ersten drei der Gesamtwertung der laufenden Woche –
 *              dieselbe Rechnung wie die Turnierseite (turnier.js,
 *              gesamtwertung; mini-games.js, rangliste)
 *
 * Wer fragt, prüft nutzung.mjs (pruefeAnmeldung). Firestore liest die
 * Function mit dem Token des Admins selbst: Es gelten dieselben Regeln wie
 * im Adminbereich (firestore.rules, istAdmin), sie hat keine eigenen Rechte.
 *
 * Was es kostet: je Frage rund 20 Runden, eine Zählung (1) und die Einträge
 * des Wochencups (einer je Name und Spiel) an Lesevorgängen. Das Widget
 * fragt von sich aus höchstens einmal in der Stunde, sonst nur auf ↻.
 *
 * Geprüft wird die Function ohne Netlify und ohne Netz in scripts/pruefen.mjs
 * (Abschnitt 20l, mit nachgemachtem Google und Firebase).
 */

import { Antwort, pruefeAnmeldung, nutzungJeTag, umgebung } from "../nutzung.mjs";
import { wochenKennung } from "../../edge-functions/turnier-vorschau.js";
import { SPIELE } from "./spiele.mjs";

// Dasselbe Projekt wie in cloud.js – scripts/pruefen.mjs hält sie zusammen.
const PROJEKT = "games-a0cd4";
const DATENBANK = "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app";
const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROJEKT}/databases/(default)/documents`;
const WARTEN_MS = 7000;
const MINUTE = 60 * 1000;

// So viele der letzten Runden werden gelesen – genug für drei Namen, auch
// wenn einer gerade viele hintereinander spielt.
const RUNDEN_LESEN = 20;
export const SPIELER_ZEIGEN = 3;
// Die Uhr eines Geräts darf etwas vorgehen: Eine Runde «in fünf Minuten»
// zählt noch, eine von morgen (firestore.rules, zurUhrDesServers) nicht –
// sie stünde sonst einen Tag lang zuoberst.
const VORLAUF_MS = 5 * MINUTE;
// Wer gerade spielt: Der Zettel lebt alle 15 Sekunden auf (geist.js,
// AM_SPIELEN_MS). Hier ist die Uhr die des Geräts gegen die von Netlify –
// darum etwas grosszügiger als auf der Startseite (mini-games.js, SPIELT_MS
// 45 s, NACHLAUF_MS 60 s).
const SPIELT_MS = 60 * 1000;
const NACHLAUF_MS = 90 * 1000;
const LIVE_ZEIGEN = 6;
// Ein Versuch ohne Ergebnis zählt nach so langer Zeit nicht mehr
// (mini-games.js, OFFEN_MS).
const OFFEN_MS = 30 * MINUTE;
const NAME_MAX = 24;
const ZONE = "Europe/Zurich";

const signal = () => AbortSignal.timeout(WARTEN_MS);
const sauberName = (wert) => String(wert || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
const namensSchluessel = (name) => sauberName(name).toLocaleLowerCase("de");
const titel = (spiel) => SPIELE[spiel]?.[0] || String(spiel || "");
const einheit = (spiel) => SPIELE[spiel]?.[1] || "Punkte";
const zahl = (wert) => (Number.isFinite(Number(wert)) ? Number(wert) : 0);

// --- Zeit ----------------------------------------------------------------------
const formate = new Map();
function teile(zone, ms) {
  if (!formate.has(zone)) {
    formate.set(zone, new Intl.DateTimeFormat("en-GB", {
      timeZone: zone, year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
    }));
  }
  const p = {};
  formate.get(zone).formatToParts(new Date(ms)).forEach(({ type, value }) => { p[type] = Number(value); });
  return { j: p.year, mo: p.month, t: p.day, h: p.hour % 24, mi: p.minute, s: p.second };
}
// Mitternacht des Tages, in dem ms liegt, in einer Zeitzone – zweimal
// nachgerechnet, wie turnier.js (zuerich): An den Tagen der Umstellung liegt
// der Versatz davor und danach anders.
export function mitternacht(zone, ms) {
  const p = teile(zone, ms);
  const gedacht = Date.UTC(p.j, p.mo - 1, p.t);
  const versatz = (x) => {
    const q = teile(zone, x);
    return Date.UTC(q.j, q.mo - 1, q.t, q.h, q.mi, q.s) - (x - (((x % 1000) + 1000) % 1000));
  };
  const erst = gedacht - versatz(gedacht);
  return gedacht - versatz(erst);
}

// --- Firestore über REST, mit dem Token des Admins ------------------------------
function wert(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("arrayValue" in v) return (v.arrayValue?.values || []).map(wert);
  if ("mapValue" in v) return felder(v.mapValue?.fields);
  return null;
}
const felder = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, wert(v)]));

async function firestore(pfad, token, koerper = null) {
  const antwort = await fetch(`${FIRESTORE}${pfad}`, {
    method: koerper ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, ...(koerper ? { "content-type": "application/json" } : {}) },
    body: koerper ? JSON.stringify(koerper) : undefined,
    signal: signal(),
  });
  if (antwort.status === 404 && !koerper) return null;
  if (!antwort.ok) throw new Error(`Firestore antwortet mit ${antwort.status}.`);
  return antwort.json();
}

// Alle Dokumente einer Sammlung, Seite für Seite – nur die genannten Felder.
async function sammlung(pfad, token, nurFelder) {
  const maske = nurFelder.map((f) => `mask.fieldPaths=${f}`).join("&");
  const liste = [];
  let seite = "";
  for (let runde = 0; runde < 10; runde += 1) {
    const daten = await firestore(`${pfad}?pageSize=300&${maske}${seite ? `&pageToken=${encodeURIComponent(seite)}` : ""}`, token);
    (daten?.documents || []).forEach((d) => liste.push({ id: String(d.name || "").split("/").pop(), ...felder(d.fields) }));
    seite = daten?.nextPageToken || "";
    if (!seite) break;
  }
  return liste;
}

const zeitFilter = (op, ms) => ({ fieldFilter: { field: { fieldPath: "zeitMs" }, op, value: { integerValue: String(Math.round(ms)) } } });

// --- Die letzten Spieler ---------------------------------------------------------
const WO = { turnier: "Turnier", live: "Multiplayer" };
export function letzteSpieler(runden, anzahl = SPIELER_ZEIGEN) {
  const gesehen = new Set();
  const spieler = [];
  [...runden].sort((a, b) => zahl(b.zeitMs) - zahl(a.zeitMs)).forEach((r) => {
    const name = sauberName(r.name);
    const schluessel = namensSchluessel(name);
    if (!schluessel || gesehen.has(schluessel) || spieler.length >= anzahl) return;
    gesehen.add(schluessel);
    spieler.push({
      name,
      spiel: titel(r.game),
      punkte: Math.max(0, Math.round(zahl(r.punkte))),
      einheit: einheit(r.game),
      zeitMs: Math.round(zahl(r.zeitMs)),
      wo: WO[r.quelle] || "",
    });
  });
  return spieler;
}

async function zuletzt(token, jetzt) {
  const bis = zeitFilter("LESS_THAN_OR_EQUAL", jetzt + VORLAUF_MS);
  const [antwort, zaehlung] = await Promise.all([
    firestore(":runQuery", token, { structuredQuery: {
      from: [{ collectionId: "miniRunden" }],
      where: bis,
      orderBy: [{ field: { fieldPath: "zeitMs" }, direction: "DESCENDING" }],
      limit: RUNDEN_LESEN,
    } }),
    // Wie viele Runden heute: eine Zählung kostet einen Lesevorgang je
    // tausend Runden, nicht einen je Runde.
    firestore(":runAggregationQuery", token, { structuredAggregationQuery: {
      structuredQuery: {
        from: [{ collectionId: "miniRunden" }],
        where: { compositeFilter: { op: "AND", filters: [zeitFilter("GREATER_THAN_OR_EQUAL", mitternacht(ZONE, jetzt)), bis] } },
      },
      aggregations: [{ alias: "runden", count: {} }],
    } }).catch(() => null),
  ]);
  const runden = (Array.isArray(antwort) ? antwort : []).filter((e) => e?.document).map((e) => felder(e.document.fields));
  const heute = Array.isArray(zaehlung) ? zaehlung.find((e) => e?.result)?.result?.aggregateFields?.runden : null;
  return { spieler: letzteSpieler(runden), rundenHeute: heute ? Math.round(zahl(wert(heute))) : null };
}

// --- Wer gerade spielt -------------------------------------------------------------
async function zettel(pfad) {
  const antwort = await fetch(`${DATENBANK}/${pfad}.json`, { signal: signal() });
  if (!antwort.ok) throw new Error(`Die Realtime Database antwortet mit ${antwort.status}.`);
  return (await antwort.json()) || {};
}

export function werSpielt(quellen, jetzt) {
  const spielen = [];
  const doppelt = new Set();
  quellen.forEach(({ knoten, wo }) => {
    Object.values(knoten || {}).forEach((z) => {
      if (!z || typeof z !== "object") return;
      const name = sauberName(z.name);
      const spiel = String(z.spiel || "");
      const alter = jetzt - zahl(z.lebt);
      // Geht die Uhr des Geräts vor, steht lebt in der Zukunft – bis zu
      // VORLAUF_MS gilt das noch.
      if (!name || !SPIELE[spiel] || alter < -VORLAUF_MS || alter > (z.fertig ? NACHLAUF_MS : SPIELT_MS)) return;
      const schluessel = `${namensSchluessel(name)}|${spiel}`;
      if (doppelt.has(schluessel)) return;
      doppelt.add(schluessel);
      const p = z.p;
      spielen.push({
        name,
        spiel: titel(spiel),
        punkte: p === null || p === undefined || !Number.isFinite(Number(p)) ? null : Math.max(0, Math.round(Number(p))),
        pause: Boolean(z.fertig),
        wo,
      });
    });
  });
  spielen.sort((a, b) => Number(a.pause) - Number(b.pause) || a.name.localeCompare(b.name, "de") || a.spiel.localeCompare(b.spiel, "de"));
  return { spielen: spielen.slice(0, LIVE_ZEIGEN), mehr: Math.max(0, spielen.length - LIVE_ZEIGEN) };
}

async function live(wocheId, jetzt) {
  const [app, cup] = await Promise.all([
    zettel("amSpielen"),
    zettel(`turnierAmSpielen/${wocheId}`).catch(() => ({})),
  ]);
  return werSpielt([{ knoten: app, wo: "" }, { knoten: cup, wo: "Wochencup" }], jetzt);
}

// --- Der Wochencup ---------------------------------------------------------------
// Die Rangliste eines Spiels: ein Name eine Zeile (sein bestes Ergebnis),
// gleiche Zahl gleicher Platz, wer früher dort war, steht bei Gleichstand
// oben – wie mini-games.js (rangliste, verdichte, ohneErgebnis).
export function rangliste(eintraege, jetzt) {
  const nachName = new Map();
  eintraege.forEach((e) => {
    const ohneErgebnis = e.offen === true && !(zahl(e.punkte) > 0) && jetzt - zahl(e.updatedAtMs) > OFFEN_MS;
    const schluessel = namensSchluessel(e.name);
    if (ohneErgebnis || !schluessel) return;
    const bisher = nachName.get(schluessel);
    if (!bisher) nachName.set(schluessel, { name: sauberName(e.name), punkte: zahl(e.punkte), updatedAtMs: zahl(e.updatedAtMs) });
    else if (zahl(e.punkte) > bisher.punkte) Object.assign(bisher, { name: sauberName(e.name), punkte: zahl(e.punkte), updatedAtMs: zahl(e.updatedAtMs) });
  });
  const liste = [...nachName.values()].sort((a, b) => b.punkte - a.punkte || a.updatedAtMs - b.updatedAtMs || a.name.localeCompare(b.name, "de"));
  liste.forEach((e, i) => { e.platz = i > 0 && e.punkte === liste[i - 1].punkte ? liste[i - 1].platz : i + 1; });
  return liste;
}

// Die Gesamtwertung – dieselbe Rechnung wie turnier.js (gesamtwertung):
// platz (Platz im Schnitt), prozent (Prozent des Besten im Schnitt) oder
// punkte (die Wochenpunkte: die Prozente zusammengezählt über alle Spiele),
// dazu die Multiplayer des Turniers mit ihrem Gewicht.
export function gesamtwertung(t, eintraege, abende, jetzt) {
  const spiele = t.nurLive ? [] : (Array.isArray(t.spiele) ? t.spiele : []);
  const live = (abende || []).filter((a) => a && zahl(a.gewicht) > 0 && Array.isArray(a.endstand) && a.endstand.length);
  const personen = new Map();
  const person = (name) => {
    const schluessel = namensSchluessel(name);
    if (!personen.has(schluessel)) personen.set(schluessel, { name: sauberName(name), je: {}, abende: {} });
    return personen.get(schluessel);
  };
  live.forEach((a) => {
    const bester = a.endstand.reduce((max, e) => Math.max(max, zahl(e?.punkte)), 0);
    a.endstand.forEach((e) => {
      if (!namensSchluessel(e?.name)) return;
      const punkte = zahl(e.punkte);
      person(e.name).abende[a.id] = { platz: zahl(e.platz) || 1, prozent: bester > 0 ? (punkte / bester) * 100 : 0 };
    });
  });
  spiele.forEach((spiel) => {
    const liste = rangliste(eintraege.filter((e) => e.game === spiel), jetzt);
    const bester = liste.reduce((max, e) => Math.max(max, e.punkte), 0);
    liste.forEach((e) => { person(e.name).je[spiel] = { platz: e.platz, prozent: bester > 0 ? (e.punkte / bester) * 100 : 0 }; });
  });
  const prozent = t.wertung === "prozent";
  const summe = t.wertung === "punkte";
  const hoch = prozent || summe;
  const alle = [...personen.values()].map((p) => {
    const stuecke = [
      ...spiele.filter((spiel) => p.je[spiel]).map((spiel) => [p.je[spiel], 1]),
      ...live.filter((a) => p.abende[a.id]).map((a) => [p.abende[a.id], zahl(a.gewicht)]),
    ];
    if (summe) {
      const w = stuecke.reduce((s, [je, g]) => s + Math.round(je.prozent) * g, 0);
      return { name: p.name, gespielt: stuecke.length, wert: w, wertText: String(w) };
    }
    const gewicht = stuecke.reduce((s, [, g]) => s + g, 0) || 1;
    const schnitt = stuecke.reduce((s, [je, g]) => s + (prozent ? je.prozent : je.platz) * g, 0) / gewicht;
    const w = prozent ? Math.round(schnitt) : Math.round(schnitt * 100) / 100;
    return { name: p.name, gespielt: stuecke.length, wert: w, wertText: String(w).replace(".", ",") };
  }).filter((p) => p.gespielt > 0);
  alle.sort((a, b) => (hoch ? b.wert - a.wert : a.wert - b.wert) || b.gespielt - a.gespielt || a.name.localeCompare(b.name, "de"));
  alle.forEach((p, i) => { p.platz = i > 0 && p.wert === alle[i - 1].wert ? alle[i - 1].platz : i + 1; });
  return alle;
}

async function wochencup(token, wocheId, jetzt) {
  const doc = await firestore(`/miniTurniere/${wocheId}`, token);
  if (!doc) return { id: wocheId, fehlt: true, spitze: [] };
  const t = felder(doc.fields);
  const [eintraege, abende] = await Promise.all([
    sammlung(`/miniTurniere/${wocheId}/eintraege`, token, ["game", "name", "punkte", "offen", "updatedAtMs"]),
    t.nurLive || (Array.isArray(t.spiele) && t.spiele.length)
      ? sammlung(`/miniTurniere/${wocheId}/live`, token, ["gewicht", "endstand"])
      : [],
  ]);
  const wertung = gesamtwertung(t, eintraege, abende, jetzt);
  const kw = /^woche-\d{4}-(\d{2})$/.exec(wocheId)?.[1];
  return {
    id: wocheId,
    name: sauberName(t.name).slice(0, 60) || "Wochencup",
    kurz: kw ? `KW ${Number(kw)}` : "",
    endeMs: Math.round(zahl(t.endeMs)),
    wertung: ["platz", "prozent", "punkte"].includes(t.wertung) ? t.wertung : "platz",
    personen: wertung.length,
    spitze: wertung.slice(0, 3).map(({ platz, name, wertText }) => ({ platz, name, wert: wertText })),
  };
}

// --- Die Datenbank ------------------------------------------------------------------
async function datenbank(jetzt) {
  const konto = umgebung("NUTZUNG_KONTO");
  const schluessel = umgebung("NUTZUNG_SCHLUESSEL");
  if (!konto || !schluessel) return { fehler: "Nicht eingerichtet (NUTZUNG_KONTO, NUTZUNG_SCHLUESSEL)." };
  const n = await nutzungJeTag({ konto, schluessel, jetzt });
  const tag = (z) => (z ? { lesen: Math.round(z.lesen), schreiben: Math.round(z.schreiben), loeschen: Math.round(z.loeschen) } : null);
  return {
    tag: n.heute,
    // Der Tag des Kontingents beginnt um Mitternacht pazifischer Zeit – bei
    // uns meist um 9 Uhr. Das Widget sagt «seit 9:00».
    abMs: mitternacht(n.zone, jetzt),
    heute: tag(n.tage[n.tage.length - 1]),
    gestern: tag(n.tage[n.tage.length - 2]),
    kontingent: n.kontingent,
  };
}

// Ein Teil, der schiefgeht, sagt es – und reisst die anderen nicht mit.
const teil = (arbeit) => arbeit.catch((fehler) => ({
  fehler: fehler instanceof Antwort || fehler?.name !== "TimeoutError"
    ? String(fehler?.message || fehler).slice(0, 160)
    : "Keine Antwort.",
}));

export default async function widget(request) {
  const kopf = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  const antworte = (status, daten) => new Response(JSON.stringify(daten), { status, headers: kopf });
  if (request.method !== "GET") return antworte(405, { fehler: "Nur GET." });
  try {
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    await pruefeAnmeldung(token);
    const jetzt = Date.now();
    const wocheId = wochenKennung(jetzt);
    const [liveTeil, zuletztTeil, datenbankTeil, wochencupTeil] = await Promise.all([
      teil(live(wocheId, jetzt)),
      teil(zuletzt(token, jetzt)),
      teil(datenbank(jetzt)),
      teil(wochencup(token, wocheId, jetzt)),
    ]);
    return antworte(200, { stand: jetzt, live: liveTeil, zuletzt: zuletztTeil, datenbank: datenbankTeil, wochencup: wochencupTeil });
  } catch (fehler) {
    if (fehler instanceof Antwort) return antworte(fehler.status, { fehler: fehler.message });
    return antworte(502, { fehler: `Firebase ist gerade nicht zu erreichen (${fehler?.name || "Fehler"}).` });
  }
}

export const config = { path: "/api/widget" };
