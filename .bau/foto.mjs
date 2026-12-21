// Fotos: node .bau/foto.mjs <name> <w> <h> <dpr> <handy 0/1> <liste sekunden|start|tod|klackN> [saat]
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync } from "node:fs";
const [name, w, h, dpr, handy, was, saat = "4711", extra = ""] = process.argv.slice(2);
const O = "/tmp/claude-0/s/355052759298/scratchpad/kal";
import { mkdirSync } from "node:fs"; mkdirSync(O, { recursive: true });
const { seite } = await oeffne("kaleidoskop", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4324, vorher: extra.includes("ohnegl") ? "window.__kalOhneGL = true;" : null });
await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0);
await seite.evaluate(([s, alt]) => { const H = window.LernappKaleidoskop; H.halte(s); if (alt) H.state.neulingFest = false; document.querySelector(".cm-bar-left .cm-icon-again").click(); const G = H.glas(); if (G.stufe) { G.stufe.fest = 1.5; G.messen(); } window.__bild = 0; }, [+saat, extra.includes("alt")]);
let i = 0;
const foto = async (n) => { await seite.evaluate(() => { const H = window.LernappKaleidoskop; window.__halt = true; }); writeFileSync(`${O}/${name}-${n}.png`, await seite.screenshot()); };
// Die Zeit steht: Die Schleife der Seite wird angehalten, wir takten selbst.
await seite.evaluate(() => { const H = window.LernappKaleidoskop; const raf = window.requestAnimationFrame; window.__raf = raf; window.requestAnimationFrame = (f) => (String(f).includes("messen()") ? 0 : raf(f)); });
await seite.waitForTimeout(150);
const bis = (cond) => seite.evaluate((c) => { const H = window.LernappKaleidoskop, st = H.state, S = st.S; const f = new Function("H", "st", "S", `return (${c});`); let n = 0; while (n < 60 * 400 && !f(H, st, S)) { H.takt(1 / 60); n += 1; } H.zeichnen(); return { n, t: S.ms, stufe: S.n, p: S.punkte, grund: st.grund }; }, cond);
for (const w1 of was.split(",")) {
  if (w1 === "start") { await bis("st.zeit > 0.6"); await foto("start"); continue; }
  if (i === 0) { await seite.evaluate((e) => { const H = window.LernappKaleidoskop; H.autopilot(e.includes("wild") ? { v: 26, takt: 4, luft: 14 } : true); H.losGehts(); }, extra); i = 1; }
  let r;
  if (w1.startsWith("t")) r = await bis(`st.S.ms >= ${+w1.slice(1) * 1000}`);
  else if (w1.startsWith("k")) { const [n, u] = w1.slice(1).split("u"); r = await bis(`S.n >= ${n} && S.lage === "klack" && st.ot >= ${-1056 * (1 - (u || 50) / 100)}`); }
  else if (w1.startsWith("s")) { const [n, z] = w1.slice(1).split("z"); r = await bis(`S.n > ${n} || (S.n == ${n} && S.lage === "lauf" && st.ot >= ${(z || 3) * 1000})`); }
  else if (w1.startsWith("tod")) r = null;
  if (w1.startsWith("x")) { // Tod: stehen bleiben, bis etwas trifft, dann nach u ms
    await seite.evaluate(() => { const H = window.LernappKaleidoskop; if (!H.state.endet) { H.autopilot(false); H.state.zx = H.state.S.x; H.state.zy = H.state.S.y; } });
    r = await bis(`st.endet && st.zeit - st.endet >= ${+w1.slice(1) / 1000}`);
  }
  console.log(w1, JSON.stringify(r));
  await foto(w1);
}
console.log("Fehler", fehler.length, await seite.evaluate(() => { const G = window.LernappKaleidoskop.glas(); return G.art; }));
await ende();
