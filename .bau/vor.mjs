import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import V from "../scripts/vorfuehrung/kaleidoskop.mjs";
const { seite } = await oeffne("kaleidoskop", { w: 1280, h: 720, dpr: 2, handy: false, port: 4324 });
await seite.waitForTimeout(600);
await seite.evaluate(V.spiele);
console.log(await seite.evaluate(() => { const H = window.LernappKaleidoskop, st = H.state; const l = []; for (let i = 0; i < 1500 && st.S.n < 9 && !st.endet; i += 1) { H.takt(1 / 60); const S = st.S; if (i % 12 === 0) l.push([S.n, S.i, S.lage, Math.round(st.ot), Math.round(Math.hypot(st.ox, st.oy)), S.st.G.map((G) => `${G.art}${G.spiegel} ${G.t0.toFixed(1)}-${G.t1.toFixed(1)}`).slice(0, 3).join("|")].join(" ")); } return l.join("\n"); }));
await ende();
