/*
 * Vier Hufe mit echten Fingern: zwei Tablets, vier Finger.
 * ---------------------------------------------------------------------------
 * Den Rahmen (Plätze, Karte, Neuladen …) prüft check-vier.mjs mit dem
 * Automaten. Hier drücken Finger – durch die Leitung, wie zwei Kinder an
 * jedem Tablet: Jeder Huf gehört einem Kind, es geht nur zusammen vorwärts,
 * Pfütze, Plumps, Hüpfer, Kürbis und der Tanz.
 *
 * Aufruf:  node scripts/check-vierhufe.mjs     (TEIL=1,2,3 nur diese Teile)
 */
import { mitEmulator, werkstatt, bis, warte } from "./vier-geraete.mjs";
import { logikLaden } from "./vier-stimme.mjs";

mitEmulator(import.meta.url);
const H = await werkstatt();
const { pruefe } = H;
const { L } = logikLaden("vierhufe");
const TEILE = (process.env.TEIL || "1,2,3").split(",");
const ALLE = "3333333333";

// Was ein Tablet zeigt: die Welt, seine eigenen Hufe, seine Knöpfe.
const schau = (g) => g.seite.evaluate(() => {
  const r = window.LernappVier.test.jetzt().runde;
  const s = window.LernappVierHufe?.stand();
  return r && s ? JSON.parse(JSON.stringify({ w: r.w, laeuft: r.laeuft, ...s })) : null;
});
const plan = async (g) => {
  const { lage, runde } = await g.jetzt();
  return runde?.plan || L.plan({ etappe: lage.etappe, saat: runde.w.z, leute: lage.leute });
};
const knopf = async (g, halb) => (await schau(g)).knoepfe[halb];

/*
 * Vier Kinder gehen: Jedes schaut auf sein Tablet, hebt den Huf, wenn der
 * daneben steht, und lässt los, wo der Boden gut ist.
 */
async function gehen(paar, p, { bisX = Infinity, ms = 60000, ohne = [] } = {}) {
  const ende = Date.now() + ms;
  const merk = [0, 1, 2, 3].map((i) => ({ unten: false, ab: 0, ruhe: Date.now() + i * 260 }));
  const tafeln = await Promise.all(paar.map(schau));
  let letzte = null;
  while (Date.now() < ende) {
    const bilder = await Promise.all(paar.map(schau));
    if (bilder.some((b) => !b) || bilder[0].w.ende || bilder[0].w.x > bisX) break;
    letzte = bilder[0].w;
    for (let i = 0; i < 4; i += 1) {
      if (ohne.includes(i)) continue;
      const g = paar[i < 2 ? 0 : 1];
      const b = bilder[i < 2 ? 0 : 1];
      const ort = tafeln[i < 2 ? 0 : 1].knoepfe[i % 2];
      const m = merk[i];
      const f = b.eigen[i];
      if (!f) continue;
      const weit = b.w.x + L.VERSATZ[i] + L.R;
      const mate = merk[i < 2 ? i ^ 1 : 5 - i];
      if (m.unten) {
        if (f.x >= m.ziel - 7 || Date.now() - m.ab > 1300) { await g.auf(i + 1); m.unten = false; m.ruhe = Date.now() + 160; }
      } else if (!mate.unten && Date.now() > m.ruhe && b.w.si <= 0 && weit - f.x > 40) {
        m.ziel = 0;
        const bl = p.blumen.find((o) => o.p === i && o.x > f.x + 8 && o.x < weit);
        if (bl) m.ziel = bl.x;
        for (let x = weit - 6; !m.ziel && x > f.x + 16; x -= 4) if ([-8, 0, 8].every((d) => !L.boden(p, b.w, i, x + d))) m.ziel = x;
        if (m.ziel) { await g.ab(i + 1, ort.x, ort.y); m.unten = true; m.ab = Date.now(); }
      }
    }
    await warte(20);
  }
  for (let i = 0; i < 4; i += 1) if (merk[i].unten) await paar[i < 2 ? 0 : 1].auf(i + 1);
  return letzte;
}
async function start(etappe, optionen = {}) {
  const p = await H.paar("vierhufe", { a: { sterne: ALLE, ...optionen }, b: { sterne: ALLE, ...optionen } });
  await H.plaetze(p.a, [0, 2]);
  await H.plaetze(p.b, [4, 7]);
  await H.indieRunde([p.a, p.b], etappe);
  pruefe((await schau(p.a))?.laeuft && (await schau(p.b))?.laeuft, `Etappe ${etappe + 1}: Die Runde läuft auf beiden Tablets`);
  return p;
}
const zurKarte = async (p) => { await p.a.seite.evaluate(() => window.LernappVier.test.zug("Z")); await bis(async () => (await p.b.phase()) === "karte"); await warte(500); };

// --- 1. Der eigene Huf, und eine ganze Runde -----------------------------------------
if (TEILE.includes("1")) {
  const p = await start(0);
  const { a, b } = p;
  const auf = async () => (await schau(a)).w.f.map((f) => f[1] % 2);
  const kb = await knopf(b, 0);
  // Sofort: Der eigene Huf hebt sich, bevor die Welt antwortet.
  await b.ab(1, kb.x, kb.y);
  await warte(70);
  const s = await schau(b);
  pruefe(s.eigen[2].n % 2 === 1 && s.huf[2].h > 4, `Tablet b: Der eigene Huf hebt sich sofort (${Math.round(s.huf[2].h)} hoch)`);
  pruefe(await bis(async () => (await auf()).join("") === "0010", { ms: 1500 }), `… und am anderen Tablet nur dieser (${(await auf()).join("")})`);
  // Ein zweiter Finger in derselben Hälfte ändert nichts, einer in der anderen gehört dem Kind daneben.
  await b.ab(2, kb.x + 60, kb.y - 220);
  await warte(250);
  pruefe((await auf()).join("") === "0010", "Ein zweiter Finger in derselben Hälfte bewegt keinen fremden Huf");
  await b.auf(2);
  await warte(80);
  pruefe((await schau(b)).eigen[2].n % 2 === 1, "… und beim Loslassen bleibt der erste oben");
  const vor = (await schau(b)).eigen[2].x;
  await b.auf(1);
  await warte(60);
  const nach = (await schau(b)).eigen[2];
  pruefe(nach.n % 2 === 0 && nach.x - vor < 14 && nach.x > L.VERSATZ[2] + 30, `Loslassen setzt ihn dort ab, wo er ist (${Math.round(nach.x)})`);
  // Allein kommt niemand weit.
  const pl = await plan(a);
  const xa = (await schau(a)).w.x;
  await gehen([a, b], pl, { ms: 5000, ohne: [3] });
  const xb = (await schau(a)).w.x;
  pruefe(xb - xa < 80, `Bleibt ein Huf stehen, kommt das Pferd nicht weg (${Math.round(xb - xa)})`);
  pruefe((await schau(a)).w.hi === 3, `… und es zeigt, auf welchen Huf es wartet (${(await schau(a)).w.hi})`);
  await b.foto("vierhufe-f-wartet");
  // Zusammen: bis ins Ziel, vier Finger auf zwei Tablets.
  await gehen([a, b], pl, { bisX: 900, ms: 40000 });
  await Promise.all([a.foto("vierhufe-f-gehen-a"), b.foto("vierhufe-f-gehen-b")]);
  await gehen([a, b], pl, { ms: 60000 });
  pruefe(await bis(async () => (await a.phase()) === "ergebnis" && (await b.phase()) === "ergebnis", { ms: 8000 }), "Vier Finger bringen das Pferd ins Ziel");
  const e = (await a.jetzt()).lage.ergebnis;
  pruefe(e?.sterne >= 2, `… vor der Schnecke (${e?.sterne} Sterne, ${e?.punkte} s)`);
  await p.zu();
}

// --- 2. Pannen: Pfütze, Plumps, Hüpfer ------------------------------------------------------
if (TEILE.includes("2")) {
  const p = await start(1);
  const { a, b } = p;
  const pl = await plan(a);
  const [ka, kc] = [await knopf(a, 0), await knopf(a, 1)];
  const [kb, kd] = [await knopf(b, 0), await knopf(b, 1)];
  // Beide vorn halten: Es plumpst auf den Po und steht von selbst wieder auf.
  await a.ab(1, ka.x, ka.y);
  await a.ab(2, kc.x, kc.y);
  pruefe(await bis(async () => (await schau(b)).w.si > 0, { ms: 4000 }), "Beide Vorderhufe zu lang oben: Plumps");
  await warte(350);
  await Promise.all([a.foto("vierhufe-f-plumps-a"), b.foto("vierhufe-f-plumps-b")]);
  pruefe(await bis(async () => (await schau(a)).w.si === 0, { ms: 3000 }), "… und gleich steht es wieder");
  await warte(300);
  pruefe((await schau(a)).w.f.every((f) => f[1] % 2 === 0), "Wer noch drückt, muss neu ansetzen – kein zweiter Plumps");
  await a.auf(1);
  await a.auf(2);
  await warte(300);
  // Alle vier zugleich: ein Hüpfer, kein Plumps.
  await Promise.all([a.ab(1, ka.x, ka.y), b.ab(1, kb.x, kb.y)]);
  await Promise.all([a.ab(2, kc.x, kc.y), b.ab(2, kd.x, kd.y)]);
  pruefe(await bis(async () => (await schau(a)).w.ho > 0, { ms: 1200, schritt: 30 }), "Alle vier Hufe oben: Das Pferd macht einen Hüpfer");
  await warte(120);
  await a.foto("vierhufe-f-huepfer");
  await Promise.all([a.auf(1), b.auf(1)]);
  await Promise.all([a.auf(2), b.auf(2)]);
  await warte(500);
  pruefe((await schau(a)).w.si === 0, "… und landet auf allen vieren");
  // Mitten in die Pfütze.
  const pf = pl.sperren[0];
  await gehen([a, b], pl, { bisX: pf.x - pf.b - L.VERSATZ[0] - 60, ms: 20000 });
  await warte(400);
  let platsch = false;
  for (let i = 0; i < 6 && !platsch; i += 1) {
    const s = await schau(a);
    const vorher = s.eigen[0].x;
    if (vorher > pf.x) break;
    await a.ab(1, ka.x, ka.y);
    await bis(async () => { const t = await schau(a); return t.eigen[0].x > pf.x - pf.b + 14 || t.eigen[0].x >= t.w.x + L.VERSATZ[0] + L.R - 2; }, { ms: 1500, schritt: 15 });
    const drin = (await schau(a)).eigen[0].x;
    await a.auf(1);
    await warte(90);
    const jetzt = (await schau(a)).eigen[0].x;
    if (drin > pf.x - pf.b + 8 && drin < pf.x + pf.b - 8) { platsch = true; pruefe(jetzt < pf.x - pf.b + 2, `In die Pfütze getreten: Der Huf rutscht zurück (${Math.round(drin)} → ${Math.round(jetzt)})`); } else { await a.ab(2, kc.x, kc.y); await warte(420); await a.auf(2); await b.ab(1, kb.x, kb.y); await warte(420); await b.auf(1); await b.ab(2, kd.x, kd.y); await warte(420); await b.auf(2); }
  }
  pruefe(platsch, "Ein Huf ist in der Pfütze gelandet");
  // Neuladen mitten drin: Es geht dort weiter, wo das Pferd war.
  const x0 = (await schau(a)).w.x;
  await b.seite.reload();
  await b.seite.locator(".v4").waitFor();
  pruefe(await bis(async () => { const s = await schau(b); return s?.laeuft && Math.abs(s.w.x - x0) < 60; }, { ms: 12000 }), "Tablet b lädt neu, das Pferd steht noch dort");
  const x1 = (await schau(a)).w.x;
  await gehen([a, b], pl, { bisX: x1 + 260, ms: 25000 });
  pruefe((await schau(a)).w.x > x1 + 200, `… und die Finger gehen weiter (${Math.round((await schau(a)).w.x - x1)})`);
  await p.zu();
}

// --- 3. Kürbis und Tanz -----------------------------------------------------------------------
if (TEILE.includes("3")) {
  const p = await start(5);
  const { a, b } = p;
  const pl = await plan(a);
  await gehen([a, b], pl, { bisX: pl.kugeln[0].x + 2, ms: 25000 });
  await warte(300);
  const w = (await schau(a)).w;
  pruefe(w.ku.length > 0, "Ein Kürbis rollt von hinten heran");
  await b.foto("vierhufe-f-kuerbis-b");
  // Niemand hebt den Huf: Er rollt gegen einen und hüpft davon.
  pruefe(await bis(async () => (await schau(a)).w.ku.some((k) => k[4]), { ms: 5000, schritt: 40 }), "Wer den Huf nicht hebt, bekommt den Kürbis ab");
  await zurKarte(p);
  await H.indieRunde([a, b], 9);
  const tanz = await plan(a);
  const orte = [await knopf(a, 0), await knopf(a, 1), await knopf(b, 0), await knopf(b, 1)];
  const offen = tanz.tanz.noten.map((n, i) => ({ ...n, i })).filter((n) => !n.frei && n.t < 21);
  const stand = await schau(a);
  const null_ = Date.now() - stand.w.t;
  const bild = warte(Math.max(0, 7000 - stand.w.t)).then(() => Promise.all([a.foto("vierhufe-f-tanz-a"), b.foto("vierhufe-f-tanz-b")]));
  await Promise.all(offen.map(async (n) => {
    // Tablet b zeigt ein wenig später – wie das Kind dort tippt der Finger nach dem Bild.
    const wann = null_ + n.t * 1000 + (n.p > 1 ? 130 : 0) - Date.now();
    if (wann < 0) return;
    await warte(wann);
    const g = n.p < 2 ? a : b;
    await g.ab(n.p + 1, orte[n.p].x, orte[n.p].y);
    await warte(110);
    await g.auf(n.p + 1);
  }));
  await bild;
  await warte(500);
  const e = (await schau(a)).w;
  const soll = [0, 1, 2, 3].map((i) => offen.filter((n) => n.p === i).length);
  pruefe(e.da.every(([n], i) => n >= soll[i] - 2), `Tanz: Jeder Tipp trifft seinen Ton (${e.da.map(([n]) => n).join(", ")} von ${soll.join(", ")})`);
  pruefe(e.ak[0] === 15, `… und der gemeinsame Akkord gelingt (${e.ak[0]})`);
  await p.zu();
}
await H.schluss("Vier Hufe mit Fingern");
