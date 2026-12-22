// Ein Lauf mit Fehlstichen wird aufgezeichnet und zweimal angeschaut – muss gleich sein.
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const { seite } = await oeffne("musketier", { w: 390, h: 700, dpr: 1, handy: true, port: 4323 });
await seite.waitForFunction(() => window.LernappMusketier?.state.S);
console.log(await seite.evaluate(() => {
  const H = window.LernappMusketier, st = H.state; const aus = [];
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  for (const saat of [11, 22, 33]) {
    H.halte(saat); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.losGehts();
    const proben = []; let n = 0;
    while (!st.endet && n < 40000) { n++; if (st.S.ms > 60000) break; H.takt(1 / 60);
      const d = H.kern.pilot(st.S, 120 + (n % 7) * 20); if (d) H.tippe(d); else if (n % 173 === 0) H.tippe(n % 2 ? 1 : -1);
      const i = Math.floor(st.S.ms / 33); while (proben.length <= i) proben.push({ ...st.ziel }); }
    const erg = { p: st.S.punkte, tick: st.S.tick, grund: st.S.grund, tipps: st.S.tipps, fehl: st.S.fehl };
    for (let i = 0; i < 40; i++) proben.push({ ...st.ziel });
    aus.push(JSON.stringify(erg));
  }
  return aus.join("\n");
}));
await ende();
