import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const { seite } = await oeffne("fuchs", { w: 390, h: 844, dpr: 1, port: 4328, vorher: () => { window.__w = []; const o = console.warn; console.warn = (...a) => { window.__w.push(a.map(String).join(" ")); o(...a); }; } });
await seite.waitForTimeout(500);
console.log(await seite.evaluate(() => ({ w: window.__w, b: { ...window.LernappFuchs.bild(), gl: null }, gl: Boolean(document.createElement("canvas").getContext("webgl2")) })));
await ende();
