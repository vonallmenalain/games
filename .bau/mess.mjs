// Malzeiten je Bild (mit getImageData erzwungen) über einen ganzen Pilotlauf.
const { oeffne, ende, fehler } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
for (const [w, h, dpr, handy] of [[390, 844, 3, true], [1440, 900, 2, false]]) {
  const { seite, kontext } = await oeffne("zapping", { w, h, dpr, handy, port: 4329 });
  await seite.waitForTimeout(400);
  const r = await seite.evaluate((SEK) => {
    const Z = window.LernappZapping, st = Z.state; window.cancelAnimationFrame(0);
    Z.halte(4711); document.querySelector(".cm-bar-left .cm-icon-again").click(); Z.autopilot(true); Z.losGehts();
    const c = document.querySelector(".zap-canvas").getContext("2d"), k = document.querySelectorAll(".zap-feld canvas"), kc = k[k.length - 1].getContext("2d");
    const d = [], je = {}, gross = [];
    while (st.S.ms < SEK * 1000 && !st.endet) {
      Z.takt(1 / 60);
      const t = performance.now(); Z.zeichnen(); c.getImageData(0, 0, 1, 1); const m = performance.now() - t; d.push(m);
      const n = st.S.pkt.art === "pause" ? "pause" : `${st.S.pkt.id}`; (je[n] ||= []).push(m); if (m > 14) gross.push(`${n} ${st.S.phase} ${st.S.pt.toFixed(2)}: ${m.toFixed(0)}`);
    }
    d.sort((a, b) => a - b);
    const mit = (l) => +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
    return { u: Z.view.u, n: d.length, mitte: +d[d.length >> 1].toFixed(1), mittel: mit(d), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), max: +d[d.length - 1].toFixed(1), je: Object.fromEntries(Object.entries(je).map(([n, l]) => [n, [mit(l), +Math.max(...l).toFixed(0)]])), gross: gross.slice(0, 30) };
  }, Number(process.env.SEK || 70));
  console.log(w, h, dpr, JSON.stringify(r));
  await kontext.close();
}
console.log("fehler", fehler.length); await ende(); process.exit(0);
