/*
 * Einhornsalon mit echten Fingern: zwei Tablets, vier Hände zugleich.
 * ---------------------------------------------------------------------------
 *   1  Eine ganze Runde: Jede Hand schrubbt, kämmt, hämmert, schmückt an
 *      ihrer Station; was das Einhorn sich wünscht, liest sie von der
 *      Rufkarte des anderen Tablets.
 *   2  Die Gesten einzeln: falscher Wunsch, Nase zu, Hatschi und wischen;
 *      kein Platz bedient einen anderen.
 *   3  Verkehrte Welt, Robi hört auf die Rufkarte; das längste Einhorn und
 *      das Seil am Schluss.
 *   4  Die Ponybabys halten nicht still – die Finger treffen sie trotzdem.
 *
 * Aufruf:  node scripts/check-einhornsalon.mjs   (TEIL=1,2,3,4)
 * Umgebung: siehe vier-geraete.mjs.
 */
import { mitEmulator, werkstatt, bis, warte } from "./vier-geraete.mjs";

mitEmulator(import.meta.url);
const H = await werkstatt();
const { pruefe } = H;
const TEILE = (process.env.TEIL || "1,2,3,4").split(",");
const SPIEL = "einhornsalon";
const FERTIG = 9;
const ALLE = { sterne: "3333333333" };

const lage = (g, p) => g.seite.evaluate((q) => window.LernappVier.test.salon?.(q) || null, p);
const welt = async (g) => (await g.jetzt())?.runde?.w;

// Ein Finger reibt über diese Punkte, an jedem ein paarmal hin und her. Ohne
// festen Takt: Der Browser fasst Bewegungen je Bild zusammen.
async function reibe(g, id, orte, { mal = 6, weit = 38 } = {}) {
  if (!orte.length) return;
  await g.ab(id, ...orte[0]);
  for (const [x, y] of orte) for (let i = 0; i < mal; i += 1) { await g.zieh(id, x + Math.sin(i * 2.3) * weit, y + Math.cos(i * 1.7) * 6); await warte(18); }
  await g.auf(id);
}
async function trage(g, id, [x, y], [zx, zy]) {
  await g.ab(id, x, y);
  await warte(60);
  for (let i = 1; i <= 6; i += 1) { await g.zieh(id, x + ((zx - x) * i) / 6, y + ((zy - y) * i) / 6); await warte(20); }
  await warte(60);
  await g.auf(id);
}
// Eine Hand an Platz p von Tablet g; hinueber ist das Tablet gegenüber.
async function hand(g, p, hinueber, weiter) {
  const id = 1 + p;
  while (weiter()) {
    const o = await lage(g, p);
    if (!o || o.ph !== 0 || o.o > 0) { await warte(120); continue; }
    if (o.k) { await reibe(g, id, o.spritzer.filter((_, i) => o.k[i] > 0), { mal: 4, weit: 46 }); continue; }
    if (o.s === FERTIG) { await reibe(g, id, [o.polier], { mal: 4 }); await warte(380); continue; }
    if (o.wahl) {
      // Der Wunsch steht nur auf der Karte gegenüber.
      const d = await lage(hinueber, (p + 2) % 4);
      if (!d?.wunsch || d.r !== o.r) { await warte(120); continue; }
      const teile = d.wunsch.teile;
      if (o.job === 3) { const [ort, ding] = teile.find(([x]) => !o.e.includes(x)) || teile[0]; await trage(g, id, o.feld[ding], o.schmuck[ort]); await warte(350); continue; }
      const teil = o.job === 1 ? Math.max(0, teile.findIndex((_, i) => o.z.slice(i * 3, i * 3 + 3).some((x) => x > 0))) : 0;
      if (o.g !== teile[teil]) { await g.tipp(...o.feld[teile[teil]], id); await warte(o.job === 0 ? 450 : 250); continue; }
      await reibe(g, id, o.zellen.filter((_, i) => o.z[i] > 0 && (o.job !== 1 || Math.floor(i / 3) === teil)));
      continue;
    }
    if (o.job === 2 && o.s === 1) {
      const i = o.z.findIndex((x) => x > 0);
      if (i >= 0 && await bis(async () => { const t = (await lage(g, p))?.takt; return t > 0.68 && t < 0.86; }, { ms: 2500, schritt: 15 })) await g.tipp(...o.zellen[i], id);
      await warte(200);
      continue;
    }
    await reibe(g, id, o.zellen.filter((_, i) => o.z[i] > 0));
  }
}
const vierHaende = (a, b, weiter) => Promise.all([hand(a, 0, b, weiter), hand(a, 1, b, weiter), hand(b, 2, a, weiter), hand(b, 3, a, weiter)]);

// --- 1. Eine ganze Runde -----------------------------------------------------------
if (TEILE.includes("1")) {
  const p = await H.paar(SPIEL);
  const { a, b } = p;
  await H.plaetze(a, [0, 2]);
  await H.plaetze(b, [4, 7]);
  await H.indieRunde([a, b], 0);
  let laeuft = true;
  let gemeinsam = 0;
  const schau = (async () => { while (laeuft) { const n = await Promise.all([a, b].map((g) => g.seite.evaluate(() => window.LernappVier.test.jetzt()?.runde?.w.st.filter((s) => s.s === 9).length ?? 0))); gemeinsam = Math.max(gemeinsam, ...n); await warte(400); } })();
  const haende = vierHaende(a, b, () => laeuft);
  await warte(4000);
  await Promise.all([a.foto("salon-1-a"), b.foto("salon-1-b")]);
  const parade = await bis(async () => (await welt(a))?.ph === 3, { ms: 75000 });
  const w = await welt(a);
  laeuft = false;
  await Promise.all([haende, schau]);
  pruefe(parade, "Vier Hände schaffen Etappe 1 bis zur Parade");
  pruefe(w.fe === 8 && w.k > 0, `Alle acht Arbeiten sind fertig, bevor die Kerze unten ist (${w.fe}, noch ${Math.round(w.k)} s)`);
  pruefe(w.he >= 7, `Die Wünsche von der Karte gegenüber stimmen (${w.he.toFixed(1)} von 8)`);
  await warte(3000);
  const [ja, jb] = [await welt(a), await welt(b)];
  pruefe(JSON.stringify(ja.ti) === JSON.stringify(jb.ti), "In der Parade sehen die Einhörner auf beiden Tablets gleich aus");
  await a.tipp(500, 300);
  await Promise.all([a.foto("salon-1-parade-a"), b.foto("salon-1-parade-b")]);
  pruefe(await bis(async () => (await b.phase()) === "ergebnis", { ms: 15000 }), "Danach steht das Ergebnis da");
  const e = (await a.jetzt()).lage.ergebnis;
  pruefe(e?.sterne >= 2, `Die Runde gibt mindestens zwei Sterne (${e?.sterne})`);
  await p.zu();
}

// --- 2. Die Gesten einzeln -----------------------------------------------------------------
if (TEILE.includes("2")) {
  const p = await H.paar(SPIEL, { a: ALLE, b: ALLE });
  const { a, b } = p;
  await H.plaetze(a, [1, 3]);
  await H.plaetze(b, [5, 6]);
  await H.indieRunde([a, b], 2);
  const nur = async (g, q, tun, was) => {
    const vor = await welt(a);
    await tun(await lage(g, q));
    await warte(500);
    const nach = await welt(a);
    const fremd = [0, 1, 2, 3].filter((x) => x !== q && JSON.stringify(vor.st[x].z) + vor.st[x].s + vor.st[x].g !== JSON.stringify(nach.st[x].z) + nach.st[x].s + nach.st[x].g);
    pruefe(JSON.stringify(vor.st[q].z) !== JSON.stringify(nach.st[q].z) || vor.st[q].s !== nach.st[q].s, `${was} wirkt`);
    pruefe(!fremd.length, `… und nur an der eigenen Station (${fremd.join(", ") || "sonst nichts verändert"})`);
  };
  await nur(a, 0, (o) => reibe(a, 1, o.zellen.slice(0, 3)), "Schrubben (Platz 1)");
  await nur(a, 1, (o) => reibe(a, 2, o.zellen.slice(0, 3)), "Kämmen (Platz 2)");
  await nur(b, 2, (o) => reibe(b, 3, o.zellen), "Steine auskratzen (Platz 3)");
  await nur(b, 3, (o) => reibe(b, 4, o.zellen), "Das Horn putzen (Platz 4)");
  // Von der eigenen Hälfte in die andere gezogen: Dort bleibt alles, wie es ist.
  const fremd = await lage(a, 1);
  const vorher = JSON.stringify((await welt(a)).st[1].z);
  const drueben = await lage(a, 0);
  await a.ab(1, ...drueben.zellen[0]);
  for (let i = 0; i < 8; i += 1) { await a.zieh(1, fremd.zellen[4][0] + Math.sin(i * 2.3) * 30, fremd.zellen[4][1]); await warte(20); }
  await a.auf(1);
  await warte(300);
  pruefe(JSON.stringify((await welt(a)).st[1].z) === vorher, "Ein Finger von nebenan bedient die andere Station nicht");
  // Fertig schrubben, dann das falsche Shampoo.
  await bis(async () => { const o = await lage(a, 0); if (o.k) { await reibe(a, 1, o.spritzer.filter((_, i) => o.k[i] > 0), { mal: 4, weit: 46 }); return false; } if (o.s === 1) return true; await reibe(a, 1, o.zellen.filter((_, i) => o.z[i] > 0)); return false; }, { ms: 20000 });
  let o = await lage(a, 0);
  pruefe(o.s === 1 && o.wahl, "Alles geschrubbt: Jetzt braucht es das Shampoo");
  const karte = await lage(b, 2);
  pruefe(karte.fuer === 0 && karte.wunsch.job === 0, "Der Wunsch steht am anderen Tablet auf der Karte gegenüber");
  const falsch = Object.keys(o.feld).map(Number).find((c) => c !== karte.wunsch.teile[0]);
  await a.tipp(...o.feld[falsch], 1);
  pruefe(await bis(async () => { const st = (await welt(a)).st[0]; return st.x === 1 && st.s === 1; }, { ms: 3000 }), "Das falsche Shampoo: Das Einhorn schüttelt sich, und es geht noch einmal");
  await a.foto("salon-2-falsch");
  await bis(async () => (await lage(a, 0)).o <= 0);
  o = await lage(a, 0);
  await a.tipp(...o.feld[karte.wunsch.teile[0]], 1);
  pruefe(await bis(async () => (await welt(a)).st[0].s === 2, { ms: 3000 }), "Das richtige Shampoo: Es schäumt in der Wunschfarbe");
  // Schnupfen: Platz 1 oder 3 kitzelt es; der Ruf steht nur gegenüber.
  const kitzelt = await bis(async () => { const w = await welt(a); const q = w.st.findIndex((s) => s.n > 2); return q >= 0 ? { q } : false; }, { ms: 14000, schritt: 60 });
  if (pruefe(kitzelt, "Ein Einhorn muss gleich niesen")) {
    const q = kitzelt.q;
    const g = q < 2 ? a : b;
    const d = q < 2 ? b : a;
    pruefe(await bis(async () => (await lage(d, (q + 2) % 4)).nasenruf, { ms: 1000, schritt: 40 }), "Die Feder sieht man am anderen Tablet");
    const bild = d.foto("salon-2-nase");
    const n = (await lage(g, q)).nase;
    await g.ab(7, ...n);
    const gut = await bis(async () => { const st = (await welt(a)).st[q]; return st.n <= 0 && !st.k; }, { ms: 2000, schritt: 60 });
    await g.auf(7);
    await bild;
    pruefe(gut, "Finger auf die Nase: kein Hatschi");
  }
  // Und wenn niemand drückt?
  const nass = await bis(async () => { const w = await welt(a); const q = w.st.findIndex((s) => s.k); return q >= 0 ? { q } : false; }, { ms: 26000, schritt: 100 });
  if (pruefe(nass, "Drückt niemand, spritzt der Schaum auf die Scheibe")) {
    const g = nass.q < 2 ? a : b;
    await warte(400);
    await g.foto("salon-2-hatschi");
    await reibe(g, 5, (await lage(g, nass.q)).spritzer, { mal: 8, weit: 50 });
    pruefe(await bis(async () => !(await welt(a)).st[nass.q].k, { ms: 3000 }), "Und lässt sich mit dem Finger wegwischen");
  }
  await p.zu();
}

// --- 3. Verkehrte Welt, Robi, Seil --------------------------------------------------------------
if (TEILE.includes("3")) {
  const verkehrt = async () => {
    const g = await H.allein(SPIEL, ALLE);
    await H.plaetze(g, [3, 5]);
    await H.indieRunde([g], 7);
    await bis(async () => { const o = await lage(g, 0); if (o.s === 1) return true; await reibe(g, 1, o.zellen.filter((_, i) => o.z[i] > 0)); return false; }, { ms: 20000 });
    const [eins, zwei] = [await lage(g, 0), await lage(g, 1)];
    pruefe(eins.feldFuer === 1 && zwei.feldFuer === 0 && zwei.feld[(await g.jetzt()).runde.plan.wuensche[0][0].teile[0]], "Verkehrte Welt: Das Shampoo steht bei der Nachbarin");
    const soll = (await g.jetzt()).runde.plan.wuensche[0][0].teile[0];
    await g.tipp(...zwei.feld[soll], 2);
    pruefe(await bis(async () => (await welt(g)).st[0].s === 2, { ms: 3000 }), "… und sie reicht es hinüber");
    // Drüben arbeitet Robi: Ein Tipp auf die Rufkarte sagt ihm den Wunsch.
    pruefe(!(await welt(g)).st[2].w, "Robi weiss seinen Wunsch noch nicht");
    await g.tipp(...(await lage(g, 0)).karte, 1);
    pruefe(await bis(async () => (await welt(g)).st[2].w === 1, { ms: 2000 }), "Ein Tipp auf die Rufkarte ruft ihn hinüber");
    await g.foto("salon-3-allein");
    await g.zu();
  };
  const seil = async () => {
    const p = await H.paar(SPIEL, { a: ALLE, b: ALLE });
    const gs = [p.a, p.b];
    await H.plaetze(p.a, [0, 1]);
    await H.plaetze(p.b, [2, 3]);
    await H.indieRunde(gs, 9);
    let laeuft = true;
    const haende = vierHaende(p.a, p.b, () => laeuft);
    const gewendet = await bis(async () => (await welt(p.a))?.r === 1, { ms: 40000 });
    pruefe(gewendet, "Das längste Einhorn: Vier Hände an einem Tier, dann dreht es sich um");
    await bis(async () => (await welt(p.a))?.u > 3, { ms: 5000 });
    await Promise.all([p.a.foto("salon-3-lang-a"), p.b.foto("salon-3-lang-b")]);
    pruefe(await bis(async () => (await welt(p.a))?.ph === 4, { ms: 45000, schritt: 40 }), "Auch andersherum fertig: Das Seil kommt herunter");
    laeuft = false;
    await haende;
    const halte = [[p.a, 1, 300], [p.a, 2, 880], [p.b, 3, 300]];
    await Promise.all(halte.map(([g, id, x]) => g.ab(id, x, 500)));
    await warte(1500);
    const drei = (await welt(p.a)).zg;
    pruefe((await welt(p.a)).ph === 4 && drei < 0.75, `Drei am Seil genügen nicht (${drei.toFixed(2)})`);
    await Promise.all([p.a.foto("salon-3-seil-a"), p.b.foto("salon-3-seil-b")]);
    await p.b.ab(4, 880, 500);
    pruefe(await bis(async () => (await welt(p.a)).ph === 3, { ms: 9000 }), "Alle vier zusammen: Die Krone sitzt, die Parade beginnt");
    await p.zu();
  };
  await Promise.all([verkehrt(), seil()]);
}

// --- 4. Ponybabys, hochkant --------------------------------------------------------
if (TEILE.includes("4")) {
  const hoch = { ...ALLE, viewport: { width: 820, height: 1180 } };
  const p = await H.paar(SPIEL, { a: hoch, b: hoch });
  await H.plaetze(p.a, [0, 1]);
  await H.plaetze(p.b, [2, 3]);
  await H.indieRunde([p.a, p.b], 4);
  let laeuft = true;
  const haende = vierHaende(p.a, p.b, () => laeuft);
  await warte(5000);
  await Promise.all([p.a.foto("salon-4-a"), p.b.foto("salon-4-b")]);
  pruefe(await bis(async () => (await welt(p.a))?.r === 1, { ms: 45000 }), "Vier hüpfende Ponybabys werden fertig und traben weiter");
  laeuft = false;
  await haende;
  const w = await welt(p.b);
  pruefe(w.ti.filter((t) => t.f >= 0 && !t.o[0]).length >= 1 && w.he >= 3, `Gewaschen, gekämmt, beschlagen und geschmückt nach Wunsch (${w.he.toFixed(1)} von 4)`);
  await p.zu();
}
await H.schluss("Einhornsalon");
