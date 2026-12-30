/*
 * Zauberküche – mit echten Fingern an zwei Tablets.
 * ---------------------------------------------------------------------------
 * Was check-vier.mjs nicht sieht, weil dort der Automat spielt:
 *   1  Rechnung ohne Bild: Hat jede der vier immer etwas zu rufen und etwas zu
 *      tun? Schafft ein Untätiger keinen zweiten Stern?
 *   2  Jede Geste an jedem der 16 Geräte erfüllt ihren Auftrag; niemand kann
 *      das Gerät der Nachbarin bedienen; vier Finger gleichzeitig.
 *   3  Eine ganze Runde mit vier Fingern an zwei Tablets, mit Deckel.
 *   4  Der Schluss der letzten Etappe: Deckel, Kobold, Licht, Wirbelwind.
 *
 * Aufruf:  node scripts/check-zauberkueche.mjs   TEIL=1,2 nur diese Teile.
 * Umgebung: siehe vier-geraete.mjs.
 */
import { logikLaden } from "./vier-stimme.mjs";
import { mitEmulator, werkstatt, bis, warte } from "./vier-geraete.mjs";

mitEmulator(import.meta.url);
const H = await werkstatt();
const { pruefe } = H;
const TEILE = (process.env.TEIL || "1,2,3,4").split(",");
const { K, L } = logikLaden("zauberkueche");
const { GERAETE, NR, STELL } = L;

// --- 1. Die Verteilung ------------------------------------------------------------
if (TEILE.includes("1")) {
  let schlimm = 0;
  for (let etappe = 0; etappe < L.etappen.length; etappe += 1) {
    let ohneMax = 0;
    let leer = 0;
    let kocht = 0;
    let karten = 0;
    let selbst = 0;
    const auftraege = [0, 0, 0, 0];
    const zeiten = [];
    for (const saat of [1, 2, 3]) for (const st of [[0, 0, 0, 0], [1, 1, 1, 1], [0, 1, 1, 0]]) {
      const ohne = [0, 0, 0, 0];
      const gesehen = new Set();
      const r = K.probe(L, { etappe, saat: saat * 977 + etappe, stufen: st, beiSchritt: (w) => {
        if (w.ph !== 0) { ohne.fill(0); return; }
        kocht += 1;
        for (let y = 0; y < 4; y += 1) {
          if (L.last(w, y)) ohne[y] = 0; else { ohne[y] += 1 / 30; leer += 1; ohneMax = Math.max(ohneMax, ohne[y]); }
          const a = w.a[y];
          if (a && !gesehen.has(a[6])) { gesehen.add(a[6]); karten += 1; const wer = L.besitzer(w, a[0]); auftraege[wer] += 1; if (wer === y) selbst += 1; }
        }
      } });
      zeiten.push(r.sekunden);
    }
    const gerecht = Math.min(...auftraege) / Math.max(...auftraege);
    console.log(`  ${String(etappe + 1).padStart(2)}  ${Math.min(...zeiten)}–${Math.max(...zeiten)} s · ohne Auftrag höchstens ${ohneMax.toFixed(1)} s, ${Math.round((leer / 4 / kocht) * 100)} % der Zeit · Karte für sich selbst ${Math.round((selbst / karten) * 100)} % · Aufträge ${auftraege.join("/")}`);
    if (ohneMax > 3 || selbst / karten > 0.12 || gerecht < 0.75) schlimm += 1;
  }
  pruefe(!schlimm, "Niemand ist länger als 3 s ohne Auftrag, fast jede Karte ist für eine andere, alle vier bekommen etwa gleich viele");
}

// ---------------------------------------------------------------------------
// Finger
// ---------------------------------------------------------------------------
const kueche = (g, was, ...x) => g.seite.evaluate(({ was, x }) => { const k = document.querySelector(".v4-buehne")?.kueche; return k ? k[was](...x) : null; }, { was, x });
// Die Welt auf Tablet a ist die echte: Dort legt die Prüfung Karten hin.
const legen = (a, karte, platz, art = 0) => a.seite.evaluate(({ karte, platz, art }) => {
  const w = window.LernappVier.test.jetzt().runde.w;
  const id = (window.__kartenNr = (window.__kartenNr || 9000) + 1);
  w.a = [0, 0, 0, 0].map((_, i) => (i === platz ? [karte[0], karte[1], 0, Math.round(w.u), Math.round(w.u + 60000), art, id] : 0));
  w.n = [0, 0, 0, 0].map(() => w.u + 600000);
  w.l0 = [0, 0, 0, 0].map(() => w.u + 600000);
  w.zu = [];
  w.eb = [];
  if (w.m > 4) w.m = 1;
}, { karte, platz, art });
const welt = async (g) => (await g.jetzt())?.runde?.w;
const kreisen = async (g, id, x, y, r, runden, { q = 1, schritte = 14, pause = 12 } = {}) => {
  await g.ab(id, x + r, y);
  for (let i = 1; i <= schritte * runden; i += 1) { const a = (i / schritte) * Math.PI * 2; await g.zieh(id, x + Math.cos(a) * r, y + Math.sin(a) * r * q); await warte(pause); }
  await g.auf(id);
};
const ziehen = async (g, id, punkte, pause = 14) => {
  await g.ab(id, ...punkte[0]);
  for (const p of punkte.slice(1)) { for (let i = 1; i <= 4; i += 1) { const v = punkte[punkte.indexOf(p) - 1]; await g.zieh(id, v[0] + ((p[0] - v[0]) * i) / 4, v[1] + ((p[1] - v[1]) * i) / 4); await warte(pause); } }
  await g.auf(id);
};
async function wischen(g, i, id) {
  const c = await kueche(g, "karte", i);
  await ziehen(g, id, [[c.x - c.b * 0.4, c.y - c.h * 0.3], [c.x + c.b * 0.4, c.y - c.h * 0.1], [c.x - c.b * 0.4, c.y + c.h * 0.1], [c.x + c.b * 0.4, c.y + c.h * 0.3]]);
}
// Ein Gerät so bedienen, wie es die Hand auf der Karte vormacht.
async function geste(g, d, wert, id = 1) {
  const f = await kueche(g, "feld", d);
  if (!f) return;
  const { x, y, s } = f;
  const G = GERAETE[d];
  if (G.art === "tipp") for (let i = 0; i < wert; i += 1) { await g.tipp(x, y, id); await warte(130); }
  else if (G.art === "kreis") await kreisen(g, id, x, y - s * (d === NR.muehle ? 0.3 : 0.05), s * 0.26, wert + 0.15);
  else if (G.art === "pump") { const p = [[x, y - s * 0.15]]; for (let i = 0; i < wert; i += 1) p.push([x, y + s * 0.25], [x, y - s * 0.15]); await ziehen(g, id, p); } else if (G.art === "schuettel" || G.art === "roll") { const p = [[x, y]]; for (let i = 0; i < wert * 3 + 1; i += 1) p.push([x + (i % 2 ? -1 : 1) * s * 0.34, y]); await ziehen(g, id, p); } else if (G.art === "halt") for (let i = 0; i < wert; i += 1) { await g.ab(id, x, y); await warte(1350); await g.auf(id); await warte(80); }
  else if (G.art === "wurf") { const k = await kueche(g, "kessel"); for (let i = 0; i < wert; i += 1) { await ziehen(g, id, [[x, y], [(x + k.x) / 2, y - 40], [k.x, k.y - k.k * 0.3]]); await warte(160); } } else if (d === NR.hebel) { const o = [[-0.36, -0.06], [0, -0.3], [0.36, -0.06]][wert]; await ziehen(g, id, [[x, y], [x + o[0] * s, y + o[1] * s]]); } else if (d === NR.buch) { for (let i = 0; i < 4 && (await kueche(g, "wert", d)) !== wert; i += 1) { await ziehen(g, id, [[x + s * 0.25, y], [x - s * 0.25, y]]); await warte(120); } } else for (let i = 0; i < 3; i += 1) if (((await kueche(g, "wert", d)) ^ wert) & (1 << i)) { await g.tipp(x + (i - 1) * s * 0.28, y, id); await warte(120); }
}

const VOLL = L.etappen.map(() => 2);
async function zuViert(etappe) {
  const p = await H.paar("zauberkueche", { a: { sterne: VOLL }, b: { sterne: VOLL } });
  await H.plaetze(p.a, [0, 2]);
  await H.plaetze(p.b, [4, 7]);
  await H.indieRunde([p.a, p.b], etappe);
  const j = await Promise.all([p.a.jetzt(), p.b.jetzt()]);
  pruefe(j.every((x) => x.runde?.laeuft && x.lage.etappe === etappe), `Etappe ${etappe + 1}: Die Runde läuft auf beiden Tablets`);
  return p;
}

// --- 2. Jede Geste ------------------------------------------------------------------
if (TEILE.includes("2")) {
  const p = await zuViert(0);
  const { a, b } = p;
  // In dieser Runde gibt es alle Geräte: Die Prüfung verteilt sie.
  await a.seite.evaluate(() => { window.LernappVier.test.jetzt().runde.w.g = [[0, 4, 9, 13], [1, 5, 10, 14], [2, 6, 11, 15], [3, 7, 12, 8]]; });
  await legen(a, [0, 1], 3);
  await warte(500);
  const w0 = await welt(a);
  for (let d = 0; d < GERAETE.length; d += 1) {
    const y = w0.g.findIndex((l) => l.includes(d));
    const g = y < 2 ? a : b;
    const G = GERAETE[d];
    const jetzt = (await welt(a)).st[STELL[d]] || 0;
    const wert = G.art === "stell" ? { [NR.hebel]: jetzt === 2 ? 0 : 2, [NR.kerzen]: jetzt ^ 5, [NR.buch]: (jetzt + 2) % 4 }[d] : G.art === "halt" ? 1 : 2;
    await legen(a, [d, wert], (y + 2) % 4);
    if (g === b) await warte(320);
    const vorher = (await welt(a)).ok;
    await geste(g, d, wert);
    const gut = await bis(async () => (await welt(a)).ok === vorher + 1, { ms: 2500 });
    pruefe(gut, `${G.id} (${G.art}) an Tablet ${y < 2 ? "a" : "b"}: Die Geste erfüllt den Auftrag`);
  }
  // Der Finger gehört dem Platz, bei dem er anfing.
  await legen(a, [1, 1], 0);
  let vorher = await welt(a);
  const erd = await kueche(a, "feld", NR.erdbeere);
  const frosch = await kueche(a, "feld", NR.frosch);
  await ziehen(a, 1, [[erd.x, erd.y], [frosch.x, frosch.y], [frosch.x + 4, frosch.y + 4]]);
  await warte(400);
  let w = await welt(a);
  pruefe(w.ok === vorher.ok && w.a[0], "Wer von seiner Hälfte zum Frosch der Nachbarin zieht, weckt ihn nicht");
  await a.tipp(erd.x, erd.y, 1);
  await a.tipp(erd.x, erd.y + 8, 1);
  await warte(300);
  w = await welt(a);
  pruefe(w.ok === vorher.ok, "Auf eigene Sachen tippen erledigt den Auftrag der Nachbarin nicht");
  // Vier Finger zugleich, zwei an jedem Tablet.
  await a.seite.evaluate(() => { const w = window.LernappVier.test.jetzt().runde.w; w.zu = []; w.eb = []; w.a = [[2, 1], [7, 1], [4, 2], [10, 1]].map(([d, n], i) => [d, n, 0, w.u, w.u + 60000, 0, 9900 + i]); });
  await warte(400);
  vorher = await welt(a);
  await Promise.all([geste(b, 2, 1, 1), geste(b, 7, 1, 2), geste(a, 4, 2, 3), geste(a, 10, 1, 4)]);
  pruefe(await bis(async () => (await welt(a)).ok === vorher.ok + 4, { ms: 2500 }), `Vier Kinder zugleich: rühren, zapfen, pumpen, werfen – alles zählt (offen: ${JSON.stringify((await welt(a)).a)})`);
  // Eine beschlagene Karte: Erst wischen, dann sieht man etwas.
  await legen(a, [1, 1], 0, L.KARTE.dampf);
  await warte(700);
  const beschlagen = await kueche(a, "nebel", 0);
  await wischen(a, 0, 1);
  await warte(100);
  pruefe(beschlagen && !(await kueche(a, "nebel", 0)), "Eine beschlagene Karte lässt sich mit dem Finger freiwischen");
  // Falsches Gerät: Es pufft, der Auftrag bleibt.
  await legen(a, [0, 1], 2);
  vorher = await welt(a);
  await geste(a, 5, 1);
  await warte(300);
  w = await welt(a);
  pruefe(w.ok === vorher.ok && w.zu.some(([d]) => d === 5) && w.a[2], "Was niemand gerufen hat, pufft nur");
  await p.zu();
}

// ---------------------------------------------------------------------------
// Vier Kinder aus Fingern: Jedes schaut, was gerufen wird, und tut es.
// ---------------------------------------------------------------------------
async function spielen(a, b, { foto = "", hoechstens = 80 } = {}) {
  const gesehen = new Set();
  const ende = Date.now() + hoechstens * 1000;
  let fertig = false;
  const kind = async (y) => {
    const g = y < 2 ? a : b;
    const i = y % 2;
    const id = y + 1;
    while (!fertig && Date.now() < ende) {
      const j = await g.jetzt();
      const w = j?.runde?.w;
      if (!w || w.ende || w.ph === 3) { if (w?.ph === 3) gesehen.add("zauber"); if (w?.ende) { fertig = true; } await warte(100); continue; }
      if (w.ph) {
        const art = w.ed.a;
        if (!gesehen.has(art)) { gesehen.add(art); if (foto) await g.foto(`${foto}-${art}`); }
        if (art === "deckel") { const m = await kueche(g, "mitte", i); await g.ab(id, m.x, m.y); await bis(async () => (await welt(g))?.ed?.a !== "deckel", { ms: 9000 }); await g.auf(id); } else if (art === "kobold") { const o = await kueche(g, "kobold", i); if (o && w.ed.f[y] < L.kitzel(j.runde.plan || { leute: [0, 0, 0, 0].map(() => ({ stufe: 1 })) }, y)) await ziehen(g, id, [[o.x - 30, o.y], [o.x + 40, o.y], [o.x - 40, o.y + 10]]); } else if (art === "licht") { const o = await kueche(g, "lampe", i); if (!w.ed.f[y]) await ziehen(g, id, [[o.x, o.y + o.g * 0.4], [o.x, o.y + o.g * 0.4 + 80]]); } else if (art === "ruehren") { const m = await kueche(g, "mitte", i); await kreisen(g, id, m.x, m.y, m.r * 0.8, 2, { pause: 18 }); }
        await warte(120);
        continue;
      }
      if (await kueche(g, "nebel", i)) await wischen(g, i, id);
      const auftrag = w.a.find((x) => x && w.g[y].includes(x[0]) && !w.zu.some(([d]) => d === x[0]));
      if (!auftrag) { await warte(100); continue; }
      await warte(350);
      const [d, wert, getan] = auftrag;
      await geste(g, d, GERAETE[d].art === "stell" ? wert : wert - getan, id);
      await warte(g === b ? 500 : 250);
    }
  };
  await Promise.all([0, 1, 2, 3].map(kind));
  return { fertig, gesehen, w: await welt(a) };
}

for (const [teil, etappe, muss] of [["3", 1, ["deckel", "ruehren"]], ["4", 9, ["deckel", "kobold", "licht", "wirbel", "ruehren"]]]) {
  if (!TEILE.includes(teil)) continue;
  const { a, b, zu } = await zuViert(etappe);
  if (teil === "4") {
    // Kürzer: Der Kessel ist schon ein Stück voll.
    await a.seite.evaluate(() => { const w = window.LernappVier.test.jetzt().runde.w; w.m = 12; });
  }
  const r = await spielen(a, b, { foto: `finger-${etappe + 1}` });
  pruefe(r.fertig, `Etappe ${etappe + 1}: Vier Finger brauen den Trank bis zum Schluss (Kessel ${r.w?.m?.toFixed?.(1)}, Zauber ${r.w?.ph})`);
  pruefe(muss.every((x) => r.gesehen.has(x)), `Etappe ${etappe + 1}: Es gab ${muss.join(", ")} (gesehen: ${[...r.gesehen].join(", ")})`);
  await warte(5200);
  await Promise.all([a.foto(`finger-${etappe + 1}-zauber-a`), b.foto(`finger-${etappe + 1}-zauber-b`)]);
  pruefe(await bis(async () => (await a.phase()) === "ergebnis" && (await b.phase()) === "ergebnis", { ms: 15000 }), `Etappe ${etappe + 1}: Danach kommt auf beiden Tablets das Ergebnis`);
  const j = await a.jetzt();
  pruefe((j.lage.ergebnis?.sterne ?? 0) >= 1, `Etappe ${etappe + 1}: Es gibt Sterne (${j.lage.ergebnis?.sterne})`);
  await zu();
}
await H.schluss("Zauberküche");
