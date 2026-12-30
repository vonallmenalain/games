/*
 * Schwungtuch mit echten Fingern: vier Kinder an zwei Tablets, zwei Kinder und
 * zwei Robis an einem, und der Schluss in der Sternennacht.
 * ---------------------------------------------------------------------------
 * Aufruf:  node scripts/check-schwungtuch.mjs           (alles)
 *          TEIL=1 node scripts/check-schwungtuch.mjs    (nur ein Teil, 1–4)
 *   1  zwei Tablets: greifen, gleich folgen, loslassen, alle vier zugleich hoch
 *   2  zwei Tablets: eine ganze Etappe, vier Finger zugleich am Tuch
 *   3  ein Tablet: zwei Finger und zwei Robis
 *   4  Sternennacht bis unter das Zelt, dazu: wie lange ein Bild braucht
 */
import { mitEmulator, werkstatt, warte, bis } from "./vier-geraete.mjs";

mitEmulator(import.meta.url);
const TEIL = Number(process.env.TEIL || 0);
const H = await werkstatt();
const { pruefe } = H;
const alle = "3333333333";

// Wo der Griff bei dieser Höhe (0–100) liegt, und wie hoch das Tuch dort ist.
const griffe = (g) => g.seite.evaluate(() => { const t = window.LernappVier.test.tuch(); return { x: t.griff.map((e) => (e.x0 + e.x1) / 2), y0: t.griff.map((e) => e.y0), y1: t.griff.map((e) => e.y1), hoch: t.hoch, ecke: t.ecke }; });
const y = (o, e, s) => o.y0[e] + (o.y1[e] - o.y0[e]) * (s / 100);
const welt = async (g) => (await g.jetzt()).runde.w;

const laeuft = async (geraete, etappe) => { await H.indieRunde(geraete, etappe); return (await Promise.all(geraete.map((g) => g.jetzt()))).every((j) => j.phase === "runde" && j.runde?.laeuft); };
async function zuViert(spielTiere = [[0, 2], [4, 7]]) {
  const p = await H.paar("schwungtuch", { a: { sterne: alle }, b: { sterne: alle } });
  await Promise.all([H.plaetze(p.a, spielTiere[0]), H.plaetze(p.b, spielTiere[1])]);
  return p;
}
// Vier (oder zwei) Finger ziehen so, wie Robi es an ihrer Stelle täte.
async function spielen(geraete, { ms = 70000, fertig = (j) => Boolean(j.runde?.w?.ende) || j.phase !== "runde" } = {}) {
  const o = await Promise.all(geraete.map(griffe));
  for (const [i, g] of geraete.entries()) for (const e of [0, 1]) await g.ab(e + 1, o[i].x[e], y(o[i], e, 50));
  const ende = Date.now() + ms;
  let letzte = null;
  let runden = 0;
  while (Date.now() < ende) {
    const j = await geraete[0].jetzt();
    if (!j || fertig(j)) break;
    letzte = j.runde.w;
    await Promise.all(geraete.map(async (g, i) => {
      const s = await g.seite.evaluate((ecke) => {
        const { runde } = window.LernappVier.test.jetzt();
        window.__m ||= {};
        const dt = Math.min(0.15, (performance.now() - (window.__t || performance.now() - 60)) / 1000);
        window.__t = performance.now();
        return ecke.slice(0, 2).map((p) => window.LernappVierLogik.computer(runde.plan, runde.w, p, (window.__m[p] ||= {}), dt).s);
      }, o[i].ecke);
      await Promise.all([g.zieh(1, o[i].x[0], y(o[i], 0, s[0])), g.zieh(2, o[i].x[1], y(o[i], 1, s[1]))]);
    }));
    runden += 1;
    await warte(10);
  }
  await Promise.all(geraete.map(async (g) => { await g.auf(1); await g.auf(2); }));
  if (process.env.LAUT) console.log(`  die Finger zogen ${Math.round((runden * 1000) / (ms - Math.max(0, ende - Date.now())))}-mal in der Sekunde`);
  return letzte;
}

if (!TEIL || TEIL === 1) {
  const { a, b, zu } = await zuViert();
  pruefe(await laeuft([a, b], 0), "Etappe 1 läuft auf beiden Tablets");
  pruefe(await bis(() => b.seite.evaluate(() => window.LernappVier.test.tuch().bilder)), "Die Bilder sind da");
  const [oa, ob] = await Promise.all([griffe(a), griffe(b)]);
  pruefe(oa.y0[0] - oa.y1[0] > 150 && ob.y0[1] - ob.y1[1] > 150, "Die Bahn eines Griffs ist gross genug für kleine Hände");
  await warte(1500);
  pruefe((await welt(a)).h.every((h) => h < 0.2), "Hält niemand, hängen alle vier Ecken durch");

  // Jede Ecke gehört genau einem Kind.
  for (const [g, o, e, platz] of [[a, oa, 0, 0], [a, oa, 1, 1], [b, ob, 0, 2], [b, ob, 1, 3]]) {
    await g.ab(e + 1, o.x[e], y(o, e, 20));
    await g.zieh(e + 1, o.x[e], y(o, e, 92));
    await warte(330);
    const hier = (await griffe(g)).hoch[e];
    pruefe(hier > 0.7, `Platz ${platz}: Die eigene Ecke folgt dem Finger sofort (${hier.toFixed(2)})`);
    pruefe(await bis(async () => { const { h } = await welt(a); return h[platz] > 0.75 && h.every((x, i) => i === platz || x < 0.3); }, { ms: 2500 }), `Platz ${platz} hebt genau die Ecke ${platz}`);
    if (platz === 0) {
      pruefe(await bis(async () => (await griffe(b)).hoch[2] > 0.7, { ms: 2000 }), "Von drüben gesehen ist diese Ecke hinten rechts");
      await Promise.all([a.foto("tuch-1-ecke-a"), b.foto("tuch-1-ecke-b")]);
    }
    await g.auf(e + 1);
    pruefe(await bis(async () => (await welt(a)).h[platz] < 0.2, { ms: 4000 }), `Platz ${platz}: Loslassen, und die Ecke sinkt`);
  }

  // Alle vier zugleich: tief, dann hoch.
  const ziel = async (s) => { for (const [g, o] of [[a, oa], [b, ob]]) { await g.zieh(1, o.x[0], y(o, 0, s)); await g.zieh(2, o.x[1], y(o, 1, s)); } };
  for (const [g, o] of [[a, oa], [b, ob]]) { await g.ab(1, o.x[0], y(o, 0, 50)); await g.ab(2, o.x[1], y(o, 1, 50)); }
  pruefe(await bis(async () => (await welt(a)).h.every((h) => Math.abs(h - 0.5) < 0.08), { ms: 3000 }), "Vier Finger halten zugleich, auf beiden Tablets");
  await bis(async () => (await welt(a)).it.some((d) => d[6] < 0.05 && d[8] === 0), { ms: 8000 });
  await ziel(8);
  await bis(async () => (await welt(a)).h.every((h) => h < 0.3), { ms: 3000 });
  await ziel(98);
  let hoechst = 0;
  let woelbt = 0;
  for (let i = 0; i < 14; i += 1) { const w = await welt(b); hoechst = Math.max(hoechst, ...w.it.map((d) => d[6])); woelbt = Math.max(woelbt, w.bu); if (i === 5) await Promise.all([a.foto("tuch-1-schwung-a"), b.foto("tuch-1-schwung-b")]); await warte(60); }
  pruefe(woelbt > 0.12, `Das Tuch wölbt sich auch drüben (${woelbt.toFixed(2)})`);
  pruefe(hoechst > 1.5, `Und das Küken fliegt hoch (${hoechst.toFixed(1)})`);
  // Nur drei ziehen hoch: kein Schwung.
  await ziel(8);
  await bis(async () => { const w = await welt(a); return w.h.every((h) => h < 0.3) && w.bu < 0.05; }, { ms: 5000 });
  await warte(700);
  await a.zieh(1, oa.x[0], y(oa, 0, 98)); await a.zieh(2, oa.x[1], y(oa, 1, 98)); await b.zieh(1, ob.x[0], y(ob, 0, 98));
  let ohne = 0;
  for (let i = 0; i < 10; i += 1) { ohne = Math.max(ohne, (await welt(a)).bu); await warte(60); }
  pruefe(ohne < 0.1, "Ziehen nur drei, fliegt nichts");
  // Ein zweiter Finger in derselben Hälfte stört nicht, und der erste darf gehen.
  await a.ab(3, oa.x[0] + 60, y(oa, 0, 30));
  await a.auf(1);
  await warte(400);
  pruefe((await welt(a)).los[0] === 0, "Wechselt ein Kind den Finger, hält es weiter");
  await zu();
}

if (!TEIL || TEIL === 2) {
  const { a, b, zu } = await zuViert([[1, 3], [5, 6]]);
  await H.indieRunde([a, b], 0);
  const w = await spielen([a, b], { ms: 60000 });
  pruefe((w?.g || 0) >= 7, `Vier Finger bringen alle sieben Küken heim und werfen sie hoch (${w?.g}, ${Math.round((w?.t || 0) / 1000)} s)`);
  pruefe(await bis(async () => (await Promise.all([a, b].map((g) => g.phase()))).every((p) => p === "ergebnis"), { ms: 15000 }), "Beide Tablets zeigen das Ergebnis");
  await Promise.all([a.foto("tuch-2-ergebnis-a"), b.foto("tuch-2-ergebnis-b")]);
  await zu();
}

if (!TEIL || TEIL === 3) {
  const g = await H.allein("schwungtuch", { spiel: "schwungtuch", sterne: alle, viewport: { width: 1024, height: 768 } });
  await H.plaetze(g, [0, 4]);
  pruefe(await laeuft([g], 7), "Ein Tablet: Die Überraschung beginnt, zwei Robis halten hinten");
  const w = await spielen([g], { ms: 75000 });
  pruefe((w?.g || 0) >= 6, `Zwei Finger und zwei Robis schaffen es samt der Kuh (${w?.g})`);
  await g.foto("tuch-3-allein");
  await g.zu();
}

if (!TEIL || TEIL === 4) {
  const { a, b, zu } = await zuViert();
  await H.indieRunde([a, b], 9);
  // Wie lange braucht ein Bild? (Hier rechnet ein Server ohne Grafikkarte.)
  await a.seite.evaluate(() => { const roh = window.requestAnimationFrame.bind(window); window.__dauer = []; window.requestAnimationFrame = (f) => roh((t) => { const t0 = performance.now(); f(t); window.__dauer.push(performance.now() - t0); }); });
  await Promise.all([a, b].map((g) => g.automat()));
  pruefe(await bis(async () => (await welt(a))?.ph === 3, { ms: 60000 }), "Alle Lichter sind am Himmel");
  const dauer = await a.seite.evaluate(() => window.__dauer.sort((x, z) => x - z));
  const mitte = dauer[Math.floor(dauer.length / 2)];
  console.log(`  ein Bild: Mitte ${mitte?.toFixed(1)} ms, langsamstes Zwanzigstel ${dauer[Math.floor(dauer.length * 0.95)]?.toFixed(1)} ms (${dauer.length} Bilder)`);
  pruefe(mitte < 9, "Ein Bild rechnet sich schnell genug");
  pruefe(await bis(async () => (await Promise.all([a, b].map((g) => g.seite.evaluate(() => window.LernappVier.test.tuch().zelt)))).every(Boolean), { ms: 15000 }), "Alle ganz hoch – und beide Tablets sind unter dem Zelt");
  await warte(3600);
  await Promise.all([a.foto("tuch-4-zelt-a"), b.foto("tuch-4-zelt-b")]);
  pruefe(await bis(async () => (await Promise.all([a, b].map((g) => g.phase()))).every((p) => p === "ergebnis"), { ms: 15000 }), "Danach kommt das Ergebnis");
  await zu();
}

await H.schluss("Schwungtuch");
