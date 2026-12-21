import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const { seite } = await oeffne("kaleidoskop", { w: 390, h: 844, dpr: 2, handy: true, port: 4324 });
await seite.waitForTimeout(500);
console.log(JSON.stringify(await seite.evaluate(() => { const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(), c = getComputedStyle(e); return [q, b.x, b.y, b.width, b.height, c.position, c.display, c.opacity]; }; const V = window.LernappKaleidoskop.view; return [r(".kal-platz"), r(".kal-feld"), r(".kal-glas"), r(".kal-canvas"), { ...V }]; }), null, 1), fehler);
await ende();
