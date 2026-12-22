import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const O = "/tmp/claude-0/s/355052759298/scratchpad/klz";
const { seite } = await oeffne("klavierzuegler", { w: 390, h: 700, dpr: 1, port: 4320 });
await seite.waitForTimeout(500);
const s = () => seite.evaluate(() => { const H = window.LernappKlavierzuegler; return { ok: H.bild.ok, verloren: H.bild.verloren, k: H.state.S.kE, phase: H.state.phase, aus: H.state.S.aus, stock: H.bild.stock.size }; });
await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.halte(7); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts(); for (let i = 0; i < 300; i += 1) H.takt(1 / 60); window.__ext = document.querySelector(".klz-canvas").getContext("webgl2").getExtension("WEBGL_lose_context"); });
console.log("vorher", JSON.stringify(await s()));
await seite.evaluate(() => window.__ext.loseContext()); await seite.waitForTimeout(700);
console.log("verloren", JSON.stringify(await s())); await seite.screenshot({ path: `${O}/v0.png` });
await seite.evaluate(() => window.__ext.restoreContext()); await seite.waitForTimeout(2500);
console.log("zurück", JSON.stringify(await s()), "GL-Fehler", await seite.evaluate(() => document.querySelector(".klz-canvas").getContext("webgl2").getError())); await seite.screenshot({ path: `${O}/v1.png` });
// Von Hand in Echtzeit: Finger halten, Drehen des Geräts mitten im Lauf.
await seite.setViewportSize({ width: 844, height: 390 }); await seite.waitForTimeout(800); await seite.screenshot({ path: `${O}/v2.png` });
console.log("quer", JSON.stringify(await s()));
await ende(); console.log("Fehler", fehler.length, fehler.slice(0, 3));
