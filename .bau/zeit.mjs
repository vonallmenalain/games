// Bildzeiten: node .bau/zeit.mjs <w> <h> <dpr> <guete> [seite]
import { oeffne, ende, bildzeit } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const [w, h, dpr, guete = "auto", drossel = "1"] = process.argv.slice(2);
const { seite } = await oeffne("trychler", { w: +w, h: +h, dpr: +dpr, handy: +w < 900, port: 4321 });
await seite.waitForTimeout(2500);
const r = await seite.evaluate(([g, saat]) => {
  const L = window.LernappTrychler; if (g !== "auto") L.guete(+g); L.halte(saat); L.neu();
  L.autopilot({}); L.losGehts(); let n = 0; while (L.state.S.ms < 40000 && n < 5000) { L.takt(0.033); n += 1; }
  // Reine Rechenzeit unserer eigenen Arbeit: Takt, 2D-Ebene
  const t0 = performance.now(); for (let i = 0; i < 60; i += 1) L.takt(0.0166); const t1 = performance.now();
  for (let i = 0; i < 40; i += 1) L.zeichnen(); const t2 = performance.now();
  return { takt: ((t1 - t0) / 60).toFixed(2), zeichnen: ((t2 - t1) / 40).toFixed(2), schnitt: `${L.licht.w}x${L.licht.h}`, traege: L.licht.traege };
}, [guete, Number(process.env.SAAT || 7)]);
console.log(JSON.stringify(r), JSON.stringify(await bildzeit(seite, 5, +drossel)), await seite.evaluate(() => { const L = window.LernappTrychler; return JSON.stringify({ ok: L.licht.ok, g: L.licht.guete, w: L.licht.w, ms: L.state.S.ms | 0, aus: L.state.S.aus }); }));
await ende();
