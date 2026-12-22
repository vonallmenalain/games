// Bildzeiten im echten Takt: node .bau/spitzen.mjs <seite> <w> <h> <dpr> <guete|auto> <von ms> <dauer ms>
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const seiteName = "trychler";
for (const z of process.argv.slice(2)) {
  const [w, h, dpr, guete, von, dauer] = z.split(",");
  const { seite } = await oeffne(seiteName, { w: +w, h: +h, dpr: +dpr, handy: +w < 900, port: 4321 });
  await seite.waitForTimeout(3000);
  const r = await seite.evaluate(async ([g, von, dauer]) => {
    const L = window.LernappTrychler; if (g !== "auto") L.guete(+g); L.halte(20); L.neu();
    L.autopilot({}); L.losGehts(); let n = 0; while (L.state.S.ms < von && n < 50000) { L.takt(0.033); n += 1; }
    const roh = window.requestAnimationFrame.bind(window), JS = [], D = []; let letzt = 0, lang = [];
    const ob = new PerformanceObserver((l) => { for (const e of l.getEntries()) lang.push([Math.round(e.startTime - t0), Math.round(e.duration)]); });
    ob.observe({ entryTypes: ["longtask"] });
    const t0 = performance.now();
    window.requestAnimationFrame = (f) => roh((t) => { const a = performance.now(); f(t); const b = performance.now(); JS.push([Math.round(L.state.S.ms), b - a]); if (letzt) D.push([Math.round(L.state.S.ms), t - letzt]); letzt = t; });
    await new Promise((r) => setTimeout(r, dauer));
    window.requestAnimationFrame = roh;
    const q = (A, p) => A.map((x) => x[1]).sort((a, b) => a - b)[Math.floor(A.length * p)]; const m = (A) => A.reduce((s, x) => s + x[1], 0) / A.length;
    const f = (v) => +v.toFixed(1);
    return { bilder: D.length, abstand: [f(m(D)), f(q(D, 0.5)), f(q(D, 0.95)), f(q(D, 0.999))], js: [f(m(JS)), f(q(JS, 0.95)), f(q(JS, 0.999))], spitzen: JS.filter((x) => x[1] > 14).map((x) => [x[0], f(x[1])]).slice(0, 12), lang: lang.length, schnitt: [L.licht.ok, L.licht.w, L.licht.h, L.licht.guete], aus: L.state.S.aus };
  }, [guete, +von, +dauer]);
  console.log(z, JSON.stringify(r));
}
await ende();
