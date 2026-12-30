/*
 * Die Spiele zu viert auf zwei Tablets – mit echten Fingern im Browser.
 * ---------------------------------------------------------------------------
 * Für jedes Spiel mit vier: true (scripts/seiten-bauen.mjs, ZWEI) der ganze
 * Rahmen aus vier.js: Code, Plätze, Karte, Bereit, Runde, Ergebnis,
 * Platztausch, Neuladen auf beiden Seiten, das andere Tablet fehlt, ein
 * einziges Tablet, kleine und hohe Bildschirme. Die Kinder spielt dabei der
 * Automat (derselbe Robi, aber jedes Tablet nur seine zwei Plätze und nur
 * über die Leitung) – was ein Spiel an Fingern braucht, prüft sein eigenes
 * Skript (check-<seite>.mjs).
 *
 * Aufruf:  node scripts/check-vier.mjs [vierhufe …]   (npm run pruefen:vier)
 * Umgebung: siehe vier-geraete.mjs. TEIL=1,2 nur diese Teile.
 */
import { ZWEI } from "./seiten-bauen.mjs";
import { mitEmulator, werkstatt, bis, warte } from "./vier-geraete.mjs";

mitEmulator(import.meta.url);
const H = await werkstatt();
const { pruefe } = H;
const GEWAEHLT = process.argv.slice(2);
const SEITEN = ZWEI.filter((z) => z.vier && (!GEWAEHLT.length || GEWAEHLT.includes(z.seite))).map((z) => z.seite);
const TEILE = (process.env.TEIL || "1,2,3,4").split(",");
const phasen = (gs, p, ms = 15000) => bis(async () => (await Promise.all(gs.map((g) => g.phase()))).every((x) => x === p), { ms });
const sterneVon = (g, id) => g.seite.evaluate((k) => JSON.parse(localStorage.getItem(k) || "\"\""), `vier.${id}.sterne`);

// Liegt ein Knopf ausserhalb, unter einem anderen, oder ist er winzig?
const knoepfeGut = (g) => g.seite.evaluate(() => {
  const schlecht = [];
  const b = window.innerWidth;
  const h = window.innerHeight;
  const alle = [...document.querySelectorAll(".v4-tafel button, .v4-frage button, .v4-oben button, .vr-kopf button, .vr-kopf a")].filter((k) => k.getClientRects().length && getComputedStyle(k).visibility !== "hidden");
  for (const k of alle) {
    const r = k.getBoundingClientRect();
    const name = `${k.className} «${(k.getAttribute("aria-label") || k.textContent || "").trim().slice(0, 20)}»`;
    if (r.left < -1 || r.top < -1 || r.right > b + 1 || r.bottom > h + 1) { schlecht.push(`${name} ragt hinaus`); continue; }
    if (Math.min(r.width, r.height) < 38) schlecht.push(`${name} ist nur ${Math.round(r.width)} × ${Math.round(r.height)}`);
    const o = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!k.disabled && !(o && (k.contains(o) || o.contains(k)))) schlecht.push(`${name} liegt unter ${o?.className?.baseVal ?? o?.className}`);
  }
  if (document.documentElement.scrollWidth > b + 1) schlecht.push("Die Seite ist breiter als der Bildschirm");
  return schlecht;
});

for (const id of SEITEN) {
  // --- 1. Zwei Tablets, vier Kinder, zwei Etappen, Platztausch ---------------------
  if (TEILE.includes("1")) {
    const p = await H.paar(id);
    const { a, b } = p;
    const beide = [a, b];
    await a.foto(`${id}-1-platz-leer`);
    await H.plaetze(a, [0, 2]);
    await H.plaetze(b, [4, 7]);
    pruefe(await phasen(beide, "karte"), `${id}: Vier Kinder sitzen, beide Tablets zeigen die Karte`);
    await warte(300);
    await a.foto(`${id}-2-karte`);
    // Eine Etappe, die noch zu ist, geht nicht auf.
    await a.druck('.v4-ort[data-etappe="1"]');
    await warte(300);
    pruefe((await a.phase()) === "karte", `${id}: Etappe 2 ist am Anfang noch zu`);
    await b.druck('.v4-ort[data-etappe="0"]');
    pruefe(await phasen(beide, "bereit"), `${id}: Ein Tipp am zweiten Tablet öffnet Etappe 1 auf beiden`);
    await warte(500);
    await a.foto(`${id}-3-bereit`);
    await a.druck(".v4-hand:not(.ist-an)");
    await a.druck(".v4-hand:not(.ist-an)");
    await b.druck(".v4-hand:not(.ist-an)");
    await warte(400);
    pruefe((await a.phase()) === "bereit", `${id}: Mit drei von vier geht es noch nicht los`);
    await b.druck(".v4-hand:not(.ist-an)");
    pruefe(await phasen(beide, "runde"), `${id}: Alle vier sind bereit – die Runde beginnt`);
    pruefe(await bis(async () => (await Promise.all(beide.map((g) => g.jetzt()))).every((j) => j.runde?.laeuft), { ms: 9000 }), `${id}: Nach dem Zählen läuft sie auf beiden`);
    await Promise.all(beide.map((g) => g.automat()));
    await warte(3500);
    const [ja, jb] = await Promise.all(beide.map((g) => g.jetzt()));
    pruefe(jb.runde.gast && !ja.runde.gast, `${id}: Tablet a rechnet, Tablet b zeigt`);
    pruefe(Math.abs((ja.runde.w.t || 0) - (jb.runde.w.t || 0)) < 1200, `${id}: Beide zeigen denselben Augenblick (${Math.round(ja.runde.w.t)} und ${Math.round(jb.runde.w.t)} ms)`);
    await Promise.all([a.foto(`${id}-4-runde-a`), b.foto(`${id}-4-runde-b`)]);
    // Neuladen mitten in der Runde, zuerst b, dann a.
    await b.seite.reload();
    await b.seite.locator(".v4").waitFor();
    await b.automat();
    pruefe(await bis(async () => { const j = await b.jetzt(); return j.phase === "ergebnis" || (j.runde?.laeuft && j.runde.w.t > 500); }, { ms: 12000 }), `${id}: Tablet b lädt neu und ist wieder in der Runde`);
    const vorher = await a.jetzt();
    await a.seite.reload();
    await a.seite.locator(".v4").waitFor();
    await a.automat();
    pruefe(await bis(async () => { const j = await a.jetzt(); return j.phase === "ergebnis" || (j.runde?.laeuft && j.runde.w.t > (vorher.runde?.w.t || 0) - 2500); }, { ms: 12000 }), `${id}: Tablet a lädt neu, und die Welt geht dort weiter, wo sie war`);
    pruefe(await phasen(beide, "ergebnis", 200000), `${id}: Die Runde geht zu Ende – auf beiden Tablets`);
    await warte(1500);
    await a.foto(`${id}-5-ergebnis`);
    const e = (await a.jetzt()).lage;
    pruefe(e.ergebnis?.sterne >= 1, `${id}: Vier gute Spielerinnen schaffen Etappe 1 (${e.ergebnis?.sterne} Sterne)`);
    pruefe(String(await sterneVon(a, id))[0] === String(e.sterne[0]) && String(await sterneVon(b, id))[0] === String(e.sterne[0]), `${id}: Die Sterne sind auf beiden Tablets gemerkt`);
    // Weiter: zweite Etappe, danach tauschen zwei die Plätze.
    await warte(400);
    await b.druck(".v4-weiter");
    pruefe(await H.bereit(beide), `${id}: «Weiter» führt in Etappe 2`);
    const vorTausch = (await a.jetzt()).lage.sitz.join("");
    await Promise.all(beide.map((g) => g.automat()));
    pruefe(await phasen(beide, "ergebnis", 240000), `${id}: Auch Etappe 2 geht zu Ende`);
    await warte(1700);
    await a.druck(".v4-weiter");
    await phasen(beide, "bereit");
    const nach = (await b.jetzt()).lage;
    pruefe(nach.getauscht && nach.sitz.join("") !== vorTausch, `${id}: Nach zwei Runden ist Platztausch (${vorTausch} → ${nach.sitz.join("")})`);
    await warte(500);
    await b.foto(`${id}-6-tausch`);
    // Pause, weiter, und zurück zur Karte.
    pruefe(await H.bereit(beide), `${id}: Nach dem Tausch geht es weiter`);
    await b.seite.evaluate(() => document.querySelector(".vr-kopf-links > *").click());
    pruefe(await bis(() => b.seite.locator(".v4-frage:not([hidden]) .v4-weiter").count()), `${id}: Der Pfeil zurück macht zuerst Pause`);
    await warte(700);
    const t1 = (await a.jetzt()).runde?.w.t;
    await warte(700);
    const t2 = (await a.jetzt()).runde?.w.t;
    pruefe(Math.abs(t2 - t1) < 120, `${id}: In der Pause steht die Welt still, auf beiden (${Math.round(t2 - t1)} ms)`);
    await b.druck(".v4-frage .v4-weiter");
    pruefe(await bis(async () => (await a.jetzt()).runde?.w.t > t2 + 300, { ms: 6000 }), `${id}: Und nach «Weiter» läuft sie wieder`);
    // Das andere Tablet verschwindet mitten in der Runde.
    await b.kontext.setOffline(true);
    await b.zu();
    pruefe(await bis(() => a.seite.locator(".v4-oben:not([hidden]) .v4-klein").count(), { ms: 12000 }), `${id}: Fehlt das andere Tablet, steht es da`);
    await warte(500);
    pruefe((await knoepfeGut(a)).length === 0, `${id}: … und verdeckt keinen Knopf (${(await knoepfeGut(a)).join("; ")})`);
    await a.foto(`${id}-7-fehlt`);
    await a.druck(".v4-oben .v4-klein");
    pruefe(await bis(async () => { const j = await a.jetzt(); return j?.lage.allein && j.phase === "platz"; }), `${id}: «Allein weiter» führt an ein Tablet mit Robi`);
    await a.druck(".v4-platz .v4-los");
    pruefe(await phasen([a], "karte"), `${id}: Die Tiere sitzen schon, ein Tipp genügt`);
    pruefe((await a.jetzt()).lage.sterne[0] === e.sterne[0], `${id}: Die Sterne sind noch da`);
    await a.zu();
  }
  // --- 2. Zu dritt und ein Tablet -----------------------------------------------------
  if (TEILE.includes("2")) {
    const g = await H.allein(id);
    await H.plaetze(g, [3, 5]);
    await H.indieRunde([g], 0);
    pruefe((await g.phase()) === "runde", `${id}: An einem Tablet geht es mit zwei Robis los`);
    await g.automat();
    pruefe(await phasen([g], "ergebnis", 200000) && (await g.jetzt()).lage.ergebnis.sterne >= 1, `${id}: … und Etappe 1 gelingt`);
    await g.zu();
    const p = await H.paar(id);
    await H.plaetze(p.a, [1, null]);
    await H.plaetze(p.b, [1 + 5, 0]);
    pruefe(await phasen([p.a, p.b], "karte"), `${id}: Zu dritt: Der leere Platz gehört Robi`);
    await H.indieRunde([p.a, p.b], 0);
    pruefe((await p.b.phase()) === "runde", `${id}: Zu dritt beginnt die Runde`);
    // b schläft ein (Tablet zu): Die Welt wartet, und weiter geht es von selbst.
    await p.zu();
  }
  // --- 3. Alle Bildschirme ---------------------------------------------------------------
  if (TEILE.includes("3")) {
    for (const [wie, viewport] of [["iPad hoch", { width: 820, height: 1180 }], ["iPad klein hoch", { width: 768, height: 1024 }], ["iPad quer", { width: 1024, height: 768 }], ["Tablet quer", { width: 1280, height: 800 }], ["iPad gross", { width: 1366, height: 1024 }], ["Handy quer", { width: 844, height: 390 }], ["Handy hoch", { width: 390, height: 844 }], ["Handy klein", { width: 375, height: 667 }]]) {
      const g = await H.allein(id, { viewport });
      const kurz = `${id}-${viewport.width}x${viewport.height}`;
      const gut = async (wo) => { const s = await knoepfeGut(g); pruefe(s.length === 0, `${id}: ${wie}, ${wo}: ${s.join("; ") || "alle Knöpfe frei"}`); };
      await gut("Plätze leer");
      await H.plaetze(g, [6, 1]).catch((f) => pruefe(false, `${id}: ${wie}: ${f.message}`));
      await phasen([g], "karte");
      // Gleich nach dem Wechsel gilt ein Tipp noch nicht (vier.js, sperre).
      await warte(400);
      await g.foto(`${kurz}-karte`);
      await gut("Karte");
      await g.druck('.v4-ort[data-etappe="0"]').catch((f) => pruefe(false, f.message));
      await phasen([g], "bereit");
      await warte(500);
      await g.foto(`${kurz}-bereit`);
      await gut("Bereit");
      pruefe(await H.bereit([g]), `${id}: ${wie}: Die Runde beginnt`);
      await g.automat();
      await warte(2600);
      await g.foto(`${kurz}-runde`);
      const j = await g.jetzt();
      pruefe(!j.runde || !j.runde.fehler, `${id}: ${wie}: Die Runde läuft ohne Fehler`);
      await g.zu();
    }
  }
  // --- 4. Die Kachel und das Turnier --------------------------------------------------------
  if (TEILE.includes("4")) {
    const g = await H.geraet("Startseite", {});
    await g.kontext.addInitScript((s) => { window.__zweiSpieler = [s]; }, id);
    await g.seite.goto(`${H.BASIS}/index.html`);
    pruefe(await bis(() => g.seite.locator(`.zw-kachel-${id}`).count()), `${id}: Die Kachel steht auf der Startseite, wenn der Admin sie anhakt`);
    await g.seite.goto(`${H.BASIS}/${id}`);
    await g.seite.locator(".vr-eroeffnen").waitFor();
    await g.foto(`${id}-0-menue`);
    // Im Turnier: die Karte unter dem Reiter, der auch «viert» sagt, und wer
    // wartet, steht oben.
    await g.seite.goto(`${H.BASIS}/turnier?t=${H.TURNIER_ID}`);
    const reiter = g.seite.locator('.tn-bereich-knopf[data-reiter="zwei"]');
    pruefe(await bis(async () => (await reiter.locator(".tn-bereich-text").textContent()) === "Zu zweit & viert"), `${id}: Im Turnier heisst der Reiter «Zu zweit & viert»`);
    await reiter.click();
    const karte = g.seite.locator(`.tn-zwei-karten .zw-kachel-${id}`);
    pruefe(await bis(async () => (await karte.count()) && /turnier=/.test(await karte.getAttribute("href"))), `${id}: Die Karte steht im Turnier und behält es in der Adresse`);
    await karte.scrollIntoViewIfNeeded();
    await warte(600);
    await g.foto(`${id}-0-turnier`);
    const h = await H.geraet("Tablet Zwei", {});
    await h.seite.goto(`${H.BASIS}/${id}?turnier=${H.TURNIER_ID}`);
    await h.seite.locator(".vr-eroeffnen").click();
    const ruf = g.seite.locator(`.tn-vr-ruf[data-zwei="${id}"]`);
    pruefe(await bis(() => ruf.count(), { ms: 25000 }), `${id}: Wer im Turnier wartet, steht auf der Turnierseite`);
    await ruf.click();
    pruefe(await bis(async () => (await h.phase()) === "platz" && (await g.phase()) === "platz"), `${id}: Ein Tipp darauf verbindet die zwei Tablets`);
    await h.zu();
    await g.zu();
  }
}
await H.schluss(`Zu viert (${SEITEN.join(", ")})`);
