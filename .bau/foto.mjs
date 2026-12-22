// Fotos: node .bau/foto.mjs <ausgabe> <ansicht> <szenen,…>   Szenen: start, k<Abschnitt>[:Sekunden], schuss<n>, tot
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const [aus, ansicht = "hoch", liste = "start"] = process.argv.slice(2);
const A = { hoch: { w: 390, h: 844, dpr: 2, handy: true }, quer: { w: 1440, h: 900, dpr: 1, handy: false }, klein: { w: 360, h: 640, dpr: 2, handy: true }, pad: { w: 820, h: 1180, dpr: 1, handy: true }, lang: { w: 844, h: 390, dpr: 2, handy: true } }[ansicht];
const { seite } = await oeffne("apfelschuss", { ...A, port: 4325 });
await seite.waitForFunction(() => window.LernappApfelschuss?.view?.cssW > 0);
for (const s of liste.split(",")) {
  if (s === "start") { await seite.waitForTimeout(2600); await seite.screenshot({ path: `${aus}-${ansicht}-start.png` }); continue; }
  await seite.evaluate((s) => {
    const H = window.LernappApfelschuss, st = H.state;
    H.halte(20261222); document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ saat: 3, pause: 0.32 }); H.losGehts();
    const ist = /^k(\d+)(?::([\d.]+))?/.exec(s), sch = /^schuss(\d+)(?::([\d.]+))?/.exec(s), tot = /^tot(\d+)?/.exec(s);
    const lauf = (f, m = 40000) => { for (let i = 0; i < m && !st.endet; i += 1) { if (f()) break; H.takt(1 / 60); } };
    if (ist) { lauf(() => st.S.k >= +ist[1]); const t0 = st.S.ms, sek = +(ist[2] || 2); lauf(() => st.S.ms - t0 > sek * 1000); }
    else if (sch) { lauf(() => st.S.schuss && st.S.schuss.B.n === +sch[1]); const t0 = st.S.ms; lauf(() => st.S.ms - t0 > (+(sch[2] || 2.4)) * 1000); }
    else if (s.startsWith("tief")) { lauf(() => st.S.schuss?.phase === "zielen"); st.autopilot = null; for (let i = 0; i < 40; i += 1) H.takt(1 / 60); st.los = { q: H.kern.qAus(s === "tiefer" ? -0.05 : 0.08), st: 15 }; for (let i = 0; i < 22 + (s === "tiefst" ? 30 : 0); i += 1) H.takt(1 / 60); }
    else if (s.startsWith("akt")) { lauf(() => st.S.k >= 10); st.szene = { art: "markt", akt: +s.slice(3) }; H.plakatHolen(st.szene, true); }
    else if (tot) { lauf(() => st.S.k >= +(tot[1] || 2)); st.autopilot = null; st.los = null; lauf(() => false); for (let i = 0; i < 40; i += 1) H.takt(1 / 60); }
    window.__stand = `${st.S.k} ${st.S.A.typ} ${st.S.A.mit} P${st.punkte} t${st.S.ms} ${st.grund}`;
    H.zeichnen();
  }, s);
  console.log(s, await seite.evaluate(() => window.__stand));
  await seite.screenshot({ path: `${aus}-${ansicht}-${s.replace(":", "_")}.png` });
}
await ende();
