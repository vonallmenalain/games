// Wie lang dauert jedes Häppchen beim Malen der Orte? Und was kostet ein Bild mit Rastern?
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const z of process.argv.slice(2)) {
  const [w, h, dpr, guete] = z.split(",");
  const { seite } = await oeffne("trychler", { w: +w, h: +h, dpr: +dpr, handy: +w < 900, port: 4621 });
  await seite.waitForTimeout(1500);
  const r = await seite.evaluate(async (g) => {
    const L = window.LernappTrychler; if (g !== "auto") L.guete(+g);
    L.halte(20); L.neu(); L.autopilot({}); L.losGehts();
    await new Promise((r) => setTimeout(r, 200));
    const c = document.querySelector(".tyl-canvas"), k = c.getContext("2d");
    const mess = (n) => { const A = []; for (let i = 0; i < n; i += 1) { L.takt(1 / 60); const a = performance.now(); L.zeichnen(); k.getImageData(0, 0, 1, 1); A.push(performance.now() - a); } A.sort((a, b) => a - b); return [A[n >> 1].toFixed(1), A[Math.floor(n * 0.95)].toFixed(1)]; };
    let n = 0; while (L.state.S.ms < 40000 && n < 5000) { L.takt(0.033); n += 1; }
    const r40 = mess(60); while (L.state.S.ms < 70000 && n < 9000) { L.takt(0.033); n += 1; } const r70 = mess(60); while (L.state.S.ms < 98000 && n < 9000) { L.takt(0.033); n += 1; } const r98 = mess(60);
    return { r40, r70, r98, ok: L.licht.ok, aus: L.state.S.aus, ms: L.state.S.ms };
  }, guete);
  console.log(z, JSON.stringify(r));
}
await ende();
