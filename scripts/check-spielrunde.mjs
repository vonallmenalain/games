/*
 * Die Spielrunde auf vielen Geräten: Zugang, ganze Partien beider Spiele,
 * Ausfälle, eine Runde an mehreren Tischen.
 * ---------------------------------------------------------------------------
 * Aufruf:  node scripts/check-spielrunde.mjs           (alles, rund 5 Minuten)
 *          TEIL=2 node scripts/check-spielrunde.mjs    (nur ein Teil, 1–12)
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
 *  10  Unruhige Finger: beide Spiele mit schnellen, halben und doppelten
 *      Tipps; danach muss das Bild dem Stand entsprechen und jeder Zug gehen,
 *      auch wenn zwischendurch das Netz weg war
 *  11  Zu früh getippt: drei Karten in einem Zug ohne Pause, eine Karte
 *      wählen oder die Ablage nehmen, während die anderen noch legen
 *  12  «Wer spielt» im Adminbereich: eine echte Partie und ältere Daten; das
 *      Nachschauen schreibt nichts, und die Spielrunde merkt nichts davon
 *
 * Läuft ganz im Emulator der Realtime Database mit den echten Regeln.
 */
import { mitEmulator, werkstatt, warte, bis } from "./vier-geraete.mjs";

mitEmulator(import.meta.url);
const TEIL = Number(process.env.TEIL || 0);
const H = await werkstatt();
const { pruefe } = H;
const ID = ["K7QMX2PA9Z", "K7QMX2PA9Y", "K7QMX2PA9X", "K7QMX2PA9W", "K7QMX2PA9V", "K7QMX2PA9U", "K7QMX2PA9T", "", "K7QMX2PA9S", "K7QMX2PA9R", "K7QMX2PA9Q", "K7QMX2PA9P"];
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
// Der Block «Spielrunden», ohne den übrigen Adminbereich und ohne Anmeldung.
async function adminSeite(neu) {
  const a = await neu("Admin", { viewport: process.env.BREIT ? COMPUTER : HANDY, test: { tempo: 0.04, takt: 2000 } });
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
  return a;
}
await teil(8, "Adminbereich", async (neu) => {
  const a = await adminSeite(neu);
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

// Ein Mensch tippt, bevor das Bild steht: Die Karten fliegen noch, die anderen
// haben kaum abgelegt. Der Affe tut das mit Absicht, mit echten Fingern, und
// schaut nach jedem Schwung: Zeigt das Bild, was gilt? Spielt jeder Tipp genau
// die Karte, auf der er lag? Und geht danach ein ganz gewöhnlicher Zug?
await teil(10, "Unruhige Finger", async (neu, id) => {
  await anlegen(id);
  const SAAT = Number(process.env.AFFE_SAAT || 1);
  const ms = Number(process.env.AFFE_MS || 38000);
  const summe = { schwuenge: 0, netz: 0, zuege: 0, falsch: [], bild: [], stumm: [] };
  // Zwei Affen und ein Computer an einem echten Tisch.
  const affenTisch = async (spiel, saat, raum) => {
    const g = await Promise.all(["Nils", "Mara"].map((n) => neu(n, { schnell: false, test: { tempo: 0.05 } })));
    await Promise.all(g.map(async (x) => { await oeffne(x, id); await drin(x); }));
    const k = await Promise.all(g.map((x) => x.seite.evaluate(() => window.LernappMini.kennung())));
    await setze(`tisch/${raum}`, {
      info: { spiel, bereich: id, name: "Tisch 1", erstellt: Date.now() }, wahl: { regel: "100", bots: 1 },
      partie: { nr: 1, saat, regel: spiel === "zwoelferturm" ? "30" : "100", ms: Date.now(), sitze: { 0: { k: k[0], n: "Nils" }, 1: { k: k[1], n: "Mara" }, 2: { k: "bot1", n: "PC 1" } } },
    });
    await Promise.all(g.map((x) => x.seite.goto(`${H.BASIS}/spielrunde?b=${id}&tisch=${raum}`)));
    await Promise.all(g.map((x) => bis(async () => (await tisch(x))?.ansicht === "spiel")));
    await Promise.all(g.map((x, i) => affe(x, spiel, saat + i, i)));
    pruefe(await bis(() => allesGleich(g), { ms: 6000 }), `${spiel}: Beide Geräte haben am Schluss denselben Stand`);
    const alle = await verlauf(raum, 1);
    const schlecht = await g[0].seite.evaluate(({ spiel, saat, alle }) => { const L = spiel === "zwoelferturm" ? window.ZwoelferturmLogik : window.TiefstaplerLogik; const st = L.neu({ saat, anzahl: 3, regel: spiel === "zwoelferturm" ? "30" : "100" }); return alle.filter((t) => !/[*+]/.test(t) && !L.zug(st, t)).length; }, { spiel, saat, alle });
    pruefe(alle.length > 20 && schlecht <= 2, `${spiel}: ${alle.length} Züge im Verlauf, ${schlecht} davon ungültig`);
  };
  const affe = async (g, spiel, saat, sitz) => {
    const s = g.seite;
    let h = saat * 7919;
    const zufall = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 13), 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
    const einer = (l) => l[Math.floor(zufall() * l.length)];
    // Welche Karte lag unter dem Finger, welche wurde gespielt?
    await s.evaluate(() => {
      const T = window.SpielrundeSeite.stand().tisch.innen;
      const w = window.__affe = { getippt: [], falsch: [], schon: new Set() };
      const oben = (l) => l[l.length - 1];
      const ich = String.fromCharCode(97 + T.sitz);
      document.addEventListener("pointerdown", (e) => {
        const B = T.brett.innen;
        if (B.tuerme) {
          B.hand.forEach((k, u) => { if (k.contains(e.target)) w.getippt.push(u); });
          if (B.vorrat.contains(e.target)) w.getippt.push(`V${B.vorrat.querySelector(".sk:not(.ist-unten)").dataset.w}`);
          B.ablagen.forEach((a, j) => { if (a.p.contains(e.target)) w.getippt.push(`A${j}${oben(a.karten)?.dataset.w}`); });
        } else if (e.target.closest(".tb-eigen .sk, .tb-stelle.ist-ablage")) w.getippt.push(`T${document.querySelector(".tb-stelle.ist-ablage .sk:not(.ist-unten)").dataset.w}`);
        if (w.getippt.length > 40) w.getippt.splice(0, 20);
      }, true);
      const zug = T.logik.zug;
      T.logik = { ...T.logik, zug: (st, text) => {
        const ab = st.ablage ? oben(st.ablage) : null;
        const ok = zug(st, text);
        const nr = `${st.nr}:${text}`;
        if (ok && st === T.stand && text[0] === ich && !w.schon.has(nr) && !T.ersetzt.has(T.sitz)) {
          w.schon.add(nr);
          const l = st.letzter;
          const passt = { H: () => w.getippt.includes(l.karte.u), E: () => w.getippt.includes(l.karte.u), V: () => w.getippt.includes(`V${l.karte.w}`), A: () => w.getippt.includes(`A${l.von}${l.karte.w}`), T: () => w.getippt.at(-1) === `T${ab}` }[l.art];
          if (passt && !passt()) w.falsch.push(`${text} (${l.karte ? l.karte.w : ab}) nach ${w.getippt.slice(-6).join(" ")}`);
        }
        return ok;
      } };
    });
    const cdp = await s.context().newCDPSession(s);
    const fass = (type, ...o) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: o.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i + 1 })) });
    const orte = () => s.evaluate(() => {
      const B = window.SpielrundeSeite.stand().tisch.innen.brett.innen;
      const m = (k) => { const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
      if (B.tuerme) return { karten: [...B.hand.values()].map(m), vorrat: [m(B.vorrat)], ablagen: B.ablagen.map((a) => m(a.p)), ziele: B.tuerme.map((t) => m(t.p)) };
      return { karten: [...document.querySelectorAll(".tb-eigen .sk")].map(m), vorrat: [m(document.querySelector(".tb-stelle.ist-stapel"))], ablagen: [m(document.querySelector(".tb-stelle.ist-ablage"))], ziele: [m(document.querySelector(".tb-stelle.ist-hand"))] };
    });
    const tipp = async (o, halte = 20) => { await fass("touchStart", o); if (halte) await warte(halte); await fass("touchEnd"); };
    const zieh = async (a, b) => { await fass("touchStart", a); for (let i = 1; i <= 5; i += 1) { await fass("touchMove", { x: a.x + (b.x - a.x) * i / 5, y: a.y + (b.y - a.y) * i / 5 }); await warte(8); } await fass("touchEnd"); };
    const schwung = async () => {
      const wie = 3 + Math.floor(zufall() * 6);
      for (let i = 0; i < wie; i += 1) {
        const o = await orte();
        if (!o.karten.length) return;
        const z = zufall();
        if (z < 0.34) { const k = einer(o.karten); await tipp(k); await warte(25); await tipp(k); }
        else if (z < 0.46) await tipp(einer(o.karten), einer([0, 30, 180, 420]));
        else if (z < 0.6) await tipp(einer(o.ziele));
        else if (z < 0.72) { const v = einer(o.vorrat); await tipp(v); if (spiel === "zwoelferturm") await tipp(v); }
        else if (z < 0.8) await tipp(einer(o.ablagen));
        else if (z < 0.93) await zieh(einer([...o.karten, ...o.vorrat, ...o.ablagen, ...(spiel === "zwoelferturm" ? [] : o.ziele)]), einer([...o.ziele, ...o.karten, ...o.ablagen]));
        else { const a = einer(o.karten); const b = { ...einer([...o.karten, ...o.ablagen]), id: 2 }; await fass("touchStart", { ...a, id: 1 }); await fass("touchStart", { ...a, id: 1 }, b); await warte(30); await fass("touchEnd", { ...a, id: 1 }); await fass("touchEnd"); }
        await warte(einer([0, 0, 15, 40, 90, 200]));
      }
    };
    // Was zeigt das Bild – und was gilt?
    const vergleiche = () => s.evaluate(() => {
      const T = window.SpielrundeSeite.stand().tisch.innen;
      const B = T.brett.innen;
      const st = T.stand;
      const fehler = [];
      const wert = (k) => (k.classList.contains("ist-zu") ? null : Number(k.dataset.w));
      const oben = (l) => l[l.length - 1];
      const gleich = (was, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) fehler.push(`${was}: Bild ${JSON.stringify(a)}, Stand ${JSON.stringify(b)}`); };
      if (document.querySelector(".sr-flieger, .ist-inhand")) fehler.push("Eine Karte hängt in der Luft");
      if (document.querySelector(".ist-gezogen, .ist-ueber")) fehler.push("Eine Karte gilt noch als gezogen");
      if ([...document.querySelectorAll(".st .sk")].some((k) => k.style.visibility === "hidden")) fehler.push("Eine Karte ist unsichtbar");
      if (B.tuerme) {
        const ich = T.sitz;
        const sortiert = [...st.hand[ich]].sort((a, b) => (a.w || 99) - (b.w || 99) || a.u - b.u);
        gleich("Hand", [...document.querySelectorAll(".zb-hand .sk")].map(wert), sortiert.map((k) => k.w));
        gleich("Türme", B.tuerme.map((t) => (t.k.classList.contains("ist-leer") ? null : wert(t.k))), st.tuerme.map((t) => oben(t)?.w ?? null));
        gleich("Vorrat", wert(B.vorrat.querySelector(".sk:not(.ist-unten)")), oben(st.vorrat[ich])?.w ?? null);
        gleich("Ablagen", B.ablagen.map((a) => (a.karten.length ? wert(oben(a.karten)) : null)), st.ablagen[ich].map((l) => oben(l)?.w ?? null));
      } else {
        const z = [...document.querySelectorAll(".tb-eigen .sk")];
        gleich("Meine Karten", z.map((k) => (k.classList.contains("ist-weg") ? "weg" : wert(k))), st.karten[T.sitz].map((k) => (k.weg ? "weg" : k.offen ? k.w : null)));
        gleich("Ablage", document.querySelector(".tb").dataset.modus === "weg" ? st.ablage.at(-1) : wert(document.querySelector(".tb-stelle.ist-ablage .sk:not(.ist-unten)")), st.ablage.at(-1));
        gleich("Gezogen", document.querySelector(".tb-stelle.ist-hand").classList.contains("hat"), st.hand !== null);
      }
      return fehler;
    });
    // Ist die Zeit um, hört vielleicht das andere Gerät gerade auf: Auf dessen
    // Zug wartet niemand mehr.
    const t0 = Date.now();
    const vorbei = () => Date.now() - t0 >= ms;
    const ruhe = () => bis(async () => vorbei() || s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch?.innen; return Boolean(T && !T.still && !T.ersetzt.has(T.sitz) && !T.zeigt && !T.schritte.length && !T.aus.length && (T.stand.ende || T.stand.phase === "runde" || (T.logik.dran(T.stand).includes(T.sitz)))); }), { ms: 30000, schritt: 25 });
    // Ein gewöhnlicher Zug, ganz ohne Eile.
    const zugGeht = async () => {
      const t = await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand.ende || T.stand.phase === "runde" ? "" : T.logik.computer(T.stand, T.sitz)?.slice(1) || ""; });
      if (!t) return;
      const nr = await s.evaluate(() => window.SpielrundeSeite.stand().tisch.innen.stand.nr);
      const o = await orte();
      const an = async (...w) => { for (const x of w) { await tipp(x, 30); await warte(140); } };
      if (spiel === "zwoelferturm") {
        // Zuerst nichts mehr gewählt: Ein Schwung kann eine Karte gewählt lassen.
        const quelle = t[0] === "V" ? { art: "V", ort: o.vorrat[0] } : t[0] === "A" ? { art: "A", i: +t[1], ort: o.ablagen[+t[1]] } : { art: "H", i: +t[1], ort: await s.evaluate((i) => { const r = document.querySelector(`.zb-hand .sk[data-i="${i}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, +t[1]) };
        const wahl = await s.evaluate(() => window.SpielrundeSeite.stand().tisch.innen.brett.innen.wahl());
        if (wahl && quelle.art !== "H") { const e = await s.evaluate((u) => { const k = window.SpielrundeSeite.stand().tisch.innen.brett.innen.hand.get(u); if (!k) return null; const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, wahl.u); if (e && wahl.art === "H") { const passt = await s.evaluate((u) => { const T = window.SpielrundeSeite.stand().tisch.innen; const k = T.stand.hand[T.sitz].find((x) => x.u === u); return [0, 1, 2, 3].some((i) => T.logik.passt(T.stand, k, i)); }, wahl.u); if (passt) return; await an(e); } }
        const schon = wahl && wahl.art === quelle.art && (quelle.art === "V" || wahl.i === quelle.i);
        if (!schon) await an(quelle.ort);
        await an(t[0] === "E" ? o.ablagen[+t[2]] : o.ziele[+t.at(-1)]);
      } else {
        const modus = await s.evaluate(() => document.querySelector(".tb").dataset.modus);
        if (modus) await an(o.ablagen[0]);
        if (t === "Z") await an(o.vorrat[0]);
        else if (t[0] === "O" || t[0] === "S") await an(o.karten[+t.slice(1)]);
        else await an(o.ablagen[0], o.karten[+t.slice(1)]);
      }
      summe.zuege += 1;
      if (!await bis(() => s.evaluate((nr) => window.SpielrundeSeite.stand().tisch.innen.stand.nr > nr, nr), { ms: 1500, schritt: 30 })) { summe.stumm.push(`${spiel} ${t}`); if (process.env.BILDER) await g.foto(`10-stumm-${saat}-${summe.stumm.length}`); }
    };
    const phase = () => s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand.ende ? "ende" : T.stand.phase; });
    while (!vorbei()) {
      // Meist beginnt ein Schwung, sobald man dran ist – auch wenn die Karten
      // der anderen noch fliegen.
      if (zufall() < 0.6) await bis(() => s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand.ende || T.stand.phase === "runde" || T.logik.dran(T.stand).includes(T.sitz); }), { ms: 30000, schritt: 8 });
      else if (!await ruhe()) { if (vorbei()) break; summe.stumm.push(`${spiel}: Der Tisch kommt nicht zur Ruhe ${JSON.stringify(await tisch(g))?.slice(0, 200)}`); break; }
      if (vorbei()) break;
      const p = await phase();
      if (p === "ende") break;
      if (p === "runde") { await s.locator(".st-runde button:visible").first().click({ timeout: 800 }).catch(() => {}); await warte(150); continue; }
      // Ab und zu ist mittendrin kurz das Netz weg.
      const weg = zufall() < 0.15;
      if (weg) await g.kontext.setOffline(true);
      await schwung();
      if (weg) { await warte(einer([0, 400, 1500])); await g.kontext.setOffline(false); summe.netz += 1; }
      summe.schwuenge += 1;
      if (!await ruhe()) { if (vorbei()) break; summe.stumm.push(`${spiel}: Der Tisch steht nach einem Schwung ${JSON.stringify(await tisch(g))?.slice(0, 200)}`); break; }
      await warte(260);
      if (!await ruhe() || vorbei()) break;
      const a = await vergleiche();
      // Am echten Tisch kann genau jetzt ein fremder Zug kommen: nochmals schauen.
      if (a.length) { await warte(500); if (!await ruhe() || vorbei()) break; summe.bild.push(...(await vergleiche()).filter((x) => a.includes(x)).map((x) => `${spiel} ${x}`)); }
      summe.falsch.push(...(await s.evaluate(() => window.__affe.falsch.splice(0))).map((x) => `${spiel} ${x}`));
      if (zufall() < 0.5 && await ruhe() && !vorbei() && await phase() !== "ende") await zugGeht();
    }
    // Auch der letzte Schwung muss zu Ende gespielt sein.
    if (!await bis(() => s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return !T.zeigt && !T.schritte.length && !T.aus.length; }), { ms: 12000, schritt: 40 })) summe.stumm.push(`${spiel}: Am Schluss bleibt etwas in der Luft`);
  };
  await Promise.all([affenTisch("zwoelferturm", SAAT, "CCCCCCCCCC"), affenTisch("tiefstapler", SAAT + 50, "DDDDDDDDDD")]);
  const zeige = (l) => (l.length ? `: ${[...new Set(l)].slice(0, 6).join(" | ")}` : "");
  pruefe(summe.schwuenge > 20 && summe.zuege > 6, `${summe.schwuenge} Schwünge (${summe.netz}-mal das Netz weg), ${summe.zuege} gewöhnliche Züge dazwischen`);
  pruefe(!summe.bild.length, `Das Bild stimmt immer mit dem Stand überein (${summe.bild.length} Abweichungen)${zeige(summe.bild)}`);
  pruefe(!summe.falsch.length, `Gespielt wird immer die Karte unter dem Finger (${summe.falsch.length} falsche)${zeige(summe.falsch)}`);
  pruefe(!summe.stumm.length, `Danach geht jeder gewöhnliche Zug (${summe.stumm.length} nicht)${zeige(summe.stumm)}`);
});

// Wer am Zug ist, entscheidet der Stand – und der ist dem Bild voraus. Wer
// tippt, bevor die Karten der anderen liegen, bekommt trotzdem genau, was er
// angetippt hat; im Zweifel geschieht nichts.
await teil(11, "Zu früh getippt", async (neu, id) => {
  await anlegen(id);
  const MS = Number(process.env.FRUEH_MS || 40000);
  const erg = {
    "Drei Karten ohne Pause": [], "Die Wahl bleibt, während die anderen noch legen": [],
    "Die Ablage wird erst genommen, wenn zu sehen ist, was dort liegt": [],
  };
  const lauf = async (spiel, saat) => {
    const g = await neu("Nils", { schnell: false, test: { tempo: 0.05 } });
    const s = g.seite;
    await oeffne(g, id); await drin(g);
    const cdp = await s.context().newCDPSession(s);
    const fass = (type, ...o) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: o.map((p) => ({ x: p.x, y: p.y, id: 1 })) });
    const tipp = async (o) => { await fass("touchStart", o); await fass("touchEnd"); };
    let nr = 0;
    const beginne = async () => {
      nr += 1;
      await s.evaluate(({ spiel, saat }) => {
        const sitze = { 0: { k: "bot1", n: "PC 1" }, 1: { k: "mini_ich", n: "Nils" }, 2: { k: "bot2", n: "PC 2" } };
        const regel = spiel === "zwoelferturm" ? "30" : "100";
        const L = spiel === "zwoelferturm" ? window.ZwoelferturmLogik : window.TiefstaplerLogik;
        // Wie viele Karten aus der Hand gehen jetzt hintereinander?
        const geht = (st0) => {
          const st = JSON.parse(JSON.stringify(st0));
          for (let n = 0; ; n += 1) {
            let f = "";
            st.hand[1].forEach((k, i) => { for (let t = 0; t < 4 && !f; t += 1) if (k.w && L.passt(st, k, t)) f = `bH${i}${t}`; });
            if (!f || st.hand[1].length < 2 || n === 3) return n;
            L.zug(st, f);
          }
        };
        let zuege;
        for (;; saat += 1) {
          const st = L.neu({ saat, anzahl: 3, regel });
          zuege = [];
          while (zuege.length < 12 || !L.dran(st).includes(1)) { const z = L.computer(st, L.dran(st)[0]); L.zug(st, z); zuege.push(z); }
          if (spiel !== "zwoelferturm" || geht(st) === 3) break;
        }
        localStorage.setItem("spielrunde.ueben", JSON.stringify({ spiel, partie: { nr: 1, saat, regel, ms: 1, sitze }, zuege }));
      }, { spiel, saat: saat * 100 + nr });
      await s.goto(`${H.BASIS}/spielrunde?b=${id}&ueben=${spiel}`);
      await bis(() => s.evaluate(() => Boolean(window.SpielrundeSeite?.stand()?.tisch?.innen?.brett?.innen && window.SpielrundeSeite.stand().tisch.innen.stand)).catch(() => false), { ms: 8000 });
      await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; const z = T.logik.zug; window.__g = []; T.logik = { ...T.logik, zug: (st, t) => { const ab = st.ablage?.at(-1); const ok = z(st, t); if (ok && st === T.stand && st.letzter.sitz === 1) window.__g.push({ t, u: st.letzter.karte?.u, w: st.letzter.karte?.w, ab }); return ok; } }; });
    };
    const ruhe = () => bis(() => s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return !T.zeigt && !T.schritte.length && (T.stand.ende || T.logik.dran(T.stand).includes(1)); }), { ms: 14000, schritt: 15 });
    await beginne();
    const ende = Date.now() + MS;
    while (Date.now() < ende) {
      await ruhe();
      if (await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand.ende || T.stand.phase === "runde"; })) { await beginne(); continue; }
      if (spiel === "zwoelferturm") {
        // Drei Karten, je zweimal angetippt, ohne Pause
        const plan = await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; const L = T.logik; const B = T.brett.innen; const st = JSON.parse(JSON.stringify(T.stand)); window.__g = []; const raus = [];
          for (let r = 0; r < 3; r += 1) { let f = null; st.hand[1].forEach((k, i) => { for (let t = 0; t < 4 && !f; t += 1) if (k.w && L.passt(st, k, t)) f = { u: k.u, w: k.w, i, t }; }); if (!f || st.hand[1].length < 2) break; const b = B.hand.get(f.u).getBoundingClientRect(); raus.push({ u: f.u, w: f.w, x: b.left + b.width / 2, y: b.top + b.height / 2 }); window.ZwoelferturmLogik.zug(st, `bH${f.i}${f.t}`); }
          window.__g = []; return raus; });
        if (plan.length === 3) { for (const p of plan) { await tipp(p); await tipp(p); } await ruhe(); const ge = await s.evaluate(() => window.__g.splice(0)); const soll = plan.map((p) => p.w).join(","); const ist = ge.map((x) => x.w).join(","); erg["Drei Karten ohne Pause"].push(soll === ist ? "" : `getippt ${soll}, gespielt ${ist}`); }
        // Ablegen, damit die anderen kommen
        const ab = await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; if (T.stand.ende) return null; const B = T.brett.innen; const m = (k) => { const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }; const z = T.logik.computer(T.stand, 1); return { k: m(document.querySelector(".zb-hand .sk")), a: m(B.ablagen[z[1] === "E" ? +z[3] : 0].p) }; });
        if (!ab) continue;
        if (!await s.evaluate(() => window.SpielrundeSeite.stand().tisch.innen.brett.innen.wahl()?.art === "H")) await tipp(ab.k);
        await warte(40); await tipp(ab.a);
        // Sobald ich dran bin, aber noch Karten fliegen: eine Karte wählen
        await warte(30);
        await bis(() => s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand.ende || (T.logik.dran(T.stand).includes(1) && T.stand.letzter?.sitz !== 1); }), { ms: 14000, schritt: 5 });
        const w = await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; if (T.stand.ende) return null; const k = [...T.brett.innen.hand][2] || [...T.brett.innen.hand][0]; const r = k[1].getBoundingClientRect(); return { u: k[0], x: r.left + r.width / 2, y: r.top + r.height / 2, hinkt: T.zeigt || T.schritte.length > 0, still: T.schritte.length }; });
        if (w?.hinkt) { await tipp(w); await ruhe(); await warte(50); const da = await s.evaluate(() => window.SpielrundeSeite.stand().tisch.innen.brett.innen.wahl()?.u ?? null); erg["Die Wahl bleibt, während die anderen noch legen"].push(da === w.u ? "" : `gewählt ${w.u}, danach ${da}`); }
      } else {
        // Erst den eigenen Zug ganz gewöhnlich fertig spielen …
        const zug = await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; const z = T.logik.computer(T.stand, 1); return z.slice(1); });
        const o = await s.evaluate(() => { const m = (k) => { const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }; return { st: m(document.querySelector(".tb-stelle.ist-stapel")), ab: m(document.querySelector(".tb-stelle.ist-ablage")), k: [...document.querySelectorAll(".tb-eigen .sk")].map(m) }; });
        if (await s.evaluate(() => document.querySelector(".tb").dataset.modus)) await tipp(o.ab);
        if (zug === "Z") { await tipp(o.st); await ruhe(); continue; }
        if (zug[0] === "O" || zug[0] === "S") await tipp(o.k[+zug.slice(1)]); else { await tipp(o.ab); await warte(40); await tipp(o.k[+zug.slice(1)]); }
        await warte(30);
        await bis(() => s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; return T.stand.ende || T.stand.phase !== "zug" || (T.logik.dran(T.stand).includes(1) && T.stand.letzter?.sitz !== 1); }), { ms: 14000, schritt: 5 });
        const w = await s.evaluate(() => { const T = window.SpielrundeSeite.stand().tisch.innen; window.__g = []; if (T.stand.ende || T.stand.phase !== "zug") return null; const i = T.stand.karten[1].findIndex((k) => !k.weg); return { i, hinkt: T.zeigt || T.schritte.length > 0, sieht: Number(document.querySelector(".tb-stelle.ist-ablage .sk:not(.ist-unten)").dataset.w), gilt: T.stand.ablage.at(-1) }; });
        // … dann nach der Ablage greifen, während dorthin noch Karten fliegen.
        if (w?.hinkt) { await tipp(o.ab); await tipp(o.k[w.i]); await ruhe(); const ge = (await s.evaluate(() => window.__g.splice(0)))[0]; erg["Die Ablage wird erst genommen, wenn zu sehen ist, was dort liegt"].push(ge?.t[1] === "T" && ge.ab !== w.sieht ? `gesehen ${w.sieht}, bekommen ${ge.ab}` : ""); }
      }
    }
  };
  await Promise.all([lauf("zwoelferturm", 1), lauf("zwoelferturm", 2), lauf("tiefstapler", 3)]);
  Object.entries(erg).forEach(([k, l]) => {
    const schlecht = l.filter(Boolean);
    pruefe(l.length && !schlecht.length, `${k} (${l.length} Fälle, ${schlecht.length} falsch)${schlecht.length ? `: ${schlecht.slice(0, 3).join(" | ")}` : ""}`);
  });
});

await teil(12, "Wer spielt", async (neu, id) => {
  const { g, raum } = await ganzePartie(neu, id, "ts", { leute: ["Vera", "Nils"], bots: 1, regel: "50", ms: 90000 });
  const echt = Object.values(await lies(`bereich/${id}/ergebnis`))[0];

  // Dazu eine zweite Spielrunde mit Geschichte: zwei alte Partien, eine
  // abgebrochene, eine laufende und eine allein gegen Computer.
  const ZWEI = "K7QMX2PA9N";
  const TAG = 86400000;
  const k = (n) => `mini_probe${n}0000`;
  const jetzt = Date.now();
  const sitze = (...l) => Object.fromEntries(l.map(([kk, n], i) => [i, { k: kk, n }]));
  const tischMit = (spiel, name, nr, ms, wer) => ({ info: { spiel, bereich: ZWEI, name, erstellt: ms }, wahl: { regel: "0", bots: 0 }, partie: { nr, saat: 5, regel: "0", ms, sitze: wer } });
  await setze(`bereich/${ZWEI}`, {
    info: { name: "Jassrunde", text: "", erstellt: jetzt - 50 * TAG, max: 12, spiele: "tiefstapler,zwoelferturm", aufnahme: true, tische: "alle", offen: true },
    leute: { [k(1)]: { name: "Mara", online: true, seit: jetzt - 50 * TAG, tisch: "CCCCCCCCCC" }, [k(2)]: { name: "Timo", online: false, seit: jetzt - 50 * TAG }, [k(3)]: { name: "Lena", online: false, seit: jetzt - 3 * TAG } },
    tische: { CCCCCCCCCC: { spiel: "tiefstapler", name: "Tisch 2", da: 1, leute: "Mara", laeuft: true, seit: jetzt } },
    ergebnis: {
      "BBBBBBBBBB-1": { raum: "BBBBBBBBBB", spiel: "zwoelferturm", ms: jetzt - 40 * TAG, liste: [{ k: k(1), n: "Mara", p: 1, z: 0 }, { k: k(2), n: "Timo", p: 2, z: 7 }] },
      "BBBBBBBBBB-2": { raum: "BBBBBBBBBB", spiel: "zwoelferturm", ms: jetzt - 10 * TAG, liste: [{ k: k(2), n: "Timo", p: 1, z: 0 }, { k: k(1), n: "Mara", p: 2, z: 4 }, { n: "PC 1", p: 3, z: 9 }] },
    },
  });
  await setze("tisch/BBBBBBBBBB", tischMit("zwoelferturm", "Tisch 1", 3, jetzt - 9 * TAG, sitze([k(1), "Mara"], [k(2), "Timo"])));
  await setze("tisch/CCCCCCCCCC", tischMit("tiefstapler", "Tisch 2", 1, jetzt - 5000, sitze([k(1), "Mara"], [k(3), "Lena"])));
  await setze("tisch/DDDDDDDDDD", tischMit("tiefstapler", "Tisch 3", 1, jetzt - 2 * TAG, sitze([k(3), "Lena"], ["bot1", "PC 1"])));

  await warte(1500);
  const ganz = async () => JSON.stringify([await lies("bereich"), await lies("bereichGeheim"), await lies("bereichBeweis")], (kk, v) => (kk === "seit" ? 0 : v));
  const bild = () => g[0].seite.evaluate(() => document.body.innerText);
  const [vorher, bildVorher] = [await ganz(), await bild()];
  const a = await adminSeite(neu);
  const schreibt = [];
  a.seite.on("request", (r) => { if (/\.json/.test(r.url()) && !["GET", "OPTIONS"].includes(r.method())) schreibt.push(`${r.method()} ${r.url()}`); });
  const wer = a.seite.locator(".adm-sr-wer");
  await wer.waitFor({ timeout: 6000 });
  const zeilen = () => wer.locator("tbody tr").evaluateAll((l) => l.map((r) => [...r.cells].map((c) => c.innerText.replace(/\s+/g, " ").trim()).join(" | ")));
  const zahlen = async () => (await wer.locator(".adm-aktiv-zahl strong").allInnerTexts()).join(",");
  const partien = () => wer.locator(".adm-sr-liste").last().locator("li").allInnerTexts();
  await a.foto("12-wer-spielt");
  const alle = await zeilen();
  const zeile = (n) => alle.find((z) => z.startsWith(n)) || "";
  pruefe(alle.length === 5 && await zahlen() === "3,5,2", `Fünf Leute, drei Partien, zwei ohne Ergebnis (${await zahlen()})`);
  const sieger = echt.liste.filter((x) => x.p === 1).map((x) => x.n);
  pruefe(["Vera", "Nils"].every((n) => zeile(n).startsWith(`${n} Tiefstapler 1 zuletzt heute `) && zeile(n).endsWith(` | 1 | ${sieger.includes(n) ? 1 : 0}`)), `Die echte Partie zählt für beide (${zeile("Vera")} / ${zeile("Nils")})`);
  pruefe(zeile("Mara") === "Mara Zwölferturm 2 · ohne Ergebnis 1 spielt gerade | 2 | 1" && zeile("Lena") === "Lena ohne Ergebnis 1 spielt gerade | 0 | 0", `Frühere und offene Partien auch (${zeile("Mara")} / ${zeile("Lena")})`);
  pruefe(!alle.some((z) => /PC \d/.test(z)), "Computer stehen nicht unter den Leuten");
  const l = await partien();
  pruefe(l.length === 6 && /läuft/.test(l.find((x) => /Mara · Lena/.test(x)) || "") && /allein gegen Computer/.test(l.find((x) => /Lena · PC 1/.test(x)) || "") && /nicht zu Ende/.test(l.find((x) => /Mara · Timo/.test(x)) || ""), "Laufend, abgebrochen und allein gespielt ist auseinandergehalten");
  pruefe(echt.liste.every((x) => l.some((t) => t.includes(`${x.p}. ${x.n} (${x.z})`))), "Rang und Punkte stimmen mit dem Tisch überein");
  pruefe(/Tisch 2 · Tiefstapler · läuft/.test(await wer.locator(".adm-sr-da").innerText()), "Gerade da: wer, und an welchem Tisch");

  await wer.getByRole("button", { name: "30 Tage" }).click();
  const monat = await zahlen();
  await wer.getByRole("button", { name: "Heute" }).click();
  pruefe(monat === "2,5,2" && await zahlen() === "1,4,0", `Der Zeitraum wirkt (${monat} / ${await zahlen()})`);
  await wer.getByRole("button", { name: "Alles" }).click();
  await wer.locator("select").selectOption({ label: "Jassrunde" });
  pruefe(await zahlen() === "2,3,2" && (await zeilen()).length === 3, `Nur eine Spielrunde (${await zahlen()})`);
  await wer.getByRole("button", { name: "Timo" }).click();
  pruefe((await partien()).length === 3 && /Partien von Timo/.test(await wer.innerText()), "Ein Tipp auf einen Namen zeigt nur dessen Partien");
  await a.foto("12-eine-person");
  await wer.locator("select").selectOption("");

  // Kommt etwas dazu, steht es da, ohne dass man neu lädt.
  await setze(`bereich/${ZWEI}/ergebnis/CCCCCCCCCC-1`, { raum: "CCCCCCCCCC", spiel: "tiefstapler", ms: Date.now(), liste: [{ k: k(3), n: "Lena", p: 1, z: 20 }, { k: k(1), n: "Mara", p: 2, z: 31 }] });
  pruefe(await bis(async () => await zahlen() === "4,5,2", { ms: 8000 }), "Eine neue Partie erscheint von selbst");
  await setze(`bereich/${ZWEI}/ergebnis/CCCCCCCCCC-1`, null);

  pruefe(!schreibt.length, `Nachschauen schreibt nichts (${schreibt.join(", ")})`);
  pruefe(await ganz() === vorher, "Die Datenbank ist danach dieselbe");
  pruefe(await bild() === bildVorher && !/Admin/.test(await bild()), "Auf dem Gerät der Leitung ändert sich nichts");
  pruefe((await verlauf(raum, 1)).length > 0, "Der Tisch ist noch da");
});

await H.schluss("Spielrunde");
