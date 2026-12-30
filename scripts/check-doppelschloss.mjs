/*
 * Schloss mit zwei Stockwerken – Beweis und echte Finger.
 * ---------------------------------------------------------------------------
 *  TEIL 1  Ohne Browser: Der Löser geht durch alle Stände jedes Saals. Es gibt
 *          keine Sackgasse, jeder Kristall bleibt erreichbar, um jedes
 *          Pupskissen führt ein Weg herum; und nach zwanzig Sekunden Unsinn
 *          schaffen es vier Robis trotzdem noch.
 *  TEIL 2  Zwei Tablets, vier Finger zugleich: Jeder zieht nur sein Tier,
 *          Tore halten, niemand bedient das andere Stockwerk, und eine ganze
 *          Runde nur mit Fingern gelingt.
 *  TEIL 3  Kurbeln im Kreis, Neuladen mitten drin, der Lichtfleck.
 *  TEIL 4  Fotos vom Anfang jeder Etappe (BILDER=…, HOCH=1, ETAPPEN=1,2).
 *  TEIL 5  Jede Etappe im Zeitraffer bis zum Schatz, ohne Fehler auf der Seite
 *          (Automat auf beiden Tablets, ETAPPEN=1,2).
 *
 * Aufruf: node scripts/check-doppelschloss.mjs   (Umgebung: vier-geraete.mjs;
 *         TEIL=1,2 nur diese Teile)
 */
import { logikLaden } from "./vier-stimme.mjs";
import { mitEmulator, werkstatt, bis, warte } from "./vier-geraete.mjs";

const TEILE = (process.env.TEIL || "1,2,3").split(",");
const { K, L } = logikLaden("doppelschloss");
let schlecht = 0;
const beweise = (gut, was) => { if (!gut) { schlecht += 1; console.log(`✗ ${was}`); } else if (process.env.LAUT) console.log(`✓ ${was}`); };

if (TEILE.includes("1") && !process.env.FIREBASE_DATABASE_EMULATOR_HOST) {
  const leute = [0, 1, 2, 3].map((i) => ({ art: "robi", tier: i, farbe: i, stufe: i % 2 }));
  L.etappen.forEach((e, i) => {
    e.saele.forEach((_, j) => {
      const S = L.loeser(i, j);
      const k = S.k;
      S.erkunde(S.start());
      const start = S.schluessel(S.start());
      const ohne = (m) => [...S.alle.keys()].filter((q) => !m.has(q)).length;
      const ziel = S.abstand("ziel");
      beweise(ziel.has(start) && !ohne(ziel), `${e.name}, Saal ${j + 1}: Aus jedem der ${S.alle.size} Stände geht es zum Ziel (${ohne(ziel)} Sackgassen)`);
      const raeume = new Set(k.kristalle.map((q) => `r${q.s}.${k.region[q.s][q.y * L.BR + q.x]}`));
      beweise([...raeume].every((r) => !ohne(S.abstand(r))), `${e.name}, Saal ${j + 1}: Jeder Kristall bleibt erreichbar`);
      for (const s of [0, 1]) {
        const zu = new Set(k.fallen.filter((f) => f.s === s).map((f) => f.y * L.BR + f.x));
        if (!zu.size) continue;
        const rein = (n) => !k.wand[s][n] && !zu.has(n);
        const da = new Set(k.start.slice(s * 2, s * 2 + 2).map(([x, y]) => y * L.BR + x));
        const reihe = [...da];
        while (reihe.length) { const c = reihe.pop(); for (const d of [1, -1, L.BR, -L.BR]) if (rein(c + d) && !da.has(c + d)) { da.add(c + d); reihe.push(c + d); } }
        let fehlt = 0;
        for (let n = 0; n < L.BR * L.HO; n += 1) if (rein(n) && !da.has(n)) fehlt += 1;
        beweise(!fehlt, `${e.name}, Saal ${j + 1}, Stock ${s}: Kein Feld ist nur über ein Pupskissen zu erreichen`);
      }
    });
    // Erst Unsinn, dann Vernunft: Ist es dann noch zu schaffen?
    const p = L.plan({ etappe: i, saat: 40 + i, leute });
    const w = L.neu(p);
    w.t = 0;
    const r = K.zufall(900 + i);
    const ein = [null, null, null, null];
    const ziele = [null, null, null, null];
    const merk = [{}, {}, {}, {}];
    let t = 0;
    for (; t < 260 && !w.ende; t += 1 / 30) {
      for (let q = 0; q < 4; q += 1) {
        if (t < 20) {
          const k = L.kVon(p, w);
          const alt = ein[q] && ein[q][3] === w.hin[q][0] ? ein[q] : [...w.pos[q], w.k[q], w.hin[q][0]];
          if (!ziele[q] || r() < 0.015) { const g = k.geraete.filter((o) => o.s === L.stockVon(q)); ziele[q] = r() < 0.5 && g.length ? (({ x, y }) => [x, y])(g[Math.floor(r() * g.length)]) : [1 + r() * 12, 1 + r() * 6]; }
          ein[q] = [...L.gehe(k, w, q, alt, ziele[q], 1 / 30, { weitWeg: true }), alt[2] + r() * 0.06, alt[3]];
        } else { const zug = L.computer(p, w, q, merk[q], 1 / 30); if (zug) ein[q] = zug.s; }
      }
      L.schritt(p, w, ein, 1 / 30);
      w.t += 1000 / 30;
    }
    beweise(Boolean(w.ende), `${e.name}: Nach zwanzig Sekunden Unsinn gelingt es noch (${Math.round(t)} s, Saal ${w.saal + 1})`);
    // Robi darf nie auf der Stelle treten: viele Runden, fein und grob getaktet.
    const lahm = [];
    for (let saat = 100; saat < 112; saat += 1) for (const takt of [1 / 30, 1 / 15]) if (!K.probe(L, { etappe: i, saat: saat * 7919 + 13, takt, stufen: [0, 1, 2, 3].map((q) => (saat >> q) & 1), hoechstens: 200 }).ende) lahm.push(`${saat}/${Math.round(takt * 1000)}`);
    beweise(!lahm.length, `${e.name}: Vier Robis kommen immer ans Ziel (hängen: ${lahm.join(", ") || "nie"})`);
  });
  console.log(`Schloss mit zwei Stockwerken, Beweis: ${schlecht ? `${schlecht} Befunde` : "alles gut"}.`);
  if (schlecht) process.exitCode = 1;
}
if (!TEILE.some((t) => "2345".includes(t))) process.exit();

mitEmulator(import.meta.url);
const H = await werkstatt();
const { pruefe } = H;
const ALLE = "3".repeat(L.etappen.length);
const auf2 = { a: { sterne: ALLE }, b: { sterne: ALLE } };
const stand = async (g) => (await g.jetzt()).runde;
const ort = (g, x, y) => g.seite.evaluate(([x, y]) => window.__schloss.ort(x, y), [x, y]);
const wo = (g, p) => g.seite.evaluate((p) => { const t = window.__schloss.tiere[p]; return [t.x, t.y]; }, p);
const nah = (a, b, r = 0.5) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;
// Finger id zieht in Schritten von hier nach dort (in Feldern).
async function strich(g, id, von, nach, { ms = 900, schritte = 10, halten = false } = {}) {
  const [x0, y0] = await ort(g, ...von);
  const [x1, y1] = await ort(g, ...nach);
  await g.ab(id, x0, y0 - 8);
  for (let i = 1; i <= schritte; i += 1) { await warte(ms / schritte); await g.zieh(id, x0 + ((x1 - x0) * i) / schritte, y0 - 8 + ((y1 - y0) * i) / schritte); }
  if (!halten) { await warte(350); await g.auf(id); }
}

/*
 * Ein Kind aus Fingern: Der Kopf ist Robi (computer), aber was er tun will,
 * macht ein echter Finger auf dem Glas – ziehen, im Kreis kurbeln, leuchten.
 */
async function spielen(g, plaetze, { sekunden = 60, bis: fertig = () => false } = {}) {
  await g.seite.evaluate((plaetze) => { window.__hirn = Object.fromEntries(plaetze.map((p) => [p, { merk: {}, zuletzt: performance.now() }])); }, plaetze);
  const unten = new Set();
  const ende = Date.now() + sekunden * 1000;
  while (Date.now() < ende) {
    const was = await g.seite.evaluate(() => {
      const j = window.LernappVier.test.jetzt();
      const r = j.runde;
      if (j.phase !== "runde" || !r || !r.laeuft || r.w.ende) return { phase: j.phase, ende: Boolean(r?.w.ende), saal: r?.w.saal };
      const LG = window.LernappVierLogik;
      const S = window.__schloss;
      const k = LG.kVon(r.plan, r.w);
      return { phase: "runde", saal: r.w.saal, finger: Object.entries(window.__hirn).map(([p, h]) => {
        p = Number(p);
        const jetzt = performance.now();
        const dt = Math.min(0.12, (jetzt - h.zuletzt) / 1000);
        h.zuletzt = jetzt;
        const t = S.tiere[p];
        const m = S.meins.get(p);
        const hier = [t.x, t.y];
        const zug = LG.computer(r.plan, r.w, p, h.merk, dt);
        if (h.merk.pos && Math.hypot(h.merk.pos[0] - hier[0], h.merk.pos[1] - hier[1]) > 1.3) h.merk.pos = [...hier];
        const z = zug.s;
        const d = k.geraete.concat(r.w.ev === 1 && k.ereignis === "wasser" ? k.ventile[LG.stockVon(p)].map(([x, y]) => ({ s: LG.stockVon(p), x, y, art: "ventil" })) : []).find((q) => q.s === LG.stockVon(p) && q.art !== "platte" && q.art !== "laterne" && Math.hypot(q.x - z[0], q.y - z[1]) < 0.12 && Math.hypot(q.x - hier[0], q.y - hier[1]) < 0.3);
        const licht = m.geraet?.art === "laterne" && z[4] !== undefined;
        let ziel = [z[0], z[1]];
        if (d) { h.winkel = (h.winkel || 0) + dt * 7.5; ziel = [d.x + Math.cos(h.winkel) * 0.95, d.y + Math.sin(h.winkel) * 0.95]; }
        if (licht) ziel = [z[4], z[5]];
        const [x, y] = S.ort(...ziel);
        const [hx, hy] = S.ort(...hier);
        return { p, x, y, hx, hy: hy - 10, haelt: Boolean(m.finger), licht, falsch: Boolean(m.finger) && (m.modus === "licht") !== licht && m.geraet?.art === "laterne" };
      }) };
    });
    if (was.ende || was.phase === "ergebnis" || fertig(was)) break;
    for (const f of was.finger || []) {
      const id = f.p + 1;
      // Verloren (Lift, neuer Saal, Lampe)? Loslassen und neu anfassen.
      // Ebenso, wenn der Finger noch das Licht führt, das Tier aber weiter will.
      if (unten.has(id) && (!f.haelt || f.falsch)) { await g.auf(id); unten.delete(id); continue; }
      if (!unten.has(id)) { await g.ab(id, f.licht ? f.x : f.hx, f.licht ? f.y : f.hy); unten.add(id); } else await g.zieh(id, f.x, f.y);
    }
    await warte(25);
  }
  for (const id of unten) await g.auf(id);
}
const phasen = (gs, p, ms = 15000) => bis(async () => (await Promise.all(gs.map((g) => g.phase()))).every((x) => x === p), { ms });

if (TEILE.includes("2")) {
  const p = await H.paar("doppelschloss", auf2);
  const { a, b } = p;
  await H.plaetze(a, [0, 1]);
  await H.plaetze(b, [3, 5]);
  await H.indieRunde([a, b], 0);
  await warte(700);
  await Promise.all([a.foto("s2-anfang-a"), b.foto("s2-anfang-b")]);
  const anfang = (await stand(a)).w.pos;
  // Vier Finger, vier Tiere, alle zugleich.
  const hin = [[2, 1.2], [2, 5.2], [2, 1.2], [2, 5.2]];
  await Promise.all([strich(a, 1, anfang[0], hin[0], { halten: true }), strich(a, 2, anfang[1], hin[1], { halten: true }), strich(b, 1, anfang[2], hin[2], { halten: true }), strich(b, 2, anfang[3], hin[3], { halten: true })]);
  await warte(500);
  const da = [await wo(a, 0), await wo(a, 1), await wo(b, 2), await wo(b, 3)];
  da.forEach((q, i) => pruefe(nah(q, hin[i], 0.45), `Vier Finger zugleich: Tier ${i + 1} steht bei seinem Finger (${q.map((x) => x.toFixed(1))} statt ${hin[i]})`));
  const w1 = (await stand(a)).w.pos;
  pruefe(w1.every((q, i) => nah(q, hin[i], 0.6)), `Das andere Tablet weiss es auch (${w1.map((q) => q.map((x) => x.toFixed(1))).join(" ")})`);
  // Finger 1 zieht über das andere Tier: Es bleibt, wo es ist.
  const [fx, fy] = await ort(a, 2, 1.2);
  await a.zieh(1, fx + 40, fy);
  await a.auf(2);
  await warte(900);
  const lag = await wo(a, 1);
  await strich(a, 3, [6, 3.6], [6, 1.5], { ms: 300 });
  // Ein Finger auf dem durchscheinenden Tier von drüben bewegt es nicht.
  const drueben = await wo(b, 2);
  pruefe(nah(drueben, hin[2], 0.5), `Das Tier unten bleibt bei seinem Kind (${drueben.map((x) => x.toFixed(1))})`);
  pruefe(nah(await wo(a, 0), [2, 1.2], 1.2), "Der erste Finger behält sein Tier");
  pruefe(Boolean(lag), "Das zweite Tier wartet");
  for (const [g, id] of [[a, 1], [b, 1], [b, 2]]) await g.auf(id);
  // Durch ein geschlossenes Tor kommt niemand, auch wenn der Finger schon drüben ist.
  const k = L.karte(0);
  const tor = k.tore.findIndex((t) => t.felder.some((f) => f.s === 0 && f.x < 7));
  const f0 = k.tore[tor].felder.find((f) => f.s === 0);
  await strich(a, 1, await wo(a, 0), [f0.x + 2.5, f0.y], { ms: 700, halten: true });
  await warte(600);
  const w2 = (await stand(a)).w;
  const vor = await wo(a, 0);
  pruefe(w2.tur[tor] > 0.5 || vor[0] < f0.x, `Das geschlossene Tor hält (Tier bei ${vor.map((x) => x.toFixed(1))}, Tor bei ${f0.x})`);
  await a.auf(1);
  // Und jetzt die ganze Runde, nur mit Fingern.
  const start = Date.now();
  await Promise.all([spielen(a, [0, 1], { sekunden: 75 }), spielen(b, [2, 3], { sekunden: 75 })]);
  await a.foto("s2-schatz-a");
  const e = await phasen([a, b], "ergebnis", 9000) && (await a.jetzt()).lage.ergebnis;
  pruefe(e && e.sterne >= 1, `Eine ganze Runde mit vier Fingern gelingt (${e?.sterne} Sterne, ${Math.round((Date.now() - start) / 1000)} s)`);
  if (!e) console.log(JSON.stringify((await stand(a))?.w));
  await p.zu();
}

if (TEILE.includes("3")) {
  const p = await H.paar("doppelschloss", auf2);
  const { a, b } = p;
  await H.plaetze(a, [2, 4]);
  await H.plaetze(b, [6, 7]);
  await H.indieRunde([a, b], 1);
  await warte(500);
  // Kurbeln: Robi-Köpfe, echte Finger, bis das erste Tor offen steht.
  let offen = 0;
  const schau = (async () => { for (let i = 0; i < 60; i += 1) { await warte(400); const r = await stand(a).catch(() => null); offen = Math.max(offen, ...(r?.w.tur || [0])); if (offen > 0.9) break; } })();
  await Promise.all([spielen(a, [0, 1], { sekunden: 14 }), spielen(b, [2, 3], { sekunden: 14 })]);
  await schau;
  pruefe(offen > 0.9, `Im Kreis kurbeln öffnet ein Tor (${offen.toFixed(2)})`);
  await Promise.all([a.foto("s3-kurbel-a"), b.foto("s3-kurbel-b")]);
  // Neuladen: Stand und Kristalle bleiben, der Finger greift wieder.
  const vor = (await stand(b)).w;
  await b.seite.reload();
  pruefe(await bis(async () => { const r = await stand(b);  return r?.laeuft && r.w.t >= vor.t && r.w.kz >= vor.kz; }, { ms: 14000 }), "Nach dem Neuladen geht der Saal unten weiter");
  await warte(400);
  const q0 = await wo(b, 2);
  const w = (await stand(b)).w;
  pruefe(nah(q0, w.pos[2], 1.2), `Das Tier steht noch, wo es stand (${q0.map((x) => x.toFixed(1))}, Tablet a sagt ${w.pos[2].map((x) => x.toFixed(1))}, vorher ${vor.pos[2].map((x) => x.toFixed(1))}, Saal ${vor.saal}→${w.saal})`);
  pruefe(nah(vor.pos[2], w.pos[2], 0.6) && nah(vor.pos[3], w.pos[3], 0.6), "Das Neuladen hat kein Tier an den Eingang zurückgestellt");
  // Beide Tiere unten zugleich an einen anderen Platz im selben Raum ziehen.
  const k1 = L.karte(1, w.saal);
  const woanders = (i, von) => {
    const hier = k1.region[1][L.feld(von)];
    const felder = [...k1.region[1]].map((r, n) => [n % L.BR, Math.floor(n / L.BR), r]).filter(([x, y, r]) => r === hier && L.weit([x, y], von) > 1.8 && !k1.geraete.some((g) => g.s === 1 && L.weit([g.x, g.y], [x, y]) < 0.9));
    return felder.sort((u, v) => L.weit(u, von) - L.weit(v, von))[0].slice(0, 2);
  };
  const orte = [await wo(b, 2), await wo(b, 3)];
  const neu = orte.map((q, i) => woanders(i, q));
  await Promise.all([0, 1].map((i) => strich(b, i + 1, orte[i], neu[i], { ms: 900, halten: true })));
  await warte(1200);
  const danach = [await wo(b, 2), await wo(b, 3)];
  pruefe(danach.every((q, i) => nah(q, neu[i], 0.5)), `… und die Tiere folgen wieder den Fingern (${danach.map((q) => q.map((x) => x.toFixed(1))).join(" ")}, Ziele ${neu.join(" ")})`);
  await b.auf(1);
  await b.auf(2);
  await p.zu();

  const p2 = await H.paar("doppelschloss", auf2);
  await H.plaetze(p2.a, [0, 1]);
  await H.plaetze(p2.b, [3, 5]);
  await H.indieRunde([p2.a, p2.b], 4);
  // Kurz von der Lampe weg und gleich wieder zurück: Sie muss wieder leuchten.
  await warte(600);
  const lampe = L.karte(4).geraete.find((g) => g.s === 0 && g.art === "laterne");
  const anLampe = async () => Boolean((await stand(p2.a)).w.licht?.[0]);
  await strich(p2.a, 1, await wo(p2.a, 0), [lampe.x, lampe.y], { ms: 700 });
  pruefe(await bis(anLampe, { ms: 3000 }), "Auf der Lampe geht das Licht an");
  const bild = () => p2.a.seite.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }));
  const [lx, ly] = await ort(p2.a, lampe.x, lampe.y);
  const [, weit] = await ort(p2.a, lampe.x, lampe.y + 1.6);
  await p2.a.ab(1, lx, ly - 8);
  await bild();
  await p2.a.zieh(1, lx, weit);
  await bild();
  await p2.a.zieh(1, lx, ly - 8);
  await warte(500);
  pruefe(await bis(anLampe, { ms: 1500 }), `Kurz weg und wieder zurück: Sie leuchtet wieder (Tier bei ${(await wo(p2.a, 0)).map((x) => x.toFixed(1))})`);
  let hell = 0;
  let sicht = null;
  const schau2 = (async () => { for (let i = 0; i < 70; i += 1) { await warte(350); const r = await stand(p2.a).catch(() => null); if (r?.w.licht?.some(Boolean)) { hell += 1; sicht = r.w.licht; if (hell === 6) await Promise.all([p2.a.foto("s3-licht-a"), p2.b.foto("s3-licht-b")]); } } })();
  await Promise.all([spielen(p2.a, [0, 1], { sekunden: 24 }), spielen(p2.b, [2, 3], { sekunden: 24 })]);
  await schau2;
  pruefe(hell > 3, `Eine Lampe leuchtet ins andere Stockwerk (${JSON.stringify(sicht)})`);
  const r = (await stand(p2.a)).w;
  pruefe(r.kz > 2 || r.saal > 0, `Im Dunkeln geht es voran (${r.kz} Kristalle, Saal ${r.saal + 1})`);
  await p2.zu();
}

if (TEILE.includes("4")) {
  const mass = process.env.HOCH ? { width: 768, height: 1024 } : H.QUER;
  const nur = (process.env.ETAPPEN || L.etappen.map((_, i) => i + 1).join()).split(",").map(Number);
  const p = await H.paar("doppelschloss", { a: { ...auf2.a, viewport: mass }, b: { ...auf2.b, viewport: mass } });
  await H.plaetze(p.a, [0, 1]);
  await H.plaetze(p.b, [3, 5]);
  await Promise.all([p.a, p.b].map((g) => g.automat()));
  for (const nr of nur) {
    await H.indieRunde([p.a, p.b], nr - 1);
    await warte(6000);
    await Promise.all([p.a.foto(`e${nr}-a`), p.b.foto(`e${nr}-b`)]);
    await p.a.seite.evaluate(() => window.LernappVier.test.zug("Z"));
    await phasen([p.a, p.b], "karte");
  }
  await p.zu();
}

if (TEILE.includes("5")) {
  const mass = process.env.HOCH ? { width: 768, height: 1024 } : H.QUER;
  const nur = (process.env.ETAPPEN || L.etappen.map((_, i) => i + 1).join()).split(",").map(Number);
  const p = await H.paar("doppelschloss", { a: { ...auf2.a, viewport: mass }, b: { ...auf2.b, viewport: mass } });
  const beide = [p.a, p.b];
  await H.plaetze(p.a, [0, 1]);
  await H.plaetze(p.b, [3, 5]);
  for (const nr of nur) {
    await H.indieRunde(beide, nr - 1);
    // Der Zeitraffer läuft nur am Tablet a. Wo unten jemand fliehen oder ohne
    // Pause kurbeln muss (Geister, Drache, Wasser), käme das andere nicht nach.
    // Auch der Lift braucht beide zugleich: Dreifach gerafft wäre die Leitung
    // dreimal so lang, und zwei Automaten träten endlos aneinander vorbei.
    await Promise.all(beide.map((g) => g.automat(true, { tempo: [4, 6, 8, 9, 10].includes(nr) ? 1 : 3 })));
    pruefe(await bis(async () => (await stand(p.a))?.w.saal === 1, { ms: 70000 }), `Etappe ${nr}: Der zweite Saal geht auf`);
    if (process.env.BILDER) await warte(2600);
    await Promise.all([p.a.foto(`s${nr}-a`), p.b.foto(`s${nr}-b`)]);
    pruefe(await bis(async () => { const j = await p.a.jetzt(); return j.phase === "ergebnis" || j.runde?.w.ende; }, { ms: 90000, schritt: 40 }), `Etappe ${nr}: Der Schatz geht auf`);
    await Promise.all(beide.map((g) => g.automat(true, { tempo: 1 })));
    if (process.env.BILDER) await warte(1500);
    await p.a.foto(`fest${nr}-a`);
    if (process.env.BILDER && nr === L.etappen.length) { await warte(4200); await p.b.foto(`fest${nr}-b`); }
    pruefe(await phasen(beide, "ergebnis", 20000), `Etappe ${nr}: Ergebnis auf beiden (${(await p.a.jetzt()).lage.ergebnis?.sterne} Sterne)`);
    const zettel = await Promise.all(beide.map((g) => g.seite.evaluate(() => window.__schloss.vorrat())));
    pruefe(Math.max(...zettel) < 420, `Etappe ${nr}: Der Bildvorrat bleibt klein (${zettel})`);
    await warte(300);
    await p.a.seite.evaluate(() => window.LernappVier.test.zug("Z"));
    await phasen(beide, "karte");
  }
  await p.zu();
}
await H.schluss("Schloss mit zwei Stockwerken");
