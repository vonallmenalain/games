const APP_VERSION = "__FASSUNG__";
const CACHE_PREFIX = "mini-games-";
const CACHE_NAME = `${CACHE_PREFIX}${APP_VERSION}`;
const FALLBACK_DOCUMENT = "./index.html";
const NETWORK_TIMEOUT_MS = 3500;

/*
 * Der Service Worker der Mini-Games.
 * ---------------------------------------------------------------------------
 * ERZEUGT von scripts/seiten-bauen.mjs aus scripts/service-worker-vorlage.js –
 * nicht von Hand ändern. Die Liste unten ist genau das, was die Seiten laden;
 * sie entsteht aus denselben Daten, damit sie nicht auseinanderlaufen kann.
 *
 * Er liegt im Wurzelverzeichnis und bedient damit die ganze Site.
 */
const FIREBASE_SDK = __SDK__;

const CORE_ASSETS = __DATEIEN__;

// Je Spielseite, was nur sie braucht: die Seite selbst und ihr Skript. Alles
// andere in CORE_ASSETS ist der Rahmen, den alle Seiten teilen.
const SPIEL_DATEIEN = __SPIELE__;

// Je Spielseite der Ordner mit ihren grossen Dateien: Bilder, Modelle und Klänge
// von «Ohne Bremsen», gut 16 MB, und die Bilder von «Döner», knapp 6 MB. Sie
// liegen in einem eigenen Zwischenspeicher, den eine neue Fassung der App nicht
// wegwirft – neu geholt werden sie erst, wenn ihre eigene Nummer (stand)
// steigt. In die Installation kommen sie nicht: Geholt werden sie beim Spielen,
// oder wenn ein Turnier das Spiel enthält.
const GROSSE_DATEIEN = __GROSSE__;
const GROSS_NAME = "grosse-dateien";
const grossOrdner = (pfad) => Object.values(GROSSE_DATEIEN).find((g) => pfad.startsWith(g.ordner));
// Die Nummer, unter der Aufnahmen, Bilder und Filme gerade gelten (der Abdruck
// ihres Ordners, seiten-bauen.mjs, MEDIEN).
const MEDIEN = __MEDIEN__;
let grossVoll = false; // kein Platz mehr auf dem Gerät: nicht immer wieder holen

// So viele Dateien auf einmal. Bis Oktober 2026 holte der Service Worker
// alle gleichzeitig – gut hundert Anfragen, rund 5 MB. Kamen sechs Geräte
// zugleich in ein schwaches WLAN, stand dort alles andere still.
const GLEICHZEITIG = 4;

async function addOpaque(cache, url) {
  const response = await fetch(url, { mode: "no-cors" });
  await cache.put(url, response);
}

// Die Reihenfolge: zuerst der Rahmen (Startseite, Turnierseite, die
// gemeinsamen Skripte, Firebase), dann die genannten Spiele (die eines
// Turniers), dann der Rest.
function reihenfolge(zuerst = []) {
  const spielDateien = new Set(Object.values(SPIEL_DATEIEN).flat());
  const vorne = zuerst.flatMap((seite) => SPIEL_DATEIEN[seite] || []);
  return [
    ...CORE_ASSETS.filter((datei) => !spielDateien.has(datei)),
    ...FIREBASE_SDK,
    ...vorne,
    ...CORE_ASSETS.filter((datei) => spielDateien.has(datei) && !vorne.includes(datei)),
  ];
}

const grosse = (seiten) => (grossVoll ? [] : seiten.flatMap((seite) => (GROSSE_DATEIEN[seite] ? GROSSE_DATEIEN[seite].dateien.map((datei) => datei + GROSSE_DATEIEN[seite].stand) : [])));

// Was eine Seite braucht, um ohne Netz zu laufen: der Rahmen und die
// genannten Spiele.
function noetig(seiten) {
  const spielDateien = new Set(Object.values(SPIEL_DATEIEN).flat());
  return [
    ...CORE_ASSETS.filter((datei) => !spielDateien.has(datei)),
    ...FIREBASE_SDK,
    ...seiten.flatMap((seite) => SPIEL_DATEIEN[seite] || []),
  ];
}

/*
 * Was sich nicht geändert hat, kommt aus dem Speicher der Fassung davor statt
 * aus dem Netz: dieselbe Datei mit demselben Stempel (?v=, seiten-bauen.mjs).
 * So ist eine neue Fassung nach wenigen Dateien da. Der Stempel ist der
 * Abdruck des Inhalts, und er wird nachgerechnet: Holt eine alte Seite gleich
 * nach einem Publish eine Datei, liegt unter ihrer alten Adresse schon der
 * neue Inhalt – das darf nicht weiterwandern. Die Skripte von Firebase tragen
 * ihre Nummer in der Adresse und lassen sich nicht nachrechnen (opaque).
 */
async function ausDerAlten(cache, datei) {
  const stempel = /\?v=([0-9a-f]{10})$/.exec(datei)?.[1];
  if (!stempel && !FIREBASE_SDK.includes(datei)) return false;
  for (const name of await caches.keys()) {
    if (!name.startsWith(CACHE_PREFIX) || name === CACHE_NAME) continue;
    const alt = await (await caches.open(name)).match(datei);
    if (!alt) continue;
    if (stempel) {
      const abdruck = await crypto.subtle.digest("SHA-256", await alt.clone().arrayBuffer());
      const ist = [...new Uint8Array(abdruck)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 10);
      if (ist !== stempel) continue;
    }
    await cache.put(datei, alt);
    return true;
  }
  return false;
}

// Jede Datei einzeln: Ein Aussetzer am Mobilnetz darf nicht die ganze
// Installation umwerfen – sonst entstünde gar kein Cache. Was fehlt, holt
// die nächste Seite nach (VORBEREITEN).
async function fuelle(cache, liste) {
  const offen = [...liste];
  const arbeiter = Array.from({ length: GLEICHZEITIG }, async () => {
    while (offen.length) {
      const datei = offen.shift();
      try {
        if (await cache.match(datei) || await ausDerAlten(cache, datei)) continue;
        if (FIREBASE_SDK.includes(datei)) await addOpaque(cache, datei);
        else await cache.add(datei);
      } catch (fehler) { // später noch einmal
        if (fehler?.name === "QuotaExceededError") { grossVoll = true; return; }
      }
    }
  });
  await Promise.all(arbeiter);
}

// Was an Bildern und Klängen schon einmal geholt wurde und noch gilt, kommt
// mit in die neue Fassung: Sonst stünden nach jedem Publish die Karten der
// Startseite kurz ohne Bild da, und ohne Netz wären die Klänge weg.
async function medienMitnehmen(cache) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(CACHE_PREFIX) || name === CACHE_NAME) continue;
    const alt = await caches.open(name);
    for (const request of await alt.keys()) {
      const wo = new URL(request.url);
      if (!Object.entries(MEDIEN).some(([ordner, stand]) => wo.pathname.startsWith(ordner) && wo.search === stand)) continue;
      const da = await alt.match(request);
      if (da) await cache.put(request, da);
    }
  }
}

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await fuelle(cache, reihenfolge());
  await medienMitnehmen(cache).catch(() => {}); // kein Platz: dann holt sie die Seite
}

// Wie viel von dem, was die Seiten brauchen, schon da ist.
async function stand(seiten) {
  const cache = await caches.open(CACHE_NAME);
  const liste = noetig(seiten);
  let da = 0;
  for (const datei of liste) if (await cache.match(datei)) da += 1;
  const viele = grosse(seiten);
  if (viele.length) {
    const daneben = await caches.open(GROSS_NAME);
    for (const datei of viele) if (await daneben.match(datei)) da += 1;
  }
  return { da, gesamt: liste.length + viele.length };
}

// Die Turnierseite fragt (turnier.js, offlineBereit): «Ist alles da, was es
// für diese Spiele braucht?» – und lässt holen, was fehlt.
let fuellt = null;
async function vorbereiten(seiten) {
  const cache = await caches.open(CACHE_NAME);
  if (!fuellt) fuellt = fuelle(cache, reihenfolge(seiten)).then(async () => { const viele = grosse(seiten); if (viele.length) await fuelle(await caches.open(GROSS_NAME), viele); }).finally(() => { fuellt = null; });
  await fuellt;
  return stand(seiten);
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(grosseAufraeumen)
      .then(() => self.clients.claim()),
  );
});

// Von den grossen Dateien bleibt nur, was noch gilt.
async function grosseAufraeumen() {
  if (!(await caches.has(GROSS_NAME))) return;
  const cache = await caches.open(GROSS_NAME);
  for (const request of await cache.keys()) {
    const wo = new URL(request.url);
    if (grossOrdner(wo.pathname)?.stand !== wo.search) await cache.delete(request);
  }
}

// Eine grosse Datei: aus dem Speicher, sonst vom Server – ohne die Uhr der
// übrigen Dateien (NETWORK_TIMEOUT_MS), denn ein Himmel darf im Mobilnetz auch
// zehn Sekunden brauchen.
async function grosseDatei(event) {
  const cache = await caches.open(GROSS_NAME);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.status === 200) event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}));
  return response;
}

function fetchWithTimeout(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Netz zu langsam")), NETWORK_TIMEOUT_MS);
    fetch(request).then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function fetchAndStore(cache, request) {
  const response = await fetchWithTimeout(request);
  if (response && (response.ok || response.type === "opaque")) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function cacheFirst(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  return fetchAndStore(cache, event.request);
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(event.request);
  if (!cached) return fetchAndStore(cache, event.request);
  event.waitUntil(fetchAndStore(cache, event.request).catch(() => {}));
  return cached;
}

// Die Adresse, die man weitergibt, ist /turmbau – im Zwischenspeicher liegt
// die Datei aber unter ihrem eigenen Namen, turmbau.html. Netlify löst das
// beim Ausliefern auf; der Zwischenspeicher vergleicht stur Adressen und
// findet nichts.
//
// Ohne diese Umrechnung liefe offline jeder Weg in ein Spiel auf die
// Startseite zurück – gerade dann, wenn die installierte App am nötigsten
// ist: im Zug, im Flugzeug, im Keller.
function mitEndung(adresse) {
  const wo = new URL(adresse);
  if (wo.pathname.endsWith("/")) return null;
  if (/\.[A-Za-z0-9]+$/.test(wo.pathname)) return null;
  wo.pathname += ".html";
  return wo.href;
}

async function ausDemSpeicher(cache, request) {
  const direkt = await cache.match(request, { ignoreSearch: true });
  if (direkt) return direkt;
  const andersHerum = mitEndung(request.url);
  return andersHerum ? cache.match(andersHerum, { ignoreSearch: true }) : undefined;
}

async function documentFirstFromCache(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await ausDemSpeicher(cache, event.request);
  if (cached) {
    event.waitUntil(fetchAndStore(cache, event.request).catch(() => {}));
    return cached;
  }
  try {
    return await fetchAndStore(cache, event.request);
  } catch (error) {
    const fallback = await cache.match(FALLBACK_DOCUMENT);
    if (fallback) return fallback;
    throw error;
  }
}

// Der Adminbereich gehört nicht zur App (seiten-bauen.mjs, adminSeite): Seine
// Seite und sein Skript gehen am Zwischenspeicher vorbei, direkt zum Server.
// Bis Dezember 2026 nahm der Service Worker sie wie jede andere Seite in die
// Hand – und zeigte nach einem Publish beim ersten Besuch noch die alte
// Fassung (das Archiv der Anti-Cheat-Berichte fehlte, bis man neu lud).
// Dasselbe für die Downloads (die App mit dem Widget, downloads/): Nach
// einem Update käme sonst noch die alte Datei.
function nurVomServer(wo) {
  return /^\/admin(?:\.html|(?:-spielrunde|-version)?\.js)?\/?$/.test(wo.pathname) || wo.pathname.startsWith("/downloads/");
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
  const antwort = event.ports && event.ports[0];
  const seiten = Array.isArray(event.data?.seiten) ? event.data.seiten.map(String) : [];
  if (event.data?.type === "STAND" && antwort) {
    event.waitUntil(stand(seiten).then((s) => antwort.postMessage(s), () => antwort.postMessage(null)));
  }
  if (event.data?.type === "VORBEREITEN" && antwort) {
    event.waitUntil(vorbereiten(seiten).then((s) => antwort.postMessage(s), () => antwort.postMessage(null)));
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);

  if (requestUrl.origin !== self.location.origin) {
    if (FIREBASE_SDK.includes(requestUrl.href)) event.respondWith(cacheFirst(event));
    return;
  }

  if (nurVomServer(requestUrl)) return;

  if (requestUrl.searchParams.has("v") && grossOrdner(requestUrl.pathname)) {
    event.respondWith(grosseDatei(event));
    return;
  }

  if (event.request.mode === "navigate" || event.request.destination === "document") {
    event.respondWith(documentFirstFromCache(event));
    return;
  }

  // Der Stempel steht in der Adresse: Ändert sich die Datei, ändert sich der
  // Schlüssel.
  if (requestUrl.searchParams.has("v")) {
    event.respondWith(cacheFirst(event));
    return;
  }

  if (event.request.destination === "image" || event.request.destination === "font") {
    event.respondWith(cacheFirst(event));
    return;
  }

  if (["script", "style", "manifest"].includes(event.request.destination)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
