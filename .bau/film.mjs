// Bildfolge aus dem laufenden Spiel, Schritt für Schritt: node .bau/film.mjs <name> <w> <h> <dpr> <vorlauf ms> <bilder> <schritt s> [je Zeile] [modus]
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const [name, w, h, dpr, vor, n, schritt, je = "6", modus = "pilot"] = process.argv.slice(2);
mkdirSync("/tmp/claude-0/s/355052759298/scratchpad/tyl", { recursive: true });
const { seite } = await oeffne("trychler", { w: +w, h: +h, dpr: +dpr, handy: +w < 900, port: 4621 });
await seite.waitForTimeout(500);
const url = await seite.evaluate(async ([vor, n, schritt, je, modus, saat]) => {
  const L = window.LernappTrychler;
  L.guete(modus.includes("ohne") ? 0 : 1); L.halte(saat); L.neu();
  document.querySelectorAll(".cm-restart, .cm-neu").forEach(() => {});
  await new Promise((r) => setTimeout(r, 900));
  L.autopilot({});
  if (modus.includes("geste")) L.autopilot(false);
  L.losGehts();
  let i = 0;
  while (L.state.S.ms < vor && !L.state.endet && i < 20000) { L.takt(0.033); i += 1; }
  if (modus.includes("serie")) { while (!L.state.endet && i < 40000 && !L.state.S.ereignis.some((e) => e.art === 'weg' && e.n >= 3)) { L.takt(0.033); i += 1; } }
  if (modus.includes("prall")) { while (!L.state.endet && i < 40000 && !L.state.S.ereignis.some((e) => e.art === 'prall')) { L.takt(0.033); i += 1; } }
  if (modus.includes("wechsel")) { while (!L.state.endet && i < 40000 && !L.state.wechsel) { L.takt(0.033); i += 1; } }
  if (modus.includes("tod")) { L.autopilot(false); while (!L.state.endet && i < 40000) { L.takt(0.033); i += 1; } }
  const cs = [...document.querySelectorAll(".tyl-feld canvas")];
  const W = Math.round(L.view.cssW), H = Math.round(L.view.cssH);
  const c = document.createElement("canvas"); c.width = W * je; c.height = H * Math.ceil(n / je);
  const k = c.getContext("2d");
  const G = [[0, 0], [0, 0], [5, 0], [10, 0], [14, 0], [16, 0], [12, 0], [6, 0], [0, 0], [-4, 0], [-4, 0], [-4, 0], [-4, 0], [-4, 0], [-4, 0], [-4, 0], [-4, 0], [-4, 0]];
  const x0 = L.state.S.x, y0 = L.state.S.y; const AW = modus.includes("nah") ? 0.5 : 1, AX = modus.includes("nah") ? 0.25 : 0, AY = modus.includes("nah") ? 0.42 : 0;
  for (let q = 0; q < n; q += 1) {
    if (modus.includes("geste")) { const g = G[Math.min(G.length - 1, q)]; L.state.zx = x0 + g[0]; L.state.zy = y0 + g[1]; }
    L.takt(schritt); L.zeichnen();
    for (const a of cs) k.drawImage(a, a.width * AX, a.height * AY, a.width * AW, a.height * AW, (q % je) * W, Math.floor(q / je) * H, W, H);
  }
  return c.toDataURL("image/png");
}, [+vor, +n, +schritt, +je, modus, Number(process.env.SAAT || 7)]);
writeFileSync(`/tmp/claude-0/s/355052759298/scratchpad/tyl/${name}.png`, Buffer.from(url.split(",")[1], "base64"));
console.log("Fehler:", fehler.length);
await ende();
