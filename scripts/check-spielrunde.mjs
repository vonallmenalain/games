/*
 * Die Spielrunde auf vielen Geräten: Zugang, ganze Partien beider Spiele,
 * Ausfälle, eine Runde an mehreren Tischen.
 * ---------------------------------------------------------------------------
 * Aufruf:  node scripts/check-spielrunde.mjs           (alles, rund 3 Minuten)
 *          TEIL=2 node scripts/check-spielrunde.mjs    (nur ein Teil, 1–9)
 *   1  Zugang: beide Links, falsche Leitung, gleicher Name, geschlossen,
 *      hinausgenommen, Spielrunde aufgelöst
 *   2  Tiefstapler: vier Leute, eine ganze Partie, alle sehen dasselbe
 *   3  Zwölferturm: drei Leute und zwei Computer, eine ganze Partie
 *   4  Mit dem Finger: tippen und ziehen in beiden Spielen
 *   5  Ausfälle: Netz weg, Computer springt ein, zurück, neu laden, verlassen
 *   6  Runde an zwei Tischen mit acht Leuten, danach die Rangliste
 *   7  Zehn an einem Tisch, der elfte schaut zu
 *   8  Adminbereich: anlegen, beide Links, Leitungs-Link erneuern, löschen
 *   9  Schnelle Finger: die nächste Karte schon antippen, während die vorige
 *      noch fliegt und die Hand nachrutscht
 *
 * Läuft ganz im Emulator der Realtime Database mit den echten Regeln.
 */
import { mitEmulator, werkstatt, warte, bis } from "./vier-geraete.mjs";

mitEmulator(import.meta.url);
const TEIL = Number(process.env.TEIL || 0);
const H = await werkstatt();
const { pruefe } = H;
const ID = ["K7QMX2PA9Z", "K7QMX2PA9Y", "K7QMX2PA9X", "K7QMX2PA9W", "K7QMX2PA9V", "K7QMX2PA9U", "K7QMX2PA9T", "", "K7QMX2PA9S"];
const GEHEIM = "abcdefghijklmnopqrstuvwx";
const HANDY = { width: 390, height: 664 };
const COMPUTER = { width: 1280, height: 760 };

const setze = (pfad, wert) => H.db(pfad, { method: "PUT", body: JSON.stringify(wert) });
const lies = async (pfad) => (await H.db(pfad)).json();
async function anlegen(id, mehr = {}) {
  await setze(`bereich/${id}`, { info: { name: "Kartenrunde", text: "Freitag, 20 Uhr", erstellt: Date.now(), max: 12, spiele: "tiefstapler,zwoelferturm", aufnahme: true, tische: "alle", offen: true, ...mehr } });
  await setze(`bereichGeheim/${id}`, GEHEIM);
}
const geraet = (name, { viewport = HANDY, test = { tempo: 0.04 }, schnell = true } = {}) => H.geraet(name, { viewport, test }).then(async (g) => { if (schnell) await g.seite.emulateMedia({ reducedMotion: "reduce" }); return g; });
const oeffne = (g, id, leitung = false) => g.seite.goto(`${H.BASIS}/spielrunde?b=${id}${leitung ? `#leitung=${GEHEIM}` : ""}`);
const drin = (g) => g.seite.locator(".sr-bereich .sr-spielkarten").waitFor({ timeout: 12000 });
const text = (g) => g.seite.evaluate(() => document.querySelector("[data-spielrunde]").innerText);

// Was am Tisch gerade gilt – genau das, was das Gerät gerechnet hat.
const tisch = (g) => g.seite.evaluate(() => {
  const T = window.SpielrundeSeite?.stand()?.tisch?.innen;
  if (!T) return null;
  return {
    ansicht: T.ansicht, n: T.n, sitz: T.sitz, aus: T.aus.length, nr: T.partie?.nr || 0, name: T.info?.name || "",
    ersetzt: [...T.ersetzt.keys()], ende: Boolean(T.stand?.ende), phase: T.stand?.phase || "", dran: T.stand ? T.logik.dran(T.stand) : [],
    stand: T.basis ? JSON.stringify(T.basis) : "", sitze: (T.partie?.sitze || []).map((s) => s.n), blatt: document.querySelector("dialog[open]")?.className || "",
  };
});
// Spielt für den Menschen an diesem Gerät, über denselben Weg wie ein Finger.
const spielen = (g, an = true, ms = 25) => g.seite.evaluate(({ an, ms }) => {
  window.clearInterval(window.__auto);
  if (!an) return;
  window.__auto = window.setInterval(() => {
    const tisch = window.SpielrundeSeite?.stand()?.tisch;
    const T = tisch?.innen;
    if (!T?.stand || T.still || T.stand.ende || T.sitz < 0 || T.ersetzt.has(T.sitz) || T.aus.length || !T.logik.dran(T.stand).includes(T.sitz)) return;
    const zug = T.logik.computer(T.stand, T.sitz);
    if (zug) tisch.schicke(zug);
  }, ms);
}, { an, ms });
async function eroeffne(g, spiel) {
  await g.seite.locator(`.sr-spiel.ist-${spiel} button`, { hasText: "Tisch eröffnen" }).click();
  await g.seite.locator(".st-lobbyinnen").waitFor({ timeout: 9000 });
}
const setzeDazu = async (g) => { await g.seite.locator("button.sr-tisch").first().click(); await g.seite.locator(".st").waitFor({ timeout: 9000 }); };
const allesGleich = async (geraete) => { const s = await Promise.all(geraete.map(tisch)); return s.every((x) => x && x.n === s[0].n && x.stand === s[0].stand && !x.aus); };
const verlauf = async (raum, nr) => { const z = (await lies(`tisch/${raum}/zuege/${nr}`)) || []; return Array.isArray(z) ? z : Object.values(z); };
const raumVon = (g) => new URL(g.seite.url()).searchParams.get("tisch") || "";
const teil = async (nr, titel, tun) => {
  if (TEIL && TEIL !== nr) return;
  const t0 = Date.now();
  const vorher = H.befunde.length;
  const offen = [];
  try { await tun(async (...a) => { const g = await geraet(...a); offen.push(g); return g; }, ID[nr - 1]); } catch (fehler) {
    pruefe(false, `${titel}: ${fehler.message.split("\n")[0]}`);
    if (process.env.LAUT) { console.log(fehler.stack); for (const g of offen) console.log(g.name, JSON.stringify(await tisch(g).catch(() => null))?.slice(0, 400)); }
    await Promise.all(offen.map((g) => g.foto(`fehler-${nr}-${g.name}`).catch(() => {})));
  }
  await Promise.all(offen.map((g) => g.zu().catch(() => {})));
  console.log(`${H.befunde.length === vorher ? "✓" : "✗"} ${nr} ${titel} (${Math.round((Date.now() - t0) / 1000)} s)`);
};

await teil(1, "Zugang", async (neu, id) => {
  await anlegen(id);
  const leitung = await neu("Vera");
  await oeffne(leitung, id, true); await drin(leitung);
  pruefe(!leitung.seite.url().includes(GEHEIM), "Das Geheimnis steht nach dem Öffnen nicht mehr in der Adresse");
  pruefe(await leitung.seite.locator(".sr-leitung").count() === 1, "Die Leitung sieht ihre Knöpfe");
  await leitung.seite.reload(); await drin(leitung);
  pruefe(await bis(() => leitung.seite.locator(".sr-leitung").count(), { ms: 6000 }), "Nach dem Neuladen bleibt es die Leitung");

  const neuling = await neu("");
  await oeffne(neuling, id);
  await neuling.seite.locator(".sr-nameform input").fill("Vera");
  await neuling.seite.locator(".sr-nameform button").click();
  pruefe(await bis(async () => /schon dabei/.test(await text(neuling)), { ms: 5000 }), "Ein Name, den es schon gibt, fällt auf");
  await neuling.seite.locator(".sr-nameform input").fill("Nils");
  await neuling.seite.locator(".sr-nameform button").click(); await drin(neuling);
  pruefe(await neuling.seite.locator(".sr-leitung").count() === 0, "Mit dem Link für alle leitet niemand");

  const falsch = await neu("Falk");
  await falsch.seite.goto(`${H.BASIS}/spielrunde?b=${id}#leitung=${"z".repeat(24)}`); await drin(falsch); await warte(600);
  pruefe(await falsch.seite.locator(".sr-leitung").count() === 0, "Ein falscher Leitungs-Link gibt keine Rechte");

  await leitung.seite.locator(".sr-leitung button", { hasText: "Einstellungen" }).click();
  await leitung.seite.locator("dialog[open] .sr-schalter").first().waitFor({ timeout: 4000 }).catch(() => {});
  await setze(`bereich/${id}/info/aufnahme`, false);
  const spaet = await neu("Spyros");
  await oeffne(spaet, id);
  pruefe(await bis(async () => /keine neuen Leute/.test(await text(spaet)), { ms: 6000 }), "Ist geschlossen, kommt niemand Neues herein");
  await setze(`bereich/${id}/info/aufnahme`, true);
  pruefe(await bis(() => spaet.seite.locator(".sr-spielkarten").count(), { ms: 8000 }), "Öffnet die Leitung, geht es von selbst weiter");

  const wer = Object.entries(await lies(`bereich/${id}/leute`)).find(([, p]) => p.name === "Nils")[0];
  const zu = leitung.seite.locator("dialog[open] .sr-rund").first();
  if (await zu.count()) await zu.click();
  await setze(`bereich/${id}/gesperrt/${wer}`, true);
  pruefe(await bis(async () => /entfernt/.test(await text(neuling)), { ms: 6000 }), "Wer entfernt wurde, ist draussen");

  await setze(`bereich/${id}`, null);
  pruefe(await bis(async () => /vorbei|gibt es nicht/.test(await text(falsch)), { ms: 6000 }), "Ist die Spielrunde aufgelöst, sagt es die Seite");
});

async function ganzePartie(neu, id, spiel, { leute, bots, regel, ms, zuschauer = "" }) {
  await anlegen(id);
  const g = [];
  for (const [i, n] of leute.entries()) g.push(await neu(n, { viewport: i === 1 ? COMPUTER : HANDY }));
  await Promise.all(g.map((x, i) => oeffne(x, id, i === 0)));
  await Promise.all(g.map(drin));
  await eroeffne(g[1], spiel);
  for (const i of g.keys()) if (i !== 1) { await g[i].seite.locator("button.sr-tisch").first().waitFor({ timeout: 8000 }); await setzeDazu(g[i]); }
  const raum = raumVon(g[1]);
  pruefe(await bis(async () => Object.values((await lies(`tisch/${raum}/spieler`)) || {}).filter((p) => p.online).length === leute.length), `${leute.length} Leute sitzen am Tisch`);
  await setze(`tisch/${raum}/wahl`, { regel, bots });
  await warte(300);
  await g[1].seite.locator(".st-lobbystart button").click();
  pruefe(await bis(async () => (await Promise.all(g.map(tisch))).every((t) => t.ansicht === "spiel" && t.nr === 1)), "Die Partie beginnt auf allen Geräten");
  const schaut = zuschauer ? await neu(zuschauer) : null;
  if (schaut) {
    await oeffne(schaut, id); await drin(schaut); await setzeDazu(schaut);
    pruefe(await bis(async () => (await tisch(schaut))?.ansicht === "spiel" && /Du schaust zu/.test(await text(schaut)), { ms: 6000 }), "Wer mitten hineinkommt, schaut zu und erfährt es");
  }
  await Promise.all(g.map((x) => spielen(x)));
  const fertig = await bis(async () => (await Promise.all(g.map(tisch))).every((t) => t.ende && !t.aus), { ms, schritt: 250 });
  pruefe(fertig, "Die Partie kommt zu einem Ende");
  const z = await verlauf(raum, 1);
  pruefe(await allesGleich(schaut ? [...g, schaut] : g), `Alle Geräte haben nach ${z.length} Zügen genau denselben Stand`);
  const marken = z.filter((t) => /^[a-j][*+]/.test(t));
  pruefe(!marken.length, `Niemand wurde ersetzt (${marken.join(" ")})`);
  pruefe(await bis(async () => (await Promise.all(g.map(tisch))).every((t) => /st-ergebnis/.test(t.blatt)), { ms: 6000 }), "Das Ergebnis geht auf allen Geräten auf");
  const erg = await bis(() => lies(`bereich/${id}/ergebnis`), { ms: 8000 });
  await warte(700);
  pruefe(Object.keys((await lies(`bereich/${id}/ergebnis`)) || {}).length === 1, "Das Ergebnis steht genau einmal im Bereich");
  pruefe(Object.values(erg || {})[0]?.liste?.length === leute.length + bots, "Im Ergebnis stehen alle");
  return { g, raum };
}

await teil(2, "Tiefstapler, ganze Partie", async (neu, id) => {
  const { g, raum } = await ganzePartie(neu, id, "ts", { leute: ["Vera", "Nils", "Mara", "Timo"], bots: 0, regel: "50", ms: 90000 });
  await g[0].foto("2-ergebnis"); await g[1].foto("2-ergebnis-gross");
  // Gleich noch eine: derselbe Tisch, neue Karten.
  await g[1].seite.locator("dialog[open] button", { hasText: "Noch eine Partie" }).click();
  pruefe(await bis(async () => (await Promise.all(g.map(tisch))).every((t) => t.nr === 2 && !t.ende && !t.blatt), { ms: 8000 }), "Die zweite Partie beginnt bei allen, das Ergebnis geht zu");
  pruefe(Boolean((await lies(`tisch/${raum}/partie`))?.saat), "Die neue Partie hat ihre eigene Saat");
});
await teil(3, "Zwölferturm, ganze Partie", async (neu, id) => {
  const { g } = await ganzePartie(neu, id, "zt", { leute: ["Vera", "Nils", "Mara"], bots: 2, regel: "10", ms: 120000 });
  await g[0].foto("3-ergebnis"); await g[1].foto("3-ergebnis-gross");
});

// Ein Tisch, an dem ein Mensch und zwei Computer sitzen und die Partie schon
// läuft; gespielt wird mit dem Finger.
async function tischFuer(g, id, spiel, { saat = 11, regel = "0", raum = "AAAAAAAAAA" } = {}) {
  const k = await g.seite.evaluate(() => window.LernappMini.kennung());
  await setze(`tisch/${raum}`, {
    info: { spiel, bereich: id, name: "Tisch 1", erstellt: Date.now() }, wahl: { regel, bots: 2 },
    partie: { nr: 1, saat, regel, ms: Date.now(), sitze: { 0: { k, n: g.name }, 1: { k: "bot1", n: "PC 1" }, 2: { k: "bot2", n: "PC 2" } } },
  });
  await g.seite.goto(`${H.BASIS}/spielrunde?b=${id}&tisch=${raum}`);
  await bis(async () => (await tisch(g))?.ansicht === "spiel");
}
const mitte = (g, wahl, nr = 0) => g.seite.evaluate(({ wahl, nr }) => { const r = document.querySelectorAll(wahl)[nr].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, { wahl, nr });
const tippe = async (g, wahl, nr = 0) => { const o = await mitte(g, wahl, nr); await g.tipp(o.x, o.y); };
async function ziehe(g, von, zu) {
  const a = await mitte(g, ...von);
  const b = await mitte(g, ...zu);
  await g.ab(1, a.x, a.y);
  for (let i = 1; i <= 8; i += 1) { await g.zieh(1, a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y + 10 - a.y) * i) / 8); await warte(16); }
  await g.auf(1);
}
// Bis ich wieder dran bin und das Bild steht.
const dran = (g) => bis(() => g.seite.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand && !T.stand.ende && T.logik.dran(T.stand).includes(T.sitz) && !T.zeigt && !T.schritte.length && !T.aus.length && !T.still; }), { ms: 20000, schritt: 40 });
const meinStand = (g) => g.seite.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return { s: JSON.parse(JSON.stringify(T.stand)), sitz: T.sitz, zug: T.logik.computer(T.stand, T.sitz), n: T.n }; });
const vonMir = async (raum, sitz = "a") => (await verlauf(raum, 1)).filter((t) => t.startsWith(sitz)).map((t) => t.slice(1));

await teil(4, "Mit dem Finger", async (neu, id) => {
  await anlegen(id);
  await Promise.all([(async () => {
    const g = await neu("Nils", { schnell: false });
    await oeffne(g, id); await drin(g);
    await tischFuer(g, id, "tiefstapler");
    await dran(g);
    await tippe(g, ".tb-eigen .sk", 0); await warte(350); await tippe(g, ".tb-eigen .sk", 5);
    pruefe(await bis(async () => (await vonMir("AAAAAAAAAA")).join() === "O0,O5"), "Tiefstapler: zwei Karten aufdecken mit Tippen");
    await dran(g); await warte(200);
    await tippe(g, ".tb-stelle.ist-stapel");
    pruefe(await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "Z", { ms: 4000 }), "Vom Stapel ziehen mit Tippen");
    await dran(g); await tippe(g, ".tb-eigen .sk", 7);
    pruefe(await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "S7", { ms: 4000 }), "Gezogene Karte eintauschen mit Tippen");
    await dran(g); await warte(200);
    await ziehe(g, [".tb-stelle.ist-ablage .sk:not(.ist-unten)"], [".tb-eigen .sk", 3]);
    pruefe(await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "T3", { ms: 4000 }), "Karte der Ablage auf eine eigene ziehen");
    await dran(g); await warte(200);
    await tippe(g, ".tb-stelle.ist-stapel"); await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "Z"); await dran(g);
    await tippe(g, ".tb-stelle.ist-ablage"); await warte(150); await tippe(g, ".tb-eigen .sk", 9);
    pruefe(await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "W9", { ms: 4000 }), "Gezogene Karte weglegen und dafür aufdecken");
    await dran(g); await warte(200);
    await tippe(g, ".tb-stelle.ist-stapel"); await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "Z"); await dran(g);
    await ziehe(g, [".tb-stelle.ist-hand .sk"], [".tb-eigen .sk", 11]);
    pruefe(await bis(async () => (await vonMir("AAAAAAAAAA")).at(-1) === "S11", { ms: 4000 }), "Gezogene Karte auf eine eigene ziehen");
    await g.foto("4-ts");
  })(), (async () => {
    const g = await neu("Mara", { schnell: false });
    await oeffne(g, id); await drin(g);
    await tischFuer(g, id, "zwoelferturm", { raum: "BBBBBBBBBB", regel: "20", saat: 5 });
    let getippt = 0; let gezogen = 0; let abgelegt = 0;
    for (let i = 0; i < 16; i += 1) {
      if (!await dran(g)) throw new Error("Zwölferturm: Ich komme nicht mehr dran");
      const { zug } = await meinStand(g);
      const t = zug.slice(1);
      const vorher = (await vonMir("BBBBBBBBBB")).length;
      const von = t[0] === "V" ? [".zb-platz.ist-vorrat .sk:not(.ist-unten)"] : t[0] === "A" ? [`.zb-platz.ist-ablage:nth-of-type(${Number(t[1]) + 2}) .sk.ist-oberste`] : [`.sk.ist-hand[data-i="${t[1]}"]`];
      const zu = t[0] === "E" ? [".zb-platz.ist-ablage", Number(t[2])] : [".zb-platz.ist-turm", Number(t.at(-1))];
      if (i % 2) { await ziehe(g, von, zu); gezogen += 1; } else { await tippe(g, ...von); await warte(120); await tippe(g, ...zu); getippt += 1; }
      if (t[0] === "E") abgelegt += 1;
      if (!await bis(async () => (await vonMir("BBBBBBBBBB")).at(vorher) === t, { ms: 4000 })) { await g.foto("4-zt-fehler"); throw new Error(`Zwölferturm: ${t} kam nicht an (${i % 2 ? "gezogen" : "getippt"}), stattdessen ${(await vonMir("BBBBBBBBBB")).at(vorher)}`); }
    }
    pruefe(getippt === 8 && gezogen === 8 && abgelegt > 0, "Zwölferturm: bauen und ablegen mit Tippen und Ziehen");
    await g.foto("4-zt");
  })()]);
});

await teil(5, "Ausfälle", async (neu, id) => {
  await anlegen(id);
  const test = { tempo: 0.1, zeit: 0.1 };
  const g = [await neu("Vera", { test }), await neu("Nils", { test }), await neu("Mara", { test })];
  await Promise.all(g.map((x, i) => oeffne(x, id, i === 0)));
  await Promise.all(g.map(drin));
  await eroeffne(g[0], "zt");
  for (const x of g.slice(1)) await setzeDazu(x);
  const raum = raumVon(g[0]);
  await warte(500);
  await setze(`tisch/${raum}/wahl`, { regel: "30", bots: 0 });
  await warte(200);
  await g[0].seite.locator(".st-lobbystart button").click();
  await bis(async () => (await Promise.all(g.map(tisch))).every((t) => t.ansicht === "spiel" && t.nr === 1));
  // Nur Vera und Mara spielen; Nils ist da, tut aber nichts.
  await Promise.all([spielen(g[0]), spielen(g[2])]);
  const sitzN = (await tisch(g[1])).sitz;
  const platz = "abc"[sitzN];
  pruefe(await bis(async () => { const t = await tisch(g[0]); return !t.ende && t.dran[0] === sitzN; }, { ms: 8000 }), "Der Tisch wartet auf Nils");
  const erinnern = g[0].seite.locator("button", { hasText: "Erinnern" });
  await erinnern.waitFor({ timeout: 6000 }); await g[0].foto("5-erinnern"); await erinnern.click();
  pruefe(await bis(() => g[1].seite.evaluate(() => /wartet: Du bist dran/.test(document.body.innerText)), { ms: 4000 }), "Die Erinnerung kommt bei Nils an");
  // Netz weg: erst der Knopf, dann von selbst.
  await g[1].kontext.setOffline(true);
  pruefe(await bis(async () => (await verlauf(raum, 1)).includes(`${platz}*1`), { ms: 15000 }), "Ist sein Netz weg, übernimmt der Computer von selbst");
  const n1 = (await tisch(g[0])).n;
  pruefe(await bis(async () => (await tisch(g[0])).n > n1 + 12, { ms: 9000 }), "Die Partie geht ohne ihn weiter");
  await g[1].kontext.setOffline(false);
  pruefe(await bis(async () => { const v = await verlauf(raum, 1); return v.lastIndexOf(`${platz}+`) > v.lastIndexOf(`${platz}*1`); }, { ms: 20000 }), "Kommt sein Netz zurück, spielt er wieder selbst");
  await spielen(g[1]);
  pruefe(await bis(async () => { const t = await tisch(g[1]); return !t.ersetzt.length && t.n > n1 + 14; }, { ms: 8000 }), "Nils hat alles nachgeholt und spielt mit");
  // Mitten in der Partie neu laden.
  await g[2].seite.reload();
  await bis(async () => (await tisch(g[2]))?.ansicht === "spiel", { ms: 9000 });
  await Promise.all(g.slice(0, 2).map((x) => spielen(x, false)));
  await warte(700);
  pruefe(await bis(() => allesGleich(g), { ms: 6000 }), "Nach dem Neuladen hat Mara denselben Stand wie alle");
  // Verlassen: Der Computer ist sofort da.
  await Promise.all(g.slice(0, 2).map((x) => spielen(x)));
  await g[2].druck(".st-leiste .sr-rund", { ms: 4000 });
  await g[2].seite.locator("dialog[open] button", { hasText: "Verlassen" }).click();
  await drin(g[2]);
  pruefe((await verlauf(raum, 1)).some((t) => t.endsWith("*3")), "Wer den Tisch verlässt, wird sofort vom Computer ersetzt");
  pruefe(await bis(() => g[2].seite.locator("button.sr-tisch").count(), { ms: 5000 }), "Mara sieht den Tisch im Bereich");
  await setzeDazu(g[2]);
  pruefe(await bis(async () => (await tisch(g[2]))?.sitz >= 0 && !(await tisch(g[2])).ersetzt.length, { ms: 9000 }), "Kommt sie zurück, spielt sie wieder selbst");
  // Zwei Fenster derselben Person: Eines geht zu, die Person bleibt da.
  const zweites = await g[0].kontext.newPage();
  await zweites.goto(g[0].seite.url()); await warte(900); await zweites.close(); await warte(1200);
  const k0 = await g[0].seite.evaluate(() => window.LernappMini.kennung());
  pruefe((await lies(`tisch/${raum}/spieler/${k0}/online`)) === true, "Ein zweites Fenster, das zugeht, meldet niemanden ab");
  // Alle gleichzeitig dasselbe wollen: Kein Zug geht doppelt.
  const v = await verlauf(raum, 1);
  const nach = await g[0].seite.evaluate(({ v }) => { const T = window.SpielrundeSeite.stand().tisch.innen; const s = T.logik.neu({ saat: T.partie.saat, anzahl: T.partie.sitze.length, regel: T.partie.regel }); return v.filter((t) => !/^[a-j][*+]/.test(t) && !T.logik.zug(s, t)).length; }, { v });
  pruefe(nach <= 2, `Kaum ein Zug im Verlauf ist ungültig (${nach} von ${v.length})`);
});

await teil(6, "Runde an zwei Tischen", async (neu, id) => {
  await anlegen(id);
  const namen = ["Vera", "Nils", "Mara", "Timo", "Lena", "Jonas", "Petra", "Urs"];
  const g = await Promise.all(namen.map((n, i) => neu(n, { viewport: i % 3 === 1 ? COMPUTER : HANDY })));
  await Promise.all(g.map((x, i) => oeffne(x, id, i === 0)));
  await Promise.all(g.map(drin));
  pruefe(await bis(async () => Object.keys((await lies(`bereich/${id}/leute`)) || {}).length === 8), "Acht Leute sind im Bereich");
  await g[0].seite.locator(".sr-leitung button", { hasText: "Runde starten" }).click();
  await g[0].seite.locator("dialog[open] .sr-auswahl button", { hasText: "Tiefstapler" }).click();
  await g[0].seite.locator("dialog[open] .sr-auswahl button", { hasText: "Eine Runde" }).click();
  await g[0].seite.locator(".sr-plan-fuss button").click();
  pruefe(await bis(async () => (await Promise.all(g.map(tisch))).every((t) => t?.ansicht === "spiel" && t.sitz >= 0), { ms: 12000 }), "Alle springen von selbst an ihren Tisch");
  const t = await Promise.all(g.map(tisch));
  const raeume = [...new Set(g.map(raumVon))];
  pruefe(raeume.length === 2 && t.every((x) => x.sitze.length === 4), `Zwei Tische zu viert (${raeume.length}, ${t.map((x) => x.sitze.length)})`);
  pruefe(new Set(t.map((x) => x.name)).size === 2, "Die Tische heissen verschieden");
  await Promise.all(g.map((x) => spielen(x)));
  pruefe(await bis(async () => (await Promise.all(g.map(tisch))).every((x) => x.ende && !x.aus), { ms: 60000, schritt: 300 }), "Beide Partien kommen zum Ende");
  for (const r of raeume) pruefe(await allesGleich(g.filter((x) => raumVon(x) === r)), "An jedem Tisch haben alle denselben Stand");
  pruefe(await bis(async () => Object.keys((await lies(`bereich/${id}/ergebnis`)) || {}).length === 2, { ms: 8000 }), "Beide Ergebnisse stehen im Bereich");
  await g[1].seite.locator("dialog[open] button", { hasText: "Zur Spielrunde" }).click({ timeout: 8000 }); await drin(g[1]);
  pruefe(await bis(async () => (await g[1].seite.locator(".sr-rang-zeile:not(.ist-kopf)").count()) === 8, { ms: 5000 }), "In der Rangliste stehen alle acht");
  await g[1].foto("6-rangliste");
  // Die nächste Runde holt alle, auch wer noch das Ergebnis ansieht.
  await g[0].seite.locator("dialog[open] button", { hasText: "Zur Spielrunde" }).click(); await drin(g[0]);
  await g[0].seite.locator(".sr-leitung button", { hasText: "Runde starten" }).click();
  await g[0].seite.locator("dialog[open] .sr-auswahl button", { hasText: "Zwölferturm" }).click();
  await g[0].seite.locator(".sr-plan-fuss button").click();
  pruefe(await bis(async () => { const x = await Promise.all(g.map(tisch)); return x.every((y) => y?.ansicht === "spiel" && !y.ende && y.sitz >= 0) && g.every((y) => !raeume.includes(raumVon(y))); }, { ms: 15000 }), "Die zweite Runde mit dem anderen Spiel holt alle acht an neue Tische");
});

await teil(7, "Zehn an einem Tisch", async (neu, id) => {
  const { g, raum } = await ganzePartie(neu, id, "ts", { leute: ["Vera", "Nils", "Mara", "Timo", "Lena", "Jonas", "Petra", "Urs", "Silvan", "Anna"], bots: 0, regel: "0", ms: 70000, zuschauer: "Elfie" });
  await g[0].foto("7-zehn");
  pruefe((await lies(`tisch/${raum}/partie/sitze`)).length === 10, "Zehn sitzen in der Partie");
});

// Der Block aus dem Adminbereich für sich allein: Die Anmeldung gehört zu
// admin.js, und ob der Admin darf, prüft test-rules.mjs. Hier schreibt er als
// Besitzer des Emulators.
await teil(8, "Adminbereich", async (neu) => {
  const a = await neu("Admin", { viewport: process.env.BREIT ? COMPUTER : HANDY });
  await a.seite.goto(`${H.BASIS}/admin-spielrunde.js`);
  a.seite.on("dialog", (d) => d.accept());
  await a.seite.setContent(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="styles.css"><body data-page="admin"><main class="adm-seite" data-probe></main><script src="admin-spielrunde.js"></script><script>
    const holen = window.fetch.bind(window);
    window.fetch = (wo, wie = {}) => holen(wo, { ...wie, headers: { Authorization: "Bearer owner" } });
    window.AdminSpielrunde.baue({ nutzer: null, klappBlock: (id, titel, klasse) => {
      const block = document.createElement("section"); block.className = "adm-block " + klasse;
      const kopf = document.createElement("h2"); kopf.textContent = titel;
      const inhalt = document.createElement("div"); const zahl = document.createElement("span");
      block.append(kopf, inhalt); document.querySelector("[data-probe]").append(block);
      return { block, inhalt, zahl, oeffne() {} };
    } });
  </script></body></html>`);
  pruefe(await bis(async () => /Noch keine Spielrunde|angelegt am/.test(await a.seite.innerText("main")), { ms: 5000 }), "Die Liste ist da");
  await a.seite.getByRole("button", { name: "Neue Spielrunde" }).click();
  await a.seite.getByLabel("Name").fill("Kartenrunde");
  await a.seite.getByLabel("Text, freiwillig").fill("Freitag, 20 Uhr");
  await a.seite.getByLabel("Höchstzahl Leute").fill("14");
  await a.foto("8-formular");
  await a.seite.getByRole("button", { name: "Anlegen" }).click();
  const feld = (wort) => a.seite.getByLabel(wort).inputValue();
  await a.seite.getByLabel("Link für die Leitung").waitFor({ timeout: 5000 });
  const [leiten, alle] = [await feld("Link für die Leitung"), await feld("Link für alle")];
  await a.foto("8-links");
  pruefe(leiten.startsWith(`${alle}#leitung=`) && /\?b=[A-Z2-9]{10}$/.test(alle) && /#leitung=[A-Za-z0-9]{24}$/.test(leiten), `Zwei Links (${alle})`);

  const chefin = await neu("Vera");
  await chefin.seite.goto(leiten); await drin(chefin);
  pruefe(await bis(() => chefin.seite.locator(".sr-leitung").count(), { ms: 5000 }), "Der erste Link gibt die Leitung");
  const gast = await neu("Nils");
  await gast.seite.goto(alle); await drin(gast);
  pruefe(await gast.seite.locator(".sr-leitung").count() === 0, "Der zweite Link nicht");
  await chefin.seite.locator(".sr-leitung button", { hasText: "Einstellungen" }).click();
  const feldName = chefin.seite.locator("dialog[open] input").first();
  await feldName.fill("Jassrunde"); await feldName.blur();
  const id = alle.slice(-10);
  const speichern = chefin.seite.locator("dialog[open] button", { hasText: /Speichern|Fertig/ });
  if (await speichern.count()) await speichern.first().click();
  pruefe(await bis(async () => (await lies(`bereich/${id}/info/name`)) === "Jassrunde", { ms: 5000 }), "Die Leitung ändert den Namen");
  await eroeffne(gast, "ts");

  await a.seite.getByRole("button", { name: "Leitungs-Link erneuern" }).click();
  pruefe(await bis(async () => (await feld("Link für die Leitung").catch(() => leiten)) !== leiten, { ms: 5000 }), "Der Leitungs-Link ist ein neuer");
  await chefin.seite.reload(); await drin(chefin);
  pruefe(await bis(async () => (await chefin.seite.locator(".sr-leitung").count()) === 0, { ms: 6000 }), "Der alte Leitungs-Link gilt nicht mehr");

  await a.seite.getByRole("button", { name: "Löschen" }).click();
  pruefe(await bis(async () => (await lies(`bereich/${id}`)) === null && (await lies(`bereichGeheim/${id}`)) === null && !Object.values((await lies("tisch")) || {}).some((t) => t.info?.bereich === id), { ms: 5000 }), "Gelöscht ist alles, samt Tischen");
  pruefe(await bis(async () => /gibt es nicht|aufgelöst|nicht mehr/i.test(await text(chefin)), { ms: 6000 }), "Wer noch da ist, erfährt es");
});

// Am 1.1.2027 blieb in der ersten echten Partie eine Handkarte liegen, obwohl
// sie passte: Der Finger lag schon auf ihr, als die vorige ankam und die Hand
// nachrutschte. Das Loslassen kam nie an, und die Karte war danach taub.
await teil(9, "Schnelle Finger", async (neu, id) => {
  await anlegen(id);
  const g = await neu("Nils", { schnell: false, test: {} });
  const s = g.seite;
  const cdp = await s.context().newCDPSession(s);
  const finger = (type, o) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: o ? [{ x: o.x, y: o.y, id: 1 }] : [] });
  const mitte = (u) => s.evaluate((u) => { const r = window.SpielrundeSeite.stand().tisch.innen.brett.innen.hand.get(u)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, u);
  const kurz = async (o) => { await finger("touchStart", o); await warte(30); await finger("touchEnd"); };
  await oeffne(g, id); await drin(g);
  let versuche = 0; let taub = 0; let gespielt = 0;
  for (const wartezeit of [0, 60, 140, 240]) for (const saat of [3, 8, 21]) {
    // Ein Stand mitten im Spiel: Ich bin dran, und zwei Handkarten passen.
    const plan = await s.evaluate((saat) => {
      const L = window.ZwoelferturmLogik;
      for (let mehr = 0; mehr < 400; mehr += 1) {
        const st = L.neu({ saat: saat * 1000 + mehr, anzahl: 4, regel: "15" }); const zuege = [];
        for (let n = 0; n < 120 && !st.ende; n += 1) {
          if (st.am === 1) {
            const h = st.hand[1];
            for (let i = 0; i < h.length; i += 1) for (let t = 0; t < 4; t += 1) {
              if (h.length < 3 || h[i].w === 0 || !L.passt(st, h[i], t) || t !== [0, 1, 2, 3].find((x) => L.passt(st, h[i], x))) continue;
              const probe = JSON.parse(JSON.stringify(st)); L.zug(probe, `bH${i}${t}`);
              if (probe.letzter.fuenf || probe.letzter.voll) continue;
              const k = probe.hand[1].find((x) => x.w && [0, 1, 2, 3].some((y) => L.passt(probe, x, y)));
              if (!k) continue;
              const sitze = { 0: { k: "bot1", n: "PC 1" }, 1: { k: "mini_ich", n: "Nils" }, 2: { k: "bot2", n: "PC 2" }, 3: { k: "bot3", n: "PC 3" } };
              localStorage.setItem("spielrunde.ueben", JSON.stringify({ spiel: "zwoelferturm", partie: { nr: 1, saat: saat * 1000 + mehr, regel: "15", ms: 1, sitze }, zuege }));
              return { erste: h[i].u, zweite: k.u };
            }
          }
          const z = L.computer(st, st.am); L.zug(st, z); zuege.push(z);
        }
      }
      return null;
    }, saat);
    if (!plan) continue;
    await s.goto(`${H.BASIS}/spielrunde?b=${id}&ueben=zwoelferturm`);
    await bis(() => mitte(plan.erste).catch(() => null), { ms: 8000 }); await warte(700);
    const a = await mitte(plan.erste); const b = await mitte(plan.zweite);
    await kurz(a); await warte(60); await kurz(a); // zweimal tippen baut sie ein
    await warte(wartezeit);
    await finger("touchStart", b); await warte(700); await finger("touchEnd"); await warte(150);
    versuche += 1;
    // Danach muss die Karte auf einen gewöhnlichen Tipp hören.
    const wahl = () => s.evaluate(() => window.SpielrundeSeite.stand().tisch.innen.brett.innen.wahl()?.u ?? null);
    if (await wahl() !== plan.zweite) { await kurz(await mitte(plan.zweite)); await warte(120); }
    if (await wahl() !== plan.zweite) { taub += 1; continue; }
    await kurz(await mitte(plan.zweite)); await warte(900);
    if (!await mitte(plan.zweite)) gespielt += 1;
  }
  pruefe(versuche === 12 && taub === 0, `Keine Karte bleibt taub (${taub} von ${versuche})`);
  pruefe(gespielt === versuche, `Jede lässt sich danach ausspielen (${gespielt} von ${versuche})`);
});

await H.schluss("Spielrunde");
