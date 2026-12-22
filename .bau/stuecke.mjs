import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const { seite } = await oeffne("apfelschuss", { w: 1440, h: 900, dpr: 2, handy: false, port: 4325 });
await seite.waitForTimeout(1500);
console.log(JSON.stringify(await seite.evaluate(() => {
  const H = window.LernappApfelschuss, raus = {};
  for (const sz of [{ art: "markt", akt: 3 }, { art: "markt", akt: 5 }, { art: "schuss", akt: 1, n: 1 }]) {
    const b = H.plakatHolen(sz), z = []; const x = b.c.getContext("2d");
    const alt = b.gang; let i = 0;
    b.gang = { next() { const t0 = performance.now(); const r = alt.next(); x.getImageData(0, 0, 1, 1); z.push([i++, +(performance.now() - t0).toFixed(1)]); return r; } };
    H.plakatHolen(sz, true);
    raus[sz.art + sz.akt] = { n: z.length, summe: Math.round(z.reduce((a, b) => a + b[1], 0)), gross: z.filter((v) => v[1] > 5) };
  }
  return raus;
})));
await ende();
