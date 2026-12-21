// Bildschirmfotos: node .bau/bild.mjs <name> <w> <h> <dpr> <handy 0/1> <saat> <zeit1,zeit2,…|start|tod@t>  (Spielzeit in s, der Pilot spielt)
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const [name, w, h, dpr, handy, saat, zeiten] = process.argv.slice(2);
const { seite } = await oeffne("musketier", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4323 });
await seite.waitForFunction(() => window.LernappMusketier?.state.S && window.LernappMusketier.view.cssW > 0);
const D = process.env.ZIEL || "/tmp/claude-0/s/355052759298/scratchpad/mus";
(await import("node:fs")).mkdirSync(D, { recursive: true });
await seite.evaluate((s) => { const H = window.LernappMusketier; H.halte(s); document.querySelector(".cm-bar-left .cm-icon-again").click(); }, +saat);
for (const z of zeiten.split(",")) {
  if (z === "start") { await seite.waitForTimeout(900); }
  else await seite.evaluate(async (z) => {
    const H = window.LernappMusketier, st = H.state;
    window.requestAnimationFrame = () => 0;
    if (st.phase === "bereit") { for (let i = 0; i < 60; i++) H.takt(1 / 60); H.autopilot({ spaet: 40 }); H.losGehts(); }
    const [art, t] = z.includes("@") ? z.split("@") : ["", z];
    const bis = +t * 1000;
    while (st.S.ms < bis && !st.endet) { H.takt(1 / 60); if (st.blatt !== window.__b) { window.__b = st.blatt; H.zeichnen(); } if ((window.__n = (window.__n || 0) + 1) % 6 === 0) H.zeichnen(); }
    const warte = (f) => { for (let i = 0; i < 3000 && !f() && !st.endet; i++) { H.takt(1 / 120); if (i % 8 === 0) H.zeichnen(); } };
    if (art === "treffer") { const p = st.S.gegner; warte(() => st.S.gegner > p); for (let i = 0; i < 8; i++) H.takt(1 / 120); }
    if (art === "spitze") { const p = st.S.spitzen; warte(() => st.S.spitzen > p); for (let i = 0; i < 5; i++) H.takt(1 / 120); }
    if (art === "flug") { const p = st.S.gegner; warte(() => st.S.gegner > p); for (let i = 0; i < 26; i++) H.takt(1 / 120); }
    if (art === "nah") warte(() => st.S.da.some((f) => !f.weg && st.S.ms / 1000 > f.T));
    if (art === "tod") { H.autopilot(false); for (let i = 0; i < 4000 && !st.endet; i++) { H.takt(1 / 120); if (i % 8 === 0) H.zeichnen(); } for (let i = 0; i < 5; i++) H.takt(1 / 120); }
    if (art === "tot") { H.autopilot(false); for (let i = 0; i < 4000 && !st.endet; i++) { H.takt(1 / 120); if (i % 8 === 0) H.zeichnen(); } for (let i = 0; i < 70; i++) H.takt(1 / 120); }
    if (art === "wechsel") { const b = st.blatt; for (let i = 0; i < 4000 && st.S.W.bogen[st.S.bogen].t1 * 1000 - st.S.ms > 160; i++) { H.takt(1 / 120); if (i % 8 === 0) H.zeichnen(); } void b; }
    if (art === "duell") { warte(() => st.S.duell && st.S.duell.i >= 2); for (let i = 0; i < 6; i++) H.takt(1 / 120); }
    H.zeichnen();
  }, z);
  await seite.screenshot({ path: `${D}/${name}-${z.replace(/[@.]/g, "_")}.png` });
}
console.log(await seite.evaluate(() => { const s = window.LernappMusketier.state; return JSON.stringify({ ms: s.S.ms, p: s.punkte, aus: s.S.aus, grund: s.S.grund, blatt: s.blatt, fehl: s.S.fehl }); }));
await ende();
